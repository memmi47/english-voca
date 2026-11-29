const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const DIR = process.argv[2], OUT = process.argv[3];
const items = [
  ['1-road-combo', '① 무대 + 손맛', '맞힐 때마다 배달부가 한 걸음. 1/3·2/3 표식, 끝은 불 꺼진 집. 지금도 있는 연속 정답을 숫자로'],
  ['2-thief-steal', '② 편지 도둑 박쥐: 놓친 순간', '확인에서 틀리면 박쥐가 편지를 물고 길 앞쪽으로. 뜻은 지금처럼 보여 줌'],
  ['3-thief-return', '③ 편지 도둑 박쥐: 다시 나옴', '같은 판에서 그 단어가 다시 나오면 카드에 박쥐가 매달려 있음. 카드 수는 그대로'],
  ['4-thief-got', '④ 편지를 되찾음', '맞히면 박쥐가 떨어지고 봉인 편지를 되찾음. 판의 마지막 되찾기는 더 크게'],
  ['5-fever', '⑤ 피버', '5연속이면 배경·음악이 빨라지고 다음 3장 별 2배. 틀리면 그냥 끝'],
  ['6-chest', '⑥ 보물 상자 카드', '복습·확인 카드 중 무작위, 한 판 최대 2번. 테두리가 상자'],
  ['7-chest-open', '⑦ 상자가 열림', '별 몇 개, 가끔 지금 있는 아이템. 틀리면 상자만 닫힘'],
  ['8-end', '⑧ 판 끝 답장', '장면 8~12개 중 하나 + 그 판의 사건 결과 한 줄. 버튼은 바로 누를 수 있음'],
  ['9-road-monster', '⑨ 몬스터 판의 길', '끝에 길을 막은 몬스터. 같은 조작, 다른 목적지'],
  ['9-road-bat', '⑩ 박쥐 판의 길', '밤 길, 끝에 닫힌 초소'],
];
const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;padding:28px;background:#efe6cf;font-family:system-ui,'Noto Sans KR',sans-serif;color:#233F3A;width:1100px}
h1{margin:0 0 4px;font-size:30px}p.sub{margin:0 0 20px;font-size:16px}.g{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.c{background:#fff7e8;border:4px solid #233F3A;box-shadow:4px 4px 0 #233F3A;padding:10px}.c img{width:100%;display:block;border:2px solid #233F3A}.c b{display:block;font-size:19px;margin:8px 0 2px}.c span{font-size:14px;line-height:1.4}</style>
<h1>C-024 통합안 시안: 카드 풀이 화면</h1><p class=sub>실제 게임 화면(데모 자료) 위에 제안한 겹을 그려 넣은 정지 시안. 채점·복습 일정·카드 수는 그대로, 추가로 누를 것 없음. 움직임은 0.4초 안팎으로 예정</p>
<div class=g>${items.map(([f, t, d]) => `<div class=c><img src="file://${path.join(DIR, f + '.png')}"><b>${t}</b><span>${d}</span></div>`).join('')}</div>`;
fs.writeFileSync(path.join(DIR, 'sheet.html'), html);
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1156, height: 800 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(DIR, 'sheet.html')); await p.waitForTimeout(300); await p.screenshot({ path: OUT, fullPage: true }); await b.close(); })();
