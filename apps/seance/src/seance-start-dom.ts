/**
 * seance-start-dom.ts: the Start view (requirements.md, Requirement 20). It draws the choice (which Round type and
 * which Follow speed are pressed, whether Follow is available, the hint lines) and lists the elements to register.
 * It registers nothing itself: seance-dom.ts does that, with the arrival guard.
 */
import type { InputMode } from '@planchette/skeleton';
import { FOLLOW_SPEEDS } from './follow-speed.js';
import { messages } from './messages.js';
import { hasPointer, type SeancePrefs } from './round-type.js';
export const TYPE_IDS = ['type-spell', 'type-follow'] as const;
export const SPEED_IDS = ['speed-slow', 'speed-medium', 'speed-fast'] as const;
export interface StartDom {
  /** Shows the saved choice and what the mode allows. Safe to call again (a mode change, a choice). */
  draw(prefs: SeancePrefs, mode: InputMode, reducedMotion: boolean): void;
  /** The elements to register as targets for this mode: the disabled Follow card is left out. */
  targets(mode: InputMode): HTMLElement[];
}
export function mountStartDom(doc: Document): StartDom {
  const el = (id: string): HTMLButtonElement => doc.getElementById(id) as HTMLButtonElement;
  const hint = doc.getElementById('start-hint')!;
  const typeEls = TYPE_IDS.map(el);
  const speedEls = SPEED_IDS.map(el);
  const beginEl = el('begin');
  return {
    draw(prefs, mode, reducedMotion) {
      const followOk = hasPointer(mode);
      el('type-spell').setAttribute('aria-pressed', String(prefs.roundType === 'spell'));
      // The saved choice never changes with the mode: Follow stays pressed while it is unavailable.
      el('type-follow').setAttribute('aria-pressed', String(prefs.roundType === 'follow'));
      const follow = el('type-follow');
      if (followOk) {
        follow.removeAttribute('aria-disabled');
        follow.removeAttribute('data-disabled');
        follow.removeAttribute('tabindex');
        follow.disabled = false;
      } else {
        follow.setAttribute('aria-disabled', 'true');
        follow.dataset.disabled = 'true';
        follow.tabIndex = -1;
        follow.disabled = true;
      }
      FOLLOW_SPEEDS.forEach((speed, i) => speedEls[i]!.setAttribute('aria-pressed', String(prefs.followSpeed === speed)));
      const lines: string[] = [];
      if (!followOk) lines.push(messages.start.needsPointer);
      if (reducedMotion) lines.push(messages.start.reducedMotion);
      hint.replaceChildren(
        ...lines.map((text) => {
          const p = doc.createElement('p');
          p.textContent = text;
          return p;
        }),
      );
    },
    targets(mode) {
      return [...typeEls.filter((e) => e.id !== 'type-follow' || hasPointer(mode)), ...speedEls, beginEl];
    },
  };
}
