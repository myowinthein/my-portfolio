import { describe, expect, it } from 'vitest';
import { createPet, gazeCell, petCell, relocatePet, stepPet } from './nyo';
import { petReaction, requestInterest, requestPawReach, startleFromTheme } from './nyo-behavior';
import { frameMetrics, NYO_SHEETS, poseBounds } from './nyo-art';
import { NYO_ENERGY, NYO_SIZE } from './nyo-config';

function seeded(seed) {
  let value = seed;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}

function assertPose(cell) {
  expect(NYO_SHEETS[cell.sheet]?.frames[cell.row]?.[cell.frame], JSON.stringify(cell)).toBeDefined();
  const m = frameMetrics(cell), bounds = poseBounds(cell, 300, 500);
  expect([m.scale, m.originX, m.sole, ...Object.values(bounds)].every(Number.isFinite)).toBe(true);
  const carried = cell.sheet === 'special' && cell.row === 2;
  expect((carried ? m.sole : m.height) * m.scale).toBeLessThanOrEqual(NYO_SIZE.height * NYO_SIZE.scale + .001);
  expect(bounds.height).toBeLessThanOrEqual(NYO_SIZE.height * NYO_SIZE.scale * (carried ? 1.3 : 1) + .001);
}

describe('Nyo scenario audit', () => {
  it('keeps dedicated, loading-fallback and gaze frames valid across every behaviour', () => {
    const character = createPet({ width: 1000, platforms: [] }, { top: 0, bottom: 720 });
    for (const mode of Object.keys(NYO_ENERGY)) for (const direction of [-1, 1])
      for (const time of [0, .4, 1, 2.5, 5, 12]) for (const dedicated of [false, true]) {
        Object.assign(character, { mode, direction, time, clock: time, vy: time < 1 ? -300 : 200,
          walkDistance: time * 72, runDistance: time * 135, climbDistance: time * 52 });
        assertPose(petCell(character, dedicated));
      }
    for (let angle = 0; angle < 360; angle += 10) assertPose(gazeCell(Math.sin(angle * Math.PI / 180), -Math.cos(angle * Math.PI / 180)));
  });

  it.each([520, 1000, 1440].flatMap(width => [30, 60, 120].map(hz => ({ width, hz }))))(
    'survives changing layouts and interactions at $width px and $hz fps', ({ width, hz }) => {
      const random = seeded(width + hz);
      let offset = 0;
      const scene = () => {
        const first = { id: 'card', left: 90, right: Math.min(width - 130, 330), top: offset + 360, bottom: offset + 560 };
        return { width, height: offset + 720, ceiling: offset + 4,
          platforms: [first, ...(offset ? [] : [{ id: 'text', left: 180, right: width - 120, top: 510 }]),
            { id: 'floor', left: 24, right: width - 24, top: offset + 708 }], walls: [first] };
      };
      let world = scene();
      const character = createPet(world, { top: 0, bottom: 720 }, random);
      for (let frame = 0; frame < hz * 60; frame++) {
        if (frame % (hz * 10) === 0) {
          offset = offset ? 0 : 250; world = scene();
        }
        if (frame % (hz * 15) === 0) relocatePet(character, world, { top: offset, bottom: offset + 720 });
        if (frame % (hz * 4) === 0) requestInterest(character, { x: 100 + random() * (width - 250), y: character.y, fast: true }, 'chase', random);
        if (frame % (hz * 7) === 0) requestPawReach(character, { x: character.x + 40, y: character.y - 60 }, random);
        if (frame % (hz * 11) === 0) petReaction(character, random);
        if (frame % (hz * 13) === 0) startleFromTheme(character, random);
        stepPet(character, world, 1 / hz, random);
        expect([character.x, character.y, character.vx, character.vy, character.energy, character.clock].every(Number.isFinite)).toBe(true);
        expect(character.energy).toBeGreaterThanOrEqual(0); expect(character.energy).toBeLessThanOrEqual(100);
        expect(character.visited.length).toBeLessThanOrEqual(5); expect(character.failed.length).toBeLessThanOrEqual(8);
        if (character.ground) expect(character.y).toBe(world.platforms.find(p => p.id === character.ground)?.top);
        if (frame % hz === 0) assertPose(petCell(character));
      }
    },
  );
});
