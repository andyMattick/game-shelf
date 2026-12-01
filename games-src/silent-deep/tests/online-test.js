// Two tabs online (rooms between tabs of one browser, as with no server set up).
// (1) The Hunt: tab A is the Nautilus (and the referee), tab B the fleet, plus a bot commander. The room never holds
//     the sub; the fleet's orders wait for the sub's seal; pause, a refused move, Leave for now, rejoin from Continue,
//     Resume; play to the end; both screens replay the sealed orders and check them.
// (2) Two Subs co-op: tab A and tab B are both submarines. B's view travels encrypted; the room never holds B's sub.
const { launch, page, wait, until, ok, done, URL } = require('./_util');
const roomDoc = (p, code) => p.evaluate(c => JSON.parse(localStorage.getItem('sd-room-' + c)), code);
async function both(A, B, fn) { for (const p of [A, B]) { await p.bringToFront(); await fn(p); } }
async function playUntil(A, B, cond, ms) {
  const t0 = Date.now();
  for (;;) {
    for (const p of [A, B]) { await p.bringToFront(); await p.evaluate(() => { if (document.querySelector('.cards button')) document.querySelector('.cards button').click(); if (window.__sdTest && __sdTest.canPlan()) __sdTest.playBot(); }); await wait(500); }
    if (await cond()) return true;
    if (Date.now() - t0 > ms) return false;
  }
}
(async () => {
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 1100, height: 760 } });
  const A = await page(ctx, null, 0.1), B = await page(ctx, null, 0.1);
  await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload(); await B.goto(URL);
  // ---- (1) The Hunt ----
  await A.click('.tabs [data-tab=online]'); await A.click('#joinSide [data-s=sub]'); await A.click('#createRoom');
  await until(A, () => document.querySelector('#lobbyCode').textContent.length === 5, null, 10000, 'room made');
  const code = await A.evaluate(() => document.querySelector('#lobbyCode').textContent);
  await B.bringToFront(); await B.click('.tabs [data-tab=online]'); await B.click('#joinSide [data-s=alien]'); await B.fill('#joinCode', code); await B.click('#joinRoom');
  await until(B, () => !document.querySelector('#lobby').classList.contains('hidden'), null, 10000, 'B in lobby');
  await A.bringToFront(); await until(A, () => document.querySelectorAll('#lobbySeats .seat').length === 2, null, 10000, 'A sees B');
  await A.click('#addBotAlien'); await until(A, () => document.querySelectorAll('#lobbySeats .seat').length === 3, null, 10000, 'bot seat');
  await A.click('#startOnline');
  await until(A, () => !!(window.__sd.view), null, 20000, 'A in game');
  await B.bringToFront(); await until(B, () => !!(window.__sd.view), null, 20000, 'B in game');
  ok(await B.evaluate(() => __sd.view.side === 'alien'), 'B sees the fleet\'s console');
  await A.bringToFront(); await until(A, () => !!document.querySelector('.cards button'), null, 10000, 'card');
  ok(await A.evaluate(() => __sd.view.side === 'sub'), 'A sees the Nautilus\'s instruments');
  let doc = await roomDoc(A, code);
  const sec = await A.evaluate(c => JSON.parse(localStorage.getItem('sd:sec:' + c)), code);
  ok(sec && sec.st && sec.st.subs[0], 'the referee (the sub\'s device) keeps the sea in its own storage');
  ok(!/"subs"|"monsters"|"me"|"track"|"rs"/.test(JSON.stringify(doc)), 'the room holds no sub, no monsters and no dice');
  ok(doc.seedHash && doc.seedHash.length === 64, 'the seed is sealed (sha-256)');
  // B orders first: they wait on B's device until the sub seals
  await B.bringToFront(); await until(B, () => __sdTest.canPlan(), null, 20000, 'B can plan'); await B.evaluate(() => __sdTest.playBot()); await wait(1500);
  doc = await roomDoc(B, code);
  ok(doc.t.aready[1] && !doc.t.aorders[1], 'the fleet\'s orders wait on its own device until the sub has sealed');
  await A.bringToFront(); await A.click('.cards button'); await until(A, () => __sdTest.canPlan(), null, 20000, 'A can plan'); await A.evaluate(() => __sdTest.playBot()); await wait(1200);
  doc = await roomDoc(A, code);
  ok(doc.t && doc.t.turn === 1 && /^[0-9a-f]{64}$/.test(doc.t.sealed[0] || '') || (doc.game && doc.game.turn === 2), 'the sub\'s orders go in as a seal, not the orders');
  await B.bringToFront(); await wait(2000); await A.bringToFront();
  await until(A, () => window.__sd.doc && __sd.doc.game && __sd.doc.game.turn === 2, null, 20000, 'turn 2');
  doc = await roomDoc(A, code);
  ok(doc.log.aorders[0].orders[1] && doc.log.aorders[0].orders[2], 'the fleet\'s orders (a person\'s and a bot\'s) are logged for the check');
  ok(!/"subs"|"monsters"|"me"|"track"/.test(JSON.stringify(doc)), 'still no sub in the room after a turn');
  // pause
  await until(A, () => !__sdTest.R().busy(), null, 30000, 'A replay done');
  await A.click('#pauseBtn');
  await until(A, () => !!document.querySelector('#gsPause'), null, 5000, 'A pause sheet');
  await B.bringToFront(); await until(B, () => !!document.querySelector('#gsPause'), null, 10000, 'B sees the pause');
  ok(await B.evaluate(() => document.querySelector('#gsPause h2').textContent.includes('Paused by')), 'B sees "Paused by …"');
  const refused = await B.evaluate(() => __sdTest.playBot());
  ok(!refused, 'B can\'t give orders while paused');
  await B.click('#gsQuit');
  ok(await B.isVisible('#title h1'), 'B leaves for now');
  await until(B, () => !!document.querySelector('#gsContinue .go'), null, 5000, 'continue');
  await B.click('#gsContinue .go');
  await until(B, () => !!document.querySelector('#gsPause'), null, 15000, 'B back, still paused');
  ok(true, 'B rejoins from Continue, straight back into the paused game');
  await B.click('#gsResume');
  await A.bringToFront(); await until(A, () => !document.querySelector('#gsPause'), null, 15000, 'A sheet closes');
  ok(true, 'B resumed: A\'s pause sheet closes');
  // play to the end
  const fin = await playUntil(A, B, async () => { const d = await roomDoc(A, code); return d.game && d.game.phase === 'over' && d.reveal; }, 400000);
  ok(fin, 'the game plays to the end');
  for (const [p, n] of [[A, 'A'], [B, 'B']]) { await p.bringToFront(); await until(p, () => window.__sd.verify && window.__sd.verify.why !== 'checking', null, 30000, n + ' verify'); const v = await p.evaluate(() => __sd.verify); ok(v.ok, `${n}: every sealed order opened and the whole game replayed to the same readings (${v.why || 'ok'})`); }
  await A.bringToFront(); await until(A, () => !!document.querySelector('.sheet h2'), null, 30000, 'end sheet');
  ok(await A.evaluate(() => /Every turn checked/.test(document.querySelector('.sheet').textContent)), 'the end sheet says every turn was checked');
  ok(!A.errs.length && !B.errs.length, 'no page errors ' + A.errs.concat(B.errs).slice(0, 3).join(' | '));
  // ---- (2) Two Subs co-op: B's sub travels encrypted ----
  await A.goto(URL); await B.goto(URL);
  await A.bringToFront(); await A.click('.tabs [data-tab=online]'); await A.click('#modePick [data-m=coop]'); await A.click('#joinSide [data-s=sub]'); await A.click('#createRoom');
  await until(A, () => document.querySelector('#lobbyCode').textContent.length === 5, null, 10000, 'room 2');
  const code2 = await A.evaluate(() => document.querySelector('#lobbyCode').textContent);
  await B.bringToFront(); await B.click('.tabs [data-tab=online]'); await B.click('#joinSide [data-s=sub]'); await B.fill('#joinCode', code2); await B.click('#joinRoom');
  await A.bringToFront(); await until(A, () => document.querySelectorAll('#lobbySeats .seat').length === 2, null, 10000, 'B joined');
  await A.click('#addBotAlien'); await until(A, () => document.querySelectorAll('#lobbySeats .seat').length === 3, null, 10000, 'bot');
  await A.click('#startOnline');
  await B.bringToFront(); await until(B, () => !!(window.__sd.view && __sd.view.me), null, 30000, 'B gets its sub view');
  const sec2 = await A.evaluate(c => JSON.parse(localStorage.getItem('sd:sec:' + c)), code2);
  const bv = await B.evaluate(() => __sd.view.me);
  ok(bv.x === sec2.st.subs[1].x && bv.y === sec2.st.subs[1].y, 'B\'s screen shows its own sub, decrypted from the room');
  doc = await roomDoc(A, code2);
  ok(doc.subOut && doc.subOut[1] && doc.subOut[1].ct && doc.subOut[1].iv && !doc.subOut[1].plain, 'B\'s view is in the room only as ciphertext (AES-GCM)');
  ok(!JSON.stringify(doc).includes(`"x":${sec2.st.subs[1].x},"y":${sec2.st.subs[1].y}`), 'the room never holds B\'s position in clear');
  const fin2 = await playUntil(A, B, async () => { const d = await roomDoc(A, code2); return d.game && d.game.turn >= 3; }, 200000);
  ok(fin2, 'two turns with an encrypted sub');
  doc = await roomDoc(A, code2);
  ok(doc.log.seals[0] && /^[0-9a-f]{64}$/.test(doc.log.seals[0].seals[1] || ''), 'B\'s orders were sealed in the room too');
  const fin3 = await playUntil(A, B, async () => { const d = await roomDoc(A, code2); return d.game && d.game.phase === 'over' && d.reveal; }, 400000);
  ok(fin3, 'the co-op game plays to the end');
  await B.bringToFront(); await until(B, () => window.__sd.verify && window.__sd.verify.why !== 'checking', null, 30000, 'B verify 2'); ok(await B.evaluate(() => __sd.verify.ok), 'B checked the whole co-op game');
  ok(!A.errs.length && !B.errs.length, 'no page errors (co-op) ' + A.errs.concat(B.errs).slice(0, 3).join(' | '));
  await b.close(); done('online');
})().catch(e => { console.error(e); process.exit(1); });
