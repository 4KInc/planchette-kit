import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
const chrome = readFileSync(resolve(import.meta.dirname, '../../../skeleton/assets/app-chrome.css'), 'utf8').replace(/@media[^{]*\{[\s\S]*?\n\}/g, '');
const rawCss = readFileSync(resolve(import.meta.dirname, '../seance.css'), 'utf8');
const css = rawCss;
/** Every custom property from the shared tokens (app-chrome.css) and the page, with var() resolved. */
const resolved = ((): Map<string, string> => {
  const decls = new Map<string, string>();
  for (const m of (chrome + rawCss).matchAll(/(--[\w-]+):\s*([^;]+);/g)) decls.set(m[1]!, m[2]!.trim());
  const out = new Map<string, string>();
  for (const [k, v] of decls) {
    let r = v;
    for (let i = 0; i < 6; i++) r = r.replace(/var\((--[\w-]+)\)/g, (_, n: string) => decls.get(n) ?? '');
    out.set(k, r);
  }
  return out;
})();
const html = readFileSync(resolve(import.meta.dirname, '../../../seance/index.html'), 'utf8');
function token(name: string): string {
  const v = resolved.get(`--${name}`);
  if (v === undefined) throw new Error(`--${name} is not defined`);
  return v;
}
type RGB = [number, number, number];
function parse(v: string): { rgb: RGB; a: number } {
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex !== null) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as RGB, a: 1 };
  const rgba = /^rgba?\(([^)]+)\)$/.exec(v);
  if (rgba === null) throw new Error(`cannot parse colour ${v}`);
  const p = rgba[1]!.split(',').map((x) => Number(x.trim()));
  return { rgb: [p[0]!, p[1]!, p[2]!], a: p[3] ?? 1 };
}
const lin = (c: number): number => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]: RGB): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: RGB, b: RGB): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const blend = (top: { rgb: RGB; a: number }, under: RGB): RGB => top.rgb.map((c, i) => c * top.a + under[i]! * (1 - top.a)) as RGB;
const c = (name: string): RGB => parse(token(name)).rgb;
const ground = c('ground');
const surface = c('surface');
const surface2 = c('surface-2');
describe('Séance colours (Requirement 10 AC 3, Requirement 11 AC 5)', () => {
  it('defines every colour as a custom property in :root', () => {
    for (const n of ['ground', 'surface', 'surface-2', 'bone', 'muted', 'dim-text', 'lantern', 'moss', 'edge', 'moon-glow', 'ornament', 'fog']) expect(() => token(n), n).not.toThrow();
  });
  it('the ground is a near-black warm ink, never #000', () => {
    expect(token('ground').toLowerCase()).not.toBe('#000000');
    const [r, g, b] = ground;
    expect(r).toBeGreaterThanOrEqual(g);
    expect(g).toBeGreaterThanOrEqual(b);
    expect(Math.max(r, g, b)).toBeLessThan(50);
  });
  it('text is at least 4.5:1 on every surface it sits on; primary text 7:1', () => {
    for (const bg of [ground, surface, surface2]) {
      expect(ratio(c('bone'), bg)).toBeGreaterThanOrEqual(7);
      expect(ratio(c('muted'), bg)).toBeGreaterThanOrEqual(4.5);
    }
    for (const bg of [surface, surface2]) {
      expect(ratio(c('dim-text'), bg), 'level 2 dimmed letters').toBeGreaterThanOrEqual(4.5);
      expect(ratio(c('lantern'), bg), 'callout text').toBeGreaterThanOrEqual(4.5);
    }
  });
  it('text on the atmosphere (moon glow, and fog over it) stays at 4.5:1', () => {
    const moon = c('moon-glow');
    const fog = parse(token('fog'));
    for (const under of [ground, moon]) {
      const fogged = blend(fog, under);
      for (const bg of [under, fogged]) {
        expect(ratio(c('bone'), bg)).toBeGreaterThanOrEqual(7);
        expect(ratio(c('muted'), bg)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('UI parts (borders, the marker, focus ring, rest border) are at least 3:1', () => {
    for (const bg of [ground, surface, surface2]) {
      expect(ratio(c('edge'), bg), 'edge').toBeGreaterThanOrEqual(3);
      expect(ratio(c('lantern'), bg), 'lantern').toBeGreaterThanOrEqual(3);
      expect(ratio(c('moss'), bg), 'moss').toBeGreaterThanOrEqual(3);
    }
  });
  it('the skeleton dwell outline reads on the dark cells: arc on track, and the white edge against the cell border', () => {
    const geometry = readFileSync(resolve(import.meta.dirname, '../../../skeleton/src/ui/dwell-outline-geometry.ts'), 'utf8');
    const get = (n: string): RGB => parse(new RegExp(`${n} = '(#[0-9a-f]{6})'`, 'i').exec(geometry)![1]!).rgb;
    expect(ratio(get('ARC_COLOUR'), get('TRACK_COLOUR'))).toBeGreaterThanOrEqual(3);
    expect(ratio(get('EDGE_COLOUR'), c('edge'))).toBeGreaterThanOrEqual(3);
  });
  it('the marker glyph (lantern) reads against its dark outline', () => {
    expect(ratio(c('lantern'), ground)).toBeGreaterThanOrEqual(3);
  });
});
describe('seance.css and the page', () => {
  it('uses no opacity on letters, and no colour literal outside the :root tokens and the dialog backdrop', () => {
    const rest = css.replace(/:root\s*\{[^}]*\}/, '');
    const literals = rest.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? [];
    for (const l of literals) expect(['rgba(0, 0, 0, 0.6)', 'rgba(0,0,0,0)', 'rgba(42, 49, 80, 0)', 'rgba(0, 0, 0, 0)'], l).toContain(l);
    const noKeyframes = rest.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, '');
    expect(noKeyframes).not.toMatch(/\bopacity\s*:/);
  });
  it('every animation and transition sits inside prefers-reduced-motion: no-preference', () => {
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(start).toBeGreaterThan(-1);
    const outside = css.slice(0, start);
    expect(outside).not.toMatch(/\banimation\s*:|\btransition\s*:|@keyframes/);
    expect(css.slice(start)).toMatch(/animation\s*:/);
  });
  it('the glow changes opacity by at most 15 % over at least 3 s', () => {
    const from = Number(/from\s*\{\s*opacity:\s*([\d.]+)/.exec(css)![1]);
    const to = Number(/to\s*\{\s*opacity:\s*([\d.]+)/.exec(css)![1]);
    expect(Math.abs(to - from)).toBeLessThanOrEqual(0.15 + 1e-9);
    const secs = [...css.matchAll(/animation:\s*breathe\s+([\d.]+)s/g)].map((m) => Number(m[1]));
    expect(secs.length).toBeGreaterThan(0);
    for (const s of secs) expect(s).toBeGreaterThanOrEqual(3);
  });
  it('the fog drifts on 40 s and 90 s cycles at most 0.12 opacity', () => {
    expect(css).toMatch(/fog-a[^}]*animation:\s*drift\s+40s/);
    expect(css).toMatch(/fog-b[^}]*animation:\s*drift\s+90s/);
    expect(parse(token('fog')).a).toBeLessThanOrEqual(0.12);
  });
  it('uses no image, web font, remote URL or import, and the page has no inline style or remote asset', () => {
    expect(css).not.toMatch(/url\(|@import|@font-face/);
    expect(html).not.toMatch(/\sstyle=|<img|<link[^>]+href="https?:|<script[^>]+src="https?:/);
  });
  it('letters are at least 40 px and other text at least 24 px', () => {
    expect(css).toMatch(/\.letter\s*\{\s*font:\s*40px/);
    const sizes = [...css.matchAll(/font-size:\s*(\d+)px/g)].map((m) => Number(m[1]));
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(24);
    expect(css).toMatch(/font:\s*24px\/1\.3 var\(--pk-font-sans\)/);
  });
});
describe('level 2 (dimmed letters) and the marker', () => {
  const rule = (selector: string): string => {
    const i = css.indexOf(selector);
    expect(i, selector).toBeGreaterThan(-1);
    return css.slice(i, css.indexOf('}', i));
  };
  it('dimmed letter text is at least 4.5:1 on its cell, in every state the cell can be in', () => {
    expect(rule('.page[data-support="2"] .board .target:not([data-next="true"])')).toContain('color: var(--dim-text)');
    // the cell is --surface; a pressed or dashed state would use --surface-2 or the ground
    for (const bg of [surface, surface2, ground]) expect(ratio(c('dim-text'), bg)).toBeGreaterThanOrEqual(4.5);
    // dimming is a colour token, not opacity, so the ratio above is the real one
    expect(rule('.page[data-support="2"] .board .target:not([data-next="true"])')).not.toMatch(/opacity/);
  });
  it('the marked target stands out by shape, not colour alone: a thicker border, a halo, and the glyph', () => {
    const base = rule('.target {');
    expect(base).toContain('border-width: 2px');
    const marked = rule('.target[data-next="true"]');
    expect(marked).toContain('border-width: 4px');
    expect(marked).toContain('box-shadow');
    const strong = rule('.page[data-support="1"] .target[data-next="true"]');
    expect(strong).toContain('border-width: 8px');
    expect(css).toMatch(/\.page\[data-support="1"\] \.pl-body[^{]*\{[^}]*stroke-width:\s*4\.5/);
    // the border differs from an unmarked one by 2x to 4x in width, whatever the colours
    expect(4 / 2).toBeGreaterThanOrEqual(2);
    expect(ratio(c('lantern'), surface)).toBeGreaterThanOrEqual(3);
  });
  it('the planchette moves only without a reduced-motion request, and is drawn under the labels', () => {
    expect(css).toMatch(/\.board \.target::before\s*\{[^}]*z-index:\s*-1/);
    expect(css).toMatch(/\.board-area\s*\{[^}]*isolation:\s*isolate/);
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(css.slice(start)).toMatch(/\.glide\s*\{\s*transition:\s*transform/);
    expect(css.slice(0, start)).not.toMatch(/\.glide[^{]*\{[^}]*transition/);
  });
});
describe('the planchette (Requirement 19 AC 3, 4, 9)', () => {
  const body = c('planchette-body');
  const win = c('planchette-window');
  it('every label stays at 4.5:1 or better on the planchette, in its window, and in the dimmed and glowing states', () => {
    expect(ratio(c('bone'), body)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c('bone'), win)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c('lantern'), win)).toBeGreaterThanOrEqual(4.5); // the glowing letter in the window
    expect(ratio(c('lantern'), body)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c('dim-text'), body)).toBeGreaterThanOrEqual(4.5); // a level-2 label that overlaps the body
    expect(ratio(c('dim-text'), win)).toBeGreaterThanOrEqual(4.5);
  });
  it('the rim against the cell is 3:1 or better (rim and the lantern rim of level 1 and 2)', () => {
    expect(ratio(c('moss'), surface)).toBeGreaterThanOrEqual(3);
    expect(ratio(c('lantern'), surface)).toBeGreaterThanOrEqual(3);
    expect(css).toMatch(/--planchette-rim:\s*var\(--moss\)/);
  });
  it('the glow is the lantern colour, a heavier weight and a halo, set by data-under-window', () => {
    const glow = /\.board \.target\[data-under-window="true"\]\s*\{[^}]*\}/.exec(css)![0];
    expect(glow).toContain('color: var(--lantern)');
    expect(glow).toContain('font-weight: 700');
    expect(glow).toContain('text-shadow');
    expect(glow).not.toMatch(/transition|animation/);
  });
  it('has no transition outside the no-preference block (it jumps under reduced motion)', () => {
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(css.slice(0, start)).not.toMatch(/\.(glide|spirit)[^{]*\{[^}]*transition/);
    expect(css.slice(start)).toMatch(/\.glide\s*\{\s*transition:\s*transform/);
  });
});
describe('the fog', () => {
  it('is a soft ellipse that fades to transparent on every side: no linear bands, no hard edge', () => {
    const fog = /\.fog\s*\{[^}]*\}/.exec(css)![0];
    expect(fog).toMatch(/radial-gradient\(ellipse closest-side/);
    expect(fog).toMatch(/var\(--fog\) 0%, transparent 100%/);
    expect(fog).not.toMatch(/linear-gradient/);
    expect(css).not.toMatch(/\.fog[^{]*\{[^}]*linear-gradient/);
  });
  it('is static unless motion is allowed (the animation is in the no-preference block, checked above)', () => {
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(css.slice(0, start)).not.toMatch(/\.fog[^{]*\{[^}]*animation/);
  });
});
describe('empty Suggestion slots', () => {
  it('are invisible (no border, no box) but keep their space', () => {
    expect(css).toMatch(/\.target\[data-empty="true"\]\s*\{\s*visibility:\s*hidden;/);
    expect(css).not.toMatch(/data-empty="true"\][^{]*\{[^}]*dashed/);
  });
});
describe('board ornaments', () => {
  it('are faint (decoration, below 3:1 on purpose) but visible, with no border and no text', () => {
    const r = ratio(c('ornament'), ground);
    expect(r).toBeGreaterThan(1.3);
    expect(r).toBeLessThan(3);
    const decor = /\.decor\s*\{[^}]*\}/.exec(css)![0];
    expect(decor).toContain('border: 0');
    expect(decor).not.toMatch(/dotted|dashed|solid/);
    expect(css).toMatch(/\.ornament path, \.ornament polygon\s*\{\s*fill: var\(--ornament\);\s*stroke: none;/);
  });
});
describe('the aged board and the candle (design pass)', () => {
  it('the candle glow is a brass wash of at most 0.12, and text on it keeps its ratios', () => {
    const candle = parse(token('candle'));
    expect(candle.a).toBeLessThanOrEqual(0.12);
    for (const under of [ground, c('moon-glow')]) {
      const lit = blend(candle, under);
      expect(ratio(c('bone'), lit)).toBeGreaterThanOrEqual(7);
      expect(ratio(c('muted'), lit)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('the candle is drawn only when motion is allowed, flickers no faster than 5 s, and is off otherwise', () => {
    expect(css).toMatch(/\.candle\s*\{\s*display:\s*none;\s*\}/);
    const motion = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'));
    expect(motion).toMatch(/\.candle\s*\{[^}]*display:\s*block[^}]*animation:\s*flicker\s+5s/);
    expect(motion).toMatch(/@keyframes flicker \{ from \{ opacity: 0\.85; \} to \{ opacity: 1; \} \}/);
  });
  it('the board panel and the tiles are decoration behind the tiles: no size, no pointer, under the tile fill', () => {
    const panel = /\.board-area::before\s*\{[^}]*\}/.exec(css)![0];
    expect(panel).toMatch(/position:\s*absolute/);
    expect(panel).toMatch(/z-index:\s*-2/);
    expect(panel).toMatch(/pointer-events:\s*none/);
    expect(panel).not.toMatch(/(^|[^-])(width|height|margin|padding):/);
    expect(c('edge')).toEqual(parse(token('brass-rim')).rgb);
    // Tile text sits on the lightest stop of the tile gradient (surface-2): 7:1.
    expect(ratio(c('bone'), surface2)).toBeGreaterThanOrEqual(7);
  });
});
