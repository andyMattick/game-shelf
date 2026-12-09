/* ---------------------------------------------------------------------------
 * funzone.js: the Fun zone's mini-games and the laser match you can watch (Dec 9 2026). NO DOM, no Sim state.
 *   FunZone.Pool     a top-down pool table: deterministic physics (fixed steps), 8-ball rules, a seeded opponent
 *   FunZone.Putt     a mini golf hole on the course's 12x7 grid, the same rolling ball and bounces as the pool table
 *   FunZone.Drive    the long-drive swing meter: power, then accuracy, with wind; the result is a pure function
 *   FunZone.Match    a laser tag match on the course you designed, for the Watch view (players move, duck and tag)
 * Everything runs from its inputs and a seed (mulberry32), so a test gets the same rack, putt or match every time.
 * The UI (funzone-ui.js) draws them; the sim (sim.js) only hears the result (a prize, a drive on the board).
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(seed) { let a = seed | 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // a rolling ball slows by `dec` units/s² (friction), and stops when it is crawling
  function roll(b, dec, dt) { const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (sp <= dec * dt || sp < 0.004) { b.vx = 0; b.vy = 0; return 0; } const k = (sp - dec * dt) / sp; b.vx *= k; b.vy *= k; return sp; }
  // a ball against an axis-aligned box (a cushion's corner, a wall cell): push it out and bounce (e = restitution)
  function bounceBox(b, r, x0, y0, x1, y1, e) {
    const cx = clamp(b.x, x0, x1), cy = clamp(b.y, y0, y1), dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return false;
    let nx, ny, d = Math.sqrt(d2);
    if (d > 1e-9) { nx = dx / d; ny = dy / d; } else { // centre inside the box: out the nearest side
      const l = b.x - x0, rr = x1 - b.x, t = b.y - y0, bt = y1 - b.y, m = Math.min(l, rr, t, bt);
      nx = m === l ? -1 : m === rr ? 1 : 0; ny = m === t ? -1 : m === bt ? 1 : 0; if (nx && ny) ny = 0; d = -m;
    }
    b.x += nx * (r - d); b.y += ny * (r - d); const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    return true;
  }

  // =========================================================================== POOL
  // The table is 2 x 1 (units); a ball's radius 0.028. Six pockets: four corners and the middle of each long side.
  const P = { W: 2, H: 1, R: 0.028, dt: 1 / 240, fric: 0.32, cush: 0.78, ball: 0.95, vmax: 4.4, corner: 0.072, side: 0.062, mouth: 0.11, maxT: 25 };
  const POCKETS = [{ x: 0, y: 0, r: P.corner }, { x: 1, y: -0.012, r: P.side }, { x: 2, y: 0, r: P.corner }, { x: 0, y: 1, r: P.corner }, { x: 1, y: 1.012, r: P.side }, { x: 2, y: 1, r: P.corner }];
  const HEAD = { x: 0.5, y: 0.5 }, FOOT = { x: 1.5, y: 0.5 };
  const group = (id) => id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe';
  const BALL_COL = ['#f8f4e8', '#f2c12e', '#2a5fd4', '#d93a2f', '#7b3fb0', '#f07b22', '#2a9d4b', '#8a2b1f', '#1a1a1a', '#f2c12e', '#2a5fd4', '#d93a2f', '#7b3fb0', '#f07b22', '#2a9d4b', '#8a2b1f'];
  function rack(seed) { // the 8 in the middle of the third row, a solid and a stripe in the back corners, the rest shuffled by the seed
    const r = rng(seed || 1), rest = [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const st = rest.findIndex(id => id > 8), so = rest.findIndex(id => id < 8), cs = rest.splice(Math.max(st, so), 1)[0], cl = rest.splice(Math.min(st, so), 1)[0]; // a solid and a stripe for the back corners
    let k = 0; const dx = P.R * 2 * 0.8661 + 0.0004, dy = P.R * 2 + 0.0004, balls = [{ id: 0, x: HEAD.x, y: HEAD.y, vx: 0, vy: 0, in: false }];
    for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) {
      const id = row === 0 ? 1 : row === 2 && j === 1 ? 8 : row === 4 && j === 0 ? cl : row === 4 && j === 4 ? cs : rest[k++];
      balls.push({ id, x: FOOT.x + row * dx, y: FOOT.y + (j - row / 2) * dy, vx: 0, vy: 0, in: false });
    }
    return balls.sort((a, b) => a.id - b.id);
  }
  function nearPocket(b) { for (const p of POCKETS) { const dx = b.x - p.x, dy = b.y - p.y; if (dx * dx + dy * dy < P.mouth * P.mouth) return true; } return false; }
  // one fixed step of the table. ev collects what happened: first ball the cue touched, pockets, cushions.
  function poolStep(balls, ev) {
    const dt = P.dt, R = P.R;
    for (const b of balls) { if (b.in) continue; if (b.vx || b.vy) { roll(b, P.fric, dt); b.x += b.vx * dt; b.y += b.vy * dt; } }
    for (const b of balls) { // cushions (not in a pocket's mouth: there it can drop)
      if (b.in || nearPocket(b)) continue;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * P.cush; ev.cush++; } else if (b.x > P.W - R) { b.x = P.W - R; b.vx = -Math.abs(b.vx) * P.cush; ev.cush++; }
      if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * P.cush; ev.cush++; } else if (b.y > P.H - R) { b.y = P.H - R; b.vy = -Math.abs(b.vy) * P.cush; ev.cush++; }
    }
    for (const b of balls) { // the pocket's jaws: anything past the rail near a pocket is a ball for the pocket or back on the table
      if (b.in) continue;
      for (const p of POCKETS) { const dx = b.x - p.x, dy = b.y - p.y; if (dx * dx + dy * dy < p.r * p.r) { b.in = true; b.vx = 0; b.vy = 0; ev.pocketed.push(b.id); ev.where.push(POCKETS.indexOf(p)); break; } }
      if (!b.in && (b.x < -0.05 || b.x > P.W + 0.05 || b.y < -0.05 || b.y > P.H + 0.05)) { b.x = clamp(b.x, R, P.W - R); b.y = clamp(b.y, R, P.H - R); b.vx = -b.vx * 0.5; b.vy = -b.vy * 0.5; }
    }
    for (let i = 0; i < balls.length; i++) { const a = balls[i]; if (a.in) continue; // ball against ball: equal masses, nearly elastic
      for (let j = i + 1; j < balls.length; j++) { const c = balls[j]; if (c.in) continue;
        const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || d2 < 1e-12) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny, over = (2 * R - d) / 2;
        a.x -= nx * over; a.y -= ny * over; c.x += nx * over; c.y += ny * over;
        if (vn > 0) { const jm = (1 + P.ball) / 2 * vn; a.vx -= jm * nx; a.vy -= jm * ny; c.vx += jm * nx; c.vy += jm * ny; }
        if (ev.first === null && (a.id === 0 || c.id === 0)) ev.first = a.id === 0 ? c.id : a.id;
      } }
    ev.t += dt;
  }
  const moving = (balls) => balls.some(b => !b.in && (b.vx || b.vy));
  const newEv = () => ({ first: null, pocketed: [], where: [], cush: 0, t: 0 });
  function strike(balls, angle, power) { const c = balls.find(b => b.id === 0); const v = clamp(power, 0.05, 1) * P.vmax; c.vx = Math.cos(angle) * v; c.vy = Math.sin(angle) * v; }
  function simulate(balls, angle, power) { strike(balls, angle, power); const ev = newEv(); let n = 0; while (moving(balls) && n++ < P.maxT / P.dt) poolStep(balls, ev); return ev; }

  // ---- 8-ball, kept simple (rules Andy can read in one go; FLAG):
  //  * after the break the table is "open"; the first ball you legally pot makes that your group (solids 1-7, stripes 9-15)
  //  * pot one of yours (any ball while open) and you shoot again; otherwise it is their turn
  //  * a foul (cue ball potted, no ball hit, or hitting the other group or the 8 first) gives the turn away and the cue
  //    ball goes back to the head spot
  //  * pot the 8 after all your group: you win. Pot it early, or scratch while potting it: you lose. The 8 on the break comes back.
  function newGame(seed, vs) { return { balls: rack(seed), turn: 0, groups: [null, null], open: true, over: false, winner: null, shots: 0, vs: vs || 'guest', seed: seed | 0, msg: 'Break! Drag to aim, set the power, then Shoot.', log: [] }; }
  const left = (g, grp) => g.balls.filter(b => !b.in && group(b.id) === grp).length;
  const mine = (g, who) => g.groups[who === undefined ? g.turn : who];
  function cleared(g, who) { const m = mine(g, who); return !!m && left(g, m) === 0; }
  function spot(g, id, at) { const b = g.balls.find(q => q.id === id); b.in = false; b.vx = 0; b.vy = 0; let x = at.x, y = at.y; // the nearest free spot along the line
    for (let k = 0; k < 40; k++) { if (!g.balls.some(q => q !== b && !q.in && (q.x - x) ** 2 + (q.y - y) ** 2 < (2.1 * P.R) ** 2)) break; x += (k % 2 ? -1 : 1) * 0.02 * (k + 1); }
    b.x = x; b.y = y; }
  function resolve(g, ev) {
    const who = g.turn, other = 1 - who, pots = ev.pocketed.filter(id => id !== 0), scratch = ev.pocketed.includes(0), brk = g.shots === 0;
    const myG = mine(g), clearedBefore = myG ? g.balls.filter(b => group(b.id) === myG).every(b => b.in && !pots.includes(b.id)) : false;
    let foul = scratch || ev.first === null, why = scratch ? 'Scratch! The cue ball went in.' : ev.first === null ? 'Foul: no ball was hit.' : '';
    if (!foul && !brk && ev.first !== null) {
      const fg = group(ev.first);
      if (g.open && fg === 'eight') { foul = true; why = 'Foul: the 8 first on an open table.'; }
      else if (!g.open && myG && !clearedBefore && fg !== myG) { foul = true; why = 'Foul: you hit the other group first.'; }
      else if (!g.open && clearedBefore && fg !== 'eight') { foul = true; why = 'Foul: the 8 was yours to hit.'; }
    }
    g.shots++;
    if (pots.includes(8)) {
      if (brk) { spot(g, 8, FOOT); }
      else { g.over = true; const win = clearedBefore && !foul; g.winner = win ? who : other; g.msg = win ? (who === 0 ? 'You sank the 8. You win!' : 'They sank the 8. They win.') : (who === 0 ? 'The 8 went in too soon. You lose.' : 'They sank the 8 too soon. You win!');
        if (scratch) g.msg = who === 0 ? 'Scratch on the 8. You lose.' : 'They scratched on the 8. You win!'; return g; }
    }
    if (g.open && !foul && !brk) { const p = pots.find(id => id !== 8); if (p) { g.groups[who] = group(p); g.groups[other] = group(p) === 'solid' ? 'stripe' : 'solid'; g.open = false; } }
    const mineNow = mine(g), good = !foul && pots.some(id => id !== 8 && (g.open || brk || group(id) === mineNow));
    if (scratch || foul) { spot(g, 0, HEAD); }
    const nm = (w) => w === 0 ? 'You' : (g.vs === 'house' ? 'The house' : 'Your opponent');
    const np = pots.filter(id => id !== 8).length;
    if (good) g.msg = nm(who) + ' potted ' + (np > 1 ? np + ' balls' : 'one') + ' and shoot' + (who === 0 ? '' : 's') + ' again.';
    else { g.turn = other; g.msg = (foul ? why + ' ' : pots.length ? 'Not your group. ' : 'No pot. ') + (g.turn === 0 ? 'Your turn.' : nm(g.turn) + '\'s turn.'); }
    if (g.groups[0] && !g.over) g.msg += ' (You: ' + g.groups[0] + 's)';
    g.log.push({ who, first: ev.first, pots: ev.pocketed.slice(), foul }); if (g.log.length > 60) g.log.shift();
    return g;
  }
  // one whole shot (no animation): strike, roll to rest, apply the rules
  function playShot(g, angle, power) { if (g.over) return g; const ev = simulate(g.balls, angle, power); resolve(g, ev); return g; }
  const clone = (g) => JSON.parse(JSON.stringify(g));
  function pathClear(balls, ax, ay, bx, by, skip) { // is the straight line from a to b free of other balls?
    const dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy) || 1e-9;
    for (const b of balls) { if (b.in || skip.includes(b.id)) continue; const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / (L * L), 0, 1), px = ax + dx * t - b.x, py = ay + dy * t - b.y; if (px * px + py * py < (2 * P.R * 0.98) ** 2) return false; }
    return true;
  }
  // the opponent's shot: try the cleanest pots (ghost-ball aim), play each out on a copy, keep the best, then wobble the
  // aim by its skill (a guest misses more than the house). Seeded, so a test gets the same shot from the same table.
  function aiShot(g, skill) {
    const r = rng((g.seed ^ Math.imul(g.shots + 1, 0x9E3779B1)) | 0), cue = g.balls.find(b => b.id === 0), who = g.turn, myG = mine(g);
    const targets = g.balls.filter(b => !b.in && b.id !== 0 && (g.shots === 0 ? b.id === 1 : g.open ? b.id !== 8 : cleared(g) ? b.id === 8 : group(b.id) === myG));
    const cands = [];
    for (const t of targets) for (const p of POCKETS) {
      const px = p.x, py = p.y, tx = px - t.x, ty = py - t.y, tl = Math.sqrt(tx * tx + ty * ty) || 1, gx = t.x - tx / tl * 2 * P.R, gy = t.y - ty / tl * 2 * P.R;
      const ax = gx - cue.x, ay = gy - cue.y, al = Math.sqrt(ax * ax + ay * ay) || 1, cut = Math.acos(clamp((ax * tx + ay * ty) / (al * tl), -1, 1));
      if (cut > 1.25) continue; if (!pathClear(g.balls, cue.x, cue.y, gx, gy, [0, t.id]) || !pathClear(g.balls, t.x, t.y, px, py, [t.id])) continue;
      cands.push({ ang: Math.atan2(ay, ax), cut, dist: al + tl });
    }
    cands.sort((a, b) => a.cut + a.dist * 0.15 - (b.cut + b.dist * 0.15));
    let best = null, bs = -1e9;
    for (const c of cands.slice(0, 6)) for (const pw of [0.42, 0.68]) {
      const h = clone(g); h.log = []; playShot(h, c.ang, pw);
      const sc = h.over ? (h.winner === who ? 1000 : -1000) : (h.turn === who ? 50 : 0) + (h.groups[who] ? (7 - left(h, h.groups[who])) * 6 : 0) - (h.log.length && h.log[h.log.length - 1].foul ? 40 : 0);
      if (sc > bs) { bs = sc; best = { angle: c.ang, power: pw }; }
    }
    if (!best) { // nothing clean: a safe tap toward a ball of ours
      const t = targets[0] || g.balls.find(b => !b.in && b.id !== 0); best = { angle: t ? Math.atan2(t.y - cue.y, t.x - cue.x) : r() * 6.283, power: g.shots === 0 ? 0.95 : 0.4 };
    }
    if (g.shots === 0) best = { angle: Math.atan2(FOOT.y - cue.y + (r() - 0.5) * 0.02, FOOT.x - cue.x), power: 0.95 };
    const noise = skill === 'house' ? 0.012 : skill === 'shark' ? 0.006 : 0.03;
    return { angle: best.angle + (r() - 0.5) * 2 * noise, power: clamp(best.power + (r() - 0.5) * 0.08, 0.1, 1) };
  }
  const Pool = { P, POCKETS, HEAD, FOOT, BALL_COL, group, rack, step: poolStep, newEv, strike, simulate, moving, newGame, resolve, playShot, aiShot, cleared, left, mine, clone };

  // =========================================================================== PUTT (mini golf)
  // A hole is the course's 12x7 grid (one unit a cell): W rock walls, ~ water (back to where you putted from, +1),
  // s sand (slow), R ramp (a push along the way you roll), M windmill (its sails block the gap half the time),
  // B bridge (over the water), T tee, C cup. The edge of the grid is a wall.
  const G = { w: 12, h: 7, r: 0.2, dt: 1 / 120, fric: 1.5, sand: 5.5, ramp: 2.6, vmax: 9, cup: 0.32, sink: 4.6, bounce: 0.72, max: 8, mill: 2.2 };
  const millOpen = (t, i) => ((t / G.mill + i * 0.137) % 1) > 0.5;
  function puttNew(cells, par) { const T = cells.indexOf('T'), C = cells.indexOf('C'); const tx = T % G.w + 0.5, ty = ((T / G.w) | 0) + 0.5;
    return { cells, par: par || 3, ball: { x: tx, y: ty, vx: 0, vy: 0 }, from: { x: tx, y: ty }, cup: { x: C % G.w + 0.5, y: ((C / G.w) | 0) + 0.5 }, strokes: 0, sunk: false, splash: 0, t: 0, msg: '' }; }
  const cellAt = (st, x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= G.w || cy >= G.h ? 'W' : st.cells[cy * G.w + cx]; };
  function puttHit(st, angle, power) { if (st.sunk || puttMoving(st)) return st; const v = clamp(power, 0.03, 1) * G.vmax; st.ball.vx = Math.cos(angle) * v; st.ball.vy = Math.sin(angle) * v; st.from = { x: st.ball.x, y: st.ball.y }; st.strokes++; st.msg = ''; return st; }
  const puttMoving = (st) => !!(st.ball.vx || st.ball.vy);
  function puttStep(st) {
    const b = st.ball, dt = G.dt; st.t += dt; if (st.sunk || !(b.vx || b.vy)) return st;
    const k = cellAt(st, b.x, b.y), sp0 = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (k === 'R' && sp0 > 0.05) { b.vx += b.vx / sp0 * G.ramp * dt; b.vy += b.vy / sp0 * G.ramp * dt; }
    roll(b, k === 's' ? G.sand : G.fric, dt); b.x += b.vx * dt; b.y += b.vy * dt;
    const x0 = Math.floor(b.x - G.r), x1 = Math.floor(b.x + G.r), y0 = Math.floor(b.y - G.r), y1 = Math.floor(b.y + G.r);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const out = cx < 0 || cy < 0 || cx >= G.w || cy >= G.h, c = out ? 'W' : st.cells[cy * G.w + cx];
      if (c === 'W' || (c === 'M' && !millOpen(st.t, cy * G.w + cx))) bounceBox(b, G.r, cx, cy, cx + 1, cy + 1, G.bounce);
    }
    if (cellAt(st, b.x, b.y) === '~') { st.splash++; st.strokes++; b.x = st.from.x; b.y = st.from.y; b.vx = 0; b.vy = 0; st.msg = 'Splash! Back you go (+1).'; if (st.strokes >= G.max) { st.sunk = true; st.picked = true; st.msg = 'Splash! Picked up after ' + st.strokes + '.'; } return st; }
    const dx = b.x - st.cup.x, dy = b.y - st.cup.y, d = Math.sqrt(dx * dx + dy * dy), sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (d < G.cup) { if (sp < G.sink) { st.sunk = true; b.x = st.cup.x; b.y = st.cup.y; b.vx = 0; b.vy = 0; st.msg = puttWord(st); } else { b.vx *= 0.7; b.vy *= 0.7; } }
    else if (d < G.cup * 1.6 && sp < 1.2) { b.vx -= dx / d * 2.2 * dt; b.vy -= dy / d * 2.2 * dt; } // the cup's slope draws a slow ball in
    if (!st.sunk && st.strokes >= G.max && !(b.vx || b.vy)) { st.sunk = true; st.picked = true; st.msg = 'Picked up after ' + G.max + '.'; }
    return st;
  }
  function puttWord(st) { const d = st.strokes - st.par; return st.strokes === 1 ? 'HOLE IN ONE!' : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par.' : d === 1 ? 'Bogey.' : '+' + d + '. Next hole!'; }
  function puttRun(st, maxS) { let n = 0; while (puttMoving(st) && !st.sunk && n++ < (maxS || 30) / G.dt) puttStep(st); return st; }
  const Putt = { G, create: puttNew, hit: puttHit, step: puttStep, run: puttRun, moving: puttMoving, millOpen, cellAt };

  // =========================================================================== DRIVE (long-drive bays)
  // Tap once to lock the power as the meter swings up, again to lock the accuracy as it swings across the middle. Hit
  // the top of the power (0.9-0.95) and the middle of the accuracy for a monster drive; past 0.95 is an overswing that
  // hooks. Wind: a tailwind carries, a headwind knocks it down, a crosswind pushes it offline. (FLAG: every number)
  const D = { pT: 0.7, aT: 0.5, base: 105, span: 185, over: 0.95, wobble: 1.8, off: 48, cross: 1.3, along: 1.5, fair: 22, overLoss: 28 };
  const tri = (x) => { x = ((x % 2) + 2) % 2; return x < 1 ? x : 2 - x; };
  function powerAt(t) { return tri(t / D.pT); }
  function accuracyAt(t) { const x = ((t / D.aT) % 4 + 4) % 4; return x < 1 ? x : x < 3 ? 2 - x : x - 4; }
  function wind(seed) { const r = rng(seed); return { mph: Math.round(r() * 16), deg: Math.round(r() * 360) }; }
  function driveResult(inp) {
    const pw = clamp(+inp.power || 0, 0, 1), over = pw > D.over, acc = clamp((+inp.accuracy || 0) * (over ? D.wobble : 1), -1.5, 1.5), w = inp.wind || { mph: 0, deg: 0 };
    const straight = 1 - Math.min(1, Math.abs(acc)), rad = w.deg * Math.PI / 180, along = w.mph * Math.cos(rad), cross = w.mph * Math.sin(rad);
    const carry = Math.max(20, (D.base + D.span * Math.pow(Math.min(pw, D.over) / D.over, 1.3)) * (0.72 + 0.28 * straight) + along * D.along - (over ? D.overLoss : 0));
    const offline = acc * D.off + cross * D.cross, rollY = Math.max(0, 10 + 20 * straight - Math.abs(offline) * 0.2), total = Math.round(carry + rollY);
    const fairway = Math.abs(offline) <= D.fair;
    return { carry: Math.round(carry), roll: Math.round(rollY), total, offline: Math.round(offline), fairway, over, label: total >= 300 ? 'MONSTER DRIVE!' : total >= 260 ? 'Big hit!' : total >= 200 ? 'Nice drive.' : over ? 'Overswing! Ease off the top.' : 'Keep swinging.' };
  }
  const Drive = { D, powerAt, accuracyAt, wind, result: driveResult };

  // =========================================================================== MATCH (laser tag, for the Watch view)
  // Players on two teams start at their base, run to cover or toward the other base, duck behind barrels, and tag
  // anyone they can see (walls, pillars and barrels block a laser; fog makes it harder). Reaching the other base is a
  // capture (+3). A tagged player sits out a moment at home. A match is 90 seconds, then a new one starts.
  const LZ = { speed: 2.4, range: 8, cool: 1.3, hit: 0.45, duckHit: 0.3, fogHit: 0.15, out: 2.5, len: 90, cap: 3 };
  const BLOCK = { W: 1, B: 1, P: 1, F: 1 }, SIGHT = { W: 1, B: 1, P: 1 };
  function bfsFrom(c, from) { const w = c.w, h = c.h, d = new Int16Array(w * h).fill(-1); if (from < 0 || BLOCK[c.cells[from]]) return d; const q = [from]; d[from] = 0;
    for (let i = 0; i < q.length; i++) { const k = q[i], x = k % w, y = (k / w) | 0; for (const n of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) if (n >= 0 && d[n] < 0 && !BLOCK[c.cells[n]]) { d[n] = d[k] + 1; q.push(n); } }
    return d; }
  function lineInfo(c, x0, y0, x1, y1) { // walk the line in small steps: blocked? through fog?
    const dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(L * 3); let fog = false;
    const a = Math.floor(y0) * c.w + Math.floor(x0), b = Math.floor(y1) * c.w + Math.floor(x1);
    for (let i = 1; i < n; i++) { const x = x0 + dx * i / n, y = y0 + dy * i / n, k = Math.floor(y) * c.w + Math.floor(x); if (k === a || k === b) continue; const ch = c.cells[k]; if (SIGHT[ch]) return { clear: false }; if (ch === 'F') return { clear: false }; }
    for (let k = 0; k < c.cells.length; k++) if (c.cells[k] === 'F') { const fx = k % c.w + 0.5, fy = ((k / c.w) | 0) + 0.5; const t = clamp(((fx - x0) * dx + (fy - y0) * dy) / (L * L || 1), 0, 1); if ((x0 + dx * t - fx) ** 2 + (y0 + dy * t - fy) ** 2 < 4) { fog = true; break; } }
    return { clear: true, fog, L };
  }
  function matchNew(course, n, seed) {
    const c = { w: course.w, h: course.h, cells: course.cells }, blue = c.cells.indexOf('b'), red = c.cells.indexOf('r'), door = (c.h - 1) * c.w + (c.w >> 1);
    const base = [blue >= 0 ? blue : door, red >= 0 ? red : door], dist = [bfsFrom(c, base[0]), bfsFrom(c, base[1])];
    const cover = []; for (let k = 0; k < c.cells.length; k++) { if (BLOCK[c.cells[k]] || (dist[0][k] < 0 && dist[1][k] < 0)) continue; const x = k % c.w, y = (k / c.w) | 0; for (const m of [x > 0 ? k - 1 : -1, x < c.w - 1 ? k + 1 : -1, y > 0 ? k - c.w : -1, y < c.h - 1 ? k + c.w : -1]) if (m >= 0 && BLOCK[c.cells[m]]) { cover.push(k); break; } }
    const M = { c, base, dist, cover, rnd: rng(seed || 7), t: 0, score: [0, 0], beams: [], pops: [], players: [], round: 1, winner: null, endT: 0 };
    n = clamp(n | 0 || 6, 2, 8);
    for (let i = 0; i < n; i++) { const tm = i % 2, k = base[tm]; M.players.push({ id: i, team: tm, x: k % c.w + 0.5 + (M.rnd() - 0.5) * 0.6, y: ((k / c.w) | 0) + 0.5 + (M.rnd() - 0.5) * 0.6, path: [], cool: M.rnd(), out: 0, duck: false, tags: 0, face: tm ? Math.PI : 0 }); }
    return M;
  }
  function pathTo(M, from, to) { // cells from 'from' to 'to' (BFS on the open grid)
    const c = M.c, d = bfsFrom(c, to); if (d[from] < 0) return []; const out = []; let k = from, guard = 0;
    while (k !== to && guard++ < 400) { const x = k % c.w, y = (k / c.w) | 0; let nx = -1; for (const m of [x > 0 ? k - 1 : -1, x < c.w - 1 ? k + 1 : -1, y > 0 ? k - c.w : -1, y < c.h - 1 ? k + c.w : -1]) if (m >= 0 && d[m] === d[k] - 1) { nx = m; break; } if (nx < 0) break; out.push(nx); k = nx; }
    return out;
  }
  function matchStep(M, dt) {
    const c = M.c, R = M.rnd; M.t += dt; M.beams = M.beams.filter(b => (b.t -= dt) > 0); M.pops = M.pops.filter(p => (p.t -= dt) > 0);
    if (M.winner !== null) { M.endT -= dt; if (M.endT <= 0) { M.score = [0, 0]; M.winner = null; M.t = 0; M.round++; } return M; }
    for (const p of M.players) {
      if (p.out > 0) { p.out -= dt; if (p.out <= 0) { const k = M.base[p.team]; p.x = k % c.w + 0.5; p.y = ((k / c.w) | 0) + 0.5; p.path = []; } continue; }
      const cell = Math.floor(p.y) * c.w + Math.floor(p.x);
      if (!p.path.length) { // somewhere to go: the other base (half the time) or a bit of cover nearer it
        const foe = M.base[1 - p.team], goal = R() < 0.45 || !M.cover.length ? foe : M.cover.filter(k => M.dist[1 - p.team][k] >= 0 && M.dist[1 - p.team][k] < M.dist[p.team][k] + 4)[Math.floor(R() * M.cover.length)] ?? foe;
        p.path = pathTo(M, cell, goal); p.wait = R() * 0.8; }
      if (p.wait > 0) { p.wait -= dt; } else if (p.path.length) {
        const k = p.path[0], tx = k % c.w + 0.5, ty = ((k / c.w) | 0) + 0.5, dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy), v = LZ.speed * (p.duck ? 0.6 : 1) * dt;
        if (d <= v) { p.x = tx; p.y = ty; p.path.shift(); if (R() < 0.18) p.wait = 0.4 + R() * 0.8; } else { p.x += dx / d * v; p.y += dy / d * v; p.face = Math.atan2(dy, dx); }
      }
      const here = Math.floor(p.y) * c.w + Math.floor(p.x); p.duck = false;
      for (const m of [here - 1, here + 1, here - c.w, here + c.w]) if (m >= 0 && m < c.cells.length && c.cells[m] === 'B') { p.duck = true; break; }
      if (here === M.base[1 - p.team]) { M.score[p.team] += LZ.cap; M.pops.push({ x: p.x, y: p.y, t: 1.6, text: 'CAPTURE!', team: p.team }); p.out = 0.01; }
      p.cool -= dt; if (p.cool > 0) continue;
      let tgt = null, best = 1e9, info = null;
      for (const q of M.players) { if (q.team === p.team || q.out > 0) continue; const dd = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (dd > LZ.range * LZ.range || dd >= best) continue; const li = lineInfo(c, p.x, p.y, q.x, q.y); if (!li.clear) continue; best = dd; tgt = q; info = li; }
      if (!tgt) continue;
      p.cool = LZ.cool * (0.7 + R() * 0.6); p.face = Math.atan2(tgt.y - p.y, tgt.x - p.x);
      const chance = LZ.hit - (tgt.duck ? LZ.duckHit : 0) - (info.fog ? LZ.fogHit : 0), hit = R() < chance;
      M.beams.push({ x0: p.x, y0: p.y, x1: tgt.x, y1: tgt.y, team: p.team, hit, t: 0.25 });
      if (hit) { tgt.out = LZ.out; M.score[p.team]++; p.tags++; M.pops.push({ x: tgt.x, y: tgt.y, t: 0.9, text: 'TAGGED', team: p.team }); }
    }
    if (M.t >= LZ.len) { M.winner = M.score[0] === M.score[1] ? 2 : M.score[0] > M.score[1] ? 0 : 1; M.endT = 4; }
    return M;
  }
  const Match = { LZ, create: matchNew, step: matchStep, lineInfo };

  const api = { rng, Pool, Putt, Drive, Match };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FunZone = api;
})(typeof window !== 'undefined' ? window : globalThis);
