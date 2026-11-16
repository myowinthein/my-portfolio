import { describe, expect, it } from 'vitest';
import { createPet, petCell, relocatePet, stepPet, stepRestingPet } from './nyo';
import { petReaction } from './nyo-behavior';
import { clearNyoEmote, emitNyoEmote, nyoEmote } from './nyo-emotes';
import { NYO_EMOTES } from './nyo-config';

const floor = { id: 'floor', left: 24, right: 976, top: 700 };
const wall = { id: 'wall', left: 300, right: 500, top: 450, bottom: 710 };
const world = { width: 1000, height: 720, ceiling: 4, platforms: [wall, floor], walls: [wall] };
const pet = extra => ({ ...createPet(world, { top: 0, bottom: 720 }, () => .9),
  x: 150, y: 700, mode: 'idle', ground: 'floor', wait: 10, ...extra });
const advance = (p, seconds) => { for (let i = 0; i < seconds * 120; i++) stepPet(p, world, 1 / 120, () => .9); };

describe('Nyo reaction vocabulary and posture', () => {
  it('pairs confusion and surprise with the matching face, then expires them', () => {
    for (const [kind, symbol, face, seconds] of [['confused', '?', 'confused', 1.2], ['ceiling', '😮', 'startled', 1.2], ['missedLanding', '😮', 'startled', 1.5]]) {
      const p = pet(); expect(emitNyoEmote(p, kind)).toBe(true);
      expect(p.poseOverride).toBe(face); expect(nyoEmote(p)).toBe(symbol);
      expect(petCell(p)).toMatchObject({ sheet: 'extra', row: 3 });
      p.clock = seconds + .01; expect(nyoEmote(p)).toBe('');
    }
  });
  it('keeps fixed meanings fixed and rejects unrelated or unknown symbols', () => {
    for (const [kind, expected] of [['confused', '?'], ['ceiling', '😮']]) {
      const p = pet(); for (let i = 0; i < 5; i++) { p.clock = i * 5; emitNyoEmote(p, kind, () => i / 5); expect(nyoEmote(p)).toBe(expected); }
    }
    expect(emitNyoEmote(pet(), 'rocket')).toBe(false);
    const p = pet({ mode: 'run' }); expect(emitNyoEmote(p, 'achievement')).toBe(false);
    expect(emitNyoEmote(p, 'greeting', () => 0)).toBe(false);
    for (const mode of ['sleep', 'climb', 'ledge', 'carried']) {
      const holding = pet({ mode });
      expect(emitNyoEmote(holding, 'confused')).toBe(false);
      expect(nyoEmote(holding)).toBe(mode === 'sleep' ? 'Zzz' : '');
    }
  });
  it('chooses a heart once per pet event and avoids repeating it on the next accepted event', () => {
    const p = pet(); petReaction(p, () => 0); const first = nyoEmote(p);
    expect(first).toBe('♥');
    p.clock = 1; p.time = 1; expect(nyoEmote(p)).toBe(first);
    p.clock = 1.6; petReaction(p, () => 0); expect(nyoEmote(p)).toBe(first);
    p.clock = 4; petReaction(p, () => 0); expect(nyoEmote(p)).toBe('♡');
    expect(p.emoteHistory.last.affection).toBe('♡');
  });
  it('does not put hearts on an airborne or sleeping posture', () => {
    const airborne = pet({ ground: null, mode: 'fall' });
    expect(petReaction(airborne)).toBe(false); expect(nyoEmote(airborne)).toBe('');
    const asleep = pet({ mode: 'sleep', energy: 20 });
    expect(nyoEmote(asleep)).toBe('Zzz'); petReaction(asleep);
    expect(asleep.mode).toBe('stretch'); expect(nyoEmote(asleep)).toBe(''); expect(asleep.energy).toBe(20);
  });
  it('hides a reaction as soon as its posture changes, without waiting for its timeout', () => {
    const p = pet({ mode: 'wave' }); emitNyoEmote(p, 'greeting', () => 0);
    expect(nyoEmote(p)).toBe('👋'); p.mode = 'walk'; expect(nyoEmote(p)).toBe('');
    p.mode = 'carried'; expect(nyoEmote(p)).toBe('');
  });
});

describe('Nyo reaction restraint and memory', () => {
  it('spaces automatic reactions, observes their own cooldowns, and never queues them', () => {
    const p = pet({ mode: 'wave' }); expect(emitNyoEmote(p, 'greeting', () => 0)).toBe(true);
    p.clock = 3; p.mode = 'proud'; expect(emitNyoEmote(p, 'achievement')).toBe(false);
    p.clock = 21; expect(emitNyoEmote(p, 'achievement', () => 0)).toBe(true);
    expect(nyoEmote(p)).toBe('✨'); p.clock = 42;
    expect(emitNyoEmote(p, 'achievement')).toBe(false);
    p.clock = 82; expect(emitNyoEmote(p, 'achievement', () => 0)).toBe(true); expect(nyoEmote(p)).toBe('⭐');
    p.clock = 84; expect(nyoEmote(p)).toBe('');
  });
  it('keeps automatic decoration quiet during visitor activity and reduced motion', () => {
    const p = pet({ mode: 'proud' }); emitNyoEmote(p, 'achievement');
    expect(nyoEmote(p, { quiet: true })).toBe('');
    expect(nyoEmote(p, { reducedMotion: true })).toBe('');
    const quiet = pet({ mode: 'wave', emoteQuiet: true });
    expect(emitNyoEmote(quiet, 'greeting', () => 0)).toBe(false);
    quiet.mode = 'pet'; expect(emitNyoEmote(quiet, 'affection', () => 0)).toBe(true);
    expect(nyoEmote(quiet, { quiet: true, reducedMotion: true })).toBe('♥');
  });
  it('preserves counters, cooldowns and variant memory across scenes but clears the visible bubble', () => {
    const p = pet({ mode: 'proud', climbSuccesses: 3 }); emitNyoEmote(p, 'achievement', () => 0);
    relocatePet(p, world, { top: 0, bottom: 720 });
    expect(p.climbSuccesses).toBe(3); expect(p.emoteHistory.last.achievement).toBe('✨');
    expect(p.emoteHistory.after.achievement).toBe(60); expect(nyoEmote(p)).toBe('');
    expect(pet().climbSuccesses).toBe(0);
  });
  it('retains error body language while suppressing a repeated bubble', () => {
    const p = pet(); emitNyoEmote(p, 'confused');
    p.clock = 2; expect(emitNyoEmote(p, 'confused')).toBe(false);
    expect(p.poseOverride).toBe('confused'); expect(p.poseUntil).toBeCloseTo(3.2);
    expect(nyoEmote(p)).toBe(''); clearNyoEmote(p); expect(p.emoteKind).toBeNull();
  });
});

describe('Nyo earned climb celebrations', () => {
  const land = extra => {
    const p = pet({ ground: null, mode: 'fall', x: 350, y: 449, vy: 100,
      jumpGoal: 'wall', jumpPoint: { x: 350, y: 450 }, climbGoal: 'wall', ...extra });
    stepPet(p, world, .03, () => .9); return p;
  };
  it('counts a reached climb top once and celebrates the third only after landing recovery', () => {
    const first = land(); expect(first.climbSuccesses).toBe(1); expect(first.celebrateLanding).toBe(false);
    const third = land({ climbSuccesses: NYO_EMOTES.climbsPerCelebration - 1 });
    expect(third.mode).toBe('land'); expect(third.climbSuccesses).toBe(3); expect(nyoEmote(third)).toBe('');
    advance(third, .75); expect(third.mode).toBe('proud'); expect(['✨', '⭐']).toContain(nyoEmote(third));
    expect(third.climbSuccesses).toBe(3); advance(third, .5); expect(third.climbSuccesses).toBe(3);
  });
  it('does not count ordinary jumps, falls or hard landings as successful climbs', () => {
    for (const extra of [{ climbGoal: null }, { climbGoal: 'other' }, { vy: 900 }]) {
      const p = land(extra); expect(p.climbSuccesses).toBe(0); expect(p.celebrateLanding).toBe(false);
    }
  });
  it('lets the resting controller finish a milestone landing on a quiet surface', () => {
    const p = land({ climbSuccesses: 2, emoteQuiet: true });
    for (let i = 0; i < 10; i++) stepRestingPet(p, .1);
    expect(p.mode).toBe('proud'); expect(p.celebrateLanding).toBe(false); expect(nyoEmote(p)).toBe('');
  });
});
