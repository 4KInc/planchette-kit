# Blog outline (draft, not published)

Working title: "Choosing a dwell time from data: building Planchette Kit for the Kiroween 2026 hackathon"

1. **Opening.** Most web apps assume a mouse or a touchscreen. Some people point with their head and select by
   holding still (dwell), or use a single switch. Source: WAI, Diverse Abilities and Barriers: Physical
   (https://www.w3.org/WAI/people-use-web/abilities-barriers/physical/).
2. **What Planchette Kit is, and is not.** A developer toolkit for the Kiroween 2026 hackathon, Skeleton Crew
   category. Not a medical device, not an AAC assessment, not tested with real users. The input layer is not new
   (Project Gameface, Camera Mouse, OS head tracking); the simulator and the Kiro power are the new part.
3. **The planchette theme is the function.** An Ouija planchette rests on a letter to choose it: a dwell-select
   letter board.
4. **One skeleton, two apps.** The skeleton's parts; the Board and Séance; `minimal.ts` in 15 lines. Diagram from the
   README.
5. **The accident problem.** Dwell selects whatever the pointer rests on, including what you are only reading.
   Principle 1: never select something the person did not mean.
6. **The simulator.** Six simulated users from published group averages, driving the real engine through the
   public API. Why the engines must be deterministic (time passed in, timings from the profile).
7. **The finding.** 1400 ms: 52.1 / 50.6 / 58.6 / 57.6 accidental selections per 100 intended for the
   reads-while-pointing user. The multi-seed rule. 2100 ms passes (worst 9.2). Source: docs/board-gate.md. On
   Séance, most remaining accidents are pass-over, not reading pauses (journal, 1 Dec 2026).
8. **Building it with Kiro.** Specs and the steering review that added the camera-failure requirement; the
   steering rule that kept engines deterministic; hooks; the simulator as an MCP server; property tests that found
   real bugs (gesture freeze clamp, simulator centre). Source: docs/kiro-usage.md.
9. **The power.** "Check my layout for accidental selections" in any Kiro project. Install steps.
10. **Without a camera.** Mouse click and Space switch scanning; the camera-failure message; the e2e tests that check it.
11. **Honest limits.** No real-user testing yet, no fatigue or lighting tests, Follow rounds outside the gate,
    sideways scrolling on narrow windows. Expert review: TODO(owner).
12. **Close.** A foundation for making the web work without hands, and what is next (real-user testing with
    therapists, reflow, the npm package in docs/npm-package-plan.md).
