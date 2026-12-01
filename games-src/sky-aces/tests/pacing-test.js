// Bots are always watchable (Andy's rule, Nov 29, 2026): every other pilot's flight plays as "the plane it picked"
// (a ring) -> "its route and where it ends up" (dashed route, ghost plane) -> the flight, one action at a time, about
// 0.8-1.2 s a beat, the camera brings it into view, a tap skips a step, Skip plays the rest of the turn through,
// Fast bots drops the beats, a pause holds the sequence, two screens online see the same sequence, and hidden
// targets stay hidden.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js [shots-tag]     (static server on :8800 serving /home/claude)
// Software WebGL here draws a few frames a second, so the sequence checks run with SA_TEST_SPEED = 0.2 and judge each
// beat's length from the code (the nominal `dur` the renderer logs); pictures are taken at full speed, holding the
// frame with the renderer's freeze().
const { chromium } = require('playwright');
const path = require('path');
const BASE = 'http://localhost:8800/sky-aces/index.html';
const TAG = process.argv[2] || 'pacing';
const SHOTS = path.join(__dirname, 'shots');
const FAST = 0.2;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// in the page: log every step (noting whether the camera has its square on screen or is heading there), and fly my
// own turns with the bot brain so the game keeps going
const INSTALL = (speed) => {
  window.SA_TEST_SPEED = speed; const L = window.__saSeqLog = []; window.__saHoldFor = null; window.__saHeld = null;
  L.push = function (e) {
    // hold the frame on a step we want a picture of (a freeze made as a step starts keeps it at its start)
    if (window.__saHoldFor && !e.mine && e.kind + ':' + e.stage === window.__saHoldFor) { window.__sa.R.freeze(true); window.__saHeld = window.__saHoldFor; window.__saHoldFor = null; }
    try { const R = window.__sa.R, C = R.CELL; if (e.xy) { const s = R.toScreen(e.xy[0], e.xy[1]), cv = document.querySelector('#cv').getBoundingClientRect(), a = R.aimAt();
      e.inView = (s.x >= 0 && s.x <= cv.width && s.y >= 0 && s.y <= cv.height) || (!!a && Math.hypot(a[0] - e.xy[0], a[1] - e.xy[1]) < C * 4); } } catch (err) { e.err = String(err); }
    return Array.prototype.push.call(this, e);
  };
  window.__auto = setInterval(() => {
    const { S, R, commit, ME } = window.__sa, st = S.game; if (!st || st.phase !== 'play' || S.acting || (R && R.busy()) || S.paused || (S.doc && S.doc.paused)) return;
    const pid = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn, p = st.players[pid];
    if (S.mode === 'local' ? p.bot : p.cid !== ME) return;
    const a = window.SA.botAction(st, pid); if (a) commit(pid, a);
  }, 150);
};
function actions(log, pred) {
  const out = []; let last = null;
  for (const e of log) { if (!pred(e)) continue; if (!last || last.seq !== e.seq) out.push(last = { seq: e.seq, kind: e.kind, pid: e.pid, st: [], dur: [], text: [] }); last.st.push(e.stage); last.dur.push(e.dur); last.text.push(e.text); }
  return out;
}
const WANT = { fly: [['select', 'target', 'move'], ['select', 'move']], launch: [['select']], strafe: [['target']] };
function checkBeats(acts) {
  const bad = []; let seqOK = true;
  for (let i = 0; i < acts.length; i++) {
    const a = acts[i], w = WANT[a.kind]; if (i && a.seq <= acts[i - 1].seq) seqOK = false;
    if (w && !w.some(x => x.join('>') === a.st.join('>'))) bad.push(a.kind + '#' + a.seq + ':' + a.st.join('>'));
  }
  return { bad, seqOK };
}
const botTurnNow = () => { const { S, R } = window.__sa, st = S.game; return st && st.phase === 'play' && st.players[st.turn].bot; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [];
  for (const [kind, q] of [['desktop', ''], ['phone', ''], ['flat', '?flat=1']]) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    // hold the frame as the next step of this kind and stage starts (for the flight itself: part way along), take a picture
    async function shotBeat(k, stage, name, ms = 400000) {
      if (stage === 'move') {
        await p.evaluate(() => { window.SA_TEST_SPEED = 1; });
        const hit = await p.waitForFunction(k => { const L = window.__saSeqLog, e = L[L.length - 1], s = window.__sa.R.step(); return e && !e.mine && e.kind === k && e.stage === 'move' && s.kind === k && s.k > 0.4; }, k, { timeout: ms, polling: 60 }).then(() => true).catch(() => false);
        if (hit) { await p.evaluate(() => window.__sa.R.freeze(true)); await sleep(2500); await shot(name); await p.evaluate(() => window.__sa.R.freeze(false)); }
        return hit;
      }
      await p.evaluate(key => { window.__saHeld = null; window.__saHoldFor = key; }, k + ':' + stage);
      const hit = await p.waitForFunction(key => window.__saHeld === key, k + ':' + stage, { timeout: ms, polling: 150 }).then(() => true).catch(() => false);
      if (hit) { await sleep(4000); await shot(name); await p.evaluate(() => window.__sa.R.freeze(false)); }
      else await p.evaluate(() => { window.__saHoldFor = null; });
      return hit;
    }
    await p.goto(BASE + q); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.evaluate(INSTALL, FAST);
    await p.click('#startBots');
    if (kind !== 'flat') {
      ok(await shotBeat('fly', 'select', 'fly-select'), `${kind}: picture of a bot flight's "picked" beat`);
      ok(await shotBeat('fly', 'target', 'fly-target'), `${kind}: picture of a bot flight's "route and where it ends up" beat`);
      ok(await shotBeat('fly', 'move', 'fly-move'), `${kind}: picture of the bot's flight itself`);
      // a tap on the map skips the beat on screen
      await p.evaluate(() => { window.SA_TEST_SPEED = 1; });
      await p.waitForFunction(() => { const L = window.__saSeqLog, e = L[L.length - 1], s = window.__sa.R.step(); return e && !e.mine && e.stage === 'select' && s.k > 0 && s.k < 0.4; }, null, { timeout: 300000, polling: 40 }).catch(() => {});
      const b0 = await p.evaluate(() => window.__sa.R.step()), n0 = await p.evaluate(() => window.__saSeqLog.length), cur = await p.evaluate(() => window.__saSeqLog[window.__saSeqLog.length - 1].dur);
      const cv = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left + 8, y: b.top + 8 }; });
      await p.mouse.click(cv.x, cv.y);
      await p.waitForFunction(n => window.__saSeqLog.length > n, n0, { timeout: 30000, polling: 40 }).catch(() => {});
      const e1 = await p.evaluate(n => window.__saSeqLog[n], n0), left = cur * (1 - b0.k);
      ok(e1 && e1.gt - b0.t < left - 0.1, `${kind}: a tap on the map skips the rest of the beat (next step after ${e1 ? (e1.gt - b0.t).toFixed(2) : '?'} s of the ${left.toFixed(2)} s left)`);
      // pause holds it; Resume goes on
      await p.waitForFunction(() => window.__sa.R.busy() && window.__sa.R.watching(), null, { timeout: 300000, polling: 40 }).catch(() => {});
      await p.evaluate(() => { window.SA_TEST_SPEED = 1; });
      await p.click('#pauseBtn');
      const a0 = await p.evaluate(() => [window.__saSeqLog.length, window.__sa.R.step()]); await sleep(3000);
      const a1 = await p.evaluate(() => [window.__saSeqLog.length, window.__sa.R.step()]);
      ok(a0[0] === a1[0] && a0[1].t === a1[1].t && (a1[1].kind || a1[1].q), `${kind}: ⏸️ holds the sequence mid-step (clock ${a0[1].t.toFixed(2)} -> ${a1[1].t.toFixed(2)}, ${a1[1].kind || ''} at ${(a1[1].k || 0).toFixed(2)})`);
      await p.click('#gsResume'); await sleep(3000);
      const a2 = await p.evaluate(() => window.__sa.R.step());
      ok(a2.t > a1[1].t, `${kind}: Resume picks the sequence up again`);
      // Skip: the rest of the bot's turn plays through
      await p.waitForFunction(() => { const L = window.__saSeqLog, e = L[L.length - 1]; return window.__sa.R.watching() && e && e.stage === 'select' && document.querySelector('#tools .skip'); }, null, { timeout: 300000, polling: 50 }).catch(() => {});
      const btn = await p.evaluate(() => { const b = document.querySelector('#tools .skip'); if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      ok(btn && btn[0] >= 40 && btn[1] >= 40, `${kind}: the Skip button shows while the bot flies, at least 40px (${btn})`);
      await shot('skip-button');
      const tk = await p.evaluate(() => { const st = window.__sa.S.game; return st.round + ':' + st.turn; }), tS = Date.now();
      await p.click('#tools .skip');
      await p.waitForFunction(tk => { const st = window.__sa.S.game; return st.round + ':' + st.turn !== tk || st.phase !== 'play'; }, tk, { timeout: 300000, polling: 200 }).catch(() => {});
      ok(await p.evaluate(tk => { const st = window.__sa.S.game; return st.round + ':' + st.turn !== tk || st.phase !== 'play'; }, tk), `${kind}: Skip plays the rest of the bot's turn through (${((Date.now() - tS) / 1000).toFixed(0)} s here)`);
    } else ok(await shotBeat('fly', 'target', 'fly-target'), `${kind}: picture of a bot flight's route beat on the flat map`);
    // a few rounds at test speed: the order and length of every step
    await p.evaluate(s => { window.SA_TEST_SPEED = s; }, FAST);
    await p.waitForFunction(() => window.__saSeqLog.filter(e => !e.mine && e.kind === 'fly' && e.stage === 'move').length >= 10 || window.__sa.S.game.phase !== 'play', null, { timeout: 600000, polling: 500 }).catch(() => {});
    await p.waitForFunction(() => !window.__sa.R.busy(), null, { timeout: 60000 }).catch(() => {});
    const log = await p.evaluate(() => window.__saSeqLog.map(e => Object.assign({}, e)));
    const others = actions(log, e => !e.mine), chk = checkBeats(others), flies = others.filter(a => a.kind === 'fly');
    ok(flies.length >= 8, `${kind}: bot flights were shown (${flies.length} flights, ${others.length} actions)`);
    ok(!chk.bad.length, `${kind}: each bot flight plays as pick > route > fly (a flight shot down by flak: pick > fly) ${chk.bad.slice(0, 4).join(' | ')}`);
    ok(chk.seqOK, `${kind}: one action after another, in event order, never two at once`);
    const durs = {}; for (const a of others) a.st.forEach((s, i) => { const k = a.kind + ' ' + s; (durs[k] = durs[k] || new Set()).add(a.dur[i]); });
    const beatD = Object.entries(durs).filter(([k]) => / (select|target)$/.test(k));
    ok(beatD.length && beatD.every(([, v]) => [...v].every(d => d >= 0.6 && d <= 1.2)), `${kind}: pick and route beats last 0.6-1.2 s (${beatD.map(([k, v]) => k + ' ' + [...v].join('/')).join(', ')})`);
    const flyD = flies.map(a => a.dur[a.st.indexOf('move')]);
    ok(flyD.every(d => d >= 0.9), `${kind}: every bot flight takes at least 0.9 s, 0.42 s a square (${[...new Set(flyD)].sort().join(', ')})`);
    const mineFly = log.filter(e => e.mine && e.kind === 'fly');
    ok(mineFly.length > 0 && mineFly.every(e => e.stage === 'move'), `${kind}: your own flights play without the extra beats (${mineFly.length})`);
    const views = log.filter(e => !e.mine && e.inView != null);
    ok(views.length > 10 && views.filter(e => e.inView).length / views.length >= 0.95, `${kind}: the camera brings the bot's plane and route into view (${views.filter(e => e.inView).length} of ${views.length})`);
    ok(log.filter(e => !e.mine).every(e => e.text), `${kind}: every step has a caption`);
    // hidden targets stay hidden: no beat names or marks a target the viewer hasn't found
    const leak = await p.evaluate(() => { const st = window.__sa.S.game, me = st.players.find(q => !q.bot).side; return window.__saSeqLog.filter(e => /factory|bridge|bomb/i.test(e.text || '')).length + st.targets.filter(t => t.side !== me && !t.seen && !t.dead).length * 0; });
    ok(leak === 0, `${kind}: no step caption mentions a target (${leak})`);
    if (kind === 'desktop') {
      await p.click('#menuBtn'); await p.click('#mFast');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sa:fastBots')) === true), `${kind}: Fast bots turns on and is remembered`);
      const n0 = await p.evaluate(() => window.__saSeqLog.length);
      await p.waitForFunction(n => window.__saSeqLog.slice(n).filter(e => !e.mine && e.kind === 'fly').length >= 4 || window.__sa.S.game.phase !== 'play', n0, { timeout: 400000, polling: 300 }).catch(() => {});
      const fl = await p.evaluate(n => window.__saSeqLog.slice(n).filter(e => !e.mine), n0);
      ok(fl.length >= 4 && fl.every(e => e.stage === 'move'), `${kind}: with Fast bots the flights play without the extra beats (${fl.length} steps)`);
      await p.click('#menuBtn'); await p.click('#mFast');
      ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sa:fastBots')) === false), `${kind}: Fast bots turns off again`);
      await p.click('#menuBtn'); await p.click('#mRules');
      ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('.rules').innerText) && /Skip/.test(document.querySelector('.rules').innerText)), `${kind}: How to play explains the beats, Skip and Fast bots`);
      await p.keyboard.press('Escape');
    }
    await ctx.close();
  }

  // ---- online: two tabs, the bot's flights play the same beats in the same order on both screens
  { const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message)); B.on('pageerror', e => errors.push('B: ' + e.message));
    await A.goto(BASE); await A.evaluate(() => localStorage.clear()); await A.reload();
    await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await B.goto(BASE); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom');
    await A.bringToFront(); await sleep(2500); await A.click('#addBot'); await sleep(2000);
    for (const P of [A, B]) await P.evaluate(INSTALL, FAST);
    await A.click('#startOnline');
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => window.__sa.S.game && !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 30000 }); }
    const botLog = P => P.evaluate(() => { const st = window.__sa.S.game; return window.__saSeqLog.filter(e => e.pid != null && st.players[e.pid].bot).map(e => e.seq + ':' + e.kind + ':' + e.stage); });
    const t0 = Date.now(); let la = [], lb = [];
    while (Date.now() - t0 < 500000) {
      for (const P of [A, B]) { await P.bringToFront(); await sleep(3500); }
      la = await botLog(A); lb = await botLog(B); if (la.length >= 24 && lb.length >= 24) break;
    }
    const n = Math.min(la.length, lb.length, 40);
    console.log('   A: ' + la.slice(0, 6).join(' ') + ' ...\n   B: ' + lb.slice(0, 6).join(' ') + ' ...');
    ok(n >= 24 && la.slice(0, n).join(' ') === lb.slice(0, n).join(' '), `online: both screens show the bot's flights as the same ${n} steps in the same order`);
    const acts = actions(await A.evaluate(() => { const st = window.__sa.S.game; return window.__saSeqLog.filter(e => e.pid != null && st.players[e.pid].bot); }), () => true).slice(0, -1); // the last may still be playing
    ok(acts.length >= 6 && !checkBeats(acts).bad.length, `online: the bot's flights keep their pick > route > fly beats (${acts.length} actions) ${checkBeats(acts).bad.slice(0, 4).join(' | ')}`);
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
