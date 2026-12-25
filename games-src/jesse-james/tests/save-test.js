// Pause, save and come back; the one-device curtain. Rival gangs, as setup offers them (Dec 20).
//   NODE_PATH=$(npm root -g) node tests/save-test.js   (SHOTS=<dir> saves a picture of the posse's turn there)
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URL = require('./serve.js').url + '?flat=1';
// the whole of a saved game that a player could notice: whose turn, every piece, the gangs' secret, the log
const SNAP = () => { const g = __jj.S.game; return g && { gid: g.gid, slot: g.slot, turn: g.turn, seq: g.fx.seq, pos: JSON.stringify(g.pieces.map(x => [x.pos, x.tickets])), secret: JSON.stringify(g.secret), jobs: JSON.stringify(g.jobs), log: g.log.length }; };
const snap = p => p.evaluate(SNAP), same = (a, b) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
// my move, with the board quiet and whatever paper or card came up read and closed (never the curtain)
const myTurn = (p, ms = 60000) => p.waitForFunction(() => { document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()); return __jj.canAct() && !__jj.R.busy() && !document.querySelector('.overlay.curtain'); }, null, { timeout: ms, polling: 100 });
const moveMine = p => p.evaluate(() => { const g = __jj.S.game, G = window.JJG; __jj.commit(g.turn, g.turn === 0 ? G.botAction(__jj.full(), 0) : G.botAction(G.strip(g), g.turn)); });
const drawn = p => p.evaluate(() => __jj.R._debug.disp().slice(100, 106).map((x, r) => (x == null ? '' : r)).join(''));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  // ---- (a) the posse vs two bot gangs: pause holds the bots, save and quit, reload, continue, finish ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.1; });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.click('#lenPick [data-l=short]'); await p.click('#sidePick [data-s=l]'); await p.click('#startBots');
    // ride until the last lawman has gone and it's the bot gangs' turn, and pause right there
    let last = false; for (let k = 0; k < 20 && !last; k++) { await myTurn(p); last = await p.evaluate(() => __jj.S.game.turn === 5); if (!last) await moveMine(p); }
    await p.evaluate(() => { const g = __jj.S.game, L = __jj.JJ.lawLegs(g, 5)[0]; __jj.commit(5, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); document.querySelector('#pauseBtn').click(); }); await sleep(200);
    ok(await p.isVisible('#gsPause'), 'vs bots: the pause sheet shows');
    const a = await snap(p); await sleep(3000); const b = await snap(p);
    ok(a.turn === 0 && same(a, b), `vs bots: no bot moves while paused (the gangs' turn, round ${a.slot})`);
    await p.click('#gsQuit'); await sleep(300);
    ok(await p.isVisible('#title'), 'vs bots: Save and quit goes to the start screen');
    await p.reload(); await sleep(500);
    ok(await p.isVisible('#gsContinue .gs-row'), 'vs bots: the Continue card shows after a reload');
    const c = await p.evaluate(f => { document.querySelector('#gsContinue .btn.go').click(); return new Function('return (' + f + ')()')(); }, SNAP.toString());
    ok(same(b, c), `vs bots: the game is the same after Continue (round ${c && c.slot}, turn ${c && c.turn})`);
    ok(await p.waitForFunction(s => __jj.S.game.fx.seq > s, b.seq, { timeout: 30000 }).then(() => true).catch(() => false), 'vs bots: and the bots ride on');
    // ?resume=1 straight back in
    await p.goto(URL + '&resume=1'); await sleep(800);
    const d = await snap(p); ok(d && d.gid === b.gid && d.seq >= b.seq, 'vs bots: ?resume=1 continues the saved game');
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; setInterval(() => { const g = __jj.S.game, G = window.JJG; if (!g || g.phase !== 'play') return; if (__jj.R.busy()) return __jj.R.skip(true); document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(x => x.click()); if (__jj.canAct() && g.turn > 0) __jj.commit(g.turn, G.botAction(G.strip(g), g.turn)); }, 60); });
    await p.waitForFunction(() => __jj.S.game.phase === 'over', null, { timeout: 200000, polling: 200 }).catch(() => {});
    await p.waitForSelector('#overlayRoot .tierBadge', { timeout: 20000 }).catch(() => {});
    ok(await p.evaluate(() => __jj.S.game.phase === 'over' && !!document.querySelector('#overlayRoot .tierBadge') && !(JSON.parse(localStorage.getItem('arcade:save:jj') || '{}').payload)), 'vs bots: plays on to a normal finish and the save is cleared');
    await ctx.close();
  }
  // ---- (b) one device: Jesse's gang and the posse are both people; the curtain; resume shows the curtain again ----
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.JJ_TEST_SPEED = 0.1; });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.click('.tabs [data-mode=pass]'); await sleep(100);
    // Jesse's gang: person; the Younger gang: bot; posse player 1: person (the defaults)
    ok(await p.evaluate(() => [...document.querySelectorAll('#passSeats .seat')].map(s => s.querySelector('.seg [aria-pressed=true]').dataset.k).join()) === 'person,bot,person,off', 'one device: the seats start as a gang, a bot gang and a posse');
    await p.click('#startPass'); await sleep(500);
    ok(await p.isVisible('.overlay.curtain'), 'one device: a curtain goes up before the gang\'s first turn');
    ok(await p.evaluate(() => __jj.view() === null) && await drawn(p) === '', 'one device: behind the curtain no gang rider is drawn');
    await p.click('#cOK'); await sleep(400);
    ok(await p.evaluate(() => __jj.view() === 'j') && await drawn(p) === '012', 'one device: Jesse\'s gang sees its own three riders after the curtain, and no Younger');
    for (let k = 0; k < 20 && await p.evaluate(() => __jj.S.game.turn === 0 && !document.querySelector('.overlay.curtain')); k++) { // every band's order, then the Younger bot rides
      if (await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()); return __jj.canAct() && !__jj.R.busy(); })) await moveMine(p);
      await sleep(500);
    }
    await p.waitForSelector('.overlay.curtain', { timeout: 20000 }).catch(() => {});
    ok(await p.isVisible('.overlay.curtain') && await p.evaluate(() => __jj.view() === null) && await drawn(p) === '', 'one device: the curtain goes up for the posse');
    await p.click('#cOK'); await sleep(300);
    ok(await p.evaluate(() => __jj.view() === 'l' && !__jj.uiNow().safe) && await drawn(p) === '', 'one device: the posse\'s view has no gang rider and no safehouse');
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/after-pass-posse-phone.jpg', quality: 80 });
    const before = await snap(p);
    await p.reload(); await sleep(600);
    await p.click('#gsContinue .btn.go'); await sleep(600);
    const after = await snap(p);
    ok(same(before, after), 'one device: resume restores the game');
    ok(await p.isVisible('.overlay.curtain') && await drawn(p) === '', 'one device: resume shows the hand-over curtain');
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
