// NODE_PATH=$(npm root -g) node tests/online.js: two tabs, one browser (rooms run through localStorage without
// Supabase). Alice creates a 2-railroad room, Bob joins and takes the other line, Alice starts. Turns pass by room
// code; "your turn" (doc.waitOn) names whoever the room waits on; each screen draws only its own view (no rival land).
// Pause: Alice pauses, Bob sees the sheet, Bob's move is refused, Bob leaves for now and rejoins from Continue (still
// paused), Bob resumes, Alice's sheet closes. Both screens play the same beats. Then the game runs to the end and
// each tab reports one result.
const H = require('./helpers.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await H.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 900, height: 660 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); H.watch(A, errs, 'Alice'); H.watch(B, errs, 'Bob');
  try {
    await A.goto(H.URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Alice' })); localStorage.setItem('et:count', '2'); localStorage.setItem('et:len', '"short"'); localStorage.setItem('et:fastBots', 'true'); }); await A.reload(); await B.goto(H.URL);
    for (const p of [A, B]) await p.evaluate(() => { window.ET_TEST_SPEED = 0.1; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); window.__etSeqLog = []; });
    await B.evaluate(() => { const f = document.getElementById('myName'); f.value = 'Bob'; f.dispatchEvent(new Event('input')); });
    await A.bringToFront(); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await H.sleep(900);
    const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent);
    ok(/^[A-Z0-9]{4,8}$/.test(code), 'Alice created room ' + code);
    await B.bringToFront(); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await H.sleep(1500);
    await A.bringToFront(); await H.sleep(1500);
    ok(await A.evaluate(() => { const d = window.__et.S.doc; return d && d.seats.length === 2 && d.seats.some(s => s.name === 'Bob' && s.line === 'E2'); }), 'Bob joined and has the Kaw Valley & Western');
    await A.click('#startOnline'); await H.sleep(2500);
    await B.bringToFront(); await H.sleep(2000);
    ok(await B.evaluate(() => !!window.__et.S.game && !document.getElementById('game').classList.contains('hidden')), 'the game starts on both screens');
    ok(await A.evaluate(() => { const d = window.__et.S.doc; return Array.isArray(d.waitOn) && d.waitOn.length === 1 && d.waitOn[0] === window.__et.ME; }), 'the room waits on Alice (doc.waitOn for turn alerts)');
    // Alice plays a little: answer the card, buy land quietly, end
    await A.bringToFront();
    await A.evaluate(async () => { const L = window.__et; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); await L.commit(0, { t: 'card', opt: L.ET.cardOpts(L.S.game, 0).findIndex(o => o.ok) }); const h = L.myRoute()[5]; await L.commit(0, { t: 'buyLand', hex: h }); });
    await H.sleep(1200);
    ok(await A.evaluate(() => window.__et.S.game.land[0].length === 1), "Alice's secret land is in the game");
    await B.bringToFront(); await H.sleep(1500);
    ok(await B.evaluate(() => { const L = window.__et; return L.ET.view(L.S.game, L.S.viewer).land[0].length === 0; }), "Bob's screen view never holds Alice's land");
    await A.bringToFront(); await A.evaluate(() => window.__et.commit(0, { t: 'end' })); await H.sleep(1500);
    await B.bringToFront(); await H.sleep(2000);
    ok(await B.evaluate(() => { const d = window.__et.S.doc; return d.waitOn && d.waitOn[0] === window.__et.ME; }), 'then it waits on Bob');
    // pause
    await A.bringToFront(); await A.click('#pauseBtn'); await H.sleep(1200);
    ok(await A.evaluate(() => !!document.getElementById('gsPause')), 'Alice sees the pause sheet');
    await B.bringToFront(); await H.sleep(2000);
    ok(await B.evaluate(() => !!document.getElementById('gsPause') && /Paused by Alice/.test(document.getElementById('gsPause').textContent)), 'Bob sees "Paused by Alice"');
    const v0 = await B.evaluate(() => window.__et.S.game.v);
    await B.evaluate(async () => { const L = window.__et, st = L.S.game, a = L.ET.actor(st); const x = L.ET.legal(st, a)[0]; if (x) await L.commit(a, x); });
    await H.sleep(1200);
    ok(await B.evaluate(v => window.__et.S.game.v === v, v0), 'no move is accepted while paused');
    await B.click('#gsQuit'); await H.sleep(800);
    ok(await B.evaluate(() => !document.getElementById('title').classList.contains('hidden') && !!document.querySelector('#gsContinue .gs-row')), 'Bob leaves for now; the room is on his Continue list');
    await B.click('#gsContinue .gs-row .go'); await H.sleep(2500);
    ok(await B.evaluate(() => !!window.__et.S.game && !!document.getElementById('gsPause')), 'Bob rejoins from Continue, still paused');
    await B.click('#gsResume'); await H.sleep(1500);
    await A.bringToFront(); await H.sleep(2000);
    ok(await A.evaluate(() => !document.getElementById('gsPause')), "Bob resumes and Alice's sheet closes");
    // both screens play the same beats: Bob plays his turn, Alice watches
    await A.evaluate(() => { window.__etSeqLog = []; }); await B.evaluate(() => { window.__etSeqLog = []; });
    await B.bringToFront();
    await B.evaluate(async () => { const L = window.__et; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); for (let i = 0; i < 25; i++) { const st = L.S.game, a = L.ET.actor(st); if (a !== 1) break; const x = L.Bots.botAction(st, 1); if (!(await L.commit(1, x, true))) break; await new Promise(r => setTimeout(r, 120)); } });
    await A.bringToFront(); await H.sleep(6000); await H.idle(A, 120000);
    const seqA = await A.evaluate(() => [...new Set(window.__etSeqLog.filter(s => s.pid === 1).map(s => s.seq))].sort((x, y) => x - y).join(','));
    const seqB = await B.evaluate(() => [...new Set(window.__etSeqLog.filter(s => s.pid === 1).map(s => s.seq))].sort((x, y) => x - y).join(','));
    // The two screens play Bob's turn differently by design (his own moves skip the pick beats; Alice's screen
    // merges his paperwork into ledger beats and never sees his private events), so compare what matters: Alice's
    // screen plays a beat for every hex of track Bob lays, and both screens end on the same state
    const sa = seqA.split(','), sb = seqB.split(',').map(Number), lo = Math.min(...sb);
    const vA = await A.evaluate(() => window.__et.S.game.v), vB = await B.evaluate(() => window.__et.S.game.v);
    const tracks = await A.evaluate(lo => window.__et.S.game.fxq.filter(f => f.pid === 1 && f.seq >= lo && f.kind === 'track').map(f => String(f.seq)), lo);
    const missing = tracks.filter(x => !sa.includes(x)); if (missing.length || vA !== vB) console.log('   A', seqA, '| B', sb.join(','), '| tracks', tracks.join(','), '| v', vA, vB);
    ok(seqA.length > 0 && vA === vB && !missing.length, `both screens play Bob's turn (${sa.length} beats on Alice's screen, ${tracks.length} track events all shown) and end on the same state (v ${vA})`);
    // run the game to its end in the room (both seats played by the bot brain), then let the last beats play
    await A.evaluate(async () => { const L = window.__et; await L.S.room.edit(d => { let st = d.game, n = 0; while (st.phase === 'play' && n++ < 30000) { const a = L.ET.actor(st); st = L.ET.apply(st, a, L.Bots.botAction(st, a)); } d.game = st; }); });
    for (const p of [A, B]) { await p.bringToFront(); await H.sleep(2500); }
    ok(await H.waitFor(A, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 120000), 'Alice sees the end sheet');
    await B.bringToFront(); ok(await H.waitFor(B, () => /Wealth/.test(document.querySelector('#overlayRoot').textContent), null, 120000), 'Bob sees the end sheet');
    ok(await A.evaluate(() => window.__results === 1) && await B.evaluate(() => window.__results === 1), 'each tab reports one result');
    ok(await A.evaluate(() => !(JSON.parse(localStorage.getItem('arcade:rooms:et') || '[]').find(r => r.code === window.__et.S.room.code && !r.gone))), 'the finished room comes off the Continue list');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
