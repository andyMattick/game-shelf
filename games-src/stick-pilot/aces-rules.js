/* The Front: the rules of the biplane battles, with no screens in them (aces.js draws and flies them; tests run them in node).
 * Everything is a plain object stepped 60 times a second with its own random numbers, so the same seed and the same buttons
 * give the same battle. Numbers and reasons are in BIPLANES.md.
 * battle({ seed, seats, own }) : seats = [{ id, name, side 0|1, kind, bot, skill }], own = the planes this device flies (all if left out).
 * step(B, inputs) : inputs[id] = { p: -1..1 nose, t: 0..1 power, fire, turn, look, act, jump, load }. Bots fly themselves.
 * What happens between devices is a list of small events: emit() makes one here, apply() takes one from anywhere, once. */
(function (root) {
  'use strict';
  const DT = 1 / 60, LEN = 2400, FRONT = LEN / 2, G = 9.8, SECS = 360, TAU = Math.PI * 2;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const SIDES = ['Larks', 'Crows'], home = s => (s ? LEN : 0), way = s => (s ? -1 : 1), at = (s, d) => home(s) + way(s) * d; // d metres in front of a side's own field
  const FIELD = 230, E = 24, GLIDE = .12;                          // half a field, and how high it lies
  const PLANES = [
    { n: 'The Moth', turn: 1.25, v: 44, hp: 100, need: 0, why: 'Does everything well enough.' },
    { n: 'The Hornet', turn: 1.45, v: 41, hp: 85, need: 3, why: 'Turns inside anybody. Slow, and made of paper.' },
    { n: 'The Plough', turn: 1.08, v: 49, hp: 125, need: 6, why: 'Fast and hard to hurt. Turns like a barn.' }];
  const LOADS = { bomb: { n: 4, t: 'Bombs' }, cam: { n: 3, t: 'Camera' }, gun: { n: 0, t: 'Guns only' } };
  const PTS = { bomb: 2, photo: 3, balloon: 3, down: 2, bomber: 2, bomberDown: 2, car: 1, carIn: 1 };
  const GUN = { every: .125, hot: 3, cool: 2.2, jam: 4, v: 170, life: 1.1, dmg: 5, twin: 7, r: 6.5, ammo: 90 };
  const FLAK = { every: 3, range: 330, low: 25, r: 13, dmg: 18 };
  const ZONE = 720, TARGETS = [[-115, -42], [0, 38], [115, -8]], TR = 15, LOOK = 400, AFTER = 190, QUIET = 60, SHARP = 230; // targets: metres along, metres across
  const FLAKS = [[1110, 0], [960, 0], [ZONE + 70, 74], [ZONE - 70, -78]], BALLOON = 1010, BUP = 165, BHP = 60, BR = 13;
  const BOMBER = { first: 30, every: 100, v: 31, y: 185, hp: 85, r: 8 }, STALL = 23, WALL = 420, CEIL = 430;
  const CAR = { every: 36, early: 35, v: 13, hp: 14, r: 7, from: LEN / 2 + 20, to: LEN - FIELD - 50 }; // cars from the front to the other side's field: something to shoot on the way out and the way home
  const SKILL = [ // rookies to Major Mustache: how wide they aim, how early they shoot, how often they think, how well they dodge
    { t: 'Rookie', aim: .24, far: 90, think: .5, dodge: .25, scatter: 13, runs: .7 }, { t: 'Pilot', aim: .15, far: 115, think: .3, dodge: .55, scatter: 9, runs: .85 },
    { t: 'Old hand', aim: .09, far: 140, think: .2, dodge: .75, scatter: 6, runs: 1 }, { t: 'Ace', aim: .05, far: 165, think: .12, dodge: .9, scatter: 4, runs: 1 }];

  function hills(d) { // the same country seen from either side: d metres from the nearer field
    if (d < FIELD + 40) return E; const k = cl((d - FIELD - 40) / 260, 0, 1); return E + k * (14 * Math.sin(d / 170) + 7 * Math.sin(d / 61 + 1) + 12 * Math.sin(d / 390 + 2) + 6 * k);
  }
  const ground = x => Math.max(4, hills(Math.min(Math.abs(x), Math.abs(LEN - x))));
  const rnd = B => { B.rng = (B.rng + 0x6D2B79F5) >>> 0; let t = B.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = B => Math.sqrt(-2 * Math.log(1 - rnd(B))) * Math.cos(TAU * rnd(B));
  const alt = p => p.y - (p.gy == null ? ground(p.x) : p.gy), /* gy: how high the ground is under it, in a battle over another country (cows-rules.js) */ flying = p => p.st === 'air' && !p.gone, face = p => (Math.cos(p.a) * p.turnK >= 0 ? 1 : -1), upright = p => p.up * Math.cos(p.a) > -.15;

  function battle(o) {
    const B = { t: 0, rng: (o.seed >>> 0) || 1, own: o.own ? new Set(o.own) : null, me: o.me || 'x', n: 0, seen: {}, out: [], news: [], score: [0, 0], planes: [], shots: [], shells: [], bombs: [], over: false, secs: o.secs || SECS,
      targets: [0, 1].map(s => TARGETS.map(([d, z]) => ({ x: at(s, ZONE + d), z, gone: -1 }))), flaks: [0, 1].map(s => FLAKS.map(([d, z], i) => ({ x: at(s, d), z, quiet: -1, ph: (i * .43 + s * .2) % 1 }))),
      balloon: [0, 1].map(s => ({ x: at(s, BALLOON), y: ground(at(s, BALLOON)) + BUP, hp: BHP, gen: 0, back: 0 })), bomber: [null, null], cars: [[], []], tally: {} };
    for (const s of o.seats) { const p = { id: s.id, name: s.name, side: s.side, kind: s.kind || 0, bot: !!s.bot, skill: s.skill == null ? 1 : s.skill, ace: !!s.ace, slot: B.planes.filter(q => q.side === s.side).length, load: s.load || 'bomb', lives: 0 }; B.planes.push(p); B.tally[p.id] = { down: 0, bomb: 0, photo: 0, balloon: 0, car: 0, lost: 0, shots: 0, hits: 0 }; fresh(B, p); }
    return B;
  }
  const spec = p => PLANES[p.kind] || PLANES[0], owns = (B, p) => !B.own || B.own.has(p.id), by = (B, id) => B.planes.find(p => p.id === id);
  function fresh(B, p) { // a plane on its field, ready to go
    const w = way(p.side); Object.assign(p, { st: 'field', x: home(p.side) - w * (130 - p.slot * 42), y: E, a: w > 0 ? 0 : Math.PI, up: w, v: 0, w: 0, thr: 0, turn: 0, turnK: 1, hp: spec(p).hp, heat: 0, jam: 0, cd: 0, top: false, z: 0, vz: 0, film: [], ready: 0, last: null, lastT: -99, hold: 0, burn: 0, ai: null, slack: 0 }); stock(p); }
  function stock(p) { const keep = p.film; p.ammo = GUN.ammo * (p.load === 'gun' ? 1.5 : 1); p.n = LOADS[p.load].n; p.film = p.st === 'field' && keep || []; }

  // ---------- events: the only thing devices tell each other apart from where their planes are ----------
  function emit(B, e) { e.id = B.me + ++B.n; e.t = Math.round(B.t * 100) / 100; B.out.push(e); apply(B, e); return e; }
  function apply(B, e) {
    if (B.seen[e.id]) return; B.seen[e.id] = 1; const T = B.tally[e.by] || {}, sc = (s, n, k) => { B.score[s] += n; B.news.push({ k, side: s, n, by: e.by, who: e.who, t: B.t }); };
    if (e.k === 'hit') { const p = by(B, e.to); if (p && owns(B, p)) hurt(B, p, e.d, e.by); if (T.hits != null) T.hits++; }
    else if (e.k === 'balloon') { const b = B.balloon[e.s]; if (b.gen !== e.g || b.hp <= 0) return; b.hp -= e.d; if (b.hp <= 0) { b.back = e.t + 105; b.burst = e.t; if (T.balloon != null) T.balloon++; sc(1 - e.s, PTS.balloon, 'balloon'); } }
    else if (e.k === 'bomber') { const b = B.bomber[e.s]; if (!b || b.n !== e.g || b.hp <= 0) return; b.hp -= e.d; if (b.hp <= 0) { b.fall = B.t; b.fx = b.x; if (T.down != null) T.down++; sc(1 - e.s, PTS.bomberDown, 'bomberDown'); } }
    else if (e.k === 'car') { const b = B.cars[e.s].find(q => q.n === e.g); if (!b || b.home || b.hp <= 0) return; b.hp -= e.d; if (b.hp <= 0) { b.gone = B.t; if (T.car != null) T.car++; sc(1 - e.s, PTS.car, 'car'); } }
    else if (e.k === 'bomb') { if (e.i < 0) return; if (e.f) { B.flaks[e.s][e.i].quiet = e.t + QUIET; B.news.push({ k: 'quiet', side: 1 - e.s, n: 0, by: e.by, t: B.t }); } else { const g = B.targets[e.s][e.i]; if (g.gone > e.t) return; g.gone = e.t + QUIET; if (T.bomb != null) T.bomb++; sc(1 - e.s, PTS.bomb, 'bomb'); } }
    else if (e.k === 'photo') { if (T.photo != null) T.photo += e.c; sc(e.s, PTS.photo * e.c, 'photo'); }
    else if (e.k === 'down') { const p = by(B, e.who); if (B.tally[e.who]) B.tally[e.who].lost++; if (e.by) { if (T.down != null) T.down++; sc(1 - p.side, PTS.down, e.by === 'flak' ? 'flak' : 'down'); } else B.news.push({ k: 'crash', side: 1 - p.side, n: 0, who: e.who, t: B.t }); }
  }
  function hurt(B, p, d, who) {
    if (p.st !== 'air' && p.st !== 'field' || p.hp <= 0) return; p.hp -= d; p.last = who; p.lastT = B.t; p.jolt = B.t; if (p.hp <= 0) lose(B, p, p.st === 'field'); }
  function lose(B, p, onG) { // the end of this plane. Who gets the points: whoever hit it in the last 20 seconds
    const who = B.t - p.lastT < 20 ? p.last : null; p.hp = 0; p.top = false; p.st = 'burn'; p.burn = 0; p.alive = false; emit(B, { k: 'down', who: p.id, by: who }); p.cause = who === 'flak' ? 'was hit by the ground guns' : who ? `was shot down by ${(by(B, who) || {}).name || 'somebody'}` : 'flew into the ground'; if (onG) end(p); }
  const end = p => { p.st = 'gone'; p.burn = 0; p.v = 0; };

  // ---------- one plane, one step ----------
  function fly(B, p, I) {
    const S = spec(p), t = B.t;
    if (p.st === 'gone') { if ((p.burn += DT) > 5) { p.lives++; p.ran = p.alive ? 0 : 1; const l = I.load || p.load; p.load = l; fresh(B, p); p.fresh = 1; } return; }
    if (p.st === 'chute') { p.burn += DT; p.y -= 7 * DT; p.x += 2 * DT * Math.sin(p.burn); if (alt(p) <= 0) end(p); return; }
    if (p.st === 'burn') {
      p.burn += DT; p.v = Math.min(60, p.v + 5 * DT); const d = Math.cos(p.a) >= 0 ? -1.1 : Math.PI + 1.1; p.a += wrap(d - p.a) * .9 * DT; p.x += Math.cos(p.a) * p.v * DT; p.y += Math.sin(p.a) * p.v * DT;
      if (I.jump && alt(p) > 40) { p.st = 'chute'; p.v = 0; p.alive = true; p.burn = 0; return; } if (alt(p) <= 0) { p.y = ground(p.x); end(p); } return; }
    const pow = engine(p, I, S), heavy = p.load === 'bomb' ? 1 + p.n * .035 : 1;
    if (p.st === 'field') {
      if (I.load && I.load !== p.load && p.v < 1) { p.load = I.load; stock(p); }
      const w = Math.cos(p.a) >= 0 ? 1 : -1; p.top = false; p.y = E; p.v = Math.max(0, p.v + (p.thr > .05 ? pow * 1.5 / heavy : -9) * DT); p.x += w * p.v * DT; const off = Math.abs(p.x - home(p.side)) > FIELD;
      if (p.v < 1 && p.thr <= .05) { p.ready += DT; if (p.film.length) { emit(B, { k: 'photo', by: p.id, s: p.side, c: p.film.length }); p.film = []; } if (p.ready >= 3 && !p.full) { p.full = true; p.hp = S.hp; stock(p); p.heat = p.jam = 0; p.served = B.t; } } else p.ready = 0;
      if (I.turn && p.v < 6) { p.a = Math.cos(p.a) >= 0 ? Math.PI : 0; p.up = -p.up; }
      if (p.v > 28 && p.thr > .5 && (I.p > 0 || off)) { p.st = 'air'; p.left = B.t; p.y = E + .6; p.a = w > 0 ? .12 : Math.PI - .12; p.up = w; p.full = false; } else if (off) { p.x = home(p.side) + Math.sign(p.x - home(p.side)) * FIELD; p.v = Math.min(p.v, 0); p.a = p.x > home(p.side) ? Math.PI : 0; p.up = p.a ? -1 : 1; }
      return;
    }
    // ----- in the air -----
    if (p.top) return above(B, p, I, S, pow, heavy);
    const sn = wing(B, p, I, S, pow, heavy);
    if (p.x < -WALL || p.x > LEN + WALL) { p.x = cl(p.x, -WALL, LEN + WALL); if (!p.turn && Math.cos(p.a) * Math.sign(p.x - FRONT) > 0) { p.turn = DT; p.a0 = p.a; } }
    if (I.fire && p.cd <= 0 && p.jam <= 0 && p.ammo > 0 && !p.turn) shoot(B, p);
    if (I.look && over(p)) { p.top = true; p.z = p.z0 = (rnd(B) - .5) * 90; p.vz = 0; p.a = Math.cos(p.a) >= 0 ? 0 : Math.PI; p.up = p.a ? -1 : 1; p.w = 0; p.hold = p.y; return; }
    if (p.y <= ground(p.x)) {
      const w = Math.cos(p.a) >= 0 ? 1 : -1, sink = -sn * p.v, level = Math.abs(wrap(p.a - (w > 0 ? 0 : Math.PI)));
      if (Math.abs(p.x - home(p.side)) <= FIELD + 60 && upright(p) && level < .3 && sink < 6 && p.v < 43) { p.st = 'field'; p.y = E; p.a = w > 0 ? 0 : Math.PI; p.up = w; p.w = 0; p.ready = 0; p.full = false; p.landed = B.t; p.sink = sink; if (sink > 3.5) { p.hp = Math.max(8, p.hp - (sink - 3.5) * 14); p.bent = B.t; } }
      else { p.y = ground(p.x); p.how = Math.abs(p.x - home(p.side)) > FIELD ? 'ground' : !upright(p) ? 'over' : p.v >= 43 ? 'fast' : 'steep'; lose(B, p, true); } }
  }
  function engine(p, I, S) { // the engine and the gun's heat; gives back how hard it pulls
    p.thr = cl(I.t == null ? p.thr : p.thr + cl(I.t - p.thr, -DT, DT), 0, 1);
    p.cd -= DT; if (p.jam > 0) { p.jam -= DT; if (p.jam <= 0) p.heat = 0; } else if (!I.fire) p.heat = Math.max(0, p.heat - DT / GUN.cool);
    return 4.6 * p.thr * (p.hp < S.hp / 2 ? .75 : 1) * (p.y > CEIL ? .4 : 1); }
  function wing(B, p, I, S, pow, heavy) { // flying itself: nose, turning round, speed, stalling. The same in every battle
    const auth = cl((p.v - 13) / 16, .12, 1), want = cl(I.p || 0, -1, 1) * S.turn * auth * p.up; p.w += (want - p.w) * Math.min(1, 9 * DT);
    if (I.turn && !p.turn) { if (!upright(p)) p.up = -p.up; else if (alt(p) > 10) { p.turn = DT; p.a0 = p.a; } }
    if (p.turn) { p.turn += DT / 1.3; p.turnK = 1 - 2 * cl(p.turn, 0, 1); if (p.turn >= 1) { p.a = wrap(Math.PI - p.a0); p.up = -p.up; p.turn = 0; p.turnK = 1; p.v *= .8; p.w = 0; } }
    else p.a = wrap(p.a + p.w * DT);
    const sn = Math.sin(p.a); p.v += (pow - 4.6 * (p.v / S.v) ** 2 * heavy - G * .55 * sn - Math.abs(p.w) * 1.7) * DT; p.v = cl(p.v, 8, 74);
    if (p.v < STALL && !p.turn) { p.stall = B.t; const k = (STALL - p.v) / STALL; p.a = wrap(p.a + cl(wrap((Math.cos(p.a) >= 0 ? -1.2 : Math.PI + 1.2) - p.a), -1, 1) * 3.4 * k * DT); p.y -= 9 * k * DT; }
    p.x += Math.cos(p.a) * p.turnK * p.v * DT; p.y += sn * p.v * DT;
    return sn; }
  const zone = s => at(s, ZONE), over = p => { const d = (zone(1 - p.side) - p.x) * (Math.cos(p.a) >= 0 ? 1 : -1); return p.st === 'air' && !p.turn && d < LOOK && d > -AFTER && alt(p) > 30 && upright(p) && Math.abs(Math.sin(p.a)) < .6; };
  // straight down: the plane holds its height, the nose buttons slide it left and right
  const fallT = h => Math.sqrt(Math.max(5, h) / G / 2), lead = p => p.v * fallT(alt(p)) * .75, scatter = p => alt(p) * .035;
  function above(B, p, I, S, pow, heavy) {
    const w = p.a ? -1 : 1, d = (zone(1 - p.side) - p.x) * w; p.v += (pow - 4.6 * (p.v / S.v) ** 2 * heavy) * DT; p.v = Math.max(26, p.v); p.vz += (cl(I.p || 0, -1, 1) * 21 * w - p.vz) * Math.min(1, 3 * DT); p.z = cl(p.z + p.vz * DT, -110, 110); p.x += w * p.v * DT; p.y = Math.max(p.hold, ground(p.x) + 30);
    if (I.act && p.n > 0) { const g = B.targets[1 - p.side];
      if (p.load === 'bomb' && !(p.cd > 0)) { p.n--; p.cd = .35; const s = scatter(p); B.bombs.push({ x: p.x, z: p.z, y: p.y, t: 0, T: fallT(alt(p)), x1: p.x + w * lead(p) + gauss(B) * s, z1: p.z + p.vz * .3 + gauss(B) * s, side: p.side, by: p.id, live: true }); }
      else if (p.load === 'cam' && !(p.cd > 0)) { p.cd = .7; const i = g.findIndex((q, j) => Math.abs(q.x - p.x - w * 25) < 32 && Math.abs(q.z - p.z) < 27 && !p.film.includes(j)); p.snap = { t: B.t, ok: i >= 0 }; if (alt(p) > SHARP) p.snap.high = 1; else if (i >= 0) { p.film.push(i); p.n--; } } }
    if (I.look && Math.abs(p.z - p.z0) >= 0 && B.t - (p.lookT || 0) > .1 && p.lookOn || d < -AFTER || p.v < 24) { p.top = false; p.lookOn = false; p.z = 0; return; }
    if (!p.lookOn) { p.lookOn = true; p.lookT = B.t; } }
  function shoot(B, p) {
    p.cd = GUN.every; p.ammo--; p.heat += GUN.every / GUN.hot; p.shot = B.t; if (p.heat >= 1) { p.jam = GUN.jam; p.jammed = B.t; } const a = p.a + gauss(B) * .016 * (p.up), c = Math.cos(a), s = Math.sin(a);
    if (B.tally[p.id]) B.tally[p.id].shots++; B.shots.push({ x: p.x + c * 5, y: p.y + 1.6 + s * 5, vx: c * (GUN.v + p.v), vy: s * (GUN.v + p.v), t: 0, side: p.side, by: p.id, d: p.load === 'gun' ? GUN.twin : GUN.dmg, live: owns(B, p) }); }
  // a plane somebody else flies has fired: show it, but only their screen says what it hit
  const ghostShot = (B, p) => { const c = Math.cos(p.a), s = Math.sin(p.a); B.shots.push({ x: p.x + c * 5, y: p.y + 1.6 + s * 5, vx: c * (GUN.v + p.v), vy: s * (GUN.v + p.v), t: 0, side: p.side, by: p.id, live: false }); };

  // ---------- everything else in the sky ----------
  const passed = (b, x0, y0, x, y, r) => { const dx = b.x - x0, dy = b.y - y0, k = cl(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x0 + dx * k - x, y0 + dy * k - y) < r; }; // did a bullet, on its way from x0,y0, come within r of x,y
  function bullets(B) {
    for (const b of B.shots) {
      b.t += DT; const x0 = b.x, y0 = b.y; b.x += b.vx * DT; b.y += b.vy * DT; if (!b.live) { if (b.y < ground(b.x)) b.t = 9; continue; } const o = 1 - b.side;
      const near = (x, y, r) => passed(b, x0, y0, x, y, r);
      const v = b.y < ground(b.x) + 14 && B.cars[o].find(q => q.hp > 0 && !q.home && near(q.x, ground(q.x) + 3, CAR.r)); if (v) { b.t = 9; v.spark = B.t; emit(B, { k: 'car', s: o, g: v.n, d: b.d, by: b.by }); continue; } if (b.y < ground(b.x)) { b.t = 9; continue; }
      for (const p of B.planes) if (p.side === o && flying(p) && near(p.x, p.y + 1.6, GUN.r)) { b.t = 9; p.spark = B.t; emit(B, { k: 'hit', to: p.id, d: b.d, by: b.by }); break; }
      if (b.t > 8) continue; const l = B.balloon[o]; if (l.hp > 0 && near(l.x, l.y, BR)) { b.t = 9; l.spark = B.t; emit(B, { k: 'balloon', s: o, g: l.gen, d: b.d, by: b.by }); continue; }
      const m = B.bomber[o]; if (m && m.hp > 0 && near(m.x, m.y + 2, BOMBER.r)) { b.t = 9; m.spark = B.t; emit(B, { k: 'bomber', s: o, g: m.n, d: b.d, by: b.by }); } }
    B.shots = B.shots.filter(b => b.t < GUN.life); }
  const beat = (B, f) => Math.floor(B.t / FLAK.every + f.ph);
  function flak(B) {
    for (const s of [0, 1]) B.flaks[s].forEach((f, i) => {
      const k = beat(B, f); if (f.k === undefined) f.k = k; if (k === f.k) return; f.k = k; if (f.quiet > B.t) return; let p = null, d = FLAK.range; const gy = ground(f.x);
      for (const q of B.planes) if (q.side !== s && flying(q) && alt(q) > FLAK.low) { const e = Math.hypot(q.x - f.x, q.y - gy); if (e < d) { d = e; p = q; } }
      if (!p) return; const T = 1 + d / 200, w = 3 + d * .035, vx = Math.cos(p.a) * p.turnK * p.v, vy = p.top ? 0 : Math.sin(p.a) * p.v;
      f.shot = B.t; B.shells.push({ x0: f.x, y0: gy, x: p.x + vx * T + gauss(B) * w, y: p.y + vy * T + (p.top ? 0 : gauss(B) * w), z: p.top ? p.z + p.vz * T + gauss(B) * w : 0, z0: f.z, t: 0, T, to: p.id, side: s, live: owns(B, p), top: p.top }); });
    for (const h of B.shells) { h.t += DT; if (h.t < h.T || h.done) continue; h.done = 1; const p = by(B, h.to); if (!p || !h.live || !flying(p)) continue; const e = Math.hypot(p.x - h.x, p.top ? p.z - h.z : p.y + 1 - h.y); if (h.top !== p.top) continue; h.miss = e; if (e < FLAK.r) { p.close = B.t; emit(B, { k: 'hit', to: p.id, d: Math.round(FLAK.dmg * (1 - .75 * e / FLAK.r)), by: 'flak' }); } else if (e < 30) p.close = B.t; }
    B.shells = B.shells.filter(h => h.t < h.T + 2.2); }
  function drops(B) {
    for (const b of B.bombs) { b.t += DT; if (b.t < b.T || b.done) continue; b.done = 1; b.hit = 0; if (!b.live) continue; const o = 1 - b.side, i = B.targets[o].findIndex(q => q.gone <= B.t && Math.abs(q.x - b.x1) < TR && Math.abs(q.z - b.z1) < TR);
      const f = i < 0 ? B.flaks[o].findIndex(q => q.z && q.quiet <= B.t && Math.hypot(q.x - b.x1, q.z - b.z1) < TR) : -1; b.hit = i >= 0 ? 1 : f >= 0 ? 2 : 0; const me = by(B, b.by); if (me) me.boom = { t: B.t, hit: b.hit }; emit(B, i >= 0 ? { k: 'bomb', s: o, i, by: b.by } : f >= 0 ? { k: 'bomb', s: o, i: f, f: 1, by: b.by } : { k: 'bomb', i: -1, by: b.by }); }
    B.bombs = B.bombs.filter(b => b.t < b.T + 3); }
  function cars(B, s) { // by the clock too: which ones are on the road now, and how far
    const now = B.t + CAR.early, L = B.cars[s], last = Math.floor(now / CAR.every); for (let n = Math.max(0, last - 2); n <= last; n++) if (!L.some(c => c.n === n) && (now - n * CAR.every) * CAR.v < CAR.to - CAR.from) L.push({ n, hp: CAR.hp, x: 0 });
    for (const c of L) { if (c.hp <= 0) continue; const d = CAR.from + (now - c.n * CAR.every) * CAR.v; c.x = at(s, Math.min(d, CAR.to)); if (d >= CAR.to && !c.home) { c.home = B.t; B.score[s] += PTS.carIn; B.news.push({ k: 'carIn', side: s, n: PTS.carIn, t: B.t }); } }
    if (L.length > 4 || L.length && L[0].home && B.t - L[0].home > 6) L.shift(); }
  function friends(B) { // the slow bombers and the balloons run on the clock, so every device has them in the same place
    for (const s of [0, 1]) {
      cars(B, s); const l = B.balloon[s]; if (l.hp <= 0 && B.t > l.back) { l.hp = BHP; l.gen++; l.back = B.t; }
      const n = Math.floor((B.t - BOMBER.first) / BOMBER.every); if (n < 0) continue; const age = B.t - BOMBER.first - n * BOMBER.every; let m = B.bomber[s]; if (!m || m.n !== n) { if (m && !m.fall && !m.home && m.hp > 0) arrive(B, s, m); m = B.bomber[s] = { n, hp: BOMBER.hp, x: 0, y: BOMBER.y }; }
      if (m.home) { m.x += way(s) * BOMBER.v * DT; m.y += 4 * DT; continue; } if (m.hp <= 0) { m.y = Math.max(ground(m.x), m.y - 26 * DT); m.x += way(s) * 24 * DT * (m.y > ground(m.x) ? 1 : 0); continue; }
      m.x = at(s, age * BOMBER.v); m.y = BOMBER.y + 5 * Math.sin(age / 3); if ((m.x - zone(1 - s)) * way(s) >= 0) arrive(B, s, m); } }
  function arrive(B, s, m) { m.home = 1; m.drop = B.t; m.dx = m.x; B.score[s] += PTS.bomber; B.news.push({ k: 'bomber', side: s, n: PTS.bomber, t: B.t }); }
  // planes pass in front of each other: no crashing into one another. In a side view it happened by accident all the time, and online nobody could have dodged it

  // ---------- bots ----------
  function think(B, p) {
    const k = SKILL[p.skill] || SKILL[1], A = p.ai || (p.ai = { next: 0, I: { p: 0, t: 1 }, err: 0, off: gauss(B) * 20, mood: rnd(B) }), I = A.I, w = way(p.side); I.turn = I.look = I.act = I.jump = false;
    if (p.st === 'gone') { I.load = ['bomb', 'cam', 'gun'][Math.floor(rnd(B) * 3)]; return I; }
    if (p.st === 'burn') { if (p.burn > .8 && A.jump === undefined) A.jump = rnd(B) < .65; I.jump = p.burn > .8 && A.jump; return I; }
    if (p.st === 'field') { I.fire = false; I.t = p.v < 1 && (p.landed && !p.full && p.served !== undefined && p.served < p.landed || p.landed && p.served === undefined) || p.v > 1 && p.landed && !p.full ? 0 : 1; const right = Math.cos(p.a) >= 0 ? 1 : -1; if (p.full && right !== w && p.v < 1) I.turn = true; if (p.full) { if (!A.sat) { A.sat = 1; I.load = ['bomb', 'cam', 'gun'][Math.floor(rnd(B) * 3)]; } } else A.sat = 0; if (B.t < p.slot * 1.2) I.t = 0; I.p = p.v > 31 ? 1 : 0; return I; }
    if (p.top) { // line up on the nearest target still ahead
      const f = p.a ? -1 : 1, ah = p.load === 'bomb' ? lead(p) : 25, g = B.targets[1 - p.side], l = g.map((q, i) => ({ q, i, d: (q.x - p.x) * f - ah })).filter(o => o.d > -8 && (p.load === 'bomb' ? o.q.gone <= B.t : !p.film.includes(o.i))).sort((a, b) => a.d - b.d)[0];
      I.fire = false; I.t = 1; if (!l) { I.p = 0; I.look = B.t - p.lookT > .5; return I; } if (A.g !== l.i) { A.g = l.i; A.ez = gauss(B) * k.scatter; A.ed = gauss(B) * k.scatter; } const dz = l.q.z + A.ez - p.z - p.vz * .35, sh = B.shells.find(h => h.to === p.id && !h.done && h.T - h.t < 1 && Math.abs(h.z - p.z - p.vz * (h.T - h.t)) < 13);
      I.p = cl(dz / 9, -1, 1) * f; if (sh && l.d > 60 && rnd(B) < k.dodge * .2) A.dg = { t: B.t + .5, d: p.z > h0(sh) ? 1 : -1 }; if (A.dg && A.dg.t > B.t) I.p = A.dg.d * f; I.act = Math.abs(l.d + A.ed) < 5 && Math.abs(dz) < 16; return I; }
    I.p = steer(B, p, A, k, I); // the air
    if (B.t < A.next) I.p = A.hold; else { A.next = B.t + k.think * .35; A.hold = I.p; }
    if (B.t - (p.left || -99) < 9) return I;
    const safe = B.t - (A.dive || -9) < .5 ? 1.05 : 1.6; // diving at a car they pull up later
    if (alt(p) < 24 && !A.landing || p.y + Math.sin(p.a) * p.v * safe < ground(p.x + Math.cos(p.a) * p.v * safe) + (A.landing ? 0 : 22)) { if (!A.landing) { I.p = upright(p) ? 1 : -1; if (!upright(p) && !p.turn) I.turn = true; } }
    return I; }
  const h0 = h => h.z;
  function steer(B, p, A, k, I) {
    if (alt(p) < 45 && B.t - (p.left || -99) < 14) { I.fire = false; I.t = 1; const s = p.v > 30 ? .22 : .06; return aim(B, p, I, Math.cos(p.a) >= 0 ? s : Math.PI - s); } // just off the ground: climb gently
    const sh = B.shells.find(h => h.to === p.id && !h.done && !h.seen); if (sh && alt(p) > 55) { sh.seen = 1; if (rnd(B) < k.dodge) A.jink = { t: B.t + .9, d: rnd(B) < .5 && alt(p) > 90 ? -1 : 1 }; }
    if (A.jink && A.jink.t > B.t && p.v > 27 && !(p.film.length && 0)) { I.fire = false; I.t = 1; return A.jink.d * (Math.abs(Math.sin(p.a)) > .6 ? 0 : 1); }
    const w = way(p.side), hp = p.hp / spec(p).hp, foe = near(B, p), dF = foe ? Math.hypot(foe.x - p.x, foe.y - p.y) : 1e9; I.fire = false; I.t = 1; A.landing = false;
    const done = p.load !== 'gun' && p.n === 0, mustHome = done || hp < .45 || p.ammo < 6 || p.load === 'cam' && p.film.length && (hp < .65 || B.secs - B.t < 95) || p.film.length && p.film.length + 0 >= 2 && p.passed;
    let tx, ty; const e = zone(1 - p.side), f = Math.cos(p.a) >= 0 ? 1 : -1;
    // somebody on our tail: break
    const tail = B.planes.find(q => q.side !== p.side && flying(q) && !q.top && Math.hypot(q.x - p.x, q.y - p.y) < 190 && Math.abs(wrap(Math.atan2(p.y - q.y, p.x - q.x) - q.a)) < .35);
    if (tail && alt(p) > 45) { if (!A.brk || A.brk < B.t - 2.5) { if (rnd(B) < k.dodge) A.dir = rnd(B) < .3 && alt(p) > 90 ? -1 : 1; else A.dir = 0; A.brk = B.t; } if (A.dir && p.v > 28) return A.dir; }
    const chase = foe && dF < (p.load === 'gun' || mustHome && dF < 160 ? 620 : 170) && !(mustHome && hp < .3) && p.ammo > 0 && p.v > 25;
    const bl = B.balloon[1 - p.side], bm = B.bomber[1 - p.side], big = p.load === 'gun' && bm && bm.hp > 0 && !bm.home && Math.abs(bm.x - p.x) < 900 && dF > 90;
    let mark = chase && !big ? { x: foe.x, y: foe.y + 1.6, vx: Math.cos(foe.a) * foe.v, vy: Math.sin(foe.a) * foe.v, r: 1 } : null;
    if (!mark && p.load === 'gun' && !mustHome) { if (bm && bm.hp > 0 && !bm.home && Math.abs(bm.x - p.x) < 1500) mark = { x: bm.x, y: bm.y + 2, vx: -w * BOMBER.v, vy: 0, r: 1.7 }; else if (bl.hp > 0) mark = { x: bl.x, y: bl.y, vx: 0, vy: 0, r: 2.6 }; }
    if (mark) {
      const d = Math.hypot(mark.x - p.x, mark.y - p.y), T = d / (GUN.v + p.v * .6); if (B.t > (A.et || 0)) { A.et = B.t + .7; A.err = gauss(B) * k.aim; } tx = mark.x + (mark.vx - Math.cos(p.a) * 0) * T; ty = mark.y + mark.vy * T; const want = Math.atan2(ty - p.y, tx - p.x) + A.err * (mark.r > 2 ? .4 : 1), df = wrap(want - p.a);
      if (mark.r === 1 && d < 38) A.away = B.t + .8; I.fire = Math.abs(df) < Math.max(.05, 5 * mark.r / d) && d < k.far * (mark.r > 1 ? 1.1 : 1) && p.heat < .82; if (mark.r > 1 && d < 40) { A.away = B.t + 2.2; } if (A.away > B.t) { const up = mark.y < p.y || alt(p) < 60 ? .5 : -.4; return aim(B, p, I, f < 0 ? Math.PI - up : up); } return aim(B, p, I, want); }
    const cr = hp > .45 && p.ammo > 8 && p.v > 27 && alt(p) > 45 && alt(p) < 260 && B.cars[1 - p.side].find(q => q.hp > 0 && !q.home && (q.x - p.x) * f > 60 && (q.x - p.x) * f < 420); // one of their cars on the road
    if (cr) { if (A.car !== cr.n) { A.car = cr.n; A.want = rnd(B) < (p.load === 'gun' ? .9 : .5); /* every bot is as good at cars as the next: how hard a day is comes from the fights in the air */ } if (A.want) { const y = ground(cr.x) + 3, d = Math.hypot(cr.x - p.x, y - p.y), T = d / (GUN.v + p.v), a = Math.atan2(y - p.y, cr.x - w * CAR.v * T - p.x); if (B.t > (A.et || 0)) { A.et = B.t + .7; A.err = gauss(B) * .06; } if (Math.abs(Math.sin(a)) < .62) { A.dive = B.t; I.fire = Math.abs(wrap(a + A.err - p.a)) < Math.max(.05, 6 / d) && d < 165 && p.heat < .82; return aim(B, p, I, a + A.err); } } }
    if (mustHome) return land(B, p, A, I);
    // over there: to the start of the run, at the height this pilot likes
    if (p.load === 'gun') { tx = at(p.side, 1500); ty = 170; } else { // straight over the targets, out the other side, round and over them again
      const top = 110 + A.mood * 110; ty = ground(e) + top; A.run = A.run || w; if ((p.x - e) * A.run > 260) { A.run = -A.run; p.passed = 1; } tx = p.x + A.run * 500;
      if (over(p) && (e - p.x) * f > 60 && f === A.run && rnd(B) < k.runs * .08) I.look = true; }
    const sl = cl((ty - p.y) / 160, -.4, .3); return aim(B, p, I, tx > p.x ? sl : Math.PI - sl); }
  function near(B, p) { let b = null, d = 700; for (const q of B.planes) if (q.side !== p.side && flying(q)) { const e = Math.hypot(q.x - p.x, q.y - p.y) * (q.top ? .7 : 1); if (e < d) { d = e; b = q; } } return b; }
  function aim(B, p, I, want) { // point the nose there: turn round when that is quicker than pulling round
    if (p.turn) return 0; if (!upright(p) && Math.abs(p.w) < .4) { I.turn = true; return 0; } const df = wrap(want - p.a); if (p.v < 27 && Math.sin(p.a) > -.1) return -.6 * Math.sign(p.up * Math.cos(p.a)) * p.up * p.up;
    if (Math.abs(df) > 2.1 && Math.abs(Math.sin(p.a)) < .6 && alt(p) > 14) { I.turn = true; return 0; } return cl(df * 5 * p.up, -1, 1); }
  function land(B, p, A, I) {
    const h = home(p.side), w = way(p.side), f = Math.cos(p.a) >= 0 ? 1 : -1, d = (h + w * 120 - p.x) * -w; // metres still to go, flying home
    if (d < -150 || (d < 200 && p.y - E > 60)) { A.round = B.t + 8; } if (A.round > B.t) { if ((p.x - h) * w > 700) A.round = 0; return aim(B, p, I, w > 0 ? cl((100 - p.y) / 160, -.3, .25) : Math.PI - cl((100 - p.y) / 160, -.3, .25)); }
    if (d > 750) { const sl = cl((130 - p.y) / 160, -.35, .3); return aim(B, p, I, w > 0 ? Math.PI - sl : sl); }
    A.landing = true; const ty = Math.max(E + (d > 0 ? d * .12 : 0) + 1, d > 60 ? ground(p.x) + 9 : 0), low = p.y - E < 7 && d < 40, sl = low ? -.045 : cl((ty - p.y) / 45, -.28, .16) - .06; I.t = p.v > (low ? 26 : 34) ? 0 : p.v < 30 ? 1 : .45; return f === -w ? cl(wrap((w > 0 ? Math.PI - sl : sl) - p.a) * 6 * p.up, -1, 1) : aim(B, p, I, w > 0 ? Math.PI : 0); }

  // ---------- the whole thing ----------
  const NONE = {};
  function step(B, inputs) {
    if (B.over) return; B.t += DT; friends(B); for (const p of B.planes) if (owns(B, p)) fly(B, p, p.bot || (inputs && inputs[p.id] === 'bot') ? think(B, p) : (inputs && inputs[p.id]) || NONE);
    bullets(B); flak(B); drops(B); if (B.t >= B.secs) B.over = true; }
  const near2 = (B, p, f) => { const m = B.bomber[1 - p.side], d = m && (m.x - p.x) * f; return m && m.hp > 0 && d > 0 && d < 320 || B.planes.some(q => q.side !== p.side && flying(q) && Math.hypot(q.x - p.x, q.y - p.y) < 180); }; // somebody more important in front
  const carAhead = (B, p) => { const f = Math.cos(p.a) >= 0 ? 1 : -1; return Math.abs(p.x - home(p.side)) > 330 && alt(p) < 150 && !near2(B, p, f) && B.cars[1 - p.side].find(c => c.hp > 0 && !c.home && (c.x - p.x) * f > 40 && (c.x - p.x) * f < 300); };
  // what the pilot should do next, in one line. Used on screen and by nobody else
  function next(B, p) {
    const w = way(p.side), dirOK = Math.cos(p.a) * w > 0, away = Math.round(Math.abs(p.x - home(p.side)) * 3.281 / 100) * 100, e = zone(1 - p.side), far = Math.round(Math.abs(e - p.x) * 3.281 / 100) * 100, home1 = p.film.length ? `${p.film.length} photo${p.film.length > 1 ? 's' : ''}. Land at home and each is worth ${PTS.photo}` : null;
    if (p.st === 'gone') return p.alive ? 'You walk home. Next plane in a moment' : 'The next pilot is climbing in'; if (p.st === 'chute') return 'You got out'; if (p.st === 'burn') return alt(p) > 40 ? 'JUMP!' : 'Too low to jump';
    if (p.st === 'field') { if (p.landed && !p.full && p.lives >= 0 && p.v < 1) return 'Mending and loading. Three seconds'; if (p.landed && !p.full && p.v >= 1) return p.thr > .5 && p.v > 24 ? 'Nose up to go round again' : p.thr > .05 ? 'Engine off to stop' : 'Rolling to a stop'; return !dirOK ? 'Turn round: the front is the other way' : p.v < 1 ? 'Start the engine' : p.v > 28 ? 'Nose up' : 'Wait for 55 knots'; }
    if (p.top) return p.load === 'bomb' ? (p.n ? 'Ring on a target, then drop' : 'No bombs left') : p.load === 'cam' ? (alt(p) > SHARP ? 'Too high for a sharp picture. Look up and get under 750 feet' : p.n ? 'Target in the frame, then take the picture' : 'No film left') : 'Nothing to drop. Look up again';
    const own = Math.abs(p.x - home(p.side)) < FIELD + 60; if (p.v < STALL) return own && alt(p) < 45 ? alt(p) > 8 ? 'Too slow: engine on' : 'Nose level, let it sink' : 'Too slow: nose down'; if (!upright(p) && Math.abs(p.w) < .3) return 'You are upside down. Turn round rolls you upright'; if (p.jam > 0) return `Gun jammed, ${Math.ceil(p.jam)}`;
    const car = p.ammo > 0 && p.hp > spec(p).hp * .35 && carAhead(B, p); if (car && alt(p) < 45 && Math.sin(p.a) < -.12) return 'Pull up now!';
    if (car && !B.shells.some(h => h.to === p.id && h.t < h.T)) return 'Their car on the road! Nose down, shoot, pull up';
    const here = Math.abs(p.x - home(p.side)) < FIELD + 60, need = p.film.length && (!p.n || p.film.length > 1) || p.hp < spec(p).hp * .35;
    if ((p.landing || need) && dirOK === false) { const y = path(p.side, p.x); if (y) return p.y > y + 55 ? 'Too high: engine off, nose down to the white dots' : p.y > y + 14 ? 'Above the white dots: engine off, nose down a little' : p.y < y - 12 ? (p.thr > .5 ? 'Below the white dots: nose up a little' : 'Below the white dots: engine on') : p.v > 40 ? 'On the white dots. Engine off to slow down' : 'On the white dots. Keep it there'; if (alt(p) < 40) return p.v > 42 ? 'Too fast to land: engine off' : 'Engine off, nose level, let it sink'; }
    if (B.shells.some(h => h.to === p.id && h.t < h.T)) return 'Ground guns! Weave up and down, or climb';
    if (need && (here || (p.x - home(p.side)) * w < 0)) return 'Your field is below. Turn round when you are past it, and come down along the white dots';
    if (p.hp < spec(p).hp * .35) return `Badly hit. Home is ${away} feet ${w > 0 ? 'left' : 'right'}`; if (p.film.length && (!p.n || p.film.length > 1)) return home1 + `, ${away} feet ${w > 0 ? 'left' : 'right'}`;
    if (p.ammo <= 0) return 'No bullets. Land at home for more';
    const f = Math.cos(p.a) >= 0 ? 1 : -1, left = B.targets[1 - p.side].filter((q, i) => p.load === 'cam' ? !p.film.includes(i) : q.gone <= B.t), ahead = left.some(q => (q.x - p.x) * f > (p.load === 'bomb' ? lead(p) : 25) + 12);
    if (p.load !== 'gun' && p.n && over(p) && ahead && !(p.load === 'cam' && alt(p) > SHARP)) return 'Targets below. Look down now';
    if (p.load === 'bomb' && !p.n) return `Bombs gone. Shoot, or go home for more, ${away} feet`;
    if (p.load !== 'gun' && !left.length) return `All their targets are down. New ones in ${Math.ceil(Math.max(1, Math.min(...B.targets[1 - p.side].map(q => q.gone)) - B.t))} seconds`;
    if (p.load !== 'gun' && over(p) && !ahead) return 'Past them. Turn round for another run';
    if (p.load === 'cam' && alt(p) > SHARP && Math.abs(e - p.x) < 1000) return `Too high for photos. Get under 750 feet, targets in ${far} feet`;
    if (p.load !== 'gun') return Math.abs(e - p.x) < LOOK && !upright(p) ? 'Level out to look down' : `Their targets: ${far} feet ${e > p.x ? 'right' : 'left'}`;
    const bl = B.balloon[1 - p.side], bm = B.bomber[1 - p.side]; if (bm && bm.hp > 0 && (!bm.home || Math.abs(bm.x - p.x) < 600) && !(bl.hp > 0 && Math.abs(bl.x - p.x) < Math.abs(bm.x - p.x))) return `Their bomber: ${Math.round(Math.abs(bm.x - p.x) * 3.281 / 100) * 100} feet ${bm.x > p.x ? 'right' : 'left'}`; return bl.hp > 0 ? `Their balloon: ${Math.round(Math.abs(bl.x - p.x) * 3.281 / 100) * 100} feet ${bl.x > p.x ? 'right' : 'left'}` : 'Look for somebody to shoot'; }
  const path = (s, x) => { const d = (x - home(s)) * way(s) - 150; return d < 0 || d > 850 ? null : E + 2 + d * GLIDE; }; // the way down to a side's own field
  const api = { path, DT, LEN, FRONT, SECS, FIELD, E, SIDES, PLANES, LOADS, PTS, GUN, FLAK, SKILL, TR, ZONE, LOOK, BOMBER, CAR, carAhead, BR, BHP, STALL, home, way, at, zone, ground, alt, flying, upright, over, lead, scatter, fallT, spec, by, battle, step, emit, apply, ghostShot, fresh, next, owns, wrap, face, cl, rnd, gauss, engine, wing, shoot, passed, aim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickAces = api;
})(typeof window !== 'undefined' ? window : globalThis);
