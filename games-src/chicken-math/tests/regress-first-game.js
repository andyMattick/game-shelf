// Regression (red first): a first game that doesn't show everything at once.
// Andy, Dec 21, 2026: the game should not hit a new player with everything at once; introduce things over the first
// two seasons. Spring of year 1 is the lot, feeding, collecting eggs, time with the birds and the market's basics;
// the fair, chick school, hired help, the price board and the rest are pointed out later, when they matter.
// The rules this test holds the game to:
//   1. Spring of year 1 in a first game shows at most WORDS words and DO distinct things to do (data-a actions) on the
//      Lot and Market screens, counting the first morning card, the tour and the guide notes. Before this change it
//      was 536 to 563 words (the forecast's words vary) and 15 things, measured with this same count.
//   2. Guide notes come one at a time (never two on screen), each with "Got it".
//   3. Later features are pointed out when they matter: the fair in Summer of year 1, chick school when there are
//      chicks, hired help (its button shows from Summer of year 1), the price board on a later market visit.
//   4. Guidance can be turned off (menu): then no notes, and nothing held back (the hired-help button shows in Spring).
//      A player who has played before (the tour seen) gets no notes and everything shown.
// node tests/regress-first-game.js [url]
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8891/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/fair';
const WORDS = 420, DO = 13;
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const words = s => (String(s).match(/[A-Za-z0-9$'’]+/g) || []).length;

async function firstGame(pg) {
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload();
  await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(300);
}
// read and dismiss the guide notes on screen, one at a time; how many were ever on screen at once
async function readNotes(pg, max, shot) {
  const got = []; let most = 0;
  for (let i = 0; i < (max || 8); i++) {
    const n = await pg.$$eval('.gnote', xs => xs.filter(x => x.offsetParent).map(x => x.innerText.trim()));
    most = Math.max(most, n.length);
    if (!n.length) break;
    got.push(n[0]);
    if (shot && i === 0) await pg.screenshot({ path: shot });
    const b = await pg.$('.gnote [data-a="guideOk"]'); if (!b) break;
    await b.click(); await pg.waitForTimeout(80);
  }
  return { got, most };
}
// on to a later season: the bots play every farm, mine too, then the screen shows it on my turn
async function advance(pg, t, extra) {
  await pg.evaluate(([t, extra]) => {
    let st = CM_UI.S.st, n = 0;
    while (!st.over && n++ < 8000 && !(st.t >= t && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
    if (extra === 'chick') { const F = st.farms[0], m = F.birds.find(b => b.s === 'h'); F.birds.push(Object.assign(JSON.parse(JSON.stringify(m)), { id: 9001, nm: 'Pip', s: 'c', a: 0, sx: null })); }
    CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render();
  }, [t, extra || '']);
  await pg.waitForTimeout(150);
}
const acts = pg => pg.evaluate(() => [...document.querySelectorAll('#app [data-a]')].filter(e => e.offsetParent || e.closest('svg')).map(e => e.dataset.a));
const screenText = pg => pg.evaluate(() => ['#top', '#sub', '#main', '#endbar', '#nav'].map(s => document.querySelector(s).innerText).join(' '));

(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); process.exit(1); }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await firstGame(pg);
    const W = { morning: words(await pw.text(pg, '#big')), tour: 0, notes: 0, lot: 0, market: 0 };
    for (let i = 0; i < 100 && !(await pg.$('#coach:not([hidden])')); i++) { if (await pg.$('#big:not([hidden]) [data-a="next"]')) await pg.click('#big [data-a="next"]'); await pg.waitForTimeout(60); }
    let steps = 0;
    while (await pg.$('#coach:not([hidden])') && steps < 12) { if (steps === 0) await pg.screenshot({ path: `${SHOTS}/first-tour-${tag}.png` }); W.tour += words(await pw.text(pg, '#coach .coachbox p')); await pg.click('#coach [data-a="tourNext"]'); steps++; }
    const spring = await readNotes(pg, 8, `${SHOTS}/first-spring-note-${tag}.png`);
    W.notes = spring.got.reduce((s, x) => s + words(x), 0);
    const things = new Set(await acts(pg));
    W.lot = words(await screenText(pg));
    const helpSpring = await pg.$('#main [data-a="helpers"]');
    await pg.screenshot({ path: `${SHOTS}/first-spring-lot-${tag}.png` });
    await pg.click('#nav [data-tab="market"]'); await pg.waitForTimeout(150);
    const mk = await readNotes(pg, 4);
    W.notes += mk.got.reduce((s, x) => s + words(x), 0);
    W.market = words(await pw.text(pg, '#main'));
    (await acts(pg)).forEach(a => things.add(a));
    const total = Object.values(W).reduce((a, b) => a + b, 0);
    ok(`${tag}: Spring Y1: ${total} words (${JSON.stringify(W)}), ${things.size} things to do (${[...things].join(',')}), tour ${steps} steps, notes: ${spring.got.concat(mk.got).map(x => x.slice(0, 40)).join(' | ')}`);
    if (total > WORDS) fail(`${tag}: Spring Y1 shows ${total} words, over ${WORDS}`);
    if (things.size > DO) fail(`${tag}: Spring Y1 shows ${things.size} things to do, over ${DO}`);
    if (!spring.got.length) fail(`${tag}: no guide note in Spring Y1`);
    if (Math.max(spring.most, mk.most) > 1) fail(`${tag}: ${Math.max(spring.most, mk.most)} guide notes on screen at once`);
    if (helpSpring) fail(`${tag}: hired help is pointed out in Spring Y1 of a first game`);
    await pg.click('#nav [data-tab="lot"]');
    // Summer Y1: the fair, hired help
    await advance(pg, 1);
    const summer = await readNotes(pg, 8, `${SHOTS}/first-summer-note-${tag}.png`);
    if (!summer.got.some(x => /fair/i.test(x))) fail(`${tag}: no note about the fair in Summer Y1: ${JSON.stringify(summer.got)}`); else ok(`${tag}: Summer Y1 notes: ${summer.got.map(x => x.slice(0, 50)).join(' | ')}`);
    if (summer.most > 1) fail(`${tag}: ${summer.most} notes at once in Summer`);
    if (!(await pg.$('#main [data-a="helpers"]'))) fail(`${tag}: the hired-help button is still held back in Summer Y1`);
    // the price board, on the market tab in Summer
    await pg.click('#nav [data-tab="market"]'); await pg.waitForTimeout(150);
    const mk2 = await readNotes(pg, 4);
    await pg.click('#nav [data-tab="lot"]');
    // chicks: chick school
    await advance(pg, 2, 'chick');
    const fall = await readNotes(pg, 8, `${SHOTS}/first-fall-note-${tag}.png`);
    const later = summer.got.concat(mk2.got, fall.got);
    if (!later.some(x => /chick school/i.test(x))) fail(`${tag}: chick school isn't pointed out when there are chicks: ${JSON.stringify(fall.got)}`);
    if (!later.some(x => /hired help|help/i.test(x))) fail(`${tag}: hired help is never pointed out`);
    if (!later.some(x => /price/i.test(x))) fail(`${tag}: the price board is never pointed out`);
    ok(`${tag}: later notes: ${later.map(x => x.slice(0, 40)).join(' | ')}`);
    // guidance off: nothing held back, no notes
    await firstGame(pg);
    for (let i = 0; i < 100 && !(await pg.$('#coach:not([hidden])')); i++) { if (await pg.$('#big:not([hidden]) [data-a="next"]')) await pg.click('#big [data-a="next"]'); await pg.waitForTimeout(60); }
    if (await pg.$('#coach [data-a="tourEnd"]')) await pg.click('#coach [data-a="tourEnd"]');
    await pg.click('[data-a="menu"]'); await pg.waitForTimeout(100);
    const off = await pg.$('#sheet [data-a="guide"]');
    if (!off) fail(`${tag}: no way to turn guidance off in the menu`);
    else {
      await off.click(); await pg.waitForTimeout(100);
      if (await pg.$('#sheet [data-a="close"]')) await pg.click('#sheet [data-a="close"]');
      await pg.waitForTimeout(100);
      const n = await pg.$$eval('.gnote', xs => xs.filter(x => x.offsetParent).length);
      if (n) fail(`${tag}: guidance off, but ${n} note(s) on screen`);
      if (!(await pg.$('#main [data-a="helpers"]'))) fail(`${tag}: guidance off, but hired help is still held back in Spring`);
      else ok(`${tag}: guidance off: no notes, everything shown`);
    }
    // a player who has played before: no notes, everything shown
    await pw.newFarm(pg, URL);
    const n2 = await pg.$$eval('.gnote', xs => xs.filter(x => x.offsetParent).length);
    if (n2 || !(await pg.$('#main [data-a="helpers"]'))) fail(`${tag}: a returning player gets notes (${n2}) or held-back buttons`); else ok(`${tag}: a returning player: no notes, everything shown`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
  console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed', e); process.exit(1); });
