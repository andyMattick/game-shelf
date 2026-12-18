/* Chasing Jesse James: the rules, the secret, what the posse can know, and the bots. Pure JS (browser and node).
 *
 * The state has a public part (everything the posse may see) and st.secret, which only Jesse's side holds:
 *   secret = { pos, seed, path:[{slot, pos, salt}], needClothes, needHorse, fx:[...] }
 * fog(st) / strip(st) drop the secret. Online the room holds only the public state; Jesse's device (or, for a bot
 * Jesse, the host's) keeps the secret and acts as referee for everything that needs his stop: a capture, being
 * trapped, the end of the last round. Every leg Jesse rides is sealed in public with sha256(stop:salt) and at the
 * end the whole path is opened and checked by every screen (verify).
 *
 * Travel: on foot (free, one trail), horse (a ticket, up to two trails), stagecoach, train; Jesse also has back
 * trails (hide the kind of travel; the only way onto the riverboat) and fresh horses (two legs in one turn).
 * Andy's additions (Nov 29, 2026): bank robberies (loot, reported by telegraph) and Recognized: whenever he is
 * seen he must get new clothes (a general store; until then no train or stage) and a stolen horse (stables; until
 * then every horse ride shows a rough direction in the log). */
(function (root) {
  'use strict';
  const MAP = (typeof module !== 'undefined' && module.exports) ? require('./map.js') : root.JJMap;
  const NS = MAP.stops.length; // stops are numbered 1..NS
  const STOP = []; for (const s of MAP.stops) STOP[s.id] = s;
  const ADJ = { h: [], s: [], t: [], r: [] };
  for (const k in ADJ) { for (let i = 0; i <= NS; i++) ADJ[k][i] = []; for (const [a, b] of MAP.edges[k]) { ADJ[k][a].push(b); ADJ[k][b].push(a); } }
  // horse: one or two trails; for each destination, the stops it can pass through (0 = direct)
  const H2 = [];
  for (let a = 1; a <= NS; a++) { const m = new Map(); for (const b of ADJ.h[a]) { if (!m.has(b)) m.set(b, []); m.get(b).push(0); } for (const b of ADJ.h[a]) for (const c of ADJ.h[b]) { if (c === a) continue; if (!m.has(c)) m.set(c, []); m.get(c).push(b); } H2[a] = m; }
  // distances in moves for a rider with every kind of ticket (horse up to two trails, stage, train)
  const D = []; {
    const adj = []; for (let a = 1; a <= NS; a++) adj[a] = [...new Set([...H2[a].keys(), ...ADJ.s[a], ...ADJ.t[a]])];
    for (let a = 1; a <= NS; a++) { const d = new Int8Array(NS + 1).fill(99); d[a] = 0; const q = [a]; for (let i = 0; i < q.length; i++) { const x = q[i]; for (const y of adj[x]) if (d[y] === 99) { d[y] = d[x] + 1; q.push(y); } } D[a] = d; }
  }
  const DW = []; // on foot (trails only)
  for (let a = 1; a <= NS; a++) { const d = new Int8Array(NS + 1).fill(99); d[a] = 0; const q = [a]; for (let i = 0; i < q.length; i++) { const x = q[i]; for (const y of ADJ.h[x]) if (d[y] === 99) { d[y] = d[x] + 1; q.push(y); } } DW[a] = d; }
  const BANKS = MAP.stops.filter(s => s.bank).map(s => s.id), HIDEOUTS = MAP.stops.filter(s => s.hideout).map(s => s.id);
  // the rumour's town: the bank town nearest each stop (on foot trails, then any ride, then the lower number)
  const REGION = [0]; for (let a = 1; a <= NS; a++) { let b = null; for (const t of BANKS) { const k = [DW[a][t], D[a][t], t]; if (!b || k[0] < b[0] || (k[0] === b[0] && (k[1] < b[1] || (k[1] === b[1] && k[2] < b[2])))) b = k; } REGION[a] = b[2]; }
  const TICKETS = { w: 'On foot', h: 'Horse', s: 'Stagecoach', t: 'Train', b: 'Back trail', r: 'Riverboat' };
  const DIRS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  function dirOf(a, b) { const A = STOP[a], B = STOP[b], an = Math.atan2(A.y - B.y, B.x - A.x); return ((Math.round(an / (Math.PI / 4)) % 8) + 8) % 8; }
  // ---- the loot rank (Andy, Dec 14): when Jesse wins, the bags he carries away rank his getaway ----
  // (bags spent on bribes don't count; the hideout still needs opts.lootGoal bags). Thresholds from tests/sim.js.
  const RANKS = [
    { id: 'legend', min: 6, name: 'Legend of the border', blurb: 'They will sing about this one.' },
    { id: 'famous', min: 4, name: 'A famous getaway', blurb: 'Every newspaper in Missouri has his name.' },
    { id: 'clean', min: 2, name: 'A clean getaway', blurb: 'Away with the money and the posse none the wiser.' },
    { id: 'skin', min: 0, name: 'Got away with his skin', blurb: 'Free, but with little to show for it.' }
  ];
  const rankOf = bags => RANKS.find(r => bags >= r.min);
  const nextRank = bags => { const up = RANKS.slice().reverse().find(r => r.min > bags); return up ? { rank: up, need: up.min - bags } : null; };
  // ---- bribes (Andy, Dec 14): a bag buys help at the stop where Jesse starts his turn ----
  // Paid before he rides, in the same order as the ride. The posse never learns which bribe, but every bribe starts a
  // rumour on the telegraph: "money changed hands near <town>" (the bank town nearest the stop he paid at).
  const BRIBES = {
    train: { cost: 1, icon: '🚂', name: 'Buy a train ticket', short: 'train ticket', where: 'a railway station', ok: s => !!STOP[s].rail },
    stage: { cost: 1, icon: '🚌', name: 'Buy a stagecoach ticket', short: 'stagecoach ticket', where: 'a stage station', ok: s => !!STOP[s].stage },
    horse: { cost: 1, icon: '🐎', name: 'Buy a fresh horse', short: 'fresh horse', where: 'stables', ok: s => !!STOP[s].stables },
    hide: { cost: 2, icon: '🏚', name: 'Pay a friend to hide you', short: 'hiding place', where: 'any stop', ok: () => true }
  };
  const BRIBE_KINDS = ['train', 'stage', 'horse', 'hide'];

  // ---- rules settings ----
  const LAWMEN = [
    { name: 'Marshal Ada Cole', short: 'Cole', color: '#d9453a', blurb: 'A US Marshal out of Kansas City. Steady hands, steadier nerves.' },
    { name: 'Agent Silas Ford', short: 'Ford', color: '#3a7bd5', blurb: 'A Pinkerton detective who reads train timetables for fun.' },
    { name: 'Deputy Ruth Hale', short: 'Hale', color: '#2f9e6a', blurb: 'A deputy from Clay County who knows every farm lane.' },
    { name: 'Agent Eli Moss', short: 'Moss', color: '#e0a526', blurb: 'A Pinkerton agent; tracks a horse by its shoes.' },
    { name: 'Marshal Tom Byrd', short: 'Byrd', color: '#9b59b6', blurb: 'An old cavalry scout turned lawman.' }
  ];
  const PERSONAS = {
    bold: { name: 'Bold Bandit', side: 'j', blurb: 'went after every bank he could reach.', greed: 1.6, hide: 0.7, aim: 6 },
    ghost: { name: 'Ghost Rider', side: 'j', blurb: 'laid low, rode the back trails and waited for the posse to tire.', greed: 0.1, hide: 1.4, aim: 2 },
    fox: { name: 'Sly Fox', side: 'j', blurb: 'robbed when it was safe and ran when it was not.', greed: 0.9, hide: 1.0, aim: 4 },
    tracker: { name: 'Tracker', side: 'l', blurb: 'rode straight at the last sign of him.', chase: 1.3, spread: 0.8, thrift: 0.6 },
    cutter: { name: 'Cutter', side: 'l', blurb: 'held the rail and stage hubs to cut off his escape.', chase: 0.9, spread: 1.0, thrift: 0.8, hub: 1 },
    steady: { name: 'Steady Hand', side: 'l', blurb: 'saved tickets and closed in slowly.', chase: 1.0, spread: 1.2, thrift: 1.5 }
  };
  // tuned with tests/sim.js (see README): rounds, show-yourself rounds and the loot to escape, by number of lawmen
  const TUNED = {
    2: { reveal: [3, 6, 9, 12, 15, 18, 21, 24], back: 2, fresh: 1, law: [15, 10, 6] }, '2s': { rounds: 17, reveal: [2, 4, 6, 8, 10, 12, 14, 16, 17], back: 1, fresh: 1, law: [16, 11, 7] },
    3: { reveal: [3, 7, 11, 15, 19, 24], back: 3, fresh: 2, law: [15, 10, 6] }, '3s': { reveal: [2, 4, 6, 8, 10, 12, 14, 15], back: 1, fresh: 2, law: [12, 8, 5] },
    4: { reveal: [3, 8, 13, 18, 24], back: 5, fresh: 2, law: [13, 9, 5] }, '4s': { reveal: [2, 5, 8, 11, 13, 15], back: 4, fresh: 2, law: [10, 8, 5] },
    5: { rounds: 22, reveal: [3, 9, 15, 22], back: 6, fresh: 2, law: [10, 8, 4] }, '5s': { reveal: [3, 6, 10, 13, 15], back: 5, fresh: 2, law: [10, 7, 4] }
  };
  function defaults(k, short) {
    const T = TUNED[k + (short ? 's' : '')];
    return { lawmen: k, rounds: T.rounds || (short ? 15 : 24), reveal: T.reveal.slice(), lootGoal: 3, bribes: true, back: T.back, fresh: T.fresh, lawTickets: { h: T.law[0], s: T.law[1], t: T.law[2] }, jTickets: { h: 4, s: 3, t: 3 } };
  }

  // ---- random numbers (seeded; the game is replayable) ----
  function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function draw(st) { const r = rng(st.rs); const v = r(); st.rs = (st.rs * 1103515245 + 12345 + Math.floor(v * 1e6)) >>> 0; return v; }
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---- sha256 (sync, small) for the sealed travel log ----
  const K256 = []; { let n = 2, c = 0; const fr = x => (x - Math.floor(x)) * 4294967296 | 0; while (c < 64) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) K256[c++] = fr(Math.cbrt(n)); n++; } }
  function sha256(str) {
    const bytes = []; for (const ch of unescape(encodeURIComponent(str))) bytes.push(ch.charCodeAt(0));
    const l = bytes.length * 8; bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0); for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (l >>> (i * 8)) & 255);
    let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; const w = new Array(64);
    const R = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < bytes.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const s0 = R(w[i - 15], 7) ^ R(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = R(w[i - 2], 17) ^ R(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) { const S1 = R(e, 6) ^ R(e, 11) ^ R(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K256[i] + w[i]) | 0, S0 = R(a, 2) ^ R(a, 13) ^ R(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0; hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
      h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map(x => x | 0);
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  // the lawman bots' own random stream: made once from the seed, never drawn by the dice (st.rs), so a lawman bot's
  // choice doesn't depend on the rolls to come (no peeking) and it only reads the state. Old saves without it use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const saltOf = (sec, slot) => sha256(sec.seed + ':' + slot).slice(0, 20);
  const seal = (pos, salt) => sha256(pos + ':' + salt).slice(0, 24);

  // ---- a new game ----
  // o: { players:[{name, cid, bot, persona, side:'j'|'l', pieces?}], lawmen, short, seed, secretless }
  // players: one with side 'j' plays Jesse; lawmen are dealt to the 'l' players in turn (a player may ride several).
  function newGame(o) {
    const k = Math.max(2, Math.min(5, o.lawmen || 4)), opts = Object.assign(defaults(k, !!o.short), o.opts || {});
    const seed = (o.seed != null ? o.seed : Math.floor(Math.random() * 1e9)) >>> 0;
    const st = { v: 1, gid: seed.toString(36) + '-' + k, seed, rs: seed ^ 0x5bd1e995, opts, phase: 'hide', slot: 0, turn: 0, posseDone: 0,
      players: [], pieces: [], log: [], sightings: [], recog: 0, banks: {}, loot: 0, commits: [], plog: [], fx: { seq: 0, ev: [] }, winner: null, reason: '', reveal: null };
    st.botSeed = fmix(seed ^ 0x9E3779B9);
    const R = () => draw(st);
    st.pieces.push({ kind: 'j', name: 'Jesse James', tickets: { h: opts.jTickets.h, s: opts.jTickets.s, t: opts.jTickets.t, b: opts.back, f: opts.fresh } });
    const order = LAWMEN.slice(); // the lawmen ride in a fixed order and colours
    const starts = MAP.starts.law.slice(); for (let i = starts.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [starts[i], starts[j]] = [starts[j], starts[i]]; }
    for (let i = 0; i < k; i++) st.pieces.push({ kind: 'l', name: order[i].name, short: order[i].short, color: order[i].color, pos: starts[i], tickets: Object.assign({}, opts.lawTickets), moved: 0 });
    const ps = o.players.map((p, i) => ({ id: i, name: p.name, cid: p.cid || null, bot: !!p.bot, side: p.side, pieces: [] }));
    const jp = ps.find(p => p.side === 'j') || ps[0]; jp.side = 'j'; jp.pieces = [0];
    const lp = ps.filter(p => p !== jp); for (const p of lp) p.side = 'l';
    if (o.lawAssign) o.lawAssign.forEach((pi, li) => ps[pi].pieces.push(li + 1));
    else for (let li = 1; li <= k; li++) lp[(li - 1) % lp.length].pieces.push(li);
    const jPers = ['bold', 'ghost', 'fox'], lPers = ['tracker', 'cutter', 'steady'];
    for (const p of ps) if (p.bot) p.persona = (o.players[p.id] && o.players[p.id].persona) || (p.side === 'j' ? jPers : lPers)[Math.floor(R() * 3)];
    st.players = ps;
    st.plog.push({ init: st.pieces.slice(1).map(p => p.pos) });
    if (!o.secretless) return hide(st, o.secretSeed != null ? o.secretSeed : Math.floor(Math.random() * 1e9));
    return st;
  }
  // Jesse picks his hideaway: done on Jesse's side only (online: on his own device)
  function hide(st, secretSeed) {
    st = clone(st); if (st.phase !== 'hide') return st;
    const r = rng((secretSeed >>> 0) ^ 0x9e3779b9), taken = st.pieces.slice(1).map(p => p.pos);
    const pool = MAP.starts.jesse.filter(s => !taken.includes(s));
    const pos = pool[Math.floor(r() * pool.length)];
    const sec = { pos, seed: (secretSeed >>> 0).toString(36) + '.' + Math.floor(r() * 1e9).toString(36), path: [], needClothes: false, needHorse: false, fx: [], rs: Math.floor(r() * 1e9), spent: 0, bribes: [], hide: false, pass: null };
    const salt = saltOf(sec, 0); sec.path.push({ slot: 0, pos, salt }); st.commits.push(seal(pos, salt));
    st.secret = sec; st.phase = 'play'; st.slot = 1; st.turn = 0;
    pushFx(st, { kind: 'start' });
    return st;
  }
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }; // plain JSON: no undefined fields in effect records
  function pushFx(st, e) { defined(e); st.fx.seq++; e.seq = st.fx.seq; st.fx.ev.push(e); if (st.fx.ev.length > 16) st.fx.ev.shift(); return e; }
  const strip = st => { const s = clone(st); delete s.secret; return s; };
  const fog = strip; // what a lawman (or a lawman bot) may know
  const lawAt = (st, x) => st.pieces.some((p, i) => i > 0 && p.pos === x);
  const occupied = st => new Set(st.pieces.slice(1).map(p => p.pos));
  // the bags he carries: robbed minus spent on bribes (only his side knows); the posse only knows an upper bound
  // (every rumour cost at least one bag)
  const carried = st => st.loot - ((st.secret && st.secret.spent) || 0);
  const rumours = st => st.log.filter(e => e.rum).map(e => ({ slot: e.slot, near: e.rum }));
  const carryMax = st => (st.secret ? carried(st) : Math.max(0, st.loot - rumours(st).length));
  // which bribes he may pay now, at the stop he stands on: [{ kind, cost, ok, why }]
  function bribeChoices(st, sec) {
    sec = sec || st.secret; const out = []; if (!sec || st.opts.bribes === false) return out;
    const have = carried(Object.assign({}, st, { secret: sec })), at = sec.pos;
    const revLeft = st.opts.reveal.some(r => r >= st.slot);
    for (const k of BRIBE_KINDS) {
      const B = BRIBES[k]; let why = null;
      if (!B.ok(at)) why = `only at ${B.where}`;
      else if (k === 'hide' && sec.hide) why = 'already paid: a friend hides you at the next show-yourself round';
      else if (k === 'hide' && !revLeft) why = 'no show-yourself rounds are left';
      else if (have < B.cost) why = `costs ${B.cost} bag${B.cost > 1 ? 's' : ''}; you carry ${have}`;
      out.push({ kind: k, cost: B.cost, ok: !why, why });
    }
    return out;
  }
  // pay a bribe (Jesse's side only): spend the bags, get what was bought, start the rumour for this turn's first ride
  function payBribe(st, kind) {
    const sec = st.secret, B = BRIBES[kind], at = sec.pos;
    sec.spent += B.cost; sec.bribes.push({ slot: st.slot, kind, at, cost: B.cost });
    if (kind === 'train' || kind === 'stage') { const m = kind === 'train' ? 't' : 's'; st.pieces[0].tickets[m]++; sec.pass = { mode: m, at }; }
    else if (kind === 'horse') st.pieces[0].tickets.f++;
    else if (kind === 'hide') sec.hide = true;
    sec.rum = REGION[at];
    return st;
  }

  // ---- legal legs ----
  // a leg: { to, tk, via } (via: the stop a two-trail horse ride passes, 0 if none)
  function lawLegs(st, i) {
    const p = st.pieces[i], occ = occupied(st), out = [], a = p.pos;
    for (const b of ADJ.h[a]) if (!occ.has(b)) out.push({ to: b, tk: 'w', via: 0 });
    if (p.tickets.h > 0) for (const [b, vias] of H2[a]) { if (occ.has(b)) continue; const v = vias.find(x => x === 0 || !occ.has(x)); if (v != null) out.push({ to: b, tk: 'h', via: v }); }
    if (p.tickets.s > 0) for (const b of ADJ.s[a]) if (!occ.has(b)) out.push({ to: b, tk: 's', via: 0 });
    if (p.tickets.t > 0) for (const b of ADJ.t[a]) if (!occ.has(b)) out.push({ to: b, tk: 't', via: 0 });
    return out;
  }
  // Jesse's legs from a stop with a given status (needs the secret, or a guess at it for the posse's reckoning)
  function jLegsFrom(a, occ, tickets, nc, mode) {
    // mode: the kind of travel ('w','h','s','t','r') — returns destinations [{to, via}]
    const out = [];
    if (mode === 'w') { for (const b of ADJ.h[a]) if (!occ.has(b)) out.push({ to: b, via: 0 }); }
    else if (mode === 'h') { for (const [b, vias] of H2[a]) { if (occ.has(b)) continue; const v = vias.find(x => x === 0 || !occ.has(x)); if (v != null) out.push({ to: b, via: v }); } }
    else if (mode === 's' || mode === 't') { if (!nc) for (const b of ADJ[mode][a]) if (!occ.has(b)) out.push({ to: b, via: 0 }); }
    else if (mode === 'r') for (const b of ADJ.r[a]) if (!occ.has(b)) out.push({ to: b, via: 0 });
    return out;
  }
  // every leg Jesse may ride now: [{to, tk, mode, via}] (tk is what the log shows: 'b' for a back trail)
  function jesseLegs(st, from, sec) {
    sec = sec || st.secret; const a = from || sec.pos, occ = occupied(st), T = st.pieces[0].tickets, out = [];
    // a ticket bought from the agent rides from his station this turn even while he is recognized (he was paid not to look)
    const ncFor = m => sec.needClothes && !(sec.pass && sec.pass.mode === m && sec.pass.at === a);
    for (const mode of ['w', 'h', 's', 't']) {
      if (mode !== 'w' && T[mode] <= 0) continue;
      for (const d of jLegsFrom(a, occ, T, ncFor(mode), mode)) out.push({ to: d.to, tk: mode, mode, via: d.via });
    }
    if (T.b > 0) for (const mode of ['w', 'h', 's', 't', 'r']) for (const d of jLegsFrom(a, occ, T, ncFor(mode), mode)) out.push({ to: d.to, tk: 'b', mode, via: d.via });
    return out;
  }
  const isReveal = (st, slot) => st.opts.reveal.includes(slot);
  const whoseTurn = st => st.players.find(p => p.pieces.includes(st.turn));

  // ---- checking and applying actions ----
  // Jesse: { t:'ride', legs:[{to, tk, mode, via, rob}] } (two legs = fresh horses).  Lawman: { t:'ride', to, tk, via }  or { t:'stay' }
  function check(st, pi, act) {
    if (st.phase !== 'play') return 'The game is not under way.';
    if (pi !== st.turn) return 'It is not that rider\'s turn.';
    if (!act) return 'Nothing to do.';
    if (pi === 0) {
      if (!st.secret) return 'Only Jesse\'s side knows where he is.';
      const legs = act.legs || []; if (legs.length < 1 || legs.length > 2) return 'Pick one ride, or two with fresh horses.';
      let s = clone(st);
      if (act.bribe) { const c = bribeChoices(s).find(x => x.kind === act.bribe); if (!c) return 'There is no such bribe.'; if (!c.ok) return 'Not here: ' + c.why + '.'; payBribe(s, act.bribe); }
      const T = s.pieces[0].tickets;
      if (legs.length === 2 && (T.f <= 0 || st.slot + 1 > st.opts.rounds)) return 'No fresh horses left (or too late in the game).';
      for (const L of legs) {
        const ok = jesseLegs(s).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk) && (x.via === (L.via || 0) || L.via == null));
        if (!ok) return 'He can\'t ride there that way.';
        if (L.rob && !(STOP[L.to].bank && !s.banks[L.to])) return 'There is no bank to rob there.';
        s = rideJesse(s, Object.assign({}, L, { mode: L.mode || L.tk, via: ok.via }), true);
        if (s.phase === 'over') break;
      }
      return null;
    }
    if (act.t === 'stay') return lawLegs(st, pi).length ? 'That rider can still move.' : null;
    const ok = lawLegs(st, pi).find(x => x.to === act.to && x.tk === act.tk && (act.via == null || x.via === act.via));
    return ok ? null : 'That rider can\'t go there that way.';
  }
  function rideJesse(st, L, dry) {
    const sec = st.secret, J = st.pieces[0], T = J.tickets, from = sec.pos, slot = st.slot;
    if (L.tk === 'b') T.b--; else if (L.tk !== 'w') T[L.tk]--;
    sec.pos = L.to;
    // errands first (only ending a move counts), then a robbery or a show-yourself round makes him recognized again
    const entry = { slot, tk: L.tk };
    if (sec.rum) { entry.rum = sec.rum; delete sec.rum; } // the rumour of a bribe paid before this ride
    sec.pass = null; // a bought ticket's pass is for the first ride from that station only
    // a hot trail (the two rides right after a robbery: the whole county is out) shows his direction for any ride but a back trail
    if (L.tk !== 'b' && (st.hot || (L.tk === 'h' && sec.needHorse))) entry.dir = dirOf(from, L.to);
    if (st.hot) { entry.hot = true; st.hot--; }
    if (sec.needClothes && STOP[L.to].store) sec.needClothes = false;
    if (sec.needHorse && STOP[L.to].stables) sec.needHorse = false;
    let rob = 0;
    if (L.rob && STOP[L.to].bank && !st.banks[L.to]) {
      rob = STOP[L.to].bank; st.banks[L.to] = slot; st.loot += rob; entry.rob = L.to; entry.bags = rob;
      // Andy (Nov 29): robbing is a bigger help to the posse: the bank posts a reward (each lawman gets a stagecoach and
      // a train ticket and a horse) and his trail stays hot for his next two rides
      st.hot = 2; entry.reward = true; for (let i = 1; i < st.pieces.length; i++) { const t = st.pieces[i].tickets; t.s++; t.t++; t.h++; }
    }
    if (isReveal(st, slot)) { if (sec.hide) { sec.hide = false; entry.hid = true; } else entry.shown = L.to; } // a friend hid him: no poster
    if (entry.rob || entry.shown) { sec.needClothes = true; sec.needHorse = true; st.recog = slot; st.sightings.push({ slot, stop: L.to, why: entry.rob ? 'rob' : 'show' }); }
    st.log.push(entry); st.plog.push({ j: entry });
    const salt = saltOf(sec, slot); sec.path.push({ slot, pos: L.to, salt }); st.commits.push(seal(L.to, salt));
    if (!dry) {
      const e = pushFx(st, { kind: 'jesse', slot, tk: L.tk, dir: entry.dir, shown: entry.shown, rob: entry.rob, bags: rob });
      if (entry.rum) e.rum = entry.rum; if (entry.hid) e.hid = true;
      sec.fx.push({ seq: e.seq, from, to: L.to, via: L.via || 0, mode: L.mode }); if (sec.fx.length > 16) sec.fx.shift();
    }
    st.slot++;
    if (HIDEOUTS.includes(L.to) && carried(st) >= st.opts.lootGoal) return finish(st, 'jesse', `Jesse rode into his hideout at ${STOP[L.to].name} with ${carried(st)} bags of loot and got clean away.`, 'escape');
    return st;
  }
  function apply(st0, pi, act) {
    let st = clone(st0);
    if (pi === 0) {
      if (act.bribe) { payBribe(st, act.bribe); }
      if (act.legs.length === 2) st.pieces[0].tickets.f--;
      for (const L of act.legs) { const ok = jesseLegs(st).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk)); st = rideJesse(st, Object.assign({}, L, { mode: L.mode || L.tk, via: ok ? ok.via : (L.via || 0) })); if (st.phase === 'over') break; }
      if (act.legs.length === 2) { const ev = st.fx.ev; for (let i = ev.length - 1; i >= 0; i--) if (ev[i].kind === 'jesse') { ev[i].double = true; break; } } // on his last ride, also when it ends the game
      if (st.phase === 'over') return st;
      st.turn = 1; st.posseDone = 0;
      return advance(st);
    }
    const p = st.pieces[pi], from = p.pos;
    if (act.t === 'stay') pushFx(st, { kind: 'stay', piece: pi, at: from });
    else {
      if (act.tk !== 'w') { p.tickets[act.tk]--; st.pieces[0].tickets[act.tk]++; } // spent tickets go to Jesse
      const via = act.via != null ? act.via : (lawLegs(st0, pi).find(x => x.to === act.to && x.tk === act.tk) || {}).via || 0;
      p.pos = act.to; st.plog.push({ l: pi, to: act.to });
      pushFx(st, { kind: 'law', piece: pi, from, to: act.to, tk: act.tk, via });
    }
    p.moved = st.slot; st.posseDone++;
    st.turn = pi + 1;
    return advance(st);
  }
  // after a move: skip lawmen who can't move, end the round, let the referee look (only with the secret)
  function advance(st) {
    for (let g = 0; g < 10; g++) {
      if (st.secret) { const r = referee(st, true); if (r) return r; }
      if (st.turn > st.pieces.length - 1) {
        if (st.slot > st.opts.rounds) { st.phase = 'judge'; if (st.secret) return referee(st, true) || st; return st; }
        st.turn = 0; continue;
      }
      if (st.turn >= 1 && !lawLegs(st, st.turn).length) { pushFx(st, { kind: 'stay', piece: st.turn, at: st.pieces[st.turn].pos }); st.turn++; continue; }
      return st;
    }
    return st;
  }
  // the referee: only Jesse's side can run it. Returns the finished state, or null when nothing has happened.
  function referee(st0, inPlace) {
    if (!st0.secret || st0.phase === 'over' || st0.phase === 'hide') return null;
    const st = inPlace ? st0 : clone(st0), pos = st.secret.pos;
    const cat = st.pieces.findIndex((p, i) => i > 0 && p.pos === pos);
    if (cat > 0) { pushFx(st, { kind: 'caught', piece: cat, at: pos }); return finish(st, 'posse', `${st.pieces[cat].name} caught Jesse James at ${STOP[pos].name} (stop ${pos}).`, 'caught'); }
    if (st.phase === 'judge') { const c = carried(st); return finish(st, 'jesse', `Jesse stayed free for all ${st.opts.rounds} rounds${c ? ` with ${c} bag${c === 1 ? '' : 's'} of loot` : ''}.`, 'free'); }
    if (st.turn === 0 && st.phase === 'play' && !jesseLegs(st).length) { pushFx(st, { kind: 'trapped', at: pos }); return finish(st, 'posse', `The posse boxed Jesse in at ${STOP[pos].name}: nowhere left to ride.`, 'trapped'); }
    return inPlace ? null : null;
  }
  function finish(st, who, reason, how) {
    st.phase = 'over'; st.winner = who; st.reason = reason; st.how = how;
    st.reveal = { path: st.secret.path.map(p => ({ slot: p.slot, pos: p.pos, salt: p.salt })), pos: st.secret.pos, bribes: (st.secret.bribes || []).map(b => Object.assign({}, b)), spent: st.secret.spent || 0 };
    st.carried = carried(st); if (who === 'jesse') { const r = rankOf(st.carried); st.rank = r.id; st.reason += ` ${r.name}!`; }
    pushFx(st, { kind: 'over', winner: who, how, at: st.secret.pos });
    return st;
  }
  // everyone checks the opened travel log against the seals and the rules
  function verify(st) {
    if (!st.reveal) return { ok: false, why: 'not opened yet' };
    const P = st.reveal.path; if (P.length !== st.commits.length) return { ok: false, why: 'wrong number of legs' };
    for (let i = 0; i < P.length; i++) if (seal(P[i].pos, P[i].salt) !== st.commits[i]) return { ok: false, why: 'seal ' + i + ' does not match' };
    if (!MAP.starts.jesse.includes(P[0].pos)) return { ok: false, why: 'bad start' };
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1].pos, b = P[i].pos, e = st.log[i - 1]; if (!e) return { ok: false, why: 'log too short' };
      const can = { w: ADJ.h[a].includes(b), h: H2[a].has(b), s: ADJ.s[a].includes(b), t: ADJ.t[a].includes(b) };
      const okLeg = e.tk === 'b' ? (can.w || can.h || can.s || can.t || ADJ.r[a].includes(b)) : can[e.tk];
      if (!okLeg) return { ok: false, why: 'leg ' + i + ' is not a legal ride' };
      if (e.shown && e.shown !== b) return { ok: false, why: 'leg ' + i + ' showed the wrong stop' };
      if (e.rob && e.rob !== b) return { ok: false, why: 'leg ' + i + ' robbed somewhere else' };
      if (e.dir != null && dirOf(a, b) !== e.dir) return { ok: false, why: 'leg ' + i + ' direction' };
      if (st.opts.reveal.includes(e.slot) && !e.shown && !e.hid) return { ok: false, why: 'leg ' + i + ' skipped a show-yourself round' };
    }
    // the bribes: each paid where the trail says he stood, with a rumour naming the right town, and never more than he had
    const B = st.reveal.bribes || [], at = slot => { for (let i = P.length - 1; i >= 0; i--) if (P[i].slot < slot) return P[i].pos; return P[0].pos; };
    let spent = 0, hides = 0;
    for (const b of B) {
      const e = st.log.find(x => x.slot === b.slot); if (!e || e.rum !== REGION[b.at]) return { ok: false, why: 'a bribe without its rumour' };
      if (at(b.slot) !== b.at || !BRIBES[b.kind] || !BRIBES[b.kind].ok(b.at) || b.cost !== BRIBES[b.kind].cost) return { ok: false, why: 'a bribe paid in the wrong place' };
      spent += b.cost; const robbed = st.log.filter(x => x.slot < b.slot && x.bags).reduce((t, x) => t + x.bags, 0); if (spent > robbed) return { ok: false, why: 'spent bags he did not have' };
      if (b.kind === 'hide') hides++;
    }
    if (st.log.filter(e => e.rum).length !== B.length) return { ok: false, why: 'a rumour without a bribe' };
    if (st.log.filter(e => e.hid).length > hides) return { ok: false, why: 'hidden without paying' };
    if (spent !== (st.reveal.spent || 0) || (st.carried != null && st.carried !== st.loot - spent)) return { ok: false, why: 'the bags do not add up' };
    if (st.how === 'escape' && st.loot - spent < st.opts.lootGoal) return { ok: false, why: 'escaped without the loot' };
    return { ok: true };
  }

  // ---- what the posse can know: the set of (stop, needs clothes, needs horse) he could be in ----
  // folded from st.plog (public): the start, every lawman move, every travel-log entry. Cached per game and length.
  const PCACHE = new Map();
  const enc = (s, nc, nh) => s * 4 + (nc ? 2 : 0) + (nh ? 1 : 0);
  function stepEntry(states, occ, e) {
    const out = new Set(), noT = { h: 1, s: 1, t: 1, b: 1 };
    for (const x of states) {
      const a = x >> 2, nc = !!(x & 2), nh = !!(x & 1);
      if (e.rum && REGION[a] !== e.rum) continue; // a rumour: he paid a bribe near that town before this ride
      const modes = e.tk === 'b' ? ['w', 'h', 's', 't', 'r'] : [e.tk];
      if (e.tk === 'h' && !e.hot && (e.dir != null) !== nh) continue; // a known horse shows its direction; a stolen one doesn't
      // after a rumour he may have bought a ticket from the agent here: that kind rides even while recognized
      const ncm = m => nc && !(e.rum && ((m === 't' && STOP[a].rail) || (m === 's' && STOP[a].stage)));
      for (const m of modes) for (const d of jLegsFrom(a, occ, noT, ncm(m), m)) {
        if (e.dir != null && dirOf(a, d.to) !== e.dir) continue; // a known horse, or a hot trail after a robbery
        const b = d.to; let nc2 = nc && !STOP[b].store, nh2 = nh && !STOP[b].stables;
        if (e.shown || e.rob) { if (b !== (e.shown || e.rob)) continue; nc2 = true; nh2 = true; }
        out.add(enc(b, nc2, nh2));
      }
    }
    return out;
  }
  function possibleStates(st) {
    const L = st.plog.length, key = st.gid + ':' + L + ':' + JSON.stringify(st.plog[L - 1]);
    if (PCACHE.has(key)) return PCACHE.get(key);
    let i = L - 1, base = null;
    for (; i > 0; i--) { const k2 = st.gid + ':' + i + ':' + JSON.stringify(st.plog[i - 1]); if (PCACHE.has(k2)) { base = PCACHE.get(k2); break; } }
    let states, occ;
    if (!base) { occ = st.plog[0].init.slice(); states = new Set(MAP.starts.jesse.filter(s => !occ.includes(s)).map(s => enc(s, false, false))); i = 1; }
    else { states = base.states; occ = base.occ.slice(); }
    for (; i < L; i++) {
      const ev = st.plog[i];
      if (ev.j) states = stepEntry(states, new Set(occ), ev.j);
      else if (ev.l) { occ[ev.l - 1] = ev.to; const s2 = new Set(); for (const x of states) if ((x >> 2) !== ev.to) s2.add(x); states = s2; }
      const res = { states, occ: occ.slice() };
      if (PCACHE.size > 20000) PCACHE.clear();
      PCACHE.set(st.gid + ':' + (i + 1) + ':' + JSON.stringify(ev), res);
    }
    return PCACHE.get(key) || { states, occ };
  }
  // stops he could be on, with a weight each (sums to 1)
  function possible(st) {
    const { states } = possibleStates(st), w = new Map();
    for (const x of states) w.set(x >> 2, (w.get(x >> 2) || 0) + 1);
    const n = states.size || 1; for (const [k, v] of w) w.set(k, v / n);
    return w;
  }
  // could he still be recognized (as far as the posse knows)? share of his possible states that still need an errand
  function recogGuess(st) { const { states } = possibleStates(st); let c = 0, h = 0; for (const x of states) { if (x & 2) c++; if (x & 1) h++; } const n = states.size || 1; return { clothes: c / n, horse: h / n }; }

  // ---- bots ----
  function botAction(st, pi) {
    if (pi === 0) return jesseBot(st);
    return lawBot(fog(st), pi); // a lawman bot only ever sees the public state
  }
  function persOf(st, pi) { const p = st.players.find(q => q.pieces.includes(pi)); return PERSONAS[p && p.persona] || PERSONAS[pi === 0 ? 'fox' : 'tracker']; }
  function lawBot(st, pi) {
    const legs = lawLegs(st, pi); if (!legs.length) return { t: 'stay' };
    const P = possible(st), pers = persOf(st, pi), me = st.pieces[pi], R = rng(((st.botSeed | 0) ^ (pi * 7919) ^ st.slot * 104729) >>> 0);
    const others = st.pieces.filter((p, i) => i > 0 && i !== pi).map(p => p.pos);
    const many = P.size > 18, nextReveal = st.opts.reveal.find(r => r >= st.slot) || 99, toReveal = nextReveal - st.slot;
    const left = st.opts.rounds - st.slot + 1;
    // the loot he needs: hideouts matter once he could escape
    const cm = carryMax(st), hideW = cm >= st.opts.lootGoal - 1 ? (cm >= st.opts.lootGoal ? 0.9 : 0.35) : 0;
    // the squeeze: from each stop he could be on, how many of his rides land out of the posse's reach next round
    const J = st.pieces[0].tickets, guess = recogGuess(st);
    const reachOf = (pos, T) => { const r = new Set(ADJ.h[pos]); if (T.h > 0) for (const x of H2[pos].keys()) r.add(x); if (T.s > 0) for (const x of ADJ.s[pos]) r.add(x); if (T.t > 0) for (const x of ADJ.t[pos]) r.add(x); r.add(pos); return r; };
    const Rothers = new Set(); st.pieces.forEach((p, i) => { if (i > 0 && i !== pi) for (const x of reachOf(p.pos, p.tickets)) Rothers.add(x); });
    const Pl = [...P.entries()];
    const succ = Pl.map(([x]) => { const o = new Set(ADJ.h[x]); if (J.h > 0) for (const y of H2[x].keys()) o.add(y); if (guess.clothes < 0.95) { if (J.s > 0) for (const y of ADJ.s[x]) o.add(y); if (J.t > 0) for (const y of ADJ.t[x]) o.add(y); } if (J.b > 0) for (const y of ADJ.r[x]) o.add(y); return [...o]; });
    const big = Pl.length > 110;
    let best = null, bs = -1e9;
    for (const L of legs) {
      const b = L.to; let s = 0;
      s += (P.get(b) || 0) * 60 * pers.chase;
      if (!big) {
        const T2 = Object.assign({}, me.tickets); if (L.tk !== 'w') T2[L.tk]--;
        const Rb = reachOf(b, T2); let sq = 0;
        Pl.forEach(([x, w], i) => { if (x === b) return; let safe = 0; for (const y of succ[i]) if (!Rothers.has(y) && !Rb.has(y)) safe++; sq += w * (safe === 0 ? -3 : Math.log2(1 + safe)); });
        s -= sq * 9 * pers.chase;
      }
      let cov = 0;
      for (const [x, w] of P) { let d = D[b][x]; for (const o of others) d = Math.min(d, D[o][x] + 0.35); cov += w * Math.min(d, 6); }
      s -= cov * 6 * pers.chase;
      if (hideW) for (const h of HIDEOUTS) { let d = D[b][h]; for (const o of others) d = Math.min(d, D[o][h]); let jd = 9; for (const [x] of P) jd = Math.min(jd, D[x][h]); s -= hideW * Math.max(0, 3 - (jd - d)) * 2; }
      // mobility: stations help when he's lost or a show-yourself round is near
      const mob = (ADJ.t[b].length ? 2 : 0) + (ADJ.s[b].length ? 1 : 0);
      if (many || toReveal <= 1) s += mob * (pers.hub ? 1.6 : 0.8) * (me.tickets.t > 0 ? 1 : 0.4);
      // spend tickets wisely
      const cost = { w: 0, h: 0.6, s: 0.9, t: 1.6 }[L.tk] * pers.thrift * (left > 6 ? 1 : 0.3);
      s -= cost * (me.tickets[L.tk] <= 1 ? 2 : 1);
      // don't crowd a partner
      for (const o of others) if (D[b][o] <= 1) s -= 0.8 * pers.spread;
      s += R() * 0.3;
      if (s > bs) { bs = s; best = L; }
    }
    return { t: 'ride', to: best.to, tk: best.tk, via: best.via };
  }
  // what one more log entry would leave the posse knowing (how many stops he could be on)
  function spreadAfter(st, entry, statesNow) {
    const occ = new Set(st.pieces.slice(1).map(p => p.pos));
    const s2 = stepEntry(statesNow, occ, entry), stops = new Set(); for (const x of s2) stops.add(x >> 2); return stops.size;
  }
  function jesseBot(st0) {
    const pers = persOf(st0, 0);
    const R = rng((st0.secret.rs ^ (st0.slot * 2654435761)) >>> 0);
    const law = st0.pieces.slice(1);
    // where each lawman can reach on his next move
    const reach = new Map(); law.forEach((p, i) => { for (const L of lawLegs(st0, i + 1)) reach.set(L.to, (reach.get(L.to) || 0) + 1); reach.set(p.pos, 9); });
    const reach2 = new Map(); for (const [b] of reach) for (const c of [...H2[b].keys(), ...ADJ.s[b], ...ADJ.t[b]]) reach2.set(c, (reach2.get(c) || 0) + 1);
    const statesNow = possibleStates(st0).states;
    const left = st0.opts.rounds - st0.slot + 1;
    // the rank he rides for (his personality's aim); late in the chase, or with the law close, he takes what he has
    const aim = pers.aim || 3, goal = st0.opts.lootGoal;
    const wantOut = s => { const c = carried(s); return c >= goal && (c >= aim || left <= 4 || (reach.get(s.secret.pos) || 0) > 0); };
    const spreadMemo = new Map();
    function legScore(s0, L, last) {
      const b = L.to, slot = s0.slot, T = s0.pieces[0].tickets; let sc = 0;
      const danger = reach.get(b) || 0, have = carried(s0), canEscape = have >= goal, out = wantOut(s0);
      if (last) sc -= danger * 120;
      let md = 9; for (const p of law) md = Math.min(md, D[p.pos][b]); sc += Math.min(md, 4) * 6 * pers.hide;
      sc -= (reach2.get(b) || 0) * 0.6;
      // how lost the posse stays: the log entry this leg writes (a friend's hiding place keeps a show-yourself round quiet)
      if (!isReveal(s0, slot) || s0.secret.hide) {
        const e = { slot, tk: L.tk }; if (L.tk !== 'b' && (s0.hot || (L.tk === 'h' && s0.secret.needHorse))) e.dir = dirOf(s0.secret.pos, b); if (s0.hot) e.hot = true;
        if (s0.secret.rum) e.rum = s0.secret.rum;
        if (L.rob) e.rob = b;
        if (!L.rob) { const k = JSON.stringify(e); let n = spreadMemo.get(k); if (n == null) { n = spreadAfter(s0, e, statesNow); spreadMemo.set(k, n); } sc += Math.log2(1 + n) * 5 * pers.hide; }
      }
      // tickets
      if (L.tk === 'b') sc -= (isReveal(s0, slot) && !s0.secret.hide ? 30 : 6) * (T.b <= 1 ? 2 : 1) + (L.mode === 'r' ? -2 : 0);
      else if (L.tk === 'h') sc -= 1;
      else if (L.tk === 's' || L.tk === 't') sc -= T[L.tk] <= 1 ? 3 : 0.5;
      // errands
      if (s0.secret.needClothes && STOP[b].store) sc += 9;
      if (s0.secret.needHorse && STOP[b].stables) sc += 7;
      // loot and the getaway
      const bank = L.rob ? STOP[b].bank : 0;
      if (L.rob) { const safe = Math.min(md, 4); sc += bank * 14 * pers.greed * (safe >= 3 ? 1 : safe === 2 ? 0.45 : 0.05) * (danger ? 0.1 : 1) + (have < goal && have + bank >= goal ? 10 * pers.greed : 0) + (have < aim ? 3 * bank * pers.greed : 0) - 8; }
      if (canEscape || (L.rob && have + bank >= goal)) {
        let hd = 9; for (const h of HIDEOUTS) hd = Math.min(hd, D[b][h]);
        const pull = out || (L.rob && have + bank >= aim) ? 8 : 2.5;
        sc += (4 - Math.min(hd, 4)) * pull;
        // riding into a hideout with the loot ends the chase at once: he does it when he's ready (or the law is close)
        if (HIDEOUTS.includes(b) && canEscape) sc += out ? 1000 : 40 + 25 * (left <= 6 ? 1 : 0);
      }
      if (!out && pers.greed > 0.5 && left > 4) { let bd = 9; for (const x of BANKS) if (!s0.banks[x]) bd = Math.min(bd, D[b][x]); sc += (4 - Math.min(bd, 4)) * 1.2 * pers.greed * (have < aim ? 1.5 : 1); }
      return sc + R() * 1.5;
    }
    // the best order from a state (one ride, or two with fresh horses)
    function decide(st) {
      const T = st.pieces[0].tickets;
      const opts1 = jesseLegs(st);
      const withRob = [];
      for (const L of opts1) { withRob.push(L); if (STOP[L.to].bank && !st.banks[L.to]) withRob.push(Object.assign({}, L, { rob: true })); }
      let best = null, bs = -1e9;
      for (const L of withRob) { const s = legScore(st, L, true); if (s > bs) { bs = s; best = { legs: [L] }; } }
      if (!best) return { best: null, bs: -1e9 };
      // fresh horses: when every single ride is in reach of the posse, or right after a show-yourself round
      const threatened = (reach.get(best.legs[0].to) || 0) > 0;
      const justSeen = st.recog === st.slot - 1;
      if (T.f > 0 && st.slot + 1 <= st.opts.rounds && (threatened || (justSeen && R() < 0.5))) {
        let b2 = null, s2b = -1e9;
        const firsts = opts1.filter(L => L.tk !== 'b' || T.b > 1).sort(() => R() - 0.5).slice(0, 40);
        for (const L1 of firsts) {
          const s1 = rideJesse(clone(st), Object.assign({}, L1), true); if (s1.phase === 'over') continue;
          for (const L2 of jesseLegs(s1)) { const sc = legScore(s1, L2, true) - (L2.tk === 'b' && L1.tk === 'b' ? 8 : 0); if (sc > s2b) { s2b = sc; b2 = [L1, L2]; } }
        }
        if (b2 && s2b - 25 > bs) { best = { legs: b2 }; bs = s2b - 25; }
      }
      return { best, bs };
    }
    let { best, bs } = decide(st0);
    // bribes: worth a bag only when the ride it buys is clearly better than the best ride without it. A bag he keeps
    // counts toward his rank and the hideout, so the price grows when it would drop him under the 3 bags or his aim.
    if (st0.opts.bribes !== false) {
      const have = carried(st0);
      for (const c of bribeChoices(st0)) {
        if (!c.ok) continue;
        if (c.kind === 'hide' && !isReveal(st0, st0.slot)) continue; // a hiding place pays off at a show-yourself round
        if ((c.kind === 'train' || c.kind === 'stage') && !st0.secret.needClothes && st0.pieces[0].tickets[c.kind === 'train' ? 't' : 's'] > 0) continue;
        if (c.kind === 'horse' && !((reach.get(best && best.legs[best.legs.length - 1].to) || 0) > 0)) continue;
        const after = have - c.cost, price = c.cost * (6 + 5 * pers.greed) + (have >= goal && after < goal ? 30 : 0) + (have >= aim && after < aim ? 12 * pers.greed : 0);
        const sb = payBribe(clone(st0), c.kind), r = decide(sb);
        if (r.best && r.bs - price > bs) { bs = r.bs - price; best = Object.assign({ bribe: c.kind }, r.best); }
      }
    }
    const act = { t: 'ride', legs: best.legs.map(L => ({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!L.rob })) };
    if (best.bribe) act.bribe = best.bribe;
    return act;
  }

  // ---- small helpers for the UI ----
  function roundsLeft(st) { return Math.max(0, st.opts.rounds - st.slot + 1); }
  function describeEntry(e) {
    const t = e.tk === 'b' ? 'Back trail' : TICKETS[e.tk];
    return t + (e.dir != null ? ', rode ' + DIRS[e.dir] + (e.hot ? ' (hot trail)' : '') : '') + (e.rob ? `, robbed the bank at ${STOP[e.rob].name}${e.reward ? " (reward posted: every lawman gets a horse, a stagecoach and a train ticket)" : ""}` : '') + (e.shown ? `, seen at ${STOP[e.shown].name}` : '') + (e.hid ? ', no poster: somebody hid him' : '') + (e.rum ? `; money changed hands near ${STOP[e.rum].name}` : '');
  }
  const dryLeg = (st, L) => rideJesse(clone(st), Object.assign({ mode: L.tk }, L), true);
  const dryBribe = (st, kind) => payBribe(clone(st), kind);
  const regionStops = t => { const o = []; for (let a = 1; a <= NS; a++) if (REGION[a] === t) o.push(a); return o; };
  const JJ = { stepEntry, RANKS, rankOf, nextRank, BRIBES, BRIBE_KINDS, REGION, regionStops, carried, carryMax, rumours, bribeChoices, dryBribe, jLegsFrom, draw, fmix, enc, occupied, dryLeg, MAP, STOP, ADJ, H2, D, DW, NS, BANKS, HIDEOUTS, TICKETS, DIRS, LAWMEN, PERSONAS, defaults, rng, sha256, seal, newGame, hide, strip, fog, lawLegs, jesseLegs, check, apply, referee, verify, possible, possibleStates, recogGuess, botAction, lawBot, jesseBot, whoseTurn, isReveal, dirOf, roundsLeft, describeEntry, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = JJ; else root.JJ = JJ;
})(typeof window !== 'undefined' ? window : globalThis);
