// Regression (red first): the rotating market stall.
// Andy, Dec 21, 2026: "...equipment to buy, things only sold at the market, etc".
// The rules this test holds the game to:
//   1. Each season the market has one special stall (st.market.stall), never the same kind two seasons running, and
//      at least 4 kinds over a 3-year game. Kinds: the travelling trader, chick days, the swap meet, the feed mill and
//      the show-grooming kit. Every farm sees the same stall with the same stock: what one farm buys, the next can't.
//   2. Travelling trader: Marans pullets (sold nowhere else) and a box of 6 hatching eggs of a rare breed, which hatch
//      in the incubator into that breed.
//   3. Chick days: chicks already sexed as pullets (sx 'h'), dearer than plain chicks, into the brooder.
//   4. Swap meet: swap a spare rooster for a pullet of the stall's breed. Not a hen, not a drake.
//   5. Feed mill: feed cheaper than the usual bag, and a sack of heritage grain: tonight every hen who lays lays 2 more.
//   6. Grooming kit: a bird gets +1 show score until the fair is judged.
//   7. Old saves without a stall still load and play; the next dawn sets one up.
//   8. Bots use at least 3 kinds of stall, legally.
//   9. On screen: the market's front page says what is at the stall today; at the market a stall card has buttons
//      that work, on a phone and a desktop.
// node tests/regress-market-stall.js [url]
const load = require('./load');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
const clone = x => JSON.parse(JSON.stringify(x));

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.dens = []; F.next = null; F.cash = Math.max(F.cash, 200); st = CM.apply(st, 0, { t: 'end', skip: [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const A = CM.key(1, 2), INC = CM.key(0, 1), BR = CM.key(0, 0);
// my farm, at the market, with a given stall
function at(seed, kind) {
  let st = toMe(CM.newGame(seed, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.cash = 400; F.feed = 2;
  F.lot[INC] = { k: 'incubator', inc: 0 }; F.lot[BR] = { k: 'brooder', lock: 0 };
  F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };   // room to store mill feed (the start farm stores only 2 bags, and has 2)
  if (!CM.makeStall) throw new Error('no CM.makeStall(st, kind)');
  st.market.stall = CM.makeStall(st, kind);
  return CM.apply(st, 0, { t: 'go' });
}
const KINDS = ['trader', 'chickday', 'swap', 'mill', 'groom'];

// 1. a different stall each season, the same for everyone
tryIt('rotation', () => {
  const seen = {};
  for (const seed of [11, 12, 13, 14, 15]) {
    let st = CM.newGame(seed, { farms: 3, years: 3, allBots: true }), prev = null, kinds = {}, n = 0, missing = 0, same = 0;
    let lastT = -1;
    while (!st.over && n++ < 20000) {
      if (st.t !== lastT) {
        lastT = st.t; const S = st.market.stall;
        if (!S || !S.k) missing++;
        else { if (S.k === prev) same++; prev = S.k; kinds[S.k] = 1; seen[S.k] = 1; }
      }
      const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p));
    }
    if (missing) fail(`seed ${seed}: ${missing} seasons with no stall`);
    if (same) fail(`seed ${seed}: the same stall ${same} seasons running`);
    if (Object.keys(kinds).length < 4) fail(`seed ${seed}: only ${Object.keys(kinds).length} kinds of stall in 3 years (${Object.keys(kinds).join(', ')})`);
  }
  const all = KINDS.filter(k => seen[k]);
  if (all.length < KINDS.length) fail(`over 5 games only these stalls came: ${all.join(', ')}`); else ok(`a new stall every season, never twice running; all ${KINDS.length} kinds came`);
  for (const k of KINDS) { const S = CM.makeStall(CM.newGame(1, { farms: 2 }), k); if (!S || S.k !== k || !S.n) fail(`makeStall('${k}') has no kind or name`); }
});

// 2. the travelling trader
tryIt('trader', () => {
  let st = at(300, 'trader');
  const S = st.market.stall;
  if (!CM.check(st, 0, { t: 'buy', item: 'pullet', breed: 'marans', n: 1 })) fail('Marans pullets are sold at the ordinary stand'); else ok('Marans are not sold at the ordinary stand');
  const why = CM.check(st, 0, { t: 'stall', what: 'pullet' });
  if (why) { fail('can\'t buy a Marans pullet from the trader: ' + why); return; }
  const c0 = st.farms[0].cash, n0 = st.farms[0].birds.length, left0 = S.left.pullet;
  st = CM.apply(st, 0, { t: 'stall', what: 'pullet' });
  const F = st.farms[0], b = F.birds[F.birds.length - 1];
  if (F.birds.length !== n0 + 1 || b.b !== 'marans' || b.s !== 'h' || b.a !== 1) fail(`the trader's pullet: ${JSON.stringify(b && { b: b.b, s: b.s, a: b.a })}`); else ok(`bought ${b.nm}, a Marans pullet, for $${c0 - F.cash}`);
  if (st.market.stall.left.pullet !== left0 - 1) fail('the trader\'s stock did not go down');
  // shared: the rival sees the same stock
  if (CM.makeStall && st.market.stall === undefined) fail('stall lost');
  // a box of hatching eggs
  const eb = st.market.stall.eggs;
  if (!eb || !CM.BREED[eb]) { fail('the trader has no hatching eggs (stall.eggs = breed)'); return; }
  if (['marans', 'eeg'].indexOf(eb) < 0) fail(`the trader's eggs are ${eb}, not a rare breed`);
  const w2 = CM.check(st, 0, { t: 'stall', what: 'eggs' });
  if (w2) { fail('can\'t buy the trader\'s eggs: ' + w2); return; }
  const f0 = CM.fertN(st.farms[0]);
  st = CM.apply(st, 0, { t: 'stall', what: 'eggs' });
  const got = CM.fertN(st.farms[0]) - f0;
  const kinds = CM.hatchKinds(st.farms[0]).map(x => x.kind);
  if (got !== 6 || kinds.indexOf(eb) < 0) fail(`a box of the trader's eggs gave ${got} fertile eggs; kinds ${kinds.join(',')}`); else ok(`a box of 6 ${CM.BREED[eb].n} hatching eggs`);
  st = CM.apply(st, 0, { t: 'back' });
  const lot = CM.eggLots(st.farms[0]).find(L => L.breed === eb);
  if (!lot) { fail('the trader\'s eggs are not a lot to set'); return; }
  const w3 = CM.check(st, 0, { t: 'inc', at: INC, n: 6, lot: lot.key });
  if (w3) { fail('can\'t set the trader\'s eggs: ' + w3); return; }
  st = CM.apply(st, 0, { t: 'inc', at: INC, n: 6, lot: lot.key });
  const ids0 = new Set(st.farms[0].birds.map(b => b.id));
  st = night(st);
  const hatched = st.farms[0].birds.filter(b => !ids0.has(b.id) && b.s === 'c');
  if (!hatched.length || hatched.some(b => b.b !== eb)) fail(`the trader's eggs hatched: ${hatched.map(b => b.b).join(',') || 'nothing'}`); else ok(`they hatched ${hatched.length} ${CM.BREED[eb].n} chicks (${hatched[0].fam && hatched[0].fam.mo})`);
});

// 3. chick days
tryIt('chick days', () => {
  let st = at(301, 'chickday');
  const S = st.market.stall;
  if (!S.br || !CM.BREED[S.br]) { fail('chick days have no breed (stall.br)'); return; }
  const why = CM.check(st, 0, { t: 'stall', what: 'chick', n: 3 });
  if (why) { fail('can\'t buy chick-day chicks: ' + why); return; }
  const c0 = st.farms[0].cash;
  st = CM.apply(st, 0, { t: 'stall', what: 'chick', n: 3 });
  const F = st.farms[0], ch = F.birds.slice(-3);
  if (ch.some(b => b.s !== 'c' || b.sx !== 'h' || b.b !== S.br || b.h !== BR)) fail(`chick-day chicks: ${JSON.stringify(ch.map(b => [b.b, b.s, b.sx, b.h]))}`); else ok(`3 ${CM.BREED[S.br].n} pullet chicks, sexed, $${c0 - F.cash}`);
  if (c0 - F.cash <= 3 * CM.BUY.chick[S.br]) fail(`sexed pullet chicks cost no more than plain ones ($${c0 - F.cash} for 3)`);
  let s2 = at(301, 'chickday'); delete s2.farms[0].lot[BR];
  if (!CM.check(s2, 0, { t: 'stall', what: 'chick', n: 1 })) fail('bought chicks with no brooder');
});

// 4. the swap meet
tryIt('swap', () => {
  let st = at(302, 'swap');
  const S = st.market.stall, F0 = st.farms[0];
  if (!S.br) { fail('the swap meet has no breed (stall.br)'); return; }
  const roo = F0.birds.find(b => b.s === 'r'), hen = F0.birds.find(b => b.s === 'h');
  if (!CM.check(st, 0, { t: 'stall', what: 'swap', id: hen.id })) fail('swapped a hen'); else ok(`a hen can't be swapped: "${CM.check(st, 0, { t: 'stall', what: 'swap', id: hen.id })}"`);
  const why = CM.check(st, 0, { t: 'stall', what: 'swap', id: roo.id });
  if (why) { fail('can\'t swap a rooster: ' + why); return; }
  const n0 = F0.birds.length, g0 = F0.graves.length, c0 = F0.cash;
  st = CM.apply(st, 0, { t: 'stall', what: 'swap', id: roo.id });
  const F = st.farms[0], nw = F.birds[F.birds.length - 1];
  if (F.birds.some(b => b.id === roo.id)) fail('the rooster is still here');
  if (F.graves.length !== g0) fail('the swapped rooster got a grave');
  if (F.birds.length !== n0 || nw.s !== 'h' || nw.b !== S.br || nw.a !== 1) fail(`the swap gave ${JSON.stringify({ b: nw.b, s: nw.s, a: nw.a })}`); else ok(`swapped ${roo.nm} for ${nw.nm}, a ${CM.BREED[S.br].n} pullet (cash ${c0 - F.cash ? '-$' + (c0 - F.cash) : 'unchanged'})`);
  if (!nw.log.some(l => /swap/i.test(l[1]))) fail(`${nw.nm}'s story doesn't say she came from the swap meet`);
  // a drake can't be swapped for a pullet
  if (CM.BUILD.pond) {
    let s2 = at(302, 'swap'); const F2 = s2.farms[0]; F2.lot[CM.key(3, 4)] = { k: 'pond' }; s2.nid++;
    F2.birds.push({ id: s2.nid, nm: 'Quackers', b: 'duck', s: 'r', a: 4, h: CM.key(3, 4), c: 3, q: [], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [], eg: 0, rb: [], pt: -9 });
    if (!CM.check(s2, 0, { t: 'stall', what: 'swap', id: s2.nid })) fail('swapped a drake for a pullet');
  }
  // the stock runs out, for everyone
  let s3 = at(302, 'swap'); s3.market.stall.left.swap = 0;
  const r3 = s3.farms[0].birds.find(b => b.s === 'r');
  if (!CM.check(s3, 0, { t: 'stall', what: 'swap', id: r3.id })) fail('swapped with no swaps left');
});

// 5. the feed mill
tryIt('mill', () => {
  let st = at(303, 'mill');
  const why = CM.check(st, 0, { t: 'stall', what: 'feed', n: 2 });
  if (why) { fail('can\'t buy mill feed: ' + why); return; }
  const c0 = st.farms[0].cash, f0 = st.farms[0].feed;
  st = CM.apply(st, 0, { t: 'stall', what: 'feed', n: 2 });
  const per = (c0 - st.farms[0].cash) / 2;
  if (st.farms[0].feed !== f0 + 2 || per >= CM.BAG_P) fail(`mill feed: ${st.farms[0].feed - f0} bags at $${per} (a bag is usually $${CM.BAG_P})`); else ok(`mill feed $${per} a bag (usually $${CM.BAG_P})`);
  // heritage grain: tonight each hen who lays lays 2 more
  const w = CM.check(st, 0, { t: 'stall', what: 'grain' });
  if (w) { fail('can\'t buy heritage grain: ' + w); return; }
  const base = CM.apply(st, 0, { t: 'back' });
  const with_ = CM.apply(CM.apply(st, 0, { t: 'stall', what: 'grain' }), 0, { t: 'back' });
  if (!CM.check(CM.apply(st, 0, { t: 'stall', what: 'grain' }), 0, { t: 'stall', what: 'grain' })) fail('bought two sacks of grain in one season');
  const a = night(clone(base)), b = night(clone(with_));
  const eg = s => Object.fromEntries(s.farms[0].birds.map(x => [x.id, x.eg]));
  const e0 = eg(base), ea = eg(a), eb = eg(b);
  let layers = 0, diff = 0;
  for (const id in ea) if (ea[id] > e0[id]) layers++;
  for (const id in eb) diff += (eb[id] - e0[id]) - ((ea[id] || 0) - e0[id]);
  if (!layers) fail('no hen laid tonight: the grain test proves nothing');
  else if (diff !== 2 * layers) fail(`heritage grain: ${diff} more eggs from ${layers} laying hens (want ${2 * layers})`); else ok(`heritage grain: ${layers} hens laid ${diff} more eggs`);
});

// 6. the grooming kit
tryIt('groom', () => {
  let st = at(304, 'groom');
  const F0 = st.farms[0], b = F0.birds.find(x => x.s === 'h' && x.a >= 2);
  const s0 = CM.showScore(b);
  const why = CM.check(st, 0, { t: 'stall', what: 'groom', id: b.id });
  if (why) { fail('can\'t groom a hen: ' + why); return; }
  st = CM.apply(st, 0, { t: 'stall', what: 'groom', id: b.id });
  const b2 = st.farms[0].birds.find(x => x.id === b.id);
  if (CM.showScore(b2) !== s0 + 1) fail(`groomed: show score ${s0} → ${CM.showScore(b2)}`); else ok(`${b.nm} groomed: show score ${s0} → ${s0 + 1}`);
  if (!CM.check(st, 0, { t: 'stall', what: 'groom', id: b.id })) fail('groomed the same bird twice');
  // the fair uses it up
  st = CM.apply(st, 0, { t: 'back' });
  let n = 0; while (!CM.isFair(st.t) && n++ < 8) st = night(st);
  st = night(st);
  const b3 = st.farms[0].birds.find(x => x.id === b.id);
  if (b3 && b3.gk) fail('the grooming lasted past the fair'); else ok('the fair uses the grooming up');
});

// 7. an old save with no stall
tryIt('old save', () => {
  let st = toMe(CM.newGame(305, { farms: 2, years: 3 }));
  delete st.market.stall;
  st = CM.apply(st, 0, { t: 'go' });
  const w = CM.check(st, 0, { t: 'stall', what: 'pullet' });
  if (typeof w !== 'string') fail('an old save with no stall lets you buy from it');
  st = CM.apply(st, 0, { t: 'back' });
  st = night(st);
  if (!st.market.stall || !st.market.stall.k) fail('the next dawn after an old save has no stall'); else ok(`an old save plays on; next dawn: ${st.market.stall.n}`);
});

// 8. bots use the stall
tryIt('bots', () => {
  const used = {}; let errs = 0;
  for (let g = 0; g < 40; g++) {
    let st = CM.newGame(4000 + g, { farms: 2 + g % 3, years: 3, allBots: true }), n = 0;
    while (!st.over && n++ < 20000) {
      const p = CM.actor(st), a = Bot.act(st, p);
      if (a.t === 'stall') used[st.market.stall.k + ':' + a.what] = (used[st.market.stall.k + ':' + a.what] || 0) + 1;
      try { st = CM.apply(st, p, a); } catch (e) { errs++; break; }
    }
  }
  const kinds = new Set(Object.keys(used).map(k => k.split(':')[0]));
  if (errs) fail(`${errs} bot games broke`);
  if (kinds.size < 3) fail(`bots used only ${kinds.size} kinds of stall: ${JSON.stringify(used)}`); else ok(`bots used the stall: ${JSON.stringify(used)}`);
});

async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found; the screen was not checked'); return; }
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const tag = mobile ? 'phone' : 'desktop';
    const pg = await (await br.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL); break; }
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(200);
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(60); }
    for (const kind of ['trader', 'swap', 'chickday', 'mill', 'groom']) {
      const nm = await pg.evaluate(k => { const st = CM_UI.S.st; if (!CM.makeStall) return null; st.market.stall = CM.makeStall(st, k); const F = st.farms[0]; F.cash = 300; F.lot['0,0'] = F.lot['0,0'] || { k: 'brooder', lock: 0 }; CM_UI.U.queue.length = 0; CM_UI.U.tab = 'market'; CM_UI.render(); return st.market.stall.n; }, kind);
      if (!nm) { fail(`${tag}: no stall to show`); break; }
      await pg.evaluate(() => { const t = document.querySelector('[data-a="tab"][data-tab="market"]'); if (t) t.click(); });
      await pg.waitForTimeout(100);
      const front = await pg.evaluate(() => document.getElementById('main').innerText);
      if (front.indexOf(nm) < 0) fail(`${tag}: the market's front page doesn't say "${nm}" is at the stall today`);
      if (kind === 'trader') ok(`${tag}: the front page names today's stall`);
      // go to market
      if (kind === 'trader') { await pg.click('[data-a="go"]'); await pg.waitForTimeout(150); }
      else await pg.evaluate(() => CM_UI.render());
    await pg.evaluate(() => document.querySelectorAll('#main details.fold:not([open]) > summary').forEach(s => s.click())); await pg.waitForTimeout(80);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
      const card = await pg.$('#main .card.stall');
      if (!card) { fail(`${tag}: no stall card at the market (${kind})`); continue; }
      const btn = await pg.$('#main .card.stall [data-a="stall"]:not([disabled])');
      if (!btn) { fail(`${tag}: the ${kind} stall has no button to use`); continue; }
      const sig = () => pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { cash: F.cash, ids: F.birds.map(b => b.id).join(','), gk: F.birds.filter(b => b.gk).length }; });
      const c0 = (await sig()).cash, i0 = (await sig()).ids;
      try { if (mobile) await btn.tap(); else await btn.click(); } catch (e) { fail(`${tag}: can't tap the ${kind} button (${String(e.message).split('\n')[0]})`); continue; }
      await pg.waitForTimeout(150);
      await pg.evaluate(() => { const c = document.querySelector('#sheet:not([hidden]) [data-a="close"]'); if (c) c.click(); });
      const after = await sig(), c1 = after.cash;
      if (kind === 'swap') { if (after.ids === i0) fail(`${tag}: tapping swap changed no birds`); else ok(`${tag}: swap stall: tapped, a rooster went and a pullet came`); }
      else if (c1 >= c0) fail(`${tag}: tapping the ${kind} button spent nothing ($${c0} → $${c1})`); else ok(`${tag}: ${kind} stall: tapped, spent $${c0 - c1}`);
    }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-market-stall: ${fails.length} failed` : 'regress-market-stall: all passed');
  process.exitCode = fails.length ? 1 : 0;
})();
