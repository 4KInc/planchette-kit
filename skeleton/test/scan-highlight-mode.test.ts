// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { Planchette } from '../src/api-types.js';
import { createScanHighlight } from '../src/ui/scan-highlight.js';
function fake(): { p: Planchette; emit: (type: string, detail: unknown) => void } {
  const t = new EventTarget();
  const p = {
    addEventListener: (type: string, fn: EventListener) => t.addEventListener(type, fn),
    removeEventListener: (type: string, fn: EventListener) => t.removeEventListener(type, fn),
  } as unknown as Planchette;
  return { p, emit: (type, detail) => t.dispatchEvent(new CustomEvent(type, { detail })) };
}
afterEach(() => {
  document.body.innerHTML = '';
});
function cell(id: string): HTMLElement {
  const el = document.createElement('button');
  el.setAttribute('data-planchette-target', id);
  document.body.appendChild(el);
  return el;
}
describe('the scan highlight and the input mode', () => {
  it('clears the highlight, and restores the cell, when the person leaves scanning for Mouse or a head mode', () => {
    for (const mode of ['mouse', 'head + dwell', 'head + gesture']) {
      document.body.innerHTML = '';
      const a = cell('a');
      a.style.outline = '1px solid red';
      const { p, emit } = fake();
      createScanHighlight(p);
      emit('highlight', { kind: 'row', targetId: 'a', targetIds: ['a'] });
      expect(a.getAttribute('data-planchette-highlight')).toBe('row');
      expect(a.style.boxShadow).toContain('9999px');
      emit('mode-change', { mode });
      expect(a.hasAttribute('data-planchette-highlight'), mode).toBe(false);
      expect(a.style.boxShadow).toBe('');
      expect(a.style.outline).toBe('1px solid red');
    }
  });
  it('keeps the highlight while the mode is still a scanning one', () => {
    const a = cell('a');
    const { p, emit } = fake();
    createScanHighlight(p);
    emit('highlight', { kind: 'item', targetId: 'a', targetIds: ['a'] });
    emit('mode-change', { mode: 'gesture scan' });
    emit('mode-change', { mode: 'scan' });
    expect(a.getAttribute('data-planchette-highlight')).toBe('item');
  });
  it('clears the virtual back and cancel bar too', () => {
    const { p, emit } = fake();
    createScanHighlight(p);
    emit('highlight', { kind: 'back', targetId: 'back', targetIds: [] });
    const bar = document.querySelector<HTMLElement>('[data-planchette="scan-virtual-item"]')!;
    expect(bar.style.display).toBe('');
    emit('mode-change', { mode: 'mouse' });
    expect(bar.style.display).toBe('none');
  });
});
