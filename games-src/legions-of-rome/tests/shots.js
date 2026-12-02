// after-screenshots: node shots3d.js <prefix> [desktop|phone|both]
const { chromium } = require('playwright');
const PFX = process.argv[2] || 'after', which = process.argv[3] || 'both';
const OUT = '/home/claude/legions-of-rome/tests/shots/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, vp, mob] of [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    if (which !== 'both' && which !== tag) continue;
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load/i.test(m.text())) errs.push(m.text()); });
    const shot = async name => p.screenshot({ path: OUT + `${PFX}-${tag}-${name}.jpg`, quality: 82 });
    await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); }); await p.reload();
    await sleep(1200); await shot('title');
    await p.click('#startBots'); await sleep(4500); await shot('start');
    // mid-game: fast forward to round 9, then stop at the human's march
    await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; let k = 0; while (st.phase === 'play' && (st.round < 9 || st.players[st.turn].bot || st.step !== 'move') && k++ < 40000) st = LR.apply(st, st.turn, LR.botAction(st, st.turn)); L.S.game = st; L.onState(); });
    await sleep(3500); await p.evaluate(() => { document.getElementById('overlayRoot').innerHTML = ''; window.__lr.S.offerOpen = true; window.__lr.R.overview(); }); await sleep(3000); await shot('mid-overview');
    // select a legion: the highlights, pins and plates
    await p.evaluate(() => { const L = window.__lr, st = L.S.game, l = st.leaders.find(x => x.alive && x.pid === st.turn && !x.moved && L.LR.count(L.LR.fresh(st, x.loc, st.turn))) || st.leaders.find(x => x.alive && x.pid === st.turn); L.onTap({ kind: 'prov', id: l.loc }); const Pt = L.R._debug.provPt(l.loc); L.R._debug.view(0.25, 0.9, 0.3, Pt[0], Pt[2] + 0.3); });
    await sleep(3500); await shot('select');
    // a low, rotated close-up of the same camp
    await p.evaluate(() => { const L = window.__lr, Pt = L.R._debug.provPt(L.S.sel); L.R._debug.view(-2.2, 0.55, 0.1, Pt[0], Pt[2]); });
    await sleep(3500); await shot('close-rotated');
    await p.evaluate(() => { const L = window.__lr; L.R._debug.view(0, 1.38, 0.95, 0, 0.3); }); await sleep(3500); await shot('top-view');
    // a battle, live
    await p.evaluate(() => { const L = window.__lr; L.S.offerOpen = false; L.R.overview(); });
    const ok = await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; for (let k = 0; k < 6000 && st.phase === 'play'; k++) { const a = LR.botAction(st, st.turn); const s2 = LR.apply(st, st.turn, a); if (s2.step === 'battle' && st.step !== 'battle' && !s2.battle.sea) { L.S.game = st; L.onState(); L.R.cam.user = 0; setTimeout(() => L.commit(st.turn, a, true), 1200); return true; } st = s2; } return false; });
    for (let i = 0; ok && i < 160; i++) { if (await p.evaluate(() => { const L = window.__lr, st = L.S.game, b = L.S.bv; if (st.step === 'battle' && st.battle && !st.players[st.battle.att].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, { t: 'fight', all: false }); return !!(b && b.rn >= 1); })) break; await sleep(250); }
    await sleep(ok ? 900 : 500); await shot('battle');
    await sleep(2500);
    // the end
    await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; let k = 0; while (st.phase === 'play' && k++ < 80000) st = LR.apply(st, st.turn, LR.botAction(st, st.turn)); L.S.game = st; L.onState(); });
    await sleep(4500); await shot('over');
    console.log(tag, 'battle staged', ok, 'errors:', errs.slice(0, 5));
    await ctx.close();
  }
  await b.close();
})();
