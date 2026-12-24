/* CryoNation: the three rival colony leaders. Pure: a bot reads the state and returns one action. Each has a strong
 * lean that shows in how it builds, who it backs and how it answers the AI:
 *   baron (Ruben Kask, the mining baron)       mines, smelts, builds heavy, wants metal
 *   green (Imani Ost, the planet sympathiser)  builds clean, shares finds, defies and exposes the AI
 *   loyal (Merit Vane, the AI loyalist)        obeys, builds heavy, buries finds, does the AI's missions
 *   smug  (Jax Oduya, the smuggler)            keeps and sells finds, trades, sabotages the leader
 * A bot never reads what its seat could not know: rivals' plans, hidden loyalties (it uses the guess, and for a sleeper nothing) or the order
 * text of another seat. Coins are a hash of the bots' own seed (st.botSeed, fixed at the start), the seat, round and step, so bots never
 * touch the game's dice: changing st.seed or st.rng never changes a bot's choice. */
(function (G) {
  'use strict';
  const CG = G.CG, X = G.CG_DATA, B = X.buildings, TR = X.TR, SEATS = CG.SEATS;
  function coin(st, s, salt) { let h = 2166136261 ^ (st.botSeed | 0); const k = s + '|' + st.round + '|' + (st.step ? st.step.k : '') + '|' + salt + '|' + st.log.length; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
  const lean = (st, s) => st.P[s].lead || 'baron';
  // metal a bot leaves in the pot (the smuggler leaves none)
  const keep = (st, s) => lean(st, s) === 'smug' ? 0 : 4;
  const LEAN_TR = { baron: 'forge', green: 'verdant', loyal: 'zenith', smug: 'dusk' };
  const leader = (st, not) => CG.standings(st, not).map(x => x.s).find(x => x !== not);
  const loyalOf = c => c.lk ? c.loyal : c.guess;
  const CG_DATA = X, CG_DATA_goal = (st, s) => X.goals[st.P[s].goal];
  // which colours a bot wants big at the end: those it holds most control in (its own count, by what it knows)
  function wantCol(st, s) {
    const C = CG.control(st, s), out = {};
    for (const j of X.JOBS) { const mine = C.ctl[j][s].n, best = Math.max(...SEATS.map(x => C.ctl[j][x].n)); out[j] = mine ? (mine >= best ? 2 : mine * 2 >= best ? 1 : 0.3) : -0.5; }
    return out;
  }

  // ---------- placing a building ----------
  function placeScore(st, s, bid, x, y, rot) {
    const [w, h] = CG.dims(bid, rot), b = { x, y, w, h }, d = B[bid], z = CG.bZone(b), zA = st.zA[s][z];
    const mine = CG.blds(st, s), near = mine.filter(o => CG.adjacent(o, b));
    let v = 0;
    const heavyIn = mine.filter(o => B[o.id].kind === 'heavy' && CG.bZone(o) === z).length;
    if (d.kind === 'heavy') v += -zA * 1.2 - heavyIn * 1.5 + (near.some(o => B[o.id].shield) ? 3 : 0);
    if (d.clean || d.bio) v += zA * 1.5 + heavyIn * 1.5;
    if (d.shield) v += near.length * 2 + zA * 0.5;
    if (d.relay) v += near.filter(o => B[o.id].up > 0).length * 2;
    if (d.filt) v += new Set(CG.cellsOf(b).map(([i, j]) => CG.zoneOf(i, j))).size;
    v += near.length * 0.4;
    // keep room: hug edges of what is open and built
    let wall = 0;
    for (const [i, j] of CG.cellsOf(b)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + dx, q = j + dy; if (u < 0 || q < 0 || u > 5 || q > 5 || !st.P[s].open[q * 6 + u] || CG.occupant(st, s, u, q)) wall++; }
    v += wall * 0.35;
    return v + coin(st, s, bid + x + ',' + y) * 0.3;
  }
  function bestPlace(st, s, bid) {
    let best = null, bv = -1e9;
    for (const p of CG.placements(st, s, bid)) { const v = placeScore(st, s, bid, p.x, p.y, p.rot); if (v > bv) { bv = v; best = p; } }
    return best;
  }
  CG.bestPlace = bestPlace;

  // ---------- what to build ----------
  function deficits(st, s) {
    const n = CG.needs(st, s), p = st.P[s], out = {};
    for (const k of ['o2', 'food', 'energy']) out[k] = n[k] + 1 - (p.made[k] || 0);
    return out;
  }
  function buildValue(st, s, bid) {
    const d = B[bid], L = lean(st, s), def = deficits(st, s), pot = st.pot;
    let v = 1 + d.tier * 1.6;
    const mk = Object.keys(d.make)[0];
    if (mk && def[mk] > 0) v += 2 + def[mk] * 1.2;
    if (mk && pot[mk] < 10) v += mk === 'energy' ? 3 : 2;
    if (mk && mk !== 'metal' && pot[mk] > 20) v -= Math.min(5, (pot[mk] - 20) / 5); // plenty of it already
    if (d.mine && !CG.blds(st, s).some(b => B[b.id].mine)) v += 3;
    if (mk === 'metal') v += 1;
    const ae = CG.gridAeth(st, s), mz = Math.max(...st.zA[s]);
    if (d.clean || d.shield || d.bio) v += ae / 5 + (mz >= 5 ? mz / 2 : 0);
    if ((d.aeth || 0) >= 2 && mz >= 8) v -= 2;
    if (bid === 'lab') v += (CG.has(st, s, 'lab') ? -4 : 0) + (st.round <= 4 ? 1.5 : 0);
    if (bid === 'barracks') v += 0.5;
    if (L === 'baron') { if (d.mine || bid === 'fusion' || bid === 'fcore') v += 3; if (d.kind === 'heavy') v += 1; }
    if (L === 'green') { if (d.kind === 'clean') v += 3.2; if (d.kind === 'heavy' && !d.mine) v -= 1.5; if (bid === 'recycling') v += 0.5; }
    if (L === 'loyal') { if (d.kind === 'heavy') v += 2.8; if (d.kind === 'clean') v -= 1; }
    if (L === 'smug') { if (['vault', 'recycling', 'incinerator', 'aquaponics', 'hydro', 'relay'].indexOf(bid) >= 0) v += 1.5; if (d.tier === 3) v += 1.5; }
    // workers: a building nobody can staff is worth less
    const staff = CG.awake(st, s).length, slots = CG.blds(st, s).reduce((a, b) => a + B[b.id].slots.length, 0);
    const over = slots + d.slots.length - staff - 1;
    if (over > 0) v -= 1.5 * over;
    return v;
  }
  const RKS = { baron: ['old', 'planet', 'ai'], green: ['ai', 'planet', 'old'], loyal: ['old', 'planet', 'ai'], smug: ['ai', 'old', 'planet'] };
  function buildTurn(st, s) {
    const p = st.P[s];
    for (const k of RKS[lean(st, s)]) { const id = X.TECHS.find(x => X.techs[x].kind === k && !CG.techWhy(st, s, x)); if (id) return { type: 'tech', id }; }
    // the secret goal: metal to the AI, or metal to scrub Aether, a little each round once the side is picked
    if (p.goal === 'metal' && p.side && p.stash.metal >= 3) {
      const G = X.goals.metal[p.side], n = p.side === 'ai' ? p.g.fed : p.g.scrub, pace = Math.ceil(G.steps[2] * (st.round - X.goalSideAt + 1) / (X.game.rounds - X.goalSideAt + 1));
      if (n < Math.min(G.steps[2], pace) && (p.side === 'ai' || CG.gridAeth(st, s) > 0)) return { type: p.side === 'ai' ? 'feed' : 'scrub' };
    }
    if (p.plots > 0) { const cells = CG.openable(st, s); if (cells.length) { let best = cells[0], bv = -1; for (const c of cells) { const x = c % 6, y = Math.floor(c / 6); let v = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, q = y + dy; if (u >= 0 && q >= 0 && u < 6 && q < 6 && p.open[q * 6 + u] && !CG.occupant(st, s, u, q)) v += 2; } v += coin(st, s, 'open' + c); if (v > bv) { bv = v; best = c; } } return { type: 'open', cell: best }; } }
    let best = null, bv = 0;
    for (const bid of X.BIDS) {
      const why = CG.canBuild(st, s, bid, true); if (why && !/metal/.test(why)) continue;
      if (CG.blds(st, s).filter(b => b.id === bid).length >= X.maxCopies[B[bid].tier]) continue;
      const pl = bestPlace(st, s, bid); if (!pl) continue;
      const v = buildValue(st, s, bid) + coin(st, s, 'b' + bid) * 0.6 - (why ? 2.5 : 0);
      if (v > bv) { bv = v; best = { bid, pl, short: !!why }; }
    }
    if (best && best.short) {
      if (p.stash.goods > 0 && st.pot.metal > keep(st, s)) return { type: 'trade', res: 'metal' };
      if (!st.flags['req' + s] && st.pot.metal >= 2 + keep(st, s)) return { type: 'withdraw' };
      return { type: 'done' };
    }
    if (best) return { type: 'build', bid: best.bid, x: best.pl.x, y: best.pl.y, rot: best.pl.rot, bp: true };
    if (p.stash.goods > 0 && st.pot.metal > keep(st, s) && coin(st, s, 'tr') < 0.5) return { type: 'trade', res: 'metal' };
    return { type: 'done' };
  }

  // ---------- who works where ----------
  function missionValue(st, s, mid, board) {
    const m = CG.mdef(mid), L = lean(st, s);
    let v = 1.2 + (m.tr || 0) + Object.values(m.trk || {}).reduce((a, b) => a + b, 0);
    const rw = Object.assign({}, m.rew); v += Object.values(rw).reduce((a, b) => a + b, 0) * 0.35;
    if (m.fac === LEAN_TR[L]) v += 2.5;
    if (st.recAI === mid) v += (L === 'loyal' ? 3 : 0.8) + (st.P[s].goal === 'crew' && st.P[s].side === 'ai' ? 2.5 : 0);
    if (st.recPres === mid) v += 1.2;
    if (m.research) v += 1; if (m.find) v += L === 'smug' ? 3.5 : L === 'green' ? 2 : 1.5;
    if (m.land) v += CG.openable(st, s).length ? 1.5 + (['fusion', 'aquaponics', 'filtration', 'recycling'].some(x => CG.placements(st, s, x).length) ? 0 : 2.5) : -0.5; // no room left to build
    if (m.clear) v += CG.gridAeth(st, s) / 4;
    if (m.sabotage) v += L === 'smug' ? 0 : -1;
    v -= m.dg * 0.6;
    return v;
  }
  function workerFit(st, c, b, slot) {
    const d = B[b.id];
    let v = c.spec === slot ? 2 : 0;
    const ln = d.lines[loyalOf(c)];
    if (ln && ln[1].out) v += ln[1].out;
    return v;
  }
  // ---------- the draft: play a card by lean, from what the bot can see (its own hand and crew, the tower so far) ----------
  const LEAN_JOB = { baron: 'miner', green: 'farmer', loyal: 'engineer', smug: 'soldier' };
  function cardValue(st, s, c, want) {
    const L = lean(st, s), mid = CG.locMission(st, c.loc), cd = CG.cardDef(c.id) || {}, side = st.P[s].side;
    let v = (c.job === LEAN_JOB[L] ? ({ smug: 2.4, green: 1.9 }[L] || 1.5) : 0) + missionValue(st, s, mid, 1) * 0.5;
    // the cube: a colour this bot controls is worth more left in the tower at the end
    v += want[c.job] * (L === 'smug' ? 0.3 : 1.2);
    // the extra, and the push: toward the side its goal is on (the bar decides how hard the angry side bites)
    if (cd.fx) { if (cd.fx.res) v += Object.values(cd.fx.res).reduce((a, b) => a + b, 0) * 0.5; if (cd.fx.safe || cd.fx.danger < 0) v += 0.6; if (cd.fx.clear) v += CG.gridAeth(st, s) * 0.08; if (cd.fx.recruit || cd.fx.plot || cd.fx.research) v += 0.8; }
    v += { miner: 0.65, engineer: 0.25, farmer: -0.4, soldier: 0.15 }[c.job]; // metal is short, and the pot's food is everyone's worry
    if (cd.push && side) v += cd.push === side ? 0.5 : -0.2;
    if (cd.push === 'ai' && L === 'loyal') v += 0.4; if (cd.push === 'planet' && L === 'green') v += 0.4;
    v += Math.min(4, CG.awake(st, s).filter(x => x.spec === c.job).length) * 0.4; // its own people are worth most there
    if (st.recAI === mid) v += L === 'loyal' ? 2 : L === 'green' ? 0.8 : 0.4; // the green goes to steal its secrets
    if ((st.tower || []).some(t => t.s === s && t.loc === c.loc)) v -= 1.2; else if ((st.tower || []).some(t => t.loc === c.loc)) v += 1; // a second card for the same place adds little; joining a crew that is going already makes it likelier to go
    return v + coin(st, s, 'card' + c.id) * 0.5;
  }
  function draftPick(st, s) {
    const hand = st.draft.hands[s], want = wantCol(st, s);
    let best = null, bv = -1e9;
    // every end of every card (a mixed card has two)
    for (const h of hand) for (const loc of X.ends(CG.cardDef(h.id) || h)) { const c = { id: h.id, loc, job: X.locs[loc].job }, v = cardValue(st, s, c, want); if (v > bv) { bv = v; best = c; } }
    return { type: 'draft', card: best.id, loc: best.loc };
  }
  // everybody gets a job in one go: first who goes on a trip (the buildings keep a worker each; then one by one, whoever
  // suits a trip best, to the trips worth most, no more than are fed), then the jobs at home
  function commit(st, s, step) {
    const plan = Object.assign({}, step.forced), all = CG.awake(st, s).filter(c => CG.canWork(st, c)), free = all.filter(c => !plan[c.id] && !CG.goWhy(st, s, c)), slots = CG.blds(st, s).filter(b => !CG.isDark(st, b)).reduce((a, b) => a + B[b.id].slots.length, 0);
    // votes and packs show where the others will go too: a trip needs a crowd
    const fed = {}, crew = {}, val = {}; for (const m of step.mids) { fed[m] = (step.give[m] || 0) * CG.packFeeds(st); crew[m] = Object.keys(plan).filter(c => plan[c] === 'm:' + m); const loc = CG.mdef(m).loc; val[m] = missionValue(st, s, m, 1) + CG.pool(st, loc).give.length * 0.8 - Math.max(0, CG.mdef(m).tg + CG.aiHard(st, m) - 18) * 0.2 + (fed[m] ? Math.min(3, fed[m] / 5) : -3.5) + (st.voted.find(v => v.mid === m) || { by: [] }).by.length * 0.9; }
    const share = Object.values(fed).reduce((a, b) => a + b, 0) / SEATS.length;
    let n = Math.max(all.length - Math.ceil(slots * 0.75), Math.ceil(all.length * 0.55)); n = Math.min(n, Math.max(2, Math.ceil(share) + 1), free.length); if (!step.mids.length) n = 0;
    while (n-- > 0 && free.length) {
      let best = null, bv = -1e9;
      for (const c of free) for (const m of step.mids) {
        const k = crew[m].length, v = val[m] * (k ? 1.1 : 0.8) / (1 + k * 0.16) + CG.strength(st, c, m) * 0.9 + c.skill * 0.4 + CG.mood(st, crew[m].concat(c.id), s, CG.mdef(m)).n * 0.5 + coin(st, s, 'go' + m) * 0.8 - (k >= Math.max(1, Math.ceil(fed[m] / 3)) ? 2.5 : 0);
        if (v > bv || (v === bv && c.id < best.c.id)) { bv = v; best = { c, m }; }
      }
      crew[best.m].push(best.c.id); plan[best.c.id] = 'm:' + best.m; free.splice(free.indexOf(best.c), 1);
    }
    return { type: 'commit', plan: home(st, s, plan) };
  }
  CG.homePlan = (st, s, plan) => home(st, s, Object.assign({}, plan));
  // home: the buildings first, best fit to each; then train whoever is over (civilians first)
  function home(st, s, plan) {
    const p = st.P[s];
    let free = CG.awake(st, s).filter(c => CG.canWork(st, c) && !plan[c.id]);
    const mine = CG.blds(st, s).filter(b => !CG.isDark(st, b)), def = deficits(st, s);
    const waste = Object.values(plan).some(t => /^m:/.test(t) && CG.mdef(t.slice(2)).tags.indexOf('waste') >= 0);
    const prio = b => { const d = B[b.id], mk = Object.keys(d.make)[0]; let v = d.tier; if (mk && ['o2', 'food', 'energy'].indexOf(mk) >= 0) v += 2 + Math.max(0, def[mk]) * 0.5 + (st.pot[mk] < 8 ? 3 : st.pot[mk] > 24 ? -3 : 0); if (mk === 'metal') v += 2.5; if (d.clean) v += CG.gridAeth(st, s) / 6; if (d.shield) v += 0.5; if (d.train) v -= 1; if (d.lab) v += (X.RK.some(k => p.research[k] > 0) ? 2 : -1); return v; };
    mine.sort((a, b) => prio(b) - prio(a) || (a.iid < b.iid ? -1 : 1));
    // a few civilians learn a job each round, while the buildings that matter still run
    const slots = mine.reduce((a, b) => a + B[b.id].slots.length, 0), sp = {}; for (const c of CG.awake(st, s)) sp[c.spec] = (sp[c.spec] || 0) + 1;
    let teach = Math.max(1, Math.min(mine.length, free.length - Math.ceil(slots * 0.8))); if (free.length < 4 || st.round >= X.game.rounds) teach = 0;
    const nt = {};
    for (const b of mine) {
      if (teach <= 0) break; if (nt[b.iid]) continue;
      const spec = [...new Set(B[b.id].slots)].sort((x, y) => (sp[x] || 0) - (x === 'scientist' ? 1.5 : 0) - (sp[y] || 0) + (y === 'scientist' ? 1.5 : 0))[0];
      const c = free.filter(c => c.spec === 'civilian').sort((x, y) => y.skill - x.skill || (x.id < y.id ? -1 : 1))[0]; if (!c || CG.trainWhy(st, s, c, b, spec)) break;
      plan[c.id] = 't:' + b.iid + ':' + spec; nt[b.iid] = 1; sp[spec] = (sp[spec] || 0) + 1; free = free.filter(x => x !== c); teach--;
    }
    for (let pass = 0; pass < 3; pass++) for (const b of mine) {
      const d = B[b.id], have = Object.values(plan).filter(t => t === 'b:' + b.iid).length;
      if (have > pass || have >= d.slots.length || !free.length) continue;
      const slot = d.slots[have], can = free.filter(c => !(waste && b.id === 'incinerator' && c.loyal === 'verdant')); if (!can.length) continue;
      can.sort((x, y) => workerFit(st, y, b, slot) - workerFit(st, x, b, slot) || (x.id < y.id ? -1 : 1));
      plan[can[0].id] = 'b:' + b.iid; free = free.filter(x => x !== can[0]);
    }
    // whoever is left goes up a level
    for (const b of mine) { if (!free.length || st.round >= X.game.rounds) break; if (nt[b.iid]) continue; const c = free.find(c => B[b.id].slots.indexOf(c.spec) >= 0 && c.skill < 3) || free.find(c => c.spec === 'civilian'); if (!c) continue; const spec = c.spec === 'civilian' ? B[b.id].slots[0] : c.spec; plan[c.id] = 't:' + b.iid + ':' + spec; nt[b.iid] = 1; free = free.filter(x => x !== c); }
    return plan;
  }
  // ---------- the Czars' choices about missions ----------
  // how many trips the colony has the people for: about one person for every 2 to 3 on its target
  const tripsFor = (st, max) => { const n = SEATS.reduce((a, x) => a + CG.awake(st, x).filter(c => CG.canWork(st, c)).length, 0) * 0.55; return Math.max(1, Math.min(max, Math.round(n / ((18 + CG.colder(st)) / 2.6)))); };
  // supplies for the trips: what the pot can spare beside tonight (less what the farms made last round), to the places
  // likeliest to go, about six people each; its own votes come first when there is little
  function supply(st, s, step) {
    const n = CG.tonight(st), can = k => { const made = st.lastMade ? st.lastMade[k] : 10; return Math.min(step[k], Math.max(Math.round(step[k] * 0.5), step[k] - Math.max(0, n[k].all + 2 - made))); };
    let left = Math.min(step.max, can('food'), can('o2')); const by = m => (st.voted.find(v => v.mid === m) || { by: [] }).by, give = {};
    const l = step.mids.slice().sort((a, b) => (by(b).length + (by(b).indexOf(s) >= 0 ? 0.6 : 0)) - (by(a).length + (by(a).indexOf(s) >= 0 ? 0.6 : 0))).slice(0, tripsFor(st, X.trips));
    const people = SEATS.reduce((a, x) => a + CG.awake(st, x).length, 0) * 0.55, each = Math.max(1, Math.ceil(people / Math.max(1, l.length) / CG.packFeeds(st)));
    for (let i = 0; i < each && left > 0; i++) for (const m of l) if (left > 0) { give[m] = (give[m] || 0) + 1; left--; }
    return { type: 'supply', give };
  }
  // the Mission Czar's trips: the places with supplies, its own votes and what it wants first. A trip with none would be on
  // its head, so it sends none of those
  function announce(st, s, step) {
    const by = m => st.voted.find(v => v.mid === m).by, v = m => missionValue(st, s, m, 1) * 0.6 + by(m).length * 0.9 + by(m).filter(x => x === s).length * 1.2 + CG.pool(st, CG.mdef(m).loc).give.length * 0.5 + coin(st, s, 'tr' + m) * 0.4;
    return { type: 'announce', mids: step.mids.filter(m => step.give[m]).sort((a, b) => v(b) - v(a)).slice(0, step.max) };
  }

  // ---------- trading ----------
  // the swap that helps this bot most and that the other would likely take; never twice the same round
  function bestSwap(st, s) {
    const M = {}, W = k => M[s + k] != null ? M[s + k] : (M[s + k] = CG.worth(st, s, k)); // each worth is worked out once
    let best = null, bv = 0.35;
    for (const to of SEATS) if (to !== s) for (const g of X.market.things) for (const w of X.market.things) {
      if (g === w) continue; const hg = CG.have(st, s, g), hw = CG.have(st, to, w); if (!hg || !hw) continue;
      for (let ng = 1; ng <= Math.min(5, hg); ng++) for (let nw = 1; nw <= Math.min(2, hw); nw++) {
        const v = W(w) * nw - W(g) * ng; if (v <= bv) continue;
        if (CG.wouldTake(st, to, s, { [g]: ng }, { [w]: nw }, M).hint < 2) continue; bv = v; best = { type: 'offer', to, give: { [g]: ng }, want: { [w]: nw } };
      }
    }
    return best;
  }
  CG.bestSwap = bestSwap;
  function trade(st, s, step) {
    const L = lean(st, s);
    if (step.left === X.market.offers && coin(st, s, 'swap') < 0.6) { const b = bestSwap(st, s); if (b) return b; }
    if (!step.dealt && coin(st, s, 'deal') < 0.12) return { type: 'deal', with: L === 'loyal' ? 'halcyon' : L === 'green' ? 'rebel' : coin(st, s, 'dealw') < 0.5 ? 'halcyon' : 'rebel' };
    return { type: 'done' };
  }

  // ---------- everything else ----------
  const LAWS = { baron: ['iquota', 'drive', 'shifts', 'openland', 'overtime', 'automate', 'freetrade', 'salvage'], green: ['cleanq', 'opendoors', 'due', 'ration', 'sealed', 'amnesty', 'openland', 'iquota'],
    loyal: ['quota', 'oath', 'automate', 'overtime', 'drive', 'iquota', 'sealed', 'freetrade'], smug: ['amnesty', 'freetrade', 'salvage', 'sealed', 'openland', 'drive', 'opendoors', 'overtime'] };
  const PERKS = { baron: ['deepdrill', 'prefab', 'salvager', 'lamps', 'heatsink'], green: ['greenhouse', 'scrubbers', 'mirrors', 'vaultplus', 'scouts'], loyal: ['heatsink', 'prefab', 'skip', 'lamps', 'relayplus'], smug: ['salvager', 'scouts', 'lamps', 'surveyor', 'skip'] };
  CG.botAction = function (st, s) {
    const step = st.step, L = lean(st, s), k = step.k;
    if (k === 'wake') {
      const ids = step.open ? step.cur.slice() : CG.autoPicks(st, s, step.opts, step.n, LEAN_TR[L]), as = {};
      // the first of a round wakes to a job when metal is easy: a Scientist if there is none, else the lean's own job
      if (!step.open && st.P[s].stash.metal >= 5) { const sc = CG.awake(st, s).filter(c => c.spec === 'scientist').length; if (ids[0]) as[ids[0]] = sc < 2 ? 'scientist' : LEAN_JOB[L]; }
      return { type: 'wake', ids, as };
    }
    if (k === 'supply') return supply(st, s, step);
    if (k === 'announce') return announce(st, s, step);
    if (k === 'commit') return commit(st, s, step);
    if (k === 'claim') {
      // the prize worth most to this bot: what it is short of, and what its lean likes
      const p = st.P[s], val = z => { let v = CG.prizeVal(z); const res = Object.assign({}, z.bonus); for (const id of z.cards) { const fx = CG.cardDef(id).fx; for (const r of Object.keys(fx.res || {})) res[r] = (res[r] || 0) + fx.res[r]; if (fx.clear && L === 'green') v += 1; if (fx.research) v += 0.5; if (fx.regard && L === 'smug') v += 0.5; } if (res.metal) v += res.metal * (p.stash.metal < 5 ? 0.6 : 0.2); if (z.find && L === 'smug') v += 1; return v; };
      return { type: 'claim', i: step.opts.slice().sort((a, b) => val(step.prizes[b]) - val(step.prizes[a]) || a - b)[0] };
    }
    if (k === 'give') {
      // a tie: a greedy President in it goes first (and the voters notice), else a friend does
      if (step.opts.indexOf(s) >= 0 && (L === 'baron' || L === 'smug')) return { type: 'give', to: s };
      const lead = leader(st, s); return { type: 'give', to: step.opts.slice().sort((a, b) => CG.relOf(st, s, b) - CG.relOf(st, s, a) || (a === lead) - (b === lead) || step.opts.indexOf(a) - step.opts.indexOf(b))[0] };
    }
    if (k === 'side') {
      // the side whose goal looks likelier to pay: progress so far toward each side's last step, with a lean
      // a count that grows round by round is projected to the end; one that stands (what is on the grid now) is not
      const g = CG.goalProgress(st, s), G = CG_DATA_goal(st, s), fr = sd => g.n[sd] / G[sd].steps[2] * (G[sd].grows ? CG_DATA.game.rounds / Math.max(1, st.round - 1) : 1);
      const tilt = L === 'loyal' ? 0.15 : L === 'green' ? -0.15 : 0;
      return { type: 'side', side: fr('ai') + tilt + (coin(st, s, 'side') - 0.5) * 0.3 >= fr('planet') ? 'ai' : 'planet' };
    }
    if (k === 'reply' && step.gift) { const f = SEATS.filter(x => x !== s).sort((a, b) => CG.relOf(st, s, b) - CG.relOf(st, s, a))[0]; return { type: 'reply', to: CG.relOf(st, s, f) >= 2 && f !== CG.standings(st, s)[0].s ? f : s }; } // a good friend, else itself
    if (k === 'hit' || k === 'reply') {
      // who takes the tower's event: the loyalist hands it to whoever doubts HALCYON most, the baron to the richest, the
      // green to the dirtiest grid, the smuggler to whoever it likes least; a grudge (regard) always counts
      const rg = x => CG.relOf(st, s, x), r = coin(st, s, 'hit');
      const lead = CG.standings(st, s)[0].s;
      const sc = x => -rg(x) + CG.apart(st, s, x, s) * 0.6 + (x === lead ? 1.8 : 0) + (L === 'loyal' ? -st.P[x].meter * 0.6 : L === 'baron' ? CG.total(st, x) * 0.05 : L === 'green' ? CG.gridAeth(st, x) * 0.3 : (coin(st, x, 'hit' + s) - 0.5) * 2) + r * 0.01;
      const best = step.opts.map(o => ({ o, v: o.split('.').reduce((a, x) => a + sc(x), 0) })).sort((a, b) => b.v - a.v || (a.o < b.o ? -1 : 1))[0];
      return { type: k, to: best.o };
    }
    if (k === 'place') { const bid = step.need[0], pl = bestPlace(st, s, bid); return { type: 'place', bid, x: pl.x, y: pl.y, rot: pl.rot }; }
    if (k === 'law') { const pr = LAWS[L]; return { type: 'law', id: step.opts.slice().sort((a, b) => (pr.indexOf(a) < 0 ? 99 : pr.indexOf(a)) - (pr.indexOf(b) < 0 ? 99 : pr.indexOf(b)))[0] }; }
    if (k === 'order') {
      const o = st.order, r = coin(st, s, 'ord');
      let c;
      if (L === 'loyal') c = r < 0.9 ? 'obey' : 'change';
      else if (L === 'green') c = st.P[s].meter <= -3 ? (r < 0.35 ? 'expose' : 'change') : r < 0.45 ? 'expose' : r < 0.8 ? 'defy' : 'change';
      else if (L === 'smug') c = (o.id === 'ration' || o.id === 'switch') && o.target !== s ? 'obey' : r < 0.4 ? 'change' : r < 0.6 ? 'obey' : r < 0.8 ? 'defy' : 'expose';
      else c = o.id === 'core' ? (r < 0.5 ? 'change' : r < 0.8 ? 'defy' : 'expose') : r < 0.35 ? 'obey' : r < 0.7 ? 'change' : 'expose';
      // people are control (the Volcano update): a leader the AI is about to stop waking softens instead of defying
      if ((c === 'expose' || c === 'defy') && st.P[s].meter <= -1) c = 'change';
      return { type: 'order', choice: c };
    }
    if (k === 'recommend') { const own = step.opts.find(m => CG.mdef(m).fac === LEAN_TR[L]); return { type: 'recommend', mid: own || step.opts.slice().sort((a, b) => missionValue(st, s, b, 1) - missionValue(st, s, a, 1))[0] }; }
    if (k === 'nominate') {
      // for each side: somebody its own believers stand close to, or somebody everybody stands close to. How much of each differs by leader and vote
      const all = Object.values(st.col).filter(c => c.state === 'awake').map(c => ({ k: CG.knows(st, c, s) ? c.loyal : c.guess || c.loyal, p: CG.spot(CG.seenBel(st, c, s)) })), run = {};
      for (const side of Object.keys(step.opts)) {
        const w = coin(st, s, 'run' + side), own = all.filter(x => x.k === side), far = (l, p) => l.reduce((a, x) => a + Math.hypot(x.p[0] - p[0], x.p[1] - p[1]), 0) / Math.max(1, l.length);
        run[side] = step.opts[side].map(id => { const p = CG.spot(CG.bel(st, st.col[id])); return { id, v: w * far(own, p) + (1 - w) * far(all, p) }; }).sort((a, b) => a.v - b.v || (a.id < b.id ? -1 : 1))[0].id;
      }
      return { type: 'nominate', run };
    }
    if (k === 'draft') return draftPick(st, s);
    if (k === 'hurt') { const top = leader(st, s); const sd = CG.sideOf(st, s), own = id => (CG.knows(st, st.col[id], s) && st.col[id].loyal === sd ? 1 : 0), pool = step.pool.slice().sort((a, b) => own(a) - own(b) || ((st.col[b].owner === top) - (st.col[a].owner === top)) || ((st.col[a].owner === s) - (st.col[b].owner === s)) || (a < b ? -1 : 1)); return { type: 'hurt', cid: pool[0] }; }
    if (k === 'sabotage') { const top = leader(st, s); const bs = step.opts.map(i => st.B[i]); bs.sort((a, b) => (b.owner === top) - (a.owner === top) || B[b.id].tier - B[a.id].tier || (a.iid < b.iid ? -1 : 1)); return { type: 'sabotage', iid: bs[0].iid }; }
    if (k === 'find') {
      const p = st.P[s], r = coin(st, s, 'find');
      if (p.goal === 'secrets' && p.side) return { type: 'find', choice: p.side === 'ai' ? 'keep' : 'share' }; // the secret goal first
      let c = L === 'loyal' ? 'keep' : L === 'green' ? (r < (p.meter <= -1 ? 0.35 : 0.85) ? 'share' : 'keep') : L === 'smug' ? (r < 0.5 ? 'sell' : 'keep') : (p.stash.rare + p.stash.art < 1 ? 'keep' : r < 0.6 ? 'share' : 'sell');
      return { type: 'find', choice: c };
    }
    if (k === 'meet') { const r = coin(st, s, 'meet'); return { type: 'meet', choice: L === 'green' || (L === 'baron' && r < 0.6) || (L === 'smug' && r < 0.3) ? 'home' : 'leave' }; }
    if (k === 'grant') { const open = x => st.P[x].open.filter(Boolean).length; const to = SEATS.slice().sort((a, b) => open(a) - open(b) || (L === 'smug' || L === 'baron' ? (b === s) - (a === s) : (a === s) - (b === s)))[0]; return { type: 'grant', to }; }
    if (k === 'perk') { const pr = PERKS[L]; return { type: 'perk', id: step.opts.slice().sort((a, b) => (pr.indexOf(a) < 0 ? 99 : pr.indexOf(a)) - (pr.indexOf(b) < 0 ? 99 : pr.indexOf(b)))[0] }; }
    if (k === 'market') return trade(st, s, step);
    if (k === 'answer') return { type: 'answer', ok: CG.wouldTake(st, s, step.from, step.give, step.want).ok };
    if (k === 'build') return buildTurn(st, s);
    if (k === 'approve') { const top = CG.standings(st, s)[0].s; return { type: 'approve', ok: !(step.for === top && st.pot.metal < 8) && st.pot.metal >= 2 + keep(st, s) }; }
    if (k === 'punish' && step.opts && step.opts.length === 1) return { type: 'punish', pick: step.opts[0] };
    if (k === 'punish') { const pk = step.low === s ? 'high' : step.high === s ? 'low' : CG.total(st, step.high) + 2 * CG.apart(st, s, step.high, s) > CG.total(st, step.low) + 2 * CG.apart(st, s, step.low, s) ? 'high' : 'low'; return { type: 'punish', pick: pk }; }
    return null;
  };
})(globalThis);
