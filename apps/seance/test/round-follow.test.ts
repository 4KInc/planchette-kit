import { describe, expect, it } from 'vitest';
import { createRound, stepRound } from '../src/round';
import { messageFor } from '../src/spirit-messages';
import { canOfferCarry, summarise } from '../src/summary';
const msg = messageFor('OWL');
describe('a Follow Round', () => {
  it('records its type, and a Spell Round is the default', () => {
    expect(createRound(msg, 0).roundType).toBe('spell');
    expect(createRound(msg, 0, 'follow').roundType).toBe('follow');
  });
  it('a lost counts once each, changes no Step and no other count, and ignores timestamps', () => {
    const r = createRound(msg, 1000, 'follow');
    stepRound(r, { type: 'select', target: 'letter-o' }, 1100);
    const before = { index: r.index, hits: r.hits, misses: r.misses, takenBack: r.takenBack, lastAt: r.lastAt };
    expect(stepRound(r, { type: 'lost' }, 50)).toEqual([{ type: 'lost' }]);
    expect(stepRound(r, { type: 'lost' }, 1100)).toEqual([{ type: 'lost' }]);
    expect(r.lost).toBe(2);
    expect({ index: r.index, hits: r.hits, misses: r.misses, takenBack: r.takenBack, lastAt: r.lastAt }).toEqual(before);
  });
  it('an ended Round ignores a lost', () => {
    const r = createRound(msg, 0, 'follow');
    stepRound(r, { type: 'stop' }, 10);
    expect(stepRound(r, { type: 'lost' }, 20)).toEqual([]);
    expect(r.lost).toBe(0);
  });
  it('the Summary reads the lost count and the type', () => {
    const r = createRound(msg, 0, 'follow');
    stepRound(r, { type: 'lost' }, 5);
    for (const id of msg.steps) stepRound(r, { type: 'select', target: id }, 100 + r.index * 10);
    const data = summarise(r, { dwellMs: 2100, mode: 'mouse' });
    expect(data).toMatchObject({ completed: true, lost: 1, misses: 0, roundType: 'follow' });
  });
});
describe('Carry is offered after a completed head + dwell Spell Round only (Requirement 5 AC 1, decided 28 Nov 2026)', () => {
  const finish = (type: 'spell' | 'follow') => {
    const r = createRound(msg, 0, type);
    for (const id of msg.steps) stepRound(r, { type: 'select', target: id }, 100 + r.index * 10);
    return r;
  };
  const ok = { mode: 'head + dwell', modeChangedDuringRound: false, boardReadable: true } as const;
  it('yes for Spell with every condition met', () => {
    expect(canOfferCarry(finish('spell'), ok)).toBe(true);
  });
  it('no for Follow with every other condition met (this condition alone)', () => {
    expect(canOfferCarry(finish('follow'), ok)).toBe(false);
  });
  it('each of the other four conditions alone still stops it', () => {
    const stopped = createRound(msg, 0);
    stepRound(stopped, { type: 'stop' }, 5);
    expect(canOfferCarry(stopped, ok)).toBe(false);
    expect(canOfferCarry(finish('spell'), { ...ok, mode: 'mouse' })).toBe(false);
    expect(canOfferCarry(finish('spell'), { ...ok, modeChangedDuringRound: true })).toBe(false);
    expect(canOfferCarry(finish('spell'), { ...ok, boardReadable: false })).toBe(false);
  });
});
