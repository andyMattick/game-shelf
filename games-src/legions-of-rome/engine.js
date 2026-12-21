/* Legions of Rome: rules and bots (pure JS, no DOM). A game of Roman civil war, grown from an old board-game idea.
 * Each player is a Caesar with five generals. Leaders move, combat units fight: infantry, cavalry and catapults only
 * move with a leader (a legion). Provinces pay tribute (plus 6 a city); talents buy units, galleys, cities and
 * fortifications, and prices double and triple once anyone's tribute reaches 110 and 210 (inflation). Every war has its
 * own map (map.js: generate), sized to the players, with starting homes from the seed. Capture a Caesar
 * and that player is out: you take everything they had. Last Caesar standing wins.
 * Turn: 1 move legions and galleys, 2 battles, 3 conquests, 4 collect tribute, 5 buy and place, end.
 * Options (the "updates"): big battles (every unit rolls), rich start, no inflation, and how the war ends: the last
 * Caesar standing, or a war of N years (4 rounds a year) scored in victory points (points(), VP), where capturing every
 * rival Caesar still wins outright. arena is presentation only (the battle arena view); the rules ignore it. */
(function (root) {
  'use strict';
  const LRMap = root.LRMap || (typeof require !== 'undefined' ? require('./map.js') : null);
  const M = LRMap.build();
  const P = M.provinces, SEA = M.seas; // the map in use: map.js changes these arrays in place for each war (useMap)
  // useMap: make st's own map the one in use (st.map: the war's generated map). The classic board and saves from before
  // every war had its own map are gone (Andy, Dec 7, 2026): a state with no map is refused with OLD_SAVE (isOldSave)
  const OLD_SAVE = "This save is from an older version and can't be continued.";
  const isOldSave = st => !!(st && st.players && st.own && !(st.map && st.map.kind === 'gen' && Array.isArray(st.map.groups)));
  const useMap = st => { if (isOldSave(st)) throw new Error(OLD_SAVE); if (st && st.players && st.own) LRMap.use(st.map); return st; };
  const COLORS = [
    { name: 'Purple', hex: '#7b3fa0' }, { name: 'Crimson', hex: '#b8262e' }, { name: 'Gold', hex: '#d39b1e' },
    { name: 'Blue', hex: '#2f63b8' }, { name: 'Green', hex: '#2f8a4c' }, { name: 'Bronze', hex: '#8a5a2b' }
  ];
  // prices (Dec 7, 2026: our own values, no longer the old board game's 10/25/40/25/30/25); heroBuy (Dec 7, 2026,
  // default): a hero is twice a general
  const BASE = { i: 9, c: 24, k: 36, galley: 22, city: 32, fort: 24, gen: 60, hero: 120 };
  // tribute: a city adds 6 (provinces pay 3, 6 or 9, in steps of 3: map.js); inflation: x2 once anyone's tribute
  // reaches 110, x3 at 210 (Dec 7, 2026, our own track); the start: Caesar, 5 generals, 3 infantry and 1 cavalry, a
  // walled city at home and 12 talents (rich start: 5 infantry, 2 cavalry, 90 talents)
  const CITY_TRIB = 6, INFL_AT = [110, 210], START_GENS = 5;
  const START = { i: 3, c: 1, k: 0, gold: 12 }, RICH = { i: 5, c: 2, k: 0, gold: 90 };
  const inflLevel = inc => (inc >= INFL_AT[1] ? 3 : inc >= INFL_AT[0] ? 2 : 1);
  const inflWord = lvl => (lvl === 2 ? 'doubled' : lvl === 3 ? 'tripled' : 'back to normal');
  const WALL_BASE = { fort: 20, fortR: 30, fortS: 40 }; // wallTypes, with Resources on (default, flagged): palisade, rampart, stone wall
  const NAME = { i: 'infantry', c: 'cavalry', k: 'catapult', galley: 'galley', city: 'city', fort: 'fortification', gen: 'general', hero: 'hero' };
  const HIT = { i: 4, c: 5, k: 6, g: 3 };      // the roll needed to hit each kind of target, before advantage
  const WORTH = { i: 1, c: 2.4, k: 4, g: 1 };
  const LEGION = 7;                          // a leader leads at most 7 units: one legion
  const MAX_ROUNDS = 60;                      // a safety net: the richest empire takes it
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const WEATHER = { snow: 'Snow', mud: 'Mud', sand: 'Sandstorm', storm: 'Storm' };
  // desert and high ground come with each province (map.js); these list the names on the map in use
  const DESERT = { includes: n => P.some(p => p.name === n && p.desert) }, HIGH = { includes: n => P.some(p => p.name === n && p.high) };

  // ---------- bot personalities ----------
  // ratio: how much stronger they want to be before attacking; guard: home garrison; buy: unit mix; city/fort/galley:
  // building appetite; peace: how often they offer treaties; accept: how readily they sign; breaks: oathbreaker
  const PERSONAS = {
    conqueror: { name: 'Severus', title: 'the Conqueror', blurb: 'Attacks early and often. Rarely talks peace.', ratio: 1.12, guard: 0.7, buy: { i: 5, c: 2, k: 2 }, city: 0.4, fort: 0.3, galley: 1, peace: 0, accept: 0.15, neutral: 1, home: 1.4, caesar: 1.3, sea: 1 },
    builder: { name: 'Hadrian', title: 'the Builder', blurb: 'Founds cities, paves roads and raises walls. Glad to sign peace.', ratio: 1.55, guard: 1.3, buy: { i: 5, c: 1, k: 1 }, city: 2.4, fort: 1.6, galley: 1, peace: 0.6, accept: 0.9, neutral: 1.3, home: 1, caesar: 1, sea: 1 },
    navigator: { name: 'Agrippa', title: 'the Navigator', blurb: 'Launches galleys early, takes the islands and strikes from the sea.', ratio: 1.3, guard: 1, buy: { i: 5, c: 1, k: 1 }, city: 0.8, fort: 0.6, galley: 3, peace: 0.3, accept: 0.6, neutral: 1.4, home: 1, caesar: 1, sea: 3 },
    just: { name: 'Cato', title: 'the Just', blurb: 'Offers peace, keeps every oath, and hunts down oathbreakers.', ratio: 1.35, guard: 1.1, buy: { i: 5, c: 1, k: 2 }, city: 1, fort: 1, galley: 1, peace: 1, accept: 1, neutral: 1.1, home: 1, caesar: 1, sea: 1, avenger: true },
    serpent: { name: 'Brutus', title: 'the Serpent', blurb: 'Signs every treaty, then breaks it at the worst moment for you.', ratio: 1.25, guard: 0.9, buy: { i: 5, c: 2, k: 1 }, city: 0.8, fort: 0.6, galley: 1, peace: 1, accept: 1, neutral: 1, home: 1.3, caesar: 1.5, sea: 1, traitor: true },
    wall: { name: 'Fabius', title: 'the Wall', blurb: 'Walls, catapults and a huge home guard. Slow to move, deadly up close.', ratio: 1.65, guard: 2.2, buy: { i: 4, c: 0, k: 3 }, city: 1, fort: 2.5, galley: 0.5, peace: 0.5, accept: 0.85, neutral: 0.9, home: 1, caesar: 1, sea: 0.7, siege: 1 }, // siege (Dec 6, 2026, Andy: "make Wall stronger... both ways"): bot choices only
    vulture: { name: 'Sulla', title: 'the Vulture', blurb: 'Preys on the weakest Caesar and hunts lone generals.', ratio: 1.2, guard: 0.9, buy: { i: 5, c: 2, k: 1 }, city: 0.6, fort: 0.5, galley: 1, peace: 0.2, accept: 0.4, neutral: 0.8, home: 1.2, caesar: 2.5, sea: 1, prey: true },
    horselord: { name: 'Vercingetorix', title: 'the Horselord', blurb: 'Fast cavalry raids deep into empty land.', ratio: 1.4, guard: 0.8, buy: { i: 2, c: 5, k: 0 }, city: 0.6, fort: 0.4, galley: 0.5, peace: 0.3, accept: 0.5, neutral: 1.7, home: 1, caesar: 1.2, sea: 0.8, raider: true }
  };
  // the last year of a war of N years: push = how much slimmer the odds they'll attack at; build = appetite for buying points
  const LATE = { conqueror: [0.35, 0.5], builder: [0.05, 1.6], navigator: [0.15, 1.1], just: [0.15, 1], serpent: [0.3, 0.8], wall: [0, 1.5], vulture: [0.35, 0.6], horselord: [0.25, 0.7] };
  for (const k in LATE) { PERSONAS[k].push = LATE[k][0]; PERSONAS[k].build = LATE[k][1]; }
  const PERSONA_KEYS = Object.keys(PERSONAS);
  const BALANCED = { ratio: 1.3, guard: 1, buy: { i: 5, c: 2, k: 1 }, city: 1, fort: 1, galley: 1, peace: 0.4, accept: 0.6, neutral: 1, home: 1, caesar: 1, sea: 1, push: 0.2, build: 1 };
  // the Wall with Sieges on (Dec 6, 2026, Andy: "make Wall stronger... both ways"): his walls hold the line, so he keeps a
  // smaller home guard and marches on walled cities with his catapults sooner (bot choices only, never dice or rules)
  const WALL_SIEGE = Object.assign({}, PERSONAS.wall, { ratio: 1.35, guard: 1.7, buy: { i: 6, c: 1, k: 1 } });
  const persona = (st, pid) => { const p = PERSONAS[st.players[pid].persona] || BALANCED; return p.siege && st.opts && st.opts.sieges ? WALL_SIEGE : p; };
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
    // every war its own map (Dec 7, 2026): sized to the players, merged and with starts from the seed (map.js); the seats
    // keep their colours (seat 1 purple, seat 2 crimson...) and take the starts dealt to them (homeDeal). The classic board is gone (Andy,
    // Dec 7, 2026). mapSpec: the same map again (another war on this board; tests that stage a war on fixed ground)
    const ms = o.mapSpec; delete o.mapSpec; delete o.map;
    const again = !!(ms && ms.kind === 'gen' && ms.n === n && Array.isArray(ms.groups) && Array.isArray(ms.homes) && ms.homes.length >= n);
    st.map = again ? clone(ms) : LRMap.generate(st.gid, n); LRMap.use(st.map);
    // homeDeal (Dec 7, 2026): which seat takes which start is dealt from the seed. map.js picks the starts one after
    // another, each far from those before, so the later starts lie farther from the rivals (300 maps: at 4 players the 4th
    // start is 24 land steps from its nearest rival, the others 13 to 18; at 6, 32 rising to 41); in seat order that went to
    // the last seats. A replayed map (mapSpec) keeps its seats' homes
    if (!again) { const H = st.map.homes, near = st.map.fair && st.map.fair.near, k = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rh(st, -10 - i) * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
      st.map.homes = k.map(i => H[i]).concat(H.slice(n)); if (Array.isArray(near) && near.length === n) st.map.fair.near = k.map(i => near[i]); }
    const homeIds = st.map.homes.slice(), colOf = i => i;
    st.own = P.map(() => -1); st.city = P.map(() => 0); st.fort = P.map(() => 0); st.army = P.map(() => ({}));
    const S0 = o.richStart ? RICH : START;
    list.forEach((p, i) => {
      const home = homeIds[i], col = colOf(i);
      st.players.push({ id: i, name: String(p.name || 'Caesar ' + (i + 1)).slice(0, 24), cid: p.cid || null, bot: !!p.bot, persona: p.bot ? (PERSONAS[p.persona] ? p.persona : null) : null, color: col, home, gold: S0.gold, out: false, income: 0 });
      st.own[home] = i; st.city[home] = 1; st.fort[home] = 1;
      st.leaders.push({ id: st.leaders.length, pid: i, color: col, kind: 'caesar', loc: home, moved: false, alive: true, u: Z() });
      for (let g = 0; g < START_GENS; g++) st.leaders.push({ id: st.leaders.length, pid: i, color: col, kind: 'general', loc: home, moved: false, alive: true, u: Z() });
      addUnits(st, home, i, { i: S0.i, c: S0.c, k: S0.k }, false);
      st.order.push(i);
    });
    // bots without a personality get a different one each (in a seeded order)
    const free = PERSONA_KEYS.filter(k => !st.players.some(p => p.persona === k));
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = free.shift() || PERSONA_KEYS[p.id % PERSONA_KEYS.length]; });
    if (o.resources) resStart(st); // resources (an option): wood and stone land, mines, workers and craftsmen
    st.players.forEach(p => (p.income = income(st, p.id)));
    // firstSeat (Andy, Dec 7, 2026): who goes first (normal turns) and holds the 🦅 token first (simultaneous orders) comes
    // from the war's seed, not always seat 1; the turn order keeps going round the table from there. A hash of the game
    // id, so the game's dice are untouched and a replay is exact. options.firstSeat: a war staged by hand (tests) names it
    const fs0 = o.firstSeat; delete o.firstSeat;
    const first = Number.isInteger(fs0) && fs0 >= 0 && fs0 < n ? fs0 : Math.floor(rh(st, -1) * n) % n;
    st.order = st.order.slice(first).concat(st.order.slice(0, first));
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
      for (let k = 0; k < nStorm; k++) { const z = pick(SEA.map(x => x.id)); W.sea[z] = 'storm'; if (rand(st) < 0.5 && SEA[z].adj.length) W.sea[pick(SEA[z].adj)] = 'storm'; }
      // winter snow in the high and northern provinces
      if (season === 3) for (const p of P) if (p.high && rand(st) < 0.6) W.land[p.id] = 'snow';
      // rain fronts turn the roads to mud in spring and autumn
      if (season === 0 || season === 2) for (let k = 0; k < 2; k++) { const c = pick(P.filter(p => !p.desert)); W.land[c.id] = 'mud'; for (const q of c.adj) if (!P[q].desert && rand(st) < 0.5) W.land[q] = 'mud'; }
      // summer sandstorms over the desert
      if (season === 1) { const ds = P.filter(p => p.desert); if (ds.length) { const c = pick(ds); W.land[c.id] = 'sand'; for (const q of c.adj) if (P[q].desert && rand(st) < 0.6) W.land[q] = 'sand'; } }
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
  const inTreaty = (st, a, b) => (st.treaties || []).some(t => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  // ceasefire (Dec 7, 2026: siege terms and relief attacks): for its rounds it works as a peace nobody can break
  const ceaseBetween = (st, a, b) => (st.cease || []).some(c => ((c.a === a && c.b === b) || (c.a === b && c.b === a)) && c.until >= st.round);
  const atPeace = (st, a, b) => inTreaty(st, a, b) || ceaseBetween(st, a, b);
  const oathbreaker = (st, pid) => !!(st.oath && st.oath[pid] >= st.round);
  // would this move or sail strike a treaty partner? (marching into their land or army, or into their galleys)
  function foesOf(st, pid, a) {
    if (a.t === 'move') {
      if (!P[a.to]) return [];
      const foes = new Set(presentPids(st, a.to).filter(q => q !== pid)); if (st.own[a.to] >= 0 && st.own[a.to] !== pid) foes.add(st.own[a.to]);
      // reliefAny (Dec 7, 2026): a column marching on the besiegers of a sealed city never touches the city's owner
      const sg = siegeOf(st, a.to); if (sg && st.own[a.to] !== pid && !sg.by.includes(pid)) foes.delete(st.own[a.to]);
      return [...foes];
    }
    if (a.t === 'sail') return galleysAt(st, a.to).map(g => g.pid).filter(q => q !== pid);
    return [];
  }
  function breachOf(st, pid, a) { return foesOf(st, pid, a).find(q => atPeace(st, pid, q)); }
  // ceasefire: a march or a sail that would strike a ceasefire partner (refused: a ceasefire can't be broken)
  function ceaseHit(st, pid, a) { return foesOf(st, pid, a).find(q => ceaseBetween(st, pid, q)); }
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
    const power = pid => income(st, pid) + st.army.reduce((s, row) => s + (row[pid] ? count(row[pid]) * 5 : 0), 0);
    const fv = fever(st); // fever (a last-Caesar war): no peace for a weaker rival, more and more often
    if (fv && power(from) < power(to) && whim(st, to, from + 77) < fv * 0.85) return false;
    if (me.accept >= 1) return true;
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
  function income(st, pid) { let s = 0; for (let p = 0; p < P.length; p++) if (st.own[p] === pid) s += P[p].value + (st.city[p] ? CITY_TRIB : 0); return s; }
  // with resources on, galleys, catapults and cities cost x2 without wood or stone (resPrice); workers and mines are priced too
  const price = (st, item) => (st.opts.resources && WALL_BASE[item] ? WALL_BASE[item] : st.opts.resources && !BASE[item] ? RBASE[item] : BASE[item]) * (st.opts.noInflation ? 1 : st.inflation) * (st.opts.resources && RES_ITEMS[item] ? 2 : 1);
  const priceOf = price;
  const enemyHere = (st, p, pid) => presentPids(st, p).some(q => q !== pid);
  const isRoad = (st, a, b, pid) => st.roads.some(r => r.pid === pid && ((r.a === a && r.b === b) || (r.a === b && r.b === a)));

  // ---------- movement ----------
  /* Where leader L can take the units u this turn. Returns Map dest -> { path:[{p}|{s}], mode:'land'|'road'|'sea', galley }.
   * Legions with infantry or catapults move 1; cavalry-only legions and lone leaders move 2. Along your own roads a
   * legion can go any distance. With one of your galleys in a sea next to it, a legion can sail up to two seas and land. */
  function reach(st, lid, u) {
    const L = st.leaders[lid], pid = L.pid, out = new Map();
    if (!L.alive || L.moved || st.step !== 'move' || st.turn !== pid) return out;
    const from = L.loc, n = count(u) || (isHero(L) ? HERO_BODY : 0), slow = u.i > 0 || u.k > 0 || rough(st, from), steps = slow ? 1 : 2;
    // a lone leader may only go where nobody else is (it can't fight or take land); heroAlone (Dec 7, 2026): a hero alone
    // marches and fights as 2 infantry, so he goes where a legion goes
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
    if (st.sieges && st.sieges.length && turnSieges(st)) {
      // leaveSiege: besiegers leave only into their own or unowned land with no enemy in it (a retreat). reliefAny (Dec 7,
      // 2026, replaces siegeOne): anyone may march into a besieged province, but only to attack the besiegers
      const here = siegeAt(st, from), leaving = here && here.by.includes(pid);
      for (const q of [...out.keys()]) { if (leaving && !((st.own[q] === pid || st.own[q] === -1) && !enemyHere(st, q, pid))) out.delete(q); }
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

  // buyAnyCity (Andy, Dec 7, 2026; every game): infantry, cavalry and catapults may be raised in any province of the
  // buyer's with a city, not only at home (home stays the default). Not in a city under siege, nor one where enemy troops
  // stand (default, flagged); home keeps its own rules (recruits still muster inside a besieged home, as before)
  function recruitCheck(st, pid, at) {
    if (!P[at] || st.own[at] !== pid || !st.city[at]) return 'New troops muster in one of your cities.';
    if (besieged(st, at)) return `${P[at].name} is under siege: no new troops can reach it.`;
    if (presentPids(st, at).some(q => q !== pid && !atPeace(st, pid, q) && count(units(st, at, q)))) return `Enemy troops stand in ${P[at].name}: no recruits can muster there.`;
    return null;
  }
  // the cities where pid may raise troops now (home first)
  const recruitCities = (st, pid) => { const h = st.players[pid].home, out = st.own[h] === pid ? [h] : []; for (let p = 0; p < P.length; p++) if (p !== h && !recruitCheck(st, pid, p)) out.push(p); return out; };

  // ---------- legal actions ----------
  function check(st, pid, a) {
    if (st.phase !== 'play') return 'The war is over.';
    if (st.oly) return olyCheck(st, pid, a); // the Olympics (an option): only their own actions while they are on
    if (a && TABLE_ACTS.includes(a.t)) return tableCheck(st, pid, a); // open offers to the table: anyone, any time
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
    /* promoOut: the defender who won a battle may promote while he waits (moving is over by then). Open offers to the
     * table (TABLE_ACTS) were handled above: anyone, at any time. */
    const waiting = !!(a && pid !== st.turn && st.players[pid] && !st.players[pid].out);
    const early = waiting && a.t === 'muster';
    const envoyOut = waiting && a.t === 'propose';
    const promoOut = waiting && a.t === 'promote'; // vetChoice: a Caesar who won while he waits answers his offer
    if (pid !== st.turn && !early && !envoyOut && !promoOut) return 'It is not your turn.';
    if (!a || !a.t) return 'No action.';
    // promote: since Dec 6, 2026 a soldier is promoted for free when his army has won 5 battles (vetPromote); nothing to buy
    if (a.t === 'promote') { // vetChoice: { at: a province of a win this turn } promotes there; { at: null } declines
      if (!(st.promo || []).some(x => x.exp && x.pid === pid)) return PROMO_GONE;
      if (a.at == null) return null;
      return canPromote(st, pid, a.at);
    }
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
      if (kind === 'trade') return tradeCheck(st, pid, a); // resTrade: wood, stone and talents in a deal
      if (kind === 'terms') return termsCheck(st, pid, a); // terms (Dec 7, 2026): the besieged offers the besieger to lift the siege
      if (kind !== 'peace') return 'Unknown offer.';
      if (oathbreaker(st, pid)) return 'Nobody will sign a treaty with an oathbreaker.';
      if (inTreaty(st, pid, a.to)) return 'You are already at peace.';
      if (st.sieges && siegeBetween(st, pid, a.to)) return 'A siege is on between you: lift it first.'; // siegePeace
      if (a.years !== 1 && a.years !== 2) return 'Peace for one year or two.';
      // treaty terms: prisoners you free (theirs, held by you) and prisoners you ask back (yours, held by them)
      for (const id of a.free || []) { const L = st.leaders[id]; if (!L || L.alive || L.held !== pid || L.pid !== a.to) return 'You can only free their generals that you hold.'; }
      for (const id of a.back || []) { const L = st.leaders[id]; if (!L || L.alive || L.held !== a.to || L.pid !== pid) return 'You can only ask back your generals that they hold.'; }
      return null;
    }
    if (resOn(st)) { const e = resCheck(st, pid, a); if (e !== undefined) return e; } // resources: workers, jobs, captives, craftsmen
    const step = st.step;
    if (a.t === 'move') {
      if (step !== 'move') return 'Moving is over for this turn.';
      const L = st.leaders[a.leader]; if (!L || L.pid !== pid || !L.alive) return 'Pick one of your leaders.';
      if (L.moved) return 'That leader already moved this turn.';
      const u = a.i == null && a.c == null && a.k == null ? Object.assign(Z(), L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, f = fresh(st, L.loc, pid);
      if (u.i < 0 || u.c < 0 || u.k < 0 || u.i > f.i || u.c > f.c || u.k > f.k) return 'Those units are not free to move.';
      if (count(u) > LEGION) return `A leader leads one legion: at most ${LEGION} units.`;
      { const cv = ceaseHit(st, pid, a); if (cv != null) return ceaseText(st, pid, cv); } // ceasefire (Dec 7, 2026)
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
    if (a.t === 'sail') { if (step !== 'move') return 'Moving is over for this turn.'; const g = st.galleys[a.galley]; if (!g || g.pid !== pid) return 'Pick one of your galleys.'; { const cv = ceaseHit(st, pid, a); if (cv != null) return ceaseText(st, pid, cv); } return sailReach(st, a.galley).has(a.to) ? null : 'That galley can\'t get there.'; }
    if (a.t === 'endMove') return step === 'move' ? null : 'Not now.';
    if (a.t === 'fight') { if (step !== 'battle' || !st.battle) return 'No battle to fight.'; if (a.all && st.battle.siege && wallsUp(st, st.battle.at) && !siegeCats(st, st.battle)) return 'No catapults: you can\'t storm while a wall stands. Fight an exchange, dig in to starve the city, or retreat.'; return null; } // starveOnly
    if (a.t === 'dig') { if (step !== 'battle' || !st.battle || !st.battle.siege) return 'There is no siege to dig in at.'; return st.battle.fired ? null : 'Fight at least one exchange first.'; } // digInTurn
    if (a.t === 'retreat') { if (step !== 'battle' || !st.battle || st.battle.sea) return 'You can\'t retreat now.'; if (!st.battle.fired) return 'Fight at least one round first.'; return retreatTo(st).includes(a.to) ? null : 'You can only fall back to a province you hold next door.'; }
    if (a.t === 'buy') {
      if (step !== 'buy') return 'You buy after collecting tribute.';
      if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
      const item = a.item, RO = resOn(st); if (!BASE[item] && !(RO && (item === 'worker' || item === 'mine' || item === 'fortS' || (item === 'fortR' && deepOn(st))))) return 'Unknown item.'; // wallTypes: the rampart only with Sieges on (flagged)
      const n = a.n == null ? 1 : a.n; // troops can be bought several at a time (Andy, Dec 2026)
      if (!(Number.isInteger(n) && n >= 1 && n <= 50)) return 'Buy from 1 to 50 at a time.';
      if (n > 1 && !(item === 'i' || item === 'c' || item === 'k' || (RO && item === 'worker'))) return 'Only troops are bought several at a time.';
      if (RO) { const e = resBuyCheck(st, pid, a, n); if (e) return e; } // resPrice: what it costs with the wood and stone offered
      else if (st.players[pid].gold < price(st, item) * n) return n > 1 ? `Not enough talents for ${n}.` : 'Not enough talents.';
      if ((item === 'gen' || item === 'hero') && genCount(st, pid) >= GEN_CAP) return `You already have ${GEN_CAP} generals.`; // heroBuy: a hero counts toward the cap
      // found by the 300-game sim (Dec 7, 2026): enemy troops at your home with no siege there (its garrison is gone): no
      // recruits appear among them (they would share the province without a battle)
      if ((item === 'i' || item === 'c' || item === 'k') && a.at != null && a.at !== st.players[pid].home) { const e = recruitCheck(st, pid, a.at); if (e) return e; } // buyAnyCity (Andy, Dec 7, 2026)
      else if ((item === 'i' || item === 'c' || item === 'k') && !besieged(st, st.players[pid].home) && presentPids(st, st.players[pid].home).some(q => q !== pid && !atPeace(st, pid, q) && count(units(st, st.players[pid].home, q)))) return `Enemy troops stand in ${P[st.players[pid].home].name}: no recruits can muster there.`;
      if (a.to != null) { // new troops can join a leader at home straight away (Andy, Dec 2026: "so you can muster less")
        if (!(item === 'i' || item === 'c' || item === 'k')) return 'Only troops join a leader.';
        const L = st.leaders[a.to], at = a.at != null ? a.at : st.players[pid].home; if (!L || L.pid !== pid || !L.alive || L.loc !== at) return at === st.players[pid].home ? 'That leader is not at home.' : `That leader is not in ${P[at].name}.`;
      }
      if (item === 'galley') { const home = st.players[pid].home; if (!P[home].seas.includes(a.at) && !recruitCities(st, pid).some(p => P[p].seas.includes(a.at))) return 'Galleys are launched into a sea next to one of your cities.'; /* buyAnyCity: any coastal city of yours (default, flagged) */ if (galleysAt(st, a.at).some(g => g.pid !== pid)) return 'Enemy galleys hold that sea.'; return null; }
      if (item === 'city') return st.own[a.at] === pid && !st.city[a.at] ? null : 'Build a city in a province you hold that has none.';
      if ((item === 'fort' || item === 'fortS' || item === 'fortR') && deepOn(st)) return wallBuyCheck(st, pid, a.at); // wallMax, noRebuild: one more wall, up to 3
      if (item === 'fort') return st.own[a.at] === pid && st.city[a.at] && !st.fort[a.at] ? null : 'Fortify one of your cities.';
      if (item === 'fortS') return st.own[a.at] === pid && st.city[a.at] && (st.fort[a.at] | 0) < 2 ? null : 'Build a stone wall around one of your cities that has none.'; // stoneWall, wallUpgrade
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
    if (a.t === 'endTurn') return step !== 'buy' ? 'Finish moving and fighting first.' : resOn(st) && captivesOf(st, pid).length ? 'Decide what happens to the captured workers first.' : null;
    return 'Unknown action.';
  }
  const isLegal = (st, pid, a) => !check(st, pid, a);

  function apply(state, pid, a) { const st = apply0(state, pid, a); normalize(st); return st; }
  function apply0(state, pid, a) {
    const err = check(state, pid, a); if (err) throw new Error(err);
    if (state.oly) { const st = clone(state); st.v++; olyApply(st, pid, a); return st; } // the Olympics
    if (state.opts.simul) return applySim(clone(state), pid, a);
    const st = clone(state); st.v++;
    // actions sent while someone else is on turn (answers, early musters, envoys) are counted apart: st.v - st.ov is the
    // version of the turn itself, which they never change (the bots' per-action whims and the online retry use it)
    if (pid !== st.turn || TABLE_ACTS.includes(a.t)) st.ov = (st.ov || 0) + 1; // table offers never move the turn's own version
    if (TABLE_ACTS.includes(a.t)) { tableApply(st, pid, a); return st; }
    const me = st.players[pid];
    if (a.t === 'propose') {
      const T = st.players[a.to], kind = a.kind || 'peace';
      st.envoy = st.envoy || {}; st.envoy[pid + ':' + a.to + (kind === 'peace' ? '' : ':' + kind)] = st.round;
      const o = kind === 'peace' ? { from: pid, to: a.to, years: a.years, round: st.round } : kind === 'trade' ? { kind, from: pid, to: a.to, give: goods(a.give), get: goods(a.get), round: st.round } : kind === 'terms' ? termsOffer(a, pid, st.round) : { kind, from: pid, to: a.to, leader: a.leader, gold: a.gold, round: st.round };
      if (kind === 'peace' && (a.free || []).length) o.free = a.free.slice();
      if (kind === 'peace' && (a.back || []).length) o.back = a.back.slice();
      log(st, `🕊️ ${me.name} sends envoys to ${T.name}, ${offerText(st, o)}.`, pid);
      if (T.bot) answer(st, o, botAnswers(st, o));
      else { st.offers.push(o); fx(st, 'offer', Object.assign({}, o)); }
      return st;
    }
    if (a.t === 'answer') { const o = st.offers.find(x => x.from === a.from && x.to === pid); st.offers = st.offers.filter(x => x !== o); answer(st, o, !!a.yes); return st; }
    { const v = breachOf(st, pid, a); if (v != null) breakTreaty(st, pid, v); }
    if (resOn(st) && ['wmove', 'job', 'survey', 'captives', 'craft'].includes(a.t)) { resApply(st, pid, a); return st; }
    if (a.t === 'move') {
      const L = st.leaders[a.leader], u = a.i == null && a.c == null && a.k == null ? Object.assign(Z(), L.u) : { i: a.i | 0, c: a.c | 0, k: a.k | 0 }, r = reach(st, L.id, u).get(a.to), from = L.loc;
      if (st.sieges && st.sieges.length) { // breakout, leaveSiege: one roll at the troops marching out
        const n0 = count(u), left = siegeMarchOut(st, pid, from, u); u.i = left.i; u.c = left.c; u.k = left.k;
        if (n0 && !count(u)) { L.moved = true; L.u = Z(); siegeTidy(st); return st; } // the whole column fell: the leader stays
        // sealedCity, reliefAttack: the owner's column doesn't enter his besieged city; it attacks the besiegers in his battles
        { const sg = siegeAt(st, a.to); if (sg && !sg.by.includes(pid) && (count(u) || isHero(L))) log(st, `🛡️ A relief column ${st.own[a.to] === pid ? '' : `of ${me.name}'s `}reaches ${P[a.to].name}: the city is sealed, so it must attack the besiegers, who fire first.`, pid, true); } // reliefAny
      }
      takeUnits(st, from, pid, u); addUnits(st, a.to, pid, u, true);
      L.loc = a.to; L.moved = true; L.u = Object.assign(Z(), u);
      if (st.sieges) siegeTidy(st);
      if (r.galley != null) { const g = st.galleys[r.galley]; const zs = r.path.filter(x => x.s != null); g.sea = zs[zs.length - 1].s; g.moved = true; }
      fx(st, 'move', { pid, leader: L.id, u, from, to: a.to, path: r.path, mode: r.mode, galley: r.galley });
      log(st, `${L.kind === 'caesar' ? me.name : me.name + "'s general"} ${count(u) ? `marches ${desc(u)}` : 'rides'} to ${P[a.to].name}${r.mode === 'sea' ? ' by sea' : r.mode === 'road' ? ' by road' : ''}.`, pid);
      if (resOn(st)) { const li = lootIn(st, L); if (li) fx(st, 'lootIn', li); } // lootUnload
      genMerge(st, a.to, pid, L); // genKeep (Andy, Dec 7, 2026, later): generals in one army keep their own levels (a no-op)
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
    if (a.t === 'dig') { digIn(st); return st; }
    if (a.t === 'buy') { buy(st, pid, a.item, a.at, a.n == null ? 1 : a.n, a.to, a.wood, a.stone); return st; }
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
    if (a.t === 'promote') { const o = st.promo.find(x => x.exp && x.pid === pid); st.promo = st.promo.filter(x => x !== o); promoAnswer(st, pid, a.at == null ? null : a.at, o.wins); return st; }
    if (a.t === 'endTurn') { endTurn(st); return st; }
    return st;
  }
  // the words for an offer ("offering 40 talents to ransom General Agrippa")
  function offerText(st, o) {
    const gn = id => 'General ' + genName(st, st.leaders[id]);
    if (o.kind === 'ransom') return `offering ${o.gold} talents to ransom ${gn(o.leader)}`;
    if (o.kind === 'buygen') return `offering ${o.gold} talents for ${gn(o.leader)} to change sides`;
    if (o.kind === 'trade') return `offering ${goodsText(goods(o.give))} for ${goodsText(goods(o.get))}`;
    if (o.kind === 'terms') return `offering terms to lift the siege of ${P[o.at].name}: ${termsText(st, o)}`;
    const terms = [(o.free || []).length && `freeing ${o.free.map(gn).join(' and ')}`, (o.back || []).length && `asking ${o.back.map(gn).join(' and ')} back`].filter(Boolean);
    return `offering peace for ${o.years} year${o.years > 1 ? 's' : ''}${terms.length ? ', ' + terms.join(', ') : ''}`;
  }
  // what a general is worth in talents to the bots: his legion's worth of troops, more the longer the war has to run
  const genValue = (st) => Math.round((40 + 4 * Math.max(0, roundsLeft(st))) * (st.inflation || 1));
  function botAnswers(st, o) {
    const me = persona(st, o.to), w = whim(st, o.to, o.from * 7 + (o.leader | 0) + 31), val = o.leader != null && st.leaders[o.leader] ? genWorth(st, st.leaders[o.leader]) : genValue(st); // genWorth: by his level, a hero twice (default, flagged)
    if (o.kind === 'ransom') return o.gold >= val * (0.75 + 0.5 * w) * (me.accept >= 0.5 ? 0.85 : 1); // greedy ones want more
    if (o.kind === 'buygen') return genCount(st, o.to) > 3 && o.gold >= val * (1.3 + 0.6 * w);
    if (o.kind === 'trade') return botTrade(st, o);
    if (o.kind === 'terms') return botTermsAnswer(st, o); // termsBot
    if ((o.back || []).length > (o.free || []).length && w > 0.5) return false; // giving prisoners back costs them something
    return botAccepts(st, o.from, o.to);
  }
  function answer(st, o, yes) {
    if (o.kind === 'trade') return tradeDone(st, o, yes);
    if (o.kind === 'terms') return termsDone(st, o, yes); // terms (Dec 7, 2026)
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
    if (yes && st.sieges && siegeBetween(st, o.from, o.to)) { log(st, `The peace between ${F.name} and ${T.name} fell through: a siege is on between them.`, o.to); fx(st, 'treaty', { from: o.from, to: o.to, yes: false, failed: true }); return; } // siegePeace
    if (yes) { for (const id of (o.free || []).concat(o.back || [])) { const L = st.leaders[id]; if (L && !L.alive && L.held != null) freePrisoner(st, L); } }
    if (yes) { st.treaties.push({ a: o.from, b: o.to, until: st.round + o.years * 4 - 1 }); log(st, `🤝 ${T.name} accepts. ${F.name} and ${T.name} are at peace until the end of round ${st.round + o.years * 4 - 1}.`, o.to, true); }
    else log(st, `${T.name} sends the envoys of ${F.name} home. No peace.`, o.to);
    fx(st, 'treaty', { from: o.from, to: o.to, yes });
  }
  const desc = u => [u.i && `${u.i} infantry`, u.c && `${u.c} cavalry`, u.k && `${u.k} catapult${u.k > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'alone';

  // ---------- sieges in normal turns (opts.sieges without opts.simul; Andy, Dec 5, 2026: "I thought the sieges would
  // replace that"; DESIGN.md "Sieges") ----------
  /* With Sieges on, a city its owner defends is attacked only by siege, in both modes. Simultaneous orders has its own
   * section (simSiege). In normal turns: siegeTurn (the battle is a siege: each round the defenders fire first, then the
   * attackers left), digInTurn (the attacker stops and stays: st.sieges), leaveSiege, breakout, siegeRelief (one parting
   * roll each), siegeSupport (arrivals at a dug-in siege don't shoot that turn), siegeOne (only the owner and the besieger
   * march in), siegePeace (no peace between the two while it lasts). Nothing here runs with Sieges off. */
  const SIEGE_TURN_RULES = ['siegeTurn', 'digInTurn', 'leaveSiege', 'breakout', 'siegeRelief', 'siegeSupport', 'siegeOne', 'siegePeace', 'siegeBonus', 'siegeStops'];
  const turnSieges = st => !!(st.opts.sieges && !st.opts.simul && !st.simProj);
  const siegeList = st => (st.sim ? st.sim.sieges : st.sieges) || [];
  const siegeAt = (st, p) => siegeList(st).find(x => x.at === p) || null;
  const siegeBetween = (st, a, b) => siegeList(st).some(x => (st.own[x.at] === a && x.by.includes(b)) || (st.own[x.at] === b && x.by.includes(a)));
  // a siege lasts while the owner and a besieger both have troops there
  function siegeTidy(st) {
    if (!st.sieges) return;
    for (const x of st.sieges) x.by = x.by.filter(q => !st.players[q].out && q !== st.own[x.at] && count(units(st, x.at, q)));
    st.sieges = st.sieges.filter(x => x.by.length && st.own[x.at] >= 0 && count(units(st, x.at, st.own[x.at])));
  }
  // one parting roll from the troops `su` of `by` at the marching troops u of pid (leaveSiege, breakout, siegeRelief);
  // returns the troops left
  function siegeShot(st, rule, p, by, su, pid, u, walls) {
    if (!count(su) || !count(u)) return u;
    const shots = rollAt(st, su, u, simAdv(st, by, su, pid, u, { wallsA: walls | 0 })), left = Object.assign(Z(), u);
    for (const s of shots) if (s.hit) left[s.kind]--;
    fx(st, 'parting', { rule, at: p, by, pid, shots, left });
    const B = st.players[by].name, N = st.players[pid].name, hits = shots.filter(s => s.hit).length, h = `${hits} hit${hits === 1 ? '' : 's'}`;
    log(st, rule === 'breakout' ? `💥 Break-out! ${N}'s troops burst out of ${P[p].name}; the besiegers fire as they go: ${h}.` : rule === 'siegeRelief' ? `🛡️ Relief for ${P[p].name}! The besiegers fire at the column marching in: ${h}.` : `${N} lifts the siege of ${P[p].name}; the defenders fire as they go: ${h}.`, by, true);
    return left;
  }
  // a march out of a besieged province: the other side fires once at the troops leaving; returns the troops that march on
  function siegeMarchOut(st, pid, from, u) {
    const sg = siegeAt(st, from); if (!sg || !count(u)) return u;
    const isDef = st.own[from] === pid, by = isDef ? sg.by.find(q => count(units(st, from, q))) : st.own[from];
    if (by == null || by < 0 || (!isDef && !sg.by.includes(pid))) return u;
    const left = siegeShot(st, isDef ? 'breakout' : 'leaveSiege', from, by, units(st, from, by), pid, u, isDef ? 0 : wallDef(st, from));
    takeUnits(st, from, pid, { i: u.i - left.i, c: u.c - left.c, k: u.k - left.k });
    return left;
  }
  // digInTurn: the attacker stops the assault and stays; the defenders are trapped until one side has no troops there
  function digIn(st) {
    const b = st.battle, sg = siegeAt(st, b.at);
    if (!sg) st.sieges = (st.sieges || []).concat([{ at: b.at, by: [b.att], since: st.round }]);
    fx(st, 'dig', { rule: 'digIn', at: b.at, by: [b.att], owner: b.def });
    log(st, `⛏️ Dug in: ${st.players[b.att].name} besieges ${P[b.at].name} and its defenders are trapped.`, b.att, true);
    nextBattle(st);
  }

  // sealedCity, reliefAttack (Dec 6, 2026): the owner's troops that marched into his besieged province this turn are the
  // relief column (the tired part of his stack there); the garrison inside is sealed and doesn't fight with it
  function reliefOf(st, p, pid) { const a = A(st, p, pid); return a ? { i: a.ti | 0, c: a.tc | 0, k: a.tk | 0 } : Z(); }
  function takeRelief(st, p, pid, u) { const a = A(st, p, pid); if (!a) return; a.ti -= u.i; a.tc -= u.c; a.tk -= u.k; takeUnits(st, p, pid, u); }
  const reliefLeaders = (st, p, pid) => leadersAt(st, p, pid).filter(l => l.moved);

  // ---------- deeper sieges (Andy, Dec 6, 2026: "Attackers must break the walls with catapults first"; part of the
  // Sieges option, both modes; DESIGN.md "Deeper sieges"). Nothing here runs with Sieges off. ----------
  /* wallLayers: a city has up to 3 walls (wallMax), of three kinds in any mix (wallTypes: palisade, rampart, stone wall;
   * one plain kind with Resources off), innermost first. st.walls[p] keeps them with the hits each has taken; st.fort[p]
   * still says whether any wall stands (1) and whether one is stone (2), so the map, the points and "troops inside walls
   * need no leader" read it as before. wallHits: one hit breaks a wall (WALL_HP 1). catapultsFirst (batter): while a
   * wall stands only the attackers' catapults act, all of them rolling one die an exchange at the outermost wall
   * (catapultDie, catapultCrew: batterNeed); infantry and cavalry can't touch the defenders. defendersShoot: the defenders fire at the attackers every exchange, walls or not.
   * stormAfterWalls: with every wall down the siege is fought as before. starveOnly: without catapults the besieger
   * can't storm while a wall stands (a storm also stops when the last catapult falls); he fights his exchange, digs in
   * (starves the city) or leaves. noRepair: a damaged wall stays damaged; a broken one is gone and can only be bought
   * again. noRebuild: never in a city under siege. wallNoBonus: with Sieges on walls give no +1/+2 in the dice. */
  const DEC6_RULES = ['wallLayers', 'wallMax', 'wallHits', 'catapultsFirst', 'catapultDie', 'catapultCrew', 'defendersShoot', 'stormAfterWalls', 'starveOnly', 'noRepair', 'noRebuild', 'wallNoBonus', 'yieldEveryOther', 'sealedCity', 'reliefAttack', 'wallTypes', 'vetWin', 'vetOffer', 'vetRestart', 'vetNoOffer', 'vetChoice', 'vetSecret', 'vetBot'];
  // wallHits: one hit breaks a wall (Andy, Dec 6, 2026); catapultDie: one die an exchange, a stone wall hit on a 6, a
  // wooden wall on a 5 or 6 (Andy); catapultCrew (default, flagged): -1 for each catapult beyond the first, -1 with a
  // sapper or an engineer, never below 2
  // wallTypes (Andy, Dec 6, 2026): a palisade (wood, 'fort') is hit on 4+, a rampart (wood and stone, 'fortR'; the name is
  // ours) on 5+, a stone wall ('fortS') on 6; with Resources off the one kind of wall ('fort', m 'wall') on 5+ (flagged)
  const WALL_HP = { wood: 1, ramp: 1, stone: 1, wall: 1 }, WALL_MAX = 3, BATTER = { wood: 4, ramp: 5, stone: 6, wall: 5 }, BATTER_MIN = 2;
  const WALL_ITEM_M = { fort: 'wood', fortR: 'ramp', fortS: 'stone' }, WALL_NAME = { wood: 'palisade', ramp: 'rampart', stone: 'stone wall', wall: 'wall' };
  const wallM = (st, item) => (item === 'fort' && !resOn(st) ? 'wall' : WALL_ITEM_M[item]);
  const batterNeed = (m, cats, bonus) => Math.max(BATTER_MIN, (BATTER[m] || BATTER.wall) - Math.max(0, (cats | 0) - 1) - (bonus > 0 ? 1 : 0));
  const deepOn = st => !!(st && st.opts && st.opts.sieges);
  function wallLayers(st, p) { if (!st.fort[p]) return []; const w = st.walls && st.walls[p]; return w && w.length ? w : [{ m: st.fort[p] > 1 ? 'stone' : resOn(st) ? 'wood' : 'wall', d: 0 }]; }
  function setWalls(st, p, ls) { st.walls = st.walls || {}; if (ls.length) st.walls[p] = ls; else delete st.walls[p]; st.fort[p] = !ls.length ? 0 : ls.some(l => l.m === 'stone') ? 2 : 1; }
  const wallsUp = (st, p) => deepOn(st) && !!st.city[p] && !!st.fort[p];
  const wallLeft = l => Math.max(0, WALL_HP[l.m] - (l.d | 0));
  const wallText = ls => ls.length ? ls.map(l => WALL_NAME[l.m] || 'wall').join(', ') : 'no walls';
  // noRebuild, wallMax: may pid build one more wall around city p? (null: yes)
  function wallBuyCheck(st, pid, p) {
    if (!P[p] || st.own[p] !== pid || !st.city[p]) return 'Wall one of your cities.';
    if (wallLayers(st, p).length >= WALL_MAX) return `${P[p].name} has ${WALL_MAX} walls already: that is the most.`;
    if (besieged(st, p)) return `${P[p].name} is under siege: no building walls until it is lifted.`;
    return null;
  }
  // catapultsFirst, catapultDie, catapultCrew, wallHits: the besiegers' catapults together roll one die an exchange at the
  // outermost wall (a stone wall 6+, a wooden wall 5+, one less a catapult beyond the first and one less with a sapper
  // or an engineer, never below 2); a hit breaks that wall. Seeded dice only.
  function batter(st, p, by, cats, bonus) {
    const ls = wallLayers(st, p).map(l => ({ m: l.m, d: l.d | 0 })); if (!ls.length || !cats) return [];
    const top = ls[ls.length - 1], need = batterNeed(top.m, cats, bonus), roll = d6(st), hit = roll >= need, shots = [{ roll, need, hit, cats, bonus: bonus > 0 || undefined }]; let broke = 0;
    if (hit) { top.d++; if (top.d >= WALL_HP[top.m]) { ls.pop(); broke++; } }
    setWalls(st, p, ls);
    fx(st, 'batter', { at: p, by, owner: st.own[p], shots: shots.map(defined), walls: ls.map(l => ({ m: l.m, d: l.d })), broke, cats, need, wall: top.m });
    log(st, `🪨 ${st.players[by].name}'s ${cats > 1 ? cats + ' catapults roll' : 'catapult rolls'} one die at the ${WALL_NAME[top.m] || 'wall'} of ${P[p].name} (${need}+ to hit): ${roll}, ${hit ? 'the wall falls!' : 'a miss'}${hit ? (ls.length ? ` Walls left: ${wallText(ls)}.` : ' The walls are down: now the defenders can be stormed!') : ''}`, by, !!broke);
    return shots;
  }
  // the attacker's catapults that shoot in this exchange (siegeSupport: troops that just arrived at a dug-in siege don't)
  function siegeCats(st, b) { const f = fresh(st, b.at, b.att); return b.old && count(f) ? f.k : units(st, b.at, b.att).k; }
  const simCats = (st, p, q, old) => (old ? stayedAt(st, p, q) : units(st, p, q)).k;

  // ---------- promotion by experience (Andy, Dec 6, 2026, corrected the same day: "Not an army: when I win my 5th battle
  // (with any armies), I get to promote one of the soldiers who won that turn"; all modes; DESIGN.md) ----------
  /* vetWin: each Caesar counts his won land battles (st.players[pid].vw), with any army. vetOffer: at 5 he may promote one
   * infantry from any army of his that won a battle this turn (st.won[pid]: normal turns, the turn in progress;
   * simultaneous orders, this round's battles) to a named general there, free, or decline. vetRestart: either way the
   * count goes back to 0. vetNoOffer (default, flagged): with GEN_CAP generals, or no infantry in those armies, no offer
   * and the count restarts. vetChoice (normal turns): a person's offer stands until the turn in progress ends, then
   * promotes at the last win. vetSecret (simultaneous): a secret choice right after the battles; the timer promotes at the
   * last win. vetBot: bots decide at once, by personality, from public information. */
  const VET_WINS = 5;
  const vetCount = (st, pid) => (st.players[pid] ? st.players[pid].vw | 0 : 0);
  const wonThis = (st, pid) => ((st.won || {})[pid] || []);
  // why no soldier of pid's can be promoted in p (null: one can): a craftsman fighting as infantry is not a soldier
  function promoAt(st, pid, p) {
    const enl = st.res ? st.res.hands.filter(h => h.enl && h.alive && h.pid === pid && h.loc === p).length : 0;
    return units(st, p, pid).i - enl - heroBody(st, p, pid) < 1 ? `no infantry in ${P[p].name}` : null; // a hero's 2 infantry are him
  }
  // the provinces pid may promote in now: his armies that won this turn and still have infantry, the last win last
  const promoOptions = (st, pid) => wonThis(st, pid).filter(p => !promoAt(st, pid, p));
  // why pid gets no offer now (null: he does)
  function vetBlock(st, pid) {
    if (genCount(st, pid) >= GEN_CAP) return `already ${GEN_CAP} generals`;
    if (!promoOptions(st, pid).length) return 'no infantry in an army that won this turn';
    return null;
  }
  function victory(st, pid, p) {
    const pl = st.players[pid]; if (!pl || !count(units(st, p, pid))) return;
    genWin(st, pid, p); // genWins (Dec 7, 2026): every general in the winning army counts the win (the Caesar's count goes on below)
    st.won = st.won || {}; st.won[pid] = wonThis(st, pid).filter(x => x !== p).concat([p]);
    pl.vw = (pl.vw | 0) + 1;
    fx(st, 'victory', { pid, at: p, n: pl.vw });
    if (pl.vw < VET_WINS) { log(st, `⭐ ${pl.name}: ${pl.vw} of ${VET_WINS} victories.`, pid); return; }
    if (st.opts.simul) { pl.vwDue = true; return; } // vetSecret: offered right after the round's battles
    vetOffer(st, pid);
  }
  // vetOffer, vetRestart, vetNoOffer, vetBot: returns true when a person must now choose
  function vetOffer(st, pid) {
    const pl = st.players[pid], wins = pl.vw | 0; pl.vw = 0; delete pl.vwDue;
    if (st.phase !== 'play' || pl.out) return false;
    const why = vetBlock(st, pid);
    if (why) { fx(st, 'promoOffer', { pid, wins, skip: why }); log(st, `⭐ ${pl.name} has won ${wins} battles, but no soldier can be promoted (${why}): the count starts again.`, pid, true); return false; }
    fx(st, 'promoOffer', defined({ pid, wins, opts: promoOptions(st, pid), bot: pl.bot || undefined }));
    if (pl.bot) { promoAnswer(st, pid, botPromotes(st, pid), wins); return false; }
    log(st, `⭐ ${pl.name} has won ${wins} battles: he may promote a soldier who won this turn to general, or decline.`, pid, true);
    if (!st.opts.simul) st.promo = (st.promo || []).filter(x => x.pid !== pid).concat([{ pid, wins, exp: true }]);
    return true;
  }
  // a promotion made (at: the province) or declined (at null); checked again when it is made
  function promoAnswer(st, pid, at, wins) {
    const pl = st.players[pid];
    if (at == null) { fx(st, 'promoDecline', { pid, wins }); log(st, `⭐ ${pl.name} declines the promotion; the count starts again.`, pid); return; }
    const why = genCount(st, pid) >= GEN_CAP ? `already ${GEN_CAP} generals` : promoAt(st, pid, at);
    if (why) { fx(st, 'promoDecline', { pid, wins, why }); log(st, `⭐ ${pl.name}'s promotion lapses: ${why}.`, pid); return; }
    takeUnits(st, at, pid, { i: 1, c: 0, k: 0 });
    const L = { id: st.leaders.length, pid, color: pl.color, kind: 'general', loc: at, moved: true, alive: true, u: Z(), hired: true, promoted: true };
    st.leaders.push(L);
    fx(st, 'promote', { pid, at, leader: L.id, wins, free: true });
    log(st, `⭐ Veterans! After ${wins} victories, ${pl.name} raises one of his soldiers in ${P[at].name} to General ${genName(st, L)}.`, pid, true);
  }
  // vetBot: usually yes, in the winning army with the most infantry; sometimes no when every one is thin (2 infantry or
  // fewer: the cautious more often), or with 6 generals already. Public information and a hash, never the dice.
  function botPromotes(st, pid) {
    const per = persona(st, pid), opts = promoOptions(st, pid); if (!opts.length) return null;
    const best = opts.slice().sort((a, b) => units(st, b, pid).i - units(st, a, pid).i || b - a)[0];
    let no = 0.06; if (units(st, best, pid).i <= 2) no += per.guard > 1.5 ? 0.45 : 0.3; if (genCount(st, pid) >= 6) no += 0.15;
    return whim(st, pid, 700 + st.leaders.length) < no ? null : best;
  }
  // normal turns: offers nobody answered promote at the last win when the turn ends (vetChoice, default)
  function promoTurnEnd(st) {
    for (const o of st.promo || []) { if (!o.exp || st.players[o.pid].out) continue; const op = promoOptions(st, o.pid); log(st, `⏳ ${st.players[o.pid].name} didn't choose: the promotion goes to the army of the last win.`, o.pid); promoAnswer(st, o.pid, op.length ? op[op.length - 1] : null, o.wins); }
    delete st.promo; st.won = {};
  }

  // ===================== Dec 7, 2026 (Andy): short rations, siege terms, relief by anyone, desertion, generals' levels =====
  /* DESIGN.md "Dec 7, 2026" has every rule in words; LR.DEC7_RULES lists them and tests/rules-dec7.js checks each one.
   * rations: in a dug-in siege, from its 4th siege turn the trapped defenders roll 1 die, 1 more each turn after; each 6
   *   loses 1 unit, infantry first (rationsDice). Siege turn 1 is the round it was dug in (sg.since); one roll a round.
   * terms: the besieged offers the besieger talents, wood, stone, prisoners and a general to lift the siege (an offer
   *   like any other: envoys in normal turns, the diplomacy round in simultaneous orders). termsCease: accepted, the
   *   besiegers march out with no parting shot and the two keep a ceasefire for 2 rounds (default, flagged).
   * reliefAny: anyone may attack the besiegers (they fire first); nobody enters the sealed city. reliefCease: a relief that
   *   breaks the siege brings a ceasefire on every side in it (besiegers, owner, relievers) for 2 rounds (default, flagged).
   * ceasefire: a peace nobody can break (a march into a partner is refused); ceaseOut: when it ends, armies of the two still
   *   sharing a province leave it (the one who doesn't own it), or disband with nowhere to go (default, flagged).
   * desertion: each army counts its turns more than 2 provinces (a sea crossing is one) from any city of its owner;
   *   from the 4th it rolls 1 die, 1 more each turn after, each 6 loses 1 unit, infantry first (default); back in range
   *   the count is 0. desertRange: +1 province for each level of its best general above 1. desertGarrison: troops in a
   *   city of their owner never roll. desertLeaderless: a leaderless stack keeps the count itself; armies that meet
   *   keep the higher count (default, flagged).
   * genWins, genLevels: each general counts the land battles won by the army he is in (genAllWin: all of them, default);
   *   1 win to level 2, 2 more to 3, 3 more to 4, 4 more to 5 (10 in all); level 5 is a hero. lvFirst: level 3 gives +1 to
   *   the army's first roll in a battle; lvReroll: level 4 one reroll of a miss a battle. genKeep (Andy, Dec 7, 2026,
   *   later, replacing the average (genMerge, mergeLv) and before it "all drop to the lowest"): generals in one army each
   *   keep their own level and their wins toward the next; heroes stay heroes. heroBuy: a hero costs twice a general and counts toward the cap (default). heroAward:
   *   LR.awardHero (the Olympics' hero bundle). heroCapture (Andy, Dec 7, 2026, replacing heroNoCapture): a hero
   *   beaten with his army or alone is taken prisoner like any general, and ransomed, traded or freed the same way; he
   *   keeps his level and wins while held (default, flagged); his ransom is worth his level (genWorth: a hero twice a
   *   level 1 general, default, flagged), and the bots value him so (default, flagged).
   *   heroAlone: a hero marches and fights alone as 2 infantry (default). vetStays: the Caesar's 5 victories still make a
   *   general. lvBot: bots weigh levels and heroes by personality, from what everyone can see. */
  const DEC7_RULES = ['buyAnyCity', 'rations', 'rationsDice', 'terms', 'termsCease', 'termsBot', 'reliefAny', 'reliefCease', 'ceasefire', 'ceaseOut', 'peaceOut', 'desertCount', 'desertDice', 'desertReset', 'desertRange', 'desertGarrison', 'desertLeaderless', 'genWins', 'genLevels', 'genAllWin', 'lvFirst', 'lvReroll', 'genKeep', 'hero', 'heroBuy', 'heroAward', 'heroCapture', 'heroAlone', 'vetStays', 'lvBot'];
  const LV_MAX = 5, RATIONS_FROM = 4, DESERT_RANGE = 2, DESERT_AFTER = 3, CEASE_ROUNDS = 2, HERO_BODY = 2;
  const lvOf = l => (l && l.kind === 'general' ? Math.max(1, Math.min(LV_MAX, l.lv | 0 || 1)) : 1);
  const isHero = l => !!l && l.kind === 'general' && lvOf(l) >= LV_MAX;
  const lvNeed = lv => lv; // genLevels: wins from level lv to the next: 1, 2, 3, 4
  const bestLv = (st, p, pid, only) => (only || leadersAt(st, p, pid)).reduce((b, l) => Math.max(b, lvOf(l)), 1);
  const stars = lv => '★'.repeat(lv) + '☆'.repeat(LV_MAX - lv);
  const lvEdge = lv => 1 + 0.07 * (lv - 1); // lvBot: what a general's level is worth to a bot's sums
  // the replaced merge rule's average (Dec 7, 2026; genKeep replaced it the same day), kept for the record
  const mergeLv = gs => Math.floor(gs.reduce((x, g) => x + lvOf(g), 0) / gs.length);
  // genWorth (Dec 7, 2026, default, flagged): what one general is worth in talents (ransom, terms, bots): a general's worth
  // times 1 + 0.25 a level above 1, so a level 5 hero is worth twice a level 1 general
  const genWorth = (st, l) => Math.round(genValue(st) * (1 + 0.25 * (lvOf(l) - 1)));
  // genWins, genLevels: every general of pid in p counts the win
  function genWin(st, pid, p) {
    for (const L of leadersAt(st, p, pid)) {
      if (L.kind !== 'general' || isHero(L)) continue;
      L.xw = (L.xw | 0) + 1; if (L.xw < lvNeed(lvOf(L))) continue;
      L.lv = lvOf(L) + 1; L.xw = 0;
      fx(st, 'levelUp', defined({ pid, leader: L.id, at: p, lv: L.lv, hero: L.lv >= LV_MAX || undefined }));
      log(st, L.lv >= LV_MAX ? `🦸 Hero! General ${genName(st, L)} of ${st.players[pid].name} has won his 10th battle: he is a hero.` : `⭐ General ${genName(st, L)} of ${st.players[pid].name} reaches level ${L.lv} (${stars(L.lv)}).`, pid, L.lv >= 3);
    }
  }
  // genKeep (Andy, Dec 7, 2026, later; replaces the average and, before it, "all drop to the lowest"): generals who end up
  // in one army each keep their own level and their wins toward the next, heroes too. The marches still call genMerge, which
  // only tells the screen (fx genMerge, keep: true) so it can say so.
  function genMerge(st, p, pid, L) { // only says so (the toast): nothing changes
    if (!L || L.kind !== 'general' || !count(L.u || Z())) return;
    const gs = leadersAt(st, p, pid).filter(x => x.kind === 'general' && count(x.u || Z())); if (gs.length < 2) return;
    fx(st, 'genMerge', { pid, at: p, keep: true, list: gs.map(x => ({ id: x.id, lv: lvOf(x) })) });
  }
  function newHero(st, pid, at) {
    const pl = st.players[pid], L = { id: st.leaders.length, pid, color: pl.color, kind: 'general', loc: at, moved: true, alive: true, u: Z(), hired: true, lv: LV_MAX, xw: 0 };
    st.leaders.push(L); return L;
  }
  // heroAward: a hero for pid at his home (or `at`; the Olympics' prize); counts toward the cap. awardHero returns a new
  // state (or null); heroGive does it in place and returns the hero (or null)
  function heroGive(st, pid, why, at) {
    const pl = st.players[pid]; if (!pl || pl.out || genCount(st, pid) >= GEN_CAP) return null;
    const p = at != null ? at : pl.home, L = newHero(st, pid, p);
    fx(st, 'levelUp', { pid, leader: L.id, at: p, lv: LV_MAX, hero: true, award: why || 'award' });
    log(st, `🦸 Hero! ${pl.name} wins General ${genName(st, L)}, a hero${why ? ' (' + why + ')' : ''}.`, pid, true);
    return L;
  }
  function awardHero(state, pid, why) { const st = clone(state); if (!heroGive(st, pid, why)) return null; st.v++; return st; }
  // heroAlone: for the battles, a hero with no troops of his own side stands as 2 infantry (st.heroB); heroDown takes away
  // what is left of them when the battles are over (they were only ever him)
  const heroBody = (st, p, pid) => (st.heroB || []).filter(r => r.p === p && r.pid === pid).reduce((s, r) => s + Math.min(r.n, units(st, p, pid).i), 0);
  function heroUp(st, mover) {
    for (const L of st.leaders) {
      if (!L.alive || !isHero(L) || count(units(st, L.loc, L.pid))) continue;
      const p = L.loc, q = L.pid; if ((st.heroB || []).some(r => r.p === p && r.pid === q)) continue;
      const foes = presentPids(st, p).some(o => o !== q && !atPeace(st, q, o) && count(units(st, p, o)));
      const takes = (mover == null ? L.moved : mover === q) && st.own[p] !== q && !(st.own[p] >= 0 && atPeace(st, q, st.own[p]));
      if (!foes && !takes) continue;
      addUnits(st, p, q, { i: HERO_BODY, c: 0, k: 0 }, !!L.moved);
      st.heroB = (st.heroB || []).concat([{ lid: L.id, pid: q, p, n: HERO_BODY }]);
      if (st.sim && st.sim.stay && !L.moved) { const k = p + ':' + q, s0 = st.sim.stay[k] || Z(); st.sim.stay[k] = { i: s0.i + HERO_BODY, c: s0.c, k: s0.k }; }
    }
  }
  function heroDown(st) {
    const list = st.heroB || []; if (!list.length) return; delete st.heroB;
    for (const r of list) { const left = Math.min(r.n, units(st, r.p, r.pid).i); if (left > 0) takeUnits(st, r.p, r.pid, { i: left, c: 0, k: 0 }); }
  }
  function heroMoved(st, pid, from, to) { for (const r of st.heroB || []) if (r.pid === pid && r.p === from) { r.n = Math.min(r.n, units(st, from, pid).i); r.p = to; } }

  // ---------- ceasefire (siege terms and relief attacks) ----------
  function ceaseText(st, pid, q) { const c = (st.cease || []).find(x => (x.a === pid && x.b === q) || (x.a === q && x.b === pid)); if (c && c.oly) return `🕊️ Olympic truce: no attacks on ${st.players[q].name} or marches into his land until the end of round ${c.until}.`; return `A ceasefire with ${st.players[q].name} holds until the end of round ${c ? c.until : st.round}: no attacks.`; }
  function makeCease(st, pids, at, why) {
    const list = [...new Set(pids)].filter(q => q >= 0 && st.players[q] && !st.players[q].out), until = st.round + CEASE_ROUNDS; if (list.length < 2) return;
    st.cease = (st.cease || []).filter(c => !(list.includes(c.a) && list.includes(c.b)));
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) st.cease.push({ a: list[i], b: list[j], until, at });
    fx(st, 'cease', { pids: list, at, until, why });
    log(st, `🤝 Ceasefire at ${P[at].name}: ${list.map(q => st.players[q].name).join(', ')} may not attack each other until the end of round ${until}.`, list[0], true);
  }
  // where pid's troops in p can go without a fight: his own or unowned land next door with no enemy in it, not besieged
  const freeSpot = (st, pid, p) => P[p].adj.filter(q => (st.own[q] === pid || st.own[q] === -1) && !presentPids(st, q).some(x => x !== pid && !atPeace(st, pid, x)) && !besieged(st, q)).sort((a, b) => (st.own[b] === pid) - (st.own[a] === pid) || a - b)[0];
  // pid's troops and leaders in p leave to a free spot (no parting shot); with nowhere to go they stay (null)
  function marchOut(st, pid, p) {
    const to = freeSpot(st, pid, p); if (to == null) return null;
    const u = units(st, p, pid), ls = leadersAt(st, p, pid);
    heroMoved(st, pid, p, to); takeUnits(st, p, pid, u); addUnits(st, to, pid, u, !st.sim); for (const l of ls) { l.loc = to; if (!st.sim) l.moved = true; } // in simultaneous orders the round's orders are still to come
    if (resOn(st)) moveEnlisted(st, pid, p, to);
    fx(st, 'smove', { list: [{ pid, leaders: ls.map(l => l.id), u, from: p, to, path: [{ p: to }], mode: 'land' }] });
    return to;
  }
  // peaceOut (Andy, Dec 7, 2026): when a peace runs out with armies of its two sides in one province, they separate like
  // at the end of a ceasefire: the side that doesn't own the province leaves for its own or unowned land next door with no
  // enemy in it (freeSpot); with nowhere to go its troops disband and its leaders ride home. Where neither owns it, the
  // later in turn order leaves (as ceaseOut). Not while a new peace or a ceasefire still holds between them. Both modes.
  function peaceOut(st, ended) {
    for (const t of ended || []) {
      if (st.players[t.a].out || st.players[t.b].out || atPeace(st, t.a, t.b)) continue;
      for (let p = 0; p < P.length; p++) {
        const has = q => count(units(st, p, q)) > 0 || leadersAt(st, p, q).length > 0;
        if (!has(t.a) || !has(t.b)) continue;
        const q = st.own[p] === t.a ? t.b : st.own[p] === t.b ? t.a : st.order.indexOf(t.a) > st.order.indexOf(t.b) ? t.a : t.b;
        fx(st, 'peaceOut', { pid: q, at: p });
        const to = marchOut(st, q, p);
        if (to != null) { log(st, `${st.players[q].name}'s army leaves ${P[p].name} for ${P[to].name} as the peace runs out.`, q); continue; }
        const u = units(st, p, q); takeUnits(st, p, q, u); for (const l of leadersAt(st, p, q)) { l.loc = st.players[q].home; l.u = Z(); l.moved = true; }
        fx(st, 'inherit', { pid: q, at: p, to: -1 }); log(st, `${st.players[q].name}'s army in ${P[p].name} has nowhere to go as the peace runs out: the troops disband and the leaders ride home.`, q);
      }
    }
  }
  // ceaseOut (default, flagged): when a ceasefire ends, armies of its two sides still in one province: the side that doesn't
  // own it leaves (both, where neither owns it, the later in turn order); with nowhere to go its troops disband and its
  // leaders ride home
  function ceaseLapse(st) {
    if (!st.cease) return;
    const gone = st.cease.filter(c => c.until < st.round || st.players[c.a].out || st.players[c.b].out);
    st.cease = st.cease.filter(c => !gone.includes(c)); if (!st.cease.length) delete st.cease;
    // olyTruce: the Olympic truce ends as one (one line, one effect), then its pairs part like any ceasefire's (ceaseOut)
    if (gone.some(c => c.oly)) { const c0 = gone.find(c => c.oly); log(st, `🕊️ The Olympic truce of year ${c0.year} is over: the Caesars may attack each other again.`, null, true); fx(st, 'olyTruce', { end: true, year: c0.year, round: st.round }); }
    for (const c of gone) {
      if (st.players[c.a].out || st.players[c.b].out || atPeace(st, c.a, c.b)) continue;
      if (!c.oly) { log(st, `The ceasefire between ${st.players[c.a].name} and ${st.players[c.b].name} ends.`); fx(st, 'ceaseEnd', { a: c.a, b: c.b, at: c.at }); }
      for (let p = 0; p < P.length; p++) {
        if (!presentPids(st, p).includes(c.a) || !presentPids(st, p).includes(c.b)) continue;
        const q = st.own[p] === c.a ? c.b : st.own[p] === c.b ? c.a : st.order.indexOf(c.a) > st.order.indexOf(c.b) ? c.a : c.b;
        const to = marchOut(st, q, p);
        if (to != null) { log(st, `${st.players[q].name}'s army leaves ${P[p].name} for ${P[to].name} as the ceasefire ends.`, q); continue; }
        const u = units(st, p, q); takeUnits(st, p, q, u); for (const l of leadersAt(st, p, q)) { l.loc = st.players[q].home; l.u = Z(); l.moved = true; }
        fx(st, 'inherit', { pid: q, at: p, to: -1 }); log(st, `${st.players[q].name}'s army in ${P[p].name} has nowhere to go as the ceasefire ends: the troops disband and the leaders ride home.`, q);
      }
    }
  }

  // ---------- rations ----------
  const siegeOf = (st, p) => (P[p] ? siegeAt(st, p) || (st.simSieges || []).find(x => x.at === p) || null : null);
  const siegeTurn = (st, sg) => st.round - (sg.since | 0) + 1;
  const rationDice = (st, sg) => Math.max(0, siegeTurn(st, sg) - RATIONS_FROM + 1);
  // losses of one unit for each 6, infantry first, out of u (the troops that roll)
  function sixes(st, u, dice) { const rolls = [], lost = Z(), g = Object.assign(Z(), u); for (let d = 0; d < dice; d++) { const r = d6(st); rolls.push(r); if (r === 6) { const k = TY.find(x => g[x] > 0); if (k) { g[k]--; lost[k]++; } } } return { rolls, lost }; }
  function rations(st, sg) {
    const p = sg.at, owner = st.own[p], n = siegeTurn(st, sg), dice = rationDice(st, sg);
    if (owner < 0 || !dice || sg.rr === st.round) return;
    sg.rr = st.round;
    const all = units(st, p, owner), col = st.sim ? reliefArrivals(st, p, owner) : reliefOf(st, p, owner), gar = { i: all.i - col.i, c: all.c - col.c, k: all.k - col.k }; if (!count(gar)) return;
    const { rolls, lost } = sixes(st, gar, dice);
    if (count(lost)) takeUnits(st, p, owner, lost);
    fx(st, 'rations', { at: p, owner, by: sg.by.slice(), turn: n, dice, rolls, lost });
    log(st, `🍞 Short rations in ${P[p].name} (siege turn ${n}): the defenders roll ${dice} ${dice > 1 ? 'dice' : 'die'}: ${rolls.join(', ')}${count(lost) ? `; ${desc(lost)} lost` : '; nobody lost'}.`, owner, true);
  }

  // ---------- desertion ----------
  let DIST = null, DIST_KEY = null; // provinces apart by land, a sea crossing counting as one step (per map)
  function dist() {
    if (DIST && DIST_KEY === M.key) return DIST;
    DIST_KEY = M.key;
    DIST = P.map((x, s) => { const d = P.map(() => 99); d[s] = 0; const q = [s]; while (q.length) { const a = q.shift(), nb = P[a].adj.slice(); for (const z of P[a].seas || []) for (const b of SEA[z].coast) if (b !== a) nb.push(b); for (const b of nb) if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } } return d; });
    return DIST;
  }
  function cityDist(st, pid, p) { const D = dist()[p]; let m = 99; for (let q = 0; q < P.length; q++) if (st.own[q] === pid && st.city[q] && D[q] < m) m = D[q]; return m; }
  const desertRange = (st, p, pid) => DESERT_RANGE + bestLv(st, p, pid) - 1;
  const awayCount = (st, p, pid) => Math.max((A(st, p, pid) || {}).aw | 0, ...leadersAt(st, p, pid).map(l => l.aw | 0));
  function desertion(st, pid) {
    if (st.phase !== 'play' || !st.players[pid] || st.players[pid].out) return;
    for (let p = 0; p < P.length; p++) {
      const a = A(st, p, pid); if (!a || !count(a)) continue;
      const ls = leadersAt(st, p, pid), far = cityDist(st, pid, p) > desertRange(st, p, pid);
      if (!far) { delete a.aw; for (const l of ls) delete l.aw; continue; } // desertReset, desertGarrison
      const c = awayCount(st, p, pid) + 1; a.aw = c; for (const l of ls) l.aw = c;
      if (c <= DESERT_AFTER) continue;
      const dice = c - DESERT_AFTER, { rolls, lost } = sixes(st, units(st, p, pid), dice);
      if (count(lost)) takeUnits(st, p, pid, lost);
      fx(st, 'desert', { pid, at: p, turns: c, dice, rolls, lost });
      log(st, `🚶 Desertion! ${st.players[pid].name}'s army in ${P[p].name} has been ${c} turns far from its cities: ${dice} ${dice > 1 ? 'dice' : 'die'}, ${rolls.join(', ')}${count(lost) ? `; ${desc(lost)} slip away` : '; nobody leaves'}.`, pid, !!count(lost));
    }
  }
  // what the army card shows: { turns, range, far, next } (next: the dice it will roll at the end of its next turn away)
  function awayOf(st, p, pid) { const far = cityDist(st, pid, p) > desertRange(st, p, pid), turns = awayCount(st, p, pid); return { turns: far ? turns : 0, range: desertRange(st, p, pid), far, next: far ? Math.max(0, turns + 1 - DESERT_AFTER) : 0 }; }

  // ---------- siege terms ----------
  const termsOffer = (a, pid, round) => defined({ kind: 'terms', from: pid, to: a.to, at: a.at, give: goods(a.give), free: (a.free || []).length ? a.free.slice() : undefined, leader: a.leader != null ? a.leader : undefined, round });
  function termsText(st, o) {
    const g = goods(o.give), bits = GOODS.some(k => g[k]) ? [goodsText(g)] : [];
    for (const id of o.free || []) bits.push(`General ${genName(st, st.leaders[id])} freed`);
    if (o.leader != null) bits.push(`General ${genName(st, st.leaders[o.leader])} ${lvOf(st.leaders[o.leader]) > 1 ? stars(lvOf(st.leaders[o.leader])) + ' ' : ''}changing sides`);
    return bits.join(', ') || 'nothing';
  }
  function termsCheck(st, pid, a) {
    const p = a.at, sg = siegeOf(st, p), me = st.players[pid], T = st.players[a.to];
    if (!sg || st.own[p] !== pid) return 'Offer terms for one of your cities under siege.';
    if (!sg.by.includes(a.to)) return `${T.name} is not besieging ${P[p].name}.`;
    const g = goods(a.give); for (const k of GOODS) { if (g[k] < 0) return 'Bad numbers.'; if (g[k] > (me[k] | 0)) return `You don't have ${g[k]} ${k === 'gold' ? 'talents' : k}.`; }
    for (const id of a.free || []) { const L = st.leaders[id]; if (!L || L.alive || L.held !== pid || L.pid !== a.to) return 'You can only free their generals that you hold.'; }
    if (a.leader != null) { const L = st.leaders[a.leader]; if (!L || !L.alive || L.pid !== pid || L.kind !== 'general') return 'Pick one of your generals.'; if (genCount(st, pid) <= 1) return 'You have only one general left.'; if (genCount(st, a.to) >= GEN_CAP) return `They already have ${GEN_CAP} generals.`; }
    if (!GOODS.some(k => g[k]) && !(a.free || []).length && a.leader == null) return 'Offer something: talents, wood, stone, prisoners or a general.';
    return null;
  }
  // termsCease: accepted, checked again (still besieged, still payable); the besiegers march out and a ceasefire follows
  function termsDone(st, o, yes) {
    const F = st.players[o.from], T = st.players[o.to], p = o.at, sg = siegeAt(st, p);
    if (!yes) { log(st, `${T.name} refuses ${F.name}'s terms for ${P[p].name}: the siege goes on.`, o.to); fx(st, 'terms', { from: o.from, to: o.to, at: p, yes: false }); return; }
    const g = goods(o.give), L = o.leader != null ? st.leaders[o.leader] : null;
    const why = !sg || st.own[p] !== o.from || !sg.by.includes(o.to) || !count(units(st, p, o.to)) ? 'the siege is over' : GOODS.some(k => (F[k] | 0) < g[k]) ? `${F.name} can no longer pay` : (o.free || []).some(id => { const x = st.leaders[id]; return !x || x.alive || x.held !== o.from; }) ? 'a prisoner is gone' : L && (!L.alive || L.pid !== o.from || genCount(st, o.to) >= GEN_CAP || genCount(st, o.from) <= 1) ? 'the general can no longer change sides' : null;
    if (why) { log(st, `The terms for ${P[p].name} fell through: ${why}.`, o.to); fx(st, 'terms', { from: o.from, to: o.to, at: p, yes: false, failed: why }); return; }
    for (const k of GOODS) if (g[k]) { F[k] -= g[k]; T[k] = (T[k] | 0) + g[k]; }
    for (const id of o.free || []) freePrisoner(st, st.leaders[id]);
    if (L) { keepNames(st, o.from); keepNames(st, o.to); L.pid = o.to; L.color = T.color; L.loc = T.home; L.u = Z(); L.moved = true; }
    const to = marchOut(st, o.to, p);
    sg.by = sg.by.filter(q => q !== o.to);
    if (st.sim) st.sim.sieges = st.sim.sieges.filter(x => x.by.length); else siegeTidy(st);
    fx(st, 'terms', defined({ from: o.from, to: o.to, at: p, yes: true, give: g, free: o.free, leader: o.leader, out: to == null ? -1 : to }));
    log(st, `🏳️ ${T.name} accepts ${F.name}'s terms (${termsText(st, o)}) and lifts the siege of ${P[p].name}${to == null ? ': with nowhere to go, the besiegers camp where they are' : `: the besiegers march out to ${P[to].name}`}.`, o.to, true);
    makeCease(st, [o.from, o.to], p, 'terms');
  }
  // what lifting the siege of p is worth, from what everyone can see (the bots' measure for terms, both ways)
  const termsWorth = (st, p) => Math.round((20 + P[p].value * 2 + (st.city[p] ? 10 : 0) + (st.own[p] >= 0 && st.players[st.own[p]].home === p ? 40 : 0)) * infl(st));
  const termsVal = (st, o) => { const g = goods(o.give), L = o.leader != null ? st.leaders[o.leader] : null; return g.gold + (g.wood + g.stone) * 5 * infl(st) + (o.free || []).reduce((x, id) => x + genWorth(st, st.leaders[id]), 0) + (L ? genWorth(st, L) : 0); }; // genWorth: by level
  // termsBot: the besieger takes terms worth what the siege is worth to him (more when he is winning, less when not)
  function botTermsAnswer(st, o) {
    const me = persona(st, o.to), p = o.at, mine = strength(units(st, p, o.to)), theirs = defStrength(st, p, st.own[p]);
    let need = termsWorth(st, p) * (1.3 - 0.5 * Math.min(1, me.accept)); if (mine > theirs * 1.6) need *= 1.5; else if (mine < theirs * 0.9) need *= 0.6;
    return termsVal(st, o) >= need * (0.85 + 0.3 * whim(st, o.to, o.from * 11 + p + 900));
  }
  // termsBot: a besieged bot offers terms when the siege goes badly (stronger besiegers, or short rations near)
  function botTerms(st, pid, sim) {
    const me = st.players[pid], per = persona(st, pid);
    for (const sg of siegeList(st).concat(st.simSieges || [])) {
      const p = sg.at; if (st.own[p] !== pid) continue;
      const by = sg.by.find(q => !st.players[q].out && count(units(st, p, q))); if (by == null) continue;
      if (!(strength(units(st, p, by)) > defStrength(st, p, pid) * 0.9 || siegeTurn(st, sg) >= RATIONS_FROM - 1)) continue;
      if (whim(st, pid, 950 + p) > 0.3 + per.peace * 0.5) continue;
      const worth = termsWorth(st, p), gold = Math.max(0, Math.min(me.gold - 5, worth)), free = prisonersOf(st, pid, by).map(l => l.id).slice(0, 2);
      const give = { gold, wood: resOn(st) ? Math.min(me.wood | 0, 4) : 0, stone: resOn(st) ? Math.min(me.stone | 0, 4) : 0 };
      if (gold < worth * 0.5 && !free.length) continue;
      const a = { t: sim ? 'offer' : 'propose', kind: 'terms', to: by, at: p, give }; if (free.length) a.free = free;
      return a;
    }
    return null;
  }
  // the map's badges (all three renderers): 🍞 short rations on a besieged city (the dice it rolls), 🚶 a camp far from
  // its cities (its turns away), from the state everyone sees
  function badgesOf(st) {
    const out = [];
    for (const sg of siegeList(st)) { const n = siegeTurn(st, sg); if (n >= RATIONS_FROM - 1) out.push({ p: sg.at, kind: 'rations', pid: st.own[sg.at], text: '🍞' + Math.max(0, n - RATIONS_FROM + 1), n }); }
    for (let p = 0; p < P.length; p++) for (const k of Object.keys(st.army[p] || {})) { const q = +k, a = st.army[p][k]; if (!count(a)) continue; const t = awayCount(st, p, q); if (t > 0 && cityDist(st, q, p) > desertRange(st, p, q)) out.push({ p, kind: 'desert', pid: q, text: '🚶' + t, n: t }); }
    return out;
  }

  // ---------- open offers to the table (Andy, Dec 5, 2026: "players can always shoot a negotiation out to the table";
  // both modes; DESIGN.md "Open offers to the table") ----------
  /* tableOffer: any Caesar may post one open offer at any time (a trade of talents, wood and stone; peace; a ransom he
   * will pay; one of his generals for sale). tableWithdraw: he may take it back. tableAccept: any other Caesar may take
   * it; the first to accept gets it, and it is checked then (tablePay: a deal the poster can no longer pay fails).
   * tableTie: in simultaneous orders, acceptances sent in one secret phase are settled when the phase ends, in token
   * order. tableDefer: trades apply at once; peace and generals take effect at the end of the turn in progress (normal
   * turns) or with the deals of the next diplomacy round (simultaneous). tableLapse: offers lapse at the end of the round.
   * State: st.table (the offers, public), st.tableDue (accepted deals waiting), and the claims in st.sim.priv[pid].take (a list of posters). */
  const TABLE_RULES = ['tableOffer', 'tableWithdraw', 'tableAccept', 'tablePay', 'tableTie', 'tableDefer', 'tableLapse'];
  const TABLE_ACTS = ['table', 'untable', 'take'];
  const tableText = (st, o) => {
    const gn = id => 'General ' + genName(st, st.leaders[id]);
    if (o.kind === 'trade') return `${goodsText(goods(o.give))} for ${goodsText(goods(o.get))}`;
    if (o.kind === 'peace') return `peace for ${o.years} year${o.years > 1 ? 's' : ''}`;
    if (o.kind === 'ransom') return `${o.gold} talents to whoever holds ${gn(o.leader)}, to send him home`;
    return `${gn(o.leader)} for sale, ${o.gold} talents`;
  };
  // what the taker needs for the offer to go through (the poster's side is checked when the deal is done)
  function tableTakeCheck(st, pid, o) {
    const me = st.players[pid];
    if (o.kind === 'trade') { const get = goods(o.get); for (const k of GOODS) if (get[k] > (me[k] | 0)) return `You don't have ${get[k]} ${k === 'gold' ? 'talents' : k}.`; return null; }
    if (o.kind === 'peace') { if (inTreaty(st, pid, o.from)) return 'You are already at peace.'; if (oathbreaker(st, pid) || oathbreaker(st, o.from)) return 'An oathbreaker can\'t sign a treaty.'; if (siegeBetween(st, pid, o.from)) return 'A siege is on between you: lift it first.'; return null; }
    const L = st.leaders[o.leader];
    if (o.kind === 'ransom') return L && !L.alive && L.held === pid ? null : 'Only the Caesar who holds that general can take this.';
    if (me.gold < o.gold) return 'Not enough talents.';
    return genCount(st, pid) >= GEN_CAP ? `You already have ${GEN_CAP} generals.` : null;
  }
  function tableCheck(st, pid, a) {
    const me = st.players[pid]; if (!me) return 'Pick a seat.'; if (me.out) return 'You are out of the war.';
    const T = st.table || [];
    if (a.t === 'untable') return T.some(o => o.from === pid) ? null : 'You have no offer on the table.';
    if (a.t === 'table') {
      if (T.some(o => o.from === pid)) return 'You already have an offer on the table: withdraw it first.';
      if (a.kind === 'trade') return resOn(st) ? tradeCheck(st, pid, a) : 'Trades of goods need the Resources option.';
      if (a.kind === 'peace') { if (oathbreaker(st, pid)) return 'Nobody will sign a treaty with an oathbreaker.'; return a.years === 1 || a.years === 2 ? null : 'Peace for one year or two.'; }
      const L = st.leaders[a.leader], g = a.gold;
      if (a.kind !== 'ransom' && a.kind !== 'sellgen') return 'Unknown offer.';
      if (!Number.isInteger(g) || g < 1 || g > 9999) return 'Name a price in talents.';
      if (a.kind === 'ransom') { if (!L || L.alive || L.pid !== pid || L.held == null || st.players[L.held].out) return 'Pick one of your generals who is held prisoner.'; return g > me.gold ? 'You don\'t have that many talents.' : null; }
      if (!L || !L.alive || L.pid !== pid || L.kind !== 'general') return 'Pick one of your generals.';
      return genCount(st, pid) <= 1 ? 'You have only one general left.' : null;
    }
    const o = T.find(x => x.from === a.from); if (!o) return 'That offer is gone.';
    if (a.from === pid) return 'That is your own offer.';
    if (st.sim && st.sim.priv[pid] && (st.sim.priv[pid].take || []).includes(a.from)) return 'You already asked for it: it is settled when everyone is done.';
    return tableTakeCheck(st, pid, o);
  }
  function tableApply(st, pid, a) {
    const me = st.players[pid];
    if (a.t === 'table') { // tableOffer
      const o = defined({ from: pid, kind: a.kind, round: st.round, give: a.kind === 'trade' ? goods(a.give) : undefined, get: a.kind === 'trade' ? goods(a.get) : undefined, years: a.kind === 'peace' ? a.years : undefined, leader: a.kind === 'ransom' || a.kind === 'sellgen' ? a.leader : undefined, gold: a.kind === 'ransom' || a.kind === 'sellgen' ? a.gold : undefined });
      st.table = (st.table || []).concat([o]); st.tabled = Object.assign({}, st.tabled, { [pid]: st.round });
      fx(st, 'table', { op: 'post', from: pid, text: tableText(st, o) });
      log(st, `📣 ${me.name} offers to the table: ${tableText(st, o)}.`, pid, true);
      return;
    }
    if (a.t === 'untable') { // tableWithdraw
      st.table = st.table.filter(o => o.from !== pid);
      if (st.sim) for (const q of Object.keys(st.sim.priv)) if (st.sim.priv[q] && st.sim.priv[q].take) st.sim.priv[q].take = st.sim.priv[q].take.filter(x => x !== pid);
      fx(st, 'table', { op: 'withdraw', from: pid }); log(st, `${me.name} takes back the offer to the table.`, pid);
      return;
    }
    const o = st.table.find(x => x.from === a.from);
    // tableTie: in a secret phase of simultaneous orders the acceptance waits for the end of the phase
    if (st.sim && SIM_SECRET.includes(st.step)) { st.sim.priv[pid].take = (st.sim.priv[pid].take || []).concat([a.from]); return; } // a Caesar may ask for several offers in one phase
    tableDeal(st, o, pid, [pid]);
  }
  // tableAccept: the deal between the poster and the taker. tablePay: checked now; a deal someone can't pay fails.
  function tableDeal(st, o, to, asked) {
    const F = st.players[o.from], T = st.players[to];
    st.table = st.table.filter(x => x !== o);
    if (o.kind === 'trade') {
      const give = goods(o.give), get = goods(o.get), short = GOODS.find(k => F[k] < give[k]), short2 = GOODS.find(k => T[k] < get[k]);
      const ok = !short && !short2;
      if (ok) { for (const k of GOODS) { F[k] -= give[k]; T[k] += give[k]; T[k] -= get[k]; F[k] += get[k]; } log(st, `📣 ${T.name} takes ${F.name}'s offer from the table: ${goodsText(get)} for ${goodsText(give)}.`, to, true); }
      else log(st, `📣 ${T.name} took ${F.name}'s offer from the table, but it fell through: ${(short ? F : T).name} can no longer pay.`, to, true);
      fx(st, 'table', defined({ op: 'accept', from: o.from, to, yes: ok, why: ok ? undefined : (short ? F : T).name + ' can no longer pay', asked: asked.length > 1 ? asked : undefined, text: tableText(st, o) }));
      return;
    }
    // tableDefer: peace and generals wait for the end of the turn (normal turns) or the next diplomacy round
    st.tableDue = (st.tableDue || []).concat([{ o, to }]);
    fx(st, 'table', defined({ op: 'accept', from: o.from, to, yes: true, later: true, asked: asked.length > 1 ? asked : undefined, text: tableText(st, o) }));
    log(st, `📣 ${T.name} takes ${F.name}'s offer from the table (${tableText(st, o)}). It takes effect ${st.sim ? 'with the deals of the next diplomacy round' : 'at the end of this turn'}.`, to, true);
  }
  // tableTie: the acceptances of one secret phase, settled in token order (the first who can still take it gets it)
  function tableSettle(st) {
    const S = st.sim; if (!S || !st.table || !st.table.length) return;
    for (const o of st.table.slice().sort((x, y) => rankOf(st, x.from) - rankOf(st, y.from))) {
      const asked = tokenOrder(st).filter(q => S.priv[q] && (S.priv[q].take || []).includes(o.from)); if (!asked.length) continue;
      const to = asked.find(q => !tableTakeCheck(st, q, o));
      for (const q of asked) S.priv[q].take = S.priv[q].take.filter(x => x !== o.from);
      if (to == null) { log(st, `Nobody who asked for ${st.players[o.from].name}'s table offer can take it any more.`, o.from); continue; }
      if (asked.length > 1) log(st, `${asked.map(q => st.players[q].name).join(' and ')} asked for ${st.players[o.from].name}'s table offer at the same time: ${st.players[to].name} is first in token order.`, to, true);
      tableDeal(st, o, to, asked);
    }
  }
  // tableDefer: the waiting deals take effect, each checked again (answer() says why one no longer works)
  function tableDueRun(st) {
    const due = st.tableDue || []; if (!due.length) return; delete st.tableDue;
    for (const { o, to } of due) {
      if (st.phase !== 'play') return;
      const F = st.players[o.from], T = st.players[to]; if (F.out || T.out) continue;
      if (o.kind === 'peace') {
        const why = inTreaty(st, o.from, to) ? 'they are already at peace' : oathbreaker(st, o.from) || oathbreaker(st, to) ? 'an oathbreaker can\'t sign' : siegeBetween(st, o.from, to) ? 'a siege is on between them' : null;
        if (why) { log(st, `The table peace between ${F.name} and ${T.name} fell through: ${why}.`, to); fx(st, 'treaty', { from: o.from, to, yes: false, failed: true }); continue; }
        answer(st, { from: o.from, to, years: o.years, round: st.round }, true);
      } else if (o.kind === 'ransom') answer(st, { kind: 'ransom', from: o.from, to, leader: o.leader, gold: o.gold }, true);
      else { // a general for sale: the taker buys him
        const L = st.leaders[o.leader], ok = L && L.alive && L.pid === o.from && genCount(st, to) < GEN_CAP && genCount(st, o.from) > 1;
        if (!ok) { log(st, `The sale of a general by ${F.name} to ${T.name} fell through.`, to); fx(st, 'deal', { from: to, to: o.from, kind: 'buygen', leader: o.leader, yes: false }); continue; }
        answer(st, { kind: 'buygen', from: to, to: o.from, leader: o.leader, gold: o.gold }, true);
      }
    }
  }
  function tableTurnEnd(st) { if (st.tableDue && !st.sim) tableDueRun(st); }
  // tableLapse: every open offer lapses at the end of the round
  function tableLapse(st) {
    if (!st.table) return;
    if (st.table.length) { fx(st, 'table', { op: 'lapse', n: st.table.length }); log(st, `The offers left on the table lapse with the round.`); }
    delete st.table; if (st.sim) for (const q of Object.keys(st.sim.priv)) if (st.sim.priv[q]) delete st.sim.priv[q].take;
  }
  // bots (public information only, never the dice): take an offer by the judgement they use for an envoy's; a diplomat
  // with no treaty sometimes posts peace; with resources, a bot with a full store posts wood or stone for talents
  function botTakes(st, pid, o) {
    const me = st.players[pid];
    if (o.kind === 'trade') { const give = goods(o.give), get = goods(o.get); return me.gold - get.gold >= 20 && RES.every(k => !give[k] || (me[k] | 0) < 12) && goodsVal(give) >= goodsVal(get) * (1.05 + 0.3 * whim(st, pid, o.from * 13 + 77)); }
    if (o.kind === 'peace') return botAccepts(st, o.from, pid);
    if (o.kind === 'ransom') return botAnswers(st, { kind: 'ransom', from: o.from, to: pid, leader: o.leader, gold: o.gold });
    return genCount(st, pid) < 3 && o.gold <= (st.leaders[o.leader] ? genWorth(st, st.leaders[o.leader]) : genValue(st)) && me.gold >= o.gold + 30;
  }
  function botTable(st, pid) {
    const me = st.players[pid], per = persona(st, pid);
    for (const o of st.table || []) { const a = { t: 'take', from: o.from }; if (o.from !== pid && !tableCheck(st, pid, a) && botTakes(st, pid, o)) return a; }
    if ((st.tabled || {})[pid] === st.round) return null; // one post a round
    if (whim(st, pid, 1200) < per.peace * 0.03 && !oathbreaker(st, pid) && !st.treaties.some(t => t.a === pid || t.b === pid)) return { t: 'table', kind: 'peace', years: 1 };
    if (resOn(st)) for (const k of RES) if (me[k] > 30) { const a = { t: 'table', kind: 'trade', give: { [k]: 10 }, get: { gold: Math.round(6 * infl(st)) * 10 } }; if (!tableCheck(st, pid, a)) return a; }
    return null;
  }

  // ---------- battles ----------
  // every province or sea where the player now shares space with someone else; land first, then sea
  function startBattles(st) {
    const pid = st.turn, list = [];
    if (st.sieges && st.sieges.length) { for (const sg of st.sieges.slice()) if (sg.by.includes(pid)) rations(st, sg); siegeTidy(st); } // rations (Dec 7, 2026)
    heroUp(st, pid); // heroAlone: a hero alone fights as 2 infantry
    for (let z = 0; z < SEA.length; z++) { const g = galleysAt(st, z); if (g.some(x => x.pid === pid) && g.some(x => x.pid !== pid)) list.push({ sea: true, at: z }); }
    for (let p = 0; p < P.length; p++) {
      const mine = units(st, p, pid); if (!count(mine)) continue;
      // siegeTurn: no exchange on the defender's turn; reliefAttack: unless a relief column of his marched in. reliefAny (Dec
      // 7, 2026): a third Caesar's column there attacks the besiegers too (it never fights the sealed city)
      { const sg = st.sieges && siegeAt(st, p); if (sg && !sg.by.includes(pid)) { if (count(reliefOf(st, p, pid)) && sg.by.some(q => !atPeace(st, pid, q) && count(units(st, p, q)))) list.push({ sea: false, at: p, relief: true }); continue; } }
      if (presentPids(st, p).some(q => q !== pid && !atPeace(st, pid, q) && count(units(st, p, q)))) list.push({ sea: false, at: p }); // ceasefire partners share a province in peace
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
      else if (b.relief) { // reliefAttack: the owner's column against the besiegers, who fire first
        const sg = siegeAt(st, b.at), foe = sg && sg.by.find(q => count(units(st, b.at, q)) && !atPeace(st, pid, q));
        if (foe == null || !count(reliefOf(st, b.at, pid))) continue;
        st.battle = { sea: false, at: b.at, att: pid, def: foe, rounds: 0, fired: false, relief: true };
        fx(st, 'battle', { sea: false, at: b.at, att: pid, def: foe, relief: true, rule: 'reliefAttack', first: [foe] });
        log(st, `🛡️ Relief attack! ${st.players[pid].name}'s column attacks the besiegers of ${P[b.at].name}: the besiegers fire first.`, pid, true);
        return;
      }
      else { const foe = presentPids(st, b.at).find(q => q !== pid && !atPeace(st, pid, q) && count(units(st, b.at, q))); if (foe == null || !count(units(st, b.at, pid)) || !count(units(st, b.at, foe))) continue; st.battle = { sea: false, at: b.at, att: pid, def: foe, rounds: 0, fired: false }; if (resOn(st)) enlist(st, b.at, [pid, foe]); }
      // siegeTurn: a city its owner defends is attacked by siege (the defenders fire first)
      if (!b.sea && turnSieges(st) && st.city[b.at] && st.own[b.at] === st.battle.def) {
        const old = !!siegeAt(st, b.at); st.battle.siege = true; if (old) st.battle.old = true;
        fx(st, 'battle', { sea: false, at: b.at, att: pid, def: st.battle.def, siege: true, rule: old ? 'digIn' : 'siege', first: [st.battle.def] });
        log(st, old ? `🏰 The siege of ${P[b.at].name} goes on: the defenders fire first.` : `🏰 Siege! ${st.players[pid].name} attacks the city of ${P[b.at].name}: the defenders fire first.`, pid, true);
        return;
      }
      fx(st, 'battle', { sea: b.sea, at: b.at, att: st.battle.att, def: st.battle.def });
      log(st, `⚔️ Battle ${b.sea ? 'at sea in ' + SEA[b.at].name : 'for ' + P[b.at].name}: ${st.players[st.battle.att].name} against ${st.players[st.battle.def].name}.`, st.battle.att);
      return;
    }
    afterBattles(st);
  }
  // combat advantage: each catapult +1, a defending fortified city +1; the side with more gets the difference
  // the regiment bonus: infantry, cavalry and catapults fighting together are +1
  const regiment = u => (u.i > 0 && u.c > 0 && u.k > 0 ? 1 : 0);
  // wallDef: what a wall is worth to its defenders: a wooden wall (st.fort 1, the only wall without Resources) +1, a stone
  // wall (st.fort 2) +2. wallNoBonus: with Sieges on (deeper sieges, Dec 6, 2026) walls are layers to break, not a bonus
  const wallDef = (st, p) => (deepOn(st) ? 0 : st.fort[p] > 1 ? 2 : st.fort[p] ? 1 : 0);
  const unled = (st, p, pid) => !leadersAt(st, p, pid).length && !(st.fort[p] && st.own[p] === pid);
  function advantage(st, b) {
    if (b.sea) return { att: 0, def: 0 };
    const ua = b.relief ? reliefOf(st, b.at, b.att) : units(st, b.at, b.att), ud = units(st, b.at, b.def);
    const leaderless = { att: unled(st, b.at, b.att) ? 1 : 0, def: unled(st, b.at, b.def) ? 1 : 0 };
    const fa = ua.k + regiment(ua) + (oathbreaker(st, b.def) ? 1 : 0) + leaderless.def, fd = ud.k + regiment(ud) + (st.own[b.at] === b.def ? wallDef(st, b.at) : 0) + (oathbreaker(st, b.att) ? 1 : 0) + leaderless.att, d = fa - fd;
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
    if (b.relief && who === 'att') return Object.assign({ g: 0 }, reliefOf(st, b.at, pid)); // reliefAttack: only the column fights
    return Object.assign({ g: 0 }, units(st, b.at, pid));
  }
  function remove(st, b, who, kind) {
    const pid = who === 'att' ? b.att : b.def;
    if (kind === 'g') { const g = galleysAt(st, b.at, pid)[0]; g.alive = false; return; }
    if (b.relief && who === 'att') return takeRelief(st, b.at, pid, unit1(kind));
    takeUnits(st, b.at, pid, { i: kind === 'i' ? 1 : 0, c: kind === 'c' ? 1 : 0, k: kind === 'k' ? 1 : 0 });
  }
  const total = s => s.g + s.i + s.c + s.k;
  function fightRounds(st, n) {
    const b = st.battle;
    for (let r = 0; r < n; r++) {
      const shots = []; let cats = null;
      // siegeTurn: in a siege the defenders fire first, then the attackers who are left
      for (const who of b.siege || b.relief ? ['def', 'att'] : ['att', 'def']) { // reliefAttack: the besiegers (def) fire first
        const foe = who === 'att' ? 'def' : 'att';
        let mine = side(st, b, who); if (!total(mine)) break;
        // siegeSupport: troops that marched in to help a dug-in siege don't shoot the turn they arrive
        if (b.siege && b.old && who === 'att') { const f = fresh(st, b.at, b.att); if (count(f)) mine = Object.assign({ g: 0 }, f); }
        if (b.siege && who === 'att' && wallsUp(st, b.at)) { cats = mine.k; break; } // catapultsFirst: only the catapults act, at the walls
        const dice = st.opts.bigBattles ? total(mine) : 1, lv = b.sea ? 1 : bestLv(st, b.at, who === 'att' ? b.att : b.def, b.relief && who === 'att' ? reliefLeaders(st, b.at, b.att) : null);
        for (let d = 0; d < dice; d++) {
          const pool = side(st, b, foe); if (!total(pool)) break;
          const first = lv >= 3 && !(b.f1 || {})[who] ? 1 : 0; b.f1 = Object.assign({}, b.f1, { [who]: true }); // lvFirst (Dec 7, 2026): a level 3 general's army is +1 on its first roll
          const adv = advantage(st, b)[who] - (who === 'att' && !b.sea && st.weather.land[b.at] === 'snow' && !(b.siege && b.old) ? 1 : 0) + (b.siege && who === 'att' && resOn(st) ? siegeBonus(st, b.at, b.att) : 0) + first, kind = pickTarget(pool, adv), nd = need(kind, adv);
          let roll = nd <= 1 ? 0 : d6(st), hit = nd <= 1 || roll >= nd, re;
          if (!hit && lv >= 4 && !(b.rr || {})[who]) { b.rr = Object.assign({}, b.rr, { [who]: true }); re = roll; roll = d6(st); hit = roll >= nd; } // lvReroll: one reroll a battle
          if (hit) remove(st, b, foe, kind);
          shots.push(defined({ who, kind, need: Math.max(1, nd), roll, hit, first: first || undefined, re }));
        }
      }
      b.rounds++; b.fired = true;
      fx(st, 'round', defined({ sea: b.sea, at: b.at, att: b.att, def: b.def, shots, left: { att: side(st, b, 'att'), def: side(st, b, 'def') }, siege: b.siege || undefined, walls: cats != null || undefined }));
      if (cats) batter(st, b.at, b.att, cats, resOn(st) ? siegeBonus(st, b.at, b.att) : 0);
      else if (cats === 0) log(st, `🏰 The walls of ${P[b.at].name} hold: ${st.players[b.att].name} has no catapults to break them.`, b.att);
      const ta = total(side(st, b, 'att')), td = total(side(st, b, 'def'));
      if (!ta || !td) return endBattle(st, ta ? 'att' : 'def');
      if (b.siege && wallsUp(st, b.at) && !siegeCats(st, b)) return; // starveOnly: a storm stops when no catapult is left to break the walls
    }
  }
  function endBattle(st, winner) {
    const b = st.battle, W = winner === 'att' ? b.att : b.def, Lz = winner === 'att' ? b.def : b.att;
    st.players[W].wins = (st.players[W].wins || 0) + 1; // a triumph (counts in a war of N years)
    log(st, `${st.players[W].name} wins the battle ${b.sea ? 'in ' + SEA[b.at].name : 'for ' + P[b.at].name}!`, W, true);
    fx(st, 'won', { sea: b.sea, at: b.at, winner: W, loser: Lz });
    if (!b.sea) {
      const caught = b.relief && winner === 'def' ? reliefLeaders(st, b.at, b.att) : leadersAt(st, b.at, Lz); // reliefAttack: only the column's leaders
      const sg = b.relief && winner === 'att' ? siegeAt(st, b.at) : null, sides = sg ? [st.own[b.at]].concat(sg.by, [b.att]) : null;
      for (const l of caught) capture(st, l, W);
      if (st.phase !== 'play') return;
      if (winner === 'att' && !b.relief) conquer(st, b.at, W); // reliefAny: a relief never takes the sealed city
      victory(st, W, b.at); // vetWin: the winner's army there counts one more victory (5: a soldier becomes a general)
      // reliefCease (Dec 7, 2026): the relief broke the siege: a ceasefire binds every side in it for 2 rounds (default, flagged)
      if (sg) { siegeTidy(st); if (!siegeAt(st, b.at)) makeCease(st, sides, b.at, 'relief'); }
      // a third army still there (two sides sharing it under a ceasefire, Dec 7, 2026): the Caesar on turn fights it next
      const t0 = st.turn; if (count(units(st, b.at, t0)) && !siegeAt(st, b.at) && presentPids(st, b.at).some(q => q !== t0 && !atPeace(st, t0, q) && count(units(st, b.at, q)))) st.battles.unshift({ sea: false, at: b.at });
    }
    siegeTidy(st);
    nextBattle(st);
  }
  function retreatTo(st) { const b = st.battle; if (!b || b.sea) return []; return P[b.at].adj.filter(q => st.own[q] === b.att && !enemyHere(st, q, b.att)); }
  function retreat(st, to) {
    const b = st.battle, pid = b.att; let u = b.relief ? reliefOf(st, b.at, pid) : units(st, b.at, pid);
    heroMoved(st, pid, b.at, to); // heroAlone: his body goes with him
    if (b.relief) { // reliefAttack: the column falls back; the garrison stays sealed in
      const ls = reliefLeaders(st, b.at, pid); takeRelief(st, b.at, pid, u); addUnits(st, to, pid, u, true); ls.forEach(l => { l.loc = to; l.moved = true; });
      fx(st, 'retreat', { pid, from: b.at, to, u, leaders: ls.map(l => l.id), relief: true });
      log(st, `${st.players[pid].name}'s relief column falls back from ${P[b.at].name} to ${P[to].name}.`, pid);
      siegeTidy(st); nextBattle(st); return;
    }
    if (b.siege) { const left = siegeShot(st, 'leaveSiege', b.at, b.def, units(st, b.at, b.def), pid, u, wallDef(st, b.at)); takeUnits(st, b.at, pid, { i: u.i - left.i, c: u.c - left.c, k: u.k - left.k }); u = left; } // leaveSiege
    takeUnits(st, b.at, pid, u); addUnits(st, to, pid, u, true);
    const ls = leadersAt(st, b.at, pid); ls.forEach(l => { l.loc = to; l.moved = true; });
    if (resOn(st)) moveEnlisted(st, pid, b.at, to);
    fx(st, 'retreat', { pid, from: b.at, to, u, leaders: ls.map(l => l.id) });
    log(st, `${st.players[pid].name} falls back from ${P[b.at].name} to ${P[to].name}.`, pid);
    siegeTidy(st);
    nextBattle(st);
  }
  // a captured general is held prisoner by the captor (Andy, Dec 2026: "negotiate for generals"): out of the war until
  // he is ransomed, freed in a peace treaty, or the captor falls. A captured Caesar ends that player's war.
  function capture(st, l, by) {
    if (!l.alive || l.pid === by) return;
    if (resOn(st) && l.loot && (l.loot.wood || l.loot.stone)) { for (const k of RES) pileAdd(st, l.loc, k, l.loot[k]); l.loot = z2(); } // loot: dropped on the pile
    if (l.kind === 'caesar') return eliminate(st, l.pid, by);
    const hero = isHero(l), alone = hero && (st.heroB || []).some(r => r.lid === l.id); // heroCapture (Andy, Dec 7, 2026): a hero is taken like any general, with his army or alone; he keeps his level and wins (default, flagged)
    l.alive = false; l.held = by; l.u = Z();
    fx(st, 'captured', defined({ leader: l.id, by, at: l.loc, hero: hero || undefined, alone: alone || undefined }));
    log(st, hero ? `🦸 ${st.players[by].name} captures General ${genName(st, l)}, hero of ${st.players[l.pid].name}${alone ? ', who fought alone' : ''}, and holds him prisoner.` : `${st.players[by].name} captures General ${genName(st, l)} of ${st.players[l.pid].name} and holds him prisoner.`, by, hero);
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
    { id: 'brit', name: 'British chariots', home: 'Britannia', home2: 'Caledonia', u: { i: 2, c: 2, k: 0 } },
    { id: 'dacian', name: 'Dacian falxmen', home: 'Dacia', u: { i: 4, c: 0, k: 0 } },
    { id: 'arab', name: 'Arab camel riders', home: 'Arabia', u: { i: 1, c: 2, k: 0 } },
    { id: 'rhodes', name: 'Rhodian siege crew', home: 'Asia', u: { i: 1, c: 0, k: 2 } },
  ];
  // the band's homeland on the map in use (a merged province holds it among its parts; home2: its name on the new maps)
  const mercHome = m => { for (const nm of [m.home, m.home2]) { if (!nm) continue; const p = P.find(q => q.name === nm || (q.parts && q.parts.includes(nm))); if (p) return p; } return P[0]; };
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
  const genCount = (st, pid) => st.leaders.filter(l => (l.alive || l.away === 'olympics') && l.pid === pid && l.kind === 'general').length; // olyBack: a general away at the Games still counts (he comes home)
  // inheritStandoff: the fallen Caesar's legions now serve the captor. Where they stand beside someone at war with the
  // captor (they were at peace with the old owner, so no battle was fought), they march to the captor's own or unowned
  // land next door with no enemy in it; with nowhere to go they disband. Never two hostile armies in one province.
  function inheritStandoff(st, by, inh, inhL) {
    for (const { p, u } of inh) {
      if (!presentPids(st, p).some(q => q !== by && !atPeace(st, q, by))) continue;
      if (siegeAt(st, p)) continue;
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
    if (resOn(st)) resInherit(st, pid, by);
    if (st.sieges) { for (const x of st.sieges) x.by = [...new Set(x.by.map(q => (q === pid ? by : q)))]; siegeTidy(st); } // his sieges are the captor's now
    if (st.sim && st.sim.sieges) for (const x of st.sim.sieges) x.by = [...new Set(x.by.map(q => (q === pid ? by : q)))].filter(q => q !== st.own[x.at]); // in simultaneous orders too (found by the sim: the siege used to be dropped and the armies left side by side)
    st.treaties = st.treaties.filter(t => t.a !== pid && t.b !== pid); st.offers = st.offers.filter(o => o.from !== pid && o.to !== pid);
    if (st.table) st.table = st.table.filter(o => o.from !== pid); if (st.tableDue) st.tableDue = st.tableDue.filter(d => d.o.from !== pid && d.to !== pid);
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
    if (resOn(st) && was >= 0 && st.city[p]) cityShare(st, p, was, pid); // cityShare: a share of the loser's store
    if (resOn(st)) resConquer(st, p, pid); // resCapture, foremanFlee, cargoDrops, minerLoot
  }
  // after the battles: legions standing alone in a province take it; lone enemy leaders there are captured
  function afterBattles(st) {
    const pid = st.turn;
    st.battle = null;
    if (resOn(st)) discharge(st); // fighter craftsmen step out of the ranks
    siegeTidy(st);
    for (let p = 0; p < P.length && st.phase === 'play'; p++) {
      if (!count(units(st, p, pid))) continue;
      if (st.sieges && siegeAt(st, p)) continue; // a dug-in siege: both armies stay, nobody is taken
      for (const l of st.leaders.filter(x => x.alive && x.loc === p && x.pid !== pid && !atPeace(st, pid, x.pid))) capture(st, l, pid);
      if (st.phase !== 'play') return;
      if (st.own[p] !== pid && leadersAt(st, p, pid).length && !presentPids(st, p).some(q => q !== pid)) conquer(st, p, pid);
    }
    if (st.phase !== 'play') return;
    heroDown(st); // heroAlone: the hero's 2 infantry were only ever him
    // tribute
    st.players.forEach(p => (p.income = income(st, p.id)));
    const me = st.players[pid];
    if (ownsHome(st, pid)) {
      const amt = oathbreaker(st, pid) ? Math.floor(me.income / 2) : me.income;
      me.gold += amt;
      fx(st, 'tribute', { pid, amount: amt });
      log(st, `${me.name} collects ${amt} talents of tribute${amt < me.income ? ' (halved: oathbreaker)' : ''}.`, pid);
    } else log(st, `${me.name} has lost ${P[me.home].name} and collects no tribute.`, pid);
    if (resOn(st)) resProduce(st, pid); // mineYield: on top of tribute
    // inflation starts from the next player's turn
    if (!st.opts.noInflation) { const lvl = inflLevel(me.income); if (lvl > st.inflation && lvl > st.pendInfl) st.pendInfl = lvl; }
    st.step = 'buy';
    if (!ownsHome(st, pid)) endTurn(st);
  }

  // ---------- buying ----------
  function buy(st, pid, item, at, n, to, wood, stone) {
    n = n || 1;
    const RU = resOn(st) ? resUse(st, pid, { item, n, at, wood, stone }) : null;
    const me = st.players[pid], cost = RU ? RU.cost : price(st, item) * n; me.gold -= cost;
    if (RU) { me.wood -= RU.wood; me.stone -= RU.stone; }
    const home = me.home;
    if (RU && (item === 'worker' || item === 'mine')) { // workers join at home; a mine stays with its land
      if (item === 'worker') { const ids = []; for (let q = 0; q < n; q++) ids.push(addHand(st, pid, home, 'worker').id); fx(st, 'buy', { pid, item, at: home, n, cost, hands: ids }); }
      else { st.res.mines[at] = 1; fx(st, 'buy', { pid, item, at, cost, res: st.res.land[at] }); }
      log(st, `${me.name} ${item === 'mine' ? `opens a ${st.res.land[at]} mine in ${P[at].name}` : `hires ${n > 1 ? n + ' workers' : 'a worker'}`} for ${cost} talents.`, pid);
      return;
    }
    if (item === 'i' || item === 'c' || item === 'k') { const tp = at != null && P[at] ? at : home; addUnits(st, tp, pid, { i: item === 'i' ? n : 0, c: item === 'c' ? n : 0, k: item === 'k' ? n : 0 }, true); fx(st, 'buy', Object.assign(n > 1 ? { pid, item, at: tp, n } : { pid, item, at: tp }, RU && item === 'k' ? { cost, stone: RU.stone } : {})); }
    else if (item === 'gen') { // a new general takes the field at home (hired: a name of his own, no troops yet)
      st.leaders.push({ id: st.leaders.length, pid, color: me.color, kind: 'general', loc: home, moved: true, alive: true, u: Z(), hired: true }); fx(st, 'buy', { pid, item, at: home });
    }
    else if (item === 'hero') { const L = newHero(st, pid, home); fx(st, 'buy', { pid, item, at: home, leader: L.id }); fx(st, 'levelUp', { pid, leader: L.id, at: home, lv: LV_MAX, hero: true, bought: true }); } // heroBuy
    else if (item === 'galley') { st.galleys.push({ id: st.galleys.length, pid, color: me.color, sea: at, moved: true, alive: true }); fx(st, 'buy', RU ? { pid, item, at, sea: true, cost, wood: RU.wood, stone: RU.stone } : { pid, item, at, sea: true }); }
    else if (item === 'city') { st.city[at] = 1; fx(st, 'buy', RU ? { pid, item, at, cost, wood: RU.wood, stone: RU.stone } : { pid, item, at }); }
    else if ((item === 'fort' || item === 'fortS' || item === 'fortR') && deepOn(st)) { const ls = wallLayers(st, at).map(l => ({ m: l.m, d: l.d | 0 })).concat([{ m: wallM(st, item), d: 0 }]); setWalls(st, at, ls); fx(st, 'buy', defined({ pid, item, at, cost: RU ? cost : undefined, wood: RU ? RU.wood : undefined, stone: RU ? RU.stone : undefined, layers: ls.length })); } // wallLayers: one more wall, outside the others
    else if (item === 'fort') { st.fort[at] = 1; fx(st, 'buy', RU ? { pid, item, at, cost, wood: RU.wood, stone: RU.stone } : { pid, item, at }); }
    else if (item === 'fortS') { const over = !!st.fort[at]; st.fort[at] = 2; fx(st, 'buy', defined({ pid, item, at, cost, wood: RU.wood, stone: RU.stone, over: over || undefined })); } // stoneWall (wallUpgrade: over a wooden one)
    let joined = 0;
    if (to != null && (item === 'i' || item === 'c' || item === 'k')) { // as many as the legion has room for join the leader; the rest wait in camp
      const L = st.leaders[to]; L.u = L.u || Z(); joined = Math.max(0, Math.min(n, LEGION - count(L.u))); L.u[item] = (L.u[item] | 0) + joined;
    }
    me.income = income(st, pid);
    if (joined) log(st, `${joined === n ? (n > 1 ? 'They join ' : 'It joins ') : joined + ' of them join '}${st.leaders[to].kind === 'caesar' ? 'Caesar' : 'General ' + genName(st, st.leaders[to])}'s legion.`, pid);
    log(st, `${me.name} buys ${n > 1 ? n + ' ' + (item === 'i' ? 'infantry' : item === 'k' ? 'catapults' : 'cavalry') : item === 'i' ? 'infantry' : item === 'k' ? 'a catapult' : item === 'fortS' ? 'a stone wall' : item === 'fortR' ? 'a rampart' : RU && item === 'fort' ? 'a palisade' : 'a ' + NAME[item]} for ${cost} talents${item === 'city' || item === 'fort' || item === 'fortS' || item === 'fortR' || ((item === 'i' || item === 'c' || item === 'k') && at != null && P[at] && at !== home) ? ' in ' + P[at].name : ''}${RU && (RU.wood || RU.stone) ? ` and ${[RU.wood && RU.wood + ' wood', RU.stone && RU.stone + ' stone'].filter(Boolean).join(' and ')}` : ''}${(item === 'fort' || item === 'fortS' || item === 'fortR') && deepOn(st) ? ` (wall ${wallLayers(st, at).length} of ${WALL_MAX})` : ''}.`, pid);
  }

  function endTurn(st) {
    if (st.phase !== 'play') return;
    if (st.pendInfl > st.inflation) { st.inflation = st.pendInfl; fx(st, 'inflation', { level: st.inflation }); log(st, `📈 Inflation! Every price is now ${inflWord(st.inflation)}.`, null, true); }
    st.pendInfl = 0;
    heroDown(st); // (a turn that ended without its battles' wrap-up)
    desertion(st, st.turn); // desertCount (Dec 7, 2026): his armies far from his cities count one more turn
    promoTurnEnd(st); // vetChoice: an offer nobody answered promotes at the last win (a paid offer saved before Dec 6 lapses)
    tableTurnEnd(st);
    if (resOn(st)) resTurnEnd(st); // kill: captives not decided by the end of the turn; workers rest
    siegeTidy(st);
    // next living player
    for (let k = 0; k < st.order.length; k++) {
      st.oi = (st.oi + 1) % st.order.length;
      if (st.oi === 0) { tableLapse(st); st.round++; }
      if (!st.players[st.order[st.oi]].out) break;
    }
    st.turn = st.order[st.oi];
    if ((st.opts.roundLimit && st.round > st.opts.roundLimit) || st.round > MAX_ROUNDS) return timeUp(st);
    st.step = 'move'; st.battles = []; st.battle = null;
    for (const l of st.leaders) l.moved = false;
    for (const g of st.galleys) g.moved = false;
    for (const row of st.army) for (const k in row) { const a = row[k]; a.ti = a.tc = a.tk = 0; }
    if (st.weather.round !== st.round) rollWeather(st);
    const ranOut = st.treaties.filter(x => x.until < st.round);
    for (const t of ranOut) log(st, `The peace between ${st.players[t.a].name} and ${st.players[t.b].name} has run out.`);
    st.treaties = st.treaties.filter(x => x.until >= st.round && !st.players[x.a].out && !st.players[x.b].out);
    peaceOut(st, ranOut); // peaceOut (Andy, Dec 7, 2026): armies of the two sides still in one province separate
    ceaseLapse(st); // ceasefire: ends after its rounds
    olyRoundStart(st); // olyCountdown, olyPrizesAhead, olyTruce (Andy, Dec 7, 2026)
    st.offers = st.offers.filter(o => st.round - o.round < 2 && !st.players[o.from].out && !st.players[o.to].out);
    fx(st, 'turn', { pid: st.turn, round: st.round });
    if (olyDue(st)) olyStart(st); // the Olympics: at the start of year 4, 8... before the first turn of the round
  }
  // ---------- victory points (a war of N years): everything public, so everyone can play toward them ----------
  // (prov is points per 6 talents of a province's value, so 1 point per 3 talents; gold is talents per point; tuned with tests/sim.js so no personality
  // runs away with it)
  const VP = { prov: 2, city: 2, fort: 2, road: 1, gen: 2, pris: 1, home: 10, caesar: 16, win: 4, galley: 2, gold: 25, oath: -6 };
  const VP_NAME = { prov: 'Provinces', city: 'Cities', fort: 'Walls', road: 'Roads', gen: 'Generals', pris: 'Prisoners held', home: 'Home held', caesar: 'Caesars captured', win: 'Triumphs', galley: 'Galleys', gold: 'Treasury', oath: 'Oathbreaker' };
  function points(st, pid) {
    const pl = st.players[pid], o = { prov: 0, city: 0, fort: 0, road: 0, gen: 0, pris: 0, home: 0, caesar: 0, win: 0, galley: 0, gold: 0, oath: 0, total: 0 };
    if (!pl || pl.out) return o;
    for (let p = 0; p < P.length; p++) if (st.own[p] === pid) { o.prov += P[p].value / 6 * VP.prov; if (st.city[p]) { o.city += VP.city; if (st.fort[p]) o.fort += VP.fort; } }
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
  // Caesar later in the turn order (who had one turn fewer); in simultaneous orders, later in 🦅 token order (not by seat)
  function standings(st) {
    const rows = st.players.map(p => ({ pid: p.id, out: p.out, pts: points(st, p.id), land: income(st, p.id), gold: p.gold, gens: st.leaders.filter(l => l.alive && l.pid === p.id && l.kind === 'general').length, oi: st.sim ? rankOf(st, p.id) : st.order.indexOf(p.id) }));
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
  const vpOf = (st, p) => P[p].value / 6 * VP.prov + (st.city[p] ? VP.city + (st.fort[p] ? VP.fort : 0) : 0) + (st.own[p] >= 0 && st.players[st.own[p]].home === p ? VP.home : 0);
  const strength = u => u.i * 1 + u.c * 1.5 + u.k * 2.2;
  function defStrength(st, p, pid) { const u = units(st, p, pid); return strength(u) + (st.fort[p] && st.own[p] === pid ? (deepOn(st) ? wallLayers(st, p).reduce((s, l) => s + wallLeft(l) * 0.8, 0) : st.fort[p] > 1 ? 4 : 2.5) : 0); } // deeper sieges: every wall's hits left
  function threatTo(st, p, pid) { let t = 0; for (const q of [p].concat(P[p].adj)) for (const o of presentPids(st, q)) if (o !== pid && leadersAt(st, q, o).length) t = Math.max(t, strength(units(st, q, o))); return t; }
  // ---- war fever and joint attacks (Dec 7, 2026; bot choices only, never dice or rules) ----
  // On the generated maps bots attacked far less than on the old board (about 2.5 land attacks a war against 6) and few
  // last-Caesar wars ended by capture. Two fixes, both choices only:
  // joinIn: a legion counts the friendly legions next door that can still march this turn, so armies gather and strike
  //   together instead of each waiting to be strong enough alone (every war);
  // fever (a last-Caesar war only): from year 3 to year 7 the bots grow bolder (and bolder still to year 12): slimmer odds,
  //   a smaller home guard, big armies march on the nearest rival Caesar (wherever he stands), the weak and isolated are
  //   hunted down, and stranded legions are carried across the sea (bridgeSea). DESIGN.md "How the war ends, Dec 7".
  const FEVER_FROM = 8, FEVER_SPAN = 20, FEVER_MAX = 2, JOIN_W = 0.55, JOIN_FEVER = 0.4;
  // (past 1 it keeps rising, to 2 by round 48: the late war's desperation)
  const fever = st => (st.opts.roundLimit ? 0 : Math.max(0, Math.min(FEVER_MAX, (st.round - FEVER_FROM) / FEVER_SPAN)));
  function joinIn(st, pid, to, L, u) {
    if (L.kind === 'caesar') return 0;
    let s = 0;
    for (const q of [L.loc].concat(P[to].adj)) {
      if (q === to || !P[to].adj.includes(q)) continue; // one land step from the target
      const gens = leadersAt(st, q, pid).filter(l => !l.moved && l.id !== L.id && l.kind === 'general').length; if (!gens) continue;
      const f = fresh(st, q, pid), left = q === L.loc ? { i: f.i - u.i, c: f.c - u.c, k: f.k - u.k } : f;
      const keep = q === st.players[pid].home ? 4 : 0, n = Math.max(0, Math.min(count(left) - keep, gens * LEGION));
      if (n > 0) s += strength(left) * n / Math.max(1, count(left));
    }
    return s * (JOIN_W + JOIN_FEVER * fever(st));
  }
  // the landmass of each province (by land steps), per map
  let compCache = null;
  function landmass() {
    if (compCache && compCache.key === M.key) return compCache.c;
    const c = P.map(() => -1); let k = 0;
    for (const p of P) if (c[p.id] < 0) { const q = [p.id]; c[p.id] = k; while (q.length) { const a = q.shift(); for (const b of P[a].adj) if (c[b] < 0) { c[b] = k; q.push(b); } } k++; }
    compCache = { key: M.key, c }; return c;
  }
  // what each Caesar has under arms (public): the hunted are the weak
  const powerOf = (st, q) => { let s = 0; for (const row of st.army) if (row[q]) s += strength(row[q]); return s; };
  function landDist(from, to) { if (from === to) return 0; const seen = new Map([[from, 0]]), q = [from]; while (q.length) { const a = q.shift(); for (const b of P[a].adj) if (!seen.has(b)) { seen.set(b, seen.get(a) + 1); if (b === to) return seen.get(b); q.push(b); } } return 99; }
  function botAction(st, pid) {
    if (st.oly) return olyBot(st, pid); // the Olympics
    if (st.opts.simul) return botActionSim(st, pid);
    if (st.phase !== 'play' || st.turn !== pid) return null;
    const me = st.players[pid];
    if (resOn(st) && captivesOf(st, pid).length) return { t: 'captives', recruit: botRecruit(st, pid) };
    if (st.step === 'battle') {
      const b = st.battle; if (!b) return { t: 'fight', all: true };
      if (b.siege) { // storm when clearly stronger, leave when clearly weaker, otherwise dig in (after the first exchange)
        if (!b.fired) return { t: 'fight' };
        const per = persona(st, pid), mine = strength(units(st, b.at, pid)), theirs = defStrength(st, b.at, b.def), to = retreatTo(st), blind = wallsUp(st, b.at) && !siegeCats(st, b); // starveOnly
        if (!blind && mine >= theirs * (per.siege ? 1.15 : per.ratio + 0.3 - 0.35 * Math.min(1, fever(st))) + 1) return { t: 'fight', all: true }; // fever: storm sooner
        if ((blind || mine < theirs * 0.6 * (per.guard > 1.5 ? 1.4 : 1)) && to.length) return { t: 'retreat', to: to[0] };
        return { t: 'dig' };
      }
      if (!b.sea && b.fired) {
        const sa = strength(b.relief ? reliefOf(st, b.at, b.att) : units(st, b.at, b.att)), sd = b.relief ? strength(units(st, b.at, b.def)) : defStrength(st, b.at, b.def); // reliefAttack: only the column fights
        const caesarHere = leadersAt(st, b.at, pid).some(l => l.kind === 'caesar');
        const to = retreatTo(st);
        if (to.length && (sa < sd * 0.55 || (caesarHere && sa < sd * 1.1))) return { t: 'retreat', to: to[0] };
      }
      return { t: 'fight', all: !leadersAt(st, b.at, pid).some(l => l.kind === 'caesar') };
    }
    if (st.step === 'buy') { const tb = botTable(st, pid); if (tb) return tb; const b = botUse(st, pid, botBuy(st, pid)); return olySaveStop(st, pid, b) ? { t: 'endTurn' } : b; }
    // ---- moving ----
    const home = me.home;
    const goal = objectives(st, pid), per = persona(st, pid);
    // galleys first: head for seas next to my legions or toward enemy galleys we outnumber (fever: the bridge to an
    // overseas Caesar)
    for (const g of st.galleys.filter(x => x.alive && x.pid === pid && !x.moved)) {
      const opts = sailReach(st, g.id); if (!opts.size) continue;
      let best = null, bs = sea_score(st, pid, g.sea, g, goal);
      for (const [z] of opts) { if (breachOf(st, pid, { t: 'sail', to: z }) != null) continue; const s = sea_score(st, pid, z, g, goal); if (s > bs + 0.5) { bs = s; best = z; } }
      if (best != null) return { t: 'sail', galley: g.id, to: best };
    }
    // legions
    let bestMove = null, bestS = 1;
    for (const L of st.leaders.filter(l => l.alive && l.pid === pid && !l.moved)) {
      // Caesar stays home behind the walls, unless there's no general left to lead the army out
      if (L.kind === 'caesar') {
        const gensAtHome = leadersAt(st, L.loc, pid).some(l => l.kind === 'general');
        const anyGen = st.leaders.some(l => l.alive && l.pid === pid && l.kind === 'general' && !l.moved);
        const fv = 1 - 0.4 * Math.min(1, fever(st)); // fever: a crowd at home marches out with its Caesar sooner
        if (gensAtHome || (anyGen && count(units(st, L.loc, pid)) < 24 * fv) || count(units(st, L.loc, pid)) < 14 * fv) continue;
      }
      const at = L.loc, f = fresh(st, at, pid), all = units(st, at, pid);
      const others = leadersAt(st, at, pid).filter(l => l.id !== L.id);
      const holds = true; // troops may stay behind without a leader now (they just can't march, and fight at -1)
      // keep a garrison at home and in threatened cities
      const keep = at === home ? Math.min(count(all), Math.max(2, Math.round((Math.ceil(threatTo(st, home, pid) * 1.3) + 2) * per.guard * (1 - 0.35 * fever(st))))) : st.city[at] && threatTo(st, at, pid) > 0 && holds ? Math.min(count(all), Math.ceil(threatTo(st, at, pid) * (1 - 0.3 * Math.min(1, fever(st))))) : 0;
      const take = capLegion(takeFrom(f, count(all) - keep, holds, all));
      const variants = [take];
      if (count(take) > 3 && holds) variants.push(takeFrom(f, 2, true, all)); // a small detachment for easy land
      if (per.raider && f.c && holds) variants.push({ i: 0, c: Math.min(f.c, 3), k: 0 }); // cavalry raiders ride 2
      for (const u of variants) {
        if (!canLeave(st, at, pid, L.id, u)) continue;
        for (const [to, r] of reach(st, L.id, u)) {
          // most bots keep their word; the Serpent strikes a partner when the blow is worth it
          const breach = breachOf(st, pid, { t: 'move', to });
          if (breach != null && ceaseHit(st, pid, { t: 'move', to }) != null) continue; // a ceasefire can't be broken
          if (breach != null && !(per.traitor && strength(u) > defStrength(st, to, breach) * 2 + 1 && st.players[pid].gold < 60)) continue;
          let s = moveScore(st, pid, L, at, to, u, r, goal, count(take));
          if (breach != null) s += 15;
          if (s > bestS) { bestS = s; bestMove = { t: 'move', leader: L.id, i: u.i, c: u.c, k: u.k, to }; }
        }
      }
    }
    if (bestMove) return bestMove;
    if (resOn(st)) { const h = botHands(st, pid); if (h) return h; } // the bots' workers walk to the mines and haul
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
    if (travelCache && travelCache.map !== M.key) travelCache = null; // (a cache per map)
    if (!travelCache || !travelCache[key]) { travelCache = travelCache || { map: M.key }; travelCache[key] = travel(st, pid); }
    const D = travelCache[key];
    // targets: enemy homes (where the Caesars sit), enemy armies, and land not mine
    const homes = st.players.filter(p => !p.out && p.id !== pid).map(p => p.home);
    const open = P.filter(p => st.own[p.id] !== pid).map(p => p.id);
    // fever: where the rival Caesars actually stand (an isolated Caesar away from home is a target too), and what each has
    const fv = fever(st), caesars = fv ? st.leaders.filter(l => l.alive && l.kind === 'caesar' && l.pid !== pid && !st.players[l.pid].out).map(l => l.loc) : homes;
    const power = fv ? st.players.map(p => (p.out ? 0 : powerOf(st, p.id))) : null;
    // overseas: a rival Caesar no legion of mine can reach by land (the last two empires often face each other across the
    // sea on these maps): the galleys must carry the war to him
    // (by landmass: legions on a landmass with no rival Caesar are stranded, and need galleys to reach the war)
    let overseas = false, comp = null, foeComp = null, stranded = 0, sdist = null;
    if (fv) {
      comp = landmass(); foeComp = new Set(caesars.map(c => comp[c]));
      const src = [];
      for (const p of P) if (!foeComp.has(comp[p.id]) && leadersAt(st, p.id, pid).some(l => l.kind === 'general') && count(units(st, p.id, pid))) { stranded += strength(units(st, p.id, pid)); src.push(p.id); }
      overseas = stranded >= 8;
      // land steps from the nearest stranded legion (for the bridge: the nearer my legions, the better the crossing)
      sdist = P.map(() => 99); for (const a of src) sdist[a] = 0; const q = src.slice();
      while (q.length) { const a = q.shift(); for (const b of P[a].adj) if (sdist[b] > sdist[a] + 1) { sdist[b] = sdist[a] + 1; q.push(b); } }
    }
    // fever: bands of my troops with no general to lead them (8 or more, not at home)
    const bands = fv ? P.filter(p => p.id !== st.players[pid].home && st.own[p.id] === pid && !leadersAt(st, p.id, pid).some(l => l.kind === 'general') && count(units(st, p.id, pid)) - (st.city[p.id] ? threatTo(st, p.id, pid) : 0) >= 8).map(p => ({ p: p.id, n: count(units(st, p.id, pid)) })) : null;
    return { D, homes, open, caesars, power, fv, overseas, comp, foeComp, stranded, sdist, bands };
  }
  function moveScore(st, pid, L, at, to, u, r, goal, avail) {
    const n = count(u), owner = st.own[to], me = st.players[pid], per = persona(st, pid), eg = endgame(st);
    const late = eg ? eg * vpOf(st, to) * 6 * (1 + per.push) : 0; // the last year: land is worth its points
    const preyBonus = q => per.prey ? Math.max(0, 30 - income(st, q) / 4) : 0;
    const avengeBonus = q => per.avenger && oathbreaker(st, q) ? 30 : 0;
    const foe = presentPids(st, to).find(q => q !== pid);
    const near = (list, p) => list.length ? Math.min(...list.map(x => goal.D[p][x])) : 99;
    // fever: the weak are hunted (a rival with far less under arms than me), worth up to 25 more
    const fv = goal.fv || 0, weakBonus = q => (fv && goal.power && q >= 0 && q !== pid ? fv * Math.min(25, Math.max(0, goal.power[pid] / Math.max(1, goal.power[q]) - 1) * 12) : 0);
    let s;
    // lvBot (Dec 7, 2026): a general's level is worth a little more strength on both sides (public), and a general marching
    // (merging no longer costs levels: genKeep)
    const myLv = Math.max(bestLv(st, at, pid, [L]), 1), edge = lvEdge(myLv);
    const sgT = foe != null && st.own[to] !== pid ? siegeOf(st, to) : null;
    if (sgT && !sgT.by.includes(pid)) { // reliefAny: a third Caesar attacks the besiegers (they fire first), when it suits him
      const bs = sgT.by.filter(q => count(units(st, to, q)) && !atPeace(st, pid, q)); if (!bs.length || !n) return -1;
      const theirs = Math.max(...bs.map(q => strength(units(st, to, q)) * lvEdge(bestLv(st, to, q)))), mine = strength(u) * edge;
      if (mine < theirs * (per.ratio + 0.25) + 1) return -1;
      const owner2 = st.own[to], gens = bs.reduce((x, q) => x + leadersAt(st, to, q).length, 0);
      s = 14 + 7 * gens + (per.avenger || per.peace >= 0.6 ? 10 : 0) + (owner2 >= 0 && income(st, bs[0]) > income(st, owner2) ? 8 : -6) + preyBonus(bs[0]) * 0.5 + avengeBonus(bs[0]);
      return s;
    }
    if (foe != null) {
      // starveOnly: a defended walled city is no target for a legion without catapults (it could only dig in)
      if (wallsUp(st, to) && st.own[to] === foe && count(units(st, to, foe)) && !(u.k + units(st, to, pid).k)) return -1;
      const relief = owner === pid && !!siegeAt(st, to); // reliefAttack: only the column fights; the garrison is sealed in
      const theirs = defStrength(st, to, foe) * lvEdge(bestLv(st, to, foe)), mine = (strength(u) + (relief ? 0 : strength(units(st, to, pid) ) + joinIn(st, pid, to, L, u))) * edge; // joinIn: the legions next door march in too
      // the Wall (per.siege): besieges walled enemy cities when he brings catapults, and relieves his own besieged cities
      const sieger = per.siege && wallsUp(st, to) && st.own[to] === foe && u.k + units(st, to, pid).k > 0, wallBonus = per.siege && (sieger || relief) ? (relief ? 35 : 20) : 0;
      const caesar = leadersAt(st, to, foe).some(l => l.kind === 'caesar');
      if (!count(units(st, to, foe))) s = 50 * (per.prey ? 1.6 : 1) + (caesar ? 500 : 0);
      else if (mine > theirs * (L.kind === 'caesar' ? Math.max(1.8, per.ratio + 0.4 - 0.4 * fv) : wallBonus ? 1.05 : Math.max(0.9 - 0.05 * fv - (caesar ? 0.1 * fv : 0), per.ratio - per.push * eg - 0.35 * fv - (caesar ? 0.15 * fv : 0)) + (oathbreaker(st, foe) ? -0.15 : 0)) + 0.6) s = wallBonus + 40 + P[to].value + (st.city[to] ? 8 : 0) + (caesar ? 500 * per.caesar : 0) + (to === st.players[foe].home ? 60 * per.home : 0) - theirs * 0.5 + preyBonus(foe) + avengeBonus(foe) + weakBonus(foe) + late;
      else return -1;
    } else if (owner === -1) {
      if (!n) return -1;
      s = (15 + P[to].value) * per.neutral - (threatTo(st, to, pid) > strength(u) ? 12 : 0) + (per.raider && !u.i && !u.k ? 4 : 0) + late;
      if (n > 3 && avail === n) s -= 4; // don't park the whole army on empty land
    } else if (owner !== pid) {
      if (!n) return -1;
      s = 25 + P[to].value + (st.city[to] ? 10 : 0) + (to === st.players[owner].home ? 80 * per.home : 0) - (threatTo(st, to, pid) > strength(u) * 1.2 ? 15 : 0) + preyBonus(owner) + avengeBonus(owner) + weakBonus(owner) + (per.raider && !u.i && !u.k ? 5 : 0) + late;
    } else {
      // inside my own land: lead big armies toward the nearest enemy home, small ones toward open land,
      // and bring empty-handed generals home to collect new recruits
      if (!n) {
        // fever: an empty-handed general also fetches the nearest big band of troops left without a leader (they can't march
        // alone), not only the recruits at home
        if (fv && goal.bands) { let bs = -1; for (const b of goal.bands) { if (to === at) break; const gain = goal.D[at][b.p] - goal.D[to][b.p]; if (gain > 0) bs = Math.max(bs, gain * 4 + 2 + Math.min(10, b.n / 4) - goal.D[to][b.p] * 0.5); } if (bs > 0) return bs; }
        const spare = count(units(st, me.home, pid)) - 3; if (spare <= 0 || to === at) return -1; const gain = goal.D[at][me.home] - goal.D[to][me.home]; return gain > 0 ? gain * 4 + 2 + Math.min(10, spare / 4) : -1;
      }
      const big = n >= 6 - 2 * fv, tgt = big ? (fv ? goal.caesars : goal.homes) : goal.open; // fever: big armies march on the rival Caesars
      const gain = near(tgt, at) - near(tgt, to);
      if (gain <= 0) return -1; // only march when it gets us closer
      s = gain * 3 + (P[to].adj.some(q => st.own[q] !== pid) ? 1 : 0) + (big ? 1 + 2 * fv : 0);
    }
    if (r.mode === 'sea') s += per.sea > 1 ? 2 + (P[to].cells < 1200 ? 6 : 0) : -1.5; // the Navigator loves a landing, and islands
    // genKeep (Andy, Dec 7, 2026, later): merging costs no levels, so the bots no longer avoid it
    // desertion: an army already away for 2 turns or more prefers not to go farther from its cities
    if (n && owner !== pid) { const aw = awayCount(st, at, pid); if (aw >= 2 && cityDist(st, pid, to) > DESERT_RANGE + myLv - 1) s -= 5 * (aw - 1); }
    return s;
  }
  // distance to the nearest province that isn't mine, by land (9 if none on this landmass within reach)
  function targetDist(st, pid, from) {
    const seen = new Map([[from, 0]]), q = [from];
    while (q.length) { const x = q.shift(); const d = seen.get(x); if (st.own[x] !== pid && d > 0) return d; if (d > 6) break; for (const y of P[x].adj) if (!seen.has(y)) { seen.set(y, d + 1); q.push(y); } }
    return 9;
  }
  // how useful a galley is in sea z: next to my legions that have nothing left to take by land
  // fever (a last-Caesar war): a sea that joins my legions to a rival Caesar's coast (this zone or the next) is the bridge
  function bridgeSea(st, pid, z, goal) {
    if (!goal || !goal.fv || !goal.overseas) return 0;
    const near = new Set(SEA[z].coast); for (const z2 of SEA[z].adj) for (const p of SEA[z2].coast) near.add(p);
    const across = [...near].some(p => goal.foeComp.has(goal.comp[p])); // a landing here puts me on a rival Caesar's landmass
    const foe = goal.caesars.some(c => near.has(c)) ? 1.5 : goal.homes.some(h => near.has(h)) ? 1 : across ? 0.6 : 0;
    if (!foe) return 0;
    // my stranded legions: how near they are to this sea's coast on my side (my own land, off the rival Caesars' landmass)
    let d = 99; for (const p of SEA[z].coast) if (st.own[p] === pid && !goal.foeComp.has(goal.comp[p])) d = Math.min(d, goal.sdist[p]);
    return goal.fv * foe * (d < 99 ? 4 + Math.min(10, goal.stranded / 4) / (1 + d) : 1);
  }
  // the pull of the bridge from farther off: the best bridge, less 1 a sea zone to sail (galleys far away come to it)
  function bridgePull(st, pid, z, goal) {
    if (!goal || !goal.fv || !goal.overseas) return 0;
    if (!goal.bridge) {
      goal.bridge = SEA.map(x => bridgeSea(st, pid, x.id, goal));
      goal.sd = SEA.map(a => { const d = SEA.map(() => 99); d[a.id] = 0; const q = [a.id]; while (q.length) { const x = q.shift(); for (const y of SEA[x].adj) if (d[y] > d[x] + 1) { d[y] = d[x] + 1; q.push(y); } } return d; });
    }
    let best = 0; for (let b = 0; b < SEA.length; b++) if (goal.bridge[b] > 0 && goal.sd[z][b] < 99) best = Math.max(best, goal.bridge[b] - goal.sd[z][b]);
    return best;
  }
  function sea_score(st, pid, z, g, goal) {
    const br = bridgePull(st, pid, z, goal);
    let s = br;
    for (const p of SEA[z].coast) {
      if (st.own[p] === pid && count(units(st, p, pid)) && leadersAt(st, p, pid).length) s += targetDist(st, pid, p) >= 9 ? 4 : 1;
      if (st.own[p] !== pid) s += 1.2;
    }
    const foes = galleysAt(st, z).filter(x => x.pid !== pid).length;
    // fever: a blockade on the bridge is broken by the whole fleet nearby (each galley sails in turn), not one at a time
    const fleet = br > 0 ? st.galleys.filter(x => x.alive && x.pid === pid && x.id !== g.id && x.sea !== z && !x.moved && (SEA[x.sea].adj.includes(z) || SEA[x.sea].adj.some(y => SEA[y].adj.includes(z)))).length : 0;
    const mine = galleysAt(st, z, pid).length + (g.sea === z ? 0 : 1) + fleet;
    if (foes) s += mine > foes ? 3 + (fleet ? br * 0.3 : 0) : -6;
    return s;
  }
  // deeper sieges: the bot's cities that could take one more wall (wallMax, noRebuild), the most threatened and the least
  // walled first; without spare wood or stone (spare false) only up to the walls its taste wants
  function wallSpots(st, pid, per, spare) {
    // the Wall layers his walls early, but only where they can be attacked (his home and his threatened cities): extra layers
    // score no points, so walls far from any enemy stay at one (tuned Dec 6, 2026, bot choices only)
    const most = p => (spare ? WALL_MAX : per.siege ? (p === st.players[pid].home || threatTo(st, p, pid) > 0 ? WALL_MAX : 1) : Math.min(WALL_MAX, 1 + (per.fort > 1.5 ? 1 : 0)));
    return P.filter(p => st.own[p.id] === pid && st.city[p.id] && wallLayers(st, p.id).length < most(p.id) && !wallBuyCheck(st, pid, p.id))
      .sort((a, b) => threatTo(st, b.id, pid) - threatTo(st, a.id, pid) || wallLayers(st, a.id).length - wallLayers(st, b.id).length || b.value - a.value || a.id - b.id);
  }
  // buyAnyCity (Andy, Dec 7, 2026): the city a bot raises troops in, by personality, from what everyone can see. Home when
  // it is threatened; the cautious (the Builder, the Wall) their most threatened city; the bold (Conqueror, Vulture,
  // Serpent, Horselord) the city of theirs with a general nearest an enemy; the rest where a general stands with the most
  // troops; else home. New troops join that city's general when his legion has room.
  function botRecruitAt(st, pid, per) {
    const home = st.players[pid].home, cs = recruitCities(st, pid), gen = p => leadersAt(st, p, pid).find(l => l.kind === 'general' && count(l.u || Z()) < LEGION);
    const out = p => { const L = gen(p); return { at: p, to: L ? L.id : null }; };
    if (!cs.length) return { at: home, to: null };
    if (cs.includes(home) && threatTo(st, home, pid) > defStrength(st, home, pid) * 0.7) return out(home);
    const withGen = cs.filter(p => gen(p));
    if (per.guard >= 1.3) { const t = cs.filter(p => threatTo(st, p, pid) > 0).sort((a, b) => threatTo(st, b, pid) - threatTo(st, a, pid) || a - b)[0]; return out(t != null ? t : cs.includes(home) ? home : cs[0]); }
    if (per.ratio <= 1.25 || per.raider || fever(st) > 0.3) { const f = withGen.slice().sort((a, b) => targetDist(st, pid, a) - targetDist(st, pid, b) || a - b)[0]; if (f != null) return out(f); }
    const g = withGen.slice().sort((a, b) => count(units(st, b, pid)) - count(units(st, a, pid)) || a - b)[0];
    return out(g != null ? g : cs.includes(home) ? home : cs[0]);
  }
  function botBuy(st, pid) {
    const me = st.players[pid], gold = me.gold, home = me.home, per = persona(st, pid);
    const price = resOn(st) ? (s, item) => botCost(s, pid, item) : priceOf; // with resources, the price after its wood and stone
    // a general of ours held prisoner: offer a fair ransom once a round, if the treasury can spare it
    { for (const L of st.leaders) if (!L.alive && L.pid === pid && L.held != null && !st.players[L.held].out) {
        const val = genWorth(st, L), g = Math.min(gold, Math.round(val * (0.9 + 0.3 * whim(st, pid, L.id + 300))));
        if (gold >= val * 0.8 && isLegal(st, pid, { t: 'propose', kind: 'ransom', to: L.held, leader: L.id, gold: g })) return { t: 'propose', kind: 'ransom', to: L.held, leader: L.id, gold: g };
      }
      // termsBot (Dec 7, 2026): a besieged city in trouble buys the siege off
      { const tm = botTerms(st, pid, false); if (tm && isLegal(st, pid, tm)) return tm; }
      // too few generals to lead the troops: hire one
      const gens = genCount(st, pid), troops = st.army.reduce((n, row) => n + (row[pid] ? count(row[pid]) : 0), 0);
      if (gens < 3 && troops > gens * LEGION && gold >= price(st, 'gen') + 20 && isLegal(st, pid, { t: 'buy', item: 'gen' })) return { t: 'buy', item: 'gen' };
      // lvBot: the warlike buy a hero now and then when rich (heroBuy), the builders hardly ever
      const heroes = st.leaders.filter(l => l.alive && l.pid === pid && isHero(l)).length, want = per.ratio < 1.3 ? 2 : 1, taste = per.ratio < 1.3 ? 0.22 : per.guard > 1.5 || per.city > 2 ? 0.04 : 0.1;
      if (heroes < want && troops > gens * 3 && gold >= price(st, 'hero') + 50 && whim(st, pid, 910 + heroes) < taste && isLegal(st, pid, { t: 'buy', item: 'hero' })) return { t: 'buy', item: 'hero' };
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
    if (whim(st, pid, 1) < per.peace * 0.12 * (1 - fever(st)) && !oathbreaker(st, pid) && !st.treaties.some(t => t.a === pid || t.b === pid)) {
      const nb = st.players.filter(p => !p.out && p.id !== pid && !atPeace(st, pid, p.id) && P.some(x => st.own[x.id] === pid && x.adj.some(q => st.own[q] === p.id)));
      const strong = nb.sort((a, b) => income(st, b.id) - income(st, a.id))[0];
      if (strong && isLegal(st, pid, { t: 'propose', to: strong.id, years: 1 })) return { t: 'propose', to: strong.id, years: 1 };
    }
    const can = (item, at) => isLegal(st, pid, botUse(st, pid, { t: 'buy', item, at }));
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
    if (resOn(st)) { const r = botResBuy(st, pid, per); if (r) return r; } // mines, workers and craftsmen, by appetite
    // stuck on this landmass with nothing left to take? buy a galley or two
    const legions = land.filter(p => count(units(st, p.id, pid)) && leadersAt(st, p.id, pid).length);
    const stuck = legions.length && legions.every(p => targetDist(st, pid, p.id) >= 9);
    const myGalleys = st.galleys.filter(g => g.alive && g.pid === pid).length;
    const fgoal = fever(st) > 0.2 ? objectives(st, pid) : null, overseas = !!(fgoal && fgoal.overseas);
    const wantGalleys = Math.max(Math.round(per.galley * (stuck ? 2 : 1)), overseas ? 3 + Math.round(3 * fever(st)) : 0);
    if (overseas && myGalleys < wantGalleys && gold >= price(st, 'galley')) { // fever: launch where the bridge is
      const zs = [...new Set(recruitCities(st, pid).concat([home]).flatMap(p => P[p].seas))].filter(z => can('galley', z)).sort((a, b) => bridgeSea(st, pid, b, fgoal) - bridgeSea(st, pid, a, fgoal) || a - b);
      if (zs.length) return { t: 'buy', item: 'galley', at: zs[0] };
    }
    if ((stuck && myGalleys < Math.max(2, wantGalleys)) || (myGalleys < wantGalleys && st.round > (per.sea > 1 ? 1 : 6))) { const z = P[home].seas.find(s => can('galley', s)); if (z != null && gold >= price(st, 'galley')) return { t: 'buy', item: 'galley', at: z }; }
    // cities and walls, by appetite (the Builder and the Wall love them)
    const nCities = land.filter(p => st.city[p.id]).length;
    if (gold >= price(st, 'city') + price(st, 'i') * (per.city > 1.5 ? 1 : 2) && whim(st, pid, 2) < 0.45 * per.city && nCities < 2 + land.length * 0.25 * per.city) {
      const spot = land.filter(p => !st.city[p.id] && threatTo(st, p.id, pid) < 1).sort((a, b) => b.value - a.value)[0];
      if (spot && can('city', spot.id) && (st.inflation === 1 || gold > 150 || per.city > 1.5)) return { t: 'buy', item: 'city', at: spot.id };
    }
    if (gold >= price(st, 'fort') + price(st, 'i') && whim(st, pid, 3) < 0.3 * per.fort) {
      const spot = deepOn(st) ? wallSpots(st, pid, per)[0] : land.filter(p => st.city[p.id] && !st.fort[p.id]).sort((a, b) => threatTo(st, b.id, pid) - threatTo(st, a.id, pid) || b.value - a.value)[0];
      if (spot && can('fort', spot.id) && (threatTo(st, spot.id, pid) > 0 || per.fort > 2)) return { t: 'buy', item: 'fort', at: spot.id };
    }
    // fighting units, in the personality's mix; but not when nobody is left to lead them
    const mix = units(st, home, pid);
    const generals = st.leaders.filter(l => l.alive && l.pid === pid && l.kind === 'general').length;
    if (count(mix) > (10 + generals * 6) * per.guard && !leadersAt(st, home, pid).some(l => l.kind === 'general')) {
      const spot = deepOn(st) ? wallSpots(st, pid, per).filter(p => threatTo(st, p.id, pid) > 0)[0] : land.filter(p => st.city[p.id] && !st.fort[p.id] && threatTo(st, p.id, pid) > 0)[0];
      if (spot && can('fort', spot.id)) return { t: 'buy', item: 'fort', at: spot.id };
      // (Dec 7, 2026, the bigger maps) a crowd at home with nobody to lead it: hire a general to take it out, rather than
      // sit on the treasury (a bot choice only; generals cost what they always did)
      if (gold >= price(st, 'gen') && genCount(st, pid) < GEN_CAP && can('gen')) return { t: 'buy', item: 'gen' };
      // fever (a last-Caesar war): rather than sit on the treasury, fill a general's legion in a city nearer the front
      if (fever(st) > 0.3) { const rc = botRecruitAt(st, pid, per); if (rc.at !== home && rc.to != null) for (const item of ['i', 'c']) { const L = st.leaders[rc.to], n = !st.simProj ? 1 : Math.max(1, Math.min(LEGION - count(L.u || Z()), Math.floor(gold / Math.max(1, price(st, item))))), b = { t: 'buy', item, at: rc.at, to: rc.to }; if (n > 1) b.n = n; if (gold >= price(st, item) && isLegal(st, pid, botUse(st, pid, b))) return b; } }
      return { t: 'endTurn' };
    }
    // deeper sieges: walls fall only to catapults, so a Caesar with walled enemies keeps a few (Dec 6, 2026)
    if (deepOn(st) && gold >= price(st, 'k') + 10) {
      const myK = st.army.reduce((n, row) => n + (row[pid] ? row[pid].k : 0), 0), walled = P.some(p => st.fort[p.id] && st.city[p.id] && st.own[p.id] >= 0 && st.own[p.id] !== pid && !atPeace(st, pid, st.own[p.id]));
      const fk = Math.min(1, fever(st)) * 3; // fever: walls stand between the bots and the last Caesars, so they keep more catapults
      if (walled && myK < (per.siege ? Math.min(7, 2 + generals) : Math.min(5, 1 + Math.ceil(generals / 2))) + fk && can('k')) return { t: 'buy', item: 'k' }; // the Wall keeps more
    }
    const w = per.buy, tot = w.i + w.c + w.k, r = whim(st, pid, 10 + turnV(st) % 97) * tot;
    const pick = r < w.k ? 'k' : r < w.k + w.c ? 'c' : 'i';
    const rc = botRecruitAt(st, pid, per); // buyAnyCity: where, by personality
    // fever in simultaneous orders (st.simProj: the bot's secret buy list): troops in threes, so a rich treasury's long list
    // stays short (all of one Caesar's buys are revealed at once, and the effects queue keeps 60)
    const nf = st.simProj && fever(st) > 0.3 ? 3 : 1;
    for (const item of [pick, 'i']) if (gold >= price(st, item)) { const b = rc.at !== home ? { t: 'buy', item, at: rc.at } : { t: 'buy', item }; if (rc.to != null) b.to = rc.to; const k = Math.min(nf, Math.floor(gold / Math.max(1, price(st, item)))); if (k > 1) b.n = k; if (isLegal(st, pid, botUse(st, pid, b))) return b; if (k > 1) { delete b.n; if (isLegal(st, pid, botUse(st, pid, b))) return b; } if (can(item)) return { t: 'buy', item }; }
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
    olyRoundStart(st); // olyCountdown, olyPrizesAhead, olyTruce (once a round; olyEnd calls simRound again)
    if (olyDue(st)) return olyStart(st); // the Olympics: before the round's tribute; olyEnd calls simRound again
    st.players.forEach(p => (p.income = income(st, p.id)));
    for (const q of tokenOrder(st)) {
      const me = st.players[q];
      if (ownsHome(st, q)) { const amt = oathbreaker(st, q) ? Math.floor(me.income / 2) : me.income; me.gold += amt; fx(st, 'tribute', { pid: q, amount: amt }); log(st, `${me.name} collects ${amt} talents of tribute${amt < me.income ? ' (halved: oathbreaker)' : ''}.`, q); }
      else log(st, `${me.name} has lost ${P[me.home].name} and collects no tribute.`, q);
    }
    if (resOn(st)) for (const q of tokenOrder(st)) resProduce(st, q); // mineYield, at the start of the round
    enterPhase(st, 'sdiplo'); // Andy, Dec 5, 2026: the negotiation comes before the buy and its sealed bids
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
    tableSettle(st); // tableTie: acceptances sent in this phase, in token order
    if (st.phase !== 'play') return;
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
        if (yes && (o.kind || 'peace') === 'peace' && (inTreaty(st, o.from, o.to) || oathbreaker(st, o.from) || oathbreaker(st, o.to))) { log(st, `The peace between ${F.name} and ${T.name} fell through: ${inTreaty(st, o.from, o.to) ? 'they are already at peace' : 'an oathbreaker can\'t sign'}.`, o.to); fx(st, 'treaty', { from: o.from, to: o.to, yes: false, failed: true }); continue; }
        answer(st, o, yes);
      }
      S.offers = [];
      tableDueRun(st); // tableDefer: table deals for peace or a general take effect with this round's deals
      if (st.phase === 'play') enterPhase(st, 'sbuy');
    }
  }

  // ---------- the projection: the normal game as one Caesar sees it, his own secrets applied (bots and checks use it) ----------
  function simProj(st, pid, mode) {
    const s = clone(st); s.opts = Object.assign({}, st.opts); delete s.opts.simul;
    const my = st.sim && st.sim.priv[pid]; s.sim = null; s.simProj = st.step;
    if (st.sim && (st.sim.sieges || []).length) s.simSieges = clone(st.sim.sieges); // sieges are public: the projection knows which provinces are besieged
    s.turn = pid; s.oi = s.order.indexOf(pid); s.battle = null; s.battles = []; s.offers = [];
    mode = mode || (st.step === 'sbuy' ? 'buy' : 'move');
    s.step = mode === 'buy' ? 'buy' : 'move';
    if (my && mode === 'buy') {
      for (const a of my.buys) projBuy(s, pid, a);
      const bands = Object.keys(my.bids); for (const b of bands) s.players[pid].gold -= my.bids[b];
      if (bands.length) s.mercs = { round: s.round, taken: (s.mercs && s.mercs.round === s.round ? s.mercs.taken : []).concat(bands) };
      if (my.cbids && Object.keys(my.cbids).length) { for (const c of Object.keys(my.cbids)) s.players[pid].gold -= my.cbids[c]; s.res.pool = { round: s.round, taken: (s.res.pool.round === s.round ? s.res.pool.taken : []).concat(Object.keys(my.cbids)) }; } // craftsmen's sealed bids are held back too
    }
    if (my && mode === 'move') for (const o of my.orders) projOrder(s, pid, o);
    s.v = st.round * 1000 + (my ? my.buys.length + my.orders.length + Object.keys(my.bids).length + my.offers.length : 0); s.ov = 0;
    return s;
  }
  function projBuy(s, pid, a) {
    if (a.t === 'road') { s.roads.push({ a: a.a, b: a.b, pid }); return; }
    buy(s, pid, a.item, a.at, a.n || 1, a.to, a.wood, a.stone);
  }
  function projOrder(s, pid, o) {
    if (o.hand != null) { const h = s.res.hands[o.hand]; h.loc = o.to; h.moved = true; return; }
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
    if (a.hand != null) { const r = haulReach(s, a.hand).get(a.to), from = s.res.hands[a.hand].loc; return { hand: a.hand, from, to: a.to, path: r.path, mode: r.mode, via: r.path.filter(x => x.p != null).slice(0, -1).map(x => x.p) }; }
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
    if (resOn(st) && (a.t === 'job' || a.t === 'survey')) { if (st.step !== 'sbuy' && st.step !== 'sorders') return 'Set jobs while you buy or give orders.'; return resCheck(simProj(st, pid, 'plain'), pid, a); }
    if (st.step === 'sbuy') {
      if (a.t === 'merc') return 'Mercenaries go to the best sealed bid: bid for them.';
      if (resOn(st) && a.t === 'craft') return 'Craftsmen go to the best sealed bid: bid for them.';
      if (resOn(st) && a.t === 'cbid') { // craftBid: sealed, at least his minimum, held back from the talents you buy with
        const c = craftMarket(st).find(x => x.id === a.id), cb = my.cbids || {}; if (!c) return 'That craftsman is not for hire this round.';
        if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
        if (a.gold === 0) return cb[a.id] != null ? null : 'There is no bid to take back.';
        const min = craftMin(st, c); if (!Number.isInteger(a.gold) || a.gold < min) return `Bid at least ${min} talents.`;
        const fr = simProj(st, pid, 'buy').players[pid].gold + (cb[a.id] || 0); if (a.gold > fr) return `Not enough talents: ${fr} are free to bid.`;
        return null;
      }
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
      if (a.t === 'promote') return PROMO_GONE;
      if (a.t === 'buy' || a.t === 'road') {
        const e = check(simProj(st, pid, 'buy'), pid, a); if (e) return e;
        if (a.to != null && a.to >= st.leaders.length) return 'New troops can join only a leader already in the field.';
        return null;
      }
      return 'Buy now: orders come next.';
    }
    if (st.step === 'sorders') {
      if (resOn(st) && a.hand != null && (a.t === 'order' || a.t === 'unorder')) { if (a.t === 'unorder') return my.orders.some(o => o.hand === a.hand) ? null : 'There is no such order.'; return check(simProj(st, pid, 'move'), pid, { t: 'wmove', hand: a.hand, to: a.to }); }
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
        if (a.kind === 'trade' || a.kind === 'terms') for (const k of GOODS) if (my.offers.reduce((x, o) => x + goods(o.give)[k], 0) + goods(a.give)[k] + (k === 'gold' ? my.offers.reduce((x, o) => x + (o.gold | 0), 0) : 0) > st.players[pid][k]) return `Not enough ${k === 'gold' ? 'talents' : k} for all your offers.`;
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
    if (w.kind === 'captive') return typeof a.recruit === 'boolean' ? null : 'Kill them or recruit them.';
    if (w.kind === 'promote') { if (typeof a.promote !== 'boolean') return 'Promote a soldier, or decline.'; if (a.promote && a.to != null && w.exp) return canPromote(st, pid, a.to); return null; }
    if (w.kind === 'siege') { if (!['storm', 'dig', 'leave'].includes(a.siege)) return 'Storm, dig in, or leave.'; if (a.siege === 'storm' && wallsUp(st, w.at) && !simCats(st, w.at, pid, w.old)) return 'No catapults: you can\'t storm while a wall stands. Dig in to starve the city, or leave.'; if (a.siege === 'leave') { const opts = retreatSpots(st, pid, w.at); if (!opts.length) return 'Nowhere to run: fight to the end!'; if (a.to != null && !opts.includes(a.to)) return 'Retreat only to your own or unowned land with no fighting in it.'; } return null; }
    return 'Not now.';
  }

  // ---------- doing it ----------
  function applySim(st, pid, a) {
    st.v++; const S = st.sim, my = S.priv[pid];
    if (TABLE_ACTS.includes(a.t)) { tableApply(st, pid, a); return st; }
    if (a.t === 'step') { runTasks(st); return st; }
    if (a.t === 'timeout') { simTimeout(st, a.who); return st; }
    if (a.t === 'choose') { my.choice = defined({ pass: a.pass, fight: a.fight, to: a.to, siege: a.siege, recruit: a.recruit, promote: a.promote }); if (S.wait.who.every(q => st.players[q].out || S.priv[q].choice)) resolveWait(st); return st; }
    if (a.t === 'muster') { for (const id of Object.keys(a.armies || {})) { const u = a.armies[id]; st.leaders[id].u = { i: u.i | 0, c: u.c | 0, k: u.k | 0 }; } return st; }
    if (a.t === 'job' || a.t === 'survey') { resApply(st, pid, a); return st; } // public at once, like a muster
    if (a.t === 'cbid') { my.cbids = my.cbids || {}; if (a.gold === 0) delete my.cbids[a.id]; else my.cbids[a.id] = a.gold; return st; }
    if (a.t === 'buy') {
      const n = a.n == null ? 1 : a.n, last = my.buys[my.buys.length - 1], troop = a.item === 'i' || a.item === 'c' || a.item === 'k';
      if (troop && last && last.t === 'buy' && last.item === a.item && last.to === a.to && last.at === a.at && !a.stone && !last.stone) last.n = (last.n || 1) + n;
      else my.buys.push(defined({ t: 'buy', item: a.item, at: a.at, n: n > 1 ? n : undefined, to: a.to, wood: a.wood || undefined, stone: a.stone || undefined }));
      return st;
    }
    if (a.t === 'road') { my.buys.push({ t: 'road', a: a.a, b: a.b }); return st; }
    if (a.t === 'unbuy') { my.buys.pop(); return st; }
    if (a.t === 'bid') { if (a.gold === 0) delete my.bids[a.band]; else my.bids[a.band] = a.gold; return st; }
    if (a.t === 'order') { my.orders.push(makeOrder(st, pid, a)); return st; }
    if (a.t === 'unorder' && a.hand != null) { my.orders = my.orders.filter(o => o.hand !== a.hand); return st; }
    if (a.t === 'unorder') { my.orders = my.orders.filter(o => !(a.leader != null ? o.leader === a.leader : o.leader == null && o.galley === a.galley)); return st; }
    if (a.t === 'offer') { my.offers.push(defined({ to: a.to, kind: a.kind && a.kind !== 'peace' ? a.kind : undefined, years: a.years, free: (a.free || []).length ? a.free.slice() : undefined, back: (a.back || []).length ? a.back.slice() : undefined, leader: a.leader, gold: a.gold, give: a.kind === 'trade' || a.kind === 'terms' ? goods(a.give) : undefined, get: a.kind === 'trade' ? goods(a.get) : undefined, at: a.kind === 'terms' ? a.at : undefined })); return st; }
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
    if (w.kind === 'captive') return { recruit: false };
    if (w.kind === 'promote') return { promote: !!w.exp }; // vetSecret: the timer promotes at the last win (Andy)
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
        const n = a.n || 1;
        if (me.gold < (resOn(st) ? resUse(st, q, Object.assign({}, a, { n })).cost : price(st, a.item) * n)) { log(st, `${me.name} can no longer pay for ${NAME[a.item] || 'a ' + a.item}.`, q); continue; }
        if (a.item === 'mine' && (st.own[a.at] !== q || !st.res.land[a.at] || st.res.mines[a.at])) continue;
        if ((a.item === 'gen' || a.item === 'hero') && genCount(st, q) >= GEN_CAP) continue;
        if (a.item === 'city' && (st.own[a.at] !== q || st.city[a.at])) continue;
        if ((a.item === 'fort' || a.item === 'fortS' || a.item === 'fortR') && deepOn(st)) { if (wallBuyCheck(st, q, a.at)) continue; } // wallMax, noRebuild
        else if (a.item === 'fort' && (st.own[a.at] !== q || !st.city[a.at] || st.fort[a.at])) continue;
        else if (a.item === 'fortS' && (st.own[a.at] !== q || !st.city[a.at] || st.fort[a.at] > 1)) continue;
        let at = a.at; if ((a.item === 'i' || a.item === 'c' || a.item === 'k') && at != null && at !== me.home && recruitCheck(st, q, at)) { log(st, `${me.name}'s new troops can't reach ${P[at].name} now: they muster at home.`, q); at = me.home; } // buyAnyCity: checked again at the reveal (default, flagged: home instead)
        let to = a.to; if (to != null) { const L = st.leaders[to]; if (!L || !L.alive || L.pid !== q || L.loc !== ((a.item === 'i' || a.item === 'c' || a.item === 'k') && at != null ? at : me.home)) to = undefined; }
        buy(st, q, a.item, at, n, to, a.wood, a.stone);
      }
    }
    simBids(st);
    if (resOn(st)) craftBids(st);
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
    if (resOn(st)) S.hauls = [];
    for (const q of tokenOrder(st)) {
      const s = simProj(st, q, 'plain');
      for (const o of S.priv[q].orders) {
        if (o.hand != null) { if (resOn(st) && !check(s, q, { t: 'wmove', hand: o.hand, to: o.to })) { projOrder(s, q, o); S.hauls.push(Object.assign({ pid: q }, clone(o))); } else log(st, `An order of ${st.players[q].name}'s can no longer be carried out.`, q); continue; }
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
    S.tasks.push({ k: 'ambushes' }, { k: 'move' }, { k: 'battles' }, { k: 'wrapup' });
    for (const q of living(st)) S.priv[q] = blankPriv();
    S.done = {}; st.step = 'sreveal';
    fx(st, 'orders', { list: groups.map(g => defined({ pid: g.pid, leader: g.leader, galley: g.galley, u: g.u, from: g.from, to: g.to, path: g.path, mode: g.mode, attack: g.leader != null && (enemyHere(st, g.to, g.pid) || (st.own[g.to] !== g.pid && st.own[g.to] !== -1)) })) });
    log(st, `📜 The orders are revealed: ${groups.length ? groups.length + ' march' + (groups.length > 1 ? 'es' : '') : 'nobody marches'}.`, null, true);
  }
  function runTasks(st) {
    const S = st.sim;
    while (st.phase === 'play' && st.step === 'sreveal' && !S.wait) {
      for (const g of S.groups) if (g.st === 'go' && (st.players[g.pid].out || (g.leader != null && (!st.leaders[g.leader].alive || st.leaders[g.leader].pid !== g.pid)))) g.st = 'stop';
      const t = S.tasks.shift(); if (!t) { simEndRound(st); return; }
      S.cur = t.k;
      if (runTask(st, t)) return;
    }
  }
  function runTask(st, t) {
    const S = st.sim;
    if (t.k === 'swap') return simSwap(st, t);
    if (t.k === 'ambushes') { const list = []; for (const g of S.groups) { if (g.st !== 'go' || g.sw || !(g.via || []).length) continue; const i = nextContested(st, g, 0); if (i >= 0) list.push({ k: 'ambush', g: g.id, i }); } S.tasks.unshift(...list); return false; }
    if (t.k === 'ambush') return simAmbush(st, t);
    if (t.k === 'move') { if (resOn(st)) resHaulMove(st); return simMove(st); } // hauls move with the marches
    if (t.k === 'battles') { heroUp(st, null); S.tasks.unshift(...battleList(st)); return false; } // heroAlone: a hero alone fights as 2 infantry
    if (t.k === 'battle') return simBattle(st, t);
    if (t.k === 'wrapup') { // after the battles: late battles, conquests, hauls, captives; then the round ends
      // a captured Caesar's armies change sides where they stand: any new enemies sharing a province fight now
      const more = battleList(st).filter(b => b.sea || !(S.sieges || []).some(x => x.at === b.at));
      if (more.length && (t.again | 0) < 3) { S.tasks.unshift(...more, Object.assign({}, t, { again: (t.again | 0) + 1 })); return false; }
      if (resOn(st)) discharge(st);
      if (!t.promoDone) { // vetSecret: the Caesars who reached 5 victories choose in secret, right after the battles
        const who = st.players.filter(q => q.vwDue && !q.out).map(q => q.id).filter(q => vetOffer(st, q));
        if (who.length && st.phase === 'play') { S.wait = { kind: 'promote', who, exp: true, wins: who.reduce((o, q) => Object.assign(o, { [q]: VET_WINS }), {}) }; S.tasks.unshift(Object.assign({}, t, { promoDone: true, again: 3 })); return true; }
      }
      simConquer(st); if (st.phase !== 'play') return true;
      heroDown(st);
      if (resOn(st)) { const sh = settleHands(st, null); if (sh.length) fx(st, 'hauls', { list: sh }); if (resCaptWait(st)) { S.tasks.unshift({ k: 'wrapup2' }); return true; } }
      simEndRound(st); return true; }
    if (t.k === 'wrapup2') { simEndRound(st); return true; } // after kill or recruit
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
    const fa = (ua.k | 0) + regiment(ua) + (oathbreaker(st, b) ? 1 : 0) + (o.unledB ? 1 : 0) + (o.wallsA | 0);
    const fb = (ub.k | 0) + regiment(ub) + (oathbreaker(st, a) ? 1 : 0) + (o.unledA ? 1 : 0) + (o.wallsB | 0);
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
    if (w.kind === 'captive') { for (const q of w.who) if (!st.players[q].out) resCaptives(st, q, null, !!picks[q].recruit); return; }
    if (w.kind === 'promote') {
      if (!w.exp) { fx(st, 'choice', { kind: 'promote', pid: w.who[0], at: w.at, promote: false }); return; } // a paid offer from a war saved before Dec 6 lapses
      for (const q of w.who) { if (st.players[q].out) continue; const c = picks[q], op = promoOptions(st, q); promoAnswer(st, q, !c.promote ? null : op.includes(c.to) ? c.to : op.length ? op[op.length - 1] : null, (w.wins || {})[q] || VET_WINS); }
      return;
    }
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
          const shots = rollAt(st, du, u, simAdv(st, owner, du, q, u, { wallsA: wallDef(st, p) }));
          for (const s of shots) if (s.hit) takeUnits(st, p, q, unit1(s.kind));
          fx(st, 'parting', { rule: 'leaveSiege', at: p, by: owner, pid: q, shots, left: units(st, p, q) });
          log(st, `${st.players[q].name} lifts the siege of ${P[p].name}; the defenders fire as they go.`, owner, true);
          const left = units(st, p, q), ls = leadersAt(st, p, q);
          heroMoved(st, q, p, to); takeUnits(st, p, q, left); addUnits(st, to, q, left, true); ls.forEach(l => { l.loc = to; l.moved = true; }); if (resOn(st)) moveEnlisted(st, q, p, to);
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
            const shots = rollAt(st, su, tu, simAdv(st, q, su, P0, tu, { wallsA: isDef ? 0 : wallDef(st, X) }));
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
    for (const m of list) if (m.leaders) genMerge(st, m.to, m.pid, st.leaders[m.leaders[0]]); // genMerge (Dec 7, 2026)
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
    if (resOn(st) && !sea) enlist(st, p, sides); // fighter craftsmen join as infantry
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
      const adv = (sea ? 0 : simAdv(st, q, su, tq, cur[tq], { wallsA: owner === q ? wallDef(st, p) : 0, wallsB: owner === tq ? wallDef(st, p) : 0, unledA: unled(st, p, q), unledB: unled(st, p, tq), snowA: st.weather.land[p] === 'snow' && !count(stay) })) + (resOn(st) && !sea && st.opts.sieges && st.city[p] && owner >= 0 && q !== owner && tq === owner ? siegeBonus(st, p, q) : 0);
      const dice = st.opts.bigBattles ? total(su) : 1, lv = sea ? 1 : bestLv(st, p, q);
      for (let d = 0; d < dice; d++) {
        const pool = pend[tq]; if (!total(pool)) break;
        const first = lv >= 3 && !(t.f1 || {})[q] ? 1 : 0; t.f1 = Object.assign({}, t.f1, { [q]: true }); // lvFirst (Dec 7, 2026)
        const a2 = adv + first, kind = pickTarget(pool, a2), nd = Math.min(6, need(kind, a2)); let roll = nd <= 1 ? 0 : d6(st), hit = nd <= 1 || roll >= nd, re; // a 6 always hits (simultaneous mode)
        if (!hit && lv >= 4 && !(t.rr || {})[q]) { t.rr = Object.assign({}, t.rr, { [q]: true }); re = roll; roll = d6(st); hit = roll >= nd; } // lvReroll: one reroll a battle
        if (hit) pool[kind]--;
        shots.push(defined({ who: q === att ? 'att' : q === def ? 'def' : 'x', pid: q, tgt: tq, kind, need: Math.max(1, nd), roll, hit, first: first || undefined, re }));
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
    victory(st, W, p); // vetWin (the paid promoChoice of Dec 5 is gone: promotion by experience, Dec 6)
  }
  // ---------- sieges (opts.sieges): a city whose owner's troops defend it ----------
  // reliefAttack in simultaneous orders: the owner's arrivals this round (his troops there less those who stayed)
  function reliefArrivals(st, p, owner) { const s0 = stayedAt(st, p, owner), cur = units(st, p, owner); return { i: Math.max(0, cur.i - s0.i), c: Math.max(0, cur.c - s0.c), k: Math.max(0, cur.k - s0.k) }; }
  // the relief battle: the besiegers (bes) fire first each exchange, then the column; fought to the end. A destroyed
  // column's leaders are captured (default, flagged). Returns true when it must go on in the next step.
  // reliefAny (Dec 7, 2026): q is the owner (his column: the arrivals) or a third Caesar (his whole army there)
  function simRelief(st, t, p, q, bes, owner) {
    const S = st.sim, colOf = () => (q === owner ? reliefArrivals(st, p, owner) : units(st, p, q));
    if (t.rq !== q) {
      t.rq = q; t.relief = t.relief || 1; fx(st, 'battle', { sea: false, at: p, att: q, def: bes, sides: [q, bes], rule: 'reliefAttack', relief: true, first: [bes], simul: true });
      log(st, `🛡️ Relief attack! ${st.players[q].name}'s column attacks the besiegers of ${P[p].name}: the besiegers fire first.`, q, true);
    }
    for (let n = 0; n < 6; n++) {
      const arr = colOf(), ub = units(st, p, bes); if (!count(arr) || !count(ub)) break;
      const sb = rollAt(st, ub, arr, simAdv(st, bes, ub, q, arr)); for (const x of sb) if (x.hit) takeUnits(st, p, q, unit1(x.kind));
      const ar2 = colOf(), sa = count(ar2) ? rollAt(st, ar2, ub, simAdv(st, q, ar2, bes, ub)) : []; for (const x of sa) if (x.hit) takeUnits(st, p, bes, unit1(x.kind));
      fx(st, 'round', { sea: false, at: p, att: q, def: bes, shots: sb.map(x => Object.assign({ who: 'def', pid: bes, tgt: q }, x)).concat(sa.map(x => Object.assign({ who: 'att', pid: q, tgt: bes }, x))), left: { att: withG(colOf()), def: withG(units(st, p, bes)) }, rule: 'reliefAttack', relief: true, simul: true });
    }
    const arr = colOf(), ub = units(st, p, bes);
    if (count(arr) && count(ub) && (t.relief++) < 60) { S.tasks.unshift(Object.assign({}, t, { cont: false, old: true })); return true; }
    if (!count(arr)) { // the column is destroyed: the besiegers win this battle; its leaders are taken
      st.players[bes].wins = (st.players[bes].wins || 0) + 1;
      fx(st, 'won', { sea: false, at: p, winner: bes, loser: q, relief: true, simul: true });
      log(st, `The relief of ${P[p].name} fails: ${st.players[bes].name}'s besiegers destroy the column.`, bes, true);
      const ids = S.groups.filter(g => g.pid === q && g.to === p && g.st === 'done' && g.leader != null).map(g => g.leader);
      for (const id of ids) { const L = st.leaders[id]; if (L && L.alive && L.loc === p && L.pid === q) { capture(st, L, bes); if (st.phase !== 'play' || st.players[q].out) return false; } }
      victory(st, bes, p);
    } else if (q !== owner) { // a third Caesar's relief destroyed these besiegers: his win (the owner's is counted by the siege's end)
      st.players[q].wins = (st.players[q].wins || 0) + 1;
      fx(st, 'won', { sea: false, at: p, winner: q, loser: bes, relief: true, simul: true });
      log(st, `${st.players[q].name} breaks the besiegers of ${P[p].name}!`, q, true);
      for (const L of leadersAt(st, p, bes)) { capture(st, L, q); if (st.phase !== 'play') return false; }
      victory(st, q, p); t.relieved = (t.relieved || []).concat([q]);
    }
    return false;
  }
  function simSiege(st, t, sides, owner, unitsOf) {
    const S = st.sim, p = t.at, old = t.cont ? t.old : (S.sieges || []).some(x => x.at === p);
    let attackers = sides.filter(q => hostile(st, q, owner));
    const big = list => list.slice().sort((x, y) => total(unitsOf(y)) - total(unitsOf(x)) || rankOf(st, x) - rankOf(st, y))[0];
    const att = big(attackers), def = owner;
    const header = () => {
      fx(st, 'battle', { sea: false, at: p, att, def, sides, rule: t.rule, siege: true, first: [owner], simul: true });
      log(st, old ? `🏰 The siege of ${P[p].name} goes on: the defenders fire first.` : `🏰 Siege! ${st.players[att].name} attacks the city of ${P[p].name}: the defenders fire first.`, att, true);
    };
    if (!t.cont) {
      t.old = old; t.rule = old ? 'digIn' : 'siege';
      // sealedCity, reliefAttack: the owner's troops marching into his besieged city don't enter it; they attack the
      // besiegers, who fire first, to the end (default, flagged); then the siege goes on if it still stands
      const sg0 = old ? (S.sieges || []).find(x => x.at === p) : null;
      if (sg0) { rations(st, sg0); if (!total(unitsOf(owner))) { S.sieges = S.sieges.filter(x => x.at !== p); simConquerAt(st, p); return true; } } // rations (Dec 7, 2026)
      // reliefAny (Dec 7, 2026): the owner's arrivals, then any third Caesar there who is at war with a besieger, in token order
      const by0 = sg0 ? sg0.by.slice() : [], rel = sg0 ? sides.filter(q => !by0.includes(q) && (q === owner ? count(reliefArrivals(st, p, owner)) : count(units(st, p, q))) && by0.some(b => hostile(st, q, b))) : [];
      if (rel.length) t.by0 = t.by0 || by0;
      for (const q of rel) {
        const bes = big(by0.filter(b => hostile(st, q, b) && count(units(st, p, b)))); if (bes == null) continue;
        if (q === owner && t.ownerDone) continue;
        if (simRelief(st, t, p, q, bes, owner)) return true;
        if (q === owner) t.ownerDone = true;
        if (st.phase !== 'play' || st.players[owner].out) return true;
      }
      if (st.phase !== 'play' || st.players[owner].out) return true;
      // reliefCease: the relief broke the siege (no besieger left there): a ceasefire binds every side in it (default, flagged)
      if (t.by0 && !t.by0.some(b => count(units(st, p, b)))) { const rs = rel.filter(q => count(units(st, p, q))); makeCease(st, [owner].concat(t.by0, rs), p, 'relief'); delete t.by0; attackers = sides.filter(q => hostile(st, q, owner)); }
      if (!attackers.some(q => total(unitsOf(q)))) { endSimBattle(st, p, false, sides, sides.filter(q => total(unitsOf(q)) > 0), att, def, owner); return true; }
      header();
    }
    const exchange = () => {
      // siege: the defenders fire first (even if they just marched in), then the surviving attackers
      const cur = {}; sides.forEach(q => (cur[q] = unitsOf(q)));
      const dAim = {}; dAim[owner] = big(attackers.filter(q => total(cur[q]) > 0));
      if (dAim[owner] != null) simRoundAll(st, t, sides, { [owner]: unitsOf(owner) }, unitsOf, att, def, owner, false, dAim);
      if (!total(unitsOf(owner))) return;
      if (wallsUp(st, p)) { // catapultsFirst: while a wall stands only the catapults act, at the walls
        // catapultDie: one die for all the besiegers' catapults together (rolled by the one with the most)
        const ks = attackers.map(q => ({ q, k: simCats(st, p, q, t.old) })).filter(x => x.k), nk = ks.reduce((a, x) => a + x.k, 0);
        if (nk) batter(st, p, ks.slice().sort((x, y) => y.k - x.k)[0].q, nk, resOn(st) && ks.some(x => siegeBonus(st, p, x.q) > 0) ? 1 : 0);
        if (!nk) log(st, `🏰 The walls of ${P[p].name} hold: the besiegers have no catapults to break them.`, att);
        return;
      }
      // siegeSupport: troops that marched in to support a dug-in siege don't attack the round they arrive
      const who = {}, aAim = {};
      for (const q of attackers) { const u = t.old ? withG(stayedAt(st, p, q)) : unitsOf(q); if (total(u)) { who[q] = u; aAim[q] = owner; } }
      if (Object.keys(who).length) simRoundAll(st, t, sides, who, unitsOf, att, def, owner, false, aAim);
    };
    const over = () => !total(unitsOf(owner)) || !attackers.some(q => total(unitsOf(q)));
    const stalled = () => wallsUp(st, p) && !attackers.some(q => simCats(st, p, q, t.old)); // starveOnly: no catapult left to break the walls
    if (t.storm) {
      let n = 0; if (t.rounds == null) t.rounds = 0;
      while (!over() && !stalled() && n++ < 9 && t.rounds++ < 400) exchange();
      if (!over() && !stalled() && t.rounds < 400) { S.tasks.unshift(Object.assign({}, t, { cont: true })); return true; }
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
    heroDown(st);
    for (const q of tokenOrder(st)) desertion(st, q); // desertCount (Dec 7, 2026): every Caesar's armies, at the end of the round
    st.players.forEach(p => (p.income = income(st, p.id)));
    if (!st.opts.noInflation) { const top = Math.max(0, ...living(st).map(q => st.players[q].income)), lvl = inflLevel(top); if (lvl > st.inflation) { st.inflation = lvl; fx(st, 'inflation', { level: lvl }); log(st, `📈 Inflation! Every price is now ${inflWord(lvl)}.`, null, true); } }
    const n = st.order.length, k = st.order.indexOf(S.token);
    for (let j = 1; j <= n; j++) { const c = st.order[(k + j) % n]; if (!st.players[c].out) { S.token = c; break; } }
    fx(st, 'token', { pid: S.token });
    log(st, `🦅 The first-player token passes to ${st.players[S.token].name}.`, S.token);
    tableLapse(st);
    st.round++;
    if ((st.opts.roundLimit && st.round > st.opts.roundLimit) || st.round > MAX_ROUNDS) return timeUp(st);
    for (const l of st.leaders) l.moved = false;
    for (const g of st.galleys) g.moved = false;
    for (const row of st.army) for (const kk in row) { const a = row[kk]; a.ti = a.tc = a.tk = 0; }
    if (resOn(st)) for (const h of st.res.hands) h.moved = false;
    S.groups = []; S.tasks = []; S.stay = {}; S.sailed = []; S.wait = null; st.won = {}; // vetOffer: this round's wins
    S.sieges = (S.sieges || []).filter(x => count(units(st, x.at, st.own[x.at])) && x.by.some(q => !st.players[q].out && count(units(st, x.at, q))));
    if (st.weather.round !== st.round) rollWeather(st);
    const ranOut = st.treaties.filter(x => x.until < st.round);
    for (const tr of ranOut) log(st, `The peace between ${st.players[tr.a].name} and ${st.players[tr.b].name} has run out.`);
    st.treaties = st.treaties.filter(x => x.until >= st.round && !st.players[x.a].out && !st.players[x.b].out);
    peaceOut(st, ranOut); // peaceOut (Andy, Dec 7, 2026)
    ceaseLapse(st); // ceasefire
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
      const s = noEnvoys(simProj(st, pid, 'buy'), pid); let a = null; try { a = botUse(s, pid, botBuy(s, pid)); } catch (e) { a = null; }
      if (a && a.t === 'craft') { const c = craftMarket(st).find(x => x.id === a.id), min = c ? craftMin(st, c) : 0; a = c ? { t: 'cbid', id: a.id, gold: Math.max(min, Math.min(s.players[pid].gold, Math.round(min * (1 + 0.3 * whim(s, pid, 650 + CRAFT_TYPES.indexOf(CRAFT[c.type])))))) } : null; }
      if (a && a.t === 'merc') { const m = mercMarket(st).find(x => x.id === a.band), min = m ? mercPrice(st, pid, m) : 0; a = m ? { t: 'bid', band: a.band, gold: Math.max(min, Math.min(s.players[pid].gold, Math.round(min * (1 + 0.25 * whim(s, pid, 600 + MERCS.indexOf(m)))))) } : null; }
      if (!a || a.t === 'endTurn' || a.t === 'propose' || checkSim(st, pid, a) || olySaveStop(s, pid, a)) return { t: 'done' };
      return a;
    }
    if (st.step === 'sorders') {
      const s = noEnvoys(simProj(st, pid, 'move'), pid);
      for (let k = 0; k < 16; k++) {
        let a = null; try { a = botAction(s, pid); } catch (e) { a = null; }
        if (a && resOn(st) && a.t === 'job') { if (!checkSim(st, pid, a)) return a; break; }
        if (a && resOn(st) && a.t === 'wmove') { const o = { t: 'order', hand: a.hand, to: a.to }; if (!checkSim(st, pid, o)) return o; s.res.hands[a.hand].moved = true; continue; }
        if (!a || (a.t !== 'move' && a.t !== 'sail')) break;
        const o = a.t === 'move' ? { t: 'order', leader: a.leader, i: a.i, c: a.c, k: a.k, to: a.to } : { t: 'order', galley: a.galley, to: a.to };
        if (!checkSim(st, pid, o)) return o;
        if (a.t === 'move') s.leaders[a.leader].moved = true; else s.galleys[a.galley].moved = true;
      }
      return { t: 'done' };
    }
    if (st.step === 'sdiplo') return botTable(st, pid) || botOffer(st, pid) || { t: 'done' };
    if (st.step === 'sanswer') { const i = S.offers.findIndex((o, j) => o.to === pid && S.priv[pid].answers[j] == null); return i >= 0 ? { t: 'reply', i, yes: !!botAnswers(st, S.offers[i]) } : { t: 'done' }; }
    return null;
  }
  // the bots' existing deal logic: ransom a general they hold; the diplomats offer peace to their strongest neighbour
  function botOffer(st, pid) {
    const my = st.sim.priv[pid], per = persona(st, pid), gold = st.players[pid].gold - my.offers.reduce((x, o) => x + (o.gold | 0) + goods(o.give).gold, 0);
    { const tm = botTerms(st, pid, true); if (tm && gold >= tm.give.gold && !my.offers.some(o => o.kind === 'terms') && !checkSim(st, pid, tm)) return tm; } // termsBot
    for (const L of st.leaders) if (!L.alive && L.pid === pid && L.held != null && !st.players[L.held].out) {
      const val = genWorth(st, L), g = Math.min(gold, Math.round(val * (0.9 + 0.3 * whim(st, pid, L.id + 300)))), a = { t: 'offer', kind: 'ransom', to: L.held, leader: L.id, gold: g };
      if (gold >= val * 0.8 && !checkSim(st, pid, a)) return a;
    }
    if (whim(st, pid, 1) < per.peace * 0.12 * (1 - fever(st)) && !oathbreaker(st, pid) && !st.treaties.some(t => t.a === pid || t.b === pid)) {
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
      const stay = theirs > 0 && mine >= theirs * per.ratio * (hasCaesar([g]) ? 1.5 : 1) + 0.5 && P[w.at].value + (st.city[w.at] ? CITY_TRIB : 0) >= P[g.to].value;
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
    if (w.kind === 'captive') return { t: 'choose', recruit: botRecruit(st, pid) };
    if (w.kind === 'promote') { const at = botPromotes(st, pid); return at == null ? { t: 'choose', promote: false } : { t: 'choose', promote: true, to: at }; }
    if (w.kind === 'siege') {
      const mine = strength(units(st, w.at, pid)), theirs = defStrength(st, w.at, st.own[w.at]), blind = wallsUp(st, w.at) && !simCats(st, w.at, pid, w.old); // starveOnly
      if (!blind && mine >= theirs * (per.ratio + 0.3 - 0.35 * Math.min(1, fever(st))) + 1) return { t: 'choose', siege: 'storm' }; // fever: storm sooner
      if ((blind || mine < theirs * 0.6 * (per.guard > 1.5 ? 1.4 : 1)) && retreatSpots(st, pid, w.at).length) return { t: 'choose', siege: 'leave', to: retreatSpots(st, pid, w.at)[0] };
      return { t: 'choose', siege: 'dig' };
    }
    return null;
  }
  // the next automatic action (bots, and the reveal's next beat): sims, tests and the UI's scheduler use it
  function simNext(st) {
    if (st.oly) return olyNext(st); // the Olympics (both modes)
    if (st.phase !== 'play' || !st.sim) return null; const S = st.sim;
    if (S.wait) { for (const q of tokenOrder(st)) if (S.wait.who.includes(q) && !S.priv[q].choice && st.players[q].bot) return { pid: q, a: botActionSim(st, q) }; return null; }
    if (st.step === 'sreveal') return { pid: tokenOrder(st)[0], a: { t: 'step' } };
    for (const q of tokenOrder(st)) if (!S.done[q] && st.players[q].bot) { const a = botActionSim(st, q); if (a) return { pid: q, a }; }
    return null;
  }

  // ---------- promote: replaced on Dec 6, 2026 by promotion by experience (vetPromote, with the sieges above) ----------
  /* The paid offer after a won battle (Dec 5: promoOffer, promoChoice, botPromotes) is gone. canPromote now says whether
   * pid's army in p would make its general now (null: yes; otherwise why not), for the army card and the help. A war saved
   * with an old offer waiting (st.promo, or a 'promote' choice in simultaneous orders) lets it lapse. */
  const PROMO_GONE = `There is no promotion to decide: one is offered when you win your ${VET_WINS}th battle (with any armies).`;
  function canPromote(st, pid, p) { if (p == null) return vetBlock(st, pid); if (!P[p]) return 'Pick a province.'; if (!wonThis(st, pid).includes(p)) return `no battle won in ${P[p].name} this turn`; return genCount(st, pid) >= GEN_CAP ? `already ${GEN_CAP} generals` : promoAt(st, pid, p); }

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

  // ===================== Resources (Andy, Dec 5, 2026; DESIGN.md "Resources" has every rule in words) =====================
  /* An option (opts.resources). Wood and stone come out of mines on resource land; workers and craftsmen work the mines
   * or haul the piles home to a city, where they can be spent to make galleys, catapults and cities cheaper. Talents stay
   * the money. Nothing here runs when the option is off: every hook in the rest of the engine checks resOn(st) first, and
   * the placement uses its own hash of the game id, never the game's dice. State: st.res (land, mines, piles, hands,
   * captives, the craftsmen hired this round), each player's wood and stone, and a leader's loot. */
  const RES_RULES = ['resPlace', 'resStart', 'mineBuild', 'mineYield', 'noWorkers', 'mineSlots', 'quartermaster', 'haul', 'haulCap', 'unload', 'load', 'siegeStops', 'resCapture', 'recruit', 'kill', 'foremanFlee', 'fighter', 'minerLoot', 'cargoDrops', 'abandoned', 'cityShare', 'resPrice', 'resFloor', 'cityBoth', 'woodWall', 'stoneWall', 'wallDef', 'wallUpgrade', 'shipwright', 'mason', 'engineerHalf', 'siegeBonus', 'raftsman', 'surveyor', 'surveyRoll', 'surveyKind', 'craftPool', 'craftBid', 'craftHire', 'resTrade', 'haulAmbush', 'resInherit', 'resPublic'];
  const RES = ['wood', 'stone'];
  const RBASE = { worker: 5, mine: 20, recruit: 5, fortS: 40, fortR: 30 };      // defaults (Andy hasn't set them): talents, times inflation; fortS is the stone wall
  // walls (wallTypes, Dec 6, 2026): RES_ITEMS holds each wall's recipe (palisade 2 wood, rampart 1 wood and 1 stone, stone
  // wall 2 stone); the other items keep the talents one wood or stone takes off (times inflation)
  const RES_ITEMS = { galley: { wood: 10 }, k: { stone: 15 }, city: { wood: 10, stone: 10 }, fort: { wood: 2 }, fortR: { wood: 1, stone: 1 }, fortS: { stone: 2 } };
  const SURVEY = { start: 2, step: 1, of: 6 };                       // surveyRoll: 2 in 6 to start, +1 in 6 after each failure, back to 2 in 6 after a find // each resource spent lowers the price by this (times inflation)
  const HAUL = 10, MULE = 25, MINE_SLOTS = 3, LOOT_CAP = 10, START_RES = 3, EXTRA_PER = 5;
  // yieldEveryOther (Dec 6, 2026, the wood and stone balance): mines dig every other round, in the even rounds (2, 4, 6...)
  // Bots dug about twice what they spent; this halves the digging (DESIGN.md, "Wood and stone balance").
  const YIELD_EVERY = 2;
  const digRound = (st, r) => ((r == null ? st.round : r) % YIELD_EVERY) === 0;
  const nextDig = st => { let r = st.round; while (!digRound(st, r)) r++; return r; };
  // the craftsmen's skills: a minimum bid (12 to 22 by strength) and whether he fights like 1 infantry. Andy edits these.
  const SKILLS = {
    two: { name: 'Counts as 2 workers', min: 15 },
    double: { name: 'Doubles his mine\'s whole output', min: 22 },
    mule: { name: 'Muleteer: hauls 25 and moves one extra step', min: 17 },
    quarter: { name: 'Quartermaster: his mine\'s output can be spent at once, no hauling', min: 20 },
    foreman: { name: 'Foreman: fights like 1 infantry; workers here flee instead of being captured', min: 16, fights: true },
    engineer: { name: 'Engineer: fights like 1 infantry; mines here cost half; +1 to attackers in a siege', min: 18, fights: true },
    shipwright: { name: 'Shipwright: a galley needs 1 wood less', min: 14 },
    mason: { name: 'Mason: a city needs 1 stone less', min: 14 },
    sapper: { name: 'Sapper: +1 to attackers in a siege', min: 13 },
    raftsman: { name: 'Raftsman: hauls across one sea crossing', min: 13 },
    bowyer: { name: 'Bowyer: fights like 1 infantry', min: 12, fights: true },
    surveyor: { name: 'Surveyor: surveys for wood or stone (a roll), or +1 to his mine (pick one)', min: 14 }
  };
  // the craftsman types: 10 for wood, 10 for stone, and one rare Jack of all trades (works either). Andy edits this table.
  const CRAFT_TYPES = [
    { id: 'woodcutter', name: 'Woodcutter', res: 'wood', skill: 'two' }, { id: 'sawyer', name: 'Sawyer', res: 'wood', skill: 'double' },
    { id: 'carpenter', name: 'Carpenter', res: 'wood', skill: 'engineer' }, { id: 'shipwright', name: 'Shipwright', res: 'wood', skill: 'shipwright' },
    { id: 'charcoal', name: 'Charcoal burner', res: 'wood', skill: 'two' }, { id: 'carter', name: 'Carter', res: 'wood', skill: 'mule' },
    { id: 'forester', name: 'Forester', res: 'wood', skill: 'foreman' }, { id: 'cooper', name: 'Cooper', res: 'wood', skill: 'quarter' },
    { id: 'bowyer', name: 'Bowyer', res: 'wood', skill: 'bowyer' }, { id: 'raftsman', name: 'Raftsman', res: 'wood', skill: 'raftsman' },
    { id: 'quarryman', name: 'Quarryman', res: 'stone', skill: 'two' }, { id: 'stonecutter', name: 'Stonecutter', res: 'stone', skill: 'double' },
    { id: 'mason', name: 'Mason', res: 'stone', skill: 'mason' }, { id: 'sculptor', name: 'Sculptor', res: 'stone', skill: 'quarter' },
    { id: 'engineer', name: 'Engineer', res: 'stone', skill: 'engineer' }, { id: 'limeburner', name: 'Lime burner', res: 'stone', skill: 'two' },
    { id: 'paver', name: 'Paver', res: 'stone', skill: 'mule' }, { id: 'carver', name: 'Carver', res: 'stone', skill: 'foreman' },
    { id: 'sapper', name: 'Sapper', res: 'stone', skill: 'sapper' }, { id: 'surveyor', name: 'Surveyor', res: 'stone', skill: 'surveyor' },
    { id: 'jack', name: 'Jack of all trades', res: 'either', skill: 'two', min: 17, rare: true }
  ];
  const CRAFT = {}; CRAFT_TYPES.forEach(c => (CRAFT[c.id] = c));
  const PRAE = ['Gaius', 'Lucius', 'Marcus', 'Publius', 'Quintus', 'Titus', 'Aulus', 'Gnaeus', 'Servius', 'Decimus', 'Sextus', 'Spurius', 'Manius', 'Numerius', 'Tiberius', 'Vibius'];
  const NOMEN = ['Faber', 'Rusticus', 'Silvanus', 'Petronius', 'Lapidius', 'Saxo', 'Arbor', 'Fabricius', 'Vitruvius', 'Durus', 'Lignarius', 'Ferox', 'Montanus', 'Pollio', 'Tullus', 'Varus', 'Naevius', 'Calvus', 'Rufus', 'Bassus'];
  const resOn = st => !!(st && st.opts && st.opts.resources && st.res);
  // the placement's own random numbers: a hash of the game id (never the game's dice, so the rolls stay the same)
  function rh(st, k) { let h = (st.gid ^ Math.imul((k | 0) + 0x51ED27, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const infl = st => (st.opts.noInflation ? 1 : st.inflation);
  const skillOf = h => (h && h.kind === 'craft' && CRAFT[h.type] ? CRAFT[h.type].skill : null);
  const fights = h => !!(skillOf(h) && SKILLS[skillOf(h)].fights);
  const handName = h => (h.kind === 'craft' ? `${h.name} the ${CRAFT[h.type].name.toLowerCase()}` : 'a worker');
  const free = h => h && h.alive && h.capt == null;
  const handsAt = (st, p, pid) => (resOn(st) ? st.res.hands.filter(h => free(h) && h.loc === p && (pid == null || h.pid === pid)) : []);
  const hasSkill = (st, pid, sk, p) => st.res.hands.some(h => free(h) && h.pid === pid && skillOf(h) === sk && (p == null || h.loc === p));
  const fitsMine = (h, kind) => h.kind === 'worker' || CRAFT[h.type].res === 'either' || CRAFT[h.type].res === kind;
  // (a seat's projection in simultaneous orders has no st.sim: simProj hands it the public sieges as st.simSieges)
  const besieged = (st, p) => !!siegeAt(st, p) || (st.simSieges || []).some(x => x.at === p);
  const cargoN = h => h.cargo.wood + h.cargo.stone;
  const haulCap = h => (skillOf(h) === 'mule' ? MULE : HAUL); // haulCap: 10, a muleteer 25
  const z2 = () => ({ wood: 0, stone: 0 });

  // resPlace: each home gets a wood province and a stone province 3 to 5 steps away; then about 1 more per 5 provinces
  function resPlace(st) {
    const land = {}, homes = st.players.map(p => p.home), isHome = p => homes.includes(p);
    let k = 0;
    for (const h of homes) for (const kind of RES) {
      const ring = P.filter(p => !isHome(p.id) && landDist(h, p.id) >= 3 && landDist(h, p.id) <= 5).map(p => p.id);
      if (ring.some(p => land[p] === kind)) continue; // a neighbour's pick already serves this home
      const open = ring.filter(p => land[p] == null);
      const pickFrom = open.length ? open : ring;
      if (!pickFrom.length) continue;
      land[pickFrom[Math.floor(rh(st, k++) * pickFrom.length)]] = kind;
    }
    const rest = P.filter(p => !isHome(p.id) && land[p.id] == null).map(p => p.id);
    const extra = Math.round((P.length - 2 * homes.length) / EXTRA_PER);
    for (let i = 0; i < extra && rest.length; i++) { const j = Math.floor(rh(st, 100 + i) * rest.length), p = rest.splice(j, 1)[0]; land[p] = rh(st, 200 + i) < 0.5 ? 'wood' : 'stone'; }
    return land;
  }
  // resStart: the option's state; everyone starts with 3 wood and 3 stone, stored at home
  function resStart(st) {
    st.res = { land: resPlace(st), mines: {}, pile: {}, hands: [], capt: [], pool: { round: 0, taken: [] } };
    for (const p of st.players) { p.wood = START_RES; p.stone = START_RES; }
    for (const L of st.leaders) L.loot = z2();
  }
  // ---------- mines ----------
  // mineSlots: a mine holds up to 3 workers or craftsmen (of its own owner, set to mine, of the right trade)
  function miners(st, p) {
    const own = st.own[p], kind = st.res.land[p]; if (own < 0 || !st.res.mines[p]) return [];
    return st.res.hands.filter(h => free(h) && h.pid === own && h.loc === p && h.job === 'mine' && fitsMine(h, kind)).sort((a, b) => a.id - b.id).slice(0, MINE_SLOTS);
  }
  // mineYield: 1 a round per worker, for 1, 2 or 3 workers (a "counts as 2" craftsman counts 2); noWorkers: a mine with
  // no workers gives nothing (Andy, Dec 5, 2026); a surveyor who chose the mine adds 1; a doubler doubles the whole
  // output (two doublers still give x2)
  function mineYield(st, p) {
    const ms = miners(st, p); let n = 0; for (const h of ms) n += skillOf(h) === 'two' ? 2 : 1;
    let y = n + ms.filter(h => skillOf(h) === 'surveyor' && !h.surveyed).length;
    if (ms.some(h => skillOf(h) === 'double')) y *= 2;
    return y;
  }
  function pileAdd(st, p, kind, n) { if (!n) return; const q = st.res.pile[p] || (st.res.pile[p] = z2()); q[kind] += n; }
  function pileTake(st, p, kind, n) { const q = st.res.pile[p]; if (!q) return 0; const t = Math.min(n, q[kind]); q[kind] -= t; if (!q.wood && !q.stone) delete st.res.pile[p]; return t; }
  // mineYield, each round for the mines a Caesar holds (normal game: at his tribute; simultaneous orders: at the start of
  // the round). siegeStops: a besieged province yields nothing. quartermaster: the output goes straight to the store.
  function resProduce(st, pid) {
    const list = [];
    for (const k of Object.keys(st.res.mines)) {
      const p = +k; if (st.own[p] !== pid || besieged(st, p) || !digRound(st)) continue; // yieldEveryOther
      const kind = st.res.land[p], y = mineYield(st, p), qm = miners(st, p).some(h => skillOf(h) === 'quarter');
      if (!y) continue; // noWorkers
      if (qm) st.players[pid][kind] += y; else pileAdd(st, p, kind, y);
      list.push({ at: p, res: kind, n: y, stock: qm });
    }
    const moved = settleHands(st, pid);
    if (list.length || moved.length) {
      fx(st, 'mines', { pid, list, hauls: moved });
      const sum = k => list.filter(x => x.res === k).reduce((a, x) => a + x.n, 0);
      if (list.length) log(st, `⛏️ ${st.players[pid].name}'s mines dig ${[sum('wood') && sum('wood') + ' wood', sum('stone') && sum('stone') + ' stone'].filter(Boolean).join(' and ')}.`, pid);
    }
  }
  // ---------- hauling: unload at your city, load at a pile on land you hold ----------
  const canUnloadAt = (st, pid, p) => st.own[p] === pid && !!st.city[p] && !besieged(st, p);
  // unload, then load: a hauler with cargo at one of your cities (not besieged) unloads it into your store; an empty hauler
  // on land you hold picks up from the pile there (up to his load). abandoned: a pile belongs to whoever holds the province.
  function settleHand(st, h) {
    if (!free(h) || h.job !== 'haul') return null;
    const pid = h.pid, p = h.loc, r = { hand: h.id, pid, at: p };
    if (cargoN(h) && canUnloadAt(st, pid, p)) { r.un = Object.assign({}, h.cargo); st.players[pid].wood += h.cargo.wood; st.players[pid].stone += h.cargo.stone; h.cargo = z2(); }
    if (st.own[p] === pid && st.res.pile[p] && !besieged(st, p)) {
      let room = haulCap(h) - cargoN(h); const ld = z2();
      for (const k of RES) { const t = pileTake(st, p, k, room); h.cargo[k] += t; ld[k] += t; room -= t; }
      if (ld.wood || ld.stone) { r.ld = ld; if (canUnloadAt(st, pid, p)) { r.un = { wood: (r.un ? r.un.wood : 0) + ld.wood, stone: (r.un ? r.un.stone : 0) + ld.stone }; st.players[pid].wood += ld.wood; st.players[pid].stone += ld.stone; h.cargo = z2(); } }
    }
    return r.un || r.ld ? defined(r) : null;
  }
  // wars saved before Dec 5, 2026 may still have loot riding with a legion (the old rule): it unloads at a city as it did
  function lootIn(st, L) {
    if (!L || !L.alive || !L.loot || !(L.loot.wood + L.loot.stone) || !canUnloadAt(st, L.pid, L.loc)) return null;
    const r = { leader: L.id, pid: L.pid, at: L.loc, un: Object.assign({}, L.loot) };
    st.players[L.pid].wood += L.loot.wood; st.players[L.pid].stone += L.loot.stone; L.loot = z2();
    return r;
  }
  function settleHands(st, pid) {
    const out = [];
    for (const h of st.res.hands) if (h.pid === pid || pid == null) { const r = settleHand(st, h); if (r) out.push(r); }
    for (const L of st.leaders) if (L.pid === pid || pid == null) { const r = lootIn(st, L); if (r) out.push(r); }
    return out;
  }
  // ---------- moving a worker or craftsman (haul): no general needed, never into enemy land or armies ----------
  // like a soldier: 1 province (a muleteer 2), any distance along your own roads; raftsman: across one sea to its coast
  function haulReach(st, hid) {
    const h = st.res && st.res.hands[hid], out = new Map(); if (!free(h) || h.moved) return out;
    const pid = h.pid, from = h.loc;
    const ok = q => (st.own[q] === pid || st.own[q] === -1) && !presentPids(st, q).some(x => x !== pid);
    const steps = rough(st, from) ? 1 : skillOf(h) === 'mule' ? 2 : 1;
    let frontier = [{ p: from, path: [] }]; const seen = new Set([from]);
    for (let k = 0; k < steps; k++) {
      const next = [];
      for (const f of frontier) for (const q of P[f.p].adj) { if (seen.has(q) || !ok(q)) continue; seen.add(q); const path = f.path.concat([{ p: q }]); out.set(q, { path, mode: 'land' }); if (!rough(st, q)) next.push({ p: q, path }); }
      frontier = next;
    }
    if (st.city[from] && st.own[from] === pid) {
      const q = [from], s2 = new Set([from]);
      while (q.length) { const a = q.shift(); for (const r of st.roads) { if (r.pid !== pid) continue; const b = r.a === a ? r.b : r.b === a ? r.a : -1; if (b < 0 || s2.has(b) || st.own[b] !== pid) continue; s2.add(b); q.push(b); if (!out.has(b) && ok(b)) out.set(b, { path: roadVia(st, pid, from, b).map(p => ({ p })).concat([{ p: b }]), mode: 'road' }); } }
    }
    if (skillOf(h) === 'raftsman' && P[from].coastal) for (const z of P[from].seas) { if (stormy(st, z)) continue; for (const q of SEA[z].coast) if (q !== from && !out.has(q) && ok(q)) out.set(q, { path: [{ s: z }, { p: q }], mode: 'sea' }); }
    return out;
  }
  function moveHand(st, h, to) {
    const r = haulReach(st, h.id).get(to), from = h.loc;
    h.loc = to; h.moved = true;
    return { from, to, path: r ? r.path : [{ p: to }], mode: r ? r.mode : 'land' };
  }
  // ---------- capture: taking a province with someone else's workers in it ----------
  // foremanFlee: a foreman's Caesar's people there run to the nearest province that Caesar holds with no enemy in it
  function nearestFriendly(st, q, from) {
    const seen = new Set([from]); let ring = [from];
    for (let d = 0; d < 8 && ring.length; d++) {
      const next = []; for (const a of ring) for (const b of P[a].adj) { if (seen.has(b)) continue; seen.add(b); next.push(b); }
      const hit = next.filter(b => st.own[b] === q && !presentPids(st, b).some(x => x !== q)).sort((a, b) => a - b)[0];
      if (hit != null) return hit; ring = next;
    }
    return null;
  }
  // resCapture (conquer calls it): fighters fall, a foreman's people flee, the rest are held for "kill or recruit".
  // cargoDrops: a caught hauler's cargo drops on the pile there. minerLoot (Andy, Dec 5, 2026): the army takes nothing;
  // the pile belongs to whoever holds the province, and his workers there (his own, or captives he recruits) set to
  // haul each load up to 10 (settleHand) and carry it home as a normal haul.
  function resConquer(st, p, by) {
    const R = st.res, list = R.hands.filter(h => free(h) && !h.enl && h.loc === p && h.pid !== by && !atPeace(st, by, h.pid));
    const fled = [], fell = [], caught = [];
    const flee = {}; for (const q of [...new Set(list.map(h => h.pid))]) if (list.some(h => h.pid === q && skillOf(h) === 'foreman')) { const to = nearestFriendly(st, q, p); if (to != null) flee[q] = to; }
    for (const h of list) {
      if (flee[h.pid] != null) { h.loc = flee[h.pid]; h.moved = true; fled.push(h.id); continue; }
      if (fights(h)) { h.alive = false; dropCargo(st, h); fell.push(h.id); continue; } // fighter: falls fighting
      h.capt = by; dropCargo(st, h); caught.push(h.id);
    }
    const pile = Object.assign(z2(), R.pile[p] || {});
    if (caught.length) { const c = R.capt.find(x => x.by === by && x.at === p); if (c) c.ids.push(...caught); else R.capt.push({ by, at: p, ids: caught }); }
    if (!caught.length && !fled.length && !fell.length && !pile.wood && !pile.stone) return;
    fx(st, 'resCapture', { by, at: p, caught: caught.length, fled: fled.length, fell: fell.length, to: fled.length ? R.hands[fled[0]].loc : undefined, pile });
    const bits = [caught.length && `${caught.length} worker${caught.length > 1 ? 's' : ''} caught`, fled.length && `${fled.length} fled with their foreman`, fell.length && `${fell.length} craftsm${fell.length > 1 ? 'en' : 'an'} fell fighting`, (pile.wood || pile.stone) && `${pile.wood} wood and ${pile.stone} stone on the pile for workers to carry off`].filter(Boolean);
    log(st, `⛓️ In ${P[p].name}: ${bits.join('; ')}.`, by);
  }
  // cityShare (Andy, Dec 5, 2026: "maybe just a share of the resources"): the store is empire-wide, so the captor of a
  // city takes, of wood and of stone, the loser's store divided by the cities he had before the capture, rounded down
  // (his only city: the whole store). conquer() has already handed province p over, so p counts as one more.
  function cityShare(st, p, was, by) {
    const V = st.players[was], C = st.players[by], n = 1 + P.filter(x => st.own[x.id] === was && st.city[x.id]).length, got = z2();
    for (const k of RES) { got[k] = Math.floor(V[k] / n); V[k] -= got[k]; C[k] += got[k]; }
    if (!got.wood && !got.stone) return;
    fx(st, 'cityShare', { by, from: was, at: p, cities: n, wood: got.wood, stone: got.stone });
    log(st, `📦 ${C.name} takes ${goodsText(goods(got))} from ${V.name}'s store with the city of ${P[p].name} (1 of ${V.name}'s ${n} cit${n > 1 ? 'ies' : 'y'}).`, by, true);
  }
  function dropCargo(st, h) { for (const k of RES) if (h.cargo[k]) { pileAdd(st, h.loc, k, h.cargo[k]); h.cargo[k] = 0; } }
  const captivesOf = (st, by) => (resOn(st) ? st.res.capt.filter(c => c.by === by) : []);
  const recruitCost = st => RBASE.recruit * infl(st);
  // recruit / kill: the captor pays 5 a head (times inflation) to bring them in, or kills them for free; recruiting stops
  // when the talents run out (the rest are killed). A killed hauler's cargo drops on the pile there.
  function resCaptives(st, by, at, recruit) {
    const R = st.res, list = R.capt.filter(c => c.by === by && (at == null || c.at === at)); let rec = 0, kil = 0;
    for (const c of list) {
      for (const id of c.ids) {
        const h = R.hands[id]; if (!h || !h.alive || h.capt !== by) continue;
        delete h.capt;
        if (recruit && st.players[by].gold >= recruitCost(st)) { st.players[by].gold -= recruitCost(st); h.pid = by; h.moved = true; rec++; settleHand(st, h); } // minerLoot: a recruited hauler loads from the pile there at once
        else { h.alive = false; dropCargo(st, h); kil++; }
      }
      R.capt = R.capt.filter(x => x !== c);
      fx(st, 'captives', { by, at: c.at, recruited: rec, killed: kil, cost: rec * recruitCost(st) });
    }
    if (rec + kil) log(st, `${st.players[by].name} ${rec ? `recruits ${rec} captured worker${rec > 1 ? 's' : ''} (${rec * recruitCost(st)} talents)` : ''}${rec && kil ? ' and ' : ''}${kil ? `kills ${kil}` : ''}.`, by);
  }
  // fighter: a foreman, an engineer or a bowyer fights like 1 infantry: he joins a battle in his province as an infantry
  // unit (enlist) and, when the battles are over, steps out again if his side still has infantry there (else he fell)
  function enlist(st, p, sides) { for (const h of st.res.hands) if (free(h) && !h.enl && h.loc === p && fights(h) && sides.includes(h.pid)) { addUnits(st, p, h.pid, { i: 1, c: 0, k: 0 }, true); h.enl = true; } }
  function discharge(st) {
    for (const h of st.res.hands) {
      if (!h.enl) continue; delete h.enl;
      if (!h.alive) continue;
      if (units(st, h.loc, h.pid).i >= 1) takeUnits(st, h.loc, h.pid, { i: 1, c: 0, k: 0 });
      else { h.alive = false; dropCargo(st, h); log(st, `${st.players[h.pid].name}'s ${CRAFT[h.type].name.toLowerCase()} ${h.name} fell in the battle for ${P[h.loc].name}.`, h.pid); }
    }
  }
  const moveEnlisted = (st, pid, from, to) => { for (const h of st.res.hands) if (h.enl && h.alive && h.pid === pid && h.loc === from) h.loc = to; };
  // siegeBonus: an engineer or a sapper with the attackers gives them +1 in a siege
  const siegeBonus = (st, p, q) => (resOn(st) && st.res.hands.some(h => free(h) && h.pid === q && h.loc === p && (skillOf(h) === 'engineer' || skillOf(h) === 'sapper')) ? 1 : 0);
  // resInherit: a captured Caesar's workers, craftsmen, store and captives go to the captor; his own captives go free
  function resInherit(st, pid, by) {
    const R = st.res, V = st.players[pid], C = st.players[by];
    C.wood += V.wood; C.stone += V.stone; V.wood = 0; V.stone = 0;
    for (const L of st.leaders) if (L.pid === pid && L.kind === 'caesar' && L.loot && (L.loot.wood || L.loot.stone)) { for (const k of RES) pileAdd(st, L.loc, k, L.loot[k]); L.loot = z2(); } // his own loot drops
    for (const h of R.hands) { if (!h.alive) continue; if (h.capt === pid) delete h.capt; if (h.pid === pid) { h.pid = by; if (h.capt === by) delete h.capt; } }
    R.capt = R.capt.filter(c => c.by !== pid);
    for (const c of R.capt) c.ids = c.ids.filter(id => R.hands[id].capt === c.by);
    R.capt = R.capt.filter(c => c.ids.length);
  }
  // ---------- prices: resources are never required ----------
  // resPrice: without resources galleys, catapults and cities cost x2; each wood (galley), stone (catapult) or either (city)
  // spent lowers the price (times inflation); resFloor: never below half the base; cityBoth: a city goes below its base
  // price only with at least 1 wood and 1 stone; shipwright and mason: one more of their resource counts for free
  // woodWall / stoneWall (Andy, Dec 5, 2026: "You can build wooden or stone walls"): the wooden wall ('fort') spends wood
  // and is priced like a galley; the stone wall ('fortS') spends stone and is priced like a catapult
  function unitPrice(st, pid, item, uw, us) {
    const base = (BASE[item] || RBASE[item]) * infl(st), full = base * 2, floor = Math.ceil(base / 2), D = RES_ITEMS[item], m = infl(st);
    if (item === 'galley') { const eff = uw + (uw && hasSkill(st, pid, 'shipwright') ? 1 : 0); return Math.max(floor, full - D.wood * m * eff); }
    // wallTypes (default, flagged): x2 with none of the recipe, half the base with all of it, in between with part of it
    if (WALL_BASE[item]) { const wb = WALL_BASE[item] * m, need = (D.wood | 0) + (D.stone | 0), got = Math.min(uw, D.wood | 0) + Math.min(us, D.stone | 0); return Math.round(wb * 2 - (wb * 2 - Math.ceil(wb / 2)) * got / need); }
    if (item === 'k') return Math.max(floor, full - D.stone * m * us);
    const eff = uw + us + (us && hasSkill(st, pid, 'mason') ? 1 : 0); let p = full - D.wood * m * eff;
    if (!(uw >= 1 && us >= 1)) p = Math.max(p, base);
    return Math.max(floor, p);
  }
  // what a purchase costs and which resources it uses: a.wood and a.stone are the most the buyer will spend; the engine
  // spends only what lowers the price (the cheapest way, then the fewest resources, then the one you have more of)
  function resUse(st, pid, a) {
    const item = a.item, n = a.n == null ? 1 : a.n, me = st.players[pid];
    if (item === 'worker') return { cost: RBASE.worker * infl(st) * n, wood: 0, stone: 0 };
    if (item === 'mine') { const c = RBASE.mine * infl(st); return { cost: hasSkill(st, pid, 'engineer', a.at) ? Math.ceil(c / 2) : c, wood: 0, stone: 0 }; }
    if (!RES_ITEMS[item]) return { cost: price(st, item) * n, wood: 0, stone: 0 };
    let W = Math.max(0, Math.min(a.wood | 0, me.wood)), S2 = Math.max(0, Math.min(a.stone | 0, me.stone)), cost = 0, uwT = 0, usT = 0;
    if (!RES_ITEMS[item].wood) W = 0; if (!RES_ITEMS[item].stone) S2 = 0;
    for (let i = 0; i < n; i++) {
      let best = null;
      for (let uw = 0; uw <= Math.min(W, 12); uw++) for (let us = 0; us <= Math.min(S2, 12); us++) {
        const pr = unitPrice(st, pid, item, uw, us), key = [pr, uw + us, (W - uw >= S2 - us ? 0 : 1)];
        if (!best || key[0] < best.k[0] || (key[0] === best.k[0] && (key[1] < best.k[1] || (key[1] === best.k[1] && key[2] < best.k[2])))) best = { k: key, uw, us, pr };
      }
      cost += best.pr; uwT += best.uw; usT += best.us; W -= best.uw; S2 -= best.us;
    }
    return { cost, wood: uwT, stone: usT };
  }
  // the most a buyer could usefully spend (all he has): the UI's live price and the bots
  const resBest = (st, pid, item, n, at) => resUse(st, pid, { item, n, at, wood: 99, stone: 99 });
  // ---------- craftsmen: individuals with a Roman name and one skill, from a pool each round ----------
  // craftPool: about 2 wood and 2 stone types each round, and the Jack of all trades about 1 round in 20 (a hash of the
  // game id and the round: the same for everyone, never the dice); a craftsman hired is gone until the next round
  function craftMarket(st) {
    if (!resOn(st)) return [];
    const out = [], r = st.round; let k = 0;
    for (const res of RES) {
      const types = CRAFT_TYPES.filter(c => c.res === res), x = rh(st, r * 1009 + (res === 'wood' ? 1 : 2)), n = x < 0.15 ? 1 : x > 0.85 ? 3 : 2, used = [];
      for (let g = 0; used.length < n && g < 40; g++) { const t = types[Math.floor(rh(st, r * 1009 + 10 + k++) * types.length)]; if (!used.includes(t)) used.push(t); }
      out.push(...used);
    }
    if (rh(st, r * 1009 + 7) < 0.05) out.push(CRAFT.jack);
    const taken = st.res.pool.round === r ? st.res.pool.taken : [];
    return out.map((t, i) => ({ id: `r${r}c${i}`, type: t.id, name: PRAE[Math.floor(rh(st, r * 1009 + 60 + i) * PRAE.length)] + ' ' + NOMEN[Math.floor(rh(st, r * 1009 + 80 + i) * NOMEN.length)] })).filter(c => !taken.includes(c.id));
  }
  // craftBid: the minimum bid (times inflation), by the strength of his skill
  const craftMin = (st, c) => Math.round((CRAFT[c.type].min || SKILLS[CRAFT[c.type].skill].min) * infl(st));
  function addHand(st, pid, loc, kind, extra) { const h = Object.assign({ id: st.res.hands.length, pid, loc, kind, job: 'mine', cargo: z2(), moved: true, alive: true }, extra || {}); st.res.hands.push(h); return h; }
  // craftHire: the craftsman joins at your home
  function hireCraft(st, pid, c, cost) {
    const me = st.players[pid]; me.gold -= cost;
    const h = addHand(st, pid, me.home, 'craft', { type: c.type, name: c.name });
    if (st.res.pool.round !== st.round) st.res.pool = { round: st.round, taken: [] };
    st.res.pool.taken.push(c.id);
    fx(st, 'craft', { pid, at: me.home, hand: h.id, type: c.type, name: c.name, cost });
    log(st, `🛠️ ${me.name} hires ${c.name}, a ${CRAFT[c.type].name.toLowerCase()} (${SKILLS[CRAFT[c.type].skill].name.toLowerCase()}), for ${cost} talents.`, pid);
    return h;
  }
  // sealed bids for craftsmen (simultaneous orders): the best bid takes each, ties by token order, the others pay nothing
  function craftBids(st) {
    const S = st.sim;
    for (const c of craftMarket(st)) {
      const bids = tokenOrder(st).filter(q => S.priv[q] && S.priv[q].cbids && S.priv[q].cbids[c.id] != null).map(q => ({ pid: q, gold: S.priv[q].cbids[c.id] }));
      if (!bids.length) continue;
      bids.sort((x, y) => y.gold - x.gold || rankOf(st, x.pid) - rankOf(st, y.pid));
      const won = bids.find(b => st.players[b.pid].gold >= b.gold && ownsHome(st, b.pid));
      fx(st, 'cbids', { id: c.id, name: c.name, type: c.type, bids: bids.map(b => ({ pid: b.pid, gold: b.gold })), winner: won ? won.pid : undefined });
      if (won) hireCraft(st, won.pid, c, won.gold);
    }
  }
  // surveyor (pick one): he surveys the province he stands in (yours or unclaimed, no resource yet), once a round;
  // after his first survey he works a mine like any stone craftsman, without the +1.
  // surveyRoll (Andy, Dec 5, 2026: "Not finding resources increases the likelihood of finding them next time and then
  // resets"): a roll of the game's dice, 2 in 6 to start, +1 in 6 for each failure in a row, back to 2 in 6 after a find
  const surveyChance = h => Math.min(SURVEY.of, SURVEY.start + SURVEY.step * ((h && h.fails) | 0));
  function surveyRoll(st, h) {
    const need = surveyChance(h), roll = need >= SURVEY.of ? 0 : d6(st), found = need >= SURVEY.of || roll <= need;
    h.surveyed = true; h.svyR = st.round;
    // surveyKind: wood or stone, half and half, by a second roll (1 to 3 wood, 4 to 6 stone)
    if (found) { const kr = d6(st), kind = kr <= 3 ? 'wood' : 'stone'; st.res.land[h.loc] = kind; h.fails = 0; return { found, kind, roll, need, kr }; }
    h.fails = (h.fails | 0) + 1;
    return { found, roll, need, next: surveyChance(h) };
  }
  function canSurvey(st, pid, hid) {
    const h = st.res.hands[hid]; if (!free(h) || h.pid !== pid || skillOf(h) !== 'surveyor') return 'Pick one of your surveyors.';
    if (h.svyR === st.round) return 'He has surveyed this round already.';
    if (st.res.land[h.loc]) return `${P[h.loc].name} already has ${st.res.land[h.loc]}.`;
    if (st.own[h.loc] !== pid && st.own[h.loc] !== -1) return 'Survey your own or unclaimed land.';
    return null;
  }
  // ---------- legal actions (normal game) ----------
  function resCheck(st, pid, a) {
    const R = st.res;
    if (a.t === 'wmove') { if (st.step !== 'move') return 'Workers move while you march.'; const h = R.hands[a.hand]; if (!free(h) || h.pid !== pid) return 'Pick one of your workers.'; if (h.moved) return 'That worker already moved this turn.'; return haulReach(st, a.hand).has(a.to) ? null : 'That worker can\'t get there this turn (only your own or unclaimed land with no enemy in it).'; }
    if (a.t === 'job') { if (st.step !== 'move' && st.step !== 'buy') return 'Set jobs while you march or buy.'; const h = R.hands[a.hand]; if (!free(h) || h.pid !== pid) return 'Pick one of your workers.'; return a.job === 'mine' || a.job === 'haul' ? null : 'Mine or haul.'; }
    if (a.t === 'survey') { if (st.step !== 'move' && st.step !== 'buy') return 'Survey while you march or buy.'; return canSurvey(st, pid, a.hand); }
    if (a.t === 'captives') { const c = R.capt.filter(x => x.by === pid && (a.at == null || x.at === a.at)); if (!c.length) return 'No captured workers to decide about.'; return typeof a.recruit === 'boolean' ? null : 'Kill them or recruit them.'; }
    if (a.t === 'craft') {
      if (st.step !== 'buy') return 'Craftsmen are hired when you buy.';
      if (!ownsHome(st, pid)) return 'You must hold your home province to buy.';
      const c = craftMarket(st).find(x => x.id === a.id); if (!c) return 'That craftsman is not for hire this round.';
      return st.players[pid].gold >= craftMin(st, c) ? null : 'Not enough talents.';
    }
    return undefined;
  }
  // the buy step's extra checks with resources on (workers, mines, and what a purchase costs)
  function resBuyCheck(st, pid, a, n) {
    for (const k of RES) if (a[k] != null && !(Number.isInteger(a[k]) && a[k] >= 0)) return 'Bad numbers.';
    if (a.item === 'mine') {
      if (!P[a.at] || st.own[a.at] !== pid) return 'Build a mine on resource land you hold.';
      if (!st.res.land[a.at]) return `${P[a.at].name} has no wood or stone.`;
      if (st.res.mines[a.at]) return `${P[a.at].name} has a mine already.`;
    }
    const c = resUse(st, pid, Object.assign({}, a, { n })).cost;
    if (st.players[pid].gold < c) return n > 1 ? `Not enough talents for ${n}.` : 'Not enough talents.';
    return null;
  }
  // ---------- doing it (normal game) ----------
  function resApply(st, pid, a) {
    const R = st.res, me = st.players[pid];
    if (a.t === 'wmove') {
      const h = R.hands[a.hand], m = moveHand(st, h, a.to), s = settleHand(st, h);
      fx(st, 'haul', defined(Object.assign({ pid, hand: h.id, hk: h.kind, cargo: Object.assign({}, h.cargo), un: s && s.un, ld: s && s.ld }, m)));
      log(st, `${me.name}'s ${h.kind === 'craft' ? CRAFT[h.type].name.toLowerCase() : 'worker'} goes to ${P[a.to].name}${s && s.un ? ` and unloads ${goodsText(goods(s.un))}` : ''}${s && s.ld && !s.un ? ` and loads ${goodsText(goods(s.ld))}` : ''}.`, pid);
      return;
    }
    if (a.t === 'job') { const h = R.hands[a.hand]; h.job = a.job; const s = settleHand(st, h); fx(st, 'job', defined({ pid, hand: h.id, job: a.job, at: h.loc, un: s && s.un, ld: s && s.ld })); return; }
    if (a.t === 'survey') {
      const h = R.hands[a.hand], r = surveyRoll(st, h);
      fx(st, 'survey', defined({ pid, hand: h.id, at: h.loc, found: r.found, res: r.kind, roll: r.roll, need: r.need, next: r.next }));
      log(st, r.found ? `🧭 ${me.name}'s surveyor ${h.name} finds ${r.kind} in ${P[h.loc].name}${r.roll ? ` (rolled ${r.roll}, needed ${r.need} or less)` : ''}.` : `🧭 ${me.name}'s surveyor ${h.name} finds nothing in ${P[h.loc].name} (rolled ${r.roll}, needed ${r.need} or less). Next time: ${r.next} in ${SURVEY.of}.`, pid, r.found);
      return;
    }
    if (a.t === 'captives') { resCaptives(st, pid, a.at, a.recruit); return; }
    if (a.t === 'craft') { const c = craftMarket(st).find(x => x.id === a.id); hireCraft(st, pid, c, craftMin(st, c)); }
  }
  // ---------- trade: wood, stone and talents in deals ----------
  const GOODS = ['gold', 'wood', 'stone'];
  const goods = g => { const o = {}; for (const k of GOODS) o[k] = (g && g[k]) | 0; return o; };
  const goodsText = g => GOODS.filter(k => g[k]).map(k => `${g[k]} ${k === 'gold' ? 'talents' : k}`).join(' and ') || 'nothing';
  function tradeCheck(st, pid, a) {
    if (!resOn(st)) return 'Unknown offer.';
    for (const g of [a.give, a.get]) for (const k of GOODS) { const v = (g || {})[k]; if (v != null && !(Number.isInteger(v) && v >= 0 && v <= 999)) return 'Bad numbers.'; }
    const give = goods(a.give), get = goods(a.get);
    if (!GOODS.some(k => give[k]) || !GOODS.some(k => get[k])) return 'A trade gives something and asks something back.';
    for (const k of GOODS) if (give[k] > st.players[pid][k]) return `You don't have ${give[k]} ${k === 'gold' ? 'talents' : k}.`;
    return null;
  }
  function tradeDone(st, o, yes) {
    const F = st.players[o.from], T = st.players[o.to], give = goods(o.give), get = goods(o.get);
    const ok = GOODS.every(k => F[k] >= give[k] && T[k] >= get[k]);
    if (yes && ok) { for (const k of GOODS) { F[k] -= give[k]; T[k] += give[k]; T[k] -= get[k]; F[k] += get[k]; } log(st, `🤝 ${T.name} trades ${goodsText(get)} for ${F.name}'s ${goodsText(give)}.`, o.to, true); }
    else log(st, yes ? `The trade between ${F.name} and ${T.name} fell through: someone no longer has the goods.` : `${T.name} turns down ${F.name}'s trade.`, o.to);
    fx(st, 'deal', { from: o.from, to: o.to, trade: true, yes: !!(yes && ok) });
  }
  // what goods are worth to a bot (a wood or a stone saves about 10 to 15 talents on a purchase)
  const GOOD_VAL = { gold: 1, wood: 8, stone: 10 };
  const goodsVal = g => GOODS.reduce((s, k) => s + goods(g)[k] * GOOD_VAL[k], 0);
  const botTrade = (st, o) => st.players[o.to].gold >= goods(o.get).gold && GOODS.every(k => st.players[o.to][k] >= goods(o.get)[k]) && goodsVal(o.give) >= goodsVal(o.get) * (1.05 + 0.3 * whim(st, o.to, o.from * 13 + 77));
  // ---------- bots (public information only, never the dice) ----------
  // the price a bot would pay, spending its wood and stone (botBuy reads prices through this when resources are on)
  const botCost = (st, pid, item) => resBest(st, pid, item, 1).cost;
  const botUse = (st, pid, a) => { if (!resOn(st) || !a || a.t !== 'buy' || !RES_ITEMS[a.item]) return a; const u = resBest(st, pid, a.item, a.n || 1, a.at); return u.wood || u.stone ? Object.assign({}, a, u.wood ? { wood: u.wood } : {}, u.stone ? { stone: u.stone } : {}) : a; };
  function botResBuy(st, pid, per) {
    const R = st.res, me = st.players[pid], gold = me.gold, home = me.home, rich = me.wood + me.stone > 40 ? 2 : 1;
    // spend a full store: a cheap city (the Builder most), or a catapult at its floor (by the personality's taste for them)
    if (me.wood >= 3 && me.stone >= 2) { const spot = P.filter(p => st.own[p.id] === pid && !st.city[p.id] && threatTo(st, p.id, pid) < 1).sort((a, b) => b.value - a.value || a.id - b.id)[0]; if (spot && gold >= botCost(st, pid, 'city') + 10 && whim(st, pid, 900 + st.round) < 0.35 * per.city * rich) return { t: 'buy', item: 'city', at: spot.id }; }
    if (me.stone >= 4 && per.buy.k > 0 && gold >= botCost(st, pid, 'k') + 10 && whim(st, pid, 910 + st.round) < (me.stone > 20 ? 0.3 : 0.12) * per.buy.k * rich) return { t: 'buy', item: 'k' };
    // a store full of wood: one more galley at its floor price, now and then (a galley needs a sea next to home)
    if (me.wood > 20 && gold >= botCost(st, pid, 'galley') + 20 && st.galleys.filter(g => g.alive && g.pid === pid).length < 2 + Math.round(per.galley) && whim(st, pid, 940 + st.round) < 0.3) { const z = P[home].seas.find(s2 => isLegal(st, pid, { t: 'buy', item: 'galley', at: s2, wood: 4 })); if (z != null) return { t: 'buy', item: 'galley', at: z }; }
    // walls with spare wood and stone (Andy, Dec 5, 2026): a wooden wall where a city has none, a stone wall where it has
    // none of stone; the most threatened city first, by the personality's taste for walls
    { const byThreat = (a, b) => threatTo(st, b.id, pid) - threatTo(st, a.id, pid) || b.value - a.value || a.id - b.id, taste = rich > 1 ? 1 : Math.min(0.9, 0.3 * per.fort);
      const deep = deepOn(st) ? wallSpots(st, pid, per, true) : null; // deeper sieges: one more wall, up to 3, never under siege
      if (deep) { // wallTypes (Dec 6, 2026): the wall its store makes: a palisade from wood (the less-spent one), a stone wall, or a rampart from one of each
        const kind = me.wood >= 2 && me.wood >= me.stone ? 'fort' : me.stone >= 2 ? 'fortS' : me.wood >= 1 && me.stone >= 1 ? 'fortR' : null;
        if (kind && deep[0] && gold >= botCost(st, pid, kind) + 10 && whim(st, pid, 930 + st.round) < taste && isLegal(st, pid, botUse(st, pid, { t: 'buy', item: kind, at: deep[0].id }))) return { t: 'buy', item: kind, at: deep[0].id };
      } else {
      if (me.stone >= 4 && gold >= botCost(st, pid, 'fortS') + 10 && whim(st, pid, 930 + st.round) < taste) { const spot = P.filter(p => st.own[p.id] === pid && st.city[p.id] && (st.fort[p.id] | 0) < 2).sort(byThreat)[0]; if (spot) return { t: 'buy', item: 'fortS', at: spot.id }; }
      if (me.wood >= 4 && gold >= botCost(st, pid, 'fort') + 10 && whim(st, pid, 920 + st.round) < taste) { const spot = P.filter(p => st.own[p.id] === pid && st.city[p.id] && !st.fort[p.id]).sort(byThreat)[0]; if (spot) return { t: 'buy', item: 'fort', at: spot.id }; } } }
    if (rich > 1) return null; // a full store: no more mines or workers for now
    const mine = Object.keys(R.mines).filter(k => st.own[k] === pid).length;
    const sites = P.filter(p => st.own[p.id] === pid && R.land[p.id] && !R.mines[p.id] && threatTo(st, p.id, pid) < 1).sort((a, b) => landDist(home, a.id) - landDist(home, b.id) || a.id - b.id);
    const want = 2 + (per.city > 1.5 || per.fort > 1.5 ? 2 : per.city >= 1 ? 1 : 0);
    const mc = sites.length ? resUse(st, pid, { item: 'mine', at: sites[0].id }).cost : 0;
    if (sites.length && mine < want && gold >= mc + 15 && whim(st, pid, 700 + st.round) < 0.7) return { t: 'buy', item: 'mine', at: sites[0].id };
    const hands = R.hands.filter(h => free(h) && h.pid === pid).length, wantH = mine * (per.city > 1.5 ? 4 : 3), wc = RBASE.worker * infl(st);
    if (hands < wantH && gold >= wc + 12) { const n = Math.max(1, Math.min(wantH - hands, 3, Math.floor((gold - 12) / wc))); return n > 1 ? { t: 'buy', item: 'worker', n } : { t: 'buy', item: 'worker' }; }
    const kinds = new Set(Object.keys(R.mines).filter(k => st.own[k] === pid).map(k => R.land[k]));
    const crafts = R.hands.filter(h => free(h) && h.pid === pid && h.kind === 'craft').length;
    if (crafts >= Math.ceil(mine / 2)) return null; // about one craftsman for every two mines
    for (const c of craftMarket(st)) {
      const T = CRAFT[c.type], min = craftMin(st, c);
      if (gold < min + 30 || !(T.res === 'either' || kinds.has(T.res)) || fights({ kind: 'craft', type: c.type }) && per.guard < 1) continue;
      if (whim(st, pid, 800 + st.round * 7 + c.id.length + CRAFT_TYPES.indexOf(T)) < 0.1 * (per.city + per.fort)) return { t: 'craft', id: c.id };
    }
    return null;
  }
  // the bots' workers: miners walk to a mine of their trade with room, haulers carry the piles home
  function botHands(st, pid) {
    const R = st.res, mineList = Object.keys(R.mines).map(Number).filter(p => st.own[p] === pid);
    const room = p => MINE_SLOTS - miners(st, p).length;
    const cities = P.filter(p => canUnloadAt(st, pid, p.id)).map(p => p.id);
    const mine = R.hands.filter(h => free(h) && h.pid === pid);
    const toward = (h, targets) => {
      if (!targets.length || targets.includes(h.loc)) return null;
      const d = q => Math.min(...targets.map(t => landDist(q, t))), here = d(h.loc); let best = null, bd = here;
      for (const [q] of haulReach(st, h.id)) { const dq = d(q); if (dq < bd || (dq === bd && best != null && q < best)) { bd = dq; best = q; } }
      return best != null && bd < here ? { t: 'wmove', hand: h.id, to: best } : null;
    };
    const haulers = mine.filter(h => h.job === 'haul');
    for (const h of mine) {
      if (h.job === 'mine') {
        if (miners(st, h.loc).includes(h)) continue;
        // minerLoot: a worker standing on a pile I hold, with no hauler there, carries it off
        if (st.own[h.loc] === pid && !besieged(st, h.loc) && R.pile[h.loc] && R.pile[h.loc].wood + R.pile[h.loc].stone >= 3 && !haulers.some(x => x.loc === h.loc)) return { t: 'job', hand: h.id, job: 'haul' };
        const fit = mineList.filter(p => fitsMine(h, R.land[p]) && (room(p) > 0));
        if (!fit.length || (haulers.length < Math.ceil(mineList.length / 2) && h.kind === 'worker')) return { t: 'job', hand: h.id, job: 'haul' };
        if (h.moved) continue;
        const a = toward(h, fit); if (a) return a;
      } else {
        const onPile = st.own[h.loc] === pid && R.pile[h.loc] && R.pile[h.loc].wood + R.pile[h.loc].stone >= 3; // minerLoot: he stays a hauler while there is a pile to carry (never back and forth)
        if (!onPile && haulers.length > mineList.length + 1 && mineList.some(p => room(p) > 0 && fitsMine(h, R.land[p])) && !cargoN(h)) return { t: 'job', hand: h.id, job: 'mine' };
        if (h.moved) continue;
        let a = null;
        if (cargoN(h)) a = toward(h, cities);
        else { const piles = Object.keys(R.pile).map(Number).filter(p => st.own[p] === pid && R.pile[p].wood + R.pile[p].stone >= 3); a = toward(h, piles.length ? piles : mineList); }
        if (a) return a;
      }
    }
    return null;
  }
  // kill: captives not decided by the end of the captor's turn are killed (the default); everyone's workers rest
  function resTurnEnd(st) { if (captivesOf(st, st.turn).length) resCaptives(st, st.turn, null, false); for (const h of st.res.hands) h.moved = false; }
  // kill or recruit, by the treasury
  const botRecruit = (st, pid) => { const n = captivesOf(st, pid).reduce((s, c) => s + c.ids.length, 0); return st.players[pid].gold >= n * recruitCost(st) + 20; };
  // ---------- simultaneous orders: hauls go in the secret orders and move with the marches ----------
  // haulAmbush: a hauler passing through contested land takes one roll there (4+ hits): hit, he and his cargo are lost
  // (the cargo drops on the pile there); a worker never fights, so he always passes on
  function resHaulMove(st) {
    const S = st.sim, list = S.hauls || []; S.hauls = [];
    const out = [];
    for (const o of list) {
      const h = st.res.hands[o.hand]; if (!free(h) || h.pid !== o.pid || h.loc !== o.from) continue;
      let hit = null;
      for (const M of o.via || []) {
        if (!contested(st, M, h.pid)) continue; const sh = ambusher(st, M, h.pid); if (!sh) continue;
        const roll = d6(st); if (roll >= HIT.i) { hit = { at: M, by: sh.pid, roll }; break; }
        out.push({ pid: h.pid, hand: h.id, miss: { at: M, by: sh.pid, roll } });
      }
      if (hit) { h.loc = hit.at; h.alive = false; dropCargo(st, h); out.push({ pid: h.pid, hand: h.id, from: o.from, to: hit.at, path: o.path.slice(0, o.via.indexOf(hit.at) + 1), hit }); log(st, `🏹 ${st.players[hit.by].name} cuts down ${st.players[h.pid].name}'s hauler on the road through ${P[hit.at].name}.`, hit.by, true); continue; }
      h.loc = o.to; h.moved = true; out.push({ pid: h.pid, hand: h.id, from: o.from, to: o.to, path: o.path });
    }
    if (out.length) fx(st, 'hauls', { list: out });
    return false;
  }
  // kill or recruit in simultaneous orders: a secret choice, made together after the battles
  function resCaptWait(st) {
    const who = tokenOrder(st).filter(q => captivesOf(st, q).length);
    if (!who.length) return false;
    st.sim.wait = { kind: 'captive', who, list: st.res.capt.map(c => ({ by: c.by, at: c.at, n: c.ids.length })) };
    fx(st, 'phase', { step: 'captives', round: st.round });
    return true;
  }

  // ===================== The Olympics (Andy, Dec 7, 2026; DESIGN.md "The Olympics") =====================
  /* An option (opts.olympics; the setup screen has it on by default, a game without the key has it off, so old saves and
   * the sims are unchanged). At the start of year 4, and every 4 years after (rounds 13, 29, 45...), before anything
   * else in the round, the game stops for the Games. Named steps (st.step), each with its own action:
   *   olyEnter (secret): every Caesar sends troops and generals from anywhere on his map, or skips, and pays an entry
   *     fee for each event he enters when the entries are revealed (olyFee). Everyone sent is lost, generals too
   *     (olyGone, olyBack); the troops a sent general leaves behind join another general there or go back to the
   *     nearest city (olyLeft); a general's level lifts the scores of his province's events (olyLevel) (Andy, Dec 7, later).
   *   olyScore (secret): each entrant plays his events (the screen, olympics.js) and sends one throw per event (olyTries;
   *     extra units of the type lift it: olyExtra); bots send { auto: true } and their throws are drawn from the game's
   *     dice when the scores are revealed (olyBotScore).
   *   olyReveal: every score at once, then the event medals and their prizes (olyPrize).
   *   olyMedals: the medal table (gold 3, silver 2, bronze 1); the top 3 overall get prize bundles drawn from the dice.
   *   olyPick: 1st picks a bundle, then 2nd, then 3rd. Then the round goes on as usual.
   * Secrets live in st.oly.priv[pid]; LRHelp.view hides the others'. Bots enter from public information only.
   * Around them (Andy, Dec 7, 2026, later): a countdown from 3 rounds before, with the prizes drawn and shown then
   * (olyCountdown, olyPrizesAhead); an Olympic truce, a ceasefire between every pair of Caesars from the round before the
   * Games to the round after (olyTruce), which lifts every siege when it begins (olyLift); no negotiations of any kind
   * while the Games are on (olyNoDeals); and a results summary when they end (olyResults). */
  const OLY_RULES = ['olyWhen', 'olyOption', 'olyEnter', 'olySkip', 'olyGone', 'olyTries', 'olyScore', 'olyBotScore', 'olyReveal', 'olyMedalCount', 'olyTies', 'olyPrize', 'olyMedals', 'olyPoints', 'olyBundles', 'olyPick', 'olyHome', 'olyBack', 'olyNoDeals', 'olyLift', 'olyTruce', 'olyCountdown', 'olyPrizesAhead', 'olyResults', 'olyTableTies', 'olyFee', 'olyLevel', 'olyPrecision', 'olyLeft', 'olyExtra'];
  const OLY_STEPS = ['olyEnter', 'olyScore', 'olyReveal', 'olyMedals', 'olyPick'];
  const OLY_ACTS = ['olyEnter', 'olyScore', 'olyReveal', 'olyMedals', 'olyPick'];
  const OLY_EVENTS = ['i', 'c', 'k', 'g']; // the order they are played and shown
  // hi: a higher score is better; min..max: what a try can score (the engine rounds to the hundredth: olyPrecision)
  const OLY_EV = {
    i: { key: 'i', name: 'Javelin', troop: 'infantry', unit: 'm', hi: true, min: 0, max: 100 },
    c: { key: 'c', name: 'Chariot race', troop: 'cavalry', unit: 's', hi: false, min: 5, max: 60 },
    k: { key: 'k', name: 'Target shoot', troop: 'catapults', unit: 'm from the bullseye', hi: false, min: 0, max: 99 },
    g: { key: 'g', name: 'Archery', troop: 'generals', unit: 'points', hi: true, min: 0, max: 30 }
  };
  const OLY_EVERY = 4, OLY_FIRST = 4;                 // olyWhen: year 4, then every 4 years (default, flagged)
  const OLY_AHEAD = 3;                                 // olyCountdown: from 3 rounds before the Games (default, flagged)
  // olyNoDeals (Andy, Dec 7, 2026): every kind of negotiation waits while the Games are on (the truce rounds allow them)
  const OLY_DEALS = ['table', 'untable', 'take', 'propose', 'answer', 'offer', 'unoffer', 'reply'];
  const OLY_MEDAL_PTS = [3, 2, 1];                    // olyPoints
  const OLY_GOLD = [30, 15, 10];                       // olyPrize: talents for gold, silver, bronze (times inflation)
  const OLY_UNITS = [2, 1, 0];                         // olyPrize: units of the event's troop type for gold, silver, bronze
  const OLY_BUNDLES = ['hero', 'general', 'workers', 'gold', 'city', 'troops']; // olyBundles
  const OLY_SKILL = { // olyBotScore: a bot's skill in each event, by personality (1 is average)
    conqueror: { i: 1.25, c: 1, k: 0.9, g: 1 }, builder: { i: 0.9, c: 0.9, k: 1.15, g: 1 }, navigator: { i: 1, c: 0.9, k: 1.1, g: 1.1 },
    just: { i: 1, c: 1, k: 1, g: 1.25 }, serpent: { i: 1, c: 1.1, k: 0.9, g: 1.1 }, wall: { i: 0.9, c: 0.8, k: 1.3, g: 1 },
    vulture: { i: 1.05, c: 1.05, k: 1, g: 1 }, horselord: { i: 0.9, c: 1.3, k: 0.8, g: 1 }
  };
  const OLY_EAGER = { conqueror: 0.6, builder: 0.3, navigator: 0.4, just: 0.45, serpent: 0.45, wall: 0.35, vulture: 0.5, horselord: 0.55 };
  const olyRound = x => Math.round(x * 100) / 100; // olyPrecision (Andy, Dec 7, later): every score to 0.01, so ties are rare
  // olyFee (Andy, Dec 7, later): each event entered costs a fee, paid when the entries are revealed (default, flagged:
  // 20 talents times inflation an event); a Caesar who can't pay for an event can't enter it
  const OLY_FEE = 20;
  const olyFeeOne = st => OLY_FEE * infl(st);
  const olyEvents = e => { const n = olyCount(e); return OLY_EVENTS.filter(ev => n[ev] > 0); };
  const olyFee = (st, e) => olyEvents(e).length * olyFeeOne(st);
  // olyLevel (Andy, Dec 7, later): each level above 1 of a general sent adds 5% to the scores of every event entered by
  // troops sent from his province (a hero, level 5: +20%); archery is his own event, so his level counts there too.
  // Generals sent from one province: the best level counts (default, flagged)
  const OLY_LV = 0.05;
  // what a bot means to spend on fees (1 to about 3 events, by eagerness); in the round before the Games it keeps that much
  // back from its buying (olyKeep), since the fees fall due before the next tribute
  const olyWant = (st, pid) => { const e = OLY_EAGER[st.players[pid].persona]; return Math.round(olyFeeOne(st) * (1 + 3 * (e != null ? e : 0.4))); };
  const olyKeep = (st, pid) => (st.opts.olympics && st.players[pid].bot && olyNextAt(st) === st.round + 1 ? olyWant(st, pid) : 0);
  function olySaveStop(st, pid, a) {
    const keep = olyKeep(st, pid); if (!keep || !a || a.t !== 'buy') return false;
    const c = resOn(st) ? resUse(st, pid, a).cost : price(st, a.item) * (a.n || 1);
    return st.players[pid].gold - c < keep;
  }
  function olyBonus(st, e, ev) {
    if (!e) return 0; let b = 0;
    for (const id of e.gens) {
      const L = st.leaders[id], at = e.gfrom ? e.gfrom[id] : L.loc, lv = lvOf(L);
      const mine = ev === 'g' || e.from.some(f => f.at === at && f[ev] > 0);
      if (mine) b = Math.max(b, (lv - 1) * OLY_LV);
    }
    return b;
  }
  // a score with the bonus: farther or more points (hi), or less time or less miss (lo), within the event's range
  const olyLvScore = (ev, x, b) => { const E = OLY_EV[ev]; return olyRound(Math.max(E.min, Math.min(E.max, E.hi ? x * (1 + b) : x * (1 - b)))); };
  // olyTries (Andy, Dec 7, 2026, replacing up to 3 tries): one throw per event, however many are sent
  const olyTries = n => ((n | 0) > 0 ? 1 : 0);
  // olyExtra (Andy, Dec 7, 2026): each extra unit of the event's type sent (2+ catapults, 2+ generals...) adds to that one
  // throw, +10% an extra unit, at most +30% (default, flagged); it adds to a general's level bonus (olyLevel)
  const OLY_EXTRA = 0.1, OLY_EXTRA_MAX = 0.3;
  const olyExtra = n => Math.min(OLY_EXTRA_MAX, OLY_EXTRA * Math.max(0, (n | 0) - 1));
  const olyYear = st => Math.floor((st.round - 1) / 4) + 1;
  const olyDueRound = r => (r - 1) % 4 === 0 && Math.floor((r - 1) / 4) + 1 >= OLY_FIRST && (Math.floor((r - 1) / 4) + 1 - OLY_FIRST) % OLY_EVERY === 0;
  // the round of the next Games after this one (null when the war ends first)
  function olyNextAt(st) { const last = Math.min(MAX_ROUNDS, st.opts.roundLimit || MAX_ROUNDS); for (let r = st.round + 1; r <= st.round + 4 * 4 * OLY_EVERY; r++) if (olyDueRound(r)) return r <= last ? r : null; return null; }
  const olyMedalCount = n => Math.min(3, n);           // olyMedalCount (Andy, Dec 7, 2026): 1 athlete gold, 2 gold and silver, 3+ all three
  const olyOrd = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  const olyDue = st => !!(st.opts.olympics && st.phase === 'play' && (st.round - 1) % 4 === 0 && olyYear(st) >= OLY_FIRST && (olyYear(st) - OLY_FIRST) % OLY_EVERY === 0 && st.olyHeld !== st.round);
  const olyBetter = (ev, a, b) => (OLY_EV[ev].hi ? a > b : a < b);
  const olyBest = (ev, list) => list.reduce((b, x) => (b == null || olyBetter(ev, x, b) ? x : b), null);
  const olyLiving = st => (st.sim ? tokenOrder(st) : st.order.slice(Math.max(0, st.order.indexOf(st.turn))).concat(st.order.slice(0, Math.max(0, st.order.indexOf(st.turn))))).filter(q => !st.players[q].out);
  const olyCount = e => (e ? { i: e.from.reduce((s, f) => s + f.i, 0), c: e.from.reduce((s, f) => s + f.c, 0), k: e.from.reduce((s, f) => s + f.k, 0), g: e.gens.length } : { i: 0, c: 0, k: 0, g: 0 });
  // olyHome: new units appear at the winner's home; if he doesn't hold it (or enemies stand there), at a city of his, else with his Caesar
  function olyHomeOf(st, pid) {
    const ok = p => st.own[p] === pid && !presentPids(st, p).some(q => q !== pid && !atPeace(st, pid, q));
    const h = st.players[pid].home; if (ok(h)) return h;
    for (let p = 0; p < P.length; p++) if (st.city[p] && ok(p)) return p;
    const c = caesarOf(st, pid); return c ? c.loc : h;
  }
  function olyDeciders(st) {
    const O = st.oly; if (!O || st.phase !== 'play') return [];
    if (st.step === 'olyEnter' || st.step === 'olyScore') return olyLiving(st).filter(q => !O.done[q]);
    if (st.step === 'olyReveal' || st.step === 'olyMedals') return olyAckers(st).filter(q => !O.done[q]);
    if (st.step === 'olyPick') { const q = O.pickers[O.pi]; return q != null && !st.players[q].out ? [q] : []; }
    return [];
  }
  // the reveal and the medal table wait until every person has seen them (bots don't look); with no people left, the first bot
  const olyAckers = st => { const hs = olyLiving(st).filter(q => !st.players[q].bot); return hs.length ? hs : olyLiving(st).slice(0, 1); };

  function olyStart(st) {
    st.olyHeld = st.round;
    st.oly = { year: olyYear(st), round: st.round, back: st.step, done: {}, priv: {}, entries: null, res: null, medals: null, table: null, bundles: null, pickers: [], pi: 0, picks: [] };
    for (const q of olyLiving(st)) st.oly.priv[q] = { entry: null, s: null };
    st.step = 'olyEnter';
    fx(st, 'olympics', { year: st.oly.year, round: st.round, step: 'olyEnter' });
    log(st, `🏟️ The Olympic Games of year ${st.oly.year}! Every Caesar may send troops and generals to compete, for ${olyFeeOne(st)} talents an event. Everyone sent is gone for good, generals too.`, null, true);
  }
  function olyEnd(st) {
    const O = st.oly, back = olyReturn(st);
    st.olyLast = { year: O.year, round: O.round, entries: O.entries, res: O.res, medals: O.medals, table: O.table, picks: O.picks, back };
    delete st.oly; delete st.olyPlan;
    olyResults(st, st.olyLast);
    fx(st, 'olympics', { year: O.year, round: O.round, step: 'over' });
    log(st, `🏟️ The Games of year ${O.year} are over. The war goes on.`);
    if (st.sim) simRound(st); else st.step = O.back || 'move';
  }

  function olyCheck(st, pid, a) {
    const O = st.oly, pl = st.players[pid];
    if (!pl) return 'Pick a seat.';
    if (a && OLY_DEALS.includes(a.t)) { // olyNoDeals (Andy, Dec 7, 2026): no negotiations of any kind during the Games
      const k = a.t === 'propose' || a.t === 'offer' ? a.kind || 'peace' : a.t;
      const what = { table: 'offers to the table', untable: 'offers to the table', take: 'offers to the table', answer: 'answers to offers', reply: 'answers to offers', unoffer: 'offers', peace: 'envoys', ransom: 'ransoms', buygen: 'deals for generals', trade: 'trade deals', terms: 'siege terms' }[k] || 'deals';
      return `🏟️ No negotiations during the Olympics: ${what} wait until the Games are over.`;
    }
    if (!a || !OLY_ACTS.includes(a.t)) return '🏟️ The Olympics are on: everything else waits until they are over.';
    if (pl.out) return 'You are out of the war.';
    if (a.t !== st.step) return st.step === 'olyPick' ? 'The prizes are being picked.' : 'Not now: the Games are at another stage.';
    if (a.t === 'olyPick') {
      if (O.pickers[O.pi] !== pid) return `${st.players[O.pickers[O.pi]].name} picks now.`;
      if (a.b === -1) return O.bundles.some(b => b.taken == null && !olyBundleBlock(st, pid, b)) ? 'Pick one of the bundles.' : null;
      const b = O.bundles[a.b]; if (!b || b.taken != null) return 'Pick a bundle that is still there.';
      return olyBundleBlock(st, pid, b);
    }
    if (O.done[pid]) return st.step === 'olyEnter' || st.step === 'olyScore' ? 'You are done: waiting for the others.' : 'You have seen it: waiting for the others.';
    if (a.t === 'olyReveal' || a.t === 'olyMedals') return olyAckers(st).includes(pid) ? null : 'Waiting for the others.';
    if (a.t === 'olyEnter') {
      if (a.skip) return null;
      const from = a.from || [], gens = a.gens || [], seen = new Set();
      if (!Array.isArray(from) || !Array.isArray(gens)) return 'Bad entry.';
      for (const f of from) {
        if (!f || !P[f.at]) return 'Pick a province.';
        if (seen.has(f.at)) return 'One line per province.'; seen.add(f.at);
        const u = { i: f.i | 0, c: f.c | 0, k: f.k | 0 }, have = units(st, f.at, pid);
        if (TY.some(t => u[t] < 0 || u[t] !== (f[t] || 0))) return 'Bad numbers.';
        if (TY.some(t => u[t] > have[t])) return `You don't have that many troops in ${P[f.at].name}.`;
      }
      const gs = new Set();
      for (const id of gens) { const L = st.leaders[id]; if (!L || !L.alive || L.pid !== pid || L.kind !== 'general') return 'Pick one of your generals.'; if (gs.has(id)) return 'That general is already sent.'; gs.add(id); }
      const e = { from: from.map(f => ({ at: f.at, i: f.i | 0, c: f.c | 0, k: f.k | 0 })), gens }, fee = olyFee(st, e), k = olyEvents(e).length;
      if (fee > pl.gold) return `Entry fees: ${fee} talents for ${k} event${k > 1 ? 's' : ''} (${olyFeeOne(st)} each), and you have ${pl.gold}.`;
      return null;
    }
    if (a.t === 'olyScore') {
      const e = O.entries[pid], n = olyCount(e);
      if (a.auto) return pl.bot ? null : 'Play your events.';
      const s = a.s || {};
      for (const ev of OLY_EVENTS) {
        const t = olyTries(n[ev]), list = s[ev];
        if (!t) { if (list != null) return `You have no athletes in the ${OLY_EV[ev].name.toLowerCase()}.`; continue; }
        if (!Array.isArray(list) || list.length !== t) return `The ${OLY_EV[ev].name.toLowerCase()} needs ${t} tr${t > 1 ? 'ies' : 'y'}.`;
        for (const x of list) if (typeof x !== 'number' || !isFinite(x) || x < OLY_EV[ev].min || x > OLY_EV[ev].max) return `A score in the ${OLY_EV[ev].name.toLowerCase()} is out of range.`;
      }
      return null;
    }
    return 'Not now.';
  }
  function olyApply(st, pid, a) {
    const O = st.oly;
    if (a.t === 'olyEnter') {
      O.priv[pid].entry = a.skip ? { from: [], gens: [] } : { from: (a.from || []).map(f => ({ at: f.at, i: f.i | 0, c: f.c | 0, k: f.k | 0 })).filter(f => f.i + f.c + f.k > 0), gens: (a.gens || []).slice() };
      O.done[pid] = true; fx(st, 'ready', { pid, oly: true });
      if (olyLiving(st).every(q => O.done[q])) olyEntered(st);
      return;
    }
    if (a.t === 'olyScore') {
      O.priv[pid].s = a.auto ? 'auto' : (() => { const s = {}; for (const ev of OLY_EVENTS) if (a.s[ev]) s[ev] = a.s[ev].map(olyRound); return s; })();
      O.done[pid] = true; fx(st, 'ready', { pid, oly: true });
      if (olyLiving(st).every(q => O.done[q])) olyRevealOpen(st);
      return;
    }
    if (a.t === 'olyReveal' || a.t === 'olyMedals') {
      O.done[pid] = true;
      if (olyAckers(st).every(q => O.done[q])) { if (a.t === 'olyReveal') olyMedalsOpen(st); else olyPickOpen(st); }
      return;
    }
    if (a.t === 'olyPick') { olyGrant(st, pid, a.b); return; }
  }
  // olyEnter closes: every entry is taken off the map, in turn order (olyGone)
  function olyEntered(st) {
    const O = st.oly; O.entries = {};
    const lines = [];
    for (const q of olyLiving(st)) {
      const e = O.priv[q].entry || { from: [], gens: [] }; O.priv[q].entry = null;
      // checked again as it is taken (it was checked when sent, and nothing moves during the Games)
      const from = e.from.map(f => { const h = units(st, f.at, q); return { at: f.at, i: Math.min(f.i, h.i), c: Math.min(f.c, h.c), k: Math.min(f.k, h.k) }; }).filter(f => f.i + f.c + f.k > 0);
      const gens = e.gens.filter(id => { const L = st.leaders[id]; return L && L.alive && L.pid === q && L.kind === 'general'; });
      // olyFee: paid now, for each event entered (an event he can no longer pay for is dropped, the dearest last)
      const ev0 = olyEvents({ from, gens }), afford = Math.min(ev0.length, Math.floor(st.players[q].gold / Math.max(1, olyFeeOne(st))));
      for (const ev of ev0.slice(afford)) { if (ev === 'g') gens.length = 0; else for (const f of from) f[ev] = 0; }
      for (let j = from.length - 1; j >= 0; j--) if (!(from[j].i + from[j].c + from[j].k)) from.splice(j, 1);
      const fee = olyFee(st, { from, gens }); st.players[q].gold -= fee;
      // what each general sent led before he goes (the troops sent from his province come out of his own legion first)
      const ledBy = {}; for (const id of gens) { const L = st.leaders[id], f = from.find(x => x.at === L.loc) || Z(), u = L.u || Z(); ledBy[id] = { i: Math.max(0, u.i - f.i), c: Math.max(0, u.c - f.c), k: Math.max(0, u.k - f.k) }; }
      for (const f of from) takeUnits(st, f.at, q, f);
      // olyBack: a general sent is away (not a prisoner) until the Games end, then lost; where he stood is kept
      const gfrom = {}; for (const id of gens) { const L = st.leaders[id]; gfrom[id] = L.loc; L.alive = false; L.away = 'olympics'; L.u = Z(); }
      for (const id of gens) olyLeft(st, q, gfrom[id], ledBy[id], id);
      O.entries[q] = { from, gens, gfrom, fee };
      const n = olyCount(O.entries[q]);
      const what = [n.i && `${n.i} infantry`, n.c && `${n.c} cavalry`, n.k && `${n.k} catapult${n.k > 1 ? 's' : ''}`, n.g && gens.map(id => 'General ' + genName(st, st.leaders[id])).join(' and ')].filter(Boolean);
      if (what.length) lines.push({ pid: q, n, fee });
      log(st, what.length ? `🏟️ ${st.players[q].name} sends ${what.join(', ')} to the Games${fee ? ` and pays ${fee} talents in entry fees` : ''}.` : `🏟️ ${st.players[q].name} sends nobody to the Games.`, q);
    }
    if (st.sieges) siegeTidy(st);
    if (st.sim) st.sim.sieges = (st.sim.sieges || []).filter(x => count(units(st, x.at, st.own[x.at])) && x.by.some(q => !st.players[q].out && count(units(st, x.at, q))));
    fx(st, 'olyEnter', { list: lines.map(x => ({ pid: x.pid, n: x.n, fee: x.fee })) });
    if (!lines.length) { log(st, '🏟️ No athletes came: the Games are called off.'); return olyEnd(st); }
    st.step = 'olyScore'; O.done = {};
    for (const q of olyLiving(st)) { const n = olyCount(O.entries[q]); if (!OLY_EVENTS.some(ev => n[ev])) O.done[q] = true; }
    fx(st, 'olympics', { year: O.year, round: O.round, step: 'olyScore' });
  }
  // olyBotScore: a bot's tries come from the game's dice when the scores are revealed (so no bot ever sees another's
  // score), shaped by its personality's skill: the best of its tries, then pushed up or down by the skill
  function olyBotScore(st, pid, ev, tries) {
    const sk = (OLY_SKILL[st.players[pid].persona] || {})[ev] || 1, out = [];
    for (let t = 0; t < tries; t++) {
      const q = Math.pow(rand(st), 1 / sk) * 0.92 + 0.04 * rand(st); // 0.04 .. 0.96 of the way from worst to best
      out.push(olyRound(ev === 'i' ? 18 + 72 * q : ev === 'c' ? 21 - 9 * q : ev === 'k' ? 32 * Math.pow(1 - q, 1.4) : 6 + 22 * q));
    }
    return out;
  }
  function olyRevealOpen(st) {
    const O = st.oly; O.res = {};
    for (const ev of OLY_EVENTS) O.res[ev] = [];
    for (const q of olyLiving(st)) {
      const n = olyCount(O.entries[q]), s = O.priv[q].s;
      for (const ev of OLY_EVENTS) {
        const t = olyTries(n[ev]); if (!t) continue;
        const raw = s === 'auto' ? olyBotScore(st, q, ev, t) : (s && s[ev]) || [], lv = olyBonus(st, O.entries[q], ev), ex = olyExtra(n[ev]), b = lv + ex;
        const tries = b ? raw.map(x => olyLvScore(ev, x, b)) : raw; // olyLevel and olyExtra: bots and people alike
        O.res[ev].push(defined({ pid: q, tries, best: olyBest(ev, tries), bonus: b ? Math.round(b * 100) : undefined, lv: lv ? Math.round(lv * 100) : undefined, extra: ex ? Math.round(ex * 100) : undefined }));
      }
      O.priv[q].s = null;
    }
    // olyTies (Andy, Dec 7, 2026): tied athletes share the medal. Places by standard competition ranking (two golds, then
    // bronze, no silver) (default, flagged); the list shows tied athletes in turn order
    const rank = q => olyLiving(st).indexOf(q);
    for (const ev of OLY_EVENTS) O.res[ev].sort((x, y) => (x.best === y.best ? rank(x.pid) - rank(y.pid) : olyBetter(ev, x.best, y.best) ? -1 : 1));
    // olyMedalCount (Andy, Dec 7, 2026): 1 athlete wins gold; 2 win gold and silver; more than 2, gold, silver and bronze
    O.medals = {};
    for (const ev of OLY_EVENTS) {
      const rows = O.res[ev], mc = olyMedalCount(rows.length);
      for (const r of rows) { r.place = 1 + rows.filter(x => olyBetter(ev, x.best, r.best)).length; r.m = r.place <= mc ? r.place - 1 : null; }
      for (const r of rows) r.shared = r.m != null && rows.some(x => x !== r && x.m === r.m);
      O.medals[ev] = rows.filter(r => r.m != null).map(r => ({ pid: r.pid, m: r.m, shared: r.shared }));
    }
    st.step = 'olyReveal'; O.done = {};
    fx(st, 'olyReveal', { res: clone(O.res), medals: clone(O.medals) });
    for (const ev of OLY_EVENTS) if (O.res[ev].length) log(st, `🏟️ ${OLY_EV[ev].name}: ${O.res[ev].map(r => `${r.m != null ? ['🥇', '🥈', '🥉'][r.m] + ' ' : ''}${st.players[r.pid].name} ${r.best}${OLY_EV[ev].unit === 'm' || OLY_EV[ev].unit === 's' ? OLY_EV[ev].unit : ''}${r.shared ? ' (shared)' : ''}`).join(', ')}.`, null, true);
  }
  // olyPrize: the event medals' prizes, then the medal table and the bundles for the top 3
  function olyMedalsOpen(st) {
    const O = st.oly, inf = st.opts.noInflation ? 1 : st.inflation, pts = {};
    for (const ev of OLY_EVENTS) O.medals[ev].forEach(x => {
      const q = x.pid, i = x.m, me = st.players[q], gold = OLY_GOLD[i] * inf, n = OLY_UNITS[i], at = olyHomeOf(st, q);
      me.gold += gold;
      let what = '';
      if (n && ev !== 'g') { addUnits(st, at, q, { i: ev === 'i' ? n : 0, c: ev === 'c' ? n : 0, k: ev === 'k' ? n : 0 }, true); what = ` and ${n} ${ev === 'i' ? 'infantry' : ev === 'c' ? 'cavalry' : n > 1 ? 'catapults' : 'catapult'}`; }
      // archery's prize (default, flagged): gold wins a new general (2 cavalry if he has the most generals), silver 1 cavalry
      if (ev === 'g' && i === 0) { if (genCount(st, q) < GEN_CAP) { const L = { id: st.leaders.length, pid: q, color: me.color, kind: 'general', loc: at, moved: true, alive: true, u: Z(), hired: true }; st.leaders.push(L); what = ` and General ${genName(st, L)}`; } else { addUnits(st, at, q, { i: 0, c: 2, k: 0 }, true); what = ' and 2 cavalry'; } }
      if (ev === 'g' && i === 1) { addUnits(st, at, q, { i: 0, c: 1, k: 0 }, true); what = ' and 1 cavalry'; }
      const p = pts[q] || (pts[q] = { pid: q, pts: 0, m: [0, 0, 0], list: [] }); p.pts += OLY_MEDAL_PTS[i]; p.m[i]++; p.list.push({ ev, m: i, shared: !!x.shared });
      fx(st, 'olyMedal', { pid: q, ev, place: i, gold, at, shared: !!x.shared });
      log(st, `${['🥇', '🥈', '🥉'][i]} ${me.name} wins ${x.shared ? 'a shared ' : ''}${['gold', 'silver', 'bronze'][i]} in the ${OLY_EV[ev].name.toLowerCase()}: ${gold} talents${what}${what ? ` at ${P[at].name}` : ''}.`, q, i === 0);
    });
    // olyPoints: gold 3, silver 2, bronze 1. olyTableTies (Andy, Dec 7, 2026): Caesars with equal points share the place
    // (standard competition ranking) and pick in turn order; everyone placed 3rd or better picks, so a tie at the cut lets
    // 4 or more pick (default, flagged). Golds no longer break a tie (default, flagged).
    const rank = q => olyLiving(st).indexOf(q);
    O.table = Object.values(pts).sort((a, b) => b.pts - a.pts || rank(a.pid) - rank(b.pid));
    for (const r of O.table) { r.place = 1 + O.table.filter(x => x.pts > r.pts).length; r.tie = O.table.some(x => x !== r && x.pts === r.pts); }
    O.pickers = O.table.filter(r => r.place <= 3).map(r => r.pid);
    // olyBundles: one more bundle than winners, from the draw announced 3 rounds before (olyPrizesAhead; drawn now from
    // the dice only if there was no countdown); workers only with Resources on
    const kinds = st.olyPlan && st.olyPlan.round === O.round ? st.olyPlan.kinds.slice() : olyDraw(st);
    O.bundles = O.pickers.length ? kinds.slice(0, O.pickers.length + 1).map(k => olyBundleMake(st, k)) : [];
    if (O.table.length) log(st, `🏛️ The Olympic medal table: ${O.table.map(r => `${r.tie ? '=' : ''}${r.place}. ${st.players[r.pid].name} ${r.pts} point${r.pts === 1 ? '' : 's'}`).join(', ')}.`, null, true);
    st.step = 'olyMedals'; O.done = {};
    fx(st, 'olyMedals', { table: clone(O.table), bundles: clone(O.bundles) });
  }
  function olyBundleMake(st, kind) {
    const inf = st.opts.noInflation ? 1 : st.inflation;
    if (kind === 'gold') return { kind, gold: 100 * inf };
    if (kind === 'troops') return { kind, u: { i: 5, c: 0, k: 1 } };
    if (kind === 'general') return { kind, u: { i: 0, c: 2, k: 0 } };
    if (kind === 'workers') return { kind, n: 4 };
    if (kind === 'city') { // an empty city: an unowned province with a city, drawn from the dice; else a new city in the winner's land
      const free = P.filter(p => st.own[p.id] === -1 && st.city[p.id] && !presentPids(st, p.id).length).map(p => p.id);
      return free.length ? { kind, at: free[Math.floor(rand(st) * free.length)], u: { i: 3, c: 0, k: 0 } } : { kind, at: null, u: { i: 3, c: 0, k: 0 } };
    }
    return { kind };
  }
  // where a new city would go for pid: his best province without a city and without anyone else's troops (found by the
  // 300-game sim: a city's 3 infantry beside a neighbour's army left two armies in one province), most tribute first
  const olyNewCity = (st, pid) => { let best = null; for (let p = 0; p < P.length; p++) if (st.own[p] === pid && !st.city[p] && !presentPids(st, p).some(q => q !== pid) && (best == null || P[p].value > P[best].value)) best = p; return best; };
  function olyBundleBlock(st, pid, b) {
    if (b.kind === 'hero' || b.kind === 'general') return genCount(st, pid) >= GEN_CAP ? `You already have ${GEN_CAP} generals.` : null;
    if (b.kind === 'city' && b.at == null && olyNewCity(st, pid) == null) return 'Every province of yours already has a city.';
    if (b.kind === 'workers' && !resOn(st)) return 'No workers without Resources.';
    return null;
  }
  const olyBundleText = (st, b, pid) => b.kind === 'hero' ? 'a hero (a level 5 general)' : b.kind === 'general' ? 'a general and 2 cavalry' : b.kind === 'workers' ? `${b.n} workers` : b.kind === 'gold' ? `${b.gold} talents` : b.kind === 'troops' ? '5 infantry and a catapult' : b.kind === 'city' ? (b.at != null ? `the empty city of ${P[b.at].name}, with 3 infantry` : `a new city${pid != null && olyNewCity(st, pid) != null ? ' in ' + P[olyNewCity(st, pid)].name : ' in your land'}, with 3 infantry`) : b.kind;
  function olyPickOpen(st) {
    const O = st.oly; O.done = {};
    O.pickers = O.pickers.filter(q => !st.players[q].out);
    if (!O.pickers.length) return olyEnd(st);
    st.step = 'olyPick'; O.pi = 0;
    fx(st, 'olympics', { year: O.year, round: O.round, step: 'olyPick', pid: O.pickers[0] });
  }
  function olyGrant(st, pid, bi) {
    const O = st.oly, me = st.players[pid], at = olyHomeOf(st, pid), row = (O.table || []).find(r => r.pid === pid), place = row ? row.place - 1 : O.pi, tie = !!(row && row.tie);
    let text;
    if (bi === -1) { const g = 50 * (st.opts.noInflation ? 1 : st.inflation); me.gold += g; text = `${g} talents (no bundle left that he could take)`; }
    else {
      const b = O.bundles[bi]; b.taken = pid; text = olyBundleText(st, b, pid);
      if (b.kind === 'hero') { const L = heroGive(st, pid, 'the Olympics', at); text = `${text}, General ${genName(st, L)}`; } // heroAward (LR.awardHero's rule)
      else if (b.kind === 'general') { st.leaders.push({ id: st.leaders.length, pid, color: me.color, kind: 'general', loc: at, moved: true, alive: true, u: Z(), hired: true }); addUnits(st, at, pid, b.u, true); }
      else if (b.kind === 'gold') me.gold += b.gold;
      else if (b.kind === 'troops') addUnits(st, at, pid, b.u, true);
      else if (b.kind === 'workers') { for (let q = 0; q < b.n; q++) addHand(st, pid, at, 'worker'); }
      else if (b.kind === 'city') {
        const p = b.at != null ? b.at : olyNewCity(st, pid);
        if (b.at != null) { st.own[p] = pid; if (resOn(st)) resConquer(st, p, pid); }
        st.city[p] = 1; addUnits(st, p, pid, b.u, true); text = b.at != null ? text : `a new city in ${P[p].name}, with 3 infantry`;
        fx(st, 'buy', { pid, item: 'city', at: p, prize: true });
      }
      me.income = income(st, pid);
    }
    O.picks.push({ pid, place, tie, b: bi, text });
    fx(st, 'olyPick', { pid, b: bi, place, tie, at, kind2: bi < 0 ? 'consolation' : O.bundles[bi].kind });
    log(st, `🏛️ ${me.name} (${tie ? 'joint ' : ''}${olyOrd(place + 1)} at the Games) takes ${text}.`, pid, true);
    O.pi++;
    if (O.pi >= O.pickers.length) olyEnd(st);
  }

  // ---------- around the Games (Andy, Dec 7, 2026, later): countdown, prizes ahead, the truce, the way home, results ----------
  // olyPrizesAhead: the prize bundles, shuffled from the game's dice once, when the countdown starts; the Games offer the
  // first ones of this same draw (one more than the winners), so what was announced is what is offered
  function olyDraw(st) {
    const kinds = OLY_BUNDLES.filter(k => k !== 'workers' || resOn(st));
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    return kinds;
  }
  const olyKindText = (st, k) => k === 'hero' ? 'a hero' : k === 'general' ? 'a general and 2 cavalry' : k === 'workers' ? '4 workers' : k === 'gold' ? `${100 * infl(st)} talents` : k === 'city' ? 'a city with 3 infantry' : k === 'troops' ? '5 infantry and a catapult' : k;
  const olyMedalPrizeText = st => `🥇 ${OLY_GOLD[0] * infl(st)} talents and 2 more of the troop (archery: a general), 🥈 ${OLY_GOLD[1] * infl(st)} and 1 (archery: a cavalry), 🥉 ${OLY_GOLD[2] * infl(st)} talents`;
  // what everyone can see of the next Games: { round, n (rounds to go), year, kinds (announced), truce (until) }
  function olyAhead(st) {
    if (!st.opts || !st.opts.olympics || st.phase !== 'play') return null;
    const t = (st.cease || []).find(c => c.oly && c.until >= st.round), R = olyNextAt(st);
    const plan = st.olyPlan && st.olyPlan.round === R ? st.olyPlan : null;
    if (!t && !(R != null && R - st.round <= OLY_AHEAD)) return null;
    return { round: R, n: R != null ? R - st.round : null, year: R != null ? Math.floor((R - 1) / 4) + 1 : null, kinds: plan ? plan.kinds.slice(0, 4) : null, truce: t ? t.until : null };
  }
  // once a round, at its start (normal turns: as the round turns over; simultaneous orders: before tribute)
  function olyRoundStart(st) {
    if (!st.opts.olympics || st.phase !== 'play' || st.olyAnn === st.round) return;
    st.olyAnn = st.round;
    const R = olyNextAt(st); if (R == null) return;
    const n = R - st.round; if (n < 1 || n > OLY_AHEAD) return;
    const year = Math.floor((R - 1) / 4) + 1;
    if (!st.olyPlan || st.olyPlan.round !== R) st.olyPlan = { round: R, year, kinds: olyDraw(st) }; // olyPrizesAhead
    const kinds = st.olyPlan.kinds.slice(0, 4);
    // olyCountdown: "The Olympics in 3 rounds", 2, 1 (default, flagged: from 3 rounds before)
    log(st, `🏟️ The Olympics in ${n} round${n > 1 ? 's' : ''} (year ${year}, round ${R}). Prizes this year: ${kinds.map(k => olyKindText(st, k)).join('; ')} (the top 3 pick in order, from one more bundle than winners). Medals: ${olyMedalPrizeText(st)}. Entry: ${olyFeeOne(st)} talents an event. Everyone sent is gone for good, generals too.`, null, true);
    fx(st, 'olyCountdown', { n, round: R, year, kinds });
    if (n === 1) { olyTruceStart(st, R); olyLift(st); }
  }
  // olyTruce (Andy, Dec 7, 2026, later): from the round before the Games to the round after them, a ceasefire between
  // every pair of Caesars (the existing machinery: no attacks, no siege begun, no march into another Caesar's land;
  // unowned land can still be taken; diplomacy goes on, except during the Games themselves). "The round after" is read as
  // the round after the Games' own round, so it runs from round R-1 to R+1 (default, flagged). Armies already sharing a
  // province stay, as at the start of any ceasefire, and part when it ends (ceaseOut). A ceasefire already running longer
  // is kept.
  function olyTruceStart(st, R) {
    const live = st.order.filter(q => !st.players[q].out), until = R + 1, year = Math.floor((R - 1) / 4) + 1, same = (c, a, b) => (c.a === a && c.b === b) || (c.a === b && c.b === a);
    st.cease = st.cease || [];
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j]; if (st.cease.some(c => same(c, a, b) && c.until >= until)) continue;
      st.cease = st.cease.filter(c => !same(c, a, b)); st.cease.push({ a, b, until, at: -1, oly: true, year });
    }
    fx(st, 'olyTruce', { start: true, round: st.round, until, year, games: R });
    log(st, `🕊️ The Olympic truce begins: no Caesar may attack another, begin a siege or march into another Caesar's land until the end of round ${until}. Diplomacy goes on (it waits only during the Games).`, null, true);
  }
  // olyLift (Andy, Dec 7, 2026, later: at the truce's start): every siege ends. The besiegers march out to their own or
  // unowned land next door with no enemy in it, with no parting shot, or camp where they are under the truce if there is
  // nowhere to go (as siege terms). Damaged walls stay damaged; the siege's counts (its turns, short rations) go with it.
  function olyLift(st) {
    const list = siegeList(st).slice(); if (!list.length) return;
    if (st.sim) st.sim.sieges = []; else st.sieges = [];
    const out = [];
    for (const sg of list) {
      const p = sg.at, owner = st.own[p], rec = { at: p, owner, by: [] };
      for (const q of sg.by) {
        if (st.players[q].out || q === owner || !(count(units(st, p, q)) || leadersAt(st, p, q).length)) continue;
        const to = marchOut(st, q, p); rec.by.push({ pid: q, to: to == null ? -1 : to });
        log(st, `🕊️ The siege of ${P[p].name} is lifted for the Olympic truce: ${st.players[q].name}'s besiegers ${to == null ? 'have nowhere to go and camp where they are, under the truce' : `march out to ${P[to].name}`}.`, q);
      }
      out.push(rec);
    }
    fx(st, 'olyLift', { list: out });
    log(st, `🕊️ Olympic truce: the sieges are lifted (${out.map(r => P[r.at].name).join(', ')}).`, null, true);
  }
  // olyBack: the nearest province pid holds with a city, counting steps (a sea crossing is one), with no enemy army in it
  // (truce partners don't count); ties go to home, then to the first on the map (default, flagged); null if none
  function olyNearestCity(st, pid, from) {
    const D = dist()[from], home = st.players[pid].home; let best = null;
    for (let p = 0; p < P.length; p++) {
      if (st.own[p] !== pid || !st.city[p] || presentPids(st, p).some(q => q !== pid && !atPeace(st, pid, q))) continue;
      if (best == null || D[p] < D[best] || (D[p] === D[best] && p === home)) best = p;
    }
    return best;
  }
  // olyBack, olyGone (Andy, Dec 7, 2026, later; his last word that day): everyone sent to the Games is lost, troops and
  // generals alike, win or lose. (Replaced: generals coming home with their troops, then alone.) The record keeps the
  // old shape (home: always empty now) for the results summary.
  function olyReturn(st) {
    const O = st.oly, out = [];
    for (const q of Object.keys(O.entries || {}).map(Number)) {
      const e = O.entries[q]; if (!e || (!e.gens.length && !e.from.length)) continue;
      const rec = { pid: q, home: [], lost: Z(), lostGens: [] };
      for (const f of e.from) TY.forEach(t => (rec.lost[t] += f[t]));
      for (const id of e.gens) { const L = st.leaders[id]; delete L.away; L.gone = 'olympics'; rec.lostGens.push(id); }
      out.push(rec);
      const P0 = st.players[q].name;
      if (count(rec.lost) || rec.lostGens.length) log(st, `🏟️ ${P0}'s ${[count(rec.lost) && desc(rec.lost), rec.lostGens.length && rec.lostGens.map(id => 'General ' + genName(st, st.leaders[id])).join(' and ')].filter(Boolean).join(' and ')} sent to the Games ${count(rec.lost) + rec.lostGens.length > 1 ? 'do' : 'does'} not come back.`, q);
      fx(st, 'olyBack', { pid: q, home: [], lost: rec.lost, lostGens: rec.lostGens });
    }
    return out;
  }
  /* olyLeft (Andy, Dec 7, 2026, later, clarified): the troops a general sent to the Games led, and left behind in his
   * province, need a leader. They join another of the owner's generals there only if the merged army is 7 troops or
   * fewer (3 left behind join a general with 4 or fewer); they never split. Otherwise they all march back to the owner's
   * nearest city (steps, a sea crossing one; ties to home), muster there and join a general there if all of them fit
   * (default, flagged), else wait there without one. With no city, they stay where they are, without a leader. */
  function olyLeft(st, q, at, u, gid) {
    if (!count(u)) return;
    const have = units(st, at, q); u = { i: Math.min(u.i, have.i), c: Math.min(u.c, have.c), k: Math.min(u.k, have.k) }; if (!count(u)) return;
    const fits = l => l.kind === 'general' && l.id !== gid && count(l.u || Z()) + count(u) <= LEGION;
    const mate = leadersAt(st, at, q).filter(fits).sort((a, b) => count(a.u || Z()) - count(b.u || Z()) || a.id - b.id)[0];
    let how;
    if (mate) { TY.forEach(t => (mate.u[t] += u[t])); how = { join: mate.id, to: at }; }
    else {
      const to = olyNearestCity(st, q, at);
      if (to == null) how = { to: at, stay: true };
      else {
        if (to !== at) { takeUnits(st, at, q, u); addUnits(st, to, q, u, true); }
        const L = leadersAt(st, to, q).filter(fits).sort((a, b) => count(a.u || Z()) - count(b.u || Z()) || a.id - b.id)[0];
        if (L) TY.forEach(t => (L.u[t] += u[t]));
        how = { to, join: L ? L.id : undefined, home: true };
      }
    }
    normalize(st);
    fx(st, 'olyLeft', defined({ pid: q, from: at, u, gen: gid, to: how.to, join: how.join, stay: how.stay }));
    const nm = 'General ' + genName(st, st.leaders[gid]);
    log(st, `🏟️ ${desc(u)} ${nm} led ${how.stay ? `stay in ${P[at].name} without a leader (no city to go back to)` : how.home ? `march back to ${P[how.to].name}${how.join != null ? ` and join General ${genName(st, st.leaders[how.join])}` : ''}` : `join General ${genName(st, st.leaders[how.join])} in ${P[at].name}`}.`, q);
  }
  // olyResults: the summary, for everyone: medals per event, the overall top 3, the prizes taken, who came home
  function olyResults(st, L) {
    const nm2 = q => st.players[q].name, med = ['🥇', '🥈', '🥉'];
    const ev = OLY_EVENTS.filter(e => L.res && L.res[e] && L.res[e].length).map(e => `${OLY_EV[e].name}: ${(L.medals[e] || []).map(x => `${med[x.m]} ${nm2(x.pid)}${x.shared ? ' (shared)' : ''}`).join(', ') || 'no medal'}`);
    const top = (L.table || []).filter(r => r.place <= 3).map(r => `${r.tie ? 'joint ' : ''}${olyOrd(r.place)} ${nm2(r.pid)} (${r.pts} point${r.pts === 1 ? '' : 's'})`);
    const picks = (L.picks || []).map(x => `${nm2(x.pid)} took ${x.text}`);
    const home = (L.back || []).map(r => `${nm2(r.pid)}: ${r.home.length ? r.home.map(h => `${h.gens.map(id => 'General ' + genName(st, st.leaders[id])).join(' and ')}${count(h.u) ? ' with ' + desc(h.u) : ''} to ${P[h.at].name}`).join('; ') : 'nobody came home'}${count(r.lost) || r.lostGens.length ? `; lost ${[count(r.lost) && desc(r.lost), r.lostGens.length && plural2(r.lostGens.length, 'general')].filter(Boolean).join(' and ')}` : ''}`);
    L.summary = { ev, top, picks, home };
    if (ev.length) log(st, `🏟️ Results of the Games of year ${L.year}. ${ev.join('. ')}. Overall: ${top.join(', ') || 'no medals'}.${picks.length ? ' Prizes: ' + picks.join('; ') + '.' : ''}${home.length ? ' Home again: ' + home.join(' | ') + '.' : ''}`, null, true);
    fx(st, 'olyResults', { year: L.year, round: L.round, top: (L.table || []).filter(r => r.place <= 3).map(r => ({ pid: r.pid, place: r.place, pts: r.pts, tie: r.tie })) });
  }
  const plural2 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // ---------- bots at the Games: public information only (their own troops, threats on the board), whims for chance ----------
  function olyBot(st, pid) {
    const O = st.oly, me = st.players[pid]; if (!O || !me || me.out) return null;
    if (st.step === 'olyPick') {
      if (O.pickers[O.pi] !== pid) return null;
      const order = ['hero', 'general', 'troops', 'city', 'gold', 'workers'], per = persona(st, pid);
      if (per.build > 1.2) order.splice(0, 0, order.splice(3, 1)[0]); // the builders want the city first
      for (const k of order) { const i = O.bundles.findIndex(b => b.kind === k && b.taken == null && !olyBundleBlock(st, pid, b)); if (i >= 0) return { t: 'olyPick', b: i }; }
      return { t: 'olyPick', b: -1 };
    }
    if (O.done[pid]) return null;
    if (st.step === 'olyReveal' || st.step === 'olyMedals') return olyAckers(st).includes(pid) ? { t: st.step } : null;
    if (st.step === 'olyScore') return { t: 'olyScore', auto: true };
    if (st.step !== 'olyEnter') return null;
    const eager = OLY_EAGER[me.persona] != null ? OLY_EAGER[me.persona] : 0.4, sk = OLY_SKILL[me.persona] || { i: 1, c: 1, k: 1, g: 1 };
    // (Andy, Dec 7, later) everything weighed: each event costs a fee, everyone sent is lost (generals too), and a
    // general lifts his province's events by his level. So a bot spends a share of its treasury by eagerness, sends 1 to
    // 3 of a troop an event (one throw; each extra unit adds 10%: olyExtra), and only now and then a spare levelled
    // general with troops from his own camp.
    const F = olyFeeOne(st); let budget = Math.min(me.gold, olyWant(st, pid));
    if (budget < F) return { t: 'olyEnter', skip: true };
    // spare troops: from provinces of his with no enemy army next door, leaving at least 2 units (and every leader's legion)
    const spots = [];
    for (let p = 0; p < P.length; p++) {
      if (st.own[p] !== pid || threatTo(st, p, pid) > 0 || (st.sieges && siegeAt(st, p)) || (st.sim && (st.sim.sieges || []).some(x => x.at === p))) continue;
      const u = units(st, p, pid), led = attached(st, p, pid), keep = st.players[pid].home === p ? 4 : 2;
      const free = { i: Math.max(0, u.i - led.i), c: Math.max(0, u.c - led.c), k: Math.max(0, u.k - led.k) };
      let room = count(u) - keep; if (room <= 0) continue;
      spots.push({ p, free, room });
    }
    const from = {}, gens = [], covered = { i: 0, c: 0, k: 0 }, order = TY.slice().sort((a, b) => sk[b] - sk[a] || TY.indexOf(a) - TY.indexOf(b));
    const take = (sp, t, n) => { const f = from[sp.p] || (from[sp.p] = { at: sp.p, i: 0, c: 0, k: 0 }); n = Math.min(n, sp.free[t], sp.room); if (n <= 0) return 0; f[t] += n; sp.free[t] -= n; sp.room -= n; covered[t] += n; return n; };
    // a general goes for good (Andy, Dec 7, later), so only with generals to spare: a levelled one (not a hero) for his
    // bonus, with troops from his camp, and archery is his own event (two fees at least)
    if (budget >= 2 * F && genCount(st, pid) >= 5 && whim(st, pid, 9130) < eager * 0.6) {
      const cand = st.leaders.filter(l => l.alive && l.pid === pid && l.kind === 'general' && !isHero(l) && spots.some(sp => sp.p === l.loc)).sort((a, b) => lvOf(b) - lvOf(a) || count(units(st, b.loc, pid)) - count(units(st, a.loc, pid)) || a.id - b.id);
      const L = cand[0];
      if (L) {
        const sp = spots.find(x => x.p === L.loc), t = order.find(x => sp.free[x] > 0);
        if (t) { gens.push(L.id); budget -= F; take(sp, t, 1 + (whim(st, pid, 9131) < eager ? 1 : 0)); budget -= F; }
      }
    }
    for (const t of order) {
      if (covered[t] || budget < F || whim(st, pid, 9100 + TY.indexOf(t)) >= eager * sk[t]) continue;
      const want = 1 + (whim(st, pid, 9110 + TY.indexOf(t)) < eager * 0.5 ? 1 : 0) + (whim(st, pid, 9120 + TY.indexOf(t)) < eager * 0.25 ? 1 : 0);
      for (const sp of spots) { if (take(sp, t, want)) { budget -= F; break; } }
    }
    const list = Object.values(from).filter(f => f.i + f.c + f.k > 0);
    return list.length || gens.length ? { t: 'olyEnter', from: list, gens } : { t: 'olyEnter', skip: true };
  }
  // the next automatic action at the Games (bots, in turn order): sims, tests and the UI's scheduler use it
  function olyNext(st) {
    if (!st.oly || st.phase !== 'play') return null;
    for (const q of olyDeciders(st)) if (st.players[q].bot) { const a = olyBot(st, q); if (a) return { pid: q, a }; }
    return null;
  }

  const LR = { recruitCheck, recruitCities, olyAhead, olyNextAt, olyMedalCount, olyNearestCity, olyKindText, olyMedalPrizeText, OLY_AHEAD, OLY_DEALS, OLY_RULES, OLY_FEE, OLY_LV, olyFee, olyFeeOne, olyEvents, olyBonus, olyLvScore, olyRound, OLY_STEPS, OLY_ACTS, OLY_EVENTS, OLY_EV, OLY_GOLD, OLY_UNITS, OLY_MEDAL_PTS, OLY_BUNDLES, OLY_SKILL, olyDue, olyTries, olyExtra, OLY_EXTRA, OLY_EXTRA_MAX, olyCount, olyDeciders, olyAckers, olyBundleBlock, olyBundleText, olyNewCity, olyHomeOf, olyBot, olyNext, olyBetter, DEC7_RULES, LV_MAX, RATIONS_FROM, DESERT_AFTER, DESERT_RANGE, CEASE_ROUNDS, HERO_BODY, lvOf, isHero, stars, bestLv, lvNeed, awardHero, badgesOf, awayOf, siegeOf, siegeTurn, rationDice, ceaseBetween, inTreaty, ceaseHit, termsWorth, termsText, cityDist, desertRange, heroBody, YIELD_EVERY, digRound, nextDig, DEC6_RULES, WALL_HP, WALL_MAX, BATTER, deepOn, wallLayers, wallsUp, wallLeft, wallText, wallBuyCheck, siegeCats, simCats, VET_WINS, vetCount, wonThis, promoOptions, vetBlock, batterNeed, WALL_NAME, WALL_BASE, reliefOf, TABLE_RULES, TABLE_ACTS, tableText, tableTakeCheck, botTable, canPromote, SIEGE_TURN_RULES, siegeAt, siegeList, turnSieges, RES_RULES, RES, RBASE, RES_ITEMS, SKILLS, CRAFT_TYPES, CRAFT, HAUL, MULE, MINE_SLOTS, LOOT_CAP, START_RES, SURVEY, surveyChance, wallDef, cityShare, resOn, resPlace, mineYield, miners, haulReach, haulCap, resUse, resBest, unitPrice, craftMarket, craftMin, captivesOf, recruitCost, handsAt, skillOf, fights, canSurvey, canUnloadAt, goods, goodsText, GOODS, besieged, resCheck, SIM_RULES, SIM_SECRET, simProj, simNext, simDeciders, tokenOrder, timerOn, retreatSpots, stayedAt, canPromote, roadVia, MERCS, mercMarket, mercPrice, mercHome, genName, GEN_NAMES, GEN_CAP, genCount, prisonersOf, offerText, genValue, genWorth, mergeLv, botAnswers, VP, VP_NAME, points, standings, roundsLeft, DESERT, HIGH, pool, attached, unled, LEGION, regiment, capLegion, PERSONAS, PERSONA_KEYS, persona, atPeace, oathbreaker, breachOf, botAccepts, OATH_ROUNDS, SEASONS, WEATHER, rough, stormy, M, P, SEA, COLORS, BASE, NAME, HIT, MAX_ROUNDS, newGame, check, isLegal, apply, botAction, reach, planReach, turnV, sailReach, canLeave, units, fresh, count, leadersAt, galleysAt, presentPids, income, price, advantage, need, pHit, retreatTo, ownsHome, caesarOf, enemyHere, desc };
  // every call with a game state first makes that war's map the one in use (useMap), so two wars on different maps can
  // share one page or one node process (sims, tests, an online room and a saved game)
  for (const k of Object.keys(LR)) { const f = LR[k]; if (typeof f === 'function' && k !== 'newGame' && k !== 'useMap') LR[k] = function (st) { useMap(st); return f.apply(this, arguments); }; }
  Object.assign(LR, { useMap, isOldSave, OLD_SAVE, LRMap, CITY_TRIB, INFL_AT, START, RICH, START_GENS, inflLevel });
  if (typeof module !== 'undefined' && module.exports) module.exports = LR; else root.LR = LR;
})(typeof window !== 'undefined' ? window : globalThis);
