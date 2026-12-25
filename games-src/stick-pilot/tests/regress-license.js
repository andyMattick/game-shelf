// node tests/regress-license.js: keys on the keyboard, a license that is kept, pay for each skill, and a sound replacement plane after a crash.
const { chromium } = require('playwright'), path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => bad.push(e.message)); await p.goto(URL); await p.waitForTimeout(300); return p; };
  const text = p => p.innerText('#panel'), cash = p => p.evaluate(() => StickPilot.state.cash);
  const end = (p, over) => p.evaluate(o => { StickPilot.flight.over = o; StickPilot.finish(); }, over); // end the flight in the air this way
  let p = await open(); ok(/\$500/.test(await text(p)), 'the first screen says what passing pays');
  await p.click('#b1'); ok(/\$100/.test(await text(p)), 'the first test says what it pays'); await p.click('#b1'); await p.waitForTimeout(200);
  for (const [key, k] of [['a', 'up'], ['d', 'down'], ['w', 'more'], ['s', 'less'], ['ArrowUp', 'up'], ['ArrowDown', 'down']]) {
    await p.keyboard.down(key); const on = await p.evaluate(k => StickPilot.keys[k] === 1 && document.querySelector(`[data-k=${k}]`).classList.contains('on') && Object.values(StickPilot.keys).reduce((a, v) => a + v) === 1, k);
    await p.keyboard.up(key); ok(on && await p.evaluate(k => StickPilot.keys[k] === 0, k), `${key} holds and lets go of "${k}", and its button lights up`);
  }
  ok(await p.evaluate(() => ['up', 'down', 'more', 'less'].map(k => document.querySelector(`[data-k=${k}] small`).textContent).join('')) === 'ADWS', 'the buttons on screen name their keys');
  await end(p, { fail: 'x' }); ok(await cash(p) === 600, 'failing pays nothing');
  await p.click('#b1'); await p.click('#b1'); await end(p, { pass: 1 }); ok(await cash(p) === 700 && /\$100/.test(await text(p)), 'test 1 pays $100');
  // a skill passed is kept, even in a new company
  await p.close(); p = await open(); await p.click('#b1'); await p.click('#b1'); ok(/test 2 of 3/i.test(await text(p)) && await cash(p) === 700, 'a new company goes on from test 2 and keeps the pay for test 1');
  await p.click('#b1'); await end(p, { pass: 1 }); await p.click('#b1'); await p.click('#b1'); await end(p, { pass: 1 }); ok(await cash(p) === 1100 && /\$250/.test(await text(p)), 'all three pay $500 in total'); await p.click('#b1');
  ok(await p.$('[data-tab=jobs]'), 'then the hangar');
  // the bank closes the company: no test again
  await p.evaluate(() => { Object.assign(StickPilot.state, { cash: -990, eng: 20, flights: 3 }); StickPilot.hangar(); }); await p.click('[data-tab=shop]'); await p.click('[data-fix=eng]'); await p.click('#b1');
  ok(await p.$('[data-tab=jobs]') && await cash(p) === 1100, 'after the bank closes a company, the next one starts in the hangar with the same money'); await p.close();
  p = await open(); ok(await p.isVisible('#gsContinue .go'), 'the new company is saved before its first flight'); await p.click('#b1'); await p.click('#b1'); ok(await p.$('[data-tab=jobs]'), 'Start a new company skips the test for a licensed player');
  // a crash: the replacement is sound, whatever state the old one was in, and nothing is hidden in it
  for (const plane of [0]) { // a plane you bought becomes a wreck instead: regress-hangar.js
    await p.evaluate(K => { StickPilot.state = { exam: 3, flights: 9, fares: 9, level: 3, cash: 3000, plane: K, eng: 20, gear: 20, frame: 20, insp: 1, grounded: true, bugs: [{ p: 'prop', c: 'nick', skip: '' }] }; const G = StickPilot; G.begin({ from: 1, to: 2, wx: G.weather('breezy', 1, 2), job: { who: 'X', type: 'nervous', to: 2, pay: 100, limit: 99, party: 0 } }); }, plane);
    await end(p, { kind: 'crash', cause: 'hit a cow', dead: false, pd: false }); ok(/working order/.test(await text(p)), 'the crash report says the replacement is in working order'); await p.click('#b1');
    ok(await p.evaluate(K => { const s = StickPilot.state; return s.plane === K && s.eng === 100 && s.gear === 100 && s.frame === 100 && !s.bugs.length && !s.grounded && s.insp >= 4; }, plane) && await p.$('[data-tab=jobs]'), `plane ${plane}: the replacement needs no repairs, and no inspection is waiting`);
  }
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS license'); process.exit(bad.length ? 1 : 0);
})();
