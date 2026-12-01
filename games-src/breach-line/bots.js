/* Breach Line: the bots. They only ever see BL.view(state, seat): the Hive bot never sees the defenders' hands or the
 * decks' order; defender bots never see the Hive's hand, its raid defence or its evolution offers.
 * Each bot has a secret personality (state.players[i].persona), revealed when the game ends.
 * botAction(state, seat) returns one legal action (or null); call it again for the next one. */
(function (root) {
  'use strict';
  const BL = root.BL || (typeof require !== 'undefined' ? require('./engine.js') : null);
  const { DCARDS, dist, def, colOf } = BL;
  const NS = 6;
  // deterministic tie-break noise from the state version (no Math.random, so replays and tests agree)
  const hsh = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- reading the board ----------
  function urgency(v, m) {
    let u = [0.6, 1.3, 2.3, 3.6, 6][m.r];
    if (m.r === 3 && !v.walls[m.s]) u = 5.5;
    if (def(m).fly && m.r >= 1 && m.r < 4) u += 2.2 * (m.r >= 2 ? 1 : 0.5);
    if (m.kind === 'tumbler' && m.r >= 1) u += 1;
    if (m.kind === 'blister' && m.r >= 2 && v.walls[m.s]) u += 1.5;
    if (m.kind === 'spitter' && m.r >= 1 && m.r <= 2 && v.walls[m.s]) u += 1.4;
    if (m.r === 4 && !v.cities.some(Boolean)) u = 1;
    if (m.boss) u = u * 1.4 + 3 + m.power;
    if (!v.cities[m.s] && m.r >= 3) u *= 0.8;
    return u;
  }
  const killValue = (v, m) => urgency(v, m) * 2 + (m.boss ? 10 : 1);
  function dmgValue(v, m, d, viaCard) {
    if (viaCard && m.curled) return urgency(v, m) * 0.35;
    if (viaCard && m.boss && (BL.BOSS[m.kind].plated || m.power >= 3)) d = Math.min(d, 1);
    if (d >= m.hp) return killValue(v, m);
    return urgency(v, m) * d / m.hp * 1.2 + (m.boss ? d * 1.6 : 0);
  }
  const monById = (v, id) => v.mons.find(m => m.id === id);
  function sectorThreat(v, s) { let t = 0; for (const m of v.mons) if (m.s === s && m.r >= 1) t += urgency(v, m); return t; }

  // ---------- defenders ----------
  const PW = {
    marksman: { card: 1.25, mech: 0.85, wall: 1, dive: 0.9, greed: 0 },
    brawler: { card: 0.9, mech: 1.3, wall: 0.85, dive: 1.35, greed: 1 },
    engineer: { card: 1, mech: 0.95, wall: 1.45, dive: 0.9, greed: -1 },
    captain: { card: 1.05, mech: 1.05, wall: 1.1, dive: 1.05, greed: 0 }
  };
  const GEAR_PREF = {
    marksman: ['pods', 'core', 'cable', 'cryo', 'sword', 'shield', 'drones', 'thrust', 'plate'],
    brawler: ['sword', 'plate', 'shield', 'cable', 'core', 'pods', 'thrust', 'cryo', 'drones'],
    engineer: ['drones', 'shield', 'plate', 'cryo', 'pods', 'cable', 'sword', 'core', 'thrust'],
    captain: ['sword', 'pods', 'shield', 'core', 'drones', 'plate', 'cable', 'cryo', 'thrust']
  };
  function diverId(v) { // the mech best placed to raid (healthy, close to the Deep)
    let best = null, bs = -1e9;
    for (const mc of v.mechs) { if (!BL.working(mc)) continue; const s = mc.armor / BL.maxArmor(mc) * 6 + mc.armor - mc.r * 1.2 + (mc.id === 0 ? 1 : 0); if (s > bs) { bs = s; best = mc.id; } }
    return best;
  }
  function clawsAt(v, q) { let c = 0; const ven = v.hive.evo.includes('venom') ? 1 : 0; for (const m of v.mons) if (m.s === q.s && m.r === q.r && !def(m).fly && !m.frozen) c += m.claw + ven; return c; }
  function posValue(v, mc, q, W, diver) {
    let val = 0;
    // what standing here costs: every bug in the space claws the mech next Hive turn
    const cl = clawsAt(v, q); if (cl) val -= cl * (mc.armor <= cl ? 3 : mc.armor <= cl + 2 ? 1.2 : 0.45);
    for (const m of v.mons) {
      const d = dist(q, m); if (d > 2) continue;
      const u = urgency(v, m);
      if (m.kind === 'blister' && d <= 1) { val -= 2.5; continue; }
      if (m.kind === 'spitter' && d === 1 && !m.boss) val -= 0.8;
      const f = d === 0 ? (def(m).fly ? 0.35 : 1) : d === 1 ? 0.45 : 0.15;
      val += u * f * (m.boss ? 1.1 : 1);
    }
    // don't pile up mechs; a hurt mech goes home to a dock
    for (const o of v.mechs) if (o.id !== mc.id && BL.working(o) && dist(o, q) === 0) val -= 2;
    const miss = BL.maxArmor(mc) - mc.armor;
    if (q.r === 4 && v.cities[q.s]) val += miss * (mc.armor <= 2 ? 1.6 : 0.5);
    if (mc.armor <= 2) val -= q.r <= 1 ? 2 : 0;
    // the raid: when the rift is calm, the diver heads for the Deep
    if (mc.id === diver && v.breach > 0 && mc.armor >= 3 && v.mother.phase < 4) {
      val += (4 - Math.max(1, q.r)) * 1.6 * W.dive; if (q.r <= 1 && !v.mons.some(m => m.s === q.s && m.r === q.r)) val += 2.5 * W.dive;
    }
    // stand by the wall line when nothing's near
    if (q.r === 3) val += 0.3;
    return val;
  }
  function defenderScore(v, pid, a, W, ctx) {
    const hand = v.hands[pid];
    if (a.t === 'end') return 0;
    if (a.t === 'discard') { const c = DCARDS[a.card]; if (ctx.useful.has(a.card)) return -1; return c.k === 'hit' ? 0.6 : 0.4; }
    if (a.t === 'trade') return -1; // handled separately
    if (a.t === 'pilot') {
      const mc = v.mechs[a.mech];
      if (a.kind === 'move') return (posValue(v, mc, a.to, W, ctx.diver) - posValue(v, mc, mc, W, ctx.diver)) * W.mech - 0.3;
      if (a.kind === 'brawl') { const m = monById(v, a.mon); let s = dmgValue(v, m, BL.punch(mc)) * W.mech; if (m.hp > BL.punch(mc) && (m.max >= 3 || m.boss)) s -= m.claw * (mc.armor <= m.claw ? 4 : 1); else if (v.hive.evo.includes('acid')) s -= mc.armor <= 1 ? 4 : 0.8; if (m.kind === 'blister') s -= mc.armor <= 1 ? 4 : 1.2; return s; }
      if (a.kind === 'missiles') return a.mons.reduce((t, id) => { const m = monById(v, id); return t + dmgValue(v, m, def(m).fly ? 2 : 1); }, 0) * W.mech;
      if (a.kind === 'dive') {
        const threat = v.mons.filter(m => m.r >= 2).reduce((t, m) => t + urgency(v, m), 0);
        return (7 + mc.armor * 0.6) * W.dive - threat * 0.25 - (v.mother.phase === 3 ? -3 : 0);
      }
    }
    if (a.t !== 'play') return -1;
    const c = DCARDS[a.card], m = a.mon != null ? monById(v, a.mon) : null, mc = a.mech != null ? v.mechs[a.mech] : null;
    switch (c.k) {
      case 'hit': return (v.sonar ? (m.boss ? dmgValue(v, m, 2, true) : killValue(v, m)) : dmgValue(v, m, 1, true)) * W.card - 0.5;
      case 'wing': return dmgValue(v, m, 2, true) * W.card - 1.6;
      case 'flak': { let s = 0; for (const x of v.mons) if (colOf(x.s) === a.col && def(x).fly) s += dmgValue(v, x, 1, true); return s * W.card - 0.8; }
      case 'rebuild': { const t = sectorThreat(v, a.sector); return (1.5 + t * 0.6) * (v.cities[a.sector] ? 1 : 0.4) * W.wall - 0.8; }
      case 'foam': { const t = v.mons.filter(x => x.s === a.sector && x.r >= 2).reduce((q, x) => q + urgency(v, x), 0); return t * 0.35 * W.wall - 0.6; }
      case 'lance': return (m.boss ? dmgValue(v, m, 3) : killValue(v, m)) - 4.5;
      case 'freeze': return m.r >= 2 ? urgency(v, m) * 0.7 - 1.2 : -1;
      case 'repel': return m.r >= 2 ? urgency(v, m) * 0.9 - 1.6 : -1;
      case 'sonar': { const big = hand.some(id => DCARDS[id].k === 'hit' && v.mons.some(x => x.hp >= 2 && x.r > 0 && colOf(x.s) === DCARDS[id].col && (x.r === DCARDS[id].ring || x.r === 4) && !x.curled)); return big ? 2.6 : -2; }
      case 'resupply': return 3.2;
      case 'charge': { const reach = { s: m.s, r: m.r }; let s = dmgValue(v, m, BL.punch(mc) + 1) * W.mech + (posValue(v, mc, reach, W, ctx.diver) - posValue(v, mc, mc, W, ctx.diver)) * 0.5; if (m.hp > BL.punch(mc) + 1 && (m.max >= 3 || m.boss)) s -= m.claw * (mc.armor <= m.claw ? 4 : 1); if (m.kind === 'blister') s -= 1.5; return s - 1; }
      case 'grapple': return (dmgValue(v, m, BL.punch(mc)) + urgency(v, m) * 0.3 + (m.curled ? 0.8 : 0)) * W.mech - 0.9;
      case 'plasma': return dmgValue(v, m, (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0)) * W.mech - 0.9;
      case 'jets': return (posValue(v, mc, a.to, W, ctx.diver) - posValue(v, mc, mc, W, ctx.diver)) * W.mech - 2.2;
      case 'tow': { const t = sectorThreat(v, a.sector); return (1.8 + t * 0.6) * (v.cities[a.sector] ? 1 : 0.4) * W.wall - 0.6; }
      case 'dock': { const miss = BL.maxArmor(mc) - mc.armor, full = mc.r === 4 && v.cities[mc.s]; const gain = full ? miss : Math.min(2, miss); return gain * 0.9 * W.wall + (mc.down ? 4 : 0) + (mc.armor <= 2 ? 1.5 : 0) - 1.4; }
    }
    return -1;
  }
  function raidShot(v, pid, opts, W) {
    const R = v.raid, mc = v.mechs[R.mech], M = v.mother;
    const danger = 2 + (M.phase >= 3 ? 1 : 0) + (v.hive.evo.includes('venom') ? 1 : 0);
    let best = null, bs = -1e9;
    for (const a of opts) {
      if (a.t === 'rise') { const s = mc.armor <= danger ? 2 : -5; if (s > bs) { bs = s; best = a; } continue; }
      const c = a.card != null ? DCARDS[a.card] : null;
      let dmg = BL.punch(mc), cost = 0;
      if (c) {
        if (c.k === 'dock') { dmg = 0; cost = mc.armor <= danger ? -3 : 1.5; }
        else if (c.k === 'plasma') { dmg = (mc.id === 2 ? 3 : 2) + (mc.gear.includes('core') ? 2 : 0); cost = 0.6; }
        else if (c.k === 'charge') { dmg++; cost = 0.9; }
        else if (c.k === 'jets') { cost = mc.armor <= danger + 1 ? -1.5 : 1.4; }
        else if (c.k === 'grapple') { dmg = a.part && a.part.startsWith('wp') ? (M.wp[+a.part[2]].plates ? 1.4 : 0) : a.part === 'guard' ? 2 : 1; cost = 0.8; }
        else if (c.k === 'wing') { dmg = 2.4; cost = 1.6; }
        else if (c.k === 'hit') { dmg = 1; cost = 0.9; }
      }
      // aim at the weakest claw (finish what's started)
      let aim = 0;
      if (a.part && a.part.startsWith('wp')) { const w = M.wp[+a.part[2]]; aim = -(w.plates + w.hp) * 0.25; if (!c && w.plates > 0) aim -= 0.1; }
      const s = dmg * 1.5 - cost + aim + hsh(v.v, a.card || 0) * 0.05;
      if (s > bs) { bs = s; best = a; }
    }
    return best;
  }
  function defenderBot(v, pid) {
    const p = v.players[pid], W = PW[p.persona] || PW.captain, T = v.turn;
    const opts = BL.legal(v, pid);
    if (!opts.length) return null;
    if (T.step === 'offer') return { t: 'reply', yes: true };
    if (T.step === 'level') { const L = v.pendingLevel[0]; const pref = GEAR_PREF[p.persona] || GEAR_PREF.captain; return { t: 'gear', mech: L.mech, gear: L.offer.slice().sort((a, b) => pref.indexOf(a) - pref.indexOf(b))[0] }; }
    if (T.step === 'raid') return raidShot(v, pid, opts, W);
    if (T.step === 'raidGo') {
      const R = v.raid, mc = v.mechs[R.mech], M = v.mother;
      const danger = 2 + (M.phase >= 3 ? 1 : 0) + (v.hive.evo.includes('venom') ? 1 : 0);
      const wayLimit = 3 + (W.greed > 0 ? 1 : 0) + (W.greed < 0 ? -1 : 0);
      const close = M.phase === 3 && M.core <= BL.punch(mc) + 1;
      const stay = R.round < BL.RAID_MAX && (close ? mc.armor > danger - 1 : mc.armor > danger - (W.greed > 0 ? 1 : 0) && R.way + 1 < wayLimit);
      return { t: stay ? 'stay' : 'rise' };
    }
    // the main turn: score everything, do the best thing
    const useful = new Set();
    for (const a of opts) if (a.t === 'play') useful.add(a.card);
    // duplicates of a useful card are useful too
    for (const id of v.hands[pid]) { const c = DCARDS[id]; for (const u of useful) { const d = DCARDS[u]; if (d.k === c.k && d.ring === c.ring && d.col === c.col) useful.add(id); } }
    const ctx = { useful, diver: diverId(v) };
    let best = null, bs = 0.25;
    for (const a of opts) { if (a.t === 'trade') continue; const s = defenderScore(v, pid, a, W, ctx) + hsh(v.v, keyHash(a)) * 0.02; if (s > bs) { bs = s; best = a; } }
    if (!best && !v.used.trade) { const t = tradeFor(v, pid, opts, ctx, W); if (t) return t; }
    if (!best && !v.used.discard) { // discard a card with nothing to do
      const dead = v.hands[pid].filter(id => !useful.has(id) && ['hit', 'rebuild', 'foam', 'freeze', 'repel', 'tow'].includes(DCARDS[id].k));
      if (dead.length > 1 || (dead.length && v.hands[pid].length >= BL.handSize(v))) return { t: 'discard', card: dead[0] };
    }
    return best || { t: 'end' };
  }
  function keyHash(a) { let h = 0; const s = BL.keyOf(a); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h % 997; }
  function tradeFor(v, pid, opts, ctx, W) {
    // swap a card I can't use for a teammate's card that has a good target right now
    const mine = v.hands[pid].filter(id => !ctx.useful.has(id));
    if (!mine.length) return null;
    let best = null, bs = 2.2;
    for (const q of BL.defenders(v)) {
      if (q.id === pid) continue;
      for (const tk of v.hands[q.id]) {
        const c = DCARDS[tk]; if (c.k !== 'hit' && c.k !== 'wing') continue;
        let s = 0; for (const m of v.mons) { if (m.r === 0) continue; if (colOf(m.s) === c.col && (c.k === 'wing' || m.r === c.ring || m.r === 4)) s = Math.max(s, dmgValue(v, m, c.k === 'wing' ? 2 : 1, true)); }
        if (s > bs) { bs = s; best = { t: 'trade', to: q.id, give: mine[0], take: tk }; }
      }
    }
    return best && opts.some(a => BL.keyOf(a) === BL.keyOf(best)) ? best : null;
  }

  // ---------- the Hive ----------
  const HW = {
    swarm: { spread: 0.1, wall: 1.6, mech: -0.2, big: 0, move: 1.1, evo: ['swift', 'mind', 'regrow', 'burrow', 'gnaw', 'acid', 'chitin', 'venom'] },
    siege: { spread: -0.4, wall: 1.6, mech: -1, big: 0.6, move: 1, evo: ['gnaw', 'chitin', 'burrow', 'mind', 'swift', 'regrow', 'venom', 'acid'] },
    hunter: { spread: 0.3, wall: 1, mech: 0.2, big: 0.3, move: 0.8, evo: ['acid', 'chitin', 'venom', 'regrow', 'mind', 'burrow', 'swift', 'gnaw'] },
    tide: { spread: 0, wall: 1.5, mech: -0.3, big: 0.3, move: 1.6, evo: ['swift', 'burrow', 'mind', 'gnaw', 'regrow', 'chitin', 'venom', 'acid'] },
    brood: { spread: 0.8, wall: 1, mech: -0.4, big: -0.2, move: 0.9, evo: ['mind', 'chitin', 'regrow', 'acid', 'venom', 'swift', 'burrow', 'gnaw'] }
  };
  function sectorValue(v, s, W, kind) {
    let val = 0;
    if (!v.walls[s]) val += 2.6 * W.wall; else if (v.fort[s]) val -= 0.4;
    if (v.cities[s]) val += 1; else val -= v.walls[s] ? 2.4 : 1.4;
    const nb = [(s + 1) % NS, (s + NS - 1) % NS];
    if (nb.some(q => !v.cities[q])) val -= 0.3;
    for (const mc of v.mechs) if (BL.working(mc)) { const d = Math.min(...[0, 1, 2, 3].map(r => dist(mc, { s, r }))); if (d <= 1) val += (kind === 'blister' || kind === 'spitter' ? 1.2 : W.mech) * (d === 0 ? 1.2 : 0.7); }
    // bugs already heading that way help (siege) or crowd (swarm)
    const here = v.mons.filter(m => m.s === s).length;
    val += here * (W.spread < 0 ? 0.4 : -0.25 * W.spread);
    val -= (v.hive.perSector[s] || 0) * 0.8 * W.spread;
    return val;
  }
  function moveValue(v, m) {
    const d = def(m); if (m.frozen) return 0;
    if (BL.mechAt(v, m.s, m.r).length && !d.fly) return 0;
    if (m.r === 3) return v.walls[m.s] ? 1.6 : v.cities[m.s] ? 4.5 : 1;
    if (m.r === 4) return v.cities[(m.s + 1) % NS] ? 4 : 0.5;
    if (m.r === 2 && d.fly) return 3;
    return 0.6 + m.r * 0.35;
  }
  function hiveBot(v, pid) {
    const p = v.players[pid], W = HW[p.persona] || HW.swarm, T = v.turn, H = v.hive;
    const opts = BL.legal(v, pid); if (!opts.length) return null;
    if (T.step === 'evolve') { const pref = W.evo; return { t: 'evolve', evo: H.offer.slice().sort((a, b) => pref.indexOf(a) - pref.indexOf(b))[0] }; }
    if (T.step === 'raidHive') {
      const R = v.raid, mc = v.mechs[R.mech], M = v.mother, fury = M.phase >= 3 ? 1 : 0, claw = 2 + fury + (H.evo.includes('venom') ? 1 : 0);
      const sc = {
        claw: 2 + (mc.armor <= claw ? 6 : 0) + (p.persona === 'hunter' ? 0.6 : 0) - (mc.gear.includes('shield') ? 0.8 : 0),
        seal: 1.2 + (R.way >= 1 ? 1.5 : 0) + (mc.armor <= claw + 2 ? 1 : 0),
        harden: (M.phase === 1 ? 1.2 + (M.wp.some(w => w.hp > 0 && w.plates === 0) ? 1.2 : 0) : M.phase === 2 ? 1.5 : 2.2 + (M.core <= 2 ? 2 : 0)),
        brood: M.phase === 2 ? 2.4 + (M.guards === 0 ? 1.5 : 0) : 1.4 + fury
      };
      let best = 'claw', bs = -1e9; for (const k in sc) { const s = sc[k] + hsh(v.v, k.length + R.round) * 1.6; if (s > bs) { bs = s; best = k; } }
      return { t: 'defend', d: best };
    }
    if (opts[0].t === 'boss') { let best = opts[0], bs = -1e9; for (const a of opts) { const s = sectorValue(v, a.sector, W, 'boss') + hsh(v.v, a.sector) * 0.3; if (s > bs) { bs = s; best = a; } } return best; }
    const q = BL.quota(v), lim = q + 1 + H.extra;
    const want = H.played < q ? 99 : H.incoming.length || p.persona === 'swarm' ? 1.5 : 3.2;
    let best = null, bs = -1e9;
    for (const a of opts) {
      let s = -1e9;
      if (a.t === 'spawn') {
        const c = v.hc[a.card], b = BL.BUG[c.bug];
        let big = b.hp + (b.fly ? 1.2 : 0) + (c.bug === 'blister' || c.bug === 'spitter' ? 0.6 : 0);
        // the Brood keeps its big bugs back early; the Swarm leads with crawlers
        if (p.persona === 'brood' && H.cat < 3 && b.hp >= 2) big -= 2.5;
        s = 1.2 + big * (0.5 + 0.3 * W.big) + sectorValue(v, a.sector, W, c.bug) * 0.9 + (a.ring ? 0.8 : 0);
        if (c.bug === 'dart' && !v.cities[a.sector]) s -= 2;
      } else if (a.t === 'event') {
        const c = v.hc[a.card], E = c.ev;
        if (E === 'tremor') s = v.mons.reduce((t, m) => t + moveValue(v, m), 0) * 0.55 * W.move;
        else if (E.startsWith('surge')) s = v.mons.filter(m => colOf(m.s) === +E[5]).reduce((t, m) => t + moveValue(v, m), 0) * 0.7 * W.move;
        else if (E === 'molt') s = v.mons.reduce((t, m) => t + (m.max - m.hp) * (m.boss ? 1.4 : 0.9), 0);
        else if (E === 'harden') { const m = v.mons.find(x => x.id === a.mon); s = (m.boss ? 3 : 1) + m.r * 0.5; }
        else if (E === 'frenzy') { const m = v.mons.find(x => x.id === a.mon); s = moveValue(v, m) * 1.2 * W.move; }
        else if (E === 'quake') s = 1 + v.mons.filter(m => m.s === a.sector && m.r >= 2).length * 1.4 + (v.cities[a.sector] ? 0.5 : -2);
        else if (E === 'burst') s = 2.4 + sectorValue(v, a.sector, W, 'crawler') * 0.6;
        // the Tide waits for a good surge
        if (p.persona === 'tide' && (E === 'tremor' || E.startsWith('surge')) && s < 3 && H.played < q && H.hand.length > 2) s -= 3;
      } else if (a.t === 'retaliate') s = 2.5 + sectorValue(v, a.sector, W, 'crawler') * 0.7 + (H.played >= q ? 1 : -1);
      else if (a.t === 'hiveEnd') s = H.played >= q ? want : -99;
      s += hsh(v.v, keyHash(a)) * 0.25;
      if (s > bs) { bs = s; best = a; }
    }
    return best;
  }

  function botAction(st, pid) {
    const p = st.players[pid]; if (!p) return null;
    const v = BL.view(st, pid);
    return p.side === 'hive' ? hiveBot(v, pid) : defenderBot(v, pid);
  }
  const BLBots = { botAction, urgency };
  if (typeof module !== 'undefined' && module.exports) module.exports = BLBots; else root.BLBots = BLBots;
})(typeof window !== 'undefined' ? window : globalThis);
