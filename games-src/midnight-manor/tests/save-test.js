// Pause, save and come back: browser checks. NODE_PATH=$(npm root -g) node tests/save-test.js
const { chromium } = require('playwright');
const URL = process.env.MM_URL || 'http://localhost:8800/midnight-manor/index.html';
const clearSheets = p => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay:not(.pendingSheet)').forEach(o => o.remove()));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const snap = page => page.evaluate(() => { const g = __mm.S.game; return g && JSON.stringify({ v: g.v, turn: g.turn, round: g.round, actions: g.actions, rooms: g.rooms, players: g.players, chests: g.chests, pending: g.pending, deck: g.deck }); });
async function waitFor(page, fn, ms = 30000, arg) { const t = Date.now(); while (Date.now() - t < ms) { if (await page.evaluate(fn, arg)) return true; await sleep(150); } return false; }
// play the human's turn with the bot brain (only when it's this screen's turn and nothing is animating)
const humanStep = page => page.evaluate(() => { const { S, MM, R, commit } = __mm; const st = S.game; if (!st || st.phase !== 'play' || R.busy() || document.querySelector('.overlay:not(.peek)') && !document.querySelector('.pendingSheet')) return false; if (st.turn !== S.viewer || st.players[st.turn].bot) return false; document.querySelectorAll('#passCover').forEach(e => e.remove()); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); const a = MM.botAction(st, st.turn); commit(st.turn, a); return true; });
// finish fast: apply bot moves for everyone straight through the engine, last move through commit so the screens react
const finish = page => page.evaluate(async () => { const { S, MM, commit } = __mm;
  if (S.mode === 'online') { let st = S.game, n = 0; while (st.phase === 'play' && n++ < 30000) st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); return await S.room.edit(d => { d.game = st; }); } let st = S.game, n = 0; while (st.phase === 'play' && n++ < 30000) { const a = MM.botAction(st, st.turn); const nx = MM.apply(st, st.turn, a); if (nx.phase === 'over') { S.game = st; commit(st.turn, a); return true; } st = nx; S.game = st; } return false; });

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const watch = (p, tag) => { p.on('pageerror', e => { errors.push(tag + ': ' + e.message); console.log('PAGE ERROR', tag, e.message, e.stack); }); };
  // ---------- (a) vs bots ----------
  let page = await ctx.newPage(); watch(page, 'A');
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.click('.mode[data-mode="bots"]'); await page.click('#botCount [data-n="2"]'); await page.click('#startBots');
  await sleep(800);
  let t = Date.now();
  while (Date.now() - t < 90000) { const st = await page.evaluate(() => ({ r: __mm.S.game.round, turn: __mm.S.game.turn })); if (st.r >= 3 && st.turn !== 0) break; await humanStep(page); await sleep(250); }
  await waitFor(page, () => !__mm.R.busy(), 15000);
  await clearSheets(page); await page.click('#pauseBtn');
  ok(await page.isVisible('#gsPause'), '(a) pause sheet shows');
  const before = await snap(page);
  await sleep(5000);
  ok(await snap(page) === before, '(a) no bot moves during the pause (5 s)');
  await page.screenshot({ path: __dirname + '/shots/after-pause-desktop.png' });
  await page.click('#gsQuit'); await sleep(400);
  ok(await page.isVisible('#title'), '(a) Save and quit goes to the start screen');
  await page.reload(); await sleep(600);
  ok(await page.isVisible('#gsContinue .gs-row'), '(a) Continue card after reload');
  const label = await page.textContent('#gsContinue'); console.log('   continue card:', label.replace(/\s+/g, ' ').trim());
  // press Continue and read the state in the same breath, before the first bot can move (a click can take seconds on a slow machine)
  const resumed = await page.evaluate(() => { document.querySelector('#gsContinue .gs-row .btn.go').click(); const g = __mm.S.game; return g && JSON.stringify({ v: g.v, turn: g.turn, round: g.round, actions: g.actions, rooms: g.rooms, players: g.players, chests: g.chests, pending: g.pending, deck: g.deck }); });
  ok(resumed === before, '(a) resumed state identical (turn, round, rooms, hands, chests)');
  ok(await page.evaluate(() => __mm.S.mode === 'local' && !__mm.S.paused), '(a) resumed as a local game');
  { let moved = false; const t1 = Date.now(); while (Date.now() - t1 < 180000 && !moved) { if (await page.evaluate(() => __mm.S.game.turn !== 0)) { const v0 = await page.evaluate(() => __mm.S.game.v); moved = await waitFor(page, v => __mm.S.game.v > v, 60000, v0); } else { await humanStep(page); await sleep(300); } } ok(moved, '(a) bots carry on after resume'); }
  await waitFor(page, () => __mm.S.game.turn === 0 && !__mm.R.busy(), 240000); // bots show each pick and target now (bot pacing), so a bot turn takes longer
  { const moved = await humanStep(page); if (!moved) console.log('   why not:', await page.evaluate(() => JSON.stringify({ turn: __mm.S.game.turn, viewer: __mm.S.viewer, busy: __mm.R.busy(), phase: __mm.S.game.phase, acting: __mm.S.acting, overlays: [...document.querySelectorAll('.overlay')].map(o => o.className + ':' + o.innerText.slice(0, 40)) }))); ok(moved, '(a) human can move after resume'); }
  await sleep(500); await waitFor(page, () => !__mm.R.busy(), 15000);
  ok(await finish(page), '(a) game reaches an end');
  ok(await waitFor(page, () => !!document.querySelector('.win'), 30000), '(a) game-over screen shows');
  ok(await page.evaluate(() => (v => !v || JSON.parse(v).payload == null)(localStorage.getItem('arcade:save:mm'))), '(a) save cleared at game over');
  // new game while a save exists asks first
  await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
  await page.evaluate(() => { __mm.S.game = null; }); await page.reload(); await sleep(500);
  await page.click('#startBots'); await sleep(1500); await page.evaluate(() => __mm.Saves.flush());
  await page.reload(); await sleep(500); await page.click('#startBots'); await sleep(300);
  ok(await page.evaluate(() => /saved game on this device/.test(document.querySelector('#overlayRoot').textContent)), '(a) starting a new game with a save asks first');
  await page.close();

  // ---------- (b) pass and play ----------
  page = await ctx.newPage(); watch(page, 'B');
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.click('.mode[data-mode="pass"]'); await page.click('#startPass'); await sleep(800);
  for (let i = 0; i < 6; i++) { await waitFor(page, () => !__mm.R.busy(), 15000); await humanStep(page); await sleep(400); }
  await waitFor(page, () => !__mm.R.busy(), 15000);
  const pb = await snap(page);
  await page.evaluate(() => document.querySelectorAll('#passCover,#overlayRoot .overlay').forEach(e => e.remove()));
  await page.click('#menuBtn'); await page.click('#mLeave'); await sleep(300);
  await page.reload(); await sleep(500);
  ok(/One-device game/.test(await page.textContent('#gsContinue')), '(b) Continue card says One-device game');
  await page.click('#gsContinue .gs-row .btn.go'); await sleep(600);
  ok(await snap(page) === pb, '(b) pass-and-play state identical after resume');
  ok(await page.isVisible('#passCover'), '(b) hand-over curtain shows on resume');
  await page.screenshot({ path: __dirname + '/shots/after-pass-resume.png' });
  await page.click('#passCover'); await humanStep(page); await sleep(400);
  ok(await page.evaluate(b => __mm.S.game.v > JSON.parse(b).v, pb), '(b) play goes on');
  // ?resume=1 continues straight away
  await page.evaluate(() => __mm.Saves.flush());
  await page.goto(URL + '?resume=1'); await sleep(900);
  ok(await page.isVisible('#game'), '(b) ?resume=1 resumes straight away');
  await page.waitForSelector('#passCover', { timeout: 30000 }).catch(() => {}); await page.evaluate(() => document.querySelectorAll('#passCover').forEach(e => e.remove())); // slow machines: the curtain can still be fading in
  await page.click('#menuBtn'); await page.click('#mEnd'); await page.click('#yes'); await sleep(300);
  ok(await page.evaluate(() => (v => !v || JSON.parse(v).payload == null)(localStorage.getItem('arcade:save:mm'))), '(b) End this game throws the save away');
  await page.close();

  // ---------- (c) two tabs online ----------
  const A = await ctx.newPage(), B = await ctx.newPage(); watch(A, 'onlineA'); watch(B, 'onlineB');
  await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload(); await B.goto(URL);
  await A.bringToFront(); await A.fill('#myName', 'Ann'); await A.click('.mode[data-mode="online"]'); await A.click('#createRoom'); await sleep(800);
  const code = (await A.textContent('#lobbyCode')).trim();
  await A.click('#addBot'); await sleep(400);
  await B.bringToFront(); await B.fill('#myName', 'Bea'); await B.click('.mode[data-mode="online"]'); await B.fill('#joinCode', code); await B.click('#joinRoom'); await sleep(1500);
  await A.bringToFront(); await A.click('#startOnline'); await sleep(1800);
  await B.bringToFront(); await sleep(1500);
  ok(await B.isVisible('#game'), '(c) B is in the game');
  // a few moves
  for (let i = 0; i < 16; i++) { for (const P of [A, B]) { await P.bringToFront(); await humanStep(P); await sleep(350); } }
  await A.bringToFront(); await waitFor(A, () => !__mm.R.busy(), 15000);
  await clearSheets(A); await A.click('#pauseBtn'); await sleep(400);
  ok(/You paused/.test(await A.textContent('#gsPause').catch(() => '')), '(c) A sees "You paused the game"');
  await B.bringToFront(); await sleep(1600);
  ok(/Paused by Ann/.test(await B.textContent('#gsPause').catch(() => '')), '(c) B sees "Paused by Ann"');
  await B.screenshot({ path: __dirname + '/shots/after-online-paused.png' });
  const pv = await snap(B);
  const refused = await B.evaluate(async () => { const { S, MM, commit } = __mm; const st = S.game; const me = S.viewer; const L = MM.legal(st, me); const a = L.find(x => x.t === 'end') || L[0]; S.game = Object.assign({}, st, { turn: me }); await commit(me, a || { t: 'end' }); const v = S.game.v; S.game = st; return v === st.v; });
  ok(refused && await snap(B) === pv, '(c) B\'s move is refused while paused');
  await sleep(3000); await A.bringToFront(); await sleep(1500);
  ok(await snap(A) === pv, '(c) no bot or player moves during the pause');
  await B.bringToFront(); await B.click('#gsQuit'); await sleep(500);
  ok(await B.isVisible('#title'), '(c) B left for now');
  ok(new RegExp(code).test(await B.textContent('#gsContinue')), '(c) room is on B\'s Continue list');
  await B.click('#gsContinue .gs-row .btn.go'); await sleep(2000);
  console.log('   B after rejoin:', await B.evaluate(() => JSON.stringify({ game: !document.querySelector('#game').classList.contains('hidden'), pause: !!document.querySelector('#gsPause'), docPaused: __mm.S.doc && __mm.S.doc.paused, mode: __mm.S.mode, toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent) })));
  ok(await B.isVisible('#game') && /Paused by Ann/.test(await B.textContent('#gsPause').catch(() => '')), '(c) B rejoined straight into the game, still paused');
  await B.click('#gsResume'); await sleep(1200);
  await A.bringToFront(); await sleep(1800);
  ok(!(await A.isVisible('#gsPause')), '(c) A\'s pause sheet closed after B resumed');
  for (let i = 0; i < 12; i++) { for (const P of [A, B]) { await P.bringToFront(); await humanStep(P); await sleep(350); } }
  await sleep(2500);
  ok(await A.evaluate(v => __mm.S.game.v > JSON.parse(v).v, pv), '(c) play goes on after resume');
  // finish and check rooms are forgotten
  await A.bringToFront(); await waitFor(A, () => !__mm.R.busy(), 120000);
  await finish(A); await sleep(2500); await B.bringToFront(); await waitFor(B, () => !!document.querySelector('.win'), 120000); await sleep(500);
  console.log('   B at the end:', await B.evaluate(() => JSON.stringify({ phase: __mm.S.game && __mm.S.game.phase, win: !!document.querySelector('.win'), rooms: localStorage.getItem('arcade:rooms:mm') })));
  ok(await B.evaluate(() => __mm.S.game.phase === 'over' && !JSON.parse(localStorage.getItem('arcade:rooms:mm') || '[]').filter(r => !r.gone).length), '(c) game over forgets the room'); // save.js keeps a { gone: true } marker

  console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'PASS (e) no page errors');
  if (errors.length) fails++;
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();
