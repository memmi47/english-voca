import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, newState } from '../cards/js/deck.js';
import { Lightning, settleLightning } from '../cards/js/map.js';
import { relayAnswer } from '../cards/js/lightning.js';

test('C027 L1: lightning pairs draw both halves from eligible encountered cards', () => {
  const words = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
    .map((ko, i) => ({ id: String(i), form: 'word' + i, ko }));
  const s = newState('test');
  Object.assign(s.words, {
    0: { st: 'done' }, 1: { st: 'likely' }, 2: { st: 'review', step: 1 },
    3: { st: 'done' }, 4: { st: 'likely' }, 5: { st: 'review', step: 2 },
    6: { st: 'review', step: 0 },
  });
  const lt = new Lightning({ state: s, words, rng: mulberry32(19) });
  assert.equal(lt.ready, true);
  const eligible = words.slice(0, 6);
  let mismatches = 0;
  for (let i = 0; i < 250; i++) {
    const q = lt.next(), original = eligible.find(word => word.id === q.id);
    assert.ok(original);
    assert.ok(eligible.some(word => word.ko === q.ko));
    assert.equal(q.truth, q.ko === original.ko);
    if (!q.truth) mismatches++;
  }
  assert.ok(mismatches > 50);
});

test('C027 L2: a missing eligible mismatch reverts to a true pair', () => {
  const words = Array.from({ length: 6 }, (_, id) => ({ id, form: 'word' + id, ko: '같은 뜻' }))
    .concat({ id: 6, form: 'unseen', ko: '다른 뜻' });
  const s = newState('test');
  words.slice(0, 6).forEach(w => { s.words[w.id] = { st: 'done' }; });
  const lt = new Lightning({ state: s, words, rng: () => .9 });
  for (let i = 0; i < 12; i++) assert.equal(lt.next().truth, true);
});

test('C027 L3: the fifth consecutive correct answer delivers, and scoring and settlement stay independent', () => {
  const words = Array.from({ length: 6 }, (_, id) => ({ id, form: 'word' + id, ko: '뜻 ' + id }));
  const s = newState('test');
  words.forEach(w => { s.words[w.id] = { st: 'done' }; });
  const snapshot = structuredClone(s.words);
  const lt = new Lightning({ state: s, words, rng: mulberry32(37) });
  let relay = { stop: 0, streak: 0, deliveries: 0 };
  const answers = [true, true, true, true, false, true, true, true, true, true, true, true, true, true, true];
  const deliveredAt = [];
  for (const [i, correct] of answers.entries()) {
    const q = lt.next();
    const ok = lt.answer(correct ? q.truth : !q.truth);
    const oldStop = relay.stop;
    relay = relayAnswer(relay, ok);
    if (!ok) assert.deepEqual([relay.streak, relay.stop, relay.pulse], [0, oldStop, '']);
    if (relay.pulse === 'delivery') {
      assert.equal(relay.stop, 3);
      deliveredAt.push(i + 1);
    }
  }
  assert.deepEqual(deliveredAt, [10, 15]);
  assert.deepEqual([relay.deliveries, lt.score, lt.total, lt.seconds], [2, 14, 15, 60]);
  assert.deepEqual(settleLightning(s, lt, '2026-11-30'), { first: true, newBest: true, item: 'flame' });
  assert.deepEqual(s.words, snapshot);
  assert.equal(s.map.best, 14);
  assert.equal(s.map.items.flame, 1);
  assert.equal(Object.hasOwn(s.map, 'deliveries'), false);
});
