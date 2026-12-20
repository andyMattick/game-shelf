/* Chicken Math: the rival farmers. A bot only reads what any farmer at the table could see (its own farm, the
 * market, the rivals' farms, the fair's public categories); it never reads the dice still to come (st.rng) or the
 * fair's secret categories, and it never changes the state. It returns one action at a time.
 * Three hidden ways of farming (F.style): grower (big flocks, more chicks), guard (safety first: locks, fences,
 * cleaning, vaccines) and showman (chases ribbons: specials, old birds, roosters, fertilized eggs). */
var CMBot = (function () {
  'use strict';
  const C = typeof CM !== 'undefined' ? CM : null;

  function act(st, pid) {
    const F = st.farms[pid], M = st.market, s = st.t % 4, style = F.style || 'grower';
    const left = st.end - st.t;               // seasons left, this one included
    const ok = a => C.check(st, pid, a) === null;
    const first = list => { for (const a of list) if (a && ok(a)) return a; return null; };
    if (st.acts > 40) return { t: 'end' };
    const careless = style === 'careless';      // a test farmer only (tests/sim.js): no upkeep, buys on hope
    const reserve = careless ? 0 : C.feedCost(F) + 6;
    const spend = c => F.cash - c >= reserve;
    const flocks = F.flocks.filter(f => !f.meat);
    let a;

    // 1. orders: the best-paying one first
    a = first(M.contracts.filter(c => !c.done).sort((x, y) => y.q * y.p - x.q * x.p || x.id - y.id).map(c => ({ t: 'contract', id: c.id })));
    if (a) return a;

    // 2. spare birds: give them a flock, else sell or process them
    for (const k of ['mother', 'rooster', 'broody']) {
      if (!F.spare[k]) continue;
      const want = flocks.filter(f => !f[k] && (k !== 'rooster' || !f.mother)).sort((x, y) => y.n - x.n || x.id - y.id);
      if (want.length && (k === 'mother' || want[0].n >= 6 || style === 'showman')) return { t: 'place', kind: k, flock: want[0].id };
      if (k === 'rooster' && style === 'showman' && left > 1) {
        const any = flocks.filter(f => !f.rooster).sort((x, y) => x.id - y.id)[0];
        if (any) return { t: 'place', kind: k, flock: any.id };
      }
      const listed = M.listings.filter(L => L.f === pid && L.kind === k).length;
      return { t: 'spare', kind: k, how: k !== 'rooster' || (s < 2 && left > 1 && listed < 2) ? 'live' : 'process' };
    }

    // 3. the brooder
    const b = F.brood;
    if (b) {
      if (!careless && !b.vacc && (style === 'guard' || b.n >= 8) && spend(b.n)) return { t: 'train', k: 'vacc' };
      if (!careless && !b.sexed && style !== 'showman' && spend(b.n)) return { t: 'train', k: 'sex' };
      if (!b.dev && b.n >= 4 && spend(10)) return style === 'showman' || !flocks.some(f => f.mother) ? { t: 'train', k: 'dev', want: 'mother' } : { t: 'train', k: 'dev' };
      if (b.age >= 1) {
        const p = F.pens.find(x => x.kind !== 'meat' && C.penRoom(F, x) > 0);
        if (p) return { t: 'grad', pen: p.id };
        const into = flocks.filter(f => f.n + b.n <= C.flockCap(f) || f.mother).sort((x, y) => (y.mother - x.mother) || x.n - y.n)[0];
        if (into) return { t: 'grad', to: into.id };
      }
    }

    // 4. crowded flocks: merge small ones, or sell the extra hens
    for (const f of F.flocks) {
      const capF = C.flockCap(f);
      if (f.n <= capF) continue;
      const into = F.flocks.filter(g => g !== f && g.meat === f.meat && g.n + f.n <= C.flockCap(g)).sort((x, y) => x.n - y.n)[0];
      if (into) return { t: 'merge', from: f.id, to: into.id };
      const extra = f.n - capF;
      if (spend(0) && !f.meat && s < 2 && left > 1) return { t: 'hens', flock: f.id, n: extra, how: 'live' };
      return { t: 'hens', flock: f.id, n: extra, how: 'process' };
    }
    // tiny flocks that waste a coop: fold them into a flock with a mother hen (no roll)
    const tiny = flocks.filter(f => f.n <= 3 && f.age >= 4);
    for (const f of tiny) {
      const into = flocks.find(g => g !== f && (g.mother || f.mother) && g.n + f.n <= Math.max(C.flockCap(g), f.mother ? 20 : 0));
      if (into) return { t: 'merge', from: f.id, to: into.id };
    }

    // 5. hatch fertilized eggs while there is time for the chicks to grow
    const fert = C.eggsFor(F, 'fert');
    if (fert >= 6 && left > 4 && s < 3) {
      if (F.incubator && !F.inc) return { t: 'hatch', n: Math.min(fert, C.INC_MAX), dest: 'inc' };
      const br = flocks.find(f => f.broody && f.sitting === 0 && C.flockCap(f) - f.n >= 4);
      if (br) return { t: 'hatch', n: Math.min(fert, C.BROODY_MAX, C.flockCap(br) - br.n), dest: { flock: br.id } };
    }

    // 6. sell what would spoil anyway (the showman keeps a dozen fertilized eggs when a fair asks for them)
    const fair = C.nextFair(st), keepFert = style === 'showman' && fair && fair.t === st.t && fair.pub.indexOf('fert') >= 0;
    for (const l of F.eggs.slice().sort((x, y) => C.spotEggPrice(st, y) - C.spotEggPrice(st, x))) {
      let dz = Math.floor(l.n / 12);
      if (keepFert && l.fert) dz = Math.max(0, dz - 1);
      if (dz > 0) return { t: 'sellEggs', dz, fert: l.fert, prem: l.prem };
    }
    const meatWanted = M.contracts.some(c => !c.done && c.item === 'meat');
    if (F.meat > 0 && (!meatWanted || left <= 1)) return { t: 'sellMeat', n: F.meat };

    // 7. feed plan
    if (st.t === 0 || s === 0) {
      const want = style === 'showman' ? 'organic' : style === 'guard' && F.pens.some(p => p.kind === 'pasture') ? 'crops' : 'store';
      if (F.feed !== want && (want !== 'organic' || F.cash > 120)) return { t: 'feed', plan: want };
    }

    // 8. improvements where the birds are, aimed at the predators about
    const about = new Set(st.predators.map(p => p.type));
    const lvl = style === 'guard' ? 2 : 1;
    const used = F.pens.filter(p => C.flocksIn(F, p.id).length);
    for (const p of careless ? [] : used) {
      const fl = C.flocksIn(F, p.id);
      const list = [];
      if (fl.some(f => C.young(f)) && p.kind !== 'pasture') list.push(['heater', 1]);
      if (style !== 'grower' || F.cash > 60) list.push(['clean', 1]);
      if (about.has('fox') || about.has('raccoon')) list.push(p.kind === 'pasture' ? ['fence', lvl] : ['door', lvl], ['fence', 1]);
      if (about.has('hawk') || about.has('owl')) list.push(p.kind === 'pasture' ? ['grazing', 1] : ['roof', lvl]);
      if (about.has('possum')) list.push(['fence', 1]);
      if (about.has('snake') || about.has('raccoon')) list.push(['ground', 1]);
      list.push(p.kind === 'pasture' ? ['fence', 1] : ['door', 1], p.kind === 'pasture' ? ['grazing', 1] : ['roof', 1]);
      if (style === 'guard') list.push(['trap', 1], ['water', 1], ['feeder', 1]);
      else if (F.cash > 90) list.push(['feeder', 1], ['water', 1]);
      for (const [k, lv] of list) {
        const I = C.IMP[k];
        if (I.on.indexOf(p.kind) < 0) continue;
        if (k === 'trap' ? p.imp.trap >= 1 : p.imp[k] >= lv) continue;
        if (!spend(I.p[lv - 1])) continue;
        return { t: 'imp', pen: p.id, k, lv };
      }
    }

    // 9. grow the farm (not near the end: it would not pay back)
    if (left > 2) {
      const full = F.pens.filter(p => p.kind !== 'meat').every(p => C.penRoom(F, p) <= 0) || (b && b.n >= 6 && !F.pens.some(p => p.kind !== 'meat' && C.penRoom(F, p) > 0));
      if (!F.trainer && spend(C.BUILD.trainer.p + 20) && s < 2) return { t: 'build', what: 'trainer' };
      if (full) {
        const coop = F.pens.find(p => p.kind === 'coop' && !p.ext);
        if (coop && spend(C.EXT_COST + 20)) return { t: 'ext', pen: coop.id };
        if (style === 'grower' && !F.pens.some(p => p.kind === 'pasture') && spend(C.BUILD.pasture.p + 30)) return { t: 'build', what: 'pasture' };
        if (spend(C.BUILD.coop.p + 30)) return { t: 'build', what: 'coop' };
      }
      if (style === 'showman' && !F.incubator && spend(C.BUILD.incubator.p + 30)) return { t: 'build', what: 'incubator' };
      if (style === 'grower' && !F.pens.some(p => p.kind === 'meat') && left > 6 && spend(C.BUILD.meatcoop.p + 60)) return { t: 'build', what: 'meatcoop' };
    }

    // 10. buy chicks in the growing seasons
    if (left > 3 && s < 2) {
      const per = Math.max(M.price.chick, M.price.pullet);
      const room = F.trainer ? C.BROOD_MAX - (b ? b.n : 0) : 0;
      const src = style === 'grower' ? ['sr', 'store', 'pullet'] : ['pullet', 'sr', 'store'];
      const avail = k => k === 'store' ? M.store : M.hatch[k];
      if (room >= 6 && (!b || b.age === 0)) {
        for (const k of src) {
          const n = Math.min(room, avail(k), Math.floor((F.cash - reserve - 20) / per), style === 'grower' ? 20 : 12);
          if (n >= 6) return { t: 'chicks', src: k, n, dest: 'brood' };
        }
      }
      const meat = F.pens.find(p => p.kind === 'meat' && C.penRoom(F, p) > 0);
      if (meat && s === 0) {
        const n = Math.min(20, avail('sr'), Math.floor((F.cash - reserve - 30) / M.price.chick));
        if (n >= 10) return { t: 'chicks', src: 'sr', n, dest: { pen: meat.id } };
      }
      const empty = F.pens.find(p => p.kind !== 'meat' && C.penRoom(F, p) > 0 && p.imp.heater);
      if (!F.trainer && empty) {
        for (const k of src) {
          const n = Math.min(10, avail(k), Math.floor((F.cash - reserve - 20) / per));
          if (n >= 6) return { t: 'chicks', src: k, n, dest: { pen: empty.id } };
        }
      }
    }
    // 11. private sellers and rivals' sales: a mother hen for a big flock, laying hens for an empty coop
    const deals = M.offers.map(o => ({ o, t: 'offer' })).concat(M.listings.filter(L => L.f !== pid).map(o => ({ o, t: 'listing' })));
    for (const { o, t } of deals.sort((x, y) => x.o.id - y.o.id)) {
      if (o.kind === 'mother' && flocks.some(f => !f.mother && f.n >= 10) && spend(o.p + 30)) return { t, id: o.id };
      if (o.kind === 'rooster' && style === 'showman' && flocks.some(f => !f.rooster) && spend(o.p + 40)) return { t, id: o.id };
      if (o.kind === 'broody' && style !== 'grower' && flocks.some(f => !f.broody && f.n >= 6) && spend(o.p + 40)) return { t, id: o.id };
      if (o.kind === 'hens' && left > 2) {
        const p = F.pens.find(x => x.kind !== 'meat' && C.penRoom(F, x) > 0);
        if (p && spend(o.p * o.n + 20)) return { t, id: o.id, dest: p.id };
      }
    }
    return { t: 'end' };
  }
  return { act };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CMBot;
