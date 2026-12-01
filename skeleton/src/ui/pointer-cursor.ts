/**
 * pointer-cursor.ts: the head pointer drawn as a planchette (the pointer of a spirit board) with a round viewing
 * window. The window's centre is the pointer position, so whatever shows in the window is what a dwell will select.
 * Dwell progress is drawn as a ring inside the window. One drawing for every page.
 *
 * Purely visual, like createDwellRing: it listens to the public `pointer-move`, `dwell-progress`, `select` and
 * `mode-change` events and decides nothing. It is an SVG with `pointer-events: none` and `aria-hidden`, fixed to the
 * viewport, so it takes no space and no target moves. It shows in the head modes only: a mouse has its own cursor
 * and scanning has no pointer. The dwell outline on the target (createDwellRing, shape 'outline') is unchanged and
 * still draws; this ring is an addition, not a replacement.
 *
 * The window is open: the target under it shows through, so the person sees what a dwell will select. The ring has a
 * light edge, a dark track and a brass arc, so it reads on paper and on ink alike (the same idea as the dwell outline).
 * Colours come from the shared tokens through the classes in assets/app-chrome.css; this file holds none.
 * prefers-reduced-motion: the ring shows quarter steps and the select tick appears without a pulse.
 * Nothing happens on import; `createPointerCursor` adds the cursor to the page.
 */
import type { InputMode, Planchette } from '../api-types.js';
import { shownProgress } from './dwell-ring.js';
export interface PointerCursorOptions {
  /** Where the cursor is added. Default: document.body. */
  container?: HTMLElement;
  /** Width and height in CSS px. Default 72. */
  size?: number;
  /** Force reduced motion on or off. Default: follow prefers-reduced-motion. */
  reducedMotion?: boolean;
}
export interface PointerCursor {
  readonly element: SVGSVGElement;
  destroy(): void;
}
const SVG = 'http://www.w3.org/2000/svg';
/** The planchette's body: the same heart-shaped drawing as Séance's spirit (a 100 x 100 box, body x 6 to 94, y 4 to 96). */
export const CURSOR_BODY_PATH =
  'M50 96 C20 70 6 52 6 32 C6 16 18 4 31 4 C40 4 47 9 50 16 C53 9 60 4 69 4 C82 4 94 16 94 32 C94 52 80 70 50 96 Z';
/** The window, 50 units across, centred 46 units from the top. The pointer position is its centre. */
export const CURSOR_WINDOW = { cx: 50, cy: 46, r: 25 } as const;
/** The progress ring, drawn inside the window with a 6-unit margin. */
export const CURSOR_RING_R = 18;
/** The select tick stays this long (ms). */
const SELECTED_MS = 600;
const HEAD_MODES: ReadonlyArray<InputMode> = ['head + dwell', 'head + gesture'];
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
  const svg = make('svg', 'pk-cursor', { viewBox: '0 0 100 100', width: String(size), height: String(size), 'aria-hidden': 'true', focusable: 'false', 'data-planchette': 'pointer-cursor', 'data-visible': 'false', 'data-state': 'idle' });
  const { cx, cy, r } = CURSOR_WINDOW;
  const circumference = 2 * Math.PI * CURSOR_RING_R;
  const halo = make('path', 'pk-cursor-halo', { d: CURSOR_BODY_PATH });
  const body = make('path', 'pk-cursor-body', { d: CURSOR_BODY_PATH });
  const window_ = make('circle', 'pk-cursor-window', { cx: String(cx), cy: String(cy), r: String(r) });
  const edge = make('circle', 'pk-cursor-edge', { cx: String(cx), cy: String(cy), r: String(CURSOR_RING_R) });
  const track = make('circle', 'pk-cursor-track', { cx: String(cx), cy: String(cy), r: String(CURSOR_RING_R) });
  const arc = make('circle', 'pk-cursor-arc', {
    cx: String(cx),
    cy: String(cy),
    r: String(CURSOR_RING_R),
    'stroke-dasharray': String(circumference),
    'stroke-dashoffset': String(circumference),
    transform: `rotate(-90 ${cx} ${cy})`, // start at 12 o'clock, fill clockwise
  });
  const tick = make('path', 'pk-cursor-tick', { d: `M ${cx - 9} ${cy} L ${cx - 2} ${cy + 8} L ${cx + 10} ${cy - 8}` });
  svg.append(halo, body, window_, edge, track, arc, tick);
  (options.container ?? doc.body).appendChild(svg);
  let mode: InputMode = planchette.getProfile?.().mode ?? 'mouse';
  let placed = false;
  let shown = 0;
  let state: 'idle' | 'filling' | 'selected' = 'idle';
  let selectedTimer: ReturnType<typeof setTimeout> | null = null;
  function render(): void {
    svg.setAttribute('data-visible', String(placed && HEAD_MODES.includes(mode)));
    svg.setAttribute('data-state', state);
    svg.setAttribute('data-progress', String(shown));
    svg.setAttribute('data-reduced-motion', String(reduced));
    arc.setAttribute('stroke-dashoffset', String(circumference * (1 - shown)));
  }
  function clearSelected(): void {
    if (selectedTimer !== null) clearTimeout(selectedTimer);
    selectedTimer = null;
  }
  const onMove = (e: Event): void => {
    const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
    svg.style.transform = `translate(${x - (size * cx) / 100}px, ${y - (size * cy) / 100}px)`;
    if (!placed) {
      placed = true;
      render();
    }
  };
  const onProgress = (e: Event): void => {
    const { progress } = (e as CustomEvent<{ targetId: string; progress: number }>).detail;
    if (state === 'selected' && progress === 0) return; // keep the tick until it times out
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
    }, SELECTED_MS);
  };
  const onMode = (e: Event): void => {
    mode = (e as CustomEvent<{ mode: InputMode }>).detail.mode;
    if (!HEAD_MODES.includes(mode)) placed = false;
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
    destroy(): void {
      clearSelected();
      planchette.removeEventListener('pointer-move', onMove);
      planchette.removeEventListener('dwell-progress', onProgress);
      planchette.removeEventListener('select', onSelect);
      planchette.removeEventListener('mode-change', onMode);
      media?.removeEventListener('change', onMedia);
      svg.remove();
    },
  };
}
