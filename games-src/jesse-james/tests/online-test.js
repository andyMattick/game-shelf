// Two tabs online (rooms between tabs of one browser): tab A rides as Jesse (his secret stays in A), tab B as a lawman.
// Checks: the room never holds the secret, B never draws Jesse, pause/refuse/leave/rejoin/resume, play to the end,
// both screens open and check the sealed log.   NODE_PATH=$(npm root -g) node tests/online-test.js
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const URL = 'http://localhost:8800/jesse-james/index.html';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
  const A = await ctx.newPage(), B = await ctx.newPage(); const errs = [];
  for (const [p, n] of [[A, 'A'], [B, 'B']]) p.on('pageerror', e => errs.push(n + ': ' + e.message));
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await A.reload();
  await B.goto(URL);
  for (const [p, n] of [[A, 'Ann'], [B, 'Ben']]) { await p.bringToFront(); await p.fill('#myName', n); await p.evaluate(() => { window.JJ_TEST_SPEED = 0.1; }); await p.click('.tabs [data-mode=online]'); }
  await A.bringToFront(); await A.click('#lawPick [data-n="2"]'); await A.click('#lenPick [data-l=short]');
  await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)'); const code = await A.textContent('#lobbyCode');
  await B.bringToFront(); await B.fill('#joinCode', code); await B.click('#joinRoom'); await B.waitForSelector('#lobby:not(.hidden)');
  await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat').length >= 2, null, { timeout: 15000 });
  await A.click('#startOnline');
  await A.waitForFunction(() => __jj.S.game && __jj.S.game.phase === 'play', null, { timeout: 20000 });
  const roomKey = 'jj-room-' + code;
  const leak = async () => A.evaluate(k => { const d = localStorage.getItem(k) || ''; return /"secret"|"path"|"needClothes"/.test(d.replace(/"reveal":\{.*$/, '')); }, roomKey);
  ok(!(await leak()), 'the room document holds no secret');
  ok(await A.evaluate(() => __jj.view() === 'j' && !!__jj.S.game && !__jj.S.game.secret && __jj.R._debug.disp()[0] != null), 'A (Jesse) draws himself from the secret kept on his own device');
  await B.bringToFront(); await B.waitForFunction(() => __jj.S.game && __jj.S.game.phase === 'play', null, { timeout: 20000 });
  ok(await B.evaluate(() => __jj.view() === 'l' && __jj.R._debug.disp()[0] == null && !__jj.S.game.secret), 'B (posse) never draws Jesse');
  // play: whoever's turn it is acts with the bot's choice
  let leaks = 0, bPeek = 0;
  async function playSome(n, until) {
    for (let i = 0; i < n; i++) {
      for (const p of [A, B]) {
        await p.bringToFront();
        await p.evaluate(() => { const S = __jj.S, g = S.game; if (!g || g.phase !== 'play' || __jj.R.busy() || S.acting) return; const pl = g.players.find(q => q.pieces.includes(g.turn)); if (pl.bot || pl.cid !== S.room.me) return; const F = g.turn === 0 ? __jj.full() : g; if (!F) return; __jj.commit(g.turn, __jj.JJ.botAction(F, g.turn)); });
        await sleep(250);
      }
      if (await leak()) leaks++;
      if (await B.evaluate(() => __jj.S.game.phase !== 'over' && __jj.R._debug.disp()[0] != null)) bPeek++;
      if (until && await A.evaluate(until)) return;
    }
  }
  await playSome(12);
  const slot0 = await A.evaluate(() => __jj.S.game.slot);
  ok(slot0 >= 2, 'online: the chase moves along (round ' + slot0 + ')');
  // pause from A
  await A.bringToFront(); await A.click('#pauseBtn'); await sleep(1500);
  ok(await A.isVisible('#gsPause'), 'A sees the pause sheet');
  await B.bringToFront(); await B.waitForSelector('#gsPause', { timeout: 10000 }); ok(true, 'B sees the pause sheet');
  const seqB = await B.evaluate(() => __jj.S.game.fx.seq);
  await B.evaluate(() => { const g = __jj.S.game; const pi = g.pieces.findIndex((x, i) => i > 0 && g.players.find(q => q.pieces.includes(i)).cid === __jj.S.room.me); if (pi > 0) { const L = __jj.JJ.lawLegs(g, pi)[0]; __jj.commit(pi, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); } });
  await sleep(1500); ok(await B.evaluate(s => __jj.S.game.fx.seq === s, seqB), 'B\'s move is refused while paused');
  await B.click('#gsQuit'); await sleep(500); ok(await B.isVisible('#title'), 'B leaves for now');
  ok(await B.isVisible('#gsContinue .gs-row'), 'the room is on B\'s Continue list');
  await B.click('#gsContinue .btn.go'); await B.waitForFunction(() => !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 15000 });
  await B.waitForSelector('#gsPause', { timeout: 10000 }); ok(true, 'B is straight back in the room, still paused');
  await B.click('#gsResume'); await sleep(500);
  await A.bringToFront(); await A.waitForFunction(() => !document.querySelector('#gsPause'), null, { timeout: 15000 }); ok(true, 'B resumed and A\'s sheet closed');
  // to the end
  for (let k = 0; k < 40; k++) { await playSome(5); if (await A.evaluate(() => __jj.S.game.phase === 'over')) break; }
  await sleep(2500);
  for (const [p, n] of [[A, 'A'], [B, 'B']]) { await p.bringToFront(); await p.waitForTimeout(2500); const e = await p.evaluate(() => ({ over: __jj.S.game.phase === 'over', honest: __jj.JJ.verify(__jj.S.game).ok, sheet: (document.querySelector('.overlay .sheet') || {}).textContent || '' })); ok(e.over && e.honest, `${n}: the chase ended and the sealed log checks out (${e.sheet.slice(0, 40)})`); }
  await B.screenshot({ path: __dirname + '/shots/after-online-end-posse.jpg', quality: 80 });
  ok(leaks === 0, 'the room never held the secret during play');
  ok(bPeek === 0, 'B never drew Jesse during play');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
