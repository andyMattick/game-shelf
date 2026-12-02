const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1000, height: 700 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); }); await p.reload(); await p.waitForTimeout(400);
  for (let round = 0; round < 2; round++) {
    await p.click('#startBots'); await p.waitForTimeout(300); const y = await p.$('#overlayRoot #yes'); if (y) { await y.click(); await p.waitForTimeout(300); }
    // let the human play a move so bots start animating, then quit in the middle of their animations
    for (let i = 0; i < 60; i++) { const busy = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return L.R.busy() && st.players[st.turn].bot; }); if (busy) break; await p.waitForTimeout(100); }
    await p.click('#menuBtn'); await p.waitForTimeout(100); await p.click('#mLeave'); await p.waitForTimeout(2500);
    await p.click('#gsContinue .gs-row .go'); await p.waitForTimeout(2000);
    await p.click('#menuBtn'); await p.waitForTimeout(100); await p.click('#mEnd'); await p.waitForTimeout(100); await p.click('#overlayRoot #yes'); await p.waitForTimeout(1500);
  }
  console.log(errs.length ? 'ERRORS\n' + errs.slice(0, 5).join('\n') : 'PASS no page errors when leaving mid-animation');
  await b.close();
})();
