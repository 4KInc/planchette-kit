# Kiro CLI runs: the layout-checker agent

Two runs are recorded here. Run 1 (3 Dec 2026) tried all 12 layouts in one headless run and stopped INCOMPLETE. Run 2 (3 to 4 Dec 2026) ran the agent once per layout and finished. Everything below is what ran. Run 1 is kept as history.

## Run 2: one layout per headless run (finished)

### What changed after run 1

- `.kiro/agents/layout-checker.md` now accepts a request that names one layout file. It then checks only that file (seeds 1 to 10) and ends with exactly one line: `LAYOUT PASS: <file> worst <n> (seed <s>)`, `LAYOUT FAIL: <file> worst <n> (seed <s>)` or `INCOMPLETE: <what did not run>`. With no file named it behaves as in run 1. The agent is still read-only: `fs_read` and the dwell-sim MCP tools only.
- `scripts/kiro-check-layouts.sh` runs the agent once per `tools/dwell-sim-mcp/*-layout-*.json`, saves each output to `docs/kiro-cli-runs/<layout>.txt`, and logs each run's exit code, wall-clock seconds and final line in `docs/kiro-cli-runs/run-log.tsv`. Its summary copies the agents' final lines. It reads the worst value by picking the largest value the agents reported, and gives PASS only if all 12 lines are `LAYOUT PASS`. It computes no accidental-selection value. `npm run kiro:check-layouts` runs it.

### The command, per layout

```
kiro-cli chat --agent layout-checker --no-interactive --trust-tools=fs_read,@dwell-sim/list_users,@dwell-sim/simulate,@dwell-sim/compare "Check only <file> against the gate at 2100 ms, seeds 1 to 10."
```

### Run facts

| Item | Value |
| --- | --- |
| Kiro CLI version | kiro-cli 3.8.2 (printed by the script at the start of the run) |
| Started / ended | Thu 3 Dec 2026 23:53:19 / Fri 4 Dec 2026 00:10:55 CST |
| Total duration | 1056 s (17 min 36 s); the 12 per-run times below add up to the same figure |
| Exit codes | 0 for all 12 runs |
| Credits | Not shown. None of the 12 saved outputs contains a credit or usage line. |
| Script result | `PASS: all 12 layouts gave LAYOUT PASS.` Worst reported value: `board-layout-spell-1920x1080.json worst 9.2 (seed 10)` |

### Results

Values are accidental selections per 100 intended, `reads-while-pointing`, 2100 ms, task `{ eachTarget: 2 }`, 10 trials, 30 fps. "Worst" and "seed" are the agent's final line. Full outputs: `docs/kiro-cli-runs/<layout>.txt`.

| # | Layout | Final line | Worst (seed) | Exit | Time (s) | Committed values | Comparison |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | board-layout-core-1366x768 | LAYOUT PASS | 5.1 (7) | 0 | 135 | `docs/board-gate.md`, core-1366 | match |
| 2 | board-layout-core-1920x1080 | LAYOUT PASS | 8.3 (7) | 0 | 142 | `docs/board-gate.md`, core-1920 | match |
| 3 | board-layout-spell-1366x768 | LAYOUT PASS | 5 (9) | 0 | 134 | `docs/board-gate.md`, spell-1366 | match |
| 4 | board-layout-spell-1920x1080 | LAYOUT PASS | 9.2 (10) | 0 | 128 | `docs/board-gate.md`, spell-1920 | match |
| 5 | demo-layout-1366x768 | LAYOUT PASS | 0.8 (1) | 0 | 53 | none committed | no committed value |
| 6 | demo-layout-1920x1080 | LAYOUT PASS | 1.2 (10) | 0 | 53 | none committed | no committed value |
| 7 | seance-layout-play-1366x768 | LAYOUT PASS | 5.2 (8) | 0 | 112 | `docs/seance-gate.md`, play-1366 | match |
| 8 | seance-layout-play-1920x1080 | LAYOUT PASS | 5.1 (8) | 0 | 109 | `docs/seance-gate.md`, play-1920 | match |
| 9 | seance-layout-start-1366x768 | LAYOUT PASS | 5.4 (10) | 0 | 50 | `docs/seance-gate.md`, start-1366 | match |
| 10 | seance-layout-start-1920x1080 | LAYOUT PASS | 8 (7) | 0 | 52 | `docs/seance-gate.md`, start-1920 | match |
| 11 | seance-layout-summary-1366x768 | LAYOUT PASS | 0.6 (4) | 0 | 44 | `docs/seance-gate.md`, summary-1366 | match |
| 12 | seance-layout-summary-1920x1080 | LAYOUT PASS | 0.6 (1) | 0 | 44 | `docs/seance-gate.md`, summary-1920 | match |

On demo-layout-1366x768 seeds 1 and 4 both give 0.8. The agent reported seed 1.

### Comparison with the committed gate results

Each of the 10 seed values (seeds 1 to 10) of every layout was compared with the table in `docs/board-gate.md` ("Rerun after the shared chrome", `reads-while-pointing`, seeds 1 to 10) or in `docs/seance-gate.md` (the table with start, play and summary columns under "Rerun after the shared chrome"). The comparison was done by a script that read the numbers from the agents' saved outputs and from the two documents. The core-1920 output prints its values as a column, which the script could not read, so those ten values were compared by hand.

- **Match: 10 of 10 layouts with committed values, all 100 seed values equal**, and the worst value and its seed equal the documents' bold "Worst" rows.
- **Mismatch: none.**
- **No committed values: the two demo layouts.** Neither gate document covers the demo page, so its values (worst 0.8 and 1.2) are new numbers from this run, not confirmations.
- The gate documents were not changed.

### Limits

- The agent reads the layout, passes its targets to `simulate` and reads one number per call. Its outputs show the numbers it wrote down; this document's comparison checks them against the documents, so a transcription slip by the agent would show as a mismatch. There was none.
- The sweep tests one preset (`reads-while-pointing`), which is the gate. The other presets were not run.
- Simulated users are models built from published group averages, not real people. A PASS means the layout stays within the gate under these settings. It does not mean the layout is safe or accessible.
- The Kiro CLI version for run 1 below was read as 3.5.0 before that run. The `kiro-cli` binary was replaced at 23:36 on 3 Dec 2026, before run 1 started, and run 2 reports 3.8.2. Run 1's version was not read again, so run 1 may also have used 3.8.2. The finding that the CLI did not load the `.md` agent was made in run 1's session and was not re-tested on 3.8.2.

## Run 1: all layouts in one run (INCOMPLETE, kept as history)

3 Dec 2026. A single headless run asked the agent to check all 12 layouts. It reported INCOMPLETE after 2 of 120 layout and seed runs.

### What was set up

- `.kiro/agents/layout-checker.md`: the agent as written (frontmatter: name, description, tools, includeMcpJson, resources, permissions; the prompt is the body).
- `.kiro/agents/layout-checker.json`: a JSON copy of the same agent. Kiro CLI 3.5.0 did not load the `.md` file: `kiro-cli agent list` did not show it, and `kiro-cli chat --agent layout-checker` stopped with `Mode 'layout-checker' not found` (exit 4). `kiro-cli agent validate` reads JSON only. The JSON file loads the `.md` file as its prompt, so the instructions exist once.
- Tools: `fs_read` and the workspace dwell-sim MCP tools `list_users`, `simulate`, `compare`. No write tool and no shell tool.
- The `simulate` input takes one `seed` per call (`seed: number`, default 1; `tools/dwell-sim-mcp/src/tool-schemas.ts`). Seeds 1 to 10 therefore need one call per seed and layout, and each call must carry the whole layout.
- `.kiro/steering/seed-sweep.md` does not hold the gate. It describes the fast-check seed sweep script. The gate (`reads-while-pointing`, at most 10 per 100 intended, worst of seeds 1 to 10, 2100 ms) is written in `docs/board-gate.md` and `docs/seance-gate.md`, and the agent's prompt states it.

### The command

Run from the repository root. `npm run kiro:check-layouts` now runs the per-layout script of run 2 instead.

```
kiro-cli chat --agent layout-checker --no-interactive --trust-tools=fs_read,@dwell-sim/list_users,@dwell-sim/simulate,@dwell-sim/compare "Check every committed layout against the gate at 2100 ms and report the table and the PASS/FAIL line."
```

### Result

| Item | Value |
| --- | --- |
| Kiro CLI version | kiro-cli 3.5.0 as read before the run (see the version note under run 2, "Limits") |
| Date | Thu 3 Dec 2026 |
| Started / ended | 23:42:51 / 23:43:28 CST |
| Duration | 37 s (wall clock, measured by the shell around the command) |
| Credits | Not shown. The headless run printed no credit or usage line. |
| Exit code | 0 |
| Tool calls | `list_users` once, a file listing, one read of several layout files, `simulate` twice |
| Verdict line | INCOMPLETE: 2 of 120 layout and seed runs finished, so no PASS or FAIL |

Why it stopped: the agent said each `simulate` call echoes the whole layout back (about 4,000 tokens a call by its own estimate) and that 120 calls (12 layouts times 10 seeds) would use far more context than it had. It stopped after two calls instead of estimating the rest. That estimate is the agent's statement, not something measured here.

### The agent's output, verbatim

```
I'll start by listing the layout files.
[tool] Reading listing dwell-sim-mcp
[tool] Running: @dwell-sim/list_users
[tool] status: Completed
[tool] status: Completed
[tool] Reading seance-layout-start-1366x768.json:1, seance-layout-summary-1366x768.json:1, seance-layout-start-1920x1080.json:1, seance-layout-summary-1920x1080.json:1, demo-layout-1366x768.json:1, demo-l...
[tool] status: Completed
[tool] Running: @dwell-sim/simulate
[tool] status: Completed
[tool] Running: @dwell-sim/simulate
[tool] status: Completed
INCOMPLETE: only 2 of the 120 runs finished (start-1366x768, seeds 1 and 2), so I can't say PASS or FAIL.

Each `simulate` call takes one seed and echoes the whole layout back. That is about 4,000 tokens per call. The 120 calls (12 layouts × 10 seeds) would use far more context than I have, so I stopped after two and did not estimate the rest.

**Layouts found** (the `*-layout-*.json` glob matches 12 files, and all 12 are in scope):
- Séance: play, start and summary, each at 1366x768 and 1920x1080.
- Board: core and spell, each at 1366x768 and 1920x1080.
- Demo: 1366x768 and 1920x1080.

**Setup:** preset `reads-while-pointing` (confirmed by `list_users`), `profile: { dwellTime: 2100 }`, task `{ eachTarget: 2 }`, 10 trials, 30 fps. I passed the targets unchanged.

| Layout | Seeds 1 to 10 | Worst |
| --- | --- | --- |
| seance-layout-start-1366x768 | 2.5, 3.8, not run ×8 | not complete |
| the other 11 layouts | not run | not run |

The two values match the Séance start-1366 figures in `docs/seance-gate.md` (seed 1 is 2.5 and seed 2 is 3.8). Nothing in these two runs is near the limit of 10.

I only read the Séance start and summary files and the two demo files. I did not open the two Séance play files or the four Board files.

`.kiro/steering/seed-sweep.md` describes the fast-check seed-sweep script, not this gate. The gate is written down in `docs/board-gate.md` and `docs/seance-gate.md`.

The simulated users are models from published group averages, not real people.

To finish, I can continue one layout per request, which is about 10 calls each. The committed `run-board-presets` and `run-seance-presets` scripts could cover all seeds in one go, but this agent can't run shell commands.

INCOMPLETE: 118 of 120 layout and seed runs did not run (10 layouts not started, and start-1366x768 seeds 3 to 10 not run).
```

(The CLI printed a damaged character where "x" should be in "12 layouts x 10 seeds" and in "not run x8"; it is left as printed.)

### Comparison with the committed gate results (run 1)

Only two numbers were produced, so only two can be compared.

| Layout | Seed | Agent | Committed | Source | Match |
| --- | --- | --- | --- | --- | --- |
| seance-layout-start-1366x768 | 1 | 2.5 | 2.5 | `docs/seance-gate.md`, rerun after the shared chrome, start-1366x768 column | yes |
| seance-layout-start-1366x768 | 2 | 3.8 | 3.8 | same | yes |

- Nothing else was compared. The other 118 layout and seed values did not run, so this run neither confirms nor contradicts the committed numbers in `docs/board-gate.md` (worst 9.2, spell-1920, seed 10) or the rest of `docs/seance-gate.md` (worst 8, start-1920, seed 7).
- The two demo layouts have no committed gate results in either document.
- The same Board numbers were reproduced earlier, outside this agent, by `power-planchette/skills/check-dwell-layout/scripts/sweep.mjs` (all four Board layouts, seeds 1 to 10, 2100 ms, worst 9.2, spell-1920, seed 10). That is a different run and is not evidence for this agent.

### What would make it complete

The agent has no shell, so it cannot loop over layouts. Run 2 fixes this by running the agent once per layout from a script outside the agent.

The simulated users are models built from published group averages, not real people.
