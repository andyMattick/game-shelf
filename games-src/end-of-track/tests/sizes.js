// NODE_PATH=$(npm root -g) node tests/sizes.js [tag] [size,size,...]: the same mid-game moment at every screen size
// Andy plays on (desktop, laptop, tablet, phone both ways), a screenshot of each into tests/shots/size-<tag>-<size>.jpg,
// and how much of the screen the map gets: the whole model (home view) and the railhead view (your turn), as a share of
// the window, plus whether the dock's End turn button and the camera rail fit on screen.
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
      await p.addInitScript(() => { window.ET_TEST_SPEED = 0.1; });
      await H.start(p, 4, 'E1', 'standard'); await H.sleep(1200);
      await H.ffwd(p, 'st.round >= 7 && ET.actor(st) === 0 && st.turn.step === "act"');
      await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
      const measure = () => p.evaluate(() => {
        const R = window.__et.R, pr = R._debug.project, sr = document.getElementById('stage').getBoundingClientRect(), W = innerWidth, Hh = innerHeight, ET = window.__et.ET;
        const X0 = -ET.MAP.wkm / 20, Z0 = -ET.MAP.hkm / 20;
        const corners = [[X0, 0.5, Z0], [-X0, 0.5, Z0], [-X0, 0.5, -Z0], [X0, 0.5, -Z0]].map(c => pr(c)).filter(Boolean).map(q => [q[0] + sr.left, q[1] + sr.top]);
        const clip = (q, x0, y0, x1, y1) => { const edge = (q, inside, cut) => { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(cut(a, b)); } return o; }; const lx = (a, b, x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])], ly = (a, b, y) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y]; q = edge(q, p => p[0] >= x0, (a, b) => lx(a, b, x0)); q = edge(q, p => p[0] <= x1, (a, b) => lx(a, b, x1)); q = edge(q, p => p[1] >= y0, (a, b) => ly(a, b, y0)); q = edge(q, p => p[1] <= y1, (a, b) => ly(a, b, y1)); return q; };
        const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
        const board = corners.length === 4 ? 100 * area(clip(corners, sr.left, sr.top, sr.right, sr.bottom)) / (W * Hh) : 0;
        const end = document.getElementById('endTurn'), er = end && end.getBoundingClientRect(), vc = document.getElementById('viewCtl').getBoundingClientRect();
        return { win: W + 'x' + Hh, stage: Math.round(100 * sr.width * sr.height / (W * Hh)), board: +board.toFixed(1), endOk: !!er && er.bottom <= Hh + 1 && er.top >= 0 && er.width > 0, railOk: vc.bottom <= sr.bottom + 1 && vc.top >= sr.top - 1, chunks: R._debug.chunks() };
      });
      await p.evaluate(() => window.__et.R.home()); await H.sleep(3500);
      const home = await measure();
      await p.screenshot({ path: path.join(__dirname, 'shots', `size-${TAG}-${name}-home.jpg`), type: 'jpeg', quality: 76 });
      await p.click('#headBtn'); await H.sleep(3500);
      const rh = await measure();
      await p.screenshot({ path: path.join(__dirname, 'shots', `size-${TAG}-${name}.jpg`), type: 'jpeg', quality: 76 });
      const m = { size: name, win: home.win, stage: home.stage, board: home.board, endOk: home.endOk && rh.endOk, railOk: home.railOk, drawn: rh.chunks.drawn + '/' + rh.chunks.total };
      out.push(m); console.log(name, JSON.stringify(m));
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('\n| size | stage % of window | whole map % of window (home view) | End turn on screen | camera rail fits | chunks drawn at the railhead |');
  for (const o of out) console.log(`| ${o.size} ${o.win} | ${o.stage} | ${o.board} | ${o.endOk ? 'yes' : 'NO'} | ${o.railOk ? 'yes' : 'NO'} | ${o.drawn} |`);
  console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page errors');
})();
