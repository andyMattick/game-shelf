// NODE_PATH=$(npm root -g) node tests/save.js: pause, save and come back. Play a little against bots, pause (no bot moves
// during the pause), Save and quit, reload, Continue from the start screen: the game is exactly as it was (round, turn,
// stations, worlds, the deck and the outbreak meter), play goes on. Then ?resume=1, and the save is cleared at the end.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(H.DESK), p = await ctx.newPage(); H.watch(p, errs, 'save');
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.15; });
    await H.start(p, 3, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
    await H.autopilot(p, true); await H.waitFor(p, () => window.__lf.S.game.round >= 3, null, 400000); await H.autopilot(p, false); await H.idle(p);
    await H.myTurn(p, 200000);
    await p.click('#pauseBtn'); await H.sleep(400);
    ok(await p.evaluate(() => !!document.getElementById('gsPause')), 'the pause sheet opens');
    const snap = await p.evaluate(() => JSON.stringify(window.__lf.S.game)); await H.sleep(2000);
    ok(await p.evaluate(s => JSON.stringify(window.__lf.S.game) === s, snap), 'nothing moves while paused');
    await p.click('#gsQuit'); await H.sleep(600);
    ok(await p.evaluate(() => !document.getElementById('title').classList.contains('hidden')), 'Save and quit goes back to the start screen');
    await p.reload(); await H.sleep(800);
    ok(await p.evaluate(() => !!document.querySelector('#gsContinue .gs-row')), 'Continue shows the saved game');
    await p.click('#gsContinue .gs-row .go'); await H.sleep(1500);
    const same = await p.evaluate(s => { const a = window.__lf.S.game, b2 = JSON.parse(s); return a.v === b2.v && a.round === b2.round && a.turn.pid === b2.turn.pid && a.turn.sid === b2.turn.sid && JSON.stringify(a.stations) === JSON.stringify(b2.stations) && JSON.stringify(a.pl) === JSON.stringify(b2.pl) && JSON.stringify(a.deck) === JSON.stringify(b2.deck) && a.outbreaks === b2.outbreaks; }, snap);
    ok(same, 'the game comes back exactly: round, turn, stations, worlds, deck, outbreaks');
    await H.autopilot(p, true); ok(await H.waitFor(p, r => window.__lf.S.game.round >= r + 1, JSON.parse(snap).round, 400000), 'play goes on'); await H.autopilot(p, false); await H.idle(p);
    await H.myTurn(p, 200000); await p.evaluate(() => window.GameSave.flush());
    const v1 = await p.evaluate(() => window.__lf.S.game.v);
    await p.goto(H.URL + '?resume=1'); await H.sleep(2000);
    ok(await p.evaluate(v => !!window.__lf.S.game && window.__lf.S.game.v === v, v1), '?resume=1 continues straight away');
    await H.ffwd(p, 'st.phase === "over"', 80000); await H.idle(p); await H.sleep(1500);
    ok(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('arcade:save:lf') || 'null'); return !s || !s.payload; }), 'the save is cleared at the end');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
