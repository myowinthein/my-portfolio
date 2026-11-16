// One character scale across routes, perches, desktop, mobile and carrying.
// Artwork calibration compensates for differently drawn source poses.
export const NYO_SIZE = Object.freeze({ width: 84, height: 91, scale: 1 });
// Match the generated atlases to the original core palette. Contrast runs
// before brightness, deepening navy without turning the cream markings grey.
export const NYO_PALETTE = Object.freeze({
  core: { contrast: 1, brightness: 1 },
  extra: { contrast: 1, brightness: 1 },
  actions: { contrast: 1.06, brightness: 0.915 },
  special: { contrast: 1.12, brightness: 0.88,
    rows: { 2: { contrast: 1.115, brightness: 0.93 } } },
});
export const NYO_RULES = Object.freeze({
  walkSpeed: 72, runSpeed: 135, runAcceleration: 450, runDeceleration: 450,
  runSeconds: 1.8, runCooldown: 15, runEnergy: 65, runPlayfulness: 0.6,
  climbSpeed: 52, climbBurst: 90, climbRest: 0.8, climbCooldown: 20,
  climbEnergy: 35, climbMaxHeight: 350, ledgePause: 0.45,
  prepareSeconds: 1.2, landingSeconds: 0.6, sleepySeconds: 3.2,
  stretchSeconds: 2.2, investigateSeconds: 1.2, petSeconds: 1.6,
  reachSeconds: 1.2, themeSeconds: 1.2, proudSeconds: 1.4,
  minimumSleep: 8, tiredEnergy: 24, runCycleDistance: 72, sleepFrameSeconds: .4,
  jumpCost: 3, parachuteHeight: 140, parachuteDelay: 0.5,
  parachuteChance: 0.35, parachuteCooldown: 60, parachuteSpeed: 140,
});
// Active pose changes use short beats; longer holds belong to anticipation,
// the peak of a stretch/yawn, or a settled posture, not every drawing.
const beat = 1 / 12;
const sixBeats = () => Array(6).fill(beat);
export const NYO_CLIPS = Object.freeze({
  prepare: { sheet: 'actions', row: 0, durations: [beat, beat, beat, beat, NYO_RULES.prepareSeconds - 5 * beat, beat] },
  land: { sheet: 'actions', row: 1, durations: Array(6).fill(NYO_RULES.landingSeconds / 6) },
  sit: { sheet: 'actions', row: 2, durations: sixBeats() },
  sleepy: { sheet: 'actions', row: 3, durations: [.8, beat, .4, beat, beat, beat] },
  stretch: { sheet: 'actions', row: 4, durations: [beat, beat, beat, 1, beat, beat] },
  investigate: { sheet: 'actions', row: 5, durations: [beat, beat, .25, beat, beat, beat] },
  pet: { sheet: 'actions', row: 6, durations: [beat, beat, .5, beat, beat, beat] },
  theme: { sheet: 'actions', row: 7, durations: [beat, beat, .25, beat, beat, beat] },
  proud: { sheet: 'special', row: 0, durations: sixBeats() },
  reach: { sheet: 'special', row: 1, durations: [beat, beat, beat, .2, beat, beat] },
  carried: { sheet: 'special', row: 2, durations: [1.6, .1, .1, .1, .1, 1.6], loop: true },
  parachute: { sheet: 'special', row: 4, durations: Array(6).fill(1 / 6), loop: true },
});
export const NYO_ENERGY = Object.freeze({
  idle: 0.35, wait: 0.2, sit: 0.55, sleepy: 0.1, sleep: 4,
  walk: -0.55, run: -1.8, climb: -1.5, hang: -0.1, ledge: -0.1,
  jump: -0.3, fall: -0.15, prepare: -0.15, land: -0.25,
  stretch: -0.1, investigate: -0.15, pet: -0.1, reach: -0.1,
  wave: -0.15, proud: 0.2, sad: 0.2, carried: 0,
});

// Each event has a small semantic vocabulary. Pick once per event, never on a timer.
export const NYO_EMOTES = Object.freeze({
  ambientGap: 20,
  climbsPerCelebration: 3,
  reactions: {
    confused: { symbols: ['?'], seconds: 1.2, cooldown: 4, priority: 3, pose: 'confused' },
    missedLanding: { symbols: ['😮'], seconds: 1.5, cooldown: 4, priority: 3, pose: 'startled' },
    ceiling: { symbols: ['😮'], seconds: 1.2, cooldown: 4, priority: 3, pose: 'startled' },
    affection: { symbols: ['♥', '♡'], seconds: 2, cooldown: 3, priority: 4, modes: ['pet'], direct: true },
    greeting: { symbols: ['👋'], seconds: 1.3, cooldown: 90, priority: 1, modes: ['wave'], ambient: true, chance: 0.4 },
    achievement: { symbols: ['✨', '⭐'], seconds: 1.4, cooldown: 60, priority: 2, modes: ['proud'], ambient: true },
    sleep: { symbols: ['Zzz'], modes: ['sleep'] },
  },
});
