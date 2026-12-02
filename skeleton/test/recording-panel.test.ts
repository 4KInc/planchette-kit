// @vitest-environment jsdom
/**
 * The ?rec=1 recording panel (polish pass, task 5): counts, clock, mode, placement, and that it is
 * inert (no target, nothing focusable, no storage).
 */
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InputMode, Planchette, Rect } from '../src/api-types.js';
import { createRecordingPanel, findFreeBand, formatElapsed, modeLabelsOf, placeRecordingPanel, recordingPanelRequested } from '../src/ui/recording-panel.js';

const LABELS = modeLabelsOf({ headDwell: 'Head + dwell', headGesture: 'Head + gesture', scan: 'Switch scanning', gestureScan: 'Gesture scanning', mouse: 'Mouse' });
function fake(mode: InputMode = 'head + dwell') {
  const t = new EventTarget();
  const p = {
    addEventListener: (type: string, fn: EventListener) => t.addEventListener(type, fn),
    removeEventListener: (type: string, fn: EventListener) => t.removeEventListener(type, fn),
    getProfile: () => ({ mode }),
  } as unknown as Planchette;
  return { p, emit: (type: string, detail: unknown) => t.dispatchEvent(new CustomEvent(type, { detail })) };
}
function mount(mode?: InputMode, now = () => 0) {
  document.body.innerHTML = '<div class="side"><p>x</p><div id="rest"></div></div>';
  const { p, emit } = fake(mode);
  const panel = createRecordingPanel(p, {
    document,
    undoIds: ['undo', 'backspace-action'],
    modeLabels: LABELS,
    column: document.querySelector<HTMLElement>('.side')!,
    restArea: document.getElementById('rest')!,
    now,
  });
  return { panel, emit };
}
afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
  localStorage.clear();
});

describe('recordingPanelRequested', () => {
  it('only ?rec=1 turns it on', () => {
    expect(recordingPanelRequested('?rec=1')).toBe(true);
    expect(recordingPanelRequested('?a=2&rec=1')).toBe(true);
    for (const s of ['', '?rec=0', '?rec=true', '?rec', '?record=1']) expect(recordingPanelRequested(s)).toBe(false);
  });
});

describe('formatElapsed', () => {
  it('m:ss under an hour, h:mm:ss from an hour, never negative', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(61_999)).toBe('1:01');
    expect(formatElapsed(3_600_000 + 65_000)).toBe('1:01:05');
    expect(formatElapsed(-5)).toBe('0:00');
  });
});

describe('createRecordingPanel', () => {
  it('starts at zero with the clock not started and the current mode', () => {
    const { panel } = mount('scan');
    expect(panel.element.textContent).toContain('Since first selection: not started');
    expect(panel.element.textContent).toContain('Selections 0. Undo or delete 0. Switch scanning.');
  });
  it('counts selections, and Undo and Delete separately; the clock starts at the first selection', () => {
    vi.useFakeTimers();
    let t = 1000;
    const { panel, emit } = mount('mouse', () => t);
    emit('select', { targetId: 'core-want' });
    t += 2500;
    emit('select', { targetId: 'undo' });
    emit('select', { targetId: 'backspace-action' });
    expect(panel.selections).toBe(3);
    expect(panel.undos).toBe(2);
    t += 70_000;
    vi.advanceTimersByTime(1000);
    expect(panel.element.querySelector('.pk-rec-time')!.textContent).toBe('Since first selection: 1:12');
  });
  it('follows mode-change', () => {
    const { panel, emit } = mount('head + dwell');
    emit('mode-change', { mode: 'mouse' });
    expect(panel.element.textContent).toContain('Mouse.');
  });
  it('is inert: no target attribute, nothing focusable, pointer ignored by its class, a polite live region for the counts only', () => {
    const { panel } = mount();
    const el = panel.element;
    expect(el.hasAttribute('data-planchette-target')).toBe(false);
    expect(el.querySelector('[data-planchette-target], button, a, input, select, textarea, [tabindex]')).toBeNull();
    expect(el.hasAttribute('tabindex')).toBe(false);
    expect(el.className).toBe('pk-rec');
    expect(el.getAttribute('aria-label')).toBe('Recording panel');
    expect(el.querySelector('.pk-rec-counts')!.getAttribute('aria-live')).toBe('polite');
    expect(el.querySelector('.pk-rec-time')!.hasAttribute('aria-live')).toBe(false);
  });
  it('stores nothing', () => {
    const before = JSON.stringify({ ...localStorage });
    const { emit } = mount();
    emit('select', { targetId: 'undo' });
    expect(JSON.stringify({ ...localStorage })).toBe(before);
    expect(document.cookie).toBe('');
  });
  it('destroy removes it and stops counting', () => {
    const { panel, emit } = mount();
    panel.destroy();
    emit('select', { targetId: 'x' });
    expect(panel.selections).toBe(0);
    expect(document.querySelector('.pk-rec')).toBeNull();
  });
});

describe('placeRecordingPanel', () => {
  const column: Rect = { x: 900, y: 0, width: 400, height: 800 };
  const rest: Rect = { x: 900, y: 500, width: 400, height: 100 };
  it('uses the tallest empty band of the column', () => {
    const at = placeRecordingPanel(column, [{ x: 900, y: 0, width: 400, height: 300 }, { x: 900, y: 380, width: 400, height: 300 }], rest, 60);
    expect(at).toEqual({ x: 900, y: 684, width: 400, height: 60 });
  });
  it('takes its own space just below the column when no band is tall enough: never over anything', () => {
    const at = placeRecordingPanel(column, [{ x: 900, y: 0, width: 400, height: 790 }], rest, 60);
    expect(at).toEqual({ x: 900, y: 804, width: 400, height: 60 });
  });
  it('property: a band placement never overlaps any shown content and stays inside the column', () => {
    const rect = fc.record({ y: fc.integer({ min: 0, max: 790 }), height: fc.integer({ min: 1, max: 200 }) }).map((r) => ({ x: 900, width: 400, ...r }));
    fc.assert(
      fc.property(fc.array(rect, { maxLength: 12 }), fc.integer({ min: 20, max: 120 }), (shown, h) => {
        const at = placeRecordingPanel(column, shown, rest, h);
        if (at.y >= column.y + column.height) return; // no band: its own space below the column, over nothing
        expect(at.y).toBeGreaterThanOrEqual(column.y);
        expect(at.y + at.height).toBeLessThanOrEqual(column.y + column.height);
        for (const r of shown) expect(at.y + at.height <= r.y || at.y >= r.y + r.height).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});

describe('findFreeBand', () => {
  const scope: Rect = { x: 10, y: 100, width: 300, height: 100 };
  it('finds the band under the last line of text, with the gap above and below', () => {
    expect(findFreeBand(scope, [{ x: 10, y: 100, width: 300, height: 30 }, { x: 10, y: 130, width: 120, height: 40 }], 20, 2)).toEqual({ x: 10, y: 172, width: 300, height: 20 });
  });
  it('is null when the text leaves no band, or the band is a pixel short', () => {
    expect(findFreeBand(scope, [{ x: 10, y: 100, width: 300, height: 69 }], 28, 2)).toBeNull();
    expect(findFreeBand(scope, [{ x: 10, y: 100, width: 300, height: 68 }], 28, 2)).not.toBeNull();
  });
  it('property: the band lies inside the scope and crosses nothing', () => {
    const rect = fc.record({ y: fc.integer({ min: 90, max: 210 }), height: fc.integer({ min: 1, max: 60 }) }).map((r) => ({ x: 10, width: 300, ...r }));
    fc.assert(
      fc.property(fc.array(rect, { maxLength: 8 }), fc.integer({ min: 10, max: 60 }), (obstacles, h) => {
        const at = findFreeBand(scope, obstacles, h, 2);
        if (at === null) return;
        expect(at.y).toBeGreaterThanOrEqual(scope.y);
        expect(at.y + at.height).toBeLessThanOrEqual(scope.y + scope.height);
        for (const r of obstacles) expect(at.y + at.height <= r.y || at.y >= r.y + r.height).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});
