// The game explains itself: the 💡 line always says something, How to play opens, a tap on a layer card opens its
// info card with intents, and a blocked action lists what it needs.  NODE_PATH=/opt/npm-tools/node_modules node tests/ux.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/stack.html?seed=3&test=1'); await p.evaluate(() => localStorage.setItem('cn:tour', '1')); await p.reload();
  await p.click('#tHow'); ok(/You lead the/.test(await p.textContent('#mbox')), 'How to play opens'); await p.click('#hOk');
  await p.click('#tNew'); await p.waitForTimeout(200);
  for (let i = 0; i < 40; i++) { await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); U.tick(); }); const a = await p.textContent('#adviceT'); if (!a || a.length < 10) { ok(false, 'empty advice at cycle ' + i); break; } }
  ok(true, 'the 💡 line has something to say every cycle for 40 cycles');
  await p.click('#card-crown'); await p.waitForTimeout(150);
  ok(/What they seem to want next/.test(await p.textContent('#pbody')), 'a layer card opens its info with intents');
  await p.evaluate(() => { window.__cn.st.civs.midsole.stock.credit = 0; });
  await p.click('#card-warrens'); await p.waitForTimeout(150);
  ok(/Needs: \d+ credit/.test(await p.textContent('#pbody')), 'a blocked action shows its checklist');
  await b.close();
})();
