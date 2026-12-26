// The game explains itself: How to play, the first-game tour, the 💡 advice line, tonight's predator marked on the
// lot, reasons on blocked buttons, building choices that say what they do, a bird's card with her story, a threat
// card that says what stops it, and the season's bills naming who pays for a skipped one. node tests/explain.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload();
  let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  await pg.tap('[data-a="help"]'); ok(await pg.$('#sheet h2:has-text("How to play")'), 'How to play opens from the title'); await pg.tap('#sheet [data-a="close"]');
  await pg.tap('[data-a="setup"]'); await pg.tap('[data-a="begin"]');
  ok(await pg.$('#big:not([hidden]) .bigcard'), 'the first morning card welcomes you to the farm');
  // 2026-12-25: the first card says how you win, and the tour no longer starts by itself over the lot (a first-time
  // player's taps went to it; tests/regress-goal-rivals.js). It is one tap away in the menu, and starts with the goal.
  ok(/win/i.test(await pg.textContent('#big .bigcard')), 'the first morning card says how you win');
  for (let i = 0; i < 100 && await pg.$('#big:not([hidden])'); i++) { if (await pg.$('#big:not([hidden]) [data-a="next"]')) await pg.tap('#big [data-a="next"]'); await pg.waitForTimeout(60); }
  await pg.tap('[data-a="menu"]'); await pg.tap('#sheet [data-a="tour"]');
  ok(await pg.$('#coach:not([hidden]) .coachbox'), 'the tour opens from the menu');
  ok(/win/i.test(await pg.textContent('#coach .coachbox')), 'the tour starts with how you win');
  let steps = 0; while (await pg.$('#coach:not([hidden])') && steps < 10) { await pg.tap('#coach [data-a="tourNext"]'); steps++; }
  ok(steps === 5, `the tour has 5 steps (${steps})`);
  // 2026-12-25: in a first game one first-game note stands in for the 💡 line unless the line is a warning for tonight
  // (the two together took the top third of a phone). So: a 💡 line or a note, with something to say.
  const adv = await pg.textContent('#sub .advice, #sub .gnote'); ok(adv.trim().length > 10, 'advice line or first-game note: ' + adv.trim().slice(0, 80));
  ok(await pg.$('#sub .tchip'), 'threat chips list what is coming and when');
  // tonight's ground predator marked on the lot (force a fox forecast if tonight is quiet)
  await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; CM_UI.render(); });
  const mark = await pg.$$eval('#main svg .track text', xs => xs.map(x => x.textContent));
  ok(mark.some(t => /OPEN|FENCE|SAFE|LOCKED|TRAP/.test(t)), 'tonight\'s fox is marked on the lot: ' + mark.join(', '));
  // 2026-12-26: a first-game note stands in for the 💡 line, so the notes are read first ("Got it"). And the fox is named
  // once above the farm: by the to-do bar when it leads with the fox (the 💡 line is then only what to do), else by the 💡 line.
  for (let i = 0; i < 6 && await pg.$('.gnote [data-a="guideOk"]'); i++) { await pg.tap('.gnote [data-a="guideOk"]'); await pg.waitForTimeout(150); }
  const hint = (await pg.textContent('.advice')).trim(), bar = (await pg.textContent('.todohead')).trim();
  ok(/fox/i.test(hint + ' ' + bar) && /fence|trap|lock|watch|kennel/i.test(hint), 'the advice says how to stop tonight\'s fox: ' + hint.slice(0, 90) + ' (to-do bar: ' + bar.slice(0, 50) + ')');
  await pg.tap('#sub [data-a="threatI"]:not([data-all])'); ok(await pg.$('#sheet p:has-text("What stops it")'), 'a threat card says what stops it'); await pg.tap('#sheet [data-a="close"]');
  // building choices explain themselves
  await pg.tap('#main svg [data-a="tile"][data-k="4,0"]');
  const opts = await pg.$$eval('#sheet .opt small', xs => xs.length); ok(opts >= 6, `an empty square lists what you can build, with what each does (${opts})`); await pg.tap('#sheet [data-a="close"]');
  // a bird's card: name, hearts, quirk, story; after three visits the fourth is blocked and says why
  const ids = await pg.$$eval('#main svg [data-a="bird"]', els => [...new Set(els.map(e => e.dataset.id))]);
  for (let i = 0; i < 3; i++) await pg.evaluate(id => CM_UI.act({ t: 'pet', id: +id }), ids[i]);
  await pg.evaluate(id => { CM_UI.U.sheet = null; document.querySelector(`#main svg [data-a="bird"][data-id="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })); }, ids[3]);
  ok(await pg.$('#sheet .bcard .hearts') && await pg.$('#sheet .quirk') && await pg.$('#sheet .life li'), 'a bird card shows her hearts, her quirk and her story');
  const why = await pg.$$eval('#sheet .why', xs => xs.map(x => x.textContent));
  ok(why.length > 0, `blocked buttons say why: ${why[0] || ''}`); await pg.tap('#sheet [data-a="close"]');
  // the bills
  await pg.tap('[data-a="end"]');
  const bills = await pg.$$eval('#sheet .bill', xs => xs.length);
  await pg.tap('#sheet .bill');
  const skipTxt = await pg.textContent('#sheet .bill.off small').catch(() => '');
  ok(bills >= 2 && skipTxt.length > 5, `ending the season lists the bills, and says what skipping one costs: ${skipTxt.trim().slice(0, 80)}`);
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
