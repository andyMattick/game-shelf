// Regression (red first): a market between the farms.
// Andy, Dec 21, 2026: "the repetitive items to buy at the market (let's make it where the only things I can buy at the
// market are things other farms are selling...and if I offer to sell, if they aren't sold, they are warned, then
// processed...we can still have the travelling guy come around with rare things (ducks, etc)"; "I'm not sure where
// all the $ values come from".
// The rules this test holds the game to:
//   1. The birds for sale (CM.forSale(st, pid)) are other farms' listings, plus the travelling trader. A farm never
//      sees its own birds there. The trader sells ducks, and common chickens only in a category the farms leave
//      short this season (st.market.gap says which).
//   2. A listed bird keeps who it is when it is bought: same id and name, now on the buyer's farm, its story says
//      where it was bred and who sold it.
//   3. A bird listed and unsold at the night is warned ("Nobody bought X. If ... doesn't sell next season, ...
//      processed"); unsold a second night, it leaves for money, with a story line.
//      (Dec 22, 2026: "I'm spending most of my time selling chickens that no one wants and processing them a season
//      later": the second night the dealer now collects it at his price, counted as sold, instead of processing.)
//   4. A player's listing can be bought by a bot, at the asking price.
//   5. A suggested price comes with its working ("$6 ... = $5").
//   6. Every farm's worth is cash + birds at today's prices + half the buildings − owed, and it adds up: in the
//      engine for every farm, and on the end screen, which shows each farm's parts.
//   7. On screen, at market every bird row names its seller, and none is yours.
// node tests/regress-farm-market.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); } };

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
// my farm ends its season (paying what it can); the bots play theirs; back to my turn
function night(st) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 3000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.dens = []; F.next = null; F.cash = Math.max(F.cash, 100); st = CM.apply(st, 0, { t: 'end', skip: [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const catOf = b => CM.isDuck(b) ? 'ducks' : b.s === 'c' ? 'chicks' : b.s === 'r' ? 'roosters' : 'hens';

// 1. only other farms' listings, plus the trader
tryIt('who sells', () => {
  if (!CM.forSale) { fail('no CM.forSale(st, pid): the birds for sale'); return; }
  let farmRows = 0, traderRows = 0, buys = 0, lists = 0;
  for (const seed of [21, 22, 23, 24, 25, 26]) {
    let st = CM.newGame(seed, { farms: 4, years: 2, allBots: true }), n = 0, lastT = -1;
    while (!st.over && n++ < 30000) {
      const pid = CM.actor(st), F = st.farms[pid];
      if (F.trip && st.t !== lastT) {
        lastT = st.t;
        const rows = CM.forSale(st, pid), gap = (st.market && st.market.gap) || {};
        for (const r of rows) {
          if (r.src === pid) { fail(`seed ${seed}, season ${st.t}: ${F.name} sees its own bird for sale`); break; }
          if (r.src === 'trader') {
            traderRows++;
            if (r.cat !== 'ducks' && !gap[r.cat]) fail(`seed ${seed}, season ${st.t}: the trader sells ${r.cat} though the farms list enough (gap ${JSON.stringify(gap)})`);
          } else {
            farmRows++;
            const G = st.farms[r.src], b = G && G.birds.find(x => x.id === r.id);
            if (!b || !b.fs) fail(`seed ${seed}: a row for ${r.id} from farm ${r.src}, which has no such bird listed`);
          }
        }
      }
      const a = Bot.act(st, pid);
      if (a.t === 'buyBird') buys++;
      if (a.t === 'mark' && a.on !== false) lists++;
      st = CM.apply(st, pid, a);
    }
  }
  if (!farmRows) fail('no farm ever listed a bird'); else ok(`${farmRows} rows from farms and ${traderRows} from the trader over 6 games, never a farm's own`);
  if (!lists) fail('bots never listed a bird'); else ok(`bots listed birds ${lists} times`);
  if (!buys) fail('bots never bought a bird from another farm'); else ok(`bots bought from other farms ${buys} times`);
});

// 2-4. a listing, the warning, processing; a bot buys a player's listing
tryIt('unsold', () => {
  let st = toMe(CM.newGame(31, { farms: 2, years: 3 }));
  const F = st.farms[0], b = F.birds.find(x => x.s === 'h' && CM.stageOf(x) !== 'old');
  const w = CM.check(st, 0, { t: 'mark', ids: [b.id], on: true, p: 99 });
  if (w) { fail('can\'t list a hen at $99: ' + w); return; }
  st = CM.apply(st, 0, { t: 'mark', ids: [b.id], on: true, p: 99 });
  const n0 = st.evN;
  st = night(st);
  const b1 = st.farms[0].birds.find(x => x.id === b.id);
  if (!b1) { fail(`${b.nm} at $99 was gone after one night`); return; }
  const warn = st.ev.filter(e => e.n > n0 && e.f === 0).map(e => e.txt).join(' ');
  if (!new RegExp(`Nobody bought ${b.nm}`).test(warn) || !/dealer takes/.test(warn)) fail(`no warning after the first unsold night: ${warn.slice(0, 300)}`); else ok(`warned: "${(warn.match(new RegExp(`Nobody bought ${b.nm}[^.]*\\.[^.]*\\.`)) || [''])[0]}"`);
  if (!b1.lw) fail('the bird carries no warning (b.lw)');
  const c0 = st.farms[0].cash, p0 = st.farms[0].stats.processed, n9 = st.farms[0].stats.sold, v = CM.dealerPrice(st, b1), n1 = st.evN;
  // pay nothing else this night, to see the process money
  const t0 = st.t; let k = 0;
  while (st.t === t0 && k++ < 3000) { const pid = CM.actor(st); if (pid === 0) { st.farms[0].dens = []; st.farms[0].next = null; st = CM.apply(st, 0, { t: 'end', skip: CM.bills(st, st.farms[0]).map(x => x.id) }); } else st = CM.apply(st, pid, Bot.act(st, pid)); }
  const gone = !st.farms[0].birds.some(x => x.id === b.id);
  const line = st.ev.filter(e => e.n > n1 && e.f === 0 && e.txt.indexOf(b.nm) >= 0 && /dealer/.test(e.txt)).map(e => e.txt).join(' ');
  if (!gone) fail(`${b.nm} was still on the farm after a second unsold night`);
  else if (!line) fail(`${b.nm} went, with no story line that the dealer took her`);
  else if (st.farms[0].stats.processed !== p0) fail('the dealer\'s bird was counted as processed');
  else if (st.farms[0].stats.sold !== n9 + 1) fail('the dealer\'s sale wasn\'t counted');
  else ok(`second night: "${line.slice(0, 120)}" (dealer price $${v}; cash ${c0} → ${st.farms[0].cash})`);
  const g = (st.farms[0].graves || []).find(x => x.id === b.id);
  if (g) fail(`${b.nm} was sold but rests in the graveyard as if she died`);
});

tryIt('bot buys mine', () => {
  if (!CM.suggestPrice) { fail('no CM.suggestPrice(st, b)'); return; }
  let bought = 0, tries = 0;
  for (const seed of [41, 42, 43, 44, 45, 46]) {
    let st = toMe(CM.newGame(seed, { farms: 4, years: 3 }));
    // every rival loses its rooster and has money: someone wants mine
    for (const G of st.farms) if (G.id) { G.birds = G.birds.filter(x => x.s !== 'r'); G.cash = 300; }
    const F = st.farms[0], roo = F.birds.find(x => x.s === 'r');
    const sp = CM.suggestPrice(st, roo);
    if (!sp || !Number.isInteger(sp.p) || sp.p < 1 || !/\$\d+.*=\s*\$\d+/.test(sp.why || '')) { fail(`suggested price has no working: ${JSON.stringify(sp)}`); return; }
    if (tries === 0) ok(`suggested price: ${sp.why}`);
    tries++;
    st = CM.apply(st, 0, { t: 'mark', ids: [roo.id], on: true, p: sp.p });
    const c0 = F.cash, n0 = st.evN;
    st = night(st);
    const G = st.farms.find(x => x.id && x.birds.some(y => y.id === roo.id));
    if (!G) continue;
    bought++;
    const r2 = G.birds.find(y => y.id === roo.id);
    if (r2.nm !== roo.nm) fail(`bought, ${roo.nm} is now called ${r2.nm}`);
    if (!r2.log.some(l => l[1].indexOf(st.farms[0].name) >= 0)) fail(`${roo.nm}'s story doesn't say he came from ${st.farms[0].name}: ${JSON.stringify(r2.log.slice(-3))}`);
    // (the buyer may list him again on its own next turn, e.g. a chick grew into a second rooster overnight: that
    // is a new listing, logged after the sale, not the old flag surviving it)
    const soldAt = r2.log.map(l => l[1]).lastIndexOf(r2.log.map(l => l[1]).find(x => /^bought by/.test(x)));
    if (r2.fs && !r2.log.slice(soldAt + 1).some(l => /put up for sale/.test(l[1]))) fail('the bought bird is still marked for sale');
    const sold = st.ev.find(e => e.n > n0 && e.f === 0 && e.txt.indexOf(` bought ${roo.nm} from you`) >= 0 && e.txt.indexOf('$' + sp.p) >= 0);   // (the first buyer may have sold him on since)
    if (!sold) fail(`no news that ${G.name} bought ${roo.nm} for $${sp.p}`);
    else if (bought === 1) ok(`a bot bought my listing: "${sold.txt}"`);
  }
  if (!bought) fail(`no bot bought my rooster in ${tries} games, though none of them had one`); else ok(`bots bought my listed rooster in ${bought} of ${tries} games`);
});

// 6. worth adds up for every farm
tryIt('worth', () => {
  let st = CM.newGame(51, { farms: 4, years: 1, allBots: true }), n = 0;
  while (!st.over && n++ < 20000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  for (const F of st.farms) {
    const w = CM.worthParts(F, st), birds = F.birds.reduce((s, b) => s + CM.birdValue(b, st), 0);
    const row = st.final.find(r => r.f === F.id);
    if (w.birds !== birds) fail(`${F.name}: birds part $${w.birds}, but the birds at today's prices are $${birds}`);
    if (w.total !== w.cash + w.birds + w.land - w.owed) fail(`${F.name}: $${w.total} isn't $${w.cash} + $${w.birds} + $${w.land} − $${w.owed}`);
    if (!row || row.score !== w.total) fail(`${F.name}: final score ${row && row.score}, worth ${w.total}`);
  }
  const over = st.ev.find(e => e.k === 'over');
  if (!over || !/= \$\d+ cash \+ \$\d+ birds \+ \$\d+ buildings − \$\d+ owed/.test(over.txt)) fail(`the final line has no breakdown: ${over && over.txt}`); else ok(`final line: ${over.txt.slice(0, 160)}`);
});

(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return end(); }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await pw.toMyTurn(pg);
    // make sure a rival has listed something
    await pg.evaluate(() => { const st = CM_UI.S.st; if (!st.farms.some(G => G.id && G.birds.some(b => b.fs))) { const b = st.farms[1].birds.find(x => x.s === 'h'); if (CM.check) { b.fs = 1; b.ask = CM.birdValue(b, st); b.lt = st.t; } } CM_UI.render(); });
    await pw.press(pg, '[data-a="tab"][data-tab="market"]', mobile); await pw.press(pg, '#main [data-a="go"]', mobile);
    for (const k of ['hens', 'roosters', 'chicks', 'ducks']) {
      await pw.press(pg, `[data-a="btab"][data-btab="${k}"]`, mobile);
      const rows = await pg.$$eval('#main .birds .buyrow', els => els.map(e => ({ s: e.dataset.seller, txt: e.innerText })));
      const names = await pg.evaluate(() => CM_UI.S.st.farms.map(F => F.name));
      for (const r of rows) {
        if (r.s == null) { fail(`${tag}, ${k}: a bird row with no seller`); break; }
        if (r.s === '0') { fail(`${tag}, ${k}: your own bird is for sale to you`); break; }
        if (r.s !== 'trader' && r.txt.indexOf(names[+r.s]) < 0) { fail(`${tag}, ${k}: a row from ${names[+r.s]} doesn't say so: ${r.txt.slice(0, 80)}`); break; }
      }
      if (k === 'hens') {
        if (!rows.some(r => r.s && r.s !== 'trader')) fail(`${tag}: no hen from another farm on the Hens tab`); else ok(`${tag}: hens for sale name their farm (${rows.length} rows)`);
        await pg.screenshot({ path: `${shots}/market-${tag}-farms.png` });
      }
    }
    // the end screen: each farm's parts
    await pg.evaluate(() => { let st = CM_UI.S.st; let n = 0; while (!st.over && n++ < 30000) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); } CM_UI.S.st = st; CM_UI.U.queue.length = 0; CM_UI.skipAll(); });
    await pg.waitForTimeout(400);
    const txt = await pg.evaluate(() => document.body.innerText);
    const re = /\$(-?\d+) = \$(-?\d+) cash \+ \$(\d+) birds \+ \$(\d+) buildings − \$(\d+) owed/g;
    let m, rowsN = 0, bad = 0;
    while ((m = re.exec(txt))) { rowsN++; if (+m[1] !== +m[2] + +m[3] + +m[4] - +m[5]) bad++; }
    const nF = await pg.evaluate(() => CM_UI.S.st.farms.length);
    if (rowsN < nF) fail(`${tag}: the end screen shows the parts for ${rowsN} of ${nF} farms`);
    else if (bad) fail(`${tag}: ${bad} end-screen breakdowns don't add up`);
    else ok(`${tag}: the end screen shows every farm's parts, and they add up`);
    await pg.screenshot({ path: `${shots}/end-${tag}-worth.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
  end();
})();
function end() { console.log(fails.length ? `\nregress-farm-market: ${fails.length} failed` : '\nregress-farm-market: all passed'); process.exit(fails.length ? 1 : 0); }
