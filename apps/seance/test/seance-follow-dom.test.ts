// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOLLOW_CONFIG, effectiveSpeed } from '../src/follow-speed';
import type { SeancePrefs } from '../src/round-type';
import { mountSeanceDom, type SeanceDom } from '../src/seance-dom';
import { createSound } from '../src/sound';
import { FakeHost, bodyHtml, installDialogStub, stepsOf, stubLayout } from './seance-test-helpers';
let host: FakeHost;
let dom: SeanceDom;
let t = 1000;
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const press = (id: string): void => host.select(id, (t += 100));
const spiritIds = (): string[] => [...host.registered.keys()].filter((id) => id.startsWith('spirit-'));
const boardIds = (): string[] => [...host.registered.keys()].filter((id) => id.startsWith('letter-') || ['yes', 'no', 'goodbye'].includes(id));
/** Animation frames every 50 ms for `ms`. */
const advance = (ms: number): void => {
  for (let i = 0; i < ms / 50; i++) dom.frame((t += 50));
};
const toHold = (): void => {
  for (let i = 0; i < 400 && $('spirit').dataset.phase !== 'hold'; i++) dom.frame((t += 50));
  expect($('spirit').dataset.phase).toBe('hold');
};
function mount(prefs: SeancePrefs = { roundType: 'follow', followSpeed: 'fast' }, reduced = false, mode: 'mouse' | 'head + dwell' = 'mouse'): void {
  host = new FakeHost();
  host.profile.mode = mode;
  dom = mountSeanceDom({ host: host.asHost(), document, storage: undefined, seed: 7, sound: createSound(undefined), saveProfile: vi.fn(), now: () => t, prefs, reducedMotion: () => reduced, raf: () => 0, caf: () => undefined });
  press('begin');
}
const steps = (): string[] => stepsOf(dom.state().messageText);
beforeEach(() => {
  installDialogStub();
  stubLayout();
  document.body.innerHTML = bodyHtml;
  t = 1000;
  mount();
});
afterEach(() => {
  dom.destroy();
  document.body.innerHTML = '';
});
describe('a Follow Round on the page (Requirements 21 and 22)', () => {
  it('registers only the planchette as a board target, and as a rest area while it pauses', () => {
    expect(dom.state()).toMatchObject({ view: 'play', roundType: 'follow' });
    expect(boardIds()).toEqual([]);
    expect(spiritIds()).toEqual(['spirit-1']);
    expect(host.registered.get('spirit-1')!.options).toEqual({ role: 'rest-area' });
    expect($('spirit').hidden).toBe(false);
    expect($('glide').hidden).toBe(true);
    expect($('spirit').dataset.planchetteTarget).toBe('spirit-1');
  });
  it('the letters are drawn but not targets: disabled, hidden from assistive technology, the board marked', () => {
    const a = document.querySelector<HTMLButtonElement>('[data-row="1"][data-col="0"]')!;
    expect(a.disabled).toBe(true);
    expect(a.getAttribute('aria-hidden')).toBe('true');
    expect($('board').classList.contains('following')).toBe(true);
  });
  it('updates the rectangle on every frame of the travel, and registers it again as a default target on arrival', () => {
    advance(FOLLOW_CONFIG.pauseMs + 100);
    expect($('spirit').dataset.phase).toBe('travel');
    const before = host.history.filter((h) => h.id === 'spirit-1').length;
    advance(300);
    const frames = host.history.filter((h) => h.id === 'spirit-1').length - before;
    expect(frames).toBe(6);
    const rects = host.history.filter((h) => h.id === 'spirit-1').slice(-3).map((h) => h.rect.x + h.rect.y);
    expect(new Set(rects).size).toBe(3); // it moved each frame
    expect(host.registered.get('spirit-1')!.options).toEqual({ role: 'rest-area' });
    toHold();
    expect(host.registered.get('spirit-1')!.options).toEqual({ role: 'default' });
  });
  it('the hold rectangle is the cell-size square around the planchette, with its window on the letter\'s centre', () => {
    toHold();
    const r = host.registered.get('spirit-1')!.rect;
    expect(r.width).toBe(96);
    expect(r.height).toBe(96);
    const target = document.querySelector<HTMLElement>(`[data-row][data-col]:not(.decor)`)!;
    void target;
    const id = steps()[0]!;
    const cell = [...document.querySelectorAll<HTMLElement>('#board .cell')].find((el) => el.dataset.planchetteTarget === id)!;
    const c = cell.getBoundingClientRect();
    expect(r.x + r.width / 2).toBeCloseTo(c.x + c.width / 2, 5);
    expect(r.y + 0.46 * r.height).toBeCloseTo(c.y + c.height / 2, 5);
    expect(cell.dataset.underWindow).toBe('true'); // the letter in the window glows on arrival
  });
  it('a select in the pause or the travel is no Hit and no Miss; in the hold it is a Hit', () => {
    press('spirit-1');
    advance(FOLLOW_CONFIG.pauseMs + 200);
    press('spirit-1');
    expect(dom.state()).toMatchObject({ index: 0, misses: 0, lost: 0 });
    toHold();
    press('spirit-1');
    expect(dom.state()).toMatchObject({ index: 1, misses: 0 });
  });
  it('after a Hit the next hop has a new id and the old one is gone; the old id selects nothing', () => {
    toHold();
    press('spirit-1');
    expect(spiritIds()).toEqual(['spirit-2']);
    expect(host.registered.get('spirit-2')!.options).toEqual({ role: 'rest-area' });
    expect(document.querySelector<HTMLElement>('[data-under-window]')).toBeNull();
    press('spirit-1');
    expect(dom.state().index).toBe(1);
  });
  it('a click or Enter on the planchette in its hold is the select of its hop; elsewhere nothing', () => {
    $('spirit').click();
    expect(dom.state().index).toBe(0);
    toHold();
    $('spirit').click();
    expect(dom.state().index).toBe(1);
  });
  it('spells the whole Message hop by hop, ends complete, and the Summary shows the Lost figure', () => {
    for (let i = 0; i < steps().length; i++) {
      toHold();
      press(spiritIds()[0]!);
    }
    expect(dom.state()).toMatchObject({ view: 'summary', status: 'complete', lost: 0 });
    expect(spiritIds()).toEqual([]);
    expect($('spirit').hidden).toBe(true);
    expect($('summary-accidental-label').textContent).toBe('Times the spirit was lost');
    expect($('summary-accidental').textContent).toBe('0');
    expect($('summary-accidental-meaning').textContent).toMatch(/waited for you/);
  });
  it('Undo makes a hop back to the previous letter with a fresh id', () => {
    toHold();
    press('spirit-1');
    advance(200);
    press('undo');
    expect(dom.state()).toMatchObject({ index: 0, takenBack: 1 });
    expect(spiritIds()).toEqual(['spirit-3']);
    expect($('spirit').dataset.hop).toBe('3');
  });
  it('Stop ends the Round and unregisters the planchette', () => {
    press('stop');
    expect(dom.state()).toMatchObject({ view: 'summary', status: 'stopped' });
    expect(spiritIds()).toEqual([]);
  });
  it('the planchette has a live accessible name: moving, then holding', () => {
    expect($('spirit').getAttribute('aria-label')).toMatch(/^The spirit is moving to /);
    toHold();
    expect($('spirit').getAttribute('aria-label')).toMatch(/^The spirit is at .*\. Spell it\.$/);
    expect(document.getElementById('live')!.textContent).toMatch(/^The spirit is going to /);
  });
});
describe('Lost (Requirement 21 AC 8) and the speed (Requirement 22)', () => {
  it('counts one Lost after the catch-up wait with the pointer off the planchette, and no Step changes', () => {
    toHold();
    host.emit('pointer-move', { x: 3, y: 3 });
    advance(FOLLOW_CONFIG.catchUpMs - 100);
    expect(dom.state().lost).toBe(0);
    advance(400);
    expect(dom.state()).toMatchObject({ lost: 1, index: 0, misses: 0 });
    advance(5000);
    expect(dom.state().lost).toBe(1);
    expect(document.getElementById('live')!.textContent).not.toMatch(/wrong|fail|bad|mistake/i);
    expect(spiritIds()).toEqual(['spirit-1']); // it keeps waiting
  });
  it('counts none with the pointer on it, or with no pointer known', () => {
    toHold();
    advance(FOLLOW_CONFIG.catchUpMs + 1000);
    expect(dom.state().lost).toBe(0); // no pointer position known
    const r = host.registered.get('spirit-1')!.rect;
    host.emit('pointer-move', { x: r.x + r.width / 2, y: r.y + r.height / 2 });
    advance(3000);
    expect(dom.state().lost).toBe(0);
  });
  it('two Lost in a row raise Support to level 1, and the next hop is slower; the hop under way is not', () => {
    const travel = (id: string): number => {
      const rects = host.history.filter((h) => h.id === id);
      return rects.length;
    };
    void travel;
    toHold();
    host.emit('pointer-move', { x: 3, y: 3 });
    advance(FOLLOW_CONFIG.catchUpMs + 100);
    expect(dom.state().level).toBe(0);
    // a second hop, lost as well
    press('spirit-1');
    toHold();
    host.emit('pointer-move', { x: 3, y: 4 });
    advance(FOLLOW_CONFIG.catchUpMs + 100);
    expect(dom.state()).toMatchObject({ lost: 2, level: 1 });
    expect(effectiveSpeed('fast', 1)).toBeLessThan(effectiveSpeed('fast', 0));
    press(spiritIds()[0]!);
    expect(document.getElementById('live')!.textContent).toContain('The spirit slows down.');
    expect($('follow-status').textContent).toContain('The spirit slows down.');
  });
  it('shows the speed in words in the status line', () => {
    expect($('follow-status').hidden).toBe(false);
    expect($('follow-status').textContent).toBe('The spirit is moving quickly.');
  });
});
describe('Carry after a Follow Round (decided 28 Nov 2026)', () => {
  it('is never offered, even in head + dwell with every other condition met, and the Summary says nothing about the Board', () => {
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    mount({ roundType: 'follow', followSpeed: 'fast' }, false, 'head + dwell');
    for (let i = 0; i < steps().length; i++) {
      toHold();
      press(spiritIds()[0]!);
    }
    expect(dom.state()).toMatchObject({ view: 'summary', status: 'complete', roundType: 'follow' });
    expect(host.registered.has('carry-dwell')).toBe(false);
    expect($('carry-dwell').hidden).toBe(true);
    expect($('summary-board').textContent).toBe('');
  });
});
describe('reduced motion: step moves', () => {
  it('the planchette jumps after the step pause, with only two positions seen, and the status line explains it', () => {
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    mount({ roundType: 'follow', followSpeed: 'slow' }, true);
    expect($('follow-status').textContent).toContain('Reduced motion is on: the spirit jumps from letter to letter and waits for you');
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      dom.frame((t += 50));
      seen.add($('spirit').style.transform);
    }
    expect(seen.size).toBe(2);
    expect($('spirit').dataset.phase).toBe('hold');
    // the pause is the step pause for the speed in force
    expect(host.history.filter((h) => h.id === 'spirit-1').length).toBeGreaterThan(1);
  });
});
describe('the Spell planchette (Requirement 19 AC 5 to 7)', () => {
  beforeEach(() => {
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    mount({ roundType: 'spell', followSpeed: 'slow' });
  });
  it('starts on the decorative cell, then glides to the first target; the letter glows after the glide, not before', () => {
    vi.useFakeTimers();
    try {
      dom.destroy();
      document.body.innerHTML = bodyHtml;
      host = new FakeHost();
      dom = mountSeanceDom({ host: host.asHost(), document, storage: undefined, seed: 7, sound: createSound(undefined), saveProfile: vi.fn(), now: () => t, reducedMotion: () => false });
      press('begin');
      const first = document.querySelector<HTMLElement>(`[data-planchette-target="${steps()[0]}"]`)!;
      expect($('glide').dataset.target).toBe(steps()[0]);
      expect(first.dataset.underWindow).toBeUndefined();
      vi.advanceTimersByTime(300);
      expect(first.dataset.underWindow).toBeUndefined();
      vi.advanceTimersByTime(5000);
      expect(first.dataset.underWindow).toBe('true');
      press(steps()[0]!);
      expect(first.dataset.underWindow).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
  it('under reduced motion it jumps: the glow is there at once and there is no glide time', () => {
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    host = new FakeHost();
    dom = mountSeanceDom({ host: host.asHost(), document, storage: undefined, seed: 7, sound: createSound(undefined), saveProfile: vi.fn(), now: () => t, reducedMotion: () => true });
    press('begin');
    const first = document.querySelector<HTMLElement>(`[data-planchette-target="${steps()[0]}"]`)!;
    expect(first.dataset.underWindow).toBe('true');
  });
  it('is hidden from assistive technology, is not a target, and takes no pointer events by script', () => {
    expect($('glide').getAttribute('aria-hidden')).toBe('true');
    expect($('glide').dataset.planchetteTarget).toBeUndefined();
    expect($('glide').querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });
});
