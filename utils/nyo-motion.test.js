import { describe, expect, it } from 'vitest';
import { createPet, petCell, poseIsMoving, stepPet } from './nyo';
import { NYO_CLIPS, NYO_RULES } from './nyo-config';

const holds = { prepare: [4], sleepy: [0, 2], stretch: [3], investigate: [2], pet: [2], reach: [3], theme: [2] };
const floor = { id: 'floor', left: 24, right: 976, top: 700 };
const world = { width: 1000, height: 720, ceiling: 4, platforms: [floor], walls: [] };

function state(mode, time) {
  return { mode, time, clock: time, poseOverride: mode === 'theme' ? 'theme' : null,
    poseStarted: 0, poseUntil: NYO_RULES.themeSeconds };
}

describe('Nyo active movement timing', () => {
  it.each([30, 60, 120])('plays all six poses in order without sluggish transitions at %s fps', hz => {
    for (const [mode, clip] of Object.entries(NYO_CLIPS).filter(([, clip]) => !clip.loop)) {
      const duration = clip.durations.reduce((sum, value) => sum + value, 0);
      const changes = [];
      for (let tick = 0; tick <= Math.ceil(duration * hz); tick++) {
        const time = tick / hz, cell = petCell(state(mode, time));
        if (cell.frame !== changes.at(-1)?.frame) changes.push({ frame: cell.frame, time });
      }
      expect(changes.map(change => change.frame), mode).toEqual([0, 1, 2, 3, 4, 5]);
      for (let i = 1; i < changes.length; i++) {
        if (!(holds[mode] ?? []).includes(changes[i - 1].frame)) {
          expect(changes[i].time - changes[i - 1].time, `${mode}/${i}`).toBeLessThanOrEqual(.1 + 1 / hz + .001);
        }
      }
    }
  });

  it('finishes the proud movement in half a second, then holds the settled pose', () => {
    const frames = Array.from({ length: 31 }, (_, tick) => petCell(state('proud', tick / 60)).frame);
    expect([...new Set(frames)]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(petCell(state('proud', 1.2)).frame).toBe(5);
    expect(poseIsMoving(state('proud', .1))).toBe(true);
    expect(poseIsMoving(state('proud', .8))).toBe(false);
  });

  it('keeps anticipation, shows the push-off, and launches at the configured time', () => {
    const ledge = { id: 'ledge', left: 240, right: 420, top: 610 };
    const scene = { ...world, platforms: [ledge, floor] };
    const pet = { ...createPet(scene, { top: 0, bottom: 720 }), mode: 'prepare', ground: 'floor',
      x: 150, y: 700, target: { id: 'ledge', x: 270, y: 610, launchX: 150 } };
    const frames = new Set();
    for (let tick = 0; tick < 90 && pet.mode === 'prepare'; tick++) {
      frames.add(petCell(pet).frame);
      stepPet(pet, scene, 1 / 60, () => .9);
    }
    expect([...frames]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pet.mode).toBe('jump');
    expect(pet.clock).toBeGreaterThanOrEqual(NYO_RULES.prepareSeconds);
    expect(pet.clock).toBeLessThan(NYO_RULES.prepareSeconds + .04);
    expect(petCell(state('prepare', .8)).frame).toBe(4);
    expect(poseIsMoving(state('prepare', .6))).toBe(false);
    expect(poseIsMoving(state('prepare', 1.05))).toBe(true);
  });

  it('keeps holds on the stretch peak and wakes before the return motion', () => {
    expect(petCell(state('stretch', .6)).frame).toBe(3);
    expect(poseIsMoving(state('stretch', .6))).toBe(false);
    expect(poseIsMoving(state('stretch', 1.2))).toBe(true);
    expect(petCell(state('stretch', 1.5)).frame).toBe(5);
  });
});
