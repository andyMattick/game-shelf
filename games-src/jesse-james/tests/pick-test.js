// Taps land on the right stop from every camera angle (real clicks through the overlay; ray fallback too).
//   NODE_PATH=$(npm root -g) node tests/pick-test.js
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  for (const [W, H, tag] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const p = await browser.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    // camera picking only: the guided tour (its card sits over the board) and the advice line (a row under it) are off
    await p.goto('http://localhost:8800/jesse-james/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: 'done', l: 'done' })); localStorage.setItem('jj:coach', 'false'); }); await p.reload();
    await p.click('#startBots'); await sleep(800);
    await p.evaluate(() => { __jj.S.paused = true; }); // taps only report, nothing moves
    const box = await p.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const angles = [[0, 0.98, 1], [0.9, 0.75, 0.6], [-1.6, 1.2, 0.5], [2.6, 0.6, 0.45], [Math.PI, 1.35, 0.7]];
    for (const [yaw, pitch, d] of angles) {
      await p.evaluate(([y, pi, dd]) => __jj.R._debug.setView(y, pi, dd), [yaw, pitch, d]); await sleep(700);
      const cands = await p.evaluate(b => { const out = []; for (let id = 1; id <= 200; id++) { const q = __jj.R._debug.stopXY(id); if (q && q[0] > 30 && q[1] > 30 && q[0] < b.w - 30 && q[1] < b.h - 30) out.push([id, q[0], q[1]]); } return out; }, box);
      // the stops that are drawn with a number (others may be hidden under neighbours); take a spread
      const sample = cands.filter((_, i) => i % Math.max(1, Math.floor(cands.length / 12)) === 0).slice(0, 12);
      let good = 0, ray = 0;
      for (const [id, x, y] of sample) {
        await p.evaluate(([y, pi, dd]) => { window.__jjLastTap = null; __jj.R._debug.setView(y, pi, dd); }, [yaw, pitch, d]);
        await p.mouse.click(box.x + x, box.y + y); await sleep(60);
        const h = await p.evaluate(() => window.__jjLastTap);
        // a tap exactly on a stop may land on a rider standing there: that rider's stop counts
        if (h && h.stop === id) good++;
        await p.evaluate(([y, pi, dd]) => __jj.R._debug.setView(y, pi, dd), [yaw, pitch, d]);
        const g = await p.evaluate(([x2, y2, id2]) => { const q = __jj.R._debug.pick(x2, y2); if (!q) return 9; const s = __jj.JJ.MAP.stops[id2 - 1]; const X = s.x / 10 - __jj.JJ.MAP.W / 20, Z = s.y / 10 - __jj.JJ.MAP.H / 20; return Math.hypot(q[0] - X, q[2] - Z); }, [x, y, id]);
        // the ray meets the land under the stop, or the stop really is behind a hill from this low angle (the tap
        // itself still lands on it through the number drawn over the map: checked above)
        if (g < 0.25 || await p.evaluate(id2 => __jj.R._debug.occluded(id2), id)) ray++;
      }
      ok(good >= sample.length - 1 && sample.length >= 6, `${tag} yaw ${yaw.toFixed(1)} pitch ${pitch.toFixed(2)}: ${good}/${sample.length} taps on the right stop`);
      ok(ray === sample.length, `${tag} yaw ${yaw.toFixed(1)} pitch ${pitch.toFixed(2)}: the ground ray meets the land under every stop (${ray}/${sample.length})`);
    }
    await p.screenshot({ path: `${__dirname}/shots/after-angle-${tag}.jpg`, quality: 80 });
    ok(errs.length === 0, tag + ': no page errors');
    await p.close();
  }
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
