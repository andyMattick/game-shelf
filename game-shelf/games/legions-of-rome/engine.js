/* Legions of Rome: rules and bots (pure JS, no DOM). A remake of the 1984 Gamemaster game of Roman civil war.
 * Each player is a Caesar with six generals. Leaders move, combat units fight: infantry, cavalry and catapults only
 * move with a leader (a legion). Provinces pay tribute (plus 5 a city); talents buy units, galleys, cities and
 * fortifications, and prices double and triple once anyone's tribute passes 100 and 200 (inflation). Capture a Caesar
 * and that player is out: you take everything they had. Last Caesar standing wins.
 * Turn: 1 move legions and galleys, 2 battles, 3 conquests, 4 collect tribute, 5 buy and place, end.
 * Options (the "updates"): big battles (every unit rolls), rich start, no inflation, and how the war ends: the last
 * Caesar standing, or a war of N years (4 rounds a year) scored in victory points (points(), VP), where capturing every
 * rival Caesar still wins outright. arena is presentation only (the battle arena view); the rules ignore it. */
(function (root) {
  'use strict';
  const LRMap = root.LRMap || (typeof require !== 'undefined' ? require('./map.js') : null);
  const M = LRMap.build();
  const P = M.provinces, SEA = M.seas;
  const COLORS = [
    { name: 'Purple', hex: '#7b3fa0' }, { name: 'Crimson', hex: '#b8262e' }, { name: 'Gold', hex: '#d39b1e' },
    { name: 'Blue', hex: '#2f63b8' }, { name: 'Green', hex: '#2f8a4c' }, { name: 'Bronze', hex: '#8a5a2b' }
  ];
  const BASE = { i: 10, c: 25, k: 40, galley: 25, city: 30, fort: 25, gen: 60 };
  const NAME = { i: 'infantry', c: 'cavalry', k: 'catapult', galley: 'galley', city: 'city', fort: 'fortification', gen: 'general' };
  const HIT = { i: 4, c: 5, k: 6, g: 3 };      // the roll needed to hit each kind of target, before advantage
  const WORTH = { i: 1, c: 2.4, k: 4, g: 1 };
  const LEGION = 7;                          // a leader leads at most 7 units: one legion
  const MAX_ROUNDS = 60;                      // a safety net: the richest empire takes it
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const WEATHER = { snow: 'Snow', mud: 'Mud', sand: 'Sandstorm', storm: 'Storm' };
  const DESERT = ['Egyptus', 'Arabia', 'Marmarica', 'Cyrenaica', 'Tripolitania', 'Judaea', 'Mesopotamia'];
  const HIGH = ['Raetia', 'Noricum', 'Armenia', 'Cappadocia', 'Dacia', 'Galatia', 'Pontus', 'Dalmatia', 'Moesia', 'Pannonia', 'Germania', 'Britannia', 'Belgica', 'Lugdunensis', 'Cisalpina', 'Macedonia', 'Thracia']

  // ---------- bot personalities ----------
  // ratio: how much stronger they want to be before attacking; guard: home garrison; buy: unit mix; city/fort/galley:
  // building appetite; peace: how often they offer treaties; accept: how readily they sign; breaks: oathbreaker
  const PERSONAS = {
    conqueror: { name: 'Severus', title: 'the Conqueror', blurb: 'Attacks early and often. Rarely talks peace.', ratio: 1.12, guard: 0.7, buy: { i: 5, c: 2, k: 2 }, city: 0.4, fort: 0.3, galley: 1, peace: 0, accept: 0.15, neutral: 1, home: 1.4, caesar: 1.3, sea: 1 },
    builder: { name: 'Hadrian', title: 'the Builder', blurb: 'Founds cities, paves roads and raises walls. Glad to sign peace.', ratio: 1.55, guard: 1.3, buy: { i: 5, c: 1, k: 1 }, city: 2.4, fort: 1.6, galley: 1, peace: 0.6, accept: 0.9, neutral: 1.3, home: 1, caesar: 1, sea: 1 },
    navigator: { name: 'Agrippa', title: 'the Navigator', blurb: 'Launches galleys early, takes the islands and strikes from the sea.', ratio: 1.3, guard: 1, buy: { i: 5, c: 1, k: 1 }, city: 0.8, fort: 0.6, galley: 3, peace: 0.3, accept: 0.6, neutral: 1.4, home: 1, caesar: 1, sea: 3 },
    just: { name: 'Cato', title: 'the Just', blurb: 'Offers peace, keeps every oath, and hunts down oathbreakers.', ratio: 1.35, guard: 1.1, buy: { i: 5, c: 1, k: 2 }, city: 1, fort: 1, galley: 1, peace: 1, accept: 1, neutral: 1.1, home: 1, caesar: 1, sea: 1, avenger: true },
    serpent: { name: 'Brutus', title: 'the Serpent', blurb: 'Signs every treaty, then breaks it at the worst moment for you.', ratio: 1.25, guard: 0.9, buy: { i: 5, c: 2, k: 1 }, city: 0.8, fort: 0.6, galley: 1, peace: 1, accept: 1, neutral: 1, home: 1.3, caesar: 1.5, sea: 1, traitor: true },
    wall: { name: 'Fabius', title: 'the Wall', blurb: 'Walls, catapults and a huge home guard. Slow to move, deadly up close.', ratio: 1.65, guard: 2.2, buy: { i: 4, c: 0, k: 3 }, city: 1, fort: 2.5, galley: 0.5, peace: 0.5, accept: 0.85, neutral: 0.9, home: 1, caesar: 1, sea: 0.7 },
    vulture: { name: 'Sulla', title: 'the Vulture', blurb: 'Preys on the weakest Caesar and hunts lone generals.', ratio: 1.2, guard: 0.9, buy: { i: 5, c: 2, k: 1 }, city: 0.6, fort: 0.5, galley: 1, peace: 0.2, accept: 0.4, neutral: 0.8, home: 1.2, caesar: 2.5, sea: 1, prey: true },
    horselord: { name: 'Vercingetorix', title: 'the Horselord', blurb: 'Fast cavalry raids deep into empty land.', ratio: 1.4, guard: 0.8, buy: { i: 2, c: 5, k: 0 }, city: 0.6, fort: 0.4, galley: 0.5, peace: 0.3, accept: 0.5, neutral: 1.7, home: 1, caesar: 1.2, sea: 0.8, raider: true }
  };
  // the last year of a war of N years: push = how much slimmer the odds they'll attack at; build = appetite for buying points
  const LATE = { conqueror: [0.35, 0.5], builder: [0.05, 1.6], navigator: [0.15, 1.1], just: [0.15, 1], serpent: [0.3, 0.8], wall: [0, 1.5], vulture: [0.35, 0.6], horselord: [0.25, 0.7] };
  for (const k in LATE) { PERSONAS[k].push = LATE[k][0]; PERSONAS[k].build = LATE[k][1]; }
  const PERSONA_KEYS = Object.keys(PERSONAS);
  const BALANCED = { ratio: 1.3, guard: 1, buy: { i: 5, c: 2, k: 1 }, city: 1, fort: 1, galley: 1, peace: 0.4, accept: 0.6, neutral: 1, home: 1, caesar: 1, sea: 1, push: 0.2, build: 1 };
  const persona = (st, pid) => PERSONAS[st.players[pid].persona] || BALANCED;
  // steady per-turn "random" numbers for bots, so a bot's choice never touches the game's dice
  const whim = (st, pid, k) => { let h = (st.round * 7919 + pid * 104729 + (k || 0) * 1299709 + st.gid) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---------- rng ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  const clone = s => JSON.parse(JSON.stringify(s));

  // ---------- setup ----------
  function newGame(opts) {
    const list = (opts.players || []).slice(0, 6);
    if (list.length < 2) throw new Error('Need at least 2 players.');
    const n = list.length;
    const o = Object.assign({ bigBattles: false, richStart: false, noInflation: false, roundLimit: 0, weather: true, arena: true }, opts.options || {});
    // how the war ends: years (a war of N years, scored in points) replaces the old roundLimit "short war"
    o.years = o.years != null ? Math.max(0, Math.min(20, o.years | 0)) : o.roundLimit ? Math.ceil(o.roundLimit / 4) : 0;
    o.roundLimit = o.years * 4;
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'play', step: 'move', round: 1, turn: 0, oi: 0, order: [],
      opts: o, inflation: 1, pendInfl: 0, players: [], own: P.map(() => -1), city: P.map(() => 0), fort: P.map(() => 0), roads: [], army: P.map(() => ({})),
      leaders: [], galleys: [], battles: [], battle: null, treaties: [], offers: [], oath: {}, weather: { season: 0, land: {}, sea: {} }, log: [], fx: { seq: 0 }, fxq: [], winner: null };
    st.gid = st.seed;
    // homes, in clockwise turn order; colours follow the home so a seat always looks the same
    const homes = M.HOMES_BY_N[n].slice().sort((a, b) => M.HOME_ORDER.indexOf(a) - M.HOME_ORDER.indexOf(b));
    list.forEach((p, i) => {
      const home = M.byName[homes[i]], col = M.HOME_ORDER.indexOf(homes[i]);
      st.players.push({ id: i, name: String(p.name || 'Caesar ' + (i + 1)).slice(0, 24), cid: p.cid || null, bot: !!p.bot, persona: p.bot ? (PERSONAS[p.persona] ? p.persona : null) : null, color: col, home, gold: o.richStart ? 100 : 0, out: false, income: 0 });
      st.own[home] = i; st.city[home] = 1; st.fort[home] = 1;
      st.leaders.push({ id: st.leaders.length, pid: i, color: col, kind: 'caesar', loc: home, moved: false, alive: true, u: Z() });
      for (let g = 0; g < 6; g++) st.leaders.push({ id: st.leaders.length, pid: i, color: col, kind: 'general', loc: home, moved: false, alive: true, u: Z() });
      addUnits(st, home, i, { i: o.richStart ? 6 : 4, c: o.richStart ? 1 : 0, k: 0 }, false);
      st.order.push(i);
    });
    // bots without a personality get a different one each (in a seeded order)
    const free = PERSONA_KEYS.filter(k => !st.players.some(p => p.persona === k));
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = free.shift() || PERSONA_KEYS[p.id % PERSONA_KEYS.length]; });
    st.players.forEach(p => (p.income = income(st, p.id)));
    st.turn = st.order[0];
    rollWeather(st);
    log(st, `Ave! ${n} Caesars march for the throne. ${st.players[st.turn].name} moves first.`);
    if (o.simul) simStart(st); // simultaneous orders (an option): everyone acts at once
    return st;
  }

  // ---------- weather: each round is a season; storms close seas, snow/mud/sand slow legions ----------
  function rollWeather(st) {
    const season = (st.round - 1) % 4, W = { season, round: st.round, land: {}, sea: {} };
    if (st.opts.weather) {
      const pick = arr => arr[Math.floor(rand(st) * arr.length)];
      // storms at sea: one in summer, two in spring and autumn, three in winter; each may spread to a neighbour
      const nStorm = [2, 1, 2, 3][season];
      for (let k = 0; k < nStorm; k++) { const z = pick(SEA.map(x => x.id)); W.sea[z] = 'storm'; if (rand(st) < 0.5) W.sea[pick(SEA[z].adj)] = 'storm'; }
      // winter snow in the high and northern provinces
      if (season === 3) for (const p of P) if (HIGH.includes(p.name) && rand(st) < 0.6) W.land[p.id] = 'snow';
      // rain fronts turn the roads to mud in spring and autumn
      if (season === 0 || season === 2) for (let k = 0; k < 2; k++) { const c = pick(P.filter(p => !DESERT.includes(p.name))); W.land[c.id] = 'mud'; for (const q of c.adj) if (!DESERT.includes(P[q].name) && rand(st) < 0.5) W.land[q] = 'mud'; }
      // summer sandstorms over the desert
      if (season === 1) { const c = pick(P.filter(p => DESERT.includes(p.name))); W.land[c.id] = 'sand'; for (const q of c.adj) if (DESERT.includes(P[q].name) && rand(st) < 0.6) W.land[q] = 'sand'; }
    }
    st.weather = W;
    const bad = Object.keys(W.land).length + Object.keys(W.sea).length;
    fx(st, 'weather', { season, round: st.round });
    log(st, `${['🌱', '☀️', '🍂', '❄️'][season]} ${SEASONS[season]} of year ${Math.floor((st.round - 1) / 4) + 1}.${bad ? ' ' + weatherNews(st) : ' Fair weather everywhere.'}`);
  }
  function weatherNews(st) {
    const W = st.weather, out = [];
    const seas = Object.keys(W.sea).map(z => SEA[z].name); if (seas.length) out.push(`Storms in ${seas.join(', ')}.`);
    for (const kind of ['snow', 'mud', 'sand']) { const ps = Object.keys(W.land).filter(p => W.land[p] === kind).map(p => P[p].name); if (ps.length) out.push(`${WEATHER[kind]} in ${ps.join(', ')}.`); }
    return out.join(' ');
  }
  const rough = (st, p) => !!(st.weather && st.weather.land[p]);
  const stormy = (st, z) => !!(st.weather && st.weather.sea[z]);

  // ---------- treaties: peace pacts, and a harsh price for breaking one ----------
  const OATH_ROUNDS = 8;
  const atPeace = (st, a, b) => (st.treaties || []).some(t => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  const oathbreaker = (st, pid) => !!(st.oath && st.oath[pid] >= st.round);
  // would this move or sail strike a treaty partner? (marching into their land or army, or into their galleys)
  function breachOf(st, pid, a) {
    if (a.t === 'move') { const foes = new Set(presentPids(st, a.to).filter(q => q !== pid)); if (st.own[a.to] >= 0 && st.own[a.to] !== pid) foes.add(st.own[a.to]); return [...foes].find(q => atPeace(st, pid, q)); }
    if (a.t === 'sail') return galleysAt(st, a.to).map(g => g.pid).find(q => q !== pid && atPeace(st, pid, q));
    return undefined;
  }
  function breakTreaty(st, pid, victim) {
    const B = st.players[pid], V = st.players[victim];
    st.treaties = st.treaties.filter(t => !((t.a === pid && t.b === victim) || (t.a === victim && t.b === pid)));
    const gold = B.gold; B.gold = 0; V.gold += gold;
    st.oath[pid] = st.round + OATH_ROUNDS - 1;
    st.offers = st.offers.filter(o => o.from !== pid && o.to !== pid);
    fx(st, 'treachery', { pid, victim, gold });
    log(st, `🗡️ Treachery! ${B.name} breaks the peace with ${V.name}. The Senate hands all ${gold} talents of ${B.name}'s treasury to ${V.name}, and brands ${B.name} an oathbreaker for two years: tribute halved, every enemy fights them at +1, and no treaties.`, pid, true);
  }
  // a bot agrees to peace with someone stronger, or when the two have no quarrel at the border
  function botAccepts(st, from, to) {
    if (oathbreaker(st, from)) return false;
    const me = persona(st, to);
    if (me.accept >= 1) return true;
    const power = pid => income(st, pid) + st.army.reduce((s, row) => s + (row[pid] ? count(row[pid]) * 5 : 0), 0);
    const border = P.some(p => st.own[p.id] === to && p.adj.some(q => st.own[q] === from));
    const fear = power(from) / Math.max(1, power(to));
    return whim(st, to, from + 50) < me.accept * (fear > 1.2 ? 1.6 : 1) * (border ? 1 : 1.4);
  }

  // ---------- helpers ----------
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 120) st.log.shift(); }
  const defined = o => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }; // plain JSON: no undefined fields in effect records
  function fx(st, kind, data) { st.fx = defined(Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {})); st.fxq = (st.fxq || []).concat([st.fx]).slice(-60); }
  const A = (st, p, pid) => st.army[p][pid] || null;
  function units(st, p, pid) { const a = A(st, p, pid); return a ? { i: a.i, c: a.c, k: a.k } : { i: 0, c: 0, k: 0 }; }
  function fresh(st, p, pid) { const a = A(st, p, pid); return a ? { i: a.i - a.ti, c: a.c - a.tc, k: a.k - a.tk } : { i: 0, c: 0, k: 0 }; }
  const count = u => u.i + u.c + u.k;
  const Z = () => ({ i: 0, c: 0, k: 0 }), TY = ['i', 'c', 'k'];
  // ---------- attached armies ----------
  /* Each leader keeps the troops attached to him (L.u, at most LEGION). What is left in a province is its pool of
   * unattached troops: they hold the ground but can't march until a leader takes them. */
  function attached(st, p, pid, skip) { const s = Z(); for (const l of leadersAt(st, p, pid)) if (l !== skip && l.u) TY.forEach(t => s[t] += l.u[t]); return s; }
  function pool(st, p, pid) { const t = units(st, p, pid), a = attached(st, p, pid); return { i: Math.max(0, t.i - a.i), c: Math.max(0, t.c - a.c), k: Math.max(0, t.k - a.k) }; }
  // keep every leader's army inside what is really there (losses come out of the pool first)
  function normalize(st) {
    for (const l of st.leaders) {
      if (!l.u) l.u = Z();
      if (!l.alive) { l.u = Z(); continue; }
    }
    const seen = new Set();
    for (const l of st.leaders) {
      if (!l.alive) continue; const key = l.loc + ':' + l.pid; if (seen.has(key)) continue; seen.add(key);
      const tot = units(st, l.loc, l.pid), ls = leadersAt(st, l.loc, l.pid).sort((a, b) => (a.moved - b.moved) || (b.id - a.id));
      for (const t of TY) {
        let over = ls.reduce((s, x) => s + x.u[t], 0) - tot[t];
        for (const x of ls) { if (over <= 0) break; const d = Math.min(over, x.u[t]); x.u[t] -= d; over -= d; }
      }
    }
  }
  function addUnits(st, p, pid, u, tired) {
    if (!u.i && !u.c && !u.k) return;
    const a = st.army[p][pid] || (st.army[p][pid] = { i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 });
    a.i += u.i; a.c += u.c; a.k += u.k;
    if (tired) { a.ti += u.i; a.tc += u.c; a.tk += u.k; }
  }
  function takeUnits(st, p, pid, u) {
    const a = st.army[p][pid]; if (!a) return;
    a.i -= u.i; a.c -= u.c; a.k -= u.k;
    a.ti = Math.min(a.ti, a.i); a.tc = Math.min(a.tc, a.c); a.tk = Math.min(a.tk, a.k);
    if (!a.i && !a.c && !a.k) delete st.army[p][pid];
  }
  const leadersAt = (st, p, pid) => st.leaders.filter(l => l.alive && l.loc === p && (pid == null || l.pid === pid));
  const presentPids = (st, p) => { const s = new Set(Object.keys(st.army[p]).filter(k => { const a = st.army[p][k]; return a.i + a.c + a.k > 0; }).map(Number)); leadersAt(st, p).forEach(l => s.add(l.pid)); return [...s]; };
  const galleysAt = (st, z, pid) => st.galleys.filter(g => g.alive && g.sea === z && (pid == null || g.pid === pid));
  const ownsHome = (st, pid) => st.own[st.players[pid].home] === pid;
  const caesarOf = (st, pid) => st.leaders.find(l => l.kind === 'caesar' && l.alive && l.pid === pid) || null;
  function income(st, pid) { let s = 0; for (let p = 0; p < P.length; p++) if (st.own[p] === pid) s += P[p].value + (st.city[p] ? 5 : 0); return s; }
  const price = (st, item) => BASE[item] * (st.opts.noInflation ? 1 : st.inflation);
  const enemyHere = (st, p, pid) => presentPids(st, p).some(q => q !== pid);
  const isRoad = (st, a, b, pid) => st.roads.some(r => r.pid === pid && ((r.a === a && r.b === b) || (r.a === b && r.b === a)));

  // ---------- movement ----------
  /* Where leader L can take the units u this turn. Returns Map dest -> { path:[{p}|{s}], mode:'land'|'road'|'sea', galley }.
   * Legions with infantry or catapults move 1; cavalry-only legions and lone leaders move 2. Along your own roads a
   * legion can go any distance. With one of your galleys in a sea next to it, a legion can sail up to two seas and land. */
  function reach(st, lid, u) {
    const L = st.leaders[lid], pid = L.pid, out = new Map();
    if (!L.alive || L.moved || st.step !== 'move' || st.turn !== pid) return out;
    const from = L.loc, n = count(u), slow = u.i > 0 || u.k > 0 || rough(st, from), steps = slow ? 1 : 2;
    // a lone leader may only go where nobody else is (it can't fight or take land)
    const okEnter = q => n > 0 ? true : !enemyHere(st, q, pid) && (st.own[q] === pid || st.own[q] === -1);
    const stopAt = q => enemyHere(st, q, pid) || (st.own[q] !== pid && st.own[q] !== -1); // enemy pieces or enemy land: the march ends
    // by land
    let frontier = [{ p: from, path: [] }]; const seen = new Set([from]);
    for (let k = 0; k < steps; k++) {
      const next = [];
      for (const f of frontier) for (const q of P[f.p].adj) {
        if (seen.has(q) || !okEnter(q)) continue; seen.add(q);
        const path = f.path.concat([{ p: q }]);
        out.set(q, { path, mode: 'land' });
        if (!stopAt(q) && !rough(st, q)) next.push({ p: q, path });
      }
      frontier = next;
    }
    // by road: any distance between your road-linked cities
    if (st.city[from] && st.own[from] === pid) {
      const q = [from], s2 = new Set([from]);
      while (q.length) { const a = q.shift(); for (const r of st.roads) { if (r.pid !== pid) continue; const b = r.a === a ? r.b : r.b === a ? r.a : -1; if (b < 0 || s2.has(b) || st.own[b] !== pid) continue; s2.add(b); q.push(b); if (!out.has(b) && okEnter(b)) out.set(b, { path: [{ p: b }], mode: 'road' }); } }
    }
    // by sea, with a galley
    if (P[from].coastal) for (const z1 of P[from].seas) {
      const g = galleysAt(st, z1, pid).find(x => !x.moved); if (!g) continue;
      if (galleysAt(st, z1).some(x => x.pid !== pid) || stormy(st, z1)) continue;
      const routes = [[z1]].concat(SEA[z1].adj.filter(z2 => !stormy(st, z2) && !galleysAt(st, z2).some(x => x.pid !== pid)).map(z2 => [z1, z2]));
      for (const zs of routes) for (const q of SEA[zs[zs.length - 1]].coast) {
        if (q === from || !okEnter(q)) continue;
        const prev = out.get(q);
        if (!prev || (prev.mode === 'sea' && prev.path.length > zs.length + 1)) out.set(q, { path: zs.map(s => ({ s })).concat([{ p: q }]), mode: 'sea', galley: g.id });
      }
    }
    return out;
  }
  /* Planning ahead (Andy, Dec 4, 2026): where leader lid could march with u if it were his Caesar's march right now, so a
   * waiting player can line up next turn's marches while the others move. Not an action and not in the state: it reads
   * a projection of the board (that Caesar on turn, his leaders and galleys rested) and changes nothing. Planned marches
   * are sent as ordinary 'move' actions on that player's own turn, each checked by check() then, and played out as usual. */
  function planReach(st, lid, u) {
    const L = st.leaders[lid]; if (!L || !L.alive || st.phase !== 'play' || st.players[L.pid].out) return new Map();
    if (st.turn === L.pid && st.step === 'move') return reach(st, lid, u);
    const s = Object.assign({}, st, { turn: L.pid, step: 'move', leaders: st.leaders.map(x => (x.pid === L.pid && x.alive ? Object.assign({}, x, { moved: false }) : x)), galleys: st.galleys.map(g => (g.pid === L.pid && g.alive ? Object.assign({}, g, { moved: false }) : g)) });
    return reach(s, lid, u);
  }
  const turnV = st => st.v - (st.ov || 0);
  // will troops be left behind without a leader (or the walls of their own city)? They may stay, but can't march and fight at -1
  function canLeave(st, from, pid, lid, u) {
    const left = units(st, from, pid), rest = count(left) - count(u);
    if (rest <= 0) return true;
    if (st.fort[from] && st.own[from] === pid) return true;
    return leadersAt(st, from, pid).some(l => l.id !== lid);
  }
  // where a galley can sail on its own (up to 2 seas; it must stop on entering a sea with enemy galleys)
  function sailReach(st, gid) {
    const g = st.galleys[gid], out = new Map();
    if (!g || !g.alive || g.moved || st.turn !== g.pid || st.step !== 'move') return out;
    for (const z1 of SEA[g.sea].adj) {
      if (stormy(st, z1)) continue;
      out.set(z1, [z1]);
      if (galleysAt(st, z1).some(x => x.pid !== g.pid)) continue;
      for (const z2 of SEA[z1].adj) if (z2 !== g.sea && !out.has(z2) && !stormy(st, z2)) out.set(z2, [z1, z2]);
    }
    return out;
  }

  // ---------- legal actions ----------
  function check(st, pid, a) {
    if (st.phase !== 'play') return 'The war is over.';
    if (st.opts.simul) return checkSim(st, pid, a); // simultaneous orders: its own rules (checkSim)
    if (a && a.t === 'answer') { const o = (st.offers || []).find(x => x.from === a.from && x.to === pid); return o ? null : 'There is no offer to answer.'; }
    /* Less waiting (Andy, Dec 4, 2026: "consolidating the amount of time when 1 person is moving and everyone else is
     * watching"). Two named actions a player may send while someone else is on turn. Each touches only the sender's own
     * things (or a treaty between two players who are both waiting), so it can't change what the player on turn can do
     * or see, and it never moves the turn on. Anything else out of turn is still "It is not your turn."
     * early: muster your own camps at any point of someone else's turn (first allowed only while they buy): which of your
     *   leaders leads which of your troops only matters when you march, and battles count every soldier in the province.
     *   Not in a province where a battle is being fought or waits to be fought.
     * envoyOut: send peace envoys while you wait, to a rival who is also waiting (never to the player on turn, whose
     *   options a treaty would change), with no prisoners in the terms (a freed general would appear on the board). */
    const waiting = !!(a && pid !== st.turn && st.players[pid] && !st.players[pid].out);
    const early = waiting && a.t === 'muster';
    const envoyOut = waiting && a.t === 'propose';
    if (pid !== st.turn && !early && !envoyOut) return 'It is not your turn.';
    if (!a || !a.t) return 'No action.';
    if (a.t === 'propose') {
      if (envoyOut) {
        if (a.to === st.turn) return `Envoys reach ${st.players[st.turn].name} after their turn.`;
        if ((a.kind || 'peace') !== 'peace') return 'Deals for generals are made on your own turn.';
        if ((a.free || []).length || (a.back || []).length) return 'Peace with prisoners is made on your own turn.';
      } else if (st.step !== 'move' && st.step !== 'buy') return 'Envoys travel when you march or buy.';
      const T = st.players[a.to]; if (!T || T.out || a.to === pid) return 'Pick a rival Caesar.';
      if (st.offers.some(o => (o.from === pid && o.to === a.to) || (o.from === a.to && o.to === pid))) return 'An offer is already waiting.';
      const kind = a.kind || 'peace', envoyKey = pid + ':' + a.to + (kind === 'peace' ? '' : ':' + kind);
      if (st.envoy && st.envoy[envoyKey] === st.round) return 'Your envoys already went there this round.';
      if (kind === 'ransom' || kind === 'buygen') { // talents for a general: one of yours they hold, or one of theirs
        const L = st.leaders[a.leader], g = a.gold;
        if (!Number.isInteger(g) || g < 1) return 'Offer some talents.';
        if (g > st.players[pid].gold) return 'You don\'t have that many talents.';
        if (kind === 'ransom') { if (!L || L.alive || L.pid !== pid || L.held !== a.to) return 'They don\'t hold that general.'; }
        else { if (!L || !L.alive || L.pid !== a.to || L.kind !== 'general') return 'Pick one of their generals.'; if (genCount(st, pid) >= GEN_CAP) return `You already have ${GEN_CAP} generals.`; if (genCount(st, a.to) <= 1) return 'They have only one general left.'; }
        return null;
      }
      if (kind !== 'peace') return 'Unknown offer.';
      if (oathbreaker(st, pid)) return 'Nobody will sign a treaty with an oathbreaker.';
      if (atPeace(st, pid, a.to)) return 'You are already at peace.';
      if (a.years !== 1 && a.years !== 2) return 'Peace for one year or two.';
      // treaty terms: prisoners you free (theirs, held by you) and prisoners you ask back (yours, held by them)
      for (const id of a.free || []) { const L = st.leaders[id]; if (!L || L.alive || L.held !== pid || L.pid !== a.to) return 'You can only free their generals that you hold.'; }
      for (const id of a.back || []) { const L = st.leaders[id]; if (!L || L.alive || L.held !== a.to || L.pid !== pid) return 'You can only ask back your generals that they hold.'; }
      return null;
    }
    const step = st.step;
    if (a.t === 'move') {
      if (step !== 'move') return 'Moving is over for this turn.';
      const L = st.leaders[a.leader]; if (!L || L.pid !== pid || !L.alive) return 'Pick one of your leaders.';
      if (L.moved) return 'That leader already moved this turn.';
      const u = a.i == null && a.c == null && a.k == null ? Object.assign(Z(), L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, f = fresh(st, L.loc, pid);
      if (u.i < 0 || u.c < 0 || u.k < 0 || u.i > f.i || u.c > f.c || u.k > f.k) return 'Those units are not free to move.';
      if (count(u) > LEGION) return `A leader leads one legion: at most ${LEGION} units.`;
      return reach(st, L.id, u).has(a.to) ? null : 'That legion can\'t get there this turn.';
    }
    if (a.t === 'assign') {
      if (step !== 'move') return 'Armies are mustered while you march.';
      const L = st.leaders[a.leader]; if (!L || L.pid !== pid || !L.alive) return 'Pick one of your leaders.';
      if (L.moved) return 'That leader already marched this turn.';
      const u = { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, tot = units(st, L.loc, pid), oth = attached(st, L.loc, pid, L);
      if (TY.some(t => u[t] < 0 || u[t] > tot[t] - oth[t])) return 'Those troops are not in the camp, or march with another leader.';
      if (count(u) > LEGION) return `A leader leads one legion: at most ${LEGION} units.`;
      return null;
    }
    if (a.t === 'muster') {
      if (step !== 'move' && !early) return 'Armies are mustered while you march (or while someone else is on turn).';
      const p = a.at, arm = a.armies || {}; if (!P[p]) return 'Pick a province.';
      if (early && step === 'battle' && ((st.battle && !st.battle.sea && st.battle.at === p) || (st.battles || []).some(b => !b.sea && b.at === p))) return `A battle is being fought in ${P[p].name}: muster there after it.`;
      const ls = leadersAt(st, p, pid), tot = units(st, p, pid), sum = Z();
      for (const id of Object.keys(arm)) { const L = st.leaders[id]; if (!L || !ls.includes(L)) return 'That leader is not in this camp.'; if (L.moved) return 'That leader already marched this turn.'; const u = arm[id]; if (TY.some(t => (u[t] | 0) < 0)) return 'Bad numbers.'; if (count({ i: u.i | 0, c: u.c | 0, k: u.k | 0 }) > LEGION) return `A leader leads one legion: at most ${LEGION} units.`; }
      for (const L of ls) { const u = arm[L.id] || L.u || Z(); TY.forEach(t => sum[t] += u[t] | 0); }
      return TY.some(t => sum[t] > tot[t]) ? 'There are not that many troops in the camp.' : null;
    }
    if (a.t === 'sail') { if (step !== 'move') return 'Moving is over for this turn.'; const g = st.galleys[a.galley]; if (!g || g.pid !== pid) return 'Pick one of your galleys.'; return sailReach(st, a.galley).has(a.to) ? null : 'That galley can\'t get there.'; }
    if (a.t === 'endMove') return step === 'move' ? null : 'Not now.';
    if (a.t === 'fight') return step === 'battle' && st.battle ? null : 'No battle to fight.';
    if (a.t === 'retreat') { if (step !== 'battle' || !st.battle || st.battle.sea) return 'You can\'t retreat now.'; if (!st.battle.fired) return 'Fight at least one round first.'; return retreatTo(st).includes(a.to) ? null : 'You can only fall back to a province you hold next door.'; }
    if (a.t === 'buy') {
      if (step !== 'buy') return 'You buy after collecting tribute.';
      if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
      const item = a.item; if (!BASE[item]) return 'Unknown item.';
      const n = a.n == null ? 1 : a.n; // troops can be bought several at a time (Andy, Dec 2026)
      if (!(Number.isInteger(n) && n >= 1 && n <= 50)) return 'Buy from 1 to 50 at a time.';
      if (n > 1 && !(item === 'i' || item === 'c' || item === 'k')) return 'Only troops are bought several at a time.';
      if (st.players[pid].gold < price(st, item) * n) return n > 1 ? `Not enough talents for ${n}.` : 'Not enough talents.';
      if (item === 'gen' && genCount(st, pid) >= GEN_CAP) return `You already have ${GEN_CAP} generals.`;
      if (a.to != null) { // new troops can join a leader at home straight away (Andy, Dec 2026: "so you can muster less")
        if (!(item === 'i' || item === 'c' || item === 'k')) return 'Only troops join a leader.';
        const L = st.leaders[a.to]; if (!L || L.pid !== pid || !L.alive || L.loc !== st.players[pid].home) return 'That leader is not at home.';
      }
      if (item === 'galley') { const home = st.players[pid].home; if (!P[home].seas.includes(a.at)) return 'Galleys are launched into a sea next to your home.'; if (galleysAt(st, a.at).some(g => g.pid !== pid)) return 'Enemy galleys hold that sea.'; return null; }
      if (item === 'city') return st.own[a.at] === pid && !st.city[a.at] ? null : 'Build a city in a province you hold that has none.';
      if (item === 'fort') return st.own[a.at] === pid && st.city[a.at] && !st.fort[a.at] ? null : 'Fortify one of your cities.';
      return null;
    }
    if (a.t === 'merc') {
      if (step !== 'buy') return 'Mercenaries are hired when you buy.';
      const m = mercMarket(st).find(x => x.id === a.band); if (!m) return 'That band is not for hire this round.';
      if (st.players[pid].gold < mercPrice(st, pid, m)) return 'Not enough talents.';
      const hp = mercHome(m), owner = st.own[hp.id];
      if (owner !== pid && owner >= 0 && atPeace(st, pid, owner)) return `You are at peace with ${st.players[owner].name}: no guerrillas in ${hp.name}.`;
      // guerrillas rise only where nobody else's troops stand guard (a garrison would have to fight them at once)
      if (presentPids(st, hp.id).some(q => q !== pid && count(units(st, hp.id, q)))) return owner === pid ? `Enemy troops are in ${hp.name}: drive them out first.` : `${hp.name} is guarded: guerrillas can only rise where no one else has troops.`;
      return null;
    }
    if (a.t === 'road') {
      if (step !== 'buy') return 'Roads are laid when you buy.';
      const x = a.a, y = a.b;
      if (!P[x] || !P[y] || !P[x].adj.includes(y)) return 'Roads join neighbouring provinces.';
      if (st.own[x] !== pid || st.own[y] !== pid || !st.city[x] || !st.city[y]) return 'Roads join two of your cities.';
      if (isRoad(st, x, y, pid)) return 'There is already a road.';
      return null;
    }
    // promote (Andy, Dec 5, 2026): pay a general's price to make one infantry a general where your troops have no leader
    if (a.t === 'promote') return step === 'buy' ? canPromote(st, pid, a.at) : 'Promote a soldier while you buy.';
    if (a.t === 'endTurn') return step === 'buy' ? null : 'Finish moving and fighting first.';
    return 'Unknown action.';
  }
  const isLegal = (st, pid, a) => !check(st, pid, a);

  function apply(state, pid, a) { const st = apply0(state, pid, a); normalize(st); return st; }
  function apply0(state, pid, a) {
    const err = check(state, pid, a); if (err) throw new Error(err);
    if (state.opts.simul) return applySim(clone(state), pid, a);
    const st = clone(state); st.v++;
    // actions sent while someone else is on turn (answers, early musters, envoys) are counted apart: st.v - st.ov is the
    // version of the turn itself, which they never change (the bots' per-action whims and the online retry use it)
    if (pid !== st.turn) st.ov = (st.ov || 0) + 1;
    const me = st.players[pid];
    if (a.t === 'propose') {
      const T = st.players[a.to], kind = a.kind || 'peace';
      st.envoy = st.envoy || {}; st.envoy[pid + ':' + a.to + (kind === 'peace' ? '' : ':' + kind)] = st.round;
      const o = kind === 'peace' ? { from: pid, to: a.to, years: a.years, round: st.round } : { kind, from: pid, to: a.to, leader: a.leader, gold: a.gold, round: st.round };
      if (kind === 'peace' && (a.free || []).length) o.free = a.free.slice();
      if (kind === 'peace' && (a.back || []).length) o.back = a.back.slice();
      log(st, `🕊️ ${me.name} sends envoys to ${T.name}, ${offerText(st, o)}.`, pid);
      if (T.bot) answer(st, o, botAnswers(st, o));
      else { st.offers.push(o); fx(st, 'offer', Object.assign({}, o)); }
      return st;
    }
    if (a.t === 'answer') { const o = st.offers.find(x => x.from === a.from && x.to === pid); st.offers = st.offers.filter(x => x !== o); answer(st, o, !!a.yes); return st; }
    { const v = breachOf(st, pid, a); if (v != null) breakTreaty(st, pid, v); }
    if (a.t === 'move') {
      const L = st.leaders[a.leader], u = a.i == null && a.c == null && a.k == null ? Object.assign(Z(), L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, r = reach(st, L.id, u).get(a.to), from = L.loc;
      takeUnits(st, from, pid, u); addUnits(st, a.to, pid, u, true);
      L.loc = a.to; L.moved = true; L.u = Object.assign(Z(), u);
      if (r.galley != null) { const g = st.galleys[r.galley]; const zs = r.path.filter(x => x.s != null); g.sea = zs[zs.length - 1].s; g.moved = true; }
      fx(st, 'move', { pid, leader: L.id, u, from, to: a.to, path: r.path, mode: r.mode, galley: r.galley });
      log(st, `${L.kind === 'caesar' ? me.name : me.name + "'s general"} ${count(u) ? `marches ${desc(u)}` : 'rides'} to ${P[a.to].name}${r.mode === 'sea' ? ' by sea' : r.mode === 'road' ? ' by road' : ''}.`, pid);
      return st;
    }
    if (a.t === 'sail') {
      const g = st.galleys[a.galley], path = sailReach(st, a.galley).get(a.to), from = g.sea;
      g.sea = a.to; g.moved = true;
      fx(st, 'sail', { pid, galley: g.id, from, path });
      log(st, `${me.name}'s galley sails to ${SEA[a.to].name}.`, pid);
      return st;
    }
    if (a.t === 'muster') { for (const id of Object.keys(a.armies || {})) { const u = a.armies[id]; st.leaders[id].u = { i: u.i | 0, c: u.c | 0, k: u.k | 0 }; } return st; }
    if (a.t === 'assign') { const L = st.leaders[a.leader]; L.u = { i: a.i | 0, c: a.c | 0, k: a.k | 0 }; return st; }
    if (a.t === 'endMove') { startBattles(st); return st; }
    if (a.t === 'fight') { fightRounds(st, a.all ? 999 : 1); return st; }
    if (a.t === 'retreat') { retreat(st, a.to); return st; }
    if (a.t === 'buy') { buy(st, pid, a.item, a.at, a.n == null ? 1 : a.n, a.to); return st; }
    if (a.t === 'merc') {
      const m = mercMarket(st).find(x => x.id === a.band), hp = mercHome(m), cost = mercPrice(st, pid, m), mine = st.own[hp.id] === pid, was = st.own[hp.id];
      me.gold -= cost; addUnits(st, hp.id, pid, m.u, true);
      st.mercs = st.mercs && st.mercs.round === st.round ? st.mercs : { round: st.round, taken: [] }; st.mercs.taken.push(m.id);
      fx(st, 'merc', { pid, band: m.id, at: hp.id, u: m.u, guerrilla: !mine, cost, name: m.name });
      log(st, mine ? `${me.name} hires the ${m.name} for ${cost} talents; they muster in ${hp.name}.` : `⚔️ ${me.name} pays ${cost} talents to the ${m.name}, who rise as guerrillas in ${hp.name}${was >= 0 ? `, inside ${st.players[was].name}'s land` : ''}!`, pid, !mine);
      return st;
    }
    if (a.t === 'road') {
      st.roads.push({ a: a.a, b: a.b, pid });
      fx(st, 'road', { pid, a: a.a, b: a.b });
      log(st, `${me.name} paves a road from ${P[a.a].name} to ${P[a.b].name}.`, pid);
      return st;
    }
    if (a.t === 'promote') { promote(st, pid, a.at); return st; }
    if (a.t === 'endTurn') { endTurn(st); return st; }
    return st;
  }
  // the words for an offer ("offering 40 talents to ransom General Agrippa")
  function offerText(st, o) {
    const gn = id => 'General ' + genName(st, st.leaders[id]);
    if (o.kind === 'ransom') return `offering ${o.gold} talents to ransom ${gn(o.leader)}`;
    if (o.kind === 'buygen') return `offering ${o.gold} talents for ${gn(o.leader)} to change sides`;
    const terms = [(o.free || []).length && `freeing ${o.free.map(gn).join(' and ')}`, (o.back || []).length && `asking ${o.back.map(gn).join(' and ')} back`].filter(Boolean);
    return `offering peace for ${o.years} year${o.years > 1 ? 's' : ''}${terms.length ? ', ' + terms.join(', ') : ''}`;
  }
  // what a general is worth in talents to the bots: his legion's worth of troops, more the longer the war has to run
  const genValue = (st) => Math.round((40 + 4 * Math.max(0, roundsLeft(st))) * (st.inflation || 1));
  function botAnswers(st, o) {
    const me = persona(st, o.to), w = whim(st, o.to, o.from * 7 + (o.leader | 0) + 31), val = genValue(st);
    if (o.kind === 'ransom') return o.gold >= val * (0.75 + 0.5 * w) * (me.accept >= 0.5 ? 0.85 : 1); // greedy ones want more
    if (o.kind === 'buygen') return genCount(st, o.to) > 3 && o.gold >= val * (1.3 + 0.6 * w);
    if ((o.back || []).length > (o.free || []).length && w > 0.5) return false; // giving prisoners back costs them something
    return botAccepts(st, o.from, o.to);
  }
  function answer(st, o, yes) {
    const F = st.players[o.from], T = st.players[o.to];
    if (o.kind === 'ransom' || o.kind === 'buygen') {
      const L = st.leaders[o.leader], nm = 'General ' + genName(st, L);
      const still = o.kind === 'ransom' ? (L && !L.alive && L.held === o.to && L.pid === o.from) : (L && L.alive && L.pid === o.to);
      if (yes && still && F.gold >= o.gold) {
        F.gold -= o.gold; T.gold += o.gold;
        if (o.kind === 'ransom') { freePrisoner(st, L); log(st, `🤝 ${T.name} takes ${o.gold} talents and sends ${nm} home to ${F.name}.`, o.to, true); }
        else { keepNames(st, o.from); keepNames(st, o.to); L.pid = o.from; L.color = F.color; L.loc = F.home; L.u = Z(); L.moved = true; log(st, `🤝 ${T.name} takes ${o.gold} talents: ${nm} now serves ${F.name}.`, o.to, true); }
      } else log(st, yes && !still ? `The deal for ${nm} fell through.` : yes ? `${F.name} can no longer pay for ${nm}.` : `${T.name} turns down ${F.name}'s ${o.gold} talents for ${nm}.`, o.to);
      fx(st, 'deal', { from: o.from, to: o.to, kind: o.kind, leader: o.leader, yes: !!(yes && still) });
      return;
    }
    if (yes) { for (const id of (o.free || []).concat(o.back || [])) { const L = st.leaders[id]; if (L && !L.alive && L.held != null) freePrisoner(st, L); } }
    if (yes) { st.treaties.push({ a: o.from, b: o.to, until: st.round + o.years * 4 - 1 }); log(st, `🤝 ${T.name} accepts. ${F.name} and ${T.name} are at peace until the end of round ${st.round + o.years * 4 - 1}.`, o.to, true); }
    else log(st, `${T.name} sends the envoys of ${F.name} home. No peace.`, o.to);
    fx(st, 'treaty', { from: o.from, to: o.to, yes });
  }
  const desc = u => [u.i && `${u.i} infantry`, u.c && `${u.c} cavalry`, u.k && `${u.k} catapult${u.k > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'alone';

  // ---------- battles ----------
  // every province or sea where the player now shares space with someone else; land first, then sea
  function startBattles(st) {
    const pid = st.turn, list = [];
    for (let z = 0; z < SEA.length; z++) { const g = galleysAt(st, z); if (g.some(x => x.pid === pid) && g.some(x => x.pid !== pid)) list.push({ sea: true, at: z }); }
    for (let p = 0; p < P.length; p++) {
      const mine = units(st, p, pid); if (!count(mine)) continue;
      if (presentPids(st, p).some(q => q !== pid && count(units(st, p, q)))) list.push({ sea: false, at: p });
    }
    st.battles = list; st.step = 'battle';
    nextBattle(st);
  }
  function nextBattle(st) {
    if (st.phase !== 'play') return;
    st.battle = null;
    while (st.battles.length) {
      const b = st.battles.shift(), pid = st.turn;
      if (b.sea) { const foe = galleysAt(st, b.at).find(x => x.pid !== pid); if (!foe || !galleysAt(st, b.at, pid).length) continue; st.battle = { sea: true, at: b.at, att: pid, def: foe.pid, rounds: 0, fired: false }; }
      else { const foe = presentPids(st, b.at).find(q => q !== pid && count(units(st, b.at, q))); if (foe == null || !count(units(st, b.at, pid)) || !count(units(st, b.at, foe))) continue; st.battle = { sea: false, at: b.at, att: pid, def: foe, rounds: 0, fired: false }; }
      fx(st, 'battle', { sea: b.sea, at: b.at, att: st.battle.att, def: st.battle.def });
      log(st, `⚔️ Battle ${b.sea ? 'at sea in ' + SEA[b.at].name : 'for ' + P[b.at].name}: ${st.players[st.battle.att].name} against ${st.players[st.battle.def].name}.`, st.battle.att);
      return;
    }
    afterBattles(st);
  }
  // combat advantage: each catapult +1, a defending fortified city +1; the side with more gets the difference
  // the regiment bonus: infantry, cavalry and catapults fighting together are +1
  const regiment = u => (u.i > 0 && u.c > 0 && u.k > 0 ? 1 : 0);
  const unled = (st, p, pid) => !leadersAt(st, p, pid).length && !(st.fort[p] && st.own[p] === pid);
  function advantage(st, b) {
    if (b.sea) return { att: 0, def: 0 };
    const ua = units(st, b.at, b.att), ud = units(st, b.at, b.def);
    const leaderless = { att: unled(st, b.at, b.att) ? 1 : 0, def: unled(st, b.at, b.def) ? 1 : 0 };
    const fa = ua.k + regiment(ua) + (oathbreaker(st, b.def) ? 1 : 0) + leaderless.def, fd = ud.k + regiment(ud) + (st.fort[b.at] && st.own[b.at] === b.def ? 1 : 0) + (oathbreaker(st, b.att) ? 1 : 0) + leaderless.att, d = fa - fd;
    return { att: Math.max(0, d), def: Math.max(0, -d) };
  }
  const need = (kind, adv) => HIT[kind] - adv;            // 1 or less: no roll needed
  const pHit = n => n <= 1 ? 1 : Math.max(0, (7 - n) / 6);
  // the target a roller picks: the best expected value, preferring catapults when they're easy
  function pickTarget(pool, adv) {
    let best = null, bv = -1;
    for (const k of ['k', 'c', 'i', 'g']) { if (!pool[k]) continue; const v = pHit(need(k, adv)) * WORTH[k]; if (v > bv) { bv = v; best = k; } }
    return best;
  }
  function side(st, b, who) {
    const pid = who === 'att' ? b.att : b.def;
    if (b.sea) return { g: galleysAt(st, b.at, pid).length, i: 0, c: 0, k: 0 };
    return Object.assign({ g: 0 }, units(st, b.at, pid));
  }
  function remove(st, b, who, kind) {
    const pid = who === 'att' ? b.att : b.def;
    if (kind === 'g') { const g = galleysAt(st, b.at, pid)[0]; g.alive = false; return; }
    takeUnits(st, b.at, pid, { i: kind === 'i' ? 1 : 0, c: kind === 'c' ? 1 : 0, k: kind === 'k' ? 1 : 0 });
  }
  const total = s => s.g + s.i + s.c + s.k;
  function fightRounds(st, n) {
    const b = st.battle;
    for (let r = 0; r < n; r++) {
      const shots = [];
      for (const who of ['att', 'def']) {
        const foe = who === 'att' ? 'def' : 'att';
        const mine = side(st, b, who); if (!total(mine)) break;
        const dice = st.opts.bigBattles ? total(mine) : 1;
        for (let d = 0; d < dice; d++) {
          const pool = side(st, b, foe); if (!total(pool)) break;
          const adv = advantage(st, b)[who] - (who === 'att' && !b.sea && st.weather.land[b.at] === 'snow' ? 1 : 0), kind = pickTarget(pool, adv), nd = need(kind, adv);
          const roll = nd <= 1 ? 0 : d6(st), hit = nd <= 1 || roll >= nd;
          if (hit) remove(st, b, foe, kind);
          shots.push({ who, kind, need: Math.max(1, nd), roll, hit });
        }
      }
      b.rounds++; b.fired = true;
      fx(st, 'round', { sea: b.sea, at: b.at, att: b.att, def: b.def, shots, left: { att: side(st, b, 'att'), def: side(st, b, 'def') } });
      const ta = total(side(st, b, 'att')), td = total(side(st, b, 'def'));
      if (!ta || !td) return endBattle(st, ta ? 'att' : 'def');
    }
  }
  function endBattle(st, winner) {
    const b = st.battle, W = winner === 'att' ? b.att : b.def, Lz = winner === 'att' ? b.def : b.att;
    st.players[W].wins = (st.players[W].wins || 0) + 1; // a triumph (counts in a war of N years)
    log(st, `${st.players[W].name} wins the battle ${b.sea ? 'in ' + SEA[b.at].name : 'for ' + P[b.at].name}!`, W, true);
    fx(st, 'won', { sea: b.sea, at: b.at, winner: W, loser: Lz });
    if (!b.sea) {
      const caught = leadersAt(st, b.at, Lz);
      for (const l of caught) capture(st, l, W);
      if (st.phase !== 'play') return;
      if (winner === 'att') conquer(st, b.at, W);
    }
    nextBattle(st);
  }
  function retreatTo(st) { const b = st.battle; if (!b || b.sea) return []; return P[b.at].adj.filter(q => st.own[q] === b.att && !enemyHere(st, q, b.att)); }
  function retreat(st, to) {
    const b = st.battle, pid = b.att, u = units(st, b.at, pid);
    takeUnits(st, b.at, pid, u); addUnits(st, to, pid, u, true);
    const ls = leadersAt(st, b.at, pid); ls.forEach(l => { l.loc = to; l.moved = true; });
    fx(st, 'retreat', { pid, from: b.at, to, u, leaders: ls.map(l => l.id) });
    log(st, `${st.players[pid].name} falls back from ${P[b.at].name} to ${P[to].name}.`, pid);
    nextBattle(st);
  }
  // a captured general is held prisoner by the captor (Andy, Dec 2026: "negotiate for generals"): out of the war until
  // he is ransomed, freed in a peace treaty, or the captor falls. A captured Caesar ends that player's war.
  function capture(st, l, by) {
    if (!l.alive || l.pid === by) return;
    if (l.kind === 'caesar') return eliminate(st, l.pid, by);
    l.alive = false; l.held = by; l.u = Z();
    fx(st, 'captured', { leader: l.id, by, at: l.loc });
    log(st, `${st.players[by].name} captures General ${genName(st, l)} of ${st.players[l.pid].name} and holds him prisoner.`, by);
  }
  // a prisoner goes home to his Caesar (if that Caesar is still in the war)
  function freePrisoner(st, l) {
    const owner = st.players[l.pid]; delete l.held;
    if (!owner || owner.out) return;
    l.alive = true; l.loc = owner.home; l.moved = true; l.u = Z();
  }
  // ---------- mercenaries (Andy, Dec 2026) ----------
  // Bands for hire, each from a homeland. Three are in the market each round (the same three for everyone, from the
  // game's id and the round, so the dice are untouched); a band hired is gone until the market changes next round.
  // Hold the homeland and they sign on cheap and muster there. Don't, and you pay more and they rise as guerrillas in
  // that province, if no one has troops there: on your next turn, standing alone, they take it.
  const MERCS = [
    { id: 'numid', name: 'Numidian horse', home: 'Numidia', u: { i: 0, c: 3, k: 0 } },
    { id: 'baleari', name: 'Balearic slingers', home: 'Tarraconensis', u: { i: 4, c: 0, k: 0 } },
    { id: 'cretan', name: 'Cretan archers', home: 'Creta', u: { i: 4, c: 0, k: 0 } },
    { id: 'german', name: 'Germanic warband', home: 'Germania', u: { i: 5, c: 0, k: 0 } },
    { id: 'gaul', name: 'Gallic horsemen', home: 'Lugdunensis', u: { i: 1, c: 2, k: 0 } },
    { id: 'thrace', name: 'Thracian peltasts', home: 'Thracia', u: { i: 3, c: 1, k: 0 } },
    { id: 'syrian', name: 'Syrian engineers', home: 'Syria', u: { i: 2, c: 0, k: 1 } },
    { id: 'armen', name: 'Armenian cataphracts', home: 'Armenia', u: { i: 0, c: 3, k: 0 } },
    { id: 'brit', name: 'British chariots', home: 'Britannia', u: { i: 2, c: 2, k: 0 } },
    { id: 'dacian', name: 'Dacian falxmen', home: 'Dacia', u: { i: 4, c: 0, k: 0 } },
    { id: 'arab', name: 'Arab camel riders', home: 'Arabia', u: { i: 1, c: 2, k: 0 } },
    { id: 'rhodes', name: 'Rhodian siege crew', home: 'Asia', u: { i: 1, c: 0, k: 2 } },
  ];
  const mercHome = m => P.find(p => p.name === m.home);
  function mercMarket(st) {
    const out = [], n = MERCS.length; let h = (st.gid ^ Math.imul(st.round, 0x9E3779B1)) >>> 0;
    while (out.length < 3) { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; const m = MERCS[h % n]; if (!out.includes(m)) out.push(m); }
    const taken = st.mercs && st.mercs.round === st.round ? st.mercs.taken : [];
    return out.filter(m => !taken.includes(m.id));
  }
  function mercPrice(st, pid, m) {
    const full = (m.u.i * BASE.i + m.u.c * BASE.c + m.u.k * BASE.k) * (st.inflation || 1);
    return Math.round(st.own[mercHome(m).id] === pid ? full * 0.6 : full * 1.1); // at home they come cheap; raising guerrillas costs extra
  }
  const prisonersOf = (st, holder, owner) => st.leaders.filter(l => !l.alive && l.held === holder && (owner == null || l.pid === owner));
  const GEN_CAP = 9; // the most generals one Caesar may have in the field (6 to start; more can be hired or bought)
  const genCount = (st, pid) => st.leaders.filter(l => l.alive && l.pid === pid && l.kind === 'general').length;
  // inheritStandoff: the fallen Caesar's legions now serve the captor. Where they stand beside someone at war with the
  // captor (they were at peace with the old owner, so no battle was fought), they march to the captor's own or unowned
  // land next door with no enemy in it; with nowhere to go they disband. Never two hostile armies in one province.
  function inheritStandoff(st, by, inh, inhL) {
    for (const { p, u } of inh) {
      if (!presentPids(st, p).some(q => q !== by && !atPeace(st, q, by))) continue;
      if (st.sim && (st.sim.sieges || []).some(x => x.at === p)) continue;
      const have = units(st, p, by), mv = { i: Math.min(u.i, have.i), c: Math.min(u.c, have.c), k: Math.min(u.k, have.k) };
      const to = P[p].adj.find(q => (st.own[q] === by || st.own[q] === -1) && !presentPids(st, q).some(x => x !== by && !atPeace(st, x, by)));
      takeUnits(st, p, by, mv);
      const ls = st.leaders.filter(l => l.alive && l.loc === p && inhL.includes(l.id));
      if (to != null) { addUnits(st, to, by, mv, true); for (const l of ls) l.loc = to; log(st, `${st.players[by].name}'s new legions leave ${P[p].name} for ${P[to].name}, away from the enemy.`, by); }
      else { for (const l of ls) l.alive = false; log(st, `${st.players[by].name}'s new legions in ${P[p].name} have nowhere to go and disband.`, by); }
      fx(st, 'inherit', { pid: by, at: p, to: to == null ? -1 : to });
    }
  }
  function eliminate(st, pid, by) {
    const V = st.players[pid], C = st.players[by];
    if (V.out) return;
    V.out = true; C.caught = (C.caught || 0) + 1; const inh = [], inhL = st.leaders.filter(l => l.alive && l.pid === pid && l.kind !== 'caesar').map(l => l.id);
    const gold = V.gold; V.gold = 0; C.gold += gold + 100;
    for (let p = 0; p < P.length; p++) {
      if (st.own[p] === pid) st.own[p] = by;
      const a = st.army[p][pid]; if (a) { delete st.army[p][pid]; addUnits(st, p, by, { i: a.i, c: a.c, k: a.k }, true); if (a.i + a.c + a.k) inh.push({ p, u: { i: a.i, c: a.c, k: a.k } }); }
    }
    for (const r of st.roads) if (r.pid === pid) r.pid = by;
    for (const g of st.galleys) if (g.alive && g.pid === pid) { g.pid = by; g.moved = true; }
    keepNames(st, pid); keepNames(st, by);
    for (const l of st.leaders) if (l.alive && l.pid === pid) { if (l.kind === 'caesar') l.alive = false; else { l.pid = by; l.moved = true; } }
    for (const l of st.leaders) if (!l.alive && l.held === pid) freePrisoner(st, l); // the fallen Caesar's prisoners go home
    st.treaties = st.treaties.filter(t => t.a !== pid && t.b !== pid); st.offers = st.offers.filter(o => o.from !== pid && o.to !== pid);
    inheritStandoff(st, by, inh, inhL);
    fx(st, 'eliminated', { pid, by });
    log(st, `🦅 ${C.name} captures Caesar ${V.name}! Every province, legion and talent of ${V.name} now belongs to ${C.name} (+${gold + 100} talents).`, by, true);
    const left = st.players.filter(p => !p.out);
    if (left.length === 1) finish(st, left[0].id, `${left[0].name} is the last Caesar standing and rules all Rome!`);
  }
  function conquer(st, p, pid) {
    const was = st.own[p];
    if (was === pid) return;
    st.own[p] = pid;
    st.roads = st.roads.filter(r => !((r.a === p || r.b === p) && r.pid !== pid));
    // taking someone's home takes their treasury, and stops them buying until they win it back
    if (was >= 0 && st.players[was].home === p) { const g = st.players[was].gold; st.players[was].gold = 0; st.players[pid].gold += g; if (g) log(st, `${st.players[pid].name} seizes ${g} talents from ${st.players[was].name}'s treasury!`, pid, true); }
    fx(st, 'conquer', { at: p, pid, was });
    log(st, `${st.players[pid].name} takes ${P[p].name}${st.city[p] ? ' and its city' : ''}.`, pid);
  }
  // after the battles: legions standing alone in a province take it; lone enemy leaders there are captured
  function afterBattles(st) {
    const pid = st.turn;
    st.battle = null;
    for (let p = 0; p < P.length && st.phase === 'play'; p++) {
      if (!count(units(st, p, pid))) continue;
      for (const l of st.leaders.filter(x => x.alive && x.loc === p && x.pid !== pid)) capture(st, l, pid);
      if (st.phase !== 'play') return;
      if (st.own[p] !== pid && leadersAt(st, p, pid).length && !presentPids(st, p).some(q => q !== pid)) conquer(st, p, pid);
    }
    if (st.phase !== 'play') return;
    // tribute
    st.players.forEach(p => (p.income = income(st, p.id)));
    const me = st.players[pid];
    if (ownsHome(st, pid)) {
      const amt = oathbreaker(st, pid) ? Math.floor(me.income / 2) : me.income;
      me.gold += amt;
      fx(st, 'tribute', { pid, amount: amt });
      log(st, `${me.name} collects ${amt} talents of tribute${amt < me.income ? ' (halved: oathbreaker)' : ''}.`, pid);
    } else log(st, `${me.name} has lost ${P[me.home].name} and collects no tribute.`, pid);
    // inflation starts from the next player's turn
    if (!st.opts.noInflation) { const lvl = me.income >= 200 ? 3 : me.income >= 100 ? 2 : 1; if (lvl > st.inflation && lvl > st.pendInfl) st.pendInfl = lvl; }
    st.step = 'buy';
    if (!ownsHome(st, pid)) endTurn(st);
  }

  // ---------- buying ----------
  function buy(st, pid, item, at, n, to) {
    n = n || 1;
    const me = st.players[pid], cost = price(st, item) * n; me.gold -= cost;
    const home = me.home;
    if (item === 'i' || item === 'c' || item === 'k') { addUnits(st, home, pid, { i: item === 'i' ? n : 0, c: item === 'c' ? n : 0, k: item === 'k' ? n : 0 }, true); fx(st, 'buy', n > 1 ? { pid, item, at: home, n } : { pid, item, at: home }); }
    else if (item === 'gen') { // a new general takes the field at home (hired: a name of his own, no troops yet)
      st.leaders.push({ id: st.leaders.length, pid, color: me.color, kind: 'general', loc: home, moved: true, alive: true, u: Z(), hired: true }); fx(st, 'buy', { pid, item, at: home });
    }
    else if (item === 'galley') { st.galleys.push({ id: st.galleys.length, pid, color: me.color, sea: at, moved: true, alive: true }); fx(st, 'buy', { pid, item, at, sea: true }); }
    else if (item === 'city') { st.city[at] = 1; fx(st, 'buy', { pid, item, at }); }
    else if (item === 'fort') { st.fort[at] = 1; fx(st, 'buy', { pid, item, at }); }
    let joined = 0;
    if (to != null && (item === 'i' || item === 'c' || item === 'k')) { // as many as the legion has room for join the leader; the rest wait in camp
      const L = st.leaders[to]; L.u = L.u || Z(); joined = Math.max(0, Math.min(n, LEGION - count(L.u))); L.u[item] = (L.u[item] | 0) + joined;
    }
    me.income = income(st, pid);
    if (joined) log(st, `${joined === n ? (n > 1 ? 'They join ' : 'It joins ') : joined + ' of them join '}${st.leaders[to].kind === 'caesar' ? 'Caesar' : 'General ' + genName(st, st.leaders[to])}'s legion.`, pid);
    log(st, `${me.name} buys ${n > 1 ? n + ' ' + (item === 'i' ? 'infantry' : item === 'k' ? 'catapults' : 'cavalry') : item === 'i' ? 'infantry' : item === 'k' ? 'a catapult' : 'a ' + NAME[item]} for ${cost} talents${item === 'city' || item === 'fort' ? ' in ' + P[at].name : ''}.`, pid);
  }

  function endTurn(st) {
    if (st.phase !== 'play') return;
    if (st.pendInfl > st.inflation) { st.inflation = st.pendInfl; fx(st, 'inflation', { level: st.inflation }); log(st, `📈 Inflation! Every price is now ${st.inflation === 2 ? 'doubled' : 'tripled'}.`, null, true); }
    st.pendInfl = 0;
    // next living player
    for (let k = 0; k < st.order.length; k++) {
      st.oi = (st.oi + 1) % st.order.length;
      if (st.oi === 0) st.round++;
      if (!st.players[st.order[st.oi]].out) break;
    }
    st.turn = st.order[st.oi];
    if ((st.opts.roundLimit && st.round > st.opts.roundLimit) || st.round > MAX_ROUNDS) return timeUp(st);
    st.step = 'move'; st.battles = []; st.battle = null;
    for (const l of st.leaders) l.moved = false;
    for (const g of st.galleys) g.moved = false;
    for (const row of st.army) for (const k in row) { const a = row[k]; a.ti = a.tc = a.tk = 0; }
    if (st.weather.round !== st.round) rollWeather(st);
    for (const t of st.treaties.filter(x => x.until < st.round)) log(st, `The peace between ${st.players[t.a].name} and ${st.players[t.b].name} has run out.`);
    st.treaties = st.treaties.filter(x => x.until >= st.round && !st.players[x.a].out && !st.players[x.b].out);
    st.offers = st.offers.filter(o => st.round - o.round < 2 && !st.players[o.from].out && !st.players[o.to].out);
    fx(st, 'turn', { pid: st.turn, round: st.round });
  }
  // ---------- victory points (a war of N years): everything public, so everyone can play toward them ----------
  // (prov is per 5 talents of a province's value, gold is talents per point; tuned with tests/sim.js so no personality
  // runs away with it)
  const VP = { prov: 2, city: 2, fort: 2, road: 1, gen: 2, pris: 1, home: 10, caesar: 16, win: 4, galley: 2, gold: 25, oath: -6 };
  const VP_NAME = { prov: 'Provinces', city: 'Cities', fort: 'Walls', road: 'Roads', gen: 'Generals', pris: 'Prisoners held', home: 'Home held', caesar: 'Caesars captured', win: 'Triumphs', galley: 'Galleys', gold: 'Treasury', oath: 'Oathbreaker' };
  function points(st, pid) {
    const pl = st.players[pid], o = { prov: 0, city: 0, fort: 0, road: 0, gen: 0, pris: 0, home: 0, caesar: 0, win: 0, galley: 0, gold: 0, oath: 0, total: 0 };
    if (!pl || pl.out) return o;
    for (let p = 0; p < P.length; p++) if (st.own[p] === pid) { o.prov += P[p].value / 5 * VP.prov; if (st.city[p]) { o.city += VP.city; if (st.fort[p]) o.fort += VP.fort; } }
    o.road = st.roads.filter(r => r.pid === pid && st.own[r.a] === pid && st.own[r.b] === pid).length * VP.road;
    o.gen = st.leaders.filter(l => l.alive && l.pid === pid && l.kind === 'general').length * VP.gen;
    o.pris = prisonersOf(st, pid).length * VP.pris;
    o.home = ownsHome(st, pid) ? VP.home : 0;
    o.caesar = (pl.caught || 0) * VP.caesar;
    o.win = (pl.wins || 0) * VP.win;
    o.galley = st.galleys.filter(g => g.alive && g.pid === pid).length * VP.galley;
    o.gold = Math.floor(pl.gold / VP.gold);
    o.oath = oathbreaker(st, pid) ? VP.oath : 0;
    o.total = o.prov + o.city + o.fort + o.road + o.gen + o.pris + o.home + o.caesar + o.win + o.galley + o.gold + o.oath;
    return o;
  }
  // the standings: most points; ties go to more land (by value), then the bigger treasury, then more generals, then the
  // Caesar later in the turn order (who had one turn fewer)
  function standings(st) {
    const rows = st.players.map(p => ({ pid: p.id, out: p.out, pts: points(st, p.id), land: income(st, p.id), gold: p.gold, gens: st.leaders.filter(l => l.alive && l.pid === p.id && l.kind === 'general').length, oi: st.order.indexOf(p.id) }));
    return rows.sort((a, b) => (a.out - b.out) || b.pts.total - a.pts.total || b.land - a.land || b.gold - a.gold || b.gens - a.gens || b.oi - a.oi);
  }
  const roundsLeft = st => st.opts.roundLimit ? Math.max(0, st.opts.roundLimit - st.round) : null;
  function timeUp(st) {
    const rows = standings(st), best = st.players[rows[0].pid], second = rows[1];
    const tie = second && !second.out && second.pts.total === rows[0].pts.total;
    st.final = { why: 'points', years: st.opts.years || Math.ceil((st.round - 1) / 4), rows: rows.map(r => ({ pid: r.pid, out: r.out, pts: r.pts })), tie: tie ? (rows[0].land !== second.land ? 'land' : rows[0].gold !== second.gold ? 'gold' : rows[0].gens !== second.gens ? 'generals' : 'order') : null };
    const yrs = st.final.years;
    finish(st, best.id, `${st.opts.years ? `The war of ${yrs} year${yrs === 1 ? '' : 's'} is over.` : `The Senate calls the war after ${yrs} years.`} ${best.name} wins with ${rows[0].pts.total} victory points${tie ? ' (a tie, won on ' + ({ land: 'land held', gold: 'the treasury', generals: 'generals', order: 'turn order' })[st.final.tie] + ')' : ''} and is proclaimed Emperor!`);
  }
  function finish(st, pid, text) { st.phase = 'over'; st.step = 'over'; st.winner = pid; st.battle = null; st.battles = []; log(st, text, pid, true); fx(st, 'over', { pid }); }

  // ---------- bots ----------
  // a war of N years: in its last year bots start playing for points (0 before the last year, 1 on the last round)
  const endgame = st => st.opts.roundLimit ? Math.max(0, Math.min(1, (st.round - (st.opts.roundLimit - 4)) / 4)) : 0;
  // what taking province p is worth in points to me, and costs its owner
  const vpOf = (st, p) => P[p].value / 5 * VP.prov + (st.city[p] ? VP.city + (st.fort[p] ? VP.fort : 0) : 0) + (st.own[p] >= 0 && st.players[st.own[p]].home === p ? VP.home : 0);
  const strength = u => u.i * 1 + u.c * 1.5 + u.k * 2.2;
  function defStrength(st, p, pid) { const u = units(st, p, pid); return strength(u) + (st.fort[p] && st.own[p] === pid ? 2.5 : 0); }
  function threatTo(st, p, pid) { let t = 0; for (const q of [p].concat(P[p].adj)) for (const o of presentPids(st, q)) if (o !== pid && leadersAt(st, q, o).length) t = Math.max(t, strength(units(st, q, o))); return t; }
  function landDist(from, to) { if (from === to) return 0; const seen = new Map([[from, 0]]), q = [from]; while (q.length) { const a = q.shift(); for (const b of P[a].adj) if (!seen.has(b)) { seen.set(b, seen.get(a) + 1); if (b === to) return seen.get(b); q.push(b); } } return 99; }
  function botAction(st, pid) {
    if (st.opts.simul) return botActionSim(st, pid);
    if (st.phase !== 'play' || st.turn !== pid) return null;
    const me = st.players[pid];
    if (st.step === 'battle') {
      const b = st.battle; if (!b) return { t: 'fight', all: true };
      if (!b.sea && b.fired) {
        const sa = strength(units(st, b.at, b.att)), sd = defStrength(st, b.at, b.def);
        const caesarHere = leadersAt(st, b.at, pid).some(l => l.kind === 'caesar');
        const to = retreatTo(st);
        if (to.length && (sa < sd * 0.55 || (caesarHere && sa < sd * 1.1))) return { t: 'retreat', to: to[0] };
      }
      return { t: 'fight', all: !leadersAt(st, b.at, pid).some(l => l.kind === 'caesar') };
    }
    if (st.step === 'buy') return botBuy(st, pid);
    // ---- moving ----
    const home = me.home;
    // galleys first: head for seas next to my legions or toward enemy galleys we outnumber
    for (const g of st.galleys.filter(x => x.alive && x.pid === pid && !x.moved)) {
      const opts = sailReach(st, g.id); if (!opts.size) continue;
      let best = null, bs = sea_score(st, pid, g.sea, g);
      for (const [z] of opts) { if (breachOf(st, pid, { t: 'sail', to: z }) != null) continue; const s = sea_score(st, pid, z, g); if (s > bs + 0.5) { bs = s; best = z; } }
      if (best != null) return { t: 'sail', galley: g.id, to: best };
    }
    // legions
    let bestMove = null, bestS = 1;
    const goal = objectives(st, pid), per = persona(st, pid);
    for (const L of st.leaders.filter(l => l.alive && l.pid === pid && !l.moved)) {
      // Caesar stays home behind the walls, unless there's no general left to lead the army out
      if (L.kind === 'caesar') {
        const gensAtHome = leadersAt(st, L.loc, pid).some(l => l.kind === 'general');
        const anyGen = st.leaders.some(l => l.alive && l.pid === pid && l.kind === 'general' && !l.moved);
        if (gensAtHome || (anyGen && count(units(st, L.loc, pid)) < 24) || count(units(st, L.loc, pid)) < 14) continue;
      }
      const at = L.loc, f = fresh(st, at, pid), all = units(st, at, pid);
      const others = leadersAt(st, at, pid).filter(l => l.id !== L.id);
      const holds = true; // troops may stay behind without a leader now (they just can't march, and fight at -1)
      // keep a garrison at home and in threatened cities
      const keep = at === home ? Math.min(count(all), Math.max(2, Math.round((Math.ceil(threatTo(st, home, pid) * 1.3) + 2) * per.guard))) : st.city[at] && threatTo(st, at, pid) > 0 && holds ? Math.min(count(all), Math.ceil(threatTo(st, at, pid))) : 0;
      const take = capLegion(takeFrom(f, count(all) - keep, holds, all));
      const variants = [take];
      if (count(take) > 3 && holds) variants.push(takeFrom(f, 2, true, all)); // a small detachment for easy land
      if (per.raider && f.c && holds) variants.push({ i: 0, c: Math.min(f.c, 3), k: 0 }); // cavalry raiders ride 2
      for (const u of variants) {
        if (!canLeave(st, at, pid, L.id, u)) continue;
        for (const [to, r] of reach(st, L.id, u)) {
          // most bots keep their word; the Serpent strikes a partner when the blow is worth it
          const breach = breachOf(st, pid, { t: 'move', to });
          if (breach != null && !(per.traitor && strength(u) > defStrength(st, to, breach) * 2 + 1 && st.players[pid].gold < 60)) continue;
          let s = moveScore(st, pid, L, at, to, u, r, goal, count(take));
          if (breach != null) s += 15;
          if (s > bestS) { bestS = s; bestMove = { t: 'move', leader: L.id, i: u.i, c: u.c, k: u.k, to }; }
        }
      }
    }
    if (bestMove) return bestMove;
    return { t: 'endMove' };
  }
  // a leader takes at most one legion of 7, keeping a mix of arms when it can (for the regiment bonus)
  function capLegion(u) {
    if (count(u) <= LEGION) return u;
    const o = { i: 0, c: 0, k: 0 }; let n = LEGION;
    for (const k of ['k', 'c', 'i']) if (u[k] && n) { o[k]++; n--; }
    while (n) { let moved = false; for (const k of ['i', 'c', 'k']) if (n && o[k] < u[k]) { o[k]++; n--; moved = true; } if (!moved) break; }
    return o;
  }
  // units free to take, up to maxTake (if nobody stays behind, everything must come)
  function takeFrom(f, maxTake, someoneStays, all) {
    if (!someoneStays) return f.i + f.c + f.k === count(all) ? f : { i: 0, c: 0, k: 0 };
    let n = Math.max(0, maxTake); const u = { i: 0, c: 0, k: 0 };
    for (const k of ['k', 'c', 'i']) { const x = Math.min(f[k], n); u[k] = x; n -= x; }
    return u;
  }
  // travel distance between provinces by land (1 a step) and by sea (2 a crossing, when I have galleys)
  function travel(st, pid) {
    const sea = st.galleys.some(g => g.alive && g.pid === pid) ? 2 : 6;
    const D = P.map(() => P.map(() => 99));
    for (let s = 0; s < P.length; s++) {
      const d = D[s]; d[s] = 0; const q = [s];
      while (q.length) { // small graph: a simple label-correcting search is fine
        const a = q.shift();
        const nb = P[a].adj.map(b => [b, 1]);
        for (const z of P[a].seas) for (const b of SEA[z].coast) if (b !== a) nb.push([b, sea]);
        for (const [b, w] of nb) if (d[a] + w < d[b]) { d[b] = d[a] + w; q.push(b); }
      }
    }
    return D;
  }
  let travelCache = null;
  function objectives(st, pid) {
    const key = st.galleys.some(g => g.alive && g.pid === pid) ? 'g' : 'n';
    if (!travelCache || !travelCache[key]) { travelCache = travelCache || {}; travelCache[key] = travel(st, pid); }
    const D = travelCache[key];
    // targets: enemy homes (where the Caesars sit), enemy armies, and land not mine
    const homes = st.players.filter(p => !p.out && p.id !== pid).map(p => p.home);
    const open = P.filter(p => st.own[p.id] !== pid).map(p => p.id);
    return { D, homes, open };
  }
  function moveScore(st, pid, L, at, to, u, r, goal, avail) {
    const n = count(u), owner = st.own[to], me = st.players[pid], per = persona(st, pid), eg = endgame(st);
    const late = eg ? eg * vpOf(st, to) * 6 * (1 + per.push) : 0; // the last year: land is worth its points
    const preyBonus = q => per.prey ? Math.max(0, 30 - income(st, q) / 4) : 0;
    const avengeBonus = q => per.avenger && oathbreaker(st, q) ? 30 : 0;
    const foe = presentPids(st, to).find(q => q !== pid);
    const near = (list, p) => list.length ? Math.min(...list.map(x => goal.D[p][x])) : 99;
    let s;
    if (foe != null) {
      const theirs = defStrength(st, to, foe), mine = strength(u) + strength(units(st, to, pid));
      const caesar = leadersAt(st, to, foe).some(l => l.kind === 'caesar');
      if (!count(units(st, to, foe))) s = 50 * (per.prey ? 1.6 : 1) + (caesar ? 500 : 0);
      else if (mine > theirs * (L.kind === 'caesar' ? Math.max(1.8, per.ratio + 0.4) : Math.max(0.9, per.ratio - per.push * eg) + (oathbreaker(st, foe) ? -0.15 : 0)) + 0.6) s = 40 + P[to].value + (st.city[to] ? 8 : 0) + (caesar ? 500 * per.caesar : 0) + (to === st.players[foe].home ? 60 * per.home : 0) - theirs * 0.5 + preyBonus(foe) + avengeBonus(foe) + late;
      else return -1;
    } else if (owner === -1) {
      if (!n) return -1;
      s = (15 + P[to].value) * per.neutral - (threatTo(st, to, pid) > strength(u) ? 12 : 0) + (per.raider && !u.i && !u.k ? 4 : 0) + late;
      if (n > 3 && avail === n) s -= 4; // don't park the whole army on empty land
    } else if (owner !== pid) {
      if (!n) return -1;
      s = 25 + P[to].value + (st.city[to] ? 10 : 0) + (to === st.players[owner].home ? 80 * per.home : 0) - (threatTo(st, to, pid) > strength(u) * 1.2 ? 15 : 0) + preyBonus(owner) + avengeBonus(owner) + (per.raider && !u.i && !u.k ? 5 : 0) + late;
    } else {
      // inside my own land: lead big armies toward the nearest enemy home, small ones toward open land,
      // and bring empty-handed generals home to collect new recruits
      if (!n) { const spare = count(units(st, me.home, pid)) - 3; if (spare <= 0 || to === at) return -1; const gain = goal.D[at][me.home] - goal.D[to][me.home]; return gain > 0 ? gain * 4 + 2 + Math.min(10, spare / 4) : -1; }
      const tgt = n >= 6 ? goal.homes : goal.open;
      const gain = near(tgt, at) - near(tgt, to);
      if (gain <= 0) return -1; // only march when it gets us closer
      s = gain * 3 + (P[to].adj.some(q => st.own[q] !== pid) ? 1 : 0) + (n >= 6 ? 1 : 0);
    }
    if (r.mode === 'sea') s += per.sea > 1 ? 2 + (P[to].cells < 1200 ? 6 : 0) : -1.5; // the Navigator loves a landing, and islands
    return s;
  }
  // distance to the nearest province that isn't mine, by land (9 if none on this landmass within reach)
  function targetDist(st, pid, from) {
    const seen = new Map([[from, 0]]), q = [from];
    while (q.length) { const x = q.shift(); const d = seen.get(x); if (st.own[x] !== pid && d > 0) return d; if (d > 6) break; for (const y of P[x].adj) if (!seen.has(y)) { seen.set(y, d + 1); q.push(y); } }
    return 9;
  }
  // how useful a galley is in sea z: next to my legions that have nothing left to take by land
  function sea_score(st, pid, z, g) {
    let s = 0;
    for (const p of SEA[z].coast) {
      if (st.own[p] === pid && count(units(st, p, pid)) && leadersAt(st, p, pid).length) s += targetDist(st, pid, p) >= 9 ? 4 : 1;
      if (st.own[p] !== pid) s += 1.2;
    }
    const foes = galleysAt(st, z).filter(x => x.pid !== pid).length, mine = galleysAt(st, z, pid).length + (g.sea === z ? 0 : 1);
    if (foes) s += mine > foes ? 3 : -6;
    return s;
  }
  function botBuy(st, pid) {
    const me = st.players[pid], gold = me.gold, home = me.home, per = persona(st, pid);
    // a general of ours held prisoner: offer a fair ransom once a round, if the treasury can spare it
    { const val = genValue(st);
      for (const L of st.leaders) if (!L.alive && L.pid === pid && L.held != null && !st.players[L.held].out) {
        const g = Math.min(gold, Math.round(val * (0.9 + 0.3 * whim(st, pid, L.id + 300))));
        if (gold >= val * 0.8 && isLegal(st, pid, { t: 'propose', kind: 'ransom', to: L.held, leader: L.id, gold: g })) return { t: 'propose', kind: 'ransom', to: L.held, leader: L.id, gold: g };
      }
      // too few generals to lead the troops: hire one
      const gens = genCount(st, pid), troops = st.army.reduce((n, row) => n + (row[pid] ? count(row[pid]) : 0), 0);
      if (gens < 3 && troops > gens * LEGION && gold >= price(st, 'gen') + 20 && isLegal(st, pid, { t: 'buy', item: 'gen' })) return { t: 'buy', item: 'gen' };
      // promote: troops stuck with no leader get one of their own (two or more troops, the most first)
      if (gold >= price(st, 'gen') + 10) { const stuck = P.filter(p => count(units(st, p.id, pid)) >= 2 && !canPromote(st, pid, p.id)).sort((a, b) => count(units(st, b.id, pid)) - count(units(st, a.id, pid)))[0]; if (stuck) return { t: 'promote', at: stuck.id }; }
    }
    // mercenaries: a band from a homeland we hold comes cheap; a warlord sometimes raises guerrillas in a rich enemy province
    for (const m of mercMarket(st)) {
      const hp = mercHome(m), cost = mercPrice(st, pid, m), mine = st.own[hp.id] === pid;
      if (gold < cost + 15 || !isLegal(st, pid, { t: 'merc', band: m.id })) continue;
      if (mine && whim(st, pid, 400 + st.round) < 0.5) return { t: 'merc', band: m.id };
      const owner = st.own[hp.id], weak = owner >= 0 && owner !== pid && count(units(st, hp.id, owner)) < count(m.u);
      if (!mine && weak && per.peace < 0.4 && whim(st, pid, 500 + st.round) < 0.35) return { t: 'merc', band: m.id };
    }
    // offer peace: diplomats often, warlords never; the Serpent offers it to the neighbour it means to stab
    if (whim(st, pid, 1) < per.peace * 0.12 && !oathbreaker(st, pid) && !st.treaties.some(t => t.a === pid || t.b === pid)) {
      const nb = st.players.filter(p => !p.out && p.id !== pid && !atPeace(st, pid, p.id) && P.some(x => st.own[x.id] === pid && x.adj.some(q => st.own[q] === p.id)));
      const strong = nb.sort((a, b) => income(st, b.id) - income(st, a.id))[0];
      if (strong && isLegal(st, pid, { t: 'propose', to: strong.id, years: 1 })) return { t: 'propose', to: strong.id, years: 1 };
    }
    const can = (item, at) => isLegal(st, pid, { t: 'buy', item, at });
    const land = P.filter(p => st.own[p.id] === pid);
    // roads between my neighbouring cities (free)
    for (const p of land) if (st.city[p.id]) for (const q of p.adj) if (q > p.id && isLegal(st, pid, { t: 'road', a: p.id, b: q })) return { t: 'road', a: p.id, b: q };
    // a war of N years, its last year: buy points (a city 2, walls 2, a galley 2); on the very last turn buy nothing else
    // (troops bought now never fight, and talents left over still count a little)
    const eg = endgame(st);
    if (eg > 0) {
      const last = roundsLeft(st) === 0;
      if (last || whim(st, pid, 4) < eg * per.build * 0.7) {
        const safe = p => threatTo(st, p.id, pid) < defStrength(st, p.id, pid) + 1;
        const spots = land.filter(p => !st.city[p.id]).sort((a, b) => safe(b) - safe(a) || b.value - a.value);
        const walls = land.filter(p => st.city[p.id] && !st.fort[p.id]).sort((a, b) => threatTo(st, b.id, pid) - threatTo(st, a.id, pid));
        const order = ['city', 'fort', 'galley'];
        for (const item of order) {
          if (gold < price(st, item)) continue;
          if (item === 'city' && spots[0] && can('city', spots[0].id)) return { t: 'buy', item, at: spots[0].id };
          if (item === 'fort' && walls[0] && can('fort', walls[0].id)) return { t: 'buy', item, at: walls[0].id };
          if (item === 'galley') { const z = P[home].seas.find(s2 => can('galley', s2)); if (z != null) return { t: 'buy', item, at: z }; }
        }
      }
      if (last) return { t: 'endTurn' };
    }
    // stuck on this landmass with nothing left to take? buy a galley or two
    const legions = land.filter(p => count(units(st, p.id, pid)) && leadersAt(st, p.id, pid).length);
    const stuck = legions.length && legions.every(p => targetDist(st, pid, p.id) >= 9);
    const myGalleys = st.galleys.filter(g => g.alive && g.pid === pid).length;
    const wantGalleys = Math.round(per.galley * (stuck ? 2 : 1));
    if ((stuck && myGalleys < Math.max(2, wantGalleys)) || (myGalleys < wantGalleys && st.round > (per.sea > 1 ? 1 : 6))) { const z = P[home].seas.find(s => can('galley', s)); if (z != null && gold >= price(st, 'galley')) return { t: 'buy', item: 'galley', at: z }; }
    // cities and walls, by appetite (the Builder and the Wall love them)
    const nCities = land.filter(p => st.city[p.id]).length;
    if (gold >= price(st, 'city') + price(st, 'i') * (per.city > 1.5 ? 1 : 2) && whim(st, pid, 2) < 0.45 * per.city && nCities < 2 + land.length * 0.25 * per.city) {
      const spot = land.filter(p => !st.city[p.id] && threatTo(st, p.id, pid) < 1).sort((a, b) => b.value - a.value)[0];
      if (spot && can('city', spot.id) && (st.inflation === 1 || gold > 150 || per.city > 1.5)) return { t: 'buy', item: 'city', at: spot.id };
    }
    if (gold >= price(st, 'fort') + price(st, 'i') && whim(st, pid, 3) < 0.3 * per.fort) {
      const spot = land.filter(p => st.city[p.id] && !st.fort[p.id]).sort((a, b) => threatTo(st, b.id, pid) - threatTo(st, a.id, pid) || b.value - a.value)[0];
      if (spot && can('fort', spot.id) && (threatTo(st, spot.id, pid) > 0 || per.fort > 2)) return { t: 'buy', item: 'fort', at: spot.id };
    }
    // fighting units, in the personality's mix; but not when nobody is left to lead them
    const mix = units(st, home, pid);
    const generals = st.leaders.filter(l => l.alive && l.pid === pid && l.kind === 'general').length;
    if (count(mix) > (10 + generals * 6) * per.guard && !leadersAt(st, home, pid).some(l => l.kind === 'general')) {
      const spot = land.filter(p => st.city[p.id] && !st.fort[p.id] && threatTo(st, p.id, pid) > 0)[0];
      if (spot && can('fort', spot.id)) return { t: 'buy', item: 'fort', at: spot.id };
      return { t: 'endTurn' };
    }
    const w = per.buy, tot = w.i + w.c + w.k, r = whim(st, pid, 10 + turnV(st) % 97) * tot;
    const pick = r < w.k ? 'k' : r < w.k + w.c ? 'c' : 'i';
    for (const item of [pick, 'i']) if (gold >= price(st, item) && can(item)) return { t: 'buy', item };
    return { t: 'endTurn' };
  }

  // ===================== Simultaneous orders (Andy, Dec 5, 2026; DESIGN.md has every rule in words) =====================
  /* An option (opts.simul). With it on, each round is: tribute (simTribute), a secret buy with sealed mercenary bids
   * (simBuy, sealedBid, simBuyReveal), secret orders (simOrder), the reveal and the moves (simReveal: swap, passThrough,
   * parting, then every march at once), the battles in token order (simBattle: holdFirm, reinforce, clash, meet, melee,
   * draw; siege with opts.sieges), a secret diplomacy round (simDiplomacy), and the token passes (token). Nothing here
   * runs when the option is off: check, apply and botAction hand over to this section only when st.opts.simul is set.
   * Secrets (purchases, bids, orders, offers, answers, choices) live in st.sim.priv[pid]; LRHelp.view hides the others'. */
  const SIM_RULES = ['simTribute', 'simBuy', 'sealedBid', 'simBuyReveal', 'promote', 'simOrder', 'simReveal', 'swap', 'swapChoice', 'runaway', 'swapGo', 'nowhereToRun', 'passThrough', 'passChoice', 'parting', 'holdFirm', 'reinforce', 'clash', 'boughtStay', 'meet', 'melee', 'draw', 'siege', 'digIn', 'breakout', 'leaveSiege', 'siegeSupport', 'siegeRelief', 'simTreaty', 'simDiplomacy', 'token', 'timer', 'simEndRound'];
  const SIM_SECRET = ['sbuy', 'sorders', 'sdiplo', 'sanswer'];
  const living = st => st.order.filter(q => !st.players[q].out);
  function tokenOrder(st) { const o = st.order, k = Math.max(0, o.indexOf(st.sim ? st.sim.token : o[0])); return o.slice(k).concat(o.slice(0, k)).filter(q => !st.players[q].out); }
  const rankOf = (st, q) => { const t = tokenOrder(st).indexOf(q); return t < 0 ? 99 : t; };
  const blankPriv = () => ({ buys: [], bids: {}, orders: [], choice: null, offers: [], answers: {} });
  const hostile = (st, a, b) => a !== b && a >= 0 && b >= 0 && !atPeace(st, a, b);
  const G0 = () => ({ g: 0, i: 0, c: 0, k: 0 });
  const withG = u => Object.assign(G0(), u || {});
  const sumU = gs => gs.reduce((s, g) => ({ i: s.i + g.u.i, c: s.c + g.u.c, k: s.k + g.u.k }), Z());
  const unit1 = kind => ({ i: kind === 'i' ? 1 : 0, c: kind === 'c' ? 1 : 0, k: kind === 'k' ? 1 : 0 });
  const humansIn = st => st.players.filter(p => !p.bot && !p.out).length;

  function simStart(st) {
    st.sim = { token: st.order[0], done: {}, priv: {}, groups: [], tasks: [], stay: {}, sailed: [], wait: null, offers: [], sieges: [], cur: null };
    simRound(st);
  }
  // simTribute: everyone holding home collects at once, then everyone buys
  function simRound(st) {
    st.turn = tokenOrder(st)[0]; st.oi = st.order.indexOf(st.turn);
    st.players.forEach(p => (p.income = income(st, p.id)));
    for (const q of tokenOrder(st)) {
      const me = st.players[q];
      if (ownsHome(st, q)) { const amt = oathbreaker(st, q) ? Math.floor(me.income / 2) : me.income; me.gold += amt; fx(st, 'tribute', { pid: q, amount: amt }); log(st, `${me.name} collects ${amt} talents of tribute${amt < me.income ? ' (halved: oathbreaker)' : ''}.`, q); }
      else log(st, `${me.name} has lost ${P[me.home].name} and collects no tribute.`, q);
    }
    enterPhase(st, 'sbuy');
  }
  const PHASE_TEXT = { sbuy: 'Everyone buys in secret', sorders: 'Everyone gives orders in secret', sdiplo: 'Diplomacy: everyone writes offers in secret', sanswer: 'Everyone answers the offers in secret' };
  function enterPhase(st, step) {
    const S = st.sim; st.step = step; S.done = {}; S.wait = null; S.cur = null;
    for (const q of living(st)) S.priv[q] = blankPriv();
    if (step === 'sbuy') for (const q of living(st)) if (!ownsHome(st, q)) S.done[q] = true;
    if (step === 'sanswer') for (const q of living(st)) if (!S.offers.some(o => o.to === q)) S.done[q] = true;
    fx(st, 'phase', { step, round: st.round });
    log(st, `${PHASE_TEXT[step]}.`);
    if (living(st).every(q => S.done[q])) finishPhase(st);
  }
  function finishPhase(st) {
    const S = st.sim, step = st.step;
    if (step === 'sbuy') { simBuyReveal(st); if (st.phase === 'play') enterPhase(st, 'sorders'); }
    else if (step === 'sorders') simReveal(st);
    else if (step === 'sdiplo') {
      const list = [];
      for (const q of tokenOrder(st)) for (const o of S.priv[q].offers) list.push(Object.assign({ from: q, round: st.round }, o));
      S.offers = list;
      fx(st, 'offers', { list: list.map(o => Object.assign({}, o)) });
      for (const o of list) log(st, `🕊️ ${st.players[o.from].name} sends envoys to ${st.players[o.to].name}, ${offerText(st, o)}.`, o.from);
      if (!list.length) log(st, 'No envoys travel this round.');
      enterPhase(st, 'sanswer');
    } else if (step === 'sanswer') {
      // accepted deals take effect in token order (by who sent them); answer() says why one no longer works
      const ans = {}; for (const q of living(st)) ans[q] = S.priv[q].answers;
      const order = S.offers.map((o, i) => ({ o, i })).sort((x, y) => rankOf(st, x.o.from) - rankOf(st, y.o.from) || rankOf(st, x.o.to) - rankOf(st, y.o.to) || x.i - y.i);
      for (const { o, i } of order) {
        if (st.phase !== 'play') return;
        const F = st.players[o.from], T = st.players[o.to]; if (F.out || T.out) continue;
        const yes = !!(ans[o.to] && ans[o.to][i]);
        if (yes && (o.kind || 'peace') === 'peace' && (atPeace(st, o.from, o.to) || oathbreaker(st, o.from) || oathbreaker(st, o.to))) { log(st, `The peace between ${F.name} and ${T.name} fell through: ${atPeace(st, o.from, o.to) ? 'they are already at peace' : 'an oathbreaker can\'t sign'}.`, o.to); fx(st, 'treaty', { from: o.from, to: o.to, yes: false, failed: true }); continue; }
        answer(st, o, yes);
      }
      S.offers = [];
      simEndRound(st);
    }
  }

  // ---------- the projection: the normal game as one Caesar sees it, his own secrets applied (bots and checks use it) ----------
  function simProj(st, pid, mode) {
    const s = clone(st); s.opts = Object.assign({}, st.opts); delete s.opts.simul;
    const my = st.sim && st.sim.priv[pid]; s.sim = null; s.simProj = st.step;
    s.turn = pid; s.oi = s.order.indexOf(pid); s.battle = null; s.battles = []; s.offers = [];
    mode = mode || (st.step === 'sbuy' ? 'buy' : 'move');
    s.step = mode === 'buy' ? 'buy' : 'move';
    if (my && mode === 'buy') {
      for (const a of my.buys) projBuy(s, pid, a);
      const bands = Object.keys(my.bids); for (const b of bands) s.players[pid].gold -= my.bids[b];
      if (bands.length) s.mercs = { round: s.round, taken: (s.mercs && s.mercs.round === s.round ? s.mercs.taken : []).concat(bands) };
    }
    if (my && mode === 'move') for (const o of my.orders) projOrder(s, pid, o);
    s.v = st.round * 1000 + (my ? my.buys.length + my.orders.length + Object.keys(my.bids).length + my.offers.length : 0); s.ov = 0;
    return s;
  }
  function projBuy(s, pid, a) {
    if (a.t === 'road') { s.roads.push({ a: a.a, b: a.b, pid }); return; }
    if (a.t === 'promote') { promoteIn(s, pid, a.at); return; }
    buy(s, pid, a.item, a.at, a.n || 1, a.to);
  }
  function projOrder(s, pid, o) {
    if (o.leader == null) { const g = s.galleys[o.galley]; g.sea = o.to; g.moved = true; return; }
    const L = s.leaders[o.leader];
    takeUnits(s, L.loc, pid, o.u); addUnits(s, o.to, pid, o.u, true);
    L.loc = o.to; L.moved = true; L.u = Object.assign(Z(), o.u);
    if (o.galley != null) { const g = s.galleys[o.galley]; g.sea = o.gsea; g.moved = true; }
  }
  // the cities a road march passes through (any distance along your own roads)
  function roadVia(st, pid, from, to) {
    const prev = new Map([[from, -1]]), q = [from];
    while (q.length) { const a = q.shift(); if (a === to) break; for (const r of st.roads) { if (r.pid !== pid) continue; const b = r.a === a ? r.b : r.b === a ? r.a : -1; if (b < 0 || prev.has(b) || st.own[b] !== pid) continue; prev.set(b, a); q.push(b); } }
    const out = []; let x = prev.get(to); while (x != null && x !== from && x !== -1) { out.unshift(x); x = prev.get(x); }
    return out;
  }
  function makeOrder(st, pid, a) {
    const s = simProj(st, pid, 'move');
    if (a.leader == null) { const g = s.galleys[a.galley], path = sailReach(s, a.galley).get(a.to); return { galley: a.galley, from: g.sea, to: a.to, path: path.map(z => ({ s: z })) }; }
    const L = s.leaders[a.leader], u = a.i == null && a.c == null && a.k == null ? Object.assign(Z(), L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 };
    const r = reach(s, L.id, u).get(a.to), from = L.loc;
    let via = [], path = r.path;
    if (r.mode === 'land') via = r.path.slice(0, -1).map(x => x.p);
    if (r.mode === 'road') { via = roadVia(s, pid, from, a.to); path = via.map(p => ({ p })).concat([{ p: a.to }]); }
    const o = { leader: L.id, u, from, to: a.to, mode: r.mode, path, via };
    if (r.galley != null) { o.galley = r.galley; const zs = r.path.filter(x => x.s != null); o.gsea = zs[zs.length - 1].s; }
    return o;
  }
  const simOrderAct = a => a.leader != null ? defined({ t: 'move', leader: a.leader, i: a.i, c: a.c, k: a.k, to: a.to }) : { t: 'sail', galley: a.galley, to: a.to };

  // ---------- who is still deciding (the timer runs on the last one) ----------
  function simDeciders(st) {
    if (!st.sim || st.phase !== 'play') return [];
    const S = st.sim;
    if (S.wait) return S.wait.who.filter(q => !st.players[q].out && !S.priv[q].choice);
    if (SIM_SECRET.includes(st.step)) return living(st).filter(q => !S.done[q]);
    return [];
  }
  const timerOn = st => (st.opts.timer | 0) > 0 && humansIn(st) >= 2;

  // ---------- legal actions in simultaneous mode ----------
  function checkSim(st, pid, a) {
    const S = st.sim, pl = st.players[pid];
    if (!pl) return 'Pick a seat.';
    if (!a || !a.t) return 'No action.';
    if (a.t === 'step') return st.step === 'sreveal' && !S.wait ? null : 'Nothing to play out now.';
    if (a.t === 'timeout') {
      if (!timerOn(st)) return 'There is no timer in this war (it runs only with two or more people).';
      const d = simDeciders(st);
      if (d.length !== 1 || d[0] !== a.who) return 'Only the last Caesar still deciding can run out of time.';
      if (st.players[a.who].bot) return 'Bots are never timed.';
      return null;
    }
    if (pl.out) return 'You are out of the war.';
    if (a.t === 'choose') { const w = S.wait; if (!w || !w.who.includes(pid)) return 'There is no choice for you to make.'; if (S.priv[pid].choice) return 'You already chose.'; return choiceCheck(st, pid, w, a); }
    if (!SIM_SECRET.includes(st.step)) return 'Wait for the marches and battles to play out.';
    if (S.done[pid]) return 'You are done: waiting for the others.';
    const my = S.priv[pid];
    if (a.t === 'done') return null;
    if (a.t === 'muster') { if (st.step !== 'sbuy' && st.step !== 'sorders') return 'Muster while you buy or give orders.'; return check(simProj(st, pid, 'plain'), pid, a); }
    if (st.step === 'sbuy') {
      if (a.t === 'merc') return 'Mercenaries go to the best sealed bid: bid for them.';
      if (a.t === 'unbuy') return my.buys.length ? null : 'Nothing to take back.';
      if (a.t === 'bid') {
        const m = mercMarket(st).find(x => x.id === a.band); if (!m) return 'That band is not for hire this round.';
        if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
        if (a.gold === 0) return my.bids[a.band] != null ? null : 'There is no bid to take back.';
        const min = mercPrice(st, pid, m); if (!Number.isInteger(a.gold) || a.gold < min) return `Bid at least ${min} talents (your price for them).`;
        const free = simProj(st, pid, 'buy').players[pid].gold + (my.bids[a.band] || 0); if (a.gold > free) return `Not enough talents: ${free} are free to bid.`;
        const hp = mercHome(m), owner = st.own[hp.id]; if (owner !== pid && owner >= 0 && atPeace(st, pid, owner)) return `You are at peace with ${st.players[owner].name}: no guerrillas in ${hp.name}.`;
        return null;
      }
      if (a.t === 'buy' || a.t === 'road' || a.t === 'promote') {
        const e = check(simProj(st, pid, 'buy'), pid, a); if (e) return e;
        if (a.to != null && a.to >= st.leaders.length) return 'New troops can join only a leader already in the field.';
        return null;
      }
      return 'Buy now: orders come next.';
    }
    if (st.step === 'sorders') {
      if (a.t === 'unorder') return my.orders.some(o => (a.leader != null ? o.leader === a.leader : o.leader == null && o.galley === a.galley)) ? null : 'There is no such order.';
      if (a.t === 'order') {
        const s = simProj(st, pid, 'move'), act = simOrderAct(a), e = check(s, pid, act); if (e) return e;
        const v = breachOf(s, pid, act); if (v != null) return `You are at peace with ${st.players[v].name}: no orders into their land or armies.`;
        // leaving a siege counts as a retreat (nowhereToRun): only into your own or unowned land
        if (act.t === 'move') { const L = st.leaders[act.leader], sg = (S.sieges || []).find(x => x.at === L.loc); if (sg && st.own[L.loc] !== pid && st.own[act.to] !== pid && st.own[act.to] !== -1) return 'Leaving a siege is a retreat: only into your own or unowned land.'; }
        return null;
      }
      return 'Give orders now: the reveal comes when everyone is done.';
    }
    if (st.step === 'sdiplo') {
      if (a.t === 'unoffer') return my.offers.some(o => o.to === a.to && (o.kind || 'peace') === (a.kind || 'peace')) ? null : 'There is no such offer.';
      if (a.t === 'offer') {
        if (my.offers.some(o => o.to === a.to && (o.kind || 'peace') === (a.kind || 'peace'))) return 'You already wrote that offer.';
        const s = simProj(st, pid, 'plain'); s.step = 'buy'; s.envoy = {};
        const e = check(s, pid, Object.assign({}, a, { t: 'propose' })); if (e) return e;
        const committed = my.offers.reduce((x, o) => x + (o.gold | 0), 0) + (a.gold | 0); if (committed > st.players[pid].gold) return 'Not enough talents for all your offers.';
        return null;
      }
      return 'Write your offers now.';
    }
    if (st.step === 'sanswer') {
      if (a.t === 'reply') { const o = S.offers[a.i]; return o && o.to === pid ? null : 'There is no such offer.'; }
      return 'Answer the offers made to you.';
    }
    return 'Not now.';
  }
  function choiceCheck(st, pid, w, a) {
    if (w.kind === 'pass') return typeof a.pass === 'boolean' ? null : 'Stay and fight, or pass through.';
    if (w.kind === 'swap') { if (typeof a.fight !== 'boolean') return 'Fight or retreat.'; if (!a.fight) { const opts = w.opts[pid] || []; if (!opts.length) return 'Nowhere to run: fight to the end!'; if (a.to != null && !opts.includes(a.to)) return 'Retreat only to your own or unowned land with no fighting in it.'; } return null; }
    if (w.kind === 'swapgo') return a.to === w.F.from || a.to === w.F.to ? null : 'Pick one of the two provinces.';
    if (w.kind === 'siege') { if (!['storm', 'dig', 'leave'].includes(a.siege)) return 'Storm, dig in, or leave.'; if (a.siege === 'leave') { const opts = retreatSpots(st, pid, w.at); if (!opts.length) return 'Nowhere to run: fight to the end!'; if (a.to != null && !opts.includes(a.to)) return 'Retreat only to your own or unowned land with no fighting in it.'; } return null; }
    return 'Not now.';
  }

  // ---------- doing it ----------
  function applySim(st, pid, a) {
    st.v++; const S = st.sim, my = S.priv[pid];
    if (a.t === 'step') { runTasks(st); return st; }
    if (a.t === 'timeout') { simTimeout(st, a.who); return st; }
    if (a.t === 'choose') { my.choice = defined({ pass: a.pass, fight: a.fight, to: a.to, siege: a.siege }); if (S.wait.who.every(q => st.players[q].out || S.priv[q].choice)) resolveWait(st); return st; }
    if (a.t === 'muster') { for (const id of Object.keys(a.armies || {})) { const u = a.armies[id]; st.leaders[id].u = { i: u.i | 0, c: u.c | 0, k: u.k | 0 }; } return st; }
    if (a.t === 'buy') {
      const n = a.n == null ? 1 : a.n, last = my.buys[my.buys.length - 1], troop = a.item === 'i' || a.item === 'c' || a.item === 'k';
      if (troop && last && last.t === 'buy' && last.item === a.item && last.to === a.to) last.n = (last.n || 1) + n;
      else my.buys.push(defined({ t: 'buy', item: a.item, at: a.at, n: n > 1 ? n : undefined, to: a.to }));
      return st;
    }
    if (a.t === 'road') { my.buys.push({ t: 'road', a: a.a, b: a.b }); return st; }
    if (a.t === 'promote') { my.buys.push({ t: 'promote', at: a.at }); return st; }
    if (a.t === 'unbuy') { my.buys.pop(); return st; }
    if (a.t === 'bid') { if (a.gold === 0) delete my.bids[a.band]; else my.bids[a.band] = a.gold; return st; }
    if (a.t === 'order') { my.orders.push(makeOrder(st, pid, a)); return st; }
    if (a.t === 'unorder') { my.orders = my.orders.filter(o => !(a.leader != null ? o.leader === a.leader : o.leader == null && o.galley === a.galley)); return st; }
    if (a.t === 'offer') { my.offers.push(defined({ to: a.to, kind: a.kind && a.kind !== 'peace' ? a.kind : undefined, years: a.years, free: (a.free || []).length ? a.free.slice() : undefined, back: (a.back || []).length ? a.back.slice() : undefined, leader: a.leader, gold: a.gold })); return st; }
    if (a.t === 'unoffer') { my.offers = my.offers.filter(o => !(o.to === a.to && (o.kind || 'peace') === (a.kind || 'peace'))); return st; }
    if (a.t === 'reply') { my.answers[a.i] = !!a.yes; return st; }
    if (a.t === 'done') { S.done[pid] = true; fx(st, 'ready', { pid }); if (living(st).every(q => S.done[q])) finishPhase(st); return st; }
    return st;
  }
  // timer: the last Caesar still deciding ran out of time; what he has is sent
  function simTimeout(st, q) {
    const S = st.sim, nm = st.players[q].name;
    fx(st, 'timeout', { pid: q });
    if (S.wait) { log(st, `⏳ Time is up for ${nm}: the cautious choice is made.`, q, true); S.priv[q].choice = defaultChoice(st, S.wait, q); if (S.wait.who.every(x => st.players[x].out || S.priv[x].choice)) resolveWait(st); return; }
    log(st, `⏳ Time is up for ${nm}: what they had is sent.`, q, true);
    S.done[q] = true; if (living(st).every(x => S.done[x])) finishPhase(st);
  }
  function defaultChoice(st, w, q) {
    if (w.kind === 'pass') return { pass: true };
    if (w.kind === 'swap') return (w.opts[q] || []).length ? { fight: false } : { fight: true };
    if (w.kind === 'swapgo') return { to: w.F.from };
    if (w.kind === 'siege') return { siege: 'dig' };
    return {};
  }

  // ---------- buys revealed: placed in token order, then the sealed bids ----------
  function simBuyReveal(st) {
    const S = st.sim;
    fx(st, 'phase', { step: 'buyReveal', round: st.round });
    for (const q of tokenOrder(st)) {
      const me = st.players[q];
      for (const a of S.priv[q].buys) {
        if (!ownsHome(st, q)) break;
        if (a.t === 'road') { if (st.own[a.a] === q && st.own[a.b] === q && st.city[a.a] && st.city[a.b] && !isRoad(st, a.a, a.b, q)) { st.roads.push({ a: a.a, b: a.b, pid: q }); fx(st, 'road', { pid: q, a: a.a, b: a.b }); log(st, `${me.name} paves a road from ${P[a.a].name} to ${P[a.b].name}.`, q); } continue; }
        if (a.t === 'promote') { if (!canPromote(st, q, a.at)) promote(st, q, a.at); continue; }
        const n = a.n || 1;
        if (me.gold < price(st, a.item) * n) { log(st, `${me.name} can no longer pay for ${NAME[a.item]}.`, q); continue; }
        if (a.item === 'gen' && genCount(st, q) >= GEN_CAP) continue;
        if (a.item === 'city' && (st.own[a.at] !== q || st.city[a.at])) continue;
        if (a.item === 'fort' && (st.own[a.at] !== q || !st.city[a.at] || st.fort[a.at])) continue;
        let to = a.to; if (to != null) { const L = st.leaders[to]; if (!L || !L.alive || L.pid !== q || L.loc !== me.home) to = undefined; }
        buy(st, q, a.item, a.at, n, to);
      }
    }
    simBids(st);
  }
  // sealedBid: the best bid takes each band (ties by token order); the guerrilla rules are checked after the bids
  function simBids(st) {
    const S = st.sim, market = mercMarket(st);
    for (const m of market) {
      const bids = tokenOrder(st).filter(q => S.priv[q] && S.priv[q].bids[m.id] != null).map(q => ({ pid: q, gold: S.priv[q].bids[m.id] }));
      if (!bids.length) continue;
      bids.sort((x, y) => y.gold - x.gold || rankOf(st, x.pid) - rankOf(st, y.pid));
      let won = null;
      for (const b of bids) { const why = mercBlocked(st, b.pid, m, b.gold); if (!why) { won = b; break; } log(st, `${st.players[b.pid].name}'s bid for the ${m.name} fails: ${why}.`, b.pid); }
      fx(st, 'bids', { band: m.id, name: m.name, bids: bids.map(b => ({ pid: b.pid, gold: b.gold })), winner: won ? won.pid : undefined });
      if (!won) { log(st, `Nobody takes the ${m.name} this round.`); continue; }
      const q = won.pid, me = st.players[q], hp = mercHome(m), mine = st.own[hp.id] === q, was = st.own[hp.id];
      me.gold -= won.gold; addUnits(st, hp.id, q, m.u, true);
      st.mercs = st.mercs && st.mercs.round === st.round ? st.mercs : { round: st.round, taken: [] }; st.mercs.taken.push(m.id);
      fx(st, 'merc', { pid: q, band: m.id, at: hp.id, u: m.u, guerrilla: !mine, cost: won.gold, name: m.name });
      log(st, `🔨 Sealed bids: ${me.name} wins the ${m.name} for ${won.gold} talents${bids.length > 1 ? ` (${bids.length} bids)` : ''}; ${mine ? `they muster in ${hp.name}` : `they rise as guerrillas in ${hp.name}${was >= 0 ? `, inside ${st.players[was].name}'s land` : ''}`}.`, q, !mine);
    }
  }
  function mercBlocked(st, q, m, gold) {
    const hp = mercHome(m), owner = st.own[hp.id];
    if (st.players[q].gold < gold) return 'not enough talents left';
    if (!ownsHome(st, q)) return 'their home is lost';
    if (owner !== q && owner >= 0 && atPeace(st, q, owner)) return `at peace with ${st.players[owner].name}`;
    if (presentPids(st, hp.id).some(x => x !== q && count(units(st, hp.id, x)))) return `${hp.name} is guarded`;
    return null;
  }

  // ---------- the reveal ----------
  function stayedAt(st, p, q) { const s = st.sim.stay[p + ':' + q], u = units(st, p, q); return s ? { i: Math.min(s.i, u.i), c: Math.min(s.c, u.c), k: Math.min(s.k, u.k) } : Z(); }
  function simReveal(st) {
    const S = st.sim, groups = [];
    for (const q of tokenOrder(st)) {
      const s = simProj(st, q, 'plain');
      for (const o of S.priv[q].orders) {
        const act = o.leader == null ? { t: 'sail', galley: o.galley, to: o.to } : { t: 'move', leader: o.leader, i: o.u.i, c: o.u.c, k: o.u.k, to: o.to };
        if (check(s, q, act) || breachOf(s, q, act) != null) { log(st, `An order of ${st.players[q].name}'s can no longer be carried out.`, q); continue; }
        projOrder(s, q, o);
        groups.push(Object.assign({ id: groups.length, pid: q, st: 'go' }, clone(o)));
      }
    }
    // boughtStay / holdFirm: every soldier who isn't marching stays put (troops bought this round too)
    S.stay = {};
    for (let p = 0; p < P.length; p++) for (const k of Object.keys(st.army[p])) {
      const q = +k, u = units(st, p, q), out = sumU(groups.filter(g => g.pid === q && g.leader != null && g.from === p)), left = { i: u.i - out.i, c: u.c - out.c, k: u.k - out.k };
      if (count(left) > 0) S.stay[p + ':' + q] = left;
    }
    S.sailed = groups.filter(g => g.galley != null).map(g => g.galley);
    S.groups = groups; S.tasks = [];
    // swaps: A marches X->Y while B marches Y->X (pairs in token order)
    const edges = {}, landish = g => g.leader != null && g.mode !== 'sea';
    for (const g of groups) if (landish(g)) { const key = g.from + '>' + g.to; edges[key] = edges[key] || {}; (edges[key][g.pid] = edges[key][g.pid] || []).push(g.id); }
    const used = new Set();
    for (const key of Object.keys(edges)) {
      const [X, Y] = key.split('>').map(Number), rev = Y + '>' + X; if (!edges[rev]) continue;
      for (const a of tokenOrder(st)) {
        if (!edges[key][a] || used.has(key + ':' + a)) continue;
        for (const b of tokenOrder(st)) {
          if (!edges[rev][b] || used.has(rev + ':' + b) || !hostile(st, a, b)) continue;
          used.add(key + ':' + a); used.add(rev + ':' + b);
          for (const id of edges[key][a].concat(edges[rev][b])) groups[id].sw = true;
          S.tasks.push({ k: 'swap', A: { pid: a, from: X, to: Y, ids: edges[key][a] }, B: { pid: b, from: Y, to: X, ids: edges[rev][b] } });
          break;
        }
      }
    }
    S.tasks.push({ k: 'ambushes' }, { k: 'move' }, { k: 'battles' }, { k: 'diplomacy' });
    for (const q of living(st)) S.priv[q] = blankPriv();
    S.done = {}; st.step = 'sreveal';
    fx(st, 'orders', { list: groups.map(g => defined({ pid: g.pid, leader: g.leader, galley: g.galley, u: g.u, from: g.from, to: g.to, path: g.path, mode: g.mode, attack: g.leader != null && (enemyHere(st, g.to, g.pid) || (st.own[g.to] !== g.pid && st.own[g.to] !== -1)) })) });
    log(st, `📜 The orders are revealed: ${groups.length ? groups.length + ' march' + (groups.length > 1 ? 'es' : '') : 'nobody marches'}.`, null, true);
  }
  function runTasks(st) {
    const S = st.sim;
    while (st.phase === 'play' && st.step === 'sreveal' && !S.wait) {
      for (const g of S.groups) if (g.st === 'go' && (st.players[g.pid].out || (g.leader != null && (!st.leaders[g.leader].alive || st.leaders[g.leader].pid !== g.pid)))) g.st = 'stop';
      const t = S.tasks.shift(); if (!t) { enterPhase(st, 'sdiplo'); return; }
      S.cur = t.k;
      if (runTask(st, t)) return;
    }
  }
  function runTask(st, t) {
    const S = st.sim;
    if (t.k === 'swap') return simSwap(st, t);
    if (t.k === 'ambushes') { const list = []; for (const g of S.groups) { if (g.st !== 'go' || g.sw || !(g.via || []).length) continue; const i = nextContested(st, g, 0); if (i >= 0) list.push({ k: 'ambush', g: g.id, i }); } S.tasks.unshift(...list); return false; }
    if (t.k === 'ambush') return simAmbush(st, t);
    if (t.k === 'move') return simMove(st);
    if (t.k === 'battles') { S.tasks.unshift(...battleList(st)); return false; }
    if (t.k === 'battle') return simBattle(st, t);
    if (t.k === 'diplomacy') {
      // a captured Caesar's armies change sides where they stand: any new enemies sharing a province fight now
      const more = battleList(st).filter(b => b.sea || !(S.sieges || []).some(x => x.at === b.at));
      if (more.length && (t.again | 0) < 3) { S.tasks.unshift(...more, Object.assign({}, t, { again: (t.again | 0) + 1 })); return false; }
      simConquer(st); if (st.phase !== 'play') return true; st.players.forEach(p => (p.income = income(st, p.id))); enterPhase(st, 'sdiplo'); return true; }
    return false;
  }
  // a roll (one die, or one per unit with big battles) from one army at another; the hits are only recorded here
  function rollAt(st, su, tu, adv) {
    const dice = st.opts.bigBattles ? total(withG(su)) : 1, pool = withG(tu), shots = [];
    for (let d = 0; d < dice; d++) {
      if (!total(pool)) break;
      const kind = pickTarget(pool, adv), nd = Math.min(6, need(kind, adv)), roll = nd <= 1 ? 0 : d6(st), hit = nd <= 1 || roll >= nd; // a 6 always hits (simultaneous mode)
      if (hit) pool[kind]--;
      shots.push({ kind, need: Math.max(1, nd), roll, hit });
    }
    return shots;
  }
  // advantage between two armies: catapults, regiment, oathbreaker, leaderless, walls; snow −1 for an army marching in
  function simAdv(st, a, ua, b, ub, o) {
    o = o || {};
    const fa = (ua.k | 0) + regiment(ua) + (oathbreaker(st, b) ? 1 : 0) + (o.unledB ? 1 : 0) + (o.wallsA ? 1 : 0);
    const fb = (ub.k | 0) + regiment(ub) + (oathbreaker(st, a) ? 1 : 0) + (o.unledA ? 1 : 0) + (o.wallsB ? 1 : 0);
    return Math.max(0, fa - fb) - (o.snowA ? 1 : 0);
  }
  function hitGroups(st, gs, kind) {
    const g = gs.filter(x => x.u[kind] > 0).sort((x, y) => y.u[kind] - x.u[kind] || x.id - y.id)[0]; if (!g) return;
    g.u[kind]--; takeUnits(st, g.from, g.pid, unit1(kind));
  }
  // nowhereToRun: a retreat goes only into your own or unowned land next door with no fighting: no battle there, no
  // attack heading there and no siege on (and never someone else's land)
  function involved(st, p, pid) {
    const S = st.sim, pids = presentPids(st, p).filter(q => count(units(st, p, q)));
    if (pids.some(a => pids.some(b => hostile(st, a, b))) || pids.some(q => hostile(st, q, pid))) return true;
    if ((S.sieges || []).some(x => x.at === p)) return true;
    if (S.groups.some(g => g.st === 'go' && g.leader != null && g.to === p && g.pid !== pid)) return true;
    if (S.tasks.some(t => t.k === 'battle' && !t.sea && t.at === p)) return true;
    return false;
  }
  function retreatSpots(st, pid, from, not) { return P[from].adj.filter(q => q !== not && (st.own[q] === pid || st.own[q] === -1) && !involved(st, q, pid)); }
  // ---------- swap: two armies trade places ----------
  function swapSides(st, t) { const S = st.sim; return { ga: t.A.ids.map(i => S.groups[i]).filter(g => g.st === 'go'), gb: t.B.ids.map(i => S.groups[i]).filter(g => g.st === 'go') }; }
  function swapRound(st, t, n) {
    const { ga, gb } = swapSides(st, t), ua = sumU(ga), ub = sumU(gb);
    const sa = rollAt(st, ua, ub, simAdv(st, t.A.pid, ua, t.B.pid, ub)), sb = rollAt(st, ub, ua, simAdv(st, t.B.pid, ub, t.A.pid, ua));
    for (const s of sa) if (s.hit) hitGroups(st, gb, s.kind);
    for (const s of sb) if (s.hit) hitGroups(st, ga, s.kind);
    fx(st, 'swap', { rule: 'swap', round: n, a: { pid: t.A.pid, from: t.A.from, to: t.A.to }, b: { pid: t.B.pid, from: t.B.from, to: t.B.to }, shots: sa.map(s => Object.assign({ who: 'a' }, s)).concat(sb.map(s => Object.assign({ who: 'b' }, s))), left: { a: sumU(ga), b: sumU(gb) } });
  }
  // after a swap round: did one side (or both) lose every soldier?
  function swapOver(st, t) {
    const { ga, gb } = swapSides(st, t), na = count(sumU(ga)), nb = count(sumU(gb));
    if (na && nb) return false;
    const fin = (W, Lz, gw, gl) => {
      st.players[W.pid].wins = (st.players[W.pid].wins || 0) + 1;
      log(st, `${st.players[W.pid].name} wins the clash on the road between ${P[W.from].name} and ${P[W.to].name}!`, W.pid, true);
      fx(st, 'won', { sea: false, at: Lz.from, winner: W.pid, loser: Lz.pid, swap: true });
      for (const g of gl) { g.st = 'stop'; const L = st.leaders[g.leader]; if (L && L.alive) capture(st, L, W.pid); }
      void gw;
    };
    if (!na && !nb) { for (const g of ga.concat(gb)) g.st = 'stop'; fx(st, 'draw', { at: t.A.from, swap: true }); log(st, 'Both legions are destroyed on the road. Their leaders ride home.'); return true; }
    if (na) fin(t.A, t.B, ga, gb); else fin(t.B, t.A, gb, ga);
    return true;
  }
  function simSwap(st, t) {
    const S = st.sim, { ga, gb } = swapSides(st, t); if (!ga.length || !gb.length) { for (const g of ga.concat(gb)) g.sw = false; return false; }
    log(st, `⚔️ Swap! ${st.players[t.A.pid].name} and ${st.players[t.B.pid].name} march into each other between ${P[t.A.from].name} and ${P[t.B.from].name}: one round.`, null, true);
    swapRound(st, t, 1);
    if (swapOver(st, t)) return true;
    S.wait = { kind: 'swap', who: [t.A.pid, t.B.pid], task: t, opts: { [t.A.pid]: retreatSpots(st, t.A.pid, t.A.from, t.B.from), [t.B.pid]: retreatSpots(st, t.B.pid, t.B.from, t.A.from) } };
    return true;
  }
  function fightSwap(st, t) { let n = 2; while (n < 300 && !swapOver(st, t)) swapRound(st, t, n++); }
  // ---------- passThrough: an ambush on the road ----------
  function contested(st, M, pid) {
    const S = st.sim, own = st.own[M];
    if (own >= 0 && hostile(st, pid, own)) return true;
    if (S.groups.some(h => h.st === 'go' && h.leader != null && h.to === M && hostile(st, pid, h.pid))) return true;
    const stayers = Object.keys(st.army[M]).map(Number).filter(q => hostile(st, pid, q) && count(stayedAt(st, M, q)));
    return stayers.length > 0 && S.groups.some(h => h.st === 'go' && h.leader != null && h.to === M);
  }
  function ambusher(st, M, pid) {
    const S = st.sim; let best = null;
    for (const q of tokenOrder(st)) {
      if (!hostile(st, pid, q)) continue;
      const arr = sumU(S.groups.filter(h => h.st === 'go' && h.pid === q && h.leader != null && h.to === M)), here = stayedAt(st, M, q), u = { i: arr.i + here.i, c: arr.c + here.c, k: arr.k + here.k };
      if (count(u) && (!best || count(u) > count(best.u))) best = { pid: q, u };
    }
    return best;
  }
  const nextContested = (st, g, from) => { for (let i = from; i < g.via.length; i++) if (contested(st, g.via[i], g.pid)) return i; return -1; };
  function simAmbush(st, t) {
    const S = st.sim, g = S.groups[t.g]; if (g.st !== 'go') return false;
    const M = g.via[t.i], sh = contested(st, M, g.pid) ? ambusher(st, M, g.pid) : null;
    if (!sh) { const j = nextContested(st, g, t.i + 1); if (j >= 0) S.tasks.unshift({ k: 'ambush', g: g.id, i: j }); return false; }
    const shots = rollAt(st, sh.u, g.u, simAdv(st, sh.pid, sh.u, g.pid, g.u));
    for (const s of shots) if (s.hit) hitGroups(st, [g], s.kind);
    fx(st, 'ambush', { rule: 'passThrough', pid: g.pid, by: sh.pid, at: M, from: g.from, to: g.to, leader: g.leader, shots, left: Object.assign({}, g.u) });
    log(st, `🏹 Ambush on the road! ${st.players[sh.pid].name} strikes ${st.players[g.pid].name}'s legion passing through ${P[M].name}: ${shots.filter(s => s.hit).length} hit${shots.filter(s => s.hit).length === 1 ? '' : 's'}.`, sh.pid, true);
    if (!count(g.u)) { g.st = 'stop'; log(st, `The legion is cut down on the road; its leaders turn back to ${P[g.from].name}.`, g.pid); return true; }
    S.wait = { kind: 'pass', who: [g.pid], g: g.id, at: M, i: t.i, by: sh.pid };
    return true;
  }
  // ---------- the waits: everyone involved has chosen ----------
  function resolveWait(st) {
    const S = st.sim, w = S.wait, ch = q => (st.players[q].out ? defaultChoice(st, w, q) : S.priv[q].choice || defaultChoice(st, w, q));
    S.wait = null;
    const picks = {}; for (const q of w.who) picks[q] = ch(q);
    for (const q of w.who) if (S.priv[q]) S.priv[q].choice = null;
    if (w.kind === 'pass') {
      const g = S.groups[w.g];
      if (picks[g.pid].pass) { log(st, `${st.players[g.pid].name}'s legion presses on through ${P[w.at].name}.`, g.pid); fx(st, 'choice', { kind: 'pass', pid: g.pid, at: w.at, pass: true }); const j = nextContested(st, g, w.i + 1); if (j >= 0) S.tasks.unshift({ k: 'ambush', g: g.id, i: j }); }
      else { const idx = g.via.indexOf(w.at); g.to = w.at; g.path = g.path.slice(0, idx + 1); g.via = g.via.slice(0, idx); g.nofirst = true; fx(st, 'choice', { kind: 'pass', pid: g.pid, at: w.at, pass: false }); log(st, `${st.players[g.pid].name}'s legion stays to fight in ${P[w.at].name}.`, g.pid); }
      return;
    }
    if (w.kind === 'swap') {
      const t = w.task, A = t.A, B = t.B;
      // nowhereToRun: a retreat with nowhere to go is refused; that army fights on
      const fa = picks[A.pid].fight || !(w.opts[A.pid] || []).length, fb = picks[B.pid].fight || !(w.opts[B.pid] || []).length;
      for (const [X, f] of [[A, fa], [B, fb]]) if (f && !picks[X.pid].fight) { fx(st, 'nowhere', { pid: X.pid, at: X.from }); log(st, `Nowhere to run: ${st.players[X.pid].name} must fight to the end!`, X.pid, true); }
      fx(st, 'choice', { kind: 'swap', a: { pid: A.pid, fight: fa }, b: { pid: B.pid, fight: fb } });
      const { ga, gb } = swapSides(st, t);
      if (!fa && !fb) { for (const g of ga.concat(gb)) g.swapWith = g.pid === A.pid ? B.pid : A.pid; log(st, `Both fall back from the clash, and the two armies switch places.`, null); return; }
      if (fa && fb) { log(st, 'Both stand and fight to the finish!', null, true); fightSwap(st, t); return; }
      const F = fa ? A : B, R = fa ? B : A, gf = fa ? ga : gb, gr = fa ? gb : ga;
      // runaway: the fighter's parting shot at the one who runs
      const uf = sumU(gf), ur = sumU(gr), shots = rollAt(st, uf, ur, simAdv(st, F.pid, uf, R.pid, ur));
      for (const s of shots) if (s.hit) hitGroups(st, gr, s.kind);
      fx(st, 'parting', { rule: 'runaway', at: R.from, by: F.pid, pid: R.pid, shots, left: sumU(gr) });
      log(st, `🏃 ${st.players[R.pid].name} runs from the clash; ${st.players[F.pid].name} strikes at them as they go (a run-away attack).`, F.pid, true);
      const opts = w.opts[R.pid], to = opts.includes(picks[R.pid].to) ? picks[R.pid].to : opts[0];
      for (const g of gr) { g.to = to; g.path = [{ p: to }]; g.via = []; g.mode = 'land'; g.noParting = true; g.retreat = true; }
      S.wait = { kind: 'swapgo', who: [F.pid], F, R, rTo: to };
      return;
    }
    if (w.kind === 'swapgo') {
      const S2 = st.sim, gf = w.F.ids.map(i => S2.groups[i]).filter(g => g.st === 'go'), to = picks[w.F.pid].to;
      fx(st, 'choice', { kind: 'swapgo', pid: w.F.pid, to });
      if (to === w.F.from) { for (const g of gf) g.st = 'stop'; log(st, `${st.players[w.F.pid].name} turns back to ${P[w.F.from].name}.`, w.F.pid); }
      else { for (const g of gf) g.noParting = true; log(st, `${st.players[w.F.pid].name} marches on to ${P[w.F.to].name}.`, w.F.pid); }
      return;
    }
    if (w.kind === 'siege') {
      const p = w.at, owner = st.own[p], stay = [];
      for (const q of w.who) {
        if (st.players[q].out || !count(units(st, p, q))) continue;
        const c = picks[q], spots = retreatSpots(st, q, p);
        if (c.siege === 'leave' && spots.length) {
          const to = spots.includes(c.to) ? c.to : spots[0], u = units(st, p, q), du = units(st, p, owner);
          // leaveSiege: the defenders' parting shot at the besiegers as they go
          const shots = rollAt(st, du, u, simAdv(st, owner, du, q, u, { wallsA: !!st.fort[p] }));
          for (const s of shots) if (s.hit) takeUnits(st, p, q, unit1(s.kind));
          fx(st, 'parting', { rule: 'leaveSiege', at: p, by: owner, pid: q, shots, left: units(st, p, q) });
          log(st, `${st.players[q].name} lifts the siege of ${P[p].name}; the defenders fire as they go.`, owner, true);
          const left = units(st, p, q), ls = leadersAt(st, p, q);
          takeUnits(st, p, q, left); addUnits(st, to, q, left, true); ls.forEach(l => { l.loc = to; l.moved = true; });
          fx(st, 'smove', { list: [{ pid: q, leaders: ls.map(l => l.id), u: left, from: p, to, path: [{ p: to }], mode: 'land' }] });
        } else { if (c.siege === 'leave') { fx(st, 'nowhere', { pid: q, at: p }); log(st, `Nowhere to run: ${st.players[q].name} must fight to the end!`, q, true); stay.push({ q, storm: true }); } else stay.push({ q, storm: c.siege === 'storm' }); }
      }
      const others = stay.filter(x => count(units(st, p, x.q)) && hostile(st, x.q, owner));
      if (!others.length) { S.sieges = S.sieges.filter(x => x.at !== p); simConquerAt(st, p); return; }
      if (others.some(x => x.storm)) { log(st, `${others.filter(x => x.storm).map(x => st.players[x.q].name).join(' and ')} storm${others.filter(x => x.storm).length > 1 ? '' : 's'} ${P[p].name}!`, others[0].q, true); fx(st, 'choice', { kind: 'siege', at: p, siege: 'storm' }); S.tasks.unshift({ k: 'battle', at: p, sea: false, storm: true, cont: true, old: w.old }); return; }
      // digIn: the siege lasts across rounds and the defenders are trapped
      const sg = S.sieges.find(x => x.at === p);
      if (sg) sg.by = others.map(x => x.q); else S.sieges.push({ at: p, by: others.map(x => x.q), since: st.round });
      fx(st, 'dig', { rule: 'digIn', at: p, by: others.map(x => x.q), owner });
      log(st, `⛏️ Dug in: ${P[p].name} is besieged and its defenders are trapped.`, others[0].q, true);
      return;
    }
  }
  // ---------- every march moves at once (after the parting shots) ----------
  function simMove(st) {
    const S = st.sim, go = S.groups.filter(g => g.st === 'go');
    if (!go.length) return false;
    for (const P0 of tokenOrder(st)) {
      const froms = [...new Set(go.filter(g => g.pid === P0 && g.leader != null && !g.noParting).map(g => g.from))];
      for (const X of froms) {
        const leaving = go.filter(g => g.pid === P0 && g.leader != null && !g.noParting && g.from === X && g.st === 'go');
        const sg = (S.sieges || []).find(x => x.at === X);
        // breakout: trapped defenders leave; the besiegers fire at them. leaveSiege: besiegers leave; the defenders fire.
        if (sg) {
          const isDef = st.own[X] === P0, shooters = isDef ? sg.by.filter(q => hostile(st, q, P0) && count(units(st, X, q))) : [st.own[X]].filter(q => q >= 0 && hostile(st, q, P0) && count(units(st, X, q)) && sg.by.includes(P0));
          for (const q of shooters) {
            const tu = sumU(leaving); if (!count(tu)) break;
            const out = sumU(go.filter(g => g.pid === q && g.from === X && g.leader != null)), here = units(st, X, q), su = { i: here.i - out.i, c: here.c - out.c, k: here.k - out.k }; if (!count(su)) continue;
            const shots = rollAt(st, su, tu, simAdv(st, q, su, P0, tu, { wallsA: !isDef && !!st.fort[X] }));
            for (const s of shots) if (s.hit) hitGroups(st, leaving, s.kind);
            fx(st, 'parting', { rule: isDef ? 'breakout' : 'leaveSiege', at: X, by: q, pid: P0, shots, left: sumU(leaving) });
            log(st, isDef ? `💥 Break-out! ${st.players[P0].name}'s troops burst out of ${P[X].name}; the besiegers fire as they go.` : `${st.players[P0].name} lifts the siege of ${P[X].name}; the defenders fire as they go.`, q, true);
          }
        }
        // parting: an enemy marching into the province you leave gets one free roll at you
        const shooters = tokenOrder(st).filter(q => hostile(st, q, P0) && go.some(h => h.pid === q && h.leader != null && h.to === X && h.st === 'go') && !leaving.every(g => g.swapWith === q));
        for (const q of shooters) {
          const tu = sumU(leaving); if (!count(tu)) break;
          const su = sumU(go.filter(h => h.pid === q && h.leader != null && h.to === X && h.st === 'go'));
          if (!count(su)) continue;
          const shots = rollAt(st, su, tu, simAdv(st, q, su, P0, tu));
          for (const s of shots) if (s.hit) hitGroups(st, leaving, s.kind);
          fx(st, 'parting', { rule: 'parting', at: X, by: q, pid: P0, shots, left: sumU(leaving) });
          log(st, `🏹 Parting shot! ${st.players[q].name} strikes ${st.players[P0].name}'s army as it leaves ${P[X].name}: ${shots.filter(s => s.hit).length} hit${shots.filter(s => s.hit).length === 1 ? '' : 's'}.`, q, true);
        }
      }
    }
    const list = [];
    for (const g of go) {
      if (g.st !== 'go') continue;
      if (g.leader == null) { const gl = st.galleys[g.galley]; if (!gl || !gl.alive) { g.st = 'stop'; continue; } gl.sea = g.to; gl.moved = true; g.st = 'done'; list.push({ pid: g.pid, galley: g.galley, from: g.from, to: g.to, path: g.path, sea: true }); continue; }
      const L = st.leaders[g.leader];
      takeUnits(st, g.from, g.pid, g.u); addUnits(st, g.to, g.pid, g.u, true);
      L.loc = g.to; L.moved = true; L.u = Object.assign(Z(), g.u);
      if (g.galley != null) { const gl = st.galleys[g.galley]; if (gl && gl.alive) { gl.sea = g.gsea; gl.moved = true; } }
      g.st = 'done';
      list.push(defined({ pid: g.pid, leaders: [g.leader], u: Object.assign({}, g.u), from: g.from, to: g.to, path: g.path, mode: g.mode, galley: g.galley, retreat: g.retreat }));
    }
    if (list.length) { fx(st, 'smove', { list }); log(st, `🥁 ${list.length} march${list.length > 1 ? 'es move' : ' moves'} at once.`); }
    return true;
  }
  // ---------- battles, in token order ----------
  function battleList(st) {
    const S = st.sim, out = [];
    for (let p = 0; p < P.length; p++) {
      const ps = presentPids(st, p).filter(q => count(units(st, p, q)));
      if (!ps.some(a => ps.some(b => hostile(st, a, b)))) continue;
      out.push({ k: 'battle', at: p, sea: false, nofirst: S.groups.some(g => g.st === 'done' && g.to === p && g.nofirst), key: Math.min(...ps.map(q => rankOf(st, q))) });
    }
    for (let z = 0; z < SEA.length; z++) {
      const ps = [...new Set(galleysAt(st, z).map(g => g.pid))];
      if (!ps.some(a => ps.some(b => hostile(st, a, b)))) continue;
      out.push({ k: 'battle', at: z, sea: true, key: Math.min(...ps.map(q => rankOf(st, q))) });
    }
    return out.map((t, i) => Object.assign(t, { n: i })).sort((a, b) => a.key - b.key || a.n - b.n);
  }
  const ROUNDS_PER_STEP = 18;
  function simBattle(st, t) {
    const S = st.sim, p = t.at, sea = t.sea;
    const unitsOf = q => (sea ? { g: galleysAt(st, p, q).length, i: 0, c: 0, k: 0 } : withG(units(st, p, q)));
    const sides = tokenOrder(st).filter(q => total(unitsOf(q)) > 0);
    if (!sides.some(a => sides.some(b => hostile(st, a, b)))) { if (t.cont) S.sieges = S.sieges.filter(x => x.at !== p || count(units(st, p, st.own[p]))); return false; }
    const owner = sea ? -1 : st.own[p];
    if (!sea && st.opts.sieges && st.city[p] && owner >= 0 && sides.includes(owner)) return simSiege(st, t, sides, owner, unitsOf);
    const stayedOf = q => (sea ? { g: galleysAt(st, p, q).filter(x => !S.sailed.includes(x.id)).length, i: 0, c: 0, k: 0 } : withG(stayedAt(st, p, q)));
    const big = list => list.slice().sort((x, y) => total(unitsOf(y)) - total(unitsOf(x)) || rankOf(st, x) - rankOf(st, y))[0];
    const def = sides.includes(owner) ? owner : big(sides), att = big(sides.filter(q => q !== def && hostile(st, q, def))) ?? big(sides.filter(q => q !== def));
    if (!t.cont) {
      const arrived = sides.some(q => total(unitsOf(q)) > total(stayedOf(q)));
      t.first = !t.nofirst && arrived ? sides.filter(q => total(stayedOf(q)) > 0) : [];
      const reinf = t.first.some(q => total(unitsOf(q)) > total(stayedOf(q)));
      t.rule = t.nofirst ? 'nofirst' : t.first.length ? (reinf ? 'reinforce' : 'holdFirm') : sides.length > 2 ? 'melee' : sides.includes(owner) || sea ? 'clash' : 'meet';
      fx(st, 'battle', { sea, at: p, att, def, sides, rule: t.rule, first: t.first, simul: true });
      log(st, `⚔️ Battle ${sea ? 'at sea in ' + SEA[p].name : 'for ' + P[p].name}: ${sides.map(q => st.players[q].name).join(' against ')}.`, att);
      if (t.first.length) { const who = {}; t.first.forEach(q => (who[q] = stayedOf(q))); simRoundAll(st, t, sides, who, unitsOf, att, def, owner, true); }
      t.rounds = 0;
    }
    let n = 0;
    while (n++ < ROUNDS_PER_STEP && t.rounds++ < 400) {
      const alive = sides.filter(q => total(unitsOf(q)) > 0); if (!alive.some(a => alive.some(b => hostile(st, a, b)))) break;
      const who = {}; alive.forEach(q => (who[q] = unitsOf(q)));
      simRoundAll(st, t, sides, who, unitsOf, att, def, owner, false);
    }
    const alive = sides.filter(q => total(unitsOf(q)) > 0);
    if (alive.some(a => alive.some(b => hostile(st, a, b))) && t.rounds < 400) { S.tasks.unshift(Object.assign({}, t, { cont: true })); return true; }
    endSimBattle(st, p, sea, sides, alive, att, def, owner);
    return true;
  }
  // melee targets: at the owner while he has troops there, else (and for the owner) the biggest enemy army (ties: token)
  function aims(st, sides, cur, owner) {
    const out = {}, ownerIn = owner >= 0 && sides.includes(owner) && total(cur[owner]) > 0;
    for (const q of sides) {
      if (!total(cur[q])) continue;
      const foes = sides.filter(r => r !== q && total(cur[r]) > 0 && hostile(st, q, r)); if (!foes.length) continue;
      out[q] = ownerIn && q !== owner && foes.includes(owner) ? owner : foes.sort((x, y) => total(cur[y]) - total(cur[x]) || rankOf(st, x) - rankOf(st, y))[0];
    }
    return out;
  }
  // one round: the sides in `who` roll (with those units) at once; the hits are taken together
  function simRoundAll(st, t, sides, who, unitsOf, att, def, owner, volley, only) {
    const p = t.at, sea = t.sea, cur = {}; sides.forEach(q => (cur[q] = unitsOf(q)));
    const aim = only || aims(st, sides, cur, owner), pend = {}; sides.forEach(q => (pend[q] = Object.assign({}, cur[q])));
    const shots = [];
    for (const q of sides) {
      const su = who[q], tq = aim[q]; if (!su || !total(su) || tq == null || !total(pend[tq])) continue;
      const stay = sea ? null : stayedAt(st, p, q);
      const adv = sea ? 0 : simAdv(st, q, su, tq, cur[tq], { wallsA: !!st.fort[p] && owner === q, wallsB: !!st.fort[p] && owner === tq, unledA: unled(st, p, q), unledB: unled(st, p, tq), snowA: st.weather.land[p] === 'snow' && !count(stay) });
      const dice = st.opts.bigBattles ? total(su) : 1;
      for (let d = 0; d < dice; d++) {
        const pool = pend[tq]; if (!total(pool)) break;
        const kind = pickTarget(pool, adv), nd = Math.min(6, need(kind, adv)), roll = nd <= 1 ? 0 : d6(st), hit = nd <= 1 || roll >= nd; // a 6 always hits (simultaneous mode)
        if (hit) pool[kind]--;
        shots.push({ who: q === att ? 'att' : q === def ? 'def' : 'x', pid: q, tgt: tq, kind, need: Math.max(1, nd), roll, hit });
      }
    }
    for (const s of shots) if (s.hit) { if (sea) { const g = galleysAt(st, p, s.tgt)[0]; if (g) g.alive = false; } else takeUnits(st, p, s.tgt, unit1(s.kind)); }
    const leftBy = {}; sides.forEach(q => (leftBy[q] = unitsOf(q)));
    fx(st, 'round', { sea, at: p, att, def, shots, left: { att: leftBy[att] || G0(), def: leftBy[def] || G0() }, leftBy, volley: !!volley, rule: t.rule, simul: true });
  }
  function endSimBattle(st, p, sea, sides, alive, att, def, owner) {
    const S = st.sim;
    S.sieges = (S.sieges || []).filter(x => x.at !== p || sea);
    if (!alive.length) { // draw: nobody wins; the leaders who don't own the province go home
      fx(st, 'draw', { sea, at: p });
      log(st, `Every army ${sea ? 'in ' + SEA[p].name : 'in ' + P[p].name} is destroyed: nobody wins.`, null, true);
      if (!sea) for (const l of st.leaders) if (l.alive && l.loc === p && l.pid !== owner) { l.loc = st.players[l.pid].home; l.moved = true; }
      return;
    }
    if (alive.length > 1) return; // only treaty partners are left standing
    const W = alive[0], loser = W === def ? att : def;
    st.players[W].wins = (st.players[W].wins || 0) + 1;
    log(st, `${st.players[W].name} wins the battle ${sea ? 'in ' + SEA[p].name : 'for ' + P[p].name}!`, W, true);
    fx(st, 'won', { sea, at: p, winner: W, loser: loser != null ? loser : sides.find(q => q !== W), simul: true });
    if (sea) return;
    for (const q of sides) if (q !== W && hostile(st, q, W)) for (const l of leadersAt(st, p, q)) { capture(st, l, W); if (st.phase !== 'play') return; }
    if (st.own[p] !== W && leadersAt(st, p, W).length) conquer(st, p, W);
  }
  // ---------- sieges (opts.sieges): a city whose owner's troops defend it ----------
  function simSiege(st, t, sides, owner, unitsOf) {
    const S = st.sim, p = t.at, old = t.cont ? t.old : (S.sieges || []).some(x => x.at === p);
    const attackers = sides.filter(q => hostile(st, q, owner));
    const big = list => list.slice().sort((x, y) => total(unitsOf(y)) - total(unitsOf(x)) || rankOf(st, x) - rankOf(st, y))[0];
    const att = big(attackers), def = owner;
    if (!t.cont) {
      t.old = old; t.rule = old ? 'digIn' : 'siege';
      fx(st, 'battle', { sea: false, at: p, att, def, sides, rule: t.rule, siege: true, first: [owner], simul: true });
      log(st, old ? `🏰 The siege of ${P[p].name} goes on: the defenders fire first.` : `🏰 Siege! ${st.players[att].name} attacks the city of ${P[p].name}: the defenders fire first.`, att, true);
      // siegeRelief: the owner's troops marching into a besieged city take one roll from the besiegers first
      if (old) {
        const st0 = stayedAt(st, p, owner), cur = units(st, p, owner), arr = { i: cur.i - st0.i, c: cur.c - st0.c, k: cur.k - st0.k };
        const bes = big(attackers.filter(q => count(stayedAt(st, p, q))));
        if (count(arr) && bes != null) {
          const su = stayedAt(st, p, bes), shots = rollAt(st, su, arr, simAdv(st, bes, su, owner, arr));
          for (const s of shots) if (s.hit) takeUnits(st, p, owner, unit1(s.kind));
          fx(st, 'parting', { rule: 'siegeRelief', at: p, by: bes, pid: owner, shots, left: units(st, p, owner) });
          log(st, `🛡️ Relief for ${P[p].name}! The besiegers fire at the column marching in.`, bes, true);
        }
      }
    }
    const exchange = () => {
      // siege: the defenders fire first (even if they just marched in), then the surviving attackers
      const cur = {}; sides.forEach(q => (cur[q] = unitsOf(q)));
      const dAim = {}; dAim[owner] = big(attackers.filter(q => total(cur[q]) > 0));
      if (dAim[owner] != null) simRoundAll(st, t, sides, { [owner]: unitsOf(owner) }, unitsOf, att, def, owner, false, dAim);
      if (!total(unitsOf(owner))) return;
      // siegeSupport: troops that marched in to support a dug-in siege don't attack the round they arrive
      const who = {}, aAim = {};
      for (const q of attackers) { const u = t.old ? withG(stayedAt(st, p, q)) : unitsOf(q); if (total(u)) { who[q] = u; aAim[q] = owner; } }
      if (Object.keys(who).length) simRoundAll(st, t, sides, who, unitsOf, att, def, owner, false, aAim);
    };
    const over = () => !total(unitsOf(owner)) || !attackers.some(q => total(unitsOf(q)));
    if (t.storm) {
      let n = 0; if (t.rounds == null) t.rounds = 0;
      while (!over() && n++ < 9 && t.rounds++ < 400) exchange();
      if (!over() && t.rounds < 400) { S.tasks.unshift(Object.assign({}, t, { cont: true })); return true; }
    } else exchange();
    if (over()) {
      const alive = sides.filter(q => total(unitsOf(q)) > 0);
      if (total(unitsOf(owner)) || !alive.some(a => alive.some(b => hostile(st, a, b)))) { endSimBattle(st, p, false, sides, alive, att, def, owner); return true; }
      // the owner is gone but attackers still fight each other: an open battle
      S.sieges = S.sieges.filter(x => x.at !== p);
      S.tasks.unshift({ k: 'battle', at: p, sea: false, nofirst: true, key: 0 });
      return true;
    }
    S.wait = { kind: 'siege', who: attackers.filter(q => total(unitsOf(q)) > 0), at: p, old: t.old };
    return true;
  }
  // conquests after the battles: lone enemy leaders are taken; a legion alone in a province takes it (token order)
  function simConquerAt(st, p) {
    for (const q of tokenOrder(st)) {
      if (!count(units(st, p, q))) continue;
      for (const l of st.leaders.filter(x => x.alive && x.loc === p && x.pid !== q && hostile(st, q, x.pid) && !count(units(st, p, x.pid)))) { capture(st, l, q); if (st.phase !== 'play') return; }
      if (st.own[p] !== q && leadersAt(st, p, q).length && !presentPids(st, p).some(x => x !== q)) conquer(st, p, q);
    }
  }
  function simConquer(st) { for (let p = 0; p < P.length && st.phase === 'play'; p++) simConquerAt(st, p); }
  // simEndRound: inflation from this round's tribute, the token passes, the next season
  function simEndRound(st) {
    const S = st.sim;
    st.players.forEach(p => (p.income = income(st, p.id)));
    if (!st.opts.noInflation) { const top = Math.max(0, ...living(st).map(q => st.players[q].income)), lvl = top >= 200 ? 3 : top >= 100 ? 2 : 1; if (lvl > st.inflation) { st.inflation = lvl; fx(st, 'inflation', { level: lvl }); log(st, `📈 Inflation! Every price is now ${lvl === 2 ? 'doubled' : 'tripled'}.`, null, true); } }
    const n = st.order.length, k = st.order.indexOf(S.token);
    for (let j = 1; j <= n; j++) { const c = st.order[(k + j) % n]; if (!st.players[c].out) { S.token = c; break; } }
    fx(st, 'token', { pid: S.token });
    log(st, `🦅 The first-player token passes to ${st.players[S.token].name}.`, S.token);
    st.round++;
    if ((st.opts.roundLimit && st.round > st.opts.roundLimit) || st.round > MAX_ROUNDS) return timeUp(st);
    for (const l of st.leaders) l.moved = false;
    for (const g of st.galleys) g.moved = false;
    for (const row of st.army) for (const kk in row) { const a = row[kk]; a.ti = a.tc = a.tk = 0; }
    S.groups = []; S.tasks = []; S.stay = {}; S.sailed = []; S.wait = null;
    S.sieges = (S.sieges || []).filter(x => count(units(st, x.at, st.own[x.at])) && x.by.some(q => !st.players[q].out && count(units(st, x.at, q))));
    if (st.weather.round !== st.round) rollWeather(st);
    for (const tr of st.treaties.filter(x => x.until < st.round)) log(st, `The peace between ${st.players[tr.a].name} and ${st.players[tr.b].name} has run out.`);
    st.treaties = st.treaties.filter(x => x.until >= st.round && !st.players[x.a].out && !st.players[x.b].out);
    fx(st, 'sround', { round: st.round });
    simRound(st);
  }

  // ---------- bots in simultaneous mode: the normal bot, on its own projection (public information only) ----------
  const noEnvoys = (s, pid) => { s.envoy = {}; for (const q of s.players) for (const k of ['', ':ransom', ':buygen']) s.envoy[pid + ':' + q.id + k] = s.round; return s; };
  function botActionSim(st, pid) {
    const S = st.sim, me = st.players[pid]; if (st.phase !== 'play' || !me || me.out) return null;
    if (S.wait) return S.wait.who.includes(pid) && !S.priv[pid].choice ? botChoice(st, pid) : null;
    if (!SIM_SECRET.includes(st.step) || S.done[pid]) return null;
    if (st.step === 'sbuy') {
      const s = noEnvoys(simProj(st, pid, 'buy'), pid); let a = null; try { a = botBuy(s, pid); } catch (e) { a = null; }
      if (a && a.t === 'merc') { const m = mercMarket(st).find(x => x.id === a.band), min = m ? mercPrice(st, pid, m) : 0; a = m ? { t: 'bid', band: a.band, gold: Math.max(min, Math.min(s.players[pid].gold, Math.round(min * (1 + 0.25 * whim(s, pid, 600 + MERCS.indexOf(m)))))) } : null; }
      if (!a || a.t === 'endTurn' || a.t === 'propose' || checkSim(st, pid, a)) return { t: 'done' };
      return a;
    }
    if (st.step === 'sorders') {
      const s = noEnvoys(simProj(st, pid, 'move'), pid);
      for (let k = 0; k < 16; k++) {
        let a = null; try { a = botAction(s, pid); } catch (e) { a = null; }
        if (!a || (a.t !== 'move' && a.t !== 'sail')) break;
        const o = a.t === 'move' ? { t: 'order', leader: a.leader, i: a.i, c: a.c, k: a.k, to: a.to } : { t: 'order', galley: a.galley, to: a.to };
        if (!checkSim(st, pid, o)) return o;
        if (a.t === 'move') s.leaders[a.leader].moved = true; else s.galleys[a.galley].moved = true;
      }
      return { t: 'done' };
    }
    if (st.step === 'sdiplo') return botOffer(st, pid) || { t: 'done' };
    if (st.step === 'sanswer') { const i = S.offers.findIndex((o, j) => o.to === pid && S.priv[pid].answers[j] == null); return i >= 0 ? { t: 'reply', i, yes: !!botAnswers(st, S.offers[i]) } : { t: 'done' }; }
    return null;
  }
  // the bots' existing deal logic: ransom a general they hold; the diplomats offer peace to their strongest neighbour
  function botOffer(st, pid) {
    const my = st.sim.priv[pid], per = persona(st, pid), val = genValue(st), gold = st.players[pid].gold - my.offers.reduce((x, o) => x + (o.gold | 0), 0);
    for (const L of st.leaders) if (!L.alive && L.pid === pid && L.held != null && !st.players[L.held].out) {
      const g = Math.min(gold, Math.round(val * (0.9 + 0.3 * whim(st, pid, L.id + 300)))), a = { t: 'offer', kind: 'ransom', to: L.held, leader: L.id, gold: g };
      if (gold >= val * 0.8 && !checkSim(st, pid, a)) return a;
    }
    if (whim(st, pid, 1) < per.peace * 0.12 && !oathbreaker(st, pid) && !st.treaties.some(t => t.a === pid || t.b === pid)) {
      const nb = st.players.filter(p => !p.out && p.id !== pid && !atPeace(st, pid, p.id) && P.some(x => st.own[x.id] === pid && x.adj.some(q => st.own[q] === p.id)));
      const strong = nb.sort((a, b) => income(st, b.id) - income(st, a.id))[0], a = strong && { t: 'offer', to: strong.id, years: 1 };
      if (a && !checkSim(st, pid, a)) return a;
    }
    return null;
  }
  // mid-reveal choices, by personality, from what is on the board
  function botChoice(st, pid) {
    const S = st.sim, w = S.wait, per = persona(st, pid);
    const hasCaesar = gs => gs.some(g => g.leader != null && st.leaders[g.leader].kind === 'caesar');
    if (w.kind === 'pass') {
      const g = S.groups[w.g], sh = ambusher(st, w.at, pid), theirs = sh ? strength(sh.u) : 0, mine = strength(g.u);
      const stay = theirs > 0 && mine >= theirs * per.ratio * (hasCaesar([g]) ? 1.5 : 1) + 0.5 && P[w.at].value + (st.city[w.at] ? 5 : 0) >= P[g.to].value;
      return { t: 'choose', pass: !stay };
    }
    if (w.kind === 'swap') {
      const t = w.task, mineS = t.A.pid === pid ? t.A : t.B, oth = mineS === t.A ? t.B : t.A;
      const gm = mineS.ids.map(i => S.groups[i]).filter(g => g.st === 'go'), go = oth.ids.map(i => S.groups[i]).filter(g => g.st === 'go');
      const mine = strength(sumU(gm)), theirs = strength(sumU(go)), opts = w.opts[pid] || [];
      if (!opts.length || mine >= theirs * Math.max(0.8, per.ratio - 0.3) * (hasCaesar(gm) ? 1.4 : 1)) return { t: 'choose', fight: true };
      return { t: 'choose', fight: false, to: opts.filter(q => st.own[q] === pid)[0] ?? opts[0] };
    }
    if (w.kind === 'swapgo') {
      const gf = w.F.ids.map(i => S.groups[i]).filter(g => g.st === 'go'), mine = strength(sumU(gf));
      const rest = units(st, w.F.to, w.R.pid), rg = sumU(w.R.ids.map(i => S.groups[i]).filter(g => g.st === 'go' && g.from === w.F.to));
      const theirs = strength({ i: rest.i - rg.i, c: rest.c - rg.c, k: rest.k - rg.k }) + (st.fort[w.F.to] && st.own[w.F.to] === w.R.pid ? 2.5 : 0);
      return { t: 'choose', to: theirs <= 0 || mine >= theirs * per.ratio ? w.F.to : w.F.from };
    }
    if (w.kind === 'siege') {
      const mine = strength(units(st, w.at, pid)), theirs = defStrength(st, w.at, st.own[w.at]);
      if (mine >= theirs * (per.ratio + 0.3) + 1) return { t: 'choose', siege: 'storm' };
      if (mine < theirs * 0.6 * (per.guard > 1.5 ? 1.4 : 1) && retreatSpots(st, pid, w.at).length) return { t: 'choose', siege: 'leave', to: retreatSpots(st, pid, w.at)[0] };
      return { t: 'choose', siege: 'dig' };
    }
    return null;
  }
  // the next automatic action (bots, and the reveal's next beat): sims, tests and the UI's scheduler use it
  function simNext(st) {
    if (st.phase !== 'play' || !st.sim) return null; const S = st.sim;
    if (S.wait) { for (const q of tokenOrder(st)) if (S.wait.who.includes(q) && !S.priv[q].choice && st.players[q].bot) return { pid: q, a: botActionSim(st, q) }; return null; }
    if (st.step === 'sreveal') return { pid: tokenOrder(st)[0], a: { t: 'step' } };
    for (const q of tokenOrder(st)) if (!S.done[q] && st.players[q].bot) { const a = botActionSim(st, q); if (a) return { pid: q, a }; }
    return null;
  }

  // ---------- promote: one infantry in a province with your troops and no leader becomes a general (both modes) ----------
  function canPromote(st, pid, p) {
    if (!P[p]) return 'Pick a province.';
    if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
    if (st.players[pid].gold < price(st, 'gen')) return 'Not enough talents.';
    if (genCount(st, pid) >= GEN_CAP) return `You already have ${GEN_CAP} generals.`;
    if (units(st, p, pid).i < 1) return 'Promote one of your infantry: there are none there.';
    if (leadersAt(st, p, pid).length) return 'There is a leader there already.';
    return null;
  }
  function promoteIn(st, pid, p) {
    const me = st.players[pid]; me.gold -= price(st, 'gen');
    takeUnits(st, p, pid, { i: 1, c: 0, k: 0 });
    const L = { id: st.leaders.length, pid, color: me.color, kind: 'general', loc: p, moved: true, alive: true, u: Z(), hired: true, promoted: true };
    st.leaders.push(L); return L;
  }
  function promote(st, pid, p) {
    const cost = price(st, 'gen'), L = promoteIn(st, pid, p);
    fx(st, 'promote', { pid, at: p, leader: L.id, cost });
    log(st, `⭐ ${st.players[pid].name} promotes a soldier in ${P[p].name} to General ${genName(st, L)} for ${cost} talents.`, pid);
  }

  // Generals have names (Andy, Dec 2026: "name the generals instead of General I, II"). The name comes from the
  // player's seat and the general's place among that player's six, so it never changes, needs nothing in the saved
  // state, and no two generals in one game share a name (6 seats x 6 generals = 36 names).
  const GEN_NAMES = ['Agrippa', 'Scipio', 'Marius', 'Sulla', 'Germanicus', 'Corbulo', 'Vespasian', 'Titus', 'Trajan', 'Agricola', 'Drusus', 'Labienus',
    'Fabius', 'Camillus', 'Lucullus', 'Sertorius', 'Metellus', 'Flamininus', 'Cincinnatus', 'Aemilius', 'Paullus', 'Regulus', 'Marcellus', 'Nero',
    'Silanus', 'Varro', 'Aquila', 'Severus', 'Cato', 'Brutus', 'Cassius', 'Belisarius', 'Stilicho', 'Aetius', 'Probus', 'Maximus'];
  // hired generals (beyond the starting six) take names from a second list, so they never clash either
  const GEN_HIRED = ['Germanus', 'Valens', 'Florus', 'Rufus', 'Crispus', 'Sabinus', 'Celsus', 'Priscus', 'Albinus', 'Galerius', 'Licinius', 'Carus',
    'Postumus', 'Tacitus', 'Macrinus', 'Balbus', 'Lentulus', 'Piso', 'Naso', 'Glabrio', 'Ahenobarbus', 'Mucianus', 'Cerialis', 'Suetonius'];
  // before a general changes sides, his name is written down, so it never changes (and the names left behind don't shift)
  function keepNames(st, pid) { const todo = st.leaders.filter(x => x.kind === 'general' && !x.name && x.pid === pid), names = todo.map(x => genName(st, x)); todo.forEach((x, i) => { x.name = names[i]; }); }
  function genName(st, l) {
    if (!l) return '';
    if (l.kind === 'caesar') return 'Caesar';
    if (l.name) return l.name; // a general who changed sides keeps the name he had
    if (l.hired) { const k = st.leaders.filter(x => x.hired).indexOf(l); return GEN_HIRED[k % GEN_HIRED.length] + (k >= GEN_HIRED.length ? ' ' + (Math.floor(k / GEN_HIRED.length) + 1) : ''); }
    const mineG = st.leaders.filter(x => !x.hired && !x.name && x.kind === 'general' && x.pid === l.pid), k = Math.max(0, mineG.indexOf(l));
    return GEN_NAMES[(l.pid * 6 + k) % GEN_NAMES.length];
  }
  const LR = { SIM_RULES, SIM_SECRET, simProj, simNext, simDeciders, tokenOrder, timerOn, retreatSpots, stayedAt, canPromote, roadVia, MERCS, mercMarket, mercPrice, mercHome, genName, GEN_NAMES, GEN_CAP, genCount, prisonersOf, offerText, genValue, botAnswers, VP, VP_NAME, points, standings, roundsLeft, DESERT, HIGH, pool, attached, unled, LEGION, regiment, capLegion, PERSONAS, PERSONA_KEYS, persona, atPeace, oathbreaker, breachOf, botAccepts, OATH_ROUNDS, SEASONS, WEATHER, rough, stormy, M, P, SEA, COLORS, BASE, NAME, HIT, MAX_ROUNDS, newGame, check, isLegal, apply, botAction, reach, planReach, turnV, sailReach, canLeave, units, fresh, count, leadersAt, galleysAt, presentPids, income, price, advantage, need, pHit, retreatTo, ownsHome, caesarOf, enemyHere, desc };
  if (typeof module !== 'undefined' && module.exports) module.exports = LR; else root.LR = LR;
})(typeof window !== 'undefined' ? window : globalThis);
