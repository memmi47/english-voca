import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { delivered, MOVES, prototypeOrders, PROTOTYPE_PLACES, routeMove, SIZE } from '../cards/js/mission_prototype.js';

const met = Object.fromEntries(Object.values(PROTOTYPE_PLACES).map(place => [place.id, true]));
const maps = prototypeOrders(met, () => .9);

test('C028 P1: every displayed English landmark has a matching encountered catalogue card', () => {
  const { words } = JSON.parse(readFileSync('cards/data/catalog.json', 'utf8'));
  for (const [form, place] of Object.entries(PROTOTYPE_PLACES)) {
    assert.ok(words.some(word => word.id === place.id && word.form === form && word.ko === place.ko));
    const missing = { ...met };
    delete missing[place.id];
    assert.equal(prototypeOrders(missing), null);
  }
  assert.equal(maps.length, 2);
});

test('C028 P2: moves enforce adjacency, water, no revisits, and the step limit', () => {
  const map = maps[0];
  assert.equal(routeMove(map, [12], 8), 'step');
  assert.equal(routeMove(map, [12, 8], 12), 'visited');
  assert.equal(routeMove(map, [12, 8], 8), 'same');
  assert.equal(routeMove(map, [12, 8, 9], 5), 'water');
  assert.equal(routeMove(map, [12], 4), 'apart');
  assert.equal(routeMove(map, [12, 8, 4, 0, 1, 2, 6, 7, 11], 15), 'ended');
  assert.equal(routeMove(map, [12, 13, 14, 15, 11, 7, 3], 2), 'ended');
  assert.equal(delivered(map, [12, 8, 4, 0, 1, 2, 6, 2, 3]), false);
});

test('C028 P3: both landmark orders have distinct unique solutions, and a valid shortcut fails the English order', () => {
  const reversed = prototypeOrders(met, () => .1);
  for (const [i, map] of maps.entries()) {
    function routes(path) {
      if (path.at(-1) === map.end) return [path];
      return Array.from({ length: SIZE ** 2 }, (_, cell) => cell)
        .filter(cell => routeMove(map, path, cell) === 'step')
        .flatMap(cell => routes([...path, cell]));
    }
    const paths = routes([map.start]);
    const forward = paths.filter(path => delivered(map, path));
    const backward = paths.filter(path => delivered(reversed[i], path));
    assert.equal(forward.length, 1);
    assert.equal(backward.length, 1);
    assert.equal(forward[0].length - 1, MOVES);
    assert.equal(backward[0].length - 1, MOVES);
    assert.notDeepEqual(forward, backward);
    assert.ok(paths.some(path => path.length - 1 < MOVES && !delivered(map, path) && !delivered(reversed[i], path)));
  }
});
