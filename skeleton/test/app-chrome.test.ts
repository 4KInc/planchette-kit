// @vitest-environment jsdom
/**
 * The shared chrome (src/ui/app-chrome.ts), both layouts, and its contract with mountInputControls: the
 * home link is a target and a real link, the camera state is in words (and an icon whose shape changes),
 * the slots are filled in the column layout, and nothing starts a camera.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InputMode } from '../src/api-types.js';
import { mountAppChrome, type AppChromeText } from '../src/ui/app-chrome.js';
import { mountInputControls, type InputControlsText } from '../src/ui/input-controls.js';
const text: AppChromeText = {
  homeLabel: 'Planchette Kit',
  appName: 'The app',
  cameraOff: 'Camera off',
  cameraOn: 'Camera on',
  inputMode: 'Input mode',
  settings: 'Settings',
};
const controlsText: InputControlsText = {
  inputMode: 'Input mode',
  modes: { headDwell: 'HD', headGesture: 'HG', scan: 'SC', gestureScan: 'GS', mouse: 'MO' },
  startCamera: 'Start camera',
  stopCamera: 'Stop camera',
  calibrate: 'Calibrate',
  cameraStopped: 'Stopped.',
  calibrateNeedsCamera: 'Camera first.',
  needsCameraHint: 'NEEDS CAMERA',
  firstRunHint: 'FIRST RUN',
  privacyHint: 'PRIVATE',
  calibrationFinished: 'Cal done.',
  calibrationStopped: 'Cal stopped.',
  calibrationWorking: 'Cal working',
  calibrationSteps: {},
};
class FakeHost extends EventTarget {
  mode: InputMode = 'head + dwell';
  startCamera = vi.fn(() => Promise.resolve());
  stopCamera = vi.fn();
  setMode = vi.fn((m: InputMode) => void (this.mode = m));
  startCalibration = vi.fn();
  getProfile() {
    return { mode: this.mode };
  }
  select(targetId: string): void {
    this.dispatchEvent(new CustomEvent('select', { detail: { targetId, now: 0 } }));
  }
}
const $ = (sel: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(sel);
  if (el === null) throw new Error(`missing ${sel}`);
  return el;
};
afterEach(() => {
  document.body.innerHTML = '';
});
describe('bar layout', () => {
  it('puts a header first and draws no footer, with the home link, name, mode control, Settings, state and camera button', () => {
    document.body.innerHTML = '<main id="m"></main>';
    mountAppChrome({ document, text, homeHref: '/base/' });
    const header = document.body.firstElementChild as HTMLElement;
    expect(header.tagName).toBe('HEADER');
    expect(document.querySelector('footer')).toBeNull();
    const home = $('a.pk-home') as HTMLAnchorElement;
    expect(home.getAttribute('href')).toBe('/base/');
    expect(home.dataset.planchetteTarget).toBe('home');
    expect(home.textContent).toBe('Planchette Kit');
    expect($('h1').textContent).toBe('The app');
    expect(($('label[for="mode"]') as HTMLLabelElement).textContent).toBe('Input mode');
    expect($('select#mode')).toBeTruthy();
    expect($('#settings-button').hasAttribute('data-planchette-target')).toBe(false);
    expect($('#camera-state').textContent).toBe('Camera off');
    expect($('[data-planchette-target="camera-toggle"]').getAttribute('aria-pressed')).toBe('false');
    expect(document.querySelector('#notice, #privacy')).toBeNull();
    // Icons are decorative SVG, hidden from assistive technology; no emoji anywhere.
    for (const svg of Array.from(document.querySelectorAll('svg'))) expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });
  it('shows the camera state in words and changes the icon shape, not only a colour', () => {
    document.body.innerHTML = '';
    const chrome = mountAppChrome({ document, text, homeHref: '/' });
    const icon = (): string => $('#camera-state svg').innerHTML;
    const off = icon();
    chrome.setCameraState(true);
    expect($('#camera-state').textContent).toBe('Camera on');
    expect($('#camera-state').dataset.state).toBe('on');
    expect(icon()).not.toBe(off);
    chrome.setCameraState(false);
    expect($('#camera-state').textContent).toBe('Camera off');
    expect(icon()).toBe(off);
  });
  it('with controls off draws no target, no mode control and no camera button (a page with no Planchette)', () => {
    mountAppChrome({ document, text, homeHref: '/', controls: false });
    expect(document.querySelector('[data-planchette-target]')).toBeNull();
    expect(document.querySelector('#mode')).toBeNull();
    expect($('header').classList.contains('pk-compact')).toBe(true);
    expect($('#camera-state').textContent).toBe('Camera off');
  });
  it('destroy removes what it added', () => {
    document.body.innerHTML = '<main></main>';
    mountAppChrome({ document, text, homeHref: '/' }).destroy();
    expect(document.body.innerHTML).toBe('<main></main>');
  });
});
describe('column layout', () => {
  const SLOTS = '<div data-pk-slot="targets"><button class="target" data-planchette-target="own">Own</button></div><div data-pk-slot="controls"></div><footer data-pk-slot="footer"></footer>';
  it('puts home and the camera button before the page own cell, the controls in their slot and the name in the footer', () => {
    document.body.innerHTML = SLOTS;
    mountAppChrome({ document, text, homeHref: '/', layout: 'column' });
    const ids = Array.from($('[data-pk-slot="targets"]').children).map((c) => (c as HTMLElement).dataset.planchetteTarget);
    expect(ids).toEqual(['home', 'camera-toggle', 'own']);
    for (const id of ['home', 'camera-toggle']) expect($(`[data-planchette-target="${id}"]`).classList.contains('target')).toBe(true);
    expect($('[data-pk-slot="controls"] select#mode')).toBeTruthy();
    expect($('[data-pk-slot="controls"] #settings-button')).toBeTruthy();
    expect(Array.from($('footer').children).map((c) => c.textContent)).toEqual(['The app']);
    expect(document.querySelector('#notice, #privacy')).toBeNull();
    // The state is inside the camera button, on its own line.
    expect($('[data-planchette-target="camera-toggle"] #camera-state').textContent).toBe('Camera off');
    expect(document.querySelector('header')).toBeNull();
  });
  it('can leave out the name: the footer slot is then not needed and stays empty', () => {
    document.body.innerHTML = SLOTS;
    mountAppChrome({ document, text, homeHref: '/', layout: 'column', showName: false });
    expect($('footer').children.length).toBe(0);
    document.body.innerHTML = '<div data-pk-slot="targets"></div><div data-pk-slot="controls"></div>';
    expect(() => mountAppChrome({ document, text, homeHref: '/', layout: 'column', showName: false })).not.toThrow();
  });
  it('says which slot is missing', () => {
    document.body.innerHTML = '<div data-pk-slot="targets"></div>';
    expect(() => mountAppChrome({ document, text, homeHref: '/', layout: 'column' })).toThrow(/data-pk-slot="controls"/);
  });
});
describe('with mountInputControls', () => {
  it('keeps the state line, writes the action words, reports the state, and starts no camera on mount', () => {
    document.body.innerHTML = '<p id="controls-message"></p>';
    const host = new FakeHost();
    const chrome = mountAppChrome({ document, text, homeHref: '/', host: host as never });
    mountInputControls({ host: host as never, document, text: controlsText, saveProfile: () => undefined, onCameraState: (on) => chrome.setCameraState(on) });
    const toggle = $('[data-planchette-target="camera-toggle"]');
    expect(toggle.querySelector('[data-pk-camera-action]')!.textContent).toBe('Start camera');
    expect(host.startCamera).not.toHaveBeenCalled();
    host.select('camera-toggle');
    expect(host.startCamera).toHaveBeenCalledTimes(1);
    expect(toggle.querySelector('[data-pk-camera-action]')!.textContent).toBe('Stop camera');
    expect($('#camera-state').textContent).toBe('Camera on');
    host.select('camera-toggle');
    expect($('#camera-state').textContent).toBe('Camera off');
  });
  it('with no #calibrate and no Settings dialog, mounting works and nothing throws', () => {
    document.body.innerHTML = '<p id="controls-message"></p>';
    const host = new FakeHost();
    mountAppChrome({ document, text: { ...text, settings: undefined }, homeHref: '/', host: host as never });
    expect(() => mountInputControls({ host: host as never, document, text: controlsText, saveProfile: () => undefined })).not.toThrow();
  });
});
describe('the stylesheet', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../assets/app-chrome.css'), 'utf8');
  it('ships in assets/ (the package files include it) and has no motion', () => {
    expect(existsSync(resolve(import.meta.dirname, '../assets/app-chrome.css'))).toBe(true);
    expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/animation|transition/);
  });
  it('sizes the bar header dwell targets at the Profile target size', () => {
    expect(css).toMatch(/\.pk-header \.pk-home, \.pk-header \.pk-camera-button \{[^}]*min-height: var\(--target-size, 96px\);[^}]*min-width: var\(--target-size, 96px\);/);
  });
  it('declares every colour once, as a token in :root, and its rules hard-code none', () => {
    // The token blocks (:root and the prefers-contrast override) are the one place a colour value is written.
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{[\s\S]*?\n\}/g, '').replace(/:root \{[\s\S]*?\n\}/, '');
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|oklch\(/i);
  });
});
