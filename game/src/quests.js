// Ember Vale quests: where the golden route points, and when a quest is done.
// Pure functions over the game state so the self-test can exercise them.
import { LANDMARKS, QUESTS, BEACONS, CHECKPOINTS, NPCS } from './config.js';

export const landmark = id => LANDMARKS.find(l => l.id === id);
export const quest = s => QUESTS[s.questIdx];

export function objectiveFor(s) {
  if (s.waypoint) return s.waypoint;
  const q = quest(s);
  switch (q.id) {
    case 'talk': { const m = NPCS[0]; return { x: m.x, y: m.y, label: 'Mira' }; }
    case 'shards': {
      const next = s.pickups.filter(p => p.kind === 'shard' && !p.taken)
        .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
      return next ? { x: next.x, y: next.y, label: 'Ember shard' } : null;
    }
    case 'race': { const c = CHECKPOINTS[s.checkpointIdx]; return c ? { x: c.x, y: c.y, label: 'Checkpoint' } : null; }
    case 'beacons': {
      const next = BEACONS.filter(b => !s.beaconsLit.has(b.id))
        .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
      return next ? { x: next.x, y: next.y, label: next.name } : null;
    }
    case 'relics': {
      const next = s.pickups.filter(p => p.kind === 'relic' && !p.taken)
        .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
      return next ? { x: next.x, y: next.y, label: 'Relic: ' + next.name } : null;
    }
    case 'free': return null;
    default: { const l = landmark(q.target); return l ? { x: l.x, y: l.y, label: l.name } : null; }
  }
}

// Returns true when the current quest completes; main.js plays the fanfare.
export function questComplete(s) {
  const q = quest(s);
  switch (q.id) {
    case 'talk': return s.flags.talkedToMira;
    case 'shards': return s.shards >= q.need;
    case 'shrine': return s.flags.shrineLit;
    case 'race': return s.checkpointIdx >= CHECKPOINTS.length;
    case 'beacons': return s.beaconsLit.size >= q.need;
    case 'relics': return s.relics >= q.need;
    case 'harbor': return s.flags.harborBell;
    case 'return': return s.flags.festival;
    default: return false;
  }
}

export function questProgress(s) {
  const q = quest(s);
  if (q.id === 'shards') return s.shards;
  if (q.id === 'race') return s.checkpointIdx;
  if (q.id === 'beacons') return s.beaconsLit.size;
  if (q.id === 'relics') return s.relics;
  return 0;
}

export const QUEST_DONE_TEXT = {
  talk: 'Quest complete: A Dark Festival!',
  shards: 'Quest complete: 5 ember shards gathered!',
  shrine: 'The Ember Shrine blazes again!',
  race: 'Quest complete: The Windmill Ride!',
  beacons: 'All three beacons burn bright!',
  relics: 'Eight relics recovered for the festival!',
  harbor: 'The harbor bell answers the beacons!',
  return: 'The festival lanterns are lit!',
};
