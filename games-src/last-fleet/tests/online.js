// NODE_PATH=$(npm root -g) node tests/online.js: two tabs, one browser (rooms run through localStorage without
// Supabase). Alice creates a 3-fleet room, Bob joins and picks a house, Alice starts (the third fleet is a bot). Turns pass
// by room code; doc.waitOn names whoever the room waits on; each screen sees only its own view (no rival cargo, no
// unscouted worlds). Pause: Alice pauses, Bob sees the sheet, Bob's move is refused, Bob leaves for now and rejoins from
// Continue, Bob resumes, Alice's sheet closes. Both screens end on the same state. Then the game runs to its end and
// each tab reports one result.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await H.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 900, height: 660 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); H.watch(A, errs, 'Alice'); H.watch(B, errs, 'Bob');
  try {
    await A.goto(H.URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Alice' })); localStorage.setItem('lf:count', '3'); localStorage.setItem('lf:len', '"short"'); localStorage.setItem('lf:fastBots', 'true'); localStorage.setItem('lf:scenes', 'false'); }); await A.reload(); await B.goto(H.URL);
    for (const p of [A, B]) await p.evaluate(() => { window.LF_TEST_SPEED = 0.1; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
    await B.evaluate(() => { const f = document.getElementById('myName'); f.value = 'Bob'; f.dispatchEvent(new Event('input')); });
    await A.bringToFront(); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await H.sleep(900);
    const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent); ok(/^[A-Z0-9]{4,8}$/.test(code), 'Alice created room ' + code);
    await B.bringToFront(); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await H.sleep(1500);
    await B.click('#lobbySeats .seat button:has-text("Crimson")'); await H.sleep(1200);
    await A.bringToFront(); await H.sleep(1500);
    ok(await A.evaluate(() => { const d = window.__lf.S.doc; return d && d.seats.length === 2 && d.seats.some(s => s.name === 'Bob' && s.house === 'crimson'); }), 'Bob joined and took the Crimson Pact');
    await A.click('#startOnline'); await H.sleep(2500); await B.bringToFront(); await H.sleep(2000);
    ok(await B.evaluate(() => !!window.__lf.S.game && !document.getElementById('game').classList.contains('hidden')), 'the game starts on both screens');
    ok(await B.evaluate(() => window.__lf.S.game.players.filter(p => p.bot).length === 1), 'the empty seat is a bot');
    const aliceId = await A.evaluate(() => window.__lf.S.game.players.findIndex(p => p.cid === window.__lf.ME)), bobId = await B.evaluate(() => window.__lf.S.game.players.findIndex(p => p.cid === window.__lf.ME));
    ok(await A.evaluate(id => { const d = window.__lf.S.doc; return d.waitOn && d.waitOn[0] === window.__lf.ME && window.__lf.LF.actor(d.game) === id; }, aliceId), 'the room waits on Alice (doc.waitOn for turn alerts)');
    // Alice plays her turn: jump, land, end
    await A.bringToFront();
    await A.evaluate(async id => { const L = window.__lf; for (let i = 0; i < 30; i++) { const st = L.S.game; if (L.LF.actor(st) !== id) break; const x = L.Bots.botAction(st, id); if (!(await L.commit(id, x, true))) break; await new Promise(r => setTimeout(r, 150)); } }, aliceId);
    await H.sleep(1500); await B.bringToFront(); await H.waitFor(B, id => { const L = window.__lf; return L.LF.actor(L.S.game) === id; }, bobId, 120000); await H.sleep(800);
    ok(await B.evaluate(() => { const d = window.__lf.S.doc; return d.waitOn && d.waitOn[0] === window.__lf.ME; }), 'then it waits on Bob');
    ok(await B.evaluate(a => { const L = window.__lf, v = L.LF.view(L.S.game, L.S.viewer); return v.stations.filter(s => s.pid === a).every(s => s.cargo === null) && v.players[a].known.length === 0; }, aliceId), "Bob's view never holds Alice's cargo or scouting");
    // pause
    await A.bringToFront(); await A.click('#pauseBtn'); await H.sleep(1200); ok(await A.evaluate(() => !!document.getElementById('gsPause')), 'Alice sees the pause sheet');
    await B.bringToFront(); await H.sleep(2000); ok(await B.evaluate(() => !!document.getElementById('gsPause') && /Paused by Alice/.test(document.getElementById('gsPause').textContent)), 'Bob sees "Paused by Alice"');
    const v0 = await B.evaluate(() => window.__lf.S.game.v);
    await B.evaluate(async id => { const L = window.__lf, x = L.LF.legal(L.S.game, id)[0]; if (x) await L.commit(id, x); }, bobId); await H.sleep(1200);
    ok(await B.evaluate(v => window.__lf.S.game.v === v, v0), 'no move is accepted while paused');
    await B.click('#gsQuit'); await H.sleep(800);
    ok(await B.evaluate(() => !document.getElementById('title').classList.contains('hidden') && !!document.querySelector('#gsContinue .gs-row')), 'Bob leaves for now; the room is on his Continue list');
    await B.click('#gsContinue .gs-row .go'); await H.sleep(2500); ok(await B.evaluate(() => !!window.__lf.S.game && !!document.getElementById('gsPause')), 'Bob rejoins from Continue, still paused');
    await B.click('#gsResume'); await H.sleep(1500); await A.bringToFront(); await H.sleep(2000); ok(await A.evaluate(() => !document.getElementById('gsPause')), "Bob resumes and Alice's sheet closes");
    // Bob plays; both screens end on the same state
    await B.bringToFront(); await B.evaluate(async id => { const L = window.__lf; for (let i = 0; i < 30; i++) { const st = L.S.game; if (L.LF.actor(st) !== id) break; const x = L.Bots.botAction(st, id); if (!(await L.commit(id, x, true))) break; await new Promise(r => setTimeout(r, 150)); } }, bobId);
    await A.bringToFront(); await H.sleep(4000); await H.idle(A, 120000); await B.bringToFront(); await H.sleep(1500);
    const vA = await A.evaluate(() => window.__lf.S.game.v), vB = await B.evaluate(() => window.__lf.S.game.v);
    ok(vA === vB && vA > v0, `both screens end on the same state (v ${vA})`);
    ok(await A.evaluate(() => window.__lf.S.game.fxq.some(f => f.kind === 'jump')), "the moves arrive as fx on the other screen");
    // run the game to its end in the room (every seat played by the bot brain)
    await A.evaluate(async () => { const L = window.__lf; await L.S.room.edit(d => { let st = d.game, n = 0; while (st.phase === 'play' && n++ < 40000) { const a = L.LF.actor(st); st = L.LF.apply(st, a, L.Bots.botAction(st, a)); } d.game = st; }); });
    for (const p of [A, B]) { await p.bringToFront(); await H.sleep(2500); }
    ok(await H.waitFor(A, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 120000), 'Alice sees the end sheet');
    await B.bringToFront(); ok(await H.waitFor(B, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 120000), 'Bob sees the end sheet');
    ok(await A.evaluate(() => window.__results === 1) && await B.evaluate(() => window.__results === 1), 'each tab reports one result');
    ok(await A.evaluate(() => !(JSON.parse(localStorage.getItem('arcade:rooms:lf') || '[]').find(r => r.code === window.__lf.S.room.code && !r.gone))), 'the finished room comes off the Continue list');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
