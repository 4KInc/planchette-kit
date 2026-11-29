/**
 * seance-dom.ts: the only file that draws the page and registers the board's and Summary's targets
 * (design.md, `seance-dom.ts`). It owns the view, the page seed and Round number, the last Carry's
 * undo record and the arrival-guard state. Game rules live in the pure modules (round.ts, support.ts,
 * summary.ts, board-link.ts); this file connects them to the DOM, the Planchette and storage.
 * It starts no camera and makes no sound unless the person selects the Sound target.
 */
import type { InputMode, Planchette } from '@planchette/skeleton';
import { createTargetRegistry, type TargetRegistry } from '@planchette/skeleton/ui';
import { carryDwellToBoard, clampDwell, readBoard, undoCarry, type CarryRecord, type StorageLike } from './board-link.js';
import { messages } from './messages.js';
import { FOLLOW_CONFIG, effectiveSpeed, glideMs } from './follow-speed.js';
import { createPlanchetteSvg, WINDOW_CENTRE_Y } from './planchette-art.js';
import { createRound, stepRound, type RoundEvent, type RoundInput, type RoundState } from './round.js';
import { DEFAULT_SEANCE_PREFS, effectiveRoundType, type SeancePrefs } from './round-type.js';
import { mountFollowDom, type FollowDom } from './seance-follow-dom.js';
import { BOARD_CELLS, guardedTargets, insideRect, type Point } from './seance-layout.js';
import { mountStartDom } from './seance-start-dom.js';
import type { FollowSpeed } from './follow-speed.js';
import { seanceCellSize } from './seance-scale.js';
import type { Sound } from './sound.js';
import { pickMessage } from './spirit-messages.js';
import { canOfferCarry, summarise } from './summary.js';
import { createSupport, stepSupport, type SupportEvent, type SupportInput, type SupportLevel, type SupportState } from './support.js';
export type SeanceHost = Pick<
  Planchette,
  'registerTarget' | 'updateTarget' | 'unregisterTarget' | 'setScreen' | 'getProfile' | 'setProfile' | 'addEventListener' | 'removeEventListener'
>;
export interface SeanceDomOptions {
  readonly host: SeanceHost;
  readonly document: Document;
  /** The Board key and nothing else is read or written through this, and only on a Carry. */
  readonly storage?: StorageLike | undefined;
  /** Chooses the Messages (Requirement 14 AC 5). */
  readonly seed: number;
  readonly sound: Sound;
  /** Saves the Profile (after an accepted Suggestion). */
  readonly saveProfile: () => void;
  /** True for a `select` that must be ignored (Settings open, or stamped before it closed). */
  readonly isBlocked?: (selectNow: number) => boolean;
  /** The clock for Round starts and view changes. Default `performance.now()`. */
  readonly now?: () => number;
  /** The saved preferences (Round type, Follow speed). Default: Spell and slow. */
  readonly prefs?: SeancePrefs;
  /** Called with the new preferences whenever the Start view changes them. */
  readonly savePrefs?: (prefs: SeancePrefs) => void;
  /** True while `prefers-reduced-motion: reduce` holds. Default: read from `matchMedia`. */
  readonly reducedMotion?: () => boolean;
  /** Animation frames for the Follow loop. Default: the window's. Tests pass a fake and call `frame` themselves. */
  readonly raf?: (cb: () => void) => number;
  readonly caf?: (id: number) => void;
}
export interface SeanceState {
  readonly view: 'start' | 'play' | 'summary';
  readonly roundType: RoundState['roundType'];
  readonly prefs: SeancePrefs;
  readonly lost: number;
  readonly roundNumber: number;
  readonly messageText: string;
  readonly status: RoundState['status'];
  readonly index: number;
  readonly misses: number;
  readonly takenBack: number;
  readonly level: SupportLevel;
  readonly suggestion: number | null;
  readonly carried: boolean;
  readonly held: readonly string[];
}
export interface SeanceDom {
  /** Starts the next Round (also used by "Begin" and "Another round"). */
  startRound(): void;
  /** One animation frame of a Follow Round with the time passed in (the page's loop calls it; tests call it). */
  frame(now: number): void;
  /** Re-measures every registered target and tells the skeleton the screen size. */
  syncTargets(): void;
  state(): SeanceState;
  destroy(): void;
}
const SVG_NS = 'http://www.w3.org/2000/svg';
function byId<T extends HTMLElement>(doc: Document, id: string): T {
  const el = doc.getElementById(id);
  if (el === null) throw new Error(`seance: #${id} is missing from seance/index.html`);
  return el as T;
}
function messageAt(path: string): string {
  let node: unknown = messages;
  for (const key of path.split('.')) node = (node as Record<string, unknown> | undefined)?.[key];
  return typeof node === 'string' ? node : '';
}
/** Which ornament each decorative cell shows: a crescent or a star, drawn here, original and without text. */
const ORNAMENTS: Readonly<Record<string, 'crescent' | 'star'>> = {
  'decor-moon-a': 'crescent',
  'decor-moon-b': 'star',
  'decor-left': 'star',
  'decor-right': 'crescent',
};
function ornament(doc: Document, kind: 'crescent' | 'star'): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', `ornament ornament-${kind}`);
  if (kind === 'crescent') {
    const p = doc.createElementNS(SVG_NS, 'path');
    // a crescent open to the right: the outer arc of a circle of radius 24 and an inner arc of radius 20
    p.setAttribute('d', 'M44 11.2 A24 24 0 1 0 44 52.8 A20 20 0 0 1 44 11.2 Z');
    svg.append(p);
  } else {
    const p = doc.createElementNS(SVG_NS, 'polygon');
    p.setAttribute('points', '32,10 37.3,24.7 52.9,25.2 40.6,34.8 44.9,49.8 32,41 19.1,49.8 23.4,34.8 11.1,25.2 26.7,24.7');
    svg.append(p);
  }
  return svg;
}
export function mountSeanceDom(options: SeanceDomOptions): SeanceDom {
  const { host, document: doc, storage, seed, sound, saveProfile, isBlocked } = options;
  const clock = options.now ?? ((): number => doc.defaultView?.performance.now() ?? 0);
  const win = doc.defaultView;
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-text]'))) el.textContent = messageAt(el.dataset.text!);
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-aria-label]'))) el.setAttribute('aria-label', messageAt(el.dataset.ariaLabel!));
  doc.title = messages.page.title;
  const page = doc.querySelector<HTMLElement>('.page')!;
  const board = byId(doc, 'board');
  const boardSection = byId(doc, 'board-section');
  const summarySection = byId(doc, 'summary-section');
  const spelledLetters = byId(doc, 'spelled-letters');
  const spelledCallout = byId(doc, 'spelled-callout');
  const live = byId(doc, 'live');
  const soundToggle = byId<HTMLButtonElement>(doc, 'sound-toggle');
  const suggestApply = byId<HTMLButtonElement>(doc, 'suggest-apply');
  const suggestDismiss = byId<HTMLButtonElement>(doc, 'suggest-dismiss');
  const carryButton = byId<HTMLButtonElement>(doc, 'carry-dwell');
  const nextButton = byId<HTMLButtonElement>(doc, 'next-round');
  const carryText = byId(doc, 'summary-board');
  const undoButton = byId<HTMLButtonElement>(doc, 'undo');
  const glide = byId(doc, 'glide');
  glide.append(createPlanchetteSvg(doc, 'glide-art'));
  const spirit = byId<HTMLButtonElement>(doc, 'spirit');
  spirit.append(createPlanchetteSvg(doc, 'spirit-art'));
  const startSection = byId(doc, 'start-section');
  const startDom = mountStartDom(doc);
  const changeButton = byId<HTMLButtonElement>(doc, 'change-round');
  const followStatus = byId(doc, 'follow-status');
  const summaryLabel = byId(doc, 'summary-accidental-label');
  const decorEls = new Map<string, HTMLElement>();
  const registry: TargetRegistry = createTargetRegistry(host);
  // ---- the board, from the fixed cell table
  const boardEls = new Map<string, HTMLElement>();
  for (const cell of BOARD_CELLS) {
    let el: HTMLElement;
    if (cell.kind === 'decor') {
      el = doc.createElement('div');
      el.className = `decor cell ${cell.id}`;
      el.setAttribute('aria-hidden', 'true');
      decorEls.set(cell.id, el);
      const kind = ORNAMENTS[cell.id];
      if (kind !== undefined) el.append(ornament(doc, kind));
    } else {
      el = doc.createElement('button');
      (el as HTMLButtonElement).type = 'button';
      const isLetter = cell.id.startsWith('letter-');
      el.className = `target cell ${isLetter ? 'letter' : 'word'}`;
      el.dataset.planchetteTarget = cell.id;
      el.textContent = isLetter ? cell.id.slice(-1).toUpperCase() : messageAt(`targets.${cell.id}`);
      boardEls.set(cell.id, el);
    }
    el.dataset.row = String(cell.row);
    el.dataset.col = String(cell.col);
    if (cell.colSpan > 1) el.dataset.span = String(cell.colSpan);
    board.append(el);
  }
  const labelOf = (id: string): string => (id.startsWith('letter-') ? id.slice(-1).toUpperCase() : messageAt(`targets.${id}`));
  const sideEls = ['stop', 'undo', 'cancel', 'sound-toggle', 'rest-area'].map((id) => doc.querySelector<HTMLElement>(`[data-planchette-target="${id}"]`)!);
  const cameraToggle = doc.querySelector<HTMLElement>('[data-planchette-target="camera-toggle"]');
  // The shared header's home link (app-chrome.ts acts on its select).
  const homeLink = doc.querySelector<HTMLElement>('[data-planchette-target="home"]');
  // ---- state
  const support: SupportState = createSupport();
  let view: 'start' | 'play' | 'summary' = 'start';
  let prefs: SeancePrefs = options.prefs ?? DEFAULT_SEANCE_PREFS;
  let roundNumber = 0;
  let previousId: string | null = null;
  let round: RoundState = createRound(pickMessage(seed, 1, null), 0);
  let lastCellsPerSecond = Number.POSITIVE_INFINITY;
  /** Follow: the current hop was lost. Its Hit is not fed to Support as a Hit (else a Lost could never follow a Lost). */
  let hopLost = false;
  let glowTimer: ReturnType<typeof setTimeout> | undefined;
  let glideAt: { x: number; y: number } | null = null;
  let modeChanged = false;
  let viewChangedAt = Number.NEGATIVE_INFINITY;
  let carryRecord: CarryRecord | null = null;
  let lastPointer: Point | null = null;
  const held = new Set<HTMLElement>();
  const registeredView = new Set<HTMLElement>();
  // ---- helpers
  const say = (text: string): void => {
    live.textContent = text;
  };
  const nextLabel = (): string => labelOf(round.message.steps[Math.min(round.index, round.message.steps.length - 1)]!);
  const modeOf = (): InputMode => host.getProfile().mode;
  const reduced = (): boolean => options.reducedMotion?.() ?? win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const isFollow = (): boolean => round.roundType === 'follow';
  const dwellOf = (): number => host.getProfile().dwellTime;
  function unregisterView(): void {
    for (const el of registeredView) registry.unregister(el);
    registeredView.clear();
    for (const el of held) el.removeAttribute('data-held');
    held.clear();
  }
  /** The arrival guard (Requirement 4 AC 7): hold back any target that contains the pointer. */
  function registerGuarded(els: readonly HTMLElement[]): void {
    const rects = new Map(els.map((el) => [el.dataset.planchetteTarget!, el.getBoundingClientRect()] as const));
    const asRects = new Map([...rects].map(([id, r]) => [id, { x: r.x, y: r.y, width: r.width, height: r.height }] as const));
    const { register, held: heldIds } = guardedTargets([...asRects.keys()], asRects, lastPointer);
    for (const el of els) {
      const id = el.dataset.planchetteTarget!;
      if (heldIds.includes(id)) {
        held.add(el);
        el.dataset.held = 'true';
      } else if (register.includes(id)) registry.register(el);
      registeredView.add(el);
    }
  }
  const onPointerMove = (e: CustomEvent<{ x: number; y: number }>): void => {
    lastPointer = { x: e.detail.x, y: e.detail.y };
    if (held.size === 0) return;
    for (const el of [...held]) {
      const r = el.getBoundingClientRect();
      if (!insideRect(lastPointer, { x: r.x, y: r.y, width: r.width, height: r.height })) {
        held.delete(el);
        el.removeAttribute('data-held');
        registry.register(el);
      }
    }
  };
  // ---- drawing
  function setLevel(level: SupportLevel): void {
    page.dataset.support = String(level);
  }
  function drawSpelled(): void {
    spelledLetters.dataset.kind = 'letters';
    spelledLetters.replaceChildren();
    round.message.steps.forEach((id, i) => {
      const s = doc.createElement('span');
      if (i < round.index) s.textContent = labelOf(id);
      else {
        s.textContent = '\u00b7';
        s.className = 'todo';
      }
      spelledLetters.append(s);
      if (i < round.message.steps.length - 1) spelledLetters.append(doc.createTextNode(' '));
    });
    spelledCallout.textContent = support.level >= 1 && round.status === 'playing' ? messages.round.next(nextLabel()) : '';
  }
  /** The cell whose label is under the planchette's window (the glow), or none. */
  function setUnderWindow(id: string | null): void {
    for (const [cellId, el] of boardEls) {
      if (cellId === id) el.dataset.underWindow = 'true';
      else delete el.dataset.underWindow;
    }
  }
  /** The centre and size of a cell relative to the viewport (board cells and the decorative start cell). */
  function cellOf(id: string): { x: number; y: number; size: number } | undefined {
    const el = boardEls.get(id) ?? decorEls.get(id);
    if (el === undefined) return undefined;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, size: r.height };
  }
  /**
   * The Spell Round's planchette (Requirement 19): it rests on the decorative cell between YES and NO at the start of
   * a Round, then glides to the marked target with its window over the label. 'snap' places it with no glide (a resize);
   * 'start' rests it on the start cell and then glides. The glow comes from the plan's own arrival time, never from
   * `transitionend`, so a jump (reduced motion) and a glide behave alike. In a Follow Round this element stays hidden.
   */
  function placeGlide(mode: 'glide' | 'snap' | 'start'): void {
    clearTimeout(glowTimer);
    const id = view === 'play' && round.status === 'playing' && !isFollow() ? round.message.steps[round.index] : undefined;
    const target = id === undefined ? undefined : cellOf(id);
    if (id === undefined || target === undefined) {
      glide.hidden = true;
      delete glide.dataset.target;
      glideAt = null;
      setUnderWindow(null);
      return;
    }
    glide.hidden = false;
    const b = boardSection.getBoundingClientRect();
    const put = (c: { x: number; y: number; size: number }): { x: number; y: number } => {
      const at = { x: c.x - c.size / 2 - b.x, y: c.y - WINDOW_CENTRE_Y * c.size - b.y };
      glide.style.transform = `translate(${at.x}px, ${at.y}px)`;
      return at;
    };
    const jump = (c: { x: number; y: number; size: number }): void => {
      glide.dataset.snap = 'true';
      glideAt = put(c);
      void glide.getBoundingClientRect(); // apply the jump before the transition is allowed again
      delete glide.dataset.snap;
    };
    if (mode === 'start') {
      const home = cellOf('decor-planchette');
      if (home !== undefined) jump(home);
    }
    glide.dataset.target = id;
    const from = glideAt;
    if (mode === 'snap') {
      jump(target);
      setUnderWindow(id);
      return;
    }
    setUnderWindow(null);
    const to = put(target);
    glideAt = to;
    if (reduced()) {
      setUnderWindow(id);
      return;
    }
    const distance = from === null ? 0 : Math.hypot(to.x - from.x, to.y - from.y);
    const ms = glideMs(distance, target.size, FOLLOW_CONFIG.cellsPerSecond.medium);
    glide.style.setProperty('--glide-ms', `${Math.round(ms)}ms`);
    glowTimer = setTimeout(() => setUnderWindow(id), ms);
  }
  function drawMarker(mode: 'glide' | 'snap' | 'start' = 'glide'): void {
    for (const el of boardEls.values()) delete el.dataset.next;
    if (view === 'play' && round.status === 'playing') {
      const el = boardEls.get(round.message.steps[round.index]!);
      if (el !== undefined) el.dataset.next = 'true';
    }
    placeGlide(mode);
  }
  function spelledSoFar(): string {
    return round.message.steps.slice(0, round.index).map(labelOf).join('');
  }
  function redraw(announce: 'progress' | 'none' = 'progress', mode: 'glide' | 'snap' | 'start' = 'glide'): void {
    drawSpelled();
    drawMarker(mode);
    if (announce === 'progress') say(messages.round.progress(spelledSoFar(), nextLabel()));
  }
  function openSuggestion(ms: number): void {
    for (const b of [suggestApply, suggestDismiss]) {
      b.disabled = false;
      b.removeAttribute('aria-hidden');
      b.removeAttribute('tabindex');
      delete b.dataset.empty;
    }
    suggestApply.textContent = messages.suggestion.apply(ms);
    suggestApply.setAttribute('aria-label', `${messages.suggestion.apply(ms)}. ${messages.suggestion.text(ms)}`);
    suggestDismiss.textContent = messages.suggestion.dismiss;
    registry.register(suggestApply);
    registry.register(suggestDismiss);
    say(messages.suggestion.text(ms));
  }
  function closeSuggestion(): void {
    for (const b of [suggestApply, suggestDismiss]) {
      registry.unregister(b);
      b.disabled = true;
      b.setAttribute('aria-hidden', 'true');
      b.tabIndex = -1;
      b.dataset.empty = 'true';
      b.textContent = '';
      b.removeAttribute('aria-label');
    }
  }
  function applySupport(events: readonly SupportEvent[]): void {
    for (const e of events) {
      if (e.type === 'level') {
        setLevel(e.level);
      } else if (e.type === 'suggest') openSuggestion(e.ms);
      else if (e.type === 'suggestion-closed') closeSuggestion();
      else if (e.type === 'apply-dwell') {
        host.setProfile({ dwellTime: e.ms });
        saveProfile();
        say(messages.suggestion.applied(e.ms));
      }
    }
  }
  const feedSupport = (input: SupportInput, now: number): void => applySupport(stepSupport(support, input, now));
  // ---- summary
  function renderSummary(): void {
    const profile = host.getProfile();
    const data = summarise(round, { dwellMs: profile.dwellTime, mode: profile.mode });
    byId(doc, 'summary-letters').textContent = messages.summary.lettersValue(data.letters, data.steps);
    byId(doc, 'summary-time').textContent = messages.summary.timeValue(data.seconds);
    // A Follow Round has no accidental selections (its letters are not targets); its third figure is the Lost count.
    summaryLabel.textContent = data.roundType === 'follow' ? messages.summary.lostLabel : messages.summary.accidentalLabel;
    byId(doc, 'summary-accidental').textContent = data.roundType === 'follow' ? messages.summary.lostValue(data.lost) : messages.summary.accidentalValue(data.misses);
    byId(doc, 'summary-accidental-meaning').textContent = data.roundType === 'follow' ? messages.summary.lostMeaning : messages.summary.accidentalMeaning;
    byId(doc, 'summary-taken-back').textContent = messages.summary.takenBack(data.takenBack);
    const modeName = messages.modeNames[data.mode] ?? data.mode;
    // A dwell time only means something in head + dwell; elsewhere the Summary names the input only.
    byId(doc, 'summary-dwell').textContent = data.mode === 'head + dwell' ? messages.summary.dwellAndMode(data.dwellMs, modeName) : messages.summary.modeOnly(modeName);
    renderCarry(data.dwellMs);
  }
  /** The Carry offer and the Board line, from what the Board key holds right now. */
  function renderCarry(dwellMs: number): void {
    const wasShown = registeredView.has(carryButton);
    if (wasShown) {
      registry.unregister(carryButton);
      registeredView.delete(carryButton);
      held.delete(carryButton);
    }
    carryButton.hidden = true;
    const board = readBoard(storage);
    const offer = canOfferCarry(round, { mode: modeOf(), modeChangedDuringRound: modeChanged, boardReadable: board.state !== 'unreadable' });
    const carryable = clampDwell(dwellMs);
    if (carryRecord !== null) return; // the result text is already shown
    if (!offer) {
      carryText.textContent = board.state === 'unreadable' && round.status === 'complete' && round.roundType === 'spell' && modeOf() === 'head + dwell' ? messages.summary.boardUnreadable : '';
      return;
    }
    if (board.state === 'ok' && board.dwellMs === carryable) {
      carryText.textContent = messages.summary.boardAlready(carryable);
      return;
    }
    const status =
      board.state === 'none' ? messages.summary.boardNone : board.state === 'ok' && board.dwellMs !== null ? messages.summary.boardUses(board.dwellMs) : messages.summary.boardUsesDefault;
    carryText.textContent = `${status} ${messages.summary.carryHelp}`;
    carryButton.textContent = messages.summary.carryOffer(carryable);
    carryButton.hidden = false;
    if (view === 'summary') registerGuarded([carryButton]);
  }
  function showSummary(): void {
    follow.stop();
    unregisterView();
    drawMarker();
    view = 'summary';
    viewChangedAt = clock();
    page.dataset.view = 'summary';
    boardSection.hidden = true;
    startSection.hidden = true;
    summarySection.hidden = false;
    spelledLetters.dataset.kind = 'heading';
    spelledLetters.textContent = round.status === 'complete' ? messages.summary.completeHeading(round.message.text) : messages.summary.stoppedHeading;
    spelledCallout.textContent = '';
    nextButton.textContent = messages.summary.anotherRound;
    carryRecord = null;
    undoButton.setAttribute('aria-label', messages.actions.undoSummaryHelp);
    renderSummary();
    registerGuarded([nextButton, changeButton]);
    followStatus.hidden = true;
    say(round.status === 'complete' ? messages.round.complete(round.message.text) : messages.round.stopped);
  }
  // ---- the Start view (Requirement 20)
  function drawStart(): void {
    startDom.draw(prefs, modeOf(), reduced());
  }
  function showStart(): void {
    follow.stop();
    unregisterView();
    view = 'start';
    viewChangedAt = clock();
    page.dataset.view = 'start';
    summarySection.hidden = true;
    boardSection.hidden = true;
    startSection.hidden = false;
    followStatus.hidden = true;
    carryText.textContent = '';
    spelledLetters.dataset.kind = 'heading';
    spelledLetters.textContent = messages.start.heading;
    spelledCallout.textContent = '';
    undoButton.setAttribute('aria-label', messages.actions.undoPlayHelp);
    drawMarker();
    drawStart();
    registerGuarded(startDom.targets(modeOf()));
    say(messages.start.heading);
  }
  function setPrefs(next: SeancePrefs): void {
    prefs = next;
    options.savePrefs?.(prefs);
    drawStart();
  }
  // ---- rounds
  /** Letters are targets in a Spell Round only. In a Follow Round they are drawn, but not registered, focusable or heard. */
  function setLettersLive(live: boolean): void {
    board.classList.toggle('following', !live);
    for (const el of boardEls.values()) {
      (el as HTMLButtonElement).disabled = !live;
      if (live) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    }
  }
  /** The next hop of a Follow Round, at the speed Support allows now (it changes only between hops). */
  function goNext(now: number, prefix = ''): void {
    const step = round.message.steps[round.index]!;
    const v = effectiveSpeed(prefs.followSpeed, support.level);
    const slower = v < lastCellsPerSecond;
    lastCellsPerSecond = v;
    const base = messages.round.speedWords[prefs.followSpeed] ?? '';
    followStatus.textContent = `${slower && support.level > 0 ? messages.round.slowsDown : base}${reduced() ? ` ${messages.start.reducedMotion}.` : ''}`;
    hopLost = false;
    follow.go(step, v, now);
    say(`${prefix}${slower && support.level > 0 ? `${messages.round.slowsDown} ` : ''}${messages.round.going(labelOf(step))}`);
  }
  function startRound(): void {
    const t = clock();
    roundNumber += 1;
    const message = pickMessage(seed, roundNumber, previousId);
    previousId = message.id;
    const type = effectiveRoundType(prefs.roundType, modeOf());
    follow.stop();
    round = createRound(message, t, type);
    modeChanged = false;
    carryRecord = null;
    unregisterView();
    view = 'play';
    viewChangedAt = t;
    page.dataset.view = 'play';
    summarySection.hidden = true;
    startSection.hidden = true;
    boardSection.hidden = false;
    carryText.textContent = '';
    undoButton.setAttribute('aria-label', messages.actions.undoPlayHelp);
    feedSupport({ type: 'round-start' }, t);
    setLettersLive(type === 'spell');
    followStatus.hidden = type !== 'follow';
    if (type === 'spell') registerGuarded([...boardEls.values()]);
    redraw('none', 'start');
    if (type === 'follow') {
      lastCellsPerSecond = effectiveSpeed(prefs.followSpeed, support.level);
      follow.begin('decor-planchette');
      goNext(t);
    } else say(messages.round.starting(nextLabel()));
  }
  function handleRound(events: readonly RoundEvent[], now: number): void {
    let ended = false;
    const completed = events.some((e) => e.type === 'complete');
    for (const e of events) {
      if (e.type === 'hit') {
        if (!(isFollow() && hopLost)) feedSupport({ type: 'hit' }, now);
        if (!completed) sound.play('hit');
      } else if (e.type === 'miss') feedSupport({ type: 'miss', dwellMs: dwellOf(), dwellApplies: modeOf() === 'head + dwell' }, now);
      else if (e.type === 'complete') {
        sound.play('complete');
        ended = true;
      } else if (e.type === 'stopped') ended = true;
    }
    if (ended) {
      feedSupport({ type: 'round-end' }, now); // a Suggestion is about the Round just played
      showSummary();
    }
    else {
      const undone = events.find((e) => e.type === 'undone');
      redraw('none');
      const progress = undone !== undefined ? messages.round.tookBack(nextLabel()) : messages.round.progress(spelledSoFar(), nextLabel());
      if (isFollow() && events.length > 0) goNext(clock(), `${progress} `);
      else say(progress);
    }
  }
  /** A Lost: the spirit waited and the pointer was not on it. It counts once, changes no Step, and Support slows the next hop. */
  function handleLost(): void {
    if (!playing() || !isFollow()) return;
    const events = stepRound(round, { type: 'lost' }, clock());
    if (events.length === 0) return;
    hopLost = true;
    feedSupport({ type: 'miss', dwellMs: dwellOf(), dwellApplies: modeOf() === 'head + dwell' }, clock());
    drawSpelled();
  }
  /** A select of the planchette's hop (the dwell, a press, or a click on it): a Hit if it is in its hold. */
  function selectHop(targetId: string, now: number): void {
    if (!playing() || !isFollow() || !follow.select(targetId)) return;
    handleRound(stepRound(round, { type: 'select', target: round.message.steps[round.index]! } satisfies RoundInput, now), now);
  }
  const playing = (): boolean => view === 'play' && round.status === 'playing';
  function carry(): void {
    if (view !== 'summary' || carryRecord !== null) return;
    const result = carryDwellToBoard(storage, host.getProfile().dwellTime);
    if (!result.ok) {
      carryText.textContent = result.reason === 'unreadable' ? messages.summary.boardUnreadable : messages.summary.carryFailed;
      return;
    }
    carryRecord = result.record;
    carryText.textContent = messages.summary.carried(result.record.dwellMs);
    registry.unregister(carryButton);
    registeredView.delete(carryButton);
    carryButton.hidden = true;
    say(carryText.textContent);
  }
  function undoInSummary(): void {
    if (carryRecord === null) return;
    const outcome = undoCarry(storage, carryRecord);
    if (outcome === 'restored') {
      carryRecord = null;
      renderCarry(host.getProfile().dwellTime);
      say(messages.summary.carryUndone(carryText.textContent ?? ''));
    } else {
      carryText.textContent = outcome === 'changed-since' ? messages.summary.carryUndoChanged : messages.summary.carryUndoFailed;
      carryRecord = null;
      say(carryText.textContent);
    }
  }
  function toggleSound(): void {
    const on = sound.setOn(!sound.isOn());
    soundToggle.setAttribute('aria-pressed', String(on));
    soundToggle.textContent = on ? messages.actions.soundOn : messages.actions.soundOff;
  }
  // ---- the Follow Round's planchette
  const follow: FollowDom = mountFollowDom({
    host,
    button: spirit,
    origin: boardSection,
    cellOf,
    pointer: () => lastPointer,
    reduced,
    clock,
    ...(options.raf === undefined ? {} : { raf: options.raf }),
    ...(options.caf === undefined ? {} : { caf: options.caf }),
    labelOf,
    text: { holding: messages.round.spiritHolding, moving: messages.round.spiritMoving },
    on: {
      depart: () => setUnderWindow(null),
      arrive: (id) => setUnderWindow(id),
      lost: handleLost,
      click: (id) => selectHop(id, clock()),
    },
  });
  // ---- events
  const onSelect = (e: CustomEvent<{ targetId: string; now: number }>): void => {
    const { targetId, now } = e.detail;
    if (isBlocked?.(now) === true) return;
    if (now <= viewChangedAt) return; // stamped before the view changed: it belongs to the old view
    if (targetId.startsWith('spirit-')) {
      selectHop(targetId, now);
      return;
    }
    if (boardEls.has(targetId)) {
      if (playing() && !isFollow()) handleRound(stepRound(round, { type: 'select', target: targetId } satisfies RoundInput, now), now);
      return;
    }
    switch (targetId) {
      case 'stop':
        if (playing()) handleRound(stepRound(round, { type: 'stop' }, now), now);
        break;
      case 'undo':
        if (playing()) handleRound(stepRound(round, { type: 'undo' }, now), now);
        else if (view === 'summary') undoInSummary();
        break;
      case 'sound-toggle':
        toggleSound();
        break;
      case 'suggest-apply':
        feedSupport({ type: 'accept' }, now);
        break;
      case 'suggest-dismiss':
        feedSupport({ type: 'dismiss' }, now);
        break;
      case 'next-round':
        if (view === 'summary') startRound();
        break;
      case 'change-round':
        if (view === 'summary') showStart();
        break;
      case 'begin':
        if (view === 'start') startRound();
        break;
      case 'type-spell':
      case 'type-follow':
        if (view === 'start') setPrefs({ ...prefs, roundType: targetId === 'type-follow' ? 'follow' : 'spell' });
        break;
      case 'speed-slow':
      case 'speed-medium':
      case 'speed-fast':
        if (view === 'start') setPrefs({ ...prefs, followSpeed: targetId.slice('speed-'.length) as FollowSpeed });
        break;
      case 'carry-dwell':
        carry();
        break;
      default:
        break; // camera-toggle and home are the shared header's; cancel arrives as its own event
    }
  };
  /** Cancel closes an open Suggestion (Requirement 3 AC 8); otherwise the skeleton has already reset the dwell. */
  const onCancel = (): void => {
    feedSupport({ type: 'dismiss' }, clock());
  };
  const onModeChange = (): void => {
    if (playing()) modeChanged = true;
    // A dwell Suggestion makes no sense once dwell no longer applies.
    if (modeOf() !== 'head + dwell') feedSupport({ type: 'dismiss' }, clock());
    if (view === 'start') {
      // Follow needs a pointer: the card updates at once, and its registration with it.
      unregisterView();
      drawStart();
      registerGuarded(startDom.targets(modeOf()));
    }
    syncTargets();
  };
  /** Sizes the page from the Profile and the viewport (Requirement 9): the fit grows cells to use a large screen. */
  function applyLayout(): void {
    if (win === null) return;
    const { targetSize, targetSpacing } = host.getProfile();
    const s = seanceCellSize(targetSize, targetSpacing, { width: win.innerWidth, height: win.innerHeight });
    const root = doc.documentElement.style;
    root.setProperty('--target-size', `${s}px`);
    root.setProperty('--target-gap', `${targetSpacing}px`);
  }
  function syncTargets(): void {
    applyLayout();
    if (win !== null) host.setScreen({ width: win.innerWidth, height: win.innerHeight });
    registry.update();
    placeGlide('snap');
    follow.remeasure();
  }
  host.addEventListener('select', onSelect);
  host.addEventListener('cancel', onCancel);
  host.addEventListener('pointer-move', onPointerMove);
  host.addEventListener('mode-change', onModeChange);
  win?.addEventListener('resize', syncTargets);
  // the side column's targets are present in every view
  closeSuggestion();
  applyLayout();
  syncTargets();
  for (const el of sideEls) registry.register(el);
  if (cameraToggle !== null) registry.register(cameraToggle);
  if (homeLink !== null) registry.register(homeLink);
  soundToggle.textContent = messages.actions.soundOff;
  showStart();
  return {
    startRound,
    frame: (now) => follow.tick(now),
    syncTargets,
    state: () => ({
      view,
      roundType: round.roundType,
      prefs,
      lost: round.lost,
      roundNumber,
      messageText: round.message.text,
      status: round.status,
      index: round.index,
      misses: round.misses,
      takenBack: round.takenBack,
      level: support.level,
      suggestion: support.suggestion?.ms ?? null,
      carried: carryRecord !== null,
      held: [...held].map((el) => el.dataset.planchetteTarget!),
    }),
    destroy() {
      follow.stop();
      clearTimeout(glowTimer);
      host.removeEventListener('select', onSelect);
      host.removeEventListener('cancel', onCancel);
      host.removeEventListener('pointer-move', onPointerMove);
      host.removeEventListener('mode-change', onModeChange);
      win?.removeEventListener('resize', syncTargets);
    },
  };
}
