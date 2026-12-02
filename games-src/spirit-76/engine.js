/* Spirit of '76: the rules. Hex battles of the American Revolution, alone or as a 10-battle campaign.
 * Pure: newGame(opts) -> state; check(st, side, act) -> error|null; apply(st, side, act) -> new state.
 * A turn: the side gets a few orders. Ordering a unit with an officer also orders the friendly units next to it.
 * An ordered unit may move, then fire or charge (exit, if a scenario lets units leave the field). */
(function (root) {
  'use strict';
  const SCN = root.SV_SCENARIOS || (typeof require !== 'undefined' ? require('./scenarios.js') : []);
  const W = 13, H = 9;
  const SIDES = ['Patriots', 'British'];
  // unit types: strength, move, range, fire dice by distance (index 1..), melee dice
  const TYPES = {
    line: { name: 'Line infantry', str: 4, move: 1, far: 2, range: 3, fire: [0, 3, 2, 1], melee: 3 },
    light: { name: 'Light infantry', str: 3, move: 2, far: 2, range: 3, fire: [0, 2, 2, 1], melee: 1, skirmish: true },
    dragoon: { name: 'Dragoons', str: 3, move: 3, far: 3, range: 0, fire: [0], melee: 4, breakthrough: true },
    cannon: { name: 'Cannon', str: 2, move: 1, far: 1, range: 5, fire: [0, 3, 3, 2, 2, 1], melee: 1, still: true }
  };
  const NAT = { cont: 'Continental', mil: 'Militia', rif: 'Riflemen', fr: 'French', brit: 'British', hes: 'Hessian', jag: 'Jägers' };
  const TER = {
    '.': { name: 'Open ground', cost: 1 },
    w: { name: 'Woods', stop: true, cover: 1, block: true },
    h: { name: 'Hill', cover: 1, high: true },
    t: { name: 'Town', stop: true, cover: 1, block: true, hold: 1 },
    r: { name: 'River', no: true },
    f: { name: 'Ford', stop: true, exposed: 1 },
    b: { name: 'Bridge' },
    s: { name: 'Stone wall', cover: 1, hold: 1 },
    R: { name: 'Redoubt', cover: 1, hold: 1, high: true, fort: true },
    m: { name: 'Marsh', stop: true }
  };
  // rewards a battle's winner can carry into the next one
  const REWARDS = {
    veterans: { name: 'Veterans', text: 'Two of your infantry units start with +1 strength.' },
    orders: { name: 'Sharp staff', text: '+1 order every turn.' },
    cannon: { name: 'More guns', text: 'An extra cannon joins your reserve.' },
    dragoons: { name: 'Horse', text: 'An extra unit of dragoons joins your reserve.' },
    officer: { name: 'Bold officer', text: 'An extra officer leads one of your units.' },
    initiative: { name: 'Initiative', text: 'You move first, with +1 order on your first turn.' }
  };
  const REWARD_KEYS = Object.keys(REWARDS);
  const PERSONAS = {
    bold: { name: 'Bold', blurb: 'Attacks early and leads from the front.', aggr: 1.5, care: 0.6 },
    steady: { name: 'Steady', blurb: 'Keeps the line, trades fire, waits for openings.', aggr: 1.0, care: 1.1 },
    cautious: { name: 'Cautious', blurb: 'Fights from cover and protects its officers.', aggr: 0.6, care: 1.6 },
    fox: { name: 'Fox', blurb: 'Hits weak spots with fast troops and goes for objectives.', aggr: 1.2, care: 0.9, fox: true }
  };
  const PERSONA_KEYS = Object.keys(PERSONAS);

  // ---------- hexes (odd rows shifted right) ----------
  const idx = (c, r) => (c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c);
  const cr = i => [i % W, Math.floor(i / W)];
  function cube(i) { const [c, r] = cr(i); const x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; }
  const dist = (a, b) => { const p = cube(a), q = cube(b); return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])); };
  function neigh(i) {
    const [c, r] = cr(i), odd = r & 1;
    const d = odd ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
    return d.map(([dc, dr]) => idx(c + dc, r + dr)).filter(q => q >= 0);
  }
  const center = i => { const [c, r] = cr(i); return [c + (r & 1 ? 0.5 : 0), r * 0.866]; };
  // hexes the line of fire passes through (not the ends)
  function between(a, b) {
    const n = dist(a, b), out = [];
    if (n < 2) return out;
    const A = cube(a), B = cube(b);
    for (let k = 1; k < n; k++) {
      const t = k / n, x = A[0] + (B[0] - A[0]) * t + 1e-6, y = A[1] + (B[1] - A[1]) * t + 1e-6, z = -x - y;
      let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
      const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
      if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz;
      const r = ry, c = rx + (r - (r & 1)) / 2; out.push(idx(c, r));
    }
    return out;
  }

  const clone = o => JSON.parse(JSON.stringify(o));
  function rand(st) { let t = (st.seed = (st.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  // the bots' own random stream: made once from the seed at the start, never drawn by the dice, so a bot's choice doesn't
  // depend on the dice still to come (no peeking) and a bot never changes the state. Old saves without it use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const botSeed = st => st.botSeed | 0;
  const ter = (st, i) => TER[st.map[i]] || TER['.'];
  const unitAt = (st, i) => st.units.find(u => u.alive && u.at === i) || null;
  const other = s => 1 - s;

  // ---------- new battle ----------
  // opts: { players:[{name,bot,cid,persona}] (index = side), battle: scenario id or index, campaign: { i, bonus:[[...],[...]], points } }
  function newGame(opts) {
    opts = opts || {};
    const sc = typeof opts.battle === 'number' ? SCN[opts.battle] : SCN.find(s => s.id === opts.battle) || SCN[0];
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'play', battle: sc.id, bi: SCN.indexOf(sc),
      map: sc.map.join(''), round: 1, rounds: sc.rounds, turn: sc.first, first: sc.first, orders: 0, players: [], units: [], vp: [0, 0], keys: {}, ctrl: {},
      exits: [0, 0], log: [], fx: { seq: 0 }, fxq: [], winner: null, reason: '', campaign: opts.campaign ? clone(opts.campaign) : null, bonus: [[], []] };
    st.gid = st.seed; st.botSeed = fmix(st.seed ^ 0x9E3779B9);
    const list = (opts.players || []).slice(0, 2);
    if (list.length !== 2) throw new Error('Two sides needed.');
    list.forEach((p, i) => st.players.push({ id: i, name: String(p.name || SIDES[i]).slice(0, 20), cid: p.cid || null, bot: !!p.bot, persona: p.bot && PERSONAS[p.persona] ? p.persona : null }));
    const bag = PERSONA_KEYS.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = bag.shift(); });
    // units
    for (const [side, type, c, r, x] of sc.units) addUnit(st, side, type, idx(c, r), x || {});
    // control of objectives at the start
    sc.obj.forEach((o, k) => { if (o.hex) st.ctrl[k] = (sc.hold0 || []).includes(k) ? 0 : (sc.hold1 || []).includes(k) ? 1 : -1; });
    // campaign rewards carried in
    const bonus = (opts.campaign && opts.campaign.bonus) || [[], []];
    st.bonus = clone(bonus);
    for (const side of [0, 1]) for (const b of bonus[side] || []) applyBonus(st, sc, side, b);
    st.orderBase = sc.orders.slice();
    for (const side of [0, 1]) if ((bonus[side] || []).includes('orders')) st.orderBase[side]++;
    for (const side of [0, 1]) if ((bonus[side] || []).includes('resolve')) st.orderBase[side]++;
    if ((bonus[0] || []).includes('initiative') && !(bonus[1] || []).includes('initiative')) st.turn = st.first = 0;
    if ((bonus[1] || []).includes('initiative') && !(bonus[0] || []).includes('initiative')) st.turn = st.first = 1;
    startTurn(st, true);
    score(st);
    log(st, `${sc.name}, ${sc.date}. ${sc.brief}`, null, true);
    return st;
  }
  function addUnit(st, side, type, at, x) {
    const T = TYPES[type], nat = x.nat || (side === 0 ? 'cont' : 'brit');
    st.units.push({ id: st.units.length, side, type, at, str: T.str + (x.vet || 0), max: T.str + (x.vet || 0), o: !!x.o, nat, alive: true, ordered: false, moved: 0, fired: false });
  }
  function applyBonus(st, sc, side, b) {
    const spot = () => { for (const [c, r] of (sc.reserve && sc.reserve[side]) || []) { let i = idx(c, r); if (!unitAt(st, i) && !ter(st, i).no) return i; for (const n of neigh(i)) if (!unitAt(st, n) && !ter(st, n).no) return n; } return -1; };
    if (b === 'cannon' || b === 'dragoons' || b === 'resolve') { const at = spot(); if (at >= 0) addUnit(st, side, b === 'cannon' ? 'cannon' : b === 'dragoons' ? 'dragoon' : 'light', at, { nat: b === 'resolve' ? (side ? 'brit' : 'mil') : undefined }); }
    if (b === 'veterans') st.units.filter(u => u.side === side && (u.type === 'line' || u.type === 'light')).slice(0, 2).forEach(u => { u.str++; u.max++; });
    if (b === 'officer') { const u = st.units.find(x => x.side === side && !x.o && x.type === 'line') || st.units.find(x => x.side === side && !x.o); if (u) u.o = true; }
  }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 80) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-40); }
  const scen = st => SCN[st.bi];

  function startTurn(st, first) {
    st.orders = st.orderBase[st.turn];
    if (st.round === 1 && scen(st).surprise && st.turn === 1) st.orders = 1; // caught by surprise
    if (st.round === 1 && st.turn === st.first && (st.bonus[st.turn] || []).includes('initiative')) st.orders++;
    for (const u of st.units) { u.ordered = false; u.moved = 0; u.fired = false; u.charged = false; u.broke = false; }
  }

  // ---------- movement ----------
  // where unit u can move this activation: Map hex -> path
  function moveTargets(st, u) {
    const out = new Map(); if (!u || !u.alive) return out;
    const T = TYPES[u.type], max = T.move - u.moved; if (max <= 0 || u.fired || u.charged) return out;
    const zoc = i => neigh(i).some(n => { const e = unitAt(st, n); return e && e.side !== u.side; });
    const seen = new Map([[u.at, []]]), q = [[u.at, 0, []]];
    while (q.length) {
      const [i, d, path] = q.shift();
      if (d >= max) continue;
      if (i !== u.at && (ter(st, i).stop || zoc(i))) continue; // woods, towns, fords, marsh, and enemy contact end the move
      for (const n of neigh(i)) {
        if (seen.has(n) || ter(st, n).no || unitAt(st, n)) continue;
        const p = path.concat([n]); seen.set(n, p); out.set(n, p); q.push([n, d + 1, p]);
      }
    }
    return out;
  }
  // can u see and shoot at hex t?
  function lineOfFire(st, u, t) {
    for (const b of between(u.at, t)) { const tt = ter(st, b); if (tt.block || unitAt(st, b) || (tt.high && !ter(st, u.at).high && !ter(st, t).high)) return false; }
    return true;
  }
  function fireTargets(st, u) {
    const out = []; if (!u || !u.alive || u.fired || u.charged) return out;
    const T = TYPES[u.type]; if (!T.range) return out;
    if (T.still && u.moved) return out;
    for (const e of st.units) if (e.alive && e.side !== u.side) { const d = dist(u.at, e.at); if (d >= 1 && d <= T.range && lineOfFire(st, u, e.at)) out.push(e.at); }
    return out;
  }
  function chargeTargets(st, u) {
    if (!u || !u.alive || u.charged || (u.fired && !u.broke) || u.type === 'cannon') return [];
    return neigh(u.at).filter(n => { const e = unitAt(st, n); return e && e.side !== u.side; });
  }
  function fireDice(st, u, t) {
    const T = TYPES[u.type], d = dist(u.at, t), e = unitAt(st, t);
    let n = T.fire[d] || 0;
    if (u.type !== 'cannon') n = Math.min(n, u.str); // a battered unit fires fewer muskets
    n -= ter(st, t).cover || 0;
    if (ter(st, t).exposed) n += 1;
    if (u.type === 'cannon' && e && (e.type === 'line' || e.type === 'dragoon') && !ter(st, t).cover) n += 1; // grapeshot on troops in the open
    if (u.nat === 'rif' && d >= 2) n += 1; // rifles reach out
    return Math.max(u.type === 'cannon' ? 1 : 0, n);
  }
  function meleeDice(st, u, t) {
    const T = TYPES[u.type]; let n = Math.min(T.melee, u.str + (u.type === 'dragoon' ? 1 : 0));
    if (u.o) n += 1;
    n -= ter(st, t).hold || 0;
    if (ter(st, t).high && !ter(st, u.at).high) n -= 1; // charging uphill
    return Math.max(1, n);
  }
  const backDice = (st, d, a) => Math.max(0, Math.min(TYPES[d.type].melee, d.str) + (d.o ? 1 : 0) + (ter(st, d.at).hold ? 1 : 0) - (a.type === 'dragoon' && d.type === 'light' ? 1 : 0));

  // ---------- rules check ----------
  function exitObj(st, side) { return scen(st).obj.find(o => o.type === 'exit' && o.side === side && (!o.need || st.keys[o.need])); }
  function canExit(st, u) { const o = exitObj(st, u.side); return !!(o && Math.floor(u.at / W) === o.edge && !u.moved && !u.fired && !u.charged); }
  function canOrder(st, u) { return u.ordered || st.orders > 0; }
  function check(st, side, a) {
    if (!a || !a.t) return 'Unknown action.';
    if (st.phase !== 'play') return 'The battle is over.';
    if (a.t === 'resign') return null;
    if (st.turn !== side) return 'Not your turn.';
    if (a.t === 'end') return null;
    const u = st.units[a.u];
    if (!u || !u.alive || u.side !== side) return 'Pick one of your units.';
    if (!canOrder(st, u)) return 'No orders left this turn. End your turn.';
    if (a.t === 'move') { if (!moveTargets(st, u).has(a.to)) return u.fired || u.charged ? 'It has already fought this turn.' : 'It can\'t move there.'; return null; }
    if (a.t === 'fire') { if (!fireTargets(st, u).includes(a.at)) return TYPES[u.type].range ? 'No clear shot at that target.' : 'Dragoons don\'t fire. Charge instead.'; return null; }
    if (a.t === 'charge') { if (!chargeTargets(st, u).includes(a.at)) return 'Charge an enemy next to you.'; return null; }
    if (a.t === 'exit') return canExit(st, u) ? null : 'It can\'t leave the field here.';
    return 'Unknown action.';
  }
  const isLegal = (st, side, a) => !check(st, side, a);

  // ---------- apply ----------
  function apply(state, side, a) {
    const err = check(state, side, a); if (err) throw new Error(err);
    const st = clone(state); st.v++;
    if (a.t === 'resign') { finish(st, other(side), `${st.players[side].name} withdraws from the field.`); return st; }
    if (a.t === 'end') { endTurn(st); return st; }
    const u = st.units[a.u];
    if (!u.ordered) giveOrder(st, u);
    if (a.t === 'move') {
      const path = moveTargets(st, u).get(a.to), from = u.at;
      u.at = a.to; u.moved += path.length;
      fx(st, 'move', { u: u.id, from, path });
      occupy(st, u);
    } else if (a.t === 'exit') {
      const o = exitObj(st, side); u.alive = false; u.exited = true; st.exits[side] += o.vp;
      fx(st, 'exit', { u: u.id, at: u.at });
      log(st, `${unitName(u)} leaves the field: ${o.label} (+${o.vp}).`, side);
    } else if (a.t === 'fire') {
      u.fired = true; const t = unitAt(st, a.at), n = fireDice(st, u, a.at), dice = roll(st, n);
      fx(st, 'fire', { u: u.id, at: a.at, t: t.id, dice, cannon: u.type === 'cannon' });
      hurt(st, u, t, dice, false);
    } else if (a.t === 'charge') {
      u.charged = true; const t = unitAt(st, a.at), n = meleeDice(st, u, a.at), dice = roll(st, n), from = u.at;
      fx(st, 'charge', { u: u.id, at: a.at, t: t.id, dice });
      const res = hurt(st, u, t, dice, true);
      if (res.gone || res.fled) {
        // take the ground; dragoons may strike again
        if (!unitAt(st, a.at) && !ter(st, a.at).no) { u.at = a.at; fx(st, 'move', { u: u.id, from, path: [a.at], adv: true }); occupy(st, u); if (TYPES[u.type].breakthrough && !u.broke) { u.broke = true; u.charged = false; u.fired = true; } }
      } else if (t.alive) {
        const bd = roll(st, backDice(st, t, u));
        if (bd.length) { fx(st, 'back', { u: t.id, at: u.at, t: u.id, dice: bd }); hurt(st, t, u, bd, true); }
      }
    }
    score(st);
    checkWin(st);
    return st;
  }
  function giveOrder(st, u) {
    st.orders--; u.ordered = true;
    const group = [u.id];
    if (u.o) for (const n of neigh(u.at)) { const f = unitAt(st, n); if (f && f.side === u.side && !f.ordered) { f.ordered = true; group.push(f.id); } }
    fx(st, 'order', { side: u.side, units: group });
  }
  const roll = (st, n) => Array.from({ length: Math.max(0, n) }, () => d6(st));
  const unitName = u => (u.nat === 'mil' || u.nat === 'rif' || u.nat === 'jag') && u.type === 'light' ? NAT[u.nat] : `${NAT[u.nat] || SIDES[u.side]} ${({ line: 'line', light: 'light infantry', dragoon: 'dragoons', cannon: 'guns' })[u.type]}`;
  // dice land on target t: 5-6 hit, 1 = fall back. Cover and officers shrug off one fall-back.
  function hurt(st, a, t, dice, melee) {
    const hits = dice.filter(x => x >= 5).length;
    let flags = dice.filter(x => x === 1).length;
    if (t.o) flags = Math.max(0, flags - 1);
    if (ter(st, t.at).hold) flags = Math.max(0, flags - 1);
    if (t.nat === 'mil' && flags) flags++; // militia run
    let lost = Math.min(hits, t.str); t.str -= lost;
    let fled = 0;
    const res = { gone: false, fled: false, hits, flags };
    if (t.str <= 0) { kill(st, t, a); res.gone = true; return res; }
    for (let k = 0; k < flags; k++) {
      const to = fallBack(st, t, a);
      if (to < 0) { t.str--; lost++; if (t.str <= 0) { kill(st, t, a); res.gone = true; return res; } continue; }
      const from = t.at; t.at = to; fled++; fx(st, 'retreat', { u: t.id, from, path: [to] }); occupy(st, t);
    }
    res.fled = fled > 0;
    log(st, `${unitName(a)} ${melee ? 'charges' : 'fires on'} ${unitName(t)}: ${hits ? hits + ' hit' + (hits > 1 ? 's' : '') : 'no hits'}${fled ? ', it falls back' : ''}.`, a.side);
    return res;
  }
  function fallBack(st, t, a) {
    const home = scen(st).home[t.side], toward = i => (home === 'bottom' ? Math.floor(i / W) : -Math.floor(i / W));
    let best = -1, bs = -1e9;
    for (const n of neigh(t.at)) {
      if (ter(st, n).no || unitAt(st, n)) continue;
      if (dist(n, a.at) <= dist(t.at, a.at) && dist(t.at, a.at) > 0) continue;
      const s = toward(n) * 2 + dist(n, a.at);
      if (s > bs) { bs = s; best = n; }
    }
    return best;
  }
  function kill(st, t, by) {
    t.alive = false; t.str = 0;
    st.vp[by.side] += 1;
    fx(st, 'broken', { u: t.id, at: t.at, by: by.id });
    log(st, `${unitName(t)} ${t.type === 'cannon' ? 'is captured' : 'breaks and is gone'}! (+1 to the ${SIDES[by.side]})`, by.side, true);
    if (t.o) { // the officer escapes to a friend next door, or is taken
      const f = neigh(t.at).map(n => unitAt(st, n)).find(x => x && x.side === t.side && !x.o);
      if (f) { f.o = true; log(st, `The ${SIDES[t.side] === 'Patriots' ? 'American' : 'British'} officer escapes to a nearby unit.`, t.side); }
      else { st.vp[by.side] += 1; log(st, `An officer is captured! (+1 more)`, by.side); }
    }
  }
  function occupy(st, u) {
    scen(st).obj.forEach((o, k) => {
      if (!o.hex || idx(o.hex[0], o.hex[1]) !== u.at) return;
      if (o.type === 'hold') st.ctrl[k] = u.side;
      if (o.type === 'reach' && o.side === u.side && !st.keys[o.key]) { st.keys[o.key] = true; st.reachVp = (st.reachVp || [0, 0]); st.reachVp[u.side] += o.vp; fx(st, 'objective', { at: u.at, side: u.side, label: o.label }); log(st, `🔥 The ${SIDES[u.side]} reach ${o.label}! (+${o.vp})`, u.side, true); }
    });
  }
  // victory points: units broken + objectives held / reached + units marched off
  function score(st) {
    const tot = [st.vp[0] + st.exits[0], st.vp[1] + st.exits[1]];
    if (st.reachVp) { tot[0] += st.reachVp[0]; tot[1] += st.reachVp[1]; }
    scen(st).obj.forEach((o, k) => { if (o.type !== 'hold') return; const c = st.ctrl[k]; if (c >= 0 && (o.side === 'any' || o.side === c)) tot[c] += o.vp; });
    st.score = tot;
    return tot;
  }
  function checkWin(st) {
    if (st.phase !== 'play') return;
    const s = st.score, need = scen(st).win;
    const a = s[0] >= need[0], b = s[1] >= need[1];
    if (a && b) return finish(st, st.turn, `Both sides reached their goal; ${SIDES[st.turn]} got there first.`);
    if (a) return finish(st, 0, `The Patriots reach ${need[0]} victory points.`);
    if (b) return finish(st, 1, `The British reach ${need[1]} victory points.`);
    for (const side of [0, 1]) if (!st.units.some(u => u.alive && u.side === side)) return finish(st, other(side), `The ${SIDES[side]} have no units left on the field.`);
  }
  function endTurn(st) {
    if (st.phase !== 'play') return;
    const side = st.turn;
    fx(st, 'endTurn', { side });
    st.turn = other(side);
    if (st.turn === st.first) {
      if (st.round >= st.rounds) {
        const t = scen(st).time, s = st.score;
        if (t === 'vp') return finish(st, s[0] === s[1] ? null : s[0] > s[1] ? 0 : 1, `Night falls. ${s[0] === s[1] ? 'Neither side gave way' : 'The ' + SIDES[s[0] > s[1] ? 0 : 1] + ' hold more of the field'}.`);
        return finish(st, t, `Night falls and the ${SIDES[t]} still hold. ${t === 0 ? 'The Patriots' : 'The British'} win.`);
      }
      st.round++;
    }
    startTurn(st, false);
    fx(st, 'turn', { side: st.turn, round: st.round });
  }
  function finish(st, winner, why) {
    if (st.phase !== 'play') return;
    st.phase = 'over'; st.winner = winner; st.reason = why;
    fx(st, 'over', { winner, why });
    log(st, winner == null ? `🤝 A draw. ${why}` : `🏆 ${SIDES[winner]} win! ${why}`, winner, true);
  }

  // ---------- the campaign ----------
  function newCampaign() { return { i: 0, points: [0, 0], bonus: [[], []], history: [], over: false }; }
  // after a battle: the winner picks a reward; the loser gets a little help
  function afterBattle(camp, st, pick) {
    const c = clone(camp), w = st.winner, sc = SCN[st.bi], weight = sc.weight || 1;
    c.history.push({ battle: sc.id, winner: w, score: st.score.slice() });
    if (w != null) c.points[w] += weight;
    c.bonus = [[], []];
    if (w != null) { c.bonus[w].push(REWARDS[pick] ? pick : 'veterans'); c.bonus[other(w)].push('resolve'); }
    c.i++;
    if (c.i >= SCN.length) c.over = true;
    return c;
  }
  function campaignWinner(c) { return c.points[0] === c.points[1] ? null : c.points[0] > c.points[1] ? 0 : 1; }

  // ---------- bots ----------
  // A bot plans one unit at a time: the best of move-then-fire/charge for each unit it could order.
  function botAction(st, side) {
    if (st.phase !== 'play' || st.turn !== side) return null;
    const per = PERSONAS[st.players[side].persona] || PERSONAS.steady;
    const sc = scen(st), foes = st.units.filter(u => u.alive && u.side !== side);
    const rs = { seed: (botSeed(st) ^ (st.v * 2654435761)) | 0 }, rnd = () => rand(rs);
    // squares that matter to me: objectives I score or must deny, and exits
    const targets = [];
    sc.obj.forEach((o, k) => {
      if (o.hex) { const i = idx(o.hex[0], o.hex[1]); if (o.side === side || o.side === 'any') targets.push({ i, w: o.vp * (st.ctrl[k] === side ? 0.4 : 1.6) }); else targets.push({ i, w: o.vp * (st.ctrl[k] === side ? 1.2 : 0.8), defend: true }); }
    });
    const ex = exitObj(st, side);
    const threat = (i, u) => { let t = 0; for (const e of foes) { const d = dist(e.at, i); const T = TYPES[e.type]; if (T.range && d <= T.range) t += (T.fire[d] || 0) / 3; if (d <= 1 + T.move && T.melee) t += T.melee / 6; } return t * (1 - (ter(st, i).cover || 0) * 0.3); };
    const val = u => ({ line: 4, light: 3, dragoon: 4, cannon: 4 }[u.type]) + (u.o ? 2 : 0) + (u.str <= 1 ? -1 : 0);
    const exp = (dice, t) => dice / 3 + (t.str <= dice / 3 ? 2 : 0);
    let best = null, bestS = 0.3;
    const mine = st.units.filter(u => u.alive && u.side === side && (u.ordered || st.orders > 0));
    for (const u of mine) {
      const done = (u.fired || u.charged) && !moveTargets(st, u).size;
      if (done) continue;
      const orderCost = u.ordered ? 0 : 0.6 - (u.o ? 0.4 : 0);
      if (ex && canExit(st, u)) { const s = 6 + ex.vp * 3 - orderCost; if (s > bestS) { bestS = s; best = { t: 'exit', u: u.id }; } }
      // options: stay or move to each reachable hex, then the best shot from there
      const spots = [[u.at, null]].concat(u.moved < TYPES[u.type].move && !u.fired && !u.charged ? [...moveTargets(st, u).keys()].map(i => [i, true]) : []);
      for (const [i, moving] of spots) {
        if (!moving && u.fired && u.charged) continue;
        const ghost = Object.assign({}, u, { at: i, moved: u.moved + (moving ? dist(u.at, i) : 0) });
        let s = -orderCost;
        // position: objectives, safety, cover
        for (const tg of targets) { const d0 = dist(u.at, tg.i), d1 = dist(i, tg.i); s += (d0 - d1) * tg.w * 0.9 * per.aggr * (tg.defend ? 0.6 : 1); if (d1 === 0 && !tg.defend) s += tg.w * 2.5; }
        if (ex && !ghost.moved) s += 0;
        if (ex) { const de = Math.abs(Math.floor(i / W) - ex.edge), d0 = Math.abs(Math.floor(u.at / W) - ex.edge); s += (d0 - de) * 2.2; }
        const near = foes.reduce((m, e) => Math.min(m, dist(e.at, i)), 99), near0 = foes.reduce((m, e) => Math.min(m, dist(e.at, u.at)), 99);
        if (u.type === 'line' || u.type === 'dragoon' || (per.fox && u.type === 'light')) s += (near0 - near) * 0.5 * per.aggr;
        if (u.type === 'cannon' || u.type === 'light') s += (near < 2 ? -1.5 : 0) * per.care;
        s -= threat(i, u) * val(u) * 0.12 * per.care;
        s += (ter(st, i).cover || 0) * 0.5 * per.care;
        if (u.o && near <= 1) s -= 0.8 * per.care;
        // the attack from there
        let att = null, attS = 0;
        const g2 = Object.assign({}, st, { units: st.units.map(x => (x.id === u.id ? ghost : x)) });
        for (const at of fireTargets(g2, ghost)) { const t = unitAt(g2, at), n = fireDice(g2, ghost, at), sc2 = exp(n, t) * val(t) * 0.8 + (t.o ? 0.5 : 0); if (sc2 > attS) { attS = sc2; att = { t: 'fire', at }; } }
        for (const at of chargeTargets(g2, ghost)) { const t = unitAt(g2, at), n = meleeDice(g2, ghost, at), back = backDice(g2, t, ghost) / 3; const sc2 = (exp(n, t) * val(t) - back * val(u) * per.care * 0.7) * per.aggr; if (sc2 > attS) { attS = sc2; att = { t: 'charge', at }; } }
        s += attS;
        if (!moving && !att) continue;
        s += rnd() * 0.3;
        if (s > bestS) { bestS = s; best = moving ? { t: 'move', u: u.id, to: i } : att ? Object.assign({ u: u.id }, att) : null; }
      }
    }
    return best || { t: 'end' };
  }

  const SV = { W, H, SIDES, TYPES, NAT, TER, REWARDS, REWARD_KEYS, PERSONAS, PERSONA_KEYS, SCENARIOS: SCN,
    newGame, check, isLegal, apply, moveTargets, fireTargets, chargeTargets, fireDice, meleeDice, canExit, exitObj, botAction, score,
    newCampaign, afterBattle, campaignWinner, idx, cr, dist, neigh, center, between, ter, unitAt, unitName, lineOfFire };
  root.SV = SV;
  if (typeof module !== 'undefined') module.exports = SV;
})(typeof window !== 'undefined' ? window : globalThis);
