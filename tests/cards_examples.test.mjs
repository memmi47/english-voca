import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardExample, splitExample } from '../cards/js/examples.js';

const read = name => JSON.parse(readFileSync(new URL('../cards/data/'+name,import.meta.url),'utf8'));
const words = read('catalog.json').words;
const examples = read('examples.json');

test('C025 examples: each entry has an English sentence and source, with every multiword card covered', () => {
  const byId = new Map(words.map(word=>[word.id,word]));
  for (const word of words.filter(word=>word.phrase || /\s/.test(word.form))) assert.ok(examples[word.id],word.form);
  for (const [id,entry] of Object.entries(examples)) {
    assert.deepEqual(Object.keys(entry).sort(),['en','ref','src']);
    assert.ok(/^[A-Z][\x20-\x7e’]+[.!?]$/.test(entry.en),id);
    assert.ok(entry.src && entry.ref,id);
    const parts = splitExample(entry.en,byId.get(id).form);
    assert.equal(parts.join(''),entry.en,id);
    assert.ok(parts[1],id);
  }
});

test('C025 examples: identical spellings with different card IDs receive different hints', () => {
  const bat = {'bat:animal':{en:'A bat sleeps upside down.'},'bat:baseball':{en:'She swung the bat at the ball.'}};
  assert.equal(cardExample(bat,'bat:animal'),'A bat sleeps upside down.');
  assert.equal(cardExample(bat,'bat:baseball'),'She swung the bat at the ball.');
  assert.equal(cardExample(bat,'bat'),'');
  assert.deepEqual(splitExample('We ran out of paint.','run out of'),['We ','ran out of',' paint.']);
  assert.deepEqual(splitExample('Both the dog and the cat slept.','both ... and ...'),['','Both',' the dog ','and',' the cat slept.']);
});
