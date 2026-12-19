// probe: the ride-confirm box and the lit labels on a portrait phone (scratch, not part of the suite)
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, OUT = (process.argv[2] || '/tmp') + '/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [W, H, tag] of [[390, 664, 'portrait'], [844, 390, 'landscape']]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, g: true, gl: true })); localStorage.setItem('jj:wanted:c', 'true'); localStorage.setItem('jj:wanted:g', 'true'); window.JJ_TEST_SPEED = 0.3; }); await p.reload(); await sleep(400);
    await p.click('#startBots');
    await p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 200 });
    await p.evaluate(() => { __jj.endTour(); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); localStorage.setItem('jj:coach', 'false'); const g0 = __jj.S.game; localStorage.setItem('jj:tricks', JSON.stringify({ gid: g0.gid, list: ['back', 'fresh', 'river', 'bank', 'hideout', 'band', 'job', 'stash', 'ticket', 'last'] })); __jj.refresh(); });
    await p.evaluate(() => { const o = { bubbles: true, pointerType: 'touch', clientX: 1, clientY: 1 }; document.body.dispatchEvent(new PointerEvent('pointerdown', o)); document.body.dispatchEvent(new PointerEvent('pointerup', o)); }); await sleep(500);
    await sleep(1200); await p.screenshot({ path: OUT + `lit-${tag}.jpg`, quality: 80 });
    const d = await p.evaluate(() => { const L = __jj.JJ.jesseLegs(__jj.JJ.jview(__jj.full())); const m = new Map(); for (const x of L) m.set(x.to, (m.get(x.to) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); });
    await p.evaluate(to => __jj.onTap({ stop: to }), d[0]); await sleep(900);
    await p.screenshot({ path: OUT + `confirm-${tag}.jpg`, quality: 80 });
    console.log(await p.evaluate(() => { const r = e => { const x = document.querySelector(e); if (!x) return e + ' none'; const b = x.getBoundingClientRect(); return `${e} ${Math.round(b.top)}-${Math.round(b.bottom)} h${Math.round(b.height)} scroll ${x.scrollTop}/${x.scrollHeight}/${x.clientHeight}`; }; return ['#side', '#dock', '#riders', '#hint', '#panel', '#choiceBox', '#choiceBox .note, #choiceBox .bh'].map(r).join('\n'); }));
    console.log(tag, d.length);
  }
  await b.close();
})();
