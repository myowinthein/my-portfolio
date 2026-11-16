// One character scale across routes, perches, desktop, mobile and carrying.
// Artwork calibration compensates for differently drawn source poses.
export const NYO_SIZE = Object.freeze({ width: 84, height: 91, scale: 1 });
export const NYO_RULES = Object.freeze({
  walkSpeed: 72, runSpeed: 135, runAcceleration: 450, runDeceleration: 450,
  runSeconds: 1.8, runCooldown: 15, runEnergy: 65, runPlayfulness: 0.6,
  climbSpeed: 52, climbBurst: 90, climbRest: 0.8, climbCooldown: 20,
  climbEnergy: 35, climbMaxHeight: 350, ledgePause: 0.45,
  prepareSeconds: 1.2, landingSeconds: 0.72, sleepySeconds: 4.6,
  stretchSeconds: 5.4, minimumSleep: 8, tiredEnergy: 24,
  jumpCost: 3, parachuteHeight: 140, parachuteDelay: 0.5,
  parachuteChance: 0.35, parachuteCooldown: 60, parachuteSpeed: 140,
});
export const NYO_ENERGY = Object.freeze({
  idle: 0.35, wait: 0.2, sit: 0.55, sleepy: 0.1, sleep: 4,
  walk: -0.55, run: -1.8, climb: -1.5, hang: -0.1, ledge: -0.1,
  jump: -0.3, fall: -0.15, prepare: -0.15, land: -0.25,
  stretch: -0.1, investigate: -0.15, pet: -0.1, reach: -0.1,
  wave: -0.15, proud: 0.2, sad: 0.2, carried: 0,
});
