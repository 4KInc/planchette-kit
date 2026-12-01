/**
 * recording-panel.ts: an opt-in panel for honest screen recordings (polish pass, task 5). The apps
 * mount it only with `?rec=1` in the address. It shows the time since the first selection, the number
 * of selections, the number of Undo and Delete actions, and the active input mode.
 *
 * It is never a dwell target and never in the scan order: it is not registered with the Planchette,
 * has no `data-planchette-target`, holds no button or link and no tabindex, and ignores the pointer
 * (`pointer-events: none`). The counts and the mode are a polite live region; the clock, which changes
 * every second, is outside it so a screen reader is not interrupted each second.
 * It stores nothing and sends nothing: no storage, no network, no cookie. It listens to the public
 * `select` and `mode-change` events only.
 * The UI layer may read the clock (only the engines may not); `now` is injectable for tests.
 */
import type { InputMode, Planchette, Rect } from '../api-types.js';
import { messages } from '../messages.js';

export interface RecordingPanelText {
  readonly label: string;
  readonly time: (elapsed: string | null) => string;
  readonly counts: (selections: number, undos: number, mode: string) => string;
}
export interface RecordingPanelOptions {
  readonly document: Document;
  /** Target ids that count as an Undo or Delete action (for example undo, backspace, clear). */
  readonly undoIds: readonly string[];
  /** The visible name of each input mode, as the page's input mode control shows it. */
  readonly modeLabels: Readonly<Record<InputMode, string>>;
  /** Where the panel goes: the free space at the bottom of `column`, else over the bottom of `restArea`. */
  readonly column: HTMLElement;
  readonly restArea: HTMLElement;
  readonly text?: RecordingPanelText;
  readonly now?: () => number;
}
export interface RecordingPanel {
  readonly element: HTMLElement;
  readonly selections: number;
  readonly undos: number;
  /** Moves the panel to the free space again (after a resize or a layout change). */
  place(): void;
  destroy(): void;
}

/** m:ss, or h:mm:ss from one hour. */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const GAP = 4;
/**
 * Where the panel goes. Pure. `children` are the rectangles of what the column shows (its text, controls
 * and targets). The panel takes the column's width in the tallest band of the column that none of them
 * crosses when it fits there with a gap above and below; otherwise it lies over the bottom of the rest area,
 * which by design holds no target.
 */
export function placeRecordingPanel(column: Rect, children: readonly Rect[], restArea: Rect, height: number): Rect {
  const sorted = [...children].sort((a, b) => a.y - b.y);
  let best: { top: number; size: number } | null = null;
  let top = column.y;
  const consider = (bottom: number): void => {
    const size = bottom - top;
    if (size >= height + 2 * GAP && (best === null || size > best.size)) best = { top, size };
  };
  for (const r of sorted) {
    consider(r.y);
    top = Math.max(top, r.y + r.height);
  }
  consider(column.y + column.height);
  const found = best as { top: number; size: number } | null;
  if (found !== null) return { x: column.x, y: found.top + GAP, width: column.width, height };
  return { x: restArea.x + 4, y: restArea.y + restArea.height - height - 4, width: Math.max(0, restArea.width - 8), height };
}

/** True when the page address asks for the recording panel: `?rec=1`. */
export function recordingPanelRequested(search: string): boolean {
  return new URLSearchParams(search).get('rec') === '1';
}
/** The input mode names from an input controls text (`InputControlsText.modes`). */
export function modeLabelsOf(modes: { headDwell: string; headGesture: string; scan: string; gestureScan: string; mouse: string }): Record<InputMode, string> {
  return { 'head + dwell': modes.headDwell, 'head + gesture': modes.headGesture, scan: modes.scan, 'gesture scan': modes.gestureScan, mouse: modes.mouse };
}

export function createRecordingPanel(planchette: Pick<Planchette, 'addEventListener' | 'removeEventListener' | 'getProfile'>, options: RecordingPanelOptions): RecordingPanel {
  const doc = options.document;
  const win = doc.defaultView;
  const text = options.text ?? messages.recordingPanel;
  const now = options.now ?? (() => performance.now());
  const undoIds = new Set(options.undoIds);
  let selections = 0;
  let undos = 0;
  let firstAt: number | null = null;
  let mode: InputMode = planchette.getProfile().mode;

  const panel = doc.createElement('section');
  panel.className = 'pk-rec';
  panel.setAttribute('data-planchette', 'recording-panel');
  panel.setAttribute('aria-label', text.label);
  const timeLine = doc.createElement('p');
  timeLine.className = 'pk-rec-time';
  const countsLine = doc.createElement('p');
  countsLine.className = 'pk-rec-counts';
  countsLine.setAttribute('role', 'status');
  countsLine.setAttribute('aria-live', 'polite');
  panel.append(timeLine, countsLine);
  doc.body.appendChild(panel);

  const drawTime = (): void => {
    const t = text.time(firstAt === null ? null : formatElapsed(now() - firstAt));
    if (timeLine.textContent !== t) timeLine.textContent = t;
  };
  const drawCounts = (): void => {
    countsLine.textContent = text.counts(selections, undos, options.modeLabels[mode] ?? mode);
  };
  drawTime();
  drawCounts();

  let timer: ReturnType<typeof setInterval> | null = null;
  const onSelect = (e: Event): void => {
    const { targetId } = (e as CustomEvent<{ targetId: string }>).detail;
    selections++;
    if (undoIds.has(targetId)) undos++;
    if (firstAt === null) {
      firstAt = now();
      timer = setInterval(drawTime, 1000);
    }
    drawTime();
    drawCounts();
    // A selection can change the view (and the side column): place the panel again after the page updates.
    win?.requestAnimationFrame(() => place());
  };
  const onMode = (e: Event): void => {
    mode = (e as CustomEvent<{ mode: InputMode }>).detail.mode;
    drawCounts();
  };
  planchette.addEventListener('select', onSelect);
  planchette.addEventListener('mode-change', onMode);

  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  };
  const place = (): void => {
    const column = rectOf(options.column);
    // What the column shows: elements with their own text, controls and targets (not their empty boxes).
    const shown = Array.from(options.column.querySelectorAll<HTMLElement>('*')).filter(
      (el) =>
        el.matches('button, select, input, label, svg, [data-planchette-target], [data-planchette]') ||
        Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== ''),
    );
    const children = shown.map(rectOf).filter((r) => r.width > 0 && r.height > 0);
    // Measured at the column's width, the width it will have in most layouts.
    panel.style.width = `${column.width}px`;
    const height = panel.getBoundingClientRect().height;
    const at = placeRecordingPanel(column, children, rectOf(options.restArea), height);
    panel.style.left = `${at.x}px`;
    panel.style.top = `${at.y}px`;
    panel.style.width = `${at.width}px`;
  };
  place();
  win?.addEventListener('resize', place);

  return {
    element: panel,
    get selections() {
      return selections;
    },
    get undos() {
      return undos;
    },
    place,
    destroy(): void {
      if (timer !== null) clearInterval(timer);
      planchette.removeEventListener('select', onSelect);
      planchette.removeEventListener('mode-change', onMode);
      win?.removeEventListener('resize', place);
      panel.remove();
    },
  };
}
