/* Silent Deep: rules, the turn resolver, what each side sees, the monsters and the bots. Pure JS (browser and node).
 *
 * One full world (st) lives with the referee. Each side only ever gets its view:
 *   SD.alienView(st)       the fleet's holographic buoy grid: readings, pings, HIT/MISS, struck ships... never who.
 *   SD.subView(st, pid)    the Nautilus's instruments: itself, what it hears and sees, the splashes and pings.
 * Bots plan from a view (SD.botOrders(view, pid)), never from st. Orders are checked against the same fields a view
 * holds, so a client can check its own orders. Everything random comes from the seeded generator in st.rs, and all
 * positions are whole numbers, so every device replays a game exactly. Read DESIGN.md for the rules. */
(function (root) {
  'use strict';
  const N = 9, SQ = 10, MAPW = N * SQ, LIM = MAPW - 1;
  const COLS = 'ABCDEFGHI';
  const DRIVE = { stop: { range: 0, lvl: 0, name: 'All stop' }, silent: { range: 8, lvl: 1, name: 'Silent drive' }, cruise: { range: 15, lvl: 2, name: 'Cruise' }, flank: { range: 22, lvl: 3, name: 'Flank speed' } };
  const HEAR = [0, 7, 13, 19];             // buoys hear ripple level 1/2/3 within these
  const DEPTH_COST = 4, RAM_HIT = 6, CUT_R = 6, SURPRISE_R = 18, SNAG_R = 8;
  const PING_R = { shallow: 25, deep: 15 }, PING_WAIT = 3, CHARGE_R = 25, PROBE_TTL = 4, PROBE_SPEED = 12, PROBE_EARS = 20;
  const SUB_EARS = 35, PROBE_HEAR = 15, MON_EARS = 25, VIEWPORT = 10, FLARE_R = 15, DAZZLE_R = 12, SIGHT_R = 8;
  const RULES = { turns: 16, hull: 3, hull2: 2, charge: 6, decoys: 2, dock: 2, explore: 2, raid: 8, cliff: 0.5, ruins: 0.35, salvoScatter: 0.5 };
  const CARDS = { h0: { kind: 'harbour', h: 0 }, h1: { kind: 'harbour', h: 1 }, h2: { kind: 'harbour', h: 2 }, city: { kind: 'city' }, raid: { kind: 'raid' } };
  const HARBOUR_NAMES = ['Lincoln Island', 'Basalt Cove', 'Coral Gate'];
  const SUB_NAMES = ['Nautilus', 'Nereid'];
  const HUNTER_NAMES = ['Vexa', 'Skarn', 'Ixil', 'Orrh'];
  const TERRAIN = { '.': 'Open water', R: 'Rocks', T: 'Trench', K: 'Kelp forest', W: 'Wreck', V: 'Volcanic vents', C: 'The sunken city' };
  const PERSONAS = {
    ghost: { side: 'sub', name: 'Ghost', blurb: 'ran deep and silent and made for a harbour.' },
    raider: { side: 'sub', name: 'Raider', blurb: 'came looking for a fight: rams, cut cables, sunk hunters.' },
    trickster: { side: 'sub', name: 'Trickster', blurb: 'used decoys, surprise turns and the monsters against you.' },
    bombardier: { side: 'alien', name: 'Bombardier', blurb: 'fired salvos at every ripple.' },
    listener: { side: 'alien', name: 'Listener', blurb: 'pinged and dropped probes, and fired only when sure.' },
    warden: { side: 'alien', name: 'Warden', blurb: 'guarded the harbours and the sunken city.' }
  };
  const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const CVEC = [[0, -1], [0.7071, -0.7071], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071]];

  // ---------- small helpers (whole-number positions, IEEE-exact maths only: +, -, *, /, sqrt, round) ----------
  function rnd(st) { st.rs = (st.rs + 0x6D2B79F5) | 0; let t = st.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (st, n) => Math.floor(rnd(st) * n);
  function hashRng(a, b, c) { let s = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77) ^ Math.imul((c | 0) + 7, 0xC2B2AE3D)) | 0; const o = { rs: s }; return () => rnd(o); }
  const clone = o => JSON.parse(JSON.stringify(o));
  const d2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const dist = (a, b) => Math.sqrt(d2(a, b));
  const clampP = v => Math.max(1, Math.min(LIM - 1, v));
  const sqOf = p => ({ c: Math.max(0, Math.min(N - 1, Math.floor(p.x / SQ))), r: Math.max(0, Math.min(N - 1, Math.floor(p.y / SQ))) });
  const sqName = (c, r) => (typeof c === 'object' ? COLS[c.c] + (c.r + 1) : COLS[c] + (r + 1));
  const sqCentre = (c, r) => ({ x: c * SQ + 5, y: r * SQ + 5 });
  const parseSq = s => { const m = /^([A-I])([1-9])$/.exec(String(s || '').toUpperCase()); return m ? { c: COLS.indexOf(m[1]), r: +m[2] - 1 } : null; };
  const terr = (v, p) => v.terr[sqOf(p).r * N + sqOf(p).c];
  const terrSq = (v, c, r) => (c < 0 || r < 0 || c >= N || r >= N ? 'X' : v.terr[r * N + c]);
  const isHarbourSq = (v, c, r) => v.harbours.some(h => h.c === c && h.r === r);
  // the compass point of a direction (0 north, clockwise), without trig: tan(22.5deg) = 0.41421356
  function compass(dx, dy) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax < 0.41421356 * ay) return dy < 0 ? 0 : 4;
    if (ay < 0.41421356 * ax) return dx > 0 ? 2 : 6;
    return dx > 0 ? (dy < 0 ? 1 : 3) : (dy < 0 ? 7 : 5);
  }
  // is a straight line clear? subs: rocks; ships: rocks and harbours
  function lineClear(v, a, b, ship) {
    const n = Math.max(1, Math.ceil(Math.sqrt(d2(a, b))));
    for (let k = 0; k <= n; k++) {
      const p = { x: Math.round(a.x + (b.x - a.x) * k / n), y: Math.round(a.y + (b.y - a.y) * k / n) };
      if (p.x < 0 || p.y < 0 || p.x > LIM || p.y > LIM) return false;
      const s = sqOf(p), t = terrSq(v, s.c, s.r);
      if (t === 'R') return false;
      if (ship && isHarbourSq(v, s.c, s.r)) return false;
    }
    return true;
  }
  // walk from a toward b for at most len, stopping before anything that blocks
  function walk(v, a, b, len, ship) {
    const L = dist(a, b); if (L < 0.5 || len <= 0) return { x: a.x, y: a.y };
    const k = Math.min(1, len / L), n = Math.max(1, Math.ceil(L * k));
    let last = { x: a.x, y: a.y };
    for (let i = 1; i <= n; i++) {
      const p = { x: clampP(Math.round(a.x + (b.x - a.x) * k * i / n)), y: clampP(Math.round(a.y + (b.y - a.y) * k * i / n)) };
      const s = sqOf(p), t = terrSq(v, s.c, s.r); if (t === 'R' || (ship && isHarbourSq(v, s.c, s.r))) break;
      last = p;
    }
    return last;
  }
  const inMap = p => p && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 1 && p.y >= 1 && p.x <= LIM - 1 && p.y <= LIM - 1;
  const pathLen = (from, pts) => { let L = 0, a = from; for (const p of pts) { L += dist(a, p); a = p; } return L; };
  function midOf(from, pts) {
    const all = [from].concat(pts), L = pathLen(from, pts); if (L < 0.5) return { x: from.x, y: from.y };
    let half = L / 2; for (let i = 1; i < all.length; i++) { const s = dist(all[i - 1], all[i]); if (s >= half) { const k = half / s; return { x: Math.round(all[i - 1].x + (all[i].x - all[i - 1].x) * k), y: Math.round(all[i - 1].y + (all[i].y - all[i - 1].y) * k) }; } half -= s; }
    return { x: all[all.length - 1].x, y: all[all.length - 1].y };
  }

  // ---------- the sea: a new layout each game ----------
  function makeSea(st, twoSubs) {
    const terr = new Array(N * N).fill('.');
    const set = (c, r, t) => { terr[r * N + c] = t; };
    const get = (c, r) => terr[r * N + c];
    const buoySq = new Set(); for (const r of [1, 3, 5, 7]) for (const c of [1, 3, 5, 7]) buoySq.add(c + ',' + r);
    // harbours: one on each of the west, north and east edges
    const harbours = [
      { id: 0, name: HARBOUR_NAMES[0], c: 0, r: 1 + rint(st, 4) },
      { id: 1, name: HARBOUR_NAMES[1], c: 1 + rint(st, 7), r: 0 },
      { id: 2, name: HARBOUR_NAMES[2], c: 8, r: 1 + rint(st, 4) }
    ];
    const shuffleNames = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = rint(st, i + 1); [shuffleNames[i], shuffleNames[j]] = [shuffleNames[j], shuffleNames[i]]; }
    harbours.forEach((h, i) => { h.name = HARBOUR_NAMES[shuffleNames[i]]; });
    const reserved = new Set(harbours.map(h => h.c + ',' + h.r));
    // the fleet's start squares and the south row (the sub's water) stay open
    for (const k of ['4,2', '2,3', '4,4', '6,3', '2,4', '6,4', '4,3']) reserved.add(k);
    const city = { c: 3 + rint(st, 3), r: 4 + rint(st, 2) }; set(city.c, city.r, 'C'); reserved.add(city.c + ',' + city.r);
    const free = (c, r, open) => c >= 0 && r >= 0 && c < N && r < N && get(c, r) === '.' && !reserved.has(c + ',' + r) && (!open || !buoySq.has(c + ',' + r)) && !harbours.some(h => Math.abs(h.c - c) + Math.abs(h.r - r) <= 1);
    const place = (t, n, rows, open) => { let k = 0, guard = 0; while (k < n && guard++ < 400) { const c = rint(st, N), r = rows[0] + rint(st, rows[1] - rows[0] + 1); if (!free(c, r, open)) continue; set(c, r, t); k++; } };
    place('R', 3 + rint(st, 2), [1, 7], true);
    // the trench: a line of three
    for (let g = 0; g < 200; g++) { const horiz = rnd(st) < 0.5, c = rint(st, horiz ? N - 2 : N), r = 3 + rint(st, horiz ? 5 : 3); const sq = [0, 1, 2].map(i => horiz ? [c + i, r] : [c, r + i]); if (sq.every(([x, y]) => free(x, y, false))) { sq.forEach(([x, y]) => set(x, y, 'T')); break; } }
    // kelp: a pair and a single
    for (let g = 0; g < 200; g++) { const c = rint(st, N - 1), r = 2 + rint(st, 6); if (free(c, r) && free(c + 1, r)) { set(c, r, 'K'); set(c + 1, r, 'K'); break; } }
    place('K', 1, [2, 7]); place('W', 2, [2, 7]); place('V', 2, [2, 7]);
    // buoys on the 4 by 4 lattice (skipping rocks)
    const buoys = []; let bi = 0;
    for (const r of [1, 3, 5, 7]) for (const c of [1, 3, 5, 7]) { if (get(c, r) === 'R') continue; const p = sqCentre(c, r); buoys.push({ id: bi++, name: sqName(c, r), x: p.x, y: p.y, alive: true }); }
    // the current: two rows, east or west
    const current = { r0: 2 + rint(st, 5), dir: rnd(st) < 0.5 ? 1 : -1 };
    return { terr, harbours, city, buoys, current };
  }
  function weatherPlan(st, turns) {
    const plan = []; for (let t = 0; t <= turns + 1; t++) plan.push({ kind: 'clear', band: null });
    const s = 3 + rint(st, 7), west = rnd(st) < 0.5, len = 5 + rint(st, 2);
    for (let k = 0; k < len && s + k <= turns + 1; k++) { const c0 = west ? -2 + k * 2 : N - 1 - k * 2; plan[s + k] = { kind: 'storm', band: [Math.max(0, c0), Math.min(N - 1, c0 + 2)] }; if (plan[s + k].band[0] > plan[s + k].band[1]) plan[s + k] = { kind: 'clear', band: null }; }
    for (let f = 0; f < 2; f++) { const t0 = 1 + rint(st, turns - 1); for (let k = 0; k < 2; k++) if (plan[t0 + k] && plan[t0 + k].kind === 'clear') plan[t0 + k] = { kind: 'fog', band: null }; }
    return plan;
  }

  // ---------- setup ----------
  /* opts: { seed, mode: 'hunt'|'coop'|'duel', obj: 'card'|'harbour'|'raid', turns,
   *         players: [{ name, cid, bot, side: 'sub'|'alien', persona? }] } (1 sub, or 2 for coop/duel; 1 to 3 aliens) */
  function newGame(opts) {
    const seed = (opts.seed != null ? opts.seed : Math.floor(Math.random() * 2 ** 31)) | 0;
    const list = (opts.players || []).slice(0, 4);
    const subsP = list.filter(p => p.side === 'sub'), alP = list.filter(p => p.side !== 'sub');
    const mode = subsP.length >= 2 ? (opts.mode === 'duel' ? 'duel' : 'coop') : 'hunt';
    if (!subsP.length || !alP.length) throw new Error('Silent Deep needs a submarine and at least one alien commander.');
    if (subsP.length > 2 || alP.length > 3) throw new Error('At most 2 submarines and 3 alien commanders.');
    const st = { v: 0, gid: seed, seed0: seed, rs: seed ^ 0x5D33F00D, opts: { mode, obj: ['card', 'harbour', 'raid'].includes(opts.obj) ? opts.obj : 'card', turns: opts.turns || RULES.turns },
      players: [], turn: 1, phase: 'plan', ships: [], probes: [], subs: [], monsters: [], decoys: [], noise: [], orders: {}, ahist: [], shist: {}, winner: null, winners: [], reason: '', nextId: 1, relayDown: false, spareBuoys: 4, probeStock: 6, fx: { seq: 0 } };
    const order = subsP.concat(alP);
    const pers = { sub: ['ghost', 'raider', 'trickster'], alien: ['bombardier', 'listener', 'warden'] };
    order.forEach((p, i) => {
      const side = p.side === 'sub' ? 'sub' : 'alien', roll = rint(st, 3); // always roll, so a replay with known personas rebuilds the same sea
      st.players.push({ id: i, name: String(p.name || (side === 'sub' ? 'Captain' : 'Commander')).slice(0, 16), cid: p.cid || null, bot: !!p.bot, side,
        persona: p.bot ? (PERSONAS[p.persona] && PERSONAS[p.persona].side === side ? p.persona : pers[side][roll]) : null });
    });
    const sea = makeSea(st, subsP.length > 1); Object.assign(st, { terr: sea.terr, harbours: sea.harbours, city: sea.city, buoys: sea.buoys, current: sea.current });
    st.weatherPlan = weatherPlan(st, st.opts.turns); st.weather = st.weatherPlan[1];
    // the fleet
    const alIds = st.players.filter(p => p.side === 'alien').map(p => p.id);
    const shipDefs = [{ kind: 'spire', name: 'The Spire', x: 45, y: 25 }, { kind: 'hunter', name: HUNTER_NAMES[0], x: 25, y: 42 }, { kind: 'hunter', name: HUNTER_NAMES[1], x: 45, y: 45 }, { kind: 'hunter', name: HUNTER_NAMES[2], x: 65, y: 42 }];
    if (subsP.length > 1) shipDefs.push({ kind: 'hunter', name: HUNTER_NAMES[3], x: 45, y: 35 });
    // ships are dealt out: the Spire and the first hunter to the first commander, and so on
    const deal = alIds.length === 1 ? shipDefs.map(() => alIds[0]) : alIds.length === 2 ? shipDefs.map((_, i) => alIds[i < 2 ? 0 : 1]) : shipDefs.map((_, i) => alIds[i === 0 || i === 1 ? 0 : i === 2 || i === 4 ? 1 : 2]);
    shipDefs.forEach((d, i) => { const p = fixStart(st, d); st.ships.push({ id: i, kind: d.kind, name: d.name, owner: deal[i], x: p.x, y: p.y, hull: d.kind === 'spire' ? 4 : 2, max: d.kind === 'spire' ? 4 : 2, alive: true, pingAt: 1, shield: false }); });
    // the subs: somewhere on the south edge, deep, out of sight
    const subPl = st.players.filter(p => p.side === 'sub');
    subPl.forEach((p, i) => {
      let x, y, g = 0; do { x = 8 + rint(st, 74); y = 82 + rint(st, 6); g++; } while (g < 200 && (terr(st, { x, y }) === 'R' || st.subs.some(s => Math.abs(s.x - x) < 25)));
      st.subs.push({ id: i, owner: p.id, name: SUB_NAMES[i], x, y, depth: 'deep', hull: subPl.length > 1 ? RULES.hull2 : RULES.hull, charge: RULES.charge, decoys: RULES.decoys, alive: true, card: st.opts.obj === 'raid' ? 'raid' : null, dock: 0, explore: 0, score: 0, done: false,
        track: [{ x, y, depth: 'deep', turn: 0 }], buoys: st.buoys.map(b => ({ id: b.id, name: b.name, x: b.x, y: b.y, alive: true })) });
      st.shist[p.id] = [];
    });
    // the monsters, away from the subs
    const mons = [['squid', 3], ['serpent', 4], ['jelly', 0]];
    for (const [kind, hp] of mons) {
      let x, y, g = 0; do { x = 10 + rint(st, 70); y = 25 + rint(st, 45); g++; } while (g < 300 && (terr(st, { x, y }) === 'R' || st.subs.some(s => dist(s, { x, y }) < 28) || st.monsters.some(m => dist(m, { x, y }) < 20)));
      st.monsters.push({ id: st.monsters.length, kind, x, y, depth: kind === 'jelly' ? 'shallow' : 'deep', hp, max: hp, alive: true, mood: 'roam', tgt: null, flee: 0, angry: null, home: { x, y }, track: [{ x, y }] });
    }
    st.ahist = [];
    return st;
  }
  function fixStart(st, d) { let p = { x: d.x, y: d.y }; for (let k = 0; k < 30 && terr(st, p) !== '.'; k++) p = { x: clampP(d.x + (k % 5 - 2) * 6), y: clampP(d.y + (Math.floor(k / 5) - 2) * 6) }; return p; }

  // ---------- who plays what ----------
  const subOf = (v, pid) => (v.subs || []).find(s => s.owner === pid) || (v.me && v.me.owner === pid ? v.me : null);
  const shipsOf = (v, pid) => (v.ships || []).filter(s => s.owner === pid && s.alive);
  function hasUnits(st, pid) { const p = st.players[pid]; if (!p) return false; return p.side === 'sub' ? !!st.subs.find(s => s.owner === pid && s.alive && !s.done) : st.ships.some(s => s.owner === pid && s.alive); }
  const waitingFor = st => st.phase !== 'plan' ? [] : st.players.filter(p => hasUnits(st, p.id) && !st.orders[p.id]).map(p => p.id);
  const sidePlayers = (st, side) => st.players.filter(p => p.side === side);

  // ---------- orders ----------
  /* Sub:   { t:'sub', card?, drive, depth, legs:[{x,y}] (0-2), act: null | {k:'ram', what:'ship'|'mon'|'probe'|'sub', id}
   *         | {k:'cut', buoy} | {k:'flare'} | {k:'shock'} | {k:'decoy', dir:0-7} }
   * Alien: { t:'alien', ships: { [id]: { to:{x,y}, act: null | {k:'salvo', sq:'B7'} | {k:'charge', sq} | {k:'ping'} | {k:'probe'}
   *         | {k:'tow', buoy} | {k:'lay'} | {k:'shield'} } } }
   * v may be the full state or the player's own view: only the fields both hold are read. */
  function subRange(sub, drive, depth) { return Math.max(0, DRIVE[drive].range - (depth !== sub.depth ? DEPTH_COST : 0)); }
  function checkSub(v, pid, o) {
    const s = subOf(v, pid); if (!s || !s.alive) return 'Your submarine is gone.';
    if (!o || o.t !== 'sub') return 'No orders.';
    if (v.turn === 1 && !s.card && (v.opts.obj !== 'raid')) { if (!CARDS[o.card]) return 'Pick your secret objective first.'; if (v.opts.obj === 'harbour' && CARDS[o.card].kind !== 'harbour') return 'This game is harbours only.'; }
    if (!DRIVE[o.drive]) return 'Pick a speed.';
    if (o.depth !== 'shallow' && o.depth !== 'deep') return 'Pick a depth.';
    if (o.drive === 'silent' && s.charge < 1) return 'The batteries are flat: no silent drive.';
    if (o.drive === 'flank' && o.depth === 'deep' && !(o.act && o.act.k === 'ram')) return 'Flank speed only above the thermal layer.';
    const legs = Array.isArray(o.legs) ? o.legs : null; if (!legs || legs.length > 2) return 'Plot one or two legs.';
    if (o.drive === 'stop' && legs.length) return 'All stop means no course.';
    const ramming = o.act && o.act.k === 'ram';
    if (!ramming) {
      let a = s; for (const p of legs) { if (!inMap(p)) return 'That course leaves the sea.'; if (!lineClear(v, a, p, false)) return 'Rocks in the way.'; a = p; }
      if (pathLen(s, legs) > subRange(s, o.drive, o.depth) + 1e-9) return 'Too far for that speed.';
    }
    const a = o.act;
    if (a) {
      const charge = s.charge - (o.drive === 'silent' ? 1 : 0);
      if (a.k === 'ram') { if (!['ship', 'mon', 'probe', 'sub'].includes(a.what) || !Number.isInteger(a.id)) return 'Ram what?'; if (v.me && !rammable(v, a)) return 'You can only ram something you can see.'; }
      else if (a.k === 'cut') { const b = (v.me ? v.me.buoys : v.buoys).find(q => q.id === a.buoy && q.alive); if (!b) return 'No such buoy.'; const e = legs.length ? legs[legs.length - 1] : s; if (o.depth !== 'shallow' || dist(e, b) > CUT_R) return 'End shallow within 6 of the buoy to cut it.'; }
      else if (a.k === 'flare') { if (charge < 1) return 'Not enough charge for a flare.'; }
      else if (a.k === 'shock') { if (charge < 2) return 'Electrifying the hull needs 2 charge.'; }
      else if (a.k === 'decoy') { if (s.decoys <= 0) return 'No decoys left.'; if (!Number.isInteger(a.dir) || a.dir < 0 || a.dir > 7) return 'Pick the decoy\'s direction.'; }
      else return 'Unknown action.';
    }
    return null;
  }
  function rammable(sv, a) {
    if (a.what === 'ship') return sv.ships.some(c => c.id === a.id && c.exact && dist(c, sv.me) <= 40);
    if (a.what === 'mon') return sv.contacts.some(c => c.what === 'mon' && c.id === a.id && c.exact);
    if (a.what === 'probe') return sv.contacts.some(c => c.what === 'probe' && c.id === a.id && c.exact);
    if (a.what === 'sub') return sv.contacts.some(c => c.what === 'sub' && c.id === a.id && c.exact);
    return false;
  }
  function checkAlien(v, pid, o) {
    if (!o || o.t !== 'alien' || !o.ships) return 'No orders.';
    const mine = shipsOf(v, pid); if (!mine.length) return 'You have no ships.';
    let probes = v.probeStock, lays = v.spareBuoys;
    for (const s of mine) {
      const q = o.ships[s.id]; if (!q) return `No orders for ${s.name}.`;
      const to = q.to || { x: s.x, y: s.y }; if (!inMap(to)) return `${s.name} can't leave the sea.`;
      const sp = s.kind === 'spire' ? 8 : 20; if (d2(s, to) > sp * sp) return `${s.name} can't go that far.`;
      if (!lineClear(v, s, to, true)) return `${s.name} would hit rocks or a harbour's cliffs.`;
      const a = q.act; if (!a) continue;
      if (a.k === 'salvo' || a.k === 'charge') { const sq = parseSq(a.sq); if (!sq) return 'Name a square.'; if (a.k === 'charge') { if (s.kind !== 'hunter') return 'Only hunters carry deep charges.'; if (dist(to, sqCentre(sq.c, sq.r)) > CHARGE_R) return 'Too far for a deep charge (25).'; } }
      else if (a.k === 'ping') { if (s.kind !== 'hunter') return 'Only hunters ping.'; if (s.pingAt > v.turn) return `${s.name}'s sonar is recharging.`; }
      else if (a.k === 'probe') { if (--probes < 0) return 'No probes left.'; }
      else if (a.k === 'tow') { if (s.kind !== 'hunter') return 'Only hunters tow buoys.'; const b = v.buoys.find(q2 => q2.id === a.buoy && q2.alive); if (!b || dist(b, s) > 10) return 'Tow a buoy within 10.'; }
      else if (a.k === 'lay') { if (s.kind !== 'spire') return 'Only the Spire lays buoys.'; if (--lays < 0) return 'No spare buoys.'; }
      else if (a.k === 'shield') { if (s.kind !== 'spire') return 'Only the Spire has a shield dome.'; }
      else return 'Unknown action.';
    }
    return null;
  }
  function checkOrders(v, pid, o) {
    if (v.phase !== 'plan') return 'Not now.';
    const p = v.players[pid]; if (!p) return 'Who are you?';
    return p.side === 'sub' ? checkSub(v, pid, o) : checkAlien(v, pid, o);
  }
  function apply(state, pid, o) {
    const err = checkOrders(state, pid, o); if (err) throw new Error(err);
    if (!waitingFor(state).includes(pid)) throw new Error('Orders already in.');
    const st = clone(state); st.v++; st.orders[pid] = clone(o);
    if (!waitingFor(st).length) resolve(st);
    return st;
  }

  // ---------- resolving a turn ----------
  function resolve(st) {
    const T = st.turn, W = st.weatherPlan[T] || { kind: 'clear', band: null }; st.weather = W;
    const A = { turn: T, weather: W, moves: [], salvos: [], pings: [], drops: [], lays: [], tows: [], shields: [], readings: [], probeReports: [], probeMoves: [], struck: [], buoysLost: [], probesLost: [], probesExpired: [], sightings: [], glows: [], wrecks: [] };
    const SV = {}; for (const s of st.subs) SV[s.owner] = { turn: T, weather: W, path: [], pings: [], splashes: [], hits: [], seen: [], events: [], shadowers: [], ram: null, cut: null };
    const subO = {}, shipO = {};
    for (const p of st.players) { const o = st.orders[p.id]; if (!o) continue; if (p.side === 'sub') { const s = st.subs.find(b => b.owner === p.id); if (s) subO[s.id] = o; } else Object.assign(shipO, o.ships || {}); }
    // the secret cards are set with the first orders
    for (const s of st.subs) { const o = subO[s.id]; if (!s.card && o && CARDS[o.card]) s.card = o.card; if (!s.card) s.card = st.opts.obj === 'harbour' ? 'h0' : st.opts.obj === 'raid' ? 'raid' : 'raid'; }
    const noise = []; // what the monsters will notice next turn
    const src = [];   // every moving thing under water: ripple sources this turn
    const nextNoise = (x, y, str, kind, ship) => noise.push({ x, y, str, kind, ship: ship == null ? null : ship });
    // 1. monsters move (they act on what they noticed last turn)
    for (const m of st.monsters) if (m.alive) moveMonster(st, m);
    // 2. probes swim after the nearest audible contact (where it was at the start of the turn)
    const startPos = {}; for (const s of st.subs) startPos['s' + s.id] = { x: s.x, y: s.y };
    for (const pr of st.probes) {
      if (!pr.alive) continue; const from = { x: pr.x, y: pr.y };
      if (pr.blind > 0) { pr.blind--; A.probeMoves.push({ probe: pr.id, from, to: from }); continue; }
      const cands = audibleThings(st).filter(c => dist(c, pr) <= PROBE_EARS && terr(st, c) !== 'K');
      cands.sort((a, b) => d2(a, pr) - d2(b, pr));
      if (cands.length) { const e = walk(st, pr, cands[0], PROBE_SPEED, false); pr.x = e.x; pr.y = e.y; }
      A.probeMoves.push({ probe: pr.id, from, to: { x: pr.x, y: pr.y } });
    }
    // 3. ships move
    for (const s of st.ships) {
      if (!s.alive) continue; const q = shipO[s.id] || { to: { x: s.x, y: s.y } }; const from = { x: s.x, y: s.y }, to = q.to || from;
      s.x = to.x; s.y = to.y; s.shield = !!(q.act && q.act.k === 'shield' && s.kind === 'spire'); s.acted = q.act || null;
      A.moves.push({ ship: s.id, from, to: { x: s.x, y: s.y } });
      if (s.shield) A.shields.push(s.id);
      if (q.act && q.act.k === 'tow') { const b = st.buoys.find(x => x.id === q.act.buoy && x.alive); if (b && dist(b, from) <= 10) { b.x = s.x; b.y = s.y; A.tows.push({ ship: s.id, buoy: b.id, to: { x: b.x, y: b.y } }); } }
    }
    // 4. decoys swim
    for (const d of st.decoys) { if (!d.alive) continue; const from = { x: d.x, y: d.y }, v = CVEC[d.dir], e = walk(st, d, { x: clampP(Math.round(d.x + v[0] * 15)), y: clampP(Math.round(d.y + v[1] * 15)) }, 15, false); d.x = e.x; d.y = e.y; d.ttl--; src.push({ kind: 'decoy', ref: d, from, legs: [{ x: d.x, y: d.y }], lvl: 2, depth: 'deep', head: d.dir }); }
    // 5. the subs move (a ram homes on where its target ends up)
    for (const s of st.subs) {
      if (!s.alive || s.done) continue; const o = subO[s.id] || { drive: 'stop', depth: s.depth, legs: [], act: null }, sv = SV[s.owner];
      const from = { x: s.x, y: s.y, depth: s.depth }; let legs = (o.legs || []).map(p => ({ x: p.x, y: p.y })), depth = o.depth, drive = o.drive, lvl;
      if (o.drive === 'silent') s.charge = Math.max(0, s.charge - 1);
      const act = o.act || null; s.acting = act;
      if (act && act.k === 'ram') {
        const tgt = ramTarget(st, act); drive = 'flank';
        if (act.what === 'ship') depth = 'shallow';
        if (tgt) { const range = DRIVE.flank.range - (depth !== s.depth ? DEPTH_COST : 0), L = dist(s, tgt); const e = walk(st, s, tgt, Math.max(0, Math.min(range, L - 3)), false); legs = e.x === s.x && e.y === s.y ? [] : [e]; }
        else legs = [];
      }
      const end = legs.length ? legs[legs.length - 1] : { x: s.x, y: s.y };
      s.x = end.x; s.y = end.y; s.depth = depth; s.drive = drive;
      // the surprise turn: doubling back more than 120 degrees
      let surprise = false;
      if (legs.length === 2 && !(act && act.k === 'ram')) { const a = { x: legs[0].x - from.x, y: legs[0].y - from.y }, b = { x: legs[1].x - legs[0].x, y: legs[1].y - legs[0].y }, la = Math.sqrt(a.x * a.x + a.y * a.y), lb = Math.sqrt(b.x * b.x + b.y * b.y); if (la >= 4 && lb >= 5 && (a.x * b.x + a.y * b.y) < -0.5 * la * lb) surprise = true; }
      s.surprise = surprise;
      lvl = DRIVE[drive].lvl + (depth !== from.depth ? 1 : 0);
      if (act && act.k === 'ram') lvl = 3;
      if (act && act.k === 'cut') lvl = Math.max(lvl, 2);
      if (depth === 'deep' && !(act && act.k === 'ram')) { lvl -= 1; if (terr(st, s) === 'T') lvl -= 1; }
      // mooring in a harbour mouth rattles the chains
      const hk = CARDS[s.card]; if (hk && hk.kind === 'harbour' && depth === 'shallow') { const h = st.harbours[hk.h], q = sqOf(s); if (q.c === h.c && q.r === h.r) lvl = Math.max(lvl, 2); }
      if (drive === 'stop' && depth === 'deep' && terr(st, s) === 'W') lvl = 0;
      lvl = Math.max(0, Math.min(3, lvl));
      const lastLeg = legs.length ? [legs.length > 1 ? legs[legs.length - 2] : from, legs[legs.length - 1]] : null;
      const headLeg = surprise ? [from, legs[0]] : lastLeg;
      const head = headLeg && dist(headLeg[0], headLeg[1]) >= 4 ? compass(headLeg[1].x - headLeg[0].x, headLeg[1].y - headLeg[0].y) : null;
      src.push({ kind: 'sub', ref: s, from, legs, lvl, depth, head });
      s.lastLvl = lvl;
      if ((drive === 'stop') || (drive === 'cruise' && depth === 'shallow')) s.charge = Math.min(RULES.charge, s.charge + 1);
      sv.path = [{ x: from.x, y: from.y }].concat(legs); sv.from = from; sv.depth = depth; sv.drive = drive; sv.lvl = lvl; sv.surprise = surprise;
      if (lvl >= 2) nextNoise(s.x, s.y, lvl, 'ripple');
    }
    // 6. the current
    const inCurrent = p => { const r = sqOf(p).r; return r === st.current.r0 || r === st.current.r0 + 1; };
    const drift = o => { if (!inCurrent(o)) return; const p = { x: clampP(o.x + 4 * st.current.dir), y: o.y }; if (terr(st, p) !== 'R') { o.x = p.x; } };
    for (const s of st.subs) if (s.alive && !s.done) drift(s);
    for (const m of st.monsters) if (m.alive) drift(m);
    for (const pr of st.probes) if (pr.alive) drift(pr);
    for (const d of st.decoys) if (d.alive) drift(d);
    // 7. rams, cuts, the surprise turn's catch
    for (const s of st.subs) {
      if (!s.alive || s.done) continue; const act = s.acting, sv = SV[s.owner];
      if (act && act.k === 'ram') {
        const tgt = ramTarget(st, act); const ok = tgt && dist(s, tgt) <= RAM_HIT && (act.what !== 'ship' || s.depth === 'shallow');
        const r = { what: act.what, id: act.id, hit: !!ok, x: s.x, y: s.y };
        if (ok) {
          if (act.what === 'ship') {
            const sh = tgt.obj;
            if (sh.shield) { damageSub(st, s, 'dome', SV, A); r.bounced = true; A.struck.push({ ship: sh.id, dmg: 0, shielded: true, x: sh.x, y: sh.y }); }
            else { damageShip(st, sh, 1, A, s); r.dmg = 1; r.sunk = !sh.alive; }
            A.sightings.push({ x: s.x, y: s.y });
          } else if (act.what === 'mon') { const m = tgt.obj; hurtMonster(st, m, 2, 'ram', s); r.killed = !m.alive; }
          else if (act.what === 'probe') { const pr = tgt.obj; pr.alive = false; A.probesLost.push(pr.id); s.score += 1; }
          else if (act.what === 'sub') { damageSub(st, tgt.obj, 'ram', SV, A); }
        }
        nextNoise(s.x, s.y, 3, 'ram'); sv.ram = r;
      }
      if (act && act.k === 'cut') {
        const b = st.buoys.find(q => q.id === act.buoy && q.alive);
        if (b && s.depth === 'shallow' && dist(s, b) <= CUT_R) { b.alive = false; A.buoysLost.push(b.id); s.score += 1; sv.cut = { buoy: b.id, ok: true }; const kb = s.buoys.find(q => q.id === b.id); if (kb) kb.alive = false; }
        else sv.cut = { buoy: act.buoy, ok: false };
      }
      if (s.surprise) {
        const at = sv.from;
        for (const pr of st.probes) if (pr.alive && (dist(pr, at) <= SURPRISE_R || dist(pr, s) <= SURPRISE_R)) {
          const snag = dist(pr, s) <= SNAG_R; sv.shadowers.push({ what: 'probe', id: pr.id, x: pr.x, y: pr.y, snagged: snag });
          if (snag) { pr.alive = false; A.probesLost.push(pr.id); s.score += 1; }
        }
        for (const m of st.monsters) if (m.alive && (dist(m, at) <= SURPRISE_R || dist(m, s) <= SURPRISE_R)) sv.shadowers.push({ what: 'mon', id: m.id, kind: m.kind, x: m.x, y: m.y });
        for (const o2 of st.subs) if (o2 !== s && o2.alive && st.opts.mode === 'duel' && (dist(o2, at) <= SURPRISE_R || dist(o2, s) <= SURPRISE_R)) sv.shadowers.push({ what: 'sub', id: o2.id, x: o2.x, y: o2.y });
      }
      if (act && act.k === 'flare') { s.charge = Math.max(0, s.charge - 1); A.glows.push({ x: clampP(s.x + rint(st, 5) - 2), y: clampP(s.y + rint(st, 5) - 2) }); nextNoise(s.x, s.y, 0, 'flare'); sv.events.push({ k: 'flare' }); for (const pr of st.probes) if (pr.alive && dist(pr, s) <= FLARE_R) pr.blind = 1; }
      if (act && act.k === 'shock') { s.charge = Math.max(0, s.charge - 2); s.shocked = true; sv.events.push({ k: 'shock' }); } else s.shocked = false;
      if (act && act.k === 'decoy' && s.decoys > 0) { s.decoys--; const d = { id: st.nextId++, sub: s.id, x: s.x, y: s.y, depth: 'deep', dir: act.dir, ttl: 3, alive: true }; st.decoys.push(d); sv.events.push({ k: 'decoy', id: d.id, dir: act.dir }); }
    }
    // 8. monster attacks
    const flared = st.subs.filter(s => s.alive && s.acting && s.acting.k === 'flare');
    for (const m of st.monsters) {
      if (!m.alive || m.kind === 'jelly') continue;
      if (flared.some(s => dist(s, m) <= FLARE_R)) { m.flee = Math.max(m.flee, 1); m.mood = 'roam'; continue; }
      if (m.flee > 0) continue;
      const near = [];
      for (const s of st.subs) if (s.alive && !s.done && dist(s, m) <= 7) near.push({ k: 'sub', o: s, d: d2(s, m) });
      for (const pr of st.probes) if (pr.alive && dist(pr, m) <= 7) near.push({ k: 'probe', o: pr, d: d2(pr, m) });
      for (const dc of st.decoys) if (dc.alive && dist(dc, m) <= 7) near.push({ k: 'decoy', o: dc, d: d2(dc, m) });
      for (const sh of st.ships) if (sh.alive && dist(sh, m) <= 8 && (m.baitShip === sh.id || m.angry === sh.id)) near.push({ k: 'ship', o: sh, d: d2(sh, m) - 1000 });
      if (!near.length) continue;
      near.sort((a, b) => a.d - b.d); const tg = near[0]; m.attacked = true; m.mood = 'attack';
      if (tg.k === 'sub') { const s = tg.o; if (s.shocked) { hurtMonster(st, m, 1, 'shock', s); m.flee = 2; SV[s.owner].events.push({ k: 'shocked', mon: m.kind }); } else { damageSub(st, s, m.kind, SV, A); m.flee = 1; } }
      else if (tg.k === 'probe') { tg.o.alive = false; A.probesLost.push(tg.o.id); }
      else if (tg.k === 'decoy') { tg.o.alive = false; }
      else if (tg.k === 'ship') { m.depth = 'shallow'; damageShip(st, tg.o, 1, A, null); m.flee = 1; m.baitShip = null; m.angry = null; }
    }
    // the squid sometimes pulls a buoy down; the jellyfish sting
    for (const m of st.monsters) {
      if (!m.alive) continue;
      if (m.kind === 'squid' && m.depth === 'shallow') { const b = st.buoys.find(q => q.alive && dist(q, m) <= 6); if (b && rnd(st) < 0.35) { b.alive = false; A.buoysLost.push(b.id); } }
      if (m.kind === 'jelly') for (const s of st.subs) if (s.alive && dist(s, m) <= 7) { s.charge = Math.max(0, s.charge - 1); SV[s.owner].events.push({ k: 'stung' }); }
    }
    // 9. the fleet's weapons
    const dazzled = new Set(); for (const s of flared) if (s.depth === 'shallow') for (const sh of st.ships) if (sh.alive && dist(sh, s) <= DAZZLE_R) dazzled.add(sh.id);
    for (const sh of st.ships) {
      if (!sh.alive) continue; const q = shipO[sh.id], a = q && q.act; if (!a) continue;
      if (a.k === 'ping') {
        sh.pingAt = T + PING_WAIT;
        const contacts = [];
        for (const t of underwater(st)) {
          if (t.kind === 'sub' && t.o.drive === 'stop' && t.o.depth === 'deep' && terr(st, t.o) === 'W') continue;
          if (dist(t.o, sh) > PING_R[t.o.depth]) continue;
          const kelp = terr(st, t.o) === 'K'; const sqc = sqCentre(sqOf(t.o).c, sqOf(t.o).r);
          contacts.push({ x: kelp ? sqc.x : t.o.x, y: kelp ? sqc.y : t.o.y, depth: t.o.depth, kelp });
        }
        shuffle(st, contacts); A.pings.push({ ship: sh.id, at: { x: sh.x, y: sh.y }, contacts });
        for (const s of st.subs) if (s.alive && SV[s.owner]) { const found = dist(s, sh) <= PING_R[s.depth] && !(s.drive === 'stop' && s.depth === 'deep' && terr(st, s) === 'W'); SV[s.owner].pings.push({ ship: sh.id, kind: sh.kind, x: sh.x, y: sh.y, found }); }
        nextNoise(sh.x, sh.y, 3, 'ping', sh.id);
      }
    }
    const hitList = [];
    for (const sh of st.ships) {
      if (!sh.alive) continue; const q = shipO[sh.id], a = q && q.act; if (!a || (a.k !== 'salvo' && a.k !== 'charge')) continue;
      let sq = parseSq(a.sq); const aim = { c: sq.c, r: sq.r }; let cliff = false, scattered = false;
      const nb = () => { const opts = []; for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if ((dc || dr) && sq.c + dc >= 0 && sq.c + dc < N && sq.r + dr >= 0 && sq.r + dr < N) opts.push({ c: sq.c + dc, r: sq.r + dr }); return opts[rint(st, opts.length)]; };
      if (a.k === 'salvo' && dazzled.has(sh.id)) { sq = nb(); scattered = true; }
      else if (a.k === 'salvo' && W.kind === 'storm' && sq.c >= W.band[0] && sq.c <= W.band[1] && rnd(st) < RULES.salvoScatter) { sq = nb(); scattered = true; }
      if (a.k === 'salvo' && isHarbourSq(st, sq.c, sq.r) && rnd(st) < RULES.cliff) cliff = true;
      if (a.k === 'charge' && sq.c === st.city.c && sq.r === st.city.r && rnd(st) < RULES.ruins) cliff = true; // the city's ruins shelter it
      const depth = a.k === 'salvo' ? 'shallow' : 'deep';
      const rec = { ship: sh.id, kind: a.k, aim, sq, result: 'miss', cliff, scattered };
      if (!cliff) {
        const inSq = o => { const s2 = sqOf(o); return s2.c === sq.c && s2.r === sq.r; };
        for (const t of underwater(st)) if (t.o.depth === depth && inSq(t.o)) hitList.push({ t, rec, sh });
        if (a.k === 'charge') for (const pr of st.probes) if (pr.alive && inSq(pr)) { pr.alive = false; A.probesLost.push(pr.id); }
      }
      A.salvos.push(rec);
      for (const s of st.subs) if (s.alive && SV[s.owner]) SV[s.owner].splashes.push({ c: sq.c, r: sq.r, kind: a.k, cliff });
      const cc = sqCentre(sq.c, sq.r); nextNoise(cc.x, cc.y, 2, 'splash');
    }
    for (const h of hitList) {
      const o = h.t.o; if (!o.alive) continue; h.rec.result = 'hit';
      if (h.t.kind === 'sub') damageSub(st, o, h.rec.kind, SV, A);
      else if (h.t.kind === 'mon') { if (o.kind !== 'jelly') { hurtMonster(st, o, 1, h.rec.kind, null); o.angry = nearestShip(st, o); } }
      else if (h.t.kind === 'decoy') o.alive = false;
    }
    for (const sh of st.ships) {
      if (!sh.alive) continue; const q = shipO[sh.id], a = q && q.act; if (!a) continue;
      if (a.k === 'probe' && st.probeStock > 0) { st.probeStock--; const pr = { id: st.nextId++, x: sh.x, y: sh.y, ttl: PROBE_TTL, alive: true, ship: sh.id, blind: 0 }; st.probes.push(pr); A.drops.push({ ship: sh.id, probe: pr.id, x: pr.x, y: pr.y }); nextNoise(sh.x, sh.y, 2, 'drop', sh.id); }
      if (a.k === 'lay' && st.spareBuoys > 0) { st.spareBuoys--; const id = st.buoys.length ? Math.max(...st.buoys.map(b => b.id)) + 1 : 0; const b = { id, name: sqName(sqOf(sh)) + "'", x: sh.x, y: sh.y, alive: true }; st.buoys.push(b); A.lays.push({ ship: sh.id, buoy: id, x: b.x, y: b.y }); }
    }
    // 10. listening: monsters' and wrecks' ripples, then the readings
    for (const m of st.monsters) {
      if (!m.alive && !m.diedNow) continue; const from = m.prev || { x: m.x, y: m.y };
      let lvl = m.kind === 'jelly' ? 1 : m.kind === 'squid' ? (m.mood === 'attack' ? 3 : m.mood === 'hunt' ? 2 : 1) : (m.mood === 'attack' || m.mood === 'hunt' ? 3 : 2);
      if (m.diedNow) lvl = 3;
      const head = dist(from, m) >= 4 ? compass(m.x - from.x, m.y - from.y) : null;
      src.push({ kind: 'mon', ref: m, from, legs: dist(from, m) >= 1 ? [{ x: m.x, y: m.y }] : [], lvl, depth: m.depth, head });
      if (lvl >= 2 && m.alive) nextNoise(m.x, m.y, lvl - 1, 'ripple');
    }
    for (let i = 0; i < N * N; i++) if (st.terr[i] === 'V') { const c = sqCentre(i % N, Math.floor(i / N)); src.push({ kind: 'vent', ref: null, from: c, legs: [], lvl: 2, depth: 'deep', head: null, vent: true }); }
    for (const s of st.subs) if (s.sunkNow) { src.push({ kind: 'wreck', ref: s, from: { x: s.x, y: s.y }, legs: [], lvl: 3, depth: s.depth, head: null }); A.wrecks.push({ x: s.x, y: s.y }); }
    const listening = st.buoys.filter(b => b.alive && !(W.kind === 'storm' && sqOf(b).c >= W.band[0] && sqOf(b).c <= W.band[1]));
    const reads = [];
    for (const r of src) {
      if (r.lvl <= 0) continue;
      const mid = midOf(r.from, r.legs), end = r.legs.length ? r.legs[r.legs.length - 1] : r.from;
      if (!r.vent && terr(st, end) === 'V') continue; // hidden in the vents' rumble
      const hear = listening.filter(b => dist(b, mid) <= HEAR[r.lvl]).sort((a, b) => d2(a, mid) - d2(b, mid));
      if (!hear.length) continue;
      let at, sure;
      if (terr(st, end) === 'K' && !r.vent) { at = sqCentre(sqOf(end).c, sqOf(end).r); sure = 7; }
      else if (hear.length === 1) { at = { x: hear[0].x, y: hear[0].y }; sure = Math.round(HEAR[r.lvl] * 0.7); }
      else {
        const use = hear.slice(0, 3); let wx = 0, wy = 0, ws = 0;
        for (const b of use) { const w = 1 / (1 + dist(b, mid)); wx += b.x * w; wy += b.y * w; ws += w; }
        const j = use.length >= 3 ? 1 : 2;
        // the estimate leans toward the truth the more buoys hear it
        const k = use.length >= 3 ? 0.65 : 0.4;
        at = { x: clampP(Math.round(wx / ws * (1 - k) + mid.x * k) + rint(st, 2 * j + 1) - j), y: clampP(Math.round(wy / ws * (1 - k) + mid.y * k) + rint(st, 2 * j + 1) - j) };
        sure = use.length >= 3 ? 4 : 6;
      }
      let head = st.relayDown || terr(st, end) === 'K' ? null : r.head;
      if (head != null && rnd(st) < 0.2) head = (head + (rnd(st) < 0.5 ? 1 : 7)) % 8;
      const rd = { buoys: hear.slice(0, 2).map(b => b.id), heard: hear.length, at, sure, mag: r.lvl, head };
      if (st.debug) Object.defineProperty(rd, '_src', { value: r.kind, enumerable: false }); // tests only: never serialised
      reads.push(rd);
    }
    shuffle(st, reads); reads.forEach((r, i) => { r.id = T * 100 + i; }); A.readings = reads;
    if (st.debug) st.debugReads = (st.debugReads || []).concat(reads.map((r, i) => ({ turn: T, idx: i, src: r._src, reading: JSON.parse(JSON.stringify(r)) })));
    // probe reports
    for (const pr of st.probes) {
      if (!pr.alive) continue;
      if (pr.blind > 0) { pr.blind--; } else {
        const heard = src.filter(r => r.lvl > 0 && !r.vent).map(r => ({ r, e: r.legs.length ? r.legs[r.legs.length - 1] : r.from })).filter(q => dist(q.e, pr) <= PROBE_EARS && terr(st, q.e) !== 'K').sort((a, b) => d2(a.e, pr) - d2(b.e, pr));
        if (heard.length) { const q = heard[0]; A.probeReports.push({ probe: pr.id, at: { x: clampP(q.e.x + rint(st, 5) - 2), y: clampP(q.e.y + rint(st, 5) - 2) }, mag: q.r.lvl, head: st.relayDown ? null : q.r.head }); }
      }
      pr.ttl--; if (pr.ttl <= 0 && pr.alive) { pr.alive = false; A.probesExpired.push(pr.id); }
    }
    // sightings (not in fog; not inside a storm) and the jellyfish's glow
    for (const t of underwater(st)) {
      if (t.o.depth !== 'shallow' || t.kind === 'decoy') continue;
      if (W.kind === 'fog') continue; if (W.kind === 'storm' && sqOf(t.o).c >= W.band[0] && sqOf(t.o).c <= W.band[1]) continue;
      if (st.ships.some(sh => sh.alive && dist(sh, t.o) <= SIGHT_R) && !A.sightings.some(q => dist(q, t.o) < 3)) A.sightings.push({ x: t.o.x, y: t.o.y });
    }
    for (const m of st.monsters) if (m.alive && m.kind === 'jelly' && rnd(st) < 0.3) A.glows.push({ x: clampP(m.x + rint(st, 5) - 2), y: clampP(m.y + rint(st, 5) - 2) });
    shuffle(st, A.sightings); shuffle(st, A.glows);
    // 11. what the subs saw and heard this turn
    for (const s of st.subs) {
      const sv = SV[s.owner]; if (!sv) continue;
      if (s.alive) {
        const vp = W.kind === 'fog' ? 6 : VIEWPORT;
        for (const m of st.monsters) if (m.alive && dist(m, s) <= vp) sv.seen.push({ what: 'mon', id: m.id, kind: m.kind, x: m.x, y: m.y });
        for (const pr of st.probes) if (pr.alive && dist(pr, s) <= vp) sv.seen.push({ what: 'probe', id: pr.id, x: pr.x, y: pr.y });
        // known buoys update: new ones in range, lost ones passed
        const see = s.depth === 'shallow' ? 25 : 12;
        for (const b of st.buoys) { if (dist(b, s) > see) continue; const kb = s.buoys.find(q => q.id === b.id); if (!kb) { if (b.alive) s.buoys.push({ id: b.id, name: b.name, x: b.x, y: b.y, alive: true }); } else { kb.x = b.x; kb.y = b.y; kb.alive = b.alive; } }
      }
      s.track.push({ x: s.x, y: s.y, depth: s.depth, turn: T, lvl: s.lastLvl || 0 });
      sv.shipMoves = s.alive ? A.moves.map(m => ({ m, sh: st.ships[m.ship] })).filter(q => q.sh && q.sh.alive && dist(q.m.to, s) <= SUB_EARS).map(q => ({ id: q.sh.id, kind: q.sh.kind, name: q.sh.name, from: q.m.from, to: q.m.to, hull: q.sh.hull, max: q.sh.max })) : [];
    }
    for (const m of st.monsters) { m.track.push({ x: m.x, y: m.y, turn: T }); m.diedNow = false; delete m.prev; m.attacked = false; }
    // 12. objectives
    for (const s of st.subs) {
      if (!s.alive || s.done) continue; const c = CARDS[s.card], sq = sqOf(s);
      if (c.kind === 'harbour') { const h = st.harbours[c.h]; if (sq.c === h.c && sq.r === h.r && s.depth === 'shallow' && !s.torn) s.dock++; else s.dock = 0; if (s.dock >= RULES.dock) s.done = true; }
      else if (c.kind === 'city') { if (sq.c === st.city.c && sq.r === st.city.r && s.depth === 'deep' && (s.drive === 'stop' || s.drive === 'silent')) s.explore++; if (s.explore >= RULES.explore) s.done = true; }
      else if (c.kind === 'raid') { if (s.score >= RULES.raid) s.done = true; }
      if (s.done) SV[s.owner].events.push({ k: 'done', card: s.card });
    }
    for (const s of st.subs) { delete s.sunkNow; delete s.torn; }
    st.decoys = st.decoys.filter(d => d.alive && d.ttl > 0);
    st.probes = st.probes.filter(p => p.alive);
    st.noise = noise;
    st.ahist.push(A);
    for (const s of st.subs) if (st.shist[s.owner]) st.shist[s.owner].push(SV[s.owner]);
    // 13. the end?
    const done = st.subs.filter(s => s.done), alive = st.subs.filter(s => s.alive);
    if (done.length) {
      st.phase = 'over'; st.winner = 'sub';
      st.winners = st.opts.mode === 'duel' ? done.map(s => s.owner) : st.players.filter(p => p.side === 'sub').map(p => p.id);
      const c = CARDS[done[0].card]; st.reason = c.kind === 'harbour' ? `The ${done[0].name} docked at ${st.harbours[c.h].name}.` : c.kind === 'city' ? `The ${done[0].name} explored the sunken city.` : `The ${done[0].name} raided the fleet: ${done[0].score} points.`;
    } else if (!alive.length) { st.phase = 'over'; st.winner = 'alien'; st.winners = st.players.filter(p => p.side === 'alien').map(p => p.id); st.reason = st.subs.length > 1 ? 'Both submarines are sunk.' : 'The Nautilus is sunk.'; }
    else if (T >= st.opts.turns) { st.phase = 'over'; st.winner = 'alien'; st.winners = st.players.filter(p => p.side === 'alien').map(p => p.id); st.reason = 'The fleet held the sea until the last turn.'; }
    st.orders = {};
    if (st.phase !== 'over') { st.turn++; st.weather = st.weatherPlan[st.turn] || st.weather; }
    st.fx = { seq: (st.fx.seq || 0) + 1, turn: T };
    return st;
  }
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = rint(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function underwater(st) {
    const out = [];
    for (const s of st.subs) if (s.alive && !s.done) out.push({ kind: 'sub', o: s });
    for (const m of st.monsters) if (m.alive) out.push({ kind: 'mon', o: m });
    for (const d of st.decoys) if (d.alive) out.push({ kind: 'decoy', o: d });
    return out;
  }
  // things a probe can follow: whatever made a ripple last turn (subs by their last level, monsters, decoys)
  function audibleThings(st) {
    const out = [];
    for (const s of st.subs) if (s.alive && !s.done && (s.lastLvl || 0) > 0) out.push({ x: s.x, y: s.y });
    for (const m of st.monsters) if (m.alive) out.push({ x: m.x, y: m.y });
    for (const d of st.decoys) if (d.alive) out.push({ x: d.x, y: d.y });
    return out;
  }
  function ramTarget(st, a) {
    if (a.what === 'ship') { const s = st.ships.find(x => x.id === a.id && x.alive); return s ? { x: s.x, y: s.y, obj: s } : null; }
    if (a.what === 'mon') { const m = st.monsters.find(x => x.id === a.id && x.alive); return m ? { x: m.x, y: m.y, obj: m } : null; }
    if (a.what === 'probe') { const p = st.probes.find(x => x.id === a.id && x.alive); return p ? { x: p.x, y: p.y, obj: p } : null; }
    if (a.what === 'sub') { const s = st.subs.find(x => x.id === a.id && x.alive); return s ? { x: s.x, y: s.y, obj: s } : null; }
    return null;
  }
  function nearestShip(st, o) { let best = null, bd = 1e9; for (const s of st.ships) if (s.alive && d2(s, o) < bd) { bd = d2(s, o); best = s.id; } return best; }
  function damageSub(st, s, cause, SV, A) {
    if (!s.alive) return; s.hull--; s.dock = 0; s.torn = true; const sv = SV[s.owner]; if (sv) sv.hits.push({ cause });
    if (s.hull <= 0) { s.alive = false; s.sunkNow = true; if (sv) sv.events.push({ k: 'sunk', cause }); }
  }
  function damageShip(st, sh, n, A, by) {
    if (!sh.alive) return; sh.hull -= n; const sunk = sh.hull <= 0; if (sunk) sh.alive = false;
    A.struck.push({ ship: sh.id, dmg: n, sunk, x: sh.x, y: sh.y });
    if (by) { by.score += n + (sunk ? (sh.kind === 'spire' ? 3 : 2) : 0); }
    if (sunk && sh.kind === 'spire') st.relayDown = true;
  }
  function hurtMonster(st, m, n, how, by) { if (!m.alive || m.kind === 'jelly') return; m.hp -= n; m.flee = Math.max(m.flee, 2); if (m.hp <= 0) { m.alive = false; m.diedNow = true; } }

  // ---------- the monsters' minds (they read the true sea: they live in it) ----------
  function moveMonster(st, m) {
    m.prev = { x: m.x, y: m.y };
    if (m.kind === 'jelly') {
      const inC = (() => { const r = sqOf(m).r; return r === st.current.r0 || r === st.current.r0 + 1; })();
      if (!inC) { const dir = Math.floor(st.turn / 4 + m.home.x) % 8, v = CVEC[dir]; const e = walk(st, m, { x: clampP(Math.round(m.x + v[0] * 4)), y: clampP(Math.round(m.y + v[1] * 4)) }, 4, false); if (dist(e, m.home) < 30) { m.x = e.x; m.y = e.y; } }
      return;
    }
    if (m.flee > 0) {
      m.flee--; m.mood = 'roam';
      const away = st.subs.filter(s => s.alive).sort((a, b) => d2(a, m) - d2(b, m))[0];
      const from = away && dist(away, m) < 25 ? away : m.home;
      const dx = m.x - from.x || 1, dy = m.y - from.y || 1, L = Math.sqrt(dx * dx + dy * dy);
      const e = walk(st, m, { x: clampP(Math.round(m.x + dx / L * 15)), y: clampP(Math.round(m.y + dy / L * 15)) }, 15, false); m.x = e.x; m.y = e.y; m.depth = 'deep';
      return;
    }
    const ears = m.kind === 'serpent' ? 32 : 28;
    // the loudest thing it noticed last turn (pings and probe drops carry far; flares repel)
    let best = null, bs = 0;
    for (const n of st.noise || []) {
      if (n.kind === 'flare') continue;
      const d = dist(n, m), reach = n.kind === 'ping' ? 38 : ears; if (d > reach) continue;
      const sc = n.str * (1 - d / (reach + 1)) * (n.kind === 'ping' || n.kind === 'drop' ? 1.6 : 1) + rnd(st) * 0.3;
      if (sc > bs) { bs = sc; best = n; }
    }
    if (m.angry != null) { const sh = st.ships.find(s => s.id === m.angry && s.alive); if (sh) { best = { x: sh.x, y: sh.y, kind: 'angry', ship: sh.id }; bs = 9; } else m.angry = null; }
    // prey close enough to feel: it goes for it
    if (m.angry == null) { const prey = st.subs.filter(s => s.alive && !s.done).concat(st.probes.filter(p => p.alive)).concat(st.decoys.filter(d => d.alive)).filter(q => dist(q, m) <= 12).sort((a, b) => d2(a, m) - d2(b, m))[0]; if (prey) { best = { x: prey.x, y: prey.y, kind: 'prey', ship: null }; bs = 5; } }
    const speed = m.kind === 'serpent' ? (best ? 25 : 12) : (best ? 15 : 8);
    let tgt;
    if (best && bs > 0.4) { m.mood = 'hunt'; tgt = best; m.baitShip = best.ship != null ? best.ship : null; }
    else {
      m.mood = 'roam'; m.baitShip = null;
      if (!m.tgt || dist(m.tgt, m) < 5 || rnd(st) < 0.2) m.tgt = { x: clampP(m.home.x + rint(st, 41) - 20), y: clampP(m.home.y + rint(st, 41) - 20) };
      tgt = m.tgt;
    }
    let e = walk(st, m, tgt, speed, false);
    if (e.x === m.x && e.y === m.y && dist(tgt, m) > 3) { const side = { x: clampP(m.x + (rint(st, 3) - 1) * 10), y: clampP(m.y + (rint(st, 3) - 1) * 10) }; e = walk(st, m, side, speed / 2, false); }
    m.x = e.x; m.y = e.y;
    m.depth = m.mood === 'hunt' && m.baitShip != null ? 'shallow' : rnd(st) < (m.kind === 'squid' ? 0.35 : 0.25) ? 'shallow' : 'deep';
  }

  // ---------- the views ----------
  function alienView(st) {
    const v = {
      side: 'alien', gid: st.gid, turn: st.turn, phase: st.phase, opts: clone(st.opts), players: st.players.map(p => ({ id: p.id, name: p.name, cid: p.cid, bot: p.bot, side: p.side })),
      terr: st.terr.slice(), harbours: clone(st.harbours), city: clone(st.city), current: clone(st.current),
      weather: clone(st.weather), forecast: clone(st.weatherPlan[st.turn + 1] || { kind: 'clear', band: null }),
      ships: st.ships.map(s => ({ id: s.id, kind: s.kind, name: s.name, owner: s.owner, x: s.x, y: s.y, hull: s.hull, max: s.max, alive: s.alive, pingAt: s.pingAt, shield: s.shield })),
      buoys: st.buoys.map(b => ({ id: b.id, name: b.name, x: b.x, y: b.y, alive: b.alive })), probes: st.probes.filter(p => p.alive).map(p => ({ id: p.id, x: p.x, y: p.y, ttl: p.ttl })),
      probeStock: st.probeStock, spareBuoys: st.spareBuoys, relayDown: st.relayDown,
      cards: st.opts.obj === 'raid' ? ['raid'] : st.opts.obj === 'harbour' ? ['h0', 'h1', 'h2'] : ['h0', 'h1', 'h2', 'city', 'raid'],
      subsLeft: st.phase === 'over' ? st.subs.filter(s => s.alive).length : null, subCount: st.subs.length,
      hist: clone(st.ahist), orders: Object.keys(st.orders).map(Number),
      winner: st.winner, winners: st.winners.slice(), reason: st.reason
    };
    v.last = v.hist.length ? v.hist[v.hist.length - 1] : null;
    return v;
  }
  function subView(st, pid) {
    const s = st.subs.find(b => b.owner === pid); if (!s) return null;
    const W = st.weather, vp = W.kind === 'fog' ? 6 : VIEWPORT;
    const ships = st.ships.filter(sh => sh.alive).map(sh => { const d = dist(sh, s); return d <= SUB_EARS ? { id: sh.id, kind: sh.kind, name: sh.name, x: sh.x, y: sh.y, exact: true, hull: sh.hull, max: sh.max } : { id: sh.id, kind: sh.kind === 'spire' ? 'spire' : null, name: sh.kind === 'spire' ? sh.name : 'Unknown ship', exact: false, bearing: compass(sh.x - s.x, sh.y - s.y), far: true }; });
    const contacts = [];
    if (s.alive) {
      for (const m of st.monsters) { if (!m.alive) continue; const d = dist(m, s); if (d <= vp) contacts.push({ what: 'mon', id: m.id, kind: m.kind, x: m.x, y: m.y, depth: m.depth, exact: true, hp: m.hp, max: m.max }); else if (d <= MON_EARS) contacts.push({ what: 'noise', id: 'm' + m.id, bearing: compass(m.x - s.x, m.y - s.y), band: d <= 17 ? 'near' : 'far', sound: m.kind === 'squid' ? 'clicking' : m.kind === 'serpent' ? 'a long groan' : 'a soft crackle', exact: false }); }
      for (const p of st.probes) { if (!p.alive) continue; const d = dist(p, s); if (d <= PROBE_HEAR) contacts.push({ what: 'probe', id: p.id, x: p.x, y: p.y, exact: true }); }
      for (const o of st.subs) { if (o === s || !o.alive) continue; if (st.opts.mode === 'coop') continue; const d = dist(o, s); if (d <= vp) contacts.push({ what: 'sub', id: o.id, name: o.name, x: o.x, y: o.y, depth: o.depth, exact: true }); else if (d <= MON_EARS) contacts.push({ what: 'noise', id: 's' + o.id, bearing: compass(o.x - s.x, o.y - s.y), band: d <= 17 ? 'near' : 'far', sound: 'a churning screw', exact: false }); }
      for (const dc of st.decoys) if (dc.alive && dc.sub === s.id) contacts.push({ what: 'decoy', id: dc.id, x: dc.x, y: dc.y, exact: true, mine: true });
    }
    const ally = st.opts.mode === 'coop' ? st.subs.filter(o => o !== s).map(o => ({ id: o.id, name: o.name, x: o.x, y: o.y, depth: o.depth, hull: o.hull, alive: o.alive, done: o.done, card: o.card })) : [];
    const v = {
      side: 'sub', pid, gid: st.gid, turn: st.turn, phase: st.phase, opts: clone(st.opts), players: st.players.map(p => ({ id: p.id, name: p.name, cid: p.cid, bot: p.bot, side: p.side })),
      terr: st.terr.slice(), harbours: clone(st.harbours), city: clone(st.city), current: clone(st.current), weather: clone(st.weather), forecast: clone(st.weatherPlan[st.turn + 1] || { kind: 'clear', band: null }),
      me: { id: s.id, owner: s.owner, name: s.name, x: s.x, y: s.y, depth: s.depth, hull: s.hull, charge: s.charge, decoys: s.decoys, alive: s.alive, card: s.card, dock: s.dock, explore: s.explore, score: s.score, done: s.done, buoys: clone(s.buoys), track: clone(s.track) },
      ships, contacts, ally, hist: clone(st.shist[pid] || []), cards: st.opts.obj === 'raid' ? ['raid'] : st.opts.obj === 'harbour' ? ['h0', 'h1', 'h2'] : ['h0', 'h1', 'h2', 'city', 'raid'],
      winner: st.winner, winners: st.winners.slice(), reason: st.reason, orders: Object.keys(st.orders).map(Number)
    };
    v.last = v.hist.length ? v.hist[v.hist.length - 1] : null;
    return v;
  }
  function viewFor(st, pid) { const p = st.players[pid]; return p && p.side === 'sub' ? subView(st, pid) : alienView(st); }
  // the end: everything, for the reveal sheet
  function reveal(st) {
    return { subs: st.subs.map(s => ({ id: s.id, owner: s.owner, name: s.name, card: s.card, cardName: cardName(st, s.card), hull: s.hull, alive: s.alive, done: s.done, score: s.score, track: clone(s.track) })),
      monsters: st.monsters.map(m => ({ id: m.id, kind: m.kind, alive: m.alive, track: clone(m.track) })),
      personas: st.players.map(p => ({ id: p.id, name: p.name, side: p.side, bot: p.bot, persona: p.persona })) };
  }
  function cardName(v, c) { const k = CARDS[c]; if (!k) return 'No objective yet'; return k.kind === 'harbour' ? `Dock at ${v.harbours[k.h].name} (${sqName(v.harbours[k.h])})` : k.kind === 'city' ? `Explore the sunken city (${sqName(v.city)})` : `Raid the fleet (${RULES.raid} points)`; }

  // ---------- bots (they read only their side's view) ----------
  /* personas: { [pid]: persona } for the bots of this side (the referee or host knows them; they are never in a view) */
  function botOrders(view, pid, personas) {
    const v = Object.assign({}, view, { personas: personas || {} }), p = v.players[pid];
    return p.side === 'sub' ? subBot(v, pid, v.personas[pid]) : alienBot(v, pid, v.personas[pid]);
  }
  const personasOf = (st, side) => { const o = {}; for (const p of st.players) if (p.bot && (!side || p.side === side)) o[p.id] = p.persona; return o; };
  // --- the fleet: a heat map from the readings, then salvos, charges, pings and probes ---
  function heatMap(v, persona) {
    const G = 18, H = new Float64Array(G * G), cell = 5, T = v.turn;
    const vents = []; for (let i = 0; i < N * N; i++) if (v.terr[i] === 'V') vents.push(sqCentre(i % N, Math.floor(i / N)));
    const stamp = (cx, cy, sig, w) => { const s2 = 2 * sig * sig; for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) { const x = gx * cell + 2.5, y = gy * cell + 2.5, dd = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (dd > 9 * s2) continue; H[gy * G + gx] += w * Math.exp(-dd / s2); } };
    const recent = v.hist.slice(-4);
    for (const h of recent) {
      const age = T - h.turn; // the latest record is age 1
      const fade = 1 / Math.pow(age, 1.4);
      for (const r of h.readings) {
        if (r.head == null && vents.some(c => dist(c, r.at) <= 7) && r.mag === 2) continue; // the vents' rumble
        let cx = r.at.x, cy = r.at.y, sig = r.sure + 3 + 7 * age;
        if (r.head != null) { const k = 10 + 12 * age; cx += CVEC[r.head][0] * k; cy += CVEC[r.head][1] * k; } else sig += 6;
        stamp(cx, cy, sig, fade * (0.8 + 0.25 * r.mag));
      }
      for (const r of h.probeReports) { let cx = r.at.x, cy = r.at.y; if (r.head != null) { cx += CVEC[r.head][0] * 12 * age; cy += CVEC[r.head][1] * 12 * age; } stamp(cx, cy, 5 + 9 * age, fade * 1.5); }
      for (const pg of h.pings) for (const c of pg.contacts) stamp(c.x, c.y, 6 + 11 * age, fade * 2.2);
      for (const s of h.sightings) stamp(s.x, s.y, 6 + 11 * age, fade * 2.0);
      for (const s of h.struck) stamp(s.x, s.y, 7 + 11 * age, fade * 1.8);
      for (const g of h.glows) stamp(g.x, g.y, 8 + 10 * age, fade * 0.5);
    }
    // the objectives draw the eye as the turns run out (the Warden watches them from the start)
    const late = T / v.opts.turns, guard = persona === 'warden' ? 0.35 : 0.12;
    for (const c of v.cards) { const k = CARDS[c]; const sq = k.kind === 'harbour' ? v.harbours[k.h] : k.kind === 'city' ? v.city : null; if (!sq) continue; const p = sqCentre(sq.c, sq.r); stamp(p.x, p.y, 9, guard * (0.4 + late)); }
    return { H, G, cell };
  }
  function squareHeat(hm) { const S = new Float64Array(N * N); for (let gy = 0; gy < hm.G; gy++) for (let gx = 0; gx < hm.G; gx++) S[Math.floor(gy / 2) * N + Math.floor(gx / 2)] += hm.H[gy * hm.G + gx]; return S; }
  function alienBot(v, pid, persona) {
    // every commander works out the same fleet plan (same view, same rules), then gives orders for its own ships
    const plan = fleetPlan(v);
    const o = { t: 'alien', ships: {} };
    for (const s of shipsOf(v, pid)) o.ships[s.id] = plan[s.id] || { to: { x: s.x, y: s.y }, act: null };
    return o;
  }
  /* The fleet's reckoning: a particle filter over where a sub could be, rebuilt every turn from the aliens' view alone
   * (the rules say the sub starts on the south edge; every reading, every silent buoy, every ping, sighting and struck
   * ship since then). Monster ripples look the same as the sub's, so the cloud often splits: that's the mystery. */
  function belief(v, nP) {
    const rng = hashRng(v.gid, 4242, v.hist.length), P = nP || 320;
    const objs = v.cards.map(c => CARDS[c]).map(k => k.kind === 'harbour' ? sqCentre(v.harbours[k.h].c, v.harbours[k.h].r) : k.kind === 'city' ? sqCentre(v.city.c, v.city.r) : null);
    let ps = [];
    for (let i = 0; i < P; i++) ps.push({ x: 8 + Math.floor(rng() * 74), y: 82 + Math.floor(rng() * 6), vx: 0, vy: -1, deep: 1, goal: objs[Math.floor(rng() * objs.length)], w: 1 });
    const SPEEDS = [0, 8, 15, 15, 15, 22];
    for (const h of v.hist) {
      const W = h.weather || { kind: 'clear' };
      const listening = v.buoys.filter(b => !(h.buoysLost || []).includes(b.id) && !(W.kind === 'storm' && sqOf(b).c >= W.band[0] && sqOf(b).c <= W.band[1]));
      const shipsAt = (h.moves || []).map(m => m.to);
      for (const p of ps) {
        const from = { x: p.x, y: p.y };
        let sp = SPEEDS[Math.floor(rng() * SPEEDS.length)], dx, dy;
        if (p.goal && rng() < 0.55) { dx = p.goal.x - p.x; dy = p.goal.y - p.y; }
        else if (rng() < 0.6) { const a = (rng() - 0.5) * 1.6, c = Math.cos(a), s2 = Math.sin(a); dx = p.vx * c - p.vy * s2; dy = p.vx * s2 + p.vy * c; }
        else { const a = Math.floor(rng() * 8); dx = CVEC[a][0]; dy = CVEC[a][1]; }
        const L = Math.sqrt(dx * dx + dy * dy) || 1; sp = Math.min(sp, Math.sqrt(d2({ x: dx, y: dy }, { x: 0, y: 0 })) > 0 && p.goal && rng() < 0.55 ? Math.max(sp, 0) : sp);
        const to = { x: clampP(Math.round(p.x + dx / L * sp)), y: clampP(Math.round(p.y + dy / L * sp)) };
        if (terr(v, to) !== 'R') { p.x = to.x; p.y = to.y; if (sp > 0) { p.vx = dx / L; p.vy = dy / L; } }
        p.sp = sp;
        const mid = { x: (from.x + p.x) / 2, y: (from.y + p.y) / 2 };
        // the readings
        let best = null, bq = 9;
        for (const r of h.readings) { const q = dist(r.at, mid) / (r.sure + 5); if (q < bq) { bq = q; best = r; } }
        if (best && bq <= 1) { let k = 2.6 - bq; if (best.head != null && sp > 0) { const hd = compass(p.x - from.x, p.y - from.y), diff = Math.min((hd - best.head + 8) % 8, (best.head - hd + 8) % 8); k *= diff === 0 ? 1.5 : diff === 1 ? 1.0 : 0.5; } p.w *= k; p.deep = best.mag === 1 ? Math.min(1, p.deep + 0.4) : best.mag >= 3 ? Math.max(0, p.deep - 0.5) : p.deep * 0.8; }
        else { const near = listening.reduce((m, b) => Math.min(m, dist(b, mid)), 99); p.w *= sp >= 15 ? (near <= 7 ? 0.45 : near <= 13 ? 0.7 : 1) : (near <= 7 ? 0.8 : 1); if (sp >= 15) p.deep = Math.min(1, p.deep + 0.2); }
        for (const pg of h.pings || []) {
          const d = dist(pg.at, p), hit = pg.contacts.find(c => dist(c, p) <= 7);
          if (hit) { p.w *= 4; p.x = hit.x; p.y = hit.y; p.deep = hit.depth === 'deep' ? 1 : 0; }
          else if (d <= PING_R.deep) p.w *= 0.12; else if (d <= PING_R.shallow) p.w *= 0.55;
        }
        for (const sg of h.sightings || []) if (dist(sg, p) <= 6) { p.w *= 5; p.x = sg.x; p.y = sg.y; p.deep = 0; }
        if (W.kind !== 'fog' && !(h.sightings || []).some(sg => dist(sg, p) <= 8) && shipsAt.some(s => dist(s, p) <= 8)) p.w *= p.deep > 0.5 ? 0.9 : 0.5;
        for (const sk of h.struck || []) if (dist(sk, p) <= 9) p.w *= 2.2;
        for (const pr of h.probeReports || []) if (dist(pr.at, p) <= 6) p.w *= 2.5;
      }
      // resample
      const tot = ps.reduce((a, p) => a + p.w, 0) || 1; const out = []; let u = rng() / P, c = 0, i = 0;
      for (let k = 0; k < P; k++) { const target = (u + k / P) * tot; while (c + ps[i].w < target && i < ps.length - 1) { c += ps[i].w; i++; } const q = ps[i]; out.push({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, deep: q.deep, goal: q.goal, w: 1, sp: q.sp }); }
      // a little jitter keeps the cloud alive
      for (const q of out) { if (rng() < 0.5) { const nx = clampP(q.x + Math.floor(rng() * 7) - 3), ny = clampP(q.y + Math.floor(rng() * 7) - 3); if (terr(v, { x: nx, y: ny }) !== 'R') { q.x = nx; q.y = ny; } } }
      // fresh hypotheses: a share of the cloud starts again at this turn's readings (the sub might be any of them)
      const seeds = h.readings.filter(r => !(r.head == null && r.mag === 2 && v.terr.some((t, i) => t === 'V' && dist(sqCentre(i % N, Math.floor(i / N)), r.at) <= 7)));
      if (seeds.length) { const k = Math.floor(P * 0.22); for (let j = 0; j < k; j++) { const r = seeds[j % seeds.length], q = out[Math.floor(rng() * P)]; const hv = r.head != null ? CVEC[r.head] : [0, -1]; const ad = r.head != null ? 6 : 0; q.x = clampP(Math.round(r.at.x + hv[0] * ad + (rng() - 0.5) * r.sure)); q.y = clampP(Math.round(r.at.y + hv[1] * ad + (rng() - 0.5) * r.sure)); q.vx = hv[0]; q.vy = hv[1]; q.deep = r.mag === 1 ? 0.8 : r.mag >= 3 ? 0.1 : 0.4; q.goal = objs.filter(Boolean).sort((a, b) => d2(a, q) - d2(b, q))[0] || null; } }
      ps = out;
    }
    return ps;
  }
  // where the cloud will be at the end of the coming turn, by square, and how deep
  function forecastSquares(v, ps) {
    const S = new Float64Array(N * N), deep = new Float64Array(N * N), rng = hashRng(v.gid, 99, v.turn);
    for (const p of ps) {
      for (let k = 0; k < 2; k++) {
        const sp = [0, 8, 15, 15][Math.floor(rng() * 4)]; let dx = p.vx, dy = p.vy;
        if (p.goal && rng() < 0.5) { dx = p.goal.x - p.x; dy = p.goal.y - p.y; }
        const L = Math.sqrt(dx * dx + dy * dy) || 1, q = { x: clampP(Math.round(p.x + dx / L * sp)), y: clampP(Math.round(p.y + dy / L * sp)) };
        const s2 = sqOf(q), i = s2.r * N + s2.c; S[i] += 0.5; deep[i] += 0.5 * p.deep;
      }
    }
    for (let i = 0; i < N * N; i++) if (S[i]) deep[i] /= S[i];
    return { S, deep, n: ps.length * 1 };
  }
  function fleetPlan(v) {
    const rng = hashRng(v.gid, v.turn, 77);
    const persOf = sh => (v.personas && v.personas[sh.owner]) || 'bombardier';
    const ps = belief(v), F = forecastSquares(v, ps), S = F.S, total = ps.length;
    const order = []; for (let i = 0; i < N * N; i++) order.push(i); order.sort((a, b) => S[b] - S[a] || a - b);
    const used = new Set(), plan = {};
    const hot = order.slice(0, 6).map(i => ({ c: i % N, r: Math.floor(i / N), h: S[i] / total }));
    const now = new Float64Array(N * N); for (const p of ps) { const q = sqOf(p); now[q.r * N + q.c]++; }
    const nowBest = (() => { let bi = 0; for (let i = 1; i < N * N; i++) if (now[i] > now[bi]) bi = i; return { c: bi % N, r: Math.floor(bi / N), h: now[bi] / total }; })();
    const lastH = v.hist[v.hist.length - 1];
    const ships = v.ships.filter(s => s.alive).sort((a, b) => (a.kind === 'spire') - (b.kind === 'spire') || a.id - b.id);
    let probesLeft = v.probeStock, spare = v.spareBuoys, pinged = 0;
    const liveProbes = v.probes.length;
    const targetSq = (minH) => { for (const i of order) { if (used.has(i)) continue; if (S[i] / total < minH) return null; used.add(i); return { c: i % N, r: Math.floor(i / N), deep: F.deep[i] }; } return null; };
    const late = v.turn / v.opts.turns;
    // the alarm: anything rippling next to a possible objective square gets that square bombarded
    const alarms = [];
    if (lastH) for (const c of v.cards) {
      const k = CARDS[c]; if (k.kind === 'raid') continue; const sq = k.kind === 'harbour' ? v.harbours[k.h] : v.city, ctr = sqCentre(sq.c, sq.r);
      let lvl = 0;
      for (const r of lastH.readings) { const d = dist(r.at, ctr); if (d <= 12 + r.sure * 0.5) { const toward = r.head == null || dist({ x: r.at.x + CVEC[r.head][0] * 8, y: r.at.y + CVEC[r.head][1] * 8 }, ctr) < d; lvl = Math.max(lvl, toward ? r.mag + 1 : r.mag); } }
      for (const sg of lastH.sightings) if (dist(sg, ctr) <= 12) lvl = Math.max(lvl, 4);
      for (const pg of lastH.pings) for (const c2 of pg.contacts) if (dist(c2, ctr) <= 10) lvl = Math.max(lvl, 4);
      if (lvl >= 2) alarms.push({ sq, lvl, deep: k.kind === 'city' });
    }
    alarms.sort((a, b) => b.lvl - a.lvl);
    let alarmShots = 0;
    hunterIdx = 0;
    for (const sh of ships) {
      const ps2 = persOf(sh), hunter = sh.kind === 'hunter';
      const idx = ships.indexOf(sh);
      const focus = sqCentre(nowBest.c, nowBest.r);
      let dest;
      if (hunter) {
        const h = hot[Math.min(hot.length - 1, idx % 3)]; const c = h && h.h > 0.03 ? sqCentre(h.c, h.r) : focus;
        const stand = ps2 === 'listener' ? 14 : ps2 === 'warden' ? 9 : 10;
        const dx = sh.x - c.x, dy = sh.y - c.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
        dest = { x: clampP(Math.round(c.x + dx / L * stand)), y: clampP(Math.round(c.y + dy / L * stand)) };
        if (ps2 === 'warden' && idx === 0 && late > 0.3) { const g2 = guardPoint(v, Math.floor(rng() * 3)); if (g2) dest = g2; }
      } else { const dx = sh.x - focus.x, dy = sh.y - focus.y, L = Math.sqrt(dx * dx + dy * dy) || 1; dest = { x: clampP(Math.round(focus.x + dx / L * 26)), y: clampP(Math.round(focus.y + dy / L * 26)) }; }
      const to = bestReach(v, sh, dest);
      let act = null;
      const spread = hot[0] ? hot[0].h : 0;
      const pingReady = hunter && sh.pingAt <= v.turn;
      const pingWant = ps2 === 'listener' ? 0.8 : ps2 === 'warden' ? 0.5 : 0.35;
      const pingCover = ps.filter(p => dist(p, to) <= (p.deep > 0.5 ? PING_R.deep : PING_R.shallow)).length / total;
      if (pingReady && pinged < 1 + (ps2 === 'listener' ? 1 : 0) && pingCover > 0.25 && spread < 0.4 && rng() < pingWant) { act = { k: 'ping' }; pinged++; }
      else if (probesLeft > 0 && liveProbes < 2 && v.turn > 1 && spread < 0.3 && rng() < (ps2 === 'listener' ? 0.35 : 0.12)) { act = { k: 'probe' }; probesLeft--; }
      else if (sh.kind === 'spire' && lastH && lastH.struck.some(s => s.ship === sh.id) && rng() < 0.7) act = { k: 'shield' };
      else if (sh.kind === 'spire' && spare > 0 && v.turn >= 3 && v.turn <= 10 && rng() < 0.12) { act = { k: 'lay' }; spare--; }
      else if (alarms.length && alarmShots < (alarms[0].lvl >= 3 ? 2 : 1) * alarms.length && !(alarms[alarmShots % alarms.length].deep && !(hunter && dist(to, sqCentre(alarms[alarmShots % alarms.length].sq.c, alarms[alarmShots % alarms.length].sq.r)) <= CHARGE_R))) {
        const al = alarms[alarmShots % alarms.length]; alarmShots++; used.add(al.sq.r * N + al.sq.c);
        act = { k: al.deep ? 'charge' : 'salvo', sq: sqName(al.sq) };
      }
      else {
        const sq = targetSq(ps2 === 'listener' ? 0.07 : 0.03);
        if (sq) {
          const c = sqCentre(sq.c, sq.r);
          const deepish = sq.deep > 0.55 || (sq.deep > 0.35 && rng() < 0.5);
          act = hunter && deepish && dist(to, c) <= CHARGE_R ? { k: 'charge', sq: sqName(sq) } : { k: 'salvo', sq: sqName(sq) };
        } else if (ps2 === 'warden' || late > 0.5) { const g = guardSquare(v, idx, rng); if (g) act = { k: 'salvo', sq: g }; }
      }
      plan[sh.id] = { to, act };
    }
    return plan;
  }
  let hunterIdx = 0;
  function guardPoint(v, i) { const c = v.cards[i % v.cards.length], k = CARDS[c]; const sq = k.kind === 'harbour' ? v.harbours[k.h] : k.kind === 'city' ? v.city : null; if (!sq) return null; const p = sqCentre(sq.c, sq.r); return { x: clampP(p.x + (p.x < 45 ? 14 : p.x > 45 ? -14 : 0)), y: clampP(p.y + (p.y < 20 ? 14 : 0)) }; }
  function guardSquare(v, i, rng) { const opts = v.cards.map(c => CARDS[c]).filter(k => k.kind !== 'raid').map(k => (k.kind === 'harbour' ? v.harbours[k.h] : v.city)); if (!opts.length) return null; return sqName(opts[Math.floor(rng() * opts.length)]); }
  function bestReach(v, sh, dest) {
    const sp = sh.kind === 'spire' ? 8 : 20, L = dist(sh, dest);
    const cand = [];
    const k = L > sp ? sp / L : 1; cand.push({ x: Math.round(sh.x + (dest.x - sh.x) * k), y: Math.round(sh.y + (dest.y - sh.y) * k) });
    for (let a = 0; a < 8; a++) cand.push({ x: Math.round(sh.x + CVEC[a][0] * sp * 0.9), y: Math.round(sh.y + CVEC[a][1] * sp * 0.9) });
    cand.push({ x: sh.x, y: sh.y });
    let best = { x: sh.x, y: sh.y }, bd = 1e9;
    for (const c of cand) { const p = { x: clampP(c.x), y: clampP(c.y) }; if (d2(sh, p) > sp * sp || !lineClear(v, sh, p, true)) continue; const d = d2(p, dest); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  // --- the sub ---
  function goalOf(v, me) { const k = CARDS[me.card]; if (!k) return { x: 45, y: 45 }; if (k.kind === 'harbour') return sqCentre(v.harbours[k.h].c, v.harbours[k.h].r); if (k.kind === 'city') return sqCentre(v.city.c, v.city.r); return null; }
  function pickCard(v, persona, rng) {
    if (v.opts.obj === 'raid') return 'raid';
    const me = v.me; const far = (c) => { const k = CARDS[c]; const sq = k.kind === 'harbour' ? v.harbours[k.h] : v.city; const p = sqCentre(sq.c, sq.r); return dist(p, me); };
    if (v.opts.obj === 'harbour' || persona === 'ghost') { const hs = ['h0', 'h1', 'h2'].sort((a, b) => far(a) - far(b)); return rng() < 0.6 ? hs[0] : hs[1 + Math.floor(rng() * 2)]; }
    if (persona === 'raider') return rng() < 0.55 ? 'raid' : rng() < 0.5 ? 'city' : 'h' + Math.floor(rng() * 3);
    const all = ['h0', 'h1', 'h2', 'city', 'raid']; return all[Math.floor(rng() * all.length)];
  }
  function subBot(v, pid, persona) {
    const me = v.me, rng = hashRng(v.gid, v.turn, 1000 + pid);
    persona = persona || 'ghost';
    const o = { t: 'sub', drive: 'stop', depth: me.depth, legs: [], act: null };
    if (v.turn === 1 && !me.card) { o.card = pickCard(v, persona, rng); }
    const card = me.card || o.card, ck = CARDS[card] || CARDS.raid;
    const goal = goalOf(v, Object.assign({}, me, { card }));
    const last = v.last;
    const hunters = v.ships.filter(s => s.exact);
    const found = last && last.pings.some(p => p.found);
    const splashNear = last ? last.splashes.filter(sp => dist(sqCentre(sp.c, sp.r), me) <= 16).length : 0;
    const hit = last && last.hits.length;
    const threat = (found ? 2 : 0) + splashNear + (hit ? 2 : 0) + hunters.filter(s => dist(s, me) <= 22).length * 0.6;
    const monsters = v.contacts.filter(c => c.what === 'mon' && c.exact);
    const probesNear = v.contacts.filter(c => c.what === 'probe');
    // close-in actions first
    if (monsters.some(m => dist(m, me) <= 9) && me.charge >= 2 && persona !== 'raider') o.act = { k: 'shock' };
    else if (monsters.some(m => dist(m, me) <= 13) && me.charge >= 1) o.act = { k: 'flare' };
    // the raid: ram what you can reach
    if (!o.act && ck.kind === 'raid') {
      const tg = hunters.filter(s => dist(s, me) <= 32).sort((a, b) => (a.kind === 'spire') - (b.kind === 'spire') || (a.hull - b.hull) || d2(a, me) - d2(b, me))[0];
      const spireShield = last && false;
      if (tg && !spireShield && (threat < 3 || persona === 'raider' || rng() < 0.4)) { o.act = { k: 'ram', what: 'ship', id: tg.id }; o.drive = 'flank'; o.depth = 'shallow'; return o; }
      const pr = probesNear.filter(p => dist(p, me) <= 28)[0]; if (pr && rng() < 0.6) { o.act = { k: 'ram', what: 'probe', id: pr.id }; o.drive = 'flank'; return o; }
    }
    // a probe shadowing us: the surprise turn (the Trickster loves it)
    const shadow = probesNear.length && (persona === 'trickster' || rng() < 0.5);
    if (!o.act && shadow && me.charge >= 0) {
      // run on a few lengths away from it, then double back toward it: the lamps catch it, and close behind it snags
      const pr = probesNear[0]; const dx = pr.x - me.x, dy = pr.y - me.y, L = Math.sqrt(dx * dx + dy * dy) || 1, depth = me.depth, range = subRange(me, 'cruise', depth);
      const a = { x: clampP(Math.round(me.x - dx / L * 5)), y: clampP(Math.round(me.y - dy / L * 5)) }, back = Math.min(range - 5.5, L + 5);
      const b = { x: clampP(Math.round(a.x + dx / L * back)), y: clampP(Math.round(a.y + dy / L * back)) }, legs = [a, b];
      if (back >= 5 && lineClear(v, me, a, false) && lineClear(v, a, b, false) && pathLen(me, legs) <= range) return Object.assign(o, { drive: 'cruise', depth, legs });
    }
    // decoys when the hunters are close on us
    if (!o.act && me.decoys > 0 && (found || hit) && (persona === 'trickster' || rng() < 0.55)) { const away = goal ? compass(goal.x - me.x, goal.y - me.y) : 0; o.act = { k: 'decoy', dir: (away + 3 + Math.floor(rng() * 3)) % 8 }; }
    // docking or exploring: hold still where you must
    const sqm = sqOf(me);
    if (ck.kind === 'harbour') { const h = v.harbours[ck.h]; if (sqm.c === h.c && sqm.r === h.r) { if (me.depth === 'shallow') return Object.assign(o, { drive: 'stop', depth: 'shallow', legs: [] }); } }
    if (ck.kind === 'city' && sqm.c === v.city.c && sqm.r === v.city.r) { if (me.depth === 'deep') return Object.assign(o, { drive: me.charge > 0 && rng() < 0.3 ? 'silent' : 'stop', depth: 'deep', legs: [] }); }
    // otherwise: choose a course by scoring candidate ends
    let target = goal;
    if (!target) { // raid without a target in reach: go where the ships are, or cut a buoy
      const sp = hunters.sort((a, b) => d2(a, me) - d2(b, me))[0];
      const bu = me.buoys.filter(b => b.alive).sort((a, b) => d2(a, me) - d2(b, me))[0];
      target = sp ? { x: sp.x, y: sp.y + 12 } : bu ? bu : { x: 45, y: 40 };
      if (bu && dist(bu, me) <= 26 && threat < 2 && rng() < 0.55) target = bu;
    }
    const cands = [];
    const drives = me.charge >= 1 ? ['silent', 'cruise', 'flank', 'stop'] : ['cruise', 'flank', 'stop'];
    for (const drive of drives) for (const depth of ['deep', 'shallow']) {
      if (drive === 'flank' && depth === 'deep') continue;
      const range = subRange(me, drive, depth);
      const pts = [];
      if (range === 0) pts.push(null);
      else {
        const dd = dist(target, me); if (dd > 0.5) { const k = Math.min(1, range / dd); pts.push({ x: Math.round(me.x + (target.x - me.x) * k), y: Math.round(me.y + (target.y - me.y) * k) }); }
        for (let a = 0; a < 8; a++) for (const f of [1, 0.6]) pts.push({ x: Math.round(me.x + CVEC[a][0] * range * f), y: Math.round(me.y + CVEC[a][1] * range * f) });
      }
      for (const p0 of pts) {
        const p = p0 ? { x: clampP(p0.x), y: clampP(p0.y) } : null;
        if (p && (dist(me, p) > range + 1e-9 || !lineClear(v, me, p, false))) continue;
        const e = p || me;
        // the ripple we'd make, and how many known buoys would hear it
        let lvl = DRIVE[drive].lvl + (depth !== me.depth ? 1 : 0); if (depth === 'deep') { lvl--; if (terr(v, e) === 'T') lvl--; } if (drive === 'stop' && depth === 'deep' && terr(v, e) === 'W') lvl = 0; lvl = Math.max(0, Math.min(3, lvl));
        const mid = p ? { x: (me.x + e.x) / 2, y: (me.y + e.y) / 2 } : me;
        const heard = lvl ? me.buoys.filter(b => b.alive && dist(b, mid) <= HEAR[lvl]).length : 0;
        let sc = -dist(e, target) * (ck.kind === 'raid' ? 0.9 : 1.15);
        const quiet = persona === 'ghost' ? 1.6 : 1.0;
        sc -= heard * (1.6 + threat * 0.8) * quiet;
        if (terr(v, e) === 'V' || terr(v, e) === 'K') sc += 2 + threat;
        if (terr(v, e) === 'W' && depth === 'deep' && drive === 'stop') sc += threat * 1.5;
        if (depth === 'shallow') sc -= 3 + threat * 2.2 + (heard ? 4 : 0);
        for (const sh of hunters) { const dd2 = dist(sh, e); if (depth === 'deep' && sh.kind === 'hunter' && dd2 < 30) sc -= (30 - dd2) * 0.15 * (1 + threat * 0.4); if (depth === 'shallow' && dd2 < 12) sc -= 6; }
        if (last) for (const sp of last.splashes) { const c = sqCentre(sp.c, sp.r); if (dist(c, e) < 9) sc -= 2.5; }
        for (const m of monsters) if (dist(m, e) < 10) sc -= 5;
        for (const n of v.contacts) if (n.what === 'noise' && n.band === 'near') { const vv = CVEC[n.bearing]; const np = { x: me.x + vv[0] * 13, y: me.y + vv[1] * 13 }; if (dist(np, e) < 10) sc -= 3; }
        if (ck.kind === 'harbour') { const h = v.harbours[ck.h]; const s2 = sqOf(e); const inH = s2.c === h.c && s2.r === h.r; if (inH && depth === 'shallow') sc += 14; else if (inH) sc -= 6; }
        if (ck.kind === 'city') { const s2 = sqOf(e); if (s2.c === v.city.c && s2.r === v.city.r && depth === 'deep') sc += 12; }
        if (drive === 'silent') sc += 0.6; if (drive === 'flank') sc -= 1.2 + threat;
        sc += rng() * 0.8;
        cands.push({ sc, drive, depth, legs: p ? [p] : [], e });
      }
    }
    cands.sort((a, b) => b.sc - a.sc);
    const best = cands[0] || { drive: 'stop', depth: me.depth, legs: [] };
    Object.assign(o, { drive: best.drive, depth: best.depth, legs: best.legs });
    if (o.drive === 'stop') o.legs = [];
    // cut a cable on the way (Raider and raids)
    if (!o.act && (ck.kind === 'raid' || persona === 'raider') && o.depth === 'shallow') { const e = o.legs.length ? o.legs[0] : me; const b = me.buoys.find(q => q.alive && dist(q, e) <= CUT_R); if (b) o.act = { k: 'cut', buoy: b.id }; }
    if (!o.act && ck.kind === 'raid') { const e = o.legs.length ? o.legs[0] : me; const b = me.buoys.find(q => q.alive && dist(q, e) <= 18); if (b && threat < 2) { const cut = { x: clampP(b.x + (me.x > b.x ? 3 : -3)), y: b.y }; if (lineClear(v, me, cut, false) && dist(me, cut) <= subRange(me, 'cruise', 'shallow')) Object.assign(o, { drive: 'cruise', depth: 'shallow', legs: [cut], act: { k: 'cut', buoy: b.id } }); } }
    if (checkSub(v, pid, o)) { // anything odd: the safest legal thing
      const safe = { t: 'sub', drive: 'stop', depth: me.depth, legs: [], act: null }; if (o.card) safe.card = o.card; return safe;
    }
    return o;
  }

  // ---------- small public helpers for the screen ----------
  function rippleLevel(v, me, drive, depth, legs, act) {
    let lvl = DRIVE[drive].lvl + (depth !== me.depth ? 1 : 0); if (act && act.k === 'ram') return 3; if (act && act.k === 'cut') lvl = Math.max(lvl, 2);
    const e = legs && legs.length ? legs[legs.length - 1] : me;
    if (depth === 'deep') { lvl--; if (terr(v, e) === 'T') lvl--; } if (drive === 'stop' && depth === 'deep' && terr(v, e) === 'W') lvl = 0; return Math.max(0, Math.min(3, lvl));
  }
  function readingText(v, r) {
    const nm = id => { const b = v.buoys.find(q => q.id === id); return b ? b.name : '?'; };
    const what = r.mag >= 3 ? 'A large mass' : r.mag === 2 ? 'Something' : 'A faint disturbance';
    const where = r.buoys.length >= 2 ? `between buoys ${nm(r.buoys[0])} and ${nm(r.buoys[1])}` : `near buoy ${nm(r.buoys[0])}`;
    return `${what} passed ${where}${r.head != null ? `, heading roughly ${COMPASS[r.head]}` : ''}.`;
  }

  const SD = { N, SQ, MAPW, COLS, DRIVE, HEAR, RULES, CARDS, TERRAIN, PERSONAS, COMPASS, CVEC, HARBOUR_NAMES, SUB_NAMES, PING_R, CHARGE_R, RAM_HIT, CUT_R, SUB_EARS, VIEWPORT, PROBE_EARS, DEPTH_COST, SURPRISE_R,
    newGame, apply, resolve, personasOf, belief, forecastSquares, checkOrders, checkSub, checkAlien, waitingFor, hasUnits, alienView, subView, viewFor, reveal, cardName, botOrders, fleetPlan, heatMap, squareHeat,
    sqOf, sqName, sqCentre, parseSq, terr, terrSq, compass, dist, lineClear, walk, pathLen, subRange, rippleLevel, readingText, isHarbourSq, clone, hashRng, shipsOf, sidePlayers };
  if (typeof module !== 'undefined' && module.exports) module.exports = SD; else root.SD = SD;
})(typeof window !== 'undefined' ? window : globalThis);
