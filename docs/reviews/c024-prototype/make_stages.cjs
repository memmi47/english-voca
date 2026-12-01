// C-024 mock screens, round 2: surprise stages. Now and then a review/check card is played as a short retro stage instead of
// the card + three buttons. The question is the same (the English word, three meanings, one right), so scoring is the same.
// Prototype only: draws over the real game screen and takes pictures. Run: node docs/reviews/c024-prototype/make_stages.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..'), OUT = process.argv[2] || __dirname;
const SCALE = Number(process.env.SCALE || 2);
const PORT = 8099, STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'proto-'));
const server = spawn('python3', [path.join(ROOT, 'tools/serve_cards.py'), '--port', String(PORT), '--state-dir', STATE], { stdio: 'ignore' });

const VB = { 'c014-courier-teal-run': 48, 'c014-courier-teal-throw': 48, 'bat-a': 16, 'bat-b': 16, envelope: 32, mailbox: 48, 'monster-a': 16, 'monster-b': 16, 'c011-monster': 16, 'sparkle-a': 16, 'c014-star': 16, star: 32, 'c014-mail': 16, playhouse: 64, 'c014-cloud': 16 };
const S = (id, size, style = '') => `<svg class="spr" width="${size}" height="${size}" viewBox="0 0 ${VB[id] || 16} ${VB[id] || 16}" style="image-rendering:pixelated;${style}" aria-hidden="true"><use href="#${id}"></use></svg>`;
const CSS = `
.stg{position:absolute;left:92px;right:92px;top:136px;bottom:24px;border:4px solid #233F3A;box-shadow:4px 4px 0 #233F3A;overflow:hidden;z-index:6;font-family:var(--ui,system-ui)}
.stg .sky{position:absolute;inset:0}
.stg .gnd{position:absolute;left:0;right:0;bottom:0;height:96px;background:#8fca7e;border-top:6px solid #e2c27a}
.stg .ban{position:absolute;left:50%;top:16px;transform:translateX(-50%);background:#fff7e8;border:4px solid #233F3A;box-shadow:3px 3px 0 #233F3A;padding:4px 26px;font:800 52px var(--word,system-ui);color:#233F3A;letter-spacing:.5px}
.stg .how{position:absolute;left:50%;top:104px;transform:translateX(-50%);background:#233F3A;color:#fff7e8;padding:4px 14px;font:800 20px var(--ui,system-ui);white-space:nowrap}
.stg .lab{position:absolute;background:#fff7e8;border:4px solid #233F3A;box-shadow:3px 3px 0 #233F3A;padding:2px 12px;font:800 26px var(--ui,system-ui);color:#233F3A;white-space:nowrap;transform:translateX(-50%)}
.stg .it{position:absolute;transform:translateX(-50%)}
.stg .stag{position:absolute;right:12px;top:12px;background:#d9654b;color:#fff7e8;border:3px solid #233F3A;padding:2px 10px;font:800 16px var(--ui,system-ui)}
.stg .stag.gold{background:#e8b04f;color:#233F3A}
.stg .dash{position:absolute;border-top:5px dashed #233F3A}
.stg .chim{position:absolute;bottom:96px;width:70px;background:#b4553f;border:4px solid #233F3A;transform:translateX(-50%)}
.stg .chim:before{content:'';position:absolute;left:-10px;right:-10px;top:-14px;height:14px;background:#7d3a2b;border:4px solid #233F3A}
.stg .roof{position:absolute;bottom:96px;height:60px;background:#6d6aa8;border-top:6px solid #233F3A}
.stg .shot{position:absolute;width:8px;height:22px;background:#e8b04f;border:3px solid #233F3A}
.run .stage,.run .actions{visibility:hidden}
.left{visibility:hidden}
`;

const STAGES = [
  { name: 's1-bat-chase', title: '박쥐 추격', bm: '두더지 잡기·사격', when: '놓쳤던 단어가 같은 판에서 다시 나올 때(편지 도둑 박쥐의 되찾기 장면)',
    html: () => `<div class="sky" style="background:linear-gradient(#a9c9e8,#d6e8f2)"></div><div class="gnd"></div>
      <div class="ban">bridge</div><div class="how">내 편지를 문 박쥐를 잡아요!</div><div class="stag">되찾을 편지 1</div>
      ${[[22, 205, '방울'], [50, 165, '다리'], [78, 215, '구름']].map(([x, y, t], i) => `<div class="it" style="left:${x}%;top:${y}px">${S(i % 2 ? 'bat-b' : 'bat-a', 96)}</div><div class="it" style="left:${x}%;top:${y + 86}px">${S('envelope', 48)}</div><div class="lab" style="left:${x}%;top:${y + 136}px">${t}</div>`).join('')}
      <div class="it" style="left:12%;bottom:84px">${S('c014-courier-teal-throw', 120)}</div>` },
  { name: 's2-mailbox-mole', title: '우체통 두더지', bm: '두더지 잡기', when: '무작위 복습 카드(보물 상자와 번갈아, 한 판 최대 1번)',
    html: () => `<div class="sky" style="background:#cfe9d6"></div><div class="gnd"></div>
      <div class="ban">parcel</div><div class="how">뜻이 맞는 박쥐만 톡!</div>
      ${[[22, '마차', 0], [50, '소포', 1], [78, '구름', 0.4]].map(([x, t, up]) => `<div class="it" style="left:${x}%;bottom:${118 + up * 70}px">${S('bat-a', 92)}</div><div class="lab" style="left:${x}%;bottom:${222 + up * 70}px;${up < 0.5 ? 'opacity:.55' : ''}">${t}</div><div class="it" style="left:${x}%;bottom:70px">${S('mailbox', 130)}</div>`).join('')}` },
  { name: 's3-roof-jump', title: '지붕 점프', bm: '자동 달리기', when: '무작위 복습 카드(한 판 최대 1번)',
    html: () => `<div class="sky" style="background:linear-gradient(#f4c98a,#f9e2b8)"></div><div class="gnd" style="background:#6d6aa8;border-top-color:#233F3A"></div>
      <div class="ban">window</div><div class="how">맞는 굴뚝으로 뛰어 편지를 넣어요</div>
      <div class="roof" style="left:0;right:0"></div>
      ${[[38, '창문', 110], [60, '지붕', 140], [82, '문', 120]].map(([x, t, h]) => `<div class="chim" style="left:${x}%;height:${h}px"></div><div class="lab" style="left:${x}%;bottom:${96 + h + 26}px">${t}</div>`).join('')}
      <div class="it" style="left:12%;bottom:160px">${S('c014-courier-teal-run', 120)}</div>
      <div class="dash" style="left:17%;width:21%;bottom:300px;transform:rotate(-8deg);transform-origin:0 0"></div>` },
  { name: 's4-fever-shooter', title: '피버 = 편대 사격', bm: '편대 슈팅', when: '5연속 정답 뒤 3장(별 2배)',
    html: () => `<div class="sky" style="background:repeating-linear-gradient(135deg,#ffd27a 0 30px,#ffbe5c 30px 60px)"></div>
      <div class="ban">kitchen</div><div class="how">피버! 뜻이 맞는 몬스터를 쏴요 · 별 ×2</div><div class="stag gold">피버 1/3</div>
      ${[[24, 190, '거실', 'monster-a'], [50, 230, '부엌', 'c011-monster'], [76, 190, '창고', 'monster-b']].map(([x, y, t, id]) => `<div class="it" style="left:${x}%;top:${y}px">${S(id, 96)}</div><div class="lab" style="left:${x}%;top:${y + 100}px">${t}</div>`).join('')}
      <div class="it" style="left:50%;top:388px">${S('envelope', 44, 'transform:rotate(-90deg)')}</div><div class="it" style="left:50%;top:440px;opacity:.45">${S('envelope', 36, 'transform:rotate(-90deg)')}</div>
      <div class="it" style="left:50%;bottom:6px">${S('c014-courier-teal-throw', 110)}</div>
      <div class="it" style="left:50%;top:214px">${S('sparkle-a', 40)}</div>` },
];

(async () => {
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, deviceScaleFactor: SCALE });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${PORT}/?set=demo&today=2026-11-13&triage=off&seed=6&sound=off&nosync=1&storm=off&final=off&pin=off`);
  await p.waitForSelector('.profiles'); await p.click('[data-act=pick][data-id=son]'); await p.waitForSelector('.world');
  await p.click('[data-act=node][data-id=A1]'); await p.waitForSelector('.act.yes:not([disabled])');
  await p.evaluate((CSS) => { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }, CSS);
  for (const st of STAGES) {
    await p.evaluate((html) => { document.querySelectorAll('.stg').forEach((e) => e.remove()); document.querySelector('.run').insertAdjacentHTML('beforeend', `<div class="stg">${html}</div>`); }, st.html());
    await p.waitForTimeout(150); await p.screenshot({ path: path.join(OUT, st.name + '.png') });
  }
  fs.writeFileSync(path.join(OUT, 'stages.json'), JSON.stringify(STAGES.map(({ name, title, bm, when }) => ({ name, title, bm, when })), null, 1));
  await b.close(); server.kill();
})().catch((e) => { console.error(e); server.kill(); process.exit(1); });
