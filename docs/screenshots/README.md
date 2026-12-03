# Screenshots

Taken from the live site (https://planchette-kit-lwmxdereeq-uc.a.run.app) on 2 Dec 2026, Cloud Run revision
planchette-kit-00005-njl (footer lines removed, simulator page reworked). Each shot is taken in a fresh browser
session. 1366 x 768 CSS pixels at 2x, Chromium, no camera.

| File | What it shows |
| --- | --- |
| landing.png | Landing page: "Point. Hold. Select." hero and the four entry cards |
| board.png | Board, Mouse mode, message "I want help"; core words in the AAC colour key |
| board-rec.png | Board with `?rec=1`: the one-line recording panel (time since first selection, selections, undo, mode) under the Rest area text, covering nothing |
| board-scan.png | Board in Switch scanning after one Space press: the scan starts at the first header target (Planchette Kit) |
| board-spell.png | Board Spell view, "hello" typed letter by letter, with word suggestions |
| board-phrases.png | Board Phrases page (Yes, No, Thank you, I need help, ...) |
| board-settings.png | Board Settings: voice, speech rate, suggestions, camera |
| seance-start.png | Séance start: choose Spell or Follow and the follow speed |
| seance.png | Séance Spell round: the spirit's heart marks O on the wood board |
| seance-spell-j.png | Séance Spell round: the spirit marks J |
| seance-follow.png | Séance Follow round, slow: the spirit gliding across the board towards the boxed letter |
| demo.png | Skeleton demo: summon a spirit, every input mode on one small grid |
| simulator.png | Dwell simulator page: why the dwell time is 2.1 s, one chart, three tiles (58.6, worst 9.2, +0.7 s); all tables under "Show all the numbers" |

`known-issues/` holds phone-width shots (390 x 844). `mobile-board.png` and `mobile-seance.png` show the
documented reflow limit (README, "What has and hasn't been tested"): the Board and Séance scroll sideways.
They are evidence for that limit, not for the submission. `mobile-landing.png` (revision 00003) is kept as the after picture for
the landing-header fix: the header wraps at 780 px and below, and the page no longer scrolls sideways
(page width 390 px at 390 px).
