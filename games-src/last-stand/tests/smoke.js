// NODE_PATH=$(npm root -g) node tests/smoke.js [desktop|phone|both]: the smoke test for Last Stand.
// On desktop (1280x800) and phone (390x844): load the game, start a game against bots with the guided tour marked
// done and Fast bots on, play two rounds (this tab's seat is played with the game's own Auto and Done, like taps; the
// bots take their own steps at Fast speed), open the ☰ menu, then How to play, and check there are no page errors.
// It serves the game folder itself on a free port (or uses LS_URL). Page timers run 8 times faster.
// A picture of the menu only when asked: LS_SHOTS=1 (tests/shots/).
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
const ROUNDS = 2, MINE = 4; // rounds to play through, and this tab's own steps in them (place and orders)

// the autoplayer, in the page: dismisses a briefing or a sheet that waits for a tap, and plays this tab's seat
const AUTO = `(() => {
  // this tab's seat has a step to do (place or orders), and nothing is left to watch
  const myGo = I => { const S = I.S, st = S.game, w = st.wait; return st.phase === 'play' && !S.acting && !S.playing && !S.paused && !!w && (w.kind === 'place' || w.kind === 'plan') && !w.opening && w.who.includes(S.viewer) && w.seal[S.viewer] == null; };
  // More > Auto fills the step in like the bot, then Done seals it; a plan the rules refuse is an error
  const act = async I => { const me = I.S.viewer, r = I.S.game.round, k = I.S.game.wait.kind; I.auto(me); await I.seal(me); const st = I.S.game, w = st.wait; if (st.round === r && w.kind === k && !w.opening && w.seal[me] == null) throw new Error('the ' + k + ' step of round ' + r + ' was refused: ' + document.getElementById('ticker').textContent); };
  window.__smoke = { mine: 0, errs: [], busy: false };
  clearInterval(window.__smokeT);
  window.__smokeT = setInterval(() => {
    const I = window.__ls, sm = window.__smoke; if (!I || !I.S || !I.S.game || sm.busy || I.S.game.phase === 'over') return;
    const wait = [...document.querySelectorAll('#overlayRoot .overlay [data-close]')].find(b => b.offsetWidth > 0);
    if (wait) { wait.click(); return; }
    if (!myGo(I)) return;
    sm.busy = true;
    act(I).then(() => { sm.mine++; }, e => { sm.errs.push(String(e && e.message || e)); }).then(() => { setTimeout(() => { sm.busy = false; }, 250); });
  }, 200);
})()`;

async function run(kind, url) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext(SIZES[kind]), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`${kind} PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::|404/i.test(m.text())) errs.push(`${kind} CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { const real = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 8, ...a); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); { localStorage.setItem("ls:tour", "\"done\""); localStorage.setItem("ls:fast", "true"); localStorage.setItem("arcade:profile", "{\"name\":\"Rosa\"}"); } }); await p.reload();
    ok(await waitFor(p, () => { const b = document.querySelector('#startBots'); return !!b && b.offsetWidth > 0; }, null, 30000), `${kind}: the start screen shows "vs bots"`);
    await p.click('#startBots');
    ok(await waitFor(p, () => !!(window.__ls && window.__ls.S.game), null, 60000), `${kind}: a game against bots starts`);
    const v0 = await p.evaluate(() => window.__ls.S.game.round);
    ok(await p.evaluate(() => { const c = document.getElementById('coach'); return !c || c.classList.contains('hidden'); }), `${kind}: the tour stays closed (marked done)`);
    await p.evaluate(AUTO);
    const played = await waitFor(p, ([v0, M, N]) => { const st = window.__ls.S.game, sm = window.__smoke; return st.phase === 'over' || sm.errs.length || (st.round - v0 >= M && sm.mine >= N); }, [v0, ROUNDS, MINE], 60000);
    const got = await p.evaluate(v0 => { const st = window.__ls.S.game; clearInterval(window.__smokeT); return { rounds: st.round - v0, mine: window.__smoke.mine, phase: st.phase, errs: window.__smoke.errs }; }, v0);
    ok(played && got.mine >= MINE, `${kind}: a few turns played (${got.rounds} rounds, ${got.mine} steps of them this tab's, phase ${got.phase})`);
    ok(!got.errs.length, `${kind}: every move this tab made went through${got.errs.length ? ': ' + got.errs.slice(0, 3).join(' | ') : ''}`);
    await sleep(800);
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    // the ☰ menu
    await p.evaluate(() => { const m = [...document.querySelectorAll('#menuBtn')].find(e => e.offsetWidth > 0) || document.getElementById('menuBtn'); m.click(); });
    ok(await waitFor(p, () => [...document.querySelectorAll('#overlayRoot .overlay')].some(o => o.querySelectorAll('button').length >= 2), null, 10000), `${kind}: the ☰ menu opens`);
    if (process.env.LS_SHOTS) await p.screenshot({ path: path.join(__dirname, 'shots', `smoke-${kind}-menu.jpg`), type: 'jpeg', quality: 70 });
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
// whatever happens, it ends
setTimeout(() => { console.log('FAIL the test took more than 4 minutes'); process.exit(1); }, 240000).unref();
(async () => {
  let srv = null, url = process.env.LS_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  try { for (const k of which === 'both' ? ['desktop', 'phone'] : [which]) await run(k, url); }
  catch (e) { ok(false, 'smoke test threw: ' + e.message); }
  finally { if (srv) srv.close(); }
  console.log(fails ? `\n${fails} failed` : '\nsmoke test passed');
  process.exit(fails ? 1 : 0);
})();
