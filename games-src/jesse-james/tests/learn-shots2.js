// The rest of the first-player findings after the fixes (Dec 19): F13 (one gang: what the caption says while others
// ride), F16 (the gang's robbery card explains the crew, the split and Tracked), F17 (that card's button in landscape),
// F20 (the end screen's bot personality), on a phone with touch.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/learn-shots2.js [outdir]
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, OUT = (process.argv[2] || '/home/claude/shots/jesse-learn') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (W, H) => { const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const shot = async (p, name) => { await sleep(700); await p.screenshot({ path: OUT + name + '.png' }); console.log(name); };
  const start = async (p, o) => { await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, gj: true, gl: true })); localStorage.setItem('jj:tricks', JSON.stringify({ gid: 'x', list: [] })); window.JJ_TEST_SPEED = 0.3; }); await p.reload(); await sleep(500);
    if (o.side === 'l') await p.tap('#sidePick [data-s=l]'); if (o.gang) await p.tap('#modePick [data-g=gang]'); await p.tap('#startBots');
    await p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 200 }); await sleep(800); };
  const clear = p => p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay, .trickNote').forEach(o => o.remove()); });

  // ---- Gang v Gang, one gang, landscape: a robbery by the whole band ----
  let p = await open(844, 390); await start(p, { gang: true }); await clear(p);
  const robbed = await p.evaluate(async () => { const F = __jj.full(); for (const j of F.jobs) { if (j.robbed) continue; __jj.onTap({ stop: j.stop }); await new Promise(r => setTimeout(r, 250)); const r = document.querySelector('#choiceBox [data-rob]'); if (r) { r.click(); return __jj.JJ.MAP.stops[j.stop].name; } __jj.S.choice = null; __jj.refresh(); } return null; });
  console.log('robbed:', robbed);
  if (robbed) { await p.waitForSelector('.overlay .jobSheet', { timeout: 60000 }).catch(() => {}); await shot(p, 'F16-F17-gang-robbery-card-landscape');
    await p.evaluate(() => { const s = document.querySelector('.overlay .sheet'); if (s) s.scrollTop = s.scrollHeight; }); await shot(p, 'F16-gang-robbery-card-crew-and-tracked'); }
  await clear(p);
  // while the others ride: the caption names no partner
  for (let i = 0; i < 40; i++) { const t = await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.querySelector('[data-close]') && o.querySelector('[data-close]').click()); return !__jj.canAct() && __jj.S.game.phase === 'play' ? document.querySelector('#capText').textContent : null; }); if (t) { console.log('caption while others ride:', t); await shot(p, 'F13-gang-solo-caption-no-partner'); break; }
    await p.evaluate(() => { const o = __jj.S.gplan; const r = document.querySelector('#rideList button[data-to]'); if (r) r.click(); setTimeout(() => { const c = document.querySelector('#choiceBox button:not(#choiceCancel):not([data-rob])'); if (c) c.click(); }, 300); }); await sleep(900); }
  await p.context().close();

  // ---- Classic, the posse, portrait: played to the end by the posse's own bot moves ----
  p = await open(390, 664); await start(p, { side: 'l' }); await clear(p);
  await p.evaluate(() => { window.JJ_TEST_SPEED = 0.02; });
  for (let k = 0; k < 3000; k++) { const s = await p.evaluate(() => { const g = __jj.S.game; if (g.phase !== 'play') return 'over'; document.querySelectorAll('#overlayRoot .overlay, .trickNote').forEach(o => o.remove()); if (!__jj.canAct() || __jj.R.busy() || g.turn === 0) return 'wait'; const a = __jj.JJ.botAction(__jj.JJ.strip ? __jj.JJ.strip(g) : g, g.turn); __jj.commit(g.turn, a); return 'rode'; }); if (s === 'over') break; await sleep(s === 'wait' ? 150 : 100); }
  await p.waitForSelector('#overSheet', { timeout: 60000 }).catch(() => {}); await shot(p, 'F20-posse-end-screen');
  await p.evaluate(() => { const s = document.querySelector('#overSheet'); if (s) s.scrollTop = s.scrollHeight; }); await shot(p, 'F20-posse-end-screen-personalities');
  console.log('end text:', await p.evaluate(() => { const o = document.querySelector('#overSheet'); return o ? o.innerText.replace(/\s+/g, ' ').slice(0, 900) : 'none'; }));
  console.log('page errors:', errs.length ? errs.slice(0, 4).join(' / ') : 'none');
  await b.close();
})();
