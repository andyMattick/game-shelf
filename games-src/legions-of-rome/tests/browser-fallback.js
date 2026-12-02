const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { if (/webgl/.test(k)) return null; return g.call(this, k, o); }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); }); await p.reload(); await p.waitForTimeout(400);
  await p.click('#startBots'); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => ({ is3D: !!window.__lr.R.is3D, flat: document.querySelector('#viewCtl').classList.contains('flat'), rot: getComputedStyle(document.querySelector('#rotL')).display }));
  await p.click('#zoomIn'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/home/claude/legions-of-rome/tests/shots/after-fallback-2d.jpg', quality: 75 });
  console.log(JSON.stringify(r), r.is3D === false && r.flat && r.rot === 'none' ? 'PASS 2D fallback board without WebGL' : 'FAIL', errs.length ? 'ERRORS ' + errs.join('|') : 'no page errors');
  await b.close();
})();
