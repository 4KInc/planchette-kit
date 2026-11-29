import { describe, expect, it } from 'vitest';
import { FOLLOW_CONFIG, glideMs, stepPauseMs } from '../src/follow-speed';
import { cloneFollow, createFollow, stepFollow, type FollowEvent, type FollowState } from '../src/follow';
const GO = { type: 'go', toX: 400, toY: 100, cellPx: 96, cellsPerSecond: 1.5, reduced: false } as const;
/** Frames every `dt` ms from `from` to `to`; returns every event with its time. */
function run(s: FollowState, from: number, to: number, dt = 16, pointerOn: boolean | null = true): Array<FollowEvent & { at: number }> {
  const out: Array<FollowEvent & { at: number }> = [];
  for (let t = from; t <= to; t += dt) for (const e of stepFollow(s, { type: 'frame', pointerOn }, t)) out.push({ ...e, at: t });
  return out;
}
describe('a glide hop', () => {
  it('goes pause, travel, hold in order and ends exactly on the target', () => {
    const s = createFollow(100, 100);
    expect(stepFollow(s, GO, 1000)).toEqual([{ type: 'depart', hopId: 1 }]);
    expect(s.phase).toBe('pause');
    const travelMs = glideMs(300, 96, 1.5);
    const ev = run(s, 1016, 1000 + FOLLOW_CONFIG.pauseMs + travelMs + 100);
    expect(ev.map((e) => e.type)).toEqual(['travel', 'arrive']);
    expect(s.phase).toBe('hold');
    expect([s.x, s.y]).toEqual([400, 100]);
    expect(ev.filter((e) => e.type === 'arrive')).toHaveLength(1);
  });
  it('starts softly: the first frames of the travel move less than the middle ones', () => {
    const s = createFollow(0, 0);
    stepFollow(s, { ...GO, toX: 900, toY: 0 }, 0);
    const xs: number[] = [];
    for (let t = 16; t <= 2000; t += 16) {
      stepFollow(s, { type: 'frame', pointerOn: true }, t);
      xs.push(s.x);
    }
    const early = xs[26]! - xs[25]!;
    const mid = xs[60]! - xs[59]!;
    expect(early).toBeLessThan(mid);
  });
});
describe('a step move (reduced motion)', () => {
  it('waits the step pause, then jumps with no position in between, and holds', () => {
    const s = createFollow(100, 100);
    stepFollow(s, { ...GO, reduced: true }, 0);
    const pause = stepPauseMs(1.5);
    const seen = new Set<string>();
    const events: string[] = [];
    for (let t = 16; t <= pause + 200; t += 16) {
      for (const e of stepFollow(s, { type: 'frame', pointerOn: true }, t)) events.push(e.type);
      seen.add(`${s.x},${s.y}`);
    }
    expect([...seen].sort()).toEqual(['100,100', '400,100']);
    expect(events).toEqual(['travel', 'arrive']);
    expect(s.phase).toBe('hold');
  });
});
describe('select', () => {
  it('counts only in the hold of its own hop', () => {
    const s = createFollow(100, 100);
    stepFollow(s, GO, 0);
    expect(stepFollow(s, { type: 'select', hopId: 1 }, 10)).toEqual([]); // pause
    run(s, 16, 600);
    expect(s.phase).toBe('travel');
    expect(stepFollow(s, { type: 'select', hopId: 1 }, 700)).toEqual([]); // travel
    run(s, 616, 6000);
    expect(s.phase).toBe('hold');
    expect(stepFollow(s, { type: 'select', hopId: 0 }, 7000)).toEqual([]); // an old id
    expect(stepFollow(s, { type: 'select', hopId: 2 }, 7000)).toEqual([]); // an id that does not exist yet
    expect(stepFollow(s, { type: 'select', hopId: 1 }, 7000)).toEqual([{ type: 'accepted', hopId: 1 }]);
  });
  it('an ignored select changes nothing', () => {
    const s = createFollow(100, 100);
    stepFollow(s, GO, 0);
    const before = cloneFollow(s);
    stepFollow(s, { type: 'select', hopId: 1 }, 100);
    expect(s).toEqual(before);
  });
});
describe('lost', () => {
  const arrived = (): FollowState => {
    const s = createFollow(100, 100);
    stepFollow(s, { ...GO, reduced: true }, 0);
    run(s, 16, stepPauseMs(1.5) + 32);
    return s;
  };
  it('counts once, after the catch-up wait, with the pointer off', () => {
    const s = arrived();
    const start = s.phaseStart;
    expect(run(s, s.lastAt + 16, start + FOLLOW_CONFIG.catchUpMs - 40, 16, false)).toEqual([]);
    const ev = run(s, s.lastAt + 16, start + FOLLOW_CONFIG.catchUpMs + 4000, 16, false);
    expect(ev.map((e) => e.type)).toEqual(['lost']);
    expect(s.phase).toBe('hold'); // the planchette keeps waiting
  });
  it('never with the pointer on it, and never when no pointer position is known', () => {
    for (const on of [true, null]) {
      const s = arrived();
      expect(run(s, s.lastAt + 16, s.phaseStart + 8000, 16, on)).toEqual([]);
    }
  });
  it('never during the pause or the travel', () => {
    const s = createFollow(0, 0);
    stepFollow(s, { ...GO, toX: 900 }, 0);
    expect(run(s, 16, 2000, 16, false).filter((e) => e.type === 'lost')).toEqual([]);
  });
});
describe('go, time and frame rate', () => {
  it('a go during a travel starts the new hop from where the planchette is', () => {
    const s = createFollow(0, 0);
    stepFollow(s, { ...GO, toX: 900, toY: 0 }, 0);
    run(s, 16, 1200);
    const at = { x: s.x, y: s.y };
    expect(s.phase).toBe('travel');
    expect(at.x).toBeGreaterThan(0);
    stepFollow(s, { ...GO, toX: 0, toY: 0 }, 1216);
    expect(s.hopId).toBe(2);
    expect([s.fromX, s.fromY]).toEqual([at.x, at.y]);
    expect(s.phase).toBe('pause');
  });
  it('ignores a frame that is not later, and a go that is earlier than the last time', () => {
    const s = createFollow(0, 0);
    stepFollow(s, GO, 100);
    stepFollow(s, { type: 'frame', pointerOn: true }, 200);
    const before = cloneFollow(s);
    expect(stepFollow(s, { type: 'frame', pointerOn: true }, 200)).toEqual([]);
    expect(stepFollow(s, { type: 'frame', pointerOn: true }, 150)).toEqual([]);
    expect(stepFollow(s, GO, 150)).toEqual([]);
    expect(stepFollow(s, { type: 'frame', pointerOn: true }, Number.NaN)).toEqual([]);
    expect(s).toEqual(before);
  });
  it('arrives at the same time at 10 fps and at 120 fps, within one frame', () => {
    const arrival = (dt: number): number => {
      const s = createFollow(0, 0);
      stepFollow(s, GO, 0);
      return run(s, dt, 9000, dt).find((e) => e.type === 'arrive')!.at;
    };
    const exact = FOLLOW_CONFIG.pauseMs + glideMs(Math.hypot(400, 100), 96, 1.5);
    expect(Math.abs(arrival(100) - exact)).toBeLessThan(100);
    expect(Math.abs(arrival(1000 / 120) - exact)).toBeLessThan(1000 / 120);
  });
});
