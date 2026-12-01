// Bots are always watchable (Andy's rule, Nov 29, 2026): every other player's action plays as
// "what it picked" -> "where it's going" -> the move (battles: attackers and target -> dice), one action at a time,
// about 0.8-1.2 s a beat, the camera brings the action into view, a tap skips a step, Skip plays the rest of the turn
// through, Fast bots drops the beats, pausing holds the sequence, and two screens online see the same sequence.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js [shots-tag]     (static server on :8800 serving /home/claude)
// Software WebGL here draws well under 1 frame a second, so the sequence checks run with LS_TEST_SPEED = 0.03 and
// judge each beat's length from the code (the nominal `dur` the renderer logs); the screenshots and the tap test run
// at full speed, holding the frame with the renderer's freeze() to take each picture.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/last-stand/index.html';
const TAG = process.argv[2] || 'pacing';
const SHOTS = path.join(__dirname, 'shots');
const FAST = 0.03;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox'];

// in the page: log every step, and at the moment it starts note whether the camera has the territory it is about
// on screen, or is already heading for it
const INSTALL = (speed) => {
  window.LS_TEST_SPEED = speed; const L = window.__lsSeqLog = []; window.__lsHoldFor = null; window.__lsHeld = null;
  L.push = function (e) {
    // hold the frame on a step we want a picture of (a freeze made as a step starts keeps it at its start)
    if (window.__lsHoldFor && !e.mine && e.kind + ':' + e.stage === window.__lsHoldFor) { window.__ls.R.freeze(true); window.__lsHeld = window.__lsHoldFor; window.__lsHoldFor = null; }
    try { const r = window.__ls.R, D = r._debug, c = r.cam; if (e.at != null) { const P = D.stand(e.at), p = D.project(P), cv = document.querySelector('#cv').getBoundingClientRect();
      e.inView = (!!p && p[0] >= 0 && p[0] <= cv.width && p[1] >= 0 && p[1] <= cv.height) || D.aimView(P); } } catch (err) { e.err = String(err); }
    return Array.prototype.push.call(this, e);
  };
};
// every other player's action, grouped by event: the stages it showed, in order
function actions(log, pred) {
  const out = []; let last = null;
  for (const e of log) { if (!pred(e)) continue; if (!last || last.seq !== e.seq) out.push(last = { seq: e.seq, kind: e.kind, pw: e.pw, st: [], dur: [] }); last.st.push(e.stage); last.dur.push(e.dur); }
  return out;
}
const WANT = { move: ['select', 'target', 'move'], battle: ['select', 'battle', 'dice', 'dice'], land: ['target', 'move'], laser: ['target', 'move'], laserBuilt: ['target', 'move'], place: ['target', 'move'] };
function checkBeats(acts) {
  const bad = []; let seqOK = true;
  for (let i = 0; i < acts.length; i++) {
    const a = acts[i], w = WANT[a.kind]; if (i && a.seq <= acts[i - 1].seq) seqOK = false; // one action after another, never repeated or interleaved
    if (w && a.st.join('>') !== w.join('>')) bad.push(a.kind + '#' + a.seq + ':' + a.st.join('>'));
  }
  return { bad, seqOK };
}
const stepNow = p => p.evaluate(() => window.__ls.R._debug.step());
// click a button straight from the page (Playwright's wait for a stable element needs animation frames, and software
// WebGL here draws well under one a second)
const tap = (p, sel) => p.waitForSelector(sel, { state: 'attached', timeout: 120000 }).then(() => p.evaluate(s => document.querySelector(s).click(), sel));

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const errors = [];
  // ONLY=desktop|phone|online runs one part (the whole test takes an hour or more on this machine)
  const ONLY = process.env.ONLY || '';
  for (const kind of ['desktop', 'phone'].filter(k => !ONLY || ONLY === k)) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    // hold the frame as the next step of this kind and stage starts, let the camera settle, take a picture
    async function shotBeat(k, stage, name, ms = 900000, settle = 9000) {
      await p.evaluate(key => { window.__lsHeld = null; window.__lsHoldFor = key; }, k + ':' + stage);
      const hit = await p.waitForFunction(key => window.__lsHeld === key, k + ':' + stage, { timeout: ms, polling: 200 }).then(() => true).catch(() => false);
      if (hit) { await sleep(settle); await shot(name); await p.evaluate(() => window.__ls.R.freeze(false)); }
      else await p.evaluate(() => { window.__lsHoldFor = null; });
      return hit;
    }
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.evaluate(INSTALL, FAST);
    // you defend America; one bot runs all three invaders, so the bots move first
    await p.evaluate(() => window.__ls.startLocal([{ name: 'You' }, { name: 'Gen. Bot', bot: true }]));
    ok(await shotBeat('land', 'target', 'land-target'), `${kind}: picture of a landing's target beat`);
    ok(await shotBeat('move', 'select', 'move-select'), `${kind}: picture of a bot move's "picked" beat`);
    ok(await shotBeat('move', 'target', 'move-target'), `${kind}: picture of a bot move's "where it's going" beat`);
    await p.evaluate(s => { window.LS_TEST_SPEED = s; }, FAST);
    ok(await shotBeat('battle', 'select', 'battle-select'), `${kind}: picture of a bot battle's attackers-and-target beat`);
    // the defenders' dice, then the attackers': hold on the second
    await shotBeat('battle', 'dice', 'battle-dice-1', 60000, 2000);
    ok(await shotBeat('battle', 'dice', 'battle-dice'), `${kind}: picture of a bot battle's dice`);

    if (phone) {
      const plog = await p.evaluate(() => window.__lsSeqLog.map(e => Object.assign({}, e)));
      const acts = actions(plog, e => !e.mine && e.kind !== 'turn' && e.kind !== 'round').slice(0, -1), c = checkBeats(acts);
      ok(acts.length > 20 && !c.bad.length && c.seqOK, `${kind}: the bot's actions so far played as pick > target > move, one at a time (${acts.length} actions) ${c.bad.slice(0, 3).join(' | ')}`);
      await p.evaluate(() => { window.LS_TEST_SPEED = 1; });
      await p.waitForSelector('#panel .skip', { state: 'attached', timeout: 300000 }).catch(() => {});
      const btn = await p.evaluate(() => { const b = document.querySelector('#panel .skip'); if (!b) return null; const r = b.getBoundingClientRect(), d = document.querySelector('.dock').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), r.right <= innerWidth && r.bottom <= innerHeight && r.top >= d.top]; });
      ok(btn && btn[0] >= 40 && btn[1] >= 40 && btn[2], `${kind}: the Skip button fits the phone dock, at least 40px (${btn})`);
      await shot('skip-button');
      await ctx.close(); continue;
    }
    // ---- the whole bot turn: every action's beats, in order
    await p.waitForFunction(() => { const r = window.__ls; return r.S.game.turn === 0 && !r.R.busy(); }, null, { timeout: 1800000, polling: 1000 }).catch(() => {});
    const log = await p.evaluate(() => window.__lsSeqLog.map(e => Object.assign({}, e)));
    const others = actions(log, e => !e.mine && e.kind !== 'turn' && e.kind !== 'round');
    const chk = checkBeats(others);
    const kinds = [...new Set(others.map(a => a.kind))];
    ok(others.length > 30 && kinds.includes('land') && kinds.includes('move'), `${kind}: the bot's whole first round was shown (${others.length} actions: ${kinds.join(', ')})`);
    ok(!chk.bad.length, `${kind}: each bot action plays as pick > target > move (battles: attackers and target > dice) ${chk.bad.slice(0, 4).join(' | ')}`);
    ok(chk.seqOK, `${kind}: one action after another, in event order, never two at once`);
    const durs = {}; for (const a of others) a.st.forEach((s, i) => { const k = a.kind + ' ' + s; (durs[k] = durs[k] || new Set()).add(a.dur[i]); });
    const beatDur = Object.entries(durs).filter(([k]) => / (select|target)$/.test(k));
    ok(beatDur.length && beatDur.every(([, v]) => [...v].every(d => d >= 0.5 && d <= 1.2)), `${kind}: pick and target beats last 0.5-1.2 s (${beatDur.map(([k, v]) => k + ' ' + [...v].join('/')).join(', ')})`);
    const moveD = Object.entries(durs).filter(([k]) => / (move|battle|dice)$/.test(k));
    ok(moveD.every(([, v]) => [...v].every(d => d >= 0.6)), `${kind}: every move step lasts at least 0.6 s (${moveD.map(([k, v]) => k + ' ' + [...v].sort().slice(0, 3).join('/')).join(', ')})`);
    const landAll = others.filter(a => a.kind === 'land').map(a => a.dur.reduce((s, d) => s + d, 0)), moveAll = others.filter(a => a.kind === 'move').map(a => a.dur.reduce((s, d) => s + d, 0));
    ok(landAll.every(d => d >= 1.1) && moveAll.every(d => d >= 2.4), `${kind}: a whole bot action takes 1.2 s (a landing) to 2.4 s or more (a move): never just the result`);
    const views = log.filter(e => !e.mine && e.inView != null && /select|target|move|battle/.test(e.stage));
    const inView = views.filter(e => e.inView).length;
    ok(views.length > 20 && inView / views.length >= 0.95, `${kind}: the camera brings the bot's action into view (${inView} of ${views.length} steps) ${[...new Set(views.filter(e => !e.inView).map(e => e.kind + ' ' + e.stage))].join(', ')}`);
    const banner = log.find(e => e.stage === 'muster');
    ok(!!banner && /lands \d+ /.test(banner.text) && banner.dur >= 1.2, `${kind}: the landing phase opens with a readable summary for ${banner && banner.dur} s ("${banner && banner.text}")`);
    ok(log.filter(e => !e.mine).every(e => e.text), `${kind}: every step has a caption under the map`);

    // ---- your own moves: already known, so no extra beats and quicker
    {
      const n1 = await p.evaluate(() => window.__lsSeqLog.length);
      await p.evaluate(async () => { const r = window.__ls; for (let i = 0; i < 300; i++) { while (r.R.busy()) await new Promise(q => setTimeout(q, 100)); const st = r.S.game; if (st.turn !== 0 || st.phase !== 'play') break; await r.commit(0, r.LS.botAction(st, 0)); await new Promise(q => setTimeout(q, 50)); } });
      const own = await p.evaluate(n => window.__lsSeqLog.slice(n).filter(e => e.pw === 0 && e.kind !== 'turn'), n1);
      ok(own.length > 0 && own.every(e => e.mine && e.stage !== 'select' && e.stage !== 'target'), `${kind}: your own moves play without pick/target beats (${own.length} steps: ${[...new Set(own.map(e => e.kind))].join(', ')})`);
      await p.waitForFunction(() => window.__ls.S.game.turn !== 0, null, { timeout: 600000 }).catch(() => {});
    }

    // a tap on the map skips the beat on screen (straight to the next step, without waiting out the rest)
    { await p.evaluate(() => { window.LS_TEST_SPEED = 1; });
      await p.waitForFunction(() => { const L = window.__lsSeqLog, e = L[L.length - 1], s = window.__ls.R._debug.step(); return e && !e.mine && (e.stage === 'select' || e.stage === 'target') && e.dur >= 0.8 && s.k > 0 && s.k < 0.35; }, null, { timeout: 240000, polling: 50 }).catch(() => {});
      const b0 = await stepNow(p), n0 = await p.evaluate(() => window.__lsSeqLog.length), cur = await p.evaluate(() => window.__lsSeqLog[window.__lsSeqLog.length - 1].dur);
      const cv = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left + 6, y: b.top + 6 }; });
      await p.mouse.click(cv.x, cv.y);
      await p.waitForFunction(n => window.__lsSeqLog.length > n, n0, { timeout: 30000, polling: 50 }).catch(() => {});
      const e1 = await p.evaluate(n => window.__lsSeqLog[n], n0);
      const left = cur * (1 - b0.k);
      ok(e1 && e1.gt - b0.t < left - 0.1, `${kind}: a tap on the map skips the rest of the beat (next step after ${e1 ? (e1.gt - b0.t).toFixed(2) : '?'} s of the ${left.toFixed(2)} s left)`); }
    await p.evaluate(s => { window.LS_TEST_SPEED = s; }, FAST);
    // ---- pause holds the sequence where it is, and Resume picks it up
    await p.waitForFunction(() => window.__ls.R.busy() && window.__ls.R.watching(), null, { timeout: 300000, polling: 50 }).catch(() => {});
    await tap(p, '#pauseBtn');
    const a0 = await p.evaluate(() => [window.__lsSeqLog.length, window.__ls.R._debug.step()]); await sleep(5000);
    const a1 = await p.evaluate(() => [window.__lsSeqLog.length, window.__ls.R._debug.step()]);
    ok(a0[0] === a1[0] && a0[1].t === a1[1].t && a1[1].q + (a1[1].kind ? 1 : 0) > 0, `${kind}: ⏸️ holds the sequence (log ${a0[0]} -> ${a1[0]}, clock ${a0[1].t.toFixed(2)} -> ${a1[1].t.toFixed(2)})`);
    await tap(p, '#gsResume'); await sleep(5000);
    const a2 = await p.evaluate(() => [window.__lsSeqLog.length, window.__ls.R._debug.step()]);
    ok(a2[1].t > a1[1].t, `${kind}: Resume picks the sequence up again (clock ${a1[1].t.toFixed(2)} -> ${a2[1].t.toFixed(2)})`);

    // ---- Skip plays the rest of this bot turn through
    await p.evaluate(() => { window.LS_TEST_SPEED = 1; });
    await p.waitForSelector('#panel .skip', { timeout: 120000 }).catch(() => {});
    const btn = await p.evaluate(() => { const b = document.querySelector('#panel .skip'); if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    ok(btn && btn[0] >= 40 && btn[1] >= 40, `${kind}: the Skip button shows while the bot plays, at least 40px (${btn})`);
    await shot('skip-button');
    const turn0 = await p.evaluate(() => window.__ls.S.game.turn), tS = Date.now();
    await tap(p, '#panel .skip');
    await p.waitForFunction(t => window.__ls.S.game.turn !== t, turn0, { timeout: 400000, polling: 300 }).catch(() => {});
    ok(await p.evaluate(t => window.__ls.S.game.turn !== t, turn0), `${kind}: Skip plays the rest of the bot's turn through (${((Date.now() - tS) / 1000).toFixed(0)} s here, at full speed)`);
    await p.evaluate(s => { window.LS_TEST_SPEED = s; }, FAST);

    // ---- Fast bots: the beats go away (remembered on this device)
    await tap(p, '#menuBtn'); await tap(p, '#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ls:fast')) === true), `${kind}: Fast bots turns on and is remembered`);
    const n0 = await p.evaluate(() => window.__lsSeqLog.length);
    await p.waitForFunction(n => window.__lsSeqLog.slice(n).filter(e => !e.mine && e.stage === 'move').length >= 6, n0, { timeout: 300000, polling: 300 }).catch(() => {});
    const fl = await p.evaluate(n => window.__lsSeqLog.slice(n).filter(e => !e.mine && e.stage !== 'muster'), n0);
    ok(fl.length >= 6 && !fl.some(e => e.stage === 'select' || e.stage === 'target'), `${kind}: with Fast bots the actions play without the extra beats (${fl.length} steps)`);
    await tap(p, '#menuBtn'); await tap(p, '#mFast');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ls:fast')) === false), `${kind}: Fast bots turns off again`);
    await tap(p, '#menuBtn'); await tap(p, '#mRules');
    ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('#overlayRoot').innerText) && /Skip/.test(document.querySelector('#overlayRoot').innerText)), `${kind}: How to play explains the beats, Skip and Fast bots`);
    await p.keyboard.press('Escape');
    await ctx.close();
  }

  // ---- online: two tabs, the bot's actions play the same beats in the same order on both screens
  if (!ONLY || ONLY === 'online') { const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message)); B.on('pageerror', e => errors.push('B: ' + e.message));
    await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload();
    await tap(A, '.tabs [data-mode=online]'); await tap(A, '#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await B.goto(URL); await tap(B, '.tabs [data-mode=online]'); await B.fill('#joinCode', code); await tap(B, '#joinRoom');
    await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat .dots').length >= 2, null, { timeout: 20000 }).catch(() => {});
    await sleep(1200); await tap(A, '#addBot'); await sleep(1500);
    // seats [A, B, bot]; one swap gives [B, bot, A]: B defends, the bot leads the Pacific and the Atlantic and moves first
    await tap(A, '#rotateRoles'); await sleep(1500);
    for (const P of [A, B]) await P.evaluate(INSTALL, FAST);
    await tap(A, '#startOnline');
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => window.__ls.S.game && !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 120000 }); }
    const botLog = P => P.evaluate(() => window.__lsSeqLog.filter(e => e.pw === 1 && e.kind !== 'turn').map(e => e.seq + ':' + e.kind + ':' + e.stage));
    // alternate the tabs (a background tab pauses its animation) until both have shown 40 of the bot's steps
    const t0 = Date.now(); let la = [], lb = [];
    while (Date.now() - t0 < 400000) {
      for (const P of [A, B]) { await P.bringToFront(); await sleep(4000); }
      la = await botLog(A); lb = await botLog(B); if (la.length >= 40 && lb.length >= 40) break;
    }
    const n = Math.min(la.length, lb.length, 60);
    console.log('   A: ' + la.slice(0, 6).join(' ') + ' ...\n   B: ' + lb.slice(0, 6).join(' ') + ' ...');
    ok(n >= 40 && la.slice(0, n).join(' ') === lb.slice(0, n).join(' '), `online: both screens show the bot's actions as the same ${n} steps in the same order`);
    const acts = actions(await A.evaluate(() => window.__lsSeqLog.filter(e => e.pw === 1 && e.kind !== 'turn')), () => true).slice(0, -1); // the last may still be playing
    ok(acts.length > 10 && !checkBeats(acts).bad.length, `online: the bot's actions keep their pick > target > move beats (${acts.length} actions)`);
    await A.bringToFront(); await A.evaluate(() => { window.LS_TEST_SPEED = 1; }); await sleep(6000);
    await A.screenshot({ path: path.join(SHOTS, `${TAG}-online-A.jpg`), type: 'jpeg', quality: 78 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
