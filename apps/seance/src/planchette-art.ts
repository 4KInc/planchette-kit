/**
 * planchette-art.ts: the spirit's planchette, one original inline-SVG drawing (requirements.md, Requirement 19).
 * A heart-shaped board, two rounded lobes at the top and a tip at the bottom, with one round viewing window.
 * The path below was written for this project; nothing is traced from another drawing. Colours come from the
 * stylesheet (`--planchette-*`), so this file holds none. The drawing is decoration: `aria-hidden`.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';
/** The viewBox is 100 x 100 and the element is drawn `s` px square. The body spans x 6 to 94 and y 4 to 96. */
export const BODY_PATH =
  'M50 96 C20 70 6 52 6 32 C6 16 18 4 31 4 C40 4 47 9 50 16 C53 9 60 4 69 4 C82 4 94 16 94 32 C94 52 80 70 50 96 Z';
/** The window: 50 units across in the 100-unit box (57 % of the body's width), centred 46 units from the top. */
export const WINDOW = { cx: 50, cy: 46, r: 25 } as const;
/** Where the window's centre sits in the element, as a fraction of its height (the element is placed by it). */
export const WINDOW_CENTRE_Y = WINDOW.cy / 100;
export function createPlanchetteSvg(doc: Document, className = 'planchette-art'): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', className);
  const body = doc.createElementNS(SVG_NS, 'path');
  body.setAttribute('d', BODY_PATH);
  body.setAttribute('class', 'pl-body');
  const window_ = doc.createElementNS(SVG_NS, 'circle');
  window_.setAttribute('cx', String(WINDOW.cx));
  window_.setAttribute('cy', String(WINDOW.cy));
  window_.setAttribute('r', String(WINDOW.r));
  window_.setAttribute('class', 'pl-window');
  const ring = doc.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', String(WINDOW.cx));
  ring.setAttribute('cy', String(WINDOW.cy));
  ring.setAttribute('r', String(WINDOW.r - 3));
  ring.setAttribute('class', 'pl-ring');
  svg.append(body, window_, ring);
  return svg;
}
