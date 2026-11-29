/**
 * round-type.ts: the two Round types and the two saved preferences (requirements.md, Requirement 20).
 * Pure: no DOM, no storage.
 */
import type { InputMode } from '@planchette/skeleton';
import { isFollowSpeed, type FollowSpeed } from './follow-speed.js';
export type RoundType = 'spell' | 'follow';
export interface SeancePrefs {
  readonly roundType: RoundType;
  readonly followSpeed: FollowSpeed;
}
export const DEFAULT_SEANCE_PREFS: SeancePrefs = { roundType: 'spell', followSpeed: 'slow' };
export function isRoundType(v: unknown): v is RoundType {
  return v === 'spell' || v === 'follow';
}
/** Modes that have a pointer. Follow needs one; the scanning modes do not have one. */
export function hasPointer(mode: InputMode): boolean {
  return mode === 'head + dwell' || mode === 'head + gesture' || mode === 'mouse';
}
/** The Round type a Round actually has: Follow only where there is a pointer. The saved choice is never changed by this. */
export function effectiveRoundType(saved: RoundType, mode: InputMode): RoundType {
  return saved === 'follow' && hasPointer(mode) ? 'follow' : 'spell';
}
/** Reads the preferences of a stored `seance` field, one value at a time: a bad value becomes that field's default. */
export function readPrefs(value: unknown): SeancePrefs {
  const o = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    roundType: isRoundType(o.roundType) ? o.roundType : DEFAULT_SEANCE_PREFS.roundType,
    followSpeed: isFollowSpeed(o.followSpeed) ? o.followSpeed : DEFAULT_SEANCE_PREFS.followSpeed,
  };
}
