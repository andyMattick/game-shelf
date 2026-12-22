// Regression (red first): run-down farms for sale, bought and fixed.
// Andy: "expand into other existing farms (buy them out)", then: "let's not make the rival farms up for sale, let's
// buyout other poorly-run farms for different reasons (no protection, too much water, disease, etc and try to fix it."
// Design calls are ours (DECISIONS.md, "Run-down farms").
// The rules this test holds the game to:
//   1. Season mode never offers a farm (st.deals stays empty for 3 years): it plays as before.
//   2. Eternal mode: from Spring of year 2, each Spring offers 2 run-down farms (st.deals.list), of two different kinds
//      of trouble from CM.TROUBLES (no protection, waterlogged, disease, rats, overcrowded, worn-out ground), each with
//      a name (never a rival's), a price and its flock. None in year 1.
//   3. { t: 'buyFarm', i } buys one: it costs its price, it needs the cash, and you keep one extra farm at a time.
//      It is a second lot (F.farm2, F.away): { t: 'farm' } switches between the home farm and it (F.at 0 or 1), and on
//      it the trouble is there to see: wet squares, bare squares, sick birds, rats, a crowded coop, a broken lock and
//      a den.
//   4. Each kind of trouble can be fixed with what it says: drain the wet squares ({ t: 'drain', at }), reseed the bare
//      ones ({ t: 'seed', at }), vet and clean, rat traps and a clean coop, more runs (or { t: 'haul', ids } birds
//      home), a lock, netting and fences. CM.fixProgress(st, F) counts it (have of need). Fixed: a big 'fixed' event,
//      the milestone fixFarm, and the farm is worth more (its land, CM.FARM2_LAND run → fixed).
//   5. Both farms run every night: the second farm's hens lay (events marked lot 1), its bills are on the season's
//      bills (ids L1:...), the feed counts both farms, and the morning starts back on the home farm (F.at 0).
//   6. { t: 'sellFarm' } sells it for CM.farm2Value; next Spring there are offers again. Bots never buy one.
//   7. On screen (phone and desktop): a Farms for sale button beside the lot from year 2 (Eternal) opens 2 cards
//      (icon, trouble, price, Buy); bought, two tabs above the lot switch farms; the second farm shows its trouble and
//      progress ("n of m"); a wet square's card has Drain; drained, a celebration; no sideways scroll; 40px taps.
// node tests/regress-second-farm.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8941/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/eternal';
try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { /* */ }
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const words = s => (String(s).match(/[A-Za-z0-9$'’]+/g) || []).length;
const botStep = st => { const p = CM.actor(st); return CM.apply(st, p, Bot.act(st, p)); };
function until(st, cond, max) { let n = 0; while (!st.over && n++ < (max || 200000) && !cond(st)) st = botStep(st); return st; }
const KINDS = ['open', 'water', 'sick', 'rats', 'crowd', 'worn'];
const A = (st, a) => { const why = CM.check(st, 0, a); if (why) throw new Error(`refused: ${why} ${JSON.stringify(a)}`); return CM.apply(st, 0, a); };
const tryA = (st, a) => CM.check(st, 0, a) ? st : CM.apply(st, 0, a);
// the others play their turns until it is farm 0's turn again
const toMe = st => until(st, s => CM.actor(s) === 0);

// ---------- 1 and 2. offers ----------
tryIt('offers', () => {
  let st = CM.newGame(7100, { allBots: true, farms: 3 });
  let seen = 0; while (!st.over) { st = botStep(st); if (st.deals && st.deals.list && st.deals.list.length) seen++; }
  if (seen) fail('season mode offered a run-down farm'); else ok('season mode: no farms for sale');
  if (!CM.TROUBLES) { fail('CM.TROUBLES is missing'); return; }
  const K = Object.keys(CM.TROUBLES);
  if (KINDS.some(k => K.indexOf(k) < 0)) fail(`CM.TROUBLES lacks some of ${KINDS.join(', ')}: ${K.join(', ')}`);
  for (const k of K) { const T = CM.TROUBLES[k]; if (!T.i || !T.n || !T.fix) fail(`${k}: needs an icon, a name and what fixes it`); }
  const kinds = {};
  for (let g = 0; g < 6; g++) {
    let s = CM.newGame(7200 + g, { eternal: true, allBots: true, farms: 3 });
    s = until(s, x => x.t >= 1);
    if (s.deals && s.deals.list && s.deals.list.length) fail(`game ${g}: farms for sale in year 1`);
    s = until(s, x => x.t >= 4);
    const L = s.deals && s.deals.list;
    if (!L || L.length !== 2) { fail(`game ${g}: ${L ? L.length : 0} farms for sale in Spring of year 2`); continue; }
    if (L[0].k === L[1].k) fail(`game ${g}: both farms have the same trouble (${L[0].k})`);
    for (const d of L) {
      kinds[d.k] = 1;
      if (!(d.p > 0) || !d.nm || s.farms.some(F => F.name === d.nm)) fail(`game ${g}: a bad offer ${JSON.stringify({ k: d.k, nm: d.nm, p: d.p })}`);
      if (!d.lot || !d.lot.birds || !d.lot.birds.length) fail(`game ${g}: ${d.nm} comes with no flock`);
    }
    if (g === 0) ok(`Spring of year 2: ${L.map(d => `${CM.TROUBLES[d.k].i} ${d.nm} (${CM.TROUBLES[d.k].n}, $${d.p}, ${d.lot.birds.length} birds)`).join('; ')}`);
    s = until(s, x => x.t >= 8);
    if (!s.deals || s.deals.y !== 3) fail(`game ${g}: no new offers in Spring of year 3`);
  }
  ok(`kinds seen in 6 games: ${Object.keys(kinds).join(', ')}`);
});

// a game at farm 0's turn in Spring of year 2, rich, with an offer of kind k
function withOffer(seed, k) {
  let st = toMe(until(CM.newGame(seed, { eternal: true, farms: 3 }), s => s.t >= 4));
  st = JSON.parse(JSON.stringify(st));
  st.farms[0].cash = 400;
  st.deals.list = [CM.makeDeal(st, k)];
  return st;
}
const nightPay = st => { st = A(st, { t: 'end', skip: [] }); return toMe(st); };

// ---------- 3 and 4. buy and fix each kind ----------
const FIX = {
  open: st => { const F = st.farms[0];
    for (const k of CM.coops(F)) { if (F.lot[k].dm) st = tryA(st, { t: 'up', k: 'repair', at: k }); else if (!F.lot[k].lock) st = tryA(st, { t: 'up', k: 'lock', at: k }); }
    for (const k of Object.keys(st.farms[0].lot)) { const T = st.farms[0].lot[k]; if (T.k === 'run') st = T.net ? (T.dm ? tryA(st, { t: 'up', k: 'repair', at: k }) : st) : tryA(st, { t: 'up', k: 'net', at: k }); }
    let n = Object.keys(st.farms[0].lot).filter(k => /fence|trap/.test(st.farms[0].lot[k].k)).length;
    for (let r = 0; r < 6 && n < 3; r++) for (let c = 0; c < 6 && n < 3; c++) { const k = r + ',' + c; if (!st.farms[0].lot[k] && !CM.check(st, 0, { t: 'build', k: 'fence', at: k })) { st = A(st, { t: 'build', k: 'fence', at: k }); n++; } }
    return st; },
  water: st => { for (const k of (st.farms[0].wet || []).slice()) st = A(st, { t: 'drain', at: k }); return st; },
  sick: st => { for (const k of CM.coops(st.farms[0])) st = tryA(st, { t: 'clean', k, how: 'crew' }); return st; },
  rats: st => { for (const k of CM.coops(st.farms[0])) { st = tryA(st, { t: 'up', k: 'rtrap', at: k }); st = tryA(st, { t: 'clean', k, how: 'crew' }); } st = tryA(st, { t: 'collect', how: 'all' }); return st; },
  crowd: st => { for (let i = 0; i < 6; i++) { const F = st.farms[0], H = CM.homes(F).find(x => x.crowded); if (!H) break; let built = false;
      for (const k of Object.keys(F.lot).concat(CM.coops(F))) for (const n of CM.near(k)) if (!built && !F.lot[n] && !CM.check(st, 0, { t: 'build', k: 'run', at: n, own: H.key })) { st = A(st, { t: 'build', k: 'run', at: n, own: H.key }); built = true; }
      if (!built) { const ids = H.birds.filter(b => b.s !== 'c' && !b.br).slice(0, H.units - H.room).map(b => b.id); st = tryA(st, { t: 'haul', ids }); break; } }
    return st; },
  worn: st => { for (const k of (st.farms[0].bare || []).slice()) st = tryA(st, { t: 'seed', at: k }); return st; }
};
const VISIBLE = {
  open: F => CM.coops(F).some(k => F.lot[k].lock && F.lot[k].dm >= CM.LOCK_HP) && F.dens.length > 0,
  water: F => (F.wet || []).length >= 4,
  sick: F => F.birds.filter(b => b.sick).length >= 2,
  rats: F => CM.coops(F).some(k => F.lot[k].rats),
  crowd: F => CM.homes(F).some(H => H.crowded),
  worn: F => (F.bare || []).length >= 4
};
let afterFix = null;
for (const k of KINDS) tryIt('fix ' + k, () => {
  if (!CM.makeDeal || !CM.fixProgress) { if (k === 'open') fail('CM.makeDeal and CM.fixProgress are missing'); return; }
  let st = withOffer(7300 + KINDS.indexOf(k), k);
  const d = st.deals.list[0];
  if (k === 'open') {
    const poor = JSON.parse(JSON.stringify(st)); poor.farms[0].cash = d.p - 1;
    if (!CM.check(poor, 0, { t: 'buyFarm', i: 0 })) fail('a farm can be bought without the cash');
  }
  const cash0 = st.farms[0].cash, home0 = st.farms[0].birds.length;
  st = A(st, { t: 'buyFarm', i: 0 });
  let F = st.farms[0];
  if (!F.farm2 || F.farm2.k !== k || !F.away) { fail(`${k}: buying did not add a second farm`); return; }
  if (F.cash !== cash0 - d.p) fail(`${k}: cash ${cash0} → ${F.cash}, price $${d.p}`);
  if ((F.at || 0) !== 0 || F.birds.length !== home0) fail(`${k}: buying moved you off your home farm`);
  if (k === 'open') {
    st.deals.list.push(CM.makeDeal(st, 'water'));
    const why = CM.check(st, 0, { t: 'buyFarm', i: st.deals.list.length - 1 });
    if (!why) fail('a second extra farm can be bought'); else ok(`one extra farm at a time: "${why}"`);
  }
  st = A(st, { t: 'farm' }); F = st.farms[0];
  if (F.at !== 1) { fail(`${k}: { t: 'farm' } did not switch (F.at ${F.at})`); return; }
  if (!VISIBLE[k](F)) fail(`${k}: the trouble is not on the lot: ${JSON.stringify({ wet: F.wet, bare: F.bare, sick: F.birds.filter(b => b.sick).length, dens: F.dens })}`);
  const p0 = CM.fixProgress(st, F);
  if (!p0 || !(p0.have < p0.need) || !p0.txt) fail(`${k}: fixProgress at the start ${JSON.stringify(p0)}`);
  else ok(`${k}: ${CM.TROUBLES[k].i} ${d.nm}: "${p0.txt}" (${p0.have} of ${p0.need})`);
  if (k === 'open') {
    const ids = CM.bills(st, F).map(x => x.id);
    if (!ids.some(x => /^L1:/.test(x))) fail(`no bills for the second farm: ${ids.join(', ')}`);
    const solo = JSON.parse(JSON.stringify(st)); delete solo.farms[0].away; delete solo.farms[0].farm2; solo.farms[0].at = 0;
    if (!(CM.feedNeed(F, st.t) > CM.feedNeed(solo.farms[0], st.t))) fail('the feed need does not count both farms');
  }
  let fixedAt = null, seasons = 0;
  const worthBefore = CM.worth(st, st.farms[0]);
  while (seasons < 8 && !st.farms[0].farm2.fixed) {
    if (st.farms[0].at !== 1) st = A(st, { t: 'farm' });
    st = FIX[k](st);
    if (st.farms[0].farm2.fixed) break;
    const nB = st.evN;
    st = nightPay(st); seasons++;
    if (st.farms[0].at) fail(`${k}: the morning did not start on the home farm`);
    if (seasons === 1 && k === 'rats') {
      if (!st.ev.some(e => e.n > nB && e.lot === 1)) fail('no events from the second farm at night');
      const lay = st.ev.filter(e => e.n > nB && e.k === 'lay' && e.f === 0);
      if (lay.length < 2) fail(`only ${lay.length} lay events for 2 farms`); else ok(`night on both farms: ${lay.map(e => e.txt).join(' / ')}`);
    }
  }
  F = st.farms[0];
  if (!F.farm2.fixed) { fail(`${k}: not fixed after ${seasons} seasons: ${JSON.stringify(CM.fixProgress(st, F.at === 1 ? F : F))}`); return; }
  fixedAt = F.farm2.fixed;
  const e = st.ev.find(x => x.k === 'fixed' && x.f === 0);
  if (!e || !e.big) fail(`${k}: no big 'fixed' event`); else ok(`${k}: fixed in ${seasons} night${seasons === 1 ? '' : 's'}: "${e.txt}"`);
  if (!F.ms || F.ms.fixFarm == null) fail(`${k}: fixing did not earn the fixFarm milestone`);
  if (!CM.FARM2_LAND || !(CM.FARM2_LAND.fixed > CM.FARM2_LAND.run)) fail('CM.FARM2_LAND.fixed should be more than .run');
  else {
    const un = JSON.parse(JSON.stringify(st)); un.farms[0].farm2.fixed = null;
    const diff = CM.worth(st, st.farms[0]) - CM.worth(un, un.farms[0]);
    if (diff !== CM.FARM2_LAND.fixed - CM.FARM2_LAND.run) fail(`${k}: fixed adds $${diff} to worth, want $${CM.FARM2_LAND.fixed - CM.FARM2_LAND.run}`);
  }
  void worthBefore; void fixedAt;
  if (k === 'crowd') afterFix = st;
});

// ---------- 5 and 6. haul, sell, offers again; bots never buy ----------
tryIt('haul and sell', () => {
  if (!afterFix) return;
  let st = afterFix; if (CM.actor(st) !== 0) st = toMe(st);
  if (st.farms[0].at !== 1) st = A(st, { t: 'farm' });
  const F = st.farms[0], movers = F.birds.filter(b => b.s !== 'c' && !b.br && !CM.isDuck(b)).slice(0, 2).map(b => b.id);
  const n2 = F.birds.length;
  const why = CM.check(st, 0, { t: 'haul', ids: movers });
  if (why) ok(`haul refused here: ${why}`);
  else { st = A(st, { t: 'haul', ids: movers }); if (st.farms[0].birds.length !== n2 - movers.length || st.farms[0].away.birds.filter(b => movers.indexOf(b.id) >= 0).length !== movers.length) fail('haul did not move the birds home'); else ok(`hauled ${movers.length} birds home`); }
  const v = CM.farm2Value(st, st.farms[0]), c0 = st.farms[0].cash;
  st = A(st, { t: 'sellFarm' });
  if (st.farms[0].farm2 || st.farms[0].away || st.farms[0].at) fail('selling left the second farm');
  if (st.farms[0].cash !== c0 + v) fail(`sold for ${st.farms[0].cash - c0}, value ${v}`); else ok(`sold for $${v}`);
  const y = CM.yearOf(st.t);
  st = until(st, s => s.t >= y * 4);
  if (!st.deals || st.deals.y !== y + 1 || !st.deals.list.length) fail('no offers the next Spring after selling'); else ok(`offers again in year ${y + 1}`);
});
tryIt('bots never buy', () => {
  let st = CM.newGame(7500, { eternal: true, allBots: true, farms: 4 });
  st = until(st, s => s.t >= 24);
  if (st.farms.some(F => F.farm2 || F.away)) fail('a bot bought a run-down farm'); else ok('bots: no farm bought in 6 years');
});

// ---------- 7. on screen ----------
async function setState(pg, fn, arg) { await pg.evaluate(fn, arg); await pg.waitForTimeout(150); }
(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); finish(); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try {
      await pg.goto(URL);
      await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
      await pg.reload(); await pg.waitForTimeout(150);
      await pg.click('[data-a="setup"]');
      if (!(await pg.$('[data-a="opt"][data-k="years"][data-v="0"]'))) { fail(`${tag}: no Eternal choice`); continue; }
      await pg.click('[data-a="opt"][data-k="years"][data-v="0"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(150);
      await pw.toMyTurn(pg);
      if (await pg.$('#main [data-a="deals"]')) fail(`${tag}: farms for sale in year 1`);
      await setState(pg, () => {
        let st = CM_UI.S.st, n = 0;
        while (!st.over && n++ < 60000 && !(st.t >= 4 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
        st = JSON.parse(JSON.stringify(st)); st.farms[0].cash = 300;
        if (CM.makeDeal && st.deals) st.deals.list[0] = CM.makeDeal(st, 'water');
        CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render();
      });
      const db = await pg.$('#main [data-a="deals"]');
      if (!db) { fail(`${tag}: no Farms for sale button in year 2`); await pg.screenshot({ path: `${SHOTS}/lot-y2-${tag}.png` }); continue; }
      ok(`${tag}: button: "${(await db.innerText()).replace(/\s+/g, ' ')}"`);
      await pw.press(pg, '#main [data-a="deals"]', mobile);
      const cards = await pg.$$eval('#farmsale .deal', xs => xs.map(x => ({ txt: x.innerText, buy: !!x.querySelector('[data-a="buyFarm"]') })));
      if (cards.length !== 2 || cards.some(c => !c.buy)) fail(`${tag}: ${cards.length} offer cards, Buy on ${cards.filter(c => c.buy).length}`);
      for (const c of cards) if (words(c.txt) > 45) fail(`${tag}: an offer card has ${words(c.txt)} words: ${c.txt.replace(/\s+/g, ' ')}`);
      ok(`${tag}: offers: ${cards.map(c => c.txt.replace(/\s+/g, ' ').slice(0, 80)).join(' || ')}`);
      await pg.screenshot({ path: `${SHOTS}/deals-${tag}.png` });
      let L = await pw.layout(pg, '#farmsale');
      if (L.over) fail(`${tag}: the offers scroll sideways`);
      if (L.small.length) fail(`${tag}: small taps in the offers: ${L.small.slice(0, 4).join(' | ')}`);
      await pw.press(pg, '#farmsale .deal [data-a="buyFarm"]', mobile);
      const bought = await pg.evaluate(() => CM_UI.S.st.farms[0].farm2);
      if (!bought) { fail(`${tag}: tapping Buy bought nothing`); continue; }
      for (let i = 0; i < 20 && await pg.$('#big:not([hidden]) [data-a="next"]'); i++) { await pg.click('#big [data-a="next"]'); await pg.waitForTimeout(80); }
      await pg.click('#sheet:not([hidden]) [data-a="close"]', { timeout: 500 }).catch(() => {});   // an old hen's question may be open
      const tabs = await pg.$$('.farmtabs [data-a="farm"]');
      if (tabs.length !== 2) { fail(`${tag}: ${tabs.length} farm tabs above the lot`); continue; }
      await pg.screenshot({ path: `${SHOTS}/tabs-home-${tag}.png` });
      await pw.press(pg, '.farmtabs [data-a="farm"]:not([aria-pressed="true"])', mobile);
      const at = await pg.evaluate(() => CM_UI.S.st.farms[0].at);
      if (at !== 1) fail(`${tag}: the tab did not switch farms`);
      const tb = await pw.text(pg, '.trouble');
      if (!/\d+ of \d+/.test(tb)) fail(`${tag}: the second farm shows no trouble with progress: "${tb}"`); else ok(`${tag}: trouble: ${tb.replace(/\s+/g, ' ')}`);
      if (words(tb) > 25) fail(`${tag}: the trouble line has ${words(tb)} words`);
      await pg.screenshot({ path: `${SHOTS}/farm2-${tag}.png` });
      L = await pw.layout(pg, '#main');
      if (L.over) fail(`${tag}: the second farm scrolls sideways`);
      // drain every wet square from its card
      const wet = await pg.evaluate(() => CM_UI.S.st.farms[0].wet || []);
      let drained = 0, card = '';
      for (const k of wet) {
        await setState(pg, k => CM_UI.tileSheet(k), k);
        if (drained === 0) await pg.screenshot({ path: `${SHOTS}/drain-card-${tag}.png` });
        if (!(await pg.$('#sheet [data-a="drain"]'))) { fail(`${tag}: a wet square's card has no Drain`); break; }
        await pw.press(pg, '#sheet [data-a="drain"]', mobile); drained++;
        for (let i = 0; i < 20; i++) { const c = await pg.$('#big:not([hidden]) .bigcard.fixed'); if (c) { card = await c.innerText(); await pg.screenshot({ path: `${SHOTS}/fixed-${tag}.png` }); } const nx = await pg.$('#big:not([hidden]) [data-a="next"]'); if (!nx) break; await nx.click(); await pg.waitForTimeout(80); }
      }
      const fixed = await pg.evaluate(() => CM_UI.S.st.farms[0].farm2 && CM_UI.S.st.farms[0].farm2.fixed != null);
      if (!fixed) fail(`${tag}: drained ${drained} squares, not fixed`);
      if (!card) fail(`${tag}: no celebration when it was fixed`); else ok(`${tag}: fixed: ${card.replace(/\s+/g, ' ').slice(0, 120)}`);
      await pg.screenshot({ path: `${SHOTS}/farm2-fixed-${tag}.png` });
    } catch (e) { fail(`${tag}: crashed: ${(e.message || e).toString().split('\n')[0]}`); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
  finish();
})().catch(e => { fail('crashed ' + e); finish(); });
function finish() { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }
