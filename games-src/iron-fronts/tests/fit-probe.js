// NODE_PATH=$(npm root -g) node tests/fit-probe.js [eastern|pacific]: how much of the stage the board fills at the
// home view (🎯), for a phone in portrait and landscape and a desktop, and whether the camera rail overlaps the stage.
const { chromium } = require('playwright');
const { watch, sleep, URL } = require('./helpers.js');
const TH = process.argv[2] || 'eastern';
const VIEWS = [['portrait', 390, 844], ['landscape', 844, 390], ['desktop', 1280, 800], ['tablet', 820, 1180]];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = []; let fails = 0;
  for (const [name, w, h] of VIEWS) {
    const phone = name !== 'desktop';
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
    const p = await ctx.newPage(); watch(p, errs, name);
    await p.goto(URL); await p.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('if:side', '"axis"'); }, TH);
    await p.reload(); await p.click('#startBots'); await sleep(3500);
    await p.evaluate(() => { window.__if.R.overview(); window.__if.R._debug.snapCam(); }); await sleep(800);
    const r = await p.evaluate(() => {
      const R = window.__if.R, W = R._debug.world, st = document.getElementById('stage').getBoundingClientRect(), cb = document.getElementById('camBar').getBoundingClientRect();
      const pts = [[W.X0, 0, W.Z0], [W.X1, 0, W.Z0], [W.X1, 0, W.Z1], [W.X0, 0, W.Z1]].map(q => R._debug.project(q));
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      const x0 = Math.max(0, Math.min(...xs)), x1 = Math.min(st.width, Math.max(...xs)), y0 = Math.max(0, Math.min(...ys)), y1 = Math.min(st.height, Math.max(...ys));
      const overlap = !(cb.right <= st.left || cb.left >= st.right || cb.bottom <= st.top || cb.top >= st.bottom);
      return { stage: [Math.round(st.width), Math.round(st.height)], fillW: (x1 - x0) / st.width, fillH: (y1 - y0) / st.height, bandTop: Math.round(y0), bandBot: Math.round(st.height - y1), ppu: +(st.height / (2 * R.cam.ty.dist * Math.tan(0.31))).toFixed(1), yaw: +R.cam.ty.yaw.toFixed(2), pitch: +R.cam.ty.pitch.toFixed(2), railOverStage: overlap };
    });
    console.log(name, JSON.stringify(r));
    if (r.railOverStage) { console.log('FAIL the camera rail overlaps the map'); fails++; }
    // 🎯 goes back to the same fit after a turn and a zoom
    await p.evaluate(() => { const R = window.__if.R; R.rotate(0.7); R.zoom(1.6); }); await sleep(600);
    await p.click('#fitBtn'); await sleep(200);
    const back = await p.evaluate(r0 => { const R = window.__if.R; return Math.abs(R.cam.ty.yaw - r0.yaw) < 0.02 && Math.abs(R.cam.ty.pitch - r0.pitch) < 0.02; }, r);
    if (!back) { console.log('FAIL 🎯 did not return to the home fit'); fails++; }
    await ctx.close();
  }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors');
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
