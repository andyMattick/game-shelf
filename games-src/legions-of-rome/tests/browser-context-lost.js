const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 700 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); }); await p.reload(); await p.waitForTimeout(400);
  await p.click('#startBots'); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__lr.pause(); document.getElementById('gsPause').remove(); });
  const v0 = await p.evaluate(() => window.__lr.S.game.v);
  await p.evaluate(() => { const cv = document.getElementById('cv'), ext = (cv.getContext('webgl2') || cv.getContext('webgl')).getExtension('WEBGL_lose_context'); ext.loseContext(); window.__ext = ext; });
  await p.waitForTimeout(800);
  const nav = p.waitForNavigation({ timeout: 15000 }).catch(() => null);
  await p.evaluate(() => window.__ext.restoreContext()); await nav; await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ url: location.search, on: !document.querySelector('#game').classList.contains('hidden'), v: window.__lr.S.game && window.__lr.S.game.v }));
  console.log(JSON.stringify(r), r.url === '?resume=1' && r.on && r.v >= v0 ? 'PASS a lost GL context comes back into the same game' : 'FAIL', errs.length ? 'ERRORS ' + errs.join('|') : 'no page errors');
  await b.close();
})();
