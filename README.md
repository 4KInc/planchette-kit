# Planchette Kit
Live: LIVE_URL TODO(owner)


Hands-free input for web apps: head pointing with dwell, a face-gesture switch, single-switch
scanning and a mouse fallback, from one input layer (`skeleton/`). Everything runs on the
device: no camera frame, landmark or profile leaves the browser.

Not a medical device, and not a replacement for an AAC system assessed by a speech-language
therapist.

## Run it

```
npm install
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
Séance opens on a Start view where you choose a Round type and the choice is remembered. **Spell**: point at the
letter the spirit marks, while a planchette (an original drawing) glides to it. **Follow**: the planchette is the
target; it moves from letter to letter at a slow, medium or fast speed, you keep the pointer on it, and it waits
for you at each letter. Follow needs a pointer (head or mouse); under reduced motion the planchette jumps instead of
gliding. The simulator models still targets only. Séance's Follow rounds have a moving target and are outside its gate;
the Spell rounds, the Start view and the Summary are inside it ([`docs/seance-gate.md`](docs/seance-gate.md)).
Every page shares one header and footer from the skeleton (`mountAppChrome` in `skeleton/src/ui/app-chrome.ts`,
styles in `skeleton/assets/app-chrome.css`): the "Planchette Kit" home link, the page name, the camera state in
words, the input mode and the camera button, and the not-a-medical-device line. On the Board and Séance it sits at
the top of the side column instead of across the page; [`docs/shared-chrome.md`](docs/shared-chrome.md) says why.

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
`simulate` and `compare`, in the power's details. Checked in Kiro IDE on 28 Nov 2026: imported from the
folder, the server shows Connected (3 tools), so Kiro expands `${PLUGIN_ROOT}` in `mcp.json` as the Agent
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
