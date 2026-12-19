// Colony smoke test on a phone (390x664, touch): title, pick a faction, the guided first round by tapping only,
// a full round played as a person would (build, post, send people to a mission on the map), the sheets open, every
// visible button is 44 px or more, and no page errors.  python3 -m http.server 8811 (in games-src), then
//   NODE_PATH=/opt/npm-tools/node_modules node tests/smoke.js
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html?seed=77'); await p.evaluate(() => localStorage.clear()); await p.reload(); await sleep(400);
  await p.tap('#tFac [data-f="warrens"]'); await p.tap('#tFac [data-f="midsole"]');
  await p.tap('#tNew'); await sleep(300);
  ok(/You are The Midsole/.test(await p.textContent('#mbox')), 'a new colony opens with who you are');
  await p.tap('#mOk'); await sleep(300);
  const tap = async sel => { for (let i = 0; i < 3; i++) { const el = await p.$(sel); if (!el) return false; try { await el.tap({ timeout: 3000 }); return true; } catch (e) { await sleep(150); } } return false; };
  let sent = false, built = false, guides = 0, small = new Set(), whoAlways = true;
  for (let i = 0; i < 400; i++) {
    const s = await p.evaluate(() => { const U = window.__cy; return { round: U.st.round, modal: !!U.modal, card: !!(U.beat && U.beat.card), step: U.st.step.k, mine: U.st.step.who === U.st.player, who: !!document.querySelector('#now .who') }; });
    if (s.round >= 2) break;
    if (!s.who) whoAlways = false;
    for (const t of await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)).map(b => b.id || b.className))) small.add(t);
    if (s.modal) { if (!(await tap('#mOk:not([disabled])'))) await sleep(300); continue; }
    if (s.card) { if (!(await tap('#bOk:not([disabled])'))) await sleep(300); continue; }
    if (await p.$('#gNext')) { guides++; await tap('#gNext'); continue; }
    if (!s.mine) { await sleep(250); continue; }
    if (s.step === 'build') { if (!built && await tap('[data-a*="\\"build\\""]:not([disabled])')) { built = true; continue; } await tap('[data-a*="buildDone"]'); continue; }
    if (s.step === 'post') { await tap('[data-a*="\\"post\\""]') || await tap('[data-a*="ready"]'); continue; }
    if (s.step === 'place') {
      if (!sent && await tap('#marks .tag.live')) { await sleep(200); ok(/Send \d+ to/.test(await p.textContent('#sendBtn')), 'tapping a glowing site on the map offers a Send button, above the fold'); const r = await (await p.$('#sendBtn')).boundingBox(); ok(r.y + r.height <= 664, 'the Send button is on screen without scrolling'); await tap('#sendBtn'); sent = true; continue; }
      await tap('#passBtn'); continue;
    }
    await tap('#pbody [data-a]:not([disabled])');
  }
  ok(guides >= 3, `the guided first round explained the steps it did not ask of you (${guides} notes)`);
  ok(built, 'as Architect you built something'); ok(sent, 'you sent people to a mission from the map');
  ok(await p.evaluate(() => window.__cy.st.round >= 2), 'round 1 finished');
  ok(whoAlways, 'the panel always says whose step it is');
  for (let i = 0; i < 12 && await p.evaluate(() => !!window.__cy.modal); i++) { await tap('#mOk:not([disabled])') || await p.waitForTimeout(300); }
  await p.evaluate(() => { window.__cy.fast = true; });
  await tap('#facs [data-f="crown"]'); await sleep(200); ok(/How influence is earned/.test(await p.textContent('#mbox')), 'a faction chip opens its influence sheet'); await tap('#shOk');
  for (let i = 0; i < 12 && await p.evaluate(() => !!window.__cy.modal); i++) { await tap('#mOk:not([disabled])') || await p.waitForTimeout(300); }
  await tap('#colonyBtn'); await sleep(200); ok(/The colony/.test(await p.textContent('#mbox')), 'the Colony button opens the colony sheet'); await tap('#shOk');
  for (let i = 0; i < 12 && await p.evaluate(() => !!window.__cy.modal); i++) { await tap('#mOk:not([disabled])') || await p.waitForTimeout(300); }
  await tap('#aeth'); await sleep(200); ok(/Aether/.test(await p.textContent('#mbox')), 'the Aether gauge explains itself'); await tap('#shOk');
  for (let i = 0; i < 12 && await p.evaluate(() => !!window.__cy.modal); i++) { await tap('#mOk:not([disabled])') || await p.waitForTimeout(300); }
  await tap('#menuBtn'); await tap('#mStack'); await sleep(200); ok(/The stack underneath/.test(await p.textContent('#mbox')), 'the stack underneath is one tap from the menu'); await tap('#shOk');
  ok(small.size === 0, 'every visible button is at least 44 px' + (small.size ? ': ' + [...small].join(', ') : ''));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
  await b.close();
})();
