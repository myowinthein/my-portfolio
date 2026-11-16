import { NYO_RULES } from './nyo-config';
import { clearNyoEmote, emitNyoEmote } from './nyo-emotes';

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const BODY_RADIUS = 19;
const PLATFORM_INSET = 16;
const CROSS_JUMP_DISTANCE = 96;
const WALL_JUMP_RISE = 72;

const unique = (values) => [...new Set(values.map((value) => Math.round(value * 100) / 100))];

function directJump(from, to, x, jump) {
  const inset = Math.min(PLATFORM_INSET, (to.right - to.left) / 3);
  const targetLeft = to.left + inset;
  const targetRight = to.right - inset;
  const sourceLeft = from.left + 8;
  const sourceRight = from.right - 8;
  const targetCenter = (targetLeft + targetRight) / 2;
  const preferredDirection = targetCenter >= x ? 1 : -1;
  let targets;

  if (to.top > from.top + 5) {
    // A downward arc must clear the old platform before descending through its
    // top, otherwise Nyo simply lands where he started.
    targets = [
      targetRight > from.right + BODY_RADIUS ? targetRight : null,
      targetLeft < from.left - BODY_RADIUS ? targetLeft : null,
    ].filter(Number.isFinite).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  } else {
    targets = unique([
      clamp(x + preferredDirection * CROSS_JUMP_DISTANCE, targetLeft, targetRight),
      clamp(x - preferredDirection * CROSS_JUMP_DISTANCE, targetLeft, targetRight),
      targetCenter,
      targetLeft,
      targetRight,
    ]);
  }

  for (const targetX of targets) {
    const direction = Math.sign(targetX - x) || preferredDirection;
    const launchAtEdge = direction > 0 ? sourceRight : sourceLeft;
    const launches = to.top > from.top + 5 ? [launchAtEdge] : unique([
      clamp(x, sourceLeft, sourceRight),
      clamp(targetX - direction * CROSS_JUMP_DISTANCE, sourceLeft, sourceRight),
      launchAtEdge,
    ]);
    for (const launchX of launches) {
      if (!jump({ x: launchX, y: from.top }, { x: targetX, y: to.top })) continue;
      return { id: to.id, x: targetX, y: to.top, launchX, kind: "jump" };
    }
  }
  return null;
}

function wallJump(from, to, x, world, jump) {
  const wall = world.walls.find((candidate) => candidate.id === to.id);
  const climbHeight = from.top - wall?.top;
  if (!wall || climbHeight < 25 || climbHeight > NYO_RULES.climbMaxHeight || wall.bottom < from.top - 65) return null;

  const sourceLeft = from.left + 8;
  const sourceRight = from.right - 8;
  const targetY = clamp(from.top - WALL_JUMP_RISE, wall.top + 36, Math.min(from.top - 28, wall.bottom - 12));
  const sides = [
    { direction: 1, targetX: wall.left - BODY_RADIUS + 4 },
    { direction: -1, targetX: wall.right + BODY_RADIUS - 4 },
  ].map((side) => ({ ...side, launchX: clamp(side.targetX - side.direction * CROSS_JUMP_DISTANCE, sourceLeft, sourceRight) }))
    .filter((side) => side.direction > 0 ? side.launchX + BODY_RADIUS <= wall.left : side.launchX - BODY_RADIUS >= wall.right)
    .sort((a, b) => Math.abs(a.launchX - x) - Math.abs(b.launchX - x));

  for (const side of sides) {
    if (!jump({ x: side.launchX, y: from.top }, { x: side.targetX, y: targetY })) continue;
    return { id: to.id, x: side.targetX, y: targetY, launchX: side.launchX,
      kind: "wall-jump", wallSide: side.direction > 0 ? "left" : "right" };
  }
  return null;
}

// A route edge is an actual jump or an accessible wall, never a teleport.
function connection(from, to, x, world, jump) {
  return directJump(from, to, x, jump) ?? wallJump(from, to, x, world, jump);
}

export function routeTo(pet, world, destination, jump) {
  const source = world.platforms.find((p) => p.id === pet.ground);
  if (!source || !destination) return null;
  const queue = [{ platform: source, x: pet.x, steps: [] }];
  const seen = new Set([source.id]);
  // The visible world is small, and four hops is plenty for a short intention.
  while (queue.length) {
    const current = queue.shift();
    if (current.steps.length >= 4) continue;
    const candidates = world.platforms.filter((p) => p.id !== "floor" && !seen.has(p.id) &&
      !pet.failed.some((f) => f.id === p.id && f.until > pet.clock))
      .sort((a, b) => Math.abs(a.top - destination.top) - Math.abs(b.top - destination.top));
    for (const next of candidates) {
      const edge = connection(current.platform, next, current.x, world, jump);
      if (!edge) continue;
      const steps = [...current.steps, edge];
      if (next.id === destination.id) return steps[0];
      seen.add(next.id);
      queue.push({ platform: next, x: edge.x, steps });
    }
  }
  return null;
}

export function chooseDestination(pet, world, random = Math.random) {
  const floor = world.platforms.find((p) => p.id === "floor");
  // Don't immediately double back to the platform he just left - without
  // this, a tall/nearby platform can keep outscoring everything else even
  // right after leaving it, producing a climb-down/climb-back-up loop.
  const justLeft = pet.clock < pet.previousUntil ? pet.previous : null;
  const candidates = world.platforms.filter((p) => p.id !== "floor" && p.id !== "selection" && p.id !== pet.ground &&
    p.id !== justLeft && p.top <= (floor?.top ?? Infinity) && !pet.failed.some((f) => f.id === p.id && f.until > pet.clock));
  const ranked = candidates.map((p) => ({ platform: p, score:
    (p.top < pet.y ? 3 * pet.curiosity : 0.4) +
    (pet.visited.includes(p.id) ? -2 : 2) + random() * 2 - Math.abs((p.left + p.right) / 2 - pet.x) / 500,
  })).sort((a, b) => b.score - a.score);
  return ranked.slice(0, 5).map((item) => item.platform);
}

export function requestInterest(pet, point, kind, random = Math.random) {
  if (!pet.ground || ["sleep", "sleepy", "stretch", "prepare", "land", "pet", "reach", "investigate", "run"].includes(pet.mode) || pet.energy < 28) return false;
  const selection = kind === "selection";
  const key = selection ? "selectionAfter" : "chaseAfter";
  if (pet.clock < pet[key]) return false;
  pet[key] = pet.clock + (selection ? 20 : 12);
  if (random() >= (selection ? 0.25 : pet.playfulness * 0.3)) return false;
  pet.intent = { ...point, kind, until: pet.clock + (selection ? 18 : 3) };
  pet.target = null;
  pet.mode = "idle";
  pet.time = 0;
  pet.wait = 0.25;
  return true;
}

export function petReaction(pet, random = Math.random) {
  if (!pet.ground || pet.clock < pet.reactionAfter) return false;
  pet.reactionAfter = pet.clock + 1.5;
  const sleeping = ["sleep", "sleepy"].includes(pet.mode);
  if (sleeping) clearNyoEmote(pet);
  pet.poseOverride = null; pet.poseUntil = 0;
  if (pet.ground) {
    pet.target = null; pet.intent = null; pet.vx = 0;
    pet.mode = sleeping ? "stretch" : "pet";
    pet.time = 0; pet.wait = sleeping ? NYO_RULES.stretchSeconds : NYO_RULES.petSeconds;
    if (!sleeping) emitNyoEmote(pet, "affection", random);
  }
  return true;
}

// A sudden light/dark flip is startling, but reacting to every single toggle
// would read as robotic rather than alive - same cooldown-plus-chance shape
// as requestInterest, tuned for a rarer, more dramatic stimulus.
export function startleFromTheme(pet, random = Math.random) {
  if (!pet.ground || ["sleep", "sleepy", "run", "ledge", "carried"].includes(pet.mode)) return false;
  if (pet.clock < pet.themeAfter) return false;
  pet.themeAfter = pet.clock + 25;
  if (random() >= 0.4) return false;
  clearNyoEmote(pet);
  pet.poseOverride = "theme"; pet.poseUntil = pet.clock + NYO_RULES.themeSeconds; pet.poseStarted = pet.clock;
  pet.mode = "wait"; pet.time = 0; pet.wait = NYO_RULES.themeSeconds;
  pet.vx = 0; pet.target = null; pet.intent = null;
  return true;
}

// Decide once per encounter, rather than re-rolling on every physics substep.
export function considerClimb(pet, wall, random = Math.random) {
  const memory = pet.climbDecision;
  if (memory?.id === wall.id && memory.until > pet.clock) return memory.allowed && pet.energy >= 12;
  const height = pet.y - wall.top;
  const eligible = pet.energy >= NYO_RULES.climbEnergy && pet.clock >= pet.climbAfter &&
    height >= 25 && height <= NYO_RULES.climbMaxHeight && wall.right - wall.left >= 40 &&
    !pet.failed.some(item => item.id === wall.id && item.until > pet.clock);
  const interest = pet.intent?.id === wall.id ? 0.9 : 0.55;
  const chance = clamp(0.15 + pet.curiosity * 0.35 + interest * 0.4 - height / 350 * 0.25, 0.1, 0.85);
  const allowed = eligible && random() < chance;
  pet.climbDecision = { id: wall.id, allowed, until: pet.clock + NYO_RULES.climbCooldown };
  return allowed;
}

export function canRun(pet, world, x) {
  const support = world.platforms.find(item => item.id === pet.ground);
  if (!support || pet.energy < NYO_RULES.runEnergy || pet.playfulness < NYO_RULES.runPlayfulness ||
      pet.clock < pet.runAfter || !pet.intent?.fast || Math.abs(x - pet.x) < 85) return false;
  const left = Math.min(pet.x, x), right = Math.max(pet.x, x);
  if (left < Math.max(36, support.left + 20) || right > Math.min(world.width - 110, support.right - 20)) return false;
  if (world.walls.some(w => w.left < right + BODY_RADIUS && w.right > left - BODY_RADIUS &&
      w.top < pet.y && w.bottom > pet.y - 65)) return false;
  return !(world.runObstacles ?? []).some(r => r.left < right + BODY_RADIUS && r.right > left - BODY_RADIUS &&
    r.top < pet.y && r.bottom > pet.y - 91);
}

export function requestPawReach(pet, point, random = Math.random) {
  if (!pet.ground || !["idle", "wait", "sit"].includes(pet.mode) || pet.energy < 28 || pet.clock < pet.pawAfter ||
      Math.abs(point.x - pet.x) > 85 || point.y > pet.y - 25 || point.y < pet.y - 120) return false;
  pet.pawAfter = pet.clock + 10;
  if (random() >= 0.2) return false;
  pet.mode = "reach"; pet.time = 0; pet.wait = NYO_RULES.reachSeconds;
  pet.lookDirection = point.x >= pet.x ? 1 : -1;
  pet.target = null; pet.intent = null; pet.vx = 0;
  return true;
}
