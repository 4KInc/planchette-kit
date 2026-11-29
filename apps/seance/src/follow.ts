/**
 * follow.ts: the planchette of a Follow Round as a deterministic hop machine (design.md, "Follow rounds").
 * `stepFollow(state, input, now)` updates the small state object in place and returns events. It never
 * reads a clock, `Math.random`, the DOM or storage: time is passed in. Positions are viewport CSS px.
 *
 * A hop has three phases: pause (resting), travel (a glide, or nothing in a step move) and hold (arrived,
 * waiting with no time limit). The page registers the hop's target as `rest-area` until `arrive`.
 */
import { FOLLOW_CONFIG, glideMs, stepPauseMs } from './follow-speed.js';
export type FollowPhase = 'idle' | 'pause' | 'travel' | 'hold';
export interface FollowState {
  phase: FollowPhase;
  /** Counts hops from 1; 0 before the first. */
  hopId: number;
  /** The planchette's window centre. Reused, never reallocated. */
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** When the current phase began (exact: a phase begins when the one before it ended, not at the frame). */
  phaseStart: number;
  travelMs: number;
  pauseMs: number;
  lostCounted: boolean;
  /** The last accepted `go` or `frame` time. */
  lastAt: number;
}
export type FollowInput =
  | { readonly type: 'go'; readonly toX: number; readonly toY: number; readonly cellPx: number; readonly cellsPerSecond: number; readonly reduced: boolean }
  | { readonly type: 'frame'; readonly pointerOn: boolean | null }
  | { readonly type: 'select'; readonly hopId: number };
export type FollowEvent =
  | { readonly type: 'depart'; readonly hopId: number }
  | { readonly type: 'travel'; readonly hopId: number }
  | { readonly type: 'arrive'; readonly hopId: number }
  | { readonly type: 'lost'; readonly hopId: number }
  | { readonly type: 'accepted'; readonly hopId: number };
const NO_EVENTS: readonly FollowEvent[] = Object.freeze([]);
export function createFollow(x: number, y: number): FollowState {
  return {
    phase: 'idle',
    hopId: 0,
    x,
    y,
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    phaseStart: 0,
    travelMs: 0,
    pauseMs: 0,
    lostCounted: false,
    lastAt: Number.NEGATIVE_INFINITY,
  };
}
export function cloneFollow(state: FollowState): FollowState {
  return { ...state };
}
/** Cosine ease: starts and stops softly; its peak speed is pi / 2 (1.57) times the mean speed. */
export function ease(p: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));
}
/**
 * One step. A `go` is stale only when earlier than the last accepted time (it may share a frame's time);
 * a `frame` must be later. A `select` ignores time entirely: it counts only in the hold of its own hop.
 */
export function stepFollow(state: FollowState, input: FollowInput, now: number): FollowEvent[] {
  if (input.type === 'select') {
    if (state.phase === 'hold' && input.hopId === state.hopId) return [{ type: 'accepted', hopId: state.hopId }];
    return NO_EVENTS as FollowEvent[];
  }
  if (!Number.isFinite(now)) return NO_EVENTS as FollowEvent[];
  if (input.type === 'go') {
    if (now < state.lastAt) return NO_EVENTS as FollowEvent[];
    state.lastAt = now;
    state.hopId += 1;
    state.phase = 'pause';
    state.fromX = state.x;
    state.fromY = state.y;
    state.toX = input.toX;
    state.toY = input.toY;
    state.phaseStart = now;
    state.lostCounted = false;
    const speed = input.cellsPerSecond;
    if (input.reduced) {
      state.travelMs = 0;
      state.pauseMs = stepPauseMs(speed);
    } else {
      state.travelMs = glideMs(Math.hypot(state.toX - state.x, state.toY - state.y), input.cellPx, speed);
      state.pauseMs = FOLLOW_CONFIG.pauseMs;
    }
    return [{ type: 'depart', hopId: state.hopId }];
  }
  // frame
  if (!(now > state.lastAt)) return NO_EVENTS as FollowEvent[];
  state.lastAt = now;
  let events: FollowEvent[] | null = null;
  const push = (e: FollowEvent): void => {
    (events ??= []).push(e);
  };
  if (state.phase === 'pause' && now - state.phaseStart >= state.pauseMs) {
    state.phaseStart += state.pauseMs;
    state.phase = 'travel';
    push({ type: 'travel', hopId: state.hopId });
    if (state.travelMs <= 0) {
      // A step move: jump to the target; the hold begins at once.
      state.x = state.toX;
      state.y = state.toY;
      state.phase = 'hold';
      push({ type: 'arrive', hopId: state.hopId });
    }
  }
  if (state.phase === 'travel') {
    const p = (now - state.phaseStart) / state.travelMs;
    if (p >= 1) {
      state.x = state.toX;
      state.y = state.toY;
      state.phaseStart += state.travelMs;
      state.phase = 'hold';
      push({ type: 'arrive', hopId: state.hopId });
    } else {
      const e = ease(p);
      state.x = state.fromX + (state.toX - state.fromX) * e;
      state.y = state.fromY + (state.toY - state.fromY) * e;
    }
  }
  if (state.phase === 'hold' && !state.lostCounted && input.pointerOn === false && now - state.phaseStart >= FOLLOW_CONFIG.catchUpMs) {
    state.lostCounted = true;
    push({ type: 'lost', hopId: state.hopId });
  }
  return events ?? (NO_EVENTS as FollowEvent[]);
}
