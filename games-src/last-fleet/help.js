/* Last Fleet: the game explains itself. Pure functions over a seat's view (LF.view), shared by the UI and the tests:
 * - worldStatus: what a world you hold is doing (digging, how fast, its stockpile, or why it isn't digging);
 * - baseChecklist: every requirement for a base with a tick or a cross and the numbers ("✗ 1 of 2 miners");
 * - shipyard: where ships are sold, the list with prices and what each does, the caps, and why you can't buy here;
 * - advice: the "what to do next" line, from public state only;
 * - away: the "while you were away" summary of the others' turns;
 * - TOUR: the steps of the guided first game.
 * Nothing here changes the state. */
(function (root) {
  'use strict';
  const LF = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.LF;
  const ownerOf = q => (q.holder != null ? q.holder : q.base ? q.base.owner : null);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const ground = (v, sys) => LF.planetsIn(v, sys).filter(LF.isGround);

  // lanes between two systems (breadth first; 99 if unreachable)
  function sysDist(v, a, b) {
    if (a === b) return 0; const S = v.map.systems, seen = new Set([a]); let edge = [a], d = 0;
    while (edge.length && d < 40) { d++; const nx = []; for (const x of edge) for (const y of S[x].lanes) { if (y === b) return d; if (!seen.has(y)) { seen.add(y); nx.push(y); } } edge = nx; }
    return 99;
  }
  // systems where this seat can buy ships: the Core and every system with one of its working bases
  function yardSystems(v, pid) { const out = [0]; for (const S of v.map.systems) if (S.id !== 0 && LF.myBaseIn(v, pid, S.id)) out.push(S.id); return out; }
  // systems where cargo sells: the Core, trade ports and your working bases
  function sellSystems(v, pid) { return v.map.systems.filter(S => S.id === 0 || S.port || LF.myBaseIn(v, pid, S.id)).map(S => S.id); }
  const canSellIn = (v, pid, sys) => sys === 0 || v.map.systems[sys].port || LF.myBaseIn(v, pid, sys);
  function nearest(v, from, list) { let best = null; for (const id of list) { const d = sysDist(v, from, id); if (!best || d < best.d) best = { sys: id, d }; } return best; }
  const sysName = (v, id) => (id === 0 ? 'Meridian (the Core)' : v.map.systems[id].name);

  // ---------- what a world is doing ----------
  // { kind: 'mine' | 'ore' | null, level: 'ok' | 'warn' | 'danger', text, rate, ore, why }
  function worldStatus(v, pid, plid) {
    const pl = v.map.planets[plid], q = v.pl[plid]; if (!LF.isGround(pl) || q.holder !== pid) return { kind: null };
    const ore = q.ore || 0, bugs = q.bugs || 0, hive = q.hive > 0, rich = pl.rich || 0;
    if (q.min > 0) {
      if (bugs > 0 || hive) {
        const what = `${plural(bugs, 'bug', 'bugs')}${hive ? ' and a hive mother' : ''}`;
        if (q.trp <= 0) return { kind: 'mine', level: 'danger', text: '⚠ miners in danger: bugs and no troopers', rate: 0, ore, why: `${what} here and no troopers to guard the miners` };
        return { kind: 'mine', level: 'warn', text: `⛏ not digging: ${what}`, rate: 0, ore, why: `miners dig only where there are no bugs: ${what} left. Land more troopers to clear them` };
      }
      if (ore >= LF.STOCK_CAP) return { kind: 'mine', level: 'warn', text: `⛏ stockpile full (${ore}): lift it`, rate: 0, ore, why: `the stockpile holds at most ${LF.STOCK_CAP}: bring a station through to lift it` };
      const rate = Math.min(LF.STOCK_CAP - ore, q.min * rich);
      if (q.trp <= 0) return { kind: 'mine', level: 'warn', text: `⛏ +${rate}/round · stockpile ${ore} · ⚠ no troopers`, rate, ore, why: 'digging, but no troopers guard the miners: the next bugs here wipe them out' };
      return { kind: 'mine', level: 'ok', text: `⛏ +${rate}/round · stockpile ${ore}`, rate, ore, why: `${plural(q.min, 'miner', 'miners')} × richness ${rich} = ${q.min * rich} ore at the end of each round` };
    }
    if (ore > 0) return { kind: 'ore', level: 'ok', text: `◆ stockpile ${ore} waiting`, rate: 0, ore, why: 'no miners here now: your next station through lifts what is waiting' };
    return { kind: null };
  }

  // ---------- the base checklist ----------
  // s: the seat's station that would build it (its active station), or null. Returns { items: [{ ok, key, text }], ok, first }
  function baseChecklist(v, pid, plid, s) {
    const pl = v.map.planets[plid], q = v.pl[plid], P = v.players[pid], B = LF.BASE, items = [];
    const add = (key, ok, text) => items.push({ key, ok: !!ok, text: (ok ? '✓ ' : '✗ ') + text });
    if (!LF.isGround(pl)) { add('site', false, 'not a world'); return done(items); }
    if (q.base) { add('site', false, q.base.owner === pid ? 'your base is already here' : 'there is a base here already'); return done(items); }
    add('site', pl.site, pl.site ? 'a base site' : 'no base site on this world');
    add('bugs', q.bugs === 0 && !(q.hive > 0), q.bugs == null ? 'not scouted: bugs unknown' : q.hive > 0 ? `a hive mother${q.bugs ? ` and ${plural(q.bugs, 'bug', 'bugs')}` : ''} left` : q.bugs > 0 ? `${plural(q.bugs, 'bug', 'bugs')} left` : 'no bugs');
    const own = ownerOf(q); add('hold', q.holder === pid, q.holder === pid ? 'you hold it' : own != null ? `held by ${v.players[own].short}` : 'nobody holds it: land ships');
    const mn = q.holder === pid ? q.min : 0; add('miners', mn >= B.miners, `${mn} of ${B.miners} miners`);
    const here = !!(s && s.sys === pl.sys), stock = q.holder === pid ? q.ore || 0 : 0, cargo = here ? s.cargo || 0 : 0, ore = stock + cargo;
    add('ore', ore >= B.ore, `${ore} of ${B.ore} ore${stock && cargo ? ` (stockpile ${stock} + cargo ${cargo})` : cargo ? ' (cargo)' : stock ? ' (stockpile)' : ''}`);
    add('credits', P.credits >= B.cost, `${P.credits} of ${B.cost} ₵`);
    const acting = here && v.turn && v.turn.pid === pid && v.turn.sid === s.id && v.turn.step === 'act';
    add('station', acting, acting ? `${s.name} is here to build it` : 'one of your stations must be here, on your turn');
    return done(items);
  }
  function done(items) { const bad = items.filter(i => !i.ok); return { items, ok: !bad.length, first: bad.length ? bad[0].text : null, missing: bad.map(i => i.key) }; }

  // ---------- the shipyard ----------
  function shipyard(v, pid, s) {
    const P = v.players[pid], sys = s ? s.sys : null, open = sys != null && LF.hasYard(v, pid, sys);
    const where = !open ? null : sys === 0 ? 'Meridian Yards' : (() => { const b = ground(v, sys).find(p => LF.baseLive(v.pl[p.id]) && v.pl[p.id].base.owner === pid); return b ? `your base on ${b.name}` : 'your base'; })();
    const why = open ? null : 'Ships are sold at the Core or your bases';
    const room = s ? LF.STATION.cap - LF.sumShips(s.ships) : 0;
    const caps = { trp: [LF.crew(v, pid, 'trp'), LF.CAPS.trp], min: [LF.crew(v, pid, 'min'), LF.CAPS.min] };
    const ships = LF.SHIP_KEYS.map(k => { const S = LF.SHIPS[k]; let err = null;
      if (!s) err = 'No station of yours is acting'; else if (!open) err = why; else if (P.credits < S.cost) err = `Needs ${S.cost} ₵ (you have ${P.credits})`; else if (room < 1) err = `${s.name} is full (${LF.STATION.cap} ships)`; else if (LF.CAPS[k] && caps[k][0] >= caps[k][1]) err = `You have ${caps[k][0]} of ${caps[k][1]} already${k === 'min' ? ': pick some up from a world to move them' : ': pick some up to move them'}`;
      return { k, name: S.name, ico: S.ico, cost: S.cost, blurb: S.blurb, err }; });
    const near = sys != null ? nearest(v, sys, yardSystems(v, pid)) : null;
    const port = sys != null && sys !== 0 && v.map.systems[sys].port;
    return { open, where, why, port, room, caps, credits: P.credits, ships, near: near && !open ? { sys: near.sys, d: near.d, name: sysName(v, near.sys) } : null };
  }

  // ---------- where your miners are, and how to get one to a world ----------
  // Late in a game the station that reaches a world has often dropped its miners long ago, the 10 are all out, or the
  // miners are aboard another station. These say so, with the fixes, from the seat's own view.
  // turns until a station of yours moves (1 = your next turn), or 0 for the one acting now
  function turnsUntil(v, pid, sid) {
    const P = v.players[pid]; if (v.turn && v.turn.pid === pid && v.turn.sid === sid) return 0;
    const rel = P.relay; let k = 0;
    for (let i = 0; i < rel.length; i++) { const id = rel[(P.next + i) % rel.length]; if (!v.stations[id] || !v.stations[id].alive) continue; k++; if (id === sid) return k; }
    return null;
  }
  const whenText = t => (t === 0 ? 'now' : t === 1 ? 'next turn' : `in ${t} turns`);
  // every group of your miners: aboard a station or on a world
  function minerGroups(v, pid) {
    const out = [];
    for (const s of v.stations) if (s.alive && s.pid === pid && s.ships.min > 0) { const t = turnsUntil(v, pid, s.id); out.push({ kind: 'station', sid: s.id, name: s.name, n: s.ships.min, sys: s.sys, sysName: sysName(v, s.sys), turns: t, text: `${s.name}: ${plural(s.ships.min, 'miner', 'miners')} aboard, at ${sysName(v, s.sys)}, moves ${whenText(t)}` }); }
    for (const p of v.map.planets) { const q = v.pl[p.id]; if (!LF.isGround(p) || q.holder !== pid || !(q.min > 0)) continue; const ws = worldStatus(v, pid, p.id); const idle = ws.rate === 0; out.push({ kind: 'world', pl: p.id, name: p.name, n: q.min, sys: p.sys, sysName: sysName(v, p.sys), idle, text: `${p.name} (${sysName(v, p.sys)}): ${plural(q.min, 'miner', 'miners')}, ${ws.text || ''}`.replace(/, $/, '') }); }
    return out;
  }
  // can a station of yours reach a system on its next move? (1 lane: always, coasting if it must; 2 lanes: 3 fuel)
  function canReach(v, s, sys) { if (s.sys === sys) return false; const r = LF.reach(v, s.sys).find(o => o.to === sys); return !!r && (r.d === 1 || s.fuel >= LF.FUEL.two); }
  // the plan for putting miners on one world with the station s: { ok, aboard, want, cap, full, block, fixes: [{ k, text, ... }], text }
  function minerPlan(v, pid, plid, s) {
    const pl = v.map.planets[plid], q = v.pl[plid], P = v.players[pid], out = { ok: false, aboard: s ? s.ships.min : 0, fixes: [] };
    const total = LF.crew(v, pid, 'min'), cap = LF.CAPS.min; Object.assign(out, { total, cap, full: total >= cap });
    out.want = Math.max(1, (pl.site && !q.base ? LF.BASE.miners : 2) - (q.holder === pid ? q.min : 0));
    const own = ownerOf(q);
    if (!LF.isGround(pl)) out.block = 'Nobody lands on a station world.';
    else if (own != null && own !== pid) out.block = `${v.players[own].short} holds ${pl.name}: only troopers can land there (an invasion).`;
    else if (q.bugs == null) out.block = `${pl.name} is unscouted: land troopers first to find out what is there.`;
    else if (q.bugs > 0 || q.hive > 0) out.block = `Miners dig only where there are no bugs: ${pl.name} has ${plural(q.bugs, 'bug', 'bugs')}${q.hive > 0 ? ' and a hive mother' : ''}. Land troopers to clear it first.`;
    if (!s) { out.block = out.block || 'No station of yours is here.'; }
    if (out.block) { out.text = out.block; return out; }
    if (s.ships.min > 0) { out.ok = true; out.text = `${s.name} carries ${plural(s.ships.min, 'miner', 'miners')}: land ${Math.min(s.ships.min, out.want)} on ${pl.name}`; return out; }
    // no miners aboard: the fixes, best first
    const head = `${s.name} carries no miners`, acting = v.turn && v.turn.pid === pid && v.turn.sid === s.id && v.turn.step === 'act';
    // 1. pick some up from another world of yours in this system, now
    const here = ground(v, s.sys).filter(p => p.id !== plid && v.pl[p.id].holder === pid && v.pl[p.id].min > 0 && !v.pl[p.id].base)
      .map(p => ({ p, ws: worldStatus(v, pid, p.id) })).sort((a, b) => a.ws.rate - b.ws.rate || (a.p.rich || 0) - (b.p.rich || 0));
    // (miners that are digging are worth moving only when nothing better is on offer: that fix goes last, with its cost)
    if (acting && here.length) { const h = here[0], n = Math.min(v.pl[h.p.id].min, out.want); (h.ws.rate === 0 ? out.fixes : (out.later = [])).push({ k: 'pickhere', rate: h.ws.rate, pl: h.p.id, n, adv: `${s.name} has no miners: pick ${n} up from ${h.p.name} and land ${n === 1 ? 'it' : 'them'} on ${pl.name}`, text: `Pick up ${plural(n, 'miner', 'miners')} from ${h.p.name} (this system${h.ws.rate === 0 ? ', not digging' : `, digging +${h.ws.rate} there`}), then land ${n === 1 ? 'it' : 'them'} here` }); }
    // 2. buy here, at the Core or your base
    const y = shipyard(v, pid, s), ym = y.ships.find(x => x.k === 'min');
    if (y.open && !ym.err) out.fixes.push({ k: 'buy', n: Math.min(out.want, Math.floor(P.credits / LF.SHIPS.min.cost), cap - total, y.room), adv: `${s.name} has no miners: buy one here (${LF.SHIPS.min.cost} ₵) for ${pl.name}`, text: `Buy a miner here at ${y.where} (${LF.SHIPS.min.cost} ₵ each, you have ${P.credits} ₵)` });
    // 3. another station of yours carries miners
    const carriers = minerGroups(v, pid).filter(g => g.kind === 'station' && g.sid !== s.id).sort((a, b) => (a.turns == null ? 99 : a.turns) - (b.turns == null ? 99 : b.turns));
    for (const c of carriers.slice(0, 2)) { const st2 = v.stations[c.sid], d = sysDist(v, st2.sys, pl.sys), reach = canReach(v, st2, pl.sys);
      out.fixes.push({ k: 'station', sid: c.sid, n: c.n, adv: `${s.name} has no miners: ${c.name} has ${c.n} and moves ${whenText(c.turns)}${reach ? `, ${plural(d, 'lane', 'lanes')} from ${pl.name}` : ''}`, text: `${c.name} carries ${plural(c.n, 'miner', 'miners')} and moves ${whenText(c.turns)}: ${reach ? `it can jump to ${sysName(v, pl.sys)} on that turn` : st2.sys === pl.sys ? `it is in ${sysName(v, pl.sys)} now but must jump on first, then come back` : `${sysName(v, pl.sys)} is ${plural(d, 'jump', 'jumps')} from it`}` }); }
    // 4. all ten are out: move some
    if (out.full) { const idle = minerGroups(v, pid).filter(g => g.kind === 'world' && g.pl !== plid).sort((a, b) => (b.idle ? 1 : 0) - (a.idle ? 1 : 0))[0];
      out.fixes.push({ k: 'full', pl: idle && idle.pl, adv: `All ${cap} miners are out: pick some up${idle ? ` from ${idle.name}` : ''} to move them to ${pl.name}`, text: `All ${cap} of your miners are out (${total}/${cap}): you can't buy more. Pick some up${idle ? ` from ${idle.name}${idle.idle ? ', where they aren\'t digging' : ''},` : ''} and bring them here` }); }
    else if (!(y.open && !ym.err)) { const near = y.near || (y.open ? null : nearest(v, s.sys, yardSystems(v, pid)));
      out.fixes.push({ k: 'yard', sys: near && near.sys, adv: `${s.name} has no miners for ${pl.name}: buy some at ${near ? sysName(v, near.sys) : 'the Core'} or a base`, text: y.open && ym.err ? `The shipyard here can't sell you one: ${ym.err}` : `Buy miners at ${near ? `${near.sys === 0 ? 'the Core' : sysName(v, near.sys)}, ${plural(near.d, 'jump', 'jumps')} away,` : 'the Core'} or at one of your bases (${LF.SHIPS.min.cost} ₵ each)` }); }
    if (out.later) { out.fixes.push(...out.later); delete out.later; }
    out.text = `${head}. ${out.fixes.length ? out.fixes[0].text : ''}`.trim();
    return out;
  }

  // ---------- what to do next ----------
  // Returns advice items { k, text, pl?, sys?, tab? }, the most useful first. Uses only the seat's view.
  function advice(v, pid) {
    const out = [], P = v.players[pid]; if (!P || P.out || v.phase !== 'play') return out;
    const add = (pri, k, text, extra) => out.push(Object.assign({ pri, k, text }, extra || {}));
    const myTurn = v.turn && v.turn.pid === pid, s = myTurn && v.turn.sid != null ? v.stations[v.turn.sid] : null;
    // worlds of mine anywhere: miners without troopers
    const unguarded = v.map.planets.filter(p => LF.isGround(p) && v.pl[p.id].holder === pid && v.pl[p.id].min > 0 && v.pl[p.id].trp <= 0);
    if (!myTurn) {
      for (const p of unguarded.slice(0, 1)) add(60, 'guard', `Your miners on ${p.name} are unguarded: bring troopers`, { pl: p.id });
      // while you wait: plan your next station's jump (LF 'plan'; your own plan is the only one your view holds)
      const nx = LF.nextStation(v, pid), pl = v.plans && v.plans[pid];
      if (nx && !pl) add(45, 'plan', `You can plan ${nx.name}'s next jump now, before your turn`, { sid: nx.id });
      else if (nx && pl) add(15, 'plan', `Planned: ${nx.name} jumps to ${sysName(v, pl.to)} on your turn (tap to change)`, { sid: nx.id });
      return sortA(out);
    }
    if (!s) { add(90, 'rebuild', P.credits >= LF.REBUILD ? `No station flies: commission one at a base (${LF.REBUILD} ₵)` : `No station flies: a new one costs ${LF.REBUILD} ₵ at a base`); return sortA(out); }
    if (v.turn.step === 'jump') {
      const opts = LF.reach(v, s.sys).map(o => ({ o, cost: o.d === 1 ? LF.FUEL.one : LF.FUEL.two })).filter(x => s.fuel >= x.cost || x.o.d === 1);
      const fuelAt = id => id === 0 || v.map.systems[id].port || LF.myBaseIn(v, pid, id) || ground(v, id).some(p => LF.baseLive(v.pl[p.id]) && v.pl[p.id].base.owner != null);
      if (s.fuel <= 1) { const f = opts.find(x => fuelAt(x.o.to)); add(95, 'fuel', f ? `Low fuel (${s.fuel}): jump to ${sysName(v, f.o.to)} to refuel` : 'Low fuel: refuel at a base, port or the Core', { sys: f && f.o.to }); }
      let best = null; for (const x of opts) { const ore = ground(v, x.o.to).reduce((n, p) => n + (v.pl[p.id].holder === pid ? v.pl[p.id].ore || 0 : 0), 0); if (ore > 0 && (!best || ore > best.ore)) best = { ore, to: x.o.to }; }
      if (best) add(80, 'collect', `Jump to ${sysName(v, best.to)}: ${best.ore} ore waiting on your worlds`, { sys: best.to });
      if (s.cargo > 0) { const sell = opts.find(x => canSellIn(v, pid, x.o.to)); if (sell) add(70, 'sell', `Jump to ${sysName(v, sell.o.to)} to sell ${s.cargo} ore`, { sys: sell.o.to }); }
      const g = unguarded.find(p => opts.some(x => x.o.to === p.sys)); if (g && s.ships.trp > 0) add(75, 'guard', `Your miners on ${g.name} are unguarded: jump there and land troopers`, { sys: g.sys, pl: g.id });
      add(10, 'jump', `${s.name} must jump: tap a gold ring on the map`);
      return sortA(out);
    }
    // acting in a system
    const here = ground(v, s.sys);
    for (const p of here) {
      const q = v.pl[p.id], own = ownerOf(q), mineW = q.holder === pid;
      if (mineW && q.min > 0 && q.trp <= 0) add(s.ships.trp > 0 ? 92 : 50, 'guard', s.ships.trp > 0 ? `Your miners on ${p.name} are unguarded: land troopers` : `Your miners on ${p.name} are unguarded: pick them up or bring troopers`, { pl: p.id, tab: 'worlds' });
      if (p.site && !q.base) {
        const c = baseChecklist(v, pid, p.id, s);
        if (c.ok) add(90, 'base', `${p.name} has ${(q.ore || 0) + s.cargo} ore and ${q.min} miners: build a base (${LF.BASE.cost} ₵)`, { pl: p.id, tab: 'worlds' });
        else if (mineW && !c.missing.includes('bugs')) {
          const m = c.missing;
          if (m.length === 1 && m[0] === 'miners' && s.ships.min > 0) add(84, 'miners', `${p.name} needs ${LF.BASE.miners - q.min} more miner${LF.BASE.miners - q.min === 1 ? '' : 's'} for a base: land ${Math.min(s.ships.min, LF.BASE.miners - q.min)}`, { pl: p.id, tab: 'worlds' });
          else if (m.length === 1 && m[0] === 'credits') add(55, 'credits', `${p.name} is ready for a base but you need ${LF.BASE.cost} ₵ (you have ${P.credits})`, { pl: p.id });
          else if (m.length === 1 && m[0] === 'ore') { const ws = worldStatus(v, pid, p.id); add(40, 'ore', `${p.name} needs ${LF.BASE.ore - (q.ore || 0) - s.cargo} more ore for a base${ws.rate ? `: it digs +${ws.rate} a round` : ''}`, { pl: p.id }); }
        }
      }
      if (own === pid || own == null) {
        if (q.bugs === 0 && !(q.hive > 0) && s.ships.min > 0 && (!mineW || q.min < LF.BASE.miners) && (p.site || (p.rich || 0) >= 2)) {
          const n = Math.min(s.ships.min, LF.BASE.miners - (mineW ? q.min : 0)), guard = !(mineW && q.trp > 0) && s.ships.trp > 0;
          add(70 + (p.rich || 0) * 2 + (p.site ? 3 : 0), 'land', `${p.name} is clear: land ${n} miner${n === 1 ? '' : 's'}${guard ? ' and a trooper company to guard them' : ''}`, { pl: p.id, tab: 'worlds' });
        } else if (q.bugs === 0 && !(q.hive > 0) && !s.ships.min && !q.base && (mineW ? q.min < LF.BASE.miners : p.site) && (p.site || (p.rich || 0) >= 2)) {
          // the world wants miners but this station has none: say so, and the best fix
          const mp = minerPlan(v, pid, p.id, s), f = mp.fixes[0];
          if (f) add(64 + (p.rich || 0) * 2 + (p.site ? 3 : 0) + (mineW ? 4 : 0), 'nominers', f.adv, Object.assign({ pl: f.k === 'pickhere' ? f.pl : p.id, fix: f.k, target: p.id }, f.k === 'buy' ? { tab: 'yard' } : f.k === 'station' ? { sid: f.sid } : f.k === 'pickhere' ? { n: f.n } : {}));
        } else if ((q.bugs > 0 || q.hive > 0) && s.ships.trp > 0 && !(q.hive > 0 && q.trp + s.ships.trp < 3)) {
          const need = Math.max(1, Math.ceil(q.bugs / 4));
          add(60 + (p.rich || 0) * 2 + (p.site ? 3 : 0) - Math.min(20, q.bugs), 'clear', `${p.name} has ${plural(q.bugs, 'bug', 'bugs')}${q.hive > 0 ? ' and a hive mother' : ''}: land ${Math.min(s.ships.trp, need)}+ trooper compan${need === 1 ? 'y' : 'ies'} to clear it`, { pl: p.id, tab: 'worlds' });
        } else if (q.bugs == null && s.ships.trp > 0) add(30, 'scout', `${p.name} is unscouted: land troopers to find out, or probe with a scout`, { pl: p.id, tab: 'worlds' });
      }
    }
    // fuel
    const fq = LF.refuelQuote(v, s);
    if (s.fuel <= 2) { if (fq && P.credits >= fq.cost) add(s.fuel <= 1 ? 94 : 66, 'fuel', `Low fuel (${s.fuel}): refuel here${fq.cost ? ` (${fq.cost} ₵)` : ' (free)'}`, { tab: 'station' }); else add(s.fuel <= 1 ? 88 : 45, 'fuel', 'Low fuel: refuel at a base, port or the Core'); }
    // the shipyard
    const y = shipyard(v, pid, s);
    if (y.open && P.credits >= LF.SHIPS.min.cost && y.room > 0) {
      const wantMin = y.caps.min[0] < y.caps.min[1] && s.ships.min < 2, wantTrp = y.caps.trp[0] < y.caps.trp[1] && s.ships.trp < 2;
      add(wantMin || wantTrp ? 58 : 35, 'buy', `Shipyard here: ${wantMin && wantTrp ? 'buy miners and troopers' : wantMin ? 'buy miners' : wantTrp ? 'buy troopers' : 'buy ships'} (🛒 Shipyard tab, ${P.credits} ₵)`, { tab: 'yard' });
    }
    // cargo
    if (s.cargo > 0 && !canSellIn(v, pid, s.sys)) { const n = nearest(v, s.sys, sellSystems(v, pid)); add(25, 'sell', `Cargo ${s.cargo} ore: it sells at your base, a trade port or the Core${n ? ` (${sysName(v, n.sys)}, ${plural(n.d, 'jump', 'jumps')})` : ''}`); }
    // elsewhere
    for (const p of unguarded.filter(p => p.sys !== s.sys).slice(0, 1)) add(20, 'guard', `Your miners on ${p.name} are unguarded: send troopers`, { pl: p.id });
    // the next station
    const rel = P.relay.filter(id => v.stations[id].alive), nx = rel.length > 1 ? v.stations[P.relay[P.next % P.relay.length]] : null;
    add(5, 'end', `Done here? End turn${nx && nx.id !== s.id ? `: ${nx.name} moves next` : ''}`);
    return sortA(out);
  }
  const sortA = a => a.sort((x, y) => y.pri - x.pri);

  // ---------- while you were away ----------
  // fxs: the events since your last turn (from the view's fx queue). Returns short lines, most important first.
  function away(fxs, v, pid) {
    const L = [], pn = id => v.map.planets[id].name, P = v.players;
    let dug = 0; const dugAt = {}; let tax = 0, tolls = 0; const tollBy = {};
    for (const f of fxs) {
      if (f.kind === 'round') { for (const m of f.mined || []) if (m.pid === pid) { dug += m.ore; dugAt[m.pl] = (dugAt[m.pl] || 0) + m.ore; } if (f.tax && f.tax[pid]) tax += f.tax[pid]; }
      else if (f.kind === 'refuel' && f.to === pid && f.pid !== pid) { tolls += f.cost; tollBy[P[f.pid].short] = (tollBy[P[f.pid].short] || 0) + f.cost; }
      else if (f.kind === 'collect' && f.pid === pid && f.ore) L.push([8, `⛏ ${v.stations[f.sid].name} lifted ${f.ore} ore at ${v.map.systems[f.sys != null ? f.sys : v.stations[f.sid].sys].name}`]);
      else if (f.kind === 'sell' && f.pid === pid && f.ore) L.push([8, `💰 ${v.stations[f.sid].name} sold ${f.ore} ore: +${f.ore} ₵`]);
      else if (f.kind === 'wiped' && f.pid === pid) L.push([10, `🪲 Bugs wiped out ${[f.min ? plural(f.min, 'miner', 'miners') : '', f.trp ? plural(f.trp, 'trooper company', 'trooper companies') : ''].filter(Boolean).join(' and ')} on ${pn(f.pl)}`]);
      else if (f.kind === 'baselost' && f.pid === pid) L.push([10, `👑 A hive mother destroyed your base on ${pn(f.pl)}`]);
      else if (f.kind === 'suppress' && f.pid === pid) L.push([9, `🪲 Bugs on ${pn(f.pl)}: your base is suppressed until troopers clear them`]);
      else if (f.kind === 'swarm' && f.pid === pid) L.push([9, `🦟 A swarm hit you in ${v.map.systems[f.sys].name}: ${plural(f.res.lost, 'ship', 'ships')} lost`]);
      else if (f.kind === 'space' && f.def === pid) L.push([9, `⚔ ${P[f.pid].short} attacked you in ${v.map.systems[f.sys].name}: ${f.res.dDead.length ? 'you lost a station' : f.res.aDead ? 'their attacker was destroyed' : 'both sides pulled back'}`]);
      else if (f.kind === 'invade' && f.def === pid) L.push([9, `🪖 ${P[f.pid].short} invaded ${pn(f.pl)}: ${f.res.won ? 'they took it' : 'you held it'}`]);
      else if (f.kind === 'ground' && f.pid === pid && f.why !== 'land') L.push([7, `🪖 New bugs on ${pn(f.pl)}: your troopers ${f.res.cleared ? 'cleared them' : f.after.trp > 0 ? 'are holding' : 'were overrun'}`]);
    }
    if (dug) L.push([6, `⛏ Your miners dug ${dug} ore (${Object.keys(dugAt).map(id => `${pn(+id)} +${dugAt[id]}`).join(', ')}): your next station into each system lifts it`]);
    if (tax) L.push([5, `🏠 Your bases paid ${tax} ₵`]);
    if (tolls) L.push([5, `⛽ Rivals paid you ${tolls} ₵ to refuel (${Object.keys(tollBy).map(k => `${k} ${tollBy[k]}`).join(', ')})`]);
    return L.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- the guided first game ----------
  // target: a CSS selector to highlight (the first match that is on screen), or null; wait: the step moves on by itself
  // when the game reaches it ('act': the station has jumped)
  const TOUR = [
    { id: 'relay', title: 'Your relay', target: '#relay', text: 'You run four battle stations ①②③④. Each turn only the <b>next one in line</b> moves, and it <b>must jump</b>. The other three hold where they are until their turn comes round.' },
    { id: 'jump', title: 'Jump', target: '.jumps', wait: 'act', text: 'Tap a <b>gold-ringed system</b> on the map or a button below. One lane costs 1 fuel, two lanes 3. The station then works in the system it reaches. Try it now.' },
    { id: 'troops', title: 'Clear the bugs', target: '#panel .prow .btn.go', text: 'Tap <b>⬇ Land</b> on a world with bugs 🪲 and send <b>troopers</b> 🪖. They fight at once, helped by your gunships overhead. Cards keep adding bugs, so leave troopers on worlds you keep.' },
    { id: 'miners', title: 'Land miners', target: '#coachLine', text: 'Miners ⛏ dig only on a world <b>you hold</b> with <b>no bugs</b>. Land them with troopers: bugs that reach miners with no troopers wipe them out. The 💡 line suggests a good next move.' },
    { id: 'ore', title: 'Ore comes up by itself', target: '#statCargo', text: 'At round end each miner adds the world\'s <b>richness (1 to 3)</b> to its stockpile (the ⛏ tag on the map). The <b>next of your stations to jump in lifts it</b>: 6 ore, +8 a freighter. <b>CARGO</b> ticks up; it sells for 1 ₵ an ore at your base, a trade port or the Core.' },
    { id: 'base', title: 'Build a base', target: '#panel .chk, #panel [data-base]', text: 'A base needs a <b>site</b>, <b>no bugs</b>, the world <b>held</b>, <b>2 miners</b>, <b>8 ore</b> (stockpile + cargo) and <b>6 ₵</b>: the 🏗 Base button ticks each off. It pays 2 ₵ a round, sells you ships and fuel, and charges rivals who refuel there.' },
    { id: 'buy', title: 'Buy ships', target: '#dtabs [data-tab=yard]', text: 'Ships are sold at the <b>Core</b> (Meridian Yards) or <b>your bases</b>, in the 🛒 Shipyard tab. Trade ports sell only fuel. You may have 10 trooper companies and 10 miners at most; you start with 8 of each.' },
    { id: 'swarm', title: 'The Swarm, and winning', target: '#statSwarm', text: 'A card on a full world raises a <b>hive mother</b> 👑; a card on a hive is an <b>outbreak</b> that spreads. Fill the outbreak meter and the Reach falls. <b>The richest fleet</b> after the last round wins. Replay this tour from the ☰ menu.' }
  ];

  const LFHelp = { minerPlan, minerGroups, turnsUntil, worldStatus, baseChecklist, shipyard, advice, away, sysDist, yardSystems, sellSystems, TOUR, ownerOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = LFHelp; else root.LFHelp = LFHelp;
})(typeof window !== 'undefined' ? window : globalThis);
