/**
 * app-chrome.ts: the header and footer every Planchette Kit page shares, in one of two layouts.
 * Styles: skeleton/assets/app-chrome.css (a page links it before its own stylesheet and sets the
 * `--pk-*` colour properties from its own palette). Every string comes from the page through `text`;
 * the skeleton holds none (structure.md). Nothing here starts a camera or touches the network.
 *
 * Pieces (the same elements in both layouts):
 *  - the "Planchette Kit" home link, a dwell target (id `home`) at least the Profile's target size;
 *  - the page's name;
 *  - the camera button, the `camera-toggle` target (mountInputControls gives it its action words in
 *    `[data-pk-camera-action]` and acts on it), with the camera state in words: "Camera off" or
 *    "Camera on", plus an icon whose shape changes, so the state never rests on colour alone;
 *  - the input mode control: a native `select#mode` (keyboard, screen reader and switch all work)
 *    drawn without the browser's own look, with an inline SVG chevron, and its `label[for="mode"]`;
 *  - an optional Settings button (`#settings-button`);
 *  - the footer: the not-a-medical-device line (`#notice`) and, optionally, the privacy line (`#privacy`).
 *
 * Layouts:
 *  - `bar` (the landing page, /demo/, /simulator/): a full-width header inserted at the top of `body`
 *    and a footer fixed to the bottom of the viewport. The camera state is shown beside the button.
 *  - `column` (the Board and Séance, whose grids use the full height at 1366×768): the pieces go
 *    into slots the page provides, at the top of its side column:
 *      `[data-pk-slot="targets"]`  the home link and the camera button are put first, before the
 *                                  page's own cells (Board: Phrases; Séance: Sound);
 *      `[data-pk-slot="controls"]` the slim row: input mode and Settings;
 *      `[data-pk-slot="footer"]`   the page's name (optional), the notice and the privacy line (optional).
 *    The camera state words are inside the camera button, on their own line.
 */
import { createSettingsGate } from './settings-gate.js';
export interface AppChromeText {
  /** The home link's words: "Planchette Kit". */
  readonly homeLabel: string;
  /** The page's name. */
  readonly appName: string;
  readonly cameraOff: string;
  readonly cameraOn: string;
  /** The not-a-medical-device line. */
  readonly notice: string;
  /** The privacy line. Leave out where the page already shows it elsewhere (the Board's status line). */
  readonly privacy?: string;
  /** The mode control's label (mountInputControls writes the same words). */
  readonly inputMode: string;
  /** The Settings button's label; leave out for a page with no Settings dialog. */
  readonly settings?: string;
}
/** The part of a Planchette the chrome listens to: the home link's `select`. */
export interface ChromeHost {
  addEventListener(type: 'select', listener: (e: CustomEvent<{ targetId: string; now: number }>) => void): void;
  removeEventListener(type: 'select', listener: (e: CustomEvent<{ targetId: string; now: number }>) => void): void;
}
export interface AppChromeOptions {
  readonly document: Document;
  readonly text: AppChromeText;
  /** Where the home link goes, for example `import.meta.env.BASE_URL`. */
  readonly homeHref: string;
  /** `bar` (default) or `column`; see the file comment. */
  readonly layout?: 'bar' | 'column';
  /** In `column` layout: show the page's name in the footer slot. Default true. */
  readonly showName?: boolean;
  /**
   * False for a page with no input to choose and no camera (the simulator page): only the home link
   * (a plain link there), the name and the footer are drawn. Default true.
   */
  readonly controls?: boolean;
  /** Given, the home link also works as a dwell, gesture or scan selection. */
  readonly host?: ChromeHost;
}
export interface AppChrome {
  /** The header (`bar`) or the targets slot (`column`). */
  readonly header: HTMLElement;
  readonly footer: HTMLElement;
  /** Shows "Camera on" or "Camera off" (words and icon). Pass it to mountInputControls as `onCameraState`. */
  setCameraState(on: boolean): void;
  destroy(): void;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
type Shape = Readonly<Record<string, string>>;
const STROKE: Shape = { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
/** An inline SVG icon on a 24-unit grid, hidden from assistive technology (the words carry the meaning). */
export function chromeIcon(doc: Document, shapes: ReadonlyArray<Shape>, className = 'pk-icon'): SVGSVGElement {
  const el = doc.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');
  el.setAttribute('class', className);
  for (const attrs of shapes) {
    const node = doc.createElementNS(SVG_NS, attrs['tag'] ?? 'path');
    for (const [k, v] of Object.entries(attrs)) if (k !== 'tag') node.setAttribute(k, v);
    el.appendChild(node);
  }
  return el;
}
/** The planchette: a heart-shaped pointer with a round window. */
const HOME_ICON: ReadonlyArray<Shape> = [
  { ...STROKE, d: 'M12 3c5 0 9 3.6 9 8 0 5.2-4.4 9.5-9 10-4.6-.5-9-4.8-9-10 0-4.4 4-8 9-8z' },
  { ...STROKE, tag: 'circle', cx: '12', cy: '11', r: '3' },
];
const CHEVRON: ReadonlyArray<Shape> = [{ ...STROKE, d: 'M6 9l6 6 6-6' }];
/** On: a camera with a filled lens. Off: an open lens and a slash. Two shapes, plus the words. */
const CAMERA_ON: ReadonlyArray<Shape> = [
  { ...STROKE, d: 'M3 8h4l2-3h6l2 3h4v12H3z' },
  { tag: 'circle', cx: '12', cy: '14', r: '3.5', fill: 'currentColor' },
];
const CAMERA_OFF: ReadonlyArray<Shape> = [
  { ...STROKE, d: 'M3 8h4l2-3h6l2 3h4v12H3z' },
  { ...STROKE, tag: 'circle', cx: '12', cy: '14', r: '3.5' },
  { ...STROKE, d: 'M4 4l16 16' },
];
function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function slot(doc: Document, name: string): HTMLElement {
  const found = doc.querySelector<HTMLElement>(`[data-pk-slot="${name}"]`);
  if (found === null) throw new Error(`app chrome: [data-pk-slot="${name}"] is missing from the page`);
  return found;
}
export function mountAppChrome(options: AppChromeOptions): AppChrome {
  const { document: doc, text, homeHref, layout = 'bar', showName = true, controls = true, host } = options;
  const column = layout === 'column';
  const created: Element[] = [];
  // ---- the home link: a real link, so it works with no script and with a mouse; also a dwell target.
  const home = el(doc, 'a', column ? 'target pk-home pk-cell' : 'pk-home');
  home.href = homeHref;
  if (controls) home.dataset['planchetteTarget'] = 'home';
  home.append(chromeIcon(doc, HOME_ICON), el(doc, 'span', 'pk-home-label', text.homeLabel));
  // ---- the camera state, and the camera button.
  const stateText = el(doc, 'span', 'pk-camera-state-text');
  const stateBox = el(doc, 'span', 'pk-camera-state');
  stateBox.id = 'camera-state';
  let stateIcon: SVGSVGElement = chromeIcon(doc, CAMERA_OFF);
  stateBox.append(stateIcon, stateText);
  let toggle: HTMLButtonElement | null = null;
  if (controls) {
    toggle = el(doc, 'button', column ? 'target pk-camera-button pk-cell' : 'pk-button pk-camera-button');
    toggle.type = 'button';
    toggle.dataset['planchetteTarget'] = 'camera-toggle';
    toggle.setAttribute('aria-pressed', 'false');
    const action = el(doc, 'span', 'pk-camera-action');
    action.dataset['pkCameraAction'] = '';
    // Column: the state is the button's first line. Bar: the state sits beside the button.
    if (column) toggle.append(stateBox, action);
    else toggle.append(action);
  }
  const setCameraState = (on: boolean): void => {
    stateBox.dataset['state'] = on ? 'on' : 'off';
    stateText.textContent = on ? text.cameraOn : text.cameraOff;
    const next = chromeIcon(doc, on ? CAMERA_ON : CAMERA_OFF);
    stateIcon.replaceWith(next);
    stateIcon = next;
  };
  setCameraState(false);
  // ---- the slim controls: input mode and Settings (carer controls; not targets).
  const controlEls: HTMLElement[] = [];
  if (controls) {
    const mode = el(doc, 'div', 'pk-mode');
    const label = el(doc, 'label', undefined, text.inputMode);
    label.htmlFor = 'mode';
    const wrap = el(doc, 'span', 'pk-select');
    const select = el(doc, 'select');
    select.id = 'mode';
    wrap.append(select, chromeIcon(doc, CHEVRON, 'pk-chevron'));
    mode.append(label, wrap);
    controlEls.push(mode);
    if (text.settings !== undefined) {
      const settings = el(doc, 'button', 'pk-button', text.settings);
      settings.type = 'button';
      settings.id = 'settings-button';
      controlEls.push(settings);
    }
  }
  // ---- the footer lines.
  const notice = el(doc, 'p', 'pk-notice', text.notice);
  notice.id = 'notice';
  const privacy = text.privacy === undefined ? null : el(doc, 'p', 'pk-privacy', text.privacy);
  if (privacy !== null) privacy.id = 'privacy';
  let header: HTMLElement;
  let footer: HTMLElement;
  if (column) {
    header = slot(doc, 'targets');
    header.prepend(home, ...(toggle === null ? [] : [toggle]));
    created.push(home, ...(toggle === null ? [] : [toggle]));
    const controlSlot = slot(doc, 'controls');
    controlSlot.append(...controlEls);
    created.push(...controlEls);
    footer = slot(doc, 'footer');
    footer.classList.add('pk-column-footer');
    const lines: HTMLElement[] = [];
    if (showName) lines.push(el(doc, 'p', 'pk-app-name', text.appName));
    lines.push(notice, ...(privacy === null ? [] : [privacy]));
    footer.append(...lines);
    created.push(...lines);
  } else {
    // With no controls there are no dwell targets in the header, so it can be compact.
    header = el(doc, 'header', controls ? 'pk-header' : 'pk-header pk-compact');
    header.dataset['planchette'] = 'app-header';
    const name = el(doc, 'h1', 'pk-app-name', text.appName);
    const end = el(doc, 'div', 'pk-header-end');
    end.append(...controlEls, stateBox, ...(toggle === null ? [] : [toggle]));
    header.append(home, name, end);
    doc.body.insertBefore(header, doc.body.firstChild);
    footer = el(doc, 'footer', 'pk-footer');
    footer.append(notice, ...(privacy === null ? [] : [privacy]));
    doc.body.appendChild(footer);
    created.push(header, footer);
  }
  // The home link as a selection. Ignored while a Settings dialog is open (the skeleton hit-tests
  // rectangles, so a target under a modal could otherwise be selected), like every other target.
  const gate = createSettingsGate(doc);
  const onSelect = (e: CustomEvent<{ targetId: string; now: number }>): void => {
    if (e.detail.targetId !== 'home') return;
    const dialog = doc.getElementById('settings') as HTMLDialogElement | null;
    if (dialog?.open === true || gate.isStale(e.detail.now)) return;
    doc.defaultView?.location.assign(home.href);
  };
  host?.addEventListener('select', onSelect);
  return {
    header,
    footer,
    setCameraState,
    destroy() {
      host?.removeEventListener('select', onSelect);
      gate.destroy();
      for (const node of created) node.remove();
    },
  };
}
