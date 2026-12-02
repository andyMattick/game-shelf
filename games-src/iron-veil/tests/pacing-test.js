// Bots are always watchable (Andy's rule, Nov 29, 2026): every rival move shows select -> target -> move, one after
// another; your own moves skip the beats; tap / Skip / Fast bots speed it up; pause holds it; the camera follows;
// a pass-and-play hand-over replays what the next player missed; two tabs online see the same sequence.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js [part]   (part: bots | four | ctl | pass | online | flat; default all)
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.IV_URL || 'http://localhost:8800/iron-veil/index.html'; // IV_URL: when the shared server on :8800 is down
const SHOTS = path.join(__dirname, 'shots');
const ONLY = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const errors = [];
const watch = (p, tag) => p.on('pageerror', e => errors.push(tag + ': ' + e.message));
const setupMine = p => p.evaluate(() => { const S = __iv.S, IV = __iv.IV; __iv.commit(S.viewer, { t: 'setup', cells: IV.makeSetup(S.game, S.viewer, 'balanced', [], Math.random) }); });
const myTurn = (p, ms = 480000) => p.waitForFunction(() => { const S = __iv.S; return S.game.phase === 'play' && S.game.turn === S.viewer && !__iv.R.busy(); }, null, { timeout: ms, polling: 100 });
const moveMine = p => p.evaluate(() => { const S = __iv.S, IV = __iv.IV; __iv.commit(S.viewer, IV.botAction(S.game, S.viewer)); });
const log = p => p.evaluate(() => (window.__ivSeqLog || []).filter(Boolean));
const clearLog = p => p.evaluate(() => { window.__ivSeqLog = []; });
// group the log by move (seq). Times are the field's own clock (gt): software WebGL here runs at a few fps, so wall
// time only stretches the beats; the field clock is what a full-speed screen shows. and check each has select -> target -> move with sane gaps
function beatsOf(L) {
  const by = new Map(); for (const x of L) { if (!by.has(x.seq)) by.set(x.seq, []); by.get(x.seq).push(x); }
  return [...by.entries()].map(([seq, xs]) => ({ seq, pid: xs[0].pid, kind: xs[0].kind, stages: xs.map(x => x.stage).join('>'), t: Object.fromEntries(xs.map(x => [x.stage, x.gt])), wall: Object.fromEntries(xs.map(x => [x.stage, x.t])) }));
}
const gaps = b => [b.t.target - b.t.select, b.t.move - b.t.target];

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });

  // ---------- 1. vs a bot, desktop and phone: beats, own moves skip them, screenshots of each beat ----------
  if (ONLY === 'all' || ONLY === 'bots') for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); watch(p, kind);
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(300);
    await p.click('#startBots'); await sleep(400); await setupMine(p);
    await p.evaluate(() => { window.__ivSeqLog = []; });
    let shotSel = false, shotTgt = false;
    for (let k = 0; k < 3; k++) {
      await myTurn(p); await moveMine(p);
      // the bot's move: catch the select and target beats on camera
      const t0 = Date.now();
      while (Date.now() - t0 < 600000) {
        const c = await p.evaluate(() => __iv.R.cue());
        if (c === 'select' && !shotSel) { shotSel = true; await p.screenshot({ path: path.join(SHOTS, `pacing-${kind}-1-select.jpg`), type: 'jpeg', quality: 80 }); }
        if (c === 'target' && !shotTgt) { shotTgt = true; await p.screenshot({ path: path.join(SHOTS, `pacing-${kind}-2-target.jpg`), type: 'jpeg', quality: 80 }); }
        if (await p.evaluate(() => __iv.S.game.turn === __iv.S.viewer && !__iv.R.busy())) break;
        await sleep(60);
      }
    }
    const B = beatsOf(await log(p)), bot = B.filter(b => b.pid !== 0), own = B.filter(b => b.pid === 0);
    ok(bot.length >= 3 && bot.every(b => b.stages === 'select>target>move'), `${kind}: every bot move shows select > target > move (${bot.map(b => b.stages).join(' | ')})`);
    ok(bot.every(b => gaps(b).every(g => g >= 700 && g <= 1300)), `${kind}: each beat holds 0.7-1.3 s (${bot.map(b => gaps(b).join('/')).join(', ')} ms)`);
    ok(own.length === 0, `${kind}: your own moves skip the beats`);
    ok(shotSel && shotTgt, `${kind}: screenshots of the select and target beats`);
    const dock = await p.evaluate(() => JSON.stringify([document.querySelector('#hint').textContent.slice(0, 40), __iv.R.busy(), __iv.R.watching(), __iv.S.seqInfo && __iv.S.seqInfo.stage, __iv.S.game.turn, __iv.S.viewer]));
    ok(/Your move/.test(dock), `${kind}: the dock is back to "Your move" when the bot is done (${dock})`);
    await ctx.close();
  }

  // ---------- 2. four armies vs 3 bots: one bot after another, never two at once ----------
  if (ONLY === 'all' || ONLY === 'four') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'four');
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('iv:opts', JSON.stringify({ n: 4 })); }); await p.reload(); await sleep(300);
    await p.click('#sizePick button[data-n="4"]').catch(() => {}); await p.click('#startBots'); await sleep(400); await setupMine(p);
    await myTurn(p); await clearLog(p); await moveMine(p); await myTurn(p, 900000);
    const L = await log(p), B = beatsOf(L).filter(b => b.pid !== 0);
    ok(B.length === 3 && new Set(B.map(b => b.pid)).size === 3, `four: three bots moved, each shown (${B.map(b => 'P' + b.pid + ':' + b.stages).join(' | ')})`);
    let seqd = true; for (let i = 1; i < B.length; i++) if (B[i].wall.select < B[i - 1].wall.move) seqd = false;
    ok(seqd, 'four: each bot starts only after the one before has moved');
    ok(B.every(b => b.stages === 'select>target>move'), 'four: every bot move has all three beats');
    await ctx.close();
  }

  // ---------- 3. controls: Skip button, tap to skip, Fast bots, pause holds, the camera follows ----------
  if (ONLY === 'all' || ONLY === 'ctl') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'ctl');
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(300);
    await p.click('#startBots'); await sleep(400); await setupMine(p); await clearLog(p);
    // Skip button
    await myTurn(p); await moveMine(p);
    await p.waitForFunction(() => __iv.R.cue() === 'select', null, { timeout: 240000, polling: 50 });
    const skipBtn = await p.evaluate(() => [...document.querySelectorAll('#panel button')].some(b => /Skip/.test(b.textContent)));
    ok(skipBtn, 'ctl: a Skip button shows while a bot move plays');
    const hint = await p.evaluate(() => document.querySelector('#hint').textContent);
    ok(/picks a piece/.test(hint), `ctl: the dock says who picked ("${hint.slice(0, 50)}")`);
    const clock = () => p.evaluate(() => __iv.R.clock() * 1000);
    let t0 = await clock(); await p.evaluate(() => [...document.querySelectorAll('#panel button')].find(b => /Skip/.test(b.textContent)).click());
    await p.waitForFunction(() => !__iv.R.busy(), null, { timeout: 240000, polling: 50 }); const skipMs = Math.round(await clock() - t0);
    ok(skipMs < 700, `ctl: Skip finishes the bot's move fast (${skipMs} ms on the field clock)`);
    // tap on the field skips one move
    await myTurn(p); await moveMine(p);
    await p.waitForFunction(() => __iv.R.cue() === 'select', null, { timeout: 240000, polling: 50 });
    t0 = await clock(); await p.mouse.click(640, 400); await p.waitForFunction(() => !__iv.R.busy(), null, { timeout: 240000, polling: 50 }); const tapMs = Math.round(await clock() - t0);
    ok(tapMs < 700, `ctl: a tap on the field skips ahead (${tapMs} ms on the field clock)`);
    ok(await p.evaluate(() => __iv.S.sel == null), 'ctl: the skipping tap did not select anything');
    // pause holds the beat; resume carries on
    await myTurn(p); await moveMine(p);
    await p.waitForFunction(() => __iv.R.cue() === 'select', null, { timeout: 240000, polling: 50 });
    await p.click('#pauseBtn'); const h0 = await p.evaluate(() => [__iv.R.cue(), __iv.R._debug.step(), __iv.R.clock()]); await sleep(3000);
    const h1 = await p.evaluate(() => [__iv.R.cue(), __iv.R._debug.step(), __iv.R.clock()]);
    ok(h0[0] === h1[0] && h0[1] === h1[1] && h1[2] > h0[2], `ctl: paused, the bot's move waits at its beat (${h0.slice(0, 2)} -> ${h1.slice(0, 2)} over ${(h1[2] - h0[2]).toFixed(1)} s of field time)`);
    await p.click('#gsResume'); await p.waitForFunction(() => !__iv.R.busy(), null, { timeout: 240000, polling: 50 });
    const L1 = beatsOf(await log(p)).pop();
    ok(L1 && L1.stages === 'select>target>move', 'ctl: after resume the move finishes its beats');
    // Fast bots: same beats, quicker
    await p.evaluate(() => localStorage.setItem('iv:fastBots', 'true'));
    const ms = await p.evaluate(() => { document.querySelector('#menuBtn').click(); return document.querySelector('#mFast').textContent; });
    ok(/on/.test(ms), `ctl: the menu shows "${ms}"`); await p.evaluate(() => document.querySelector('.overlay [data-close]').click());
    await myTurn(p); await clearLog(p); await moveMine(p); await myTurn(p);
    const F = beatsOf(await log(p)).filter(b => b.pid !== 0)[0];
    ok(F && F.stages === 'select>target>move' && gaps(F)[0] < 700, `ctl: Fast bots keeps the beats, quicker (${F && gaps(F).join('/')} ms)`);
    await p.evaluate(() => localStorage.setItem('iv:fastBots', 'false'));
    // camera follows: zoom right in on our corner, then the bot moves in its own half
    await myTurn(p);
    await p.evaluate(() => { const R = __iv.R; R.zoom(3); R.zoom(1.6); const c = R._debug.cam; c.ty.tz += 3; c.touched = true; });
    await sleep(1500);
    const before = await p.evaluate(() => { const c = __iv.R._debug.cam.ty; return [c.tx, c.tz]; });
    await clearLog(p); await moveMine(p);
    await p.waitForFunction(() => __iv.R.cue() === 'target', null, { timeout: 240000, polling: 50 });
    const fol = await p.evaluate(() => { const R = __iv.R, D = R._debug, L = window.__ivSeqLog.filter(Boolean), e = L[L.length - 1]; const c = D.cellCenter(e.from), q = D.project([c[0], 0.4, c[2]]), cv = document.querySelector('#cv').getBoundingClientRect(); return { cam: [D.cam.ty.tx, D.cam.ty.tz], q: q && [Math.round(q[0]), Math.round(q[1])], w: cv.width, h: cv.height }; });
    const moved = Math.hypot(fol.cam[0] - before[0], fol.cam[1] - before[1]);
    const inView = fol.q && fol.q[0] > 0 && fol.q[0] < fol.w && fol.q[1] > 0 && fol.q[1] < fol.h;
    ok(inView, `ctl: the bot's picked piece is on screen (${JSON.stringify(fol.q)}; camera moved ${moved.toFixed(1)})`);
    await p.screenshot({ path: path.join(SHOTS, 'pacing-desktop-3-follow.jpg'), type: 'jpeg', quality: 80 });
    await ctx.close();
  }

  // ---------- 4. pass-and-play: after the curtain, the next player sees the move they missed ----------
  if (ONLY === 'all' || ONLY === 'pass') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'pass');
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(300);
    await p.click('.tabs [data-mode=pass]'); await p.click('#startPass'); await sleep(400);
    for (let k = 0; k < 2; k++) { await p.click('#cOK'); await sleep(200); await setupMine(p); await sleep(300); }
    await p.waitForSelector('#cOK', { timeout: 400000 }); await p.click('#cOK'); await sleep(300);
    const first = await p.evaluate(() => __iv.S.viewer);
    await moveMine(p); // player A moves (own move: no beats)
    await p.waitForSelector('#cOK', { timeout: 400000 }); await clearLog(p);
    ok(await p.evaluate(() => !__iv.R.busy()), 'pass: behind the curtain nothing is playing');
    await p.click('#cOK'); await sleep(200);
    await p.waitForFunction(() => __iv.R.cue() === 'select' || __iv.R.cue() === 'target', null, { timeout: 240000, polling: 50 }).catch(() => {});
    await p.screenshot({ path: path.join(SHOTS, 'pacing-desktop-4-handover.jpg'), type: 'jpeg', quality: 80 });
    const canActDuring = await p.evaluate(() => { const S = __iv.S; return __iv.R.busy() && S.game.turn === S.viewer; });
    await p.waitForFunction(() => !__iv.R.busy(), null, { timeout: 240000, polling: 50 });
    const B = beatsOf(await log(p));
    ok(B.length === 1 && B[0].pid === first && B[0].stages === 'select>target>move', `pass: B watches A's move step by step (${B.map(b => 'P' + b.pid + ':' + b.stages).join(' | ')})`);
    ok(canActDuring, 'pass: it plays before B can move');
    // B moves, then A sees B's move
    await moveMine(p); await p.waitForSelector('#cOK', { timeout: 400000 }); await clearLog(p); await p.click('#cOK');
    await sleep(300); await p.waitForFunction(() => !__iv.R.busy(), null, { timeout: 240000, polling: 50 });
    const B2 = beatsOf(await log(p));
    ok(B2.length === 1 && B2[0].pid !== first, 'pass: and A then watches B\'s move');
    await ctx.close();
  }

  // ---------- 5. online, two tabs, two people and two bots: the same sequence on both screens ----------
  if (ONLY === 'all' || ONLY === 'online') {
    const ctx = await browser.newContext({ viewport: { width: 520, height: 480 } }); const A = await ctx.newPage(); watch(A, 'A'); const Bp = await ctx.newPage(); watch(Bp, 'B');
    await A.goto(URL); await A.evaluate(() => { localStorage.clear(); }); await A.reload(); await Bp.goto(URL); await sleep(300);
    await A.bringToFront(); await A.fill('#myName', 'Ann'); await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = await A.textContent('#lobbyCode');
    await Bp.bringToFront(); await Bp.fill('#myName', 'Bo'); await Bp.click('.tabs [data-mode=online]'); await Bp.fill('#joinCode', code); await Bp.click('#joinRoom');
    await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat').length === 2, null, { timeout: 15000 });
    await A.click('#addBot'); await sleep(500); await A.click('#addBot'); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat').length === 4, null, { timeout: 15000 });
    await A.click('#startOnline');
    for (const P of [A, Bp]) { await P.bringToFront(); await P.waitForFunction(() => __iv.S.game && __iv.S.game.phase === 'setup', null, { timeout: 15000 }); await setupMine(P); await sleep(1200); }
    for (const P of [A, Bp]) await P.evaluate(() => { window.__ivSeqLog = []; });
    // play a few rounds, alternating which tab is in front (background tabs pause their animations)
    // until each tab has watched two bot moves (or 20 minutes: software WebGL in two tabs is slow)
    const botSeen = P => P.evaluate(() => { const v = __iv.S.viewer, g = __iv.S.game; return new Set((window.__ivSeqLog || []).filter(x => x && g.players[x.pid].bot).map(x => x.seq)).size; });
    const tEnd = Date.now() + 20 * 60000;
    while (Date.now() < tEnd && ((await botSeen(A)) < 2 || (await botSeen(Bp)) < 2)) {
      for (const P of [A, Bp]) {
        await P.bringToFront();
        const mineNow = await P.evaluate(() => { const S = __iv.S; return S.game.phase === 'play' && S.game.turn === S.viewer && !__iv.R.busy(); });
        if (mineNow) await moveMine(P);
        await sleep(3000);
      }
    }
    for (const P of [A, Bp]) { await P.bringToFront(); await P.waitForFunction(() => !__iv.R.busy(), null, { timeout: 60000, polling: 100 }).catch(() => {}); }
    const LA = beatsOf(await log(A)), LB = beatsOf(await log(Bp));
    const vA = await A.evaluate(() => __iv.S.viewer), vB = await Bp.evaluate(() => __iv.S.viewer);
    const botA = LA.filter(b => b.pid !== vA && b.pid !== vB).map(b => b.seq), botB = LB.filter(b => b.pid !== vA && b.pid !== vB).map(b => b.seq);
    ok(botA.length >= 2 && JSON.stringify(botA) === JSON.stringify(botB), `online: both tabs show the same bot moves in the same order (${botA.join(',')} vs ${botB.join(',')})`);
    ok(LA.concat(LB).every(b => b.stages === 'select>target>move'), 'online: every watched move has all three beats on both screens');
    ok(LA.some(b => b.pid === vB) && LB.some(b => b.pid === vA) && !LA.some(b => b.pid === vA) && !LB.some(b => b.pid === vB), 'online: each tab watches the other person\'s moves and skips its own');
    await ctx.close();
  }

  // ---------- 6. the flat field (?flat=1) has the same beats ----------
  if (ONLY === 'all' || ONLY === 'flat') {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); watch(p, 'flat');
    await p.goto(URL + '?flat=1'); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(300);
    await p.click('#startBots'); await sleep(400); await setupMine(p); await clearLog(p);
    ok(await p.evaluate(() => !__iv.R.is3D), 'flat: the flat renderer is in use');
    let shot = false;
    for (let k = 0; k < 2; k++) {
      await myTurn(p); await moveMine(p);
      if (!shot) { await p.waitForFunction(() => __iv.R.cue() === 'target', null, { timeout: 240000, polling: 50 }); await p.screenshot({ path: path.join(SHOTS, 'pacing-flat-phone-target.jpg'), type: 'jpeg', quality: 80 }); shot = true; }
    }
    await myTurn(p);
    const B = beatsOf(await log(p)).filter(b => b.pid !== 0);
    ok(B.length >= 2 && B.every(b => b.stages === 'select>target>move' && gaps(b).every(g => g >= 700)), `flat: bot moves have the beats (${B.map(b => gaps(b).join('/')).join(', ')})`);
    await ctx.close();
  }

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
