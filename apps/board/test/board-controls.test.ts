// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InputMode, Planchette } from '@planchette/skeleton';
import { mountBoardControls, type BoardControls, type ControlsHost } from '../src/board-controls';
import { KEY_SETTINGS, readSettings, writeSettings } from '../src/board-storage';
import { startBoard } from '../src/main';
import { messages } from '../src/messages';
import { FakeHost as DomFakeHost, installDialogStub } from './board-dom-helpers';
import { boardBodyHtml } from './board-page';

const bodyHtml = boardBodyHtml();

/** A fake Planchette: spies for the camera and calibration, and a way to emit events. */
class FakeHost extends EventTarget {
  mode: InputMode = 'head + dwell';
  startCamera = vi.fn(() => Promise.resolve());
  stopCamera = vi.fn();
  setMode = vi.fn((m: InputMode) => {
    this.mode = m;
  });
  startCalibration = vi.fn();
  getProfile() {
    return { mode: this.mode };
  }
  emit(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
  emitMode(mode: InputMode): void {
    this.mode = mode;
    this.emit('mode-change', { mode });
  }
  emitSelect(targetId: string): void {
    this.emit('select', { targetId, now: 0, source: 'mouse', role: 'default' });
  }
}

const getUserMedia = vi.fn(() => {
  throw new Error('a real camera must never be started in tests');
});

function $<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const toggle = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('[data-planchette-target="camera-toggle"]')!;
const click = (el: HTMLElement, detail: number): void => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
};

beforeEach(() => {
  installDialogStub();
  document.body.innerHTML = bodyHtml;
  getUserMedia.mockClear();
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  localStorage.clear();
});
afterEach(() => {
  expect(getUserMedia).not.toHaveBeenCalled();
});

describe('mountBoardControls', () => {
  let host: FakeHost;
  let saveProfile: ReturnType<typeof vi.fn<() => void>>;
  let controls: BoardControls;
  beforeEach(() => {
    host = new FakeHost();
    saveProfile = vi.fn<() => void>();
    controls = mountBoardControls({ host: host as unknown as ControlsHost, document, saveProfile });
  });
  afterEach(() => controls.destroy());

  it('lists exactly the five modes, with their labels', () => {
    const opts = [...$<HTMLSelectElement>('mode').options];
    expect(opts.map((o) => o.value)).toEqual(['head + dwell', 'head + gesture', 'scan', 'gesture scan', 'mouse']);
    expect(opts.map((o) => o.text)).toEqual(Object.values(messages.controls.modes));
  });

  it('calls setMode with the chosen value when the selector changes', () => {
    const sel = $<HTMLSelectElement>('mode');
    sel.value = 'scan';
    sel.dispatchEvent(new Event('change'));
    expect(host.setMode).toHaveBeenCalledWith('scan');
  });

  it('shows the mode in the selector when a mode-change event arrives', () => {
    host.emitMode('mouse');
    expect($<HTMLSelectElement>('mode').value).toBe('mouse');
  });

  it('saves the Profile on mode-change', () => {
    host.emitMode('scan');
    expect(saveProfile).toHaveBeenCalledTimes(1);
  });

  it('does not start the camera on mount or on a mode change', () => {
    host.emitMode('head + gesture');
    host.emitMode('mouse');
    expect(host.startCamera).not.toHaveBeenCalled();
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.startCamera);
  });

  it('starts the camera once when the toggle is selected while off, and reads "Stop camera"', () => {
    host.emitSelect('camera-toggle');
    expect(host.startCamera).toHaveBeenCalledTimes(1);
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.stopCamera);
  });

  it('ignores a select for another target', () => {
    host.emitSelect('speak');
    expect(host.startCamera).not.toHaveBeenCalled();
  });

  it('stops the camera when the toggle is selected while on, and reads "Start camera"', () => {
    host.emitSelect('camera-toggle');
    host.emitSelect('camera-toggle');
    expect(host.stopCamera).toHaveBeenCalledTimes(1);
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.startCamera);
    expect($<HTMLElement>('controls-message').textContent).toBe(messages.controls.cameraStopped);
  });

  it.each(['denied', 'load-failed', 'no-face-timeout'])('resets the toggle on tracking failure %s', (status) => {
    host.emitSelect('camera-toggle');
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.stopCamera);
    host.emit('tracking-status', { status });
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.startCamera);
    expect(toggle().getAttribute('aria-pressed')).toBe('false');
  });

  it('shows "Stop camera" when tracking reports found', () => {
    host.emit('tracking-status', { status: 'found' });
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.stopCamera);
  });

  it('resets the toggle when startCamera rejects', async () => {
    host.startCamera.mockRejectedValueOnce(new Error('denied'));
    host.emitSelect('camera-toggle');
    await Promise.resolve();
    await Promise.resolve();
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.startCamera);
  });

  it('Calibrate with the camera off keeps the dialog open and says why in the dialog line', () => {
    const dialog = $<HTMLDialogElement>('settings');
    dialog.showModal();
    $('calibrate').click();
    expect(host.startCalibration).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
    expect($<HTMLElement>('settings-message').textContent).toBe(messages.controls.calibrateNeedsCamera);
    expect($<HTMLElement>('controls-message').textContent).not.toBe(messages.controls.calibrateNeedsCamera);
  });

  it('Calibrate with the camera on closes the dialog, focuses the Settings button, then calibrates', () => {
    const dialog = $<HTMLDialogElement>('settings');
    host.emitSelect('camera-toggle');
    dialog.showModal();
    const order: string[] = [];
    dialog.addEventListener('close', () => order.push('close'));
    host.startCalibration.mockImplementation(() => {
      order.push(`calibrate (focus on ${document.activeElement?.id})`);
    });
    $('calibrate').click();
    expect(host.startCalibration).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(false);
    expect(order).toEqual(['close', 'calibrate (focus on settings-button)']);
  });

  it('shows the calibration step text, and saves the Profile when calibration ends', () => {
    host.emit('calibration-step', { step: 'left', completed: false });
    expect($<HTMLElement>('controls-message').textContent).toBe(messages.controls.calibrationSteps.left);
    expect(saveProfile).not.toHaveBeenCalled();
    host.emit('calibration-step', { step: 'done', completed: true });
    expect($<HTMLElement>('controls-message').textContent).toBe(messages.controls.calibrationFinished);
    expect(saveProfile).toHaveBeenCalledTimes(1);
  });

  it('shows the needs-camera hint in a head mode while the camera is off, and the privacy hint otherwise', () => {
    expect($<HTMLElement>('controls-message').textContent).toBe(messages.controls.needsCameraHint);
    host.emitMode('mouse');
    expect($<HTMLElement>('controls-message').textContent).toBe(messages.controls.privacyHint);
  });

  it('hides the message line while the tracking indicator has content', async () => {
    $('camera-status').textContent = 'Camera blocked';
    await new Promise((r) => setTimeout(r, 0));
    expect($<HTMLElement>('controls-message').hidden).toBe(true);
  });

  it('only the camera toggle is a target; the selector and Calibrate are not', () => {
    const ids = [...document.querySelectorAll('[data-planchette-target]')]
      .map((e) => e.getAttribute('data-planchette-target'))
      .filter((id) => id === 'camera-toggle');
    expect(ids).toEqual(['camera-toggle']);
    expect($('mode').hasAttribute('data-planchette-target')).toBe(false);
    expect($('calibrate').hasAttribute('data-planchette-target')).toBe(false);
    expect($('settings-button').hasAttribute('data-planchette-target')).toBe(false);
  });

  it('keeps Calibrate in the Settings dialog, not in the Controls row', () => {
    expect($('calibrate').closest('#settings')).not.toBeNull();
    expect(document.querySelector('.controls-row #calibrate')).toBeNull();
  });

  describe('carer clicks on the camera toggle', () => {
    it('a DOM click in head + dwell toggles once', () => {
      click(toggle(), 1);
      expect(host.startCamera).toHaveBeenCalledTimes(1);
      click(toggle(), 1);
      expect(host.stopCamera).toHaveBeenCalledTimes(1);
    });

    it('in mouse mode a pointer click plus the skeleton select toggles once, not twice', () => {
      host.emitMode('mouse');
      click(toggle(), 1);
      host.emitSelect('camera-toggle');
      expect(host.startCamera).toHaveBeenCalledTimes(1);
      expect(host.stopCamera).not.toHaveBeenCalled();
    });

    it.each(['scan', 'gesture scan'] as const)('keyboard activation (detail 0) in %s does not toggle via click', (mode) => {
      host.emitMode(mode);
      click(toggle(), 0);
      expect(host.startCamera).not.toHaveBeenCalled();
      host.emitSelect('camera-toggle'); // the switch select still works
      expect(host.startCamera).toHaveBeenCalledTimes(1);
    });

    it('a pointer click in a scan mode toggles once', () => {
      host.emitMode('scan');
      click(toggle(), 1);
      expect(host.startCamera).toHaveBeenCalledTimes(1);
    });
  });
});

describe('startBoard camera start on load', () => {
  /** A fake Planchette with just enough surface for startBoard, the DOM layer and the ui helpers. */
  function makeFake(): Planchette & { startCamera: ReturnType<typeof vi.fn> } {
    const base = new DomFakeHost();
    let profile: Record<string, unknown> = { mode: 'head + dwell', targetSize: 96, targetSpacing: 16 };
    const fake = Object.assign(base, {
      startCamera: vi.fn(() => Promise.resolve()),
      stopCamera: vi.fn(),
      setMode: vi.fn(),
      startCalibration: vi.fn(),
      setProfile: vi.fn((p: Record<string, unknown>) => {
        profile = { ...profile, ...p };
      }),
      getProfile: () => profile,
      exportProfile: () => JSON.stringify(profile),
    });
    return fake as unknown as Planchette & { startCamera: ReturnType<typeof vi.fn> };
  }

  it('does not start the camera with the default Profile', () => {
    const fake = makeFake();
    startBoard(document, () => fake);
    expect(fake.startCamera).not.toHaveBeenCalled();
  });

  it('does not start the camera when startCameraOnLoad is false', () => {
    const board = readSettings().value.board;
    writeSettings({ profile: { startCameraOnLoad: false }, board });
    expect(localStorage.getItem(KEY_SETTINGS)).not.toBeNull();
    const fake = makeFake();
    startBoard(document, () => fake);
    expect(fake.startCamera).not.toHaveBeenCalled();
  });

  it('starts the camera once on load when startCameraOnLoad is true', () => {
    const board = readSettings().value.board;
    writeSettings({ profile: { startCameraOnLoad: true }, board });
    const fake = makeFake();
    startBoard(document, () => fake);
    expect(fake.startCamera).toHaveBeenCalledTimes(1);
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.stopCamera);
  });

  it('resets the toggle when the on-load start is rejected', async () => {
    const board = readSettings().value.board;
    writeSettings({ profile: { startCameraOnLoad: true }, board });
    const fake = makeFake();
    fake.startCamera.mockRejectedValueOnce(new Error('denied'));
    startBoard(document, () => fake);
    await Promise.resolve();
    await Promise.resolve();
    expect(toggle().querySelector("[data-pk-camera-action]")!.textContent).toBe(messages.controls.startCamera);
  });
});

describe('first-run hint (Req 13 AC 10 to 13)', () => {
  const line = (): string => $<HTMLElement>('controls-message').textContent ?? '';
  const hint = messages.controls.firstRunHint;
  const all = [hint, messages.controls.needsCameraHint, messages.controls.privacyHint];
  /** Exactly one of the three hints is on the line (the line has no second element). */
  const shownHints = (): string[] => all.filter((h) => line() === h);
  const mount = (firstRun?: boolean) => {
    const host = new FakeHost();
    const controls = mountBoardControls({
      host: host as unknown as ControlsHost,
      document,
      saveProfile: vi.fn<() => void>(),
      ...(firstRun === undefined ? {} : { firstRun }),
    });
    return { host, controls };
  };
  let controls: BoardControls | undefined;
  afterEach(() => controls?.destroy());

  it('is shown on a fresh profile, and replaces the needs-camera and privacy text', () => {
    const m = mount(true);
    controls = m.controls;
    expect(line()).toBe(hint);
    expect(line()).toBe('Choose an input mode, or press Start camera. No camera? Mouse, or scanning with Space.');
    expect(m.host.startCamera).not.toHaveBeenCalled();
  });

  it('is hidden after a select of any target, and shows the usual line for the mode', () => {
    const m = mount(true);
    controls = m.controls;
    m.host.emitSelect('speak');
    expect(line()).toBe(messages.controls.needsCameraHint);
    expect(m.host.startCamera).not.toHaveBeenCalled();
  });

  it('is hidden after the camera toggle is selected', () => {
    const m = mount(true);
    controls = m.controls;
    m.host.emitSelect('camera-toggle');
    expect(line()).not.toBe(hint);
    expect(line()).toBe(messages.controls.privacyHint); // camera is on
    expect(m.host.startCamera).toHaveBeenCalledTimes(1);
  });

  it('is hidden after setCameraOn(true), the load-time start path', () => {
    const m = mount(true);
    controls = m.controls;
    m.controls.setCameraOn(true);
    expect(line()).toBe(messages.controls.privacyHint);
    expect(m.host.startCamera).not.toHaveBeenCalled();
  });

  it('does not return once ended, whichever ended it', () => {
    const m = mount(true);
    controls = m.controls;
    m.host.emitSelect('speak');
    m.controls.setCameraOn(true);
    m.controls.setCameraOn(false);
    m.host.emitMode('head + gesture');
    expect(line()).toBe(messages.controls.needsCameraHint);
    m.host.emitMode('mouse');
    expect(line()).toBe(messages.controls.privacyHint);
  });

  it('is not ended by a mode change', () => {
    const m = mount(true);
    controls = m.controls;
    m.host.emitMode('mouse');
    expect(line()).toBe(hint);
    m.host.emitMode('head + gesture');
    expect(line()).toBe(hint);
  });

  it.each([undefined, false])('is never shown with firstRun %s (a saved profile)', (firstRun) => {
    const m = mount(firstRun);
    controls = m.controls;
    expect(line()).toBe(messages.controls.needsCameraHint);
    m.host.emitMode('mouse');
    m.host.emitSelect('speak');
    expect(line()).not.toBe(hint);
    expect(m.host.startCamera).not.toHaveBeenCalled();
  });

  it('never calls startCamera by itself; only the toggle selection does', () => {
    const m = mount(true);
    controls = m.controls;
    m.host.emitMode('mouse');
    m.host.emitSelect('speak');
    m.host.emit('calibration-step', { step: 'left', completed: false });
    expect(m.host.startCamera).not.toHaveBeenCalled();
    m.host.emitSelect('camera-toggle');
    expect(m.host.startCamera).toHaveBeenCalledTimes(1);
  });

  it('shows one hint at a time, in priority order, through a sequence of events', () => {
    const m = mount(true);
    controls = m.controls;
    const steps: Array<() => void> = [
      () => m.host.emitMode('head + dwell'),
      () => m.host.emitMode('mouse'),
      () => m.host.emitSelect('speak'),
      () => m.host.emitMode('gesture scan'),
      () => m.controls.setCameraOn(true),
      () => m.host.emitMode('mouse'),
    ];
    expect(shownHints()).toEqual([hint]);
    const order: string[] = [];
    for (const step of steps) {
      step();
      expect(shownHints()).toHaveLength(1);
      order.push(shownHints()[0]!);
    }
    expect(order).toEqual([
      hint,
      hint,
      messages.controls.privacyHint, // select ends it; mouse needs no camera
      messages.controls.needsCameraHint, // gesture scan, camera off
      messages.controls.privacyHint, // camera on
      messages.controls.privacyHint,
    ]);
  });

  describe('through startBoard, with no saved Profile', () => {
    function makeFake() {
      const base = new DomFakeHost();
      let profile: Record<string, unknown> = { mode: 'head + dwell', targetSize: 96, targetSpacing: 16 };
      const fake = Object.assign(base, {
        startCamera: vi.fn(() => Promise.reject(new Error('NotAllowedError'))),
        stopCamera: vi.fn(),
        setMode: vi.fn(),
        startCalibration: vi.fn(),
        setProfile: vi.fn((p: Record<string, unknown>) => {
          profile = { ...profile, ...p };
        }),
        getProfile: () => profile,
        exportProfile: () => JSON.stringify(profile),
      });
      return fake as unknown as Planchette & { startCamera: ReturnType<typeof vi.fn>; setProfile: ReturnType<typeof vi.fn> };
    }
    const load = () => {
      document.body.innerHTML = bodyHtml;
      const fake = makeFake();
      startBoard(document, () => fake);
      return fake;
    };

    it('shows the hint on every load while nothing is saved, even after a camera start', () => {
      const first = load();
      expect(line()).toBe(hint);
      first.dispatchEvent(new CustomEvent('select', { detail: { targetId: 'camera-toggle', now: 0, source: 'mouse', role: 'default' } }));
      expect(first.startCamera).toHaveBeenCalledTimes(1);
      expect(line()).not.toBe(hint);
      expect(localStorage.getItem(KEY_SETTINGS)).toBeNull(); // nothing is stored for the hint
      const second = load();
      expect(line()).toBe(hint);
      expect(second.startCamera).not.toHaveBeenCalled();
    });

    it('a mode change saves the Profile, so the next load shows no hint', () => {
      const first = load();
      expect(line()).toBe(hint);
      first.setProfile({ mode: 'mouse' });
      first.dispatchEvent(new CustomEvent('mode-change', { detail: { mode: 'mouse' } }));
      expect(line()).toBe(hint); // a mode change does not end it on the same page
      expect(localStorage.getItem(KEY_SETTINGS)).not.toBeNull();
      const second = load();
      expect(line()).not.toBe(hint);
      expect(line()).toBe(messages.controls.privacyHint);
      expect(second.startCamera).not.toHaveBeenCalled();
    });
  });
});
