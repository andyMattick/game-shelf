// quick look: NODE_PATH=$(npm root -g) node tests/smoke.js [w h] -> /tmp/jj-smoke-*.png
const { chromium } = require('playwright');
const W = +process.argv[2] || 1280, H = +process.argv[3] || 800;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: W < 500 ? 2 : 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('http://localhost:8800/jesse-james/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.screenshot({ path: '/tmp/jj-smoke-title.png' });
  await p.evaluate(() => { window.JJ_TEST_SPEED = 0.3; });
  await p.click('#startBots'); await p.waitForTimeout(6000);
  await p.screenshot({ path: '/tmp/jj-smoke-game.png' });
  console.log(JSON.stringify(await p.evaluate(() => ({ err: __jj.R._debug.err(), turn: __jj.S.game.turn, slot: __jj.S.game.slot, flat: __jj.R.flat }))));
  console.log('errors', errs);
  await b.close();
})();
