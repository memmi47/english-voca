import { trackPointer } from './mission_view.js';
import { delivered, MOVES, PROTOTYPE_PLACES, routeMove, SIZE } from './mission_prototype.js';

export const PROTOTYPE_TITLE = '한붓 배달';
const movementMessages = {
  water: '물은 건널 수 없어요.',
  visited: '이미 지난 칸이에요. 길 끝을 되돌릴 수 있어요.',
  ended: '길 끝을 되돌려 다른 길을 찾아요.',
  apart: '길 끝에서 바로 옆 칸으로 이어요.',
};

export function mountMissionPrototype({ root, orders, art, courier, win, sfx }) {
  let index = 0;
  let seeBoard;

  function guide() {
    root.innerHTML = `<div class="oneshot-guide"><h2>옆 칸을 눌러 길을 이어요</h2>
      <div class="oneshot-demo">
        <div class="oneshot-demo-step">${courier('idle', 48)}<small>출발</small></div>
        <button type="button" class="oneshot-demo-target" data-guide>${art('footstep', 32)}<small>여기를 눌러요</small></button>
        <div class="oneshot-demo-step">${art('mailbox', 48)}<small>도착</small></div>
      </div><p role="status">한 번 지난 칸은 다시 못 지나가요.</p></div>`;
    root.querySelector('[data-guide]').onclick = (ev) => {
      ev.currentTarget.disabled = true;
      root.querySelector('.oneshot-demo').classList.add('connected');
      root.querySelector('.oneshot-guide [role=status]').textContent = '길이 이어졌어요!';
      seeBoard = setTimeout(showBoard, 450);
    };
  }

  function showBoard() {
    const map = orders[index];
    let attempts = 0, success = false;
    const route = [map.start];
    const point = (i) => [i % SIZE + .5, Math.floor(i / SIZE) + .5];
    root.innerHTML = `<div class="oneshot">
      <p class="oneshot-use">옆 칸을 이어 편지를 배달해요 <small>지난 칸은 한 번만</small></p>
      <div class="oneshot-work">
        <div class="oneshot-board" role="group" aria-label="배달 마을 지도">
          ${Array.from({ length: SIZE ** 2 }, (_, i) => {
            const form = map.sites[i], water = map.water.includes(i), place = PROTOTYPE_PLACES[form];
            const start = i === map.start, end = i === map.end;
            const tile = water || form === 'bridge' ? 't-water-a' : 't-grass';
            const label = start ? '출발' : end ? '도착' : water ? '물' : place?.description ?? '길';
            return `<button type="button" class="oneshot-cell" data-cell="${i}" aria-label="${Math.floor(i / SIZE) + 1}줄 ${i % SIZE + 1}칸 · ${label}" ${water ? 'aria-disabled="true"' : ''}>
              ${art(tile, 48, 'oneshot-land')}
              ${!water && !place && !start && !end ? '<i class="oneshot-paver" aria-hidden="true"></i>' : ''}
              ${place ? art(place.art, 64, 'oneshot-site') : ''}
              ${form === 'post office' ? art('envelope', 32, 'oneshot-postmark') : ''}
              ${end ? art('mailbox', 48, 'oneshot-site') : ''}
              ${start || end ? `<span class="oneshot-pin" aria-hidden="true">${label}</span>` : ''}
              <span class="oneshot-step" aria-hidden="true"></span>
            </button>`;
          }).join('')}
          <svg class="oneshot-track" viewBox="0 0 ${SIZE} ${SIZE}" aria-hidden="true"><polyline/></svg>
          <div class="oneshot-courier">${courier('idle', 48)}</div>
        </div>
        <section class="oneshot-ticket" aria-label="영어 배달 의뢰">
          <header>${art('envelope', 32)}<b>배달 의뢰 ${index + 1} / ${orders.length}</b></header>
          <ol class="oneshot-order"></ol>
          <div class="oneshot-budget"><b data-left>${MOVES}</b>칸 더 갈 수 있어요</div>
        </section>
      </div>
      <p class="oneshot-status" role="status">먼저 들를 곳부터 길을 이어요.</p>
      <div class="oneshot-actions"><button type="button" class="sec" data-undo>한 칸 되돌리기</button>
      <button type="button" class="go" data-send>이 길로 배달</button></div>
    </div>`;

    const board = root.querySelector('.oneshot-board');
    const cells = [...board.querySelectorAll('[data-cell]')];
    const rider = board.querySelector('.oneshot-courier');
    const line = board.querySelector('polyline');
    const receipt = root.querySelector('.oneshot-order');
    const status = root.querySelector('[role=status]');
    const left = root.querySelector('[data-left]');
    const undo = root.querySelector('[data-undo]');
    const send = root.querySelector('[data-send]');

    function printOrder() {
      receipt.innerHTML = map.order.map((cell) => {
        const form = map.sites[cell];
        return `<li><ruby><span lang="en">${form}</span>${attempts >= 2 ? `<rt>${PROTOTYPE_PLACES[form].ko}</rt>` : ''}</ruby></li>`;
      }).join('');
    }

    function draw() {
      const head = route.at(-1);
      line.setAttribute('points', route.map(cell => point(cell).join(',')).join(' '));
      cells.forEach((cell, i) => {
        const order = route.indexOf(i);
        cell.toggleAttribute('data-head', i === head);
        cell.querySelector('.oneshot-step').textContent = order > 0 ? order : '';
      });
      const [x, y] = point(head);
      rider.style.left = `${x / SIZE * 100}%`;
      rider.style.top = `${y / SIZE * 100}%`;
      if (success) rider.innerHTML = art('envelope', 32);
      left.textContent = MOVES - route.length + 1;
      undo.disabled = success || route.length === 1;
      send.disabled = !success && head !== map.end;
    }

    function add(cell) {
      if (success) return;
      const move = routeMove(map, route, cell);
      if (move === 'same') return;
      if (move !== 'step') { status.textContent = movementMessages[move]; return; }
      route.push(cell);
      const end = cell === map.end;
      status.textContent = end ? '도착했어요. 길을 확인하고 편지를 보내요.' :
        route.length - 1 === MOVES ? '남은 걸음이 없어요. 길 끝을 되돌려요.' : '';
      draw();
    }

    trackPointer(board, { down: add, move: add, key: add });
    undo.onclick = () => {
      if (undo.disabled) return;
      route.pop();
      status.textContent = '길 끝 한 칸을 거뒀어요.';
      draw();
    };
    send.onclick = () => {
      if (success) {
        if (++index === orders.length) win();
        else showBoard();
        return;
      }
      if (!delivered(map, route)) {
        attempts++;
        if (attempts === 2) printOrder();
        status.textContent = '의뢰에 적힌 두 곳을 순서대로 들러요. 길 끝에서부터 고칠 수 있어요.';
        sfx('miss');
        return;
      }
      success = true;
      status.textContent = '편지가 도착했어요!';
      send.textContent = index + 1 < orders.length ? '다음 편지' : '배달 마치기';
      sfx('stamp');
      draw();
    };
    printOrder();
    draw();
  }

  guide();
  return { stop() { clearTimeout(seeBoard); } };
}
