// Bots are always watchable (Andy's rule, Nov 29, 2026): every rival order shows select -> target -> move, one after
// another; your own orders skip the beats; tap / Skip / Fast bots speed it up; pause holds it; the camera follows;
// a pass-and-play hand-over replays the orders the next commander missed; two tabs online see the same sequence.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js [part]   (part: bots | ctl | pass | online | flat; default all)
// Times are the board's own clock (gt): software WebGL here runs at a few fps, which only stretches wall time.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/chopper-game/index.html';
const SHOTS = path.join(__dirname, 'shots');
const ONLY = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const errors = [];
const watch = (p, tag) => p.on('pageerror', e => errors.push(tag + ': ' + e.message));
const LONG = { timeout: 600000, polling: 100 };
const myTurn = p => p.waitForFunction(() => { const { S, R } = window.__ss, st = S.game; return st.phase !== 'play' || (st.turn === S.viewer && !st.players[st.turn].bot && !R.busy() && !S.acting); }, null, LONG);
const order = p => p.evaluate(() => { const { S, SS, commit } = window.__ss; commit(S.viewer, SS.botAction(S.game, S.viewer)); });
// play my whole turn (3 orders, or until the turn passes)
async function myWholeTurn(p) {
  const me = await p.evaluate(() => window.__ss.S.viewer), passed = () => p.evaluate(v => { const st = window.__ss.S.game; return st.phase !== 'play' || st.turn !== v; }, me);
  for (let i = 0; i < 4; i++) { await myTurn(p); if (await passed()) return; await order(p); await sleep(300); if (await passed()) return; }
}
const log = p => p.evaluate(() => (window.__ssSeqLog || []).filter(Boolean));
const clearLog = p => p.evaluate(() => { window.__ssSeqLog = []; });
function beatsOf(L) {
  const by = new Map(); for (const x of L) { if (!by.has(x.seq)) by.set(x.seq, []); by.get(x.seq).push(x); }
  return [...by.entries()].map(([seq, xs]) => ({ seq, pid: xs[0].pid, kind: xs[0].kind, stages: xs.map(x => x.stage).join('>'), t: Object.fromEntries(xs.map(x => [x.stage, x.gt])), wall: Object.fromEntries(xs.map(x => [x.stage, x.t])) }));
}
const gaps = b => [b.t.target - b.t.select, b.t.move - b.t.target];
const phoneCtx = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });

  // ---------- 1. vs a bot, desktop and phone ----------
  if (ONLY === 'all' || ONLY === 'bots') for (const kind of ['desktop', 'phone']) {
    const ctx = await browser.newContext(kind === 'phone' ? phoneCtx : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); watch(p, kind);
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.click('#startBots'); await sleep(600); await clearLog(p);
    let shotSel = false, shotTgt = false;
    for (let k = 0; k < 2; k++) {
      await myWholeTurn(p);
      const t0 = Date.now();
      while (Date.now() - t0 < 600000) {
        const st = await p.evaluate(() => { const L = (window.__ssSeqLog || []).filter(Boolean), e = L[L.length - 1]; return e && window.__ss.R.watching() ? e.stage : null; });
        if (st === 'select' && !shotSel) { shotSel = true; await p.screenshot({ path: path.join(SHOTS, `pacing-${kind}-1-select.jpg`), type: 'jpeg', quality: 80 }); }
        if (st === 'target' && !shotTgt) { shotTgt = true; await p.screenshot({ path: path.join(SHOTS, `pacing-${kind}-2-target.jpg`), type: 'jpeg', quality: 80 }); }
        if (await p.evaluate(() => { const { S, R } = window.__ss; return S.game.turn === S.viewer && !R.busy(); })) break;
        await sleep(60);
      }
    }
    const B = beatsOf(await log(p)), bot = B.filter(b => b.pid !== 0), own = B.filter(b => b.pid === 0);
    ok(bot.length >= 4 && bot.every(b => b.stages === 'select>target>move'), `${kind}: every bot order shows select > target > move (${bot.length} orders: ${[...new Set(bot.map(b => b.kind + ':' + b.stages))].join(' | ')})`);
    ok(bot.every(b => gaps(b).every(g => g >= 700 && g <= 1300)), `${kind}: each beat holds 0.7-1.3 s (${bot.map(b => gaps(b).join('/')).join(', ')} ms)`);
    let one = true; for (let i = 1; i < bot.length; i++) if (bot[i].wall.select < bot[i - 1].wall.move) one = false;
    ok(one, `${kind}: one order after another`);
    ok(own.length === 0, `${kind}: your own orders skip the beats`);
    ok(shotSel && shotTgt, `${kind}: screenshots of the select and target beats`);
    await ctx.close();
  }

  // ---------- 2. Skip, tap, Fast bots, pause, camera ----------
  if (ONLY === 'all' || ONLY === 'ctl') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'ctl');
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.click('#startBots'); await sleep(600); await clearLog(p);
    const clock = () => p.evaluate(() => window.__ss.R.now * 1000);
    const screen = () => p.evaluate(() => window.__ss.R.screenClock() * 1000); // a Skip runs the board clock ahead; this is what a full-speed screen sees
    const waitStage = s => p.waitForFunction(s => { const L = (window.__ssSeqLog || []).filter(Boolean), e = L[L.length - 1]; return e && e.stage === s && window.__ss.R.watching(); }, s, LONG);
    await myWholeTurn(p); await waitStage('select');
    ok(await p.isVisible('#skipBtn'), 'ctl: a Skip button shows while a bot order plays');
    const hint = await p.textContent('#hint'); ok(/picks a/.test(hint), `ctl: the dock says who picked what ("${hint.slice(0, 60)}")`);
    ok(await p.evaluate(() => document.querySelector('#endTurn').disabled), 'ctl: End turn stays off while it plays');
    let t0 = await screen(); await p.click('#skipBtn'); await myTurn(p); const skipMs = Math.round(await screen() - t0);
    const skipped = beatsOf(await log(p)).filter(b => b.pid !== 0);
    ok(skipMs < 3000 && skipped.length >= 1 && skipped.every(b => b.stages === 'select>target>move'), `ctl: Skip runs through the rest of the bot's turn fast (${skipped.length} orders in ${skipMs} ms of screen time, vs ~3 s an order + thinking)`);
    // a tap on the board skips one order
    await myTurn(p); await clearLog(p); await myWholeTurn(p); await waitStage('select');
    const before = await p.evaluate(() => (window.__ssSeqLog || []).filter(Boolean).length);
    t0 = await screen(); await p.mouse.click(640, 380);
    await p.waitForFunction(n => { const L = (window.__ssSeqLog || []).filter(Boolean); return L.length >= n + 2; }, before, LONG); const tapMs = Math.round(await screen() - t0);
    ok(tapMs < 400, `ctl: a tap on the board skips ahead (${tapMs} ms of screen time)`);
    // pause holds the beat; resume carries on
    await myTurn(p); await clearLog(p); await myWholeTurn(p); await waitStage('select');
    await p.click('#pauseBtn'); const c0 = await clock(); const s0 = await screen(); const l0 = await log(p); await sleep(3000); const c1 = await clock(); const s1 = await screen(); const l1 = await log(p);
    ok(c1 === c0 && s1 > s0 && l1.length === l0.length, `ctl: paused, the board clock and the bot's order stop (${Math.round(c1 - c0)} ms over ${Math.round(s1 - s0)} ms, ${l1.length - l0.length} new beats)`);
    await p.click('#gsResume'); await p.waitForFunction(() => !window.__ss.R.watching(), null, LONG);
    ok(beatsOf(await log(p)).every(b => b.stages === 'select>target>move'), 'ctl: after resume the order finishes its beats');
    // Fast bots
    await p.evaluate(() => { document.querySelector('#menuBtn').click(); document.querySelector('#mFast').click(); });
    ok(await p.evaluate(() => localStorage.getItem('ss:fastBots') === 'true'), 'ctl: Fast bots turns on from the menu and is remembered');
    await myTurn(p); await clearLog(p); await myWholeTurn(p); await myTurn(p);
    const F = beatsOf(await log(p)).filter(b => b.pid !== 0);
    ok(F.length && F.every(b => b.stages === 'select>target>move' && gaps(b)[0] < 600), `ctl: Fast bots keeps the beats, quicker (${F.map(b => gaps(b).join('/')).join(', ')} ms)`);
    await p.evaluate(() => localStorage.setItem('ss:fastBots', 'false'));
    // camera: zoom right in, then a bot order off screen pulls the view to it
    await p.evaluate(() => { const R = window.__ss.R; R.zoom(2.6); });
    await sleep(1500); await clearLog(p); await myWholeTurn(p); await waitStage('target');
    const fol = await p.evaluate(() => { const { S, R } = window.__ss, L = window.__ssSeqLog.filter(Boolean), e = L[L.length - 1], u = S.game.units[e.u], q = R.unitScreen(u.id), cv = document.querySelector('#cv').getBoundingClientRect(); return { q: q && [Math.round(q[0]), Math.round(q[1])], w: cv.width, h: cv.height }; });
    ok(fol.q && fol.q[0] > 0 && fol.q[0] < fol.w && fol.q[1] > 0 && fol.q[1] < fol.h, `ctl: zoomed in, the bot's picked unit is brought on screen (${JSON.stringify(fol.q)})`);
    await p.screenshot({ path: path.join(SHOTS, 'pacing-desktop-3-follow.jpg'), type: 'jpeg', quality: 80 });
    await ctx.close();
  }

  // ---------- 3. pass and play: after the hand-over, the next commander watches the orders they missed ----------
  if (ONLY === 'all' || ONLY === 'pass') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p, 'pass');
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.click('.mode[data-mode="pass"]'); await p.click('#startPass'); await sleep(600);
    if (await p.isVisible('#passCover')) await p.click('#passCover');
    const first = await p.evaluate(() => window.__ss.S.viewer);
    await clearLog(p); await myWholeTurn(p);
    await p.waitForSelector('#passCover', { timeout: 600000 });
    await p.waitForFunction(() => !window.__ss.R.busy(), null, LONG); await clearLog(p);
    await p.click('#passCover'); await sleep(300);
    await p.waitForFunction(() => { const L = (window.__ssSeqLog || []).filter(Boolean); return L.some(x => x.stage === 'target'); }, null, LONG);
    await p.screenshot({ path: path.join(SHOTS, 'pacing-desktop-4-handover.jpg'), type: 'jpeg', quality: 80 });
    ok(await p.evaluate(() => document.querySelector('#endTurn').disabled), 'pass: the next commander can\'t move until the replay ends');
    await p.waitForFunction(() => !window.__ss.R.busy(), null, LONG);
    const B = beatsOf(await log(p));
    ok(B.length >= 1 && B.every(b => b.pid === first && b.stages === 'select>target>move'), `pass: the next commander watches the first one's orders (${B.map(b => 'P' + b.pid + ':' + b.stages).join(' | ')})`);
    const same = await p.evaluate(() => { const { S, R } = window.__ss; return S.game.units.filter(u => u.alive).every(u => { const q = R.unitScreen(u.id); return !!q; }); });
    ok(same, 'pass: every unit is on the board after the replay');
    ok(!(await p.evaluate(() => document.querySelector('#endTurn').disabled)), 'pass: then it\'s their move');
    await ctx.close();
  }

  // ---------- 4. online, two tabs, two people and a bot: the same sequence on both screens ----------
  if (ONLY === 'all' || ONLY === 'online') {
    const ctx = await browser.newContext({ viewport: { width: 520, height: 520 } }); const A = await ctx.newPage(); watch(A, 'A'); const Bp = await ctx.newPage(); watch(Bp, 'B');
    await A.goto(URL); await A.evaluate(() => localStorage.clear()); await A.reload(); await sleep(400);
    await A.bringToFront(); await A.fill('#myName', 'Ann'); await A.click('.mode[data-mode="online"]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await Bp.goto(URL + '?room=' + code); await Bp.bringToFront(); await sleep(400); await Bp.fill('#myName', 'Bo'); await Bp.click('#joinRoom'); await sleep(1500);
    await A.bringToFront(); await A.waitForFunction(() => [...document.querySelectorAll('#lobbySeats .seat')].filter(x => !/Open seat/.test(x.textContent)).length === 2, null, { timeout: 120000 });
    await A.click('#addBot'); await A.waitForFunction(() => [...document.querySelectorAll('#lobbySeats .seat')].filter(x => !/Open seat/.test(x.textContent)).length === 3, null, { timeout: 120000 });
    for (const P of [A, Bp]) await P.evaluate(() => { window.__ssSeqLog = []; }); // logging from before the first order on both screens
    await A.click('#startOnline');
    for (const P of [A, Bp]) { await P.bringToFront(); await P.waitForFunction(() => window.__ss.S.game && window.__ss.S.game.phase === 'play', null, { timeout: 60000 }); }
    const botSeen = P => P.evaluate(() => { const g = window.__ss.S.game; return new Set((window.__ssSeqLog || []).filter(x => x && g.players[x.pid].bot).map(x => x.seq)).size; });
    const tEnd = Date.now() + 20 * 60000;
    while (Date.now() < tEnd && ((await botSeen(A)) < 2 || (await botSeen(Bp)) < 2)) {
      for (const P of [A, Bp]) {
        await P.bringToFront();
        const mineNow = await P.evaluate(() => { const { S, R } = window.__ss, st = S.game; return st.phase === 'play' && st.turn === S.viewer && !R.busy() && !S.acting; });
        if (mineNow) await order(P);
        await sleep(3000);
      }
    }
    // settle: both screens idle on the same state, with a person to move (a background tab's animations wait for it to come forward)
    for (let k = 0; k < 20; k++) {
      for (const P of [A, Bp]) { await P.bringToFront(); await P.waitForFunction(() => !window.__ss.R.busy(), null, LONG).catch(() => {}); await sleep(1500); }
      const st = await Promise.all([A, Bp].map(P => P.evaluate(() => { const { S, R } = window.__ss, g = S.game; return [g.fx.seq, R.busy(), g.players[g.turn].bot]; })));
      if (st[0][0] === st[1][0] && !st[0][1] && !st[1][1] && !st[0][2]) break;
    }
    const LA = beatsOf(await log(A)), LB = beatsOf(await log(Bp));
    const vA = await A.evaluate(() => window.__ss.S.viewer), vB = await Bp.evaluate(() => window.__ss.S.viewer);
    const botA = LA.filter(b => b.pid !== vA && b.pid !== vB).map(b => b.seq), botB = LB.filter(b => b.pid !== vA && b.pid !== vB).map(b => b.seq);
    ok(botA.length >= 2 && JSON.stringify(botA) === JSON.stringify(botB), `online: both tabs show the same bot orders in the same order (${botA.join(',')} vs ${botB.join(',')})`);
    const partial = LA.concat(LB).filter(b => b.stages !== 'select>target>move');
    ok(!partial.length, 'online: every watched order has all three beats on both screens' + (partial.length ? ' ' + JSON.stringify(partial) : ''));
    ok(LA.some(b => b.pid === vB) && LB.some(b => b.pid === vA) && !LA.some(b => b.pid === vA) && !LB.some(b => b.pid === vB), 'online: each tab watches the other person\'s orders and skips its own');
    await ctx.close();
  }

  // ---------- 5. the 2D board (no WebGL) has the same beats ----------
  if (ONLY === 'all' || ONLY === 'flat') {
    const ctx = await browser.newContext(phoneCtx); const p = await ctx.newPage(); watch(p, 'flat');
    await p.addInitScript(() => { Object.defineProperty(window, 'SSRender3D', { get: () => null, set: () => {} }); });
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.click('#startBots'); await sleep(600); await clearLog(p);
    ok(await p.evaluate(() => !window.__ss.R.is3D), 'flat: the 2D board is in use');
    await myWholeTurn(p);
    await p.waitForFunction(() => { const L = (window.__ssSeqLog || []).filter(Boolean), e = L[L.length - 1]; return e && e.stage === 'target'; }, null, LONG);
    await p.screenshot({ path: path.join(SHOTS, 'pacing-flat-phone-target.jpg'), type: 'jpeg', quality: 80 });
    await myTurn(p);
    const B = beatsOf(await log(p)).filter(b => b.pid !== 0);
    ok(B.length >= 2 && B.every(b => b.stages === 'select>target>move' && gaps(b).every(g => g >= 700 && g <= 1300)), `flat: bot orders have the beats (${B.map(b => gaps(b).join('/')).join(', ')})`);
    await ctx.close();
  }

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
