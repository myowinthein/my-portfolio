import { canRun, chooseDestination, considerClimb, routeTo } from "./nyo-behavior";
import { NYO_CLIPS, NYO_EMOTES, NYO_ENERGY, NYO_RULES, NYO_SIZE } from "./nyo-config";
import { climbGrip, frameMetrics } from "./nyo-art";
import { clearNyoEmote, createEmoteState, emitNyoEmote } from "./nyo-emotes";

export const NYO_WIDTH = NYO_SIZE.width;
export const NYO_HEIGHT = NYO_SIZE.height;
export const GRAVITY = 1100;
const WALK_SPEED = NYO_RULES.walkSpeed;
const JUMP_SPEED = 460;
const MIN_JUMP_SPEED = 300;
const MAX_JUMP_X_SPEED = 320;
const MIN_CROSS_JUMP = 28;
const BODY_RADIUS = 19;
const FOOT_RADIUS = 10;

// Core loads first; extra and the dedicated action/special atlases warm lazily.
export const CORE_COLS = 8;
export const CORE_ROWS = 5;
export const EXTRA_COLS = 8;
export const EXTRA_ROWS = 8;

export const NYO_ANIMATIONS = {
  idle: { sheet: "core", row: 0, frames: 6, fps: 6 },
  right: { sheet: "core", row: 1, frames: 8, fps: 9 },
  left: { sheet: "core", row: 2, frames: 8, fps: 9 },
  jump: { sheet: "core", row: 3, frames: 5, fps: 6 },
  wait: { sheet: "core", row: 4, frames: 6, fps: 6 },
  wave: { sheet: "extra", row: 0, frames: 4, fps: 6 },
  sad: { sheet: "extra", row: 1, frames: 8, fps: 8 },
  proud: { sheet: "extra", row: 2, frames: 6, fps: 6 },
  // Row 3 is a set of held single-frame expressions in the source art, not a
  // walk-style cycle - only specific frames are used, briefly, as pose overrides.
  confused: { sheet: "extra", row: 3, frame: 2 },
  startled: { sheet: "extra", row: 3, frame: 3 },
  // Borrowed from two frames in the sad loop that read as "curled up" on
  // their own, not distressed - used as a settling-down pose late in
  // "sleepy", so falling asleep isn't a hard cut from sitting upright.
  curl: { sheet: "extra", row: 1, frame: 3 },
  // Two forward-only paw cycles per 90px climbing burst. Tying frames to
  // distance freezes the pose during wall rests instead of cycling in place.
  climb: { sheet: "extra", row: 6, frames: 6, cycleDistance: 45 },
  sleep: { sheet: "extra", row: 7, frames: 6, fps: 3 },
};

export const footOffset = (sheet, row, frame) => frameMetrics({ sheet, row, frame }).sole;

export function gazeCell(dx, dy) {
  const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  const index = Math.round(angle / 22.5) % 16;
  return { sheet: "extra", row: 4 + Math.floor(index / 8), frame: index % 8 };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
// Nyo lands on the width of his paws, not only on his exact center point.
const hasFooting = (pet, platform) => pet.x >= platform.left - FOOT_RADIUS && pet.x <= platform.right + FOOT_RADIUS;
function enter(pet, mode) {
  if (mode === "fall" && pet.mode !== "fall") {
    pet.fallStartY = pet.y; pet.airTime = 0; pet.parachuteTried = false; pet.parachute = false;
  }
  if (mode === "jump") { pet.parachute = false; pet.airTime = 0; }
  pet.mode = mode; pet.time = 0;
}

export function createPet(world, viewport, random = Math.random) {
  const visible = world.platforms.filter((p) => p.top > viewport.top + 100 && p.top < viewport.bottom - 50 && p.right - p.left > 65);
  const platform = visible[0] ?? world.platforms.find((p) => p.id === "floor");
  const x = platform ? clamp(platform.left + 36, 38, world.width - 110) : 60;
  return {
    x, y: clamp(platform ? platform.top - 110 : viewport.top + 100, viewport.top + 90, viewport.bottom - 16),
    vx: 0, vy: 0, direction: random() > 0.5 ? 1 : -1,
    mode: "fall", time: 0, ground: null, target: null, wall: null,
    previous: null, previousUntil: 0, hops: 0, wait: 1.2,
    clock: 0, energy: 90, curiosity: 0.8, playfulness: 0.65,
    visited: [], failed: [], intent: null, jumpGoal: null,
    runAfter: 0, climbAfter: 0, parachuteAfter: 0, pawAfter: 0,
    climbDecision: null, walkDistance: 0, runDistance: 0,
    fallStartY: platform ? platform.top - 110 : viewport.top + 100,
    airTime: 0, parachute: false, parachuteTried: false, parachuteTime: 0,
    lookDirection: 1, arrivalKind: null,
    selectionAfter: 0, chaseAfter: 0, reactionAfter: 0, themeAfter: 0,
    ...createEmoteState(), emoteQuiet: false, climbSuccesses: 0, climbGoal: null,
    celebrateLanding: false, restAfter: 8, climbDistance: 0,
    // Brief single-frame face override, same pattern as emote/emoteUntil, but
    // for body pose. Doesn't touch pet.mode, so it never disturbs physics.
    poseOverride: null, poseUntil: 0,
  };
}

const REST_MODES = ["idle", "proud", "sad", "wait", "wave", "sit", "stretch", "investigate", "pet", "reach"];
export function updateEnergy(pet, dt, mode = pet.mode) {
  const rate = mode === "climb" && pet.climbRest > 0 ? 0.1 : (NYO_ENERGY[mode] ?? -0.15);
  pet.energy = clamp(pet.energy + Math.max(0, dt) * rate, 0, 100);
}
function progressRest(pet, random = Math.random) {
  if (pet.mode === "land") {
    if (pet.time >= NYO_RULES.landingSeconds) {
      const next = pet.arrivalKind ? "investigate" : pet.hardLanding ? "sad" : "proud";
      pet.wait = next === "investigate" ? NYO_RULES.investigateSeconds : next === "sad" ? 1.5 : NYO_RULES.proudSeconds;
      pet.arrivalKind = null; enter(pet, next);
      if (pet.celebrateLanding && next === "proud") emitNyoEmote(pet, "achievement", random);
      pet.celebrateLanding = false;
    }
    return true;
  }
  if (pet.mode === "sleepy") {
    if (pet.time >= pet.wait) { pet.wait = NYO_RULES.minimumSleep; enter(pet, "sleep"); }
    return true;
  }
  if (pet.mode === "sleep") {
    if (pet.time >= NYO_RULES.minimumSleep && pet.energy >= 99.999) {
      pet.energy = 100; pet.wait = NYO_RULES.stretchSeconds; clearNyoEmote(pet); enter(pet, "stretch");
    }
    return true;
  }
  return false;
}
export function stepRestingPet(pet, seconds) {
  const dt = Math.min(Math.max(seconds, 0), 0.1);
  pet.time += dt; pet.clock += dt; updateEnergy(pet, dt);
  if (progressRest(pet)) return;
  if (pet.mode !== "idle" && pet.time >= pet.wait) { pet.wait = 1.5; enter(pet, "idle"); }
}
export function petMemory(pet) {
  return Object.fromEntries(["clock", "energy", "curiosity", "playfulness", "visited", "failed",
    "selectionAfter", "chaseAfter", "reactionAfter", "themeAfter", "runAfter", "climbAfter",
    "parachuteAfter", "pawAfter", "restAfter", "climbSuccesses", "emoteHistory"].map(key => [key, pet[key]]));
}
export function relocatePet(pet, world, viewport) {
  const resting = ["sleep", "sleepy", "stretch", "sit"].includes(pet.mode);
  const candidates = world.platforms.filter(p => p.top >= viewport.top + NYO_HEIGHT &&
    p.top <= viewport.bottom - 12 && p.right - p.left >= (resting ? 100 : 65));
  const surface = candidates.find(p => p.id !== "floor") ?? candidates.find(p => p.id === "floor") ?? world.platforms.find(p => p.id === "floor");
  const memory = petMemory(pet), oldMode = pet.mode, oldTime = pet.time, oldWait = pet.wait;
  Object.assign(pet, createPet(world, viewport), memory, { intent: null, target: null,
    wall: null, jumpGoal: null, jumpPoint: null, poseOverride: null, climbDecision: null,
    previous: null, previousUntil: 0, vx: 0, vy: 0, parachute: false });
  if (surface) {
    pet.x = clamp(surface.left + 36, 36, world.width - 110); pet.y = surface.top; pet.ground = surface.id;
    pet.mode = resting ? oldMode : "idle"; pet.time = resting ? oldTime : 0; pet.wait = resting ? oldWait : 1.2;
  }
  return pet;
}

export function continuePetInScene(pet, world, viewport, position) {
  const floor = world.platforms.find(surface => surface.id === "floor");
  const bottom = floor?.top ?? viewport.bottom - 12;
  const top = Math.min((world.ceiling ?? viewport.top) + NYO_HEIGHT, bottom);
  pet.x = clamp(position.x, world.xBounds?.left ?? 30, world.xBounds?.right ?? world.width - 100);
  pet.y = clamp(position.y, top, bottom);
  const support = world.platforms.find(surface =>
    surface.top >= top && Math.abs(surface.top - pet.y) <= 12 && hasFooting(pet, surface));

  Object.assign(pet, {
    ground: support?.id ?? null, wall: null, ignoreWall: null, previous: null, previousUntil: 0,
    target: null, intent: null, jumpGoal: null, jumpPoint: null, climbGoal: null, climbDecision: null,
    arrivalKind: null, celebrateLanding: false, poseOverride: null, vx: 0, vy: 0,
    airTime: 0, fallStartY: pet.y, parachute: false, parachuteTried: false,
  });
  if (support) {
    pet.y = support.top;
    pet.wait = 0.8;
    enter(pet, "idle");
  } else {
    enter(pet, "fall");
  }
}
function arrive(pet) {
  pet.lookDirection = pet.intent?.x >= pet.x ? 1 : -1;
  pet.intent = null; pet.target = null; pet.vx = 0; pet.wait = NYO_RULES.investigateSeconds;
  clearNyoEmote(pet); enter(pet, "investigate");
}

export function jumpVelocity(from, target) {
  const dy = target.y - from.y;
  const dx = target.x - from.x;
  if (Math.abs(dx) < MIN_CROSS_JUMP) return null;
  // Use only as much upward power as the ledge needs. Low and level hops then
  // travel diagonally instead of looking like full-strength vertical jumps,
  // while the cap keeps genuinely high tops reserved for wall climbing.
  const rise = Math.max(0, -dy);
  const jumpSpeed = Math.min(JUMP_SPEED, Math.max(MIN_JUMP_SPEED, Math.sqrt(2 * GRAVITY * rise) + 48));
  const discriminant = jumpSpeed ** 2 + 2 * GRAVITY * dy;
  if (discriminant < 0) return null;
  const seconds = (jumpSpeed + Math.sqrt(discriminant)) / GRAVITY;
  const vx = dx / seconds;
  return Math.abs(vx) <= MAX_JUMP_X_SPEED ? { vx, vy: -jumpSpeed } : null;
}

function startJump(pet, point, random = Math.random) {
  const velocity = jumpVelocity(pet, point);
  if (!velocity) return false;
  if (pet.mode !== "ledge") pet.climbGoal = null;
  Object.assign(pet, velocity);
  // Only borderline climbs sometimes undershoot; the resulting arc still uses gravity.
  if (point.y < pet.y - 65 && random() < 0.12) pet.vy *= 0.88;
  pet.jumpGoal = point.id ?? null;
  pet.jumpPoint = { x: point.x, y: point.y };
  pet.energy = Math.max(0, pet.energy - NYO_RULES.jumpCost);
  pet.direction = velocity.vx >= 0 ? 1 : -1;
  pet.previous = pet.ground; pet.previousUntil = pet.clock + 15;
  pet.ground = null;
  pet.target = null;
  pet.hops += 1;
  enter(pet, "jump");
  return true;
}

function planWalk(pet, world, random) {
  const support = world.platforms.find(p => p.id === pet.ground);
  if (!support) { pet.ground = null; enter(pet, "fall"); return; }
  pet.target = null;
  if (pet.energy < NYO_RULES.tiredEnergy && support.right - support.left > 90) {
    pet.intent = null; pet.wait = NYO_RULES.sleepySeconds; clearNyoEmote(pet); enter(pet, "sleepy"); return;
  }
  if (!pet.intent && pet.clock > pet.restAfter && random() < 0.2) {
    pet.restAfter = pet.clock + 12; pet.wait = 4.5;
    enter(pet, random() < 0.7 ? "sit" : "wave");
    if (pet.mode === "wave") emitNyoEmote(pet, "greeting", random);
    return;
  }
  if (pet.intent && (pet.intent.until < pet.clock ||
      (pet.intent.kind !== "chase" && !world.platforms.some(p => p.id === pet.intent.id)))) pet.intent = null;
  if (pet.intent && (pet.intent.kind === "chase" || Math.abs(pet.intent.y - pet.y) < 6)) {
    const destination = clamp(pet.intent.x, support.left + 8, support.right - 8);
    if (Math.abs(destination - pet.x) < 20) { arrive(pet); return; }
    pet.target = { kind: "walk", launchX: destination };
    pet.direction = destination >= pet.x ? 1 : -1;
    const chance = clamp(0.2 + pet.playfulness * 0.45 + pet.energy / 100 * 0.2, 0.2, 0.85);
    if (canRun(pet, world, destination) && random() < chance) {
      pet.runAfter = pet.clock + NYO_RULES.runCooldown; pet.runDistance = 0; pet.vx = 0;
      pet.runStopping = false; enter(pet, "run"); return;
    }
  } else {
    const destinations = pet.intent ? world.platforms.filter(p => p.id === pet.intent.id) : chooseDestination(pet, world, random);
    for (const next of destinations) {
      const route = routeTo(pet, world, next, jumpVelocity);
      if (!route) continue;
      if (route.kind === "wall-jump") {
        const wall = world.walls.find(w => w.id === route.id);
        if (!wall || !considerClimb(pet, wall, random)) continue;
      }
      pet.target = route;
      if (!pet.intent) pet.intent = { id: next.id, x: route.x, y: next.top, kind: "explore", until: pet.clock + 16 };
      break;
    }
    if (pet.intent && !pet.target) {
      pet.failed.push({ id: pet.intent.id, until: pet.clock + 15 });
      pet.intent = null; emitNyoEmote(pet, "confused", random);
    }
  }
  if (pet.target) pet.direction = pet.target.launchX >= pet.x ? 1 : -1;
  else if (pet.x > world.width - 180) pet.direction = -1;
  else if (pet.x < 90) pet.direction = 1;
  else pet.direction = random() > 0.5 ? 1 : -1;
  enter(pet, "walk");
}

function catchWall(pet, world, oldX, random) {
  const wall = world.walls.find(w => w.id !== pet.ignoreWall && w.bottom > pet.y - 65 && w.top < pet.y - 16 && (
    (pet.vx > 0 && oldX + BODY_RADIUS <= w.left && pet.x + BODY_RADIUS >= w.left) ||
    (pet.vx < 0 && oldX - BODY_RADIUS >= w.right && pet.x - BODY_RADIUS <= w.right)));
  if (!wall) return false;
  const direction = pet.vx > 0 ? 1 : -1;
  pet.x = direction > 0 ? wall.left - BODY_RADIUS : wall.right + BODY_RADIUS;
  if (wall.top <= (world.ceiling ?? 4) + 75 || !considerClimb(pet, wall, random)) {
    pet.vx = pet.ground ? 0 : -pet.vx * 0.35;
    pet.direction = -direction; pet.target = null; pet.intent = null;
    if (pet.mode === "run") { pet.wait = 1.5; enter(pet, "wait"); }
    return true;
  }
  pet.direction = direction; pet.wall = wall.id; pet.ground = null;
  pet.climbGoal = wall.id;
  pet.vx = 0; pet.vy = 0; pet.climbDistance = 0; pet.climbRest = 0;
  pet.climbAfter = pet.clock + NYO_RULES.climbCooldown;
  enter(pet, "hang"); return true;
}

function landOn(pet, platform) {
  const reachedPoint = pet.jumpPoint && Math.abs(pet.jumpPoint.y - platform.top) < 6 && Math.abs(pet.jumpPoint.x - pet.x) < 30;
  if (pet.jumpGoal && pet.jumpGoal !== platform.id && !reachedPoint) {
    pet.failed.push({ id: pet.jumpGoal, until: pet.clock + 18 });
    pet.intent = null; emitNyoEmote(pet, "missedLanding");
  }
  pet.jumpGoal = null;
  if (platform.id !== "floor") pet.visited = [...pet.visited.filter((id) => id !== platform.id), platform.id].slice(-5);
  if (pet.intent?.id === platform.id || (pet.intent?.kind === "selection" && reachedPoint)) {
    pet.arrivalKind = pet.intent.kind === "selection" ? "selection" : null;
    pet.lookDirection = pet.intent.x >= pet.x ? 1 : -1;
    clearNyoEmote(pet); pet.intent = null;
  }
  pet.jumpPoint = null;
  pet.hardLanding = pet.vy > 650;
  if (pet.climbGoal === platform.id && !pet.hardLanding) {
    pet.climbSuccesses += 1;
    pet.celebrateLanding = pet.climbSuccesses % NYO_EMOTES.climbsPerCelebration === 0;
  } else pet.celebrateLanding = false;
  pet.climbGoal = null;
  pet.y = platform.top; pet.vx = 0; pet.vy = 0;
  pet.ground = platform.id;
  pet.wall = null;
  pet.ignoreWall = null; pet.climbDecision = null; pet.parachute = false;
  pet.wait = pet.hardLanding ? 1 : 0.8;
  pet.target = null;
  enter(pet, "land");
}

function advance(pet, world, dt, random) {
  pet.time += dt; pet.clock += dt; updateEnergy(pet, dt);
  pet.failed = pet.failed.filter(f => f.until > pet.clock).slice(-8);
  if (pet.intent && pet.intent.until < pet.clock) { pet.intent = null; if (pet.mode !== "run") pet.target = null; }
  const support = world.platforms.find(p => p.id === pet.ground);
  if (pet.ground) {
    if (!support || !hasFooting(pet, support)) {
      pet.previous = pet.ground; pet.previousUntil = pet.clock + 15;
      pet.ground = null; pet.vy = 0; enter(pet, "fall");
    } else { pet.y = support.top; pet.vy = 0; }
  }
  const floor = world.platforms.find(p => p.id === "floor");
  if (floor && pet.y > floor.top && hasFooting(pet, floor)) { landOn(pet, floor); return; }
  if (progressRest(pet, random)) return;
  if (REST_MODES.includes(pet.mode)) {
    if (pet.time >= pet.wait) planWalk(pet, world, random);
    return;
  }
  if (["hang", "climb", "ledge"].includes(pet.mode)) {
    const wall = world.walls.find(w => w.id === pet.wall);
    if (!wall || pet.energy < 12) {
      pet.ignoreWall = pet.wall; pet.wall = null; enter(pet, "fall"); return;
    }
    const cell = petCell(pet), m = frameMetrics(cell), grip = climbGrip(cell);
    pet.x = (pet.direction > 0 ? wall.left : wall.right) - (grip.x - m.originX) * m.scale * pet.direction;
    if (pet.mode === "hang") { if (pet.time > 0.45) enter(pet, "climb"); return; }
    if (pet.mode === "ledge") {
      pet.y = wall.top + (m.sole - grip.y) * m.scale;
      if (pet.time >= NYO_RULES.ledgePause) {
        const destination = { id: wall.id, x: pet.direction > 0 ? wall.left + 40 : wall.right - 40, y: wall.top };
        pet.ignoreWall = wall.id; pet.wall = null;
        if (!startJump(pet, destination, () => 1)) enter(pet, "fall");
      }
      return;
    }
    if (pet.climbRest > 0) { pet.climbRest = Math.max(0, pet.climbRest - dt); return; }
    pet.y -= dt * NYO_RULES.climbSpeed; pet.climbDistance += dt * NYO_RULES.climbSpeed;
    const nextCell = petCell(pet), nextM = frameMetrics(nextCell), nextGrip = climbGrip(nextCell);
    const topFeet = wall.top + (nextM.sole - nextGrip.y) * nextM.scale;
    if (pet.y <= topFeet) { pet.y = topFeet; pet.ledgeFrame = nextCell.frame; enter(pet, "ledge"); return; }
    if (pet.climbDistance >= NYO_RULES.climbBurst) { pet.climbDistance = 0; pet.climbRest = NYO_RULES.climbRest; }
    return;
  }
  if (pet.mode === "prepare") {
    if (!pet.target || !world.platforms.some(p => p.id === pet.target.id)) { pet.target = null; enter(pet, "walk"); return; }
    if (pet.time >= NYO_RULES.prepareSeconds && !startJump(pet, pet.target, random)) { pet.target = null; enter(pet, "walk"); }
    return;
  }
  if (pet.mode === "walk" || pet.mode === "run") {
    if (pet.poseOverride && pet.poseUntil > pet.clock) { pet.vx = 0; return; }
    if (pet.target && Math.abs(pet.x - pet.target.launchX) < 0.8) {
      if (pet.target.kind === "walk") { arrive(pet); return; }
      pet.vx = 0; enter(pet, "prepare"); return;
    }
    const oldX = pet.x;
    if (pet.mode === "run") {
      pet.runStopping ||= pet.time >= NYO_RULES.runSeconds || pet.energy < 35 || !pet.target;
      const remaining = pet.target ? Math.abs(pet.target.launchX - pet.x) : Infinity;
      const desired = pet.runStopping ? 0 : Math.min(NYO_RULES.runSpeed, Math.sqrt(2 * NYO_RULES.runDeceleration * remaining));
      const speed = Math.abs(pet.vx);
      const next = desired > speed ? Math.min(desired, speed + NYO_RULES.runAcceleration * dt) : Math.max(desired, speed - NYO_RULES.runDeceleration * dt);
      pet.vx = pet.direction * next;
      if (pet.runStopping && next <= 0.1) { arrive(pet); return; }
    } else pet.vx = pet.direction * WALK_SPEED;
    const distance = pet.vx * dt;
    pet.x += pet.target ? Math.sign(distance) * Math.min(Math.abs(distance), Math.abs(pet.target.launchX - pet.x)) : distance;
    pet.walkDistance += Math.abs(pet.x - oldX);
    if (pet.mode === "run") pet.runDistance += Math.abs(pet.x - oldX);
    if (catchWall(pet, world, oldX, random)) return;
    if (!support || !hasFooting(pet, support)) {
      pet.previous = pet.ground; pet.previousUntil = pet.clock + 15;
      pet.ground = null; pet.target = null; pet.vy = 0; pet.hops += 1; enter(pet, "fall");
    } else if ((pet.x < (world.xBounds?.left ?? 36) && pet.direction < 0) ||
        (pet.x > (world.xBounds?.right ?? world.width - 110) && pet.direction > 0)) {
      pet.direction = pet.x < (world.xBounds?.left ?? 36) ? 1 : -1; pet.target = null;
      if (pet.mode === "run") { pet.vx = 0; pet.wait = 1.2; enter(pet, "wait"); }
    } else if (pet.time > 2.8 && !pet.target && pet.mode === "walk") { pet.wait = 0.7 + random(); enter(pet, "idle"); }
    return;
  }
  const oldX = pet.x, oldY = pet.y;
  pet.airTime += dt;
  if (pet.mode === "fall" && !pet.parachuteTried && pet.airTime >= NYO_RULES.parachuteDelay) {
    const landing = world.platforms.filter(p => p.top >= pet.y && hasFooting(pet, p)).sort((a,b) => a.top-b.top)[0];
    if (landing && pet.y - (world.ceiling ?? 0) > 180 && landing.top - pet.y > 65) {
      pet.parachuteTried = true;
      if (landing.top - pet.fallStartY >= NYO_RULES.parachuteHeight && pet.clock >= pet.parachuteAfter && random() < NYO_RULES.parachuteChance) {
        pet.parachute = true; pet.parachuteTime = 0; pet.parachuteAfter = pet.clock + NYO_RULES.parachuteCooldown;
      }
    }
  }
  if (pet.parachute) { pet.parachuteTime += dt; pet.vy = Math.min(pet.vy, NYO_RULES.parachuteSpeed); }
  const gravity = pet.parachute ? GRAVITY * 0.06 : GRAVITY;
  pet.x += pet.vx * dt; pet.y += pet.vy * dt + gravity * dt * dt / 2; pet.vy += gravity * dt;
  if (pet.parachute) pet.vy = Math.min(pet.vy, NYO_RULES.parachuteSpeed);
  if (pet.vy >= 0 && pet.mode === "jump") enter(pet, "fall");
  if (catchWall(pet, world, oldX, random)) return;
  const leftBoundary = world.xBounds?.left ?? 30, rightBoundary = world.xBounds?.right ?? world.width - 100;
  if (pet.x < leftBoundary || pet.x > rightBoundary) { pet.x = clamp(pet.x, leftBoundary, rightBoundary); pet.vx *= -0.5; }
  const landing = world.platforms.filter(p => pet.vy > 0 && oldY <= p.top && pet.y >= p.top && hasFooting(pet, p)).sort((a,b) => a.top-b.top)[0];
  if (landing) landOn(pet, landing);
}

function enforceCeiling(pet, world) {
  if (!Number.isFinite(world.ceiling)) return;
  const floor = world.platforms.find((p) => p.id === "floor");
  const minFeet = Math.min(world.ceiling + Math.max(NYO_HEIGHT, frameMetrics(petCell(pet)).sole * frameMetrics(petCell(pet)).scale), floor?.top ?? Infinity);
  if (pet.y >= minFeet) return;
  const bumped = pet.vy < 0 || pet.mode === "climb";
  pet.y = minFeet;
  pet.vy = Math.max(0, pet.vy);
  pet.ground = null;
  // Release a climbing grip without immediately catching the same wall again.
  if (pet.wall) pet.ignoreWall = pet.wall;
  pet.wall = null;
  pet.target = null;
  pet.intent = null;
  enter(pet, "fall");
  if (bumped) {
    pet.climbGoal = null; emitNyoEmote(pet, "ceiling");
  }
}

export function stepPet(pet, world, seconds, random = Math.random) {
  const duration = Math.min(Math.max(seconds, 0), 0.1);
  const steps = Math.max(1, Math.ceil(duration / (1 / 120)));
  // Resolve a scroll-moved ceiling before integration, and fast head impacts
  // after every substep. Horizontal position and velocity are never reset.
  enforceCeiling(pet, world);
  for (let i = 0; i < steps; i++) {
    advance(pet, world, duration / steps, random);
    enforceCeiling(pet, world);
  }
  return pet;
}

function legacyCell(pet) {
  // Never mask a mode where the pose itself is load-bearing (mid-climb, asleep).
  if (pet.poseOverride && pet.poseUntil > pet.clock && !["hang", "climb", "sleep"].includes(pet.mode)) {
    const override = NYO_ANIMATIONS[pet.poseOverride];
    return { sheet: override.sheet, row: override.row, frame: override.frame };
  }
  let action = pet.mode;
  if (action === "hang") return { sheet: NYO_ANIMATIONS.climb.sheet, row: NYO_ANIMATIONS.climb.row, frame: 0 };
  if (action === "climb") {
    const animation = NYO_ANIMATIONS.climb;
    const distance = Math.max(0, pet.climbDistance ?? 0);
    const frame = Math.floor(distance * animation.frames / animation.cycleDistance) % animation.frames;
    return { sheet: animation.sheet, row: animation.row, frame };
  }
  if (action === "sleep") {
    const animation = NYO_ANIMATIONS[action];
    return { sheet: animation.sheet, row: animation.row, frame: Math.floor(pet.time * animation.fps) % animation.frames };
  }
  if (action === "sleepy" && pet.time > pet.wait * 0.5) {
    const curl = NYO_ANIMATIONS.curl;
    return { sheet: curl.sheet, row: curl.row, frame: curl.frame };
  }
  if (["sit", "sleepy"].includes(action)) action = "wait";
  if (action === "stretch") action = "wave";
  if (action === "prepare") action = "wait";
  if (action === "fall") return { sheet: "core", row: 3, frame: 3 };
  if (action === "land") return { sheet: "core", row: 3, frame: 4 };
  if (action === "jump") return { sheet: "core", row: 3, frame: pet.vy < -200 ? 1 : 2 };
  if (action === "walk") {
    const animation = NYO_ANIMATIONS[pet.direction > 0 ? "right" : "left"];
    // No new art for "alert" - chasing something fun just runs a bit faster.
    const fps = pet.intent?.kind === "chase" ? animation.fps * 1.4 : animation.fps;
    return { sheet: animation.sheet, row: animation.row, frame: Math.floor(pet.time * fps) % animation.frames };
  }
  const animation = NYO_ANIMATIONS[action] ?? NYO_ANIMATIONS.idle;
  return { sheet: animation.sheet, row: animation.row, frame: Math.floor(pet.time * animation.fps) % animation.frames };
}

const clipLengths = Object.fromEntries(Object.entries(NYO_CLIPS).map(([name, clip]) =>
  [name, clip.durations.reduce((sum, duration) => sum + duration, 0)]));

function sampleClip(name, time) {
  const clip = NYO_CLIPS[name];
  if (!clip) return null;
  const elapsed = clip.loop ? Math.max(0, time) % clipLengths[name] : Math.max(0, time);
  let end = 0;
  for (let frame = 0; frame < clip.durations.length; frame++) {
    end += clip.durations[frame];
    if (elapsed < end) return { cell: { sheet: clip.sheet, row: clip.row, frame },
      moving: clip.durations[frame] <= .15 || end - elapsed <= .15 };
  }
  return { cell: { sheet: clip.sheet, row: clip.row, frame: clip.durations.length - 1 }, moving: false };
}

// Wake shortly before a hold ends, so a timer cannot skip the first quick pose.
// Idle loops keep their existing lighter cadence; active gestures use RAF.
export function poseIsMoving(pet) {
  if (pet.poseOverride === 'theme' && pet.poseUntil > pet.clock) return sampleClip('theme', pet.clock - pet.poseStarted).moving;
  if (pet.mode === 'sleepy' && sleepBlend(pet)) return true;
  return Boolean(sampleClip(pet.mode, pet.time)?.moving);
}
export function petCell(pet, dedicated = true) {
  if (!dedicated) {
    const mode = ({ run: "walk", ledge: "climb", investigate: "wait", pet: "wave", reach: "wave", carried: "idle" })[pet.mode] ?? pet.mode;
    const fallback = pet.poseOverride === "theme" ? "startled" : pet.poseOverride;
    return legacyCell({ ...pet, mode, poseOverride: fallback });
  }
  if (pet.poseOverride && pet.poseUntil > pet.clock && !["hang", "climb", "ledge", "sleep"].includes(pet.mode)) {
    if (pet.poseOverride === "theme") return sampleClip('theme', pet.clock - pet.poseStarted).cell;
    const pose = NYO_ANIMATIONS[pet.poseOverride];
    if (pose) return { sheet: pose.sheet, row: pose.row, frame: pose.frame };
  }
  const t = pet.time;
  if (pet.parachute) return sampleClip('parachute', pet.parachuteTime ?? t).cell;
  if (pet.mode === "fall" || (pet.mode === "jump" && pet.vy >= 0)) return { sheet: "actions", row: 1, frame: 0 };
  const clip = sampleClip(pet.mode, t);
  if (clip) return clip.cell;
  if (pet.mode === "run") return { sheet: "special", row: 3, frame: Math.floor((pet.runDistance ?? 0) / NYO_RULES.runCycleDistance * 6) % 6 };
  if (pet.mode === "ledge") return { sheet: "extra", row: 6, frame: pet.ledgeFrame ?? 1 };
  if (pet.mode === "wait") return { sheet: "core", row: 0, frame: t % 6.5 > 5.95 && t % 6.5 < 6.1 ? 2 : 0 };
  if (pet.mode === "sleep") return { sheet: "extra", row: 7, frame: [0,1,2,3,4,5,4,3,2,1][Math.floor(t/NYO_RULES.sleepFrameSeconds)%10] };
  return legacyCell(pet);
}
export function sleepBlend(pet) {
  if (pet.mode !== "sleepy" || pet.time < NYO_RULES.sleepySeconds - 0.8) return null;
  return { cell: { sheet: "extra", row: 7, frame: 0 }, amount: clamp((pet.time - NYO_RULES.sleepySeconds + .8)/.8, 0, 1) };
}
