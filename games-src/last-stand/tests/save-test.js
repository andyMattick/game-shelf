// NODE_PATH=$(npm root -g) node tests/save-test.js: pause, save and come back, for Last Stand (GAME-CONTRACT rule 8).
// A game against bots (tour done, Fast bots): play a round (this tab's seat is played with the game's own Auto and Done,
// like taps), press Done and pause at once (the bots wait), Save and quit to the start screen, reload, Continue from the
// card: the very same game comes back, the plan sealed before the pause still opens, and it carries on. No page errors.
// It serves the game folder itself on a free port (or uses LS_URL). Page timers run 8 times faster.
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
const STOP = () => { clearInterval(window.__smokeT); };
const snap = p => p.evaluate(() => { const g = window.__ls.S.game; return g && { gid: g.gid, n: g.fxn, round: g.round, step: g.step, phase: g.phase, json: JSON.stringify(g), vaults: JSON.stringify(window.__ls.S.vaults) }; });
// play until this many more rounds are in, with this many steps of this tab's
const playOn = async (p, n, mine) => { const v0 = (await snap(p)).round; await p.evaluate(AUTO); const r = await waitFor(p, ([v0, n, m]) => { const st = window.__ls.S.game; return st.phase === 'over' || window.__smoke.errs.length || (st.round - v0 >= n && window.__smoke.mine >= m); }, [v0, n, mine], 60000); await p.evaluate(STOP); const errs = await p.evaluate(() => window.__smoke.errs); if (errs.length) console.log('  ' + errs.join(' | ')); return r && !errs.length; };

// whatever happens, it ends
setTimeout(() => { console.log('FAIL the test took more than 4 minutes'); process.exit(1); }, 240000).unref();
(async () => {
  let srv = null, url = process.env.LS_URL;
  if (!url) { srv = await serve(); url = `http://127.0.0.1:${srv.address().port}/index.html`; }
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(`PAGEERR ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load|net::|404/i.test(m.text())) errs.push(`CONSOLE ${m.text()}`); });
    await p.addInitScript(() => { const real = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => real(f, (ms || 0) / 8, ...a); });
    await p.goto(url); await p.evaluate(() => { localStorage.clear(); { localStorage.setItem("ls:tour", "\"done\""); localStorage.setItem("ls:fast", "true"); localStorage.setItem("arcade:profile", "{\"name\":\"Rosa\"}"); } }); await p.reload();
    await p.waitForSelector('#startBots', { state: 'visible' }); await p.click('#startBots');
    ok(await waitFor(p, () => !!(window.__ls && window.__ls.S.game), null, 60000), 'vs bots: a game starts');
    ok(await playOn(p, 1, 2), 'vs bots: a round played');
    // pause: the sheet shows and the bots wait
    ok(await waitFor(p, () => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); const S = window.__ls.S, w = S.game.wait; return !S.playing && !S.acting && !w.opening && w.who.includes(0) && w.seal[0] == null; }, null, 20000), 'vs bots: your turn');
    const left = await p.evaluate(async () => { const L = window.__ls; L.auto(0); await L.seal(0); document.getElementById('menuBtn').click(); document.getElementById('mPause').click(); return L.E.actors(L.S.game); });
    ok(await waitFor(p, () => { const e = document.getElementById('gsPause'); return !!e && e.offsetWidth > 0; }, null, 10000), 'vs bots: the pause sheet shows');
    const a = await snap(p); await sleep(3000); const a2 = await snap(p);
    ok(left.length >= 1 && a.json === a2.json && a.vaults === a2.vaults, `vs bots: nothing moves while paused, with ${left.length} bots still to act (round ${a.round}, ${a.step}, event ${a.n} → ${a2.n})`);
    // save and quit, reload, continue
    await clickVis(p, '#gsQuit');
    ok(await waitFor(p, () => { const t = document.getElementById('title'); return !!t && t.offsetWidth > 0; }, null, 10000), 'vs bots: Save and quit goes to the start screen');
    await p.reload();
    ok(await waitFor(p, () => [...document.querySelectorAll('#gsContinue .gs-row')].some(e => e.offsetWidth > 0), null, 15000), 'vs bots: the Continue card shows after a reload');
    // (the bots move on at once, so the game is read in the same moment as the click)
    const c = await p.evaluate(() => { [...document.querySelectorAll('#gsContinue .btn.go')].find(e => e.offsetWidth > 0).click(); const g = window.__ls.S.game; return g && { gid: g.gid, n: g.fxn, round: g.round, json: JSON.stringify(g), vaults: JSON.stringify(window.__ls.S.vaults) }; });
    ok(await waitFor(p, () => !!(window.__ls && window.__ls.S.game), null, 30000), 'vs bots: Continue opens the game');
    ok(c && c.gid === a2.gid && c.n === a2.n && c.json === a2.json && c.vaults === a2.vaults, `vs bots: the very same game comes back (game ${c && c.gid}, round ${c && c.round}, event ${c && c.n}${c && c.json !== a2.json ? ', the state differs' : ''}${c && c.vaults !== a2.vaults ? ', the sealed plans differ' : ''})`);
    ok(await playOn(p, 1, 1), 'vs bots: it carries on after Continue');
    ok(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''}`);
  } catch (e) { ok(false, 'save test threw: ' + e.message); }
  finally { await b.close(); if (srv) srv.close(); }
  console.log(fails ? `\n${fails} failed` : '\nsave test passed');
  process.exit(fails ? 1 : 0);
})();
