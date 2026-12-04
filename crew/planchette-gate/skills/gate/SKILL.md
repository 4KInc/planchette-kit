---
description: Check one named Planchette Kit layout file (a JSON file with screen and targets) against the dwell gate with the dwell-sim tools, and end with LAYOUT PASS, LAYOUT FAIL or INCOMPLETE.
always: false
---
# Gate: check one layout file

Use this when a request names one layout file, for example
`tools/dwell-sim-mcp/board-layout-spell-1920x1080.json`. Check only that file.

## The gate

Source: `docs/board-gate.md` and `docs/seance-gate.md` in the Planchette Kit repository ("The gate rule").
It is not defined in `.kiro/steering/seed-sweep.md`, which describes a different script (the fast-check seed sweep).

- Preset: `reads-while-pointing`.
- At most 10 accidental selections per 100 intended selections.
- The worst of seeds 1 to 10.
- Settings: `profile: { dwellTime: 2100 }`, `task: { eachTarget: 2 }`, `trialsPerUser: 10`, `fps: 30`, `users: ["reads-while-pointing"]`.

## Steps

1. Read the named file. It has `screen` and `targets`. If it cannot be read, end with `INCOMPLETE: <file> could not be read`.
2. Call `list_users` once to confirm the preset name `reads-while-pointing` exists.
3. `simulate` takes one `seed` per call. Make ten calls, seeds 1 to 10, each with the file's `screen` and `targets` passed unchanged as `layout`, and the settings above.
4. From each result read only `users[0].accidentalPer100Intended`. Write the number down as you go. Ignore the rest of the result.
5. If a call fails, note the seed and the error. Never invent a value.

## Report

Write a short table of the ten values (seed, value), then one sentence on what was tested: the file, the one preset, the profile. State that the simulated users are models from published group averages, not real people.

End the reply with exactly one last line, plain text, nothing after it. `<file>` is the file name without its folder. `<n>` is the largest of the ten values and `<s>` the seed that gave it (the lowest seed if several tie).

- `LAYOUT PASS: <file> worst <n> (seed <s>)` if all ten seeds ran and the worst value is at most 10.
- `LAYOUT FAIL: <file> worst <n> (seed <s>)` if all ten seeds ran and the worst value is above 10.
- `INCOMPLETE: <what did not run>` if any seed did not run.

Do not change the dwell time, the layout or the limit. Do not call a layout safe or accessible.
