// Smoke test in a real browser (phone size, touch): title, new session through the intro and tour, a tap on a layer,
// an action, ten cycles, a worm made and released, the ANGEL log exported, no page errors.
//   python3 -m http.server 8811 (in games-src), then NODE_PATH=/opt/npm-tools/node_modules node tests/smoke.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/stack.html?seed=77'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);
  await p.tap('#tNew'); for (let i = 0; i < 5; i++) { await p.tap('#iNext'); await p.waitForTimeout(120); }
  await p.waitForSelector('#cNext', { timeout: 3000 }); for (let i = 0; i < 5; i++) { const n = await p.$('#cNext'); if (!n || !(await n.isVisible())) break; await n.tap(); await p.waitForTimeout(150); }
  ok(await p.evaluate(() => window.__cn.st && window.__cn.st.t === 0), 'a session started');
  await p.tap('#spPause'); await p.tap('#card-crown'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__cn.sel === 'crown'), 'tapping a layer card selects it');
  await p.tap('#sheetBtn'); await p.waitForTimeout(300);
  const env = await p.$('[data-a*="envoy"]'); await env.scrollIntoViewIfNeeded(); await env.tap(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__cn.st.me.decisions.some(d => d.type === 'envoy')), 'sending envoys works from the Layer tab');
  for (let i = 0; i < 10; i++) { await p.tap('#spStep'); await p.waitForTimeout(60); await p.evaluate(() => { const U = window.__cn; while (U.modal) U.closeModal(); }); }
  ok(await p.evaluate(() => window.__cn.st.t === 10), 'the ⏭ button advances cycles');
  await p.evaluate(() => window.__cn.act({ type: 'synthesize', worm: 'thread' }));
  await p.tap('[data-tab="bay"]'); await p.waitForTimeout(200); await p.tap('[data-deploy]'); await p.waitForTimeout(200);
  const rel = await p.$('[data-a*="deploy"]'); await rel.scrollIntoViewIfNeeded(); await rel.tap(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => window.__cn.st.me.worms.some(w => w.spent && w.target)), 'a Threadworm batch is made and released');
  await p.evaluate(() => window.__cn.exportLog());
  const log = await p.evaluate(() => JSON.parse(window.__cn.lastExport));
  ok(log.format === 'cryonation.angel-log' && Array.isArray(log.events) && log.rules.length === 6, 'the ANGEL decision log exports as JSON with the six rules');
  const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.id || b.textContent.slice(0, 20)));
  ok(small.length === 0, 'every visible button is at least 44 px tall' + (small.length ? ': ' + small.join(', ') : ''));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
  await b.close();
})();
