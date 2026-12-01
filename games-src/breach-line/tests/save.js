// NODE_PATH=$(npm root -g) node tests/save.js: pause, save and come back (local games).
// (a) vs the Hive bot: a few moves, pause during the Hive's turn (no bot moves while paused), Save and quit, reload,
//     Continue: the state is identical, the Hive carries on, and play goes on to a normal finish (autopilot), with one
//     result report and the save cleared.
// (b) Be the Hive: Save and quit from the menu, reload with ?resume=1: the game comes back by itself.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const snap = p => p.evaluate(() => { const st = window.__bl.S.game; return JSON.stringify({ v: st.v, turn: st.turn, mons: st.mons, mechs: st.mechs, walls: st.walls, cities: st.cities, hands: st.hands, hive: st.hive, mother: st.mother }); });
(async () => {
  const b = await H.launch(), p = await b.newPage({ viewport: { width: 1000, height: 700 } }), errs = []; H.watch(p, errs, 'A');
  await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('bl:fastBots', 'true'); }); await p.reload();
  const prep = () => p.evaluate(() => { window.BL_TEST_SPEED = 0.05; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
  await prep();
  await p.click('#startDef'); await H.myTurn(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); const x = L.BL.legal(st, a).find(q => q.t === 'pilot' && q.kind === 'move'); L.commit(a, x); });
  ok(await H.waitFor(p, () => { const s = JSON.parse(localStorage.getItem('arcade:save:bl') || 'null'); return !!(s && s.payload && s.payload.game && s.payload.game.v === window.__bl.S.game.v); }, null, 20000), 'the game saves after every move');
  // end the turn and pause while the Hive bot plays
  await p.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); });
  await H.waitFor(p, () => window.__bl.S.game.turn.side === 'hive', null, 20000);
  await p.click('#pauseBtn'); await H.sleep(300);
  ok(await p.evaluate(() => !!document.getElementById('gsPause')), 'the pause sheet shows');
  const v0 = await p.evaluate(() => window.__bl.S.game.v); await H.sleep(3000);
  ok(v0 === await p.evaluate(() => window.__bl.S.game.v), 'no bot moves while paused');
  const before = await snap(p);
  await p.click('#gsQuit'); await H.sleep(400);
  ok(await p.evaluate(() => !document.getElementById('title').classList.contains('hidden')), 'Save and quit goes back to the start screen');
  await p.reload(); await prep(); await H.sleep(500);
  ok(await p.evaluate(() => !!document.querySelector('#gsContinue .gs-row .go')), 'the Continue card shows the saved game');
  const saved = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('arcade:save:bl')).payload.game; return JSON.stringify({ v: st.v, turn: st.turn, mons: st.mons, mechs: st.mechs, walls: st.walls, cities: st.cities, hands: st.hands, hive: st.hive, mother: st.mother }); });
  ok(before === saved, 'the save holds the game exactly as it was paused');
  const after = await p.evaluate(() => { document.querySelector('#gsContinue .gs-row .go').click(); const st = window.__bl.S.game; return JSON.stringify({ v: st.v, turn: st.turn, mons: st.mons, mechs: st.mechs, walls: st.walls, cities: st.cities, hands: st.hands, hive: st.hive, mother: st.mother }); });
  ok(before === after, 'the resumed game is exactly as it was');
  ok(await H.waitFor(p, v => window.__bl.S.game.v > v, JSON.parse(before).v, 60000), 'the Hive carries on after Continue');
  await H.autopilot(p, true);
  ok(await H.waitFor(p, () => window.__bl.S.game && window.__bl.S.game.phase === 'over' && !!document.querySelector('#overlayRoot .big2'), null, 1500000), 'the game goes on to a normal finish');
  await H.sleep(600);
  ok(await p.evaluate(() => window.__results === 1), 'one result report');
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('arcade:save:bl') || '{}').payload), 'the save is cleared when the game ends');
  ok(await p.evaluate(() => /Who you fought/.test(document.querySelector('#overlayRoot').textContent)), 'game over says who you fought');
  await H.autopilot(p, false);
  // (b) Be the Hive, resumed with ?resume=1
  await p.goto(H.URL); await prep();
  await p.click('.tabs [data-mode=hive]'); await p.click('#startHive'); await H.myTurn(p);
  await p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); L.commit(a, L.Bots.botAction(st, a)); });
  await H.idle(p);
  const hb = await snap(p);
  await p.click('#menuBtn'); await p.click('#mLeave'); await H.sleep(400);
  await p.goto(H.URL + '?resume=1'); await H.sleep(1500);
  ok(hb === await snap(p), 'Be the Hive: ?resume=1 brings the same game back');
  ok(await p.evaluate(() => window.__bl.S.mode === 'local' && window.__bl.S.game.players.find(q => q.side === 'hive').bot === false), 'you are still the Hive');
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
