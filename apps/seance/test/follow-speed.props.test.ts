import fc from 'fast-check';
import { describe, it } from 'vitest';
import { FOLLOW_CONFIG, effectiveSpeed, glideMs, stepPauseMs, FOLLOW_SPEEDS } from '../src/follow-speed';
const speedArb = fc.constantFrom(...FOLLOW_SPEEDS);
const levelArb = fc.constantFrom<0 | 1 | 2>(0, 1, 2);
describe('Feature: seance, Property 19: Follow speed', () => {
  it('the effective speed is never above the chosen one, never below the floor, and never rises with the level', () => {
    fc.assert(
      fc.property(speedArb, levelArb, levelArb, (speed, a, b) => {
        const v = effectiveSpeed(speed, a);
        const w = effectiveSpeed(speed, b);
        if (v > FOLLOW_CONFIG.cellsPerSecond[speed]) return false;
        if (v < FOLLOW_CONFIG.minCellsPerSecond) return false;
        return a <= b ? w <= v : w >= v;
      }),
      { numRuns: 200 },
    );
  });
  it('a glide takes at least the minimum, never less for a longer hop, never less at a lower speed', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 2000, noNaN: true }), fc.double({ min: 0, max: 2000, noNaN: true }), fc.integer({ min: 64, max: 400 }), fc.double({ min: 0.3, max: 3, noNaN: true }), fc.double({ min: 0.3, max: 3, noNaN: true }), (d1, d2, cell, v1, v2) => {
        const [near, far] = d1 <= d2 ? [d1, d2] : [d2, d1];
        const [slow, fast] = v1 <= v2 ? [v1, v2] : [v2, v1];
        return glideMs(near, cell, fast) >= FOLLOW_CONFIG.minHopMs && glideMs(far, cell, fast) >= glideMs(near, cell, fast) && glideMs(near, cell, slow) >= glideMs(near, cell, fast);
      }),
      { numRuns: 200 },
    );
  });
  it('the step-move pause never falls as the speed drops, and is at least the minimum', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.1, max: 5, noNaN: true }), fc.double({ min: 0.1, max: 5, noNaN: true }), (v1, v2) => {
        const [slow, fast] = v1 <= v2 ? [v1, v2] : [v2, v1];
        return stepPauseMs(slow) >= stepPauseMs(fast) && stepPauseMs(fast) >= FOLLOW_CONFIG.stepPauseMinMs;
      }),
      { numRuns: 200 },
    );
  });
});
