// NODE_PATH=$(npm root -g) node tests/sizes.js [tag]: the same mid-game moment at seven screen sizes (desktop, laptop,
// tablet both ways, phone both ways): a screenshot of each (tests/shots/size-<tag>-<size>.jpg) and the numbers: the
// stage's share of the window, the whole galaxy on screen in the home view, End turn on screen, the camera rail inside
// the stage and off the galaxy, and the dock's height.
const H = require('./helpers.js');
const path = require('path');
const TAG = process.argv[2] || 'now';
const SIZES = { desk1280: { viewport: { width: 1280, height: 800 } }, desk1920: { viewport: { width: 1920, height: 1080 } }, lap1366: { viewport: { width: 1366, height: 768 } }, tab1024: { viewport: { width: 1024, height: 768 }, hasTouch: true }, tab768: { viewport: { width: 768, height: 1024 }, hasTouch: true }, phone390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, phone844: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
let fails = 0;
(async () => {
  const b = await H.launch(), errs = [], out = [];
  try {
    for (const name of Object.keys(SIZES)) {
      const ctx = await b.newContext(SIZES[name]), p = await ctx.newPage(); H.watch(p, errs, name);
      await p.addInitScript(() => { window.LF_TEST_SPEED = 0.1; });
      await H.start(p, 4, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
      await H.ffwd(p, 'st.round >= 6 && LF.actor(st) === 0 && st.turn.step === "act"'); await H.idle(p);
      await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__lf.R.home(); }); await H.sleep(3500);
      const m = await p.evaluate(() => {
        const L = window.__lf, R = L.R, sr = document.getElementById('stage').getBoundingClientRect(), W = innerWidth, Hh = innerHeight, map = R._debug.map();
        let inside = 0, n = 0; for (const S of map.systems) { n++; const q = R._debug.sysXY(S.id); if (q && q[0] >= 0 && q[0] <= sr.width && q[1] >= 0 && q[1] <= sr.height) inside++; }
        const end = document.getElementById('endTurn'), er = end && end.getBoundingClientRect(), vc = document.getElementById('viewCtl').getBoundingClientRect();
        let railOnGalaxy = false; for (const S of map.systems) { const q = R._debug.sysXY(S.id); if (!q) continue; const x = q[0] + sr.left, y = q[1] + sr.top; if (x >= vc.left && x <= vc.right && y >= vc.top && y <= vc.bottom) railOnGalaxy = true; }
        return { win: W + 'x' + Hh, stage: Math.round(100 * sr.width * sr.height / (W * Hh)), systems: `${inside}/${n}`, endOk: !!er && er.bottom <= Hh + 1 && er.top >= 0 && er.width > 0, railOk: vc.bottom <= sr.bottom + 1 && vc.top >= sr.top - 1 && vc.right <= sr.right + 1, railOnGalaxy, dock: Math.round(document.querySelector('.dock').getBoundingClientRect().height) };
      });
      await p.screenshot({ path: path.join(__dirname, 'shots', `size-${TAG}-${name}.jpg`), type: 'jpeg', quality: 76 });
      out.push([name, m]); if (!m.endOk || !m.railOk || m.railOnGalaxy || m.systems.split('/')[0] !== m.systems.split('/')[1]) fails++;
      await ctx.close();
    }
  } finally { await b.close(); }
  console.log('| size | window | stage % | systems on screen (home) | End turn on screen | camera rail inside the stage | rail off the galaxy | dock height |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const [n, m] of out) console.log(`| ${n} | ${m.win} | ${m.stage} | ${m.systems} | ${m.endOk ? 'yes' : 'NO'} | ${m.railOk ? 'yes' : 'NO'} | ${m.railOnGalaxy ? 'NO' : 'yes'} | ${m.dock} px |`);
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors'); if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
