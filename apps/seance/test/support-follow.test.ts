import { describe, expect, it } from 'vitest';
import { effectiveSpeed } from '../src/follow-speed';
import { createSupport, stepSupport } from '../src/support';
/** In a Follow Round a Lost is fed to Support as a Miss (Requirement 22 AC 3); support.ts itself is unchanged. */
const lost = { type: 'miss', dwellMs: 2100, dwellApplies: true } as const;
describe('Support in a Follow Round', () => {
  it('two Lost in a row give level 1 and four give level 2 and the Suggestion (head + dwell only)', () => {
    const s = createSupport();
    stepSupport(s, lost, 0);
    expect(stepSupport(s, lost, 0)).toEqual([{ type: 'level', level: 1 }]);
    stepSupport(s, lost, 0);
    expect(stepSupport(s, lost, 0)).toEqual([{ type: 'level', level: 2 }, { type: 'suggest', ms: 2400 }]);
    const mouse = createSupport();
    for (let i = 0; i < 4; i++) stepSupport(mouse, { ...lost, dwellApplies: false }, 0);
    expect(mouse.level).toBe(2);
    expect(mouse.suggestion).toBeNull();
  });
  it('three Hits in a row lower the level by one', () => {
    const s = createSupport();
    for (let i = 0; i < 4; i++) stepSupport(s, lost, 0);
    for (let i = 0; i < 3; i++) stepSupport(s, { type: 'hit' }, 0);
    expect(s.level).toBe(1);
  });
  it('the speed in force at each level, for each chosen speed', () => {
    [0.9, 0.675, 0.45].forEach((v, l) => expect(effectiveSpeed('slow', l as 0 | 1 | 2)).toBeCloseTo(v, 9));
    [2.4, 1.8, 1.2].forEach((v, l) => expect(effectiveSpeed('fast', l as 0 | 1 | 2)).toBeCloseTo(v, 9));
  });
});
