// Pause, save and come back. Run with the static server on :8800 serving /home/claude:
// (These play as a returning player: the guided first-race tour is marked done. tests/ux.js covers the tour.)
//   NODE_PATH=$(npm root -g) node tests/save-test.js
// (a) vs bots: pause, no moves while paused, save and quit, reload, Continue, identical state, finish
// (b) one device: resume shows the hand-over curtain, and nobody's locked-in pick is on screen
// (c) two tabs online: A pauses, B sees the sheet, B's pick is refused, B leaves for now, rejoins from Continue,
//     B resumes, A's sheet closes, play goes on
const { chromium } = require('playwright');
const URL = 'http://localhost:8800/rust-runners/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const snap = p => p.evaluate(() => { const g = window.__rr.S.game; return JSON.stringify({ v: g.v, turn: g.turn, round: g.round, sub: g.sub, storm: g.storm, cars: g.cars, orders: g.orders, hands: g.hands }); });
// the human drives one turn with the bot's own choice
const humanTurn = p => p.evaluate(() => { const r = window.__rr, st = r.S.game; if (st.phase !== 'plan') return 'over'; const v = r.S.viewer; if (v == null || !r.RR.waitingFor(st).includes(v)) return 'wait'; r.commit(v, r.RR.botOrders(st, v)); return 'ok'; });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const watch = (p, tag) => p.on('pageerror', e => errors.push(tag + ': ' + e.message));

  // ---------- (a) vs bots ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); watch(p, 'a');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await p.reload();
    await p.click('#startBots');
    for (let i = 0; i < 4; i++) { await humanTurn(p); await sleep(150); }
    await sleep(500); // pause mid-animation on purpose: the pause must hold either way
    await p.click('#pauseBtn');
    ok(await p.isVisible('#gsPause'), 'a: pause sheet shows');
    const before = await snap(p); await sleep(2500); const during = await snap(p);
    ok(before === during, 'a: nothing moves while paused');
    const refused = await p.evaluate(() => { const r = window.__rr, st = r.S.game; const v0 = st.v; r.commit(r.S.viewer, r.RR.botOrders(st, r.S.viewer)); return r.S.game.v === v0; });
    ok(refused, 'a: a pick is refused while paused');
    await p.click('#gsQuit');
    ok(await p.isVisible('#title'), 'a: save and quit goes to the start screen');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('arcade:save:rr')));
    ok(saved && saved.payload && saved.payload.game && saved.info.label === 'Race vs 2 bots', 'a: saved with label ' + (saved && saved.info.label) + ' / ' + (saved && saved.info.detail));
    await p.reload();
    ok(await p.isVisible('#gsContinue'), 'a: Continue card on the start screen');
    // click Continue and look at the game in the same tick (bots that were still to pick carry on a moment later)
    const res = await p.evaluate(() => { document.querySelector('#gsContinue .btn.go').click(); const g = window.__rr.S.game; return { snap: JSON.stringify({ v: g.v, turn: g.turn, round: g.round, sub: g.sub, storm: g.storm, cars: g.cars, orders: g.orders, hands: g.hands }), busy: window.__rr.R.busy() }; });
    ok(res.snap === before, 'a: resumed state is identical (turn, round, rigs, picks)');
    ok(!res.busy, 'a: no old moves replay on resume');
    // finish the race
    // finish quickly: whoever is still to pick (you, or a bot through the same commit path the bot timer uses)
    let n = 0; const t0 = Date.now(); while (Date.now() - t0 < 240000) { n++; const r = await p.evaluate(() => { const r = window.__rr, st = r.S.game; if (st.phase !== 'plan') return 'over'; const w = r.RR.waitingFor(st)[0]; if (w == null) return 'wait'; r.commit(w, r.RR.botOrders(st, w), st.players[w].bot); return 'ok'; }); if (r === 'over') break; await sleep(20); }
    ok(await p.evaluate(() => window.__rr.S.game.phase === 'over'), 'a: race finishes normally after resume (' + n + ' picks)');
    await sleep(600);
    ok(await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('arcade:save:rr') || 'null'); return !v || !v.payload; }), 'a: save cleared at the finish'); // save.js clears with a { payload: null } marker so other devices sync
    await ctx.close();
  }

  // ---------- (b) one device ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); watch(p, 'b');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await p.reload();
    await p.click('.tabs [data-mode=pass]'); await p.click('#startPass');
    ok(await p.isVisible('#curtain'), 'b: curtain for the first driver');
    await p.click('#curtainBtn');
    // driver 1 locks in, driver 2 starts picking
    await p.evaluate(() => { const r = window.__rr, st = r.S.game, v = r.S.viewer; r.commit(v, r.RR.botOrders(st, v)); });
    await p.waitForSelector('#curtain:not(.hidden)', { timeout: 30000 }).catch(() => {});
    ok(await p.isVisible('#curtain'), 'b: curtain for the second driver');
    await p.click('#curtainBtn');
    await p.waitForFunction(() => !window.__rr.R.busy(), null, { timeout: 120000 });
    // driver 2 is mid-pick: pause hides the pick
    await p.click('#pauseBtn');
    const hidden = await p.evaluate(() => window.__rr.S.viewer === null && document.querySelectorAll('#dice .die').length === 0);
    ok(hidden, 'b: pausing hides the picker\'s dice behind the sheet');
    await p.click('#gsResume'); await sleep(200);
    ok(await p.isVisible('#curtain'), 'b: resume brings the curtain back first');
    await p.click('#curtainBtn');
    await p.click('#pauseBtn'); await p.click('#gsQuit');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('arcade:save:rr')));
    ok(saved && saved.info.label === 'One-device race', 'b: saved as ' + (saved && saved.info.label));
    const before = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('arcade:save:rr')).payload.game));
    await p.reload(); await p.click('#gsContinue .btn.go'); await sleep(300);
    ok(await p.isVisible('#curtain'), 'b: resumed one-device race starts behind the curtain');
    const txt = await p.textContent('#curtainName');
    const after = await p.evaluate(() => JSON.stringify(window.__rr.S.game));
    ok(before === after, 'b: state identical after resume; curtain for ' + txt);
    ok(await p.evaluate(() => document.querySelectorAll('#dice .die').length === 0 && !/Locked in/.test(document.querySelector('#hint').textContent)), 'b: no dice or picks on screen behind the curtain');
    await p.click('#curtainBtn');
    await p.evaluate(() => { const r = window.__rr, st = r.S.game, v = r.S.viewer; r.commit(v, r.RR.botOrders(st, v)); });
    await sleep(300);
    ok(await p.evaluate(() => window.__rr.S.game.turn === 2), 'b: turn resolves after resume');
    await ctx.close();
  }

  // ---------- (c) online, two tabs ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const A = await ctx.newPage(); watch(A, 'A');
    await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await A.reload();
    await A.fill('#myName', 'Ana');
    await A.click('.tabs [data-mode=online]'); await A.click('#createRoom');
    await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await A.click('#addBot');
    const B = await ctx.newPage(); watch(B, 'B');
    await B.goto(URL + '?room=' + code); await B.fill('#myName', 'Ben');
    await B.click('.tabs [data-mode=online]'); await B.click('#joinRoom');
    await sleep(1500);
    await A.bringToFront(); await A.click('#startOnline');
    await A.waitForSelector('#game:not(.hidden)');
    await A.click('#pauseBtn');
    await sleep(300);
    ok(await A.isVisible('#gsPause') && /You paused/.test(await A.textContent('#gsPT')), 'c: A sees "You paused the race"');
    const vA0 = await A.evaluate(() => window.__rr.S.doc.game.v);
    await B.bringToFront(); await sleep(2500);
    ok(await B.isVisible('#gsPause') && /Paused by Ana/.test(await B.textContent('#gsPT')), 'c: B sees "Paused by Ana"');
    const refused = await B.evaluate(async () => { const r = window.__rr, st = r.S.game, v = r.S.viewer, v0 = st.v; await r.commit(v, r.RR.botOrders(st, v)); await new Promise(z => setTimeout(z, 300)); return r.S.doc.game.v === v0; });
    ok(refused, 'c: B\'s pick is refused while paused');
    await A.bringToFront(); await sleep(1500);
    ok(await A.evaluate(v => window.__rr.S.doc.game.v === v, vA0), 'c: the host\'s bot does not pick while paused');
    await B.bringToFront(); await B.click('#gsQuit');
    ok(await B.isVisible('#title'), 'c: B leaves for now');
    ok(await B.isVisible('#gsContinue') && /Online race/.test(await B.textContent('#gsContinue')), 'c: room on B\'s Continue list');
    await B.reload(); await B.click('#gsContinue .btn.go');
    await B.waitForSelector('#game:not(.hidden)'); await sleep(1500);
    ok(await B.isVisible('#gsPause'), 'c: B is back in the race, still paused');
    await B.click('#gsResume'); await sleep(1500);
    ok(!(await B.isVisible('#gsPause')), 'c: B resumed');
    await A.bringToFront(); await sleep(2500);
    ok(!(await A.isVisible('#gsPause')), 'c: A\'s sheet closes');
    // play on: both humans pick, the host's bot picks, the turn resolves
    await A.evaluate(() => { const r = window.__rr, st = r.S.game; r.commit(r.S.viewer, r.RR.botOrders(st, r.S.viewer)); });
    await sleep(1500);
    await B.bringToFront(); await sleep(1500);
    await B.evaluate(() => { const r = window.__rr, st = r.S.game; if (r.RR.waitingFor(st).includes(r.S.viewer)) r.commit(r.S.viewer, r.RR.botOrders(st, r.S.viewer)); });
    await sleep(1500); await A.bringToFront(); await sleep(3000);
    ok(await A.evaluate(() => window.__rr.S.doc.game.turn >= 2), 'c: play goes on after the pause (turn ' + await A.evaluate(() => window.__rr.S.doc.game.turn) + ')');
    await ctx.close();
  }
  ok(!errors.length, 'e: no page errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
