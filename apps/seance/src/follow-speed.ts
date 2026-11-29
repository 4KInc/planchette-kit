/**
 * follow-speed.ts: the speed rules of a Follow Round (requirements.md, Requirements 21 and 22).
 * Pure: no DOM, no clock. Every number is in `FOLLOW_CONFIG`, the single place to change a speed.
 */
import type { SupportLevel } from './support.js';
export type FollowSpeed = 'slow' | 'medium' | 'fast';
export const FOLLOW_CONFIG = {
  /** Speed in board cells per second (a cell is the rendered cell size `s`). */
  cellsPerSecond: { slow: 0.9, medium: 1.5, fast: 2.4 },
  /** What Support does to the chosen speed, by level 0, 1, 2. */
  levelFactor: [1, 0.75, 0.5],
  minCellsPerSecond: 0.35,
  /** Glide: the shortest hop, and the pause before it leaves. */
  minHopMs: 900,
  pauseMs: 400,
  /** Step move (reduced motion): the pause is `stepPauseBaseMs / speed`, never below `stepPauseMinMs`. */
  stepPauseBaseMs: 1800,
  stepPauseMinMs: 500,
  /** How long the planchette waits at a letter before a pointer that is not on it counts one Lost. */
  catchUpMs: 1500,
} as const;
export const FOLLOW_SPEEDS: readonly FollowSpeed[] = ['slow', 'medium', 'fast'];
export function isFollowSpeed(v: unknown): v is FollowSpeed {
  return v === 'slow' || v === 'medium' || v === 'fast';
}
/** The speed in force (cells per second): the chosen speed times the Support factor, never below the floor, never above the chosen speed. */
export function effectiveSpeed(chosen: FollowSpeed, level: SupportLevel): number {
  const base = FOLLOW_CONFIG.cellsPerSecond[chosen];
  const factor = FOLLOW_CONFIG.levelFactor[level] ?? 1;
  return Math.min(base, Math.max(FOLLOW_CONFIG.minCellsPerSecond, base * factor));
}
/** Travel time of a glide over `distancePx` at `cellsPerSecond` with cells of `cellPx`: at least `minHopMs`. */
export function glideMs(distancePx: number, cellPx: number, cellsPerSecond: number): number {
  const d = Number.isFinite(distancePx) && distancePx > 0 ? distancePx : 0;
  const pxPerSecond = Math.max(1e-9, cellPx * cellsPerSecond);
  return Math.max(FOLLOW_CONFIG.minHopMs, (d / pxPerSecond) * 1000);
}
/** The pause of a step move (reduced motion): longer at a slower speed. */
export function stepPauseMs(cellsPerSecond: number): number {
  const v = Math.max(1e-9, cellsPerSecond);
  return Math.max(FOLLOW_CONFIG.stepPauseMinMs, Math.round(FOLLOW_CONFIG.stepPauseBaseMs / v));
}
