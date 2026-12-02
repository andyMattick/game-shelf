// NODE_PATH=$(npm root -g) node tests/smoke.js [desktop|phone|both]: the smoke test for Spirit of '76.
// On desktop (1280x800) and phone (390x844): load the game, start a game against bots with the guided tour marked
// done and Fast bots on, play a few turns (this tab's seat is played by the game's own bot through the UI's commit,
// like taps; the bots take their own turns at Fast speed), open the ☰ menu, then How to play, and check there are no
// page errors. It serves the game folder itself on a free port (or uses SV_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(200); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const SIZES = { desktop: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const MOVES = 6, MINE = 2; // actions to see in all, and how many of them this tab's

// the autoplayer, in the page: dismisses a briefing or a sheet that waits for a tap, and plays this tab's seat
const AUTO = `(() => {
  const myGo = I => { const S = I.S, st = S.game; return st.phase === 'play' && !S.acting && !(I.R && I.R.busy()) && st.turn === S.viewer && !st.players[st.turn].bot ? st.turn : null; }, act = (I, side) => I.commit(side, I.SV.botAction(I.S.game, side));
  window.__smoke = { mine: 0, errs: [], busy: false };
  clearInterval(window.__smokeT);
  window.__smokeT = setInterval(() => {
    const I = window.__sv, sm = window.__smoke; if (!I || !I.S || !I.S.game || sm.busy || I.S.game.phase === 'over') return;
    const wait = [...document.querySelectorAll('#overlayRoot .overlay [data-close]')].find(b => b.offsetWidth > 0);
    if (wait) { wait.click(); return; }
    let pid = null; try { pid = myGo(I); } catch (e) { return; }
    if (pid == null || pid < 0) return;
    sm.busy = true;
    Promise.resolve().then(() => act(I, pid)).then(() => { sm.mine++; }, e => { sm.errs.push(String(e && e.message || e)); }).then(() => { setTimeout(() => { sm.busy = false; }, 250); });
  }, 200);
})()`;

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::|404/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => {  });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); { localStorage.setItem("sv:tour", "\"done\""); localStorage.setItem("sv:fastBots", "true"); localStorage.setItem("sv:side", "0"); localStorage.setItem("sv:war", "\"single\""); localStorage.setItem("sv:battle", "3"); localStorage.setItem("arcade:profile", "{\"name\":\"Martha\"}"); } }); await p.reload();
    ok(await waitFor(p, () => { const b = document.querySelector('#startBtn'); return !!b && b.offsetWidth > 0; }, null, 30000), `${kind}: the start screen shows "vs bots"`);
    await p.click('#startBtn');
    ok(await waitFor(p, () => !!(window.__sv && window.__sv.S.game), null, 60000), `${kind}: a game against bots starts`);
    const v0 = await p.evaluate(() => window.__sv.S.game.v);
    ok(await p.evaluate(() => { const c = document.getElementById('coach'); return !c || c.classList.contains('hidden'); }), `${kind}: the tour stays closed (marked done)`);
    await p.evaluate(AUTO);
    const played = await waitFor(p, ([v0, M, N]) => { const st = window.__sv.S.game, sm = window.__smoke; return st.phase === 'over' || (st.v - v0 >= M && sm.mine >= N); }, [v0, MOVES, MINE], 420000);
    const got = await p.evaluate(v0 => { const st = window.__sv.S.game; clearInterval(window.__smokeT); return { moves: st.v - v0, mine: window.__smoke.mine, phase: st.phase, errs: window.__smoke.errs }; }, v0);
    ok(played, `${kind}: a few turns played (${got.moves} actions, ${got.mine} of them this tab's, phase ${got.phase})`);
    ok(!got.errs.length, `${kind}: every move this tab made went through${got.errs.length ? ': ' + got.errs.slice(0, 3).join(' | ') : ''}`);
    await sleep(800);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    // the ☰ menu
    await p.evaluate(() => { const m = [...document.querySelectorAll('#menuBtn')].find(e => e.offsetWidth > 0) || document.getElementById('menuBtn'); m.click(); });
    ok(await waitFor(p, () => [...document.querySelectorAll('#overlayRoot .overlay')].some(o => o.querySelectorAll('button').length >= 2), null, 10000), `${kind}: the ☰ menu opens`);
    await p.screenshot({ path: `/tmp/smoke-${path.basename(ROOT)}-${kind}-menu.jpg`, type: 'jpeg', quality: 70 });
    // How to play: from the menu if it has it, otherwise the How to play button on the game screen
    const how = await p.evaluate(() => {
      const r = document.getElementById('mRules'); if (r && r.offsetWidth > 0) { r.click(); return 'menu'; }
      document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove());
      const b = [...document.querySelectorAll('[data-open="rules"], [aria-label="How to play"], [title="How to play"]')].find(e => e.offsetWidth > 0); if (b) { b.click(); return 'button'; }
      return null;
    });
    ok(!!how && await waitFor(p, () => [...document.querySelectorAll('#overlayRoot .overlay')].some(o => /How to play/.test((o.querySelector('h2') || {}).textContent || '')), null, 10000), `${kind}: How to play opens (from the ${how || 'nowhere'})`);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await sleep(500);
    ok(!errs.length, `${kind}: no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`);
  } finally { await b.close(); }
}
(async () => {
  let srv = null, url = process.env.SV_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); }
  catch (e) { ok(false, 'smoke test threw: ' + e.message); }
  finally { if (srv) srv.close(); }
  console.log(fails ? `\n${fails} failed` : '\nsmoke test passed');
  process.exit(fails ? 1 : 0);
})();
