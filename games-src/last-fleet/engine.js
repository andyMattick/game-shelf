/* Last Fleet: every rule (pure JS, deterministic, runs in node and the browser).
 * The Reach is a Solar Quest-style track of star systems with the Core (Meridian Yards) in the middle. Each player runs
 * a relay of 4 carrier groups (stations): on his turn the next station in line jumps, then drops ships on planets,
 * picks them up, lifts the ore the miners dug, builds bases and defences, buys, refuels and fights. Troopers clear
 * the Swarm in automated surface battles; stations fight in automated space battles; an infestation card is drawn at
 * the start of every turn and the bugs grow stronger as the game goes on. The richest player wins when the deck runs
 * out; a player whose ships are all gone is out; an optional hidden traitor works for the Swarm.
 * The state is plain JSON with a seeded mulberry32 generator in it (st.rng), so a game replays from its seed and
 * actions. API: LF.newGame(opts), legal(st, pid), check(st, pid, act), apply(st, pid, act), actor(st), view(st, pid),
 * wealth(st, pid), swarmIndex(st), plus the tables (SHIPS, DEFS, CARDS, PERSONAS, PRESETS, ...).
 * Every visible event goes into st.fxq (with a rising seq) so every screen plays the same beats. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  // ---------------- tables ----------------
  const PRESETS = {
    short: { name: 'Short', ring: 5, coreLanes: 2, cross: 0, pMin: 2, pMax: 3, rounds: 16, minutes: 'about 30 minutes' },
    standard: { name: 'Standard', ring: 8, coreLanes: 3, cross: 0, pMin: 2, pMax: 4, rounds: 24, minutes: 'about 60 minutes' },
    long: { name: 'Long', ring: 13, coreLanes: 4, cross: 1, pMin: 2, pMax: 4, rounds: 34, minutes: '90 minutes or more' }
  };
  const SHIPS = {
    gun: { name: 'Gunship', plural: 'gunships', cost: 4, atk: 2, hull: 2, air: 2, armed: true, ico: '🔺', blurb: 'Fights, and flies down to give your troopers air support.' },
    des: { name: 'Destroyer', plural: 'destroyers', cost: 7, atk: 4, hull: 4, air: 1, armed: true, ico: '🔷', blurb: 'The line warship: heavy guns, thick hull.' },
    car: { name: 'Carrier', plural: 'carriers', cost: 9, atk: 4, hull: 5, air: 3, armed: true, ico: '🛩️', blurb: 'Its own gun plus 3 fighters, which also fly down as air support.' },
    trp: { name: 'Troop carrier', plural: 'troop carriers', cost: 5, atk: 0, hull: 2, ico: '🪖', blurb: 'Lands a trooper company (ground power 3) to clear the bugs and hold the world.' },
    min: { name: 'Miner', plural: 'miners', cost: 4, atk: 0, hull: 1, ico: '⛏️', blurb: 'Lands and digs ore every round on a world with no bugs.' },
    frt: { name: 'Freighter', plural: 'freighters', cost: 3, atk: 0, hull: 2, ico: '📦', blurb: 'Lets the station lift 8 more ore a visit.' },
    sct: { name: 'Scout', plural: 'scouts', cost: 2, atk: 0, hull: 1, ico: '🛰️', blurb: 'Scouts every planet where the station arrives, or probes the next system.' },
    pik: { name: 'Picket', plural: 'pickets', cost: 3, atk: 2, hull: 3, armed: true, ico: '🛡️', blurb: 'Left in orbit to guard a world; fights anyone who attacks it.' }
  };
  const SHIP_KEYS = ['gun', 'des', 'car', 'trp', 'min', 'frt', 'sct', 'pik'];
  const SOFT = ['trp', 'min', 'frt', 'sct'];
  const STATION = { hull: 16, atk: 3, fuel: 6, lift: 6, liftFrt: 8, cap: 24, value: 12 };
  const DEFS = {
    gun: { name: 'Gun battery', cost: 5, atk: 2, hull: 3, ground: 2, ico: '🔫', blurb: 'Attack 2 in orbit (hull 3); +2 on the ground.' },
    shd: { name: 'Shield', cost: 6, block: 2, ground: 0, ico: '🛡', blurb: 'Blocks 2 hits a round in orbit; your troopers lose 1 company less a battle.' },
    sil: { name: 'Missile silo', cost: 6, volley: 4, ground: 2, ico: '🚀', blurb: '4 sure hits when a battle starts; +2 on the ground.' },
    mine: { name: 'Minefield', cost: 4, mine: 3, ground: 0, ico: '💥', blurb: '3 damage to a hostile station before the battle.' },
    plat: { name: 'Orbital platform', cost: 10, atk: 3, hull: 6, ground: 3, ico: '🛰', blurb: 'Attack 3 in orbit (hull 6); +3 on the ground.' }
  };
  const DEF_KEYS = ['gun', 'shd', 'sil', 'mine', 'plat'];
  const MAX_DEFS = 6, STOCK_CAP = 15, BASE = { miners: 2, ore: 8, cost: 6, tax: 2, garrison: 4, value: 20, fortHp: 6 };
  const CAPS = { trp: 10, min: 10 };
  // starting credits: 25 (was 15 until Dec 1, 2026) so the first base and a few purchases come in the first rounds
  const START_CREDITS = 25;
  const UPG = { weapons: [12, 20], armour: [10, 18] };
  const FUEL = { one: 1, two: 3, coastDmg: 3, fee: 2 };
  const HIT = { aggressive: 0.55, balanced: 0.45, guarded: 0.35 };
  const STANCES = { aggressive: 'Aggressive', balanced: 'Balanced', guarded: 'Guarded' };
  const AIMS = { war: 'Warships first', soft: 'Soft targets first', hull: 'The station' };
  const ORDERS = { clear: 'Clear', hold: 'Hold', raid: 'Raid the hive' };
  const BOUNTY = 15, HIVE_HP = 10, HIVE_ATK = 3, REBUILD = 30;
  // the infestation deck works like Pandemic's: a card for every world, a public discard pile, Surge cards that
  // intensify (the discard goes back on top), outbreaks that chain through hive mothers
  const CARDS = {
    infest: { name: 'Infestation', ico: '🪲', text: 'The world gets 3 + E more bugs: its infestation level rises (level 1: 1-4 bugs, 2: 5-8, 3: 9+).' },
    hive: { name: 'A hive mother rises', ico: '👑', text: 'The world was at level 3: a hive mother rises there (and 1 + E more bugs).' },
    outbreak: { name: 'Outbreak!', ico: '☣️', text: 'The world already has a hive mother: the bugs jump to every other world in the system and the worst-off world next door; other hive mothers they reach break out too.' },
    surge: { name: 'Surge', ico: '🌋', text: 'The Swarm surges: escalation +1, a hive mother rises on the bottom card\'s world, and the discard pile is shuffled back on top.' }
  };
  const RATE_PER = 0.30, RATE_SURGE = 0.35;
  const SURGES = { short: 3, standard: 4, long: 4 }, OUTBREAK_MAX = { short: 7, standard: 10, long: 15 }, HIT_BUGS = 3;
  const rate = st => st.players.length * RATE_PER + st.surges * RATE_SURGE;
  const PERSONAS = {
    prospector: { name: 'the Prospector', blurb: 'miners and bases first: dug every rich world it could hold.' },
    warlord: { name: 'the Warlord', blurb: 'bought destroyers and jumped any station weaker than its own.' },
    exterminator: { name: 'the Exterminator', blurb: 'hunted hive mothers for the bounty and cleared the worst worlds.' },
    tollkeeper: { name: 'the Tollkeeper', blurb: 'planted fuel bases on the busy lanes and fortified them.' },
    raider: { name: 'the Raider', blurb: 'went after soft targets, laden stations and rival bases.' },
    warden: { name: 'the Warden', blurb: 'pickets, shields and upgrades: hard to crack, slow to strike.' }
  };
  const PERSONA_KEYS = Object.keys(PERSONAS);
  const HOUSES = [
    { key: 'azure', name: 'Azure Line', short: 'Azure', color: '#4fc8ff', st: ['Tern', 'Kestrel', 'Osprey', 'Heron'] },
    { key: 'amber', name: 'Amber Combine', short: 'Amber', color: '#ffb23e', st: ['Forge', 'Anvil', 'Bellows', 'Crucible'] },
    { key: 'crimson', name: 'Crimson Pact', short: 'Crimson', color: '#ff5d5d', st: ['Lance', 'Halberd', 'Pike', 'Sabre'] },
    { key: 'verdant', name: 'Verdant Union', short: 'Verdant', color: '#6fe07b', st: ['Cedar', 'Rowan', 'Alder', 'Larch'] },
    { key: 'violet', name: 'Violet Concord', short: 'Violet', color: '#c08cff', st: ['Vigil', 'Orison', 'Psalm', 'Litany'] }
  ];
  const SYS_NAMES = ['Kessa', 'Varn', 'Okono', 'Thule', 'Ashfall', 'Corvane', 'Midra', 'Halcyon', 'Sable', 'Tarn', 'Ilios', 'Vesper', 'Orrin', 'Duskmere', 'Pyrrh', 'Calder', 'Nyx Cradle', 'Brannoch', 'Selket', 'Isolde', 'Quill', 'Zenna'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const KINDS = ['rock', 'ice', 'jungle', 'desert', 'ocean', 'lava', 'gas'];
  const KIND_NAME = { rock: 'rock world', ice: 'ice world', jungle: 'jungle world', desert: 'desert world', ocean: 'ocean world', lava: 'lava world', gas: 'gas moon', port: 'trade port', core: 'shipyard' };

  // ---------------- random ----------------
  function mulberry(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function rnd(st) { st.rng = (st.rng + 0x6D2B79F5) | 0; let t = st.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const ri = (st, a, b) => a + Math.floor(rnd(st) * (b - a + 1));
  const uf = (st, a, b) => a + rnd(st) * (b - a);
  const clone = o => JSON.parse(JSON.stringify(o));
  const sumShips = sh => SHIP_KEYS.reduce((s, k) => s + (sh[k] || 0), 0);
  const emptyShips = () => ({ gun: 0, des: 0, car: 0, trp: 0, min: 0, frt: 0, sct: 0, pik: 0 });

  // ---------------- the map ----------------
  function genMap(len, seed) {
    const P = PRESETS[len], R = mulberry(seed ^ 0x51f15e), pick = a => a[Math.floor(R() * a.length)];
    const ringN = P.ring, systems = [], planets = [], lanes = [];
    const names = SYS_NAMES.slice(); for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    const rad = Math.max(10, ringN * 8.4 / TAU), ex = 1.22, ez = 0.86;
    systems.push({ id: 0, name: 'Meridian', core: true, x: 0, z: 0, planets: [], lanes: [], port: true });
    for (let i = 0; i < ringN; i++) {
      const a = -Math.PI / 2 + i / ringN * TAU + (R() - 0.5) * 0.16, r = rad * (0.94 + R() * 0.12);
      systems.push({ id: i + 1, name: names[i], core: false, ring: i, x: Math.cos(a) * r * ex, z: Math.sin(a) * r * ez, planets: [], lanes: [], port: false });
    }
    const link = (a, b) => { if (a === b || systems[a].lanes.includes(b)) return; systems[a].lanes.push(b); systems[b].lanes.push(a); lanes.push([a, b]); };
    for (let i = 0; i < ringN; i++) link(i + 1, ((i + 1) % ringN) + 1);
    const coreTo = []; for (let k = 0; k < P.coreLanes; k++) coreTo.push(1 + Math.floor((k * ringN) / P.coreLanes + ringN / (2 * P.coreLanes)) % ringN);
    for (const s of coreTo) link(0, s);
    for (let c = 0; c < P.cross; c++) { let a = 1 + ((coreTo[0] + 1) % ringN), b = 1 + ((a - 1 + Math.floor(ringN / 3)) % ringN); if (coreTo.includes(a)) a = 1 + (a % ringN); if (coreTo.includes(b)) b = 1 + (b % ringN); link(a, b); }
    // trade ports: one ring system in four (at least one), away from the Core's lanes
    const nPorts = Math.max(1, Math.round(ringN / 4)), portSys = [];
    for (let k = 0; k < nPorts; k++) { let s = 1 + Math.floor(((k + 0.5) * ringN) / nPorts) % ringN; for (let g = 0; g < ringN && (coreTo.includes(s) || portSys.includes(s)); g++) s = 1 + (s % ringN); portSys.push(s); }
    const addPlanet = (sys, kind, extra) => { const S = systems[sys], k = S.planets.length; const p = Object.assign({ id: planets.length, sys, name: `${S.name} ${ROMAN[k]}`, kind, rich: 0, site: false, orbit: 1.35 + k * 0.62, phase: R() * TAU, size: 0.26 + R() * 0.12, tilt: (R() - 0.5) * 0.5, b0: 0, h0: 0 }, extra || {}); planets.push(p); S.planets.push(p.id); return p; };
    // the Core: the Meridian Yards (a station world)
    addPlanet(0, 'core', { name: 'Meridian Yards', size: 0.5, orbit: 1.6 });
    for (let i = 1; i <= ringN; i++) {
      const n = P.pMin + Math.floor(R() * (P.pMax - P.pMin + 1));
      for (let k = 0; k < n; k++) {
        const kind = pick(KINDS), rich = kind === 'gas' ? 1 + Math.floor(R() * 2) : 1 + Math.floor(R() * 3);
        const site = kind !== 'gas' && R() > 1 / 6;
        const u = R(); const b0 = u < 0.45 ? 0 : u < 0.8 ? 2 + Math.floor(R() * 3) : u < 0.95 ? 5 + Math.floor(R() * 4) : 9 + Math.floor(R() * 2);
        const h0 = b0 >= 9 && R() < 0.5 ? HIVE_HP : 0;
        addPlanet(i, kind, { rich, site, b0, h0, size: kind === 'gas' ? 0.34 + R() * 0.1 : 0.22 + R() * 0.12 });
      }
      if (portSys.includes(i)) { const p = addPlanet(i, 'port', { size: 0.2 }); p.name = systems[i].name + ' Port'; systems[i].port = true; }
    }
    // every map has at least one rich, clear-ish start: make sure each ring system has a world with a site
    for (let i = 1; i <= ringN; i++) { const ps = systems[i].planets.map(id => planets[id]).filter(p => p.kind !== 'port'); if (!ps.some(p => p.site)) { const p = ps.find(q => q.kind !== 'gas') || ps[0]; if (p.kind === 'gas') p.kind = 'rock'; p.site = true; } }
    return { len, ringN, systems, planets, lanes, coreTo, rad };
  }
  const isGround = p => p.kind !== 'port' && p.kind !== 'core';

  // ---------------- a new game ----------------
  function newGame(opts) {
    const len = PRESETS[opts.len] ? opts.len : 'standard', P = PRESETS[len];
    const seed = opts.seed != null ? opts.seed | 0 : (Math.floor(Math.random() * 2147483647) | 0);
    const map = genMap(len, seed);
    const n = Math.max(2, Math.min(5, opts.players.length));
    const st = { v: 0, gid: (seed >>> 0).toString(36) + '-' + n, seed, rng: seed ^ 0x2545f491, phase: 'play', round: 1, rounds: P.rounds, opts: { len, traitor: !!opts.traitor }, map, E: 0,
      pl: map.planets.map(p => ({ id: p.id, bugs: p.b0, hive: p.h0, holder: null, trp: 0, min: 0, pik: 0, sct: 0, ore: 0, base: null })),
      players: [], stations: [], plans: {}, pv: 0, deck: [], discard: [], surgeAt: [], draws: 0, surges: 0, outbreaks: 0, acc: 0.5, card: null, turn: null, log: [], fx: { seq: 0 }, fxq: [], final: null, winner: null, why: null, traitorWon: false,
      stats: { jumps: 0, ambush: 0, swarms: 0, stationsLost: 0, bases: 0, cleared: 0, hives: 0, invasions: 0, leadChanges: 0, leader: -1, outs: [], wiped: 0, tolls: 0, outbreaks: 0, hivesBorn: 0, spreads: 0, basesLost: 0, suppressed: 0 } };
    const houses = opts.houses || HOUSES.slice(0, n).map(h => h.key);
    for (let i = 0; i < n; i++) {
      const q = opts.players[i], H = HOUSES.find(h => h.key === houses[i]) || HOUSES[i];
      st.players.push({ id: i, name: String(q.name || H.short).slice(0, 16), bot: !!q.bot, cid: q.cid || null, persona: q.bot ? (q.persona || PERSONA_KEYS[Math.floor(rnd(st) * PERSONA_KEYS.length)]) : null,
        house: H.key, hname: H.name, short: H.short, color: H.color, credits: START_CREDITS, relay: [], next: 0, out: false, known: [], kills: 0, vet: 0, weapons: 0, armour: 0, traitor: false,
        st: { bases: 0, cleared: 0, hives: 0, kills: 0, lost: 0, sunk: 0, tolls: 0, mined: 0, basesLost: 0 } });
    }
    if (st.opts.traitor) st.players[Math.floor(rnd(st) * n)].traitor = true;
    // stations spread round the ring: each player's four a quarter of the ring apart, players offset from each other
    const R = map.ringN, slot = st.players.map(p => p.id); for (let i = slot.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [slot[i], slot[j]] = [slot[j], slot[i]]; }
    for (const p of st.players) for (let k = 0; k < 4; k++) {
      const ring = (Math.round((k * R) / 4) + Math.round((slot[p.id] * R) / (4 * n)) + (slot[p.id] >= 4 ? 1 : 0)) % R, sys = ring + 1, H = HOUSES.find(h => h.key === p.house);
      const ships = { gun: 2, des: 1, car: 0, trp: 2, min: 2, frt: 1, sct: 1, pik: 1 };
      if (k === 0 || k === 2) ships.car = 1; else if (k === 1) ships.des += 1; else ships.gun += 2;
      const s = { id: st.stations.length, pid: p.id, n: k, name: H.st[k], sys, prev: null, hull: STATION.hull, fuel: STATION.fuel, ships, cargo: 0, stars: 0, stance: 'balanced', alive: true };
      st.stations.push(s); p.relay.push(s.id);
    }
    // the infestation deck: one card per world, shuffled; Surges are seeded into the draws like Pandemic's piles
    const worlds = map.planets.filter(isGround).map(p => p.id);
    st.deck = worlds.slice(); for (let i = st.deck.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [st.deck[i], st.deck[j]] = [st.deck[j], st.deck[i]]; }
    st.discard = []; st.draws = 0; st.surges = 0; st.outbreaks = 0;
    const total = P.rounds * (n * RATE_PER + 1), ns = SURGES[len]; st.surgeAt = [];
    for (let k = 0; k < ns; k++) { const a = Math.floor(((k + 0.35) * total) / (ns + 0.4)), b = Math.floor(((k + 0.95) * total) / (ns + 0.4)); st.surgeAt.push(a + Math.floor(rnd(st) * Math.max(1, b - a))); }
    log(st, `The Reach: ${map.systems.length} systems, ${map.planets.filter(isGround).length} worlds. ${P.rounds} rounds.`, null, true);
    st.turn = { pid: 0, sid: null, step: 'jump' };
    startTurn(st, 0);
    return st;
  }

  // ---------------- helpers ----------------
  function log(st, text, pid, big, priv) { st.log.push({ r: st.round, text, pid: pid == null ? null : pid, big: !!big, priv: priv == null ? null : priv }); if (st.log.length > 400) st.log.splice(0, st.log.length - 400); }
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }; // plain JSON: no undefined fields in effect records
  function fx(st, kind, data) { st.fx = defined(Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {})); st.fxq.push(st.fx); if (st.fxq.length > 90) st.fxq.splice(0, st.fxq.length - 90); return st.fx; }
  const station = (st, id) => (id == null ? null : st.stations[id]);
  const cur = st => (st.turn && st.turn.sid != null ? st.stations[st.turn.sid] : null);
  const planetsIn = (st, sys) => st.map.systems[sys].planets.map(id => st.map.planets[id]);
  const knows = (st, pid, plid) => st.players[pid].known.includes(plid);
  function learn(st, pid, plids) { const k = st.players[pid].known; const fresh = []; for (const id of plids) if (!k.includes(id)) { k.push(id); fresh.push(id); } return fresh; }
  function dist(st, a, b) { if (a === b) return 0; const S = st.map.systems; if (S[a].lanes.includes(b)) return 1; for (const m of S[a].lanes) if (S[m].lanes.includes(b)) return 2; return 9; }
  function reach(st, from) { const S = st.map.systems, out = []; for (const a of S[from].lanes) { out.push({ to: a, d: 1, via: null }); } for (const a of S[from].lanes) for (const b of S[a].lanes) if (b !== from && !S[from].lanes.includes(b) && !out.some(o => o.to === b)) out.push({ to: b, d: 2, via: a }); return out; }
  const escalation = st => Math.min(4, st.surges + Math.floor(st.outbreaks / 4));
  const obMax = st => OUTBREAK_MAX[st.opts.len];
  function crew(st, pid, k) { let n = 0; for (const s of st.stations) if (s.alive && s.pid === pid) n += s.ships[k]; for (const q of st.pl) if (q.holder === pid) n += q[k] || 0; return n; }
  function shipCount(st, pid) { let n = 0; for (const s of st.stations) if (s.alive && s.pid === pid) n += 1 + sumShips(s.ships); for (const q of st.pl) if (q.holder === pid) n += q.trp + q.min + q.pik + q.sct; return n; }
  const liftCap = s => STATION.lift + STATION.liftFrt * s.ships.frt;
  const trooperPower = (st, pid) => 3 + st.players[pid].armour + st.players[pid].vet;
  const defCount = b => DEF_KEYS.reduce((n, k) => n + (b.def[k] || 0), 0);
  function airSupport(st, pid, sys) { let a = 0; for (const s of st.stations) if (s.alive && s.pid === pid && s.sys === sys) a += s.ships.gun * SHIPS.gun.air + s.ships.car * SHIPS.car.air + s.ships.des * SHIPS.des.air; return Math.min(14, a); }
  const baseAt = (st, plid) => st.pl[plid].base;
  const baseLive = q => !!(q.base && q.bugs <= 0 && q.hive <= 0);
  const myBaseIn = (st, pid, sys) => planetsIn(st, sys).some(p => baseLive(st.pl[p.id]) && st.pl[p.id].base.owner === pid);
  const hasYard = (st, pid, sys) => sys === 0 || myBaseIn(st, pid, sys);
  const isPort = (st, sys) => st.map.systems[sys].port;
  function refuelQuote(st, s) {
    const need = STATION.fuel - s.fuel; if (need <= 0) return null; const pid = s.pid, sys = s.sys;
    if (myBaseIn(st, pid, sys)) return { need, cost: 0, to: null, where: 'your base' };
    if (sys === 0 || isPort(st, sys)) return { need, cost: need, to: null, where: sys === 0 ? 'Meridian Yards' : 'the trade port' };
    const rb = planetsIn(st, sys).find(p => baseLive(st.pl[p.id]) && st.pl[p.id].base.owner != null && st.pl[p.id].base.owner !== pid);
    if (rb) return { need, cost: FUEL.fee + need, to: st.pl[rb.id].base.owner, where: rb.name, pl: rb.id };
    return null;
  }
  function repairQuote(st, s) { const need = STATION.hull - s.hull; if (need <= 0) return null; if (myBaseIn(st, s.pid, s.sys)) return { need, cost: 0 }; if (s.sys === 0) return { need, cost: need }; return null; }
  function wealth(st, pid) {
    const p = st.players[pid]; const w = { credits: p.credits, ore: 0, ships: 0, bases: 0, defs: 0, total: 0 };
    for (const s of st.stations) if (s.alive && s.pid === pid) { w.ore += s.cargo; w.ships += STATION.value; for (const k of SHIP_KEYS) w.ships += s.ships[k] * SHIPS[k].cost / 2; }
    for (const q of st.pl) { if (q.holder === pid) { w.ore += q.ore; for (const k of ['trp', 'min', 'pik', 'sct']) w.ships += (q[k] || 0) * SHIPS[k].cost / 2; } if (q.base && q.base.owner === pid) { w.bases += BASE.value; for (const k of DEF_KEYS) w.defs += (q.base.def[k] || 0) * DEFS[k].cost; } }
    w.ships = Math.round(w.ships); w.defs = Math.round(w.defs); w.total = w.credits + w.ore + w.ships + w.bases + w.defs; return w;
  }
  function swarmIndex(st) { let n = 0; for (const p of st.map.planets) if (isGround(p)) { n += st.pl[p.id].bugs; if (st.pl[p.id].hive > 0) n += 6; } return n; }
  const TRAITOR_BAR = { short: 4, standard: 7.5, long: 9 };
  const traitorBar = st => Math.round(TRAITOR_BAR[st.opts.len] * st.map.planets.filter(p => isGround(p)).length);
  const alivePlayers = st => st.players.filter(p => !p.out);

  // ---------------- turn order ----------------
  function startTurn(st, pid) {
    st.turn = { pid, sid: null, step: 'jump', probed: false, attacked: false, stirred: false, n: (st.turn && st.turn.n || 0) + 1 };
    const seq0 = st.fx.seq || 0;
    // 1. the infestation cards: the round draws RATE[surges] of them, spread evenly over its turns (Pandemic's rate)
    st.acc = (st.acc || 0) + rate(st) / st.players.length; const due = Math.floor(st.acc + 1e-9); st.acc -= due;
    st.turn.cards = due;
    for (let i = 0; i < due && st.phase === 'play'; i++) drawCard(st);
    if (!due && st.phase === 'play') fx(st, 'quiet', { pid });
    if (st.phase !== 'play') return;
    if (st.players[pid].out) return nextTurn(st);
    // 2. the next station in the relay
    const p = st.players[pid];
    let sid = null;
    for (let i = 0; i < p.relay.length; i++) { const id = p.relay[(p.next + i) % p.relay.length]; if (st.stations[id].alive) { sid = id; p.next = (p.next + i + 1) % p.relay.length; break; } }
    st.turn.sid = sid; st.turn.step = sid == null ? 'act' : 'jump';
    fx(st, 'turn', { pid, sid, round: st.round });
    runPlan(st, pid, seq0);
  }
  function nextTurn(st) {
    if (st.phase !== 'play') return;
    const n = st.players.length; let pid = st.turn.pid;
    for (let i = 0; i < n; i++) {
      pid = (pid + 1) % n;
      if (pid === 0) { roundEnd(st); if (st.phase !== 'play') return; }
      if (!st.players[pid].out) return startTurn(st, pid);
    }
    finish(st, 'last');
  }
  function roundEnd(st) {
    const mined = [];
    for (const p of st.map.planets) {
      const q = st.pl[p.id]; if (!isGround(p) || q.holder == null) continue;
      if (q.min > 0 && q.bugs === 0 && q.hive <= 0 && q.ore < STOCK_CAP) { const o = Math.min(STOCK_CAP - q.ore, q.min * p.rich); q.ore += o; st.players[q.holder].st.mined += o; mined.push({ pl: p.id, ore: o, pid: q.holder }); }
    }
    // hive mothers spread on their own: +1 on their world and +1 on the cleanest world near them
    const spread = [];
    for (const p of st.map.planets) { const q = st.pl[p.id]; if (!isGround(p) || q.hive <= 0) continue; const t = neighbours(st, p.id)[0]; if (t != null) { st.pl[t].bugs += 1; spread.push([p.id, t]); } }
    if (spread.length) { st.stats.spreads += spread.length; fx(st, 'spread', { jumps: spread }); log(st, `👑 The hive mothers spread: ${spread.map(([a, b]) => `${st.map.planets[a].name} → ${st.map.planets[b].name}`).join(', ')}.`, null, true); }
    for (const p of st.map.planets) { const q = st.pl[p.id]; if (isGround(p) && (q.bugs > 0 || q.hive > 0) && (q.holder != null || q.base)) afterBugs(st, p.id, 'round'); }
    checkOuts(st); if (st.phase !== 'play') return;
    const tax = {};
    for (const q of st.pl) if (baseLive(q) && q.base.owner != null) { const o = st.players[q.base.owner]; if (o.out) continue; o.credits += BASE.tax; tax[o.id] = (tax[o.id] || 0) + BASE.tax; }
    for (const p of st.players) {
      if (p.out) continue; let nd = 0; for (const q of st.pl) if (q.base && q.base.owner === p.id) nd += defCount(q.base);
      let due = Math.floor(nd / 3);
      while (due > 0 && p.credits < due) { const q = st.pl.find(x => x.base && x.base.owner === p.id && defCount(x.base) > 0); if (!q) break; const k = DEF_KEYS.find(d => q.base.def[d] > 0); q.base.def[k]--; nd--; due = Math.floor(nd / 3); log(st, `${p.short} can't pay upkeep: a ${DEFS[k].name.toLowerCase()} goes dark.`, p.id); }
      p.credits -= due;
    }
    fx(st, 'round', { round: st.round, mined, tax });
    // lead changes, for the sims and the end sheet
    let best = -1, bw = -1e9; for (const p of st.players) { if (p.out) continue; const w = wealth(st, p.id).total; if (w > bw) { bw = w; best = p.id; } }
    if (st.stats.leader >= 0 && best !== st.stats.leader) st.stats.leadChanges++; st.stats.leader = best;
    st.round++; st.E = escalation(st);
    if (st.round > st.rounds) finish(st, 'deck');
    else log(st, `Round ${st.round} of ${st.rounds}.`, null, true);
  }
  function finish(st, why) {
    if (st.phase === 'over') return;
    st.phase = 'over'; st.why = why; st.turn = Object.assign({}, st.turn, { step: 'over' });
    const ranks = st.players.map(p => Object.assign({ pid: p.id }, wealth(st, p.id))).sort((a, b) => (st.players[a.pid].out ? 1 : 0) - (st.players[b.pid].out ? 1 : 0) || b.total - a.total || a.pid - b.pid);
    const T = st.players.find(p => p.traitor), si = swarmIndex(st);
    st.swarmEnd = si; st.traitorBar = traitorBar(st);
    if (T && (si >= st.traitorBar || why === 'fallen')) { st.traitorWon = true; const i = ranks.findIndex(r => r.pid === T.id); const [r] = ranks.splice(i, 1); ranks.unshift(r); }
    st.final = ranks; st.winner = ranks[0].pid;
    const W = st.players[st.winner];
    log(st, why === 'fallen' && !st.traitorWon ? `${obMax(st)} outbreaks: the Reach falls to the Swarm. ${W.name} (${W.short}) salvages the most.` : st.traitorWon ? `The Swarm takes the Reach. ${W.name} (${W.short}) was the traitor, and wins.` : why === 'last' ? `${W.name} (${W.short}) is the last fleet flying.` : `The last round is done. ${W.name} (${W.short}) is the richest: ${ranks[0].total} ₵.`, W.id, true);
    fx(st, 'over', { winner: st.winner, why, traitorWon: st.traitorWon });
  }
  function checkOuts(st) {
    for (const p of st.players) {
      if (p.out || shipCount(st, p.id) > 0) continue;
      p.out = true; st.stats.outs.push({ pid: p.id, round: st.round });
      for (const q of st.pl) { if (q.holder === p.id) { q.holder = null; q.trp = q.min = q.pik = q.sct = 0; } if (q.base && q.base.owner === p.id) q.base.owner = null; }
      log(st, `${p.name} (${p.short}) has no ships left. Out of the game.`, p.id, true); fx(st, 'out', { pid: p.id });
    }
    if (st.phase === 'play' && alivePlayers(st).length <= 1) finish(st, 'last');
  }

  // ---------------- the infestation deck ----------------
  // nearby worlds: the other worlds in the system, then the cleanest world in each system one lane away (cleanest first)
  function neighbours(st, plid) {
    const p = st.map.planets[plid], L = id => st.pl[id], score = id => L(id).bugs + (L(id).hive > 0 ? 50 : 0);
    const same = planetsIn(st, p.sys).filter(x => isGround(x) && x.id !== plid).map(x => x.id).sort((a, b) => score(a) - score(b) || a - b);
    const next = []; for (const s2 of st.map.systems[p.sys].lanes) { const w = planetsIn(st, s2).filter(isGround).map(x => x.id).sort((a, b) => score(a) - score(b) || a - b)[0]; if (w != null) next.push(w); }
    return same.concat(next.sort((a, b) => score(a) - score(b) || a - b));
  }
  // the infestation level (Pandemic's cubes): 0 clean, 1 (1-4 bugs), 2 (5-8), 3 (9 or more)
  const level = q => (q.bugs <= 0 ? 0 : q.bugs <= 4 ? 1 : q.bugs <= 8 ? 2 : 3);
  function nextCard(st) { if (!st.deck.length) { st.deck = st.discard.splice(0); for (let i = st.deck.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [st.deck[i], st.deck[j]] = [st.deck[j], st.deck[i]]; } } const id = st.deck.shift(); if (id != null) st.discard.push(id); return id; }
  // one hit on a world: clean -> infested; infested -> a hive mother rises; a hive mother -> an outbreak
  function hit(st, plid, card, chain, hard) {
    const q = st.pl[plid], E = st.E;
    if (q.hive > 0) return outbreak(st, plid, card, chain);
    if (level(q) >= 3 || hard) { q.hive = HIVE_HP + 2 * E; q.bugs += 1 + E; st.stats.hivesBorn++; card.hits.push({ pl: plid, add: 1 + E, hive: true }); return 'hive'; }
    q.bugs += HIT_BUGS + E; card.hits.push({ pl: plid, add: HIT_BUGS + E }); return 'infest';
  }
  function outbreak(st, plid, card, chain) {
    chain = chain || []; if (chain.includes(plid) || st.outbreaks >= obMax(st)) return 'outbreak'; chain.push(plid);
    st.outbreaks++; st.stats.outbreaks++; const add = 1 + Math.ceil(st.E / 2), p = st.map.planets[plid];
    const jumps = []; card.outbreaks = (card.outbreaks || 0) + 1;
    const near = neighbours(st, plid), same = near.filter(id => st.map.planets[id].sys === p.sys), other = near.filter(id => st.map.planets[id].sys !== p.sys);
    log(st, `☣️ Outbreak on ${p.name}! (${st.outbreaks} of ${obMax(st)})`, null, true);
    for (const t of same.concat(other.slice(0, 1).concat(other.slice(1).filter((_, i) => i < 0)))) {
      // one world in each neighbouring system: the cleanest
      jumps.push([plid, t]);
    }
    const seenSys = new Set([p.sys]); const targets = [];
    for (const t of near) { const s2 = st.map.planets[t].sys; if (s2 === p.sys) targets.push(t); else if (!seenSys.has(s2)) { seenSys.add(s2); targets.push(t); } }
    card.jumps = (card.jumps || []).concat(targets.map(t => [plid, t]));
    const chained = [];
    for (const t of targets) { const q = st.pl[t]; if (q.hive > 0) { if (!chain.includes(t)) chained.push(t); continue; } q.bugs += add; card.hits.push({ pl: t, add, from: plid }); }
    void jumps;
    st.E = escalation(st);
    // the hive launches a swarm at the stations and pickets in its system
    if (st.stations.some(x => x.alive && x.sys === p.sys) || planetsIn(st, p.sys).some(x => st.pl[x.id].pik > 0)) card.swarms = (card.swarms || []).concat([[p.sys, plid, Math.floor(st.pl[plid].bugs / 2) + 2 * st.E + 2]]);
    for (const t of chained) outbreak(st, t, card, chain);
    return 'outbreak';
  }
  function drawCard(st) {
    st.E = escalation(st);
    const surge = st.surgeAt.includes(st.draws); st.draws++;
    const card = { k: surge ? 'surge' : 'infest', pl: null, E: st.E, hits: [], jumps: [] };
    st.card = card;
    if (surge) {
      st.surges++; st.E = escalation(st); card.E = st.E;
      // the bottom card: a hive mother rises there (or it breaks out); then intensify
      let id = st.deck.length ? st.deck.pop() : st.discard.shift(); if (id == null) id = st.map.planets.find(isGround).id;
      st.discard.push(id); card.pl = id; card.res = hit(st, id, card, [], true);
      const back = st.discard.splice(0); for (let i = back.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); [back[i], back[j]] = [back[j], back[i]]; } st.deck = back.concat(st.deck); card.back = back.length;
      log(st, `🌋 Surge! Escalation ${st.E}. A hive mother rises on ${st.map.planets[id].name}; the discard pile goes back on top.`, null, true);
    } else {
      const id = nextCard(st); card.pl = id; card.res = hit(st, id, card, []); card.k = card.res;
      const C = CARDS[card.k]; if (card.k !== 'outbreak') log(st, `${C.ico} ${C.name}: ${st.map.planets[id].name}.`, null, true);
    }
    fx(st, 'card', { card, deck: st.deck.length, discard: st.discard.length, outbreaks: st.outbreaks, E: st.E });
    for (const [sys, src, n] of card.swarms || []) swarmAttack(st, sys, st.map.planets[src], n);
    const touched = [...new Set(card.hits.map(h => h.pl))];
    for (const id of touched) afterBugs(st, id, 'card');
    checkOuts(st);
    if (st.phase === 'play' && st.outbreaks >= obMax(st)) finish(st, 'fallen');
  }
  // new bugs on a world: the holder's troopers fight; without troopers the miners are wiped out, a base is suppressed
  // (no pay, no fuel, no shipyard) until troopers subdue the bugs, and a base left alone with a hive mother is destroyed
  function afterBugs(st, plid, why) {
    const q = st.pl[plid], p = st.map.planets[plid]; if (q.bugs <= 0 && q.hive <= 0) return;
    if (q.holder != null && q.trp > 0) groundFight(st, plid, q.holder, 'hold', why);
    else if (q.holder != null) wipe(st, plid);
    if (q.base && (q.bugs > 0 || q.hive > 0) && q.trp <= 0) {
      if (q.hive > 0) { const o = q.base.owner; q.base = null; st.stats.basesLost++; if (o != null) st.players[o].st.basesLost++; log(st, `👑 A hive mother overruns ${o != null ? st.players[o].short + "'s " : 'the '}base on ${p.name}. It is destroyed.`, o, true); fx(st, 'baselost', { pid: o, pl: plid }); if (q.holder != null && q.trp + q.min + q.pik + q.sct === 0) q.holder = null; }
      else if (!q.base.down) { q.base.down = true; st.stats.suppressed++; log(st, `🪲 Bugs on ${p.name}: ${q.base.owner != null ? st.players[q.base.owner].short + "'s" : 'the'} base stops working until troopers clear them.`, q.base.owner); fx(st, 'suppress', { pid: q.base.owner, pl: plid }); }
    }
  }
  function wipe(st, plid) {
    const q = st.pl[plid], p = st.map.planets[plid]; if (q.holder == null) return;
    const pid = q.holder, lost = q.min + q.trp;
    if (lost) { st.players[pid].st.lost += lost; st.stats.wiped += q.min; log(st, `The bugs overrun ${p.name}: ${st.players[pid].short} loses ${q.min} miner${q.min === 1 ? '' : 's'}${q.trp ? ` and ${q.trp} trooper compan${q.trp === 1 ? 'y' : 'ies'}` : ''}.`, pid); fx(st, 'wiped', { pid, pl: plid, min: q.min, trp: q.trp }); }
    q.min = 0; q.trp = 0;
    if (q.pik + q.sct === 0 && !(q.base && q.base.owner === pid)) { q.holder = null; }
  }

  // ---------------- surface battles ----------------
  // troopers (+ air support + a base's garrison) against bugs and a hive mother; every round is recorded for the scene
  function groundFight(st, plid, pid, order, why) {
    const q = st.pl[plid], p = st.map.planets[plid], P = st.players[pid], sys = p.sys;
    const pow = trooperPower(st, pid), air = q.trp > 0 ? airSupport(st, pid, sys) : 0;
    const base = q.base && q.base.owner === pid ? q.base : null;
    const fortPow = base && q.trp > 0 ? BASE.garrison + DEF_KEYS.reduce((n, k) => n + (base.def[k] || 0) * DEFS[k].ground, 0) : 0;
    let fortHp = 0; const shieldSave = base ? Math.min(2, base.def.shd || 0) : 0;
    const before = { trp: q.trp, bugs: q.bugs, hive: q.hive, fort: fortHp, pow, air, fortPow };
    const rounds = []; let killed = 0, lostT = 0, saved = 0, hiveKilled = false;
    for (let r = 0; r < 4; r++) {
      if (q.bugs <= 0 && q.hive <= 0) break; if (q.trp <= 0 && fortHp <= 0) break;
      // in a raid the gunships, carriers and destroyers overhead bombard the hive mother herself
      const bomb = order === 'raid' && q.hive > 0 ? air : 0, tp = q.trp * pow + air - bomb + fortPow;
      let dealt = Math.round(tp * uf(st, 0.30, 0.50) * (order === 'hold' ? 0.7 : 1)); const bombDmg = bomb ? Math.round(bomb * uf(st, 0.35, 0.55)) : 0;
      let bd = q.bugs * uf(st, 0.20, 0.35) + (q.hive > 0 ? HIVE_ATK : 0); if (order === 'hold') bd *= 0.6; if (order === 'raid') bd *= 1.2;
      const rec = { dealt, bd: Math.round(bd * 10) / 10, kill: 0, hiveDmg: 0, lost: 0, fortDmg: 0 };
      // damage to the bugs: a raid puts half on the hive mother
      if (bombDmg) { const h = Math.min(q.hive, bombDmg); q.hive -= h; rec.hiveDmg += h; rec.bomb = h; }
      if (order === 'raid' && q.hive > 0) { const h = Math.min(q.hive, Math.ceil(dealt / 2)); q.hive -= h; rec.hiveDmg += h; dealt -= h; }
      const k = Math.min(q.bugs, dealt); q.bugs -= k; rec.kill = k; killed += k; dealt -= k;
      if (dealt > 0 && q.hive > 0) { const h = Math.min(q.hive, dealt); q.hive -= h; rec.hiveDmg += h; }
      if (rec.hiveDmg && q.hive <= 0) { q.hive = 0; hiveKilled = true; }
      // the bugs' damage: troopers in front, then the base
      if (q.trp > 0) { let loss = Math.floor(bd / 4) + (rnd(st) < (bd % 4) / 4 ? 1 : 0); if (shieldSave && saved < shieldSave && loss > 0) { loss--; saved++; } loss = Math.min(q.trp, loss); q.trp -= loss; rec.lost = loss; lostT += loss; }
      else if (fortHp > 0) { const d = Math.round(bd); fortHp -= d; rec.fortDmg = d; }
      rec.left = { trp: q.trp, bugs: q.bugs, hive: q.hive, fort: Math.max(0, fortHp) };
      rounds.push(rec);
    }
    P.kills += killed; P.st.kills += killed; P.vet = Math.min(3, Math.floor(P.kills / 15)); P.st.lost += lostT;
    const cleared = q.bugs <= 0 && q.hive <= 0; let baseLost = false;
    if (hiveKilled) { P.credits += BOUNTY; P.st.hives++; st.stats.hives++; }
    if (cleared && before.bugs + (before.hive > 0 ? 1 : 0) > 0 && why === 'land') { P.st.cleared++; st.stats.cleared++; }
    if (cleared && q.base && q.base.down) { q.base.down = false; log(st, `${p.name}'s base is back at work.`, pid); }
    void fortHp; void baseLost;
    const res = { cleared, killed, lostT, hiveKilled, baseLost, bounty: hiveKilled ? BOUNTY : 0 };
    log(st, `${p.name}: ${P.short}'s troopers ${cleared ? 'clear the world' : q.trp > 0 ? 'hold' : 'are overrun'} (${killed} bugs killed${lostT ? `, ${lostT} compan${lostT === 1 ? 'y' : 'ies'} lost` : ''}${hiveKilled ? `, the hive mother dies: ${BOUNTY} ₵ bounty` : ''}).`, pid, hiveKilled || baseLost);
    const f = fx(st, 'ground', { pid, pl: plid, sys, order, why, before, rounds, after: { trp: q.trp, bugs: q.bugs, hive: q.hive }, res });
    if (q.trp <= 0 && !cleared) { wipe(st, plid); if (q.base && q.hive > 0) afterBugs(st, plid, why); }
    return f;
  }
  // an invasion: troopers against a rival's troopers and his base; then any bugs
  function invade(st, plid, pid, order) {
    const q = st.pl[plid], p = st.map.planets[plid], A = st.players[pid], dpid = q.holder != null ? q.holder : q.base && q.base.owner;
    const D = st.players[dpid], base = q.base && q.base.owner === dpid ? q.base : null;
    const ap = trooperPower(st, pid), dp = trooperPower(st, dpid), air = airSupport(st, pid, p.sys), dair = airSupport(st, dpid, p.sys);
    const fortPow = base ? BASE.garrison + DEF_KEYS.reduce((n, k) => n + (base.def[k] || 0) * DEFS[k].ground, 0) : 0;
    let fortHp = base ? BASE.fortHp + 3 * defCount(base) : 0;
    let at = q.inv, dt = q.trp; const before = { at, dt, fort: fortHp, ap, dp, air, dair };
    const rounds = []; let aLost = 0, dLost = 0;
    for (let r = 0; r < 4; r++) {
      if (at <= 0 || (dt <= 0 && fortHp <= 0)) break;
      const aDmg = (at * ap + air) * uf(st, 0.30, 0.50) * (order === 'hold' ? 0.7 : 1), dDmg = (dt * dp + dair + (fortHp > 0 ? fortPow : 0)) * uf(st, 0.30, 0.50);
      const rec = { aDmg: Math.round(aDmg), dDmg: Math.round(dDmg), aLost: 0, dLost: 0, fortDmg: 0 };
      let x = Math.floor(aDmg / 4) + (rnd(st) < (aDmg % 4) / 4 ? 1 : 0);
      if (dt > 0) { const l = Math.min(dt, x); dt -= l; rec.dLost = l; dLost += l; x -= l; }
      if (x > 0 && fortHp > 0) { fortHp -= x * 4; rec.fortDmg = x * 4; }
      let y = Math.floor(dDmg / 4) + (rnd(st) < (dDmg % 4) / 4 ? 1 : 0); if (base && base.def.shd && r === 0 && y > 0) y--;
      const l2 = Math.min(at, y); at -= l2; rec.aLost = l2; aLost += l2;
      rec.left = { at, dt, fort: Math.max(0, fortHp) }; rounds.push(rec);
    }
    const won = at > 0 && dt <= 0 && fortHp <= 0;
    A.st.lost += aLost; D.st.lost += dLost; st.stats.invasions++;
    let res = { won, aLost, dLost, captured: false };
    if (won) {
      const lostMin = q.min; q.min = 0; q.trp = at; q.inv = 0; q.pik = 0; q.sct = 0; q.holder = pid; D.st.lost += lostMin;
      if (q.base) { q.base.owner = pid; for (const k of DEF_KEYS) q.base.def[k] = Math.floor((q.base.def[k] || 0) / 2); res.captured = true; }
      res.lostMin = lostMin;
      log(st, `${A.short} takes ${p.name} from ${D.short}${res.captured ? ', base and all' : ''}!`, pid, true);
    } else { q.trp = dt; q.inv = 0; log(st, `${D.short} throws ${A.short}'s troopers off ${p.name}.`, dpid, true); }
    fx(st, 'invade', { pid, def: dpid, pl: plid, sys: p.sys, order, before, rounds, res });
    if (won && (q.bugs > 0 || q.hive > 0)) groundFight(st, plid, pid, order, 'land');
  }

  // ---------------- space battles ----------------
  // a side is a list of units: { t: ship key | 'station' | 'dgun' | 'dplat' | 'bug', hp, sid?, pl?, pid }
  function unitsOfStation(s) { const u = [{ t: 'station', hp: s.hull, sid: s.id, pid: s.pid }]; for (const k of SHIP_KEYS) for (let i = 0; i < s.ships[k]; i++) u.push({ t: k, hp: SHIPS[k].hull, sid: s.id, pid: s.pid }); return u; }
  function unitsOfWorld(st, plid) { const q = st.pl[plid], u = []; const pid = q.holder != null ? q.holder : q.base && q.base.owner; if (pid == null) return u; for (let i = 0; i < q.pik; i++) u.push({ t: 'pik', hp: SHIPS.pik.hull, pl: plid, pid }); for (let i = 0; i < q.sct; i++) u.push({ t: 'sct', hp: 1, pl: plid, pid }); if (q.base && q.base.owner === pid) { for (let i = 0; i < q.base.def.gun; i++) u.push({ t: 'dgun', hp: DEFS.gun.hull, pl: plid, pid }); for (let i = 0; i < q.base.def.plat; i++) u.push({ t: 'dplat', hp: DEFS.plat.hull, pl: plid, pid }); } return u; }
  const UATK = u => u.t === 'station' ? STATION.atk : u.t === 'dgun' ? DEFS.gun.atk : u.t === 'dplat' ? DEFS.plat.atk : u.t === 'bug' ? 1 : (SHIPS[u.t] ? SHIPS[u.t].atk : 0);
  const isSoft = u => SOFT.includes(u.t);
  function order(units, aim, guarded, focusSid) {
    const live = units.filter(u => u.hp > 0), armed = live.filter(u => !isSoft(u) && u.t !== 'station'), soft = live.filter(isSoft), sta = live.filter(u => u.t === 'station');
    const byHp = a => a.slice().sort((x, y) => x.hp - y.hp);
    const staF = sta.slice().sort((x, y) => (y.sid === focusSid ? 1 : 0) - (x.sid === focusSid ? 1 : 0) || x.hp - y.hp);
    if (aim === 'hull') return staF.concat(byHp(armed), byHp(soft));
    if (aim === 'soft' && !(guarded && armed.length)) return byHp(soft).concat(byHp(armed), staF);
    return byHp(armed).concat(staF, byHp(soft));
  }
  // A and D: { pid, units, stance, aim, bonus (to hit), block, volley, focus }; returns the record and applies nothing
  function fight(st, A, D, maxR) {
    const rounds = [];
    for (let r = 0; r < (maxR || 3); r++) {
      if (!A.units.some(u => u.hp > 0) || !D.units.some(u => u.hp > 0)) break;
      const rec = { a: shoot(st, A, D, r), d: shoot(st, D, A, r) };
      applyHits(D, rec.a.targets); applyHits(A, rec.d.targets); // both volleys land at once
      rec.left = { a: A.units.filter(u => u.hp > 0).length, d: D.units.filter(u => u.hp > 0).length };
      rounds.push(rec);
      if (A.units.some(u => u.t === 'station' && u.hp <= 0)) break;
      if (D.focus != null && D.units.some(u => u.t === 'station' && u.sid === D.focus && u.hp <= 0)) break;
    }
    return rounds;
  }
  function shoot(st, S, O, r) {
    const live = S.units.filter(u => u.hp > 0); let shots = 0; for (const u of live) shots += UATK(u);
    const p = Math.min(0.85, HIT[S.stance || 'balanced'] + (S.bonus || 0));
    let hits = 0; for (let i = 0; i < shots; i++) if (rnd(st) < p) hits++;
    if (r === 0 && S.volley) hits += S.volley;
    const block = Math.min(hits, (O.block || 0) + (O.stance === 'guarded' ? 1 : 0)); hits -= block;
    // pick who takes them (one hit = one point of hull)
    const seq = order(O.units, S.aim, O.stance === 'guarded', S.focus), targets = []; let left = hits;
    const tmp = new Map(); for (const u of seq) tmp.set(u, u.hp);
    for (const u of seq) { if (left <= 0) break; const h = tmp.get(u); const d = Math.min(h, left); if (d > 0) { targets.push([O.units.indexOf(u), d]); left -= d; tmp.set(u, h - d); } }
    return { shots, hits, block, targets };
  }
  function applyHits(side, targets) {
    for (const [i, d] of targets) { const u = side.units[i]; u.hp -= d; }
    // a destroyed station takes everything aboard with it
    for (const u of side.units) if (u.t === 'station' && u.hp <= 0) for (const v of side.units) if (v.sid === u.sid && v.t !== 'station') v.hp = Math.min(v.hp, 0);
  }
  const summary = units => { const o = {}; for (const u of units) { const k = u.t + (u.sid != null ? '@' + u.sid : u.pl != null ? '#' + u.pl : ''); o[k] = (o[k] || 0) + 1; } return o; };
  function sideFor(st, pid, sys, opts) {
    // all of a player's force in a system: his stations there and his worlds' pickets and orbital defences
    opts = opts || {}; const units = [];
    for (const s of st.stations) if (s.alive && s.pid === pid && s.sys === sys && (!opts.only || opts.only === s.id)) units.push(...unitsOfStation(s));
    if (!opts.noWorlds) for (const p of planetsIn(st, sys)) { const q = st.pl[p.id]; if ((q.holder === pid) || (q.base && q.base.owner === pid && q.holder == null)) units.push(...unitsOfWorld(st, p.id)); }
    let block = 0, volley = 0, mines = 0;
    if (!opts.noWorlds) for (const p of planetsIn(st, sys)) { const b = st.pl[p.id].base; if (b && b.owner === pid) { block += (b.def.shd || 0) * DEFS.shd.block; volley += (b.def.sil || 0) * DEFS.sil.volley; mines += (b.def.mine || 0) * DEFS.mine.mine; } }
    return { pid, units, block, volley, mines };
  }
  function starBonus(s) { return s ? (s.stars >= 6 ? 0.10 : s.stars >= 3 ? 0.05 : 0) : 0; }
  // write the result of a fight back into the state
  function settle(st, units, killer) {
    const lostBy = {}; let loot = 0;
    for (const u of units) {
      if (u.hp > 0) continue;
      if (u.sid != null) { const s = st.stations[u.sid]; if (u.t === 'station') { if (s.alive) { s.alive = false; s.hull = 0; loot += Math.floor(s.cargo / 2); s.cargo = 0; st.stats.stationsLost++; st.players[s.pid].st.lost += 1; if (killer != null && killer >= 0 && killer !== s.pid) st.players[killer].st.sunk += 1; const p = st.players[s.pid]; p.relay = p.relay.filter(id => id !== s.id); } } else if (s.alive) { s.ships[u.t] = Math.max(0, s.ships[u.t] - 1); st.players[s.pid].st.lost++; } }
      else if (u.pl != null) { const q = st.pl[u.pl]; if (u.t === 'dgun') q.base.def.gun = Math.max(0, q.base.def.gun - 1); else if (u.t === 'dplat') q.base.def.plat = Math.max(0, q.base.def.plat - 1); else { q[u.t] = Math.max(0, q[u.t] - 1); st.players[u.pid].st.lost++; } }
      lostBy[u.pid] = (lostBy[u.pid] || 0) + 1;
    }
    for (const u of units) if (u.t === 'station' && u.hp > 0) st.stations[u.sid].hull = u.hp;
    for (const q of st.pl) if (q.holder != null && q.trp + q.min + q.pik + q.sct === 0 && !(q.base && q.base.owner === q.holder)) q.holder = null;
    return { lostBy, loot };
  }
  function spaceAttack(st, s, target, stance, aim) {
    const pid = s.pid, sys = s.sys, P = st.players[pid];
    const A = { pid, units: unitsOfStation(s), stance, aim, bonus: P.weapons * 0.05 + starBonus(s), needCore: true };
    let dpid, D, what;
    if (target.station != null) { const T = st.stations[target.station]; dpid = T.pid; D = sideFor(st, dpid, sys); D.focus = T.id; what = { station: T.id }; A.focus = T.id; }
    else { const q = st.pl[target.planet]; dpid = q.holder != null ? q.holder : q.base.owner; D = sideFor(st, dpid, sys); D.units = D.units.filter(u => u.pl === target.planet); what = { planet: target.planet }; }
    const ds = target.station != null ? st.stations[target.station] : null;
    D.stance = ds ? ds.stance : 'balanced'; D.aim = 'war'; D.bonus = st.players[dpid].weapons * 0.05 + starBonus(ds);
    // minefields hit the attacking station first
    const core = A.units[0], mines = D.mines || 0; if (mines) core.hp = Math.max(1, core.hp - mines);
    const startA = A.units.map(u => ({ t: u.t, hp: u.hp, sid: u.sid })), startD = D.units.map(u => ({ t: u.t, hp: u.hp, sid: u.sid, pl: u.pl }));
    const rounds = fight(st, A, D, 3);
    const all = A.units.concat(D.units), res = settle(st, all, null);
    const aDead = !st.stations[s.id].alive, dStationsDead = D.units.filter(u => u.t === 'station' && u.hp <= 0).map(u => u.sid);
    // loot: the winner takes half the lost stations' cargo
    if (res.loot) { if (!aDead) { s.cargo += res.loot; } else for (const u of D.units) if (u.t === 'station' && u.hp > 0) { st.stations[u.sid].cargo += res.loot; break; } }
    for (const id of dStationsDead) st.players[pid].st.sunk++; if (aDead) st.players[dpid].st.sunk++;
    if (!aDead) s.stars++; for (const u of D.units) if (u.t === 'station' && u.hp > 0) st.stations[u.sid].stars++;
    if (target.station != null) st.stats.ambush++;
    const T = st.players[dpid];
    log(st, `⚔ ${P.short}'s ${s.name} attacks ${T.short}${ds ? `'s ${ds.name}` : ` at ${st.map.planets[target.planet].name}`}: ${aDead ? `${s.name} is destroyed` : dStationsDead.length ? `${dStationsDead.map(i => st.stations[i].name).join(' and ')} destroyed` : 'both sides pull back'} (${res.lostBy[pid] || 0} to ${res.lostBy[dpid] || 0} lost).`, pid, true);
    fx(st, 'space', { pid, def: dpid, sys, sid: s.id, what, stance, aim, dstance: D.stance, mines, A: startA, D: startD, rounds, res: { aDead, dDead: dStationsDead, lost: res.lostBy, loot: res.loot } });
    checkOuts(st);
  }
  function swarmAttack(st, sys, src, strength) {
    if (strength <= 0) return;
    const pids = [];
    for (const x of st.stations) if (x.alive && x.sys === sys && !pids.includes(x.pid)) pids.push(x.pid);
    for (const p of planetsIn(st, sys)) { const q = st.pl[p.id]; if (q.holder != null && q.pik > 0 && !pids.includes(q.holder)) pids.push(q.holder); }
    for (const pid of pids) {
      const D = sideFor(st, pid, sys); D.units = D.units.filter(u => u.t !== 'sct' || u.sid != null); if (!D.units.length) continue;
      const bugs = []; for (let i = 0; i < strength; i++) bugs.push({ t: 'bug', hp: 2, pid: -1 });
      const A = { pid: -1, units: bugs, stance: 'aggressive', aim: 'soft', bonus: 0.05 * st.E };
      const sts = D.units.filter(u => u.t === 'station').map(u => st.stations[u.sid]);
      D.stance = sts[0] ? sts[0].stance : 'balanced'; D.aim = 'war'; D.bonus = st.players[pid].weapons * 0.05 + starBonus(sts[0]);
      const startA = bugs.map(u => ({ t: u.t, hp: u.hp })), startD = D.units.map(u => ({ t: u.t, hp: u.hp, sid: u.sid, pl: u.pl }));
      const rounds = fight(st, A, D, 3); const res = settle(st, D.units, -1);
      const dead = D.units.filter(u => u.t === 'station' && u.hp <= 0).map(u => u.sid);
      st.stats.swarms++;
      log(st, `🦟 A swarm from ${src.name} hits ${st.players[pid].short} in ${st.map.systems[sys].name}: ${res.lostBy[pid] || 0} ships lost${dead.length ? `, ${dead.map(i => st.stations[i].name).join(' and ')} destroyed` : ''}.`, pid, true);
      fx(st, 'swarm', { pid, sys, src: src.id, strength, A: startA, D: startD, rounds, res: { dead, lost: res.lostBy[pid] || 0 } });
    }
  }

  // ---------------- what can be done ----------------
  const actor = st => (st.phase === 'play' && st.turn ? st.turn.pid : -1);
  function check(st, pid, a) {
    if (st.phase !== 'play') return 'The game is over.';
    if (!a || typeof a.t !== 'string') return 'No action.';
    if (a.t === 'plan' || a.t === 'unplan') return checkWaiting(st, pid, a); // the one waiting rule (see checkWaiting)
    if (st.turn.pid !== pid) return "It isn't your turn.";
    const P = st.players[pid], s = cur(st), step = st.turn.step;
    if (a.t === 'end') return step === 'act' ? null : 'Jump first: your station must move on.';
    if (a.t === 'rebuild') {
      if (P.relay.filter(id => st.stations[id].alive).length >= 4) return 'You already run four stations.';
      if (P.credits < REBUILD) return `A new station costs ${REBUILD} ₵.`;
      const q = st.pl[a.planet]; if (!q || !q.base || q.base.owner !== pid) return 'Pick one of your bases.';
      if (s && step === 'jump') return 'Jump first.';
      return null;
    }
    if (!s) return 'You have no station to move this turn.';
    if (a.t === 'jump' || a.t === 'coast') {
      if (step !== 'jump') return 'This station has already jumped.';
      const r = reach(st, s.sys).find(o => o.to === a.to); if (!r) return 'Too far: one or two lanes.';
      if (a.t === 'coast') { if (r.d !== 1) return 'Coasting only reaches the next system.'; if (s.fuel >= FUEL.one) return 'You have fuel: jump.'; return null; }
      const cost = r.d === 1 ? FUEL.one : FUEL.two; if (s.fuel < cost) return `Not enough fuel (${cost} needed).`;
      return null;
    }
    if (step !== 'act') return 'Jump first: your station must move on.';
    const here = st.map.planets[a.planet] && st.map.planets[a.planet].sys === s.sys;
    switch (a.t) {
      case 'drop': {
        if (!here) return 'Pick a planet in this system.'; const p = st.map.planets[a.planet], q = st.pl[a.planet]; if (!isGround(p)) return 'Nobody lands on a station world.';
        const sh = a.ships || {}; let n = 0; for (const k of ['trp', 'min', 'pik', 'sct']) { const v = sh[k] | 0; if (v < 0 || v > s.ships[k]) return `You don't have that many ${SHIPS[k].plural} aboard.`; n += v; } if (!n) return 'Choose ships to drop.';
        if (a.order && !ORDERS[a.order]) return 'Unknown order.';
        const owner = q.holder != null ? q.holder : (q.base ? q.base.owner : null);
        if (owner != null && owner !== pid) {
          if ((sh.min | 0) || (sh.pik | 0) || (sh.sct | 0)) return 'Only troopers can land on a rival\'s world.';
          if (q.pik > 0 || (q.base && q.base.owner === owner && (q.base.def.gun > 0 || q.base.def.plat > 0))) return 'Its orbit is guarded: attack the world first.';
          if (st.turn.invaded) return 'One invasion a turn.';
        }
        return null;
      }
      case 'lift': {
        if (!here) return 'Pick a planet in this system.'; const q = st.pl[a.planet]; if (q.holder !== pid) return 'You have no ships there.';
        const sh = a.ships || {}; let n = 0; for (const k of ['trp', 'min', 'pik', 'sct']) { const v = sh[k] | 0; if (v < 0 || v > q[k]) return `There aren't that many of your ${SHIPS[k].plural} there.`; n += v; } if (!n) return 'Choose ships to pick up.';
        if (sumShips(s.ships) + n > STATION.cap) return `A station carries at most ${STATION.cap} ships.`;
        return null;
      }
      case 'base': {
        if (!here) return 'Pick a planet in this system.'; const p = st.map.planets[a.planet], q = st.pl[a.planet];
        if (!p.site) return 'No base site on this world.'; if (q.base) return 'There is a base there already.'; if (q.holder !== pid) return 'You must hold the world.';
        if (q.bugs > 0 || q.hive > 0) return 'Clear the bugs first.'; if (q.min < BASE.miners) return `${BASE.miners} miners must be working there.`;
        if (q.ore + s.cargo < BASE.ore) return `${BASE.ore} ore are needed (from the world's stockpile and your cargo).`; if (P.credits < BASE.cost) return `A base costs ${BASE.cost} ₵.`; return null;
      }
      case 'def': {
        if (!here) return 'Pick a planet in this system.'; const q = st.pl[a.planet]; if (!q.base || q.base.owner !== pid) return 'Defences go on your own base.';
        if (!DEFS[a.kind]) return 'Unknown defence.'; if (defCount(q.base) >= MAX_DEFS) return `A base holds ${MAX_DEFS} defences.`; if (P.credits < DEFS[a.kind].cost) return `That costs ${DEFS[a.kind].cost} ₵.`; return null;
      }
      case 'buy': {
        if (!SHIPS[a.ship]) return 'Unknown ship.'; const n = a.n == null ? 1 : a.n | 0; if (n < 1 || n > 6) return 'Buy 1 to 6.';
        if (!hasYard(st, pid, s.sys)) return 'Ships are sold at your bases and at Meridian Yards.';
        if (P.credits < SHIPS[a.ship].cost * n) return 'Not enough credits.';
        if (sumShips(s.ships) + n > STATION.cap) return `A station carries at most ${STATION.cap} ships.`;
        if (CAPS[a.ship] && crew(st, pid, a.ship) + n > CAPS[a.ship]) return `You have only ${CAPS[a.ship]} ${a.ship === 'trp' ? 'trooper companies' : 'mining crews'} in all.`;
        return null;
      }
      case 'refuel': { const qt = refuelQuote(st, s); if (!qt) return s.fuel >= STATION.fuel ? 'The tanks are full.' : 'No fuel here: a base, a port or the Core.'; if (P.credits < qt.cost) return `Refuelling costs ${qt.cost} ₵ here.`; return null; }
      case 'repair': { const qt = repairQuote(st, s); if (!qt) return s.hull >= STATION.hull ? 'The hull is whole.' : 'Repairs at your bases and at Meridian Yards.'; if (qt.cost > 0 && P.credits < 1) return 'No credits for repairs.'; return null; }
      case 'upgrade': { const L = UPG[a.kind]; if (!L) return 'Unknown upgrade.'; const lv = P[a.kind]; if (lv >= L.length) return 'Fully upgraded.'; if (!myBaseIn(st, pid, s.sys)) return 'Upgrades at one of your bases.'; if (P.credits < L[lv]) return `That costs ${L[lv]} ₵.`; return null; }
      case 'stance': return STANCES[a.stance] ? null : 'Unknown stance.';
      case 'attack': {
        if (st.turn.attacked) return 'One attack a turn.'; if (!STANCES[a.stance || 'balanced']) return 'Unknown stance.'; if (!AIMS[a.aim || 'war']) return 'Unknown target order.';
        if (a.station != null) { const T = st.stations[a.station]; if (!T || !T.alive || T.sys !== s.sys || T.pid === pid) return 'Pick a rival station in this system.'; return null; }
        if (a.planet != null) { if (!here) return 'Pick a planet in this system.'; const q = st.pl[a.planet]; const owner = q.holder != null ? q.holder : q.base && q.base.owner; if (owner == null || owner === pid) return 'Pick a rival\'s world.'; if (!unitsOfWorld(st, a.planet).length) return 'Nothing guards that world: land troopers.'; return null; }
        return 'Pick a target.';
      }
      case 'probe': { if (st.turn.probed) return 'One probe a turn.'; if (s.ships.sct < 1) return 'You need a scout aboard.'; if (s.fuel < 1) return 'A probe costs 1 fuel.'; if (!st.map.systems[s.sys].lanes.includes(a.to)) return 'Probe the next system along a lane.'; return null; }
      case 'stir': { if (!P.traitor) return 'Only the traitor can do that.'; if (st.turn.stirred) return 'Once a turn.'; if (!here || !isGround(st.map.planets[a.planet])) return 'Pick a world in this system.'; return null; }
    }
    return 'Unknown action.';
  }

  // ---------------- waiting-time actions (the Tempo pass, Dec 4, 2026) ----------------
  // While someone else is on turn, a seat may plan its NEXT station's jump, a landing when it arrives, and ending the
  // turn after. It is one named rule here, never a loosening of the turn check:
  //  - it writes only the seat's own st.plans[pid], which LF.view hides from every other seat (st.pv, the public count of
  //    plan edits, is left out of the bots' dice, so planning can't change what a bot does);
  //  - nothing anyone else can do or see changes, and whose turn it is never changes;
  //  - the plan runs on the seat's own turn, after its infestation cards, one action at a time through check() and
  //    apply() exactly as taps would (every beat still plays for the others); a card that hits a system on the route,
  //    a lost station, or a check that now fails puts it on hold and the seat chooses again;
  //  - a planned landing must be on a world the seat has scouted and no rival holds (plans never invade), and miners
  //    alone don't land if bugs have reached the world since.
  function nextStation(st, pid) { const p = st.players[pid]; if (!p) return null; for (let i = 0; i < p.relay.length; i++) { const s = st.stations[p.relay[(p.next + i) % p.relay.length]]; if (s && s.alive) return s; } return null; }
  function checkWaiting(st, pid, a) {
    const P = st.players[pid]; if (!P) return 'No such fleet.'; if (P.out) return 'Your fleet is out of the game.';
    if (st.turn.pid === pid) return 'It is your turn: act now.';
    if (a.t === 'unplan') return st.plans && st.plans[pid] ? null : 'There is no plan to cancel.';
    const s = nextStation(st, pid); if (!s) return 'You have no station to plan for.';
    if (a.sid !== s.id) return `Plan for ${s.name}: it flies next.`;
    const r = reach(st, s.sys).find(o => o.to === a.to); if (!r) return 'Too far: one or two lanes.';
    if (a.coast) { if (r.d !== 1) return 'Coasting only reaches the next system.'; if (s.fuel >= FUEL.one) return 'You have fuel: plan a jump.'; }
    else if (s.fuel < (r.d === 1 ? FUEL.one : FUEL.two)) return `Not enough fuel (${r.d === 1 ? FUEL.one : FUEL.two} needed).`;
    if (a.end != null && typeof a.end !== 'boolean') return 'Unknown option.';
    if (a.land == null) return null;
    const L = a.land, p = st.map.planets[L.planet];
    if (!p || p.sys !== a.to || !isGround(p)) return 'Pick a world in the system you plan to reach.';
    if (!knows(st, pid, L.planet)) return 'Plan a landing only on a world you have scouted.';
    const q = st.pl[L.planet], owner = q.holder != null ? q.holder : (q.base ? q.base.owner : null);
    if (owner != null && owner !== pid) return "A plan can't invade: land on a rival's world on your turn.";
    const sh = L.ships || {}; let n = 0; for (const k of Object.keys(sh)) { if (k !== 'trp' && k !== 'min') return 'Plans land troopers and miners.'; const v = sh[k] | 0; if (v < 0 || v > s.ships[k]) return `You don't have that many ${SHIPS[k].plural} aboard.`; n += v; }
    if (!n) return 'Choose ships to land.'; if (L.order && !ORDERS[L.order]) return 'Unknown order.';
    return null;
  }
  // the state's version less plan edits: online, an action of the player on turn still goes through when the only
  // writes since it was made were other seats' plans (compare-and-set on this, not on st.v)
  const turnVersion = st => st.v - (st.pv || 0);
  // every waiting action this seat could send now (for the tests and the measurement; the UI builds its own sheet)
  function waitingLegal(st, pid) {
    const out = []; if (st.phase !== 'play' || !st.players[pid] || st.turn.pid === pid) return out;
    const tryA = a => { if (!check(st, pid, a)) out.push(a); };
    const s = nextStation(st, pid); if (s) for (const r of reach(st, s.sys)) { tryA({ t: 'plan', sid: s.id, to: r.to }); tryA({ t: 'plan', sid: s.id, to: r.to, coast: true }); }
    tryA({ t: 'unplan' }); return out;
  }
  // at the start of the seat's turn, after its cards: carry out the plan, or put it on hold for the seat to choose
  function runPlan(st, pid, seq0) {
    const pl = st.plans && st.plans[pid]; if (!pl || st.phase !== 'play') return;
    const s = cur(st); if (!s || s.id !== pl.sid) { delete st.plans[pid]; return; }
    const r = reach(st, s.sys).find(o => o.to === pl.to), route = [s.sys, pl.to].concat(r && r.via != null ? [r.via] : []);
    const hit = new Set(); for (const f of st.fxq) if (f.seq > seq0 && f.kind === 'card') { for (const h of f.card.hits) hit.add(st.map.planets[h.pl].sys); for (const w of f.card.swarms || []) hit.add(w[0]); }
    const jump = pl.coast ? { t: 'coast', to: pl.to } : { t: 'jump', to: pl.to };
    const onRoute = route.find(x => hit.has(x)), err = check(st, pid, jump);
    if (onRoute != null || err) { pl.held = onRoute != null ? `a card hit ${st.map.systems[onRoute].name}` : err; log(st, `📋 Your plan for ${s.name} waits for you: ${pl.held}.`, pid, false, pid); return; }
    delete st.plans[pid];
    const f0 = st.fx.seq, done = [`${s.name} jumps to ${st.map.systems[pl.to].name}`];
    apply(st, pid, jump, { mut: true });
    let ok = st.phase === 'play' && st.turn.pid === pid && st.turn.step === 'act' && s.alive;
    if (ok && pl.land) {
      const q = st.pl[pl.land.planet], wn = st.map.planets[pl.land.planet].name, sh = { trp: Math.min(pl.land.ships.trp | 0, s.ships.trp), min: Math.min(pl.land.ships.min | 0, s.ships.min) };
      const d = { t: 'drop', planet: pl.land.planet, ships: sh, order: pl.land.order || 'clear' }, owner = q.holder != null ? q.holder : (q.base ? q.base.owner : null);
      const why = owner != null && owner !== pid ? 'a rival holds it now' : sh.min && !sh.trp && (q.bugs > 0 || q.hive > 0) ? 'bugs are there now' : sh.trp + sh.min === 0 ? 'no ships to land' : check(st, pid, d);
      if (why) { ok = false; done.push(`the landing on ${wn} waits for you (${why})`); }
      else { apply(st, pid, d, { mut: true }); done.push(`lands ${dropText(sh)} on ${wn}`); ok = st.phase === 'play' && st.turn.pid === pid; }
    }
    for (const f of st.fxq) if (f.seq > f0 && f.pid === pid) f.auto = true;
    st.turn.auto = true;
    log(st, `📋 Your plan: ${done.join(', ')}${ok && pl.end ? ', then ends the turn' : ''}.`, pid, false, pid);
    if (ok && pl.end && st.turn.step === 'act') apply(st, pid, { t: 'end' }, { mut: true });
  }

  // ---------------- doing it ----------------
  function apply(st0, pid, a, opt) {
    const err = check(st0, pid, a); if (err) throw new Error(err);
    const st = opt && opt.mut ? st0 : clone(st0); st.v++;
    const P = st.players[pid], s = cur(st);
    switch (a.t) {
      case 'jump': case 'coast': {
        const r = reach(st, s.sys).find(o => o.to === a.to), from = s.sys;
        let paid = 0; if (a.t === 'coast') { s.hull = Math.max(1, s.hull - FUEL.coastDmg); } else { paid = r.d === 1 ? FUEL.one : FUEL.two; s.fuel -= paid; }
        s.prev = from; s.sys = a.to; st.turn.step = 'act'; st.stats.jumps++;
        if (st.plans && st.plans[pid]) delete st.plans[pid]; // a plan on hold is used up when the station jumps
        log(st, `${P.short}'s ${s.name} jumps to ${st.map.systems[a.to].name}${a.t === 'coast' ? ' on empty tanks' : ''}.`, pid);
        fx(st, 'jump', { pid, sid: s.id, from, to: a.to, via: r.via, fuel: paid, coast: a.t === 'coast' });
        arrive(st, s);
        break;
      }
      case 'drop': {
        const q = st.pl[a.planet], p = st.map.planets[a.planet], sh = {}; for (const k of ['trp', 'min', 'pik', 'sct']) sh[k] = a.ships[k] | 0;
        for (const k in sh) s.ships[k] -= sh[k];
        const owner = q.holder != null ? q.holder : (q.base ? q.base.owner : null), ord = a.order || 'clear';
        fx(st, 'drop', { pid, sid: s.id, pl: a.planet, ships: sh, order: ord, rival: owner != null && owner !== pid });
        learn(st, pid, [a.planet]);
        if (owner != null && owner !== pid) {
          st.turn.invaded = true; st.turn.attacked = true; q.inv = sh.trp;
          log(st, `${P.short} lands ${sh.trp} trooper compan${sh.trp === 1 ? 'y' : 'ies'} on ${p.name}: an invasion.`, pid, true);
          invade(st, a.planet, pid, ord);
        } else {
          q.holder = pid; if (q.base && q.base.owner == null) q.base.owner = pid; q.trp += sh.trp; q.pik += sh.pik; q.sct += sh.sct;
          log(st, `${P.short} drops ${dropText(sh)} on ${p.name}.`, pid);
          if ((q.bugs > 0 || q.hive > 0) && sh.trp > 0) groundFight(st, a.planet, pid, ord, 'land');
          q.min += sh.min;
          if ((q.bugs > 0 || q.hive > 0) && q.trp <= 0) wipe(st, a.planet);
        }
        checkOuts(st);
        break;
      }
      case 'lift': {
        const q = st.pl[a.planet]; const sh = {}; for (const k of ['trp', 'min', 'pik', 'sct']) { sh[k] = a.ships[k] | 0; q[k] -= sh[k]; s.ships[k] += sh[k]; }
        let took = 0;
        if (q.trp + q.min + q.pik + q.sct === 0 && !(q.base && q.base.owner === pid)) { if (q.ore > 0) { took = Math.min(q.ore, Math.max(0, liftCap(s) - 0)); s.cargo += took; q.ore -= took; } q.holder = null; }
        log(st, `${P.short} picks up ${dropText(sh)} from ${st.map.planets[a.planet].name}.`, pid);
        if (took) log(st, `⛏ ${s.name} takes the ${took} ore waiting there: cargo ${s.cargo}.`, pid, true, pid);
        fx(st, 'lift', { pid, sid: s.id, pl: a.planet, ships: sh });
        if (took) { s.last = Object.assign({}, s.last, { lift: { n: took, from: [a.planet], r: st.round } }); fx(st, 'collect', { pid, sid: s.id, sys: s.sys, ore: took, from: [[a.planet, took]], cargo: s.cargo }); }
        // miners left alone on a world with bugs don't last
        if ((q.bugs > 0 || q.hive > 0) && q.trp <= 0 && q.min > 0) wipe(st, a.planet);
        break;
      }
      case 'base': {
        const q = st.pl[a.planet]; const fromPl = Math.min(q.ore, BASE.ore); q.ore -= fromPl; s.cargo -= BASE.ore - fromPl; P.credits -= BASE.cost; q.base = { owner: pid, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 }, born: st.round };
        P.st.bases++; st.stats.bases++;
        log(st, `🏗 ${P.short} founds a base on ${st.map.planets[a.planet].name}.`, pid, true); fx(st, 'base', { pid, sid: s.id, pl: a.planet });
        unload(st, s);
        break;
      }
      case 'def': { const q = st.pl[a.planet]; q.base.def[a.kind] = (q.base.def[a.kind] || 0) + 1; P.credits -= DEFS[a.kind].cost; log(st, `${P.short} builds a ${DEFS[a.kind].name.toLowerCase()} over ${st.map.planets[a.planet].name}.`, pid); fx(st, 'def', { pid, sid: s.id, pl: a.planet, kind: a.kind }); break; }
      case 'buy': { const n = a.n == null ? 1 : a.n | 0; P.credits -= SHIPS[a.ship].cost * n; s.ships[a.ship] += n; log(st, `${P.short} buys ${n} ${n === 1 ? SHIPS[a.ship].name.toLowerCase() : SHIPS[a.ship].plural} for ${s.name}.`, pid); fx(st, 'buy', { pid, sid: s.id, ship: a.ship, n, sys: s.sys }); break; }
      case 'refuel': {
        const qt = refuelQuote(st, s); P.credits -= qt.cost; s.fuel = STATION.fuel;
        if (qt.to != null) { st.players[qt.to].credits += qt.cost; st.players[qt.to].st.tolls += qt.cost; st.stats.tolls += qt.cost; }
        log(st, `${s.name} refuels at ${qt.where}${qt.cost ? ` for ${qt.cost} ₵` : ''}${qt.to != null ? `, paid to ${st.players[qt.to].short}` : ''}.`, pid);
        fx(st, 'refuel', { pid, sid: s.id, cost: qt.cost, to: qt.to, pl: qt.pl, need: qt.need }); break;
      }
      case 'repair': { const qt = repairQuote(st, s); const n = qt.cost ? Math.min(qt.need, P.credits) : qt.need; P.credits -= qt.cost ? n : 0; s.hull += n; log(st, `${s.name} is repaired (+${n} hull).`, pid); fx(st, 'repair', { pid, sid: s.id, n, cost: qt.cost ? n : 0 }); break; }
      case 'upgrade': { const lv = P[a.kind]; P.credits -= UPG[a.kind][lv]; P[a.kind]++; log(st, `${P.short} upgrades ${a.kind} to level ${P[a.kind]}.`, pid); fx(st, 'upgrade', { pid, sid: s.id, kind: a.kind, lv: P[a.kind] }); break; }
      case 'stance': { s.stance = a.stance; fx(st, 'stance', { pid, sid: s.id, stance: a.stance }); break; }
      case 'attack': { st.turn.attacked = true; spaceAttack(st, s, a.station != null ? { station: a.station } : { planet: a.planet }, a.stance || 'balanced', a.aim || 'war'); break; }
      case 'probe': {
        st.turn.probed = true; s.fuel -= 1; const ids = st.map.systems[a.to].planets.filter(id => isGround(st.map.planets[id]));
        const fresh = learn(st, pid, ids);
        log(st, `${s.name}'s scout probes ${st.map.systems[a.to].name}.`, pid);
        fx(st, 'probe', { pid, sid: s.id, to: a.to, pls: ids, fresh: fresh.length }); break;
      }
      case 'stir': {
        st.turn.stirred = true; const q = st.pl[a.planet], n = 3 + st.E; q.bugs += n;
        log(st, `Something stirred the nest on ${st.map.planets[a.planet].name}.`, null, true);
        fx(st, 'stir', { pl: a.planet, n });
        afterBugs(st, a.planet, 'stir'); checkOuts(st); break;
      }
      case 'rebuild': {
        const p = st.map.planets[a.planet], H = HOUSES.find(h => h.key === P.house); P.credits -= REBUILD;
        const names = H.st.concat(H.st.map(n => n + ' II')); const used = st.stations.filter(x => x.pid === pid).map(x => x.name);
        const ns = { id: st.stations.length, pid, n: st.stations.filter(x => x.pid === pid).length, name: names.find(n => !used.includes(n)) || H.short + ' ' + st.stations.length, sys: p.sys, prev: null, hull: STATION.hull, fuel: STATION.fuel, ships: Object.assign(emptyShips(), { gun: 2 }), cargo: 0, stars: 0, stance: 'balanced', alive: true };
        st.stations.push(ns); P.relay.push(ns.id);
        log(st, `${P.short} commissions a new station, ${ns.name}, at ${p.name}.`, pid, true); fx(st, 'rebuild', { pid, sid: ns.id, pl: a.planet, sys: p.sys }); break;
      }
      case 'end': { fx(st, 'end', { pid }); nextTurn(st); break; }
      // waiting-time actions: they only write this seat's own hidden plan (no fx, no public log, the turn is untouched)
      case 'plan': {
        const L = a.land ? { planet: a.land.planet, ships: { trp: a.land.ships.trp | 0, min: a.land.ships.min | 0 }, order: a.land.order || 'clear' } : null;
        st.plans = st.plans || {}; st.plans[pid] = { sid: a.sid, to: a.to, coast: !!a.coast, land: L, end: !!a.end, made: st.round, held: null };
        st.pv = (st.pv || 0) + 1; break;
      }
      case 'unplan': { delete st.plans[pid]; st.pv = (st.pv || 0) + 1; break; }
    }
    return st;
  }
  function dropText(sh) { const parts = []; for (const k of ['trp', 'min', 'pik', 'sct']) if (sh[k]) parts.push(`${sh[k]} ${sh[k] === 1 ? SHIPS[k].name.toLowerCase() : SHIPS[k].plural}`); return parts.join(', ') || 'nothing'; }
  // arriving in a system: scouts look, the ore waiting on your worlds comes up, cargo is sold where it can be
  function arrive(st, s) {
    const pid = s.pid, ps = planetsIn(st, s.sys).filter(isGround);
    if (s.ships.sct > 0) { const fresh = learn(st, pid, ps.map(p => p.id)); if (fresh.length) fx(st, 'scan', { pid, sid: s.id, sys: s.sys, pls: fresh }); }
    let room = liftCap(s), got = 0; const from = [];
    for (const p of ps) { const q = st.pl[p.id]; if (q.holder !== pid || q.ore <= 0 || room <= 0) continue; const o = Math.min(room, q.ore); q.ore -= o; room -= o; got += o; from.push([p.id, o]); }
    if (got) {
      s.cargo += got; const names = from.map(([id, n]) => `${n} from ${st.map.planets[id].name}`).join(', ');
      s.last = Object.assign({}, s.last, { lift: { n: got, from: from.map(([id]) => id), r: st.round } });
      fx(st, 'collect', { pid, sid: s.id, sys: s.sys, ore: got, from, cargo: s.cargo });
      log(st, `⛏ ${s.name} lifts ${got} ore (${names}): cargo ${s.cargo}.`, pid, true, pid);
    }
    unload(st, s);
  }
  function unload(st, s) {
    if (s.cargo <= 0) return; const pid = s.pid;
    if (!(myBaseIn(st, pid, s.sys) || s.sys === 0 || isPort(st, s.sys))) return;
    const o = s.cargo, P = st.players[pid]; P.credits += o; s.cargo = 0;
    const bp = planetsIn(st, s.sys).find(p => baseLive(st.pl[p.id]) && st.pl[p.id].base.owner === pid), pp = planetsIn(st, s.sys).find(p => p.kind === 'port' || p.kind === 'core');
    const where = bp ? `your base on ${bp.name}` : s.sys === 0 ? 'Meridian Yards' : pp ? pp.name : st.map.systems[s.sys].name;
    s.last = Object.assign({}, s.last, { sell: { n: o, at: where, r: st.round } });
    log(st, `💰 ${s.name} sells ${o} ore at ${where}: +${o} ₵ (${P.credits} ₵).`, pid, true, pid); fx(st, 'sell', { pid, sid: s.id, ore: o, sys: s.sys, where, pl: (bp || pp || {}).id, credits: P.credits });
  }

  // every action the actor could take now (small and complete: bots, tests and the UI use it)
  function legal(st, pid) {
    const out = []; if (actor(st) !== pid) return out; const s = cur(st), P = st.players[pid];
    const tryA = a => { if (!check(st, pid, a)) out.push(a); };
    if (s && st.turn.step === 'jump') { for (const r of reach(st, s.sys)) { tryA({ t: 'jump', to: r.to }); tryA({ t: 'coast', to: r.to }); } return out; }
    tryA({ t: 'end' });
    for (const q of st.pl) if (q.base && q.base.owner === pid) tryA({ t: 'rebuild', planet: q.id });
    if (!s) return out;
    for (const p of planetsIn(st, s.sys)) {
      if (!isGround(p)) continue; const q = st.pl[p.id];
      for (const k of ['trp', 'min', 'pik', 'sct']) { if (s.ships[k]) tryA({ t: 'drop', planet: p.id, ships: { [k]: 1 }, order: 'clear' }); if (q.holder === pid && q[k]) tryA({ t: 'lift', planet: p.id, ships: { [k]: 1 } }); }
      tryA({ t: 'base', planet: p.id }); for (const k of DEF_KEYS) tryA({ t: 'def', planet: p.id, kind: k });
      tryA({ t: 'attack', planet: p.id }); tryA({ t: 'stir', planet: p.id });
    }
    for (const k of SHIP_KEYS) tryA({ t: 'buy', ship: k, n: 1 });
    tryA({ t: 'refuel' }); tryA({ t: 'repair' }); tryA({ t: 'upgrade', kind: 'weapons' }); tryA({ t: 'upgrade', kind: 'armour' });
    for (const T of st.stations) if (T.alive && T.sys === s.sys && T.pid !== pid) tryA({ t: 'attack', station: T.id });
    for (const to of st.map.systems[s.sys].lanes) tryA({ t: 'probe', to });
    void P; return out;
  }

  // ---------------- what one seat may see ----------------
  function view(st, pid) {
    const v = clone(st); const over = st.phase === 'over';
    v.rng = 0; v.seed = 0; v.deck = v.deck.map(() => null); v.surgesLeft = st.surgeAt.filter(x => x >= st.draws).length; v.surgeAt = [];
    const known = pid != null && st.players[pid] ? new Set(st.players[pid].known) : new Set();
    for (const p of v.map.planets) { if (!known.has(p.id) && !over) { p.rich = null; p.b0 = null; p.h0 = null; } }
    for (const q of v.pl) { if (!known.has(q.id) && !over) { q.bugs = null; q.hive = null; if (q.holder !== pid) q.ore = null; } delete q.inv; }
    for (const s of v.stations) if (s.pid !== pid && !over) { s.cargo = null; delete s.last; }
    for (const p of v.players) if (p.id !== pid && !over) { p.persona = null; p.traitor = null; p.known = []; }
    const hide = id => id != null && !known.has(id) && !over;
    v.fxq = v.fxq.map(f => redact(f, pid, hide));
    v.fx = v.fxq.length ? v.fxq[v.fxq.length - 1] : { seq: st.fx.seq };
    if (v.fx.seq !== st.fx.seq) v.fx = { seq: st.fx.seq };
    v.log = v.log.filter(l => l.priv == null || l.priv === pid);
    v.plans = {}; if (pid != null && st.plans && st.plans[pid]) v.plans[pid] = clone(st.plans[pid]); // plans are private
    if (v.card && !over) v.card = redact({ kind: 'card', card: v.card }, pid, hide).card;
    return v;
  }
  function redact(f, pid, hide) {
    const g = f;
    if (g.kind === 'card') { g.card = Object.assign({}, g.card, { swarms: undefined, hits: g.card.hits.map(h => hide(h.pl) ? Object.assign({ pl: h.pl, hidden: true }, h.add != null ? { add: null } : {}, h.hive ? { hive: null } : {}) : h) }); }
    if ((g.kind === 'ground') && hide(g.pl) && g.pid !== pid) { g.before = Object.assign({}, g.before, { bugs: null, hive: null }); g.after = Object.assign({}, g.after, { bugs: null, hive: null }); g.rounds = g.rounds.map(r => Object.assign({}, r, { left: Object.assign({}, r.left, { bugs: null, hive: null }) })); }
    if (g.kind === 'stir' && hide(g.pl)) g.n = null;
    if ((g.kind === 'collect' || g.kind === 'sell') && g.pid !== pid) { g.ore = null; g.from = null; g.cargo = null; g.credits = null; }
    if (g.kind === 'space' && g.res && g.pid !== pid && g.def !== pid) g.res = Object.assign({}, g.res, { loot: null });
    return g;
  }

  const LF = { newGame, legal, check, apply, actor, view, waitingLegal, nextStation, turnVersion, wealth, swarmIndex, traitorBar, escalation, reach, dist, refuelQuote, repairQuote, crew, shipCount, liftCap, trooperPower, airSupport, myBaseIn, hasYard, defCount, planetsIn, isGround, sumShips, unitsOfWorld,
    PRESETS, SHIPS, SHIP_KEYS, SOFT, STATION, DEFS, DEF_KEYS, MAX_DEFS, BASE, CAPS, UPG, FUEL, HIT, STANCES, AIMS, ORDERS, BOUNTY, HIVE_HP, HIVE_ATK, REBUILD, STOCK_CAP, START_CREDITS, OUTBREAK_MAX, SURGES, CARDS, obMax, neighbours, baseLive, rate, HIT_BUGS, level: q => (q.bugs == null ? null : q.bugs <= 0 ? 0 : q.bugs <= 4 ? 1 : q.bugs <= 8 ? 2 : 3), PERSONAS, PERSONA_KEYS, HOUSES, KIND_NAME, genMap, mulberry };
  if (typeof module !== 'undefined' && module.exports) module.exports = LF; else root.LF = LF;
})(typeof window !== 'undefined' ? window : globalThis);
