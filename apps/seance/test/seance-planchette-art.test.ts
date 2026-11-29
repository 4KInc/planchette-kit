// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { BODY_PATH, WINDOW, WINDOW_CENTRE_Y, createPlanchetteSvg } from '../src/planchette-art';
describe('the planchette drawing (Requirement 19)', () => {
  const svg = createPlanchetteSvg(document, 'x');
  it('is one decorative svg with a body, a round window and a ring, and nothing else', () => {
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect([...svg.children].map((c) => c.tagName.toLowerCase())).toEqual(['path', 'circle', 'circle']);
  });
  it('uses no image, no external reference and no colour of its own', () => {
    expect(svg.querySelector('image, use, foreignObject, script')).toBeNull();
    const html = svg.outerHTML;
    expect(html).not.toMatch(/href|url\(|#[0-9a-f]{3,6}|rgb|fill=|stroke=/i);
  });
  it('has a window that is at least 54 % of the body width, so a 40 px letter fits at 96 px', () => {
    const body = BODY_PATH.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    const xs = body.filter((_, i) => i % 2 === 0);
    const bodyWidth = Math.max(...xs) - Math.min(...xs);
    expect((WINDOW.r * 2) / bodyWidth).toBeGreaterThanOrEqual(0.54);
    const windowPx = (WINDOW.r * 2 * 96) / 100;
    expect(windowPx).toBeGreaterThanOrEqual(Math.hypot(34, 29)); // a wide 40 px letter (M) is about 34 x 29 px
    expect(WINDOW_CENTRE_Y).toBe(0.46);
  });
  it('keeps the whole body inside the drawing, and the window inside the body\'s box', () => {
    const nums = BODY_PATH.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...nums)).toBeLessThanOrEqual(100);
    expect(WINDOW.cx - WINDOW.r).toBeGreaterThan(6);
    expect(WINDOW.cx + WINDOW.r).toBeLessThan(94);
    expect(WINDOW.cy - WINDOW.r).toBeGreaterThan(4);
    expect(WINDOW.cy + WINDOW.r).toBeLessThan(96);
  });
});
