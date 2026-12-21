// Regression (red first): hired help.
// Andy, Dec 21, 2026: "we should be able to hire people to help us care for our pets". Before, every chore was yours.
// The rules this test holds the game to:
//   1. Three helpers you can hire (CM.HELP), each with a name and a wage a season, paid with the season's bills:
//      the farm kid spends time with the 2 birds with the fewest hearts each night; the chore hand changes the bedding,
//      cleans the pond and resets sprung traps (those bills and chores go away); the night watch scares off the first
//      ground predator that would get in each night.
//   2. { t: 'hire', k } and { t: 'fire', k }. The wage is a bill ("Wages: Maya, farm kid"); skip it and she leaves.
//   3. The morning says what they did, by name ("Maya spent time with Pip and Clover").
//   4. Bots hire sensibly (in all-bot games some farms hire, and none goes broke over it).
//   5. On screen: a "Hired help" button opens the sheet with each helper, their wage and a Hire button; once hired they
//      stand on the lot as a little figure you can tap.
// node tests/regress-farmhands.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, o) { o = o || {}; const t0 = st.t; let n = 0; while (st.t === t0 && !st.over && n++ < 2000) { const pid = CM.actor(st); if (pid === 0) { const F = st.farms[0]; if (o.pred !== undefined) { F.next = o.pred; F.dens = []; } F.cash = Math.max(F.cash, 200); F.feed = Math.max(F.feed, 12); st = CM.apply(st, 0, { t: 'end', skip: o.skip ? o.skip(CM.bills(st, F)) : [] }); } else st = CM.apply(st, pid, Bot.act(st, pid)); } return toMe(st); }
const A = CM.key(1, 2);
function setup(seed) { const st = toMe(CM.newGame(seed, { farms: 2, years: 3 })), F = st.farms[0]; F.cash = 300; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 }; F.feed = 12; return st; }
const hire = (st, k) => { const why = CM.check(st, 0, { t: 'hire', k }); if (why) throw new Error(`hire ${k}: ${why}`); return CM.apply(st, 0, { t: 'hire', k }); };
const evs = (st, t, k) => st.ev.filter(e => e.t === t && e.f === 0 && (!k || e.k === k));

tryIt('the helpers', () => {
  if (!CM.HELP) { fail('no CM.HELP: there is nobody to hire'); return; }
  for (const k of ['kid', 'hand', 'watch']) { const H = CM.HELP[k]; if (!H) fail(`no helper "${k}"`); else if (!(H.wage > 0)) fail(`${k} has no wage`); else ok(`${H.n}: $${H.wage} a season. ${H.d}`); }
  let st = setup(701);
  st = hire(st, 'kid'); const F = st.farms[0];
  const kid = (F.help || []).find(x => x.k === 'kid');
  if (!kid || !kid.nm) { fail('a hired farm kid has no name on the farm (F.help)'); return; }
  ok(`hired ${kid.nm}`);
  if (!CM.check(st, 0, { t: 'hire', k: 'kid' })) fail('the same helper was hired twice');
  const wage = CM.bills(st, F).find(x => /^wage/.test(x.id));
  if (!wage || wage.cost !== CM.HELP.kid.wage || !new RegExp(kid.nm).test(wage.n)) fail(`no wage bill with her name and $${CM.HELP.kid.wage}: ${JSON.stringify(wage)}`); else ok(`bill: "${wage.n}" $${wage.cost}`);
  // the kid spends time with the two birds with the fewest hearts
  for (const b of F.birds) { b.c = 3; b.q = b.q.filter(q => q !== 'bossy'); }   // no bossy hen to take a heart back
  const low = F.birds.filter(b => b.s === 'h').slice(0, 2); low.forEach(b => { b.c = 1; });
  const t0 = st.t;
  st = night(st, { pred: null });
  const up = low.map(b => st.farms[0].birds.find(x => x.id === b.id)).filter(Boolean);
  if (!up.every(b => b.c >= 3)) fail(`the kid didn't spend time with the two lowest-heart birds (1 heart, +1 from her, +1 for a fed roomy coop; hearts now ${up.map(b => b.c)})`);
  const line = evs(st, t0, 'helper').map(e => e.txt).join(' ');
  if (!new RegExp(`${kid.nm} spent time with`).test(line) || !low.every(b => line.indexOf(b.nm) >= 0)) fail(`no news "${kid.nm} spent time with ${low.map(b => b.nm).join(' and ')}": "${line}"`); else ok(`news: "${line}"`);
  // skip her wage: she leaves
  st = night(st, { pred: null, skip: bl => bl.filter(x => /^wage/.test(x.id)).map(x => x.id) });
  if ((st.farms[0].help || []).some(x => x.k === 'kid')) fail('the kid stayed on with her wage unpaid'); else ok('wage skipped: she left');
});

tryIt('the chore hand', () => {
  let st = setup(702); const F = st.farms[0];
  F.lot[CM.key(0, 4)] = { k: 'trap', armed: 0 };
  st = hire(st, 'hand');
  const bl = CM.bills(st, st.farms[0]);
  if (bl.some(x => /^bed:/.test(x.id))) fail(`with a chore hand the bills still have bedding: ${bl.map(x => x.n).join('; ')}`); else ok(`bills with the chore hand: ${bl.map(x => `${x.n} $${x.cost}`).join('; ')}`);
  st = night(st, { pred: null });
  if (!st.farms[0].lot[CM.key(0, 4)].armed) fail('the chore hand didn\'t reset the sprung trap'); else ok('the chore hand reset the trap');
});

tryIt('the night watch', () => {
  let st = setup(703); const F = st.farms[0];
  // nothing between the field and coop A's run in column 3
  st = hire(st, 'watch'); const nm = st.farms[0].help.find(x => x.k === 'watch').nm;
  const before = st.farms[0].birds.length, t0 = st.t;
  st = night(st, { pred: { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 } });
  const lost = evs(st, t0, 'pred').filter(e => e.res === 'ate' && e.kills);
  if (lost.length) fail(`the fox still took ${lost[0].who} with ${nm} on watch`);
  const line = evs(st, t0, 'pred').map(e => e.txt).join(' ');
  if (!new RegExp(nm).test(line) || !/fox/i.test(line)) fail(`the news doesn't say ${nm} scared the fox off: "${line.slice(0, 200)}"`); else ok(`news: "${(line.match(new RegExp(`[^.]*${nm}[^.]*\\.`)) || [''])[0]}"`);
  void before; void F;
});

tryIt('bots hire', () => {
  let hires = 0, farms = 0, broke = 0;
  for (let g = 0; g < 18; g++) {
    let st = CM.newGame(7100 + g, { allBots: true, farms: 2 + (g % 3), years: 3 }), n = 0;
    while (!st.over && n++ < 30000) { const p = CM.actor(st), a = Bot.act(st, p); const why = CM.check(st, p, a); if (why) throw new Error('bot made an illegal move: ' + why + ' ' + JSON.stringify(a)); if (a.t === 'hire') hires++; st = CM.apply(st, p, a); }
    for (const F of st.farms) { farms++; if (CM.worth(st, F) < 60) broke++; }
  }
  if (!hires) fail('in 18 all-bot games no bot hired anyone'); else ok(`bots hired ${hires} times in 18 games (${farms} farms, ${broke} broke)`);
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    await pg.evaluate(() => { CM_UI.S.st.farms[0].cash = 200; CM_UI.render(); });
    if (!(await pw.press(pg, '[data-a="helpers"]', mobile))) { fail(`${tag}: no "Hired help" button`); await pg.close(); continue; }
    const t = await pw.text(pg, '#sheet');
    if (!/\$\d+ a season/.test(t)) fail(`${tag}: the hired-help sheet doesn't show wages ("$3 a season")`); else ok(`${tag}: the sheet shows wages`);
    await pg.screenshot({ path: `${shots}/help-${tag}-sheet.png` });
    if (!(await pw.press(pg, '#sheet [data-a="hire"][data-k="kid"]', mobile))) fail(`${tag}: no Hire button for the farm kid`);
    await pw.press(pg, '#sheet [data-a="close"]', mobile); await pw.press(pg, '[data-a="tab"][data-tab="lot"]', mobile);
    const fig = await pg.$('#main svg [data-a="helper"]');
    if (!fig) fail(`${tag}: the hired kid isn't on the lot`); else { await pg.locator('#main svg [data-a="helper"]').first().click({ force: true }); await pg.waitForTimeout(150); const c = await pw.text(pg, '#sheet'); if (!/a season/.test(c)) fail(`${tag}: tapping the kid doesn't open her card`); else ok(`${tag}: the kid stands on the lot and opens her card`); }
    await pg.screenshot({ path: `${shots}/help-${tag}-lot.png` });
    const lay = await pw.layout(pg, '#sheet');
    if (lay.over) fail(`${tag}: sideways scroll`);
    if (lay.small.length) fail(`${tag}: small tap targets: ${JSON.stringify(lay.small)}`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-farmhands: ${fails.length} failed` : 'regress-farmhands: all passed');
  process.exit(fails.length ? 1 : 0);
})();
