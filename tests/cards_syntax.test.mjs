// The game runs in older Safari too (cards/js/compat.js fills Array.prototype.at and Object.hasOwn only). Logical
// assignment (||=, &&=, ??=) is a syntax error there and stops the whole module, so the game would not start.
// Found in the C-024/C-027 review (2026-11-30): events.js and sound.js had slipped it in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('S1: no logical assignment (||= &&= ??=) in the game scripts (older Safari)', () => {
  const dir = new URL('../cards/js/', import.meta.url).pathname; const hits = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');   // a comment may name the rule
      if (/(\|\||&&|\?\?)=/.test(code)) hits.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});
