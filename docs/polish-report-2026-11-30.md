# Polish report, 30 Nov to 1 Dec 2026

Spec: [`.kiro/specs/polish-2026-11/`](../.kiro/specs/polish-2026-11/). Nothing was pushed or deployed. No engine
behaviour, the 2100 ms default, gate rules, simulator models or published gate numbers changed. The ten exported
layouts were re-exported byte-identical, and both gates were rerun (seeds 1 to 10, 2100 ms) with the same figures
as [`docs/board-gate.md`](board-gate.md) (worst 9.2) and [`docs/seance-gate.md`](seance-gate.md) (worst 8). There has
been no testing with real users.

## Tasks

| Task | What changed | Commits | TODO(owner) |
| --- | --- | --- | --- |
| Spec | `requirements.md` and `tasks.md` for this pass | `7b04ad7` | |
| 1. Deployment readiness | Dry-run test of `scripts/deploy-cloud-run.sh` with stub `npm` and `gcloud`: it stops without `PROJECT` and without `dist/index.html`, and stages exactly `Dockerfile`, `deploy/nginx.conf` and `dist/`, as `.gcloudignore` allows. Docker image built and run locally; `deploy/smoke` passed 7 of 7. README line 2 `Live: LIVE_URL TODO(owner)`. `npm run check:submission` (not in `npm test`). Input-core 18.1 to 18.3 marked superseded by Cloud Run | `499db9b` | Deploy and fill in the live URL (input-core 18.4) |
| 2. Judges without a webcam | A one-sentence no-camera line at 700 px and below on the landing page, the Board and Séance; the landing page's first-run hint has the no-camera sentence at all widths. The Board and Séance hints were briefly lengthened, then restored, because the longer text overflowed from 1071 to 1230 px. The Board has no free place for the line at wider widths (largest empty band 16 px at 1280 and 1366 px). Camera-refused e2e: a Board quick phrase by mouse click, a Séance Spell round by mouse click, a Space scanning selection on each, and axe. axe e2e at 1100, 1180 and 1280 px. Input-core 14.9: test, `camera-real` project and `pretest:e2e` in place; not done (needs an owner-recorded clip kept out of git). `test-media/` gitignored; `tech.md` updated | `51f1169`, `ade942c`, `c08a9ac` | Record a clip locally and run 14.9, if wanted |
| 3. Present it as a skeleton | README "One skeleton, two apps": Mermaid diagram, line counts, imports per app, `minimal.ts` inline. `skeleton/test/example.test.ts` fails if the file grows past 25 lines or the README copy differs | `27c2965` | |
| 4. Evidence and limits | README "Why 2100 ms: what the simulator found", "What has and hasn't been tested", "Who it is for", "What it is not". `check:submission` requires the four sections. The gate numbers matched the owner's (52.1 / 50.6 / 58.6 / 57.6 at 1400 ms) | `c8b8b59`; `4be339a` (15 s timeout on the P6 list scan property, timeout only) | Expert review line |
| 5. `?rec=1` panel | `skeleton/src/ui/recording-panel.ts` on the Board and Séance: time since the first selection, selections, Undo or Delete, input mode. Not a target, nothing focusable, pointer ignored, counts in a polite live region, stores and sends nothing. Placed in the tallest empty band of the side column, else over the rest area. Unit, property and e2e tests. Power bundle regenerated (6 lines of new message text) | `3c26d7b` | |
| 6. Kiro write-up | [`docs/kiro-usage.md`](kiro-usage.md), linked from the README | `65ec671` | Verify the power install from the repository URL |
| 7. Tidy the specs | Séance O5 `compare` run done (journal). Every other unticked task marked in place with its reason. Power 7 ticked: commit `f0c8f94` is in `origin/main`. Séance O2 not done: no failure to pin, but pass-over outnumbers reading-pause on the playing layouts (journal) | `5fc8b90` | Decide whether pass-over on Séance's letter board needs work; tick power 8 if the hand-off happened |
| 8. Drafts | `docs/devpost-draft.md` (kept local, not in the repo) (699 words by `wc -w`), `docs/blog-outline.md` (kept local, not in the repo), `docs/video-shot-list.md` (kept local, not in the repo) (2:50; Board and Séance at a 1920 x 1080 CSS viewport, Chrome zoom 90% on the owner's Mac) | `da15d61` | Live URL and video link in the Devpost draft |
| 9. Fresh clone and report | Fresh clone checked (below); README "Run it" states the Node version; this report and the journal line | the commit that adds this report | |

## Final test totals (1 Dec 2026, Node 24.6.0, npm 11.5.1)

`npm test`:

| Workspace | Test files | Tests |
| --- | ---: | ---: |
| skeleton | 49 | 824 |
| tools/dwell-sim-mcp | 93 | 769 |
| apps/board | 39 | 389 |
| apps/seance | 39 | 278 |
| **Total** | **220** | **2,260** |

`npm run test:e2e`: 366 passed, 2 skipped (input-core 14.9's `camera-real.e2e.ts`, in the `chromium` and
`camera-real` projects, which skips with no face clip), 0 failed.

## Fresh clone

A clean `git clone` of `da15d61` into a temporary folder, on Node 24.6.0 and npm 11.5.1:

| Step | Time | Result |
| --- | ---: | --- |
| `npm ci` | 2 s (warm npm cache; a cold machine takes longer) | 235 packages; `npm audit`: 1 critical (below) |
| `npm test` | 30 s | 824 / 769 / 389 / 278, all passed |
| `npm run build` | 1 s | built |
| `npx playwright install chromium` | 1 s (already cached) | ok |
| `npm run test:e2e` | 608 s | 366 passed, 2 skipped |

- **Node version.** The root needs Node 22 (22.12 or later) or Node 24. `vitest` 5.1.1 requires
  `^22.12.0 || ^24.0.0 || >=26.0.0` and `@axe-core/playwright` 4.14.0 requires `>=22.12.0` (from
  `package-lock.json`). The power alone needs Node 20 or later (`tools/dwell-sim-mcp/package.json` `engines`). The
  README says this.
- **LICENSE.** GitHub detects it as MIT: `https://api.github.com/repos/4KInc/planchette-kit/license` returns
  `"spdx_id":"MIT"` for blob `9156713`, the same blob as the local `LICENSE` (`git hash-object`).
- **`.kiro/`.** Nothing under it is ignored (`git check-ignore` matches nothing for `.kiro/steering`, `.kiro/specs`
  or `.kiro/hooks`).
- **Scratch output.** None is tracked: `git ls-files` lists no `.build-test-tmp/`, `test-results/`, `.cache/`,
  `dist/`, `node_modules/`, `.y4m` or `*.code-workspace`.
- **`npm audit`.** It reports `cross-spawn` 7.0.6, from `@modelcontextprotocol/sdk` 1.32.2, as critical
  ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m): command injection through batch files
  on Windows only; fixed in 7.1.0). It is not in the power bundle (no match in
  `power-planchette/dwell-sim-mcp.mjs`). Only two tests use the SDK's stdio client, and they spawn `node` with
  fixed arguments. Not changed: it is a dependency change, which needs the owner's approval.

## `npm run check:submission`

It fails on one item: `README still contains "LIVE_URL TODO(owner)"`. It warns about one: `Expert review:
TODO(owner)` (README). All required sections are present.

## Known issues left as they are

- Narrow windows scroll sideways (WCAG 1.4.10 Reflow not met): the Board at 1195 px wide and below, Séance at
  1110 px, the demo at 951 px, the simulator page at 816 px, the landing page at 760 px.
- The Status panel's first-run hint overflows its box (axe: scrollable region) on the Board at 1070 px wide and
  below and on Séance at 1050 px and below. This was so before this pass.
- On the Board below a 1920 x 1080 viewport (for example 1366 x 768), the `?rec=1` panel covered the status text in
  the rest area. Fixed on 1 Dec 2026: it now covers no text (see the commit "recording panel never covers text").

## Owner's to-do list

1. Deploy with `PROJECT=<project> ./scripts/deploy-cloud-run.sh`. Put the service URL on README line 2 in place of
   `LIVE_URL TODO(owner)` (and in `docs/devpost-draft.md`). Then run the smoke tests against it:
   `SMOKE_URL=<url> npx playwright test -c deploy/smoke/playwright.config.ts`.
2. Record the video from `docs/video-shot-list.md` (kept local): the Board message head-only with `?rec=1`,
   at a 1920 x 1080 CSS viewport (Chrome zoom 90% on the Mac).
3. Fill in or delete the line `Expert review: TODO(owner)` in the README.
4. Verify that the power installs from the repository URL
   (`https://github.com/4KInc/planchette-kit/tree/main/power-planchette`) in a fresh Kiro window. Then replace
   `TODO(owner): verify` in [`docs/kiro-usage.md`](kiro-usage.md) with the result.
5. The social post (yours), the blog from `docs/blog-outline.md` (kept local), and the Devpost form from
   `docs/devpost-draft.md` (kept local, not in the repo).
6. Decide on `npm audit fix` for `cross-spawn` (above).
7. Optional Kiro items: a custom accessibility-review agent in `.kiro/agents/` (planned in `structure.md`, not
   built), and a headless Kiro CLI run in CI (on demand only, `tech.md`).
8. Optional: record a face clip locally (`test-media/`, gitignored) and run input-core 14.9; tick it if it passes.
9. Push when ready (this pass made 13 commits on `main`, none pushed).
