# Polish pass, November 2026: requirements

## Goal
Raise all five equally weighted Kiroween 2026 scores (Impact, Kiro implementation, Design,
Innovation, Presentation) for the Skeleton Crew category. Close every gap a Stage One pass/fail
check could catch. Show the accessibility claims working instead of describing them.
Deadline: 4 Dec 2026, 2:00 PM PT. Polish and evidence only. The one new feature allowed is the
`?rec=1` recording panel (task 5).

## Constraints
1. Do not change engine behaviour, the 2100 ms dwell default, gate rules, simulator models or
   published gate numbers. If a change would move a number in `docs/board-gate.md` or
   `docs/seance-gate.md`, stop and tell the owner.
2. Follow `.kiro/steering/`, especially `accessibility.md` and `product.md`. Never claim the
   input layer itself is new. Keep "not a medical device, not an AAC assessment" prominent.
   Present the project as a developer toolkit, not clinically validated AAC.
3. `npm test` passes after every task. `power-planchette/dwell-sim-mcp.mjs` is generated: run
   `npm run bundle:power` if its sources change; never hand-edit it.
4. No new runtime dependencies. The CSP stays as it is (own origin, `'wasm-unsafe-eval'`, no
   `blob:`). Nothing new leaves the browser.
5. Every claim is sourced to a file, test or commit in this repo, or to an external page that was
   actually opened. Otherwise it reads `TODO(owner): verify`. There has been no testing with real
   users, and the text says so wherever validation comes up.
6. One dated line in `docs/kiro-journal.md`: "Polish pass in Kiro: <summary>".
7. One small commit per task. No push, no deploy.
8. Stop and report after task 3 and after task 6.
