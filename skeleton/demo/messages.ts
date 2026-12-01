/** messages.ts: every user-facing sentence of the skeleton demo (/demo/), in one place so it can be reviewed and translated. */
export const messages = {
  chrome: {
    homeLabel: 'Planchette Kit',
    appName: 'Skeleton demo: summon a spirit',
    cameraOff: 'Camera off',
    cameraOn: 'Camera on',
    notice: 'Planchette Kit is not a medical device and not a replacement for an AAC system assessed by a speech-language therapist.',
    privacy: 'Everything stays on this device. No camera picture is stored or sent.',
  },
  controls: {
    inputMode: 'Input mode',
    modes: {
      headDwell: 'Head + dwell',
      headGesture: 'Head + gesture',
      scan: 'Switch scanning (hold Space)',
      gestureScan: 'Gesture scanning',
      mouse: 'Mouse (click)',
    },
    startCamera: 'Start camera',
    stopCamera: 'Stop camera',
    calibrate: 'Calibrate',
    cameraStopped: 'Camera stopped.',
    calibrateNeedsCamera: 'Calibration uses your head: press Start camera first.',
    needsCameraHint:
      'Head and gesture modes need the camera: press Start camera. Or choose switch scanning or the mouse; they work without it.',
    firstRunHint: 'Choose an input mode, or press Start camera.',
    /** Empty on purpose: this page already shows the privacy line in its footer, and one sentence is shown once. */
    privacyHint: '',
    calibrationFinished: 'Calibration finished. Your range is saved in the profile.',
    calibrationStopped: 'Calibration stopped.',
    calibrationWorking: 'Calibration…',
    calibrationSteps: {
      centre: 'Calibration: look straight at the screen and hold still.',
      left: 'Calibration: turn your head to the left as far as is comfortable.',
      right: 'Calibration: turn your head to the right as far as is comfortable.',
      up: 'Calibration: tilt your head up as far as is comfortable.',
      down: 'Calibration: tilt your head down as far as is comfortable.',
      rest: 'Calibration: relax your face.',
      gesture: 'Calibration: make your switch gesture, held.',
    },
  },
  spirits: {
    ghost: 'Ghost',
    pumpkin: 'Pumpkin',
    bat: 'Bat',
    witch: 'Witch',
    skull: 'Skull',
    spider: 'Spider',
    candle: 'Candle',
    cauldron: 'Cauldron',
    moon: 'Moon',
  },
  log: {
    start: 'Choose a spirit.',
    nothingToUndo: 'Nothing to undo.',
    undone: (label: string): string => `Undone: ${label}.`,
    summoned: (label: string): string => `Summoned: ${label}.`,
    cancelled: 'Cancelled. Nothing was added.',
    exported: 'Profile exported into the box. Copy it to keep it.',
    imported: (changes: readonly string[]): string =>
      changes.length === 0 ? 'Profile imported.' : `Profile imported. ${changes.join('; ')}.`,
  },
} as const;
