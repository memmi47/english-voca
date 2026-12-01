// C-024 mock screens: the real card screen of the game with the proposed layers drawn on top (prototype only, not game code).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..'), OUT = process.argv[2] || __dirname; fs.mkdirSync(OUT, { recursive: true });
const SCALE = Number(process.env.SCALE || 2);
const PORT = 8098, STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-'));
const server = spawn('python3', [path.join(ROOT, 'tools/serve_cards.py'), '--port', String(PORT), '--state-dir', STATE], { stdio: 'ignore' });

const CSS = `
.proto-road{position:absolute;left:132px;right:132px;top:128px;height:64px;border:4px solid var(--ink,#233F3A);background:#bfe3ea;box-shadow:3px 3px 0 #233F3A;overflow:hidden;z-index:5}
.proto-road .sky{position:absolute;inset:0 0 16px 0;background:#bfe3ea}
.run .stage .card{transform:translateY(34px) scale(.9);transform-origin:50% 0}
.proto-road .ground{position:absolute;left:0;right:0;bottom:0;height:16px;background:#8fca7e;border-top:3px solid #e2c27a}
.proto-road .spr{position:absolute;image-rendering:pixelated}
.proto-road .mark{position:absolute;bottom:10px;width:12px;height:12px;background:#fff7e8;border:2px solid #233F3A}
.proto-road .mark.done{background:#e8b04f}
.proto-road .dest{bottom:6px}
.proto-road.monster .sky{background:#d8e3c4}
.proto-road.bat .sky{background:#8f8fc0}.proto-road.bat .ground{background:#5e5a8a;border-top-color:#c9b8ff}
.proto-label{position:absolute;font:700 15px var(--ui,system-ui);color:#233F3A}
.proto-chip{position:absolute;z-index:9;background:#fff7e8;border:4px solid #233F3A;box-shadow:3px 3px 0 #233F3A;padding:4px 12px;font:800 20px var(--ui,system-ui);color:#233F3A;display:flex;align-items:center;gap:6px}
.proto-chip.hot{background:#e8b04f}
.proto-chip.coral{background:#d9654b;color:#fff7e8}
.proto-bubble{position:absolute;z-index:9;white-space:nowrap;display:flex;align-items:center;gap:6px;background:#fff;border:4px solid #233F3A;border-radius:0;padding:6px 12px;font:800 20px var(--ui,system-ui);color:#233F3A;box-shadow:3px 3px 0 #233F3A}
.proto-float{position:absolute;z-index:9;image-rendering:pixelated}
.proto-path{position:absolute;z-index:8;border-top:4px dashed #233F3A;transform-origin:0 0}
body.proto-fever,body.proto-fever #app,body.proto-fever .run{background:repeating-linear-gradient(135deg,#ffd27a 0 28px,#ffbe5c 28px 56px)!important}
.proto-fever .card{box-shadow:0 0 0 8px #e8b04f,10px 10px 0 8px #233F3A!important}
.proto-chest .card{border-color:#8a5a2b!important;background:#fff3d6!important;box-shadow:0 0 0 8px #c98b3a,10px 10px 0 8px #233F3A!important}
.proto-note{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#233F3A;color:#fff7e8;font:700 16px var(--ui,system-ui);padding:8px 16px}
.proto-seal{position:absolute;z-index:9}
.proto-dim{opacity:.35}
`;

const spr = (id, size, vb, style = '', cls = '') => `<svg class="spr ${cls}" width="${size}" height="${size}" viewBox="0 0 ${vb} ${vb}" style="${style}" aria-hidden="true"><use href="#${id}"></use></svg>`;
const VB = { 'c014-courier-teal-run': 48, 'c014-courier-teal-throw': 48, 'bat-a': 16, 'bat-b': 16, envelope: 32, 'c011-gift-closed': 16, 'c011-gift-open': 16, star: 32, 'sparkle-a': 16, 'c011-monster': 16, 'c011-door-locked': 16, 'c011-door-open': 16, stamp: 32, 'c014-mail': 16, 'c014-star': 16, 'wb-p1-01-01': 16, playhouse: 64, 'c014-post-office': 16, mailbox: 48 };
const S = (id, size, style = '', cls = '') => spr(id, size, VB[id] || 16, style, cls);

// The road strip (layer 1). kind: village | monster | bat; at: 0..1 where the courier is; marks passed.
function road(kind, at, extra = '') {
  const dest = kind === 'village' ? S('playhouse', 58, 'right:8px;bottom:6px;filter:brightness(.6) saturate(.6)', 'dest') : kind === 'monster' ? S('c011-monster', 52, 'right:10px;bottom:8px', 'dest') : S('c011-door-locked', 52, 'right:10px;bottom:8px', 'dest');
  const x = (f) => `calc(${(f * 88).toFixed(1)}% + 6px)`;
  const marks = [1 / 3, 2 / 3].map((f) => `<i class="mark ${at >= f ? 'done' : ''}" style="left:${x(f)}"></i>`).join('');
  return `<div class="proto-road ${kind}"><div class="sky"></div><div class="ground"></div>${marks}${dest}${S('c014-courier-teal-run', 62, `left:${x(at)};bottom:2px`)}${extra}</div>`;
}

const SCENES = [
  { name: '1-road-combo', note: '① 배달 길 + 연속 정답: 맞힐 때마다 배달부가 한 걸음. 1/3·2/3 표식, 끝은 불 꺼진 집. 지금도 있는 연속 정답을 숫자로 보여 줌',
    card: { tag: '다시 만난 카드', word: 'parcel', opts: ['소포', '구름', '마차'] },
    add: () => road('village', 0.46) + `<div class="proto-chip hot" style="right:40px;top:56px">${S('sparkle-a', 22)} 5연속!</div>` },
  { name: '2-thief-steal', note: '② 편지 도둑 박쥐 (놓친 순간): 확인에서 틀리면 박쥐가 편지를 물고 길 앞쪽으로 달아남. 뜻은 지금처럼 보여 줌',
    card: { tag: '확인! 뜻을 골라요', word: 'bridge', opts: ['방울', '망토', '다리'], wrong: 0, right: 2 },
    add: () => road('village', 0.5, `${S('bat-a', 40, 'left:calc(76% + 6px);bottom:20px')}${S('envelope', 24, 'left:calc(76% + 14px);bottom:10px')}`)
      + `<div class="proto-float" style="left:812px;top:200px">${S('bat-b', 72)}</div><div class="proto-float" style="left:838px;top:262px">${S('envelope', 40)}</div>`
      + `<div class="proto-bubble" style="left:330px;top:548px;font-size:18px">박쥐가 편지를 물고 갔어요! 다시 나오면 되찾아요</div>`
      + `<div class="proto-chip coral" style="right:40px;top:56px">${S('envelope', 22)} 되찾을 편지 1</div>` },
  { name: '3-thief-return', note: '③ 편지 도둑 박쥐 (다시 나옴): 그 단어가 같은 판에서 다시 나오면 카드 위에 박쥐가 매달려 있음. 카드 수는 늘지 않음',
    card: { tag: '되찾을 편지!', word: 'bridge', opts: ['다리', '방울', '구름'] },
    add: () => road('village', 0.62, `${S('bat-a', 40, 'left:calc(76% + 6px);bottom:20px')}`)
      + `<div class="proto-float" style="left:730px;top:196px;transform:rotate(180deg)">${S('bat-a', 80)}</div><div class="proto-float" style="left:748px;top:262px">${S('envelope', 44)}</div>`
      + `<div class="proto-chip coral" style="right:40px;top:56px">${S('envelope', 22)} 되찾을 편지 1</div>` },
  { name: '4-thief-got', note: '④ 되찾음: 맞히면 박쥐가 떨어지고 봉인 찍힌 편지가 배달부 가방으로. 그 판 마지막 되찾기는 조금 크게',
    card: { tag: '되찾을 편지!', word: 'bridge', opts: ['다리', '방울', '구름'], right: 0 },
    add: () => road('village', 0.66)
      + `<div class="proto-float" style="left:660px;top:216px">${S('envelope', 64)}</div><div class="proto-float" style="left:700px;top:232px">${S('stamp', 36)}</div>`
      + `<div class="proto-float" style="left:760px;top:330px;transform:rotate(200deg);opacity:.7">${S('bat-b', 56)}</div>`
      + `<div class="proto-bubble" style="left:50%;transform:translateX(-50%);top:548px;font-size:18px">편지를 되찾았어요! ${S('star', 22)}+3</div>`
      + `<div class="proto-chip" style="right:40px;top:56px">${S('envelope', 22)} 되찾은 편지 1/1</div>` },
  { name: '5-fever', note: '⑤ 피버: 5연속이면 배경·음악이 빨라지고 다음 3장은 별 2배. 틀리면 그냥 끝(벌 없음)',
    body: 'proto-fever', card: { tag: '★×2 피버! 2장 남음', word: 'window', opts: ['문', '창문', '지붕'] },
    add: () => road('village', 0.74) + `<div class="proto-chip hot" style="left:50%;transform:translateX(-50%);top:548px;font-size:22px">${S('c014-star', 24)} 피버! 다음 3장 별 ×2 ${S('c014-star', 24)}</div>`
      + `<div class="proto-chip hot" style="right:40px;top:56px">${S('sparkle-a', 22)} 6연속!</div>` },
  { name: '6-chest', note: '⑥ 보물 상자 카드: 복습·확인 카드 중 무작위(한 판 최대 2번). 테두리가 상자 모양, 맞히면 열림',
    body: 'proto-chest', card: { tag: '보물 상자! 맞히면 열려요', word: 'garden', opts: ['정원', '시장', '바다'] },
    add: () => road('village', 0.3) + `<div class="proto-float" style="left:262px;top:222px">${S('c011-gift-closed', 72)}</div>` },
  { name: '7-chest-open', note: '⑦ 상자가 열림: 별 몇 개, 가끔 지금 있는 아이템(방패·불꽃) 하나. 틀리면 상자만 닫힘',
    body: 'proto-chest', card: { tag: '보물 상자!', word: 'garden', opts: ['정원', '시장', '바다'], right: 0 },
    add: () => road('village', 0.34) + `<div class="proto-float" style="left:258px;top:214px">${S('c011-gift-open', 80)}</div>`
      + `<div class="proto-float" style="left:250px;top:206px">${S('sparkle-a', 30)}</div><div class="proto-float" style="left:336px;top:212px">${S('sparkle-a', 24)}</div>`
      + `<div class="proto-bubble" style="left:252px;top:300px">${S('star', 24)} +5</div>` },
];

async function setCard(p, c) {
  await p.evaluate(({ c, CSS }) => {
    document.querySelectorAll('.proto-road,.proto-chip,.proto-bubble,.proto-float,.proto-note').forEach((e) => e.remove());
    document.body.classList.remove('proto-fever', 'proto-chest');
    if (!document.getElementById('proto-css')) { const s = document.createElement('style'); s.id = 'proto-css'; s.textContent = CSS; document.head.append(s); }
    const tag = document.getElementById('tag'); tag.textContent = c.tag; tag.className = 'tag' + (/확인/.test(c.tag) ? ' check' : '');
    document.getElementById('word').textContent = c.word;
    const opts = [...document.querySelectorAll('.act.opt')];
    opts.forEach((b, i) => { b.textContent = c.opts[i]; b.classList.remove('right', 'wrong'); if (c.wrong === i) b.classList.add('wrong'); if (c.right === i) b.classList.add('right'); });
    const left = document.getElementById('left'); if (left) left.style.visibility = 'hidden';
  }, { c, CSS });
}

(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: SCALE });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${PORT}/?set=demo&today=2026-11-13&triage=off&seed=6&sound=off&nosync=1&storm=off&final=off&pin=off`);
  await p.waitForSelector('.profiles'); await p.click('[data-act=pick][data-id=son]'); await p.waitForSelector('.world');
  await p.evaluate(async () => { const t = await (await fetch('assets/postal/world-pixels/sprites.svg')).text(); const d = document.createElement('div'); d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; d.innerHTML = t; document.body.append(d); });
  await p.click('[data-act=node][data-id=A1]'); await p.waitForSelector('.act.yes:not([disabled])');
  await p.evaluate(() => { window.__cards.run.rng = () => 0; }); await p.click('.act.yes'); await p.waitForSelector('.opt:not([disabled])');
  await p.evaluate(() => { document.querySelectorAll('.combo').forEach((e) => (e.textContent = '')); });
  for (const sc of SCENES) {
    await setCard(p, sc.card);
    await p.evaluate(({ html, body, note }) => { if (body) document.body.classList.add(body); const run = document.querySelector('.run'); run.style.position = 'relative'; run.insertAdjacentHTML('beforeend', html);  }, { html: sc.add(), body: sc.body, note: sc.note });
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, sc.name + '.png') });
  }
  for (const [kind, at, tag, word, opts] of [['monster', 0.55, '다시 만난 카드', 'river', ['강', '산', '숲']], ['bat', 0.4, '박쥐 시험', 'kitchen', ['부엌', '거실', '창고']]]) {
    await setCard(p, { tag, word, opts });
    await p.evaluate((html) => { const run = document.querySelector('.run'); run.insertAdjacentHTML('beforeend', html); }, road(kind, at));
    await p.waitForTimeout(150); await p.screenshot({ path: path.join(OUT, `9-road-${kind}.png`) });
  }
  // the end screen: quit the run, then dress the result page with the reply scene and the run's events
  await p.evaluate(() => document.querySelectorAll('.proto-road,.proto-chip,.proto-bubble,.proto-float,.proto-note').forEach((e) => e.remove()));
  await p.evaluate(() => document.body.classList.remove('proto-fever', 'proto-chest'));
  await p.click('[data-act=quit]'); await p.waitForSelector('.tiles');
  await p.evaluate(({ S }) => {
    const pg = document.querySelector('.page'); pg.querySelector('h1').textContent = '배달 완료!';
    const nums = pg.querySelectorAll('.tiles b'); nums[0].textContent = '38'; nums[1].textContent = '1'; nums[2].textContent = '6';
    const scene = `<div style="position:relative;width:620px;height:190px;margin:8px auto 4px;border:4px solid #233F3A;box-shadow:3px 3px 0 #233F3A;background:linear-gradient(#bfe3ea 0 70%,#8fca7e 70%);overflow:hidden">
      <div style="position:absolute;left:70px;bottom:22px">${S.house}</div><div style="position:absolute;left:250px;bottom:10px">${S.courier}</div>
      <div style="position:absolute;left:380px;top:28px">${S.mail}</div><div style="position:absolute;left:440px;top:12px">${S.spark}</div>
      <div style="position:absolute;right:16px;top:14px;font:800 20px var(--ui,system-ui);color:#233F3A;background:#fff7e8;border:3px solid #233F3A;padding:4px 10px">집에 불이 켜졌어요! 답장이 날아와요</div></div>
      <div style="display:flex;align-items:center;justify-content:center;gap:8px;font:800 20px var(--ui,system-ui);color:#233F3A;margin:6px 0;white-space:nowrap">${S.env}<span>되찾은 편지 2/2</span><span>·</span>${S.gift}<span>보물 1개</span><span>·</span>${S.star}<span>피버 1번</span></div>`;
    pg.querySelector('h1').insertAdjacentHTML('afterend', scene);
    
  }, { S: { house: S('playhouse', 130), courier: S('c014-courier-teal-throw', 110), mail: S('envelope', 48, 'transform:rotate(-15deg)'), spark: S('sparkle-a', 32), env: S('envelope', 24), gift: S('c011-gift-open', 24), star: S('c014-star', 24) } });
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, '8-end.png') });
  await b.close(); server.kill();
})().catch((e) => { console.error(e); server.kill(); process.exit(1); });
