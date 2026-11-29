// Study events use their own stream. The Run still owns card order, options and answers.
import { mulberry32 } from './deck.js';

const nextChest = (events, answered) => answered + 6 + Math.floor(events.random() * 7);

export function studyEvents(kind, tag, today) {
  if (!['tile', 'monster', 'review'].includes(kind)) return null;
  let seed = 2166136261;
  for (const ch of `${today}:${tag}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const events = {
    random: mulberry32(seed), chestAt: 0, chests: 0, feverStarts: 0, feverLeft: 0,
    bonus: { feverStars: 0, chestStars: 0, items: [] },
  };
  events.chestAt = nextChest(events, 0);
  return events;
}

export function studyEvent(events, answered, { chase, meaning, ordinary }) {
  if (!events) return null;
  if (chase) return 'chase';
  if (events.feverLeft) return meaning ? 'fever' : null;
  if (ordinary && events.chests < 2 && answered >= events.chestAt) return 'chest';
  return null;
}

export function answerEvent(events, event, answered, { ok, said, combo, stars }) {
  if (!events) return null;
  let effect = null;
  if (event === 'chest') {
    events.chests++;
    if (ok) {
      const roll = events.random();
      const item = roll < 0.125 ? 'shield' : roll < 0.25 ? 'flame' : null;
      if (item) events.bonus.items.push(item);
      else events.bonus.chestStars += 3;
      effect = item || 'star';
    }
  }
  if (events.feverLeft) {
    if (ok && (event === 'fever' || event === 'chase')) {
      events.feverLeft--;
      events.bonus.feverStars += stars;
      if (event === 'fever') effect = 'hit';
    } else if (!ok && (event === 'fever' || event === 'chase' || said === 'wrong')) {
      events.feverLeft = 0;
    }
  } else if (ok && combo === 5 && events.feverStarts < 2) {
    events.feverStarts++;
    events.feverLeft = 3;
    event ||= 'fever';
  }
  if (event) events.chestAt = nextChest(events, answered);
  return effect;
}
