// Quick look: loads the game, rides to the first job with the bot, and screenshots each screen.
//   NODE_PATH=$(npm root -g) node tests/look.js
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload();
  await p.waitForTimeout(800); await p.screenshot({ path: path.join(SHOTS, 'look-title.jpg'), type: 'jpeg', quality: 80 });
  await p.click('#startBtn'); await p.waitForTimeout(500); await p.screenshot({ path: path.join(SHOTS, 'look-travel.jpg'), type: 'jpeg', quality: 80 });
  for (let i = 0; i < 20; i++) { const ph = await p.evaluate(() => window.__ot.S.st.phase); if (ph === 'plan') break; await p.evaluate(() => { window.__otFast = 1; window.__ot.bot(); }); await p.waitForTimeout(150); }
  await p.screenshot({ path: path.join(SHOTS, 'look-plan.jpg'), type: 'jpeg', quality: 80 });
  for (let i = 0; i < 10; i++) { const ph = await p.evaluate(() => window.__ot.S.st.phase); if (ph !== 'plan') break; await p.evaluate(() => window.__ot.bot()); await p.waitForTimeout(100); }
  await p.waitForTimeout(1500); await p.screenshot({ path: path.join(SHOTS, 'look-heist.jpg'), type: 'jpeg', quality: 80 });
  console.log('phase', await p.evaluate(() => window.__ot.S.st.phase), 'errors', JSON.stringify(errs));
  await b.close();
})();
