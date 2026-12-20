/* Chicken Math: the rules. Pure and deterministic: the whole game is one plain JSON state with its own seeded
 * generator (st.rng). No window, document, timers or Math.random, so the same file runs in the page, in the Node
 * tests and in a C# JavaScript host. CM.apply(st, pid, action) returns a new state; CM.check says why an action
 * is not allowed (or null). Numbers live in the tables at the top: DECISIONS.md explains each one. */
var CM = (function () {
  'use strict';
  const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
  const NAMES = ['Your farm', 'Maple Hollow', 'Clucksworth Acres', 'Featherstone Farm'];
  const FLOCK_NAMES = ['Buttercup', 'Clover', 'Daisy', 'Hazel', 'Juniper', 'Marigold', 'Nutmeg', 'Pepper', 'Poppy', 'Saffron', 'Sorrel', 'Tansy', 'Willow', 'Biscuit', 'Bramble', 'Cinnamon', 'Fern', 'Ginger', 'Honey', 'Ivy', 'Maple', 'Olive', 'Pumpkin', 'Rosemary', 'Sage', 'Thyme', 'Waffles', 'Pickles'];

  // ---------- the numbers ----------
  const BUILD = {
    coop: { n: 'Coop', p: 40, d: 'Holds 1 flock. Add an extension for 2 more.' },
    pasture: { n: 'Pasture', p: 50, d: 'Free range for up to 10 flocks. Open to hawks and owls.' },
    meatcoop: { n: 'Meat coop', p: 35, d: 'Holds 1 meat flock of up to 20. They lay once at 4 seasons, then are processed.' },
    trainer: { n: 'Chick training', p: 30, d: 'Brooder for up to 20 chicks: no heater needed, sex, vaccinate and train specials.' },
    incubator: { n: 'Incubator', p: 25, d: 'Hatches up to 24 fertilized eggs by next season.' }
  };
  const EXT_COST = 30;
  // improvements: price per level; which pen kinds take them. Levels 1 (basic) and 2 (advanced) fall one level
  // every Spring; one-level ones (heater, lights, grazing) are gone every Spring. Traps stay until used.
  const IMP = {
    door: { n: ['Door', 'Lock'], p: [5, 10], on: ['coop', 'meat'], d: 'Stops foxes and raccoons at the door.' },
    ground: { n: ['Dig guard', 'Buried mesh'], p: [5, 10], on: ['coop', 'meat', 'pasture'], d: 'Stops diggers: foxes, raccoons, snakes.' },
    fence: { n: ['Fence', 'Strong fence'], p: [5, 10], on: ['coop', 'meat', 'pasture'], d: 'Stops foxes, raccoons and possums.' },
    roof: { n: ['Roof', 'Reinforced roof'], p: [5, 10], on: ['coop', 'meat'], d: 'Stops hawks and owls. Only reinforced keeps hawks out completely.' },
    feeder: { n: ['Feeder', 'Sealed feeder'], p: [4, 8], on: ['coop', 'meat', 'pasture'], d: 'Keeps rats out of the feed (no extra feed cost).' },
    water: { n: ['Waterer', 'Water station'], p: [4, 8], on: ['coop', 'meat', 'pasture'], d: 'More eggs (+10% / +25%) and less disease.' },
    grazing: { n: ['Mobile grazing'], p: [8], on: ['pasture'], d: 'Moves the flocks around: halves fox, hawk and owl attacks in the pasture.' },
    heater: { n: ['Heater'], p: [6], on: ['coop', 'meat'], d: 'First-year flocks here need one or they roll to survive each season.' },
    lights: { n: ['Lights'], p: [5], on: ['coop'], d: 'Winter laying at 3/4 instead of half, but each flock here takes a danger token.' },
    trap: { n: ['Trap'], p: [4], on: ['coop', 'meat', 'pasture'], d: 'Catches 4 of a ground predator\'s kills, then it is used up. Up to 2.' },
    clean: { n: ['Cleaned'], p: [2], on: ['coop', 'meat', 'pasture'], d: 'Clean this season: no rats or disease next season, and snakes do half.' }
  };
  const IMP_KEYS = Object.keys(IMP);
  const DECAY2 = ['door', 'ground', 'fence', 'roof', 'feeder', 'water'];
  const FEED = { store: { n: 'Feed store', d: '$1 a bird each season.' }, organic: { n: 'Organic', d: '$2 a bird. Eggs sell as organic.' }, crops: { n: 'Feed crops', d: '$6 a flock (crop cards). Eggs from the pasture sell as free range.' } };
  const SPECIAL = { rooster: 'rooster', mother: 'mother hen', broody: 'broody hen' };
  // price ranges (per dozen eggs, per bird otherwise); prices start at the middle value
  const PRICE = {
    egg: [5, 8, 14], fert: [9, 14, 20], chick: [2, 3, 6], pullet: [3, 5, 9], hen: [6, 9, 14],
    rooster: [7, 11, 18], mother: [20, 30, 40], broody: [15, 22, 32], meat: [4, 6, 10]
  };
  const PREM = { organic: 3, free: 2 };      // added to the egg price per dozen at the spot market
  const HATCH = [60, 30, 10, 0];             // hatchery chicks per season (shared by all farms)
  const STORE = [20, 20, 0, 0];              // feed-store straight-run chicks
  const FM_EGGS = [36, 24, 12, 0];           // fertilized eggs at the farmers market
  const PRED = {
    hawk: { n: 'Hawk', w: [3, 3, 1, 1], ground: false, d: 'Hits free-range flocks and coops without a reinforced roof. Takes up to half a flock.' },
    owl: { n: 'Owl', w: [1, 1, 2, 3], ground: false, d: 'Hunts at night: up to a whole flock. Roofs stop it; nothing else does.' },
    snake: { n: 'Snake', w: [2, 3, 2, 0], ground: true, d: 'Eats up to half your stored eggs and up to half of a young flock. Clean pens get half.' },
    raccoon: { n: 'Raccoon', w: [2, 2, 2, 2], ground: true, d: 'Up to 10 birds. Stopped by dig guards, fences and doors.' },
    possum: { n: 'Possum', w: [1, 2, 3, 2], ground: true, d: 'Takes 2 eggs and up to 2 birds. Fences stop it.' },
    fox: { n: 'Fox', w: [3, 1, 2, 3], ground: true, d: 'Up to a whole flock. Doors, fences and dig guards stop it.' }
  };
  // what defends against each predator, in order (level 1 halves what is left, level 2 stops it)
  const DEF = {
    hawk: { coop: ['roof'], meat: ['roof'], pasture: ['grazing'] },
    owl: { coop: ['roof'], meat: ['roof'], pasture: ['grazing'] },
    snake: { coop: ['clean', 'ground'], meat: ['clean', 'ground'], pasture: ['clean', 'ground'] },
    raccoon: { coop: ['ground', 'fence', 'door'], meat: ['ground', 'fence', 'door'], pasture: ['ground', 'fence'] },
    possum: { coop: ['fence'], meat: ['fence'], pasture: ['fence'] },
    fox: { coop: ['door', 'fence', 'ground'], meat: ['door', 'fence', 'ground'], pasture: ['fence', 'ground', 'grazing'] }
  };
  // birds standing guard: how many kills each takes off (not against owls, which come at night)
  const GUARD = [['rooster', 5], ['mother', 3], ['broody', 2]];
  const CATS = {
    oldest: { n: 'Oldest chickens', d: 'Oldest flock (in seasons)' },
    chicks: { n: 'Most chicks', d: 'Birds in their first year, brooder included' },
    safest: { n: 'Safest farm', d: 'Fewest birds lost since the last fair' },
    most: { n: 'Most chickens', d: 'Every bird on the farm' },
    fert: { n: 'Most fertilized eggs', d: 'Fertilized eggs in storage' },
    roosters: { n: 'Most roosters', d: 'Roosters in flocks and spare' },
    oldpet: { n: 'Oldest pet', d: 'Oldest flock that has retired as pets (13+ seasons)' },
    pets: { n: 'Most pets', d: 'Retired birds (13+ seasons)' }
  };
  const PRIZE = [25, 10];
  const MAX_TOKENS = 3, MAX_PRED = 3, BROOD_MAX = 20, INC_MAX = 24, BROODY_MAX = 10, MAX_ACTS = 60;

  // ---------- the generator (in the state, so saves and replays are exact) ----------
  function rnd(st) {
    let t = (st.rng = (st.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const d6 = st => 1 + Math.floor(rnd(st) * 6);
  const pick = (st, arr) => arr[Math.floor(rnd(st) * arr.length)];
  function shuffle(st, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(st) * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- small readers ----------
  const seasonName = t => SEASONS[t % 4];
  const yearOf = t => Math.floor(t / 4) + 1;
  const farm = (st, id) => st.farms[id];
  const flockCap = f => f.meat ? 20 : f.mother ? 20 : f.rooster ? 15 : 10;
  const penCap = p => p.kind === 'pasture' ? 10 : p.kind === 'meat' ? 1 : p.ext ? 3 : 1;
  const flocksIn = (F, penId) => F.flocks.filter(f => f.pen === penId);
  const penRoom = (F, p) => penCap(p) - flocksIn(F, p.id).length;
  const pen = (F, id) => F.pens.find(p => p.id === id);
  const flock = (F, id) => F.flocks.find(f => f.id === id);
  const birds = f => f.n + f.rooster + f.mother + f.broody;
  const stage = f => f.meat ? (f.age < 4 ? 'growing' : 'ready') : f.age < 2 ? 'chicks' : f.age < 4 ? 'young' : f.age < 9 ? 'laying' : f.age < 13 ? 'older' : 'pets';
  const young = f => f.age < 4;
  const eggTotal = F => F.eggs.reduce((s, l) => s + l.n, 0);
  const spareTotal = F => F.spare.rooster + F.spare.mother + F.spare.broody;
  function totalBirds(F) { return F.flocks.reduce((s, f) => s + birds(f), 0) + (F.brood ? F.brood.n + F.brood.mother + F.brood.broody : 0) + spareTotal(F); }
  function feedCost(F) {
    let c = 0;
    for (const f of F.flocks) c += F.feed === 'crops' ? 6 : birds(f) * (F.feed === 'organic' ? 2 : 1);
    c += spareTotal(F);
    for (const p of F.pens) if (flocksIn(F, p.id).length && !p.imp.feeder && !p.imp.clean) c += 3; // rats
    return c;
  }
  function price(st, k) { return st.market.price[k]; }
  function spotEggPrice(st, lot) { return (lot.fert ? price(st, 'fert') : price(st, 'egg')) + (lot.prem ? PREM[lot.prem] : 0); }

  function ev(st, k, f, txt, x) {
    st.evN++;
    const e = { n: st.evN, t: st.t, k, f, txt };
    if (x) for (const key in x) e[key] = x[key];
    st.ev.push(e);
    if (st.ev.length > 300) st.ev.splice(0, st.ev.length - 300);
    return e;
  }
  function nid(st) { return ++st.nid; }
  // every dollar in or out goes through here, so the farm's books add up (income and costs by kind)
  function money(F, amt, cat) { F.cash += amt; F.books[cat] = (F.books[cat] || 0) + amt; if (cat === 'prizes') F.stats.prizes += amt; }
  function newFlock(st, F, o) {
    const id = nid(st);
    const used = new Set(F.flocks.map(f => f.name));
    let name = FLOCK_NAMES[(id * 7 + F.id * 3) % FLOCK_NAMES.length];
    for (let i = 0; used.has(name) && i < FLOCK_NAMES.length; i++) name = FLOCK_NAMES[(id * 7 + F.id * 3 + i + 1) % FLOCK_NAMES.length];
    if (used.has(name)) name = 'Flock ' + id;
    const f = { id, name, pen: o.pen, n: o.n || 0, rooster: o.rooster || 0, mother: o.mother || 0, broody: o.broody || 0, age: o.age || 0, vacc: !!o.vacc, sexed: !!o.sexed, meat: !!o.meat, danger: [], lost: 0, rolled: false, sitting: 0 };
    F.flocks.push(f);
    return f;
  }
  function addToken(f, type) { if (f.danger.length < MAX_TOKENS) f.danger.push(type); else { f.danger.shift(); f.danger.push(type); } }
  function newPen(st, kind) { const imp = {}; for (const k of IMP_KEYS) imp[k] = 0; return { id: nid(st), kind, ext: false, imp }; }
  // lose up to k birds from a flock: hens first, then the specials (broody, mother, rooster). Returns how many died.
  function kill(st, F, f, k, why) {
    let left = Math.max(0, Math.round(k)), dead = 0;
    const h = Math.min(f.n, left); f.n -= h; left -= h; dead += h;
    for (const s of ['broody', 'mother', 'rooster']) if (left > 0 && f[s]) { f[s] = 0; left--; dead++; }
    if (dead) { f.lost += dead; F.stats.lost += dead; F.stats.lostSince += dead; addToken(f, why); }
    return dead;
  }
  function dropEmpty(st, F) {
    for (const f of F.flocks.slice()) if (birds(f) <= 0) { F.flocks.splice(F.flocks.indexOf(f), 1); ev(st, 'gone', F.id, `${F.name}: the ${f.name} flock is gone.`); }
  }
  function addEggs(F, n, fert, prem) {
    if (n <= 0) return;
    const l = F.eggs.find(x => x.fert === fert && x.prem === prem);
    if (l) l.n += n; else F.eggs.push({ n, fert, prem });
  }
  // take n eggs from lots that pass ok(), cheapest first; returns lots taken
  function takeEggs(st, F, n, ok) {
    const lots = F.eggs.filter(ok).sort((a, b) => spotEggPrice(st, a) - spotEggPrice(st, b));
    for (const l of lots) { const k = Math.min(l.n, n); l.n -= k; n -= k; if (!n) break; }
    F.eggs = F.eggs.filter(l => l.n > 0);
    return n === 0;
  }
  const eggOk = { eggs: () => true, fert: l => l.fert, organic: l => l.prem === 'organic', free: l => l.prem === 'free' };
  const eggsFor = (F, item) => F.eggs.filter(eggOk[item]).reduce((s, l) => s + l.n, 0);

  // ---------- a new game ----------
  function newGame(seed, opt) {
    opt = opt || {};
    const years = clamp(opt.years || 3, 1, 5), nFarms = clamp(opt.farms || 4, 2, 4);
    const st = { v: 1, seed: seed | 0, rng: (seed | 0) ^ 0x9e3779b9, years, end: years * 4, t: 0, phase: 'market', order: [], turn: 0, acts: 0,
      farms: [], market: null, predators: [], fair: null, fairs: [], ev: [], evN: 0, nid: 0, over: false };
    for (let i = 0; i < nFarms; i++) {
      const F = { id: i, name: i === 0 && opt.name ? String(opt.name).slice(0, 24) : NAMES[i], bot: i !== 0 || !!opt.allBots, style: '', cash: 120,
        pens: [], flocks: [], brood: null, trainer: false, incubator: false, inc: null, eggs: [], meat: 0,
        spare: { rooster: 0, mother: 0, broody: 0 }, feed: 'store', ribbons: [], listings: 0,
        stats: { lost: 0, lostSince: 0, sold: 0, bought: 0, eggs: 0, prizes: 0, hatched: 0 }, books: {} };
      const c = newPen(st, 'coop'); c.imp.door = 1; c.imp.roof = 1; F.pens.push(c);
      newFlock(st, F, { pen: c.id, n: 10, rooster: 1, age: 4, sexed: true });
      st.farms.push(F);
    }
    // the bots' hidden ways of farming
    const styles = shuffle(st, ['grower', 'guard', 'showman']);
    for (let i = 1; i < nFarms; i++) st.farms[i].style = styles[(i - 1) % 3];
    if (opt.allBots) st.farms[0].style = opt.style0 || pick(st, ['grower', 'guard', 'showman']);
    st.market = { price: {}, hatch: { sr: 0, pullet: 0 }, store: 0, fm: 0, offers: [], contracts: [], listings: [], spot: 0, cid: 0 };
    for (const k in PRICE) st.market.price[k] = PRICE[k][1];
    st.market.prev = Object.assign({}, st.market.price);
    planFairs(st);
    st.order = st.farms.map(F => F.id);
    dawn(st, true);
    return st;
  }
  // one fair a year, in Summer or Fall (the first year's never before Summer); 3 categories public, 3 secret
  function planFairs(st) {
    st.fairs = [];
    for (let y = 0; y < st.years; y++) {
      const t = y * 4 + (rnd(st) < 0.5 ? 1 : 2);
      const cats = shuffle(st, Object.keys(CATS)).slice(0, 6);
      st.fairs.push({ t, pub: cats.slice(0, 3), hid: cats.slice(3), done: false, results: null });
    }
  }
  const nextFair = st => st.fairs.find(f => !f.done && f.t >= st.t) || null;

  // ---------- the start of a season: year rollover, ageing, feeding, cold, disease, crowding, predators, market ----------
  function dawn(st, first) {
    const t = st.t, sn = seasonName(t);
    ev(st, 'season', null, `${sn}, year ${yearOf(t)}`, { big: true });
    for (const F of st.farms) { F.listings = 0; for (const f of F.flocks) { f.lost = 0; f.rolled = false; } }
    if (!first && t % 4 === 0) {
      for (const F of st.farms) for (const p of F.pens) {
        for (const k of DECAY2) if (p.imp[k]) p.imp[k]--;
        p.imp.heater = 0; p.imp.lights = 0; p.imp.grazing = 0;
      }
      ev(st, 'year', null, 'A new year: every improvement drops a level (advanced turns basic, basic wears out). Heaters, lights and grazing are gone.', { big: true });
    }
    if (!first) for (const F of st.farms) dawnFarm(st, F);
    predatorPhase(st);
    for (const F of st.farms) { for (const p of F.pens) p.imp.clean = 0; dropEmpty(st, F); }
    refreshMarket(st);
    // the order of market turns rotates each season
    st.order = st.farms.map(F => (F.id + t) % st.farms.length);
    st.turn = 0; st.acts = 0; st.phase = 'market';
    const fr = st.fairs.find(f => f.t === t);
    if (fr) ev(st, 'fairsoon', null, `The county fair is at the end of this season! Judged on: ${fr.pub.map(c => CATS[c].n).join(', ')}, and 3 secret categories.`, { big: true });
  }
  function dawnFarm(st, F) {
    // hatching: the incubator and broody hens
    if (F.inc) {
      let ok = 0; for (let i = 0; i < F.inc.n; i++) if (d6(st) >= 3) ok++;
      F.stats.hatched += ok;
      placeChicks(st, F, ok, false, `${ok} of ${F.inc.n} incubated eggs hatched`);
      F.inc = null;
    }
    for (const f of F.flocks.slice()) if (f.sitting) {
      let ok = 0; for (let i = 0; i < f.sitting; i++) if (d6(st) >= 3) ok++;
      ev(st, 'hatch', F.id, `${F.name}: ${f.name}'s broody hen hatched ${ok} of ${f.sitting} eggs. They join her flock with no roll.`);
      f.sitting = 0; F.stats.hatched += ok;
      f.n += ok;
    }
    // ageing
    for (const f of F.flocks) f.age++;
    if (F.brood) F.brood.age++;
    // straight-run flocks show who the roosters are when they start to lay
    for (const f of F.flocks) if (!f.sexed && f.age >= 2) {
      let r = 0; for (let i = 0; i < f.n; i++) if (rnd(st) < 0.5) r++;
      f.sexed = true;
      if (r) {
        f.n -= r;
        if (!f.rooster && !f.meat) { f.rooster = 1; r--; }
        if (f.meat) { F.meat += r; ev(st, 'reveal', F.id, `${F.name}: ${r} cockerels in the meat flock went straight to processing.`); r = 0; }
        F.spare.rooster += r;
        if (r) ev(st, 'reveal', F.id, `${F.name}: the ${f.name} chicks grew up. ${r} extra rooster${r > 1 ? 's' : ''} need a home, a buyer or processing this season.`, { warn: F.id === 0 });
      }
    }
    // the brooder: chicks must leave after 2 seasons
    if (F.brood && F.brood.age >= 2) graduate(st, F);
    // meat flocks: at 4 seasons they lay once, then are processed
    for (const f of F.flocks.slice()) if (f.meat && f.age >= 4) {
      let e = 0; for (let i = 0; i < f.n; i++) e += 2 * d6(st);
      addEggs(F, e, false, ''); F.stats.eggs += e;
      F.meat += birds(f);
      ev(st, 'meat', F.id, `${F.name}: the ${f.name} meat flock laid ${e} eggs and ${birds(f)} birds went to processing.`);
      F.flocks.splice(F.flocks.indexOf(f), 1);
    }
    // feed
    const cost = feedCost(F);
    if (F.cash >= cost) { money(F, -cost, 'feed'); ev(st, 'feed', F.id, `${F.name} paid $${cost} for feed.`, { quiet: true }); }
    else {
      const short = cost - F.cash; money(F, -F.cash, 'feed');
      let hungry = Math.ceil(short / (F.feed === 'organic' ? 2 : 1) / 2), lost = 0;
      for (const f of F.flocks.slice().sort((a, b) => birds(b) - birds(a))) { if (hungry <= 0) break; const k = kill(st, F, f, Math.min(hungry, f.n), 'hunger'); hungry -= k; lost += k; }
      ev(st, 'hunger', F.id, `${F.name} ran out of feed money: ${lost} birds starved.`, { warn: F.id === 0 });
    }
    // cold: first-year flocks without a heater roll to survive
    for (const f of F.flocks) if (young(f) && !f.meat) {
      const p = pen(F, f.pen);
      if (p && p.imp.heater) continue;
      const r = d6(st); f.rolled = true;
      const frac = f.age <= 2 ? (r - 1) / 5 : (r - 1) / 10;
      const k = kill(st, F, f, Math.round(f.n * frac), 'cold');
      ev(st, 'cold', F.id, `${F.name}: the ${f.name} chicks had no heater. Rolled ${r}: ${k ? k + ' died of cold' : 'all survived'}.`, { dice: [r], warn: F.id === 0 && k > 0 });
    } else if (young(f) && f.meat) {
      const p = pen(F, f.pen);
      if (p && !p.imp.heater) { const r = d6(st); f.rolled = true; const k = kill(st, F, f, Math.round(f.n * (r - 1) / 10), 'cold'); if (k) ev(st, 'cold', F.id, `${F.name}: the meat chicks had no heater. Rolled ${r}: ${k} died of cold.`, { dice: [r], warn: F.id === 0 }); }
    }
    // disease: pens not cleaned last season, for birds not vaccinated
    for (const f of F.flocks) {
      const p = pen(F, f.pen); if (!p || p.imp.clean || f.vacc) continue;
      const r = d6(st); if (r > (p.imp.water >= 2 ? 0 : 1)) continue;
      f.rolled = true;
      const k = kill(st, F, f, Math.ceil(f.n / 4), 'disease');
      if (k) ev(st, 'disease', F.id, `${F.name}: disease in the unclean ${penLabel(F, p)}. ${k} of the ${f.name} flock died.`, { warn: F.id === 0 });
    }
    // over the cap: a survival roll each season
    for (const f of F.flocks) if (f.n > flockCap(f)) {
      const r = d6(st); f.rolled = true;
      const k = kill(st, F, f, Math.min(r, f.n - flockCap(f)), 'crowd');
      ev(st, 'crowd', F.id, `${F.name}: the ${f.name} flock is over its limit of ${flockCap(f)}. Rolled ${r}: ${k} lost.`, { dice: [r], warn: F.id === 0 });
    }
    // pets: retired birds roll each season
    for (const f of F.flocks) if (!f.meat && f.age >= 13) {
      const r = d6(st); f.rolled = true;
      if (r <= 2) { const k = kill(st, F, f, Math.ceil(birds(f) / 5), 'age'); if (k) ev(st, 'age', F.id, `${F.name}: ${k} of the old ${f.name} pets passed away (rolled ${r}).`, { dice: [r] }); }
    }
    dropEmpty(st, F);
  }
  function penLabel(F, p) { if (p.kind === 'pasture') return 'pasture'; if (p.kind === 'meat') return 'meat coop'; const cs = F.pens.filter(x => x.kind === 'coop'); return cs.length > 1 ? 'coop ' + (cs.indexOf(p) + 1) : 'coop'; }

  // new chicks: into the brooder if there is one with room, else a new flock in a pen with room, else lost
  function placeChicks(st, F, n, sexed, what) {
    if (n <= 0) { ev(st, 'hatch', F.id, `${F.name}: ${what}.`); return; }
    if (F.trainer && (!F.brood || F.brood.n + n <= BROOD_MAX)) {
      if (F.brood) { F.brood.n += n; F.brood.sexed = F.brood.sexed && sexed; F.brood.vacc = false; }
      else F.brood = { n, age: 0, sexed, vacc: false, dev: false, mother: 0, broody: 0 };
      ev(st, 'hatch', F.id, `${F.name}: ${what}. The chicks went to the training brooder.`);
      return;
    }
    const p = F.pens.find(x => x.kind !== 'meat' && penRoom(F, x) > 0);
    if (p) { newFlock(st, F, { pen: p.id, n, sexed }); ev(st, 'hatch', F.id, `${F.name}: ${what}. They started a new flock.`); return; }
    ev(st, 'hatch', F.id, `${F.name}: ${what}, but there was nowhere to put them. They were given away.`, { warn: F.id === 0 });
  }

  // ---------- predators ----------
  function drawPredator(st) {
    const s = st.t % 4, types = Object.keys(PRED);
    let tot = 0; for (const k of types) tot += PRED[k].w[s];
    let r = rnd(st) * tot;
    for (const k of types) { r -= PRED[k].w[s]; if (r < 0) return k; }
    return 'raccoon';
  }
  // which farm: roll a die; if that farm has no danger token (of this kind, for a predator that has eaten before)
  // and some other farm does, roll again and take the second roll
  function pickFarm(st, type, returning) {
    const n = st.farms.length;
    const marked = F => F.flocks.some(f => f.danger.length && (!returning || f.danger.indexOf(type) >= 0));
    let a = Math.floor(rnd(st) * n), rolls = [a + 1];
    if (!marked(st.farms[a]) && st.farms.some(marked)) { a = Math.floor(rnd(st) * n); rolls.push(a + 1); }
    return { F: st.farms[a], rolls };
  }
  function eligible(F, type) {
    return F.flocks.filter(f => {
      const p = pen(F, f.pen); if (!p) return false;
      if (type === 'hawk') return p.kind === 'pasture' || p.imp.roof < 2;
      if (type === 'snake') return young(f) || eggTotal(F) > 0;
      return true;
    });
  }
  function predatorPhase(st) {
    const keep = [];
    const list = st.predators.map(p => ({ type: p.type, back: true }));
    if (list.length < MAX_PRED) list.push({ type: drawPredator(st), back: false });
    for (const P of list) {
      const killed = attack(st, P.type, P.back);
      if (killed > 0) keep.push({ type: P.type });
      else if (P.back) ev(st, 'leave', null, `The ${PRED[P.type].n.toLowerCase()} found nothing to eat and moved on.`);
    }
    st.predators = keep.slice(0, MAX_PRED);
  }
  // one attack. Returns the birds (and eggs) it ate.
  function attack(st, type, back) {
    const Pn = PRED[type].n, { F, rolls } = pickFarm(st, type, back);
    const el = eligible(F, type);
    const base = { pred: type, big: true, dice: rolls.slice(), farmRolls: rolls };
    if (!el.length) { ev(st, 'pred', F.id, `${back ? 'The' : /^[aeiou]/i.test(Pn) ? 'An' : 'A'} ${Pn.toLowerCase()} ${back ? 'came back and ' : ''}prowled around ${F.name} but found no way in.`, Object.assign(base, { kills: 0 })); return 0; }
    const f = el[Math.floor(rnd(st) * el.length)], p = pen(F, f.pen);
    const r = d6(st);
    let k = 0, eggs = 0;
    const n = f.n;
    if (type === 'hawk') k = Math.round(n / 2 * r / 6);
    else if (type === 'owl' || type === 'fox') k = Math.round(n * r / 6);
    else if (type === 'raccoon') k = Math.ceil(10 * r / 6);
    else if (type === 'possum') { k = r <= 3 ? 1 : 2; eggs = Math.min(2, eggTotal(F)); }
    else if (type === 'snake') { k = young(f) ? Math.round(n / 2 * r / 6) : 0; eggs = Math.round(eggTotal(F) / 2 * r / 6); }
    const steps = [`rolled ${r}: up to ${k} bird${k === 1 ? '' : 's'}${eggs ? ` and ${eggs} eggs` : ''}`];
    // 1. traps (ground predators)
    if (PRED[type].ground && p.imp.trap > 0 && (k > 0 || eggs > 0)) { p.imp.trap--; const c = Math.min(4, k); k -= c; steps.push(`a trap caught ${c} (trap used up)`); if (type === 'snake' || type === 'possum') eggs = Math.max(0, eggs - 2); }
    // 2. the guard birds
    if (type !== 'owl') for (const [g, v] of GUARD) if (f[g] && k > 0) { const c = Math.min(v, k); k -= c; steps.push(`the ${SPECIAL[g]} fought off ${c}`); }
    // 3. improvements
    for (const imp of DEF[type][p.kind]) {
      if (k <= 0 && eggs <= 0) break;
      const lv = p.imp[imp];
      if (!lv) continue;
      const name = IMP[imp].n[Math.min(lv, IMP[imp].n.length) - 1];
      if (lv >= 2) { steps.push(`the ${name.toLowerCase()} kept it out`); k = 0; eggs = 0; break; }
      k = Math.floor(k / 2); eggs = Math.floor(eggs / 2); steps.push(`the ${name.toLowerCase()} halved it`);
    }
    const dead = k > 0 ? kill(st, F, f, Math.min(k, birds(f)), type) : 0;
    if (eggs > 0) { takeEggs(st, F, Math.min(eggs, eggTotal(F)), () => true); }
    if (!dead && eggs > 0) addToken(f, type);
    const txt = `${back ? 'The ' + Pn.toLowerCase() + ' came back to' : (/^[aeiou]/i.test(Pn) ? 'An ' : 'A ') + Pn.toLowerCase() + ' raided'} ${F.name}'s ${penLabel(F, p)} (the ${f.name} flock): ${steps.join(', ')}. ${dead ? dead + ' lost' : 'No birds lost'}${eggs ? ', ' + eggs + ' eggs eaten' : ''}.`;
    base.dice.push(r);
    ev(st, 'pred', F.id, txt, Object.assign(base, { kills: dead, eggs, flock: f.id, warn: F.id === 0 && dead > 0 }));
    if (birds(f) <= 0) dropEmpty(st, F);
    return dead + eggs;
  }

  // ---------- the market each season ----------
  function refreshMarket(st) {
    const M = st.market, s = st.t % 4;
    const h = HATCH[s];
    M.hatch = { sr: Math.round(h * 0.6), pullet: h - Math.round(h * 0.6) };
    M.store = STORE[s]; M.fm = FM_EGGS[s]; M.spot = 0;
    M.hatchStart = h; M.fmStart = M.fm;
    // private sellers
    M.offers = [];
    const nOff = s === 3 ? 2 : 3;
    for (let i = 0; i < nOff; i++) {
      const r = rnd(st), id = ++M.cid;
      if (r < 0.3) M.offers.push({ id, kind: 'rooster', n: 1, p: price(st, 'rooster') + Math.floor(rnd(st) * 4) - 1 });
      else if (r < 0.5) M.offers.push({ id, kind: 'mother', n: 1, p: price(st, 'mother') + Math.floor(rnd(st) * 6) - 2 });
      else if (r < 0.7) M.offers.push({ id, kind: 'broody', n: 1, p: price(st, 'broody') + Math.floor(rnd(st) * 6) - 2 });
      else { const n = 4 + Math.floor(rnd(st) * 5); M.offers.push({ id, kind: 'hens', n, age: 2 + Math.floor(rnd(st) * 3), p: price(st, 'hen') + Math.floor(rnd(st) * 3) - 1 }); }
    }
    M.listings = [];
    // contracts: keep unfilled ones that have time left, then post new ones
    M.contracts = M.contracts.filter(c => !c.done && c.until >= st.t);
    const want = 5 + Math.min(2, st.farms.length - 2);
    let guard = 0;
    while (M.contracts.length < want && guard++ < 20) M.contracts.push(makeContract(st));
  }
  function makeContract(st) {
    const M = st.market, r = rnd(st), id = ++M.cid, e = price(st, 'egg');
    let c;
    if (r < 0.25) c = { who: 'Supermarket', item: 'eggs', q: 8 + Math.floor(rnd(st) * 9), p: e };
    else if (r < 0.45) c = { who: 'Restaurant', item: 'eggs', q: 4 + Math.floor(rnd(st) * 4), p: e + 2 };
    else if (r < 0.6) c = { who: 'Farmers market', item: 'eggs', q: 2 + Math.floor(rnd(st) * 3), p: e + 4 };
    else if (r < 0.68) c = { who: 'Private buyer', item: 'organic', q: 2 + Math.floor(rnd(st) * 3), p: e + 7 };
    else if (r < 0.76) c = { who: 'Health-food store', item: 'free', q: 3 + Math.floor(rnd(st) * 3), p: e + 5 };
    else if (r < 0.84) c = { who: 'Backyard hatcher', item: 'fert', q: 1 + Math.floor(rnd(st) * 3), p: price(st, 'fert') + 3 };
    else if (r < 0.93) c = { who: 'Restaurant', item: 'meat', q: 4 + Math.floor(rnd(st) * 6), p: price(st, 'meat') + 3 };
    else c = { who: 'Private buyer', item: 'roosters', q: 1 + Math.floor(rnd(st) * 2), p: price(st, 'rooster') + 3 };
    c.id = id; c.until = st.t + 1; c.done = false;
    return c;
  }
  function moveP(st, k, d) { const r = PRICE[k]; st.market.price[k] = clamp(st.market.price[k] + d, r[0], r[2]); }

  // ---------- the end of a season: live sales, laying, spoilage, tokens, prices, the fair ----------
  function dusk(st) {
    const M = st.market, s = st.t % 4;
    // live birds put up for sale: someone buys, or they come back if there is room, or they are gone
    for (const L of M.listings) {
      const F = farm(st, L.f), r = d6(st), need = [2, 3, 3, 4][s];
      if (r >= need) { money(F, L.p * L.n, 'birds'); F.stats.sold += L.n; ev(st, 'sold', F.id, `${F.name} sold ${L.n} live ${L.kind === 'hens' ? 'hen' : SPECIAL[L.kind]}${L.n > 1 ? 's' : ''} for $${L.p * L.n} (buyer roll ${r}).`, { dice: [r] }); continue; }
      if (L.kind === 'hens') {
        const f = flock(F, L.from);
        const back = f ? Math.min(L.n, Math.max(0, flockCap(f) - f.n)) : 0;
        if (f) f.n += back;
        ev(st, 'unsold', F.id, `${F.name}: nobody bought ${L.n} hens (roll ${r}). ${back ? back + ' came home' : ''}${back < L.n ? `${back ? ', ' : ''}${L.n - back} had nowhere to go and were lost` : ''}.`, { dice: [r], warn: F.id === 0 });
      } else {
        const home = F.flocks.find(f => !f.meat && !f[L.kind]);
        if (home) { home[L.kind] = 1; ev(st, 'unsold', F.id, `${F.name}: nobody bought the ${SPECIAL[L.kind]} (roll ${r}). It came home to the ${home.name} flock.`, { dice: [r], warn: F.id === 0 }); }
        else { F.stats.lost += L.n; ev(st, 'unsold', F.id, `${F.name}: nobody bought the ${SPECIAL[L.kind]} (roll ${r}), and no flock had a place for it. It is gone.`, { dice: [r], warn: F.id === 0 }); }
      }
    }
    M.listings = [];
    // spare birds nobody placed, sold or processed are removed for nothing
    for (const F of st.farms) {
      const sp = spareTotal(F);
      if (sp) { ev(st, 'spare', F.id, `${F.name}: ${sp} spare bird${sp > 1 ? 's were' : ' was'} never placed, sold or processed, and had to go for nothing.`, { warn: F.id === 0 }); F.stats.lost += sp; F.spare = { rooster: 0, mother: 0, broody: 0 }; }
    }
    // eggs from last season spoil; this season's are gathered
    for (const F of st.farms) {
      const old = eggTotal(F);
      if (old) ev(st, 'spoil', F.id, `${F.name}: ${old} unsold eggs from last season spoiled.`, { warn: F.id === 0 && old >= 12, quiet: old < 12 });
      F.eggs = [];
      const snake = st.ev.some(e => e.t === st.t && e.k === 'pred' && e.pred === 'snake' && e.f === F.id);
      let total = 0;
      for (const f of F.flocks) {
        if (f.meat || f.age < 2 || f.age >= 13 || f.n <= 0) continue;
        const p = pen(F, f.pen);
        let e = 0; for (let i = 0; i < f.n; i++) e += 2 * d6(st);
        if (s === 3) {
          if (p && p.imp.lights) { e = Math.floor(e * 3 / 4); addToken(f, 'lights'); }
          else e = Math.floor(e / 2);
        }
        if (f.age >= 9) e = Math.floor(e / 2);
        for (let i = 0; i < f.danger.length; i++) e = Math.floor(e / 2);
        if (p && p.imp.water) e = Math.floor(e * (p.imp.water >= 2 ? 1.25 : 1.1));
        if (snake && e > 0) { const r = d6(st); const lost = Math.round(e / 2 * r / 6); e -= lost; }
        const prem = F.feed === 'organic' ? 'organic' : F.feed === 'crops' && p && p.kind === 'pasture' ? 'free' : '';
        addEggs(F, e, f.rooster > 0, prem);
        total += e;
      }
      F.stats.eggs += total;
      ev(st, 'lay', F.id, `${F.name} gathered ${total} eggs.`, { quiet: F.id !== 0, eggs: total });
    }
    // danger tokens: a flock that lost nothing and never rolled to survive drops one
    for (const F of st.farms) for (const f of F.flocks) if (!f.lost && !f.rolled && f.danger.length) f.danger.shift();
    // prices follow supply and demand
    M.prev = Object.assign({}, M.price);
    const open = M.contracts.filter(c => !c.done && c.until <= st.t && (c.item === 'eggs' || c.item === 'organic' || c.item === 'free'));
    const filled = M.contracts.filter(c => c.done && (c.item === 'eggs' || c.item === 'organic' || c.item === 'free')).length;
    if (!open.length && filled) moveP(st, 'egg', 1); else if (open.length >= 2) moveP(st, 'egg', -1);
    if (M.spot > 12 * st.farms.length) moveP(st, 'egg', -1);
    const fOpen = M.contracts.filter(c => !c.done && c.until <= st.t && c.item === 'fert').length;
    if (M.fmStart && M.fm === 0) moveP(st, 'fert', 1); else if (fOpen || (M.fmStart && M.fm > M.fmStart / 2)) moveP(st, 'fert', -1);
    if (M.hatchStart) {
      if (M.hatch.sr === 0) moveP(st, 'chick', 1); else if (M.hatch.sr > M.hatchStart * 0.3) moveP(st, 'chick', -1);
      if (M.hatch.pullet === 0) moveP(st, 'pullet', 1); else if (M.hatch.pullet > M.hatchStart * 0.2) moveP(st, 'pullet', -1);
    }
    const mOpen = M.contracts.filter(c => !c.done && c.until <= st.t && c.item === 'meat').length;
    if (mOpen) moveP(st, 'meat', -1); else if (M.contracts.some(c => c.done && c.item === 'meat')) moveP(st, 'meat', 1);
    // the county fair
    const fr = st.fairs.find(f => f.t === st.t && !f.done);
    if (fr) judgeFair(st, fr);
    st.t++;
    if (st.t >= st.end) { finish(st); return; }
    dawn(st, false);
  }

  function catScore(st, F, c) {
    const fl = F.flocks.filter(f => !f.meat);
    if (c === 'oldest') return fl.reduce((m, f) => Math.max(m, f.age), 0);
    if (c === 'chicks') return F.flocks.filter(young).reduce((s, f) => s + birds(f), 0) + (F.brood ? F.brood.n + F.brood.mother + F.brood.broody : 0);
    if (c === 'safest') return -F.stats.lostSince;
    if (c === 'most') return totalBirds(F);
    if (c === 'fert') return F.eggs.filter(l => l.fert).reduce((s, l) => s + l.n, 0);
    if (c === 'roosters') return F.flocks.reduce((s, f) => s + f.rooster, 0) + F.spare.rooster;
    if (c === 'oldpet') return fl.filter(f => f.age >= 13).reduce((m, f) => Math.max(m, f.age), 0);
    if (c === 'pets') return fl.filter(f => f.age >= 13).reduce((s, f) => s + birds(f), 0);
    return 0;
  }
  // a category only counts when someone actually has some (no ribbons for "most pets" when nobody has pets)
  function placings(st, c) {
    const rows = st.farms.map(F => ({ f: F.id, v: catScore(st, F, c) }));
    const vals = [...new Set(rows.map(r => r.v))].sort((a, b) => b - a);
    const out = [];
    for (const r of rows) {
      const place = vals.indexOf(r.v);
      const has = c === 'safest' ? true : r.v > 0;
      if (place < Math.min(PRIZE.length, st.farms.length - 1) && has) out.push({ f: r.f, place, v: r.v });
    }
    return out;
  }
  function judgeFair(st, fr) {
    fr.done = true; fr.results = [];
    for (const c of fr.pub.concat(fr.hid)) {
      const pl = placings(st, c);
      for (const r of pl) {
        const F = farm(st, r.f), amt = PRIZE[r.place];
        money(F, amt, 'prizes');
        F.ribbons.push({ c, place: r.place, t: st.t });
      }
      fr.results.push({ c, pl, secret: fr.hid.indexOf(c) >= 0 });
    }
    for (const F of st.farms) F.stats.lostSince = 0;
    const mine = st.farms[0].ribbons.filter(r => r.t === st.t);
    ev(st, 'fair', null, `County fair! Secret categories: ${fr.hid.map(c => CATS[c].n).join(', ')}. ${st.farms[0].name} won ${mine.length} ribbon${mine.length === 1 ? '' : 's'}.`, { big: true, fair: st.fairs.indexOf(fr) });
  }
  // the end: cash plus what the birds, eggs and meat would fetch today
  function worth(st, F) {
    const M = st.market.price;
    let v = F.cash + F.meat * M.meat + Math.floor(eggTotal(F) / 12) * M.egg;
    for (const f of F.flocks) v += f.n * (f.age >= 13 ? 1 : f.meat ? M.meat : Math.round(M.hen / 2)) + f.rooster * M.meat + f.mother * Math.round(M.mother / 2) + f.broody * Math.round(M.broody / 2);
    if (F.brood) v += F.brood.n * M.chick;
    return v;
  }
  function finish(st) {
    st.over = true; st.phase = 'over';
    const rows = st.farms.map(F => ({ f: F.id, score: worth(st, F), ribbons: F.ribbons.length, blue: F.ribbons.filter(r => r.place === 0).length }));
    rows.sort((a, b) => b.score - a.score || b.blue - a.blue || a.f - b.f);
    st.final = rows;
    ev(st, 'over', null, `Final: ${rows.map(r => `${farm(st, r.f).name} $${r.score}`).join(', ')}.`, { big: true });
  }

  // ---------- the player's actions in the market phase ----------
  const actor = st => st.over ? null : st.order[st.turn];
  function check(st, pid, a) {
    if (st.over) return 'The game is over.';
    if (pid !== actor(st)) return 'It is not this farm\'s turn.';
    if (!a || typeof a !== 'object') return 'No action.';
    const F = farm(st, pid), M = st.market;
    const money = c => F.cash >= c ? null : `You need $${c} (you have $${F.cash}).`;
    const posInt = (x, max) => Number.isInteger(x) && x > 0 && x <= max;
    switch (a.t) {
      case 'end': return null;
      case 'build': {
        const b = BUILD[a.what]; if (!b) return 'Nothing like that to build.';
        if ((a.what === 'pasture' || a.what === 'meatcoop') && F.pens.some(p => p.kind === (a.what === 'pasture' ? 'pasture' : 'meat'))) return `You already have a ${b.n.toLowerCase()}.`;
        if (a.what === 'trainer' && F.trainer) return 'You already have chick training.';
        if (a.what === 'incubator' && F.incubator) return 'You already have an incubator.';
        if (a.what === 'coop' && F.pens.filter(p => p.kind === 'coop').length >= 6) return 'Six coops is the most a farm can hold.';
        return money(b.p);
      }
      case 'ext': { const p = pen(F, a.pen); if (!p || p.kind !== 'coop') return 'Pick a coop.'; if (p.ext) return 'That coop already has an extension.'; return money(EXT_COST); }
      case 'imp': {
        const p = pen(F, a.pen), I = IMP[a.k]; if (!p || !I) return 'Pick a pen and an improvement.';
        if (I.on.indexOf(p.kind) < 0) return `A ${p.kind === 'pasture' ? 'pasture' : 'coop'} can't take that.`;
        const lv = a.lv || 1; if (lv < 1 || lv > I.p.length) return 'No such level.';
        if (a.k === 'trap') { if (p.imp.trap >= 2) return 'Two traps is the most per pen.'; }
        else if (p.imp[a.k] >= lv) return `It already has ${I.n[p.imp[a.k] - 1].toLowerCase()}.`;
        return money(I.p[lv - 1]);
      }
      case 'feed': return FEED[a.plan] ? (F.feed === a.plan ? 'That is already your feed.' : null) : 'No such feed.';
      case 'chicks': {
        const src = a.src, n = a.n;
        if (!posInt(n, 40)) return 'Pick how many.';
        const left = src === 'store' ? M.store : src === 'sr' ? M.hatch.sr : src === 'pullet' ? M.hatch.pullet : -1;
        if (left < 0) return 'No such seller.';
        if (left < n) return left ? `Only ${left} left there this season.` : 'Sold out this season.';
        const cost = n * (src === 'pullet' ? price(st, 'pullet') : price(st, 'chick'));
        return whereChicks(F, a.dest, n, src === 'pullet') || money(cost);
      }
      case 'fert': {
        if (!posInt(a.n, 24)) return 'Pick how many.';
        if (M.fm < a.n) return M.fm ? `Only ${M.fm} fertilized eggs at the farmers market.` : 'No fertilized eggs for sale this season.';
        return whereEggs(F, a.dest, a.n) || money(a.n * Math.ceil(price(st, 'fert') / 12 * 1.5));
      }
      case 'hatch': {
        if (!posInt(a.n, 24)) return 'Pick how many.';
        if (F.eggs.filter(l => l.fert).reduce((s, l) => s + l.n, 0) < a.n) return 'You don\'t have that many fertilized eggs.';
        return whereEggs(F, a.dest, a.n);
      }
      case 'offer': {
        const o = M.offers.find(x => x.id === a.id); if (!o) return 'That offer is gone.';
        if (o.kind === 'hens') { const why = wherePen(F, a.dest, false); if (why) return why; }
        return money(o.p * o.n);
      }
      case 'listing': {
        const L = M.listings.find(x => x.id === a.id); if (!L) return 'That sale is gone.';
        if (L.f === pid) return 'That is your own sale.';
        if (L.kind === 'hens') { const why = wherePen(F, a.dest, false); if (why) return why; }
        return money(L.p * L.n);
      }
      case 'place': {
        const f = flock(F, a.flock), k = a.kind;
        if (!SPECIAL[k]) return 'Pick a bird.';
        if (!F.spare[k]) return `No spare ${SPECIAL[k]}.`;
        if (!f) return 'Pick a flock.';
        if (f.meat) return 'Special birds can\'t go in with meat chickens.';
        if (f[k]) return `The ${f.name} flock already has a ${SPECIAL[k]}.`;
        return null;
      }
      case 'unplace': { const f = flock(F, a.flock); if (!f || !SPECIAL[a.kind] || !f[a.kind]) return 'That flock has no such bird.'; if (birds(f) <= 1) return 'It is the last bird in the flock.'; return null; }
      case 'merge': {
        const A = flock(F, a.from), B = flock(F, a.to);
        if (!A || !B || A === B) return 'Pick two different flocks.';
        if (A.meat !== B.meat) return 'Meat flocks only merge with meat flocks.';
        return null;
      }
      case 'move': {
        const f = flock(F, a.flock), p = pen(F, a.pen);
        if (!f || !p) return 'Pick a flock and a place.';
        if (f.pen === p.id) return 'It is already there.';
        if ((p.kind === 'meat') !== f.meat) return f.meat ? 'Meat flocks stay in the meat coop.' : 'Only meat flocks go in the meat coop.';
        if (penRoom(F, p) <= 0) return 'No room there.';
        return null;
      }
      case 'train': {
        const b = F.brood; if (!b) return 'The brooder is empty.';
        if (a.k === 'sex') return b.sexed ? 'Already sexed.' : money(b.n);
        if (a.k === 'vacc') return b.vacc ? 'Already vaccinated.' : money(b.n);
        if (a.k === 'dev') { if (b.dev) return 'This brood has already been trained.'; if (b.n < 2) return 'Too few chicks to train.'; if (a.want && !SPECIAL[a.want]) return 'Pick mother or broody.'; return money(a.want ? 10 : 5); }
        return 'No such training.';
      }
      case 'grad': {
        const b = F.brood; if (!b) return 'The brooder is empty.';
        if (b.age < 1) return 'Chicks stay in training at least one season.';
        if (a.to != null) { const f = flock(F, a.to); if (!f) return 'Pick a flock.'; if (f.meat && (b.mother || b.broody)) return 'Specials can\'t join a meat flock.'; return null; }
        return wherePen(F, a.pen, !!a.meat);
      }
      case 'contract': {
        const c = M.contracts.find(x => x.id === a.id); if (!c || c.done) return 'That order is gone.';
        if (c.item === 'meat') return F.meat >= c.q ? null : `Needs ${c.q} processed birds (you have ${F.meat}).`;
        if (c.item === 'roosters') return F.spare.rooster >= c.q ? null : `Needs ${c.q} spare roosters (you have ${F.spare.rooster}).`;
        const have = eggsFor(F, c.item);
        return have >= c.q * 12 ? null : `Needs ${c.q} dozen ${c.item === 'eggs' ? '' : c.item === 'fert' ? 'fertilized ' : c.item === 'free' ? 'free-range ' : 'organic '}eggs (you have ${Math.floor(have / 12)} dozen).`;
      }
      case 'sellEggs': {
        if (!posInt(a.dz, 200)) return 'Pick how many dozen.';
        const L = F.eggs.find(l => l.fert === !!a.fert && l.prem === (a.prem || ''));
        return L && L.n >= a.dz * 12 ? null : 'Not that many of those eggs.';
      }
      case 'sellMeat': return posInt(a.n, 999) && F.meat >= a.n ? null : 'Not that many processed birds.';
      case 'spare': {
        if (!SPECIAL[a.kind] || !F.spare[a.kind]) return 'No spare bird like that.';
        if (a.how !== 'live' && a.how !== 'process') return 'Sell live or process?';
        return null;
      }
      case 'hens': {
        const f = flock(F, a.flock); if (!f) return 'Pick a flock.';
        if (!posInt(a.n, f.n)) return `Pick 1 to ${f.n}.`;
        if (a.how !== 'live' && a.how !== 'process') return 'Sell live or process?';
        if (a.how === 'live' && f.meat) return 'Meat chickens are processed, not sold live.';
        return null;
      }
      default: return 'Unknown action.';
    }
  }
  function wherePen(F, penId, meat) {
    const p = pen(F, penId); if (!p) return 'Pick where they go.';
    if ((p.kind === 'meat') !== !!meat) return meat ? 'Meat flocks go in the meat coop.' : 'Only meat flocks go in the meat coop.';
    if (penRoom(F, p) <= 0) return `No room in the ${penLabel(F, p)}.`;
    return null;
  }
  function whereChicks(F, dest, n, sexed) {
    if (dest === 'brood') { if (!F.trainer) return 'You have no chick training.'; if ((F.brood ? F.brood.n : 0) + n > BROOD_MAX) return `The brooder holds ${BROOD_MAX} chicks.`; return null; }
    if (dest && dest.flock != null) { return 'Chicks start their own flock or go to the brooder.'; }
    if (!dest) return 'Pick where they go.';
    const p = pen(F, dest.pen); if (!p) return 'Pick where they go.';
    if (p.kind === 'meat' && n > 20) return 'A meat flock holds 20.';
    return wherePen(F, dest.pen, p.kind === 'meat');
  }
  function whereEggs(F, dest, n) {
    if (dest === 'inc') { if (!F.incubator) return 'You have no incubator.'; if ((F.inc ? F.inc.n : 0) + n > INC_MAX) return `The incubator holds ${INC_MAX} eggs.`; return null; }
    const f = dest && flock(F, dest.flock);
    if (!f || !f.broody) return 'Pick the incubator or a broody hen.';
    if (f.sitting + n > BROODY_MAX) return `A broody hen sits on at most ${BROODY_MAX} eggs.`;
    return null;
  }

  function apply(st0, pid, a) {
    const why = check(st0, pid, a);
    if (why) throw new Error('Not allowed: ' + why + ' ' + JSON.stringify(a));
    const st = clone(st0), F = farm(st, pid), M = st.market;
    const me = F.name;
    st.acts++;
    switch (a.t) {
      case 'end': {
        ev(st, 'end', pid, `${me} finished the season's work.`, { quiet: pid === 0 });
        st.turn++; st.acts = 0;
        if (st.turn >= st.order.length) dusk(st);
        break;
      }
      case 'build': {
        const b = BUILD[a.what]; money(F, -b.p, 'build');
        if (a.what === 'trainer') F.trainer = true;
        else if (a.what === 'incubator') F.incubator = true;
        else F.pens.push(newPen(st, a.what === 'pasture' ? 'pasture' : a.what === 'meatcoop' ? 'meat' : 'coop'));
        ev(st, 'build', pid, `${me} built ${/^[aeiou]/i.test(b.n) ? 'an' : 'a'} ${b.n.toLowerCase()} ($${b.p}).`);
        break;
      }
      case 'ext': { const p = pen(F, a.pen); p.ext = true; money(F, -EXT_COST, 'build'); ev(st, 'build', pid, `${me} added an extension to the ${penLabel(F, p)} ($${EXT_COST}): room for 3 flocks.`); break; }
      case 'imp': {
        const p = pen(F, a.pen), I = IMP[a.k], lv = a.lv || 1, c = I.p[lv - 1];
        money(F, -c, 'imp');
        if (a.k === 'trap') p.imp.trap++; else p.imp[a.k] = lv;
        ev(st, 'imp', pid, `${me}: ${I.n[lv - 1].toLowerCase()} for the ${penLabel(F, p)} ($${c}).`);
        break;
      }
      case 'feed': F.feed = a.plan; ev(st, 'feed', pid, `${me} switched to ${FEED[a.plan].n.toLowerCase()} feed.`); break;
      case 'chicks': {
        const pullet = a.src === 'pullet', cost = a.n * price(st, pullet ? 'pullet' : 'chick');
        money(F, -cost, 'stock'); F.stats.bought += a.n;
        if (a.src === 'store') M.store -= a.n; else M.hatch[a.src] -= a.n;
        const from = a.src === 'store' ? 'the feed store' : 'the hatchery';
        if (a.dest === 'brood') {
          if (F.brood) { F.brood.n += a.n; F.brood.sexed = F.brood.sexed && pullet; F.brood.vacc = false; }
          else F.brood = { n: a.n, age: 0, sexed: pullet, vacc: false, dev: false, mother: 0, broody: 0 };
          ev(st, 'buy', pid, `${me} bought ${a.n} ${pullet ? 'pullet' : 'straight-run'} chicks from ${from} for the brooder ($${cost}).`);
        } else {
          const p = pen(F, a.dest.pen);
          const f = newFlock(st, F, { pen: p.id, n: a.n, sexed: pullet, meat: p.kind === 'meat' });
          ev(st, 'buy', pid, `${me} bought ${a.n} ${pullet ? 'pullet' : 'straight-run'} chicks from ${from}: the new ${f.name} ${f.meat ? 'meat ' : ''}flock ($${cost}).`);
        }
        break;
      }
      case 'fert': case 'hatch': {
        if (a.t === 'fert') { const c = a.n * Math.ceil(price(st, 'fert') / 12 * 1.5); money(F, -c, 'stock'); M.fm -= a.n; ev(st, 'buy', pid, `${me} bought ${a.n} fertilized eggs at the farmers market ($${c}).`); }
        else takeEggs(st, F, a.n, l => l.fert);
        if (a.dest === 'inc') { F.inc = { n: (F.inc ? F.inc.n : 0) + a.n }; ev(st, 'hatch', pid, `${me} put ${a.n} eggs in the incubator. They hatch next season.`); }
        else { const f = flock(F, a.dest.flock); f.sitting += a.n; ev(st, 'hatch', pid, `${me}: the ${f.name} broody hen is sitting on ${f.sitting} eggs.`); }
        break;
      }
      case 'offer': case 'listing': {
        const list = a.t === 'offer' ? M.offers : M.listings, o = list.find(x => x.id === a.id), cost = o.p * o.n;
        money(F, -cost, 'stock'); list.splice(list.indexOf(o), 1); F.stats.bought += o.n;
        if (a.t === 'listing') { const S = farm(st, o.f); money(S, cost, 'birds'); S.stats.sold += o.n; }
        const seller = a.t === 'offer' ? 'a private seller' : farm(st, o.f).name;
        if (o.kind === 'hens') {
          const f = newFlock(st, F, { pen: a.dest, n: o.n, age: o.age || 2, sexed: true, vacc: false });
          ev(st, 'buy', pid, `${me} bought ${o.n} laying hens from ${seller} ($${cost}): the new ${f.name} flock.`);
        } else { F.spare[o.kind] += o.n; ev(st, 'buy', pid, `${me} bought a ${SPECIAL[o.kind]} from ${seller} ($${cost}). It waits in the spare pen for a flock.`); }
        break;
      }
      case 'place': {
        const f = flock(F, a.flock), k = a.kind;
        F.spare[k]--; f[k] = 1;
        let txt = `${me} put a ${SPECIAL[k]} in with the ${f.name} flock`;
        if (k !== 'mother' && f.n > 0) {
          const r = d6(st), loss = Math.floor(r / 2), d = kill(st, F, f, Math.min(loss, f.n), 'special');
          f.rolled = true;
          txt += `: rolled ${r}, ${d ? d + ' hens lost in the pecking-order fight' : 'everyone settled in'}`;
          ev(st, 'place', pid, txt + '.', { dice: [r] });
        } else ev(st, 'place', pid, txt + (k === 'mother' ? ': mother hens settle in with no roll.' : '.'));
        break;
      }
      case 'unplace': { const f = flock(F, a.flock); f[a.kind] = 0; F.spare[a.kind]++; ev(st, 'place', pid, `${me} took the ${SPECIAL[a.kind]} out of the ${f.name} flock.`); break; }
      case 'merge': {
        const A = flock(F, a.from), B = flock(F, a.to);
        const free = A.mother || B.mother;
        let txt = `${me} merged ${A.name} into ${B.name}`, lost = 0, dice = null;
        B.age = Math.max(A.age, B.age); B.n += A.n; B.vacc = A.vacc && B.vacc; B.sexed = A.sexed && B.sexed;
        B.sitting += A.sitting;
        for (const k of ['rooster', 'mother', 'broody']) if (A[k]) { if (B[k]) F.spare[k]++; else B[k] = 1; }
        for (const d of A.danger) addToken(B, d);
        F.flocks.splice(F.flocks.indexOf(A), 1);
        if (!free) { const r = d6(st); dice = [r]; B.rolled = true; lost = kill(st, F, B, Math.min(B.n, r - 1), 'merge'); txt += `: rolled ${r}, ${lost ? lost + ' lost while they sorted out the pecking order' : 'nobody lost'}`; }
        else txt += ': the mother hen kept the peace (no roll)';
        ev(st, 'merge', pid, txt + '.', { dice });
        break;
      }
      case 'move': { const f = flock(F, a.flock), p = pen(F, a.pen); f.pen = p.id; ev(st, 'move', pid, `${me} moved ${f.name} to the ${penLabel(F, p)}.`); break; }
      case 'train': {
        const b = F.brood;
        if (a.k === 'sex') {
          money(F, -b.n, 'train'); let r = 0; for (let i = 0; i < b.n; i++) if (rnd(st) < 0.5) r++;
          b.n -= r; b.sexed = true; F.spare.rooster += r;
          ev(st, 'train', pid, `${me} had the chicks sexed: ${r} cockerel${r === 1 ? '' : 's'} went to the spare pen to sell or process.`);
        } else if (a.k === 'vacc') { money(F, -b.n, 'train'); b.vacc = true; ev(st, 'train', pid, `${me} vaccinated ${b.n} chicks.`); }
        else {
          money(F, -(a.want ? 10 : 5), 'train'); b.dev = true;
          const r = d6(st);
          let got = null;
          if (a.want) { if (r >= 4) got = a.want; }
          else if (r >= 5) got = r === 6 ? 'mother' : 'broody';
          if (got) { b[got]++; b.n--; }
          ev(st, 'train', pid, `${me} trained the brood${a.want ? ' with special feed' : ''}: rolled ${r}, ${got ? 'a ' + SPECIAL[got] + ' developed' : 'no special bird this time'}.`, { dice: [r] });
        }
        break;
      }
      case 'grad': {
        const b = F.brood; F.brood = null;
        graduateTo(st, F, b, a);
        break;
      }
      case 'contract': {
        const c = M.contracts.find(x => x.id === a.id), pay = c.q * c.p;
        if (c.item === 'meat') F.meat -= c.q;
        else if (c.item === 'roosters') F.spare.rooster -= c.q;
        else takeEggs(st, F, c.q * 12, eggOk[c.item]);
        c.done = true; c.by = pid; money(F, pay, c.item === 'meat' || c.item === 'roosters' ? 'birds' : 'eggs');
        ev(st, 'contract', pid, `${me} filled the ${c.who.toLowerCase()}'s order: ${c.q} ${unitName(c)} for $${pay}.`);
        break;
      }
      case 'sellEggs': {
        const L = F.eggs.find(l => l.fert === !!a.fert && l.prem === (a.prem || ''));
        const pay = a.dz * spotEggPrice(st, L);
        L.n -= a.dz * 12; F.eggs = F.eggs.filter(l => l.n > 0); money(F, pay, 'eggs'); M.spot += a.dz;
        ev(st, 'sell', pid, `${me} sold ${a.dz} dozen eggs at the market for $${pay}.`);
        break;
      }
      case 'sellMeat': { const pay = a.n * price(st, 'meat'); F.meat -= a.n; money(F, pay, 'birds'); ev(st, 'sell', pid, `${me} sold ${a.n} processed birds for $${pay}.`); break; }
      case 'spare': {
        F.spare[a.kind]--;
        if (a.how === 'process') { F.meat++; ev(st, 'sell', pid, `${me} processed a spare ${SPECIAL[a.kind]}.`); }
        else { const p = Math.round(price(st, a.kind) * 0.8); M.listings.push({ id: ++M.cid, f: pid, kind: a.kind, n: 1, p }); F.listings++; ev(st, 'list', pid, `${me} put a ${SPECIAL[a.kind]} up for sale alive ($${p}).`); }
        break;
      }
      case 'hens': {
        const f = flock(F, a.flock);
        f.n -= a.n;
        if (a.how === 'process') { F.meat += a.n; ev(st, 'sell', pid, `${me} processed ${a.n} birds from ${f.name}.`); }
        else { M.listings.push({ id: ++M.cid, f: pid, kind: 'hens', n: a.n, p: f.age >= 13 ? 2 : price(st, 'hen'), from: f.id, age: f.age }); F.listings++; ev(st, 'list', pid, `${me} put ${a.n} hens from ${f.name} up for sale alive.`); }
        if (birds(f) <= 0) F.flocks.splice(F.flocks.indexOf(f), 1);
        break;
      }
    }
    // a bot (or a stuck page) can never stall the season
    if (!st.over && st.acts >= MAX_ACTS && a.t !== 'end') { st.turn++; st.acts = 0; if (st.turn >= st.order.length) dusk(st); }
    return st;
  }
  function unitName(c) { return c.item === 'meat' ? 'processed birds' : c.item === 'roosters' ? 'roosters' : 'dozen ' + (c.item === 'eggs' ? '' : c.item === 'fert' ? 'fertilized ' : c.item === 'free' ? 'free-range ' : 'organic ') + 'eggs'; }

  // the brooder empties: into a flock (rolled merge unless she has a mother hen) or a new flock in a pen
  function graduateTo(st, F, b, a) {
    const me = F.name;
    if (a.to != null) {
      const f = flock(F, a.to);
      f.n += b.n; f.age = Math.max(f.age, b.age); f.vacc = f.vacc && b.vacc; f.sexed = f.sexed && b.sexed;
      for (const k of ['mother', 'broody']) if (b[k]) { if (f[k]) F.spare[k] += b[k]; else { f[k] = 1; F.spare[k] += b[k] - 1; } }
      if (f.mother) ev(st, 'grad', F.id, `${me}: the chicks joined ${f.name}. Her mother hen took them in (no roll).`);
      else { const r = d6(st); f.rolled = true; const k = kill(st, F, f, Math.min(f.n, r - 1), 'merge'); ev(st, 'grad', F.id, `${me}: the chicks joined ${f.name}: rolled ${r}, ${k ? k + ' lost' : 'nobody lost'}.`, { dice: [r] }); }
      return;
    }
    const p = pen(F, a.pen);
    const f = newFlock(st, F, { pen: p.id, n: b.n, age: b.age, sexed: b.sexed, vacc: b.vacc, meat: !!a.meat });
    if (!a.meat) { f.mother = Math.min(1, b.mother); f.broody = Math.min(1, b.broody); F.spare.mother += Math.max(0, b.mother - 1); F.spare.broody += Math.max(0, b.broody - 1); }
    else { F.spare.mother += b.mother; F.spare.broody += b.broody; }
    ev(st, 'grad', F.id, `${me}: the chicks left training as the new ${f.name} ${a.meat ? 'meat ' : ''}flock${f.mother ? ' with their own mother hen' : ''}${f.broody ? ' and a broody hen' : ''}.`);
  }
  // forced out at 2 seasons: a pen with room, else the market
  function graduate(st, F) {
    const b = F.brood;
    const p = F.pens.find(x => x.kind !== 'meat' && penRoom(F, x) > 0);
    F.brood = null;
    if (p) { graduateTo(st, F, b, { pen: p.id }); return; }
    const sm = F.flocks.filter(f => !f.meat).sort((x, y) => x.n - y.n)[0];
    if (sm) { graduateTo(st, F, b, { to: sm.id }); return; }
    ev(st, 'grad', F.id, `${F.name}: the chicks outgrew the brooder and there was no room anywhere. They were given away.`, { warn: F.id === 0 });
  }

  // ---------- for the screen, the bots and the tests ----------
  function result(st) {
    if (!st.final) return null;
    return { order: st.final, winner: st.final[0].f };
  }
  return {
    SEASONS, BUILD, EXT_COST, IMP, IMP_KEYS, FEED, SPECIAL, PRICE, PREM, PRED, DEF, CATS, PRIZE, BROOD_MAX, INC_MAX, BROODY_MAX, MAX_TOKENS,
    newGame, apply, check, actor, result, worth, nextFair, catScore, placings, feedCost, flockCap, penCap, penRoom, penLabel, flocksIn,
    birds, stage, young, eggTotal, eggsFor, spareTotal, totalBirds, seasonName, yearOf, spotEggPrice, unitName,
    fertCost: st => Math.ceil(st.market.price.fert / 12 * 1.5)
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CM;
