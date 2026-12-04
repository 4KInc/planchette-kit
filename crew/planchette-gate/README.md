# Planchette Gate: a Kiro Crew app

Also published as a standalone repo: https://github.com/4KInc/planchette-gate

Planchette Gate checks one hands-free layout file at a time against the Planchette Kit dwell gate. It is read-only.

**The gate** (from `docs/board-gate.md` and `docs/seance-gate.md`, not from `.kiro/steering/seed-sweep.md`): simulated user `reads-while-pointing`, at most 10 accidental selections per 100 intended, the worst of seeds 1 to 10, at a dwell time of 2100 ms (`profile: { dwellTime: 2100 }`, task `{ eachTarget: 2 }`, 10 trials, 30 fps).

The simulated users are models built from published group averages, not real people. A pass means the layout stays within the gate under these settings. It does not mean the layout is safe or accessible. Not a medical device.

## What is in it

| Path | What it is |
| --- | --- |
| `app.json` | The Crew app manifest: name, the agent, the skill, the nightly job (off). |
| `agents/gate-watcher.json` | The agent. Tools: `fs_read` and the dwell-sim tools `list_users`, `simulate`, `compare`. No write tool, no shell tool. It starts the dwell-sim server itself (`mcpServers`, path `{APP_ROOT}/mcp/dwell-sim-mcp.mjs`). |
| `skills/gate/SKILL.md` | The `gate` skill: the steps and the final-line forms. The agent's prompt carries a short copy of the same steps, because in two test runs the agent could not find the skill (see `run-log.md`). |
| `mcp/dwell-sim-mcp.mjs` | The dwell simulator, built as one file. A byte-for-byte copy of `power-planchette/dwell-sim-mcp.mjs` (sha256 `7f0b043bf59b9555b4cf692bb685102ea85670cf5f9be3ecff94b9534fed494b`; last changed by commit `7ac5271`, copied at repository HEAD `5ff0fe4`). Not rebuilt here. |
| `run-log.md` | What was run on 4 Dec 2026, with the results. |

The agent ends its reply with one line:

- `LAYOUT PASS: <file> worst <n> (seed <s>)`
- `LAYOUT FAIL: <file> worst <n> (seed <s>)`
- `INCOMPLETE: <what did not run>`

## Install and run

Needs Kiro Crew (tested with kirocrew 0.14.1) and Node.js 20 or later on your PATH. Install Crew with `kiro-cli crew -y -- --help`.

```
kirocrew app install crew/planchette-gate
kirocrew app enable planchette-gate
```

Crew refuses to enable a third-party app until you trust it ("third-party app execution is disabled"). Either approve it from the dashboard's App Store, or trust this app alone:

```
kirocrew config set agent.apps_trusted --value-base64=$(printf '["planchette-gate"]' | base64)
```

(Do not set `agent.apps_allow_third_party=true` for this; that trusts every third-party app.) The app runs a Node.js process (the bundled simulator) and nothing else.

Start the gateway in one terminal, and trigger one check from another, from the repository root:

```
kirocrew gateway
kirocrew chat --headless --agent gate-watcher --approval-mode trust --cwd "$PWD" -m "Check only tools/dwell-sim-mcp/board-layout-spell-1920x1080.json against the gate at 2100 ms, seeds 1 to 10."
```

The answer is in the chat transcript of the run; the command prints a result line with `"credits"` and the transcript path. `--approval-mode trust` lets that one chat approve its tool calls. The agent has only the four tools above, and Crew asks for approval of `fs_read` even though the agent lists it, so a headless run without `trust` ends with exit 3.

Expected result for that layout: `LAYOUT PASS: board-layout-spell-1920x1080.json worst 9.2 (seed 10)`.

## The nightly job (off)

`app.json` declares one job, `planchette-gate-nightly` (02:30 every day), with `"enabled": false`. After `app enable` it appears in `kirocrew cron list` as paused. When it runs it asks the agent to check all 12 layouts in `tools/dwell-sim-mcp/*-layout-*.json`, one task per layout, and report each final line.

Turn it on only if you want a nightly run (each layout costs credits; see `run-log.md`):

```
kirocrew cron list
kirocrew cron resume <job-id>
```

Turn it off again with `kirocrew cron pause <job-id>`. The committed file stays `"enabled": false`. The nightly job itself has not been run.

## Limits

- One layout per task. Ten `simulate` calls carry the whole layout each, so one run for all 12 layouts does not fit in one context (see `docs/kiro-cli-run.md`).
- Tested with kirocrew 0.14.1 only.
