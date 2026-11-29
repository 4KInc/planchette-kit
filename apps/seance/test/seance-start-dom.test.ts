// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSeanceDom, type SeanceDom } from '../src/seance-dom';
import type { SeancePrefs } from '../src/round-type';
import { createSound } from '../src/sound';
import { FakeHost, bodyHtml, installDialogStub, stubLayout } from './seance-test-helpers';
let host: FakeHost;
let dom: SeanceDom;
let t = 1000;
const savePrefs = vi.fn<(p: SeancePrefs) => void>();
const press = (id: string): void => host.select(id, (t += 100));
const $ = (id: string): HTMLElement => document.getElementById(id)!;
function mount(prefs?: SeancePrefs, reduced = false): void {
  host = new FakeHost();
  dom = mountSeanceDom({ host: host.asHost(), document, storage: undefined, seed: 7, sound: createSound(undefined), saveProfile: vi.fn(), savePrefs, now: () => t, ...(prefs === undefined ? {} : { prefs }), reducedMotion: () => reduced, raf: () => 0, caf: () => undefined });
}
beforeEach(() => {
  installDialogStub();
  stubLayout();
  document.body.innerHTML = bodyHtml;
  t = 1000;
  savePrefs.mockClear();
  mount();
});
afterEach(() => {
  dom.destroy();
  document.body.innerHTML = '';
});
describe('the Start view (Requirement 20)', () => {
  it('is the first screen: no Round, no letters registered, the six choices and Begin registered', () => {
    expect(dom.state()).toMatchObject({ view: 'start', roundNumber: 0 });
    expect($('start-section').hidden).toBe(false);
    expect($('board-section').hidden).toBe(true);
    expect($('spelled-letters').textContent).toBe('Choose how to play');
    for (const id of ['type-spell', 'type-follow', 'speed-slow', 'speed-medium', 'speed-fast', 'begin', 'stop', 'undo', 'cancel', 'sound-toggle', 'rest-area']) expect(host.registered.has(id), id).toBe(true);
    expect([...host.registered.keys()].filter((id) => id.startsWith('letter-') || ['yes', 'no', 'goodbye'].includes(id))).toEqual([]);
    expect(host.registered.get('cancel')!.options).toEqual({ role: 'cancel' });
  });
  it('every Start target is at least the target size high', () => {
    for (const id of ['type-spell', 'type-follow', 'speed-slow', 'speed-medium', 'speed-fast', 'begin']) expect(host.registered.get(id)!.rect.height, id).toBeGreaterThanOrEqual(96);
  });
  it('shows the saved choice by aria-pressed: Spell and slow by default', () => {
    expect($('type-spell').getAttribute('aria-pressed')).toBe('true');
    expect($('type-follow').getAttribute('aria-pressed')).toBe('false');
    expect($('speed-slow').getAttribute('aria-pressed')).toBe('true');
    expect($('speed-fast').getAttribute('aria-pressed')).toBe('false');
  });
  it('a choice changes and saves the preference and starts nothing', () => {
    press('type-follow');
    press('speed-fast');
    expect(savePrefs).toHaveBeenLastCalledWith({ roundType: 'follow', followSpeed: 'fast' });
    expect(dom.state()).toMatchObject({ view: 'start', roundNumber: 0, prefs: { roundType: 'follow', followSpeed: 'fast' } });
    expect($('type-follow').getAttribute('aria-pressed')).toBe('true');
    expect($('type-spell').getAttribute('aria-pressed')).toBe('false');
    expect($('speed-fast').getAttribute('aria-pressed')).toBe('true');
    expect($('speed-slow').getAttribute('aria-pressed')).toBe('false');
  });
  it('choosing a speed while Spell is chosen only saves it', () => {
    press('speed-medium');
    expect(savePrefs).toHaveBeenLastCalledWith({ roundType: 'spell', followSpeed: 'medium' });
    expect(dom.state().view).toBe('start');
  });
  it('Begin starts a Spell Round with the 29 letters registered and the Start view gone', () => {
    press('begin');
    expect(dom.state()).toMatchObject({ view: 'play', roundType: 'spell', roundNumber: 1 });
    expect($('start-section').hidden).toBe(true);
    expect(host.registered.has('letter-a')).toBe(true);
    expect([...host.registered.keys()].filter((id) => id.startsWith('spirit-'))).toEqual([]);
  });
  it('a saved Follow choice starts a Follow Round', () => {
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    mount({ roundType: 'follow', followSpeed: 'medium' });
    expect($('type-follow').getAttribute('aria-pressed')).toBe('true');
    press('begin');
    expect(dom.state()).toMatchObject({ view: 'play', roundType: 'follow' });
  });
  it('select stamps from before the view changed are ignored (the arrival rule)', () => {
    host.select('begin', 500); // earlier than the Start view's own time
    expect(dom.state().view).toBe('start');
  });
});
describe('Follow needs a pointer (Requirement 20 AC 4)', () => {
  it.each(['scan', 'gesture scan'] as const)('in %s mode the Follow card is disabled with its reason, unregistered and unfocusable, and the saved choice is kept', (mode) => {
    press('type-follow');
    host.setMode(mode);
    const card = $('type-follow') as HTMLButtonElement;
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.tabIndex).toBe(-1);
    expect(host.registered.has('type-follow')).toBe(false);
    expect(host.registered.has('type-spell')).toBe(true);
    expect($('start-hint').textContent).toContain('Follow needs a pointer: use head or mouse');
    expect(dom.state().prefs.roundType).toBe('follow'); // the mode does not change the saved choice
    press('begin');
    expect(dom.state()).toMatchObject({ view: 'play', roundType: 'spell' }); // a Round begun here is a Spell Round
  });
  it('updates at once when the mode changes back to one with a pointer', () => {
    host.setMode('scan');
    expect(host.registered.has('type-follow')).toBe(false);
    host.setMode('mouse');
    expect(host.registered.has('type-follow')).toBe(true);
    expect($('type-follow').getAttribute('aria-disabled')).toBeNull();
    expect($('start-hint').textContent).not.toContain('needs a pointer');
  });
  it.each(['head + dwell', 'head + gesture', 'mouse'] as const)('Follow is available in %s', (mode) => {
    host.setMode(mode);
    expect(host.registered.has('type-follow')).toBe(true);
  });
});
describe('reduced motion line', () => {
  it('shows on the Start view only when reduced motion is on', () => {
    expect($('start-hint').textContent).not.toContain('Reduced motion');
    dom.destroy();
    document.body.innerHTML = bodyHtml;
    mount(undefined, true);
    expect($('start-hint').textContent).toBe('Reduced motion is on: the spirit jumps from letter to letter and waits for you');
  });
});
describe('the Summary leads back to the Start view', () => {
  it('"Change round" shows the Start view, "Another round" keeps the type', () => {
    press('begin');
    const steps = [...dom.state().messageText].map((c) => `letter-${c.toLowerCase()}`);
    for (const id of steps) press(id);
    expect(dom.state().view).toBe('summary');
    expect(host.registered.has('change-round')).toBe(true);
    expect(host.registered.has('next-round')).toBe(true);
    press('next-round');
    expect(dom.state()).toMatchObject({ view: 'play', roundNumber: 2, roundType: 'spell' });
    for (const id of [...dom.state().messageText].map((c) => `letter-${c.toLowerCase()}`)) press(id);
    press('change-round');
    expect(dom.state().view).toBe('start');
    expect($('start-section').hidden).toBe(false);
    expect(host.registered.has('begin')).toBe(true);
    expect(host.registered.has('change-round')).toBe(false);
  });
});
