/* Last Stand: 1999 — rules and bots (pure JS, no DOM). A remake of the 1986 area-map game of an America invaded on
 * three fronts. Powers: 0 the United States, 1 the Pacific Dominion (lands from the Pacific), 2 the Sierra Madre Union
 * (crosses the Mexican border), 3 the Atlantic Concord (lands from the Atlantic). Turn order: West, South, East, USA.
 * Invader turn: land reinforcements, first movement, battles, second movement (advance), supply check.
 * US turn: build a laser tower and play partisan cards, first movement, fire lasers, battles, advance.
 * The invaders win by holding 18 of the 30 cities at the end of a US turn; the US wins by holding out (10 rounds by
 * default) or by destroying every invader. Bots only ever look at fog(state, power). */
(function (root) {
  'use strict';
  const LSMap = root.LSMap || (typeof require !== 'undefined' ? require('./map.js') : null);
  const M = LSMap.build();
  const N = M.nodes, NT = M.NT;
  const US = 0, INV = [1, 2, 3], ORDER = [1, 2, 3, 0];
  const POWERS = [
    { id: 0, name: 'United States', short: 'USA', hex: '#2f6fd6', light: '#8fb8ff' },
    { id: 1, name: 'Pacific Dominion', short: 'Pacific', hex: '#c8323a', light: '#ff9a9a', from: 'the Pacific' },
    { id: 2, name: 'Sierra Madre Union', short: 'Sierra', hex: '#e0921c', light: '#ffd08a', from: 'the Mexican border' },
    { id: 3, name: 'Atlantic Concord', short: 'Atlantic', hex: '#8a4fc8', light: '#d2b0ff', from: 'the Atlantic' }
  ];
  const KINDS = ['i', 'p', 'm', 't', 'h', 'b'];
  const KIND = {
    i: { name: 'infantry', one: 'infantry', cls: 'foot', die: 6, m1: 0, m2: 1, worth: 1 },
    p: { name: 'partisans', one: 'partisan', cls: 'foot', die: 6, m1: 0, m2: 1, worth: 0.8 },
    m: { name: 'mobile units', one: 'mobile unit', cls: 'mech', die: 6, m1: 1, m2: 1, worth: 1.3 },
    t: { name: 'hovertanks', one: 'hovertank', cls: 'mech', die: 8, m1: 1, m2: 1, worth: 2 },
    h: { name: 'helicopters', one: 'helicopter', cls: 'air', die: 8, m1: 2, m2: 2, worth: 2.2 },
    b: { name: 'bombers', one: 'bomber', cls: 'air', die: 10, m1: 4, m2: 4, worth: 3 }
  };
  const BY_CLASS = { foot: ['p', 'i'], mech: ['m', 't'], air: ['h', 'b'] };        // cheapest first
  const AIM = { foot: ['foot', 'mech', 'air'], mech: ['mech', 'foot', 'air'], air: ['air', 'mech', 'foot'] };
  const FIRE_ORDER = ['b', 'h', 't', 'm', 'i', 'p'];                              // air, then mechanized, then foot
  const BEST_FIRST = ['b', 'h', 't', 'm', 'i', 'p'];
  const STACK = 5, CITY_GOAL = 18, MAX_LASERS = 12, HAND_MAX = 4, SAFETY_ROUNDS = 25;
  const FIRST_WAVE = { i: 8, p: 0, m: 3, t: 4, h: 3, b: 2 };
  const WAVES = [{ i: 3, t: 2, m: 1, h: 1, b: 1 }, { i: 3, t: 2, m: 1, h: 1, b: 1 }, { i: 3, t: 2, m: 1, h: 1, b: 1 }, { i: 3, t: 1, m: 2, h: 1, b: 1 }, { i: 4, t: 1, m: 1, h: 2, b: 0 }];
  const ARMY = { i: 24, p: 0, m: 9, t: 12, h: 9, b: 6 };
  const PARTISANS = 24;

  // ---------- the US cards (all wording original) ----------
  const C = (title, text, area, units) => ({ title, text, area, units });
  const near = name => ({ near: name }), city = name => ({ city: name }), sector = s => ({ sector: M.SECTORS.indexOf(s) });
  const CARDS = [
    C('Steelworkers take up arms', 'Mill crews in Pittsburgh form a home guard overnight.', city('Pittsburgh'), ['p', 'p', 'p']),
    C('Lakefront brigade', 'Dockworkers and students barricade the Chicago lakefront.', city('Chicago'), ['p', 'p', 'p']),
    C('Mile High militia', 'Ranchers ride into Denver with rifles and pickup trucks.', city('Denver'), ['p', 'p', 't']),
    C('Peachtree resistance', 'Atlanta\'s neighborhoods turn every block into a fort.', city('Atlanta'), ['p', 'p', 'p']),
    C('Lone Star volunteers', 'Dallas fills up with volunteers from across the state.', city('Dallas'), ['p', 'p', 'm']),
    C('Gateway veterans', 'Old soldiers gather on every road out of St. Louis.', near('St. Louis'), ['p', 'p', 'p', 'p']),
    C('Heartland depot', 'A forgotten depot outside Kansas City still has fuel and crews.', city('Kansas City'), ['p', 't', 'm']),
    C('River town patrol', 'Barge crews patrol the Mississippi around Memphis.', city('Memphis'), ['p', 'p', 'p']),
    C('Twin Cities winter guard', 'Snowmobile scouts and hunters hold the north.', city('Minneapolis'), ['p', 'p', 'p']),
    C('Motor City armor', 'Assembly lines in Detroit roll out repaired vehicles.', city('Detroit'), ['t', 'm', 'p']),
    C('Wasatch riflemen', 'Mountain towns send their best shots to Salt Lake City.', city('Salt Lake City'), ['p', 'p', 'p']),
    C('Red dirt cavalry', 'Oklahoma farmers turn tractors into barricades.', city('Oklahoma City'), ['p', 'p', 'p']),
    C('Rally at the capital', 'Every federal guard left standing reports to Washington.', city('Washington'), ['i', 'p', 'p']),
    C('Rangers on the ridgelines', 'Park rangers lead fighters into the high country.', { mountains: true }, ['p', 'p', 'p']),
    C('Hollow and holler', 'Mountain families know trails no invader will ever find.', { mountains: true }, ['p', 'p', 'p']),
    C('Pacific coast uprising', 'Fishing fleets and loggers rise along the coast.', sector('Pacific'), ['p', 'p', 'p']),
    C('Rocky Mountain hideouts', 'Old mining camps fill with fighters.', sector('Rockies'), ['p', 'p', 'p', 'p']),
    C('Prairie fire', 'Grain towns from Dakota to Kansas take up arms.', sector('Plains'), ['p', 'p', 'p', 'p']),
    C('Bayou and backwoods', 'Swamp guides and hunters strike from cover.', sector('South'), ['p', 'p', 'p', 'p']),
    C('Liberty bells ring', 'Church bells across the Northeast call out the militia.', sector('East'), ['p', 'p', 'p', 'p']),
    C('Armor regroups on the plains', 'Scattered tank crews link up at a grain elevator.', sector('Plains'), ['t', 't', 'm']),
    C('Air Guard returns', 'Pilots who escaped the first strikes fly home to the South.', sector('South'), ['h', 'b']),
    C('Carrier pilots ashore', 'Naval aviators with no carrier left join the fight in the East.', sector('East'), ['h', 'h']),
    C('Desert air base reopens', 'A mothballed air base in the Rockies comes back to life.', sector('Rockies'), ['b', 'h']),
    C('Coast guard to the hills', 'Coast guard crews leave their cutters for the Pacific ridges.', sector('Pacific'), ['i', 'm', 'p']),
    C('Major airlift!', 'Transport planes land troops behind enemy lines, even in an occupied city left unguarded.', { anywhere: true, airlift: true }, ['i', 'i', 'p']),
    C('Midnight airdrop', 'Paratroopers drop into a city the enemy left empty.', { anywhere: true, airlift: true }, ['p', 'p', 'm']),
    C('Bluegrass and blue ridge', 'Volunteers pour out of the hills near Atlanta.', near('Atlanta'), ['p', 'p', 'p']),
    C('Front Range fighters', 'Climbers and skiers hold the passes around Denver.', near('Denver'), ['p', 'p', 'p']),
    C('Windy City outskirts', 'Suburbs and farm towns around Chicago arm themselves.', near('Chicago'), ['p', 'p', 'p']),
    C('National mobilization', 'The whole country answers the call.', { anywhere: true }, ['p', 'p', 'h']),
    C('Gulf coast flotilla', 'Shrimp boats ferry fighters to New Orleans.', city('New Orleans'), ['p', 'p', 'm'])
  ];
  const cardArea = id => CARDS[id].area;
  function inArea(area, t) {
    const n = N[t]; if (n.zone) return false;
    if (area.city) return n.name === area.city;
    if (area.near) { const c = N.findIndex(x => x.name === area.near); return N[c].adj.includes(t) && !N[t].zone; }
    if (area.sector != null) return n.sector === area.sector;
    if (area.mountains) return n.mountain;
    return true;
  }
  function cardTargets(st, area) {
    const out = [];
    for (let t = 0; t < NT; t++) {
      if (!inArea(area, t)) continue;
      const k = tot(st.n[t]);
      if (st.own[t] === US) { if (k < STACK) out.push(t); }
      else if (k === 0 && (!N[t].city || area.airlift)) out.push(t);
    }
    return out;
  }

  // ---------- bot personalities ----------
  const PERSONAS = {
    blitz: { side: 'inv', name: 'the Blitz', blurb: 'Hits early and everywhere, even at slim odds.', aggr: -1.5, mass: 0.7, deep: 1.2, laser: 1, guard: 0.3 },
    anvil: { side: 'inv', name: 'the Anvil', blurb: 'Masses huge stacks and only strikes with crushing odds.', aggr: 2.5, mass: 1.6, deep: 0.8, laser: 1, guard: 0.6 },
    raider: { side: 'inv', name: 'the Raider', blurb: 'Helicopters and fast armour grab empty land deep behind the lines.', aggr: 0.5, mass: 0.9, deep: 2, laser: 0.7, guard: 0.3 },
    hunter: { side: 'inv', name: 'the Tower Hunter', blurb: 'Goes after laser towers and big cities first.', aggr: 0.2, mass: 1.1, deep: 1, laser: 2.4, guard: 0.5 },
    fortress: { side: 'us', name: 'the Fortress', blurb: 'Packs every threatened city to the limit and only strikes at easy targets.', aggr: 1.6, guard: 1.25, retake: 1.6, partisan: 0.8, laserFront: 1.4 },
    hammer: { side: 'us', name: 'the Hammer', blurb: 'Counterattacks hard and retakes every city it can.', aggr: 0.8, guard: 0.9, retake: 2.4, partisan: 1, laserFront: 1 },
    guerrilla: { side: 'us', name: 'the Guerrilla', blurb: 'Drops partisans behind the lines to cut the invaders\' supply.', aggr: 1.1, guard: 1, retake: 2, partisan: 1.8, laserFront: 1 }
  };
  const INV_PERSONAS = Object.keys(PERSONAS).filter(k => PERSONAS[k].side === 'inv');
  const US_PERSONAS = Object.keys(PERSONAS).filter(k => PERSONAS[k].side === 'us');
  const persona = (st, pw) => PERSONAS[st.players[st.ctrl[pw]].persona] || (pw === US ? PERSONAS.hammer : PERSONAS.raider);

  // ---------- rng (the game's dice; bots never use it) ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const roll = (st, d) => 1 + Math.floor(rand(st) * d);
  const clone = s => JSON.parse(JSON.stringify(s));
  // the log and the event list only ever grow, and their entries never change: copy them shallowly
  const cloneState = s => { const c = JSON.parse(JSON.stringify(Object.assign({}, s, { log: null, fxq: null, fx: null }))); c.log = s.log.slice(); c.fxq = s.fxq.slice(); c.fx = s.fx; return c; };
  const hash = (...xs) => { let h = 2166136261; for (const x of xs) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

  // ---------- units ----------
  const Z = () => ({ i: 0, p: 0, m: 0, t: 0, h: 0, b: 0 });
  const tot = u => u.i + u.p + u.m + u.t + u.h + u.b;
  const add = (a, b, s) => { for (const k of KINDS) a[k] += (b[k] || 0) * (s || 1); return a; };
  const free = (st, x) => { const u = Z(); for (const k of KINDS) u[k] = Math.max(0, st.n[x][k] - st.mv[x][k]); return u; };
  const unspent = (st, x) => { const u = Z(); for (const k of KINDS) u[k] = Math.max(0, st.n[x][k] - st.sp[x][k]); return u; };
  const desc = u => KINDS.filter(k => u[k]).map(k => `${u[k]} ${u[k] > 1 ? KIND[k].name : KIND[k].one}`).join(', ') || 'nobody';
  const worthOf = u => KINDS.reduce((s, k) => s + (u[k] || 0) * KIND[k].worth, 0);
  const isInv = pw => pw >= 1 && pw <= 3;
  const enemies = (a, b) => a !== b && (a === US || b === US);   // the invaders never fight each other
  const citiesOf = (st, pw) => { let c = 0; for (let t = 0; t < NT; t++) if (N[t].city && st.own[t] === pw) c++; return c; };
  const invCities = st => INV.reduce((s, p) => s + citiesOf(st, p), 0);
  const onBoard = (st, pw) => { let c = 0; for (let x = 0; x < N.length; x++) if (st.own[x] === pw) c += tot(st.n[x]); return c; };
  const alive = (st, pw) => onBoard(st, pw) + tot(st.reserve[pw] || Z()) + (st.turn === pw && st.wave ? tot(st.wave) : 0) > 0;

  // ---------- setup ----------
  // players[0] commands the USA; the rest share the three invaders (1: all three; 2: West+East and South; 3: one each)
  function newGame(opts) {
    const list = (opts.players || []).slice(0, 4);
    if (list.length < 2) throw new Error('Need at least 2 players.');
    const o = Object.assign({ hand: true, supply: true, turnLimit: 10, shortLasers: false }, opts.options || {});
    const st = { v: 0, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'play', round: 1, turn: 1, step: 'land', opts: o,
      players: [], ctrl: [0, 1, 1, 1], own: N.map(n => n.zone ? n.power : US), n: N.map(() => Z()), mv: N.map(() => Z()), sp: N.map(() => Z()), lk: N.map(() => Z()),
      laser: N.map(() => 0), lasersLeft: MAX_LASERS, laserBuilt: false, fired: {}, aimed: {}, attacked: {},
      reserve: [Z(), Z(), Z(), Z()], wave: null, tray: Z(), partisans: PARTISANS, lost: [0, 0, 0, 0], kills: [0, 0, 0, 0], retaken: 0,
      deck: [], discard: [], hand: [], bonus: 0, pending: null, log: [], fx: { seq: 0 }, fxq: [], winner: null, reason: '' };
    st.gid = st.seed;
    const ni = list.length - 1;
    st.ctrl = ni === 1 ? [0, 1, 1, 1] : ni === 2 ? [0, 1, 2, 1] : [0, 1, 2, 3];
    list.forEach((p, i) => {
      const powers = [0, 1, 2, 3].filter(pw => st.ctrl[pw] === i);
      const side = i === 0 ? 'us' : 'inv';
      const okPersona = p.persona && PERSONAS[p.persona] && PERSONAS[p.persona].side === side;
      st.players.push({ id: i, name: String(p.name || (i ? 'Invader ' + i : 'USA')).slice(0, 24), cid: p.cid || null, bot: !!p.bot, persona: p.bot ? (okPersona ? p.persona : null) : null, powers, side });
    });
    // bots without a personality get one at random (seeded)
    const pickFrom = (arr, taken) => { const f = arr.filter(k => !taken.includes(k)); const pool = f.length ? f : arr; return pool[Math.floor(rand(st) * pool.length)]; };
    st.players.forEach(p => { if (p.bot && !p.persona) p.persona = pickFrom(p.side === 'us' ? US_PERSONAS : INV_PERSONAS, st.players.map(q => q.persona)); });
    for (const pw of INV) { st.reserve[pw] = Object.assign(Z(), ARMY); }
    // the US army: two units in every city, dealt from a shuffled muster roll (never two bombers together)
    const roll60 = []; for (const k of KINDS) for (let j = 0; j < ARMY[k]; j++) roll60.push(k);
    for (let i = roll60.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [roll60[i], roll60[j]] = [roll60[j], roll60[i]]; }
    const cities = N.filter(n => n.city).map(n => n.id);
    cities.forEach((c, j) => { st.n[c][roll60[j * 2]]++; st.n[c][roll60[j * 2 + 1]]++; });
    for (const c of cities) if (st.n[c].b > 1) { const d = cities.find(q => st.n[q].b === 0 && st.n[q].i > 0); if (d) { st.n[c].b--; st.n[c].i++; st.n[d].i--; st.n[d].b++; } }
    // the deck
    st.deck = CARDS.map((_, i) => i); shuffle(st, st.deck);
    log(st, `The invasion begins. ${POWERS[1].name}, ${POWERS[2].name} and ${POWERS[3].name} strike at once. They need ${CITY_GOAL} cities${o.turnLimit ? ` within ${o.turnLimit} rounds` : ''}.`, null, true);
    startTurn(st, 1);
    return st;
  }
  function shuffle(st, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 150) st.log.shift(); }
  function snap(st, xs) { const o = {}; for (const x of xs) o[x] = { o: st.own[x], n: Object.assign({}, st.n[x]), l: st.laser[x] }; return o; }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-80); }

  // ---------- turns ----------
  function startTurn(st, pw) {
    st.turn = pw; st.mv = N.map(() => Z()); st.sp = N.map(() => Z()); st.lk = N.map(() => Z()); st.attacked = {}; st.fired = {}; st.aimed = {}; st.pending = null;
    fx(st, 'turn', { pw, round: st.round });
    if (pw === US) {
      st.step = 'reinforce'; st.laserBuilt = false;
      const n = 2 + st.bonus; st.bonus = 0;
      let got = 0; for (let k = 0; k < n; k++) { const c = draw(st); if (c != null) { st.hand.push(c); got++; } }
      fx(st, 'draw', { n: got });
      log(st, `Round ${st.round}: the United States draws ${got} card${got === 1 ? '' : 's'}.`, US);
      return;
    }
    // an invader: this turn's reinforcements
    const R = st.reserve[pw], want = st.round === 1 ? FIRST_WAVE : (WAVES[st.round - 2] || null), w = Z();
    if (want) for (const k of KINDS) { const m = Math.min(R[k], want[k] || 0); w[k] = m; R[k] -= m; }
    // leftovers from earlier waves keep coming, 8 a turn
    let room = (st.round === 1 ? 20 : 8) - tot(w);
    for (const k of ['i', 't', 'm', 'h', 'b']) while (room > 0 && R[k] > 0) { R[k]--; w[k]++; room--; }
    st.wave = w; st.step = 'land';
    if (!tot(w)) { st.wave = null; st.step = 'move'; }
    else { fx(st, 'wave', { pw, u: Object.assign({}, w) }); log(st, `${POWERS[pw].name} brings ${tot(w)} units in from ${POWERS[pw].from}.`, pw); }
    if (!alive(st, pw)) endTurn(st);
  }
  function draw(st) { if (!st.deck.length) { st.deck = shuffle(st, st.discard); st.discard = []; } return st.deck.length ? st.deck.shift() : null; }
  const STEPS = { inv: ['land', 'move', 'battle', 'advance'], us: ['reinforce', 'move', 'laser', 'battle', 'advance'] };
  function nextStep(st) {
    const list = st.turn === US ? STEPS.us : STEPS.inv, i = list.indexOf(st.step);
    if (st.step === 'land' && st.wave) { add(st.reserve[st.turn], st.wave); st.wave = null; }
    if (st.step === 'reinforce') {
      st.pending = null;
      if (!st.opts.hand) { st.discard.push(...st.hand); st.hand = []; }
      while (st.hand.length > HAND_MAX) st.discard.push(st.hand.shift());
    }
    if (i === list.length - 1) return endTurn(st);
    st.step = list[i + 1]; st.mv = N.map(() => Z());
    if (st.step === 'laser' && !st.laser.some((l, x) => l && st.own[x] === US)) return nextStep(st);
    if (st.step === 'advance') st.mv = st.lk.map(u => Object.assign({}, u));
  }
  function endTurn(st) {
    const pw = st.turn;
    if (isInv(pw) && st.opts.supply) supplyCheck(st, pw);
    st.mv = N.map(() => Z());
    if (checkWipe(st)) return;
    if (pw === US) {
      const held = invCities(st);
      if (held >= CITY_GOAL) return finish(st, 'inv', `The invaders hold ${held} cities. America has fallen.`);
      const limit = st.opts.turnLimit || SAFETY_ROUNDS;
      if (st.round >= limit) return finish(st, 'us', `America held out for ${st.round} rounds. The invaders hold only ${held} cities.`);
      st.round++;
      fx(st, 'round', { round: st.round });
    }
    const next = ORDER[(ORDER.indexOf(pw) + 1) % 4];
    startTurn(st, next);
  }
  function checkWipe(st) {
    if (INV.every(p => !alive(st, p))) { finish(st, 'us', 'Every invading army has been destroyed. America is free.'); return true; }
    return false;
  }
  function finish(st, side, reason) {
    st.phase = 'over'; st.winner = side; st.reason = reason; st.step = 'over';
    fx(st, 'over', { winner: side });
    log(st, reason, side === 'us' ? US : null, true);
  }
  function supplyCheck(st, pw) {
    const seen = new Set(), q = [];
    N.forEach((n, x) => { if (n.zone && n.power === pw) { seen.add(x); q.push(x); } });
    while (q.length) { const x = q.shift(); for (const y of N[x].adj) if (!seen.has(y) && st.own[y] === pw) { seen.add(y); q.push(y); } }
    const lost = {}, touched = [];
    for (let x = 0; x < NT; x++) if (st.own[x] === pw && !seen.has(x) && tot(st.n[x])) { lost[x] = Object.assign({}, st.n[x]); st.lost[pw] += tot(st.n[x]); st.n[x] = Z(); touched.push(x); }
    if (touched.length) {
      const k = touched.reduce((s, x) => s + tot(lost[x]), 0);
      fx(st, 'supply', { pw, lost, after: snap(st, touched) });
      log(st, `✂️ Cut off from supply, ${k} ${POWERS[pw].short} unit${k > 1 ? 's' : ''} in ${touched.map(x => N[x].name).join(', ')} surrender${k > 1 ? '' : 's'}.`, pw, true);
    }
  }

  // ---------- movement ----------
  const range = (st, u) => { const key = st.step === 'advance' ? 'm2' : 'm1'; let r = 9; for (const k of KINDS) if (u[k]) r = Math.min(r, KIND[k][key]); return r; };
  // where a group can go from x: map to -> {path, enter} (enter: a vacant enemy territory taken in the advance)
  function reach(st, pw, x, u) {
    const out = new Map(), adv = st.step === 'advance';
    let r = range(st, u);
    if (!adv && (u.i || u.p)) { if (u.i + u.p > u.m) return out; r = 1; }    // mobile units carry one foot unit each
    if (r < 1) return out;
    const n = tot(u), onlyBombers = u.b === n;
    const prev = new Map([[x, -1]]), q = [[x, 0]];
    const pathTo = y => { const p = []; for (let z = y; z !== x; z = prev.get(z)) p.unshift(z); return p; };
    while (q.length) {
      const [y, d] = q.shift(); if (d >= r) continue;
      for (const z of N[y].adj) {
        if (prev.has(z)) continue;
        const o = st.own[z], k = tot(st.n[z]);
        if (o === pw) { prev.set(z, y); q.push([z, d + 1]); if (k + n <= STACK) out.set(z, { path: pathTo(z), enter: false }); continue; }
        // a vacant territory held by the enemy: only in the advance, only as the end of the move, never by bombers alone
        if (adv && !N[z].zone && k === 0 && enemies(pw, o) && !onlyBombers && n <= STACK) { prev.set(z, y); out.set(z, { path: pathTo(z), enter: true }); }
      }
    }
    return out;
  }
  function doMove(st, pw, a) {
    const r = reach(st, pw, a.from, a.u).get(a.to), u = Object.assign(Z(), a.u);
    add(st.n[a.from], u, -1); add(st.n[a.to], u); add(st.mv[a.to], u);
    for (const k of KINDS) st.sp[a.to][k] += Math.min(u[k], st.sp[a.from][k]), st.sp[a.from][k] = Math.max(0, st.sp[a.from][k] - u[k]);
    let cap = null;
    if (r.enter) {
      const prev = st.own[a.to]; st.own[a.to] = pw; cap = { prev, city: N[a.to].city, laser: !!st.laser[a.to] };
      if (st.laser[a.to] && pw !== US) { st.laser[a.to] = 0; }
      if (pw === US && N[a.to].city) { st.bonus++; st.retaken++; }
    }
    fx(st, 'move', { pw, from: a.from, to: a.to, u, path: r.path, cap, after: snap(st, [a.from, a.to]) });
    const P = POWERS[pw];
    if (cap) log(st, cap.prev === US ? `${P.name} takes ${N[a.to].name}${cap.laser ? ' and smashes its laser tower' : ''}.` : `The United States retakes ${N[a.to].name}${N[a.to].city ? ' (a bonus card next turn)' : ''}.`, pw, N[a.to].city);
  }

  // ---------- battles ----------
  // attackers can come from any of your territories (or zones) next to the target, with units that haven't fought yet
  function attackPool(st, pw, at) { const u = Z(); for (const y of N[at].adj) if (st.own[y] === pw) add(u, unspent(st, y)); return u; }
  const classes = u => ({ foot: u.i + u.p > 0, mech: u.m + u.t > 0, air: u.h + u.b > 0 });
  const combinedArms = u => { const c = classes(u); return c.foot && c.mech && c.air; };
  const hard = at => N[at].city || N[at].mountain;
  const needFor = (at, u) => hard(at) && !combinedArms(u) ? 6 : 5;
  const dieOf = (k, units) => (k === 'p' && tot(units) === units.p) ? 8 : KIND[k].die;   // partisans fighting alone roll the d8
  function pickTarget(pool, cls) { for (const c of AIM[cls]) for (const k of BY_CLASS[c]) if (pool[k] > 0) return k; return null; }
  function battle(st, pw, at, u) {
    const D = st.own[at], from = N[at].adj.filter(y => st.own[y] === pw);
    // take attackers from neighbours, the fullest first
    const take = {}; for (const k of KINDS) { let need = u[k]; const src = from.map(y => [y, st.n[y][k] - st.sp[y][k]]).filter(s => s[1] > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]); for (const [y, avail] of src) { if (!need) break; const m = Math.min(need, avail); take[y] = take[y] || Z(); take[y][k] += m; st.sp[y][k] += m; need -= m; } }
    const A = Object.assign(Z(), u), Dn = Object.assign({}, st.n[at]), A0 = Object.assign({}, A), D0 = Object.assign({}, Dn);
    const need = needFor(at, A), combined = combinedArms(A);
    const dShots = [], aShots = [], diseng = Z(), aLost = Z(), dLost = Z(); let retreat = null;
    // the defender fires first
    const firing = []; for (const k of FIRE_ORDER) for (let j = 0; j < Dn[k]; j++) firing.push(k);
    const aFire = Object.assign({}, A);
    for (const k of firing) {
      const d = dieOf(k, D0), r = roll(st, d), s = { k, d, r, res: 'miss' };
      if (r === 1) { const back = BEST_FIRST.find(q => aFire[q] > 0); if (back) { aFire[back]--; diseng[back]++; s.res = 'back'; s.tk = back; } }
      else if (r >= 5) { const tk = pickTarget(A, KIND[k].cls); if (tk) { A[tk]--; aLost[tk]++; if (aFire[tk] > A[tk]) aFire[tk] = A[tk]; s.res = 'hit'; s.tk = tk; } }
      dShots.push(s);
    }
    // the attackers that are left (and still in the fight) fire back
    const afiring = []; for (const k of FIRE_ORDER) for (let j = 0; j < Math.min(aFire[k], A[k]); j++) afiring.push(k);
    for (const k of afiring) {
      const d = dieOf(k, A0), r = roll(st, d), s = { k, d, r, res: 'miss' };
      if (r === 1) { const back = BEST_FIRST.find(q => Dn[q] > 0); if (back) { s.res = 'back'; s.tk = back; Dn[back]--; const to = retreatSpot(st, D, at); if (to != null) { retreat = retreat || []; retreat.push({ k: back, to }); st.n[to][back]++; } else { dLost[back]++; s.res = 'hit'; } } }
      else if (r >= need) { const tk = pickTarget(Dn, KIND[k].cls); if (tk) { Dn[tk]--; dLost[tk]++; s.res = 'hit'; s.tk = tk; } }
      aShots.push(s);
    }
    st.n[at] = Dn;
    // attacker losses come out of the stacks they fought from; disengaged units can't advance
    const lossLeft = Object.assign({}, aLost), dis = Object.assign({}, diseng);
    for (const y of Object.keys(take).map(Number)) for (const k of KINDS) {
      const l = Math.min(lossLeft[k], take[y][k]); st.n[y][k] -= l; st.sp[y][k] -= l; lossLeft[k] -= l;
      const g = Math.min(dis[k], take[y][k] - l); st.lk[y][k] += g; dis[k] -= g;
    }
    st.attacked[at] = 1;
    const al = tot(aLost), dl = tot(dLost);
    st.lost[pw] += al; st.lost[D] += dl; st.kills[pw] += dl; st.kills[D] += al;
    if (D === US) add(st.tray, dLost); if (pw === US) add(st.tray, aLost);
    st.tray.p = 0; // partisans go back to the partisan pool instead
    if (D === US) st.partisans += dLost.p; if (pw === US) st.partisans += aLost.p;
    const touched = [at, ...Object.keys(take).map(Number), ...(retreat || []).map(r => r.to)];
    fx(st, 'battle', { pw, def: D, at, from: Object.keys(take).map(Number), take, A: A0, D: D0, need, combined, dShots, aShots, aLost, dLost, diseng, retreat, cleared: tot(Dn) === 0, after: snap(st, touched) });
    log(st, `⚔️ ${POWERS[pw].short} attacks ${N[at].name} (${desc(A0)} against ${desc(D0)})${need === 6 ? ', without combined arms' : ''}: ${al ? `loses ${al}` : 'no losses'}, ${dl ? `destroys ${dl}` : 'destroys none'}${retreat ? `, ${retreat.length} defender${retreat.length > 1 ? 's' : ''} fall back` : ''}.${tot(Dn) === 0 ? ` ${N[at].name} is clear.` : ''}`, pw, tot(Dn) === 0);
  }
  function retreatSpot(st, D, at) {
    const opts = N[at].adj.filter(y => st.own[y] === D && !st.attacked[y] && y !== at && tot(st.n[y]) < STACK);
    opts.sort((a, b) => tot(st.n[a]) - tot(st.n[b]) || a - b);
    return opts.length ? opts[0] : null;
  }

  // ---------- lasers ----------
  function laserRange(st, from, at) {
    if (!st.opts.shortLasers) return true;
    const seen = new Map([[from, 0]]), q = [from];
    while (q.length) { const x = q.shift(); const d = seen.get(x); if (x === at) return true; if (d >= 3) continue; for (const y of N[x].adj) if (!seen.has(y)) { seen.set(y, d + 1); q.push(y); } }
    return false;
  }
  function laserTargets(st, from) { const out = []; for (let x = 0; x < NT; x++) if (isInv(st.own[x]) && tot(st.n[x]) && !st.aimed[x] && laserRange(st, from, x)) out.push(x); return out; }

  // ---------- legality ----------
  function check(st, pw, a) {
    if (!a || typeof a !== 'object') return 'No action.';
    if (st.phase !== 'play') return 'The war is over.';
    if (st.turn !== pw) return 'It is not your turn.';
    const S = st.step;
    if (a.t === 'next') { if (S === 'reinforce' && st.pending) return 'Finish placing this card first.'; return null; }
    if (S === 'land') {
      if (a.t === 'landAll') return st.wave && tot(st.wave) ? null : 'Nothing left to land.';
      if (a.t !== 'land') return 'Land your reinforcements first.';
      if (!st.wave || !(st.wave[a.k] > 0)) return 'No such unit to land.';
      const z = N[a.at]; if (!z || !z.zone || z.power !== pw) return 'Land in one of your own zones.';
      if (tot(st.n[a.at]) >= STACK) return 'That zone is full (5 units).';
      return null;
    }
    if (S === 'reinforce') {
      if (a.t === 'laserBuild') {
        if (st.laserBuilt) return 'One laser tower a turn.';
        if (st.lasersLeft <= 0) return 'Every laser tower is built.';
        if (!N[a.at] || !N[a.at].city || st.own[a.at] !== US || st.laser[a.at]) return 'Build it in a US city without a tower.';
        if (st.pending) return 'Finish placing this card first.';
        return null;
      }
      if (a.t === 'play') { if (st.pending) return 'Finish placing this card first.'; if (!st.hand.includes(a.card)) return 'That card is not in your hand.'; return null; }
      if (a.t === 'place') { if (!st.pending) return 'Play a card first.'; if (!cardTargets(st, cardArea(st.pending.card)).includes(a.at)) return 'This card can\'t place units there.'; return null; }
      if (a.t === 'placeAll' || a.t === 'skip') return st.pending ? null : 'Play a card first.';
      return 'Build a laser tower and play your cards, then go on.';
    }
    if (a.t === 'move') {
      if (S !== 'move' && S !== 'advance') return 'You can only move in a movement step.';
      if (!N[a.from] || !N[a.to]) return 'No such place.';
      if (st.own[a.from] !== pw) return 'Those are not your units.';
      const u = Object.assign(Z(), a.u || {}); if (!tot(u)) return 'Pick some units.';
      const f = free(st, a.from); for (const k of KINDS) if (!(u[k] >= 0) || u[k] > f[k] || u[k] % 1) return 'Those units have already moved or aren\'t there.';
      if (S === 'move' && (u.i || u.p) && u.i + u.p > u.m) return 'Foot units only move in the first movement when a mobile unit carries them (one each).';
      if (!reach(st, pw, a.from, u).has(a.to)) return 'They can\'t reach there.';
      return null;
    }
    if (a.t === 'fire') {
      if (S !== 'laser') return 'Lasers fire in the laser step.';
      if (!st.laser[a.from] || st.own[a.from] !== US || st.fired[a.from]) return 'That tower can\'t fire now.';
      if (!laserTargets(st, a.from).includes(a.at)) return 'Aim at invader units in a territory no other tower has aimed at this turn.';
      return null;
    }
    if (a.t === 'attack') {
      if (S !== 'battle') return 'Battles happen in the battle step.';
      const at = a.at; if (!N[at] || N[at].zone) return 'Attack a territory.';
      if (!enemies(pw, st.own[at]) || !tot(st.n[at])) return 'Attack enemy units next to your own.';
      if (st.attacked[at]) return 'That territory was already attacked this turn.';
      const u = Object.assign(Z(), a.u || {}); if (!tot(u)) return 'Pick the attackers.';
      const pool = attackPool(st, pw, at); for (const k of KINDS) if (!(u[k] >= 0) || u[k] > pool[k] || u[k] % 1) return 'Not enough fresh units next to it.';
      return null;
    }
    return 'You can\'t do that now.';
  }
  const isLegal = (st, pw, a) => !check(st, pw, a);

  function apply(state, pw, a) {
    const err = check(state, pw, a); if (err) throw new Error(err);
    const st = cloneState(state); st.v++;
    if (a.t === 'next') { nextStep(st); return st; }
    if (a.t === 'land') { st.wave[a.k]--; st.n[a.at][a.k]++; fx(st, 'land', { pw, at: a.at, k: a.k, after: snap(st, [a.at]) }); if (!tot(st.wave)) { st.wave = null; nextStep(st); } return st; }
    if (a.t === 'landAll') {
      const zs = N.filter(n => n.zone && n.power === pw).map(n => n.id);
      for (const k of ['i', 't', 'm', 'h', 'b', 'p']) while (st.wave[k] > 0) { const z = zs.filter(q => tot(st.n[q]) < STACK).sort((x, y) => tot(st.n[x]) - tot(st.n[y]) || x - y)[0]; if (z == null) break; st.wave[k]--; st.n[z][k]++; fx(st, 'land', { pw, at: z, k, after: snap(st, [z]) }); }
      nextStep(st); return st;
    }
    if (a.t === 'laserBuild') { st.laser[a.at] = 1; st.lasersLeft--; st.laserBuilt = true; fx(st, 'laserBuilt', { at: a.at, after: snap(st, [a.at]) }); log(st, `🗼 A laser tower rises over ${N[a.at].name}.`, US); return st; }
    if (a.t === 'play') {
      st.hand = st.hand.filter(c => c !== a.card);
      const c = CARDS[a.card], left = c.units.slice();
      st.pending = { card: a.card, left };
      fx(st, 'card', { card: a.card });
      log(st, `📻 "${c.title}": ${c.text}`, US, true);
      settle(st);
      return st;
    }
    if (a.t === 'place') { placeOne(st, a.at); settle(st); return st; }
    if (a.t === 'placeAll') { while (st.pending) { const ts = cardTargets(st, cardArea(st.pending.card)); if (!ts.length) break; ts.sort((x, y) => (st.own[x] === US ? 1 : 0) - (st.own[y] === US ? 1 : 0) || tot(st.n[x]) - tot(st.n[y]) || x - y); placeOne(st, ts[0]); settle(st); } return st; }
    if (a.t === 'skip') { st.discard.push(st.pending.card); st.pending = null; return st; }
    if (a.t === 'move') { doMove(st, pw, a); return st; }
    if (a.t === 'attack') { battle(st, pw, a.at, Object.assign(Z(), a.u)); return st; }
    if (a.t === 'fire') {
      const tk = BEST_FIRST.find(k => st.n[a.at][k] > 0), r = roll(st, 10), hit = r >= 5, D = st.own[a.at];
      st.fired[a.from] = 1; st.aimed[a.at] = 1;
      if (hit) { st.n[a.at][tk]--; st.lost[D]++; st.kills[US]++; }
      fx(st, 'laser', { from: a.from, at: a.at, r, hit, k: tk, after: snap(st, [a.at]) });
      log(st, `🔆 The ${N[a.from].name} tower fires at ${N[a.at].name}: ${r}, ${hit ? `a ${KIND[tk].one} is destroyed` : 'a miss'}.`, US);
      checkWipe(st);
      return st;
    }
    return st;
  }
  // which unit the card gives next, given what's left in the pools
  function unitFor(st, k) {
    if (k === 'p') { if (st.partisans > 0) return 'p'; return st.tray.i > 0 ? 'i' : null; }
    if (st.tray[k] > 0) return k;
    return st.partisans > 0 ? 'p' : null;     // regulars that aren't in the tray come as partisans instead
  }
  function placeOne(st, at) {
    const P = st.pending, want = P.left.shift(), k = unitFor(st, want);
    if (!k) return;
    if (k === 'p') st.partisans--; else st.tray[k]--;
    const prev = st.own[at];
    st.n[at][k]++;
    let cap = null;
    if (prev !== US) { st.own[at] = US; cap = { prev, city: N[at].city }; if (N[at].city) { st.bonus++; st.retaken++; } }
    fx(st, 'place', { at, k, cap, after: snap(st, [at]) });
    if (cap) log(st, `The United States retakes ${N[at].name}.`, US, N[at].city);
  }
  // drop a card once it's used up, or once nothing more can be placed
  function settle(st) {
    const P = st.pending; if (!P) return;
    while (P.left.length && !unitFor(st, P.left[0])) P.left.shift();
    if (!P.left.length || !cardTargets(st, cardArea(P.card)).length) { st.discard.push(P.card); st.pending = null; }
  }

  // ======================= fog of war =======================
  // what a power may know: the deck's order is unknown to everyone, and the US hand is hidden from the invaders
  // (bots only read what they're given, so a shallow copy with the secrets blanked out is enough)
  function fog(st, pw) {
    const v = Object.assign({}, st, { log: [], fxq: [], fx: { seq: st.fx.seq } });
    v.fogFor = pw; v.seed = 0;
    v.deck = st.deck.map(() => -1);
    v.discard = st.discard.slice();
    if (pw !== US) v.hand = st.hand.map(() => -1);
    v.players = v.players.map((p, i) => Object.assign({}, p, { persona: st.ctrl[pw] === i ? p.persona : null }));
    v.botPersona = st.players[st.ctrl[pw]].persona;
    return v;
  }

  // ======================= bots =======================
  function botAction(real, pw) { return think(fog(real, pw), pw); }
  // a private, deterministic dice sequence for the bot's own "what if" battles
  function lcg(seed) { let x = (seed * 2654435761) >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
  // estimate a battle: chance to clear the defenders, and expected losses (worth) on both sides
  function simBattle(at, A, Dn, seed, trials) {
    const rnd = lcg(seed), need = needFor(at, A), res = { clear: 0, aLoss: 0, dLoss: 0 };
    const T = trials || 40;
    for (let n = 0; n < T; n++) {
      const a = Object.assign({}, A), d = Object.assign({}, Dn), af = Object.assign({}, A);
      for (const k of FIRE_ORDER) for (let j = 0; j < Dn[k]; j++) {
        const r = 1 + Math.floor(rnd() * dieOf(k, Dn));
        if (r === 1) { const q = BEST_FIRST.find(x => af[x] > 0); if (q) af[q]--; }
        else if (r >= 5) { const tk = pickTarget(a, KIND[k].cls); if (tk) { a[tk]--; res.aLoss += KIND[tk].worth; if (af[tk] > a[tk]) af[tk] = a[tk]; } }
      }
      for (const k of FIRE_ORDER) for (let j = 0; j < Math.min(af[k], a[k]); j++) {
        const r = 1 + Math.floor(rnd() * dieOf(k, A));
        if (r === 1) { const q = BEST_FIRST.find(x => d[x] > 0); if (q) d[q]--; }
        else if (r >= need) { const tk = pickTarget(d, KIND[k].cls); if (tk) { d[tk]--; res.dLoss += KIND[tk].worth; } }
      }
      if (!tot(d)) res.clear++;
    }
    res.clear /= T; res.aLoss /= T; res.dLoss /= T; return res;
  }
  const hitPower = (u, need) => KINDS.reduce((s, k) => s + (u[k] || 0) * Math.max(0, (KIND[k].die - (need || 5) + 1) / KIND[k].die), 0);
  // how hard the enemies of pw could hit territory x next turn
  const memo = (st, key, fn) => { const m = st._memo || (Object.defineProperty(st, '_memo', { value: {}, enumerable: false }), st._memo); if (!(key in m)) m[key] = fn(); return m[key]; };
  function threat(st, pw, x) { return memo(st, 'th' + pw + ':' + x + ':' + st.v, () => threat0(st, pw, x)); }
  function threat0(st, pw, x) {
    let s = 0;
    for (const y of N[x].adj) if (enemies(pw, st.own[y])) s += hitPower(st.n[y]);
    if (pw === US) for (let y = 0; y < N.length; y++) if (isInv(st.own[y]) && (st.n[y].b || st.n[y].h) && !N[x].adj.includes(y) && y !== x) { const d = dist(y, x, 4); if (d <= 4) s += st.n[y].b * 0.3 + (d <= 2 ? st.n[y].h * 0.25 : 0); }
    return s;
  }
  // plain graph distance (ignores who holds what), capped
  const DIST = [];
  function dist(a, b, cap) {
    if (!DIST[a]) { const d = new Array(N.length).fill(99), q = [a]; d[a] = 0; while (q.length) { const x = q.shift(); for (const y of N[x].adj) if (d[y] > d[x] + 1) { d[y] = d[x] + 1; q.push(y); } } DIST[a] = d; }
    return Math.min(cap || 99, DIST[a][b]);
  }
  // how much a territory is worth to take
  function prize(st, pw, x) {
    const n = N[x]; let v = n.city ? 10 : n.mountain ? 2.4 : 2;
    if (pw === US) { if (n.city) v += 6 * persona(st, pw).retake; v += cutValue(st, x) * 3 * persona(st, pw).partisan; }
    else { if (st.laser[x]) v += 4 * persona(st, pw).laser; if (n.city) v += 2 * persona(st, pw).laser - 2; }
    return v;
  }
  // for the US: how many invader units would lose supply if this territory were US again
  function cutValue(st, x) { return memo(st, 'cv' + x, () => cutValue0(st, x)); }
  function cutValue0(st, x) {
    const o = st.own[x]; if (!isInv(o) || !st.opts.supply) return 0;
    const seen = new Set(), q = [];
    N.forEach((n, z) => { if (n.zone && n.power === o) { seen.add(z); q.push(z); } });
    while (q.length) { const z = q.shift(); for (const y of N[z].adj) if (y !== x && !seen.has(y) && st.own[y] === o) { seen.add(y); q.push(y); } }
    let c = 0; for (let z = 0; z < NT; z++) if (z !== x && st.own[z] === o && !seen.has(z)) c += tot(st.n[z]);
    return c;
  }

  function think(st, pw) {
    const per = PERSONAS[st.botPersona] || persona(st, pw), S = st.step;
    const salt = (k) => hash(st.gid, st.round, pw, st.v, k);
    if (S === 'land') return botLand(st, pw, per);
    if (S === 'reinforce') return botReinforce(st, pw, per);
    if (S === 'move') return botMove(st, pw, per, salt) || { t: 'next' };
    if (S === 'laser') return botLaser(st, pw) || { t: 'next' };
    if (S === 'battle') return botBattle(st, pw, per) || { t: 'next' };
    if (S === 'advance') return botAdvance(st, pw, per) || { t: 'next' };
    return { t: 'next' };
  }

  // ---- invaders: where to land ----
  function botLand(st, pw, per) {
    const zs = N.filter(n => n.zone && n.power === pw && tot(st.n[n.id]) < STACK).map(n => n.id);
    if (!zs.length || !st.wave) return { t: 'next' };
    const k = ['t', 'h', 'b', 'm', 'i'].find(q => st.wave[q] > 0) || KINDS.find(q => st.wave[q] > 0);
    // score each zone by the prizes it touches, weighed against the defenders there
    const score = z => {
      let s = 0;
      for (const y of N[z].adj) if (!N[y].zone) { const own = st.own[y]; if (own === US) s += prize(st, pw, y) / (1 + hitPower(st.n[y]) * 1.4); else if (own === pw) s += 1.5 + (N[y].city ? 2 : 0); }
      return s * (1 + 0.25 * per.mass * Math.min(4, tot(st.n[z]))) - (tot(st.n[z]) >= STACK - 1 ? 1 : 0);
    };
    zs.sort((a, b) => score(b) - score(a) || a - b);
    return { t: 'land', at: zs[0], k };
  }

  // ---- the US: tower and cards ----
  function botReinforce(st, pw, per) {
    if (st.pending) {
      const ts = cardTargets(st, cardArea(st.pending.card)); if (!ts.length) return { t: 'skip' };
      const val = x => {
        if (st.own[x] !== US) return 8 + cutValue(st, x) * 2 * per.partisan + (N[x].city ? 12 : 0) - threat(st, US, x) * 2;
        const k = unitFor(st, st.pending.left[0]) || 'p', after = add(Object.assign({}, st.n[x]), { [k]: 1 });
        return (holdValue(st, x, after) - holdValue(st, x, st.n[x])) * 3 * per.guard + 0.2 + (N[x].city && !tot(st.n[x]) ? 6 : 0);
      };
      ts.sort((a, b) => val(b) - val(a) || a - b);
      return { t: 'place', at: ts[0] };
    }
    if (!st.laserBuilt && st.lasersLeft > 0) {
      const cs = N.filter(n => n.city && st.own[n.id] === US && !st.laser[n.id]).map(n => n.id);
      if (cs.length) {
        // close to the enemy (to shoot), but not about to fall
        const val = x => { const th = threat(st, US, x), d = Math.min(...N.map((n, y) => isInv(st.own[y]) && tot(st.n[y]) ? dist(x, y, 9) : 9)); return (6 - d) * per.laserFront + tot(st.n[x]) * 0.8 - Math.max(0, th - hitPower(st.n[x]) * 1.5) * 1.2; };
        cs.sort((a, b) => val(b) - val(a) || a - b);
        return { t: 'laserBuild', at: cs[0] };
      }
    }
    // play the card that does the most now; keep the rest (hidden) when holding cards is allowed
    const scored = st.hand.map(c => [c, cardValue(st, c, per)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    for (const [c, v] of scored) if (v > (st.opts.hand && st.hand.length <= 2 && st.round < (st.opts.turnLimit || 99) ? 4 : 0)) return { t: 'play', card: c };
    if (scored.length && (!st.opts.hand || st.hand.length > HAND_MAX)) return { t: 'play', card: scored[0][0] };
    return { t: 'next' };
  }
  function cardValue(st, c, per) {
    const ts = cardTargets(st, cardArea(c)); if (!ts.length) return 0;
    let best = 0; for (const x of ts) { const v = st.own[x] !== US ? 6 + cutValue(st, x) * 1.5 * per.partisan + (N[x].city ? 10 : 0) : (N[x].city ? 2 : 0.5) * (0.5 + threat(st, US, x)); if (v > best) best = v; }
    return best + CARDS[c].units.length;
  }

  // ---- first movement: get next to good targets, and shore up threatened cities ----
  function botMove(st, pw, per) {
    if (pw === US) return usMove(st, per);
    let best = null;
    const mine = []; for (let x = 0; x < N.length; x++) if (st.own[x] === pw && tot(free(st, x))) mine.push(x);
    for (const x of mine) {
      const f = free(st, x);
      // groups: air on its own, mechanized (carrying foot), everything mobile
      const groups = [];
      const air = Object.assign(Z(), { h: f.h, b: f.b }), mech = Object.assign(Z(), { m: f.m, t: f.t, i: Math.min(f.i, f.m), p: Math.min(f.p, Math.max(0, f.m - f.i)) });
      if (tot(air)) groups.push(air); if (f.h) groups.push(Object.assign(Z(), { h: f.h })); if (f.b) groups.push(Object.assign(Z(), { b: f.b }));
      if (tot(mech)) groups.push(mech); if (f.t) groups.push(Object.assign(Z(), { t: f.t })); if (f.m + f.t) groups.push(Object.assign(Z(), { m: f.m, t: f.t }));
      for (const g0 of groups) {
        const r = reach(st, pw, x, g0); if (!r.size) continue;
        const here = posValue(st, pw, x, per, null);
        for (const [to] of r) {
          const room = STACK - tot(st.n[to]); if (room <= 0) continue;
          const g = trim(g0, room);
          const gain = posValue(st, pw, to, per, g) - here - (pw === US ? leaveCost(st, x, g, per) : (N[x].zone ? 0 : leaveCost(st, x, g, per) * 0.5));
          if (gain > 0.6 && (!best || gain > best.gain)) best = { gain, a: { t: 'move', from: x, to, u: g } };
        }
      }
    }
    return best && best.a;
  }
  const trim = (g, room) => { const u = Object.assign(Z(), g); let over = tot(u) - room; for (const k of ['i', 'p', 'm', 'h', 't', 'b']) while (over > 0 && u[k] > 0) { u[k]--; over--; } if (u.i + u.p > u.m) { const ex = u.i + u.p - u.m; u.i = Math.max(0, u.i - ex); u.p = Math.min(u.p, u.m - u.i); } return u; };
  // value of standing at x: next to attractive targets (with friends to attack with), or guarding a city
  function posValue(st, pw, x, per, g) {
    let v = 0;
    const power = hitPower(g || Z()) + 0.0001;
    for (const y of N[x].adj) {
      if (N[y].zone || !enemies(pw, st.own[y])) continue;
      const d = hitPower(st.n[y]), pool = attackPool(st, pw, y), mineNear = hitPower(pool);
      const pz = prize(st, pw, y);
      if (tot(st.n[y])) v += pz * Math.min(1, (mineNear + power) / (1.5 + d * (hard(y) ? 2.2 : 1.6))) * 0.5;
      else v += pz * 0.35;            // empty enemy land to walk into
    }
    if (pw === US && N[x].city) v += threat(st, US, x) * 1.2 * per.guard * Math.min(1, power + 0.3);
    if (pw !== US && !N[x].zone) v += 0.4;    // forward ground
    return v * (g ? Math.min(1, tot(g) / 2 + 0.3) : 1);
  }
  function leaveCost(st, x, g, per) {
    if (!N[x].city || st.own[x] !== US && st.own[x] !== st.turn) return 0;
    const left = tot(st.n[x]) - tot(g), th = threat(st, st.turn, x);
    if (th < 0.3) return 0;
    return (left <= 0 ? 6 : left === 1 ? 2.5 : 0.8) * th * (per.guard || 1);
  }


  // ---- the US defence model: how likely is each territory to fall next turn, and what is it worth ----
  function pclearFast(at, A, D) {
    if (tot(D) <= 0) return 1;
    const na = tot(A); if (na <= 0.01) return 0;
    const need = needFor(at, A), dh = hitPower(D, 5), s = Math.max(0, 1 - dh / na);
    const mean = hitPower(A, need) * s, v = mean * Math.max(0.2, 1 - mean / Math.max(na, 1)) + 0.35;
    const z = (mean - tot(D) + 0.5) / Math.sqrt(v);
    return 1 / (1 + Math.exp(-1.7 * z));
  }
  // invader units that could strike x on their next turns
  function pressure(st, x) {
    return memo(st, 'pr' + x + ':' + st.v, () => {
      const u = Z(), near = new Set(N[x].adj);
      for (const y of N[x].adj) if (isInv(st.own[y])) add(u, st.n[y]);
      for (const y of N[x].adj) for (const z of N[y].adj) if (z !== x && !near.has(z) && isInv(st.own[z])) { near.add(z); const n = st.n[z]; u.t += n.t * 0.5; u.m += n.m * 0.5; u.h += n.h * 0.7; u.b += n.b * 0.7; }
      return u;
    });
  }
  const worthUS = (st, x) => N[x].city ? 10 + (st.laser[x] ? 4 : 0) : N[x].mountain ? 1.6 : 1.2;
  const holdValue = (st, x, D) => worthUS(st, x) * (1 - pclearFast(x, pressure(st, x), D));
  function usMove(st, per) {
    let best = null;
    for (let x = 0; x < NT; x++) {
      if (st.own[x] !== US) continue; const f = free(st, x); if (!tot(f)) continue;
      const groups = [];
      const seen = new Set(); const push = g => { const k = KINDS.map(q => g[q]).join(','); if (tot(g) && !seen.has(k)) { seen.add(k); groups.push(g); } };
      for (const k of ['t', 'm', 'h', 'b']) for (let c = 1; c <= f[k]; c++) push(Object.assign(Z(), { [k]: c }));
      push(Object.assign(Z(), { m: f.m, i: Math.min(f.i, f.m) }));
      if (st.step === 'advance') { for (const k of ['i', 'p']) for (let c = 1; c <= f[k]; c++) push(Object.assign(Z(), { [k]: c })); }
      const here = holdValue(st, x, st.n[x]);
      for (const g of groups) {
        const r = reach(st, US, x, g); if (!r.size) continue;
        const left = add(Object.assign({}, st.n[x]), g, -1), cost = here - holdValue(st, x, left);
        for (const [to, info] of r) {
          if (info.enter) continue;
          const after = add(Object.assign({}, st.n[to]), g);
          let gain = holdValue(st, to, after) - holdValue(st, to, st.n[to]) - cost + (N[to].city && !tot(st.n[to]) ? 2.5 : 0) - (N[x].city && !tot(left) ? 2.5 : 0);
          if (st.step === 'move') gain += posValue(st, US, to, per, g) * 0.25 - posValue(st, US, x, per, null) * 0.25;
          gain *= per.guard;
          if (gain > 0.35 && (!best || gain > best.gain)) best = { gain, a: { t: 'move', from: x, to, u: g } };
        }
      }
    }
    return best && best.a;
  }
  // ---- lasers: snipe the most dangerous stacks ----
  function botLaser(st, pw) {
    const towers = N.filter(n => st.laser[n.id] && st.own[n.id] === US && !st.fired[n.id]).map(n => n.id);
    for (const t of towers) {
      const ts = laserTargets(st, t); if (!ts.length) continue;
      // shoot where it most lowers the danger to US cities (or opens an occupied city to a counterattack)
      const val = x => {
        const u = st.n[x], best = BEST_FIRST.find(k => u[k] > 0), less = add(Object.assign({}, u), { [best]: 1 }, -1);
        let v = KIND[best].worth * 1.5;
        for (const y of N[x].adj) if (st.own[y] === US && N[y].city) { const P = pressure(st, y), P2 = add(Object.assign({}, P), { [best]: 1 }, -1); v += worthUS(st, y) * (pclearFast(y, P, st.n[y]) - pclearFast(y, P2, st.n[y])) * 2; }
        if (N[x].city) { const pool = attackPool(st, US, x); v += 10 * (pclearFast(x, pool, less) - pclearFast(x, pool, u)) * 2; }
        return v;
      };
      ts.sort((a, b) => val(b) - val(a) || a - b);
      return { t: 'fire', from: t, at: ts[0] };
    }
    return null;
  }

  // ---- battles: pick the attack with the best expected value ----
  function botBattle(st, pw, per) {
    let best = null;
    for (let at = 0; at < NT; at++) {
      if (st.attacked[at] || !enemies(pw, st.own[at]) || !tot(st.n[at])) continue;
      const pool = attackPool(st, pw, at); if (!tot(pool)) continue;
      const sim = simBattle(at, pool, st.n[at], hash(st.gid, st.round, pw, at) * 1e9, 48);
      const pz = prize(st, pw, at);
      let ev = sim.clear * pz + sim.dLoss * 1.1 - sim.aLoss * (pw === US ? 1.6 : 0.9);
      if (pw === US && N[at].city) ev += sim.dLoss * 0.6;
      // if we couldn't follow up into it, clearing is worth less
      if (!advanceable(st, pw, at)) ev -= sim.clear * pz * 0.6;
      if (ev > per.aggr && (!best || ev > best.ev)) best = { ev, a: { t: 'attack', at, u: pool } };
    }
    return best && best.a;
  }
  function advanceable(st, pw, at) { for (const y of N[at].adj) if (st.own[y] === pw) { const u = free(st, y); if (u.i + u.p + u.m + u.t + u.h > 0) return true; } return false; }

  // ---- second movement: walk into cleared land, pull up reinforcements, guard what we hold ----
  function botAdvance(st, pw, per) {
    // 1. take empty enemy territory, best prize first
    let best = null;
    for (let x = 0; x < N.length; x++) {
      if (st.own[x] !== pw) continue; const f = free(st, x); if (!tot(f)) continue;
      for (const kinds of [['i'], ['p'], ['m'], ['t'], ['h'], ['i', 'm', 't'], ['i', 'p', 'm', 't', 'h']]) {
        const g = Z(); for (const k of kinds) g[k] = f[k]; if (!tot(g) || g.b === tot(g)) continue;
        const r = reach(st, pw, x, g);
        for (const [to, info] of r) {
          if (!info.enter) continue;
          // send enough to hold it: more where the enemy is close
          const th = threat(st, pw, to);
          const want = Math.max(1, Math.min(STACK, Math.round(1 + th * 1.2)));
          const u = Z(); let left = want;
          for (const k of ['i', 'p', 'm', 't', 'h']) { const m = Math.min(g[k], left); u[k] = m; left -= m; }
          if (!tot(u)) continue;
          const stay = tot(st.n[x]) - tot(u);
          let v = prize(st, pw, to) * (per.deep || 1) - (stay <= 0 && N[x].city ? threat(st, pw, x) * 2 : 0) - th * 0.4;
          if (pw !== US && kinds.length === 1 && kinds[0] === 'h') v -= 0.5;
          if (!best || v > best.v) best = { v, a: { t: 'move', from: x, to, u } };
        }
      }
    }
    if (best && best.v > 0.5) return best.a;
    // 2. move up: from zones and rear areas toward the front (the US: shore up what can be held)
    return pw === US ? usMove(st, per) : botMove(st, pw, per);
  }

  const LS = { M, N, NT, US, INV, ORDER, POWERS, KINDS, KIND, STACK, CITY_GOAL, MAX_LASERS, HAND_MAX, CARDS, PERSONAS, INV_PERSONAS, US_PERSONAS, FIRST_WAVE, ARMY,
    newGame, check, isLegal, apply, botAction, think, fog, reach, attackPool, cardTargets, cardArea, laserTargets, unitFor, free, unspent, tot, desc, Z, add, citiesOf, invCities, onBoard, alive, enemies, isInv,
    needFor, combinedArms, hard, threat, simBattle, hitPower, persona, worthOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = LS; else root.LS = LS;
})(typeof window !== 'undefined' ? window : globalThis);
