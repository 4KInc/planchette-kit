<!-- Copy of docs/seance-gate.md in https://github.com/4KInc/planchette-kit, taken on 1 Dec 2026, as a worked example of the dwell gate. Everything after the line "=== copy starts ===" is verbatim. Links in the copy that start with ../ point to files in that repository. -->
=== copy starts ===
# Séance gate: the default dwell time
27 Nov 2026. Séance's default dwell time is 2100 ms, the Board's default. This file records whether the Séance layout passes the same gate at that dwell time.
The simulator models head pointing with published group averages, not real people. It does not model every user or every habit. See [tools/dwell-sim-mcp/METHODOLOGY.md](../tools/dwell-sim-mcp/METHODOLOGY.md).
All numbers are accidental selections per 100 intended selections, from `dwell-sim-mcp`, preset `reads-while-pointing`, task `{ eachTarget: 2 }`, 30 fps, 10 trials, dwell time 2100 ms, on Séance's four layouts (the playing view and the Summary, at 1920x1080 and 1366x768).
## The gate rule
`reads-while-pointing` makes at most 10 accidental selections per 100 intended on every layout, for the worst of seeds 1 to 10. This is the rule the Board's default was chosen by. If it is missed, the work stops and the numbers are reported; the default dwell time, the layout and the limit are not changed without the user's approval.
## Seeds
| Seed | play-1920x1080 | play-1366x768 | summary-1920x1080 | summary-1366x768 |
| --- | --- | --- | --- | --- |
| 1 | 3.8 | 4.1 | 0 | 0 |
| 2 | 1.5 | 0.8 | 0 | 0 |
| 3 | 4.5 | 5.2 | 0.7 | 0 |
| 4 | 2.3 | 1.8 | 0 | 0 |
| 5 | 2.6 | 2.4 | 0 | 0 |
| 6 | 2.6 | 3.7 | 0 | 0 |
| 7 | 4.3 | 3.7 | 0 | 0 |
| 8 | 3.5 | 3.2 | 0 | 0 |
| 9 | 7.1 | 3.4 | 0.8 | 0 |
| 10 | 4 | 2.6 | 0.7 | 0 |
| **Worst** | **7.1** (seed 9) | **5.2** (seed 3) | **0.8** (seed 9) | **0** (seed 1) |
## Verdict
**Pass.** The worst value is 7.1 (play-1920x1080, seed 9), at or below 10.
## Note: small-range
`small-range` (head range of 3 degrees) is not part of the gate. Its worst value over seeds 1 to 10 at 2100 ms is 9.2 per 100 intended (play-1920x1080), close to the limit of 10 but under it; play-1366x768 is 6.3, the summary layouts 2.4 or less. It was not investigated. It is the same open question as the Board's `small-range` (4.4 to 6.3 in `docs/board-gate.md`).
## Rerun after the shared chrome (28 Nov 2026)
The shared chrome moved targets in the side column. The home link (`home`) is new, the camera toggle and Sound are in the top row, and the rest area moved into the Suggest row's third cell (docs/shared-chrome.md). The grid cell sizes did not change. The four layouts were exported again from the built site and the gate was run again at 2100 ms, with the same settings as above.
| Seed | play-1920x1080 | play-1366x768 | summary-1920x1080 | summary-1366x768 |
| --- | --- | --- | --- | --- |
| 1 | 4.1 | 4.4 | 0.6 | 0 |
| 2 | 2.7 | 1.8 | 0.7 | 0 |
| 3 | 4.1 | 3.7 | 0 | 0 |
| 4 | 4.2 | 3 | 0 | 0 |
| 5 | 2.9 | 3.8 | 1.3 | 0 |
| 6 | 3 | 3 | 0 | 0 |
| 7 | 3.1 | 2.5 | 1.3 | 0 |
| 8 | 5.1 | 5.2 | 0 | 0 |
| 9 | 4.1 | 3.4 | 1.3 | 0 |
| 10 | 5 | 4 | 0 | 0 |
| **Worst** | **5.1** (seed 8) | **5.2** (seed 8) | **1.3** (seed 5) | **0** (seed 1) |
**Pass.** The worst value is 5.2 (play-1366x768, seed 8), at or below 10.
The six presets, seed 1, 2100 ms (per 100 intended; play-1920, play-1366, summary-1920, summary-1366): steady 0.7, 0.1, 0.6, 0; slow 0.3, 0.4, 0.7, 0; head-tremor 0.4, 0.1, 0.6, 0; strong-head-tremor 0.4, 0.1, 1.3, 0; small-range 7.8, 5.5, 0, 0.7; reads-while-pointing 4.1, 4.4, 0.6, 0.
## Rerun for the planchette, the Start view and Follow rounds (29 Nov 2026)
The simulator models still targets only. Séance's Follow rounds have a moving target and are outside this gate; the Spell rounds, the Start view and the Summary are inside it.
What changed: Séance now opens on a Start view (Round type, Follow speed, Begin), the Summary has a third action ("Change round"), and the planchette is a new drawing under the labels. The Spell playing view did not change: its two exported layouts are byte for byte the committed files (checked by the export script before it writes anything), and its numbers below are the same as in the run above. The Start view and the Summary are new or changed layouts, so the gate covers them: six layouts now. Same settings as above: `reads-while-pointing`, task `{ eachTarget: 2 }`, 30 fps, 10 trials, dwell time 2100 ms, seeds 1 to 10.
| Seed | play-1920x1080 | play-1366x768 | summary-1920x1080 | summary-1366x768 | start-1920x1080 | start-1366x768 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 4.1 | 4.4 | 0.6 | 0 | 5.1 | 2.5 |
| 2 | 2.7 | 1.8 | 0.6 | 0 | 6.4 | 3.8 |
| 3 | 4.1 | 3.7 | 0.6 | 0 | 2.1 | 1.7 |
| 4 | 4.2 | 3 | 0 | 0.6 | 2.1 | 2.1 |
| 5 | 2.9 | 3.8 | 0.6 | 0 | 2.5 | 0.8 |
| 6 | 3 | 3 | 0.6 | 0 | 4.2 | 2.5 |
| 7 | 3.1 | 2.5 | 0.6 | 0 | 8 | 3.3 |
| 8 | 5.1 | 5.2 | 0 | 0 | 5.6 | 4.2 |
| 9 | 4.1 | 3.4 | 0.6 | 0 | 0.9 | 0.4 |
| 10 | 5 | 4 | 0 | 0 | 8 | 5.4 |
| **Worst of seeds 1 to 10** | **5.1** (seed 8) | **5.2** (seed 8) | **0.6** (seed 1) | **0.6** (seed 4) | **8** (seed 7) | **5.4** (seed 10) |
**Pass.** The worst value is 8 (start-1920x1080, seed 7), at or below 10. The Summary's worst is now 0.6 on both sizes (it was 1.3 and 0).
The six presets, seed 1, 2100 ms (per 100 intended; play-1920, play-1366, summary-1920, summary-1366, start-1920, start-1366): steady 0.7, 0.1, 0.6, 0, 0.4, 0; slow 0.3, 0.4, 0.6, 0, 0.4, 0; head-tremor 0.4, 0.1, 0.6, 0, 0.4, 0; strong-head-tremor 0.4, 0.1, 0.6, 0, 0.4, 0; small-range 7.8, 5.5, 0, 0, 0.5, 0.5; reads-while-pointing 4.1, 4.4, 0.6, 0, 5.1, 2.5.
The Board's gate was rerun as well (the Board's four layouts, `reads-while-pointing`, 2100 ms, seeds 1 to 10): every figure equals the one in [docs/board-gate.md](board-gate.md) ("Rerun after the shared chrome"; worst 9.2, spell-1920, seed 10). No file under `skeleton/src/` or `apps/board/` changed.

## Note (1 Dec 2026): causes on the play layouts

On Séance's play layouts most accidental selections come from passing over a letter, not reading pauses (147 vs 40 on play-1366, seeds 1-10, 2100 ms); all within the gate; dwell length alone does not address pass-overs. Source: the cause check in docs/kiro-journal.md, 1 Dec 2026 (Séance O2), `reads-while-pointing` through `handleSimulate`.
