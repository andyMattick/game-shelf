/* Iron Fronts — the rules (pure JS, no DOM). A big-box world war game in our own words: buy units, combat moves,
 * battles in rounds of dice, non-combat moves, place new units at factories, collect income. The engine knows no
 * theater by heart: a theater (theaters/*.js) brings its powers, territories, seas, starting units and victory
 * rules, and IFMap builds the board. Bots live in bots.js and only ever see fog(state, power).
 * State is plain JSON (it travels in online rooms); every apply() returns a new state and appends to fxq, the list
 * of events the renderer replays (moves, dice, casualties, captures). */
(function (root) {
  'use strict';
  const IFMap = root.IFMap || (typeof require !== 'undefined' ? require('./map.js') : null);
  if (typeof require !== 'undefined' && typeof window === 'undefined') { for (const f of ['eastern', 'pacific']) { try { require('./theaters/' + f + '.js'); } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; } } }
  const TH = IFMap.theaters;

  // ---------- units ----------
  // att / def: hit on that number or less on a d6. mv: moves a turn. cls: land, air or sea.
  const K = {
    inf: { name: 'Infantry', one: 'infantry', many: 'infantry', short: 'Inf', cost: 3, att: 1, def: 2, mv: 1, cls: 'land' },
    art: { name: 'Artillery', one: 'artillery', many: 'artillery', short: 'Art', cost: 4, att: 2, def: 2, mv: 1, cls: 'land', note: 'Each artillery lifts one attacking infantry to 2.' },
    tank: { name: 'Tank', one: 'tank', many: 'tanks', short: 'Tank', cost: 6, att: 3, def: 3, mv: 2, cls: 'land', note: 'Can drive through empty enemy land and take it on the way.' },
    aa: { name: 'Anti-aircraft gun', one: 'AA gun', many: 'AA guns', short: 'AA', cost: 5, att: 0, def: 0, mv: 1, cls: 'land', note: 'Fires at up to 3 attacking planes in the first round, hitting on a 1. Never attacks; captured with its territory.' },
    ftr: { name: 'Fighter', one: 'fighter', many: 'fighters', short: 'Ftr', cost: 10, att: 3, def: 4, mv: 4, cls: 'air', note: 'Can land on a friendly carrier.' },
    bmb: { name: 'Bomber', one: 'bomber', many: 'bombers', short: 'Bmb', cost: 12, att: 4, def: 1, mv: 6, cls: 'air', note: 'Can bomb an enemy factory instead of attacking (strategic bombing).' },
    sub: { name: 'Submarine', one: 'submarine', many: 'submarines', short: 'Sub', cost: 6, att: 2, def: 1, mv: 2, cls: 'sea', note: 'Fires first, before the enemy shoots back, unless the enemy has a destroyer. Can\'t hit planes. Planes can only hit it with a destroyer along.' },
    dd: { name: 'Destroyer', one: 'destroyer', many: 'destroyers', short: 'Dest', cost: 8, att: 2, def: 2, mv: 2, cls: 'sea', note: 'Takes away enemy submarines\' first strike.' },
    cru: { name: 'Cruiser', one: 'cruiser', many: 'cruisers', short: 'Cru', cost: 12, att: 3, def: 3, mv: 2, cls: 'sea', note: 'Bombards the shore once when troops land from its sea zone.' },
    cv: { name: 'Aircraft carrier', one: 'carrier', many: 'carriers', short: 'Carr', cost: 14, att: 1, def: 2, mv: 2, cls: 'sea', deck: 2, note: 'Carries 2 fighters.' },
    bb: { name: 'Battleship', one: 'battleship', many: 'battleships', short: 'BB', cost: 20, att: 4, def: 4, mv: 2, cls: 'sea', hp: 2, note: 'Takes 2 hits to sink (repaired at the end of each turn). Bombards the shore.' },
    tpt: { name: 'Transport', one: 'transport', many: 'transports', short: 'Tpt', cost: 7, att: 0, def: 0, mv: 2, cls: 'sea', hold: 2, note: 'Carries 2 land units (at most one that isn\'t infantry). Can\'t fight: lost if left alone with enemy warships.' }
  };
  const KINDS = ['inf', 'art', 'tank', 'aa', 'ftr', 'bmb', 'sub', 'dd', 'cru', 'cv', 'bb', 'tpt'];
  const LANDK = KINDS.filter(k => K[k].cls === 'land'), AIRK = KINDS.filter(k => K[k].cls === 'air'), SEAK = KINDS.filter(k => K[k].cls === 'sea');
  const FAC_COST = 15;
  // Signals: special purchases (a codebreakers' hut, a new cipher) and the price of every decoy order after the first
  // stn: an intercept station (simultaneous rounds): one codebreaking die a round, up to CODEBREAK.stn a side
  const XCOST = { fac: FAC_COST, hut: 12, cipher: 10, stn: 10 }, XKEYS = ['fac', 'hut', 'cipher', 'stn'], DECOY_COST = 2, MAX_LVL = 5;
  const isLand = k => K[k].cls === 'land', isAir = k => K[k].cls === 'air', isSea = k => K[k].cls === 'sea';
  const fights = k => K[k].att > 0 || K[k].def > 0;   // AA guns and transports don't

  // ---------- the board for a state (built once per theater) ----------
  const boards = {};
  function board(th) {
    const id = typeof th === 'string' ? th : th.th;
    if (boards[id]) return boards[id];
    const T = TH.byId[id], M = IFMap.build(T), N = M.nodes, NL = M.NL;
    const P = T.powers.map((p, i) => Object.assign({ id: i }, p));
    const pk = {}; P.forEach(p => { pk[p.key] = p.id; });
    // distances: over land (land nodes only), over sea (seas only) and for planes (everything)
    const bfs = (src, ok) => { const d = new Array(N.length).fill(99); d[src] = 0; const q = [src]; while (q.length) { const x = q.shift(); for (const y of N[x].adj) if (d[y] === 99 && ok(y)) { d[y] = d[x] + 1; q.push(y); } } return d; };
    const DA = N.map((_, i) => bfs(i, () => true)), DL = N.map((_, i) => N[i].sea ? null : bfs(i, y => !N[y].sea)), DS = N.map((_, i) => N[i].sea ? bfs(i, y => N[y].sea) : null);
    const coastal = N.map(n => !n.sea && n.adj.some(y => N[y].sea));
    const vcs = N.filter(n => n.vc).map(n => n.id);
    const order = T.order.map(k => pk[k]);
    // Signals sectors (the telegram's "somewhere in the south"): every place belongs to the nearest sector centre
    const SG = T.signals || {}, cosr = Math.cos((T.refLat || 45) * Math.PI / 180);
    const sectors = (SG.sectors || []).map(s => s.name);
    const sector = N.map(n => { let bi = -1, bd = 1e9; (SG.sectors || []).forEach((s, i) => { const d = Math.hypot((n.lon - s.at[0]) * cosr, n.lat - s.at[1]); if (d < bd) { bd = d; bi = i; } }); return bi; });
    // weather regions: named groups of territories and sea zones
    const WX = T.weather || {}, wxRegions = {};
    for (const [name, list] of Object.entries(WX.regions || {})) wxRegions[name] = list.map(nm => { const x = M.idOf(nm); if (x == null || x < 0) throw new Error(`${T.id} weather region ${name}: no place called ${nm}`); return x; });
    // event cards by id
    const cards = {}; for (const c of ((T.events || {}).cards || [])) cards[c.id] = c;
    boards[id] = { T, M, N, NL, P, pk, DA, DL, DS, coastal, vcs, order, sectors, sector, wxRegions, cards };
    return boards[id];
  }
  const B = st => board(st.th);
  const POW = st => B(st).P;
  const nodes = st => B(st).N;
  const idOf = (st, name) => B(st).M.idOf(name);

  // ---------- rng (the game's dice; bots never use it) ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const d6 = st => 1 + Math.floor(rand(st) * 6);
  const cloneState = s => { const c = JSON.parse(JSON.stringify(Object.assign({}, s, { log: null, fxq: null }))); c.log = s.log.slice(); c.fxq = s.fxq.slice(); return c; };

  // ---------- unit helpers (every change goes through these so the location index stays right) ----------
  const Z = () => ({});
  const tot = u => { let s = 0; for (const k in u) s += u[k] || 0; return s; };
  function index(st) {
    if (st._ix && st._ix.m === st._m) return st._ix.at;
    const at = nodes(st).map(() => []);
    for (const u of st.u) at[u.at].push(u);
    Object.defineProperty(st, '_ix', { value: { m: st._m, at }, enumerable: false, configurable: true, writable: true });
    return at;
  }
  const touch = st => { Object.defineProperty(st, '_m', { value: (st._m || 0) + 1, enumerable: false, configurable: true, writable: true }); };
  const unitsAt = (st, x) => index(st)[x];
  const byId = (st, id) => st.u.find(u => u.id === id);
  function addU(st, k, pw, at) { const u = { id: st.nid++, k, pw, at, mv: 0, hit: 0, on: null, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0 }; st.u.push(u); touch(st); return u; }
  function killU(st, u) { const i = st.u.indexOf(u); if (i < 0) return; st.u.splice(i, 1); for (const c of st.u.filter(q => q.on === u.id)) { st.u.splice(st.u.indexOf(c), 1); } touch(st); }
  function moveU(st, u, to) { u.at = to; for (const c of st.u) if (c.on === u.id) c.at = to; touch(st); }
  const count = list => { const o = {}; for (const u of list) o[u.k] = (o[u.k] || 0) + 1; return o; };
  const desc = u => KINDS.filter(k => u[k]).map(k => `${u[k]} ${u[k] > 1 ? K[k].many : K[k].one}`).join(', ') || 'nothing';
  const worth = u => KINDS.reduce((s, k) => s + (u[k] || 0) * K[k].cost, 0);

  // ---------- sides ----------
  const team = (st, pw) => POW(st)[pw].team;
  const isEnemy = (st, a, b) => a !== b && a >= 0 && b >= 0 && POW(st)[a].team !== POW(st)[b].team;
  const friendly = (st, a, b) => a >= 0 && b >= 0 && POW(st)[a].team === POW(st)[b].team;
  const enemyUnitsAt = (st, x, pw) => unitsAt(st, x).filter(u => isEnemy(st, u.pw, pw));
  const mvLeft = u => K[u.k].mv - u.mv;
  const controller = (st, pw) => st.players[st.ctrl[pw]];

  // ---------- setup ----------
  const parseUnits = s => { const o = {}; for (const w of String(s || '').split(/\s+/).filter(Boolean)) { const m = /^([a-z]+)(\d+)$/.exec(w); if (!m || !K[m[1]]) throw new Error('bad unit list ' + s); o[m[1]] = (o[m[1]] || 0) + +m[2]; } return o; };
  // players: [{ name, bot, cid, persona }] in seat order; the theater's seat plan says which powers each seat runs
  function newGame(opts) {
    const T = TH.byId[opts.theater || 'eastern']; if (!T) throw new Error('No such theater.');
    const b = board(T.id), N = b.N, P = b.P;
    const list = (opts.players || []).slice(0, 4), plan = T.seats[list.length];
    if (!plan) throw new Error(`${T.name} is for ${Object.keys(T.seats).join(' or ')} players.`);
    const o = Object.assign({ length: 'short', bombing: true, aid: true, rounds: T.victory.shortRounds, target: 'standard', signals: true, events: true, weather: true }, opts.options || {});
    // the three newer options only work in a theater that brings their data (head starts, decks, weather regions)
    o.signals = !!(o.signals && T.signals); o.events = !!(o.events && T.events); o.weather = !!(o.weather && T.weather);
    o.simul = !!o.simul;   // simultaneous rounds (the lobby's default since Dec 8, 2026); without it, the old take-turns game
    if (![6, 8, 10, 12].includes(+o.rounds)) o.rounds = T.victory.shortRounds; else o.rounds = +o.rounds;
    if (!(o.target in TARGET_STEP)) o.target = 'standard';
    const st = { v: 0, th: T.id, seed: (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0, phase: 'play', round: 1, turn: b.order[0], step: 'buy', opts: o,
      players: [], ctrl: P.map(() => 0), own: N.map(n => n.sea ? -1 : b.pk[n.owner]), orig: N.map(n => n.sea ? -1 : b.pk[n.owner]), fac: N.map(n => n.fac ? 1 : 0),
      u: [], nid: 1, money: P.map(() => 0), inc: P.map(() => 0), cart: {}, held: P.map(() => ({})), placed: {}, capT: {}, battles: [], battle: null, raided: {},
      kills: P.map(() => 0), lost: P.map(() => 0), log: [], fx: { seq: 0 }, fxq: [], winner: null, reason: '' };
    st.gid = st.seed;
    // Signals: each power's codebreaking level against the enemy (0-5) and its points toward the next level
    st.sig = o.signals ? { lvl: P.map(p => Math.max(0, Math.min(MAX_LVL, (T.signals.start || {})[p.key] || 0))), pts: P.map(() => 0), hut: { axis: null, allies: null }, hutPw: { axis: -1, allies: -1 },
      orders: null, decoys: [], sealed: 0, tel: null, reactor: -1, react: null, dev: 0, dig: null } : null;
    // event cards: the deck in play (hidden: its order is the future), this round's card, cards kept for later, effects in force
    st.ev = o.events ? { era: 0, deck: [], used: [], card: null, cardRound: 0, hand: [], mods: [], halt: -1 } : null;
    st.wx = []; st.season = null;
    st.wire = N.map(() => null); st.mf = {}; st.mexp = [];   // barbed wire, (sealed) minefields, minefields found
    st.wins = { axis: 0, allies: 0 }; st.winsDue = { axis: 0, allies: 0 };   // battles won, free picks earned
    plan.forEach((keys, i) => keys.forEach(k => { st.ctrl[b.pk[k]] = i; }));
    list.forEach((p, i) => st.players.push({ id: i, name: String(p.name || 'Player ' + (i + 1)).slice(0, 24), cid: p.cid || null, bot: !!p.bot, persona: p.bot ? (p.persona || null) : null,
      powers: plan[i].map(k => b.pk[k]), team: P[b.pk[plan[i][0]]].team, choose: !p.bot && !!p.choose }));
    // bots without a personality get one at random (seeded), different from each other where possible
    const pers = root.IFBots ? root.IFBots.PERSONAS : null;
    if (pers) st.players.forEach(p => { if (!p.bot || (p.persona && pers[p.persona])) return; const fit = k => pers[k].team === p.team && (!pers[k].th || pers[k].th.includes(T.id)); const pool = Object.keys(pers).filter(k => fit(k) && !st.players.some(q => q.persona === k)); const all = Object.keys(pers).filter(fit); const from = pool.length ? pool : all; p.persona = from[Math.floor(rand(st) * from.length)]; });
    if (o.simul) o.army = 1; else delete o.army;   // marks a war begun with the opening army below (vic keeps older saves on their own target)
    for (const [name, us] of [...Object.entries(T.setup), ...Object.entries((o.simul && T.simulSetup) || {})]) { const x = b.M.idOf(name), u = parseUnits(us); for (const k in u) for (let j = 0; j < u[k]; j++) addU(st, k, st.own[x], x); }
    for (const [name, pk, us] of T.fleets) { const x = b.M.idOf(name), u = parseUnits(us); for (const k in u) for (let j = 0; j < u[k]; j++) addU(st, k, b.pk[pk], x); }
    P.forEach(p => { st.money[p.id] = incomeOf(st, p.id).total + (p.money || 0); });
    log(st, `${T.name}. ${P.filter(p => p.team === 'axis').map(p => p.name).join(' and ')} against ${P.filter(p => p.team === 'allies').map(p => p.name).join(', ')}. ${o.length === 'short' ? `A short war of ${vic(T.id, o).shortRounds} rounds.` : 'To the finish.'}`, null, true);
    newRound(st); ensureDraws(st);
    if (o.simul) simStartRound(st); else startTurn(st, st.turn);
    return st;
  }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 160) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = st.fxq.concat([st.fx]).slice(-90); }
  // what a place looks like now (the renderer applies these after an animation)
  function look(st, x) {
    const by = {}; for (const u of unitsAt(st, x)) { const s = by[u.pw] || (by[u.pw] = { pw: u.pw, u: {}, c: {}, d: 0 }); if (u.on != null) s.c[u.k] = (s.c[u.k] || 0) + 1; else { s.u[u.k] = (s.u[u.k] || 0) + 1; if (u.hit) s.d++; if (isAir(u.k) && u.xp) { const l = aceLevel(u); if (l > 1) s.a = Math.max(s.a || 0, l); } } }
    return { o: st.own[x], f: st.fac[x], s: Object.values(by).sort((a, b) => a.pw - b.pw) };
  }
  const snap = (st, xs) => { const o = {}; for (const x of xs) o[x] = look(st, x); return o; };

  // ---------- income and victory ----------
  function incomeOf(st, pw) {
    const b = B(st), N = b.N, T = b.T, parts = [];
    let land = 0; for (let x = 0; x < b.NL; x++) if (st.own[x] === pw) land += N[x].value;
    parts.push(['Territories', land]);
    const capName = T.territories.find(t => t.cap && b.pk[t.owner] === pw);
    const capLost = capName && st.own[b.M.idOf(capName.name)] !== pw;
    if (T.bonus) for (const p of T.bonus(E, st, pw)) parts.push(p);
    // event cards in force this round (partisans, convoys...)
    if (st.ev) for (const m of st.ev.mods) if (m.kind === 'income' && m.pw === pw) { let n = m.n || 0; if (m.occ) { let k = 0; for (let x = 0; x < b.NL; x++) if (st.own[x] === pw && st.orig[x] >= 0 && isEnemy(st, st.orig[x], pw)) k++; n += Math.max(-(m.max || 99), Math.min(m.max || 99, Math.round(k * m.occ))); } if (n) parts.push([m.name, n]); }
    const total = capLost ? 0 : Math.max(0, parts.reduce((s, p) => s + p[1], 0));
    return { total, parts, capLost };
  }
  const vcCount = (st, tm) => B(st).vcs.filter(x => team(st, st.own[x]) === tm).length;
  const capitalOf = (st, pw) => { const b = B(st), t = b.T.territories.find(q => q.cap && b.pk[q.owner] === pw); return t ? b.M.idOf(t.name) : -1; };
  /* The victory settings in play: the theater's Standard numbers, adjusted by the game's options.
   * opts.rounds: length of a short war (6, 8, 10 or 12). opts.target: 'easier' | 'standard' | 'harder' for the Axis
   * (one victory city fewer or more, in both the short war and the war to the finish). */
  const TARGET_STEP = { easier: -1, standard: 0, harder: 1 };
  function vic(th, o) {
    // simultaneous rounds use the theater's own shift (victory.simul), on top of the easier/standard/harder target
    const V = TH.byId[th].victory, d = (TARGET_STEP[(o && o.target) || 'standard'] || 0) + (o && o.simul ? (!o.army && V.simulOld != null ? V.simulOld : V.simul || 0) : 0), n = board(th).vcs.length;
    const clamp = x => Math.max(1, Math.min(n, x));
    return { shortRounds: (o && +o.rounds) || V.shortRounds, axisShort: clamp(V.axisShort + d), axisFinish: clamp(V.axisFinish + d), alliesFinish: V.alliesFinish,
      finishCap: V.finishCap || 30, capAxis: clamp((V.capAxis != null ? V.capAxis : V.axisShort) + d) };
  }
  function victoryCheck(st, endOfRound) {
    const b = B(st), V = vic(st.th, st.opts), P = b.P;
    // a capital taken: Germany takes Moscow, the Soviets take Berlin, the Allies take Tokyo...
    for (const p of P) { const c = capitalOf(st, p.id); if (c >= 0 && p.capWin !== false && team(st, st.own[c]) !== p.team) return finish(st, p.team === 'axis' ? 'allies' : 'axis', `${P[st.own[c]].name} holds ${b.N[c].vc || b.N[c].name}. ${p.name} has lost its capital.`); }
    for (const tm of ['axis', 'allies']) if (!P.some(p => p.team === tm && alive(st, p.id))) return finish(st, tm === 'axis' ? 'allies' : 'axis', `Every ${tm === 'axis' ? 'Axis' : 'Allied'} army is gone.`);
    if (!endOfRound) return false;
    const ax = vcCount(st, 'axis'), all = b.vcs.length;
    if (st.opts.length === 'short') {
      if (st.round >= V.shortRounds) return finish(st, ax >= V.axisShort ? 'axis' : 'allies', ax >= V.axisShort ? `After ${st.round} rounds the Axis holds ${ax} of the ${all} victory cities (it needed ${V.axisShort}).` : `After ${st.round} rounds the Axis holds only ${ax} of the ${all} victory cities (it needed ${V.axisShort}).`);
    } else {
      if (ax >= V.axisFinish) return finish(st, 'axis', `The Axis holds ${ax} of the ${all} victory cities.`);
      if (V.alliesFinish != null && all - ax >= V.alliesFinish) return finish(st, 'allies', `The Allies hold ${all - ax} of the ${all} victory cities.`);
      if (st.round >= V.finishCap) return finish(st, ax >= V.capAxis ? 'axis' : 'allies', `${V.finishCap} rounds of war: the Axis holds ${ax} of the ${all} victory cities (it needed ${V.capAxis} to win on time).`);
    }
    return false;
  }
  function finish(st, side, reason) { st.phase = 'over'; st.winner = side; st.reason = reason; st.step = 'over'; st.battle = null; fx(st, 'over', { winner: side }); log(st, reason, null, true); return true; }
  function alive(st, pw) { for (let x = 0; x < B(st).NL; x++) if (st.own[x] === pw) return true; return st.u.some(u => u.pw === pw); }

  // ---------- turns ----------
  const STEPS = ['buy', 'orders', 'react', 'combat', 'battle', 'noncombat', 'place'];
  function startTurn(st, pw) {
    st.turn = pw; st.step = 'buy'; st.cart = {}; st.placed = {}; st.capT = {}; st.battles = []; st.battle = null; st.raided = {};
    for (const u of st.u) { u.mv = 0; u.from = null; u.cm = 0; u.ul = 0; u.bomb = 0; u.amph = null; u.raid = 0; u.fought = 0; if (u.mined) delete u.mined; }
    st.mcPass = null;
    if (st.sig) Object.assign(st.sig, { orders: null, decoys: [], sealed: 0, tel: null, reactor: -1, react: null, dev: 0, dig: null });
    if (st.ev) st.ev.halt = haltFor(st, pw);
    fx(st, 'turn', { pw, round: st.round });
    const p = POW(st)[pw];
    if (!alive(st, pw)) return endTurn(st);
    if (p.noBuy) { st.step = 'combat'; if (st.sig) { st.step = 'orders'; st.sig.orders = []; } }
  }
  function nextStep(st) {
    const pw = st.turn;
    if (st.step === 'buy') {
      if (tot(st.cart)) { fx(st, 'buy', { pw, cart: Object.assign({}, st.cart) }); const ex = [st.cart.fac ? st.cart.fac + ' factory' : '', st.cart.hut ? 'a codebreakers\' hut' : '', st.cart.cipher ? 'a new cipher' : ''].filter(Boolean); const un = desc(st.cart); log(st, `${POW(st)[pw].name} buys ${[un === 'nothing' && ex.length ? '' : un].concat(ex).filter(Boolean).join(' and ')}.`, pw); }
      buySpecials(st, pw);
      if (st.sig) { st.step = 'orders'; st.sig.orders = []; return; }
      st.step = 'combat'; return;
    }
    if (st.step === 'orders') { seal(st); return; }
    if (st.step === 'react') { endReact(st); return; }
    const tm = team(st, pw), moved = u => u.mv > 0 && !u.mined && team(st, u.pw) === tm, mine = u => team(st, u.pw) === tm;   // mine checks: this side's ships
    if (st.step === 'combat') { if (st.mcPass !== 'combat' && startMineCheck(st, moved, mine, 'combat')) return; st.mcPass = null; st.step = 'battle'; findBattles(st); startNextBattle(st); return; }
    if (st.step === 'battle') { st.step = 'noncombat'; return; }
    if (st.step === 'noncombat') { if (st.mcPass !== 'noncombat' && startMineCheck(st, moved, mine, 'noncombat')) return; st.mcPass = null; landPlanes(st); const h = st.held[pw]; for (const k in st.cart) h[k] = (h[k] || 0) + st.cart[k]; st.cart = {}; st.step = 'place'; if (!tot(h)) return nextStep(st); return; }
    if (st.step === 'place') return endTurn(st);
  }
  function endTurn(st) {
    const pw = st.turn, b = B(st);
    for (const u of st.u) if (u.hit && u.pw === pw) u.hit = 0; // battleships are repaired
    if (st.ev) st.ev.halt = -1;
    if (st.sig) { st.sig.dig = null; const tm = team(st, pw), h = st.sig.hut[tm]; if (h != null && st.sig.hutPw[tm] === pw && team(st, st.own[h]) === tm) addPts(st, pw, 1, 'the codebreakers\' hut'); }
    if (alive(st, pw)) {
      const inc = incomeOf(st, pw); st.money[pw] += inc.total; st.inc[pw] = inc.total;
      fx(st, 'income', { pw, n: inc.total, parts: inc.parts, capLost: inc.capLost });
      log(st, inc.capLost ? `${POW(st)[pw].name} has lost its capital and collects nothing.` : `${POW(st)[pw].name} collects ${inc.total}${inc.parts.length > 1 ? ` (${inc.parts.filter(p => p[1]).map(p => `${p[0]} ${p[1]}`).join(', ')})` : ''}.`, pw);
    }
    if (victoryCheck(st, false)) return;
    const i = b.order.indexOf(pw);
    if (i === b.order.length - 1) {
      if (victoryCheck(st, true)) return;
      st.round++; fx(st, 'round', { round: st.round });
      newRound(st);
    }
    startTurn(st, b.order[(i + 1) % b.order.length]);
  }

  // ---------- movement ----------
  const inChina = (st, x) => !!nodes(st)[x].china;
  // can units of power pw (with kinds) pass through / stop at land x?
  // China never leaves China: not its land, its sea zones or its sky (sim game 192, Nov 29: a Chinese fighter flew out to sea)
  const restricted = (st, pw, x) => POW(st)[pw].stay === 'china' && !inChina(st, x);
  const warshipBlocks = (st, x, pw, subsOnly) => unitsAt(st, x).some(u => isEnemy(st, u.pw, pw) && isSea(u.k) && u.k !== 'tpt' && (subsOnly ? u.k === 'dd' : u.k !== 'sub'));
  const hasCombat = (st, x, pw) => unitsAt(st, x).some(u => isEnemy(st, u.pw, pw) && fights(u.k) && u.on == null);
  // shortest path for a group from a to b; returns { path, caps } or null. kind: 'land' | 'sea' | 'air'
  function findPath(st, pw, a, b, cls, range, o) {
    o = o || {}; const N = nodes(st), combat = st.step === 'combat';
    if (a === b || range < 1) return null;
    // weather: nothing moves out of a region under weather (moves inside it are fine), nothing passes through it,
    // and planes may not fly into, out of or through it at all
    const W = o.noWx ? NOWX : wxSet(st), inW = W.size ? (x => W.has(x)) : null;
    if (inW && cls === 'air' && (inW(a) || inW(b))) return null;
    const startW = inW ? inW(a) : false;
    const prev = new Map([[a, -1]]), q = [[a, 0]];
    while (q.length) {
      const [x, d] = q.shift(); if (d >= range) continue;
      if (inW && !startW && x !== a && inW(x)) continue;   // entered the weather: it stops there
      for (const y of N[x].adj) {
        if (prev.has(y)) continue;
        if (inW && (cls === 'air' ? inW(y) : startW && !inW(y))) continue;
        const ny = N[y];
        if (cls === 'land') {
          if (ny.sea || restricted(st, pw, y)) continue;
          const fr = friendly(st, st.own[y], pw);
          if (y === b) { prev.set(y, x); return trace(prev, b); }
          // pass through friendly land; tanks may also drive through empty enemy land in the combat move (blitz)
          if (fr && !hasCombat(st, y, pw)) { prev.set(y, x); q.push([y, d + 1]); }
          else if (!fr && o.blitz && combat && !unitsAt(st, y).some(u => isEnemy(st, u.pw, pw))) { prev.set(y, x); q.push([y, d + 1]); }
        } else if (cls === 'sea') {
          if (!ny.sea) continue;
          if (y === b) { prev.set(y, x); return trace(prev, b); }
          if (!warshipBlocks(st, y, pw, o.sub)) { prev.set(y, x); q.push([y, d + 1]); }
        } else {
          prev.set(y, x); if (y === b) return trace(prev, b); q.push([y, d + 1]);
        }
      }
    }
    return null;
  }
  function trace(prev, b) { const p = []; for (let z = b; prev.get(z) !== -1; z = prev.get(z)) p.unshift(z); return p; }
  // planes need somewhere to land: a friendly territory held since the turn began, or a friendly carrier
  function landingOK(st, pw, x, k, extraFtr) {
    const n = nodes(st)[x];
    if (!n.sea) return friendly(st, st.own[x], pw) && !st.capT[x] && !restricted(st, pw, x);
    if (k !== 'ftr' || restricted(st, pw, x)) return false;
    const here = unitsAt(st, x), deck = here.filter(u => u.k === 'cv' && friendly(st, u.pw, pw) && !isEnemy(st, u.pw, pw)).length * 2;
    const f = here.filter(u => u.k === 'ftr' && friendly(st, u.pw, pw)).length + (extraFtr || 0);
    return deck > 0 && f <= deck && !here.some(u => isEnemy(st, u.pw, pw));
  }
  function canLandWithin(st, pw, x, k, r) {
    const D = airDist(st, x), N = nodes(st);
    for (let y = 0; y < N.length; y++) if (D[y] <= r && y !== x && landingOK(st, pw, y, k, 1)) return true;
    // a carrier that is (or will be) close by: the sea zone the plane is in, if it has a carrier
    if (N[x].sea && k === 'ftr' && unitsAt(st, x).some(u => u.k === 'cv' && friendly(st, u.pw, pw))) return true;
    return false;
  }
  // pick the units for a move: the ones with the most movement left
  function pickUnits(st, pw, from, u, cargoOnly, ids) {
    if (ids) {
      if (!Array.isArray(ids) || !ids.length) return null;
      const out = []; for (const id of ids) { const q = byId(st, id); if (!q || q.pw !== pw || q.at !== from || (cargoOnly ? q.on == null : q.on != null) || out.includes(q)) return null; if (cargoOnly) { const t = byId(st, q.on); if (!t || t.ul) return null; } out.push(q); }
      return out;
    }
    const here = unitsAt(st, from).filter(q => q.pw === pw && (cargoOnly ? q.on != null : q.on == null));
    const out = [];
    for (const k of Object.keys(u)) {
      if (!u[k]) continue; if (!K[k] || !(u[k] >= 0) || u[k] % 1) return null;
      let c = here.filter(q => q.k === k);
      if (cargoOnly) c = c.filter(q => { const t = byId(st, q.on); return t && !t.ul; });
      c.sort((a, b) => mvLeft(b) - mvLeft(a) || (b.on != null) - (a.on != null) || a.id - b.id);
      if (k === 'tpt') c.sort((a, b) => mvLeft(b) - mvLeft(a) || cargoOf(st, b).length - cargoOf(st, a).length || a.id - b.id);
      if (c.length < u[k]) return null;
      out.push(...c.slice(0, u[k]));
    }
    return out;
  }
  const cargoOf = (st, t) => st.u.filter(q => q.on === t.id);
  const room = (st, t) => { const c = cargoOf(st, t); return { n: K.tpt.hold - c.length, big: c.some(q => q.k !== 'inf') ? 0 : 1 }; };
  // where loading land units onto transports at sea zone s puts them (null if they don't fit)
  function loadPlan(st, pw, s, list) {
    const ts = unitsAt(st, s).filter(q => q.pw === pw && q.k === 'tpt' && !q.ul).map(t => ({ t, r: room(st, t) })).sort((a, b) => a.r.n - b.r.n || a.t.id - b.t.id);
    const plan = [], big = list.filter(q => q.k !== 'inf'), small = list.filter(q => q.k === 'inf');
    for (const q of big.concat(small)) {
      const slot = ts.find(x => x.r.n > 0 && (q.k === 'inf' || x.r.big > 0)); if (!slot) return null;
      slot.r.n--; if (q.k !== 'inf') slot.r.big--; plan.push([q, slot.t]);
    }
    return plan;
  }

  // what a move would do: { units, path, kind, caps } or an error string
  function moveInfo(st, pw, a) {
    if (st.step === 'plan') return planInfo(st, pw, a);   // a simultaneous plan: attack or move, by where it goes
    const N = nodes(st), combat = st.step === 'combat', from = a.from, to = a.to;
    if (!N[from] || !N[to] || from === to) return 'No such place.';
    const fromSea = N[from].sea, toSea = N[to].sea;
    // unloading cargo from a sea zone
    const idList = Array.isArray(a.ids) ? a.ids.map(id => byId(st, id)) : null;
    if (idList && idList.some(q => !q)) return 'Those units aren\'t there.';
    const unloading = idList ? idList.some(q => q.on != null) : Object.keys(a.u || {}).some(k => isLand(k) && a.u[k]);
    if (fromSea && !toSea && unloading) {
      if (idList ? idList.some(q => q.on == null) : Object.keys(a.u).some(k => !isLand(k) && a.u[k])) return 'Unload troops on their own: planes and ships move separately.';
      if (!N[from].adj.includes(to)) return 'Troops can only land next to their sea zone.';
      if (wxOut(st, from, to)) return wxMsg(st, from);
      const list = pickUnits(st, pw, from, a.u, true, a.ids); if (!list || !list.length) return 'Those troops aren\'t aboard a transport that can still unload.';
      if (restricted(st, pw, to)) return 'Those units can\'t go there.';
      const fr = friendly(st, st.own[to], pw);
      if (combat) {
        if (fr) return 'In the combat move, troops land only on enemy shores. Land on friendly shores in the non-combat move.';
        if (warshipBlocks(st, from, pw, false)) return 'Enemy warships are in this sea zone: clear it before you land troops.';
      } else if (!fr) return 'In the non-combat move, troops can only land on friendly shores.';
      return { units: list, path: [to], kind: 'unload' };
    }
    const list = pickUnits(st, pw, from, a.u || {}, false, a.ids);
    if (!list || !list.length) return 'Those units have already moved or aren\'t there.';
    if (list.some(q => q.k === 'aa') && combat) return 'Anti-aircraft guns only move in the non-combat move.';
    const land = list.filter(q => isLand(q.k)), sea = list.filter(q => isSea(q.k)), air = list.filter(q => isAir(q.k));
    if (land.length && sea.length) return 'Ships and land units move separately.';
    if (!combat && list.some(q => q.cm && !isAir(q.k))) return 'Units that moved in the combat move can\'t move again (only planes can, to land).';
    if (combat && unitsAt(st, from).some(q => isEnemy(st, q.pw, pw))) return 'Those units are in a battle and can\'t leave before it is fought.';
    for (const q of list) if (mvLeft(q) < 1) return 'Those units have no moves left.';
    // loading onto a transport
    if (!fromSea && toSea && land.length) {
      if (air.length) return 'Planes and troops move separately.';
      if (!N[from].adj.includes(to)) return 'Troops board transports in a sea zone next to them.';
      if (wxOut(st, from, to)) return wxMsg(st, from);
      if (unitsAt(st, to).some(q => isEnemy(st, q.pw, pw) && isSea(q.k) && q.k !== 'tpt' && q.k !== 'sub')) return 'Enemy warships are in that sea zone.';
      const plan = loadPlan(st, pw, to, land); if (!plan) return 'Not enough room on your transports there (each carries 2 units, at most one that isn\'t infantry).';
      return { units: list, path: [to], kind: 'load', plan };
    }
    let cls = land.length ? 'land' : sea.length ? 'sea' : 'air';
    if (restricted(st, pw, to)) return 'Chinese units stay inside China.';
    if (combat && land.length && st.ev && st.ev.halt === from) return 'A halt order holds this army where it is this turn.';
    const range = Math.min(...list.map(mvLeft)), blitz = land.length > 0 && land.every(q => q.k === 'tank');
    const P = findPath(st, pw, from, to, cls, range, { blitz, sub: sea.length && sea.every(q => q.k === 'sub') });
    if (!P && wxSet(st).size) { const w = wxWhy(st, pw, from, to, air.length > 0, cls, range, blitz, sea.length && sea.every(q => q.k === 'sub')); if (w) return w; }
    if (P && air.length && cls !== 'air') { for (const y of [from].concat(P)) if (wxSet(st).has(y)) return wxMsg(st, y, true); }
    if (!P) return land.length ? 'They can\'t reach there.' + (land.some(q => q.k !== 'tank') && range < 2 ? ' Infantry and artillery move 1.' : '') : 'They can\'t reach there.';
    const steps = P.length;
    if (air.length && steps > Math.min(...air.map(mvLeft))) return 'Too far for those planes.';
    const enemyHere = unitsAt(st, to).filter(q => isEnemy(st, q.pw, pw));
    const toEnemyLand = !toSea && isEnemy(st, st.own[to], pw);
    if (combat) {
      if (cls === 'land' || (cls === 'air' && !toSea)) {
        if (!toEnemyLand) return cls === 'air' ? 'Planes in the combat move fly to a battle.' : 'In the combat move, land units only go into enemy territory. Move into friendly land in the non-combat move.';
        if (cls === 'air') {
          const raid = a.raid && list.every(q => q.k === 'bmb') && st.opts.bombing && st.fac[to];
          if (!raid && !enemyHere.some(q => fights(q.k) && q.on == null) && !unitsAt(st, to).some(q => q.pw === pw && isLand(q.k))) return 'Planes can only attack a territory with enemy units in it (or join your troops there).';
          if (raid && unitsAt(st, to).some(q => q.pw === pw && !q.raid)) return 'Bombers raid a factory on their own.';
          if (!raid && unitsAt(st, to).some(q => q.pw === pw && q.raid)) return 'Your bombers are raiding that factory; it can\'t also be attacked this turn.';
          for (const q of air) if (!canLandWithin(st, pw, to, q.k, mvLeft(q) - steps)) return `That ${K[q.k].one} would have nowhere to land after the battle.`;
          return { units: list, path: P, kind: raid ? 'raid' : 'move' };
        }
        if (unitsAt(st, to).some(q => q.pw === pw && q.raid)) return 'Your bombers are raiding that factory this turn.';
        for (const q of air) if (!canLandWithin(st, pw, to, q.k, mvLeft(q) - steps)) return `That ${K[q.k].one} would have nowhere to land after the battle.`;
      } else if (cls === 'air') {
        if (!enemyHere.length) return 'Planes in the combat move fly to a battle.';
        if (!enemyHere.some(q => q.k !== 'sub') && !unitsAt(st, to).some(q => q.pw === pw && q.k === 'dd') && !list.some(q => q.k === 'dd')) return 'Planes can\'t find submarines without a destroyer.';
        for (const q of air) if (!canLandWithin(st, pw, to, q.k, mvLeft(q) - steps)) return `That ${K[q.k].one} would have nowhere to land after the battle.`;
      } else { // ships: anywhere they can reach in the combat move (a battle if enemies are there)
        if (enemyHere.length && !sea.some(q => q.k !== 'tpt') && !unitsAt(st, to).some(q => q.pw === pw && fights(q.k))) return 'Transports can\'t attack on their own.';
        for (const q of air) if (!canLandWithin(st, pw, to, q.k, mvLeft(q) - steps)) return `That ${K[q.k].one} would have nowhere to land after the battle.`;
      }
    } else {
      if (enemyHere.length) return 'In the non-combat move, units can\'t go where the enemy is.';
      if (!toSea && !friendly(st, st.own[to], pw)) return 'In the non-combat move, units only go into friendly territory.';
      if (air.length) { const ftr = air.filter(q => q.k === 'ftr').length; for (const q of air) if (!landingOK(st, pw, to, q.k, toSea ? ftr : 0)) return toSea ? (q.k === 'bmb' ? 'Bombers can\'t land on carriers.' : 'Not enough room on friendly carriers there (2 fighters a carrier).') : 'Planes can\'t land in territory taken this turn.'; }
      if (toSea && land.length) return 'Land units board transports from the shore.';
    }
    return { units: list, path: P, kind: 'move' };
  }
  function doMove(st, pw, a) {
    const info = moveInfo(st, pw, a), N = nodes(st), combat = st.step === 'combat';
    const loose = combat && offOrders(st, pw, a, info);
    const from = a.from, to = a.to, uSum = count(info.units), caps = [], capT = [];
    let cargo = {};
    if (info.kind === 'load') {
      for (const [q, t] of info.plan) { if (combat && q.from == null) q.from = from; q.at = to; q.on = t.id; q.mv = K[q.k].mv; q.cm = combat ? 1 : q.cm; }
      touch(st);
    } else if (info.kind === 'unload') {
      const ts = new Set();
      for (const q of info.units) { ts.add(q.on); q.on = null; q.at = to; q.mv = K[q.k].mv; if (combat) { q.cm = 1; q.amph = from; q.from = q.from == null ? from : q.from; } }
      for (const id of ts) { const t = byId(st, id); if (t) t.ul = 1; }
      touch(st);
      if (combat && !hasCombat(st, to, pw)) capT.push(to);
    } else {
      for (const q of info.units) {
        if (combat && q.from == null) q.from = from;
        q.mv += info.path.length; if (combat) q.cm = 1; if (info.kind === 'raid') q.raid = 1;
        if (q.k === 'tpt') for (const c of cargoOf(st, q)) cargo[c.k] = (cargo[c.k] || 0) + 1;
        moveU(st, q, to);
      }
      if (combat && info.units.some(q => isLand(q.k))) {
        for (const y of info.path.slice(0, -1)) if (isEnemy(st, st.own[y], pw)) capT.push(y);   // blitz
        if (!N[to].sea && isEnemy(st, st.own[to], pw) && !hasCombat(st, to, pw)) capT.push(to);
      }
    }
    // the move plays first, then the flags go up on the land it took
    const touched = [from, to].concat(info.path).filter((x, i, l) => l.indexOf(x) === i);
    fx(st, 'move', { pw, from, to, path: info.path, u: uSum, cargo, mode: info.kind, caps: capT.slice(), after: snap(st, touched) });
    if (info.kind === 'unload') log(st, `${POW(st)[pw].short} lands ${desc(uSum)} in ${N[to].name}${combat ? ' (an amphibious assault)' : ''}.`, pw);
    else if (info.kind === 'raid') log(st, `${POW(st)[pw].short} bombers head for the factory in ${N[to].name}.`, pw);
    for (const y of capT) capture(st, y, pw, caps);
    if (loose) leak(st, pw, N[to].vc || N[to].name);
  }
  // land changes hands
  function capture(st, x, pw, caps) {
    const N = nodes(st), prev = st.own[x], P = POW(st);
    let to = pw;
    const o = st.orig[x];
    if (o !== pw && o >= 0 && friendly(st, o, pw) && (st.own[capitalOf(st, o)] === o || capitalOf(st, o) === x)) to = o;   // liberated: back to its ally
    st.own[x] = to; st.capT[x] = 1;
    for (const u of unitsAt(st, x)) if (u.k === 'aa' && isEnemy(st, u.pw, pw)) u.pw = to;   // AA guns are captured
    touch(st);
    // a captured capital hands over its treasury
    let plunder = 0;
    if (capitalOf(st, prev) === x) { plunder = st.money[prev]; st.money[pw] += plunder; st.money[prev] = 0; }
    caps && caps.push(x);
    fx(st, 'capture', { at: x, pw: to, by: pw, prev, plunder, after: snap(st, [x]) });
    log(st, `${P[pw].short} ${to !== pw ? 'liberates' : 'takes'} ${N[x].name}${N[x].vc ? ` (${N[x].vc})` : ''}${to !== pw ? `, back to ${P[to].name}` : ''}${plunder ? ` and seizes ${plunder} from the treasury` : ''}.`, pw, !!N[x].vc);
    if (st.sig && prev >= 0) {
      // codebreaking: a city with an enemy factory gives up its codebooks (3); a victory city is worth 2
      if (st.fac[x]) addPts(st, pw, 3, `codebooks captured in ${N[x].vc || N[x].name}`); else if (N[x].vc) addPts(st, pw, 2, `${N[x].vc} taken`);
      const tm = team(st, prev); if (st.sig.hut[tm] === x && team(st, to) !== tm) { st.sig.hut[tm] = null; st.sig.hutPw[tm] = -1; log(st, `The ${tm === 'axis' ? 'Axis' : 'Allied'} codebreakers' hut in ${N[x].name} is lost.`, pw, true); }
    }
  }

  // ---------- battles ----------
  function findBattles(st) {
    const pw = st.turn, N = nodes(st), list = [];
    for (let x = 0; x < N.length; x++) {
      const mine = unitsAt(st, x).filter(u => u.pw === pw && u.on == null), foes = unitsAt(st, x).filter(u => isEnemy(st, u.pw, pw));
      if (mine.length && mine.every(u => u.raid)) { list.push({ at: x, kind: 'raid' }); continue; }
      if (!mine.length || !foes.length) continue;
      if (!N[x].sea && !foes.some(u => fights(u.k))) continue;
      list.push({ at: x, kind: N[x].sea ? 'sea' : 'land' });
    }
    // sea battles first (so a landing's sea zone is fought over before the landing), then raids, then land
    const ord = { sea: 0, raid: 1, land: 2 };
    list.sort((a, b) => ord[a.kind] - ord[b.kind] || a.at - b.at);
    st.battles = list;
    if (list.length) log(st, `${list.length} battle${list.length > 1 ? 's' : ''}: ${list.map(b => N[b.at].name).join(', ')}.`, pw);
  }
  function startNextBattle(st) {
    if (st.sr) return simNextBattle(st);
    st.battle = null;
    while (st.battles.length) {
      const nb = st.battles.shift(), pw = st.turn, at = nb.at;
      const foes = unitsAt(st, at).filter(u => isEnemy(st, u.pw, pw)), mine = unitsAt(st, at).filter(u => u.pw === pw && u.on == null);
      if (!mine.length || (!foes.length && nb.kind !== 'raid')) continue;
      const D = nb.kind === 'raid' ? st.own[at] : mainDefender(st, at, pw);
      st.battle = { at, kind: nb.kind, A: pw, D, round: 0, stage: 'start', need: [], queue: [], rolls: [], aLost: {}, dLost: {}, amph: mine.some(u => u.amph != null) };
      fx(st, 'battle', { at, A: pw, D, type: nb.kind, a: count(mine), d: count(foes.filter(u => u.on == null)), after: snap(st, [at]) });
      return;
    }
  }
  function mainDefender(st, at, pw) {
    if (!nodes(st)[at].sea && st.own[at] >= 0 && isEnemy(st, st.own[at], pw)) return st.own[at];
    const c = {}; for (const u of unitsAt(st, at)) if (isEnemy(st, u.pw, pw)) c[u.pw] = (c[u.pw] || 0) + K[u.k].cost;
    return +Object.keys(c).sort((a, b) => c[b] - c[a] || a - b)[0];
  }
  // in simultaneous rounds a side is a whole team (b.tA), and a border clash is only the two groups crossing (b.ids)
  const sideUnits = (st, b, side) => (b.ids ? st.u.filter(u => b.ids.includes(u.id)) : unitsAt(st, b.at)).filter(u => u.on == null && (side === 'A' ? (b.tA ? team(st, u.pw) === b.tA : u.pw === b.A) : isEnemy(st, u.pw, b.A)) && (side === 'D' || u.k !== 'aa') && !(nodes(st)[b.at].sea ? isLand(u.k) : isSea(u.k)));
  // who may be hit by a volley of this kind
  const FILTERS = { any: () => true, air: u => isAir(u.k), notAir: u => !isAir(u.k), notSub: u => u.k !== 'sub' };
  const eligible = (st, b, side, f) => sideUnits(st, b, side).filter(u => u.k !== 'aa' && FILTERS[f](u));
  const capacity = list => list.reduce((s, u) => s + (u.k === 'bb' && !u.hit ? 2 : 1), 0);
  // roll a volley: shooters fire at a value; returns dice and hits split by what they may hit
  function volley(st, list, side, round, enemyHasDD, ownHasDD) {
    const dice = [], hits = { any: 0, notAir: 0, notSub: 0 };
    const atk = side === 'A' || !!(st.battle && st.battle.meet);   // two groups that both moved in both attack
    let boost = atk ? list.filter(u => u.k === 'art').length : 0;
    const ord = list.slice().sort((a, b) => KINDS.indexOf(a.k) - KINDS.indexOf(b.k));
    for (const u of ord) {
      let v = atk ? K[u.k].att : K[u.k].def;
      if (atk && u.k === 'inf' && boost > 0) { v = 2; boost--; }
      if (v <= 0) continue;
      v = Math.max(1, Math.min(6, v + battleBonus(st, u, side, round) + aceBonus(u)));
      const r = d6(st), h = r <= v;
      dice.push({ k: u.k, r, v, h });
      if (h) { if (u.k === 'sub') hits.notAir++; else if (isAir(u.k) && !ownHasDD) hits.notSub++; else hits.any++; }
    }
    return { dice, hits };
  }
  function runPhase(st, ph) {
    const b = st.battle, N = nodes(st), A = sideUnits(st, b, 'A'), D = sideUnits(st, b, 'D');
    const aDD = A.some(u => u.k === 'dd'), dDD = D.some(u => u.k === 'dd');
    const roll = { at: b.at, round: b.round, phase: ph, a: [], d: [], bomb: [] };
    if (ph === 'aa') {
      const guns = D.filter(u => u.k === 'aa').length, planes = A.filter(u => isAir(u.k)), n = Math.min(planes.length, guns * 3);
      let h = 0; for (let i = 0; i < n; i++) { const r = d6(st), hit = r === 1; roll.d.push({ k: 'aa', r, v: 1, h: hit }); if (hit) h++; }
      if (h) b.need.push({ side: 'A', n: h, f: 'air' });
    } else if (ph === 'sub') {
      const aS = !dDD ? A.filter(u => u.k === 'sub') : [], dS = !aDD ? D.filter(u => u.k === 'sub') : [];
      b.subsFired = aS.concat(dS).map(u => u.id);
      const va = volley(st, aS, 'A', b.round, dDD, aDD), vd = volley(st, dS, 'D', b.round, aDD, dDD);
      roll.a = va.dice; roll.d = vd.dice;
      if (va.hits.notAir) b.need.push({ side: 'D', n: va.hits.notAir, f: 'notAir' });
      if (vd.hits.notAir) b.need.push({ side: 'A', n: vd.hits.notAir, f: 'notAir' });
    } else if (ph === 'main') {
      const fired = new Set(b.subsFired || []);
      const aF = A.filter(u => !fired.has(u.id)), dF = D.filter(u => !fired.has(u.id) && u.k !== 'aa');
      const va = volley(st, aF, 'A', b.round, dDD, aDD), vd = volley(st, dF, 'D', b.round, aDD, dDD);
      roll.a = va.dice; roll.d = vd.dice;
      // shore bombardment: cruisers and battleships in the sea zone the troops landed from, first round only
      if (b.round === 1 && !N[b.at].sea) {
        const from = new Set(A.filter(u => u.amph != null).map(u => u.amph));
        const ships = st.u.filter(u => u.pw === b.A && from.has(u.at) && (u.k === 'cru' || u.k === 'bb') && !u.fought && !u.bomb);
        for (const s of ships.slice(0, Math.max(0, A.filter(u => u.amph != null).length))) { s.bomb = 1; const r = d6(st), h = r <= K[s.k].att; roll.bomb.push({ k: s.k, r, v: K[s.k].att, h }); if (h) va.hits.any++; }
      }
      // barbed wire: the first round of an attack on wire its builders defend loses one hit
      const wt = !N[b.at].sea && !b.clash && b.round === 1 ? wireOf(st, b.at) : null;
      if (wt && wt === team(st, b.D) && wt !== (b.tA || team(st, b.A))) for (const f of ['any', 'notSub', 'notAir']) if (va.hits[f] > 0) { va.hits[f]--; roll.wire = 1; break; }
      for (const f of ['notAir', 'notSub', 'any']) { if (va.hits[f]) b.need.push({ side: 'D', n: va.hits[f], f }); }
      for (const f of ['notAir', 'notSub', 'any']) { if (vd.hits[f]) b.need.push({ side: 'A', n: vd.hits[f], f }); }
      b.subsFired = [];
    }
    if (ph === 'main' || roll.a.length || roll.d.length || roll.bomb.length) { b.rolls.push(roll); fx(st, 'roll', roll); }
  }
  // casualties: the cheapest first (a battleship's first hit is free; transports last; an attacker keeps its last land unit)
  function autoPick(st, b, need) {
    const list = eligible(st, b, need.side, need.f), pick = {};
    let n = Math.min(need.n, capacity(list));
    const bbs = list.filter(u => u.k === 'bb' && !u.hit);
    for (const u of bbs) { if (!n) break; pick.bb = (pick.bb || 0) + 1; n--; }
    const rest = list.slice().sort((x, y) => (x.k === 'tpt') - (y.k === 'tpt') || K[x.k].cost - K[y.k].cost || (x.k === 'bb' ? -1 : 0) || aceLevel(x) - aceLevel(y));
    if (need.side === 'A' && !nodes(st)[b.at].sea) {
      const landU = rest.filter(u => isLand(u.k)); if (landU.length && rest.some(u => isAir(u.k))) { const keep = landU[landU.length - 1]; rest.splice(rest.indexOf(keep), 1); rest.push(keep); }
    }
    for (const u of rest) { if (!n) break; pick[u.k] = (pick[u.k] || 0) + 1; n--; }
    return pick;
  }
  function pickError(st, b, need, pick) {
    const list = eligible(st, b, need.side, need.f), want = Math.min(need.n, capacity(list));
    let n = 0; for (const k in pick) { if (!K[k] || !(pick[k] >= 0) || pick[k] % 1) return 'Pick whole units.'; n += pick[k]; const c = list.filter(u => u.k === k); if (capacity(c) < pick[k]) return `You don't have that many ${K[k].many} to lose.`; }
    if (n !== want) return `Choose ${want} casualt${want === 1 ? 'y' : 'ies'}.`;
    return null;
  }
  function applyPick(st, b, need, pick) {
    const list = eligible(st, b, need.side, need.f), lost = {}, dmg = {};
    for (const k of KINDS) {
      let n = pick[k] || 0; if (!n) continue;
      const c = list.filter(u => u.k === k);
      if (k === 'bb') {
        // a battleship's first hit only damages it; further hits sink the ones already damaged first
        const und = c.filter(q => !q.hit), was = c.filter(q => q.hit);
        for (const u of und) { if (!n) break; u.hit = 1; n--; dmg.bb = (dmg.bb || 0) + 1; }
        for (const u of was.concat(und)) { if (!n) break; lost.bb = (lost.bb || 0) + 1; n--; killU(st, u); }
        continue;
      }
      for (const u of c.slice().sort((x, y) => aceLevel(x) - aceLevel(y) || x.id - y.id)) { if (!n) break; lost[k] = (lost[k] || 0) + 1; n--; killU(st, u); }
    }
    const pwSide = need.side === 'A' ? b.A : b.D;
    const nLost = tot(lost);
    if (need.side === 'A') { add(b.aLost, lost); st.lost[b.A] += nLost; st.kills[b.D] += nLost; } else { add(b.dLost, lost); st.lost[b.D] += nLost; st.kills[b.A] += nLost; }
    fx(st, 'cas', { at: b.at, side: need.side, pw: pwSide, lost, dmg, after: snap(st, [b.at]) });
  }
  const add = (a, u) => { for (const k in u) a[k] = (a[k] || 0) + u[k]; return a; };
  // a choice is only worth asking for when there is one
  function realChoice(st, b, need) {
    const list = eligible(st, b, need.side, need.f); if (!list.length) return false;
    if (need.n >= capacity(list)) return false;
    const kinds = new Set(list.map(u => u.k + (u.k === 'bb' ? (u.hit ? 'x' : 'o') : '')));
    return kinds.size > 1;
  }
  function chooser(st, b, need) { return controller(st, need.side === 'A' ? b.A : b.D); }
  function advance(st) {
    const b = st.battle;
    for (;;) {
      while (b.need.length) {
        const need = b.need[0];
        if (!eligible(st, b, need.side, need.f).length) { b.need.shift(); continue; }
        const who = chooser(st, b, need);
        if (who.choose && realChoice(st, b, need)) { b.stage = 'need'; return; }
        applyPick(st, b, need, autoPick(st, b, need)); b.need.shift();
      }
      if (!b.queue.length) return endRound(st);
      runPhase(st, b.queue.shift());
    }
  }
  function endRound(st) {
    const b = st.battle, N = nodes(st);
    let A = sideUnits(st, b, 'A'), D = sideUnits(st, b, 'D');
    // transports left alone with enemy warships (or planes) are lost
    for (const [mine, foe, side] of [[A, D, 'A'], [D, A, 'D']]) {
      if (mine.length && mine.every(u => u.k === 'tpt' || u.k === 'aa') && mine.some(u => u.k === 'tpt') && foe.some(u => fights(u.k))) {
        const lost = count(mine.filter(u => u.k === 'tpt')); for (const u of mine.filter(u => u.k === 'tpt')) killU(st, u);
        add(side === 'A' ? b.aLost : b.dLost, lost); st.lost[side === 'A' ? b.A : b.D] += tot(lost); st.kills[side === 'A' ? b.D : b.A] += tot(lost);
        fx(st, 'cas', { at: b.at, side, pw: side === 'A' ? b.A : b.D, lost, dmg: {}, defenceless: 1, after: snap(st, [b.at]) });
      }
    }
    A = sideUnits(st, b, 'A'); D = sideUnits(st, b, 'D');
    const aFight = A.filter(u => fights(u.k)), dFight = D.filter(u => fights(u.k));
    // can either side still hurt the other?
    const canHit = (sh, side, tg) => { const dd = sh.some(q => q.k === 'dd'); return sh.some(s => (side === 'A' ? K[s.k].att : K[s.k].def) > 0 && tg.some(t => t.k !== 'aa' && !(s.k === 'sub' && isAir(t.k)) && !(isAir(s.k) && t.k === 'sub' && !dd))); };
    let over = null;
    if (!aFight.length) over = 'D';
    else if (!dFight.length) over = 'A';
    else if (!canHit(A, 'A', D) && !canHit(D, 'D', A)) over = 'none';
    else if (b.round >= 25) over = 'none';
    if (over) return endBattle(st, over);
    b.stage = 'decide';
    if (st.sr) simDecide(st);
  }
  function endBattle(st, win) {
    const b = st.battle, N = nodes(st), pw = b.A, at = b.at, caps = [];
    const A = sideUnits(st, b, 'A');
    battleWon(st, b, win);
    if (st.sr) simBattleOver(st, b, win);
    if (win === 'A' && !N[at].sea && !b.clash && A.some(u => isLand(u.k))) capture(st, at, pw, caps);
    for (const u of unitsAt(st, at)) if (u.pw === pw || isEnemy(st, u.pw, pw)) u.fought = 1;
    // defending fighters whose carrier went down fly to a friendly shore next door, or are lost
    if (N[at].sea) for (const dp of new Set(unitsAt(st, at).filter(u => isEnemy(st, u.pw, pw) && u.k === 'ftr').map(u => u.pw))) {
      const f = unitsAt(st, at).filter(u => u.pw === dp && u.k === 'ftr'), deck = unitsAt(st, at).filter(u => u.k === 'cv' && friendly(st, u.pw, dp)).length * 2;
      for (const u of f.slice(deck)) { const land = N[at].adj.find(y => !N[y].sea && friendly(st, st.own[y], dp) && !restricted(st, dp, y)); if (land != null) { moveU(st, u, land); fx(st, 'move', { pw: dp, from: at, to: land, path: [land], u: { ftr: 1 }, cargo: {}, mode: 'move', caps: [], after: snap(st, [at, land]) }); } else { killU(st, u); st.lost[dp]++; fx(st, 'lost', { pw: dp, at, u: { ftr: 1 }, after: snap(st, [at]) }); } }
    }
    // codebreaking: a battle won in which the enemy lost a tank, bomber, carrier or battleship (prisoners, wrecks, papers)
    if (st.sig && (win === 'A' || win === 'D') && !b.ptDone) { const lost = win === 'A' ? b.dLost : b.aLost; if (['tank', 'bmb', 'cv', 'bb'].some(k => lost[k])) { b.ptDone = 1; addPts(st, win === 'A' ? pw : b.D, 1, `papers taken at ${N[at].name}`); } }
    if (st.ev && b.once) st.ev.mods = st.ev.mods.filter(m => !b.once.includes(m.id));
    fx(st, 'battleEnd', { at, A: pw, D: b.D, win, cap: caps.length > 0, aLost: b.aLost, dLost: b.dLost, rounds: b.round, after: snap(st, [at]) });
    const P = POW(st);
    log(st, `⚔️ ${b.clash ? `Border clash, ${N[at].name}–${N[b.to].name}` : N[at].name}: ${win === 'A' ? `${P[pw].short} wins` : win === 'D' ? `${P[b.D].short} ${b.meet ? 'wins' : 'holds'}` : 'neither side can finish it'} after ${b.round} round${b.round === 1 ? '' : 's'} (${P[pw].short} lost ${desc(b.aLost)}; ${P[b.D].short} lost ${desc(b.dLost)}).`, pw, caps.length > 0 || tot(b.aLost) + tot(b.dLost) > 5);
    startNextBattle(st);
  }
  function raid(st) {
    const b = st.battle, N = nodes(st), at = b.at, bombers = unitsAt(st, at).filter(u => (b.tA ? team(st, u.pw) === b.tA : u.pw === b.A) && u.raid), def = st.own[at];
    const guns = unitsAt(st, at).filter(u => u.k === 'aa' && isEnemy(st, u.pw, b.A)).length;
    const roll = { at, round: 1, phase: 'raid', a: [], d: [], bomb: [] };
    let shot = 0; for (let i = 0; i < Math.min(bombers.length, guns * 3); i++) { const r = d6(st); roll.d.push({ k: 'aa', r, v: 1, h: r === 1 }); if (r === 1) shot++; }
    const lost = {}; for (const u of bombers.slice(0, shot)) { killU(st, u); lost.bmb = (lost.bmb || 0) + 1; }
    let dmg = 0; for (const u of bombers.slice(shot)) { const r = d6(st); roll.a.push({ k: 'bmb', r, v: 6, h: true }); dmg += r; }
    dmg = Math.min(dmg, N[at].value || 1, st.money[def]);
    st.money[def] -= dmg; st.lost[b.A] += shot; st.kills[def] += shot;
    b.rolls.push(roll); fx(st, 'roll', roll);
    if (shot) fx(st, 'cas', { at, side: 'A', pw: b.A, lost, dmg: {}, after: snap(st, [at]) });
    for (const u of bombers.slice(shot)) { u.raid = 0; u.fought = 1; }
    b.aLost = lost; b.round = 1;
    fx(st, 'raid', { at, pw: b.A, def, dmg, after: snap(st, [at]) });
    log(st, `💣 ${POW(st)[b.A].short} bombers raid ${N[at].name}: ${dmg} lost from ${POW(st)[def].short} production${shot ? `, ${shot} bomber${shot > 1 ? 's' : ''} shot down` : ''}.`, b.A);
    startNextBattle(st);
  }
  function fightRound(st) {
    const b = st.battle, N = nodes(st);
    if (b.kind === 'raid') return raid(st);
    if (!b.round) { const aces = sideUnits(st, b, 'A').concat(sideUnits(st, b, 'D')).filter(u => aceLevel(u) >= 2); if (aces.length) log(st, `✈ Aces over ${N[b.at].name}: ${aces.map(u => `${POW(st)[u.pw].short} ${K[u.k].one} (Ace level ${aceLevel(u)})`).join(', ')}.`, null); }
    b.round++; b.stage = 'fight';
    const A = sideUnits(st, b, 'A'), D = sideUnits(st, b, 'D');
    b.queue = [];
    if (b.round === 1 && !N[b.at].sea && D.some(u => u.k === 'aa') && A.some(u => isAir(u.k))) b.queue.push('aa');
    const aDD = A.some(u => u.k === 'dd'), dDD = D.some(u => u.k === 'dd');
    if ((A.some(u => u.k === 'sub') && !dDD) || (D.some(u => u.k === 'sub') && !aDD)) b.queue.push('sub');
    b.queue.push('main');
    advance(st);
  }
  // ---------- pulling back: the coward's roll (Andy, Dec 12, 14:22: "we should be able to disengage with a cowards roll") ----------
  /* In any decide stage either side may try to pull back, in both modes. One die for the side that leaves: RETREAT.need
   * or more gets away clean (one less when every leaving unit moves 2 or more, one more when it is outnumbered by the
   * enemy's fighting units; never below min or above max). On a failure the enemy fires once more, free, at the leaving
   * units only (attackers at their attack, defenders at their defence; nobody fires back), cheapest lost first; then the
   * survivors leave anyway. Attackers go back where they came from; defenders to a next-door place of their own with
   * no enemy in it (ships: a sea zone with no enemy warships), leaving the space to the attacker. Troops that landed from
   * the sea still can't pull back. */
  const RETREAT = { need: 4, fast: 1, out: 1, min: 2, max: 6 };
  function retreatNeed(st, b, side, leaving) {
    const foe = sideUnits(st, b, side === 'A' ? 'D' : 'A').filter(u => u.on == null && fights(u.k)).length;
    let n = RETREAT.need; if (leaving.length && leaving.every(u => K[u.k].mv >= 2)) n -= RETREAT.fast; if (leaving.length < foe) n += RETREAT.out;
    return Math.max(RETREAT.min, Math.min(RETREAT.max, n));
  }
  // a defender's way out: a next-door place of its side with no enemy in it (ships: a sea zone free of enemy warships)
  function defRetreatTo(st, b, u) {
    const N = nodes(st); if (b.clash || u.on != null) return null;
    const foeAt = y => unitsAt(st, y).some(q => isEnemy(st, q.pw, u.pw) && q.on == null && fights(q.k));
    const ok = y => y !== b.at && (isSea(u.k) ? N[y].sea : !N[y].sea && friendly(st, st.own[y], u.pw) && !restricted(st, u.pw, y)) && !foeAt(y);
    const l = N[b.at].adj.filter(ok).sort((x, y) => x - y); return l.length ? l[0] : null;
  }
  // the free round of fire on a side that failed its roll: [lost by kind]
  function freeShot(st, b, side, leaving) {
    const oth = side === 'A' ? 'D' : 'A', N = nodes(st), sea = N[b.at].sea;
    const shooters = sideUnits(st, b, oth).filter(u => u.on == null && fights(u.k) && u.k !== 'aa');
    const roll = { at: b.at, round: b.round, phase: 'coward', a: [], d: [], bomb: [] }, arr = oth === 'A' ? roll.a : roll.d;
    let hits = 0;
    for (const u of shooters) { const v = oth === 'A' ? K[u.k].att : K[u.k].def; if (!v || (!sea && isSea(u.k))) continue; const r = d6(st); arr.push({ k: u.k, r, v, h: r <= v }); if (r <= v) hits++; }
    b.rolls.push(roll); fx(st, 'roll', roll);
    const lost = {}, dmg = {};
    for (const u of leaving) { if (!hits) break; if (u.k === 'bb' && !u.hit && st.u.includes(u)) { u.hit = 1; dmg.bb = (dmg.bb || 0) + 1; hits--; } }
    const order = leaving.filter(u => st.u.includes(u)).sort((x, y) => (x.k === 'tpt') - (y.k === 'tpt') || K[x.k].cost - K[y.k].cost || x.id - y.id);
    for (const u of order) { if (!hits) break; lost[u.k] = (lost[u.k] || 0) + 1; hits--; killU(st, u); }
    const n = tot(lost), pw = side === 'A' ? b.A : b.D, opw = side === 'A' ? b.D : b.A;
    if (n) { st.lost[pw] += n; st.kills[opw] += n; const L = side === 'A' ? b.aLost : b.dLost; for (const k in lost) L[k] = (L[k] || 0) + lost[k]; fx(st, 'cas', { at: b.at, side, pw, lost, dmg, after: snap(st, [b.at]) }); }
    return lost;
  }
  // roll for a side that pulls back: the units that are still alive to leave
  function cowardRoll(st, b, side, leaving) {
    const N = nodes(st), pw = side === 'A' ? b.A : b.D, need = retreatNeed(st, b, side, leaving), r = d6(st), ok = r >= need;
    const lost = ok ? {} : freeShot(st, b, side, leaving);
    fx(st, 'coward', { at: b.at, pw, side, need, r, ok, lost, after: snap(st, [b.at]) });
    log(st, `🎲 ${POW(st)[pw].short} pulls back from ${N[b.at].name}: needs ${need}+, rolls ${r}: ${ok ? 'a clean getaway' : `caught, and the enemy fires once more${tot(lost) ? ` (${desc(lost)} lost)` : ' (no hits)'}`}.`, pw, true);
    return leaving.filter(u => st.u.includes(u));
  }
  // Take turns: can the defender pull back now (after a round of fire, once the attacker presses on)?
  function canRetreatD(st, b) {
    if (!b || b.kind === 'raid' || b.clash || !b.round || wxSet(st).has(b.at)) return false;
    return sideUnits(st, b, 'D').some(u => fights(u.k) && defRetreatTo(st, b, u) != null);
  }
  function retreatD(st) {
    const b = st.battle, N = nodes(st), moves = {};
    let list = sideUnits(st, b, 'D').filter(u => u.on == null && defRetreatTo(st, b, u) != null);
    list = cowardRoll(st, b, 'D', list);
    for (const u of list) { const to = defRetreatTo(st, b, u); if (to == null) continue; moveU(st, u, to); (moves[to] || (moves[to] = {}))[u.k] = (moves[to][u.k] || 0) + 1; }
    fx(st, 'retreat', { at: b.at, pw: b.D, moves: Object.keys(moves).map(x => ({ to: +x, u: moves[x] })), after: snap(st, [b.at].concat(Object.keys(moves).map(Number))) });
    log(st, `${POW(st)[b.D].short} pulls out of ${N[b.at].name}.`, b.D);
    if (sideUnits(st, b, 'D').some(u => fights(u.k))) { b.stage = 'decide'; return; }   // units with nowhere to go fight on
    endBattle(st, 'A');
  }
  function retreat(st) {
    const b = st.battle, N = nodes(st), moves = {};
    const A = cowardRoll(st, b, 'A', sideUnits(st, b, 'A').filter(u => u.amph == null && u.on == null && u.from != null && u.from !== b.at));
    for (const u of A) { const to = u.from != null ? u.from : b.at; if (to === b.at) continue; moveU(st, u, to); (moves[to] || (moves[to] = {}))[u.k] = (moves[to][u.k] || 0) + 1; }
    const touched = [b.at].concat(Object.keys(moves).map(Number));
    fx(st, 'retreat', { at: b.at, pw: b.A, moves: Object.keys(moves).map(x => ({ to: +x, u: moves[x] })), after: snap(st, touched) });
    log(st, `${POW(st)[b.A].short} pulls back from ${N[b.at].name}.`, b.A);
    if (st.sig && !b.ptDone) { b.ptDone = 1; addPts(st, b.D, 1, `the enemy pulled back from ${N[b.at].name}`); }
    if (sideUnits(st, b, 'A').some(u => fights(u.k))) { b.stage = 'decide'; return; }   // troops landed from the sea can't retreat
    endBattle(st, 'D');
  }

  // ---------- the end of the non-combat move: planes with nowhere to land are lost ----------
  function landPlanes(st) {
    const pw = st.turn, N = nodes(st);
    for (let x = 0; x < N.length; x++) {
      const planes = unitsAt(st, x).filter(u => u.pw === pw && isAir(u.k)); if (!planes.length) continue;
      let lost = [];
      if (!N[x].sea) { if (!landingOK(st, pw, x, 'bmb')) lost = planes; }
      else { lost = planes.filter(u => u.k === 'bmb'); const f = planes.filter(u => u.k === 'ftr'); const deck = unitsAt(st, x).filter(u => u.k === 'cv' && friendly(st, u.pw, pw)).length * 2 - unitsAt(st, x).filter(u => u.k === 'ftr' && u.pw !== pw && friendly(st, u.pw, pw)).length; lost = lost.concat(f.slice(Math.max(0, deck))); }
      if (!lost.length) continue;
      const c = count(lost); for (const u of lost) killU(st, u); st.lost[pw] += lost.length;
      fx(st, 'lost', { pw, at: x, u: c, after: snap(st, [x]) });
      log(st, `${POW(st)[pw].short} loses ${desc(c)} with nowhere to land near ${N[x].name}.`, pw, true);
    }
  }

  // ---------- placing new units ----------
  const placeLimit = (st, x) => Math.max(1, nodes(st)[x].value);
  function placeSpots(st, pw, k) {
    const N = nodes(st), P = POW(st)[pw], out = [];
    if (k === 'fac') { for (let x = 0; x < B(st).NL; x++) if (st.own[x] === pw && !st.fac[x] && !st.capT[x] && st.orig[x] === pw && N[x].value >= 1) out.push(x); return out; }
    if (k === 'stn') { for (let x = 0; x < B(st).NL; x++) if (st.own[x] === pw && !(st.stn && st.stn[x]) && !st.capT[x] && st.orig[x] === pw && N[x].value >= 1) out.push(x); return out; }
    if (P.noFactory) { if (k !== 'inf') return out; for (let x = 0; x < B(st).NL; x++) if (st.own[x] === pw && !st.capT[x] && (!P.stay || !restricted(st, pw, x)) && (st.placed[x] || 0) < 2) out.push(x); return out; }
    const facs = []; for (let x = 0; x < B(st).NL; x++) if (st.own[x] === pw && st.fac[x] && !st.capT[x] && (st.placed[x] || 0) < placeLimit(st, x)) facs.push(x);
    if (isSea(k)) { const s = new Set(); for (const f of facs) for (const y of N[f].adj) if (N[y].sea && !unitsAt(st, y).some(u => isEnemy(st, u.pw, pw))) s.add(y); return [...s].sort((a, b) => a - b); }
    return facs;
  }
  function placeFactoryFor(st, pw, at, k) {
    const N = nodes(st);
    if (!isSea(k)) return at;
    return N[at].adj.filter(f => !N[f].sea && st.own[f] === pw && st.fac[f] && !st.capT[f] && (st.placed[f] || 0) < placeLimit(st, f)).sort((a, b) => (placeLimit(st, b) - (st.placed[b] || 0)) - (placeLimit(st, a) - (st.placed[a] || 0)) || a - b)[0];
  }
  function doPlace(st, pw, at, k, n) {
    const h = st.held[pw], N = nodes(st);
    for (let i = 0; i < n; i++) {
      if (k === 'fac') { st.fac[at] = 1; h.fac--; touch(st); continue; }
      if (k === 'stn') { if (!st.stn) st.stn = nodes(st).map(() => 0); st.stn[at] = 1; h.stn--; log(st, `📡 ${POW(st)[pw].name} builds an intercept station in ${N[at].name}.`, pw, true); continue; }
      const f = placeFactoryFor(st, pw, at, k); st.placed[f] = (st.placed[f] || 0) + 1; h[k]--;
      const u = addU(st, k, pw, at); u.mv = K[k].mv; u.cm = 1; // placed units can't move this turn
    }
    for (const q in h) if (!h[q]) delete h[q];
    fx(st, 'place', { pw, at, k, n, after: snap(st, [at]) });
  }
  function autoPlace(st, pw) {
    const h = st.held[pw], N = nodes(st);
    // land units to the factories closest to the enemy; ships to the zone next to the busiest coastal factory
    const front = x => { let d = 99; for (let y = 0; y < B(st).NL; y++) if (isEnemy(st, st.own[y], pw)) d = Math.min(d, B(st).DA[x][y]); return d; };
    for (const k of ['fac', 'stn', 'bb', 'cv', 'cru', 'dd', 'sub', 'tpt', 'tank', 'art', 'ftr', 'bmb', 'aa', 'inf']) {
      while (h[k] > 0) {
        const spots = placeSpots(st, pw, k); if (!spots.length) break;
        spots.sort((a, b) => front(a) - front(b) || (k === 'fac' ? N[b].value - N[a].value : 0) || a - b);
        doPlace(st, pw, spots[0], k, 1);
      }
    }
  }

  // ======================= Signals, event cards and weather =======================
  const hsh = (...xs) => { let h = 2166136261; for (const x of xs) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; } return h >>> 0; };
  const enemiesOf = (st, pw) => POW(st).filter(p => isEnemy(st, p.id, pw)).map(p => p.id);

  // ---------- weather ----------
  const NOWX = new Set();
  function wxSet(st) {
    if (!st.wx || !st.wx.length) return NOWX;
    const key = st.round + ':' + st.wx.map(w => w.id).join(',');
    if (st._wxc && st._wxc.key === key) return st._wxc.set;
    const set = new Set(); for (const w of st.wx) for (const x of w.nodes) set.add(x);
    Object.defineProperty(st, '_wxc', { value: { key, set, air: {} }, enumerable: false, configurable: true, writable: true });
    return set;
  }
  const wxAt = (st, x) => (st.wx || []).find(w => w.nodes.includes(x)) || null;
  const wxOut = (st, from, to) => { const W = wxSet(st); return W.has(from) && !W.has(to); };
  function wxMsg(st, x, air) { const w = wxAt(st, x); const nm = w ? `${w.name} over ${w.region}` : 'Weather'; return air ? `${nm}: planes can't fly into, out of or through it this round.` : `${nm}: nothing can move out of it this round.`; }
  // why a move found no way: was it the weather?
  function wxWhy(st, pw, from, to, air, cls, range, blitz, sub) {
    const W = wxSet(st); if (!W.size) return null;
    if (!findPath(st, pw, from, to, cls, range, { blitz, sub, noWx: true })) return null;
    if (W.has(from)) return wxMsg(st, from, air);
    if (air || cls === 'air') { const y = W.has(to) ? to : [...W][0]; return wxMsg(st, y, true); }
    return `${(st.wx[0] || {}).name || 'Weather'}: units can go into a region under weather but not through it this round.`;
  }
  // flying distances that keep out of the weather
  function airDist(st, x) {
    const W = wxSet(st); if (!W.size) return B(st).DA[x];
    const c = st._wxc.air; if (c[x]) return c[x];
    const N = nodes(st), d = new Array(N.length).fill(99); d[x] = 0;
    if (!W.has(x)) { const q = [x]; while (q.length) { const a = q.shift(); for (const y of N[a].adj) if (d[y] === 99 && !W.has(y)) { d[y] = d[a] + 1; q.push(y); } } }
    c[x] = d; return d;
  }

  // ---------- rounds: weather and the event deck ----------
  function eraOf(st, r) {
    const T = B(st).T, EV = T.events || {};
    let a, b;
    if (st.opts.length === 'short') { const n = vic(st.th, st.opts).shortRounds; a = Math.ceil(n / 3); b = Math.ceil(2 * n / 3); } else { a = (EV.eras || [4, 8])[0]; b = (EV.eras || [4, 8])[1]; }
    return r <= a ? 1 : r <= b ? 2 : 3;
  }
  function newRound(st) {
    if (st.ev) st.ev.mods = [];
    st.wx = [];
    const WX = B(st).T.weather; if (WX) st.season = WX.seasons[((WX.start || 0) + st.round - 1) % WX.seasons.length];
    if (st.opts.weather) drawWeather(st);
    if (st.ev) drawCard(st);
  }
  function drawWeather(st) {
    const b = B(st), WX = b.T.weather, ss = WX.seasons;
    const season = ss[((WX.start || 0) + st.round - 1) % ss.length]; st.season = season;
    const pool = WX.cards.filter(c => !c.seasons || c.seasons.includes(season));
    let tw = 0; for (const c of pool) tw += c.w || 1;
    let r = rand(st) * tw, pick = pool[pool.length - 1]; for (const c of pool) { r -= c.w || 1; if (r <= 0) { pick = c; break; } }
    st.wx = pick.region ? [{ id: pick.id, name: pick.name, kind: pick.kind, region: pick.region, nodes: b.wxRegions[pick.region].slice() }] : [];
    fx(st, 'weather', { round: st.round, season, id: pick.id, name: pick.name, wk: pick.kind || 'clear', region: pick.region || null, nodes: st.wx.length ? st.wx[0].nodes : [] });
    log(st, pick.region ? `Weather, round ${st.round} (${season}): ${pick.name} over ${pick.region}. Nothing moves out of it and no plane flies through it this round.` : `Weather, round ${st.round} (${season}): ${pick.name}.`, null, !!pick.region);
  }
  function drawCard(st) {
    const b = B(st), EV = b.T.events, era = eraOf(st, st.round), ev = st.ev;
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(st) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    if (ev.era !== era) { ev.era = era; ev.deck = shuffle(EV.cards.filter(c => c.deck === era).map(c => c.id)); log(st, `The war enters a new stage: deck ${era} of the event cards (${(EV.decks[era - 1] || {}).name || ''}).`, null, true); }
    if (!ev.deck.length) ev.deck = shuffle(EV.cards.filter(c => c.deck === era && !ev.hand.some(h => h.id === c.id)).map(c => c.id));
    if (!ev.deck.length) return;
    // a card tied to a season (General Winter) waits at the bottom of the deck until its season comes
    for (let i = 0; i < ev.deck.length; i++) { const c0 = b.cards[ev.deck[0]]; if (!c0.seasons || !st.season || c0.seasons.includes(st.season)) break; ev.deck.push(ev.deck.shift()); }
    const id = ev.deck.shift(), c = b.cards[id];
    ev.used.push(id); ev.card = id; ev.cardRound = st.round;
    log(st, `🃏 Event card: ${c.name} (${c.side === 'axis' ? 'favours the Axis' : 'favours the Allies'}). ${c.text}`, null, true);
    fx(st, 'card', { id, round: st.round, era, keep: !!c.keep });
    if (c.keep) ev.hand.push({ id, round: st.round }); else applyCard(st, c);
  }
  function playError(st, pw, id) {
    if (!st.ev) return 'No event cards in this game.';
    if (!st.ev.hand.some(h => h.id === id)) return 'Nobody holds that card.';
    const c = B(st).cards[id]; if (B(st).pk[c.pw] !== pw) return `Only ${POW(st)[B(st).pk[c.pw]].name} can play that card.`;
    return null;
  }
  function playCard(st, pw, id) {
    const c = B(st).cards[id]; st.ev.hand = st.ev.hand.filter(h => h.id !== id);
    log(st, `🃏 ${POW(st)[pw].name} plays ${c.name}. ${c.text}`, pw, true);
    fx(st, 'card', { id, round: st.round, era: st.ev.era, played: pw });
    applyCard(st, c);
  }
  function applyCard(st, c) {
    const b = B(st), N = b.N;
    for (let e of c.fx || []) {
      if ((e.need === 'signals' && !st.sig) || (e.need === 'weather' && !st.opts.weather)) { if (!e.alt) continue; e = e.alt; }
      const pw = e.pw != null ? b.pk[e.pw] : -1;
      if (e.type === 'money') { const was = st.money[pw]; st.money[pw] = Math.max(0, was + e.n); log(st, `${POW(st)[pw].name} ${e.n >= 0 ? 'gains' : 'loses'} ${Math.abs(st.money[pw] - was)}.`, pw); fx(st, 'money', { pw, n: st.money[pw] - was }); }
      else if (e.type === 'units') {
        const spots = [].concat(e.at || []).map(nm => b.M.idOf(nm)).filter(x => st.own[x] === pw);
        const cap = capitalOf(st, pw); if (!spots.length && cap >= 0 && st.own[cap] === pw) spots.push(cap);
        if (!spots.length) continue;
        const at = spots[0], u = parseUnits(e.u);
        for (const k in u) { for (let j = 0; j < u[k]; j++) { const q = addU(st, k, pw, at); q.mv = K[k].mv; q.cm = 1; } fx(st, 'place', { pw, at, k, n: u[k], after: snap(st, [at]) }); }
        log(st, `${desc(u)} join${tot(u) > 1 ? '' : 's'} ${POW(st)[pw].name} in ${N[at].name}.`, pw);
      } else if (e.type === 'kill') {
        const u = parseUnits(e.u), at = e.at ? b.M.idOf(e.at) : null, lostAt = {};
        for (const k in u) { const c2 = st.u.filter(q => q.pw === pw && q.k === k && q.on == null && (at == null || q.at === at)).slice(0, u[k]); for (const q of c2) { (lostAt[q.at] || (lostAt[q.at] = {}))[k] = ((lostAt[q.at] || {})[k] || 0) + 1; killU(st, q); st.lost[pw]++; } }
        for (const x in lostAt) { fx(st, 'cas', { at: +x, side: 'D', pw, lost: lostAt[x], dmg: {}, card: c.id, after: snap(st, [+x]) }); log(st, `${POW(st)[pw].name} loses ${desc(lostAt[x])} in ${N[x].name}.`, pw); }
      } else if (e.type === 'mod') {
        st.ev.mods.push({ id: c.id + ':' + st.round, name: c.name, kind: e.kind, pw, n: e.n || 0, k: e.k || null, att: e.att || 0, def: e.def || 0, once: !!e.once, occ: e.occ || 0, max: e.max || 0, round: st.round });
        if (e.kind === 'halt' && st.turn === pw && st.step === 'buy') st.ev.halt = haltFor(st, pw);
      } else if (e.type === 'level') { if (st.sig) { st.sig.lvl[pw] = Math.max(0, Math.min(MAX_LVL, st.sig.lvl[pw] + e.n)); fx(st, 'signal', { pw, lvl: st.sig.lvl[pw], pts: st.sig.pts[pw], n: 0, why: c.name }); log(st, `${POW(st)[pw].name}'s codebreakers reach level ${st.sig.lvl[pw]}.`, pw, true); } }
      else if (e.type === 'weather') { const nodesW = b.wxRegions[e.region]; if (!nodesW) continue; st.wx = st.wx.concat([{ id: c.id, name: e.name || c.name, kind: e.kind || 'snow', region: e.region, nodes: nodesW.slice() }]); fx(st, 'weather', { round: st.round, season: st.season, id: c.id, name: e.name || c.name, wk: e.kind || 'snow', region: e.region, nodes: nodesW.slice() }); log(st, `${e.name || c.name} over ${e.region}: nothing moves out of it and no plane flies through it this round.`, null, true); }
    }
  }
  // a halt order: the power's biggest army at the front may not move in the combat move
  function haltFor(st, pw) {
    if (!st.ev || !st.ev.mods.some(m => m.kind === 'halt' && m.pw === pw)) return -1;
    const b = B(st); let best = -1, bn = 0;
    for (let x = 0; x < b.NL; x++) { if (st.own[x] !== pw || !b.N[x].adj.some(y => !b.N[y].sea && isEnemy(st, st.own[y], pw))) continue; const n = unitsAt(st, x).filter(u => u.pw === pw && isLand(u.k) && u.k !== 'aa' && u.on == null).length; if (n > bn) { bn = n; best = x; } }
    return best;
  }
  // dice bonuses in battle: dug-in defenders (first round), and event cards in force
  function battleBonus(st, u, side, round) {
    const b = st.battle; if (!b) return 0; let n = 0;
    if (side === 'D' && round === 1 && st.sig && st.sig.dig === b.at) n += 1;
    if (st.ev) for (const m of st.ev.mods) {
      if (m.pw !== u.pw) continue;
      if (m.k && (m.kind === 'att' || m.kind === 'def') && !m.k.includes(u.k)) continue;   // a first-round edge for some kinds only
      if (m.kind === 'att' && side === 'A' && round === 1) n += m.n;
      else if (m.kind === 'def' && side === 'D' && round === 1) { n += m.n; if (m.once) { b.once = b.once || []; if (!b.once.includes(m.id)) b.once.push(m.id); } }
      else if (m.kind === 'unit' && m.k && m.k.includes(u.k)) n += side === 'A' ? m.att : m.def;
    }
    return n;
  }

  // ---------- codebreaking levels and points ----------
  function addPts(st, pw, n, why) {
    if (!st.sig || pw < 0 || !(n > 0)) return;
    const s = st.sig, P = POW(st)[pw]; s.pts[pw] += n; let up = 0;
    while (s.pts[pw] >= 3 && s.lvl[pw] < MAX_LVL) { s.pts[pw] -= 3; s.lvl[pw]++; up++; }
    if (s.lvl[pw] >= MAX_LVL) s.pts[pw] = Math.min(s.pts[pw], 2);
    log(st, `📡 ${P.short} codebreakers +${n} (${why})${up ? `: level ${s.lvl[pw]}` : ''}.`, pw, !!up);
    fx(st, 'signal', { pw, lvl: s.lvl[pw], pts: s.pts[pw], n, up, why });
  }
  // loose orders: attacking a target that wasn't in the sealed orders gives the enemy a level (once a turn)
  function leak(st, pw, where) {
    st.sig.dev = 1;
    for (const e of enemiesOf(st, pw)) st.sig.lvl[e] = Math.min(MAX_LVL, st.sig.lvl[e] + 1);
    log(st, `📡 Loose orders: ${POW(st)[pw].name} attacks ${where}, which wasn't in its sealed orders. Its code security drops: the enemy's codebreakers gain a level.`, pw, true);
    fx(st, 'leak', { pw, where, lvl: st.sig.lvl.slice() });
  }
  function specialError(st, pw, k, n) {
    if (k === 'stn') { if (!st.sr && !st.simRound && !(st.opts && st.opts.simul)) return 'Intercept stations work in simultaneous rounds (codebreakers crack orders there).'; if (stations(st, team(st, pw)) + n > CODEBREAK.stn) return `Up to ${CODEBREAK.stn} intercept stations a side (one die each).`; return null; }
    if (k === 'hut' || k === 'cipher') {
      if (!st.sig) return 'There is no codebreaking in this game (Signals is off).';
      if (n > 1) return k === 'hut' ? 'One codebreakers\' hut a side.' : 'One new cipher a turn.';
      if (k === 'hut' && st.sig.hut[team(st, pw)] != null) return 'Your side already has a codebreakers\' hut.';
      if (k === 'hut' && capitalOf(st, pw) >= 0 && st.own[capitalOf(st, pw)] !== pw) return 'The hut is built at your capital, and you don\'t hold it.';
      if (k === 'cipher' && !enemiesOf(st, pw).some(e => st.sig.lvl[e] > 0)) return 'The enemy can\'t read your code at all yet.';
    }
    return null;
  }
  function buySpecials(st, pw) {
    const c = st.cart, N = nodes(st);
    if (c.hut && st.sig) { const tm = team(st, pw), cap = capitalOf(st, pw), at = cap >= 0 && st.own[cap] === pw ? cap : st.own.findIndex((o, x) => o === pw && st.fac[x]); st.sig.hut[tm] = at >= 0 ? at : null; st.sig.hutPw[tm] = at >= 0 ? pw : -1; if (at >= 0) { log(st, `📡 ${POW(st)[pw].name} sets up a codebreakers' hut in ${N[at].name}: 1 codebreaking point a turn while it stands.`, pw, true); fx(st, 'hut', { pw, at }); } }
    if (c.cipher && st.sig) { for (const e of enemiesOf(st, pw)) st.sig.lvl[e] = Math.max(0, st.sig.lvl[e] - 2); log(st, `📡 ${POW(st)[pw].name} brings in a new cipher: the enemy's codebreakers drop 2 levels.`, pw, true); fx(st, 'cipher', { pw, lvl: st.sig.lvl.slice() }); }
    delete c.hut; delete c.cipher;
  }

  // ---------- orders ----------
  const CAT = k => k === 'tank' ? 'arm' : isAir(k) ? 'air' : isSea(k) ? 'sea' : 'inf';
  const CAT_NAME = { inf: 'infantry', arm: 'armour', air: 'air', sea: 'fleet' };
  const SIZE_N = { S: 2, M: 4, L: 7 };
  const sizeOf = n => n <= 2 ? 'S' : n <= 5 ? 'M' : 'L';
  const decoyCost = (st, n) => Math.max(0, (n == null ? (st.sig.decoys || []).length : n) - 1) * DECOY_COST;
  const orderable = k => k !== 'aa' && k !== 'tpt';
  // a place an attack can be ordered against: enemy land, or a sea zone with enemy ships
  const targetOK = (st, pw, to) => { const n = nodes(st)[to]; if (!n) return false; return n.sea ? unitsAt(st, to).some(u => isEnemy(st, u.pw, pw)) : isEnemy(st, st.own[to], pw) && !restricted(st, pw, to); };
  // what may be put in orders from a place: units there (troops aboard included), less those already in orders
  function orderPool(st, pw, from) {
    const have = {}; for (const u of unitsAt(st, from)) if (u.pw === pw && orderable(u.k)) have[u.k] = (have[u.k] || 0) + 1;
    for (const o of st.sig.orders || []) if (o.from === from) for (const k in o.u) have[k] = (have[k] || 0) - o.u[k];
    for (const k in have) if (have[k] <= 0) delete have[k];
    return have;
  }
  // can this group (by kind) reach that target this turn, roughly? (the real moves are checked when they are made)
  function orderReach(st, pw, from, to, u) {
    const b = B(st), N = b.N;
    for (const k in u) {
      if (!u[k]) continue;
      if (isAir(k)) { if (b.DA[from][to] > K[k].mv) return false; }
      else if (isSea(k)) { if (!N[to].sea || !b.DS[from] || b.DS[from][to] > K[k].mv) return false; }
      else { if (N[to].sea) return false; const byLand = !N[from].sea && b.DL[from][to] <= K[k].mv; const bySea = (N[from].sea || b.coastal[from]) && b.coastal[to] && b.DA[from][to] <= (N[from].sea ? 3 : 4); if (!byLand && !bySea) return false; }
    }
    return true;
  }
  function orderTargets(st, pw, from, u) { const out = []; for (let y = 0; y < nodes(st).length; y++) if (y !== from && targetOK(st, pw, y) && orderReach(st, pw, from, y, u)) out.push(y); return out; }
  function decoyTargets(st, pw, from) { const out = []; for (let y = 0; y < nodes(st).length; y++) if (y !== from && targetOK(st, pw, y) && B(st).DA[from][y] <= 4) out.push(y); return out; }
  const decoyFromOK = (st, pw, x) => { const n = nodes(st)[x]; return !!n && (n.sea ? unitsAt(st, x).some(u => u.pw === pw) : st.own[x] === pw); };
  function orderError(st, pw, a) {
    const s = st.sig, N = nodes(st);
    if (a.t === 'next' || a.t === 'seal') return st.money[pw] < decoyCost(st) ? `The decoys cost ${decoyCost(st)}; you have ${st.money[pw]}.` : null;
    if (a.t === 'order') {
      if (!N[a.from] || !N[a.to] || a.from === a.to) return 'No such place.';
      if ((s.orders || []).length >= 30) return 'That\'s enough orders.';
      const u = a.u || {}, pool = orderPool(st, pw, a.from); let n = 0;
      for (const k in u) { if (!K[k] || !(u[k] >= 0) || u[k] % 1) return 'Pick whole units.'; if (!u[k]) continue; if (!orderable(k)) return 'Anti-aircraft guns and transports don\'t lead attacks.'; if ((pool[k] || 0) < u[k]) return `You don't have that many ${K[k].many} there to put in orders.`; n += u[k]; }
      if (!n) return 'Pick the units for this attack.';
      if (!targetOK(st, pw, a.to)) return N[a.to].sea ? 'Order attacks on sea zones with enemy ships.' : 'Order attacks on enemy territory.';
      if (!orderReach(st, pw, a.from, a.to, u)) return 'Those units can\'t reach there this turn.';
      return null;
    }
    if (a.t === 'unorder') return (s.orders || [])[a.i] ? null : 'No such order.';
    if (a.t === 'decoy') {
      if (!N[a.from] || !N[a.to] || a.from === a.to) return 'No such place.';
      if ((s.decoys || []).length >= 6) return 'Six decoys is the most a turn.';
      if (!decoyFromOK(st, pw, a.from)) return 'A decoy starts from a place you hold.';
      if (!targetOK(st, pw, a.to)) return 'A decoy names an enemy territory or a sea zone with enemy ships.';
      if (B(st).DA[a.from][a.to] > 4) return 'Too far away to fool anyone.';
      if (!SIZE_N[a.size]) return 'Pick a size: small, medium or large.';
      if (!CAT_NAME[a.kind]) return 'Pick what the decoy pretends to be.';
      if (decoyCost(st, s.decoys.length + 1) > st.money[pw]) return `Another decoy costs ${DECOY_COST}: not enough money.`;
      return null;
    }
    if (a.t === 'undecoy') return (s.decoys || [])[a.i] ? null : 'No such decoy.';
    return 'Write your orders, then seal them.';
  }
  function applyOrder(st, pw, a) {
    const s = st.sig;
    if (a.t === 'order') { const ex = s.orders.find(o => o.from === a.from && o.to === a.to); const u = {}; for (const k in a.u) if (a.u[k]) u[k] = a.u[k]; if (ex) { for (const k in u) ex.u[k] = (ex.u[k] || 0) + u[k]; } else s.orders.push({ from: a.from, to: a.to, u }); }
    else if (a.t === 'unorder') s.orders.splice(a.i, 1);
    else if (a.t === 'decoy') s.decoys.push({ from: a.from, to: a.to, size: a.size, kind: a.kind });
    else if (a.t === 'undecoy') s.decoys.splice(a.i, 1);
    else if (a.t === 'seal') seal(st);
  }
  // the attacks as the enemy would piece them together: one per target, decoys merged in
  function attacksOf(st) {
    const s = st.sig, m = new Map(), get = to => m.get(to) || (m.set(to, { to, froms: [], n: 0, cats: [], u: {}, real: false }), m.get(to));
    for (const o of s.orders || []) { const e = get(o.to); if (!e.froms.includes(o.from)) e.froms.push(o.from); e.n += tot(o.u); e.real = true; for (const k in o.u) { if (!e.cats.includes(CAT(k))) e.cats.push(CAT(k)); e.u[k] = (e.u[k] || 0) + o.u[k]; } }
    for (const d of s.decoys || []) { const e = get(d.to); if (!e.froms.includes(d.from)) e.froms.push(d.from); e.n += SIZE_N[d.size]; if (!e.cats.includes(d.kind)) e.cats.push(d.kind); }
    return [...m.values()];
  }
  function reactorFor(st, A, list) {
    const w = {}; for (const e of list) { const n = nodes(st)[e.to]; const d = n.sea ? mainDefender(st, e.to, A) : st.own[e.to]; if (d >= 0 && isEnemy(st, d, A)) w[d] = (w[d] || 0) + e.n; }
    const ord = B(st).order, i = ord.indexOf(A), after = ord.slice(i + 1).concat(ord.slice(0, i + 1));
    let best = -1, bw = 0; for (const p of after) if (isEnemy(st, p, A) && alive(st, p) && (w[p] || 0) > bw) { bw = w[p]; best = p; }
    if (best < 0) best = after.find(p => isEnemy(st, p, A) && alive(st, p)); return best == null ? -1 : best;
  }
  const BUCKET = n => n === 0 ? 'none' : n <= 2 ? '1-2' : n <= 5 ? '3-5' : '6+';
  function garble(name, h) { const s = name.toUpperCase().split(''); let k = 0; for (let i = 1; i < s.length; i++) if (/[A-Z]/.test(s[i]) && hsh(h, i) % 10 < 4) { s[i] = '█'; k++; } if (!k && s.length > 1) s[s.length - 1] = '█'; return s.join(''); }
  // the intercept, decoded to level L: what the defender learns (nothing more is ever put in it)
  function buildTel(st, A, R, L) {
    const N = nodes(st), b = B(st), list = attacksOf(st), key = e => hsh(st.gid, st.round, A, e.to, 7);
    list.sort((x, y) => key(x) - key(y));
    let big = -1; list.forEach((e, i) => { if (big < 0 || e.n > list[big].n || (e.n === list[big].n && key(e) < key(list[big]))) big = i; });
    const sectors = [...new Set(list.map(e => b.sector[e.to]).filter(i => i >= 0).map(i => b.sectors[i]))].sort();
    const tel = { lvl: L, by: A, to: R, round: st.round, bucket: BUCKET(list.length), n: L >= 1 ? list.length : null, sectors, attacks: [] };
    // level 2 and up: the main blow is listed first (Andy, Nov 29: level 2 lists the targets with the first one blacked out)
    if (L >= 2 && big > 0) { list.unshift(list.splice(big, 1)[0]); big = 0; }
    if (L >= 1) tel.attacks = list.map((e, i) => {
      const isBig = i === big, name = N[e.to].vc || N[e.to].name;
      const suspect = !e.real || (e.n <= 2 && hsh(st.gid, st.round, e.to, 11) % 3 === 0);
      return { from: e.froms.slice(), to: L >= 3 || (L === 2 && !isBig) ? e.to : null, gar: L === 2 && isBig ? '█████' : null, big: L >= 2 && isBig,
        size: L >= 3 ? sizeOf(e.n) : null, cats: L >= 4 ? e.cats.slice() : null, u: L >= 5 && e.real ? Object.assign({}, e.u) : null,
        flag: L >= 5 ? (e.real ? 'real' : 'decoy') : L === 4 && suspect ? 'suspect' : null };
    });
    return tel;
  }
  function seal(st) {
    const A = st.turn, s = st.sig, P = POW(st), list = attacksOf(st);
    const cost = decoyCost(st); st.money[A] -= cost;
    s.sealed = 1;
    const R = reactorFor(st, A, list);
    log(st, `📡 ${P[A].name} seals its orders${s.decoys.length ? ` (decoys cost ${cost})` : ''}.`, A);
    fx(st, 'orders', { pw: A });
    if (R < 0) { st.step = 'combat'; return; }
    // the reacting player reads it with the best codebreakers among the powers they command
    const L = Math.max(...P.filter(p => st.ctrl[p.id] === st.ctrl[R] && friendly(st, p.id, R)).map(p => s.lvl[p.id]));
    s.reactor = R; s.tel = buildTel(st, A, R, L); s.react = { rf: [], sc: 0, dig: 0, pull: 0, moved: [] };
    log(st, `📡 ${P[R].name}'s codebreakers intercept the signal (level ${L}).`, R);
    fx(st, 'intercept', { pw: R, by: A, lvl: L });
    st.step = 'react';
  }
  // the move that would attack: its target, or -1
  function attackTarget(st, pw, a, info) {
    if (!info || typeof info === 'string' || info.kind === 'load') return -1;
    if (info.kind === 'raid' || info.kind === 'unload') return a.to;
    const n = nodes(st)[a.to];
    return n.sea ? (unitsAt(st, a.to).some(u => isEnemy(st, u.pw, pw)) ? a.to : -1) : (isEnemy(st, st.own[a.to], pw) ? a.to : -1);
  }
  function offOrders(st, pw, a, info) {
    const s = st.sig; if (!s || !s.sealed || s.dev || st.step !== 'combat' || st.turn !== pw) return false;
    const tgt = attackTarget(st, pw, a, info === undefined ? moveInfo(st, pw, a) : info); if (tgt < 0) return false;
    return !(s.orders || []).some(o => o.to === tgt);
  }

  // ---------- the reaction (small): reinforce, scramble, dig in, pull back ----------
  const REACT = ['reinforce', 'scramble', 'dig', 'pull'];
  const reactFree = (st, u) => !st.sig.react.moved.includes(u.id) && u.on == null;
  // the reacting player's units: the reactor's, and those of other powers the same player commands (China's stay home)
  const reactOwn = (st, R, u) => u.pw === R || (st.ctrl[u.pw] === st.ctrl[R] && friendly(st, u.pw, R) && !POW(st)[u.pw].stay);
  function reactUnits(st, R, kind, x) {
    return unitsAt(st, x).filter(u => reactOwn(st, R, u) && reactFree(st, u) && (kind === 'reinforce' ? isLand(u.k) : kind === 'scramble' ? u.k === 'ftr' : kind === 'pull' ? !isSea(u.k) : false));
  }
  function reactDests(st, R, kind, from) {
    const N = nodes(st), W = wxSet(st), out = [];
    if (kind === 'dig') return [from];
    if (kind === 'scramble') { if (W.has(from)) return out; const D = airDist(st, from); for (let y = 0; y < B(st).NL; y++) if (y !== from && D[y] <= 2 && friendly(st, st.own[y], R) && !restricted(st, R, y) && !unitsAt(st, y).some(u => isEnemy(st, u.pw, R))) out.push(y); return out; }
    for (const y of N[from].adj) { if (N[y].sea || !friendly(st, st.own[y], R) || restricted(st, R, y) || (W.has(from) && !W.has(y)) || unitsAt(st, y).some(u => isEnemy(st, u.pw, R))) continue; out.push(y); }
    return out;
  }
  function reactSources(st, R, kind) {
    const r = st.sig.react, N = nodes(st), out = [];
    if (!r) return out;
    if ((kind === 'reinforce' && r.rf.length >= 2) || (kind === 'scramble' && r.sc) || (kind === 'dig' && r.dig) || (kind === 'pull' && r.pull)) return out;
    for (let x = 0; x < N.length; x++) {
      if (kind === 'dig') { if (!N[x].sea && friendly(st, st.own[x], R) && unitsAt(st, x).some(u => friendly(st, u.pw, R) && fights(u.k))) out.push(x); continue; }
      if (kind !== 'scramble' && N[x].sea) continue;
      if (kind === 'reinforce' && r.rf.includes(x)) continue;
      if (!reactUnits(st, R, kind, x).length) continue;
      if (reactDests(st, R, kind, x).length) out.push(x);
    }
    return out;
  }
  const reactLeft = st => { const r = st.sig.react; return { reinforce: 2 - r.rf.length, scramble: r.sc ? 0 : 1, dig: r.dig ? 0 : 1, pull: r.pull ? 0 : 1 }; };
  function reactError(st, pw, a) {
    if (a.t === 'next') return null;
    if (a.t !== 'react' || !REACT.includes(a.kind)) return 'React to the intercept, or carry on.';
    if (!reactSources(st, pw, a.kind).includes(a.from)) return a.kind === 'reinforce' && st.sig.react.rf.length >= 2 ? 'You can reinforce from 2 places at most.' : st.sig.react[{ scramble: 'sc', dig: 'dig', pull: 'pull' }[a.kind]] ? 'You have done that already this time.' : 'Nothing there can do that.';
    if (a.kind === 'dig') return null;
    if (!reactDests(st, pw, a.kind, a.from).includes(a.to)) return a.kind === 'scramble' ? 'Fighters scramble to your own land within 2 spaces.' : 'Only to your own land next door.';
    if (a.kind === 'reinforce') { const can = reactUnits(st, pw, 'reinforce', a.from), u = a.u || {}; let n = 0; for (const k in u) { if (!K[k] || !(u[k] >= 0) || u[k] % 1) return 'Pick whole units.'; if (can.filter(q => q.k === k).length < u[k]) return 'Those units aren\'t there.'; n += u[k]; } if (!n) return 'Pick the units to send.'; }
    if (a.kind === 'scramble') { const n = a.n == null ? 1 : a.n; if (!(n >= 1) || n % 1 || reactUnits(st, pw, 'scramble', a.from).length < n) return 'Not that many fighters there.'; }
    return null;
  }
  function applyReact(st, R, a) {
    const r = st.sig.react, N = nodes(st), P = POW(st)[R];
    if (a.kind === 'dig') { r.dig = 1; st.sig.dig = a.from; log(st, `📡 ${P.name} digs in at ${N[a.from].name}: +1 defence in the first round of a battle there.`, R); fx(st, 'dig', { pw: R, at: a.from }); return; }
    let list = reactUnits(st, R, a.kind, a.from);
    if (a.kind === 'reinforce') { const pick = []; for (const k in a.u) pick.push(...list.filter(q => q.k === k).slice(0, a.u[k])); list = pick; r.rf.push(a.from); }
    else if (a.kind === 'scramble') { list = list.slice(0, a.n == null ? 1 : a.n); r.sc = 1; }
    else r.pull = 1;
    for (const q of list) { moveU(st, q, a.to); r.moved.push(q.id); }
    const c = count(list);
    fx(st, 'move', { pw: R, from: a.from, to: a.to, path: [a.to], u: c, cargo: {}, mode: 'react', react: a.kind, caps: [], after: snap(st, [a.from, a.to]) });
    log(st, `📡 ${P.name} ${a.kind === 'reinforce' ? 'reinforces' : a.kind === 'scramble' ? 'scrambles fighters to' : 'pulls back from ' + N[a.from].name + ' to'} ${N[a.to].name}${a.kind === 'reinforce' ? ' from ' + N[a.from].name : ''} (${desc(c)}).`, R);
  }
  function endReact(st) { log(st, `${POW(st)[st.turn].name} moves to the attack.`, st.turn); st.step = 'combat'; }

  // ---------- legality ----------
  // who must act now: the turn's power, or a side choosing its casualties in a battle
  function actor(st) {
    if (st.phase !== 'play') return -1;
    if (st.mc) { const s = st.mc.who.find(q => !st.mc.done[q]); return s == null ? -1 : seatPw(st, s); }   // a mine check
    if (st.sr) { const a = simActors(st); return a.length ? a[0] : -1; }   // simultaneous: the first of those who must act
    const b = st.battle; if (b && b.stage === 'need' && b.need.length) return b.need[0].side === 'A' ? b.A : b.D;
    if (b && b.stage === 'ddecide') return b.D;   // Take turns: the defender holds or pulls back
    if (st.step === 'react' && st.sig && st.sig.reactor >= 0) return st.sig.reactor;   // the defender reacts to the intercept
    return st.turn;
  }
  function check(st, pw, a) {
    if (!a || typeof a !== 'object') return 'No action.';
    if (st.phase !== 'play') return 'The war is over.';
    if (a.t === 'pref') return typeof a.choose === 'boolean' && a.seat >= 0 && st.players[a.seat] ? null : 'No such player.';
    if (st.mc) return mineError(st, pw, a);
    if (st.sr) return simCheck(st, pw, a);
    if (actor(st) !== pw) return st.battle && st.battle.stage === 'need' ? 'Waiting for casualties to be chosen.' : 'It is not your turn.';
    const S = st.step, P = POW(st)[pw];
    if (a.t === 'cas') { const b = st.battle; if (!b || b.stage !== 'need') return 'No casualties to choose.'; return pickError(st, b, b.need[0], a.pick || {}); }
    if (S === 'buy') {
      if (a.t === 'pick') return freePickError(st, pw, a.keep);
      if (a.t === 'next' || a.t === 'buyAll') { if (pickFor(st, team(st, pw)) === pw) return `Pick your ${WINS.keep} free units first.`; if (a.t === 'next') return null; }
      if (a.t === 'play') return playError(st, pw, a.id);
      if (a.t === 'buy') {
        const k = a.k, n = a.n | 0; if (!XKEYS.includes(k) && !K[k]) return 'No such unit.'; if (!n) return 'Buy how many?';
        if (K[k] && P.buys && !P.buys.includes(k)) return `${P.name} can only buy ${P.buys.map(q => K[q].many).join(' and ')}.`;
        if (k === 'fac' && !st.opts.factories) return 'Factories can\'t be bought in this game.';
        if (n > 0) { const e = specialError(st, pw, k, (st.cart[k] || 0) + n); if (e) return e; }
        const cost = XCOST[k] || K[k].cost;
        if (n > 0 && st.money[pw] < cost * n) return 'Not enough money.';
        if (n < 0 && (st.cart[k] || 0) < -n) return 'You haven\'t bought that many.';
        return null;
      }
      if (a.t === 'buyAll') { let c = 0; for (const k in a.cart || {}) { if (!XKEYS.includes(k) && !K[k]) return 'No such unit.'; if (K[k] && P.buys && !P.buys.includes(k)) return `${P.name} can't buy that.`; if (k === 'fac' && !st.opts.factories) return 'No factories in this game.'; if (!(a.cart[k] >= 0) || a.cart[k] % 1) return 'Bad order.'; if (a.cart[k]) { const e = specialError(st, pw, k, a.cart[k]); if (e) return e; } c += (XCOST[k] || K[k].cost) * a.cart[k]; } return c <= st.money[pw] + worthCart(st.cart) ? null : 'Not enough money.'; }
      return 'Buy units first, then go on.';
    }
    if (S === 'orders') return orderError(st, pw, a);
    if (S === 'react') return reactError(st, pw, a);
    if (S === 'combat' || S === 'noncombat') {
      if (a.t === 'next') return null;
      if (a.t === 'move') { const r = moveInfo(st, pw, a); if (typeof r === 'string') return r; if (a.mine != null) { if (typeof a.mine !== 'string' || !/^[a-z0-9]{4,30}$/.test(a.mine)) return 'That minefield seal is broken.'; return mineMoveError(st, a, r.units); } return null; }
      if (S === 'noncombat' && a.t === 'wire') return wireError(st, pw, a.at, !!a.clear, stayers(st, pw, a.at));
      return S === 'combat' ? 'Make your combat moves, then go on to the battles.' : 'Make your non-combat moves, then go on.';
    }
    if (S === 'battle') {
      const b = st.battle;
      if (a.t === 'next') return b ? 'Fight the battles first.' : null;
      if (!b) return 'No battles left.';
      if (b.stage === 'ddecide') { if (a.t === 'fight') return null; if (a.t === 'retreat') return canRetreatD(st, b) ? null : 'Nowhere to pull back to.'; return 'Hold or pull back?'; }
      if (a.t === 'fight') return b.stage === 'start' || b.stage === 'decide' ? null : 'Not now.';
      if (a.t === 'retreat') { if (b.stage !== 'decide') return 'You can retreat after a round of fire.'; if (!sideUnits(st, b, 'A').some(u => u.amph == null && u.from != null && u.from !== b.at)) return 'Troops that landed from the sea can\'t retreat.'; if (wxSet(st).has(b.at)) return wxMsg(st, b.at); return null; }
      return 'Fight the battle.';
    }
    if (S === 'place') {
      if (a.t === 'next' || a.t === 'placeAll') return null;
      if (a.t === 'place') { const n = a.n || 1; if (!(st.held[pw][a.k] >= n)) return 'You have no such unit to place.'; if (!placeSpots(st, pw, a.k).includes(a.at)) return isSea(a.k) ? 'Ships go into a sea zone next to one of your factories.' : POW(st)[pw].noFactory ? 'Place infantry in your own territory (2 a territory).' : 'Place units at one of your factories (as many a turn as the territory is worth).'; if (n > 1 && !isSea(a.k) && a.k !== 'fac' && !POW(st)[pw].noFactory && (st.placed[a.at] || 0) + n > placeLimit(st, a.at)) return 'That factory can\'t take that many this turn.'; return null; }
      return 'Place your new units.';
    }
    return 'You can\'t do that now.';
  }
  const worthCart = c => Object.keys(c).reduce((s, k) => s + (XCOST[k] || K[k].cost) * c[k], 0);
  const isLegal = (st, pw, a) => !check(st, pw, a);

  function apply(state, pw, a) {
    const err = check(state, pw, a); if (err) throw new Error(err);
    const st = cloneState(state); st.v++;
    if (!st.draw && st.phase === 'play') ensureDraws(st);   // an old save: its draws are rolled now
    if (a.t === 'pref') { st.players[a.seat].choose = a.choose; return st; }
    if (st.mc) { mineAnswer(st, pw, a); return st; }
    if (st.sr) { simApply(st, pw, a); return st; }
    if (a.t === 'wire') { setWire(st, pw, a.at, !!a.clear); return st; }
    if (a.t === 'next') { nextStep(st); return st; }
    if (a.t === 'play') { playCard(st, pw, a.id); return st; }
    if (a.t === 'pick') { applyPickFree(st, pw, a.keep); return st; }
    if (st.step === 'orders' || st.step === 'react') { (st.step === 'orders' ? applyOrder : applyReact)(st, pw, a); return st; }
    if (a.t === 'buy') { const c = XCOST[a.k] || K[a.k].cost; st.cart[a.k] = (st.cart[a.k] || 0) + a.n; st.money[pw] -= c * a.n; if (!st.cart[a.k]) delete st.cart[a.k]; return st; }
    if (a.t === 'buyAll') { st.money[pw] += worthCart(st.cart); st.cart = {}; for (const k in a.cart) if (a.cart[k]) st.cart[k] = a.cart[k]; st.money[pw] -= worthCart(st.cart); nextStep(st); return st; }
    if (a.t === 'move') { doMove(st, pw, a); if (a.mine) layMine(st, pw, a.mine); return st; }
    if (a.t === 'fight') {
      const b = st.battle;
      // Take turns: when the attacker presses on, a defender that could pull back is asked first
      const turnD = () => { if (b.stage === 'decide' && canRetreatD(st, b)) { b.stage = 'ddecide'; return true; } return false; };
      if (b.stage === 'ddecide') { fightRound(st); return st; }
      if (turnD()) return st;
      fightRound(st);
      if (a.all) while (st.battle === b && b.stage === 'decide' && actor(st) === pw && !turnD()) fightRound(st);
      return st;
    }
    if (a.t === 'retreat') { if (st.battle && st.battle.stage === 'ddecide') retreatD(st); else retreat(st); return st; }
    if (a.t === 'cas') { const b = st.battle; applyPick(st, b, b.need.shift(), a.pick); b.stage = 'fight'; advance(st); return st; }
    if (a.t === 'place') { doPlace(st, pw, a.at, a.k, a.n || 1); if (!tot(st.held[pw])) nextStep(st); return st; }
    if (a.t === 'placeAll') { autoPlace(st, pw); nextStep(st); return st; }
    return st;
  }

  // ======================= Aces and victories (Andy, Dec 8, 2026; both modes) =======================
  /* Aces: every plane keeps its own record (u.xp: battles won while it fought in them). Like Legions' generals: 1 win
   * makes level 2, 2 more level 3, 3 more level 4 (the cap): ACE.at. An ace hits more easily: +1 at levels 2 and 3, +2
   * at level 4 (ACE.bonus), when attacking and defending. A plane keeps its level wherever it flies and whoever it
   * flies with (stacks don't merge levels). Casualties are taken from planes of lower level first.
   * Victories (Andy, Dec 8, 16:12: "randomly pick 5 troops each time and they can choose 3 and everyone sees the next
   * group coming out"): each side counts the battles it wins (border clashes too; bombing raids don't). Each side always
   * has its next draw of 5 units rolled and on show to everyone (st.draw[team]: { pw, u: [5 kinds] }, from the dice, with
   * DRAW_W's weights: cheap units come up more often). At each WINS.at total the side picks 3 of the 5 in its next buy
   * (secretly with the rest of the buy in simultaneous rounds; in Take turns in the buy step of the power the draw is
   * for), the units join what it bought, and the next draw is rolled. Ships are only drawn for a power with a coastal
   * factory, and are placed like bought ships. The draw is for the side's power with the most income when it is
   * rolled (if that power is gone by the pick, another of the side's powers takes what it can use). Old rule, kept for
   * the record: 2 infantry and 1 artillery,
   * bought ones (in its home country, at its factories). */
  const ACE = { at: [0, 1, 3, 6], bonus: [0, 0, 1, 1, 2] };   // wins for levels 1-4; to-hit bonus by level
  const WINS = { at: [3, 6, 10, 15, 21, 28, 36], draw: 5, keep: 3 };
  // the draw's weights, the one place to tune them: a draw of 5 keeping the best 3 is worth about $13 on land and $15
  // with ships (the old fixed reward, 2 infantry and an artillery, was $10)
  const DRAW_W = { inf: 14, art: 7, tank: 2, ftr: 0.6, bmb: 0.4, sub: 0.8, dd: 0.6, tpt: 0.8, cru: 0.25, cv: 0.15, bb: 0.1 };
  const aceLevel = u => { if (!isAir(u.k)) return 0; const x = u.xp || 0; let l = 1; for (let i = 1; i < ACE.at.length; i++) if (x >= ACE.at[i]) l = i + 1; return l; };
  const aceBonus = u => ACE.bonus[aceLevel(u)] || 0;
  function battleWon(st, b, win) {
    if (win !== 'A' && win !== 'D') return;
    const tm = win === 'A' ? (b.tA || team(st, b.A)) : team(st, b.D), N = nodes(st), P = POW(st);
    // the planes of the winning side that are still there gain a win
    for (const u of sideUnits(st, b, win)) if (isAir(u.k)) { const l0 = aceLevel(u); u.xp = (u.xp || 0) + 1; const l1 = aceLevel(u); if (l1 > l0) { log(st, `✈ Ace level ${l1}: a ${P[u.pw].short} ${K[u.k].one} at ${N[b.at].name} (+${ACE.bonus[l1]} to hit).`, u.pw, l1 >= 3); fx(st, 'ace', { pw: u.pw, at: b.at, k: u.k, lvl: l1 }); } }
    if (!st.wins) st.wins = { axis: 0, allies: 0 }; if (!st.winsDue) st.winsDue = { axis: 0, allies: 0 };
    st.wins[tm]++;
    if (WINS.at.includes(st.wins[tm])) { ensureDraws(st); st.winsDue[tm]++; const d = st.draw[tm]; log(st, `🎖 ${tm === 'axis' ? 'The Axis' : 'The Allies'} have won ${st.wins[tm]} battles: ${POW(st)[d.pw].name} picks 3 of ${d.u.map(k => K[k].one).join(', ')} at its next buy.`, null, true); fx(st, 'victories', { tm, n: st.wins[tm] }); }
  }
  // the units a power could be given: what it may buy, ships only with a coastal factory, no AA guns
  function drawKinds(st, pw) {
    const P = POW(st)[pw], b = B(st), coast = !P.noFactory && st.own.some((o, x) => o === pw && st.fac[x] && b.coastal[x]);
    return Object.keys(DRAW_W).filter(k => (!P.buys || P.buys.includes(k)) && (!isSea(k) || coast));
  }
  function rollDraw(st, tm) {
    const list = POW(st).filter(p => p.team === tm && alive(st, p.id)); if (!list.length) return null;
    const pw = list.slice().sort((a, b) => incomeOf(st, b.id).total - incomeOf(st, a.id).total || a.id - b.id)[0].id, ks = drawKinds(st, pw);
    let tw = 0; for (const k of ks) tw += DRAW_W[k];
    const u = []; for (let i = 0; i < WINS.draw; i++) { let r = rand(st) * tw, pick = ks[ks.length - 1]; for (const k of ks) { r -= DRAW_W[k]; if (r <= 0) { pick = k; break; } } u.push(pick); }
    return { pw, u };
  }
  // every side always has its next draw on show (old saves get theirs rolled when they load)
  function ensureDraws(st) {
    if (!st.wins) st.wins = { axis: 0, allies: 0 }; if (!st.winsDue) st.winsDue = { axis: 0, allies: 0 };
    if (!st.draw) st.draw = {};
    for (const tm of ['axis', 'allies']) if (!st.draw[tm] || !alive(st, st.draw[tm].pw)) st.draw[tm] = rollDraw(st, tm);
    return st;
  }
  // the power that picks for a side now (null if nothing is due)
  const pickFor = (st, tm) => st.winsDue && st.winsDue[tm] > 0 && st.draw && st.draw[tm] ? st.draw[tm].pw : null;
  function freePickError(st, pw, keep) {
    const tm = team(st, pw); if (pickFor(st, tm) !== pw) return 'You have no free units to pick.';
    if (!Array.isArray(keep) || keep.length !== WINS.keep || new Set(keep).size !== WINS.keep || keep.some(i => !(i >= 0 && i < st.draw[tm].u.length) || i % 1)) return `Pick ${WINS.keep} of the ${WINS.draw}.`;
    return null;
  }
  function applyPickFree(st, pw, keep) {
    const tm = team(st, pw), d = st.draw[tm], got = {};
    for (const i of keep) got[d.u[i]] = (got[d.u[i]] || 0) + 1;
    const h = st.held[pw]; for (const k in got) h[k] = (h[k] || 0) + got[k];
    st.winsDue[tm]--; log(st, `🎖 ${POW(st)[pw].name} takes ${desc(got)} for its victories.`, pw, true); fx(st, 'freepick', { pw, u: got });
    st.draw[tm] = rollDraw(st, tm); fx(st, 'draw', { tm, u: st.draw[tm] ? st.draw[tm].u.slice() : [] });
    return got;
  }
  const nextWins = (st, tm) => WINS.at.find(x => x > ((st.wins || {})[tm] || 0)) || null;

  // ======================= Barbed wire and sea mines (Andy, Dec 8, 2026; both modes) =======================
  /* Wire (st.wire[x]: the team whose wire it is, or null): land units that stay put may build it in a territory their
   * side holds (simultaneous: an order in the plan, built at the end of the round if the side still holds it; turns:
   * in the non-combat move, by units that haven't moved). One line of wire a territory. It stays for the rest of the
   * game, even if the territory changes hands, until removed. Effect: in the first round of a battle there, while the
   * side that built it defends, the wire stops one of the attacker's hits. Removing: troops that stay put in a
   * territory their side holds can clear the enemy's wire there (the same work as building).
   * Mines (Andy's rules, Dec 8; st.mf[seat]: a list of seals, one per minefield): a warship (not a transport) can
   * drop mines in the sea zone it moves out of, as part of its move. Where they are is secret: the state only holds a
   * seal of each (its zone and a salt, simHash); the side that laid them keeps the zones (and sees them on its map).
   * When ships or destroyers come near, the owner's screen or bot answers a mine check (st.mc) by opening the seals of
   * its minefields there, and each is settled at once (nothing about a minefield that nothing happened to stays in
   * the state). For each minefield, in this order:
   *  1. a destroyer next to the zone (one sea zone away, either side) finds it on 2-6 (the owner's own destroyers know
   *     where it is), and a found minefield is swept on 1-5 at once, the same turn; found but not swept, it is
   *     exposed (shown on everyone's map);
   *  2. ships that entered the zone this move are struck: every surface ship (transports, battleships, carriers,
   *     cruisers, destroyers; either side, the owner's too) rolls a die, MINE.hitOn or less is a hit (sunk, with what
   *     it carries; a battleship is damaged first). Submarines pass through;
   *  3. a destroyer that entered and survived sweeps on 1-5 (each one tries).
   * Only destroyers find and clear mines; an escort protects only by sweeping. Minefields stay until swept. */
  const MINE = { hitOn: 2, find: 2, sweep: 5 };   // struck on 1-2; found on 2-6; swept on 1-5
  const surface = u => isSea(u.k) && u.k !== 'sub';
  const mineHash = (at, salt) => simHash({ mine: at }, salt);
  const wireOf = (st, x) => (st.wire ? st.wire[x] : null) || null;
  // turns: land units of pw at x that haven't moved this turn
  const stayers = (st, pw, x) => unitsAt(st, x).filter(u => u.pw === pw && isLand(u.k) && u.k !== 'aa' && u.on == null && !u.mv && !u.cm);
  function wireError(st, pw, x, clear, units) {
    const N = nodes(st); if (!N[x] || N[x].sea) return 'Wire goes on land.';
    if (!friendly(st, st.own[x], pw)) return 'Build or clear wire only in a territory your side holds.';
    if (!units.length) return 'Troops that stay put there do the work: none of yours are staying.';
    const w = wireOf(st, x);
    if (clear) return w && w !== team(st, pw) ? null : 'There is no enemy wire to clear here.';
    return w ? (w === team(st, pw) ? 'There is wire here already.' : 'Clear the enemy\'s wire first.') : null;
  }
  function setWire(st, pw, x, clear) {
    if (!st.wire) st.wire = nodes(st).map(() => null);
    st.wire[x] = clear ? null : team(st, pw);
    fx(st, 'wire', { at: x, pw, clear: !!clear, tm: st.wire[x] });
    log(st, clear ? `✂ ${POW(st)[pw].short} clears the enemy wire in ${nodes(st)[x].name}.` : `🚧 ${POW(st)[pw].short} puts up barbed wire in ${nodes(st)[x].name}: the first hit of an attack there is stopped.`, pw);
  }
  // ---------- the mine check ----------
  // the sea zones where a seat's minefields might matter now: entered by surface ships, or next to (or entered by) a
  // destroyer. All of this is public: the owner then opens only its minefields in these zones.
  function mineZones(st, entered, ddNear) {
    const b = B(st), N = b.N, out = [];
    for (let z = b.NL; z < N.length; z++) { const near = [z].concat(N[z].adj.filter(y => N[y].sea)); if (unitsAt(st, z).some(u => surface(u) && entered(u)) || near.some(y => unitsAt(st, y).some(u => u.k === 'dd' && ddNear(u)))) out.push(z); }
    return out;
  }
  function startMineCheck(st, entered, ddNear, then) {
    const who = [], z = mineZones(st, entered, ddNear);
    if (!z.length) return false;
    st.players.forEach((p, s) => { if (((st.mf || {})[s] || []).length) who.push(s); });
    if (!who.length) return false;
    st.mc = { who, zones: z, done: {}, then, ent: st.u.filter(u => surface(u) && entered(u)).map(u => u.id), near: st.u.filter(u => u.k === 'dd' && ddNear(u)).map(u => u.id) };
    return true;
  }
  function mineError(st, pw, a) {
    const mc = st.mc, s = st.ctrl[pw];
    if (a.t !== 'mines') return 'Waiting for the minefields to be checked.';
    if (!mc.who.includes(s) || mc.done[s]) return 'Your side has no minefields to check now.';
    if (!Array.isArray(a.reveal)) return 'Bad answer.';
    const seen = new Set();
    for (const r of a.reveal) { const h = r && (st.mf[s] || [])[r.i]; if (!h || seen.has(r.i) || mineHash(r.at, r.salt) !== h || !mc.zones.includes(r.at)) return 'That minefield doesn\'t match its seal.'; seen.add(r.i); }
    return null;
  }
  function mineAnswer(st, pw, a) {
    const mc = st.mc, s = st.ctrl[pw], N = nodes(st), P = POW(st), tm = st.players[s].team, gone = [];
    mc.done[s] = 1;
    for (const r of a.reveal.slice().sort((x, y) => x.at - y.at || x.i - y.i)) {
      const z = r.at, h = st.mf[s][r.i], near = [z].concat(N[z].adj.filter(y => N[y].sea));
      const say = (t, big) => log(st, t, null, big);
      let swept = false;
      // 1. found and swept from one space away (destroyers next to it, or in it from before)
      const nb = st.u.filter(u => u.k === 'dd' && mc.near.includes(u.id) && near.includes(u.at) && !(u.at === z && mc.ent.includes(u.id))).sort((x, y) => x.id - y.id);
      for (const d of nb) {
        const own = team(st, d.pw) === tm, exp = (st.mexp || []).some(e => e.h === h);
        if (!own && !exp && d6(st) < MINE.find) continue;
        if (!own && !exp) { st.mexp = (st.mexp || []).concat([{ h, at: z, by: team(st, d.pw) }]); say(`🔍 ${P[d.pw].short} destroyers find a minefield in ${N[z].name}.`, true); fx(st, 'mine', { at: z, found: 1, pw: d.pw }); }
        if (d6(st) <= MINE.sweep) { swept = true; say(`🧹 ${P[d.pw].short} destroyers sweep the minefield in ${N[z].name} from ${N[d.at].name}.`, true); fx(st, 'mine', { at: z, swept: 1, pw: d.pw }); break; }
      }
      // 2. the mines strike the surface ships that entered; 3. a destroyer that came through sweeps
      if (!swept) {
        const ships = unitsAt(st, z).filter(u => surface(u) && mc.ent.includes(u.id) && !u.mined).sort((x, y) => x.id - y.id), lost = {}, dmg = {}; let by = -1;
        for (const u of ships) { u.mined = 1; by = u.pw; if (d6(st) > MINE.hitOn) continue; if (u.k === 'bb' && !u.hit) { u.hit = 1; dmg.bb = (dmg.bb || 0) + 1; } else { lost[u.k] = (lost[u.k] || 0) + 1; st.lost[u.pw]++; killU(st, u); } }
        if (by >= 0) { if (!(st.mexp || []).some(e => e.h === h)) st.mexp = (st.mexp || []).concat([{ h, at: z, by: team(st, by) }]); fx(st, 'mine', { at: z, pw: by, lost, dmg, after: snap(st, [z]) }); say(`💥 Mines in ${N[z].name}! ${tot(lost) || tot(dmg) ? `${P[by].short} loses ${desc(lost)}${tot(dmg) ? `${tot(lost) ? ', and ' : ''}a battleship is damaged` : ''}` : `${P[by].short} ships get through unharmed`}.`, true); }
        for (const d of unitsAt(st, z).filter(u => u.k === 'dd' && mc.ent.includes(u.id)).sort((x, y) => x.id - y.id)) if (d6(st) <= MINE.sweep) { swept = true; say(`🧹 ${P[d.pw].short} destroyers sweep the minefield in ${N[z].name}.`, true); fx(st, 'mine', { at: z, swept: 1, pw: d.pw }); break; }
      }
      if (swept) { gone.push(r.i); st.mexp = (st.mexp || []).filter(e => e.h !== h); }
    }
    st.mf[s] = st.mf[s].filter((h, i) => !gone.includes(i));
    if (mc.who.some(q => !mc.done[q])) return;
    const then = mc.then; st.mc = null;
    if (then === 'sim') return simNextBattle(st);
    st.mcPass = then; nextStep(st);
  }
  // a move that drops mines in the sea zone it leaves: warships (not transports) moving out of a sea zone
  function mineMoveError(st, a, units) {
    if (!nodes(st)[a.from] || !nodes(st)[a.from].sea) return 'Mines are dropped in the sea zone the ships move out of.';
    if (!units.some(u => isSea(u.k) && u.k !== 'tpt')) return 'Only warships drop mines (not transports).';
    return null;
  }
  function layMine(st, pw, h) {
    const s = st.ctrl[pw]; if (!st.mf) st.mf = {}; (st.mf[s] || (st.mf[s] = [])).push(h);
    fx(st, 'lay', { pw }); log(st, `💣 ${POW(st)[pw].short} drops mines somewhere at sea.`, pw);
  }
  // simultaneous rounds: the wire and mine orders of a plan, checked on its projection (units that stay put do them)
  function simOrdersError(st, seat, plan, r) {
    const mine = st.players[seat].powers, stays = (x, f) => r.proj.u.filter(u => mine.includes(u.pw) && u.at === x && u.on == null && !r.rec.has(u.id) && f(u));
    const seen = new Set();
    for (const k of ['build', 'clear']) for (const x of plan[k] || []) {
      if (seen.has(x)) return 'One wire order a territory.'; seen.add(x);
      const e = wireError(st, mine.find(p => friendly(st, p, st.own[x])) != null ? mine.find(p => friendly(st, p, st.own[x])) : mine[0], x, k === 'clear', stays(x, u => isLand(u.k) && u.k !== 'aa')); if (e) return e;
    }
    for (const m of plan.moves || []) if (m.mine) { if (typeof m.mine.salt !== 'string') return 'That minefield is broken.'; const e = mineMoveError(st, m, m.ids.map(i => byId(st, i)).filter(Boolean)); if (e) return e; }
    return null;
  }
  // what of a plan goes in the state when it is opened: the zones of new minefields stay secret (only their seals)
  const stripPlan = p => { const o = JSON.parse(JSON.stringify(p)); o.minesH = []; for (const m of o.moves || []) if (m.mine) { o.minesH.push(mineHash(m.from, m.mine.salt)); delete m.mine; } return o; };

  // ======================= Simultaneous rounds (Andy, Dec 8, 2026) =======================
  /* opts.simul: every side acts at the same time (the lobby's default; "Take turns" keeps the game above). A round:
   *  1. sbuy: every side buys and places new units at its factories at once, in secret (simBuyReveal). New units
 *     defend at once but move from the next round.
   *  2. splan: every side plans all its moves at once, in secret. The plans are "sent in code": sealing one publishes
   *     the few orders the enemy's codebreakers crack (simLeak; CODEBREAK sets how many).
   *  3. srevise: everyone sees what was cracked and may change its plan. When all are sealed again every plan is
   *     opened and all moves happen at once (simReveal).
   *  4. sbattle: border clashes first (enemy groups crossing the same border in opposite directions fight each other
   *     alone; the winner goes on, the loser stays where it started), then sea battles, landings from the sea, land
   *     battles and bombing raids, one at a time in a fixed order (simNextBattle). After each round of dice the side
   *     that moved in may press on or pull back (both at once, in secret, when both moved in).
   *  5. end of the round (simEndRound): planes fly home, battleships are repaired, everyone collects income.
   * Secret plans are never in the state. A side seals a hash of its plan (simHash, with a salt) and keeps the plan
   * itself on its own screen; when everyone is sealed each side opens its plan, and check() refuses a plan that doesn't
   * match its seal (or cracked orders that don't match the first plan). So a saved game or an online room holds only
   * hashes, "done" marks and, once published, the cracked orders. */
  const CODEBREAK = { stn: 5, slots: 6, maxOrders: 0, plain: 3, floor: 1 };   // the one place to tune it: the most stations (dice) a side uses; the numbers orders get (1 to slots, repeating: with 6 every face of the die cracks something in a plan of 6 or more); the most orders a plan may hold (0: no limit, Andy, Dec 12, 14:24); the level a single crack reads at with Signals off; the lowest level a cracked order shows
  /* Codebreaking in simultaneous rounds (Andy, Dec 8, 19:02: "you have to buy the stations in order to break any
   * codes. 1 cracks 1 of the codes (roll a dice to see which one), 2 cracks 2, etc with a 6 meaning you don't crack any
   * ...up to 5 stations"; 19:17: "if you roll 2 on the same line, you get code breaker next level on that line"): no
   * stations, nothing cracked. When every plan is sealed, each side rolls one die per station it holds (up to 5), from
   * the war's dice. The enemy side's orders are numbered 1-5 in a fixed order (a hash of the war, the round and the
   * order): one list for the whole enemy side; with two enemy players, numbers 1, 3, 5 are the first player's 1st, 2nd
   * and 3rd orders and 2, 4 the second's (before Dec 12). A die cracks the order with its number, if there is one.
   * Dec 12 (Andy, 07:52, 10:35 and 14:24): an order is a target with every unit going there (simOrders); a plan may hold
   * any number (CODEBREAK.maxOrders 0: no cap). To keep every order crackable, each plan's orders are numbered 1 to
   * CODEBREAK.slots (6) in the hidden hash order and the numbers repeat (the 7th order is 1 again), and a die cracks
   * EVERY order with its number in EVERY enemy plan. So a bigger plan shows more of itself, and a 6 cracks order 6 (it
   * only misses a plan of 5 orders or fewer).
   * The order is read on the Signals ladder (0-5, as the Take-turns telegram): with Signals on at the side's own
   * codebreaking level, with Signals off at level 3; each matching die after the first (a pair, a triple) reads that
   * order one level deeper, up to 5, and a cracked order never shows below level 1. */
  // intercept stations a side holds now (a station goes with its territory, like a factory)
  const stations = (st, tm) => st.stn ? st.stn.reduce((n, v, x) => n + (v && st.own[x] >= 0 && team(st, st.own[x]) === tm ? 1 : 0), 0) : 0;
  const stationDice = (st, tm) => Math.min(CODEBREAK.stn, stations(st, tm));
  function crackCount(st, tm) { return stationDice(st, tm); }
  // the numbers that crack (1-5) and how many dice showed each: [{ v, n }]
  const diceCracks = d => { const out = []; for (let v = 1; v <= CODEBREAK.slots; v++) { const n = (d || []).filter(x => x === v).length; if (n) out.push({ v, n }); } return out; };
  const diceHits = d => diceCracks(d).map(c => c.v);
  // the level a side reads a crack at: its codebreaking level (Signals on) or 3, +1 for each matching die, 1 to 5
  function crackBase(st, tm) { if (!st.sig) return CODEBREAK.plain; let L = 0; for (const p of POW(st)) if (p.team === tm && alive(st, p.id)) L = Math.max(L, st.sig.lvl[p.id] || 0); return L; }
  const crackLevel = (st, tm, n) => Math.min(MAX_LVL, Math.max(CODEBREAK.floor, crackBase(st, tm)) + (n || 1) - 1);   // the floor is for a single crack, so a pair at level 0 reads at 2
  // one cracked order, read at level L (the telegram's ladder): 1 where it starts; 2 + its target, unless it is the
  // plan's main blow (blacked out); 3 every target and its size; 4 + the kinds of troops (and a bombing raid);
  // 5 everything (the units, and mines dropped)
  function crackRead(o, L, main) {
    // level 1: where it comes from (up to 3 start places, else the regions); 5 adds every unit and its start
    const q = { pw: o.pw, from: o.from, lvl: L }; if (o.froms) { if (o.froms.length <= 3) q.froms = o.froms.slice(); else q.region = o.region.slice(); }
    if (L >= 3 || (L === 2 && !main)) q.to = o.to; else if (L === 2) q.gar = 1;
    if (L >= 2 && main) q.big = 1;
    if (L >= 3) q.size = sizeOf(tot(o.u));
    if (L >= 4) { q.cats = [...new Set(Object.keys(o.u).map(CAT))].sort(); if (o.raid) q.raid = 1; if (o.sea) q.sea = 1; if (o.bomb) q.bomb = 1; }
    if (L >= 5) { q.u = Object.assign({}, o.u); if (o.mine) q.mine = 1; if (o.parts) q.parts = o.parts.map(p => ({ from: p.from, u: Object.assign({}, p.u) })); }
    return q;
  }
  const SIM_STEPS = ['sbuy', 'splan', 'srevise', 'sreinf'];
  const canon = x => Array.isArray(x) ? '[' + x.map(canon).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}' : JSON.stringify(x === undefined ? null : x);
  function simHash(plan, salt) {
    const s = String(salt == null ? '' : salt) + '|' + canon(plan); let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
  }
  const seatAlive = (st, i) => st.players[i].powers.some(pw => alive(st, pw));
  const seatPw = (st, i) => { const l = st.players[i].powers; const a = l.find(pw => alive(st, pw)); return a != null ? a : l[0]; };
  const leadOf = list => { const c = {}; for (const u of list) c[u.pw] = (c[u.pw] || 0) + K[u.k].cost; return +Object.keys(c).sort((a, b) => c[b] - c[a] || a - b)[0]; };

  function simStartRound(st) {
    st.turn = -1; st.cart = {}; st.placed = {}; st.capT = {}; st.battles = []; st.battle = null; st.raided = {};
    for (const u of st.u) { Object.assign(u, { mv: 0, from: null, cm: 0, ul: 0, bomb: 0, amph: null, raid: 0, fought: 0 }); delete u.land; delete u.ret; delete u.atk; delete u.mined; }
    if (st.sig) Object.assign(st.sig, { orders: null, decoys: [], sealed: 0, tel: null, reactor: -1, react: null, dev: 0, dig: null });
    if (st.ev) st.ev.halt = -1;
    st.sr = { wait: null, s1: {}, leak: {}, intel: [], plans: null, halt: {}, go: {}, stop: [], blitz: [], q: [], stage: null, works: [], lay: [] };
    ensureDraws(st);
    simWait(st, 'buy');
  }
  function simWait(st, kind) {
    st.step = kind === 'buy' ? 'sbuy' : kind === 'plan' ? 'splan' : kind === 'reinf' ? 'sreinf' : 'srevise';
    st.sr.wait = { kind, who: st.players.map((p, i) => i).filter(i => seatAlive(st, i)), seal: {}, open: {}, opening: false };
    fx(st, 'sphase', { ph: kind, round: st.round });
    if (!st.sr.wait.who.length) simAllSealed(st);
  }
  // who may act now: one power for each seat that still has to (the UI and the bots read this; actor() is the first)
  function simActors(st) {
    if (st.phase !== 'play' || !st.sr) return [];
    if (st.mc) return st.mc.who.filter(s => !st.mc.done[s]).map(s => seatPw(st, s));
    const w = st.sr.wait, b = st.battle;
    if (w && w.leaking) return w.who.filter(s => st.sr.leak[s] == null).map(s => seatPw(st, s));
    if (w) return w.who.filter(s => (w.opening ? w.open[s] == null : w.seal[s] == null)).map(s => seatPw(st, s));
    if (b) { if (b.stage === 'need' && b.need.length) return [b.need[0].side === 'A' ? b.A : b.D]; return [b.stage === 'decide' && b.dec === 'D' ? b.D : b.A]; }
    return [];
  }

  // ---------- a seat's own copy of the board to plan on (public information only, played like a turn) ----------
  function simBase(st, seat) {
    const s = JSON.parse(JSON.stringify(Object.assign({}, st, { log: [], fxq: [] })));
    s.opts = Object.assign({}, s.opts, { simul: false }); s.sr = null; s.step = 'plan'; s.turn = seatPw(st, seat); s.battle = null; s.battles = [];
    if (s.sig) Object.assign(s.sig, { orders: null, decoys: [], sealed: 0, tel: null, reactor: -1, react: null, dev: 0, dig: null });
    s.halt = st.sr ? Object.assign({}, st.sr.halt) : {}; s.seatPlan = seat; s.simRound = 1;
    return s;
  }
  // a move in a plan is an attack when it goes into enemy land, a sea zone with enemies, or raids a factory; otherwise
  // it is an ordinary move. The combat-move rules check attacks, the non-combat rules the rest.
  function planHostile(s, pw, a) {
    const N = nodes(s), to = a.to; if (!N[to]) return false;
    if (a.raid) return true;
    if (N[to].sea) return unitsAt(s, to).some(u => isEnemy(s, u.pw, pw));
    return isEnemy(s, s.own[to], pw);
  }
  function planInfo(s, pw, a) {
    if (s.seatPlan != null && !s.players[s.seatPlan].powers.includes(pw)) return 'Those aren\'t your units.';
    if (a.bombard) return s.reinf ? 'Artillery bombards in the plan, not while reinforcing.' : bombardInfo(s, pw, a);
    if (s.reinf && nodes(s)[a.to] && !nodes(s)[a.to].sea && (!friendly(s, s.own[a.to], pw) || unitsAt(s, a.to).some(q => isEnemy(s, q.pw, pw)))) return REINF_HOLD;
    if (s.reinf && nodes(s)[a.to] && nodes(s)[a.to].sea && unitsAt(s, a.to).some(q => isEnemy(s, q.pw, pw))) return 'Ships reinforce only into sea zones with no enemy ships.';
    if (s.reinf && planHostile(s, pw, a)) return 'Reinforcements only move into your own side\'s land: no attacks.';
    const keep = s.step; s.step = planHostile(s, pw, a) ? 'combat' : 'noncombat';
    if (s.ev) s.ev.halt = s.halt && s.halt[pw] != null ? s.halt[pw] : -1;
    let info; try { info = moveInfo(s, pw, a); } finally { s.step = keep; }
    if (typeof info !== 'string' && info.units.some(q => q.k === 'tpt' && q.ul)) return 'A transport that has landed its troops stays where it is this round.';
    if (s.reinf && typeof info !== 'string') return reinfError(s, pw, a, info) || info;
    return info;
  }
  // the Reinforce step (Andy, Dec 12, 07:55: "after both sides battle, you can pull up reinforcements from the back to
  // the front, but they don't fight"): land units and planes that neither moved nor fought this round move into land
  // their own side holds with no enemy in it. 14:22, "ships should be able to reinforce land": warships and transports
  // move into sea zones with no enemy ships; transports may take fresh troops aboard and land them, only on land their
  // side holds; planes still land only on their side's land (no carriers)
  // artillery bombard (Andy, Dec 12, 14:22: "artillery should be able to fire into a space or move"): guns that haven't
  // moved fire from where they stand into enemy land next door, one shot each at their attack, without moving in
  function bombardInfo(s, pw, a) {
    const N = nodes(s), from = a.from, to = a.to;
    if (!N[from] || !N[to] || N[from].sea || N[to].sea) return 'Artillery fires from land into land next door.';
    if (!N[from].adj.includes(to)) return 'Artillery fires only into a place next door.';
    if (!isEnemy(s, s.own[to], pw) && !unitsAt(s, to).some(q => isEnemy(s, q.pw, pw))) return 'Artillery fires only into enemy land.';
    if (wxSet(s).has(from)) return wxMsg(s, from);
    const list = pickUnits(s, pw, from, a.u || {}, false, a.ids); if (!list || !list.length) return 'Those guns have already moved or aren\'t there.';
    if (list.some(q => q.k !== 'art')) return 'Only artillery bombards.';
    if (list.some(q => q.mv > 0 || q.cm)) return 'Those guns have already moved.';
    return { units: list, path: [], kind: 'bombard' };
  }
  const REINF_HOLD = 'Reinforcements only move into land your side already holds: never into empty, neutral or enemy land.';
  function reinfError(s, pw, a, info) {
    const N = nodes(s), to = a.to;
    if (info.kind === 'unload') return N[to].sea || !friendly(s, s.own[to], pw) || unitsAt(s, to).some(q => isEnemy(s, q.pw, pw)) ? REINF_HOLD : null;
    if (info.kind === 'load') return null;
    if (info.units.some(q => isSea(q.k))) return N[to].sea ? null : 'Ships move into sea zones.';
    if (N[to].sea) return 'Reinforcements end on land your side holds (planes too: no carriers).';
    // (Andy, Dec 12: "only into friendly lands, not empty": land your side already holds, never empty, neutral or enemy
    // land, so a reinforcement never takes a territory)
    if (!friendly(s, s.own[to], pw) || unitsAt(s, to).some(q => isEnemy(s, q.pw, pw))) return REINF_HOLD;
    return null;
  }
  // make a planned move on the copy, and note each unit's legs (rec: id -> { legs })
  function planMove(s, pw, a, info, rec) {
    const hostile = planHostile(s, pw, a), from = a.from, to = a.to;
    const R = q => rec.get(q.id) || (rec.set(q.id, { legs: [] }), rec.get(q.id));
    if (info.kind === 'bombard') { for (const q of info.units) { R(q).legs.push({ kind: 'bombard', from, to, hostile: true }); q.mv = K[q.k].mv; q.cm = 1; } touch(s); return; }
    if (info.kind === 'load') { for (const [q, t] of info.plan) { R(q).legs.push({ kind: 'load', from, to, t: t.id }); q.at = to; q.on = t.id; q.mv = K[q.k].mv; if (hostile) q.cm = 1; } }
    else if (info.kind === 'unload') {
      const ts = new Set();
      for (const q of info.units) { ts.add(q.on); R(q).legs.push({ kind: 'unload', from, to, t: q.on, hostile }); q.on = null; q.at = to; q.mv = K[q.k].mv; if (hostile) q.cm = 1; }
      for (const id of ts) { const t = byId(s, id); if (t) t.ul = 1; }
    } else for (const q of info.units) { R(q).legs.push({ kind: info.kind, from, path: info.path.slice(), hostile }); q.mv += info.path.length; if (hostile) q.cm = 1; if (info.kind === 'raid') q.raid = 1; moveU(s, q, to); }
    touch(s);
  }
  // play a seat's whole plan on its copy: { proj, rec, err, i (the move that failed) }
  function simProject(st, seat, plan, base) {
    const s = base || simBase(st, seat), rec = new Map(), mine = st.players[seat].powers;
    const list = plan && Array.isArray(plan.moves) ? plan.moves : null;
    if (!list) return { err: 'No moves.', proj: s, rec };
    if (list.length > 150) return { err: 'That\'s enough moves.', proj: s, rec };
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (!m || !mine.includes(m.pw) || !Array.isArray(m.ids) || !m.ids.length) return { err: 'That move isn\'t yours to make.', i, proj: s, rec };
      const a = { t: 'move', from: m.from, to: m.to, ids: m.ids }; if (m.raid) a.raid = true; if (m.bombard) a.bombard = true;
      const info = planInfo(s, m.pw, a); if (typeof info === 'string') return { err: info, i, proj: s, rec };
      planMove(s, m.pw, a, info, rec);
    }
    return { proj: s, rec };
  }
  // add a move to a draft plan (a: { from, to, u } or { ids }, raid): { plan } or an error
  function simAddMove(st, seat, plan, pw, a, kind) {
    const r = simProject(st, seat, plan, kind === 'reinf' ? simReinfBase(st, seat) : null); if (r.err) return r.err;
    const b = Object.assign({ t: 'move' }, a), info = planInfo(r.proj, pw, b); if (typeof info === 'string') return info;
    const m = { pw, from: a.from, to: a.to, ids: info.units.map(q => q.id) }; if (a.raid) m.raid = 1; if (a.mine) m.mine = a.mine; if (a.bombard) m.bombard = 1;
    const out = Object.assign({}, plan, { moves: (plan.moves || []).concat([m]) });
    if (!r.proj.reinf) { const e = simOrdersCapError(st, seat, out); if (e) return e; }
    return { plan: out };
  }
  // the base a seat's Reinforce plan is played on: units that moved (in an order, a clash or a retreat) or fought this
  // round, and new units, have no moves left; decoys never moved, so their units are free
  function simReinfBase(st, seat) {
    const s = simBase(st, seat), go = (st.sr && st.sr.go) || {}; s.reinf = 1;
    for (const u of s.u) { const t = u.on != null ? s.u.find(q => q.id === u.on) : null; if (go[u.id] || u.fought || (u.on != null && (!t || go[t.id] || t.fought))) u.mv = K[u.k].mv; }
    return s;
  }
  // ---------- orders (Andy, Dec 12, 07:52 and 07:53) ----------
  /* An order is one start place → one target with every unit going that way: each unit that moves goes from where it
   * starts to where it ends up, and all the units of a plan with the same start and end are one order (a tank that
   * goes A → B and on to C is in order A → C; troops that board at A and land at B are in A → B, their transport in
   * its own sea order). A plan holds at most CODEBREAK.maxOrders orders, decoys included. Each carries a label:
   * Definite (plan.lab[key] = 'D': can't be cancelled, redirected or shrunk in the revise), Maybe (the default) or
   * Decoy (plan.decoys: named units at a real start and a target they could reach, but it never happens; its units stay
   * free). The enemy's codebreakers never learn the label. */
  const okey = (f, t) => f + '>' + t;
  // where a unit's order goes: the end of its first attack leg (a plane that strikes and flies back is still an attack
  // on its target), else where it ends up
  function legTarget(rc, q) { const h = rc.legs.find(l => l.hostile); if (!h) return q.at; return h.kind === 'unload' || h.kind === 'bombard' ? h.to : h.path ? h.path[h.path.length - 1] : q.at; }
  // the orders of a plan (Andy, Dec 12, 10:35: "an order is choosing 5 countries, anyone that can make it can be part of
  // that order"): one order a target (a territory or a sea zone), with every unit whose move ends there (or whose
  // first attack leg does), from any start. Troops that land on B bring their transport (and warships ending in the sea
  // zone they land from) into order B. Each start is a group ({ from, ids, u }). Decoys are orders that never happen.
  function simOrders(st, seat, plan, r) {
    const out = [], by = new Map(), lab = (plan && plan.lab) || {}, moves = (plan && plan.moves) || [];
    if (moves.length) {
      r = r || simProject(st, seat, plan);
      const info = new Map(), tgt = new Map(), zoneTo = new Map(), still = [];
      for (const [id, rc] of r.rec) { const q = byId(r.proj, id); if (!q || !rc.legs.length) continue; info.set(id, { f: rc.legs[0].from, t: legTarget(rc, q), q, rc }); tgt.set(id, legTarget(rc, q)); }
      for (const [id, x] of info) { const U = x.rc.legs.find(l => l.kind === 'unload'); if (!U) continue; x.land = 1; if (!zoneTo.has(U.from)) zoneTo.set(U.from, U.to);
        if (U.t != null) { if (info.has(U.t)) { tgt.set(U.t, U.to); info.get(U.t).land = 1; } else if (!still.some(z => z.id === U.t)) still.push({ id: U.t, at: U.from, to: U.to }); } }
      for (const [id, x] of info) if (isSea(x.q.k) && !x.land && zoneTo.has(x.t)) { tgt.set(id, zoneTo.get(x.t)); x.land = 1; }
      moves.forEach((m, i) => { for (const id of m.ids || []) {
        const x = info.get(id); if (!x) continue; const t = tgt.get(id); if (x.f === t && !x.land) continue;
        const k = String(t); let o = by.get(k);
        if (!o) { o = { key: k, to: t, ids: [], mi: [], lab: lab[k] === 'D' ? 'D' : 'M', raid: 0, mine: 0, sea: 0, g: new Map() }; by.set(k, o); out.push(o); }
        if (!o.ids.includes(id)) { o.ids.push(id); if (x.q.raid) o.raid = 1; if (x.land) o.sea = 1; if (x.rc.legs.some(l => l.kind === 'bombard')) o.bomb = 1; const g = o.g.get(x.f) || (o.g.set(x.f, []), o.g.get(x.f)); g.push(id); }
        if (!o.mi.includes(i)) { o.mi.push(i); if (m.mine) o.mine = 1; }
      } });
      // a transport that stayed put while its troops boarded and landed joins their order too
      for (const z of still) { const o = by.get(String(z.to)); if (o && byId(st, z.id) && !out.some(p => p.ids.includes(z.id))) { o.ids.push(z.id); const g = o.g.get(z.at) || (o.g.set(z.at, []), o.g.get(z.at)); g.push(z.id); } }
    }
    for (const o of out) {
      const l = o.ids.map(id => byId(st, id)).filter(Boolean); o.pw = l.length ? leadOf(l) : moves[o.mi[0]].pw; o.u = count(l);
      o.parts = [...o.g].map(([f, ids]) => ({ from: f, ids, u: count(ids.map(id => byId(st, id)).filter(Boolean)) })).sort((a, b) => tot(b.u) - tot(a.u) || a.from - b.from);
      o.from = o.parts[0].from; o.froms = o.parts.map(p => p.from); delete o.g;
    }
    for (const d of (plan && Array.isArray(plan.decoys) ? plan.decoys : [])) {
      if (!d) continue; const l = (d.ids || []).map(id => byId(st, id)).filter(Boolean), u = count(l);
      out.push({ key: String(d.to), from: d.from, to: d.to, froms: [d.from], parts: [{ from: d.from, ids: (d.ids || []).slice(), u }], pw: d.pw, ids: (d.ids || []).slice(), mi: [], lab: 'X', decoy: 1, raid: d.raid ? 1 : 0, mine: 0, sea: 0, u });
    }
    return out;
  }
  const CAP_MSG = () => `${CODEBREAK.maxOrders} orders already: add to one of your orders, or cancel one.`;
  function simOrdersCapError(st, seat, plan, r) {
    const os = simOrders(st, seat, plan, r), N = nodes(st), real = new Set(os.filter(o => !o.decoy).map(o => o.key));
    for (const o of os) if (o.decoy && real.has(o.key)) return `${N[o.to].name} is a decoy's target: a real order can't go there too.`;
    if (CODEBREAK.maxOrders && os.length > CODEBREAK.maxOrders) return CAP_MSG();
    return null;
  }
  // a plan's decoys and labels: every decoy names units of this seat really at its start, going somewhere they could go
  function simDecoysError(st, seat, plan) {
    const ds = plan.decoys, mine = st.players[seat].powers, N = nodes(st);
    if (plan.lab != null && (typeof plan.lab !== 'object' || Array.isArray(plan.lab) || Object.keys(plan.lab).some(k => plan.lab[k] !== 'D' || !/^\d+$/.test(k)))) return 'That label is broken.';
    if (ds == null) return null; if (!Array.isArray(ds) || ds.length > (CODEBREAK.maxOrders || 30)) return 'That decoy is broken.';
    const seen = new Set(), s = simBase(st, seat);
    for (const d of ds) {
      if (!d || !mine.includes(d.pw) || !Array.isArray(d.ids) || !d.ids.length || !N[d.from] || !N[d.to]) return 'That decoy is broken.';
      const k = String(d.to); if (seen.has(k)) return 'One decoy a target.'; seen.add(k);
      if (d.ids.some(id => { const q = byId(st, id); return !q || q.pw !== d.pw || q.at !== d.from; })) return 'A decoy names units that are really at its start.';
      const a = { t: 'move', from: d.from, to: d.to, ids: d.ids }; if (d.raid) a.raid = true;
      const info = planInfo(s, d.pw, a); if (typeof info === 'string') return 'A decoy must look like a real order: ' + info;
    }
    return null;
  }
  // the revise after the codebreakers: Definite orders stay (more units may join), decoys stay decoys and none are added
  function simReviseError(st, seat, plan1, plan) {
    const N = nodes(st), o1 = simOrders(st, seat, plan1), o2 = simOrders(st, seat, plan), by2 = new Map(o2.map(o => [o.key, o]));
    for (const o of o1) if (o.lab === 'D') { const n = by2.get(o.key); if (!n || n.decoy || n.lab !== 'D' || o.ids.some(id => !n.ids.includes(id))) return `Definite orders can't be changed: → ${N[o.to].name}.`; }
    const d1 = new Set(o1.filter(o => o.decoy).map(o => o.key));
    for (const o of o2) { if (o.decoy && !d1.has(o.key)) return 'Decoys go in the first plan: the codebreakers have already listened.'; if (!o.decoy && d1.has(o.key)) return 'A decoy never happens: it can\'t become a real order.'; }
    return null;
  }
  // keep the moves that are still allowed, in order (after one is taken back, the ones that needed it drop out too)
  function simFilterMoves(st, seat, moves, kind) {
    const s = kind === 'reinf' ? simReinfBase(st, seat) : simBase(st, seat), rec = new Map(), out = [], mine = st.players[seat].powers;
    for (const m of moves || []) {
      if (!m || !mine.includes(m.pw) || !Array.isArray(m.ids)) continue;
      const ids = m.ids.filter(id => { const u = byId(s, id); return u && u.pw === m.pw && u.at === m.from; }); if (!ids.length) continue;
      const a = { t: 'move', from: m.from, to: m.to, ids }; if (m.raid) a.raid = true; if (m.bombard) a.bombard = true;
      const info = planInfo(s, m.pw, a); if (typeof info === 'string') continue;
      planMove(s, m.pw, a, info, rec); const q = { pw: m.pw, from: m.from, to: m.to, ids: info.units.map(u => u.id) }; if (m.raid) q.raid = 1; if (m.bombard) q.bombard = 1; if (m.mine && !mineMoveError(st, m, info.units)) q.mine = m.mine; out.push(q);
    }
    return out;
  }
  // the buy: { buy: { [pw]: cart }, place: [[pw, kind, at, n]] }, played on a copy (proj) for the screen and the checks
  function simBuyProject(st, seat, plan) {
    const s = simBase(st, seat), mine = st.players[seat].powers, buy = (plan && plan.buy) || {}, place = (plan && plan.place) || [];
    if (typeof buy !== 'object' || !Array.isArray(place) || place.length > 200) return { err: 'That isn\'t a buy.', proj: s };
    for (const k0 in buy) {
      const pw = +k0, cart = buy[k0], P = POW(st)[pw]; if (!mine.includes(pw) || !cart || typeof cart !== 'object') return { err: 'Not your power.', proj: s };
      let c = 0;
      for (const k in cart) {
        const n = cart[k]; if (!XKEYS.includes(k) && !K[k]) return { err: 'No such unit.', proj: s }; if (!(n >= 0) || n % 1) return { err: 'Buy whole units.', proj: s }; if (!n) continue;
        if (K[k] && P.buys && !P.buys.includes(k)) return { err: `${P.name} can only buy ${P.buys.map(q => K[q].many).join(' and ')}.`, proj: s };
        if (k === 'fac' && !st.opts.factories) return { err: 'Factories can\'t be bought in this game.', proj: s };
        const e = specialError(st, pw, k, n); if (e) return { err: e, proj: s };
        c += (XCOST[k] || K[k].cost) * n;
      }
      if (c > st.money[pw]) return { err: `${P.name}: not enough money.`, proj: s };
      s.money[pw] -= c; const h = s.held[pw]; for (const k in cart) if (cart[k] && k !== 'hut' && k !== 'cipher') h[k] = (h[k] || 0) + cart[k];
    }
    // free units for victories: 3 of the side's draw, picked with the buy
    let pickErr = null;
    for (const tm of ['axis', 'allies']) {
      const pp = pickFor(st, tm); if (pp == null || !mine.includes(pp)) continue;
      const keep = (plan && plan.pick || {})[tm]; const e = freePickError(st, pp, keep); if (e) { pickErr = pickErr || { err: e, pick: tm }; continue; }
      for (const i of keep) { const k = st.draw[tm].u[i]; s.held[pp][k] = (s.held[pp][k] || 0) + 1; }
    }
    for (let i = 0; i < place.length; i++) {
      const p = place[i]; if (!Array.isArray(p) || p.length !== 4) return { err: 'That isn\'t a placement.', proj: s, i };
      const [pw, k, at, n] = p; if (!mine.includes(pw) || !(n >= 1) || n % 1 || !(s.held[pw][k] >= n)) return { err: 'Nothing like that to place.', proj: s, i };
      for (let j = 0; j < n; j++) { if (!placeSpots(s, pw, k).includes(at)) return { err: isSea(k) ? 'Ships go into a sea zone next to one of your factories.' : 'Place units at one of your factories (as many a round as the territory is worth).', proj: s, i }; doPlace(s, pw, at, k, 1); }
    }
    return pickErr ? { proj: s, err: pickErr.err, pick: pickErr.pick } : { proj: s };
  }
  function simPlanError(st, seat, kind, plan) {
    if (!plan || typeof plan !== 'object') return 'No plan.';
    if (kind === 'buy') return simBuyProject(st, seat, plan).err || null;
    if (kind === 'plan' || kind === 'revise') { const r = simProject(st, seat, plan); return r.err || simOrdersError(st, seat, plan, r) || simDecoysError(st, seat, plan) || simOrdersCapError(st, seat, plan, r); }
    if (kind === 'reinf') return simProject(st, seat, { moves: plan.moves || [] }, simReinfBase(st, seat)).err || null;
    if (kind === 'clashend') { const c = st.sr.cend; if (!c) return 'No clash to settle.'; const wSeat = st.ctrl[c.win === 'A' ? c.A : c.D]; if (seat === wSeat) return plan.go === 'on' || plan.go === 'stay' ? null : 'Carry on or stay?'; return c.opts.includes(plan.to) ? null : 'Fall back to a place next to where you started, of your own, not either side of the clash.'; }
    if (kind === 'decide') { const b = st.battle; if (!b || (plan.go !== 'fight' && plan.go !== 'retreat')) return 'Press on or pull back?'; const side = st.ctrl[b.A] === seat ? 'A' : 'D'; return plan.go === 'retreat' && !simCanRetreat(st, b, side) ? 'Those units can\'t pull back.' : null; }
    return 'No plan.';
  }

  // ---------- the codebreakers ----------
  // the orders of this plan that the enemy cracks: a few of its moves, picked by a hash of the game, the round and the
  // order (never the dice), as many as the enemy side's codebreakers manage (crackCount). Public once sealed.
  function simLeak(st, seat, plan) {
    const tm = st.players[seat].team, foe = tm === 'axis' ? 'allies' : 'axis';
    const cracks = diceCracks(((st.sr && st.sr.dice) || {})[foe]);
    // every order of the plan, decoys too, in the same shape (the label never goes in): a decoy reads like a real order
    const b = B(st), reg = fs => [...new Set(fs.map(x => b.sector[x]).filter(i => i >= 0).map(i => b.sectors[i]))].sort();
    const list = simOrders(st, seat, plan || {}).map(o => ({ pw: o.pw, from: o.from, froms: o.froms, region: reg(o.froms), parts: o.parts, to: o.to, u: o.u, raid: o.raid, mine: o.mine, sea: o.sea ? 1 : 0, bomb: o.bomb ? 1 : 0, key: hsh(st.gid, st.round, seat, o.to, Math.min(...o.ids.map(Number)) | 0, 97) })).filter(o => tot(o.u));   // a move that drops mines is cracked like any other (and gives the minefield away)
    list.sort((a, b) => a.key - b.key);
    // the main blow: the biggest order (level 2 blacks out its target)
    let big = null; for (const o of list) if (!big || tot(o.u) > tot(big.u)) big = o;
    // this plan's orders numbered 1 to slots, repeating; a die cracks every order with its number, in every enemy plan
    const out = [];
    for (const c of cracks) for (let i = c.v - 1; i < list.length; i += CODEBREAK.slots) { const o = list[i]; const q = crackRead(o, crackLevel(st, foe, c.n), o === big); q.v = c.v; q.n = c.n; out.push(q); }
    return out;
  }

  // ---------- the secret phases: seal, take back, open ----------
  function simCheck(st, pw, a) {
    const sr = st.sr, w = sr.wait, seat = st.ctrl[pw], b = st.battle;
    if (w) {
      if (!w.who.includes(seat)) return w.kind === 'decide' ? 'The commanders in this battle are deciding.' : 'Your side has nothing to do now.';
      if (a.t === 'play') {
        const p = a.pw != null ? a.pw : pw; if (!st.players[seat].powers.includes(p)) return 'Not your card.';
        if (w.kind !== 'buy' || w.opening) return 'Event cards are played while everyone buys.';
        if (w.seal[seat] != null) return 'Take back "Done" first.';
        return playError(st, p, a.id);
      }
      if (a.t === 'seal') {
        if (w.opening || w.leaking) return 'Everyone is done: the plans are being opened.';
        if (w.seal[seat] != null) return 'You are already done.';
        if (typeof a.h !== 'string' || !/^[a-z0-9]{4,30}$/.test(a.h)) return 'That seal is broken.';
        if (a.leak != null) return 'That seal is broken.';
        return null;
      }
      if (a.t === 'leak') {
        if (!w.leaking || sr.leak[seat] != null) return 'Nothing to send now.';
        if (!Array.isArray(a.leak) || a.leak.length > 120) return 'That intercept is broken.';
        for (const o of a.leak) if (!o || (o.froms != null && (!Array.isArray(o.froms) || o.froms.length > 3 || o.froms.some(x => !nodes(st)[x]))) || (o.region != null && (!Array.isArray(o.region) || o.region.some(x => typeof x !== 'string'))) || (o.parts != null && (!Array.isArray(o.parts) || o.parts.some(p => !p || !nodes(st)[p.from] || typeof p.u !== 'object'))) || !st.players[seat].powers.includes(o.pw) || !nodes(st)[o.from] || (o.to != null && !nodes(st)[o.to]) || !(o.lvl >= 1 && o.lvl <= MAX_LVL) || (o.u != null && (typeof o.u !== 'object' || Object.keys(o.u).some(k => !K[k] || !(o.u[k] >= 1))))) return 'That intercept is broken.';
        return null;
      }
      if (a.t === 'unseal') return !w.opening && !w.leaking && w.seal[seat] != null ? null : 'Nothing to take back.';
      if (a.t === 'open') {
        if (!w.opening) return 'Not everyone is done yet.';
        if (w.open[seat] != null) return 'Already opened.';
        if (simHash(a.plan, a.salt) !== w.seal[seat]) return 'That isn\'t the plan you sealed.';
        if (w.kind === 'revise') {
          if (simHash(a.plan1, a.salt1) !== sr.s1[seat]) return 'That isn\'t the first plan you sealed.';
          if (canon(simLeak(st, seat, a.plan1)) !== canon(sr.leak[seat] || [])) return 'The cracked orders don\'t match the first plan.';
          const e1 = simPlanError(st, seat, 'plan', a.plan1); if (e1) return 'The first plan: ' + e1;
          const e = simPlanError(st, seat, 'revise', a.plan); if (e) return e;
          return simReviseError(st, seat, a.plan1, a.plan);
        }
        return simPlanError(st, seat, w.kind, a.plan);
      }
      return w.opening ? 'The plans are being opened.' : 'Make your plan, then press Done.';
    }
    if (!b) return 'Nothing to do now.';
    if (!simActors(st).includes(pw)) return b.stage === 'need' ? 'Waiting for casualties to be chosen.' : 'Waiting for the other commander.';
    if (a.t === 'cas') { if (b.stage !== 'need') return 'No casualties to choose.'; return pickError(st, b, b.need[0], a.pick || {}); }
    if (a.t === 'fight') return b.stage === 'start' || b.stage === 'decide' ? null : 'Not now.';
    if (a.t === 'retreat') { if (b.stage !== 'decide') return 'You can pull back after a round of fire.'; return simCanRetreat(st, b, b.dec === 'D' ? 'D' : 'A') ? null : (wxSet(st).has(b.at) && !b.clash ? wxMsg(st, b.at) : 'These units can\'t pull back (troops landed from the sea, or nowhere safe to go).'); }
    return 'Fight the battle.';
  }
  function simApply(st, pw, a) {
    const sr = st.sr, w = sr.wait, seat = st.ctrl[pw], P = POW(st);
    if (w && a.t === 'play') {
      const p = a.pw != null ? a.pw : pw; playCard(st, p, a.id);
      // the board changed: everyone who was done looks again
      if (Object.keys(w.seal).length) { w.seal = {}; log(st, 'A card was played: everyone checks their buy again.', p); }
      fx(st, 'reseal', { by: p }); return;
    }
    if (w && a.t === 'seal') {
      w.seal[seat] = a.h;
      fx(st, 'sealed', { seat, ph: w.kind });
      if (w.who.every(s => w.seal[s] != null)) simAllSealed(st);
      return;
    }
    if (w && a.t === 'leak') { sr.leak[seat] = a.leak.map(o => JSON.parse(JSON.stringify(o))); if (w.who.every(s => sr.leak[s] != null)) simIntel(st); return; }
    if (w && a.t === 'unseal') { delete w.seal[seat]; fx(st, 'unsealed', { seat, ph: w.kind }); return; }
    if (w && a.t === 'open') { w.open[seat] = { plan: stripPlan(a.plan) }; if (w.who.every(s => w.open[s] != null)) simAllOpen(st); return; }
    const b = st.battle;
    if (a.t === 'fight') { fightRound(st); if (a.all) while (st.battle === b && b.stage === 'decide' && actor(st) === pw) fightRound(st); return; }
    if (a.t === 'retreat') { simRetreat(st, [b.dec === 'D' ? 'D' : 'A']); return; }
    if (a.t === 'cas') { applyPick(st, b, b.need.shift(), a.pick); b.stage = 'fight'; advance(st); }
  }
  function simAllSealed(st) {
    const sr = st.sr, w = sr.wait, P = POW(st), N = nodes(st);
    if (w.kind === 'plan') {
      // the stations' dice, from the war's dice; each seat then sends the orders they point at (seats no die points
      // at have nothing to send)
      sr.s1 = Object.assign({}, w.seal); sr.leak = {}; sr.dice = {};
      for (const tm of ['axis', 'allies']) { const n = stationDice(st, tm); sr.dice[tm] = []; for (let i = 0; i < n; i++) sr.dice[tm].push(d6(st)); }
      for (const tm of ['axis', 'allies']) if (P.some(p => p.team === tm) && sr.dice[tm].length) { const d = sr.dice[tm], c = diceCracks(d), six = d.filter(v => v > CODEBREAK.slots).length; log(st, `📡 ${tm === 'axis' ? 'Axis' : 'Allied'} intercept stations roll ${d.join(', ')}${c.length ? ': ' + c.map(x => `order ${x.v} at level ${crackLevel(st, tm, x.n)}${x.n === 2 ? ' (a pair)' : x.n === 3 ? ' (a triple)' : x.n > 3 ? ` (${x.n} of a kind)` : ''}`).join(', ') : ''}${six ? `; ${six === 1 ? 'a 6' : six + ' sixes'} missed` : ''}.`, null); }
      fx(st, 'dice', { round: st.round, dice: JSON.parse(JSON.stringify(sr.dice)) });
      for (const s of w.who) { const tm = st.players[s].team, foe = tm === 'axis' ? 'allies' : 'axis'; if (!diceHits(sr.dice[foe]).length) sr.leak[s] = []; }
      w.leaking = true;
      if (w.who.every(s => sr.leak[s] != null)) simIntel(st);
      return;
    }
    w.opening = true; fx(st, 'opening', { ph: w.kind });
    if (!w.who.length) simAllOpen(st);
  }
  // a cracked order in words, at its level ("4 infantry Kiev → Smolensk" at level 5)
  function crackText(st, o) {
    const N = nodes(st), W = { S: 'small', M: 'medium', L: 'large' };
    if (o.to == null && !o.gar) return `an attack from ${o.region ? o.region.join(' and ') : (o.froms || [o.from]).map(x => N[x].name).join(', ')} (target unreadable) [level ${o.lvl}]`;
    const what = o.u ? desc(o.u) : o.size ? `a ${W[o.size]} force${o.cats ? ' (' + o.cats.map(c => CAT_NAME[c]).join(' and ') + ')' : ''}` : 'an attack';
    const from = o.parts ? o.parts.map(p => `${desc(p.u)} from ${N[p.from].name}`).join(', ') : o.region ? 'from ' + o.region.join(' and ') : 'from ' + (o.froms || [o.from]).map(x => N[x].name).join(', ');
    return o.parts ? `${N[o.to].name} ← ${from}${o.raid ? ' (bombing raid)' : ''}${o.sea ? ' (by sea)' : ''} [level ${o.lvl}]` : `${o.size ? what + ' ' : ''}${from} → ${o.to != null ? N[o.to].name : '█████ (the main blow)'}${o.raid ? ' (bombing raid)' : ''}${o.sea ? ' (by sea)' : ''} [level ${o.lvl}]`;
  }
  function simIntel(st) {
    const sr = st.sr, w = sr.wait, P = POW(st), N = nodes(st);
    {
      sr.intel = []; w.leaking = false;
      for (const s of w.who) for (const o of sr.leak[s] || []) sr.intel.push(Object.assign({ seat: s }, o));
      for (const tm of ['allies', 'axis']) {
        const got = sr.intel.filter(o => team(st, o.pw) !== tm); if (!P.some(p => p.team === tm)) continue;
        log(st, `📡 ${tm === 'axis' ? 'Axis' : 'Allied'} codebreakers crack ${got.length} enemy order${got.length === 1 ? '' : 's'}${got.length ? ': ' + got.map(o => crackText(st, o)).join('; ') : ''}.`, null, got.length > 0);
      }
      fx(st, 'intel', { round: st.round, intel: sr.intel.map(o => Object.assign({}, o)) });
      simWait(st, 'revise'); return;
    }
  }
  function simAllOpen(st) {
    const w = st.sr.wait;
    if (w.kind === 'buy') return simBuyReveal(st);
    if (w.kind === 'revise') return simReveal(st);
    if (w.kind === 'reinf') return simReinfReveal(st);
    if (w.kind === 'decide') return simDecided(st);
    if (w.kind === 'clashend') return clashEnded(st);
  }

  // ---------- 1. the buys, placed when everyone is done ----------
  function simBuyReveal(st) {
    const w = st.sr.wait, P = POW(st), N = nodes(st);
    for (const s of w.who) {
      const plan = w.open[s].plan || {};
      for (const tm of ['axis', 'allies']) { const pp = pickFor(st, tm); if (pp != null && st.players[s].powers.includes(pp) && !freePickError(st, pp, (plan.pick || {})[tm])) applyPickFree(st, pp, plan.pick[tm]); }
      for (const pw of st.players[s].powers) {
        const cart = (plan.buy || {})[pw] || {}; if (!tot(cart)) continue;
        st.cart = {}; for (const k in cart) if (cart[k]) st.cart[k] = cart[k];
        st.money[pw] -= worthCart(st.cart);
        fx(st, 'buy', { pw, cart: Object.assign({}, st.cart) });
        const ex = [st.cart.fac ? st.cart.fac + ' factory' : '', st.cart.hut ? 'a codebreakers\' hut' : '', st.cart.cipher ? 'a new cipher' : '', st.cart.stn ? 'an intercept station' : ''].filter(Boolean), un = desc(st.cart);
        log(st, `${P[pw].name} buys ${[un === 'nothing' && ex.length ? '' : un].concat(ex).filter(Boolean).join(' and ')}.`, pw);
        buySpecials(st, pw);
        const h = st.held[pw]; for (const k in st.cart) h[k] = (h[k] || 0) + st.cart[k]; st.cart = {};
      }
      for (const [pw, k, at, n] of plan.place || []) for (let j = 0; j < n; j++) { if (!(st.held[pw][k] > 0) || !placeSpots(st, pw, k).includes(at)) break; doPlace(st, pw, at, k, 1); }
      for (const pw of st.players[s].powers) if (tot(st.held[pw])) autoPlace(st, pw);   // what wasn't placed goes nearest the front
    }
    // new units guard their factory this round and move from the next (as in the game in turns, where they arrive at
    // the end of a turn): so bought units march a round after they are paid for in both modes
    for (const p of P) st.sr.halt[p.id] = haltFor(st, p.id);
    st.sr.leak = {}; st.sr.intel = [];
    simWait(st, 'plan');
  }

  // ---------- 3. the reveal: every move at once ----------
  function simReveal(st) {
    const sr = st.sr, w = sr.wait, N = nodes(st);
    sr.wait = null; st.step = 'sbattle'; sr.go = {}; sr.plans = {}; sr.bomb = []; sr.stop = []; sr.blitz = []; sr.works = []; sr.lay = [];
    for (const s of w.who) {
      const plan = w.open[s].plan, r = simProject(st, s, plan);
      sr.plans[s] = (plan.moves || []).map(m => Object.assign({ pw: m.pw, from: m.from, to: m.to, n: m.ids.length, ids: m.ids.slice(), raid: m.raid ? 1 : 0 }, m.bombard ? { bombard: 1 } : {}));
      for (const m of plan.moves || []) if (m.bombard) (sr.bomb || (sr.bomb = [])).push({ s, pw: m.pw, from: m.from, to: m.to, ids: m.ids.slice() });
      sr.works = sr.works.concat((plan.build || []).map(x => ({ s, x, clear: 0 })), (plan.clear || []).map(x => ({ s, x, clear: 1 })));
      sr.lay = sr.lay.concat((plan.minesH || []).map(h => ({ s, h })));
      for (const u of r.proj.u) {
        if (st.ctrl[u.pw] !== s) continue; const o = byId(st, u.id); if (!o) continue;
        const rc = r.rec.get(u.id); if (o.at === u.at && o.on === u.on && (!rc || rc.legs.every(l => l.kind === 'bombard'))) continue;   // (guns that bombard don't move)
        sr.go[u.id] = { to: u.at, on: u.on, raid: u.raid ? 1 : 0, legs: rc ? rc.legs : [], from: o.at, on0: o.on };
      }
    }
    const n = Object.values(sr.plans).reduce((x, l) => x + l.length, 0);
    log(st, `The orders are opened: ${n} move${n === 1 ? '' : 's'}, all at once.`, null, true);
    for (const s of w.who) { const ds = (w.open[s].plan.decoys || []); if (ds.length) log(st, `🎭 ${st.players[s].name}'s decoy${ds.length === 1 ? '' : 's'} never happen${ds.length === 1 ? 's' : ''}: ${ds.map(d => `${N[d.from].name} → ${N[d.to].name}`).join(', ')}.`, seatPw(st, s), false); }
    fx(st, 'reveal', { round: st.round, plans: JSON.parse(JSON.stringify(sr.plans)) });
    sr.stage = 'clash'; sr.q = simClashes(st);
    if (sr.q.length) log(st, `Border clashes: ${sr.q.map(c => `${N[c.at].name}–${N[c.to].name}`).join(', ')}.`, null, true);
    simNextBattle(st);
  }
  // enemy groups that cross the same border in opposite directions meet on it (planes fly over each other; troops
  // aboard ride with their transport, and boarding or landing is no crossing)
  function simClashes(st) {
    const by = new Map();
    for (const id of Object.keys(st.sr.go).map(Number).sort((a, b) => a - b)) {
      const g = st.sr.go[id], u = byId(st, id); if (!u || isAir(u.k) || u.on != null) continue;
      for (const L of g.legs) {
        if (L.kind !== 'move') continue;
        let a = L.from;
        for (const b of L.path) { const lo = Math.min(a, b), hi = Math.max(a, b), key = lo + '-' + hi; const e = by.get(key) || (by.set(key, { lo, hi, dir: {} }), by.get(key)); const d = team(st, u.pw) + ':' + a; (e.dir[d] || (e.dir[d] = [])).push(id); a = b; }
      }
    }
    const out = [];
    for (const e of [...by.values()].sort((x, y) => x.lo - y.lo || x.hi - y.hi)) {
      for (const [p, q] of [[e.lo, e.hi], [e.hi, e.lo]]) { const ax = e.dir['axis:' + p] || [], al = e.dir['allies:' + q] || []; if (ax.length && al.length) out.push({ kind: 'clash', at: p, to: q, ids: [...new Set(ax.concat(al))] }); }
    }
    return out;
  }
  // the battles, one at a time; when a stage runs out of battles the next stage's are found
  function simNextBattle(st) {
    const sr = st.sr; st.battle = null;
    if (sr.wait) return;   // the end of a border clash is being chosen
    for (let guard = 0; guard < 400; guard++) {
      while (sr.q.length) { const nb = sr.q.shift(); if (simStartBattle(st, nb)) return; }
      if (sr.stage === 'clash') { simMoveAll(st); sr.stage = 'mines'; if (startMineCheck(st, u => u.id in sr.go && !u.mined, () => true, 'sim')) return; continue; }
      if (sr.stage === 'mines') { sr.stage = 'sea'; sr.q = simSeaBattles(st); simListBattles(st); continue; }
      if (sr.stage === 'sea') { simLandings(st); simBombard(st); simCaptures(st); sr.stage = 'land'; sr.q = simLandBattles(st); simListBattles(st); continue; }
      if (sr.stage === 'land') { if (st.opts.reinforce === false) { sr.stage = 'end'; return simEndRound(st); } sr.stage = 'reinf'; return simWait(st, 'reinf'); }
      return;
    }
  }
  function simListBattles(st) { const q = st.sr.q, N = nodes(st); if (q.length) log(st, `${q.length} battle${q.length > 1 ? 's' : ''}, in this order: ${q.map(b => N[b.at].name + (b.kind === 'raid' ? ' (bombing raid)' : '')).join(', ')}.`, null); }
  function simStartBattle(st, nb) {
    const N = nodes(st), sr = st.sr, at = nb.at, P = POW(st);
    const base = { round: 0, stage: 'start', need: [], queue: [], rolls: [], aLost: {}, dLost: {}, amph: false };
    if (nb.kind === 'clash') {
      const stop = new Set(sr.stop), list = nb.ids.map(id => byId(st, id)).filter(u => u && !stop.has(u.id) && u.on == null);
      const ax = list.filter(u => team(st, u.pw) === 'axis'), al = list.filter(u => team(st, u.pw) === 'allies');
      if (!ax.length || !al.length || (!ax.some(u => fights(u.k)) && !al.some(u => fights(u.k)))) return false;
      st.battle = Object.assign(base, { at, to: nb.to, kind: N[at].sea ? 'sea' : 'land', clash: true, ids: list.map(u => u.id), A: leadOf(ax), D: leadOf(al), tA: 'axis', meet: true });
      fx(st, 'battle', { at, to: nb.to, A: st.battle.A, D: st.battle.D, type: st.battle.kind, clash: true, a: count(ax), d: count(al), after: snap(st, [at, nb.to]) });
      log(st, `⚔️ Border clash between ${N[at].name} and ${N[nb.to].name}: ${P[st.battle.A].short} and ${P[st.battle.D].short} cross the same border.`, null, true);
      return true;
    }
    const here = unitsAt(st, at);
    if (nb.kind === 'raid') {
      const o = st.own[at], bomb = here.filter(u => u.raid && isEnemy(st, u.pw, o));
      if (!bomb.length || !st.fac[at]) { for (const u of bomb) u.raid = 0; return false; }
      const A = leadOf(bomb);
      st.battle = Object.assign(base, { at, kind: 'raid', A, D: o, tA: team(st, A) });
      fx(st, 'battle', { at, A, D: o, type: 'raid', a: count(bomb), d: count(here.filter(u => u.pw === o && u.on == null)), after: snap(st, [at]) });
      return true;
    }
    if (!N[at].sea) {
      const o = st.own[at], att = here.filter(u => u.on == null && !isSea(u.k) && isEnemy(st, u.pw, o)), def = here.filter(u => u.on == null && !isSea(u.k) && friendly(st, u.pw, o));
      if (!att.length || !def.some(u => fights(u.k))) return false;
      const A = leadOf(att);
      st.battle = Object.assign(base, { at, kind: 'land', A, D: o, tA: team(st, A), amph: att.some(u => u.amph != null) });
      fx(st, 'battle', { at, A, D: o, type: 'land', a: count(att), d: count(def.filter(u => u.k !== 'aa')), after: snap(st, [at]) });
      return true;
    }
    const X = here.filter(u => u.on == null && team(st, u.pw) === 'axis'), Y = here.filter(u => u.on == null && team(st, u.pw) === 'allies');
    if (!X.length || !Y.length || (!X.some(u => fights(u.k)) && !Y.some(u => fights(u.k)))) return false;
    const stayed = u => !(u.id in sr.go), xs = X.some(stayed), ys = Y.some(stayed);
    const tA = xs && !ys ? 'allies' : 'axis', meet = xs === ys;
    const att = tA === 'axis' ? X : Y, def = tA === 'axis' ? Y : X;
    st.battle = Object.assign(base, { at, kind: 'sea', A: leadOf(att), D: leadOf(def), tA, meet });
    fx(st, 'battle', { at, A: st.battle.A, D: st.battle.D, type: 'sea', meet, a: count(att), d: count(def), after: snap(st, [at]) });
    return true;
  }
  // units that moved this round may pull back (a border clash: back to where they stand)
  const simMoved = (st, b, u) => u.amph == null && (b.clash || u.id in st.sr.go);
  function simRetreatTo(st, b, u) {
    const N = nodes(st), g = st.sr.go[u.id], home = g ? g.from : null;
    if (b.clash) return u.at;
    if (isAir(u.k)) return home != null && home !== b.at ? home : null;
    const safe = y => !unitsAt(st, y).some(q => isEnemy(st, q.pw, u.pw) && q.on == null && fights(q.k));
    const ok = y => y != null && y !== b.at && (isSea(u.k) ? N[y].sea : !N[y].sea && friendly(st, st.own[y], u.pw) && !restricted(st, u.pw, y)) && safe(y);
    if (ok(home)) return home;
    return N[b.at].adj.filter(ok).sort((x, y) => x - y)[0] != null ? N[b.at].adj.filter(ok).sort((x, y) => x - y)[0] : null;
  }
  // where a unit pulls back to: movers go back as before; a defender that stayed goes next door (Dec 12)
  const simLeaveTo = (st, b, side, u) => u.on != null ? null : simMoved(st, b, u) ? simRetreatTo(st, b, u) : side === 'D' && !b.clash ? defRetreatTo(st, b, u) : null;
  function simCanRetreat(st, b, side) {
    if (!b || b.kind === 'raid') return false;
    if (!b.clash && wxSet(st).has(b.at)) return false;
    return sideUnits(st, b, side).some(u => fights(u.k) && simLeaveTo(st, b, side, u) != null);
  }
  // after a round of dice: who may pull back decides (both at once, in secret, when both moved in)
  function simDecide(st) {
    const b = st.battle, cA = simCanRetreat(st, b, 'A'), cD = simCanRetreat(st, b, 'D');
    b.dec = cD && !cA ? 'D' : 'A';
    if (cA && cD) { b.stage = 'swait'; st.sr.wait = { kind: 'decide', who: [st.ctrl[b.A], st.ctrl[b.D]], seal: {}, open: {}, opening: false }; fx(st, 'sphase', { ph: 'decide', round: st.round, at: b.at }); }
  }
  function simDecided(st) {
    const w = st.sr.wait, b = st.battle; st.sr.wait = null; b.stage = 'decide';
    const go = s => (w.open[s] && w.open[s].plan && w.open[s].plan.go) || 'fight', sides = [];
    if (go(st.ctrl[b.A]) === 'retreat') sides.push('A'); if (go(st.ctrl[b.D]) === 'retreat') sides.push('D');
    if (sides.length) simRetreat(st, sides); else fightRound(st);
  }
  function simRetreat(st, sides) {
    const b = st.battle, N = nodes(st), P = POW(st);
    for (const side of sides) {
      const pw = side === 'A' ? b.A : b.D, moves = {};
      const list = cowardRoll(st, b, side, sideUnits(st, b, side).filter(u => simLeaveTo(st, b, side, u) != null));
      for (const u of list) {
        const to = simLeaveTo(st, b, side, u); if (to == null) continue;
        if (b.clash) { st.sr.stop.push(u.id); continue; }
        moveU(st, u, to); (moves[to] || (moves[to] = {}))[u.k] = (moves[to][u.k] || 0) + 1;
      }
      fx(st, 'retreat', { at: b.at, pw, moves: Object.keys(moves).map(x => ({ to: +x, u: moves[x] })), clash: !!b.clash, after: snap(st, [b.at].concat(Object.keys(moves).map(Number))) });
      log(st, b.clash ? `${P[pw].short} pulls back from the border and stays in ${N[side === 'A' ? b.at : b.to].name}.` : `${P[pw].short} pulls back from ${N[b.at].name}.`, pw);
      if (st.sig && !b.ptDone) { b.ptDone = 1; addPts(st, side === 'A' ? b.D : b.A, 1, `the enemy pulled back from ${N[b.at].name}`); }
    }
    const leftA = sideUnits(st, b, 'A').filter(u => !st.sr.stop.includes(u.id)).some(u => fights(u.k)), leftD = sideUnits(st, b, 'D').filter(u => !st.sr.stop.includes(u.id)).some(u => fights(u.k));
    if (leftA && leftD) { b.stage = 'decide'; simDecide(st); return; }   // troops landed from the sea (or with nowhere to go) fight on
    endBattle(st, leftA ? 'A' : leftD ? 'D' : 'none');
  }
  // when a battle ends: a border clash's losers (both, after a stand-off) stay where they started; attackers left in
  // enemy land after a battle they didn't win go back (or are lost if they can't)
  /* Border clash, the end (Andy, Dec 8, 16:13: "let winner choose where they want, loser has to go to a adjacent 3rd
   * location if they can"): the winner chooses to carry on to where it was going or to stay where it started; the
   * loser's survivors must fall back to a third place: next to the one they started from, neither of the two clash
   * places, their side's (land) or free of enemy warships (sea). With several such places they choose; both choices
   * are made at once, in secret. My reading of "if they can": with no such place they stay where they started. */
  function clashThird(st, b, side) {
    const N = nodes(st), start = side === 'A' ? b.at : b.to, list = sideUnits(st, b, side); if (!list.length) return [];
    const pw = list[0].pw, sea = N[start].sea;
    return N[start].adj.filter(y => y !== b.at && y !== b.to && !!N[y].sea === !!sea && (sea ? !warshipBlocks(st, y, pw, false) : friendly(st, st.own[y], pw) && !restricted(st, pw, y) && !unitsAt(st, y).some(q => isEnemy(st, q.pw, pw) && q.on == null && fights(q.k)))).sort((x, y) => x - y);
  }
  function clashEnd(st, b, win) {
    const L = win === 'A' ? 'D' : 'A', opts = clashThird(st, b, L), wl = sideUnits(st, b, win).length > 0;
    st.sr.cend = { at: b.at, to: b.to, win, A: b.A, D: b.D, ids: b.ids.slice(), opts, won: sideUnits(st, b, win).map(u => u.id), lost: sideUnits(st, b, L).map(u => u.id) };
    const who = []; if (wl) who.push(st.ctrl[win === 'A' ? b.A : b.D]); if (opts.length > 1) who.push(st.ctrl[win === 'A' ? b.D : b.A]);
    if (opts.length === 1) clashMove(st, opts[0]);
    if (who.length) { st.sr.wait = { kind: 'clashend', who, seal: {}, open: {}, opening: false }; fx(st, 'sphase', { ph: 'clashend', round: st.round, at: b.at }); }
    else st.sr.cend = null;
  }
  function clashMove(st, to) {
    const c = st.sr.cend, N = nodes(st), list = c.lost.map(id => byId(st, id)).filter(Boolean); if (!list.length) return;
    const from = list[0].at; for (const u of list) moveU(st, u, to);
    fx(st, 'retreat', { at: from, pw: list[0].pw, moves: [{ to, u: count(list) }], after: snap(st, [from, to]) });
    log(st, `${POW(st)[list[0].pw].short} falls back from the border to ${N[to].name}.`, list[0].pw);
    c.lost = [];
  }
  function clashEnded(st) {
    const w = st.sr.wait, c = st.sr.cend, N = nodes(st); st.sr.wait = null;
    const wSeat = st.ctrl[c.win === 'A' ? c.A : c.D], lSeat = st.ctrl[c.win === 'A' ? c.D : c.A];
    const go = w.open[wSeat] && w.open[wSeat].plan ? w.open[wSeat].plan.go : null;
    if (go === 'on') st.sr.stop = st.sr.stop.filter(id => !c.won.includes(id));
    else if (go === 'stay') { for (const id of c.won) if (!st.sr.stop.includes(id)) st.sr.stop.push(id); const u = byId(st, c.won[0]); if (u) log(st, `${POW(st)[u.pw].short} wins the clash and stays in ${N[u.at].name}.`, u.pw); }
    const to = w.open[lSeat] && w.open[lSeat].plan ? w.open[lSeat].plan.to : null;
    if (to != null && c.opts.includes(to)) clashMove(st, to);
    st.sr.cend = null; simNextBattle(st);
  }
  function simBattleOver(st, b, win) {
    if (b.clash) { const sides = win === 'A' ? ['D'] : win === 'D' ? ['A'] : ['A', 'D']; for (const s of sides) for (const u of sideUnits(st, b, s)) if (!st.sr.stop.includes(u.id)) st.sr.stop.push(u.id); if (win === 'A' || win === 'D') clashEnd(st, b, win); return; }
    if (b.kind !== 'land' || win === 'A') return;
    for (const u of sideUnits(st, b, 'A').filter(u => isLand(u.k))) { const to = simRetreatTo(st, b, u); if (to != null) moveU(st, u, to); else { killU(st, u); st.lost[u.pw]++; } }
  }
  // every move at once (groups stopped at a border stay home, with any troops that were to board their transports)
  function simMoveAll(st) {
    const sr = st.sr, N = nodes(st), stop = new Set(sr.stop), P = POW(st);
    const tStop = new Set([...stop].filter(id => { const u = byId(st, id); return u && u.k === 'tpt'; }));
    const linked = g => { const L = g.legs.length ? g.legs[g.legs.length - 1] : null; return g.on != null ? g.on : L && L.kind === 'unload' ? L.t : null; };
    // a transport stopped at a border (or sunk there) leaves the troops that were to board it ashore
    const tGone = t => t != null && (tStop.has(t) || !byId(st, t));
    const stopped = id => stop.has(id) || (tGone(linked(sr.go[id])) && sr.go[id].on0 == null) || (sr.go[id].on0 != null && tStop.has(sr.go[id].on0));
    for (const id of Object.keys(sr.go).map(Number).sort((a, b) => a - b)) {
      const u = byId(st, id), g = sr.go[id]; if (!u || stopped(id)) continue;
      const L = g.legs.length ? g.legs[g.legs.length - 1] : null;
      u.from = g.from; u.cm = g.legs.some(q => q.hostile) ? 1 : 0;
      if (L && L.kind === 'unload') { u.at = L.from; u.on = L.t; u.land = L.to; }   // aboard until the sea zone is clear
      else if (isAir(u.k)) {
        const h = g.legs.findIndex(q => q.hostile); let flown = 0; for (let i = 0; i < g.legs.length && (h < 0 || i <= h); i++) flown += (g.legs[i].path || [0]).length;
        if (h >= 0) { const q = g.legs[h]; u.at = q.path[q.path.length - 1]; u.ret = g.to; u.atk = 1; } else u.at = g.to;
        u.on = null; u.mv = flown;
      } else { u.at = g.to; u.on = g.on; }
      if (g.raid) u.raid = 1;
      for (const q of g.legs) if (q.kind === 'move' && q.hostile && u.k === 'tank') for (const y of q.path.slice(0, -1)) if (!N[y].sea && isEnemy(st, st.own[y], u.pw)) sr.blitz.push([y, u.id]);
    }
    for (const u of st.u) if (u.on != null) { const t = byId(st, u.on); if (t) u.at = t.at; }
    touch(st);
    // the map shows each planned move (those stopped at a border stay put)
    for (const s of Object.keys(sr.plans).map(Number)) for (const m of sr.plans[s]) {
      if (m.bombard) continue;
      const went = m.ids.map(id => byId(st, id)).filter(u => u && !stopped(u.id));
      if (went.length) fx(st, 'move', { pw: m.pw, from: m.from, to: m.to, path: [m.to], u: count(went), cargo: {}, mode: m.raid ? 'raid' : 'move', caps: [], simul: true, after: snap(st, [m.from, m.to]) });
    }
  }
  function simSeaBattles(st) { const out = [], b = B(st); for (let z = b.NL; z < b.N.length; z++) { const here = unitsAt(st, z).filter(u => u.on == null); if (here.some(u => team(st, u.pw) === 'axis') && here.some(u => team(st, u.pw) === 'allies')) out.push({ at: z, kind: 'sea' }); } return out; }
  // troops land from their sea zone once its battle is over, if their transport is still there and no enemy warships are
  function simLandings(st) {
    const N = nodes(st), P = POW(st), groups = new Map();
    for (const u of st.u.filter(q => q.land != null).sort((a, b) => a.id - b.id)) {
      const t = byId(st, u.on), to = u.land; delete u.land;
      if (!t || t.at !== u.at) continue;
      if (warshipBlocks(st, u.at, u.pw, false)) { log(st, `${P[u.pw].short} troops can't land in ${N[to].name}: enemy warships hold the sea.`, u.pw); continue; }
      const z = u.at; u.on = null; u.at = to; u.amph = isEnemy(st, st.own[to], u.pw) ? z : null; u.cm = 1; t.ul = 1;
      const key = u.pw + ':' + z + ':' + to, g = groups.get(key) || (groups.set(key, { pw: u.pw, z, to, u: {} }), groups.get(key)); g.u[u.k] = (g.u[u.k] || 0) + 1;
    }
    touch(st);
    for (const g of groups.values()) { fx(st, 'move', { pw: g.pw, from: g.z, to: g.to, path: [g.to], u: g.u, cargo: {}, mode: 'unload', caps: [], after: snap(st, [g.z, g.to]) }); log(st, `${P[g.pw].short} lands ${desc(g.u)} in ${N[g.to].name}${isEnemy(st, st.own[g.to], g.pw) ? ' (an amphibious assault)' : ''}.`, g.pw); }
  }
  // land the enemy left empty (no units that fight) is taken at once, and tanks take the empty land they drove through
  function simCaptures(st) {
    const b = B(st), caps = [];
    for (let x = 0; x < b.NL; x++) {
      const o = st.own[x], here = unitsAt(st, x), inv = here.filter(u => u.on == null && isLand(u.k) && u.k !== 'aa' && isEnemy(st, u.pw, o));
      if (!inv.length || here.some(u => u.on == null && !isSea(u.k) && friendly(st, u.pw, o) && fights(u.k))) continue;
      capture(st, x, leadOf(inv), caps);
    }
    for (const [y, id] of st.sr.blitz) { const u = byId(st, id); if (!u || !isEnemy(st, st.own[y], u.pw) || unitsAt(st, y).some(q => friendly(st, q.pw, st.own[y]))) continue; capture(st, y, u.pw, caps); }
  }
  function simLandBattles(st) {
    const out = [], b = B(st);
    for (let x = 0; x < b.NL; x++) {
      const o = st.own[x], here = unitsAt(st, x).filter(u => u.on == null && !isSea(u.k)), att = here.filter(u => isEnemy(st, u.pw, o));
      if (!att.length) continue;
      if (att.every(u => u.raid)) { if (st.fac[x] && st.opts.bombing) out.push({ at: x, kind: 'raid' }); continue; }
      for (const u of att) u.raid = 0;   // bombers sent to raid fight with the attack instead
      if (here.some(u => friendly(st, u.pw, o) && fights(u.k))) out.push({ at: x, kind: 'land' });
    }
    return out.sort((a, c) => (a.kind === 'raid' ? 0 : 1) - (c.kind === 'raid' ? 0 : 1) || a.at - c.at);
  }
  // planes that attacked fly home: to where they planned to land, else where they took off, else the nearest place
  // they can still reach (land held since the round began, or room on a carrier); with nowhere to land they are lost
  // ---------- 5. Reinforce: everyone's sealed moves up to the front, all at once (no battles) ----------
  function simReinfReveal(st) {
    const sr = st.sr, w = sr.wait, N = nodes(st), done = []; sr.wait = null; st.step = 'sbattle';
    // every side's plan is played on the board as it was (all at once), then all are applied
    const proj = w.who.map(s => { const plan = (w.open[s] && w.open[s].plan) || {}; return [s, plan, simProject(st, s, { moves: plan.moves || [] }, simReinfBase(st, s))]; });
    for (const [s, plan, r] of proj) {
      if (r.err || !(plan.moves || []).length) continue;
      for (const q of r.proj.u) { if (!r.rec.has(q.id)) continue; const u = byId(st, q.id); if (!u) continue; u.at = q.at; u.on = q.on != null ? q.on : null; u.mv = q.mv; }
      for (const q of r.proj.u) { if (q.on == null) continue; const u = byId(st, q.id), t = byId(st, q.on); if (u && t && u.on === q.on) u.at = t.at; }   // cargo rides with its transport
      done.push([s, plan.moves]);
    }
    // two sides' reinforcing ships that ended in one sea zone both turn back (Reinforce starts no battle)
    const go0 = {}; for (const [s, moves] of done) for (const m of moves) for (const id of m.ids) if (go0[id] == null) go0[id] = m.from;
    for (let z = B(st).NL; z < nodes(st).length; z++) {
      const here = unitsAt(st, z).filter(u => u.on == null); if (!(here.some(u => team(st, u.pw) === 'axis') && here.some(u => team(st, u.pw) === 'allies'))) continue;
      for (const u of here) if (u.id in go0 && isSea(u.k) && nodes(st)[go0[u.id]].sea) { const back = go0[u.id]; u.at = back; for (const c of st.u) if (c.on === u.id) c.at = back; log(st, `🚢 ${POW(st)[u.pw].short} ${K[u.k].one} turns back: enemy ships reinforced ${nodes(st)[z].name} too.`, u.pw); }
    }
    touch(st);
    for (const [s, moves] of done) {
      for (const m of moves) { const l = m.ids.map(id => byId(st, id)).filter(Boolean); if (l.length) fx(st, 'move', { pw: m.pw, from: m.from, to: m.to, path: [m.to], u: count(l), cargo: {}, mode: 'move', caps: [], simul: true, after: snap(st, [m.from, m.to]) }); }
      log(st, `🚚 ${st.players[s].name} brings up reinforcements: ${moves.map(m => `${desc(count(m.ids.map(id => byId(st, id)).filter(Boolean)))} ${N[m.from].name} → ${N[m.to].name}`).join('; ')}.`, seatPw(st, s), false);
    }
    sr.stage = 'end'; simEndRound(st);
  }
  // the guns fire (after the sea battles and landings, before the land battles): one shot each at its attack into the
  // place next door; the target's own artillery fires back once at the guns (counter-battery; anti-aircraft guns only
  // fire at planes, and nothing else there can reach them). Hits are taken from land units, cheapest first.
  function simBombard(st) {
    const sr = st.sr, N = nodes(st), P = POW(st);
    for (const g of sr.bomb || []) {
      const guns = g.ids.map(id => byId(st, id)).filter(u => u && u.at === g.from && u.on == null); if (!guns.length) continue;
      const foes = unitsAt(st, g.to).filter(u => isEnemy(st, u.pw, g.pw) && u.on == null && isLand(u.k)); if (!foes.length) continue;
      const shots = [], back = []; let hits = 0, bh = 0;
      for (const u of guns) { const r = d6(st); shots.push({ k: 'art', r, v: K.art.att, h: r <= K.art.att }); if (r <= K.art.att) hits++; u.fought = 1; }
      for (const u of foes.filter(q => q.k === 'art')) { const r = d6(st); back.push({ k: 'art', r, v: K.art.def, h: r <= K.art.def }); if (r <= K.art.def) bh++; }
      const kill = (list, n) => { const out = {}; for (const u of list.slice().sort((x, y) => K[x.k].cost - K[y.k].cost || x.id - y.id)) { if (!n) break; out[u.k] = (out[u.k] || 0) + 1; n--; st.lost[u.pw]++; killU(st, u); } return out; };
      const lost = kill(foes, hits), glost = kill(guns, bh), dp = foes[0].pw;
      st.kills[g.pw] += tot(lost); st.kills[dp] += tot(glost);
      fx(st, 'bombard', { from: g.from, to: g.to, pw: g.pw, n: guns.length, hits, lost, back: back.length, glost, a: shots, d: back, after: snap(st, [g.from, g.to]) });
      log(st, `💥 ${P[g.pw].short} artillery in ${N[g.from].name} bombards ${N[g.to].name}: ${guns.length} gun${guns.length === 1 ? '' : 's'}, ${hits} hit${hits === 1 ? '' : 's'}${tot(lost) ? ` (${desc(lost)} lost)` : ''}${back.length ? `; their artillery fires back: ${bh} hit${bh === 1 ? '' : 's'}${tot(glost) ? ` (${desc(glost)} lost)` : ''}` : ''}.`, g.pw, true);
    }
    sr.bomb = [];
  }
  function simLandPlanes(st) {
    const N = nodes(st), P = POW(st);
    const fits = (u, y) => landingOK(st, u.pw, y, u.k, y === u.at ? 0 : 1) && (!N[y].sea || y !== u.at || unitsAt(st, y).filter(q => q.k === 'ftr' && friendly(st, q.pw, u.pw)).length <= unitsAt(st, y).filter(q => q.k === 'cv' && friendly(st, q.pw, u.pw)).length * 2);
    for (const u of st.u.filter(q => isAir(q.k)).sort((a, b) => a.id - b.id)) {
      if (!u.atk && fits(u, u.at)) continue;
      const D = airDist(st, u.at), left = K[u.k].mv - (u.mv || 0);
      let best = null;
      for (const y of [u.ret, u.from, u.atk ? u.at : null]) if (y != null && N[y] && D[y] <= left && fits(u, y)) { best = y; break; }
      if (best == null) for (let y = 0; y < N.length; y++) if (D[y] <= left && fits(u, y) && (best == null || D[y] < D[best])) best = y;
      const from = u.at;
      if (best == null) { killU(st, u); st.lost[u.pw]++; fx(st, 'lost', { pw: u.pw, at: from, u: { [u.k]: 1 }, after: snap(st, [from]) }); log(st, `${P[u.pw].short} loses a ${K[u.k].one} with nowhere to land near ${N[from].name}.`, u.pw, true); continue; }
      if (best !== from) { moveU(st, u, best); fx(st, 'move', { pw: u.pw, from, to: best, path: [best], u: { [u.k]: 1 }, cargo: {}, mode: 'move', caps: [], after: snap(st, [from, best]) }); }
      delete u.atk; delete u.ret;
    }
  }
  function simEndRound(st) {
    const P = POW(st), b = B(st);
    st.battle = null; st.step = 'sbattle';
    simLandPlanes(st);
    for (const u of st.u) { if (u.hit) u.hit = 0; delete u.land; delete u.ret; delete u.atk; }
    // wire is built (or cleared) where the side still holds the territory and still has troops there; new minefields
    for (const w of st.sr.works || []) { const mine = st.players[w.s].powers, here = unitsAt(st, w.x).filter(u => mine.includes(u.pw) && isLand(u.k) && u.k !== 'aa'); const pw = here.length ? here[0].pw : mine[0]; if (here.length && !wireError(st, pw, w.x, !!w.clear, here)) setWire(st, pw, w.x, !!w.clear); }
    for (const l of st.sr.lay || []) layMine(st, seatPw(st, l.s), l.h);
    st.sr.works = []; st.sr.lay = [];
    if (st.sig) { st.sig.dig = null; for (const tm of ['axis', 'allies']) { const h = st.sig.hut[tm], hp = st.sig.hutPw[tm]; if (h != null && hp >= 0 && team(st, st.own[h]) === tm) addPts(st, hp, 1, 'the codebreakers\' hut'); } }
    for (const pw of b.order) {
      if (!alive(st, pw)) continue;
      const inc = incomeOf(st, pw); st.money[pw] += inc.total; st.inc[pw] = inc.total;
      fx(st, 'income', { pw, n: inc.total, parts: inc.parts, capLost: inc.capLost });
      log(st, inc.capLost ? `${P[pw].name} has lost its capital and collects nothing.` : `${P[pw].name} collects ${inc.total}${inc.parts.length > 1 ? ` (${inc.parts.filter(p => p[1]).map(p => `${p[0]} ${p[1]}`).join(', ')})` : ''}.`, pw);
    }
    st.sr.go = {}; st.sr.stop = []; st.sr.blitz = []; st.sr.q = []; st.sr.stage = null;
    if (victoryCheck(st, true)) return;
    st.round++; fx(st, 'round', { round: st.round });
    newRound(st); simStartRound(st);
  }

  // ======================= fog =======================
  // The board is open: the secrets are the dice to come, the other bots' personalities, the order of the event deck,
  // and with Signals on, the attacker's sealed orders (the defender only gets its intercept, decoded to its level)
  // and the intercept itself (only the defending side reads it).
  function fog(st, pw) {
    const v = Object.assign({}, st, { log: [], fxq: [], fx: { seq: st.fx.seq } });
    v.fogFor = pw; v.seed = 0;
    v.players = st.players.map((p, i) => Object.assign({}, p, { persona: st.ctrl[pw] === i ? p.persona : null }));
    if (st.sig) {
      const mine = st.turn >= 0 && friendly(st, pw, st.turn);
      v.sig = Object.assign({}, st.sig, { orders: mine ? st.sig.orders : null, decoys: mine ? st.sig.decoys : null, tel: mine ? null : st.sig.tel });
    }
    if (st.ev) v.ev = Object.assign({}, st.ev, { deck: null, deckN: st.ev.deck.length });
    return v;
  }

  const E = { vic, K, KINDS, LANDK, AIRK, SEAK, FAC_COST, TH, board, B, POW, nodes, idOf, newGame, check, isLegal, apply, actor, fog, unitsAt, enemyUnitsAt, isEnemy, friendly, team, count, tot, desc, worth,
    mvLeft, moveInfo, findPath, landingOK, canLandWithin, placeSpots, placeLimit, incomeOf, vcCount, capitalOf, alive, sideUnits, eligible, capacity, autoPick, realChoice, controller, cargoOf, room,
    restricted, warshipBlocks, hasCombat, isLand, isAir, isSea, fights, parseUnits, look, worthCart, STEPS,
    // Signals, event cards and weather
    RETREAT, retreatNeed, canRetreatD, defRetreatTo,
    XCOST, DECOY_COST, MAX_LVL, CAT, CAT_NAME, SIZE_N, sizeOf, decoyCost, orderPool, orderTargets, decoyTargets, decoyFromOK, attacksOf, buildTel, reactorFor, attackTarget, offOrders,
    reactSources, reactDests, reactUnits, reactLeft, REACT, wxSet, wxAt, airDist, eraOf, specialError, mainDefender, battleBonus, hsh,
    // simultaneous rounds
    CODEBREAK, SIM_STEPS, crackCount, simOrders, simOrdersCapError, simDecoysError, simReviseError, simReinfBase, simHash, simActors, simBase, simProject, simAddMove, simFilterMoves, simBuyProject, simPlanError, simLeak, simCanRetreat, simRetreatTo, planHostile, canon, placeOn: doPlace,
    // barbed wire and mines
    MINE, mineHash, wireOf, wireError, stayers, mineZones, mineMoveError, surface, ACE, WINS, aceLevel, aceBonus, nextWins,
    DRAW_W, drawKinds, ensureDraws, pickFor, freePickError, clashThird, stations, diceHits, diceCracks, crackBase, crackLevel, crackRead, crackText };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.IFE = E;
})(typeof window !== 'undefined' ? window : globalThis);
