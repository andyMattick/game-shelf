// node tests/online.js [theater]: two tabs, one browser (rooms run through localStorage without Supabase).
// Alice creates a room, Bob joins, Alice starts. Then the pause test from the save brief: Alice pauses, Bob sees the
// sheet, Bob's move is refused, Bob leaves for now and rejoins from Continue (still paused), Bob resumes, Alice's sheet
// closes and play goes on. Then both play to the end on autopilot: the tabs stay in sync and each posts one result.
const { launch, watch, autopilot, sleep, waitFor, URL } = require('./helpers.js');
const TH = process.argv[2] || 'eastern', FULL = process.argv[3] !== 'short';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [], ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, errs, 'Alice'); watch(B, errs, 'Bob');
  await A.goto(URL); await A.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Alice' })); }, TH);
  await A.reload(); await B.goto(URL);
  for (const p of [A, B]) await p.evaluate(() => { window.IF_TEST_SPEED = 0.05; window.__results = 0; window.addEventListener('arcade:result', () => window.__results++); });
  await B.evaluate(() => { const pr = document.getElementById('myName'); pr.value = 'Bob'; pr.dispatchEvent(new Event('input')); });
  await A.bringToFront(); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await sleep(800);
  const code = await A.evaluate(() => document.getElementById('lobbyCode').textContent);
  ok(/^[A-Z0-9]{4,8}$/.test(code), 'Alice created room ' + code);
  await B.bringToFront(); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
  await A.bringToFront(); await sleep(1500);
  ok(await A.evaluate(() => window.__if.S.doc && window.__if.S.doc.seats.length === 2), 'Bob is in the lobby');
  await A.click('#startOnline'); await sleep(2500);
  await B.bringToFront(); await sleep(1500);
  ok(await B.evaluate(() => !!window.__if.S.game && !document.getElementById('game').classList.contains('hidden')), 'the war starts on both screens');
  // a few moves first
  await A.bringToFront(); await autopilot(A, true); await sleep(2500); await autopilot(A, false); await sleep(800);
  // pause
  await A.click('#pauseBtn'); await sleep(1200);
  ok(await A.evaluate(() => !!document.getElementById('gsPause')), 'Alice sees the pause sheet');
  await B.bringToFront(); await sleep(2000);
  ok(await B.evaluate(() => !!document.getElementById('gsPause') && /Paused by Alice/.test(document.getElementById('gsPause').textContent)), 'Bob sees "Paused by Alice"');
  const v0 = await B.evaluate(() => window.__if.S.game.v);
  await B.evaluate(() => { const I = window.__if, st = I.S.game, me = st.players.find(p => p.cid === I.ME); I.commit(me.powers[0], { t: 'pref', seat: me.id, choose: true }); });
  await sleep(1500);
  ok(await B.evaluate(v => window.__if.S.game.v === v && !window.__if.S.game.players.find(p => p.cid === window.__if.ME).choose, v0), "Bob's move is refused while paused");
  await B.click('#gsQuit'); await sleep(800);
  ok(await B.evaluate(() => !document.getElementById('title').classList.contains('hidden') && !!document.querySelector('#gsContinue .gs-row')), 'Bob leaves for now; the room is on his Continue list');
  await B.click('#gsContinue .gs-row .go'); await sleep(2500);
  ok(await B.evaluate(() => !!window.__if.S.game && !!document.getElementById('gsPause')), 'Bob rejoins from Continue, still paused');
  await B.click('#gsResume'); await sleep(1500);
  await A.bringToFront(); await sleep(2000);
  ok(await A.evaluate(() => !document.getElementById('gsPause')), "Bob resumes and Alice's sheet closes");
  // play on
  await autopilot(A, true); await autopilot(B, true);
  const target = FULL ? 'over' : 'round3';
  let last = 0; const t0 = Date.now();
  for (;;) {
    for (const p of [A, B]) { await p.bringToFront(); await sleep(1200); }
    const s = await A.evaluate(() => { const st = window.__if.S.game; return st ? { v: st.v, phase: st.phase, round: st.round } : null; });
    if (!s) break;
    if (FULL ? s.phase === 'over' : s.round >= 3) break;
    if (Date.now() - t0 > (FULL ? 1500e3 : 400e3)) { console.log('timed out at', JSON.stringify(s)); break; }
    if (s.v !== last) last = s.v;
  }
  await autopilot(A, false); await autopilot(B, false);
  for (let i = 0; i < 3; i++) for (const p of [A, B]) { await p.bringToFront(); await sleep(2000); }
  const va = await A.evaluate(() => window.__if.S.game.v), vb = await B.evaluate(() => window.__if.S.game.v);
  ok(va === vb, `both tabs in sync (v ${va} / ${vb})`);
  if (FULL) {
    ok(await A.evaluate(() => window.__if.S.game.phase === 'over'), 'the war reached its end');
    for (const p of [A, B]) { await p.bringToFront(); await sleep(1800); }
    ok((await A.evaluate(() => window.__results)) === 1 && (await B.evaluate(() => window.__results)) === 1, 'each tab posted one result');
  }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
