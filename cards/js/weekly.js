// "이번 주 점검" for the parent page (user 2026-11-30): what the last 7 days of play say, read from the record only.
// Nothing here writes to the record. The numbers that decide the tuning still pending (docs/tasks/C-024.md, C-027.md,
// docs/research/learning_load_sim.md) are flagged as signals. What the record does not keep (in-run events such as
// fever or the treasure chest, lightning plays, example taps, mission attempts) cannot be counted here.
import { addDays } from './deck.js';
import { MISSION_NAMES } from './missions.js';

export const WEEK_DAYS = 7;
export const CHAIN_GAP_MS = 30_000;          // a run that starts within this of the last one's end counts as "went on"
export const SIGNALS = { batAcc: 0.6, overdue: 300, leftShare: 0.3 };

const KINDS = ['tile', 'monster', 'review', 'bat', 'castle', 'finale', 'practice', 'storm'];
export const runKind = (r) => {
  if (r.kind === 'storm' || r.tag === 'storm') return 'storm';
  const head = String(r.tag || '').split(':')[0];
  return KINDS.includes(head) && head !== 'tile' ? head : 'tile';   // a village run is tagged with its unit id (A1, B2...)
};
const started = (r) => Date.parse(r.endedAt) - (r.wall || 0);

// state: one child's record. opts.dueNow / overdueNow: counts from map.js. opts.gameType(worldId, nodeId) -> playhouse type.
export function weeklyCheck(state, today, opts = {}) {
  const from = addDays(today, -(WEEK_DAYS - 1));
  const runs = (state.runs || []).filter((r) => r && r.day >= from && r.day <= today)
    .sort((a, b) => String(a.endedAt).localeCompare(String(b.endedAt)));
  const days = new Set(runs.map((r) => r.day));
  const byKind = {};
  for (const r of runs) {
    const k = runKind(r); const b = byKind[k] || (byKind[k] = { runs: 0, left: 0, cards: 0, wall: 0, fresh: 0, reviews: 0, reviewOk: 0, testOk: 0, testMiss: 0 });
    b.runs++; if (r.reason === 'left') b.left++;
    for (const f of ['cards', 'wall', 'fresh', 'reviews', 'reviewOk', 'testOk', 'testMiss']) b[f] += r[f] || 0;
  }
  // "went on": the next run started soon after the last one ended (the end-screen chain button, or a tap on the map)
  const chained = {};
  for (let i = 1; i < runs.length; i++) {
    const gap = started(runs[i]) - Date.parse(runs[i - 1].endedAt);
    if (runs[i].day === runs[i - 1].day && gap >= 0 && gap <= CHAIN_GAP_MS) { const k = runKind(runs[i]); chained[k] = (chained[k] || 0) + 1; }
  }
  const sum = (f, kinds = Object.keys(byKind)) => kinds.reduce((n, k) => n + (byKind[k]?.[f] || 0), 0);
  const study = ['tile', 'monster', 'review', 'bat'];
  const playhouse = { wins: 0, missions: 0, gold: 0 };
  for (const [wid, ws] of Object.entries(state.map?.worlds || {})) {
    for (const [node, day] of Object.entries(ws.stamps || {})) {
      if (day < from || day > today) continue;   // map.worlds[w].stamps holds playhouse wins only (world.stampGame)
      playhouse.wins++; if (Object.hasOwn(MISSION_NAMES, opts.gameType?.(wid, node) || '')) playhouse.missions++;
    }
    for (const day of Object.values(ws.gold || {})) if (day >= from && day <= today) playhouse.gold++;
  }
  const bat = byKind.bat || null; const testN = bat ? bat.testOk + bat.testMiss : 0;
  const out = {
    from, to: today, days: days.size, runs: runs.length, minutes: Math.round(sum('wall') / 6e4),
    perDay: days.size ? Math.round(sum('wall') / 6e4 / days.size) : 0,
    fresh: sum('fresh', study), cards: sum('cards', study), reviews: sum('reviews', study),
    reviewShare: sum('cards', study) ? sum('reviews', study) / sum('cards', study) : null,
    reviewAcc: sum('reviews', study) ? sum('reviewOk', study) / sum('reviews', study) : null,
    batAcc: testN ? bat.testOk / testN : null,
    left: sum('left'), leftShare: runs.length ? sum('left') / runs.length : null,
    byKind, chained, playhouse,
    lightningBest: state.map?.best || 0, lightningDay: state.map?.bonusDay || null,
    dueNow: opts.dueNow ?? null, overdueNow: opts.overdueNow ?? null,
  };
  const signals = [];
  if (out.batAcc != null && out.batAcc < SIGNALS.batAcc) signals.push(`박쥐 정답률 ${Math.round(out.batAcc * 100)}%: 60% 아래. 밀린 복습 박쥐를 하루 2번으로 올릴지 검토`);
  if (out.overdueNow != null && out.overdueNow >= SIGNALS.overdue) signals.push(`밀린 복습 ${out.overdueNow}장: 300장 이상. 밀린 복습 박쥐를 하루 2번으로 올릴지 검토`);
  if (out.leftShare != null && runs.length >= 5 && out.leftShare > SIGNALS.leftShare) signals.push(`판 중간에 그만둔 비율 ${Math.round(out.leftShare * 100)}%: 30% 넘음. 어느 판에서 그만두는지 아래 표 확인`);
  if ((byKind.monster?.runs || 0) === 0 && runs.length >= 5) signals.push('이번 주 복습 몬스터 0판: 몬스터 권유가 효과 없음');
  out.signals = signals;
  return out;
}
