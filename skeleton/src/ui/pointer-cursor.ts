/**
 * pointer-cursor.ts: the head pointer drawn as a planchette (the pointer of a spirit board) with a round viewing
 * window. The window's centre is the pointer position. One drawing for every page.
 *
 * The label stays readable. A cursor drawn over a target covers part of its word, and a window wide enough to frame a
 * word ("different" at 24 px is about 105 px) would be bigger than the target. So the planchette is drawn only while the
 * pointer is between targets. While the pointer is over a target, the planchette is not drawn and a frame is drawn
 * around the target's edge instead, just outside its border, and the dwell progress fills that frame. Nothing is ever
 * drawn over the target's label. (The dwell outline just inside the border, createDwellRing shape 'outline', is
 * unchanged and still draws.)
 *
 * Purely visual, like createDwellRing: it listens to the public `pointer-move`, `dwell-progress`, `select` and
 * `mode-change` events, reads `getTargets()`, and decides nothing. Both drawings are SVG with `pointer-events: none`
 * and `aria-hidden`, fixed to the viewport, so they take no space and no target moves. They show in the head modes
 * only: a mouse has its own cursor and scanning has no pointer.
 *
 * Colours come from the shared tokens through the classes in assets/app-chrome.css; this file holds none.
 * prefers-reduced-motion: the frame shows progress in quarter steps.
 * Nothing happens on import; `createPointerCursor` adds the cursor to the page.
 */
import type { InputMode, Planchette, Rect } from '../api-types.js';
import { shownProgress } from './dwell-ring.js';
export interface PointerCursorOptions {
  /** Where the cursor is added. Default: document.body. */
  container?: HTMLElement;
  /** Width and height of the planchette in CSS px. Default 72. */
  size?: number;
  /** Force reduced motion on or off. Default: follow prefers-reduced-motion. */
  reducedMotion?: boolean;
}
export interface PointerCursor {
  /** The planchette drawing (between targets). */
  readonly element: SVGSVGElement;
  /** The frame drawn around the target under the pointer. */
  readonly frame: SVGSVGElement;
  destroy(): void;
}
const SVG = 'http://www.w3.org/2000/svg';
/** The planchette's body: the same heart-shaped drawing as Séance's spirit (a 100 x 100 box, body x 6 to 94, y 4 to 96). */
export const CURSOR_BODY_PATH =
  'M50 96 C20 70 6 52 6 32 C6 16 18 4 31 4 C40 4 47 9 50 16 C53 9 60 4 69 4 C82 4 94 16 94 32 C94 52 80 70 50 96 Z';
/** The window, 50 units across, centred 46 units from the top. The pointer position is its centre. */
export const CURSOR_WINDOW = { cx: 50, cy: 46, r: 25 } as const;
/** The frame stands this far outside the target's border box (px). The gap between targets is 16 px or more. */
export const FRAME_OUTSET = 4;
export const FRAME_RADIUS = 12;
const HEAD_MODES: ReadonlyArray<InputMode> = ['head + dwell', 'head + gesture'];
function contains(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}
export function createPointerCursor(planchette: Planchette, options: PointerCursorOptions = {}): PointerCursor {
  const doc = document;
  const size = options.size ?? 72;
  const media = options.reducedMotion === undefined && typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduced = options.reducedMotion ?? media?.matches ?? false;
  const make = <K extends keyof SVGElementTagNameMap>(tag: K, cls: string, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] => {
    const el = doc.createElementNS(SVG, tag);
    el.setAttribute('class', cls);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const common = { 'aria-hidden': 'true', focusable: 'false', 'data-visible': 'false', 'data-state': 'idle' };
  // The planchette: a body and an open window.
  const svg = make('svg', 'pk-cursor', { viewBox: '0 0 100 100', width: String(size), height: String(size), 'data-planchette': 'pointer-cursor', ...common });
  const { cx, cy, r } = CURSOR_WINDOW;
  svg.append(
    make('path', 'pk-cursor-halo', { d: CURSOR_BODY_PATH }),
    make('path', 'pk-cursor-body', { d: CURSOR_BODY_PATH }),
    make('circle', 'pk-cursor-window', { cx: String(cx), cy: String(cy), r: String(r) }),
  );
  // The frame: three rounded rectangles on the target's edge (a dark halo, a thin light line, and the progress arc),
  // drawn with pathLength 100 so a dash length is a percentage of the way round.
  const frame = make('svg', 'pk-cursor-frame', { 'data-planchette': 'pointer-frame', ...common });
  const edge = (cls: string): SVGRectElement => make('rect', cls, { x: String(-FRAME_OUTSET), y: String(-FRAME_OUTSET), rx: String(FRAME_RADIUS), ry: String(FRAME_RADIUS), pathLength: '100' });
  const frameHalo = edge('pk-frame-halo');
  const frameLine = edge('pk-frame-line');
  const frameArc = edge('pk-frame-arc');
  frameArc.setAttribute('stroke-dasharray', '0 100');
  frame.append(frameHalo, frameLine, frameArc);
  const host = options.container ?? doc.body;
  host.append(svg, frame);
  let mode: InputMode = planchette.getProfile?.().mode ?? 'mouse';
  let placed = false;
  let over: string | null = null;
  let shown = 0;
  let state: 'idle' | 'filling' | 'selected' = 'idle';
  let selectedTimer: ReturnType<typeof setTimeout> | null = null;
  function render(): void {
    const head = placed && HEAD_MODES.includes(mode);
    svg.setAttribute('data-visible', String(head && over === null));
    frame.setAttribute('data-visible', String(head && over !== null));
    for (const el of [svg, frame]) {
      el.setAttribute('data-state', state);
      el.setAttribute('data-progress', String(shown));
      el.setAttribute('data-reduced-motion', String(reduced));
    }
    frameArc.setAttribute('stroke-dasharray', `${shown * 100} 100`);
  }
  function place(rect: Rect): void {
    frame.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
    for (const el of [frameHalo, frameLine, frameArc]) {
      el.setAttribute('width', String(rect.width + 2 * FRAME_OUTSET));
      el.setAttribute('height', String(rect.height + 2 * FRAME_OUTSET));
    }
  }
  function clearSelected(): void {
    if (selectedTimer !== null) clearTimeout(selectedTimer);
    selectedTimer = null;
  }
  const onMove = (e: Event): void => {
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    svg.style.transform = `translate(${x - (size * cx) / 100}px, ${y - (size * cy) / 100}px)`;
    let hit: { id: string; rect: Rect } | null = null;
    for (const t of planchette.getTargets()) {
      if (contains(t.rect, x, y)) {
        hit = t;
        break;
      }
    }
    if (hit !== null) place(hit.rect);
    over = hit === null ? null : hit.id;
    placed = true;
    render();
  };
  const onProgress = (e: Event): void => {
    const { progress } = (e as CustomEvent<{ targetId: string; progress: number }>).detail;
    if (state === 'selected' && progress === 0) return; // keep the full frame until it times out
    if (state === 'selected') clearSelected();
    shown = shownProgress(progress, reduced);
    state = progress > 0 ? 'filling' : 'idle';
    render();
  };
  const onSelect = (e: Event): void => {
    if ((e as CustomEvent<{ source: string }>).detail.source === 'scan') return;
    clearSelected();
    state = 'selected';
    shown = 1;
    render();
    selectedTimer = setTimeout(() => {
      selectedTimer = null;
      state = 'idle';
      shown = 0;
      render();
    }, 600);
  };
  const onMode = (e: Event): void => {
    mode = (e as CustomEvent<{ mode: InputMode }>).detail.mode;
    if (!HEAD_MODES.includes(mode)) {
      placed = false;
      over = null;
    }
    render();
  };
  const onMedia = (): void => {
    reduced = media?.matches ?? reduced;
    render();
  };
  planchette.addEventListener('pointer-move', onMove);
  planchette.addEventListener('dwell-progress', onProgress);
  planchette.addEventListener('select', onSelect);
  planchette.addEventListener('mode-change', onMode);
  media?.addEventListener('change', onMedia);
  render();
  return {
    element: svg,
    frame,
    destroy(): void {
      clearSelected();
      planchette.removeEventListener('pointer-move', onMove);
      planchette.removeEventListener('dwell-progress', onProgress);
      planchette.removeEventListener('select', onSelect);
      planchette.removeEventListener('mode-change', onMode);
      media?.removeEventListener('change', onMedia);
      svg.remove();
      frame.remove();
    },
  };
}
