# @blockintelai/planchette-kit

The input layer of [Planchette Kit](https://github.com/4KInc/planchette-kit): make a web app work without hands.

- **Head + dwell:** point with your head (MediaPipe Face Landmarker, in the browser) and hold still to select.
- **Head + gesture:** point with your head, then open your mouth or raise your brows to select.
- **Switch scanning:** a highlight steps through the targets and one press selects. No camera needed.
- **Mouse:** a fallback for a carer.

Framework-free TypeScript. Everything runs on the device: no camera picture is stored or sent, and nothing is loaded from a CDN.

Inside this repository the package is named `@planchette/skeleton` (the apps import it by that name); on npm it is `@blockintelai/planchette-kit`.

**Status: 0.1, early.** Not a medical device, and not yet tested with real users. The API may change before 1.0.

## Install

```sh
npm install @blockintelai/planchette-kit
```

## Use it (about 15 lines)

```ts
import { createPlanchette } from '@blockintelai/planchette-kit';

const screen = () => ({ width: window.innerWidth, height: window.innerHeight });
const planchette = createPlanchette({ screen: screen(), profile: { mode: 'head + dwell' } });
for (const id of ['yes', 'no']) {
  const { x, y, width, height } = document.getElementById(id)!.getBoundingClientRect();
  planchette.registerTarget(id, { x, y, width, height });
}
planchette.addEventListener('select', (event) => {
  document.getElementById('said')!.textContent = event.detail.targetId;
});
window.addEventListener('resize', () => planchette.setScreen(screen()));
void planchette.startCamera();
```

## Serve the head-tracking files yourself

Head pointing needs three files on your own origin, at `/mediapipe/` by default (change it with the `assetsUrl` option):

- `vision_wasm_internal.js` and `vision_wasm_internal.wasm`, from `node_modules/@mediapipe/tasks-vision/wasm/`;
- `face_landmarker.task`, from `node_modules/@blockintelai/planchette-kit/assets/`.

If the camera is refused, fails to load or sees no face, the kit reports which, so your app can offer switch scanning or the mouse instead.

## UI helpers

`@blockintelai/planchette-kit/ui` has the dwell ring and shared page pieces used by the two example apps.

## Check your layout for accidental selections

Dwell selects whatever the pointer rests on, including a word someone is only reading. The companion package [`@blockintelai/dwell-sim-mcp`](https://www.npmjs.com/package/@blockintelai/dwell-sim-mcp) drives this kit's real dwell engine with six simulated users and reports accidental selections per 100 intended. On the example board it rejected the kit's own 1400 ms default; the kit ships at 2100 ms (worst case 9.2 per 100, under a limit of 10). The simulated users are models, not people.

## Links

- Repository, two example apps, and the Kiro power: https://github.com/4KInc/planchette-kit
- Live demo: https://planchette-kit-lwmxdereeq-uc.a.run.app
- Licence: MIT
