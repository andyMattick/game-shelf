// NODE_PATH=$(npm root -g) node tests/sizes.js [tag] [size,size,...]: the same mid-game moment at every screen size
// Andy plays on (desktop, laptop, tablet, phone both ways), a screenshot of each into tests/shots/size-<tag>-<size>.jpg,
// and how much of the screen the board gets: the sea inside the wall (and the whole board out to the cities) as a
// share of the window, plus how much of the wall circle is on screen at all.
const H = require('./helpers.js');
const path = require('path');
const TAG = process.argv[2] || 'now';
const SIZES = {
  desk1280: { viewport: { width: 1280, height: 800 } },
  desk1920: { viewport: { width: 1920, height: 1080 } },
  lap1366: { viewport: { width: 1366, height: 768 } },
  tab1024: { viewport: { width: 1024, height: 768 }, hasTouch: true },
  tab768: { viewport: { width: 768, height: 1024 }, hasTouch: true },
  phone390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  phone844: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
const pick = (process.argv[3] || Object.keys(SIZES).join(',')).split(',');
(async () => {
  const b = await H.launch(), errs = [], out = [];
  try {
    for (const name of pick) {
      const ctx = await b.newContext(SIZES[name]), p = await ctx.newPage(); H.watch(p, errs, name);
      await p.addInitScript(() => { window.BL_TEST_SPEED = 0.15; });
      await p.goto(H.URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Andy' })); }); await p.reload(); await H.sleep(600);
      await p.click('#startDef'); await H.myTurn(p);
      // the same moment every time: a spread of bugs in every ring, a boss with its escort, a cracked wall, a dark city
      await H.stage(p, `st.mons = []; const add = (kind, s, r, hp, x) => st.mons.push(Object.assign({ id: st.nid++, kind, boss: false, s, r, hp, max: hp, frozen: 0, curled: false, power: 0, claw: 1 }, x || {}));
        add('crawler', 0, 1, 1); add('crawler', 0, 1, 1); add('crawler', 0, 1, 1); add('crawler', 0, 1, 1); add('crawler', 0, 1, 1); add('dart', 1, 2, 1); add('spitter', 2, 2, 2); add('tumbler', 3, 1, 2, { curled: true }); add('blister', 4, 3, 1);
        add('razor', 5, 3, 2); add('shell', 1, 0, 3); add('crawler', 2, 0, 1); add('crawler', 4, 2, 1); add('crawler', 4, 2, 1);
        st.mons.push({ id: st.nid++, kind: 'iron', boss: true, s: 5, r: 1, hp: 7, max: 7, frozen: 0, curled: false, power: 1, claw: 2 }); add('crawler', 5, 1, 1); add('crawler', 5, 1, 1);
        st.walls[4] = 0; st.cities[4] = 1; st.mechs[0].s = 2; st.mechs[0].r = 2; st.mechs[1].s = 4; st.mechs[1].r = 3; st.mechs[2].s = 5; st.mechs[2].r = 2; st.used = {};`);
      await H.idle(p); await H.sleep(2500);
      const m = await p.evaluate(() => {
        const R = window.__bl.R, pr = R._debug.project, sr = document.getElementById('stage').getBoundingClientRect(), W = innerWidth, Hh = innerHeight;
        const poly = (rad, y) => { const q = []; for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2, s = pr([Math.cos(a) * rad, y, Math.sin(a) * rad]); if (s) q.push([s[0] + sr.left, s[1] + sr.top]); } return q; };
        const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
        const clip = (q, x0, y0, x1, y1) => { const edge = (q, inside, cut) => { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(cut(a, b)); } return o; };
          const lx = (a, b, x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])], ly = (a, b, y) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y];
          q = edge(q, p => p[0] >= x0, (a, b) => lx(a, b, x0)); q = edge(q, p => p[0] <= x1, (a, b) => lx(a, b, x1)); q = edge(q, p => p[1] >= y0, (a, b) => ly(a, b, y0)); q = edge(q, p => p[1] <= y1, (a, b) => ly(a, b, y1)); return q; };
        const wall = poly(7.98, 0.3), coast = poly(10.4, 0.6);
        const inStage = q => clip(q, sr.left, sr.top, sr.right, sr.bottom);
        const sz = d => { const ps = window.__bl.R._debug.drawn().filter(x => x.kind === d); return ps.length; };
        return { win: W + 'x' + Hh, stage: Math.round(100 * sr.width * sr.height / (W * Hh)), sea: +(100 * area(inStage(wall)) / (W * Hh)).toFixed(1), board: +(100 * area(inStage(coast)) / (W * Hh)).toFixed(1), seaOnScreen: Math.round(100 * area(inStage(wall)) / Math.max(1, area(wall))), coastOnScreen: Math.round(100 * area(inStage(coast)) / Math.max(1, area(coast))), seaPx: Math.round(Math.sqrt(area(wall) / Math.PI) * 2) };
      });
      out.push(Object.assign({ size: name }, m)); console.log(name, JSON.stringify(m));
      await p.screenshot({ path: path.join(__dirname, 'shots', `size-${TAG}-${name}.jpg`), type: 'jpeg', quality: 78 });
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('\n| size | stage % of window | sea inside the wall % | whole board % | wall circle on screen % | sea diameter px |');
  for (const o of out) console.log(`| ${o.size} ${o.win} | ${o.stage} | ${o.sea} | ${o.board} | ${o.seaOnScreen} | ${o.seaPx} |`);
  console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page errors');
})();
