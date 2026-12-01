// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InputMode, Planchette } from '../src/api-types.js';
import { CURSOR_WINDOW, FRAME_OUTSET, createPointerCursor } from '../src/ui/pointer-cursor.js';
function fake(mode: InputMode, targets: ReadonlyArray<{ id: string; rect: { x: number; y: number; width: number; height: number } }> = []): { p: Planchette; emit: (type: string, detail: unknown) => void } {
  const t = new EventTarget();
  const p = {
    addEventListener: (type: string, fn: EventListener) => t.addEventListener(type, fn),
    removeEventListener: (type: string, fn: EventListener) => t.removeEventListener(type, fn),
    getProfile: () => ({ mode }),
    getTargets: () => targets,
  } as unknown as Planchette;
  return { p, emit: (type, detail) => t.dispatchEvent(new CustomEvent(type, { detail })) };
}
const BOX = [{ id: 'a', rect: { x: 100, y: 50, width: 128, height: 96 } }];
afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});
describe('createPointerCursor', () => {
  it('is aria-hidden SVG, takes no pointer events, and is hidden until the head moves', () => {
    const { p, emit } = fake('head + dwell');
    const c = createPointerCursor(p, { reducedMotion: true });
    for (const el of [c.element, c.frame]) {
      expect(el.getAttribute('aria-hidden')).toBe('true');
      expect(el.getAttribute('focusable')).toBe('false');
      expect(el.getAttribute('data-visible')).toBe('false');
    }
    emit('pointer-move', { x: 300, y: 200 });
    expect(c.element.getAttribute('data-visible')).toBe('true');
    expect(c.frame.getAttribute('data-visible')).toBe('false');
  });
  it('between targets: the centre of the window is the pointer', () => {
    const { p, emit } = fake('head + dwell', BOX);
    const c = createPointerCursor(p, { size: 100, reducedMotion: true });
    emit('pointer-move', { x: 300, y: 200 });
    expect(c.element.style.transform).toBe(`translate(${300 - CURSOR_WINDOW.cx}px, ${200 - CURSOR_WINDOW.cy}px)`);
  });
  it('over a target: the planchette is not drawn (it would cover the label) and a frame stands just outside the border', () => {
    const { p, emit } = fake('head + dwell', BOX);
    const c = createPointerCursor(p, { reducedMotion: true });
    emit('pointer-move', { x: 160, y: 100 });
    expect(c.element.getAttribute('data-visible')).toBe('false');
    expect(c.frame.getAttribute('data-visible')).toBe('true');
    expect(c.frame.style.transform).toBe('translate(100px, 50px)');
    const line = c.frame.querySelector('.pk-frame-line')!;
    expect(Number(line.getAttribute('x'))).toBe(-FRAME_OUTSET);
    expect(Number(line.getAttribute('width'))).toBe(128 + 2 * FRAME_OUTSET);
    expect(Number(line.getAttribute('height'))).toBe(96 + 2 * FRAME_OUTSET);
    emit('pointer-move', { x: 20, y: 20 });
    expect(c.element.getAttribute('data-visible')).toBe('true');
    expect(c.frame.getAttribute('data-visible')).toBe('false');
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
    expect(c.frame.getAttribute('data-visible')).toBe('false');
  });
  it('draws dwell progress along the frame: quarter steps when reduced, exact otherwise', () => {
    for (const [reduced, expected] of [[true, 50], [false, 60]] as const) {
      const { p, emit } = fake('head + dwell', BOX);
      const c = createPointerCursor(p, { reducedMotion: reduced });
      emit('pointer-move', { x: 160, y: 100 });
      emit('dwell-progress', { targetId: 'a', progress: 0.6 });
      const arc = c.frame.querySelector('.pk-frame-arc')!;
      expect(Number(arc.getAttribute('stroke-dasharray')!.split(' ')[0])).toBeCloseTo(expected);
      expect(arc.getAttribute('pathLength')).toBe('100');
      expect(c.frame.getAttribute('data-state')).toBe('filling');
      c.destroy();
    }
  });
  it('a head select fills the frame, a scan select does nothing, and it clears; no animation of its own', () => {
    vi.useFakeTimers();
    const { p, emit } = fake('head + dwell', BOX);
    const c = createPointerCursor(p, { reducedMotion: true });
    emit('pointer-move', { x: 160, y: 100 });
    emit('select', { targetId: 'a', source: 'scan' });
    expect(c.frame.getAttribute('data-state')).toBe('idle');
    emit('select', { targetId: 'a', source: 'dwell' });
    expect(c.frame.getAttribute('data-state')).toBe('selected');
    expect(c.frame.querySelector('.pk-frame-arc')!.getAttribute('stroke-dasharray')).toBe('100 100');
    vi.advanceTimersByTime(700);
    expect(c.frame.getAttribute('data-state')).toBe('idle');
    expect(c.element.getAnimations?.().length ?? 0).toBe(0);
  });
  it('draws nothing over the label: the planchette has no ring or tick, and the frame is outside the border box', () => {
    const { p } = fake('head + dwell');
    const c = createPointerCursor(p);
    expect(c.element.querySelectorAll('circle').length).toBe(1); // the open window only
    expect(c.element.querySelector('.pk-cursor-arc, .pk-cursor-tick, .pk-cursor-track')).toBeNull();
    expect(FRAME_OUTSET).toBeGreaterThan(0);
    expect(FRAME_OUTSET + 3.5).toBeLessThan(16); // halo included, it stays inside the 16 px gap between targets
  });
  it('destroy removes both drawings', () => {
    const { p } = fake('head + dwell');
    const c = createPointerCursor(p);
    c.destroy();
    expect(document.querySelector('[data-planchette="pointer-cursor"], [data-planchette="pointer-frame"]')).toBeNull();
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
  it('the frame is told from every page background: its dark halo or its bone arc is 3:1 or more on each', () => {
    const backgrounds = [...decl.keys()].filter((k) => /^--pk-(ink-(950|900|800|700)|paper-(0|100|300)|cat-[a-z]+-fill)$/.test(k));
    expect(backgrounds.length).toBe(13);
    for (const bg of backgrounds) {
      const best = Math.max(ratio('--pk-ink-950', bg), ratio('--pk-bone', bg));
      expect(best, `frame on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('ignores the pointer and sits above the page', () => {
    expect(rule('.pk-cursor, .pk-cursor-frame {')).toMatch(/pointer-events: none/);
    expect(rule('.pk-cursor, .pk-cursor-frame {')).toMatch(/position: fixed/);
  });
  it('the frame: a dark halo, a thin line and a thick bone arc, the arc at 7:1 or more on the halo and thicker than the line', () => {
    expect(rule('\n.pk-frame-halo {')).toContain('var(--pk-ink-950)');
    expect(rule('\n.pk-frame-arc {')).toContain('var(--pk-bone)');
    expect(ratio('--pk-bone', '--pk-ink-950')).toBeGreaterThanOrEqual(7);
    expect(ratio('--pk-edge-dark', '--pk-ink-950')).toBeGreaterThanOrEqual(3);
    const w = (sel: string): number => Number(/stroke-width:\s*([\d.]+)/.exec(rule(sel))![1]);
    expect(w('\n.pk-frame-arc {')).toBeGreaterThan(w('\n.pk-frame-line {'));
  });
  it('the planchette window is open so what is under it shows', () => {
    expect(rule('.pk-cursor-window')).toContain('fill: none');
    expect(Number(/fill-opacity:\s*([\d.]+)/.exec(rule('.pk-cursor-body'))![1])).toBeLessThanOrEqual(0.25);
  });
});
