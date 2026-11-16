import { describe, expect, it, vi } from 'vitest';
import { createPet, petCell, relocatePet, stepPet, stepRestingPet, updateEnergy } from './nyo';
import { canRun, considerClimb, petReaction, requestInterest, requestPawReach } from './nyo-behavior';
import { climbGrip, frameMetrics, NYO_SHEETS, parachuteHands, poseBounds } from './nyo-art';
import { NYO_RULES, NYO_SIZE } from './nyo-config';

const floor = { id: 'floor', left: 24, right: 976, top: 700 };
const world = { width: 1000, height: 720, ceiling: 4, platforms: [floor], walls: [] };
const pet = (extra = {}) => ({ ...createPet(world, { top: 0, bottom: 720 }, () => .9),
  x: 150, y: 700, mode: 'idle', ground: 'floor', wait: 10, ...extra });
const run = (p, seconds, scene = world, random = () => .9) => {
  for (let i = 0; i < seconds * 120; i++) stepPet(p, scene, 1 / 120, random);
};

describe('Nyo needs and continuity', () => {
  it('charges for actual activity, clamps energy, and gives no wake-up bonus', () => {
    const walking = pet({ energy: 80, mode: 'walk' }), running = pet({ energy: 80, mode: 'run' });
    updateEnergy(walking, 10); updateEnergy(running, 10);
    expect(walking.energy).toBeCloseTo(74.5); expect(running.energy).toBeCloseTo(62);
    updateEnergy(running, 100); expect(running.energy).toBe(0);
    const sleeping = pet({ mode: 'sleep', energy: 20 });
    for (let i = 0; i < 50; i++) stepRestingPet(sleeping, .1);
    expect(sleeping.energy).toBeCloseTo(40);
    petReaction(sleeping); expect(sleeping.energy).toBeCloseTo(40);
    expect(sleeping.mode).toBe('stretch');
  });
  it('keeps a fully charged sleeper asleep for the minimum duration', () => {
    const p = pet({ mode: 'sleep', energy: 99 });
    run(p, 7.9); expect(p.mode).toBe('sleep'); expect(p.energy).toBe(100);
    run(p, .2); expect(p.mode).toBe('stretch');
  });
  it('keeps needs, cooldowns and resting progress while cancelling an old scene route', () => {
    const p = pet({ energy: 43, clock: 80, runAfter: 92, climbAfter: 95, pawAfter: 88,
      mode: 'sleep', time: 4, intent: { id: 'old' }, target: { id: 'old' }, wall: 'old', vx: 30 });
    const ledge = { id: 'new', left: 200, right: 400, top: 300 };
    relocatePet(p, { ...world, platforms: [ledge, floor] }, { top: 0, bottom: 720 });
    expect(p).toMatchObject({ energy: 43, clock: 80, runAfter: 92, climbAfter: 95, pawAfter: 88,
      mode: 'sleep', time: 4, ground: 'new', y: 300, intent: null, target: null, wall: null, vx: 0 });
    expect(p.x).toBeGreaterThan(ledge.left); expect(p.x).toBeLessThan(ledge.right);
    expect(createPet(world, { top: 0, bottom: 720 }).energy).toBe(90);
  });
});

describe('Nyo occasional actions', () => {
  const wall = { id: 'wall', left: 300, right: 500, top: 450, bottom: 710 };
  it('rolls one climb decision per encounter and respects effort, failure and cooldown', () => {
    const p = pet(), random = vi.fn(() => .99);
    expect(considerClimb(p, wall, random)).toBe(false);
    for (let i = 0; i < 100; i++) considerClimb(p, wall, random);
    expect(random).toHaveBeenCalledTimes(1);
    for (const extra of [{ energy: 20 }, { climbAfter: 10 }, { failed: [{ id: 'wall', until: 10 }] }])
      expect(considerClimb(pet(extra), wall, () => 0)).toBe(false);
    expect(considerClimb(pet(), { ...wall, top: 100 }, () => 0)).toBe(false);
    expect(considerClimb(pet(), wall, () => 0)).toBe(true);
  });
  it('needs a fast cursor, energy and safe clearance to run', () => {
    const p = pet({ intent: { fast: true }, energy: 90 });
    expect(canRun(p, world, 500)).toBe(true);
    for (const extra of [{ energy: 64 }, { playfulness: .5 }, { runAfter: 10 }, { intent: {} }])
      expect(canRun({ ...p, ...extra }, world, 500)).toBe(false);
    expect(canRun(p, world, 975)).toBe(false);
    expect(canRun(p, { ...world, runObstacles: [{ left: 300, right: 350, top: 650, bottom: 710 }] }, 500)).toBe(false);
  });
  it('runs faster with dedicated gallop frames, then brakes within a short burst', () => {
    const p = pet({ wait: 0, energy: 90, intent: { kind: 'chase', fast: true, x: 700, y: 700, until: 20 } });
    run(p, 1, world, () => 0);
    expect(p.mode).toBe('run'); expect(p.x).toBeGreaterThan(240);
    expect(petCell(p)).toMatchObject({ sheet: 'special', row: 3 });
    expect(p.runAfter).toBeGreaterThan(14);
    run(p, 1.3); expect(p.mode).toBe('investigate'); expect(p.vx).toBe(0);
    expect(p.x).toBeLessThan(500);
  });
  it('reaches toward nearby cursors occasionally and cannot spam the gesture', () => {
    const p = pet(), point = { x: 180, y: 640 };
    expect(requestPawReach(p, point, () => 0)).toBe(true);
    expect(petCell(p)).toMatchObject({ sheet: 'special', row: 1 });
    expect(requestInterest(p, { ...point, fast: true }, 'chase', () => 0)).toBe(false);
    expect(p.mode).toBe('reach');
    p.mode = 'idle'; expect(requestPawReach(p, point, () => 0)).toBe(false);
    expect(requestPawReach(pet(), { x: 600, y: 640 }, () => 0)).toBe(false);
  });
  it('deploys a parachute on an eligible long fall, respects cooldown and lands on paws', () => {
    const p = pet({ y: 230, ground: null, mode: 'fall', fallStartY: 230 });
    run(p, .65, world, () => 0);
    expect(p.parachute).toBe(true); expect(p.vy).toBeLessThanOrEqual(NYO_RULES.parachuteSpeed);
    expect(petCell(p)).toMatchObject({ sheet: 'special', row: 4 });
    run(p, 3, world, () => 0);
    expect(p.ground).toBe('floor'); expect(p.y).toBe(700); expect(p.parachute).toBe(false);
    const cooling = pet({ y: 230, ground: null, mode: 'fall', fallStartY: 230, parachuteAfter: 60 });
    run(cooling, .65, world, () => 0); expect(cooling.parachute).toBe(false);
  });
  it('stops climbing when the leading paw touches the top, then hops and lands on it', () => {
    const scene = { ...world, walls: [wall], platforms: [wall, floor] };
    const p = pet({ mode: 'climb', ground: null, wall: 'wall', x: 280, y: 600, direction: 1, climbRest: 0 });
    for (let i = 0; i < 1500 && p.mode !== 'ledge'; i++) stepPet(p, scene, 1 / 120, () => .9);
    expect(p.mode).toBe('ledge');
    const cell = petCell(p), m = frameMetrics(cell), hand = climbGrip(cell);
    expect(p.y + (hand.y - m.sole) * m.scale).toBeCloseTo(wall.top);
    run(p, .5, scene); expect(p.mode).toBe('jump');
    run(p, 1, scene); expect(p.ground).toBe('wall'); expect(p.y).toBe(wall.top);
  });
});

describe('Nyo artwork calibration', () => {
  it.each([['core', 1], ['core', 2]])('fits %s row %s to the shared height without pulsing', (sheet, row) => {
    const heights = [];
    const scales = [];
    for (let frame = 0; frame < NYO_SHEETS[sheet].frames[row].length; frame++) {
      const cell = { sheet, row, frame };
      const m = frameMetrics(cell);
      const bounds = poseBounds(cell, 200, 400);
      heights.push(bounds.height); scales.push(m.scale);
      expect(bounds.height).toBeLessThanOrEqual(NYO_SIZE.height * NYO_SIZE.scale + .001);
      expect(poseBounds(cell, 200, 400, -1).height).toBe(bounds.height);
      expect(bounds.top + m.sole * m.scale).toBeCloseTo(400);
    }
    expect(Math.max(...heights)).toBeCloseTo(NYO_SIZE.height * NYO_SIZE.scale);
    expect(new Set(scales).size).toBe(1);
  });
  it('keeps the carried body the same size as standing while its tail hangs below the paws', () => {
    const neutral = frameMetrics({ sheet: 'core', row: 0, frame: 0 });
    const bodyHeight = neutral.sole * neutral.scale;
    const scales = new Set();
    for (let frame = 0; frame < 6; frame++) {
      const m = frameMetrics({ sheet: 'special', row: 2, frame });
      expect(m.sole * m.scale).toBeGreaterThanOrEqual(bodyHeight * .96);
      expect(m.sole * m.scale).toBeLessThanOrEqual(bodyHeight + .001);
      expect(m.width * m.scale).toBeGreaterThan(neutral.width * neutral.scale * .98);
      expect(m.width * m.scale).toBeLessThan(neutral.width * neutral.scale * 1.04);
      expect(m.height * m.scale).toBeGreaterThan(NYO_SIZE.height * NYO_SIZE.scale);
      scales.add(m.scale);
    }
    expect(scales.size).toBe(1);
  });
  it('keeps every animation body within the shared height with one steady scale', () => {
    for (const [sheet, data] of Object.entries(NYO_SHEETS)) for (const [row, frames] of data.frames.entries()) {
      const scales = new Set();
      for (const [frame] of frames.entries()) {
        const cell = { sheet, row, frame }, m = frameMetrics(cell);
        const bodyHeight = sheet === 'special' && row === 2 ? m.sole : m.height;
        expect(bodyHeight * m.scale, `${sheet}/${row}/${frame}`).toBeLessThanOrEqual(NYO_SIZE.height * NYO_SIZE.scale + .001);
        scales.add(m.scale);
      }
      expect(scales.size, `${sheet}/${row}`).toBe(1);
    }
  });
  it('uses positive frame rectangles within every source atlas', () => {
    for (const [sheet, data] of Object.entries(NYO_SHEETS)) for (const [row, frames] of data.frames.entries())
      for (const [frame] of frames.entries()) {
        const m = frameMetrics({ sheet, row, frame });
        expect(m.rect[0]).toBeGreaterThanOrEqual(0); expect(m.rect[1]).toBeGreaterThanOrEqual(0);
        expect(m.rect[0] + m.rect[2]).toBeLessThanOrEqual(data.width);
        expect(m.rect[1] + m.rect[3]).toBeLessThanOrEqual(data.height);
        expect(m.scale).toBeGreaterThan(0); expect(m.width).toBeGreaterThan(0);
      }
  });
  it('puts parachute ropes on the raised paws beside the face', () => {
    for (let frame = 0; frame < 6; frame++) {
      const cell = { sheet: 'special', row: 4, frame }, m = frameMetrics(cell);
      const bounds = poseBounds(cell, 200, 400), hands = parachuteHands(cell, 200, 400);
      expect(hands[0].x).toBeLessThan(200); expect(hands[1].x).toBeGreaterThan(200);
      expect(hands[0].y).toBeGreaterThan(bounds.top + m.head * m.scale * .5);
      expect(hands[0].y).toBeLessThan(400);
    }
  });
});
