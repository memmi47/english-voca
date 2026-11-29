import test from 'node:test';
import assert from 'node:assert/strict';
import { canSteal, canChase, chooseReply, REPLIES } from '../cards/js/thief.js';

test('C024 thief: a wrong meaning check steals only when the same id remains in the queue', () => {
  const check = { id: 'a', form: 'check' };
  const judge = { id: 'a', form: 'judge' };
  const other = { id: 'b', form: 'check' };
  const queue = [judge, check, other, judge];
  assert.equal(canSteal(queue, 1, 'wrong', false), true);
  assert.equal(canSteal(queue, 2, 'wrong', false), false);
  assert.equal(canSteal(queue.slice(0, -1), 1, 'wrong', false), false);
  assert.equal(canSteal(queue, 1, 'dontknow', false), false);
  assert.equal(canSteal(queue, 1, 'wrong', true), false);
  assert.equal(canSteal([judge, check], 0, 'wrong', false), false);
  assert.equal(canSteal([{ ...judge, verifying: true }, check], 0, 'wrong', false), true);
});

test('C024 thief: only three ordinary meanings can become chase choices', () => {
  const check = { form: 'check', options: [1,2,3] };
  assert.equal(canChase(check, true, null, false), true);
  assert.equal(canChase(check, false, null, false), false);
  assert.equal(canChase(check, true, { type:'sentence-meaning' }, false), false);
  assert.equal(canChase(check, true, null, true), false);
  assert.equal(canChase({ ...check, form:'judge' }, true, null, false), false);
  assert.equal(canChase({ ...check, options:[1,2] }, true, null, false), false);
});

test('C024 thief: replies rotate within a run family and never repeat consecutively', () => {
  let previous;
  const runs = [];
  const seen = new Set();
  for (let n=1; n<=9; n++) {
    runs.push({ tag:'bat', reason:'done', cards:10 });
    const reply = chooseReply('bat', runs);
    assert.notEqual(reply, previous);
    seen.add(reply);
    previous = reply;
    runs.push({ tag:'tile', reason:'done', cards:10 }, { tag:'bat', reason:'left', cards:5 });
    assert.ok(!seen.has(chooseReply('tile', runs)));
    assert.equal(chooseReply('bat', runs), reply);
  }
  assert.equal(seen.size, REPLIES.bat.length);   // every bat reply comes round (2 since the Claude review: world creatures only)
  // The aggregate may have just compacted older runs.
  assert.equal(chooseReply('tile', [], 'fish'), 'teapot');
});
