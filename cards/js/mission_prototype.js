// C-028, playground only. The maps include tempting shortcuts that miss the written order.
export const PROTOTYPE_PLACES = {
  bridge: { id: 'W0434:기본:bridge:1', ko: '다리', art: 'bridge', description: '물 위를 건너는 나무 구조물' },
  tree: { id: 'W3918:기본:tree:1', ko: '나무', art: 'tree', description: '둥근 초록 잎과 갈색 줄기' },
  castle: { id: 'W0558:기본:castle:1', ko: '성', art: 'gate', description: '돌벽과 뾰족한 지붕이 있는 건물' },
  'post office': { id: 'E257:기본:post office:1', ko: '우체국', art: 'post-office', description: '커다란 편지 간판이 있는 건물' },
};

const maps = [
  { start: 12, end: 3, water: [5, 10], sites: { 2: 'bridge', 6: 'tree', 14: 'post office' }, order: [2, 6] },
  { start: 15, end: 0, water: [1, 11], sites: { 5: 'post office', 8: 'castle', 10: 'tree' }, order: [5, 8] },
];

export const SIZE = 4;
export const MOVES = 8;

// The playground supplies a synthetic encountered-card record. A production caller must supply the child's own record.
export function prototypeOrders(met, rng = Math.random) {
  if (!maps.every(map => Object.values(map.sites).every(form => Object.hasOwn(met, PROTOTYPE_PLACES[form].id)))) return null;
  return maps.map(map => ({ ...map, order: rng() < .5 ? [...map.order].reverse() : [...map.order] }));
}

// Read the entire route on submission. Building a route gives feedback on movement only.
export function routeMove(map, route, next) {
  const last = route.at(-1);
  if (next === last) return 'same';
  if (next < 0 || next >= SIZE ** 2 || !Number.isInteger(next) || map.water.includes(next)) return 'water';
  if (route.includes(next)) return 'visited';
  if (last === map.end || route.length - 1 >= MOVES) return 'ended';
  const distance = Math.abs(last % SIZE - next % SIZE) + Math.abs(Math.floor(last / SIZE) - Math.floor(next / SIZE));
  return distance === 1 ? 'step' : 'apart';
}

export function delivered(map, route) {
  if (route[0] !== map.start || route.at(-1) !== map.end) return false;
  if (route.some((cell, i) => i && routeMove(map, route.slice(0, i), cell) !== 'step')) return false;
  const [first, second] = map.order.map(cell => route.indexOf(cell));
  return first !== -1 && second > first;
}
