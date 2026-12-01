// screenshots for the graphics review: title, the flat fallback, Jesse recognized after a sighting.
//   NODE_PATH=$(npm root -g) node tests/shots.js
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = 'http://localhost:8800/jesse-james/index.html', OUT = __dirname + '/shots/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [];
  for (const [W, H, tag] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
    await p.screenshot({ path: OUT + `after-title-${tag}.jpg`, quality: 80 });
    // Jesse after his first sighting: recognized (clothes and horse crossed out)
    await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; localStorage.setItem('jj:fast', 'true'); });
    await p.click('#startBots');
    for (let k = 0; k < 400; k++) { const r = await p.evaluate(() => { const g = __jj.S.game; if (g.recog && g.turn === 0 && !__jj.R.busy()) return 'ok'; if (g.phase === 'over') return 'over'; if (g.turn === 0 && !__jj.R.busy() && g.phase === 'play') __jj.commit(0, __jj.JJ.botAction(g, 0)); return ''; }); if (r) break; await sleep(150); }
    await sleep(800); await p.screenshot({ path: OUT + `after-recognized-${tag}.jpg`, quality: 80 });
    await p.goto(URL + '?flat=1'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.click('#startBots'); await sleep(1500);
    await p.screenshot({ path: OUT + `after-flat-${tag}.jpg`, quality: 80 });
    console.log(tag, 'flat:', await p.evaluate(() => __jj.R.flat), 'err:', await p.evaluate(() => __jj.R._debug.err()));
    await p.close();
  }
  console.log('page errors', errs); await b.close();
})();
