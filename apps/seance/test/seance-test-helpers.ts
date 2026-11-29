import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { InputMode, Rect, TargetOptions } from '@planchette/skeleton';
import { vi } from 'vitest';
import type { SeanceHost } from '../src/seance-dom';
import { mountSeanceChrome } from '../src/seance-chrome';
const html = readFileSync(resolve(import.meta.dirname, '../../../seance/index.html'), 'utf8');
/** seance/index.html's body as main.ts leaves it before the DOM layer runs: scripts removed, the shared chrome mounted. */
function pageBody(): string {
  const d = new DOMParser().parseFromString(html, 'text/html');
  d.querySelectorAll('script').forEach((s) => s.remove());
  mountSeanceChrome(d, '/');
  return d.body.innerHTML;
}
export const bodyHtml = pageBody();
const CELL_W = (848 - 6 * 16) / 7;
// The side column at 1366x768 (docs/shared-chrome.md): chrome row, controls, Suggest row with the rest area, actions.
const SIDE: Record<string, [number, number]> = {
  home: [876, 8],
  'camera-toggle': [1041, 8],
  'sound-toggle': [1205, 8],
  'suggest-apply': [876, 184],
  'suggest-dismiss': [1041, 184],
  'rest-area': [1205, 184],
  stop: [876, 296],
  undo: [1041, 296],
  cancel: [1205, 296],
};
/** The rectangle the real page gives each target at 1366x768 with the default sizes (checked in a browser). */
export function expectedRect(el: HTMLElement): Rect {
  const id = el.dataset.planchetteTarget ?? '';
  if (id in SIDE) return { x: SIDE[id]![0], y: SIDE[id]![1], width: 148.7, height: 96 };
  // The Summary's three actions sit inside its panel, at the bottom: three columns of 234.7 px, 48 px apart.
  if (id === 'carry-dwell') return { x: 28, y: 648, width: 234.7, height: 96 };
  if (id === 'change-round') return { x: 310.7, y: 648, width: 234.7, height: 96 };
  if (id === 'next-round') return { x: 593.4, y: 648, width: 234.7, height: 96 };
  // The Start view (plausible rectangles: jsdom has no layout; the real ones are checked in a browser).
  if (id === 'type-spell') return { x: 28, y: 120, width: 376, height: 144 };
  if (id === 'type-follow') return { x: 452, y: 120, width: 376, height: 144 };
  if (id === 'speed-slow') return { x: 28, y: 360, width: 234.7, height: 96 };
  if (id === 'speed-medium') return { x: 310.7, y: 360, width: 234.7, height: 96 };
  if (id === 'speed-fast') return { x: 593.4, y: 360, width: 234.7, height: 96 };
  if (id === 'begin') return { x: 232, y: 650, width: 384, height: 96 };
  const row = Number(el.dataset.row ?? 0);
  const col = Number(el.dataset.col ?? 0);
  const span = Number(el.dataset.span ?? 1);
  return { x: 12 + col * (CELL_W + 16), y: 104 + row * 112, width: span * CELL_W + (span - 1) * 16, height: 96 };
}
/** jsdom has no layout: give every element the rectangle the real page gives it. Hidden ones get zero. */
export function stubLayout(): void {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect {
    if (this.closest('[hidden]') !== null || (this.dataset.planchetteTarget === undefined && this.dataset.row === undefined)) return new DOMRect(0, 0, 0, 0);
    const r = expectedRect(this);
    return new DOMRect(r.x, r.y, r.width, r.height);
  };
}
export function installDialogStub(): void {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
/** A fake Planchette host: records registrations (dropping empty rects as the real one does) and can emit events. */
export class FakeHost extends EventTarget {
  registered = new Map<string, { rect: Rect; options: TargetOptions | undefined }>();
  /** Every rectangle ever given to the host, by id (register and update). */
  history: Array<{ id: string; rect: Rect }> = [];
  profile = { mode: 'mouse' as InputMode, dwellTime: 2100, startCameraOnLoad: false, targetSize: 96, targetSpacing: 16 };
  setProfile = vi.fn((p: Partial<typeof this.profile>) => void Object.assign(this.profile, p));
  startCamera = vi.fn(() => Promise.resolve());
  registerTarget(id: string, rect: Rect, options?: TargetOptions): void {
    if (!(rect.width > 0) || !(rect.height > 0)) return;
    this.registered.set(id, { rect: { ...rect }, options });
    this.history.push({ id, rect: { ...rect } });
  }
  updateTarget(id: string, rect: Rect): void {
    const t = this.registered.get(id);
    if (t === undefined || !(rect.width > 0) || !(rect.height > 0)) return;
    t.rect = { ...rect };
    this.history.push({ id, rect: { ...rect } });
  }
  unregisterTarget(id: string): void {
    this.registered.delete(id);
  }
  setScreen = vi.fn();
  stopCamera = vi.fn();
  setMode = vi.fn((m: InputMode) => {
    this.profile.mode = m;
    this.emit('mode-change', { mode: m });
  });
  startCalibration = vi.fn();
  getTargets(): never[] {
    return [];
  }
  exportProfile(): string {
    return JSON.stringify(this.profile);
  }
  getProfile() {
    return this.profile;
  }
  emit(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
  select(targetId: string, now: number): void {
    this.emit('select', { targetId, now, source: 'mouse', role: 'default' });
  }
  asHost(): SeanceHost {
    return this as unknown as SeanceHost;
  }
}
/** The Board-target id of each Step of a Message text, for example 'MO' -> letter-m, letter-o; 'YES' -> yes. */
export function stepsOf(text: string): string[] {
  if (text === 'YES' || text === 'NO' || text === 'GOODBYE') return [text.toLowerCase()];
  return [...text].map((c) => `letter-${c.toLowerCase()}`);
}
