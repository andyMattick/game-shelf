// Bots are always watchable: each bot order plays as select (unit ringed) > target (path or target marked) > the move,
// volley or charge, one after another; a tap skips a step and Skip the rest of the turn; pausing freezes it; Fast bots
// turns the beats off; one device replays the other side's turn after the hand-over; online, the other screen sees the
// same beats. Desktop and phone.
//   (cd /home/claude && setsid python3 -m http.server 8800 &)  then  NODE_PATH=$(npm root -g) node tests/pacing-test.js [tag]
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.SV_URL || 'http://localhost:8800/spirit-76/index.html'; // or serve the folder yourself and pass SV_URL
const TAG = process.argv[2] || 'pacing';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// PW_CHROME: another Chromium binary to drive (then without the SwiftShader switches the system wrapper would drop anyway)
const CHROME = process.env.PW_CHROME || '/usr/bin/google-chrome';
const ARGS = process.env.PW_CHROME ? ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const ACT = ['move', 'fire', 'charge', 'exit'];

async function start(p, play, opts = {}) {
  await p.goto(URL + (opts.q || '')); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#modePick [data-m=single]'); await p.click(`#playPick [data-p=${play}]`);
  if (play === 'bots') await p.click(`#sidePick button:nth-child(${(opts.side || 0) + 1})`);
  if (opts.battle != null) await p.click(`#battlePick button:nth-child(${opts.battle + 1})`);
  await p.click('#startBtn');
  await p.waitForSelector('.overlay.brief'); await p.click('.overlay.brief [data-close]');
  await sleep(600);
}
// the test's own side never acts, so the bot can win the battle part-way through (a random seed): close the
// "battle over" sheet before reaching for the menu
const menu = async p => {
  // (the sheet opens a moment after the last beat, so wait for it when the battle is over)
  if (await p.evaluate(() => window.__sv.S.game.phase === 'over')) await p.waitForFunction(() => [...document.querySelectorAll('#overlayRoot .overlay button')].some(x => /Look at the field/.test(x.textContent)), null, { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => { const b = [...document.querySelectorAll('#overlayRoot .overlay button')].find(x => /Look at the field/.test(x.textContent)); if (b) b.click(); });
  const left = await p.evaluate(() => [...document.querySelectorAll('#overlayRoot .overlay')].map(o => o.innerText.slice(0, 80).replace(/\s+/g, ' ')));
  if (left.length) console.log('     (a sheet is open before the menu: ' + left.join(' / ') + ')');
  await p.click('#menuBtn');
};
// my side: end the turn (or make one move first), so the bot gets its turn
const myTurn = p => p.evaluate(() => { const s = window.__sv, st = s.S.game; return st.phase === 'play' && !st.players[st.turn].bot && !s.R.busy(); });
const endMine = p => p.evaluate(() => { const s = window.__sv; s.commit(s.S.viewer, { t: 'end' }); });
const moveOne = p => p.evaluate(() => {
  const s = window.__sv, st = s.S.game, side = st.turn;
  for (const u of st.units) if (u.alive && u.side === side) { const m = [...s.SV.moveTargets(st, u).keys()]; if (m.length) { s.commit(side, { t: 'move', u: u.id, to: m[m.length - 1] }); return { u: u.id, to: m[m.length - 1] }; } }
  return null;
});
// sample what the renderer is playing until the bot's turn is over
// (recorded in the page, so screenshots in between don't miss a step)
async function watchTurn(p, ms = 1200000, onKind) {
  await p.evaluate(() => { clearInterval(window.__svRec); const L = window.__svK = []; window.__svRec = setInterval(() => { const k = window.__sv.R.debugKind(); if (L[L.length - 1] !== k) L.push(k); }, 25); });
  const seen = new Set(); const t0 = Date.now();
  await p.waitForFunction(() => window.__sv.R.busy() || window.__sv.S.game.players[window.__sv.S.game.turn].bot, null, { timeout: 5000 }).catch(() => {});
  while (Date.now() - t0 < ms) {
    const [k, done] = await p.evaluate(() => { const s = window.__sv, st = s.S.game; return [s.R.debugKind(), (st.phase !== 'play' || !st.players[st.turn].bot) && !s.R.busy()]; });
    if (onKind && k && !seen.has(k)) { seen.add(k); await onKind(k); }
    if (done) break;
    await sleep(60);
  }
  const kinds = await p.evaluate(() => { clearInterval(window.__svRec); return window.__svK; });
  return kinds.filter((k, i, a) => k != null || a[i - 1] != null);
}
// every action by the other side: seqSelect > seqTarget > the action itself
function beatsOK(kinds) {
  let K = kinds.filter(k => k && k !== 'order' && k !== 'turn' && k !== 'endTurn');
  K = K.slice(Math.max(0, K.indexOf('seqSelect'))); // watching may start part-way into the first order
  let good = K.includes('seqSelect'), acts = 0;
  K.forEach((k, i) => {
    if (k === 'seqTarget') { if (K[i - 1] !== 'seqSelect' || !ACT.includes(K[i + 1])) good = false; acts++; }
    if (k === 'seqSelect' && K[i + 1] !== 'seqTarget') good = false;
  });
  return { good, acts, K };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ARGS });
  const errors = [];
  const ONLY = process.env.PACE_ONLY; // e.g. PACE_ONLY=phone runs just that part
  for (const kind of ONLY ? [ONLY].filter(k => k === 'desktop' || k === 'phone') : ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    await start(p, 'bots', { side: 0, battle: 7 }); // Monmouth, even terms
    await p.evaluate(() => { window.__svSeqLog = []; });
    // start from my turn with the camera at rest, so the bot's whole turn is watched from its first order
    await p.waitForFunction(() => { const s = window.__sv, st = s.S.game; return !st.players[st.turn].bot && !s.R.busy(); }, null, { timeout: 900000 });
    await p.waitForFunction(() => !window.__sv.R._debug.seqCam(), null, { timeout: 900000 }); await p.evaluate(() => { window.__svSeqLog = []; });
    const dist0 = await p.evaluate(() => window.__sv.R._debug.cam.ty.dist); let distBeat = null;
    await endMine(p);
    const taken = new Set();
    const kinds = await watchTurn(p, 1200000, async k => { if (k === 'seqTarget' && distBeat == null) distBeat = await p.evaluate(() => window.__sv.R._debug.cam.ty.dist); if ((k === 'seqSelect' || k === 'seqTarget') && !taken.has(k)) { taken.add(k); await sleep(250); await shot('bot-' + k.slice(3).toLowerCase()); } });
    if (phone) await p.waitForFunction(() => !window.__sv.R._debug.seqCam(), null, { timeout: 240000 }).catch(() => {});
    const dist1 = await p.evaluate(() => window.__sv.R._debug.cam.ty.dist);
    if (phone) ok(distBeat != null && distBeat < dist0 - 0.5 && Math.abs(dist1 - dist0) < 0.01, `phone: the camera comes closer for a bot's order and eases back after (${dist0.toFixed(1)} > ${distBeat && distBeat.toFixed(1)} > ${dist1.toFixed(1)})`);
    const b = beatsOK(kinds);
    ok(b.good && b.acts > 0, `${kind}: every bot order plays select > target > action (${b.acts} orders: ${b.K.join(' > ')})`);
    const log = (await p.evaluate(() => window.__svSeqLog)).filter(Boolean);
    const gaps = []; for (let i = 1; i < log.length; i++) if (log[i].stage === 'target' && log[i - 1].stage === 'select') gaps.push(log[i].at - log[i - 1].at);
    ok(gaps.length && gaps.every(g => g >= 700), `${kind}: the picked unit shows for at least 0.7 s before its target (${gaps.slice(0, 6).join(', ')} ms)`);
    const caption = log.length > 0;
    ok(caption, `${kind}: the ledger says what each bot order is (${log.length} captions)`);

    // ---- a tap skips a step; Skip skips the rest of the turn
    await p.waitForFunction(() => { const s = window.__sv, st = s.S.game; return st.phase !== 'play' || (!st.players[st.turn].bot && !s.R.busy()); }, null, { timeout: 240000 });
    await endMine(p);
    await p.waitForFunction(() => window.__sv.R.debugKind() === 'seqSelect', null, { timeout: 240000, polling: 30 });
    const box = await p.evaluate(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
    const tBefore = Date.now(); await p.mouse.click(box.x, box.y);
    await p.waitForFunction(() => window.__sv.R.debugKind() !== 'seqSelect', null, { timeout: 5000, polling: 20 }).catch(() => {});
    const tapped = Date.now() - tBefore, slowest = Math.min(...gaps); // wall-clock on this slow software GPU: compare with an unskipped beat
    ok(tapped < slowest * 0.5, `${kind}: a tap on the field skips the select beat (${tapped} ms, vs ${slowest} ms for a full beat here)`);
    await p.waitForSelector('.seqSkip', { timeout: 10000 }).catch(() => {});
    const skipBtn = await p.evaluate(() => { const b = document.querySelector('.seqSkip'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.width, r.height]; });
    ok(skipBtn && skipBtn[1] >= 30, `${kind}: a Skip button shows during the bot's turn (${skipBtn && skipBtn.map(Math.round).join('x')})`);
    await shot('skip-button');
    await p.click('.seqSkip');
    const after = await watchTurn(p, 1200000);
    ok(!after.some(k => /^seq/.test(k || '')), `${kind}: after Skip, the rest of the turn plays without beats (${after.filter(Boolean).slice(0, 8).join(' > ')})`);

    // ---- pause freezes the sequence, resume carries on
    await p.waitForFunction(() => { const s = window.__sv, st = s.S.game; return st.phase !== 'play' || (!st.players[st.turn].bot && !s.R.busy()); }, null, { timeout: 240000 });
    if (await p.evaluate(() => window.__sv.S.game.phase === 'play')) {
      await endMine(p);
      await p.waitForFunction(() => window.__sv.R.debugKind() === 'seqTarget', null, { timeout: 240000, polling: 30 });
      await p.click('#pauseBtn'); const k0 = await p.evaluate(() => [window.__sv.R.debugKind(), window.__sv.S.game.v]);
      await sleep(2500);
      const k1 = await p.evaluate(() => [window.__sv.R.debugKind(), window.__sv.S.game.v, window.__sv.R.held]);
      ok(k0[0] === k1[0] && k0[1] === k1[1] && k1[2], `${kind}: pausing holds the bot on its step (${k0[0]} -> ${k1[0]}, state v${k0[1]} -> v${k1[1]})`);
      await shot('paused');
      await p.click('#gsResume');
      await p.waitForFunction(k => window.__sv.R.debugKind() !== k, k1[0], { timeout: 90000, polling: 30 }).catch(() => {});
      ok(await p.evaluate(k => window.__sv.R.debugKind() !== k && !window.__sv.R.held, k1[0]), `${kind}: Resume carries the sequence on`);
      await watchTurn(p);
    }

    // ---- Fast bots: menu, remembered, no beats
    await p.waitForFunction(() => { const s = window.__sv, st = s.S.game; return st.phase !== 'play' || (!st.players[st.turn].bot && !s.R.busy()); }, null, { timeout: 240000 });
    await menu(p); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sv:fastBots')) === true), `${kind}: Fast bots turns on and is remembered`);
    if (await p.evaluate(() => window.__sv.S.game.phase === 'play')) {
      await endMine(p); const fk = await watchTurn(p);
      ok(fk.some(k => ACT.includes(k)) && !fk.some(k => /^seq/.test(k || '')), `${kind}: with Fast bots the bot moves without beats (${fk.filter(Boolean).slice(0, 6).join(' > ')})`);
    }
    await menu(p); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sv:fastBots')) === false), `${kind}: Fast bots turns off again`);
    await menu(p); await p.click('#mRules');
    ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('.overlay .sheet').innerText) && /Skip/.test(document.querySelector('.overlay .sheet').innerText)), `${kind}: How to play explains the beats, Skip and Fast bots`);
    await p.click('.overlay [data-close]');
    await ctx.close();
  }

  // ---- 2D fallback (no WebGL): the same beats
  if (!ONLY) { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); p.on('pageerror', e => errors.push('2d: ' + e.message));
    await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return /webgl/.test(t) ? null : g.call(this, t, o); }; });
    await start(p, 'bots', { side: 0, battle: 7 });
    if (await myTurn(p)) await endMine(p);
    const k = await watchTurn(p); const b = beatsOK(k);
    ok(b.good && b.acts > 0, `2D fallback: select > target > action too (${b.acts} orders)`);
    await ctx.close(); }

  // ---- one device: the next commander sees the other side's turn again after Ready
  if (!ONLY) { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); p.on('pageerror', e => errors.push('pass: ' + e.message));
    await start(p, 'pass', { battle: 7 });
    if (await p.isVisible('#cOK')) await p.click('#cOK');
    await sleep(400);
    const mv = await moveOne(p); await p.waitForFunction(() => !window.__sv.R.busy(), null, { timeout: 90000 });
    await endMine(p);
    await p.waitForSelector('#cOK', { timeout: 90000 });
    await p.click('#cOK');
    const k = []; const t0 = Date.now(); while (Date.now() - t0 < 600000) { const x = await p.evaluate(() => [window.__sv.R.debugKind(), window.__sv.R.busy()]); if (x[0] && k[k.length - 1] !== x[0]) k.push(x[0]); if (!x[1] && k.length) break; await sleep(40); }
    ok(mv && k.includes('seqSelect') && k.includes('seqTarget') && k.includes('move'), `one device: after Ready, the other side's turn plays again (${k.join(' > ')})`);
    await p.screenshot({ path: path.join(SHOTS, `${TAG}-pass-replay.jpg`), type: 'jpeg', quality: 78 });
    await ctx.close(); }

  // ---- online: two tabs; the mover sees no beats for its own move, the other screen sees select > target > move
  if (!ONLY) { const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message)); B.on('pageerror', e => errors.push('B: ' + e.message));
    await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload();
    await A.click('#modePick [data-m=single]'); await A.click('#playPick [data-p=online]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await B.goto(URL); await B.click('#playPick [data-p=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom');
    await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat').length >= 2 && !document.querySelector('#startOnline').disabled, null, { timeout: 90000 });
    await A.click('#startOnline');
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForSelector('.overlay.brief', { timeout: 90000 }); await P.click('.overlay.brief [data-close]'); await P.evaluate(() => { window.__svSeqLog = []; window.__svKinds = []; setInterval(() => { const k = window.__sv.R.debugKind(); const L = window.__svKinds; if (k && L[L.length - 1] !== k) L.push(k); }, 30); }); }
    const mover = await A.evaluate(() => window.__sv.S.game.turn === window.__sv.S.viewer) ? A : B, other = mover === A ? B : A;
    await mover.bringToFront(); await sleep(500);
    const moves = [];
    for (let i = 0; i < 2; i++) { const m = await moveOne(mover); if (m) moves.push(m); await mover.waitForFunction(() => !window.__sv.R.busy() && !window.__sv.S.acting, null, { timeout: 90000 }); await sleep(300); }
    await other.bringToFront();
    await other.waitForFunction(n => (window.__svSeqLog || []).filter(x => x && x.stage === 'target').length >= n && !window.__sv.R.busy(), moves.length, { timeout: 240000, polling: 200 }).catch(() => {});
    const oLog = await other.evaluate(() => window.__svSeqLog.filter(x => x && x.stage !== 'order').map(x => x.stage + ':' + x.u).join(' ')); // an officer's group beat may come first
    const want = moves.map(m => `select:${m.u} target:${m.u}`).join(' ');
    const oKinds = await other.evaluate(() => window.__svKinds.join(' > '));
    ok(moves.length === 2 && oLog === want, `online: the other screen shows each move picked, then its path (${oLog} | want ${want})`);
    ok(/seqSelect > seqTarget > move/.test(oKinds), `online: ...then the march (${oKinds})`);
    ok(await mover.evaluate(() => !window.__svSeqLog.filter(Boolean).length), 'online: the mover\'s own screen skips the beats for moves it already knows');
    await other.screenshot({ path: path.join(SHOTS, `${TAG}-online-other.jpg`), type: 'jpeg', quality: 78 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
