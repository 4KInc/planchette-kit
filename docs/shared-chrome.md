# Shared chrome and the site pages: design and trade-offs
28 Nov 2026. This is the design record for the live-site review. That review added a landing page at `/`, moved the skeleton demo to `/demo/`, added a static simulator page at `/simulator/`, and gave every page one header and footer from the skeleton.

**Update, 2 Dec 2026: the footer text is gone.** The two footer sentences ("Planchette Kit is not a medical device and not a replacement for an AAC system assessed by a speech-language therapist." and "Everything stays on this device. No camera picture is stored or sent.") were removed from every page, including the bottom of the Board's and Séance's side columns and Séance's "Séance is a practice game..." line. They are said in two places: the landing page's hero ("it is not a medical device", plus the privacy sentence under it) and the README. The Board's Status panel still shows the privacy sentence as its first-run hint, and the About screens of the Board and Séance still carry their own not-a-medical-device notice; neither is a footer. `mountAppChrome` no longer takes `notice` or `privacy`, draws no bar footer, and in the column layout fills the footer slot only with the page's name (Séance). The Board has no footer slot. Items below that describe the notice, the privacy line or the fixed footer are how it was on 28 Nov 2026. Nothing moved: the Board's side-column rows keep their heights (the 88 px row that held the notice is now empty and kept, so the fit formula and every exported layout stay as they were), and `scripts/check-design-unchanged.mjs` reports the demo, Board and Séance layouts byte-identical. `skeleton/test/privacy-once.e2e.ts` checks that no page has a footer, `#notice` or `#privacy`, that neither sentence is in any page's text except the landing page's privacy sentence (and, at most once, the Board's status line), and that the landing page says both.
## The rules every layout keeps
These come from the user's brief for this work and from `.kiro/steering/accessibility.md`:
- no scrolling at 1366×768 or at 1920×1080;
- text of at least 24 px on the Board and in Séance;
- dwell targets at least the Profile's target size (96 px) with 16 px gaps;
- a rest area with no targets in every view;
- the not-a-medical-device line always visible (from 2 Dec 2026: on the landing page and in the README, not in a footer);
- text contrast of at least 4.5:1.
The e2e tests check each rule: `skeleton/test/site.e2e.ts`, `apps/board/test/board-viewport.e2e.ts` and `apps/seance/test/seance-viewport.e2e.ts`.
## The component
`mountAppChrome` (`skeleton/src/ui/app-chrome.ts`, exported from `@planchette/skeleton/ui`) builds the same pieces on every page:
- the "Planchette Kit" home link, which is a real link and the dwell target `home`;
- the page's name;
- the camera button (the `camera-toggle` target), with the camera state in words: "Camera off" or "Camera on";
- the input mode control, a native `select` drawn without the browser's own look, with an SVG chevron;
- Settings, where the page has a Settings dialog;
- no notice or privacy line (removed on 2 Dec 2026, see the update above); in the column layout the footer slot holds the page's name, if it shows one.
`mountInputControls` writes "Start camera" or "Stop camera" into the button's `[data-pk-camera-action]` child and reports the state through `onCameraState`.
`skeleton/assets/app-chrome.css` holds the shared type scale, the spacing scale and the button tokens (border 3 px, radius 8 px). Each page keeps its own palette by setting `--pk-bg`, `--pk-surface`, `--pk-text`, `--pk-muted`, `--pk-edge` and `--pk-focus`. The dwell ring was already shared (`createDwellRing`).
The component has two layouts:
- **bar**: the landing page, `/demo/` and `/simulator/`. A full-width header (until 2 Dec 2026 also a footer fixed to the bottom of the viewport).
- **column**: the Board and Séance. The pieces go into three slots at the top and bottom of the side column: `data-pk-slot="targets"`, `controls` and `footer`.
## Trade-offs
1. **The Board and Séance carry the chrome in their side column, not across the page (user decision, option A).** At 1366×768 the Board's left column already uses all 768 px: padding, the 80 px Message bar, and 6 rows of 96 px with their gaps. Séance's left column is the same height. A full-width header and footer would push the cells below 96 px or make the page scroll.
2. **Board: the Camera row became the chrome row.** It holds the home link, the camera button and Phrases, three equal targets. The rest area moved into the Status panel's box: a dotted box with no targets, the full column width and 136 px high, labelled "Rest area", that also shows the tracking indicator and the hint line. The side column's fixed rows are now 48 (controls) + 136 (rest area and status) + 88 (notice) = 272 px, the same 272 px as before. So the fit formula in `viewport-fit.ts` and every grid cell size are unchanged. At 1920×1080 the cells scale to 139 px but the rest area stays 136 px high. That is still above the Profile's 96 px, which is what Board Req 14 AC 8 asks.
3. **Board: two things you asked for do not fit at 24 px.** The Board's name stays the visually hidden `h1`. The privacy line is not a separate footer line: it stays the Status panel's hint text when there is nothing else to say. The notice alone needs 3 lines (88 px) at 24 px in the 478 px column.
4. **Board: the rest-area label is underlined, not bold.** `board.css` keeps every weight normal (`board-colours.test.ts`).
5. **Séance: the rest area moved into the Suggest row's third cell, which was an empty spacer.** The chrome row holds the home link, the camera button and Sound. The footer row is 208 px and holds the name "Séance", the notice (4 lines) and the privacy line, all at 24 px. Séance's side column has fixed rows of 48 + 112 + 208 = 368 px. `seanceCellSize` now also checks that column (`seance-scale.ts`). At 1366×768 and above the left column still decides the size, so the cell sizes are unchanged.
6. **The camera state is in words in both layouts, never colour alone.** In the column layout it is the camera button's first line ("Camera off" above "Start camera"). In the bar it is a box beside the button: dashed when off, solid and bold when on. The icon changes shape in both: an open lens with a slash for off, a filled lens for on.
7. **The bar header is 112 px high, so not slim.** Its home link and camera button are dwell targets, so they are at least the Profile's target size. The rest of the header is compact. The simulator page has no Planchette and no dwell targets, so its header is compact (a 48 px home link).
8. **The bar footer is fixed and uses 16 px text.** It is on the landing, demo and simulator pages only. The 24 px rule is for the Board and Séance, and they use the column footer at 24 px.
9. **The landing page has a Cancel target and no Undo.** A selection there opens another page, so there is nothing on the landing page to undo. The way back is the home link on every page. The landing page uses the apps' 2100 ms dwell time and saves nothing.
10. **The home link in mouse mode navigates twice to the same address:** once from the link's own click and once from the `select`. This is harmless, and it keeps the link working with no script.
11. **Board About.** At 1366×768, focusing Back (the last control) scrolled the dialog and clipped the "Settings" heading. Back now sits beside Close in the action row. The About button is hidden on the About screen. The screen opens at its top (`focus({ preventScroll: true })`, `scrollTop = 0`). Back is now in the dialog's action row, not inside `#about`.
12. **Board Phrases: empty phrase slots draw nothing but keep their cells** (`visibility: hidden`), so no phrase moves when the list changes.
13. **Demo:**
    - The spirit cells are 4/3 of the target size wide, with 20 px bold labels, so "Pumpkin" and "Cauldron" fit.
    - From 1280 px the three panels sit side by side.
    - "Profile (JSON)" and Export / Import are behind a closed "Advanced" disclosure. The text box is 4 rows, so the page still fits when the disclosure is open.
    - The emoji were replaced by inline SVG icons drawn with the same stroke as the chrome's icons (`skeleton/demo/icons.ts`).
14. **The simulator page:**
    - It is static.
    - Its numbers are copied from `docs/board-gate.md` and `docs/seance-gate.md`, and `skeleton/test/site-pages.test.ts` fails if they drift.
    - It uses three columns, 16 px text and 15 px tables, so it fits 1366×768.
    - "What the numbers are not" is a collapsed disclosure.
15. **The gate margin is smaller.** After the side column moved, the Board's worst `reads-while-pointing` seed is 9.2 per 100 (spell-1920, seed 10), up from 8.3. That is still at or below 10 (`docs/board-gate.md`, "Rerun after the shared chrome"). Séance's worst is 5.2 (`docs/seance-gate.md`).
16. **The power's reproduction tests use the old Board layout.** `power-scripts.test.ts` reproduces the first tables in `docs/board-gate.md` from the core-1366 layout as it was on 27 Nov 2026 (`tools/dwell-sim-mcp/test/fixtures/board-layout-core-1366x768-before-chrome.json`). A new test checks the rerun on the current layout.
