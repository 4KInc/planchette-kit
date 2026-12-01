/**
 * The landing page (/): the shared header and footer, one sentence, and four cards that are links and
 * dwell targets, with a Cancel target and a rest area. The camera starts only when the person presses
 * the header's camera button (mountInputControls never starts it by itself, and this page never calls
 * `startCamera`). The dwell time is the apps' 2100 ms default (docs/board-gate.md). Nothing is saved.
 */
/// <reference types="vite/client" />
import { createPlanchette, type Planchette } from '@planchette/skeleton';
import {
  chromeIcon,
  createDwellRing,
  createPointerCursor,
  createScanHighlight,
  createTargetRegistry,
  mountAppChrome,
  mountInputControls,
} from '@planchette/skeleton/ui';
import { messages } from './messages.js';
/** The Board's and Séance's default dwell time, chosen by the gate in docs/board-gate.md. */
const DEFAULT_DWELL_MS = 2100;
type Shape = Readonly<Record<string, string>>;
const S: Shape = { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const CARD_ICONS: Readonly<Record<string, ReadonlyArray<Shape>>> = {
  // a speech bubble over a grid of keys
  board: [{ ...S, d: 'M4 4h16v10H9l-4 4v-4H4zM8 8h1M12 8h1M16 8h1M8 11h1M12 11h1M16 11h1' }],
  // the planchette
  seance: [
    { ...S, d: 'M12 3c5 0 9 3.6 9 8 0 5.2-4.4 9.5-9 10-4.6-.5-9-4.8-9-10 0-4.4 4-8 9-8z' },
    { ...S, tag: 'circle', cx: '12', cy: '11', r: '3' },
  ],
  // a ghost
  demo: [
    { ...S, d: 'M6 20V10a6 6 0 0 1 12 0v10l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z' },
    { tag: 'circle', cx: '10', cy: '10', r: '1.1', fill: 'currentColor' },
    { tag: 'circle', cx: '14', cy: '10', r: '1.1', fill: 'currentColor' },
  ],
  // a bar chart with a limit line
  simulator: [{ ...S, d: 'M4 20h16M6 20v-6M10 20V9M14 20v-4M18 20v-9M4 7h16' }],
};
function messageAt(path: string): string {
  let v: unknown = messages;
  for (const k of path.split('.')) v = (v as Record<string, unknown>)[k];
  if (typeof v !== 'string') throw new Error(`landing: no message at ${path}`);
  return v;
}
const doc = document;
for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-text]'))) el.textContent = messageAt(el.dataset.text!);
for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-aria-label]'))) el.setAttribute('aria-label', messageAt(el.dataset.ariaLabel!));
doc.title = messages.landing.title;
const cards = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.card'));
for (const card of cards) {
  const key = card.dataset.card as keyof typeof messages.landing.cards;
  const content = messages.landing.cards[key];
  const title = doc.createElement('span');
  title.className = 'card-title';
  title.textContent = content.title;
  const text = doc.createElement('span');
  text.className = 'card-text';
  text.textContent = content.text;
  card.append(chromeIcon(doc, CARD_ICONS[key] ?? [], 'card-icon'), title, text);
}
const planchette: Planchette = createPlanchette({
  screen: { width: innerWidth, height: innerHeight },
  assetsUrl: `${import.meta.env.BASE_URL}mediapipe/`,
  trackingIndicator: doc.getElementById('camera-status')!,
});
planchette.setProfile({ dwellTime: DEFAULT_DWELL_MS });
const chrome = mountAppChrome({
  document: doc,
  host: planchette,
  homeHref: import.meta.env.BASE_URL,
  text: { ...messages.chrome, appName: messages.landing.appName },
});
createDwellRing(planchette, { shape: 'outline' });
createPointerCursor(planchette);
createScanHighlight(planchette);
mountInputControls({
  host: planchette,
  document: doc,
  text: messages.controls,
  saveProfile: () => undefined,
  firstRun: true,
  onCameraState: (on) => chrome.setCameraState(on),
});
const registry = createTargetRegistry(planchette);
for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-planchette-target]'))) registry.register(el);
const sync = (): void => {
  planchette.setScreen({ width: innerWidth, height: innerHeight });
  registry.update();
};
addEventListener('resize', sync);
addEventListener('scroll', sync, { passive: true });
const status = doc.getElementById('landing-message')!;
planchette.addEventListener('select', (e) => {
  const card = cards.find((c) => c.dataset.planchetteTarget === e.detail.targetId);
  if (card === undefined) return; // home, camera-toggle: the shared chrome and controls act on them
  status.textContent = messages.landing.going(messages.landing.cards[card.dataset.card as keyof typeof messages.landing.cards].title);
  location.assign(card.href);
});
planchette.addEventListener('cancel', () => {
  status.textContent = messages.landing.cancelled;
});
(window as unknown as { planchetteLanding: { planchette: Planchette } }).planchetteLanding = { planchette };
