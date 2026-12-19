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
  const BANKS = MAP.stops.filter(s => s.bank).map(s => s.id), HIDEOUTS = MAP.stops.filter(s => s.hideout).map(s => s.id), STABLES = MAP.stops.filter(s => s.stables).map(s => s.id);
  // bot weights for the Dec 18 rules (tuned with tests/sim.js)
  let HORSE_W = 6, STEAL_W = 1, AMBUSH_W = 800, COP_T = 0.22, ROB_W = 6, ROB_C = 0; // Dec 19: robbing pays, a trap ends the chase
  // the rumour's town: the bank town nearest each stop (on foot trails, then any ride, then the lower number)
  const REGION = [0]; for (let a = 1; a <= NS; a++) { let b = null; for (const t of BANKS) { const k = [DW[a][t], D[a][t], t]; if (!b || k[0] < b[0] || (k[0] === b[0] && (k[1] < b[1] || (k[1] === b[1] && k[2] < b[2])))) b = k; } REGION[a] = b[2]; }
  // back trails (Andy, Dec 18): a secret trail from where he stands to one of the 3 towns nearest it (straight-line, then
  // the lower id). Only outlaws know them: the posse never sees one drawn and can't ride one. 2 for each outlaw.
  const TOWNS = MAP.stops.filter(s => s.town).map(s => s.id);
  const BACK = [[]]; for (let a = 1; a <= NS; a++) { const A = MAP.stops[a - 1], dd = t => Math.hypot(STOP[t].x - A.x, STOP[t].y - A.y); BACK[a] = TOWNS.filter(t => t !== a).sort((p, q) => dd(p) - dd(q) || p - q).slice(0, 3); }
  const TICKETS = { w: 'On foot', h: 'Horse', s: 'Stagecoach', t: 'Train', b: 'Back trail', r: 'Riverboat' };
  // double rides (Andy, Dec 18): a walk plus one other kind of ride, in either order; never two trains, stages or horses
  const doubleOK = (a, b) => (a === 'w') !== (b === 'w');
  // the state the posse reckons with: (stop, needs clothes, his horse is known, on a horse)
  const enc = (s, nc, nh, m) => s * 8 + (nc ? 4 : 0) + (nh && m ? 2 : 0) + (m ? 1 : 0);
  const sOf = x => x >> 3, ncOf = x => !!(x & 4), nhOf = x => !!(x & 2), mOf = x => !!(x & 1);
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
    horse: { cost: 1, icon: '🐎', name: 'Buy a horse', short: 'horse', where: 'stables', ok: s => !!STOP[s].stables, silent: true }, // nobody reports a paid-for horse (Andy, Dec 18)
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
    bold: { name: 'Bold Bandit', side: 'j', blurb: 'went after every bank he could reach.', greed: 1.6, hide: 0.7, aim: 7 },
    ghost: { name: 'Ghost Rider', side: 'j', blurb: 'laid low, kept well away from the posse and waited for it to tire.', greed: 0.5, hide: 1.4, aim: 3 },
    fox: { name: 'Sly Fox', side: 'j', blurb: 'robbed when it was safe and ran when it was not.', greed: 1.1, hide: 1.0, aim: 5 },
    tracker: { name: 'Tracker', side: 'l', blurb: 'rode straight at the last sign of him.', chase: 1.3, spread: 0.8, thrift: 0.6 },
    cutter: { name: 'Cutter', side: 'l', blurb: 'held the rail and stage hubs to cut off his escape.', chase: 0.9, spread: 1.0, thrift: 0.8, hub: 1 },
    steady: { name: 'Steady Hand', side: 'l', blurb: 'saved tickets and closed in slowly.', chase: 1.0, spread: 1.2, thrift: 1.5 }
  };
  // tuned with tests/sim.js (see README): rounds, show-yourself rounds and the loot to escape, by number of lawmen
  // (Dec 18 retune for Andy's new rules: 1 train + 2 stage tickets, horses, 2 back trails, walk + one double rides,
  // hidden officers; tests/sim.js 1200 games, see README) back trails are 2 for everyone now (Andy), so 'back' is unused
  const TUNED = {
    2: { reveal: [3, 6, 9, 12, 15, 18, 21, 24], back: 2, fresh: 3, law: [9, 6, 4] }, '2s': { rounds: 17, reveal: [3, 6, 9, 12, 15, 17], back: 2, fresh: 2, law: [11, 7, 4] },
    3: { reveal: [3, 9, 15, 21, 24], back: 2, fresh: 4, law: [9, 6, 4] }, '3s': { reveal: [3, 8, 12, 15], back: 2, fresh: 4, law: [9, 6, 3] },
    4: { reveal: [4, 10, 16, 22, 24], back: 2, fresh: 5, law: [7, 5, 2] }, '4s': { reveal: [3, 7, 11, 15], back: 2, fresh: 4, law: [7, 5, 2] },
    5: { rounds: 22, reveal: [4, 11, 18, 22], back: 2, fresh: 5, law: [6, 5, 2] }, '5s': { reveal: [4, 8, 12, 15], back: 2, fresh: 5, law: [6, 4, 2] }
  };
  function defaults(k, short) {
    const T = TUNED[k + (short ? 's' : '')];
    // Andy, Dec 18: every outlaw starts with 1 train and 2 stagecoach tickets and 2 back trails, on a horse (no horse
    // tickets: he keeps riding it until he leaves it, then steals or buys another); lawmen never pass tickets to him
    return { lawmen: k, rounds: T.rounds || (short ? 15 : 24), reveal: T.reveal.slice(), lootGoal: 3, bribes: true, back: 2, fresh: T.fresh, lawTickets: { h: T.law[0], s: T.law[1], t: T.law[2] }, jTickets: { h: 0, s: 2, t: 1 }, cops: COPS.max, copCost: COPS.cost };
  }

  // hidden officers (Andy, Dec 18): the posse may hide officers in a bank (Gang v Gang: a bank, train or stagecoach job).
  // Every robbery rolls a die; each officer waiting there catches on a wider roll (1: 5-6, 2: 4-6, 3: 3-6). The
  // outlaws see how many have been hidden, never where, until a robbery meets them. Any open bank, on a lawman's move (it
  // doesn't use his ride; he pays a stagecoach ticket, which is how the outlaws know one went out); at most 3 a game,
  // 3 in one place, one a round. (Placing one only where a lawman stands would tell the outlaws where.)
  const COPS = { max: 3, per: 3, cost: 's' };
  const caughtFrom = n => 6 - Math.min(n || 0, COPS.per); // the lowest roll that catches him
  // Andy, Dec 19: (1) a trap springs once: a robbery at a place where officers wait springs it, those officers are used
  // up (they never wait there again) and the newspaper tells everyone; (2) a trap doesn't catch everyone: when the die
  // catches, each officer waiting there catches one robber (picked at random), and at least one robber of a crew of two
  // or more always gets away with his share; a lone robber is the whole crew, so he is caught. (3) No officers, nobody
  // to catch anyone: a plain 6 means the town marshal drove them off with nothing.
  // dieResult: 'caught' (the trap caught someone), 'off' (a plain 6: driven off empty-handed) or 'clean'
  const dieResult = (n, roll) => (n > 0 ? (roll >= caughtFrom(n) ? 'caught' : 'clean') : roll >= 6 ? 'off' : 'clean');
  const trapCatch = (n, crew) => (crew <= 1 ? crew : Math.max(1, Math.min(n, crew - 1))); // how many robbers a sprung trap catches
  // officers still waiting somewhere (the outlaws see this count; sprung traps are in the newspaper)
  const copsWaiting = st => { const c = st.cops || { n: 0 }; return Math.max(0, (c.n || 0) - (c.sprung || []).reduce((a, x) => a + x.n, 0)); };
  // the trap at s springs (public: who reads the paper knows); its officers are used up
  function springTrap(st, s, n, caught) { if (st.lsec && st.lsec.at) delete st.lsec.at[s]; st.cops = st.cops || { n: 0, round: 0, log: [] }; st.cops.sprung = (st.cops.sprung || []).concat([{ slot: st.slot, at: s, n, caught }]); }
  // the rule in words, one source for help, How to play, the robbery buttons and cards, and the Caught screen
  const DIE_RULE = 'Every robbery rolls a die, and only the posse\'s hidden officers catch anyone. Where officers wait, the trap springs: 1 officer catches on 5–6, 2 on 4–6, 3 on 3–6, and each officer catches one robber (picked at random); in a crew of two or more at least one robber always gets away with his share. Caught or not, those officers are used up, and the newspaper tells everyone. With no officers there, a 6 only means the town marshal drove the robbers off with nothing.';
  const DIE_RULE_CLASSIC = 'Every robbery rolls a die, and only the posse\'s hidden officers catch anyone. Where officers wait, the trap springs: 1 officer catches on 5–6, 2 on 4–6, 3 on 3–6, and Jesse is caught in the act (he rides alone, so the trap\'s one catch is him). Caught or not, those officers are used up, and the newspaper tells everyone. With no officers there, a 6 only means the town marshal drove him off with nothing.';
  const dieRule = gang => (gang ? DIE_RULE : DIE_RULE_CLASSIC);
  // the die: from the law's secret salt and the round, so neither side can steer it
  function copRoll(lsec, slot, at) { return 1 + (parseInt(sha256((lsec ? lsec.salt : 'x') + ':' + slot + ':' + at).slice(0, 8), 16) % 6); }
  const copsAt = (st, s) => (st.lsec && st.lsec.at && st.lsec.at[s]) || 0;
  // what a bank pays and what a robbery gives the posse (Andy, Dec 19: robberies should be common and the loot rank
  // used; tests/sim.js retune): a bank pays 2 bags (3 at the big three), the reward is a horse ticket for every lawman
  // and his next ride shows its direction (before: 1 or 2 bags; a horse, stagecoach and train ticket; two rides)
  let BANK_PLUS = 1; const bankBags = s => STOP[s].bank + BANK_PLUS;
  const REWARD = { h: 1, s: 0, t: 0 }; let HOT = 1;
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
    newLaw(st, o.lawSeed);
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
  // the law's own secret: where its hidden officers wait (never drawn or told on an outlaw's screen; see jview)
  function newLaw(st, lawSeed) { st.lsec = { salt: sha256('law:' + (lawSeed != null ? lawSeed : st.seed * 31 + 7)).slice(0, 20), at: {} }; st.cops = { n: 0, round: 0, log: [] }; }
  // what an outlaw (or an outlaw bot) may know of the state: everything but the law's hidden officers
  const jview = st => { if (!st || !st.lsec) return st; const s = Object.assign({}, st); delete s.lsec; return s; };
  // may the posse hide an officer now (the lawman whose turn it is pays)? at: a bank (or a job, in Gang v Gang)
  function copWhy(st, pi, at, isPlace) {
    const max = st.opts.cops == null ? COPS.max : st.opts.cops, c = st.cops || { n: 0 };
    if (!st.lsec) return 'only the posse\'s side knows where its officers are';
    if (!max) return 'hidden officers are off in this game';
    if (c.n >= max) return `all ${max} officers are already hidden`;
    if (c.round === st.slot) return 'one officer a round';
    if (pi < 1 || pi !== st.turn) return 'only on a lawman\'s move';
    const k = st.opts.copCost || COPS.cost; if (!(st.pieces[pi].tickets[k] > 0)) return `costs ${TICKETS[k].toLowerCase()} ticket; ${st.pieces[pi].short} has none`;
    if (at != null) { if (!isPlace(at)) return 'only in a bank (or a job) that hasn\'t been robbed'; if (copsAt(st, at) >= COPS.per) return `${COPS.per} officers are already waiting there`; }
    return null;
  }
  function placeCop(st, pi, at) { const k = st.opts.copCost || COPS.cost; st.pieces[pi].tickets[k]--; st.lsec.at[at] = (st.lsec.at[at] || 0) + 1; st.cops.n++; st.cops.round = st.slot; st.cops.log.push({ slot: st.slot, piece: pi }); pushFx(st, { kind: 'cop', piece: pi, n: st.cops.n }); return st; }
  // Jesse picks his hideaway: done on Jesse's side only (online: on his own device)
  function hide(st, secretSeed) {
    st = clone(st); if (st.phase !== 'hide') return st;
    const r = rng((secretSeed >>> 0) ^ 0x9e3779b9), taken = st.pieces.slice(1).map(p => p.pos);
    const pool = MAP.starts.jesse.filter(s => !taken.includes(s));
    const pos = pool[Math.floor(r() * pool.length)];
    const sec = { pos, seed: (secretSeed >>> 0).toString(36) + '.' + Math.floor(r() * 1e9).toString(36), path: [], needClothes: false, needHorse: false, fx: [], rs: Math.floor(r() * 1e9), spent: 0, bribes: [], hide: false, pass: null, mount: true, horses: [] };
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
      else if (k === 'horse' && !horseNeed(sec)) why = 'you already have a horse nobody knows';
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
    else if (kind === 'horse') { sec.mount = true; sec.needHorse = false; (sec.horses = sec.horses || []).push({ slot: st.slot, at, how: 'buy' }); }
    else if (kind === 'hide') sec.hide = true;
    if (!B.silent) sec.rum = REGION[at];
    return st;
  }
  // a horse (Andy, Dec 18): at stables, on foot or on a horse the posse knows, he may steal one (free, but witnesses
  // report it: "a horse was stolen near <town>") or buy one with a bag (a bribe nobody reports)
  const horseNeed = sec => !sec.mount || !!sec.needHorse;
  function stealWhy(st, sec) {
    sec = sec || st.secret; if (!sec) return 'only his side knows';
    if (!STOP[sec.pos].stables) return 'only at stables';
    if (!horseNeed(sec)) return 'he already has a horse nobody knows';
    return null;
  }
  function stealHorse(st) { const sec = st.secret; sec.mount = true; sec.needHorse = false; sec.stole = REGION[sec.pos]; (sec.horses = sec.horses || []).push({ slot: st.slot, at: sec.pos, how: 'steal' }); return st; }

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
    else if (mode === 'r') { if (!nc) for (const b of ADJ.r[a]) if (!occ.has(b)) out.push({ to: b, via: 0 }); } // wanted posters at the landings too
    else if (mode === 'b') for (const b of BACK[a]) if (!occ.has(b)) out.push({ to: b, via: 0 });
    return out;
  }
  // every leg Jesse may ride now: [{to, tk, mode, via}] (tk is what the log shows: 'b' for a back trail)
  // a horse ride needs a horse (sec.mount); a train or stagecoach a ticket; a back trail one of his 2; walking and the
  // riverboat are free. first: the kind of the first leg of a double ride (the second must make it a walk plus one other)
  function jesseLegs(st, from, sec, first) {
    sec = sec || st.secret; const a = from || sec.pos, occ = occupied(st), T = st.pieces[0].tickets, out = [];
    // a ticket bought from the agent rides from his station this turn even while he is recognized (he was paid not to look)
    const ncFor = m => sec.needClothes && !(sec.pass && sec.pass.mode === m && sec.pass.at === a);
    for (const mode of ['w', 'h', 's', 't', 'r', 'b']) {
      if (mode === 'h' && !sec.mount) continue;
      if ((mode === 's' || mode === 't' || mode === 'b') && !(T[mode] > 0)) continue;
      if (first && !doubleOK(first, mode)) continue;
      for (const d of jLegsFrom(a, occ, T, ncFor(mode), mode)) out.push({ to: d.to, tk: mode, mode, via: d.via });
    }
    return out;
  }
  // what a leg does to his horse: a horse ride keeps it, a back trail too (he rides or leads it); on foot, a stagecoach,
  // a train or the riverboat, he leaves it behind
  const keepsHorse = tk => tk === 'h' || tk === 'b';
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
      if (act.steal) { const w = act.bribe === 'horse' ? 'he just bought one' : stealWhy(s); if (w) return 'No horse to steal: ' + w + '.'; stealHorse(s); }
      const T = s.pieces[0].tickets;
      if (legs.length === 2 && (T.f <= 0 || st.slot + 1 > st.opts.rounds)) return 'No double rides left (or too late in the game).';
      if (legs.length === 2 && !doubleOK(legs[0].tk, legs[1].tk)) return 'A double ride is a walk plus one other ride.';
      for (const L of legs) {
        const ok = jesseLegs(s).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk) && (x.via === (L.via || 0) || L.via == null));
        if (!ok) return 'He can\'t ride there that way.';
        if (L.rob && !(STOP[L.to].bank && !s.banks[L.to])) return 'There is no bank to rob there.';
        s = rideJesse(s, Object.assign({}, L, { mode: L.mode || L.tk, via: ok.via }), true);
        if (s.phase === 'over') break;
      }
      return null;
    }
    if (act.t === 'cop') { const w = copWhy(st, pi, act.at, x => !!STOP[x].bank && !st.banks[x]); return w ? 'No officer: ' + w + '.' : null; }
    if (act.t === 'stay') return lawLegs(st, pi).length ? 'That rider can still move.' : null;
    const ok = lawLegs(st, pi).find(x => x.to === act.to && x.tk === act.tk && (act.via == null || x.via === act.via));
    return ok ? null : 'That rider can\'t go there that way.';
  }
  function rideJesse(st, L, dry) {
    const sec = st.secret, J = st.pieces[0], T = J.tickets, from = sec.pos, slot = st.slot;
    if (L.tk === 'b' || L.tk === 's' || L.tk === 't') T[L.tk]--;
    sec.pos = L.to;
    // errands first (only ending a move counts), then a robbery or a show-yourself round makes him recognized again
    const entry = { slot, tk: L.tk };
    if (sec.rum) { entry.rum = sec.rum; delete sec.rum; } // the rumour of a bribe paid before this ride
    if (sec.stole) { entry.stole = sec.stole; delete sec.stole; } // witnesses saw a horse stolen before this ride
    sec.pass = null; // a bought ticket's pass is for the first ride from that station only
    // a hot trail (the two rides right after a robbery: the whole county is out) shows his direction for any ride but a back trail
    if (L.tk !== 'b' && (st.hot || (L.tk === 'h' && sec.needHorse))) entry.dir = dirOf(from, L.to);
    if (st.hot) { entry.hot = true; st.hot--; }
    if (sec.needClothes && STOP[L.to].store) sec.needClothes = false;
    if (!keepsHorse(L.tk)) { sec.mount = false; sec.needHorse = false; } // he left his horse behind
    let rob = 0;
    let off = false;
    if (L.rob && STOP[L.to].bank && !st.banks[L.to] && st.lsec) { // the die (Andy, Dec 19: only hidden officers catch; a trap springs once)
      const n = copsAt(st, L.to), roll = copRoll(st.lsec, slot, L.to), res = dieResult(n, roll);
      if (n > 0) { springTrap(st, L.to, n, res === 'caught' ? 1 : 0); entry.trap = { n, caught: res === 'caught' ? 1 : 0 }; }
      if (res === 'off') off = true;
      if (res === 'caught') {
        st.banks[L.to] = slot; entry.rob = L.to; entry.bags = 0; entry.amb = { n, roll }; sec.pos = L.to;
        st.log.push(entry); st.plog.push({ j: entry }); st.sightings.push({ slot, stop: L.to, why: 'rob' });
        const salt = saltOf(sec, slot); sec.path.push({ slot, pos: L.to, salt }); st.commits.push(seal(L.to, salt));
        if (!dry) { const e = pushFx(st, { kind: 'jesse', slot, tk: L.tk, rob: L.to, bags: 0, amb: entry.amb, trap: entry.trap }); sec.fx.push({ seq: e.seq, from, to: L.to, via: L.via || 0, mode: L.mode }); }
        st.slot++;
        pushFx(st, { kind: 'ambush', at: L.to, n, roll });
        return finish(st, 'posse', `Officers sprang a trap at the bank in ${STOP[L.to].name}: ${n} hidden officer${n > 1 ? 's were' : ' was'} waiting, the die came up ${roll}, and Jesse was caught in the act.`, 'ambush');
      }
      entry.roll = { n, roll }; if (off) entry.roll.off = true;
    }
    if (L.rob && STOP[L.to].bank && !st.banks[L.to]) {
      rob = off ? 0 : bankBags(L.to); st.banks[L.to] = slot; st.loot += rob; entry.rob = L.to; entry.bags = rob;
      // Andy (Nov 29): robbing is a bigger help to the posse: the bank posts a reward (REWARD: a horse ticket for each
      // lawman since Dec 19) and his trail stays hot (HOT rides)
      st.hot = HOT; if (!off) { entry.reward = true; for (let i = 1; i < st.pieces.length; i++) { const t = st.pieces[i].tickets; for (const k of ['h', 's', 't']) t[k] += REWARD[k]; } } // driven off: nothing taken, no reward
    }
    if (isReveal(st, slot)) { if (sec.hide) { sec.hide = false; entry.hid = true; } else entry.shown = L.to; } // a friend hid him: no poster
    if (entry.rob || entry.shown) { sec.needClothes = true; sec.needHorse = !!sec.mount; st.recog = slot; st.sightings.push({ slot, stop: L.to, why: entry.rob ? 'rob' : 'show' }); }
    st.log.push(entry); st.plog.push({ j: entry });
    const salt = saltOf(sec, slot); sec.path.push({ slot, pos: L.to, salt }); st.commits.push(seal(L.to, salt));
    if (!dry) {
      const e = pushFx(st, { kind: 'jesse', slot, tk: L.tk, dir: entry.dir, shown: entry.shown, rob: entry.rob, bags: rob, roll: entry.roll });
      if (entry.trap) e.trap = entry.trap;
      if (entry.rum) { e.rum = entry.rum; const bb = (sec.bribes || []).find(b => b.slot === slot && (b.kind === 'train' || b.kind === 'stage')); if (bb) e.buy = bb.kind === 'train' ? 't' : 's'; } if (entry.hid) e.hid = true; // e.buy: a bought ticket shows on his public counts anyway if (entry.stole) e.stole = entry.stole;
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
      if (act.steal) stealHorse(st);
      if (act.legs.length === 2) st.pieces[0].tickets.f--;
      for (const L of act.legs) { const ok = jesseLegs(st).find(x => x.to === L.to && x.tk === L.tk && x.mode === (L.mode || L.tk)); st = rideJesse(st, Object.assign({}, L, { mode: L.mode || L.tk, via: ok ? ok.via : (L.via || 0) })); if (st.phase === 'over') break; }
      if (act.legs.length === 2) { const ev = st.fx.ev; for (let i = ev.length - 1; i >= 0; i--) if (ev[i].kind === 'jesse') { ev[i].double = true; break; } } // on his last ride, also when it ends the game
      if (st.phase === 'over') return st;
      st.turn = 1; st.posseDone = 0;
      return advance(st);
    }
    if (act.t === 'cop') return placeCop(st, pi, act.at); // hiding an officer doesn't use his ride
    const p = st.pieces[pi], from = p.pos;
    if (act.t === 'stay') pushFx(st, { kind: 'stay', piece: pi, at: from });
    else {
      if (act.tk !== 'w') p.tickets[act.tk]--; // (Andy, Dec 18: spent tickets no longer go to Jesse)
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
    if (cat > 0) { pushFx(st, { kind: 'caught', piece: cat, at: pos }); return finish(st, 'posse', `${st.pieces[cat].name} caught Jesse James at ${STOP[pos].name}.`, 'caught'); }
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
    let mount = true; const bought = new Set((st.reveal.bribes || []).filter(b => b.kind === 'horse').map(b => b.slot));
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1].pos, b = P[i].pos, e = st.log[i - 1]; if (!e) return { ok: false, why: 'log too short' };
      if (e.stole) { if (!STOP[a].stables || REGION[a] !== e.stole) return { ok: false, why: 'leg ' + i + ': a horse stolen somewhere else' }; mount = true; }
      if (bought.has(e.slot)) mount = true;
      const can = { w: ADJ.h[a].includes(b), h: H2[a].has(b) && mount, s: ADJ.s[a].includes(b), t: ADJ.t[a].includes(b), r: ADJ.r[a].includes(b), b: BACK[a].includes(b) };
      const okLeg = can[e.tk];
      if (!okLeg) return { ok: false, why: 'leg ' + i + ' is not a legal ride' };
      if (!keepsHorse(e.tk)) mount = false;
      if (e.shown && e.shown !== b) return { ok: false, why: 'leg ' + i + ' showed the wrong stop' };
      if (e.rob && e.rob !== b) return { ok: false, why: 'leg ' + i + ' robbed somewhere else' };
      if (e.dir != null && dirOf(a, b) !== e.dir) return { ok: false, why: 'leg ' + i + ' direction' };
      if (st.opts.reveal.includes(e.slot) && !e.shown && !e.hid && !e.amb) return { ok: false, why: 'leg ' + i + ' skipped a show-yourself round' };
    }
    // the bribes: each paid where the trail says he stood, with a rumour naming the right town, and never more than he had
    const B = st.reveal.bribes || [], at = slot => { for (let i = P.length - 1; i >= 0; i--) if (P[i].slot < slot) return P[i].pos; return P[0].pos; };
    let spent = 0, hides = 0;
    for (const b of B) {
      const e = st.log.find(x => x.slot === b.slot); if (!e || (BRIBES[b.kind] && BRIBES[b.kind].silent ? e.rum : e.rum !== REGION[b.at])) return { ok: false, why: 'a bribe without its rumour' };
      if (at(b.slot) !== b.at || !BRIBES[b.kind] || !BRIBES[b.kind].ok(b.at) || b.cost !== BRIBES[b.kind].cost) return { ok: false, why: 'a bribe paid in the wrong place' };
      spent += b.cost; const robbed = st.log.filter(x => x.slot < b.slot && x.bags).reduce((t, x) => t + x.bags, 0); if (spent > robbed) return { ok: false, why: 'spent bags he did not have' };
      if (b.kind === 'hide') hides++;
    }
    if (st.log.filter(e => e.rum).length !== B.filter(b => !(BRIBES[b.kind] && BRIBES[b.kind].silent)).length) return { ok: false, why: 'a rumour without a bribe' };
    if (st.log.filter(e => e.hid).length > hides) return { ok: false, why: 'hidden without paying' };
    if (spent !== (st.reveal.spent || 0) || (st.carried != null && st.carried !== st.loot - spent)) return { ok: false, why: 'the bags do not add up' };
    if (st.how === 'escape' && st.loot - spent < st.opts.lootGoal) return { ok: false, why: 'escaped without the loot' };
    return { ok: true };
  }

  // ---- what the posse can know: the set of (stop, needs clothes, needs horse) he could be in ----
  // folded from st.plog (public): the start, every lawman move, every travel-log entry. Cached per game and length.
  const PCACHE = new Map();
  // one travel-log entry, folded into the set of states he could be in. buy: he may have had a bag to buy a horse with
  // (a bought horse is never reported, so from any stables he may be on a fresh horse nobody knows)
  function stepEntry(states, occ, e, buy) {
    const out = new Set(), noT = { h: 1, s: 1, t: 1, b: 1 };
    const pre = new Set();
    for (const x of states) {
      const a = sOf(x), nc = ncOf(x), nh = nhOf(x), m = mOf(x), need = !m || nh;
      if (e.rum && REGION[a] !== e.rum) continue; // a rumour: he paid a bribe near that town before this ride
      if (e.stole) { if (STOP[a].stables && need && REGION[a] === e.stole) pre.add(enc(a, nc, false, true)); continue; } // witnesses: a horse stolen near that town
      pre.add(x);
      if (buy && STOP[a].stables && need) pre.add(enc(a, nc, false, true));
    }
    for (const x of pre) {
      const a = sOf(x), nc = ncOf(x), nh = nhOf(x), m = mOf(x);
      if (e.tk === 'h' && !m) continue;
      if (e.tk === 'h' && !e.hot && (e.dir != null) !== nh) continue; // a known horse shows its direction; a fresh one doesn't
      // after a rumour he may have bought a ticket from the agent here: that kind rides even while recognized
      const ncm = md => nc && !(e.rum && ((md === 't' && STOP[a].rail) || (md === 's' && STOP[a].stage)));
      for (const d of jLegsFrom(a, occ, noT, ncm(e.tk), e.tk)) {
        if (e.dir != null && dirOf(a, d.to) !== e.dir) continue; // a known horse, or a hot trail after a robbery
        const b = d.to, m2 = keepsHorse(e.tk) && m; let nc2 = nc && !STOP[b].store, nh2 = m2 && nh;
        if (e.shown || e.rob) { if (b !== (e.shown || e.rob)) continue; nc2 = true; nh2 = m2; }
        out.add(enc(b, nc2, nh2, m2));
      }
    }
    return out;
  }
  function possibleStates(st) {
    const L = st.plog.length, key = st.gid + ':' + L + ':' + JSON.stringify(st.plog[L - 1]);
    if (PCACHE.has(key)) return PCACHE.get(key);
    let i = L - 1, base = null;
    for (; i > 0; i--) { const k2 = st.gid + ':' + i + ':' + JSON.stringify(st.plog[i - 1]); if (PCACHE.has(k2)) { base = PCACHE.get(k2); break; } }
    let states, occ, bags;
    if (!base) { occ = st.plog[0].init.slice(); states = new Set(MAP.starts.jesse.filter(s => !occ.includes(s)).map(s => enc(s, false, false, true))); i = 1; bags = 0; }
    else { states = base.states; occ = base.occ.slice(); bags = base.bags || 0; }
    for (; i < L; i++) {
      const ev = st.plog[i];
      if (ev.j) { if (ev.j.rum) bags--; states = stepEntry(states, new Set(occ), ev.j, bags > 0 && st.opts.bribes !== false); if (ev.j.bags) bags += ev.j.bags; }
      else if (ev.l) { occ[ev.l - 1] = ev.to; const s2 = new Set(); for (const x of states) if (sOf(x) !== ev.to) s2.add(x); states = s2; }
      const res = { states, occ: occ.slice(), bags };
      if (PCACHE.size > 20000) PCACHE.clear();
      PCACHE.set(st.gid + ':' + (i + 1) + ':' + JSON.stringify(ev), res);
    }
    return PCACHE.get(key) || { states, occ, bags };
  }
  // stops he could be on, with a weight each (sums to 1)
  function possible(st) {
    const { states } = possibleStates(st), w = new Map();
    for (const x of states) w.set(sOf(x), (w.get(sOf(x)) || 0) + 1);
    const n = states.size || 1; for (const [k, v] of w) w.set(k, v / n);
    return w;
  }
  // could he still be recognized (as far as the posse knows)? share of his possible states that still need an errand
  function recogGuess(st) { const { states } = possibleStates(st); let c = 0, h = 0, m = 0; for (const x of states) { if (ncOf(x)) c++; if (nhOf(x)) h++; if (mOf(x)) m++; } const n = states.size || 1; return { clothes: c / n, horse: h / n, mounted: m / n }; }

  // ---- bots ----
  function botAction(st, pi) {
    if (pi === 0) return jesseBot(jview(st)); // Jesse's bot never sees the posse's hidden officers
    return lawBot(fog(st), pi); // a lawman bot only ever sees the public state (and the posse's own officers)
  }
  // the posse bot's officer: in the open bank the posse's reckoning says he's most likely to come for, when he could
  // be near one (and the lawman has a stagecoach ticket to spare)
  function lawCop(st, pi, P) {
    if (copWhy(st, pi, null) || st.slot < 2) return null;
    const me = st.pieces[pi], k = st.opts.copCost || COPS.cost; if (me.tickets[k] < 3) return null;
    const cm = carryMax(st), nearGoal = cm >= st.opts.lootGoal - 1;
    let best = null, bs = 0;
    for (const b of BANKS) {
      if (st.banks[b] || copsAt(st, b) >= COPS.per) continue;
      let w = 0; for (const [x, p] of P) { const d = D[x][b]; if (d <= 2) w += p * (d === 0 ? 1 : d === 1 ? 0.8 : 0.35); }
      w *= STOP[b].bank >= 2 ? 1.3 : 1; if (nearGoal) w *= 1.3; w /= 1 + copsAt(st, b);
      if (w > bs) { bs = w; best = b; }
    }
    return best != null && bs > COP_T ? { t: 'cop', at: best } : null;
  }
  function persOf(st, pi) { const p = st.players.find(q => q.pieces.includes(pi)); return PERSONAS[p && p.persona] || PERSONAS[pi === 0 ? 'fox' : 'tracker']; }
  function lawBot(st, pi) {
    const legs = lawLegs(st, pi); if (!legs.length) return { t: 'stay' };
    const P = possible(st), pers = persOf(st, pi), me = st.pieces[pi], R = rng(((st.botSeed | 0) ^ (pi * 7919) ^ st.slot * 104729) >>> 0);
    { const c = lawCop(st, pi, P); if (c) return c; }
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
    const succ = Pl.map(([x]) => { const o = new Set(ADJ.h[x]); if (guess.mounted > 0.05 || STOP[x].stables) for (const y of H2[x].keys()) o.add(y); if (guess.clothes < 0.95) { if (J.s > 0) for (const y of ADJ.s[x]) o.add(y); if (J.t > 0) for (const y of ADJ.t[x]) o.add(y); for (const y of ADJ.r[x]) o.add(y); } if (J.b > 0) for (const y of BACK[x]) o.add(y); return [...o]; });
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
    const s2 = stepEntry(statesNow, occ, entry, (possibleStates(st).bags || 0) > 0), stops = new Set(); for (const x of s2) stops.add(sOf(x)); return stops.size;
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
    // where the posse's officers likely wait (he knows how many are still waiting, never where): the open banks the
    // posse's own reckoning (public) puts him near, as a posse would pick them
    const trapRisk = new Map(); { const W = copsWaiting(st0); if (W > 0) {
      // each officer still waiting went out in a known round: weigh the open banks by the posse's reckoning then
      const open = BANKS.filter(b => !st0.banks[b]), log = (st0.cops.log || []).slice(-W), per = new Map();
      for (const c of log) {
        let idx = -1; for (let i = 0; i < st0.plog.length; i++) if (st0.plog[i].j && st0.plog[i].j.slot === c.slot) idx = i;
        const sts = idx > 0 ? possibleStates(Object.assign({}, st0, { plog: st0.plog.slice(0, idx + 1) })).states : statesNow;
        const P0 = new Map(); for (const x of sts) P0.set(sOf(x), (P0.get(sOf(x)) || 0) + 1 / (sts.size || 1));
        let tot = 0; const wb = [];
        for (const b of open) { let w = 0.01; for (const [x, p] of P0) { const d = D[x][b]; if (d <= 2) w += p * (d === 0 ? 1 : d === 1 ? 0.8 : 0.35); } w *= STOP[b].bank >= 2 ? 1.3 : 1; w = w * w * w; wb.push([b, w]); tot += w; }
        for (const [b, w] of wb) per.set(b, (per.get(b) || 0) + w / (tot || 1));
      }
      for (const [b, r] of per) trapRisk.set(b, Math.min(1, r)); } }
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
        if (s0.secret.rum) e.rum = s0.secret.rum; if (s0.secret.stole) e.stole = s0.secret.stole;
        if (L.rob) e.rob = b;
        if (!L.rob) { const k = JSON.stringify(e); let n = spreadMemo.get(k); if (n == null) { n = spreadAfter(s0, e, statesNow); spreadMemo.set(k, n); } sc += Math.log2(1 + n) * 5 * pers.hide; }
      }
      // tickets
      if (L.tk === 'b') sc -= (isReveal(s0, slot) && !s0.secret.hide ? 30 : 6) * (T.b <= 1 ? 2 : 1);
      else if (L.tk === 's' || L.tk === 't') sc -= T[L.tk] <= 1 ? 3 : 0.5;
      // his horse: leaving it costs him the two-trail rides until he finds stables (more when none is near)
      if (s0.secret.mount && !keepsHorse(L.tk)) { let sd = 9; for (const x of STABLES) sd = Math.min(sd, DW[b][x]); sc -= HORSE_W * (1 + Math.min(sd, 4) * 0.5); }
      if (!s0.secret.mount && !keepsHorse(L.tk) && STOP[b].stables) sc += 2;
      // errands
      if (s0.secret.needClothes && STOP[b].store) sc += 9;
      if (s0.secret.needHorse && STOP[b].stables) sc += 7;
      // loot and the getaway
      const bank = L.rob ? bankBags(b) : 0;
      if (L.rob) { const safe = Math.min(md, 4); sc += bank * 14 * ROB_W * pers.greed * (safe >= 3 ? 1 : safe === 2 ? 0.45 : 0.05) * (danger ? 0.1 : 1) + (have < goal && have + bank >= goal ? 10 * pers.greed : 0) + 0 - ROB_C;
        // the die (Dec 19): only hidden officers catch him (he knows how many are still waiting, not where); a plain 6
        // drives him off empty-handed
        sc -= (trapRisk.get(b) || 0) * 2 / 6 * AMBUSH_W * (2 - Math.min(pers.greed, 1.5)); }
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
        const firsts = opts1.slice().sort(() => R() - 0.5).slice(0, 40);
        for (const L1 of firsts) {
          const s1 = rideJesse(clone(st), Object.assign({}, L1), true); if (s1.phase === 'over') continue;
          for (const L2 of jesseLegs(s1, null, null, L1.tk)) { const sc = legScore(s1, L2, true); if (sc > s2b) { s2b = sc; b2 = [L1, L2]; } }
        }
        if (b2 && s2b - 25 > bs) { best = { legs: b2 }; bs = s2b - 25; }
      }
      return { best, bs };
    }
    let { best, bs } = decide(st0);
    // a horse: steal one at stables (free, but witnesses name the town nearest) when he's on foot or his horse is known
    if (!stealWhy(st0)) { const s2 = stealHorse(clone(st0)), r = decide(s2); if (r.best && r.bs - STEAL_W > bs) { bs = r.bs - STEAL_W; best = Object.assign({ steal: true }, r.best); } }
    // bribes: worth a bag only when the ride it buys is clearly better than the best ride without it. A bag he keeps
    // counts toward his rank and the hideout, so the price grows when it would drop him under the 3 bags or his aim.
    if (st0.opts.bribes !== false) {
      const have = carried(st0);
      for (const c of bribeChoices(st0)) {
        if (!c.ok) continue;
        if (c.kind === 'hide' && !isReveal(st0, st0.slot)) continue; // a hiding place pays off at a show-yourself round
        if ((c.kind === 'train' || c.kind === 'stage') && !st0.secret.needClothes && st0.pieces[0].tickets[c.kind === 'train' ? 't' : 's'] > 0) continue;
        if (c.kind === 'horse' && st0.secret.mount && !st0.secret.needHorse) continue;
        const after = have - c.cost, price = c.cost * (6 + 5 * pers.greed) + (have >= goal && after < goal ? 30 : 0) + (have >= aim && after < aim ? 12 * pers.greed : 0);
        const sb = payBribe(clone(st0), c.kind), r = decide(sb);
        if (r.best && r.bs - price > bs) { bs = r.bs - price; best = Object.assign({ bribe: c.kind }, r.best); delete best.steal; }
      }
    }
    const act = { t: 'ride', legs: best.legs.map(L => ({ to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!L.rob })) };
    if (best.bribe) act.bribe = best.bribe;
    if (best.steal) act.steal = true;
    return act;
  }

  // ---- small helpers for the UI ----
  function roundsLeft(st) { return Math.max(0, st.opts.rounds - st.slot + 1); }
  function describeEntry(e) {
    const t = e.tk === 'b' ? 'Back trail' : TICKETS[e.tk];
    return t + (e.dir != null ? ', rode ' + DIRS[e.dir] + (e.hot ? ' (hot trail)' : '') : '') + (e.rob ? `, ${e.roll && e.roll.off ? 'was driven off from' : 'robbed'} the bank at ${STOP[e.rob].name}${e.trap ? ' (officers sprang a trap there)' : ''}${e.reward ? ' (reward posted: every lawman gets a horse ticket)' : ''}` : '') + (e.shown ? `, seen at ${STOP[e.shown].name}` : '') + (e.hid ? ', no poster: somebody hid him' : '') + (e.rum ? `; money changed hands near ${STOP[e.rum].name}` : '');
  }
  const dryLeg = (st, L) => rideJesse(clone(st), Object.assign({ mode: L.tk }, L), true);
  const dryBribe = (st, kind) => payBribe(clone(st), kind);
  const regionStops = t => { const o = []; for (let a = 1; a <= NS; a++) if (REGION[a] === t) o.push(a); return o; };
  const tuneBots = o => { if (o.horse != null) HORSE_W = o.horse; if (o.steal != null) STEAL_W = o.steal; if (o.ambush != null) AMBUSH_W = o.ambush; if (o.copT != null) COP_T = o.copT; if (o.rob != null) ROB_W = o.rob; if (o.robC != null) ROB_C = o.robC; if (o.reward) Object.assign(REWARD, o.reward); if (o.hot != null) HOT = o.hot; if (o.bankPlus != null) BANK_PLUS = o.bankPlus; };
  const JJ = { tuneBots, dieResult, trapCatch, copsWaiting, springTrap, DIE_RULE, DIE_RULE_CLASSIC, dieRule, bankBags, REWARD, BACK, TOWNS, STABLES, doubleOK, keepsHorse, sOf, ncOf, nhOf, mOf, COPS, caughtFrom, copRoll, copsAt, copWhy, placeCop, newLaw, jview, stealWhy, stealHorse, horseNeed, stepEntry, RANKS, rankOf, nextRank, BRIBES, BRIBE_KINDS, REGION, regionStops, carried, carryMax, rumours, bribeChoices, dryBribe, jLegsFrom, draw, fmix, enc, occupied, dryLeg, MAP, STOP, ADJ, H2, D, DW, NS, BANKS, HIDEOUTS, TICKETS, DIRS, LAWMEN, PERSONAS, defaults, rng, sha256, seal, newGame, hide, strip, fog, lawLegs, jesseLegs, check, apply, referee, verify, possible, possibleStates, recogGuess, botAction, lawBot, jesseBot, whoseTurn, isReveal, dirOf, roundsLeft, describeEntry, clone };
  if (typeof module !== 'undefined' && module.exports) module.exports = JJ; else root.JJ = JJ;
})(typeof window !== 'undefined' ? window : globalThis);
