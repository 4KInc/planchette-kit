# Video shot list (2:50, draft)

**Viewport.** Record the Board and Séance at a 1920 x 1080 CSS viewport. On the owner's Retina Mac (about 1728 CSS px
wide) that means Chrome zoom 90%. Below that width the `?rec=1` panel has no free band in the Board's side column; since 1 Dec 2026 it then
shows its one-line form under the status text in the rest area and covers nothing (the full two-line panel shows at
1920 x 1080). Check the zoom before each take: the Board's core grid should fill the
height with no scroll bar.

**Honesty rules for every shot.** Use no cuts inside the head-only message (0:50). Don't speed it up. Keep `?rec=1`
visible so the time and the Undo count show. Never say or show that the kit was tested with real users, and keep the
not-a-medical-device line in frame on the Board.

| Time | Shot | Page and URL flags | Input mode | What must be visible |
| --- | --- | --- | --- | --- |
| 0:00–0:20 | **The problem**, spoken over the Board. Line: "Most web apps assume you can use a mouse or a touchscreen." | `/board/` (no flags), still frame | none (camera off) | The whole Board at 1920 x 1080; the "not a medical device" line in the side column |
| 0:20–0:50 | **The skeleton.** Four quick beats on the same page: head pointer, dwell ring filling, face-gesture switch (jaw open), switch scanning with Space | `/demo/` | Head + dwell, then Head + gesture, then Switch scanning (choose each in the Input mode control) | "Camera on" in the header; the pointer following the head; the dwell ring; a gesture selection; the scan highlight moving and Space selecting |
| 0:50–1:35 | **The centre of the video: a real message composed head-only on the Board.** A carer clicks Start camera (and Calibrate, if wanted), then only the head is used. Compose a short message from core words and Spell, use Undo once, then Speak | `/board/?rec=1` | Head + dwell (default 2100 ms) | The `?rec=1` panel (time since first selection, selections, Undo or delete, input mode) for the whole take; the dwell ring on each target; the Message bar; the spoken output (the Board speaks with the browser's speech, no sound switch) |
| 1:35–2:00 | **The same skeleton running Séance.** One Spell round, then a few seconds of Follow | `/seance/?rec=1` | Head + dwell | The Start view (choose Spell, Begin); the planchette gliding; letters selected; then Change round, Follow, a few seconds keeping the pointer on the moving planchette |
| 2:00–2:35 | **The power in Kiro.** Prompt: "check my layout for accidental selections" | Kiro IDE with the `planchette` power installed, in this repository | n/a | `check-dwell-layout` loading; the sweep running through `power-planchette-dwell-sim`; the real result table and the PASS line (expected: worst 9.2 on spell-1920, as in `docs/board-gate.md`). Show the real output only, not a mock-up |
| 2:35–2:50 | **Close on the honest limits.** Line: "Not yet tested with real users. Not a medical device. A foundation for making the web work without hands." | README "What has and hasn't been tested" table, or a title card with the same words | n/a | The not-tested rows; the repository link; the live URL (after deploy) |

Notes:

- The mouse selects by click: there is no mouse dwell. If a shot needs the mouse (carer setup), say "mouse click".
- Follow is outside the simulator gate (moving targets). Don't show gate numbers over the Follow shot.
- Séance's sound is off until "Sound off" is pressed; turn it on before 1:35 if it is wanted. The Board has no sound switch: Speak uses the browser's speech output.
