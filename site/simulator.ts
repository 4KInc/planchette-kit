/**
 * The simulator page (/simulator/): static text and tables (in simulator/index.html) under the shared header
 * and footer. No Planchette instance and no camera: the header shows the home link (a plain link here),
 * the page's name and "Camera off".
 */
/// <reference types="vite/client" />
import { mountAppChrome } from '@planchette/skeleton/ui';
import { messages } from './messages.js';
mountAppChrome({
  document,
  homeHref: import.meta.env.BASE_URL,
  controls: false,
  text: { ...messages.chrome, appName: messages.simulator.appName },
});
