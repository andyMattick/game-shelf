/* ---------------------------------------------------------------------------
 * modes.js — replay value: Sandbox, Daily/Weekly challenge, Random Town (shareable seeds),
 * mutators, Franchise (New Game+) with franchise points, and richer contracts (VIPs, chains,
 * seasonal specials, reputation tiers).
 *
 * Design: pure logic on top of the deterministic sim. Everything plugs into the sim through
 * Sim.hooks (see HOOKS in sim.js) and s.mods, so old saves/tests are untouched. No network, no Math.random in
 * sim paths (hooks use a seeded stream kept in s.mx). The UI half (bottom of file) is a set of modal
 * builders wired up by game.js through Modes.bindUI().
 * Unity port: this file maps to a ModeService + ScriptableObject MutatorDefs.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports;
  const Sim = NODE ? require('./sim.js') : root.Sim;
  const HOOKS = Sim.hooks;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ seeded helpers (never Math.random)
  function hashStr(str) { let h = 2166136261 >>> 0; str = String(str); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function mk(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rpick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
  const rint = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  // stream for in-sim hooks: derived from the sim seed and a counter that is saved with the game
  function mxr(s) { s.mx = s.mx || { n: 0 }; s.mx.n = (s.mx.n + 1) | 0; return mk((s.seed | 0) ^ Math.imul(s.mx.n, 0x9E3779B1))(); }

  const pad = (n) => (n < 10 ? '0' : '') + n;
  const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function weekKey(d) { // ISO week, local time
    d = new Date((d || new Date()).getTime()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const w1 = new Date(d.getFullYear(), 0, 4);
    return d.getFullYear() + '-W' + pad(1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7));
  }

  // ------------------------------------------------------------------ mutators (data-driven; mods merge into s.mods)
  // mods: wallet/cost/spawn/wage/ballCost multiply; kids/teen add; everything else (tax, haunt, ...) takes the biggest value.
  const MULT = ['wallet', 'cost', 'spawn', 'wage', 'ballCost'], ADD = ['kids', 'teen'];
  const MUTATORS = {
    pizzatax:   { name: 'Pizza Tax',            icon: '\u{1F355}', kind: 'bad',  mods: { tax: 0.4 }, score: 1.08, blurb: 'The city takes 40% of every snack price on top of your costs. The mayor owns a pizzeria.' },
    haunted:    { name: 'Haunted Alley',        icon: '\u{1F47B}', kind: 'wild', mods: { haunt: 1, spawn: 1.08 }, score: 1.05, blurb: 'Ghosts haunt your lanes all the time. Spooked guests are weirdly entertained. A few are just spooked.' },
    teens:      { name: 'Teen Takeover',        icon: '\u{1F9D1}\u{200D}\u{1F3A4}', kind: 'wild', mods: { teen: 0.4, kids: -0.15, wallet: 0.9 }, score: 1.05, blurb: 'Far more teens, far fewer kids. They love laser tag, they hate waiting, and they have no money.' },
    cheapskates:{ name: 'Everyone Is A Cheapskate', icon: '\u{1FA99}', kind: 'bad', mods: { cheap: 1, wallet: 0.8 }, score: 1.1, blurb: 'Every guest counts coins twice. Fair prices are the new rip-off.' },
    ballshort:  { name: 'Ball Shortage',        icon: '\u{1F3B3}', kind: 'bad',  mods: { ballCost: 2.2 }, score: 1.06, blurb: 'A supplier strike: bowling balls cost 2.2x and you start with fewer. Treat them like family.' },
    rent:       { name: 'Rent Hike',            icon: '\u{1F4B8}', kind: 'bad',  mods: { wage: 1.5 }, score: 1.07, blurb: 'Payroll and upkeep are 50% higher. Staff are expensive and they know it.' },
    rainy:      { name: 'Rainy Season',         icon: '\u{1F327}\u{FE0F}', kind: 'wild', mods: { rainy: 1 }, score: 1.0, blurb: 'It rains constantly. Rain packs the building with guests... and puddles.' },
    pigeons:    { name: 'Pigeon Plague',        icon: '\u{1F54A}\u{FE0F}', kind: 'bad', mods: { pigeons: 1 }, score: 1.06, blurb: 'The pigeon has told its friends. Hire a mascot or buy a very big broom.' },
    boom:       { name: 'Boom Town',            icon: '\u{1F4C8}', kind: 'good', mods: { spawn: 1.3, cost: 1.2 }, score: 0.95, blurb: 'A factory just opened next door: 30% more guests, 20% pricier construction.' },
    goldrush:   { name: 'Gold Rush',            icon: '\u{1F4B0}', kind: 'good', mods: { wallet: 1.4, spawn: 0.85 }, score: 0.95, blurb: 'Fewer guests, but they arrive with fat wallets.' },
    cousin:     { name: "Contractor's Cousin",  icon: '\u{1F528}', kind: 'good', mods: { cost: 0.8, wage: 0.9 }, score: 0.95, blurb: 'Building is 20% cheaper and payroll 10% lower. The work is... fine.' },
    vipseason:  { name: 'VIP Season',           icon: '\u{2B50}', kind: 'wild', mods: { vip: 1, contracts: true }, score: 1.04, blurb: 'Contracts are open from day one and VIP clients with strong opinions call far more often.' },
  };
  const MUTATOR_IDS = Object.keys(MUTATORS);

  function applyMutators(s, ids) {
    ids = (ids || []).filter(id => MUTATORS[id]); s.mutators = ids.slice(); s.mods = s.mods || {};
    for (const id of ids) {
      for (const [k, v] of Object.entries(MUTATORS[id].mods)) {
        if (MULT.includes(k)) s.mods[k] = (s.mods[k] || 1) * v;
        else if (ADD.includes(k)) s.mods[k] = (s.mods[k] || 0) + v;
        else if (typeof v === 'boolean') s.mods[k] = s.mods[k] || v;
        else s.mods[k] = Math.max(s.mods[k] || 0, v);
      }
      if (id === 'ballshort') s.inv.balls = { 10: 1 };
    }
  }
  const mutNames = (ids) => (ids || []).map(id => MUTATORS[id] ? MUTATORS[id].name : id).join(' + ') || 'No mutators';

  // ------------------------------------------------------------------ progress (franchise points, trophies, leaderboard)
  let store = null, cache = null;
  const memStore = { v: null, load() { return this.v ? JSON.parse(this.v) : null; }, save(p) { this.v = JSON.stringify(p); } };
  function getStore() {
    if (store) return store;
    const P = root.Platform;
    if (P && P.loadProgress) return { load: () => P.loadProgress(), save: (p) => P.saveProgress(p) };
    return memStore;
  }
  function blank() { return { v: 1, fp: 0, earned: 0, perks: {}, trophies: [], flags: {}, wins: {}, runs: [], best: {}, sandbox: null, ng: { best: 0 } }; }
  function prog() {
    if (!cache) { let p = null; try { p = getStore().load(); } catch (e) { p = null; } cache = Object.assign(blank(), p && typeof p === 'object' ? p : {}); }
    return cache;
  }
  function savep() { try { getStore().save(cache || prog()); } catch (e) { /* storage unavailable: progress lives in memory this session */ } }
  function setStore(st) { store = st; cache = null; }
  function reset() { cache = null; if (store && store.save) store.save(blank()); else memStore.v = null; }

  function addTrophy(id, icon, label) {
    const p = prog(); if (p.trophies.some(t => t.id === id)) return false;
    p.trophies.push({ id, icon, label, at: Date.now() }); if (p.trophies.length > 200) p.trophies.shift(); return true;
  }
  function award(n, why) { const p = prog(); p.fp += n; p.earned += n; return { fp: n, why }; }

  // ------------------------------------------------------------------ franchise perks (spent with franchise points; used in Franchise + Random Town)
  const PERKS = {
    seed:     { name: 'Seed Money',        cost: 3, icon: '\u{1F4B5}', blurb: 'Start Franchise and Random Town runs with $1,500 extra.' },
    repute:   { name: 'Good Reputation',   cost: 3, icon: '\u{1F4E3}', blurb: 'Start with +8 guest rating.' },
    supplies: { name: 'Stocked Backroom',  cost: 2, icon: '\u{1F4E6}', blurb: 'Start with extra balls and rental shoes.' },
    janitor:  { name: 'Loyal Janitor',     cost: 4, icon: '\u{1F9F9}', blurb: 'A janitor shows up on day one (wages still apply).' },
    phonebook:{ name: 'Phone Book',        cost: 4, icon: '\u{260E}\u{FE0F}', blurb: 'Contracts are open from day one.' },
    biglot:   { name: 'Bigger Lot',        cost: 6, icon: '\u{1F5FA}\u{FE0F}', blurb: 'Start with one extra size of land.' },
  };
  function applyPerks(s) {
    const own = prog().perks;
    if (own.seed) s.cash += 1500;
    if (own.repute) s.rating = clamp(s.rating + 8, 0, 100);
    if (own.supplies) { for (const w of [10, 12, 14]) s.inv.balls[w] = (s.inv.balls[w] || 0) + 1; for (const b of ['s8', 's10', 's12']) s.inv.shoes[b] = (s.inv.shoes[b] || 0) + 2; }
    if (own.janitor) Sim.hire(s, 'janitor');
    if (own.phonebook) { s.mods.contracts = true; }
    if (own.biglot) s.plot = Math.min(4, s.plot + 1);
    s.perks = Object.keys(own).filter(k => own[k]);
  }
  function buyPerk(id) {
    const p = prog(), d = PERKS[id]; if (!d) return { ok: false, reason: 'No such perk.' };
    if (p.perks[id]) return { ok: false, reason: 'Already yours.' };
    if (p.fp < d.cost) return { ok: false, reason: 'Needs ' + d.cost + ' franchise points (you have ' + p.fp + ').' };
    p.fp -= d.cost; p.perks[id] = true; savep(); return { ok: true };
  }

  // ------------------------------------------------------------------ seed codes ("K7M-3QX-H")
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const DIFFS = {
    E: { id: 'E', name: 'Easy',   idx: 0, cash: 1.35, goals: 2, muts: [0, 1], limit: 45, fp: 1 },
    N: { id: 'N', name: 'Normal', idx: 1, cash: 1.0,  goals: 2, muts: [1, 1], limit: 35, fp: 2 },
    H: { id: 'H', name: 'Hard',   idx: 2, cash: 0.8,  goals: 3, muts: [1, 2], limit: 30, fp: 3 },
    B: { id: 'B', name: 'Brutal', idx: 3, cash: 0.6,  goals: 3, muts: [2, 2], limit: 26, fp: 5 },
  };
  const DIFF_IDS = Object.keys(DIFFS);
  function codeFromInt(n) { let o = ''; for (let i = 0; i < 6; i++) { o = ALPHA[n & 31] + o; n = n >>> 5; } return o.slice(0, 3) + '-' + o.slice(3); }
  function intFromCode(code) { let n = 0; for (const ch of code.replace(/-/g, '')) n = ((n << 5) | ALPHA.indexOf(ch)) >>> 0; return n >>> 0; }
  // Accepts "K7M-3QX-H", "k7m3qx", or any free text ("my cool town"): returns a canonical { code, diff, seed }.
  function parseSeed(text, diffOverride) {
    const raw = String(text == null ? '' : text).trim(); let diff = DIFFS[diffOverride] ? diffOverride : null;
    const norm = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    let code = null;
    if (/^[A-Z2-9]{6}[ENHB]?$/.test(norm) && [...norm.slice(0, 6)].every(c => ALPHA.includes(c))) { code = norm.slice(0, 6); if (!diff && norm.length === 7) diff = norm[6]; }
    if (!code) code = codeFromInt(hashStr(raw || 'pinwheel')).replace('-', '');
    diff = diff || 'N';
    const c = code.slice(0, 3) + '-' + code.slice(3), seed = intFromCode(c);
    return { code: c, diff, seed, text: c + '-' + diff };
  }
  const randomSeedText = (r) => { let o = ''; for (let i = 0; i < 6; i++) o += ALPHA[Math.floor(r() * 32)]; return o.slice(0, 3) + '-' + o.slice(3); };

  // ------------------------------------------------------------------ town generator
  // Layouts use coordinates proven in the campaign scenarios (plot 0 = starter lot, 1 = bigger lot).
  const ARCHETYPES = [
    { id: 'starter', name: 'Two-Lane Starter', plot: 0, stars: 0, cash: 2500, rating: 50, blurb: 'Two lanes, one snack bar, one hopeful owner.', build: [['lane', 19, 16], ['lane', 22, 16], ['snack', 20, 26], ['restroom', 27, 26]] },
    { id: 'arcade', name: 'Arcade Corner', plot: 0, stars: 0, cash: 2200, rating: 52, blurb: 'One lane and a lot of blinking cabinets.', build: [['lane', 19, 16], ['arcade', 23, 16], ['arcade', 24, 16], ['arcade', 25, 16], ['snack', 20, 26], ['soda', 22, 26], ['restroom', 27, 26]] },
    { id: 'rusty', name: 'Rusty Lanes', plot: 0, stars: 0, cash: 1800, rating: 40, worn: true, blurb: 'Tired lanes, tired carpet, tired staff (there is no staff).', build: [['lane', 19, 16], ['lane', 22, 16], ['lane', 25, 16], ['snack', 20, 26], ['restroom', 27, 26]] },
    { id: 'bare', name: 'Empty Warehouse', plot: 0, stars: 0, cash: 4200, rating: 50, blurb: 'A concrete floor, a bank loan and big dreams. Build whatever you like.', build: [] },
    { id: 'resort', name: 'Lakeside Lanes', plot: 1, stars: 1, cash: 5200, rating: 52, blurb: 'Bigger lot, bumper cars already in, tourists on the way.', build: [['lane', 19, 16], ['lane', 22, 16], ['bumper', 25, 16], ['snack', 20, 26], ['restroom', 27, 26]] },
    { id: 'league', name: 'League Hall', plot: 1, stars: 2, cash: 6000, rating: 55, blurb: 'Four serious lanes and serious opinions about them.', build: [['lane', 16, 14], ['lane', 19, 14], ['lane', 22, 14], ['lane', 25, 14], ['snack', 20, 24], ['restroom', 28, 24]] },
    { id: 'party', name: 'Party Palace', plot: 1, stars: 3, cash: 5500, rating: 55, blurb: 'A party room, two lanes and one balloon that will not stop moving.', build: [['lane', 19, 16], ['lane', 22, 16], ['party', 26, 18], ['snack', 20, 26], ['restroom', 27, 26], ['arcade', 15, 16]] },
    { id: 'event', name: 'Event Hall', plot: 1, stars: 3, cash: 7000, rating: 55, blurb: 'Lanes, arcade, party room and a phone that never stops ringing.', build: [['lane', 16, 14], ['lane', 19, 14], ['lane', 22, 14], ['lane', 25, 14], ['arcade', 14, 22], ['arcade', 15, 22], ['snack', 20, 24], ['soda', 22, 24], ['restroom', 28, 24], ['party', 28, 14]] },
  ];
  const TOWN_A = ['Gutter', 'Spare', 'Strike', 'Pickle', 'Maple', 'Turkey', 'Lucky', 'Wobble', 'Split', 'Pinwheel', 'Noodle', 'Cobble', 'Biscuit', 'Frame'];
  const TOWN_B = ['Falls', 'ville', 'burg', 'ton', 'Springs', 'Harbor', 'Heights', 'Junction', 'Hollow', 'Creek', 'Flats'];
  const VENUE = ['Lanes', 'Fun Barn', 'Bowl-O-Rama', 'Palace', 'Rec Hall', 'Fun Dome', 'Roll & Stroll'];
  // goal templates: ok(ctx) says whether it makes sense for the layout; target(d, r, ctx) scales with difficulty
  const GOAL_POOL = [
    { id: 'cash', label: 'Cash on hand', ok: () => true, target: (d, r, c) => Math.round(c.cash * [2.2, 3.4, 4.6, 6][d] * (0.9 + 0.25 * r()) / 500) * 500 },
    { id: 'rating', label: 'Guest rating', ok: () => true, target: (d, r) => [54, 60, 66, 71][d] + rint(r, 0, 3) },
    { id: 'served', label: 'Serve guests', ok: () => true, target: (d, r) => [70, 130, 210, 320][d] + rint(r, 0, 4) * 10 },
    { id: 'stars', label: 'Earn stars', ok: (c) => c.stars < 4, target: (d, r, c) => clamp(c.stars + [1, 2, 2, 3][d], 1, 5) },
    { id: 'lanes', label: 'Own bowling lanes', ok: (c) => c.lanes < 6, target: (d, r, c) => c.lanes + [1, 2, 3, 4][d] },
    { id: 'parties', label: 'Birthday parties hosted', ok: (c) => c.stars >= 3 && c.party, target: (d) => [2, 3, 5, 7][d] },
    { id: 'cdone', label: 'Contracts completed', ok: () => true, target: (d) => [1, 2, 4, 5][d], contracts: true },
  ];
  function generateTown(text, diffId) {
    const ps = parseSeed(text, diffId), D = DIFFS[ps.diff], r = mk(ps.seed ^ 0x5bd1e995);
    const arche = rpick(r, ARCHETYPES);
    const nb = rpick(r, TOWN_B), name = rpick(r, TOWN_A) + (/^[A-Z]/.test(nb) ? ' ' : '') + nb;
    const cash = Math.round(arche.cash * D.cash / 50) * 50;
    const ctx = { cash, stars: arche.stars, lanes: arche.build.filter(b => b[0] === 'lane').length, party: arche.build.some(b => b[0] === 'party') };
    const pool = GOAL_POOL.filter(g => g.ok(ctx)), reqs = [];
    while (reqs.length < D.goals && pool.length) { const g = pool.splice(Math.floor(r() * pool.length), 1)[0]; reqs.push({ id: g.id, label: g.label, target: g.target(D.idx, r, ctx), contracts: !!g.contracts }); }
    // mutators: higher difficulties get more, and at least one bad one
    const nm = rint(r, D.muts[0], D.muts[1]), muts = [];
    const byKind = (k) => MUTATOR_IDS.filter(id => MUTATORS[id].kind === k);
    for (let i = 0; i < nm; i++) {
      const want = D.idx >= 2 ? (i === 0 ? 'bad' : rpick(r, ['bad', 'wild'])) : D.idx === 0 ? rpick(r, ['good', 'good', 'wild']) : rpick(r, ['bad', 'wild', 'good']);
      const ids = byKind(want).filter(id => !muts.includes(id)); if (ids.length) muts.push(rpick(r, ids));
    }
    const limit = D.limit, medals = [Math.round(limit * 0.55), Math.round(limit * 0.8), limit];
    return { code: ps.code, diff: ps.diff, seed: ps.seed, text: ps.text, name: name, town: arche.name, arche: arche.id, blurb: arche.blurb,
      plot: arche.plot, stars: arche.stars, cash, rating: arche.rating, worn: !!arche.worn, build: arche.build, reqs, dayLimit: limit, medals, mutators: muts };
  }

  // builds a fresh sim from a spec (shared by Random Town, Daily and Weekly)
  function buildFromSpec(spec, opts) {
    opts = opts || {};
    const s = Sim.newGame(spec.seed);
    s.cash = 999999; s.stars = spec.stars; s.plot = spec.plot; s.mods = {}; s.noBankrupt = !!opts.noBankrupt;
    const r = mk(spec.seed ^ 0x1234567);
    for (const [t, x, y] of spec.build) { const o = Sim.place(s, t, x, y); if (o.ok && spec.worn) s.objects[s.objects.length - 1].cond = rint(r, 20, 55); }
    s.cash = spec.cash; s.rating = spec.rating;
    s.objects.forEach(o => { o.paid = Math.round((o.paid || 0) * 0.5); });
    applyMutators(s, spec.mutators);
    if (spec.reqs && spec.reqs.some(q => q.contracts)) s.mods.contracts = true;
    s.events = [];
    return s;
  }

  // ------------------------------------------------------------------ scoring (daily/weekly)
  function scoreParts(s) {
    const assets = Math.round(s.objects.reduce((a, o) => a + (o.paid || 0), 0) * 0.5), cdone = (s.contracts && s.contracts.done) || 0;
    const parts = [['Cash in the till', Math.round(s.cash)], ['Value of your building', assets], ['Stars earned (1,000 each)', Math.max(0, s.stars - ((s.run && s.run.stars0) || 0)) * 1000], ['Guest rating (30 per point)', Math.round(s.rating * 30)], ['Contracts done (120 each)', cdone * 120], ['Guests served', s.served]];
    const sub = parts.reduce((a, p) => a + p[1], 0), mult = (s.mutators || []).reduce((a, id) => a * (MUTATORS[id] ? MUTATORS[id].score : 1), 1);
    return { parts, sub, mult: Math.round(mult * 100) / 100, total: Math.max(0, Math.round(sub * mult)) };
  }
  const scoreOf = (s) => scoreParts(s).total;

  // ------------------------------------------------------------------ run setup: sandbox / daily / weekly / random / franchise
  const SANDBOX_CASH = [1000, 5000, 25000, 100000, 1000000];
  const SANDBOX_RATE = [0.5, 1, 1.5, 2];
  const SANDBOX_DEFAULT = { cash: 25000, unlocked: true, rate: 1, disasters: true, noFail: true, contracts: true, mutators: [] };
  function newSandbox(opts, seed) {
    const o = Object.assign({}, SANDBOX_DEFAULT, opts || {});
    const s = Sim.newGame(seed === undefined ? hashStr('sandbox' + Date.now()) : seed);
    s.stars = o.unlocked ? 5 : 0; s.plot = o.unlocked ? 4 : 0; s.cash = o.cash; s.mods = {}; s.noBankrupt = !!o.noFail;
    if (o.rate !== 1) s.mods.spawn = o.rate;
    if (!o.disasters) s.mods.noEvents = 1;
    if (o.contracts) s.mods.contracts = true;
    applyMutators(s, o.mutators || []);
    s.run = { kind: 'sandbox', name: 'Sandbox', opts: o, done: false };
    Sim.refreshOffers(s); s.events = [];
    return s;
  }
  function dailySpec(key) { const spec = generateTown('daily:' + key, 'N'); spec.reqs = []; spec.mutators = spec.mutators.slice(0, 1); return spec; } // one shared twist per day
  function weeklySpec(key) {
    const spec = generateTown('weekly:' + key, 'H'); spec.reqs = []; spec.mutators = spec.mutators.slice(0, 2);
    if (spec.mutators.length < 2) { const extra = MUTATOR_IDS.filter(id => !spec.mutators.includes(id) && MUTATORS[id].kind === 'bad'); spec.mutators.push(extra[hashStr(key) % extra.length]); }
    return spec;
  }
  function newDaily(date) {
    const key = dayKey(date), spec = dailySpec(key), s = buildFromSpec(spec);
    s.run = { kind: 'daily', stars0: s.stars, key, name: 'Daily Challenge ' + key, code: spec.code, town: spec.name, days: 14, done: false };
    Sim.refreshOffers(s); s.events = [];
    return s;
  }
  function newWeekly(date) {
    const key = weekKey(date), spec = weeklySpec(key), s = buildFromSpec(spec);
    s.run = { kind: 'weekly', stars0: s.stars, key, name: 'Weekly Challenge ' + key, code: spec.code, town: spec.name, days: 28, done: false };
    Sim.refreshOffers(s); s.events = [];
    return s;
  }
  function newRandom(text, diffId) {
    const spec = generateTown(text, diffId), s = buildFromSpec(spec);
    applyPerks(s);
    s.run = { kind: 'random', key: spec.text, name: spec.name + ' (' + DIFFS[spec.diff].name + ')', code: spec.code, diff: spec.diff, town: spec.town, days: spec.dayLimit, medals: spec.medals, reqs: spec.reqs.map(q => ({ id: q.id, label: q.label, target: q.target })), done: false };
    Sim.refreshOffers(s); s.events = [];
    return s;
  }
  // Franchise (New Game+): a campaign map again, but harder, with mutators; wins pay franchise points + a trophy.
  const NG_MAX = 3;
  function ngUnlocked(settings) {
    const p = prog(); if (p.flags.five || p.flags.campaign) return true;
    const medals = (settings && settings.medals) || {}, ids = Object.keys(Sim.SCENARIOS).filter(id => id !== 'sandbox');
    return ids.length > 0 && ids.every(id => medals[id]);
  }
  // what still opens Franchise, as a checklist (either line is enough)
  function ngChecklist(settings) {
    const medals = (settings && settings.medals) || {}, ids = Object.keys(Sim.SCENARIOS).filter(id => id !== 'sandbox'), got = ids.filter(id => medals[id]).length;
    return 'Unlock it with either one:<span class="chk chk-no">✗ Earn five stars in any game</span><span class="chk ' + (got === ids.length ? 'chk-ok' : 'chk-no') + '">' + (got === ids.length ? '✓' : '✗') + ' A medal on every campaign map (' + got + ' of ' + ids.length + ')</span>';
  }
  function newFranchise(scenarioId, level, seed) {
    level = clamp(level | 0 || 1, 1, NG_MAX);
    const sc = Sim.SCENARIOS[scenarioId]; if (!sc || scenarioId === 'sandbox') throw new Error('Pick a campaign map');
    const sd = seed === undefined ? hashStr('ng' + scenarioId + level + Date.now()) : seed, r = mk(sd ^ 0x7777);
    const s = Sim.newGame(sd, scenarioId);
    const bad = MUTATOR_IDS.filter(id => MUTATORS[id].kind !== 'good'), muts = [];
    for (let i = 0; i < Math.min(2, level); i++) { const c = bad.filter(id => !muts.includes(id)); muts.push(rpick(r, c)); }
    s.mods = s.mods || {};
    s.mods.cost = (s.mods.cost || 1) * (1 + 0.08 * level); s.mods.wage = (s.mods.wage || 1) * (1 + 0.12 * level); s.mods.spawn = (s.mods.spawn || 1) * (1 - 0.04 * level);
    applyMutators(s, muts); applyPerks(s);
    s.run = { kind: 'ng', name: sc.name + ' +' + level, level, scenario: scenarioId, done: false };
    Sim.refreshOffers(s); s.events = [];
    return s;
  }

  // ------------------------------------------------------------------ leaderboard
  function recordRun(entry) {
    const p = prog(); entry.at = Date.now(); p.runs.unshift(entry); if (p.runs.length > 80) p.runs.length = 80;
    let newBest = false, rank = 1;
    if (entry.key && typeof entry.score === 'number') {
      const bk = entry.kind + ':' + entry.key; newBest = !(p.best[bk] >= entry.score); if (newBest) p.best[bk] = entry.score;
      const keys = Object.keys(p.best); if (keys.length > 120) for (const k of keys.slice(0, keys.length - 120)) delete p.best[k];
      rank = 1 + p.runs.filter(q => q !== entry && q.kind === entry.kind && q.key === entry.key && q.score > entry.score).length;
    }
    savep(); return { newBest, rank };
  }
  const bestFor = (kind, key) => prog().best[kind + ':' + key] || 0;
  const topRuns = (kind, n) => prog().runs.filter(r => (!kind || r.kind === kind) && typeof r.score === 'number').sort((a, b) => b.score - a.score).slice(0, n || 10);

  // ------------------------------------------------------------------ run lifecycle (sim hooks)
  function finishScored(s, result) {
    const r = s.run; if (!r || r.done) return; r.done = true; r.result = result;
    const sp = scoreParts(s), kind = r.kind;
    const rec = recordRun({ kind, key: r.key, name: r.name, score: sp.total, days: Math.min(s.day - 1, r.days), result, muts: (s.mutators || []).slice(), code: r.code });
    let fp = (kind === 'weekly' ? 2 : 1) + (rec.newBest && prog().runs.filter(q => q.kind === kind && q.key === r.key).length > 1 ? 1 : 0);
    if (result === 'bankrupt') fp = 0;
    if (fp) award(fp, kind);
    const trophy = result !== 'bankrupt' && addTrophy(kind + '-' + r.key, kind === 'weekly' ? '\u{1F3C6}' : '\u{1F396}\u{FE0F}', (kind === 'weekly' ? 'Weekly ' : 'Daily ') + r.key + ': $' + sp.total.toLocaleString('en-US'));
    savep();
    s.events.push({ type: 'run', kind, result, name: r.name, mutators: s.mutators || [], score: sp.total, parts: sp.parts, mult: sp.mult, best: bestFor(kind, r.key), newBest: rec.newBest, rank: rec.rank, fp, trophy, key: r.key });
  }
  function finishGoal(s, won, why) {
    const r = s.run; if (!r || r.done) return; r.done = true; r.won = !!won; r.result = won ? 'win' : 'fail';
    let fp = 0, trophy = false;
    if (won) {
      const m = r.medals || [0, 0, 0]; r.medal = s.day <= m[0] ? 'gold' : s.day <= m[1] ? 'silver' : 'bronze';
      const D = DIFFS[r.diff] || DIFFS.N; fp = D.fp + (r.medal === 'gold' ? 1 : 0); award(fp, 'random');
      trophy = addTrophy('town-' + r.code + '-' + r.diff, { gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' }[r.medal], r.name + ' (' + r.medal + ', day ' + s.day + ')');
    }
    recordRun({ kind: 'random', key: r.key, name: r.name, score: won ? Math.max(1, (r.days - s.day + 1)) * 100 : 0, days: s.day, result: r.result, muts: (s.mutators || []).slice(), code: r.code, diff: r.diff });
    savep();
    s.events.push({ type: 'run', kind: 'random', result: r.result, why, name: r.name, mutators: s.mutators || [], medal: r.medal || null, day: s.day, fp, trophy, key: r.key, code: r.code, diff: r.diff });
  }
  function onTick(s) {
    const r = s.run;
    // meta flags: first time a normal run reaches 5 stars / wins a campaign map
    if (!(s.mx && s.mx.meta) && !(r && r.kind === 'sandbox') && s.scenario !== 'sandbox') {
      let hit = false; const p = prog();
      if (s.stars >= 5 && !p.flags.five) { p.flags.five = true; hit = true; award(3, 'five'); addTrophy('five-stars', '\u{2B50}', 'Five stars: Fun Center of the Year'); s.events.push({ type: 'toast', text: '\u{1F3C6} Five stars! Franchise mode unlocked, plus 3 franchise points and a trophy.' }); }
      if (s.scDone && s.scenario && !p.wins[s.scenario] && !(r && r.kind === 'ng')) { p.wins[s.scenario] = true; hit = true; }
      if (hit) savep();
      if (s.stars >= 5 || (s.scDone && s.scenario)) { s.mx = s.mx || { n: 0 }; s.mx.meta = true; }
    }
    if (!r || r.done) return;
    if (r.kind === 'random') { if (r.reqs.every(q => Sim.goalValue(s, q.id) >= q.target)) finishGoal(s, true); }
    else if (r.kind === 'ng') {
      if (s.scDone && !r.done) { // paid out exactly once
        r.done = true; r.won = true; const fp = 2 + 2 * r.level, p = prog(); award(fp, 'ng'); p.ng.best = Math.max(p.ng.best || 0, r.level);
        const t = addTrophy('ng-' + r.scenario + '-' + r.level, '\u{1F3C6}', r.name + ' (' + (s.scMedal || 'bronze') + ')'); p.wins[r.scenario + '+' + r.level] = true; savep();
        s.events.push({ type: 'run', kind: 'ng', result: 'win', name: r.name, mutators: s.mutators || [], medal: s.scMedal, day: s.day, fp, trophy: t, level: r.level, scenario: r.scenario });
      } else if (s.scFailed) { r.done = true; r.won = false; }
    }
  }
  function onEndDay(s) {
    const r = s.run; if (!r || r.done) return;
    if (r.kind === 'daily' || r.kind === 'weekly') { if (s.bankrupt) finishScored(s, 'bankrupt'); else if (s.day > r.days) finishScored(s, 'complete'); }
    else if (r.kind === 'random') { if (s.bankrupt) finishGoal(s, false, 'The bank took the shoes.'); else if (s.day > r.days) finishGoal(s, false, 'Out of days.'); }
  }
  function onProgress(s) { // right-hand "Goals" panel for runs that are not campaign scenarios
    const r = s.run; if (!r || r.kind === 'sandbox' || r.kind === 'ng') return null;
    const mn = (s.mutators || []).length ? ' – ' + mutNames(s.mutators) : '';
    if (r.kind === 'random') return { id: 'run', name: r.name + mn, dayLimit: r.days, day: s.day, done: !!r.won, failed: r.done && !r.won, medal: r.medal || null,
      reqs: r.reqs.map(q => ({ label: q.label, target: q.target, value: Sim.goalValue(s, q.id), met: Sim.goalValue(s, q.id) >= q.target })) };
    const par = bestFor(r.kind, r.key) || (r.kind === 'weekly' ? 18000 : 7000), sc = scoreOf(s);
    return { id: 'run', name: (r.kind === 'weekly' ? 'Weekly' : 'Daily') + ' score' + mn, dayLimit: r.days, day: s.day, done: !!r.done && r.result === 'complete', failed: false, medal: null,
      reqs: [{ label: bestFor(r.kind, r.key) ? 'Beat your best score' : 'Reach par score', target: par, value: sc, met: sc >= par }] };
  }

  // ------------------------------------------------------------------ mutator hooks
  function onGuest(s, g) {
    const m = s.mods; if (!m) return;
    if (m.cheap && g.kind !== 'vip') { g.trait = 'cheapskate'; g.wallet = Math.round(g.wallet * 0.9); }
  }
  function onSnack(s, o) {
    const m = s.mods; if (!m || !m.tax) return;
    const t = o.price * m.tax; s.cash -= t; s.stats.dayProfit -= t;
  }
  function onChaos(s) {
    const m = s.mods; if (!m || !(m.haunt || m.pigeons || m.rainy) || !Sim.EVENTS) return false;
    const tryEv = (id, p) => { if (mxr(s) >= p) return false; const e = Sim.EVENTS.find(q => q.id === id); if (e && e.ok(s)) { e.run(s); return true; } return false; };
    if (m.haunt && tryEv('ghost', 0.6)) return true;
    if (m.pigeons && tryEv('pigeon', 0.5)) return true;
    if (m.rainy && tryEv('rain', 0.45)) return true;
    return false;
  }

  // ------------------------------------------------------------------ contract variety: reputation tiers, VIPs, chains, seasonal specials
  const TIERS = [
    { name: 'Unknown Venue',    min: 0,  pay: 1.0,  offers: 3, vip: 0.05 },
    { name: 'Local Name',       min: 3,  pay: 1.05, offers: 3, vip: 0.12 },
    { name: 'Trusted Venue',    min: 8,  pay: 1.12, offers: 4, vip: 0.2 },
    { name: 'Event Favourite',  min: 16, pay: 1.2,  offers: 4, vip: 0.3 },
    { name: 'Legendary Venue',  min: 28, pay: 1.35, offers: 5, vip: 0.4 },
  ];
  const repScore = (s) => { const C = s.contracts; return C ? Math.max(0, C.done + C.great - 2 * C.failed) : 0; };
  function repTier(s) { const sc = repScore(s); let i = 0; while (i + 1 < TIERS.length && sc >= TIERS[i + 1].min) i++; return i; }
  function repInfo(s) {
    const i = repTier(s), t = TIERS[i], nx = TIERS[i + 1], sc = repScore(s);
    return { tier: i, name: t.name, score: sc, pay: t.pay, offers: t.offers, next: nx ? nx.name : null, toNext: nx ? nx.min - sc : 0 };
  }
  function repLine(s) {
    const r = repInfo(s);
    return '<b>Reputation: ' + r.name + '</b> (+' + Math.round((r.pay - 1) * 100) + '% pay, up to ' + r.offers + ' requests' + (r.next ? '; ' + r.toNext + ' more good events for ' + r.next : '') + '). ';
  }
  const VIPS = ['Mayor Pinkerton', 'Chef Marguerite', 'DJ Gutterball', 'Judge Hammerstein', 'Kai (2M followers)', 'The Mysterious Reviewer', 'Baroness von Spare'];
  const NOISY = ['arcade', 'pinball', 'airhockey', 'claw', 'bumper', 'laser', 'vr', 'rink'];
  const UPGRADE = { reserve: 'corporate', playdate: 'birthday', league: 'league', corporate: 'wedding', birthday: 'fieldtrip', fieldtrip: 'fieldtrip', wedding: 'wedding' };
  const SEASONAL = {
    spring: { tag: 'Spring Fling', pay: 1.12, menu: ['candy'] },
    summer: { tag: 'Summer Camp', pay: 1.15, menu: ['icecream'] },
    fall:   { tag: 'Harvest Night', pay: 1.15, menu: ['hotdog'] },
    winter: { tag: 'Holiday Party', pay: 1.2, menu: ['slice', 'nachos'] },
  };
  const r10 = (n) => Math.round(n / 10) * 10;
  function reprice(o, mult) { o.pay = r10(o.pay * mult); o.deposit = r10(o.pay * 0.3); o.penalty = r10(o.pay * 0.25); }
  function lanesSorted(s) { return s.objects.filter(o => o.type === 'lane').sort((a, b) => a.x - b.x || a.y - b.y); }

  function onOffer(s, o) {
    const t = TIERS[repTier(s)], C = s.contracts; if (!C) return;
    if (t.pay !== 1) reprice(o, t.pay);
    const T = Sim.CTYPES[o.type], r = mxr(s), r2 = mxr(s), r3 = mxr(s);
    const season = Sim.seasonOf(s), sp = SEASONAL[season.id];
    // seasonal special (limited time, extra menu demand, better pay)
    const endDay = Math.ceil(s.day / 7) * 7;
    if (sp && r3 < 0.3 && endDay >= s.day + 2) {
      const menuId = sp.menu.find(id => Sim.MENU[id] && Sim.isUnlocked(s, Sim.MENU[id].at) && !o.reqs.some(q => q.k === 'menu' && q.id === id));
      if (menuId) { o.reqs.push({ k: 'menu', id: menuId }); reprice(o, sp.pay); o.expires = Math.min(o.expires, endDay); o.client = season.icon + ' ' + sp.tag + ': ' + o.client; o.seasonal = season.id; }
    }
    // VIP: special demands, much bigger pay, nastier penalty
    const vipChance = Math.min(0.85, t.vip + (s.mods && s.mods.vip ? 0.3 : 0));
    if (s.stars >= 2 && !o.seasonal && r < vipChance) {
      const demands = [], lanes = lanesSorted(s), pickDemand = [];
      if (lanes.length) pickDemand.push('lane'); pickDemand.push('quiet');
      const menus = Sim.MENU_IDS.filter(id => Sim.isUnlocked(s, Sim.MENU[id].at) && !o.reqs.some(q => q.k === 'menu' && q.id === id));
      if (menus.length) pickDemand.push('menu');
      const rr = mk((s.seed | 0) ^ Math.imul(C.nextId, 2654435761));
      const nd = 1 + (rr() < 0.4 ? 1 : 0), seen = new Set();
      for (let i = 0; i < nd; i++) {
        const d = pickDemand[Math.floor(rr() * pickDemand.length)]; if (seen.has(d)) continue; seen.add(d); demands.push(d);
        if (d === 'lane') o.reqs.push({ k: 'lanepick', n: 1, idx: 1 + Math.floor(rr() * lanes.length) });
        else if (d === 'quiet') o.reqs.push({ k: 'quiet', n: 1 });
        else o.reqs.push({ k: 'menu', id: menus[Math.floor(rr() * menus.length)] });
      }
      o.vip = { name: VIPS[Math.floor(rr() * VIPS.length)], demands };
      o.client = '\u{2B50} VIP ' + o.vip.name + ' (' + o.client + ')';
      reprice(o, 1.5 + 0.2 * demands.length); o.penalty = r10(o.penalty * 1.4);
    } else if (!o.seasonal && r2 < 0.18 && o.type !== 'wedding') {
      // chain: finish it well and a bigger follow-up from the same client arrives
      const of = 2 + (r2 < 0.06 ? 1 : 0);
      o.chain = { name: o.client, step: 1, of }; o.client = o.client + ' (1/' + of + ')';
    }
  }
  function onReqLabel(r) {
    if (r.k === 'lanepick') return 'Lane #' + r.idx + ' (counting left to right) in good repair';
    if (r.k === 'quiet') return 'Quiet please: noisy attractions are blocked off during the event';
    return null;
  }
  function onReqHave(s, c, r) {
    if (r.k === 'lanepick') { const o = lanesSorted(s)[r.idx - 1]; return o && !o.broken && o.cond >= 70 ? 1 : 0; }
    if (r.k === 'quiet') return 1;
    return 0;
  }
  function onReserve(s, c) {
    if (!c.reqs.some(q => q.k === 'quiet')) return;
    for (const o of s.objects) {
      if (!NOISY.includes(o.type) || o.broken || (o.resv && o.resv !== c.id)) continue;
      o.resv = c.id;
      for (const id of o.queue) { const q = s.guests.find(x => x.id === id); if (q) { q.state = 'choose'; q.target = null; q.path = []; } }
      o.queue = [];
    }
  }
  function onContractEnd(s, c, grade) {
    const C = s.contracts, emitToast = (t) => s.events.push({ type: 'toast', text: t });
    // reputation tier-up announcement
    const was = (s.mx && s.mx.tier) || 0, now = repTier(s); s.mx = s.mx || { n: 0 };
    if (now > was) { s.mx.tier = now; emitToast('\u{1F4E3} Word is out: you are now a "' + TIERS[now].name + '". Better offers incoming.'); s.events.push({ type: 'pa', text: 'Local business news: the fun center is now rated "' + TIERS[now].name + '". The pigeon is not impressed.' }); }
    else s.mx.tier = Math.min(was, now);
    if (c.vip) {
      if (grade === 'great') { s.rating = clamp(s.rating + 3, 0, 100); emitToast('\u{2B50} ' + c.vip.name + ' left a glowing review. Rating up.'); }
      else if (grade === 'poor') { s.rating = clamp(s.rating - 3, 0, 100); emitToast('\u{2B50} ' + c.vip.name + ' tells everyone. Rating down.'); }
    }
    if (c.chain) {
      const ch = c.chain;
      if (grade === 'poor') { emitToast('\u{1F517} ' + ch.name + ' will not be coming back. The follow-up is off.'); return; }
      if (ch.step >= ch.of) { const bonus = r10(c.pay * 0.25); s.cash += bonus; s.totalEarned += bonus; s.stats.dayProfit += bonus; if (Sim.tally) Sim.tally(s, 'bookings', bonus); s.rating = clamp(s.rating + 3, 0, 100); emitToast('\u{1F517} ' + ch.name + ' finished the whole series! Loyalty bonus ' + '$' + bonus + '.'); return; }
      const step = ch.step + 1; let type = UPGRADE[c.type] || c.type; if (s.stars < Sim.CTYPES[type].stars) type = c.type;
      const T = Sim.CTYPES[type], n = Math.round(c.n * 1.2), mult = (1.25 + 0.05 * step) * (step === ch.of ? 1.3 : 1);
      const pay = r10(c.pay * mult), o = { id: C.nextId++, type, client: ch.name + ' (' + step + '/' + ch.of + ')', n, kind: T.kind, pay, deposit: r10(pay * 0.3), penalty: r10(pay * 0.25), reqs: Sim.makeReqs(s, type, n), expires: s.day + 9, from: s.day + 1, chain: { name: ch.name, step, of: ch.of } };
      C.offers.unshift(o); emitToast('\u{1F517} ' + ch.name + ' loved it and wants a bigger ' + T.name + ' (' + step + '/' + ch.of + '). Check Contracts.');
    }
  }
  function onOfferCap(s) { const t = TIERS[repTier(s)]; return t.offers + (s.mods && s.mods.vip ? 1 : 0); }

  Object.assign(HOOKS, { guest: onGuest, snack: onSnack, chaos: onChaos, tick: onTick, endDay: onEndDay, progress: onProgress, offer: onOffer, offerCap: onOfferCap, reqLabel: onReqLabel, reqHave: onReqHave, reserve: onReserve, contractEnd: onContractEnd });

  // ================================================================== UI (modal builders; game.js passes helpers in via bindUI)
  let UI = null;
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const $id = (id) => root.document && root.document.getElementById(id);
  const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.floor(n)).toLocaleString('en-US');
  const card = () => $id('modalcard');
  function render(html, wire) { const c = card(); if (!c) return; c.innerHTML = html; wire(c); }
  const mutChips = (ids) => (ids || []).map(id => MUTATORS[id] ? '<span title="' + esc(MUTATORS[id].blurb) + '">' + MUTATORS[id].icon + ' ' + MUTATORS[id].name + '</span>' : '').join(' &middot; ') || '<span class="muted">No mutators</span>';
  const mutBlurbs = (ids) => (ids || []).filter(id => MUTATORS[id]).map(id => '<div class="muted" style="font-size:12px;text-align:left">' + MUTATORS[id].icon + ' <b>' + MUTATORS[id].name + ':</b> ' + MUTATORS[id].blurb + '</div>').join('');
  function begin(s) {
    if (!UI) return; UI.start(s);
    const r = s.run, msg = r ? (r.kind === 'sandbox' ? 'Sandbox: build whatever you like.' : r.name + (s.mutators && s.mutators.length ? ' – ' + mutNames(s.mutators) : '')) : '';
    if (msg) UI.toast(msg);
    if (s.mutators && s.mutators.length) s.events.push({ type: 'pa', text: 'Today\'s twist: ' + mutNames(s.mutators) + '. ' + MUTATORS[s.mutators[0]].blurb });
  }
  const startDaily = (d) => begin(newDaily(d)), startWeekly = (d) => begin(newWeekly(d));
  const startRandom = (text, diff) => begin(newRandom(text, diff));
  const startSandbox = (o) => { const p = prog(); p.sandbox = Object.assign({}, SANDBOX_DEFAULT, o || {}); savep(); begin(newSandbox(p.sandbox)); };
  const startFranchise = (id, lvl) => begin(newFranchise(id, lvl));

  function dailyInfo(date) {
    const dk = dayKey(date), wk = weekKey(date), dspec = dailySpec(dk), wspec = weeklySpec(wk);
    const dm = dspec.mutators, wm = wspec.mutators;
    return { dk, wk, dname: dspec.name, dmut: dm, wname: wspec.name, wmut: wm, dbest: bestFor('daily', dk), wbest: bestFor('weekly', wk), dplays: prog().runs.filter(r => r.kind === 'daily' && r.key === dk).length };
  }
  function refreshTitle() {
    const el = $id('t-daily'); if (!el) return; let i; try { i = dailyInfo(); } catch (e) { return; }
    const p = prog();
    el.innerHTML = '<div style="margin:10px 0;padding:8px 10px;border:2px solid var(--accent);border-radius:12px;text-align:left;font-size:13px">' +
      '<b>Daily Challenge</b> <span class="muted">' + i.dk + '</span><br>' + esc(i.dname) + ' &middot; ' + mutChips(i.dmut) + '<br><small class="muted">14 days, same town for everyone. ' + (i.dbest ? 'Your best: ' + money(i.dbest) : 'No score yet today') + '</small> ' +
      '<button id="t-daily-go" style="width:auto;display:inline-block;padding:3px 10px;font-size:12px">Play daily</button> <button id="t-weekly-go" style="width:auto;display:inline-block;padding:3px 10px;font-size:12px">Weekly' + (i.wbest ? ' (best ' + money(i.wbest) + ')' : '') + '</button>' +
      '<br><small class="muted">Franchise points: ' + p.fp + ' &middot; Trophies: ' + p.trophies.length + '</small></div>';
    const g = $id('t-daily-go'), w = $id('t-weekly-go');
    if (g) g.onclick = () => { UI && UI.sfx('ui'); startDaily(); };
    if (w) w.onclick = () => { UI && UI.sfx('ui'); startWeekly(); };
  }

  function modesModal() {
    const i = dailyInfo(), p = prog(), ng = ngUnlocked(UI && UI.getSettings && UI.getSettings());
    UI.openModal('<h2>Play Modes</h2><div style="max-height:430px;overflow:auto">' +
      `<button class="item" id="md-daily"><span class="nm">Daily Challenge <small class="muted">${i.dk}</small></span><span class="cost">${i.dbest ? 'Best ' + money(i.dbest) : '14 days'}</span><span class="bl">${esc(i.dname)}: ${i.dmut.map(id => MUTATORS[id].name).join(', ') || 'no twist'}. Same town for everyone today; highest score wins. Score = cash, building value, stars, rating, contracts.</span></button>` +
      `<button class="item" id="md-weekly"><span class="nm">Weekly Challenge <small class="muted">${i.wk}</small></span><span class="cost">${i.wbest ? 'Best ' + money(i.wbest) : '28 days'}</span><span class="bl">${esc(i.wname)}: ${i.wmut.map(id => MUTATORS[id].name).join(', ')}. A harder lot with two twists for a whole season.</span></button>` +
      `<button class="item" id="md-random"><span class="nm">Random Town</span><span class="cost">Seeded</span><span class="bl">A procedural town with its own layout, goals and mutators. Share the seed code with a friend to play the same one.</span></button>` +
      `<button class="item" id="md-sandbox"><span class="nm">Sandbox</span><span class="cost">Free play</span><span class="bl">Pick your cash, guest rate and whether disasters or bankruptcy exist. No goals, no pressure.</span></button>` +
      `<button class="item ${ng ? '' : 'locked'}" id="md-ng"><span class="nm">Franchise (New Game+)</span><span class="cost">${ng ? p.fp + ' pts' : 'Locked'}</span><span class="bl">${ng ? 'Replay a campaign map, harder, with mutators. Earn franchise points and trophies, spend points on starting perks.' : ngChecklist(UI && UI.getSettings && UI.getSettings())}</span></button>` +
      `<button class="item" id="md-board"><span class="nm">Leaderboard &amp; Trophy Room</span><span class="cost">${p.trophies.length} trophies</span><span class="bl">Your own past runs, best scores and trophies. Everything stays on this computer.</span></button>` +
      '</div><button id="md-back">Back</button>', (c) => {
      const q = (id) => c.querySelector(id), go = (id, f) => { const b = q(id); if (b) b.onclick = () => { UI.sfx('ui'); UI.closeModal(); f(); }; };
      go('#md-daily', () => startDaily()); go('#md-weekly', () => startWeekly()); go('#md-random', randomModal); go('#md-sandbox', sandboxModal); go('#md-board', boardModal);
      go('#md-ng', () => { if (ng) franchiseModal(); else { UI.toast('Locked: earn five stars or finish the campaign.'); modesModal(); } });
      go('#md-back', () => {});
    });
  }

  const rt = { text: '', diff: 'N' };
  function randomHTML() {
    const spec = generateTown(rt.text, rt.diff), D = DIFFS[spec.diff];
    return '<h2>Random Town</h2>' +
      `<div class="row"><label>Seed <input id="rt-seed" value="${esc(rt.text)}" maxlength="24" aria-label="Seed code" style="width:150px"></label><button id="rt-go">Preview</button><button id="rt-roll">Re-roll</button></div>` +
      '<div class="row" role="group" aria-label="Difficulty">' + DIFF_IDS.map(d => `<button data-rdiff="${d}" class="${d === rt.diff ? 'big' : ''}">${DIFFS[d].name}</button>`).join('') + '</div>' +
      `<div class="goal"><h4>${esc(spec.name)} <small class="muted">${esc(spec.town)}, ${D.name}</small></h4><div class="muted" style="font-size:12px;text-align:left">${esc(spec.blurb)} Start: ${money(spec.cash)}, ${spec.stars} star${spec.stars === 1 ? '' : 's'}.</div>` +
      spec.reqs.map(r => `<div class="req"><span>${r.label}</span><span>${r.target.toLocaleString('en-US')}</span></div>`).join('') + `<div class="unl">${spec.dayLimit} days. Mutators: ${mutChips(spec.mutators)}</div>${mutBlurbs(spec.mutators)}</div>` +
      `<p class="muted">Share code: <b id="rt-code">${esc(spec.text)}</b> <button id="rt-copy">Copy</button></p><button id="rt-play" class="big">Play this town</button><button id="rt-back">Back</button>`;
  }
  function randomModal() {
    if (!rt.text) rt.text = randomSeedText(Math.random);
    const wire = (c) => {
      const q = (id) => c.querySelector(id), read = () => { const i = q('#rt-seed'); if (i && i.value !== undefined && String(i.value).trim()) rt.text = String(i.value).trim(); };
      const redraw = () => render(randomHTML(), wire);
      c.querySelectorAll('[data-rdiff]').forEach(b => b.onclick = () => { read(); rt.diff = b.dataset.rdiff; UI.sfx('ui'); redraw(); });
      q('#rt-go').onclick = () => { read(); const ps = parseSeed(rt.text, rt.diff); rt.text = ps.code; rt.diff = ps.diff; UI.sfx('ui'); redraw(); };
      q('#rt-roll').onclick = () => { rt.text = randomSeedText(Math.random); UI.sfx('ui'); redraw(); };
      q('#rt-copy').onclick = () => { const t = generateTown(rt.text, rt.diff).text; try { root.navigator.clipboard.writeText(t); UI.toast('Copied ' + t); } catch (e) { UI.toast('Share code: ' + t); } };
      q('#rt-play').onclick = () => { read(); const ps = parseSeed(rt.text, rt.diff); rt.text = ps.code; UI.closeModal(); startRandom(ps.code, rt.diff); };
      q('#rt-back').onclick = () => { UI.sfx('ui'); UI.closeModal(); modesModal(); };
    };
    UI.openModal(randomHTML(), wire);
  }

  const sb = Object.assign({}, SANDBOX_DEFAULT);
  function sandboxHTML() {
    const yn = (b) => b ? 'On' : 'Off';
    return '<h2>Sandbox</h2><p class="muted">Tap an option to change it. Franchise points and the leaderboard are not affected by sandbox play.</p>' +
      `<div class="row"><label>Starting cash</label><button id="sb-cash">${money(sb.cash)}</button></div>` +
      `<div class="row"><label>Everything unlocked and max land</label><button id="sb-unl">${yn(sb.unlocked)}</button></div>` +
      `<div class="row"><label>Guest rate</label><button id="sb-rate">${sb.rate}x</button></div>` +
      `<div class="row"><label>Disasters and random events</label><button id="sb-dis">${yn(sb.disasters)}</button></div>` +
      `<div class="row"><label>No-fail (never go bankrupt)</label><button id="sb-nf">${yn(sb.noFail)}</button></div>` +
      `<div class="row"><label>Contracts open</label><button id="sb-ct">${yn(sb.contracts)}</button></div>` +
      `<div class="row"><label>Mutator</label><button id="sb-mut">${sb.mutators.length ? MUTATORS[sb.mutators[0]].icon + ' ' + MUTATORS[sb.mutators[0]].name : 'None'}</button></div>` +
      (sb.mutators.length ? mutBlurbs(sb.mutators) : '') + '<button id="sb-play" class="big">Start building</button><button id="sb-back">Back</button>';
  }
  function sandboxModal() {
    const saved = prog().sandbox; if (saved) Object.assign(sb, saved);
    const wire = (c) => {
      const q = (id) => c.querySelector(id), redraw = () => { UI.sfx('ui'); render(sandboxHTML(), wire); };
      q('#sb-cash').onclick = () => { sb.cash = SANDBOX_CASH[(SANDBOX_CASH.indexOf(sb.cash) + 1) % SANDBOX_CASH.length]; redraw(); };
      q('#sb-unl').onclick = () => { sb.unlocked = !sb.unlocked; redraw(); };
      q('#sb-rate').onclick = () => { sb.rate = SANDBOX_RATE[(SANDBOX_RATE.indexOf(sb.rate) + 1) % SANDBOX_RATE.length]; redraw(); };
      q('#sb-dis').onclick = () => { sb.disasters = !sb.disasters; redraw(); };
      q('#sb-nf').onclick = () => { sb.noFail = !sb.noFail; redraw(); };
      q('#sb-ct').onclick = () => { sb.contracts = !sb.contracts; redraw(); };
      q('#sb-mut').onclick = () => { const all = [null].concat(MUTATOR_IDS), cur = sb.mutators[0] || null; const nx = all[(all.indexOf(cur) + 1) % all.length]; sb.mutators = nx ? [nx] : []; redraw(); };
      q('#sb-play').onclick = () => { UI.closeModal(); startSandbox(sb); };
      q('#sb-back').onclick = () => { UI.sfx('ui'); UI.closeModal(); modesModal(); };
    };
    UI.openModal(sandboxHTML(), wire);
  }

  const fr = { sc: null, level: 1 };
  function franchiseHTML() {
    const p = prog(), ids = Object.keys(Sim.SCENARIOS).filter(id => id !== 'sandbox'); if (!fr.sc || !ids.includes(fr.sc)) fr.sc = ids[0];
    const L = fr.level;
    return `<h2>Franchise</h2><p class="muted">Franchise points: <b>${p.fp}</b> &middot; Trophies: <b>${p.trophies.length}</b> &middot; Highest level won: ${p.ng.best || 0}</p>` +
      '<h4>Pick a map</h4><div style="max-height:150px;overflow:auto">' + ids.map(id => `<button class="item ${id === fr.sc ? 'sel' : ''}" data-frsc="${id}"><span class="nm">${esc(Sim.SCENARIOS[id].name)}</span><span class="cost">${p.wins[id] ? 'Won' : ''}</span></button>`).join('') + '</div>' +
      '<div class="row" role="group" aria-label="Franchise level">' + [1, 2, 3].map(l => `<button data-frlv="${l}" class="${l === L ? 'big' : ''}">Level ${l}</button>`).join('') + '</div>' +
      `<p class="muted">Level ${L}: building +${8 * L}%, wages +${12 * L}%, guests -${4 * L}%, ${Math.min(2, L)} mutator${L > 1 ? 's' : ''}. Win pays ${2 + 2 * L} franchise points and a trophy. Perks you own apply.</p>` +
      '<h4>Starting perks</h4>' + Object.entries(PERKS).map(([id, d]) => `<div class="row"><span>${d.icon} <b>${d.name}</b> <small class="muted">${d.blurb}</small></span>${p.perks[id] ? '<b class="pos">Owned</b>' : `<button data-frperk="${id}" ${p.fp < d.cost ? 'disabled' : ''}>${d.cost} pts</button>`}</div>`).join('') +
      '<button id="fr-play" class="big">Start Franchise run</button><button id="fr-back">Back</button>';
  }
  function franchiseModal() {
    const wire = (c) => {
      const redraw = () => render(franchiseHTML(), wire);
      c.querySelectorAll('[data-frsc]').forEach(b => b.onclick = () => { fr.sc = b.dataset.frsc; UI.sfx('ui'); redraw(); });
      c.querySelectorAll('[data-frlv]').forEach(b => b.onclick = () => { fr.level = +b.dataset.frlv; UI.sfx('ui'); redraw(); });
      c.querySelectorAll('[data-frperk]').forEach(b => b.onclick = () => { const r = buyPerk(b.dataset.frperk); UI.sfx(r.ok ? 'star' : 'bad'); if (!r.ok) UI.toast(r.reason); redraw(); });
      c.querySelector('#fr-play').onclick = () => { UI.closeModal(); startFranchise(fr.sc, fr.level); };
      c.querySelector('#fr-back').onclick = () => { UI.sfx('ui'); UI.closeModal(); modesModal(); };
    };
    UI.openModal(franchiseHTML(), wire);
  }

  function boardModal() {
    const p = prog(), when = (t) => { try { return new Date(t).toLocaleDateString(); } catch (e) { return ''; } };
    const row = (r) => `<tr><td>${esc(r.name)}</td><td>${r.kind}</td><td>${r.score ? r.score.toLocaleString('en-US') : (r.result === 'win' ? 'Won' : r.result === 'bankrupt' ? 'Bankrupt' : r.result)}</td><td>${when(r.at)}</td></tr>`;
    const tops = topRuns('daily', 5), topw = topRuns('weekly', 5), recent = p.runs.slice(0, 10);
    UI.openModal('<h2>Leaderboard</h2><div style="max-height:420px;overflow:auto">' +
      '<h4>Best daily scores</h4>' + (tops.length ? '<table>' + tops.map(row).join('') + '</table>' : '<p class="muted">No daily runs yet.</p>') +
      '<h4>Best weekly scores</h4>' + (topw.length ? '<table>' + topw.map(row).join('') + '</table>' : '<p class="muted">No weekly runs yet.</p>') +
      '<h4>Recent runs</h4>' + (recent.length ? '<table>' + recent.map(row).join('') + '</table>' : '<p class="muted">Nothing yet. Go on, build something.</p>') +
      `<h4>Trophy room (${p.trophies.length})</h4>` + (p.trophies.length ? p.trophies.slice().reverse().map(t => `<div>${t.icon} ${esc(t.label)}</div>`).join('') : '<p class="muted">Empty shelf. Dusty.</p>') +
      '</div><button id="bd-back">Back</button>', (c) => { c.querySelector('#bd-back').onclick = () => { UI.sfx('ui'); UI.closeModal(); modesModal(); }; });
  }

  // end-of-run modal (event {type:'run'})
  function runModal(ev) {
    if (!UI) return;
    const again = () => { UI.closeModal(); if (ev.kind === 'random') startRandom(ev.code, ev.diff); else if (ev.kind === 'daily') startDaily(); else if (ev.kind === 'weekly') startWeekly(); else if (ev.kind === 'ng') startFranchise(ev.scenario, ev.level); };
    const bits = (ev.fp ? `<p class="pos">+${ev.fp} franchise point${ev.fp > 1 ? 's' : ''}${ev.trophy ? ' and a new trophy' : ''}.</p>` : '');
    if (ev.kind === 'daily' || ev.kind === 'weekly') {
      UI.sfx(ev.result === 'bankrupt' ? 'bad' : 'star');
      UI.openModal(`<h2>${ev.kind === 'weekly' ? 'Weekly' : 'Daily'} Challenge ${ev.result === 'bankrupt' ? 'over (bankrupt)' : 'complete!'}</h2><p class="muted">${ev.mutators.length ? mutChips(ev.mutators) : ''}</p><table>` + ev.parts.map(p => `<tr><td>${p[0]}</td><td>${money(p[1])}</td></tr>`).join('') + `<tr><td>Mutator bonus</td><td>x${ev.mult}</td></tr><tr><td><b>Score</b></td><td><b>${money(ev.score)}</b></td></tr></table>` +
        `<p>${ev.newBest ? '<b class="pos">New personal best for this challenge!</b>' : 'Your best: ' + money(ev.best) + '.'} Rank on this machine: #${ev.rank}.</p>${bits}<button id="m-ok" class="big">Keep playing</button><button id="m-again">Play again</button><button id="m-board">Leaderboard</button>`, (c) => {
        c.querySelector('#m-ok').onclick = () => { UI.sfx('ui'); UI.closeModal(); }; c.querySelector('#m-again').onclick = again; c.querySelector('#m-board').onclick = () => { UI.closeModal(); boardModal(); };
      });
    } else if (ev.result === 'win') {
      UI.sfx('star'); if (UI.confetti) UI.confetti();
      UI.openModal(`<h2>${esc(ev.name)} conquered!</h2><p style="font-size:44px;margin:4px">${{ gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' }[ev.medal] || '\u{1F3C6}'}</p><p>${ev.medal ? ev.medal[0].toUpperCase() + ev.medal.slice(1) + ' medal on day ' + ev.day + '.' : ''}</p>${bits}` +
        (ev.kind === 'random' ? `<p class="muted">Seed ${esc(ev.key)}</p>` : '') + '<button id="m-ok" class="big">Keep playing</button><button id="m-again">' + (ev.kind === 'random' ? 'Replay seed' : 'Go again') + '</button><button id="m-modes">Play modes</button>', (c) => {
        c.querySelector('#m-ok').onclick = () => { UI.sfx('ui'); UI.closeModal(); }; c.querySelector('#m-again').onclick = again; c.querySelector('#m-modes').onclick = () => { UI.closeModal(); UI.toTitle(); modesModal(); };
      });
    } else {
      UI.sfx('bad');
      UI.openModal(`<h2>${esc(ev.name)}: not this time</h2><p>${esc(ev.why || 'The town got the better of you.')}</p><p class="muted">Seed ${esc(ev.key)}</p><button id="m-ok" class="big">Keep playing</button><button id="m-again">Try this seed again</button><button id="m-roll">New seed</button>`, (c) => {
        c.querySelector('#m-ok').onclick = () => { UI.sfx('ui'); UI.closeModal(); }; c.querySelector('#m-again').onclick = again;
        c.querySelector('#m-roll').onclick = () => { UI.closeModal(); startRandom(randomSeedText(Math.random), ev.diff); };
      });
    }
  }

  function bindUI(api) {
    UI = api; refreshTitle();
    const b = $id('t-modes'); if (b) b.onclick = () => { if (api.audio) api.audio(); api.sfx('ui'); modesModal(); };
  }

  const Modes = {
    MUTATORS, MUTATOR_IDS, PERKS, DIFFS, DIFF_IDS, ARCHETYPES, TIERS, SANDBOX_DEFAULT, SANDBOX_CASH, SANDBOX_RATE, NG_MAX, NOISY,
    applyMutators, mutNames, parseSeed, generateTown, randomSeedText, codeFromInt,
    newSandbox, newDaily, newWeekly, newRandom, newFranchise, ngUnlocked, buildFromSpec, dayKey, weekKey,
    scoreParts, scoreOf, repInfo, repLine, repTier, repScore,
    progress: prog, saveProgress: savep, setStore, reset, buyPerk, award, addTrophy, recordRun, bestFor, topRuns,
    bindUI, refreshTitle, modesModal, randomModal, sandboxModal, franchiseModal, boardModal, runModal, dailyInfo, startDaily, startWeekly, startRandom, startSandbox, startFranchise,
  };
  if (NODE) module.exports = Modes; else root.Modes = Modes;
})(typeof window !== 'undefined' ? window : globalThis);
