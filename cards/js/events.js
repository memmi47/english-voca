// Study events use their own stream. The Run still owns card order, options and answers.
import { mulberry32 } from './deck.js';

const stageLimits = { chest: 2, mole: 1, roof: 1 };
const nextStageAt = (events, answered) => answered + 6 + Math.floor(events.random() * 7);

export function studyEvents(kind, tag, today) {
  if (!['tile', 'monster', 'review'].includes(kind)) return null;
  let seed = 2166136261;
  for (const ch of `${today}:${tag}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const events = {
    random: mulberry32(seed), stageAt: 0, nextStage: null, lastStage: null,
    stageCounts: { chest: 0, mole: 0, roof: 0 }, feverStarts: 0, feverLeft: 0,
    bonus: { feverStars: 0, chestStars: 0, items: [] },
  };
  events.stageAt = nextStageAt(events, 0);
  return events;
}

export function studyEvent(events, answered, { chase, meaning, ordinary }) {
  if (!events) return null;
  if (chase) return 'chase';
  if (events.feverLeft) return meaning ? 'fever' : null;
  if (!ordinary || answered < events.stageAt) return null;
  const counts = events.stageCounts;
  if (counts.chest + counts.mole + counts.roof >= 3) return null;
  // 같은 카드가 다시 그려져도 이미 고른 장면은 바뀌지 않는다.
  if (!events.nextStage) {
    const allowed = Object.keys(stageLimits).filter(kind => kind !== events.lastStage && counts[kind] < stageLimits[kind]);
    events.nextStage = allowed[Math.floor(events.random() * allowed.length)];
  }
  return events.nextStage;
}

export function answerEvent(events, event, answered, { ok, said, combo, stars }) {
  if (!events) return null;
  let effect = null;
  if (Object.hasOwn(stageLimits, event)) {
    events.stageCounts[event]++;
    events.lastStage = event;
  }
  if (event === 'chest' && ok) {
    const roll = events.random();
    const item = roll < 0.125 ? 'shield' : roll < 0.25 ? 'flame' : null;
    if (item) events.bonus.items.push(item);
    else events.bonus.chestStars += 3;
    effect = item || 'star';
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
    if (!event) event = 'fever';   // no logical assignment: older Safari (cards/js/compat.js)
  }
  if (event) {
    events.stageAt = nextStageAt(events, answered);
    events.nextStage = null;
  }
  return effect;
}
