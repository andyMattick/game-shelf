// shared bits for the browser tests: launch Chrome (software WebGL), collect page errors, an autopilot that plays this
// tab's seats with the game's own bots (through the UI's commit, so moves take the same path as taps), and staging.
const { chromium } = require('playwright');
const URL = process.env.BL_URL || 'http://localhost:8800/breach-line/index.html';
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'].concat(process.env.BL_MARK ? ['--blmark=' + process.env.BL_MARK] : []); // a marker so a runner can always find and close its own browsers
async function launch() { return chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS }); }
const DESK = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
function watch(p, errs, name) {
  p.setDefaultTimeout(240000);
  p.on('pageerror', e => errs.push(`${name} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
  p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load|net::/.test(m.text())) errs.push(`${name} CONSOLE ${m.text()}`); });
}
async function autopilot(p, on) {
  await p.evaluate(on => {
    clearInterval(window.__ap); if (!on) return;
    window.__ap = setInterval(() => {
      const L = window.__bl, S = L.S, st = S.game; if (!st || st.phase !== 'play' || S.acting) return;
      if (S.paused || (S.doc && S.doc.paused)) return;
      const a = L.BL.actor(st); if (a < 0) return; const pl = st.players[a];
      const mine = S.mode === 'local' ? !pl.bot : pl.cid === L.ME; if (!mine) return;
      const act = L.Bots.botAction(st, a); if (act) L.commit(a, act, true);
    }, 60);
  }, on);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
// run engine+bots inside the page until pred holds, then show the result (the board resyncs)
async function ffwd(p, predSrc, max) {
  return p.evaluate(([src, max]) => {
    const L = window.__bl, pred = new Function('st', 'BL', 'return (' + src + ')');
    let st = L.S.game, n = 0;
    while (st.phase === 'play' && n++ < (max || 4000) && !pred(st, L.BL)) { const a = L.BL.actor(st); st = L.BL.apply(st, a, L.Bots.botAction(st, a)); }
    L.S.game = st; L.R.setState(null); L.onState(); return pred(st, L.BL);
  }, [predSrc, max]);
}
// edit the local game directly (for staging a moment), then show it
async function stage(p, fnSrc) { return p.evaluate(src => { const L = window.__bl; const f = new Function('st', 'BL', src); if (L.S.game.turn.step === 'level') { L.S.game.pendingLevel = []; L.S.game.turn.step = 'act'; } if (window.__stageKeepCities) L.S.game.cities = L.S.game.cities.map(c => Math.max(c, 1)); f(L.S.game, L.BL); L.R.setState(null); L.onState(); return true; }, fnSrc); }
const idle = p => waitFor(p, () => { const L = window.__bl; return !!L.S.game && !L.R.busy(); }, null, 240000);
const myTurn = p => waitFor(p, () => { const L = window.__bl, st = L.S.game; if (!st || L.R.busy()) return false; const a = L.BL.actor(st); return a >= 0 && !st.players[a].bot; }, null, 400000);
// a point on screen for something on the board (relative to the page)
async function screenOf(p, kind, id) { return p.evaluate(([k, i]) => { const R = window.__bl.R, r = document.getElementById('stage').getBoundingClientRect(); const q = R._debug.screenOf(k, i); return q && [q[0] + r.left, q[1] + r.top]; }, [kind, id]); }
async function spacePt(p, s, ring) { return p.evaluate(([s, ring]) => { const R = window.__bl.R, r = document.getElementById('stage').getBoundingClientRect(); const q = R._debug.spacePt(s, ring); return q && [q[0] + r.left, q[1] + r.top]; }, [s, ring]); }
async function tapAt(p, xy, phone) { if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]); }
module.exports = { launch, watch, autopilot, sleep, waitFor, ffwd, stage, idle, myTurn, screenOf, spacePt, tapAt, URL, DESK, PHONE, LAND };
