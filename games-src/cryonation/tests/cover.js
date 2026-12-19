// The shelf cover (480x640): the title screen's stack with just the name.  NODE_PATH=/opt/npm-tools/node_modules node tests/cover.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 1 });
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html'); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__coverFull = true; for (const el of document.querySelectorAll('#tMenu > :not(h1):not(.sub)')) el.style.display = 'none'; document.querySelector('#tMenu').style.marginBottom = '30px'; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: __dirname + '/../cover.jpg', type: 'jpeg', quality: 86 });
  await b.close();
})();
