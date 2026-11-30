// "이번 주 점검" on the parent page (user 2026-11-30): read-only numbers from the last 7 days of runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { weeklyCheck, runKind } from '../cards/js/weekly.js';

const run = (day, tag, endedAt, wall, extra = {}) => ({ day, tag, endedAt, wall, reason: 'done', cards: 20, fresh: 5, reviews: 10, reviewOk: 8, testOk: 0, testMiss: 0, ...extra });

test('W1: run kinds come from the tag (a village run is tagged with its unit id)', () => {
  assert.deepEqual(['A1', 'monster', 'review', 'bat', 'castle:p1-01', 'finale:c1', 'practice:A1', 'storm'].map((tag) => runKind({ tag })),
    ['tile', 'monster', 'review', 'bat', 'castle', 'finale', 'practice', 'storm']);
});

test('W2: only the last 7 days count; left runs, chained runs, review share and bat accuracy; the record is not changed', () => {
  const st = { words: {}, runs: [
    run('2026-11-20', 'A1', '2026-11-20T10:00:00Z', 60000),                                   // 10 days ago: out
    run('2026-11-29', 'A1', '2026-11-29T10:05:00Z', 300000),
    run('2026-11-29', 'monster', '2026-11-29T10:06:20Z', 60000),                              // started 20 s after the village: went on
    run('2026-11-29', 'bat', '2026-11-29T10:20:00Z', 60000, { testOk: 10, testMiss: 15, reviews: 25, reviewOk: 10, cards: 25, fresh: 0 }),
    run('2026-11-30', 'B1', '2026-11-30T09:00:00Z', 120000, { reason: 'left' }),
  ], map: { worlds: { 'p1-05': { stamps: { 'p1-05-game-1': '2026-11-30', 'p1-05-game-2': '2026-11-01' }, gold: {} } }, best: 9, bonusDay: '2026-11-29' } };
  const before = JSON.stringify(st);
  const w = weeklyCheck(st, '2026-11-30', { dueNow: 40, overdueNow: 320, gameType: (wid, node) => (node === 'p1-05-game-1' ? 'packing' : 'memory') });
  assert.equal(JSON.stringify(st), before);
  assert.deepEqual([w.from, w.days, w.runs, w.left], ['2026-11-24', 2, 4, 1]);
  assert.deepEqual(w.chained, { monster: 1 });
  assert.equal(w.byKind.tile.runs, 2); assert.equal(w.byKind.tile.left, 1);
  assert.equal(w.batAcc, 10 / 25);
  assert.equal(w.reviewShare, (10 + 10 + 25 + 10) / (20 + 20 + 25 + 20));
  assert.deepEqual(w.playhouse, { wins: 1, missions: 1, gold: 0 });
  assert.equal(w.lightningBest, 9);
  assert.ok(w.signals.some((s) => /박쥐 정답률 40%/.test(s)) && w.signals.some((s) => /밀린 복습 320장/.test(s)), JSON.stringify(w.signals));
});

test('W3: an empty week gives zeros and no signals', () => {
  const w = weeklyCheck({ words: {}, runs: [] }, '2026-11-30');
  assert.deepEqual([w.days, w.runs, w.reviewShare, w.batAcc, w.signals.length], [0, 0, null, null, 0]);
});
