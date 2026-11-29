# Design: Séance (second app on the template)
## Overview
Séance is a plain-DOM, plain-TypeScript app (no framework, per tech.md) built on one
`Planchette` instance from `@planchette/skeleton`. Its game logic is pure and has no DOM:
the Round state machine, the Support (adaptation) state machine, the Message chooser, the
Summary figures, the Carry to the Board's storage, and the sound plan. A thin DOM layer
draws the board and registers targets. The input bar (mode selector, Start camera, Settings,
first-run hint, rest area, Cancel, Undo) is the Board's, moved into the skeleton's `./ui` entry
point and shared (see "Shared input controls").
Séance imports nothing from `apps/board`. It reads two things from the Board as *data*:
the shape of the Board's stored settings (copied, then pinned by a contract test, see "Carry")
and the offensive-word list (read by one test). If something should be shared later, it goes
into the skeleton's public API (structure.md), not across apps (Notes, item 3).
**Amendment of 28 Nov 2026 (awaiting review): the planchette and Follow rounds.** The added sections are
"Amendment (28 Nov 2026): the planchette and Follow rounds" (with "Moving targets and the dwell engine"),
Properties 19 to 24, and the rows marked *(Amended)* below. Where an older paragraph disagrees (the corner glyph in
"Marker and support", one screen in the table below, "Storage holds the Profile only"), the amendment is current.
Nothing in the skeleton changes.
Design choices, with the alternatives considered:
| Choice | Alternative | Why this one |
| --- | --- | --- |
| *(Amended)* Three views on one page: Start, board, Summary | Menus, level select | The Start view is the only new view. It has seven targets and no Round, so a wrong choice costs one press and is shown |
| *(Amended)* Follow: the planchette is the one moving target, `rest-area` while it moves and `default` only in its hold, with a fresh id per hop | `default` all the time; one id; change the engine | Measured (below): a `default` target that moves under the pointer selects mid-glide, and a reused id can fail to start a new stay. The fresh id and the role switch need no engine change and make the hold start from zero at arrival |
| *(Amended)* Follow's letters are not targets | Keep the letters as targets with the planchette over them | The pointer follows the planchette across other letters, and registered letters would dwell-select under it. Removing them leaves one selectable board target |
| *(Amended)* Lost: the pointer is not on the planchette `catchUpMs` after it arrived; it is the Miss | Score the time off the planchette during travel | Travel is a tracking skill we do not want to score. A planchette that waits, and a count that only informs Support, keep "never punishes" |
| *(Amended)* Speed support is a factor on the chosen speed, by Support level | Step down slow, medium, fast | At the default, `slow`, nothing is below. A factor lowers `slow` too and is one rule for all three |
| One screen: the board, replaced by the Summary at round end | A separate menu, level select, score screen | Fewer targets to mis-select, nothing to navigate, fits the "keep it small" budget |
| Alphabetical board, 7 × 6 | The Board's frequency-order letter grid (6 × 5) | A new player searches for a letter; alphabetical is the order they know. The 7-column grid keeps the Board's 848 px left column and 96 px rows, so the same page envelope fits |
| No score, no timer, no fail state | Stars, streaks, a timer | Principle 1 and "never punishes". The Summary reports figures without judging them |
| Support level as a small state machine in its own file | Folding it into the Round | The Round must stay a plain counter. Adaptation is a separate rule with its own properties |
| Suggestion applied only by an explicit press | Auto-raise the dwell | Principle 4 (adapt to the person) and "never select something not meant": a silently slower dwell would change the person's setup |
| Carry writes the Board key only on a press, preserves all other fields, refuses a record it cannot read | Overwrite the key with a fresh record | The Board reads the whole record or falls back to defaults. A partial or fresh write would erase the person's other settings |
| Controls moved into `skeleton/ui` and shared by the Board and Séance (user decision) | Copy and trim the Board's | A copy would drift. The move is done first, with the Board's tests as the proof that nothing changed |
## Architecture
```
apps/seance/src/
  main.ts              entry: creates the Planchette, wires the DOM layer, saves the Profile,
                        exposes window.planchetteSeance = { planchette }
  spirit-messages.ts   pure: the bundled word list, Message type, pickMessage(seed, n, previous)
  round.ts             pure: createRound, stepRound(state, input, now), cloneRound
  support.ts           pure: createSupport, stepSupport(state, input, now), cloneSupport, SEANCE_CONFIG
  summary.ts           pure: summarise(round, context), canOfferCarry(...)
  board-link.ts        pure + storage: readBoardDwell, carryDwellToBoard, undoCarry
  seance-storage.ts    pure + storage: readSeanceProfile, writeSeanceProfile (corrupt -> default)
  seance-layout.ts     pure: the fixed cell table, extent arithmetic, arrival guard
  follow-speed.ts      pure (new): FOLLOW_CONFIG, effectiveSpeed, glideMs, stepPauseMs
  follow.ts            pure (new): createFollow, stepFollow(state, input, now), cloneFollow (the hop machine)
  round-type.ts        pure (new): RoundType, FollowSpeed, effectiveRoundType(saved, mode)
  planchette-art.ts    (new) the inline-SVG path and window; builds the one <svg> element
  seance-start-dom.ts  (new) draws the Start view and registers its targets
  sound-plan.ts        pure: which tones to play for an event, with the limits
  sound.ts             thin Web Audio wrapper (creates the AudioContext on first "on")
  messages.ts          every user-facing string, one file (structure.md)
  seance-dom.ts        the only file that registers board and summary targets; draws the page
  seance-settings-dom.ts  Settings dialog (Dwell time, start camera on load, Calibrate, About)
apps/seance/seance.css   every colour as a custom property; no inline styles
seance/index.html        static markup, same Content-Security-Policy as the Board
apps/seance/test/        unit, property, e2e (names in "Testing strategy")
```
Engine-style files export `step…(state, input, now)` that updates a small state object in
place and returns events, plus a `clone…` function for tests, as tech.md requires. They never
read a clock, `Math.random`, the DOM or storage. The DOM layer reads `performance.now()` once
per Round start and passes it in; every later time is the skeleton's own `select.detail.now`
(same clock, as the Board's `settings-gate.ts` already relies on).
### State ownership
- **Planchette** owns pointer, dwell, scan, calibration, Profile and camera state.
- **`RoundState`** (`round.ts`) owns one Round's progress and counts. A new object per Round.
- **`SupportState`** (`support.ts`) lives for the page's life: Support level, streaks, the
  open Suggestion, whether one was offered this Round.
- **`seance-dom.ts`** owns the view (`'play' | 'summary'`), the page seed and Round number,
  the last Summary, the last Carry's undo record, and `modeChangedDuringRound` (set by a
  `mode-change` event while a Round is playing, cleared at Round start). It is the only DOM-touching, stateful
  module.
- **Storage** holds the Séance Profile and the two preferences (Round type, Follow speed), and the Board
  key after a Carry.
- **`FollowState`** (`follow.ts`, new) owns one Follow Round's planchette: hop id, phase, position, timings
  and the Lost flag. A new object per Round. `seance-dom.ts` owns the `requestAnimationFrame` loop that
  passes `now` and the pointer's on/off result into it.
- **Preferences** (`roundType`, `followSpeed`) live in `seance-dom.ts` and are saved when they change.
### Why the logic is separable from the DOM
Every property in "Correctness properties" is phrased over the pure modules, or over a fake
host that records `registerTarget`/`updateTarget`/`unregisterTarget` calls (as the Board's
Property 1 does). `seance-dom.ts` is covered by Playwright and axe-core, which check real
positions and accessibility.
## Components and interfaces
### `spirit-messages.ts`
```typescript
export type MessageKind = 'word' | 'answer' | 'farewell';
export interface Message {
  readonly id: string;               // 'word-moth', 'answer-yes', 'farewell-goodbye'
  readonly kind: MessageKind;
  readonly text: string;             // 'MOTH', 'YES', 'GOODBYE'
  readonly steps: readonly string[]; // target ids: ['letter-m','letter-o','letter-t','letter-h']; ['yes']; ['goodbye']
}
export const WORDS: readonly string[];          // the list below
export function pickMessage(seed: number, roundNumber: number, previousId: string | null): Message;
```
**The list** (32 words, written for this project; single common English words chosen by
hand):
- 3 letters: OWL BAT FOG OAK FOX JAR ZEN
- 4 letters: MOTH MIST DUSK CROW LAMP STAR WIND BIRD STAY CALM HIVE
- 5 letters: GHOST RAVEN EMBER SHADE WITCH MAGIC QUIET LIGHT
- 6 letters: CANDLE SPIDER LISTEN SILENT WINDOW SHADOW

Checked with a script against Requirement 14 (the first draft had MOON, which has a double O; it became MOTH): all A to Z, no adjacent repeated letter, every letter
of the alphabet appears (Q in QUIET, J in JAR, X in FOX, Z in ZEN, V in RAVEN, Y in STAY), none
of them offensive; the test re-checks all of it, including the Board's exclusion list.
`pickMessage(seed, n, previousId)`:
- `n` counts Rounds from 1. If `n % 4 === 0`, the Message is an answer or the farewell,
  chosen by `((n / 4) - 1) % 3`: 0 gives YES, 1 gives NO, 2 gives GOODBYE.
- Otherwise it is a word. Round 1 draws from the 3-letter words only (a warm-up). Other
  Rounds draw from all words except `previousId`'s.
- The draw uses a small inline `mulberry32` PRNG seeded with `(seed + n × 0x9E3779B1) >>> 0`
  (no dependency, no `Math.random`). The page calls `crypto.getRandomValues` once for the
  seed, in `main.ts`, not here.
### `round.ts`
```typescript
export type RoundStatus = 'playing' | 'complete' | 'stopped';
export interface RoundState {
  readonly message: Message;
  status: RoundStatus;
  index: number;       // Hits standing; the current Step is message.steps[index]
  startedAt: number;
  endedAt: number;     // -1 until the Round ends
  lastAt: number;      // last accepted timestamp; starts at startedAt
  stepShownAt: number; // when the current Step became the next target
  hits: number;        // Hits ever made (Taken back ones included)
  misses: number;
  takenBack: number;
  readonly stepMs: number[]; // per Step, ms from shown to Hit; -1 = none standing
}
export type RoundInput =
  | { type: 'select'; target: string }  // a Board target
  | { type: 'undo' }
  | { type: 'stop' };
export type RoundEvent =
  | { type: 'hit'; target: string; index: number; ms: number }
  | { type: 'miss'; target: string; expected: string }
  | { type: 'undone'; index: number }
  | { type: 'complete' }
  | { type: 'stopped' };
export function createRound(message: Message, now: number): RoundState;
export function stepRound(state: RoundState, input: RoundInput, now: number): RoundEvent[];
export function cloneRound(state: RoundState): RoundState;
```
Rules, in the order they apply:
1. If `status !== 'playing'`, return `[]` (absorbing).
2. `stop` is always accepted: `status = 'stopped'`, `endedAt = max(now, lastAt)`, event
   `stopped`. This is what makes "a Round always ends" true whatever the timestamps.
3. For `select` and `undo`, if `now <= lastAt`, return `[]` (Requirement 2 AC 2). Otherwise
   `lastAt = now`.
4. `select` of `steps[index]`: `stepMs[index] = now - stepShownAt`, `index++`, `hits++`,
   `stepShownAt = now`, event `hit`. If `index === steps.length`, `status = 'complete'`,
   `endedAt = now`, and a `complete` event follows.
5. `select` of any other target: `misses++`, event `miss`. No other change.
6. `undo` with `index > 0`: `index--`, `stepMs[index] = -1`, `takenBack++`, `stepShownAt = now`,
   event `undone`. With `index === 0`: `[]`. `hits` is not decremented: it counts selections,
   so a selection is never counted twice and never uncounted.
The Summary's "letters" is `index` (Hits standing), not `hits`.
The Round's time is `endedAt - startedAt`.
### `support.ts`
```typescript
export const SEANCE_CONFIG = {
  strongCueAfterMisses: 2,   // Misses in a row for level 1
  suggestAfterMisses: 4,     // Misses in a row for level 2 and the Suggestion
  calmAfterHits: 3,          // Hits in a row to drop one level
  suggestedDwellStepMs: 300, // Suggestion = current dwell + this, on the 50 ms step, capped
  dwellMinMs: 400, dwellMaxMs: 3000, dwellStepMs: 50, // the Profile's dwellTime range and Settings step
} as const;
export interface SupportState {
  level: 0 | 1 | 2;
  missStreak: number;
  hitStreak: number;
  offeredThisRound: boolean;
  suggestion: { ms: number } | null;  // open until answered or the Round ends
}
export type SupportInput =
  | { type: 'round-start' }
  | { type: 'hit' }
  | { type: 'miss'; dwellMs: number; dwellApplies?: boolean }
  | { type: 'round-end' }
  | { type: 'accept' }
  | { type: 'dismiss' };
export type SupportEvent =
  | { type: 'level'; level: 0 | 1 | 2 }
  | { type: 'suggest'; ms: number }
  | { type: 'apply-dwell'; ms: number }   // the DOM calls setProfile({ dwellTime: ms }) and saves
  | { type: 'suggestion-closed' };
export function stepSupport(state: SupportState, input: SupportInput, now: number): SupportEvent[];
```
(`now` is in the signature for the shared shape and is not used.)
Rules:
- `round-start`: `missStreak = hitStreak = 0`, `offeredThisRound = false`. Level and an open
  Suggestion carry over.
- `round-end`: close an open Suggestion (`suggestion-closed`); nothing else.
- `miss`: `missStreak++`, `hitStreak = 0`. `target = missStreak >= suggestAfterMisses ? 2 :
  missStreak >= strongCueAfterMisses ? 1 : 0`. `level = max(level, target)`. If `missStreak >=
  suggestAfterMisses`, no Suggestion is open, `!offeredThisRound`, `dwellApplies !== false` (the page
  passes `mode === 'head + dwell'`) and `dwellMs < dwellMaxMs`,
  open one: `ms = min(dwellMaxMs, ceil((dwellMs + suggestedDwellStepMs) / dwellStepMs) × dwellStepMs)`,
  set `offeredThisRound`, emit `suggest`.
- `hit`: `missStreak = 0`, `hitStreak++`. When `hitStreak >= calmAfterHits`: `level = max(0,
  level - 1)`, `hitStreak = 0`.
- `accept` with an open Suggestion: emit `apply-dwell`, clear it. `dismiss`: clear it, emit
  `suggestion-closed`. Without an open Suggestion both do nothing.
Nothing in this file changes the dwell by itself: `apply-dwell` is only an event the DOM acts on,
and it is emitted only for `accept`.
Why `level` never falls on a Miss: the only `level` assignment in the `miss` branch is
`max(level, target)`; the only decrease is in the `hit` branch. Property 4 checks it over
generated sequences instead of trusting this paragraph.
### `summary.ts`
```typescript
export interface SummaryData {
  readonly completed: boolean;
  readonly spelled: string;          // letters standing, e.g. 'MO'; whole text if complete
  readonly letters: number; readonly steps: number;
  readonly seconds: number;          // (endedAt - startedAt) / 1000, one decimal
  readonly misses: number; readonly takenBack: number;
  readonly dwellMs: number; readonly mode: InputMode;
}
export function summarise(round: RoundState, context: { dwellMs: number; mode: InputMode }): SummaryData;
export function canOfferCarry(round: RoundState, context: { mode: InputMode; modeChangedDuringRound: boolean; boardReadable: boolean }): boolean;
```
`canOfferCarry` is `round.status === 'complete' && mode === 'head + dwell' && !modeChangedDuringRound
&& boardReadable` (Requirement 5 AC 1). "Measured" in the brief means *the dwell time the person
actually used in this round*, not an estimate of the best value (Notes, item 2).
### `board-link.ts`
The Board's stored value for `planchette-board:settings` is `{ version: 1, profile, board }` where
`profile` is a record and `board` holds `predictionSlotCount` (number), `voiceURI` (string),
`speechRate` (number) and `filterOffensiveWords` (boolean). The Board's reader
(`readSettings`) accepts the record only if all of that holds; otherwise it falls back to its
defaults and the person's saved profile is lost on its next save. So the Carry must never write
a partial record.
```typescript
export const BOARD_KEY = 'planchette-board:settings';
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type BoardRead =
  | { state: 'none' }                                    // key missing
  | { state: 'ok'; dwellMs: number | null; raw: string } // valid record; dwellMs null if profile has none
  | { state: 'unreadable' };                             // present but not a valid record, or storage failed
export function readBoard(storage: StorageLike | undefined): BoardRead;
export interface CarryRecord { readonly previousRaw: string | null; readonly writtenRaw: string; readonly dwellMs: number }
export type CarryResult = { ok: true; record: CarryRecord } | { ok: false; reason: 'unreadable' | 'storage-failed' };
export function carryDwellToBoard(storage: StorageLike | undefined, dwellMs: number): CarryResult;
export type UndoResult = 'restored' | 'changed-since' | 'storage-failed';
export function undoCarry(storage: StorageLike | undefined, record: CarryRecord): UndoResult;
```
- `carryDwellToBoard`: `dwell = clamp(round(dwellMs / 50) × 50, 400, 3000)`. `readBoard`: `unreadable`
  returns `{ ok: false }` and writes nothing. `none` writes `{ version: 1, profile: { dwellTime },
  board: <the four Board defaults, as literals> }`. `ok` parses the stored JSON, sets
  `profile.dwellTime`, and re-serialises with every other field untouched.
- `undoCarry` restores `previousRaw` (or `removeItem` when it was `null`) only if the current raw
  value still equals `writtenRaw`; if the Board's settings changed since, it returns
  `'changed-since'` and writes nothing, so Undo never overwrites a later change.
- All storage access is in try/catch.
- **Contract test** (`board-link.contract.test.ts`): the one test that imports from the Board's
  source (`readSettings` from `apps/board/src/board-storage.ts`, a test file, outside the
  skeleton import boundary). It writes with `carryDwellToBoard` into an in-memory storage and
  asserts the Board's reader returns `usedDefault: false` with the carried dwell time, for both
  the `none` and the `ok` paths. If the Board's schema changes, this fails first.
### `seance-storage.ts`
`KEY_SEANCE = 'planchette-seance:settings'`, value `{ version: 1, profile: Partial<Profile> }`.
`readSeanceProfile(storage)` returns `{ profile, usedDefault }` and never throws: missing key, bad
JSON, a non-object, a wrong `version` or a non-object `profile` all return `{ profile: {},
usedDefault: true }`. `writeSeanceProfile` swallows a storage failure. Same behaviour as the Board's
`readJSON`/`writeJSON`, in about 30 lines of Séance's own.
`resolveInitialProfile(result)` returns `{ dwellTime: 2100 }` when `usedDefault`, else the saved
profile unchanged (Requirement 8 AC 4), as the Board's does.
### `seance-layout.ts`
```typescript
export interface Cell { readonly id: string; readonly row: number; readonly col: number; readonly colSpan: number; readonly kind: 'letter' | 'word' | 'decor' }
export const BOARD_CELLS: readonly Cell[]; // 29 targets + 5 decorative cells, per the "Game board" table
export const COLUMNS = 7, ROWS = 6;
export function boardExtent(targetSize: number, gap: number, gridWidth: number): { cellW: number; width: number; height: number };
export function insideRect(point: { x: number; y: number }, rect: Rect): boolean;
export function guardedTargets(ids: readonly string[], rects: ReadonlyMap<string, Rect>, pointer: { x: number; y: number } | null): { register: string[]; held: string[] };
```
`guardedTargets` is the arrival guard: with a known pointer, a target whose rect contains it goes
in `held`; the others in `register`. With `pointer === null` all register. The DOM calls it when
the view changes and again on each `pointer-move` while any target is held (cheap: at most a few
targets, no allocation beyond the two small arrays when something is held).
Fixed table ids: `letter-a` to `letter-z`, `yes`, `no`, `goodbye`; decorative cells have ids
`decor-*` and are never registered.
### `sound-plan.ts` and `sound.ts`
```typescript
export const SOUND_LIMITS = { maxGain: 0.12, minFadeS: 0.02, maxToneS: 0.6, minGapS: 0.15 } as const;
export interface Tone { readonly freq: number; readonly startS: number; readonly durS: number; readonly gain: number }
export type SoundEvent = 'hit' | 'complete';
export function planSound(event: SoundEvent, lastToneEndS: number, nowS: number): Tone[];
```
`hit`: one sine tone, 392 Hz, 0.25 s, gain 0.08, starting at `nowS`. `complete`: two sine tones, 392 Hz
then 523 Hz, 0.3 s each, gain 0.08; the first starts at `nowS`, the second at `nowS + 0.3 + minGapS`.
`planSound` returns `[]` when `nowS - lastToneEndS < minGapS`, and shifts nothing: a plan is either inside
the limits or empty. Miss, Undo and Stop play nothing.
`sound.ts` (`createSound(win)`) creates no `AudioContext` until `setOn(true)`. It schedules the tones
with `OscillatorNode` and a `GainNode` ramped in and out (`linearRampToValueAtTime`, 20 ms or
more). `setOn(false)` ramps any live gain to 0 within 20 ms and suspends the context. The wrapper is
about 40 lines and is tested with a fake `AudioContext`.
### `seance-dom.ts`
It draws the page from `BOARD_CELLS` and the Summary template, fills every `[data-text]` element
from `messages.ts`, registers targets, and runs the Round loop:
1. `select` event: if the Settings dialog is open or the event is stale (`seance-gate`), ignore.
   Route by `targetId`.
2. Board target: `stepRound`, then `stepSupport` with `hit` or `miss` (the Miss passes the current
   `getProfile().dwellTime`), then draw: spelled line, marker, level (`data-support` on `.page`),
   live-region text, sound for a `hit` or `complete`. On `complete` or `stopped`, go to the Summary.
3. Control targets: `stop` (`stepRound` with `stop`), `undo` (`stepRound` with `undo` in play;
   `undoCarry` in the Summary), `sound-toggle`, `suggest-apply` (`stepSupport` accept, then
   `setProfile`, then save), `suggest-dismiss`, `next-round`, `carry-dwell`, `camera-toggle`. A
   `cancel` event closes an open Suggestion (`dismiss`); otherwise it only resets the dwell, which
   the skeleton does itself.
4. View change: unregister the old set, compute `guardedTargets` for the new one with the last
   `pointer-move` position, register `register`, draw `held` dashed, release held targets as
   `pointer-move` events move the pointer out.
`registerTarget` rectangles come from `getBoundingClientRect()` after layout, as the Board does, and
are re-registered with `updateTarget` on resize.
### Shared input controls (`skeleton/src/ui`)
New public exports of `@planchette/skeleton/ui`, moved out of the Board with no behaviour change:
```typescript
export function mountInputControls(options: InputControlsOptions): InputControls;
export interface InputControlsOptions {
  readonly host: ControlsHost; readonly document: Document;
  readonly saveProfile: () => void; readonly firstRun?: boolean;
  readonly text: InputControlsText;   // every string; the skeleton holds none
}
export interface InputControls { setCameraOn(on: boolean): void; destroy(): void }
export function createSettingsGate(doc: Document): SettingsGate;
export function elementRect(el: HTMLElement): Rect;
export function roleOptionsOf(el: HTMLElement): { role: TargetRole } | undefined;  // data-role
export function createTargetRegistry(host, doc?): TargetRegistry;  // register/unregister/update elements
```
`mountInputControls` is `mountBoardControls` with the Board's `messages.controls` replaced by `text`
and the error text generalised. It expects the page ids the Board's page has (`mode`, `calibrate`,
`camera-status`, `controls-message`, `settings`, `settings-button`, `settings-message`, and the
`camera-toggle` target). `elementRect` and `roleOptionsOf` are the Board's `rectOf` and its role
lookup; `createTargetRegistry` adds register, unregister and re-measure over a map of ids to elements,
which Séance uses and the Board's `board-dom.ts` does not need (it calls the two helpers only, so its
`lastRects` slot-lock logic is untouched). The Board's `board-controls.ts` becomes a ten-line wrapper
that passes `messages.controls`; `settings-gate.ts` re-exports. The skeleton's `package-build` test
and `api` test list the new names.
### `seance-settings-dom.ts`
The behaviour is the Board's Requirement 13 and Requirement 6: the mode selector calls
`setMode`; the camera toggle is both a button and a target; a plain mouse click on the toggle also
works in non-mouse modes (with the same guard against a double toggle); a keyboard activation is
skipped in the two scan modes where Space is the switch; the Calibrate button is in the Settings
dialog and only works with the camera on; the first-run hint follows Board Requirement 13 AC 10 to
13. All of that is `mountInputControls`. Séance's own part is the Settings fields: Dwell time (number input, 400 to 3000, step 50, clamped on input), "Start
camera when the page opens" (checkbox), Calibrate, About (a few lines: what Séance is, the notice,
the version). The settings gate is the skeleton's `createSettingsGate`.
### `messages.ts`
All user-facing text, in one file. Wording rules: calm, friendly, no judging word (Requirement 3
AC 10). Examples: "The spirit is spelling…", "Next: L", "A longer hold may help. Try 2400 ms?",
"You stopped this round", "Accidental selections: a letter or word that was not the one the spirit
pointed to", "The Board now uses 2100 ms", and the notice: "Séance is a practice game. It is not a
medical device, not therapy, and not a replacement for an assessment by a speech-language
therapist." A test scans `messages.ts` for the judging words (wrong, fail, bad, lose, lost,
mistake, error, try harder) and for the language steering's banned stems.
## Target ids and roles
| Id | Role | Where | Registered |
| --- | --- | --- | --- |
| `letter-a` … `letter-z` (26) | `default` | board cells per the table | play view |
| `yes`, `no`, `goodbye` | `default` | board cells | play view |
| `stop` | `default` | side column, action row, column 0 | every view |
| `undo` | `undo` | action row, column 1 | every view |
| `cancel` | `cancel` | action row, column 2 | every view |
| `suggest-apply`, `suggest-dismiss` | `default` | suggestion row, columns 0 and 1 | only while a Suggestion is open; otherwise dashed placeholders at the same place |
| `camera-toggle` | `default` | camera row, column 0 | every view |
| `sound-toggle` | `default` | camera row, column 1 | every view |
| `rest-area` | `rest-area` | camera row, column 2 | every view |
| `next-round` | `default` | Summary, row 5, columns 4 to 6 | Summary |
| `carry-dwell` | `default` | Summary, row 5, columns 0 to 2 | Summary, only when offered (Requirement 5 AC 1); otherwise a text in its place |
**Amendment: ids by view.**
| Id | Role | Where | Registered |
| --- | --- | --- | --- |
| `type-spell`, `type-follow` | `default` | Start view, round-type row | Start view (`type-follow` only in a mode with a pointer) |
| `speed-slow`, `speed-medium`, `speed-fast` | `default` | Start view, speed row | Start view |
| `begin` | `default` | Start view, bottom | Start view |
| `change-round` | `default` | Summary, bottom row, middle slot | Summary |
| `spirit-<n>` | `rest-area` while paused or travelling, `default` in the hold | Follow Round, board | Follow Round: exactly one, a new id at each hop |
In a Follow Round the 29 Board ids are not registered. In a Spell Round the planchette is not a target.
`stop`, `undo`, `cancel`, `sound-toggle`, `camera-toggle` and the rest area are registered in every view, the Start view included.
No target auto-repeats (`autoRepeat: false` for all). Scan order: the skeleton's reading-order
default (no order passed).
## Views and viewport layout
Two views share the page. The page is two columns, as the Board's: the left column holds the
spelled-so-far line (80 px high, 48 px text, one line, scrolls inside if longer) over the board
or the Summary; the right column is the side column.
**Scaling.** The page is the Board's two-column page with no prediction strip, so it uses the same fit,
now shared from the skeleton (`renderedCellSize(profileSize, gap, 0, viewport, 80)`; the Board's
`board-scale.ts` re-exports it and its tests did not change). The page applies the result as
`--target-size` and `--target-gap` on the root; the grid is `8s + 5g` wide, so cells are `(8s - g) / 7`
wide and `s` high, and every target rectangle is read back from the page, not computed.
**Arithmetic at 1366 x 768 with the default sizes (s = 96, g = 16):**
- Horizontal: 12 + 848 + 16 + 478 + 12 = 1366. The grid is 848 px: 7 cells and 6 gaps of 16 px,
  so a cell is (848 - 96) / 7 = 107.4 px wide and 96 px high.
- Left column vertical: 80 (line) + 16 + (6 x 96 + 5 x 16 = 656) = 752; with 8 px top and bottom, 768.
- Side column (478 px, three cells of (478 - 32) / 3 = 148.7 x 96): suggestion row 96 + 16 + action row
  96 + 16 + camera row 96 = 320; Controls row 48, Status panel 112 and notice 112 plus three 16 px gaps =
  640 in all, 112 px less than the left column.
**At 1920 x 1080:** s = 148 (the left column limits: (1080 - 16 - 80 - 96) / 6 = 148), so the page is
8 x 148 + 96 + 502 = 1782 px wide, centred, and 1080 high. Cells are (1184 - 16) / 7 = 166.9 x 148.
Wide targets: YES and NO span 3 columns, GOODBYE 5. The tests read the rectangles from a real page at
both sizes (Task 16), and a property test (Property 18) checks the size rule.
**Summary view** (replaces the board; the line shows "Round complete: MOTH" or "You stopped this
round"): one bordered panel, `6s + 5g` high, filling the board's area at both sizes. Top to bottom: three
figure cards (letters, time, accidental selections) with the value at 0.75 s px, then the lines for what an
accidental selection is, taken back, and the input (with the Dwell time only in head + dwell), then the Board
line, then at the bottom the two actions in two columns three gaps apart: Carry on the left (only when
offered) and "Another round" on the right. At 1366 x 768 the actions are 376 x 96 px at (30, 646) and
(454, 646); the figures take the space between, so there is no large empty panel.
**Marker and support** (CSS only, driven by attributes the page sets):
- *(The `#glide` corner glyph described in this bullet is replaced by "The planchette" in the amendment. The marker, levels and callout stay.)*
- `[data-next="true"]` on the next target. Level 0: 4 px lantern border and halo. The spirit's
  planchette is one `#glide` element (an inline `<svg>`, `aria-hidden`) positioned by script at the next
  target's top-right corner (6 px in from the right, 4 px down; 24 px at level 0, 28 px at levels 1 and 2). It
  moves with a 600 ms transform transition only inside `@media (prefers-reduced-motion: no-preference)`; a new
  Round, a resize and a level change place it without a transition. It stays in the corner, clear of the
  label, which is centred (a 40 px letter in a 107 px cell ends at about 73 px from the left; the glyph starts
  at 77 px or later). Travelling, it passes over other cells for under a second and rests on none.
- `.page[data-support="1"]` and `"2"`: 8 px border, a 28 px glyph with a thicker stroke, and the callout in the line.
- `.page[data-support="2"]`: also unmarked letters switch from `--bone` to `--dim-text`
  (`#9a96a8`, 5.6:1 on `--surface`, 4.9:1 on `--surface-2`) and keep their borders. Dimming is a colour
  token, never `opacity`, so the contrast is exactly what the colour test computes. The marked target is
  told apart by a border 2x to 4x thicker, a halo and the glyph, not by colour alone.
- Dwell progress: `createDwellRing` with the `outline` shape. Scan highlight: `createScanHighlight`.
- Empty Suggestion slots: `visibility: hidden` (no border, no box, no focus), still in the grid.
## Theme
A candle-lit dark board. Tokens (all in `seance.css` `:root`; the values below are proposals whose
contrast against the surfaces was computed during design, and the colour test re-checks them):
| Token | Value | Use | Contrast on `--surface` / `--surface-2` |
| --- | --- | --- | --- |
| `--ground` | `#12141f` | page background (near-black blue, never #000) | n/a |
| `--surface` | `#1c2030` | board cells | n/a |
| `--surface-2` | `#262b40` | pressed, hover, Summary panels | n/a |
| `--bone` | `#f1ede2` | primary text | 13.8 / 12.0 |
| `--muted` | `#b9b4a6` | secondary text | 7.8 / 6.8 |
| `--dim-text` | `#9a96a8` | unmarked letters at Support level 2 | 5.6 / 4.9 |
| `--lantern` | `#f2b84b` | the marker, focus, dwell progress | 9.0 / 7.8 |
| `--moss` | `#8fae7e` | the planchette glyph's trim, decorative ring | 6.6 / 5.7 |
| `--edge` | `#6f7694` | target borders | 4.1 on `--ground`, 3.6 on `--surface` |
The skeleton's dwell outline uses its own fixed colours (white edge, `#111111` track, `#ffd400` arc). On
these dark cells the dark track is not itself visible against the surface; the white edge (3:1 or better
against `--edge`) and the arc (3:1 or better against the track) carry the progress, and the colour test checks
those two pairs. The Board's stricter track-against-background rule (its Requirement 9 AC 12) is not asked of
Séance.
The moon, fog and glow are CSS gradients on the page, behind the board, with `aria-hidden` and
contrast never taken below the table's. The marker is an outline and a glyph, so it is visible
without colour. A slow glow (opacity 0.85 to 1 over 4 s) on the glyph, the glide, and the fog's slow drift are the only motion; all of it is
off under `prefers-reduced-motion`. The fog is a soft ellipse (`radial-gradient(ellipse closest-side …, transparent 100%)`) with no edge. Fonts: `Georgia, 'Times New Roman', serif` for the spirit's
line, `system-ui` for the rest. The planchette glyph, moon and board border are original inline SVG
and CSS.
## Data models
| Key | Shape | Version | Written by |
| --- | --- | --- | --- |
| `planchette-seance:settings` | `{ version: 1, profile: Partial<Profile>, seance?: { roundType, followSpeed } }` | 1 (`seance` is optional, so old records still read) | Séance, on a Profile change or a choice on the Start view |
| `planchette-board:settings` | the Board's `{ version: 1, profile, board }` | 1 | Séance only on a Carry or its Undo |
Nothing else is stored. No Round, count, time, Message or Support level is ever written. `roundType`
and `followSpeed` are read one by one: an absent or unknown value becomes `spell` and `slow` and the other
fields are kept (Property 24).
## Correctness properties
Each is a fast-check test (`apps/seance/test/<file>.props.test.ts`, 100 runs or more), tagged
`Feature: seance, Property N: …`. Generators draw Messages from the bundled list and input
sequences of `select` (any of the 29 Board targets, weighted toward the current Step's),
`undo`, `stop`, with non-decreasing and also arbitrary (possibly repeated or backwards)
timestamps.
1. **A Round always ends.** For any Message and any input prefix, `stop` ends the Round; and
   appending the correct target for each remaining Step (with increasing timestamps) ends it
   as complete. Once ended, every later input returns `[]` and changes nothing (absorbing).
2. **No double counting.** For any sequence, `hits + misses` equals the number of accepted
   `select` inputs (those with a timestamp later than the last accepted one, while playing).
   Feeding the same sequence twice in a row with the same timestamps adds nothing the second
   time. Control inputs never change `hits`, `misses` or `takenBack`.
3. **Progress is a prefix.** `0 <= index <= steps.length` always; `index <= hits`; the targets
   behind the standing Hits equal `steps.slice(0, index)`.
4. **A Miss never lowers the Support level.** Over any generated sequence of Support inputs,
   the level after a `miss` is `>=` the level before it.
5. **Support falls only on calm Hits.** The level never exceeds 2 or goes below 0; it
   decreases only on a `hit` that makes `hitStreak >= calmAfterHits`, by exactly 1; `miss`,
   `round-start`, `accept` and `dismiss` never decrease it.
6. **Suggestions are safe.** Any `suggest.ms` is `> dwellMs`, `<= 3000`, a multiple of 50, and
   appears at most once per Round (between two `round-start`s); no `apply-dwell` event is ever
   emitted except directly after `accept` with a Suggestion open; no event sequence without
   `accept` produces `apply-dwell`.
7. **Undo.** A `select` of the current target then `undo` restores `index`, leaves `misses`
   unchanged and adds 1 to `takenBack`; `undo` at `index 0` returns `[]` and changes nothing; no
   sequence makes `index` negative.
8. **Time.** Every `stepMs` entry is `-1` or `>= 0`; `endedAt - startedAt >= 0`; adding a constant
   to every timestamp (including `startedAt`) gives identical counts, `index` and `stepMs`; two runs
   that differ only in how many extra, ignored (stale-timestamp) inputs were interleaved give the
   same result (frame rate does not matter).
9. **Message choice.** `pickMessage` is deterministic for the same arguments; the result is in the
   bundled list (or YES, NO, GOODBYE on every 4th Round, in order); never equals `previousId`
   (word Rounds); Round 1 is a 3-letter word.
10. **The list is valid.** Every word: A to Z only, length 3 to 6, unique, no adjacent equal
    letters, not in the Board's offensive-word list; every letter A to Z appears at least once;
    `steps` equals `text` mapped to target ids and every id is in `BOARD_CELLS`.
11. **Carry.** With a spy storage: nothing is written until `carryDwellToBoard` is called. For any
    valid Board record: after a Carry, parsed JSON equals the original except `profile.dwellTime`
    (deep equal on everything else); the written dwell is 400 to 3000 and a multiple of 50. For any
    unreadable value (non-JSON, wrong version, wrong shape): `ok: false`, the value is unchanged.
    For a missing key: a record the Board's `readSettings` accepts. `undoCarry` after a Carry
    restores the exact previous raw value (or removes the key), and returns `changed-since`
    without writing when the stored value no longer equals `writtenRaw`.
12. **Séance storage.** For any string (valid JSON of any shape, truncated JSON, non-JSON) as the
    stored value, `readSeanceProfile` returns without throwing and yields a usable profile.
13. **Camera unavailable.** With a fake Planchette host, for each failure cause (permission denied,
    load failure, no face) and each of the scan and mouse modes, delivering `select` events for the
    correct targets completes a Round without throwing.
14. **No network.** With `fetch`, `XMLHttpRequest`, `WebSocket` and `sendBeacon` spied, running
    generated Rounds through the pure modules, `seance-storage.ts`, `board-link.ts` and
    `sound-plan.ts` makes no call.
15. **Sound plans.** For any event, `lastToneEndS` and `nowS`: every tone has `gain <= maxGain`,
    `durS <= maxToneS`, `durS >= 2 × minFadeS`, the first tone's `startS >= lastToneEndS + minGapS`, and each
    later tone starts at least `minGapS` after the previous tone ends; Miss,
    Undo and Stop are not `SoundEvent`s (no plan exists for them).
16. **Layout stability.** With a fake host recording `registerTarget`/`updateTarget`, across
    generated sequences of Rounds, Support levels, mode changes and Sound toggles, every Board
    target is registered at the same id and rectangle whenever it is registered (the rectangle is
    a function of the viewport only); every rectangle is at least the target size and the gaps are
    at least the target spacing.
17. **Arrival guard.** For any rect set and any pointer position, `guardedTargets` puts exactly
    the targets whose rect contains the pointer into `held` and the rest into `register`; with
    `null` it holds none; after a `pointer-move` outside a held rect, that rect is released.
18. **Rendered cell size.** For any viewport of 1366 x 768 or more and any gap, `seanceCellSize` is at least the
    Profile size; where the page fits at the Profile size it fits at the chosen size, and one px more would not
    fit; it never decreases as the viewport grows.
19. **Follow speed.** For every chosen speed, level and cell size: `effectiveSpeed <= chosen cellsPerSecond`; `>= minCellsPerSecond`; non-increasing
    in the level; `glideMs >= minHopMs`; `glideMs` non-decreasing in distance and non-increasing in speed; `stepPauseMs` non-increasing in speed and `>= stepPauseMinMs`.
20. **Hops.** Over generated `go`/`frame`/`select` sequences with arbitrary (also repeated or backwards) timestamps and `pointerOn`: `accepted` appears only when the
    phase was `hold` and `hopId` matched; an ignored select leaves the state unchanged; each hop yields at most one `lost`, never in `pause` or `travel`; in a glide the
    distance between two samples is at most `2 × v × s × Δt` (cosine easing peaks at 1.57 × the mean) and the position at `arrive` is exactly the target; in a step move the positions seen are
    only the start and the target; the same inputs give the same states; frame rate does not move the arrival time by more than one frame.
21. **Follow Round.** Driven through `stepRound` and `stepFollow` together: `stop` always ends it; spelling each hop's Step in turn ends it complete; once ended every later input
    returns `[]`; `index` is a prefix; `lost` never changes `index` or `hits`.
22. **Follow and Support.** `lost` fed to `stepSupport` as `miss` never lowers the level; the level falls only after 3 Hits in a row; the speed passed to `go` equals
    `effectiveSpeed(chosen, level)` at the moment of the `go`, so it changes between hops only.
23. **Follow targets.** With a fake host recording `registerTarget`/`updateTarget`/`unregisterTarget`, over generated Follow Rounds (with Undo, Stop, mode and reduced-motion changes): at most one
    board target is registered at any time; its role is `default` only between `arrive` and the next `depart`; ids are never reused; `updateTarget` is called on every `travel` frame; no `letter-*`, `yes`,
    `no` or `goodbye` is ever registered; its rectangle is inside the viewport and at least 16 px from every other registered target in every phase.
24. **Preferences.** For any stored string, `readSeanceProfile` never throws, and `roundType` and `followSpeed` are always allowed values; a valid record round-trips; a bad value in one field
    leaves the other and the Profile intact.
## Error handling
| Case | Behaviour |
| --- | --- |
| Camera permission denied, MediaPipe load failure, no face | The Board's behaviour: plain-language message in the Status panel, the toggle reads "Start camera", scanning and mouse still work (Requirement 7 AC 7) |
| `localStorage` unavailable or full | The Séance Profile is not saved; the page keeps working. A Carry shows "The Board's settings could not be saved. Nothing was changed." |
| Séance key corrupt | Defaults, silently (Requirement 8 AC 5) |
| Board key unreadable | No Carry offered; the Summary says the Board's settings could not be read and nothing was changed |
| Board key changed since the Carry | Undo does nothing and says so; no overwrite |
| `AudioContext` constructor missing or throws | Sound stays off; the toggle reads "Sound off"; nothing else changes |
| A selection arrives with an old timestamp | Ignored (Requirement 2 AC 2) |
## Testing strategy
**Unit** (`apps/seance/test/*.test.ts`, Vitest): the message list, `pickMessage` examples (Round 1,
Round 4 = YES, 8 = NO, 12 = GOODBYE), `stepRound` and `stepSupport` examples including the spec's
thresholds, `summarise`, `canOfferCarry` (each of its four conditions alone), `board-link` (the three
read states, Carry, Undo, storage throwing), the contract test with the Board's reader,
`seance-storage`, `seance-layout` (cell table, no overlap, extent at 1366 and 1920, spans), the
judging-word and banned-stem scan of `messages.ts`, jsdom tests of the shared controls in `skeleton/test` (first-run hint
shows and clears; `startCamera` never called), the Settings dialog, the sound wrapper with a fake
`AudioContext` (none created before `setOn(true)`), the colour contrast test over the `seance.css`
tokens (every pair in Requirement 10 AC 3, including level 2), and `skeleton-imports.test.ts` (the
Board's test, pointed at `apps/seance/src`).
**Property** (`*.props.test.ts`): Properties 1 to 17 above. Properties 1 to 9 and 11 to 12 are
pure; 13 and 16 use a fake host; 14 spies globals.
**End-to-end** (Playwright, `apps/seance/test/*.e2e.ts`, projects `seance` (dev server) and
`seance-built` (built output, so the CSP is checked there too)):
- `seance-round.e2e.ts`: mouse mode. Finds the next target through `[data-next="true"]`, clicks it,
  plays a full Round; checks the spelled line, the Summary figures, "Another round"; Stop; Undo;
  a Miss (clicking a wrong letter) raises the count, adds no penalty text, and after enough Misses
  the level and the Suggestion appear; "Not now" and "Hold longer" (the Profile's dwell changes only
  on the latter); Carry in head + dwell mode (mode set through the selector, selection fed with
  `planchette.feedSamples` through `window.planchetteSeance.planchette`, no camera) with the Board
  key unchanged until the press, then Undo.
- `seance-scan.e2e.ts`: scan mode. Space as the switch; the test presses Space until the
  highlighted target (read from the skeleton's highlight, as `board.e2e.ts` does) is the next
  target, then plays a short Round to the Summary.
- `seance-a11y.e2e.ts`: axe-core on every view (Requirement 16 AC 4), `prefers-reduced-motion`
  emulated (no running animation), tab order, accessible names.
- `seance-viewport.e2e.ts`: at 1366×768 and 1920×1080, no scroll and all targets inside the
  viewport, in play, play with the Suggestion open, Summary completed, Summary stopped.
- `seance-privacy.e2e.ts`: no `getUserMedia` call; no `AudioContext` until Sound is pressed; no
  request to any other origin (a `page.on('request')` list); `localStorage` keys are only the two
  allowed; the Board key is unchanged until Carry.
Playwright config gains the two projects, like the Board's (`testDir: 'apps/seance/test'`), and
`apps/seance/test/playwright-config.test.ts` pins them.
**Layout validation** (below).
## Layout validation (dwell-sim-mcp)
Why this belongs in the design: the game asks the player to find a letter and then point at it,
which is the `reads-while-pointing` situation the Board's gate was built for. A search across a
grid of 26 equal cells is more exposed to it than the Board's grouped layout.
**Export.** `tools/dwell-sim-mcp/scripts/export-seance-layout.ts` (pattern: `export-board-layout.ts`)
serves the built `dist/seance/index.html`, opens it at 1920×1080 and 1366×768 and reads
`window.planchetteSeance.planchette.getTargets()`:
- `seance-layout-play-<size>.json`: the playing view at Support level 0 (29 Board targets and the
  side column; the suggestion targets are not registered).
- `seance-layout-summary-<size>.json`: the Summary after a completed Round in head + dwell (so
  `carry-dwell` is registered). The script plays a 3-letter Round through the page's own Planchette
  with `feedSamples` (head + dwell, no camera: timestamps start at `performance.now()` plus a margin
  and increase), then reads the targets. If this proves unworkable, the task stops and asks; it does
  not add a test-only switch to the app.
Four files, next to the Board's, with the same `{ screen, targets }` shape.
**Run.** `run-seance-presets.ts` imports `runDemoPresets` the way `run-board-presets.ts` does, passes
the four layouts, `{ eachTarget: 2 }`, and the profile `{ dwellTime: 2100 }`, and runs the six
presets. Entries go to `docs/kiro-journal.md` and a table to `docs/seance-gate.md`.
**Gate.** `reads-while-pointing` `accidentalPer100Intended <= 10` on all four layouts at 2100 ms, for
seed 1 and for the worst of seeds 1 to 10. This is the rule the Board's final default was chosen by.
Séance keeps the Board's 2100 ms as its default because the person practising here is likely to
use the Board next; the gate is what tells us whether 2100 ms is also right for this layout.
**If the gate is missed**, the work stops and reports the preset, layout, seed, rate and the causes
(the simulator's cause labels), with options. It does not try other dwell times on its own, change the
layout, or loosen the number. Options to put to the user in that case: a different default dwell (with
the Board's sweep method), more space between letter rows, grouping the letters in blocks with a wider
gap, or a rest strip inside the grid.
**Counterexamples.** An accidental selection whose cause is not `reading-pause` at a low rate is
pinned in `apps/seance/test/layout-regressions.test.ts` (optional, as the Board's 36.3) and logged.
## Notes and open questions
1. **App B (decided by the user at review): Séance replaces `apps/game`.** See Requirement 18. Original
   note: `product.md`, `structure.md`, `tech.md` and the README
   name App B as `apps/game`, "a hands-free haunted target game (aim and time, no text)", at `/game/`,
   with its game design deferred to a later spec. Séance is a text-spelling game at `/seance/`. This
   spec does not touch the stub or the steering files. Proposed: Séance becomes the second app; the
   `apps/game` stub and `/game/` page are removed, and the three steering files and README are
   updated, in one small change after you approve. Alternative: keep `apps/game` as a future third
   app. Either way `vite.config.ts` gains a `seance` page in Task 1.
2. **"Measured dwell time" (confirmed at review).** Read as: the Dwell time in force when the Round ended (after
   any accepted Suggestion), offered only for a completed head + dwell Round. It is what the person
   used, shown beside their accidental count, and not an estimate of their best setting. An
   alternative is to derive a recommendation from per-letter times; I did not, because per-letter
   time says little about accidental selections.
3. **Controls are shared (decided at review).** They move into `skeleton/ui` (Requirement 17) before
   Séance's controls are built. Risk: the move touches the skeleton's public API and the Board; the
   Board's unchanged tests are the check.
4. **Gate rule.** "Same ≤ 10 per 100 rule" is read as the Board's final rule: worst of seeds 1 to 10
   at the default dwell. The Board's earlier gate used seed 1 only, which this includes.
5. **Alphabetical, not the Board's frequency order (confirmed at review).** Chosen for a first-time player. If you want
   motor memory to carry into the Board's letter board, the cell table can use the Board's order
   instead; the 6-column table would change the geometry above.
6. **Sound is never saved.** Off on every load, per product.md ("sound off until the player turns it
   on"), at the cost of pressing it each visit.
7. **Camera on load (decided at review): kept**, default off, as in the Board.
8. **"Accidental selection" wording.** The Summary uses the brief's term and defines it as "not the
   one the spirit pointed to". A player who is exploring would not call that accidental; the
   definition line keeps the term honest.
9. **No scaling to the viewport in the first cut.** At 1920×1080 the page stays at its 1366-wide size,
   centred (optional Task O1, which may reuse the Board's scale logic if the shared controls make that natural). The gate still exports a 1920×1080 layout, so it measures what is shown.

## Amendment (28 Nov 2026): the planchette and Follow rounds
Awaiting review. Nothing below is built.
### Moving targets and the dwell engine
**Question.** What does `stepDwell` do with a target that moves under the pointer, and does Follow need an
engine change? **Answer: no change.** Read from `skeleton/src/engine/dwell.ts` and measured with a throwaway
test (deleted; its four cases become `skeleton/test/dwell-moving-target.test.ts`, Task 19.1). Setup: the
default Profile with `dwellTime` 2100 (graceTime 150 ms); frames every 16 ms; a 100 px target; the pointer rides its centre.
| Case | Result | What it tells us |
| --- | --- | --- |
| A. The target moves at 60 px/s, registered `default` all the time, the pointer rides it | One `select` at 2112 ms, while the target is still moving | The engine tests the pointer against the **current** rectangle on every sample and keeps the stay while the pointer stays inside it. A moving target the pointer tracks therefore selects mid-glide. Follow must not register the planchette as `default` while it moves |
| B. Same id, `rest-area` for 1000 ms after a select, then `default` again, pointer unmoved | A second `select` at 5616 ms (3500 + 2100) | A gap longer than `graceTime` ends the stay, so a new stay starts at arrival and the dwell restarts from zero |
| C. A new id at arrival after the same 1000 ms | The same two selects | A different id always starts a new stay (the engine's "different target" rule, and the existing test "switching targets") |
| D. Same id, `rest-area` for only 100 ms (under grace), pointer unmoved | No second select | Within the grace time the old stay **resumes**, and a finished stay does not select again. A short pause on a reused id would swallow the next letter. `graceTime` can be set up to 500 ms, so a reused id is unsafe at any default |
The existing test "moving targets (updateTarget keeps progress)" already pins a fifth fact Follow relies on:
a new rectangle that still contains the pointer keeps the progress, and one that no longer contains it counts as
leaving (the grace time pauses it, a longer gap resets it).
**Design that follows.** (1) While a hop pauses or travels its target is `rest-area`: hit-testing skips it, so no
time builds (case A) and `selectAt` finds nothing for a mouse or gesture press. (2) Each hop has its own id
`spirit-<n>`, so the hold is always a new stay (cases B to D, whatever `graceTime` and the pause are). (3) At
arrival the same id is registered again as `default`: if the pointer is already inside, the first sample starts the
stay at progress 0 and the dwell counts from there. (4) `updateTarget` runs every frame during travel, as asked.
It keeps the rectangle current for `getTargets()`, the hit test and the dwell ring's element lookup, but it cannot select.
**Frame timing.** Rectangle updates are animation frames; the engine's samples are camera frames. The rectangle the
engine sees is at most one animation frame (16 ms) old: at most 9 px at the fastest speed and largest cell
(2.4 × 148 px × 1.57 peak factor × 16 ms). Nothing can select during travel and the hold is still, so this
cannot cause a selection.
**Cost.** `updateTarget` rebuilds the target list (`[...targets.values()]`) on each call: one array of about ten entries
per frame in Follow, since the letters are not registered. That is small. If a profile shows otherwise, the report goes
to the user before any skeleton change.
**If an engine change were ever needed** (none is). It would be an optional behaviour that defaults to today's.
Before it is merged: (1) the seed sweep (`bash tools/dwell-sim-mcp/scripts/seed-sweep.sh`) and `npm test` (skeleton,
dwell-sim-mcp, Board, Séance) pass with no existing test edited; (2) the Board gate (`docs/board-gate.md`: the Board's
layouts, six presets, 2100 ms, seeds 1 to 10) and the Séance gate (the six layouts of Requirement 15) are rerun
with the same seeds, and every `accidentalPer100Intended` and time-to-select is compared with the committed figures,
all identical to the printed precision; (3) the exported layout JSON of the Board and of Séance's Spell view is compared
byte for byte with the committed files; (4) any difference stops the work and is reported with the numbers. The result goes to
`docs/seance-gate.md`, `docs/board-gate.md` and the journal.
### The planchette
`planchette-art.ts` exports `createPlanchetteSvg(doc)`: one `<svg viewBox="0 0 100 100" aria-hidden="true"
focusable="false">`, drawn `s` px square, with three parts: the body (a closed path, two rounded lobes at the top and a
tip at the bottom, spanning x 6 to 94 and y 4 to 96), the rim (the same path, stroked) and the window (a circle,
centre (50, 46), radius 25: 50 units across in the 100-unit box, 57 % of the body's width; `fill: var(--planchette-window)`).
The path is written for this project with cubic curves. Nothing is traced from another drawing, and it is not an
emoji or a font glyph. A thin ring inside the window's edge gives it a glass look. At the default 96 px cell the
body is 84 px wide and 88 px high and the window 48 px across, so a 40 px letter fits (cap height about 29 px,
a wide letter such as M about 34 px, diagonal about 45 px).
**Placement.** The window's centre is placed on the cell's centre. The body then ends exactly at the cell's bottom edge
(its drawing box, which is transparent, ends 4 % of `s` below it), and it never reaches another cell's label. A geometry test checks, at each of the 34 cells
(29 targets and 5 decorative), that the body stays inside the board panel.
**Layers.** The board container has `isolation: isolate`. Each tile's fill is drawn by the tile's `::before` with
`z-index: -1`; the planchette is positioned with `z-index: 0`; each label is a positioned `span` with `z-index: 1`.
So the order is fill, body, label. (A tile's border is painted with the tile, below the body, and the body stays inside
it.) If the stacking does not behave in a real browser, the fallback is two sibling layers (`.tiles` and `.labels`);
that changes `seance-dom.ts` and `seance.css` only. The planchette has `pointer-events: none` in Spell; in Follow its
button receives pointer events like any target.
**Glow.** `data-under-window="true"` on the target under the window sets the label to `--lantern`, weight 700, with
`text-shadow: 0 0 12px var(--lantern-halo)`. The DOM sets it from the plan's arrival time (a Spell glide) or from the
`arrive` event (Follow), never from `transitionend`, so a jump and a glide behave the same. It is cleared when the next move starts.
**Spell glide.** A CSS `transform` transition whose duration is set from `glideMs(distance, s, medium)` (a custom
property), inside `@media (prefers-reduced-motion: no-preference)`. Outside it there is no `transition` property at all,
so the planchette jumps (Requirement 19 AC 7). A new Round, a resize and a level change place it without a transition.
**New tokens** (in `seance.css`; values are proposals, computed now, and the colour test re-checks them):
`--planchette-body` `#2b2438` (bone label on it 12.7:1; the level-2 dim letter `#9a96a8` on it 5.2:1), `--planchette-window`
`#12141f`, the ground (lantern glow on it 10.2:1, bone 15.7:1), `--planchette-rim` = `--moss` (6.6:1 on `--surface`, so the 3:1 rim
rule holds), `--lantern-halo` `rgba(242,184,75,.45)` (decoration only, no text depends on it). The colour test adds these pairs.
### Round types and the Start view
`round-type.ts`:
```typescript
export type RoundType = 'spell' | 'follow';
export type FollowSpeed = 'slow' | 'medium' | 'fast';
export const DEFAULT_SEANCE_PREFS = { roundType: 'spell', followSpeed: 'slow' } as const;
export function effectiveRoundType(saved: RoundType, mode: InputMode): RoundType; // follow only in head + dwell, head + gesture, mouse
```
`readSeanceProfile` returns `{ profile, usedDefault, seance: { roundType, followSpeed } }` and
`writeSeanceProfile(storage, profile, seance)` writes `{ version: 1, profile, seance }`. Each preference is validated alone.
**Layout (inside the board's `6s + 5g` panel; 1366 × 768 shown, s = 96, g = 16).** Panel 848 × 656, padding 16.
| Block | Content | Size at 1366 |
| --- | --- | --- |
| Round-type row | `type-spell` and `type-follow` side by side, 48 px apart (three gaps) | each 376 × 160; heading 32 px, one or two 24 px lines |
| Speed row | caption "Follow speed" (24 px, 32 px high), then `speed-slow`, `speed-medium`, `speed-fast` | each 234.7 × 96, 48 px apart |
| Hint line | the reduced-motion line and the "Follow needs a pointer" line, 24 px, up to two lines | 56 px |
| Begin | `begin`, centred | 376 × 96 |
Heights: 16 + 160 + 48 + 136 (caption 32, 8, targets 96) + 40 + 56 + 40 + 96 + 16 = 608 of 656. At 1920 × 1080 the targets grow
with `s` and the vertical gaps between groups flex to fill the panel, never below 48 px. The speed targets are always present and
registered (even when Spell is chosen: choosing one only saves the preference), so nothing appears or disappears when the Round
type changes. The one exception is the Follow card in scanning modes: it stays drawn in its place and leaves the registered set.
**Flow.** Page load: `view = 'start'`. Begin: `view = 'play'` and a Round of the effective type. Round end: `'summary'`.
"Another round": `'play'` at once, same type. "Change round": `'start'`. Every change of view applies the arrival guard.
The first-run hint, camera rule and Settings are unchanged and work in the Start view.
**Summary change.** Bottom row, three slots across the panel's inner width (800 px at 1366): Carry or its text (left),
"Change round" (middle), "Another round" (right); each 234.7 × 96 with 48 px between, labels wrap to two lines. The three
figures are as before; in a Follow Round the third is "Times the spirit was lost".
### Follow rounds
`follow-speed.ts`:
```typescript
export const FOLLOW_CONFIG = {
  cellsPerSecond: { slow: 0.9, medium: 1.5, fast: 2.4 },
  levelFactor: [1, 0.75, 0.5],                 // by Support level 0, 1, 2
  minCellsPerSecond: 0.35,
  minHopMs: 900, pauseMs: 400,                  // glide
  stepPauseBaseMs: 1800, stepPauseMinMs: 500,   // step move (reduced motion)
  catchUpMs: 1500,                              // before a Lost counts
} as const;
export function effectiveSpeed(chosen: FollowSpeed, level: 0 | 1 | 2): number; // cells per second
export function glideMs(distancePx: number, cellPx: number, cellsPerSecond: number): number; // max(minHopMs, d / (v s))
export function stepPauseMs(cellsPerSecond: number): number; // max(stepPauseMinMs, round(stepPauseBaseMs / v))
```
At the default 96 px cell, `slow` is 86 px/s: a hop across three columns (about 370 px) takes about 4 s, and about 9 s at level 2.
`fast` is about 230 px/s. These are proposals; only `FOLLOW_CONFIG` changes if the first browser check says otherwise.
*(Built as written, with two clarifications. A `go` is stale only when earlier than the last accepted time, so it can share the time of the select that
caused it; a `select` ignores time altogether, because the clocks of a head-pointer's samples and of the animation frames differ.)*
`follow.ts` has the shape of the other engines: a state object changed in place, `cloneFollow` for tests.
```typescript
export type FollowPhase = 'idle' | 'pause' | 'travel' | 'hold';
export interface FollowState {
  phase: FollowPhase; hopId: number;       // hopId counts hops, 0 before the first
  x: number; y: number;                    // current position, the planchette's centre (reused)
  fromX: number; fromY: number; toX: number; toY: number;
  phaseStart: number; travelMs: number; pauseMs: number;
  lostCounted: boolean; lastAt: number;
}
export type FollowInput =
  | { type: 'go'; toX: number; toY: number; cellPx: number; cellsPerSecond: number; reduced: boolean }
  | { type: 'frame'; pointerOn: boolean | null }   // null when no pointer position is known
  | { type: 'select'; hopId: number };
export type FollowEvent =
  | { type: 'depart'; hopId: number }   // pause started
  | { type: 'travel'; hopId: number }   // pause over; moving (glide) or jumped (step move)
  | { type: 'arrive'; hopId: number }   // hold started: register `default`
  | { type: 'lost'; hopId: number }
  | { type: 'accepted'; hopId: number };// a valid select in the hold
export function stepFollow(state: FollowState, input: FollowInput, now: number): FollowEvent[];
```
Rules, in order. (1) A `now` not later than `lastAt` returns `[]`. (2) `go` starts a hop: `hopId++`, `phase = 'pause'`, the start is
the current `x, y`, `travelMs` is `glideMs(...)` (glide) or 0 (step move), `pauseMs` is 400 (glide) or `stepPauseMs(v)` (step move); event
`depart`. (3) `frame`: in `pause`, once `now - phaseStart >= pauseMs`, go to `travel` (event `travel`); in `travel`, set `x, y` to
`from + (to - from) × (0.5 - 0.5 cos(π p))` with `p = (now - phaseStart) / travelMs`, and at `p >= 1` set the exact target, go to `hold`
and emit `arrive`; a step move jumps to the target when the pause ends and `arrive` follows in the same step; in `hold`, if
`now - phaseStart >= catchUpMs`, `pointerOn === false` and `!lostCounted`, set the flag and emit `lost`. (4) `select`: only in `hold`
and only when `hopId === state.hopId`: event `accepted`. Anything else returns `[]` and changes nothing.
The page, not the engine, calls `stepRound` (a `select` of the Step's target), `stepSupport` (`hit`) and the next `go` on `accepted`, and
`stepRound` (`lost`) and `stepSupport` (`miss`) on `lost`. Undo during a hop calls `go` from the current `x, y` (rule 2).
`round.ts` gains one counter and one input: `lost: number` and `{ type: 'lost' }`, which adds 1 and returns a `lost` event. A Spell Round
never receives it. `RoundState` also records `roundType`. Properties 1 to 3 are unchanged.
**Registration, per frame.** `seance-dom.ts` runs one `requestAnimationFrame` loop in a Follow Round. Each frame: read `now`; compute
`pointerOn` from the last `pointer-move` position and the planchette's rectangle (null if no position is known); call `stepFollow(frame)`; set the SVG's
`transform`; during `travel` call `updateTarget('spirit-n', rect)` (the rectangle is computed from `x, y` and `s`, no layout read). On `depart`
the old id is unregistered and the new `spirit-n` is registered with role `rest-area`, and the element's `data-planchette-target` is set to it.
On `arrive` the id is registered again with role `default` and the final rectangle. In `hold` the loop only watches for `lost`. The loop stops with the Round.
While the page is hidden `frame` is not called, and the next frame carries a later `now`, which can only end a pause or a travel; the hold just waits.
**Speed in force.** At each `go` the page calls `effectiveSpeed(chosen, supportLevel)`. A level change applies from the next hop.
**Reduced motion.** `matchMedia('(prefers-reduced-motion: reduce)')` is read at each `go`. A step move jumps after `stepPauseMs`. The Start view and the
Follow status line show the one explanatory line (Requirement 21 AC 11). No transition or keyframe runs, so the existing "no running animation" test passes in Follow.
**The planchette element in Follow.** One `<button class="spirit" data-planchette-target>` holding the SVG, positioned in the board, with the `aria-label` of
Requirement 21 AC 12. The dwell ring (`createDwellRing`, outline shape) draws on its edge as on any target. A click or Enter on it in `hold`
goes through the same `select` route as a letter's click does today.
**Pointer modes.** Head + dwell: the engine emits `select` after the dwell time on the hold. Head + gesture and mouse: the press is `selectAt`,
which hit-tests the current rectangle, so a press on the planchette in its hold is a select, and a press anywhere else is nothing (no letter is
registered to catch it). In mouse mode the dwell time does not apply, as for letters now.
### Tests for the amendment (Requirement 23 AC 4 is the contract)
**Unit (Vitest).**
- `follow-speed.test.ts`: the three speeds at three levels (nine figures), the floor, `glideMs` for a short hop (the 900 ms minimum) and a long one,
  `stepPauseMs` for each speed and level, `FOLLOW_CONFIG` values pinned.
- `follow.test.ts`: a glide hop in 16 ms frames (phase order, exact end position, `arrive` once), a step move, `select` ignored in pause, travel and for an
  old id, `accepted` in the hold, `lost` once at `catchUpMs` with the pointer off and never with it on or unknown, `go` during a travel starts from the
  current position, a stale `now` is ignored, frame rates of 10 and 120 fps give the same arrival time within one frame.
- `round-follow.test.ts`: a `lost` input counts once and changes no Step; the Summary figures for a Follow Round.
- `support-follow.test.ts`: two Lost give level 1, four give level 2 and the Suggestion in head + dwell only, three Hits lower it; the speed in force at each level.
- `round-type.test.ts`: `effectiveRoundType` in each of the five modes; read and write of the two preferences, an old record, an unknown value.
- `seance-start-dom.test.ts` (jsdom): the targets and ids, `aria-pressed`, the disabled Follow card, a choice saves and starts nothing, Begin starts.
- `seance-planchette-art.test.ts` (jsdom): one svg, `aria-hidden`, a window of at least 54 % of the body, no `<image>`, no external `href`.
- `seance-colours.test.ts` (extended): the pairs under "New tokens".
- `skeleton/test/dwell-moving-target.test.ts`: cases A to D, so the facts this design relies on are pinned in the skeleton and a later engine change cannot silently break Follow.
**Property (fast-check, 100 runs or more, tagged `Feature: seance, Property N: …`).** Properties 19 to 24 in "Correctness properties".
**End-to-end (Playwright, projects `seance` and `seance-built`).**
- `seance-follow.e2e.ts`: mouse mode, speed `fast` (set on the Start view). Begin a Follow Round; a loop reads the planchette's rectangle (`data-phase`,
  `getBoundingClientRect`) and moves the mouse to its centre each frame; when `data-phase="hold"` the test clicks; it repeats to the Summary. It checks the
  spelled line, the Summary's "Times the spirit was lost", that `getTargets()` never holds a `letter-*` id, that a click while the planchette travels spells nothing,
  and that "Another round" keeps the type.
- `seance-follow-reduced.e2e.ts`: `emulateMedia({ reducedMotion: 'reduce' })`; sample the planchette's position every 50 ms through one hop and see only the two cell
  centres; the explanatory line shows on the Start view and in the Round; `document.getAnimations()` is empty; a Spell Round's planchette jumps too.
- `seance-start.e2e.ts`: the Start view at load; Spell and Follow remembered after a reload (the Séance key holds the two values); the disabled Follow in switch-scanning mode with the saved choice unchanged; Begin.
- `seance-viewport.e2e.ts` (extended): at both sizes, no scroll and every target inside the viewport in the Start view, a Follow Round (pause, travel and hold) and the Follow Summary;
  samples along one hop check the planchette's rectangle against every other registered target for 16 px.
- `seance-a11y.e2e.ts` (extended): axe-core on the Start view, a Follow Round at level 0 and at level 2 with the Suggestion open, the Follow Summary, and a Follow Round under reduced motion.
- `seance-round.e2e.ts` and `seance-scan.e2e.ts` (updated): each now chooses Spell and presses Begin first. Nothing else in them changes.
### Layout validation, as amended
The export script (`export-seance-layout.ts`) presses Begin before it reads the play layout, reads the Start view before that, and exports six files:
`seance-layout-start-<size>.json` is new, `seance-layout-summary-<size>.json` changes (three actions), and `seance-layout-play-<size>.json` must be
**identical** to the committed files (compared byte for byte before the new files overwrite anything; a difference stops the work). The six presets run on all six
layouts at 2100 ms, seed 1; `reads-while-pointing` runs on seeds 1 to 10; the gate is at most 10 per 100 intended on every layout. If it is missed the work stops
and reports, as now.
**Follow is outside the gate.** The simulator takes a fixed list of rectangles (`getTargets()` JSON) and a task over them, and has no way to describe a target that moves,
so a Follow layout could not be exported meaningfully (a snapshot shows one rectangle). The README, `docs/seance-gate.md` and the simulator page say so in one sentence
(Requirement 23). What can be said is structural only: in a Follow Round there is one selectable board target, so no letter can be selected by accident. No accuracy claim is made for it.
### Amendment: open questions
1. **Carry after a Follow Round. Decided by the user, 28 Nov 2026: Carry is offered only after a completed head + dwell Spell Round.** Holding on one moving target is not the same
   as picking among 29, so the dwell that worked in Follow is not evidence for the Board; the Board inherits only evidence from the gated task. `canOfferCarry` gets a `roundType` condition (a fifth condition, tested alone).
*(Items 2 to 7 were approved as proposed on 28 Nov 2026.)*
2. **Speeds.** 0.9, 1.5 and 2.4 cells per second, level factors 1, 0.75 and 0.5, a 400 ms pause and a 1500 ms catch-up are my proposals. `slow` at level 2 is 0.45 cells per second, so a hop across the board's width takes about 20 s.
3. **Spell's planchette glides at the `medium` speed.** It is a guide, not something to follow, so it does not depend on the Follow speed. Say if you want it slower.
4. **Follow in scanning modes** is disabled, with the reason shown, rather than adapted: scanning a moving target has no meaning. Alternative: the planchette waits still and is scanned like a letter, which is a Spell Round we already have.
5. **The Start view shows on every load**, one more press before the first Round. The choice is remembered, so after the first visit it is one target (Begin). Alternative: start a Round at once with the remembered type and offer "Change round" in the Summary only: fewer presses, but no first screen for a new visitor.
6. **Lost is judged only after a hop's wait**, not during travel. A person who is always late sees the planchette wait, then a Lost, then a slower speed. That is the intended help.
7. **Begin is a new press** for a head-pointer user, and the Start view is a new layout, so it is inside the gate. If the gate misses there, the work stops as for any layout.

## Build notes (29 Nov 2026): layout trade-offs and what the build changed
Decided while building Tasks 19 to 27 (the user asked for layout trade-offs to be made and recorded here).
1. **Window.** Centre (50, 46) and radius 25, not (50, 44) and 27. At 1920 × 1080 the earlier figures put the planchette's drawing box 9 px below the
   viewport in the GOODBYE row; with these the body ends on the cell's bottom edge and the box 4 % of `s` below it (6 px at 148), inside the viewport at both sizes
   (a test checks the bottom row). The window is 48 px across at 96 px, which still holds a wide 40 px letter (about 45 px on the diagonal).
2. **Layers by page order, not by `z-index` on a span.** `#glide` and `#spirit` come before `#board` in the page. The board's buttons are positioned, so their text and borders paint over
   the planchette, and each tile's fill is a `::before` at `z-index: -1` inside the board area's own stacking context (`isolation: isolate`). No span was needed. A browser screenshot at both sizes
   and an `elementFromPoint` check (the topmost element at the label's centre is the cell) confirm the order.
3. **Start view sizes.** The two round-type cards are `1.5 s` high (144 px at 96), not 160, and the hint area keeps a fixed height of three lines (94 px), so a mode change or the reduced-motion line
   never moves a target. Groups are at least three gaps apart (flex gap 48 px, spare height shared by `space-between`). The chosen option has a lantern border, a 4 px width and a tick drawn with borders.
   At 1366 × 768 the arithmetic is 16 + 144 + 48 + 136 + 48 + 94 + 48 + 96 + 16 = 646 of 656. Measured in a browser at both sizes: no overflow, every target inside the panel, at least the cell high.
4. **Begin sits over GOODBYE.** Begin is at the bottom of the Start panel, which is where the GOODBYE cell will be. A pointer resting on Begin therefore holds GOODBYE (dashed, unregistered) until the pointer
   moves; that is exactly the arrival guard's job (Requirement 4 AC 7) and it showed up in the first e2e run (35 targets, not 36). The alternative, Begin at the top, would hold YES or NO instead. Kept at the bottom
   for reading order (choices first, Begin last), and because a Follow Round has no letters to hold. The layout export and the e2e helpers move the pointer to the rest area after Begin.
5. **Follow's status line** (speed in words, the slowing-down line, the reduced-motion line) is in the Status panel under the message line, not in the spelled bar, which is 80 px high and holds the letters and the "Next:" callout.
6. **Summary bottom row.** Three slots (Carry, Change round, Another round), each a third of the panel less two 48 px gaps; labels wrap inside the 96 px target.
7. **Letters in a Follow Round** are `disabled` with `aria-hidden` and the board has `pointer-events: none` while following, so a real click lands on the planchette's button, not on a letter.
8. **Hop ids continue across Rounds** (`spirit-1` … `spirit-n` for the page's life), so a stay on an earlier Round's last hop can never meet a new Round's first hop.
9. **Support in Follow.** Found while building: with a Hit after every Lost, "Lost in a row" could never reach 2. The Hit of a hop that was lost is not fed to Support as a Hit (Requirement 22 AC 3, amended). Two lost hops in a row give level 1; a clean hop gives a Hit.
10. **Lost ignores timestamps** in `stepRound` (it changes no Step), because the Follow loop's clock and a head pointer's sample times differ; Properties 1 to 3 are unaffected.
11. **Tests.** The existing end-to-end helper `open` now chooses mouse mode and presses Begin (and moves the pointer off GOODBYE); head + dwell tests open on the Start view and dwell on Begin (`beginHeadDwell`).
    The corner-glyph tests were replaced by window-over-label and body-inside-board geometry tests. The privacy test now checks the Séance key's three fields. The "nothing faster than 3 s" test counts looping animations only, since the glide is a transition.
    The level-2 Follow axe test uses reduced motion (step moves) to keep it short.
12. **Gate rerun (29 Nov 2026).** Six layouts, 2100 ms, seeds 1 to 10: worst play 5.1 and 5.2, Summary 0.6 and 0.6, Start 8 (1920, seed 7) and 5.4 (1366, seed 10). Pass. The Spell play layouts are byte for byte the committed ones and their
    figures equal the 28 Nov rerun. The Board's gate figures, rerun, equal docs/board-gate.md. No file under `skeleton/src/` changed (the engine needed no change; Task 19.1 pins the four facts).
13. **The simulator page** (`/simulator/`) fits one screen at 1366 × 768 with no room to spare, so its Séance table shows two rows (the first run, and this one) and says the Follow limit in a short form ("Follow is outside the gate:
    the simulator models still targets only"), with the Start view's worst figures (8, 5.4) in the note. The full sentence and all three runs are in docs/seance-gate.md and the README. The page test checks both.

## Shared chrome (28 Nov 2026, live-site review)
The side column now starts with the shared chrome from the skeleton (`mountAppChrome`, column layout). The Camera row described above became the chrome row (home link, camera toggle, and this app's own toggle), and the rest area moved. The cell sizes and the fit formula did not change. The layout, the reasons and every trade-off are recorded in [docs/shared-chrome.md](../../../docs/shared-chrome.md). Where this file and that one differ about the side column, that one is current.
