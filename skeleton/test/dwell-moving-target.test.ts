import { describe, expect, it } from 'vitest';
import { createDwellState, stepDwell, type DwellState } from '../src/engine/dwell';
import { defaultProfile, type Profile } from '../src/engine/profile';
import type { DwellTarget } from '../src/engine/targets';
/**
 * What the dwell engine does with a target that moves under the pointer. Séance's Follow Round
 * (.kiro/specs/seance/design.md, "Moving targets and the dwell engine") is built on these four facts, so they are
 * pinned here: a later engine change cannot break Follow without failing this file. Setup: the default Profile with
 * `dwellTime` 2100 (graceTime 150 ms), a frame every 16 ms, a 100 px target, the pointer on its centre.
 */
const P: Profile = { ...defaultProfile, dwellTime: 2100 };
const make = (id: string, x: number, role: DwellTarget['role'] = 'default'): DwellTarget => ({ id, rect: { x, y: 0, width: 100, height: 100 }, autoRepeat: false, role });
function run(to: number, targetAt: (t: number) => DwellTarget, pointerAt: (t: number) => { x: number; y: number }): number[] {
  const s: DwellState = createDwellState();
  const selects: number[] = [];
  for (let t = 0; t <= to; t += 16) {
    for (const e of stepDwell(s, { pointer: pointerAt(t), targets: [targetAt(t)] }, t + 1, P)) if (e.type === 'select') selects.push(t);
  }
  return selects;
}
const still = () => ({ x: 50, y: 50 });
describe('moving targets and the dwell engine', () => {
  it('A: a target the pointer rides, registered as a default target, selects while it is still moving', () => {
    const selects = run(4000, (t) => make('p', t * 0.06), (t) => ({ x: t * 0.06 + 50, y: 50 }));
    expect(selects).toEqual([2112]);
  });
  it('B: the same id, a rest-area for 1000 ms (longer than the grace time), then default again: a new stay selects again', () => {
    const selects = run(6000, (t) => make('p', 0, t >= 2500 && t < 3500 ? 'rest-area' : 'default'), still);
    expect(selects).toEqual([2112, 5616]);
  });
  it('C: a new id at the end of the same gap starts a new stay, with the same result', () => {
    const selects = run(6000, (t) => (t >= 2500 && t < 3500 ? make('p1', 0, 'rest-area') : t >= 3500 ? make('p2', 0) : make('p1', 0)), still);
    expect(selects).toEqual([2112, 5616]);
  });
  it('D: the same id, a rest-area for 100 ms (inside the grace time): the finished stay resumes and does not select again', () => {
    const selects = run(8000, (t) => make('p', 0, t >= 2500 && t < 2600 ? 'rest-area' : 'default'), still);
    expect(selects).toEqual([2112]);
  });
  it('a rest-area target never selects, however long the pointer stays on it', () => {
    expect(run(6000, () => make('p', 0, 'rest-area'), still)).toEqual([]);
  });
});
