# Visual pass: one design system for the landing page, the Board, Séance and the demo

1 Dec 2026. Restyle only: no target moved or changed size, and no gate number changed. The brief and the proof are below.

Screenshots at 1366x768, before and after, are in this folder: `landing`, `board-empty`, `board-message`, `seance-start`, `seance-play` (`-before.png`, `-after.png`), and the head-pointer shots `landing-head`, `board-head` (dwelling on "different", the longest Board word), `seance-head` (dwelling on H) (`-after.png` only: the head pointer had no drawing before).

## What changed

- **One design system** in `skeleton/assets/app-chrome.css`. The app stylesheets (`board.css`, `seance.css`, `site.css`, `demo.css`) declare no colour; each maps its own names onto the shared tokens.
- **Landing**: a hero with the planchette idea in one line and an inline SVG of a planchette over a letter row (E and G show either side of the window), four cards styled as one set, and one short label on each of the Cancel and Rest area boxes.
- **Board**: aged paper, dark ink, brass edges, word categories after the Modified Fitzgerald Key, a labelled empty state in the Message bar, designed hover and pressed states.
- **Séance**: an aged wood board panel with a brass rim behind the tiles, engraved tiles, a candle glow that is not drawn under reduced motion.
- **Pointer cursor** (`createPointerCursor`, `skeleton/src/ui/pointer-cursor.ts`), shared by the landing page, the Board, Séance and the demo. Two SVG drawings, both `pointer-events: none` and `aria-hidden`, shown in the head modes only:
  - **Between targets**: a planchette with an open window, its centre on the pointer.
  - **Over a target**: the planchette steps aside and a frame stands around the target's edge, just outside its border (4 px out, inside the 16 px gap). Dwell progress fills the frame (a thick bone arc on a dark halo and a thin line), in quarter steps under reduced motion.
- **Why the label stays readable.** A first version drew the planchette over the target, and its body covered the word ("want" on the Board, the letter on Séance). The options were an outline-only body with a window as wide as the label, a smaller planchette off the label, or the ring around the target's edge. The window option fails on size: "different" at 24 px is about 105 px wide in a 128 px cell, so a window that frames it is as big as the cell. An offset planchette fails because the pointer is at the centre of the word, so any mark at the pointer is on the word. The frame uses space the label never occupies, reads the same on paper and on wood (dark halo with a bone arc), and costs nothing in layout. The cost is that the planchette is seen between targets, not on them; over a target the frame, and the dwell outline inside the border, show where the pointer is.
- **Demo page**: on the same tokens (colours, type). Its home link stays sans: the bar's home link is as wide as its text, and its width is in the exported demo layout.

One thing in this pass is code and not only CSS: the cursor is a new UI helper in the skeleton, of the same kind as `createDwellRing` (it listens to public events and decides nothing). The brief asks for a cursor drawn as a planchette that carries the dwell progress, which CSS alone cannot do. The other non-CSS changes are small: the hero markup, an `aside` for the no-camera line, the Message bar's placeholder element, and the copy for the labels.

## Tokens

All values are in `skeleton/assets/app-chrome.css` (`:root`). Colours are hex so the pages' colour tests can read them.

| Group | Token | Value |
| --- | --- | --- |
| Ink | `--pk-ink-950` / `900` / `800` / `700` | `#14100c` / `#1d1712` / `#2a2119` / `#3a2e22` |
| Bone (text on ink) | `--pk-bone`, `--pk-bone-muted`, `--pk-bone-dim` | `#f3ead6`, `#cbbd9f`, `#a89b82` |
| Edge on ink | `--pk-edge-dark` | `#9a8765` |
| Brass (the one accent) | `--pk-brass-300`, `--pk-brass-700`, `--pk-brass-halo` | `#e0b04f`, `#6b4a12`, brass at 45 % |
| Verdigris | `--pk-verdigris` | `#8fae7e` (the spirit's planchette rim) |
| Paper | `--pk-paper-0` / `100` / `300` | `#fbf6e9` / `#f4ecd8` / `#e6d9b8` |
| Ink on paper | `--pk-ink-text`, `--pk-paper-muted`, `--pk-focus-paper` | `#21180f`, `#5a4a37`, `#9c3a0a` |
| Shadows and veils | `--pk-shadow`, `--pk-veil`, `--pk-fog`, `--pk-candle` | ink at 45 % and 60 %, bone at 7 %, brass at 12 % |
| Type | `--pk-font-serif` | Georgia, Iowan Old Style, Palatino, Times (system fonts; headings, tile letters) |
| | `--pk-font-sans` | system-ui and the platform sans (targets and text) |
| | `--pk-font-mono` | the platform monospace |
| | `--pk-fs-sm` / `md` / `lg` / `xl` / `2xl` | 18 / 20 / 24 / 32 / 44 px |
| Spacing | `--pk-space-1` to `6` | 4, 8, 12, 16, 24, 32 px |
| Border | `--pk-border`, `--pk-border-thin` | 3 px, 2 px |
| Radius | `--pk-radius`, `--pk-radius-lg` | 8 px, 12 px |
| Shadow | `--pk-shadow-raised`, `--pk-shadow-inset` | `0 2px 0` in the shadow ink; an inset 4 px blur. Both are `none` under `prefers-contrast: more`. |

No web font is fetched; every font is a system font, and the Content-Security-Policy is unchanged. `prefers-contrast: more` raises the dark-edge colour and the dim text on ink and removes the shadows. The app has no high-contrast setting of its own, so none was kept or added.

## Contrast ratios, measured

Ratios use the WCAG relative luminance. The colour tests (`board-colours`, `ring-contrast`, `seance-colours`, `site-pages`, `pointer-cursor`) check each pair at the floor shown.

| Pair | Ratio | Floor |
| --- | --- | --- |
| Bone on ink-950 / 900 / 800 | 15.8 / 14.8 / 13.2 | 7 (primary text) |
| Bone-muted on ink-950 / 900 / 800 | 10.2 / 9.6 / 8.5 | 4.5 |
| Bone-dim on ink-800 | 5.8 | 4.5 |
| Brass-300 on ink-950 / 800 | 9.5 / 7.9 | 4.5 text, 3 focus |
| Edge-dark on ink-950 / 900 / 800 | 5.4 / 5.1 / 4.5 | 3 |
| Ink text on paper-100 / paper-0 | 14.8 / 16.2 | 7 |
| Paper-muted on paper-100 / paper-0 | 7.2 / 7.9 | 4.5 |
| Brass-700 (Board edges) on paper-100 / paper-0 | 6.8 / 7.5 | 3 |
| Focus-paper on paper-100 / paper-0 | 5.9 / 6.4 | 3 |
| Ink text on pressed paper-300 | 12.5 | 4.5 |
| Bone on ink-700 (moon and wood grain) | 11.0 | 7 |
| Cursor frame: bone arc on the ink-950 halo | 15.8 | 7 (test), 3 needed |
| Cursor frame: edge-dark line on the ink-950 halo | 5.4 | 3 |
| Cursor frame: the dark halo or the bone arc on every page background (13 tested) | at least 3 on each | 3 |

The dwell outline, the scan highlight and the tracking indicator keep their own fixed colours (white edge, near-black track, yellow arc; yellow tint), which are in TypeScript and unchanged. The Board's colour tests now also check the outline and the scan tint on every category fill.

## The Board's colour key

The Board's word colours are based on the **Modified Fitzgerald Key**, the colour convention many AAC boards use for parts of speech. They are a grouping aid: every key still carries its word, so colour is never the only cue. Core words are matched by target id in `board.css` (no script, no cell moves; only the fill and border colour change). Ink text on every fill is checked under the scan tint as well.

| Category | Colour (fill / edge) | Example words on the Board | Ink text on fill | Edge on fill | Edge on paper |
| --- | --- | --- | --- | --- | --- |
| Pronouns | yellow `#f6e08a` / `#6b5400` | I, he, she, it, you, that | 13.3 | 5.5 | 6.2 |
| Verbs | green `#cfe3b8` / `#2f5a1c` | go, want, like, help, make, finished | 12.8 | 5.9 | 6.9 |
| Descriptors and quantities | blue `#c6dcf0` / `#1f4e7c` | good, different, same, more, all, some | 12.4 | 6.1 | 7.3 |
| Places and directions | pink `#f0cdd8` / `#8a2c4c` | in, on, up, here | 12.0 | 5.7 | 7.0 |
| Questions | purple `#dccdf0` / `#55308a` | what, when, where, who, why | 11.7 | 6.5 | 8.2 |
| Negation and stop | red `#f3c4b8` / `#922c14` | not, stop | 11.2 | 5.2 | 6.9 |

All 36 core words are in exactly one category. The prediction strip and the action buttons keep the plain panel. The key follows the convention's usual groups; where a word is not clear-cut ("that", "finished", "stop") the choice is the one in this table. The Board is not a replacement for an AAC system assessed by a speech-language therapist.

## Proof that nothing moved

`scripts/check-design-unchanged.mjs` rebuilds the site, exports the demo, Board and Séance layouts again, and requires the committed JSON files to come out byte-identical. It then reruns the six presets at seed 1 and 2100 ms (task `{ eachTarget: 2 }`) on the Board's four layouts and Séance's six, and compares every accidental-per-100 figure with the tables in `docs/board-gate.md` and `docs/seance-gate.md`. It was run before each commit. Final tree:

```
layouts: demo (2), Board (4) and Séance (6) are byte-identical to the committed JSON
Board gate: all 6 presets equal the documented numbers
Séance gate: all 6 presets equal the documented numbers
OK: no layout moved, no gate number changed
```

The pass changed two things that look like layout and are not. The demo's header buttons are as wide as their text, so the home link kept its sans type (a serif home link widened it and the check failed). The demo's panel headings kept a 1.4 line height for the same reason (24 px of serif at 1.2 moved every target down). The cursor test also compares every target's rectangle before and after the cursor appears, on the landing page, the Board, Séance and the demo.

`skeleton/test/cursor-label.e2e.ts` checks the label rule. It puts the head pointer at the centre of "different" and "finished" (the two longest Board words, which the file also verifies) and of the Séance letters W and H, and holds it through a whole dwell, from arrival to just before the select. At five points it reads the label's text box from the DOM and samples it every 2 px against the drawn cursor geometry (`isPointInStroke` and `isPointInFill` on every visible cursor shape). No sample may be covered. A control puts the planchette over the label on purpose and requires the same check to find it. Run against the previous cursor, the check fails on all four cases.

## Accessibility

`scripts/design-axe.mjs` runs axe on the landing page, the Board, Séance (Start and playing views) at 390, 1100, 1280, 1366 and 1920 px, each in the default setting, with `prefers-contrast: more`, and with `prefers-reduced-motion: reduce`. Final tree:

```
axe: 60 runs, 0 with violations
```

Before this pass the same script found 15 violations at 390 and 1100 px (the no-camera line sat outside a landmark, and the Status message was a scrollable box nobody could focus). They are fixed: the line is an `aside`, and below 1200 px the message shows in full.

- **Dwell, scan and focus**: the dwell outline and the scan highlight are unchanged, so they are exactly as visible as before; the colour tests check them on every new background (the category fills, with and without the scan tint). The focus ring is 4 px on every page: brass `#e0b04f` on ink (7.9 to 9.5:1) and rust `#9c3a0a` on paper (5.9 to 6.4:1).
- **Reduced motion**: the candle is not drawn, the fog and glow are static, the cursor frame shows progress in quarter steps and has no pulse. With reduced motion requested, `document.getAnimations()` is empty on Séance.
- **Motion allowed**: the candle flickers over 5 s (opacity 0.85 to 1); no animation is faster than 3 s.

## Tests

- `npm test`: 836 skeleton, 769 dwell-sim-mcp, 403 Board and 281 Séance tests pass.
- `npm run test:e2e`: 375 passed, 2 skipped (the real-camera test, which needs a local face clip, listed under two projects).
- New tests: `skeleton/test/pointer-cursor.test.ts`, `skeleton/test/cursor.e2e.ts`, `skeleton/test/cursor-label.e2e.ts`, the category contrast tests in the Board's `board-colours` and `ring-contrast`, and the candle and board-panel tests in `seance-colours`.

## What we do not claim

This pass is a visual redesign. It does not change how selection works, it does not make the Board a medical device or an assessed AAC system, and it does not claim the input layer is new. The screenshots use synthetic head samples, not a camera.
