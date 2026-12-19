// The first-player findings of Dec 18, after the fixes: one phone screenshot per finding (390x664 portrait or 844x390
// landscape, touch), named by finding number, for the lead's review.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/learn-shots.js [outdir]
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, OUT = (process.argv[2] || '/home/claude/shots/jesse-learn') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  const open = async (W, H) => { const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const shot = async (p, name) => { await sleep(700); await p.screenshot({ path: OUT + name + '.png' }); console.log(name); };
  const idle = p => p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 200 });
  const start = async (p, o) => { await p.goto(URL); await p.evaluate(o => { localStorage.clear(); if (o.noTour) localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, gj: true, gl: true })); localStorage.setItem('jj:tricks', JSON.stringify({ gid: 'x', list: [] })); window.JJ_TEST_SPEED = 0.3; }, o); await p.reload(); await sleep(500);
    if (o.side === 'l') await p.tap('#sidePick [data-s=l]'); if (o.gang) await p.tap('#modePick [data-g=gang]'); await p.tap('#startBots'); await idle(p); await sleep(1200); };
  const quiet = p => p.evaluate(() => { __jj.endTour(); document.querySelectorAll('#overlayRoot .overlay, .trickNote').forEach(o => o.remove()); __jj.refresh(); });
  const tourTo = async (p, id) => { for (let i = 0; i < 12; i++) { const s = await p.evaluate(() => document.querySelector('#coach').dataset.step); if (s === id) return; await p.tap('#coach [data-next]'); await sleep(350); } };

  // ---- Classic, Jesse, portrait ----
  let p = await open(390, 664); await start(p, { side: 'j' });
  await shot(p, 'F02-tour-card-fits-1'); await tourTo(p, 'banks'); await shot(p, 'F02-tour-card-fits-banks'); await tourTo(p, 'try'); await shot(p, 'F02-tour-card-try-at-top');
  await quiet(p); await shot(p, 'F09-portrait-map-bigger');
  await p.evaluate(() => { const b = document.querySelector('#jStatus'); if (b) b.scrollIntoView(); }); await shot(p, 'F19-labelled-chips');
  // a double ride: horse first, then the second step lists only walks
  await p.tap('#freshBtn'); await sleep(400); await shot(p, 'F18-double-ride-advice');
  await p.evaluate(() => { const o = __jj.S.plan, J = __jj.JJ, L = J.jesseLegs(J.jview(__jj.full())).find(x => x.tk === 'h'); o.legs.push({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: false }); __jj.refresh(); document.querySelector('#rideList') && document.querySelector('#rideList').scrollIntoView(); });
  await shot(p, 'F01-double-ride-second-step-only-walks');
  await p.evaluate(() => { __jj.S.plan = null; __jj.refresh(); });
  await p.tap('#backBtn'); await sleep(400); await shot(p, 'F18-back-trail-advice-and-key'); await p.tap('#backBtn'); await sleep(300);
  // the ride confirm
  await p.tap('#rideList button'); await sleep(500); await shot(p, 'F10-ride-confirm');
  await p.evaluate(() => { __jj.S.choice = null; __jj.refresh(); });
  // on foot, away from stables: the chip names the nearest
  await p.evaluate(() => { const g = __jj.S.game, J = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos); const s = J.MAP.stops.find(x => !x.stables && !occ.includes(x.id) && !J.ADJ.h[x.id].some(y => occ.includes(y))); g.secret.pos = s.id; g.secret.mount = false; __jj.S.plan = null; __jj.S.dt = null; __jj.refresh(); __jj.R.focusTurn(s.id); document.querySelector('#jStatus').scrollIntoView(); });
  await shot(p, 'F05-on-foot-nearest-stables');
  // at stables, on foot: Steal a horse, and the chip shows it at once
  await p.evaluate(() => { const g = __jj.S.game, J = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos); const s = J.STABLES.find(x => !occ.includes(x) && !J.ADJ.h[x].some(y => occ.includes(y))); g.secret.pos = s; __jj.S.plan = null; __jj.refresh(); __jj.R.focusTurn(s); });
  await sleep(600); await p.evaluate(() => document.querySelector('#hint').scrollIntoView()); await shot(p, 'F05-at-stables-now-line');
  await p.tap('#stealBtn'); await sleep(500); await p.evaluate(() => document.querySelector('#jStatus').scrollIntoView()); await shot(p, 'F05-stolen-horse-shows');
  // a robbery: the die card (no officers waiting, a die that misses)
  await p.evaluate(() => { const g = __jj.S.game, J = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos);
    const bank = J.BANKS.find(x => !g.banks[x] && !occ.includes(x) && J.ADJ.h[x].some(y => !occ.includes(y) && !J.ADJ.h[y].some(z => occ.includes(z)))); const from = J.ADJ.h[bank].find(y => !occ.includes(y));
    g.secret.pos = from; g.secret.mount = true; g.lsec.at = {}; g.cops.n = 0; for (let i = 0; i < 300; i++) { g.lsec.salt = 's' + i; if (J.copRoll(g.lsec, g.slot, bank) < 6) break; } window.__bank = bank; __jj.S.plan = null; __jj.refresh(); });
  await p.evaluate(() => __jj.onTap({ stop: window.__bank })); await sleep(500); await shot(p, 'F06-rob-choice-warns');
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('#panel button')].find(x => /rob the bank/.test(x.textContent)); b2.click(); const c = document.querySelector('#choiceBox button'); });
  await p.waitForSelector('.overlay .jobSheet', { timeout: 20000 }).catch(() => {}); await shot(p, 'F06-robbery-card-with-die');
  await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await p.waitForFunction(() => __jj.canAct() || __jj.S.game.phase !== 'play', null, { timeout: 60000 }).catch(() => {}); await sleep(800);
  await p.waitForSelector('.overlay .wantedSheet', { timeout: 8000 }).catch(() => {}); await shot(p, 'F07-recognized-card');
  await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
  // How to play
  await p.tap('#menuBtn'); await sleep(300); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot button')].find(x => /How to play/.test(x.textContent)); if (b2) b2.click(); }); await sleep(500); await shot(p, 'F04-F21-how-to-play');
  await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
  // caught, in a real game: Jesse keeps riding where a lawman can reach him until one does
  await p.context().close(); p = await open(390, 664); await start(p, { side: 'j', noTour: true }); await quiet(p);
  for (let k = 0; k < 400; k++) { const st0 = await p.evaluate(() => { const g = __jj.S.game; if (g.phase !== 'play') return 'over'; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); if (!__jj.canAct() || g.turn !== 0) return 'wait'; const o = __jj.Help.rideOptions(__jj.hv(), 0).filter(x => x.tk !== 'b').sort((a, b) => b.danger - a.danger)[0]; __jj.commit(0, { t: 'ride', legs: [{ to: o.to, tk: o.tk, mode: o.mode, via: o.via }] }); return 'rode'; }); if (st0 === 'over') break; await sleep(st0 === 'wait' ? 400 : 150); }
  await p.waitForSelector('#overSheet', { timeout: 30000 }).catch(() => {}); await shot(p, 'F08-caught-says-why');
  await p.context().close();

  // ---- Classic, the posse, portrait ----
  p = await open(390, 664); await start(p, { side: 'l' });
  await tourTo(p, 'cloud'); await shot(p, 'F03-posse-tour-map-marks'); await tourTo(p, 'riders'); await shot(p, 'F11-posse-tour-officers');
  await quiet(p); await shot(p, 'F12-posse-round-1');
  await p.evaluate(() => document.querySelector('#copBtn') && document.querySelector('#copBtn').scrollIntoView()); await shot(p, 'F11-hide-officer-button');
  await p.tap('#copBtn').catch(() => {}); await sleep(500); await shot(p, 'F11-hide-officer-sheet');
  await p.context().close();

  // ---- Gang v Gang, one gang, landscape ----
  p = await open(844, 390); await start(p, { gang: true });
  await tourTo(p, 'band'); await shot(p, 'F14-gang-tour-horses-free'); await quiet(p);
  await p.evaluate(() => { const b2 = document.querySelector('#rideList button'); if (b2) b2.click(); }); await sleep(500); await shot(p, 'F14-gang-ride-buttons-horses-free');
  await p.evaluate(() => { __jj.S.choice = null; __jj.refresh(); });
  await shot(p, 'F15-gang-advice'); console.log('caption while riding:', await p.evaluate(() => document.querySelector('#capText').textContent));
  // the Recognized card in landscape: its button shows
  await p.tap('#menuBtn'); await sleep(300); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot button')].find(x => /How to play/.test(x.textContent)); if (b2) b2.click(); }); await sleep(500); await shot(p, 'F17-landscape-tall-card-button-shows');
  await p.context().close();
  console.log('page errors:', errs.length ? errs.slice(0, 4).join(' / ') : 'none');
  await b.close();
})();
