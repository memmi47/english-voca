const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const DIR = process.argv[2]; const items = JSON.parse(fs.readFileSync(path.join(DIR, 'stages.json'), 'utf8'));
const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;padding:28px;background:#efe6cf;font-family:system-ui,'Noto Sans KR',sans-serif;color:#233F3A;width:1100px}
h1{margin:0 0 4px;font-size:30px}p.sub{margin:0 0 20px;font-size:16px;line-height:1.5}.g{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.c{background:#fff7e8;border:4px solid #233F3A;box-shadow:4px 4px 0 #233F3A;padding:10px}.c img{width:100%;display:block;border:2px solid #233F3A}.c b{display:block;font-size:20px;margin:8px 0 2px}.c span{display:block;font-size:14px;line-height:1.45}</style>
<h1>C-024 시안 2: 깜짝 스테이지 (레트로 장르를 카드 문제에)</h1><p class=sub>가끔 복습·확인 카드 한 장이 카드+버튼 대신 짧은 스테이지로 나온다. 문제는 같다(영어 단어, 뜻 세 개 중 하나). 맞는 뜻을 누르면 정답, 채점·일정은 그대로.<br>한 판에 스테이지는 1~2번(피버 3장 별도). 새 단어를 처음 보여 줄 때는 나오지 않는다.</p>
<div class=g>${items.map((it) => `<div class=c><img src="file://${path.join(DIR, it.name + '.png')}"><b>${it.title}</b><span>가져온 장르: ${it.bm}</span><span>나오는 때: ${it.when}</span></div>`).join('')}</div>`;
fs.writeFileSync(path.join(DIR, 'stages-sheet.html'), html);
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1156, height: 800 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(DIR, 'stages-sheet.html')); await p.waitForTimeout(300); await p.screenshot({ path: path.join(DIR, 'stages-sheet.png'), fullPage: true }); await b.close(); fs.unlinkSync(path.join(DIR, 'stages-sheet.html')); })();
