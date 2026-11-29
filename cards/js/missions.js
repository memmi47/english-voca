// Playhouse missions use already-met cards and carry no learning or save state.
export const MISSION_NAMES = { packing: '케이크 짐 싣기', river: '물길 배달' };
export const MISSION_LEVELS = {
  packing: [
    { rows: 2, cargo: 3, clues: 1 },
    { rows: 2, cargo: 4, clues: 2 },
    { rows: 2, cargo: 5, clues: 2 },
    { rows: 3, cargo: 6, clues: 3 },
    { rows: 3, cargo: 7, clues: 3 },
  ],
  river: [
    { size: 3, rough: 2, decoys: 1 },
    { size: 4, rough: 2, decoys: 2 },
    { size: 4, rough: 3, decoys: 3 },
    { size: 5, rough: 3, decoys: 4 },
    { size: 5, rough: 4, decoys: 5 },
  ],
};

// These IDs identify the meanings used here, including the spatial uses of sight words.
const words = {
  cake: ['W0502:기본:cake:1', '케이크'],
  towel: ['W3887:기본:towel:1', '수건'],
  pillow: ['W2700:기본:pillow:1', '베개'],
  box: ['W0413:기본:box:1', '상자'],
  'next to': ['E176:기본:next to:1', '바로 옆에'],
  under: ['W3982:기본:under:1', '바로 아래에'],
  on: ['W2507:기본:on:1', '위에 얹어서'],
  in: ['W1866:기본:in:1', '안에'],
  between: ['W0337:기본:between:1', '사이에'],
  behind: ['W0322:기본:behind:1', '뒤에'],
  'in front of': ['E175:기본:in front of:1', '앞에'],
  'far from': ['E177:기본:far from:1', '멀리'],
  'side by side': ['E213:기본:side by side:1', '나란히'],
  beside: ['W0335:기본:beside:1', '바로 옆에'],
  among: ['W0109:기본:among:1', '여러 개 사이에'],
  opposite: ['W2518:기본:opposite:1', '맞은편에'],
  bridge: ['W0434:기본:bridge:1', '다리'],
  bell: ['W0325:기본:bell:1', '종'],
  tower: ['W3888:기본:tower:1', '탑'],
  house: ['W1802:기본:house:1', '집'],
  garden: ['W1532:기본:garden:1', '정원'],
  station: ['W3570:기본:station:1', '역'],
  castle: ['W0558:기본:castle:1', '성'],
  'post office': ['E257:기본:post office:1', '우체국'],
  lighthouse: ['W2094:기본:lighthouse:1', '등대'],
};
export const missionWord = (form) => ({ form, id: words[form][0], ko: words[form][1] });
export const missionCardIds = Object.values(words).map(([id]) => id);

export const CARGO_ART = {
  cake: 'c026-cake', towel: 'c026-towel', pillow: 'c026-pillow', box: 'c026-box',
  basket: 'c026-basket', parcel: 'c024-sealed-letter',
};
export const PLACE_ART = {
  bridge: 'c026-bridge', bell: 'c024-flier-bell', tower: 'c024-watch-before',
  house: 'c024-house-before', garden: 'c026-garden', station: 'c026-station',
  castle: 'c011-castle-world', 'post office': 'c026-post-office', lighthouse: 'c026-lighthouse',
};

const packingOrders = [
  [
    { clues: [['cake', 'next to', 'box']], load: { 0: 'cake', 3: 'box', 6: 'parcel' } },
    { clues: [['towel', 'under', 'cake']], load: { 1: 'cake', 4: 'towel', 7: 'parcel' } },
    { clues: [['cake', 'on', 'towel']], load: { 1: 'towel', 6: 'cake', 7: 'parcel' } },
    { clues: [['cake', 'in', 'box']], load: { 0: 'cake', 4: 'basket', 7: 'parcel' }, boxAt: 6 },
  ],
  [
    { clues: [['cake', 'next to', 'box'], ['cake', 'in front of', 'box']],
      load: { 1: 'box', 3: 'cake', 4: 'box', 7: 'parcel' }, depth: true },
    { clues: [['towel', 'under', 'cake'], ['cake', 'next to', 'box']], load: { 0: 'cake', 3: 'box', 5: 'towel', 7: 'parcel' } },
    { clues: [['cake', 'in', 'box'], ['towel', 'next to', 'cake']], load: { 1: 'cake', 4: 'basket', 5: 'towel', 7: 'parcel' }, boxAt: 2 },
  ],
  [
    { clues: [['towel', 'under', 'cake'], ['cake', 'between', 'pillow']], load: { 0: 'pillow', 2: 'towel', 4: 'cake', 6: 'parcel', 7: 'pillow' } },
    { clues: [['cake', 'on', 'towel'], ['cake', 'between', 'pillow']], load: { 0: 'pillow', 3: 'cake', 4: 'basket', 6: 'towel', 7: 'pillow' } },
    { clues: [['cake', 'side by side', 'box'], ['cake', 'far from', 'towel']],
      load: { 1: 'box', 2: 'pillow', 3: 'towel', 4: 'parcel', 6: 'cake' } },
  ],
  [
    { clues: [['cake', 'between', 'pillow'], ['box', 'behind', 'cake'], ['towel', 'next to', 'box']],
      load: { 0: 'box', 2: 'pillow', 4: 'cake', 7: 'towel', 9: 'parcel', 11: 'pillow' }, depth: true },
    { clues: [['cake', 'between', 'pillow'], ['box', 'in front of', 'cake'], ['towel', 'next to', 'box']],
      load: { 0: 'towel', 3: 'pillow', 6: 'parcel', 8: 'cake', 10: 'box', 11: 'pillow' }, depth: true },
    { clues: [['cake', 'in front of', 'box'], ['cake', 'beside', 'pillow'], ['towel', 'far from', 'cake']],
      load: { 0: 'pillow', 2: 'box', 4: 'towel', 6: 'parcel', 9: 'basket', 11: 'cake' }, depth: true },
  ],
  [
    { clues: [['cake', 'in', 'box'], ['cake', 'between', 'pillow'], ['towel', 'in front of', 'cake']],
      load: { 0: 'pillow', 3: 'basket', 5: 'cake', 7: 'parcel', 8: 'pillow', 9: 'towel', 11: 'parcel' }, boxAt: 6, depth: true },
    { clues: [['cake', 'in', 'box'], ['cake', 'between', 'pillow'], ['towel', 'behind', 'cake']],
      load: { 0: 'towel', 2: 'pillow', 3: 'parcel', 4: 'cake', 8: 'basket', 10: 'pillow', 11: 'parcel' }, boxAt: 5, depth: true },
    { clues: [['cake', 'among', 'pillow'], ['towel', 'opposite', 'cake'], ['box', 'far from', 'cake']],
      load: { 0: 'box', 2: 'pillow', 3: 'towel', 4: 'pillow', 7: 'pillow', 9: 'cake', 11: 'parcel' }, depth: true },
  ],
];

// Clockwise progress along the banks is always possible. Later maps add tempting places and rough water.
const riverLayouts = [
  { start: 6, stops: [3, 1, 5, 8], rough: [4, 7] },
  { start: 12, stops: [8, 2, 7, 4, 15], rough: [5, 9] },
  { start: 12, stops: [4, 1, 10, 8, 7, 15], rough: [5, 9, 13] },
  { start: 20, stops: [10, 1, 9, 0, 13, 19, 24], rough: [6, 11, 16] },
  { start: 20, stops: [15, 2, 19, 4, 5, 10, 14, 24], rough: [6, 11, 16, 21] },
];

function mix(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function prepareMission(type, level, met, rng = Math.random) {
  const shape = MISSION_LEVELS[type]?.[level - 1];
  if (!shape) return null;
  const seen = (form) => Object.hasOwn(met, words[form][0]);
  if (type === 'packing') {
    const eligible = packingOrders[level - 1].filter(({ clues }) => clues.flat().every(seen));
    if (!eligible.length) return null;
    const order = eligible[Math.floor(rng() * eligible.length)];
    const flip = rng() < .5;
    const mirror = (i) => flip ? i + 3 - 2 * (i % 4) : i;
    const load = Array(shape.rows * 4).fill(null);
    for (const [i, cargo] of Object.entries(order.load)) load[mirror(Number(i))] = cargo;
    return { ...shape, clues: order.clues, load, depth: !!order.depth,
      boxAt: order.boxAt === undefined ? null : mirror(order.boxAt) };
  }
  const available = mix(Object.keys(PLACE_ART).filter(seen), rng);
  if (available.length < 3) return null;
  const { start, stops, rough } = riverLayouts[level - 1];
  const flip = rng() < .5;
  const reflect = (i) => flip ? i + shape.size - 1 - 2 * (i % shape.size) : i;
  const terms = available.slice(0, 3);
  const distractors = mix(Object.keys(PLACE_ART).filter((form) => !terms.includes(form)), rng).slice(0, shape.decoys);
  const places = Object.fromEntries(mix(terms.concat(distractors), rng).map((form, i) => [reflect(stops[i]), form]));
  return { ...shape, start: reflect(start), rough: rough.map(reflect), terms, places,
    stops: terms.map((term) => Number(Object.keys(places).find((i) => places[i] === term))) };
}

export function packingResult(mission, load) {
  return mission.clues.map(([item, relation, target]) => {
    const i = load.indexOf(item);
    if (i < 0) return false;
    if (relation === 'in') return i === mission.boxAt;
    const adjacentRow = (j) => Math.floor(i / 4) === Math.floor(j / 4);
    if (relation === 'between') return adjacentRow(i - 1) && adjacentRow(i + 1)
      && load[i - 1] === target && load[i + 1] === target;
    if (relation === 'among') {
      const neighbors = [i - 4, i + 4, ...[i - 1, i + 1].filter(adjacentRow)];
      return neighbors.filter((j) => load[j] === target).length >= 3;
    }
    if (relation === 'next to' || relation === 'beside' || relation === 'side by side') {
      return [-1, 1].some((delta) => adjacentRow(i + delta) && load[i + delta] === target);
    }
    if (relation === 'far from') {
      return load.some((piece, j) => piece === target
        && Math.abs(i % 4 - j % 4) + Math.abs(Math.floor(i / 4) - Math.floor(j / 4)) >= 4);
    }
    if (relation === 'opposite') {
      const edge = load.length - 4;
      return (i < 4 && load[i + edge] === target) || (i >= edge && load[i - edge] === target);
    }
    const below = relation === 'under' || relation === 'behind';
    return load[i + (below ? -4 : 4)] === target;
  });
}

export function routeStep(mission, last, next) {
  const { size, rough } = mission;
  return Number.isInteger(next) && next >= 0 && next < size ** 2 && !rough.includes(next)
    && Math.abs(last % size - next % size) + Math.abs(Math.floor(last / size) - Math.floor(next / size)) === 1;
}

export function riverResult(mission, route) {
  const [pickup, stamp, destination] = mission.stops;
  const pickAt = route.indexOf(pickup);
  if (route[0] !== mission.start || route.some((cell, i) => i > 0 && !routeStep(mission, route[i - 1], cell))) {
    return { pickup: false, stamp: false, end: false, status: 'invalid' };
  }
  const picked = pickAt >= 0;
  const stamped = picked && route.indexOf(stamp, pickAt + 1) >= 0;
  const end = route[route.length - 1] === destination;
  return { pickup: picked, stamp: stamped, end,
    status: !picked ? 'empty' : !stamped ? 'unstamped' : !end ? 'wrong' : 'delivered' };
}
