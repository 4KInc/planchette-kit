/**
 * board-page.ts: board/index.html as the browser builds it before the DOM layer runs: the page's markup,
 * scripts removed, with the shared chrome mounted (board-chrome.ts), so the tests see the same home link,
 * camera button, input mode control, Settings button and notice that main.ts adds. Needs a DOM (jsdom).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mountBoardChrome } from '../src/board-chrome';
export const boardHtmlSource = readFileSync(resolve(import.meta.dirname, '../../../board/index.html'), 'utf8');
/** A new document holding the Board page with its chrome. */
export function boardDocument(): Document {
  const d = new DOMParser().parseFromString(boardHtmlSource, 'text/html');
  d.querySelectorAll('script').forEach((s) => s.remove());
  mountBoardChrome(d, '/');
  return d;
}
/** The Board page's body markup, with its chrome. */
export function boardBodyHtml(): string {
  return boardDocument().body.innerHTML;
}
