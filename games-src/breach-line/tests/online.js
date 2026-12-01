// NODE_PATH=$(npm root -g) node tests/online.js [full|short]: two tabs, one browser (rooms run through localStorage
// without Supabase). Alice creates a room and adds a bot defender; Bob joins and takes the Hive; Alice starts.
// Pause: Alice pauses, Bob sees the sheet, Bob's move is refused, Bob leaves for now and rejoins from Continue (still
// paused), Bob resumes, Alice's sheet closes. Watching: both tabs see the same beats for the bot defender's turn.
// Then both play to the end on autopilot: the tabs stay in sync, each posts one result, and "your turn" (doc.waitOn)
// names whoever the room is waiting on.
const H = require('./helpers.js');
const FULL = process.argv[2] !== 'short';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await H.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 820, height: 640 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); H.watch(A, errs, 'Alice'); H.watch(B, errs, 'Bob');
  await A.goto(H.URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Alice' })); }); await A.reload(); await B.goto(H.URL);
  for (const p of [A, B]) await p.evaluate(() => { window.BL_TEST_SPEED = 0.08; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
  await B.evaluate(() => { const f = document.getElementById('myName'); f.value = 'Bob'; f.dispatchEvent(new Event('input')); });
  await A.bringToFront(); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await H.sleep(800);
  const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent);
  ok(/^[A-Z0-9]{4,8}$/.test(code), 'Alice created room ' + code);
  await A.click('#addBot'); await H.sleep(600);
  await B.bringToFront(); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await H.sleep(1500);
  await B.click('#lobbySeats button:has-text("Be the Hive")'); await H.sleep(1200);
  await A.bringToFront(); await H.sleep(1500);
  ok(await A.evaluate(() => { const d = window.__bl.S.doc; return d && d.seats.length === 3 && d.seats.some(s => s.name === 'Bob' && s.side === 'hive'); }), 'Bob joined and took the Hive; a bot defends beside Alice');
  await A.click('#startOnline'); await H.sleep(2500);
  await B.bringToFront(); await H.sleep(2000);
  ok(await B.evaluate(() => !!window.__bl.S.game && !document.getElementById('game').classList.contains('hidden')), 'the game starts on both screens');
  ok(await B.evaluate(() => { const st = window.__bl.S.game, me = st.players.find(p => p.cid === window.__bl.ME); return me && me.side === 'hive' && !me.bot; }), 'Bob is the Hive (a person)');
  ok(await A.evaluate(() => { const d = window.__bl.S.doc; return Array.isArray(d.waitOn) && d.waitOn.length === 1 && d.waitOn[0] === window.__bl.ME; }), 'the room waits on Alice (doc.waitOn for turn alerts)');
  // Bob's view never holds the defenders' cards; Alice's never the Hive's
  ok(await B.evaluate(() => { const L = window.__bl, v = L.BL.view(L.S.game, L.S.viewer); return Object.values(v.hands).every(h => h.every(x => x === -1)); }), 'the Hive player\'s board view has no defender cards in it');
  // a few moves: Alice ends her turn, the bot defender and Bob play
  await A.bringToFront(); await A.evaluate(() => { const L = window.__bl, st = L.S.game; L.commit(L.BL.actor(st), { t: 'end' }); }); await H.sleep(1500);
  await B.bringToFront(); await H.autopilot(B, true); await H.sleep(3000); await H.autopilot(B, false);
  // pause
  await A.bringToFront(); await H.sleep(1200); await A.click('#pauseBtn'); await H.sleep(1200);
  ok(await A.evaluate(() => !!document.getElementById('gsPause')), 'Alice sees the pause sheet');
  await B.bringToFront(); await H.sleep(2000);
  ok(await B.evaluate(() => !!document.getElementById('gsPause') && /Paused by Alice/.test(document.getElementById('gsPause').textContent)), 'Bob sees "Paused by Alice"');
  const v0 = await B.evaluate(() => window.__bl.S.game.v);
  await B.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); if (a >= 0) { const x = L.BL.legal(st, a)[0]; if (x) L.commit(a, x); } });
  await H.sleep(1500);
  ok(await B.evaluate(v => window.__bl.S.game.v === v, v0), 'no move is accepted while paused');
  await B.click('#gsQuit'); await H.sleep(800);
  ok(await B.evaluate(() => !document.getElementById('title').classList.contains('hidden') && !!document.querySelector('#gsContinue .gs-row')), 'Bob leaves for now; the room is on his Continue list');
  await B.click('#gsContinue .gs-row .go'); await H.sleep(2500);
  ok(await B.evaluate(() => !!window.__bl.S.game && !!document.getElementById('gsPause')), 'Bob rejoins from Continue, still paused');
  await B.click('#gsResume'); await H.sleep(1500);
  await A.bringToFront(); await H.sleep(2000);
  ok(await A.evaluate(() => !document.getElementById('gsPause')), "Bob resumes and Alice's sheet closes");
  // both screens watch the bot defender's turn with the same beats
  await H.autopilot(A, true); await H.autopilot(B, true);
  const botTurn = async p => p.evaluate(() => { const L = window.__bl, st = L.S.game, a = L.BL.actor(st); return a >= 0 && st.players[a].bot && st.players[a].side === 'def'; });
  const windows = []; let total = 0;
  for (let w = 0; w < 6 && total < 25; w++) {
    let got = false;
    for (let i = 0; i < 80 && !got; i++) { for (const p of [A, B]) { await p.bringToFront(); await H.sleep(400); } if (await botTurn(A)) got = true; }
    if (!got) break;
    await H.autopilot(A, false); await H.autopilot(B, false);
    await A.bringToFront(); const seq0 = await A.evaluate(() => window.__bl.S.game.fx.seq);
    for (let i = 0; i < 60; i++) { let done = true; for (const p of [A, B]) { await p.bringToFront(); await H.sleep(500); if (await botTurn(p) || await p.evaluate(() => window.__bl.R.busy())) done = false; } if (done) break; }
    const seq1 = await A.evaluate(() => window.__bl.S.game.fx.seq);
    const n = await A.evaluate(([a, b]) => window.__bl.R._debug.started().filter(s => s.seq > a && s.seq <= b && s.tag !== 'turn').length, [seq0, seq1]);
    windows.push([seq0, seq1]); total += n;
    await H.autopilot(A, true); await H.autopilot(B, true);
  }
  const beats = p => p.evaluate(W => window.__bl.R._debug.started().filter(s => s.tag !== 'turn' && W.some(([a, b]) => s.seq > a && s.seq <= b)).map(s => s.seq + ':' + s.tag).join(' '), windows);
  await A.bringToFront(); const tagsA = await beats(A); await B.bringToFront(); const tagsB = await beats(B);
  if (tagsA !== tagsB) { const x = tagsA.split(' '), y = tagsB.split(' '); let i = 0; while (x[i] === y[i]) i++; console.log('   differ at', i, 'A:', x.slice(Math.max(0, i - 3), i + 5).join(' '), '| B:', y.slice(Math.max(0, i - 3), i + 5).join(' ')); }
  ok(total >= 10 && tagsA === tagsB, `both screens play the same beats for the bot defender's turns (${windows.length} turns, ${tagsA.split(' ').length} steps)`);
  // play on
  const t0 = Date.now();
  for (;;) {
    for (const p of [A, B]) { await p.bringToFront(); await H.sleep(1000); }
    const s = await A.evaluate(() => { const st = window.__bl.S.game; return st ? { v: st.v, phase: st.phase, n: st.turn.n } : null; });
    if (!s) break; if (FULL ? s.phase === 'over' : s.n >= 6) break;
    if (Date.now() - t0 > (FULL ? 1500e3 : 400e3)) { console.log('timed out at', JSON.stringify(s)); break; }
  }
  await H.autopilot(A, false); await H.autopilot(B, false);
  for (let i = 0; i < 3; i++) for (const p of [A, B]) { await p.bringToFront(); await H.sleep(2000); }
  const va = await A.evaluate(() => window.__bl.S.game.v), vb = await B.evaluate(() => window.__bl.S.game.v);
  ok(va === vb, `both tabs in sync (v ${va} / ${vb})`);
  if (FULL) {
    ok(await A.evaluate(() => window.__bl.S.game.phase === 'over'), 'the game reached its end');
    for (let i = 0; i < 4; i++) for (const p of [A, B]) { await p.bringToFront(); await H.sleep(2500); }
    ok((await A.evaluate(() => window.__results)) === 1 && (await B.evaluate(() => window.__results)) === 1, 'each tab posted one result');
    const res = await A.evaluate(() => { const st = window.__bl.S.game; return st.winner; });
    ok(await B.evaluate(w => /Who you fought/.test(document.getElementById('overlayRoot').textContent) && /RIFT SEALED|COAST HAS FALLEN/.test(document.getElementById('overlayRoot').textContent), res), 'game over shows on Bob\'s screen, with who he fought');
  }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
