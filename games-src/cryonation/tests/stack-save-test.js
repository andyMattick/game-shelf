// Save and continue: play a little, kill the page with no unload event, reopen, Continue, and the session is back
// at the same cycle with the same state.  NODE_PATH=/opt/npm-tools/node_modules node tests/save-test.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
  let p = await ctx.newPage();
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/stack.html?seed=5&test=1'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.click('#tNew'); await p.waitForTimeout(200);
  await p.evaluate(() => { const U = window.__cn; for (let i = 0; i < 14; i++) { while (U.modal) U.closeModal(); U.tick(); } while (U.modal) U.closeModal(); U.act({ type: 'envoy', target: 'warrens' }); });
  const before = await p.evaluate(() => JSON.stringify(window.__cn.st));
  await p.close({ runBeforeUnload: false });
  p = await ctx.newPage(); await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/stack.html'); await p.waitForTimeout(400);
  ok(await p.isVisible('#gsContinue .go'), 'the Continue card is on the title screen');
  await p.click('#gsContinue .go'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => JSON.stringify(window.__cn.st));
  ok(after === before, 'Continue brings back the exact session (cycle ' + JSON.parse(after).t + ')');
  ok(await p.evaluate(() => !window.__cn.running), 'a continued session starts paused');
  await b.close();
})();
