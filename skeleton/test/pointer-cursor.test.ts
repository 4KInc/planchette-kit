// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InputMode, Planchette } from '../src/api-types.js';
import { CURSOR_RING_R, CURSOR_WINDOW, createPointerCursor } from '../src/ui/pointer-cursor.js';
function fake(mode: InputMode): { p: Planchette; emit: (type: string, detail: unknown) => void } {
  const t = new EventTarget();
  const p = {
    addEventListener: (type: string, fn: EventListener) => t.addEventListener(type, fn),
    removeEventListener: (type: string, fn: EventListener) => t.removeEventListener(type, fn),
    getProfile: () => ({ mode }),
  } as unknown as Planchette;
  return { p, emit: (type, detail) => t.dispatchEvent(new CustomEvent(type, { detail })) };
}
afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});
describe('createPointerCursor', () => {
  it('is an aria-hidden SVG that takes no pointer events and is hidden until the head moves', () => {
    const { p, emit } = fake('head + dwell');
    const c = createPointerCursor(p, { reducedMotion: true });
    expect(c.element.getAttribute('aria-hidden')).toBe('true');
    expect(c.element.getAttribute('focusable')).toBe('false');
    expect(c.element.getAttribute('data-visible')).toBe('false');
    emit('pointer-move', { x: 300, y: 200 });
    expect(c.element.getAttribute('data-visible')).toBe('true');
  });
  it('puts the centre of the window on the pointer', () => {
    const { p, emit } = fake('head + dwell');
    const c = createPointerCursor(p, { size: 100, reducedMotion: true });
    emit('pointer-move', { x: 300, y: 200 });
    expect(c.element.style.transform).toBe(`translate(${300 - CURSOR_WINDOW.cx}px, ${200 - CURSOR_WINDOW.cy}px)`);
  });
  it('shows in the head modes only: not with the mouse or scanning', () => {
    const { p, emit } = fake('mouse');
    const c = createPointerCursor(p, { reducedMotion: true });
    emit('pointer-move', { x: 1, y: 1 });
    expect(c.element.getAttribute('data-visible')).toBe('false');
    emit('mode-change', { mode: 'head + gesture' });
    emit('pointer-move', { x: 5, y: 5 });
    expect(c.element.getAttribute('data-visible')).toBe('true');
    emit('mode-change', { mode: 'scan' });
    expect(c.element.getAttribute('data-visible')).toBe('false');
  });
  it('draws dwell progress as the ring inside the window: quarter steps when reduced, exact otherwise', () => {
    for (const [reduced, expected] of [[true, 0.5], [false, 0.6]] as const) {
      const { p, emit } = fake('head + dwell');
      const c = createPointerCursor(p, { reducedMotion: reduced });
      emit('pointer-move', { x: 10, y: 10 });
      emit('dwell-progress', { targetId: 'a', progress: 0.6 });
      const arc = c.element.querySelector('.pk-cursor-arc')!;
      const len = 2 * Math.PI * CURSOR_RING_R;
      expect(Number(arc.getAttribute('stroke-dashoffset'))).toBeCloseTo(len * (1 - expected));
      expect(c.element.getAttribute('data-state')).toBe('filling');
      expect(CURSOR_RING_R + 3).toBeLessThan(CURSOR_WINDOW.r); // the ring (with half its stroke) sits inside the window
      c.destroy();
    }
  });
  it('shows a tick on a head select, none on a scan select, and clears it; has no animation of its own', () => {
    vi.useFakeTimers();
    const { p, emit } = fake('head + dwell');
    const c = createPointerCursor(p, { reducedMotion: true });
    emit('pointer-move', { x: 10, y: 10 });
    emit('select', { targetId: 'a', source: 'scan' });
    expect(c.element.getAttribute('data-state')).toBe('idle');
    emit('select', { targetId: 'a', source: 'dwell' });
    expect(c.element.getAttribute('data-state')).toBe('selected');
    vi.advanceTimersByTime(700);
    expect(c.element.getAttribute('data-state')).toBe('idle');
    expect(c.element.getAnimations?.().length ?? 0).toBe(0);
  });
  it('destroy removes it', () => {
    const { p } = fake('head + dwell');
    const c = createPointerCursor(p);
    c.destroy();
    expect(document.querySelector('[data-planchette="pointer-cursor"]')).toBeNull();
  });
});
describe('the cursor in app-chrome.css', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../assets/app-chrome.css'), 'utf8');
  const decl = new Map<string, string>();
  for (const m of css.replace(/@media[^{]*\{[\s\S]*?\n\}/g, '').matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/gi)) decl.set(m[1]!, m[2]!);
  const lin = (c: number): number => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (h: string): number => 0.2126 * lin(parseInt(h.slice(1, 3), 16)) + 0.7152 * lin(parseInt(h.slice(3, 5), 16)) + 0.0722 * lin(parseInt(h.slice(5, 7), 16));
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [lum(decl.get(a)!), lum(decl.get(b)!)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  const rule = (sel: string): string => css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  it('the ring is told from every page background: its dark track or its light edge is 3:1 or more on each, and the arc is 7:1 on the track', () => {
    const backgrounds = [...decl.keys()].filter((k) => /^--pk-(ink-(950|900|800|700)|paper-(0|100|300)|cat-[a-z]+-fill)$/.test(k));
    expect(backgrounds.length).toBe(13);
    for (const bg of backgrounds) {
      const best = Math.max(ratio('--pk-ink-950', bg), ratio('--pk-bone', bg));
      expect(best, `ring on ${bg}`).toBeGreaterThanOrEqual(3);
    }
    expect(ratio('--pk-brass-300', '--pk-ink-950')).toBeGreaterThanOrEqual(7);
  });
  it('ignores the pointer and sits above the page', () => {
    expect(rule('.pk-cursor {')).toMatch(/pointer-events: none/);
    expect(rule('.pk-cursor {')).toMatch(/position: fixed/);
  });
  it('draws the arc on the track and the track on the light edge at 7:1 or more', () => {
    expect(rule('.pk-cursor-arc')).toContain('var(--pk-brass-300)');
    expect(rule('.pk-cursor-window')).toContain('fill: none'); // open: the target shows through
    expect(rule('.pk-cursor-track')).toContain('var(--pk-ink-950)');
    expect(rule('.pk-cursor-edge')).toContain('var(--pk-bone)');
    expect(ratio('--pk-brass-300', '--pk-ink-950')).toBeGreaterThanOrEqual(7);
    expect(ratio('--pk-bone', '--pk-ink-950')).toBeGreaterThanOrEqual(7);
    expect(ratio('--pk-bone', '--pk-ink-950')).toBeGreaterThanOrEqual(7); // the tick
  });
});
