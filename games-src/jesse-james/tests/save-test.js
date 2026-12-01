// Pause, save and come back; the one-device curtain.  NODE_PATH=$(npm root -g) node tests/save-test.js
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const URL = 'http://localhost:8800/jesse-james/index.html';
const snap = p => p.evaluate(() => { const g = __jj.S.game; return g && { gid: g.gid, slot: g.slot, turn: g.turn, seq: g.fx.seq, pos: g.pieces.map(x => x.pos), secret: g.secret && g.secret.pos, loot: g.loot, log: g.log.length }; });
const myTurn = (p, ms = 240000) => p.waitForFunction(() => { const S = __jj.S, g = S.game; if (!g || g.phase !== 'play' || __jj.R.busy()) return false; const pl = g.players.find(q => q.pieces.includes(g.turn)); return !pl.bot && !document.querySelector('.overlay.curtain'); }, null, { timeout: ms, polling: 150 });
const moveMine = p => p.evaluate(() => { const g = __jj.S.game; __jj.commit(g.turn, __jj.JJ.botAction(g, g.turn)); });
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const errs = [];
  // ---- (a) vs bots: pause holds the bots, save and quit, reload, continue, finish ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.1; });
    await p.click('#sidePick [data-s=l]'); await p.click('#startBots');
    for (let k = 0; k < 2; k++) { await myTurn(p); await moveMine(p); await sleep(300); }
    await p.waitForFunction(() => __jj.S.game.turn !== 1 || __jj.R.busy(), null, { timeout: 20000 }).catch(() => {});
    await p.click('#pauseBtn'); await sleep(200);
    ok(await p.isVisible('#gsPause'), 'vs bots: the pause sheet shows');
    const a = await snap(p); await sleep(3000); const b = await snap(p);
    ok(a.seq === b.seq && a.turn === b.turn, 'vs bots: no bot moves while paused');
    await p.click('#gsQuit'); await sleep(300);
    ok(await p.isVisible('#title'), 'vs bots: Save and quit goes to the start screen');
    await p.reload(); await sleep(500);
    ok(await p.isVisible('#gsContinue .gs-row'), 'vs bots: the Continue card shows after a reload');
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.1; });
    const c = await p.evaluate(() => { document.querySelector('#gsContinue .btn.go').click(); const g = __jj.S.game; return { gid: g.gid, slot: g.slot, turn: g.turn, seq: g.fx.seq, pos: g.pieces.map(x => x.pos), secret: g.secret && g.secret.pos, loot: g.loot, log: g.log.length }; });
    ok(c && c.gid === b.gid && c.slot === b.slot && c.turn === b.turn && c.seq === b.seq && JSON.stringify(c.pos) === JSON.stringify(b.pos) && c.secret === b.secret, `vs bots: the game is the same after Continue (round ${c && c.slot}, turn ${c && c.turn})`);
    // ?resume=1 straight back in
    await p.goto(URL + '?resume=1'); await sleep(800);
    const d = await snap(p); ok(d && d.gid === b.gid && d.seq >= b.seq, 'vs bots: ?resume=1 continues the saved game');
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; });
    const t0 = Date.now(); while (Date.now() - t0 < 300000) { const r = await p.evaluate(() => { const g = __jj.S.game; if (g.phase === 'play' && !__jj.R.busy()) { const pl = g.players.find(q => q.pieces.includes(g.turn)); if (!pl.bot) __jj.commit(g.turn, __jj.JJ.botAction(g, g.turn)); } return g.phase; }); if (r === 'over') break; await sleep(150); }
    await sleep(1500);
    ok(await p.evaluate(() => __jj.S.game.phase === 'over' && !(JSON.parse(localStorage.getItem('arcade:save:jj') || '{}').payload)), 'vs bots: plays on to a normal finish and the save is cleared');
    await ctx.close();
  }
  // ---- (b) one device: Jesse and a lawman are both people; the curtain; resume shows the curtain again ----
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.1; });
    await p.click('.tabs [data-mode=pass]'); await p.click('#lawPick [data-n="2"]'); await sleep(100);
    // Jesse: person; lawman 1: person; lawman 2: bot (the defaults)
    await p.click('#startPass'); await sleep(500);
    ok(await p.isVisible('.overlay.curtain'), 'one device: a curtain goes up before Jesse\'s first turn');
    const hidden = await p.evaluate(() => __jj.view() === null && __jj.R._debug.disp()[0] == null);
    ok(hidden, 'one device: behind the curtain nothing of Jesse is drawn');
    await p.click('#cOK'); await sleep(400);
    ok(await p.evaluate(() => __jj.view() === 'j' && __jj.R._debug.disp()[0] != null), 'one device: Jesse sees himself after the curtain');
    await myTurn(p); await moveMine(p); await sleep(600);
    ok(await p.isVisible('.overlay.curtain'), 'one device: the curtain goes up for the posse');
    await p.click('#cOK'); await sleep(300);
    ok(await p.evaluate(() => __jj.view() === 'l' && __jj.R._debug.disp()[0] == null), 'one device: the posse\'s view has no Jesse');
    await p.screenshot({ path: __dirname + '/shots/after-pass-posse-phone.jpg', quality: 80 });
    const before = await snap(p);
    await p.reload(); await sleep(600);
    await p.click('#gsContinue .btn.go'); await sleep(600);
    const after = await snap(p);
    ok(after.gid === before.gid && after.seq === before.seq, 'one device: resume restores the game');
    ok(await p.isVisible('.overlay.curtain'), 'one device: resume shows the hand-over curtain');
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
