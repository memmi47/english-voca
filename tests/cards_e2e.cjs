// Browser test for the flashcard prototype (cards/). Run: node tests/cards_e2e.cjs
const { chromium } = require('playwright');
const { isDeepStrictEqual } = require('node:util');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const PORT = 8091; const BASE = `http://localhost:${PORT}/`;
const STATE = fs.mkdtempSync(path.join(os.tmpdir(), 'cards-state-'));          // a throwaway state folder for the sharing tests
const server = spawn('python3', [path.join(__dirname, '..', 'tools', 'serve_cards.py'), '--port', String(PORT), '--state-dir', STATE], { stdio: 'ignore' });
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); console.log(cond ? 'PASS' : 'FAIL', name, extra); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The demo set (?set=demo): 86 cards, two continents, three worlds. Built by tools/make_cards_demo.py.
const DEMO = path.join(__dirname, '..', 'cards', 'data', 'demo');
const WORDS = JSON.parse(fs.readFileSync(path.join(DEMO, 'catalog.json'), 'utf8')).words; const DOC = JSON.parse(fs.readFileSync(path.join(DEMO, 'worlds.json'), 'utf8'));
const WORLDS = DOC.continents.flatMap((c) => c.worlds); const NODES = WORLDS.flatMap((w) => w.map.nodes.concat(w.sideActivities.flatMap((h) => h.tiles)));
const TILE = (id) => NODES.find((t) => t.id === id).words;
const KNOWN = new Set(WORDS.filter((w, i) => (i * 5) % 7 < 3).map((w) => w.id));   // a mix in every tile     // what this pretend child really knows
const READY = '.act.yes:not([disabled]), .opt:not([disabled]), .tiles';

// Most tests run with nosync=1 (pure on-device behaviour); the sharing tests pass sync = true.
async function open(ctx, q, sync = false) {
  if (!sync) q += '&nosync=1';
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  if (!/(^|&)storm=/.test(q)) q += '&storm=off';                       // whirlwinds (T-008) only in section 14
  if (!/(^|&)final=/.test(q)) q += '&final=off';
  if (!/(^|&)pin=/.test(q)) q += '&pin=off';                           // the parent lock only in section PN                       // castle word games only in section FN
  await page.goto(BASE + '?set=demo&' + q); await page.waitForSelector('.profiles'); return page;
}
const state = (page, id) => page.evaluate((i) => JSON.parse(localStorage.getItem('cards.v0.p.' + i)), id);
const cur = (page) => page.evaluate(() => { const r = window.__cards.run; const it = r && r.current; return it ? { id: it.id, form: it.form, role: it.role, verifying: !!it.verifying, ans: it.options ? it.options.findIndex((o) => o.id === it.id) : -1 } : null; });
const nodeStatus = (page, id) => page.$eval(`[data-act=node][data-id=${id}]`, (b) => [...b.classList].filter(c=>['open','cleared','locked','blocked','used','done'].includes(c)).join(' '));
const nextCard = page => page.locator('[data-act=next]');
async function acknowledgeMeaning(page) {
  if (await nextCard(page).isVisible()) {
    // A correct answer on a new review format can also show Next while briefly displaying the meaning.
    if (await page.evaluate(() => window.__cards.st.log.at(-1)?.ok === true)) return;
    await page.locator('#card.back.learn').waitFor();
    await nextCard(page).click();
  }
}
// A node is pressed on its picture, like a finger would.
async function startNode(page, id) { await page.click(`[data-act=node][data-id=${id}]`); await page.waitForSelector(READY, { timeout: 8000 }); }
async function answer(page, sel) {
  const i0 = await page.evaluate(() => window.__cards.run.i);
  await page.click(sel);
  await acknowledgeMeaning(page);
  await page.waitForFunction((n) => { const r = window.__cards.run; return !r || r.i > n || (r.current && r.current.verifying && document.querySelector('.opt:not([disabled])')); }, i0, { timeout: 8000 });
}
// Plays the current run to the end screen. claim(id) = what the child says; real knowledge decides the checks.
async function play(page, claim = (id) => KNOWN.has(id)) {
  const seen = [];
  for (let g = 0; g < 400; g++) {
    await page.waitForSelector(READY, { timeout: 8000 }); if (await page.$('.tiles')) break;
    const it = await cur(page); if (!it) continue;
    if (it.form === 'check' || it.verifying) {
      const really = it.role === 'relearn' || KNOWN.has(it.id); if (!it.verifying) seen.push(it);
      await answer(page, `.opt[data-i="${really ? it.ans : (it.ans + 1) % 3}"]`);
    } else { seen.push(it); await answer(page, it.role === 'relearn' || it.role === 'practice' || claim(it.id) ? '.act.yes' : '.act.no'); }
  }
  return seen;
}
const toMap = async (page) => { await page.click('[data-act=today]'); await page.waitForSelector('.world'); };

(async () => {
  for (let i = 0; i < 50; i++) { if (await fetch(BASE).then((r) => r.ok, () => false)) break; await sleep(100); }
  fs.mkdirSync('/tmp/c011-screens',{recursive:true});
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  let page = await open(ctx, 'today=2026-11-12&triage=off&seed=5&sound=off&fast=1');

  // 1. the map
  await page.click('[data-act=pick][data-id=son]'); await page.waitForSelector('.world');
  const first = await Promise.all(['A1', 'B1', 'C1'].map((id) => nodeStatus(page, id))); const second = await Promise.all(['A2', 'B2', 'C2', 'castle', 'bonus'].map((id) => nodeStatus(page, id)));
  ok('map: first tile of every road is open, the rest are locked', first.every((c) => /\bopen\b/.test(c)) && second.every((c) => /\blocked\b/.test(c)), first.join('|') + ' / ' + second.join('|'));
  await page.click('[data-act=node][data-id=A2]'); ok('a locked tile explains itself and does not start', /앞 마을을 먼저 클리어/.test(await page.textContent('#msg')) && !(await page.$('.run')));
  ok('map fits one screen width; landmarks are labelled', await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1) && (await page.$$('.node .lbl')).length >= 4);   // was 5 with the house label; the house is off the path now
  ok('pixel font and a clear word font are both in use', await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Galmuri11') && /Galmuri11/.test(getComputedStyle(document.body).fontFamily) && !/Galmuri11/.test(getComputedStyle(document.documentElement).getPropertyValue('--word')); }));

  ok('the hear-and-pick house is not on the default map', !(await page.$('[data-id=H1]')));

  // 2. first tile
  await startNode(page, 'A1'); const c0 = await cur(page); const w0 = WORDS.find((w) => w.id === c0.id);
  ok('front shows the English word and not its meaning', (await page.textContent('#word')) === w0.form && !(await page.textContent('#app')).includes(w0.ko));
  ok('card and both buttons fit on one screen (landscape)', await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.querySelector('.act.yes').getBoundingClientRect().bottom <= innerHeight));
  const sel0 = KNOWN.has(c0.id) ? '.act.yes' : '.act.no';
  const shown = await page.evaluate((sel) => { document.querySelector(sel).click(); return new Promise((res) => setTimeout(() => res(document.querySelector('#card').textContent), 5)); }, sel0);
  ok('meaning appears only after the child answered', shown.includes(w0.ko), shown);
  await acknowledgeMeaning(page);
  await page.waitForFunction(() => window.__cards.run.i >= 1);
  const seen = await play(page); await page.waitForSelector('.tiles');
  let son = await state(page, 'son'); const a1 = TILE('A1').map((id) => WORDS.find((w) => w.id === id));
  ok('the tile introduced exactly its own words', Object.keys(son.words).sort().join() === TILE('A1').slice().sort().join());
  ok('known words become "likely" (silver), due in 7 days', a1.filter((w) => KNOWN.has(w.id)).every((w) => son.words[w.id].st === 'likely' && son.words[w.id].due === '2026-11-19'));
  ok('unknown words were learned: 1-day review', a1.filter((w) => !KNOWN.has(w.id)).every((w) => son.words[w.id].st === 'review' && son.words[w.id].step === 0 && son.words[w.id].due === '2026-11-13'));
  ok('unknown words came back in the same run, last time as a check', seen.some((x) => x.role === 'relearn' && x.form === 'check'), 'cards=' + seen.length);
  ok('run record has timing, counts and the tile', son.runs.length === 1 && son.runs[0].tag === 'A1' && son.runs[0].fresh === 10 && son.runs[0].wall > 0 && son.runs[0].stars > 0);
  ok('end screen: tile cleared, stars, cards', /칸 클리어/.test(await page.textContent('h1')) && /\+\d+/.test(await page.textContent('.gain')) &&
    await page.textContent('.result-cards span') === '푼 카드' && Number(await page.textContent('.result-cards b')) === son.runs[0].cards);
  await toMap(page);
  ok('cleared tile gets a flag; the next tile on the road opens; stars are shown', /\bcleared\b/.test(await nodeStatus(page, 'A1')) && /\bopen\b/.test(await nodeStatus(page, 'A2')) && /[1-9]/.test(await page.textContent('.maphud .chip:nth-of-type(1)')));
  ok('sound events fired during the run (step, study music, flip, jingle, stamp)', await page.waitForFunction(() => { const l = window.__cards.sound.seen; return ['step', 'scene:study', 'flip', 'jingle:clear', 'stamp', 'scene:meadow'].every((k) => l.has(k)); }, null, { timeout: 3000 }).then(() => true, () => false));

  // 3. a false "know" is checked and caught
  await startNode(page, 'B1');
  await page.evaluate(() => { window.__cards.run.rng = () => 0; });                 // verify every claim
  let it = await cur(page); let guard = 0;
  while (KNOWN.has(it.id) && guard++ < 14) {                                         // pass the known ones properly
    await answer(page, '.act.yes'); await answer(page, `.opt[data-i="${(await cur(page)).ans}"]`);
    await page.waitForSelector(READY); it = await cur(page);
  }
  const comboBefore = await page.evaluate(() => { window.__cards.run.combo = 3; return window.__cards.run.combo; });   // a streak to lose
  await answer(page, '.act.yes');
  ok('claiming "know" can turn into a 3-choice check', (await page.$$('.opt')).length === 3 && /확인/.test(await page.textContent('#tag')));
  const a = (await cur(page)).ans;
  const snap = await page.evaluate((i) => { const r = window.__cards.run; const id = r.current.id; document.querySelector('.opt[data-i="' + i + '"]').click();
    return { combo: r.combo, goon: !!document.querySelector('#goon'), st: window.__cards.st.words[id].st }; }, (a + 1) % 3);
  ok('wrong check: word goes to learning, combo resets, "next" is offered', snap.st === 'learn' && comboBefore >= 1 && snap.combo === 0 && snap.goon, JSON.stringify(snap));
  await nextCard(page).click();
  await play(page, () => true); await page.waitForSelector('.tiles');
  son = await state(page, 'son');
  ok('verification results are kept for the parent view', son.runs[1].verifies >= 1 && son.verify.includes(false));
  ok('a caught false claim still lets the tile clear once every word was met', /칸 클리어/.test(await page.textContent('h1')));

  // 4. the other child is untouched; parent view lists the runs; home privacy mode hides all progress numbers
  ok('sibling record untouched', (await state(page, 'daughter')) === null);
  await toMap(page); await page.click('[data-act=home]'); await page.click('[data-act=parent]');
  ok('parent view shows runs, tile names, the check accuracy and stars', (await page.$$('.parent table tr')).length >= 3 && /확인 정답률/.test(await page.textContent('.parent')) && /별 \d+/.test(await page.textContent('.parent')) && /A1/.test(await page.textContent('.parent table.runs')));   // table.runs: the run list (the weekly table comes first since 2026-11-30)
  ok('weekly check (user 2026-11-30): the parent page shows this week\'s days, runs by kind and what cannot be counted', await page.evaluate(() => { const w = document.querySelector('.parent .weekly'); return !!w && /공부한 날 1\/7/.test(w.textContent) && /마을/.test(w.querySelector('table')?.textContent || '') && /기록에 남지 않아/.test(w.textContent); }));
  await page.click('[data-act=home-progress]');
  await page.click('[data-act=home]');
  ok('home screen shows no numbers when the parent hides progress', !/\d/.test(await page.textContent('.profiles')));
  await page.click('[data-act=parent]'); await page.click('[data-act=home-progress]');

  // 5. day 2: the reviews of two tiles pile up into an optional monster; it does not block the roads
  const d2 = await open(ctx, 'today=2026-11-13&triage=off&seed=6&sound=off&fast=1');
  await d2.click('[data-act=pick][data-id=son]'); await d2.waitForSelector('.world');
  const before = await state(d2, 'son'); const dueIds = Object.keys(before.words).filter((id) => before.words[id].st === 'review' && before.words[id].due === '2026-11-13');
  ok('day 2: yesterday\'s learned words are due and form a monster', dueIds.length >= 8 && !!(await d2.$('[data-id=monster]')), 'due=' + dueIds.length);
  ok('day 2: the monster does not block: tile A2 stays open', /\bopen\b/.test(await nodeStatus(d2, 'A2')));
  ok('day 2: the bat gauge shows 20 of 40 (20 new words, no reviews yet)', /20\/40/.test(await d2.textContent('#batgauge')) && !(await d2.$('[data-id=bat]')));
  for (const id of dueIds) KNOWN.add(id);                                           // the child remembers them today
  await startNode(d2, 'monster'); await play(d2); await d2.waitForSelector('.tiles');
  const after = await state(d2, 'son');
  ok('passed 1-day reviews move to the 3-day gap', dueIds.every((id) => after.words[id].step === 1 && after.words[id].due === '2026-11-16'));
  await toMap(d2);
  ok('monster beaten: it is gone and the gauge went down by the reviews answered', !(await d2.$('[data-id=monster]')) && /\bopen\b/.test(await nodeStatus(d2, 'A2')) && (await state(d2, 'son')).map.bat.fill < 20);
  await startNode(d2, 'A2');
  const order = await d2.evaluate(() => window.__cards.run.queue.map((q) => q.role[0]).join(''));
  ok('a tile run starts with its new words', /^n/.test(order) && !/r/.test(order.slice(0, 1)), order);
  await d2.close();

  // 6. exploration: stamps and K before a castle, check-only exam, key, bonus road x2, bag items
  const wctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  for (const w of WORDS) KNOWN.add(w.id);
  const w1 = await open(wctx, 'today=2026-12-01&triage=off&seed=11&sound=off&fast=1'); await w1.click('[data-act=pick][data-id=daughter]'); await w1.waitForSelector('.world');
  await startNode(w1, 'A1'); await play(w1); await toMap(w1);
  await w1.click('[data-act=node][data-id=castle]');
  ok('castle stays locked until a path reaches it', /\blocked\b/.test(await nodeStatus(w1, 'castle')) && /성까지/.test(await w1.textContent('#msg')));
  for (const id of ['A2', 'B1']) { await startNode(w1, id); await play(w1); await toMap(w1); }
  ok('a reached castle stays locked at three of four villages with only stamp A; the gauge still shows 30 of 40', /\blocked\b/.test(await nodeStatus(w1, 'castle')) && /30\/40/.test(await w1.textContent('#batgauge')) && await w1.evaluate(()=>{const g=window.__cards;return g.world.castleRule.minTiles===4&&document.querySelector('#castle-gate .gate-villages').textContent==='마을 3/4'&&document.querySelector('#world-stamps [data-stamp=A]').dataset.collected==='true'&&document.querySelector('#world-stamps [data-stamp=B]').dataset.collected==='false';}));
  await startNode(w1, 'C1'); await play(w1);
  ok('the fourth tile fills the gauge: the end screen announces the bats and offers the test', /박쥐 게이지가 가득/.test(await w1.textContent('.page')) && (await w1.$eval('.go', (b) => b.dataset.act)) === 'bat-go');
  await toMap(w1);
  ok('full gauge: the bat node appears and every other node says the bats come first', !!(await w1.$('[data-id=bat]')) && /\bblocked\b/.test(await nodeStatus(w1, 'castle')) && /\bblocked\b/.test(await nodeStatus(w1, 'B2')));
  await w1.click('[data-act=node][data-id=B2]'); ok('a tile cannot start while the gauge is full', /박쥐/.test(await w1.textContent('#msg')) && !(await w1.$('.run')));
  await startNode(w1, 'bat'); const batQ = await w1.evaluate(() => window.__cards.run.queue.map((q) => q.form + ':' + q.role));
  ok('C024: bat escorts the locked door', await w1.locator('.road-goal use').evaluateAll(nodes=>
    nodes.map(n=>n.getAttribute('href')).join(' ')==='#bat-a #bat-b #c011-door-locked'));
  ok('the bat test is 25 check cards over the words just met', batQ.length === 25 && batQ.every((x) => x.startsWith('check:')), batQ.length + ' ' + batQ[0]);
  await w1.click('[data-act=quit]'); await w1.waitForSelector('.tiles');
  ok('C024: leaving a run never shows arrival', await w1.locator('.delivery-road').count()===0);
  ok('C024 thief: leaving a run shows no reply',await w1.locator('.run-reply').count()===0);
  ok('leaving the test early keeps the gauge full', /박쥐가 남았어요/.test(await w1.textContent('h1')) && (await state(w1, 'daughter')).map.bat.fill === 40);
  await w1.click('[data-act=bat-go]'); await w1.waitForSelector(READY); await play(w1); await w1.waitForSelector('.tiles');
  ok('C024: completing the bat run opens the same door', await w1.locator('.road-goal use[href="#c011-door-open"]').count()===1);
  const batDone = await state(w1, 'daughter');
  ok('C024 thief: a completed bat test shows a reply without counting words that never return',
    await w1.locator('.run-reply .reply-picture').count()===1 && await w1.locator('.run-reply b').count()===0);
  ok('passing the test empties the gauge and raises the capacity to 50', /박쥐를 쫓아냈어요/.test(await w1.textContent('h1')) && batDone.map.bat.fill === 0 && batDone.map.bat.cap === 50 && batDone.runs.at(-1).tag === 'bat', JSON.stringify(batDone.map.bat));
  ok('F10: a bat test with no reviews left over says the gauge goes back to 0', /박쥐 게이지가 0으로 돌아가요/.test(await w1.textContent('.page')));
  await toMap(w1);
  ok('castle is open again once the bats are gone', /\bopen\b/.test(await nodeStatus(w1, 'castle')) && !(await w1.$('[data-id=bat]')));
  ok('C013: both collected stamps agree on tiles, HUD and castle conditions; the gate uses an open door', await w1.evaluate(()=>['A','B'].every(id=>document.querySelector(`#world-stamps [data-stamp=${id}]`).dataset.collected==='true'&&document.querySelector(`#castle-gate [data-stamp=${id}]`).dataset.collected==='true'&&document.querySelector(`.node .gate-stamp[data-stamp=${id}]`).dataset.collected==='true')&&document.querySelector('#castle-gate').dataset.ready==='true'&&!!document.querySelector('.node.castle use[href="#c011-door-open"]')&&!!document.querySelector('#c013-stamp-a :is(rect,path)[fill="#387D74"]')&&!!document.querySelector('#c013-stamp-b :is(rect,path)[fill="#E89AA8"]')&&Object.keys(window.__cards.st.map.worlds['d1-01'].stamps).length===0&&!('gateStamps' in window.__cards.st.map.worlds['d1-01'])));
  fs.mkdirSync('/tmp/c013-screens',{recursive:true}); await w1.setViewportSize({width:1180,height:820}); await w1.screenshot({path:'/tmp/c013-screens/world-gates.png',animations:'disabled'}); await w1.setViewportSize({width:1024,height:700});
  await w1.click('[data-act=node][data-id=castle]'); await w1.waitForSelector(READY);
  const castleQ = await w1.evaluate(() => window.__cards.run.queue.map((q) => q.role + ':' + q.form));
  ok('castle is a check-only run of 12 cards', castleQ.length === 12 && castleQ.every((x) => x === 'castle:check'));
  await play(w1); await w1.waitForSelector('.tiles');
  ok('passing the castle gives a key', /성을 깼어요/.test(await w1.textContent('h1')) && /열쇠/.test(await w1.textContent('.page')));
  await toMap(w1);
  ok('castle shows cleared, key counted, what is left over is bonus x2', /\bcleared\b/.test(await nodeStatus(w1, 'castle')) && (await w1.textContent('.maphud .chip:nth-of-type(2)')).trim() === '1' && (await w1.$$('.node .x2')).length === 2);   // the house is off the path now: only the two left-over tiles   // the two tiles left over and the house
  const starsBefore = await w1.evaluate(() => window.__cards.st.map.stars);
  await startNode(w1, 'B2'); await play(w1); const gain = Number((/\+(\d+)/.exec(await w1.textContent('.gain')) || [])[1]);
  ok('bonus road pays double stars', /\(×2\)/.test(await w1.textContent('.gain')) && gain > 0 && (await state(w1, 'daughter')).map.stars === starsBefore + gain, 'gain=' + gain);
  const dau = await state(w1, 'daughter');
  ok('map rewards left no trace in any word record', Object.values(dau.words).every((r) => !('stars' in r) && !('item' in r) && !('bonus' in r)));
  await toMap(w1);

  // 7. lightning round: opens once words are ripe, touches no word, drops an item, once a day
  ok('bonus house is open', /\bopen\b/.test(await nodeStatus(w1, 'bonus')));
  const wordsBefore = JSON.stringify((await state(w1, 'daughter')).words);
  await w1.click('[data-act=node][data-id=bonus]'); await w1.waitForSelector('[data-act=lt-yes]');
  for (let k = 0; k < 8; k++) { const truth = await w1.evaluate(() => window.__cards.lt.cur.truth); await w1.click(truth ? '[data-act=lt-yes]' : '[data-act=lt-no]'); await sleep(40); }
  await w1.waitForSelector('.tiles', { timeout: 8000 });
  const ltState = await state(w1, 'daughter');
  ok('lightning round ends with a score, an item and a best record', ltState.map.best >= 8 && /내 최고 기록/.test(await w1.textContent('.tiles')) && (ltState.map.items.shield + ltState.map.items.flame) >= 1, JSON.stringify(ltState.map.items));
  ok('lightning round changed no word record', JSON.stringify(ltState.words) === wordsBefore);
  await toMap(w1);
  ok('bonus house is used up for today', /\bcleared\b/.test(await nodeStatus(w1, 'bonus')));
  const item = ltState.map.items.shield ? 'shield' : 'flame';
  await w1.click(`[data-act=bag][data-item=${item}]`); await w1.waitForSelector('.item.sel');
  ok('an item can be put in the bag', await w1.$eval('.item.sel', (b) => b.dataset.item) === item);
  await w1.close(); await wctx.close();

  // 8. optional monster: 8+ due reviews put it on the map without blocking anything
  const mctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const m1 = await open(mctx, 'today=2026-12-02&triage=off&seed=3&sound=off&fast=1'); await m1.click('[data-act=pick][data-id=daughter]'); await m1.waitForSelector('.world');
  await m1.evaluate(() => { const st = JSON.parse(localStorage.getItem('cards.v0.p.daughter') || 'null') || { v: 0, id: 'daughter', words: {}, verify: [], runs: [], log: [] };
    const ids = window.__cards.words.slice(0, 10).map((w) => w.id); for (const id of ids) st.words[id] = { st: 'review', step: 0, due: '2026-12-02', firstDay: '2026-12-01', lastDay: '2026-12-01', lapses: 0 };
    localStorage.setItem('cards.v0.p.daughter', JSON.stringify(st)); });
  await m1.click('[data-act=home]'); await m1.click('[data-act=pick][data-id=daughter]'); await m1.waitForSelector('.world');
  ok('10 due reviews put a monster on the map', !!(await m1.$('.dockbtn[data-id=monster]')) && /몬스터 10/.test(await m1.textContent('.dockbtn[data-id=monster]')) && !!(await m1.$('#world .map-monster')));
  ok('F6: with a monster on the map there is no review button', !(await m1.$('[data-id=review]')));
  ok('the monster blocks nothing: road tiles stay open', /\bopen\b/.test(await nodeStatus(m1, 'A1')) && /\bopen\b/.test(await nodeStatus(m1, 'C1')));
  ok('the parent view lists the overdue reviews and the gauge', await (async () => { await m1.click('[data-act=home]'); await m1.click('[data-act=parent]'); const t = await m1.textContent('.parent'); await m1.click('[data-act=home]'); await m1.click('[data-act=pick][data-id=daughter]'); await m1.waitForSelector('.world'); return /밀린 복습 10장/.test(t) && /박쥐 0\/40/.test(t); })());
  await m1.click('[data-act=node][data-id=monster]'); await m1.waitForSelector(READY);
  const mq = await m1.evaluate(() => window.__cards.run.queue.map((q) => q.role));
  ok('C024: monster destination matches its HP monster', await m1.evaluate(()=>
    document.querySelector('.delivery-road[data-kind="monster"] .road-goal use')?.getAttribute('href')===document.querySelector('#boss use').getAttribute('href')));
  ok('monster run is reviews only', mq.length === 10 && mq.every((r) => r === 'review'), mq.join());
  await play(m1); await m1.waitForSelector('.tiles');
  ok('beating the monster gives double stars and an item', /물리쳤어요/.test(await m1.textContent('h1')) && /\(×2\)/.test(await m1.textContent('.gain')) && /얻었어요/.test(await m1.textContent('.page')));
  await toMap(m1);
  ok('monster is gone and the roads are still open', !(await m1.$('[data-id=monster]')) && /\bopen\b/.test(await nodeStatus(m1, 'A1')));
  await m1.close(); await mctx.close();

  // 9. sound: a file from the manifest is used when present
  const fctx = await browser.newContext({ viewport: { width: 768, height: 950 }, hasTouch: true });
  const wav = (() => { const n = 800, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return b; })();   // 0.1 s of silence
  await fctx.route('**/audio/manifest.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ files: Object.fromEntries(WORDS.map((w) => [w.id, 'x.wav'])) }) }));
  await fctx.route('**/audio/x.wav', (r) => r.fulfill({ contentType: 'audio/wav', body: wav }));
  const f1 = await open(fctx, 'today=2026-11-12&triage=off&seed=7&fast=1');
  await f1.click('[data-act=pick][data-id=daughter]'); await f1.waitForSelector('.world');
  ok('map screen says audio files are in use', /음원 파일/.test(await f1.textContent('#src')));
  ok('map fits the portrait screen without sideways scroll', await f1.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
  await f1.click('[data-act=node][data-id=C1]'); await f1.waitForSelector('.act.yes:not([disabled])', { timeout: 8000 });
  ok('buttons open after the word was played from a file', await f1.evaluate(() => window.__cards.run.current.sound) === 'file');
  ok('card and both buttons fit on one screen (portrait)', await f1.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1));
  await f1.close(); await fctx.close();

  // 10. sound failure: no file and no system voice -> card stays locked, banner offers retry; parent can continue
  const nctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  await nctx.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
  const n1 = await open(nctx, 'today=2026-11-12&triage=off&seed=8&fast=1');
  await n1.click('[data-act=pick][data-id=daughter]'); await n1.waitForSelector('.world'); await n1.click('[data-act=node][data-id=A1]');
  await n1.waitForSelector('#banner:not([hidden])', { timeout: 8000 });
  ok('no sound: banner with retry, answer buttons stay locked', /다시 듣기/.test(await n1.textContent('#banner')) && await n1.$eval('.act.yes', (b) => b.disabled));
  await n1.click('[data-act=mute-go]');
  ok('parent override unlocks the card and is recorded as no sound', !(await n1.$eval('.act.yes', (b) => b.disabled)) && await n1.evaluate(() => window.__cards.run.current.sound) === 'none');
  await n1.close(); await nctx.close();

  // 10b. look and music: sprite sheet, per-world colours, music toggle that survives a reload (sound on, headless audio)
  const vctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const v1 = await open(vctx, 'triage=tile&today=2026-11-12&seed=9&fast=1&nosync=1');
  await v1.click('[data-act=pick][data-id=son]'); await v1.waitForSelector('.world');
  const look = await v1.evaluate(() => ({ sheet: document.querySelectorAll('#sheet symbol').length, a1: document.querySelector('[data-id=A1] use')?.getAttribute('href'), a2: document.querySelector('[data-id=A2] use')?.getAttribute('href'),
    ground: document.documentElement.style.getPropertyValue('--w-ground'), path: document.querySelectorAll('.terrain use[href="#t-path"]').length, big: document.querySelector('[data-id=A1] .big').getBoundingClientRect().width }));
  ok('sprite sheet inlined (66 symbols); open tile and locked tile use stone pads', look.sheet === 66 && look.a1 === '#stone-open' && look.a2 === '#stone-locked', JSON.stringify(look));
  ok('world colours come from the world file; the map has path tiles; a stone is drawn about 64 px wide', look.ground === '#8FCB83' && look.path > 8 && look.big >= 56, JSON.stringify(look));
  ok('text on a light sky is dark', await v1.evaluate(() => document.documentElement.style.getPropertyValue('--fg') === '#233f3a'));
  ok('music starts on, effects on', await v1.evaluate(() => window.__cards.sound.musicOn && window.__cards.sound.sfx));
  await v1.click('[data-act=music]'); await v1.waitForFunction(() => !window.__cards.sound.musicOn);
  await v1.click('[data-act=music]'); await v1.waitForSelector('.tgl.on');
  await v1.waitForFunction(() => window.__cards.sound.music && window.__cards.sound.music.on, null, { timeout: 8000 });
  ok('music toggle plays the map loop and is remembered', await v1.evaluate(() => window.__cards.sound.music.track.id === 'meadow' && JSON.parse(localStorage.getItem('cards.v0.pref')).music === true));
  await v1.evaluate(() => window.__cards.sound.sfxPlay('hit')); ok('effects can play through the real synth without errors', await v1.evaluate(() => window.__cards.sound.ctx.state !== 'closed'));
  await v1.goto(BASE + '?set=demo&triage=tile&final=off&pin=off&today=2026-11-12&seed=9&fast=1&nosync=1&storm=off'); await v1.waitForSelector('.profiles');
  await v1.click('[data-act=pick][data-id=son]'); await v1.waitForSelector('.world');
  ok('the music choice persists after a reload', await v1.evaluate(() => window.__cards.sound.musicOn));
  await v1.close(); await vctx.close();

  // 10c. worlds: house with hear-and-pick cards, playhouses, key and crown, next world, world list, continent castle, next continent
  const xctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const x = await open(xctx, 'today=2026-12-20&triage=off&seed=21&sound=off&fast=1&houses=sight'); await x.click('[data-act=pick][data-id=son]'); await x.waitForSelector('.world');
  const worldId = () => x.$eval('#world', (e) => e.dataset.world); const msg = () => x.textContent('#msg');
  ok('the first visit shows the world\'s opening line and its name', (await worldId()) === 'd1-01' && /첫 편지/.test(await msg()) && /새싹 들판 · 단어 마을/.test(await x.textContent('#wtitle')));
  await x.click('[data-act=node][data-id=G1]'); const m1x = await msg(); await x.click('[data-act=node][data-id=H1]');
  ok('a playhouse and a house are closed until the path reaches them', /놀이집으로 가는 길/.test(m1x) && /앞 마을을 먼저 클리어/.test(await msg()) && !(await x.$('.run')));
  await startNode(x, 'A1'); await play(x); await toMap(x);
  ok('the house opens when its tile is done', /\bopen\b/.test(await nodeStatus(x, 'H1')) && /0\/1/.test(await x.textContent('[data-id=H1]')));
  await startNode(x, 'H1'); const sc = await cur(x); const sw = WORDS.find((w) => w.id === sc.id); const sightForms = WORDS.filter((w) => w.track === 'sight').map((w) => w.form);
  const optTexts = await x.$$eval('.opt', (bs) => bs.map((b) => b.textContent));
  ok('a function word is a hear-and-pick card: the word is hidden and the choices are spellings', sw.track === 'sight' && !!(await x.$('#word[data-hidden]')) && !(await x.textContent('#card')).includes(sw.form) && /글자를 골라요/.test(await x.textContent('#tag')) && optTexts.length === 3 && optTexts.every((t) => sightForms.includes(t)) && optTexts.includes(sw.form), optTexts.join());
  const backText = await x.evaluate((i) => { document.querySelector(`.opt[data-i="${i}"]`).click(); return new Promise((res) => setTimeout(() => res(document.querySelector('#card').textContent), 5)); }, sc.ans);
  ok('after the answer the card shows the word', backText.includes(sw.form), backText);
  await x.waitForFunction(() => window.__cards.run.i >= 1); await play(x); await x.waitForSelector('.tiles'); await toMap(x);
  const stH = (await state(x, 'son')).words;
  ok('the house is done and counted: every function word has a record', /\bcleared\b/.test(await nodeStatus(x, 'H1')) && /1\/1/.test(await x.textContent('[data-id=H1]')) && TILE('H1-1').every((id) => stH[id]));
  await startNode(x, 'B1'); await play(x); await toMap(x);
  const before10c = JSON.stringify((await state(x, 'son')).words);
  await x.click('[data-act=node][data-id=G1]'); await x.waitForSelector('.memgrid');
  ok('the playhouse opens a picture-pair game with six cards at level 1', (await x.$$('.memcard')).length === 6 && /0 \/ 3쌍/.test(await x.textContent('#gstatus')) && /1단계/.test(await x.textContent('#glevel')));
  const peekG = () => x.evaluate(() => window.__cards.game && window.__cards.game.api.peek());
  await x.waitForFunction(() => !window.__cards.game.api.peek().preview);
  const deck = (await peekG()).deck; const wrongPair = [0, deck.findIndex((e) => e !== deck[0])];
  for (const i of wrongPair) await x.click(`.memcard[data-i="${i}"]`);
  await x.waitForFunction(() => { const p = window.__cards.game.api.peek(); return p.open.length === 0 && !p.busy; });
  ok('a wrong pair turns back and costs nothing', (await peekG()).matched.length === 0);
  for (const e of [...new Set(deck)]) { const [i, j] = deck.map((d, k) => (d === e ? k : -1)).filter((k) => k >= 0); await x.click(`.memcard[data-i="${i}"]`); await x.click(`.memcard[data-i="${j}"]`); }
  await x.waitForSelector('#stampgain');
  const stamped = await state(x, 'son');
  ok('finishing gives one stamp and changes no word, star or gauge', /도장을 찍었어요/.test(await x.textContent('#stampgain')) && stamped.map.worlds['d1-01'].stamps.G1 === '2026-12-20' && JSON.stringify(stamped.words) === before10c);
  await x.click('[data-act=game-again]'); await x.waitForSelector('.memgrid');
  ok('GM1: playing a stamped playhouse again is the challenge: one level up (8 cards)', (await x.$$('.memcard')).length === 8 && /2단계 · 도전판/.test(await x.textContent('#glevel')));
  const deck2 = (await peekG()).deck; for (const e of [...new Set(deck2)]) { const [i, j] = deck2.map((d, k) => (d === e ? k : -1)).filter((k) => k >= 0); await x.click(`.memcard[data-i="${i}"]`); await x.click(`.memcard[data-i="${j}"]`); }
  await x.waitForSelector('#stampgain');
  ok('GM2: winning the challenge adds a gold stamp once', /금 도장/.test(await x.textContent('#stampgain')) && (await state(x, 'son')).map.worlds['d1-01'].gold.G1 === '2026-12-20');
  await toMap(x); ok('the playhouse shows its stamp and can be played again', /\bdone\b/.test(await nodeStatus(x, 'G1')));
  for (const id of ['C1', 'C2']) { await startNode(x, id); await play(x); if (await x.$('[data-act=bat-go]')) { await x.click('[data-act=bat-go]'); await x.waitForSelector(READY); await play(x); await x.waitForSelector('.tiles'); } await toMap(x); }
  await x.click('[data-act=node][data-id=G2]'); await x.waitForSelector('.mailtrack');
  const mailIn = 'const p = window.__cards.game.api.peek(); const inz = Math.abs(p.pos[0] - 50) <= p.zone / 2;';
  await x.waitForFunction(new Function(`const g = window.__cards.game; if (!g) return false; ${mailIn} if (!inz) { document.querySelector('[data-mail]').click(); return true; } return false;`), null, { polling: 'raf' });
  ok('a letter dropped outside the yellow zone does not count', /0 \/ 3통/.test(await x.textContent('#gstatus')) && /조금만 더/.test(await x.textContent('#ghint')));
  for (let k = 0; k < 3; k++) await x.waitForFunction(new Function('n', `const g = window.__cards.game; if (!g) return true; if (!new RegExp('^' + n + ' / 3').test(document.querySelector('#gstatus').textContent)) return false; ${mailIn} if (inz) { document.querySelector('[data-mail]').click(); return true; } return false;`), k, { polling: 'raf' });
  await x.waitForSelector('#stampgain');
  ok('three letters in the zone finish the mailbox game with a second stamp', Object.keys((await state(x, 'son')).map.worlds['d1-01'].stamps).sort().join() === 'G1,G2');
  await toMap(x);
  for (const id of ['A2', 'B2']) { await startNode(x, id); await play(x); if (await x.$('[data-act=bat-go]')) { await x.click('[data-act=bat-go]'); await x.waitForSelector(READY); await play(x); await x.waitForSelector('.tiles'); } await toMap(x); }
  await startNode(x, 'castle'); await play(x); await x.waitForSelector('.tiles');
  ok('castle with every tile and the house done: key, crown, the closing line and a way to the next world', !!(await x.$('#keygain')) && !!(await x.$('#crowngain')) && /장미 열쇠/.test(await x.textContent('#keygain')) && /꽃마루 문이 열렸어/.test(await x.textContent('.page')) && (await x.$eval('.go', (b) => b.dataset.act)) === 'celebration-atlas');
  const castlePresentationRecord = JSON.stringify(await state(x,'son'));
  await x.screenshot({path:'/tmp/c011-screens/castle-celebration.png',animations:'disabled'});
  await x.click('.go'); await x.waitForSelector('.atlas .door-stage'); await x.waitForSelector('.door-stage[data-phase=open] .go:not([disabled])');
  ok('C011: world celebration opens the door on atlas without changing child records', JSON.stringify(await state(x,'son')) === castlePresentationRecord && await x.$eval('#atlas-door use',(e)=>e.getAttribute('href')) === '#c011-door-open');
  await x.screenshot({path:'/tmp/c011-screens/atlas-door.png',animations:'disabled'});
  await x.click('.door-stage .go'); await x.waitForSelector('#world[data-world="d1-02"]');
  ok('the next world opens with its own colours and opening line', /상자 사이에/.test(await msg()) && await x.evaluate(() => document.documentElement.style.getPropertyValue('--w-ground') === '#E3B45B'));
  await x.click('[data-act=atlas]'); await x.waitForSelector('.atlas');
  const atl = await x.evaluate(() => ({ crown: !!document.querySelector('.wcard[data-id="d1-01"] use[href="#crown"]'), here: document.querySelector('.wcard.here').dataset.id, locked: document.querySelector('.wcard[data-id="d2-01"]').disabled, finale: document.querySelector('.wcard.finale[data-id="d1"]').className }));
  ok('world list: crown on the finished world, the current world marked, the next continent closed, the big castle locked', atl.crown && atl.here === 'd1-02' && atl.locked && /\blocked\b/.test(atl.finale), JSON.stringify(atl));
  await x.click('.wcard.finale[data-id="d1"]'); ok('the locked big castle says what it needs', /세계 성 1\/2/.test(await msg()) && /마을 6\/8 \(70%\)/.test(await msg()));
  await x.click('.wcard[data-id="d1-01"]'); await x.waitForSelector('#world[data-world="d1-01"]'); ok('an earlier world can be visited again', /왕관/.test(await x.textContent('#wtitle')));
  await x.click('[data-act=atlas]'); await x.click('.wcard[data-id="d1-02"]'); await x.waitForSelector('#world[data-world="d1-02"]');
  for (const id of ['T1', 'T2', 'T3', 'T4', 'T5']) { await startNode(x, id); await play(x); if (await x.$('[data-act=bat-go]')) { await x.click('[data-act=bat-go]'); await x.waitForSelector(READY); await play(x); await x.waitForSelector('.tiles'); } await toMap(x); }
  await startNode(x, 'k'); await play(x); await x.waitForSelector('.tiles'); await toMap(x);
  ok('with every world castle and enough villages the map points to the big castle', /큰 성에 도전/.test(await msg()));
  await x.click('[data-act=atlas]'); await x.waitForSelector('.wcard.finale.open'); await x.click('.wcard.finale[data-id="d1"]'); await x.waitForSelector(READY);
  const fq = await x.evaluate(() => window.__cards.run.queue.map((q) => q.role + ':' + q.form));
  ok('the big castle is a check-only run over the continent (10 cards in the demo)', fq.length === 10 && fq.every((q) => q === 'castle:check') && (await x.evaluate(() => window.__cards.node.pass)) === 0.7);
  await play(x); await x.waitForSelector('.tiles');
  ok('passing it opens the way to the next continent', /큰 성을 깼어요/.test(await x.textContent('h1')) && /굽이굽이 바다/.test(await x.textContent('.page')) && (await x.$eval('.go', (b) => b.dataset.act)) === 'celebration-atlas');
  const continentPresentationRecord = JSON.stringify(await state(x,'son'));
  await x.click('.go'); await x.waitForSelector('.atlas .door-stage.continent'); await x.waitForSelector('.door-stage[data-phase=open] .go:not([disabled])');
  ok('C011: continent celebration opens the next continent door without changing child records', JSON.stringify(await state(x,'son')) === continentPresentationRecord);
  await x.click('.door-stage .go'); await x.waitForSelector('#world[data-world="d2-01"]');
  ok('the second continent has its own music and colours', await x.evaluate(() => window.__cards.sound.seen.has('scene:sea') && document.documentElement.style.getPropertyValue('--w-ground') === '#75B7B1'));
  await x.click('[data-act=home]'); await x.click('[data-act=parent]');
  ok('the parent view counts keys, crowns and big castles', /열쇠 2\/3/.test(await x.textContent('.parent')) && /왕관 2/.test(await x.textContent('.parent')) && /큰 성 1\/2/.test(await x.textContent('.parent')) && /복습 정답률/.test(await x.textContent('.parent')));
  // C-010: actual recorded assets, real Web Audio sources and word-file playback.
  const gmSeed = await state(x, 'son'); gmSeed.map.at = 'd1-01'; gmSeed.words = {};
  const gmctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await gmctx.addInitScript(() => localStorage.setItem('cards.v0.pref', JSON.stringify({music:false,sfx:true}))); // preserve explicit toggle setup under the new default
  await gmctx.addInitScript((st) => localStorage.setItem('cards.v0.p.son', JSON.stringify(st)), gmSeed);
  await gmctx.addInitScript(() => { window.__gmStarts = []; const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...args) { window.__gmStarts.push({ source: this, offset: args[1] || 0 }); return start.apply(this, args); }; });
  const gmWord = Buffer.alloc(44 + 32000); wav.copy(gmWord, 0, 0, 44); gmWord.writeUInt32LE(32036, 4); gmWord.writeUInt32LE(32000, 40);
  for (let i = 44; i < gmWord.length; i++) gmWord[i] = 128 + Math.round(18 * Math.sin((i - 44) * Math.PI * 2 * 220 / 8000));
  await gmctx.route('**/audio/manifest.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ files: Object.fromEntries(WORDS.map((w) => [w.id, 'gm-word.wav'])) }) }));
  await gmctx.route('**/audio/gm-word.wav', (r) => r.fulfill({ contentType: 'audio/wav', body: gmWord }));
  const gmPage = await open(gmctx, 'today=2026-12-20&triage=off&seed=9&fast=1'); const gmRequests = [];
  gmPage.on('request', (r) => { if (/music-gm\/.*\.m4a/.test(r.url())) gmRequests.push(r.url()); });
  await gmPage.click('[data-act=pick][data-id=son]'); await gmPage.click('[data-act=music]');
  await gmPage.waitForFunction(() => window.__cards.sound.music?.backend === 'gm');
  const gmFirst = await gmPage.evaluate(() => window.__cards.sound.music.file);
  await gmPage.click('[data-act=atlas]'); await gmPage.click('.wcard[data-id="d1-02"]');
  await gmPage.waitForFunction((first) => window.__cards.sound.music?.backend === 'gm' && window.__cards.sound.music.file !== first, gmFirst);
  ok('GM: two world maps play different recorded files with the logical meadow id', await gmPage.evaluate(() => window.__cards.sound.music.track.id === 'meadow' && window.__cards.sound.seen.has('scene:meadow')) && new Set(gmRequests).size >= 2);
  ok('GM: actual AudioBufferSourceNode loop boundaries and starting offset match the manifest', await gmPage.evaluate(async () => { const s = window.__cards.sound, m = s.music, manifest = await (await fetch('assets/postal/music-gm/manifest.json')).json(), e = manifest.tracks[m.assetId]; return m.source instanceof AudioBufferSourceNode && m.source.loop && m.source.loopStart === e.loopStart && m.source.loopEnd === e.loopEnd && m.startOffset === e.startOffset && window.__gmStarts.some((call) => call.source === m.source && call.offset === e.startOffset); }));
  await gmPage.click('[data-act=atlas]'); await gmPage.click('.wcard[data-id="d1-01"]'); await startNode(gmPage, 'A1');
  await gmPage.waitForFunction(() => { const s = window.__cards.sound; return s.music?.backend === 'gm' && s.music.ducked && s.el && !s.el.paused; });
  const gmDucked = await gmPage.evaluate(() => { const s = window.__cards.sound; return s.music.ducked && Math.abs(s.music.gainTarget - s.music.volume * .18) < 1e-8; });
  await gmPage.evaluate(() => window.__cards.sound.stop()); await gmPage.waitForTimeout(200);
  ok('GM: real card word playback ducks music to 0.18 and word stop restores it', gmDucked && await gmPage.evaluate(() => !window.__cards.sound.music.ducked && Math.abs(window.__cards.sound.music.gainTarget - window.__cards.sound.music.volume) < 1e-8));
  await gmPage.close(); await gmctx.close();
  const blockedctx = await browser.newContext(); const blockedErrors = [];
  await blockedctx.addInitScript(() => localStorage.setItem('cards.v0.pref', JSON.stringify({music:false,sfx:true}))); // explicit toggle setup
  await blockedctx.route('**/assets/postal/music-gm/*.m4a', (r) => r.abort());
  const blockedPage = await open(blockedctx, 'triage=tile&today=2026-11-12&seed=9&fast=1'); blockedPage.on('pageerror', (e) => blockedErrors.push(String(e)));
  await blockedPage.click('[data-act=pick][data-id=son]'); await blockedPage.click('[data-act=music]');
  await blockedPage.waitForFunction(() => window.__cards.sound.music?.backend === 'chip' && window.__cards.sound.music.on);
  ok('GM: blocked recordings fall back to the original chip loop without an error screen', await blockedPage.evaluate(() => window.__cards.sound.music.track.id === 'meadow' && window.__cards.sound.fails === 0 && !!document.querySelector('.world')) && blockedErrors.length === 0);
  await blockedPage.close(); await blockedctx.close();

  await x.close(); await xctx.close();

  // 10d. the full deck: 4,610 cards and 30 worlds load and a first tile can be played; a world file of another version is refused
  const fullctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const fp = await fullctx.newPage(); fp.on('pageerror', (e) => errs.push(String(e)));
  const t0 = Date.now(); await fp.goto(BASE + '?final=off&pin=off&today=2026-12-21&triage=off&seed=2&sound=off&fast=1&nosync=1&storm=off'); await fp.waitForSelector('.profiles'); await fp.click('[data-act=pick][data-id=son]'); await fp.waitForSelector('.world'); const loadMs = Date.now() - t0;
  const full = await fp.evaluate(() => ({ words: window.__cards.words.length, worlds: window.__cards.ix.worlds.length, world: document.querySelector('#world').dataset.world, open: document.querySelectorAll('.node.open').length, nodes: document.querySelectorAll('.world .node').length, wide: document.scrollingElement.scrollWidth <= innerWidth + 1 }));
  ok('full deck: 4,610 cards, 30 worlds, the first world\'s map with open tiles, fits the screen width', full.words === 4610 && full.worlds === 30 && full.world === 'p1-01' && full.open >= 2 && full.nodes >= 15 && full.wide, JSON.stringify(full) + ' load ' + loadMs + ' ms');
  ok('the full deck opens from the real world file, with no stand-in note', !/세계 파일: 시험용/.test(await fp.textContent('#src')));
  const openId = await fp.$eval('.world .node.open', (b) => b.dataset.id); await fp.click(`[data-act=node][data-id="${openId}"]`); await fp.waitForSelector(READY);
  const fullRun = await fp.evaluate(() => ({ n: window.__cards.run.queue.length, word: document.querySelector('#word').textContent }));
  ok('a tile of the full deck starts a run of its 10 new words', fullRun.n === 10 && fullRun.word.length > 0, JSON.stringify(fullRun));
  await fp.click('[data-act=yes]'); await fp.waitForFunction(() => window.__cards.run.i >= 1 || document.querySelector('.opt'), null, { timeout: 8000 });
  await fp.close();
  const bad = await fullctx.newPage(); await bad.route('**/data/worlds.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ schemaVersion: 9, continents: [] }) }));
  await bad.goto(BASE + '?final=off&pin=off&today=2026-12-21&sound=off&nosync=1&storm=off'); await bad.waitForSelector('#fatal');
  ok('a world file of an unknown version is refused with a plain message', /버전/.test(await bad.textContent('#fatal')));
  await bad.close(); await fullctx.close();
  // 10d-2. worlds.json cannot be read (404): the "열 수 없어요" screen gives the reason; no stand-in world is asked for or opened; nothing is written to storage
  const nwctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true }); const nw = await nwctx.newPage(); const nwReq = []; nw.on('request', (r) => nwReq.push(r.url()));
  await nw.route('**/data/worlds.json', (r) => r.fulfill({ status: 404, contentType: 'text/plain', body: 'nope' }));
  await nw.goto(BASE + '?final=off&pin=off&today=2026-12-21&sound=off&nosync=1&storm=off'); await nw.waitForSelector('#fatal');
  const nwState = await nw.evaluate(() => ({ title: document.querySelector('h1').textContent, keys: localStorage.length, world: !!document.querySelector('#world'), profiles: !!document.querySelector('.profiles') }));
  ok('worlds.json blocked (404): the "열 수 없어요" screen names the file, the stand-in world is not opened, nothing is written to localStorage',
    nwState.title === '열 수 없어요' && /worlds\.json/.test(await nw.textContent('#fatal')) && !nwState.world && !nwState.profiles && nwState.keys === 0 && !nwReq.some((u) => /fixture/.test(u)), JSON.stringify({ nwState, fatal: await nw.textContent('#fatal') }));
  await nw.close(); await nwctx.close();

  // 10e. updates never reset progress: an old-format record opens, a damaged one is set aside and restored from a file,
  //      a record from a newer program is left alone
  const SAVE0 = fs.readFileSync(path.join(__dirname, 'fixtures', 'saves', 'v0-prototype.json'), 'utf8');
  const uctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const u = await open(uctx, 'today=2026-12-22&triage=off&seed=4&sound=off&fast=1');
  await u.evaluate((t) => localStorage.setItem('cards.v0.p.son', t), SAVE0); await u.reload(); await u.waitForSelector('.profiles');
  await u.click('[data-act=pick][data-id=son]'); await u.waitForSelector('.world');
  ok('a record saved by the 60-word prototype opens after the update: its tiles, stars and gauge are there', /\bcleared\b/.test(await nodeStatus(u, 'A1')) && /\bcleared\b/.test(await nodeStatus(u, 'B1')) && /77/.test(await u.textContent('.maphud .chip:nth-of-type(1)')) && /20\/40/.test(await u.textContent('#batgauge')));
  await startNode(u, 'A2'); await play(u); await u.waitForSelector('.tiles');
  const up = await state(u, 'son');
  ok('after playing on, the record is in the new format and still holds the old words', up.v === 3 && Object.keys(up.words).length === 30 && Object.keys(JSON.parse(SAVE0).words).every((id) => up.words[id]) && !!up.map.legacy);
  await u.evaluate(() => localStorage.setItem('cards.v0.p.son', '{"v":1,"id":"son","words":{"W0122'));           // cut off in the middle of a write
  await u.goto(BASE + '?set=demo&final=off&pin=off&today=2026-12-22&triage=off&seed=4&sound=off&fast=1&nosync=1&storm=off'); await u.waitForSelector('.profiles'); await u.click('[data-act=pick][data-id=son]'); await u.waitForSelector('.world');
  const dmg = await u.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cards.v0.p.son.damaged.')).map((k) => localStorage.getItem(k)));
  ok('a damaged record is set aside (not overwritten) and the child is told', dmg.length === 1 && dmg[0].startsWith('{"v":1,"id":"son"') && /따로 보관/.test(await u.textContent('#banner')));
  await u.click('[data-act=hide]'); await u.click('[data-act=home]'); await u.click('[data-act=parent]'); await u.waitForSelector('#safety');
  await u.setInputFiles('input[data-restore=son]', { name: 'cards_son.json', mimeType: 'application/json', buffer: Buffer.from(SAVE0) });
  await u.waitForFunction(() => /복원했어요/.test(document.querySelector('#pmsg')?.textContent || ''));
  ok('a parent restores the record from an exported file; it is merged in', /0장 → 20장/.test(await u.textContent('#pmsg')) && Object.keys((await state(u, 'son')).words).length === 20);
  await u.setInputFiles('input[data-restore=daughter]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(SAVE0) });
  await u.waitForFunction(() => /복원하지 못했어요/.test(document.querySelector('#pmsg')?.textContent || ''));
  ok('a file of the other child is refused with a reason', /다른 아이/.test(await u.textContent('#pmsg')) && (await state(u, 'daughter')) === null);
  const future = JSON.stringify({ v: 99, id: 'son', words: { x: { st: 'done' } }, runs: [], verify: [], log: [], somethingNew: true });
  await u.evaluate((t) => localStorage.setItem('cards.v0.p.son', t), future); await u.click('[data-act=home]'); await u.click('[data-act=pick][data-id=son]'); await u.waitForSelector('.world');
  await u.click('[data-act=node][data-id=A1]'); await sleep(150);
  ok('a record from a newer program is shown read-only: a reload is asked for, no run starts, nothing is written', /오래됐어요/.test(await u.textContent('#banner')) && !(await u.$('.run')) && (await u.evaluate(() => localStorage.getItem('cards.v0.p.son'))) === future);
  await u.close(); await uctx.close();

  // 10g. a record that already holds function-word entries keeps them although the house is off the path
  const V1W = fs.readFileSync(path.join(__dirname, 'fixtures', 'saves', 'v1-worlds.json'), 'utf8'); const v1w = JSON.parse(V1W);
  const gctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const g = await open(gctx, 'today=2026-12-22&triage=off&seed=4&sound=off&fast=1');
  await g.evaluate((t) => localStorage.setItem('cards.v0.p.daughter', t), V1W); await g.reload(); await g.waitForSelector('.profiles');
  await g.click('[data-act=pick][data-id=daughter]'); await g.waitForSelector('.world');
  const sightIdsF = WORDS.filter((w) => w.track === 'sight').map((w) => w.id); const heldF = Object.keys(v1w.words).filter((id) => sightIdsF.includes(id));
  ok('the fixture really holds function-word entries and the map shows no house', heldF.length === 6 && !(await g.$('[data-id=H1]')), String(heldF.length));
  const openF = await g.$eval('.world .node.open', (b) => b.dataset.id); await startNode(g, openF); await play(g); await g.waitForSelector('.tiles');
  const afterF = (await state(g, 'daughter')).words;
  ok('after opening the map and playing one tile, every earlier word record is still there', Object.keys(v1w.words).every((id) => afterF[id]) && heldF.every((id) => afterF[id]));
  await g.close(); await gctx.close();

  // 11. record sharing: progress made on one device ("Mac mini") shows on another ("iPad"), survives a wiped browser,
  //     survives the server being unreachable, and two devices that played apart end up with both
  const read = (id) => JSON.parse(fs.readFileSync(path.join(STATE, `p.${id}.json`), 'utf8')).data;
  const idle = (p) => p.waitForFunction(() => window.__cards.sync && window.__cards.sync.pending.length === 0, null, { timeout: 8000 });
  const mac = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const ipad = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const mc = await open(mac, 'today=2026-12-10&triage=off&seed=3&sound=off&fast=1', true);
  ok('home says the record is kept on this device and the Mac server', /이 기기 \+ Mac 서버/.test(await mc.textContent('#syncline')), await mc.textContent('#syncline'));
  await mc.click('[data-act=pick][data-id=son]'); await mc.waitForSelector('.world'); await startNode(mc, 'A1'); await play(mc); await idle(mc);
  ok('state file written on the server side', fs.existsSync(path.join(STATE, 'p.son.json')) && read('son').runs.length === 1 && Object.keys(read('son').words).length === 10);
  const ip = await open(ipad, 'today=2026-12-11&triage=off&seed=4&sound=off&fast=1', true);
  const ipadSon = await state(ip, 'son');
  ok('a second device starts with the first one\'s progress', ipadSon && Object.keys(ipadSon.words).length === 10 && ipadSon.map.worlds['d1-01'].cleared.A1 === '2026-12-10');
  await ip.click('[data-act=pick][data-id=son]'); await ip.waitForSelector('.world');
  ok('its map shows the cleared tile and the next one open', /\bcleared\b/.test(await nodeStatus(ip, 'A1')) && /\bopen\b/.test(await nodeStatus(ip, 'A2')));
  ok('the other child\'s document was not created', !fs.existsSync(path.join(STATE, 'p.daughter.json')));
  await mc.evaluate(() => localStorage.clear());                                  // the browser threw its storage away
  await mc.goto(BASE + '?set=demo&final=off&pin=off&today=2026-12-12&triage=off&seed=5&sound=off&fast=1&storm=off'); await mc.waitForSelector('.profiles');
  ok('a wiped browser gets everything back from the server', Object.keys((await state(mc, 'son')).words).length === 10);

  // server unreachable: the run still saves on the device, says so, and uploads later
  await mc.route('**/api/**', (r) => r.abort());
  await mc.click('[data-act=pick][data-id=son]'); await mc.waitForSelector('.world'); await startNode(mc, 'B1'); await play(mc);
  ok('a run completes and is kept on the device while the server is unreachable', (await state(mc, 'son')).runs.length === 2 && await mc.evaluate(() => window.__cards.sync.pending.includes('p.son')));
  ok('the server has not seen it yet', read('son').runs.length === 1);
  // meanwhile the other device plays another tile and uploads first
  await ip.click('[data-act=today]').catch(() => {}); await startNode(ip, 'C1'); await play(ip); await idle(ip);
  ok('the other device\'s run reached the server', read('son').runs.length === 2 && read('son').runs.some((r) => r.tag === 'C1'));
  await mc.unroute('**/api/**'); await mc.evaluate(() => window.__cards.sync.flush()); await idle(mc);
  const merged = read('son'); const macSt = await state(mc, 'son');
  ok('after reconnecting, both devices\' tiles and runs are on the server', ['A1', 'B1', 'C1'].every((t) => merged.map.worlds['d1-01'].cleared[t]) && merged.runs.map((r) => r.tag).sort().join() === 'A1,B1,C1');
  ok('the device that reconnected holds the merged record too', JSON.stringify(Object.keys(macSt.map.worlds['d1-01'].cleared).sort()) === JSON.stringify(['A1', 'B1', 'C1']) && macSt.runs.length === 3);
  ok('merging touched no word schedule it should not: every word is on the server exactly once', Object.keys(merged.words).length === 30);
  await mc.click('[data-act=today]').catch(() => {}); await mc.click('[data-act=home]'); await mc.click('[data-act=parent]');
  await mc.waitForFunction(() => /연결됨/.test(document.querySelector('#sf-server')?.textContent || '') && document.querySelectorAll('#snap-son option').length >= 2, null, { timeout: 8000 });
  ok('the parent screen shows where the record is kept: device, server, dated copies, and that the off-site backup is not set up', /저장 중/.test(await mc.textContent('#safety')) && /1일치/.test(await mc.textContent('#sf-daily')) && /설정 안 됨/.test(await mc.textContent('#sf-off')) && await mc.$eval('#sf-off', (e) => e.classList.contains('bad')));
  const dayOpt = await mc.$eval('#snap-son option:nth-child(2)', (o) => o.value); await mc.evaluate(() => localStorage.removeItem('cards.v0.p.son'));
  await mc.selectOption('#snap-son', dayOpt); await mc.click('[data-act=snap][data-id=son]'); await mc.waitForFunction(() => /복원했어요/.test(document.querySelector('#pmsg')?.textContent || ''));
  ok('a dated copy on the server restores a record that was lost on the device', /0장 → 30장/.test(await mc.textContent('#pmsg')) && Object.keys((await state(mc, 'son')).words).length === 30, await mc.textContent('#pmsg'));
  ok('the state folder holds the dated copies and the previous versions', fs.readdirSync(path.join(STATE, 'daily')).filter((f) => f.startsWith('p.son.')).length === 1 && fs.readdirSync(path.join(STATE, 'backup')).length >= 1);
  await mc.close(); await ip.close(); await mac.close(); await ipad.close();
  // a plain static host (no state API): the home screen says device-only
  const sctx = await browser.newContext({ viewport: { width: 1024, height: 700 } });
  await sctx.route('**/api/**', (r) => r.fulfill({ status: 404, body: 'nope' }));
  const s1 = await open(sctx, 'triage=tile&today=2026-12-14&sound=off', true);
  ok('without a state API the home screen says device-only', /이 기기만/.test(await s1.textContent('#syncline')), await s1.textContent('#syncline'));
  await s1.close(); await sctx.close();

  // 12. tile triage (on by default): the tile's new words as a list, the unknown ones tapped and taught, a spot check or two
  //     of the rest, and 30 days later a sample check of each bunch mixed into another run
  const tctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const t = await open(tctx, 'triage=tile&today=2026-11-12&seed=31&sound=off&fast=1'); await t.click('[data-act=pick][data-id=son]'); await t.waitForSelector('.world');
  const curT = (p) => p.evaluate(() => { const r = window.__cards.run; const it = r && r.current; return it ? { id: it.id, form: it.form, role: it.role, taught: !!it.taught, verifying: !!it.verifying, ans: it.options ? it.options.findIndex((o) => o.id === it.id) : -1 } : null; });
  async function playTri(p, knows = () => true) {                                   // a taught card has only "뜻 보기"; every check is answered by knows(id)
    const seen = [];
    for (let k = 0; k < 400; k++) {
      await p.waitForSelector(READY, { timeout: 8000 }); if (await p.$('.tiles')) break;
      const it = await curT(p); if (!it) continue; if (!it.verifying) seen.push(it);
      if (it.form === 'check' || it.verifying) await answer(p, `.opt[data-i="${it.role === 'relearn' || knows(it.id) ? it.ans : (it.ans + 1) % 3}"]`);
      else await answer(p, it.taught ? '.act.see' : '.act.yes');
    }
    return seen;
  }
  const fits = (p) => p.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.querySelector('#tgo').getBoundingClientRect().bottom <= innerHeight && [...document.querySelectorAll('.tw')].every((b) => b.getBoundingClientRect().bottom <= innerHeight));
  await t.click('[data-act=node][data-id=A1]'); await t.waitForSelector('.twords');
  const listIds = await t.$$eval('.tw', (bs) => bs.map((b) => b.dataset.id)); const appText = await t.textContent('#app');
  const glossShown = TILE('A1').map((id) => WORDS.find((w) => w.id === id)).filter((w) => appText.includes(w.ko)).map((w) => w.ko);
  ok('triage: pressing a tile shows its 10 new words as spellings, with no meaning or picture and no run started', listIds.length === 10 && listIds.slice().sort().join() === TILE('A1').slice().sort().join() && glossShown.length === 0 && !(await t.$('#app img.px, #app .emoji, .run')) && /모르는 단어를 눌러요/.test(await t.textContent('h1')), glossShown.join());
  const land = await fits(t); await t.setViewportSize({ width: 768, height: 950 }); const port = await fits(t); await t.setViewportSize({ width: 1180, height: 820 });
  ok('triage: the 10 words and the button fit without scrolling in landscape (1180x820) and portrait (768x950)', land && port, `landscape ${land} portrait ${port}`);
  const goText = () => t.textContent('#tgo'); const g0 = await goText();
  for (const id of listIds.slice(0, 3)) await t.click(`.tw[data-id="${id}"]`); const g3 = await goText();
  await t.click(`.tw[data-id="${listIds[0]}"]`); const g2 = await goText(); const pressed = await t.$eval(`.tw[data-id="${listIds[0]}"]`, (b) => b.getAttribute('aria-pressed'));
  for (const id of listIds.slice(1, 3)) await t.click(`.tw[data-id="${id}"]`); const gNone = await goText();
  ok('triage: tapping marks and unmarks a word; the button reads "N개 배우러 가기" or "다 알아요"; no sound banner', g0 === '다 알아요' && g3 === '3개 배우러 가기' && g2 === '2개 배우러 가기' && pressed === 'false' && gNone === '다 알아요' && await t.$eval('#banner', (b) => b.hidden), [g0, g3, g2, pressed, gNone].join('|'));
  const marked = listIds.slice(0, 3); for (const id of marked) await t.click(`.tw[data-id="${id}"]`);
  await t.click('#tgo'); await t.waitForSelector(READY);
  const firstTaughtBtn = async () => { const q = await t.evaluate(() => window.__cards.run.queue.map((x) => x.role)); return q; };
  const q0 = await firstTaughtBtn(); const seenT = [];
  for (let k = 0; k < 400; k++) {                                                    // play, and look at the buttons of the first taught card
    await t.waitForSelector(READY, { timeout: 8000 }); if (await t.$('.tiles')) break; const it = await curT(t); if (!it) continue; if (!it.verifying) seenT.push(it);
    if (it.taught && !seenT.btns) seenT.btns = await t.$$eval('#actions button', (bs) => bs.map((b) => b.textContent));
    if (it.form === 'check' || it.verifying) await answer(t, `.opt[data-i="${it.ans}"]`); else await answer(t, it.taught ? '.act.see' : '.act.yes');
  }
  const taughtIds = seenT.filter((x) => x.role === 'new').map((x) => x.id);
  ok('triage: the spot checks of passed words come first; only the marked words are taught, with one button "뜻 보기"', q0[0] === 'spot' && q0[1] === 'spot' && seenT[0].role === 'spot' && seenT[1].role === 'spot' && !marked.includes(seenT[0].id) && !marked.includes(seenT[1].id)
    && taughtIds.length === 3 && taughtIds.slice().sort().join() === marked.slice().sort().join() && seenT.filter((x) => x.role === 'new').every((x) => x.taught && x.form === 'judge') && JSON.stringify(seenT.btns) === '["뜻 보기"]', q0.join() + ' ' + JSON.stringify(seenT.btns));
  let tson = await state(t, 'son'); const passedA1 = listIds.slice(3);
  ok('triage: the tile is cleared; passed words are silver with no date in bunch A1 (due in 30 days); marked words are on the 1-day review', /칸 클리어/.test(await t.textContent('h1'))
    && passedA1.every((id) => tson.words[id].st === 'likely' && tson.words[id].due === null && tson.words[id].bunch === 'A1') && marked.every((id) => tson.words[id].st === 'review' && tson.words[id].due === '2026-11-13')
    && JSON.stringify(tson.bunches) === '{"A1":{"due":"2026-12-12","done":null}}' && tson.v === 3 && tson.map.bat.fill === 3, JSON.stringify(tson.bunches) + ' fill ' + tson.map.bat.fill);
  await toMap(t); await t.click('[data-act=node][data-id=B1]'); await t.waitForSelector('.twords'); await t.click('#tgo'); await t.waitForSelector(READY);
  const qB = await t.evaluate(() => window.__cards.run.queue.map((x) => x.role)); const seenB = await playTri(t); tson = await state(t, 'son');
  ok('triage: a tile where every word is known asks only the three spot checks (the hardest words) and is cleared', qB.join() === 'spot,spot,spot' && seenB.length === 3 && /칸 클리어/.test(await t.textContent('h1')) && TILE('B1').every((id) => tson.words[id].st === 'likely' && tson.words[id].bunch === 'B1'), qB.join());
  await t.close();
  const t30 = await open(tctx, 'triage=tile&today=2026-12-12&seed=32&sound=off&fast=1'); await t30.click('[data-act=pick][data-id=son]'); await t30.waitForSelector('.world');
  await t30.click('[data-act=node][data-id=C1]'); await t30.waitForSelector('.twords'); await t30.click('#tgo'); await t30.waitForSelector(READY);
  const q30 = await t30.evaluate(() => window.__cards.run.queue.map((x) => x.role + ':' + (x.bunch || ''))); const seen30 = await playTri(t30); const s30 = await state(t30, 'son');
  const audits = q30.filter((x) => x.startsWith('audit:'));
  ok('bunch check: 30 days later another tile run mixes in 3 sample cards from each due bunch (A1, B1), after its spot checks', audits.length === 6 && audits.filter((x) => x === 'audit:A1').length === 3 && audits.filter((x) => x === 'audit:B1').length === 3 && q30.slice(0, 2).every((x) => x.startsWith('spot:')) && seen30.filter((x) => x.role === 'audit').length === 6, q30.join());
  ok('bunch check: all samples right -> every passed word of both bunches is gold and the bunches are closed "ok"', passedA1.concat(TILE('B1')).every((id) => s30.words[id].st === 'done' && s30.words[id].due === null) && s30.bunches.A1.result === 'ok' && s30.bunches.B1.result === 'ok' && s30.bunches.A1.done === '2026-12-12' && s30.bunches.C1.done === null, JSON.stringify(s30.bunches));
  await t30.click('[data-act=today]'); await t30.waitForSelector('.world'); await t30.click('[data-act=home]'); await t30.click('[data-act=parent]'); const ptext = await t30.textContent('.parent');
  ok('parent view shows the spot-check accuracy of passed words and the bunch checks passed / finished', ((m) => !!m && Number(m[1]) >= 6)(/넘긴 단어 확인 정답률 100% \((\d+)\/\1\)/.exec(ptext)) && /묶음 확인 2\/2/.test(ptext), (/넘긴 단어 확인 정답률[^,]*/.exec(ptext) || [''])[0] + ' ' + (/묶음 확인 \d+\/\d+/.exec(ptext) || [''])[0]);
  await t30.close(); await tctx.close();

  // 13. fixes from the cross review C-005 (card T-011)
  // F1: two tabs of one browser. A record a newer program wrote in tab B stops tab A; a record of the same program is merged.
  const f1ctx = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const ta = await open(f1ctx, 'today=2026-11-12&triage=off&seed=41&sound=off&fast=1'); await ta.click('[data-act=pick][data-id=son]'); await ta.waitForSelector('.world');
  const tb = await open(f1ctx, 'today=2026-11-12&triage=off&seed=41&sound=off&fast=1');
  const futureT = await tb.evaluate(() => { const k = 'cards.v0.p.son'; const s = JSON.parse(localStorage.getItem(k)); s.v = s.v + 1; s.futureOnly = true; s.words.futureWord = { st: 'done' }; const t = JSON.stringify(s); localStorage.setItem(k, t); return t; });
  await ta.click('[data-act=node][data-id=A1]'); await sleep(150);
  ok('F1: after tab B saved a record of a newer program, tab A starts no run, asks for a reload and writes nothing', !(await ta.$('.run')) && /오래됐어요/.test(await ta.textContent('#banner')) && (await ta.evaluate(() => localStorage.getItem('cards.v0.p.son'))) === futureT && await ta.evaluate(() => window.__cards.readonly));
  await ta.evaluate(() => document.querySelector('[data-act=home]').click()); await ta.click('[data-act=pick][data-id=son]'); await ta.waitForSelector('.world');   // the reload banner lies over the back button
  ok('F1: tab A still writes nothing after going back to the map', (await ta.evaluate(() => localStorage.getItem('cards.v0.p.son'))) === futureT);
  await ta.close(); await tb.close(); await f1ctx.close();
  const f1b = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const tc = await open(f1b, 'today=2026-11-12&triage=off&seed=42&sound=off&fast=1'); await tc.click('[data-act=pick][data-id=son]'); await tc.waitForSelector('.world');
  const td = await open(f1b, 'today=2026-11-12&triage=off&seed=42&sound=off&fast=1'); const otherW = TILE('U1');
  await td.evaluate((ids) => { const k = 'cards.v0.p.son'; const s = JSON.parse(localStorage.getItem(k)); for (const id of ids) s.words[id] = { st: 'likely', lstep: 0, due: '2026-11-19', firstDay: '2026-11-12', lastDay: '2026-11-12', lapses: 0 }; localStorage.setItem(k, JSON.stringify(s)); }, otherW);
  await startNode(tc, 'A1'); await play(tc); await tc.waitForSelector('.tiles');
  const both = await state(tc, 'son');
  ok('F1: tab B saved more words of the same format, then tab A played and saved: both tabs\' words are kept', otherW.every((id) => both.words[id] && both.words[id].st === 'likely') && TILE('A1').every((id) => both.words[id]) && both.v === 3, Object.keys(both.words).length + ' words');
  await tc.close(); await td.close(); await f1b.close();

  // F6: every world and castle done, 3 words still to learn: a review button on the map starts a run of those 3
  const f6 = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const r6 = await open(f6, 'today=2026-11-16&triage=off&seed=43&sound=off&fast=1');
  const learn6 = await r6.evaluate(() => { const G = window.__cards; const s = { v: 2, id: 'son', words: {}, verify: [], runs: [], log: [], bunches: {}, map: { stars: 0, items: { shield: 0, flame: 0 }, bag: null, monsterDay: null, bonusDay: null, best: 0, keys: G.ix.worlds.length, worlds: {}, conts: {}, at: null, bat: { fill: 0, cap: 40, met: [], last: null } } };
    for (const w of G.words) s.words[w.id] = { st: 'done', due: null, firstDay: '2026-11-01', lastDay: '2026-11-01', lapses: 0 };
    for (const w of G.ix.worlds) s.map.worlds[w.id] = { castle: '2026-11-10', cleared: {}, stamps: {}, seen: '2026-11-01' }; for (const c of G.ix.continents) s.map.conts[c.id] = { castle: '2026-11-10' };
    const ids = G.words.filter((w) => w.ko).slice(0, 3).map((w) => w.id); for (const id of ids) s.words[id] = { st: 'learn', due: '2026-11-15', firstDay: '2026-11-01', lastDay: '2026-11-14', lapses: 0 };
    s.map.at = G.ix.worlds.at(-1).id; localStorage.setItem('cards.v0.p.son', JSON.stringify(s)); return ids; });
  await r6.click('[data-act=pick][data-id=son]'); await r6.waitForSelector('.world');
  ok('F6: all done but 3 words to learn: no monster, a "복습 3장" button', !(await r6.$('[data-id=monster]')) && /복습 3장/.test((await r6.textContent('[data-id=review]').catch(() => '')) || ''));
  await startNode(r6, 'review'); const q6 = await r6.evaluate(() => window.__cards.run.queue.map((q) => q.role + ':' + q.id));
  ok('C024: review destination matches its HP monster', await r6.evaluate(()=>
    document.querySelector('.delivery-road[data-kind="review"] .road-goal use')?.getAttribute('href')===document.querySelector('#boss use').getAttribute('href')));
  ok('F6: the review run starts with those 3 words as re-tries', q6.length === 3 && learn6.every((id) => q6.includes('retry:' + id)), q6.join());
  await play(r6, () => true); await r6.waitForSelector('.tiles'); const s6 = await state(r6, 'son');
  ok('F6: after the run the words are on the 1-day review and the button is gone', learn6.every((id) => s6.words[id].st === 'review') && /\+\d+/.test(await r6.textContent('.gain')) && await (async () => { await toMap(r6); return !(await r6.$('[data-id=review]')); })());
  await r6.close(); await f6.close();

  // F7: leaving a tile with only the last re-check to go keeps it open and the next tile locked; finishing a run of it later clears it
  const f7 = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const q7 = 'today=2026-11-12&triage=off&seed=44&sound=off&fast=1'; let p7 = await open(f7, q7); await p7.click('[data-act=pick][data-id=son]'); await p7.waitForSelector('.world');
  await startNode(p7, 'A1'); const miss7 = await p7.evaluate(() => { window.__cards.run.rng = () => 0.9; return window.__cards.run.queue[9].id; });   // 0.9: no "know" is checked
  for (let k = 0; k < 30; k++) { await p7.waitForSelector(READY); const it = await cur(p7); if (it.role !== 'new') break; await answer(p7, it.id === miss7 ? '.act.no' : '.act.yes'); }
  const left7 = await p7.evaluate(() => ({ left: window.__cards.run.left, role: window.__cards.run.current.role }));
  await p7.click('[data-act=quit]'); await p7.waitForSelector('.tiles'); const end7 = await p7.textContent('h1'); await toMap(p7);
  const s7 = await state(p7, 'son');
  ok('F7: left with only the last re-check to go: not cleared, the tile stays open and the next tile is locked', left7.left === 1 && left7.role === 'relearn' && !/칸 클리어/.test(end7) && Object.keys(s7.words).length === 10 && s7.map.worlds['d1-01'].open.A1 === '2026-11-12'
    && /\bopen\b/.test(await nodeStatus(p7, 'A1')) && /\blocked\b/.test(await nodeStatus(p7, 'A2')) && /0\/6칸/.test(await p7.textContent('#wtitle')), JSON.stringify(left7) + ' ' + end7);
  await p7.close(); p7 = await open(f7, q7); await p7.click('[data-act=pick][data-id=son]'); await p7.waitForSelector('.world');
  ok('F7: the same after a reload', /\bopen\b/.test(await nodeStatus(p7, 'A1')) && /\blocked\b/.test(await nodeStatus(p7, 'A2')));
  await startNode(p7, 'A1');
  ok('F7: going back in finishes the tile (nothing left to show today): cleared, the next tile opens', /칸 클리어/.test(await p7.textContent('h1')) && await (async () => { await toMap(p7); return /\bcleared\b/.test(await nodeStatus(p7, 'A1')) && /\bopen\b/.test(await nodeStatus(p7, 'A2')); })() && !(await state(p7, 'son')).map.worlds['d1-01'].open.A1);
  await p7.close(); await f7.close();

  // F10: a bat test that leaves enough put-off reviews for another bat does not say the gauge goes back to 0
  const f10 = await browser.newContext({ viewport: { width: 1024, height: 700 }, hasTouch: true });
  const b10 = await open(f10, 'today=2026-11-20&triage=off&seed=45&sound=off&fast=1');
  await b10.evaluate(() => { const s = { v: 2, id: 'daughter', words: {}, verify: [], runs: [], log: [], bunches: {} }; for (const w of window.__cards.words.filter((x) => x.ko)) s.words[w.id] = { st: 'review', step: 1, due: '2026-11-01', firstDay: '2026-10-20', lastDay: '2026-10-25', lapses: 0 };
    localStorage.setItem('cards.v0.p.daughter', JSON.stringify(s)); });
  await b10.click('[data-act=pick][data-id=daughter]'); await b10.waitForSelector('.world');
  ok('F10: 80 put-off reviews bring the bat', !!(await b10.$('[data-id=bat]')));
  await startNode(b10, 'bat'); await play(b10, () => true); await b10.waitForSelector('.tiles'); const page10 = await b10.textContent('.page');
  const title10 = await b10.textContent('h1');
  const notAgain = await (async () => { await toMap(b10); return !(await b10.$('.dockbtn[data-id=bat]')); })();
  // the debt is still there, but the overdue bat comes once a day (RULES.batDebtDaily, unit G6d): it is back tomorrow
  const backAfterOne = await b10.evaluate(async () => { const { batState } = await import('./js/map.js'); const b = batState(window.__cards.st, '2026-11-20'), t = batState(window.__cards.st, '2026-11-21'); return b.tomorrow && !b.byDebt && !b.full && !t.tomorrow && t.byDebt === (t.overdue >= t.limit); });
  ok('F10: the bat test is done and put-off reviews remain: it says the bat is done for today and comes back tomorrow, never twice in a row (user 2026-11-29), and it does', /박쥐를 쫓아냈어요/.test(title10) && !/0으로 돌아가요/.test(page10) && /오늘 박쥐는 여기까지, 내일 다시 와요/.test(page10) && /25\/25장/.test(page10) && notAgain && backAfterOne, JSON.stringify({ notAgain, backAfterOne, page: page10.slice(0, 160) }));
  await b10.close(); await f10.close();

  // 14. 회오리 (card T-008): the delivery rider and the whirlwind on the map, and the storm run of word forms. Every section
  //     above runs with storm=off (open() adds it); only here are whirlwinds on, with ?storm=now (no chance draw) and fixed seeds.
  const W14 = WORLDS.find((w) => w.id === 'd1-01');
  const dist14 = (from) => { const d = { [from]: 0 }; const q = [from]; while (q.length) { const v = q.shift(); for (const e of W14.map.edges) for (const [a, b] of [[e.from, e.to], [e.to, e.from]]) if (a === v && !(b in d)) { d[b] = d[v] + 1; q.push(b); } } return d; };
  const FORMS14 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'cards', 'data', 'forms.json'), 'utf8')).forms.filter((f) => !f.clash.length && WORDS.some((w) => w.id === f.base));
  const inW14 = new Set(W14.map.nodes.flatMap((n) => n.words || [])); const BASES14 = [...new Set(FORMS14.map((f) => f.base))].filter((b) => inW14.has(b));   // base words of the demo forms on this map
  const met14 = (o) => ({ st: 'review', step: 2, due: '2027-01-30', firstDay: '2026-11-01', lastDay: '2026-11-10', lapses: 0, ...o });
  const map14 = (extra) => ({ stars: 0, items: { shield: 0, flame: 0 }, bag: null, monsterDay: null, bonusDay: null, best: 0, keys: 0, worlds: {}, conts: {}, at: 'd1-01', bat: { fill: 0, cap: 40, met: [], last: null }, ...extra });
  const seed14 = (p, pid, ids, map) => p.evaluate(([pid, ids, map, rec]) => { const s = { v: 2, id: pid, words: {}, verify: [], runs: [], log: [], bunches: {} }; for (const id of ids) s.words[id] = rec; if (map) s.map = map; localStorage.setItem('cards.v0.p.' + pid, JSON.stringify(s)); }, [pid, ids, map, met14()]);
  const look14 = (p) => p.evaluate(() => ({ storm: document.querySelector('#storm')?.dataset.node || null, held: !!document.querySelector('#storm.held'), rider: document.querySelector('#rider')?.dataset.node || null,
    pic: !!document.querySelector('#storm use[href="#fx-storm-a"]') && !!document.getElementById('fx-storm-a'), msg: document.querySelector('#msg')?.textContent || '', saved: (JSON.parse(localStorage.getItem('cards.v0.p.' + window.__cards.pid)).map || {}).storm || null }));
  const stCur = (p) => p.evaluate(() => { const r = window.__cards.srun; const c = r && r.current; return c ? { id: c.id, form: c.form, baseForm: c.baseForm, ko: c.ko, ans: c.options.indexOf(c.baseForm), again: r.queue[r.i].again, tag: document.querySelector('#tag')?.textContent || '' } : null; });
  const keep14 = (s) => JSON.stringify([s.words, s.bunches || {}, s.map.bat]);
  const Q14 = 'today=2026-11-20&triage=off&seed=53&sound=off&fast=1&storm=now'; // Demo four farthest candidates: seed53 picks B1 so two actual moves are observed.
  const zctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  let z = await open(zctx, Q14); await seed14(z, 'son', [...new Set([...BASES14,...TILE('B1'),...TILE('C1')])], null); // ready both gate stamps without touching the rider or storm rule
  await z.click('[data-act=pick][data-id=son]'); await z.waitForSelector('.world'); const z0 = await look14(z);
  await startNode(z, 'A1'); await play(z); await toMap(z); const z1 = await look14(z); const dA1 = dist14('A1');
  const far = Math.max(...W14.map.nodes.filter((n) => n.kind === 'tile').map((n) => dA1[n.id]));
  ok('회오리 1: five or more base words with forms met, a run finished: the whirlwind appears on the farthest tile and the rider stands on the tile just cleared', BASES14.length >= 5 && !z0.storm && z0.rider === 'start'
    && z1.rider === 'A1' && !!z1.storm && dA1[z1.storm] === far && z1.saved && z1.saved.node === z1.storm && z1.pic && /회오리가 나타났어요/.test(z1.msg), JSON.stringify({ bases: BASES14.length, z0, z1 }));
  await startNode(z, 'A2'); await play(z); await toMap(z); const z2 = await look14(z); const dA2 = dist14('A2');
  await z.click('[data-act=node][data-id=castle]'); await z.waitForSelector(READY);              // a castle run does not move the rider: answered wrong on purpose so the castle stays open
  for (let k = 0; k < 40; k++) { await z.waitForSelector(READY, { timeout: 8000 }); if (await z.$('.tiles')) break; const it = await cur(z); if (!it) continue; await answer(z, `.opt[data-i="${(it.ans + 1) % 3}"]`); }
  const castleEnd = await z.textContent('h1'); await z.click('[data-act=today]');
  const sawCaught = await z.waitForSelector('#caught', { timeout: 4000 }).then(async () => /회오리에 휩쓸렸어요/.test(await z.textContent('#caught')), () => false);
  const runStarted = await z.waitForSelector('.storm-run .opt:not([disabled])', { timeout: 8000 }).then(() => true, () => false); const zs = await state(z, 'son');
  ok('회오리 2: each finished run moves it one step toward the rider; when it reaches the rider, "휩쓸렸어요" shows and the storm run starts', z2.rider === 'A2' && dA2[z2.storm] === dA2[z1.storm] - 1 && /다가와요/.test(z2.msg)
    && /성 시험 결과/.test(castleEnd) && sawCaught && runStarted && zs.map.storm && zs.map.storm.node === 'A2', JSON.stringify({ z2, from: z1.storm, castleEnd, sawCaught, runStarted, storm: zs.map.storm }));
  await z.reload(); await z.waitForSelector('.profiles'); await z.click('[data-act=pick][data-id=son]'); await z.waitForSelector('.world'); const z3 = await look14(z);
  await z.click('[data-act=node][data-id=B2]'); const toStorm = await z.waitForSelector('.storm-run .opt:not([disabled])', { timeout: 8000 }).then(() => true, () => false);
  ok('회오리 3: after a reload the rider is still caught; pressing a tile opens the storm run, not the tile', z3.storm === 'A2' && z3.rider === 'A2' && z3.held && /잡혔어요/.test(z3.msg) && toStorm && !(await z.evaluate(() => window.__cards.run)), JSON.stringify(z3));
  const before14 = await state(z, 'son'); const order14 = []; let missed14 = null; let line14 = '';
  for (let k = 0; k < 20; k++) {
    await z.waitForSelector('.storm-run .opt:not([disabled]), .tiles', { timeout: 8000 }); if (await z.$('.tiles')) break; const c = await stCur(z); order14.push(c);
    const wrong = missed14 === null; if (wrong) missed14 = c.id;
    await z.click(`.opt[data-i="${wrong ? (c.ans + 1) % 3 : c.ans}"]`); await z.waitForSelector('#goon');
    if (wrong) line14 = (await z.textContent('#stline')).replace(/\s+/g, ' ').trim(); await z.click('#goon');
  }
  await z.waitForSelector('.tiles'); const after14 = await state(z, 'son'); const m14 = order14.find((c) => c.id === missed14) || {};
  ok('회오리 4: a card answered wrong shows "form → base 뜻" and comes back once at the end; word records, bunches and the bat gauge are the same before and after', order14.length === 6 && order14.filter((c) => c.id === missed14).length === 2 && order14[5].id === missed14 && order14[5].again && /한 번 더/.test(order14[5].tag)
    && order14.slice(0, 5).every((c) => !c.again) && line14 === `${m14.form} → ${m14.baseForm} ${m14.ko}` && !!m14.ko && keep14(before14) === keep14(after14) && after14.forms[missed14].ok === 0, JSON.stringify({ n: order14.length, line14, missed14 }));
  const endTitle = await z.textContent('h1'); const starTxt = await z.textContent('#stormstars').catch(() => ''); const gained = after14.map.stars - before14.map.stars; await toMap(z); const z5 = await look14(z);
  await z.click('[data-act=node][data-id=B2]'); const tileRun = await z.waitForSelector(READY, { timeout: 8000 }).then(async () => !!(await z.evaluate(() => window.__cards.run)) && !(await z.$('.storm-run')), () => false);
  ok('회오리 5: finished: "빠져나왔어요", 4 stars for 4 first answers right, the whirlwind is gone and a tile starts its own run again', /회오리에서 빠져나왔어요/.test(endTitle) && gained === 4 && /\+4/.test(starTxt) && !z5.storm && !after14.map.storm && tileRun
    && after14.runs.at(-1).kind === 'storm' && after14.runs.at(-1).fresh === 0, JSON.stringify({ endTitle, gained, z5 }));
  await z.click('[data-act=quit]'); await z.waitForSelector('.tiles'); await toMap(z); await z.click('[data-act=home]'); await z.click('[data-act=parent]'); const pf = await z.textContent('[data-forms=son]').catch(() => '');
  ok('회오리 부모 화면: one line of word-form progress (finished forms / forms that can be asked)', pf === '변신 단어: 끝난 형태 0 / 낼 수 있는 형태 8', pf);
  await z.close(); await zctx.close();
  // 6: the forms file cannot be read: the game opens as before, no whirlwind, a saved one blocks nothing
  const nfx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true }); await nfx.route('**/data/forms.json', (r) => r.abort());
  const n14 = await open(nfx, Q14); await seed14(n14, 'son', BASES14, map14({ storm: { wid: 'd1-01', node: 'start', day: '2026-11-20' } }));
  await n14.click('[data-act=pick][data-id=son]'); await n14.waitForSelector('.world'); const n6 = await look14(n14); const on6 = await n14.evaluate(() => [window.__cards.fx]);
  await startNode(n14, 'A1'); const run6 = await n14.evaluate(() => !!window.__cards.run); await play(n14); await toMap(n14); const n6b = await look14(n14);
  ok('회오리 6: forms.json blocked: the map opens, no whirlwind is drawn or made, a tile under a saved whirlwind starts as usual', !n6.storm && !n6b.storm && on6[0] === null && run6 && !(await n14.$('#fatal')) && !(await state(n14, 'son')).map.storm, JSON.stringify({ n6, n6b }));
  await n14.close(); await nfx.close();
  // 7: a full bat gauge: the whirlwind waits and the bat test comes first
  const bctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const b14 = await open(bctx, Q14); await seed14(b14, 'daughter', BASES14, map14({ bat: { fill: 40, cap: 40, met: BASES14, last: null }, storm: { wid: 'd1-01', node: 'C2', day: '2026-11-20' } }));
  await b14.click('[data-act=pick][data-id=daughter]'); await b14.waitForSelector('.world'); const b7 = await look14(b14); const batDock = !!(await b14.$('[data-id=bat]'));
  await b14.click('#storm'); await sleep(100); const msg7 = await b14.textContent('#msg'); const noStorm7 = !(await b14.$('.storm-run'));
  await startNode(b14, 'bat'); const batRun = await b14.evaluate(() => window.__cards.node.kind); await play(b14); await b14.waitForSelector('.tiles'); await toMap(b14); const b7b = await look14(b14);
  ok('회오리 7: bat gauge full: the bat test opens first (pressing the whirlwind says so), and after the bat test the whirlwind has not moved', b7.storm === 'C2' && batDock && /박쥐/.test(msg7) && noStorm7 && batRun === 'bat' && b7b.storm === 'C2' && b7b.saved && b7b.saved.node === 'C2', JSON.stringify({ b7, msg7, b7b }));
  await b14.close(); await bctx.close();


  // C-011 presentation: HP and outfits never alter the learning rules or child JSON.
  const feedbackctx = await browser.newContext({viewport:{width:1180,height:820},hasTouch:true});
  const fb = await open(feedbackctx,'today=2026-11-12&triage=off&seed=9&sound=off&fast=1');
  await fb.click('[data-act=pick][data-id=son]'); await fb.waitForSelector('.world');
  await fb.evaluate(()=>{const g=window.__cards;g.st.map.stars=11;localStorage.setItem('cards.v0.p.son',JSON.stringify(g.st));});
  await startNode(fb,'A1'); await fb.screenshot({path:'/tmp/c011-screens/monster.png',animations:'disabled'});
  const roadStart = await fb.locator('.delivery-road').evaluate(el=>({
    left:el.querySelector('.road-rider').style.left, goal:el.querySelector('.road-goal use').getAttribute('href'),
    flags:el.querySelectorAll('.road-flag use[href="#flag-a"]').length, ground:!!el.querySelector('use[href="#t-grass"]') && !!el.querySelector('use[href="#t-path"]'),
    body:el.querySelector('.road-rider use[data-layer="body"]').getAttribute('href')
  }));
  ok('C024: a village starts at its open stone with two flags, world ground and the walking courier',
    roadStart.left==='0%' && roadStart.goal==='#stone-open' && roadStart.flags===2 && roadStart.ground && roadStart.body==='#courier-teal-walk1');
  await fb.evaluate(()=>{
    const target=document.querySelector('.road-rider'), left=document.querySelector('#left');
    const steps=window.roadSteps=[];
    new MutationObserver(()=>{
      const run=window.__cards.run;
      if (run) steps.push({pos:parseFloat(target.style.left), answered:run.stats.cards, role:run.current?.role});
    }).observe(left,{childList:true});
  });
  const fixedMonster = await fb.evaluate(()=>({id:window.__cards.displayBoss.id,n:window.__cards.displayBoss.N,hp:window.__cards.displayBoss.hp,svg:document.querySelector('#boss use').getAttribute('href')}));
  const missHP = await fb.evaluate(()=>{const g=window.__cards;document.querySelector('[data-act=no]').click();return {hp:g.displayBoss.hp,down:document.querySelector('#boss').classList.contains('down'),hit:document.querySelector('#boss').classList.contains('hit')};});
  ok('C024: answering moves the courier by the share of the run done (road.js), even when the miss adds retries', await fb.evaluate(()=>{
    const {run,displayBoss}=window.__cards; const pos=parseFloat(document.querySelector('.road-rider').style.left);
    return run.queue.length>displayBoss.N && pos>0 && pos<=100/displayBoss.N+1e-6;   // a step, no longer than one card of the starting count
  }));
  ok('C011: one labelled original monster starts at initial cards; unknown keeps HP and has no hit/down',fixedMonster.n===10 && fixedMonster.hp===10 && fixedMonster.svg==='#'+fixedMonster.id && missHP.hp===10 && !missHP.down && !missHP.hit && /몬스터 체력/.test(await fb.textContent('.monster-panel')));
  await nextCard(fb).click();
  await fb.waitForFunction(()=>window.__cards.run.i>=1); await fb.waitForSelector(READY);
  const hpAnswer = await fb.evaluate(()=>{const g=window.__cards;g.run.rng=()=>.99;g.run.boss.hp=1;g.run.items.flame=true;document.querySelector('[data-act=yes]').click();return {hp:g.displayBoss.hp,id:g.displayBoss.id,idx:g.run.boss.idx,floater:document.querySelector('#floater').textContent};});
  ok('C011: correct answer removes one display HP, even with flame and internal boss rollover',hpAnswer.hp===9 && hpAnswer.id===fixedMonster.id && hpAnswer.floater==='-1' && hpAnswer.idx>=1,JSON.stringify(hpAnswer));
  await play(fb,()=>true); await fb.waitForSelector('.tiles');
  ok('C024: a real retry queue never reverses, keeps walking past the starting count and arrives only at the end', await fb.evaluate(initial=>{
    const steps=window.roadSteps;
    const late=steps.filter(s=>s.answered>initial);   // C-024 review: it keeps walking after the starting count (was: stood at 90% from card 9 of 38)
    return steps.some(s=>s.role==='relearn') && late.length>2 && late.at(-1).pos>late[0].pos && late[0].pos<90 &&
      steps.every((s,i)=>s.pos<=90 && (!i || steps[i-1].pos<=s.pos));
  },fixedMonster.n));
  ok('C024: completing the village reaches the cleared stone', await fb.evaluate(()=>
    document.querySelector('.road-rider')?.style.left==='100%' && !!document.querySelector('.road-goal use[href="#stone-done"]')));
  ok('C011: normal completion collapses the same monster to zero and crossing 12 stars announces the first gift',await fb.evaluate((id)=>window.__cards.displayBoss.hp===0&&window.__cards.displayBoss.id===id&&window.__cards.displayBoss.down&&document.querySelector('.monster-finished')?.dataset.hp==='0'&&window.__cards.st.map.stars>=12&&!!document.querySelector('#giftgain'),fixedMonster.id));
  await toMap(fb);
  // Replay from a fresh child state to test identity independently of day/boss index.
  await fb.evaluate(()=>{localStorage.removeItem('cards.v0.p.son');window.__cards.boss={idx:99,hp:2,defeated:99,day:'2026-11-12',pid:'son'};});
  await fb.click('[data-act=home]'); await fb.click('[data-act=pick][data-id=son]'); await fb.waitForSelector('.world'); await startNode(fb,'A1');
  ok('C011: same tile has the same monster across fresh runs and internal boss indices',await fb.evaluate((id)=>window.__cards.displayBoss.id===id,fixedMonster.id));
  await fb.evaluate(()=>{window.__cards.displayBoss.hp=1;});
  const verifyHP = await fb.evaluate(()=>{const g=window.__cards;g.run.rng=()=>0;const before=g.displayBoss.hp;document.querySelector('[data-act=yes]').click();return {before,after:g.displayBoss.hp,verify:g.run.current.verifying,hit:document.querySelector('#boss').classList.contains('hit')};});
  ok('C024: a pending verification has not moved the courier', await fb.locator('.road-rider').evaluate(e=>e.style.left==='0%'));
  ok('C011: verification pending does no damage',verifyHP.verify && verifyHP.before===1 && verifyHP.after===1 && !verifyHP.hit);
  const oneHP = await fb.evaluate(()=>{const g=window.__cards;const i=g.run.current.options.findIndex(o=>o.id===g.run.current.id);document.querySelector(`.opt[data-i="${i}"]`).click();return {hp:g.displayBoss.hp,left:g.run.left,down:g.displayBoss.down};});
  ok('C011: display HP stays at one while a retried queue still has cards',oneHP.hp===1&&oneHP.left>1&&!oneHP.down);
  await fb.waitForFunction(()=>!window.__cards.busy);
  await fb.click('[data-act=quit]'); await fb.waitForSelector('.tiles');
  ok('C011: quitting a run does not collapse the monster',await fb.evaluate(()=>window.__cards.displayBoss.hp>0&&!window.__cards.displayBoss.down&&!document.querySelector('.monster-finished')));
  await toMap(fb);
  // Seed stars only in this throwaway browser; wardrobe must not write the resulting child record.
  await fb.evaluate(()=>{const g=window.__cards;g.st.map.stars=12;localStorage.setItem('cards.v0.p.son',JSON.stringify(g.st));});
  await fb.click('[data-act=home]'); await fb.click('[data-act=pick][data-id=son]'); await fb.waitForSelector('.world');
  const beforeLook = await fb.evaluate(()=>localStorage.getItem('cards.v0.p.son'));
  await fb.click('[data-act=wardrobe]'); await fb.waitForSelector('#wardrobe'); await fb.click('[data-act=gear][data-slot=hat][data-id=leaf-cap]');
  await fb.screenshot({path:'/tmp/c011-screens/wardrobe.png',animations:'disabled'});
  await fb.click('[data-act=gear-tab][data-slot=bag]');
  const savedLookInvariant = await fb.evaluate((before)=>localStorage.getItem('cards.v0.p.son')===before&&JSON.parse(localStorage.getItem('cards.v0.look.son')).slots.hat.id==='leaf-cap'&&document.querySelector('[data-act=gear][data-slot=bag][data-id="sun-bag"]').disabled&&!!document.querySelector('#rider use[data-layer="hat"][href="#c016-hat-legacy-leaf-cap-0"]'),beforeLook);
  await fb.keyboard.press('Escape'); await fb.reload(); await fb.waitForSelector('.profiles'); await fb.click('[data-act=pick][data-id=son]'); await fb.waitForSelector('.world');
  ok('C011: outfit persists after reload without consuming stars',await fb.evaluate(()=>window.__cards.st.map.stars===12&&!!document.querySelector('#rider use[data-layer="hat"][href="#c016-hat-legacy-leaf-cap-0"]')));
  await fb.click('[data-act=home]'); await fb.click('[data-act=pick][data-id=daughter]'); await fb.waitForSelector('.world');
  ok('C011: outfit choice is separate for each child',await fb.$eval('#rider use',e=>e.getAttribute('href'))==='#courier-gold-idle');
  await fb.click('[data-act=atlas]'); ok('C011: a locked world has a shut door and cannot be entered',await fb.$eval('.wcard[data-id="d1-02"]',e=>e.disabled&&!!e.querySelector('use[href="#c011-door-locked"]')));
  await fb.close(); await feedbackctx.close();
  const prefctx = await browser.newContext(); const prefPage = await open(prefctx,'triage=tile&today=2026-11-12&fast=1'); await prefPage.click('[data-act=pick][data-id=son]'); await prefPage.waitForSelector('.world');
  await prefPage.click('[data-act=music]'); await prefPage.waitForFunction(()=>!window.__cards.sound.musicOn&&JSON.parse(localStorage.getItem('cards.v0.pref')).music===false); await prefPage.reload(); await prefPage.waitForSelector('.profiles'); await prefPage.click('[data-act=pick][data-id=son]'); await prefPage.waitForSelector('.world');
  ok('C011: music starts enabled and an explicit off choice survives reload',await prefPage.evaluate(()=>!window.__cards.sound.musicOn&&JSON.parse(localStorage.getItem('cards.v0.pref')).music===false));
  await prefPage.close(); await prefctx.close();


  const failedctx = await browser.newContext({viewport:{width:1180,height:820}}); const failedPage = await open(failedctx,'today=2026-11-12&triage=off&seed=9&sound=off&fast=1');
  await failedPage.evaluate(async()=>{const {newState}=await import('./js/deck.js');const g=window.__cards,s=newState('son');s.map={at:'d1-01',stars:0,items:{shield:0,flame:0},bag:null,best:0,bonusDay:null,bat:{fill:0,cap:40,met:[],last:null},worlds:{'d1-01':{tiles:{},castle:null,entered:'2026-11-12',stamps:{}}},conts:{}};for(const n of g.ix.byId['d1-01'].map.nodes)if(n.kind==='tile'){s.map.worlds['d1-01'].tiles[n.unit||n.id]='2026-11-12';for(const id of n.words||[])s.words[id]={st:'done',due:null,step:0};}localStorage.setItem('cards.v0.p.son',JSON.stringify(s));});
  await failedPage.click('[data-act=pick][data-id=son]'); await failedPage.waitForSelector('.world'); await startNode(failedPage,'castle');
  for(let i=0;i<30;i++){await failedPage.waitForSelector(READY);if(await failedPage.$('.tiles'))break;await answer(failedPage,'[data-act=opt][data-i="-1"]');}
  ok('C011: failed castle keeps its remaining monster HP and never shows defeat',await failedPage.evaluate(()=>window.__cards.displayBoss.hp>0&&!window.__cards.displayBoss.down&&!document.querySelector('.monster-finished')) && /시험 결과/.test(await failedPage.textContent('h1')));
  await failedPage.close(); await failedctx.close();
  const fanctx = await browser.newContext(); const fanPage = await open(fanctx,'triage=tile&today=2026-11-12&fast=1'); await fanPage.click('[data-act=pick][data-id=son]'); await fanPage.waitForSelector('.world'); await fanPage.waitForFunction(()=>window.__cards.sound.music?.on);
  for(const id of ['world-fanfare','continent-fanfare']) {
    const actual = await fanPage.evaluate(async(id)=>{const s=window.__cards.sound;await s.jingle(id);const node=[...s.jingleNodes].find(n=>n.fanfare&&n.source);const snapshot={source:node?.source instanceof AudioBufferSourceNode,length:node?.source?.buffer.duration,duck:s.music.ducked};if(node){const ended=new Promise(resolve=>node.source.addEventListener('ended',resolve,{once:true}));node.source.playbackRate.value=8;await ended;}return {...snapshot,recovered:!s.music.ducked};},id);
    ok(`C011: ${id} decodes, plays to its end and restores music duck`,actual.source&&Math.abs(actual.length-(id==='world-fanfare'?5:10))<.05&&actual.duck&&actual.recovered,JSON.stringify(actual));
    for(const mode of ['404','decode']) {
      await fanPage.route(`**/assets/postal/music-gm/${id}.m4a`,r=>r.fulfill({status:mode==='404'?404:200,contentType:'audio/mp4',body:mode==='404'?'missing':'invalid encoded audio'}));
      const fallback=await fanPage.evaluate(async(id)=>{const s=window.__cards.sound;s.gmJingles.clear();let wanted=null;const old=s.track;s.track=async function(name){wanted=name;return old.call(this,name);};await s.jingle(id);s.track=old;const node=[...s.jingleNodes].find(n=>n.fanfare);const result={wanted,chip:!!node&&!node.source,duck:s.music.ducked};s.cancelFanfares();return {...result,recovered:!s.music.ducked};},id);
      ok(`C011: ${id} ${mode} falls back to victory chip and cancels cleanly`,fallback.wanted==='victory'&&fallback.chip&&fallback.duck&&fallback.recovered,JSON.stringify(fallback));await fanPage.unroute(`**/assets/postal/music-gm/${id}.m4a`);
    }
  }

  const quotactx=await browser.newContext({viewport:{width:1180,height:820}}),quotaPage=await open(quotactx,'today=2026-11-12&triage=off&seed=9&sound=off&fast=1');
  await quotaPage.click('[data-act=pick][data-id=son]');await quotaPage.waitForSelector('.world');
  const quotaBefore=await quotaPage.evaluate(()=>{const g=window.__cards;g.st.map.stars=12;g.st.map.keys=1;g.st.map.worlds['d1-01'].castle='2026-11-12';localStorage.setItem('cards.v0.p.son',JSON.stringify(g.st));const before=localStorage.getItem('cards.v0.p.son'),set=Storage.prototype.setItem;window.__quotaAttempts=[];Storage.prototype.setItem=function(k,v){if(k==='cards.v0.seen'||k.startsWith('cards.v0.look.')||k.startsWith('cards.v0.p.')){window.__quotaAttempts.push({key:k,value:v});throw new DOMException('quota fixture','QuotaExceededError');}return set.call(this,k,v);};return before;});
  await quotaPage.click('[data-act=wardrobe]');await quotaPage.click('[data-act=gear][data-slot=hat][data-id=leaf-cap]');await quotaPage.click('#wardrobe [data-act=look-close]');
  await quotaPage.click('[data-act=atlas]');await quotaPage.click('.world-door[data-act=door][data-id="d1-02"]');await quotaPage.waitForSelector('.door-stage[data-phase=open]');
  await quotaPage.click('[data-act=today]');await quotaPage.waitForSelector('.world');const quotaLook=await quotaPage.$eval('#rider use[data-layer="hat"]',e=>e.getAttribute('href'));await quotaPage.click('[data-act=atlas]');
  ok('C011: first gift, locked outfits and saved look keep child JSON unchanged; read-only device storage retains door and gift acknowledgements and outfit in memory',savedLookInvariant&&quotaLook==='#c016-hat-legacy-leaf-cap-0'&&await quotaPage.evaluate(before=>{const a=window.__quotaAttempts,docs=a.filter(x=>x.key==='cards.v0.seen').map(x=>JSON.parse(x.value));return localStorage.getItem('cards.v0.p.son')===before&&!a.some(x=>x.key.startsWith('cards.v0.p.'))&&docs.some(x=>x.son?.gifts?.['leaf-cap']&&x.son?.doors?.['world:d1-01:d1-02'])&&!!document.querySelector('.wcard[data-id="d1-02"] .world-door use[href="#c011-door-open"]')&&!document.querySelector('.wcard[data-id="d1-02"] .world-door.unseen');},quotaBefore));
  await quotaPage.close();await quotactx.close();

  // A pending recording load must not start after leaving a celebration.
  const cancelled=await fanPage.evaluate(async()=>{const s=window.__cards.sound,record=s._recording;let release;s._recording=()=>new Promise(r=>release=r);const p=s.jingle('world-fanfare');s.cancelFanfares();release(null);await p;s._recording=record;return ![...s.jingleNodes].some(n=>n.fanfare)&&!s.music.ducked;});
  ok('C011: leaving a celebration cancels an awaited fanfare without a late chip fallback',cancelled);
  await fanPage.close();await fanctx.close();


  const gatectx=await browser.newContext({viewport:{width:1180,height:820},hasTouch:true}),gp=await open(gatectx,'today=2026-11-12&triage=off&seed=53&sound=off&fast=1');
  await gp.evaluate(async()=>{const{newState}=await import('./js/deck.js'),{ensureMap}=await import('./js/map.js');const g=window.__cards,s=newState('son'),m=ensureMap(s);m.at='d1-01';m.worlds['d1-01']={castle:null,cleared:{},stamps:{},seen:'2026-11-12',here:'A2'};for(const n of g.ix.byId['d1-01'].map.nodes.filter(n=>['A1','A2'].includes(n.id)))for(const id of n.words)s.words[id]={st:'done',step:0,due:null};localStorage.setItem('cards.v0.p.son',JSON.stringify(s));});
  await gp.click('[data-act=pick][data-id=son]');await gp.waitForSelector('.world');
  const frontier=await gp.evaluate(()=>({near:[...document.querySelectorAll('.node.open.nearby')].map(e=>e.dataset.id).sort(),far:[...document.querySelectorAll('.node.open.distant')].map(e=>e.dataset.id).sort(),disabled:[...document.querySelectorAll('.node.open.distant')].some(e=>e.disabled)}));
  const farLook=await gp.evaluate(()=>[...document.querySelectorAll('.node.open.distant')].every(e=>getComputedStyle(e).opacity==='1'));
  ok('C013: villages next to the rider are outlined; remote open villages are enabled and fully shown, not faded (user 2026-11-20)',frontier.near.join()==='B2,C2'&&frontier.far.join()==='B1,C1'&&!frontier.disabled&&farLook,JSON.stringify({frontier,farLook}));
  await startNode(gp,'B1');ok('C013: one tap on a remote new village starts it straight away',await gp.evaluate(()=>window.__cards.node.unit==='B1'&&window.__cards.run.queue.length===10));await gp.click('[data-act=quit]');await gp.waitForSelector('.tiles');
  await gp.evaluate(async()=>{const{ensureMap}=await import('./js/map.js');const g=window.__cards,m=ensureMap(g.st);g.st.words={};for(const w of g.ix.continents[0].worlds){m.worlds[w.id]={castle:'2026-11-11',cleared:{},stamps:{},seen:'2026-11-12'};const count=w.id==='d1-01'?4:4;for(const n of w.map.nodes.filter(n=>n.kind==='tile').slice(0,count))for(const id of n.words)g.st.words[id]={st:'done',step:0,due:null};}m.at='d1-01';m.bat={fill:0,cap:40,met:[],last:null};localStorage.setItem('cards.v0.p.son',JSON.stringify(g.st));});
  await toMap(gp);ok('C013: an already passed castle keeps its completed label when new stamp conditions are missing',await gp.evaluate(()=>document.querySelector('#castle-gate').dataset.cleared==='true'&&document.querySelector('#castle-gate').dataset.ready==='false'&&/성 통과 완료/.test(document.querySelector('#castle-gate').textContent)&&/남은 마을은 선택/.test(document.querySelector('#castle-gate').textContent)&&document.querySelector('.node.castle').classList.contains('cleared')));await gp.click('[data-act=atlas]');
  ok('C013: continent castle opens at all world castles and 8/11 villages with no crowns required',await gp.evaluate(()=>document.querySelector('.wcard.finale[data-id=d1]').classList.contains('open')&&document.querySelector('.wcard.finale[data-id=d1] .continent-gate').textContent==='세계 성 2/2 · 마을 8/8 (70%)'&&!document.querySelector('.cont[data-cont=d1] .wcard use[href="#crown"]')));
  await gp.screenshot({path:'/tmp/c013-screens/continent-gates.png',animations:'disabled'});
  await gp.close();await gatectx.close();

  // C-014 checks with real motion enabled and isolated presentation preferences.
  const homeCtx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const hm = await open(homeCtx, 'today=2026-11-18&triage=off&sound=off&seed=9');
  const expectedHome = await hm.evaluate(() => {
    const expected = {};
    for (const [i,id] of ['son','daughter'].entries()) {
      const ids = window.__cards.words.slice(0,4+i).map(w => w.id);
      const words = Object.fromEntries(ids.map((word,j) => [word, { st: j === 1 ? 'review' : 'done', step: j === 1 ? 0 : 2, firstDay: j === 0 ? '2026-11-15' : '2026-11-16', lastDay:'2026-11-18', ...(j === 1 ? {} : { up: j === 0 ? '2026-11-15' : '2026-11-16' }) }]));
      const record = JSON.stringify({ v:3,id,words,runs:[{day:'2026-11-16',reason:'done'},{day:'2026-11-17',reason:'left'}] });
      localStorage.setItem('cards.v0.p.'+id,record);
      expected[id] = record;
    }
    return expected;
  });
  await hm.reload(); await hm.waitForSelector('.profiles'); await hm.evaluate(() => document.fonts.ready);
  fs.mkdirSync('/tmp/c014-screens',{recursive:true});
  await hm.screenshot({path:'/tmp/c014-screens/home.png'});
  await hm.click('[data-act=parent]'); await hm.click('[data-act=home]');
  ok('C014: firm words (all time and since Monday) and Monday-first activity match each child record; home is read-only', await hm.evaluate(expected => {
    return ['son','daughter'].every((id,i) => {
      const panel = document.querySelector(`.profile[data-id=${id}]`);
      return panel.querySelector('.home-count b').textContent === String(4+i) &&
        panel.querySelector('.home-met').textContent === '완전히 익힌 단어 ' + (3+i) &&
        panel.querySelector('.home-week').textContent === `이번 주 새 단어 +${3+i} · 완전히 익힌 +${2+i}` &&
        [...panel.querySelectorAll('.week-dots span')].map(x=>x.dataset.played).join(',') === 'true,false,false,false,false,false,false' &&
        expected[id] === localStorage.getItem('cards.v0.p.'+id);
    }) && document.querySelector('.home-goal').textContent.includes('새 단어 +7 / 목표 42') &&
      !/1등|왕관|이겼다/.test(document.querySelector('.home-postal').textContent);
  },expectedHome));
  await hm.click('[data-act=parent]'); await hm.click('[data-act=home-progress]'); await hm.click('[data-act=home]');
  ok('C014: parent can hide home scores for both children', await hm.locator('.home-count,.home-met,.home-week,.home-goal,.week-dots').count()===0);
  await hm.click('[data-act=parent]'); await hm.click('[data-act=reduce-motion]'); await hm.click('[data-act=home]');
  ok('C014: reduced motion stops the home courier pulse', await hm.locator('.home-courier').first().evaluate(el=>getComputedStyle(el).animationName==='none'));
  await hm.close(); await homeCtx.close();

  const motionCtx = await browser.newContext({ viewport:{width:1180,height:820}, hasTouch:true });
  const motion = await open(motionCtx,'today=2026-11-18&triage=off&sound=off&seed=9');
  await motion.click('[data-act=pick][data-id=son]');
  await motion.waitForSelector('.world');
  await motion.evaluate(()=>document.fonts.ready);
  await motion.screenshot({path:'/tmp/c014-screens/world.png'});
  const skipped = await motion.evaluate(() => {
    const choice = document.querySelector('[data-act=node][data-id=A1]');
    choice.click();
    const move = document.querySelector('#rider').getAnimations().find(a=>a.playState==='running');
    choice.click();
    return !!move && move.playState==='idle';
  });
  await motion.waitForSelector(READY);
  ok('C014: a tile tap walks the route and a second tap skips the travel', skipped && await motion.evaluate(()=>window.__cards.node?.unit==='A1'));
  const throwResponse = await motion.evaluate(async () => {
    const g=window.__cards;
    g.run.rng=()=>.99;
    const i=g.run.i;
    const started=performance.now();
    document.querySelector('.act.yes').click();
    const fx=!!document.querySelector('.mail-flight');
    return new Promise(resolve=>{
      const frame=()=>{
        const enabled=document.querySelector('.act.yes:not([disabled]),.opt:not([disabled])');
        if (enabled && g.run.i===i+1) resolve({fx,t:performance.now()-started});
        else if (performance.now()-started>=100) resolve({fx,t:-1});
        else requestAnimationFrame(frame);
      };
      frame();
    });
  });
  ok('C014: mail flies while the next card is accepting input within 100ms', throwResponse.fx && throwResponse.t>=0 && throwResponse.t<100, JSON.stringify(throwResponse));
  await motion.screenshot({path:'/tmp/c014-screens/throw.png'});
  await motion.close(); await motionCtx.close();
  const castleMotionCtx = await browser.newContext({viewport:{width:1180,height:820}});
  const castleMotion = await open(castleMotionCtx,'today=2026-11-18&triage=off&sound=off&seed=9');
  await castleMotion.evaluate(async()=>{
    const {newState}=await import('./js/deck.js'); const {ensureMap}=await import('./js/map.js');
    const st=newState('son'), m=ensureMap(st); m.at='d1-01';
    const w=window.__cards.ix.byId['d1-01'];
    for (const n of w.map.nodes.filter(n=>n.kind==='tile')) for (const id of n.words) st.words[id]={st:'done'};
    localStorage.setItem('cards.v0.p.son',JSON.stringify(st));
  });
  await castleMotion.click('[data-act=pick][data-id=son]'); await startNode(castleMotion,'castle');
  await castleMotion.waitForSelector('.guardian-entry'); await castleMotion.screenshot({path:'/tmp/c014-screens/castle.png'});
  const skipEntry = castleMotion.getByRole('button',{name:'등장 장면 건너뛰기'});
  await skipEntry.evaluate(b=>b.click());
  ok('C024: a castle keeps its original header', await castleMotion.locator('.delivery-road').count()===0);
  ok('C014: a castle entrance can be skipped while choices remain enabled', await castleMotion.locator('.guardian-entry').count()===0 && await castleMotion.locator('.opt:not([disabled])').count()>0);
  await castleMotion.close();await castleMotionCtx.close();

  // C-015. Real atlas geometry, the gate outside the map, shared courier size and option typography.
  const visual = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const vp = await visual.newPage();
  vp.on('pageerror', (e) => errs.push(String(e)));
  await vp.goto(BASE + '?final=off&pin=off&today=2026-11-18&fast=1&sound=off&nosync=1&triage=off&storm=off');
  await vp.waitForSelector('.profiles');
  await vp.evaluate(async () => {
    const { newState } = await import('./js/deck.js');
    const { ensureMap } = await import('./js/map.js');
    const s = newState('son'), m = ensureMap(s);
    m.stars = 1000;
    m.at = 'p1-01';
    m.worlds['p1-01'] = { castle: '2026-11-17', cleared: {}, stamps: {}, seen: '2026-11-17' };
    localStorage.setItem('cards.v0.p.son', JSON.stringify(s));
  });
  fs.mkdirSync('/tmp/c015-screens', { recursive: true });
  await vp.click('[data-act=pick][data-id=son]');
  await vp.waitForSelector('#world[data-world=p1-01]');
  await vp.evaluate(() => document.fonts.ready);
  await vp.screenshot({ path: '/tmp/c015-screens/world.png', animations: 'disabled' });
  ok('C015: a 1000-star HUD fits in one row with both labelled sound toggles', await vp.evaluate(() => {
    const row = document.querySelector('.maphud'), items = [...row.children].map((item) => item.getBoundingClientRect());
    const centres = items.map((r) => (r.top + r.bottom) / 2);
    const box = row.getBoundingClientRect();
    return row.textContent.includes('1000') && Math.max(...centres) - Math.min(...centres) < 2 &&
      items.every((r) => r.left >= box.left && r.right <= box.right + 1) &&
      ['music','sfx'].every((id) => row.querySelector(`[data-act=${id}]`).hasAttribute('aria-label'));
  }));
  ok('C015: the visible castle requirements panel never overlaps map tiles, castle or stamp markers', await vp.evaluate(() => {
    const gate = document.querySelector('#castle-gate');
    const a = gate.getBoundingClientRect();
    return a.height > 0 && document.querySelector('.castle-pin') && [...document.querySelectorAll('#world .node, #world .gate-stamp')].every((n) => {
      const b = n.getBoundingClientRect();
      return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
    });
  }));
  await vp.click('[data-act=wardrobe]');
  await vp.screenshot({ path: '/tmp/c015-screens/wardrobe.png', animations: 'disabled' });
  const courierBounds = () => vp.locator('.gear-preview svg').evaluate(drawing => {
    const box = drawing.getBoundingClientRect();
    const art = drawing.getBBox();
    const view = drawing.viewBox.baseVal;
    return [box.width, box.height, art.width / view.width, art.height / view.height];
  });
  const defaultBounds = await courierBounds();
  const fitted = [];
  for (const [slot,ids] of [['hat',['leaf-cap','night-cap']],['bag',['sun-bag','letter-bag']],['coat',['sea-coat','festival-coat']]]) {
    await vp.click(`[data-act=gear-tab][data-slot=${slot}]`);
    for (const id of ids) {
      await vp.click(`[data-act=gear][data-slot=${slot}][data-id=${id}]`);
      fitted.push(await courierBounds());
    }
    await vp.click(`[data-act=gear][data-slot=${slot}][data-id=default]`);
  }
  ok('C015: six outfits share the default courier display size and similar painted bounds', fitted.length === 6 && fitted.every(([w,h,aw,ah]) =>
    w === defaultBounds[0] && h === defaultBounds[1] && Math.abs(aw-defaultBounds[2]) <= .07 && Math.abs(ah-defaultBounds[3]) <= .07), JSON.stringify({defaultBounds,fitted}));
  await vp.click('#wardrobe [data-act=look-close]');
  await vp.click('[data-act=atlas]');
  await vp.screenshot({ path: '/tmp/c015-screens/atlas-p1.png', animations: 'disabled' });
  const drawn = await vp.evaluate(() => {
    const sections = [...document.querySelectorAll('.cont')];
    return sections.map((c) => ({
      count: c.querySelectorAll('.atlas-stop [data-act=goworld]').length,
      drawing: !!document.querySelector(c.querySelector('.atlas-geography use')?.getAttribute('href') || '#absent'),
      finale: !!c.querySelector('.atlas-stop .finale'),
    }));
  });
  const lockedWorld = vp.locator('.wcard[data-id=p1-03]');
  const locked = await lockedWorld.isDisabled();
  await lockedWorld.evaluate((button) => button.click());
  ok('C015: drawn maps cover every world, lock closed villages and allow an open world to be entered',
    JSON.stringify(drawn.map((x) => x.count)) === '[8,15,7]' && drawn.every((x) => x.drawing && x.finale) &&
    locked && await vp.locator('.atlas').count() === 1 &&
    await vp.click('.wcard[data-id=p1-02]').then(() => vp.waitForSelector('#world[data-world=p1-02]')).then(() => true), JSON.stringify(drawn));
  await vp.click('[data-act=atlas]');
  await vp.setViewportSize({ width: 390, height: 844 });
  const mobile = await vp.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.atlas-scroll')].every((el) => el.scrollWidth > el.clientWidth));
  await vp.click('[data-act=atlas-list]');
  const listCount = await vp.locator('.wgrid .wcard[data-act=goworld]').count();
  ok('C015: narrow atlases scroll within their map and provide a complete list on request', mobile && listCount === 30);

  // A real castle screen with a controlled, catalogue-derived typography fixture.
  await vp.setViewportSize({ width: 1180, height: 820 });
  await vp.evaluate(async () => {
    const { newState } = await import('./js/deck.js');
    const { ensureMap } = await import('./js/map.js');
    const g = window.__cards, s = newState('son'), m = ensureMap(s);
    const w = g.ix.byId['p1-01'];
    m.at = w.id;
    for (const n of w.map.nodes) for (const id of n.words || []) s.words[id] = { st: 'done' };
    localStorage.setItem('cards.v0.p.son', JSON.stringify(s));
  });
  await vp.reload();
  await vp.waitForSelector('.profiles');
  await vp.click('[data-act=pick][data-id=son]');
  await vp.click('.node.castle');
  await vp.waitForSelector('.opt:not(:disabled)');
  await vp.evaluate(() => {
    const g = window.__cards;
    const longest = [...g.words].filter((w) => w.track !== 'sight' && typeof w.ko === 'string').sort((a,b) => b.ko.length - a.ko.length).slice(0, 9);
    // Route the fixture's long catalogue glosses through the real castle option renderer.
    for (let i = 1; i <= 3; i++) g.run.queue[i].id = longest[(i - 1) * 3].id;
    g.run._options = () => longest.slice((g.run.i - 1) * 3, g.run.i * 3).map(({id,ko}) => ({ id, ko }));
  });
  let longChoicesFit = true;
  for (let i = 0; i < 3; i++) {
    await answer(vp, '.opt[data-i="0"]');
    await vp.waitForSelector('.opt.long-option:not(:disabled)');
    longChoicesFit &&= await vp.evaluate(() => {
      const opts = [...document.querySelectorAll('.opt')];
      return opts.length === 3 && opts.every((b) => {
        const text = document.createRange(); text.selectNodeContents(b);
        const box = b.getBoundingClientRect();
        return b.offsetHeight === opts[0].offsetHeight && getComputedStyle(b).wordBreak === 'keep-all' &&
          [...text.getClientRects()].every((r) => r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom);
      });
    });
    if (i === 0) await vp.screenshot({ path: '/tmp/c015-screens/long-options.png', animations: 'disabled' });
  }
  ok('C015: the catalogue’s longest glosses wrap and all three options have equal height', longChoicesFit);
  await visual.close();

  // C-016 wardrobe: each slot is earned from a different kind of progress.
  const gearCtx=await browser.newContext({viewport:{width:1180,height:820}});
  const gearPage=await gearCtx.newPage();
  gearPage.on('pageerror',e=>errs.push(String(e)));
  await gearPage.goto(BASE+'/?final=off&pin=off&today=2026-11-18&triage=off&nosync=1&sound=off&storm=off');
  await gearPage.waitForSelector('.profiles');
  await gearPage.evaluate(async()=>{
    const {newState}=await import('./js/deck.js'), {ensureMap}=await import('./js/map.js');
    const g=window.__cards,s=newState('son'),m=ensureMap(s);
    m.at='p1-01';m.stars=12;
    m.worlds['p1-01']={castle:'2026-11-17',seen:'2026-11-17',cleared:{},stamps:{}};
    m.conts.c1={castle:'2026-11-17'};
    m.bought={'w-letter':{day:'2026-11-17',price:5000}};   // C-023: a 왕짐 bought with stars earlier
    for(const w of g.words.slice(0,500))s.words[w.id]={st:'done'};
    localStorage.setItem('cards.v0.p.son',JSON.stringify(s));
    localStorage.setItem('cards.v0.look.son',JSON.stringify({outfit:'sea-coat'}));
    localStorage.setItem('cards.v0.seen',JSON.stringify({son:{gifts:{'sea-coat':true}}}));
  });
  await gearPage.click('[data-act=pick][data-id=son]');
  await gearPage.waitForSelector('#world[data-world=p1-01]');
  const out016='/tmp/c016-screens';
  fs.mkdirSync(out016,{recursive:true});
  await gearPage.screenshot({path:out016+'/stamps.png',animations:'disabled'});
  const beforeGear=await gearPage.evaluate(()=>localStorage.getItem('cards.v0.p.son'));
  ok('C016: revised first-world stamps and the earned legacy outfit are rendered',await gearPage.evaluate(()=>{
    const stamps=[...document.querySelectorAll('#world .gate-stamp')].map(e=>e.closest('[data-id]').dataset.id);
    return stamps.includes('p1-01-detour-2-3')&&stamps.includes('p1-01-detour-3-3')&&
      document.querySelector('#rider use').getAttribute('href')==='#c011-look-sea-coat-idle';
  }));
  await gearPage.click('[data-act=wardrobe]');
  await gearPage.click('[data-act=gear-tab][data-slot=hat]');
  const hatLocked=await gearPage.locator('[data-act=gear][data-id=p1-04]').isDisabled();
  await gearPage.click('[data-act=gear][data-id=p1-01]');
  const colorLocked=await gearPage.locator('[data-act=gear-color][data-color="2"]').isDisabled();
  await gearPage.click('[data-act=gear-color][data-color="1"]');
  ok('C016: a world castle opens its hat only, star thresholds select color, and the legacy coat stays equipped',
    hatLocked&&colorLocked&&await gearPage.evaluate(()=>{
      const look=JSON.parse(localStorage.getItem('cards.v0.look.son'));
      return look.slots.hat.id==='p1-01'&&look.slots.hat.color===1&&look.outfit==='sea-coat'&&
        !!document.querySelector('#rider use[href="#c016-coat-legacy-sea-coat-0"]');
    }));
  await gearPage.screenshot({path:out016+'/wardrobe.png',animations:'disabled'});
  // 2026-11-20 (C-023): rides are off the wardrobe for now, the pet slot is 왕짐 and a 왕짐 is never worn with a bag.
  const rideTab=await gearPage.locator('[data-act=gear-tab][data-slot=ride]').count();
  await gearPage.click('[data-act=gear-tab][data-slot=pet]');
  const carryTab=await gearPage.locator('[data-act=gear-tab][data-slot=pet]').textContent();
  const carryIds=await gearPage.locator('.looks .gear:not([data-id=default])').evaluateAll(b=>b.map(x=>x.dataset.id));
  const carryLocked=await gearPage.locator('[data-act=gear][data-id=w-goose]').isDisabled()&&
    /놀이집 도전판 금 도장 3개/.test(await gearPage.locator('[data-act=gear][data-id=w-goose]').textContent());
  await gearPage.click('[data-act=gear][data-id=w-letter]');
  await gearPage.click('#wardrobe .sec[data-act=look-close]');
  ok('C016/C023: no ride tab; the 왕짐 tab holds the eight 왕짐 (not the old pets), unmet ones as silhouettes with their goal, a bought one drawn behind and over the courier; 4 rider frames, without writing child progress',
    rideTab===0&&carryTab.trim()==='왕짐'&&JSON.stringify(carryIds)==='["w-letter","w-goose","w-octopus","w-hourglass","w-cake","w-shark","w-puffer","w-fishbowl"]'&&carryLocked&&await gearPage.evaluate(before=>{
      const rider=document.querySelector('#rider'), look=JSON.parse(localStorage.getItem('cards.v0.look.son'));
      const layers=[...rider.querySelectorAll('.rider-body .frame:first-child use')].map(u=>u.dataset.layer).join(',');
      return localStorage.getItem('cards.v0.p.son')===before&&rider.getBoundingClientRect().width===80&&
        rider.querySelector('.rider-body').dataset.frames==='4'&&!rider.querySelector('.rider-pet')&&!rider.querySelector('.rider-unit.riding')&&
        look.slots.pet.id==='w-letter'&&layers==='carry-back,body,coat,bag,carry-front,head,hair,hat,identity'&&
        !!rider.querySelector('use[href="#c023-carry-letter-back-0"]')&&getComputedStyle(rider).pointerEvents==='none';
    },beforeGear));
  await gearPage.screenshot({path:out016+'/rider-carry.png',animations:'disabled'});
  await gearPage.evaluate(()=>{
    const key='cards.v0.p.son',s=JSON.parse(localStorage.getItem(key));
    s.words[Object.keys(s.words)[0]].st='learn';
    localStorage.setItem(key,JSON.stringify(s));
  });
  await gearPage.reload();
  await gearPage.waitForSelector('.profiles');
  await gearPage.click('[data-act=pick][data-id=son]');
  await gearPage.waitForSelector('#rider');
  await gearPage.click('[data-act=wardrobe]');
  await gearPage.click('[data-act=gear-tab][data-slot=pet]');
  ok('C016: a bought 왕짐 stays after the known-word count drops and the page reloads',
    await gearPage.locator('[data-act=gear][data-id=w-letter]').isEnabled()&&
    await gearPage.$eval('#rider use[href="#c023-carry-letter-back-0"]',e=>!!e));
  await gearPage.click('#wardrobe .sec[data-act=look-close]');
  const mounted = await gearPage.evaluate(() => {
    const choice = document.querySelector('#world .node.open.nearby');
    const rider = document.querySelector('#rider');
    choice.click();
    const move = rider.getAnimations()[0];
    if (!move) return null;
    move.pause();
    move.currentTime = move.effect.getTiming().duration * .6;
    const follows = !!rider.querySelector('use[href="#c023-carry-letter-back-0"]');   // the 왕짐 walks with the courier
    const mountedArt = !rider.querySelector('.rider-unit.riding') && !rider.classList.contains('mounted') &&
      !!rider.querySelector('use[href="#c016-body-teal-walk3"]');
    return { id: choice.dataset.id, follows, mountedArt };
  });
  if (mounted) {
    await gearPage.screenshot({path:out016+'/mounted-pet.png'});
    await gearPage.locator(`[data-act=node][data-id="${mounted.id}"]`).evaluate(button => button.click());
    await gearPage.waitForSelector(READY);
  }
  ok('C016: the courier walks (no ride while rides are off), the 왕짐 moves with it, and a second tap still opens the tile',
    mounted?.follows && mounted.mountedArt && await gearPage.evaluate(id=>window.__cards.node?.unit===id,mounted.id));
  await gearCtx.close();

  // C-023 왕짐 shop (user 2026-11-20): skill goals, then bought with stars after a second tap; each purchase costs more.
  const shopCtx=await browser.newContext({viewport:{width:1180,height:820}});
  const shop=await shopCtx.newPage();
  shop.on('pageerror',e=>errs.push(String(e)));
  await shop.goto(BASE+'/?final=off&pin=off&today=2026-11-20&triage=off&nosync=1&sound=off&storm=off');
  await shop.waitForSelector('.profiles');
  await shop.evaluate(async()=>{
    const {newState}=await import('./js/deck.js'), {ensureMap}=await import('./js/map.js');
    const g=window.__cards, s=newState('daughter'), m=ensureMap(s);
    m.at='p1-01'; m.stars=21000; m.best=24;
    m.worlds['p1-01']={castle:'2026-11-19',seen:'2026-11-19',cleared:{},stamps:{},gold:{a:'2026-11-19',b:'2026-11-19'}};
    for(const w of g.words.slice(0,300))s.words[w.id]={st:'done'};
    localStorage.setItem('cards.v0.p.daughter',JSON.stringify(s));
  });
  await shop.click('[data-act=pick][data-id=daughter]'); await shop.waitForSelector('#rider');
  const shopWords=await shop.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('cards.v0.p.daughter')).words));
  await shop.click('[data-act=wardrobe]'); await shop.click('[data-act=gear-tab][data-slot=pet]');
  const shopStart=await shop.evaluate(()=>({
    goose:(()=>{const b=document.querySelector('[data-act=gear][data-id=w-goose]');return !!b&&b.disabled&&b.classList.contains('silhouette')&&/금 도장 3개/.test(b.textContent)&&/지금 2/.test(b.textContent);})(),
    hourglass:!!document.querySelector('.gear.shop[data-id=w-hourglass] [data-act=gear-buy]:not([disabled])')&&/5,000/.test(document.querySelector('.gear.shop[data-id=w-hourglass]').textContent),
    letter:!!document.querySelector('.gear.shop[data-id=w-letter]'),
    head:document.querySelector('#wardrobe p').textContent}));
  await shop.click('[data-act=gear-buy][data-id=w-hourglass]'); await shop.click('[data-act=gear-buy-no]');
  const notYet=await shop.evaluate(()=>!JSON.parse(localStorage.getItem('cards.v0.p.daughter')).map.bought);
  await shop.click('[data-act=gear-buy][data-id=w-hourglass]'); await shop.click('[data-act=gear-buy-ok][data-id=w-hourglass]');
  const shopAfter=await shop.evaluate(()=>{const s=JSON.parse(localStorage.getItem('cards.v0.p.daughter')), look=JSON.parse(localStorage.getItem('cards.v0.look.daughter'));
    return {stars:s.map.stars, bought:s.map.bought, words:JSON.stringify(s.words), wearing:look.slots.pet?.id, head:document.querySelector('#wardrobe p').textContent,
      next:document.querySelector('.gear.shop[data-id=w-letter] [data-act=gear-buy]')?.textContent||'', rider:!!document.querySelector('#rider use[href="#c023-carry-hourglass-back-0"]')};});
  // C-023 effort hats and coats: open by themselves after enough study (goal not spelled out), fixed price, no effect on the 왕짐 price
  await shop.click('[data-act=gear-tab][data-slot=hat]');
  const effortStart=await shop.evaluate(()=>({fish:/1,500/.test(document.querySelector('.gear.shop[data-id=c023-hat-fish]')?.textContent||''),
    plant:(()=>{const b=document.querySelector('[data-act=gear][data-id=c023-hat-plant]');return !!b&&b.disabled&&/열심히 공부하면 열려요/.test(b.textContent)&&!/\d/.test(b.querySelector('small').textContent);})()}));
  await shop.click('[data-act=gear-buy][data-id=c023-hat-fish]'); await shop.click('[data-act=gear-buy-ok][data-id=c023-hat-fish]');
  const effortAfter=await shop.evaluate(()=>{const s=JSON.parse(localStorage.getItem('cards.v0.p.daughter'));
    return {price:s.map.bought?.['c023-hat-fish']?.price, head:document.querySelector('#wardrobe p').textContent, hat:!!document.querySelector('#rider use[data-layer=hat][href="#c023-hat-fish-0"]')};});
  await shop.click('[data-act=gear-tab][data-slot=pet]');
  effortAfter.letter=await shop.locator('.gear.shop[data-id=w-letter] [data-act=gear-buy]').textContent();
  ok('C023: effort hats open by themselves without a spelled-out goal, cost a fixed 1,500 and leave the 왕짐 price as it was',
    effortStart.fish&&effortStart.plant&&effortAfter.price===1500&&/쓸 수 있는 별 ★ 14,500/.test(effortAfter.head)&&effortAfter.hat&&/15,000/.test(effortAfter.letter),
    JSON.stringify({effortStart,effortAfter}));
  await shop.reload(); await shop.waitForSelector('.profiles'); await shop.click('[data-act=pick][data-id=daughter]'); await shop.waitForSelector('#rider');
  const shopKept=await shop.evaluate(()=>!!document.querySelector('#rider use[href="#c023-carry-hourglass-back-0"]'));
  const mapStars=await shop.evaluate(()=>{const c=document.querySelector('.maphud .stars-chip');return {text:c.textContent.trim(),title:c.title};});
  ok('stars: the map shows the stars that can still be spent first (14,500 after buying), the total collected only in its title',
    mapStars.text==='14500'&&/지금까지 모은 별 21,000/.test(mapStars.title), JSON.stringify(mapStars));
  ok('C023: a met goal shows the 왕짐 for sale, unmet ones show their goal; a second tap buys it, the star total stays, the next one costs 3x, words untouched, kept after reload',
    shopStart.goose&&shopStart.hourglass&&shopStart.letter&&/쓸 수 있는 별 ★ 21,000 \(지금까지 모은 별 21,000개\)/.test(shopStart.head)&&notYet&&
    shopAfter.stars===21000&&shopAfter.bought?.['w-hourglass']?.price===5000&&shopAfter.words===shopWords&&shopAfter.wearing==='w-hourglass'&&
    /쓸 수 있는 별 ★ 16,000/.test(shopAfter.head)&&/15,000/.test(shopAfter.next)&&shopAfter.rider&&shopKept,
    JSON.stringify({shopStart,notYet,shopAfter:{...shopAfter,words:undefined},shopKept}));
  await shopCtx.close();

  // User 2026-11-29: the review monster stands on the map, the end screen offers the monster or the lightning round as the big
  // button, and the lightning house shows how many more right answers open the next 왕짐.
  const mmCtx=await browser.newContext({viewport:{width:1180,height:820}});
  const mm=await open(mmCtx,'today=2026-12-01&triage=off&seed=7&sound=off&fast=1');
  const seedDue=(n)=>mm.evaluate(async(n)=>{const{newState}=await import('./js/deck.js'),{ensureMap}=await import('./js/map.js');const g=window.__cards,s=newState('son'),m=ensureMap(s);m.at='d1-01';m.best=12;
    m.worlds['d1-01']={castle:null,cleared:{},stamps:{},seen:'2026-11-30'};
    const inWorld=new Set(g.ix.byId['d1-01'].map.nodes.flatMap(x=>x.words||[]));
    for(const w of g.words.filter(w=>w.ko&&!inWorld.has(w.id)).slice(0,n))s.words[w.id]={st:'review',step:1,due:'2026-11-30',lastDay:'2026-11-27',firstDay:'2026-11-20',lapses:0};
    localStorage.setItem('cards.v0.p.son',JSON.stringify(s));},n);
  await seedDue(30); await mm.click('[data-act=pick][data-id=son]'); await mm.waitForSelector('.world');
  const onMap=await mm.evaluate(()=>({monster:!!document.querySelector('#world .map-monster[data-id=monster]'),goal:document.querySelector('.dockbtn[data-id=bonus] .lbl')?.textContent||''}));
  await startNode(mm,'A1'); await play(mm); await mm.waitForSelector('.tiles');
  const afterTile=await mm.evaluate(()=>{const b=document.querySelector('.go');return{act:b.dataset.act,id:b.dataset.id,text:b.textContent};});
  await mm.click('.go'); await mm.waitForSelector(READY); const chained=await mm.evaluate(()=>window.__cards.node?.kind);
  await play(mm); await mm.waitForSelector('.tiles');
  const afterMonster=await mm.evaluate(()=>{const b=document.querySelector('.go');return{act:b.dataset.act,id:b.dataset.id,text:b.textContent};});
  ok('MM1: the monster stands on the map; after a village run the big button is the monster, after the monster it is the lightning round with the 왕짐 goal',
    onMap.monster&&/왕짐까지 8개/.test(onMap.goal)&&afterTile.act==='chain'&&afterTile.id==='monster'&&/몬스터가 나타났어요/.test(afterTile.text)&&chained==='monster'&&
    afterMonster.act==='chain'&&afterMonster.id==='bonus'&&/번개 라운드 준비 완료! \(왕짐까지 8개\)/.test(afterMonster.text),JSON.stringify({onMap,afterTile,chained,afterMonster}));
  await mm.goto(BASE+'?set=demo&today=2026-12-01&triage=off&seed=7&sound=off&fast=1&storm=off&final=off&pin=off'); await mm.waitForSelector('.profiles');
  await seedDue(30); await mm.click('[data-act=pick][data-id=son]'); await mm.waitForSelector('.world');
  await mm.click('#world .map-monster'); await mm.waitForSelector(READY);
  ok('MM2: pressing the monster on the map starts the review monster run',await mm.evaluate(()=>window.__cards.node?.kind==='monster'));
  await mmCtx.close();

  // C-017 identity overlays and measured idle movement.
  const kidsOut='/tmp/c017-screens';
  fs.mkdirSync(kidsOut,{recursive:true});
  const kids=await browser.newContext({viewport:{width:1180,height:820}});
  const mapKids=[];
  for (const [child,world] of [['son','p1-03'],['daughter','p1-01']]) {
    const page=await kids.newPage();
    page.on('pageerror',e=>errs.push(String(e)));
    await page.goto(BASE+'?final=off&pin=off&today=2026-11-18&triage=off&nosync=1&sound=off&storm=off');
    await page.waitForSelector('.profiles');
    await page.evaluate(async({child,world})=>{
      const {newState}=await import('./js/deck.js'), {ensureMap}=await import('./js/map.js');
      const st=newState(child), map=ensureMap(st);
      map.at=world;
      map.worlds[world]={castle:'2026-11-17',seen:'2026-11-17',cleared:{},stamps:{}};
      localStorage.setItem('cards.v0.p.'+child,JSON.stringify(st));
    },{child,world});
    await page.click(`[data-act=pick][data-id=${child}]`);
    await page.waitForSelector('#rider .rider-body');
    mapKids.push(page);
  }
  const signature=(page,sel)=>page.locator(sel).evaluate(el=>
    [...el.querySelectorAll('use[data-layer=hair],use[data-layer=identity]')].map(use=>use.getAttribute('href')));
  const sonSignature=['#c017-hair-son','#c017-scarf-son'];
  const daughterSignature=['#c017-hair-daughter','#c017-heart-daughter'];
  const [sonMap,daughterMap]=mapKids;
  const mapSignatures=await Promise.all(mapKids.map(page=>signature(page,'#rider .rider-body')));
  ok('C017: every map frame carries only its own child’s hair and marker',
    JSON.stringify(mapSignatures)===JSON.stringify([Array(4).fill(sonSignature).flat(),Array(4).fill(daughterSignature).flat()]),
    JSON.stringify(mapSignatures));

  const motionSample=(page)=>page.locator('#rider .rider-body').evaluate(el=>{
    const animation=el.getAnimations()[0];
    if (!animation) return null;
    animation.pause();
    const duration=animation.effect.getTiming().duration;
    el.style.animation='none';
    const origin=el.getBoundingClientRect();
    el.style.animation='';
    const paused=el.getAnimations()[0];
    paused.pause();
    const points=Array.from({length:16},(_,i)=>{
      paused.currentTime=duration*i/16;
      const bounds=el.getBoundingClientRect();
      return [bounds.left-origin.left,bounds.top-origin.top];
    });
    paused.play();
    return {duration,quarters:[0,4,8,12].map(i=>points[i]),max:Math.max(...points.map(([x,y])=>Math.hypot(x,y)))};
  });
  const [sonMotion,daughterMotion]=await Promise.all(mapKids.map(motionSample));
  const near=(value,expected)=>Math.abs(value-expected)<.001;
  ok('C017: the map idle curves are 1.4-second sway and 0.8-second hop, at most 3 CSS px apart by no more than 1 px',
    sonMotion?.duration===1400&&daughterMotion?.duration===800&&near(sonMotion.max,2)&&near(daughterMotion.max,3)&&
    daughterMotion.max-sonMotion.max<=1&&JSON.stringify(sonMotion.quarters)===JSON.stringify([[-2,0],[0,1],[2,0],[0,1]])&&
    JSON.stringify(daughterMotion.quarters)===JSON.stringify([[0,0],[0,-2],[0,-3],[0,-2]]),
    JSON.stringify({son:sonMotion,daughter:daughterMotion}));

  async function pairCapture(name, images) {
    const comparison=await kids.newPage();
    await comparison.setViewportSize({width:Math.min(1880,images.length*780),height:820});
    await comparison.setContent(`<main style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px;background:#f8efd6;color:#233f3a;font:20px system-ui">${images.map((img,i)=>`<figure style="margin:0;text-align:center"><figcaption>${i===0?'아들':'딸'}</figcaption><img alt="" style="width:100%;max-height:740px;object-fit:contain;image-rendering:pixelated" src="data:image/png;base64,${img.toString('base64')}"></figure>`).join('')}</main>`);
    await comparison.locator('main').screenshot({path:`${kidsOut}/${name}.png`});
    await comparison.close();
  }
  await pairCapture('map-couriers',await Promise.all(mapKids.map(page=>page.locator('#world').screenshot({animations:'disabled'}))));
  for (const [page,slot,item,badge,file] of [
    [sonMap,'coat','p1-03',sonSignature[1],'son-coat'],
    [daughterMap,'hat','p1-01',daughterSignature[1],'daughter-hat']
  ]) {
    await page.click('[data-act=wardrobe]');
    await page.click(`[data-act=gear-tab][data-slot=${slot}]`);
    await page.click(`[data-act=gear][data-id=${item}]`);
    const visible=await page.locator('.gear-preview').evaluate((el,{slot,item,badge})=>{
      const gear=el.querySelector(`use[data-layer=${slot}][href="#c016-${slot}-${item}-0"]`);
      const mark=el.querySelector(`use[data-layer=identity][href="${badge}"]`);
      return !!gear&&!!mark&&!!mark.getBBox().width&&!!(gear.compareDocumentPosition(mark)&Node.DOCUMENT_POSITION_FOLLOWING);
    },{slot,item,badge});
    ok(`C017: ${file} keeps the original marker on top of the selected layer`,visible);
    await page.locator('.wardrobe').screenshot({path:`${kidsOut}/${file}.png`,animations:'disabled'});
    await page.click('#wardrobe .sec[data-act=look-close]');
  }
  await Promise.all(mapKids.map(page=>page.emulateMedia({reducedMotion:'reduce'})));
  const mediaPaused=await Promise.all(mapKids.map(motionSample));
  await Promise.all(mapKids.map(page=>page.emulateMedia({reducedMotion:'no-preference'})));
  await sonMap.click('[data-act=home]');
  const homeMotion=page=>page.locator('.home-courier').evaluateAll(el=>el.map(face=>getComputedStyle(face).animationName));
  const homePlaying=await homeMotion(sonMap);
  await sonMap.click('[data-act=parent]');
  await sonMap.click('[data-act=reduce-motion]');
  await Promise.all(mapKids.map(page=>page.reload()));
  await Promise.all(mapKids.map(async(page,i)=>{
    const child=i===0?'son':'daughter';
    await page.click(`[data-act=pick][data-id=${child}]`);
    await page.waitForSelector('#rider .rider-body');
  }));
  const prefPaused=await Promise.all(mapKids.map(motionSample));
  await sonMap.click('[data-act=home]');
  const homePaused=await homeMotion(sonMap);
  ok('C017: the browser preference and the parent switch both stop either child’s idle movement',
    [...mediaPaused,...prefPaused].every(value=>value===null)&&
    JSON.stringify(homePlaying)===JSON.stringify(['courier-son-idle','courier-daughter-idle'])&&
    JSON.stringify(homePaused)===JSON.stringify(['none','none']));

  const throwImages=[];
  for (const [id,expected] of [['son',sonSignature],['daughter',daughterSignature]]) {
    const throwCtx=await browser.newContext({viewport:{width:1180,height:820}});
    const throwPage=await open(throwCtx,'today=2026-11-18&triage=off&sound=off&seed=9');
    await throwPage.click(`[data-act=pick][data-id=${id}]`);
    await startNode(throwPage,'A1');
    await throwPage.addStyleTag({content:'.thrower { animation:none !important; }'});
    await throwPage.evaluate(()=>{
      window.__cards.run.rng=()=>.99;
      document.querySelector('.act.yes').click();
    });
    await throwPage.waitForSelector('.thrower svg');
    const layers=await signature(throwPage,'.thrower');
    ok(`C017: ${id} keeps identity in the active throwing frame`,JSON.stringify(layers)===JSON.stringify(expected));
    throwImages.push(await throwPage.locator('#app').screenshot({animations:'disabled'}));
    await throwCtx.close();
  }
  await pairCapture('card-couriers',throwImages);
  await kids.close();

  // C-018 wardrobe slots, old device looks, and gifts on the world map.
  const out018='/tmp/c018-screens';
  fs.mkdirSync(out018,{recursive:true});
  const polish=await browser.newContext({viewport:{width:1180,height:820},hasTouch:true});
  const polishPage=await polish.newPage();
  polishPage.on('pageerror',e=>errs.push(String(e)));
  await polishPage.goto(BASE+'?triage=tile&final=off&pin=off&today=2026-11-18&fast=1&nosync=1&sound=off&storm=off');
  await polishPage.waitForSelector('.profiles');
  await polishPage.evaluate(async()=>{
    const {newState}=await import('./js/deck.js'), {ensureMap}=await import('./js/map.js');
    const st=newState('son'), map=ensureMap(st);
    map.at='p1-01';
    for (const id of ['p1-01','p1-02']) map.worlds[id]={castle:'2026-11-17',seen:'2026-11-17',cleared:{},stamps:{}};
    localStorage.setItem('cards.v0.p.son',JSON.stringify(st));
    localStorage.setItem('cards.v0.look.son',JSON.stringify({outfit:'leaf-cap',slots:{
      coat:{id:'leaf-cap',color:0},hat:{id:'p1-01',color:0},bag:{id:'p1-02',color:0}
    }}));
  });
  const legacyHat='[data-act=gear][data-slot=hat][data-id=leaf-cap]';
  await polishPage.click('[data-act=pick][data-id=son]');
  await polishPage.waitForSelector('#rider');
  const beforePolish=await polishPage.evaluate(()=>localStorage.getItem('cards.v0.p.son'));
  await polishPage.click('[data-act=wardrobe]');
  await polishPage.screenshot({path:out018+'/wardrobe-hats.png',animations:'disabled'});
  const migrated=await polishPage.evaluate(before=>{
    const doc=JSON.parse(localStorage.getItem('cards.v0.look.son'));
    return doc.outfit==='default'&&!doc.slots.coat&&doc.slots.hat.id==='leaf-cap'&&doc.slots.bag.id==='p1-02'&&
      localStorage.getItem('cards.v0.p.son')===before;
  },beforePolish);
  await polishPage.click('[data-act=gear][data-slot=hat][data-id=p1-01]');
  await polishPage.reload(); await polishPage.waitForSelector('.profiles');
  await polishPage.click('[data-act=pick][data-id=son]');
  await polishPage.click('[data-act=wardrobe]');
  await polishPage.click(legacyHat);
  ok('C018: an old coat-slot star hat moves to the hat slot, remains earned, and keeps the other slots and child JSON',
    migrated&&await polishPage.locator(legacyHat).getAttribute('aria-pressed')==='true'&&await polishPage.evaluate(before=>
      localStorage.getItem('cards.v0.p.son')===before&&!!document.querySelector('#rider use[data-layer=hat][href="#c016-hat-legacy-leaf-cap-0"]'),beforePolish));

  const slots018={hat:[['leaf-cap','잎사귀 모자',12],['night-cap','밤하늘 모자',240]],
    bag:[['sun-bag','햇살 가방',40],['letter-bag','편지 가방',500]],coat:[['sea-coat','물결 옷',100],['festival-coat','축제 옷',1000]],pet:[]};
  const layout018=[], silhouettes018=[];
  for(const [slot,legacy] of Object.entries(slots018)){
    await polishPage.click(`[data-act=gear-tab][data-slot=${slot}]`);
    const checked=await polishPage.locator('.looks .gear:not([data-id=default])').evaluateAll((buttons,{slot,legacy})=>{
      const starred=buttons.filter(b=>b.querySelector('.star-gift'));
      const locked=buttons.filter(b=>b.disabled);
      const artIds=buttons.every(b=>b.dataset.slot===slot&&(b.dataset.id.startsWith('c023-')?b.querySelector('use').getAttribute('href').startsWith(`#c023-${slot}-`):b.querySelector('use').getAttribute('href').startsWith(slot==='pet'?'#c023-carry-':`#c016-${slot}-`)));   // C-023: the pet slot holds 왕짐; effort hats and coats
      const starNames=starred.length===legacy.length&&legacy.every(([id,name,stars])=>starred.some(b=>b.dataset.id===id&&
        b.querySelector('b').textContent===name&&(!b.disabled||b.querySelector('small').textContent===`별 ${stars}개 모으면 열려요`)));
      const silhouettes=locked.length>0&&locked.every(b=>{
        const drawing=b.querySelector('svg.gear-art'), use=drawing?.querySelector('use');
        if(!use) return false;
        const art=use.getBBox(), view=drawing.viewBox.baseVal;
        return b.classList.contains('silhouette')&&getComputedStyle(b).opacity==='1'&&getComputedStyle(drawing).filter.includes('brightness(0)')&&
          art.width>=10&&art.height>=8&&art.height/art.width>=.25&&art.x>=view.x&&art.y>=view.y&&
          art.x+art.width<=view.x+view.width&&art.y+art.height<=view.y+view.height&&b.querySelector('small').textContent.length>0;
      });
      return {layout:buttons.length===({hat:15,bag:12,coat:14,pet:8})[slot]&&artIds&&starNames,silhouettes};   // C-023: +3 effort hats, +2 coats
    },{slot,legacy});
    layout018.push(checked.layout);silhouettes018.push(checked.silhouettes);
    if(slot==='coat') await polishPage.screenshot({path:out018+'/locked-items.png',animations:'disabled'});
  }
  ok('C018: every wardrobe slot contains only its own item type, and exactly the six legacy items carry star gifts',layout018.every(Boolean),JSON.stringify(layout018));
  ok('C018: every locked item shows a dark, fully framed item-shaped silhouette and its unlock condition',silhouettes018.every(Boolean),JSON.stringify(silhouettes018));

  await polishPage.click('#wardrobe .sec[data-act=look-close]');
  await polishPage.click('[data-act=atlas]');
  await polishPage.screenshot({path:out018+'/world-atlas.png',animations:'disabled'});
  const atlasQuiet=await polishPage.evaluate(()=>{
    const icons=[...document.querySelectorAll('.atlas-stop .atlas-gift')];
    return icons.length===30&&icons.every(icon=>!icon.textContent.trim()&&!!icon.querySelector('use'))&&
      !document.querySelector('.atlas .world-gift')&&!!document.querySelector('.atlas-gift[data-id=p1-01] .gift-check path')&&
      !document.querySelector('.atlas-gift[data-id=p1-04] .gift-check');
  });
  const lockedVillage=polishPage.locator('.wcard[data-id=p1-04]');
  const lockedStill=await lockedVillage.isDisabled();
  const sign=lockedVillage.locator('b');
  await sign.scrollIntoViewIfNeeded();
  const labelPosition=await sign.boundingBox();
  await polishPage.touchscreen.tap(labelPosition.x+labelPosition.width/2,labelPosition.y+labelPosition.height/2);
  const guide=await polishPage.locator('#banner:not([hidden])').textContent();
  await polishPage.click('#banner [data-act=hide]');
  await polishPage.click('.wcard[data-id=p1-02]');
  await polishPage.waitForSelector('#world[data-world=p1-02]');
  const mapGift=await polishPage.locator('.world-gift').evaluate(el=>
    el.textContent.includes('과일 주머니')&&el.querySelector('svg').getBoundingClientRect().height>=2*el.querySelector('span').getBoundingClientRect().height);
  ok('C018: atlas gifts use icons with earned checks, village taps reveal the name, and the world gift is double text height',
    atlasQuiet&&lockedStill&&guide.includes('나무결 모자')&&mapGift);
  await polish.close();

  // C-019 uses a scheduled date at deployment. Exercise both sides of a date
  // on the original app code, substituting only that setting in this browser.
  const cutoff='2026-11-18', previousDay='2026-11-17';
  const tierSource=fs.readFileSync(path.join(__dirname,'../cards/js/main.js'),'utf8');
  const dateSetting=/^const ITEM_TIERS_FROM = (?:null|'\d{4}-\d{2}-\d{2}');$/m;
  if (!dateSetting.test(tierSource)) throw new Error('Could not find the C-019 rollout date setting.');
  const tierCode=tierSource.replace(dateSetting,`const ITEM_TIERS_FROM = '${cutoff}';`);
  const tierOut='/tmp/c019-screens';
  fs.mkdirSync(tierOut,{recursive:true});
  const rewards=await browser.newContext({viewport:{width:1180,height:820},reducedMotion:'no-preference'});
  await rewards.route('**/js/main.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:tierCode}));
  const tierPage=await rewards.newPage();
  tierPage.on('pageerror',e=>errs.push(String(e)));
  const tierTab=slot=>tierPage.click(`[data-act=gear-tab][data-slot=${slot}]`);
  const tierGear=id=>tierPage.locator(`[data-act=gear][data-id=${id}]`);
  const leaveTiers=()=>tierPage.click('#wardrobe .sec[data-act=look-close]');
  async function tierProfile({pid='son',day=cutoff,at='p1-01',castles={},conts={},slots={},stars=0}) {
    await tierPage.goto(BASE+`?triage=tile&final=off&pin=off&today=${day}&nosync=1&sound=off&storm=off`);
    await tierPage.waitForSelector('.profiles');
    await tierPage.evaluate(async({pid,at,castles,conts,slots,stars,day})=>{
      const {newState}=await import('./js/deck.js'), {ensureMap}=await import('./js/map.js');
      const st=newState(pid), map=ensureMap(st);
      map.at=at; map.stars=stars;
      for (const [id,date] of Object.entries(castles)) map.worlds[id]={castle:date,seen:date,cleared:{},stamps:{}};
      map.worlds[at]??={castle:null,seen:day,cleared:{},stamps:{}};
      map.conts=Object.fromEntries(Object.entries(conts).map(([id,castle])=>[id,{castle}]));
      localStorage.setItem(`cards.v0.p.${pid}`,JSON.stringify(st));
      localStorage.setItem(`cards.v0.look.${pid}`,JSON.stringify({outfit:'default',slots}));
    },{pid,at,castles,conts,slots,stars,day});
    await tierPage.click(`[data-act=pick][data-id=${pid}]`);
    await tierPage.waitForSelector(`#world[data-world=${at}]`);
  }
  await tierProfile({day:previousDay,castles:{'p1-01':previousDay}});
  await tierPage.click('[data-act=wardrobe]');
  const beforeCutoff=await tierGear('p1-01').isEnabled()&&await tierGear('c019-h-straw').count()===0;
  await tierProfile({castles:{'p1-01':cutoff}});
  const noFirstWorldGift=await tierPage.locator('.world-gift').count()===0;
  await tierPage.click('[data-act=wardrobe]');
  const zeroHats=await tierPage.locator('.gear[data-rank]:enabled').count()===0;
  await tierTab('bag');
  const zeroBags=await tierPage.locator('.gear[data-rank]:enabled').count()===0;
  await tierTab('coat');
  const zeroCoats=await tierPage.locator('.gear[data-id]:enabled:not([data-id=default])').count()===0;
  await leaveTiers();
  await tierPage.click('[data-act=atlas]');
  const atlasRewards=await tierPage.locator('button.atlas-gift').evaluateAll(icons=>icons.map(icon=>icon.dataset.id));
  await tierProfile({at:'p1-02',castles:{'p1-01':cutoff,'p1-02':cutoff}});
  const secondWorldGift=await tierPage.locator('.world-gift span').textContent();
  await tierPage.click('[data-act=wardrobe]');
  const firstHat=await tierGear('c019-h-straw').isEnabled()&&await tierPage.locator('.gear[data-rank]:enabled').count()===1;
  await tierProfile({at:'p1-08',castles:Object.fromEntries(Array.from({length:8},(_,i)=>[`p1-0${i+1}`,cutoff]))});
  await tierPage.click('[data-act=wardrobe]');
  await tierTab('coat');
  const fieldCoatsLocked=await tierPage.locator('.gear[data-id]:enabled:not([data-id=default])').count()===0;
  ok('C019: the date switches the schedule, the first castle gives nothing, and new field records cannot earn coats',
    beforeCutoff&&noFirstWorldGift&&zeroHats&&zeroBags&&zeroCoats&&firstHat&&fieldCoatsLocked&&secondWorldGift.includes('밀짚 우편모자')&&
    JSON.stringify(atlasRewards)===JSON.stringify(['p1-02','p1-05','p1-08','p2-02','p2-04','p2-06','p2-08','p2-10','p2-12','p2-15','p3-02','p3-04','p3-06','p3-07']));

  await tierProfile({at:'p1-01',castles:{'p1-01':previousDay,'p1-02':previousDay,'p1-03':previousDay,'p1-06':previousDay},stars:3,
    slots:{hat:{id:'p1-01',color:1},bag:{id:'p1-02',color:0},coat:{id:'p1-03',color:0}}});
  const beforeMigration=await tierPage.evaluate(()=>localStorage.getItem('cards.v0.p.son'));
  await tierPage.click('[data-act=wardrobe]');
  const hatMigrated=await tierGear('c019-h-straw').getAttribute('aria-pressed')==='true';
  await tierTab('bag');
  const bagMigrated=await tierGear('c019-b-acorn').getAttribute('aria-pressed')==='true';
  await tierTab('coat');
  const coatsKept=await tierGear('p1-03').getAttribute('aria-pressed')==='true'&&await tierGear('p1-06').isEnabled();
  await tierPage.reload(); await tierPage.waitForSelector('.profiles');
  await tierPage.click('[data-act=pick][data-id=son]'); await tierPage.waitForSelector('#rider');
  const migratedRecord=await tierPage.evaluate(before=>{
    const look=JSON.parse(localStorage.getItem('cards.v0.look.son'));
    return look.slots.hat.id==='c019-h-straw'&&look.slots.hat.color===1&&look.slots.bag.id==='c019-b-acorn'&&look.slots.coat.id==='p1-03'&&
      !!document.querySelector('#rider use[href="#c019-coat-p1-03-0"]')&&localStorage.getItem('cards.v0.p.son')===before;
  },beforeMigration);
  ok('C019: earlier castle dates retain equivalent unlocks and both archived field coats without rewriting child records',
    hatMigrated&&bagMigrated&&coatsKept&&migratedRecord);

  const sky={
    at:'p3-07',stars:40,conts:{c1:previousDay,c2:previousDay},
    castles:Object.fromEntries([[1,8],[2,15],[3,7]].flatMap(([band,count])=>
      Array.from({length:count},(_,i)=>[`p${band}-${String(i+1).padStart(2,'0')}`,cutoff]))),
    slots:{hat:{id:'c019-h-plume',color:0},bag:{id:'c019-b-dawn',color:0},coat:{id:'c019-c-star',color:0}}
  };
  const motionCheck=()=>tierPage.locator('#rider .rider-body .frame:first-child .gear-glint').evaluateAll(frames=>({
    count:frames.length, active:frames.filter(f=>getComputedStyle(f).animationName==='gear-shimmer').length
  }));
  await tierProfile({...sky,pid:'son'});
  const couldMove=await motionCheck();
  const sonIdentity=await tierPage.locator('#rider use[href="#c017-scarf-son"]').count()>0;
  await tierPage.screenshot({path:tierOut+'/sky-son.png'});
  await tierPage.click('[data-act=wardrobe]');
  for (const [slot,file] of [['hat','hats'],['bag','bags'],['coat','coats']]) {
    await tierTab(slot);
    await tierPage.screenshot({path:`${tierOut}/${file}.png`});
  }
  const noEarlySpark=await tierPage.locator('.gear:not([data-rank="3"]) .gear-glint').count()===0;
  await tierProfile({...sky,pid:'daughter'});
  const daughterIdentity=await tierPage.locator('#rider use[href="#c017-heart-daughter"]').count()>0;
  await tierPage.screenshot({path:tierOut+'/sky-daughter.png'});
  await tierPage.emulateMedia({reducedMotion:'reduce'});
  const mediaQuiet=await motionCheck();
  await tierPage.emulateMedia({reducedMotion:'no-preference'});
  await tierPage.click('[data-act=home]'); await tierPage.click('[data-act=parent]');
  await tierPage.click('[data-act=reduce-motion]'); await tierPage.click('[data-act=home]');
  await tierPage.click('[data-act=pick][data-id=daughter]'); await tierPage.waitForSelector('#rider');
  const deviceQuiet=await motionCheck();
  ok('C019: tier-three glints animate only on the eligible gear and stop for either motion preference',
    couldMove.count===6&&couldMove.active===6&&noEarlySpark&&sonIdentity&&daughterIdentity&&
    mediaQuiet.count===6&&mediaQuiet.active===0&&deviceQuiet.count===6&&deviceQuiet.active===0);
  await rewards.close();

  // C-020: exercise the real pacing and first-use screens at an iPad landscape size.
  const firstPlayOut = '/tmp/c020-screens';
  fs.mkdirSync(firstPlayOut, { recursive:true });
  const captureFirstPlay = (page, name) => page.screenshot({ path:path.join(firstPlayOut, name+'.png'), animations:'disabled' });
  const firstPlayCtx = await browser.newContext({ viewport:{ width:1024, height:768 }, hasTouch:true, reducedMotion:'reduce' });
  const pacing = await open(firstPlayCtx, 'today=2026-11-18&triage=off&sound=off&seed=5');
  await pacing.tap('[data-act=pick][data-id=son]');
  await startNode(pacing, 'A1');
  const holdMeaning = async (page, input, name) => {
    const position = () => page.evaluate(() => window.__cards.run?.i);
    const before = await position(), {id} = await cur(page);
    const {form,ko} = WORDS.find(word => word.id === id);
    await page.tap(input);
    await page.waitForSelector('#card.back.learn');
    await sleep(5100);
    const kept = await position() === before && await page.locator('#card.back .ko').textContent() === ko &&
      await page.locator('#card.back .word').textContent() === form && await nextCard(page).isVisible();
    if (name) await captureFirstPlay(page, name);
    await nextCard(page).tap();
    await page.waitForSelector(READY);
    return kept && await position() === before+1;
  };
  const unknownId = (await cur(pacing)).id;
  const unknownHeld = await holdMeaning(pacing, '.act.no', 'unknown-meaning');
  await pacing.evaluate(() => { window.__cards.run.rng = () => 0; });
  await pacing.tap('.act.yes');
  await pacing.waitForSelector('.opt:not([disabled])');
  const wrongHeld = await holdMeaning(pacing, `.opt[data-i="${((await cur(pacing)).ans+1)%3}"]`);
  await pacing.tap('.act.yes');
  await pacing.waitForSelector('.opt:not([disabled])');
  const correctAt = await pacing.evaluate(() => window.__cards.run.i);
  await pacing.tap(`.opt[data-i="${(await cur(pacing)).ans}"]`);
  await pacing.waitForFunction(i => window.__cards.run.i === i+1, correctAt);
  const correctAdvanced = !await nextCard(pacing).count();
  const unknownRecord = (await state(pacing,'son')).words[unknownId];
  await firstPlayCtx.close();

  const hintCtx = await browser.newContext({ viewport:{width:1024,height:768}, hasTouch:true, reducedMotion:'reduce' });
  const hintPage = await open(hintCtx, 'triage=tile&today=2026-11-18&sound=off&seed=31');
  const firstHint = hintPage.getByText('봉투 하나를 골라 눌러 봐!', { exact:true });
  await hintPage.tap('[data-act=pick][data-id=son]');
  await firstHint.waitFor();
  const hintAboveMap = await firstHint.evaluate(el => {
    const box = el.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight && box.bottom <= document.querySelector('#world').getBoundingClientRect().top;
  });
  const choices = await hintPage.locator('#world button.node.open').count();
  await captureFirstPlay(hintPage, 'first-map-hint');
  await hintPage.tap('[data-act=node][data-id=A1]');
  await hintPage.waitForSelector('.twords');
  for (const word of await hintPage.locator('.tw').all()) await word.tap();
  const listNote = await hintPage.locator('#triage-note').evaluate(el => !el.hidden &&
    el.textContent === '고른 단어를 배우고, 아는 단어도 몇 개 확인해요' &&
    el.getBoundingClientRect().top >= document.querySelector('#tgo').getBoundingClientRect().bottom);
  await hintPage.tap('#tgo');
  await hintPage.waitForSelector('.act.see:not([disabled])');
  const taughtHeld = await holdMeaning(hintPage, '.act.see');
  ok('C020: unknown, wrong and first-taught meanings wait 5 seconds and require Next; a correct answer advances by itself',
    unknownHeld && wrongHeld && taughtHeld && correctAdvanced &&
    unknownRecord.st === 'learn' && unknownRecord.miss === '2026-11-18' && unknownRecord.misses === 1 && unknownRecord.lapses === 0);
  await hintPage.reload();
  await hintPage.tap('[data-act=pick][data-id=son]');
  await hintPage.waitForSelector('#world');
  const goneForSon = !await firstHint.count();
  await hintPage.tap('[data-act=home]');
  await hintPage.tap('[data-act=pick][data-id=daughter]');
  await firstHint.waitFor();
  ok('C020: all three envelopes are offered, the list explains its spot checks, and the hint persists only for the unstarted child',
    hintAboveMap && choices === 3 && listNote && goneForSon && await firstHint.isVisible());
  await hintCtx.close();

  const giftCtx = await browser.newContext({ viewport:{width:1024,height:768}, hasTouch:true, reducedMotion:'reduce' });
  const giftPage = await giftCtx.newPage();
  giftPage.on('pageerror', e => errs.push(String(e)));
  await giftPage.goto(BASE+'?triage=tile&final=off&pin=off&today=2026-11-20&sound=off&storm=off&nosync=1&seed=5');
  await giftPage.waitForSelector('.profiles');
  await giftPage.evaluate(async () => {
    const {newState} = await import('./js/deck.js'), {ensureMap} = await import('./js/map.js');
    const s = newState('son'), map = ensureMap(s);
    map.at = 'p1-05';
    map.stars = 40;
    for (const id of ['p1-01','p1-02','p1-03','p1-04']) map.worlds[id] = { castle:'2026-11-19', cleared:{}, stamps:{}, seen:'2026-11-19' };
    for (const tile of window.__cards.ix.byId[map.at].map.nodes) for (const id of tile.words || []) s.words[id] = { st:'done', due:null };
    localStorage.setItem('cards.v0.p.son', JSON.stringify(s));
  });
  await giftPage.tap('[data-act=pick][data-id=son]');
  await giftPage.waitForSelector('#world[data-world=p1-05]');
  await giftPage.tap('#world .node.castle.open');
  await giftPage.waitForSelector(READY);
  const examCount = await giftPage.evaluate(() => window.__cards.run.queue.length);
  for (let i = 0; i < examCount; i++) {
    await giftPage.waitForSelector('.opt:not([disabled])');
    await answer(giftPage,`.opt[data-i="${(await cur(giftPage)).ans}"]`);
  }
  ok('C020: answering all 12 castle cards shows the exact correct/total and no skipped-card copy',
    examCount === 12 && await giftPage.locator('h1').textContent() === '성을 깼어요!' &&
    await giftPage.locator('.result-cards span').textContent() === '뜻을 맞힌 단어' &&
    await giftPage.locator('.result-cards b').textContent() === '12개 / 12' &&
    !/넘긴/.test(await giftPage.locator('.tiles').textContent()));
  await captureFirstPlay(giftPage, 'castle-result');
  const giftLink = giftPage.getByRole('button', { name:'도토리 허리주머니', exact:true });
  const realPreview = await giftLink.locator('use').evaluate(use => !!document.querySelector(use.getAttribute('href')));
  await giftLink.tap();
  const bagTab = giftPage.locator('[data-act=gear-tab][data-slot=bag]');
  const giftCard = giftPage.locator('.gear[data-id=c019-b-acorn]');
  const rightPlace = await bagTab.getAttribute('aria-pressed') === 'true' && await bagTab.getByText('새로').isVisible() &&
    await giftCard.evaluate(el => document.activeElement === el && !el.disabled && el.classList.contains('gift-target')) &&
    await giftCard.getByText('새로').isVisible();
  await captureFirstPlay(giftPage, 'new-gift');
  await giftPage.waitForFunction(() => JSON.parse(localStorage.getItem('cards.v0.seen'))?.son?.viewedGifts?.['c019-b-acorn']);
  await giftPage.getByRole('button',{name:'닫기',exact:true}).last().tap();
  await giftLink.tap();
  ok('C020: a castle links a named gift with matching art to its highlighted wardrobe slot; seen badges clear on revisit',
    realPreview && rightPlace && !await giftCard.getByText('새로').count() && !await bagTab.getByText('새로').count());
  await giftCtx.close();

  const earlyCtx = await browser.newContext({ viewport:{width:1024,height:768}, hasTouch:true });
  const early = await open(earlyCtx, 'triage=tile&today=2026-11-18&sound=off');
  const firstRecords = await early.evaluate(() => {
    const g = window.__cards;
    const son = Object.fromEntries(g.words.slice(0,20).map(({id},i) => [id, {
      st:i === 0 ? 'learn' : 'likely', firstDay:i < 10 ? '2026-11-16' : '2026-11-18',
      ...(i === 0 ? { miss:'2026-11-16', misses:2, lapses:1 } : {})
    }]));
    const daughter = Object.fromEntries(g.words.slice(20,24).map(({id},i) => [id, {
      st:'review', step:0, firstDay:['2026-11-15','2026-11-16','2026-11-18','2026-11-19'][i]
    }]));
    return Object.entries({son,daughter}).map(([id,words]) => {
      const record = JSON.stringify({v:3,id,words,runs:[{day:'2026-11-18',reason:'done'}]});
      localStorage.setItem('cards.v0.p.'+id,record);
      return [id,record];
    });
  });
  await early.reload();
  await early.waitForSelector('.home-goal');
  const sonPanel = early.locator('.profile[data-id=son]');
  ok('C020: first week shows 0 firm, 20 met and +20 new, and the joint target sums only words first seen this week to date',
    await sonPanel.locator('.home-count').textContent() === '공부한 단어 20' &&
    await sonPanel.locator('.home-met').textContent() === '완전히 익힌 단어 0' &&
    await sonPanel.locator('.home-week').textContent() === '이번 주 새 단어 +20 · 완전히 익힌 +0' &&
    /복습에서 다시 맞힌 단어/.test(await early.locator('.home-help').textContent()) &&
    await early.locator('.home-goal').textContent() === '이번 주 둘이 함께 새 단어 +22 / 목표 42' &&
    await early.locator('.office-post use').count() === 2 &&
    await early.evaluate(records => records.every(([id,record]) => localStorage.getItem('cards.v0.p.'+id) === record), firstRecords));
  await captureFirstPlay(early, 'first-week-home');
  await earlyCtx.close();

  // 2026-11-18 user feedback: a title, music from the first touch on the title screen, practice on a cleared tile
  const fbpCtx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const fbp = await open(fbpCtx, 'today=2026-12-01&triage=off&seed=7&fast=1');
  ok('FB1: the title screen has the new title and asks for one tap to start the music',
    (await fbp.textContent('h1')) === '단어 배달부' && !!(await fbp.$('#tapHint')) && (await fbp.title()) === '단어 배달부');
  await fbp.mouse.click(30, 30); await fbp.waitForFunction(() => window.__cards.sound.ctx && !document.querySelector('#tapHint'), null, { timeout: 8000 });
  ok('FB2: the first touch anywhere on the title screen unlocks the sound and starts the title music, before a child is chosen',
    await fbp.evaluate(() => window.__cards.sound.seen.has('scene:' + window.__cards.sound.sceneId) && !!window.__cards.sound.ctx));
  await fbp.goto(BASE + '?set=demo&final=off&pin=off&today=2026-12-01&triage=off&seed=7&fast=1&nosync=1&storm=off&sound=off'); await fbp.waitForSelector('.profiles');   // cards wait for the word sound: no sound from here on
  await fbp.click('[data-act=pick][data-id=son]'); await fbp.waitForSelector('.world');
  await fbp.evaluate(async () => { const { ensureMap } = await import('./js/map.js'); const g = window.__cards; const node = g.ix.byId['d1-01'].map.nodes.find((n) => n.id === 'A1');
    for (const id of node.words) g.st.words[id] = { st: 'review', step: 1, due: '2026-12-05', firstDay: '2026-11-20', lastDay: '2026-11-21', lapses: 0 }; ensureMap(g.st).worlds['d1-01'] ||= { castle: null, cleared: {}, stamps: {}, seen: '2026-11-20' }; ensureMap(g.st).worlds['d1-01'].cleared.A1 = '2026-11-21'; localStorage.setItem('cards.v0.p.son', JSON.stringify(g.st)); });
  await fbp.reload(); await fbp.waitForSelector('.profiles'); await fbp.click('[data-act=pick][data-id=son]'); await fbp.waitForSelector('.world');
  const sched = await fbp.evaluate(() => JSON.stringify(Object.values(window.__cards.st.words).map((r) => [r.st, r.step, r.due])));
  await fbp.click('[data-act=node][data-id=A1]');
  const firstTap = await fbp.evaluate(() => !window.__cards.run && /한 번 더 눌러요/.test(document.querySelector('#msg')?.textContent || ''));
  ok('FB3a: one tap on a cleared tile does not start a replay; it says a second tap practises (user 2026-11-20)', firstTap);
  await fbp.click('[data-act=node][data-id=A1]'); await fbp.waitForSelector(READY, { timeout: 8000 });
  ok('FB3: a second tap on a cleared tile starts a practice run of its words', await fbp.evaluate(() => window.__cards.run && window.__cards.run.queue.every((q) => q.role === 'practice')));
  await play(fbp); await fbp.waitForSelector('.tiles', { timeout: 15000 });
  ok('FB4: after practice the schedule of every word is as it was', await fbp.evaluate((before) => JSON.stringify(Object.values(window.__cards.st.words).map((r) => [r.st, r.step, r.due])) === before, sched));
  // the mail game's mailbox is drawn (its moving box must not share the sprite's id)
  await fbp.evaluate(async () => { const g = window.__cards; const w = g.ix.byId['d1-01']; for (const n of w.map.nodes.filter((x) => x.id === 'C1' || x.id === 'C2')) for (const id of n.words) g.st.words[id] ||= { st: 'review', step: 1, due: '2026-12-05', firstDay: '2026-11-20', lastDay: '2026-11-21', lapses: 0 }; localStorage.setItem('cards.v0.p.son', JSON.stringify(g.st)); });
  await fbp.reload(); await fbp.waitForSelector('.profiles'); await fbp.click('[data-act=pick][data-id=son]'); await fbp.waitForSelector('.world');
  await fbp.click('[data-act=node][data-id=G2]'); await fbp.waitForSelector('.mailtrack .mover');
  ok('FB5: the mail game shows its mailbox (the sprite is drawn, not an empty box)', await fbp.evaluate(() => { const r = document.querySelector('.mailtrack .mover svg').getBoundingClientRect(); const use = document.querySelector('.mailtrack .mover use'); return r.width > 40 && document.querySelectorAll('[id=mailbox]').length === 1 && document.getElementById('mailbox').tagName.toLowerCase() === 'symbol' && !!use; }));
  await fbpCtx.close();

  // GM. the six new playhouse games (docs/MINIGAMES.md): each can be won at levels 1 and 4 (?gtest=type:level, test only);
  // two failures in a row make the next game one level easier
  const gmCtx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  // every tile of the first world has a record, so its playhouses are reachable; no stamp yet (a fresh level, not a challenge)
  const gmReach = () => { const w = window.__cards.ix.byId['d1-01']; const words = {}; for (const n of w.map.nodes) for (const id of n.words || []) words[id] = { st: 'review', step: 1, due: '2026-12-05', firstDay: '2026-11-20', lastDay: '2026-11-21', lapses: 0 };
    localStorage.setItem('cards.v0.p.son', JSON.stringify({ v: 3, id: 'son', words, verify: [], runs: [], log: [], bunches: {}, forms: {} })); };
  const gmWin = async (type, level) => {
    const pg = await open(gmCtx, `today=2026-12-01&triage=off&seed=7&sound=off&fast=1&gtest=${type}:${level}`); const errsBefore = errs.length;
    await pg.evaluate(gmReach); await pg.click('[data-act=pick][data-id=son]'); await pg.waitForSelector('.world'); await pg.click('[data-act=node][data-id=G1]'); await pg.waitForSelector(`.gamebox[data-game="${type}"]`);
    const levelShown = await pg.textContent('#glevel'); const t0 = Date.now();
    while (!(await pg.$('#stampgain')) && Date.now() - t0 < 40000) {
      await pg.evaluate((type) => { const g = window.__cards.game; if (!g) return; const p = g.api.peek(); const q = (s) => document.querySelector(s);
        if (type === 'whack') { for (const [h, kind] of p.up) if (kind === 'bat' || kind === 'armored') { const e = q(`.hole[data-h="${h}"]`); if (e) { e.click(); if (kind === 'armored') e.click(); } } }
        else if (type === 'shell') { if (p.phase === 'pick') for (const b of p.letters) { const e = q(`.shellbox[data-b="${b}"]`); if (e && !e.classList.contains('picked')) e.click(); } }
        else if (type === 'updown') { for (const d of String(p.target)) q(`[data-k="${d}"]`).click(); q('[data-k="확인"]').click(); }
        else if (type === 'simon') { if (p.phase === 'input') for (let i = p.pos; i < p.seq.length; i++) { const e = q(`.sbox[data-s="${p.seq[i]}"]`); if (e) e.click(); } }
        else if (type === 'quick') { if (p.phase === 'go') q(`[data-side="${p.want}"]`).click(); }
        else if (type === 'order') { const e = q(`.ord[data-v="${p.want}"]`); if (e) e.click(); } }, type);
      await pg.waitForTimeout(40);
    }
    const won = /잘 놀았어요/.test((await pg.textContent('h1')) || ''); const clean = errs.length === errsBefore; await pg.close(); return { won, levelShown, clean };
  };
  for (const type of ['whack', 'shell', 'updown', 'simon', 'quick', 'order']) for (const level of [1, 4]) {
    const r = await gmWin(type, level); ok(`GM3: ${type} at level ${level} can be played to a win, with no page error`, r.won && new RegExp(`${level}단계`).test(r.levelShown) && r.clean, JSON.stringify(r));
  }
  const gmFail = await open(gmCtx, 'today=2026-12-01&triage=off&seed=7&sound=off&fast=1&gtest=quick:3'); await gmFail.evaluate(gmReach); await gmFail.click('[data-act=pick][data-id=son]'); await gmFail.waitForSelector('.world');
  for (let k = 0; k < 2; k++) { await gmFail.click(k ? '[data-act=game-again]' : '[data-act=node][data-id=G1]'); await gmFail.waitForSelector('.gamebox[data-game=quick]'); await gmFail.waitForSelector('#stampgain', { timeout: 30000 }); }
  const failText = await gmFail.textContent('#stampgain'); await gmFail.click('[data-act=game-again]'); await gmFail.waitForSelector('#glevel');
  ok('GM4: two failures in a row: the end screen says so and the next game is one level easier; nothing is stamped', /한 단계 쉬워져요/.test(failText) && /2단계 · 한 단계 쉽게/.test(await gmFail.textContent('#glevel')) && !(await state(gmFail, 'son'))?.map?.worlds?.['d1-01']?.stamps?.G1, failText);
  await gmCtx.close();

  // FN. the last gate of a castle (docs/MINIGAMES.md 7): exam, then hangman (world) or crossword (continent)
  const fnCtx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const fnSetup = (cont) => { const g = window.__cards; const words = {}; const ws = {}; const rec = { st: 'done', due: null, firstDay: '2026-11-20', lastDay: '2026-11-21', lapses: 0 };
    for (const w of cont ? g.ix.continents[0].worlds : [g.ix.byId['d1-01']]) { for (const n of w.map.nodes) for (const id of n.words || []) words[id] = { ...rec }; for (const h of w.sideActivities || []) for (const t of h.tiles) for (const id of t.words) words[id] = { ...rec };
      ws[w.id] = { castle: cont ? '2026-11-25' : null, cleared: {}, stamps: {}, seen: '2026-11-20' }; }
    localStorage.setItem('cards.v0.p.son', JSON.stringify({ v: 3, id: 'son', words, verify: [], runs: [], log: [], bunches: {}, forms: {}, map: { stars: 0, items: { shield: 0, flame: 0 }, bag: null, keys: cont ? 2 : 0, best: 0, worlds: ws, conts: {}, at: 'd1-01', bat: { fill: 0, cap: 80, met: [], last: null } } })); };
  const fnExam = async (pg) => { await pg.waitForSelector(READY); for (let k = 0; k < 80 && await pg.evaluate(() => !!(window.__cards.run && window.__cards.run.current)); k++) { await pg.evaluate(() => { const g = window.__cards; const it = g.run.current; const n = document.querySelector('[data-act=next]'); if (n) return n.click(); const o = [...document.querySelectorAll('.opt:not([disabled])')]; if (o.length && it.options) o[it.options.findIndex((x) => x.id === it.id)].click(); }); await pg.waitForTimeout(20); } };
  const fn = await open(fnCtx, 'today=2026-12-01&triage=off&seed=7&sound=off&fast=1&final=on'); await fn.evaluate(fnSetup, false);
  await fn.click('[data-act=pick][data-id=son]'); await fn.waitForSelector('.world'); await fn.click('[data-act=node][data-id=castle]'); await fnExam(fn); await fn.waitForSelector('#finalnext');
  const fnS1 = await state(fn, 'son');
  ok('FN1: a passed castle exam gives no key yet: it keeps the right answers and points to the last gate', /성 시험 통과/.test(await fn.textContent('h1')) && !fnS1.map.worlds['d1-01'].castle && fnS1.map.worlds['d1-01'].exam.words.length >= 8 && fnS1.map.keys === 0);
  await fn.click('.go'); await fn.waitForSelector('.finalbox[data-final="hangman"]');
  const hw = await fn.evaluate(() => window.__cards.game.api.peek());
  ok('FN2: the hangman word is one of the exam\'s right answers, letters only, 4+ letters (5+ when there is one)', (await fn.evaluate((ids) => ids.map((id) => window.__cards.byId[id].form.toLowerCase()), fnS1.map.worlds['d1-01'].exam.words)).includes(hw.word) && /^[a-z]{4,}$/.test(hw.word), hw.word);
  const wrongL = 'zqxjvkwy'.split('').filter((c) => !hw.word.includes(c));
  const hearNone = !(await fn.$('[data-say]')); for (const c of wrongL.slice(0, 4)) await fn.click(`[data-key="${c}"]`);
  const nearEnd = await fn.evaluate(() => ({ hear: !!document.querySelector('[data-say]'), close: !!document.querySelector('.danger.close'), scared: !!document.querySelector('.danger use[href="#face-scared"]') }));
  await fn.click(`[data-key="${wrongL[4]}"]`); const lastChance = !!(await fn.$('[data-say]'));   // the listen comes only at the last chance (user 2026-11-20)
  await fn.click('[data-say]'); const hearAfter = !!(await fn.$('[data-say]'));
  ok('FN2b: no listen button at first or with two chances left (the picture warns, the courier is scared); at the last chance the word can be heard once', hearNone && !nearEnd.hear && nearEnd.close && nearEnd.scared && lastChance && !hearAfter, JSON.stringify({ nearEnd, lastChance }));
  for (const c of wrongL.slice(5, 6)) await fn.click(`[data-key="${c}"]`);
  await fn.waitForSelector('[data-act=final-practice]');
  const fnS2 = await state(fn, 'son'); const lostId = Object.keys(fnS2.words).find((id) => fnS2.words[id].misses && fnS2.words[id].miss === '2026-12-01');
  ok('FN3: six wrong letters lose the letter: a bat comes (the courier looks sad), the word gets its "not known" record only, the castle is still not passed', /박쥐가 나타났어요/.test(await fn.textContent('h1')) && !!(await fn.$('.final-bat use[href="#face-sad"]')) && !!lostId && fnS2.words[lostId].st === 'done' && !fnS2.map.worlds['d1-01'].castle, lostId);
  await fn.click('[data-act=final-practice]'); await fn.waitForSelector(READY); await play(fn); await fn.waitForSelector('.tiles');
  const fnS3 = await state(fn, 'son');
  ok('FN4: the bat practice changes no schedule; its end screen leads back to the last gate', JSON.stringify(Object.values(fnS3.words).map((r) => [r.st, r.due])) === JSON.stringify(Object.values(fnS2.words).map((r) => [r.st, r.due])) && /마지막 관문 다시/.test(await fn.textContent('.go')));
  await fn.click('.go'); await fn.waitForSelector('.finalbox[data-final="hangman"]');
  const hw2 = await fn.evaluate(() => window.__cards.game.api.peek()); for (const c of [...new Set(hw2.word)]) await fn.click(`[data-key="${c}"]`);
  await fn.waitForSelector('#keygain'); const fnS4 = await state(fn, 'son');
  ok('FN5: spelling the word passes the castle: key, next world open, the exam no longer pending', /성을 깼어요/.test(await fn.textContent('h1')) && fnS4.map.worlds['d1-01'].castle === '2026-12-01' && fnS4.map.keys === 1);
  const fc = await open(fnCtx, 'today=2026-12-01&triage=off&seed=7&sound=off&fast=1&final=on'); await fc.evaluate(fnSetup, true);
  await fc.click('[data-act=pick][data-id=son]'); await fc.waitForSelector('.world'); await fc.click('[data-act=atlas]'); await fc.waitForSelector('.wcard.finale.open'); await fc.click('.wcard.finale[data-id="d1"]');
  await fnExam(fc); await fc.waitForSelector('#finalnext'); await fc.click('.go'); await fc.waitForSelector('.finalbox');
  const kindC = await fc.getAttribute('.finalbox', 'data-final');
  if (kindC === 'crossword') { const p = await fc.evaluate(() => window.__cards.game.api.peek()); for (let i = 0; i < p.entries.length; i++) { await fc.click(`[data-clue="${i}"]`); for (const ch of p.entries[i].word) await fc.click(`[data-key="${ch}"]`); } await fc.click('[data-check]'); }
  else { for (let k = 0; k < 3; k++) { const p = await fc.evaluate(() => window.__cards.game && window.__cards.game.api.peek()); if (!p) break; for (const c of [...new Set(p.word)]) { if (await fc.$(`[data-key="${c}"]:not([disabled])`)) await fc.click(`[data-key="${c}"]`); } } }
  await fc.waitForFunction(() => /큰 성을 깼어요/.test(document.querySelector('h1').textContent), null, { timeout: 15000 }); const fcS = await state(fc, 'son');
  ok('FN6: the continent castle ends with a crossword (or three hangman words); typing each word from its clue wins and opens the next continent', fcS.map.conts.d1.castle === '2026-12-01', kindC);
  await fnCtx.close();

  // DV. developer playground (parent screen): any game at any level, the castle word games, any world; children untouched
  const dvCtx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const dv = await open(dvCtx, 'today=2026-12-01&triage=off&seed=7&sound=off&fast=1&final=on', true);
  await dv.click('[data-act=pick][data-id=son]'); await dv.waitForSelector('.world'); await dv.click('[data-act=home]'); await dv.waitForSelector('.profiles');
  const dvKids = await dv.evaluate(() => [localStorage.getItem('cards.v0.p.son'), localStorage.getItem('cards.v0.p.daughter')]);
  await dv.click('[data-act=parent]'); await dv.click('[data-act=dev]'); await dv.waitForSelector('.devgames');
  ok('DV1: the playground lists every game with levels 1-5', (await dv.$$('[data-act=dev-game]')).length === 40);
  await dv.click('[data-act=dev-game][data-type=shell][data-level="5"]'); await dv.waitForSelector('.gamebox[data-game=shell]');
  ok('DV2: a game starts at the chosen level', /5단계 · 놀이터/.test(await dv.textContent('#glevel')));
  await dv.click('[data-act=dev]'); await dv.click('[data-act=dev-hang]'); await dv.waitForSelector('.finalbox[data-final=hang]');
  const dvWord = await dv.evaluate(() => window.__cards.game.api.peek().word);
  // Hangman hints open late (user 2026-11-20): nothing until 3 chances are left, a little at 3, all at 2; one listen at the last.
  const clueNow = () => dv.evaluate(() => { const c = document.querySelector('.hclue'); return { stage: c.dataset.stage, meaning: c.querySelector('b').textContent, hear: !!c.querySelector('.hear-once') }; });
  const misses = [...'zqxjvkwy'].filter((c) => !dvWord.includes(c));
  const press = async (n) => { for (const c of misses.splice(0, n)) await dv.click(`[data-key="${c}"]`); };
  await press(2); const clue4 = await clueNow();
  await press(1); const clue3 = await clueNow();
  await press(1); const clue2 = await clueNow();
  await press(1); const clue1 = await clueNow();
  ok('DV3b: hangman shows no meaning with 4 chances left, a little at 3, all at 2, and the one-time listen only at the last chance',
    clue4.stage === '0' && clue4.meaning === '???' && !clue4.hear && clue3.stage === '1' && /○/.test(clue3.meaning) && !clue3.hear &&
    clue2.stage === '2' && !/○/.test(clue2.meaning) && clue2.meaning !== '???' && !clue2.hear && clue1.hear, JSON.stringify({ clue4, clue3, clue2, clue1 }));
  for (const c of [...new Set(dvWord)]) await dv.click(`[data-key="${c}"]`);
  await dv.waitForFunction(() => /관문을 넘었어요/.test(document.querySelector('h1').textContent));
  ok('DV3: a world\'s hangman can be played straight from the playground', /^[a-z]{4,}$/.test(dvWord), dvWord);
  await dv.click('[data-act=dev]'); await dv.selectOption('#dev-goto', 'd2-01'); await dv.check('#dev-all'); await dv.click('[data-act=dev-world]'); await dv.waitForSelector('#world[data-world="d2-01"]');
  ok('DV4: jumping to a later world opens its map with earlier castles passed; with "all villages" its castle is open', /open/.test(await dv.$eval('.node.castle', (e) => e.className)));
  await dv.click('.page.map > .back'); await dv.waitForSelector('.devgames'); ok('DV4b: the back button of a playground world returns to the playground', true);
  // C-023: every 왕짐 can be tried in the playground; a 왕짐 and a bag can be worn together (user 2026-11-20, second decision).
  await dv.selectOption('#dev-goto', 'd2-01'); await dv.click('[data-act=dev-world]'); await dv.waitForSelector('#rider');
  await dv.click('[data-act=wardrobe]'); await dv.click('[data-act=gear-tab][data-slot=pet]');
  const dvCarries = await dv.locator('.looks .gear:not([data-id=default]):not([disabled])').evaluateAll(b => b.map(x => x.dataset.id));
  // C-023 first hats and coats: playground only until their way to open is chosen; worn as layers (a coat may have a back layer)
  await dv.click('[data-act=gear-tab][data-slot=hat]'); await dv.click('[data-act=gear][data-slot=hat][data-id=c023-hat-fish]');
  await dv.click('[data-act=gear-tab][data-slot=coat]'); await dv.click('[data-act=gear][data-slot=coat][data-id=c023-coat-map]');
  const dvGear = await dv.evaluate(() => !!document.querySelector('#rider use[data-layer=hat][href="#c023-hat-fish-0"]') &&
    !!document.querySelector('.gear-preview use[data-layer=hat][href="#c023-hat-fish-0"]') && !!document.querySelector('.gear-preview use[data-layer=coat][href="#c023-coat-map-0"]') &&   // the wardrobe preview wears it too !!document.querySelector('#rider use[data-layer=coat-back][href="#c023-coat-map-back-0"]') &&
    !!document.querySelector('#rider use[data-layer=coat][href="#c023-coat-map-0"]') && !!document.querySelector('[data-act=gear][data-id=c023-coat-office]:not([disabled])'));
  await dv.click('[data-act=gear][data-slot=coat][data-id=default]'); await dv.click('[data-act=gear-tab][data-slot=hat]'); await dv.click('[data-act=gear][data-slot=hat][data-id=default]');
  await dv.click('[data-act=gear-tab][data-slot=pet]');
  await dv.click('[data-act=gear-tab][data-slot=bag]'); await dv.click('[data-act=gear][data-slot=bag][data-id=sun-bag]');
  await dv.click('[data-act=gear-tab][data-slot=pet]'); await dv.click('[data-act=gear][data-slot=pet][data-id=w-octopus]');
  const dvCarryOn = await dv.evaluate(() => { const l = JSON.parse(localStorage.getItem('cards.v0.look.dev')).slots;
    return l.bag.id === 'sun-bag' && l.pet.id === 'w-octopus' && !!document.querySelector('#rider use[href="#c023-carry-octopus-back-0"]') && !!document.querySelector('#rider use[data-layer=bag][href*="sun-bag"]'); });
  await dv.click('[data-act=gear-tab][data-slot=bag]'); await dv.click('[data-act=gear][data-slot=bag][data-id=default]');
  const dvBagOn = await dv.evaluate(() => { const l = JSON.parse(localStorage.getItem('cards.v0.look.dev')).slots;
    return l.bag === null && l.pet.id === 'w-octopus' && !!document.querySelector('#rider use[data-layer=carry-back]'); });
  ok('DV C023: the playground offers all eight 왕짐 and the new hats and coats; a 왕짐 and a bag are worn together and taking the bag off keeps the 왕짐',
    dvCarries.length === 8 && dvCarries.every(id => id.startsWith('w-')) && dvCarryOn && dvBagOn && dvGear, JSON.stringify({ dvCarries, dvCarryOn, dvBagOn, dvGear }));
  await dv.click('#wardrobe .sec[data-act=look-close]'); await dv.click('.page.map > .back'); await dv.waitForSelector('.devgames');
  await dv.waitForTimeout(1200);
  const dvServer = await dv.evaluate(async () => (await fetch('api/doc/p.dev')).status);
  ok('DV5: children\'s records are untouched and the playground record never reaches the Mac server', JSON.stringify(await dv.evaluate(() => [localStorage.getItem('cards.v0.p.son'), localStorage.getItem('cards.v0.p.daughter')])) === JSON.stringify(dvKids) && dvServer === 404, String(dvServer));
  await dvCtx.close();

  // PN. the parent screen's 4-digit lock (user request 2026-11-19): set twice, then asked; stored as a hash on this device only
  const pnCtx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const pn = await open(pnCtx, 'today=2026-12-01&seed=7&sound=off&fast=1&pin=on');
  const pinType = async (code) => { for (const d of code) await pn.click(`[data-act=pin][data-k="${d}"]`); };
  await pn.click('[data-act=parent]'); await pn.waitForSelector('.page.pin');
  ok('PN1: the first time, the parent screen asks for a new code and shows no records', /새 암호/.test(await pn.textContent('h1')) && !(await pn.$('#nm-son')));
  await pinType('1234'); await pinType('1235'); const mism = await pn.textContent('#pinmsg'); await pinType('1234'); await pinType('1234'); await pn.waitForSelector('#nm-son');
  const pinStored = await pn.evaluate(() => localStorage.getItem('cards.v0.pin'));
  ok('PN2: the code is set only when typed twice the same; it is kept as a hash, not the digits', /달라요/.test(mism) && !!pinStored && !pinStored.includes('1234'), pinStored);
  await pn.click('[data-act=home]'); await pn.click('[data-act=parent]'); await pn.waitForSelector('.page.pin');
  await pinType('0000'); const wrongMsg = await pn.textContent('#pinmsg'); const stillLocked = !(await pn.$('#nm-son'));
  await pinType('1234'); await pn.waitForSelector('#nm-son');
  ok('PN3: after the first screen it asks again: a wrong code keeps it closed, the right one opens it (and the playground inside)', /달라요/.test(wrongMsg) && stillLocked && !!(await pn.$('[data-act=dev]')));
  await pn.click('[data-act=home]'); await pn.click('[data-act=parent]'); for (let k = 0; k < 5; k++) await pinType('9999'); await pinType('1');
  ok('PN4: five wrong codes in a row make it wait 30 seconds', /잠시 뒤에/.test(await pn.textContent('#pinmsg')));
  await pnCtx.close();

  // IT. the map names its dressing-up button and explains the item bag (user 2026-11-20)
  const itCtx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const itp = await open(itCtx, 'today=2026-12-01&triage=off&seed=7&sound=off&fast=1'); await itp.click('[data-act=pick][data-id=son]'); await itp.waitForSelector('.world');
  const itBtn = await itp.textContent('.wardrobe-btn'); const itLabels = await itp.$$eval('.item-what', (e) => e.map((x) => x.textContent).join('|')); await itp.click('[data-act=items-help]'); await itp.waitForSelector('#baghow:not([hidden])');
  const itHelp = await itp.textContent('#baghow'); await itp.click('.wardrobe-btn'); await itp.waitForSelector('#wardrobe');
  ok('IT1: the map has a "꾸미기" button (with the next gift) that opens dressing-up, and "아이템 가방 ?" says how items are earned and used', /꾸미기/.test(itBtn) && /다음 선물|모두 열었/.test(itBtn) && /얻는 법/.test(itHelp) && /쓰는 법/.test(itHelp) && itLabels === '틀려도 연속 정답 유지|보스 타격 2배' && /아이템 가방/.test(await itp.textContent('.bag-title')), itBtn + ' ' + itLabels);
  await itCtx.close();

  // PO. the world's post office (user request 2026-11-18): the world's words 10 at a time before any tile run; tapped = can read
  const poCtx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const po = await open(poCtx, 'today=2026-12-01&seed=7&sound=off&fast=1'); await po.click('[data-act=pick][data-id=son]'); await po.waitForSelector('.letters');
  const page1 = await po.$$eval('.letter', (bs) => bs.map((b) => b.dataset.id)); const fitsPO = (p) => p.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.querySelector('#sortgo').getBoundingClientRect().bottom <= innerHeight);
  const landPO = await fitsPO(po); await po.setViewportSize({ width: 768, height: 950 }); const portPO = await fitsPO(po); await po.setViewportSize({ width: 1180, height: 820 });
  ok('PO1: a new world opens at its post office: 10 envelopes with spellings only, no run; it fits in landscape and portrait', page1.length === 10 && !(await po.$('.run, #app img.px, #app .emoji')) && /우체국/.test(await po.textContent('.post-head')) && landPO && portPO, `${page1.length} ${landPO} ${portPO}`);
  await po.click(`.letter[data-id="${page1[0]}"]`); await po.click(`.letter[data-id="${page1[1]}"]`); await po.click(`.letter[data-id="${page1[1]}"]`);
  ok('PO2: tapping an envelope marks it "can read" and tapping again unmarks it; the two counts follow', await po.textContent('#bin-k') === '1' && await po.textContent('#bin-l') === '9' && await po.$eval(`.letter[data-id="${page1[0]}"]`, (b) => b.getAttribute('aria-pressed') === 'true'));
  await po.click('[data-act=today]'); await po.waitForSelector('.world');
  const dockPO = await po.textContent('.dockbtn.post'); await po.click('[data-act=node][data-id=A1]'); await po.waitForSelector('.letters');
  ok('PO3: back on the map nothing was saved; the dock shows the letters left, and a tile leads back to the post office', /우체국 편지 \d+/.test(dockPO) && !(await state(po, 'son'))?.words?.[page1[0]], dockPO);
  const knownPO = []; let guardPO = 0;
  while (await po.$('[data-act=sortgo]') && guardPO++ < 30) { const ids = await po.$$eval('.letter', (bs) => bs.map((b) => b.dataset.id)); for (const id of ids.slice(0, 4)) { await po.click(`.letter[data-id="${id}"]`); knownPO.push(id); } await po.click('[data-act=sortgo]'); await po.waitForSelector('.letters, .world'); }
  const stPO = await state(po, 'son'); const wsPO = Object.values(stPO.map.worlds).find((w) => w.sorted);
  ok('PO4: after the last page the map says so; tapped words are passed (silver, no date, a tile bunch), the others have no record', await po.$('.world') && /모두 나눴어요/.test(await po.textContent('#msg')) && knownPO.every((id) => stPO.words[id]?.st === 'likely' && stPO.words[id].due === null && !!stPO.words[id].bunch) && Object.keys(stPO.words).length === knownPO.length && !(await po.$('.dockbtn.post')), `${knownPO.length} pages ${guardPO} sorted ${wsPO && wsPO.sorted}`);
  await po.click('[data-act=node][data-id=A1]'); await po.waitForSelector(READY);
  const qPO = await po.evaluate(() => window.__cards.run.queue.map((q) => ({ role: q.role, taught: !!q.taught, kept: !!q.kept })));
  ok('PO5: a tile run teaches its new words (no "know?") and mixes in two checks of passed words', qPO.some((q) => q.role === 'new') && qPO.filter((q) => q.role === 'new').every((q) => q.taught) && qPO.filter((q) => q.role === 'spot' && q.kept).length === 2, JSON.stringify(qPO.map((q) => q.role + (q.taught ? '*' : '') + (q.kept ? '+' : ''))));
  await play(po); await po.waitForSelector('.tiles'); await toMap(po);
  ok('PO6: the tile is cleared and no post office comes back for the world', (await nodeStatus(po, 'A1')) === 'cleared' && !(await po.$('.letters')));
  await poCtx.close();

  // C-022. Use the real catalogue and a review run opened from its map button.
  const formCtx = await browser.newContext({ viewport:{width:1180,height:820}, reducedMotion:'reduce' });
  const formPage = await formCtx.newPage();
  formPage.on('pageerror', e => errs.push(String(e)));
  const formScreens = '/tmp/c022-screens';
  fs.mkdirSync(formScreens,{recursive:true});
  const shotForm = name => formPage.screenshot({path:path.join(formScreens,name+'.png'), animations:'disabled'});
  const mode = () => formPage.locator('#card').getAttribute('data-prompt');
  const visibleChoices = () => formPage.locator('.opt').allTextContents();
  const answerRight = async () => answer(formPage,`.opt[data-i="${(await cur(formPage)).ans}"]`);
  async function reviewFixture(forms, turn, known = []) {
    await formPage.goto(BASE+'?today=2026-11-20&nosync=1&triage=off&storm=off&sound=off&seed=47');
    await formPage.waitForSelector('.profiles');
    await formPage.evaluate(async ({forms,turn,known}) => {
      const { newState } = await import('./js/deck.js');
      const g = window.__cards, s = newState('son');
      s.runs = Array.from({length:turn}, (_,i) => ({ day:'2026-11-01', n:i+1, reason:'left' }));
      for (const form of known) s.words[g.byForm.get(form).id] = { st:'done', due:null, misses:2, miss:'2026-11-02', lapses:1 };
      for (const [i,form] of forms.entries()) {
        const word = g.byForm.get(form);
        if (!word) throw Error('Missing fixture word '+form);
        s.words[word.id] = { st:'review', step:2, due:`2026-11-${String(20-i).padStart(2,'0')}`,
          firstDay:'2026-10-01', lastDay:'2026-10-13', miss:'2026-10-01', misses:2, lapses:1 };
      }
      localStorage.setItem('cards.v0.p.son',JSON.stringify(s));
    },{forms,turn,known});
    await formPage.click('[data-act=pick][data-id=son]');
    await formPage.click(`[data-act=node][data-id=${forms.length>=8 ? 'monster' : 'review'}]`);
    await formPage.waitForSelector(READY);
  }
  // The number of ordinary cards between new formats comes from the game (study_prompts.js, 4 since 2026-11-20).
  await formPage.goto(BASE+'?today=2026-11-20&nosync=1&triage=off&storm=off&sound=off&seed=47'); await formPage.waitForSelector('.profiles');
  const GAP = await formPage.evaluate(async () => (await import('./js/study_prompts.js')).ORIGINALS_BETWEEN_PROMPTS);
  const warmupAll = ['apple','dog','garden','table','chair','bird'];
  const warmup = warmupAll.slice(0,GAP);
  const rest = [...warmupAll.slice(GAP),'river','frog','snake','window','desk','house','tree'];
  async function warmupRounds() {
    const played = [];
    for (let i=0;i<GAP;i++) { played.push(await mode()); await answerRight(); }
    return played;
  }

  await reviewFixture([...warmup,'bread',...rest],0);
  const rhythm = await warmupRounds();
  const englishChoices = await visibleChoices();
  const startMeaning = await formPage.textContent('#word');
  const heardBefore = await formPage.locator('[data-act=hear]').count();
  const firstMode = await mode();
  await shotForm('meaning-to-word');
  await answerRight();
  while (!await formPage.locator('.tiles').count()) {
    rhythm.push(await mode());
    await answerRight();
  }
  const reverseRecords = await state(formPage,'son');
  const sequence = [...rhythm.slice(0,GAP), firstMode, ...rhythm.slice(GAP)];
  const promptAt = sequence.map((x,i) => x==='original' ? -1 : i).filter(i => i >= 0);
  ok('C022: GAP originals before a reverse check; every other new card stays at least GAP originals away, with the same 14 reviews',
    firstMode==='meaning-to-word' && startMeaning==='빵' && englishChoices.includes('bread') &&
    englishChoices.length===3 && englishChoices.every(c=>/^[a-z]+$/i.test(c)) && heardBefore===0 &&
    promptAt[0]===GAP && promptAt.every((p,k) => !k || p - promptAt[k-1] > GAP) && reverseRecords.runs.at(-1).reviews===14 &&
    reverseRecords.runs.at(-1).cards===14, JSON.stringify({GAP,sequence}));

  await reviewFixture([...warmup,'lend',...rest],1,['borrow']);
  await warmupRounds();
  const pairId = (await cur(formPage)).id;
  const borrowId = await formPage.evaluate(() => window.__cards.byForm.get('borrow').id);
  const beforePair = (await state(formPage,'son')).words;
  const pairShown = await mode()==='similar-words' && await formPage.textContent('#word')==='빌려주다' &&
    JSON.stringify((await visibleChoices()).sort())==='["borrow","lend"]' && await formPage.locator('[data-act=hear]').count()===0;
  await shotForm('similar-words');
  await formPage.getByRole('button',{name:'borrow',exact:true}).click();
  await formPage.waitForSelector('.card.back.learn');
  const pairBack = await formPage.textContent('#card');
  const afterPair = (await state(formPage,'son')).words;
  const pairRecord = (await state(formPage,'son')).log.at(-1);
  ok('C022: the contrast card shows both meanings and grades only the scheduled word using the old miss rule',
    pairShown && pairBack.includes('lend') && pairBack.includes('빌려주다') &&
    pairBack.includes('borrow · 빌리다') && JSON.stringify(beforePair[borrowId])===JSON.stringify(afterPair[borrowId]) &&
    afterPair[pairId].miss==='2026-11-20' && afterPair[pairId].misses===3 && afterPair[pairId].lapses===2 &&
    afterPair[pairId].due==='2026-11-21');
  await nextCard(formPage).click();
  await formPage.waitForSelector(READY);
  ok('C022: when the contrasting word has no record the ordinary card remains and the contrast word is not learned by implication',
    await (async () => {
      await reviewFixture([...warmup,'lend',...rest],1);
      await warmupRounds();
      return await mode()==='original' && !(await state(formPage,'son')).words[borrowId];
    })());

  await reviewFixture([...warmup,'light',...rest],3);
  await warmupRounds();
  const contextId = (await cur(formPage)).id;
  const contextShown = await mode()==='sentence-meaning' && await formPage.textContent('#word')==='I light a candle.' &&
    await formPage.textContent('#word mark')==='light' && (await visibleChoices()).includes('불을 붙이다');
  await shotForm('sentence-meaning');
  const stepBefore = (await state(formPage,'son')).words[contextId].step;
  await formPage.getByRole('button',{name:'불을 붙이다',exact:true}).click();
  await formPage.waitForSelector('.card.back.ok');
  const feedback = await formPage.textContent('.study-example');
  await formPage.waitForFunction((n) => window.__cards.run.i===n, GAP+1);
  ok('C022: the sentence highlights the catalogue sense, shows its meaning after the right choice and then moves on automatically',
    contextShown && feedback==='I light a candle.' && (await state(formPage,'son')).words[contextId].step===stepBefore+1 &&
    await mode()==='original');
  const contextRecord = (await state(formPage,'son')).log.at(-1);
  const newFormatRecords = [reverseRecords.log[GAP], pairRecord, contextRecord];
  ok('C022 R2: only new-form answers persist fmt and all three values match the displayed form',
    reverseRecords.log.slice(0,GAP).length===GAP && reverseRecords.log.slice(0,GAP).every(r=>!Object.hasOwn(r,'fmt')) &&
    newFormatRecords.every((r,i)=>r?.fmt===['meaning-to-word','similar-words','sentence-meaning'][i]));
  ok('C022 R3: delayed pronunciation is logged as after, not the parent mute override',
    newFormatRecords.every(r=>r?.sound==='after') && reverseRecords.log.slice(0,GAP).every(r=>r.sound!=='after'));

  const wordFits = () => formPage.locator('#word').evaluate(word => {
    const range=document.createRange();
    range.selectNodeContents(word);
    return { lines:range.getClientRects().length, size:parseFloat(getComputedStyle(word).fontSize), over:word.scrollWidth>word.clientWidth };
  });
  const layouts = [];
  for (const form of ['classification','responsibility','parent-teacher conference']) {
    await formPage.setViewportSize({width:1180,height:820});
    await reviewFixture([form],0);
    const wide = await wordFits();
    await formPage.setViewportSize({width:650,height:820});
    await formPage.waitForFunction(() => innerWidth===650);
    const small = await wordFits();
    layouts.push(wide.lines===1 && wide.size>=28 && !wide.over && small.lines===1 && small.size>=28 && !small.over);
  }
  await shotForm('long-expression');
  await formPage.setViewportSize({width:360,height:800});
  await formPage.waitForFunction(() => document.querySelector('#word').classList.contains('wrap-word'));
  const wrapped = await wordFits();
  ok('C022: long real spellings fit on one line on Mac-sized viewports and wrap only when the 28px minimum cannot fit',
    layouts.every(Boolean) && wrapped.size===28 && wrapped.lines>1 && !wrapped.over);
  await reviewFixture([...warmup,'bread',...rest], 0);
  for (const [width, height] of [[1024,768],[768,1024]]) {
    await formPage.setViewportSize({width,height});
    const fits = await formPage.evaluate(() => {
      const rect = el => el.getBoundingClientRect();
      const card = rect(document.querySelector('#card')), road = rect(document.querySelector('.delivery-road'));
      const choices = [...document.querySelectorAll('.act.opt')].map(rect);
      const expectedWidth = (Math.min(900,innerWidth) - 40 - 24) / 3;
      return card.width === 600 && card.height === 380 && road.bottom <= card.top - 8 && choices.length === 3 &&
        choices.every((c,i) => c.top >= card.bottom + 8 && c.bottom <= innerHeight && c.left >= 0 && c.right <= innerWidth &&
          c.height >= 100 && Math.abs(c.width - expectedWidth) < 1 && (!i || choices[i-1].right <= c.left));
    });
    ok(`C024: card and choices retain size and clearance at ${width}x${height}`, fits);
  }
  await warmupRounds();
  const specialCard = await formPage.evaluate(()=>({
    id:window.__cards.run.current.id, mode:document.querySelector('#card').dataset.prompt
  }));
  await reviewFixture([...warmup,'bread',...rest], 0);
  await formPage.evaluate(id=>{ window.__cards.thief.pending.add(id); window.__cards.thief.stolen=1; },specialCard.id);
  await warmupRounds();
  ok('C024 thief: a returning C022 card keeps its special format and ordinary controls',
    specialCard.mode!=='original' && await mode()===specialCard.mode &&
    await formPage.locator('#actions .opt').count()>0 && await formPage.locator('.bat-chase').count()===0);
  await answerRight();
  ok('C024 thief: the ordinary C022 answer also returns a pending letter',
    /되찾았어요/.test(await formPage.textContent('.thief-status')));
  await reviewFixture([...warmup,'bread',...rest], 0);
  const badgeSteps = [];
  for (let count=1; count<=11; count++) {
    await answerRight();
    const badge = await formPage.locator('#combo').evaluate(el=>({
      id:el.querySelector('.road-badge use')?.getAttribute('href'), label:el.querySelector('.road-badge')?.getAttribute('aria-label'), text:el.textContent,
    }));
    badgeSteps.push([3,5,10].includes(count) ? badge.id==='#c024-combo-'+count && badge.label==='연속 '+count :
      !badge.id && (count<2 || badge.text==='연속 '+count));
  }
  ok('C024: real streaks show 3, 5, 10 badges and keep the count between milestones', badgeSteps.every(Boolean));
  ok('C024: reduced motion updates position with no travel, walking or flag animation',
    await formPage.evaluate(()=>parseFloat(document.querySelector('.road-rider').style.left)>0 &&
      [...document.querySelectorAll('.delivery-road *')].every(el=>getComputedStyle(el).animationName==='none' && getComputedStyle(el).transitionDuration==='0s') &&
      getComputedStyle(document.querySelector('.road-flag .spr+.spr')).opacity==='0'));
  await formCtx.close();

  const exampleBoxes = page=>page.locator('#card').evaluate(async card=>{
    // The existing card entrance translates the entire card for 180ms.
    await Promise.allSettled(card.getAnimations().map(animation=>animation.finished));
    return [card,...document.querySelectorAll('.act.opt')].map(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return [x,y,width,height];
    });
  });
  const tryExample=async(page,sentence,word)=>{
    const toggle=page.getByRole('button',{name:'예문 보기'});
    const hint=page.locator('#card-example');
    if(!await hint.isHidden()) return false;
    await toggle.click();
    return await hint.isVisible() && await hint.getAttribute('lang')==='en' &&
      await hint.textContent()===sentence && await hint.locator('mark').textContent()===word &&
      !/[가-힣]/.test(await hint.textContent()) &&
      await page.getByRole('button',{name:'예문 접기'}).getAttribute('aria-expanded')==='true';
  };
  const thiefCtx = await browser.newContext({viewport:{width:1024,height:768},hasTouch:true,reducedMotion:'reduce'});
  const chase = await open(thiefCtx,'today=2026-11-12&triage=off&seed=9&sound=off&fast=1');
  const thiefShots = '/tmp/c024-thief-screens';
  fs.mkdirSync(thiefShots,{recursive:true});
  const chaseShot = async (name) => {
    for (const [width,height] of [[1024,768],[768,1024]]) {
      await chase.setViewportSize({width,height});
      await chase.screenshot({path:`${thiefShots}/${name}-${width}x${height}.png`,animations:'disabled'});
    }
  };
  const answerUntil = async selector => {
    for (let i=0;i<70;i++) {
      await chase.waitForSelector(READY);
      if (await chase.locator(selector).count()) return;
      const it=await cur(chase);
      if (!it) break;
      await answer(chase,it.form==='check'||it.verifying?`.opt[data-i="${it.ans}"]`:'.act.yes');
    }
    throw Error('Chase fixture did not reach '+selector);
  };
  const reachChase = async (capture) => {
    await chase.click('[data-act=pick][data-id=son]');
    await startNode(chase,'A1');
    await chase.click('[data-act=no]');
    await chase.locator('#card.back').waitFor();
    if (capture) ok('C024 thief: an honest unknown schedules practice without stealing a letter',
      await chase.locator('.road-thief').isHidden() && (await chase.textContent('.thief-status'))==='');
    await nextCard(chase).click();
    await chase.waitForSelector(READY);
    await chase.evaluate(()=>{
      const run=window.__cards.run;
      const rng=run.rng;
      run.rng=()=>0;
      document.querySelector('.act.yes').click();
      run.rng=rng;
    });
    const missed = await cur(chase);
    await chase.locator(`.opt[data-i="${(missed.ans+1)%3}"]`).tap();
    await chase.locator('#card.back').waitFor();
    if (capture) ok('C024 thief: a missed verification with a same-run retry puts one bat on the road',
      await chase.locator('.road-thief').isVisible() && await chase.textContent('.thief-status')==='되찾을 편지 1');
    if (capture) await chaseShot('miss');
    await nextCard(chase).click();
    await chase.waitForSelector(READY);
    await answer(chase,'.act.no');
    // C-024 review: "알아요" on the relearn cards of the missed word keeps the letter for the meaning check (the chase).
    let relearnYes=0;
    for (let i=0;i<70;i++) {
      await chase.waitForSelector(READY);
      if (await chase.locator('.bat-chase').count()) break;
      const it=await cur(chase);
      if (!it) throw Error('Missing chase for '+missed.id);
      if (it.id===missed.id && it.form!=='check' && !it.verifying) relearnYes++;
      await answer(chase,it.form==='check'||it.verifying?`.opt[data-i="${it.ans}"]`:'.act.yes');
    }
    if (capture) ok('C024 thief: "알아요" on the relearn cards does not take the letter back; the chase still comes',
      relearnYes>0 && await chase.locator('.bat-chase').count()===1 && await chase.textContent('.thief-status')==='되찾을 편지 1', 'relearnYes='+relearnYes);
    return missed;
  };
  const missed = await reachChase(true);
  const replay = await cur(chase);
  ok('C024 thief: three bat choices use the original labels, indices and species',
    replay?.id===missed.id && await chase.evaluate(()=>{
      const options=window.__cards.run.current.options;
      const choices=[...document.querySelectorAll('#card .opt')];
      return choices.length===3 && choices.every((button,i)=>+button.dataset.i===i && button.textContent===options[i].ko &&
        !!button.querySelector('use[href="#bat-a"]') && !!button.querySelector('use[href="#c024-sealed-letter"]')) &&
        !document.querySelector('#actions .opt');
    }));
  for (const [width,height] of [[1024,768],[768,1024]]) {
    await chase.setViewportSize({width,height});
    ok(`C024 thief: all three bat buttons fit within the card at ${width}x${height}`,await chase.evaluate(()=>{
      const bounds=document.querySelector('.bat-chase').getBoundingClientRect();
      return bounds.bottom<=innerHeight && [...document.querySelectorAll('.bat-chase .opt')].every(button=>{
        const box=button.getBoundingClientRect();
        return box.left>=bounds.left && box.right<=bounds.right && box.top>=bounds.top && box.bottom<=bounds.bottom;
      });
    }));
  }
  ok('C024 thief: reduced motion keeps the letter bat still',
    await chase.locator('.bat-chase .letter-bat .spr').first().evaluate(e=>getComputedStyle(e).animationName==='none') &&
    await chase.locator('.thief-flight').isHidden());
  const chaseBoxes=await exampleBoxes(chase);
  ok('C025 examples: the bat chase opens a hint without moving the three bats',
    await tryExample(chase,'A frog caught a fly with its tongue.','frog') &&
    isDeepStrictEqual(chaseBoxes,await exampleBoxes(chase)));
  await chase.locator('.example-toggle').click();
  await chaseShot('chase');
  // Answer normally once, then use the same saved fixture to answer the same in-card option.
  const rect = await chase.locator('.bat-chase').boundingBox();
  const fixture = await chase.evaluate(()=>{
    const g=window.__cards, run=g.run;
    const expected=Object.create(Object.getPrototypeOf(run));
    Object.assign(expected,structuredClone(Object.fromEntries(Object.entries(run).filter(([key])=>!['now','rng'].includes(key)))));
    expected.now=()=>Date.parse('2026-11-12T10:00:00Z');
    expected.rng=()=>.5;
    expected.pick(run.current.options.findIndex(o=>o.id===run.current.id));
    return { event:expected.s.log.at(-1), word:expected.s.words[run.current.id], stars:expected.stats.stars };
  });
  await chase.locator(`#card .opt[data-i="${replay.ans}"]`).tap();
  const actual = await chase.evaluate(id=>({ event:window.__cards.st.log.at(-1),word:window.__cards.st.words[id],stars:window.__cards.run?.stats.stars ?? window.__cards.st.runs.at(-1).stars }),replay.id);
  delete actual.event.t; delete fixture.event.t; delete actual.event.ms; delete fixture.event.ms;
  delete actual.word.at; delete fixture.word.at;
  ok('C024 thief: a correct bat uses Run.pick records and recovers the same letter', !!rect &&
    isDeepStrictEqual(actual,fixture) && await chase.locator('.thief-status').evaluate(e=> /되찾았어요/.test(e.textContent)) &&
    await chase.locator('.road-thief').isHidden());
  await chaseShot('recovered');
  await answerUntil('.tiles');
  ok('C024 thief: completion shows one reply and recovered count with map action ready',
    await chase.locator('.run-reply .reply-picture').count()===1 &&
    await chase.locator('.run-reply').textContent()==='되찾은 편지 1/1' &&
    await chase.locator('.page .go').isEnabled() &&
    await chase.locator('.run-reply').evaluate(e=>getComputedStyle(e).animationName==='none'));
  await chaseShot('reply');
  await chase.goto(BASE+'?set=demo&today=2026-11-12&triage=off&seed=9&sound=off&fast=1&nosync=1&storm=off');
  await chase.waitForSelector('.profiles');
  await chase.evaluate(async()=>{
    const {newState}=await import('./js/deck.js');
    localStorage.setItem('cards.v0.p.son',JSON.stringify(newState('son')));
  });
  await reachChase(false);
  const retry = await cur(chase);
  await chase.locator(`#card .opt[data-i="${(retry.ans+1)%3}"]`).tap();
  await chase.locator('#card.back.learn').waitFor();
  ok('C024 thief: a wrong bat escapes, keeps the letter pending and reveals the ordinary meaning',
    /박쥐가 도망갔어요.*되찾을 편지 1/.test(await chase.textContent('.thief-status')) &&
    /이 뜻이에요/.test(await chase.textContent('#card.back')) && await nextCard(chase).isEnabled());
  await nextCard(chase).click();
  await answerUntil('.tiles');
  ok('C024 thief: an unrecovered letter has no penalty and is counted once in the reply',
    await chase.locator('.run-reply').textContent()==='되찾은 편지 0/1' && await chase.locator('.page .go').isEnabled());
  await thiefCtx.close();

  // C024 fever and chests use the real review queue and ordinary option indices.
  const eventCtx = await browser.newContext({viewport:{width:1024,height:768},reducedMotion:'reduce'});
  const eventShots = '/tmp/c024-fever-screens';
  fs.mkdirSync(eventShots,{recursive:true});
  const eventPage = await eventCtx.newPage();
  eventPage.on('pageerror',e=>errs.push(String(e)));
  await eventPage.goto(BASE+'?today=2026-11-20&triage=off&sound=off&seed=47&nosync=1&storm=off');
  await eventPage.waitForSelector('.profiles');
  const eventFixture = async (kind='monster', costume=false) => {
    if (!await eventPage.locator('.profiles').count()) {
      await eventPage.reload();
      await eventPage.waitForSelector('.profiles');
    }
    await eventPage.evaluate(async ({kind,costume})=>{
      const g=window.__cards, {newState}=await import('./js/deck.js'), record=newState('son');
      const {ensureMap}=await import('./js/map.js');
      if (costume) {
        ensureMap(record).bought={'c023-hat-fish':{day:'2026-11-19',price:1500},'w-letter':{day:'2026-11-19',price:1}};
        localStorage.setItem('cards.v0.look.son',JSON.stringify({
          slots:{hat:{id:'c023-hat-fish',color:0},pet:{id:'w-letter',color:0}}
        }));
      }
      const words=g.words.filter(w=>w.ko && w.track!=='sight').slice(0,14);
      if (kind!=='A1') for (const w of words) record.words[w.id]={st:'review',step:2,due:'2026-11-20'};
      if(kind==='bat') {
        Object.assign(ensureMap(record).bat,{fill:40,met:words.map(w=>w.id)});
      }
      localStorage.setItem('cards.v0.p.son',JSON.stringify(record));
    },{kind,costume});
    await eventPage.click('[data-act=pick][data-id=son]');
    await eventPage.waitForSelector('.world');
    await startNode(eventPage,kind);
  };
  const eventPick = async (right=true) => {
    const it=await cur(eventPage);
    await answer(eventPage,`.opt[data-i="${right?it.ans:(it.ans+1)%3}"]`);
  };
  const eventShot = (name,width,height) => eventPage.screenshot({path:`${eventShots}/${name}-${width}x${height}.png`,animations:'disabled'});
  const captureSizes = async name => {
    for(const [width,height] of [[1024,768],[768,1024]]){
      await eventPage.setViewportSize({width,height});
      await eventShot(name,width,height);
    }
  };
  const warmFever = async () => {
    for(let i=0;i<5;i++)await eventPick();
  };
  await eventFixture();
  await warmFever();
  ok('C024 events: five correct answers light fever and the sky stays outside the card',
    await eventPage.textContent('#fever-status')==='피버 1/3 · 별 ×2' &&
    await eventPage.locator('.fever-sky').isVisible() && await eventPage.locator('#card .fever-sky').count()===0);
  await captureSizes('start');
  if (!await eventPage.locator('.fever-shot').count()) await eventPick();
  ok('C024 events: fever monsters are from this world and carry the ordinary labels and indices',
    await eventPage.evaluate(()=>{
      const g=window.__cards, choices=[...document.querySelectorAll('.fever-shot .opt')];
      return choices.length===3 && choices.every((el,i)=>
        el.textContent===g.run.current.options[i].ko && +el.dataset.i===i &&
        g.world.bossSprites.includes(el.querySelector('.fever-target use').getAttribute('href').slice(1)));
    }));
  for(const [width,height] of [[1024,768],[768,1024]]){
    await eventPage.setViewportSize({width,height});
    ok(`C024 events: all fever choices fit within the card at ${width}x${height}`,await eventPage.evaluate(()=>{
      const card=document.querySelector('.fever-shot').getBoundingClientRect();
      return [...document.querySelectorAll('.fever-shot .opt')].every(el=>{
        const bounds=el.getBoundingClientRect();
        return bounds.left>=card.left && bounds.right<=card.right && bounds.top>=card.top && bounds.bottom<=card.bottom &&
          document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2)?.closest('button')===el;
      });
    }));
    await eventShot('fever',width,height);
  }
  const feverBoxes=await exampleBoxes(eventPage);
  ok('C025 examples: the fever card opens a hint without moving the three monsters',
    await tryExample(eventPage,'I share a desk with my classmate at school.','classmate') &&
    isDeepStrictEqual(feverBoxes,await exampleBoxes(eventPage)));
  await eventPage.locator('.example-toggle').click();
  const baseAnswer=await cur(eventPage);
  await eventPick();
  ok('C024 events: a monster answer records the same card through Run.pick and reduced motion is still',
    await eventPage.evaluate(id=>{
      const {st}=window.__cards, row=st.log.at(-1), hit=document.querySelector('.event-hit');
      return row.id===id && row.ok && row.verified && row.said==='know' && !row.fmt &&
        hit && getComputedStyle(hit).animationName==='none' && getComputedStyle(document.querySelector('.event-shot')).visibility==='hidden';
    },baseAnswer.id));
  while(await eventPage.evaluate(()=>window.__cards.events.feverLeft>0)) await eventPick();
  const earned=await eventPage.evaluate(()=>window.__cards.events.bonus.feverStars);
  while(await eventPage.evaluate(()=>!!window.__cards.run)) await eventPick();
  await eventPage.waitForSelector('.tiles');
  ok('C024 events: all three fever wins add the second share to result stars without saving event fields',
    earned===9 && await eventPage.evaluate(()=>{
      const g=window.__cards,r=g.st.runs.at(-1);
      const extra=18+g.events.bonus.chestStars;
      return g.st.map.stars===r.stars*2+extra && document.querySelector('.event-stars').textContent.includes('+'+extra) &&
        Object.keys(r).every(key=>!key.startsWith('event'));
    }));
  await captureSizes('result');

  await eventFixture();
  await warmFever();
  await eventPick(false);
  ok('C024 events: a wrong answer ends fever and returns to the usual cards',
    await eventPage.locator('.fever-active').count()===0 && await eventPage.locator('.fever-shot').count()===0);

  await eventFixture();
  await eventPage.evaluate(()=>{
    const g=window.__cards;
    g.thief.pending.add(g.run.queue[5].id);
  });
  await warmFever();
  // The C-022 check can be the first of the three; use the next ordinary card for this comparison.
  if(!await eventPage.locator('.bat-chase').count()){
    await eventPage.evaluate(()=>window.__cards.thief.pending.add(window.__cards.run.queue[window.__cards.run.i+1].id));
    await eventPick();
  }
  const beforeChase=await eventPage.evaluate(()=>window.__cards.events.feverLeft);
  ok('C024 events: a pending letter outranks fever and still occupies one of its three cards',
    await eventPage.locator('.bat-chase').count()===1 && await eventPage.locator('.fever-shot').count()===0 &&
    await (async()=>{
      await eventPick();
      return await eventPage.evaluate(left=>window.__cards.events.feverLeft===left-1,beforeChase);
    })());

  for(const [result,random] of [['star',.70],['shield',.05],['wrong',.70]]){
    await eventFixture();
    // A forced threshold lets each outcome be checked on the same ordinary second card.
    await eventPage.evaluate(value=>{const events=window.__cards.events;events.stageAt=1;events.nextStage='chest';events.random=()=>value;},random);
    await eventPick();
    const closed=await eventPage.locator('.chest-card use[href="#c024-chest-closed"]').count()===1;
    if(result==='star') await captureSizes('closed');
    if(result==='wrong'){
      const it=await cur(eventPage);
      await eventPage.click(`.opt[data-i="${(it.ans+1)%3}"]`);
      await eventPage.locator('#card.back.learn').waitFor();
      ok('C024 events: wrong treasure stays unopened and pays nothing', closed &&
        await eventPage.locator('.study-event-fx').textContent()==='' &&
        await eventPage.evaluate(()=>window.__cards.events.bonus.chestStars===0 && !window.__cards.events.bonus.items.length));
      continue;
    }
    await eventPick();
    const openArt=await eventPage.locator('.study-event-fx use[href="#c024-chest-open"]').count()===1 &&
      await eventPage.locator(`.study-event-fx use[href="#c024-loot-${result}"]`).count()===1;
    if(result==='star')await captureSizes('open');
    await eventPage.click('[data-act=quit]');
    await eventPage.waitForSelector('.tiles');
    ok(`C024 events: a correct chest opens and settles its ${result} reward`, closed && openArt &&
      (result==='star' ? /\+3/.test(await eventPage.textContent('.event-stars')) :
        await eventPage.evaluate(()=>window.__cards.st.map.items.shield===1 && /방패 버섯/.test(document.querySelector('.page').textContent))));
  }

  await eventFixture();
  await eventPage.evaluate(()=>{
    const {events,run}=window.__cards;
    events.stageAt=run.queue.length-1;
    events.nextStage='chest';
    events.feverStarts=2;
    events.random=()=>.70;
  });
  while(await eventPage.evaluate(()=>!!window.__cards.run)) await eventPick();
  ok('C024 events: a chest on the last card opens on the result without blocking the next action',
    await eventPage.locator('.study-event-fx use[href="#c024-chest-open"]').count()===1 &&
    await eventPage.locator('.page .go').isEnabled());

  await eventFixture('bat');
  for(let i=0;i<10;i++)await eventPick();
  ok('C024 events: the forced bat test has no fever or chest',
    await eventPage.locator('.event-hud,.fever-shot,.chest-card,.choice-stage').count()===0 &&
    await eventPage.evaluate(()=>window.__cards.events===null && window.__cards.run.combo>=5));
  const stageShots='/tmp/c024-stage-screens';
  fs.mkdirSync(stageShots,{recursive:true});
  const openStage=async kind=>{
    await eventFixture('monster',true);
    await eventPage.evaluate(roll=>{
      const events=window.__cards.events;
      events.stageAt=1;
      events.random=()=>roll;
    },kind==='mole'?.5:.9);
    await eventPick();
    await eventPage.locator(`.stage-${kind} .opt:enabled`).first().waitFor();
  };
  const pickStage=async right=>{
    const it=await cur(eventPage), chosen=right?it.ans:(it.ans+1)%3;
    const expected=await eventPage.evaluate(index=>{
      const {run,events}=window.__cards, expected=Object.create(Object.getPrototypeOf(run));
      Object.assign(expected,structuredClone(Object.fromEntries(Object.entries(run).filter(([key])=>!['now','rng'].includes(key)))));
      expected.now=()=>Date.parse('2026-11-20T10:00:00Z');
      expected.rng=()=>.5;
      expected.pick(index);
      return {event:expected.s.log.at(-1),word:expected.s.words[run.current.id],stars:expected.stats.stars,bonus:events.bonus};
    },chosen);
    await eventPage.locator(`#card .opt[data-i="${chosen}"]`).click();
    const actual=await eventPage.evaluate(id=>{
      const {st,run,events}=window.__cards;
      return {event:st.log.at(-1),word:st.words[id],stars:run.stats.stars,bonus:events.bonus};
    },it.id);
    for (const record of [expected,actual]) {
      delete record.event.t; delete record.event.ms; delete record.word.at;
    }
    return isDeepStrictEqual(actual,expected);
  };
  const stageAnim=async time=>eventPage.locator('.stage-reaction').evaluate((el,time)=>{
    for (const animation of el.getAnimations({subtree:true})) {
      if (animation.effect.getTiming().iterations===Infinity) continue;
      animation.pause();
      animation.currentTime=time;
    }
  },time);
  for(const [width,height] of [[1024,768],[768,1024]]) {
    await eventPage.setViewportSize({width,height});
    await eventPage.emulateMedia({reducedMotion:'no-preference'});
    const captureStage=name=>eventPage.screenshot({path:`${stageShots}/${name}-${width}x${height}.png`});
    for(const kind of ['mole','roof']) {
      await openStage(kind);
      await sleep(width===1024 ? 1600 : 610);
      ok(`C024 stages: ${kind} has the same three labels, order and tappable bounds at ${width}x${height}`,
        await eventPage.evaluate(kind=>{
          const g=window.__cards, card=document.querySelector('.choice-stage'), bounds=card.getBoundingClientRect();
          const buttons=[...card.querySelectorAll('.opt')];
          const species=['bell','stack','elbow'];
          return buttons.length===3 && buttons.every((el,i)=>{
            const r=el.getBoundingClientRect();
            const art=kind==='mole' ? el.querySelector('use[href="#mailbox"]') && el.querySelector('use[href="#bat-a"]')
              : el.querySelector(`use[href="#c024-chimney-${species[i]}"]`);
            return art && +el.dataset.i===i && el.textContent.trim()===g.run.current.options[i].ko &&
              r.left>=bounds.left && r.right<=bounds.right && r.top>=bounds.top && r.bottom<=bounds.bottom &&
              document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===el;
          }) && !!document.querySelector('#actions [data-i="-1"]');
        },kind));
      await captureStage(kind+'-entry');
      const same=await pickStage(true);
      ok(`C024 stages: ${kind} correct tap matches ordinary scoring and advances at ${width}x${height}`,
        same && await eventPage.locator(`.stage-reaction.${kind}.right`).count()===1 &&
        await eventPage.locator('.act.opt:enabled').first().isVisible() &&
        await eventPage.locator(kind==='mole'?'.stage-reaction .caught .mole-stars':'.stage-reaction .roof-jump').count()===1);
      if (kind==='roof') {
        await stageAnim(230);
        await sleep(190);
        await captureStage('roof-jump');
        ok(`C024 stages: roof uses the equipped hat and royal luggage during the jump at ${width}x${height}`,
          await eventPage.locator('.stage-reaction .roof-courier use[href="#c023-hat-fish-0"]').count()===1 &&
          await eventPage.locator('.stage-reaction .roof-courier use[href="#c023-carry-letter-back-0"]').count()===1);
      } else {
        await stageAnim(180);
        await sleep(190);
        await captureStage('mole-hit');
      }
      await openStage(kind);
      const wrong=await pickStage(false);
      await eventPage.locator('#card.back.learn').waitFor();
      ok(`C024 stages: ${kind} wrong tap matches ordinary recording and shows the meaning at ${width}x${height}`,
        wrong && await nextCard(eventPage).isEnabled() && await eventPage.locator('#card.back .ko').isVisible() &&
        await eventPage.locator(kind==='mole'?'.stage-reaction .miss .bat-tongue':'.stage-reaction .roof-return').count()===1);
      await stageAnim(kind==='mole'?150:690);
      await captureStage(kind+'-miss');
      await nextCard(eventPage).click();
      await eventPage.locator(READY).first().waitFor();
    }
  }
  await eventPage.emulateMedia({reducedMotion:'reduce'});
  for(const kind of ['mole','roof']) {
    await openStage(kind);
    const stillAndReady=()=>eventPage.locator(`.stage-${kind}`).evaluate(el=>
      el.getAnimations({subtree:true}).length===0 && el.querySelectorAll('.opt:enabled').length===3 &&
      [...el.querySelectorAll('.mole-pop,.chimney,.roof-courier')].every(target=>getComputedStyle(target).opacity==='1'));
    const immediately=await stillAndReady();
    await sleep(1500);
    const waiting=await stillAndReady();
    await pickStage(true);
    ok(`C024 stages: ${kind} choices persist, with stationary art and feedback in reduced motion`,
      immediately && waiting && await eventPage.locator('.stage-reaction').evaluate(el=>el.getAnimations({subtree:true}).length===0));
  }

  await eventFixture('monster');
  while(await eventPage.locator('#card[data-prompt="original"]').count()) await eventPick();
  const variantTurn=await eventPage.evaluate(()=>window.__cards.run.stats.cards);
  await eventFixture('monster');
  await eventPage.evaluate(turn=>{
    const events=window.__cards.events;
    events.stageAt=turn;
    events.feverStarts=2;
  },variantTurn);
  for(let i=0;i<variantTurn;i++) await eventPick();
  ok('C024 stages: a due scene is skipped for a C-022 card',
    await eventPage.locator('.study-variant').count()===1 && await eventPage.locator('.choice-stage,.chest-card').count()===0 &&
    await eventPage.evaluate(()=>window.__cards.events.stageAt===window.__cards.run.stats.cards));

  await eventPage.goto(BASE+'?set=demo&today=2026-11-20&triage=off&sound=off&seed=47&nosync=1&storm=off');
  await eventPage.waitForSelector('.profiles');
  await eventFixture('A1');
  while ((await cur(eventPage)).form==='check') await eventPick();
  await eventPage.evaluate(()=>{
    const g=window.__cards, original=g.run.rng;
    g.events.stageAt=0;
    g.run.rng=()=>{g.run.rng=original;return 0;};
  });
  const firstMeet=await cur(eventPage);
  ok('C024 stages: a due scene is skipped on a first meeting and its verification',
    firstMeet.role==='new' && await eventPage.locator('.choice-stage,.chest-card').count()===0 &&
    await (async()=>{
      await eventPage.locator('.act.yes').click();
      return await eventPage.locator('.opt').count()===3 && await eventPage.locator('.choice-stage,.chest-card').count()===0;
    })());
  await eventCtx.close();

  const exampleCtx=await browser.newContext({viewport:{width:1024,height:768},reducedMotion:'reduce'});
  const ex=await exampleCtx.newPage();
  ex.on('pageerror',error=>errs.push(String(error)));
  const exampleScreens='/tmp/c025-screens';
  fs.mkdirSync(exampleScreens,{recursive:true});
  await ex.goto(BASE+'?today=2026-11-20&triage=off&storm=off&sound=off&nosync=1');
  await ex.waitForSelector('.profiles');
  const startExampleReview=async form=>{
    await ex.evaluate(async form=>{
      const {newState}=await import('./js/deck.js');
      const rec=newState('son'), g=window.__cards;
      const id=g.words.find(w=>w.form===form).id;
      rec.words[id]={st:'review',step:2,due:'2026-11-20'};
      localStorage.setItem('cards.v0.p.son',JSON.stringify(rec));
    },form);
    await ex.click('[data-act=pick][data-id=son]');
    await startNode(ex,'review');
  };
  await startExampleReview('look for');
  for (const [width,height] of [[1024,768],[768,1024]]) {
    await ex.setViewportSize({width,height});
    const shot=stage=>ex.screenshot({path:`${exampleScreens}/${stage}-${width}x${height}.png`,animations:'disabled'});
    await shot('front-closed');
    const before=await exampleBoxes(ex);
    const saved=await state(ex,'son');
    ok(`C025 examples: English hint opens without moving the card or answers at ${width}x${height}`,
      await tryExample(ex,'We look for shells along the beach.','look for') &&
      isDeepStrictEqual(await exampleBoxes(ex),before) &&
      isDeepStrictEqual(saved,await state(ex,'son')));
    await shot('front-open');
    await ex.locator('.example-toggle').click();
    ok(`C025 examples: close hides the hint and updates its accessible state at ${width}x${height}`,
      await ex.locator('#card-example').isHidden() &&
      await ex.getByRole('button',{name:'예문 보기'}).getAttribute('aria-expanded')==='false');
  }
  const wrong=await cur(ex);
  await ex.click(`.opt[data-i="${(wrong.ans+1)%3}"]`);
  await ex.locator('#card.back').waitFor();
  ok('C025 examples: the answer side shows the same English hint while Next stays ready',
    await tryExample(ex,'We look for shells along the beach.','look for') && await nextCard(ex).isEnabled());
  for(const [width,height] of [[1024,768],[768,1024]]) {
    await ex.setViewportSize({width,height});
    await ex.screenshot({path:`${exampleScreens}/back-${width}x${height}.png`,animations:'disabled'});
  }

  await ex.reload();
  await ex.waitForSelector('.profiles');
  await startExampleReview('parent-teacher conference');
  const longHint=ex.locator('#card-example');
  await ex.locator('.example-toggle').click();
  ok('C025 examples: a long example wraps inside the card clear of the answers',await longHint.evaluate(el=>{
    const hint=el.getBoundingClientRect(), card=el.closest('.card').getBoundingClientRect();
    const buttons=[...document.querySelectorAll('.opt')].map(b=>b.getBoundingClientRect());
    return el.clientHeight>parseFloat(getComputedStyle(el).lineHeight)+10 &&
      hint.left>=card.left && hint.right<=card.right && hint.bottom<card.bottom &&
      buttons.length===3 && buttons.every(box=>box.top>=hint.bottom);
  }));
  const plainExample=await open(exampleCtx,'today=2026-11-12&triage=off&sound=off&seed=9');
  await plainExample.click('[data-act=pick][data-id=daughter]');
  await startNode(plainExample,'A1');
  ok('C025 examples: the first meeting opens the example without a time limit or a grade',
    await tryExample(plainExample,'A butterfly landed on the yellow flower.','butterfly') &&
    await plainExample.evaluate(()=>window.__cards.run.stats.cards===0 && !!document.querySelector('.act.yes:not([disabled])')));
  await answer(plainExample,'.act.no');
  for(let i=0;i<10;i++){
    await plainExample.waitForSelector(READY);
    if(!await plainExample.locator('.example-toggle').count()) break;
    const card=await cur(plainExample);
    await answer(plainExample,card.form==='check'||card.verifying?`.opt[data-i="${card.ans}"]`:'.act.no');
  }
  ok('C025 examples: a card with no example has no button or empty panel',
    await plainExample.evaluate(()=>{
      const g=window.__cards;
      return g.run?.current && !g.examples[g.run.current.id] && !document.querySelector('.example-toggle,#card-example');
    }));
  await exampleCtx.close();

  // C-026: play with a synthetic word record through the same playhouse and stamp path as a child.
  const packingIds = ['W0502:기본:cake:1', 'W0413:기본:box:1', 'E176:기본:next to:1', 'E175:기본:in front of:1'];
  const riverIds = ['W0434:기본:bridge:1', 'W0325:기본:bell:1', 'W3888:기본:tower:1'];
  const missionCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
  const missionPage = async (type, ids) => {
    const pg = await open(missionCtx, `gtest=${type}:1&today=2026-12-01&triage=off&sound=off&seed=7&fast=1`);
    await pg.evaluate(gmReach);
    await pg.evaluate((ids) => {
      const key = 'cards.v0.p.son', st = JSON.parse(localStorage.getItem(key));
      for (const id of ids) st.words[id] = { st: 'review', step: 2, due: '2026-12-05', lapses: 1, misses: 1 };
      localStorage.setItem(key, JSON.stringify(st));
    }, ids);
    await pg.click('[data-act=pick][data-id=son]');
    await pg.waitForSelector('.world');
    await pg.click('[data-act=node][data-id=G1]');
    await pg.waitForSelector('#gamebox');
    return pg;
  };
  const peekMission = (pg) => pg.evaluate(() => window.__cards.game.api.peek());
  const savedMission = (pg) => pg.evaluate(() => ({ memory: JSON.stringify(window.__cards.st), storage: JSON.stringify(localStorage) }));
  const studyState = (st) => ({
    words: st.words, log: st.log, verify: st.verify, runs: st.runs, forms: st.forms, bunches: st.bunches,
    stars: st.map?.stars || 0, bat: st.map?.bat ?? null, keys: st.map?.keys || 0,
  });
  const viewportFits = (pg) => pg.locator('.mission').evaluate(el => {
    const b = el.getBoundingClientRect(), send = el.querySelector('[data-send]').getBoundingClientRect();
    return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && send.bottom <= innerHeight && send.width >= 44;
  });
  const dragCells = async (pg, board, cells) => {
    for (const [i, cell] of cells.entries()) {
      const b = await pg.locator(`${board} [data-cell="${cell}"]`).boundingBox();
      await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: i ? 6 : 1 });
      if (!i) await pg.mouse.down();
    }
    await pg.mouse.up();
  };

  const pack = await missionPage('packing', packingIds);
  const beforePack = await state(pack, 'son'), inPack = await savedMission(pack);
  ok('C026 E1: the packing memo opens in English, with the current courier and room to play at 1024x768',
    /Put the cake\s+next to the box/.test(await pack.textContent('.mission-orders')) &&
    await pack.locator('.mission-orders rt').count() === 0 &&
    await pack.locator('.mission-tray-head use[data-layer=identity]').count() === 1 && await viewportFits(pack));
  const origLoad = (await peekMission(pack)).load;
  await pack.click('.packing [data-send]');
  const firstPack = await pack.locator('.mission-orders rt').count() === 0;
  await pack.click('.packing [data-send]');
  ok('C026 E2: two packing attempts keep the same load and records and open just the key-word hints',
    firstPack && await pack.locator('.mission-orders rt').allTextContents().then(words => isDeepStrictEqual(words, ['케이크', '바로 옆에', '상자'])) &&
    await pack.locator('.mission-scene.oops').count() === 1 && isDeepStrictEqual((await peekMission(pack)).load, origLoad) &&
    isDeepStrictEqual(inPack, await savedMission(pack)) &&
    await pack.locator('.mission').evaluate(el => el.getAnimations({subtree:true}).length === 0));
  const boxCell = origLoad.indexOf('box');
  const placeCake = boxCell % 4 ? boxCell - 1 : boxCell + 1;
  await dragCells(pack, '.packing-grid', [origLoad.indexOf('cake'), placeCake]);
  await pack.click('.packing [data-send]');
  await pack.waitForSelector('#stampgain');
  let saved = await state(pack, 'son');
  ok('C026 E3: dragging cargo and fixing the condition wins a stamp without learning or star changes',
    saved.map.worlds['d1-01'].stamps.G1 === '2026-12-01' && isDeepStrictEqual(studyState(saved), studyState(beforePack)));
  await pack.click('[data-act=game-again]');
  await pack.waitForSelector('#gamebox[data-game=packing][data-level="2"]');
  ok('C026 E4: replay after the stamp opens the next mission level with a fresh memo and no hints',
    /도전판/.test(await pack.textContent('#glevel')) && await pack.locator('.mission-orders li').count() === 2 &&
    await pack.locator('.mission-orders rt').count() === 0);
  await pack.close();

  const river = await missionPage('river', riverIds);
  await river.setViewportSize({ width: 768, height: 1024 });
  const beforeRiver = await state(river, 'son'), inRiver = await savedMission(river);
  const { mission: map } = await peekMission(river);
  const neighbors = (i) => Array.from({ length: map.size ** 2 }, (_, n) => n).filter(n =>
    !map.rough.includes(n) && Math.abs(n % map.size - i % map.size) + Math.abs(Math.floor(n / map.size) - Math.floor(i / map.size)) === 1);
  const firstCell = neighbors(map.start)[0];
  const riverWords = await river.locator('.mission-word [lang=en]').allTextContents();
  const metForms = Object.keys(beforeRiver.words).map(id => id.split(':')[2]);
  ok('C026 E5: the river memo is English and a portrait board fits with the send control in view',
    riverWords.length === 3 && isDeepStrictEqual(riverWords, map.terms) && riverWords.every(form => metForms.includes(form)) &&
    await river.locator('rt').count() === 0 && await viewportFits(river));
  await dragCells(river, '.river-grid', [map.start, firstCell]);
  await river.click('.river [data-send]');
  const firstRiver = await river.locator('.river-orders rt').count() === 0;
  await river.click('.river [data-send]');
  ok('C026 E6: two failed river sends show the missing stage and hints and leave the path and records intact',
    firstRiver && await river.locator('.river-orders rt').count() === 3 &&
    ['empty', 'unstamped'].includes((await peekMission(river)).result.status) &&
    isDeepStrictEqual([map.start, firstCell], (await peekMission(river)).route) &&
    isDeepStrictEqual(inRiver, await savedMission(river)) &&
    await river.locator('.river-rider').evaluate(el => el.getAnimations({subtree:true}).length === 0));
  await river.click('.river [data-undo]');
  const shortest = (start, end) => {
    const queue = [[start]], visited = new Set([start]);
    for (const path of queue) {
      const i = path[path.length - 1];
      if (i === end) return path.slice(1);
      for (const next of neighbors(i)) if (!visited.has(next)) { visited.add(next); queue.push([...path, next]); }
    }
    throw new Error('Unreachable river stop');
  };
  let at = map.start;
  for (const stop of map.stops) {
    for (const cell of shortest(at, stop)) await river.locator(`.river-grid [data-cell="${cell}"]`).press('Enter');
    at = stop;
  }
  await river.click('.river [data-send]');
  await river.waitForSelector('#stampgain');
  saved = await state(river, 'son');
  ok('C026 E7: the revised route wins on keyboard input with just a stamp as the reward',
    saved.map.worlds['d1-01'].stamps.G1 === '2026-12-01' && isDeepStrictEqual(studyState(saved), studyState(beforeRiver)));
  await river.close();

  const fallback = await missionPage('packing', ['E176:기본:next to:1']);
  ok('C026 E8: a house with too few met cards opens its ordinary game', await fallback.locator('#gamebox[data-game=memory] .memcard').count() === 6);
  await fallback.close();
  const preview = await open(missionCtx, 'today=2026-12-01&triage=off&sound=off&seed=7&fast=1');
  await preview.click('[data-act=parent]');
  await preview.click('[data-act=dev]');
  ok('C026 E9: both five-level mission previews are available alongside the eight ordinary games',
    await preview.locator('[data-act=dev-mission]').count() === 10 && await preview.locator('[data-act=dev-game]').count() === 40);
  const missionScreens = '/tmp/c026-screens';
  fs.mkdirSync(missionScreens, { recursive: true });
  for (const type of ['packing', 'river']) for (let level = 1; level <= 5; level++) {
    await preview.click(`[data-act=dev-mission][data-type=${type}][data-level="${level}"]`);
    await preview.waitForSelector(`#gamebox[data-game=${type}][data-level="${level}"] .mission`);
    for (const [width, height] of [[1024, 768], [768, 1024]]) {
      await preview.setViewportSize({ width, height });
      await preview.screenshot({ path: `${missionScreens}/${type}-${level}-${width}x${height}.png`, animations: 'disabled' });
    }
    await preview.click('[data-act=dev]');
  }
  await missionCtx.close();
  // C-027: play a complete relay with a virtual clock, and exercise real media loads separately.
  async function openRelay(ctx, setup = '', primeAudio = false) {
    const p = await open(ctx, 'today=2026-11-30&seed=37&' + setup);
    await p.click('[data-act=parent]');
    await p.click('[data-act=dev]');
    if (primeAudio) await p.evaluate(() => window.__cards.sound.unlock());
    await p.selectOption('#dev-goto', 'd1-01');
    await p.check('#dev-all');
    await p.click('[data-act=dev-world]');
    await p.waitForSelector('[data-act=node][data-id=bonus].open');
    return p;
  }
  async function clockRelay(p) {
    await p.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
    await p.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
    await p.evaluate(() => document.querySelector('[data-act=node][data-id=bonus]').click());
    await p.waitForSelector('.lt-run');
  }
  async function tapRelay(p, correct, wait, repeat = false) {
    await p.evaluate(({ correct, repeat }) => {
      const truth = window.__cards.lt.cur.truth;
      const b = document.querySelector('[data-act=lt-' + (truth === correct ? 'yes' : 'no') + ']');
      b.click();
      if (repeat) b.click();
    }, { correct, repeat });
    await p.clock.runFor(wait);
  }

  const relayCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: 'no-preference' });
  const relayPage = await openRelay(relayCtx, 'sound=off');
  await clockRelay(relayPage);
  const relayLayouts = [];
  for (const [width, height, cardX, cardY, buttonX, buttonY, buttonW] of [
    [1024, 768, 212, 142, 82, 614, 422],
    [768, 1024, 84, 270, 20, 870, 356],
  ]) {
    await relayPage.setViewportSize({ width, height });
    const actual = await relayPage.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const card = rect('#card'), no = rect('[data-act=lt-no]'), yes = rect('[data-act=lt-yes]');
      const rail = rect('#lt-rail'), sky = rect('.lt-sky');
      return {
        boxes: [card, no, yes].map(({x, y, width, height}) => [x, y, width, height]),
        separated: rail.top >= card.bottom + 8 && rail.bottom < no.top && sky.bottom < card.top,
        friendly: document.querySelector('.lt-keeper svg [data-layer=identity]')?.getAttribute('href') === '#c017-scarf-son',
        scene: window.__cards.sound.sceneId,
      };
    });
    relayLayouts.push(actual.separated && actual.friendly && actual.scene === 'lightning' && isDeepStrictEqual(actual.boxes, [
      [cardX, cardY, 600, 380], [buttonX, buttonY, buttonW, 130], [buttonX + buttonW + 16, buttonY, buttonW, 130],
    ]));
  }
  ok('C027 B1: night relay leaves the card and both answer controls at their original coordinates in both viewports', relayLayouts.every(Boolean));

  await relayPage.evaluate(() => {
    const game = window.__cards;
    window.relayFlashes = [];
    new MutationObserver(batch => {
      for (const m of batch) {
        const kind = m.target.dataset.pulse;
        if (!kind) {
          window.relayFlashes.at(-1).duration = Date.now() - game.ltEnd + 60000 - window.relayFlashes.at(-1).at;
          continue;
        }
        const e = m.target.querySelector(kind === 'sky' ? '.lt-sky' : '.lt-stroke');
        const {width, height} = e.getBoundingClientRect();
        window.relayFlashes.push({ at: Date.now() - game.ltEnd + 60000, kind, size: width * height });
      }
    }).observe(document.querySelector('.lt-run'), { subtree: true, attributes: true, attributeFilter: ['data-pulse'] });
  });
  await tapRelay(relayPage, true, 400, true);
  const firstRelay = await relayPage.evaluate(() => ({
    total: window.__cards.lt.total, score: window.__cards.lt.score, stage: document.querySelector('#lt-rail').dataset.stop,
    best: !document.querySelector('#lt-surpassed').hidden,
  }));
  for (let i = 0; i < 3; i++) await tapRelay(relayPage, true, 400);
  const stopBefore = await relayPage.getAttribute('#lt-rail', 'data-stop');
  await tapRelay(relayPage, false, 400);
  const wrongRelay = await relayPage.evaluate(() => [document.querySelector('#lt-status').textContent,
    document.querySelector('#lt-rail').dataset.stop, document.querySelector('#lt-deliveries').textContent]);
  for (let i = 0; i < 5; i++) await tapRelay(relayPage, true, 400);
  const delivered = await relayPage.evaluate(() => ({
    score: window.__cards.lt.score, total: window.__cards.lt.total, best: window.__cards.st.map.best,
    stop: document.querySelector('#lt-rail').dataset.stop, packages: document.querySelector('#lt-deliveries').textContent,
    status: document.querySelector('#lt-status').textContent,
  }));
  ok('C027 B2: a double tap counts once, a miss resets the streak, and five hits deliver without changing the score or best',
    isDeepStrictEqual(firstRelay, { total: 1, score: 1, stage: '1', best: true }) &&
    isDeepStrictEqual(wrongRelay, ['다시 보낼 편지', stopBefore, '0']) &&
    isDeepStrictEqual(delivered, { score: 9, total: 10, best: 0, stop: '3', packages: '1', status: '번개 배달 완료!' }));

  for (let i = 0; i < 80; i++) await tapRelay(relayPage, true, 160, true);
  await relayPage.clock.runFor(await relayPage.evaluate(() => window.__cards.ltEnd - Date.now() - 900));
  const relayReport = await relayPage.evaluate(() => ({
    flashes: window.relayFlashes, clock: document.querySelector('#lt-clock').textContent,
    last: !document.querySelector('#lt-last').hidden, total: window.__cards.lt.total,
    backdrop: getComputedStyle(document.querySelector('.lt-night')).filter,
  }));
  const flashGaps = relayReport.flashes.slice(1).map((f, i) => f.at - relayReport.flashes[i].at);
  ok('C027 B3: the three localized flashes last 120ms and share a cap of three starts in any rolling second',
    ['answer','delivery','sky'].every(type => relayReport.flashes.some(f => f.kind === type)) &&
    relayReport.flashes.every((f, i, all) => f.duration === 120 && f.size > 0 && f.size < 10000 &&
      (i < 3 || f.at - all[i - 3].at >= 1000)) && Math.min(...flashGaps) >= 350 &&
    relayReport.backdrop === 'none' && relayReport.total === 90, 'minimum ' + Math.min(...flashGaps) + 'ms');
  const skyByPhase = [0, 50000].map(start => {
    const times = relayReport.flashes.filter(f => f.kind === 'sky' && (f.at < 50000) === (start === 0)).map(f => f.at);
    return times.map((t, i) => t - (i ? times[i - 1] : start));
  });
  ok('C027 B4: distant lightning uses the 8–12s and final 4–6s intervals; the final-ten marker persists',
    skyByPhase[0].length >= 4 && skyByPhase[1].length >= 1 &&
    skyByPhase.every((gaps, i) => gaps.every(ms => ms >= (i ? 4000 : 8000) && ms <= (i ? 6000 : 12000))) &&
    relayReport.clock === '00:01' && relayReport.last, JSON.stringify(skyByPhase));
  await relayPage.clock.runFor(1100);
  ok('C027 B5: the relay ends at 60 seconds with the old result and only the old rewards in storage',
    await relayPage.evaluate(() => {
      const game = window.__cards, record = JSON.parse(localStorage.getItem('cards.v0.p.dev'));
      return game.view === 'end' && game.lt === null && game.ltRelay === null && record.map.best === 89 &&
        record.map.items.shield === 1 && !Object.hasOwn(record.map, 'deliveries') && !document.querySelector('[data-pulse]');
    }));
  await relayCtx.close();

  const quietResults = [];
  for (const source of ['app', 'system']) {
    const qrCtx = await browser.newContext({ reducedMotion: source === 'system' ? 'reduce' : 'no-preference' });
    if (source === 'app') {
      const pref = await open(qrCtx, 'sound=off');
      await pref.click('[data-act=parent]');
      await pref.click('[data-act=reduce-motion]');
      await pref.close();
    }
    const quietRelay = await openRelay(qrCtx, 'sound=off');
    await clockRelay(quietRelay);
    await quietRelay.evaluate(() => {
      window.quietFlashes = 0;
      new MutationObserver(batch => { window.quietFlashes += batch.length; })
        .observe(document.querySelector('.lt-run'), { subtree: true, attributes: true, attributeFilter: ['data-pulse'] });
    });
    for (let i = 0; i < 5; i++) await tapRelay(quietRelay, true, 400);
    await quietRelay.clock.runFor(54000);
    quietResults.push(await quietRelay.evaluate(() => window.quietFlashes === 0 &&
      document.querySelector('#lt-rail').dataset.stop === '3' &&
      document.querySelector('#lt-status').textContent === '번개 배달 완료!' &&
      document.querySelector('#lt-deliveries').textContent === '1' && !document.querySelector('#lt-last').hidden &&
      getComputedStyle(document.querySelector('.lt-letter')).transitionDuration === '0s'));
    await qrCtx.close();
  }
  ok('C027 B6: game and system reduced motion suppress all three flashes while preserving relay position and labels', quietResults.every(Boolean));

  const audioChecks = {};
  for (const mode of ['ready', 'late', 'invalid']) {
    const ctx = await browser.newContext();
    let finishDownload, sawRequest;
    const requested = new Promise(resolve => { sawRequest = resolve; });
    if (mode === 'late') await ctx.route('**/music-gm/lightning.m4a', async route => {
      sawRequest();
      await new Promise(resolve => { finishDownload = resolve; });
      await route.continue();
    });
    if (mode === 'invalid') await ctx.route('**/music-gm/lightning.m4a', async route => {
      sawRequest();
      await route.fulfill({ status: 200, contentType: 'audio/mp4', body: 'not a recording' });
    });
    const p = await openRelay(ctx, '', true);
    if (mode === 'ready') await p.waitForFunction(() => window.__cards.sound.gmBuffers.has('lightning'));
    else await requested;
    if (mode === 'invalid') await p.waitForFunction(() => !window.__cards.sound.lightningLoading);
    await p.click('[data-act=node][data-id=bonus]');
    const asset = mode === 'ready' ? 'lightning' : 'play';
    await p.waitForFunction(asset => window.__cards.sound.music?.assetId === asset, asset);
    if (mode === 'late') {
      finishDownload();
      await p.waitForFunction(() => window.__cards.sound.gmBuffers.has('lightning'));
    }
    audioChecks[mode] = await p.evaluate(({asset, mode}) => {
      const sound = window.__cards.sound, music = sound.music;
      return sound.sceneId === 'lightning' && sound.seen.has('scene:lightning') &&
        music?.backend === 'gm' && music.assetId === asset && music.source.loop === (mode !== 'ready') &&
        (mode !== 'ready' || (music.source.buffer.duration === 60.75 && music.startOffset < 1));
    }, {asset, mode});
    await p.click('[data-act=lt-quit]');
    await ctx.close();
  }
  ok('C027 B7: the dedicated scene plays the one-shot GM track when ready and keeps the existing loop if late or unreadable',
    Object.values(audioChecks).every(Boolean), JSON.stringify(audioChecks));

  // C-028: the prototype is launched through its own playground action.
  {
    const oneCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
    const onePage = await open(oneCtx, 'sound=off&seed=1');
    const initialStorage = await onePage.evaluate(() => JSON.stringify(localStorage));
    await onePage.click('[data-act=parent]');
    await onePage.click('[data-act=dev]');
    await onePage.click('[data-act=dev-mission-prototype]');
    const guide = await onePage.locator('.oneshot-guide').innerText();
    await onePage.getByRole('button', {name: '여기를 눌러요'}).click();
    await onePage.waitForSelector('.oneshot-board');
    const firstOrder = await onePage.locator('.oneshot-order li span').allTextContents();
    const enoughRoom = [];
    for (const [width, height] of [[1024, 768], [768, 1024]]) {
      await onePage.setViewportSize({ width, height });
      enoughRoom.push(await onePage.evaluate(() => {
        const board = document.querySelector('.oneshot-board').getBoundingClientRect();
        const controls = document.querySelector('.oneshot-actions').getBoundingClientRect();
        return board.width >= 320 && board.bottom < controls.top && controls.bottom <= innerHeight;
      }));
    }
    ok('C028 B1: playground starts with a guided click and shows the English-only ticket and controls in both viewports',
      guide.includes('옆 칸을 눌러') && isDeepStrictEqual(firstOrder, ['bridge', 'tree']) && enoughRoom.every(Boolean) &&
      await onePage.locator('.oneshot-order rt').count() === 0 && await onePage.locator('.oneshot-site use[href="#bridge"]').count() === 1);

    const cells = '#gamebox .oneshot-board [data-cell]';
    const step = cell => onePage.click(`${cells}[data-cell="${cell}"]`);
    const route = async path => { for (const cell of path) await step(cell); };
    const submit = () => onePage.click('.oneshot [data-send]');
    const track = onePage.locator('.oneshot-track polyline');
    await step(13);
    const beforeRepeat = await track.getAttribute('points');
    await step(12);
    const repeated = (await track.getAttribute('points')) === beforeRepeat && (await onePage.textContent('.oneshot-status')).includes('이미 지난 칸');
    await route([14, 15, 11, 7, 3]);
    await submit();
    const retained = await onePage.textContent('.oneshot-status');
    const firstFailureHasNoGloss = await onePage.locator('.oneshot-order rt').count() === 0;
    await submit();
    const glosses = await onePage.locator('.oneshot-order rt').allTextContents();
    const noShadow = await track.evaluate(node => getComputedStyle(node).filter === 'none');
    ok('C028 B2: no revisit or line shadow; a shortcut fails and the second submission shows word hints while keeping the route',
      repeated && retained.includes('순서대로') && firstFailureHasNoGloss && isDeepStrictEqual(glosses, ['다리', '나무']) &&
      noShadow && (await track.getAttribute('points')).split(' ').length === 7);

    for (let i = 0; i < 6; i++) await onePage.click('.oneshot [data-undo]');
    const drag = async path => {
      const boxes = await Promise.all(path.map(cell => onePage.locator(`${cells}[data-cell="${cell}"]`).boundingBox()));
      await onePage.mouse.move(boxes[0].x + boxes[0].width / 2, boxes[0].y + boxes[0].height / 2);
      await onePage.mouse.down();
      for (const box of boxes.slice(1)) await onePage.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {steps: 5});
      await onePage.mouse.up();
    };
    await drag([12, 8, 4, 0, 1, 2, 6, 7, 3]);
    await submit();
    const firstDelivered = (await onePage.textContent('.oneshot-status')).includes('편지가 도착');
    await submit();
    const secondOrder = await onePage.locator('.oneshot-order li span').allTextContents();
    await route([14, 13, 12, 8, 9, 5, 4, 0]);
    await submit();
    await submit();
    ok('C028 B3: drag and clicks finish both letters with no playground, learning, or stamp writes',
      firstDelivered && isDeepStrictEqual(secondOrder, ['castle', 'post office']) &&
      (await onePage.locator('#app h1').textContent()) === '편지 두 통 배달 완료!' &&
      (await onePage.evaluate(() => JSON.stringify(localStorage))) === initialStorage);
    await oneCtx.close();
  }

  ok('no uncaught page errors / console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close(); server.kill();
  const fails = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - fails}/${results.length} passed`); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('cards e2e crashed', e); try { server.kill(); } catch {} process.exit(2); });
