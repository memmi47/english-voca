import { CARGO_ART, PLACE_ART, missionWord, packingResult, riverResult, routeStep } from './missions.js';

const POSITIONS = {
  under: ['턱 넘기', '수건이 받쳐 줬어요.', '턱에서 접시가 덜컹했어요.'],
  on: ['턱 넘기', '수건 위에서 접시가 버텼어요.', '턱에서 접시가 덜컹했어요.'],
  between: ['모퉁이 돌기', '양옆에서 케이크를 잡아 줬어요.', '모퉁이에서 케이크가 옆으로 밀렸어요.'],
  'next to': ['짐 묶기', '옆 칸의 두 짐을 한 끈으로 묶었어요.', '끈이 짧아서 두 짐을 한꺼번에 묶지 못했어요.'],
  in: ['빗길 지나기', '뚜껑을 닫아 케이크가 젖지 않았어요.', '뚜껑 밖으로 빗방울이 떨어졌어요.'],
  behind: ['맞바람 막기', '뒤쪽 짐은 바람을 피했어요.', '뒤에 숨지 못한 짐이 바람에 흔들렸어요.'],
  'in front of': ['내릴 짐 꺼내기', '맨 앞의 짐을 먼저 꺼냈어요.', '먼저 내려야 할 짐에 손이 닿지 않았어요.'],
  'far from': ['흔들리는 짐 떼어 놓기', '두 짐이 서로 부딪치지 않았어요.', '가까이 있던 두 짐이 부딪쳤어요.'],
  'side by side': ['나란히 고정하기', '두 짐을 한 끈으로 묶었어요.', '끈이 한쪽 짐에 닿지 않았어요.'],
  beside: ['짐 묶기', '옆 칸의 두 짐을 한 끈으로 묶었어요.', '끈이 짧아서 두 짐을 묶지 못했어요.'],
  among: ['굽은 길 지나기', '세 곳에서 푹신한 짐이 받쳐 줬어요.', '받침이 없는 쪽으로 짐이 밀렸어요.'],
  opposite: ['수레 균형 잡기', '수레 양 끝이 고르게 버텼어요.', '수레가 한쪽으로 기울었어요.'],
};
const CARGO_LABELS = {
  cake: '빨간 장식이 얹힌 둥근 짐', towel: '접힌 파란 천', pillow: '푹신한 보라색 짐',
  box: '네모난 나무 짐', basket: '손잡이가 달린 짐', parcel: '봉인된 우편물',
};
const PLACE_LABELS = {
  bridge: '물 위를 가로지르는 구조물', bell: '아래에 추를 단 금빛 물건', tower: '깃발이 달린 높은 건물',
  house: '굴뚝 달린 작은 건물', garden: '울타리 안 꽃밭', station: '시계와 승강장이 있는 건물',
  castle: '성벽과 망루가 있는 건물', 'post office': '편지 표지가 달린 건물', lighthouse: '물가에서 빛나는 높은 건물',
};

function clue(form, hints, plural = false) {
  const { ko } = missionWord(form);
  const word = plural ? form + 's' : form;
  return `<ruby class="mission-word"><span lang="en">${word}</span>${hints ? `<rt lang="ko">${ko}</rt>` : ''}</ruby>`;
}
function packingLine([item, relation, target], hints) {
  if (relation === 'side by side') {
    return `Keep the ${clue(item, hints)} and the ${clue(target, hints)} ${clue(relation, hints)}.`;
  }
  const plural = relation === 'between' || relation === 'among';
  return `${plural ? 'Keep' : 'Put'} the ${clue(item, hints)} ${clue(relation, hints)} the ${clue(target, hints, plural)}.`;
}

// Delegate to the board so drawing and dragging survive edits to its cells.
export function trackPointer(board, handlers) {
  let active = null;
  const cellAt = (ev) => {
    const cell = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-cell]');
    return cell && board.contains(cell) ? Number(cell.dataset.cell) : null;
  };
  board.onpointerdown = (ev) => {
    if (!ev.isPrimary || ev.button !== 0) return;
    const cell = cellAt(ev);
    if (cell === null) return;
    active = { id: ev.pointerId, cell };
    board.setPointerCapture(ev.pointerId);
    handlers.down?.(cell);
  };
  board.onpointermove = (ev) => {
    if (active?.id !== ev.pointerId) return;
    const cell = cellAt(ev);
    if (cell !== null) handlers.move?.(cell);
  };
  board.onpointerup = (ev) => {
    if (active?.id !== ev.pointerId) return;
    const from = active.cell, to = cellAt(ev);
    active = null;
    handlers.up?.(from, to);
  };
  board.onpointercancel = board.onlostpointercapture = () => { active = null; };
  board.onclick = (ev) => {
    const cell = ev.target.closest('[data-cell]');
    if (cell && ev.detail === 0) handlers.key(Number(cell.dataset.cell));
  };
}

function scene(label, result, message, art) {
  const state = result === true ? 'ok' : result === false ? 'oops' : 'waiting';
  return `<li class="mission-scene ${state}">${art}<div><b>${label}</b><small>${message || '준비 중'}</small></div></li>`;
}

function missionRound(ctx) {
  let attempts = 0, failures = 0, won = false, timer;
  return {
    get locked() { return won; },
    get hints() { return failures >= 2; },
    get attempts() { return attempts; },
    get failures() { return failures; },
    submit(ok) {
      attempts++;
      if (ok) {
        won = true;
        ctx.sfx('correct');
        timer = setTimeout(ctx.win, ctx.fast ? 25 : 850);
      } else {
        failures++;
        ctx.sfx('retry');
      }
    },
    stop() { clearTimeout(timer); },
  };
}

export function mountPacking(ctx) {
  const { root, mission, art, courier } = ctx;
  const round = missionRound(ctx);
  let selected = null, load = mission.load.slice(), checks = [];
  root.innerHTML = `<div class="mission packing">
    <ol class="mission-orders" aria-label="영어 의뢰"></ol>
    <div class="mission-workbench"><div class="mission-tray">
      <div class="mission-tray-head">${courier('idle', 48)}${art('c026-cart', 48)}<b>${mission.depth ? '수레 앞쪽' : '수레 짐칸'}</b></div>
      <div class="packing-grid" role="group" aria-label="수레 짐칸">
        ${load.map((_, i) => `<button type="button" data-cell="${i}" aria-pressed="false"></button>`).join('')}
      </div>${mission.depth ? '<div class="mission-tray-tail">수레 뒤쪽</div>' : ''}</div>
      <ol class="mission-scenes" aria-label="시험 주행 결과"></ol></div>
    <div class="mission-actions"><button type="button" class="sec" data-reset>처음 배치</button>
    <button type="button" class="go" data-send>수레 출발</button></div>
    <p role="status" class="mission-feedback"></p></div>`;
  const board = root.querySelector('.packing-grid');
  const memo = root.querySelector('.mission-orders');
  const scenes = root.querySelector('.mission-scenes');
  const feedback = root.querySelector('.mission-feedback');
  const slots = [...board.children];
  const send = root.querySelector('[data-send]');
  const reset = root.querySelector('[data-reset]');

  function paint() {
    memo.innerHTML = mission.clues.map((line) => `<li><span lang="en">${packingLine(line, round.hints)}</span></li>`).join('');
    slots.forEach((slot, i) => {
      const piece = load[i];
      slot.setAttribute('aria-label', `${Math.floor(i / 4) + 1}줄 ${i % 4 + 1}칸 · ${piece ? CARGO_LABELS[piece] : '빈칸'}${i === mission.boxAt ? ' · 뚜껑 열린 짐칸' : ''}`);
      slot.setAttribute('aria-pressed', String(selected === i));
      slot.classList.toggle('cargo-box', i === mission.boxAt);
      slot.innerHTML = `${i === mission.boxAt ? art('c026-open-box', 48) : ''}${piece ? art(CARGO_ART[piece], 48, 'cargo-piece') : ''}`;
      slot.disabled = round.locked;
    });
    scenes.innerHTML = mission.clues.map(([item, relation], i) => {
      const [label, yes, no] = POSITIONS[relation], result = checks[i];
      return scene(label, result, result === true ? yes : result === false ? no : '',
        art(result === undefined ? 'c026-cart' : CARGO_ART[item], 48, 'scene-sprite'));
    }).join('');
    send.disabled = reset.disabled = round.locked;
  }

  function exchange(from, to) {
    if (round.locked || from === to || !load[from]) return;
    [load[from], load[to]] = [load[to], load[from]];
    selected = null;
    feedback.textContent = '짐을 옮겼어요. 준비되면 수레를 출발시키세요.';
    paint();
  }
  function pick(i) {
    if (round.locked) return;
    if (selected !== null && selected !== i) return exchange(selected, i);
    selected = selected !== i && load[i] ? i : null;
    paint();
  }
  trackPointer(board, {
    up(from, to) { if (to === from) pick(to); else if (to !== null) exchange(from, to); },
    key: pick,
  });
  reset.onclick = () => {
    load = mission.load.slice();
    checks = [];
    selected = null;
    feedback.textContent = '처음 배치로 돌아왔어요.';
    paint();
  };
  send.onclick = () => {
    if (round.locked) return;
    selected = null;
    checks = packingResult(mission, load);
    const ok = checks.every(Boolean);
    round.submit(ok);
    feedback.textContent = ok ? '케이크가 무사히 도착했어요!' : '짐은 그대로 있어요. 흔들린 장면을 보고 고쳐요.';
    paint();
    if (!ctx.motionOff()) for (const sprite of scenes.querySelectorAll('.oops .scene-sprite')) {
      sprite.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
        { duration: 260, easing: 'steps(3)' });
    }
  };
  ctx.hint('짐을 눌러 칸을 고르거나, 잡아서 다른 칸으로 옮겨요.');
  paint();
  return { stop: () => round.stop(), peek: () => ({ load: load.slice(), checks: checks.slice(), attempts: round.attempts, failures: round.failures, mission }) };
}

const RIVER_ROLES = ['편지 싣기', '도장 받기', '배달하기'];
const RIVER_MESSAGES = {
  empty: '가방이 비었어요. 편지를 싣는 곳을 길에 넣어 보세요.',
  unstamped: '편지를 실었어요. 그다음 도장을 받을 곳에 들러요.',
  wrong: '도장은 받았어요. 마지막에 편지를 기다리는 곳으로 가요.',
  delivered: '도장 찍힌 편지가 무사히 도착했어요!',
};

export function mountRiver(ctx) {
  const { root, mission, art, courier } = ctx;
  const round = missionRound(ctx);
  const { size, start, rough, places, terms } = mission;
  const route = [start];
  let result = null, crossing = null;
  root.innerHTML = `<div class="mission river">
    <ol class="mission-orders river-orders" aria-label="영어 의뢰"></ol>
    <div class="mission-workbench"><div class="river-grid" style="--river-size:${size}" role="group" aria-label="물길 지도">
      ${Array.from({ length: size ** 2 }, (_, i) => {
        const place = places[i], water = rough.includes(i);
        const label = place ? PLACE_LABELS[place] : water ? '거친 물' : i === start ? '출발지' : '물길';
        const tile = i === start || place ? 't-grass' : water ? 't-water-b' : 't-water-a';
        return `<button type="button" data-cell="${i}" class="${water ? 'rough' : ''}" aria-label="${Math.floor(i / size) + 1}줄 ${i % size + 1}칸 · ${label}" ${water ? 'aria-disabled="true"' : ''}>
          ${art(tile, 48, 'river-water')}${place ? art(PLACE_ART[place], 48, 'river-place') : ''}${water ? '<span class="river-rock" aria-hidden="true">×</span>' : ''}</button>`;
      }).join('')}
      <svg class="river-trail" viewBox="0 0 ${size} ${size}" preserveAspectRatio="none" aria-hidden="true"><polyline/><circle r=".12" visibility="hidden"/></svg>
      <div class="river-rider">${courier('idle', 48)}</div></div>
      <ol class="mission-scenes" aria-label="물길 배달 결과"></ol></div>
    <div class="mission-actions"><button type="button" class="sec" data-undo>한 칸 되돌리기</button>
    <button type="button" class="go" data-send>이 길로 배달</button></div><p role="status" class="mission-feedback"></p></div>`;
  const board = root.querySelector('.river-grid');
  const rider = root.querySelector('.river-rider');
  const path = root.querySelector('.river-trail polyline');
  const endPoint = root.querySelector('.river-trail circle');
  const memo = root.querySelector('.mission-orders');
  const scenes = root.querySelector('.mission-scenes');
  const feedback = root.querySelector('.mission-feedback');
  const send = root.querySelector('[data-send]');
  const undo = root.querySelector('[data-undo]');
  const xy = (i) => [i % size + .5, Math.floor(i / size) + .5];
  function position(i) {
    const [x,y] = xy(i);
    return { left: `${100 * x / size}%`, top: `${100 * y / size}%` };
  }
  function paint() {
    path.setAttribute('points', route.map((i) => xy(i).join(',')).join(' '));
    const [endX, endY] = xy(route[route.length - 1]);
    endPoint.setAttribute('cx', endX);
    endPoint.setAttribute('cy', endY);
    endPoint.setAttribute('visibility', route.length > 1 ? 'visible' : 'hidden');
    Object.assign(rider.style, position(result ? route[route.length - 1] : start));
    memo.innerHTML = terms.map((term, i) => `<li><b>${RIVER_ROLES[i]}</b>${clue(term, round.hints)}</li>`).join('');
    const reached = result?.status === 'delivered';
    scenes.innerHTML = [
      scene('편지', result && result.pickup, result ? result.pickup ? '가방에 실었어요.' : '가방이 비었어요.' : '', art('envelope', 48)),
      scene('도장', result?.pickup ? result.stamp : null, result?.pickup ? result.stamp ? '도장을 찍었어요.' : '도장이 빠졌어요.' : '', art('stamp', 48)),
      scene('받는 곳', result?.stamp ? reached : null, result?.stamp ? reached ? '편지를 받았어요.' : '다른 곳에 내렸어요.' : '', art('flag-a', 48)),
    ].join('');
    undo.disabled = send.disabled = round.locked || route.length < 2;
  }
  function add(i) {
    if (round.locked || i === route[route.length - 1]) return;
    if (!routeStep(mission, route[route.length - 1], i)) {
      feedback.textContent = rough.includes(i) ? '물이 거칠어요. 옆 물길로 돌아가요.' : '선 끝에서 바로 옆 칸으로 이어요.';
      return;
    }
    crossing?.cancel();
    route.push(i);
    result = null;
    feedback.textContent = '';
    paint();
  }
  trackPointer(board, { down: add, move: add, key: add });
  undo.onclick = () => {
    crossing?.cancel();
    route.pop();
    result = null;
    feedback.textContent = '길 끝 한 칸을 거뒀어요.';
    paint();
  };
  send.onclick = () => {
    if (round.locked || route.length < 2) return;
    result = riverResult(mission, route);
    const ok = result.status === 'delivered';
    round.submit(ok);
    feedback.textContent = RIVER_MESSAGES[result.status];
    paint();
    crossing?.cancel();
    if (!ctx.motionOff() && rider.animate) crossing = rider.animate(route.map(position), { duration: 680, easing: 'linear' });
  };
  ctx.hint('출발점에서 옆 칸을 누르거나 선을 그어요. 거친 물은 돌아가요.');
  paint();
  return { stop() { round.stop(); crossing?.cancel(); }, peek: () => ({ mission, route: route.slice(), result, attempts: round.attempts, failures: round.failures }) };
}
