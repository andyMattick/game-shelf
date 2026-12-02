/* Strata Strike — rules engine and bots.
 * Four layers stacked on one 9×9 sea map: Deep (submarines), Surface (hovercraft), Air (choppers), Orbit (satellites).
 * Each cell holds at most one unit per layer. Every unit type hunts the type in one other layer:
 *   Satellites zap Choppers · Choppers blast Hovercraft · Hovercraft depth-charge Subs · Subs launch missiles at Satellites
 * and any unit can ram an enemy of its own type. Knock out every enemy HQ to win.
 * Pure logic, no DOM. Works in the browser (window.SS) and Node (module.exports). */
(function (root) {
  'use strict';
  const H = 11; // tall board: fits a phone held upright. 7 wide for 2 fleets, 9 wide for 3–4
  const ORDERS = 3, MAX_ROUNDS = 20, HQ_HP = 3, REINFORCE_EVERY = 4;
  const TYPES = ['sub', 'hover', 'heli', 'sat'];
  const LAYER = { sub: 0, hover: 1, heli: 2, sat: 3 };
  const LAYERS = ['Deep', 'Surface', 'Air', 'Orbit'];
  const PREY = { sat: 'heli', heli: 'hover', hover: 'sub', sub: 'sat' };
  const HUNTER = { heli: 'sat', hover: 'heli', sub: 'hover', sat: 'sub' };
  const RANGE = { sub: 2, hover: 3, heli: 3, sat: 3 };
  const NAME = { sub: 'Submarine', hover: 'Hovercraft', heli: 'Chopper', sat: 'Satellite' };
  const PLURAL = { sub: 'Submarines', hover: 'Hovercraft', heli: 'Choppers', sat: 'Satellites' };
  const VALUE = { sub: 3, hover: 3, heli: 3, sat: 4 };
  const ATTACK = { sat: 'zaps', heli: 'blasts', hover: 'depth-charges', sub: 'fires a missile at' };
  const TEAMS = [
    { key: 'red', name: 'Red Fleet', color: '#ff5a5f' },
    { key: 'blue', name: 'Blue Fleet', color: '#4da3ff' },
    { key: 'green', name: 'Green Fleet', color: '#3fd68a' },
    { key: 'orange', name: 'Orange Fleet', color: '#ff8a3d' }
  ];
  const LAYOUTS = {
    7: { hq: { 2: [[0, 0], [6, 10]] }, plus: [3, 5], islets: [[[1, 3], [5, 3], [1, 7], [5, 7]], [[3, 2], [3, 8], [0, 5], [6, 5]], [[2, 3], [4, 7], [4, 3], [2, 7]], [[3, 1], [3, 9], [1, 5], [5, 5]]] },
    9: { hq: { 3: [[0, 0], [8, 0], [4, 10]], 4: [[0, 0], [8, 10], [8, 0], [0, 10]] }, plus: [4, 5], islets: [[[2, 3], [6, 3], [2, 7], [6, 7]], [[4, 2], [4, 8], [1, 5], [7, 5]], [[3, 3], [5, 7], [5, 3], [3, 7]], [[4, 1], [4, 9], [2, 5], [6, 5]]] }
  };

  // ---------- rng ----------
  function rand(st) { st.seed = (st.seed + 0x6D2B79F5) | 0; let t = st.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  // the bots' own random stream: made once from the seed at the start, never drawn by the dice, so a bot's choice doesn't
  // depend on the dice still to come (no peeking) and a bot never changes the state. Old saves without it use 0.
  const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; };
  const botSeed = st => st.botSeed | 0;
  const rint = (st, n) => Math.floor(rand(st) * n);

  // ---------- map ----------
  function makeMap(st, hqs) {
    const W = st.w, Lay = LAYOUTS[W];
    const m = Array.from({ length: H }, () => Array(W).fill('w'));
    for (const [cx, cy] of hqs) { const [dx, dy] = homeDir(st, cx, cy); m[cy][cx] = 'l'; m[cy][cx + dx] = 'l'; m[cy + dy][cx] = 'l'; }
    const [px, py] = Lay.plus;
    for (const [x, y] of [[px, py], [px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]]) m[y][x] = 'l';
    for (const [x, y] of Lay.islets[rint(st, Lay.islets.length)]) m[y][x] = 'l';
    return m;
  }
  function homeDir(st, cx, cy) { return [cx >= st.w / 2 ? -1 : 1, cy >= H / 2 ? -1 : 1]; }

  // ---------- setup ----------
  function newGame(opts) {
    const seed = (opts.seed != null ? opts.seed : Math.random() * 2 ** 31) | 0;
    const st = { v: 0, seed, phase: 'play', round: 1, turn: 0, orders: ORDERS, w: 7, h: H, map: null, players: [], units: [], log: [], fx: { seq: 0 }, winner: null, scores: null };
    st.gid = seed; // fixed game id: the seed itself changes with every random roll
    st.botSeed = fmix(seed ^ 0x9E3779B9); // the bots' own noise: never drawn by the dice (see botSeed)
    const list = (opts.players || []).slice(0, 4);
    if (list.length < 2) throw new Error('Need at least 2 fleets.');
    st.w = list.length > 2 ? 9 : 7;
    const hqs = LAYOUTS[st.w].hq[list.length];
    st.map = makeMap(st, hqs);
    const used = new Set();
    list.forEach((p, i) => {
      let team = p.team != null && !used.has(p.team) ? p.team : [0, 1, 2, 3].find(k => !used.has(k)); used.add(team);
      const [cx, cy] = hqs[i];
      st.players.push({ id: i, name: (p.name || TEAMS[team].name).slice(0, 16), team, bot: !!p.bot, cid: p.cid || null, hq: { x: cx, y: cy, hp: HQ_HP }, alive: true, kills: 0, lost: [] });
      const [dx, dy] = homeDir(st, cx, cy);
      const add = (type, x, y) => st.units.push({ id: st.units.length, owner: i, type, x, y, alive: true, acted: false });
      add('sub', cx + 2 * dx, cy + dy); add('sub', cx + dx, cy + 2 * dy);
      add('hover', cx + dx, cy + dy); add('hover', cx + 2 * dx, cy + 2 * dy);
      add('heli', cx + dx, cy); add('heli', cx, cy + dy);
      add('sat', cx + dx, cy + dy);
    });
    st.turn = 0;
    st.orders = ordersFor(st, 0);
    log(st, `⚓ Battle stations! ${st.players[0].name} moves first.`);
    return st;
  }

  // ---------- helpers ----------
  const clone = s => JSON.parse(JSON.stringify(s));
  function log(st, t, who) { st.log.push({ t, who: who == null ? null : who, r: st.round }); if (st.log.length > 60) st.log.shift(); }
  function fx(st, kind, data) { st.fx = Object.assign({ seq: (st.fx.seq || 0) + 1, kind }, data || {}); st.fxHist = (st.fxHist || []).concat([st.fx]).slice(-8); }
  const unitAt = (st, x, y, layer) => st.units.find(u => u.alive && u.x === x && u.y === y && LAYER[u.type] === layer) || null;
  const hqAt = (st, x, y) => st.players.find(p => p.alive && p.hq.x === x && p.hq.y === y) || null;
  
  function passable(st, type, x, y) {
    if (type === 'sub') return st.map[y][x] === 'w';
    if (type === 'hover') return !hqAt(st, x, y);
    return true;
  }
  function ordersFor(st, pid) { return Math.min(ORDERS, st.units.filter(u => u.alive && u.owner === pid).length); }

  // cells a unit can stop on (BFS over 8 neighbours, up to its range); satellites wrap around the edges (orbit)
  function reach(st, u) {
    const L = LAYER[u.type], R = RANGE[u.type], wrap = u.type === 'sat', W = st.w;
    const key = (x, y) => y * W + x; const wrapX = x => ((x % W) + W) % W, wrapY = y => ((y % H) + H) % H;
    const seen = new Map([[key(u.x, u.y), 0]]); const q = [[u.x, u.y]]; const out = [];
    while (q.length) {
      const [x, y] = q.shift(); const d = seen.get(key(x, y));
      if (d >= R) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        let nx = x + dx, ny = y + dy;
        if (wrap) { nx = wrapX(nx); ny = wrapY(ny); } else if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = key(nx, ny); if (seen.has(k)) continue;
        if (!passable(st, u.type, nx, ny)) continue;
        const occ = unitAt(st, nx, ny, L);
        if (occ && occ.owner === u.owner) continue;
        seen.set(k, d + 1);
        out.push([nx, ny]);
        if (!occ) q.push([nx, ny]); // can stop on (ram) an enemy, but not fly through it
      }
    }
    return out;
  }

  // the route a unit takes to (x,y): list of [x,y] from its square to the goal (same search as reach)
  function pathTo(st, u, gx, gy) {
    const L = LAYER[u.type], R = RANGE[u.type], wrap = u.type === 'sat', W = st.w;
    const key = (x, y) => y * W + x; const wrapX = x => ((x % W) + W) % W, wrapY = y => ((y % H) + H) % H;
    const prev = new Map([[key(u.x, u.y), null]]); const dist = new Map([[key(u.x, u.y), 0]]); const q = [[u.x, u.y]];
    while (q.length) {
      const [x, y] = q.shift(); const d = dist.get(key(x, y));
      if (x === gx && y === gy) break;
      if (d >= R) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        let nx = x + dx, ny = y + dy;
        if (wrap) { nx = wrapX(nx); ny = wrapY(ny); } else if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = key(nx, ny); if (prev.has(k)) continue;
        if (!passable(st, u.type, nx, ny)) continue;
        const occ = unitAt(st, nx, ny, L);
        if (occ && occ.owner === u.owner) continue;
        prev.set(k, [x, y]); dist.set(k, d + 1);
        if (!occ || (nx === gx && ny === gy)) q.push([nx, ny]);
      }
    }
    const out = []; let c = [gx, gy];
    if (!prev.has(key(gx, gy))) return [[u.x, u.y], [gx, gy]];
    while (c) { out.unshift(c); c = prev.get(key(c[0], c[1])); }
    return out;
  }

  // what attacking from (x,y) would hit, for a unit of this type and owner
  function targetsAt(st, owner, type, x, y, moving) {
    const hits = [];
    const L = LAYER[type];
    if (moving) { const same = unitAt(st, x, y, L); if (same && same.owner !== owner) hits.push({ kind: 'ram', unit: same.id }); }
    const prey = unitAt(st, x, y, LAYER[PREY[type]]); if (prey && prey.owner !== owner) hits.push({ kind: 'strike', unit: prey.id });
    if (type === 'heli') { const h = hqAt(st, x, y); if (h && h.id !== owner) hits.push({ kind: 'hq', pid: h.id }); }
    if (type === 'hover') { const h = st.players.find(p => p.alive && p.id !== owner && Math.max(Math.abs(p.hq.x - x), Math.abs(p.hq.y - y)) === 1); if (h) hits.push({ kind: 'hq', pid: h.id }); }
    return hits;
  }

  function legal(st, pid) {
    const A = [];
    if (st.phase !== 'play' || st.turn !== pid) return A;
    A.push({ t: 'end' });
    if (st.orders <= 0) return A;
    for (const u of st.units) {
      if (!u.alive || u.owner !== pid || u.acted) continue;
      for (const [x, y] of reach(st, u)) A.push({ t: 'move', u: u.id, x, y });
      if (targetsAt(st, pid, u.type, u.x, u.y, false).length) A.push({ t: 'fire', u: u.id });
    }
    return A;
  }
  const same = (a, b) => a.t === b.t && a.u === b.u && a.x === b.x && a.y === b.y;
  const isLegal = (st, pid, a) => legal(st, pid).some(b => same(a, b));

  // ---------- apply ----------
  function apply(state, pid, act) {
    if (!isLegal(state, pid, act)) throw new Error('That order is not allowed right now.');
    const st = clone(state); st.v++;
    const P = st.players[pid];
    if (act.t === 'end') { log(st, `⏭️ ${P.name} ends the turn.`, pid); nextTurn(st); return st; }
    const u = st.units[act.u];
    const label = `${P.name}'s ${NAME[u.type]}`;
    let hits;
    if (act.t === 'move') {
      const from = { x: u.x, y: u.y };
      const path = pathTo(st, u, act.x, act.y);
      hits = targetsAt(st, pid, u.type, act.x, act.y, true);
      u.x = act.x; u.y = act.y;
      fx(st, 'move', { u: u.id, type: u.type, from, to: { x: u.x, y: u.y }, path, hits: [] });
      if (!hits.length) log(st, `${icon(u.type)} ${label} moves to ${sqName(u.x, u.y)}.`, pid);
    } else { hits = targetsAt(st, pid, u.type, u.x, u.y, false); fx(st, 'fire', { u: u.id, type: u.type, at: { x: u.x, y: u.y }, hits: [] }); }
    u.acted = true; st.orders--;
    resolve(st, P, u, label, hits);
    if (st.phase === 'play' && (st.orders <= 0 || !legal(st, pid).some(a => a.t !== 'end'))) nextTurn(st);
    return st;
  }

  function resolve(st, P, u, label, hits) {
    const done = [];
    for (const h of hits) {
      if (h.kind === 'ram' || h.kind === 'strike') {
        const t = st.units[h.unit]; if (!t.alive) continue;
        t.alive = false; P.kills++; st.players[t.owner].lost.push(t.type);
        const tl = `${st.players[t.owner].name}'s ${NAME[t.type]}`;
        log(st, h.kind === 'ram' ? `💥 ${label} rams ${tl}!` : `🎯 ${label} ${ATTACK[u.type]} ${tl}!`, P.id);
        done.push({ kind: h.kind, unit: t.id, type: t.type, owner: t.owner, x: t.x, y: t.y });
      } else if (h.kind === 'hq') {
        const E = st.players[h.pid]; if (!E.alive) continue;
        E.hq.hp--;
        done.push({ kind: 'hq', pid: E.id, x: E.hq.x, y: E.hq.y, hp: E.hq.hp });
        if (E.hq.hp <= 0) {
          E.alive = false; E.outAt = st.v; P.kills += 2;
          for (const k of st.units) if (k.owner === E.id) k.alive = false;
          log(st, `🔥 ${label} knocks out ${E.name}'s HQ! ${E.name} is out.`, P.id);
          done[done.length - 1].destroyed = true;
        } else log(st, `🏰 ${label} hits ${E.name}'s HQ! (${E.hq.hp} shield${E.hq.hp === 1 ? '' : 's'} left)`, P.id);
      }
    }
    st.fx.hits = done;
    const alive = st.players.filter(p => p.alive);
    if (alive.length === 1) { st.phase = 'over'; st.winner = alive[0].id; log(st, `🏆 ${alive[0].name} rules sea to space!`, alive[0].id); }
  }

  function nextTurn(st) {
    for (const u of st.units) u.acted = false;
    let t = st.turn;
    for (let k = 0; k < st.players.length; k++) {
      t = (t + 1) % st.players.length;
      if (t === 0) st.round++;
      if (st.players[t].alive) break;
    }
    st.turn = t;
    if (st.round > MAX_ROUNDS) return timeUp(st);
    if (st.round % REINFORCE_EVERY === 0 && st.players[t].lost.length) reinforce(st, t);
    st.orders = ordersFor(st, t);
    if (st.orders === 0) { log(st, `${st.players[t].name} has no ships left to move.`, t); }
  }

  function reinforce(st, pid) {
    const P = st.players[pid]; if (P.reinforcedRound === st.round) return;
    P.reinforcedRound = st.round;
    const type = P.lost[P.lost.length - 1];
    const L = LAYER[type];
    // nearest free spot to the HQ this type may stand on
    let best = null, bd = 99;
    for (let y = 0; y < H; y++) for (let x = 0; x < st.w; x++) {
      if (!passable(st, type, x, y) || unitAt(st, x, y, L)) continue;
      const d = Math.max(Math.abs(x - P.hq.x), Math.abs(y - P.hq.y));
      if (d < bd) { bd = d; best = [x, y]; }
    }
    if (!best || bd > 3) return;
    P.lost.pop();
    st.units.push({ id: st.units.length, owner: pid, type, x: best[0], y: best[1], alive: true, acted: false });
    log(st, `🛠️ Reinforcements! A new ${NAME[type]} joins ${P.name}.`, pid);
    fx(st, 'reinforce', { u: st.units.length - 1, type, at: { x: best[0], y: best[1] } });
  }

  function timeUp(st) {
    st.round = MAX_ROUNDS;
    st.phase = 'over';
    st.scores = st.players.map(p => p.alive ? p.hq.hp * 3 + st.units.filter(u => u.alive && u.owner === p.id).length + p.kills : -1);
    const best = Math.max(...st.scores);
    const winners = st.scores.map((s, i) => s === best ? i : -1).filter(i => i >= 0);
    st.winner = winners.length === 1 ? winners[0] : null;
    log(st, st.winner != null ? `⏱️ Time! ${st.players[st.winner].name} wins on points.` : '⏱️ Time! It\'s a tie.');
    fx(st, 'time', {});
  }

  const sqName = (x, y) => String.fromCharCode(65 + x) + (y + 1);
  function icon(t) { return { sub: '🌊', hover: '🚤', heli: '🚁', sat: '🛰️' }[t]; }

  // ---------- bot ----------
  function botAction(st, pid) {
    const A = legal(st, pid);
    if (A.length <= 1) return { t: 'end' };
    const me = st.players[pid];
    const enemies = st.units.filter(u => u.alive && u.owner !== pid);
    const reachOf = new Map();
    for (const e of enemies) { const s = new Set(reach(st, e).map(([x, y]) => x + ',' + y)); s.add(e.x + ',' + e.y); reachOf.set(e.id, s); }
    const danger = (type, x, y) => enemies.some(e => (PREY[e.type] === type || e.type === type) && reachOf.get(e.id).has(x + ',' + y));
    const enemyHQs = st.players.filter(p => p.alive && p.id !== pid);
    const dist = (u, x0, y0, x1, y1) => { let dx = Math.abs(x0 - x1), dy = Math.abs(y0 - y1); if (u.type === 'sat') { dx = Math.min(dx, st.w - dx); dy = Math.min(dy, H - dy); } return Math.max(dx, dy); };
    const goal = (u, x, y) => {
      let best = 99;
      for (const e of enemies) if (e.type === PREY[u.type]) best = Math.min(best, dist(u, x, y, e.x, e.y));
      if (u.type === 'heli' || u.type === 'hover') for (const p of enemyHQs) best = Math.min(best, dist(u, x, y, p.hq.x, p.hq.y) * 0.8);
      return best;
    };
    // threats to my HQ: enemy choppers/hovercraft near it
    const myThreat = enemies.filter(e => (e.type === 'heli' || e.type === 'hover') && Math.max(Math.abs(e.x - me.hq.x), Math.abs(e.y - me.hq.y)) <= 3);
    const jitter = () => rand({ seed: (botSeed(st) ^ (st.v * 131) ^ (pid * 7)) | 0 }) * 0.2;
    let best = null, bs = -1e9, k = 0;
    for (const a of A) {
      if (a.t === 'end') continue;
      const u = st.units[a.u];
      const x = a.t === 'move' ? a.x : u.x, y = a.t === 'move' ? a.y : u.y;
      const hits = targetsAt(st, pid, u.type, x, y, a.t === 'move');
      let s = 0;
      for (const h of hits) {
        if (h.kind === 'hq') { const E = st.players[h.pid]; s += E.hq.hp <= 1 ? 40 : 7; }
        else { const t = st.units[h.unit]; s += VALUE[t.type] * 2 + (myThreat.some(e => e.id === t.id) ? 4 : 0); }
      }
      const wasDanger = danger(u.type, u.x, u.y), isDanger = danger(u.type, x, y);
      if (isDanger) s -= VALUE[u.type] * 1.6; else if (wasDanger) s += VALUE[u.type] * 1.2;
      if (a.t === 'move') { s += (goal(u, u.x, u.y) - goal(u, x, y)) * 0.45; }
      // keep a guard near home if attackers come
      if (myThreat.length && u.type === HUNTER[myThreat[0].type]) s += (dist(u, u.x, u.y, myThreat[0].x, myThreat[0].y) - dist(u, x, y, myThreat[0].x, myThreat[0].y)) * 0.6;
      s += ((k++ * 2654435761 + st.v * 97 + botSeed(st)) % 1000) / 1000 * 0.15 + jitter() * 0;
      if (s > bs) { bs = s; best = a; }
    }
    if (!best || bs < -2) return { t: 'end' };
    return best;
  }

  const SS = { W: 7, H, PLURAL: null, ORDERS, MAX_ROUNDS, HQ_HP, REINFORCE_EVERY, TYPES, LAYER, LAYERS, PREY, HUNTER, RANGE, NAME, VALUE, TEAMS, sqName, newGame, legal, isLegal, apply, botAction, reach, pathTo, targetsAt, unitAt, hqAt };
  SS.PLURAL = PLURAL;
  if (typeof module !== 'undefined' && module.exports) module.exports = SS; else root.SS = SS;
})(typeof window !== 'undefined' ? window : globalThis);
