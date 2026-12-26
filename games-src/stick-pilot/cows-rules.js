/* They Came for the Cows: the rules, with no screens in them (cows.js draws and flies them; tests run them in node).
 * Everybody is on the same side against the mother ships. The flying, the gun and the way bots steer come from aces-rules.js.
 * A battle is a plain object stepped 60 times a second with its own random numbers: same seed and same buttons, same battle,
 * and one saved in the middle goes on exactly the same. Numbers and reasons are in COWS.md.
 * battle({ seed, map, seats, own }) : seats = [{ id, name, bot, person, skill }]; person: somebody is really flying it, so the bots leave the moment to them.
 * step(B, inputs) : inputs[id] = { p: -1..1 nose, t: 0..1 power, fire, turn, jump }. Bots fly themselves.
 * Online, one device (B.auth) keeps the world; the others run the same step in between and take its word when it comes (pack, unpack).
 * What a pilot does to the world is a small event: emit() makes one here, apply() takes one from anywhere, once. */
(function (root) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./aces-rules.js') : root.StickAces; if (!A) return;
  const { DT, E, GUN, SKILL, STALL, cl, rnd, gauss, wrap, upright, alt, by, owns, passed } = A;
  // ---------- the numbers ----------
  const STREET = 170, HOUSES = [[-128, -80, -32, 22, 74, 124], [-140, -101, -62, -23, 20, 60, 101, 141]];        // the main street is the runway: metres either side of the middle, and where the buildings stand: six, or eight on the maps with only three cities
  const SHIP = { rx: 125, ry: 36, y: E + 212, hole: 27, mouth: 24, hearts: 3, clock: 45, least: 25, late: 15, sooner: 5, per: 4, open: 5, more: .5, hits: 10, most: 3, fire: 1.7, wreck: 2, v: 22, col: 30 };
  const LATE = 480, POOL = 4, BACK = 5, MEND = 3, WAIT = 40, CUT = 5, CATCH = 10, AMMO = 110, CEIL = 430;
  // WAIT: a person is never without a plane longer than this: the city whose gun they fire drops everything and builds them one. CUT: each saucer a ground gun brings down makes it this much sooner
  const HOOK = { x: 13, up: 26, down: 6 }, FALL = 6, LIFT = 13;       // the hook takes whoever is this near under you; how fast they float down and go up
  const SAUCER = { hp: 6, r: 9, lift: { v: 27, h: 64, cap: 2 }, shoot: { v: 27, h: 84, every: 1.5 }, chase: { v: 37, every: 1.7, far: 200, dmg: 9 } };
  const PILE = { old: 22, most: 18 }; // a saucer left alone this many seconds no longer counts, so another comes: they pile up, eighteen at most
  const AA = { every: .24, v: 230, life: 1.5, d: 2, turn: 1.5 };
  // four maps, each harder. ships: [city, when it comes, seconds on its first clock]. bots: how good your friends are; dare: how often one of them flies in when nobody else will
  const MAPS = [
    { n: 'The Farm', t: 'Lots of cows. Flat country, clear sky.', cities: [['Buttermilk', 320], ['Haybale', 940], ['Mudpie', 1560], ['Clover', 2180]], len: 2500, ships: [[2, 0, 45], [0, 0, 62]], cows: 14, land: 'farm', wind: 0, build: 185,
      first: 2, more: 48, max: 8, gap: 5.5, room: .2, mix: ['lift', 'shoot', 'lift', 'chase'], bite: 34, aim: .075, bots: 1, dare: .35 },
    { n: 'The Coast', t: 'Wind, two cities on islands, and long ways over water.', cities: [['Saltwick', 320], ['Gull Rock', 980], ['Pebble Island', 1640], ['Crabhaven', 2300]], len: 2620, ships: [[1, 0, 45], [3, 0, 62]], cows: 10, land: 'coast', wind: 5, build: 140,
      first: 2, more: 42, max: 8, gap: 5, room: .2, mix: ['lift', 'shoot', 'chase', 'lift'], bite: 34, aim: .075, bots: 1, dare: .35 },
    { n: 'The Mountains', t: 'Peaks between the cities, clouds round the ships.', cities: [['Goatfoot', 420], ['Snowbell', 1220], ['High Nap', 2020]], len: 2440, ships: [[0, 0, 45], [2, 0, 65], [1, 150, 50]], cows: 9, land: 'peaks', wind: 0, build: 90, clouds: 1,
      first: 2, more: 53, max: 7, gap: 5.4, room: .4, mix: ['lift', 'shoot', 'chase', 'lift', 'shoot'], bite: 23, aim: .085, bots: 1, dare: .5 },
    { n: 'The Big City', t: 'Night. Towers to fly between, searchlights, saucers in packs.', cities: [['Uptown', 420], ['Midtown', 1280], ['Downtown', 2140]], len: 2560, ships: [[1, 0, 55], [0, 0, 80], [2, 200, 55]], cows: 7, land: 'city', wind: 0, build: 110, night: 1, pack: 3,
      towers: [[765, 34, 92], [850, 30, 134], [935, 36, 80], [1625, 36, 98], [1710, 30, 140], [1795, 34, 84]], first: 3, more: 80, max: 6, gap: 6.2, room: .24, mix: ['lift', 'shoot', 'chase', 'lift', 'shoot', 'lift'], bite: 13, aim: .07, bots: 1, dare: .7 }];

  // ---------- the country ----------
  const mapOf = B => MAPS[B.map];
  function ground(B, x) {
    const M = mapOf(B); let d = 1e9; for (const c of M.cities) d = Math.min(d, Math.abs(x - c[1]));
    if (M.land === 'coast') return E - 20 * cl((d - 205) / 40, 0, 1);
    if (M.land === 'peaks') { const k = cl((d - 300) / 60, 0, 1), e = 1 - cl(Math.abs(d - 400) / 105, 0, 1); return E + k * 6 * Math.sin(x / 31) + 100 * e; }
    const k = cl((d - 190) / 90, 0, 1); return M.land === 'city' ? E + k * 3 : E + k * (9 * Math.sin(x / 170) + 5 * Math.sin(x / 61 + 1) + 6); }
  const TOPS = [], top = (B, x) => { // the same, with room for a pair of wings, every ten metres: what the bots look at
    let l = TOPS[B.map]; if (!l) { l = TOPS[B.map] = []; for (let i = -40; i < 320; i++) l.push(Math.max(solid(B, i * 10, 14), solid(B, i * 10 + 5, 14))); } return l[Math.max(0, Math.min(l.length - 1, Math.round(x / 10) + 40))]; };
  const wet = (B, x) => mapOf(B).land === 'coast' && ground(B, x) < 8;
  const solid = (B, x, m = 0) => { let g = ground(B, x); for (const t of mapOf(B).towers || []) if (Math.abs(x - t[0]) < t[1] / 2 + m) g = Math.max(g, E + t[2]); return g; }; // the ground, or the roof of a tower
  const wind = B => { const w = mapOf(B).wind; return w ? w * Math.sin(B.t / 19) : 0; };
  const alive = c => c.b.some(b => b.hp > 0), cities = B => B.cities.filter(alive), left = c => c.b.filter(b => b.hp > 0).length;
  const buildTime = B => mapOf(B).build, room = B => 1 + mapOf(B).room * Math.max(0, B.planes.filter(p => p.person).length - 1) / 5; // the more people play, the slower saucers come and the less they burn: a person who is learning needs more room than a bot who can fly
  const nearestCity = (B, x) => { let r = null, d = 1e9; for (const c of B.cities) if (alive(c) && Math.abs(c.x - x) < d) { d = Math.abs(c.x - x); r = c; } return r; };
  const afloat = s => s.hearts > 0, up = s => afloat(s) && s.st !== 'come';
  const full = (B, s) => (B.t >= LATE ? SHIP.late : Math.max(SHIP.least, SHIP.clock - SHIP.sooner * Math.floor(s.fuel / SHIP.per))); // cows aboard make the next clock shorter
  const until = s => (s.st === 'open' ? 0 : s.st === 'wait' ? s.clock : 99), open = s => s.st === 'open', shuts = s => SHIP.open + s.more - s.ot;

  function battle(o) {
    const M = MAPS[o.map || 0], B = { cows: 1, map: o.map || 0, t: 0, rng: (o.seed >>> 0) || 1, own: o.own ? new Set(o.own) : null, auth: true, me: o.me || 'x', n: 0, seen: {}, out: [], news: [], ids: 0, pool: POOL, caught: 0, given: {}, since: {}, planes: [], shots: [], bolts: [], drones: [], saucers: [], beasts: [], nextUp: 3, breed: 10, sent: 0, over: false, win: null, endT: 0, log: [], tally: {},
      cities: M.cities.map(([n, x], i) => ({ i, n, x, bar: M.build * i / M.cities.length, dead: 0, b: HOUSES[M.cities.length < 4 ? 1 : 0].map(d => ({ x: x + d, hp: 100 })) })),
      ships: M.ships.map(([c, at, clock], i) => ({ i, c, at, x: M.cities[c][1], y: SHIP.y + 330, hearts: SHIP.hearts, st: 'come', clock, ot: 0, more: 0, held: 0, w: 0, fuel: 0, ft: 0, dare: 0 })) };
    for (const s of o.seats) { const i = B.planes.length, p = { id: s.id, name: s.name, side: 0, kind: s.kind || 0, bot: !!s.bot, person: !!s.person, skill: s.skill == null ? M.bots : s.skill, slot: i, load: 'gun', n: 0, film: [], lives: 0, top: false, z: 0, vz: 0 }; B.planes.push(p); B.tally[p.id] = { saucers: 0, people: 0, cows: 0, rams: 0, lost: 0, shots: 0, held: 0 }; B.given[p.id] = 0; ready(B, p, B.cities[(M.ships[0][0] + i) % B.cities.length], i >= B.cities.length); } // the first seat starts right under the first ship
    for (let i = 0; i < M.cows; i++) born(B, 'cow'); for (const c of B.cities) for (let i = 0; i < 3; i++) born(B, 'man', c);
    return B; }
  function ready(B, p, c, second) { // a plane on a main street, facing the middle of the map
    const w = c.x < mapOf(B).len / 2 ? 1 : -1; Object.assign(p, { st: 'field', city: c.i, x: c.x - w * (second ? 78 : 130), y: E, gy: E, a: w > 0 ? 0 : Math.PI, up: w, v: 0, w: 0, thr: 0, turn: 0, turnK: 1, hp: A.PLANES[p.kind].hp, ammo: AMMO, heat: 0, jam: 0, cd: 0, burn: 0, ready: 0, full: true, landed: 0, alive: true, cause: '', how: '', hero: 0, ai: null, hooked: null }); }
  function born(B, k, c) { // cows live on the fields between the cities, people in the streets
    const M = mapOf(B); let x; if (k === 'man') { c = c || cities(B)[Math.floor(rnd(B) * cities(B).length)]; if (!c) return; x = c.x + (rnd(B) - .5) * 300; } else { const q = M.cities[Math.floor(rnd(B) * M.cities.length)]; const s = rnd(B) < .5 ? -1 : 1; x = q[1] + s * (M.land === 'coast' ? 178 + rnd(B) * 24 : 185 + rnd(B) * 100); }
    B.beasts.push({ i: ++B.ids, k, st: 'walk', x, y: ground(B, x), d: rnd(B) < .5 ? -1 : 1 }); }

  // ---------- events ----------
  const say = (B, k, o) => { if (B.auth) B.news.push(Object.assign({ k, t: Math.round(B.t * 10) / 10 }, o)); };
  function emit(B, e) { e.id = B.me + ++B.n; e.t = Math.round(B.t * 100) / 100; B.out.push(e); apply(B, e); return e; }
  function apply(B, e) {
    if (B.seen[e.id]) return; B.seen[e.id] = 1; effect(B, e); }
  function effect(B, e) {
    const T = B.tally[e.by] || {};
    if (e.k === 'zap') { const s = B.saucers.find(q => q.i === e.i); if (!s || s.hp <= 0) return; s.hp -= e.d; s.spark = B.t; if (s.hp <= 0) { if (T.saucers != null) T.saucers++; s.died = B.t; spill(B, s); say(B, 'saucer', { by: e.by, c: s.k, cut: e.g ? CUT : 0 }); if (e.g) { const c = soonest(B)[0]; if (c) c.bar += CUT; if (B.since[e.by] > 0) B.since[e.by] += CUT; } } }
    else if (e.k === 'held') { const s = B.ships[e.s]; if (s.w !== e.w || !open(s)) return; s.held++; if (T.held != null) T.held++; s.more = Math.min(SHIP.most, Math.floor(s.held / SHIP.hits) * SHIP.more); }
    else if (e.k === 'ram') { const s = B.ships[e.s]; if (T.lost != null && e.jump) T.jumps = (T.jumps || 0) + 1; if (!afloat(s) || s.w !== e.w || s.took === e.w) return; s.took = e.w; s.shy = 0; s.hearts--; if (T.rams != null) T.rams++; s.jolt = B.t; s.st = 'hurt'; s.ft = 0; s.clock = full(B, s); B.log.push({ t: B.t, k: 'heart', s: s.i, by: e.by, left: s.hearts });
      say(B, 'heart', { by: e.by, s: s.i, n: s.hearts, jump: e.jump }); if (!s.hearts) { s.st = 'fall'; say(B, 'shipDown', { by: e.by, s: s.i }); B.log.push({ t: B.t, k: 'shipDown', s: s.i, by: e.by }); for (const q of B.ships) if (q.st === 'come' && q.at > B.t + 8 && !B.ships.some(z => z !== q && up(z))) q.at = B.t + 8; } }
    else if (e.k === 'catch') { const i = B.beasts.findIndex(q => q.i === e.i); if (i < 0) return; const c = B.beasts[i]; B.beasts.splice(i, 1); if (T.cows != null) T[c.k === 'cow' ? 'cows' : 'people']++; say(B, 'catch', { by: e.by, c: c.k }); saved(B, c.k === 'cow' ? 2 : 1, e.by); }
    else if (e.k === 'safe') { say(B, 'safe', { by: e.by }); saved(B, 1, e.by); }
    else if (e.k === 'down') { const t = B.tally[e.who]; if (t) t.lost++; B.log.push({ t: B.t, k: 'plane', who: e.who, how: e.how }); if (e.how !== 'ram' && e.how !== 'jump') say(B, 'down', { who: e.who, how: e.how }); }
    else if (e.k === 'bail') { if (!B.drones.some(d => d.by === e.by)) B.drones.push({ by: e.by, x: e.x, y: e.y, a: e.a, v: e.v, t: 0 }); } }
  function saved(B, n, who) { const was = Math.floor(B.caught / CATCH); B.caught += n; if (Math.floor(B.caught / CATCH) > was) { B.pool++; say(B, 'earned', { by: who }); } }
  function spill(B, s) { // whoever was aboard, or on the way up, floats down
    s.load.forEach((q, j) => B.beasts.push({ i: q.i, k: q.k, st: 'chute', x: s.x + (j ? 14 : -10), y: s.y - 4 - j * 6, d: 1 })); s.load = []; for (const c of B.beasts) if (c.st === 'up' && c.by === s.i) { c.st = 'chute'; c.by = 0; } }

  // ---------- one plane, one step ----------
  function lose(B, p, how) { // this plane is gone. how: 'shot', 'ground', 'over', 'fast', 'steep', 'water', 'tower', 'hull', 'beam', 'ram', 'jump'
    p.how = how; p.hp = 0; p.lostT = B.t; p.top = false; p.burn = 0; p.alive = how === 'jump'; p.hero = how === 'ram' ? 1 : 0; p.st = how === 'shot' || how === 'beam' ? 'burn' : how === 'jump' ? 'chute' : 'gone'; p.v = p.st === 'gone' ? 0 : p.v;
    p.cause = { shot: 'was shot down by a saucer', water: 'went swimming with the engine on', tower: 'flew into a tower', hull: 'hit a mother ship with the door shut', beam: 'stood in the beam', ram: 'flew into the belly of a mother ship and stayed in', over: 'landed upside down', fast: 'landed much too fast', steep: 'landed nose first' }[how] || 'flew into the ground'; emit(B, { k: 'down', who: p.id, how }); }
  const inHole = (s, x, y) => Math.abs(x - s.x) < SHIP.hole && y > s.y - SHIP.mouth && y < s.y + SHIP.ry, inHull = (s, x, y, m = 0) => ((x - s.x) / (SHIP.rx + m)) ** 2 + ((y - s.y - SHIP.ry + 2) / (SHIP.ry + m)) ** 2 < 1;
  // would a plane that goes straight on from here fly into the open belly
  const lined = (p, s) => { const sn = Math.sin(p.a), d = (s.y - p.y - 1) / Math.max(.01, sn); return p.st === 'air' && !p.turn && sn > .15 && d > -4 && d < 330 && Math.abs(p.x + Math.cos(p.a) * d - s.x) < SHIP.hole - 3; };
  const arrives = (p, s) => Math.max(0, (s.y - p.y) / Math.max(.15, Math.sin(p.a))) / Math.max(20, p.v); // seconds until it is there
  const canJump = (B, p) => B.ships.find(s => up(s) && lined(p, s) && (open(s) ? arrives(p, s) < shuts(s) : until(s) < arrives(p, s))) || null;
  function hit(B, x, y, who, jump) { // does something at x,y touch a mother ship: 'ram' (a heart), 'hull' or nothing
    for (const s of B.ships) { if (!up(s) || s.st === 'fall') continue; if ((open(s) || s.st === 'fire' && s.ft < .12) && inHole(s, x, y)) { if (s.took === s.w) return 'hull'; emit(B, { k: 'ram', s: s.i, w: s.w, by: who, jump: jump ? 1 : 0 }); return 'ram'; } if (inHull(s, x, y)) return 'hull'; } return null; }
  function fly(B, p, I) {
    const S = A.PLANES[p.kind]; p.gy = ground(B, p.x);
    if (p.st === 'gone' || p.st === 'gun') { // the next plane comes out of the pool, five seconds later. An empty pool: a city's gun until one is built
      p.burn += DT; if (B.given[p.id] > p.lives) { p.lives++; const c = p.st === 'gun' ? B.cities[p.city] : nearestCity(B, p.x); return ready(B, p, c && alive(c) ? c : nearestCity(B, p.x) || B.cities[0]); }
      if (p.burn < BACK || p.st === 'gone' && B.pool > 0) return; const f = fight(B, p.x), c = p.st === 'gun' && alive(B.cities[p.city]) ? B.cities[p.city] : f; if (!c) return; // with planes in the pool one is on its way: no gun for a blink
      if (p.st === 'gone') { p.st = 'gun'; p.a = Math.PI / 2; p.w = 0; p.cd = 0; } if (I.turn) { const l = cities(B), i = l.indexOf(c); p.city = f !== c ? f.i : l[(i + 1) % l.length].i; } else p.city = c.i;
      const g = B.cities[p.city]; p.x = g.x + 158; p.y = E + 6; p.v = 0; p.up = 1; p.turnK = 1; p.w += ((I.p || 0) * AA.turn - p.w) * Math.min(1, 10 * DT); p.a = cl(p.a + p.w * DT, .12, Math.PI - .12); p.cd -= DT;
      if (I.fire && p.cd <= 0) { p.cd = AA.every; p.shot = B.t; const a = p.a + gauss(B) * .012; B.shots.push({ x: p.x + Math.cos(a) * 9, y: p.y + Math.sin(a) * 9, vx: Math.cos(a) * AA.v, vy: Math.sin(a) * AA.v, t: GUN.life - AA.life, side: 0, by: p.id, d: AA.d, live: true, aa: 1 }); } return; }
    if (p.st === 'chute') { p.burn += DT; p.y -= 9 * DT; p.x += (wind(B) + 2 * Math.sin(p.burn)) * DT; if (p.y <= ground(B, p.x)) { p.y = ground(B, p.x); p.st = 'gone'; p.burn = Math.min(p.burn, BACK - 1); emit(B, { k: 'safe', by: p.id }); } else if (p.burn > BACK && B.given[p.id] > p.lives) { p.st = 'gone'; emit(B, { k: 'safe', by: p.id }); } return; }
    if (p.st === 'burn') {
      p.burn += DT; p.v = Math.min(60, p.v + 5 * DT); const d = Math.cos(p.a) >= 0 ? -1.1 : Math.PI + 1.1; p.a += wrap(d - p.a) * .9 * DT; p.x += Math.cos(p.a) * p.v * DT; p.y += Math.sin(p.a) * p.v * DT;
      if (I.jump && alt(p) > 30) { p.st = 'chute'; p.v = 0; p.alive = true; return; } if (p.y <= solid(B, p.x)) { p.y = solid(B, p.x); p.st = 'gone'; p.v = 0; } return; }
    const pow = A.engine(p, I, S), c = p.st === 'field' && B.cities[p.city];
    if (c) {
      const w = Math.cos(p.a) >= 0 ? 1 : -1; p.y = E; p.v = Math.max(0, p.v + (p.thr > .05 ? pow * 1.5 : -9) * DT); p.x += w * p.v * DT; const off = Math.abs(p.x - c.x) > STREET;
      if (p.v < 1 && p.thr <= .05) { p.ready += DT; if (p.ready >= MEND && !p.full) { p.full = true; p.hp = S.hp; p.ammo = AMMO; p.heat = p.jam = 0; } } else p.ready = 0;
      if (I.turn && p.v < 6) { p.a = Math.cos(p.a) >= 0 ? Math.PI : 0; p.up = -p.up; }
      if (p.v > 28 && p.thr > .5 && (I.p > 0 || off)) { p.st = 'air'; p.left = B.t; p.y = E + .6; p.a = w > 0 ? .12 : Math.PI - .12; p.up = w; p.full = false; }
      else if (off) { p.x = c.x + Math.sign(p.x - c.x) * STREET; p.v = 0; p.a = p.x > c.x ? Math.PI : 0; p.up = p.a ? -1 : 1; } return; }
    // ----- in the air -----
    const sn = A.wing(B, p, I, S, pow, 1), M = mapOf(B); p.x += wind(B) * DT; p.gy = ground(B, p.x);
    if (p.x < -160 || p.x > M.len + 160) { p.x = cl(p.x, -160, M.len + 160); if (!p.turn && Math.cos(p.a) * Math.sign(p.x - M.len / 2) > 0) { p.turn = DT; p.a0 = p.a; } }
    if (I.jump && canJump(B, p)) { emit(B, { k: 'bail', by: p.id, x: p.x, y: p.y, a: p.a, v: p.v }); return lose(B, p, 'jump'); }
    const h = hit(B, p.x, p.y + 1, p.id); if (h) return lose(B, p, h);
    for (const s of B.ships) if (s.st === 'fire' && s.ft > .1 && s.ft < SHIP.fire - .3 && p.y < s.y && Math.abs(p.x - beamX(B, s, p.y)) < SHIP.col) return lose(B, p, 'beam');
    for (const q of B.beasts) if (q.st === 'chute' && Math.abs(q.x - p.x) < HOOK.x && p.y - q.y < HOOK.up && p.y - q.y > -HOOK.down) { p.hooked = { k: q.k, t: B.t }; emit(B, { k: 'catch', i: q.i, by: p.id }); break; }
    if (I.fire && p.cd <= 0 && p.jam <= 0 && p.ammo > 0 && !p.turn) { A.shoot(B, p); B.shots[B.shots.length - 1].d = 1; }
    if (p.y <= solid(B, p.x)) {
      const w = Math.cos(p.a) >= 0 ? 1 : -1, sink = -sn * p.v, level = Math.abs(wrap(p.a - (w > 0 ? 0 : Math.PI))), t = B.cities.find(q => Math.abs(p.x - q.x) <= STREET + 40), towns = t && alive(t);
      if (towns && upright(p) && level < .3 && sink < 6 && p.v < 43) { p.st = 'field'; p.city = t.i; p.y = E; p.a = w > 0 ? 0 : Math.PI; p.up = w; p.w = 0; p.ready = 0; p.full = false; p.landed = B.t; p.sink = sink; if (sink > 3.5) p.hp = Math.max(8, p.hp - (sink - 3.5) * 14); }
      else { const g = ground(B, p.x), T = p.y > g + 1 || solid(B, p.x) > g + 1; p.y = Math.max(p.y, g); lose(B, p, T ? 'tower' : wet(B, p.x) ? 'water' : !towns ? 'ground' : !upright(p) ? 'over' : p.v >= 43 ? 'fast' : 'steep'); } } }

  // ---------- the mother ships ----------
  const place = (B, s) => { const l = B.ships.filter(q => afloat(q) && q.c === s.c), i = l.indexOf(s); return B.cities[s.c].x + (l.length < 2 ? 0 : (i - (l.length - 1) / 2) * 256); }; // two over one city hang side by side
  const beamX = (B, s, y) => { const k = cl((s.y - y) / (s.y - E), 0, 1); return s.x + (B.cities[s.c].x + (s.x - B.cities[s.c].x) * .4 - s.x) * k; };
  function wreck(B, c, b, why) { if (b.hp <= 0) return; b.hp = 0; b.gone = B.t; say(B, 'building', { c: c.i, n: left(c), why }); if (!alive(c)) { c.dead = B.t || .01; c.bar = 0; B.log.push({ t: B.t, k: 'city', c: c.i, why }); say(B, 'city', { c: c.i, why }); } }
  function ships(B) {
    for (const s of B.ships) {
      if (s.hearts <= 0) { s.ft += DT; const g = ground(B, s.x); if (s.y > g - 14) { s.y -= Math.min(60, 8 + s.ft * 16) * DT; s.x += (s.i % 2 ? 1 : -1) * 9 * DT; } else if (!s.down) s.down = B.t; continue; }
      if (s.st === 'come') { if (B.t < s.at) continue; if (!s.seen) { s.seen = 1; if (s.at > 1) say(B, 'comes', { s: s.i, c: s.c }); } if (!alive(B.cities[s.c])) { const c = nearestCity(B, s.x); if (c) s.c = c.i; } s.x = place(B, s); s.y = Math.max(SHIP.y, s.y - 46 * DT); if (s.y <= SHIP.y) s.st = 'wait'; continue; }
      const c = B.cities[s.c], x = place(B, s); if (s.st === 'wait' || s.st === 'move') s.x += cl(x - s.x, -SHIP.v * DT, SHIP.v * DT);
      if (B.t >= LATE) s.clock = Math.min(s.clock, SHIP.late);
      if (s.st === 'move') { if (!alive(c)) s.st = 'wait'; else if (Math.abs(s.x - x) < 2) { s.st = 'wait'; s.clock = Math.max(s.clock, 12); } continue; }
      if (s.st === 'wait') {
        if (!alive(c)) { let r = null, d = 1e9; for (const q of B.cities) if (alive(q)) { const e = Math.abs(q.x - s.x) + 900 * B.ships.filter(z => z !== s && afloat(z) && z.c === q.i).length; if (e < d) { d = e; r = q; } } if (r) { s.c = r.i; s.st = 'move'; say(B, 'moves', { s: s.i, c: r.i }); } continue; }
        if ((s.clock -= DT) <= 0) { s.clock = 0; s.st = 'open'; s.w++; s.ot = 0; s.held = 0; s.more = 0; s.dare = rnd(B); } }
      else if (s.st === 'open') { if ((s.ot += DT) >= SHIP.open + s.more) { s.shy = s.shy || lining(B, s) ? 1 : 0; s.st = 'fire'; s.ft = 0; s.zap = 0; } }
      else if (s.st === 'fire') { s.ft += DT; if (s.ft > .4 && !s.zap) { s.zap = 1; const l = c.b.filter(b => b.hp > 0).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x)).slice(0, SHIP.wreck); say(B, 'beam', { s: s.i, c: c.i, n: l.length }); for (const b of l) wreck(B, c, b, 'beam'); } if (s.ft > SHIP.fire) { s.st = 'wait'; s.clock = full(B, s); } }
      else if (s.st === 'hurt') { if ((s.ft += DT) > 2) s.st = 'wait'; } } }
  function build(B) { // every living city builds a plane every so many seconds, for everybody
    for (const c of B.cities) if (alive(c) && (c.bar += DT) >= mapOf(B).build && B.auth) { c.bar = 0; B.pool++; c.built = B.t; say(B, 'plane', { c: c.i }); }
    const line = queue(B); for (const p of B.planes) if (p.person) B.since[p.id] = line.includes(p) ? (B.since[p.id] || 0) + DT : 0;
    if (!B.auth || !cities(B).length) return; let kept = line.filter(p => p.person && !waits(p)).length; // people first: a friend takes a plane only when enough are left for everybody who is on the way down
    for (const p of line.filter(waits)) if (B.pool > (p.person ? 0 : kept)) { B.pool--; B.given[p.id]++; if (p.st === 'gun') say(B, 'gets', { who: p.id }); }
    for (const p of line) if (p.person && p.st === 'gun' && B.given[p.id] === p.lives && B.since[p.id] >= WAIT) { B.given[p.id]++; say(B, 'gets', { who: p.id, c: p.city }); } }
  const waits = p => p.st === 'gun' || (p.st === 'gone' || p.st === 'chute') && p.burn >= BACK;
  const queue = B => B.planes.filter(p => ['burn', 'chute', 'gone', 'gun'].includes(p.st) && B.given[p.id] === p.lives).sort((a, b) => (b.person ? 1 : 0) - (a.person ? 1 : 0) || (a.lostT || 0) - (b.lostT || 0) || a.slot - b.slot); // who gets the next plane: people before bots, then whoever lost theirs first
  const soonest = B => cities(B).sort((a, b) => b.bar - a.bar || a.i - b.i);
  function comes(B, p) { // seconds until this pilot's next plane
    const i = queue(B).indexOf(p), T = buildTime(B); if (i < 0) return 0; if (B.pool > i) return Math.max(0, BACK - p.burn); const l = cities(B).flatMap(c => [0, 1, 2, 3, 4, 5].map(k => T - c.bar + k * T)).sort((a, b) => a - b), t = l.length ? l[i - B.pool] : 999; return p.person ? Math.min(t, Math.max(0, WAIT - (B.since[p.id] || 0))) : t; }
  function fight(B, x) { // the city where the gun is wanted most: under the ship that opens next, or else where the saucers are
    const l = cities(B); let r = null, w = -1e9; for (const c of l) { let v = -Math.abs(c.x - x) / 100; for (const s of B.ships) if (up(s) && s.c === c.i && s.st !== 'move') v = Math.max(v, 200 - until(s)); for (const s of B.saucers) if (s.hp > 0 && Math.abs(s.x - c.x) < 280) v += 12; if (v > w) { w = v; r = c; } } return r; }

  // ---------- saucers, and the people and cows they came for ----------
  function launch(B) {
    const M = mapOf(B), live = B.saucers.filter(s => s.hp > 0), n = live.filter(s => B.t - s.on < PILE.old).length, want = Math.min(M.max, M.first + Math.floor(B.t / M.more)); if (B.t < B.nextUp || n >= want || live.length >= PILE.most) return; const l = B.ships.filter(up); if (!l.length) return;
    const k = Math.min(want - n, M.pack || 1), s = l[B.sent % l.length]; for (let i = 0; i < k; i++) { let kind = M.mix[B.sent++ % M.mix.length]; if (kind === 'chase' && B.t < 40) kind = 'shoot'; B.saucers.push({ i: ++B.ids, k: kind, x: s.x + (i - 1) * 34 + (rnd(B) - .5) * 120, y: s.y - 8 - i * 9, vx: 0, vy: 0, hp: SAUCER.hp, home: s.i, tg: 0, load: [], cd: 2 + rnd(B), wait: 0, on: B.t }); }
    B.nextUp = B.t + M.gap * room(B) * k; }
  function saucers(B) {
    const M = mapOf(B);
    for (const s of B.saucers) {
      if (s.hp <= 0) { s.y -= (18 + (B.t - s.died) * 30) * DT; s.x += s.vx * .5 * DT; if (s.y < ground(B, s.x)) s.end = 1; continue; }
      const K = SAUCER[s.k]; let tx = s.x, ty = s.y, home = null; s.cd -= DT; s.wait -= DT;
      if (s.k === 'lift') {
        let c = s.tg && B.beasts.find(q => q.i === s.tg); if (c && c.st !== 'walk' && !(c.st === 'up' && c.by === s.i)) c = null; const going = s.load.length >= K.cap || !c && s.load.length;
        if (!c && s.load.length < K.cap && s.wait <= 0) { s.wait = .6; let d = 720; for (const q of B.beasts) if (q.st === 'walk' && !B.saucers.some(z => z !== s && z.hp > 0 && z.tg === q.i)) { const e = Math.abs(q.x - s.x) + (q.k === 'cow' ? 0 : 60) + 80 * rnd(B); if (e < d) { d = e; c = q; } } s.tg = c ? c.i : 0; }
        if (c) { tx = c.x; ty = ground(B, c.x) + K.h; if (c.st === 'walk' && Math.abs(s.x - c.x) < 5 && Math.abs(s.y - ty) < 9 && Math.abs(s.vx) < 6) { c.st = 'up'; c.by = s.i; } if (c.st === 'up') { c.x = s.x; c.y += LIFT * DT; tx = s.x; if (c.y > s.y - 5) { s.load.push({ i: c.i, k: c.k }); B.beasts = B.beasts.filter(q => q !== c); s.tg = 0; s.wait = .3; } } }
        else if (going) home = B.ships.filter(up).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x) + (a.i === s.home ? -200 : b.i === s.home ? 200 : 0))[0] || null;
        else { tx = s.x + 60 * Math.sin(B.t / 3 + s.i); ty = ground(B, s.x) + 110; }
        if (home) { tx = home.x + (s.x > home.x ? 70 : -70); ty = Math.abs(s.x - tx) > 60 ? home.y - 50 : home.y - 2; if (Math.abs(s.x - tx) < 20 && s.y > home.y - 14) { const a = Math.floor(home.fuel / SHIP.per); home.fuel += s.load.length; s.end = 1; s.hp = 0; s.in = 1; s.died = B.t; const n = Math.floor(home.fuel / SHIP.per) > a && SHIP.clock - SHIP.sooner * a > SHIP.least; say(B, 'aboard', { s: home.i, n: s.load.length, c: s.load.some(q => q.k === 'cow') ? 'cow' : 'man', sooner: n ? full(B, home) : 0 }); if (n) home.clock = Math.min(home.clock, full(B, home)); continue; } } }
      else if (s.k === 'shoot') {
        let c = B.cities[s.c == null ? B.ships[s.home].c : s.c]; if (!alive(c)) { c = nearestCity(B, s.x); s.c = c ? c.i : 0; s.b = null; } if (!c) continue; s.c = c.i;
        if (s.b == null || c.b[s.b].hp <= 0) { const l = c.b.map((b, i) => i).filter(i => c.b[i].hp > 0); s.b = l[Math.floor(rnd(B) * l.length)]; } const b = c.b[s.b]; tx = b.x + 26 * Math.sin(B.t * .9 + s.i); ty = E + K.h + 8 * Math.sin(B.t * 1.3 + s.i);
        if (Math.abs(s.x - b.x) < 45 && s.y < E + K.h + 24 && s.cd <= 0) { s.cd = K.every; const y = E + 14, d = Math.hypot(b.x - s.x, y - s.y); B.bolts.push({ x: s.x, y: s.y - 4, vx: (b.x - s.x) / d * 95, vy: (y - s.y) / d * 95, t: 0, c: c.i, b: s.b }); } }
      else { // chasers go for planes
        if (s.wait <= 0) { s.wait = 1.6; let d = 900; s.tp = null; for (const p of B.planes) if (p.st === 'air') { const e = Math.hypot(p.x - s.x, p.y - s.y); if (e < d) { d = e; s.tp = p.id; } } } const p = s.tp && by(B, s.tp);
        if (p && p.st === 'air') { const f = Math.cos(p.a) * p.turnK >= 0 ? 1 : -1, d = Math.hypot(p.x - s.x, p.y - s.y); tx = p.x - f * 75; ty = Math.max(p.y + 14 + 22 * Math.sin(B.t * .8 + s.i), ground(B, s.x) + 45); if (d < K.far && s.cd <= 0) { s.cd = K.every * (.85 + rnd(B) * .3); const T = d / 105, a = Math.atan2(p.y + Math.sin(p.a) * p.v * T - s.y, p.x + Math.cos(p.a) * p.turnK * p.v * T - s.x) + gauss(B) * M.aim; B.bolts.push({ x: s.x, y: s.y, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, t: 0, at: 1 }); s.fired = B.t; } }
        else { tx = s.x + 80 * Math.sin(B.t / 4 + s.i); ty = E + 150; } }
      ty = Math.max(ty, solid(B, s.x + Math.sign(s.vx) * 30, 26) + 22); const ax = cl((tx - s.x) * .9, -K.v, K.v) - s.vx, ay = cl((ty - s.y) * .9, -K.v * .8, K.v * .8) - s.vy; s.vx += cl(ax, -26 * DT, 26 * DT); s.vy += cl(ay, -26 * DT, 26 * DT); s.x += s.vx * DT; s.y += s.vy * DT; }
    B.saucers = B.saucers.filter(s => !s.end); }
  function beasts(B) {
    for (const c of B.beasts) {
      if (c.st === 'walk') { const x = c.x + c.d * (c.k === 'cow' ? .8 : 2) * DT, near = nearestTown(B, c); if (Math.abs(x - near.x) > (c.k === 'cow' ? 295 : 160) && (x - near.x) * c.d > 0 || c.k === 'cow' && Math.abs(x - near.x) < 176 && (x - near.x) * c.d < 0 || wet(B, x + c.d * 6)) c.d = -c.d; else c.x = x; c.y = ground(B, c.x); }
      else if (c.st === 'chute') { c.y -= FALL * DT; c.x += wind(B) * .5 * DT; if (c.y <= ground(B, c.x)) { if (wet(B, c.x)) c.x += Math.sign(nearestTown(B, c).x - c.x) * 40 * DT; else c.st = 'walk'; c.y = ground(B, c.x); } }
      else if (c.st === 'up' && !B.saucers.some(s => s.i === c.by && s.hp > 0)) c.st = 'chute'; }
    if (B.t > B.breed && B.auth) { B.breed = B.t + 9; if (B.beasts.filter(c => c.k === 'cow').length < mapOf(B).cows) born(B, 'cow'); else if (B.beasts.filter(c => c.k === 'man').length < 3 * cities(B).length) born(B, 'man'); } }
  const nearestTown = (B, c) => { let r = B.cities[0], d = 1e9; for (const q of B.cities) { const e = Math.abs(q.x - c.x); if (e < d) { d = e; r = q; } } return r; };

  // ---------- everything that flies on its own ----------
  function shots(B) {
    for (const b of B.shots) {
      b.t += DT; const x0 = b.x, y0 = b.y; b.x += b.vx * DT; b.y += b.vy * DT; if (b.y < solid(B, b.x)) { b.t = 9; continue; } const near = (x, y, r) => passed(b, x0, y0, x, y, r);
      const s = B.saucers.find(q => q.hp > 0 && near(q.x, q.y, SAUCER.r)); if (s) { b.t = 9; s.spark = B.t; if (b.live) emit(B, Object.assign({ k: 'zap', i: s.i, d: b.d || 1, by: b.by }, b.aa ? { g: 1 } : null)); continue; }
      const m = B.ships.find(q => up(q) && (inHull(q, b.x, b.y) || open(q) && inHole(q, b.x, b.y))); if (m) { b.t = 9; if (open(m) && inHole(m, b.x, b.y)) { m.lit = B.t; if (b.live) for (let i = 0; i < (b.d || 1); i++) emit(B, { k: 'held', s: m.i, w: m.w, by: b.by }); } else m.ping = { x: b.x - m.x, y: b.y - m.y, t: B.t }; } }
    B.shots = B.shots.filter(b => b.t < GUN.life);
    for (const b of B.bolts) { b.t += DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.b != null) { const t = B.cities[b.c].b[b.b]; if (b.y < E + 15) { b.t = 9; if (t.hp > 0) { t.jolt = B.t; const bite = mapOf(B).bite / room(B); if (t.hp <= bite) wreck(B, B.cities[b.c], t, 'saucer'); else t.hp = Math.round((t.hp - bite) * 10) / 10; } } continue; }
      if (b.y < solid(B, b.x)) { b.t = 9; continue; } const p = B.planes.find(q => q.st === 'air' && Math.hypot(q.x - b.x, q.y + 1.5 - b.y) < 6.5); if (p) { b.t = 9; p.spark = B.t; if (owns(B, p)) { p.hp -= SAUCER.chase.dmg; p.jolt = B.t; if (p.hp <= 0) lose(B, p, 'shot'); } } }
    B.bolts = B.bolts.filter(b => b.t < 3);
    for (const d of B.drones) { d.t += DT; d.x += Math.cos(d.a) * d.v * DT; d.y += Math.sin(d.a) * d.v * DT; const p = by(B, d.by); if (p && owns(B, p)) { if (hit(B, d.x, d.y + 1, d.by, 1)) d.t = 99; } else if (B.ships.some(s => up(s) && (inHole(s, d.x, d.y) || inHull(s, d.x, d.y)))) d.t = 99; if (d.y <= solid(B, d.x)) d.t = 99; }
    B.drones = B.drones.filter(d => d.t < 9); }

  // ---------- bots ----------
  const people = B => B.planes.some(p => p.person); // is anybody really flying
  const lining = (B, s) => B.planes.some(q => q.person && q.st === 'air' && q.hp > 0 && q.y < s.y + 10 && (!s.shy && Math.hypot(q.x - s.x, q.y - s.y) < 300 && (Math.cos(q.a) * q.turnK * (s.x - q.x) > -30 || Math.abs(q.x - s.x) < 90) || lined(q, s))); // somebody is on the way in. People get the first go; when the belly shuts with nobody in it, the friends do not wait at that ship's next one, except for somebody really on course
  function think(B, p) {
    const k = SKILL[p.skill] || SKILL[1], a = p.ai || (p.ai = { next: 0, I: { p: 0, t: 1 }, err: 0, et: 0, side: rnd(B) < .5 ? -1 : 1, bold: rnd(B) }), I = a.I; I.turn = I.jump = I.fire = false;
    if (p.st === 'gone' || p.st === 'chute') return I;
    if (p.st === 'burn') { I.jump = p.burn > .8 && a.bold < .8; return I; }
    if (p.st === 'gun') { const f = fight(B, p.x), m = B.ships.find(q => open(q) && Math.abs(q.x - p.x) < 330 && B.planes.some(z => z.st === 'air' && z.y < q.y && Math.hypot(z.x - q.x, z.y - q.y) < 260)); if (B.t >= a.next) { a.next = B.t + 1.5; if (f && f.i !== p.city && !near(B, p, 330)) I.turn = true; }
      if (m) { const e = wrap(Math.atan2(m.y - 12 - p.y, m.x - p.x) - p.a); I.p = cl(e * 6, -1, 1); I.fire = Math.abs(e) < .05; return I; } const s = near(B, p, 330); if (!s) { I.p = 0; return I; } const d = Math.hypot(s.x - p.x, s.y - p.y), w = Math.atan2(s.y + s.vy * d / AA.v - p.y, s.x + s.vx * d / AA.v - p.x), e = wrap(w - p.a); I.p = cl(e * 6, -1, 1); I.fire = Math.abs(e) < .06; return I; }
    if (p.st === 'field') { I.t = p.landed && !p.full ? 0 : 1; if (B.t < p.slot * .9 + 1) I.t = 0; I.p = p.v > 31 ? 1 : 0; if (p.v < 1 && p.full) { const c = B.cities[p.city]; if ((c.x - p.x) * Math.cos(p.a) < 0 && Math.abs(c.x - p.x) > 60) I.turn = true; } return I; }
    if (B.t >= a.next) { a.next = B.t + k.think * (p.person ? 1.6 : 1); plan(B, p, a, k); }
    I.t = 1; I.p = steer(B, p, a, k, I);
    if (B.t - p.left < 5 && alt(p) < 40) { I.fire = false; return I; }
    if (a.job !== 'land' || a.leg !== 3) { // pull up in time: hills, towers and the street
      const f = Math.cos(p.a) >= 0 ? 1 : -1, T = a.job === 'saucer' || a.job === 'catch' ? 1.1 : 1.6, y = p.y + Math.sin(p.a) * p.v * T; let low = 0; for (let d = 0; d < 280; d += 20) low = Math.max(low, top(B, p.x + f * d) - .42 * Math.max(0, d - 40));
      if (y < low + (a.job === 'catch' ? 9 : 17)) { if (upright(p)) { I.p = 1; I.turn = false; } else if (!p.turn) { I.turn = true; I.p = 0; } if (p.v < STALL + 3 && Math.sin(p.a) > .1) I.p = 0; else if (Math.sin(p.a) > .5) I.p = 0; } }
    return I; }
  const near = (B, p, far) => { let r = null, d = far; for (const s of B.saucers) if (s.hp > 0) { const e = Math.hypot(s.x - p.x, s.y - p.y) - (s.load.length || s.tg && s.k === 'lift' ? 90 : 0); if (e < d) { d = e; r = s; } } return r; };
  const others = (B, p, job, id) => B.planes.filter(q => q !== p && q.ai && q.st === 'air' && q.ai.job === job && q.ai.id === id).length;
  const lastOf = (B, s) => { const c = B.cities[s.c]; return c && c.b.filter(b => b.hp > 0).length <= 2; }; // this beam would finish the city
  const reach = (p, s) => p.st === 'air' && p.hp > 0 && (Math.hypot(s.x - p.x, s.y - p.y) < 220 || Math.hypot(s.x - p.x, s.y - p.y) / 38 + (Math.cos(p.a) * (s.x - p.x) < 0 ? 1.4 : 0) < (open(s) ? shuts(s) : until(s) + SHIP.open));
  const theirs = (B, s) => B.planes.some(p => p.person && ((s.shy ? lined(p, s) : reach(p, s)) || p.st === 'field' && !p.landed && p.thr <= .05)); // the last heart waits for a person who can get there. Not for one at a ground gun or far off. Somebody who never starts the engine does not get the battle won for them
  const ahead = (B, p, s) => { const d = Math.hypot(p.x - s.x, p.y - s.y); return B.planes.filter(q => q !== p && q.person && q.st === 'air' && q.ai && q.ai.job === 'ram' && q.ai.id === s.i && Math.hypot(q.x - s.x, q.y - s.y) < d).length; }; // people already going in, and nearer: two are enough
  function plan(B, p, a, k) { // what is most worth doing now
    const M = mapOf(B), was = a.job; a.job = 'patrol'; a.id = 0; const gone = a.go; a.go = 0; const hurt = p.hp < A.PLANES[p.kind].hp * .4 || p.ammo < 8;
    // p.only: a pilot with one trick (ram, never, catch), for the balance tests
    // fly into a belly? A bot only goes when nobody is lined up for it, the pool can stand it, and leaves the last heart to a person who can reach it. When no person can, or the city is about to go, they do not count planes
    let best = null, bd = 1e9; if (p.only !== 'catch' && p.only !== 'never') for (const s of B.ships) { if (!up(s) || !['wait', 'open'].includes(s.st)) continue; const d = Math.hypot(s.x - p.x, s.y - p.y), T = d / 38 + (Math.cos(p.a) * (s.x - p.x) < 0 ? 1.4 : 0); if (open(s) ? T > shuts(s) - .1 : T < until(s) - 11 || until(s) > 16 || T > until(s) + 4) continue; if (d < bd) { bd = d; best = s; } }
    if (best && was === 'ram' && gone && open(best)) { a.job = 'ram'; a.id = best.i; a.go = 1; return; }
    const last = best && best.hearts === 1 && people(B); if (best && !(p.person && hurt && p.hp < 25)) {
      if (p.person ? p.only === 'ram' || (B.pool >= 1 || best.hearts === 1 || B.t > LATE || lastOf(B, best)) && ahead(B, p, best) < 2 : !(last && theirs(B, best)) && (last || B.pool >= (B.t > LATE || lastOf(B, best) ? 1 : 2)) && !lining(B, best) && !others(B, p, 'ram', best.i) && (!open(best) || last || lastOf(B, best) || best.dare < M.dare)) { a.job = 'ram'; a.id = best.i; a.go = was === 'ram' ? gone : 0; if (was !== 'ram') a.miss = gauss(B) * k.aim * .55; return; }
      if (!p.person && (open(best) || until(best) < 9 && lining(B, best)) && bd < 520 && p.ammo > 20 && others(B, p, 'hold', best.i) < 2) { a.job = 'hold'; a.id = best.i; return; } } // help whoever is on the way in: bullets into the belly keep it open
    if (hurt) { a.job = 'land'; if (was !== 'land') a.leg = 0; return; }
    let v = 0; for (const c of B.beasts) if (c.st === 'chute') { const d = Math.hypot(c.x - p.x, c.y - p.y), T = d / 40; if (c.y - T * FALL < ground(B, c.x) + 14 || d > 420) continue; const e = 520 - d + (c.k === 'cow' ? 60 : 0) - 400 * others(B, p, 'catch', c.i); if (e > v) { v = e; a.job = 'catch'; a.id = c.i; } }
    if (v > 150 && p.only !== 'ram') return; if (p.only === 'ram' || p.only === 'catch') { if (p.only === 'ram') a.job = 'patrol'; return; } const f = Math.cos(p.a) >= 0 ? 1 : -1; let w = -1e9, r = null; for (const s of B.saucers) if (s.hp > 0) { const d = Math.hypot(s.x - p.x, s.y - p.y), e = (s.k === 'lift' ? 160 + 90 * s.load.length : s.k === 'shoot' ? 190 : 60) - d + (s.i === a.last ? 120 : 0) - 230 * others(B, p, 'saucer', s.i) - ((s.x - p.x) * f < 0 ? 60 : 0) - (s.y > SHIP.y - 40 ? 250 : 0); if (e > w && d < 1300) { w = e; r = s; } }
    if (r && (!v || w > v)) { a.job = 'saucer'; a.id = a.last = r.i; } else if (v) return; else { a.job = 'patrol'; } }
  function steer(B, p, a, k, I) {
    const f = Math.cos(p.a) >= 0 ? 1 : -1, go = w => A.aim(B, p, I, w), to = (x, y) => { const s = cl((y - p.y) / 130, -.45, .38); return go(x > p.x ? s : Math.PI - s); };
    if (alt(p) < 35 && B.t - p.left < 6) return go(f > 0 ? (p.v > 30 ? .22 : .06) : Math.PI - (p.v > 30 ? .22 : .06));
    const s = a.job === 'ram' || a.job === 'hold' ? B.ships[a.id] : null;
    // keep out of the hull, and out from under a belly that is about to fire
    if (!a.go && !(a.job === 'hold' && Math.hypot(s.x - p.x, s.y - p.y) > 85)) for (const q of B.ships) { if (!up(q)) continue; const T = 1.7, x = p.x + Math.cos(p.a) * p.turnK * p.v * T, y = p.y + Math.sin(p.a) * p.v * T; if (inHull(q, x, y, 26) || inHull(q, p.x, p.y, 20)) { const dn = p.y < q.y + SHIP.ry; return go(f > 0 ? (dn ? -.5 : .5) : Math.PI - (dn ? -.5 : .5)); }
      const off = (p.x - q.x) * f, near = open(q) && shuts(q) < 3 || until(q) < .1 || q.st === 'fire' && q.ft < 1.4; if (near && p.y < q.y && off > -130 && off < 48) return go((off < -45) === (f > 0) ? Math.PI : 0); }
    if (a.job === 'ram') {
      const d = Math.hypot(s.x - p.x, s.y + 8 - p.y), T = d / 34 + (Math.abs(wrap(Math.atan2(s.y + 8 - p.y, s.x - p.x) - p.a)) > 1.5 ? 1.5 : 0); if (!a.go && (open(s) || until(s) < T - (p.person ? .5 : .9)) && s.y - p.y > 35) a.go = 1; if (a.go && !open(s) && until(s) > T + .2) a.go = 0; if (a.go && open(s) && shuts(s) < d / 45) a.go = 0;
      if (a.go) { if (lined(p, s) && open(s) && d < 75 && a.bold < .75) I.jump = true; return go(Math.atan2(s.y + 8 - p.y, s.x - p.x) + a.miss * cl(d / 150, .25, 1)); }
      if (Math.abs(p.x - s.x) > 150 && (p.x - s.x) * a.side > 0) a.side = -a.side; return to(s.x + a.side * 190, s.y - 125); } // wait below, a little to the side
    if (a.job === 'hold') { const w = Math.atan2(s.y + 6 - p.y, s.x - p.x), d = Math.hypot(s.x - p.x, s.y - p.y); if (!open(s) && d < 220 + 40 * until(s)) return to(p.x + f * 200, s.y - 130); if (d < 80) return go(f > 0 ? -.4 : Math.PI + .4); I.fire = Math.abs(wrap(w - p.a)) < 24 / d && d < 250 && p.heat < .85; return go(w); }
    if (a.job === 'land') return land(B, p, a, I, go, to);
    if (a.job === 'catch') { const c = B.beasts.find(q => q.i === a.id && q.st === 'chute'); if (c) { const T = Math.abs(c.x - p.x) / 38, y = c.y - FALL * T + 9, w = Math.atan2(y - p.y, c.x - p.x); return Math.abs(Math.sin(w)) < .7 ? go(w + a.err * .2) : to(c.x + f * 160, y + 15); } }
    if (a.job === 'saucer') { const q = B.saucers.find(z => z.i === a.id && z.hp > 0); if (q) {
      const d = Math.hypot(q.x - p.x, q.y - p.y), T = d / (GUN.v + p.v * .6); if (B.t > a.et) { a.et = B.t + .7; a.err = gauss(B) * k.aim; } const w = Math.atan2(q.y + q.vy * T - p.y, q.x + q.vx * T - p.x) + a.err, e = wrap(w - p.a); if (d < 42) a.away = B.t + .9; if (a.away > B.t) { const up1 = q.y < p.y || alt(p) < 60 ? .45 : -.4; return go(f < 0 ? Math.PI - up1 : up1); }
      I.fire = Math.abs(e) < Math.max(.05, 9 / d) && d < k.far * 1.1 && p.heat < .82; if (Math.abs(q.x - p.x) < 60 && Math.abs(q.y - p.y) > 60) return to(p.x + f * 200, q.y); return go(w); } }
    // nothing on: over to the city with a ship on it, and wait below
    const t = B.ships.filter(up).sort((x, y) => until(x) - until(y))[(p.slot >> 1) % Math.max(1, B.ships.filter(up).length)]; if (!t) return to(p.x + f * 300, 150); if ((p.x - t.x) * a.side > 230) a.side = -a.side; return to(t.x + a.side * 300, s ? 100 : 120 + p.slot * 8); }
  function land(B, p, a, I, go, to) { // round to one end of the street, then down it
    const c = nearestCity(B, p.x); if (!c) return to(p.x, 120); const gate = mapOf(B).land === 'peaks' || mapOf(B).towers ? 285 : 400, h = 47, f = Math.cos(p.a) >= 0 ? 1 : -1, flip = () => { a.dir = -a.dir; a.leg = 1; };
    if (!a.leg || a.town !== c.i) { a.town = c.i; if (Math.abs(p.x - c.x) > gate) { a.dir = p.x < c.x ? 1 : -1; a.leg = 4; } else { a.dir = -f; a.leg = 1; } }
    let d = (c.x - p.x) * a.dir; const low = p.y - E < h + 30; // d: metres before the middle of the street
    if (a.leg === 4) { if (d < gate) { if (low && f === a.dir) a.leg = 3; else flip(); } else return to(c.x - a.dir * gate * .8, E + h); } // coming in from outside
    if (a.leg === 1) { d = (c.x - p.x) * a.dir; if (d < gate - 30) return to(c.x - a.dir * (gate + 40), E + h); if (low) a.leg = 2; else { flip(); return to(c.x - a.dir * (gate + 40), E + h); } } // across the city, sinking, to the far end
    if (a.leg === 2) { if (f !== a.dir || p.turn) { I.turn = !p.turn && upright(p); return 0; } a.leg = 3; }
    if (d < -110 || f !== a.dir && !p.turn) { flip(); return go(f > 0 ? .3 : Math.PI - .3); }
    const x = d - 95, ty = Math.max(E + 1 + Math.max(0, x) * .17, x > 90 ? solid(B, p.x) + 9 : 0), flat = p.y - E < 7 && x < 40, sl = flat ? -.045 : cl((ty - p.y) / 40, -.32, .16) - .08; I.t = p.v > (flat ? 26 : 33) ? 0 : p.v < 30 ? 1 : .45; return cl(wrap((a.dir > 0 ? sl : Math.PI - sl) - p.a) * 6 * p.up, -1, 1); }

  // ---------- the whole thing ----------
  const NONE = {};
  function step(B, inputs) {
    if (B.over) return; const was = B.t; B.t += DT; if (was < LATE && B.t >= LATE) say(B, 'late');
    ships(B); if (B.auth) launch(B); saucers(B); beasts(B);
    for (const p of B.planes) if (owns(B, p)) fly(B, p, p.bot || (inputs && inputs[p.id] === 'bot') ? think(B, p) : (inputs && inputs[p.id]) || NONE);
    shots(B); build(B); if (B.auth) judge(B); }
  function judge(B) { // win: every mother ship is down. Lose: no cities, or an empty pool and nobody flying
    if (B.win == null) { if (B.ships.every(s => s.hearts <= 0)) { B.win = true; B.endT = B.t; } else if (!cities(B).length) { B.win = false; B.why = 'cities'; B.endT = B.t; } else if (B.pool <= 0 && !B.drones.length && !B.planes.some(p => p.st === 'air' || p.st === 'field' || B.given[p.id] > p.lives)) { B.win = false; B.why = 'planes'; B.endT = B.t; } }
    else if (B.t > B.endT + (B.win ? 5 : 3)) B.over = true; }

  // ---------- one device's word about the world, for the others ----------
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  function pack(B, hi) {
    return { t: r2(B.t), hi, po: B.pool, ca: B.caught, gv: B.given, wt: Object.fromEntries(Object.entries(B.since).map(([k, v]) => [k, r1(v)])), nu: r1(B.nextUp), br: r1(B.breed), se: B.sent, id: B.ids, win: B.win, why: B.why, et: r1(B.endT), ov: B.over ? 1 : 0, y: B.tally, lg: B.log.slice(-30), nn: B.news.length + (B.nb || 0), nw: B.news.slice(-14),
      c: B.cities.map(c => [r1(c.bar), r1(c.dead), c.b.map(b => b.hp)]), s: B.ships.map(s => [s.c, r1(s.x), r1(s.y), s.hearts, s.st, r2(s.clock), r2(s.ot), s.more, s.held, s.w, s.fuel, r2(s.ft), r2(s.dare), s.took || 0, s.zap || 0, s.seen || 0, r1(s.at), r1(s.down || 0), s.shy || 0]),
      u: B.saucers.map(s => [s.i, s.k, r1(s.x), r1(s.y), r1(s.vx), r1(s.vy), s.hp, s.home, s.tg, s.load.map(q => [q.i, q.k]), r1(s.cd), r1(s.wait), s.c == null ? -1 : s.c, s.b == null ? -1 : s.b, s.tp || '', r1(s.died || 0), r1(s.on)]), b: B.beasts.map(c => [c.i, c.k === 'cow' ? 1 : 0, 'wuc'['walk,up,chute'.split(',').indexOf(c.st)], r1(c.x), r1(c.y), c.d, c.by || 0]) }; }
  function unpack(B, S, first, more) { // take it, carry it on to now, and lay on top what this device did that the other one has not seen yet
    const now = B.t, old = {}; for (const s of B.saucers) old[s.i] = s; const oldS = B.ships, news = B.news.length;
    B.pool = S.po; B.caught = S.ca; B.given = Object.assign({}, S.gv); B.since = Object.assign({}, S.wt); B.nextUp = S.nu; B.breed = S.br; B.sent = S.se; B.ids = S.id; B.win = S.win; B.why = S.why; B.endT = S.et; B.tally = JSON.parse(JSON.stringify(S.y)); B.log = S.lg.slice();
    S.c.forEach((c, i) => { const q = B.cities[i]; q.bar = c[0]; q.dead = c[1]; c[2].forEach((h, j) => { if (h < q.b[j].hp) { q.b[j].jolt = now; if (h <= 0) q.b[j].gone = first ? -99 : now; } q.b[j].hp = h; }); });
    S.s.forEach((s, i) => { const o = oldS[i], j = s[3] < o.hearts; [o.c, o.x, o.y, o.hearts, o.st, o.clock, o.ot, o.more, o.held, o.w, o.fuel, o.ft, o.dare, o.took, o.zap, o.seen, o.at, o.down, o.shy] = s; if (j && !first && now - (o.jolt || -9) > 2) o.jolt = now; });
    B.saucers = S.u.map(u => { const o = old[u[0]], s = { i: u[0], k: u[1], x: u[2], y: u[3], vx: u[4], vy: u[5], hp: u[6], home: u[7], tg: u[8], load: u[9].map(q => ({ i: q[0], k: q[1] })), cd: u[10], wait: u[11], died: u[15], on: u[16] }; if (u[12] >= 0) s.c = u[12]; if (u[13] >= 0) s.b = u[13]; if (u[14]) s.tp = u[14]; if (o) { s.spark = o.spark; s.fired = o.fired; s.cd = o.cd; } return s; });
    B.beasts = S.b.map(b => ({ i: b[0], k: b[1] ? 'cow' : 'man', st: { w: 'walk', u: 'up', c: 'chute' }[b[2]], x: b[3], y: b[4], d: b[5], by: b[6] }));
    for (const e of B.out) if (+e.id.slice(B.me.length) > (S.hi[B.me] || 0)) effect(B, e); for (const e of more || []) effect(B, e); // still on its way to the device that keeps the world
    const n = first ? 0 : Math.min(60, Math.max(0, Math.round((now - S.t) / DT))), a = B.auth; B.auth = false; B.t = S.t; for (let i = 0; i < n; i++) { B.t += DT; ships(B); saucers(B); beasts(B); } B.t = first ? S.t : now; B.auth = a;
    if (first) { B.news = []; B.nn = S.nn; } else { const miss = Math.min(S.nw.length, S.nn - (B.nn || 0)); if (miss > 0) B.news.push(...S.nw.slice(-miss)); B.nn = Math.max(B.nn || 0, S.nn); } B.nb = B.nn - B.news.length; if (S.ov) B.over = true; }

  // ---------- one line: what to do next ----------
  const feet = m => { const f = Math.round(m * 3.281 / 100) * 100; return `${f.toLocaleString('en-US')} feet`; };
  const where = (p, x) => Math.abs(x - p.x) < 16 ? 'right here' : `${feet(Math.abs(x - p.x))} ${x > p.x ? 'right' : 'left'}`;
  const LOST = { shot: 'A saucer shot you down', ground: 'You flew into the ground', over: 'You landed upside down', fast: 'Too fast to land. Under 80 knots', steep: 'Too steep to land', water: 'You went swimming', tower: 'You hit a tower', hull: 'You hit the hull. Aim for the light', beam: 'The beam got you', ram: 'Straight in. What a pilot', jump: 'You are out' };
  function next(B, p) {
    if (B.win) return 'The last one is coming down!'; if (B.win === false) return B.why === 'cities' ? 'The last city is gone' : 'No planes left';
    if (p.st === 'gone' || p.st === 'chute') { const n = Math.ceil(BACK - p.burn); return `${LOST[p.how] || 'Down'}. ${B.pool > 0 ? n > 0 ? `Next plane in ${n}` : 'Your next plane is coming' : `No planes left: to a ground gun. Yours in ${Math.max(1, Math.ceil(comes(B, p)))}`}`; }
    if (p.st === 'gun') { const n = `Your plane in ${Math.max(1, Math.ceil(comes(B, p)))}`, f = fight(B, p.x), m = B.ships.find(q => open(q) && Math.abs(q.x - p.x) < 330); return m ? `Shoot into the light: it stays open! ${n}` : p.burn < BACK + 4 ? `No planes left: fire this gun. Yours in ${Math.max(1, Math.ceil(comes(B, p)))}` : near(B, p, 330) ? `${n}. Each saucer you shoot: ${CUT} less` : f && f.i !== p.city ? `${n}. Press Next city: they are at ${f.n}` : `${n}. Saucers are coming`; }
    if (p.st === 'burn') return alt(p) > 30 ? 'JUMP!' : 'Too low to jump';
    if (p.st === 'field') { if (p.landed && !p.full && p.v < 1) return p.thr > .05 ? 'Engine off, and they mend your plane' : 'Mending and loading. Three seconds'; if (p.landed && !p.full) return p.thr > .5 && p.v > 24 ? 'Nose up to go round again' : p.thr > .05 ? 'Engine off to stop' : 'Rolling to a stop'; const c = B.cities[p.city]; if (p.v < 1 && (c.x - p.x) * Math.cos(p.a) < 0 && Math.abs(c.x - p.x) > 60) return 'Turn round: the street is behind you'; return p.v < 1 ? 'Start the engine' : p.v > 28 ? 'Nose up' : 'Wait for 55 knots'; }
    const zap = B.ships.find(q => q.hearts > 0 && q.st === 'fire' && q.ft < SHIP.fire - .3 && p.y < q.y && Math.abs(p.x - q.x) < 200); if (zap) { const d = beamX(B, zap, p.y) - p.x; return Math.abs(d) < SHIP.col + 12 ? 'Beam! Get out from under it' : d * Math.cos(p.a) * p.turnK > 0 ? 'Beam! Turn round' : 'Beam! Stay out of it'; }
    if (p.v < STALL && !p.turn) return alt(p) < 25 && nearestCity(B, p.x) && Math.abs(nearestCity(B, p.x).x - p.x) < STREET ? 'Nose level, let it sink' : B.ships.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 420 && p.y < q.y && (open(q) ? shuts(q) > 1 : q.st === 'wait' && until(q) < 10)) ? 'Too slow! Nose down for speed, then climb into the light' : 'Too slow: nose down'; if (!upright(p) && Math.abs(p.w) < .3) return 'You are upside down. Turn round rolls you upright';
    const L = B.ships.filter(up), late = s => until(s) + (Math.abs(s.x - p.x) / 45 > until(s) + SHIP.open ? 60 : 0) + Math.abs(s.x - p.x) / 60, n = L.filter(s => s.st === 'wait').sort((a, b) => late(a) - late(b)), s = n[0];
    if (canJump(B, p)) return 'On course! JUMP: +1 saved. Stay in: a medal';
    for (const q of L) if (open(q)) { const d = Math.hypot(q.x - p.x, q.y - p.y); const f = d < 520 && B.planes.find(z => z !== p && lined(z, q) && z.y > q.y - 200 && Math.hypot(z.x - q.x, z.y - q.y) < d - 25); if (f) return `${f.name} is going in! Shoot into the light to hold it open`; if (d < 420 && p.y > q.y + 12) return 'You are above it! Come round and up from below'; if (d < 420 && d / 38 < shuts(q) + .6) return `THE BELLY IS OPEN! Up the light, into the mouth, ${Math.ceil(shuts(q))}`; if (Math.abs(p.x - q.x) < 75 && p.y < q.y && shuts(q) < 2.2) return `Too low to make it. Get out before the beam, ${Math.ceil(shuts(q))}`; }
    if (p.jam > 0) return `Gun jammed, ${Math.ceil(p.jam)}`;
    const c = nearestCity(B, p.x), hurt = p.hp < A.PLANES[p.kind].hp * .35; if ((hurt || p.ammo <= 0) && c) { const d = Math.abs(c.x - p.x), why = hurt ? 'Badly hit' : 'No bullets'; if (d < 420 && p.y - E < 95) return (c.x - p.x) * Math.cos(p.a) < 0 && d > STREET ? `${why}. Turn round: ${c.n} is behind you` : p.v > 42 ? 'Engine off. Too fast to land' : 'Engine off, nose level, sink onto the street'; return `${why}. Land in ${c.n}, ${where(p, c.x)}`; }
    if (s && until(s) <= 12 && Math.abs(s.x - p.x) / 40 < until(s) + 5) { const d = Math.abs(s.x - p.x); return d < 260 && p.y > s.y - SHIP.mouth && p.y < s.y + 90 ? `Get below it! The belly opens in ${Math.ceil(until(s))}` : `The belly opens in ${Math.ceil(until(s))}! ${d > 330 ? where(p, s.x) : 'Wait below, then climb into it'}`; }
    const f = Math.cos(p.a) >= 0 ? 1 : -1, fall = B.beasts.filter(q => q.st === 'chute' && Math.abs(q.x - p.x) < 420).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; if (fall) return `${fall.k === 'cow' ? 'A cow is' : 'Somebody is'} floating down! Fly just over ${fall.k === 'cow' ? 'it' : 'them'}, ${where(p, fall.x)}`;
    const u = near(B, p, 520); if (u && p.ammo > 0) return u.k === 'lift' ? `${u.load.length || B.beasts.some(q => q.by === u.i && q.st === 'up') ? `It has ${u.load.some(q => q.k === 'cow') || B.beasts.some(q => q.by === u.i && q.k === 'cow') ? 'a cow' : 'somebody'}! Shoot` : 'It is after somebody! Shoot'} the green saucer, ${where(p, u.x)}` : u.k === 'shoot' ? (c => `Shoot the red saucer, ${where(p, u.x)}: it ${Math.abs(u.x - c.x) < 200 ? 'is burning' : 'wants to burn'} ${c.n}`)(B.cities[u.c == null ? B.ships[u.home].c : u.c]) : 'The yellow saucer is after you! Turn and shoot';
    if (s && Math.abs(s.x - p.x) < 230) return `Circle under it. The belly opens in ${Math.ceil(until(s))}`;
    if (s) return `Go to ${B.cities[s.c].n}, ${where(p, s.x)}. The belly opens in ${Math.ceil(until(s))}`; const m = L[0]; return m ? `${m.st === 'move' ? `It is on its way to ${B.cities[m.c].n}` : open(m) ? 'Too far for this one. Stay out of the beam' : 'Shoot saucers until the next belly opens'}` : (() => { const q = B.ships.find(z => z.st === 'come' && B.t >= z.at && afloat(z)); return q ? `Look up! It is coming down over ${B.cities[q.c].n}` : 'More of them are coming. Shoot the saucers'; })(); }

  const flat = B => Object.assign({}, B, { own: null }); // plain data: JSON of this is a saved battle
  const api = Object.assign({}, A, { MAPS, SHIP, SAUCER, PILE, AA, LATE, WAIT, CUT, buildTime, POOL, BACK, CATCH, AMMO, STREET, HOUSES, HOOK, LOST, mapOf, ground, solid, wet, wind, alive, cities, left, nearestCity, afloat, up, full, until, open, shuts, lined, arrives, canJump, inHole, inHull, beamX, lining, near, room, comes, queue, fight, soonest, battle, step, pilot: think, emit, apply, next, feet, where, pack, unpack, flat, ready, CEIL });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickCows = api;
})(typeof window !== 'undefined' ? window : globalThis);
