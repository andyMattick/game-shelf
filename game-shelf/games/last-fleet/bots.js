/* Last Fleet: the bots. Six hidden personalities (LF.PERSONAS). A bot only ever reads LF.view(st, pid): unscouted
 * worlds stay unknown, rivals' cargo, the traitor and the deck stay hidden. Its "dice" are a hash of what it can see,
 * so the same view gives the same move on every screen. botAction(st, pid) returns one action at a time: the jump,
 * then each thing it does in the system, then { t: 'end' }. */
(function (root) {
  'use strict';
  const LF = root.LF || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const P = {
    prospector: { atk: 2.0, invade: 0, minersPer: 3, defs: 1, warship: 'gun', clearRisk: 1.1, explore: 1.2, upg: 'armour', stance: 'balanced', base: 1.6, raid: 0 },
    warlord: { atk: 1.15, invade: 1.6, minersPer: 2, defs: 1, warship: 'des', clearRisk: 1.2, explore: 0.8, upg: 'weapons', stance: 'aggressive', base: 1.0, raid: 0.3 },
    exterminator: { atk: 1.8, invade: 0, minersPer: 2, defs: 1, warship: 'car', clearRisk: 0.9, explore: 1.0, upg: 'armour', stance: 'balanced', base: 1.0, raid: 1 },
    tollkeeper: { atk: 1.8, invade: 0, minersPer: 3, defs: 1, warship: 'gun', clearRisk: 1.1, explore: 1.0, upg: 'weapons', stance: 'balanced', base: 1.9, raid: 0 },
    raider: { atk: 1.8, invade: 1.7, minersPer: 2, defs: 0, warship: 'gun', clearRisk: 1.2, explore: 1.0, upg: 'weapons', stance: 'aggressive', base: 0.9, raid: 0.3, soft: true },
    warden: { atk: 1.8, invade: 0, minersPer: 3, defs: 2, warship: 'des', clearRisk: 1.2, explore: 0.9, upg: 'armour', stance: 'guarded', base: 1.5, raid: 0 }
  };
  const PARAMS = k => P[k] || P.prospector;
  // deterministic dice from what the bot can see
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // v.v less the plan edits (st.pv): a waiting player planning ahead never changes what a bot does
  function dice(v, pid, salt) { const s = v.stations[v.turn.sid]; return (hashStr(`${v.gid}|${v.v - (v.pv || 0)}|${pid}|${v.round}|${s ? s.id + ':' + s.sys : '-'}|${salt}`) % 10000) / 10000; }

  // strength of a side as a bot reckons it (attack plus a share of hull)
  function sideStrength(v, units) { let a = 0, h = 0; for (const u of units) { const t = u.t; const atk = t === 'station' ? LF.STATION.atk : t === 'dgun' ? LF.DEFS.gun.atk : t === 'dplat' ? LF.DEFS.plat.atk : (LF.SHIPS[t] ? LF.SHIPS[t].atk : 0); a += atk; h += u.hp; } return a * 1.0 + h * 0.35; }
  function stationUnits(s) { const u = [{ t: 'station', hp: s.hull }]; for (const k of LF.SHIP_KEYS) for (let i = 0; i < s.ships[k]; i++) u.push({ t: k, hp: LF.SHIPS[k].hull }); return u; }
  function enemySide(v, pid, sys, onlyWorld) {
    const u = []; if (onlyWorld == null) for (const s of v.stations) if (s.alive && s.pid === pid && s.sys === sys) u.push(...stationUnits(s));
    for (const pl of LF.planetsIn(v, sys)) { if (onlyWorld != null && pl.id !== onlyWorld) continue; const q = v.pl[pl.id]; const own = q.holder != null ? q.holder : q.base && q.base.owner; if (own !== pid) continue; for (let i = 0; i < q.pik; i++) u.push({ t: 'pik', hp: 3 }); if (q.base) { for (let i = 0; i < q.base.def.gun; i++) u.push({ t: 'dgun', hp: 3 }); for (let i = 0; i < q.base.def.plat; i++) u.push({ t: 'dplat', hp: 6 }); } }
    let extra = 0; for (const pl of LF.planetsIn(v, sys)) { const b = v.pl[pl.id].base; if (b && b.owner === pid) extra += b.def.sil * 4 + b.def.shd * 4 + b.def.mine * 2; }
    return sideStrength(v, u) + extra;
  }
  const known = (v, id) => v.pl[id].bugs != null;
  const ownerOf = q => (q.holder != null ? q.holder : q.base ? q.base.owner : null);
  // troopers needed to clear a world with good odds
  // the expected course of a surface battle (the engine's average rolls), to size a landing
  function expectFight(n, pow, air, bugs, hive, order) {
    let t = n, b = bugs, h = hive;
    for (let r = 0; r < 4 && t > 0 && (b > 0 || h > 0); r++) {
      const bomb = order === 'raid' && h > 0 ? air : 0; let d = (t * pow + air - bomb) * 0.4; const bd = (b * 0.275 + (h > 0 ? LF.HIVE_ATK : 0)) * (order === 'raid' ? 1.2 : 1);
      if (bomb) h = Math.max(0, h - bomb * 0.45);
      if (order === 'raid' && h > 0) { const x = Math.min(h, d / 2); h -= x; d -= x; }
      const k = Math.min(b, d); b -= k; d -= k; if (d > 0 && h > 0) h = Math.max(0, h - d);
      t -= bd / 4;
    }
    return { win: b <= 0.01 && h <= 0.01, left: t };
  }
  function troopsFor(v, pid, sys, bugs, hive, risk) {
    const pow = LF.trooperPower(v, pid), air = LF.airSupport(v, pid, sys);
    for (let n = 1; n <= 10; n++) { const e = expectFight(n, pow, air, bugs * risk, hive * risk, hive ? 'raid' : 'clear'); if (e.win && e.left >= 1) return n; }
    return 99;
  }
  // how dangerous a world is to leave alone (Pandemic's outbreak pressure): hives break out, level-3 worlds grow hives
  function threat(v, id) { const q = v.pl[id]; if (q.bugs == null) return 0; const lv = LF.level(q); return (q.hive > 0 ? 14 : 0) + (lv >= 3 ? 7 : lv === 2 ? 3 : lv === 1 ? 1 : 0) + (v.discard.includes(id) ? -1 : 0); }
  function botAction(st, pid) {
    const v = LF.view(st, pid); let a = decide(v, pid);
    if (a && a.t === 'buy') { const b = batchBuy(v, pid, a); if (!LF.check(st, pid, b)) a = b; }
    if (a && !LF.check(st, pid, a)) return a;
    // never stall: whatever the plan, fall back to something legal
    const L = LF.legal(st, pid); return L.find(x => x.t === 'end') || L.find(x => x.t === 'jump') || L.find(x => x.t === 'coast') || L[0] || { t: 'end' };
  }
  // one order for one decision (the Tempo pass, Dec 4, 2026): when the bot would buy the same ship again and again, it
  // buys them in one go (one beat, "+3 troop carriers"). Ask decide() again on the view as it would be after each buy,
  // and stop as soon as it would do anything else, so it buys exactly what it would have bought one at a time.
  function batchBuy(v, pid, a) {
    let n = 1, w = v;
    while (n < 6) {
      w = JSON.parse(JSON.stringify(w)); const s = w.stations[w.turn.sid];
      w.players[pid].credits -= LF.SHIPS[a.ship].cost; s.ships[a.ship] += 1; w.v += 1;
      const b = decide(w, pid); if (!b || b.t !== 'buy' || b.ship !== a.ship) break; n++;
    }
    return n > 1 ? { t: 'buy', ship: a.ship, n } : a;
  }
  function decide(v, pid) {
    const me = v.players[pid], s = v.turn.sid != null ? v.stations[v.turn.sid] : null, K = PARAMS(me.persona);
    const ok = a => !LF.check(v, pid, a);
    if (!s) { // no station this turn: commission one if we can
      if (me.credits >= LF.REBUILD) { const b = v.pl.find(q => q.base && q.base.owner === pid); if (b && ok({ t: 'rebuild', planet: b.id })) return { t: 'rebuild', planet: b.id }; }
      return { t: 'end' };
    }
    if (v.turn.step === 'jump') return jumpPlan(v, pid, s, K);
    const sys = s.sys, here = LF.planetsIn(v, sys).filter(LF.isGround);
    // 1. the traitor stirs the nest on a rival's world (or a world nobody holds)
    if (me.traitor && !v.turn.stirred) {
      const t = here.filter(p => { const q = v.pl[p.id]; return ownerOf(q) !== pid; }).sort((x, y) => scoreStir(v, pid, y) - scoreStir(v, pid, x))[0];
      if (t && dice(v, pid, 'stir') < 0.85) return { t: 'stir', planet: t.id };
    }
    // 2. fuel and repairs
    const fq = LF.refuelQuote(v, s);
    if (fq && (fq.cost === 0 || (s.fuel <= 2 && me.credits >= fq.cost) || (s.fuel <= 3 && me.credits >= fq.cost + 8)) && ok({ t: 'refuel' })) return { t: 'refuel' };
    const rq = LF.repairQuote(v, s);
    if (rq && s.hull <= 12 && (rq.cost === 0 || me.credits >= 10) && ok({ t: 'repair' })) return { t: 'repair' };
    // 3. attack a weaker rival station here
    if (!v.turn.attacked) {
      const mine = sideStrength(v, stationUnits(s));
      let best = null;
      for (const T of v.stations) {
        if (!T.alive || T.sys !== sys || T.pid === pid) continue;
        const theirs = enemySide(v, T.pid, sys), soft = LF.SOFT.reduce((n, k) => n + T.ships[k], 0);
        let ratio = mine / Math.max(1, theirs); if (K.soft) ratio *= 1 + soft * 0.02;
        if (me.traitor) ratio *= 0.9;
        if (ratio >= K.atk && (!best || ratio > best.ratio)) best = { T, ratio };
      }
      if (best && dice(v, pid, 'atk') < 0.9) return { t: 'attack', station: best.T.id, stance: best.ratio > 2 ? 'aggressive' : K.stance === 'guarded' ? 'balanced' : K.stance, aim: K.soft ? 'soft' : best.ratio > 2.2 ? 'hull' : 'war' };
      // a raid on a rival's guarded world we mean to take
      if (K.invade) for (const p of here) {
        const q = v.pl[p.id], own = ownerOf(q); if (own == null || own === pid) continue;
        const g = LF.unitsOfWorld(v, p.id); if (!g.length) continue;
        if (!(q.base || q.min > 0)) continue;
        const ratio = mine / Math.max(1, enemySide(v, own, sys, p.id)); if (ratio >= K.atk * 1.2 && s.ships.trp >= 2) return { t: 'attack', planet: p.id, stance: 'aggressive', aim: 'war' };
      }
    }
    // 4. invade a rival's unguarded world
    if (K.invade && !v.turn.invaded && s.ships.trp > 0) {
      for (const p of here) {
        const q = v.pl[p.id], own = ownerOf(q); if (own == null || own === pid) continue;
        if (q.pik > 0 || (q.base && (q.base.def.gun > 0 || q.base.def.plat > 0))) continue;
        if (!(q.base || q.min > 0 || q.ore > 4)) continue;
        const dpow = q.trp * LF.trooperPower(v, own) + (q.base ? 4 + q.base.def.sil * 2 + 6 : 0);
        const n = Math.min(s.ships.trp, Math.ceil((dpow * K.invade + 2) / LF.trooperPower(v, pid)));
        if (n * LF.trooperPower(v, pid) + LF.airSupport(v, pid, sys) >= dpow * K.invade) return { t: 'drop', planet: p.id, ships: { trp: n }, order: 'clear' };
      }
    }
    // 5. build a base
    for (const p of here) if (ok({ t: 'base', planet: p.id })) return { t: 'base', planet: p.id };
    // 6. pick up troopers that have nothing to guard (a cleared world with no miners and no base)
    for (const p of here) {
      const q = v.pl[p.id]; if (q.holder !== pid || q.trp <= 0) continue;
      if (q.bugs === 0 && q.hive === 0 && q.min === 0 && !q.base && (p.rich || 0) <= 1 && LF.sumShips(s.ships) < LF.STATION.cap) return { t: 'lift', planet: p.id, ships: { trp: q.trp } };
      // too many troopers on a quiet mining world: keep 1 (2 on rich worlds late on)
      const keep = v.E >= 2 || (p.rich || 0) >= 3 ? 2 : 1;
      if (q.bugs === 0 && q.hive === 0 && q.trp > keep + 1 && LF.sumShips(s.ships) < LF.STATION.cap) return { t: 'lift', planet: p.id, ships: { trp: q.trp - keep } };
    }
    // 7. land troopers to clear the best world here (or to back up one of ours)
    if (s.ships.trp > 0) {
      let best = null;
      for (const p of here) {
        const q = v.pl[p.id], own = ownerOf(q); if (own != null && own !== pid) continue;
        let n, val;
        if (known(v, p.id)) {
          if (q.bugs === 0 && q.hive === 0) { if (q.holder === pid && q.trp === 0 && q.min > 0) { n = 1; val = 6 + p.rich * 2; } else if (q.holder !== pid && p.site && (p.rich || 0) >= 2 && s.ships.min > 0) { n = 1; val = 4 + p.rich * 2; } else continue; }
          else { n = troopsFor(v, pid, sys, q.bugs, q.hive, K.clearRisk) - (q.holder === pid ? q.trp : 0); n = Math.max(1, n); val = (p.rich || 1) * 3 + (p.site ? 4 : 0) + threat(v, p.id) * (0.8 + 0.5 * K.raid) - q.bugs * 0.25 + (q.holder === pid ? 5 : 0) + (q.base && q.base.owner === pid ? 8 : 0); }
        } else { if (s.ships.trp < 3 || s.ships.sct > 0) continue; n = 2; val = 3 * K.explore; }
        if (n > s.ships.trp) continue;
        const sc = val - n * 0.8 + dice(v, pid, 'cl' + p.id) * 1.5; if (sc > 2 && (!best || sc > best.sc)) best = { p, n, sc, hive: q.hive };
      }
      if (best) return { t: 'drop', planet: best.p.id, ships: { trp: best.n }, order: best.hive ? 'raid' : 'clear' };
    }
    // 8. land miners on our cleared, guarded worlds
    if (s.ships.min > 0) {
      let best = null;
      for (const p of here) {
        const q = v.pl[p.id]; if (q.holder !== pid || !known(v, p.id) || q.bugs > 0 || q.hive > 0) continue;
        if (q.trp <= 0 && !(q.base && me.persona === 'prospector')) continue;
        const want = (p.rich >= 3 ? K.minersPer + 1 : K.minersPer) + (p.site && !q.base ? 0 : -1); if (q.min >= Math.max(1, want)) continue;
        const sc = p.rich * 3 + (p.site && !q.base ? 3 : 0) - q.min; if (!best || sc > best.sc) best = { p, n: Math.min(s.ships.min, Math.max(1, want) - q.min), sc };
      }
      if (best) return { t: 'drop', planet: best.p.id, ships: { min: best.n }, order: 'clear' };
    }
    // 9. pickets to guard a base (wardens and tollkeepers), defences, upgrades
    if (s.ships.pik > 0 && K.defs >= 3) for (const p of here) { const q = v.pl[p.id]; if (q.holder === pid && q.base && q.pik < 2) return { t: 'drop', planet: p.id, ships: { pik: 1 }, order: 'clear' }; }
    for (const p of here) {
      const q = v.pl[p.id]; if (!q.base || q.base.owner !== pid) continue;
      if (LF.defCount(q.base) < K.defs) { const order = K.defs >= 4 ? ['shd', 'gun', 'plat', 'sil', 'mine'] : ['gun', 'mine', 'sil', 'shd', 'plat']; const k = order[LF.defCount(q.base) % order.length]; if (me.credits >= LF.DEFS[k].cost + 8 && ok({ t: 'def', planet: p.id, kind: k })) return { t: 'def', planet: p.id, kind: k }; }
    }
    for (const k of [K.upg, K.upg === 'weapons' ? 'armour' : 'weapons']) { const lv = me[k]; if (lv < 2 && me.credits >= LF.UPG[k][lv] + 12 + lv * 6 && ok({ t: 'upgrade', kind: k })) return { t: 'upgrade', kind: k }; }
    // 10. buy at a yard
    if (LF.hasYard(v, pid, sys)) {
      const room = LF.STATION.cap - LF.sumShips(s.ships), reserve = 8;
      const tryBuy = k => me.credits >= LF.SHIPS[k].cost + reserve && room > 0 && ok({ t: 'buy', ship: k, n: 1 }) ? { t: 'buy', ship: k, n: 1 } : null;
      const wants = [];
      if (s.ships.trp < 3 + (v.E >= 1 ? 2 : 0)) wants.push('trp'); if (s.ships.min < 2) wants.push('min'); if (s.ships.sct < 1) wants.push('sct'); if (s.ships.frt < 1) wants.push('frt');
      const war = s.ships.gun + s.ships.des + s.ships.car; if (war < 6 || (me.persona === 'warlord' && war < 9) || (me.credits > 40 && war < 10)) wants.push(K.warship);
      if (me.persona === 'warden' && s.ships.pik < 3) wants.push('pik');
      for (const k of wants) { const b = tryBuy(k); if (b) return b; }
    }
    // 11. probe next door if there is something to learn
    if (s.ships.sct > 0 && !v.turn.probed && s.fuel >= 3) {
      let best = null; for (const to of v.map.systems[sys].lanes) { const unk = v.map.systems[to].planets.filter(id => LF.isGround(v.map.planets[id]) && !known(v, id)).length; if (unk >= 2 && (!best || unk > best.unk)) best = { to, unk }; }
      if (best && dice(v, pid, 'probe') < 0.7) return { t: 'probe', to: best.to };
    }
    // 12. standing stance, a new station
    if (s.stance !== K.stance) return { t: 'stance', stance: K.stance };
    if (me.credits >= LF.REBUILD + 10 && me.relay.filter(id => v.stations[id].alive).length < 4) { const b = v.pl.find(q => q.base && q.base.owner === pid); if (b) return { t: 'rebuild', planet: b.id }; }
    return { t: 'end' };
  }
  function scoreStir(v, pid, p) { const q = v.pl[p.id]; let s = 0; if (q.holder != null && q.holder !== pid) s += 4 + q.min * 2 - q.trp * 1.5; if (q.base && q.base.owner !== pid) s += 3; return s; }

  // where to jump: the system with the most to do, as far as this seat can tell
  function jumpPlan(v, pid, s, K) {
    const me = v.players[pid], opts = LF.reach(v, s.sys), R = v.map.ringN;
    let best = null;
    for (const o of opts) {
      const cost = o.d === 1 ? LF.FUEL.one : LF.FUEL.two; if (s.fuel < cost) continue;
      const sc = scoreSystem(v, pid, s, o.to, K, s.fuel - cost) - (o.d === 2 ? 4 : 0) - (o.to === s.prev ? 6 : 0) + forward(v, s, o.to, R) + dice(v, pid, 'j' + o.to) * 2.5;
      if (!best || sc > best.sc) best = { to: o.to, sc };
    }
    if (best) return { t: 'jump', to: best.to };
    // out of fuel: coast to the system where fuel is cheapest to get
    const c = v.map.systems[s.sys].lanes.slice().sort((a, b) => fuelScore(v, pid, b) - fuelScore(v, pid, a))[0];
    return { t: 'coast', to: c };
  }
  // the relay runs one way round the ring: a small push forward
  function forward(v, s, to, R) { const a = v.map.systems[s.sys], b = v.map.systems[to]; if (a.core || b.core) return 0; const d = ((b.ring - a.ring) % R + R) % R; return d === 1 ? 2 : d === 2 ? 1 : 0; }
  function fuelScore(v, pid, sys) { if (LF.myBaseIn(v, pid, sys)) return 3; if (sys === 0 || v.map.systems[sys].port) return 2; if (LF.planetsIn(v, sys).some(p => v.pl[p.id].base && v.pl[p.id].base.owner != null)) return 1; return 0; }
  function scoreSystem(v, pid, s, sys, K, fuelLeft) {
    const me = v.players[pid], ps = LF.planetsIn(v, sys).filter(LF.isGround); let sc = 0;
    const troops = s.ships.trp, miners = s.ships.min;
    for (const p of ps) {
      const q = v.pl[p.id], own = ownerOf(q);
      if (q.holder === pid) {
        sc += Math.min(q.ore || 0, LF.liftCap(s)) * 0.9;
        if (p.site && !q.base && q.min >= 2 && (q.ore || 0) + s.cargo >= 6 && me.credits >= 6) sc += 12 * K.base;
        if ((q.bugs > 0 || q.hive > 0) && troops > 0) sc += 4 + threat(v, p.id) * 0.6 + (q.base ? 6 : 0);
        if (q.trp === 0 && q.min > 0 && troops > 0) sc += 4;
        if (q.bugs === 0 && q.min < 2 && miners > 0 && q.trp > 0) sc += 3 + (p.rich || 1);
      } else if (own == null) {
        if (q.bugs != null) { if ((q.bugs > 0 || q.hive > 0) && troops >= 2) sc += Math.max(0, (p.rich || 1) * 2 + (p.site ? 3 : 0) - q.bugs * 0.2 + threat(v, p.id) * (troops >= 4 ? 0.9 : 0.4)); else if (q.bugs === 0 && troops > 0 && miners > 0) sc += (p.rich || 1) * 2 + (p.site ? 3 : 0); }
        else sc += (s.ships.sct > 0 ? 2.2 : 0.8) * K.explore;
      } else if (K.invade && (q.base || q.min > 0) && troops >= 3) sc += 3;
    }
    if (fuelLeft <= 2) sc += fuelScore(v, pid, sys) * 5; else if (fuelLeft <= 3) sc += fuelScore(v, pid, sys) * 2;
    if (s.cargo >= 5 && (LF.myBaseIn(v, pid, sys) || sys === 0 || v.map.systems[sys].port)) sc += s.cargo * 0.8;
    if (LF.hasYard(v, pid, sys) && me.credits >= 18 && (troops < 2 || miners < 1 || s.ships.gun + s.ships.des + s.ships.car < 4)) sc += 6;
    if (LF.myBaseIn(v, pid, sys) && s.hull <= 10) sc += 6;
    const mine = sideStrength(v, stationUnits(s));
    for (const T of v.stations) if (T.alive && T.sys === sys && T.pid !== pid) { const r = mine / Math.max(1, enemySide(v, T.pid, sys)); if (r >= K.atk) sc += K.soft || K.atk < 1.5 ? 7 : 2; else if (r < 0.8) sc -= 6; }
    for (const p of ps) { const q = v.pl[p.id]; if (q.hive > 0 && mine < 30) sc -= 1.5; }
    return sc;
  }

  const Bots = { botAction, decide, PARAMS, dice };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bots; else root.LFBots = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
