// Regression (red first): reminders that stay on screen.
// Andy, Dec 21, 2026: "I like the reminders at the beginning of the season, but once they disappear, I can't remember
// what they are." The morning card was shown once and gone; toasts faded after about 3 seconds, one at a time.
// The rules this test holds the game to:
//   1. The engine lists the season's to-dos for a farm (CM.reminders): a broody hen with an empty nest, feed short for
//      tonight, a ground predator that would get in tonight, chicks that could go to chick school, a muddy pond, a hen
//      who stopped laying, a sprung trap. Each says where to go (a bird, a tile or a tab), and drops off once it is done.
//   2. On screen: a to-do row under the threats. Each line taps to its bird, tile or tab; a line that is done stays,
//      ticked, for the rest of the season. It fits a 390px phone (no sideways scroll, 40px targets).
//   3. A "This morning" button reopens this season's morning report at any time in the season.
//   4. A "Just now" list keeps the last messages (toasts), one tap away.
// node tests/regress-reminders.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
const A = CM.key(1, 2);

tryIt('the engine list', () => {
  if (typeof CM.reminders !== 'function') { fail('no CM.reminders(st, F): the game keeps no list of the season\'s to-dos'); return; }
  let st = toMe(CM.newGame(501, { farms: 2, years: 3 }));
  const F = st.farms[0];
  // a broody hen with an empty nest, and fertile eggs to give her
  const hen = F.birds.find(b => b.s === 'h' && b.a >= 2 && b.a < CM.OLD); hen.br = 1; hen.sit = 0;
  // short of feed
  F.feed = 0;
  // a fox tonight, coming straight at the open coop (column 3; an old save's forecast, which still plays)
  F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; F.dens = [];
  // chicks in a brooder, a chick school, a sprung trap, a muddy pond with a duck, an old hen
  F.lot[CM.key(0, 0)] = { k: 'brooder', lock: 0 }; F.lot[CM.key(0, 1)] = { k: 'school' };
  F.lot[CM.key(0, 4)] = { k: 'trap', armed: 0 }; F.lot[CM.key(0, 5)] = { k: 'pond', mud: 1 };
  for (let i = 0; i < 3; i++) { st.nid++; F.birds.push({ id: st.nid, nm: 'Kid' + i, b: 'red', s: 'c', a: 0, h: CM.key(0, 0), c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came']], eg: 0, rb: [], pt: -9 }); }
  st.nid++; F.birds.push({ id: st.nid, nm: 'Puddles', b: 'duck', s: 'h', a: 3, h: CM.key(0, 5), c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came']], eg: 0, rb: [], pt: -9 });
  const old = F.birds.find(b => b.s === 'h' && b !== hen); old.a = CM.OLD;
  const list = CM.reminders(st, F);
  const has = (re, what) => { const x = list.find(r => re.test(r.id)); if (!x) fail(`no to-do for ${what} (ids: ${list.map(r => r.id).join(', ')})`); else ok(`to-do: "${x.txt}"`); return x; };
  const b = has(/^broody/, 'a broody hen with an empty nest');
  if (b && !(b.go && b.go.bird === hen.id)) fail('the broody to-do doesn\'t lead to her card');
  const f = has(/^feed/, 'feed short for tonight'); if (f && !/0 of \d/.test(f.txt)) fail(`the feed to-do doesn't say how many bags: "${f.txt}"`);
  if (f && !(f.go && f.go.tab === 'market')) fail('the feed to-do doesn\'t lead to the market');
  const p = has(/^pred/, 'a fox that would get in tonight'); if (p && (!/north field/i.test(p.txt) || /\bcol(umn)?s?\b/i.test(p.txt))) fail(`the predator to-do should name the side it comes from (the north field), never a column: "${p.txt}"`);
  const sc = has(/^school/, 'chicks that could go to chick school'); if (sc && !/3 chicks/.test(sc.txt)) fail(`the school to-do doesn't count the chicks: "${sc.txt}"`);
  if (sc && !(sc.go && sc.go.tile === CM.key(0, 1))) fail('the school to-do doesn\'t lead to the school');
  has(/^mud/, 'a muddy pond'); has(/^old/, 'a hen who stopped laying'); has(/^trap/, 'a sprung trap');
  // done: give her eggs, buy... a to-do drops off when it is done
  const lot = CM.eggLots(F)[0];
  const s2 = CM.apply(st, 0, { t: 'sit', id: hen.id, n: Math.min(4, lot.n), lot: lot.key });
  if (CM.reminders(s2, s2.farms[0]).some(r => /^broody/.test(r.id))) fail('the broody to-do stays after she was given eggs'); else ok('the broody to-do drops off once she sits on eggs');
  const s3 = CM.apply(s2, 0, { t: 'up', k: 'reset', at: CM.key(0, 4) });
  if (CM.reminders(s3, s3.farms[0]).some(r => /^trap/.test(r.id))) fail('the trap to-do stays after the reset'); else ok('the trap to-do drops off once it is reset');
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found (NODE_PATH=$(npm root -g))'); return; }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start: ${e.message}`); continue; }
    // a broody hen and a short of feed farm, so the list has something
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; const hen = F.birds.find(b => b.s === 'h' && b.a >= 2 && b.a < CM.OLD); hen.br = 1; hen.sit = 0; F.feed = 0; CM_UI.render(); });
    const todo = await pg.$('#sub .todo');
    if (!todo) fail(`${tag}: no to-do row under the threats`);
    else {
      await pw.press(pg, '#sub [data-a="todoOpen"]', mobile);
      const items = await pg.$$('#sub [data-a="todo"]');
      if (items.length < 2) fail(`${tag}: the to-do list shows ${items.length} lines (broody hen and feed expected)`);
      else ok(`${tag}: to-do lines: ${(await pw.text(pg, '#sub .todo')).replace(/\s+/g, ' ').slice(0, 120)}`);
      await pg.screenshot({ path: `${shots}/reminders-${tag}-todo.png` });
      // the broody line opens her card
      const brood = await pg.$('#sub [data-a="todo"][data-id^="broody"]');
      if (!brood) fail(`${tag}: no broody line`);
      else { if (mobile) await brood.tap(); else await brood.click(); await pg.waitForTimeout(150); if (!(await pg.$('#sheet:not([hidden]) [data-a="sit"]'))) fail(`${tag}: the broody line didn't open her card with the egg picker`); else ok(`${tag}: the broody line opens her card`); }
      // give her eggs: the line stays, ticked
      await pw.press(pg, '#sheet [data-a="sit"]', mobile); await pw.press(pg, '#sheet [data-a="close"]', mobile);
      const done = await pg.$('#sub .todo [data-id^="broody"].done');
      if (!done) fail(`${tag}: after giving her eggs, the broody line isn't ticked off (it should stay, ticked, for the season)`); else ok(`${tag}: the broody line is ticked once done`);
      const lay = await pw.layout(pg, '#sub');
      if (lay.over) fail(`${tag}: the screen scrolls sideways with the to-do row`);
      if (lay.small.length) fail(`${tag}: small tap targets in the to-do row: ${JSON.stringify(lay.small)}`);
    }
    // This morning
    const morn = await pg.$('[data-a="morning"]');
    if (!morn) fail(`${tag}: no "This morning" button`);
    else { await pw.press(pg, '[data-a="morning"]', mobile); const t = await pw.text(pg, '#sheet'); if (!/eggs laid|Welcome|in the tin/i.test(t)) fail(`${tag}: "This morning" didn't reopen the morning report: "${t.slice(0, 80)}"`); else ok(`${tag}: "This morning" reopens the report`); await pg.screenshot({ path: `${shots}/reminders-${tag}-morning.png` }); await pw.press(pg, '#sheet [data-a="close"]', mobile); }
    // Just now: do something that makes a toast, then find it in the list
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; CM_UI.act({ t: 'pet', id: F.birds.find(b => b.s === 'r').id }); });
    await pg.waitForTimeout(3600);
    const rec = await pg.$('[data-a="recent"]');
    if (!rec) fail(`${tag}: no "Just now" button`);
    else { await pw.press(pg, '[data-a="recent"]', mobile); const t = await pw.text(pg, '#sheet'); if (!/spent some time with/i.test(t)) fail(`${tag}: "Just now" doesn't list the last message: "${t.slice(0, 80)}"`); else ok(`${tag}: "Just now" keeps the last messages`); await pg.screenshot({ path: `${shots}/reminders-${tag}-justnow.png` }); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-reminders: ${fails.length} failed` : 'regress-reminders: all passed');
  process.exit(fails.length ? 1 : 0);
})();
