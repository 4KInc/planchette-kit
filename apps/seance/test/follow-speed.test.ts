import { describe, expect, it } from 'vitest';
import { FOLLOW_CONFIG, effectiveSpeed, glideMs, stepPauseMs, type FollowSpeed } from '../src/follow-speed';
describe('FOLLOW_CONFIG', () => {
  it('holds the approved figures', () => {
    expect(FOLLOW_CONFIG.cellsPerSecond).toEqual({ slow: 0.9, medium: 1.5, fast: 2.4 });
    expect(FOLLOW_CONFIG.levelFactor).toEqual([1, 0.75, 0.5]);
    expect(FOLLOW_CONFIG).toMatchObject({ minCellsPerSecond: 0.35, minHopMs: 900, pauseMs: 400, stepPauseBaseMs: 1800, stepPauseMinMs: 500, catchUpMs: 1500 });
  });
});
describe('effectiveSpeed', () => {
  const table: Array<[FollowSpeed, 0 | 1 | 2, number]> = [
    ['slow', 0, 0.9], ['slow', 1, 0.675], ['slow', 2, 0.45],
    ['medium', 0, 1.5], ['medium', 1, 1.125], ['medium', 2, 0.75],
    ['fast', 0, 2.4], ['fast', 1, 1.8], ['fast', 2, 1.2],
  ];
  it.each(table)('%s at level %i is %f cells per second', (speed, level, expected) => {
    expect(effectiveSpeed(speed, level)).toBeCloseTo(expected, 9);
  });
  it('lowers the slow speed too, and never goes below the floor', () => {
    expect(effectiveSpeed('slow', 2)).toBeLessThan(effectiveSpeed('slow', 0));
    expect(effectiveSpeed('slow', 2)).toBeGreaterThanOrEqual(FOLLOW_CONFIG.minCellsPerSecond);
  });
});
describe('glideMs', () => {
  it('is never shorter than the minimum hop', () => {
    expect(glideMs(10, 96, 2.4)).toBe(900);
    expect(glideMs(0, 96, 1)).toBe(900);
  });
  it('is distance over speed for a long hop: three columns (370 px) at slow, 96 px cells', () => {
    expect(glideMs(370, 96, 0.9)).toBeCloseTo((370 / (96 * 0.9)) * 1000, 6);
    expect(glideMs(370, 96, 0.9)).toBeGreaterThan(4200);
    expect(glideMs(370, 96, 0.45)).toBeCloseTo(2 * glideMs(370, 96, 0.9), 6);
  });
  it('a bad distance counts as none', () => {
    expect(glideMs(Number.NaN, 96, 1)).toBe(900);
    expect(glideMs(-5, 96, 1)).toBe(900);
  });
});
describe('stepPauseMs (reduced motion)', () => {
  it('is 1800 ms over the speed, at least 500, so a slower speed pauses longer', () => {
    expect(stepPauseMs(0.9)).toBe(2000);
    expect(stepPauseMs(1.5)).toBe(1200);
    expect(stepPauseMs(2.4)).toBe(750);
    expect(stepPauseMs(10)).toBe(500);
    expect(stepPauseMs(0.45)).toBe(4000);
  });
});
