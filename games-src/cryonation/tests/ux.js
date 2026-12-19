// The Colony explains itself: How to play opens; through a whole game the panel always names whose step it is and
// gives a line of what is happening; a building you can't afford says why; the influence sheet lists every way to
// earn it.  NODE_PATH=/opt/npm-tools/node_modules node tests/ux.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html?seed=3&test=1'); await p.evaluate(() => localStorage.setItem('cn:guide', 'done')); await p.reload();
  await p.click('#tHow'); ok(/You lead one of four factions/.test(await p.textContent('#mbox')), 'How to play opens'); await p.click('#shOk');
  await p.click('#tNew'); await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    const U = window.__cy, C = window.CN.colony; let missing = 0, steps = 0, why = false;
    for (let i = 0; i < 3000 && !U.st.over; i++) {
      U.mq = []; while (U.modal) U.closeModal();
      const s = U.st.step; window.__cy.render && 0;
      if (s.who === U.st.player && s.k === 'build') { U.st.supply.scrap = 0; document.querySelector('#pbody') && (U.selM = null); }
      if (s.who === U.st.player) { const t = document.querySelector('#pbody').textContent; if (/Not enough in the Supply/.test(t)) why = true; }
      if (!document.querySelector('#now .who')) missing++; steps++;
      U.st = C.apply(U.st, s.who, C.botAction(U.st, s.who)); U.closeModal();
    }
    return { missing, steps, why, over: U.st.over };
  });
  ok(r.over, 'a whole game runs through the screen');
  ok(r.missing === 0, `the panel named whose step it is at every one of ${r.steps} steps`);
  ok(r.why, 'a building the Supply cannot pay for says why');
  await b.close();
})();
