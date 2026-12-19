// Screenshots for the visual rounds (brief 12): phone portrait 390x664 and landscape 844x390 with touch, and desktop
// 1440x900. Plays the game the way a stranger would (title, intro, tour, a tap on a layer, the Worms and ANGEL tabs),
// then jumps a seeded session forward to the schism, the Overbuild and an encounter.
//   python3 -m http.server 8811 (in games-src), then NODE_PATH=/opt/npm-tools/node_modules node tests/shots.js [outdir]
const { chromium } = require('playwright');
const OUT = (process.argv[2] || '/home/claude/shots/cryo') + '/';
const URL = (process.env.CN_URL || 'http://localhost:8811') + '/cryonation/stack.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [W, H, tag, touch] of [[390, 664, 'phone', true], [844, 390, 'land', true], [1440, 900, 'desk', false]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(tag + ' console: ' + m.text()); });
    await p.goto(URL + '?seed=4242'); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(700);
    await p.screenshot({ path: OUT + `01-title-${tag}.png` });
    await p.click('#tNew'); await sleep(400);
    await p.screenshot({ path: OUT + `02-intro-${tag}.png` });
    for (let i = 0; i < 5; i++) { await p.click('#iNext'); await sleep(250); }
    await sleep(500);
    await p.screenshot({ path: OUT + `03-tour-${tag}.png` });
    for (let i = 0; i < 5; i++) { const nx = await p.$('#cNext'); if (!nx) break; await nx.click(); await sleep(250); }
    await p.click('#spPause'); await sleep(200);
    await p.click('#card-warrens'); await sleep(300);
    await p.screenshot({ path: OUT + `04-start-${tag}.png` });
    if (tag === 'phone') { await p.click('#sheetBtn'); await sleep(400); await p.screenshot({ path: OUT + `05-layer-open-${tag}.png` }); }
    // jump ahead: tick to the Warrens schism, answering every card that opens
    const run = async (until) => p.evaluate(async (until) => {
      const U = window.__cn;
      for (let i = 0; i < 200; i++) {
        while (U.modal) { const ok = document.querySelector('#mOk,#iNext,#hOk'); const ch = document.querySelector('.choice:not([disabled])'); if (ch && document.querySelector('#encCh').style.display !== 'none') ch.click(); else if (document.querySelector('#encMore') && document.querySelector('#encMore').style.display !== 'none') document.querySelector('#encMore').click(); else if (ok) ok.click(); else U.closeModal(); }
        if (until(U.st)) return U.st.t;
        U.tick();
      }
      return U.st.t;
    }, until.toString()).catch(e => errs.push(e.message));
    await p.evaluate(() => { window.__until = null; });
    await p.evaluate(() => { const U = window.__cn; window.runTo = f => { for (let i = 0; i < 200; i++) { if (f(U.st)) return U.st.t; while (U.modal) { const ok = document.querySelector('#mOk,#iNext,#hOk'); const encCh = document.querySelector('#encCh'); const ch = document.querySelector('.choice:not([disabled])'); if (encCh && encCh.style.display !== 'none' && ch) ch.click(); else if (document.querySelector('#encMore') && document.querySelector('#encMore').style.display !== 'none') document.querySelector('#encMore').click(); else if (ok) ok.click(); else U.closeModal(); } if (f(U.st)) return U.st.t; U.tick(); } return U.st.t; }; });
    void run;
    const t1 = await p.evaluate(() => window.runTo(st => st.civs.warrens.stage === 4 && st.t - st.civs.warrens.schism.start >= 2));
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); window.__cn.st && 0; });
    await p.evaluate(() => { document.querySelector('#card-warrens').click(); });
    await sleep(600);
    await p.screenshot({ path: OUT + `06-schism-${tag}.png` });
    // the Worms tab with a live batch
    await p.evaluate(() => { const U = window.__cn; U.st.civs.midsole.stock.credit += 60; U.st.civs.midsole.stock.raw += 40; U.act({ type: 'synthesize', worm: 'thread' }); document.querySelector('[data-tab="bay"]').click(); });
    await sleep(300); await p.evaluate(() => { const b = document.querySelector('[data-deploy]'); if (b) b.click(); });
    if (tag === 'phone') await p.evaluate(() => { document.querySelector('#panel').classList.add('open'); });
    await sleep(300); await p.screenshot({ path: OUT + `07-worms-${tag}.png` });
    // the Overbuild announcement
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); });
    await p.evaluate(() => { const U = window.__cn; for (let i = 0; i < 200 && !U.st.overbuild.announced; i++) { while (U.modal) U.closeModal(); U.tick(); } });
    await sleep(500); await p.screenshot({ path: OUT + `08-overbuild-announce-${tag}.png` });
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); document.querySelector('[data-tab="angel"]').click(); });
    await sleep(300); await p.screenshot({ path: OUT + `09-angel-${tag}.png` });
    await p.evaluate(() => window.runTo(st => st.overbuild.struck));
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); document.querySelector('#panel').classList.remove('open'); document.querySelector('#card-crown').click(); });
    await sleep(700); await p.screenshot({ path: OUT + `10-after-overbuild-${tag}.png` });
    // an encounter, forced open on a Doublewrit so every size gets one
    await p.evaluate(() => { const U = window.__cn, st = U.st; let n = st.notables.find(x => x.kind === 'doublewrit'); if (!n) { n = window.CN.addNotable(st, 'warrens', 'doublewrit', 'compact', 'mercantile', 'crown'); } st.encounters.doublewrit = { notable: n.id, state: 'pending', at: st.t }; U.mq = []; U.modal = null; document.querySelector('#modal').classList.remove('on'); });
    await p.evaluate(() => { window.__cn.closeModal && 0; });
    await p.evaluate(() => { const U = window.__cn; U.mq.push({ kind: 'encounter', enc: 'doublewrit' }); U.closeModal(); });
    await sleep(300); for (let i = 0; i < 4; i++) { await p.evaluate(() => { const m = document.querySelector('#encMore'); if (m && m.style.display !== 'none') m.click(); }); await sleep(380); }
    await sleep(500); await p.screenshot({ path: OUT + `11-encounter-${tag}.png` });
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); const r = U.st.angel.tsp.find(x => x.revealed); if (r) { U.mq.push({ kind: 'declassify', record: r.id }); U.closeModal(); } });
    await sleep(300); await p.screenshot({ path: OUT + `12-declassified-${tag}.png` });
    await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); window.runTo(st => st.t >= 119); U.tick(); });
    await sleep(500); await p.screenshot({ path: OUT + `13-ledger-${tag}.png` });
    console.log(tag, 'schism at', t1);
    await ctx.close();
  }
  console.log('page errors:', errs.length ? errs : 'none');
  await b.close();
})();
