/* Chicken Math: the rival farmers. A bot only reads what a farmer could see (its own lot, the market's stock and
 * prices, the season); it never reads the dice still to come (st.rng) and never changes the state. It returns one
 * action at a time. Three hidden ways of farming (F.style): grower (more coops and chicks, red layers), guard
 * (fences, locks and netting first) and showman (Silkies and Barred Rocks, well kept for the fair).
 * Version 16: every farm opens all in (Spring of year 1), and goes all in again whenever it reads on the Rivals tab
 * that another farm is ahead of it in worth, hens or room, or when its own laying flock is thin: it keeps only
 * tonight's bills in the tin, builds room before the market trip and fills it with its style's best layers. Level
 * again, it is careful again. The styles still show: the grower's Leghorns and Reds and new coops, the guard's fences,
 * locks and nets, the showman's Barred Rocks and Easter Eggers and its ribbons. Nobody is given anything.
 * A test farmer, 'careless', builds no defences and buys birds before feed (tests/sim.js only). */
var CMBot = (function () {
  'use strict';
  const C = typeof CM !== 'undefined' ? CM : null;

  // a bot plans for the birds it will have: it counts every pullet and cockerel as the full place they will soon need
  // (a chick half), so it never fills a coop with young it has no room for later
  const full = list => Math.ceil(list.reduce((n, b) => n + (b.s === 'c' ? 0.5 : 1), 0));
  const homesOf = F => C.homes(F).filter(H => !H.pen).map(H => { const u = full(H.birds); return Object.assign(H, { units: u, free: H.room - u, crowded: u > H.room, over: Math.max(0, u - H.room) }); });
  const roomLeft = F => homesOf(F).reduce((n, H) => n + Math.max(0, H.free), 0);
  function act(st, pid) {
    const F = st.farms[pid], s = st.t % 4, style = F.style || 'grower';
    KEEP = aims(st, F).indexOf('maze') >= 0 ? C.H0 : 99;   // the corn maze: nothing built in the back strip until it is judged
    const left = st.end - st.t;               // seasons left, this one included
    const ok = a => C.check(st, pid, a) === null;
    const first = list => { for (const a of list) if (a && ok(a)) return a; return null; };
    if (st.acts > 70) return F.trip ? { t: 'back' } : endTurn(st, F, style === 'careless');
    const careless = style === 'careless';
    // thin: fewer than THIN laying hens. Such a farm earns too little to mend itself by being careful, so it goes all
    // in with a $2 cushion, and while it has time (and owes under two payments) the land payment waits for the hens
    const thin = !careless && laying(F) < THIN, allIn = !careless && (thin || st.t === 0 || behind(st, F) >= ALL_IN), cushion = thin ? 2 : CUSHION;
    if (F.trip) return market(st, F, s, left, style, careless, ok, first, allIn, cushion, thin && left > 3 && F.owed < 2 * (C.LAND + C.LATE));

    const H = F.H, top = H - 1;
    const homes = homesOf(F);
    const aim = aims(st, F), aimed = k => aim.indexOf(k) >= 0;
    const feedCost = (C.feedNeed(F, st.t) + 1) * C.bagPrice(st) + C.LAND + homesOf(F).length * C.BEDDING + C.wages(F);
    // a careful farm keeps a full feed bill and $8 in hand whatever is in the shed; a farm that is all in keeps only
    // what tonight's bills will really cost (before the trip: the bags still to buy, the land, the bedding) and CUSHION
    const billsNow = F.tripped ? C.bills(st, F).filter(x => x.id.indexOf('crew:') !== 0).reduce((n, x) => n + x.cost, 0) : Math.max(0, C.feedNeed(F, st.t) - F.feed) * C.bagPrice(st) + C.LAND + F.owed + homes.length * C.BEDDING + C.wages(F);
    const reserve = careless ? 0 : allIn ? billsNow + cushion : feedCost + 8;
    // ... but what is not hens, room or tonight's visitor (the later nights' defences, the brooder, the pond, the
    // school, the tractor, hired help) waits for the careful farm's cushion, and when all in for a coop's price on top
    const extra = c => F.cash - c >= (careless ? 0 : feedCost + 8 + (allIn ? C.BUILD.coop.p + 20 : 0));   // all in: the next coop's money is not for extras
    const spend = c => F.cash - c >= reserve;
    // ... but a pond with a drake, and the brooder and incubator for his ducklings, are layers too (duck eggs sell
    // high): they need only the careful cushion (see also 4-)
    const extraD = c => F.cash - c >= (careless ? 0 : feedCost + 8);
    const empty = (r, c) => r >= 0 && r < H && c >= 0 && c < C.W && !F.lot[C.key(r, c)];
    const empties = rows => { const out = []; for (const r of rows) for (let c = 0; c < C.W; c++) if (empty(r, c)) out.push(C.key(r, c)); return out; };
    const below = []; for (let r = 0; r < top; r++) below.push(r);
    const later = !allIn || F.tripped;   // all in: hens first; everything else waits for what the market trip leaves
    let a;

    // 1. traps that caught something are set again
    if (!careless) for (const k of C.tilesOf(F, 'trap')) if (!F.lot[k].armed && spend(C.UP.reset.p)) return { t: 'up', k: 'reset', at: k };
    // 0. the year's contracts, signed up for by style (free): the board and its own farm are all it reads
    if (!careless) { const k = signPick(st, F, style, left); if (k) return { t: 'sign', k }; }
    // 0a. the corn maze needs the back strip
    if (aimed('maze') && !F.strip && spend(C.STRIP_P + 10)) return { t: 'land' };
    // 1b. broken defences are repaired (the chore hand mends them for free at dawn): a broken fence, lock or netting
    //     first; a bent latch too, for the guard or a farm a weasel visits
    if (!careless && !C.helpOf(F, 'hand')) for (const k of Object.keys(F.lot).sort()) {
      const d = C.defence(F, k); if (!d || d.kind === 'trap' || !d.dm) continue;
      if (!d.broken && !(F.next && F.next.type === 'weasel') && !aimed('wedding')) continue;   // a tidy lot for the wedding photos
      if (spend(C.REPAIR)) return { t: 'up', k: 'repair', at: k };
    }

    // 1a. coops: cleaned out when they get grubby (2.5 or less), are overdue, or the yearly clean-out is due and Summer
    //     has come. The grower does it by hand (a good job: 4), the showman by hand (a perfect job: happy
    //     birds show better), the guard by hand too but pays the crew for the yearly clean-out (paying for every clean
    //     cost it about $40 a game and a third of its wins)
    if (!careless && C.cleanOf) for (const Hm of homes) if (Hm.birds.length) {
      const c = C.cleanOf(F, Hm.key), show = style === 'showman';
      // the film crew comes at the end of this season: every coop Clean (4) or better
      const film = aimed('movie') && C.ctrOf(st, 'movie') && C.ctrOf(st, 'movie').due === st.t && c.lvl < C.CLEAN.clean && Hm.key && F.lot[Hm.key].ct !== st.t;
      if (!(c.lvl <= 2.5 || c.overdue || (c.due && s >= 1) || film)) continue;
      const a = style === 'guard' && (c.due || c.overdue) ? { t: 'clean', k: Hm.key, how: 'crew' } : { t: 'clean', k: Hm.key, how: 'self', score: show ? 1 : 0.8 };
      if (ok(a) && (a.how !== 'crew' || spend(C.CLEAN.fee))) return a;
    }

    // 2. broody hens and the incubator get fertile eggs while there is time to raise the chicks: the lot whose chicks
    //    suit the farm best (layers for the grower, show birds for the showman), topped up from the next lots
    if (left > 2 && C.fertN(F) >= 2) {
      // the trader's rare eggs were bought to hatch: they go first. Duck eggs only when there will be pond room.
      // room at the ponds for ducklings: free places, and old ducks soon to go, less the ducklings already coming
      const pondFree = C.pondRoom(F) + F.birds.filter(b => C.isDuck(b) && b.s === 'h' && b.a >= C.OLD - 1).length - F.birds.filter(b => C.isDuck(b) && b.s === 'c').length
        - C.tilesOf(F, 'incubator').reduce((n, k) => n + (F.lot[k].clutch || []).filter(x => C.isDuck({ b: x.damB })).reduce((m, x) => m + x.n, 0), 0) * 2 / 3;
      const lots = C.eggLots(F).filter(L => !C.isDuck({ b: L.damB }) || (pondFree >= 1 && left > 3 && style !== 'showman'))
        .sort((x, y) => (y.ck === 'trader') - (x.ck === 'trader') || (C.isDuck({ b: y.damB }) - C.isDuck({ b: x.damB })) || hatchWant(style, y.breed) - hatchWant(style, x.breed) || y.n - x.n || (x.key < y.key ? -1 : 1));
      const S0 = st.market.stall, saveBox = !F.tripped && S0 && S0.k === 'trader' && (S0.left || {}).eggs > 0 && wantBox(F, style, S0) ? C.STALL_P.box : 0;
      const pick = (max, min, hen) => { for (const L of lots) { if (hen && C.isDuck({ b: L.damB })) continue; const n = Math.min(max, L.n); if (n >= min) return { n, lot: L.key }; } return null; };   // a hen won't sit on duck eggs
      // with the trader at market today, one broody hen's nest stays empty for his eggs (when there is no incubator room)
      const keepNest = saveBox && !C.tilesOf(F, 'incubator').some(k => C.INC_MAX - (F.lot[k].inc || 0) >= saveBox) ? F.birds.find(b => b.br && !b.sit) : null;
      for (const b of F.birds) if (b.br && (b.sit || 0) < C.SIT_MAX && b !== keepNest) {
        const Hm = homes.find(x => x.key === b.h);
        const grow = lots[0] && lots[0].ck === 'trader' && ((Hm && Hm.runs.length < C.MAX_RUNS && runSpot(F, Hm.key)) || (left > 3 && coopSpot(F) && F.cash >= C.BUILD.coop.p + 5)) ? 4 : 0;   // the trader's eggs (bought, so set them): a run (or a new coop) can follow
        const max = Math.min(C.SIT_MAX - (b.sit || 0), Math.max(0, (Hm ? Hm.free : 0) * 2 + grow - (b.sit || 0)));
        const p = pick(max, b.sit ? 1 : 2, true);
        if (p) return { t: 'sit', id: b.id, n: p.n, lot: p.lot };
      }
      // the travelling trader is at market today (the market says so before you drive): a farm that wants a box of his
      // rare eggs keeps room in the incubator for them
      for (const ik of C.tilesOf(F, 'incubator')) if ((F.lot[ik].inc || 0) < C.INC_MAX - saveBox) {
        const inc = F.lot[ik].inc || 0, max = Math.min(C.INC_MAX - saveBox - inc, C.brooderRoom(F) + wingRoom(F) - saveBox - inc);
        const duckL = lots.find(L => C.isDuck({ b: L.damB }) && L.n >= 2);
        if (duckL) { const n = Math.min(duckL.n, max, Math.floor(pondFree) + 1, 6); if (n >= 2) return { t: 'inc', at: ik, n, lot: duckL.key }; }   // ducklings: as many as the pond will hold
        // chicks need coop room once they grow up: about 2 eggs in 3 hatch
        // the trader's eggs: about 2 in 3 hatch, so 6 eggs want room for 4 chicks
        const p = lots[0] && lots[0].ck === 'trader' ? pick(Math.min(C.INC_MAX - saveBox - inc, Math.floor((C.brooderRoom(F) + wingRoom(F) - inc) * 1.5)), 1) : pick(Math.min(max, Math.floor(growRoom(F) * 1.5)), inc ? 1 : 4);
        if (p) return { t: 'inc', at: ik, n: p.n, lot: p.lot };
      }
    }

    // 2c. the trader is at market today with rare eggs this farm wants, and it has an incubator or a broody hen for
    //     them, but no room for the chicks once grown: a run first (the market names the stall before you drive)
    {
      const S0 = st.market.stall;
      if (!careless && !F.tripped && S0 && S0.k === 'trader' && (S0.left || {}).eggs > 0 && left > 2 && wantBox(F, style, S0) && spare(F) < 3
        && (C.tilesOf(F, 'incubator').some(k => C.INC_MAX - (F.lot[k].inc || 0) >= C.STALL_P.box) || F.birds.some(b => b.br && !b.sit))) {
        for (const Hm of homes) if (Hm.runs.length < C.MAX_RUNS) { const sp = runSpot(F, Hm.key); if (sp && spend(C.BUILD.run.p + C.STALL_P.eggs + 4)) return { t: 'build', k: 'run', at: sp, own: Hm.key }; }
        const cs = left > 3 && coopSpot(F); if (cs && spend(C.BUILD.coop.p + C.STALL_P.eggs + 25)) return { t: 'build', k: 'coop', at: cs };
      }
    }

    // 2a. a Motherly hen who lays little or nothing (an old pet, or a show hen) takes the brooder's chicks: safe from
    //     snakes and the cold, no brooder room used
    if (!careless) {
      const ch = F.birds.filter(c => c.s === 'c' && !C.isDuck(c) && F.lot[c.h] && F.lot[c.h].k === 'brooder');
      const mum = ch.length && F.birds.find(h => C.canMother(h) && (h.a >= C.OLD || (style === 'showman' && C.BREED[h.b].lay <= 6)) && !C.motherWhy(F, h, 1));
      if (mum) { let n = Math.min(ch.length, C.MOTHER_MAX); while (n > 1 && C.motherWhy(F, mum, n)) n--; return { t: 'mother', id: mum.id, ids: ch.slice(0, n).map(c => c.id) }; }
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
      // the other lessons, for the whole group at once: a showman's pullets learn show manners and his cockerels to
      // strut; a grower's pullets to forage; a guard's flighty or timid pullets to be brave; bossy cockerels gentleness
      if (F.cash > 50) {
        const pul = ch.filter(b => b.sx === 'h' && !b.les), cks = ch.filter(b => b.sx === 'r' && !b.les && !C.has(b, 'guard'));
        const teach = (lesson, list) => { const ids = list.filter(b => !C.has(b, C.LESSONS[lesson].q)).map(b => b.id); return ids.length && spend(ids.length * C.SCHOOL.train.p) ? { t: 'school', what: 'train', lesson, ids } : null; };
        const a2 = style === 'showman' ? teach('manners', pul.filter(b => C.BREED[b.b].show >= 2)) || teach('strut', cks.filter(b => C.BREED[b.b].show >= 2))
          : style === 'grower' ? teach('forager', pul) : teach('brave', pul.filter(b => C.BREED[b.b].flighty || C.has(b, 'timid') || C.has(b, 'escape')));
        if (a2) return a2;
        const g2 = teach('gentle', cks.filter(b => C.has(b, 'bossy'))); if (g2) return g2;
      }
    }

    // (a farm that is all in keeps nothing back from tonight's visitor: a bill can wait, a hen can't)
    const now = c => F.cash - c >= (allIn ? 0 : reserve);
    // 3. defences: a predator that ate here comes back the same way, so block its way in first. Tonight's visitor:
    //    the bot knows its side (and the half, after looking for tracks), never its lane, so it makes every way in
    //    from that side safe that it can afford, nearest the coops first
    if (!careless) {
      for (const d of F.dens) {
        if (d.edge == null || d.lane == null) continue;
        const a = laneFix(F, d.type, d.edge, d.lane, style, now); if (a) return a;
      }
      const n = F.next, NP = n && C.PRED[n.type];
      if (NP && NP.ground && n.edge) {
        const N = C.laneCount(F, n.edge), [lo, hi] = n.clue || [0, N - 1];
        // the guard looks for tracks when three or more ways in from that side are open (it halves the work)
        if ((style === 'guard' || allIn) && !n.clue && F.pets < C.PETS) { let open = 0; for (let l = 0; l < N; l++) { const m = C.wouldMeet(F, n.type, n.edge, l); if (m && m.res === 'open' && !m.guard) open++; } if (open >= 3) return { t: 'tracks' }; }
        for (let l = lo; l <= hi; l++) { const a = laneFix(F, n.type, n.edge, l, style, now); if (a) return a; }
      }
      // everything below is for later nights: it waits until there is a repair fund left over (whatever stops a
      // predator breaks, and a farm that can't mend it loses the next night)
      // (a farm that is all in sees to tonight's visitor only until it is back from the market)
      const spendL = c => later && extra(c + 4 * C.REPAIR);
      // (a hawk or owl that took a bird comes back like any other: its nets are tonight's job too)
      const skyNow = (NP && !NP.ground) || F.dens.some(d => !C.PRED[d.type].ground);
      const sky = (NP && !NP.ground) || F.dens.some(d => !C.PRED[d.type].ground) || (style === 'guard' ? true : s <= 1 && F.cash > 40);
      if (sky) for (const Hm of homes) if (Hm.birds.length) for (const rk of Hm.runs) if (!F.lot[rk].net && (skyNow ? now : spendL)(C.UP.net.p)) return { t: 'up', k: 'net', at: rk };
      const locks = style === 'guard' || F.dens.some(d => C.PRED[d.type].lock) || F.cash > 50;
      if (locks) for (const k of C.coops(F).concat(C.tilesOf(F, 'brooder'), C.tilesOf(F, 'shed'))) if (!F.lot[k].lock && !F.lot[k].tr && (F.lot[k].k !== 'coop' || C.birdsIn(F, k).length) && (F.dens.some(d => C.PRED[d.type].lock) ? spend : spendL)(C.UP.lock.p)) return { t: 'up', k: 'lock', at: k };
      // a fence line along the fox's sides (the field and the woods), the guard's first
      const fenceRow = style === 'guard' || st.t >= 2 || F.cash > 70;
      if (fenceRow) for (const e of style === 'guard' && F.cash > 100 ? ['field', 'woods'] : ['field']) for (let l = 0; l < C.laneCount(F, e); l++) { const m = C.wouldMeet(F, 'fox', e, l); if (m && m.res === 'open' && !m.guard) { const spot = guardSpot(F, e, l); if (spot && spendL(C.BUILD.fence.p)) return { t: 'build', k: 'fence', at: spot }; } }
      if (style === 'guard' && F.cash > 60 && !C.tilesOf(F, 'trap').length) { const sp = empties([top - 1]).find(k => !touchesHome(F, k)); if (sp && spendL(C.BUILD.trap.p)) return { t: 'build', k: 'trap', at: sp }; }
      // rats: rat traps in a coop they live in; a dig guard on the road fences for the guard (stray dogs dig)
      for (const k of C.coops(F)) if (F.lot[k].rats && !F.lot[k].rtrap && spend(C.UP.rtrap.p)) return { t: 'up', k: 'rtrap', at: k };
      if (style === 'guard' && F.cash > 70) for (let l = 0; l < C.W; l++) { const m = C.wouldMeet(F, 'stray', 'road', l); if (m && m.res === 'fence' && m.dig && spendL(C.UP.wire.p)) return { t: 'up', k: 'wire', at: m.at }; }
      // the farm dog: a kennel in the middle of the coops for the guard (or a farm a predator keeps coming back to);
      // the pup is trained with visits before anything else
      if (F.dog && !C.trained(F) && F.pets < C.PETS) return { t: 'train' };
      if (later && !C.tilesOf(F, 'kennel').length && wantDog(F, style, left) && spendL(C.BUILD.kennel.p + C.ANIMALS.dog.p + 10)) { const sp = kennelSpot(F); if (sp) return { t: 'build', k: 'kennel', at: sp }; }
    }
    // 3a. the chicken tractor (the grower's): built once there are birds to fill it, moved to fresh grass each season
    if (!careless) {
      for (const k of Object.keys(F.lot).sort()) if (F.lot[k].tr && F.lot[k].mv !== st.t && F.lot[k].gt !== st.t && s !== 3) { const to = tractorSpot(F, k); if (to) { const a = { t: 'tractor', at: k, to }; if (ok(a)) return a; } }
      if (later && style === 'grower' && left > 3 && !Object.keys(F.lot).some(k => F.lot[k].tr) && F.birds.filter(b => b.s !== 'c' && !C.isDuck(b)).length >= 6 && extra(C.BUILD.tractor.p + 20)) { const sp = tractorSpot(F, null); if (sp) return { t: 'build', k: 'tractor', at: sp }; }
    }

    // 4. crowded homes: move birds to a home with room, else add a run
    for (const Hm of homes) if (Hm.crowded) {
      const to = homes.filter(x => x !== Hm && x.free > 0).sort((x, y) => y.free - x.free)[0];
      if (to) { const ids = Hm.birds.filter(b => b.s !== 'c' && !b.br && !b.pet).slice(0, Math.min(to.free, Hm.over)).map(b => b.id); while (ids.length) { const a = { t: 'move', ids, to: to.key }; if (ok(a)) return a; ids.pop(); } }
      const spot = runSpot(F, Hm.key);
      if (spot && Hm.runs.length < C.MAX_RUNS && F.cash >= C.BUILD.run.p && (careless || spend(C.BUILD.run.p) || F.cash >= C.BUILD.run.p + 6)) return { t: 'build', k: 'run', at: spot, own: Hm.key };
    }

    // 4-. a drake's farm gets the brooder and the incubator for his ducklings before the hens' room takes the money
    //     (all in; a careful farm comes to them in step 6)
    if (allIn && left > 3 && F.birds.some(b => C.isDuck(b) && b.s === 'r' && b.a >= 1) && F.birds.some(b => C.isDuck(b) && b.s === 'h')) {
      const k = !C.tilesOf(F, 'brooder').length ? 'brooder' : !C.tilesOf(F, 'incubator').length ? 'incubator' : null, sp = k && utilSpot(F);
      // (the eggs in the basket count as money, as in 4a: they are sold on today's trip)
      if (sp && F.cash >= C.BUILD[k].p && (F.tripped ? extraD(C.BUILD[k].p + 10) : F.cash + Math.floor(C.eggTotal(F) / 12) * C.eggPrice(st) - C.BUILD[k].p >= reserve + nightCost(F))) return { t: 'build', k, at: sp };
    }
    // ... and the pond. Ducks, their drake, a brooder and an incubator cost a farm about $50 of its race, so all in
    // they are the guard's (the farm that plays safe), dug before the trip from Fall of year 1 in a long game, with the
    // money for a drake and a duck, and only while no farm is ALL_IN dollars ahead of it. (A careful farm: step 5.)
    if (!careless && !F.tripped && style === 'guard' && !C.ponds(F).length && left > 6 && st.t >= 2 && laying(F) >= 8 && !st.farms.some(G => C.worth(st, G) - C.worth(st, F) >= ALL_IN)) {
      const sp = utilSpot(F), c = C.BUILD.pond.p + C.buyPrice(st, 'rooster', 'duck') + C.buyPrice(st, 'hen', 'duck');
      if (sp && F.cash >= C.BUILD.pond.p && F.cash + Math.floor(C.eggTotal(F) / 12) * C.eggPrice(st) - c >= reserve + nightCost(F)) return { t: 'build', k: 'pond', at: sp };
    }
    // 4a. all in: before the trip, room for the hens the egg money will buy (a run is 2 places for $6; a new coop
    //     when every coop has its runs). It counts the eggs in the basket as money and stops at what the market has.
    if (allIn && !F.tripped && left > 2) {
      const eggs$ = Math.floor(C.eggTotal(F) / 12) * C.eggPrice(st), per = 11;   // a hen and her share of a bag
      const budget = F.cash + eggs$ - reserve - nightCost(F), room = roomLeft(F);
      let stock = C.forSale(st, F.id).filter(r => r.cat === 'hens' && r.src !== 'trader').length;
      for (const it of ['hen', 'pullet']) for (const b in st.market.stock[it]) if (b !== 'duck') stock += st.market.stock[it][b];
      if (Math.floor(budget / per) > room && room < stock) {
        for (const Hm of homes) if (Hm.runs.length < C.MAX_RUNS) { const sp = runSpot(F, Hm.key); if (sp && F.cash >= C.BUILD.run.p && budget - C.BUILD.run.p >= (room + 1) * per) return { t: 'build', k: 'run', at: sp, own: Hm.key }; }
        const cs = coopSpot(F); if (cs && left > 3 && F.cash >= C.BUILD.coop.p && budget - C.BUILD.coop.p >= (room + 1) * per) return { t: 'build', k: 'coop', at: cs };
      }
    }
    if (left > 2) {
      // 5. room to store feed
      if (C.feedNeed(F, st.t) + (allIn ? 0 : 2) > C.storeCap(F) && !C.tilesOf(F, 'shed').length) { const sp = utilSpot(F); if (sp && F.cash >= C.BUILD.shed.p && (careless || spend(C.BUILD.shed.p))) return { t: 'build', k: 'shed', at: sp }; }
      // a pond for a few ducks (their eggs sell high), once the farm is on its feet: growers and guards early, with a
      // drake to breed ducklings; a showman only with money to spare
      if (!allIn && !careless && !C.ponds(F).length && ((left > 5 && (style !== 'showman' || F.cash > 90) && st.t >= 1) || aimed('school'))) { const sp = utilSpot(F); if (sp && (style === 'showman' ? extra : extraD)(C.BUILD.pond.p + (style === 'showman' ? 3 * C.buyPrice(st, 'hen', 'duck') : C.buyPrice(st, 'rooster', 'duck') + C.buyPrice(st, 'hen', 'duck')) + 6)) return { t: 'build', k: 'pond', at: sp }; }
      // 6. a brooder for chicks, an incubator for the showman
      const drake = F.birds.some(b => C.isDuck(b) && b.s === 'r' && b.a >= 1);
      if (later && !C.tilesOf(F, 'brooder').length && (style === 'grower' || F.cash > 70 || careless || (drake && left > 3) || aimed('zoo')) && (s <= 1 || drake)) { const sp = utilSpot(F); if (sp && F.cash >= C.BUILD.brooder.p && (careless || (drake ? extraD : extra)(C.BUILD.brooder.p + 10))) return { t: 'build', k: 'brooder', at: sp }; }
      // an incubator: the showman's for show chicks, anyone's once a drake makes duck eggs fertile, a grower's with money to spare
      if (later && !careless && left > 3 && C.tilesOf(F, 'brooder').length && !C.tilesOf(F, 'incubator').length && (drake || F.cash > 40 || (style === 'showman' && s <= 1))) { const sp = utilSpot(F); if (sp && (drake ? extraD : extra)(C.BUILD.incubator.p + 15)) return { t: 'build', k: 'incubator', at: sp }; }
      // a second pond for the ducklings, once a drake makes the first pond's eggs fertile and it is full
      if (!careless && drake && C.ponds(F).length === 1 && C.pondRoom(F) === 0 && left > 4 && C.tilesOf(F, 'incubator').length) { const sp = utilSpot(F); if (sp && spend(C.BUILD.pond.p + 10)) return { t: 'build', k: 'pond', at: sp }; }
      // a chick school once chicks are coming (growers and guards; a showman with money to spare)
      if (later && !careless && !C.tilesOf(F, 'school').length && C.tilesOf(F, 'brooder').length && left > 4 && (style !== 'showman' || F.cash > 90) && (F.birds.some(b => b.s === 'c') || s <= 1)) { const sp = utilSpot(F); if (sp && extra(C.BUILD.school.p + 12)) return { t: 'build', k: 'school', at: sp }; }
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
    if (!careless && F.pets < C.PETS && !(allIn && s === 1 && !F.tripped)) {   // all in: Summer's visits wait for the young show bird from the market
      const fairSoon = s === 0 || s === 1;
      // a contract that counts hearts first: a calm rooster for the film, happy birds for the school trip, tame chicks
      // for the petting zoo
      const ents = Object.values(C.entriesOf(F)).map(b => b.id), isEnt = b => ents.indexOf(b.id) >= 0 ? 1 : 0;
      const need = b => (aimed('movie') && b.s === 'r' && b.a >= 2 && b.c < 4) || (aimed('school') && b.s !== 'c' && b.c === 3) || (aimed('zoo') && b.a < 2 && b.c < 3);
      const pool = F.birds.filter(b => (b.s !== 'c' || aimed('zoo')) && b.pt !== st.t && b.c < C.HEARTS && b.a < C.OLD)
        .sort((x, y) => need(y) - need(x) || (allIn && fairSoon ? isEnt(y) - isEnt(x) : 0) || (fairSoon || style === 'showman' ? C.showScore(y) - C.showScore(x) : 0) || y.c - x.c || x.id - y.id);
      if (pool.length && (style === 'showman' || fairSoon || pool[0].c >= 3 || need(pool[0]))) return { t: 'pet', id: pool[0].id };
    }
    // 10. old hens: keep a pet in a coop with a bossy hen (she keeps the peace); the rest go at market
    for (const b of F.birds) if (C.stageOf(b) === 'old' && !b.pet && !careless) {
      if (C.birdsIn(F, b.h).some(x => C.has(x, 'bossy') && x !== b) && !C.birdsIn(F, b.h).some(x => x.pet)) return { t: 'keep', id: b.id };
    }
    // 10b. hired help, while there is time for it to pay: a night watch for the guard (or a farm a predator keeps
    //     coming back to), a chore hand for a farm with 3 or more homes, a farm kid for the showman's fair birds.
    //     When money runs short, the newest helper goes.
    if (!careless) {
      const has = k => !!C.helpOf(F, k), w = k => C.HELP[k].wage;
      if ((F.help || []).length && F.cash < 25 + C.wages(F)) return { t: 'fire', k: F.help[F.help.length - 1].k };
      if (left > 2) {
        if (!has('watch') && (style === 'guard' ? F.cash > 80 : F.dens.length > 0 && F.cash > 110) && extra(4 * w('watch'))) return { t: 'hire', k: 'watch' };
        if (!has('hand') && homes.length + C.ponds(F).length >= 3 && F.cash > 90 && extra(4 * w('hand'))) return { t: 'hire', k: 'hand' };
        if (!has('kid') && style === 'showman' && F.birds.filter(b => b.s !== 'c').length >= 8 && F.cash > 70 && extra(4 * w('kid'))) return { t: 'hire', k: 'kid' };
      }
      if (left <= 1 && (F.help || []).length) return { t: 'fire', k: F.help[0].k };   // the last season: no wages for nothing
    }
    // 11. to market once a season
    if (!F.tripped) return { t: 'go' };
    return endTurn(st, F, careless);
  }
  // ---------- careful, or all in ----------
  // Every farm's worth is on the Rivals tab for all to read. A farm that sees another one ALL_IN dollars or more
  // ahead of it stops being careful: it keeps only tonight's bills in the tin and puts the rest into room and hens
  // (see 4a and the market). Level with the leader again, it goes back to its careful ways. No farm is given
  // anything: the same prices, the same market, the same dice.
  const ALL_IN = 25, ALL_IN_HENS = 2, ALL_IN_ROOM = 2, CUSHION = 14;
  const layers = F => F.birds.filter(b => b.s === 'h' && b.a < C.OLD).length;
  const THIN = 6, laying = F => F.birds.filter(b => b.s === 'h' && b.a >= 2 && b.a < C.OLD && !C.isDuck(b)).length;
  const places = F => homesOf(F).reduce((n, H) => n + H.room, 0);
  // how far behind the farm in front this one is, in dollars; a flock ALL_IN_HENS hens bigger, or coops and runs
  // with ALL_IN_ROOM more places, counts as ALL_IN dollars (hens and room turn into money a few seasons later)
  function behind(st, F) {
    const mine = C.worth(st, F), hens = layers(F), room = places(F); let top = mine, flock = hens, big = room;
    for (const G of st.farms) if (G !== F) { top = Math.max(top, C.worth(st, G)); flock = Math.max(flock, layers(G)); big = Math.max(big, places(G)); }
    return Math.max(top - mine, flock - hens >= ALL_IN_HENS || big - room >= ALL_IN_ROOM ? ALL_IN : 0);
  }
  // what tonight's visitor will cost to keep out: a net for every open run under a hawk or owl, about $5 a way in
  // for a visitor on the ground (the ways its tracks leave open)
  function nightCost(F) {
    const n = F.next, NP = n && C.PRED[n.type];
    let c = 0;
    for (const d of F.dens) c += C.PRED[d.type].ground ? 5 : 0;
    if ((NP && !NP.ground) || F.dens.some(d => !C.PRED[d.type].ground)) for (const Hm of homesOf(F)) if (Hm.birds.length) for (const rk of Hm.runs) if (!F.lot[rk].net) c += C.UP.net.p;
    if (!NP || !NP.ground) return c;
    if (!n.edge) return c;
    const N = C.laneCount(F, n.edge), r = n.clue || [0, N - 1];
    for (let l = r[0]; l <= r[1]; l++) { const m = C.wouldMeet(F, n.type, n.edge, l); if (m && m.res === 'open' && !m.guard) c += 5; }
    return c;
  }
  // does this farm want a box of the trader's rare eggs: the showman always (show stock), the grower for blue-egg
  // layers, anyone with money to spare
  function wantBox(F, style, S) { return style !== 'guard' || F.cash > 40; }
  // room the coops will have once every chick on the farm has grown up
  function spare(F) { return roomLeft(F) - F.birds.filter(c => c.s === 'c' && !C.isDuck(c)).reduce((n, c) => n + (F.lot[c.h] && F.lot[c.h].k === 'brooder' ? 1 : 0.5), 0); }
  // can the farm add a run to a coop (room to grow into)?
  function canGrow(F) { return homesOf(F).some(Hm => Hm.runs.length < C.MAX_RUNS && runSpot(F, Hm.key)); }
  // ... and less the chicks still in the incubator (about 2 in 3 hatch)
  function growRoom(F) { return spare(F) - C.tilesOf(F, 'incubator').reduce((n, k) => n + (F.lot[k].clutch || []).filter(x => !C.isDuck({ b: x.damB })).reduce((m, x) => m + x.n, 0), 0) * 2 / 3; }
  // how many more chicks the farm's Motherly hens could take under their wings
  function wingRoom(F) { let n = 0; for (const h of F.birds) if (C.canMother(h)) { let k = C.MOTHER_MAX; while (k > 0 && C.motherWhy(F, h, k)) k--; n += k; } return n; }
  // the Motherly hen with the most room for n chicks (or null)
  function mumFor(F, n) { return F.birds.filter(h => C.canMother(h) && !C.motherWhy(F, h, n)).sort((x, y) => (y.a >= C.OLD) - (x.a >= C.OLD) || C.BREED[x.b].lay - C.BREED[y.b].lay || x.id - y.id)[0] || null; }
  // how much a farm wants chicks of this breed: layers for the grower, show birds for the showman, both for the guard
  function hatchWant(style, br) {
    const B = C.BREED[br];
    return style === 'showman' ? B.show * 10 + B.lay : style === 'guard' ? B.show * 3 + B.lay : B.lay * 2 + B.show;
  }
  // the season's bills: pay feed, the vet, bedding, then the land, skipping from the bottom when money is short
  function endTurn(st, F, careless) {
    const all = C.bills(st, F), skip = [];
    if (careless) for (const x of all) if (x.id.indexOf('bed:') === 0 || x.id.indexOf('vet:') === 0 || x.id.indexOf('crew:') === 0) skip.push(x.id);
    const order = all.filter(x => x.id.indexOf('crew:') === 0).concat(all.filter(x => x.id.indexOf('wage:') === 0)).concat(all.filter(x => x.id === 'land')).concat(all.filter(x => x.id.indexOf('bed:') === 0), all.filter(x => x.id.indexOf('vet:') === 0), all.filter(x => x.id === 'feed'));
    for (const x of order) { if (C.billTotal(st, F, skip) <= F.cash) break; if (skip.indexOf(x.id) < 0) skip.push(x.id); }
    return { t: 'end', skip };
  }

  // ---------- at the market ----------
  function market(st, F, s, left, style, careless, ok, first, allIn, cushion, landWaits) {
    const M = st.market, aim = aims(st, F), aimed = k => aim.indexOf(k) >= 0;
    // the trader's rare eggs were bought to hatch tonight: never sold
    const held = F.eggs.f.filter(x => x.ck === 'trader').reduce((n, x) => n + x.n, 0);
    // hatching eggs first, while the stall pays more for them than for eating eggs (the dearest kind first)
    if (F.hdz < C.HATCH_DZ) {
      const own = k => F.eggs.f.filter(x => x.ck !== 'trader' && C.chickBreed(x) === k).reduce((n, x) => n + x.n, 0);
      const kinds = C.hatchKinds(F).map(k => Object.assign({}, k, { n: own(k.kind) })).filter(k => k.price > C.eggPrice(st) && k.n >= 12).sort((x, y) => y.price - x.price || (x.kind < y.kind ? -1 : 1));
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
    const dz = Math.floor((C.eggTotal(F) - held) / 12);
    if (dz > 0) return { t: 'sellEggs', dz };
    // the special stall: swap a spare rooster for a pullet; groom fair birds before the Summer fair
    const S = M.stall, SL = (S && S.left) || {};
    if (S && !careless) {
      if (S.k === 'swap' && SL.swap > 0) for (const Hm of homesOf(F)) {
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
      const homes = homesOf(F);
      for (const Hm of homes) {
        const roos = Hm.birds.filter(b => b.s === 'r').sort((x, y) => C.has(y, 'guard') - C.has(x, 'guard') || C.showScore(y) - C.showScore(x) || y.a - x.a || x.id - y.id);
        const keep = roos.some(b => C.has(b, 'guard')) ? 2 : 1;   // a guard keeps the peace with one other rooster
        roos.slice(keep).forEach(b => sell.push(b.id));
        for (const b of Hm.birds) if (b.s === 'h' && b.a >= C.OLD && !b.pet && !b.br) sell.push(b.id);
      }
      // cockerel chicks known from chick school go young, except the ones learning to guard
      for (const b of F.birds) if (b.s === 'c' && b.sx === 'r' && !b.m && !C.has(b, 'guard')) sell.push(b.id);
      // crosses nobody wanted (Barnyard mix) go as young birds; chicks past the room they'll grow into go too
      for (const b of F.birds) if (b.b === 'mix' && b.s !== 'c' && b.a < 2 && !b.pet) sell.push(b.id);
      const over = Math.ceil(-spare(F));
      // a crowded coop: its youngest hens go up for sale, so the others keep their room
      for (const Hm of homes) if (Hm.crowded) Hm.birds.filter(b => b.s === 'h' && b.a < C.OLD - 2 && !b.br && !b.pet).sort((x, y) => x.a - y.a || y.id - x.id).slice(0, Math.max(1, Math.ceil(Hm.units - Hm.room))).forEach(b => sell.push(b.id));
      if (over > 0) F.birds.filter(b => b.s === 'c' && !C.isDuck(b) && !b.m && b.sx !== 'r').sort((x, y) => x.a - y.a || y.id - x.id).slice(0, over).forEach(b => sell.push(b.id));
      // when hens fetch a good price, a hen past her best goes too (the two oldest laying hens over 6 seasons)
      if (st.px && st.px.m.hen >= 120) F.birds.filter(b => b.s === 'h' && !C.isDuck(b) && b.a >= C.OLD - 2 && b.a < C.OLD && !b.br && !b.fs).sort((x, y) => y.a - x.a || x.id - y.id).slice(0, 2).forEach(b => sell.push(b.id));
      // chicks hatched here that the farm has no room to raise: the town pays for them
      // a farm that is looking for one of these, or the town (for chicks), pays more than the dealer: sold on the spot
      // (a bird nobody bought last season goes to the dealer now, and her place is free)
      {
        const here = sell.concat(F.birds.filter(b => b.fs).map(b => b.id)).filter((id, i, x) => x.indexOf(id) === i && F.birds.some(b => b.id === id));
        const sure = here.length ? C.offers(st, F.id, here).list.filter(o => o.to !== 'dealer' || F.birds.some(b => b.id === o.id && b.lw)).map(o => o.id) : [];
        if (sure.length) { const a = { t: 'sellBest', ids: sure }; if (ok(a)) return a; }
      }
      // the rest go up for sale to the other farms at the suggested price (the dealer pays less)
      const list = sell.filter(id => { const b = F.birds.find(x => x.id === id); return b && !b.fs; });
      if (list.length) { const a = { t: 'mark', ids: list, on: true }; if (ok(a)) return a; }
      // a listing nobody bought last season: cut the price by a quarter (it is processed after a second unsold night)
      for (const b of F.birds) if (b.fs && b.lw != null) {
        const p = Math.max(1, Math.floor(C.suggestPrice(st, b).p * 0.75));
        if (p < b.ask) { const a = { t: 'mark', ids: [b.id], on: true, p }; if (ok(a)) return a; }
      }
      // short of money for feed: sell a hen or two
      const need = Math.max(0, C.feedNeed(F, st.t) - F.feed) * C.bagPrice(st) + C.LAND + F.owed + homesOf(F).length * C.BEDDING + F.birds.filter(b => b.sick).length * C.VET;
      if (F.cash < need) {
        const hens = F.birds.filter(b => b.s === 'h' && b.a >= 2 && !b.br).sort((x, y) => C.showScore(x) - C.showScore(y) || x.id - y.id);
        const ids = []; let got = 0;
        for (const b of hens) { if (F.cash + got >= need) break; ids.push(b.id); got += C.dealerPrice(st, b); }
        if (ids.length && ok({ t: 'sellBest', ids })) return { t: 'sellBest', ids };
      }
    }
    const T = F.trip, slotsLeft = C.TRUCK - C.slotsUsed(F);
    const needBags = () => Math.max(0, C.feedNeed(F, st.t) - F.feed);
    // buy birds while there is time for them to pay, keeping money for their feed
    if (left > 2 && !T.boughtBirds) {
      const sitting = F.birds.reduce((x, b) => x + (b.sit || 0), 0);
      const room = roomLeft(F) - Math.ceil((sitting + held) / 3);   // keep room for the chicks a broody hen is sitting on, and the trader's eggs
      // each style's breeds, the first choice turning over with the seasons so a flock gets a mix
      const pref = style === 'showman' ? (allIn ? ['barred', 'eeg', 'orpington', 'silkie'] : ['silkie', 'orpington', 'barred', 'eeg']) : style === 'guard' ? ['barred', 'eeg', 'orpington', 'red'] : careless ? ['red', 'barred'] : ['red', 'leghorn', 'eeg', 'barred'];
      const turn = allIn ? pref : pref.slice(st.t % pref.length).concat(pref.slice(0, st.t % pref.length));   // all in: the style's best layer first, every season
      // a contract's birds first: Leghorns for the wedding photos, Easter Eggers for the restaurant, show breeds for the film
      // (only while the contract isn't met yet: a farm doesn't change its flock for good; show breeds only for the
      // showman, whose flock they suit: the others lost more egg money on them than the film paid)
      const gap = k => aimed(k) && !C.ctrScore(st, F, C.ctrOf(st, k)).met;
      const want = [].concat(gap('wedding') ? ['leghorn'] : [], gap('diner') ? ['eeg'] : [], gap('movie') && style === 'showman' ? ['silkie', 'orpington'] : []);
      const breeds = want.concat(turn.filter(b => want.indexOf(b) < 0));
      // (all in: no spare bag and no $6 float, but the money tonight's visitor will cost stays in the tin)
      const after = n => F.cash - (needBags() + Math.ceil(n / C.BAG_UNITS) + (careless || allIn ? 0 : 1)) * C.bagPrice(st) - (careless ? C.LAND : (allIn ? nightCost(F) + cushion - 2 : 6) + (landWaits ? 0 : C.LAND + F.owed) + homesOf(F).length * C.BEDDING);
      // all in, a pond with nothing on it: its drake and a first duck come before the hens (the pond is paid for)
      if (allIn && style !== 'showman' && C.ponds(F).length && C.pondRoom(F) > 1 && !F.birds.some(C.isDuck) && slotsLeft > 1) {
        const dk = { t: 'buy', item: 'rooster', breed: 'duck', n: 1 }, dh = { t: 'buy', item: 'hen', breed: 'duck', n: 1 };
        if (M.stock.rooster.duck && M.stock.hen.duck && after(2) >= C.buyPrice(st, 'rooster', 'duck') + C.buyPrice(st, 'hen', 'duck') && ok(dk)) return dk;
      } else if (allIn && style !== 'showman' && C.pondRoom(F) > 0 && F.birds.some(b => C.isDuck(b) && b.s === 'r') && !F.birds.some(b => C.isDuck(b) && b.s === 'h') && M.stock.hen.duck && slotsLeft > 0) {
        const dh = { t: 'buy', item: 'hen', breed: 'duck', n: 1 }; if (after(1) >= C.buyPrice(st, 'hen', 'duck') && ok(dh)) return dh;
      }
      // the other farms' birds first: a fair price (at most a third over today's value), the style's breeds first
      const fromFarms = (cat, fit) => C.forSale(st, F.id).filter(r => r.src !== 'trader' && r.cat === cat && fit(r.b) && r.p <= Math.ceil(C.birdValue(r.b, st) * 4 / 3) && after(1) >= r.p)
        .sort((x, y) => (breeds.indexOf(x.b.b) < 0) - (breeds.indexOf(y.b.b) < 0) || x.p - y.p || x.b.a - y.b.a || x.id - y.id);
      const buyFrom = r => { const a = { t: 'buyBird', from: r.src, id: r.id }; return ok(a) ? a : null; };
      // eggs cheap: fewer new layers; a farm keeps a couple of places spare
      const layerCap = (careless ? 9 : style === 'grower' ? 8 : 6) - (st.px && st.px.eggD < 0 ? 2 : 0);
      const roosterOk = !allIn || C.tilesOf(F, 'brooder').length > 0;   // all in: a rooster only for a farm that hatches
      const boughtN = T.bought.filter(x => / from /.test(x)).length;
      // with a box of the trader's eggs bought today, no more birds: they would take the room his chicks need
      if (!careless && boughtN < layerCap && !held) {
        // a rooster for a coop of hens with none
        const noRoo = homesOf(F).find(x => !x.rooster && x.birds.filter(b => b.s === 'h').length >= 3 && !x.birds.some(b => b.s === 'r'));
        if (noRoo && roosterOk && room >= 1 && (style !== 'guard' || C.tilesOf(F, 'brooder').length)) for (const r of fromFarms('roosters', b => b.a >= 1 && !C.isDuck(b))) { const a = buyFrom(r); if (a) return a; }
        // laying hens and pullets
        if (room >= 2 || (room >= 1 && roomLeft(F) <= 2)) for (const r of fromFarms('hens', b => !C.isDuck(b) && b.a < C.OLD - 2)) { const a = buyFrom(r); if (a) return a; }
        // chicks for the brooder, in Spring and Summer
        if (s <= 1 && !(S && S.k === 'chickday' && SL.chick > 0) && C.brooderRoom(F) - held >= 1 && spare(F) >= 1) for (const r of fromFarms('chicks', b => !C.isDuck(b) && b.sx !== 'r')) { const a = buyFrom(r); if (a) return a; }
        // ducks for a pond with room
        if (C.pondRoom(F) > 0) for (const r of fromFarms('ducks', b => b.s !== 'c' && b.a < C.OLD - 2 && (b.s === 'h' || !F.birds.some(x => x.b === 'duck' && x.s === 'r')))) { const a = buyFrom(r); if (a) return a; }
      }
      // chicks for the brooder in Spring and Summer: sexed pullet chicks on chick days, a Marans pullet or a box of
      // rare hatching eggs from the travelling trader
      const br = C.brooderRoom(F) - held;   // keep brooder room for the chicks of the trader's eggs
      // chick days: pullet chicks (the grower always, the guard with money in hand, the showman for a show breed), into
      // the brooder, or under a Motherly hen's wing when the brooder is short of room or there is none
      const cdWant = style === 'grower' || (style === 'guard' && F.cash > 35) || (style === 'showman' && (C.BREED[S && S.br || 'red'].show >= 2 || F.cash > 50));
      if (S && !careless && S.k === 'chickday' && SL.chick > 0 && s <= 1 && left > 2 && cdWant && spare(F) >= 2) {
        const p = C.buyPrice(st, 'chick', S.br) + C.STALL_P.chickUp, cap = n => n * p <= after(n) && n <= spare(F);
        let n = Math.min(br, SL.chick, 6); while (n > 0 && !cap(n)) n--;
        if (n >= 2) { const a = { t: 'stall', what: 'chick', n }; if (ok(a)) return a; }
        let m = Math.min(SL.chick, 4); while (m > 0 && (!cap(m) || !mumFor(F, m))) m--;
        if (m >= 2) { const a = { t: 'stall', what: 'chick', n: m, to: mumFor(F, m).id }; if (ok(a)) return a; }
      }
      if (S && !careless && S.k === 'trader') {
        if (SL.pullet > 0 && room >= 1 && style !== 'guard' && after(1) >= C.STALL_P.pullet + 10) { const a = { t: 'stall', what: 'pullet' }; if (ok(a)) return a; }
        // a box of rare eggs, to set tonight: in an incubator with room (and room for the chicks), or under a broody hen
        const incFree = C.tilesOf(F, 'incubator').some(k => C.INC_MAX - (F.lot[k].inc || 0) >= C.STALL_P.box) && br + wingRoom(F) >= 4 && (growRoom(F) >= 3 || (canGrow(F) && F.cash >= C.STALL_P.eggs + 2 * C.BUILD.run.p + 10));
        // a broody hen with an empty nest and room in her coop for the chicks (or a run she can have added)
        const nest = F.birds.some(b => { if (!b.br || b.sit) return false; const Hm = homesOf(F).find(x => x.key === b.h); return !!Hm && (Hm.free * 2 >= 4 || (Hm.runs.length < C.MAX_RUNS && !!runSpot(F, Hm.key) && F.cash >= C.STALL_P.eggs + C.BUILD.run.p + 10) || (left > 3 && !!coopSpot(F) && F.cash >= C.STALL_P.eggs + C.BUILD.coop.p + 30)); });
        const boxed = T.bought.some(x => /hatching eggs/.test(x));
        const want = wantBox(F, style, S);
        if (SL.eggs > 0 && !boxed && (incFree || nest) && want && left > 2 && C.fertN(F) < 12 && after(0) >= C.STALL_P.eggs + 8) { const a = { t: 'stall', what: 'eggs' }; if (ok(a)) return a; }
      }
      // no brooder room for chicks, but a Motherly hen: chicks for her to raise (Spring and Summer)
      if (!careless && br < 3 && s <= 1 && left > 3 && style !== 'showman' && spare(F) >= 4) {
        const mum = mumFor(F, 3);
        if (mum) for (const b of breeds) { const n = Math.min(3, M.stock.chick[b]); if (n >= 2 && after(n) >= n * C.buyPrice(st, 'chick', b) + 6) { const a = { t: 'buy', item: 'chick', breed: b, n, to: mum.id }; if (ok(a)) return a; } }
      }
      if (br >= 4 && s <= 1 && left > 3 && C.tilesOf(F, 'brooder').length) {
        for (const b of breeds) {
          const n = Math.min(br, M.stock.chick[b], 10, Math.floor(spare(F)));   // chicks need coop room once grown
          if (n >= 4 && after(n) >= n * C.buyPrice(st, 'chick', b)) { const a = { t: 'buy', item: 'chick', breed: b, n }; if (ok(a)) return a; }
        }
      }
      // all in, before the Summer fair: a young show bird when the farm has none (often the only entry in its class)
      if (allIn && s === 1 && room >= 1 && !F.birds.some(b => C.fairClass(b) === 'young')) for (const b of ['silkie', 'orpington', 'barred', 'eeg']) { const a = { t: 'buy', item: 'pullet', breed: b, n: 1 }; if (M.stock.pullet[b] > 0 && after(1) >= C.buyPrice(st, 'pullet', b) && ok(a)) return a; }
      if (room >= (allIn ? 1 : 2) && !held) {   // not with the trader's eggs to set: grown birds would take his chicks' room
        const items = s <= 1 ? ['pullet', 'hen'] : ['hen', 'pullet'];
        for (const it of items) for (const b of breeds) {
          let n = Math.min(room, M.stock[it][b], careless ? 9 : style === 'grower' ? 8 : 6, (slotsLeft - 1) * 3);
          while (n > 0 && after(n) < n * C.buyPrice(st, it, b)) n--;
          if (n >= 1 && (allIn || n >= 2 || room <= 2)) { const a = { t: 'buy', item: it, breed: b, n }; if (ok(a)) return a; }
        }
      }
      // ducks for the pond
      const pr = C.pondRoom(F);
      // growers and guards start a pond with a drake, to hatch ducklings in the incubator
      const hasDrake = F.birds.some(b => b.b === 'duck' && b.s === 'r'), breeder = style !== 'showman' && !careless;
      if (pr > 0 && breeder && after(1) >= C.buyPrice(st, 'rooster', 'duck') + 10 && !hasDrake && M.stock.rooster.duck) { const a = { t: 'buy', item: 'rooster', breed: 'duck', n: 1 }; if (ok(a)) return a; }
      if (pr > 0 && !careless) { let n = Math.min(pr - (allIn && breeder && C.ponds(F).length === 1 ? 1 : 0), M.stock.hen.duck, (slotsLeft - 1) * 3);   // all in: one place stays free for the first ducklings (no money for a second pond)
        while (n > 0 && after(n) < n * C.buyPrice(st, 'hen', 'duck')) n--; if (n >= 1) { const a = { t: 'buy', item: 'hen', breed: 'duck', n }; if (ok(a)) return a; } }
      // a rooster for a coop of hens with none (fertile eggs to hatch)
      if (roosterOk && (style !== 'guard' || C.tilesOf(F, 'brooder').length) && room >= 1 && !held) {
        const Hm = homesOf(F).find(x => !x.rooster && x.birds.filter(b => b.s === 'h').length >= 3 && !x.birds.some(b => b.s === 'r'));
        if (Hm) for (const b of breeds) { const a = { t: 'buy', item: 'rooster', breed: b, n: 1 }; if (after(1) >= C.buyPrice(st, 'rooster', b) && ok(a)) return a; }
      }
    }
    // the trader's animals: a barn cat for a farm with rats (or the guard's), a farm dog once the kennel is built
    if (!careless) {
      const reserveM = (C.feedNeed(F, st.t) + 2) * C.bagPrice(st) + C.LAND + F.owed + 10;
      const rats = C.coops(F).some(k => F.lot[k].rats);
      if (!F.cat && (rats || C.coops(F).length >= 3) && F.cash - C.ANIMALS.cat.p >= reserveM && ok({ t: 'animal', k: 'cat' })) return { t: 'animal', k: 'cat' };
      if (!F.dog && C.tilesOf(F, 'kennel').length && F.cash - C.ANIMALS.dog.p >= reserveM && ok({ t: 'animal', k: 'dog' })) return { t: 'animal', k: 'dog' };
    }
    // the mill: cheaper feed, and heritage grain when enough hens lay to pay for it
    if (S && !careless && S.k === 'mill') {
      const layers = F.birds.filter(b => b.s === 'h' && !C.isDuck(b) && b.a >= 2 && b.a < C.OLD && !b.br).length;
      if (SL.grain > 0 && !F.grain && layers >= 6 && F.cash - C.STALL_P.grain >= Math.max(0, C.feedNeed(F, st.t) - F.feed) * C.bagPrice(st) + C.LAND + F.owed + 10 && ok({ t: 'stall', what: 'grain' })) return { t: 'stall', what: 'grain' };
      let mb = Math.max(0, C.feedNeed(F, st.t) + 2 - F.feed);
      mb = Math.min(mb, SL.feed || 0, C.storeCap(F) - F.feed, C.TRUCK - C.slotsUsed(F), Math.floor(F.cash / C.STALL_P.feed));
      if (mb > 0 && ok({ t: 'stall', what: 'feed', n: mb })) return { t: 'stall', what: 'feed', n: mb };
    }
    // feed for tonight, plus one bag spare
    let bags = Math.max(0, C.feedNeed(F, st.t) + (careless ? -1 : 1) - F.feed);
    bags = Math.min(bags, C.storeCap(F) - F.feed, C.TRUCK - C.slotsUsed(F), Math.floor(F.cash / C.bagPrice(st)));
    if (bags > 0) return { t: 'buy', item: 'feed', n: bags };
    return { t: 'back' };
  }

  // ---------- contracts ----------
  // which contracts each style goes for, best first (a farm can take on C.SIGN_MAX a year)
  const CTR_PREF = { showman: ['movie', 'wedding', 'zoo', 'school', 'diner', 'stand', 'survey', 'maze'], guard: ['survey', 'school', 'maze', 'movie', 'stand', 'wedding', 'diner', 'zoo'],
    grower: ['diner', 'stand', 'zoo', 'maze', 'wedding', 'school', 'survey', 'movie'] };
  // the contracts this farm signed that are still to be judged
  function aims(st, F) { return st.ctr ? st.ctr.cs.filter(c => !c.res && c.due >= st.t && c.sign.indexOf(F.id) >= 0).map(c => c.k) : []; }
  // the next one to sign, if any: in its style's order, leaving out what it can't reach from its own farm and purse
  function signPick(st, F, style, left) {
    if (!st.ctr || !C.CONTRACTS || C.signedN(st, F) >= C.SIGN_MAX) return null;
    const pref = CTR_PREF[style] || CTR_PREF.grower;
    const can = k => {
      if (k === 'maze') return F.strip || F.cash > C.STRIP_P + 35;
      if (k === 'school') return C.ponds(F).length || F.cash > 60;
      if (k === 'diner') return F.birds.filter(b => b.s === 'h' && b.a >= 1 && (C.isDuck(b) || ['eeg', 'olive', 'marans'].indexOf(b.b) >= 0)).length >= 2;
      if (k === 'zoo') return C.tilesOf(F, 'brooder').length || C.tilesOf(F, 'incubator').length;
      if (k === 'wedding') return F.birds.some(b => b.b === 'leghorn' || C.isDuck(b)) || F.cash > 40;
      return true;
    };
    const open = st.ctr.cs.filter(c => !c.res && c.due > st.t && c.sign.indexOf(F.id) < 0 && can(c.k)).sort((a, b) => pref.indexOf(a.k) - pref.indexOf(b.k));
    return open.length && C.check(st, F.id, { t: 'sign', k: open[0].k }) === null ? open[0].k : null;
  }

  // ---------- where to put things ----------
  const key = (r, c) => C.key(r, c);
  let KEEP = 99;   // rows from here up are kept empty (set at the start of each act)
  const free = (F, r, c) => r >= 0 && r < F.H && r < KEEP && c >= 0 && c < C.W && !F.lot[key(r, c)];
  function touchesHome(F, k) { return C.near(k).some(n => F.lot[n] && (F.lot[n].k === 'coop' || F.lot[n].k === 'run')); }
  // what to do so a predator from this side, along this lane, can't get at the birds: a dig guard on a fence it would
  // dig under, a lock on the door it would open, else a fence (or a trap, for one fences don't stop) on its way in
  function laneFix(F, type, edge, lane, style, spend) {
    const P = C.PRED[type], m = C.wouldMeet(F, type, edge, lane);
    if (!m) return null;
    if (m.res === 'fence' && m.dig && P.dig <= 5 && spend(C.UP.wire.p)) return { t: 'up', k: 'wire', at: m.at };
    if (m.res !== 'open' || m.guard) return null;
    const T = F.lot[m.at];
    if (T && (T.k === 'coop' || T.k === 'brooder' || T.k === 'shed') && !T.tr && !T.lock && P.lock && spend(C.UP.lock.p)) return { t: 'up', k: 'lock', at: m.at };
    if (T && T.lock && T.dm && spend(C.REPAIR)) return { t: 'up', k: 'repair', at: m.at };
    const kind = P.fence ? 'fence' : 'trap', spot = guardSpot(F, edge, lane);
    if (spot && spend(C.BUILD[kind].p)) return { t: 'build', k: kind, at: spot };
    return null;
  }
  // the first empty tile on a predator's way in from a side, before it reaches food
  function guardSpot(F, edge, lane) {
    for (const step of C.laneSteps(F, edge, lane)) {
      const x = F.lot[step.k];
      if (!x) return step.k;
      if (x.k !== 'fence' && x.k !== 'trap' && x.k !== 'garden' && x.k !== 'kennel') return null;
      if (step.look.slice(1).some(k => food(F, k))) return null;
    }
    return null;
  }
  const food = (F, k) => { const x = F.lot[k]; return !!(x && (x.k === 'coop' || x.k === 'run' || x.k === 'pond' || x.k === 'brooder' || x.k === 'incubator' || x.k === 'shed')); };
  // does this farm want a farm dog: the guard does, and anyone a predator keeps coming back to, with money to spare
  function wantDog(F, style, left) { return left > 3 && F.cash > 40 && (style === 'guard' || (F.dens.length > 1 && F.cash > 120)) && F.birds.length >= 6; }
  // the kennel: the empty tile whose 8 neighbours hold the most homes and runs
  function kennelSpot(F) {
    let best = null, bn = 0;
    for (let r = 0; r < F.H; r++) for (let c = 0; c < C.W; c++) {
      if (!free(F, r, c)) continue;
      let n = C.runOwners(F, key(r, c)).some(o => C.runsOf(F, o).length < C.MAX_RUNS) ? -2 : 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = F.lot[key(r + i, c + j)]; if (x && (x.k === 'coop' || x.k === 'run' || x.k === 'brooder')) n += x.k === 'run' ? 1 : 2; }
      if (n > bn) { bn = n; best = key(r, c); }
    }
    return bn >= 3 ? best : null;
  }
  // the chicken tractor's spot: fresh grass away from the edges, beside a fence or in the dog's reach if there is one
  function tractorSpot(F, from) {
    const reach = C.dogReach(F), out = [];
    for (let r = 1; r < F.H - 1; r++) for (let c = 1; c < C.W - 1; c++) {
      const k = key(r, c); if (!free(F, r, c) || k === from) continue;
      let sc = 0; if (reach.indexOf(k) >= 0) sc += 3;
      for (const n of C.near(k)) { const x = F.lot[n]; if (x && x.k === 'fence') sc += 2; if (x && (x.k === 'run' || x.k === 'coop')) sc -= 1; }
      out.push([sc, k]);
    }
    out.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1));
    return out.length ? out[0][1] : null;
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
  return { act, laneFix, behind, ALL_IN };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CMBot;
