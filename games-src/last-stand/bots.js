/* Last Stand: the bots. One human bot (for tests and for watching) and one alien bot that plays any race from its data
 * (motive goal, acts, trait, bot weights): a new race needs no new bot code.
 *
 * Fair play: a bot reads only what its seat may know. The human bot reads the public state (never a vault). An alien
 * bot reads the public state and its own vault (its race, its nodes, its hidden units, the races of the other aliens:
 * the alien network lets them know each other). No bot reads the war's dice: its choices come from hashes of what it
 * sees (ihash), never from st.rng. Alien bots never coordinate: each plans only for its own race and goal.
 *
 * decide(st, seat, vault) -> { a: the action, pend: what the vault must remember once the engine accepts it }
 * botAction(st, seat, vault) -> the action alone. */
(function (root) {
  'use strict';
  const E = root.LS || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const R = E.R(), HUMAN = 0;
  const { CITY, SP, T, pathFor, humansAt, aliensAt, hiddenNow, adjAll, within, ihash, simHash, knowledge, candidates, guideEntry, J } = E;

  // ---------- shared ----------
  const power = list => list.reduce((p, u) => p + (7 - (u.need || E.UT(u).hit)) / 6 * (u.hp || 1), 0);
  const visAliens = (st, c, x) => aliensAt(st, c, x);
  function seenHidden(st, c, x) { const cs = st.cities[c]; if (!cs.seen || cs.seen.r !== st.round) return []; return (cs.seen.at[x] || []).map(v => ({ o: cs.seen.s, k: v[0], hp: +v[1] })); }
  const groups = (st, s, c) => { const m = new Map(); for (const u of st.u) if (u.o === s && (c == null || u.c === c) && !u.sf) { const k = u.c + ':' + u.at; if (!m.has(k)) m.set(k, []); m.get(k).push(u); } return [...m.values()]; };
  const humanSalt = (st, kind) => 'h' + ihash(st.gid, st.round, kind, 'human-bot').toString(36);
  function decide(st, s, V) {
    const w = st.wait; if (!w || !w.who.includes(s)) return null;
    if (w.kind === 'answer') { if (w.open[s] != null) return null; return s === HUMAN ? null : answer(st, s, V); }
    if (w.kind === 'audit') { if (w.open[s] != null) return null; const open = { race: V.race, salt: V.salt, nodes: V.nodes.map(n => ({ at: n.at, salt: n.salt })), vals: V.vals, fsalt: V.fsalt }; if (st.taps) open.taps = (V.taps || []).map(t => ({ r: t.r, id: t.id, salt: t.salt })); return { a: { t: 'audit', open } }; }
    const made = s === HUMAN ? humanPlan(st, w.kind) : alienPlan(st, s, V, w.kind);
    if (!w.opening) { if (w.seal[s] != null) return null; return { a: { t: 'seal', h: simHash(made.plan, made.salt) } }; }
    if (w.open[s] != null) return null;
    return { a: { t: 'open', plan: made.plan, salt: made.salt }, pend: made.pend || null };
  }
  const botAction = (st, s, V) => { const d = decide(st, s, V); return d ? d.a : null; };

  // ======================= the human bot =======================
  function humanPlan(st, kind) {
    const salt = humanSalt(st, kind);
    return kind === 'place' ? { plan: humanPlace(st), salt } : { plan: humanOrders(st), salt };
  }
  // how badly a city needs help: alien strength against human strength, its race's progress, a cut-off city
  function cityNeed(st, c) {
    if (!E.R) return 0;
    const cs = st.cities[c]; if (cs.status !== 'fight') return -99;
    const al = st.u.filter(u => u.c === c && u.o !== HUMAN).length + (st.seats[cs.seat].hidden ? 4 : 0), hu = st.u.filter(u => u.c === c && u.o === HUMAN).length;
    const seat = st.seats[cs.seat];
    const flat = CITY(st, c).spaces.filter((p, x) => (p.kind === 'strong' || p.kind === 'hood') && (cs.sp[x].t === 'rubble' || cs.sp[x].t === 'shell')).length;
    return al - hu + seat.taken * 0.6 + flat * 0.8 + (5 - cs.grip) * 0.5;
  }
  function humanPlace(st) {
    const place = [], pools = E.humanPools(st);
    for (const pool of pools) {
      for (const k of ['g', 'h', 'f']) {
        let n = pool.u[k] || 0; if (!n) continue;
        const cities = pool.kind === 'city' ? [pool.c] : st.cities.map((x, c) => c).filter(c => E.rallyOk(st, c));
        if (!cities.length) continue;
        // the city closest to falling first, then the best spot there (near the aliens, on a stronghold or a safe house)
        cities.sort((a, b) => cityNeed(st, b) - cityNeed(st, a) || a - b);
        const c = cities[0], spots = E.placeSpots(st, HUMAN, c, pool.kind); if (!spots.length) continue;
        const score = x => { const p = CITY(st, c).spaces[x]; let v = 0; for (const y of adjAll(st, c, x)) v += aliensAt(st, c, y).length * 2; if (p.kind === 'strong') v += 2; if (p.kind === 'relay') v += 1.5; if (p.kind === 'gate') v += 1; if (k === 'f') v += p.kind === 'relay' ? 3 : 0; return v - ihash(st.gid, st.round, x) % 3 * 0.01; };
        spots.sort((a, b) => score(b) - score(a) || a - b);
        // spread big pools over two spots
        const a1 = Math.ceil(n / 2), split = n >= 3 && spots.length > 1 ? [[spots[0], a1], [spots[1], n - a1]] : [[spots[0], n]];
        for (const [x, m] of split) if (m) place.push([k, c, x, m, pool.i]);
      }
    }
    return { place };
  }
  // what humans can see of the aliens at x (visible units, and last seen hidden ones)
  function foesAt(st, c, x) { return visAliens(st, c, x).concat(seenHidden(st, c, x)); }
  function humanOrders(st) {
    const orders = [], used = new Set();
    const give = (us, to, act, extra) => { const ids = us.filter(u => !used.has(u.id)).map(u => u.id); if (!ids.length) return; ids.forEach(id => used.add(id)); orders.push(Object.assign({ ids, to, act }, extra || {})); };
    st.cities.forEach((cs, c) => {
      if (cs.status !== 'fight') return;
      const C = CITY(st, c), s = cs.seat, seat = st.seats[s], k = knowledge(st, c, s);
      const mine = st.u.filter(u => u.c === c && u.o === HUMAN);
      if (!mine.length) return;
      // targets
      const tg = [];
      for (let x = 0; x < C.spaces.length; x++) {
        const p = C.spaces[x], sp = cs.sp[x], foes = foesAt(st, c, x), fp = power(foes);
        if (sp.t === 'pen') tg.push({ x, v: 7 + sp.pris, fp });
        if (p.kind === 'big' && E.isAlien(sp.own) && sp.t !== 'shell') tg.push({ x, v: 5, fp });
        if ((p.kind === 'relay' || p.kind === 'gate') && E.isAlien(sp.own)) tg.push({ x, v: 5, fp });
        if (p.kind === 'strong' && E.isAlien(sp.own)) tg.push({ x, v: 3.5, fp });
        if (st.crash[c] && st.crash[c].r === st.round && st.crash[c].at === x) tg.push({ x, v: 4, fp });
        if (p.kind === 'hood' && sp.civ > 0 && !foes.length && sp.own !== HUMAN) tg.push({ x, v: 2, fp: 0 });
      }
      for (const n of seat.nk) if (!seat.nd[n.i]) tg.push({ x: n.at, v: 8, fp: power(foesAt(st, c, n.at)) });
      // stage 2: haulers to ambush, nests to burn, a build site to wreck, the shells that hold your gear
      for (const h of st.hauls || []) if (h.c === c) tg.push({ x: h.at, v: 6 + h.n * 0.5, fp: power(foesAt(st, c, h.at)) });
      for (let x = 0; x < C.spaces.length; x++) { const sp = cs.sp[x]; if (sp.t === 'nest') tg.push({ x, v: 6, fp: power(foesAt(st, c, x)) }); if (sp.t === 'spire' && sp.go != null && (st.seats[sp.go].salv || 0) > 0) tg.push({ x, v: 5 + st.seats[sp.go].salv * 0.4, fp: power(foesAt(st, c, x)) }); }
      for (const u of st.u) if (u.hj && u.c === c && typeof u.hj.src === 'number') { const src = st.u.find(q => q.id === u.hj.src); if (src) tg.push({ x: src.at, v: 6.5, fp: power(foesAt(st, c, src.at)) }); }
      // stage 3: captives on a countdown (the soonest first), and pods to burst
      for (const q of (st.caps || []).filter(z => z.c === c)) tg.push({ x: q.at, v: 7 + q.n * 0.6 + Math.max(0, R.POD.timer - (q.due - st.round)) * 0.9, fp: power(foesAt(st, c, q.at)) });
      for (let x = 0; x < C.spaces.length; x++) if (cs.sp[x].t === 'pod' && !(st.caps || []).some(z => z.c === c && z.at === x)) tg.push({ x, v: 4.5, fp: power(foesAt(st, c, x)) });
      // walls: knock down the ones closing in the tower and the gateways once they add up (it may enrage them: a
      // verified "Provoked by: walls broken" makes it wait longer), and other walls now and then, with a crew already
      // at one end
      {
        const ringN = E.ringWalls(st, s), need = E.wallNeed(st, c), wary = k.ver.provoked === 'wallsBroken' && !E.enraged(st, s);
        for (let i = 0; i < C.edges.length; i++) {
          const o = cs.wall[i]; if (!E.isAlien(o)) continue;
          const ring = C.ring.includes(i);
          // a wall in the way of something worth reaching (its works, a node you know, captives) comes down at once
          const far = x => { const sp = cs.sp[x]; return ((R.TERRAIN[sp.t] || {}).owned && sp.go === s) || seat.nk.some(n => n.at === x && !seat.nd[n.i]) || (st.caps || []).some(q => q.c === c && q.at === x); };
          if (ring ? ringN < (wary ? need - 2 : Math.max(2, Math.ceil(need * 0.4))) : !(far(C.edges[i].a) || far(C.edges[i].b)) && ihash(st.gid, st.round, c, i, 'br') % 3 !== 0) continue;
          for (const x of [C.edges[i].a, C.edges[i].b]) {
            if (E.aliensAt(st, c, x).length) continue;
            const free = mine.filter(u => u.at === x && !used.has(u.id) && u.k !== 'f'), h = free.find(u => u.k === 'h'), crew = h ? [h] : free.filter(u => u.k === 'g').slice(0, R.WALL.crew);
            if (crew.length && (h || crew.length >= R.WALL.crew)) { give(crew, x === C.edges[i].a ? C.edges[i].b : C.edges[i].a, 'breach'); break; }
          }
        }
      }
      // hunting unfound nodes: scouts and probes towards alien ground (growth, their big buildings)
      if (!seat.quiet && seat.nk.length < (seat.nh || []).length) for (let x = 0; x < C.spaces.length; x++) { const sp = cs.sp[x]; if ((sp.t === 'growth' || (E.isAlien(sp.own))) && !humansAt(st, c, x).length) tg.push({ x, v: 2.2, fp: power(foesAt(st, c, x)), probe: 1 }); }
      // attacking weak visible groups
      for (let x = 0; x < C.spaces.length; x++) { const foes = visAliens(st, c, x); if (foes.length && foes.length <= 2) tg.push({ x, v: 3, fp: power(foes) }); }
      tg.sort((a, b) => b.v - a.v || a.x - b.x);
      for (const t of tg) {
        const can = mine.filter(u => !used.has(u.id) && (u.at === t.x || pathFor(st, u, t.x)));
        if (!can.length) continue;
        // keep a garrison on threatened holdings
        const pool = can.filter(u => u.at === t.x || !threatened(st, c, u.at) || humansAt(st, c, u.at).filter(h => !used.has(h.id)).length > 2);
        const hp = power(pool.map(u => Object.assign({ need: E.hitOf(st, u, { s, defender: null }) }, u)));
        if (t.fp === 0 ? !pool.length : hp < t.fp * 1.3 + 0.3) continue;
        const take = []; let acc = 0; for (const u of pool.sort((a, b) => (a.k === 'f') - (b.k === 'f') || a.id - b.id)) { if (t.fp && acc > t.fp * 1.6 + 0.6) break; if (!t.fp && take.length >= (t.probe ? 1 : 2)) break; take.push(u); acc += (7 - E.UT(u).hit) / 6 * u.hp; }
        const byAt = new Map(); for (const u of take) { if (!byAt.has(u.at)) byAt.set(u.at, []); byAt.get(u.at).push(u); }
        for (const [at, us] of byAt) if (at !== t.x) give(us, t.x, 'move');
        for (const u of take) used.add(u.id);
      }
      // Tighter movement (the setup option): a target is rarely in reach in one round, so troops close in on it over
      // two. Idle troops that together could beat a target they can't reach yet step towards it, never leaving a
      // threatened space or the last one holding a space you own
      if (E.tightOn(st)) for (const t of tg) {
        if (t.probe || orders.some(o => o.act === 'move' && o.to === t.x)) continue;
        const near = mine.filter(u => !used.has(u.id) && u.k !== 'f' && u.at !== t.x && !pathFor(st, u, t.x) && E.dist(st, c, u.at, t.x) <= 3 && !threatened(st, c, u.at));
        const hp = power(near.map(u => Object.assign({ need: E.hitOf(st, u, { s, defender: null }) }, u)));
        if (!near.length || hp < t.fp * 1.3 + 0.3) continue;
        for (const u of near) {
          if (cs.sp[u.at].own === HUMAN && humansAt(st, c, u.at).filter(h => !used.has(h.id)).length <= 1) continue;
          const d0 = E.dist(st, c, u.at, t.x), opts = E.reach(st, u).filter(y => !foesAt(st, c, y).length && E.dist(st, c, y, t.x) < d0);
          if (!opts.length) continue;
          opts.sort((a, b) => E.dist(st, c, a, t.x) - E.dist(st, c, b, t.x) || (E.hideSpace(st, c, b) ? 1 : 0) - (E.hideSpace(st, c, a) ? 1 : 0) || a - b);
          give([u], opts[0], 'move');
        }
      }
      // going dark: when its gear has been turned (or flickers), cut every signal; light up again once it is quiet
      const hj = st.u.some(u => u.hj && u.c === c), flk = (st.flk || []).filter(f => f.c === c && f.r >= st.round - 2).length;
      let dark = cs.dark ? (!hj && !flk && (st.round - (cs.dkR || 0)) >= 2) : (hj || flk >= 2 || (flk >= 1 && !E.towerHeld(st, c)));
      // scouts look for nodes where the aliens are; the rest hold, dig in, barricade
      for (const u of mine) {
        if (used.has(u.id)) continue;
        if (u.k === 'f') { const opts = E.reach(st, u).filter(x => !foesAt(st, c, x).length); if (opts.length) { opts.sort((a, b) => alienNear(st, c, b) - alienNear(st, c, a) || a - b); if (alienNear(st, c, opts[0]) > alienNear(st, c, u.at)) { give([u], opts[0], 'move'); continue; } } }
        if (dark && !used.has(u.id)) { give([u], u.at, 'dark'); dark = false; continue; }
        if (threatened(st, c, u.at)) {
          const sp = cs.sp[u.at], p = C.spaces[u.at];
          if (u.k === 'g' && sp.bar === 0 && T(st, c, u.at).hold && ['strong', 'hood', 'relay', 'gate'].includes(p.kind) && !orders.some(o => o.act === 'barricade' && st.u.find(q => q.id === o.ids[0]).c === c && st.u.find(q => q.id === o.ids[0]).at === u.at)) { give([u], u.at, 'barricade'); continue; }
          give([u], u.at, 'dig'); continue;
        }
      }
    });
    // reinforce by road or rail: idle troops from the calmest city towards the one in most trouble
    const live = st.cities.map((x, c) => c).filter(c => st.cities[c].status === 'fight');
    if (live.length >= 2) {
      const need = live.map(c => [c, cityNeed(st, c)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      const [hot, hn] = need[0], [cool, cn] = need[need.length - 1];
      const L = st.lines.find(l => (l.a === cool && l.b === hot) || (l.b === cool && l.a === hot));
      if (L && hn - cn >= 4 && E.lineOpen(st, L, cool) && st.curfew[cool] !== st.round) {
        const gate = CITY(st, cool).gw[L.t];
        const idle = st.u.filter(u => u.o === HUMAN && u.c === cool && u.k !== 'f' && !used.has(u.id));
        const atGate = idle.filter(u => u.at === gate).slice(0, 4);
        if (atGate.length) give(atGate, hot, 'hwy');
        let n = 0; for (const u of idle) { if (u.at === gate || n >= 3) continue; if (pathFor(st, u, gate)) { give([u], gate, 'move'); n++; } }
      }
    }
    // a summit when cities know different things and a road is open
    if (st.summitR <= st.round - 3) {
      const live = st.cities.map((x, c) => c).filter(c => st.cities[c].status === 'fight' && !E.isolated(st, c));
      const sig = c => E.canon(st.guide[c]);
      if (live.length >= 2 && new Set(live.map(sig)).size > 1 && live.some(c => !E.towerHeld(st, c))) {
        const u = st.u.find(q => q.o === HUMAN && q.k === 'g' && live.includes(q.c) && !used.has(q.id));
        if (u) give([u], u.at, 'summit');
      }
    }
    // Share intel: when at least 5 fields are verified or pinned down to one value by clues (single sightings are
    // ignored), share the pinned ones; now and then gamble on a field down to two values
    const share = [];
    st.cities.forEach((cs, c) => {
      if (cs.status !== 'fight') return;
      const s = cs.seat, e = (st.guide[c] || {})[s]; if (!e || !e.seen) return;
      if (cs.dark && E.knowledge(st, c, s).weak !== 'dark') return;
      const pk = sharePicks(st, c, s); if (!pk) return;
      share.push({ c, s, picks: pk });
      for (let i = orders.length - 1; i >= 0; i--) if (orders[i].ids.some(id => { const u = st.u.find(q => q.id === id); return u && u.c === c; })) orders.splice(i, 1);
    });
    const plan = { orders };
    if (share.length) plan.share = share;
    return plan;
  }
  // the values the human bot would share about seat s in city c (null: not ready)
  function sharePicks(st, c, s) {
    const k = E.knowledge(st, c, s), e = st.guide[c][s]; if (k.full) return null;
    const open = st.seats[s].fields.filter(f => f !== 'marks' && k.ver[f] == null);
    const left = f => R.FIELDS[f].values.filter(v => !((e.fo || {})[f] || []).includes(v));
    const picks = {}; for (const f of open) { const l = left(f); if (l.length === 1) picks[f] = l[0]; }
    let n = Object.keys(picks).length;
    // a gamble: one field down to two values, when that makes the 5 (or the last few)
    const two = open.filter(f => picks[f] == null && left(f).length === 2);
    const gamble = two.length && ihash(st.gid, st.round, c, 'gamble') % 5 === 0;
    if (gamble && (k.count + n + 1 >= R.KNOW.share)) { const f = two[0], l = left(f); picks[f] = l[ihash(st.gid, c, f) % 2]; n++; }
    if (!n || k.count + n < R.KNOW.share) return null;
    return picks;
  }
  const threatened = (st, c, x) => adjAll(st, c, x).concat([x]).some(y => aliensAt(st, c, y).length) || (st.seats[st.cities[c].seat].hidden && CITY(st, c).spaces[x].kind === 'strong');
  const alienNear = (st, c, x) => within(st, c, x, 1).reduce((n, y) => n + aliensAt(st, c, y).length + (E.isAlien(SP(st, c, y).own) ? 1 : 0) + (SP(st, c, y).t === 'growth' ? 1 : 0), 0);

  // ======================= the alien bot =======================
  const supplyLeft = (st, s, D) => D.supply ? Math.max(0, D.supply.start[st.opts.diff] - st.seats[s].surges - st.seats[s].routs * (D.supply.rout || 0)) : 0;
  function surgeNow(st, s, D) { if (!D.supply || !(D.acts || []).includes('surge')) return 0; let n = 0; for (const [r, k] of D.supply.surge) if (st.round <= r) { n = k; break; } return Math.min(3, n, supplyLeft(st, s, D)); }
  function alienPlan(st, s, V, kind) {
    const D = R.races[V.race];
    return kind === 'place' ? alienPlace(st, s, V, D) : alienOrders(st, s, V, D);
  }
  // what this race wants to hit, as space kinds, from its goal
  const goalKinds = D => R.GOAL_TARGETS[D.motive.goal.type] || D.motive.targets || [];
  // the sleepers a seat still has (planted, not sprung, still reached)
  // (at the place step this round's reach isn't logged yet: the unit just has to be there, under the signal)
  const liveSleepers = (st, s, V) => { const c = st.seats[s].c, now = ((st.hl[st.round] || {}).p || {})[c]; return (V.taps || []).filter(t => t.id != null && t.r < st.round && E.sleeperLive(st, c, t.id, t.r, st.round) && !(st.seats[s].sprung || []).some(q => q.i === t.r - 1) && (now ? now.includes(t.id) : E.signalOn(st, c)) && st.u.some(u => u.id === t.id && u.o === HUMAN && u.c === c)); };
  // the alien bot's choice for the place step, handed to buildPlace (the same builder the screen uses)
  function alienPlace(st, s, V, D) {
    const seat = st.seats[s], c = seat.c, C = CITY(st, c), cs = st.cities[c], card = st.cards.land[s];
    const ch = {};
    // a met goal is claimed at once (the city falls)
    if (st.round > 1 && E.goalMet(st, s, D.motive.goal.type)) return buildPlace(st, s, V, { claim: D.motive.goal.type });
    const surge = surgeNow(st, s, D); if (surge) ch.surge = surge;
    if (card && card.disguise) ch.disguise = true;
    // the first round: plant the link nodes, away from the humans
    if (st.round === 1) {
      const sites = C.spaces.map(p => p.i).filter(x => cs.sp[x].own !== HUMAN && !humansAt(st, c, x).length);
      const far = x => Math.min(...st.u.filter(u => u.o === HUMAN && u.c === c).map(u => E.dist(st, c, x, u.at)).concat([9]));
      sites.sort((a, b) => far(b) - far(a) || (ihash(V.key, a) % 7) - (ihash(V.key, b) % 7) || a - b);
      const n = 1 + ihash(V.key, 'n') % R.NET.max; ch.nodeAt = [];
      for (let i = 0; i < n; i++) ch.nodeAt.push(sites[i % sites.length]);
    }
    if ((D.acts || []).includes('pen')) { const x = C.spaces.map(p => p.i).find(x => C.spaces[x].kind === 'big' && cs.sp[x].own === s && cs.sp[x].t === 'ok'); if (x != null) ch.pen = x; }
    if ((D.acts || []).includes('turn')) { const t = cs.sp.map((sp, x) => x).filter(x => cs.sp[x].po === s && cs.sp[x].pris >= 2); if (t.length) ch.turn = t; }
    const tk = goalKinds(D);
    const humanNear = (x, r) => within(st, c, x, r).reduce((n, y) => n + humansAt(st, c, y).length, 0);
    // pods (a race that holds captives in them): up to R.POD.max, spread apart, near the neighborhoods, away from the humans
    if ((D.acts || []).includes('pod')) {
      const pods = E.podsOf(st, s), opts = C.spaces.map(p => p.i).filter(x => !E.podError(st, s, x));
      const v = x => Math.min(4, ...pods.map(y => E.dist(st, c, x, y)).concat([4])) * 0.7 - humanNear(x, 1) * 0.6 + within(st, c, x, 1).filter(y => C.spaces[y].kind === 'hood' && SP(st, c, y).civ > 0).length * 0.5 + (C.spaces[x].kind === 'big' ? 0.6 : 0) + (ihash(V.key, st.round, 'pod', x) % 5) * 0.01;
      opts.sort((a, b) => v(b) - v(a) || a - b);
      if (opts.length && (pods.length < 2 || ihash(V.key, st.round, 'pd') % 2 === 0)) ch.pod = opts[0];
    }
    // walls, a skill every race has: a race that walls the city in closes the roads into the tower and the gateways,
    // a couple a round; the others build one now and then to shield their works or slow a push
    {
      const WL = D.walls || R.WALL.race, built = (seat.wb || []).reduce((n, w) => n + w.n, 0), room = Math.min(WL.round, WL.war - built, R.WALL.perRound);
      const cand = C.edges.map((e, i) => i).filter(i => !E.wallError(st, s, i)), W2 = (D.bot || {}).wall || 1;
      if (room > 0 && cand.length) {
        if (D.motive.goal.type === 'enclose') {
          // the roads into the tower first, then the gateways
          const ring = cand.filter(i => C.ring.includes(i)).sort((a, b) => [C.edges[b].a, C.edges[b].b].includes(C.relay) - [C.edges[a].a, C.edges[a].b].includes(C.relay) || a - b);
          if (ring.length) ch.walls = ring.slice(0, room);
        } else if (ihash(V.key, st.round, 'wall') % Math.max(2, Math.round(6 / W2)) === 0) {
          // shield what it has made or must keep (nodes, pens, pods, nests, its build site) from humans close by
          const key = new Set(V.nodes.filter((n, i) => !(seat.nd || [])[i]).map(n => n.at)); C.spaces.forEach((p, x) => { const sp = SP(st, c, x); if ((R.TERRAIN[sp.t].owned && sp.go === s) || seat.site === x) key.add(x); });
          const v = i => { const e = C.edges[i], a = e.a, b = e.b; return (key.has(a) || key.has(b) ? 2 : 0) + (humansAt(st, c, a).length || humansAt(st, c, b).length ? 1.5 : 0) + (humanNear(a, 1) + humanNear(b, 1) ? 0.5 : 0) + (ihash(V.key, st.round, 'wl', i) % 5) * 0.01; };
          const best = cand.slice().sort((a, b) => v(b) - v(a) || a - b)[0]; if (best != null && v(best) >= 3.5) ch.walls = [best];   // only with humans right at the other end
        }
      }
    }
    if ((D.acts || []).includes('spread')) {
      const opts = C.spaces.map(p => p.i).filter(x => !E.spreadError(st, s, x));
      if (opts.length) { opts.sort((a, b) => (tk.includes(C.spaces[b].kind) ? 1 : 0) - (tk.includes(C.spaces[a].kind) ? 1 : 0) || a - b); ch.spread = opts[0]; }
    }
    // the Architects: a build site, once, on ground they hold, away from the humans
    if ((D.acts || []).includes('strip') && seat.site == null) {
      const opts = C.spaces.map(p => p.i).filter(x => !E.siteError(st, s, x));
      opts.sort((a, b) => humanNear(a, 1) - humanNear(b, 1) || (C.spaces[b].kind === 'big') - (C.spaces[a].kind === 'big') || (ihash(V.key, 'site', a) % 7) - (ihash(V.key, 'site', b) % 7) || a - b);
      if (opts.length) ch.site = opts[0];
    }
    // the Swarm: a nest a round, next to its nests, on the kinds it wants, where the humans are few
    if ((D.acts || []).includes('nest')) {
      const opts = C.spaces.map(p => p.i).filter(x => !E.nestError(st, s, x));
      const v = x => (tk.includes(C.spaces[x].kind) ? 2 : 0) + E.adjAll(st, c, x).filter(y => SP(st, c, y).t === 'nest' && SP(st, c, y).go === s).length - humanNear(x, 1) * 0.7 + (ihash(V.key, st.round, 'n', x) % 5) * 0.01;
      opts.sort((a, b) => v(b) - v(a) || a - b); if (opts.length) ch.nest = opts[0];
    }
    // the machine mind: a wired block a round, towards your gear and its targets; a sleeper on gear it can reach
    if ((D.acts || []).includes('wire')) {
      const gear = st.u.filter(u => u.o === HUMAN && u.c === c && R.HIJACK.kinds.includes(u.k));
      const opts = C.spaces.map(p => p.i).filter(x => !E.wireError(st, s, x));
      const v = x => gear.filter(u => E.dist(st, c, u.at, x) <= 1).length * 2 + (['relay', 'gate'].includes(C.spaces[x].kind) ? 1.5 : 0) + E.adjAll(st, c, x).filter(y => ['relay', 'gate'].includes(C.spaces[y].kind)).length * 0.5 + (ihash(V.key, st.round, 'w', x) % 5) * 0.01;
      opts.sort((a, b) => v(b) - v(a) || a - b); if (opts.length) ch.wire = opts[0];
    }
    if ((D.acts || []).includes('hijack') && st.taps && E.signalOn(st, c)) {
      const live = liveSleepers(st, s, V), taken = new Set(live.map(t => t.id));
      const gear = st.u.filter(u => u.o === HUMAN && u.c === c && R.HIJACK.kinds.includes(u.k) && !taken.has(u.id) && E.hijackSource(st, s, c, u.at) != null);
      gear.sort((a, b) => (b.k === 'h') - (a.k === 'h') || a.id - b.id);
      if (live.length < R.HIJACK.sleepers && gear.length && ihash(V.key, st.round, 'tap') % 4 !== 0) ch.tap = gear[0].id;
    }
    // it heard your radio last round: a whisper (a false single sighting) on a field you are working on
    if ((D.acts || []).includes('listen') && st.heard[s] === st.round - 1) {
      const k = E.knowledge(st, c, s), heard = (V.heard || []).slice(-1)[0] || {}, hot = Object.keys(Object.assign({}, ...((heard.shares || []).concat([{}])))).filter(f => k.ver[f] == null);
      const open = seat.fields.filter(f => f !== 'marks' && f !== 'motive' && k.ver[f] == null), pool = hot.length ? hot : open;
      if (pool.length) { const f = pool[ihash(V.key, st.round, 'wh') % pool.length]; ch.whisper = { f, v: V.vals[f] }; }
    }
    const want = Object.assign({}, card ? card.u : { g: 0, h: 0, f: 0 }); want.g += ch.surge || 0;
    const spots = E.placeSpots(st, s, c);
    const near = x => { let v = 0; for (const y of within(st, c, x, 2)) { if (tk.includes(C.spaces[y].kind) && SP(st, c, y).own !== s) v += 2; v += humansAt(st, c, y).length * 0.3; } return v + (ihash(V.key, st.round, x) % 5) * 0.01; };
    spots.sort((a, b) => near(b) - near(a) || a - b);
    const place = []; let i = 0; const top = Math.max(1, Math.min(D.hidden ? 2 : 3, spots.length));
    if (spots.length) for (const k of ['h', 'f', 'g']) { let n = want[k] || 0; while (n > 0) { const x = spots[i % top]; i++; const m = k === 'g' ? Math.min(n, 2) : 1; place.push([k, x, m]); n -= m; } }
    const m = new Map(); for (const [k, x, n] of place) m.set(k + ':' + x, [k, x, (m.has(k + ':' + x) ? m.get(k + ':' + x)[2] : 0) + n]);
    ch.place = [...m.values()];
    return buildPlace(st, s, V, ch);
  }
  /* buildPlace(st, s, V, choice): the plan an alien seat seals for the place step, from what it chose:
   * { place: [[k, at, n]], nodeAt: [spaces] (round 1), surge, disguise, pen, turn, spread, claim }.
   * Returns { plan, salt, pend }. Used by the bot and by the screen when a person plays an alien race. */
  // the alien bot's own choices for a step (what an alien player's advisors explain, one piece at a time): the bot runs as
  // usual, and the builder hands back the choices instead of building (so following them all builds the bot's own plan)
  let grabCh = false;
  function alienChoices(st, s, V, kind) { grabCh = true; try { const r = alienPlan(st, s, V, kind); return r && r.ch ? r.ch : null; } finally { grabCh = false; } }
  function buildPlace(st, s, V, ch) {
    if (grabCh) return { ch: JSON.parse(JSON.stringify(ch)) };
    const seat = st.seats[s], c = seat.c, C = CITY(st, c), D = R.races[V.race], salt = E.vsalt(V, 'seal', st.round, 'place');
    if (ch.claim) return { plan: { claim: ch.claim }, salt, pend: null };
    // the progress meter (towards its own motive) and the bonus (did its reward fire last round?): always honest
    const plan = { prog: E.progressOf(st, s, V.vals.motive), bonus: st.round > 1 && !!(st.trig[s] || {})[V.vals.reward] }, pend = { tag: st.round + ':place' };
    // rage: as often as its "Provoked by" trigger fired last round (always honest; left out when it is 0)
    const rage = st.round > 1 && V.vals.provoked ? ((st.ptrig || {})[s] || {})[V.vals.provoked] || 0 : 0; if (rage) plan.rage = rage;
    if (ch.disguise && ch.fake !== false) { const k = E.knowledge(st, c, s), fs = seat.fields.filter(f => f !== 'marks' && k.ver[f] == null); if (fs.length) { const f = fs[ihash(V.key, st.round, 'fake') % fs.length], others = R.FIELDS[f].values.filter(v => v !== V.vals[f]); plan.fake = { f, v: ihash(V.key, st.round, 'truth') % 2 ? V.vals[f] : others[ihash(V.key, st.round, 'v') % others.length] }; } }   // half the time it strikes out the truth: a single sighting is a coin toss
    for (const k of ['surge', 'disguise', 'pen', 'turn', 'spread', 'site', 'nest', 'wire', 'whisper', 'pod', 'walls']) if (ch[k] != null && ch[k] !== false && !(Array.isArray(ch[k]) && !ch[k].length)) plan[k] = ch[k];
    // the gear tap: every seat seals one each round (a sleeper on a unit, or nothing), so the seal gives nothing away
    if (st.taps) { const id = ch.tap != null ? ch.tap : null, ts = E.vsalt(V, 'tap', st.round); plan.tap = simHash({ tap: id }, ts); pend.tap = { r: st.round, id, salt: ts }; }
    if (st.round === 1) {
      const nodes = (ch.nodeAt || []).map((at, i) => ({ at, salt: E.vsalt(V, 'node', i) }));
      plan.nodes = nodes.map(q => simHash({ node: q.at, c }, q.salt)); pend.nodes = nodes; plan.hidden = !!D.hidden;
    }
    const hidden = st.round === 1 ? !!D.hidden : seat.hidden;
    if (hidden) {
      const units = V.units.map(q => Object.assign({}, q)); let vid = V.nvid;
      for (const [k, at, n] of ch.place || []) for (let j = 0; j < n; j++) units.push({ vid: vid++, k, hp: R.UNIT.alien[k].hp, at });
      const uh = {}, rev = [], see = E.revealSet(st, c);
      for (let x = 0; x < C.spaces.length; x++) { const list = units.filter(q => q.at === x).map(q => q.k + q.hp).sort(); const sl = E.vsalt(V, 'sp', st.round, 'place', x); uh[x] = simHash({ c, at: x, u: list }, sl); if (see.includes(x)) rev.push({ at: x, u: list, salt: sl }); }
      plan.uh = uh; plan.rev = rev; Object.assign(pend, { units, nvid: vid });
      return { plan, salt, pend };
    }
    plan.place = (ch.place || []).map(q => q.slice());
    return { plan, salt, pend: pend.nodes || pend.tap ? pend : null };
  }
  function alienOrders(st, s, V, D) {
    const seat = st.seats[s], c = seat.c, C = CITY(st, c), cs = st.cities[c], acts = D.acts || [], tk = goalKinds(D);
    const W = D.bot || {};
    const hidden = seat.hidden;
    // my units: on the board, or in my vault
    const mine = hidden ? V.units.map(q => ({ id: 'v' + q.vid, vid: q.vid, o: s, c, at: q.at, k: q.k, hp: q.hp })) : st.u.filter(u => u.o === s && u.c === c);
    const nodeSpaces = new Set(V.nodes.filter((n, i) => !(seat.nd || [])[i]).map(n => n.at));
    const used = new Set(), orders = [], strikes = [], moved = new Map(), actOf = new Map();
    const hpow = x => power(humansAt(st, c, x).map(u => Object.assign({ need: E.hitOf(st, u, { s, defender: 'h' }) }, u)));
    const hidPow = x => power(humansAt(st, c, x).filter(u => hiddenNow(st, u)));
    const visPow = x => power(humansAt(st, c, x).filter(u => !hiddenNow(st, u)));
    // targets by the race's goal
    const tg = [], enr = E.enraged(st, s), calmWaller = D.motive.goal.type === 'enclose' && !enr;
    for (let x = 0; x < C.spaces.length; x++) {
      const p = C.spaces[x], sp = cs.sp[x];
      if (!T(st, c, x).enter) continue;
      const hv = visPow(x), hh = hidPow(x);
      let v = 0, act = 'move';
      if ((D.motive.goal.type === 'taken' || D.motive.goal.type === 'shipped') && p.kind === 'hood' && sp.civ > 0 && acts.includes('snatch')) { v = 3 + sp.civ * (W.snatch || 1) * 0.6; act = hh && !hv && acts.includes('search') ? 'search' : 'snatch'; }
      if (D.motive.goal.type === 'flatten' && ['strong', 'hood'].includes(p.kind) && (sp.t === 'ok' || sp.t === 'caved') && acts.includes('flatten')) { v = 4 + (W.flatten || 1); act = hh && !hv && acts.includes('search') ? 'search' : 'flatten'; }
      if (D.motive.goal.type === 'hold' && ['strong', 'relay'].includes(p.kind) && T(st, c, x).hold && sp.own !== s) { v = 4 + (W.claim || 1) + (p.kind === 'relay' ? 2 : 0); act = 'claim'; }
      if (D.motive.goal.type === 'taken' && p.kind === 'big' && sp.own !== HUMAN && sp.own !== s && sp.t === 'ok') { v = Math.max(v, 3); }
      if ((p.kind === 'relay' || p.kind === 'gate') && sp.own === HUMAN && !calmWaller) { v = Math.max(v, 2.5 + (W.lines || 1) * (p.kind === 'relay' ? 1.2 : 0.8)); if (act === 'claim' && !hidden) act = 'move'; }
      // a race that walls the city in stands next to the tower and the gateways, where an open road in is left to wall
      if (D.motive.goal.type === 'enclose' && !C.keys.includes(x) && C.ring.some(i => (C.edges[i].a === x || C.edges[i].b === x) && cs.wall[i] == null && !cs.cut[i])) { v = Math.max(v, hv && !enr ? 1 : 4.6); act = 'move'; }
      // the stage-2 goals
      const goal = D.motive.goal.type;
      if (goal === 'spire' && acts.includes('strip') && seat.site != null && R.SALVAGE.kinds.includes(p.kind) && R.SALVAGE.from.includes(sp.t) && x !== seat.site) { v = Math.max(v, 3.5 + (W.strip || 1) * (R.SALVAGE.give[p.kind] || 1) * 0.6 - E.dist(st, c, x, seat.site) * 0.3); act = hh && !hv && acts.includes('search') ? 'search' : 'strip'; }
      if (goal === 'spire' && x === seat.site && sp.own !== s) { v = Math.max(v, 6); act = 'move'; }
      if (goal === 'nests' && R.NEST.on.includes(sp.t) && sp.own !== s && E.adjAll(st, c, x).some(y => SP(st, c, y).t === 'nest' && SP(st, c, y).go === s)) { v = Math.max(v, 3.4 + (W.nest || 1) * 0.4 + (tk.includes(p.kind) ? 0.6 : 0)); }
      if (goal === 'nests' && sp.t === 'nest' && sp.go === s && sp.own !== s) { v = Math.max(v, 5.5); }
      if (goal === 'control' && (p.kind === 'relay' || p.kind === 'gate') && T(st, c, x).hold && sp.own !== s) { v = Math.max(v, 4 + (p.kind === 'relay' ? 2.5 : 0)); act = 'move'; }
      // what it is rewarded by: it goes looking for that
      const rw = V.vals.reward, hu = humansAt(st, c, x); let eager = false;
      if (rw === 'towerDown' && p.kind === 'relay' && sp.own === HUMAN) { v = Math.max(v, 8.6); eager = true; if (act === 'claim' && !hidden) act = 'move'; }
      if (rw === 'gateTaken' && p.kind === 'gate' && sp.own === HUMAN) { v = Math.max(v, 8.6); eager = true; if (act === 'claim' && !hidden) act = 'move'; }
      if (rw === 'beatTrucks' && hu.some(u => u.k === 'h' && !hiddenNow(st, u))) v = Math.max(v, 6);
      if (rw === 'scoutKill' && hu.some(u => u.k === 'f')) v = Math.max(v, 6);
      if (rw === 'holdLeft' && sp.own === HUMAN && !hu.length && T(st, c, x).hold) v = Math.max(v, 6);
      if (hv && hv < 1.2 && v < 2 && !calmWaller) v = 2;
      if (v) tg.push({ x, v, act, hp: hv + (act === 'search' ? hh : 0), eager });
    }
    // the Architects: escort a hauler when humans are near it
    if (seat.site != null) for (const h of st.hauls.filter(q => q.s === s)) { const nb = E.adjAll(st, c, h.at).some(y => humansAt(st, c, y).length) || humansAt(st, c, h.at).length; if (nb) tg.push({ x: h.at, v: 4 + (W.escort || 1), act: 'move', hp: visPow(h.at) }); }
    // pods with captives in them: guard them (more when humans come near), and send help when they are threatened
    for (const k of (st.caps || []).filter(q => q.s === s)) {
      const near = E.adjAll(st, c, k.at).some(y => humansAt(st, c, y).length) || humansAt(st, c, k.at).length;
      const g = mine.filter(u => !used.has(u.id) && u.at === k.at).slice(0, (W.guard || 1) + (near ? 1 : 0) + (k.n >= 3 ? 1 : 0)); g.forEach(u => used.add(u.id));
      if (near) tg.push({ x: k.at, v: 5.5 + k.n * 0.3, act: 'move', hp: visPow(k.at) });
    }
    // enraged: it goes after the crews that set it off (the units that broke its walls)
    if (enr) for (const b of (st.brk || []).filter(q => q.s === s && q.c === c && q.r >= st.round - 2)) for (const id of b.ids) { const u = st.u.find(q => q.id === id && q.o === HUMAN && q.c === c); if (u) tg.push({ x: u.at, v: 7.5, act: !hidden && hiddenNow(st, u) && acts.includes('search') ? 'search' : 'move', hp: power(humansAt(st, c, u.at).map(h => Object.assign({ need: E.hitOf(st, h, { s, defender: 'h' }) }, h))) }); }
    // nests and the build site: keep a guard there when humans come near
    for (let x = 0; x < C.spaces.length; x++) { const sp = cs.sp[x]; if (((sp.t === 'nest' && sp.go === s) || (seat.site === x)) && E.adjAll(st, c, x).some(y => humansAt(st, c, y).length)) { const g = mine.filter(u => !used.has(u.id) && u.at === x).slice(0, (W.guard || 1)); g.forEach(u => used.add(u.id)); } }
    tg.sort((a, b) => b.v - a.v || a.x - b.x);
    // guard my link nodes when humans come near
    for (const x of nodeSpaces) {
      const close = st.u.some(u => u.o === HUMAN && u.c === c && E.dist(st, c, u.at, x) <= 2);
      if (!close) continue;
      const g = mine.filter(u => !used.has(u.id) && u.at === x).slice(0, 2); g.forEach(u => used.add(u.id));
      if (!g.length) { const nb = mine.find(u => !used.has(u.id) && pathFor(st, u, x)); if (nb) { used.add(nb.id); moved.set(nb.id, x); } }
    }
    const myPow = us => power(us.map(u => Object.assign({ need: E.UT(u).hit }, u)));
    tg.sort((a, b) => b.v - a.v || a.x - b.x);
    // how much stronger it must be to attack: an enraged race throws itself in; a calm one that walls the city in
    // rarely fights at all
    const careful = enr ? 0.95 : calmWaller ? 2.6 : V.vals.reward === 'cleanRound' ? 1.7 : 1.25;
    for (const t of tg) {
      const can = mine.filter(u => !used.has(u.id) && (u.at === t.x || pathFor(st, u, t.x)));
      if (!can.length) continue;
      const need = t.hp * (t.eager ? Math.min(careful, 1) : careful) + 0.2;   // bolder for what it is rewarded by
      if (myPow(can) < need) continue;
      const take = []; let acc = 0;
      for (const u of can.slice().sort((a, b) => ((a.at === t.x ? -1 : 0) - (b.at === t.x ? -1 : 0)) || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0))) { take.push(u); acc += (7 - E.UT(u).hit) / 6 * u.hp; if (acc >= need + 0.8 && take.length >= 2) break; }
      // Annihilators prefer not to drive heavy units into rubble mazes
      for (const u of take) { used.add(u.id); if (u.at !== t.x || t.act !== 'move') moved.set(u.id, t.x); actOf.set(u.id, t.act); }
    }
    // the rest edge towards the targets
    for (const u of mine) {
      if (used.has(u.id)) continue;
      const opts = E.reach(st, u).filter(x => !humansAt(st, c, x).length);
      if (!opts.length) continue;
      const score = x => { let v = 0; for (const y of within(st, c, x, 1)) if (tk.includes(C.spaces[y].kind) && SP(st, c, y).own !== s) v += 1; if (W.rubbleShy && SP(st, c, x).t === 'rubble' && u.k === 'h') v -= W.rubbleShy; return v + (ihash(V.key, st.round, u.id, x) % 7) * 0.01; };
      const best = opts.sort((a, b) => score(b) - score(a) || a - b)[0];
      if (score(best) > score(u.at) + 0.5) { moved.set(u.id, best); actOf.set(u.id, 'move'); }
    }
    // a combined attack, if my link holds and a partner's does too (no coordination: I just call it)
    let combo = null;
    if (!seat.quiet) for (let b = 1; b < st.seats.length; b++) {
      if (b === s || st.seats[b].quiet || st.cities[st.seats[b].c].status !== 'fight') continue;
      const pr = (V.allies || {})[b]; if (!pr) continue;
      const def = R.comboFor(V.race, pr); if (!def) continue;
      // teamwork: a race that works badly with others rarely starts one
      if (E.comboAdj(V.vals.team) < 0 && V.vals.reward !== 'comboLands' && ihash(V.key, st.round, 'lone') % 3 !== 0) continue;
      const key = [s, b].sort().join('-'); if ((st.combo[key] || -9) > st.round - 3) continue;
      const cityOf = def.city === V.race ? s : b, cc = st.seats[cityOf].c, CC = CITY(st, cc);
      const opts = CC.spaces.map(p => p.i).filter(x => !def.kinds || def.kinds.includes(CC.spaces[x].kind));
      const empty = x => !humansAt(st, cc, x).length, csx = st.seats[st.cities[cc].seat];
      const val = x => (def.bomb ? humansAt(st, cc, x).length * 2 : 0) + (def.snatch ? Math.min(def.snatch, SP(st, cc, x).civ) * 2 : 0) + (def.rubble && ['strong', 'hood'].includes(CC.spaces[x].kind) && SP(st, cc, x).t === 'ok' ? 1 : 0)
        + (def.strip && (def.past || empty(x)) && R.SALVAGE.from.includes(SP(st, cc, x).t) && csx.site != null ? 3 : 0) + (def.nest && (def.past || empty(x)) && R.NEST.on.includes(SP(st, cc, x).t) ? 3 : 0) + (def.wire && SP(st, cc, x).t === 'ok' ? 1.5 : 0)
        + (def.breed ? 1.5 : 0) + (def.jam && E.towerHeld(st, cc) ? 2 : 0) + (def.cut ? 1 : 0);
      opts.sort((a, b2) => val(b2) - val(a) || a - b2);
      if (opts.length && val(opts[0]) >= 3 && (V.vals.reward === 'comboLands' || ihash(V.key, st.round, 'combo') % 3 !== 0)) { const k = { id: def.id, b, cityOf, at: opts[0] }; if (!E.comboError(st, s, k)) { combo = k; break; } }
    }
    // what I chose: every unit that goes somewhere (or digs in), and craters
    const moves = [];
    for (const u of mine) { if (!moved.has(u.id)) continue; const to = moved.get(u.id), act = actOf.get(u.id) || 'move'; if (to === u.at && act === 'move') continue; moves.push({ id: hidden ? u.vid : u.id, to, act }); }
    if (!hidden && acts.includes('crater') && ihash(V.key, st.round, 'cr') % 2 === 0) {
      const ok = (q, y) => C.edges.some((e, i) => e.t !== 'tunnel' && !cs.cut[i] && ((e.a === q.at && e.b === y) || (e.b === q.at && e.a === y)));
      const u = mine.find(q => !moved.has(q.id) && adjAll(st, c, q.at).some(y => humansAt(st, c, y).length >= 2 && ok(q, y)));
      if (u) moves.push({ id: u.id, to: adjAll(st, c, u.at).find(y => humansAt(st, c, y).length >= 2 && ok(u, y)), act: 'crater' });
    }
    // the machine mind springs its sleepers: when that would take the city, when one sits on the tower or a gateway,
    // and more readily as the war goes on
    let spring = null;
    if (acts.includes('hijack') && st.taps && E.signalOn(st, c)) {
      const ready = liveSleepers(st, s, V).filter(t => { const u = st.u.find(q => q.id === t.id); return u && E.hijackSource(st, s, c, u.at) != null; });
      const tower = cs.sp[C.relay].own === s, have = E.controlled(st, s);
      const shown = id => (st.flk || []).some(f => f.id === id && f.r >= st.round - 1);   // it flickered: use it before they go dark
      const go = ready.filter(t => { const u = st.u.find(q => q.id === t.id); return (tower && have + ready.length >= E.goalN(st, 'control')) || ['relay', 'gate'].includes(C.spaces[u.at].kind) || shown(t.id) || (st.round >= 5 && ihash(V.key, st.round, 'sp', t.id) % 2 === 0) || st.round >= 9; });
      if (go.length) spring = go.map(t => ({ i: t.r - 1, id: t.id, salt: t.salt }));
    }
    return buildOrders(st, s, V, { moves, combo, spring });
  }
  /* buildOrders(st, s, V, choice): the plan an alien seat seals for the plan step. choice: { moves: [{ id, to, act }]
   * (id: a unit's id, or for a hidden race a vault unit's vid), combo }. Acts: move, snatch, flatten, search, claim,
   * dig, blow, crater. A visible race's moves become grouped orders; a hidden race's become strikes (units that show
   * themselves: into a space with humans in sight, or claiming one) and sealed secret moves.
   * Returns { plan, salt, pend }. Used by the bot and by the screen. */
  function buildOrders(st, s, V, ch) {
    if (grabCh) return { ch: JSON.parse(JSON.stringify(ch)) };
    const seat = st.seats[s], c = seat.c, C = CITY(st, c), salt = E.vsalt(V, 'seal', st.round, 'plan');
    if (seat.hidden) {
      const strikes = [], units = [], surf = {}, byTarget = new Map(), mv = new Map(ch.moves.map(m => [m.id, m]));
      for (const q of V.units) {
        const m = mv.get(q.vid), to = m ? m.to : q.at, act = m ? m.act : 'move';
        const strike = to !== q.at && T(st, c, to).enter && (humansAt(st, c, to).some(h => !hiddenNow(st, h)) || act === 'claim');
        if (strike) { if (!byTarget.has(to)) byTarget.set(to, { to, act: act === 'claim' ? 'claim' : 'strike', us: [] }); byTarget.get(to).us.push(q); }
        else units.push({ vid: q.vid, k: q.k, hp: q.hp, at: humansAt(st, c, to).length || !T(st, c, to).enter ? q.at : to });
      }
      [...byTarget.values()].forEach((g, i) => { strikes.push({ to: g.to, act: g.act, u: g.us.map(u => u.k + u.hp) }); g.us.forEach((u, j) => { surf[`s${st.round}:${i}:${j}`] = u.vid; }); });
      const uh = {};
      for (let x = 0; x < C.spaces.length; x++) uh[x] = simHash({ c, at: x, u: units.filter(q => q.at === x).map(q => q.k + q.hp).sort() }, E.vsalt(V, 'sp', st.round, 'plan', x));
      const plan = { strikes, uh }; if (ch.combo) plan.combo = ch.combo; if (ch.spring && ch.spring.length) plan.spring = ch.spring;
      return { plan, salt, pend: { tag: st.round + ':plan', units, surf } };
    }
    const byKey = new Map(), orders = [];
    for (const m of ch.moves) {
      const u = st.u.find(q => q.id === m.id); if (!u) continue;
      const act = m.act === 'claim' ? 'move' : m.act;
      if (act === 'crater' || act === 'blow' || act === 'dig') { orders.push({ ids: [u.id], to: m.to, act }); continue; }
      if (m.to !== u.at && !pathFor(st, u, m.to)) continue;
      const k = u.at + ':' + m.to + ':' + act; if (!byKey.has(k)) byKey.set(k, { ids: [], to: m.to, act }); byKey.get(k).ids.push(u.id);
    }
    for (const o of byKey.values()) orders.push(o);
    const plan = { orders }; if (ch.combo) plan.combo = ch.combo; if (ch.spring && ch.spring.length) plan.spring = ch.spring;
    return { plan, salt, pend: null };
  }
  // the contact answer
  function answer(st, s, V) {
    const q = st.contact[s] || { gar: [], look: [], shares: [], outs: [], node1: 0 }, seat = st.seats[s], c = seat.c;
    const ans = { gar: [], nodes: [], params: [], shares: [], outs: [] };
    const units = V.units.slice(), surf = {};
    for (const x of q.gar) {
      const here = units.filter(u => u.at === x), list = here.map(u => u.k + u.hp).sort();
      ans.gar.push({ at: x, u: list, salt: E.vsalt(V, 'sp', st.round, 'plan', x) });
      const sorted = here.slice().sort((a, b) => (a.k + a.hp < b.k + b.hp ? -1 : a.k + a.hp > b.k + b.hp ? 1 : a.vid - b.vid));
      sorted.forEach((u, j) => { surf[`g${st.round}:${x}:${j}`] = u.vid; });
    }
    // nodes where the humans looked (and one more for an intel request)
    const live = V.nodes.map((n, i) => Object.assign({ i }, n)).filter(n => !(seat.nd || [])[n.i] && !seat.nk.some(k => k.i === n.i));
    for (const n of live) if (q.look.includes(n.at)) ans.nodes.push({ i: n.i, at: n.at, salt: n.salt });
    for (let k = 0; k < q.node1; k++) { const n = live.find(m => !ans.nodes.some(a => a.i === m.i)); if (n) ans.nodes.push({ i: n.i, at: n.at, salt: n.salt }); }
    // how it fights at each battle, from its secret values
    for (const x of E.fightSpaces(st, s, ans.gar)) ans.params.push({ at: x, p: E.paramsFor(V.vals, E.ctxWith(st, s, x, ans.gar)) });
    // Share intel about it: honest (salts if all right, else how many are wrong)
    for (const i of q.shares || []) { const k = st.shares[i], fs = Object.keys(k.picks), wrong = fs.filter(f => V.vals[f] !== k.picks[f]).length; ans.shares.push(wrong ? { i, wrong } : { i, salts: Object.fromEntries(fs.map(f => [f, V.fsalt[f]])) }); }
    // clues owed: a value that isn't its own, in a field still open
    for (const i of q.outs) {
      const r = st.req[i], e = (st.guide[r.c] || {})[s] || {}, ver = e.ver || {}, fo = e.fo || {};
      const opts = [];
      for (const f of seat.fields) { if (f === 'marks' || ver[f] != null) continue; for (const v of R.FIELDS[f].values) if (v !== V.vals[f] && !(fo[f] || []).includes(v) && !ans.outs.some(o => o.f === f && o.v === v)) opts.push([f, v]); }
      // a witness speaks to the traits a battle rarely shows (R.WITNESS.fields), while one of those is still open
      const wo = r.fields ? opts.filter(([f]) => r.fields.includes(f)) : [], use = wo.length ? wo : opts;
      ans.outs.push(use.length ? (([f, v]) => ({ i, f, v }))(use[ihash(V.key, st.round, i, r.c) % use.length]) : { i, f: null, v: null });
    }
    if (q.combo) ans.cadj = E.comboAdj(V.vals.team);
    // the tells: each live sleeper flickers on its own schedule (honest: the audit checks it)
    if (st.taps) ans.flick = [...new Set((V.taps || []).filter(t => t.id != null && E.sleeperNow(st, s, t) && E.flickers(t.salt, st.round)).map(t => t.id))];
    const pend = ans.gar.some(g => g.u.length) ? { tag: st.round + ':answer', units: units.filter(u => !q.gar.includes(u.at)), surf } : null;
    return { a: { t: 'answer', ans }, pend };
  }

  const Bots = { alienChoices, sharePicks, decide, botAction, cityNeed, buildPlace, buildOrders, humanPlan, alienPlan, supplyLeft, surgeNow };
  root.LSBots = Bots;
  if (typeof module !== 'undefined' && module.exports) module.exports = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
