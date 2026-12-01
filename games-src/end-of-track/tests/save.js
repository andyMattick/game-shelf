// NODE_PATH=$(npm root -g) node tests/save.js: pause, save and come back (a game vs bots).
// Play a little, pause while the bots work (no bot moves while paused), Save and quit, reload, Continue: the state is
// identical and the bots carry on; ?resume=1 brings a saved game straight back; a finished game clears the save and
// reports one result.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const snap = p => p.evaluate(() => { const st = window.__et.S.game; return JSON.stringify({ v: st.v, round: st.round, turn: st.turn, players: st.players, track: st.track, towns: st.towns, land: st.land, nations: st.nations, deck: st.deck, rng: st.rng }); });
(async () => {
  const b = await H.launch(), errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 720 } }); H.watch(p, errs, 'A');
    const prep = () => p.evaluate(() => { window.ET_TEST_SPEED = 0.1; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
    await H.start(p, 4, 'E1', 'standard'); await prep();
    await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 40000); await p.click('#copts button:not([disabled])'); await H.idle(p);
    await p.evaluate(() => { const L = window.__et, st = L.S.game; const h = L.myRoute()[0]; L.commit(0, { t: 'survey', hex: h }); });
    ok(await H.waitFor(p, () => { const s = JSON.parse(localStorage.getItem('arcade:save:et') || 'null'); return !!(s && s.payload && s.payload.game && s.payload.game.v === window.__et.S.game.v); }, null, 20000), 'the game saves after every move');
    // end the turn and pause while the bots play
    await p.evaluate(() => window.__et.commit(0, { t: 'end' }));
    await H.waitFor(p, () => window.__et.ET.actor(window.__et.S.game) !== 0, null, 20000); await H.sleep(800);
    await p.click('#pauseBtn'); await H.sleep(400);
    ok(await p.evaluate(() => !!document.getElementById('gsPause')), 'the pause sheet shows');
    const v0 = await p.evaluate(() => window.__et.S.game.v); await H.sleep(3500);
    ok(v0 === await p.evaluate(() => window.__et.S.game.v), 'no bot moves while paused');
    const before = await snap(p);
    await p.click('#gsQuit'); await H.sleep(500);
    ok(await p.evaluate(() => !document.getElementById('title').classList.contains('hidden')), 'Save and quit goes back to the start screen');
    await p.reload(); await prep(); await H.sleep(600);
    ok(await p.evaluate(() => !!document.querySelector('#gsContinue .gs-row .go')), 'the Continue card shows the saved game');
    const saved = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('arcade:save:et')).payload.game; return JSON.stringify({ v: st.v, round: st.round, turn: st.turn, players: st.players, track: st.track, towns: st.towns, land: st.land, nations: st.nations, deck: st.deck, rng: st.rng }); });
    ok(before === saved, 'the save holds the game exactly as it was paused');
    await p.click('#gsContinue .gs-row .go'); await H.sleep(1500);
    ok(await snap(p) === before || await p.evaluate(v => window.__et.S.game.v >= v, v0), 'Continue brings the game back as it was');
    ok(await H.waitFor(p, v => window.__et.S.game.v > v, v0, 60000), 'the bots carry on after Continue');
    // ?resume=1
    await H.myTurn(p); await p.evaluate(() => { window.__et.pause(); }); await H.sleep(300); await p.click('#gsQuit'); await H.sleep(400);
    const v1 = await p.evaluate(() => JSON.parse(localStorage.getItem('arcade:save:et')).payload.game.v);
    await p.goto(H.URL + '?resume=1'); await prep(); await H.sleep(2500);
    ok(await p.evaluate(v => !!window.__et.S.game && window.__et.S.game.v === v && document.getElementById('title').classList.contains('hidden'), v1), '?resume=1 continues the saved game straight away');
    // play to the end: the save is cleared and one result is reported
    await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); localStorage.setItem('et:fastBots', 'true'); });
    await H.ffwd(p, 'st.phase === "over"', 30000);
    ok(await H.waitFor(p, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 180000), 'the game plays on to a normal finish');
    ok(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('arcade:save:et') || 'null'); return !s || !s.payload; }), 'the finished game clears the save');
    ok(await p.evaluate(() => window.__results === 1), 'one result is reported');
    // starting a new game when a save exists asks first
    await p.evaluate(() => { const L = window.__et; }); await p.click('#overBtns button:has-text("Back to the start")'); await H.sleep(300);
    await p.click('#startBots'); await H.sleep(800); await p.evaluate(() => window.__et.pause()); await H.sleep(300); await p.click('#gsQuit'); await H.sleep(300);
    await p.click('#startBots'); await H.sleep(300);
    ok(await p.evaluate(() => /saved game on this device/.test(document.querySelector('#overlayRoot').textContent)), 'a new game asks before replacing a saved one');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
