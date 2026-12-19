// Every decision a person can face renders and can be answered by a tap: the player holds all nine Czar seats and
// plays a whole game through the screen (desktop size, fast bots), tapping the first offered choice each time.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/ui-all-seats.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html?test=1'); await p.waitForTimeout(300);
  await p.evaluate(() => { const C = window.CN.colony, st = C.newGame(321, { faction: 'warrens' }); for (const z of Object.keys(st.czars)) st.czars[z] = 'warrens'; if (st.step.k === 'slot') st.step.who = 'warrens'; window.__cy.fast = true; window.__cy.start(st, { guide: null }); });
  const kinds = new Set(); let stuck = 0, last = '';
  for (let i = 0; i < 4000; i++) {
    const s = await p.evaluate(() => { const U = window.__cy; return { over: U.ended, modal: !!U.modal || !!(U.beat && U.beat.card), k: U.st && U.st.step.k, mine: U.st && U.st.step.who === U.st.player, n: U.st && U.st.nlog }; });
    if (s.over) break;
    const sig = JSON.stringify(s); if (sig === last) stuck++; else stuck = 0; last = sig;
    if (stuck > 60) { ok(false, 'stuck at ' + sig); break; }
    if (s.modal) { await p.evaluate(() => { const b = document.querySelector('#mOk:not([disabled]),#shOk,#bOk:not([disabled])'); if (b) b.click(); }); await p.waitForTimeout(60); continue; }
    if (!s.mine) { await p.waitForTimeout(60); continue; }
    kinds.add(s.k);
    await p.evaluate(k => {
      const q = sel => document.querySelector(sel);
      if (k === 'place') { const send = q('#sendBtn:not([disabled])'); if (send) return send.click(); if (!window.__placed) { window.__placed = 1; const mk = q('#marks .tag.live'); if (mk) return mk.click(); } window.__placed = 0; return q('#passBtn').click(); }
      if (k === 'build') return (q('[data-a*="buildDone"]')).click();
      if (k === 'post') return (q('[data-a*="\\"post\\""]') || q('[data-a*="ready"]')).click();
      const b = q('#pbody [data-a]:not([disabled])'); if (b) b.click();
    }, s.k);
    await p.waitForTimeout(40);
  }
  const all = ['slot', 'wake', 'give', 'works', 'build', 'purge', 'place', 'casualty', 'reward', 'stabilize', 'laser'];
  ok(await p.evaluate(() => window.__cy.ended), 'a whole game played through the screen holding every seat');
  ok(all.every(k => kinds.has(k)), 'faced: ' + [...kinds].join(', ') + (all.filter(k => !kinds.has(k)).length ? '; never: ' + all.filter(k => !kinds.has(k)).join(', ') : ''));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join('; ') : ''));
  await b.close();
})();
