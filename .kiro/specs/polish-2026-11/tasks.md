# Polish pass, November 2026: tasks

- [x] 1. Deployment readiness: dry-run the deploy script logic; Docker build, run and smoke; README live-URL
  line and `npm run check:submission`; mark input-core 18.1 to 18.3 as superseded by Cloud Run.
- [x] 2. Judges without a webcam: a no-camera line above the fold (landing, Board, Séance); camera-failure
  messages point to mouse dwell and keyboard scanning; camera-denied e2e; input-core 14.9.
  Done and verified, except input-core 14.9: its test and setup are in place but it skips (no face clip in
  test-media/), so 14.9 stays unticked. The mouse mode selects by click (there is no mouse dwell), so the
  copy and tests say click.
- [x] 3. Present it as a skeleton: README section "One skeleton, two apps"; test that `minimal.ts` compiles
  and stays within 25 lines.
- [ ] 4. Evidence and honest limits in the README: "Why 2100 ms", "What has and hasn't been tested",
  "Who it is for" and "What it is not".
- [ ] 5. `?rec=1` recording panel on the Board and Séance, with tests and one README line.
- [ ] 6. `docs/kiro-usage.md` in the judges' order, linked from the README.
- [ ] 7. Tidy the specs: do each small unchecked task or mark it "not done: <reason>".
- [ ] 8. Drafts, not published: `docs/devpost-draft.md`, `docs/blog-outline.md`, `docs/video-shot-list.md`.
- [ ] 9. Fresh-clone check, then `docs/polish-report-2026-11-30.md` and the journal line.
