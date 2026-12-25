// Two people online (rooms between tabs of one browser), rival gangs as setup offers them: tab A rides Jesse's gang (its
// secret stays in A), tab B the posse, and the Younger gang is a bot. Checks: the room never holds a secret, B never
// draws a gang rider, pause/refuse/leave/rejoin/resume, play to the end, both screens open and check the sealed trail.
//   NODE_PATH=$(npm root -g) node tests/online-test.js   (SHOTS=<dir> saves a picture of the end there)
const { chromium } = require('playwright');
const kit = require('./online-kit.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URL = require('./serve.js').url + '?flat=1', LIMIT = 300; // seconds the chase may take at most; one that stands still for 45 s is stuck before that
(async () => {
  const browser = await kit.launch(chromium);
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } }); await kit.ready(ctx);
  const A = await ctx.newPage(), B = await ctx.newPage(); const errs = [];
  for (const [p, n] of [[A, 'A'], [B, 'B']]) p.on('pageerror', e => errs.push(n + ': ' + e.message));
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await A.reload();
  await B.goto(URL);
  for (const [p, n] of [[A, 'Ann'], [B, 'Ben']]) { await p.bringToFront(); await p.fill('#myName', n); await p.click('.tabs [data-mode=online]'); }
  await A.bringToFront(); await A.click('#lenPick [data-l=short]');
  await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)'); const code = await A.textContent('#lobbyCode');
  await B.bringToFront(); await B.fill('#joinCode', code); await B.click('#joinRoom'); await B.waitForSelector('#lobby:not(.hidden)');
  // Ben joined as the Younger gang: the host moves him to the posse, and a bot takes the Youngers
  await A.bringToFront(); await A.locator('#lobbySeats button', { hasText: 'Ben → The posse' }).click({ timeout: 15000 });
  await A.waitForFunction(() => /Ben/.test([...document.querySelectorAll('#lobbySeats .seat')].find(x => /The posse/.test(x.textContent)).textContent), null, { timeout: 15000 });
  await A.waitForFunction(() => { const d = __jj.S.doc; return d.keys && d.seats.every(s => d.keys[s.cid]); }, null, { timeout: 15000 });
  await A.click('#startOnline');
  for (const p of [A, B]) { await p.bringToFront(); await p.waitForFunction(() => __jj.S.game && __jj.S.game.phase === 'play', null, { timeout: 60000 }); }
  // every write to the room and every look at B's screen, from the first
  let leaks = 0, writes = 0, looks = 0; const bad = [];
  const collect = async () => { for (const p of [A, B]) { const x = await kit.take(p); for (const w of x.writes) { writes++; if (w.leak) { leaks++; if (leaks < 4) console.log('LEAK', w.leak); } } bad.push(...x.bad); if (p === B) looks += x.looks; } };
  await collect(); ok(writes >= 2 && !leaks, `the room document holds no secret (${writes} writes)`);
  ok(await A.evaluate(() => __jj.view() === 'j' && !!__jj.S.game && !__jj.S.game.secret && !!__jj.full().secret && [100, 101, 102].every(i => __jj.R._debug.disp()[i] != null)), 'A (Jesse\'s gang) draws its riders from the secret kept on its own device');
  ok(await B.evaluate(() => __jj.view() === 'l' && __jj.R._debug.disp().slice(100, 106).every(x => x == null) && !__jj.S.game.secret && !__jj.full()), 'B (posse) never draws a gang rider');
  for (const p of [A, B]) await kit.play(p);
  const t0 = Date.now(), until = async (p, fn, s) => { const moves = kit.moving(A, s); for (;;) { await collect(); if (await p.evaluate(fn)) return true; if (!await moves()) return false; await sleep(150); } };
  await until(A, () => __jj.S.game.slot >= 3, LIMIT);
  const slot0 = await A.evaluate(() => __jj.S.game.slot); ok(slot0 >= 3, 'online: the chase moves along (round ' + slot0 + ')');
  // pause from A, with B about to ride
  await kit.hold(B, true); ok(await until(B, () => __jj.canAct() && __jj.S.game.turn > 0, 60), 'B is about to ride');
  await A.bringToFront(); await A.click('#pauseBtn'); await A.waitForSelector('#gsPause', { timeout: 10000 }).catch(() => {});
  ok(await A.isVisible('#gsPause'), 'A sees the pause sheet');
  await B.bringToFront(); await B.waitForSelector('#gsPause', { timeout: 10000 }).catch(() => {}); ok(await B.isVisible('#gsPause'), 'B sees the pause sheet');
  const seqB = await B.evaluate(() => { const g = __jj.S.game, L = __jj.JJ.lawLegs(g, g.turn)[0], s = g.fx.seq; __jj.commit(g.turn, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); return s; });
  const told = await B.waitForFunction(() => /paused/i.test(document.querySelector('#toasts').textContent), null, { timeout: 3000, polling: 20 }).then(() => true).catch(() => false);
  await sleep(1500); const seqs = await Promise.all([A, B].map(p => p.evaluate(() => __jj.S.game.fx.seq)));
  ok(told, 'B\'s move is refused while paused, and says so'); ok(seqs.every(s => s === seqB), 'and the chase stands still on both screens (' + seqs + ')');
  await B.click('#gsQuit'); await sleep(500); ok(await B.isVisible('#title'), 'B leaves for now');
  ok(await B.isVisible('#gsContinue .gs-row'), 'the room is on B\'s Continue list');
  await B.click('#gsContinue .btn.go'); await B.waitForFunction(() => !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 15000 });
  await B.waitForSelector('#gsPause', { timeout: 10000 }).catch(() => {}); ok(await B.isVisible('#gsPause') && await B.evaluate(s => __jj.S.game.fx.seq === s, seqB), 'B is straight back in the room, still paused');
  await B.click('#gsResume');
  await A.bringToFront(); ok(await A.waitForFunction(() => !document.querySelector('#gsPause'), null, { timeout: 15000 }).then(() => true).catch(() => false), 'B resumed and A\'s sheet closed');
  await kit.hold(B, false);
  // to the end
  await until(A, () => __jj.S.game.phase === 'over', LIMIT); await until(B, () => __jj.S.game.phase === 'over', 20);
  for (const [p, n] of [[A, 'A'], [B, 'B']]) {
    await p.bringToFront(); await p.waitForSelector('#overlayRoot .tierBadge', { timeout: 20000 }).catch(() => {});
    const e = await p.evaluate(() => ({ over: __jj.S.game.phase === 'over', honest: __jj.S.game.phase === 'over' && window.JJG.verify(__jj.S.game).ok, sheet: (document.querySelector('#overlayRoot .sheet') || {}).textContent || '' }));
    ok(e.over && e.honest && /checked: every ride was honest/.test(e.sheet), `${n}: the chase ended and the sealed trail checks out (${e.sheet.slice(0, 60)})`);
  }
  if (process.env.SHOTS) await B.screenshot({ path: process.env.SHOTS + '/after-online-end-posse.jpg', quality: 80 });
  await collect();
  ok(leaks === 0 && writes > 40, `the room never held the secret during play (${writes} writes, ${Math.round((Date.now() - t0) / 1000)} s)`);
  ok(!bad.length && looks > 40, `B never drew the gang during play (${looks} looks) ${bad.slice(0, 3).join(' | ')}`);
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
