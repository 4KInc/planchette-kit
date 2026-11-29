/**
 * seance-follow-dom.ts: the planchette of a Follow Round on the page (design.md, "Follow rounds"). It owns the one
 * `<button>` that is the moving target, the animation-frame loop and the target registration. The hop logic is
 * `follow.ts` (pure); this file passes it `now` and the pointer's on/off result and acts on its events:
 *  - depart: the old hop id is unregistered and the new `spirit-<n>` is registered as `rest-area` (it never selects);
 *  - travel frames: `updateTarget` with the new rectangle, every frame;
 *  - arrive: the same id is registered again as `default`, so the hold starts a new dwell stay from zero.
 */
import type { Rect } from '@planchette/skeleton';
import { insideRect, type Point } from './seance-layout.js';
import { createFollow, stepFollow, type FollowEvent, type FollowState } from './follow.js';
import { WINDOW_CENTRE_Y } from './planchette-art.js';
import type { SeanceHost } from './seance-dom.js';
export type FollowHost = Pick<SeanceHost, 'registerTarget' | 'updateTarget' | 'unregisterTarget'>;
export interface FollowDomOptions {
  readonly host: FollowHost;
  readonly button: HTMLButtonElement;
  /** The element the button is positioned in (its top-left is the origin of the button's transform). */
  readonly origin: HTMLElement;
  /** Centre and size of a cell, in viewport px (the start cell is a decorative one). */
  readonly cellOf: (id: string) => { x: number; y: number; size: number } | undefined;
  readonly pointer: () => Point | null;
  readonly reduced: () => boolean;
  readonly clock: () => number;
  readonly raf?: ((cb: () => void) => number) | undefined;
  readonly caf?: ((id: number) => void) | undefined;
  readonly labelOf: (stepId: string) => string;
  readonly text: { readonly holding: (label: string) => string; readonly moving: (label: string) => string };
  readonly on: {
    readonly depart: (stepId: string) => void;
    readonly arrive: (stepId: string) => void;
    readonly lost: () => void;
    /** A click or Enter on the planchette, with the current hop's target id. */
    readonly click: (targetId: string) => void;
  };
}
export interface FollowDom {
  /** A new Round: the planchette rests on the start cell. Shows the button and starts the frame loop. */
  begin(startCellId: string): void;
  /** The next hop, to a step's cell, at `cellsPerSecond`. */
  go(stepId: string, cellsPerSecond: number, now: number): void;
  /** True when `targetId` is the current hop's id and it is in its hold (then the hop is spelled). */
  select(targetId: string): boolean;
  /** One animation frame, with the time passed in (the loop calls this; tests call it directly). */
  tick(now: number): void;
  /** Re-measures after a resize. */
  remeasure(): void;
  /** Ends the Round's planchette: unregisters its target, hides the button, stops the loop. */
  stop(): void;
  hopTargetId(): string | null;
  state(): FollowState;
}
const HOP_ID = /^spirit-(\d+)$/;
export function mountFollowDom(options: FollowDomOptions): FollowDom {
  const { host, button, origin, cellOf, pointer, reduced, clock, labelOf, text, on } = options;
  const raf = options.raf ?? ((cb: () => void): number => (button.ownerDocument.defaultView?.requestAnimationFrame(cb) ?? 0));
  const caf = options.caf ?? ((id: number): void => void button.ownerDocument.defaultView?.cancelAnimationFrame(id));
  let state = createFollow(0, 0);
  let active = false;
  let loopId: number | null = null;
  let registeredId: string | null = null;
  let stepId: string | null = null;
  /** Hop ids continue from Round to Round, so a hop id is never reused while the page lives. */
  let lastHopId = 0;
  let size = 96;
  let originX = 0;
  let originY = 0;
  const rect = (): Rect => ({ x: state.x - size / 2, y: state.y - WINDOW_CENTRE_Y * size, width: size, height: size });
  function place(): void {
    button.style.transform = `translate(${state.x - size / 2 - originX}px, ${state.y - WINDOW_CENTRE_Y * size - originY}px)`;
  }
  function measureOrigin(): void {
    const o = origin.getBoundingClientRect();
    originX = o.x;
    originY = o.y;
  }
  function label(): void {
    if (stepId === null) return;
    const l = labelOf(stepId);
    button.setAttribute('aria-label', state.phase === 'hold' ? text.holding(l) : text.moving(l));
  }
  function setPhase(): void {
    button.dataset.phase = state.phase;
    label();
  }
  function register(role: 'rest-area' | 'default'): void {
    if (registeredId !== null) host.registerTarget(registeredId, rect(), { role });
  }
  function handle(events: readonly FollowEvent[]): void {
    for (const e of events) {
      if (e.type === 'travel') setPhase();
      else if (e.type === 'arrive') {
        place();
        register('default');
        setPhase();
        if (stepId !== null) on.arrive(stepId);
      } else if (e.type === 'lost') on.lost();
    }
  }
  function tick(now: number): void {
    if (!active) return;
    const p = pointer();
    const pointerOn = p === null ? null : insideRect(p, rect());
    const wasTravel = state.phase === 'travel';
    handle(stepFollow(state, { type: 'frame', pointerOn }, now));
    if (state.phase === 'travel' || wasTravel) {
      place();
      if (state.phase === 'travel' && registeredId !== null) host.updateTarget(registeredId, rect());
    }
  }
  const loop = (): void => {
    tick(clock());
    if (active) loopId = raf(loop);
  };
  button.addEventListener('click', () => {
    // Keyboard and screen reader: Enter on the focused planchette is the select of its hop (the hold only).
    if (registeredId !== null) on.click(registeredId);
  });
  return {
    begin(startCellId) {
      const c = cellOf(startCellId);
      size = c?.size ?? size;
      measureOrigin();
      state = createFollow(c?.x ?? 0, c?.y ?? 0);
      state.hopId = lastHopId;
      registeredId = null;
      stepId = null;
      active = true;
      button.hidden = false;
      button.dataset.phase = 'idle';
      place();
      if (loopId !== null) caf(loopId);
      loopId = raf(loop);
    },
    go(id, cellsPerSecond, now) {
      const c = cellOf(id);
      if (c === undefined || !active) return;
      size = c.size;
      measureOrigin();
      stepId = id;
      const events = stepFollow(state, { type: 'go', toX: c.x, toY: c.y, cellPx: c.size, cellsPerSecond, reduced: reduced() }, now);
      if (events.length === 0) return;
      if (registeredId !== null) host.unregisterTarget(registeredId);
      lastHopId = state.hopId;
      registeredId = `spirit-${state.hopId}`;
      button.dataset.planchetteTarget = registeredId;
      button.dataset.hop = String(state.hopId);
      register('rest-area');
      place();
      setPhase();
      on.depart(id);
    },
    select(targetId) {
      const m = HOP_ID.exec(targetId);
      if (m === null) return false;
      return stepFollow(state, { type: 'select', hopId: Number(m[1]) }, 0).length > 0;
    },
    tick,
    remeasure() {
      if (!active || stepId === null) return;
      const c = cellOf(stepId);
      if (c === undefined) return;
      size = c.size;
      measureOrigin();
      state.toX = c.x;
      state.toY = c.y;
      if (state.phase === 'hold' || state.phase === 'idle') {
        state.x = c.x;
        state.y = c.y;
      }
      place();
      if (registeredId !== null && state.phase !== 'idle') host.updateTarget(registeredId, rect());
    },
    stop() {
      active = false;
      if (loopId !== null) caf(loopId);
      loopId = null;
      if (registeredId !== null) host.unregisterTarget(registeredId);
      registeredId = null;
      stepId = null;
      button.hidden = true;
      button.removeAttribute('data-planchette-target');
      button.removeAttribute('data-hop');
    },
    hopTargetId: () => registeredId,
    state: () => state,
  };
}
