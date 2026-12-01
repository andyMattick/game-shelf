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
  const XCOST = { fac: FAC_COST, hut: 12, cipher: 10 }, XKEYS = ['fac', 'hut', 'cipher'], DECOY_COST = 2, MAX_LVL = 5;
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
    plan.forEach((keys, i) => keys.forEach(k => { st.ctrl[b.pk[k]] = i; }));
    list.forEach((p, i) => st.players.push({ id: i, name: String(p.name || 'Player ' + (i + 1)).slice(0, 24), cid: p.cid || null, bot: !!p.bot, persona: p.bot ? (p.persona || null) : null,
      powers: plan[i].map(k => b.pk[k]), team: P[b.pk[plan[i][0]]].team, choose: !p.bot && !!p.choose }));
    // bots without a personality get one at random (seeded), different from each other where possible
    const pers = root.IFBots ? root.IFBots.PERSONAS : null;
    if (pers) st.players.forEach(p => { if (!p.bot || (p.persona && pers[p.persona])) return; const fit = k => pers[k].team === p.team && (!pers[k].th || pers[k].th.includes(T.id)); const pool = Object.keys(pers).filter(k => fit(k) && !st.players.some(q => q.persona === k)); const all = Object.keys(pers).filter(fit); const from = pool.length ? pool : all; p.persona = from[Math.floor(rand(st) * from.length)]; });
    for (const [name, us] of Object.entries(T.setup)) { const x = b.M.idOf(name), u = parseUnits(us); for (const k in u) for (let j = 0; j < u[k]; j++) addU(st, k, st.own[x], x); }
    for (const [name, pk, us] of T.fleets) { const x = b.M.idOf(name), u = parseUnits(us); for (const k in u) for (let j = 0; j < u[k]; j++) addU(st, k, b.pk[pk], x); }
    P.forEach(p => { st.money[p.id] = incomeOf(st, p.id).total + (p.money || 0); });
    log(st, `${T.name}. ${P.filter(p => p.team === 'axis').map(p => p.name).join(' and ')} against ${P.filter(p => p.team === 'allies').map(p => p.name).join(', ')}. ${o.length === 'short' ? `A short war of ${vic(T.id, o).shortRounds} rounds.` : 'To the finish.'}`, null, true);
    newRound(st);
    startTurn(st, st.turn);
    return st;
  }
  function log(st, t, who, big) { st.log.push({ t, who: who == null ? null : who, r: st.round, big: !!big }); if (st.log.length > 160) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = st.fxq.concat([st.fx]).slice(-90); }
  // what a place looks like now (the renderer applies these after an animation)
  function look(st, x) {
    const by = {}; for (const u of unitsAt(st, x)) { const s = by[u.pw] || (by[u.pw] = { pw: u.pw, u: {}, c: {}, d: 0 }); if (u.on != null) s.c[u.k] = (s.c[u.k] || 0) + 1; else { s.u[u.k] = (s.u[u.k] || 0) + 1; if (u.hit) s.d++; } }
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
    const V = TH.byId[th].victory, d = TARGET_STEP[(o && o.target) || 'standard'] || 0, n = board(th).vcs.length;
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
    for (const u of st.u) { u.mv = 0; u.from = null; u.cm = 0; u.ul = 0; u.bomb = 0; u.amph = null; u.raid = 0; u.fought = 0; }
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
    if (st.step === 'combat') { st.step = 'battle'; findBattles(st); startNextBattle(st); return; }
    if (st.step === 'battle') { st.step = 'noncombat'; return; }
    if (st.step === 'noncombat') { landPlanes(st); const h = st.held[pw]; for (const k in st.cart) h[k] = (h[k] || 0) + st.cart[k]; st.cart = {}; st.step = 'place'; if (!tot(h)) return nextStep(st); return; }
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
  const sideUnits = (st, b, side) => unitsAt(st, b.at).filter(u => u.on == null && (side === 'A' ? u.pw === b.A : isEnemy(st, u.pw, b.A)) && (side === 'D' || u.k !== 'aa') && !(nodes(st)[b.at].sea ? isLand(u.k) : isSea(u.k)));
  // who may be hit by a volley of this kind
  const FILTERS = { any: () => true, air: u => isAir(u.k), notAir: u => !isAir(u.k), notSub: u => u.k !== 'sub' };
  const eligible = (st, b, side, f) => sideUnits(st, b, side).filter(u => u.k !== 'aa' && FILTERS[f](u));
  const capacity = list => list.reduce((s, u) => s + (u.k === 'bb' && !u.hit ? 2 : 1), 0);
  // roll a volley: shooters fire at a value; returns dice and hits split by what they may hit
  function volley(st, list, side, round, enemyHasDD, ownHasDD) {
    const dice = [], hits = { any: 0, notAir: 0, notSub: 0 };
    let boost = side === 'A' ? list.filter(u => u.k === 'art').length : 0;
    const ord = list.slice().sort((a, b) => KINDS.indexOf(a.k) - KINDS.indexOf(b.k));
    for (const u of ord) {
      let v = side === 'A' ? K[u.k].att : K[u.k].def;
      if (side === 'A' && u.k === 'inf' && boost > 0) { v = 2; boost--; }
      if (v <= 0) continue;
      v = Math.max(1, Math.min(6, v + battleBonus(st, u, side, round)));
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
    const rest = list.slice().sort((x, y) => (x.k === 'tpt') - (y.k === 'tpt') || K[x.k].cost - K[y.k].cost || (x.k === 'bb' ? -1 : 0));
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
      for (const u of c) { if (!n) break; lost[k] = (lost[k] || 0) + 1; n--; killU(st, u); }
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
  }
  function endBattle(st, win) {
    const b = st.battle, N = nodes(st), pw = b.A, at = b.at, caps = [];
    const A = sideUnits(st, b, 'A');
    if (win === 'A' && !N[at].sea && A.some(u => isLand(u.k))) capture(st, at, pw, caps);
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
    log(st, `⚔️ ${N[at].name}: ${win === 'A' ? `${P[pw].short} wins` : win === 'D' ? `${P[b.D].short} holds` : 'neither side can finish it'} after ${b.round} round${b.round === 1 ? '' : 's'} (${P[pw].short} lost ${desc(b.aLost)}; ${P[b.D].short} lost ${desc(b.dLost)}).`, pw, caps.length > 0 || tot(b.aLost) + tot(b.dLost) > 5);
    startNextBattle(st);
  }
  function raid(st) {
    const b = st.battle, N = nodes(st), at = b.at, bombers = unitsAt(st, at).filter(u => u.pw === b.A && u.raid), def = st.own[at];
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
    b.round++; b.stage = 'fight';
    const A = sideUnits(st, b, 'A'), D = sideUnits(st, b, 'D');
    b.queue = [];
    if (b.round === 1 && !N[b.at].sea && D.some(u => u.k === 'aa') && A.some(u => isAir(u.k))) b.queue.push('aa');
    const aDD = A.some(u => u.k === 'dd'), dDD = D.some(u => u.k === 'dd');
    if ((A.some(u => u.k === 'sub') && !dDD) || (D.some(u => u.k === 'sub') && !aDD)) b.queue.push('sub');
    b.queue.push('main');
    advance(st);
  }
  function retreat(st) {
    const b = st.battle, N = nodes(st), moves = {};
    const A = sideUnits(st, b, 'A').filter(u => u.amph == null);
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
    for (const k of ['fac', 'bb', 'cv', 'cru', 'dd', 'sub', 'tpt', 'tank', 'art', 'ftr', 'bmb', 'aa', 'inf']) {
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
    const b = st.battle; if (b && b.stage === 'need' && b.need.length) return b.need[0].side === 'A' ? b.A : b.D;
    if (st.step === 'react' && st.sig && st.sig.reactor >= 0) return st.sig.reactor;   // the defender reacts to the intercept
    return st.turn;
  }
  function check(st, pw, a) {
    if (!a || typeof a !== 'object') return 'No action.';
    if (st.phase !== 'play') return 'The war is over.';
    if (a.t === 'pref') return typeof a.choose === 'boolean' && a.seat >= 0 && st.players[a.seat] ? null : 'No such player.';
    if (actor(st) !== pw) return st.battle && st.battle.stage === 'need' ? 'Waiting for casualties to be chosen.' : 'It is not your turn.';
    const S = st.step, P = POW(st)[pw];
    if (a.t === 'cas') { const b = st.battle; if (!b || b.stage !== 'need') return 'No casualties to choose.'; return pickError(st, b, b.need[0], a.pick || {}); }
    if (S === 'buy') {
      if (a.t === 'next') return null;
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
      if (a.t === 'move') { const r = moveInfo(st, pw, a); return typeof r === 'string' ? r : null; }
      return S === 'combat' ? 'Make your combat moves, then go on to the battles.' : 'Make your non-combat moves, then go on.';
    }
    if (S === 'battle') {
      const b = st.battle;
      if (a.t === 'next') return b ? 'Fight the battles first.' : null;
      if (!b) return 'No battles left.';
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
    if (a.t === 'pref') { st.players[a.seat].choose = a.choose; return st; }
    if (a.t === 'next') { nextStep(st); return st; }
    if (a.t === 'play') { playCard(st, pw, a.id); return st; }
    if (st.step === 'orders' || st.step === 'react') { (st.step === 'orders' ? applyOrder : applyReact)(st, pw, a); return st; }
    if (a.t === 'buy') { const c = XCOST[a.k] || K[a.k].cost; st.cart[a.k] = (st.cart[a.k] || 0) + a.n; st.money[pw] -= c * a.n; if (!st.cart[a.k]) delete st.cart[a.k]; return st; }
    if (a.t === 'buyAll') { st.money[pw] += worthCart(st.cart); st.cart = {}; for (const k in a.cart) if (a.cart[k]) st.cart[k] = a.cart[k]; st.money[pw] -= worthCart(st.cart); nextStep(st); return st; }
    if (a.t === 'move') { doMove(st, pw, a); return st; }
    if (a.t === 'fight') {
      const b = st.battle; fightRound(st);
      if (a.all) while (st.battle === b && b.stage === 'decide') fightRound(st);
      return st;
    }
    if (a.t === 'retreat') { retreat(st); return st; }
    if (a.t === 'cas') { const b = st.battle; applyPick(st, b, b.need.shift(), a.pick); b.stage = 'fight'; advance(st); return st; }
    if (a.t === 'place') { doPlace(st, pw, a.at, a.k, a.n || 1); if (!tot(st.held[pw])) nextStep(st); return st; }
    if (a.t === 'placeAll') { autoPlace(st, pw); nextStep(st); return st; }
    return st;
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
    XCOST, DECOY_COST, MAX_LVL, CAT, CAT_NAME, SIZE_N, sizeOf, decoyCost, orderPool, orderTargets, decoyTargets, decoyFromOK, attacksOf, buildTel, reactorFor, attackTarget, offOrders,
    reactSources, reactDests, reactUnits, reactLeft, REACT, wxSet, wxAt, airDist, eraOf, specialError, mainDefender, battleBonus, hsh };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.IFE = E;
})(typeof window !== 'undefined' ? window : globalThis);
