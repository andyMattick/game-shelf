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
  // an armoured trooper: plated legs that march, chest plate and shoulder pads in his house colour, a backpack with a
  // glowing thruster, a helmet with a lit visor, a heavy rifle (its muzzle at local [0.03, 0.5, 0.46])
  function trooper(col) {
    const b = Builder(), tr = hex(col), armour = mix(tr, rgb(150, 158, 152), 0.5), dark = rgb(36, 40, 40), plate = shade(tr, 0.95);
    b.anim = 1; b.mat = 1;
    for (const sd of [-1, 1]) { b.seg([sd * 0.07, 0.38, 0], [sd * 0.08, 0.19, sd * 0.03], 0.058, 0.05, armour, 6); b.ball(sd * 0.08, 0.19, sd * 0.03 + 0.02, 0.045, plate, 6, 4); b.seg([sd * 0.08, 0.19, sd * 0.03], [sd * 0.08, 0.02, 0], 0.048, 0.055, dark, 6); b.box(sd * 0.08, 0.02, 0.03, 0.08, 0.05, 0.14, dark); }
    b.anim = 0;
    b.egg(0, 0.5, 0, 0.14, 0.17, 0.1, armour, 9, 5); b.box(0, 0.55, 0.06, 0.21, 0.17, 0.06, plate, shade(plate, 1.2)); b.box(0, 0.4, 0.02, 0.2, 0.05, 0.13, dark);
    b.box(0, 0.57, -0.11, 0.19, 0.24, 0.1, dark); b.mat = 2; b.box(0, 0.47, -0.165, 0.11, 0.035, 0.012, C.engine); b.mat = 1;
    for (const sd of [-1, 1]) b.dome(sd * 0.16, 0.64, 0, 0.085, 0.065, 0.1, tr, 8, 3);
    b.ball(0, 0.77, 0.01, 0.092, armour, 9, 6); b.box(0, 0.84, -0.01, 0.03, 0.03, 0.15, tr);
    b.mat = 2; b.box(0, 0.765, 0.085, 0.12, 0.035, 0.02, rgb(120, 230, 255)); b.mat = 1;
    b.seg([0.15, 0.62, 0], [0.12, 0.49, 0.12], 0.036, 0.034, armour, 5); b.seg([-0.15, 0.62, 0], [-0.07, 0.5, 0.16], 0.036, 0.034, armour, 5);
    b.box(0.03, 0.5, 0.22, 0.055, 0.07, 0.44, dark); b.box(0.03, 0.44, 0.16, 0.04, 0.08, 0.06, dark); b.box(0.03, 0.54, 0.12, 0.03, 0.03, 0.1, rgb(60, 66, 70));
    b.mat = 2; b.box(0.03, 0.5, 0.445, 0.025, 0.025, 0.01, rgb(255, 200, 120)); b.mat = 0;
    return b.data;
  }
  // a drop pod: an armoured capsule with fins, a house-colour band and a lit hatch
  function pod(col) {
    const b = Builder(), tr = hex(col); b.mat = 1;
    b.cyl(0, 0, 0, 0.3, 0.85, 10, C.hull2, 0.27); b.cyl(0, 0.85, 0, 0.27, 0.32, 10, C.hull, 0.05);
    b.mat = 0; b.cyl(0, 0.5, 0, 0.312, 0.14, 10, tr, 0.305, false);
    b.mat = 1; for (let i = 0; i < 4; i++) { b.push(M.Ry(i * TAU / 4 + 0.4)); b.box(0.34, 0.22, 0, 0.08, 0.44, 0.05, C.hull2); b.pop(); }
    b.mat = 2; b.box(0, 0.32, 0.29, 0.16, 0.2, 0.02, C.warm); b.mat = 0;
    return b.data;
  }
  // a tunnel mouth the brood pours out of: a ringed mound of chitin, bone teeth round the rim, a glowing throat
  function tunnel() {
    const b = Builder(); b.mat = 0;
    b.cyl(0, -0.05, 0, 1.25, 0.42, 14, mix(C.chit, C.flesh, 0.35), 0.8, false); b.cyl(0, 0.36, 0, 0.8, 0.02, 14, rgb(14, 4, 16), 0.8, rgb(14, 4, 16));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.spike([Math.cos(a) * 0.85, 0.34, Math.sin(a) * 0.85], [Math.cos(a) * 0.55, 0.85 + hash2(i, 4) * 0.3, Math.sin(a) * 0.55], 0.07, C.bone); }
    b.mat = 2; b.anim = 6; b.ball(0, 0.36, 0, 0.42, rgb(255, 60, 200), 9, 3, Math.PI / 2); b.anim = 0; b.mat = 0;
    return b.data;
  }
  // from Breach Line: a membrane wing that beats (anim 4), carapace plates with glowing seams, mandibles that clack
  function wing(b, root, sd, L, W, sweep, lift, col, vein) {
    const n = 9, P = (u, v) => [root[0] + sd * u * L, root[1] + lift * u + Math.sin(u * Math.PI) * 0.02, root[2] - sweep * u + v], out = [];
    for (let i = 0; i <= n; i++) { const u = i / n; out.push(P(u, 0.12 * W * Math.sin(u * Math.PI) - (u > 0.85 ? (u - 0.85) * W * 1.6 : 0))); }
    for (let i = n; i >= 0; i--) { const u = i / n; out.push(P(u, -W * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5 + 0.0001), 0.8) * (1 - 0.35 * u))); }
    const c0 = P(0.18, -W * 0.25), edge = shade(col, 0.6), sv = b.anim; b.anim = 4;
    for (let i = 0; i < out.length - 1; i++) b.tri(c0, out[i], out[i + 1], col, edge, edge);
    b.mat = 2; for (const k of [3, 6, n, n + 4, n + 7]) b.seg(c0, out[Math.min(out.length - 1, k)], 0.006 * L, 0.002, vein, 3);
    b.mat = 0; b.anim = sv;
  }
  function plates(b, n, o) {
    const sm = b.mat;
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5, z = lerp(o.z0, o.z1, u), bulge = 1 - Math.pow(Math.abs(u - 0.5) * 1.6, 2) * 0.45; b.mat = 1; b.dome(0, o.y, z, o.sx * bulge, o.sy * bulge, o.sz, i % 2 ? o.col : shade(o.col, 1.15), 10, 4); if (o.seam && i) { b.mat = 2; b.seg([-o.sx * bulge * 0.92, o.y + 0.005, z + o.sz * 0.55], [o.sx * bulge * 0.92, o.y + 0.005, z + o.sz * 0.55], o.sy * 0.06, o.sy * 0.06, o.seam, 4); } }
    b.mat = sm;
  }
  const ACID = rgb(150, 255, 80);
  function spitter() { // tall, a glowing acid sac on its back, a long neck ending in a spitting nozzle
    const b = Builder(); legRow(b, 3, { rx: 0.12, y: 0.4, len: 0.42, w: 0.04, col: rgb(52, 64, 36), z0: 0.15, z1: -0.2 });
    b.mat = 1; b.egg(0, 0.42, -0.02, 0.17, 0.15, 0.24, rgb(64, 80, 42), 10, 6); plates(b, 3, { y: 0.46, z0: -0.1, z1: 0.15, sx: 0.16, sy: 0.08, sz: 0.1, col: rgb(74, 92, 48), seam: ACID });
    b.mat = 2; b.anim = 6; b.egg(0, 0.6, -0.3, 0.2, 0.2, 0.24, ACID, 12, 7); b.anim = 0; b.mat = 0;
    b.anim = 5; b.seg([0, 0.5, 0.15], [0, 0.82, 0.3], 0.08, 0.07, rgb(70, 88, 46), 7); b.seg([0, 0.82, 0.3], [0, 1.02, 0.42], 0.07, 0.06, rgb(78, 96, 52), 7); b.anim = 0;
    b.mat = 1; b.egg(0, 1.05, 0.46, 0.09, 0.085, 0.12, C.chit2, 9, 5); b.mat = 2; b.ball(0, 1.0, 0.62, 0.045, ACID, 7, 4); b.mat = 0;
    eyes(b, 0.05, 1.09, 0.53, 0.022);
    return b.data;
  }
  function dart() { // a winged dart: needle body, four beating wings, a long stinger
    const b = Builder(), y = 0;
    b.mat = 1; b.egg(0, y, 0.12, 0.08, 0.075, 0.13, rgb(120, 96, 168), 9, 5); b.egg(0, y + 0.01, 0.3, 0.065, 0.06, 0.07, C.chit2, 8, 5); b.mat = 0;
    b.anim = 5; for (let i = 0; i < 4; i++) b.egg(0, y - 0.01 - i * 0.012, -0.06 - i * 0.12, 0.075 - i * 0.012, 0.065 - i * 0.01, 0.08, i % 2 ? rgb(130, 104, 180) : rgb(96, 70, 140), 8, 5);
    b.seg([0, y - 0.05, -0.5], [0, y - 0.1, -0.78], 0.025, 0.002, C.bone, 5); b.anim = 0;
    jaws(b, 0.35, y - 0.01, 0.07, C.bone); eyes(b, 0.04, y + 0.03, 0.33, 0.026);
    for (const sd of [-1, 1]) { wing(b, [sd * 0.05, y + 0.06, 0.22], sd, 0.6, 0.22, 0.12, 0.1, rgb(190, 214, 255), rgb(150, 200, 255)); wing(b, [sd * 0.05, y + 0.05, 0.06], sd, 0.46, 0.17, 0.2, 0.06, rgb(160, 186, 240), rgb(150, 200, 255)); }
    return b.data;
  }
  function hiveTower() { const b = Builder(); b.mat = 0; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.spike([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [Math.cos(a) * 0.12, 2.2 + hash2(i, 2), Math.sin(a) * 0.12], 0.25, mix(C.chit, C.flesh, hash2(i, 5))); } b.anim = 6; b.mat = 2; for (let i = 0; i < 6; i++) b.ball(Math.cos(i * 2.1) * 0.25, 0.4 + i * 0.3, Math.sin(i * 2.1) * 0.25, 0.1, C.vein, 6, 4); b.anim = 0; return b.data; }
  function rock(col) { const b = Builder(); b.mat = 0; b.egg(0, 0.15, 0, 0.4, 0.3, 0.35, col, 6, 4); b.egg(0.3, 0.1, 0.1, 0.22, 0.18, 0.2, shade(col, 0.85), 5, 3); return b.data; }
  function turretTower() { const b = Builder(); b.mat = 1; b.cyl(0, 0, 0, 0.22, 0.5, 8, C.hull2, 0.18); K.turret(b, 0, 0.5, 0, 0.3, C.hull); b.mat = 2; b.box(0, 0.42, 0.18, 0.12, 0.04, 0.02, C.warm); return b.data; }
  function dome(col) { const b = Builder(); b.mat = 1; b.cyl(0, 0, 0, 1.3, 0.15, 16, C.hull2, 1.25); b.mat = 0; b.dome(0, 0.15, 0, 1.0, 0.8, 1.0, mix(hex(col), rgb(220, 230, 240), 0.5), 14, 6); b.mat = 2; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.cos(a) * 0.98, 0.35, Math.sin(a) * 0.98, 0.15, 0.06, 0.15, C.warm); } b.mat = 1; b.seg([0, 0.95, 0], [0, 1.7, 0], 0.03, 0.02, C.hull2, 5); b.mat = 2; b.ball(0, 1.72, 0, 0.06, C.red, 5, 3); return b.data; }
  const GROUND = { rock: [rgb(96, 88, 80), rgb(140, 128, 112)], ice: [rgb(170, 196, 220), rgb(232, 240, 250)], jungle: [rgb(40, 90, 40), rgb(90, 130, 50)], desert: [rgb(186, 130, 70), rgb(226, 182, 112)], ocean: [rgb(80, 110, 90), rgb(150, 150, 110)], lava: [rgb(40, 28, 26), rgb(80, 52, 44)], gas: [rgb(150, 120, 90), rgb(200, 170, 130)] };
  const SKY = { rock: [[0.16, 0.14, 0.16], [0.5, 0.42, 0.38]], ice: [[0.1, 0.16, 0.3], [0.55, 0.7, 0.85]], jungle: [[0.08, 0.18, 0.3], [0.45, 0.65, 0.7]], desert: [[0.25, 0.14, 0.1], [0.85, 0.6, 0.4]], ocean: [[0.06, 0.14, 0.3], [0.4, 0.6, 0.8]], lava: [[0.12, 0.03, 0.03], [0.6, 0.18, 0.06]], gas: [[0.2, 0.14, 0.1], [0.75, 0.55, 0.38]] };
  // craters scattered over the field (none where the lines stand)
  function craters(seed) { const out = []; for (let i = 0; i < 16; i++) { const x = -21 + hash2(i, seed + 1) * 42, z = -21 + hash2(seed + 2, i) * 42, r = 0.9 + hash2(i, seed + 7) * 2.4; if (x > -9 && x < 10 && Math.abs(z) < 7) continue; out.push([x, z, r]); } out.push([-8.5 + (seed % 3), 6.5, 1.2], [6, -6.8, 1.5], [0.5, 7.2, 0.9]); return out; }
  function terrain(kind, seed) {
    // smooth-shaded ground: vertex normals from the height field, craters with raised rims, colour by kind, the Swarm's
    // creep (dark purple with glowing veins) spreading from the hive's side
    // the grid is fine where the lines fight and stretches out to hills 60 units away (no edge from any camera angle)
    const b = Builder(), [c0, c1] = GROUND[kind] || GROUND.rock, N = 84, CR = craters(seed), gx = i => { const u = i / N * 2 - 1; return 13 * u + 47 * u * u * u; };
    const crater = (x, z) => { let d0 = 0; for (const [cx, cz, r] of CR) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1) d0 += -0.55 * r * (1 - d * d) * 0.6; d0 += 0.22 * r * Math.exp(-Math.pow((d - 1) / 0.2, 2)); } return d0; };
    const h = (x, z) => (fbm(x * 0.12 + seed, z * 0.12) - 0.5) * 1.6 + Math.max(0, -z - 9) * 0.13 + Math.max(0, -z - 30) * 0.25 - Math.min(1.5, Math.max(0, z - 8) * 0.08) + Math.max(0, x - 6) * 0.12 + Math.max(0, -x - 12) * 0.2 + crater(x, z);
    const nrm = (x, z) => { const e = 0.2; return K.norm([h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)]); };
    const col = (x, z) => { const f = fbm(x * 0.3 + 7, z * 0.3 + seed); let c = mix(c0, c1, clamp(f * 1.4 - 0.2, 0, 1)); const cd = crater(x, z); c = shade(c, clamp(1 + cd * 0.5, 0.55, 1.25)); const creep = clamp((x - 1) / 7, 0, 1) * clamp(fbm(x * 0.4, z * 0.4 + 3) * 2 - 0.35, 0, 1); return mix(c, rgb(64, 16, 58), creep * 0.85); };
    const G = []; for (let i = 0; i <= N; i++) for (let k = 0; k <= N; k++) { const x = gx(i), z = gx(k), n = nrm(x, z), c = col(x, z); G.push([x, h(x, z), z, n[0], n[1], n[2], c[0], c[1], c[2], 0]); }
    // per-vertex colour and normal: the ground shades smoothly, no checkerboard
    const V = (i, k) => { for (const v of G[i * (N + 1) + k]) b.data.push(v); };
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { V(i, k + 1); V(i + 1, k + 1); V(i + 1, k); V(i, k + 1); V(i + 1, k); V(i, k); }
    // the creep's glowing veins
    b.mat = 2; b.anim = 6; for (let i = 0; i < 26; i++) { const x = 3.5 + hash2(i, 31) * 14, z = (hash2(i, 37) - 0.5) * 20, r = 0.12 + hash2(i, 43) * 0.22; b.dome(x, h(x, z) - 0.02, z, r, r * 0.6, r, rgb(240, 70, 200), 7, 2); } b.anim = 0; b.mat = 0;
    return { data: b.data, h, CR };
  }
  // the sky of a world: a dome from the horizon haze to the zenith, and a ring of hazy mountains on the horizon
  function skyData(sk, ground) {
    const V = [], I = [], NA = 40, NR = 16, R = 90, hz = sk[1], zn = sk[0];
    for (let i = 0; i <= NR; i++) for (let k = 0; k <= NA; k++) { const e = -0.15 + i / NR * 1.15, a = k / NA * TAU, y = Math.sin(Math.min(1, e) * Math.PI / 2), c = e < 0 ? shade(hz, 0.9) : mix(mix(shade(hz, 1.15), hz, smoothE(e * 6)), zn, Math.pow(Math.max(0, e), 0.55)); V.push(Math.cos(a) * Math.cos(Math.min(1, e) * Math.PI / 2) * R, y * R, Math.sin(a) * Math.cos(Math.min(1, e) * Math.PI / 2) * R, c[0], c[1], c[2], 1); }
    for (let i = 0; i < NR; i++) for (let k = 0; k < NA; k++) { const a = i * (NA + 1) + k, b2 = a + 1, c = a + NA + 1, d = c + 1; I.push(a, c, b2, b2, c, d); }
    const MV = [], MI = [], N = 96, RM = 52, far = mix(hz, ground, 0.35), near = mix(hz, ground, 0.6);
    for (let k = 0; k <= N; k++) { const a = k / N * TAU, ht = 3 + fbm(k * 0.25, 3.1) * 9 + Math.pow(hash2(k, 5), 3) * 4, c = mix(far, hz, 0.25); MV.push(Math.cos(a) * RM, -3, Math.sin(a) * RM, near[0], near[1], near[2], 1, Math.cos(a) * RM, ht, Math.sin(a) * RM, c[0], c[1], c[2], 1); }
    for (let k = 0; k < N; k++) { const a = k * 2; MI.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    return { sky: [V, I], mtn: [MV, MI] };
  }
  const smoothE = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  function create(E) {
    const gl = E.gl, ctx = E.ctx;
    const mdl = (k, fn) => E.model('ar:' + k, fn);
    let on = false, f = null, vis = null, viewer = null, T = 0, script = [], si = 0, units = { A: [], D: [] }, scene = null, bolts = [], parts = [], deb = [], flash = 0, camA = 0, camUser = 0, camZ = 1, camPitch = 0, result = null, title = '', sub = '', TOTAL = 0, ground = null;
    const speed = () => E.speedK();
    const P3 = (x, y, z) => [x, y, z];
    // ----- building the scene from the fx -----
    function start(fx, v, view) {
      f = fx; vis = v; viewer = view; T = 0; si = 0; bolts = []; parts = []; deb = []; marks = []; flares = []; fighters = []; flash = 0; camA = 0; camUser = 0; camZ = 1; camPitch = 0; result = null; ground = null;
      on = true;
      if (f.kind === 'space' || f.kind === 'swarm') buildSpace(); else buildGround();
      E.hooks.seq && E.hooks.seq({ stage: 'arena', kind: f.kind, pid: f.pid, seq: f.seq, busy: true });
    }
    function stop() { if (!on) return; on = false; E.hooks.arenaDone && E.hooks.arenaDone(f); }
    const SP = { station: 1.0, des: 0.5, car: 0.55, gun: 0.38, pik: 0.42, trp: 0.42, min: 0.38, frt: 0.45, sct: 0.32, dgun: 0.5, dplat: 0.75, bug: 0.55 };
    const ESC = 3.3, STS = 2.4, TS = 2.0;   // escorts, stations and troopers are drawn this much bigger than their models
    let fighters = [], marks = [], flares = [], skyM = null, mtnM = null;
    const freeV = m => { if (m) { gl.deleteBuffer(m.vb); if (m.ib) gl.deleteBuffer(m.ib); } };
    function buildSpace() {
      const sw = f.kind === 'swarm';
      units.A = place(f.A, sw ? 1 : -1); units.D = place(f.D, sw ? -1 : 1);
      const S = E.sys ? E.sys(f.sys) : null;
      const pl = f.what && f.what.planet != null ? f.what.planet : null;
      scene = { kind: 'space', star: S ? S.col : [1, 0.9, 0.7], planet: pl != null ? pl : (S ? S.planets.find(id => vis.map.planets[id].kind !== 'port' && vis.map.planets[id].kind !== 'core') : null) };
      const P = vis.players;
      title = sw ? '🦟 Swarm!' : '⚔ Space battle'; sub = sw ? `${P[f.pid].short} in ${vis.map.systems[f.sys].name}: ${f.strength} bugs on the wing` : `${P[f.pid].short} attacks ${P[f.def].short} in ${vis.map.systems[f.sys].name}`;
      // fighters: every carrier launches a flight (a station carries a few of its own); bugs have none
      fighters = [];
      for (const [side, list] of [['A', units.A], ['D', units.D]]) { let n = 0; for (const u of list) { if (!u || u.t === 'bug') continue; const k = u.t === 'car' ? 5 : u.t === 'station' ? 2 : 0; for (let i = 0; i < k && n < 16; i++, n++) fighters.push({ side, home: u, ph: hash2(n, side === 'A' ? 3 : 7) * TAU, sp: 0.5 + hash2(n, 9) * 0.5, pid: u.pid }); } }
      script = []; let at = 1.3;
      if (f.mines) { script.push({ at: 1.0, ev: 'mines' }); at += 0.6; }
      f.rounds.forEach((r, i) => { script.push({ at, ev: 'volley', i, r }); at += 2.3; });
      script.push({ at: at + 0.2, ev: 'result' }); TOTAL = at + 2.8;
    }
    function place(list, side) {
      // the station at the back, then rows of escorts, world guards above and below
      const out = []; const byKind = {}; list.forEach((u, i) => { (byKind[u.t] = byKind[u.t] || []).push(i); });
      const stations = list.map((u, i) => u.t === 'station' ? i : -1).filter(i => i >= 0);
      const rowOrder = ['des', 'car', 'gun', 'pik', 'dgun', 'dplat', 'trp', 'frt', 'min', 'sct', 'bug'];
      stations.forEach((i, k) => { out[i] = { t: 'station', P: [side * (7.6 + k * 1.6), 0.4 + (k % 2) * 1.4, (k - (stations.length - 1) / 2) * 4.8], hp: list[i].hp, max: list[i].hp, sid: list[i].sid, pid: list[i].pid, face: side > 0 ? -Math.PI / 2 : Math.PI / 2, ph: k }; });
      let row = 0, col = 0; const perRow = 6;
      for (const k of rowOrder) for (const i of byKind[k] || []) {
        const u = list[i]; const front = k === 'des' || k === 'car' || k === 'gun' || k === 'pik' || k === 'bug' || k === 'dgun' || k === 'dplat';
        const x = side * ((front ? 2.7 : 5.0) + row * 1.15 + (k === 'bug' ? -0.6 + hash2(i, 3) * 2.4 : 0)), z = (col - (perRow - 1) / 2) * 1.4 + (row % 2) * 0.6, y = (k === 'bug' ? (hash2(i, 9) - 0.5) * 3 : (hash2(i, 1) - 0.5) * 1.2) + (k === 'dplat' || k === 'dgun' ? 2.0 : 0);
        out[i] = { t: k, P: [x, y, z], hp: u.hp, max: u.hp, sid: u.sid, pl: u.pl, pid: u.pid, face: side > 0 ? -Math.PI / 2 : Math.PI / 2, ph: hash2(i, 7) * 6 };
        col++; if (col >= perRow) { col = 0; row++; }
      }
      return out;
    }
    function buildGround() {
      const inv = f.kind === 'invade', pl = vis.map.planets[f.pl], kind = pl.kind === 'port' ? 'rock' : pl.kind, b = f.before, seed = (f.pl * 3.1) % 10;
      ground = terrain(kind, seed);
      const P = vis.players, col = P[f.pid].color, sk = SKY[kind] || SKY.rock;
      freeV(skyM); freeV(mtnM); const sd = skyData(sk, (GROUND[kind] || GROUND.rock)[0]); skyM = E.vmesh(sd.sky[0], sd.sky[1]); mtnM = E.vmesh(sd.mtn[0], sd.mtn[1]);
      // troopers: 3 soldiers a company (at most 7 companies drawn), each company dropped by its pod when it lands
      const nA = Math.min(7, inv ? b.at : b.trp), dropIn = f.why === 'land' || inv, tr = [], pods = [];
      for (let c = 0; c < nA; c++) {
        const zc = (c - (nA - 1) / 2) * 1.9, land = dropIn ? 0.3 + c * 0.13 : -9;
        pods.push({ c, P: [-6.6 - (c % 2) * 0.9, 0, zc + 0.5], land });
        for (let s2 = 0; s2 < 3; s2++) tr.push({ c, P: [-5.0 + (s2 - 1) * 0.6 - (c % 2) * 0.9, 0, zc + (s2 - 1) * 0.42], alive: true, ph: hash2(c, s2) * 6, col, land: land + 0.18 + s2 * 0.06 });
      }
      const foes = [];
      if (inv) { const dc = P[f.def].color, nd = Math.min(7, b.dt); for (let c = 0; c < nd; c++) for (let s2 = 0; s2 < 3; s2++) foes.push({ c, P: [4.4 + (s2 - 1) * 0.6 + (c % 2) * 0.9, 0, (c - (nd - 1) / 2) * 1.9 + (s2 - 1) * 0.42], alive: true, ph: hash2(c, s2 + 3) * 6, col: dc, face: -Math.PI / 2 }); }
      else { const nb = b.bugs != null ? Math.min(26, b.bugs) : 12; for (let i = 0; i < nb; i++) { const k = i % 7 === 3 ? 'warrior' : i % 5 === 1 ? 'spitter' : i % 6 === 4 ? 'dart' : 'crawler'; foes.push({ i, k, big: k === 'warrior', P: [1.8 + hash2(i, 1) * 4.8, k === 'dart' ? 1.5 + hash2(i, 5) * 1.6 : 0, (hash2(i, 2) - 0.5) * 9.5], alive: true, ph: hash2(i, 3) * 6 }); } }
      const motes = []; for (let i = 0; i < 70; i++) motes.push([-20 + hash2(i, 11) * 40, 0.3 + hash2(i, 12) * 5, -14 + hash2(i, 13) * 28, hash2(i, 14)]);
      scene = { kind: 'ground', planet: kind, inv, tr, pods, foes, motes, dropIn, hive: !inv && (b.hive == null ? false : b.hive > 0), hiveHp: b.hive || 0, fort: b.fort > 0, fortSide: inv ? 'D' : 'A', air: b.air, sky: sk, fog: [sk[1][0] * 0.95, sk[1][1] * 0.95, sk[1][2] * 0.95, 0.017], strafes: [] };
      title = inv ? '🪖 Invasion' : f.why === 'land' ? '🪖 Landing' : f.why === 'round' ? '🪖 Holding the line' : '🪲 The bugs attack';
      sub = inv ? `${P[f.pid].short} storms ${P[f.def].short}'s ${pl.name}` : `${P[f.pid].short} on ${pl.name}: ${LF.ORDERS[f.order] || 'Hold'}${b.air ? ` · air support ${b.air}` : ''}`;
      script = []; let at = dropIn ? 1.9 : 1.4; f.rounds.forEach((r, i) => { script.push({ at, ev: 'gvolley', i, r }); at += 2.2; }); script.push({ at: at + 0.2, ev: 'result' }); TOTAL = at + 2.8;
    }
    // ----- events -----
    function fire(ev) {
      if (ev.ev === 'mines') { const st = units.A.find(u => u && u.t === 'station'); if (st) { for (let i = 0; i < 5; i++) setTimeout(() => boom([st.P[0] + (Math.random() - 0.5) * 3, st.P[1] + (Math.random() - 0.5) * 1.5, st.P[2] + (Math.random() - 0.5) * 3], 0.9, [1, 0.45, 0.2]), i * 90); E.snd('boom'); label('Minefield!', st.P, '#ff8a6a'); } return; }
      if (ev.ev === 'volley') { volley(units.A, units.D, ev.r.a, ev.i, false); volley(units.D, units.A, ev.r.d, ev.i, true); E.snd('laser'); return; }
      if (ev.ev === 'gvolley') { gvolley(ev.r, ev.i); return; }
      if (ev.ev === 'result') { result = resultText(); result.t0 = T; E.snd(result.good ? 'win2' : 'bad'); }
    }
    const HEAVY = { station: 1, des: 1, dplat: 1, dgun: 1, pik: 1 };
    function volley(S, O, rec, ri, isD) {
      const shooters = S.filter(u => u && u.hp > 0 && u.t !== 'trp' && u.t !== 'min' && u.t !== 'frt' && u.t !== 'sct');
      if (!shooters.length) return; let k = 0;
      const colOf = sh => sh.t === 'bug' ? [0.7, 1, 0.3] : hex(E.pcol(sh.pid >= 0 ? sh.pid : 0));
      for (const [idx, d] of rec.targets) {
        const tgt = O[idx]; if (!tgt) continue;
        marks.push({ u: tgt, t0: T, col: shooters[0].t === 'bug' ? '#c8ff6a' : E.pcol(shooters[0].pid >= 0 ? shooters[0].pid : 0) });
        for (let j = 0; j < d; j++) { const sh = shooters[(k++ + ri * 3) % shooters.length], mis = HEAVY[sh.t] && j % 2 === 0; bolts.push({ A: sh.P.slice(), B: tgt.P.slice(), t0: T + 0.05 + (k % 9) * 0.08 + (isD ? 0.14 : 0), dur: mis ? 0.95 : 0.35, col: colOf(sh), tgt, missile: mis, side: [(Math.random() - 0.5) * 4, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 4], fighter: sh.t === 'car' && j % 2 === 0 }); }
        tgt.hp -= d; tgt.dieAt = tgt.hp <= 0 ? T + 0.75 + (k % 5) * 0.05 : tgt.dieAt;
      }
      // misses fly wide; flak bursts round the incoming fire
      const miss = Math.max(0, Math.min(10, rec.shots - rec.hits - rec.block));
      for (let j = 0; j < miss; j++) { const sh = shooters[(k++) % shooters.length], tg = O.find(u => u && u.hp > -99) || O[0]; if (!tg) break; const B = [tg.P[0] + (hash2(j, ri) - 0.5) * 4, tg.P[1] + (hash2(ri, j) - 0.5) * 3, tg.P[2] + (hash2(j + 3, ri) - 0.5) * 4]; bolts.push({ A: sh.P.slice(), B, t0: T + 0.05 + j * 0.06, dur: 0.45, col: colOf(sh), miss: true }); }
      const front = O.find(u => u && u.t !== 'station') || O[0];
      if (front && !O.every(u => !u || u.t === 'bug')) for (let j = 0; j < 9; j++) parts.push({ P: [front.P[0] * 0.6 + (Math.random() - 0.5) * 3, front.P[1] + (Math.random() - 0.3) * 3, (Math.random() - 0.5) * 8], V: [0, 0, 0], life: -0.2 - j * 0.12, max: 0.35, size: 0.5, col: [1, 0.85, 0.55], flak: true });
      if (rec.block) { const st = O.find(u => u && u.t === 'station') || O[0]; if (st) { label(`🛡 ${rec.block} blocked`, st.P, '#9fe0ff'); flares.push({ u: st, t0: T + 0.3, big: true }); } }
      for (const u of O) if (u && u.t === 'station' && u.hp <= 0) for (const v of O) if (v && v.sid === u.sid && v !== u && v.hp > 0) { v.hp = 0; v.dieAt = (u.dieAt || T + 0.6) + 0.2 + Math.random() * 0.5; }
    }
    const SHIELDED = { station: 0.95 * STS, dplat: 1.1, des: 0.8, car: 0.8 };
    function muzzle(s) { const x = s.wx != null ? s.wx : s.P[0], y = s.wy != null ? s.wy : 0, sd = s.side || 1; return [x + sd * 0.46 * TS, y + 0.5 * TS, s.P[2] - sd * 0.03 * TS]; }
    function gvolley(r, ri) {
      const sc = scene, inv = sc.inv;
      const shooters = sc.tr.filter(s => s.alive), foes = sc.foes.filter(x => x.alive);
      const nKill = inv ? r.dLost * 3 : Math.min(foes.length, r.kill);
      const tgtList = foes.slice().sort((a, b) => a.P[0] - b.P[0]);
      for (let j = 0; j < Math.max(nKill, 4) + shooters.length; j++) { const sh = shooters[j % Math.max(1, shooters.length)]; const tg = tgtList[j % Math.max(1, tgtList.length)]; if (!sh || !tg) break; sh.fireT = T + j * 0.04; const fx2 = tg.wx != null ? tg.wx : tg.P[0]; bolts.push({ A: muzzle(sh), B: [fx2, (tg.P[1] || 0) + (tg.wy || 0) + 0.6, tg.P[2]], t0: T + j * 0.05, dur: 0.2, col: [1, 0.85, 0.5], g: true }); }
      for (let j = 0; j < nKill && j < tgtList.length; j++) { tgtList[j].alive = false; tgtList[j].dieAt = T + 0.3 + j * 0.05; }
      if (r.hiveDmg && sc.hive) { sc.hiveHp -= r.hiveDmg; sc.hiveHit = T; for (let j = 0; j < 8; j++) { const sh = shooters[j % Math.max(1, shooters.length)]; bolts.push({ A: sh ? muzzle(sh) : [-5, 1, (j - 4) * 0.6], B: [10.5 + Math.random(), 3 + Math.random() * 2, (Math.random() - 0.5) * 3], t0: T + 0.2 + j * 0.05, dur: 0.45, col: [1, 0.85, 0.5], g: true, blast: true }); } }
      if (sc.air) sc.strafes.push(T + 0.1);
      const lost = inv ? r.aLost : r.lost; const byC = {}; for (const s of shooters) (byC[s.c] = byC[s.c] || []).push(s);
      const cs = Object.keys(byC).map(Number).sort((a, b) => b - a);
      for (let j = 0; j < lost && j < cs.length; j++) for (const s of byC[cs[j]]) { s.alive = false; s.dieAt = T + 0.7 + Math.random() * 0.3; }
      for (const x of foes) if (x.alive) x.lunge = T + Math.random() * 0.3;
      if (inv) for (let j = 0; j < 8; j++) { const sh = foes[j % Math.max(1, foes.length)], tg = shooters[j % Math.max(1, shooters.length)]; if (!sh || !tg) break; sh.fireT = T + 0.15 + j * 0.05; bolts.push({ A: muzzle(sh), B: [tg.wx != null ? tg.wx : tg.P[0], (tg.wy || 0) + 0.9, tg.P[2]], t0: T + 0.15 + j * 0.06, dur: 0.22, col: hex(sh.col), g: true }); }
      else for (const x of foes) if (x.alive && x.k === 'spitter') { const tg = shooters[Math.floor(Math.random() * Math.max(1, shooters.length))]; if (tg) bolts.push({ A: [(x.wx || x.P[0]) - 0.6, (x.wy || 0) + 1.9, x.P[2]], B: [tg.wx != null ? tg.wx : tg.P[0], (tg.wy || 0) + 0.4, tg.P[2]], t0: T + 0.3 + Math.random() * 0.3, dur: 0.7, col: [0.6, 1, 0.25], g: true, arc: 2.2, acid: true }); }
      if (r.fortDmg) sc.fortHit = T;
      E.snd(inv ? 'laser' : 'rifles');
    }
    function resultText() {
      const P = vis.players;
      if (f.kind === 'ground') { const r = f.res; return { ico: r.cleared ? '✔' : f.after.trp > 0 ? '⛨' : '✖', big: r.cleared ? 'CLEARED' : f.after.trp > 0 ? 'HOLDING' : r.baseLost ? 'BASE LOST' : 'OVERRUN', line: `${r.killed} bugs killed${r.lostT ? ` · ${r.lostT} compan${r.lostT === 1 ? 'y' : 'ies'} lost` : ''}${r.hiveKilled ? ` · hive mother dead: +${r.bounty} ₵` : ''}`, good: r.cleared || f.after.trp > 0 }; }
      if (f.kind === 'invade') { const r = f.res; return { ico: r.won ? '⚑' : '✖', big: r.won ? 'WORLD TAKEN' : 'THROWN BACK', line: `${P[f.pid].short} lost ${r.aLost}, ${P[f.def].short} lost ${r.dLost}${r.captured ? ' · the base changes hands' : ''}`, good: r.won === (viewer === f.pid) }; }
      if (f.kind === 'swarm') return { ico: f.res.dead.length ? '✖' : '✔', big: f.res.dead.length ? 'STATION LOST' : 'SWARM BEATEN OFF', line: `${f.res.lost} ships lost`, good: !f.res.dead.length };
      const r = f.res, lost = r.lost || {}; return { ico: r.aDead || r.dDead.length ? '✸' : '⇄', big: r.aDead ? 'ATTACKER DESTROYED' : r.dDead.length ? 'STATION DESTROYED' : 'BOTH SIDES PULL BACK', line: `${P[f.pid].short} lost ${lost[f.pid] || 0} · ${P[f.def].short} lost ${lost[f.def] || 0}${r.loot ? ` · ${r.loot} ore looted` : ''}`, good: viewer === f.pid ? !r.aDead : viewer === f.def ? !r.dDead.length : true };
    }
    const labels = []; function label(text, P, col) { labels.push({ text, P: P.slice(), col, t0: T }); }
    function boom(P, s, col) { flash = Math.max(flash, 0.4 * s); parts.push({ P: P.slice(), V: [0, 0, 0], life: 0, max: 0.35, size: 2.2 * s, col: [1, 0.95, 0.8] }); for (let i = 0; i < 30 * s; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, v = (0.6 + Math.random() * 2) * s; parts.push({ P: P.slice(), V: [Math.cos(a) * v * Math.sqrt(1 - e * e), e * v, Math.sin(a) * v * Math.sqrt(1 - e * e)], life: 0, max: 0.5 + Math.random() * 0.8, size: (0.15 + Math.random() * 0.25) * s, col: Math.random() < 0.3 ? [1, 1, 0.8] : col }); } for (let i = 0; i < 6 * s; i++) parts.push({ P: [P[0] + (Math.random() - 0.5) * s, P[1] + (Math.random() - 0.5) * s, P[2] + (Math.random() - 0.5) * s], V: [(Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.3, (Math.random() - 0.5) * 0.4], life: -0.15, max: 1.6 + Math.random(), size: 0.5 * s + Math.random() * 0.4, col: [0.22, 0.2, 0.22], smoke: true }); }
    function chunks(P, n, col, big) { for (let i = 0; i < n; i++) deb.push({ P: P.slice(), V: [(Math.random() - 0.5) * 3, (Math.random() - 0.3) * 3, (Math.random() - 0.5) * 3], R: [Math.random() * 6, Math.random() * 6], W: [(Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5], life: 0, s: (big ? 0.08 : 0.04) + Math.random() * (big ? 0.18 : 0.08), col }); }
    // ----- the frame -----
    function frame(dt, held) {
      if (!on) return;
      if (!held) T += dt * (E.skipAll ? 30 : 1) / Math.max(0.05, speed());
      while (si < script.length && script[si].at <= T) fire(script[si++]);
      for (const side of [units.A, units.D]) for (const u of side) if (u && u.dieAt && T >= u.dieAt && !u.dead) { u.dead = true; boom(u.P, u.t === 'station' ? 3.2 : u.t === 'dplat' ? 1.6 : 1.0, u.t === 'bug' ? [0.7, 1, 0.3] : [1, 0.55, 0.2]); chunks(u.P, u.t === 'station' ? 22 : 7, u.t === 'bug' ? C.chit2 : C.hull, u.t === 'station'); E.snd(u.t === 'station' ? 'bigboom' : 'boom'); if (u.t === 'station') E.hooks.shake && E.hooks.shake(); }
      if (scene && scene.kind === 'ground') for (const x of scene.foes.concat(scene.tr)) if (!x.alive && x.dieAt && T >= x.dieAt && !x.dead) { x.dead = T; const at = [x.wx != null ? x.wx : x.P[0], (x.wy || 0) + 0.5, x.P[2]]; for (let i = 0; i < 12; i++) parts.push({ P: at.slice(), V: [(Math.random() - 0.5) * 2.5, Math.random() * 2.5, (Math.random() - 0.5) * 2.5], life: 0, max: 0.6, size: 0.16, col: x.col ? [1, 0.6, 0.3] : [0.6, 1, 0.3] }); }
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; if (q.life < 0) continue; for (let j = 0; j < 3; j++) { q.P[j] += q.V[j] * dt; q.V[j] *= q.smoke ? 0.99 : 0.96; } if (q.life > q.max) parts.splice(i, 1); }
      const sp2 = scene && scene.kind === 'space';
      for (let i = deb.length - 1; i >= 0; i--) { const q = deb[i]; q.life += dt; for (let j = 0; j < 3; j++) { q.P[j] += q.V[j] * dt; if (sp2) q.V[j] *= 0.995; } q.R[0] += q.W[0] * dt; q.R[1] += q.W[1] * dt; if (!sp2) { q.V[1] -= 6 * dt; if (q.P[1] < 0) { q.P[1] = 0; q.V = [0, 0, 0]; q.W = [0, 0]; } } if (q.life > (sp2 ? 12 : 5)) deb.splice(i, 1); }
      flash *= Math.pow(0.05, dt);
      if (T >= TOTAL) { stop(); return; }
      render();
    }
    function camera() {
      const k = clamp(T / 1.4, 0, 1), auto = camUser > 0 ? 0 : 1; camUser = Math.max(0, camUser - 0.016);
      const tall = E.vw < E.vh ? 2.2 : E.vw < E.vh * 1.4 ? 1.25 : 1;
      if (scene.kind === 'space') { camA += 0.0015 * auto; const tl = E.vw < E.vh, a = (tl ? -1.0 : -0.3) + camA + (1 - easeOut(k)) * 0.7, R = lerp(30, 22, easeOut(k)) * camZ * (tl ? 1.35 : tall), el = 0.3 + camPitch; return { e: [Math.sin(a) * R * Math.cos(el), Math.sin(el) * R + 0.6, Math.cos(a) * R * Math.cos(el)], c: [0, 0.8, 0] }; }
      camA += 0.0008 * auto; const a = -0.16 + camA + (1 - easeOut(k)) * 0.45, R = lerp(26, 19, easeOut(k)) * camZ * (E.vw < E.vh ? 1.55 : tall), el = (E.vw < E.vh ? 0.38 : 0.3) + camPitch; const cx = E.vw < E.vh ? 2.2 : 3.4; return { e: [cx + Math.sin(a) * R * Math.cos(el), Math.sin(el) * R + 1.6, Math.cos(a) * R * Math.cos(el)], c: [cx, 1.6, 0] };
    }
    function render() {
      const cm = camera(); E.setCam(cm.e, cm.c, 0.78);
      if (scene.kind === 'space') renderSpace(); else renderGround();
      render2D();
    }
    const KINDS = ['rock', 'ice', 'jungle', 'desert', 'ocean', 'lava', 'gas'];
    function unitMat(u, bob) { const s = u.t === 'station' ? STS : SP[u.t] * ESC; return M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.mul(M.Ry(u.face), M.S(s))); }
    function renderSpace() {
      const sky = 0.012; E.fog(null);
      gl.clearColor(sky, sky * 1.2, sky * 2, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      E.drawSky(); gl.enable(gl.DEPTH_TEST);
      const sun = [-34, 16, -48]; E.light(sun, scene.star, false);
      E.sprite(sun, 30, scene.star, 0.5); E.sprite(sun, 9, [1, 1, 1], 0.8);
      if (scene.planet != null && vis.map.planets[scene.planet]) {
        const pl = vis.map.planets[scene.planet], q = vis.pl[scene.planet], P = [8, -27, -34], sz = 18;
        E.drawSphere(E.PP, E.SPH, M.mul(M.T(P[0], P[1], P[2]), M.S(sz)), U => { gl.uniform3fv(U.uLP, sun); gl.uniform3fv(U.uLC, scene.star); gl.uniform1f(U.uKind, KINDS.indexOf(pl.kind)); gl.uniform1f(U.uSeed, (scene.planet * 7.31) % 13); gl.uniform1f(U.uInf, q && q.bugs != null ? clamp(q.bugs / 12, 0, 1) : 0); gl.uniform1f(U.uHive, 0); gl.uniform1f(U.uKnown, 1); gl.uniform3fv(U.uAtm, [0.4, 0.6, 1]); gl.uniform1f(U.uHit, 0); gl.uniform1f(U.uSpin, E.t * 0.02); });
        E.sprite(P, sz * 2.5, [0.3, 0.5, 0.9], 0.18);
      }
      gl.disable(gl.CULL_FACE);
      const t = E.t;
      for (const side of [units.A, units.D]) for (const u of side) {
        if (!u || u.dead) continue; const fade = u.dieAt && T > u.dieAt - 0.3 ? 0.6 : 1;
        const hit = u.hitT && T - u.hitT < 0.15 ? [0.6, 0.35, 0.12] : null; const bob = Math.sin(t * 1.3 + (u.ph || 0)) * 0.1;
        if (u.t === 'bug') { E.draw(mdl('dart', dart), M.mul(M.T(u.P[0] + Math.sin(t * 2 + u.ph) * 0.3, u.P[1] + bob * 2, u.P[2] + Math.cos(t * 1.6 + u.ph) * 0.3), M.mul(M.Ry(u.face), M.S(2.6))), null, { anim: [t * 1.5 + u.ph, 0, 0, 1], anim2: [0.7, 0.6, 0.15, 0] }); continue; }
        const m = u.t === 'dgun' ? M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.Ry(u.face)) : u.t === 'dplat' ? M.mul(M.T(u.P[0], u.P[1] + bob, u.P[2]), M.Ry(t * 0.3)) : unitMat(u, bob);
        if (u.t === 'station') E.draw(mdl('st' + u.pid, () => K.stationModel(E.pcol(u.pid))), m, [fade, fade, fade, 1], { hit });
        else if (u.t === 'dgun') E.draw(mdl('gunpod', () => { const b = Builder(); b.mat = 1; b.egg(0, 0, 0, 0.3, 0.2, 0.3, C.hull2, 8, 4); K.turret(b, 0, 0.12, 0, 0.3, C.hull); return b.data; }), m, null, { hit });
        else if (u.t === 'dplat') E.draw(mdl('plat', () => { const b = Builder(); b.mat = 1; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6, 0.14, 0.12, 0.38, C.hull); } b.cyl(0, -0.15, 0, 0.2, 0.3, 8, C.hull2); for (let i = 0; i < 3; i++) K.turret(b, Math.cos(i * 2.1) * 0.6, 0.06, Math.sin(i * 2.1) * 0.6, 0.18, C.hull2); return b.data; }), m, null, { hit });
        else E.draw(mdl('e' + u.t + u.pid, () => K.escortModel(u.t, E.pcol(u.pid))), m, [fade, fade, fade, 1], { hit });
        if (u.t !== 'dgun' && u.t !== 'dplat') { const tail = u.t === 'station' ? [0, 0, -1.15] : [0, 0, -0.35]; E.sprite(M.ap(m, tail), u.t === 'station' ? 1.0 : 0.35, [0.4, 0.8, 1], 0.9); }
        // hull breaches: fire and sparks on a damaged ship
        if (u.max > 0 && u.hp < u.max * 0.6) { const n = u.t === 'station' ? 3 : 1; for (let i = 0; i < n; i++) { const lp = u.t === 'station' ? [(hash2(i, u.ph) - 0.5) * 0.6, 0.15, (hash2(u.ph, i) - 0.5) * 1.6] : [0.05, 0.08, 0]; const W = M.ap(m, lp), fl = 0.6 + 0.4 * Math.sin(t * 17 + i * 3); E.sprite(W, (u.t === 'station' ? 0.9 : 0.4) * fl, [1, 0.5, 0.15], 0.9); E.sprite(W, (u.t === 'station' ? 0.4 : 0.2), [1, 0.9, 0.6], fl); if (Math.random() < 0.08) parts.push({ P: W.slice(), V: [(Math.random() - 0.5) * 0.4, 0.4, (Math.random() - 0.5) * 0.4], life: 0, max: 1.4, size: 0.5, col: [0.18, 0.17, 0.18], smoke: true }); } }
      }
      // fighters dogfighting between the lines
      const cen = L => { const a = L.filter(u => u && !u.dead); if (!a.length) return [0, 0, 0]; return [a.reduce((s2, u) => s2 + u.P[0], 0) / a.length, a.reduce((s2, u) => s2 + u.P[1], 0) / a.length, 0]; };
      const cA = cen(units.A), cD = cen(units.D);
      for (const fg of fighters) {
        if (fg.home.dead && !(fg.home.dieAt && T < fg.home.dieAt)) continue;
        const home = fg.home.P, en = fg.side === 'A' ? cD : cA, w = t * fg.sp + fg.ph, pos = q => { const u = 0.35 + 0.28 * Math.sin(q * 0.7); return [lerp(home[0], en[0], u) + Math.sin(q * 1.9) * 1.2, lerp(home[1], en[1], u) + Math.cos(q * 1.4) * 1.6 + 0.6, Math.sin(q * 1.1 + fg.ph) * 4.2]; };
        const P = pos(w), Q = pos(w + 0.03), d = sub3(Q, P);
        E.draw(mdl('egun' + fg.pid, () => K.escortModel('gun', E.pcol(fg.pid))), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(Math.atan2(d[0], d[2])), M.mul(M.Rx(-Math.atan2(d[1], Math.hypot(d[0], d[2]))), M.S(0.8)))));
        E.sprite(P, 0.22, [0.5, 0.85, 1], 0.9);
        if (T < TOTAL - 2.5 && T > 1 && Math.random() < 0.035) { const n2 = norm3(d); bolts.push({ A: P, B: [P[0] + n2[0] * 4, P[1] + n2[1] * 4, P[2] + n2[2] * 4], t0: T, dur: 0.25, col: hex(E.pcol(fg.pid)), miss: true, thin: true }); }
      }
      // shields flaring where hits land
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      for (let i = flares.length - 1; i >= 0; i--) { const fl = flares[i], k = (T - fl.t0) / (fl.big ? 0.8 : 0.45); if (k < 0) continue; if (k > 1 || fl.u.dead) { flares.splice(i, 1); continue; } const r = (SHIELDED[fl.u.t] || 0.8) * (fl.big ? 1.2 : 1.05) * (0.92 + 0.08 * k), a = (1 - k) * (1 - k) * (fl.big ? 0.45 : 0.25); E.draw(E.SPH_LO, M.mul(M.T(fl.u.P[0], fl.u.P[1], fl.u.P[2]), M.S(r)), [0.1 * a, 0.35 * a, 0.7 * a, 1], { hit: [0.05 * a, 0.18 * a, 0.35 * a] }); }
      gl.depthMask(true); gl.disable(gl.BLEND);
      drawFx();
    }
    const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    function renderGround() {
      const sc = scene, sk = sc.sky, t = E.t, gh = ground.h;
      gl.clearColor(sk[1][0], sk[1][1], sk[1][2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE);
      E.fog(null); gl.disable(gl.DEPTH_TEST); E.drawV(skyM, M.T(2, 0, 0), null); gl.enable(gl.DEPTH_TEST); E.drawV(mtnM, M.T(2, 0, 0), null);
      const sun = [-40, 30, -50]; E.light(sun, [1, 0.95, 0.85], true); E.fog(sc.fog);
      E.sprite(sun, 26, mix(sk[1], [1, 0.9, 0.7], 0.5), 0.55); E.sprite(sun, 5, [1, 1, 0.92], 0.95);
      // the battle station overhead, a dark shape in the haze
      E.draw(mdl('st' + f.pid, () => K.stationModel(E.pcol(f.pid))), M.mul(M.T(-22, 26, -30), M.mul(M.Ry(0.9), M.S(6))), [0.55, 0.58, 0.68, 1]);
      E.draw(mdl('ground' + f.pl, () => ground.data), M.id());
      // hive spires behind the brood, tunnel mouths it pours out of
      if (!sc.inv) {
        for (let i = 0; i < 7; i++) { const x = 9 + (i % 3) * 2.6 + hash2(i, 2) * 1.5, z = -8 + i * 2.6 + hash2(i, 4); E.draw(mdl('tower', hiveTower), M.mul(M.T(x, gh(x, z) - 0.2, z), M.S(1.3 + (i % 3) * 0.55)), null, { anim: [t, 0, 0, 1], anim2: [0, 0, 0, 0.03] }); }
        for (const [x, z] of [[7.2, -4.6], [7.8, 4.2], [5.2, -0.4]]) { E.draw(mdl('tunnel', tunnel), M.mul(M.T(x, gh(x, z) - 0.15, z), M.S(1.1)), null, { anim: [t, 0, 0, 1], anim2: [0, 0, 0, 0.04] }); E.sprite([x, gh(x, z) + 0.6, z], 1.4, [1, 0.25, 0.8], 0.25 + 0.1 * Math.sin(t * 3 + x)); }
      }
      for (let i = 0; i < 10; i++) { const x = -18 + hash2(i, 1) * 36, z = -16 + hash2(i, 2) * 32; if (Math.abs(z) < 7 && x > -10 && x < 10) continue; E.draw(mdl('rock' + sc.planet, () => rock((GROUND[sc.planet] || GROUND.rock)[0])), M.mul(M.T(x, gh(x, z), z), M.mul(M.Ry(i), M.S(1 + hash2(i, 3) * 2.4)))); }
      if (sc.fort) { const x = sc.fortSide === 'A' ? -9 : 8.6; E.draw(mdl('dome' + (sc.fortSide === 'A' ? f.pid : f.def), () => dome(E.pcol(sc.fortSide === 'A' ? f.pid : f.def))), M.mul(M.T(x, gh(x, 0), 0), M.S(1.6)), null, { hit: sc.fortHit && T - sc.fortHit < 0.3 ? [0.4, 0.2, 0.1] : null }); for (const z of [-3.8, 3.8]) E.draw(mdl('ttower', turretTower), M.mul(M.T(x + (sc.fortSide === 'A' ? 2.2 : -2.2), gh(x, z), z), M.mul(M.Ry(sc.fortSide === 'A' ? Math.PI / 2 : -Math.PI / 2), M.S(1.3)))); }
      // drop pods: they fall from the station with flame trails, slam down, and stay open on the ground
      for (const pd of sc.pods) {
        const k = sc.dropIn ? clamp((T - (pd.land - 0.9)) / 0.9, 0, 1) : 1; if (k <= 0) continue; const gy = gh(pd.P[0], pd.P[2]), y = gy + (1 - k * k) * 22, x = pd.P[0] - (1 - k) * 6;
        E.draw(mdl('pod' + f.pid, () => pod(E.pcol(f.pid))), M.mul(M.T(x, y, pd.P[2]), M.mul(M.Rz(-(1 - k) * 0.25), M.S(1.4))));
        if (k < 1) { for (let j = 0; j < 4; j++) E.sprite([x + j * 0.35, y + 1.5 + j * 0.8, pd.P[2]], 0.9 - j * 0.15, [1, 0.6 - j * 0.1, 0.2], 0.85); }
        else if (!pd.down) { pd.down = true; for (let j = 0; j < 14; j++) { const a = Math.random() * TAU; parts.push({ P: [x, gy + 0.2, pd.P[2]], V: [Math.cos(a) * 3, 0.6 + Math.random(), Math.sin(a) * 3], life: 0, max: 1.2, size: 0.9, col: shade(sk[1], 0.8), smoke: true }); } flash = Math.max(flash, 0.12); E.snd('drop'); }
      }
      // troopers
      for (const s of sc.tr) { if (sc.dropIn && T < s.land) continue; if (s.dead && T - s.dead > 1.4) continue; const fall = s.dead ? clamp((T - s.dead) / 0.4, 0, 1) : 0; const x = s.P[0] + (T > 2 ? Math.min(1.4, (T - 2) * 0.15) : 0), y = gh(x, s.P[2]); s.wx = x; s.wy = y; s.side = 1;
        E.draw(mdl('trooper' + f.pid, () => trooper(E.pcol(f.pid))), M.mul(M.T(x, y, s.P[2]), M.mul(M.Ry(Math.PI / 2), M.mul(M.Rx(-fall * 1.4), M.S(TS)))), null, { anim: [t * 0.3 + s.ph, 0, 0, 0.4] });
        if (!s.dead && s.fireT != null && T >= s.fireT && T - s.fireT < 0.55 && ((T * 18 + s.ph) % 1) < 0.45) { const mz = muzzle(s); E.sprite(mz, 0.45, [1, 0.85, 0.45], 1); E.sprite(mz, 0.18, [1, 1, 0.9], 1); } }
      // the foes
      for (const x of sc.foes) {
        if (x.dead && T - x.dead > 1.6) continue; const fall = x.dead ? clamp((T - x.dead) / 0.5, 0, 1) : 0;
        const adv = T > 1.5 ? Math.min(2.2, (T - 1.5) * 0.32) : 0, lun = x.lunge && T > x.lunge && T - x.lunge < 0.5 ? Math.sin((T - x.lunge) / 0.5 * Math.PI) * 0.7 : 0;
        if (sc.inv) { const px = x.P[0] - adv * 0.3, py = gh(px, x.P[2]); x.wx = px; x.wy = py; x.side = -1; E.draw(mdl('trooper' + f.def, () => trooper(E.pcol(f.def))), M.mul(M.T(px, py, x.P[2]), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rx(-fall * 1.4), M.S(TS)))), null, { anim: [t * 0.3 + x.ph, 0, 0, 0.4] }); if (!x.dead && x.fireT != null && T >= x.fireT && T - x.fireT < 0.4 && ((T * 18 + x.ph) % 1) < 0.45) E.sprite(muzzle(x), 0.45, [1, 0.85, 0.45], 1); continue; }
        const px = x.P[0] - adv - lun, gy = gh(px, x.P[2]);
        if (x.k === 'dart') { const py = gy + x.P[1] + Math.sin(t * 2.4 + x.ph) * 0.4 - fall * x.P[1]; x.wx = px; x.wy = py - 0.3; E.draw(mdl('dart', dart), M.mul(M.T(px, py, x.P[2]), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rz(fall * 2.6), M.S(2.2)))), null, { anim: [t * 1.6 + x.ph, 0, 0, 1], anim2: [0.8, 0.6, 0.2, 0] }); continue; }
        x.wx = px; x.wy = gy; const sc2 = x.k === 'warrior' ? 1.8 : x.k === 'spitter' ? 1.7 : 1.6;
        E.draw(mdl(x.k, x.k === 'warrior' ? warrior : x.k === 'spitter' ? spitter : crawler), M.mul(M.T(px, gy - fall * 0.3, x.P[2]), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rz(fall * 2.6), M.S(sc2 * (1 - fall * 0.3))))), null, { anim: [t * 1.3 + x.ph, x.dead ? 0 : 0.07, 0.03, x.big ? 0.9 : 0.55], anim2: [0, 0.8, 0.12, 0.03] });
      }
      if (sc.hive) { const hp = sc.hiveHp, dead = hp <= 0, mx = 12.5, hy = gh(mx, 0); E.draw(mdl('mother', mother), M.mul(M.T(mx, hy - (dead ? 1.6 : 0), 0), M.mul(M.Ry(-Math.PI / 2), M.mul(M.Rz(dead ? 0.5 : 0), M.S(2.6)))), dead ? [0.45, 0.35, 0.45, 1] : null, { anim: [t * 0.8, 0.02, 0.06, 1.3], anim2: [0, 0.8, 0.15, 0.06], hit: sc.hiveHit && T - sc.hiveHit < 0.3 ? [0.6, 0.2, 0.3] : null }); if (!dead) { E.sprite([mx, hy + 5, 0], 7, [1, 0.25, 0.8], 0.22 + 0.08 * Math.sin(t * 3)); for (let i = 0; i < 8; i++) { const a = t * 0.4 + i; E.sprite([mx + Math.cos(a) * 3, hy + 2 + ((t * 0.5 + i * 0.37) % 1) * 6, Math.sin(a) * 3], 0.18, [1, 0.4, 0.9], 0.7); } } }
      // air support: gunships strafe the brood every round, their cannons walking explosions through the bugs
      for (const s0 of sc.strafes) { const k = (T - s0) / 2.0; if (k < 0 || k > 1) continue; for (let i = 0; i < 3; i++) { const z = -3 + i * 3, x = lerp(-24, 24, k) - i * 1.6, P = [x, 6 + i * 0.6, z]; E.draw(mdl('egun' + f.pid, () => K.escortModel('gun', E.pcol(f.pid))), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(Math.PI / 2), M.mul(M.Rz(0.15), M.S(3.4))))); E.sprite([x - 1.2, P[1], z], 0.8, [0.4, 0.8, 1], 0.9); if (Math.random() < 0.55 && x > -2 && x < 14) { const gx = x + 3 + Math.random() * 1.5, gz = z + (Math.random() - 0.5) * 3; bolts.push({ A: P, B: [gx, gh(gx, gz), gz], t0: T, dur: 0.16, col: [1, 0.8, 0.4], g: true, blast: true }); } } }
      // dust drifting in the haze, spores near the hive
      for (const m of sc.motes) { const x = ((m[0] + t * 0.6 + 20) % 40) - 20; E.sprite([x, m[1] + Math.sin(t * 0.5 + m[3] * 9) * 0.3, m[2]], 0.12 + m[3] * 0.1, x > 6 ? [1, 0.5, 0.9] : mix(sk[1], [1, 1, 1], 0.4), 0.35); }
      drawFx(); E.fog(null);
    }
    function drawFx() {
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i], k = (T - b.t0) / b.dur; if (k < 0) continue;
        if (k > 1) { if (!b.done) { b.done = true; if (b.tgt) { b.tgt.hitT = T; if (SHIELDED[b.tgt.t]) flares.push({ u: b.tgt, t0: T }); for (let j = 0; j < 6; j++) parts.push({ P: b.B.slice(), V: [(Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 2.5], life: 0, max: 0.35, size: 0.2, col: [1, 0.8, 0.5] }); if (b.missile) boom(b.B, 0.5, [1, 0.6, 0.25]); } if (b.blast) { boom(b.B, 0.35, [1, 0.6, 0.25]); } if (b.acid) for (let j = 0; j < 8; j++) parts.push({ P: b.B.slice(), V: [(Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2], life: 0, max: 0.6, size: 0.2, col: [0.6, 1, 0.25] }); } bolts.splice(i, 1); continue; }
        if (b.missile) { const e = k * k, mid = [(b.A[0] + b.B[0]) / 2 + b.side[0], (b.A[1] + b.B[1]) / 2 + b.side[1], (b.A[2] + b.B[2]) / 2 + b.side[2]], bz = q => [lerp(lerp(b.A[0], mid[0], q), lerp(mid[0], b.B[0], q), q), lerp(lerp(b.A[1], mid[1], q), lerp(mid[1], b.B[1], q), q), lerp(lerp(b.A[2], mid[2], q), lerp(mid[2], b.B[2], q), q)]; const P = bz(e); E.sprite(P, 0.35, [1, 0.8, 0.5], 1); E.sprite(P, 0.15, [1, 1, 1], 1); if (Math.random() < 0.7) parts.push({ P: P.slice(), V: [0, 0.05, 0], life: 0, max: 0.9, size: 0.28, col: [0.3, 0.3, 0.32], smoke: true }); continue; }
        const arc = b.arc ? Math.sin(k * Math.PI) * b.arc : 0, P = lerp3(b.A, b.B, k), P2 = lerp3(b.A, b.B, Math.max(0, k - (b.g ? 0.25 : 0.14))); P[1] += arc;
        if (b.acid) { E.sprite(P, 0.3, b.col, 0.9); continue; }
        for (let j = 0; j < 4; j++) E.sprite(lerp3(P2, P, j / 3), b.thin ? 0.08 : b.g ? 0.09 : 0.2, b.col, 0.9);
        E.sprite(P, b.g ? 0.12 : 0.26, [1, 1, 0.9], 0.8);
        if (b.fighter) E.sprite(P, 0.3, [1, 1, 1], 0.6);
      }
      for (const q of parts) { if (q.life < 0) continue; const k = q.life / q.max; if (q.smoke) { E.sprite(q.P, q.size * (1 + k * 1.5), q.col, 0.5 * (1 - k)); continue; } if (q.flak) { E.sprite(q.P, q.size * (0.6 + k), [1, 0.85, 0.6], 1 - k); E.sprite(q.P, q.size * 1.8 * (0.5 + k), [0.35, 0.3, 0.28], (1 - k) * 0.6); continue; } E.sprite(q.P, q.size * (1 + k), q.col, 1 - k); }
      for (const q of deb) if (q.life < 1.6 && scene.kind === 'space') E.sprite(q.P, q.s * 2.5, [1, 0.5, 0.15], (1.6 - q.life) / 1.6);
      E.flushSprites();
      for (const q of deb) E.draw(mdl('chunk', () => { const b = Builder(); b.mat = 1; b.box(0, 0, 0, 1, 0.6, 0.8, [1, 1, 1]); b.box(0.3, 0.2, 0.1, 0.5, 0.5, 0.9, [0.8, 0.8, 0.85]); return b.data; }), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.mul(M.Rx(q.R[0]), M.mul(M.Ry(q.R[1]), M.S(q.s)))), [q.col[0] * 0.85, q.col[1] * 0.85, q.col[2] * 0.85, 1]);
    }
    function render2D() {
      const W = E.vw, H = E.vh, dpr = E.dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      if (flash > 0.02) { ctx.fillStyle = `rgba(255,230,190,${Math.min(0.5, flash * 0.5)})`; ctx.fillRect(0, 0, W, H); }
      const k = clamp(T / 0.5, 0, 1), phone = W < 560 || H < 500, ty = W < 560 && H > 500 ? 54 : 14;
      ctx.globalAlpha = k * clamp((TOTAL - T) / 0.5, 0, 1); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = `800 ${phone ? 20 : 28}px ${E.FONT}`; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(title.toUpperCase(), W / 2 + 2, ty + 2); ctx.fillStyle = '#fff'; ctx.fillText(title.toUpperCase(), W / 2, ty);
      ctx.font = `600 ${phone ? 12 : 15}px ${E.FONT}`; ctx.fillStyle = '#cfe2ff'; ctx.fillText(sub, W / 2, ty + (phone ? 26 : 34));
      const rounds = f.rounds.length, done = script.filter((e, i) => i < si && (e.ev === 'volley' || e.ev === 'gvolley')).length;
      ctx.font = `700 ${phone ? 11 : 13}px ${E.FONT}`; ctx.fillStyle = '#9fb6d8'; ctx.fillText(rounds ? `Round ${Math.max(1, done)} of ${rounds}` : '', W / 2, ty + (phone ? 44 : 56));
      ctx.globalAlpha = 1;
      // target brackets: who each volley aims at, in the shooter's colour
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i], kk = (T - m.t0) / 1.0; if (kk > 1 || m.u.dead) { marks.splice(i, 1); continue; } const p = E.project(m.u.P); if (!p) continue; const r = Math.max(16, (m.u.t === 'station' ? 1.6 * STS : SP[m.u.t] * ESC * 0.6) * p[2]) * (1.25 - 0.25 * easeOut(Math.min(1, kk * 3))); ctx.globalAlpha = 1 - kk * kk; ctx.strokeStyle = m.col; ctx.lineWidth = 2.5; const c = r * 0.4; ctx.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(p[0] + sx * r, p[1] + sy * r - sy * c); ctx.lineTo(p[0] + sx * r, p[1] + sy * r); ctx.lineTo(p[0] + sx * r - sx * c, p[1] + sy * r); } ctx.stroke(); ctx.globalAlpha = 1; }
      // the sides' boxes sit above anything in the bottom corners (the camera button, Skip)
      const lift = (x0, x1) => { let y = H; for (const b of E.blocked || []) if (b.x1 > x0 && b.x0 < x1 && b.y1 > H - 130) y = Math.min(y, b.y0 - 6); return H - y; };
      const sideBox = (x, align, name, col, n, max, note) => { ctx.font = `700 ${phone ? 12 : 14}px ${E.FONT}`; let tw = ctx.measureText(n).width; if (note) { ctx.font = `600 ${phone ? 10.5 : 12}px ${E.FONT}`; tw = Math.max(tw, ctx.measureText(note).width); } const bw = Math.min(W * 0.46 - 16, Math.max(phone ? 120 : 190, tw + 4)), bx = align === 'left' ? x : x - bw, up = lift(bx - 8, bx + bw + 8), base = H - 18 - up;
        ctx.fillStyle = 'rgba(4,8,18,.62)'; E.rr(bx - 8, base - (note ? 66 : 50), bw + 16, note ? 76 : 60, 10); ctx.fill();
        ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.font = `800 ${phone ? 13 : 16}px ${E.FONT}`; ctx.fillStyle = col; ctx.fillText(name, x, base - (note ? 46 : 30)); ctx.font = `700 ${phone ? 12 : 14}px ${E.FONT}`; ctx.fillStyle = '#e8f0ff'; ctx.fillText(n, x, base - (note ? 28 : 12)); if (note) { ctx.font = `600 ${phone ? 10.5 : 12}px ${E.FONT}`; ctx.fillStyle = '#a9c2e0'; ctx.fillText(note, x, base - 12); }
        ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(bx, base - 4, bw, 7); ctx.fillStyle = col; ctx.fillRect(bx, base - 4, bw * clamp(max, 0, 1), 7); };
      const P = vis.players;
      if (scene.kind === 'space') {
        const live = S => S.filter(u => u && !u.dead && !(u.dieAt && T >= u.dieAt)).length, all = S => S.filter(Boolean).length;
        const L = f.kind === 'swarm' ? units.D : units.A, R = f.kind === 'swarm' ? units.A : units.D, sw = f.kind === 'swarm';
        sideBox(16, 'left', P[f.pid].short, E.pcol(f.pid), `${live(L)} of ${all(L)} ships`, live(L) / Math.max(1, all(L)), sw ? null : `${LF.STANCES[f.stance] || ''} · ${(LF.AIMS[f.aim] || '').toLowerCase()}`);
        sideBox(W - 16, 'right', sw ? 'The Swarm' : P[f.def].short, sw ? '#d6ff7a' : E.pcol(f.def), `${live(R)} of ${all(R)} ${sw ? 'bugs' : 'ships'}`, live(R) / Math.max(1, all(R)), sw ? null : `${LF.STANCES[f.dstance] || 'Balanced'} · defending`);
      } else {
        const sc = scene, tl = sc.tr.filter(s => s.alive).length / 3, ta = sc.tr.length / 3, fl = sc.foes.filter(x => x.alive).length;
        sideBox(16, 'left', P[f.pid].short, E.pcol(f.pid), `${Math.ceil(tl)} of ${ta} compan${ta === 1 ? 'y' : 'ies'}`, tl / Math.max(1, ta), `${LF.ORDERS[f.order] || 'Hold'}${sc.air ? ' · air support ' + sc.air : ''}`);
        if (sc.inv) sideBox(W - 16, 'right', P[f.def].short, E.pcol(f.def), `${Math.ceil(fl / 3)} of ${sc.foes.length / 3} companies`, fl / Math.max(1, sc.foes.length), sc.fort ? 'with the base' : null);
        else sideBox(W - 16, 'right', 'The Swarm', '#ff7ae0', f.before.bugs == null ? 'bugs: ?' : `${fl} bug${fl === 1 ? '' : 's'}`, fl / Math.max(1, sc.foes.length), sc.hive ? (sc.hiveHp > 0 ? '👑 hive mother' : '👑 mother dead') : null);
      }
      for (let i = labels.length - 1; i >= 0; i--) { const l = labels[i], kk = (T - l.t0) / 1.6; if (kk > 1) { labels.splice(i, 1); continue; } const p = E.project(l.P); if (!p) continue; ctx.globalAlpha = 1 - kk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 14px ${E.FONT}`; const w = ctx.measureText(l.text).width + 14, y = p[1] - 34 - kk * 20; ctx.fillStyle = 'rgba(4,8,18,.75)'; E.rr(p[0] - w / 2, y - 11, w, 22, 11); ctx.fill(); ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1; }
      if (result) {
        const a = clamp((T - result.t0) / 0.4, 0, 1) * clamp((TOTAL - T) / 0.4, 0, 1), sl = easeOut(clamp((T - result.t0) / 0.5, 0, 1)); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const y = H * 0.44, bh = phone ? 96 : 124, gc = result.good ? '141,255,176' : '255,138,122';
        const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(4,8,18,0)'); g.addColorStop(0.2, 'rgba(4,8,18,.88)'); g.addColorStop(0.8, 'rgba(4,8,18,.88)'); g.addColorStop(1, 'rgba(4,8,18,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - bh / 2, W, bh);
        ctx.fillStyle = `rgba(${gc},.9)`; ctx.fillRect(W / 2 - W * 0.32 * sl, y - bh / 2, W * 0.64 * sl, 2); ctx.fillRect(W / 2 - W * 0.32 * sl, y + bh / 2 - 2, W * 0.64 * sl, 2);
        ctx.shadowColor = `rgba(${gc},.7)`; ctx.shadowBlur = 18; ctx.font = `900 ${phone ? 26 : 44}px ${E.FONT}`; ctx.fillStyle = `rgb(${gc})`; ctx.fillText(`${result.ico}  ${result.big}`, W / 2, y - (phone ? 12 : 16)); ctx.shadowBlur = 0;
        ctx.font = `600 ${phone ? 13 : 16}px ${E.FONT}`; ctx.fillStyle = '#e8f0ff'; ctx.fillText(result.line, W / 2, y + (phone ? 22 : 32)); ctx.globalAlpha = 1;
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
