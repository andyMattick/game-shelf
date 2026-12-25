// Save and continue: node tests/save-test.js. Kills the page with no warning, comes back, and does it again with the newest save damaged.
const { chromium } = require('playwright'), path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const ctx = await b.newContext(), open = async q => { const p = await ctx.newPage(); p.on('pageerror', e => bad.push(e.message)); await p.goto(URL + (q || '')); await p.waitForTimeout(300); return p; };
  const at = p => p.evaluate(() => { const s = StickPilot.state; return [s.cash, s.flights, s.level, s.plane, s.pilot].join(); });
  let p = await open(); ok(!await p.$('#gsContinue:not([hidden])'), 'a new player sees no Continue');
  await p.evaluate(() => { StickPilot.state = { exam: 3, flights: 12, fares: 9, level: 3, plane: 1, cash: 1234, pilot: 'Peg Wick' }; StickPilot.hangar(); }); await p.waitForTimeout(600); const was = await at(p);
  await p.evaluate(() => { addEventListener('pagehide', e => e.stopImmediatePropagation(), true); }); await p.close();
  p = await open(); ok(await p.isVisible('#gsContinue .go'), 'Continue shows after the page died'); await p.click('#gsContinue .go'); ok(await at(p) === was && await p.$('[data-tab=jobs]'), 'Continue brings the company back to the hangar'); await p.close();
  p = await open('?resume=1'); ok(await p.$('[data-tab=jobs]') && await at(p) === was, 'the shelf\'s Continue link goes straight in');
  await p.evaluate(() => { const k = 'arcade:save:sp', v = localStorage[k]; localStorage['arcade:savebak:sp:0'] = v; localStorage[k] = v.slice(0, 90); }); await p.close();
  p = await open(); await p.click('#gsContinue .go'); ok(await at(p) === was, 'a damaged save falls back to the backup');
  // mid-flight: leaving puts you back before takeoff
  await p.evaluate(() => { const G = StickPilot; G.begin({ from: 1, to: 2, wx: G.weather('breezy', 1, 2), job: { who: 'X', type: 'nervous', to: 2, pay: 1, limit: 99 } }); }); await p.click('#pause'); await p.click('#gsQuit'); await p.click('#gsContinue .go'); ok(await at(p) === was, 'leaving a flight keeps the company as it was before takeoff');
  // the bank closes the company: one line for the score pad, and no Continue for a dead company (pawned: a plane bought earlier has already bought it out once)
  await p.evaluate(() => { window.got = []; addEventListener('arcade:result', e => got.push(e.detail)); StickPilot.state = { exam: 3, flights: 12, fares: 2, pawned: 1, cash: -990, eng: 20, gear: 90, frame: 90 }; StickPilot.hangar(); }); await p.click('[data-tab=shop]'); await p.click('[data-fix=eng]');
  const got = await p.evaluate(() => got); ok(got.length === 1 && got[0].game === 'stick-pilot' && got[0].players[0].won === false && got[0].players[0].score === 2, 'a closed company is written to the score pad once');
  await p.waitForTimeout(500); await p.close(); p = await open(); ok(!await p.$('#gsContinue:not([hidden])'), 'a closed company is not offered again');
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS save'); process.exit(bad.length ? 1 : 0);
})();
