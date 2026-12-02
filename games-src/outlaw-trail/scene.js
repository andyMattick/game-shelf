/* Outlaw Trail — the real-time levels: the heist and the getaway. A fixed-step simulation (20 ticks a second) with
 * the run's seeded random generator, so a level replays exactly from its start and the orders given at each tick.
 * Positions are in tiles (floats); the tile grid underneath is only for pathfinding, line of sight and cover.
 * No DOM. window.OTScene in the browser, module.exports in Node. The bots that drive guards, lawmen and the posse
 * are in bots.js; the renderer reads the scene and its fx list (render.js). */
(function (root) {
  'use strict';
  const C = root.OTContent || require('./content.js');
  const E = () => root.OT || require('./engine.js');
  const Bots = () => root.OTBots || require('./bots.js');
  const D = () => root.OTDeck || require('./deck.js');
  const TPS = 20, DT = 1 / TPS;
  // the cards' effects on a scene (deck.js): smoke clouds, timers on units and on the scene
  const inSmoke = (sc, p) => !!(sc.smokes && sc.smokes.some(s => s.until > sc.t && Math.hypot(p.x - s.x, p.y - s.y) <= s.r));

  // ---------- tiles ----------
  // d a closed door (walk through it, can't see through it), h a hiding spot (a closet, a curtain, under the stairs:
  // nobody sees you in it unless they walk right up), P a pillar, z stairs; getaways: H a building, A an arroyo drop,
  // b a bridge, v a rail crossing, Y a train across it
  const BLOCK = new Set('#=TrRcLS$BK~wPHAY'.split(''));
  const SIGHT = new Set('#LRKdPHY'.split(''));
  const FULL = new Set('#LRKSPHY'.split(''));
  const HALF = new Set('=Trc$Bwh'.split(''));
  const tile = (sc, x, y) => (x < 0 || y < 0 || x >= sc.w || y >= sc.h) ? '#' : sc.tiles[y][x];
  const setTile = (sc, x, y, c) => { const r = sc.tiles[y]; sc.tiles[y] = r.slice(0, x) + c + r.slice(x + 1); };
  const walk = (sc, x, y) => !BLOCK.has(tile(sc, x, y));
  const cost = (sc, x, y) => tile(sc, x, y) === 'g' ? 2 : 1;
  const T = v => Math.floor(v);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function los(sc, x0, y0, x1, y1) { // tile coords; true if nothing blocks sight between
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy, x = x0, y = y0;
    while (!(x === x1 && y === y1)) {
      const e2 = 2 * err; if (e2 > -dy) { err -= dy; x += sx; } if (e2 < dx) { err += dx; y += sy; }
      if (x === x1 && y === y1) break;
      if (SIGHT.has(tile(sc, x, y))) return false;
    }
    return true;
  }
  const seeLine = (sc, a, b) => los(sc, T(a.x), T(a.y), T(b.x), T(b.y)) || los(sc, T(b.x), T(b.y), T(a.x), T(a.y));

  // cover for a target against a shooter: the tiles next to the target on the shooter's side
  function coverOf(sc, tgt, from) {
    const tx = T(tgt.x), ty = T(tgt.y), dx = Math.sign(T(from.x) - tx), dy = Math.sign(T(from.y) - ty);
    if (dist(tgt, from) < 1.6) return 0;
    let best = 0;
    for (const [cx, cy] of [[tx + dx, ty], [tx, ty + dy], [tx + dx, ty + dy]]) {
      if (cx === tx && cy === ty) continue;
      const c = tile(sc, cx, cy);
      if (FULL.has(c)) best = Math.max(best, 40); else if (HALF.has(c)) best = Math.max(best, 25);
    }
    if (tgt.mounted && best === 40) best = 25; // a rider sits above most cover
    return best;
  }
  function hitChance(sc, a, b) {
    const d = dist(a, b);
    let p = a.aim - 4 * Math.max(0, d - 1) - coverOf(sc, b, a);
    if (a.side === 'gang' && sc.units.some(o => o !== a && o.side === 'gang' && o.k === 'doc' && up(o, 'c_steady') && !o.down && !o.dead && !o.out && dist(o, a) <= 3)) p += 10;
    if (a.qdUntil > sc.t) p += a.qdAim || 20;
    if (a.side === 'gang' && sc.rallyUntil > sc.t) p += sc.rallyAim || 15;
    if (a.pinUntil > sc.t) p -= 25;
    if (inSmoke(sc, b) || inSmoke(sc, a)) p -= 30;
    if (a.path && a.path.length) p -= a.mounted ? 5 : 15;
    if (a.mounted) p -= 5;
    if (b.side !== 'gang' && !b.aware) p += 15;
    if (b.down) p += 20;
    return Math.max(5, Math.min(95, Math.round(p)));
  }

  // ---------- pathfinding (8 directions, no corner cutting) ----------
  function path(sc, sx, sy, tx, ty, maxN) {
    if (!walk(sc, tx, ty)) return null;
    const W = sc.w, N = W * sc.h, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [sy * W + sx]; g[sy * W + sx] = 0; let n = 0;
    const h = i => { const x = i % W, y = (i / W) | 0; const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    while (open.length) {
      let bi = 0, bf = 1e9; for (let k = 0; k < open.length; k++) { const f = g[open[k]] + h(open[k]); if (f < bf) { bf = f; bi = k; } }
      const i = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (closed[i]) continue; closed[i] = 1;
      const x = i % W, y = (i / W) | 0;
      if (x === tx && y === ty) { const out = []; let k = i; while (k !== sy * W + sx) { out.push([k % W + 0.5, ((k / W) | 0) + 0.5]); k = from[k]; } return out.reverse(); }
      if (++n > (maxN || 4000)) return null;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy;
        if (!walk(sc, nx, ny)) continue;
        if (dx && dy && (!walk(sc, x + dx, y) || !walk(sc, x, y + dy))) continue;
        const j = ny * W + nx; if (closed[j]) continue;
        const ng = g[i] + (dx && dy ? 1.414 : 1) * cost(sc, nx, ny);
        if (ng < g[j]) { g[j] = ng; from[j] = i; open.push(j); }
      }
    }
    return null;
  }
  // a free walkable tile next to (x, y) closest to the unit
  // (only tiles the unit can actually walk to: a tile on the far side of a wall doesn't count)
  function besideTile(sc, u, x, y, range) {
    range = range || 1; const cand = [];
    for (let dy = -range; dy <= range; dy++) for (let dx = -range; dx <= range; dx++) {
      const nx = x + dx, ny = y + dy; if ((!dx && !dy) || !walk(sc, nx, ny)) continue;
      if (range === 1 && dx && dy && (!walk(sc, x + dx, y) && !walk(sc, x, y + dy))) continue;
      const occ = sc.units.some(o => o !== u && o.active && !o.path && T(o.x) === nx && T(o.y) === ny);
      cand.push([Math.hypot(u.x - nx - 0.5, u.y - ny - 0.5) + (occ ? 4 : 0), nx, ny]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const ux = T(u.x), uy = T(u.y);
    for (let i = 0; i < cand.length && i < 8; i++) { const [, nx, ny] = cand[i]; if ((nx === ux && ny === uy) || path(sc, ux, uy, nx, ny, 3000)) return [nx, ny]; }
    return null;
  }
  function goTo(sc, u, tx, ty) {
    if (T(u.x) === tx && T(u.y) === ty) { const off = Math.hypot(u.x - tx - 0.5, u.y - ty - 0.5) > 0.05; u.path = off ? [[tx + 0.5, ty + 0.5]] : null; return true; }
    const p = path(sc, T(u.x), T(u.y), tx, ty); u.path = p && p.length ? p : null; return !!u.path;
  }

  // ---------- units ----------
  const up = (u, id) => !!(u && u.ups && u.ups.includes(id));
  const outlawOf = (st, u) => st.crew.find(c => c.id === u.oid);
  // sticks of dynamite this outlaw can use: their own powder (Own powder) first, then what they carry
  const dynN = (st, u) => (u.powder || 0) + E().gearN(outlawOf(st, u), 'dynamite') + E().gearN(outlawOf(st, u), 'nitro');
  // returns 'nitro' when the charge was nitroglycerin (it blasts like a Demolitions man's)
  function useDyn(st, u) { if (u.powder > 0) { u.powder--; return true; } if (E().useGear(outlawOf(st, u), 'nitro')) return 'nitro'; return E().useGear(outlawOf(st, u), 'dynamite'); }
  const canPick = (st, u) => u.k === 'hands' || up(u, 'safecrack') || E().gearN(outlawOf(st, u), 'picks') > 0;
  // how fast this outlaw cracks a safe (work per second; a safe needs 6, a strongbox 2)
  function crackRate(st, u) {
    let r = u.k === 'hands' ? CRACK.hands + 0.3 * (u.level - 1) : u.k === 'demo' ? CRACK.demo : CRACK.base;
    if (u.k !== 'hands' && up(u, 'safecrack')) r = Math.max(r, CRACK.safecrack);
    if (up(u, 'hd_master')) r *= 1.4;
    if (E().gearN(outlawOf(st, u), 'picks')) r *= 1.5;
    const sc = st.scene; if (sc && sc.fastUntil > sc.t) r *= sc.fastF || 1.6;
    return r;
  }
  const CRACK = { base: 0.9, demo: 1.0, safecrack: 1.15, hands: 1.25 };
  let uidN = 0;
  function mkUnit(sc, o) { const u = Object.assign({ id: 'u' + (++sc.nid), path: null, ord: null, busy: null, cd: 0, face: 0, active: true, kills: 0, px: o.x, py: o.y }, o); u.px = u.x; u.py = u.y; sc.units.push(u); return u; }
  function gangUnit(st, sc, o, x, y, chase) {
    const S = E().stat;
    const G = k => E().gearN(o, k) > 0;
    const u = mkUnit(sc, { side: 'gang', k: o.role, oid: o.id, name: o.name, x: x + 0.5, y: y + 0.5, hp: Math.max(1, o.hp), max: o.maxHp, aim: S(o, 'aim'), range: S(o, 'range'),
      speed: 2.3 + 0.3 * (S(o, 'speed') - 4), carry: S(o, 'carry'), rel: (o.role === 'sniper' || G('rifle') ? 2.2 : o.trait === 'quick' ? 1.0 : 1.3) * (G('colt') ? 0.7 : 1), bags: 0, loot: 0,
      trait: o.trait, level: o.level, lucky: o.trait === 'lucky', face: chase ? 0 : -Math.PI / 2, hold: o.char === 'bart', never: o.char === 'bart', // Black Bart's shotgun was never loaded
      ups: (o.ups || []).slice(), fastHorse: G('horse'), rope: G('rope') });
    if (!chase) {
      if (o.role === 'demo') u.powder = up(u, 'd_powder') ? 2 : 1; // his own powder: a free stick every job (two with Own powder)
      if (G('disguise')) { E().useGear(o, 'disguise'); u.disguise = true; } // a disguise is worn for this one job
    }
    if (chase) { u.mounted = true; u.thorough = G('thorough'); u.horse = (st.crew.some(c => c.status === 'ok' && c.role === 'wrangler') ? 3 : 2) + (u.fastHorse ? 1 : 0) + (u.thorough ? 2 : 0); u.horse0 = u.horse; }
    return u;
  }
  function npcUnit(sc, k, x, y, face, extra) {
    const N = C.NPCS[k];
    return mkUnit(sc, Object.assign({ side: N.kind === 'civ' ? 'civ' : 'law', k, name: N.name, x: x + 0.5, y: y + 0.5, hp: N.hp, max: N.hp, range: k === 'hunter' || k === 'named' ? 8 : 7,
      speed: N.speed * 0.42, sight: N.sight, aim: N.aim + (N.kind === 'law' && sc.lawAim ? sc.lawAim : 0), rel: { guard: 1.8, deputy: 1.6, pink: 1.4, cav: 1.6, hunter: 1.2, named: 1.0 }[k] || 2, st: 'calm', face, aware: false, watch: 0, think: (sc.nid * 3) % 10 }, extra || {}));
  }
  const FACE = { N: -Math.PI / 2, S: Math.PI / 2, E: 0, W: Math.PI };
  const gang = sc => sc.units.filter(u => u.side === 'gang');
  const activeGang = sc => sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead && !u.down);
  const hostile = u => u.side === 'law' && u.active && !u.dead && u.st !== 'out' && u.st !== 'gone';

  // ---------- new heist ----------
  function newHeist(st, t, ids) {
    const tpl = C.MAPS[t.map];
    const sc = { mode: 'heist', kind: t.type, name: tpl.name, w: tpl.tiles[0].length, h: tpl.tiles.length, tiles: tpl.tiles.slice(), units: [], loot: [], drops: [], bombs: [],
      t: 0, nid: 0, susp: 0, alarm: false, alarmT: 0, waves: t.waves.slice(), waveI: 0, nextWave: 0, extra: 0, planUntil: 0, planUsed: false,
      rec: { kills: { guard: 0, law: 0, civ: 0 }, dyn: 0, doors: 0, shots: 0, hurtCiv: 0 }, fx: [], log: [], orders: [], over: false, combat: false };
    st.scene = sc; vsInit(st, sc);
    ids.forEach((id, i) => { const o = st.crew.find(c => c.id === id); const [x, y] = tpl.crew[i]; gangUnit(st, sc, o, x, y, false); });
    for (const n of tpl.npcs) npcUnit(sc, n.k, n.at[0], n.at[1], FACE[n.f], { route: n.route ? n.route.map(p => p.slice()) : null, ri: 0, wait: 0, home: n.at.slice() });
    t.posted.forEach((k, i) => { const p = tpl.posts[i % tpl.posts.length]; npcUnit(sc, k, p[0], p[1], FACE[p[2]], { home: [p[0], p[1]], posted: true }); });
    const shares = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) { const c = tile(sc, x, y); if (C.LOOT[c]) shares.push([x, y, c]); }
    const tot = shares.reduce((a, s) => a + C.LOOT[s[2]].share, 0);
    for (const [x, y, c] of shares) { const L = C.LOOT[c], value = t.loot * L.share / tot; sc.loot.push({ x, y, c, bags: L.bags, val: Math.round(value / L.bags), need: L.need, work: 0, open: L.need === 0 }); }
    // the catch (found by scouting or not, it's there)
    sc.req = t.req || null; sc.iron = [];
    if (t.req === 'timelock') for (const L of sc.loot) if (L.c === 'S') L.lock = 'dyn';
    if (t.req === 'clerkkey') for (const L of sc.loot) if (L.c === 'B') L.lock = 'key';
    if (t.req === 'ironcar') { for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (tile(sc, x, y) === 'L' && sc.loot.some(L => L.c === 'S' && Math.abs(L.x - x) <= 4)) sc.iron.push(x + ',' + y); }
    sc.planLeft = activeGang(sc).some(u => up(u, 'br_plan2')) ? 2 : 1;
    D().begin(st, sc);
    say(sc, null, `${tpl.name}. ${ids.length} outlaws. Look first: who can see where?` + (t.req && t.reqKnown ? ` Remember: ${C.REQS[t.req].name.toLowerCase()}.` : ''));
    return sc;
  }

  // ---------- new getaway (chase) ----------
  function newChase(st, opt) {
    const job = st.job, tgt = job.target;
    let kind = tgt ? C.JOBS[tgt.type].getaway : ({ canyon: 'canyon', rail: 'rail', crossing: 'river', junction: 'rail', rivertown: 'river' }[E().here(st).type] || 'desert');
    const Z = C.SIZES[(tgt && tgt.size) || 'medium'];
    const W = opt.ambush ? 70 : Z.chase, H = 11;
    const sc = { mode: 'chase', kind, name: C.GETAWAYS[kind].name, ambush: !!opt.ambush, w: W, h: H, tiles: [], units: [], loot: [], drops: [], bombs: [], t: 0, nid: 0, susp: 0,
      alarm: true, alarmT: 0, waves: [], waveI: 0, rec: { kills: { guard: 0, law: 0, civ: 0 }, dyn: 0, doors: 0, shots: 0, hurtCiv: 0, lostBags: 0, hunterDown: false }, fx: [], log: [], orders: [], over: false, combat: true,
      queue: [], size: (tgt && tgt.size) || 'medium' };
    st.scene = sc; vsInit(st, sc);
    if (!opt.ambush && tgt && ['town', 'rivertown', 'junction'].includes(E().here(st).type) && kind !== 'river') { sc.town = true; sc.name = 'Out of ' + E().here(st).name + ' by Main Street'; }
    genTerrain(st, sc, C.GETAWAYS[kind]);
    const rows = [5, 4, 6, 3, 7];
    const x0 = opt.ambush ? 14 : 5;
    job.riders.forEach((r, i) => {
      const o = st.crew.find(c => c.id === r.id); let x = x0 - (i % 2), y = rows[i % rows.length];
      while (!walk(sc, x, y)) y = (y + 1) % H;
      const u = gangUnit(st, sc, o, x, y, true); u.bags = r.bags || 0; u.loot = r.loot || 0; u.bagVal = u.bags ? u.loot / u.bags : 0;
    });
    sc.sure = activeGang(sc).some(u => u.k === 'wrangler' && up(u, 'wr_sure'));
    Bots().posseFor(st, sc, opt);
    // a rifleman on the road (the catch): a Sniper or a long rifle takes him off the ridge before you ride; otherwise he's up there
    if (tgt && tgt.req === 'rifleman') {
      const g = activeGang(sc);
      const shot = g.find(u => u.k === 'sniper') || g.find(u => E().gearN(outlawOf(st, u), 'rifle'));
      if (shot) { sc.rec.rifleman = 'beaten'; say(sc, shot, 'I see the rifleman on the ridge. He won\'t trouble us.'); }
      else {
        const rx = Math.floor(W * 0.42), topSide = E().rand(st) < 0.5; let ry = topSide ? 0 : H - 1; while (!walk(sc, rx, ry) && ry > 0 && ry < H - 1) ry += topSide ? 1 : -1; const ny = ry + (topSide ? 1 : -1);
        setTile(sc, rx, ry, '_'); setTile(sc, rx, ny, 'r'); // he lies behind a rock on the ridge
        const r = npcUnit(sc, 'rifleman', rx, ry, Math.PI, { st: 'alert', aware: true, fixed: true });
        r.range = 10; sc.rec.rifleman = 'there'; say(sc, null, 'A rifleman on the ridge ahead covers the road!');
      }
    }
    flowField(sc);
    D().begin(st, sc);
    // nobody starts boxed in (a pocket of rocks, cactus and a wagon): move them to the nearest square with a way out
    for (const u of activeGang(sc)) {
      if (sc.flow[T(u.y) * W + T(u.x)] < 1e9) continue;
      let best = null, bd = 1e9;
      for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) if (sc.flow[y * W + x] < 1e9 && !sc.units.some(o => o !== u && T(o.x) === x && T(o.y) === y)) { const d = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y); if (d < bd) { bd = d; best = [x, y]; } }
      if (best) { u.x = u.px = best[0] + 0.5; u.y = u.py = best[1] + 0.5; }
    }
    say(sc, null, opt.ambush ? `Ambush! ${st.marshal.name}'s posse. Ride for it!` : `${sc.name}. Ride right to the hideout. The posse is coming.`);
    return sc;
  }
  function genTerrain(st, sc, G) {
    const R = () => E().rand(st), W = sc.w, H = sc.h;
    const rows = []; for (let y = 0; y < H; y++) rows.push(new Array(W).fill('_'));
    if (G.walls) {
      let top = 1, bot = 1;
      for (let x = 0; x < W; x++) {
        if (x % 4 === 0) { top = Math.max(1, Math.min(3, top + (R() < 0.5 ? -1 : 1))); bot = Math.max(1, Math.min(3, bot + (R() < 0.5 ? -1 : 1))); if (top + bot > 5) bot = 5 - top; }
        for (let y = 0; y < top; y++) rows[y][x] = '#';
        for (let y = H - bot; y < H; y++) rows[y][x] = '#';
      }
    }
    if (G.rail) for (let x = 0; x < W; x++) rows[2][x] = '|';
    for (let y = 0; y < H; y++) for (let x = sc.town ? 30 : 10; x < W - 3; x++) {
      if (rows[y][x] !== '_' && rows[y][x] !== '|') continue;
      const r = R();
      if (r < G.rock) rows[y][x] = R() < 0.15 ? 'R' : 'r';
      else if (r < G.rock + G.cactus) rows[y][x] = 'c';
      else if (r < G.rock + G.cactus + G.wagon) rows[y][x] = 'w';
      else if (r < G.rock + G.cactus + G.wagon + G.gully) { for (let k = 0; k < 3; k++) if (x + k < W - 3 && rows[y][x + k] === '_') rows[y][x + k] = 'g'; }
    }
    // riding out of town (Andy, Nov 29: "something like the ford for riding out of town"): Main Street between the
    // storefronts, a wagon across half the street, the rail crossing (a freight train is due), then the bridge over the arroyo
    if (sc.town) {
      for (let x = 0; x < 30; x++) for (let y = 0; y < H; y++) rows[y][x] = '_';
      for (let x = 0; x < 15; x++) { rows[0][x] = rows[1][x] = rows[H - 1][x] = rows[H - 2][x] = 'H'; }
      for (const x of [4, 9]) { rows[1][x] = '_'; rows[H - 2][x] = '_'; } // gaps between the buildings (dead ends, but cover)
      for (const [x, y] of [[3, 2], [7, 2], [12, 2], [5, H - 3], [11, H - 3]]) rows[y][x] = 'T'; // hitching rails and crates on the boardwalk
      const wy = R() < 0.5 ? 2 : H - 6; for (let y = wy; y < wy + 4; y++) rows[y][10] = 'w'; // a freight wagon across half the street
      for (let y = 0; y < H; y++) rows[y][17] = 'v'; // the rail crossing
      const by = 2 + Math.floor(R() * (H - 6)); for (let y = 0; y < H; y++) for (let x = 23; x < 26; x++) rows[y][x] = (y >= by && y < by + 3) ? 'b' : 'A'; // the arroyo and its bridge
      sc.train = { x: 17, at: Math.floor((4 + R() * 3) * TPS), dur: 7 * TPS, state: 0 };
    }
    if (G.ford) { const fx = Math.floor(W * 0.5); const f0 = 3 + Math.floor(R() * 4); for (let y = 0; y < H; y++) for (let x = fx; x < fx + 4; x++) rows[y][x] = (y >= f0 && y < f0 + 3) ? 'g' : '~'; }
    for (let y = 0; y < H; y++) if (rows[y][W - 1] !== '#' && rows[y][W - 1] !== '~') rows[y][W - 1] = 'E';
    sc.tiles = rows.map(r => r.join(''));
    // keep it passable: carve a lane if the far side can't be reached from the start
    const ok = () => { const p = path(sc, 4, 5, W - 1, 5, 20000); return !!p; };
    if (!walk(sc, W - 1, 5) || !ok()) { for (let x = 0; x < W; x++) { const c = tile(sc, x, 5); if (BLOCK.has(c)) setTile(sc, x, 5, c === '~' ? 'g' : '_'); } setTile(sc, W - 1, 5, 'E'); }
  }
  // distance to the far edge from every tile (riders gallop down this)
  function flowField(sc) {
    const W = sc.w, N = W * sc.h, d = new Array(N).fill(1e9), q = [];
    for (let y = 0; y < sc.h; y++) if (tile(sc, W - 1, y) === 'E') { d[y * W + W - 1] = 0; q.push(y * W + W - 1); }
    for (let qi = 0; qi < q.length; qi++) { // costs are 1 or 2: a simple relaxing queue is enough
      const i = q[qi], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!walk(sc, nx, ny)) continue; const j = ny * W + nx, nd = d[i] + cost(sc, nx, ny);
        if (nd < d[j]) { d[j] = nd; q.push(j); }
      }
    }
    sc.flow = d;
  }

  // ---------- speech and fx ----------
  function fx(sc, o) { o.t = sc.t; o.seq = sc.fxSeq = (sc.fxSeq || 0) + 1; sc.fx.push(o); if (sc.fx.length > 400) sc.fx.splice(0, 200); }
  function say(sc, u, text) { fx(sc, { k: 'say', id: u ? u.id : null, text }); sc.log.push({ t: sc.t, text }); if (sc.log.length > 40) sc.log.shift(); }

  // ---------- noise, suspicion, alarm ----------
  function noise(st, sc, x, y, r, amt, why) {
    fx(sc, { k: 'noise', x, y, r });
    if (sc.alarm) return;
    sc.susp += amt;
    for (const n of sc.units) if (n.side === 'law' && n.st === 'calm' && Math.hypot(n.x - x, n.y - y) <= r) { n.st = 'look'; n.look = { x: T(x), y: T(y), until: sc.t + 7 * TPS }; n.path = null; say(sc, n, why ? 'What was that?' : 'Hm?'); }
    if (sc.susp >= 100) raiseAlarm(st, sc, why || 'noise');
  }
  function raiseAlarm(st, sc, why) {
    if (sc.alarm) return;
    sc.alarm = true; sc.alarmT = sc.t; sc.susp = 100; sc.combat = true;
    const brains = activeGang(sc).some(u => u.k === 'brains');
    sc.nextWave = sc.t + (brains ? 17 : 12) * TPS + (activeGang(sc).some(u => up(u, 'br_slow')) ? 5 * TPS : 0) + (sc.charms && sc.charms.includes('tinstar') ? 3 * TPS : 0);
    sc.everAlarm = true;
    for (const n of sc.units) {
      if (n.side === 'law' && n.st !== 'out' && n.st !== 'dead' && n.st !== 'gone') { n.st = 'alert'; n.aware = true; n.path = null; n.think = 0; }
      if (n.side === 'civ' && n.st !== 'out' && n.st !== 'dead' && n.st !== 'gone' && !(n.st === 'talk' && sc.corridoUntil > sc.t)) { n.st = 'flee'; n.path = null; }
    }
    // "Hands up!": a lawman caught up close by two or more outlaws may give up (a Bulk makes it likelier)
    if (sc.mode === 'heist') for (const n of sc.units) {
      if (n.side !== 'law' || n.st !== 'alert' || !n.active) continue;
      const near = activeGang(sc).filter(g => dist(g, n) <= 4 && seeLine(sc, g, n));
      if (near.length < 2) continue;
      const p = 0.3 + (near.some(g => g.k === 'bulk') ? 0.3 : 0) + (C.NPCS[n.k].kind === 'guard' ? 0.1 : 0) - (n.k === 'pink' || n.k === 'hunter' ? 0.2 : 0);
      if (E().rand(st) < p) { n.st = 'out'; n.active = false; n.path = null; n.tied = true; n.surrender = true; say(sc, n, 'Don\'t shoot! I give up!'); }
    }
    if (sc.mode === 'heist') D().onAlarm(st, sc);
    fx(sc, { k: 'alarm', why }); fx(sc, { k: 'pause', why: 'alarm' });
    say(sc, null, { shot: 'A gunshot! The alarm is up.', boom: 'Dynamite! The whole town heard it.', seen: 'They\'ve seen enough. The alarm is up!', shout: 'Someone shouted for help. The alarm is up!' }[why] || 'The alarm is up!');
  }
  // what makes an outlaw look wrong to a witness
  function suspicious(sc, u) {
    if (u.badgeUntil > sc.t || sc.badgeAllUntil > sc.t) return false;
    if (tile(sc, T(u.x), T(u.y)) === ',') return true;
    if (u.bags > 0) return true;
    if (u.busy && ['grab', 'crack', 'pick', 'force', 'knock', 'blast', 'throw'].includes(u.busy.kind)) return true;
    return false;
  }
  function canSee(sc, n, u) {
    const d = dist(n, u); if (d > n.sight) return false;
    if (u.side === 'gang' && d > 1.6 && tile(sc, T(u.x), T(u.y)) === 'h') return false; // hiding: only seen from right up close
    if (d > 1.6 && sc.smokes && sc.smokes.length && (inSmoke(sc, u) || inSmoke(sc, n) || smokeBetween(sc, n, u))) return false; // a smoke bomb
    if (n.st !== 'alert' && d > 1.5) { let a = Math.atan2(u.y - n.y, u.x - n.x) - n.face; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; if (Math.abs(a) > Math.PI / 4 + 0.05) return false; }
    return seeLine(sc, n, u);
  }
  function smokeBetween(sc, a, b) { for (const s of sc.smokes) { if (s.until <= sc.t) continue; const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.y - a.y) * dy) / L)); if (Math.hypot(a.x + k * dx - s.x, a.y + k * dy - s.y) <= s.r) return true; } return false; }
  function watchers(st, sc) {
    if (sc.alarm || sc.mode !== 'heist') return;
    if (sc.siestaUntil > sc.t) { for (const n of sc.units) n.seeing = 0; return; }
    const brains = activeGang(sc).some(u => u.k === 'brains');
    let add = (brains ? 0.4 : 0.8) * DT; const rates = [];
    for (const n of sc.units) {
      n.seeing = 0;
      if (n.side === 'gang' || !n.active || ['out', 'dead', 'gone', 'talk', 'flee'].includes(n.st)) continue;
      for (const u of sc.units) {
        if (u.side !== 'gang' || u.out || u.dead || !canSee(sc, n, u)) continue;
        if (u.down) { add += 40 * DT; n.seeing = 2; continue; }
        if (!suspicious(sc, u)) continue;
        let r = n.side === 'civ' ? 6 : n.k === 'pink' ? 16 : 12;
        r *= 1.25 - 0.6 * dist(n, u) / n.sight;
        if (u.trait === 'calm') r *= 0.6; if (u.trait === 'jumpy') r *= 1.5;
        if (brains) r *= 0.7; if (u.disguise) r *= 0.6; if (up(u, 'sc_ghost')) r *= 0.5;
        rates.push(r); n.seeing = 2; n.watchU = u.id; n.watch = (n.watch || 0) + DT;
      }
      if (!n.seeing) n.watch = Math.max(0, (n.watch || 0) - DT);
      // bodies
      if (n.side === 'law' && n.st !== 'alert') for (const b of sc.units) if (b.st === 'out' && !b.found && !b.tied && canSee(sc, n, b)) { b.found = true; add += 30; n.st = 'look'; n.look = { x: T(b.x), y: T(b.y), until: sc.t + 8 * TPS }; n.path = null; say(sc, n, 'Someone\'s down here!'); }
    }
    // the closest, sharpest witness counts in full; every other one adds a third
    if (rates.length) { const mx = Math.max(...rates), sum = rates.reduce((a, b) => a + b, 0); add += (mx + 0.35 * (sum - mx)) * DT; }
    if (sc.charms && sc.charms.includes('rattle')) add *= 0.85;
    sc.susp = Math.min(100, sc.susp + add);
    if (sc.susp >= 100) raiseAlarm(st, sc, 'seen');
  }

  // ---------- shooting ----------
  function shoot(st, sc, a, b, free) {
    if (!free) a.cd = a.qdUntil > sc.t ? a.rel * 0.33 : a.rel;
    const p = hitChance(sc, a, b), R = E().rand(st);
    a.face = Math.atan2(b.y - a.y, b.x - a.x);
    if (a.side === 'gang') sc.rec.shots++;
    let hit = R * 100 < p, horse = false, lucky = false;
    if (hit && b.lucky) { b.lucky = false; hit = false; lucky = true; }
    if (hit && b.side === 'gang' && sc.horseshoe > 0) { sc.horseshoe--; hit = false; lucky = true; }
    if (hit && b.mounted && b.horse > 0 && E().rand(st) < 0.3) horse = true;
    // Takedown: a sniper's shot before the alarm hits for 2 and is only heard as noise (twice a job)
    const takedown = a.side === 'gang' && a.k === 'sniper' && !sc.alarm && sc.mode === 'heist' && (a.takes || 0) < (up(a, 's_take') ? 3 : 1);
    fx(sc, { k: 'shot', from: a.id, to: b.id, x0: a.x, y0: a.y, x1: b.x, y1: b.y, hit, p, horse, lucky, quiet: takedown });
    if (a.side === 'gang' && up(a, 's_pin') && sc.mode === 'chase' && b.mounted) { b.slowUntil = sc.t + 2 * TPS; b.slowF = 0.5; }
    if (takedown) { a.takes = (a.takes || 0) + 1; if (hit && !horse && b.side !== 'gang') { b.st = 'out'; b.active = false; b.path = null; fx(sc, { k: 'knock', id: b.id }); say(sc, a, 'Winged him. He\'s out of it.'); } noise(st, sc, a.x, a.y, up(a, 's_take') ? 3 : 5, up(a, 's_take') ? 12 : 25, 'door'); if (b.side !== 'gang') b.aware = true; return; }
    if (!sc.alarm && sc.mode === 'heist') raiseAlarm(st, sc, 'shot');
    sc.combat = true;
    if (b.side !== 'gang') b.aware = true;
    if (!hit) { if (lucky) say(sc, b, 'Lucky!'); return; }
    if (horse) {
      b.horse--; fx(sc, { k: 'horse', id: b.id, dead: b.horse <= 0 });
      if (b.horse <= 0) { b.mounted = false; if (tile(sc, T(b.x), T(b.y)) !== 'E') setTile(sc, T(b.x), T(b.y), 'h'); say(sc, b, 'My horse!'); }
      return;
    }
    wound(st, sc, b, free && a.side === 'gang' && up(a, 's_over') ? 2 : 1, a);
  }
  function wound(st, sc, b, dmg, by) {
    if (b.dead || b.st === 'dead') return;
    if (b.side === 'gang') {
      if (b.down) { b.dead = true; b.down = false; fx(sc, { k: 'dead', id: b.id }); say(sc, null, `${b.name} is dead.`); fx(sc, { k: 'pause', why: 'dead' }); return; }
      b.hp -= dmg; fx(sc, { k: 'hit', id: b.id });
      if (b.hp <= 0 && up(b, 'bk_grit') && !b.gritUsed) { b.gritUsed = true; b.hp = 1; say(sc, b, 'Is that all you\'ve got?'); return; }
      if (b.hp <= 0) { const doc = sc.units.find(d => d !== b && d.side === 'gang' && d.k === 'doc' && (d.seconds || 0) < (up(d, 'c_second') ? 2 : 1) && !d.down && !d.dead && !d.out && dist(d, b) <= (up(d, 'c_second') ? 6 : 3));
        if (doc) { doc.seconds = (doc.seconds || 0) + 1; b.hp = 1; fx(sc, { k: 'heal', id: b.id }); say(sc, doc, 'Not today. Up you get!'); return; } }
      if (b.hp <= 0) { b.hp = 0; b.down = true; b.path = null; b.ord = null; b.busy = null; D().onDown(st, sc); fx(sc, { k: 'down', id: b.id }); say(sc, null, `${b.name} is down! Get them up.`); fx(sc, { k: 'pause', why: 'down' }); }
      return;
    }
    b.hp -= dmg; fx(sc, { k: 'hit', id: b.id });
    if (b.st === 'calm' || b.st === 'look' || b.st === 'talk') { if (b.side === 'law') { b.st = 'alert'; b.aware = true; } }
    if (b.hp <= 0) {
      b.hp = 0; b.st = 'dead'; b.active = false; b.path = null; fx(sc, { k: 'dead', id: b.id });
      const kind = C.NPCS[b.k].kind; sc.rec.kills[kind]++;
      if (C.MEN.includes(b.k) && !b.temp) (sc.rec.lawDead = sc.rec.lawDead || []).push(b.k);
      if (b.k === 'rifleman' && b.sharp) sc.rec.sharpDown = true;
      if (kind === 'civ') sc.rec.hurtCiv++;
      if (b.k === 'named') sc.rec.hunterDown = true;
      if (by && by.side === 'gang') by.kills++;
      if (b.bags) { sc.drops.push({ id: 'd' + (++sc.nid), x: b.x, y: b.y, bags: b.bags, val: b.bagVal || 0 }); b.bags = 0; }
    }
  }
  function fireControl(st, sc, u) {
    if (u.cd > 0) { u.cd -= DT; return; }
    if (u.side === 'gang') {
      if (u.down || u.dead || u.out || u.busy) return;
      let tgt = null;
      if (u.ord && u.ord.t === 'shoot') { const b = byId(sc, u.ord.tid); if (b && b.active && b.st !== 'dead' && b.st !== 'gone') { if (dist(u, b) <= u.range && seeLine(sc, u, b)) tgt = b; } else u.ord = null; }
      if (!tgt && sc.combat && !u.hold) {
        let bd = 1e9; for (const b of sc.units) if (hostile(b) && (sc.alarm || b.st === 'alert')) { const d = dist(u, b); if (d <= u.range && d < bd && seeLine(sc, u, b)) { bd = d; tgt = b; } }
      }
      if (tgt) shoot(st, sc, u, tgt);
      return;
    }
    if (u.side === 'law' && u.st === 'alert' && u.active) {
      let tgt = null, bd = 1e9, downT = null;
      for (const b of sc.units) if (b.side === 'gang' && !b.out && !b.dead) {
        const d = dist(u, b); if (d > u.range || !seeLine(sc, u, b)) continue;
        if (b.down) { downT = downT || b; continue; }
        if (d < bd) { bd = d; tgt = b; }
      }
      if (!tgt && downT && (u.k === 'hunter' || u.k === 'named' || E().rand(st) < 0.15)) tgt = downT;
      if (!tgt && downT) u.cd = 0.5;
      if (tgt) shoot(st, sc, u, tgt);
    }
  }
  const byId = (sc, id) => sc.units.find(u => u.id === id);

  // ---------- bombs ----------
  function boom(st, sc, b) {
    fx(sc, { k: 'boom', x: b.x, y: b.y, muffled: !!b.muffled }); sc.rec.dyn++;
    const rad = b.big ? 2.6 : 1.7;
    for (const u of sc.units) if (u.active && !u.out && u.st !== 'dead' && !u.dead && Math.hypot(u.x - b.x, u.y - b.y) <= rad) { wound(st, sc, u, 2, b.by ? byId(sc, b.by) : null); if (u.side !== 'gang' && u.st !== 'dead') u.st = u.side === 'civ' ? 'flee' : 'alert'; }
    if (b.open) {
      const [x, y] = b.open, c = tile(sc, x, y), L = sc.loot.find(l => l.x === x && l.y === y);
      // anyone but a Demolitions man uses too much powder: some of the money in a safe burns
      if (L) { if (L.lock === 'dyn' && b.demo) sc.rec.demoLock = true; L.open = true; L.work = L.need; L.lock = null; if (!b.demo && L.c === 'S') { L.val = Math.round(L.val * 0.5); L.burnt = true; say(sc, null, 'Too much powder! Some of the notes are burning.'); } }
      else if (c === 'L' || c === 'D') { setTile(sc, x, y, 'D'); if (sc.iron) sc.iron = sc.iron.filter(k => k !== x + ',' + y); }
      else if (c === '#' && x > 0 && y > 0 && x < sc.w - 1 && y < sc.h - 1) setTile(sc, x, y, '.');
    }
    // a rockslide on the getaway trail: boulders come down where it landed
    if (b.slide && sc.mode === 'chase') {
      const bx = T(b.x), by = T(b.y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = bx + dx, y = by + dy; if (x > 0 && x < sc.w - 2 && y >= 0 && y < sc.h && tile(sc, x, y) === '_' && !sc.units.some(u => !u.dead && u.st !== 'dead' && !u.out && T(u.x) === x && T(u.y) === y) && (dx + dy) % 2 === 0) setTile(sc, x, y, 'R'); }
      flowField(sc); say(sc, null, 'Rockslide! The trail behind is blocked.');
    }
    if (sc.mode === 'heist') { if (b.muffled) { say(sc, null, b.shaped ? 'A soft thump. Nobody seems to notice.' : 'A muffled thump. Did anyone hear?'); noise(st, sc, b.x, b.y, b.shaped ? 5 : 8, b.shaped ? 12 : 35, 'door'); } else raiseAlarm(st, sc, 'boom'); }
  }

  // ---------- orders ----------
  // o: { who: uid | [uids], t: 'move'|'act'|'shoot'|'stop'|'hold'|'halt'|'drop'|'plan'|'throw', x, y, kind, tid }
  // o.queue (Shift+right-click): if they're busy, the order waits in u.q and runs when the one before it is done.
  // internal: a queued order coming up (it was logged when it was given, so it isn't logged again)
  function order(st, o, internal) {
    const sc = st.scene; if (!sc || sc.over) return false;
    if (/^m_/.test(o.t)) return mOrder(st, o);
    const ids = Array.isArray(o.who) ? o.who : [o.who]; let any = false;
    if (!internal) sc.orders.push({ t: sc.t, o: JSON.parse(JSON.stringify(o)) });
    if (o.t === 'card' || o.t === 'keep' || o.t === 'cash') return D().order(st, o);
    ids.forEach((id, i) => {
      const u = byId(sc, id); if (!u || u.side !== 'gang' || u.out || u.dead || u.down) return;
      if (u.never && o.t === 'shoot') return;
      const queues = o.t === 'move' || o.t === 'act' || o.t === 'shoot' || o.t === 'throw';
      if (o.queue && queues && (u.ord || u.busy || (u.q && u.q.length))) { (u.q = u.q || []).push(Object.assign({}, o, { who: u.id, queue: false })); if (u.q.length > 6) u.q.shift(); any = true; return; }
      if (!internal && (queues || o.t === 'stop' || o.t === 'halt')) u.q = null;
      if (o.t === 'move') {
        let tx = T(o.x), ty = T(o.y);
        if (ids.length > 1 && i > 0) { const b = besideTile(sc, u, tx, ty, 1 + (i > 3 ? 1 : 0)); if (b) [tx, ty] = b; }
        if (!walk(sc, tx, ty)) { const b = besideTile(sc, u, tx, ty, 1); if (!b) return; [tx, ty] = b; }
        u.busy = null; u.ord = { t: 'move', x: tx, y: ty }; any = goTo(sc, u, tx, ty) || any;
        if (sc.mode === 'chase') u.halt = false;
      } else if (o.t === 'act') {
        if (!canAct(st, sc, u, o.kind, o)) return;
        if (o.kind !== 'throw') { // can they get there at all? (a locked door may be in the way)
          const n = o.tid ? byId(sc, o.tid) : null, tx = n ? T(n.x) : T(o.x), ty = n ? T(n.y) : T(o.y);
          const ok = o.kind === 'ride' ? (T(u.x) === tx && T(u.y) === ty) || !!path(sc, T(u.x), T(u.y), tx, ty, 3000) : (o.kind === 'talk' && u.k === 'talker') || !!besideTile(sc, u, tx, ty, 1);
          if (!ok) { sc.unreachable = sc.t; return; }
        }
        u.busy = null; u.path = null; u.ord = Object.assign({ t: 'act', kind: o.kind, x: o.x, y: o.y }, o.tid != null ? { tid: o.tid } : {}); any = true;
      } else if (o.t === 'shoot') { u.busy = null; u.ord = { t: 'shoot', tid: o.tid }; any = true; }
      else if (o.t === 'stop') { u.busy = null; u.ord = null; u.path = null; any = true; }
      else if (o.t === 'hold') { u.hold = !!o.on || !!u.never; any = true; }
      else if (o.t === 'halt') { u.halt = !!o.on; u.path = null; u.ord = null; any = true; }
      else if (o.t === 'drop') { if (u.bags > 0) { const v = u.bagVal || (u.loot / u.bags); u.bags--; u.loot -= v; sc.drops.push({ id: 'd' + (++sc.nid), x: u.x - 0.8, y: u.y, bags: 1, val: v, by: u.id, at: sc.t }); fx(sc, { k: 'drop', id: u.id }); say(sc, u, 'Bag dropped!'); any = true; } }
      else if (o.t === 'plan') { if (u.k === 'brains' && !sc.planUsed) { sc.planLeft = (sc.planLeft || 1) - 1; sc.planUsed = sc.planLeft <= 0; sc.planUntil = sc.t + 8 * TPS; say(sc, u, 'Stick to the plan! Move!'); any = true; } }
      else if (o.t === 'throw') { if (canAct(st, sc, u, 'throw', o)) { u.busy = null; u.path = null; u.ord = { t: 'act', kind: 'throw', x: o.x, y: o.y }; any = true; } }
    });
    return any;
  }
  // can this outlaw do this action at all (ignoring distance; they walk over first)
  function canAct(st, sc, u, kind, o) {
    const x = T(o.x), y = T(o.y), c = tile(sc, x, y), L = sc.loot.find(l => l.x === x && l.y === y), n = o.tid ? byId(sc, o.tid) : null;
    switch (kind) {
      case 'grab': return !!L && L.open && L.bags > 0 && u.bags < u.carry;
      case 'crack': return !!L && !L.open && !L.lock;
      case 'pick': return c === 'L' && canPick(st, u) && !isIron(sc, x, y);
      case 'force': return c === 'L' && !isIron(sc, x, y);
      case 'blast': return dynN(st, u) > 0 && ((L && !L.open) || c === 'L' || c === '#');
      case 'throw': return dynN(st, u) > 0;
      case 'talk': return !!n && n.active && (n.st === 'calm' || n.st === 'look' || n.st === 'talk') && !sc.alarm;
      case 'knock': return !!n && n.active && !['out', 'dead', 'gone'].includes(n.st) && n.st !== 'alert';
      case 'patch': return !!n && n.side === 'gang' && !n.dead && !n.out && (n.down || (n.hp < n.max && (u.k === 'doc' || medN(st, u) > 0)));
      case 'ride': return c === 'E';
      case 'pickup': return true;
    }
    return false;
  }
  const isIron = (sc, x, y) => !!(sc.iron && sc.iron.includes(x + ',' + y));
  const medN = (st, u) => E().gearN(outlawOf(st, u), 'medkit') + E().gearN(outlawOf(st, u), 'bandages');
  // the strongbox with a key: a Smooth Talker (or Silver tongue) talking to a clerk gets it opened
  const keyTalker = u => u.k === 'talker' || up(u, 'silver');
  // the default thing to do when the player right-clicks at (x, y) with this outlaw
  function contextAction(st, uid, x, y) {
    const sc = st.scene, u = byId(sc, uid); if (!u) return null;
    const tx = T(x), ty = T(y);
    const near = sc.units.filter(n => n !== u && n.active && n.st !== 'gone' && Math.hypot(n.x - x, n.y - y) < 0.7).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (near) {
      if (near.side === 'gang') { if (canAct(st, sc, u, 'patch', { x, y, tid: near.id })) return { t: 'act', kind: 'patch', tid: near.id, x: tx, y: ty }; return { t: 'move', x, y }; }
      if (near.st === 'dead' || near.st === 'out') return { t: 'move', x, y };
      if (hostile(near) && (sc.alarm || near.st === 'alert')) return { t: 'shoot', tid: near.id };
      if (!sc.alarm && u.k === 'talker' && canAct(st, sc, u, 'talk', { x, y, tid: near.id })) return { t: 'act', kind: 'talk', tid: near.id, x: tx, y: ty };
      if (canAct(st, sc, u, 'knock', { x, y, tid: near.id })) return { t: 'act', kind: 'knock', tid: near.id, x: tx, y: ty };
      if (hostile(near)) return { t: 'shoot', tid: near.id };
    }
    const c = tile(sc, tx, ty), L = sc.loot.find(l => l.x === tx && l.y === ty);
    if (L) { if (!L.open && !L.lock) return { t: 'act', kind: 'crack', x: tx, y: ty }; if (!L.open && dynN(st, u)) return { t: 'act', kind: 'blast', x: tx, y: ty }; if (!L.open) return null; if (L.bags > 0 && u.bags < u.carry) return { t: 'act', kind: 'grab', x: tx, y: ty }; return null; }
    if (c === 'L') { if (isIron(sc, tx, ty)) return dynN(st, u) ? { t: 'act', kind: 'blast', x: tx, y: ty } : null; return { t: 'act', kind: canPick(st, u) ? 'pick' : 'force', x: tx, y: ty }; }
    if (c === 'E' && sc.mode === 'heist') return { t: 'act', kind: 'ride', x: tx, y: ty };
    if (walk(sc, tx, ty)) return { t: 'move', x, y };
    return null;
  }
  // every action this outlaw could use right now near (x, y): for the action bar
  function actionsAt(st, uid, x, y) {
    const sc = st.scene, u = byId(sc, uid); if (!u) return [];
    const out = [], tx = T(x), ty = T(y), o = { x, y };
    const near = sc.units.find(n => n !== u && n.active && Math.hypot(n.x - x, n.y - y) < 0.7);
    if (near) o.tid = near.id;
    for (const k of ['grab', 'crack', 'pick', 'force', 'blast', 'talk', 'knock', 'patch', 'ride']) if (canAct(st, sc, u, k, o)) out.push({ t: 'act', kind: k, x: tx, y: ty, tid: o.tid });
    if (near && hostile(near)) out.push({ t: 'shoot', tid: near.id });
    return out;
  }

  // ---------- doing actions ----------
  const ACT_TIME = { grab: 1.2, pick: 1.5, force: 1.5, blast: 1.5, talk: 1.0, knock: 0.6, patch: 2.0, ride: 0.5, throw: 0.6 };
  function actTime(st, u, kind) {
    let need = ACT_TIME[kind] || 1;
    if (kind === 'force' && u.k === 'bulk') need = 0.8;
    if (kind === 'pick' && u.k !== 'hands') need = 3.0;          // picks or Safecracker: slow but silent
    if (kind === 'blast' && u.k !== 'demo') need = 3.0;          // anyone else fumbles with the fuse
    if (kind === 'grab' && up(u, 'hd_quick')) need = 0.6;
    if (kind === 'patch') need = u.k === 'doc' ? (up(u, 'c_field') ? 0.6 : 1.2) : up(u, 'medic') || E().gearN(outlawOf(st, u), 'medkit') ? 1.2 : 2.0;
    return need;
  }
  function runOrder(st, sc, u) {
    const o = u.ord; if (!o) return;
    if (o.t === 'move') { if (!u.path) u.ord = null; return; }
    if (o.t === 'shoot') {
      const b = byId(sc, o.tid); if (!b || !b.active || b.st === 'dead') { u.ord = null; return; }
      if (dist(u, b) > u.range || !seeLine(sc, u, b)) { if (!u.path || sc.t % 20 === 0) { const s = besideTile(sc, u, T(b.x), T(b.y), 3); if (s) goTo(sc, u, s[0], s[1]); } }
      else u.path = null;
      return;
    }
    if (o.t !== 'act') return;
    const n = o.tid ? byId(sc, o.tid) : null;
    const tx = n ? T(n.x) : o.x, ty = n ? T(n.y) : o.y;
    if (!canAct(st, sc, u, o.kind, { x: tx, y: ty, tid: o.tid })) { if (!u.busy) { u.ord = null; return; } }
    const reach = o.kind === 'talk' && u.k === 'talker' ? 2.2 : o.kind === 'throw' ? (u.k === 'demo' ? 6 : 4) : o.kind === 'ride' ? 0.3 : 1.6;
    const d = Math.hypot(u.x - tx - 0.5, u.y - ty - 0.5);
    const inReach = o.kind === 'throw' ? d <= reach && los(sc, T(u.x), T(u.y), tx, ty) : o.kind === 'ride' ? (T(u.x) === tx && T(u.y) === ty) : d <= reach && (o.kind !== 'talk' || seeLine(sc, u, n));
    if (!u.busy) {
      if (!inReach) {
        if (!u.path || (n && sc.t % 10 === 0)) {
          if (o.kind === 'ride') goTo(sc, u, tx, ty);
          else { const b = besideTile(sc, u, tx, ty, o.kind === 'throw' ? 4 : 1); if (!b) { u.ord = null; return; } if (!goTo(sc, u, b[0], b[1]) && !(T(u.x) === b[0] && T(u.y) === b[1])) { u.ord = null; return; } }
        }
        return;
      }
      u.path = null;
      let need = actTime(st, u, o.kind);
      if (o.kind === 'crack') need = 1e9;
      u.busy = Object.assign({ kind: o.kind, prog: 0, need, x: tx, y: ty }, o.tid != null ? { tid: o.tid } : {});
      u.face = Math.atan2(ty + 0.5 - u.y, tx + 0.5 - u.x);
      if (o.kind === 'knock' && n && n.side === 'civ') n.path = null;
      return;
    }
    const b = u.busy; b.prog += DT;
    if (b.kind === 'crack') {
      const L = sc.loot.find(l => l.x === b.x && l.y === b.y); if (!L || L.open) { u.busy = null; u.ord = { t: 'act', kind: 'grab', x: b.x, y: b.y }; return; }
      L.work += crackRate(st, u) * DT * (sc.t < sc.planUntil ? 1.5 : 1);
      const drill = E().gearN(outlawOf(st, u), 'picks') > 0;
      if (sc.t % (2 * TPS) === 0 && !up(u, 'hd_soft')) noise(st, sc, b.x + 0.5, b.y + 0.5, drill ? 4.5 : 3, drill ? 2 : 1);
      if (L.work >= L.need) { L.open = true; fx(sc, { k: 'open', x: b.x, y: b.y }); say(sc, u, 'It\'s open!'); u.busy = null; u.ord = u.bags < u.carry ? { t: 'act', kind: 'grab', x: b.x, y: b.y } : null; }
      return;
    }
    if (b.prog < b.need) return;
    u.busy = null;
    finishAct(st, sc, u, b, n);
  }
  function finishAct(st, sc, u, b, n) {
    const R = () => E().rand(st);
    const L = sc.loot.find(l => l.x === b.x && l.y === b.y);
    switch (b.kind) {
      case 'grab':
        if (L && L.open && L.bags > 0 && u.bags < u.carry) { L.bags--; u.bags++; u.loot += L.val; u.bagVal = u.loot / u.bags; fx(sc, { k: 'grab', id: u.id, x: b.x, y: b.y }); }
        u.ord = L && L.bags > 0 && u.bags < u.carry ? u.ord : null;
        if (u.bags >= u.carry) say(sc, u, 'Can\'t carry more.');
        return;
      case 'pick': setTile(sc, b.x, b.y, 'D'); fx(sc, { k: 'open', x: b.x, y: b.y }); u.ord = null; return;
      case 'force': setTile(sc, b.x, b.y, 'D'); sc.rec.doors++; fx(sc, { k: 'kick', x: b.x, y: b.y }); u.ord = null; noise(st, sc, b.x + 0.5, b.y + 0.5, 7, u.k === 'bulk' ? (up(u, 'bk_quiet') ? 4 : 8) : 12, 'door'); return;
      case 'blast': { const used = useDyn(st, u); if (!used) { u.ord = null; return; } const demo = u.k === 'demo' || used === 'nitro';
        sc.bombs.push({ x: b.x + 0.5, y: b.y + 0.5, at: sc.t + (demo ? 2.5 : 4) * TPS, open: [b.x, b.y], by: u.id, demo, muffled: demo && sc.mode === 'heist', shaped: up(u, 'd_shaped') }); fx(sc, { k: 'fuse', x: b.x + 0.5, y: b.y + 0.5 }); say(sc, u, 'Fire in the hole! Get clear!'); u.ord = null;
        { const away = besideTile(sc, u, T(u.x) + (u.x > b.x ? 3 : -3), T(u.y) + (u.y > b.y ? 2 : -2), 2); if (away) goTo(sc, u, away[0], away[1]); } return; }
      case 'throw': if (!useDyn(st, u)) { u.ord = null; return; } sc.bombs.push({ x: b.x + 0.5, y: b.y + 0.5, at: sc.t + 1.2 * TPS, by: u.id, big: up(u, 'd_big'), slide: up(u, 'd_slide') && sc.mode === 'chase' }); fx(sc, { k: 'toss', from: u.id, x: b.x + 0.5, y: b.y + 0.5 }); u.ord = null; return;
      case 'talk': {
        u.ord = null; if (!n) return;
        const ok = u.k === 'talker' || R() < (up(u, 'silver') ? 0.85 : 0.5);
        if (ok) {
          n.st = 'talk'; n.distUntil = sc.t + ((up(u, 'tk_charm') ? 18 : 10) + 3 * (u.level - 1)) * TPS; n.path = null; n.face = Math.atan2(u.y - n.y, u.x - n.x); if (u.k === 'talker') sc.susp = Math.max(0, sc.susp - 10);
          if (up(u, 'tk_crowd')) for (const m of sc.units) if (m !== n && m.side !== 'gang' && m.active && (m.st === 'calm' || m.st === 'look') && dist(m, n) <= 3) { m.st = 'talk'; m.distUntil = n.distUntil; m.path = null; }
          // the clerk with the strongbox key: a sweet-talker gets it opened
          const box = n.k === 'teller' && keyTalker(u) && sc.loot.find(L => L.lock === 'key' && !L.open);
          if (box) { box.open = true; box.lock = null; box.work = box.need; fx(sc, { k: 'open', x: box.x, y: box.y }); say(sc, n, 'Of course, let me just get the key for you...'); sc.rec.keyed = true; return; }
          say(sc, u, pickLine(st, ['Lovely weather, isn\'t it?', 'I\'d like to open an account...', 'Is that your horse out front?', 'Say, you look like a man who knows cattle.'])); }
        else { sc.susp += 8; n.st = n.side === 'law' ? 'look' : n.st; n.look = { x: T(u.x), y: T(u.y), until: sc.t + 5 * TPS }; say(sc, n, 'What do you want?'); }
        return;
      }
      case 'knock': {
        u.ord = null; if (!n || ['out', 'dead', 'gone'].includes(n.st)) return;
        let a = Math.atan2(u.y - n.y, u.x - n.x) - n.face; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
        const behind = Math.abs(a) > Math.PI / 2;
        const p = u.k === 'bulk' ? 1 : Math.min(1, 0.8 + (behind ? 0.2 : 0));
        if (R() < p) { n.st = 'out'; n.path = null; n.aware = true; if (u.rope) n.tied = true; fx(sc, { k: 'knock', id: n.id }); noise(st, sc, n.x, n.y, 2.5, 3); }
        else { fx(sc, { k: 'miss', id: n.id }); if (n.side === 'law') { say(sc, n, 'Help! Robbery!'); raiseAlarm(st, sc, 'shout'); } else { say(sc, n, 'Aaah!'); sc.susp += 25; n.st = 'flee'; } }
        return;
      }
      case 'patch': {
        u.ord = null; if (!n || n.dead || n.out) return;
        const o = outlawOf(st, u), kit = E().gearN(o, 'medkit') > 0;
        if (u.k === 'doc' && up(u, 'c_tonic')) n.lucky = true;
        if (n.down) {
          let hp = u.k === 'doc' ? (up(u, 'c_field') ? 3 : 2) : 1;
          if (u.k !== 'doc' && (up(u, 'medic') || kit)) { hp = 2; if (kit && !up(u, 'medic')) E().useGear(o, 'medkit'); }
          n.down = false; n.hp = Math.min(n.max, hp); say(sc, n, 'I\'m up. Let\'s go.'); fx(sc, { k: 'heal', id: n.id }); return;
        }
        if (u.k !== 'doc') { if (!E().useGear(o, 'bandages') && !E().useGear(o, 'medkit')) return; }
        n.hp = Math.min(n.max, n.hp + (u.k === 'doc' && u.level >= 3 ? 2 : 1)); fx(sc, { k: 'heal', id: n.id }); return;
      }
      case 'ride': u.ord = null; leave(sc, u); return;
    }
  }
  const pickLine = (st, arr) => arr[Math.floor(E().rand(st) * arr.length)];
  function leave(sc, u) { u.out = true; u.active = false; u.path = null; u.ord = null; fx(sc, { k: 'ride', id: u.id, bags: u.bags }); say(sc, null, `${u.name} rides out${u.bags ? ' with ' + u.bags + ' bag' + (u.bags > 1 ? 's' : '') : ''}.`); }

  // ---------- movement ----------
  function speedOf(st, sc, u) {
    if (u.side === 'gang') {
      if (sc.mode === 'chase') {
        if (!u.mounted) return 2.4;
        const wr = activeGang(sc).find(g => g.k === 'wrangler');
        let s = 4.4 + (u.fastHorse ? 0.6 : 0) + (u.thorough ? 1.0 : 0) + (up(u, 'horseman') ? 0.5 : 0) + (wr ? 0.5 + (up(wr, 'wr_fast') ? 0.3 : 0) : 0);
        if (sc.spurUntil > sc.t) s += sc.spurAdd || 1.2; if (sc.charms && sc.charms.includes('spurs')) s += 0.4;
        const free = u.k === 'bulk' ? 4 : 2; s -= 0.45 * Math.max(0, u.bags - free);
        if (u.horse === 1) s -= 1.3;
        return Math.max(2.4, s);
      }
      let s = u.speed;
      if (sc.alarm) s += 0.9 + (activeGang(sc).some(g => g.k === 'wrangler') ? 0.4 : 0);
      if (sc.t < sc.planUntil) s *= 1.5;
      if (sc.mode === 'heist' && sc.spurUntil > sc.t) s *= 1.3;
      return s;
    }
    if (u.fixed) return 0;
    if (sc.mode === 'chase' && u.mounted) return C.NPCS[u.k].ride * 0.92 * (u.slowUntil > sc.t ? u.slowF || 0.5 : 1) * (sc.mPosse === 'close' ? 1.08 : 1);
    if (u.st === 'calm' || u.st === 'look') return u.speed;
    if (u.st === 'flee') return u.speed * 2.2;
    return u.speed * 2;
  }
  function moveUnit(st, sc, u) {
    u.px = u.x; u.py = u.y;
    if (!u.path || !u.path.length) { u.path = null; return; }
    let left = speedOf(st, sc, u) * DT / (u.side === 'gang' && sc.sure ? 1 : cost(sc, T(u.x), T(u.y)));
    while (left > 0 && u.path.length) {
      const [nx, ny] = u.path[0];
      const dx = nx - u.x, dy = ny - u.y, d = Math.hypot(dx, dy);
      if (d < 1e-6) { u.path.shift(); continue; }
      u.face = Math.atan2(dy, dx);
      if (d <= left) { u.x = nx; u.y = ny; left -= d; u.path.shift(); }
      else { u.x += dx / d * left; u.y += dy / d * left; left = 0; }
    }
    if (!u.path.length) u.path = null;
  }
  // riders gallop down the flow field unless told otherwise
  function gallop(sc, u) {
    if (u.path || u.halt || u.ord || u.busy || u.down) return;
    const W = sc.w; let x = T(u.x), y = T(u.y); const out = [];
    for (let k = 0; k < 4; k++) {
      let best = null, bd = sc.flow[y * W + x];
      for (const [dx, dy] of [[1, 0], [1, -1], [1, 1], [0, -1], [0, 1], [-1, 0], [-1, -1], [-1, 1]]) {
        const nx = x + dx, ny = y + dy; if (!walk(sc, nx, ny)) continue; if (dx && dy && (!walk(sc, x + dx, y) || !walk(sc, x, y + dy))) continue;
        const d = sc.flow[ny * W + nx] + (dy ? 0.3 : 0) + (dx < 0 ? 0.2 : 0); if (d < bd) { bd = d; best = [nx, ny]; }
      }
      if (!best) break; [x, y] = best; out.push([x + 0.5, y + 0.5]);
    }
    if (out.length) u.path = out;
  }

  // ---------- the tick ----------
  function step(st, n) {
    for (let i = 0; i < (n || 1); i++) {
      const sc = st.scene; if (!sc || sc.over) return;
      tick(st, sc);
      if (sc.over) { if (st.vs) { st.vs.done.push({ mode: sc.mode, key: finalKey(st, sc), cap: st.vs.cap, orders: sc.orders, t: sc.t }); if (st.vs.done.length > 2) st.vs.done.shift(); } if (sc.mode === 'heist') E().heistDone(st); else E().chaseDone(st); return; }
    }
  }
  function tick(st, sc) {
    sc.t++;
    if (sc.vs && sc.t % (C.VS.tokens.every * TPS) === 0) sc.mTok = Math.min(C.VS.tokens.max, (sc.mTok || 0) + 1);
    D().tick(st, sc);
    if (sc.smokes && sc.smokes.length && sc.t % TPS === 0) sc.smokes = sc.smokes.filter(s => s.until > sc.t);
    const B = Bots();
    // the law's and townsfolk's minds (each thinks twice a second, staggered)
    for (const u of sc.units) if (u.side !== 'gang' && u.active && u.st !== 'dead' && u.st !== 'out' && u.st !== 'gone') { if ((sc.t + u.think) % 10 === 0) B.npcThink(st, sc, u); if (u.st === 'talk' && sc.t >= u.distUntil) u.st = 'calm'; }
    // outlaws' orders
    for (const u of sc.units) if (u.side === 'gang' && !u.out && !u.dead && !u.down) {
      runOrder(st, sc, u);
      if (!u.ord && !u.busy && u.q && u.q.length) order(st, u.q.shift(), true);
      if (sc.mode === 'chase') { if (!u.ord && !u.busy) gallop(sc, u); if (u.ord && u.ord.t === 'move' && !u.path) u.ord = null; }
    }
    for (const u of sc.units) if (u.active || (u.side === 'gang' && !u.out && !u.dead)) { if (!u.down && u.st !== 'out' && u.st !== 'dead') moveUnit(st, sc, u); else { u.px = u.x; u.py = u.y; } }
    // pick up dropped bags
    for (const d of sc.drops) {
      if (d.gone) continue;
      for (const u of sc.units) {
        if (!u.active || u.down || Math.hypot(u.x - d.x, u.y - d.y) > 0.8) continue;
        if (u.side === 'gang' && d.by === u.id && sc.t - d.at < 2 * TPS) continue;
        if (u.side === 'gang' && u.bags < u.carry + (sc.mode === 'chase' ? 2 : 0) && (sc.mode !== 'chase' || u.halt || (u.ord && u.ord.t === 'move'))) { u.bags++; u.loot += d.val; u.bagVal = u.loot / u.bags; d.gone = true; fx(sc, { k: 'grab', id: u.id, x: d.x, y: d.y }); say(sc, u, 'Got the bag back!'); break; }
        if (u.side === 'law' && u.st === 'alert' && sc.mode === 'chase' && u.k !== 'named' && E().rand(st) < 0.75) { u.bags = (u.bags || 0) + d.bags; u.bagVal = d.val; d.gone = true; u.st = 'flee'; u.path = null; sc.rec.lostBags += d.bags; fx(sc, { k: 'grab', id: u.id, x: d.x, y: d.y }); say(sc, u, 'Got one of their bags! Taking it back.'); break; }
      }
    }
    // shooting
    for (const u of sc.units) if ((u.side === 'gang' && !u.out && !u.dead) || (u.side === 'law' && u.active)) fireControl(st, sc, u);
    // bombs
    for (const b of sc.bombs) if (!b.done && sc.t >= b.at) { b.done = true; boom(st, sc, b); }
    // witnesses
    watchers(st, sc);
    // waves of law (heist) / posse riders (chase)
    if (sc.mode === 'heist' && sc.alarm && sc.t >= sc.nextWave) B.wave(st, sc);
    if (sc.mode === 'chase') {
      B.posseTick(st, sc);
      // the freight train through the crossing: it closes the street for a few seconds (whoever is on the rails stays)
      const tr = sc.train;
      if (tr && tr.state === 0 && sc.t >= tr.at) { tr.state = 1; for (let y = 0; y < sc.h; y++) if (tile(sc, tr.x, y) === 'v' && !sc.units.some(u => !u.out && !u.dead && T(u.x) === tr.x && T(u.y) === y)) setTile(sc, tr.x, y, 'Y'); flowField(sc); say(sc, null, 'The freight train! It\'s across the crossing!'); fx(sc, { k: 'train' }); }
      else if (tr && tr.state === 1 && sc.t >= tr.at + tr.dur) { tr.state = 2; for (let y = 0; y < sc.h; y++) if (tile(sc, tr.x, y) === 'Y') setTile(sc, tr.x, y, 'v'); flowField(sc); say(sc, null, 'The train has passed. The crossing is open.'); }
      // Lose them (Wrangler): once a getaway, when two riders close in, the gang slips into the brush
      if (sc.t % 10 === 0 && !sc.lostThem) { const wr = activeGang(sc).find(g => g.k === 'wrangler' && up(g, 'wr_lose')); if (wr) { const near = sc.units.filter(n => hostile(n) && n.mounted && activeGang(sc).some(g => dist(g, n) < 5)); if (near.length >= 2) { sc.lostThem = true; for (const n of sc.units) if (hostile(n) && n.mounted && n.x > Math.min(...activeGang(sc).map(g => g.x)) - 14) { n.slowUntil = sc.t + 5 * TPS; n.slowF = 0.3; } say(sc, wr, 'This way! Into the brush!'); } } }
    }
    // riders reaching the far edge escape
    if (sc.mode === 'chase') for (const u of sc.units) if (u.side === 'gang' && !u.out && !u.dead && !u.down && u.x >= sc.w - 1) leave(sc, u);
    // a getaway can't last for ever: after 4 minutes whoever is still riding slips away into the hills
    if (sc.mode === 'chase' && sc.t > 240 * TPS) for (const u of activeGang(sc)) leave(sc, u);
    // the end: nobody left on their feet
    if (!activeGang(sc).length) sc.over = true;
  }

  // ================= 1-v-1: the Marshal's orders, what his men can see, and a scene's fingerprint =================
  function vsInit(st, sc) { if (!st.vs) return; sc.vs = true; if (st.vs.mods && st.vs.mods.lawAim) sc.lawAim = st.vs.mods.lawAim; sc.mTok = C.VS.tokens.start; sc.mLog = []; if (sc.mode === 'chase') sc.mSharp = st.vs.sharp ? 1 : 0; }
  const entrances = sc => { const out = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (tile(sc, x, y) === 'e') out.push([x, y]); return out; };
  // which side of the map an entrance is on (the Marshal picks "the north door", not a tile)
  const sideOf = (sc, x, y) => { const d = [[y, 'north'], [sc.h - 1 - y, 'south'], [x, 'west'], [sc.w - 1 - x, 'east']].sort((a, b) => a[0] - b[0]); return d[0][1]; };
  const leadX = sc => { const g = activeGang(sc); return g.length ? Math.max(...g.map(u => u.x)) : 0; };
  function mNote(sc, text) { sc.mLog.push({ t: sc.t, text }); if (sc.mLog.length > 20) sc.mLog.shift(); }
  // o: { t: 'm_wave', ent, aim } | { t: 'm_unit', id, cmd: 'hold'|'advance'|'look', x, y } | { t: 'm_road', x, y } | { t: 'm_rifle', x }
  //    | { t: 'm_posse', mode: 'close'|'split'|'steady' } | { t: 'm_bonus' } (the gang paused: he gets a free order)
  // Every order but the posse's mode costs a token; an order with no token, or that can't be done, is logged and ignored.
  function mOrder(st, o) {
    const sc = st.scene; if (!sc || !sc.vs) return false;
    sc.orders.push({ t: sc.t, o: JSON.parse(JSON.stringify(o)) });
    if (o.t === 'm_bonus') { sc.mTok = Math.min(C.VS.tokens.max, (sc.mTok || 0) + 1); return true; }
    if (o.t === 'm_posse') { if (sc.mode !== 'chase' || !['close', 'split', 'steady'].includes(o.mode)) return false; sc.mPosse = o.mode; mNote(sc, { close: 'The posse rides hard to close in.', split: 'The posse splits to flank them.', steady: 'The posse keeps a steady pace.' }[o.mode]); return true; }
    if (!(sc.mTok >= 1)) return false;
    let done = false;
    if (o.t === 'm_wave' && sc.mode === 'heist') {
      const E_ = entrances(sc), e = E_[o.ent | 0]; if (!e) return false;
      sc.mWave = { ent: o.ent | 0, aim: ['fight', 'horses', 'vault'].includes(o.aim) ? o.aim : 'fight' };
      mNote(sc, `The next wave comes in by the ${sideOf(sc, e[0], e[1])} side${sc.mWave.aim === 'horses' ? ' and makes for their horses' : sc.mWave.aim === 'vault' ? ' and guards the money' : ''}.`); done = true;
    } else if (o.t === 'm_unit') {
      const u = byId(sc, o.id); if (!u || u.side !== 'law' || !u.active || ['out', 'dead', 'gone'].includes(u.st) || u.fixed) return false;
      if (o.cmd === 'hold') { u.mHold = true; u.mAdv = false; u.path = null; mNote(sc, `${u.name}: hold your ground.`); done = true; }
      else if (o.cmd === 'advance') { u.mHold = false; u.mAdv = true; mNote(sc, `${u.name}: move in on them.`); done = true; }
      else if (o.cmd === 'look' && u.st !== 'alert' && walk(sc, T(o.x), T(o.y))) { u.st = 'look'; u.look = { x: T(o.x), y: T(o.y), until: sc.t + 8 * TPS }; u.path = null; u.mHold = false; say(sc, u, 'I\'ll take a look over there.'); mNote(sc, `${u.name} goes to take a look.`); done = true; }
    } else if (o.t === 'm_road' && sc.mode === 'chase') {
      const x = T(o.x), y = T(o.y); if (x < leadX(sc) + C.VS.roadAhead || x >= sc.w - 3) return false;
      let n = 0; for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if ((tile(sc, x, yy) === '_' || tile(sc, x, yy) === 'b') && !sc.units.some(u => !u.out && !u.dead && u.st !== 'dead' && T(u.x) === x && T(u.y) === yy)) { setTile(sc, x, yy, 'w'); n++; } }
      if (!n) return false;
      if (!path(sc, 4, 5, sc.w - 1, 5, 20000)) { for (let dy = -1; dy <= 1; dy++) if (tile(sc, x, y + dy) === 'w') setTile(sc, x, y + dy, x >= 23 && x < 26 ? 'b' : '_'); return false; } // never close the road
      flowField(sc); fx(sc, { k: 'road', x: x + 0.5, y: y + 0.5 }); say(sc, null, 'A roadblock across the trail ahead!'); mNote(sc, 'Your men drag wagons across the trail.'); done = true;
    } else if (o.t === 'm_rifle' && sc.mode === 'chase' && sc.mSharp > 0) {
      const rx = T(o.x); if (rx < leadX(sc) + C.VS.roadAhead || rx >= sc.w - 3) return false;
      const top = (o.y == null ? 0 : o.y) < sc.h / 2; let ry = top ? 0 : sc.h - 1; while (!walk(sc, rx, ry) && ry > 0 && ry < sc.h - 1) ry += top ? 1 : -1;
      if (!walk(sc, rx, ry)) return false;
      const r = npcUnit(sc, 'rifleman', rx, ry, Math.PI, { st: 'alert', aware: true, fixed: true, sharp: true }); r.range = 10; r.name = 'Sharpshooter';
      sc.mSharp--; say(sc, null, 'A rifle flashes on the ridge ahead!'); mNote(sc, 'Your sharpshooter takes the ridge.'); done = true;
    }
    if (done) sc.mTok--;
    return done;
  }
  // what the law can see of this scene right now: its own men and the townsfolk, and only the outlaws one of its men can
  // see (a guard's cone before the alarm, line of sight after; in a getaway the dust of riders within 16 squares)
  function lawSees(sc, u) {
    if (u.out || u.dead) return false;
    for (const n of sc.units) {
      if (n.side !== 'law' || !n.active || ['out', 'dead', 'gone'].includes(n.st)) continue;
      if (sc.mode === 'chase') { if (dist(n, u) <= (n.fixed ? 12 : 16)) return true; continue; }
      if (canSee(sc, n, u) || (sc.alarm && dist(n, u) <= n.sight + 2 && seeLine(sc, n, u))) return true;
    }
    return false;
  }
  const r2 = v => Math.round(v * 100) / 100;
  function lawView(st) {
    const sc = st.scene; if (!sc) return null;
    const units = [];
    for (const u of sc.units) {
      if (u.st === 'gone') continue;
      const mine = u.side !== 'gang';
      if (!mine && !lawSees(sc, u)) continue;
      const o = { id: u.id, side: u.side, k: mine ? u.k : 'outlaw', x: r2(u.x), y: r2(u.y), face: r2(u.face), hp: u.hp, max: u.max, mv: u.path ? 1 : 0 };
      if (u.down) o.down = 1; if (u.dead) o.dead = 1; if (u.mounted) { o.mounted = 1; o.horse = u.horse; } if (u.bags) o.bags = u.bags;
      if (mine) { o.st = u.st; o.active = u.active ? 1 : 0; o.sight = u.sight; o.name = u.name; if (u.seeing) o.seeing = u.seeing; if (u.mHold) o.mHold = 1; if (u.fixed) o.fixed = 1; if (u.aware) o.aware = 1; }
      else { const c = st.crew.find(x => x.id === u.oid); if (c) o.look = { body: c.look.cloth, hat: c.look.hat, skin: c.look.skin, band: c.look.band }; }
      units.push(o);
    }
    // the money: the law knows where the safes are; whether they've been opened only if one of its men can see them
    const loot = sc.loot.map(L => { const seen = sc.units.some(n => n.side === 'law' && n.active && !['out', 'dead', 'gone'].includes(n.st) && dist(n, { x: L.x + 0.5, y: L.y + 0.5 }) <= n.sight && seeLine(sc, n, { x: L.x + 0.5, y: L.y + 0.5 }));
      return seen ? { x: L.x, y: L.y, c: L.c, open: L.open, bags: L.bags, lock: L.lock || null, work: L.work, need: L.need } : { x: L.x, y: L.y, c: L.c, open: false, bags: 0, lock: L.lock || null, work: 0, need: L.need }; });
    // what the law hears: shots, blasts, the alarm, its own men talking, and the townsfolk shouting
    const seenIds = new Set(units.map(u => u.id));
    const fxl = sc.fx.filter(f => f.t > sc.t - 40 && (f.k === 'boom' || f.k === 'alarm' || f.k === 'wave' || f.k === 'road' || (f.k === 'shot' && (seenIds.has(f.from) || seenIds.has(f.to))) || ((f.k === 'card' || f.k === 'cash') && f.law) || (f.k === 'say' && f.id && seenIds.has(f.id) && byId(sc, f.id).side !== 'gang') || ((f.k === 'hit' || f.k === 'dead' || f.k === 'down' || f.k === 'knock') && seenIds.has(f.id))))
      .map(f => Object.assign({}, f));
    return { smokes: (sc.smokes || []).filter(s => s.until > sc.t).map(s => ({ x: s.x, y: s.y, r: s.r, until: s.until })), mode: sc.mode, kind: sc.kind, name: sc.name, w: sc.w, h: sc.h, t: sc.t, tiles: sc.tiles.slice(), susp: Math.round(sc.susp), alarm: sc.alarm, combat: sc.combat, nextWave: sc.nextWave, waveLeft: sc.waves.length - sc.waveI,
      tok: sc.mTok || 0, sharp: sc.mSharp || 0, posse: sc.mPosse || 'steady', lead: sc.mode === 'chase' ? r2(leadX(sc)) : 0, units, loot, iron: sc.iron || [], fx: fxl, mlog: (sc.mLog || []).slice(-6), ents: sc.mode === 'heist' ? entrances(sc).map(([x, y]) => [x, y, sideOf(sc, x, y)]) : [],
      queued: sc.mode === 'chase' ? sc.queue.filter(q => !q.done).length : 0, over: !!sc.over };
  }
  // a scene's fingerprint: both screens compute it from their own copy and compare
  function finalKey(st, sc) {
    return JSON.stringify({ cards: sc.cards ? [sc.cards.nerve, sc.cards.hand.map(c => c.id), sc.cards.pocket.map(c => c.id)] : null, t: sc.t, rng: st.rng, over: !!sc.over, units: sc.units.map(u => [u.id, r2(u.x), r2(u.y), u.hp, u.st || '', !!u.dead, !!u.down, !!u.out, u.bags || 0, Math.round(u.loot || 0)]), rec: sc.rec, tiles: sc.tiles.join(''), gear: st.crew.map(o => [o.id, (o.gear || []).map(g => g.k + (g.n == null ? '' : g.n))]) });
  }
  // run a scene from its capsule (vs-core.js) and the logged orders, to the end; returns the final fingerprint
  function resim(cap, orders, maxTicks) {
    const st = JSON.parse(JSON.stringify(cap)), sc = st.scene; sc.orders = []; let i = 0;
    const lim = maxTicks || 300 * TPS;
    while (!sc.over && sc.t < lim) { while (i < orders.length && orders[i].t === sc.t) { order(st, orders[i].o); i++; } tick(st, sc); }
    return finalKey(st, sc);
  }

  const Scene = { setTile, mOrder, lawView, lawSees, finalKey, resim, tick, entrances, sideOf, leadX, TPS, DT, newHeist, newChase, step, order, contextAction, actionsAt, canAct, hitChance, coverOf, canSee, seeLine, los, tile, walk, path, goTo, besideTile, byId,
    raiseAlarm, noise, shoot, up, dynN, canPick, crackRate, isIron, CRACK, say, fx, npcUnit, speedOf, gang, activeGang, hostile, suspicious, FACE, BLOCK, SIGHT, FULL, HALF, T };
  if (typeof module !== 'undefined' && module.exports) module.exports = Scene; else root.OTScene = Scene;
})(typeof window !== 'undefined' ? window : globalThis);
