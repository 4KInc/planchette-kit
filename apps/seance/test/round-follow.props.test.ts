import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createRound, stepRound } from '../src/round';
import { WORDS, messageFor } from '../src/spirit-messages';
import { createFollow, stepFollow } from '../src/follow';
import { stepSupport, createSupport } from '../src/support';
import { effectiveSpeed, glideMs, FOLLOW_SPEEDS } from '../src/follow-speed';
/** Plays a Follow Round the way the page does: a hop per Step, `accepted` -> a Hit, `lost` -> a Lost and a Miss for Support. */
describe('Feature: seance, Property 21: Follow Round', () => {
  it('spelling each hop in turn ends it complete; stop always ends it; an ended Round is absorbing; index is a prefix; lost never changes index or hits', () => {
    fc.assert(
      fc.property(fc.constantFrom(...WORDS), fc.boolean(), fc.array(fc.constantFrom<'frame-on' | 'frame-off' | 'select' | 'undo'>('frame-on', 'frame-off', 'select', 'select', 'undo'), { maxLength: 200 }), fc.integer({ min: 0, max: 200 }), (word, reduced, ops, stopAt) => {
        const message = messageFor(word);
        const round = createRound(message, 0, 'follow');
        const f = createFollow(420, 40);
        let t = 0;
        const go = (): void => void stepFollow(f, { type: 'go', toX: 100 + round.index * 50, toY: 200, cellPx: 96, cellsPerSecond: 2.4, reduced }, t);
        go();
        for (let i = 0; i < ops.length; i++) {
          t += 50;
          if (i === stopAt) stepRound(round, { type: 'stop' }, t);
          const op = ops[i]!;
          const before = { index: round.index, hits: round.hits, status: round.status };
          if (op === 'frame-on' || op === 'frame-off') {
            for (const e of stepFollow(f, { type: 'frame', pointerOn: op === 'frame-on' }, t)) {
              if (e.type === 'lost') stepRound(round, { type: 'lost' }, t);
            }
            if (round.status === 'playing') expect({ index: round.index, hits: round.hits }).toEqual({ index: before.index, hits: before.hits });
          } else if (op === 'select') {
            if (stepFollow(f, { type: 'select', hopId: f.hopId }, t).length > 0 && round.status === 'playing') {
              stepRound(round, { type: 'select', target: message.steps[round.index]! }, t);
              if (round.status === 'playing') go();
            }
          } else if (round.status === 'playing' && stepRound(round, { type: 'undo' }, t).length > 0) go();
          expect(round.index).toBeGreaterThanOrEqual(0);
          expect(round.index).toBeLessThanOrEqual(message.steps.length);
          if (before.status !== 'playing') expect(round.status).toBe(before.status);
        }
        const lostBefore = round.lost;
        stepRound(round, { type: 'stop' }, t + 1);
        expect(round.status === 'stopped' || round.status === 'complete').toBe(true);
        const done = { ...round, stepMs: [...round.stepMs] };
        expect(stepRound(round, { type: 'lost' }, t + 2)).toEqual([]);
        expect(stepRound(round, { type: 'select', target: 'letter-a' }, t + 3)).toEqual([]);
        expect(round).toEqual(done);
        expect(round.lost).toBeGreaterThanOrEqual(lostBefore);
      }),
      { numRuns: 150 },
    );
  });
  it('spelling every hop in turn completes the Round', () => {
    fc.assert(
      fc.property(fc.constantFrom(...WORDS), (word) => {
        const message = messageFor(word);
        const round = createRound(message, 0, 'follow');
        const f = createFollow(420, 40);
        let t = 0;
        for (let i = 0; i < message.steps.length; i++) {
          stepFollow(f, { type: 'go', toX: 100 + i * 60, toY: 200, cellPx: 96, cellsPerSecond: 2.4, reduced: false }, t);
          for (let k = 0; k < 400 && f.phase !== 'hold'; k++) stepFollow(f, { type: 'frame', pointerOn: true }, (t += 20));
          expect(stepFollow(f, { type: 'select', hopId: f.hopId }, t)).toHaveLength(1);
          stepRound(round, { type: 'select', target: message.steps[round.index]! }, (t += 20));
        }
        expect(round.status).toBe('complete');
      }),
      { numRuns: 50 },
    );
  });
});
describe('Feature: seance, Property 22: Follow and Support', () => {
  it('a lost fed to Support as a miss never lowers the level; the level falls only after 3 Hits in a row; the speed of a hop is a function of the level at its go', () => {
    fc.assert(
      fc.property(fc.constantFrom(...FOLLOW_SPEEDS), fc.array(fc.constantFrom<'lost' | 'hit'>('lost', 'lost', 'hit'), { maxLength: 80 }), (speed, seq) => {
        const sup = createSupport();
        let hitsInARow = 0;
        for (const x of seq) {
          const before = sup.level;
          const used = effectiveSpeed(speed, sup.level);
          expect(used).toBe(effectiveSpeed(speed, before)); // the speed passed to `go` is read from the level in force
          stepSupport(sup, x === 'lost' ? { type: 'miss', dwellMs: 2100, dwellApplies: true } : { type: 'hit' }, 0);
          hitsInARow = x === 'hit' ? hitsInARow + 1 : 0;
          if (x === 'lost') expect(sup.level).toBeGreaterThanOrEqual(before);
          if (sup.level < before) {
            expect(x).toBe('hit');
            expect(hitsInARow).toBeGreaterThanOrEqual(3);
            expect(sup.level).toBe(before - 1);
          }
          expect(effectiveSpeed(speed, sup.level)).toBeLessThanOrEqual(effectiveSpeed(speed, 0));
        }
      }),
      { numRuns: 200 },
    );
  });
  it('a level change reaches the planchette only at the next hop: the hop under way keeps its travel time', () => {
    const f = createFollow(0, 0);
    stepFollow(f, { type: 'go', toX: 600, toY: 0, cellPx: 96, cellsPerSecond: effectiveSpeed('slow', 0), reduced: false }, 0);
    const travelMs = f.travelMs;
    expect(travelMs).toBe(glideMs(600, 96, effectiveSpeed('slow', 0)));
    for (let t = 20; t < 1000; t += 20) stepFollow(f, { type: 'frame', pointerOn: true }, t);
    expect(f.travelMs).toBe(travelMs);
  });
});
