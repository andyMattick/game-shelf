/* Sky Aces: rules and bots (pure JS, no DOM). A modern remake of the 1962 biplane dogfight board game.
 * Two sides, four squadrons, three planes each. Send up as many planes as you like, then roll one die per plane
 * in the air (at least two): each plane flies exactly one die's number of squares (no diagonals, no doubling back)
 * and ends facing the way it was flying. End next to an enemy while facing it and a dogfight starts: side, head-on
 * or tail. Burst cards shoot; Roll Out dodges a side attack; Loop flips a tail attack around. Hidden flak guns
 * guard each airfield. Each side hides two factories and a bridge in its half; the enemy only sees them by flying
 * next to them, and ends a flight right over one with a Burst card to bomb it. Destroy every enemy target to win. */
(function (root) {
  'use strict';
  const W = 16, H = 12;
  const NML = [7, 8];                 // No Man's Land: the trench columns in the middle
  const MAX_ROUNDS = 30;
  const SPOT = 1;                      // planes see ground targets this many squares away (diagonals count)
  const TARGET_KINDS = ['factory', 'factory', 'bridge'];
  const TARGET_NAME = { factory: 'factory', bridge: 'bridge' };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // facing: 0 north, 1 east, 2 south, 3 west
  const FACE_NAME = ['north', 'east', 'south', 'west'];
  const SQUADRONS = [
    { id: 0, side: 0, name: 'Falcons', color: '#2f7fd0', corner: [0, 0], dir: [1, 1] },
    { id: 1, side: 0, name: 'Kestrels', color: '#2f9a5c', corner: [0, H - 1], dir: [1, -1] },
    { id: 2, side: 1, name: 'Ravens', color: '#c8392f', corner: [W - 1, 0], dir: [-1, 1] },
    { id: 3, side: 1, name: 'Hornets', color: '#d99a17', corner: [W - 1, H - 1], dir: [-1, -1] }
  ];
  const SIDES = [{ name: 'Dawn Patrol', home: 'west' }, { name: 'Iron Hawks', home: 'east' }];
  const DECK = ['B1', 'B1', 'B2', 'B2', 'B3', 'B3', 'B4', 'B4', 'B5', 'B5', 'R', 'R', 'R', 'R', 'L', 'L'];
  const CARD_NAME = { R: 'Roll Out', L: 'Loop' };
  const cardName = c => CARD_NAME[c] || 'Burst ' + c.slice(1);
  const handSize = p => p.kills >= 2 ? 8 : p.kills >= 1 ? 6 : 4;
  const rank = p => p.kills >= 2 ? 'Double Ace' : p.kills >= 1 ? 'Ace' : '';
  const sqName = (x, y) => String.fromCharCode(65 + x) + (y + 1);

  function landingCells(s) { const [cx, cy] = s.corner, [dx, dy] = s.dir; return [[cx + dx, cy + dy], [cx + 2 * dx, cy + dy], [cx + dx, cy + 2 * dy]]; }
  function aaCells(s) { const [cx, cy] = s.corner, [dx, dy] = s.dir; return [[cx + 3 * dx, cy + dy], [cx + 2 * dx, cy + 2 * dy], [cx + dx, cy + 3 * dy], [cx + 2 * dx, cy]]; }

  // ---------- rng (mulberry32 on st.seed) ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (st, n) => Math.floor(rand(st) * n);
  function shuffle(st, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rint(st, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- setup ----------
  // seat i: 2 players = one side each (two squadrons); 3 = two partners vs one; 4 = one squadron each
  const SEAT_SIDES = { 2: [0, 1], 3: [0, 0, 1], 4: [0, 0, 1, 1] };
  const SEAT_SQ = { 2: [[0, 1], [2, 3]], 3: [[0], [1], [2, 3]], 4: [[0], [1], [2], [3]] };

  function newGame(opts) {
    const seed = (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0;
    const list = (opts.players || []).slice(0, 4);
    if (list.length < 2) throw new Error('Need at least 2 pilots.');
    const n = list.length;
    const st = { v: 0, seed, gid: seed, phase: 'play', step: 'start', round: 1, oi: 0, turn: 0, dice: null, used: null, toMove: [], fight: null, players: [], sq: [], planes: [], targets: [], scout: ['', ''], kills: [0, 0], bombed: [0, 0], log: [], fx: { seq: 0 }, fxq: [], winner: null, winnerSide: null };
    list.forEach((p, i) => st.players.push({ id: i, name: String(p.name || SIDES[SEAT_SIDES[n][i]].name).slice(0, 16), cid: p.cid || null, bot: !!p.bot, side: SEAT_SIDES[n][i], sq: SEAT_SQ[n][i].slice() }));
    for (const s of SQUADRONS) {
      const owner = st.players.find(p => p.sq.includes(s.id)).id;
      const hits = shuffle(st, [true, true, false, false]);
      st.sq.push({ id: s.id, owner, deck: shuffle(st, DECK), discard: [], aa: aaCells(s).map(([x, y], i) => ({ x, y, hit: hits[i], shown: false })) });
      landingCells(s).forEach(([x, y]) => st.planes.push({ id: st.planes.length, sq: s.id, x, y, face: s.side === 0 ? 1 : 3, state: 'ground', kills: 0, hand: [], fought: false, crossed: false }));
    }
    placeTargets(st);
    // each side has already looked over its own half; the other half is unexplored
    for (const side of [0, 1]) { let m = ''; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m += crossedCell(side, x) ? '0' : '1'; st.scout[side] = m; }
    // like the box game, a roll decides which side flies first (moving second is a small edge)
    st.first = opts.first === 0 || opts.first === 1 ? opts.first : rint(st, 2);
    st.order = st.players.slice().sort((a, b) => (a.side !== st.first) - (b.side !== st.first) || a.id - b.id).map(p => p.id);
    st.turn = st.order[0];
    log(st, `Contact! The ${SIDES[st.first].name} take off first.`);
    return st;
  }

  // two factories and a bridge per side, somewhere in its own half, away from airfields, flak and each other
  function placeTargets(st) {
    const busy = new Set();
    for (const s of SQUADRONS) { busy.add(s.corner.join(',')); landingCells(s).concat(aaCells(s)).forEach(c => busy.add(c.join(','))); }
    for (const side of [0, 1]) {
      const xs = side === 0 ? [1, 2, 3, 4, 5, 6] : [9, 10, 11, 12, 13, 14];
      const cells = shuffle(st, xs.flatMap(x => Array.from({ length: H }, (_, y) => [x, y])));
      const mine = [];
      for (const kind of TARGET_KINDS) {
        const c = cells.find(([x, y]) => !busy.has(x + ',' + y) && mine.every(t => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) >= 3));
        const t = { id: st.targets.length, side, kind, x: c[0], y: c[1], dead: false, seen: false };
        st.targets.push(t); mine.push(t);
      }
    }
  }

  // ---------- helpers ----------
  const clone = s => JSON.parse(JSON.stringify(s));
  function log(st, t, who, extra) { st.log.push(Object.assign({ t, who: who == null ? null : who, r: st.round }, extra || {})); if (st.log.length > 80) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxq = (st.fxq || []).concat([st.fx]).slice(-16); }
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const sideOf = p => SQUADRONS[p.sq].side;
  const ownerOf = (st, p) => st.sq[p.sq].owner;
  const flying = p => p.state === 'air';
  const alive = p => p.state === 'air' || p.state === 'ground';
  const planeAt = (st, x, y, except) => st.planes.find(p => alive(p) && p.x === x && p.y === y && p.id !== except) || null;
  const bursts = p => p.hand.filter(c => c[0] === 'B').map(c => +c.slice(1));
  const has = (p, c) => p.hand.includes(c);
  const crossedCell = (side, x) => side === 0 ? x > NML[1] : x < NML[0];
  function enemyAA(st, side, x, y) { for (const s of st.sq) if (SQUADRONS[s.id].side !== side) for (const a of s.aa) if (a.x === x && a.y === y) return a; return null; }
  function isLanding(sqId, x, y) { return landingCells(SQUADRONS[sqId]).some(([a, b]) => a === x && b === y); }
  function sideAlive(st, side) { return st.planes.filter(p => alive(p) && sideOf(p) === side).length; }
  const targetsLeft = (st, side) => st.targets.filter(t => t.side === side && !t.dead).length;
  const targetAt = (st, side, x, y) => st.targets.find(t => t.side === side && !t.dead && t.x === x && t.y === y) || null;
  const dirOf = (ax, ay, bx, by) => DIRS.findIndex(([dx, dy]) => dx === bx - ax && dy === by - ay);
  // the way a plane faces after flying a route: the direction of its last step
  function endFace(p, path) { const n = path.length; const [ax, ay] = n > 1 ? path[n - 2] : [p.x, p.y]; return dirOf(ax, ay, path[n - 1][0], path[n - 1][1]); }
  // turning on the spot at the end of a flight costs 1 point a quarter turn (2 for a U-turn)
  const turnCost = (a, b) => { const d = Math.abs(a - b) % 4; return Math.min(d, 4 - d); };
  // planes of `side` look around every square they fly over; returns enemy targets seen for the first time
  function scoutCells(st, side, cells) {
    const m = st.scout[side].split(''), found = [];
    for (const [x, y] of cells) for (let dy = -SPOT; dy <= SPOT; dy++) for (let dx = -SPOT; dx <= SPOT; dx++) { const a = x + dx, b = y + dy; if (inb(a, b)) m[b * W + a] = '1'; }
    st.scout[side] = m.join('');
    for (const t of st.targets) if (t.side !== side && !t.seen && m[t.y * W + t.x] === '1') { t.seen = true; found.push(t); }
    return found;
  }
  function playerAlive(st, pid) { return st.planes.some(p => alive(p) && st.players[pid].sq.includes(p.sq)); }

  /* Every route plane p can fly with a die of n: exactly n squares, no diagonals, never straight back the way it
   * came, never through another plane. It may stop early on an empty landing square of its own airfield once it has
   * fought or crossed No Man's Land (landing). Returns [{ path:[[x,y],...], land }]. */
  function routes(st, p, n) {
    const out = [], side = sideOf(p);
    const ok = p.fought || p.crossed;
    const path = [];
    (function go(x, y, px, py, crossed) {
      if (path.length === n) { out.push({ path: path.slice(), land: (ok || crossed) && isLanding(p.sq, x, y) }); return; }
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (!inb(nx, ny) || (nx === px && ny === py) || planeAt(st, nx, ny, p.id)) continue;
        const cr = crossed || crossedCell(side, nx);
        path.push([nx, ny]);
        if (path.length < n && (ok || cr) && isLanding(p.sq, nx, ny)) out.push({ path: path.slice(), land: true });
        go(nx, ny, x, y, cr);
        path.pop();
      }
    })(p.x, p.y, null, null, false);
    return out;
  }
  // what a pilot knows about the flak on a route: shown hits are deadly, unknown guns are a risk, own side's are safe
  function routeRisk(st, p, path) {
    let risk = 0;
    for (const [x, y] of path) { const a = enemyAA(st, sideOf(p), x, y); if (a) risk += a.shown ? (a.hit ? 100 : 0) : 1; }
    return risk;
  }
  /* One choice per square the plane can end on and way it ends up facing: the safest route there.
   * A plane faces the way it was flying, or it can stop short and spend the points it has left turning:
   * 1 point for a quarter turn, 2 for a U-turn. [{ x, y, face, turn, path, land, risk }]
   * (a landing plane always parks facing the enemy) */
  function destinations(st, p, n) {
    const best = new Map();
    const add = (o) => { const k = o.x + ',' + o.y + (o.land ? 'L' : o.face), cur = best.get(k); if (!cur || o.risk < cur.risk || (o.risk === cur.risk && (o.turn < cur.turn || (o.turn === cur.turn && o.path.length < cur.path.length)))) best.set(k, o); };
    for (let L = Math.max(1, n - 2); L <= n; L++) for (const r of routes(st, p, L)) {
      const [x, y] = r.path[r.path.length - 1], risk = routeRisk(st, p, r.path);
      if (r.land) { if (L === n) add({ x, y, face: sideOf(p) === 0 ? 1 : 3, turn: 0, path: r.path, land: true, risk }); continue; }
      if (r.path.length !== L) continue;
      const f0 = endFace(p, r.path);
      for (let face = 0; face < 4; face++) if (turnCost(f0, face) === n - L) add({ x, y, face, turn: n - L, path: r.path, land: false, risk });
    }
    return [...best.values()];
  }
  function validRoute(st, p, n, path, face) {
    if (!Array.isArray(path) || !path.length || path.length > n) return null;
    let x = p.x, y = p.y, px = null, py = null, crossed = false;
    for (let i = 0; i < path.length; i++) {
      const c = path[i]; if (!Array.isArray(c) || c.length !== 2) return null;
      const [nx, ny] = c;
      if (!Number.isInteger(nx) || !Number.isInteger(ny) || !inb(nx, ny) || Math.abs(nx - x) + Math.abs(ny - y) !== 1) return null;
      if (nx === px && ny === py) return null;
      if (planeAt(st, nx, ny, p.id)) return null;
      crossed = crossed || crossedCell(sideOf(p), nx);
      px = x; py = y; x = nx; y = ny;
    }
    const land = (p.fought || p.crossed || crossed) && isLanding(p.sq, x, y);
    // turning at the end: the points left over pay for it exactly
    if (face != null && face !== endFace(p, path)) {
      if (!Number.isInteger(face) || face < 0 || face > 3) return null;
      return path.length + turnCost(endFace(p, path), face) === n ? { land: false, turn: true } : null;
    }
    if (path.length < n && !land) return null;
    return { land };
  }

  // the angle of an attack from a (facing the target) on d
  function angle(a, d) { return d.face === (a.face + 2) % 4 ? 'head' : d.face === a.face ? 'tail' : 'side'; }
  function frontTarget(st, p) { const [dx, dy] = DIRS[p.face]; const t = planeAt(st, p.x + dx, p.y + dy); return t && flying(t) && sideOf(t) !== sideOf(p) ? t : null; }
  function groundTargets(st, p) { return DIRS.map(([dx, dy]) => planeAt(st, p.x + dx, p.y + dy)).filter(t => t && t.state === 'ground' && sideOf(t) !== sideOf(p)); }
  // any squadron with a plane on the ground can send it up; several can go up in one turn
  function canLaunch(st, pid) {
    return st.players[pid].sq.filter(s => st.planes.some(p => p.sq === s && p.state === 'ground'));
  }

  // ---------- legal actions ----------
  function legal(st, pid) {
    const A = [];
    if (st.phase !== 'play') return A;
    if (st.step === 'fight') {
      const f = st.fight; if (!f || f.waiting !== pid) return A;
      if (f.step === 'shoot') { const a = st.planes[f.a]; const vs = [...new Set(bursts(a))].sort(); (f.kind === 'head' ? [Math.max(...vs)] : vs).forEach(v => A.push({ t: 'burst', v })); A.push({ t: 'hold' }); }
      else if (f.step === 'head') { const d = st.planes[f.d]; [...new Set(bursts(d))].filter(v => v >= f.bid).sort().forEach(v => A.push({ t: 'burst', v })); }
      else if (f.step === 'strafe') { f.targets.forEach(t => A.push({ t: 'strafe', target: t })); A.push({ t: 'hold' }); }
      return A;
    }
    if (st.turn !== pid) return A;
    if (st.step === 'start') {
      for (const s of canLaunch(st, pid)) for (const p of st.planes) if (p.sq === s && p.state === 'ground') A.push({ t: 'launch', p: p.id });
      A.push({ t: 'roll' });
      return A;
    }
    if (st.step === 'move') {
      for (const id of st.toMove) {
        const p = st.planes[id];
        st.dice.forEach((v, d) => { if (st.used[d]) return; for (const o of destinations(st, p, v)) A.push(o.turn ? { t: 'fly', p: id, d, path: o.path, face: o.face } : { t: 'fly', p: id, d, path: o.path }); });
      }
    }
    return A;
  }
  function isLegal(st, pid, a) {
    if (!a || st.phase !== 'play') return false;
    if (st.step === 'fight') return legal(st, pid).some(b => b.t === a.t && b.v === a.v && b.target === a.target);
    if (st.turn !== pid) return false;
    if (st.step === 'start') {
      if (a.t === 'roll') return true;
      if (a.t !== 'launch') return false;
      const p = st.planes[a.p]; return !!p && p.state === 'ground' && canLaunch(st, pid).includes(p.sq);
    }
    if (st.step === 'move' && a.t === 'fly') {
      const p = st.planes[a.p];
      if (!p || !st.toMove.includes(p.id) || !Number.isInteger(a.d) || a.d < 0 || a.d >= st.dice.length || st.used[a.d]) return false;
      return !!validRoute(st, p, st.dice[a.d], a.path, a.face);
    }
    return false;
  }

  // ---------- apply ----------
  function apply(state, pid, act) {
    if (!isLegal(state, pid, act)) throw new Error('That move is not allowed right now.');
    const st = clone(state); st.v++;
    const P = st.players[pid];
    if (act.t === 'launch') {
      const p = st.planes[act.p];
      p.state = 'air'; p.fought = false; p.crossed = false;
      draw(st, p);
      log(st, `${SQUADRONS[p.sq].name} plane takes off from ${sqName(p.x, p.y)}.`, pid);
      fx(st, 'launch', { p: p.id, pid });
      return st;
    }
    if (act.t === 'roll') {
      st.toMove = st.planes.filter(p => flying(p) && P.sq.includes(p.sq)).map(p => p.id);
      const n = Math.max(2, st.toMove.length); // one die per plane up, and always at least two to choose from
      st.dice = Array.from({ length: n }, () => rint(st, 6) + 1); st.used = st.dice.map(() => false);
      fx(st, 'roll', { pid, dice: st.dice.slice() });
      if (!st.toMove.length) { log(st, `${P.name} has no planes up.`, pid); endTurn(st); return st; }
      st.step = 'move'; skipStuck(st); if (!st.toMove.length) endTurn(st);
      return st;
    }
    if (act.t === 'fly') { fly(st, pid, act); return st; }
    if (act.t === 'burst' || act.t === 'hold' || act.t === 'strafe') { fight(st, pid, act); return st; }
    return st;
  }

  function draw(st, p) {
    const s = st.sq[p.sq];
    while (p.hand.length < handSize(p)) {
      if (!s.deck.length) { if (!s.discard.length) break; s.deck = shuffle(st, s.discard); s.discard = []; }
      p.hand.push(s.deck.pop());
    }
  }
  function spend(st, p, card) { const i = p.hand.indexOf(card); if (i >= 0) { p.hand.splice(i, 1); st.sq[p.sq].discard.push(card); } }

  function fly(st, pid, act) {
    const p = st.planes[act.p], n = st.dice[act.d];
    st.used[act.d] = true; st.toMove = st.toMove.filter(id => id !== p.id);
    const from = [p.x, p.y], side = sideOf(p), route = validRoute(st, p, n, act.path, act.face);
    const went = [], flak = [];
    let shot = false;
    for (const [x, y] of act.path) {
      p.x = x; p.y = y; went.push([x, y]);
      if (crossedCell(side, x)) p.crossed = true;
      const a = enemyAA(st, side, x, y);
      if (a) {
        a.shown = true; flak.push({ x, y, hit: a.hit, i: went.length - 1 });
        if (a.hit) { shot = true; break; }
      }
    }
    const name = `${st.players[pid].name}'s ${SQUADRONS[p.sq].name}`;
    if (shot) {
      scoutCells(st, side, [from].concat(went));
      p.state = 'down'; for (const c of p.hand.splice(0)) st.sq[p.sq].discard.push(c);
      fx(st, 'fly', { p: p.id, pid, die: act.d, from, path: went, face: p.face, flak, down: true });
      log(st, `Flak! ${name} plane is shot down over ${sqName(p.x, p.y)}.`, pid);
      if (checkWin(st)) return;
      return nextPlane(st);
    }
    const land = route && route.land && went.length === act.path.length;
    if (land) { p.state = 'ground'; p.face = side === 0 ? 1 : 3; }
    else p.face = route && route.turn && went.length === act.path.length ? act.face : endFace({ x: from[0], y: from[1] }, went);
    const spotted = scoutCells(st, side, [from].concat(went));
    fx(st, 'fly', { p: p.id, pid, die: act.d, from, path: went, face: p.face, flak, land });
    for (const t of spotted) log(st, `👀 ${name} spots an enemy ${TARGET_NAME[t.kind]} at ${sqName(t.x, t.y)}!`, pid);
    if (spotted.length) fx(st, 'spot', { targets: spotted.map(t => t.id), pid });
    if (flak.length) log(st, `${name} flies through flak and gets away with it.`, pid);
    if (land) { log(st, `${name} plane lands at ${sqName(p.x, p.y)} to rearm.`, pid); return nextPlane(st); }
    // a bombing run: ended right over an enemy target
    const tg = targetAt(st, 1 - side, p.x, p.y);
    if (tg) {
      const b = bursts(p);
      if (!b.length) log(st, `${name} is right over the enemy ${TARGET_NAME[tg.kind]} but has no ammo left to drop.`, pid);
      else {
        const v = Math.min(...b); spend(st, p, 'B' + v);
        tg.dead = true; tg.seen = true; st.bombed[side]++;
        log(st, `💥 ${name} bombs the enemy ${TARGET_NAME[tg.kind]} at ${sqName(tg.x, tg.y)}!${targetsLeft(st, tg.side) ? ` ${targetsLeft(st, tg.side)} left.` : ''}`, pid, { big: true });
        fx(st, 'bomb', { p: p.id, target: tg.id, v });
        if (checkWin(st)) return;
      }
    }
    // a dogfight: ended next to an enemy plane and facing it
    const t = frontTarget(st, p);
    if (t) {
      const kind = angle(p, t);
      p.fought = true; t.fought = true;
      if (!bursts(p).length) { log(st, `${name} has the ${kindName(kind)} on ${st.players[ownerOf(st, t)].name} but no ammo left.`, pid); return nextPlane(st); }
      st.step = 'fight'; st.fight = { a: p.id, d: t.id, kind, step: 'shoot', waiting: pid };
      log(st, `Dogfight! ${name} gets a ${kindName(kind)} on ${st.players[ownerOf(st, t)].name}'s ${SQUADRONS[t.sq].name}.`, pid);
      fx(st, 'engage', { a: p.id, d: t.id, angle: kind });
      return;
    }
    const g = groundTargets(st, p);
    if (g.length && bursts(p).length) { st.step = 'fight'; st.fight = { a: p.id, kind: 'ground', step: 'strafe', targets: g.map(q => q.id), waiting: pid }; return; }
    log(st, `${name} flies to ${sqName(p.x, p.y)}.`, pid);
    nextPlane(st);
  }
  const kindName = k => ({ head: 'head-on shot', tail: 'tail', side: 'side shot', ground: 'strafing run' }[k]);

  function fight(st, pid, act) {
    const f = st.fight, a = st.planes[f.a], d = f.d != null ? st.planes[f.d] : null;
    const pn = p => `${st.players[ownerOf(st, p)].name}'s ${SQUADRONS[p.sq].name}`;
    if (act.t === 'hold') { log(st, `${pn(a)} holds fire.`, ownerOf(st, a)); fx(st, 'hold', { a: a.id }); return endFight(st); }
    if (act.t === 'strafe') {
      const t = st.planes[act.target], v = Math.min(...bursts(a));
      spend(st, a, 'B' + v);
      fx(st, 'strafe', { a: a.id, t: t.id, v });
      log(st, `${pn(a)} strafes the airfield with a Burst ${v} and destroys a parked plane.`, ownerOf(st, a));
      return down(st, t, a) || endFight(st);
    }
    // a burst
    if (f.step === 'head') { // the defender fires back in a head-on pass
      spend(st, d, 'B' + act.v);
      fx(st, 'shot', { a: d.id, d: a.id, v: act.v, angle: 'head', reply: true });
      if (act.v === f.bid) { log(st, `${pn(d)} answers with a Burst ${act.v}. Both miss!`, ownerOf(st, d)); fx(st, 'cancel', { a: a.id, d: d.id }); return endFight(st); }
      log(st, `${pn(d)} answers with a Burst ${act.v} and wins the pass!`, ownerOf(st, d));
      return down(st, a, d) || endFight(st);
    }
    spend(st, a, 'B' + act.v);
    fx(st, 'shot', { a: a.id, d: d.id, v: act.v, angle: f.kind });
    log(st, `${pn(a)} fires a Burst ${act.v}.`, ownerOf(st, a));
    if (f.kind === 'side') {
      if (has(d, 'R')) { spend(st, d, 'R'); fx(st, 'dodge', { d: d.id, a: a.id }); log(st, `${pn(d)} rolls out of the way!`, ownerOf(st, d)); return endFight(st); }
      return down(st, d, a) || endFight(st);
    }
    if (f.kind === 'tail') {
      if (has(d, 'L')) {
        spend(st, d, 'L');
        const ax = a.x, ay = a.y; a.x = d.x; a.y = d.y; d.x = ax; d.y = ay; d.face = a.face;
        fx(st, 'loop', { p: d.id, other: a.id });
        log(st, `${pn(d)} loops over and lands on ${pn(a)}'s tail!`, ownerOf(st, d));
        if (!bursts(d).length) { log(st, `${pn(d)} has no ammo to fire.`, ownerOf(st, d)); return endFight(st); }
        st.fight = { a: d.id, d: a.id, kind: 'tail', step: 'shoot', waiting: ownerOf(st, d) };
        return;
      }
      return down(st, d, a) || endFight(st);
    }
    // head-on: the defender may fire back with an equal (both miss) or higher (wins) burst
    const answers = [...new Set(bursts(d))].filter(v => v >= act.v);
    if (!answers.length) return down(st, d, a) || endFight(st);
    Object.assign(f, { step: 'head', bid: act.v, waiting: ownerOf(st, d) });
    if (answers.length === 1) return fight(st, ownerOf(st, d), { t: 'burst', v: answers[0] }); // only one answer: play it
  }

  // returns true when the game ended
  function down(st, victim, by) {
    const was = victim.state;
    victim.state = 'down'; for (const c of victim.hand.splice(0)) st.sq[victim.sq].discard.push(c);
    by.kills++; st.kills[sideOf(by)]++;
    const who = st.players[ownerOf(st, by)];
    fx(st, 'down', { p: victim.id, by: by.id, ground: was === 'ground' });
    log(st, `${st.players[ownerOf(st, victim)].name}'s ${SQUADRONS[victim.sq].name} plane goes down!${by.kills === 1 ? ` ${who.name}'s pilot is an Ace.` : by.kills === 2 ? ` ${who.name}'s pilot is a Double Ace!` : ''}`, ownerOf(st, by), { big: true });
    return checkWin(st);
  }
  function endFight(st) { st.fight = null; st.step = 'move'; nextPlane(st); }

  function skipStuck(st) {
    st.toMove = st.toMove.filter(id => {
      const p = st.planes[id]; if (!flying(p)) return false;
      const ok = st.dice.some((v, d) => !st.used[d] && routes(st, p, v).length);
      if (!ok) log(st, `${SQUADRONS[p.sq].name} plane is boxed in and holds its position.`, ownerOf(st, p));
      return ok;
    });
  }
  function nextPlane(st) {
    if (st.phase !== 'play') return;
    st.step = 'move';
    skipStuck(st);
    if (!st.toMove.length || st.used.every(Boolean)) endTurn(st);
  }
  function endTurn(st) {
    if (checkWin(st)) return;
    st.step = 'start'; st.dice = null; st.used = null; st.toMove = []; st.fight = null;
    for (let k = 0; k < st.order.length; k++) {
      st.oi = (st.oi + 1) % st.order.length;
      if (st.oi === 0) st.round++;
      if (playerAlive(st, st.order[st.oi])) break;
    }
    st.turn = st.order[st.oi];
    if (st.round > MAX_ROUNDS) return timeUp(st);
  }
  function checkWin(st) {
    for (const side of [0, 1]) if (!targetsLeft(st, side)) { finish(st, 1 - side, `${SIDES[1 - side].name} destroy every enemy target and win the war!`); return true; }
    // nobody left on either side: nothing more can happen
    if (!sideAlive(st, 0) && !sideAlive(st, 1)) { timeUp(st); return true; }
    return false;
  }
  function timeUp(st) {
    st.round = MAX_ROUNDS;
    const score = s => st.bombed[s] * 20 + st.kills[s] * 10 + sideAlive(st, s);
    const a = score(0), b = score(1);
    finish(st, a === b ? null : a > b ? 0 : 1, a === b ? 'Out of fuel. The war ends even.' : `Out of fuel. ${SIDES[a > b ? 0 : 1].name} wins on targets and victories.`);
  }
  function finish(st, side, text) {
    st.phase = 'over'; st.step = 'over'; st.fight = null; st.winnerSide = side;
    const team = side == null ? [] : st.players.filter(p => p.side === side);
    st.winner = team.length ? team.map(p => ({ p, k: st.planes.filter(q => p.sq.includes(q.sq)).reduce((s, q) => s + q.kills, 0) })).sort((x, y) => y.k - x.k)[0].p.id : null;
    log(st, text, null, { big: true });
    fx(st, 'over', { side });
  }

  // ---------- bots ----------
  const PNO = (bad, h) => Math.pow((16 - bad) / 16, h); // chance a hand of h cards holds none of `bad` cards in 16
  function attackOdds(a, kind, defHand) {
    const b = bursts(a); if (!b.length) return { win: 0, lose: 0 };
    if (kind === 'side') return { win: PNO(4, defHand), lose: 0 };
    if (kind === 'tail') return { win: PNO(2, defHand), lose: 0.15 * (1 - PNO(2, defHand)) };
    const v = Math.max(...b);
    return { win: PNO(2 * (6 - v), defHand), lose: 1 - PNO(2 * (5 - v), defHand) };
  }
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  function score(st, p, o, face) {
    if (o.risk >= 100) return -500;
    const foeSide = 1 - sideOf(p), seenT = st.targets.filter(t => t.side === foeSide && t.seen && !t.dead);
    let s = -o.risk * 5;
    const me = [o.x, o.y], b = bursts(p);
    const enemies = st.planes.filter(q => flying(q) && sideOf(q) !== sideOf(p));
    const parked = st.planes.filter(q => q.state === 'ground' && sideOf(q) !== sideOf(p));
    const home = landingCells(SQUADRONS[p.sq]).filter(([x, y]) => !planeAt(st, x, y, p.id));
    const weak = b.length <= 1 || (b.length <= 2 && Math.max(0, ...b) <= 2);
    if (o.land) return s + (b.length ? (weak ? 8 : -4) : 16);
    if (b.length && seenT.some(t => t.x === o.x && t.y === o.y)) s += 40; // bombing run
    // attack from here?
    const [dx, dy] = DIRS[face], t = enemies.find(q => q.x === o.x + dx && q.y === o.y + dy);
    if (t) { const k = angle({ face }, t), odds = attackOdds(p, k, t.hand.length); s += 14 * odds.win - 14 * odds.lose + (b.length ? 1 : -3); }
    else if (b.length && parked.some(q => dist([q.x, q.y], me) === 1)) s += 9;
    // exposure: enemies close enough to swing around behind me next turn
    for (const e of enemies) {
      const d = dist([e.x, e.y], me);
      if (d >= 2 && d <= 7) { const [fx2, fy2] = DIRS[face]; const behind = (e.x - o.x) * fx2 + (e.y - o.y) * fy2 < 0; s -= behind ? 2.2 : 1.2; }
      if (d === 1 && !(e.x === o.x + dx && e.y === o.y + dy)) s -= 3; // parked beside an enemy without facing it
    }
    // where to head
    const start = [p.x, p.y];
    if (!b.length && (p.fought || p.crossed || crossedCell(sideOf(p), o.x)) && home.length) {
      const g = c => Math.min(...home.map(h => dist(h, c)));
      s += (g(start) - g(me)) * 1.4;
    } else {
      // targets first: known ones, else the nearest enemy ground nobody on my side has looked at yet
      const scout = st.scout[sideOf(p)];
      const unseen = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (scout[y * W + x] === '0') unseen.push([x, y]);
      const tgoals = b.length ? (seenT.length ? seenT.map(t => [t.x, t.y]) : unseen) : [];
      if (tgoals.length) { const g = c => Math.min(...tgoals.map(h => dist(h, c))); s += (g(start) - g(me)) * (seenT.length ? 1.6 : 1.0); }
      // and chase enemy planes
      const goals = enemies.map(q => [q.x, q.y]);
      if (goals.length) { const g = c => Math.min(...goals.map(h => dist(h, c))); s += (g(start) - g(me)) * 0.5; }
    }
    // face the nearest enemy so it is in front, not behind
    const near = enemies.slice().sort((a2, b2) => dist([a2.x, a2.y], me) - dist([b2.x, b2.y], me))[0];
    if (near) { const vx = near.x - o.x, vy = near.y - o.y; s += 0.35 * (vx * dx + vy * dy) / Math.max(1, Math.abs(vx) + Math.abs(vy)); }
    // keep off the edges a little
    if (o.x === 0 || o.y === 0 || o.x === W - 1 || o.y === H - 1) s -= 0.2;
    return s + ((o.x * 7 + o.y * 13 + face * 3 + st.v) % 10) * 0.003;
  }
  function botAction(st, pid) {
    if (st.step === 'fight') {
      const f = st.fight; if (!f || f.waiting !== pid) return null;
      if (f.step === 'strafe') return { t: 'strafe', target: f.targets[0] };
      if (f.step === 'head') { const d = st.planes[f.d]; const vs = bursts(d).filter(v => v >= f.bid).sort((a, b) => a - b); const up = vs.find(v => v > f.bid); return { t: 'burst', v: up != null ? up : vs[0] }; }
      const a = st.planes[f.a], vs = bursts(a).sort((x, y) => x - y);
      if (!vs.length) return { t: 'hold' };
      if (f.kind === 'head') { const odds = attackOdds(a, 'head', st.planes[f.d].hand.length); return odds.win >= odds.lose || a.hand.length <= 2 ? { t: 'burst', v: vs[vs.length - 1] } : { t: 'hold' }; }
      return { t: 'burst', v: vs[0] };
    }
    if (st.turn !== pid || st.phase !== 'play') return null;
    if (st.step === 'start') {
      // keep up to two planes per squadron in the air; the third waits at home
      for (const s of canLaunch(st, pid)) {
        const up = st.planes.filter(q => q.sq === s && flying(q)).length;
        if (up < 2) { const p = st.planes.find(q => q.sq === s && q.state === 'ground'); return { t: 'launch', p: p.id }; }
      }
      return { t: 'roll' };
    }
    let best = null, bs = -1e9;
    for (const id of st.toMove) {
      const p = st.planes[id];
      st.dice.forEach((v, d) => {
        if (st.used[d]) return;
        // with two planes to fly, a plane's choice also decides the other's die: prefer the split that suits both
        for (const o of destinations(st, p, v)) {
          const sc = score(st, p, o, o.face);
          if (sc > bs) { bs = sc; best = o.turn ? { t: 'fly', p: id, d, path: o.path, face: o.face } : { t: 'fly', p: id, d, path: o.path }; }
        }
      });
    }
    return best;
  }

  const SA = { turnCost, SPOT, TARGET_NAME, targetsLeft, targetAt, endFace, W, H, NML, MAX_ROUNDS, DIRS, FACE_NAME, SQUADRONS, SIDES, DECK, SEAT_SIDES, SEAT_SQ, cardName, handSize, rank, sqName, landingCells, aaCells,
    newGame, legal, isLegal, apply, botAction, routes, destinations, routeRisk, validRoute, angle, frontTarget, groundTargets, canLaunch, bursts, sideOf, ownerOf, planeAt, enemyAA, attackOdds };
  if (typeof module !== 'undefined' && module.exports) module.exports = SA; else root.SA = SA;
})(typeof window !== 'undefined' ? window : globalThis);
