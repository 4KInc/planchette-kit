import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { InputMode } from '@planchette/skeleton';
import { DEFAULT_SEANCE_PREFS, effectiveRoundType, readPrefs } from '../src/round-type';
import { KEY_SEANCE, readSeanceProfile, writeSeanceProfile } from '../src/seance-storage';
import { MemoryStorage } from './memory-storage';
const MODES: InputMode[] = ['head + dwell', 'head + gesture', 'scan', 'gesture scan', 'mouse'];
describe('effectiveRoundType', () => {
  it('Follow is Follow only in the three modes with a pointer; Spell is always Spell', () => {
    expect(MODES.map((m) => effectiveRoundType('follow', m))).toEqual(['follow', 'follow', 'spell', 'spell', 'follow']);
    expect(MODES.map((m) => effectiveRoundType('spell', m))).toEqual(['spell', 'spell', 'spell', 'spell', 'spell']);
  });
});
describe('readPrefs', () => {
  it('reads each field alone', () => {
    expect(readPrefs(undefined)).toEqual(DEFAULT_SEANCE_PREFS);
    expect(readPrefs({ roundType: 'follow' })).toEqual({ roundType: 'follow', followSpeed: 'slow' });
    expect(readPrefs({ roundType: 'x', followSpeed: 'medium' })).toEqual({ roundType: 'spell', followSpeed: 'medium' });
    expect(readPrefs([])).toEqual(DEFAULT_SEANCE_PREFS);
    expect(readPrefs(7)).toEqual(DEFAULT_SEANCE_PREFS);
  });
});
describe('Feature: seance, Property 24: Preferences', () => {
  it('for any stored string the preferences never throw and are always allowed values', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.jsonValue().map((v) => JSON.stringify({ version: 1, profile: {}, seance: v }))), (raw) => {
        const s = new MemoryStorage();
        s.setItem(KEY_SEANCE, raw);
        const read = readSeanceProfile(s);
        expect(['spell', 'follow']).toContain(read.seance.roundType);
        expect(['slow', 'medium', 'fast']).toContain(read.seance.followSpeed);
      }),
      { numRuns: 200 },
    );
  });
  it('a valid record round-trips, and a bad value in one field leaves the other and the Profile intact', () => {
    fc.assert(
      fc.property(fc.constantFrom('spell', 'follow'), fc.constantFrom('slow', 'medium', 'fast'), fc.integer({ min: 400, max: 3000 }), (roundType, followSpeed, dwellTime) => {
        const s = new MemoryStorage();
        writeSeanceProfile(s, { dwellTime }, { roundType, followSpeed });
        expect(readSeanceProfile(s)).toEqual({ profile: { dwellTime }, usedDefault: false, seance: { roundType, followSpeed } });
        s.setItem(KEY_SEANCE, JSON.stringify({ version: 1, profile: { dwellTime }, seance: { roundType: 42, followSpeed } }));
        expect(readSeanceProfile(s)).toEqual({ profile: { dwellTime }, usedDefault: false, seance: { roundType: 'spell', followSpeed } });
      }),
      { numRuns: 100 },
    );
  });
});
