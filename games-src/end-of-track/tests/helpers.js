// shared bits for the browser tests: launch Chrome (software WebGL), collect page errors, an autopilot that plays
// this tab's seat with the game's own bot brain (through the UI's commit, so moves take the same path as taps).
const { chromium } = require('playwright');
const URL = process.env.ET_URL || 'http://localhost:8800/end-of-track/index.html';
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--etmark=1'];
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
      const L = window.__et, S = L.S, st = S.game; if (!st || st.phase !== 'play' || S.acting) return;
      if (S.paused || (S.doc && S.doc.paused)) return; if (L.R.busy()) return;
      const a = L.ET.actor(st); if (a < 0) return; const pl = st.players[a];
      const mine = S.mode === 'local' ? !pl.bot : pl.cid === L.ME; if (!mine) return;
      document.querySelectorAll('#overlayRoot .overlay').forEach(o => { if (o.querySelector('#copts') || o.querySelector('#lots')) o.remove(); });
      const act = L.Bots.botAction(st, a); if (act) L.commit(a, act, true);
    }, 80);
  }, on);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(150); } }
// run engine+bots inside the page until pred holds, then show the result (the board resyncs)
async function ffwd(p, predSrc, max) {
  return p.evaluate(([src, max]) => {
    const L = window.__et, pred = new Function('st', 'ET', 'return (' + src + ')');
    let st = L.S.game, n = 0;
    while (st.phase === 'play' && n++ < (max || 6000) && !pred(st, L.ET)) { const a = L.ET.actor(st); st = L.ET.apply(st, a, L.Bots.botAction(st, a)); }
    L.S.game = st; L.R.setState(null); L.onState(); return pred(st, L.ET);
  }, [predSrc, max]);
}
const idle = (p, ms) => waitFor(p, () => { const L = window.__et; return !!L.S.game && !L.R.busy(); }, null, ms || 240000);
const myTurn = (p, ms) => waitFor(p, () => { const L = window.__et, st = L.S.game; if (!st || L.R.busy()) return false; if (st.phase !== 'play') return true; const a = L.ET.actor(st); return a >= 0 && !st.players[a].bot; }, null, ms || 400000);
async function start(p, n, line, len, extra) {
  extra = Object.assign({ 'et:tour': 'done' }, extra || {});
  await p.goto(URL); await p.evaluate(([n, line, len, extra]) => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Rosa' })); localStorage.setItem('et:count', String(n)); localStorage.setItem('et:line', JSON.stringify(line)); localStorage.setItem('et:len', JSON.stringify(len || 'standard')); for (const k in (extra || {})) localStorage.setItem(k, JSON.stringify(extra[k])); }, [n, line, len, extra]); await p.reload();
  await sleep(400); await p.click('#startBots');
}
async function tapAt(p, xy, phone) { if (phone) await p.touchscreen.tap(xy[0], xy[1]); else await p.mouse.click(xy[0], xy[1]); }
async function hexPt(p, h) { return p.evaluate(h => { const R = window.__et.R, r = document.getElementById('stage').getBoundingClientRect(); const q = R._debug.hexXY(h); return q && [q[0] + r.left, q[1] + r.top]; }, h); }
module.exports = { launch, watch, autopilot, sleep, waitFor, ffwd, idle, myTurn, start, tapAt, hexPt, URL, DESK, PHONE, LAND };
