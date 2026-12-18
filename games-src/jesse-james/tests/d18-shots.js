// Andy's Dec 18 rules on a phone, portrait (390x664) and landscape (844x390), touch: the screenshots the lead reviews.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/d18-shots.js [outdir] [portrait|landscape]
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, OUT = (process.argv[2] || '/home/claude/shots/jesse') + '/', ONLY = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [W, H, tag] of [[390, 664, 'portrait'], [844, 390, 'landscape']]) {
    if (ONLY && ONLY !== tag) continue;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const clear = () => p.evaluate(() => { const o = { bubbles: true, pointerType: 'touch', clientX: 1, clientY: 1 }; document.body.dispatchEvent(new PointerEvent('pointerdown', o)); document.body.dispatchEvent(new PointerEvent('pointerup', o)); const t = document.querySelector('#tipBox'); if (t) t.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); });
    const shot = async (name, keep) => { if (!keep) { await clear(); await sleep(900); await clear(); } await sleep(400); await p.screenshot({ path: OUT + `${name}-${tag}.jpg`, quality: 82 }); console.log(tag, name); };
    const idle = () => p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 200 });
    const quiet = () => p.evaluate(() => { __jj.endTour(); const g0 = __jj.S.game; if (g0) localStorage.setItem('jj:tricks', JSON.stringify({ gid: g0.gid, list: ['back', 'fresh', 'river', 'bank', 'hideout', 'band', 'job', 'stash', 'ticket', 'last'] })); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); localStorage.setItem('jj:coach', 'false'); });
    const fresh = async () => { await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, g: true, gl: true })); localStorage.setItem('jj:wanted:c', 'true'); localStorage.setItem('jj:wanted:g', 'true'); window.JJ_TEST_SPEED = 0.3; }); await p.reload(); await sleep(400); };
    // ---- Jesse vs bot lawmen ----
    await fresh(); await p.click('#startBots'); await idle(); await quiet(); await p.evaluate(() => __jj.refresh());
    await shot('start-tickets', true);
    // a horse at stables: on foot, at stables with 2 bags
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos); const s = JJ.STABLES.find(x => !occ.includes(x) && !JJ.ADJ.h[x].some(y => occ.includes(y))); g.secret.pos = s; g.secret.mount = false; g.loot = 2; __jj.S.plan = null; __jj.refresh(); __jj.R.focusTurn(s); });
    await sleep(1200); await shot('horse-on-foot');
    await p.evaluate(() => { document.querySelector('#stealBtn').scrollIntoView(); }); await shot('horse-buy-steal');
    await p.tap('#stealBtn'); await sleep(600); await shot('horse-stolen-rides-lit');
    // back trails, the outlaw's own view
    await p.evaluate(() => { __jj.S.plan = null; const g = __jj.S.game; g.secret.mount = true; __jj.refresh(); __jj.R.focusTurn(g.secret.pos); }); await sleep(900);
    await p.tap('#backBtn'); await sleep(900); await shot('back-trail-robber');
    await p.tap('#backBtn'); await sleep(300);
    // double ride
    await p.tap('#freshBtn'); await sleep(500); await p.evaluate(() => { const n = document.querySelector('.note.dbl'); if (n) n.scrollIntoView(); }); await shot('double-ride-choice');
    await p.evaluate(() => { const o = __jj.S.plan; const L = __jj.JJ.jesseLegs(__jj.JJ.jview(__jj.full())).find(x => x.tk === 'h'); if (L) { o.legs.push({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: false }); __jj.refresh(); } }); await sleep(600); await shot('double-ride-second-on-foot');
    await p.evaluate(() => { __jj.S.plan = null; __jj.refresh(); });
    // best rides, show all, ring key
    await p.evaluate(() => { const b2 = document.querySelector('#showAllBtn'); if (b2) b2.click(); const r = document.querySelector('#rideList'); if (r) r.scrollIntoView(); }); await shot('best-rides-show-all');
    await p.evaluate(() => { const k = document.querySelector('#ckey'); if (k) k.scrollIntoView(); }); await shot('ring-key');
    // a robbery with hidden officers: the die
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos);
      const bank = JJ.BANKS.find(x => !g.banks[x] && !occ.includes(x) && JJ.ADJ.h[x].some(y => !occ.includes(y)));
      const from = JJ.ADJ.h[bank].find(y => !occ.includes(y)); g.secret.pos = from; g.secret.mount = true;
      g.lsec.at[bank] = 2; g.cops.n = 2; for (let i = 0; i < 300; i++) { g.lsec.salt = 's' + i; if (JJ.copRoll(g.lsec, g.slot, bank) >= JJ.caughtFrom(2)) break; }
      window.__bank = bank; __jj.S.plan = null; __jj.refresh(); __jj.R.focusTurn(from); });
    await sleep(800); await p.evaluate(() => __jj.onTap({ stop: window.__bank })); await sleep(500); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#panel button')].find(x => /rob the bank/.test(x.textContent)); if (b2) b2.scrollIntoView(); }); await shot('rob-with-die');
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('#panel button')].find(x => /rob the bank/.test(x.textContent)); b2.click(); });
    await p.waitForFunction(() => /Caught in the act|🎲/.test(document.querySelector('#capText').textContent), null, { timeout: 20000 }).catch(() => {}); await sleep(300); await shot('hidden-cops-roll');
    await p.waitForSelector('.overlay .sheet h2', { timeout: 30000 }).catch(() => {}); await sleep(800); await shot('end-sheet');
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('.overlay button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); }); await sleep(2500); await shot('end-map');
    // ---- the posse ----
    await fresh(); await p.tap('#sidePick [data-s=l]'); await p.tap('#startBots'); await idle(); await quiet(); await p.evaluate(() => __jj.refresh());
    await shot('named-spaces-map');
    await p.evaluate(() => { const b2 = document.querySelector('#copBtn'); if (b2) b2.scrollIntoView(); }); await shot('hidden-cops-posse-button');
    await p.tap('#copBtn'); await sleep(500); await shot('hidden-cops-posse-sheet');
    await p.evaluate(() => { const b2 = document.querySelector('[data-cop]'); if (b2) { window.__copAt = +b2.dataset.cop; b2.click(); } }); await sleep(1800); await p.evaluate(() => { if (window.__copAt) __jj.R.flyTo(window.__copAt, 1.6); }); await sleep(1500); await shot('hidden-cops-posse-placed');
    // a back trail on the posse's screen: Jesse (a bot) takes one; nothing is drawn, only a black square in the log
    await p.evaluate(() => { const g = __jj.S.game; g.turn = 0; const JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos), to = JJ.BACK[g.secret.pos].find(x => !occ.includes(x)); __jj.commit(0, { t: 'ride', legs: [{ to, tk: 'b', mode: 'b' }] }, true); });
    await sleep(2500); await idle().catch(() => {}); await quiet(); await sleep(500); await shot('back-trail-posse-view');
    await p.tap('#logBtn').catch(() => {}); await sleep(700); await shot('reports-log', true);
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot button, #sideLog button')].find(x => /Game log/.test(x.textContent)); if (b2) b2.click(); }); await sleep(600); await shot('reports-game-log', true);
    // ---- rival gangs (Gang v Gang) vs bots: your gang's screen ----
    await fresh(); await p.tap('#modePick [data-g=gang]').catch(() => {}); await sleep(200); await p.tap('#rivalPick [data-r=rivals]').catch(() => {}); await sleep(200); await p.tap('#startBots');
    await p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 300 }).catch(() => {}); await quiet(); await p.evaluate(() => __jj.refresh());
    await shot('gang-v-gang-view');
    // your band at stables with gold: steal or buy horses, share gold (the rider strip shows the rival gang as secret)
    await p.evaluate(() => { const g = __jj.S.game, sec = __jj.full().secret, real = g.secret, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos); const r0 = __jj.gsel() ? __jj.gsel().who[0] : 0; const s = JJ.STABLES.find(x => !occ.includes(x)); for (const r of [0, 1, 2]) { real.pos[r] = s; real.mt[r] = false; } real.carry[0] = 3; __jj.S.gsel = null; __jj.S.gplan = null; __jj.refresh(); __jj.R.focusTurn(s); });
    await sleep(900); await p.evaluate(() => { const gb = document.querySelector('#horseBox'); if (gb) gb.scrollIntoView(); }); await shot('horse-gang-steal-buy');
    await p.evaluate(() => { const gb = document.querySelector('#giveBox'); if (gb) gb.scrollIntoView(); }); await shot('gold-share');
    await ctx.close();
  }
  console.log('page errors', errs); await b.close();
})();
