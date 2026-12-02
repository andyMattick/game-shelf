// Screenshots for the graphics review: NODE_PATH=$(npm root -g) node tests/shots.js <before|after>
// (These play as a returning player: the guided first-race tour is marked done. tests/ux.js covers the tour.)
// Desktop 1280x800 and iPhone 390x844: title, start of play, mid-game, a key moment, game over.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/rust-runners/index.html';
const tag = process.argv[2] || 'after';
const OUT = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
require('fs').mkdirSync(OUT, { recursive: true });

async function run(browser, kind) {
  const phone = kind === 'phone';
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async name => { await p.screenshot({ path: path.join(OUT, `${tag}-${kind}-${name}.jpg`), type: 'jpeg', quality: 82 }); };
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await p.reload();
  await sleep(800); await shot('title');
  await p.evaluate(() => { window.__rr.startLocal([{ name: 'You', pet: 'dog' }, { name: 'Mittens (bot)', pet: 'cat', bot: true }, { name: 'Clover (bot)', pet: 'bunny', bot: true }, { name: 'Ember (bot)', pet: 'fox', bot: true }], true); });
  await sleep(2500); await shot('start');
  // pick a move so the marks and the GO pick show
  await p.evaluate(() => { const r = window.__rr, st = r.S.game, a = r.RR.botOrders(st, r.S.viewer); if (a && a.car != null) { r.S.sel = a.car; r.S.die = a.die; r.refresh(); } });
  await sleep(700); await shot('marks');
  // jump the race forward without waiting for every animation (bots pick for everyone, the human too)
  const jump = (until) => p.evaluate((until) => { const r = window.__rr, RR = r.RR; let st = r.S.game, n = 0;
    const done = { mid: s => s.round >= 5, over: s => s.phase === 'over' }[until];
    while (st.phase === 'plan' && !done(st) && n++ < 5000) { const w = RR.waitingFor(st); st = RR.apply(st, w[0], RR.botOrders(st, w[0])); }
    r.S.game = st; r.R.forget(); r.onState(); return st.round; }, until);
  await jump('mid'); await sleep(2500); await shot('mid');
  // a key moment: find the next turn with a ram, a shot or a drone strike, then play it on screen
  for (let tries = 0; tries < 40; tries++) {
    const hit = await p.evaluate(() => { const r = window.__rr, RR = r.RR; let st = r.S.game; if (st.phase !== 'plan') return 'over'; const turn = st.turn; let n = 0; while (st.turn === turn && st.phase === 'plan' && n++ < 10) { const w = RR.waitingFor(st); st = RR.apply(st, w[0], RR.botOrders(st, w[0])); } return (st.fxq || []).some(f => f.turn === turn && (f.kind === 'ram' || f.kind === 'shoot' || f.kind === 'drone')); });
    if (hit === 'over') break;
    if (hit) {
      await p.evaluate(() => { const r = window.__rr, st = r.S.game, v = r.S.viewer; r.commit(v, r.RR.botOrders(st, v)); });
      for (let i = 0; i < 200; i++) { await sleep(60); const k = await p.evaluate(() => window.__rr.R.debugKind && window.__rr.R.debugKind()); if (k === 'ram' || k === 'shoot' || k === 'drone') { await sleep(k === 'drone' ? 800 : k === 'ram' ? 300 : 200); break; } }
      await shot('moment'); break;
    }
    await p.evaluate(() => { const r = window.__rr, RR = r.RR; let st = r.S.game; const turn = st.turn; let n = 0; while (st.turn === turn && st.phase === 'plan' && n++ < 10) { const w = RR.waitingFor(st); st = RR.apply(st, w[0], RR.botOrders(st, w[0])); } r.S.game = st; r.R.forget(); r.onState(); });
  }
  await p.waitForFunction(() => !window.__rr.R.busy(), null, { timeout: 60000 }).catch(() => {});
  await jump('over');
  await p.waitForSelector('.overlay .sheet', { timeout: 30000 }).catch(() => {});
  await sleep(1200); await shot('over');
  await p.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
  await sleep(600); await shot('final-board');
  if (errs.length) console.log(kind, 'page errors:', errs.slice(0, 3));
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const k of (process.argv[3] ? [process.argv[3]] : ['desktop', 'phone'])) await run(browser, k);
  await browser.close();
  console.log('done');
})();
