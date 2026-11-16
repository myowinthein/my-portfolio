import { NYO_EMOTES } from './nyo-config';

export const createEmoteState = () => ({
  emote: '', emoteKind: null, emoteUntil: 0,
  emoteHistory: { last: {}, after: {}, ambientAfter: 0 },
});

export function clearNyoEmote(pet) {
  pet.emote = ''; pet.emoteKind = null; pet.emoteUntil = 0;
}

const activePose = pet => pet.poseOverride && pet.poseUntil > pet.clock ? pet.poseOverride : null;
function matchesPosture(pet, rule) {
  if (rule.pose) return !['hang', 'climb', 'ledge', 'sleep', 'carried'].includes(pet.mode) && activePose(pet) === rule.pose;
  return !activePose(pet) && rule.modes?.includes(pet.mode);
}

export function emitNyoEmote(pet, kind, random = Math.random) {
  const rule = NYO_EMOTES.reactions[kind];
  if (!rule?.seconds) return false;
  // Body language still reacts when the text bubble is throttled.
  if (rule.pose) {
    pet.poseOverride = rule.pose; pet.poseUntil = pet.clock + rule.seconds;
  }
  if (!matchesPosture(pet, rule)) return false;
  pet.emoteHistory ??= createEmoteState().emoteHistory;
  const memory = pet.emoteHistory;
  if ((pet.emoteQuiet && !rule.direct) || pet.clock < (memory.after[kind] ?? 0) ||
      (rule.ambient && pet.clock < memory.ambientAfter)) return false;
  const current = NYO_EMOTES.reactions[pet.emoteKind];
  if (pet.emoteUntil > pet.clock && current && matchesPosture(pet, current) && current.priority > rule.priority) return false;
  if (rule.chance != null && random() >= rule.chance) return false;
  const choices = rule.symbols.filter(symbol => symbol !== memory.last[kind]);
  const pool = choices.length ? choices : rule.symbols;
  const index = pool.length === 1 ? 0 : Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  pet.emote = pool[index]; pet.emoteKind = kind; pet.emoteUntil = pet.clock + rule.seconds;
  memory.last[kind] = pet.emote; memory.after[kind] = pet.clock + rule.cooldown;
  if (rule.ambient) memory.ambientAfter = pet.clock + NYO_EMOTES.ambientGap;
  return true;
}

export function nyoEmote(pet, { quiet = false, reducedMotion = false } = {}) {
  const rule = NYO_EMOTES.reactions[pet.emoteKind];
  if (pet.mode === 'carried') return '';
  if (pet.emoteUntil > pet.clock && rule && matchesPosture(pet, rule)) {
    if ((!quiet || rule.direct) && (!reducedMotion || !rule.ambient)) return pet.emote;
  }
  return pet.mode === 'sleep' ? NYO_EMOTES.reactions.sleep.symbols[0] : '';
}
