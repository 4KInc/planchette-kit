// @vitest-environment jsdom
import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Rect } from '@planchette/skeleton';
import { mountSeanceDom } from '../src/seance-dom';
import { createSound } from '../src/sound';
import { FakeHost, bodyHtml, installDialogStub, stubLayout } from './seance-test-helpers';
type Action = 'frame' | 'frames' | 'select' | 'select-old' | 'undo' | 'stop' | 'next' | 'point-on' | 'point-off' | 'scan' | 'mouse';
const actionArb = fc.constantFrom<Action>('frame', 'frame', 'frame', 'frames', 'frames', 'select', 'select', 'select-old', 'undo', 'stop', 'next', 'point-on', 'point-off', 'scan', 'mouse');
beforeEach(() => {
  installDialogStub();
  stubLayout();
});
const gap = (a: Rect, b: Rect): number => {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
};
describe('Feature: seance, Property 23: Follow targets', () => {
  it('one board target at most; rest-area unless in the hold; ids never reused; updated every travel frame; inside the viewport; 16 px clear; no letters', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffff }), fc.boolean(), fc.array(actionArb, { maxLength: 70 }), (seed, reduced, actions) => {
        document.body.innerHTML = bodyHtml;
        const host = new FakeHost();
        let t = 1000;
        const dom = mountSeanceDom({ host: host.asHost(), document, storage: undefined, seed, sound: createSound(undefined), saveProfile: vi.fn(), now: () => t, prefs: { roundType: 'follow', followSpeed: 'fast' }, reducedMotion: () => reduced, raf: () => 0, caf: () => undefined });
        const spirit = document.getElementById('spirit')!;
        const everUsed = new Set<string>();
        const ids = (): string[] => [...host.registered.keys()].filter((id) => id.startsWith('spirit-'));
        host.select('begin', (t += 100));
        let current = '';
        const check = (): void => {
          const spirits = ids();
          expect(spirits.length).toBeLessThanOrEqual(1);
          const st = dom.state();
          const lettersRegistered = [...host.registered.keys()].filter((id) => id.startsWith('letter-') || ['yes', 'no', 'goodbye'].includes(id));
          // The letters are never registered in a Follow Round. (After a switch to a scanning mode the next Round is a Spell Round.)
          if (st.view === 'play' && st.roundType === 'follow') expect(lettersRegistered).toEqual([]);
          if (st.view !== 'play' || st.roundType !== 'follow') expect(ids()).toEqual([]);
          for (const id of spirits) {
            current = id;
            const { rect, options } = host.registered.get(id)!;
            expect(options?.role === 'default').toBe(spirit.dataset.phase === 'hold');
            expect(options?.role === 'default' || options?.role === 'rest-area').toBe(true);
            expect(rect.x).toBeGreaterThanOrEqual(0);
            expect(rect.y).toBeGreaterThanOrEqual(0);
            expect(rect.x + rect.width).toBeLessThanOrEqual(1366);
            expect(rect.y + rect.height).toBeLessThanOrEqual(768);
            expect(rect.width).toBeGreaterThanOrEqual(96);
            expect(rect.height).toBeGreaterThanOrEqual(96);
            for (const [other, o] of host.registered) if (other !== id) expect(gap(rect, o.rect), `${id} vs ${other}`).toBeGreaterThanOrEqual(16);
          }
        };
        const seen = (): void => {
          for (const id of ids()) {
            // a registration of an id the page used for an earlier hop is a reuse
            if (id !== current) expect(everUsed.has(id), id).toBe(false);
            everUsed.add(id);
          }
        };
        for (const action of actions) {
          const before = host.history.length;
          const phaseBefore = spirit.dataset.phase;
          const idBefore = ids()[0];
          if (action === 'frame') dom.frame((t += 16));
          else if (action === 'frames') for (let i = 0; i < 30; i++) dom.frame((t += 50));
          else if (action === 'select') host.select(ids()[0] ?? 'spirit-0', (t += 100));
          else if (action === 'select-old') host.select('spirit-1', (t += 100));
          else if (action === 'undo') host.select('undo', (t += 100));
          else if (action === 'stop') host.select('stop', (t += 100));
          else if (action === 'next') host.select(dom.state().view === 'summary' ? 'next-round' : dom.state().view === 'start' ? 'begin' : 'sound-toggle', (t += 100));
          else if (action === 'point-on') {
            const r = host.registered.get(ids()[0] ?? '')?.rect;
            host.emit('pointer-move', r === undefined ? { x: 1, y: 1 } : { x: r.x + r.width / 2, y: r.y + r.height / 2 });
          } else if (action === 'point-off') host.emit('pointer-move', { x: 2, y: 2 });
          else host.setMode(action === 'scan' ? 'scan' : 'mouse');
          if (action === 'frame' && phaseBefore === 'travel' && spirit.dataset.phase === 'travel' && idBefore !== undefined) {
            expect(host.history.length, 'updateTarget on every travel frame').toBe(before + 1);
          }
          seen();
          check();
        }
        dom.destroy();
      }),
      { numRuns: 60 },
    );
  }, 60_000);
});
