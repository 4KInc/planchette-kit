# Ghost-Tested: Planchette Kit
Live: https://planchette-kit-lwmxdereeq-uc.a.run.app
Video: https://youtu.be/JeTDtQbhZCs

<p>
  <img src="docs/screenshots/board.png" width="420" alt="The communication board: a message bar reading 'I want help', a fixed grid of colour-coded core words, and buttons for Speak, Backspace, Clear, Undo, Spell, Cancel and Phrases.">
  <img src="docs/screenshots/seance.png" width="420" alt="Séance: a dark board with the letters A to Z, YES, NO and GOODBYE, and the letter F marked with a heart as the target.">
</p>



Hands-free input for web apps: head pointing with dwell, a face-gesture switch, single-switch
scanning and a mouse fallback, from one input layer (`skeleton/`). Everything runs on the
device: no camera frame, landmark or profile leaves the browser.

Not a medical device, and not a replacement for an AAC system assessed by a speech-language
therapist.

## Try it without a camera
1. Open [`/board/`](board/index.html) (run `npm run dev`, or use the Live link above).
2. Choose **Mouse** and click words, or choose **Switch scanning** and press Space to select the highlighted word.
3. [`/seance/`](seance/index.html) and [`/demo/`](demo/index.html) work the same way.

## One skeleton, two apps

```mermaid
flowchart LR
  subgraph skeleton["skeleton/"]
    modes["input modes: head pointer, face-gesture switch,<br/>switch scanning, mouse"]
    engines["dwell and scanning engines"]
    profile["calibration profile"]
    chrome["shared chrome: header, input controls"]
  end
  skeleton --> board["apps/board<br/>communication board"]
  skeleton --> seance["apps/seance<br/>Séance practice game"]
  skeleton --> minimal["skeleton/examples/minimal.ts"]
  sim["tools/dwell-sim-mcp<br/>dwell simulator"] -. reads the layouts .-> board
  sim -. reads the layouts .-> seance
  power["power-planchette<br/>Kiro power"] -. bundles .-> sim
```

The two apps are `apps/board/` and `apps/seance/`. The root folders `board/`, `seance/`, `demo/` and `simulator/` hold only the Vite HTML entry points for those pages.

`skeleton/` is the template. It holds everything that does not depend on what the app is for.
Line counts are from `git ls-files | xargs wc -l`, without tests:

| Part | Files | Lines | What it does |
| --- | ---: | ---: | --- |
| `skeleton/src/engine/` | 11 | 2,454 | Dwell, scanning, gesture, smoothing, head-pointer and calibration state machines. Deterministic: time is passed in. |
| `skeleton/src/adapters/` | 7 | 707 | Camera (MediaPipe Face Landmarker), keyboard and mouse switch, gamepad: device events to timestamped samples. |
| `skeleton/src/ui/` | 10 | 1,358 | Dwell ring, scan highlight, tracking indicator and camera-failure message, input controls, shared header, viewport fit. |
| `skeleton/src/` (top level) | 5 | 925 | `createPlanchette` (`planchette.ts`), the public API (`index.ts`), types, messages and pointer helpers. |
| `skeleton/assets/app-chrome.css` | 1 | 173 | Shared type scale, spacing and button style. |

Each app imports the skeleton only through its two public entries (`@planchette/skeleton` and
`@planchette/skeleton/ui`) and adds its own screens:

| App | Imports from the skeleton | App-specific lines |
| --- | --- | ---: |
| `apps/board/`, communication board | `createPlanchette`, `mountInputControls`, `mountAppChrome`, `createDwellRing`, `createScanHighlight`, `createSettingsGate`, `elementRect`, `roleOptionsOf`, `PAGE_FIT`, `fitCellSize`, `renderedCellSize`, and the `Planchette`, `Profile`, `Rect` and `ImportResult` types | 3,039 (`src/` 2,533, `board.css` 312, `board/index.html` 90, `scripts/` 104; the word-list data in `data/` is not counted) |
| `apps/seance/`, Séance | `createPlanchette`, `mountInputControls`, `mountAppChrome`, `createDwellRing`, `createScanHighlight`, `createSettingsGate`, `createTargetRegistry`, `PAGE_FIT`, `renderedCellSize`, and the `Planchette`, `Profile`, `Rect` and `InputMode` types | 2,890 (`src/` 2,380, `seance.css` 367, `seance/index.html` 143) |

The two apps have little in common beyond the skeleton: one is a calm communication board with a fixed core
grid, spelling, quick phrases and speech, and the other is head-pointer practice with still and moving targets, with a gliding
planchette. Séance is practice for a person learning the input. It is not a party game.

### Install from npm

Both parts are published to npm (0.1.0, MIT):

```sh
npm install @blockintelai/planchette-kit   # the input layer (this repo's skeleton/)
npx -y @blockintelai/dwell-sim-mcp         # the dwell simulator as a stdio MCP server
```

Inside this repository the kit is named `@planchette/skeleton`, as in the example below. From npm, import
`@blockintelai/planchette-kit` instead. See [skeleton/README.md](skeleton/README.md) for the head-tracking files
your app must serve.

### Make your own app hands-free in 15 lines

[`skeleton/examples/minimal.ts`](skeleton/examples/minimal.ts) (15 lines of code by the count in
`skeleton/test/example.test.ts`, which also type-checks it against the built package and fails if the file
grows past 25 lines):

```ts
// Head pointing and dwell on a plain web page. The page has two buttons, #yes and #no,
// and an element #said. Look at a button and hold still to select it.
import { createPlanchette } from '@planchette/skeleton';

const screen = () => ({ width: window.innerWidth, height: window.innerHeight });
const planchette = createPlanchette({ screen: screen(), profile: { mode: 'head + dwell' } });
for (const id of ['yes', 'no']) {
  const { x, y, width, height } = document.getElementById(id)!.getBoundingClientRect();
  planchette.registerTarget(id, { x, y, width, height });
}
planchette.addEventListener('select', (event) => {
  document.getElementById('said')!.textContent = event.detail.targetId;
});
window.addEventListener('resize', () => planchette.setScreen(screen()));
void planchette.startCamera();
```

## Why 2100 ms: what the simulator found

The dwell simulator (`tools/dwell-sim-mcp`) drives the skeleton's real dwell engine with six simulated users on the Board's four layouts. The gate: the `reads-while-pointing` user makes at most 10 accidental selections per 100 intended, on every layout, for the worst of seeds 1 to 10.
At the old default of 1400 ms, `reads-while-pointing` made 52.1 / 50.6 / 58.6 / 57.6 accidental selections per 100 intended (core-1920, core-1366, spell-1920, spell-1366), so it failed on all four.
2000 ms failed on its worst seed (12.7 on spell-1920). 2100 ms is the smallest tested value that passes: worst seed 9.2 per 100 (spell-1920, seed 10) after the shared chrome moved the side column.
Séance passes the same gate at 2100 ms on its six still-target layouts (worst 8, start-1920x1080, seed 7).
The simulated users are models built from published group averages, not real people.
Sources: [`docs/board-gate.md`](docs/board-gate.md), [`docs/seance-gate.md`](docs/seance-gate.md), and the [`/simulator/`](simulator/index.html) page.

## What has and hasn't been tested

There has been no testing with real users, with or without motor impairments.

| Tested | Evidence |
| --- | --- |
| Unit and property tests (Vitest, fast-check) | `npm test` on 1 Dec 2026: skeleton 824 tests in 49 files (14 property-test files), dwell-sim-mcp 769 in 93 (27), board 389 in 39 (10), seance 278 in 39 (14) |
| Simulator gates, with simulated users only | Board, four layouts ([`docs/board-gate.md`](docs/board-gate.md)); Séance Spell rounds, Start view and Summary, six layouts ([`docs/seance-gate.md`](docs/seance-gate.md)) |
| axe, keyboard and switch-scanning e2e in Chromium (Playwright), on the dev server and the production build | `npm run test:e2e` on 1 Dec 2026: 366 passed, 2 skipped (the real-camera test, which needs a face clip that is kept out of git) |
| Camera refused: the failure message, then mouse click and Space scanning on the Board and Séance | `apps/board/test/board-no-camera.e2e.ts`, `apps/seance/test/seance-no-camera.e2e.ts` |
| Smoke tests under the production CSP (nginx image, Chromium's built-in fake camera) | `deploy/smoke/`: 7 of 7 passed against the local image on 30 Nov 2026 |
| The power installed in Kiro IDE | Imported from the folder on 28 Nov 2026, and from the repository URL on 1 Dec 2026 (commit cb63529); both times the simulator server showed Connected with 3 tools ([journal](docs/kiro-journal.md)) |

| Not tested, or known limits | Notes |
| --- | --- |
| Real users with motor impairments | None yet. |
| Face-gesture switch reliability across lighting, faces and cameras | Only synthetic landmark streams and Chromium's fake camera. |
| Head tracking on a real face in automated tests | Input-core task 14.9 is not done: it needs an owner-recorded clip, kept out of git. |
| Long-session fatigue | Not modelled and not tested. |
| Séance Follow rounds | Moving targets are outside the simulator gate, which models still targets only. |
| The `small-range` simulated user | Under the gate but not investigated: Board 5.7 to 6.6 per 100 at seed 1 after the shared chrome; Séance worst 9.2 over seeds 1 to 10 (before the Start view was added). |
| Pass-over accidents on Séance | On Séance's play layouts most accidental selections come from passing over a letter, not reading pauses (147 vs 40 on play-1366, seeds 1-10, 2100 ms); all within the gate; dwell length alone does not address pass-overs. Source: journal, 1 Dec 2026 (Séance O2). |
| Narrow windows scroll sideways (WCAG 1.4.10 Reflow, which asks for no sideways scrolling at 320 CSS px, is not met) | Measured on 30 Nov 2026: the Board scrolls sideways at 1195 px wide and below, Séance at 1110 px, the demo at 951 px, the simulator page at 816 px, the landing page did at 760 px (fixed on 1 Dec 2026: the landing header wraps and the page is one column at 780 px and below, so it no longer scrolls sideways down to 320 px). At 700 px and below one no-camera line stays in view at the top of the Board and Séance; at wider widths the Board has no free place for it, so the advice is on the landing page and in the camera-failure message. |
| The Status panel's first-run hint overflows its box on narrow windows | Known before this pass: the box scrolls (and axe flags it as a scrollable region) on the Board at 1070 px wide and below and on Séance at 1050 px and below. Fixing it would need text under the Board's 24 px minimum or a bigger box, which moves targets. |

Expert review: none yet. No clinician, speech-language therapist or AAC specialist has reviewed the kit, the Board or Séance.

## Who it is for

People who cannot use their hands or speak reliably, for example people living with ALS, cerebral palsy, spinal cord injury or after a stroke, and the carers and therapists who set things up for them. Also web developers who want to make their own app usable hands-free: the toolkit is aimed at them.

## What it is not

- Not a medical device.
- Not a replacement for an AAC system assessed by a speech-language therapist. It has not been clinically validated or tried with real users.
- The input layer is not new. Google's Project Gameface, Camera Mouse and the head tracking built into operating systems already turn head movement into a cursor for one person's computer. What is new here is aimed at the app developer: the dwell simulator that tests a layout against simulated users before anyone uses it, and the Kiro power that brings the simulator and the accessibility rules into Kiro.

## Prior art
Head trackers that drive a cursor already exist: Google's Project Gameface, Camera Mouse and the head tracking built into operating systems. InteractionKit (Kiroween 2025) was a webcam-gesture template. This kit adds three things for app developers. First, dwell selection, single-switch scanning and a face-gesture switch, which are the input methods assistive technology uses. Second, the simulator that measures accidental selections before anyone uses a layout. Third, the Kiro power that brings the simulator and the accessibility rules into Kiro.

## Run it

Needs **Node.js 22 (22.12 or later) or Node.js 24**; Node 23 and 25 are not supported: `vitest` 5.1.1 requires `^22.12.0 || ^24.0.0 || >=26.0.0`
and `@axe-core/playwright` 4.14.0 requires `>=22.12.0` (from `package-lock.json`). Checked on Node 24.6.0 and npm 11.5.1.
The Kiro power on its own needs only Node 20 or later. `npm run test:e2e` needs Chromium for Playwright
(`npx playwright install chromium`) and ffmpeg only if you keep a face clip in `test-media/`.

```
npm ci
npm run dev     # the landing page at /, with links to the four pages below
npm test        # unit and property tests
npm run build   # production build in dist/
```
## Pages
| Path | Page |
| --- | --- |
| [`/`](index.html) | Landing page: the four pages below, as dwell targets with a rest area |
| [`/board/`](board/index.html) | App A, the communication board ([`apps/board/`](apps/board/)) |
| [`/seance/`](seance/index.html) | App B, Séance, a head-pointer practice game ([`apps/seance/`](apps/seance/)) |
| [`/demo/`](demo/index.html) | The skeleton demo: summon a spirit ([`skeleton/demo/`](skeleton/demo/)) |
| [`/simulator/`](simulator/index.html) | How the 2100 ms default dwell time was chosen ([`docs/board-gate.md`](docs/board-gate.md), [`docs/seance-gate.md`](docs/seance-gate.md)) |
`?rec=1` shows timing for screen recordings: add it to the Board or Séance address (for example `/board/?rec=1`) for a small panel with the time since the first selection, the number of selections, the number of Undo and Delete actions, and the input mode. It is off by default, is not a target, is skipped by scanning, and stores and sends nothing (`skeleton/src/ui/recording-panel.ts`).

Séance opens on a Start view where you choose a Round type and the choice is remembered. **Spell**: point at the
letter the spirit marks, while a planchette (an original drawing) glides to it. **Follow**: the planchette is the
target; it moves from letter to letter at a slow, medium or fast speed, you keep the pointer on it, and it waits
for you at each letter. Follow needs a pointer (head or mouse); under reduced motion the planchette jumps instead of
gliding. The simulator models still targets only. Séance's Follow rounds have a moving target and are outside its gate;
the Spell rounds, the Start view and the Summary are inside it ([`docs/seance-gate.md`](docs/seance-gate.md)).
Every page shares one header from the skeleton (`mountAppChrome` in `skeleton/src/ui/app-chrome.ts`,
styles in `skeleton/assets/app-chrome.css`): the "Planchette Kit" home link, the page name, the camera state in
words, and the input mode and the camera button. It has no footer text: the not-a-medical-device and privacy
sentences are on the landing page and in this README. On the Board and Séance it sits at the top of the side column
instead of across the page; [`docs/shared-chrome.md`](docs/shared-chrome.md) says why.

## How it was built with Kiro

- **The simulator rejected our default.** At the 1400 ms default, the simulated user who reads while pointing made 52.1 / 50.6 / 58.6 / 57.6 accidental selections per 100 intended on the Board's four layouts. The gate allows 10. The multi-seed rule we set (the worst of seeds 1 to 10 must be at most 10 on every layout) chose 2100 ms, the smallest tested value that passes. Evidence: [`docs/board-gate.md`](docs/board-gate.md), commit `0637a54`.
- **A spec review added a requirement before any code.** Reviewing the input-core spec and steering files on 19 Nov 2026 found no camera-failure handling. The review added the rule that every mode except head pointing works without a camera. Evidence: `docs/kiro-journal.md` (19 Nov 2026, "Steering review"), commit `2de31ac`.
- **A property test found a bug.** The fast-check property P10 found that the gesture-freeze position was not clamped when the screen shrank (counterexample: a 1 x 2 screen shrinking to 1 x 1 during a brow-raise freeze). It is fixed and pinned as an example test. Evidence: `docs/kiro-journal.md` (20 Nov 2026, Task 7), commit `2335e35`.
- **A steering rule keeps the engines testable.** Engines never read `Date.now()`, `performance.now()`, the DOM or the camera; time is passed in. This is what lets the property tests and the simulator drive the real engines. Evidence: `.kiro/steering/tech.md`, `skeleton/src/engine/`.
- **The power installs and connects.** `power-planchette/` was installed in Kiro IDE from the folder (28 Nov 2026) and from the repository URL (1 Dec 2026). Both times the server showed Connected with 3 tools. Evidence: the "Kiro power" section below, `power-planchette/plugin.json`.

- **A read-only custom agent.** `.kiro/agents/layout-checker.md` may read files and call only the dwell-sim tools (`list_users`, `simulate`, `compare`), with no write or shell tool. Kiro CLI did not load the `.md` agent when tried, so a JSON copy (`.kiro/agents/layout-checker.json`) loads the same instructions. Evidence: [`.kiro/agents/`](.kiro/agents/), [`docs/kiro-cli-run.md`](docs/kiro-cli-run.md).
- **Headless Kiro CLI runs, one layout each.** The first run (all 12 layouts in one request, 3 Dec 2026) stopped INCOMPLETE after 2 of 120 seed runs. `npm run kiro:check-layouts` now runs the agent once per layout (`scripts/kiro-check-layouts.sh`). All 12 runs exited 0 and gave LAYOUT PASS, worst 9.2 (board-layout-spell-1920x1080, seed 10), in 1056 s with kiro-cli 3.8.2; no credit figure was shown. All 100 seed values of the 10 Board and Séance layouts equal `docs/board-gate.md` and `docs/seance-gate.md`. The two demo layouts have no committed values. Evidence: [`docs/kiro-cli-run.md`](docs/kiro-cli-run.md), [`docs/kiro-cli-runs/`](docs/kiro-cli-runs/).
- **A Kiro Crew app.** `crew/planchette-gate/` (Kiro Crew 0.14.1) has one read-only agent, `gate-watcher`, one skill, `gate`, the bundled dwell-sim server, and a nightly job that ships switched off and was never run. Installed and triggered by hand on 4 Dec 2026: board-layout-spell-1920x1080 gave `LAYOUT PASS ... worst 9.2 (seed 10)` and seance-layout-start-1920x1080 gave `LAYOUT PASS ... worst 8 (seed 7)`, both equal to the committed gate documents. Two earlier runs of the Séance layout stopped with exit 3 because the agent could not find its skill; the log records them. Evidence: [`crew/planchette-gate/`](crew/planchette-gate/), [`run-log.md`](crew/planchette-gate/run-log.md). Also published as a standalone repo: <https://github.com/4KInc/planchette-gate>.
More evidence, and answers to the Kiroween write-up questions: [`docs/kiro-usage.md`](docs/kiro-usage.md).

## Kiro power
`power-planchette/` is a Kiro power (Agent Plugins format: `plugin.json`, `mcp.json`, `skills/`) for
developers who are building a hands-free web app. After you install it you can:
- ask Kiro to check your layout for accidental dwell selections (`check-dwell-layout`): it exports your
  target rectangles, runs the dwell simulator over six simulated users and seeds 1 to 10, applies the gate
  used for this repository's own apps (at most 10 accidental selections per 100 intended, worst seed) and
  picks the dwell time by the multi-seed rule;
- compare two dwell times (`compare-dwell-settings`): accidents saved against time added to each selection;
- build on the skeleton correctly (`build-on-the-skeleton`), with the accessibility rules copied in.

The simulated users are models built from published group averages, not real people. The power is not a
medical device.

**Needs Node.js 20 or later on your PATH.** The simulator ships inside the power as one file
(`power-planchette/dwell-sim-mcp.mjs`), so there is nothing to build or install.

Install, either way (Kiro IDE, Powers panel, Add Custom Power):
1. **From a folder.** Clone this repository, choose "Import power from a folder", select the
   `power-planchette` folder, and click Install.
2. **From the repository URL.** Choose "Import power from a repository URL" (named "Import power from GitHub"
   before Kiro IDE 1.4.236) and enter
   `https://github.com/4KInc/planchette-kit/tree/main/power-planchette`, then click Install.

Kiro runs the simulator as `power-planchette-dwell-sim` and shows its three tools, `list_users`,
`simulate` and `compare`, in the power's details. Checked in Kiro IDE: imported from the folder (28 Nov 2026)
and from the repository URL (1 Dec 2026), the server shows Connected (3 tools), so Kiro expands `${PLUGIN_ROOT}` in `mcp.json` as the Agent
Plugins specification says (the Kiro docs do not describe it). A plain "check my layout for accidental
selections" prompt loads `check-dwell-layout`.
**Fallback, only if your Kiro version does not expand it.** If the server shows "Connection closed" or a
message naming `${PLUGIN_ROOT}`, replace the server's `args` in `power-planchette/mcp.json` with
`["./dwell-sim-mcp.mjs"]` and add `"cwd": "${PLUGIN_ROOT}"`, then reinstall.
The tests start the server both ways.

**Rebuilding the simulator file.** `power-planchette/dwell-sim-mcp.mjs` is generated from
`tools/dwell-sim-mcp/src` and `skeleton/src` and is committed. After you change either, run
`npm run bundle:power` or the manual Kiro hook "Rebuild power bundle", and commit the file. `npm test`
fails while the file is out of date. The licences of what it contains are in `THIRD_PARTY.md`.

## Head tracking download

Head pointing uses MediaPipe Face Landmarker, served from this site, never from a CDN. The
files are downloaded only when the camera is first started, then cached by the browser:

| File | Size |
|---|---|
| MediaPipe library (`@mediapipe/tasks-vision` 0.10.35, JavaScript) | 137 KB |
| WASM loader and binary, one pair: SIMD (most browsers) or nosimd (older ones) | 11.5 MB or 10.8 MB |
| Face model `face_landmarker.task` | 3.76 MB |
| **Total** | **about 15.4 MB** (about 7 MB if the server compresses the WASM) |

Scanning, the keyboard switch, gamepad switch and mouse need none of these files.

The build copies the files into `dist/mediapipe/` (`skeleton/scripts/mediapipe-assets.ts`).
An app using the skeleton elsewhere serves the same files and passes their folder as
`createPlanchette({ assetsUrl })`; see `THIRD_PARTY.md` for their sources and licences.
## Deploy
The site is static, so it runs on Cloud Run as an nginx container (`deploy/Dockerfile`,
`deploy/nginx.conf`) that serves the built `dist/`. No server code, no GCP project ID or account in
the repo: the project is passed when you deploy.
```
PROJECT=your-gcp-project ./scripts/deploy-cloud-run.sh                       # region us-central1
PROJECT=your-gcp-project REGION=europe-west1 ./scripts/deploy-cloud-run.sh
```
The script stops if `PROJECT` is unset, runs `npm run build`, runs `gcloud run deploy planchette-kit`
(`--allow-unauthenticated --port 8080 --min-instances 0 --max-instances 2 --memory 256Mi`) and prints the
service URL. You need `gcloud` signed in, with the Cloud Run, Cloud Build and Artifact Registry APIs
enabled in that project. `gcloud run deploy --source` expects a file named `Dockerfile` at the top of
the folder it uploads, so the script stages a temporary folder with `deploy/Dockerfile` at the top,
`deploy/nginx.conf` and `dist/`, and uploads that. `.gcloudignore` allows the same three paths and
nothing else (no `submission/`, `node_modules/`, `.kiro/` or `.git/`).

The server sends `Content-Security-Policy` (own origin only, plus `'wasm-unsafe-eval'` for MediaPipe's
WebAssembly; no `blob:`), `Permissions-Policy: camera=(self), microphone=(), geolocation=()`,
`X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. Files under `/assets/` are cached for a
year, HTML is `no-cache`, and `/mediapipe/` is cached for a day.

Try the image on this machine (needs Docker), then run the smoke tests against it:
```
npm run build
docker build -f deploy/Dockerfile -t planchette-kit-local .
docker run --rm -p 8080:8080 planchette-kit-local
npx playwright test -c deploy/smoke/playwright.config.ts     # SMOKE_URL=https://... tests a deployed service
```
The smoke tests check that `/`, `/demo/`, `/board/`, `/seance/` and `/simulator/` load with no console error or CSP violation and
without starting the camera, and that "Start camera" loads the MediaPipe files under the CSP (using
Chromium's built-in fake camera, never a real one).
