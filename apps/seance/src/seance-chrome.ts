/**
 * seance-chrome.ts: Séance's shared chrome (skeleton app-chrome.ts), in its side-column layout: the
 * "Planchette Kit" home link and the camera button at the top of the side column, the input mode and
 * Settings under them, and the name, the notice and the privacy line in the column's last row
 * (docs/shared-chrome.md). main.ts calls this before the DOM layer registers the page's targets; the
 * tests call it to build the same page.
 */
import { mountAppChrome, type AppChrome, type ChromeHost } from '@planchette/skeleton/ui';
import { messages } from './messages.js';
export function mountSeanceChrome(doc: Document, homeHref: string, host?: ChromeHost): AppChrome {
  return mountAppChrome({
    document: doc,
    ...(host === undefined ? {} : { host }),
    homeHref,
    layout: 'column',
    text: {
      ...messages.chrome,
      appName: messages.page.heading,
      notice: messages.notice,
      inputMode: messages.controls.inputMode,
      settings: messages.controls.settings,
    },
  });
}
