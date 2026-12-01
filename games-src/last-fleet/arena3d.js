/* Last Fleet: the battle arena (watch or skip). When a battle starts and the player watches, the view leaves the map:
 *  - Space battles: the two groups face each other in front of the system's star (and the world they fight over):
 *    the battle station at the back, its escorts in rows ahead of it, the defender's pickets and orbital guns by his
 *    world. Every round replays the engine's own volleys: bolts fly from shooters to the exact units the rules hit,
 *    a missile volley from the silos, the minefield's blast; ships that die break up and burn; a destroyed station
 *    goes up with everything aboard. Bug swarms fly in on beating wings.
 *  - Surface battles: the planet's ground (its kind's colours and sky), the trooper companies dug in on one side in
 *    their house colour, the bugs pouring in from their hive towers with the hive mother behind them, gunships making
 *    strafing runs for air support, the base's dome and turrets when it fights. Each round: the volleys, the bugs
 *    killed falling, the companies lost.
 * Presentation only: everything comes from the fx (the same rounds the engine rolled), so every screen sees the same
 * battle. Drag to turn the view, pinch or scroll to zoom; the UI's Skip button ends it. Uses render3d.js's kit. */
(function (root) {
  'use strict';
  const K = root.LFKit, LF = root.LF; if (!K) return;
  const { M, Builder, rgb, hex, shade, mix, clamp, ease, easeOut, lerp, lerp3, hash2, fbm, TAU, C } = K;

  // ---------- creatures and soldiers (+z is the front) ----------
  function legRow(b, n, o) {
    const sv = b.anim, sm = b.mat; b.anim = 1; b.mat = o.mat || 0;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, z = lerp(o.z0, o.z1, u), sp = (0.5 - u) * 0.9;
      for (const sd of [-1, 1]) { const hip = [sd * o.rx, o.y, z], knee = [sd * (o.rx + o.len * 0.45), o.y + o.len * 0.55, z + sp * o.len * 0.45], foot = [sd * (o.rx + o.len * 0.95), 0, z + sp * o.len]; b.seg(hip, knee, o.w, o.w * 0.8, o.col, 5); b.ball(knee[0], knee[1], knee[2], o.w * 0.85, shade(o.col, 1.2), 5, 3); b.seg(knee, foot, o.w * 0.75, o.w * 0.12, shade(o.col, 0.75), 5); }
    }
    b.anim = sv; b.mat = sm;
  }
  function jaws(b, z, y, s, col) { const sv = b.anim; b.anim = 2; for (const sd of [-1, 1]) b.horn([sd * s * 0.35, y, z], [sd * 0.4, -0.15, 1], s, s * 0.16, -sd * 1.4, [1, 0, 0], col, 4); b.anim = sv; }
  function eyes(b, x, y, z, r) { const sm = b.mat; b.mat = 2; for (const sd of [-1, 1]) { b.ball(sd * x, y, z, r, C.eye, 6, 4); b.ball(sd * x * 1.5, y + r * 0.8, z - r, r * 0.7, C.eye, 5, 3); } b.mat = sm; }
  function crawler() {
    const b = Builder(); legRow(b, 3, { rx: 0.12, y: 0.32, len: 0.5, w: 0.035, col: C.chit, z0: 0.22, z1: -0.24 });
    b.anim = 3; b.egg(0, 0.32, -0.32, 0.24, 0.18, 0.34, C.chit2, 9, 6); b.anim = 0;
    b.mat = 1; for (let i = 0; i < 4; i++) b.dome(0, 0.36 + (i === 1 ? 0.03 : 0), -0.45 + i * 0.16, 0.22 - Math.abs(i - 1.5) * 0.03, 0.15, 0.1, i % 2 ? rgb(84, 48, 108) : rgb(100, 58, 126), 9, 3);
    b.egg(0, 0.34, 0.12, 0.16, 0.13, 0.15, rgb(78, 44, 98), 8, 5); b.egg(0, 0.33, 0.33, 0.12, 0.1, 0.12, C.chit, 8, 4); b.mat = 0;
    jaws(b, 0.42, 0.3, 0.2, C.bone); eyes(b, 0.06, 0.38, 0.42, 0.03);
    b.mat = 2; for (let i = 0; i < 3; i++) b.seg([-0.17, 0.4, -0.38 + i * 0.16], [0.17, 0.4, -0.38 + i * 0.16], 0.012, 0.012, rgb(200, 80, 255), 4); b.mat = 0;
    return b.data;
  }
  function warrior() {
    const b = Builder(); legRow(b, 3, { rx: 0.16, y: 0.55, len: 0.75, w: 0.05, col: C.chit, z0: 0.3, z1: -0.3 });
    b.anim = 3; b.egg(0, 0.6, -0.45, 0.3, 0.26, 0.45, rgb(110, 40, 70), 10, 6); b.anim = 0;
    b.mat = 1; b.egg(0, 0.68, 0.1, 0.24, 0.22, 0.28, rgb(90, 40, 80), 9, 6); b.egg(0, 0.72, 0.45, 0.17, 0.16, 0.18, C.chit, 8, 5); b.mat = 0;
    for (let i = 0; i < 5; i++) b.spike([0, 0.86, -0.3 + i * 0.15], [0, 1.15 - i * 0.02, -0.38 + i * 0.15], 0.04, C.bone);
    jaws(b, 0.58, 0.66, 0.32, C.bone); eyes(b, 0.08, 0.78, 0.58, 0.04);
    b.anim = 5; for (const sd of [-1, 1]) b.horn([sd * 0.2, 0.75, 0.3], [sd * 0.6, 0.3, 1], 0.55, 0.05, sd * 1.1, [0, 1, 0], C.bone, 4); b.anim = 0;
    return b.data;
  }
  function flyer() {
    const b = Builder(); b.mat = 1; b.egg(0, 0, -0.1, 0.1, 0.09, 0.28, C.chit2, 8, 5); b.egg(0, 0.02, 0.18, 0.08, 0.07, 0.09, C.chit, 7, 4); b.mat = 0; jaws(b, 0.24, 0.0, 0.1, C.bone); eyes(b, 0.04, 0.04, 0.24, 0.022);
    b.anim = 4; b.mat = 0; for (const sd of [-1, 1]) { const L = 0.6; b.tri([sd * 0.04, 0.05, 0.08], [sd * L, 0.08, -0.1], [sd * 0.05, 0.05, -0.2], rgb(170, 200, 255), rgb(120, 140, 200), rgb(170, 200, 255)); b.tri([sd * 0.05, 0.05, -0.2], [sd * L, 0.08, -0.1], [sd * L * 0.6, 0.05, -0.36], rgb(150, 170, 230)); } b.anim = 0;
    b.mat = 2; b.seg([0, 0, -0.35], [0, -0.05, -0.55], 0.03, 0.005, rgb(255, 90, 220), 5); b.mat = 0;
    return b.data;
  }
  function mother() {
    const b = Builder(); legRow(b, 4, { rx: 0.45, y: 1.2, len: 1.6, w: 0.11, col: C.chit, z0: 0.6, z1: -0.7 });
    b.anim = 6; b.mat = 0; b.egg(0, 1.1, -1.6, 0.95, 0.8, 1.3, C.flesh, 12, 8); b.mat = 2; for (let i = 0; i < 9; i++) b.ball(Math.cos(i * 1.7) * 0.7, 1.2 + Math.sin(i * 2.3) * 0.5, -1.6 + Math.sin(i) * 0.9, 0.12, C.vein, 6, 4); b.anim = 0;
    b.mat = 1; b.egg(0, 1.35, 0.0, 0.62, 0.55, 0.75, rgb(80, 36, 90), 11, 7); b.egg(0, 1.55, 0.85, 0.42, 0.4, 0.45, C.chit, 10, 6); b.mat = 0;
    for (let i = 0; i < 7; i++) b.spike([Math.cos(i) * 0.3, 1.85, -0.3 + i * 0.12], [Math.cos(i) * 0.5, 2.6, -0.5 + i * 0.15], 0.08, C.bone);
    jaws(b, 1.15, 1.4, 0.7, C.bone); eyes(b, 0.18, 1.7, 1.18, 0.07);
    b.anim = 5; for (const sd of [-1, 1]) b.horn([sd * 0.5, 1.6, 0.6], [sd * 0.7, 0.4, 1], 1.4, 0.12, sd * 1.2, [0, 1, 0], C.bone, 5); b.anim = 0;
    return b.data;
  }
  function trooper(col) {
    const b = Builder(), tr = hex(col), armour = mix(tr, rgb(120, 128, 120), 0.55), dark = rgb(40, 44, 40);
    b.anim = 1; b.mat = 1; b.seg([-0.06, 0.38, 0], [-0.07, 0.18, 0.03], 0.045, 0.04, armour, 6); b.seg([-0.07, 0.18, 0.03], [-0.07, 0.0, 0], 0.04, 0.045, dark, 6); b.seg([0.06, 0.38, 0], [0.07, 0.18, -0.03], 0.045, 0.04, armour, 6); b.seg([0.07, 0.18, -0.03], [0.07, 0.0, 0], 0.04, 0.045, dark, 6); b.anim = 0;
    b.egg(0, 0.52, 0, 0.12, 0.16, 0.09, armour, 8, 5); b.box(0, 0.56, -0.08, 0.16, 0.18, 0.08, dark);
    b.mat = 0; b.box(0, 0.6, 0.075, 0.12, 0.03, 0.02, tr);
    b.mat = 1; b.ball(0, 0.74, 0.01, 0.075, armour, 8, 5); b.mat = 2; b.box(0, 0.745, 0.07, 0.09, 0.025, 0.02, rgb(120, 230, 255)); b.mat = 1;
    b.seg([0.13, 0.62, 0], [0.12, 0.48, 0.1], 0.03, 0.03, armour, 5); b.seg([-0.13, 0.62, 0], [-0.08, 0.5, 0.12], 0.03, 0.03, armour, 5);
    b.box(0.02, 0.5, 0.2, 0.04, 0.05, 0.36, dark); b.mat = 2; b.box(0.02, 0.5, 0.385, 0.02, 0.02, 0.01, rgb(255, 200, 120)); b.mat = 0;
    return b.data;
  }
  function hiveTower() { const b = Builder(); b.mat = 0; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.spike([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [Math.cos(a) * 0.12, 2.2 + hash2(i, 2), Math.sin(a) * 0.12], 0.25, mix(C.chit, C.flesh, hash2(i, 5))); } b.anim = 6; b.mat = 2; for (let i = 0; i < 6; i++) b.ball(Math.cos(i * 2.1) * 0.25, 0.4 + i * 0.3, Math.sin(i * 2.1) * 0.25, 0.1, C.vein, 6, 4); b.anim = 0; return b.data; }
  function rock(col) { const b = Builder(); b.mat = 0; b.egg(0, 0.15, 0, 0.4, 0.3, 0.35, col, 6, 4); b.egg(0.3, 0.1, 0.1, 0.22, 0.18, 0.2, shade(col, 0.85), 5, 3); return b.data; }
  function turretTower() { const b = Builder(); b.mat = 1; b.cyl(0, 0, 0, 0.22, 0.5, 8, C.hull2, 0.18); K.turret(b, 0, 0.5, 0, 0.3, C.hull); b.mat = 2; b.box(0, 0.42, 0.18, 0.12, 0.04, 0.02, C.warm); return b.data; }
  function dome(col) { const b = Builder(); b.mat = 1; b.cyl(0, 0, 0, 1.3, 0.15, 16, C.hull2, 1.25); b.mat = 0; b.dome(0, 0.15, 0, 1.0, 0.8, 1.0, mix(hex(col), rgb(220, 230, 240), 0.5), 14, 6); b.mat = 2; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.cos(a) * 0.98, 0.35, Math.sin(a) * 0.98, 0.15, 0.06, 0.15, C.warm); } b.mat = 1; b.seg([0, 0.95, 0], [0, 1.7, 0], 0.03, 0.02, C.hull2, 5); b.mat = 2; b.ball(0, 1.72, 0, 0.06, C.red, 5, 3); return b.data; }
  const GROUND = { rock: [rgb(96, 88, 80), rgb(140, 128, 112)], ice: [rgb(170, 196, 220), rgb(232, 240, 250)], jungle: [rgb(40, 90, 40), rgb(90, 130, 50)], desert: [rgb(186, 130, 70), rgb(226, 182, 112)], ocean: [rgb(80, 110, 90), rgb(150, 150, 110)], lava: [rgb(40, 28, 26), rgb(80, 52, 44)], gas: [rgb(150, 120, 90), rgb(200, 170, 130)] };
  const SKY = { rock: [[0.16, 0.14, 0.16], [0.5, 0.42, 0.38]], ice: [[0.1, 0.16, 0.3], [0.55, 0.7, 0.85]], jungle: [[0.08, 0.18, 0.3], [0.45, 0.65, 0.7]], desert: [[0.25, 0.14, 0.1], [0.85, 0.6, 0.4]], ocean: [[0.06, 0.14, 0.3], [0.4, 0.6, 0.8]], lava: [[0.12, 0.03, 0.03], [0.6, 0.18, 0.06]], gas: [[0.2, 0.14, 0.1], [0.75, 0.55, 0.38]] };
  function terrain(kind, seed) {
    // smooth-shaded ground: vertex normals from the height field, colour by kind with the Swarm's creep on the far side
    const b = Builder(), [c0, c1] = GROUND[kind] || GROUND.rock, N = 40, S = 30, h = (x, z) => (fbm(x * 0.12 + seed, z * 0.12) - 0.5) * 1.6 + Math.max(0, Math.abs(z) - 6) * 0.25 + Math.max(0, x - 6) * 0.12;
    const nrm = (x, z) => { const e = 0.2; return K.norm([h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)]); };
    const col = (x, z) => { const f = fbm(x * 0.3 + 7, z * 0.3 + seed), c = mix(c0, c1, clamp(f * 1.4 - 0.2, 0, 1)); const creep = clamp((x - 1) / 8, 0, 1) * clamp(fbm(x * 0.4, z * 0.4 + 3) * 2 - 0.4, 0, 1); return mix(c, rgb(70, 20, 60), creep * 0.8); };
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
      const x0 = -S / 2 + i * S / N, x1 = x0 + S / N, z0 = -S / 2 + k * S / N, z1 = z0 + S / N, P = (x, z) => [x, h(x, z), z];
      const c = col((x0 + x1) / 2, (z0 + z1) / 2);
      b.triN(P(x0, z1), P(x1, z1), P(x1, z0), nrm(x0, z1), nrm(x1, z1), nrm(x1, z0), c); b.triN(P(x0, z1), P(x1, z0), P(x0, z0), nrm(x0, z1), nrm(x1, z0), nrm(x0, z0), c);
    }
    return { data: b.data, h };
  }
  function create(E) {
    const gl = E.gl, ctx = E.ctx;
    const mdl = (k, fn) => E.model('ar:' + k, fn);
    let on = false, f = null, vis = null, viewer = null, T = 0, script = [], si = 0, units = { A: [], D: [] }, scene = null, bolts = [], parts = [], deb = [], flash = 0, camA = 0, camUser = 0, camZ = 1, camPitch = 0, result = null, title = '', sub = '', TOTAL = 0, ground = null;
    const speed = () => E.speedK();
    const P3 = (x, y, z) => [x, y, z];
    // ----- building the scene from the fx -----
    function start(fx, v, view) {
      f = fx; vis = v; viewer = view; T = 0; si = 0; bolts = []; parts = []; deb = []; flash = 0; camA = 0; camUser = 0; camZ = 1; camPitch = 0; result = null; ground = null;
      on = true;
      if (f.kind === 'space' || f.kind === 'swarm') buildSpace(); else buildGround();
      E.hooks.seq && E.hooks.seq({ stage: 'arena', kind: f.kind, pid: f.pid, seq: f.seq, busy: true });
    }
    function stop() { if (!on) return; on = false; E.hooks.arenaDone && E.hooks.arenaDone(f); }
    const SP = { station: 1.0, des: 0.5, car: 0.55, gun: 0.38, pik: 0.42, trp: 0.42, min: 0.38, frt: 0.45, sct: 0.32, dgun: 0.5, dplat: 0.75, bug: 0.55 };
    function buildSpace() {
      const sw = f.kind === 'swarm';
      // left is always the side we follow: the attacker in a raid, the player in a swarm
      const L = sw ? f.D : f.A, R = sw ? f.A : f.D;
      units.A = place(f.A, sw ? 1 : -1); units.D = place(f.D, sw ? -1 : 1);
      const S = E.sys ? E.sys(f.sys) : null;
      const pl = f.what && f.what.planet != null ? f.what.planet : null;
      scene = { kind: 'space', star: S ? S.col : [1, 0.9, 0.7], planet: pl != null ? pl : (S ? S.planets.find(id => vis.map.planets[id].kind !== 'port' && vis.map.planets[id].kind !== 'core') : null) };
      const P = vis.players;
      title = sw ? '🦟 Swarm!' : '⚔ Space battle'; sub = sw ? `${P[f.pid].short} in ${vis.map.systems[f.sys].name}: ${f.strength} bugs on the wing` : `${P[f.pid].short} (${LF.STANCES[f.stance]}, ${LF.AIMS[f.aim].toLowerCase()}) vs ${P[f.def].short}`;
      // the script: intro, minefield, rounds, outro
      script = []; let at = 1.3;
      if (f.mines) { script.push({ at: 1.0, ev: 'mines' }); at += 0.6; }
      f.rounds.forEach((r, i) => { script.push({ at, ev: 'volley', i, r }); at += 2.1; });
      script.push({ at: at + 0.2, ev: 'result' }); TOTAL = at + 2.6;
      void L; void R;
    }
    function place(list, side) {
      // the station at the back, then rows of escorts, world guards above and below
      const out = []; const byKind = {}; list.forEach((u, i) => { (byKind[u.t] = byKind[u.t] || []).push(i); });
      const stations = list.map((u, i) => u.t === 'station' ? i : -1).filter(i => i >= 0);
      const rowOrder = ['des', 'car', 'gun', 'pik', 'dgun', 'dplat', 'trp', 'frt', 'min', 'sct', 'bug'];
      stations.forEach((i, k) => { out[i] = { t: 'station', P: [side * (6.2 + k * 1.2), 0.2 + k * 1.6, (k - (stations.length - 1) / 2) * 3.2], hp: list[i].hp, max: list[i].hp, sid: list[i].sid, pid: list[i].pid, face: side > 0 ? -Math.PI / 2 : Math.PI / 2 }; });
      let row = 0, col = 0; const perRow = 6;
      for (const k of rowOrder) for (const i of byKind[k] || []) {
        const u = list[i]; const front = k === 'des' || k === 'car' || k === 'gun' || k === 'pik' || k === 'bug' || k === 'dgun' || k === 'dplat';
        const x = side * ((front ? 2.2 : 4.4) + row * 0.9 + (k === 'bug' ? -0.6 + hash2(i, 3) * 2 : 0)), z = (col - (perRow - 1) / 2) * 1.05 + (row % 2) * 0.5, y = (k === 'bug' ? (hash2(i, 9) - 0.5) * 2.4 : (hash2(i, 1) - 0.5) * 0.9) + (k === 'dplat' || k === 'dgun' ? 1.6 : 0);
        out[i] = { t: k, P: [x, y, z], hp: u.hp, max: u.hp, sid: u.sid, pl: u.pl, pid: u.pid, face: side > 0 ? -Math.PI / 2 : Math.PI / 2, ph: hash2(i, 7) * 6 };
        col++; if (col >= perRow) { col = 0; row++; }
      }
      return out;
    }
    function buildGround() {
      const inv = f.kind === 'invade', pl = vis.map.planets[f.pl], kind = pl.kind === 'port' ? 'rock' : pl.kind, b = f.before;
      ground = terrain(kind, (f.pl * 3.1) % 10);
      const P = vis.players, col = P[f.pid].color;
      // troopers: 3 soldiers a company (at most 7 companies drawn), in a loose line
      const tr = []; const nA = inv ? b.at : b.trp; for (let c = 0; c < Math.min(7, nA); c++) for (let s = 0; s < 3; s++) tr.push({ c, P: [-4.6 + (s - 1) * 0.45 - (c % 2) * 0.7, 0, (c - (Math.min(7, nA) - 1) / 2) * 1.5 + (s - 1) * 0.35], alive: true, ph: hash2(c, s) * 6, col });
      const foes = [];
      if (inv) { const dc = P[f.def].color; for (let c = 0; c < Math.min(7, b.dt); c++) for (let s = 0; s < 3; s++) foes.push({ c, P: [4.2 + (s - 1) * 0.45 + (c % 2) * 0.7, 0, (c - (Math.min(7, b.dt) - 1) / 2) * 1.5 + (s - 1) * 0.35], alive: true, ph: hash2(c, s + 3) * 6, col: dc, face: -Math.PI / 2 }); }
      else { const nb = b.bugs != null ? Math.min(26, b.bugs) : 12; for (let i = 0; i < nb; i++) foes.push({ i, P: [2.2 + hash2(i, 1) * 4.8, 0, (hash2(i, 2) - 0.5) * 8], alive: true, ph: hash2(i, 3) * 6, big: i % 7 === 3 }); }
      const fortSide = inv ? 'D' : 'A';
      scene = { kind: 'ground', planet: kind, inv, tr, foes, hive: !inv && (b.hive == null ? false : b.hive > 0), hiveHp: b.hive || 0, fort: (inv ? b.fort : b.fort) > 0, fortSide, air: inv ? b.air : b.air, sky: SKY[kind] || SKY.rock };
      title = inv ? '🪖 Invasion' : f.why === 'land' ? '🪖 Landing' : f.why === 'round' ? '🪖 Holding the line' : '🪲 The bugs attack';
      sub = inv ? `${P[f.pid].short} storms ${P[f.def].short}'s ${pl.name}` : `${P[f.pid].short} on ${pl.name}: ${LF.ORDERS[f.order] || 'Hold'}${b.air ? ` · air support ${b.air}` : ''}`;
      script = []; let at = 1.4; f.rounds.forEach((r, i) => { script.push({ at, ev: 'gvolley', i, r }); at += 2.0; }); script.push({ at: at + 0.2, ev: 'result' }); TOTAL = at + 2.6;
    }
    // ----- events -----
    function fire(ev) {
      if (ev.ev === 'mines') { const st = units.A.find(u => u && u.t === 'station'); if (st) { boom(st.P, 1.4, [1, 0.5, 0.2]); E.snd('boom'); label('Minefield!', st.P, '#ff8a6a'); } return; }
      if (ev.ev === 'volley') { volley(units.A, units.D, ev.r.a, ev.i, false); volley(units.D, units.A, ev.r.d, ev.i, true); E.snd('laser'); return; }
      if (ev.ev === 'gvolley') { gvolley(ev.r, ev.i); return; }
      if (ev.ev === 'result') { result = resultText(); E.snd(result.good ? 'win2' : 'bad'); }
    }
    function volley(S, O, rec, ri, isD) {
      const shooters = S.filter(u => u && u.hp > 0 && u.t !== 'trp' && u.t !== 'min' && u.t !== 'frt' && u.t !== 'sct');
      if (!shooters.length) return; let k = 0;
      // silos: a missile volley first in round one
      const vol = isD ? (f.kind === 'space' ? 0 : 0) : 0; void vol;
      for (const [idx, d] of rec.targets) {
        const tgt = O[idx]; if (!tgt) continue;
        for (let j = 0; j < d; j++) { const sh = shooters[(k++ + ri * 3) % shooters.length]; bolts.push({ A: sh.P.slice(), B: tgt.P.slice(), t0: T + 0.05 + (k % 9) * 0.07 + (isD ? 0.12 : 0), dur: 0.35, col: sh.t === 'bug' ? [0.7, 1, 0.3] : hex(E.pcol(sh.pid >= 0 ? sh.pid : 0)), tgt, fighter: sh.t === 'car' && j % 2 === 0 }); }
        tgt.hp -= d; tgt.dieAt = tgt.hp <= 0 ? T + 0.6 + (k % 5) * 0.05 : tgt.dieAt;
      }
      // misses fly wide
      const miss = Math.max(0, Math.min(10, rec.shots - rec.hits - rec.block));
      for (let j = 0; j < miss; j++) { const sh = shooters[(k++) % shooters.length], tg = O.find(u => u && u.hp > -99) || O[0]; if (!tg) break; const B = [tg.P[0] + (hash2(j, ri) - 0.5) * 3, tg.P[1] + (hash2(ri, j) - 0.5) * 2.5, tg.P[2] + (hash2(j + 3, ri) - 0.5) * 3]; bolts.push({ A: sh.P.slice(), B, t0: T + 0.05 + j * 0.06, dur: 0.45, col: sh.t === 'bug' ? [0.7, 1, 0.3] : hex(E.pcol(sh.pid >= 0 ? sh.pid : 0)), miss: true }); }
      if (rec.block) { const st = O.find(u => u && u.t === 'station') || O[0]; if (st) label(`🛡 ${rec.block} blocked`, st.P, '#9fe0ff'); }
      // a destroyed station takes everything aboard with it
      for (const u of O) if (u && u.t === 'station' && u.hp <= 0) for (const v of O) if (v && v.sid === u.sid && v !== u && v.hp > 0) { v.hp = 0; v.dieAt = (u.dieAt || T + 0.6) + 0.2 + Math.random() * 0.5; }
      if (ri === 0 && !isD && f.kind === 'space') { /* silo volleys are counted in the engine's hits; show the missiles */ }
    }
    function gvolley(r, ri) {
      const sc = scene, inv = sc.inv;
      const shooters = sc.tr.filter(s => s.alive), foes = sc.foes.filter(x => x.alive);
      // troopers' fire
      const nKill = inv ? r.dLost * 3 : Math.min(foes.length, r.kill);
      const tgtList = foes.slice().sort((a, b) => a.P[0] - b.P[0]);
      for (let j = 0; j < Math.max(nKill, 3); j++) { const sh = shooters[j % Math.max(1, shooters.length)]; const tg = tgtList[j % Math.max(1, tgtList.length)]; if (!sh || !tg) break; bolts.push({ A: [sh.P[0] + 0.3, 0.55, sh.P[2]], B: [tg.P[0], 0.35, tg.P[2]], t0: T + j * 0.06, dur: 0.22, col: [1, 0.85, 0.5], g: true }); }
      for (let j = 0; j < nKill && j < tgtList.length; j++) { tgtList[j].alive = false; tgtList[j].dieAt = T + 0.3 + j * 0.05; }
      if (r.hiveDmg && sc.hive) { sc.hiveHp -= r.hiveDmg; sc.hiveHit = T; for (let j = 0; j < 6; j++) bolts.push({ A: [-5, 0.6, (j - 3) * 0.6], B: [8.6, 2.2, 0], t0: T + 0.2 + j * 0.05, dur: 0.4, col: [1, 0.85, 0.5], g: true }); }
      // air support: a strafing run
      if (sc.air && ri === 0) sc.strafe = T;
      // the other side's damage: companies lost
      const lost = inv ? r.aLost : r.lost; const byC = {}; for (const s of shooters) (byC[s.c] = byC[s.c] || []).push(s);
      const cs = Object.keys(byC).map(Number).sort((a, b) => b - a);
      for (let j = 0; j < lost && j < cs.length; j++) for (const s of byC[cs[j]]) { s.alive = false; s.dieAt = T + 0.7 + Math.random() * 0.3; }
      // the foes strike: bugs lunge, enemy troopers fire
      for (const x of foes) if (x.alive) x.lunge = T;
      if (inv) for (let j = 0; j < 6; j++) { const sh = foes[j % Math.max(1, foes.length)], tg = shooters[j % Math.max(1, shooters.length)]; if (!sh || !tg) break; bolts.push({ A: [sh.P[0] - 0.3, 0.55, sh.P[2]], B: [tg.P[0], 0.4, tg.P[2]], t0: T + 0.15 + j * 0.06, dur: 0.22, col: hex(sh.col), g: true }); }
      if (r.fortDmg) sc.fortHit = T;
      E.snd(inv ? 'laser' : 'rifles');
    }
    function resultText() {
      const P = vis.players;
      if (f.kind === 'ground') { const r = f.res; return { big: r.cleared ? 'CLEARED' : f.after.trp > 0 ? 'HOLDING' : r.baseLost ? 'BASE LOST' : 'OVERRUN', line: `${r.killed} bugs killed${r.lostT ? ` · ${r.lostT} compan${r.lostT === 1 ? 'y' : 'ies'} lost` : ''}${r.hiveKilled ? ` · hive mother dead: +${r.bounty} ₵` : ''}`, good: r.cleared || f.after.trp > 0 }; }
      if (f.kind === 'invade') { const r = f.res; return { big: r.won ? 'WORLD TAKEN' : 'THROWN BACK', line: `${P[f.pid].short} lost ${r.aLost}, ${P[f.def].short} lost ${r.dLost}${r.captured ? ' · the base changes hands' : ''}`, good: r.won === (viewer === f.pid) }; }
      if (f.kind === 'swarm') return { big: f.res.dead.length ? 'STATION LOST' : 'SWARM BEATEN OFF', line: `${f.res.lost} ships lost`, good: !f.res.dead.length };
      const r = f.res, lost = r.lost || {}; return { big: r.aDead ? 'ATTACKER DESTROYED' : r.dDead.length ? 'STATION DESTROYED' : 'BOTH SIDES PULL BACK', line: `${P[f.pid].short} lost ${lost[f.pid] || 0} · ${P[f.def].short} lost ${lost[f.def] || 0}${r.loot ? ` · ${r.loot} ore looted` : ''}`, good: viewer === f.pid ? !r.aDead : viewer === f.def ? !r.dDead.length : true };
    }
    const labels = []; function label(text, P, col) { labels.push({ text, P: P.slice(), col, t0: T }); }
    function boom(P, s, col) { flash = Math.max(flash, 0.4 * s); for (let i = 0; i < 30 * s; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, v = (0.6 + Math.random() * 2) * s; parts.push({ P: P.slice(), V: [Math.cos(a) * v * Math.sqrt(1 - e * e), e * v, Math.sin(a) * v * Math.sqrt(1 - e * e)], life: 0, max: 0.5 + Math.random() * 0.8, size: (0.15 + Math.random() * 0.25) * s, col: Math.random() < 0.3 ? [1, 1, 0.8] : col }); } }
    function chunks(P, n, col) { for (let i = 0; i < n; i++) deb.push({ P: P.slice(), V: [(Math.random() - 0.5) * 3, (Math.random() - 0.3) * 3, (Math.random() - 0.5) * 3], R: [Math.random() * 6, Math.random() * 6], W: [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8], life: 0, s: 0.06 + Math.random() * 0.12, col }); }
    // ----- the frame -----
    function frame(dt, held) {
      if (!on) return;
      if (!held) T += dt * (E.skipAll ? 30 : 1) / Math.max(0.05, speed());
      while (si < script.length && script[si].at <= T) fire(script[si++]);
      // deaths
      for (const side of [units.A, units.D]) for (const u of side) if (u && u.dieAt && T >= u.dieAt && !u.dead) { u.dead = true; boom(u.P, u.t === 'station' ? 2.6 : u.t === 'dplat' ? 1.4 : 0.8, u.t === 'bug' ? [0.7, 1, 0.3] : [1, 0.55, 0.2]); chunks(u.P, u.t === 'station' ? 26 : 8, u.t === 'bug' ? C.chit2 : C.hull); E.snd(u.t === 'station' ? 'bigboom' : 'boom'); if (u.t === 'station') E.hooks.shake && E.hooks.shake(); }
      if (scene && scene.kind === 'ground') for (const x of scene.foes.concat(scene.tr)) if (!x.alive && x.dieAt && T >= x.dieAt && !x.dead) { x.dead = T; if (x.col == null || scene.inv) { for (let i = 0; i < 8; i++) parts.push({ P: [x.P[0], 0.3, x.P[2]], V: [(Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2], life: 0, max: 0.5, size: 0.12, col: x.col ? [1, 0.6, 0.3] : [0.6, 1, 0.3] }); } }
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; for (let j = 0; j < 3; j++) { q.P[j] += q.V[j] * dt; q.V[j] *= 0.96; } if (q.life > q.max) parts.splice(i, 1); }
      for (let i = deb.length - 1; i >= 0; i--) { const q = deb[i]; q.life += dt; for (let j = 0; j < 3; j++) q.P[j] += q.V[j] * dt; q.R[0] += q.W[0] * dt; q.R[1] += q.W[1] * dt; if (scene.kind === 'ground') { q.V[1] -= 6 * dt; if (q.P[1] < 0) { q.P[1] = 0; q.V = [0, 0, 0]; q.W = [0, 0]; } } if (q.life > 3) deb.splice(i, 1); }
      flash *= Math.pow(0.05, dt);
      if (T >= TOTAL) { stop(); return; }
      render();
    }
    function camera() {
      const k = clamp(T / 1.4, 0, 1), auto = camUser > 0 ? 0 : 1; camUser = Math.max(0, camUser - 0.016);
      if (scene.kind === 'space') { camA += 0.0015 * auto; const a = -0.35 + camA + (1 - easeOut(k)) * 0.7, R = lerp(22, 15.5, easeOut(k)) * camZ * (E.vw < E.vh ? 2.5 : E.vw < E.vh * 1.4 ? 1.3 : 1), el = 0.32 + camPitch; return { e: [Math.sin(a) * R * Math.cos(el), Math.sin(el) * R, Math.cos(a) * R * Math.cos(el)], c: [0, 0.3, 0] }; }
      camA += 0.0008 * auto; const a = -0.12 + camA + (1 - easeOut(k)) * 0.45, R = lerp(22, 15.5, easeOut(k)) * camZ * (E.vw < E.vh ? 2.3 : E.vw < E.vh * 1.4 ? 1.3 : 1), el = 0.36 + camPitch; return { e: [1.2 + Math.sin(a) * R * Math.cos(el), Math.sin(el) * R + 1, Math.cos(a) * R * Math.cos(el)], c: [1.2, 0.4, 0] };
    }
    function render() {
      const cm = camera(); E.setCam(cm.e, cm.c, 0.78);
      if (scene.kind === 'space') renderSpace(); else renderGround();
      render2D();
    }
    function renderSpace() {
      const sky = 0.012;
      gl.clearColor(sky, sky * 1.2, sky * 2, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      E.drawSky(); gl.enable(gl.DEPTH_TEST);
      const sun = [-30, 14, -40]; E.light(sun, scene.star, false);
      // the star far behind and the world the battle is over
      E.sprite(sun, 26, scene.star, 0.55); E.sprite(sun, 8, [1, 1, 1], 0.8);
      if (scene.planet != null && vis.map.planets[scene.planet]) {
        const pl = vis.map.planets[scene.planet], q = vis.pl[scene.planet], P = [14, -5, -16], sz = 7;
        E.drawSphere(E.PP, E.SPH, M.mul(M.T(P[0], P[1], P[2]), M.S(sz)), U => { gl.uniform3fv(U.uLP, sun); gl.uniform3fv(U.uLC, scene.star); gl.uniform1f(U.uKind, ['rock', 'ice', 'jungle', 'desert', 'ocean', 'lava', 'gas'].indexOf(pl.kind)); gl.uniform1f(U.uSeed, (scene.planet * 7.31) % 13); gl.uniform1f(U.uInf, q && q.bugs != null ? clamp(q.bugs / 12, 0, 1) : 0); gl.uniform1f(U.uHive, 0); gl.uniform1f(U.uKnown, 1); gl.uniform3fv(U.uAtm, [0.4, 0.6, 1]); gl.uniform1f(U.uHit, 0); gl.uniform1f(U.uSpin, E.t * 0.02); });
      }
      gl.disable(gl.CULL_FACE);
      const t = E.t;
      for (const side of [units.A, units.D]) for (const u of side) {
        if (!u || u.dead) continue; const fade = u.dieAt && T > u.dieAt - 0.3 ? 0.6 : 1;
        const hit = u.hitT && T - u.hitT < 0.15 ? [0.5, 0.3, 0.1] : null; const bob = Math.sin(t * 1.3 + (u.ph || 0)) * 0.08;
        if (u.t === 'station') { E.draw(mdl('st' + u.pid, () => K.stationModel(E.pcol(u.pid))), M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.mul(M.Ry(u.face), M.S(1.35))), [fade, fade, fade, 1], { hit }); E.sprite(M.ap(M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.mul(M.Ry(u.face), M.S(1.35))), [0, 0, -1.15]), 0.6, [0.4, 0.8, 1], 0.9); continue; }
        if (u.t === 'bug') { E.draw(mdl('flyer', flyer), M.mul(M.T(u.P[0] + Math.sin(t * 2 + u.ph) * 0.2, u.P[1] + bob * 2, u.P[2]), M.mul(M.Ry(u.face), M.S(1.6))), null, { anim: [t + u.ph, 0, 0, 1], anim2: [0.6, 0.6, 0, 0] }); continue; }
        if (u.t === 'dgun') { E.draw(mdl('gunpod', () => { const b = Builder(); b.mat = 1; b.egg(0, 0, 0, 0.3, 0.2, 0.3, C.hull2, 8, 4); K.turret(b, 0, 0.12, 0, 0.3, C.hull); return b.data; }), M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.Ry(u.face)), null, { hit }); continue; }
        if (u.t === 'dplat') { E.draw(mdl('plat', () => { const b = Builder(); b.mat = 1; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6, 0.14, 0.12, 0.38, C.hull); } b.cyl(0, -0.15, 0, 0.2, 0.3, 8, C.hull2); for (let i = 0; i < 3; i++) K.turret(b, Math.cos(i * 2.1) * 0.6, 0.06, Math.sin(i * 2.1) * 0.6, 0.18, C.hull2); return b.data; }), M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.Ry(t * 0.3)), null, { hit }); continue; }
        E.draw(mdl('e' + u.t + u.pid, () => K.escortModel(u.t, E.pcol(u.pid))), M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.mul(M.Ry(u.face), M.S(SP[u.t] * 2.6))), [fade, fade, fade, 1], { hit });
        E.sprite(M.ap(M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.mul(M.Ry(u.face), M.S(SP[u.t] * 2.6))), [0, 0, -0.35]), 0.22, [0.4, 0.8, 1], 0.7);
      }
      drawFx();
    }
    function renderGround() {
      const sc = scene, sk = sc.sky, t = E.t;
      gl.clearColor(sk[1][0], sk[1][1], sk[1][2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      const sun = [-20, 26, -18]; E.light(sun, [1, 0.95, 0.85], true);
      // the sky: a gradient wall far behind, the star, the station overhead
      E.sprite([-30, 18, -40], 30, sk[1], 0.6); E.sprite([-30, 18, -40], 5, [1, 1, 0.9], 0.9);
      E.draw(mdl('ground' + f.pl, () => ground.data), M.id());
      // hive towers and rocks
      if (!sc.inv) { for (let i = 0; i < 4; i++) E.draw(mdl('tower', hiveTower), M.mul(M.T(9 + i * 0.7, ground.h(9 + i * 0.7, -6 + i * 4) - 0.1, -6 + i * 4), M.S(1 + (i % 2) * 0.4)), null, { anim: [t, 0, 0, 1], anim2: [0, 0, 0, 0.03] }); }
      for (let i = 0; i < 8; i++) { const x = -12 + hash2(i, 1) * 24, z = -12 + hash2(i, 2) * 24; if (Math.abs(z) < 6 && Math.abs(x) < 9) continue; E.draw(mdl('rock' + sc.planet, () => rock((GROUND[sc.planet] || GROUND.rock)[0])), M.mul(M.T(x, ground.h(x, z), z), M.S(1 + hash2(i, 3) * 2))); }
      // the base fights when it's there
      if (sc.fort) { const x = sc.fortSide === 'A' ? -7.5 : 7.2; E.draw(mdl('dome' + (sc.fortSide === 'A' ? f.pid : f.def), () => dome(E.pcol(sc.fortSide === 'A' ? f.pid : f.def))), M.mul(M.T(x, ground.h(x, 0), 0), M.S(1.4)), null, { hit: sc.fortHit && T - sc.fortHit < 0.3 ? [0.4, 0.2, 0.1] : null }); for (const z of [-3.5, 3.5]) E.draw(mdl('ttower', turretTower), M.mul(M.T(x + (sc.fortSide === 'A' ? 2 : -2), ground.h(x, z), z), M.Ry(sc.fortSide === 'A' ? Math.PI / 2 : -Math.PI / 2))); }
      // troopers
      for (const s of sc.tr) { if (s.dead && T - s.dead > 1.2) continue; const fall = s.dead ? clamp((T - s.dead) / 0.4, 0, 1) : 0; const x = s.P[0] + (T > 1 ? Math.min(1.2, (T - 1) * 0.15) : 0), y = ground.h(x, s.P[2]); E.draw(mdl('trooper' + f.pid, () => trooper(E.pcol(f.pid))), M.mul(M.T(x, y, s.P[2]), M.mul(M.Ry(Math.PI / 2), M.mul(M.Rx(-fall * 1.4), M.S(1.4)))), null, { anim: [t * 0.3 + s.ph, 0, 0, 0.4] }); }
      // the foes
      for (const x of sc.foes) {
        if (x.dead && T - x.dead > 1.5) continue; const fall = x.dead ? clamp((T - x.dead) / 0.5, 0, 1) : 0;
        const adv = T > 1 ? Math.min(2.4, (T - 1) * 0.35) : 0, lun = x.lunge && T - x.lunge < 0.5 ? Math.sin((T - x.lunge) / 0.5 * Math.PI) * 0.6 : 0;
        const px = x.P[0] - adv - lun, py = ground.h(px, x.P[2]);
        if (sc.inv) { E.draw(mdl('trooper' + f.def, () => trooper(E.pcol(f.def))), M.mul(M.T(px + adv + lun, py, x.P[2]), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rx(-fall * 1.4), M.S(1.4)))), null, { anim: [t * 0.3 + x.ph, 0, 0, 0.4] }); continue; }
        E.draw(mdl(x.big ? 'warrior' : 'crawler', x.big ? warrior : crawler), M.mul(M.T(px, py - fall * 0.3, x.P[2]), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rz(fall * 2.6), M.S((x.big ? 1.3 : 1.2) * (1 - fall * 0.3))))), null, { anim: [t + x.ph, x.dead ? 0 : 0.05, 0.02, x.big ? 0.9 : 0.55], anim2: [0, 0.6, 0.1, 0.02] });
      }
      if (sc.hive) { const hp = sc.hiveHp, dead = hp <= 0; const hy = ground.h(8.6, 0); E.draw(mdl('mother', mother), M.mul(M.T(8.6, hy - (dead ? 0.8 : 0), 0), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rz(dead ? 0.6 : 0), M.S(1.3)))), dead ? [0.5, 0.4, 0.5, 1] : null, { anim: [t, 0.02, 0.06, 1.3], anim2: [0, 0.8, 0.15, 0.05], hit: sc.hiveHit && T - sc.hiveHit < 0.3 ? [0.6, 0.2, 0.3] : null }); if (!dead) E.sprite([8.6, hy + 2.2, 0], 2.4, [1, 0.25, 0.8], 0.25); }
      // air support: gunships strafing
      if (sc.strafe != null) { const k = (T - sc.strafe) / 2.2; if (k >= 0 && k <= 1) for (let i = 0; i < 3; i++) { const z = -2 + i * 2, x = lerp(-16, 16, k) - i * 1.2, P = [x, 4 + i * 0.4, z]; E.draw(mdl('egun' + f.pid, () => K.escortModel('gun', E.pcol(f.pid))), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(Math.PI / 2), M.S(2.2)))); E.sprite([x - 0.8, P[1], z], 0.4, [0.4, 0.8, 1], 0.9); if (Math.random() < 0.5 && x > 0) bolts.push({ A: P, B: [x + 2.5, ground.h(x + 2.5, z), z + (Math.random() - 0.5) * 2], t0: T, dur: 0.15, col: [1, 0.8, 0.4], g: true }); } }
      drawFx();
    }
    function drawFx() {
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i], k = (T - b.t0) / b.dur; if (k < 0) continue; if (k > 1) { if (!b.done) { b.done = true; if (b.tgt) { b.tgt.hitT = T; for (let j = 0; j < 5; j++) parts.push({ P: b.B.slice(), V: [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2], life: 0, max: 0.3, size: 0.18, col: [1, 0.8, 0.5] }); } } bolts.splice(i, 1); continue; }
        const P = lerp3(b.A, b.B, k), P2 = lerp3(b.A, b.B, Math.max(0, k - (b.g ? 0.25 : 0.12)));
        for (let j = 0; j < 4; j++) E.sprite(lerp3(P2, P, j / 3), b.g ? 0.07 : 0.16, b.col, 0.9);
        if (b.fighter) E.sprite(P, 0.3, [1, 1, 1], 0.6);
      }
      for (const q of parts) { const k = q.life / q.max; E.sprite(q.P, q.size * (1 + k), q.col, 1 - k); }
      E.flushSprites();
      for (const q of deb) E.draw(mdl('chunk', () => { const b = Builder(); b.mat = 1; b.box(0, 0, 0, 1, 0.6, 0.8, [1, 1, 1]); return b.data; }), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.mul(M.Rx(q.R[0]), M.mul(M.Ry(q.R[1]), M.S(q.s)))), [q.col[0], q.col[1], q.col[2], 1]);
    }
    function render2D() {
      const W = E.vw, H = E.vh, dpr = E.dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      if (flash > 0.02) { ctx.fillStyle = `rgba(255,230,190,${Math.min(0.5, flash * 0.5)})`; ctx.fillRect(0, 0, W, H); }
      // title plate
      const k = clamp(T / 0.5, 0, 1), phone = W < 560;
      ctx.globalAlpha = k * clamp((TOTAL - T) / 0.5, 0, 1); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = `800 ${phone ? 20 : 28}px ${E.FONT}`; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(title.toUpperCase(), W / 2 + 2, (phone ? 54 : 18) + 2); ctx.fillStyle = '#fff'; ctx.fillText(title.toUpperCase(), W / 2, phone ? 54 : 18);
      ctx.font = `600 ${phone ? 12 : 15}px ${E.FONT}`; ctx.fillStyle = '#cfe2ff'; ctx.fillText(sub, W / 2, (phone ? 54 : 18) + (phone ? 26 : 34));
      // the round counter and the sides' numbers
      const rounds = f.rounds.length, done = script.filter((e, i) => i < si && (e.ev === 'volley' || e.ev === 'gvolley')).length;
      ctx.font = `700 ${phone ? 11 : 13}px ${E.FONT}`; ctx.fillStyle = '#9fb6d8'; ctx.fillText(rounds ? `Round ${Math.max(1, done)} of ${rounds}` : '', W / 2, (phone ? 54 : 18) + (phone ? 44 : 56));
      ctx.globalAlpha = 1;
      const sideBox = (x, align, name, col, n, max) => { ctx.textAlign = align; ctx.font = `800 ${phone ? 13 : 16}px ${E.FONT}`; ctx.fillStyle = col; ctx.fillText(name, x, H - (phone ? 150 : 74)); ctx.font = `700 ${phone ? 12 : 14}px ${E.FONT}`; ctx.fillStyle = '#e8f0ff'; ctx.fillText(n, x, H - (phone ? 130 : 52)); const bw = phone ? 110 : 180, bx = align === 'left' ? x : x - bw; ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(bx, H - (phone ? 112 : 30), bw, 7); ctx.fillStyle = col; ctx.fillRect(bx, H - (phone ? 112 : 30), bw * clamp(max, 0, 1), 7); };
      const P = vis.players;
      if (scene.kind === 'space') {
        const live = S => S.filter(u => u && !u.dead && !(u.dieAt && T >= u.dieAt)).length, all = S => S.filter(Boolean).length;
        const L = f.kind === 'swarm' ? units.D : units.A, R = f.kind === 'swarm' ? units.A : units.D;
        const ln = f.kind === 'swarm' ? P[f.pid].short : P[f.pid].short, rn = f.kind === 'swarm' ? 'The Swarm' : P[f.def].short;
        sideBox(16, 'left', ln, f.kind === 'swarm' ? E.pcol(f.pid) : E.pcol(f.pid), `${live(L)} of ${all(L)} ships`, live(L) / Math.max(1, all(L)));
        sideBox(W - 16, 'right', rn, f.kind === 'swarm' ? '#d6ff7a' : E.pcol(f.def), `${live(R)} of ${all(R)} ${f.kind === 'swarm' ? 'bugs' : 'ships'}`, live(R) / Math.max(1, all(R)));
      } else {
        const sc = scene, tl = sc.tr.filter(s => s.alive).length / 3, ta = sc.tr.length / 3, fl = sc.foes.filter(x => x.alive).length;
        sideBox(16, 'left', P[f.pid].short, E.pcol(f.pid), `${Math.ceil(tl)} of ${ta} compan${ta === 1 ? 'y' : 'ies'}${sc.air ? ' · air ' + sc.air : ''}`, tl / Math.max(1, ta));
        if (sc.inv) sideBox(W - 16, 'right', P[f.def].short, E.pcol(f.def), `${Math.ceil(fl / 3)} of ${sc.foes.length / 3} companies${sc.fort ? ' · base' : ''}`, fl / Math.max(1, sc.foes.length));
        else sideBox(W - 16, 'right', 'The Swarm', '#ff7ae0', f.before.bugs == null ? 'bugs: ?' : `${fl} bugs${sc.hive ? (sc.hiveHp > 0 ? ' · hive mother' : ' · mother dead') : ''}`, fl / Math.max(1, sc.foes.length));
      }
      for (let i = labels.length - 1; i >= 0; i--) { const l = labels[i], kk = (T - l.t0) / 1.6; if (kk > 1) { labels.splice(i, 1); continue; } const p = E.project(l.P); if (!p) continue; ctx.globalAlpha = 1 - kk; ctx.textAlign = 'center'; ctx.font = `800 14px ${E.FONT}`; ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], p[1] - 30 - kk * 20); ctx.globalAlpha = 1; }
      if (result) {
        const a = clamp((T - script[script.length - 1].at) / 0.4, 0, 1) * clamp((TOTAL - T) / 0.4, 0, 1); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const y = H * 0.44; ctx.fillStyle = 'rgba(4,8,18,.78)'; ctx.fillRect(0, y - (phone ? 42 : 54), W, phone ? 84 : 108);
        ctx.font = `900 ${phone ? 26 : 42}px ${E.FONT}`; ctx.fillStyle = result.good ? '#8dffb0' : '#ff8a7a'; ctx.fillText(result.big, W / 2, y - (phone ? 10 : 14));
        ctx.font = `600 ${phone ? 13 : 16}px ${E.FONT}`; ctx.fillStyle = '#e8f0ff'; ctx.fillText(result.line, W / 2, y + (phone ? 20 : 28)); ctx.globalAlpha = 1;
      }
    }
    return {
      start, stop, on: () => on, frame, resize: () => {},
      drag: (dx, dy) => { camUser = 2; camA -= dx * 0.006; camPitch = clamp(camPitch + dy * 0.004, -0.25, 0.9); },
      zoom: k => { camUser = 2; camZ = clamp(camZ * k, 0.45, 2.2); },
      home: () => { camUser = 0; camZ = 1; camPitch = 0; camA = 0; },
      _debug: () => ({ T, TOTAL, si, n: script.length, kind: scene && scene.kind })
    };
  }
  root.LFArena = { create, motherModel: mother };
})(window);
