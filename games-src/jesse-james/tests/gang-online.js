// Gang v Gang online (rooms between tabs of one browser, on the test rooms that compare-and-set like the hosted store).
//   NODE_PATH=$(npm root -g) node tests/gang-online.js [2v2|2v1|1v1|rejoin|all] [runs]
// 2v2:    two gang devices (A: Jesse + 2 riders, C: the other 3) and two posse devices (B and D) play a full game to the
//         result screen. Checks: the room never holds the gang's secret (only ciphertext between the gang devices), the
//         posse never draws a gang rider or a safehouse, only the token holder writes, both gang devices give orders,
//         every tab ends on the identical final state and checks the seals.
// 2v1:    the same with one posse device.  1v1: one device a side, with a pause and resume.
// rejoin: 2v2 where the second posse device and then the second gang device leave for now mid-game and come back from
//         Continue, and the game still reaches its end.
// The board is drawn flat (?flat=1) so four tabs keep up on a test machine.
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox'];
const URL = require('./serve.js').url + '?flat=1', which = process.argv[2] || 'all', RUNS = +process.argv[3] || 1;
const NAMES = ['Ann', 'Ben', 'Cal', 'Dot'];
async function run(cfg, tag) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 720 } });
  const n = cfg.gang + cfg.posse, tabs = [], errs = [];
  for (let i = 0; i < n; i++) { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(NAMES[i] + ': ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); tabs.push(p); }
  const A = tabs[0];
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('jj:tour', JSON.stringify('done')); }); await A.reload();
  for (const p of tabs.slice(1)) await p.goto(URL);
  for (const [i, p] of tabs.entries()) { await p.bringToFront(); await p.fill('#myName', NAMES[i]); await p.evaluate(() => { window.JJ_TEST_SPEED = 0.03; }); await p.click('.tabs [data-mode=online]'); }
  await A.bringToFront(); await A.click('#modePick [data-g=gang]'); await A.click('#lenPick [data-l=short]');
  await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)'); const code = await A.textContent('#lobbyCode');
  for (const p of tabs.slice(1)) { await p.bringToFront(); await p.fill('#joinCode', code); await p.click('#joinRoom'); await p.waitForSelector('#lobby:not(.hidden)'); await sleep(700); }
  const roomKey = 'jj-room-' + code, doc = () => A.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), roomKey);
  const mes = []; for (const p of tabs) mes.push(await p.evaluate(() => __jj.S.room.me));
  // sides: tab 0 (and tab 2 with two gang players) ride the gang, the rest the posse (the host flips them in the lobby)
  const want = mes.map((m, i) => (i === 0 || (cfg.gang === 2 && i === 2) ? 'j' : 'l'));
  for (let pass = 0; pass < 3; pass++) {
    await A.bringToFront(); await sleep(900); const d0 = await doc();
    for (const [i, m] of mes.entries()) if ((d0.sides || {})[m] !== want[i]) { const k = d0.seats.findIndex(s => s.cid === m); await A.evaluate(k2 => document.querySelectorAll('#lobbySeats .seat')[k2].querySelector('button').click(), k); await sleep(900); }
  }
  for (let q = 0; q < 10; q++) { const d = await doc(); if (mes.filter((m, i) => want[i] === 'j').every(m => d.keys && d.keys[m])) break; for (const p of tabs) { await p.bringToFront(); await sleep(400); } }
  const d1 = await doc(); ok(mes.every((m, i) => d1.sides[m] === want[i]), `${tag}: sides set in the lobby (${mes.map(m => d1.sides[m]).join('')})`);
  ok(mes.filter((m, i) => want[i] === 'j').every(m => d1.keys && d1.keys[m]), `${tag}: every gang device put its public key in the room in the lobby`);
  await A.bringToFront(); await A.click('#startOnline');
  for (const p of tabs) { await p.bringToFront(); await p.waitForFunction(() => __jj.S.game && __jj.S.game.phase === 'play', null, { timeout: 90000 }); }
  const leakOf = d => { const pub = JSON.stringify(d.game || {}).replace(/"reveal":\{.*$/, ''); return /"secret"|"safe"|"carry"|"stash"|"dest"|"nc":|"gfx"/.test(pub) || /"pos"|"safe"|"carry"/.test(JSON.stringify(d.gsec || {})); };
  let leaks = 0, peeks = 0, badWrites = 0;
  const orders = new Array(n).fill(0);
  const gangTabs = want.map((w, i) => (w === 'j' ? i : -1)).filter(i => i >= 0), posseTabs = want.map((w, i) => (w === 'l' ? i : -1)).filter(i => i >= 0);
  const seenW = new Set();
  const look = async () => { // every game write notes its writer and who held the token: they must match
    const d = await doc(); if (leakOf(d)) leaks++;
    for (const x of d.wlog || []) { const k = x.s + ':' + x.w + ':' + x.t; if (seenW.has(k)) continue; seenW.add(k); if (x.t && x.w !== x.t) { badWrites++; if (badWrites < 4) console.log('OTHER WRITE', JSON.stringify(x)); } }
  };
  async function pass() {
    for (const [k, p] of tabs.entries()) {
      if (p.__away) continue;
      for (let rep = 0; rep < 6; rep++) {
        await p.bringToFront();
        const did = await p.evaluate(() => { const S = __jj.S, g = S.game; if (!g || g.phase !== 'play' || __jj.R.busy() || S.acting || !__jj.canAct()) return 0; if (g.turn === 0) { const F = __jj.full(); if (!F) return 0; __jj.commit(0, window.JJG.botAction(F, 0)); return 1; } __jj.commit(g.turn, window.JJG.botAction(window.JJG.strip(g), g.turn)); return 2; }).catch(() => 0);
        if (did) orders[k]++;
        await look();
        if (!did) break; await sleep(150); await p.evaluate(() => { if (__jj.R.busy()) __jj.R.skip(true); }).catch(() => {});
      }
    }
    for (const k of posseTabs) { if (tabs[k].__away) continue; if (await tabs[k].evaluate(() => __jj.S.game.phase !== 'over' && (__jj.R._debug.disp().slice(100, 106).some(x => x != null) || (__jj.uiNow().safe || []).length > 0)).catch(() => false)) peeks++; }
  }
  const over = () => A.evaluate(() => __jj.S.game && __jj.S.game.phase === 'over');
  let passes = 0;
  for (; passes < 900 && !(await over()); passes++) {
    await pass();
    if (cfg.pause && passes === 6) { await A.bringToFront(); await A.click('#pauseBtn'); const B = tabs[1]; await B.bringToFront(); ok(await B.waitForSelector('#gsPause', { timeout: 15000 }).then(() => true).catch(() => false), `${tag}: a pause shows on the other side`); await B.click('#gsResume'); await A.bringToFront(); await A.waitForFunction(() => !document.querySelector('#gsPause'), null, { timeout: 15000 }).catch(() => {}); }
    if (cfg.rejoin && (passes === 8 || passes === 20)) { // leave for now, then come back from Continue
      const k = passes === 8 ? posseTabs[posseTabs.length - 1] : gangTabs[gangTabs.length - 1], p = tabs[k];
      await p.bringToFront(); { const ov = await p.evaluate(() => [...document.querySelectorAll('#overlayRoot .overlay')].map(o => { const t = (o.querySelector('h2') || o).textContent.slice(0, 60); o.remove(); return t; })); if (ov.length) console.log('closed before leaving:', ov.join(' / ')); } await p.click('#menuBtn'); await p.click('#mLeave'); await sleep(400); p.__away = true;
      for (let q = 0; q < 3; q++) await pass(); // the others carry on (and wait when it's that device's move)
      await p.bringToFront(); const cont = await p.waitForSelector('#gsContinue .btn.go', { timeout: 15000 }).then(() => true).catch(() => false);
      ok(cont, `${tag}: ${NAMES[k]} left mid-game and the room is on their Continue list`);
      if (cont) { await p.click('#gsContinue .btn.go'); await p.waitForFunction(() => !document.querySelector('#game').classList.contains('hidden') && __jj.S.game, null, { timeout: 30000 }).catch(() => {}); }
      p.__away = false; ok(await p.evaluate(() => !!(__jj.S.game && __jj.S.game.phase !== 'hide')).catch(() => false), `${tag}: ${NAMES[k]} is back in the game (round ${await p.evaluate(() => __jj.S.game && __jj.S.game.slot).catch(() => '?')})`);
    }
  }
  if (!(await over())) { const d = await doc(); console.log('STUCK room', JSON.stringify({ rev: d.rev, writer: d.writer, tok: d.tok, turn: d.game.turn, slot: d.game.slot, ph: d.game.phase, seq: d.game.fx.seq, ev: d.game.fx.ev.slice(-3) })); for (const [i, p] of tabs.entries()) console.log('STUCK', NAMES[i], JSON.stringify(await p.evaluate(() => ({ can: __jj.canAct(), turn: __jj.S.game.turn, seq: __jj.S.game.fx.seq, ph: __jj.S.game.phase, full: !!__jj.full(), busy: __jj.R.busy(), docTok: __jj.S.doc.tok, rev: __jj.S.doc.rev, roomRev: __jj.S.room.doc.rev, hidden: document.hidden })))); for (const [i, p] of tabs.entries()) { await p.bringToFront(); await sleep(3000); console.log('AFTER FRONT', NAMES[i], await p.evaluate(async () => { const a = __jj.S.room.doc.rev; const d = await __jj.S.room.refresh(); return a + ' -> ' + (d && d.rev) + ' S.doc ' + __jj.S.doc.rev + ' can ' + __jj.canAct(); })); } }
  ok(await over(), `${tag}: the chase reached its end after ${passes} passes (${await A.evaluate(() => __jj.S.game.reason)})`);
  ok(!leaks, `${tag}: the room never held the gang's secret in the clear (${leaks})`);
  ok(!peeks, `${tag}: posse screens never drew a gang rider or a safehouse`);
  ok(!badWrites && seenW.size > 20, `${tag}: only the token holder wrote the game (${seenW.size} writes checked, ${badWrites} by others)`);
  for (const k of gangTabs) ok(orders[k] > 0, `${tag}: ${NAMES[k]} (gang) gave ${orders[k]} orders on their own device`);
  for (const k of posseTabs) ok(orders[k] > 0, `${tag}: ${NAMES[k]} (posse) rode ${orders[k]} times`);
  // every tab: the result sheet, the seals checked, and the same final state
  const finals = [];
  for (const [i, p] of tabs.entries()) {
    await p.bringToFront();
    const v = await p.waitForFunction(() => { if (__jj.R.busy()) __jj.R.skip(true); return !!document.querySelector('#overlayRoot .tierBadge'); }, null, { timeout: 150000, polling: 500 }).then(() => p.evaluate(() => document.querySelector('#overlayRoot .sheet').textContent)).catch(() => '');
    ok(/checked: every ride was honest/.test(v), `${tag}: ${NAMES[i]} sees the result and the checked seals`);
    finals.push(await p.evaluate(() => { const g = JSON.parse(JSON.stringify(__jj.S.game)); delete g.secret; return JSON.stringify(g); }));
  }
  ok(finals.every(f => f === finals[0]), `${tag}: every tab ends on the identical final state`);
  await A.screenshot({ path: __dirname + `/shots/gang-online-${tag.replace('#', '-')}-end.jpg`, quality: 70 });
  ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 3).join(' | ')}`);
  await browser.close();
}
(async () => {
  const plan = { '1v1': { gang: 1, posse: 1, pause: true }, '2v1': { gang: 2, posse: 1 }, '2v2': { gang: 2, posse: 2 }, rejoin: { gang: 2, posse: 2, rejoin: true } };
  const list = which === 'all' ? ['2v2', '2v1', 'rejoin'] : [which];
  for (const w of list) for (let r = 0; r < RUNS; r++) await run(plan[w], `${w}#${r + 1}`);
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
