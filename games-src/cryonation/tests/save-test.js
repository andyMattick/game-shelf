// Save and continue: play into round 2, kill the page with no unload event, reopen, Continue, and the colony comes
// back exactly.  NODE_PATH=/opt/npm-tools/node_modules node tests/save-test.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true });
  let p = await ctx.newPage();
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html?seed=5&test=1'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.click('#tNew'); await p.waitForTimeout(200);
  // play for the player with the bots' own choices until round 2, closing every card
  await p.evaluate(() => { const U = window.__cy, C = window.CN.colony; for (let i = 0; i < 400 && U.st.round < 2; i++) { while (U.modal) U.closeModal(); if (U.st.step.who === U.st.player) { U.st = C.apply(U.st, U.st.player, C.botAction(U.st, U.st.player)); } else U.st = C.apply(U.st, U.st.step.who, C.botAction(U.st, U.st.step.who)); } U.mq = []; while (U.modal) U.closeModal(); U.saveNow(); });
  const before = await p.evaluate(() => JSON.stringify(window.__cy.st));
  await p.close({ runBeforeUnload: false });
  p = await ctx.newPage(); await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html'); await p.waitForTimeout(400);
  ok(await p.isVisible('#gsContinue .go'), 'the Continue card is on the title screen');
  await p.click('#gsContinue .go'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => JSON.stringify(window.__cy.st));
  ok(after === before, 'Continue brings back the exact colony (round ' + JSON.parse(after).round + ')');
  await b.close();
})();
