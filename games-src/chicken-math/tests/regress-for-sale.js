// Regression (red first): mark birds for sale, and one pet a coop.
// Andy, Dec 21, 2026: "mark birds in our flock for sale at market ... and no more than 1 pet per coop". Before, a bird
// was sold by finding her at market and tapping her; and any number of old hens could be pets in one coop.
// The rules this test holds the game to:
//   1. { t: 'mark', ids, on } tags birds "for sale" (b.fs), anywhere, several at once; on: false takes the tag off.
//   2. At market, a "Your birds for sale" section lists the marked birds with their prices and a "Sell all marked"
//      button that sells them in one tap. Marked birds show a tag on the lot and in the flock.
//   3. One pet a coop: keeping a second old hen as a pet in a coop that has one is refused with a reason that names the
//      pet, and the card offers to move her to another coop or sell her. A pet can't move into a coop with a pet.
//   4. Old saves with two pets in one coop still load and play: both stay pets, and no new one can join them.
// node tests/regress-for-sale.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const fs = require('fs'), path = require('path');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
const A = CM.key(1, 2), B = CM.key(3, 4);

tryIt('marking', () => {
  let st = toMe(CM.newGame(801, { farms: 2, years: 3 })); const F = st.farms[0];
  const ids = F.birds.filter(b => b.s === 'h').slice(0, 2).map(b => b.id);
  const why = CM.check(st, 0, { t: 'mark', ids, on: true });
  if (why) { fail(`can't mark birds for sale: ${why}`); return; }
  st = CM.apply(st, 0, { t: 'mark', ids, on: true });
  if (!ids.every(id => st.farms[0].birds.find(b => b.id === id).fs)) fail('marked birds are not tagged for sale (b.fs)'); else ok('two birds marked for sale in one go');
  const s2 = CM.apply(st, 0, { t: 'mark', ids: [ids[0]], on: false });
  if (s2.farms[0].birds.find(b => b.id === ids[0]).fs) fail('unmarking left the tag on'); else ok('unmarked one');
});

tryIt('one pet a coop', () => {
  let st = toMe(CM.newGame(802, { farms: 2, years: 3 })); const F = st.farms[0];
  F.lot[B] = { k: 'coop', lock: 0, L: 'B', rb: 0 }; F.lot[CM.key(3, 5)] = { k: 'run', own: B, net: 0 };
  const [h1, h2] = F.birds.filter(b => b.s === 'h' && b.h === A); h1.a = CM.OLD; h2.a = CM.OLD;
  st = CM.apply(st, 0, { t: 'keep', id: h1.id });
  const why = CM.check(st, 0, { t: 'keep', id: h2.id });
  if (!why) fail('a second pet was kept in coop A'); else if (!new RegExp(h1.nm).test(why)) fail(`the refusal doesn't name the pet ${h1.nm}: "${why}"`); else ok(`refused: "${why}"`);
  // move her to coop B, then she can be a pet there
  st = CM.apply(st, 0, { t: 'move', ids: [h2.id], to: B });
  if (CM.check(st, 0, { t: 'keep', id: h2.id })) fail(`in coop B (no pet) she still can't be kept: ${CM.check(st, 0, { t: 'keep', id: h2.id })}`); else ok('moved to coop B, she can be a pet there');
  st = CM.apply(st, 0, { t: 'keep', id: h2.id });
  const mv = CM.check(st, 0, { t: 'move', ids: [h2.id], to: A });
  if (!mv) fail('a pet moved into a coop that has a pet'); else ok(`a pet can't move in with a pet: "${mv}"`);
});

tryIt('old saves with two pets', () => {
  const dir = process.env.OLDSAVES || '/tmp/claude-0/s/118322035987/scratchpad/oldsaves';
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.json$/.test(f)) : [];
  if (!files.length) { fail(`no old saves in ${dir}`); return; }
  for (const f of files) {
    let st = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).st;
    const F = st.farms[0], pets = F.birds.filter(b => b.pet);
    let n = 0; const t0 = st.t;
    while (!st.over && st.t < t0 + 3 && n++ < 6000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
    const still = st.farms[0].birds.filter(b => b.pet && pets.some(x => x.id === b.id));
    ok(`${f}: played on to season ${st.t}; ${still.length} of the ${pets.length} old pets still pets (and alive)`);
    const third = st.farms[0].birds.find(b => CM.stageOf(b) === 'old' && !b.pet && still.length && b.h === still[0].h);
    if (third && !CM.check(st, 0, { t: 'keep', id: third.id })) fail(`${f}: a third pet could join a coop with two`);
  }
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    const id = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.s === 'h').id);
    await pg.locator(`#main svg [data-a="bird"][data-id="${id}"]`).first().click({ force: true }); await pg.waitForTimeout(150);
    if (!(await pw.press(pg, `#sheet [data-a="mark"][data-id="${id}"]`, mobile))) fail(`${tag}: a bird's card has no "For sale at market" toggle`);
    const on = await pg.evaluate(id => !!CM_UI.S.st.farms[0].birds.find(b => b.id === id).fs, id);
    if (!on) fail(`${tag}: the toggle didn't mark her`); else ok(`${tag}: marked from her card`);
    await pw.press(pg, '#sheet [data-a="close"]', mobile);
    if (!(await pg.$('#main svg .forsale'))) fail(`${tag}: no for-sale tag on the lot`); else ok(`${tag}: tag on the lot`);
    await pg.screenshot({ path: `${shots}/forsale-${tag}-lot.png` });
    await pw.press(pg, '[data-a="tab"][data-tab="flock"]', mobile);
    if (!/for sale/i.test(await pw.text(pg, '#main'))) fail(`${tag}: the flock list doesn't show the tag`);
    await pw.press(pg, '[data-a="tab"][data-tab="market"]', mobile); await pw.press(pg, '#main [data-a="go"]', mobile);
    const sec = await pg.$('#main .forsale');
    if (!sec) fail(`${tag}: no "Your birds for sale" section at market`);
    else {
      await sec.scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${shots}/forsale-${tag}-market.png` });
      const before = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.length);
      if (!(await pw.press(pg, '#main [data-a="sellMarked"]', mobile))) fail(`${tag}: no "Sell all marked" button`);
      const after = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.length);
      if (after !== before - 1) fail(`${tag}: "Sell all marked" sold ${before - after} birds`); else ok(`${tag}: sold the marked bird in one tap`);
    }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  // an old save with two pets in one coop loads in the page and plays on
  const errs = [], pg = await pw.page(br, 390, 844, true, errs);
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
  const save = fs.readFileSync(path.join(process.env.OLDSAVES || '/tmp/claude-0/s/118322035987/scratchpad/oldsaves', 'old-t6.json'), 'utf8');
  await pg.evaluate(s => { GameSave.saveLocal(JSON.parse(s), { label: 'old', detail: 'old' }); }, save);
  await pg.reload(); await pg.waitForTimeout(300);
  const cont = await pg.$('#contHere button');
  if (!cont) fail('the old save shows no Continue');
  else { await cont.click(); await pw.toMyTurn(pg); await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await pw.toMyTurn(pg); const t = await pg.evaluate(() => CM_UI.S.st.t); if (t < 7) fail(`the old save didn't play on (season ${t})`); else ok(`the old save with two pets in a coop loads and plays on to season ${t}`); }
  if (errs.length) fail(`old save: page errors: ${errs.slice(0, 3).join(' | ')}`);
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-for-sale: ${fails.length} failed` : 'regress-for-sale: all passed');
  process.exit(fails.length ? 1 : 0);
})();
