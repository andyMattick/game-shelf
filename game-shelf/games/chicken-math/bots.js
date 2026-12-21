/* Chicken Math: the rival farmers. A bot only reads what a farmer could see (its own lot, the market's stock and
 * prices, the season); it never reads the dice still to come (st.rng) and never changes the state. It returns one
 * action at a time. Three hidden ways of farming (F.style): grower (more coops and chicks, red layers), guard
 * (fences, locks and netting first) and showman (Silkies and Barred Rocks, well kept for the fair).
 * A test farmer, 'careless', builds no defences and buys birds before feed (tests/sim.js only). */
var CMBot = (function () {
  'use strict';
  const C = typeof CM !== 'undefined' ? CM : null;

  function act(st, pid) {
    const F = st.farms[pid], s = st.t % 4, style = F.style || 'grower';
    const left = st.end - st.t;               // seasons left, this one included
    const ok = a => C.check(st, pid, a) === null;
    const first = list => { for (const a of list) if (a && ok(a)) return a; return null; };
    if (st.acts > 70) return F.trip ? { t: 'back' } : endTurn(st, F, style === 'careless');
    const careless = style === 'careless';
    if (F.trip) return market(st, F, s, left, style, careless, ok, first);

    const H = F.H, top = H - 1;
    const homes = C.homes(F);
    const feedCost = (C.feedNeed(F, st.t) + 1) * C.BAG_P + C.LAND + C.homes(F).length * C.BEDDING;
    const reserve = careless ? 0 : feedCost + 8;
    const spend = c => F.cash - c >= reserve;
    const empty = (r, c) => r >= 0 && r < H && c >= 0 && c < C.W && !F.lot[C.key(r, c)];
    const empties = rows => { const out = []; for (const r of rows) for (let c = 0; c < C.W; c++) if (empty(r, c)) out.push(C.key(r, c)); return out; };
    const below = []; for (let r = 0; r < top; r++) below.push(r);
    let a;

    // 1. traps that caught something are set again
    if (!careless) for (const k of C.tilesOf(F, 'trap')) if (!F.lot[k].armed && spend(C.UP.reset.p)) return { t: 'up', k: 'reset', at: k };

    // 2. broody hens and the incubator get fertile eggs while there is time to raise the chicks: the lot whose chicks
    //    suit the farm best (layers for the grower, show birds for the showman), topped up from the next lots
    if (left > 2 && C.fertN(F) >= 2) {
      const lots = C.eggLots(F).sort((x, y) => hatchWant(style, y.breed) - hatchWant(style, x.breed) || y.n - x.n || (x.key < y.key ? -1 : 1));
      const pick = (max, min, hen) => { for (const L of lots) { if (hen && C.isDuck({ b: L.damB })) continue; const n = Math.min(max, L.n); if (n >= min) return { n, lot: L.key }; } return null; };   // a hen won't sit on duck eggs
      for (const b of F.birds) if (b.br && (b.sit || 0) < C.SIT_MAX) {
        const Hm = homes.find(x => x.key === b.h);
        const max = Math.min(C.SIT_MAX - (b.sit || 0), Math.max(0, (Hm ? Hm.free : 0) * 2 - (b.sit || 0)));
        const p = pick(max, b.sit ? 1 : 2, true);
        if (p) return { t: 'sit', id: b.id, n: p.n, lot: p.lot };
      }
      for (const ik of C.tilesOf(F, 'incubator')) if ((F.lot[ik].inc || 0) < C.INC_MAX) {
        const inc = F.lot[ik].inc || 0, max = Math.min(C.INC_MAX - inc, C.brooderRoom(F) - inc);
        const p = pick(max, inc ? 1 : 4);
        if (p) return { t: 'inc', at: ik, n: p.n, lot: p.lot };
      }
    }

    // 2b. chick school: sex the chicks (cockerels go young at market), vaccinate them (the guard, or a farm with cash
    //     to spare), and teach one cockerel to guard each coop that has none
    if (!careless && C.tilesOf(F, 'school').length) {
      const ch = F.birds.filter(b => b.s === 'c' && !C.isDuck(b));
      const unsexed = ch.filter(b => !b.sx).map(b => b.id);
      if (unsexed.length && spend(unsexed.length * C.SCHOOL.sex.p)) return { t: 'school', what: 'sex', ids: unsexed };
      const unvax = ch.filter(b => !b.vx).map(b => b.id);
      if (unvax.length && (style === 'guard' || F.cash > 70) && spend(unvax.length * C.SCHOOL.vax.p)) return { t: 'school', what: 'vax', ids: unvax };
      const guards = F.birds.filter(b => C.has(b, 'guard')).length;
      const cock = ch.find(b => b.sx === 'r' && !b.les && !C.has(b, 'guard'));
      if (cock && guards < homes.length && spend(C.SCHOOL.train.p)) return { t: 'school', what: 'train', ids: [cock.id] };
    }

    // 3. defences: a predator that ate here comes back the same way, so block its column first
    if (!careless) {
      for (const d of F.dens) {
        if (d.col == null) continue;
        const P = C.PRED[d.type];
        if (columnSafe(F, d.col, d.edge, P)) continue;
        const kind = P.fence ? 'fence' : 'trap';
        const spot = guardSpot(F, d.col, d.edge);
        if (spot && spend(C.BUILD[kind].p)) return { t: 'build', k: kind, at: spot };
      }
      const n = F.next;
      if (n && n.col != null) { const P = C.PRED[n.type]; for (const c of [n.lo, n.hi]) if (!columnSafe(F, c, n.edge, P)) { const kind = P.fence ? 'fence' : 'trap', spot = guardSpot(F, c, n.edge); if (spot && spend(C.BUILD[kind].p)) return { t: 'build', k: kind, at: spot }; } }
      const sky = (n && !C.PRED[n.type].ground) || F.dens.some(d => d.col == null) || (style === 'guard' ? true : s <= 1 && F.cash > 40);
      if (sky) for (const Hm of homes) if (Hm.birds.length) for (const rk of Hm.runs) if (!F.lot[rk].net && spend(C.UP.net.p)) return { t: 'up', k: 'net', at: rk };
      const locks = style === 'guard' || F.dens.some(d => C.PRED[d.type].lock) || F.cash > 50;
      if (locks) for (const k of C.coops(F).concat(C.tilesOf(F, 'brooder'), C.tilesOf(F, 'shed'))) if (!F.lot[k].lock && (k.length && (F.lot[k].k !== 'coop' || C.birdsIn(F, k).length)) && spend(C.UP.lock.p)) return { t: 'up', k: 'lock', at: k };
      const fenceRow = style === 'guard' || st.t >= 2 || F.cash > 70;
      if (fenceRow) for (let c = 0; c < C.W; c++) if (!columnSafe(F, c, 'field', C.PRED.fox)) { const spot = guardSpot(F, c, 'field'); if (spot && spend(C.BUILD.fence.p)) return { t: 'build', k: 'fence', at: spot }; }
      if (style === 'guard' && F.cash > 60 && !C.tilesOf(F, 'trap').length) { const sp = empties([top - 1]).find(k => !touchesHome(F, k)); if (sp && spend(C.BUILD.trap.p)) return { t: 'build', k: 'trap', at: sp }; }
    }

    // 4. crowded homes: move birds to a home with room, else add a run
    for (const Hm of homes) if (Hm.crowded) {
      const to = homes.filter(x => x !== Hm && x.free > 0).sort((x, y) => y.free - x.free)[0];
      if (to) { const ids = Hm.birds.filter(b => b.s !== 'c' && !b.br).slice(0, Math.min(to.free, Hm.over)).map(b => b.id); if (ids.length) return { t: 'move', ids, to: to.key }; }
      const spot = runSpot(F, Hm.key);
      if (spot && Hm.runs.length < C.MAX_RUNS && F.cash >= C.BUILD.run.p && (careless || spend(C.BUILD.run.p) || F.cash >= C.BUILD.run.p + 6)) return { t: 'build', k: 'run', at: spot, own: Hm.key };
    }

    if (left > 2) {
      // 5. room to store feed
      if (C.feedNeed(F, st.t) + 2 > C.storeCap(F) && !C.tilesOf(F, 'shed').length) { const sp = utilSpot(F); if (sp && F.cash >= C.BUILD.shed.p && (careless || spend(C.BUILD.shed.p))) return { t: 'build', k: 'shed', at: sp }; }
      // 6. a brooder for chicks, an incubator for the showman
      if (!C.tilesOf(F, 'brooder').length && (style === 'grower' || F.cash > 70 || careless) && s <= 1) { const sp = utilSpot(F); if (sp && F.cash >= C.BUILD.brooder.p && (careless || spend(C.BUILD.brooder.p + 10))) return { t: 'build', k: 'brooder', at: sp }; }
      if (style === 'showman' && C.tilesOf(F, 'brooder').length && !C.tilesOf(F, 'incubator').length && s <= 1) { const sp = utilSpot(F); if (sp && spend(C.BUILD.incubator.p + 15)) return { t: 'build', k: 'incubator', at: sp }; }
      // a pond for a few ducks (their eggs sell high), once the farm is on its feet
      if (!careless && !C.ponds(F).length && left > 5 && (style !== 'showman' || F.cash > 90) && st.t >= 1) { const sp = utilSpot(F); if (sp && spend(C.BUILD.pond.p + 3 * C.BUY.hen.duck + 6)) return { t: 'build', k: 'pond', at: sp }; }
      // a chick school once chicks are coming (growers and guards; a showman with money to spare)
      if (!careless && !C.tilesOf(F, 'school').length && C.tilesOf(F, 'brooder').length && left > 4 && (style !== 'showman' || F.cash > 90) && (F.birds.some(b => b.s === 'c') || s <= 1)) { const sp = utilSpot(F); if (sp && spend(C.BUILD.school.p + 12)) return { t: 'build', k: 'school', at: sp }; }
      // 7. more room: runs on the coops, then a new coop, then the back strip
      const want = style === 'grower' ? 8 : 4;
      const room = homes.reduce((x, Hm) => x + Math.max(0, Hm.free), 0);
      if (room < want || F.cash > (style === 'grower' ? 60 : 90)) {
        for (const Hm of homes) if (Hm.runs.length < C.MAX_RUNS) { const sp = runSpot(F, Hm.key); if (sp && spend(C.BUILD.run.p + 4)) return { t: 'build', k: 'run', at: sp, own: Hm.key }; }
        const cs = coopSpot(F);
        if (cs && left > 3 && spend(C.BUILD.coop.p + 6)) return { t: 'build', k: 'coop', at: cs };
        if (!cs && !F.strip && left > 3 && spend(C.STRIP_P + 30)) return { t: 'land' };
      }
      // 8. a garden next to a busy home (it feeds 6 birds)
      if ((style !== 'showman' || F.cash > 80) && C.tilesOf(F, 'garden').length < Math.floor(homes.length / 1) && F.cash > 45) {
        const g = C.gardenUnits(F, 0);
        const Hm = homes.filter(x => x.units >= 6 && !g[x.key]).sort((x, y) => y.units - x.units)[0];
        if (Hm) { const sp = gardenSpot(F, Hm.key); if (sp && spend(C.BUILD.garden.p + 10)) return { t: 'build', k: 'garden', at: sp }; }
      }
    }

    // 9. time with the birds: the ones going to the fair, else the best layers
    if (!careless && F.pets < C.PETS) {
      const fairSoon = s === 0 || s === 1;
      const pool = F.birds.filter(b => b.s !== 'c' && b.pt !== st.t && b.c < C.HEARTS && b.a < C.OLD)
        .sort((x, y) => (fairSoon || style === 'showman' ? C.showScore(y) - C.showScore(x) : 0) || y.c - x.c || x.id - y.id);
      if (pool.length && (style === 'showman' || fairSoon || pool[0].c >= 3)) return { t: 'pet', id: pool[0].id };
    }
    // 10. old hens: keep a pet in a coop with a bossy hen (she keeps the peace); the rest go at market
    for (const b of F.birds) if (C.stageOf(b) === 'old' && !b.pet && !careless) {
      if (C.birdsIn(F, b.h).some(x => C.has(x, 'bossy') && x !== b) && !C.birdsIn(F, b.h).some(x => x.pet)) return { t: 'keep', id: b.id };
    }
    // 11. to market once a season
    if (!F.tripped) return { t: 'go' };
    return endTurn(st, F, careless);
  }
  // how much a farm wants chicks of this breed: layers for the grower, show birds for the showman, both for the guard
  function hatchWant(style, br) {
    const B = C.BREED[br];
    return style === 'showman' ? B.show * 10 + B.lay : style === 'guard' ? B.show * 3 + B.lay : B.lay * 2 + B.show;
  }
  // the season's bills: pay feed, the vet, bedding, then the land, skipping from the bottom when money is short
  function endTurn(st, F, careless) {
    const all = C.bills(st, F), skip = [];
    if (careless) for (const x of all) if (x.id.indexOf('bed:') === 0 || x.id.indexOf('vet:') === 0) skip.push(x.id);
    const order = all.filter(x => x.id === 'land').concat(all.filter(x => x.id.indexOf('bed:') === 0), all.filter(x => x.id.indexOf('vet:') === 0), all.filter(x => x.id === 'feed'));
    for (const x of order) { if (C.billTotal(st, F, skip) <= F.cash) break; if (skip.indexOf(x.id) < 0) skip.push(x.id); }
    return { t: 'end', skip };
  }

  // ---------- at the market ----------
  function market(st, F, s, left, style, careless, ok, first) {
    const M = st.market;
    // hatching eggs first, while the stall pays more for them than for eating eggs (the dearest kind first)
    if (F.hdz < C.HATCH_DZ) {
      const kinds = C.hatchKinds(F).filter(k => k.price > C.eggPrice(st) && k.n >= 12).sort((x, y) => y.price - x.price || (x.kind < y.kind ? -1 : 1));
      if (kinds.length) return { t: 'sellHatch', kind: kinds[0].kind, dz: Math.min(Math.floor(kinds[0].n / 12), C.HATCH_DZ - F.hdz) };
    }
    // colour eggs next: the dearest premium first (a rainbow, chocolate, then blue or olive), while the stall pays it
    if ((F.cdz || 0) < C.COLOUR_DZ) {
      const have = C.eggColours(F);
      const kinds = (C.rainbowOf(F) ? ['rainbow'] : []).concat(['choc', 'blue', 'olive'].filter(k => (have[k] || 0) >= 12)).sort((x, y) => C.COLOUR_P[y] - C.COLOUR_P[x]);
      if (kinds.length) return { t: 'sellColour', kind: kinds[0], dz: 1 };
    }
    if ((F.ddz || 0) < C.DUCK_DZ && (C.eggColours(F).duck || 0) >= 12) return { t: 'sellColour', kind: 'duck', dz: 1 };
    // sell every other dozen eggs (they spoil tonight)
    const dz = Math.floor(C.eggTotal(F) / 12);
    if (dz > 0) return { t: 'sellEggs', dz };
    // the special stall: swap a spare rooster for a pullet; groom fair birds before the Summer fair
    const S = M.stall, SL = (S && S.left) || {};
    if (S && !careless) {
      if (S.k === 'swap' && SL.swap > 0) for (const Hm of C.homes(F)) {
        const roos = Hm.birds.filter(b => b.s === 'r').sort((x, y) => C.has(y, 'guard') - C.has(x, 'guard') || C.showScore(y) - C.showScore(x) || y.a - x.a || x.id - y.id);
        const spare = roos.slice(roos.some(b => C.has(b, 'guard')) ? 2 : 1)[0];
        if (spare) { const a = { t: 'stall', what: 'swap', id: spare.id }; if (ok(a)) return a; }
      }
      if (S.k === 'groom' && SL.groom > 0 && (style === 'showman' ? F.cash > 40 : s === 1 && F.cash > 90)) for (const c of Object.keys(C.CLASSES)) {
        const b = C.bestFor(F, c); if (!b || b.gk || (style !== 'showman' && c !== 'hen')) continue;
        const a = { t: 'stall', what: 'groom', id: b.id }; if (ok(a)) return a;
      }
    }
    // sell spare roosters (one grown rooster a coop), and old hens unless they are fair birds
    if (!careless) {
      const sell = [];
      const homes = C.homes(F);
      for (const Hm of homes) {
        const roos = Hm.birds.filter(b => b.s === 'r').sort((x, y) => C.has(y, 'guard') - C.has(x, 'guard') || C.showScore(y) - C.showScore(x) || y.a - x.a || x.id - y.id);
        const keep = roos.some(b => C.has(b, 'guard')) ? 2 : 1;   // a guard keeps the peace with one other rooster
        roos.slice(keep).forEach(b => sell.push(b.id));
        for (const b of Hm.birds) if (b.s === 'h' && b.a >= C.OLD && !b.pet && !b.br) sell.push(b.id);
      }
      // cockerel chicks known from chick school go young, except the ones learning to guard
      for (const b of F.birds) if (b.s === 'c' && b.sx === 'r' && !b.m && !C.has(b, 'guard')) sell.push(b.id);
      if (sell.length && ok({ t: 'sellBirds', ids: sell })) return { t: 'sellBirds', ids: sell };
      // short of money for feed: sell a hen or two
      const need = Math.max(0, C.feedNeed(F, st.t) - F.feed) * C.BAG_P + C.LAND + F.owed + C.homes(F).length * C.BEDDING + F.birds.filter(b => b.sick).length * C.VET;
      if (F.cash < need) {
        const hens = F.birds.filter(b => b.s === 'h' && b.a >= 2 && !b.br).sort((x, y) => C.showScore(x) - C.showScore(y) || x.id - y.id);
        const ids = []; let got = 0;
        for (const b of hens) { if (F.cash + got >= need) break; ids.push(b.id); got += C.birdValue(b); }
        if (ids.length && ok({ t: 'sellBirds', ids })) return { t: 'sellBirds', ids };
      }
    }
    const T = F.trip, slotsLeft = C.TRUCK - C.slotsUsed(F);
    const needBags = () => Math.max(0, C.feedNeed(F, st.t) - F.feed);
    // buy birds while there is time for them to pay, keeping money for their feed
    if (left > 2 && !T.boughtBirds) {
      const sitting = F.birds.reduce((x, b) => x + (b.sit || 0), 0);
      const room = C.freeRoom(F) - Math.ceil(sitting / 3);   // keep room for the chicks a broody hen is sitting on
      // each style's breeds, the first choice turning over with the seasons so a flock gets a mix
      const pref = style === 'showman' ? ['silkie', 'orpington', 'barred', 'eeg'] : style === 'guard' ? ['barred', 'eeg', 'orpington', 'red'] : careless ? ['red', 'barred'] : ['red', 'leghorn', 'eeg', 'barred'];
      const breeds = pref.slice(st.t % pref.length).concat(pref.slice(0, st.t % pref.length));
      const after = n => F.cash - (needBags() + Math.ceil(n / C.BAG_UNITS) + (careless ? 0 : 1)) * C.BAG_P - (careless ? C.LAND : 6 + C.LAND + F.owed + C.homes(F).length * C.BEDDING);
      // chicks for the brooder in Spring and Summer: sexed pullet chicks on chick days, a Marans pullet or a box of
      // rare hatching eggs from the travelling trader
      const br = C.brooderRoom(F);
      if (S && !careless && S.k === 'chickday' && SL.chick > 0 && br >= 3 && s <= 1 && left > 3 && C.tilesOf(F, 'brooder').length) {
        const p = C.BUY.chick[S.br] + C.STALL_P.chickUp; let n = Math.min(br, SL.chick, 6); while (n > 0 && after(n) < n * p) n--;
        if (n >= 2) { const a = { t: 'stall', what: 'chick', n }; if (ok(a)) return a; }
      }
      if (S && !careless && S.k === 'trader') {
        if (SL.pullet > 0 && room >= 1 && style !== 'guard' && after(1) >= C.STALL_P.pullet + 10) { const a = { t: 'stall', what: 'pullet' }; if (ok(a)) return a; }
        const inc = C.tilesOf(F, 'incubator').find(k => !(F.lot[k].inc));
        if (SL.eggs > 0 && inc && left > 3 && br >= C.STALL_P.box && C.fertN(F) < 6 && after(0) >= C.STALL_P.eggs + 10) { const a = { t: 'stall', what: 'eggs' }; if (ok(a)) return a; }
      }
      if (br >= 4 && s <= 1 && left > 3 && C.tilesOf(F, 'brooder').length) {
        for (const b of breeds) {
          const n = Math.min(br, M.stock.chick[b], 10);
          if (n >= 4 && after(n) >= n * C.BUY.chick[b]) { const a = { t: 'buy', item: 'chick', breed: b, n }; if (ok(a)) return a; }
        }
      }
      if (room >= 2) {
        const items = s <= 1 ? ['pullet', 'hen'] : ['hen', 'pullet'];
        for (const it of items) for (const b of breeds) {
          let n = Math.min(room, M.stock[it][b], careless ? 9 : style === 'grower' ? 8 : 6, (slotsLeft - 1) * 3);
          while (n > 0 && after(n) < n * C.BUY[it][b]) n--;
          if (n >= 1 && (n >= 2 || room <= 2)) { const a = { t: 'buy', item: it, breed: b, n }; if (ok(a)) return a; }
        }
      }
      // ducks for the pond
      const pr = C.pondRoom(F);
      // a grower adds a drake once the pond has ducks, to hatch ducklings in the incubator
      if (pr > 0 && style === 'grower' && after(1) >= C.BUY.rooster.duck + 10 && !F.birds.some(b => b.b === 'duck' && b.s === 'r') && F.birds.filter(b => b.b === 'duck' && b.s === 'h').length >= 2 && M.stock.rooster.duck) { const a = { t: 'buy', item: 'rooster', breed: 'duck', n: 1 }; if (ok(a)) return a; }
      if (pr > 0 && !careless) { let n = Math.min(pr, M.stock.hen.duck, (slotsLeft - 1) * 3); while (n > 0 && after(n) < n * C.BUY.hen.duck) n--; if (n >= 1) { const a = { t: 'buy', item: 'hen', breed: 'duck', n }; if (ok(a)) return a; } }
      // a rooster for a coop of hens with none (fertile eggs to hatch)
      if ((style !== 'guard' || C.tilesOf(F, 'brooder').length) && room >= 1) {
        const Hm = C.homes(F).find(x => !x.rooster && x.birds.filter(b => b.s === 'h').length >= 3 && !x.birds.some(b => b.s === 'r'));
        if (Hm) for (const b of breeds) { const a = { t: 'buy', item: 'rooster', breed: b, n: 1 }; if (after(1) >= C.BUY.rooster[b] && ok(a)) return a; }
      }
    }
    // the mill: cheaper feed, and heritage grain when enough hens lay to pay for it
    if (S && !careless && S.k === 'mill') {
      const layers = F.birds.filter(b => b.s === 'h' && !C.isDuck(b) && b.a >= 2 && b.a < C.OLD && !b.br).length;
      if (SL.grain > 0 && !F.grain && layers >= 6 && F.cash - C.STALL_P.grain >= Math.max(0, C.feedNeed(F, st.t) - F.feed) * C.BAG_P + C.LAND + F.owed + 10 && ok({ t: 'stall', what: 'grain' })) return { t: 'stall', what: 'grain' };
      let mb = Math.max(0, C.feedNeed(F, st.t) + 2 - F.feed);
      mb = Math.min(mb, SL.feed || 0, C.storeCap(F) - F.feed, C.TRUCK - C.slotsUsed(F), Math.floor(F.cash / C.STALL_P.feed));
      if (mb > 0 && ok({ t: 'stall', what: 'feed', n: mb })) return { t: 'stall', what: 'feed', n: mb };
    }
    // feed for tonight, plus one bag spare
    let bags = Math.max(0, C.feedNeed(F, st.t) + (careless ? -1 : 1) - F.feed);
    bags = Math.min(bags, C.storeCap(F) - F.feed, C.TRUCK - C.slotsUsed(F), Math.floor(F.cash / C.BAG_P));
    if (bags > 0) return { t: 'buy', item: 'feed', n: bags };
    return { t: 'back' };
  }

  // ---------- where to put things ----------
  const key = (r, c) => C.key(r, c);
  const free = (F, r, c) => r >= 0 && r < F.H && c >= 0 && c < C.W && !F.lot[key(r, c)];
  function touchesHome(F, k) { return C.near(k).some(n => F.lot[n] && (F.lot[n].k === 'coop' || F.lot[n].k === 'run')); }
  // is a column safe from this predator coming in from that edge? (a fence or set trap before any bird tile)
  function columnSafe(F, col, edge, P) {
    for (let i = 0; i < F.H; i++) {
      const r = edge === 'road' ? i : F.H - 1 - i, k = key(r, col), T = F.lot[k];
      if (T && T.k === 'fence' && P.fence) return true;
      if (T && T.k === 'trap' && T.armed) return true;
      for (const c of [col - 1, col, col + 1]) { const x = F.lot[key(r, c)]; if (x && (x.k === 'coop' || x.k === 'run' || x.k === 'pond' || x.k === 'brooder' || x.k === 'incubator' || (x.k === 'shed' && !x.lock))) return false; }
    }
    return true;
  }
  // the first empty tile in that column, from the edge, before any bird tile
  function guardSpot(F, col, edge) {
    for (let i = 0; i < F.H; i++) {
      const r = edge === 'road' ? i : F.H - 1 - i;
      if (free(F, r, col)) return key(r, col);
      const x = F.lot[key(r, col)]; if (x && x.k !== 'fence' && x.k !== 'trap' && x.k !== 'garden') return null;
    }
    return null;
  }
  // a run tile next to the coop's group, away from the field-edge row and from other homes
  function runSpot(F, ck) {
    const group = [ck].concat(C.runsOf(F, ck)), out = [];
    for (const g of group) for (const n of C.near(g)) {
      const [r, c] = C.rc(n);
      if (!free(F, r, c) || r >= F.H - 1 || out.indexOf(n) >= 0) continue;
      const own = C.runOwners(F, n);
      if (own.length === 1 && own[0] === ck) out.push(n);
    }
    out.sort((a, b) => C.rc(a)[0] - C.rc(b)[0] || C.rc(a)[1] - C.rc(b)[1]);
    return out[0] || null;
  }
  // a coop needs 2 free tiles beside it for runs, not touching another home
  function coopSpot(F) {
    for (let r = 1; r < F.H - 1; r++) for (let c = 0; c < C.W; c++) {
      if (!free(F, r, c)) continue;
      const k = key(r, c);
      if (touchesHome(F, k)) continue;
      const room = C.near(k).filter(n => { const [rr, cc] = C.rc(n); return free(F, rr, cc) && rr < F.H - 1 && !touchesHome(F, n); }).length;
      if (room >= 2) return k;
    }
    return null;
  }
  // brooder, shed, incubator: by the road first
  function utilSpot(F) {
    for (let r = 0; r < F.H - 1; r++) for (let c = C.W - 1; c >= 0; c--) { if (!free(F, r, c)) continue; const k = key(r, c); if (!touchesHome(F, k) || r === 0) return k; }
    return null;
  }
  function gardenSpot(F, ck) {
    for (const g of [ck].concat(C.runsOf(F, ck))) for (const n of C.near(g)) { const [r, c] = C.rc(n); if (free(F, r, c) && r < F.H - 1 && C.runOwners(F, n).length === 1) return n; }
    return null;
  }
  return { act, columnSafe };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CMBot;
