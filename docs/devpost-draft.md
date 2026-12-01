# Planchette Kit (Devpost draft, not published)

Most web apps assume you can use a mouse or a touchscreen. Many people cannot. W3C's Web Accessibility
Initiative lists the tools people with physical disabilities use instead: head pointers, switches "operated by
foot, shoulder, sip-and-puff, or other movements", and other hands-free approaches. It also lists their barriers,
such as time limits and missing keyboard support
([WAI, Diverse Abilities and Barriers: Physical](https://www.w3.org/WAI/people-use-web/abilities-barriers/physical/)).

Planchette Kit is a developer toolkit for making a web app work with those inputs. It is not a medical device, not
a replacement for an AAC system assessed by a speech-language therapist, and not yet tested with real users.

## One skeleton, two apps

`skeleton/` is a framework-free TypeScript template. It provides head pointing with dwell selection, a face-gesture
switch (jaw open or brow raise), single-switch scanning, a mouse fallback and a calibration profile, behind one
input interface. The engines are deterministic, and every timing comes from the person's profile.

Two very different apps use it:

- **The Board**: a calm communication board with a fixed core-word grid, spelling, quick phrases and spoken output.
- **Séance**: a Halloween practice game. A spirit spells a message on an Ouija-style board, and you select each
  letter.

Adding the kit to another page takes 15 lines of code (`skeleton/examples/minimal.ts`). Head trackers that drive a
cursor already exist (Project Gameface, Camera Mouse, the head tracking built into operating systems). The input
layer is not the new part. What is new is aimed at the app developer.

## Why 2100 ms: evidence, not a guess

The dwell simulator (`tools/dwell-sim-mcp`) drives the skeleton's real engine with six simulated users built from
published group averages. At the old 1400 ms default, the "reads while pointing" user made 52.1 / 50.6 / 58.6 /
57.6 accidental selections per 100 intended on the Board's four layouts. The gate is at most 10 per 100 on every
layout, for the worst of seeds 1 to 10. 2000 ms failed (12.7). 2100 ms is the smallest tested value that passes,
with a worst case of 9.2 (`docs/board-gate.md`). Séance passes the same gate at 2100 ms on six layouts (worst 8,
`docs/seance-gate.md`). These are models, not people.

## The Kiro power

`power-planchette/` packages the simulator (three MCP tools: `list_users`, `simulate`, `compare`) and three skills.
In Kiro, a developer asks "check my layout for accidental selections". Kiro exports the page's targets, runs the six
users over ten seeds and applies the same gate. Checked in Kiro IDE on 28 Nov 2026.

## Privacy

Everything runs on the device. MediaPipe's WASM and model files are served from the site itself. The library is
pinned to 0.10.35, because later versions send usage statistics, and `skeleton/test/mediapipe-privacy.test.ts`
fails if a network call appears. The Content-Security-Policy allows only the site's own origin
(`deploy/nginx.conf`), and property tests on the Board and Séance check for network calls
(`no-network.props.test.ts`). No accounts, analytics or server.

## What has and hasn't been tested

Tested:

- unit and property tests: 2,260 in total (skeleton 824, simulator 769, Board 389, Séance 278);
- the simulator gates;
- axe, keyboard and switch-scanning end-to-end tests in Chromium, including with the camera refused;
- smoke tests under the production CSP;
- the power in Kiro IDE.

Not tested:

- real users with motor impairments (none yet);
- the face-gesture switch across lighting and cameras;
- long-session fatigue;
- Séance's moving-target Follow rounds, which are outside the simulator gate.

Narrow windows scroll sideways (WCAG 1.4.10 Reflow not met).

## How it was built with Kiro

Six specs, steering that makes "engines never read the clock" a rule, three hooks, and the simulator as a
workspace MCP server. The input-core spec review
added the camera-failure requirement before any code was written. fast-check found real bugs, for example a
gesture-freeze position that was not clamped when the screen shrank. Details: `docs/kiro-usage.md`.

## Links

- Live: LIVE_URL TODO(owner)
- Code: https://github.com/4KInc/planchette-kit
- Video: TODO(owner)

## Category: Skeleton Crew

A planchette, the pointer on an Ouija board, is a dwell-select letter board: it rests on a letter, and that letter
is chosen. So the theme is also the function, and the same skeleton runs a serious communication board and a
spooky game.
