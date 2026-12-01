import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexWorlds } from '../cards/js/world.js';
import { gamePlan, GAME_NAMES, GAME_TYPES, MISSIONS_ON, choosePlayhouse } from '../cards/js/games.js';
import {
  MISSION_LEVELS, missionCardIds, missionWord, packingResult, routeStep, riverResult, prepareMission,
} from '../cards/js/missions.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../cards/data/${file}`, import.meta.url)));
const met = Object.fromEntries(missionCardIds.map((id) => [id, {}]));
const seen = (...forms) => Object.fromEntries(forms.map((form) => [missionWord(form).id, {}]));

test('C026 M1: packing checks the bump and the bend independently, with either middle column valid', () => {
  const mission = prepareMission('packing', 3, seen('cake', 'pillow', 'towel', 'under', 'between'), () => .9);
  assert.deepEqual(packingResult(mission, mission.load), [false, false]);
  assert.deepEqual(packingResult(mission, [null, 'cake', null, null, null, 'towel', 'pillow', 'pillow']), [true, false]);
  assert.deepEqual(packingResult(mission, ['pillow', 'cake', 'pillow', null, null, null, 'towel', null]), [false, true]);
  assert.deepEqual(packingResult(mission, ['pillow', 'cake', 'pillow', null, null, 'towel', null, null]), [true, true]);
  assert.deepEqual(packingResult(mission, [null, 'pillow', 'cake', 'pillow', null, null, 'towel', null]), [true, true]);
});

test('C026 M2: inside uses the open box, front and back are directional, and wrapping rows never counts', () => {
  const load = [null, null, 'cake', null, 'towel', null, 'box', null];
  assert.deepEqual(packingResult({ boxAt: 2, clues: [
    ['cake', 'in', 'box'], ['cake', 'in front of', 'box'], ['box', 'behind', 'cake'],
    ['cake', 'behind', 'box'], ['towel', 'next to', 'cake'],
  ] }, load), [true, true, true, false, false]);
  assert.deepEqual(packingResult({ clues: [['cake', 'next to', 'box']] }, [null, null, null, 'cake', 'box']), [false]);
});

test('C026 M3: river distinguishes no mail, missing stamp, a wrong endpoint and ordered delivery', () => {
  const mission = { size: 3, start: 6, stops: [3, 1, 5], rough: [4, 7] };
  const route = [6, 3, 0, 1, 2];
  assert.equal(riverResult(mission, [6, 3, 0]).status, 'unstamped');
  assert.equal(riverResult({ ...mission, stops: [1, 8, 3] }, [6, 3]).status, 'empty');
  assert.equal(riverResult(mission, route).status, 'wrong');
  assert.equal(riverResult(mission, [...route, 5]).status, 'delivered');
  assert.equal(riverResult(mission, [6, 3, 4, 5]).status, 'invalid');
  assert.equal(riverResult(mission, [6, 3, 2, 5]).status, 'invalid');
  assert.equal(riverResult({ ...mission, stops: [2, 1, 5] }, [...route, 5]).status, 'unstamped');
});

test('C026 M4: only the exact met card IDs can enter the memo, and too few words keep the fallback game and its level', () => {
  const valid = new Map(read('catalog.json').words.map((w) => [w.id, w.form]));
  for (const id of missionCardIds) assert.equal(valid.get(id), id.split(':')[2]);
  const choice = { type: 'memory', base: 2, mission: { type: 'packing', base: 1 } };
  assert.deepEqual(choosePlayhouse(choice, seen('cake', 'next to'), false, 2), { type: 'memory', base: 2, level: 1, fails: 2 });
  const enough = seen('cake', 'next to', 'box');
  const packing = choosePlayhouse(choice, enough, false, 2, () => 0);
  assert.deepEqual(packing.mission.clues, [['cake', 'next to', 'box']]);
  assert.equal(packing.fails, 0);
  assert.equal(choosePlayhouse(choice, enough, true, 0).type, 'memory', 'the challenge requires its own met words');
  assert.equal(choosePlayhouse(choice, met, true, 0, () => 0).level, 2);
  assert.equal(prepareMission('river', 3, seen('bridge', 'tower')), null);
  const route = prepareMission('river', 5, seen('bridge', 'tower', 'bell'), () => .5);
  assert.deepEqual(route.terms.slice().sort(), ['bell', 'bridge', 'tower']);
  assert.equal(Object.keys(route.places).length, 8);
});

test('C026 M7: all five levels can get a packing order from the ordinary learning path', () => {
  const assigned = new Set(Object.keys(indexWorlds(read('worlds.json')).wordWorld));
  const ordinary = Object.fromEntries(Object.entries(met).filter(([id]) => assigned.has(id)));
  assert.equal(assigned.has(missionWord('under').id), false);
  for (let level = 1; level <= 5; level++) {
    const packing = prepareMission('packing', level, ordinary, () => 0);
    assert.ok(packing, `packing level ${level}`);
    assert.ok(packing.clues.flat().every(form => assigned.has(missionWord(form).id)));
    assert.ok(canPack(packing));
  }
});

test('C026 M5: the 15 mission sites keep their order; only the missions switched on (MISSIONS_ON) are placed, the rest keep their ordinary game', () => {
  const world = indexWorlds(read('worlds.json'));
  const plan = gamePlan(world);
  const byWorld = world.worlds.map((w) => Object.values(plan[w.id]));
  const total = byWorld.flat();
  const missions = total.filter((e) => e.mission);
  assert.equal(total.length, 60);
  // User 2026-12-01: the water route is out of the playhouses. The cake packing keeps its 8 sites; the 7 river sites keep their game.
  assert.deepEqual(MISSIONS_ON, { packing: true, river: false });
  assert.equal(missions.length, 8);
  assert.ok(missions.every((e) => e.mission.type === 'packing'));
  assert.equal(world.worlds[byWorld.findIndex((rows) => rows.some((row) => row.mission))].id, 'p1-05');
  assert.ok(byWorld.every((rows) => rows.filter((e) => e.mission).length <= 1));
  assert.deepEqual(missions.slice(0, 1).map((e) => [e.mission.type, e.mission.base]), [['packing', 1]]);
  assert.equal(byWorld.findIndex((rows) => rows.some((row) => row.mission?.type === 'river')), -1);
  assert.deepEqual([...new Set(total.map((e) => e.type))].sort(), [...GAME_TYPES].sort());
  assert.deepEqual([...new Set(total.filter((e) => !e.mission).map((e) => e.type))].sort(), [...GAME_TYPES].sort());
  assert.equal(Object.keys(GAME_NAMES).length, 10);
  assert.deepEqual(gamePlan(world), plan);
});

function canPack(mission) {
  const kinds = new Set(mission.clues.flatMap(([item, relation, target]) => relation === 'in' ? [item] : [item, target]));
  const needed = mission.load.filter((item) => kinds.has(item));
  const load = mission.load.map(() => null);
  function search(j) {
    if (j === needed.length) return packingResult(mission, load).every(Boolean);
    for (let i = 0; i < load.length; i++) {
      if (load[i]) continue;
      load[i] = needed[j];
      if (search(j + 1)) return true;
      load[i] = null;
    }
    return false;
  }
  return search(0);
}
function connected(mission, start, end) {
  const queue = [start], visited = new Set(queue);
  for (const cell of queue) {
    if (cell === end) return true;
    for (let next = 0; next < mission.size ** 2; next++) {
      if (!visited.has(next) && routeStep(mission, cell, next)) { queue.push(next); visited.add(next); }
    }
  }
  return false;
}

test('C026 M6: five levels have increasing challenges and seeded orders remain solvable', () => {
  assert.deepEqual(MISSION_LEVELS.packing.map((l) => [l.clues, l.cargo, l.rows]), [[1, 3, 2], [2, 4, 2], [2, 5, 2], [3, 6, 3], [3, 7, 3]]);
  assert.deepEqual(MISSION_LEVELS.river.map((l) => [l.size, l.rough, l.decoys]), [[3, 2, 1], [4, 2, 2], [4, 3, 3], [5, 3, 4], [5, 4, 5]]);
  for (let n = 1; n <= 5; n++) for (const seed of [.02, .29, .48, .62, .77, .94]) {
    const packing = prepareMission('packing', n, met, () => seed);
    assert.equal(packing.load.filter(Boolean).length, packing.cargo);
    assert.equal(packingResult(packing, packing.load).every(Boolean), false, `initial packing level ${n}, seed ${seed}`);
    assert.ok(canPack(packing), `packing level ${n}, seed ${seed}`);
    const river = prepareMission('river', n, met, () => seed);
    assert.equal(river.rough.length, MISSION_LEVELS.river[n - 1].rough);
    assert.ok(river.stops.every((stop, i) => connected(river, i ? river.stops[i - 1] : river.start, stop)), `river level ${n}`);
  }
});
