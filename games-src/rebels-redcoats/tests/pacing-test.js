// Bots are always watchable: each bot march or sail plays as select (army ringed) > target (road or sea lane drawn to
// the town) > the march; a bot muster shows what joined; a tap skips a step and Skip the rest of the turn; pausing
// freezes it; Fast bots turns the beats off; online, the other screen sees the same beats. Desktop and phone.
//   (cd /home/claude && setsid python3 -m http.server 8800 &)  then  NODE_PATH=$(npm root -g) node tests/pacing-test.js [tag]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/rebels-redcoats/index.html';
const TAG = process.argv[2] || 'pacing';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// PW_CHROME: another Chromium binary to drive (then without the SwiftShader switches the system wrapper would drop anyway)
const CHROME = process.env.PW_CHROME || '/usr/bin/google-chrome';
const ARGS = process.env.PW_CHROME ? ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const ACT = ['march', 'sail'];

async function start(p, side) {
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#playPick [data-p=bots]'); await p.click(`#sidePick button:nth-child(${side + 1})`);
  await p.click('#startBtn');
  await p.waitForSelector('.overlay [data-close]'); await p.click('.overlay [data-close]');
  await sleep(600);
}
const idleMine = () => { const r = window.__rc, st = r.S.game; return st.phase !== 'play' || (!st.players[st.turn].bot && !r.R.busy() && !document.querySelector('.cardFly,.battleFly')); };
const myTurn = p => p.evaluate(() => { const r = window.__rc, st = r.S.game; return st.phase === 'play' && !st.players[st.turn].bot && !r.R.busy(); });
const endMine = p => p.evaluate(() => { const r = window.__rc; r.commit(r.S.viewer, { t: 'end' }); });
const moveOne = p => p.evaluate(() => {
  const r = window.__rc, st = r.S.game, side = st.turn;
  for (const a of st.armies) if (a.alive && a.side === side && a.gen && !a.moved) { const m = [...r.RC.marchTargets(st, a).keys()].filter(i => !r.RC.enemyAt(st, i, side)); if (m.length) { r.commit(side, { t: 'move', army: a.id, to: m[0] }); return { army: a.id, to: m[0] }; } }
  return null;
});
// (recorded in the page, so screenshots in between don't miss a step)
async function watchTurn(p, ms = 1200000, onKind) {
  await p.evaluate(() => { clearInterval(window.__rcRec); const L = window.__rcK = []; window.__rcRec = setInterval(() => { const k = window.__rc.R.debugKind(); if (L[L.length - 1] !== k) L.push(k); }, 25); });
  const seen = new Set(); const t0 = Date.now();
  await p.waitForFunction(() => window.__rc.R.busy() || window.__rc.S.game.players[window.__rc.S.game.turn].bot, null, { timeout: 5000 }).catch(() => {});
  while (Date.now() - t0 < ms) {
    const [k, done] = await p.evaluate(() => { const r = window.__rc, st = r.S.game; return [r.R.debugKind(), (st.phase !== 'play' || !st.players[st.turn].bot) && !r.R.busy() && !document.querySelector('.cardFly,.battleFly')]; });
    if (onKind && k && !seen.has(k)) { seen.add(k); await onKind(k); }
    if (done) break;
    await sleep(60);
  }
  return p.evaluate(() => { clearInterval(window.__rcRec); return window.__rcK; });
}
function beatsOK(kinds) {
  let K = kinds.filter(k => k && !/^(flag|turn|endTurn|season)$/.test(k));
  K = K.slice(Math.max(0, K.findIndex(k => k === 'seqSelect' || k === 'seqMuster'))); // watching may start part-way in
  let good = true, acts = 0;
  K.forEach((k, i) => {
    if (ACT.includes(k)) { if (K[i - 1] !== 'seqTarget' || K[i - 2] !== 'seqSelect') good = false; acts++; }
    if (k === 'seqSelect' && K[i + 1] !== 'seqTarget') good = false;
  });
  return { good: good && acts > 0, acts, K };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ARGS });
  const errors = [];
  for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    await start(p, 0);
    await p.evaluate(() => { window.__rcSeqLog = []; });
    // a few bot turns: every march or sail gets its beats; a muster gets its summary
    let all = [], musters = 0; const taken = new Set();
    for (let turn = 0; turn < 3; turn++) {
      await p.waitForFunction(idleMine, null, { timeout: 240000 });
      if (await p.evaluate(() => window.__rc.S.game.phase !== 'play')) break;
      await endMine(p);
      const k = await watchTurn(p, 1200000, async k => { if ((k === 'seqSelect' || k === 'seqTarget' || k === 'seqMuster') && !taken.has(k)) { taken.add(k); await sleep(300); await shot('bot-' + k.slice(3).toLowerCase()); } });
      all = all.concat(k); musters += k.filter(x => x === 'seqMuster').length;
    }
    const b = beatsOK(all);
    ok(b.good, `${kind}: every bot march or sail plays select > target > march (${b.acts} moves: ${b.K.join(' > ')})`);
    const log = (await p.evaluate(() => window.__rcSeqLog)).filter(Boolean);
    const gaps = []; for (let i = 1; i < log.length; i++) if (log[i].stage === 'target' && log[i - 1].stage === 'select') gaps.push(log[i].at - log[i - 1].at);
    ok(gaps.length && gaps.every(g => g >= 700), `${kind}: the picked army shows for at least 0.7 s before its road (${gaps.slice(0, 6).join(', ')} ms)`);
    console.log(`   ${kind}: ${musters} bot muster summaries shown`);

    // ---- a tap skips a step; Skip the rest of the turn
    await p.waitForFunction(idleMine, null, { timeout: 240000 });
    if (await p.evaluate(() => window.__rc.S.game.phase === 'play')) {
      await endMine(p);
      await p.waitForFunction(() => window.__rc.R.debugKind() === 'seqSelect', null, { timeout: 240000, polling: 30 });
      const box = await p.evaluate(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
      const t0 = Date.now(); await p.mouse.click(box.x, box.y);
      await p.waitForFunction(() => window.__rc.R.debugKind() !== 'seqSelect', null, { timeout: 5000, polling: 20 }).catch(() => {});
      const tapped = Date.now() - t0, slowest = Math.min(...gaps); // wall-clock on this slow software GPU: compare with an unskipped beat
      ok(tapped < slowest * 0.5, `${kind}: a tap on the map skips the select beat (${tapped} ms, vs ${slowest} ms for a full beat here)`);
      await p.waitForSelector('.seqSkip', { timeout: 10000 }).catch(() => {});
      const sb = await p.evaluate(() => { const b = document.querySelector('.seqSkip'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.width, r.height]; });
      ok(sb && sb[1] >= 30, `${kind}: a Skip button shows during the bot's turn (${sb && sb.map(Math.round).join('x')})`);
      await shot('skip-button');
      await p.click('.seqSkip');
      const after = await watchTurn(p);
      ok(!after.some(k => /^seq/.test(k || '')), `${kind}: after Skip, the rest of the turn plays without beats (${after.filter(Boolean).slice(0, 8).join(' > ')})`);
    }

    // ---- pause holds the sequence
    await p.waitForFunction(idleMine, null, { timeout: 240000 });
    if (await p.evaluate(() => window.__rc.S.game.phase === 'play')) {
      await endMine(p);
      await p.waitForFunction(() => window.__rc.R.debugKind() === 'seqTarget', null, { timeout: 240000, polling: 30 });
      await p.click('#pauseBtn'); const k0 = await p.evaluate(() => [window.__rc.R.debugKind(), window.__rc.S.game.v]);
      await sleep(2500);
      const k1 = await p.evaluate(() => [window.__rc.R.debugKind(), window.__rc.S.game.v, window.__rc.R.held]);
      ok(k0[0] === k1[0] && k0[1] === k1[1] && k1[2], `${kind}: pausing holds the bot on its step (${k0[0]} -> ${k1[0]}, v${k0[1]} -> v${k1[1]})`);
      await p.click('#gsResume');
      await p.waitForFunction(k => window.__rc.R.debugKind() !== k, k1[0], { timeout: 90000, polling: 30 }).catch(() => {});
      ok(await p.evaluate(k => window.__rc.R.debugKind() !== k && !window.__rc.R.held, k1[0]), `${kind}: Resume carries the sequence on`);
      await watchTurn(p);
    }

    // ---- Fast bots
    await p.waitForFunction(idleMine, null, { timeout: 240000 });
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rc:fastBots')) === true), `${kind}: Fast bots turns on and is remembered`);
    if (await p.evaluate(() => window.__rc.S.game.phase === 'play')) {
      await endMine(p); const fk = await watchTurn(p);
      ok(!fk.some(k => /^seq/.test(k || '')), `${kind}: with Fast bots the bot moves without beats (${fk.filter(Boolean).slice(0, 6).join(' > ')})`);
    }
    await p.waitForFunction(idleMine, null, { timeout: 240000 });
    await p.click('#menuBtn'); await p.click('#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rc:fastBots')) === false), `${kind}: Fast bots turns off again`);
    await p.click('#menuBtn'); await p.click('#mRules');
    ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('.overlay .sheet').innerText) && /Skip/.test(document.querySelector('.overlay .sheet').innerText)), `${kind}: How to play explains the beats, Skip and Fast bots`);
    await p.click('.overlay [data-close]');
    await ctx.close();
  }

  // ---- online: the mover's screen skips its own beats; the other screen sees select > target > march
  { const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message)); B.on('pageerror', e => errors.push('B: ' + e.message));
    await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload();
    await A.click('#playPick [data-p=online]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await B.goto(URL); await B.click('#playPick [data-p=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom');
    await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat').length >= 2 && !document.querySelector('#startOnline').disabled, null, { timeout: 90000 });
    await A.click('#startOnline');
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => window.__rc.S.game && !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 90000 }); const c = await P.$('.overlay [data-close]'); if (c) await c.click(); await P.evaluate(() => { window.__rcSeqLog = []; window.__rcKinds = []; setInterval(() => { const k = window.__rc.R.debugKind(); const L = window.__rcKinds; if (k && L[L.length - 1] !== k) L.push(k); }, 30); }); }
    const mover = await A.evaluate(() => window.__rc.S.game.turn === window.__rc.S.viewer) ? A : B, other = mover === A ? B : A;
    await mover.bringToFront(); await sleep(500);
    // a muster first (a general picks up the garrison where he stands), if there is one to make
    const mus = await mover.evaluate(() => {
      const r = window.__rc, st = r.S.game, side = st.turn;
      for (const a of st.armies) if (a.alive && a.side === side && a.gen) { const g = st.armies.filter(x => x.alive && x.side === side && !x.gen && x.at === a.at && r.RC.count(x.u)); if (!g.length || r.RC.count(a.u) >= r.RC.MAX_STACK) continue;
        const plan = Object.assign({}, a.u); let room = r.RC.MAX_STACK - r.RC.count(a.u); for (const x of g) for (const k of Object.keys(x.u)) { const n = Math.min(room, x.u[k]); if (n > 0) { plan[k] = (plan[k] || 0) + n; room -= n; } }
        r.commit(side, { t: 'muster', at: a.at, armies: { [a.id]: plan } }); return { army: a.id, at: a.at }; }
      return null; });
    if (mus) await mover.waitForFunction(() => !window.__rc.R.busy() && !window.__rc.S.acting, null, { timeout: 90000 }).catch(() => {});
    const moves = [];
    for (let i = 0; i < 2; i++) { const m = await moveOne(mover); if (m) moves.push(m); await mover.waitForFunction(() => !window.__rc.R.busy() && !window.__rc.S.acting && !document.querySelector('.cardFly,.battleFly'), null, { timeout: 120000 }).catch(() => {}); await sleep(300); }
    await other.bringToFront();
    await other.waitForFunction(n => (window.__rcSeqLog || []).filter(x => x && x.stage === 'target').length >= n && !window.__rc.R.busy(), moves.length, { timeout: 240000, polling: 200 }).catch(() => {});
    const oAll = await other.evaluate(() => window.__rcSeqLog.filter(Boolean));
    if (mus) { const m = oAll.find(x => x.stage === 'muster'); ok(!!m, `online: the other screen shows the muster with a summary (${m ? m.text : 'none'})`); }
    else console.log('   online: no general stood with a garrison, so no muster to show');
    const oLog = oAll.filter(x => x.stage !== 'muster').map(x => x.stage + ':' + x.army).join(' ');
    const want = moves.map(m => `select:${m.army} target:${m.army}`).join(' ');
    ok(moves.length === 2 && oLog === want, `online: the other screen shows each army picked, then its road (${oLog} | want ${want})`);
    ok(/seqSelect > seqTarget > march/.test(await other.evaluate(() => window.__rcKinds.join(' > '))), 'online: ...then the march');
    ok(await mover.evaluate(() => !window.__rcSeqLog.filter(Boolean).length), 'online: the mover\'s own screen skips the beats for moves it already knows');
    await other.screenshot({ path: path.join(SHOTS, `${TAG}-online-other.jpg`), type: 'jpeg', quality: 78 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
