/** messages.ts: every user-facing sentence of the landing page (/) and the simulator page (/simulator/), in one place. */
export const messages = {
  chrome: {
    homeLabel: 'Planchette Kit',
    cameraOff: 'Camera off',
    cameraOn: 'Camera on',
    inputMode: 'Input mode',
  },
  landing: {
    title: 'Planchette Kit',
    appName: 'Planchette Kit',
    heroLabel: 'About Planchette Kit',
    heroTitle: 'Point. Hold. Select.',
    /** The planchette idea in one line. */
    heroLine: 'A planchette glides to a letter and waits; your app can select the same way, with a head, a switch or a pause.',
    intro:
      'Planchette Kit is a hands-free web template, with a head pointer, dwell selection and switch scanning, and it is not a medical device.',
    /** The privacy sentence: shown once, on the landing page (and in the README). */
    privacy: 'Everything stays on this device. No camera picture is stored or sent.',
    /** Shown at the top of narrow screens, where the first-run hint is out of view. */
    noCamera: 'No camera? Choose Mouse and click a button, or choose Switch scanning and press Space.',
    cardsLabel: 'Pages',
    cards: {
      board: { title: 'Communication Board', text: 'Spell words, quick phrases and spoken output.' },
      seance: { title: 'Séance practice game', text: 'A friendly spirit spells; you select each letter.' },
      demo: { title: 'Skeleton demo', text: 'Every input mode on a small grid of spirits.' },
      simulator: { title: 'Dwell simulator', text: 'How the 2100 ms default dwell time was chosen.' },
    },
    cancel: 'Cancel',
    cancelHelp: 'Stops a selection in progress',
    restArea: 'Rest area',
    restAreaShort: 'Look here to pause',
    restAreaHelp: 'Rest area. Nothing here is selected.',
    going: (title: string): string => `Opening ${title}.`,
    cancelled: 'Cancelled. Nothing was opened.',
  },
  controls: {
    inputMode: 'Input mode',
    modes: {
      headDwell: 'Head + dwell',
      headGesture: 'Head + gesture',
      scan: 'Switch scanning',
      gestureScan: 'Gesture scanning',
      mouse: 'Mouse',
    },
    startCamera: 'Start camera',
    stopCamera: 'Stop camera',
    calibrate: 'Calibrate',
    cameraStopped: 'Camera stopped.',
    calibrateNeedsCamera: 'Calibration uses your head: press Start camera first.',
    needsCameraHint:
      'Head and gesture modes need the camera: press Start camera. Or choose switch scanning or the mouse; they work without it.',
    firstRunHint: 'Choose an input mode, or press Start camera. No camera? Mouse, or scanning with Space.',
    /** Empty on purpose: the landing page shows the privacy sentence once, under its introduction (`landing.privacy`). */
    privacyHint: '',
    calibrationFinished: 'Calibration finished.',
    calibrationStopped: 'Calibration stopped.',
    calibrationWorking: 'Calibration…',
    calibrationSteps: {
      centre: 'Calibration: look straight at the screen and hold still.',
    },
  },
  simulator: {
    appName: 'Dwell simulator',
    /** The chart (site/simulator.ts draws it from the #board-sweep table). */
    chart: {
      xAxis: 'Dwell time (seconds)',
      yAxis: 'Accidental per 100',
      limit: 'the limit',
      oldDefault: 'old default',
      chosen: 'chosen',
      /** The text alternative, one sentence per layout, from the same table. */
      describe: (layout: string, points: string): string => `${layout}: ${points}.`,
      point: (value: string, ms: string): string => `${value} at ${ms} ms`,
      summary:
        'Every line falls as the dwell time grows. The limit is 10 per 100. At the old default of 1400 ms every layout is far above it; at the chosen 2100 ms every layout is below it.',
    },
  },
} as const;
