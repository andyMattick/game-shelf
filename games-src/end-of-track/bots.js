/* End of Track: the bots. Six hidden personalities. A bot only ever sees ET.view(state, seat): never another player's
 * land, hidden finds, the deck order or the dice. It plans its route on the public map, guesses rivals' routes from
 * their public survey stakes, and plays one action at a time (so every step can be watched). */
(function (root) {
  'use strict';
  const ET = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.ET;
  const { NH, NBR, H_N, H_F, H_R, GANGS, GANG, GOODS } = ET;
  const P = {
    plunger: { scout: 1, spec: 3, decoy: 1, skim: 1, borrow: 0.8, towns: 0.7, invest: 0.5, diplo: 0.6, pay: 1, doctor: 0, cav: 0, force: 0, buyRival: 0.5, guards: 1, reserve: 5, rate: 2.2, cityBonus: 4 },
    engineer: { scout: 1, spec: 0.6, decoy: 0, skim: 0, borrow: 0.9, towns: 0.6, invest: 0.5, diplo: 0.8, pay: 1, doctor: 0, cav: 0, force: 0, buyRival: 0.2, guards: 1, reserve: 6, rate: 2.5, cityBonus: 2 },
    banker: { scout: 1, spec: 1, decoy: 0, skim: 0, borrow: 0.4, towns: 0.8, invest: 0.7, diplo: 0.9, pay: 1, doctor: 0, cav: 0, force: 0, buyRival: 1.2, guards: 1, reserve: 9, rate: 2.2, cityBonus: 4 },
    builder: { scout: 0.5, spec: 1.2, decoy: 0, skim: 0, borrow: 0.9, towns: 1.6, invest: 1.5, diplo: 0.9, pay: 1, doctor: 0, cav: 0, force: 0, buyRival: 0.3, guards: 1, reserve: 5, rate: 2.3, cityBonus: 8 },
    diplomat: { scout: 0.5, spec: 0.7, decoy: 0, skim: 0, borrow: 0.7, towns: 0.9, invest: 0.7, diplo: 1.6, pay: 1, doctor: 1, cav: 0, force: 0, buyRival: 0.5, guards: 1, reserve: 6, rate: 2.3, cityBonus: 3 },
    hardcase: { scout: 0, spec: 0.8, decoy: 0, skim: 0.4, borrow: 0.9, towns: 0.7, invest: 0.4, diplo: 0.2, pay: 1, doctor: 0, cav: 1, force: 1, buyRival: 0.2, guards: 2, reserve: 5, rate: 2.5, cityBonus: 1 }
  };
  const PARAMS = k => P[k] || P.engineer;
  // route choice: a bot commits to the first PLANL hexes of the option it picks, so it chooses again every few hexes
  // (keeping the race tight as the lines close in), and favours meeting its partner line (E1 with W1, E2 with W2) by PAIRF
  const PLANL = 6, PAIRF = 0.9;
  // a small deterministic hash for a bot's own "dice": built only from what it can see
  const h32 = (...a) => { let h = 2166136261; for (const x of a) { const s = String(x); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } } return (h >>> 0) / 4294967296; };

  // ---------- route planning on the public map ----------
  function natCost(st, pid, j, pr) {
    const n = H_N[j]; if (!n) return 0; const N = st.nations[n - 1];
    if (H_F[j] & 1) return 1e6; // never onto sacred land
    if (N.treaty[pid]) return 0; if (N.passage[pid]) return 1 + Math.floor(N.inf / 3);
    if (pr.force) return 4 + Math.max(0, -N.mood[pid]);
    return N.mood[pid] >= -3 ? 3 + Math.floor(N.inf / 3) : 14 + 2 * N.inf;
  }
  function route(st, pid, pr) {
    const p = st.players[pid], dir = p.dir, S = ET.season(st);
    // target: the Pacific (2 players) or the best opposite line (4 players)
    let targets = null;
    if (st.opts.n === 2) targets = new Set(ET.GOAL);
    else {
      const opp = ET.meetable(st, pid).map(k => st.players[k]); if (!opp.length) return null;
      let best = null; for (const q of opp) { const pair = q.line[1] === p.line[1] ? 0.82 : 1; const c = ET.pathCost(st, pid, q.id) * pair - (p.sh[q.id] || 0) * 3; if (!best || c < best.c) best = { c, q }; }
      targets = new Set(); for (let i = 0; i < NH; i++) if (st.track[i] === best.q.id + 1) targets.add(i); p._tgt = best.q.id;
    }
    const D = new Float64Array(NH).fill(1e12), prev = new Int32Array(NH).fill(-1), heap = [];
    const push = (i, d) => { heap.push([d, i]); let n = heap.length - 1; while (n > 0) { const m = (n - 1) >> 1; if (heap[m][0] <= heap[n][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    const start = p.job ? p.job.hex : p.head; D[start] = 0; push(start, 0);
    if (p.job) prev[start] = p.head;
    let end = -1;
    while (heap.length) {
      const [d, i] = pop(); if (d > D[i]) continue;
      if (i !== start && (targets.has(i) || (st.opts.n === 4 && NBR[i].some(j => targets.has(j))))) { end = i; break; }
      if (st.opts.n === 4 && targets.has(i)) { end = i; break; }
      for (const j of NBR[i]) {
        if (!ET.passable(j)) continue; const o = st.track[j];
        if (o && !(targets.has(j))) continue;
        const R = ET.reqAt(st, j, S === 1 ? 1 : 0); if (!R) continue;
        let c = ET.reqCost(R, dir) + natCost(st, pid, j, pr) + 2 + (R.G + R.L + R.B + R.X) + R.X * 5 + R.B * 2;
        if (ET.CITY_AT[j] != null) c = Math.max(2, c - ET.MAP.cities[ET.CITY_AT[j]].traffic * pr.cityBonus);
        const nd = d + c; if (nd < D[j]) { D[j] = nd; prev[j] = i; push(j, nd); }
      }
    }
    if (end < 0) return null;
    const path = []; for (let i = end; i !== -1 && i !== p.head; i = prev[i]) path.push(i); path.reverse();
    return path.filter(i => !st.track[i]);
  }
  const cache = new Map();
  function plan(st, pid, pr) {
    const p = st.players[pid];
    const key = [st.gid, st.round, pid, p.trackN, p.job ? p.job.hex : -1, st.players.map(q => q.trackN).join('.'), st.nations.map(N => (N.treaty[pid] ? 1 : 0) + (N.passage[pid] ? 2 : 0)).join('')].join(':');
    if (cache.has(key)) return cache.get(key);
    const r = route(st, pid, pr) || [];
    if (cache.size > 400) cache.clear();
    cache.set(key, r); return r;
  }

  // the bot's committed route, while it still leads on from its track: the hexes left to build (the job first)
  function planRoute(st, pid) {
    const p = st.players[pid]; if (!p.plan || !p.plan.hexes) return null;
    if (p.plan.hexes.some(h => st.track[h] && st.track[h] !== pid + 1)) return null;
    const rem = p.plan.hexes.filter(h => !st.track[h]); if (rem.length < 3) return null;
    const f = rem[0], job = p.job && p.job.hex;
    if (job != null) { if (f === job) return rem; if (NBR[job].includes(f)) return [job].concat(rem); return null; }
    return NBR[f].some(j => st.track[j] === pid + 1) ? rem : null;
  }
  // which route option suits this personality: the whole cost to the goal, then each one's taste
  function chooseOption(st, pid, pr, ro) {
    let best = null;
    for (const o of ro.opts) {
      const natPen = o.nations.reduce((t, q) => t + (q.how === 'force' ? (pr.force ? 3 : 30) : q.how === 'deal' ? q.fee * (pr.diplo >= 1.5 ? 0.4 : pr.force ? 0.2 : 1) : 0), 0);
      const land = st.land[pid].filter(L => o.hexes.includes(L.hex) || NBR[L.hex].some(j => o.hexes.includes(j))).length;
      const res = o.feats.filter(f => ['coal', 'timber', 'spring', 'mormon'].includes(f.code)).length;
      const pair = o.tgt != null && st.players[o.tgt] && st.players[o.tgt].line[1] === st.players[pid].line[1] ? PAIRF : 1; // the partner line, as the old route-finder did
      let sc = (o.cost + o.toGo) * pair + o.rounds * 10 * pr.rate / 2.3 - o.income * 5 * pr.cityBonus / 4 - o.contracts.length * 5 * pr.towns - res * 3 - o.townSites * 2 * pr.towns + natPen + o.hc * 2 - land * 6 * pr.spec + o.hazards.length * 2;
      sc += h32(st.gid, pid, o.hexes[0], o.hexes.length) * 4;
      if (!best || sc < best.sc) best = { o, sc };
    }
    return best.o;
  }

  // ---------- money sense ----------
  function pendingBonds(st, p) { let b = 0; for (const h of p.uninsp) { b += ET.bondOf(st, h); if (p.adv && p.adv[h]) b -= p.adv[h]; } const j = p.job; if (j && ET.highCountry(j.hex) && j.need.G === 0 && !(p.adv && p.adv[j.hex])) b += Math.floor(j.bond * 2 / 3); return b; }
  function budget(st, pid, pr) {
    const p = st.players[pid], d = ET.dues(st, pid), inc = ET.incomeEst(st, pid), bonds = pendingBonds(st, p);
    // what is free to spend this turn, keeping payday covered and a little over
    const short = p.cash + inc + bonds - d.total;
    const S = ET.season(st), cold = S >= 2 ? Math.ceil(d.wages * 0.4) : 0; // save up going into winter
    const free = short - pr.reserve - Math.ceil(d.wages * 0.15) - cold;
    return { free, short, spend: Math.min(p.cash - 1, free), dues: d, inc, bonds };
  }
  // ---------- the decision ----------
  function botAction(st0, pid) {
    const st = ET.view(st0, pid), p = st.players[pid], pr = PARAMS(p.persona), turn = st.turn;
    const ok = a => !ET.check(st, pid, a);
    if (turn.step === 'auction') return { t: 'bid', bids: auctionBids(st, pid, pr) };
    if (turn.step === 'card') return { t: 'card', opt: cardChoice(st, pid, pr) };
    if (turn.acts.length > 70) return { t: 'end' };
    const did = t => turn.acts.includes(t), count = t => turn.acts.filter(x => x === t).length;
    const B = budget(st, pid, pr);
    // the route: the option this bot committed to, or a fresh choice between the route options (after scouting)
    const mine = planRoute(st, pid);
    if (!mine && !did('plan')) {
      const ro = ET.routeOptions(st, pid);
      if (ro && ro.opts.length) {
        if (pr.scout && !did('scout') && st.turn.sp >= ET.SCOUT_SP + 4 && (pr.scout >= 1 || h32(st.gid, st.round, pid) < pr.scout)) {
          const o = ro.opts.slice(0, 3).filter(x => x.unscouted >= 5).sort((a, b) => b.unscouted - a.unscouted)[0];
          if (o) { const a = { t: 'scout', hex: o.hexes[Math.min(o.hexes.length - 1, 5)] }; if (ok(a)) return a; }
        }
        const o = chooseOption(st, pid, pr, ro), a = { t: 'plan', hexes: o.hexes.slice(0, PLANL), name: `Route ${o.id}, ${o.name}` }; if (ok(a)) return a;
      }
    }
    const route0 = mine || plan(st, pid, pr), next = route0.slice(0, 8);
    const late = st.round >= st.opts.rounds - 2;
    // 0. settle in: pay level, the doctor
    const wantPay = pr.pay === 2 && B.free > 10 ? 2 : pr.pay === 0 && p.morale >= 50 ? 0 : (p.morale < 45 && B.free > 15 ? 2 : p.morale < 40 || B.short >= 0 ? 1 : p.pay);
    if (!did('pay') && wantPay !== p.pay && ok({ t: 'pay', level: wantPay })) return { t: 'pay', level: wantPay };
    if (!p.doctor && (pr.doctor || ET.gangCount(p) >= 22) && B.spend > 14 && ok({ t: 'doctor', on: true })) return { t: 'doctor', on: true };
    if (p.doctor && !pr.doctor && B.free < -8 && ok({ t: 'doctor', on: false })) return { t: 'doctor', on: false };
    // 1. the inspector: bonds are money at payday
    if ((p.uninsp.length >= (B.free < 10 ? 1 : 2) || (p.job && ET.highCountry(p.job.hex) && p.job.need.G === 0)) && ok({ t: 'inspect' })) return { t: 'inspect' };
    // 2. short for payday? raise money, cheapest pain first
    // the bondholders are restless: get under the credit limit if there is cash for it
    if ((p.idle || 0) >= ET.FORECLOSE - 2 && p.loans && p.cash - 10 >= B.dues && ok({ t: 'repay' })) return { t: 'repay' };
    const raise = raiseMoney(st, pid, pr, B, late, route0); if (raise) return raise;
    // 3. the nations ahead
    const nat = nationStep(st, pid, pr, next, B); if (nat) return nat;
    // contracts the track has reached: freight, mail and passengers pay every round
    for (const k of ET.contractsOpen(st, pid)) { const C = ET.CONTRACTS[k], left = st.opts.rounds - st.round, v = C.pay * Math.min(C.rounds, left) - C.fee; if (v > C.fee && B.spend >= C.fee + 2 && ok({ t: 'contract', k })) return { t: 'contract', k }; }
    // 4. crews for what is coming
    const crew = crewStep(st, pid, pr, route0, B); if (crew) return crew;
    // 5. land ahead (before the survey stakes push the price up), and on rivals' likely routes
    const land = landStep(st, pid, pr, route0, B, late); if (land) return land;
    // 6. survey the route (and a decoy for the Plunger)
    const sv = surveyStep(st, pid, pr, route0); if (sv) return sv;
    // 7. stock: rush what the next hex needs now; order the rest for next turn
    const stock = stockStep(st, pid, pr, route0, B); if (stock) return stock;
    // 8. build
    const target = p.job ? p.job.hex : next[0];
    if (target != null) {
      const a = { t: 'build', hex: target }; if (pr.force && !p.job && ET.permit(st, pid, target).ok === false && !(H_F[target] & 1)) a.force = true;
      if (ok(a)) return a;
      if (!p.job) { const R = ET.reqAt(st, target, ET.season(st)), mc = R ? ET.orderCost(st, pid, ET.missingFor(st, pid, R), true) : 0; const w = st.turn.wp; if (mc && mc <= Math.max(0, B.short - 2) + 2 && w.G + w.L >= 3) { a.buy = true; if (ok(a)) return a; } }
    }
    // 9. towns, investments, facilities, shares
    const tw = townStep(st, pid, pr, B, late); if (tw) return tw;
    const fc = facilityStep(st, pid, pr, route0, B); if (fc) return fc;
    const sh = shareStep(st, pid, pr, B, late); if (sh) return sh;
    // 10. cavalry for the Hardcase while it's on angry land
    if (pr.cav) { const angry = next.slice(0, 4).some(h => H_N[h] && st.nations[H_N[h] - 1].mood[pid] <= -3); if (angry !== p.cavalry && ok({ t: 'cavalry', on: angry }) && (!angry || B.free > 6)) return { t: 'cavalry', on: angry }; }
    // 11. repay loans when flush
    if (p.loans && B.spend > 26 + pr.reserve && ok({ t: 'repay' })) return { t: 'repay' };
    return { t: 'end' };
  }
  // what the next couple of hexes still need bought (not in stock, not on order)
  function kitNeed(st, pid, route, pr) {
    const p = st.players[pid], S = ET.season(st), A = needsAhead(st, route, Math.max(2, Math.ceil(pr.rate)), S === 0 ? 1 : 0), goods = {};
    for (const g in A.stock) { const n = A.stock[g] - p.stock[g] - (p.orders[g] || 0); if (n > 0) goods[g] = n; }
    return { goods, cost: ET.orderCost(st, pid, goods, false) };
  }
  function raiseMoney(st, pid, pr, B, late, route) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    const kit = kitNeed(st, pid, route, pr);
    const wantFree = Math.min(kit.cost, 30);
    if (B.short >= 2 && B.free >= wantFree) return null;
    const dire = B.short < 2; // payday itself is at risk
    // bumped land first (track arrived: worth 2-6x what was paid)
    const bumped = st.land[pid].filter(L => ET.landValue(st, L.hex, L.paid) > L.paid).sort((a, b) => ET.landValue(st, b.hex, b.paid) - ET.landValue(st, a.hex, a.paid));
    if (bumped.length) return { t: 'sellLand', hex: bumped[0].hex };
    if (p.grant > 0) return { t: 'sellGrant', n: p.grant };
    if (dire || pr.towns < 1) for (const t of ET.myTowns(st, pid)) { const a = { t: 'lots', town: st.towns.indexOf(t) }; if ((dire || t.level >= 3) && ok(a)) return a; }
    const nextKit = route[0] != null ? (() => { const R = ET.reqAt(st, route[0], ET.season(st)); let c = 0; if (R) for (const g in R.stock) c += Math.max(0, R.stock[g] - p.stock[g] - (p.orders[g] || 0)) * ET.price(st, pid, g, false); return c; })() : 0;
    if (nextKit > 0 && Math.min(p.cash, B.short - 2) < nextKit && st.round < st.opts.rounds - 1) {
      const serviceable = Math.ceil((p.loans + 1) / 2) <= Math.max(2, Math.floor(B.inc / 4) + 1);
      if (serviceable && ok({ t: 'loan' })) return { t: 'loan' };
      const sur = surplus(st, pid, route); if (sur && ok({ t: 'sellGoods', goods: sur })) return { t: 'sellGoods', goods: sur };
      for (const q of st.players) if (q.id !== pid && p.sh[q.id] && ok({ t: 'sellShare', line: q.id })) return { t: 'sellShare', line: q.id };
      if (p.sh[pid] > 3 && ok({ t: 'sellShare', line: pid })) return { t: 'sellShare', line: pid };
    }
    if (ok({ t: 'loan' }) && (dire || (pr.borrow >= 0.8 && Math.ceil((p.loans + 1) / 2) <= Math.max(2, Math.floor(B.inc / 4) + 1 + (pr.borrow > 1.2 ? 1 : 0))))) return { t: 'loan' };
    if (pr.skim && !st.turn.skim && ok({ t: 'skim' }) && (p.scandalSeen || 0) < 2) return { t: 'skim' };
    if (!dire) return null;
    { const sur = surplus(st, pid, route); if (sur && ok({ t: 'sellGoods', goods: sur })) return { t: 'sellGoods', goods: sur }; }
    for (const q of st.players) if (q.id !== pid && p.sh[q.id] && ok({ t: 'sellShare', line: q.id })) return { t: 'sellShare', line: q.id };
    if (p.loans >= 4 && p.pay > 0 && p.morale >= 55 && ok({ t: 'pay', level: p.pay - 1 })) return { t: 'pay', level: p.pay - 1 };
    if (ok({ t: 'loan' })) return { t: 'loan' };
    if (p.sh[pid] > 3 && ok({ t: 'sellShare', line: pid })) return { t: 'sellShare', line: pid };
    if (pr.skim >= 0.5 && !st.turn.skim && ok({ t: 'skim' })) return { t: 'skim' };
    if (p.cavalry) return { t: 'cavalry', on: false };
    if (p.doctor && B.short < 0) return { t: 'doctor', on: false };
    if (p.pay > 0 && B.short < 0 && p.morale >= 45) return { t: 'pay', level: p.pay - 1 };
    if (B.short >= 0) return null;
    // lay off the gangs with least to do
    const fire = {}; let cut = -B.short;
    for (const k of ['u', 'c', 'b', 'x', 'g', 'l', 's']) { const keep = k === 'g' || k === 'l' ? 3 : k === 's' ? 1 : 0; const n = Math.min(p.crew[k] - keep, Math.ceil(cut / ET.wageOf(p, k))); if (n > 0) { fire[k] = n; cut -= n * ET.wageOf(p, k); } if (cut <= 0) break; }
    if (Object.keys(fire).length && ok({ t: 'fire', crew: fire })) return { t: 'fire', crew: fire };
    const anyLand = st.land[pid][0]; if (anyLand) return { t: 'sellLand', hex: anyLand.hex };
    return null;
  }
  // stock beyond the next four hexes, the supply trains and the camp: worth selling when cash is the problem
  function surplus(st, pid, route) {
    const p = st.players[pid], A = needsAhead(st, route, 4, ET.season(st)), f = ET.fuelNeed(st, pid), out = {};
    const keep = Object.assign({}, A.stock); keep.coal = (keep.coal || 0) + f.coal * 2; keep.water = (keep.water || 0) + f.water * 2; keep.food = (keep.food || 0) + ET.foodNeed(p) * 2;
    for (const g of ET.GOODS) { const x = p.stock[g] - (keep[g] || 0); if (x > 0) out[g] = x; }
    return ET.sellValue(st, pid, out) >= 2 ? out : null;
  }
  function nationStep(st, pid, pr, next, B) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    for (const h of next.slice(0, 4)) {
      const n = H_N[h]; if (!n || (H_F[h] & 1)) continue; const k = n - 1, N = st.nations[k];
      if (N.treaty[pid] || N.passage[pid]) continue;
      if (pr.force && B.free < 3 * N.inf) return null; // the Hardcase just forces it
      const ahead = next.filter(x => H_N[x] === n).length;
      if (N.mood[pid] >= 0 && pr.diplo >= 0.8 && ahead >= 3 && B.free > 3 * N.inf + 4 && ok({ t: 'treaty', nat: k })) return { t: 'treaty', nat: k };
      if (N.mood[pid] >= -3 && ok({ t: 'passage', nat: k })) return { t: 'passage', nat: k };
      if (ok({ t: 'trade', nat: k })) return { t: 'trade', nat: k };
      if (p.doctor && ok({ t: 'visit', nat: k })) return { t: 'visit', nat: k };
    }
    // a doctor's visit to any nearby nation that is cool toward us
    if (p.doctor && !st.turn.visited) for (let k = 0; k < st.nations.length; k++) if (st.nations[k].mood[pid] < 2 && ok({ t: 'visit', nat: k })) return { t: 'visit', nat: k };
    // the Diplomat trades for goodwill when it can spare food
    if (pr.diplo >= 1.5 && p.stock.food > ET.foodNeed(p) + 6 && B.free > 4) for (const h of next) { const n = H_N[h]; if (n && st.nations[n - 1].mood[pid] < 4 && ok({ t: 'trade', nat: n - 1 })) return { t: 'trade', nat: n - 1 }; }
    return null;
  }
  function needsAhead(st, route, n, season) {
    const o = { G: 0, L: 0, B: 0, X: 0, stock: { rails: 0, ties: 0, spikes: 0, timber: 0, powder: 0, water: 0 }, n: 0 };
    for (const h of route.slice(0, n)) { const R = ET.reqAt(st, h, season); if (!R) continue; o.G += R.G; o.L += R.L; o.B += R.B; o.X += R.X; for (const g in R.stock) o.stock[g] += R.stock[g]; o.n++; }
    return o;
  }
  function crewStep(st, pid, pr, route, B) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (st.turn.acts.includes('hire') || st.turn.acts.includes('fire')) return null;
    const A = needsAhead(st, route, 6, 0); if (!A.n) return null;
    const m = ET.workMult(st, p) / 100 || 0.5;
    // how fast we can afford to go: each hex pays its bond and grant land, less its kit
    let kitPer = 0, bond = 0; for (const h of route.slice(0, 6)) { const R = ET.reqAt(st, h, 0); if (!R) continue; bond += ET.bondOf(st, h); for (const g in R.stock) kitPer += R.stock[g] * ET.price(st, pid, g, false); }
    kitPer /= A.n; bond /= A.n;
    let rate = pr.rate * (st.opts.n === 2 ? 1.25 : 1); const r0 = rate;
    const sv = Math.ceil(route.slice(0, Math.ceil(r0 * 1.5 + 1)).reduce((t, h) => t + (ET.highCountry(h) ? 2 : 1), 0) / 4) + (pr.decoy ? 1 : 0);
    const want = r => ({ g: Math.ceil(A.G / A.n * r / m / 2), l: Math.ceil(A.L / A.n * r / m / 2), b: A.B ? Math.max(1, Math.ceil(A.B / A.n * r / m / 2)) : 0, x: A.X ? Math.max(1, Math.ceil(A.X / A.n * r / m / 2)) : 0, s: Math.max(1, sv) + (pr.scout >= 1 && route.length > 30 ? 1 : 0), u: pr.guards });
    const wages = w => { let t = 0; for (const k in w) t += w[k] * ET.wageOf(p, k); return t + Math.ceil((w.g + w.l + w.b + w.x + w.s + w.u) / 8); };
    const afford = Math.max(10, Math.round(rate * (bond + 4 - kitPer) + ET.incomeEst(st, pid)) + (B.spend > 40 ? 8 : 0));
    let W = want(rate); while (rate > 1 && wages(W) > afford) { rate -= 0.25; W = want(rate); }
    W.c = Math.ceil((W.g + W.l + W.b + W.x + W.s + W.u) / 8);
    // keep a bridge gang or blasters a little ahead of need
    const far = needsAhead(st, route, 10, 0); if (!W.b && far.B) W.b = 1; if (!W.x && far.X) W.x = 1;
    const kc = kitNeed(st, pid, route, pr).cost, hire = {}; let room = Math.max(0, B.spend - 2 - kc);
    // a line with no graders or layers left can't build at all: rehire a skeleton crew first
    { const base = {}; let c = 0; for (const k of ['g', 'l']) { const n = Math.min(Math.max(0, 2 - p.crew[k]), st.pool[k]); if (n) { base[k] = n; c += n * ET.wageOf(p, k); } } if (c && p.cash - 2 >= c && ok({ t: 'hire', crew: base })) return { t: 'hire', crew: base }; }
    // the next hex can't start without its blasters or bridge gang: hire one even before the kit is paid for
    const R0 = route[0] != null ? ET.reqAt(st, route[0], 0) : null;
    // the job in hand needs a bridge gang or blasters it hasn't got (a washout found under the grade): hire one
    if (p.job) for (const [k, K] of [['x', 'X'], ['b', 'B']]) if (p.job.need[K] && !p.crew[k] && st.pool[k] && p.cash - 2 >= ET.wageOf(p, k) && ok({ t: 'hire', crew: { [k]: 1 } })) return { t: 'hire', crew: { [k]: 1 } };
    if (R0 && !p.job) for (const [k, K] of [['x', 'X'], ['b', 'B']]) if (R0[K] && !p.crew[k] && st.pool[k] && p.cash - 2 >= ET.wageOf(p, k) && ok({ t: 'hire', crew: { [k]: 1 } })) return { t: 'hire', crew: { [k]: 1 } };
    for (const k of ['l', 'g', 'x', 'b', 'c', 's', 'u']) { const n = Math.min(W[k] - p.crew[k], st.pool[k], Math.floor(room / ET.wageOf(p, k))); if (n > 0) { hire[k] = n; room -= n * ET.wageOf(p, k); } }
    if (Object.keys(hire).length && ok({ t: 'hire', crew: hire })) return { t: 'hire', crew: hire };
    // lay off what has nothing to do for a while, or what we can't carry
    const fire = {}; const slack = B.free < 4 ? 0 : 1;
    for (const k of ['b', 'x', 'c', 'u', 'g', 'l']) { const extra = p.crew[k] - W[k] - (k === 'g' || k === 'l' ? 1 + slack : slack); if (extra > 0 && (k === 'b' || k === 'x' || B.free < 4)) fire[k] = extra; }
    if (Object.keys(fire).length && ok({ t: 'fire', crew: fire })) return { t: 'fire', crew: fire };
    return null;
  }
  function landStep(st, pid, pr, route, B, late) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (late) { // sell what has gained before the end; unbumped land is worth half either way
      const up = st.land[pid].find(L => ET.landValue(st, L.hex, L.paid) > L.paid && !(ET.townAt(st, L.hex) >= 0)); if (up && st.round >= st.opts.rounds) return { t: 'sellLand', hex: up.hex };
      return null;
    }
    if (st.turn.landBuys >= 2 || B.spend < 8 + pr.reserve + kitNeed(st, pid, route, pr).cost) return null;
    const roll = h32(st.gid, st.round, pid, st.turn.landBuys);
    if (roll > Math.min(0.95, 0.25 * pr.spec)) return null;
    // own route: 3 to 9 hexes ahead, before the stakes go in
    const mine = route.slice(3, 10).filter(h => !ET.surveyedBy(st, pid, h) && !st.land[pid].some(L => L.hex === h) && ET.landPrice(st, h) <= 3);
    const cand = mine.map(h => ({ h, s: 3 + (ET.H_W[h] || H_R[h] ? 1 : 0) }));
    // rivals' stakes beyond their track: the land next to where they look like going
    if (pr.spec >= 1) for (const q of ET.active(st)) { if (q.id === pid) continue; const stakes = st.survey[q.id].filter(h => !st.track[h]); for (const h of stakes.slice(-4)) for (const j of [h].concat(NBR[h])) if (!st.track[j] && ET.passable(j) && !st.land[pid].some(L => L.hex === j)) cand.push({ h: j, s: 1 + (h32(j, pid) < 0.3 ? 1 : 0) }); }
    cand.sort((a, b) => b.s - a.s || a.h - b.h);
    for (const c of cand) { const a = { t: 'buyLand', hex: c.h }; if (ok(a)) return a; }
    return null;
  }
  function surveyStep(st, pid, pr, route) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (st.turn.sp <= 0) return null;
    for (const h of route.slice(0, 7)) { if (ET.surveyedBy(st, pid, h)) continue; const a = { t: 'survey', hex: h }; if (ok(a)) return a; break; }
    if (pr.decoy && st.turn.sp > 0 && p.plan) { // stakes the first hexes of a route it is not taking, to draw the speculators
      const ro = ET.routeOptions(st, pid), other = ro && ro.opts.filter(o => !o.hexes.some(h => p.plan.hexes.includes(h)));
      if (other && other.length) { const o = other[Math.floor(h32(st.gid, pid, st.round) * other.length)]; for (const h of o.hexes.slice(0, 2)) { if (ET.surveyedBy(st, pid, h)) continue; const a = { t: 'survey', hex: h }; if (ok(a)) return a; break; } }
    }
    if (pr.decoy && st.turn.sp > 0) { // stakes up a side valley to draw the speculators
      const r = route.slice(1, 6); for (const h of r) for (const j of NBR[h]) { if (r.includes(j) || st.track[j] || ET.surveyedBy(st, pid, j)) continue; if (h32(j, st.round) < 0.5) continue; const a = { t: 'survey', hex: j }; if (ok(a)) return a; }
    }
    return null;
  }
  function stockStep(st, pid, pr, route, B) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a), S = ET.season(st);
    // the next hex: rush what's missing so the crews can start it now
    if (!p.job && route[0] != null && ET.surveyedBy(st, pid, route[0]) && ET.permit(st, pid, route[0], pr.force).ok) {
      const R = ET.reqAt(st, route[0], S), miss = {}; let any = false;
      for (const g in R.stock) { const n = R.stock[g] - p.stock[g]; if (n > 0) { miss[g] = n; any = true; } }
      const w = st.turn.wp, hasWork = w.G + w.L + w.X + w.B >= 3;
      if (any && hasWork) { const a = { t: 'order', goods: miss, rush: true }; const c = ET.orderCost(st, pid, miss, true); if (ok(a) && c <= Math.max(0, B.short - 2)) return a; }
    }
    if (st.turn.acts.includes('order')) return null;
    // next turn: whole hex kits for about one round of building, as far as the money goes; then fuel and food
    const room0 = Math.max(0, Math.min(p.cash - 1, B.short - 2)); let room = room0;
    const have = {}; for (const g of GOODS) have[g] = p.stock[g] + (p.orders[g] || 0);
    st.sites.forEach((s, k) => { if (s.owner === pid && s.built && !s.idle && ET.linkedSite(st, pid, k)) { const F = ET.FACIL[ET.MAP.sites[k].kind]; for (const g in F.out) have[g] += F.out[g]; } });
    const goods = {}, add = (g, n) => { goods[g] = (goods[g] || 0) + n; };
    const kitFor = h => { const R = ET.reqAt(st, h, S === 0 ? 1 : 0); if (!R) return true; let c = 0; const need = {};
      for (const g in R.stock) { const n = R.stock[g] - have[g]; if (n > 0) { need[g] = n; c += n * ET.price(st, pid, g, false); } }
      if (c > room) return false; for (const g in need) add(g, need[g]); room -= c; for (const g in R.stock) have[g] -= R.stock[g]; return true; };
    const K = Math.max(2, Math.ceil(pr.rate) + 1);
    if (route[0] != null) kitFor(route[0]);
    const fuel = ET.fuelNeed(st, pid);
    for (const g of ['coal', 'water']) { const n = fuel[g] + 1 - have[g]; if (n > 0) { const c = n * ET.price(st, pid, g, false); if (c <= room) { add(g, n); room -= c; have[g] += n; } } }
    { const n = ET.foodNeed(p) + 1 - have.food; if (n > 0) { const c = n * ET.price(st, pid, 'food', false); if (c <= room) { add('food', n); room -= c; have.food += n; } } }
    for (const h of route.slice(1, K)) { if (!kitFor(h)) break; }
    if (false) for (const h of route) {
      const R = ET.reqAt(st, h, S === 0 ? 1 : 0); if (!R) continue; let c = 0; const need = {};
      for (const g in R.stock) { const n = R.stock[g] - have[g]; if (n > 0) { need[g] = n; c += n * ET.price(st, pid, g, false); } }
      if (c > room) break;
      for (const g in need) add(g, need[g]); room -= c;
      for (const g in R.stock) have[g] -= R.stock[g];
    }
    if (!Object.keys(goods).length) return null;
    const a = { t: 'order', goods }; return ok(a) ? a : null;
  }
  function townStep(st, pid, pr, B, late) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (late) return null;
    const mine = ET.myTowns(st, pid);
    const lastT = mine.length ? Math.min(...mine.map(t => ET.dist(t.hex, p.head))) : 99;
    if (B.spend > 8 + 6 / pr.towns && lastT >= Math.round(5 / pr.towns) && !st.turn.acts.includes('town')) {
      // the best town site on our track within 2 hexes of the railhead: rivers, flat land, a historical name
      let best = null; for (let i = 0; i < NH; i++) { if (st.track[i] !== pid + 1 || ET.dist(i, p.head) > 2) continue; if (ET.canTown(st, pid, i)) continue; const k = ET.tkey(i); const s = (H_R[i] ? 2 : 0) + (k === 'plains' || k === 'valley' || k === 'short' ? 1 : 0) + (ET.MAP.townNames.some(([, h]) => h === i) ? 2 : 0); if (!best || s > best.s) best = { i, s }; }
      if (best && ok({ t: 'town', hex: best.i })) return { t: 'town', hex: best.i };
    }
    if (B.spend > 10 + 8 / pr.invest) {
      const order = ['depot', 'church', 'tower', 'paper', 'doctor', 'fort'];
      if (st.turn.acts.includes('invest')) return null;
      for (const t of mine.slice().sort((a, b) => b.level - a.level)) {
        const k = st.towns.indexOf(t);
        for (const kind of order) { if (t.inv[kind]) continue; if (kind === 'tower' && !ET.desert(t.hex) && pr.invest < 1) continue; if (kind === 'fort' && !(H_N[t.hex] || ET.NBR[t.hex].some(j => H_N[j]))) continue; if (kind === 'doctor' && pr.invest < 1) continue; const a = { t: 'invest', town: k, kind }; if (ok(a) && ET.INVEST[kind].cost <= B.spend - 6) return a; break; }
      }
    }
    return null;
  }
  function facilityStep(st, pid, pr, route, B) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (B.spend < 14 || st.turn.acts.includes('facility')) return null;
    const ahead = new Set(route.slice(0, 6));
    let best = null;
    ET.MAP.sites.forEach((S, k) => {
      const s = st.sites[k]; if (s.owner >= 0 || !ET.siteVisible(st, pid, k)) return;
      const linked = ET.linkedSite(st, pid, k) || ET.NBR[S.hex].some(j => ahead.has(j)) || ahead.has(S.hex); if (!linked) return;
      const F = ET.FACIL[S.kind], c = s.built ? S.sale : F.build;
      const ah = needsAhead(st, route, 6, 0), need = { timber: Math.ceil(ah.stock.timber / Math.max(1, ah.n) * pr.rate), ties: Math.ceil(ah.stock.ties / Math.max(1, ah.n) * pr.rate), rails: Math.ceil(ah.stock.rails / Math.max(1, ah.n) * pr.rate), coal: ET.fuelNeed(st, pid).coal, food: ET.foodNeed(p) };
      let val = 0; for (const g in F.out) val += Math.min(F.out[g], need[g] || 0) * (ET.PRICE[p.dir][g] + ET.haulExtra(st, p));
      val -= F.upkeep; if (S.kind === 'game' && H_N[S.hex] && H_N[S.hex] <= 4) val -= 4; if (p.stock.food > ET.foodNeed(p) * 3 && S.kind === 'game') val = 0; if (p.stock.timber > 15 && S.kind === 'wood') val -= 3;
      const left = st.opts.rounds - st.round, sc = val / c; if (val > 0 && val * left > c * 1.5 && sc > 0.3 && (!best || sc > best.sc)) best = { k, sc, c };
    });
    if (best && best.c <= B.spend - 6 && ok({ t: 'facility', site: best.k })) return { t: 'facility', site: best.k };
    return null;
  }
  function shareStep(st, pid, pr, B, late) {
    const p = st.players[pid], ok = a => !ET.check(st, pid, a);
    if (B.spend < 30 + pr.reserve || st.round < 4 || st.turn.acts.includes('buyShare')) return null;
    // which lines look like connecting first? our own if it is close
    const fav = favourites(st);
    for (const line of fav) { if (line !== pid && pr.buyRival < 0.5) continue; const a = { t: 'buyShare', line }; if (ok(a) && ET.sharePrice(st, line) <= B.spend - 14) return a; }
    return null;
  }
  function favourites(st) {
    const ps = ET.active(st);
    if (st.opts.n === 2) return ps.map(p => [p.id, ET.pathCost(st, p.id, 'goal')]).sort((a, b) => a[1] - b[1]).slice(0, 1).map(x => x[0]);
    let best = null; for (const e of ps.filter(p => p.dir === 'E')) for (const w of ps.filter(p => p.dir === 'W')) { const c = ET.pathCost(st, e.id, w.id); if (!best || c < best.c) best = { c, e: e.id, w: w.id }; }
    if (!best) { let b1 = null; for (const p of ps) for (const o of ET.meetable(st, p.id)) { const c = ET.pathCost(st, p.id, o); if (!b1 || c < b1.c) b1 = { c, pid: p.id }; } return b1 ? [b1.pid] : []; }
    return best ? [best.e, best.w] : [];
  }
  function auctionBids(st, pid, pr) {
    const p = st.players[pid], out = {}; let left = Math.max(0, p.cash - ET.dues(st, pid).total - pr.reserve);
    st.auction.lots.forEach((L, k) => { const f = pr.spec >= 1 ? 0.75 : 0.6, b = Math.max(L.min, Math.floor(L.value * f)); if (b <= left && L.value > L.min) { out[k] = b; left -= b; } });
    return out;
  }
  function cardChoice(st, pid, pr) {
    const p = st.players[pid], opts = ET.cardOpts(st, pid), k = st.card.k, B = budget(st, pid, pr);
    const pick = i => (opts[i] && opts[i].ok ? i : opts.findIndex(o => o.ok));
    const rich = B.free > 12;
    switch (k) {
      case 'gamble': return pick((pr.skim || pr.force) && rich ? 0 : 1);
      case 'preacher': return pick(p.morale < 60 && rich ? 1 : 0);
      case 'gunfight': return pick(B.free > 6 ? 0 : 1);
      case 'swindle': return pick(pr.spec >= 3 && rich ? 0 : 1);
      case 'whiskey': return pick(p.morale < 55 && B.free > 2 ? 0 : 1);
      case 'newsman': return pick(rich && (pr.spec >= 3 || pr.towns > 1.4) ? 1 : B.free > 2 ? 0 : 2);
      case 'medicine': return pick(p.morale < 50 && B.free > 2 ? 0 : 1);
      case 'saloon': return pick(p.morale < 70 && B.free > 3 ? 0 : 1);
      case 'cholera': return pick(B.free > 4 ? 0 : 1);
      case 'strike': return pick(B.free > 3 ? 0 : 1);
      case 'fire': return pick(p.stock.timber + p.stock.ties >= 14 && B.free > 4 ? 1 : 0);
      case 'excursion': return pick(rich ? 0 : 1);
      case 'goldfever': return pick(B.free > 3 ? 0 : 1);
      case 'hunters': return pick(p.stock.food < ET.foodNeed(p) + 4 && !(pr.diplo >= 1.5 && H_N[p.head]) && B.free > 2 ? 0 : 1);
      case 'contractors': return pick(B.free > 10 ? 0 : 1);
    }
    return pick(0);
  }
  const Bots = { botAction, route, plan, planRoute, chooseOption, PARAMS, favourites, budget };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bots; else root.ETBots = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
