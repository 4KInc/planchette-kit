/**
 * Skeleton demo page (/demo/, demo/index.html). Halloween theme, a 3×3 grid, Cancel and Undo targets and a
 * rest area, driven by one Planchette instance. The look is in demo.css; the shared header and footer, the
 * dwell ring, the scan highlight, the input controls and the tracking indicator come from
 * '@planchette/skeleton/ui'. Every sentence is in messages.ts.
 *
 * Rules for this page:
 *  - The camera starts only when the person presses "Start camera", never on load. The
 *    profile's `startCameraOnLoad` field is deliberately not read here.
 *  - Mouse mode and switch scanning need no camera and work from the first load.
 *  - Nothing is loaded from another origin (see the page's Content-Security-Policy).
 */
/// <reference types="vite/client" />
import { createPlanchette, type Planchette, type Profile } from '@planchette/skeleton';
import { chromeIcon, createDwellRing, createPointerCursor, createScanHighlight, mountAppChrome, mountInputControls } from '@planchette/skeleton/ui';
import { SPIRIT_ICONS } from './icons.js';
import { messages } from './messages.js';
const SPIRITS = Object.keys(messages.spirits) as Array<keyof typeof messages.spirits>;
function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`demo: #${id} is missing from demo/index.html`);
  return el as T;
}
// ---- the instance and the shared chrome (before any target is registered) ----
const planchette: Planchette = createPlanchette({
  screen: { width: window.innerWidth, height: window.innerHeight },
  assetsUrl: `${import.meta.env.BASE_URL}mediapipe/`,
  trackingIndicator: byId('camera-status'),
});
const chrome = mountAppChrome({
  document,
  host: planchette,
  homeHref: import.meta.env.BASE_URL,
  text: { ...messages.chrome, inputMode: messages.controls.inputMode },
});
// ---- the grid ---------------------------------------------------------------
const grid = byId('grid');
for (const id of SPIRITS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'target';
  b.dataset.planchetteTarget = id;
  const shapes = SPIRIT_ICONS[id];
  if (shapes !== undefined) b.append(chromeIcon(document, shapes, 'icon'));
  const text = document.createElement('span');
  text.className = 'label';
  text.textContent = messages.spirits[id];
  b.append(text);
  grid.appendChild(b);
}
const labels = new Map<string, string>(SPIRITS.map((id) => [id, messages.spirits[id]]));
createDwellRing(planchette);
createPointerCursor(planchette);
createScanHighlight(planchette);
mountInputControls({
  host: planchette,
  document,
  text: messages.controls,
  saveProfile: () => undefined, // the demo keeps nothing between visits; Export is the way to keep a profile
  onCameraState: (on) => chrome.setCameraState(on),
});
// For the end-to-end tests and for people trying the kit in the console.
(window as unknown as { planchetteDemo: { planchette: Planchette } }).planchetteDemo = { planchette };
const message = byId('message');
const logList = byId('log-list');
function say(text: string): void {
  message.textContent = text;
}
// ---- targets ----------------------------------------------------------------
function targetElements(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-planchette-target]'));
}
function rectOf(el: HTMLElement): { x: number; y: number; width: number; height: number } {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
}
for (const el of targetElements()) {
  const role = el.dataset.role as 'cancel' | 'undo' | 'rest-area' | undefined;
  planchette.registerTarget(el.dataset.planchetteTarget!, rectOf(el), role === undefined ? undefined : { role });
}
function syncTargets(): void {
  planchette.setScreen({ width: window.innerWidth, height: window.innerHeight });
  for (const el of targetElements()) planchette.updateTarget(el.dataset.planchetteTarget!, rectOf(el));
}
window.addEventListener('resize', syncTargets);
window.addEventListener('scroll', syncTargets, { passive: true });
// Opening or closing "Advanced" moves nothing above it, but re-measure anyway.
byId('profile-json').closest('details')?.addEventListener('toggle', syncTargets);
// ---- selections -------------------------------------------------------------
planchette.addEventListener('select', (e) => {
  const { targetId, role } = e.detail;
  if (role === 'undo') {
    const last = logList.lastElementChild;
    if (last === null) return say(messages.log.nothingToUndo);
    say(messages.log.undone(last.textContent ?? ''));
    last.remove();
    return;
  }
  const label = labels.get(targetId);
  if (label === undefined) return; // home, camera-toggle: the shared chrome and controls act on them
  const item = document.createElement('li');
  item.textContent = label;
  logList.appendChild(item);
  say(messages.log.summoned(label));
  const el = document.querySelector<HTMLElement>(`[data-planchette-target="${targetId}"]`);
  el?.classList.add('picked');
  setTimeout(() => el?.classList.remove('picked'), 600);
});
planchette.addEventListener('cancel', () => say(messages.log.cancelled));
// ---- layout and profile -----------------------------------------------------
function applyLayout(profile: Profile): void {
  document.documentElement.style.setProperty('--target-size', `${profile.targetSize}px`);
  document.documentElement.style.setProperty('--target-gap', `${profile.targetSpacing}px`);
  requestAnimationFrame(syncTargets);
}
planchette.addEventListener('mode-change', () => applyLayout(planchette.getProfile()));
planchette.addEventListener('calibration-step', (e) => {
  if (e.detail.step === 'done') applyLayout(planchette.getProfile());
});
const json = byId<HTMLTextAreaElement>('profile-json');
byId('profile-export').addEventListener('click', () => {
  json.value = planchette.exportProfile();
  say(messages.log.exported);
});
byId('profile-import').addEventListener('click', () => {
  const { changes } = planchette.importProfile(json.value);
  applyLayout(planchette.getProfile());
  say(messages.log.imported(changes));
});
// First load: head + dwell is the default mode (no camera is started).
applyLayout(planchette.getProfile());
