# Run log: Planchette Gate

Date: Fri 4 Dec 2026 (all times CST). Crew: kirocrew 0.14.1 (stable channel), installed by `kiro-cli crew -y -- --help` the same day. Kiro CLI under it: 3.8.2. Repository HEAD when the bundle was copied: `5ff0fe4`. Everything below ran; nothing is estimated.

## Setup commands and what happened

| Step | Command | Result |
| --- | --- | --- |
| Install Crew | `kiro-cli crew -y -- --help` | Installed kirocrew 0.14.1 and a managed Python 3.12. |
| Validate the agent | `kirocrew agent validate crew/planchette-gate/agents/gate-watcher.json` | `Checked 1 agent spec(s): 0 problem(s).` |
| Install | `kirocrew app install crew/planchette-gate` | First try refused: `crons is declared but permissions.cron is not`. Added `"permissions": { "cron": true }`. Second try: `installed planchette-gate v0.1.0`. |
| Enable | `kirocrew app enable planchette-gate` | First try refused: `third-party app execution is disabled`. I set `agent.apps_trusted` to `["planchette-gate"]` (this app only), and enable then worked: 1 agent, 1 skill, 1 cron job registered. |
| Nightly job | `kirocrew cron list` | `⏸ ea5a8738 planchette-gate/planchette-gate-nightly (At 2:30 AM CST)`: paused. |
| Gateway | `kirocrew gateway` (background) | First start logged `MCP probe failed [planchette-gate:dwell-sim]`: the server declared in `app.json` was started with the literal text `{APP_ROOT}` in its path, because Crew expands that placeholder only in agent files. I moved the server into `agents/gate-watcher.json` and ran `kirocrew app update planchette-gate --source crew/planchette-gate`. |

After the runs I set `agent.apps_trusted` back to `[]` and stopped the gateway with `kirocrew stop`. The app stays installed.

## Trigger runs

Command (from the repository root, gateway running), with `<file>` as named in each row:

```
kirocrew chat --headless --agent gate-watcher --approval-mode trust --json --cwd "$PWD" -m "Check only tools/dwell-sim-mcp/<file>.json against the gate at 2100 ms, seeds 1 to 10."
```

The final lines are read from each run's chat transcript (the command prints only a status line). "Credits" is the `credits` field of the command's result line. Crew printed no other usage line.

| # | Layout | App version | Start | Duration | Exit | Credits | Final line (verbatim) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | board-layout-spell-1920x1080 | prompt v1 | 00:48:53 | 164 s | 0 | 5.3889 | `LAYOUT PASS: board-layout-spell-1920x1080.json worst 9.2 (seed 10)` |
| 2 | seance-layout-start-1920x1080 | prompt v1 | 00:52:06 | 23 s | 3 | 0.4659 | none: the agent asked where the gate skill was and stopped |
| 3 | seance-layout-start-1920x1080 | prompt v1 | 00:55:01 | 23 s | 3 | 0.3468 | none: the same question, asked again |
| 4 | seance-layout-start-1920x1080 | prompt v2 | 00:57:53 | 53 s | 0 | 1.586 | `LAYOUT PASS: seance-layout-start-1920x1080.json worst 8 (seed 7)` |
| 5 | board-layout-spell-1920x1080 | prompt v2 | 01:01:18 | 144 s | 0 | 4.8229 | `LAYOUT PASS: board-layout-spell-1920x1080.json worst 9.2 (seed 10)` |

Prompt v1 told the agent to follow the `gate` skill. In runs 2 and 3 it said it could not find the skill and asked a person for the path (Crew ends such a run with exit 3). I did not answer; I changed the agent's prompt (v2) to carry a short copy of the gate steps and to say not to ask where the skill is. Runs 4 and 5 use the committed v2. Their transcripts show one `Read File` call for the layout (run 5 also shows ten more `Read File` calls after the simulations), one `list_users` call and ten `simulate` calls, and no `Tool Load` call, so the skill file itself was not loaded in those runs. In run 1 the transcript shows one `Tool Load` call and nine `List Directory` calls; run 1 is the only run where the skill may have been loaded. No write or shell tool appears in any run's transcript.

Two earlier tries failed before any check: `kirocrew chat --agent gate-watcher -m ...` without a gateway (the agent had no dwell-sim tools and no read permission, so it checked nothing; exit 0 with an explanation), and `--agent planchette-gate--gate-watcher` (`Bot ... is unavailable`, exit 1). Neither produced a value.

## Comparison with the committed values

Ten values per layout (accidental selections per 100 intended, seeds 1 to 10), as printed by the agent in runs 1, 4 and 5:

| Layout | Agent, seeds 1 to 10 | Committed | Source | Match |
| --- | --- | --- | --- | --- |
| board-layout-spell-1920x1080 (run 1) | 7.6, 7.6, 5, 5, 8.3, 7.1, 8, 7, 7.7, 9.2 | the same; worst 9.2 (seed 10) | `docs/board-gate.md`, spell-1920 | match |
| board-layout-spell-1920x1080 (run 5) | 7.6, 7.6, 5, 5, 8.3, 7.1, 8, 7, 7.7, 9.2 | the same | same | match |
| seance-layout-start-1920x1080 (run 4) | 5.1, 6.4, 2.1, 2.1, 2.5, 4.2, 8, 5.6, 0.9, 8 | the same; worst 8 (seed 7) | `docs/seance-gate.md`, start-1920 | match |

Seeds 7 and 10 tie at 8 on the Séance start layout; the committed document names seed 7, and so does the agent. No mismatch. The gate documents and the layouts were not changed.

## Other things to know

- `fs_read` is listed in the agent's `allowedTools`, but Crew removed it from the rendered copy, so a read needs approval. That is why the runs use `--approval-mode trust`; the agent has only the four tools.
- Crew prints on every run that it "sends product usage metrics to Kiro telemetry with a hashed install ID". I did not change that setting (`kirocrew telemetry disable` turns it off). Planchette Kit itself sends nothing.
- While the gateway ran, Crew rewrote the repository's `.kiro/agents/layout-checker.json` into its own format and left a `.bak` copy. I restored the committed file from the backup (it was identical to `HEAD`) and deleted the backup, so the repository's agent is as committed. Anyone running Crew in this repository should expect the same rewrite.
- The nightly job was not run or resumed. It stays disabled in `app.json`.
- The simulated users are models from published group averages, not real people.
