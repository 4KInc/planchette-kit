/**
 * board-chrome.ts: the Board's shared chrome (skeleton app-chrome.ts), in its side-column layout: the
 * "Planchette Kit" home link and the camera button at the top of the side column, the input mode and
 * Settings under them, and the notice in the column's last row (docs/shared-chrome.md). The Board's name
 * stays the page's visually hidden h1, and the privacy line is the Status panel's own hint, so neither is
 * drawn again here. main.ts calls this before the DOM layer registers the page's targets; the tests call
 * it to build the same page.
 */
import { mountAppChrome, type AppChrome, type ChromeHost } from '@planchette/skeleton/ui';
import { messages } from './messages.js';
export function mountBoardChrome(doc: Document, homeHref: string, host?: ChromeHost): AppChrome {
  return mountAppChrome({
    document: doc,
    ...(host === undefined ? {} : { host }),
    homeHref,
    layout: 'column',
    showName: false,
    text: {
      homeLabel: messages.chrome.homeLabel,
      cameraOff: messages.chrome.cameraOff,
      cameraOn: messages.chrome.cameraOn,
      appName: messages.page.heading,
      notice: messages.notMedicalDevice,
      inputMode: messages.controls.inputMode,
      settings: messages.controls.settings,
    },
  });
}
