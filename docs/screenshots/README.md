# Screenshots

Taken from the live site (https://planchette-kit-lwmxdereeq-uc.a.run.app) on 1 Dec 2026,
Cloud Run revision planchette-kit-00002-w8v. 1366 x 768 CSS pixels at 2x, Chromium, no camera.

| File | What it shows |
| --- | --- |
| landing.png | Landing page: "Point. Hold. Select." hero and the four entry cards |
| board.png | Board, Mouse mode, message "I want help"; core words in the AAC colour key |
| board-rec.png | Board with `?rec=1`: the recording panel (time since first selection, selections, undo/delete, mode) |
| board-scan.png | Board in Switch scanning after one Space press: the first row group highlighted |
| board-spell.png | Board Spell view, "hello" typed letter by letter, with word suggestions |
| board-phrases.png | Board Phrases page (Yes, No, Thank you, I need help, ...) |
| board-settings.png | Board Settings: voice, speech rate, suggestions, camera |
| seance-start.png | Séance start: choose Spell or Follow and the follow speed |
| seance.png | Séance Spell round: the spirit's heart marks F on the wood board |
| seance-spell-j.png | Séance Spell round: the spirit marks J |
| seance-follow.png | Séance Follow round: the spirit moving slowly across the board |
| demo.png | Skeleton demo: summon a spirit, every input mode on one small grid |
| simulator.png | Dwell simulator page: the Board and Séance gates and the 1400 vs 2100 ms cost |

`known-issues/` holds phone-width shots (390 x 844) that show the documented reflow limit
(README, "What has and hasn't been tested"): the Board and Séance scroll sideways. (The landing header overlap in `mobile-landing.png` is fixed in the source after revision 00002: the header wraps at 780 px and below, and the page no longer scrolls sideways; the picture shows the earlier state.)
They are evidence for that limit, not for the submission.
