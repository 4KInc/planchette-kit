# Polish pass, November 2026: tasks

- [x] 1. Deployment readiness: dry-run the deploy script logic; Docker build, run and smoke; README live-URL
  line and `npm run check:submission`; mark input-core 18.1 to 18.3 as superseded by Cloud Run.
- [x] 2. Judges without a webcam: a no-camera line above the fold (landing, Board, Séance); camera-failure
  messages point to mouse dwell and keyboard scanning; camera-denied e2e; input-core 14.9.
  Done and verified, except input-core 14.9: its test and setup are in place but it skips (no face clip in
  test-media/), so 14.9 stays unticked. The mouse mode selects by click (there is no mouse dwell), so the
  copy and tests say click.
  Follow-up after review: the Board and Séance first-run hints are back to their original text (the longer text
  overflowed the Status panel from 1071 to 1230 px on the Board and 1051 to 1210 px on Séance). No place in the
  wide Board layout is free (the largest empty band in its side column is 16 px at 1280 and 1366 px), and
  Séance's free band is used by the ?rec=1 panel and changes with the status line, so the one-sentence
  no-camera line shows only at 700 px and below on both. The landing page's hint keeps the no-camera sentence.
  Layouts re-exported byte-identical and both gates rerun with the same numbers as docs/board-gate.md and
  docs/seance-gate.md. axe e2e at 1100, 1180 and 1280 px on the Board and Séance.
- [x] 3. Present it as a skeleton: README section "One skeleton, two apps"; test that `minimal.ts` compiles
  and stays within 25 lines.
- [x] 4. Evidence and honest limits in the README: "Why 2100 ms", "What has and hasn't been tested",
  "Who it is for" and "What it is not".
- [x] 5. `?rec=1` recording panel on the Board and Séance, with tests and one README line.
- [x] 6. `docs/kiro-usage.md` in the judges' order, linked from the README.
- [x] 7. Tidy the specs: do each small unchecked task or mark it "not done: <reason>".
- [x] 8. Drafts, not published: `docs/devpost-draft.md`, `docs/blog-outline.md`, `docs/video-shot-list.md`.
- [x] 9. Fresh-clone check, then `docs/polish-report-2026-11-30.md` and the journal line.
