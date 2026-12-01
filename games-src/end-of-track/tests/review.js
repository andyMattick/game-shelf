// NODE_PATH=$(npm root -g) node tests/review.js [before|after] [size,size,...]: the graphics review's pictures.
// At each screen size: the home view (the whole map) and the railhead view, with the share of the window the board
// covers; at desktop 1280 and phone 390 also close-ups of the land (the Sierra, the Rockies, the Great Basin, a plains
// river, a town) into tests/shots/review-<tag>-<size>-<view>.jpg.
const H = require('./helpers.js');
const path = require('path');
const TAG = process.argv[2] || 'after';
const SIZES = {
  desk1280: { viewport: { width: 1280, height: 800 } },
  desk1920: { viewport: { width: 1920, height: 1080 } },
  lap1366: { viewport: { width: 1366, height: 768 } },
  tab1024: { viewport: { width: 1024, height: 768 }, hasTouch: true },
  phone390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  phone844: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
};
const CLOSE = ['desk1280', 'phone390'];
const pick = (process.argv[3] || Object.keys(SIZES).join(',')).split(',');
const shot = (p, size, view) => p.screenshot({ path: path.join(__dirname, 'shots', `review-${TAG}-${size}-${view}.jpg`), type: 'jpeg', quality: 80 });
(async () => {
  const b = await H.launch(), errs = [], out = [];
  try {
    for (const name of pick) {
      const ctx = await b.newContext(SIZES[name]), p = await ctx.newPage(); H.watch(p, errs, name);
      await p.addInitScript(() => { window.ET_TEST_SPEED = 0.1; });
      await H.start(p, 4, 'E1', 'standard'); await H.sleep(1200);
      await H.ffwd(p, 'st.round >= 11 && ET.actor(st) === 0 && st.turn.step === "act"');
      await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
      const measure = () => p.evaluate(() => {
        const R = window.__et.R, pr = R._debug.project, sr = document.getElementById('stage').getBoundingClientRect(), W = innerWidth, Hh = innerHeight, ET = window.__et.ET;
        const X0 = -ET.MAP.wkm / 20, Z0 = -ET.MAP.hkm / 20;
        const corners = [[X0, 0.5, Z0], [-X0, 0.5, Z0], [-X0, 0.5, -Z0], [X0, 0.5, -Z0]].map(c => pr(c)).filter(Boolean).map(q => [q[0] + sr.left, q[1] + sr.top]);
        const clip = (q, x0, y0, x1, y1) => { const edge = (q, inside, cut) => { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(cut(a, b)); } return o; }; const lx = (a, b, x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])], ly = (a, b, y) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y]; q = edge(q, p => p[0] >= x0, (a, b) => lx(a, b, x0)); q = edge(q, p => p[0] <= x1, (a, b) => lx(a, b, x1)); q = edge(q, p => p[1] >= y0, (a, b) => ly(a, b, y0)); q = edge(q, p => p[1] <= y1, (a, b) => ly(a, b, y1)); return q; };
        const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
        const full = corners.length === 4 ? area(corners) : 0, inStage = corners.length === 4 ? area(clip(corners, sr.left, sr.top, sr.right, sr.bottom)) : 0;
        // every start and goal city on screen inside the stage?
        const need = ET.MAP.cities.filter(c => c.start || /Sacramento|Stockton|Omaha|Kansas City/.test(c.name)).map(c => c.hex);
        const allIn = need.every(h => { const q = R._debug.hexXY(h); return q && q[0] >= 0 && q[0] <= sr.width && q[1] >= 0 && q[1] <= sr.height; });
        return { win: W + 'x' + Hh, stage: Math.round(100 * sr.width * sr.height / (W * Hh)), board: +(100 * inStage / (W * Hh)).toFixed(1), ofStage: +(100 * inStage / (sr.width * sr.height)).toFixed(1), cropped: full ? +(100 * (1 - inStage / full)).toFixed(1) : 100, routeIn: allIn };
      });
      await p.evaluate(() => window.__et.R.home()); await H.sleep(4500);
      const home = await measure(); await shot(p, name, 'home');
      await p.click('#headBtn'); await H.sleep(4000); await shot(p, name, 'railhead');
      if (CLOSE.includes(name)) {
        const views = [
          ['sierra', `ET.MAP.passes.find(q => q[1] === 'Donner Pass')[0]`, 0.07, -0.5, 0.62],
          ['rockies', `ET.MAP.cities.find(c => c.name === 'Denver').hex`, 0.16, 0.25, 0.75],
          ['basin', `ET.MAP.cities.find(c => c.name === 'Salt Lake City').hex`, 0.16, 0.0, 0.85],
          ['plains', `st.players[0].head`, 0.06, 0.6, 0.6],
          ['far', `st.players[1].head`, 0.32, 0.1, 0.9],
          ['camp', `st.players[0].job ? st.players[0].job.hex : st.players[0].head`, 0.03, 0.7, 0.62],
          ['camp2', `st.players[2].job ? st.players[2].job.hex : st.players[2].head`, 0.03, -0.6, 0.62],
          ['town', `(st.towns.slice().sort((a, b) => b.level - a.level)[0] || { hex: st.players[0].head }).hex`, 0.03, 0.4, 0.6]
        ];
        for (const [v, src, d, yaw, pitch] of views) {
          await p.evaluate(([src, d, yaw, pitch]) => { const L = window.__et, ET = L.ET, st = L.S.game; const h = new Function('ET', 'st', 'return ' + src)(ET, st); L.R._debug.viewHex(h, d, yaw, pitch); }, [src, d, yaw, pitch]);
          await H.sleep(2500); await shot(p, name, v);
        }
      }
      const m = Object.assign({ size: name }, home); out.push(m); console.log(name, JSON.stringify(m));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('\n| size | stage % | board % of window | board % of stage | board cropped % | whole route on screen |');
  for (const o of out) console.log(`| ${o.size} ${o.win} | ${o.stage} | ${o.board} | ${o.ofStage} | ${o.cropped} | ${o.routeIn ? 'yes' : 'NO'} |`);
  console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page errors');
})();
