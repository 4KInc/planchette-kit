/**
 * icons.ts: the demo's nine spirit icons, drawn as inline SVG on a 24-unit grid with the same stroke as the
 * shared chrome's icons (`chromeIcon`), so every icon on the page has one weight and one style. No emoji:
 * emoji differ by platform and font and were clipped in some cells.
 */
type Shape = Readonly<Record<string, string>>;
const S: Shape = { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const dot = (cx: number, cy: number, r = 1.1): Shape => ({ tag: 'circle', cx: String(cx), cy: String(cy), r: String(r), fill: 'currentColor' });
export const SPIRIT_ICONS: Readonly<Record<string, ReadonlyArray<Shape>>> = {
  ghost: [{ ...S, d: 'M6 20V10a6 6 0 0 1 12 0v10l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z' }, dot(10, 10), dot(14, 10)],
  pumpkin: [
    { ...S, d: 'M12 7c-5 0-8 3-8 6.5S7 20 12 20s8-3 8-6.5S17 7 12 7z' },
    { ...S, d: 'M12 7c-2 2-2 11 0 13M12 7c2 2 2 11 0 13M12 7V4.5l2-1' },
  ],
  bat: [{ ...S, d: 'M12 9l-1.5-2v2.5L12 11l1.5-1.5V7zM12 11c-2-2-5-3-9-2 2 1 2 3 2 5 2-1 4-1 5 1 0-2 1-3 2-4zm0 0c2-2 5-3 9-2-2 1-2 3-2 5-2-1-4-1-5 1 0-2-1-3-2-4z' }],
  witch: [{ ...S, d: 'M3 19h18M6 19c1-2 2-3 2.5-6L12 3l3.5 10c.5 3 1.5 4 2.5 6M8.5 15h7' }],
  skull: [
    { ...S, d: 'M5 11a7 7 0 0 1 14 0c0 2.5-1 4-2.5 5v3h-9v-3C6 15 5 13.5 5 11zM10 19v-2M14 19v-2' },
    dot(9.5, 11.5, 1.6),
    dot(14.5, 11.5, 1.6),
  ],
  spider: [
    { ...S, tag: 'circle', cx: '12', cy: '14', r: '3' },
    { ...S, d: 'M12 2v9M9.5 12.5L4 9l-1 3M9.5 15L4 17l-1 3M14.5 12.5L20 9l1 3M14.5 15L20 17l1 3' },
  ],
  candle: [{ ...S, d: 'M9 21V10h6v11M7 21h10M12 10V8M12 3c1.5 1.5 1.5 3 0 4.5-1.5-1.5-1.5-3 0-4.5z' }],
  cauldron: [{ ...S, d: 'M4 10h16M5 10c0 6 3 9 7 9s7-3 7-9M8 19l-1 2M16 19l1 2M9 7a1.5 1.5 0 1 1 0 .1M14 5a2 2 0 1 1 0 .1' }],
  moon: [{ ...S, d: 'M19 14.5A8 8 0 1 1 9.5 5a6.5 6.5 0 0 0 9.5 9.5z' }],
};
