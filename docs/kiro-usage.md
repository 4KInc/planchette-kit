# How Planchette Kit uses Kiro

Every row below links to the file, the journal entry ([`docs/kiro-journal.md`](kiro-journal.md)) or the commit
that shows it. Nothing here has been tested with real users, and the simulator's users are models.

## The power: `power-planchette/`

The most Kiro-native part of the project is a Kiro power that any Kiro user can install to check their own
hands-free layout. It uses the Agent Plugins format ([`plugin.json`](../power-planchette/plugin.json),
[`mcp.json`](../power-planchette/mcp.json), `skills/`), added in commit `f0c8f94`.

- **MCP server.** `power-planchette/dwell-sim-mcp.mjs` is the dwell simulator (`tools/dwell-sim-mcp`) and the
  skeleton's real engine bundled into one file, so there is nothing to build. Kiro starts it as
  `power-planchette-dwell-sim`. It has three tools:
  - `list_users`: the six simulated users (presets) and their parameters;
  - `simulate`: runs simulated users over a layout's target rectangles and reports accidental selections per
    100 intended and time-to-select;
  - `compare`: two layouts or two profiles, same seed and same movement, with per-trial pairs.
- **Skills.**
  - `check-dwell-layout`: exports the page's target rectangles, runs the six users over seeds 1 to 10,
    applies this repo's gate (at most 10 accidental selections per 100 intended, worst seed) and picks the
    dwell time by the multi-seed rule. It ships `scripts/sweep.mjs`, which reproduces the numbers in
    [`docs/board-gate.md`](board-gate.md) through the bundle (a test checks seeds 1 to 10).
  - `compare-dwell-settings`: accidents saved against time added to each selection, for two dwell times.
  - `build-on-the-skeleton`: how to build on the skeleton's public API, with the accessibility rules copied in.
- **Install paths** (Kiro IDE, Powers panel, Add Custom Power): import from the `power-planchette` folder of a
  clone, or from the repository URL `https://github.com/4KInc/planchette-kit/tree/main/power-planchette`.
- **Checked in Kiro IDE on 28 Nov 2026**, by the owner: imported from the folder, the server showed Connected
  with 3 tools, and a plain "check my layout for accidental selections" prompt loaded `check-dwell-layout`
  (journal, 28 Nov 2026, "Power install verified in Kiro"; commit `532af4f`). The install from the
  repository URL was checked on 1 Dec 2026 (commit `cb63529`): the simulator server showed Connected with 3 tools.
- **Kept current by tests.** `npm test` fails if the committed bundle differs from a fresh build of its sources
  (`tools/dwell-sim-mcp/test/power-stale.test.ts`), and checks both manifests against the Agent Plugins schemas.

## Kiro features used

| Feature | Status | Evidence |
| --- | --- | --- |
| Specs | 6 specs in `.kiro/specs/`. Ticked / unticked tasks: input-core 86 / 5, dwell-sim-mcp 85 / 3, board 110 / 1, seance 86 / 2, power 27 / 1, polish-2026-11 9 / 0 (1 Dec 2026). Every unticked task is marked in place with "not done" and its reason (optional, deferred, superseded, blocked on an owner-recorded clip, or an owner step). | Each spec has requirements.md, design.md (not the polish pass) and tasks.md; the journal records each spec's review (for example 19 Nov 2026, input-core; 24 Nov 2026, board, commit `58df173`) |
| Steering | 5 files: `product.md`, `tech.md`, `structure.md` (always included), `accessibility.md` (included for `apps/**` and `skeleton/src/ui/**`), `seed-sweep.md` (manual, `/seed-sweep`) | [`.kiro/steering/`](../.kiro/steering/); the steering review is in the journal, 19 Nov 2026 (commit `2de31ac`) |
| Hooks | 3 hooks. **Sim src typecheck and related tests** runs on save (`PostFileSave` on `tools/dwell-sim-mcp/src/*.ts`): `tsc --noEmit` and `vitest related`, quiet on success. **Rebuild power bundle** is manual: the bundle is only needed before a commit, and `npm test` already fails while it is stale. **Seed sweep** is manual: it runs the dwell-sim-mcp suite under 23 fast-check seeds and Property 7 under 25 seeds, which takes a few minutes, too long for every save | [`.kiro/hooks/`](../.kiro/hooks/); journal, 23 Nov 2026 ("the seed sweep became a hook because it was being run by hand before every commit"), commit `b0ee0e1`; power hook in commit `f0c8f94` |
| MCP settings | Workspace `.kiro/settings/mcp.json` starts the dwell simulator from `tools/dwell-sim-mcp/dist/server.js` with a relative path. The owner created the file (a Kiro permission rule blocks agent writes to `.kiro/settings/`) and confirmed in Kiro's MCP panel that it connects and lists its three tools | Journal, 27 Nov 2026, Task 35.1; commit `272e62a` |
| Power | Built and installed in Kiro IDE (above) | Commits `f0c8f94`, `532af4f`, `61b8c57` |
| Custom agent | `layout-checker`, read-only (`fs_read` and dwell-sim tools). Run headless with the Kiro CLI, one layout per run: 12 of 12 LAYOUT PASS (3 to 4 Dec 2026) | [`.kiro/agents/`](../.kiro/agents/), [`docs/kiro-cli-run.md`](kiro-cli-run.md) |
| Kiro Crew app | `crew/planchette-gate/`: read-only agent `gate-watcher`, skill `gate`, bundled dwell-sim server, nightly job shipped off (never run). Kiro Crew 0.14.1. Triggered by hand on 4 Dec 2026: 2 layouts, both LAYOUT PASS and equal to the committed values; 2 earlier runs ended with exit 3 (the agent could not find its skill) | [`crew/planchette-gate/`](../crew/planchette-gate/), [`run-log.md`](../crew/planchette-gate/run-log.md); also published as a standalone repo: <https://github.com/4KInc/planchette-gate> |

## Answers to the Kiroween write-up questions

**IDE or CLI.** The project was built in Kiro IDE: the specs, steering, hooks and power were written there, and
the MCP server and the power were checked in its MCP and Powers panels. The Kiro CLI was used on 3 and 4 Dec 2026
to run the `layout-checker` agent headless. A first run over all 12 layouts stopped INCOMPLETE. A second set of
12 runs, one layout each (kiro-cli 3.8.2, 1056 s in total, all exit 0, no credit figure shown), all gave LAYOUT
PASS. See [`docs/kiro-cli-run.md`](kiro-cli-run.md). There is no CI workflow in the repo. `tech.md` notes that
CI runs with the Kiro CLI would spend credits and should run on demand.

**Custom agents.** One: `layout-checker` in [`.kiro/agents/`](../.kiro/agents/), read-only, limited to `fs_read` and
the dwell-sim tools. The Kiro CLI did not load the `.md` file when tried, so a JSON copy carries the same prompt.
Run once per layout by `scripts/kiro-check-layouts.sh`, its worst value is 9.2 (board-layout-spell-1920x1080,
seed 10), and all 100 seed values of the 10 Board and Séance layouts equal the committed gate documents. The two
demo layouts have no committed values. The layout designer and accessibility reviewer that `structure.md` plans do
not exist.

**Hooks.** Hooks turned two habits into rules. The on-save hook typechecks the simulator and runs only the tests
that import the saved file, so a broken simulator shows up at once and quietly. The seed sweep became a manual
hook after it had been run by hand before every commit. The power bundle has a manual rebuild hook because
`npm test` already guards against a stale bundle.

**Spec-driven or vibe coding.** Spec-driven, and the specs changed the design before any code. In the
input-core review (journal, 19 Nov 2026), working through the requirements found that the draft had no rule for
a camera that is refused, fails to load or sees no face. That became Requirement 8: three distinct failures, a
plain-language message and an offer of scanning and the mouse. It is the requirement the camera-refused tests of
this polish pass check in the browser. The same review found that one smoothing target (tremor under 8 px and
lag under 150 ms) could not be met at one smoothing strength, so Requirement 2 AC 4 was split into two presets:
a default that meets the lag target and a high-tremor preset that meets the tremor target.

**Steering.** The approach that mattered most was making `tech.md` the single source of truth for rules that
code must not break: engines never read the clock or hard-code a timing, and every value comes from the
profile. That one rule made the engines deterministic, which is what lets the property tests and the dwell
simulator drive the real engine. `accessibility.md` loads only for app and UI files, so the rules are present
where layouts are written and absent elsewhere.

**MCP.** The dwell simulator is an MCP server that drives the skeleton's real engine through its public API, so
it tests the engine itself, not a copy. It let the default dwell time be chosen from data. At the old 1400 ms
default, the `reads-while-pointing` user made 52.1 / 50.6 / 58.6 / 57.6 accidental selections per 100 intended on
the Board's four layouts, which disproved the design's assumption that a reading pause was harmless (journal,
27 Nov 2026). A seeds 1 to 10 sweep then picked 2100 ms, the smallest tested value whose worst seed is at most
10 ([`docs/board-gate.md`](board-gate.md)). The gate runs called the server's tool handler (`handleSimulate`,
the function the MCP `simulate` tool calls) from scripts, so they can be rerun exactly; the server itself was
checked in Kiro's MCP panel.

**Property-based testing.** fast-check found real bugs in code, not only in tests:
- P10 found that the head pointer's gesture-freeze position was not clamped when the screen shrank
  (counterexample: a 1 x 2 screen shrinking to 1 x 1 during a brow-raise freeze). It was found while the engine was
  being written, fixed, and pinned as an example test before the engine's first commit, `2335e35` (journal,
  20 Nov 2026).
- Property 3 found that the simulator planned movement from a zero centre while the engine maps relative to the
  centre it captures at warm-up (seed −1448156187, about 16 % of seeds), so a target the simulator called
  unreachable could be selected. Fixed in commit `0907ac5` (journal, 23 Nov 2026).
- Property 5's counterexample showed that the planned cut-off rule in the simulator's design ("compare up to the
  frame after") was wrong; it now compares up to and including the cut-off frame (journal, 23 Nov 2026).

Other counterexamples were in the tests' own generators (Property 2, 24 Nov; P16b, 27 Nov); the journal records
those too.

**Powers.** The power packages the simulator and the skeleton's rules for other developers, so the check that
chose this repo's default can run on someone else's layout from a plain prompt in Kiro. See the first section.
