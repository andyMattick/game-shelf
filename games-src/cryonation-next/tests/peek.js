// Screenshots of the rarer moments (a find, a meeting, an exposed order, the Reckoning, each ending) on a phone and a
// desktop, by playing seeded games in the page until one comes up for the player, then showing it.
//   NODE_PATH=$(npm root -g) node tests/peek.js [outdir]
const { chromium } = require('playwright');
const OUT = (process.argv[2] || '/tmp/cryo-next-peek') + '/';
const URL = (process.env.CX_URL || 'http://localhost:8822') + '/cryonation-next/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [W, H, tag, touch] of [[390, 844, 'phone', true], [1440, 900, 'desk', false]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(800);
    // find a state where the player faces step k (or where the player's next act brings on the Reckoning / the end)
    const scene = async (k, fac) => p.evaluate(([k, fac]) => {
      const CX = window.CX;
      for (let seed = 1; seed < 400; seed++) {
        let st = CX.newGame(seed, { faction: fac });
        while (!st.over) {
          const w = st.step.who, sk = st.step.k;
          if (w === fac && sk === k) return { st };
          let a = CX.botAction(st, w);
          if (w === fac) { const pp = { order: 'expose', find: 'share', meet: 'home' }[sk]; if (pp && !k.startsWith('end-')) a = { type: sk, choice: pp }; }
          const n = CX.apply(st, w, a);
          if (k === 'reckoning' && n.reckoned && !st.reckoned && w === fac) return { st, a };
          if (k.startsWith('end-') && n.over && n.ending === k.slice(4) && w === fac) return { st, a };
          st = n;
        }
      }
      return null;
    }, [k, fac]);
    const show = async (k, fac, name, after) => { try { await show1(k, fac, name, after); } catch (e) { errs.push(tag + ' peek ' + name + ': ' + String(e.message).split('\n')[0]); } };
    const show1 = async (k, fac, name, after) => {
      const sc = await scene(k, fac); if (!sc) { console.log('no scene', k, fac); return; }
      await p.evaluate(sc2 => { const U = window.__cx; document.getElementById('title').style.display = 'none'; U.start(sc2.st, { guide: null }); }, sc);
      await sleep(900);
      for (let i = 0; i < 6; i++) { const card = await p.evaluate(() => !!(window.__cx.beat && window.__cx.beat.card)); if (!card) break; if (!(await p.evaluate(() => { const b = document.getElementById('bOk'); if (b) b.click(); return !!b; }))) break; await sleep(200); }
      if (sc.a) { await p.evaluate(a => window.__cx.act(a), sc.a); await sleep(1200); }
      await p.screenshot({ path: OUT + `${name}-${tag}.png` });
      if (after) await after();
    };
    await show('find', 'forge', 'p1-find');
    await show('meet', 'verdant', 'p2-meet');
    await show('order', 'verdant', 'p3-order-expose');
    await show('reckoning', 'verdant', 'p4-reckoning', async () => { for (let i = 0; i < 8; i++) { const t = await p.evaluate(() => window.__cx.beat && window.__cx.beat.title); if (t === 'Peace with the planet' || t === 'The Uprising' || t === 'Too Late') { await p.screenshot({ path: OUT + `p5-ending-card-${tag}.png` }); break; } if (!(await p.evaluate(() => { const b = document.getElementById('bOk'); if (b) b.click(); return !!b; }))) break; await sleep(250); } });
    for (const e of ['uprising', 'toolate', 'ruin']) await show('end-' + e, e === 'ruin' ? 'zenith' : 'dusk', 'p6-end-' + e, null).then(async () => { for (let i = 0; i < 30; i++) { const m = await p.evaluate(() => !!document.querySelector('#eDone')); if (m) break; await p.evaluate(() => { const b = document.getElementById('bOk'); if (b) b.click(); }); await sleep(300); } await p.screenshot({ path: OUT + `p6-end-${e}-${tag}.png` }); await p.evaluate(() => { const U = window.__cx; U.ended = false; }); await p.evaluate(() => { const b = document.getElementById('eDone'); if (b) b.click(); }); await sleep(300); });
    await ctx.close();
  }
  await b.close();
  console.log(JSON.stringify({ errors: errs.slice(0, 20), nErrors: errs.length }, null, 1));
  process.exit(errs.length ? 1 : 0);
})();
