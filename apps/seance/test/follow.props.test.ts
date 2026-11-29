import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cloneFollow, createFollow, stepFollow, type FollowEvent, type FollowInput, type FollowState } from '../src/follow';
import { FOLLOW_CONFIG, glideMs } from '../src/follow-speed';
const CELLS = [{ x: 200, y: 160 }, { x: 640, y: 160 }, { x: 420, y: 400 }, { x: 100, y: 700 }, { x: 800, y: 700 }];
const goArb = fc.record({
  type: fc.constant('go' as const),
  to: fc.constantFrom(...CELLS),
  cellPx: fc.constantFrom(96, 148),
  cellsPerSecond: fc.double({ min: 0.35, max: 2.4, noNaN: true }),
  reduced: fc.boolean(),
}).map((g): FollowInput => ({ type: 'go', toX: g.to.x, toY: g.to.y, cellPx: g.cellPx, cellsPerSecond: g.cellsPerSecond, reduced: g.reduced }));
const inputArb: fc.Arbitrary<FollowInput> = fc.oneof(
  { weight: 2, arbitrary: goArb },
  { weight: 12, arbitrary: fc.constantFrom<boolean | null>(true, false, null).map((pointerOn): FollowInput => ({ type: 'frame', pointerOn })) },
  { weight: 3, arbitrary: fc.integer({ min: 0, max: 8 }).map((hopId): FollowInput => ({ type: 'select', hopId })) },
);
/** Increasing times in half the runs, arbitrary (repeats, backwards, jumps) in the rest. */
const runArb = fc.boolean().chain((mono) =>
  fc.array(fc.record({ input: inputArb, dt: mono ? fc.integer({ min: 1, max: 400 }) : fc.integer({ min: -100, max: 2500 }) }), { maxLength: 120 }),
);
describe('Feature: seance, Property 20: Hops', () => {
  it('a select is accepted only in the hold of its own hop, and an ignored select changes nothing', () => {
    fc.assert(
      fc.property(runArb, (items) => {
        const s = createFollow(420, 40);
        let t = 0;
        for (const { input, dt } of items) {
          t += dt;
          const before = cloneFollow(s);
          const ev = stepFollow(s, input, t);
          if (input.type === 'select') {
            const ok = before.phase === 'hold' && input.hopId === before.hopId;
            expect(ev.length > 0).toBe(ok);
            if (!ok) expect(s).toEqual(before);
          }
        }
      }),
      { numRuns: 200 },
    );
  });
  it('each hop yields at most one lost, and never in the pause or the travel', () => {
    fc.assert(
      fc.property(runArb, (items) => {
        const s = createFollow(420, 40);
        const lostBy = new Map<number, number>();
        let t = 0;
        for (const { input, dt } of items) {
          t += dt;
          const ev = stepFollow(s, input, t);
          for (const e of ev) {
            if (e.type === 'lost') {
              lostBy.set(e.hopId, (lostBy.get(e.hopId) ?? 0) + 1);
              expect(s.phase).toBe('hold');
            }
          }
        }
        for (const n of lostBy.values()) expect(n).toBe(1);
      }),
      { numRuns: 200 },
    );
  });
  it('in a glide the position is continuous within the speed bound, and arrival is exactly the target; a step move shows only two positions', () => {
    fc.assert(
      fc.property(fc.constantFrom(...CELLS), fc.constantFrom(96, 148), fc.double({ min: 0.35, max: 2.4, noNaN: true }), fc.constantFrom(8, 16, 33, 100), (to, cellPx, v, dt) => {
        const s = createFollow(420, 40);
        stepFollow(s, { type: 'go', toX: to.x, toY: to.y, cellPx, cellsPerSecond: v, reduced: false }, 0);
        const travel = glideMs(Math.hypot(to.x - 420, to.y - 40), cellPx, v);
        let prev = { x: s.x, y: s.y };
        let arrived = false;
        for (let t = dt; t <= FOLLOW_CONFIG.pauseMs + travel + 500; t += dt) {
          for (const e of stepFollow(s, { type: 'frame', pointerOn: true }, t)) if (e.type === 'arrive') arrived = true;
          const step = Math.hypot(s.x - prev.x, s.y - prev.y);
          // cosine easing peaks at 1.57 x the mean speed; the bound is 2 x, plus a pixel of rounding
          expect(step).toBeLessThanOrEqual(2 * ((Math.hypot(to.x - 420, to.y - 40)) / travel) * dt + 1);
          prev = { x: s.x, y: s.y };
        }
        expect(arrived).toBe(true);
        expect([s.x, s.y]).toEqual([to.x, to.y]);
        const r = createFollow(420, 40);
        stepFollow(r, { type: 'go', toX: to.x, toY: to.y, cellPx, cellsPerSecond: v, reduced: true }, 0);
        const seen = new Set<string>();
        for (let t = dt; t <= 6000; t += dt) {
          stepFollow(r, { type: 'frame', pointerOn: true }, t);
          seen.add(`${r.x},${r.y}`);
        }
        expect([...seen].every((p) => p === '420,40' || p === `${to.x},${to.y}`)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
  it('the same inputs give the same states', () => {
    fc.assert(
      fc.property(runArb, (items) => {
        const run = (): { s: FollowState; ev: FollowEvent[] } => {
          const s = createFollow(420, 40);
          const ev: FollowEvent[] = [];
          let t = 0;
          for (const { input, dt } of items) {
            t += dt;
            ev.push(...stepFollow(s, input, t));
          }
          return { s, ev };
        };
        expect(run()).toEqual(run());
      }),
      { numRuns: 100 },
    );
  });
  it('the arrival time does not depend on the frame rate by more than one frame', () => {
    fc.assert(
      fc.property(fc.constantFrom(...CELLS), fc.double({ min: 0.35, max: 2.4, noNaN: true }), fc.constantFrom(10, 15, 30, 60, 120), (to, v, fps) => {
        const dt = 1000 / fps;
        const s = createFollow(420, 40);
        stepFollow(s, { type: 'go', toX: to.x, toY: to.y, cellPx: 96, cellsPerSecond: v, reduced: false }, 0);
        let at = -1;
        for (let t = dt; t < 60_000 && at < 0; t += dt) if (stepFollow(s, { type: 'frame', pointerOn: true }, t).some((e) => e.type === 'arrive')) at = t;
        const exact = FOLLOW_CONFIG.pauseMs + glideMs(Math.hypot(to.x - 420, to.y - 40), 96, v);
        expect(at).toBeGreaterThanOrEqual(exact - 1e-6);
        expect(at - exact).toBeLessThanOrEqual(dt + 1e-6);
      }),
      { numRuns: 100 },
    );
  });
});
