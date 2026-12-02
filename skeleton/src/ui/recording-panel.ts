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
 *
 * Placement: the panel never covers text. It looks for real free space, in this order: a band across the column that
 * no text, control or target crosses (inside the viewport); a band inside the rest area below its text (the rest area holds no target, but it
 * does hold the status line, and that line grows when its text changes); then the same two places for the short one-line
 * form of the panel. If none fits, the panel reserves its own space just below the column, which makes the page longer
 * (it is then reached by scrolling) and covers nothing. It is placed again whenever the column's text changes.
 */
import type { InputMode, Planchette, Rect } from '../api-types.js';
import { messages } from '../messages.js';

export interface RecordingPanelText {
  readonly label: string;
  readonly time: (elapsed: string | null) => string;
  readonly counts: (selections: number, undos: number, mode: string) => string;
  /** The one-line form: the clock, then the counts, side by side. */
  readonly compactTime: (elapsed: string | null) => string;
  readonly compactCounts: (selections: number, undos: number, mode: string) => string;
}
export interface RecordingPanelOptions {
  readonly document: Document;
  /** Target ids that count as an Undo or Delete action (for example undo, backspace, clear). */
  readonly undoIds: readonly string[];
  /** The visible name of each input mode, as the page's input mode control shows it. */
  readonly modeLabels: Readonly<Record<InputMode, string>>;
  /** Where the panel goes: free space in `column` or inside `restArea` (below its text), else just below `column`. */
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
/** The tallest band of `scope` that none of `obstacles` crosses and that holds `height` with a gap above and below; else null. Pure. */
export function findFreeBand(scope: Rect, obstacles: readonly Rect[], height: number, gap: number = GAP): Rect | null {
  const sorted = [...obstacles].sort((a, b) => a.y - b.y);
  let best: { top: number; size: number } | null = null;
  let top = scope.y;
  const end = scope.y + scope.height;
  const consider = (limit: number): void => {
    const size = Math.min(limit, end) - top;
    if (size >= height + 2 * gap && (best === null || size > best.size)) best = { top, size };
  };
  for (const r of sorted) {
    consider(r.y);
    top = Math.max(top, r.y + r.height);
  }
  consider(scope.y + scope.height);
  const found = best as { top: number; size: number } | null;
  return found === null ? null : { x: scope.x, y: found.top + gap, width: scope.width, height };
}
/**
 * Where the panel goes. Pure. `children` are the rectangles of what the column shows (its text, controls
 * and targets). The panel takes the column's width in the tallest band of the column that none of them
 * crosses when it fits there with a gap above and below; otherwise it takes its own space just below the
 * column (the page grows by it). It is never put over anything.
 */
export function placeRecordingPanel(column: Rect, children: readonly Rect[], _restArea: Rect, height: number): Rect {
  return findFreeBand(column, children, height) ?? { x: column.x, y: column.y + column.height + GAP, width: column.width, height };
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
  let compact = false;
  const timeLine = doc.createElement('p');
  timeLine.className = 'pk-rec-time';
  const countsLine = doc.createElement('p');
  countsLine.className = 'pk-rec-counts';
  countsLine.setAttribute('role', 'status');
  countsLine.setAttribute('aria-live', 'polite');
  panel.append(timeLine, countsLine);
  doc.body.appendChild(panel);

  const drawTime = (): void => {
    const elapsed = firstAt === null ? null : formatElapsed(now() - firstAt);
    const t = compact ? text.compactTime(elapsed) : text.time(elapsed);
    if (timeLine.textContent !== t) timeLine.textContent = t;
  };
  const drawCounts = (): void => {
    const label = options.modeLabels[mode] ?? mode;
    const t = compact ? text.compactCounts(selections, undos, label) : text.counts(selections, undos, label);
    if (countsLine.textContent !== t) countsLine.textContent = t;
  };
  const setCompact = (on: boolean): void => {
    if (compact === on) return;
    compact = on;
    if (on) panel.setAttribute('data-compact', 'true');
    else panel.removeAttribute('data-compact');
    drawTime();
    drawCounts();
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
    win?.requestAnimationFrame(() => place());
  };
  planchette.addEventListener('select', onSelect);
  planchette.addEventListener('mode-change', onMode);

  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  };
  /** The rectangles of the lines of text in `root` (each line of a wrapped paragraph on its own). */
  const textRects = (root: Element): Rect[] => {
    const out: Rect[] = [];
    const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
    for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
      if ((n.textContent ?? '').trim() === '') continue;
      const range = doc.createRange();
      range.selectNodeContents(n);
      const rects = typeof range.getClientRects === 'function' ? Array.from(range.getClientRects()) : [];
      for (const r of rects) if (r.width > 0 && r.height > 0) out.push({ x: r.x, y: r.y, width: r.width, height: r.height });
    }
    return out;
  };
  /** The inside of an element's border and padding. */
  const innerRect = (el: Element): Rect => {
    const r = rectOf(el);
    const cs = win?.getComputedStyle(el);
    const px = (v: string | undefined): number => (v === undefined ? 0 : parseFloat(v) || 0);
    const l = px(cs?.borderLeftWidth) + px(cs?.paddingLeft);
    const t = px(cs?.borderTopWidth) + px(cs?.paddingTop);
    const rr = px(cs?.borderRightWidth) + px(cs?.paddingRight);
    const b = px(cs?.borderBottomWidth) + px(cs?.paddingBottom);
    return { x: r.x + l, y: r.y + t, width: Math.max(0, r.width - l - rr), height: Math.max(0, r.height - t - b) };
  };
  /** The panel's height as it would be at `width` in the full or the one-line form. */
  const heightAt = (width: number, short: boolean): number => {
    setCompact(short);
    panel.style.width = `${width}px`;
    return panel.getBoundingClientRect().height;
  };
  const put = (at: Rect, absolute: boolean, where: 'column' | 'rest' | 'below'): void => {
    panel.setAttribute('data-placed', where);
    panel.style.position = absolute ? 'absolute' : '';
    panel.style.left = `${at.x + (absolute ? (win?.scrollX ?? 0) : 0)}px`;
    panel.style.top = `${at.y + (absolute ? (win?.scrollY ?? 0) : 0)}px`;
    panel.style.width = `${at.width}px`;
  };
  const place = (): void => {
    const column = rectOf(options.column);
    // Column scope: what the column shows, as boxes (text, controls, targets, the rest area as a whole).
    const shown = Array.from(options.column.querySelectorAll<HTMLElement>('*')).filter(
      (el) =>
        el.matches('button, select, input, label, svg, [data-planchette-target], [data-planchette]') ||
        Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== ''),
    );
    const boxes = shown.map(rectOf).filter((r) => r.width > 0 && r.height > 0);
    // Rest-area scope: inside its border, below the lines of text it holds now (the status line grows and shrinks).
    const rest = innerRect(options.restArea);
    const restObstacles = [
      ...textRects(options.restArea),
      ...Array.from(options.restArea.querySelectorAll<HTMLElement>('button, select, input, svg')).map(rectOf).filter((r) => r.width > 0 && r.height > 0),
    ];
    // Only the part of the column inside the viewport counts as free space: the panel is fixed there, so a band
    // below the window's bottom edge (an empty row at the foot of a column taller than the window) is out of view.
    const viewH = win?.innerHeight ?? column.y + column.height;
    const top = Math.max(column.y, 0);
    const inView: Rect = { x: column.x, y: top, width: column.width, height: Math.max(0, Math.min(column.y + column.height, viewH) - top) };
    for (const short of [false, true]) {
      const h = heightAt(column.width, short);
      const inColumn = findFreeBand(inView, boxes, h);
      if (inColumn !== null) return put(inColumn, false, 'column');
      const hr = heightAt(rest.width, short);
      const inRest = rest.width > 0 ? findFreeBand(rest, restObstacles, hr, 2) : null;
      if (inRest !== null) return put(inRest, false, 'rest');
    }
    // No free space: take its own, just below the column (the page gets longer; nothing is covered).
    setCompact(false);
    const h = heightAt(column.width, false);
    put(placeRecordingPanel(column, boxes, rest, h), true, 'below');
  };
  place();
  win?.addEventListener('resize', place);
  // The column's text changes without a selection (a mode change, a camera message): look for free space again.
  let queued = false;
  const MutationObserverCtor = win?.MutationObserver;
  const watcher =
    MutationObserverCtor === undefined
      ? null
      : new MutationObserverCtor(() => {
          if (queued) return;
          queued = true;
          win?.requestAnimationFrame(() => {
            queued = false;
            place();
          });
        });
  watcher?.observe(options.column, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });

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
      watcher?.disconnect();
      panel.remove();
    },
  };
}
