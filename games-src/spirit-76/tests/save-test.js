// NODE_PATH=$(npm root -g) node tests/save-test.js: pause, save and come back, for Spirit of '76 (GAME-CONTRACT rule 8).
// A game against bots (tour done, Fast bots): play a few moves (this tab's seat is played by the game's own bot through
// the UI's commit, like taps), pause (the bots wait), Save and quit to the start screen, reload, Continue from the
// card: the very same game comes back, and it carries on. No page errors. It serves the game folder itself on a free
// port (or uses SV_URL).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(200); } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const visible = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].some(e => e.offsetWidth > 0 && !e.closest('.hidden')), sel);
const clickVis = (p, sel) => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetWidth > 0) || document.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, sel);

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
const STOP = () => { clearInterval(window.__smokeT); };
const snap = p => p.evaluate(() => { const g = window.__sv.S.game; return g && { gid: g.gid, v: g.v, phase: g.phase, json: JSON.stringify(g) }; });
// play until this many more actions are in, this tab's included
const playOn = async (p, n, mine) => { const v0 = (await snap(p)).v; await p.evaluate(AUTO); const r = await waitFor(p, ([v0, n, m]) => { const st = window.__sv.S.game; return st.phase === 'over' || (st.v - v0 >= n && window.__smoke.mine >= m); }, [v0, n, mine], 420000); await p.evaluate(STOP); return r; };

(async () => {
  let srv = null, url = process.env.SV_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::|404/i.test(m.text())) errs.push(`CONSOLE ${m.text()}`); });
    await p.addInitScript(() => {  });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); { localStorage.setItem("sv:tour", "\"done\""); localStorage.setItem("sv:fastBots", "true"); localStorage.setItem("sv:side", "0"); localStorage.setItem("sv:war", "\"single\""); localStorage.setItem("sv:battle", "3"); localStorage.setItem("arcade:profile", "{\"name\":\"Martha\"}"); } }); await p.reload();
    await p.waitForSelector('#startBtn', { state: 'visible' }); await p.click('#startBtn');
    ok(await waitFor(p, () => !!(window.__sv && window.__sv.S.game), null, 60000), 'vs bots: a game starts');
    ok(await playOn(p, 4, 1), 'vs bots: a few moves played');
    await sleep(600);
    // pause: the sheet shows and the bots wait
    await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await clickVis(p, '#pauseBtn');
    ok(await waitFor(p, () => { const e = document.getElementById('gsPause'); return !!e && e.offsetWidth > 0; }, null, 10000), 'vs bots: the pause sheet shows');
    const a = await snap(p); await sleep(3000); const a2 = await snap(p);
    ok(a.v === a2.v, `vs bots: nothing moves while paused (action ${a.v} → ${a2.v})`);
    // save and quit, reload, continue
    await clickVis(p, '#gsQuit');
    ok(await waitFor(p, () => { const t = document.getElementById('title'); return !!t && t.offsetWidth > 0; }, null, 10000), 'vs bots: Save and quit goes to the start screen');
    await p.reload();
    ok(await waitFor(p, () => [...document.querySelectorAll('#gsContinue .gs-row')].some(e => e.offsetWidth > 0), null, 15000), 'vs bots: the Continue card shows after a reload');
    await clickVis(p, '#gsContinue .btn.go');
    ok(await waitFor(p, () => !!(window.__sv && window.__sv.S.game), null, 30000), 'vs bots: Continue opens the game');
    const c = await snap(p);
    ok(c && c.gid === a2.gid && c.v === a2.v && c.json === a2.json, `vs bots: the very same game comes back (game ${c && c.gid}, action ${c && c.v}${c && c.json !== a2.json ? ', the state differs' : ''})`);
    ok(await playOn(p, 3, 1), 'vs bots: it carries on after Continue');
    ok(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`);
  } catch (e) { ok(false, 'save test threw: ' + e.message); }
  finally { await b.close(); if (srv) srv.close(); }
  console.log(fails ? `\n${fails} failed` : '\nsave test passed');
  process.exit(fails ? 1 : 0);
})();
