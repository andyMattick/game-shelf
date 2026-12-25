/* Legions of Rome: the battle arena (Andy, Nov 29, 2026: "move the battles to the arena. it should feel big and
 * personal. just rolling and people disappearing is missing the point").
 * When a land battle starts (and arena battles are on), the view leaves the map for a battlefield that looks like the
 * province: grass, snow, desert sand or mud, hills in the high provinces, the town and its walls behind the side that
 * holds it. Both armies stand in ranks: every unit is a block of soldiers in its Caesar's colour (six legionaries with
 * shields, three horsemen, a catapult and its crew), the leaders and their standards behind the lines. Each round
 * reads as a moment: the roller's die lands big, the strike flies (a cavalry charge, a volley of pila, a catapult
 * stone) at the unit it picked, and a hit breaks that unit: men fall, the rest run, the ranks close up. The win, a
 * retreat and a captured Caesar each get their own beat.
 * Presentation only: everything comes from the game's fx queue (the same rounds, dice and targets the engine rolled),
 * so every screen in an online room sees the same battle. Drawn on the 3D board's canvas with its kit (render3d.js):
 * one merged mesh per block, so a battle costs a few dozen draw calls, not one per soldier. */
(function (root) {
  'use strict';
  const LR = root.LR, K = root.LRRender3D && root.LRRender3D.kit;
  if (!K) return;
  const { M, Builder, legionary, horse, rider, leaderModel, catapultModel, poleModel, clothModel, cityModel, flagModel, flagPole, ringModel, rgb, mix, shade, clamp, smooth, ease, easeOut, fbm, hash2, COL, SKIN, TAU } = K;
  const P = LR.P;
  const SOLD = 0.36, LEAD = 0.42, FRONT = 1.15, ROW = 0.82, LAT = 1.0;  // world sizes: a legionary is ~0.38 tall
  const CAP = { i: 12, c: 6, k: 3 };                                     // blocks drawn per side (more are reserves)
  const INF = [[-0.78, 0.45], [0, 0.5], [0.78, 0.42], [-0.74, -0.45], [0.04, -0.42], [0.8, -0.47]];
  const CAV = [[-0.52, 0.38], [0.52, 0.3], [0, -0.78]];
  const NOUN = { i: ['a', 'cohort'], c: ['the', 'cavalry'], k: ['a', 'catapult'] };
  const easeIn = k => k * k;

  function create(E) {
    const gl = E.gl, ctx = E.ctx;
    const mdl = (k, fn) => E.model('ar:' + k, fn);
    // ---------- models ----------
    // each unit carries its signum: a pole with a cloth in its Caesar's colour, so a block reads from any angle
    const signum = (b, col, x, z, H) => { const c = K.hex(COL(col)); b.cyl(x, 0, z, 0.035, H, 5, rgb(110, 78, 44)); b.box(x, H - 0.55, z, 0.62, 0.5, 0.04, c, shade(c, 1.15)); b.box(x, H - 0.78, z, 0.64, 0.06, 0.05, K.GOLD); b.box(x, H - 0.26, z, 0.7, 0.05, 0.06, K.GOLD); b.ball(x, H + 0.06, z, 0.09, K.GOLD, 6, 4); };
    const signumMesh = (col, H) => mdl('sig' + col + H, () => { const b = Builder(); signum(b, col, 0, 0, H); return b.data; });
    const infBlock = col => mdl('inf' + col, () => { const b = Builder(); INF.forEach(([x, z], i) => legionary(b, x + (hash2(i, col) - 0.5) * 0.08, z, col, SKIN[i % 3], (hash2(col, i) - 0.5) * 0.18)); signum(b, col, 0.36, -1.05, 2.1); return b.data; });
    const cavBlock = col => mdl('cav' + col, () => { const b = Builder(); for (const [x, z] of CAV) { b.push(M.T(x, 0, z)); horse(b, rgb(96, 64, 40), rgb(40, 28, 20)); rider(b, col, false, true); b.pop(); } signum(b, col, 0.55, -0.95, 2.4); return b.data; });
    const crew = col => mdl('crew' + col, () => { const b = Builder(); legionary(b, -0.62, -0.55, col, SKIN[1], 0.3); legionary(b, 0.62, -0.62, col, SKIN[2], -0.3); return b.data; });
    const soldier = col => mdl('sol' + col, () => { const b = Builder(); legionary(b, 0, 0, col, SKIN[0], 0); return b.data; });
    const horseman = col => mdl('hm' + col, () => { const b = Builder(); horse(b, rgb(96, 64, 40), rgb(40, 28, 20)); rider(b, col, false, true); return b.data; });
    const cata = col => mdl('cat' + col, () => catapultModel(col));
    const leader = (col, c) => mdl('ld' + col + c, () => leaderModel(col, c));
    const pole = c => mdl('pole' + c, () => poleModel(c));
    const cloth = (col, c) => mdl('cloth' + col + c, () => clothModel(col, c));
    const stone = () => mdl('stone', () => { const b = Builder(); b.ball(0, 0, 0, 0.09, rgb(120, 112, 100), 7, 5); return b.data; });
    const ring = () => mdl('ring', () => ringModel(0.9, 1.0, false, 40));

    // ---------- the field: ground that looks like the province ----------
    function terrainOf(vis, at) {
      const name = P[at].name, w = vis.weather || { land: {}, season: 0 }, wx = w.land && w.land[at], season = w.season || 0;
      const desert = LR.DESERT.includes(name), high = LR.HIGH.includes(name);
      return { desert, high, snow: wx === 'snow', mud: wx === 'mud', sand: wx === 'sand', frost: season === 3 && !desert, season, sky: wx === 'snow' || (season === 3 && !desert) ? 'winter' : wx === 'mud' ? 'rain' : wx === 'sand' ? 'sand' : desert ? 'desert' : season === 2 ? 'autumn' : 'day' };
    }
    const SKY = {
      day: ['linear-gradient(180deg,#4f7fb6 0%,#8fb5d6 34%,#dcd3b8 56%,#b9a37c 100%)', [0.80, 0.80, 0.74]],
      autumn: ['linear-gradient(180deg,#5a6f94 0%,#a69aa0 32%,#e6c493 56%,#a8865a 100%)', [0.84, 0.74, 0.60]],
      desert: ['linear-gradient(180deg,#3f7fc0 0%,#8cbbe0 34%,#f2dcae 56%,#d8b47a 100%)', [0.92, 0.84, 0.66]],
      sand: ['linear-gradient(180deg,#a57a44 0%,#d2aa6c 40%,#e8c892 58%,#c89a5c 100%)', [0.88, 0.72, 0.48]],
      winter: ['linear-gradient(180deg,#6d7d92 0%,#a9b5c2 36%,#dfe3e8 56%,#b8bfc8 100%)', [0.84, 0.86, 0.9]],
      rain: ['linear-gradient(180deg,#46505c 0%,#7b858e 36%,#aeb0ac 56%,#7d7a6c 100%)', [0.6, 0.62, 0.62]]
    };
    function groundHeight(T, x, z, city) {
      const r = Math.hypot(x * 0.62, z);
      let h = (T.high ? 3.4 : T.desert ? 1.2 : 1.6) * smooth(7, 17, r) * (0.45 + fbm(x * 0.1 + 3, z * 0.1 + 7)) + smooth(20, 44, r) * (T.high ? 7 : T.desert ? 1.6 : 2.6) * (0.6 + fbm(x * 0.05, z * 0.05));
      if (T.desert) h += smooth(5, 12, r) * Math.sin(x * 0.45 + Math.sin(z * 0.3) * 2) * 0.25;
      h += smooth(5.5, 9, r) * (fbm(x * 0.4, z * 0.4) - 0.5) * 0.3;
      if (city) { const d = Math.hypot(x - city[0], z - city[1]); h *= smooth(3.2, 6.5, d); }
      return h;
    }
    function groundCol(T, x, z, h, slope) {
      const n = smooth(0.25, 0.75, fbm(x * 0.28 + 11, z * 0.28 + 5)), n2 = fbm(x * 1.7, z * 1.7), n3 = fbm(x * 4.3 + 2, z * 4.3 + 9), r = Math.hypot(x * 0.62, z);
      let c;
      if (T.snow) c = mix(rgb(226, 232, 240), rgb(246, 248, 252), n);
      else if (T.desert) c = mix(rgb(214, 180, 118), rgb(236, 208, 150), n * 0.7 + n2 * 0.3);
      else if (T.mud) c = mix(rgb(92, 82, 54), rgb(122, 112, 70), n);
      else c = mix(T.frost ? rgb(110, 116, 84) : T.season === 2 ? rgb(128, 120, 64) : rgb(86, 120, 58), T.frost ? rgb(132, 134, 104) : T.season === 2 ? rgb(156, 132, 70) : rgb(118, 142, 70), n * 0.8 + n2 * 0.2);
      // the trampled ground where the armies stand
      const tr = smooth(7.5, 3, r) * (0.35 + 0.25 * n2);
      c = mix(c, T.snow ? rgb(170, 160, 150) : T.desert ? rgb(196, 160, 104) : rgb(118, 98, 66), tr);
      // rock on the slopes, snow on the peaks
      if (slope > 0.35 || h > 3) c = mix(c, T.desert ? rgb(170, 128, 86) : rgb(128, 118, 104), smooth(0.35, 0.7, slope) * 0.8);
      if ((T.frost || T.snow || T.high) && h > (T.frost || T.snow ? 2.2 : 5.5)) c = mix(c, rgb(240, 242, 246), smooth(2.2, 3.4, h - (T.frost || T.snow ? 0 : 3)) * 0.9);
      return shade(c, 0.86 + n2 * 0.16 + n3 * 0.1);
    }
    function buildGround(T, city) {
      const b = Builder(), NX = 104, NZ = 80, X = u => Math.sign(u) * Math.pow(Math.abs(u), 1.8) * 50, Z = u => Math.sign(u) * Math.pow(Math.abs(u), 1.8) * 44;
      const pts = [];
      for (let j = 0; j <= NZ; j++) { const row = []; for (let i = 0; i <= NX; i++) { const x = X(i / NX * 2 - 1), z = Z(j / NZ * 2 - 1); row.push([x, groundHeight(T, x, z, city), z]); } pts.push(row); }
      // slope of a cell: 0 flat, 1 a wall
      const colAt = (p, q, r2) => { const ux = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], uz = [r2[0] - p[0], r2[1] - p[1], r2[2] - p[2]]; const nx = uz[1] * ux[2] - uz[2] * ux[1], ny = uz[2] * ux[0] - uz[0] * ux[2], nz = uz[0] * ux[1] - uz[1] * ux[0], l = Math.hypot(nx, ny, nz) || 1; return 1 - Math.abs(ny / l); };
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
        const a = pts[j][i], bb = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i], sl = colAt(a, bb, d);
        const ca = groundCol(T, a[0], a[2], a[1], sl), cb = groundCol(T, bb[0], bb[2], bb[1], sl), cc = groundCol(T, c[0], c[2], c[1], sl), cd = groundCol(T, d[0], d[2], d[1], sl);
        b.tri(a, d, c, ca, cd, cc); b.tri(a, c, bb, ca, cc, cb);
      }
      // trees, rocks and tufts round the field (none where the armies stand)
      const tree = (x, z, s, kind) => { const y = groundHeight(T, x, z, city) - 0.05; if (kind === 'rock') { b.push(M.T(x, y, z)).push(M.S(s, s * 0.6, s * 1.2)); b.ball(0, 0.25, 0, 0.5, shade(rgb(140, 130, 116), 0.85 + hash2(x, z) * 0.3), 6, 4); b.pop().pop(); return; }
        if (kind === 'palm') { b.cyl(x, y, z, 0.06 * s, 1.6 * s, 6, rgb(120, 90, 56), 0.04 * s); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.push(M.T(x, y + 1.6 * s, z)).push(M.Ry(a)).push(M.Rz(0.5)); b.box(0.4 * s, 0, 0, 0.8 * s, 0.03, 0.18 * s, rgb(70, 120, 50)); b.pop().pop().pop(); } return; }
        const g = T.snow || T.frost ? rgb(52, 74, 56) : kind === 'cypress' ? rgb(40, 70, 40) : rgb(54, 86, 46);
        b.cyl(x, y, z, 0.07 * s, 0.4 * s, 5, rgb(90, 66, 42));
        if (kind === 'cypress') b.cyl(x, y + 0.3 * s, z, 0.3 * s, 2.0 * s, 7, g, 0);
        else for (let k = 0; k < 3; k++) b.cyl(x, y + (0.35 + k * 0.45) * s, z, (0.75 - k * 0.18) * s, 0.75 * s, 7, shade(g, 0.9 + k * 0.08), 0);
        if (T.snow) b.cyl(x, y + 1.25 * s, z, 0.32 * s, 0.4 * s, 7, rgb(240, 244, 248), 0);
      };
      // tufts of grass (or stones in the desert, drifts in the snow) all over the field
      if (!T.snow) for (let k = 0; k < 260; k++) {
        const x = (hash2(k, 21) - 0.5) * 26, z = (hash2(k, 22) - 0.5) * 18, y = groundHeight(T, x, z, city), s2 = 0.05 + hash2(k, 23) * 0.06;
        const g = shade(mix(groundCol(T, x, z, y, 0), T.desert ? rgb(170, 140, 96) : T.frost ? rgb(120, 122, 92) : T.season === 2 ? rgb(150, 128, 66) : rgb(78, 112, 48), 0.35), 0.82);
        if (T.desert) { b.ball(x, y, z, s2 * 0.7, shade(g, 0.8 + hash2(k, 24) * 0.4), 4, 2, true); continue; }
        for (let j = 0; j < 4; j++) { const a = j * 1.6 + k, dx = Math.cos(a) * s2 * 1.3, dz = Math.sin(a) * s2 * 1.3; b.tri([x - dz * 0.5, y + 0.005, z + dx * 0.5], [x + dz * 0.5, y + 0.005, z - dx * 0.5], [x + dx, y + s2 * 0.6, z + dz], shade(g, 0.85 + hash2(k, j) * 0.2)); }
      }
      for (let k = 0; k < 90; k++) {
        const a = hash2(k, 7) * TAU, r = 9 + hash2(k, 3) * 16, x = Math.cos(a) * r / 0.62, z = Math.sin(a) * r;
        if (Math.abs(z) > 30 || Math.abs(x) > 40 || (city && Math.hypot(x - city[0], z - city[1]) < 5.5)) continue;
        const roll = hash2(k, 11), s = 0.7 + hash2(k, 5) * 0.7;
        tree(x, z, s, T.desert ? (roll < 0.25 ? 'palm' : 'rock') : T.high && roll < 0.4 ? 'rock' : roll < 0.45 ? 'cypress' : roll < 0.85 ? 'pine' : 'rock');
      }
      // one ground buffer, refilled for each battle
      if (!groundMesh) groundMesh = { buf: gl.createBuffer(), n: 0 };
      gl.bindBuffer(gl.ARRAY_BUFFER, groundMesh.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.data), gl.STATIC_DRAW); groundMesh.n = b.data.length / 10;
      return groundMesh;
    }
    let groundMesh = null;

    // ---------- state ----------
    let q = null;      // the battle the fx queue has opened (queue time)
    let A = null;      // the battle on screen (play time)
    const api = { on: false, fog: null };
    let saved = null;
    const sideOf = (pid) => A && (A.att.pid === pid ? A.att : A.def.pid === pid ? A.def : null);
    const nameOf = pid => { const p = E.vis && E.vis.players[pid]; return p ? p.name : '?'; };
    const colOf = pid => E.vis.players[pid].color;
    const colName = col => LR.COLORS[col].name;
    const poss = n => n + (/s$/i.test(n) ? "'" : "'s");

    // ---------- the ranks ----------
    function layout(S, instant) {
      const n = { i: Math.min(CAP.i, S.u.i), c: Math.min(CAP.c, S.u.c), k: Math.min(CAP.k, S.u.k) };
      // keep the blocks that stand, add or drop to match the counts (new ones march in from behind)
      for (const kind of ['i', 'c', 'k']) {
        const have = S.blocks.filter(b => b.kind === kind && !b.gone);
        for (let j = have.length; j < n[kind]; j++) S.blocks.push({ kind, id: S.nid++, x: null, z: null, ox: 0, oz: 0, ry: 0, bob: 0 });
        for (let j = have.length - 1; j >= n[kind]; j--) have[j].gone = true;
      }
      S.blocks = S.blocks.filter(b => !b.gone);
      const d = S.dir, X = depth => -d * (FRONT + depth);
      const inf = S.blocks.filter(b => b.kind === 'i'), cav = S.blocks.filter(b => b.kind === 'c'), cat = S.blocks.filter(b => b.kind === 'k');
      const per = inf.length > 8 ? 4 : inf.length > 3 ? Math.ceil(inf.length / 2) : Math.max(1, inf.length), rows = Math.ceil(inf.length / per) || 0;
      inf.forEach((b, j) => { const r = Math.floor(j / per), m = Math.min(per, inf.length - r * per), c = j - r * per; b.tx = X(r * ROW); b.tz = (c - (m - 1) / 2) * LAT; });
      const W = inf.length ? (Math.min(per, inf.length) - 1) / 2 * LAT + 0.5 : 0.2;
      cav.forEach((b, j) => { const side = j % 2 ? -1 : 1, slot = Math.floor(j / 2); b.tx = X(slot * 0.78 - 0.15); b.tz = side * (W + 0.72); });
      const back = rows * ROW + (rows ? 0.15 : 0);
      cat.forEach((b, j) => { b.tx = X(back + 0.35); b.tz = (j - (cat.length - 1) / 2) * 1.2; });
      const lb = back + (cat.length ? 1.25 : 0.55);
      S.lead.forEach((l, j) => { const o = l.kind === 'caesar' ? 0 : (Math.ceil(j / 2) * (j % 2 ? -1 : 1)) * 0.95; l.tx = X(lb + (l.kind === 'caesar' ? 0.25 : 0)); l.tz = o; if (l.x == null || instant) { l.x = l.tx; l.z = l.tz; } });
      // new blocks (reserves) march up from behind their own lines
      for (const b of S.blocks) if (b.x == null || instant) { b.x = instant ? b.tx : b.tx - d * 1.6; b.z = b.tz; }
      S.depth = lb + 0.6;
    }
    function makeSide(vis, at, pid, dir) {
      const a = vis.army[at][pid] || { i: 0, c: 0, k: 0 }, col = colOf(pid);
      const ls = vis.leaders.filter(l => l.alive && l.loc === at && l.pid === pid).sort((x, y) => (y.kind === 'caesar') - (x.kind === 'caesar') || x.id - y.id);
      const lead = (ls.length ? ls : []).slice(0, 5).map(l => ({ id: l.id, kind: l.kind, x: null, z: null }));
      const S = { pid, col, dir, u: { i: a.i, c: a.c, k: a.k }, blocks: [], nid: 0, lead, nLead: ls.length, caesar: ls.some(l => l.kind === 'caesar'), face: dir > 0 ? Math.PI / 2 : -Math.PI / 2 };
      layout(S, false);
      // they march in from behind their lines
      for (const b of S.blocks) b.x = b.tx - dir * 2.6;
      for (const l of S.lead) l.x = l.tx - dir * 2.6;
      return S;
    }
    // the front-most standing block of a kind (the one nearest the enemy)
    function frontBlock(S, kind, used) {
      let best = null;
      for (const b of S.blocks) { if (b.kind !== kind || b.broken || (used && used.has(b))) continue; if (!best || Math.abs(b.tx) < Math.abs(best.tx) - 1e-6 || (Math.abs(b.tx - best.tx) < 1e-6 && Math.abs(b.tz) < Math.abs(best.tz))) best = b; }
      if (!best && used && used.size) return frontBlock(S, kind, null);
      return best;
    }
    const posOf = b => [b.x + b.ox, 0, b.z + b.oz];

    // ---------- advantage plaques (the engine's rule, read from what is on the field) ----------
    function plaques(S) {
      if (!A) return [];
      const vis = E.vis, at = A.at, other = S === A.att ? A.def : A.att, u = S.u, out = [];
      const reg = x => x.i > 0 && x.c > 0 && x.k > 0;
      const unled = X => !X.nLead && !(vis.fort[at] && vis.own[at] === X.pid);
      if (u.k) out.push(['🪨', `Catapults +${u.k}`, 1]);
      if (reg(u)) out.push(['⚔️', 'Regiment +1', 1]);
      if (S === A.def && vis.fort[at] && vis.own[at] === S.pid) out.push(['🧱', 'Walls +1', 1]);
      if (S === A.att && A.T.snow) out.push(['❄️', 'Snow −1', -1]);
      if (unled(S)) out.push(['⚠️', 'Leaderless: foe +1', -1]);
      if (LR.oathbreaker(vis, S.pid)) out.push(['🗡️', 'Oathbreaker: foe +1', -1]);
      const fa = A.att.u.k + (reg(A.att.u) ? 1 : 0) + (LR.oathbreaker(vis, A.def.pid) ? 1 : 0) + (unled(A.def) ? 1 : 0);
      const fd = A.def.u.k + (reg(A.def.u) ? 1 : 0) + (vis.fort[at] && vis.own[at] === A.def.pid ? 1 : 0) + (LR.oathbreaker(vis, A.att.pid) ? 1 : 0) + (unled(A.att) ? 1 : 0);
      const net = (S === A.att ? Math.max(0, fa - fd) - (A.T.snow ? 1 : 0) : Math.max(0, fd - fa));
      if (net) out.push(['🎲', `Every roll ${net > 0 ? '+' : '−'}${Math.abs(net)}`, net > 0 ? 2 : -2]);
      void other;
      return out;
    }

    // ---------- the camera: the whole field in view, never under the rail, the caption or the plates ----------
    function safeRect() {
      const vw = E.vw, vh = E.vh, port = E.portrait(), railRow = root.innerHeight <= 560;
      const cap = Math.min(92, vh * 0.2), plate = Math.min(70, vh * 0.15);
      return port ? { l: 8, r: vw - 58, t: cap + plate + 6, b: vh - plate - 8 } : { l: 10, r: vw - (railRow ? 12 : 62), t: cap + plate * 0.9, b: vh - (railRow ? 58 : 12) };
    }
    function fieldPts() {
      const out = [];
      for (const S of [A.att, A.def]) { for (const b of S.blocks) out.push([b.tx - 0.4, 0, b.tz - 0.45], [b.tx + 0.4, 0.75, b.tz + 0.45]); for (const l of S.lead) out.push([l.tx - 0.5, 1.15, l.tz - 0.35], [l.tx + 0.5, 0, l.tz + 0.35], [l.tx - S.dir * 0.32, 1.15, l.tz + 0.28]); }
      if (!out.length) out.push([0, 0, 0]);
      return out;
    }
    function fitView(yaw, pitch) {
      const R = safeRect(), vw = E.vw, vh = E.vh, pts = fieldPts();
      const xl = R.l / vw * 2 - 1, xr = R.r / vw * 2 - 1, yt = 1 - R.t / vh * 2, yb = 1 - R.b / vh * 2;
      let tx = (Math.min(...pts.map(p => p[0])) + Math.max(...pts.map(p => p[0]))) / 2, tz = (Math.min(...pts.map(p => p[2])) + Math.max(...pts.map(p => p[2]))) / 2, dist = 12;
      const box = (d) => { const V = E.viewMat(yaw, pitch, d, tx, tz).VP; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0.05) return null; const sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return [x0, x1, y0, y1]; };
      for (let it = 0; it < 4; it++) {
        let lo = 2, hi = 90; for (let k = 0; k < 26; k++) { const d = (lo + hi) / 2, bx = box(d); if (bx && bx[1] - bx[0] <= xr - xl && bx[3] - bx[2] <= yt - yb) hi = d; else lo = d; }
        dist = hi; const bx = box(dist); if (!bx) break;
        const ox = ((bx[0] + bx[1]) / 2 - (xl + xr) / 2), oy = ((bx[2] + bx[3]) / 2 - (yb + yt) / 2), ty2 = Math.tan(E.fovy / 2);
        const wx = ox * dist * ty2 * vw / vh, wy = oy * dist * ty2 / Math.max(0.3, Math.sin(pitch));
        tx += Math.cos(yaw) * wx - Math.sin(yaw) * wy; tz += -Math.sin(yaw) * wx - Math.cos(yaw) * wy;
      }
      return { yaw, pitch, dist, tx, tz };
    }
    function homeView() {
      const mine = E.hooks.isMine ? (E.hooks.isMine(A.def.pid) && !E.hooks.isMine(A.att.pid) ? 'def' : 'att') : 'att';
      // landscape: the two armies face each other across the screen, yours on the left; portrait: yours nearest you
      if (E.portrait()) return fitView((mine === 'att' ? -Math.PI / 2 : Math.PI / 2) + 0.16, 0.44);
      return fitView((mine === 'att' ? -Math.PI / 2 : Math.PI / 2) + 0.95, 0.21);
    }
    function applyView(v, instant) {
      const cam = E.cam; cam.home = false; cam.user = 0; Object.assign(cam.ty, v); cam.fitDist = v.dist; cam.minD = v.dist * 0.3; cam.maxD = v.dist * 2.2; cam.fit = v;
      if (instant) Object.assign(cam, { yaw: v.yaw, pitch: v.pitch, dist: v.dist, tx: v.tx, tz: v.tz });
    }

    // ---------- opening and closing ----------
    function start(f) {
      const vis = E.vis, cam = E.cam, T = terrainOf(vis, f.at);
      saved = { cam: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, tx: cam.tx, tz: cam.tz, ty: Object.assign({}, cam.ty), minD: cam.minD, maxD: cam.maxD, fitDist: cam.fitDist, home: cam.home, user: cam.user, fit: cam.fit }, bg: E.stage.style.background };
      A = { at: f.at, T, att: makeSide(vis, f.at, f.att, 1), def: makeSide(vis, f.at, f.def, -1), cap: null, dice: null, strikes: [], bodies: [], runners: [], t0: E.t, fade: 0, ended: false, rn: 0, glow: null, raise: null, rings: [], stones: [] };
      // the town behind the side that holds it
      // the town (and its walls) stands on the far side of the field, where the view looks: a backdrop to the fight
      const owner = vis.own[f.at];
      if (vis.city[f.at]) { const v = homeView(), fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), D = Math.max(A.att.depth, A.def.depth) + FRONT + 6.5; A.city = { x: v.tx + fx * D + fz * 1.5, z: v.tz + fz * D - fx * 1.5, ry: Math.atan2(-fx, -fz), fort: !!vis.fort[f.at], owner: owner >= 0 ? colOf(owner) : null, seed: 7 + f.at % 3 }; }
      A.ground = buildGround(T, A.city ? [A.city.x, A.city.z] : null);
      const sky = SKY[T.sky]; E.stage.style.background = sky[0];
      api.fog = { c: sky[1], n: 14, f: 60 };
      api.on = true; E.curP();
      applyView(homeView(), true);
      E.hooks.arenaView && E.hooks.arenaView(true);
    }
    function stop() {
      if (!api.on) { A = null; return; }
      api.on = false; api.fog = null; E.curP();
      if (saved) { const c = E.cam; Object.assign(c, { yaw: saved.cam.yaw, pitch: saved.cam.pitch, dist: saved.cam.dist, tx: saved.cam.tx, tz: saved.cam.tz, minD: saved.cam.minD, maxD: saved.cam.maxD, fitDist: saved.cam.fitDist, home: saved.cam.home, user: 0, fit: saved.cam.fit }); Object.assign(c.ty, saved.cam.ty); E.stage.style.background = saved.bg || ''; E.mapFit(); }
      saved = null; A = null;
      E.hooks.arenaView && E.hooks.arenaView(false);
    }
    const caption = (text, sub, color, opt) => { if (!A) return; A.cap = Object.assign({ text, sub: sub || '', color: color || '#f6e3a8', t0: E.t }, opt || {}); (root.__lrArenaLog = root.__lrArenaLog || []).push({ text, t: +E.t.toFixed(3), at: A.at }); };

    // ---------- the beats ----------
    const dur = d => d * (E.reduced ? 0.3 : 1);
    function open(f) {
      q = { at: f.at, att: f.att, def: f.def, ended: false, rn: 0 };
      E.step(dur(1.7), () => {
        start(f);
        caption(`⚔️ Battle for ${P[f.at].name}`, `${nameOf(f.att)} attacks ${nameOf(f.def)}`, '#ffd36b', { big: true });
        E.snd('march'); E.snd('horn');
      }, k => { if (!A) return; A.fade = 1 - smooth(0, 0.25, k); });
    }
    function targetText(S, kind) { const [a, w] = NOUN[kind]; return `${a} ${colName(S.col)} ${w}`; }
    function styleFor(S, kind, idx) {
      const avail = ['c', 'i', 'k'].filter(x => S.u[x] > 0 && S.blocks.some(b => b.kind === x && !b.broken));
      if (!avail.length) return 'i';
      if (kind === 'k' && avail.includes('c')) return 'c';             // horse rides down the engines
      return avail[(A.rn + idx) % avail.length];
    }
    function rollGroup(f, who, shots) {
      const side = () => (who === 'att' ? A.att : A.def), foe = () => (who === 'att' ? A.def : A.att);
      let G = null;
      // 1. the die lands, big: what it needs and what it's aimed at
      E.step(dur(1.0), () => {
        if (!A) return; const S = side(), F = foe(), used = new Set(), lUsed = new Set();
        G = shots.map((s, i) => { const target = frontBlock(F, s.kind, used); if (target) used.add(target); const style = styleFor(S, s.kind, i); let from = frontBlock(S, style, lUsed); if (!from) from = frontBlock(S, 'i') || frontBlock(S, 'c') || frontBlock(S, 'k'); if (from) lUsed.add(from); return { s, target, style, from }; });
        A.dice = { who, list: shots.map(s => ({ roll: s.roll, need: s.need, hit: s.hit, kind: s.kind })), t0: E.t, col: S.col };
        leanBack();
        A.rings = G.filter(g => g.target).map(g => ({ b: g.target, col: [1, 0.3, 0.2], t0: E.t })).concat(G.filter(g => g.from).slice(0, 6).map(g => ({ b: g.from, col: [1, 0.85, 0.4], t0: E.t })));
        const one = shots[0];
        if (shots.length === 1) caption(one.roll ? `${nameOf(S.pid)} rolls ${one.roll}` : `${nameOf(S.pid)}: a sure hit`, one.roll ? `Needs ${one.need}+ to hit ${targetText(F, one.kind)}` : `No roll needed against ${targetText(F, one.kind)}`, '#fff4d6', { die: true });
        else { const needs = {}; shots.forEach(s => (needs[s.kind] = s.need)); caption(`${nameOf(S.pid)} rolls ${shots.length} dice`, Object.keys(needs).map(k => `${needs[k]}+ for ${NOUN[k][1]}`).join(', '), '#fff4d6', { die: true }); }
        E.snd('dice');
      });
      // 2. the strike flies at its target
      E.step(dur(1.05), () => {
        if (!A || !G) return; const S = side();
        A.strikes = G.slice(0, 6).filter(g => g.target && g.from).map((g, i) => ({ g, style: g.style, t0: E.t, i, done: false, home: [g.from.ox, g.from.oz] }));
        const st0 = A.strikes[0] ? A.strikes[0].style : 'i';
        caption(st0 === 'c' ? `The ${colName(S.col)} cavalry charges!` : st0 === 'k' ? 'A catapult stone!' : 'A volley of pila!', shots.length > 1 ? `${Math.min(6, shots.length)} strikes at once` : '', '#fff4d6');
        E.snd(st0 === 'c' ? 'charge' : st0 === 'k' ? 'thump' : 'volley');
      }, k => { if (!A) return; for (const s of A.strikes) strikeTick(s, k); });
      // 3. the result: a hit breaks the unit, a miss bounces off
      E.step(dur(1.05), () => {
        if (!A || !G) return; const F = foe(), S = side();
        const hits = G.filter(g => g.s.hit), lost = { i: 0, c: 0, k: 0 };
        for (const g of hits) { F.u[g.s.kind] = Math.max(0, F.u[g.s.kind] - 1); lost[g.s.kind]++; if (g.target && !g.target.broken) breakBlock(F, g.target); }
        for (const g of G) if (!g.s.hit && g.target) miss(g);
        layout(F); // the ranks close up (and reserves come forward)
        for (const s of A.strikes) s.ret = true;
        A.dice && (A.dice.reveal = E.t);
        if (G.length === 1) { const g = G[0]; caption(g.s.hit ? `Hit! ${cap1(targetText(F, g.s.kind).replace(/^a /, 'A ').replace(/^the /, 'The '))} is ${g.s.kind === 'k' ? 'smashed' : 'broken'}` : `Miss: ${g.s.kind === 'c' ? 'the horsemen ride clear' : g.s.kind === 'k' ? 'the stone falls short' : 'the shields hold'}`, '', g.s.hit ? '#ffd36b' : '#e6ddca', { hit: g.s.hit, col: g.s.hit ? colOf(S.pid) : null }); }
        else { const n = hits.length; caption(n ? `${n} hit${n > 1 ? 's' : ''}! ${colName(F.col)} loses ${['i', 'c', 'k'].filter(k => lost[k]).map(k => `${lost[k]} ${k === 'i' ? 'infantry' : k === 'c' ? 'cavalry' : 'catapult' + (lost[k] > 1 ? 's' : '')}`).join(', ')}` : `No hits: the ${colName(F.col)} line holds`, '', n ? '#ffd36b' : '#e6ddca', { hit: n > 0 }); }
        E.snd(hits.length ? 'clash' : 'block'); if (hits.length) setTimeout(() => E.snd('fall'), 160);
        A.rings = [];
      }, k => { if (!A) return; for (const s of A.strikes) strikeTick(s, 1, k); }, () => { if (A) { A.strikes = []; A.dice = null; } });
    }
    const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
    // after leaning in on a hit, back to where the camera was (keeping any turn the player gave it)
    function leanBack() { if (A && A.leaned) { if (E.cam.user <= 0) Object.assign(E.cam.ty, A.leaned); A.leaned = null; } }
    function strikeTick(s, k, back) {
      const g = s.g, from = g.from, T = g.target; if (!from || !T) return;
      const P0 = posOf(from), P1 = [T.x, 0, T.z], dx = P1[0] - P0[0], dz = P1[2] - P0[2], d = Math.hypot(dx, dz) || 1;
      if (s.style === 'c') {
        if (back != null) { const e = ease(back), pk = s.peak || [0, 0]; from.ox = pk[0] * (1 - e); from.oz = pk[1] * (1 - e); from.bob = (1 - back) * 0.05; return; }
        const reach = Math.max(0, (d - 0.75) / d), u = easeIn(Math.min(1, k / 0.8)) * reach;
        from.ox = s.home[0] + (P1[0] - from.x - s.home[0]) * u; from.oz = s.home[1] + (P1[2] - from.z - s.home[1]) * u; s.peak = [from.ox, from.oz];
        from.bob = 0.06; if (Math.random() < 0.5) E.dust([from.x + from.ox, 0, from.z + from.oz]);
        if (k >= 0.8 && !s.done) { s.done = true; E.sparks([T.x - Math.sign(dx) * 0.35, 0.18, T.z], 14); E.cam.shake = Math.max(E.cam.shake, 4); E.snd('clash'); }
      } else if (s.style === 'k') {
        if (back != null) return;
        const u = clamp((k - 0.12) / 0.8, 0, 1); from.ry = Math.sin(Math.min(1, k * 6) * Math.PI) * 0.12;
        if (u > 0 && u < 1) { const h = 1.4 + d * 0.28, Pt = [P0[0] + dx * u, 0.5 + h * 4 * u * (1 - u) - 0.45 * u, P0[2] + dz * u]; s.stone = Pt; if (Math.random() < 0.45) E.part(Pt, [0, 0.05, 0], 0.7, 'smoke', 0.05); }
        else s.stone = null;
        if (u >= 1 && !s.done) { s.done = true; const hitP = g.s.hit ? [T.x, 0.05, T.z] : [T.x + Math.sign(-dx) * 0.9, 0.02, T.z + 0.2]; E.boom(hitP, g.s.hit ? 1.0 : 0.6); E.snd('thump'); }
      } else {
        if (back != null) { const e = ease(back); from.ox = s.peak ? s.peak[0] * (1 - e) : 0; from.oz = 0; return; }
        // the line steps up and throws
        const st = Math.sin(Math.min(1, k / 0.35) * Math.PI / 2) * 0.28 * Math.sign(dx); from.ox = st; s.peak = [st, 0];
        s.jav = []; for (let j = 0; j < 8; j++) { const u = clamp((k - 0.12 - j * 0.035) / 0.58, 0, 1); if (u <= 0) continue; s.jav.push({ u, j }); }
        if (k >= 0.75 && !s.done) { s.done = true; if (!g.s.hit) E.sparks([T.x - Math.sign(dx) * 0.4, 0.25, T.z], 10); E.snd(g.s.hit ? 'impact' : 'block'); }
      }
    }
    // a hit: some men fall where they stand, the rest turn and run; the block is gone
    function breakBlock(S, b) {
      b.broken = true; S.blocks = S.blocks.filter(x => x !== b);
      const col = S.col, base = [b.x + b.ox, 0, b.z + b.oz], face = S.face, t0 = E.t;
      const rot = (x, z) => { const c = Math.cos(face), s = Math.sin(face); return [base[0] + (c * x + s * z) * SOLD, base[2] + (-s * x + c * z) * SOLD]; };
      if (b.kind === 'i') INF.forEach(([x, z], i) => { const p = rot(x, z), falls = i % 2 === 0 || hash2(i, b.id + S.pid) < 0.3; (falls ? A.bodies : A.runners).push({ m: soldier(col), x: p[0], z: p[1], face, t0: t0 + i * 0.07, kind: falls ? 'fall' : 'run', dir: S.dir, sc: SOLD, tilt: (hash2(i, b.id) - 0.5) * 0.6 }); });
      else if (b.kind === 'c') CAV.forEach(([x, z], i) => { const p = rot(x, z), falls = i === 0; (falls ? A.bodies : A.runners).push({ m: horseman(col), x: p[0], z: p[1], face, t0: t0 + i * 0.1, kind: falls ? 'topple' : 'run', dir: S.dir, sc: SOLD, speed: 2.4 }); });
      else { A.bodies.push({ m: cata(col), x: base[0], z: base[2], face, t0, kind: 'wreck', dir: S.dir, sc: SOLD }); [[-0.62, -0.55], [0.62, -0.62]].forEach(([x, z], i) => { const p = rot(x, z); A.runners.push({ m: soldier(col), x: p[0], z: p[1], face, t0: t0 + i * 0.1, kind: 'run', dir: S.dir, sc: SOLD }); }); E.boom([base[0], 0.1, base[2]], 0.8); E.smoke([base[0], 0.2, base[2]], 6); }
      for (let i = 0; i < 4; i++) E.dust([base[0] + (hash2(i, b.id) - 0.5) * 0.6, 0, base[2] + (hash2(b.id, i) - 0.5) * 0.5]);
      E.part([base[0], 0.25, base[2]], [0, 0, 0], 0.35, 'flash', 0.32); E.sparks([base[0], 0.2, base[2]], 16);
      if (b.kind !== 'k') { const sp = b.kind === 'i' ? rot(0.36, -1.05) : rot(0.55, -0.95); A.bodies.push({ sig: true, col, x: sp[0], z: sp[1], face, t0: t0 + 0.15, kind: 'signum', dir: S.dir, sc: SOLD, H: b.kind === 'i' ? 2.1 : 2.4 }); }
      // the camera leans in on the moment (unless you're steering it)
      if (E.cam.user <= 0) { const ty = E.cam.ty; if (!A.leaned) A.leaned = { tx: ty.tx, tz: ty.tz, dist: ty.dist }; ty.tx += (base[0] - ty.tx) * 0.22; ty.tz += (base[2] - ty.tz) * 0.22; ty.dist *= 0.9; }
      if (A.bodies.length > 70) A.bodies.splice(0, A.bodies.length - 70);
    }
    function miss(g) { const T = g.target; if (!T) return; T.recoil = E.t; if (g.style !== 'k') E.sparks([T.x, 0.25, T.z], 6); }
    function won(f) {
      E.step(dur(1.7), () => {
        if (!A) return; const W = sideOf(f.winner), L = sideOf(f.loser); if (!W) return;
        A.raise = { S: W, t0: E.t }; leanBack();
        // anyone left on the losing side runs (it was wiped out, so only its leaders remain)
        caption(`${nameOf(f.winner)} wins the battle for ${P[A.at].name}!`, L ? `The ${colName(L.col)} army is destroyed` : '', E.vis.players[f.winner] ? COL(colOf(f.winner)) : '#ffd36b', { big: true, win: true });
        E.snd('cheer'); setTimeout(() => E.snd('fanfare'), 250);
        E.hooks.won && E.hooks.won(f);
      });
      q.ended = true;
    }
    function captured(f) {
      E.step(dur(1.2), () => {
        if (!A) return; let who = null; for (const S of [A.att, A.def]) for (const l of S.lead) if (l.id === f.leader) who = { S, l };
        const vl = E.vis && E.vis.leaders[f.leader]; if (vl) vl.alive = false;
        if (who) { who.l.caught = E.t; caption(`A ${colName(who.S.col)} general is captured`, `${nameOf(f.by)} puts him in chains`, '#ffb0a0'); }
        else caption('A general is captured', '', '#ffb0a0');
        E.snd('chain');
      });
    }
    function eliminated(f) {
      E.step(dur(2.6), () => {
        if (!A) return; const S = sideOf(f.pid); const c = S && S.lead.find(l => l.kind === 'caesar');
        if (c) { c.caught = E.t; A.glow = { x: c.x, z: c.z, t0: E.t }; if (E.cam.user <= 0) { const ty = E.cam.ty; if (!A.leaned) A.leaned = { tx: ty.tx, tz: ty.tz, dist: ty.dist }; ty.tx += (c.x - ty.tx) * 0.55; ty.tz += (c.z - ty.tz) * 0.55; ty.dist *= 0.7; } } // the camera goes to him
        caption(`Caesar ${String(nameOf(f.pid)).replace(/^Caesar\s+/, '')} is captured!`, `Every province, legion and talent passes to ${nameOf(f.by)}`, '#ffd36b', { big: true, win: true });
        E.cam.shake = 12; E.snd('fanfare'); setTimeout(() => E.snd('cheer'), 300);
        E.hooks.eliminated && E.hooks.eliminated(f);
      }, null, () => E.sync()); // the whole empire changes hands (as on the map)
    }
    function retreat(f) {
      E.step(dur(1.6), () => {
        if (!A) return; const S = sideOf(f.pid); if (!S) return;
        S.retreat = E.t; caption(`${nameOf(f.pid)} falls back to ${P[f.to].name}`, 'The legion turns and leaves the field', '#e6ddca');
        E.snd('horn'); E.snd('march');
      }, k => { if (!A) return; const S = sideOf(f.pid); if (!S) return; const off = -S.dir * easeIn(k) * 7; for (const b of S.blocks) { b.ox = off; if (Math.random() < 0.08) E.dust([b.x + off, 0, b.z]); } for (const l of S.lead) l.ox = off; });
      q.ended = true;
    }
    function close() {
      E.step(dur(0.7), null, k => { if (A) A.fade = smooth(0.1, 1, k); }, () => stop());
    }

    // ---------- the queue: which fx belong to the arena ----------
    api.open = f => open(f);
    api.take = f => {
      if (!q) return false;
      const inField = f.at === q.at;
      if (f.kind === 'round' && !f.sea && inField && !q.ended) {
        const r = ++q.rn;
        E.step(0.01, () => { if (!A) return; A.rn = r; E.hooks.round && E.hooks.round(f); });
        const att = f.shots.filter(s => s.who === 'att'), def = f.shots.filter(s => s.who === 'def');
        if (att.length) rollGroup(f, 'att', att);
        if (def.length) rollGroup(f, 'def', def);
        // keep the arena in step with the engine at the end of each round
        // (and the map's picture of the province too, so it's right when the arena closes)
        E.step(0.01, () => { for (const w of ['att', 'def']) { const L = f.left[w], row = E.vis && E.vis.army[f.at]; if (row) { const a = row[f[w]] || (row[f[w]] = { i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 }); a.i = L.i; a.c = L.c; a.k = L.k; } if (!A) continue; const S = A[w]; if (S.u.i !== L.i || S.u.c !== L.c || S.u.k !== L.k) { S.u = { i: L.i, c: L.c, k: L.k }; layout(S); } } });
        return true;
      }
      if (f.kind === 'won' && !f.sea && inField && !q.ended) { won(f); return true; }
      if (f.kind === 'captured' && inField && q.ended) { captured(f); return true; }
      // (a captured Caesar keeps his last place in the game state, so this asks whether he fell on this field)
      if (f.kind === 'eliminated' && q.ended) { const here = E.st && E.st.leaders.some(l => l.kind === 'caesar' && l.pid === f.pid && l.loc === q.at); if (here) { eliminated(f); return true; } }
      if (f.kind === 'retreat' && f.from === q.at && !q.ended) { retreat(f); q = null; close(); return false; }
      // anything else: the battle is over, back to the map (which then plays it)
      q = null; close(); return false;
    };
    // the queue ran dry: an ended battle leaves the field; an open one waits for the next order
    api.idle = () => { if (q && q.ended) { q = null; close(); } };
    api.abort = () => { q = null; stop(); };
    api.reset = () => { if (A) applyView(homeView(), false); };
    // the stage changed size (a phone turned, the dock grew): fit again, keeping the angle the player chose
    api.fit = () => { if (A) { A.leaned = null; applyView(fitView(E.cam.ty.yaw, E.cam.ty.pitch), false); } };
    api.debug = () => A; // tests: what the arena shows now

    // ---------- drawing ----------
    let lastT = 0;
    api.render = () => {
      if (!A) return;
      const t = E.t, dt = Math.max(0, Math.min(0.05, t - lastT)); lastT = t;
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pg of [E.PO, E.PT, E.PW, E.PR]) { E.curP(); E.use(Pg); }
      E.draw(A.ground);
      // move everything toward its place (blocks close ranks; armies march in)
      const kk = 1 - Math.exp(-dt * 2.6);
      for (const S of [A.att, A.def]) { for (const b of S.blocks) { b.x += (b.tx - b.x) * kk; b.z += (b.tz - b.z) * kk; } for (const l of S.lead) { l.x += (l.tx - l.x) * kk; l.z += (l.tz - l.z) * kk; } }
      const sh = [];
      const put = (mesh, m, opt, tint, noShadow) => { E.draw(mesh, m, tint || null, opt || null); if (!noShadow) sh.push([mesh, m]); };
      // the town behind the lines
      if (A.city) { const c = A.city, m = M.mul(M.T(c.x, -0.02, c.z), M.mul(M.Ry(c.ry), M.S(3.6))); put(mdl('city' + (c.fort ? 'f' : '') + c.seed, () => cityModel(c.fort, c.seed)), m);
        if (c.owner != null) for (const [fx, fz] of [[1.0, 0.6], [-1.0, 0.5]]) { const px = c.x + Math.cos(c.ry) * fx * 3.2 + Math.sin(c.ry) * fz, pz = c.z - Math.sin(c.ry) * fx * 3.2 + Math.cos(c.ry) * fz; put(mdl('fp', () => flagPole(1)), M.mul(M.T(px, 0, pz), M.S(1.4)), null, null, true); E.draw(mdl('fl' + c.owner, () => flagModel(c.owner, 0.5, 0.32)), M.mul(M.T(px, 1.0, pz), M.S(1.4)), null, { flag: 2 + fx }); } }
      // the blocks
      for (const S of [A.att, A.def]) {
        const cheer = A.raise && A.raise.S === S ? Math.abs(Math.sin((t - A.raise.t0) * 7)) * 0.05 : 0;
        for (const b of S.blocks) {
          const rc = b.recoil ? Math.max(0, 1 - (t - b.recoil) / 0.4) : 0, rx = -S.dir * Math.sin(rc * Math.PI) * 0.12;
          const y = (b.bob ? Math.abs(Math.sin(t * 18 + b.id)) * b.bob : 0) + cheer;
          const ry = S.face + (b.ry || 0) + (S.retreat ? Math.PI : 0);
          const m = M.mul(M.T(b.x + b.ox + rx, y, b.z + b.oz), M.mul(M.Ry(ry), M.S(SOLD)));
          if (b.kind === 'i') put(infBlock(S.col), m);
          else if (b.kind === 'c') put(cavBlock(S.col), m);
          else { put(cata(S.col), M.mul(M.T(b.x + b.ox + rx, y, b.z + b.oz), M.mul(M.Ry(ry), M.S(SOLD * 1.15)))); put(crew(S.col), m); }
        }
        // leaders and their standards; a captured leader kneels and greys
        S.lead.forEach((l, j) => {
          const caught = l.caught ? clamp((t - l.caught) / 0.6, 0, 1) : 0, up = A.raise && A.raise.S === S ? easeOut(clamp((t - A.raise.t0) / 0.6, 0, 1)) * 0.35 : 0;
          const x = l.x + (l.ox || 0), ry = S.face + (S.retreat ? Math.PI : 0), tint = caught ? [1 - caught * 0.45, 1 - caught * 0.5, 1 - caught * 0.45, 1] : null;
          put(leader(S.col, l.kind === 'caesar'), M.mul(M.T(x, -caught * 0.08, l.z), M.mul(M.Ry(ry), M.S(LEAD, LEAD * (1 - caught * 0.25), LEAD))), null, tint);
          if (caught && Math.random() < 0.05) E.sparks([x, 0.4, l.z], 2);
          const sx = x - S.dir * 0.32, sz = l.z + 0.28, c = l.kind === 'caesar', ps = LEAD * (c ? 1.15 : 1), fall = caught ? caught * 1.2 : 0;
          // (the standard's cloth turns to face the camera, so it reads from any angle)
          const pm = M.mul(M.T(sx, up, sz), M.mul(M.Ry(E.cam.yaw + 0.35), M.mul(M.Rz(fall), M.S(ps))));
          put(pole(c), pm); E.draw(cloth(S.col, c), M.mul(pm, M.T(0.02 / ps, c ? 2.18 : 1.88, 0)), null, { flag: (up ? 4 : 1) + j * 0.7 });
        });
      }
      // the fallen, the routed, the wrecked
      for (let i = A.bodies.length - 1; i >= 0; i--) {
        const b = A.bodies[i], k = clamp((t - b.t0) / 0.55, 0, 1); if (k <= 0) { continue; }
        let m;
        if (b.kind === 'signum') { const fl = easeIn(clamp((t - b.t0) / 0.8, 0, 1)) * 1.5; const sm = M.mul(M.T(b.x, 0, b.z), M.mul(M.Ry(b.face), M.mul(M.Rx(-fl), M.S(b.sc)))); E.draw(signumMesh(b.col, b.H), sm); sh.push([signumMesh(b.col, b.H), sm]); continue; }
        if (b.kind === 'fall') m = M.mul(M.T(b.x, 0, b.z), M.mul(M.Ry(b.face + (b.tilt || 0)), M.mul(M.Rx(-easeIn(k) * 1.45), M.S(b.sc))));
        else if (b.kind === 'topple') m = M.mul(M.T(b.x, 0, b.z), M.mul(M.Ry(b.face), M.mul(M.Rz(easeIn(k) * 1.4), M.S(b.sc))));
        else m = M.mul(M.T(b.x, 0, b.z), M.mul(M.Ry(b.face + k * 0.4), M.mul(M.Rz(k * 0.35), M.S(b.sc * 1.15, b.sc * 1.15 * (1 - k * 0.45), b.sc * 1.15))));
        put(b.m, m, null, [0.82, 0.78, 0.74, 1]);
        if (b.kind === 'wreck' && t - b.t0 < 3 && Math.random() < 0.12) E.smoke([b.x, 0.15, b.z], 1);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (let i = A.runners.length - 1; i >= 0; i--) {
        const r = A.runners[i], age = t - r.t0; if (age < 0) { put(r.m, M.mul(M.T(r.x, 0, r.z), M.mul(M.Ry(r.face), M.S(r.sc))), null, null, true); continue; }
        if (age > 3.6) { A.runners.splice(i, 1); continue; }
        const sp = r.speed || 1.9, x = r.x - r.dir * sp * age, a = clamp(1 - (age - 2.7) / 0.9, 0, 1), turn = Math.min(1, age / 0.25) * Math.PI;
        if (Math.random() < 0.06) E.dust([x, 0, r.z]);
        gl.depthMask(a > 0.98);
        put(r.m, M.mul(M.T(x, Math.abs(Math.sin(age * 16 + i)) * 0.03, r.z + Math.sin(age * 3 + i) * 0.1), M.mul(M.Ry(r.face + turn), M.S(r.sc))), null, [1, 1, 1, a], a < 0.98);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
      // a catapult stone in flight
      for (const s of A.strikes) if (s.stone) put(stone(), M.T(s.stone[0], s.stone[1], s.stone[2]), null, null, true);
      // shadows on the field
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      const S0 = E.SHADOW(0.012); for (const [mesh, m] of sh) E.draw(mesh, M.mul(S0, m), [0.05, 0.04, 0.03, 0.32], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      // rings: the unit about to be struck (red) and the one striking (gold)
      for (const r of A.rings) { const b = r.b, p = 0.5 + 0.5 * Math.sin((t - r.t0) * 8); E.draw(ring(), M.mul(M.T(b.x + b.ox, 0.03, b.z + b.oz), M.S(0.62 + 0.06 * p, 1, 0.5 + 0.05 * p)), r.col.concat(0.55 + 0.4 * p), { unlit: true }); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
      draw2D();
    };

    // ---------- the 2D layer: weather, javelins, the caption and its die, the plates ----------
    let vig = null, vigKey = '';
    function draw2D() {
      const vw = E.vw, vh = E.vh, t = E.t; ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      weather2D(vw, vh, t);
      // javelins in flight
      for (const s of A.strikes) if (s.jav && s.style === 'i') {
        const g = s.g, F = g.from, T = g.target; if (!F || !T) continue;
        const P0 = [F.x + F.ox, 0.42, F.z + F.oz], P1 = [T.x, g.s.hit ? 0.05 : 0.22, T.z];
        for (const j of s.jav) {
          const jx = (hash2(j.j, 3) - 0.5) * 0.55, jz = (hash2(j.j, 9) - 0.5) * 0.6, d = Math.hypot(P1[0] - P0[0], P1[2] - P0[2]), h = 0.55 + d * 0.16;
          const at = u => [P0[0] + (P1[0] + jx - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u + h * 4 * u * (1 - u), P0[2] + (P1[2] + jz - P0[2]) * u + jz * 0.2];
          const a = E.project(at(j.u)), b = E.project(at(Math.max(0, j.u - 0.07))); if (!a || !b) continue;
          ctx.strokeStyle = 'rgba(60,36,18,.95)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.stroke();
          ctx.fillStyle = '#e8ecf0'; ctx.fillRect(a[0] - 1.4, a[1] - 1.4, 2.8, 2.8);
        }
      }
      E.drawParts(); ctx.globalAlpha = 1;
      // a captured Caesar: gold rays
      if (A.glow) { const k = (t - A.glow.t0) / 2.4; if (k < 1) { const p = E.project([A.glow.x, 0.4, A.glow.z]); if (p) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(t * 0.6); ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * 0.8; ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); const g = ctx.createLinearGradient(0, 0, 0, -160); g.addColorStop(0, 'rgba(255,220,120,.9)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.lineTo(18, -170); ctx.lineTo(-18, -170); ctx.fill(); } ctx.restore(); } } }
      // the vignette
      const key = vw + 'x' + vh; if (vigKey !== key) { vigKey = key; vig = ctx.createRadialGradient(vw / 2, vh * 0.55, Math.min(vw, vh) * 0.38, vw / 2, vh * 0.55, Math.hypot(vw, vh) * 0.62); vig.addColorStop(0, 'rgba(12,6,2,0)'); vig.addColorStop(1, 'rgba(12,6,2,0.45)'); }
      ctx.fillStyle = vig; ctx.fillRect(0, 0, vw, vh);
      plates2D(vw, vh, t);
      caption2D(vw, vh, t);
      if (A.fade > 0) { ctx.fillStyle = `rgba(14,8,4,${A.fade})`; ctx.fillRect(0, 0, vw, vh); }
    }
    function weather2D(vw, vh, t) {
      const T = A.T; if (E.reduced) return;
      if (T.snow) { ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 90; i++) { const x = (hash2(i, 1) * vw + Math.sin(t * 0.8 + i) * 14) % vw, y = (hash2(i, 2) * vh + t * (24 + hash2(i, 3) * 30)) % vh; ctx.beginPath(); ctx.arc(x, y, 1.2 + hash2(i, 4) * 1.6, 0, TAU); ctx.fill(); } }
      else if (T.mud) { ctx.strokeStyle = 'rgba(200,212,226,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 110; i++) { const x = hash2(i, 1) * vw, y = (hash2(i, 2) * vh + t * 420) % vh; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); } ctx.stroke(); }
      else if (T.sand) { ctx.fillStyle = 'rgba(214,170,100,.18)'; ctx.fillRect(0, 0, vw, vh); ctx.strokeStyle = 'rgba(236,206,150,.45)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 50; i++) { const x = (hash2(i, 1) * vw + t * 260) % (vw + 60) - 30, y = hash2(i, 2) * vh; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 12, y - 4, x + 28, y); } ctx.stroke(); }
    }
    function pill(x, y, text, kind, fs) {
      ctx.font = `700 ${fs}px ${E.BODY}`; const w = ctx.measureText(text).width + 14, h = fs + 8;
      E.rr(x, y, w, h, h / 2); ctx.fillStyle = kind > 1 ? 'rgba(242,209,107,.95)' : kind < -1 ? 'rgba(160,40,30,.92)' : kind < 0 ? 'rgba(70,30,24,.9)' : 'rgba(46,32,20,.9)'; ctx.fill();
      ctx.strokeStyle = kind > 1 ? '#7a5a1a' : kind < 0 ? '#e07060' : 'rgba(216,176,74,.7)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = kind > 1 ? '#2a1a0a' : '#f6ecd6'; ctx.textAlign = 'left'; ctx.fillText(text, x + 7, y + h / 2 + 0.5); ctx.textAlign = 'center';
      return w;
    }
    function plates2D(vw, vh, t) {
      const port = E.portrait(), cap = Math.min(92, vh * 0.2), fs = vw < 520 ? 12 : 13.5, a = clamp((t - A.t0 - 0.3) / 0.5, 0, 1);
      if (a <= 0) return;
      // which army is on the left (or nearest, on a phone)
      const ctr = S => { let x = 0, z = 0; for (const b of S.blocks) { x += b.x; z += b.z; } const n = S.blocks.length || 1; return E.project([S.blocks.length ? x / n : S.lead[0] ? S.lead[0].x : 0, 0.3, S.blocks.length ? z / n : 0]); };
      const ca = ctr(A.att), cd = ctr(A.def);
      let first = A.att, second = A.def;
      // first: the plate at the top left (landscape: the army on the left; portrait: the army farther away)
      if (ca && cd && (port ? ca[1] > cd[1] : ca[0] > cd[0])) { first = A.def; second = A.att; }
      ctx.save(); ctx.globalAlpha = a;
      const maxW = port ? vw - 16 : Math.min(400, (vw - 100) / 2), rail = root.innerHeight <= 560 ? 10 : 62;
      const w1 = plateW(first, fs, maxW), w2 = plateW(second, fs, maxW);
      A.plateRects = [[8, cap + 4, w1, plateH(first, fs), first === A.att ? 'att' : 'def'], port ? [8, vh - plateH(second, fs) - 6, w2, plateH(second, fs), second === A.att ? 'att' : 'def'] : [vw - w2 - rail, cap + 4, w2, plateH(second, fs), second === A.att ? 'att' : 'def']]; // tests: where the two legions' labels stand
      plate(first, 8, cap + 4, w1, fs);
      if (port) plate(second, 8, vh - plateH(second, fs) - 6, w2, fs);
      else plate(second, vw - w2 - rail, cap + 4, w2, fs);
      ctx.restore();
    }
    function plateText(S) {
      const name = nameOf(S.pid), u = S.u, att = S === A.att;
      const units = ['i', 'c', 'k'].filter(k => u[k]).map(k => `${u[k]} ${k === 'i' ? 'infantry' : k === 'c' ? 'cavalry' : u[k] > 1 ? 'catapults' : 'catapult'}`).join(', ') || 'no troops left';
      const gens = S.lead.filter(l => l.kind === 'general').length;
      const leads = [S.caesar && 'Caesar', gens && `${gens} general${gens > 1 ? 's' : ''}`].filter(Boolean).join(' and ') || 'no leader';
      return { title: `${poss(name)} legion · ${att ? 'attacks' : 'defends'}`, line: `${units} · ${leads}`, pl: plaques(S) };
    }
    const plateH = (S, fs) => fs * (plaques(S).length ? 3.6 : 2.5) + 8;
    function plateW(S, fs, maxW) {
      const T = plateText(S); ctx.font = `800 ${fs * 1.12}px ${E.FONT}`; let w = ctx.measureText(T.title).width; ctx.font = `600 ${fs}px ${E.BODY}`; w = Math.max(w, ctx.measureText(T.line).width);
      ctx.font = `700 ${fs * 0.9}px ${E.BODY}`; w = Math.max(w, T.pl.reduce((a, [ic, txt]) => a + ctx.measureText(ic + ' ' + txt).width + 19, 0));
      return clamp(w + 28, 170, maxW);
    }
    function plate(S, x, y, w, fs) {
      const T = plateText(S), pl = T.pl, h = plateH(S, fs);
      E.rr(x, y, w, h, 8); ctx.fillStyle = 'rgba(30,19,12,.86)'; ctx.fill();
      ctx.save(); E.rr(x, y, w, h, 8); ctx.clip(); ctx.fillStyle = COL(S.col); ctx.fillRect(x, y, 6, h); ctx.restore();
      ctx.strokeStyle = COL(S.col); ctx.lineWidth = 1.6; E.rr(x, y, w, h, 8); ctx.stroke();
      ctx.textAlign = 'left'; ctx.fillStyle = '#f6e3a8'; ctx.font = `800 ${fs * 1.12}px ${E.FONT}`;
      ctx.fillText(fitText(T.title, w - 20), x + 13, y + fs * 0.85 + 2);
      ctx.font = `600 ${fs}px ${E.BODY}`; ctx.fillStyle = '#e8dcc0'; ctx.fillText(fitText(T.line, w - 20), x + 13, y + fs * 2.05 + 2);
      let px = x + 11; const py = y + fs * 2.75 + 1;
      for (const [ic, txt, kind] of pl) { ctx.font = `700 ${fs * 0.9}px ${E.BODY}`; const ww = ctx.measureText(ic + ' ' + txt).width + 14; if (px + ww > x + w - 6) break; px += pill(px, py, ic + ' ' + txt, kind, fs * 0.9) + 5; }
      ctx.textAlign = 'center';
    }
    function fitText(s, w) { if (ctx.measureText(s).width <= w) return s; while (s.length > 4 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
    function die(x, y, sz, v, col, hit, t0, reveal) {
      const t = E.t, k = clamp((t - t0) / 0.55, 0, 1), spin = (1 - easeOut(k)) * 6, sc = 0.55 + 0.45 * easeOut(k) + (k >= 1 ? 0.06 * Math.max(0, 1 - (t - t0 - 0.55) / 0.25) : 0);
      const face = k < 1 ? 1 + Math.floor(hash2(Math.floor(t * 14), v) * 6) : v;
      ctx.save(); ctx.translate(x, y - (1 - easeOut(k)) * 26); ctx.rotate(spin); ctx.scale(sc, sc);
      const red = hit && reveal != null;
      E.rr(-sz / 2, -sz / 2, sz, sz, sz * 0.18); ctx.fillStyle = red ? '#d8432f' : '#f6ecd6'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = COL(col); ctx.stroke();
      ctx.fillStyle = red ? '#fff' : '#2a1a12';
      if (!v) { ctx.font = `900 ${sz * 0.6}px sans-serif`; ctx.fillText('✓', 0, 2); }
      else { const P2 = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[face]; for (const [px, py] of P2) { ctx.beginPath(); ctx.arc(px * sz * 0.26, py * sz * 0.26, sz * 0.085, 0, TAU); ctx.fill(); } }
      ctx.restore();
    }
    function caption2D(vw, vh, t) {
      const c = A.cap; if (!c) return;
      const k = clamp((t - c.t0) / 0.25, 0, 1), small = vw < 520, D = A.dice && c.die !== false && A.dice;
      const capH = Math.min(92, vh * 0.2), fs = c.big ? (small ? 20 : 27) : (small ? 17 : 22), sub = small ? 12.5 : 14.5;
      const nd = D ? Math.min(6, D.list.length) : 0, dz = D ? (nd > 1 ? Math.min(42, capH * 0.5) : Math.min(60, capH * 0.68)) : 0;
      // a long line shrinks to fit a phone before it is cut short
      let fs2 = fs; ctx.font = `800 ${fs2}px ${E.FONT}`; while (fs2 > 14 && ctx.measureText(c.text).width > vw - 50 - nd * (dz + 6)) { fs2 -= 1; ctx.font = `800 ${fs2}px ${E.FONT}`; }
      const tw = Math.min(vw - 40 - nd * (dz + 6), Math.max(ctx.measureText(c.text).width, (ctx.font = `600 ${sub}px ${E.BODY}`, ctx.measureText(c.sub).width)));
      const w = Math.min(vw - 16, tw + 34 + (nd ? nd * (dz + 6) + 8 : 0)), h = Math.min(capH - 8, Math.max(dz + 14, fs + (c.sub ? sub + 18 : 16))), x = (vw - w) / 2, y = 6 - (1 - easeOut(k)) * 10;
      ctx.save(); ctx.globalAlpha = k;
      if (c.hit) { ctx.shadowColor = 'rgba(255,120,60,.8)'; ctx.shadowBlur = 18 * Math.max(0, 1 - (t - c.t0) / 0.8); }
      E.rr(x, y, w, h, 9); ctx.fillStyle = c.win ? 'rgba(52,32,10,.94)' : 'rgba(30,19,12,.92)'; ctx.fill(); ctx.shadowBlur = 0;
      ctx.lineWidth = c.big || c.win ? 2.4 : 1.6; ctx.strokeStyle = c.win || c.hit ? '#f2d16b' : '#d8b04a'; ctx.stroke();
      let tx = x + 17;
      if (D) for (let i = 0; i < nd; i++) { const d = D.list[i]; die(tx + dz / 2, y + h / 2, dz, d.roll, D.col, d.hit, D.t0 + i * 0.06, D.reveal); tx += dz + 6; }
      if (D && D.list.length > 6) { ctx.font = `800 13px ${E.FONT}`; ctx.fillStyle = '#f6e3a8'; ctx.fillText('+' + (D.list.length - 6), tx, y + h / 2); tx += 18; }
      ctx.textAlign = D ? 'left' : 'center'; const cx = D ? tx + 6 : vw / 2;
      ctx.font = `800 ${fs2}px ${E.FONT}`; ctx.fillStyle = c.color; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,12,6,.9)';
      const ty = c.sub ? y + h / 2 - sub * 0.62 : y + h / 2 + 1, txt = fitText(c.text, x + w - cx - 10 + (D ? 0 : w / 2));
      ctx.strokeText(txt, cx, ty); ctx.fillText(txt, cx, ty);
      if (c.sub) { ctx.font = `600 ${sub}px ${E.BODY}`; ctx.fillStyle = '#d9ccb0'; ctx.fillText(fitText(c.sub, x + w - cx - 10 + (D ? 0 : w / 2)), cx, y + h / 2 + fs * 0.55); }
      ctx.restore(); ctx.textAlign = 'center';
    }
    return api;
  }
  root.LRArena = { create };
})(typeof window !== 'undefined' ? window : globalThis);
