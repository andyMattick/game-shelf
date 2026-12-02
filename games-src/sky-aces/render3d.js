/* Sky Aces: the battlefield in 3D (WebGL 1, no libraries).
 * The 1918 field map is a diorama on the mess table: the painted survey map (fields, river, trenches, grid and
 * square names) on a wooden map board, with woods, villages, sandbagged trenches, airfield tents and windsocks in
 * 3D. Biplanes are real models that bank into turns, climb on take-off, barrel-roll, loop and spin down in flames,
 * with shadows on the ground and a stalk down to the square they're over. Factories, bridges and flak guns are
 * models too; enemy ones stay hidden exactly as on the 2D map, and unexplored enemy ground lies under drifting mist.
 * Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan. Taps are ray-picked against the board.
 * Labels, arrows, tracers, smoke and flak are drawn on a 2D layer on top. Falls back to render.js without WebGL. */
(function (root) {
  'use strict';
  const SA = root.SA, Base = root.SARender; if (!SA || !Base) return;
  const CELL = Base.CELL, PAD = 34, W = SA.W, H = SA.H, BW = W * CELL, BH = H * CELL, P = PAD / CELL, TAU = Math.PI * 2;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- small maths kit ----------
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    look(e, c, u) { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; },
    T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    Ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    Rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    Rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    S: (x, y, z) => [x, 0, 0, 0, 0, y == null ? x : y, 0, 0, 0, 0, z == null ? x : z, 0, 0, 0, 0, 1],
    ap(m, p) { const [x, y, z] = p; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
    ap4(m, p) { const [x, y, z] = p; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; }
  };
  const chain = (...ms) => ms.reduce((a, b) => M.mul(a, b));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const easeOut = k => 1 - (1 - k) * (1 - k);
  const faceAng = f => [-Math.PI / 2, 0, Math.PI / 2, Math.PI][f];
  const lerpAng = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * k; };
  const wrapAng = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const cx = x => x * CELL + CELL / 2, cy = y => y * CELL + CELL / 2;
  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function rr2(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // flat-shaded triangles, 9 floats a vertex (position, normal, colour)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop(n) { for (let i = 0; i < (n || 1); i++) stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))); d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], C[0], C[1], C[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.08); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.8)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const Q = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [Q(-w / 2, 0, dp / 2), Q(w / 2, 0, dp / 2), Q(w / 2, 0, -dp / 2), Q(-w / 2, 0, -dp / 2)], c = [Q(-tw / 2, h, td / 2), Q(tw / 2, h, td / 2), Q(tw / 2, h, -td / 2), Q(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.08)); b.quad(a[3], a[2], a[1], a[0], shade(col, 0.8)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); if (ct !== false) b.tri([x, y, z], p0, p1, shade(col, 0.8)); } },
      ball(x, y, z, r, col, seg, rings) { seg = seg || 6; const R = rings || 4, Q = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(Q(t0, a0), Q(t1, a1), Q(t1, a0), col); else if (i === R - 1) b.tri(Q(t0, a0), Q(t0, a1), Q(t1, a0), col); else b.quad(Q(t0, a0), Q(t0, a1), Q(t1, a1), Q(t1, a0), col); } } },
      // a gabled prism (tent or roof) along x: width w (x), depth dp (z), wall height h, ridge height rh above it
      gable(x, y, z, w, h, dp, rh, wall, roof) { if (h > 0) b.box(x, y + h / 2, z, w, h, dp, wall); const y1 = y + h, x0 = x - w / 2, x1 = x + w / 2, z0 = z - dp / 2, z1 = z + dp / 2; b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1 + rh, z], [x0, y1 + rh, z], roof); b.quad([x1, y1, z0], [x0, y1, z0], [x0, y1 + rh, z], [x1, y1 + rh, z], shade(roof, 0.82)); b.tri([x1, y1, z1], [x1, y1, z0], [x1, y1 + rh, z], wall); b.tri([x0, y1, z0], [x0, y1, z1], [x0, y1 + rh, z], wall); }
    };
    return b;
  }

  // ---------- models (world units: one square = 1) ----------
  const LINEN = hex('#e2d3ac'), DARK = hex('#2b2620'), STEEL = hex('#5d5f60'), WOOD = hex('#6a4a2c'), LEATHER = hex('#5a3a22');
  // the biplane: nose to +x, wings along z, wheels touching y = -WHEEL
  const WHEEL = 0.15;
  function planeModel(color, wreck) {
    const b = Builder(), col = hex(color), lt = shade(col, 1.18), dk = shade(col, 0.62), body = wreck ? hex('#3b342c') : LINEN;
    const c1 = wreck ? shade(col, 0.45) : col, c2 = wreck ? shade(col, 0.35) : dk;
    // fuselage: tapering to the tail
    b.push(M.Rz(-Math.PI / 2));
    b.frus(0, -0.34, 0, 0.045, 0.56, 0.05, 0.11, 0.12, body);
    b.cyl(0, 0.22, 0, 0.072, 0.07, 10, wreck ? DARK : STEEL, 0.066);   // engine cowl
    b.pop();
    b.box(-0.06, 0.0, 0, 0.06, 0.122, 0.13, c1);                         // squadron band round the fuselage
    b.box(-0.03, 0.06, 0, 0.09, 0.018, 0.08, DARK);                      // cockpit
    b.ball(-0.035, 0.085, 0, 0.026, LEATHER, 7, 4);                      // the pilot's leather cap
    b.box(0.13, 0.072, 0.025, 0.11, 0.012, 0.012, DARK); b.box(0.13, 0.072, -0.025, 0.11, 0.012, 0.012, DARK); // twin guns
    // wings: the top one in squadron colour with pale roundels, the lower one darker
    if (!wreck) {
      b.box(0.03, 0.135, 0, 0.18, 0.02, 0.86, c1, lt);
      for (const s of [-1, 1]) { b.cyl(0.03, 0.145, s * 0.29, 0.06, 0.004, 12, hex('#f4ead2')); b.cyl(0.03, 0.15, s * 0.29, 0.032, 0.003, 10, dk); }
      b.box(0.05, -0.035, 0, 0.16, 0.018, 0.74, c2, shade(col, 0.85));
      for (const s of [-1, 1]) { b.box(0.03, 0.05, s * 0.3, 0.014, 0.17, 0.014, WOOD); b.box(0.09, 0.05, s * 0.3, 0.014, 0.17, 0.014, WOOD); }
      for (const s of [-1, 1]) b.box(0.05, 0.1, s * 0.06, 0.012, 0.07, 0.012, WOOD);
    } else {
      b.push(M.Rx(0.5)); b.box(0.03, 0.12, 0.1, 0.18, 0.02, 0.5, c1); b.pop();
      b.push(M.Rx(-0.7)); b.box(0.05, -0.02, -0.05, 0.16, 0.018, 0.4, c2); b.pop();
    }
    // tail: tailplane, fin and rudder
    b.box(-0.3, 0.01, 0, 0.1, 0.014, 0.28, c1, lt);
    b.frus(-0.31, 0.02, 0, 0.1, 0.12, 0.012, 0.05, 0.012, c1);
    b.box(-0.355, 0.07, 0, 0.02, 0.1, 0.014, hex('#f4ead2'));
    // undercarriage
    if (!wreck) for (const s of [-1, 1]) { b.push(M.T(0.12, -0.1, s * 0.075)).push(M.Rz(s * 0.0)); b.box(0, 0.03, 0, 0.012, 0.09, 0.012, WOOD); b.pop(2); b.push(M.T(0.12, -WHEEL + 0.045, s * 0.09)).push(M.Rx(Math.PI / 2)); b.cyl(0, -0.012, 0, 0.045, 0.024, 10, DARK); b.pop(2); }
    b.box(-0.3, -0.045, 0, 0.04, 0.012, 0.012, WOOD);                    // tail skid
    return b.data;
  }
  function propModel() { const b = Builder(); b.box(0, 0, 0, 0.018, 0.27, 0.03, hex('#4a3420')); b.ball(0.012, 0, 0, 0.02, STEEL, 6, 3); return b.data; }
  function discModel(r) { const b = Builder(), n = 22; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [0, Math.cos(a0) * r, Math.sin(a0) * r], [0, Math.cos(a1) * r, Math.sin(a1) * r], [1, 1, 1]); } return b.data; }
  function ringModel(r0, r1, dash) { const b = Builder(), n = 44; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function blobModel() { const b = Builder(), n = 20; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1]); } return b.data; }
  // a rounded square tile (fill) and its rim, half-size h, corner radius r
  function tileModel(h, r, rim) {
    const b = Builder(), pts = [];
    for (let q = 0; q < 4; q++) { const ccx = [h - r, -(h - r), -(h - r), h - r][q], ccz = [h - r, h - r, -(h - r), -(h - r)][q]; for (let k = 0; k <= 4; k++) { const a = (q + k / 4) * Math.PI / 2; pts.push([ccx + Math.cos(a) * r, ccz + Math.sin(a) * r]); } }
    const n = pts.length;
    if (!rim) for (let k = 0; k < n; k++) { const a = pts[k], c = pts[(k + 1) % n]; b.tri([0, 0, 0], [c[0], 0, c[1]], [a[0], 0, a[1]], [1, 1, 1]); }
    else for (let k = 0; k < n; k++) { const a = pts[k], c = pts[(k + 1) % n], ia = [a[0] * (1 - rim / h), a[1] * (1 - rim / h)], ic = [c[0] * (1 - rim / h), c[1] * (1 - rim / h)]; b.quad([a[0], 0, a[1]], [ia[0], 0, ia[1]], [ic[0], 0, ic[1]], [c[0], 0, c[1]], [1, 1, 1]); }
    return b.data;
  }
  function stalkModel() { const b = Builder(); b.box(0, 0.5, 0, 0.014, 1, 0.014, [1, 1, 1]); return b.data; }
  function flakModel(color) {
    const b = Builder(), sand = [hex('#c2ab78'), hex('#a8925f')];
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.push(M.T(Math.cos(a) * 0.27, 0.035, Math.sin(a) * 0.27)).push(M.Ry(-a)); b.box(0, 0, 0, 0.09, 0.07, 0.15, sand[i % 2]); b.box(0, 0.06, 0, 0.08, 0.05, 0.13, sand[(i + 1) % 2]); b.pop(2); }
    b.cyl(0, 0.002, 0, 0.21, 0.01, 16, hex('#6d6046'));
    b.cyl(0, 0.0, 0, 0.07, 0.07, 10, hex(color));
    b.box(0, 0.09, 0, 0.09, 0.05, 0.07, hex('#3d4036'));
    return b.data;
  }
  function barrelModel() { const b = Builder(); b.push(M.Rz(-Math.PI / 4)); b.cyl(0, 0, 0, 0.022, 0.28, 8, [1, 1, 1], 0.018); b.pop(); return b.data; }
  function factoryModel(dead) {
    const b = Builder(), brick = hex('#9c5a43'), roof = hex('#5d554f'), glass = hex('#e8d9a8');
    if (!dead) {
      b.box(0, 0.12, 0, 0.62, 0.24, 0.4, brick);
      for (let i = 0; i < 4; i++) { const x = -0.31 + i * 0.155; b.quad([x, 0.24, 0.2], [x + 0.155, 0.24, 0.2], [x + 0.155, 0.36, 0.2], [x + 0.155, 0.36, 0.2], glass); b.tri([x, 0.24, 0.2], [x + 0.155, 0.36, 0.2], [x + 0.155, 0.24, 0.2], brick); b.tri([x, 0.24, -0.2], [x + 0.155, 0.24, -0.2], [x + 0.155, 0.36, -0.2], brick); b.quad([x, 0.24, -0.2], [x, 0.24, 0.2], [x + 0.155, 0.36, 0.2], [x + 0.155, 0.36, -0.2], roof); b.quad([x + 0.155, 0.36, -0.2], [x + 0.155, 0.36, 0.2], [x + 0.155, 0.24, 0.2], [x + 0.155, 0.24, -0.2], glass); }
      for (let i = 0; i < 4; i++) b.box(-0.22 + i * 0.145, 0.1, 0.201, 0.07, 0.08, 0.004, glass);
      b.cyl(0.2, 0.0, -0.12, 0.05, 0.62, 8, hex('#6b4a3a'), 0.04); b.cyl(0.05, 0.0, -0.12, 0.04, 0.5, 8, hex('#6b4a3a'), 0.032);
      b.box(-0.2, 0.06, 0.3, 0.16, 0.12, 0.14, hex('#8a7a62'));
    } else {
      b.cyl(0, 0.002, 0, 0.42, 0.01, 14, hex('#2e2620'));
      b.box(-0.18, 0.06, 0.02, 0.2, 0.12, 0.3, shade(brick, 0.6)); b.box(0.12, 0.04, -0.06, 0.24, 0.08, 0.2, shade(brick, 0.5));
      b.push(M.T(0.05, 0.03, 0.15)).push(M.Rz(1.35)); b.cyl(0, 0, 0, 0.045, 0.42, 7, hex('#4a3a30'), 0.036); b.pop(2);
      b.box(0.24, 0.12, -0.14, 0.06, 0.24, 0.06, shade(brick, 0.55));
      for (let i = 0; i < 7; i++) { const a = i * 0.9; b.box(Math.cos(a) * 0.28, 0.02, Math.sin(a) * 0.22, 0.07, 0.04, 0.05, i % 2 ? hex('#5a4038') : hex('#3e342e')); }
    }
    return b.data;
  }
  function bridgeModel(dead) {
    const b = Builder(), water = hex('#5f8ea6'), bank = hex('#8d9a5c'), road = hex('#c9b48a'), deck = hex('#8a6a44'), stone = hex('#9d9282');
    // the river runs down the square under the bridge (only drawn when the bridge itself may be seen)
    for (let i = 0; i < 6; i++) { const z0 = -0.5 + i / 6, z1 = z0 + 1 / 6, w0 = 0.2 + Math.sin(i * 1.3) * 0.03, w1 = 0.2 + Math.sin((i + 1) * 1.3) * 0.03; b.quad([-w0, 0.006, z0], [-w1, 0.006, z1], [w1, 0.006, z1], [w0, 0.006, z0], water); b.quad([-w0 - 0.05, 0.004, z0], [-w1 - 0.05, 0.004, z1], [-w1, 0.004, z1], [-w0, 0.004, z0], bank); b.quad([w0, 0.004, z0], [w1, 0.004, z1], [w1 + 0.05, 0.004, z1], [w0 + 0.05, 0.004, z0], bank); }
    b.box(-0.4, 0.008, 0, 0.18, 0.012, 0.15, road); b.box(0.4, 0.008, 0, 0.18, 0.012, 0.15, road);
    if (!dead) {
      b.box(0, 0.09, 0, 0.66, 0.035, 0.2, deck, shade(deck, 1.15));
      for (const z of [-0.1, 0.1]) { b.box(0, 0.13, z, 0.66, 0.012, 0.012, hex('#4a3624')); for (let i = -3; i <= 3; i++) b.box(i * 0.1, 0.115, z, 0.012, 0.04, 0.012, hex('#4a3624')); }
      for (const x of [-0.13, 0.13]) b.box(x, 0.04, 0, 0.07, 0.09, 0.18, stone);
      b.frus(-0.33, 0, 0, 0.14, 0.08, 0.24, 0.1, 0.2, stone); b.frus(0.33, 0, 0, 0.14, 0.08, 0.24, 0.1, 0.2, stone);
    } else {
      b.push(M.T(-0.2, 0.06, 0)).push(M.Rz(-0.35)); b.box(0, 0, 0, 0.26, 0.035, 0.2, shade(deck, 0.6)); b.pop(2);
      b.push(M.T(0.22, 0.05, 0.02)).push(M.Rz(0.42)); b.box(0, 0, 0, 0.24, 0.035, 0.2, shade(deck, 0.55)); b.pop(2);
      b.box(0.13, 0.03, 0, 0.07, 0.06, 0.18, shade(stone, 0.7));
      b.cyl(0, 0.007, 0, 0.16, 0.004, 12, hex('#3a3530'));
    }
    return b.data;
  }
  function pennantModel(side) { const b = Builder(); b.box(0, 0.2, 0, 0.012, 0.4, 0.012, hex('#3a3026')); b.tri([0, 0.4, 0], [0.16, 0.36, 0], [0, 0.32, 0], hex(side ? '#c8392f' : '#2f7fd0')); b.tri([0, 0.4, 0], [0, 0.32, 0], [0.16, 0.36, 0], hex(side ? '#c8392f' : '#2f7fd0')); return b.data; }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.32, 0.29, 0.25), vec3(0.55, 0.58, 0.64), hemi);
      return c * (amb + vec3(1.0, 0.92, 0.78) * 0.78 * d); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.08); return col * vec3(1.03, 1.0, 0.95); }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint; uniform float uMode;
    void main(){
      if (uMode > 0.5 && uMode < 1.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      if (uMode > 2.5) { // drifting mist over unexplored ground
        vec2 p = vW.xz; float n = vnoise(p * 1.4 + vec2(uTime * 0.06, uTime * 0.035)) * 0.6 + vnoise(p * 3.7 - vec2(uTime * 0.05, -uTime * 0.02)) * 0.4;
        vec3 c = mix(vec3(0.36, 0.35, 0.30), vec3(0.86, 0.85, 0.80), n);
        gl_FragColor = vec4(grade(c, vW), uTint.a * (0.55 + 0.6 * n)); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC;
      if (uMode > 1.5) { // the mess table: planks under a lamp
        float pl = floor(vW.x * 0.9); float g = vnoise(vec2(vW.x * 9.0, vW.z * 0.7) + pl * 17.0);
        c = mix(vec3(0.24, 0.15, 0.09), vec3(0.38, 0.25, 0.14), g) * (0.82 + 0.18 * hash(vec2(pl, 3.0)));
        c *= 1.0 - smoothstep(0.0, 0.06, abs(fract(vW.x * 0.9) - 0.5) - 0.44) * 0.5;
        c *= 1.0 - smoothstep(9.0, 26.0, distance(vW.xz, vec2(${W / 2}.0, ${H / 2}.0))) * 0.75; }
      vec3 col = lit(c, n);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.95, 0.85, 0.65) * rim * 0.08;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_G = `attribute vec3 aP; attribute vec2 aU; uniform mat4 uVP; varying vec2 vU; varying vec3 vW;
    void main(){ vW = aP; vU = aU; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_G = PREC + COMMON + `varying vec2 vU; varying vec3 vW; uniform sampler2D uTex;
    void main(){ vec3 c = texture2D(uTex, vU).rgb; float d = max(uLight.y, 0.0);
      c *= 0.66 + 0.4 * d; c *= 0.94 + 0.08 * vnoise(vW.xz * 2.0);
      gl_FragColor = vec4(grade(c, vW), 1.0); }`;

  // ---------- the ground texture: the 2D survey map, painted without the things that stand up in 3D ----------
  const TEX = 2048, TS = TEX / (BW + PAD * 2);
  function paintGround(seed) {
    const cv = document.createElement('canvas'); cv.width = TEX; cv.height = TEX;
    const c = cv.getContext('2d'); c.scale(TS, TS); c.translate(PAD, PAD);
    const r = srand(seed), F = { trees: [], houses: [], bushes: [] };
    c.fillStyle = '#e8dcbc'; c.fillRect(-PAD, -PAD, BW + PAD * 2, BH + PAD * 2);
    const fieldCols = ['#9bb07a', '#a9b979', '#b9b97e', '#8fa86f', '#c3b77d', '#a2ad6c', '#b6c08a', '#cdbd86'];
    c.fillStyle = '#a7b27c'; c.fillRect(0, 0, BW, BH);
    for (let i = 0; i < 150; i++) {
      const w = 40 + r() * 140, h = 30 + r() * 110, x = r() * BW - 20, y = r() * BH - 20, a = (r() - 0.5) * 0.5;
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = fieldCols[(r() * fieldCols.length) | 0]; c.globalAlpha = 0.75; c.fillRect(0, 0, w, h);
      if (r() < 0.5) { c.strokeStyle = 'rgba(80,90,50,.25)'; c.lineWidth = 1; for (let k = 6; k < h; k += 6) { c.beginPath(); c.moveTo(2, k); c.lineTo(w - 2, k); c.stroke(); } }
      c.restore();
    }
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(70,90,45,.55)'; c.lineWidth = 3; c.setLineDash([3, 4]);
    for (let i = 0; i < 26; i++) { c.beginPath(); const x = r() * BW, y = r() * BH; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 300, y + (r() - 0.5) * 220); c.stroke(); }
    c.setLineDash([]);
    c.strokeStyle = 'rgba(205,180,130,.9)'; c.lineWidth = 5;
    for (let i = 0; i < 5; i++) { c.beginPath(); let x = r() * BW, y = 0; c.moveTo(x, y); while (y < BH) { y += 60; x += (r() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
    c.strokeStyle = '#6f9fb4'; c.lineWidth = 13; c.lineCap = 'round';
    c.beginPath(); let rx = BW * (0.22 + r() * 0.1); c.moveTo(rx, -10);
    for (let y = 60; y <= BH + 40; y += 60) { rx += (r() - 0.5) * 90; c.quadraticCurveTo(rx + (r() - 0.5) * 80, y - 30, rx, y); }
    c.stroke(); c.strokeStyle = 'rgba(220,240,245,.35)'; c.lineWidth = 3; c.stroke();
    // villages: yards painted, houses stand up in 3D
    for (let v = 0; v < 7; v++) {
      const vx = r() * BW, vy = r() * BH; if (Math.abs(vx - BW / 2) < CELL * 2.2) continue;
      c.fillStyle = 'rgba(190,170,125,.55)'; c.beginPath(); c.ellipse(vx, vy, 42, 34, r(), 0, TAU); c.fill();
      for (let i = 0; i < 7; i++) F.houses.push({ x: vx + (r() - 0.5) * 60, y: vy + (r() - 0.5) * 50, a: (r() - 0.5) * 0.6, red: r() < 0.6 });
      for (let i = 0; i < 8; i++) F.bushes.push({ x: vx + (r() - 0.5) * 90, y: vy + (r() - 0.5) * 80, s: 4 + r() * 4 });
    }
    // woods: dark undergrowth painted, trees stand up in 3D
    for (let w = 0; w < 9; w++) {
      const wx = r() * BW, wy = r() * BH; if (Math.abs(wx - BW / 2) < CELL * 2.5) continue;
      c.fillStyle = 'rgba(60,80,40,.45)'; c.beginPath(); c.ellipse(wx, wy, 50, 38, 0, 0, TAU); c.fill();
      for (let i = 0; i < 26; i++) F.trees.push({ x: wx + (r() - 0.5) * 80, y: wy + (r() - 0.5) * 60, s: 5 + r() * 7, k: r() });
    }
    // No Man's Land: churned mud and craters (the trench lines get sandbags in 3D)
    const nx0 = SA.NML[0] * CELL, nx1 = (SA.NML[1] + 1) * CELL;
    const g = c.createLinearGradient(nx0 - 30, 0, nx1 + 30, 0); g.addColorStop(0, 'rgba(120,100,70,0)'); g.addColorStop(0.15, 'rgba(118,96,66,.9)'); g.addColorStop(0.85, 'rgba(118,96,66,.9)'); g.addColorStop(1, 'rgba(120,100,70,0)');
    c.fillStyle = g; c.fillRect(nx0 - 30, 0, nx1 - nx0 + 60, BH);
    for (let i = 0; i < 70; i++) { const x = nx0 + r() * (nx1 - nx0), y = r() * BH, s = 4 + r() * 11; const cg = c.createRadialGradient(x - s * 0.2, y - s * 0.2, 0, x, y, s); cg.addColorStop(0, 'rgba(55,42,28,.85)'); cg.addColorStop(0.7, 'rgba(80,62,42,.7)'); cg.addColorStop(1, 'rgba(160,138,100,.55)'); c.fillStyle = cg; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
    for (const tx of [nx0 - 8, nx1 + 8]) {
      c.strokeStyle = '#3e3022'; c.lineWidth = 7; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(tx, -5);
      for (let y = 0; y <= BH + 20; y += 20) c.lineTo(tx + ((y / 20) % 2 ? 8 : -8), y);
      c.stroke();
    }
    // airfields: a mown strip and landing marks
    for (const s of SA.SQUADRONS) {
      const L = SA.landingCells(s), xs = L.map(p => p[0]), ys = L.map(p => p[1]);
      const x0 = Math.min(...xs) * CELL - 10, y0 = Math.min(...ys) * CELL - 10, x1 = (Math.max(...xs) + 1) * CELL + 10, y1 = (Math.max(...ys) + 1) * CELL + 10;
      c.fillStyle = '#b7c590'; rr2(c, x0, y0, x1 - x0, y1 - y0, 14); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.setLineDash([8, 6]); rr2(c, x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8, 10); c.stroke(); c.setLineDash([]);
      for (const [x, y] of L) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx(x) - 12, cy(y) + 16); c.lineTo(cx(x) + 12, cy(y) + 16); c.moveTo(cx(x), cy(y) + 16); c.lineTo(cx(x), cy(y) + 4); c.stroke(); }
      const [kx, ky] = s.corner; c.fillStyle = 'rgba(150,140,110,.6)'; c.beginPath(); c.ellipse(cx(kx), cy(ky), 24, 20, 0, 0, TAU); c.fill();
    }
    // the grid, square names, frame and rulers
    c.strokeStyle = 'rgba(50,42,25,.22)'; c.lineWidth = 1.2;
    for (let i = 0; i <= W; i++) { c.beginPath(); c.moveTo(i * CELL, 0); c.lineTo(i * CELL, BH); c.stroke(); }
    for (let i = 0; i <= H; i++) { c.beginPath(); c.moveTo(0, i * CELL); c.lineTo(BW, i * CELL); c.stroke(); }
    c.font = '700 10px "Barlow Semi Condensed", "Arial Narrow", system-ui, sans-serif'; c.textBaseline = 'top'; c.fillStyle = 'rgba(40,32,18,.5)';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.fillText(SA.sqName(x, y), x * CELL + 4, y * CELL + 3);
    c.strokeStyle = '#3c3020'; c.lineWidth = 3; c.strokeRect(0, 0, BW, BH);
    c.fillStyle = '#3c3020'; c.font = '700 16px "Barlow Semi Condensed", "Arial Narrow", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let x = 0; x < W; x++) { c.fillText(String.fromCharCode(65 + x), cx(x), -16); c.fillText(String.fromCharCode(65 + x), cx(x), BH + 16); }
    for (let y = 0; y < H; y++) { c.fillText(String(y + 1), -17, cy(y)); c.fillText(String(y + 1), BW + 17, cy(y)); }
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '60,45,20' : '255,250,235'},${r() * 0.06})`; c.fillRect(r() * BW, r() * BH, 2, 2); }
    return { cv, F };
  }

  function Renderer3D(canvas, hooks) {
    const stage = canvas.parentElement;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    if (!gl) return null;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    ov.setAttribute('aria-label', canvas.getAttribute('aria-label') || 'The battlefield'); ov.setAttribute('role', 'img');
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.classList.add('three');
    const ctx = ov.getContext('2d');
    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = { p: gl.getAttribLocation(p, 'aP'), n: gl.getAttribLocation(p, 'aN'), c: gl.getAttribLocation(p, 'aC'), u: gl.getAttribLocation(p, 'aU') }, U = {};
      for (const k of ['uVP', 'uM', 'uTime', 'uLight', 'uEye', 'uFogC', 'uTint', 'uMode', 'uFogN', 'uFogF', 'uTex']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O), PG = program(VS_G, FS_G);
    let curP = null;
    const use = Pr => { if (curP === Pr) return; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); gl.useProgram(Pr.p); for (const k of ['p', 'n', 'c', 'u']) if (Pr.A[k] >= 0) gl.enableVertexAttribArray(Pr.A[k]); curP = Pr; frameUniforms(Pr); };
    const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 9 });
    function draw(m, model, tint, mode) {
      if (!m || !m.n) return; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, model || M.id()); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uMode, mode || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.38, 0.88, -0.3]);
    const FOG = [0.13, 0.095, 0.06];
    let vw = 1, vh = 1, dpr = 1, st = null, viewer = null, ui = {}, t = 0;
    let VP = M.id(), eye = [0, 20, 20], camF = [0, 0, -1], camR = [1, 0, 0], camU = [0, 1, 0]; const fovy = 0.62;
    const cam = { yaw: 0, pitch: 0.95, dist: 30, tx: W / 2, tz: H / 2, ty: { yaw: 0, pitch: 0.95, dist: 30, tx: W / 2, tz: H / 2 }, fitDist: 30, fitKey: '', auto: 1, mul: 1, box: null, zoomed: false, userMul: 1, user: false, fx: W / 2, fz: H / 2, follow: null, shake: 0, touched: false, homeSide: null, lastView: null };
    function frameUniforms(Pr) {
      const U = Pr.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, FOG); gl.uniform1f(U.uFogN, cam.dist * 1.0); gl.uniform1f(U.uFogF, cam.dist * 3.2);
    }
    // ---- the board, table and ground ----
    const board = (() => {
      const b = Builder(), wood = hex('#4a2f1a'), wood2 = hex('#5e3d22'), brass = hex('#c9a23f'), E = 0.32;
      const x0 = -P, x1 = W + P, z0 = -P, z1 = H + P;
      b.box((x0 + x1) / 2, -0.235, (z0 + z1) / 2, x1 - x0 + 0.02, 0.44, z1 - z0 + 0.02, hex('#d9cba6'));          // the map board under the paper
      // a raised wooden frame round the map
      b.box((x0 + x1) / 2, -0.17, z0 - E / 2, x1 - x0 + E * 2, 0.4, E, wood2, wood); b.box((x0 + x1) / 2, -0.17, z1 + E / 2, x1 - x0 + E * 2, 0.4, E, wood2, wood);
      b.box(x0 - E / 2, -0.17, (z0 + z1) / 2, E, 0.4, z1 - z0, wood2, wood); b.box(x1 + E / 2, -0.17, (z0 + z1) / 2, E, 0.4, z1 - z0, wood2, wood);
      for (const [x, z] of [[x0 - E / 2, z0 - E / 2], [x1 + E / 2, z0 - E / 2], [x0 - E / 2, z1 + E / 2], [x1 + E / 2, z1 + E / 2]]) b.box(x, 0.04, z, E + 0.02, 0.02, E + 0.02, brass);
      return b.data;
    })();
    const table = (() => { const b = Builder(), y = -0.37; b.quad([-40, y, 50], [W + 40, y, 50], [W + 40, y, -40], [-40, y, -40], [1, 1, 1]); return b.data; })();
    const groundVB = (() => { const x0 = -P, x1 = W + P, z0 = -P, z1 = H + P, v1 = (BH + PAD * 2) * TS / TEX; return buf(new Float32Array([x0, 0, z0, 0, 0, x1, 0, z0, 1, 0, x1, 0, z1, 1, v1, x0, 0, z0, 0, 0, x1, 0, z1, 1, v1, x0, 0, z1, 0, v1])); })();
    const tex = gl.createTexture();
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    let groundGid = null, feats = null, decoKey = null, decoMesh = null;
    function loadGround(gid) {
      const g = paintGround(gid); feats = g.F; groundGid = gid; decoKey = null;
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      // the mip chain is drawn by hand (some drivers' generateMipmap washes a canvas texture out to white)
      let lv = g.cv, level = 0;
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lv);
      while (lv.width > 1) { const n = document.createElement('canvas'); n.width = n.height = lv.width >> 1; const c2 = n.getContext('2d'); c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = 'high'; c2.drawImage(lv, 0, 0, n.width, n.height); lv = n; gl.texImage2D(gl.TEXTURE_2D, ++level, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lv); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    // trees, houses, trenches, tents and windsocks. Squares with a target that can be seen are kept clear (and only
    // those, so the scenery never gives a hidden target away); airfields and flak pits are always clear.
    function buildDeco(clearCells) {
      const D = Builder(), rnd = srand(groundGid * 3 + 7);
      const keep = new Set(clearCells);
      for (const s of SA.SQUADRONS) { keep.add(s.corner.join(',')); SA.landingCells(s).forEach(c => keep.add(c.join(','))); }
      for (const s of st.sq) for (const a of s.aa) keep.add(a.x + ',' + a.y);
      const blocked = (px, py) => px < 4 || py < 4 || px > BW - 4 || py > BH - 4 || keep.has(Math.floor(px / CELL) + ',' + Math.floor(py / CELL));
      const CON = [hex('#2f4a2c'), hex('#36552f'), hex('#2c4636')], DEC = [hex('#4d6a33'), hex('#5a7a38'), hex('#47612f'), hex('#627f3c')];
      for (const tr of feats.trees) {
        if (blocked(tr.x, tr.y)) continue; const x = tr.x / CELL, z = tr.y / CELL, s = 0.55 + tr.s / 12 * 0.6;
        D.push(M.T(x, 0, z)).push(M.Ry(tr.k * TAU)).push(M.S(s));
        if (tr.k < 0.35) { const c = CON[(tr.k * 30 | 0) % 3]; D.cyl(0, 0, 0, 0.025, 0.08, 4, hex('#4a3420'), 0.02); D.cyl(0, 0.05, 0, 0.13, 0.2, 6, c, 0); D.cyl(0, 0.16, 0, 0.09, 0.17, 6, shade(c, 1.12), 0); }
        else { const c = DEC[(tr.k * 40 | 0) % 4]; D.cyl(0, 0, 0, 0.022, 0.1, 4, hex('#4a3420'), 0.018); D.ball(0, 0.17, 0, 0.12, c, 6, 4); D.ball(0.05, 0.22, 0.03, 0.08, shade(c, 1.12), 5, 3); }
        D.pop(3);
      }
      for (const bu of feats.bushes) { if (blocked(bu.x, bu.y)) continue; D.ball(bu.x / CELL, 0.03, bu.y / CELL, bu.s / 70, hex('#5a6e3a'), 5, 3); }
      const WALL = [hex('#e6dcc4'), hex('#d8cba8'), hex('#c9b898')], ROOF = [hex('#a8533b'), hex('#94462f'), hex('#7c6c5c')];
      for (const h of feats.houses) {
        if (blocked(h.x, h.y)) continue; const x = h.x / CELL, z = h.y / CELL;
        D.push(M.T(x, 0, z)).push(M.Ry(-h.a)); D.gable(0, 0, 0, 0.2, 0.09, 0.14, 0.07, WALL[(h.x | 0) % 3], h.red ? ROOF[(h.y | 0) % 2] : ROOF[2]); D.box(0.06, 0.15, 0.03, 0.025, 0.05, 0.025, hex('#7a5a46')); D.pop(2);
      }
      // trenches: sandbag parapets along both zig-zag lines, with barbed-wire posts out in No Man's Land
      const nx0 = SA.NML[0] * CELL, nx1 = (SA.NML[1] + 1) * CELL, sand = [hex('#a89464'), hex('#94804f'), hex('#b5a06e')];
      for (const tx of [nx0 - 8, nx1 + 8]) {
        let prev = null;
        for (let y = 0; y <= BH; y += 20) { const pt = [(tx + ((y / 20) % 2 ? 8 : -8)) / CELL, Math.min(y, BH) / CELL]; if (prev) { const dx = pt[0] - prev[0], dz = pt[1] - prev[1], l = Math.hypot(dx, dz), a = Math.atan2(dz, dx); for (let k = 0; k < 3; k++) { const u = (k + 0.5) / 3, side = tx < BW / 2 ? -1 : 1; D.push(M.T(prev[0] + dx * u + side * 0.07, 0.025, prev[1] + dz * u)).push(M.Ry(-a)); D.box(0, 0, 0, l / 3 * 0.95, 0.05, 0.07, sand[(y / 20 + k) % 3 | 0]); D.pop(2); } } prev = pt; }
      }
      for (const wx of [nx0 + 18, nx1 - 18]) for (let y = 6; y < BH; y += 22) { const x = (wx + (rnd() - 0.5) * 4) / CELL, z = y / CELL; D.box(x, 0.05, z, 0.014, 0.1, 0.014, hex('#3a2e22')); D.push(M.T(x, 0.06, z + 0.17)).push(M.Rx(Math.PI / 2)); D.cyl(0, -0.17, 0, 0.03, 0.34, 5, hex('#4a443c'), 0.03, false); D.pop(2); }
      // airfields: a canvas hangar tent with a squadron stripe, and a windsock
      for (const s of SA.SQUADRONS) {
        const [kx, ky] = s.corner, x = kx + 0.5, z = ky + 0.5, col = hex(s.color), canvasC = hex('#ddd0ad');
        D.push(M.T(x - s.dir[0] * 0.05, 0, z - s.dir[1] * 0.05)).push(M.Ry(s.dir[0] * s.dir[1] > 0 ? Math.PI / 4 : -Math.PI / 4));
        D.gable(0, 0, 0, 0.62, 0.1, 0.5, 0.22, canvasC, canvasC); D.box(0, 0.33, 0, 0.64, 0.025, 0.06, col);
        D.quad([0.311, 0, 0.12], [0.311, 0, -0.12], [0.311, 0.18, -0.05], [0.311, 0.18, 0.05], hex('#3a3428'));
        D.pop(2);
        const wsx = x + s.dir[0] * 0.38, wsz = z - s.dir[1] * 0.34;
        D.cyl(wsx, 0, wsz, 0.012, 0.55, 5, hex('#cfc6b4'));
        D.push(M.T(wsx, 0.52, wsz)).push(M.Ry(0.6)).push(M.Rz(-Math.PI / 2 + 0.25)); D.cyl(0, 0, 0, 0.05, 0.22, 8, col, 0.025, false); D.box(0, 0.08, 0, 0.1, 0.03, 0.1, hex('#f2ece0')); D.pop(3);
      }
      return mesh(D.data);
    }
    // the mist over unexplored ground
    let mistKey = null, mistMesh = null;
    function buildMist(m) {
      const b = Builder(), y = 0.05, e = 0.04;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (m[yy * W + xx] === '0') b.quad([xx - e, y, yy - e], [xx - e, y, yy + 1 + e], [xx + 1 + e, y, yy + 1 + e], [xx + 1 + e, y, yy - e], [1, 1, 1]);
      return mesh(b.data);
    }
    // ---------- camera ----------
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.35, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look(e, c, [0, 1, 0])) }; };
    const portrait = () => (root.innerWidth || vw) / (root.innerHeight || vh) < 0.8; // the phone held upright (not the stage, which changes with the dock)
    const PITCH = [0.62, 0.98, 1.36]; let tiltI = 1;
    const defaultYaw = () => portrait() ? (cam.homeSide === 1 ? Math.PI / 2 : -Math.PI / 2) : 0;
    const FIT_PTS = (() => { const o = []; for (const [x, z] of [[-P - 0.3, -P - 0.3], [W + P + 0.3, -P - 0.3], [-P - 0.3, H + P + 0.3], [W + P + 0.3, H + P + 0.3], [W / 2, -P - 0.3], [W / 2, H + P + 0.3], [-P - 0.3, H / 2], [W + P + 0.3, H / 2]]) o.push([x, 0, z]); for (const [x, z] of [[0.5, 0.5], [W - 0.5, 0.5], [0.5, H - 0.5], [W - 0.5, H - 0.5]]) o.push([x, 1.3, z]); return o; })();
    function computeFit() {
      const yaw = cam.ty.yaw, pitch = cam.ty.pitch, key = yaw.toFixed(3) + pitch.toFixed(3) + vw + 'x' + vh; if (key === cam.fitKey) return; cam.fitKey = key;
      let lo = 3, hi = 200; const tx = W / 2, tz = H / 2;
      for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2, V = viewMat(yaw, pitch, d, tx, tz).VP; let ok = true; for (const p of FIT_PTS) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } if (Math.abs(v[0] / v[3]) > 0.97 || Math.abs(v[1] / v[3]) > 0.95) { ok = false; break; } } if (ok) hi = d; else lo = d; }
      cam.fitDist = hi;
      // small screens: allow zooming in a little (until a square is about 32 pixels across), and follow the action
      const V = viewMat(yaw, pitch, hi, tx, tz).VP, a = M.ap4(V, [tx - 0.5, 0, tz]), b2 = M.ap4(V, [tx + 0.5, 0, tz]), a2 = M.ap4(V, [tx, 0, tz - 0.5]), b3 = M.ap4(V, [tx, 0, tz + 0.5]);
      const px = Math.max(Math.hypot((a[0] / a[3] - b2[0] / b2[3]) * vw / 2, (a[1] / a[3] - b2[1] / b2[3]) * vh / 2), Math.hypot((a2[0] / a2[3] - b3[0] / b3[3]) * vw / 2, (a2[1] / a2[3] - b3[1] / b3[3]) * vh / 2));
      cam.auto = clamp(32 / Math.max(1, px), 1, 1.6);
      if (!cam.box) cam.mul = cam.auto; else cam.mul = clamp(cam.box, 1, cam.auto);
    }
    function updateCam(dt) {
      computeFit();
      const mulEff = cam.zoomed ? cam.userMul : cam.mul;
      cam.ty.dist = cam.fitDist / mulEff;
      if (!cam.user) {
        let fx = cam.fx, fz = cam.fz;
        if (busy() && cam.follow != null && shown[cam.follow]) { fx = shown[cam.follow].x / CELL; fz = shown[cam.follow].y / CELL; }
        const k = Math.max(0, 1 - 1 / Math.max(1, mulEff)), rx = (W / 2 + P) * k, rz = (H / 2 + P) * k;
        cam.ty.tx = clamp(fx, W / 2 - rx, W / 2 + rx); cam.ty.tz = clamp(fz, H / 2 - rz, H / 2 + rz);
      }
      const kk = 1 - Math.exp(-dt * 6), T2 = cam.ty;
      cam.yaw += wrapAng(T2.yaw - cam.yaw) * kk; cam.pitch += (T2.pitch - cam.pitch) * kk; cam.dist += (T2.dist - cam.dist) * kk; cam.tx += (T2.tx - cam.tx) * kk * 0.7; cam.tz += (T2.tz - cam.tz) * kk * 0.7;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e;
      camF = norm(sub(v.c, v.e)); camR = norm(cross(camF, [0, 1, 0])); camU = cross(camR, camF);
      const s = cam.shake * 0.004;
      VP = s > 0.0005 ? M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]], v.c, [0, 1, 0])) : v.VP;
      // the dock's facing buttons turn with the camera
      const q = Math.round(cam.yaw / (Math.PI / 8)); if (q !== cam.lastView) { cam.lastView = q; hooks.view && hooks.view(); }
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the board: a ray from the eye to the plane y = h
    function toBoard(sx, sy, h) {
      const nx = (sx / vw) * 2 - 1, ny = 1 - (sy / vh) * 2, th = Math.tan(fovy / 2), a = vw / vh;
      const d = norm([camF[0] + camR[0] * nx * th * a + camU[0] * ny * th, camF[1] + camR[1] * nx * th * a + camU[1] * ny * th, camF[2] + camR[2] * nx * th * a + camU[2] * ny * th]);
      if (Math.abs(d[1]) < 1e-5) return null; const k = ((h || 0) - eye[1]) / d[1]; if (k <= 0) return null;
      return [eye[0] + d[0] * k, eye[2] + d[2] * k];
    }
    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; cam.fitKey = '';
      if (!cam.touched) { cam.ty.yaw = defaultYaw(); }
    }
    function frameBox(b) {
      if (!b) { cam.box = null; cam.mul = cam.auto; return; }
      // fit the box (board pixels) on screen: how far in can we zoom?
      const w = (b.x1 - b.x0) / CELL + 2.2, h = (b.y1 - b.y0) / CELL + 2.2, span = Math.max(w * (portrait() ? 1.25 : 1) , h);
      cam.box = clamp((Math.max(W, H) + 1) / span, 1, cam.auto); cam.mul = cam.box;
      cam.fx = (b.x0 + b.x1) / 2 / CELL; cam.fz = (b.y0 + b.y1) / 2 / CELL; cam.user = false;
    }

    // ---------- what is shown, and the animations (replayed from the game's event queue) ----------
    const shown = {};
    const queue = []; let cur = null, curT = 0, lastSeq = 0;
    const parts = [], tracers = [], labels = [], rings = [], bombs = [];
    const clouds = Array.from({ length: 6 }, (_, i) => { const r = srand(i * 41 + 9); return { x: r() * W, z: r() * H, h: 2.3 + r() * 0.8, s: 0.8 + r() * 0.8, v: 0.08 + r() * 0.12 }; });
    function snap(p) {
      const s = shown[p.id] || (shown[p.id] = { bank: 0, pa: null });
      Object.assign(s, { x: cx(p.x), y: cy(p.y), ang: faceAng(p.face), alt: p.state === 'air' ? 1 : 0, scale: 1, roll: 0, pitch: 0, alpha: p.state === 'down' ? 0 : 1, state: p.state, fire: false });
      return s;
    }
    const tgtShown = {};
    const syncTargets = () => { for (const tg of st.targets || []) tgtShown[tg.id] = { seen: tg.seen, dead: tg.dead }; };
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) return;
      if (groundGid !== s.gid) loadGround(s.gid);
      if (!prev || prev.gid !== s.gid) {
        for (const k in shown) delete shown[k]; for (const k in tgtShown) delete tgtShown[k]; queue.length = 0; cur = null; lastSeq = s.fx.seq; s.planes.forEach(snap); syncTargets();
        const me = view != null && s.players[view] ? s.players[view].side : 0; cam.homeSide = me; cam.fx = me === 1 ? W - 4 : 4; cam.fz = H / 2; cam.follow = null; cam.box = null; if (!cam.touched) { cam.ty.yaw = defaultYaw(); cam.yaw = cam.ty.yaw; cam.ty.pitch = cam.pitch = PITCH[tiltI]; cam.fitKey = ''; computeFit(); cam.dist = cam.fitDist / cam.mul; }
        return;
      }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1 && lastSeq) { s.planes.forEach(snap); syncTargets(); lastSeq = s.fx.seq; return; }
      for (const tg of s.targets || []) if (!tgtShown[tg.id]) tgtShown[tg.id] = { seen: false, dead: false };
      if (!fresh.length && !busy()) syncTargets();
      for (const f of fresh) { play(f); lastSeq = f.seq; }
    }
    const busy = () => !!cur || queue.length > 0;
    // pacing (Andy's rule, Nov 29, 2026): every other player's flight (bots, people online or on this device) shows the
    // plane it picked, then its route and where it ends up, then the flight itself, slower than your own already-known
    // moves. "Fast bots" (menu) drops the extra beats and speeds the rest up. A tap skips a step, Skip the rest; a pause
    // (freeze) holds everything where it is.
    let seqHL = null, skipAll = false, frozen = false, playMine = false, playF = null;
    const fast = () => !!(hooks.fastBots && hooks.fastBots());
    const ownerOf = id => st.sq[st.planes[id].sq].owner;
    const pidOf = f => f.pid != null ? f.pid : f.p != null ? ownerOf(f.p) : f.a != null ? ownerOf(f.a) : null;
    const mineFx = f => { const pid = pidOf(f); return pid != null && !!(hooks.mine && hooks.mine(pid)); };
    const watch = () => !playMine && !fast();
    const step = (dur, start, tick, end, beatOK) => { const mine = playMine, kind = playF ? playF.kind : ''; queue.push({ kind, mine, beat: !!beatOK, nom: reduced && !beatOK ? Math.min(dur, 0.2) : dur, dur: reduced && !beatOK ? Math.min(dur, 0.2) : dur * (root.SA_TEST_SPEED || 1), start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) }); };
    const tell = (stage, f, text, xy) => hooks.seq && hooks.seq({ stage, kind: f.kind, pid: pidOf(f), seq: f.seq, mine: cur ? cur.mine : playMine, text, xy: xy ? [Math.round(xy.x), Math.round(xy.y)] : null, gt: +t.toFixed(3), dur: cur ? +cur.nom.toFixed(2) : 0 });
    // bring a few squares (board pixels) into view, unless the player has moved the camera themselves
    const show = pts => { if (cam.user || !pts.length) return; cam.follow = null; const xs = pts.map(q => q.x), ys = pts.map(q => q.y); frameBox({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }); };
    // a beat that only shows something: the plane picked, or its route and where it will end up
    const beat = (dur, stage, f, hl, text, pts) => step(dur, () => { seqHL = hl; show(pts || []); tell(stage, f, text, pts && pts[pts.length - 1]); }, null, () => { seqHL = null; }, true);
    const who = f => { const pid = pidOf(f); return pid != null && st.players[pid] ? st.players[pid].name : ''; };
    const sqn = id => SA.SQUADRONS[st.planes[id].sq].name;
    const S = id => shown[id] || snap(st.planes[id]);
    // world position of a shown plane
    const GROUND = WHEEL, FLY = 1.1;
    const planeY = s => GROUND + s.alt * FLY;
    const wpos = s => [s.x / CELL, planeY(s), s.y / CELL];
    const label = (text, x, y, color, dur, h) => labels.push({ text, x: x / CELL, z: y / CELL, h: h == null ? 1.9 : h, color: color || '#fff', t0: t, dur: dur || 1.4 });
    // the game explains itself: when an event's animation has played, tell the UI (its toast and counters follow the beat)
    function play(f) { const n0 = queue.length; play1(f); if (!hooks.flow) return; if (queue.length > n0) { const it = queue[queue.length - 1], e = it.end; it.end = () => { e(); hooks.flow(f); }; } else hooks.flow(f); }
    function play1(f) {
      playF = f; playMine = mineFx(f);
      if (f.kind === 'launch') {
        const p = S(f.p);
        if (watch()) beat(0.7, 'select', f, { sel: f.p }, `${who(f)}: the ${sqn(f.p)} plane takes off`, [{ x: p.x, y: p.y }]);
        step(0.85, () => { hooks.sound && hooks.sound('engine'); p.state = 'air'; label('Take off', p.x, p.y, '#fff2c8', 1, 1.6); },
          k => { p.alt = easeOut(k); p.scale = 0.9 + 0.1 * easeOut(k); p.pitch = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.42; if (k < 0.6) dust(p.x - Math.cos(p.ang) * 18, p.y - Math.sin(p.ang) * 18, 1); }, () => { p.alt = 1; p.scale = 1; p.pitch = 0; });
        return;
      }
      if (f.kind === 'roll') { step(reduced ? 0.3 : 1.15, () => hooks.dice && hooks.dice(f)); return; }
      if (f.kind === 'fly') {
        const p = S(f.p);
        const pts = [f.from].concat(f.path).map(([x, y]) => ({ x: cx(x), y: cy(y) }));
        const segT = watch() ? 0.42 : !playMine && fast() ? 0.2 : 0.26, dur = Math.max(watch() ? 0.9 : 0.3, (pts.length - 1) * segT);
        if (watch()) {
          const end = f.path[f.path.length - 1], dest = { x: end[0], y: end[1], land: !!f.land, face: f.face, path: f.path, risk: 0, from: f.from };
          const where = f.land ? 'lands' : `flies ${f.path.length} square${f.path.length === 1 ? '' : 's'} to ${SA.sqName(end[0], end[1])}`;
          beat(0.8, 'select', f, { sel: f.p }, `${who(f)}: the ${sqn(f.p)} plane`, [pts[0]]);
          // (a flight cut short by flak shows no route first: where it stops would give the gun away before it fires)
          if (!f.down) beat(0.9, 'target', f, { sel: f.p, dests: [dest], pick: dest }, `${who(f)}: the ${sqn(f.p)} plane ${where}`, pts);
        }
        const flakAt = {}; for (const fl of f.flak || []) flakAt[fl.i + 1] = fl;
        let lastIdx = 0;
        step(dur, () => { hooks.useDie && hooks.useDie(f.pid, f.die); hooks.sound && hooks.sound('engine'); if (!cam.user) hooks.follow && hooks.follow(f.p); tell('move', f, `${who(f)}: the ${sqn(f.p)} plane flies`, pts[pts.length - 1]); },
          k => {
            const u = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), a = u - i;
            const q = spline(pts, i, ease(a)), q2 = spline(pts, i, Math.min(1, ease(a) + 0.05));
            p.x = q.x; p.y = q.y;
            const want = Math.atan2(q2.y - q.y, q2.x - q.x);
            if (Math.hypot(q2.x - q.x, q2.y - q.y) > 0.01) p.ang = lerpAng(p.ang, want, 0.3);
            const idx = Math.floor(u + 0.5);
            if (idx !== lastIdx) { for (let j = lastIdx + 1; j <= idx; j++) if (flakAt[j]) { flakBurst(pts[j].x, pts[j].y, flakAt[j].hit, planeY(p)); label(flakAt[j].hit ? 'Flak hit!' : 'Flak missed', pts[j].x, pts[j].y, flakAt[j].hit ? '#ffb0a0' : '#f4ead2', 1.4, 2.1); } lastIdx = idx; }
            if (f.land) { const kk = Math.max(0, (u - (pts.length - 2)) / 1); p.alt = 1 - easeOut(Math.min(1, kk)); p.pitch = -Math.sin(Math.min(1, kk) * Math.PI) * 0.15; }
          },
          () => { const e = pts[pts.length - 1]; p.x = e.x; p.y = e.y; });
        if (f.down) { crash(f.p); return; }
        if (f.land) { step(0.35, () => { label('Landed', p.x, p.y, '#fff2c8', 1, 1.2); }, k => { p.ang = lerpAng(p.ang, faceAng(f.face), k); }, () => { p.alt = 0; p.pitch = 0; p.state = 'ground'; p.scale = 1; }); return; }
        const a0 = { v: 0 };
        step(0.3, () => { a0.v = p.ang; }, k => { p.ang = lerpAng(a0.v, faceAng(f.face), ease(k)); }, () => { p.ang = faceAng(f.face); });
        return;
      }
      if (f.kind === 'spot') {
        step(0.9, () => {
          hooks.sound && hooks.sound('ping');
          for (const id of f.targets) { const tg = st.targets[id]; tgtShown[id].seen = true; rings.push({ x: tg.x + 0.5, z: tg.y + 0.5, ground: true, t0: t, color: '#ffe08a' }); label(`${tg.kind === 'bridge' ? 'Bridge' : 'Factory'} spotted!`, cx(tg.x), cy(tg.y), '#ffe08a', 1.5, 1.0); }
          const tg = st.targets[f.targets[0]]; cam.fx = tg.x + 0.5; cam.fz = tg.y + 0.5; cam.follow = null;
        });
        return;
      }
      if (f.kind === 'bomb') {
        const a = S(f.p), tg = st.targets[f.target], x = cx(tg.x), y = cy(tg.y);
        let n = 0;
        step(1.1, () => { hooks.card && hooks.card(f.p, 'B' + f.v, 'Bombs away'); hooks.sound && hooks.sound('whoosh'); tgtShown[f.target].seen = true; cam.fx = tg.x + 0.5; cam.fz = tg.y + 0.5; cam.follow = null; },
          k => { a.alt = 1 - Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.45; a.pitch = -Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.35; if (n < 3 && k > n * 0.16) { const P0 = wpos(a); bombs.push({ a: [P0[0] + (n - 1) * 0.08, P0[1] - 0.12, P0[2]], b: [x / CELL + (n - 1) * 0.08, 0.05, y / CELL], t0: t, dur: reduced ? 0.15 : 0.4 }); n++; } },
          () => { a.alt = 1; a.pitch = 0; boom(x, y, 1.6); cam.shake = 16; hooks.sound && hooks.sound('boom'); tgtShown[f.target].dead = true; label(`${tg.kind === 'bridge' ? 'Bridge' : 'Factory'} destroyed!`, x, y, '#ffb0a0', 1.8, 1.3); });
        step(0.5);
        return;
      }
      if (f.kind === 'engage') {
        const a = S(f.a), d = S(f.d);
        const txt = { head: 'HEAD-ON!', tail: 'ON THE TAIL!', side: 'SIDE SHOT!' }[f.angle];
        step(0.9, () => { hooks.sound && hooks.sound('alarm'); rings.push({ id: f.a, t0: t, color: colorOf(f.a) }, { id: f.d, t0: t, color: colorOf(f.d) }); label(txt, (a.x + d.x) / 2, (a.y + d.y) / 2, '#ffe08a', 1.6, 2.1); cam.fx = (a.x + d.x) / 2 / CELL; cam.fz = (a.y + d.y) / 2 / CELL; cam.follow = null; });
        return;
      }
      if (f.kind === 'shot') {
        const a = S(f.a), d = S(f.d);
        step(0.75, () => { hooks.card && hooks.card(f.a, 'B' + f.v, f.reply ? 'Fires back' : 'Fires'); hooks.sound && hooks.sound('guns'); },
          () => { if (Math.random() < 0.6) { const A = wpos(a), D = wpos(d); tracers.push({ a: [A[0] + Math.cos(a.ang) * 0.32, A[1] + 0.05, A[2] + Math.sin(a.ang) * 0.32], b: [D[0] + (Math.random() - 0.5) * 0.35, D[1] + (Math.random() - 0.5) * 0.2, D[2] + (Math.random() - 0.5) * 0.35], t0: t }); if (Math.random() < 0.3) sparksW([D[0] + (Math.random() - 0.5) * 0.3, D[1], D[2] + (Math.random() - 0.5) * 0.3], 3); } });
        return;
      }
      if (f.kind === 'dodge') {
        const d = S(f.d), a0 = { x: 0, y: 0 };
        step(0.85, () => { hooks.card && hooks.card(f.d, 'R', 'Rolls out'); hooks.sound && hooks.sound('whoosh'); a0.x = d.x; a0.y = d.y; label('Missed!', d.x, d.y, '#d8f4ff', 1.4, 1.9); },
          k => { d.roll = ease(k) * TAU; const off = Math.sin(k * Math.PI) * 18; d.x = a0.x - Math.sin(d.ang) * off; d.y = a0.y + Math.cos(d.ang) * off; d.alt = 1 + Math.sin(k * Math.PI) * 0.15; }, () => { d.roll = 0; d.x = a0.x; d.y = a0.y; d.alt = 1; });
        return;
      }
      if (f.kind === 'loop') {
        // a real loop: nose up, over the top upside down, and down behind the other plane
        const p = S(f.p), o = S(f.other), from = { x: 0, y: 0, ang: 0 }, oFrom = { x: 0, y: 0 };
        const pl = st.planes[f.p], ol = st.planes[f.other];
        step(1.4, () => { hooks.card && hooks.card(f.p, 'L', 'Loops'); hooks.sound && hooks.sound('whoosh'); Object.assign(from, { x: p.x, y: p.y, ang: p.ang }); Object.assign(oFrom, { x: o.x, y: o.y }); label('LOOP!', p.x, p.y, '#ffe08a', 1.4, 2.4); },
          k => {
            const tx = cx(pl.x), ty = cy(pl.y), e = ease(k);
            p.x = from.x + (tx - from.x) * e; p.y = from.y + (ty - from.y) * e;
            p.alt = 1 + Math.sin(k * Math.PI) * 1.5; p.pitch = e * TAU; p.ang = from.ang;
            o.x = oFrom.x + (cx(ol.x) - oFrom.x) * e; o.y = oFrom.y + (cy(ol.y) - oFrom.y) * e;
          },
          () => { p.scale = 1; p.alt = 1; p.roll = 0; p.pitch = 0; p.ang = faceAng(pl.face); p.x = cx(pl.x); p.y = cy(pl.y); o.x = cx(ol.x); o.y = cy(ol.y); });
        return;
      }
      if (f.kind === 'cancel') { const a = S(f.a), d = S(f.d); step(0.6, () => { const A = wpos(a), D = wpos(d); sparksW([(A[0] + D[0]) / 2, (A[1] + D[1]) / 2, (A[2] + D[2]) / 2], 26); label('Both miss!', (a.x + d.x) / 2, (a.y + d.y) / 2, '#f4ead2', 1.4, 2.0); hooks.sound && hooks.sound('ping'); }); return; }
      if (f.kind === 'hold') { const a = S(f.a); step(0.5, () => label('Holds fire', a.x, a.y, '#f4ead2', 1.4, 1.9)); return; }
      if (f.kind === 'strafe') {
        const a = S(f.a), tg = S(f.t);
        if (watch()) beat(0.8, 'target', f, { sel: f.a, movable: [f.t] }, `${who(f)}: the ${sqn(f.a)} plane strafes the parked ${sqn(f.t)} plane`, [{ x: a.x, y: a.y }, { x: tg.x, y: tg.y }]);
        step(0.9, () => { hooks.card && hooks.card(f.a, 'B' + f.v, 'Strafes'); hooks.sound && hooks.sound('guns'); },
          k => { a.alt = 1 - Math.sin(k * Math.PI) * 0.6; a.pitch = -Math.sin(k * Math.PI) * 0.3; if (Math.random() < 0.6) { const A = wpos(a); tracers.push({ a: [A[0] + Math.cos(a.ang) * 0.3, A[1], A[2] + Math.sin(a.ang) * 0.3], b: [tg.x / CELL + (Math.random() - 0.5) * 0.45, 0.1, tg.y / CELL + (Math.random() - 0.5) * 0.45], t0: t }); } if (Math.random() < 0.3) dust(tg.x + (Math.random() - 0.5) * 30, tg.y + (Math.random() - 0.5) * 30, 1); },
          () => { a.alt = 1; a.pitch = 0; });
        return;
      }
      if (f.kind === 'down') {
        const p = S(f.p);
        if (f.ground) { step(0.8, () => { boom(p.x, p.y, 1.1); hooks.sound && hooks.sound('boom'); label('Destroyed', p.x, p.y, '#ffb0a0', 1.4, 1.2); }, k => { p.alpha = 1 - k; }, () => { p.state = 'down'; p.alpha = 0; }); return; }
        crash(f.p, f.by);
        return;
      }
      if (f.kind === 'over') { step(0.6, null, null, () => hooks.over && hooks.over(f)); }
    }
    function crash(id, by) {
      const p = S(id), from = { x: 0, y: 0, ang: 0 };
      step(1.6, () => { p.fire = true; Object.assign(from, { x: p.x, y: p.y, ang: p.ang }); hooks.sound && hooks.sound('dive'); if (by != null) label(st.planes[by].kills >= 2 ? 'Double Ace!' : st.planes[by].kills === 1 ? 'Ace!' : 'Shot down!', p.x, p.y, '#ffd36a', 1.8, 2.2); },
        k => { p.ang = from.ang + k * TAU * 1.4; p.roll = k * 2.2; p.pitch = -0.7 * easeOut(k); p.alt = 1 - k * k; p.x = from.x + Math.cos(from.ang) * 40 * k; p.y = from.y + Math.sin(from.ang) * 40 * k; const W0 = wpos(p); smokeW(W0, 1, 0.12); if (Math.random() < 0.6) fireW(W0, 1); },
        () => { boom(p.x, p.y, 1.3); cam.shake = 9; hooks.sound && hooks.sound('boom'); p.state = 'down'; p.alpha = 0; p.fire = false; p.roll = 0; p.pitch = 0; });
    }
    function spline(pts, i, a) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const a2 = a * a, a3 = a2 * a;
      const f = (v0, v1, v2, v3) => 0.5 * ((2 * v1) + (-v0 + v2) * a + (2 * v0 - 5 * v1 + 4 * v2 - v3) * a2 + (-v0 + 3 * v1 - 3 * v2 + v3) * a3);
      return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
    }
    const colorOf = id => SA.SQUADRONS[st.planes[id].sq].color;

    // ---------- particles (world units) ----------
    function part(p, v, life, kind, s, g) { parts.push({ p: p.slice(), v: v.slice(), life: 0, max: life, kind, s, g: g || 0 }); }
    const rnd = () => Math.random() - 0.5;
    function dust(x, y, n) { for (let i = 0; i < n; i++) part([x / CELL + rnd() * 0.15, 0.04, y / CELL + rnd() * 0.15], [rnd() * 0.4, 0.15, rnd() * 0.4], 0.8, 'dust', 0.07 + Math.random() * 0.06); }
    function smokeW(P0, n, sz) { for (let i = 0; i < n; i++) part([P0[0] + rnd() * 0.1, P0[1] + rnd() * 0.08, P0[2] + rnd() * 0.1], [rnd() * 0.15, 0.25 + Math.random() * 0.25, rnd() * 0.15], 1.6, 'smoke', (sz || 0.1) + Math.random() * 0.08); }
    function fireW(P0, n) { for (let i = 0; i < n * 3; i++) part([P0[0] + rnd() * 0.12, P0[1] + rnd() * 0.1, P0[2] + rnd() * 0.12], [rnd() * 0.4, 0.4 + Math.random() * 0.6, rnd() * 0.4], 0.45, 'fire', 0.05 + Math.random() * 0.06); }
    function sparksW(P0, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = (Math.random() - 0.2) * 1.4, v = 1 + Math.random() * 2.4; part(P0, [Math.cos(a) * v, e * v * 0.6 + 0.5, Math.sin(a) * v], 0.35 + Math.random() * 0.3, 'spark', 0.022 + Math.random() * 0.02, -4); } }
    function boom(x, y, k) { const P0 = [x / CELL, 0.12, y / CELL]; sparksW(P0, 30 * k); fireW([P0[0], 0.15, P0[2]], 10 * k); for (let i = 0; i < 14 * k; i++) part([P0[0] + rnd() * 0.2, 0.1, P0[2] + rnd() * 0.2], [rnd() * 1.2, 0.3 + Math.random() * 0.6, rnd() * 1.2], 1.8, 'smoke', 0.16 + Math.random() * 0.18); rings.push({ x: P0[0], z: P0[2], ground: true, boom: true, t0: t, color: '#ffcf70' }); }
    function flakBurst(x, y, hit, h) { const P0 = [x / CELL, h + 0.25, y / CELL]; for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, d = 0.15 + Math.random() * 0.4; part([P0[0] + Math.cos(a) * d, P0[1] + rnd() * 0.4, P0[2] + Math.sin(a) * d], [0, 0.05, 0], 1.4, 'flak', 0.14 + Math.random() * 0.12); } sparksW(P0, hit ? 24 : 8); hooks.sound && hooks.sound('flak'); cam.shake = Math.max(cam.shake, hit ? 6 : 3); }
    const sprite = (r, g, b, soft) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; };
    const SPR = { smoke: sprite(70, 66, 60, 0.5), dust: sprite(205, 188, 145, 0.45), flak: sprite(28, 25, 22, 0.55), fire: sprite(255, 160, 50, 0.3), spark: sprite(255, 236, 150, 0.2), cloud: sprite(255, 255, 250, 0.45) };

    // ---------- drawing ----------
    let lastT = performance.now(), vignette = null;
    function frame(now) {
      const rawDt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)), dt = frozen ? 0 : rawDt; lastT = now; t += dt;
      for (let g = 0, first = true; g < 400; g++, first = false) {
      if (!cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
      if (cur) { if (skipAll && !frozen) curT = cur.dur; else if (first && !frozen) curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && st) { st.planes.forEach(p => { const s = shown[p.id]; if (!s || s.state !== p.state || Math.abs(s.x - cx(p.x)) > 1 || Math.abs(s.y - cy(p.y)) > 1) snap(p); }); skipAll = false; hooks.idle && hooks.idle(); } } }
      if (!skipAll || frozen || (!cur && !queue.length)) break;
      }
      if (!busy()) skipAll = false;
      cam.shake *= 0.86;
      for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 3) c.x = -3; }
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; q.v[1] += q.g * dt; q.v[0] *= 0.98; q.v[2] *= 0.98; if (q.life > q.max) parts.splice(i, 1); }
      for (const id in shown) { const s = shown[id]; if (s.fire && Math.random() < 0.4) smokeW(wpos(s), 1, 0.1);
        // bank into turns: from how fast the heading is changing
        if (s.pa == null) s.pa = s.ang; const w = wrapAng(s.ang - s.pa) / Math.max(dt, 1e-3); s.pa = s.ang; const want = s.alt > 0.3 ? clamp(w * 0.32, -0.85, 0.85) : 0; s.bank += (want - s.bank) * Math.min(1, dt * 6); }
      updateCam(rawDt); const realUI = ui; if (seqHL) ui = seqHL; render3D(); render2D(); ui = realUI;
      root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    const mySide = () => viewer != null && st && st.players[viewer] ? st.players[viewer].side : null;
    // what to draw this frame, as (mesh, matrix, tint, mode) items; shadows come from the solid ones
    let solids = [];
    function planeMatrix(s, p) {
      const Pw = wpos(s), bob = s.alt > 0.5 && !busy() ? Math.sin(t * 1.7 + p.id) * 0.025 : 0;
      return chain(M.T(Pw[0], Pw[1] + bob, Pw[2]), M.Ry(-s.ang), M.Rz(s.pitch || 0), M.Rx((s.roll || 0) + (s.bank || 0)), M.S(1.08 * (s.scale || 1)));
    }
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pr of [PO, PG]) { curP = null; use(Pr); }
      draw(model('table', () => table), null, null, 2);
      draw(model('board', () => board));
      if (!st) return;
      // the map
      use(PG); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(PG.U.uTex, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, groundVB); gl.vertexAttribPointer(PG.A.p, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(PG.A.u, 2, gl.FLOAT, false, 20, 12); gl.drawArrays(gl.TRIANGLES, 0, 6);
      // scenery (rebuilt when a target becomes visible, so its square is clear)
      const side = mySide(), visT = (st.targets || []).filter(tg => tg.side === side || (tgtShown[tg.id] || tg).seen);
      const dk = groundGid + ':' + visT.map(tg => tg.id).join(',');
      if (dk !== decoKey) { decoKey = dk; decoMesh = buildDeco(visT.map(tg => tg.x + ',' + tg.y)); }
      solids = [];
      const add = (m, mat, tint, sh) => { draw(m, mat, tint); if (sh !== false) solids.push([m, mat]); };
      draw(decoMesh); solids.push([decoMesh, M.id()]);
      // flak pits: barrels grey once they've shown themselves to be duds
      for (const s of st.sq) for (const a of s.aa) {
        const x = a.x + 0.5, z = a.y + 0.5, sq = SA.SQUADRONS[s.id];
        add(model('flak' + s.id, () => flakModel(sq.color)), M.T(x, 0, z));
        const aim = sq.side === 0 ? 0 : Math.PI; add(model('barrel', barrelModel), chain(M.T(x, 0.1, z), M.Ry(-aim + (a.x * 7 + a.y) % 3 * 0.25 - 0.25)), a.shown && !a.hit ? [0.55, 0.55, 0.52, 1] : [0.2, 0.21, 0.19, 1]);
      }
      // targets: your own always; the enemy's once spotted (the same rule as the 2D map)
      for (const tg of st.targets || []) {
        const sh = tgtShown[tg.id] || { seen: tg.seen, dead: tg.dead };
        if (tg.side !== side && !sh.seen) continue;
        const x = tg.x + 0.5, z = tg.y + 0.5;
        if (tg.kind === 'bridge') add(model('bridge' + (sh.dead ? 'x' : ''), () => bridgeModel(sh.dead)), chain(M.T(x, 0, z), M.Ry(0.12 * ((tg.id % 3) - 1))));
        else { add(model('factory' + (sh.dead ? 'x' : ''), () => factoryModel(sh.dead)), chain(M.T(x, 0, z), M.Ry(0.15 * ((tg.id % 3) - 1)))); if (!sh.dead && Math.random() < 0.05) smokeW([x + 0.2, 0.66, z - 0.12], 1, 0.06); }
        if (sh.dead && Math.random() < 0.06) smokeW([x, 0.08, z], 1, 0.12);
        if (!sh.dead) add(model('pen' + tg.side, () => pennantModel(tg.side)), M.T(x - 0.38, 0, z + 0.36));
      }
      // wrecks of planes that went down
      for (const p of st.planes) {
        if (p.state !== 'down') continue; const s = shown[p.id]; if (s && s.alpha > 0.05) continue;
        const x = p.x + 0.5 + ((p.id * 13) % 20 - 10) / CELL, z = p.y + 0.5 + ((p.id * 7) % 16 - 8) / CELL;
        add(model('scorch', blobModel), chain(M.T(x, 0.006, z), M.S(0.34, 1, 0.26)), [0.12, 0.1, 0.08, 1], false);
        add(model('wreck' + p.sq, () => planeModel(SA.SQUADRONS[p.sq].color, true)), chain(M.T(x, 0.05, z), M.Ry(p.id * 1.3), M.Rz(-0.25), M.Rx(0.4)));
        if (Math.random() < 0.05) smokeW([x, 0.1, z], 1, 0.1);
      }
      // the planes
      const live = st.planes.map(p => ({ p, s: shown[p.id] })).filter(o => o.s && o.s.alpha > 0.01);
      for (const { p, s } of live) {
        const mat = planeMatrix(s, p), sq = SA.SQUADRONS[p.sq];
        const tint = s.alpha < 1 ? [1, 1, 1, s.alpha] : null;
        if (s.alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
        add(model('plane' + p.sq, () => planeModel(sq.color)), mat, tint);
        if (s.alpha < 1) gl.disable(gl.BLEND);
        if (s.alt < 0.05) add(model('prop', propModel), M.mul(mat, M.T(0.3, 0, 0)));
      }
      // shadows: everything solid, flattened onto the ground along the light (one darkening per pixel)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      const SH = SHADOW(0.004);
      for (const [m, mat] of solids) draw(m, M.mul(SH, mat), [0.06, 0.05, 0.02, 0.3], 1);
      gl.disable(gl.STENCIL_TEST);
      // unexplored enemy ground under drifting mist
      if (side != null && st.scout) { const mk = st.scout[side]; if (mk !== mistKey) { mistKey = mk; mistMesh = buildMist(mk); } draw(mistMesh, null, [1, 1, 1, 0.5], 3); }
      // where a plane can fly: tiles on the board
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      if (ui.dests) {
        const done = new Set(), fill = model('tile', () => tileModel(0.42, 0.12)), rim = model('tileRim', () => tileModel(0.42, 0.12, 0.045));
        gl.polygonOffset(-2, -4);
        for (const m of mergedDests()) {
          const key = m.x + ',' + m.y + (m.land ? 'L' : ''); if (done.has(key)) continue; done.add(key);
          const c = m.risk >= 100 ? [0.85, 0.2, 0.15] : m.land ? [1, 1, 1] : m.risk ? [1, 0.72, 0.3] : m.attack ? [1, 0.42, 0.3] : [1, 0.95, 0.72];
          const picked = ui.pick && ui.pick.x === m.x && ui.pick.y === m.y;
          const mat = M.T(m.x + 0.5, 0.02, m.y + 0.5);
          draw(fill, mat, c.concat(picked ? 0.5 : 0.2 + 0.06 * pulse), 1); draw(rim, mat, c.concat(0.95), 1);
        }
      }
      // under each flying plane: a ring on its square and a thin stalk up to it, so you can tell where it is
      for (const { p, s } of live) {
        if (s.alt < 0.08) continue; const col = hex(SA.SQUADRONS[p.sq].color), Pw = wpos(s);
        draw(model('mark', () => ringModel(0.2, 0.27)), M.T(Pw[0], 0.012, Pw[2]), col.concat(0.85 * s.alpha), 1);
        draw(model('stalk', stalkModel), chain(M.T(Pw[0], 0.012, Pw[2]), M.S(1, Math.max(0.01, Pw[1] - 0.13), 1)), col.concat(0.55 * s.alpha), 1);
      }
      // selection and "can move" rings
      for (const { p, s } of live) {
        const Pw = wpos(s), gy = s.alt < 0.08 ? 0.015 : 0.016;
        if (ui.sel === p.id) draw(model('selRing', () => ringModel(0.36, 0.45, true)), chain(M.T(Pw[0], gy, Pw[2]), M.Ry(t * 0.9)), [1, 0.86, 0.35, 0.95], 1);
        else if (ui.movable && ui.movable.includes(p.id)) draw(model('movRing', () => ringModel(0.34, 0.4)), M.T(Pw[0], gy, Pw[2]), [1, 0.95, 0.75, 0.4 + 0.4 * pulse], 1);
      }
      // the ghost of the plane where it will end up
      if (ui.pick && !ui.pick.land && ui.sel != null && st.planes[ui.sel]) {
        const pl = st.planes[ui.sel], g = { x: cx(ui.pick.x), y: cy(ui.pick.y), alt: 1, ang: faceAng(ui.pick.face), roll: 0, bank: 0, pitch: 0, scale: 1 };
        gl.depthMask(true); draw(model('plane' + pl.sq, () => planeModel(SA.SQUADRONS[pl.sq].color)), planeMatrix(g, pl), [1, 1, 1, 0.5 + 0.15 * Math.sin(t * 4)]); gl.depthMask(false);
      }
      // propellers: a spinning blur
      for (const { p, s } of live) {
        if (s.alt < 0.05) continue; const mat = M.mul(planeMatrix(s, p), M.T(0.305, 0, 0));
        draw(model('propDisc', () => discModel(0.15)), mat, [0.92, 0.9, 0.84, 0.28 * s.alpha], 1);
        draw(model('prop', propModel), M.mul(mat, M.Rx(t * 31 + p.id)), [1, 1, 1, 0.55 * s.alpha]);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function mergedDests() {
      const out = [], seen = {};
      for (const m0 of ui.dests) { const key = m0.x + ',' + m0.y + (m0.land ? 'L' : ''); if (seen[key]) continue; const same = ui.dests.filter(o => o.x === m0.x && o.y === m0.y && !!o.land === !!m0.land); seen[key] = 1; out.push(Object.assign({}, m0, { risk: Math.min(...same.map(o => o.risk)), attack: same.some(o => o.attack), bomb: same.some(o => o.bomb) })); }
      return out;
    }

    // ---------- the 2D layer: labels, arrows, tracers, smoke ----------
    let arrowSpots = [];
    const font = (w, px, fam) => `${w} ${px}px ${fam || '"Barlow Semi Condensed", "Arial Narrow", system-ui, sans-serif'}`;
    function pill(text, x, y, fs, bg, fg) { ctx.font = font(800, fs); const w = ctx.measureText(text).width + fs * 0.8, h = fs * 1.35; ctx.fillStyle = bg; rr2(ctx, x - w / 2, y - h / 2, w, h, h * 0.3); ctx.fill(); ctx.fillStyle = fg; ctx.fillText(text, x, y + 0.5); }
    function star(x, y, r, col) { ctx.fillStyle = col; ctx.strokeStyle = '#5a3c00'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.48, Math.min(vw, vh) * 0.4, vw / 2, vh * 0.48, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(20,12,4,0)'); vignette.addColorStop(1, 'rgba(20,12,4,0.4)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      arrowSpots = [];
      if (!st) return;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const cell = (() => { const a = project([cam.tx, 0, cam.tz]); return a ? a[2] : 40; })();
      const side = mySide();
      // flak guns: what you know about each (your own, and enemy guns once they have fired)
      if (cell > 14) for (const s of st.sq) for (const a of s.aa) {
        const own = side === SA.SQUADRONS[s.id].side, tag = a.shown ? (a.hit ? 'HIT' : 'DUD') : own ? (a.hit ? 'hit' : 'dud') : '?';
        const p = project([a.x + 0.5, 0.42, a.y + 0.5]); if (!p) continue; const fs = clamp(p[2] * 0.2, 9, 13);
        pill(tag, p[0], p[1], fs, a.shown ? (a.hit ? '#b3261e' : '#6b6b60') : own ? 'rgba(40,40,30,.8)' : 'rgba(40,30,20,.88)', '#fff');
      }
      // intents: where an enemy plane may go next turn (dashed, in its squadron's colour, with an arrowhead)
      if (ui.intents) for (const it of ui.intents) {
        const pts = [it.from].concat(it.path || [it.to]).map(([x, y]) => project([x + 0.5, 0.05, y + 0.5])).filter(Boolean); if (pts.length < 2) continue;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(20,14,6,.55)'; ctx.lineWidth = 6; ctx.setLineDash([]); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 18; ctx.stroke(); ctx.setLineDash([]);
        const a = pts[pts.length - 2], b = pts[pts.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = clamp(b[2] * 0.22, 8, 16);
        ctx.fillStyle = it.color; ctx.strokeStyle = 'rgba(20,14,6,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(ang) * r, b[1] + Math.sin(ang) * r); ctx.lineTo(b[0] + Math.cos(ang + 2.5) * r, b[1] + Math.sin(ang + 2.5) * r); ctx.lineTo(b[0] + Math.cos(ang - 2.5) * r, b[1] + Math.sin(ang - 2.5) * r); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (it.tag) pill(it.tag, b[0], b[1] + clamp(b[2] * 0.3, 12, 22), clamp(b[2] * 0.18, 9, 12), it.threat ? '#b3261e' : 'rgba(40,30,20,.88)', '#fff');
        ctx.restore();
      }
      // destination tags (land, flak, attack, bomb)
      if (ui.dests) for (const m of mergedDests()) {
        // with a square picked only its own tags show; on small squares the tile colour alone marks an untested gun
        if (ui.pick && !(ui.pick.x === m.x && ui.pick.y === m.y && !!ui.pick.land === !!m.land)) continue;
        const p = project([m.x + 0.5, 0.03, m.y + 0.5]); if (!p) continue; const fs = clamp(p[2] * 0.19, 9, 12);
        if (m.risk && m.risk < 100 && !m.land && !m.attack && !m.bomb && p[2] < 40 && !ui.pick) continue;
        if (m.attack) pill('ATTACK', p[0], p[1] - p[2] * 0.22, fs, '#b3261e', '#fff');
        else if (m.bomb) pill('BOMB', p[0], p[1] - p[2] * 0.22, fs, '#e07a1f', '#fff');
        if (m.land) pill('LAND', p[0], p[1] + p[2] * 0.2, fs, '#fff', '#2a1e0e');
        else if (m.risk >= 100) pill('FLAK', p[0], p[1] + p[2] * 0.2, fs, '#7c1f19', '#fff');
        else if (m.risk) pill('flak?', p[0], p[1] + p[2] * 0.2, fs, 'rgba(120,70,10,.85)', '#fff');
      }
      // the picked route, at flying height, with its shadow on the ground
      if (ui.pick && ui.sel != null && st.planes[ui.sel]) {
        const pl = st.planes[ui.sel], pk = ui.pick, pts = [pk.from || [pl.x, pl.y]].concat(pk.path).map(([x, y]) => ({ x: cx(x), y: cy(y) }));
        const line = [], gline = [];
        for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k <= 8; k++) { if (i && !k) continue; const q = spline(pts, i, k / 8), h = pk.land && i === pts.length - 2 ? GROUND + FLY * (1 - k / 8) : GROUND + FLY; const a = project([q.x / CELL, h, q.y / CELL]), g = project([q.x / CELL, 0.03, q.y / CELL]); if (a) line.push(a); if (g) gline.push(g); }
        ctx.lineCap = 'round';
        ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(30,24,12,.35)'; ctx.lineWidth = 3; ctx.beginPath(); gline.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.setLineDash([]); ctx.strokeStyle = 'rgba(30,24,12,.55)'; ctx.lineWidth = 6; ctx.beginPath(); line.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 40; ctx.strokeStyle = 'rgba(255,250,230,.95)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.setLineDash([]);
        // big arrows round the square, one for each way the plane can end up facing (tap one to fly)
        if (pk.arrows && !pk.land) {
          const c0 = project([pk.x + 0.5, GROUND + FLY, pk.y + 0.5]);
          if (c0) for (const ar of pk.arrows) {
            const [dx, dy] = SA.DIRS[ar.face], c1 = project([pk.x + 0.5 + dx * 0.5, GROUND + FLY, pk.y + 0.5 + dy * 0.5]); if (!c1) continue;
            const ang = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]), R0 = 21, d = Math.max(c0[2] * 0.95, R0 * 2.3), ax = c0[0] + Math.cos(ang) * d, ay = c0[1] + Math.sin(ang) * d;
            ctx.save(); ctx.translate(ax, ay);
            ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
            ctx.fillStyle = ar.attack ? 'rgba(200,57,47,.96)' : ar.sel ? 'rgba(255,240,200,.99)' : 'rgba(255,244,214,.93)'; ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.fill();
            ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#2a1e0e'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.rotate(ang); ctx.fillStyle = ar.attack ? '#fff' : '#2a1e0e'; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -11); ctx.lineTo(-2, 0); ctx.lineTo(-6, 11); ctx.closePath(); ctx.fill();
            ctx.restore();
            if (ar.turn || ar.attack) { const txt = (ar.attack ? { head: 'Head-on', tail: 'Tail', side: 'Side' }[ar.attack] : '') + (ar.turn ? (ar.attack ? ' · ' : '') + '−' + ar.turn : ''); pill(txt, ax, ay + R0 + 9, 11, ar.attack ? '#c8392f' : 'rgba(30,24,14,.88)', '#fff'); }
            arrowSpots.push({ ar, x: ax, y: ay, r: R0 });
          }
        }
      }
      // tracers
      ctx.globalCompositeOperation = 'lighter';
      for (let i = tracers.length - 1; i >= 0; i--) {
        const r2 = tracers[i], k = (t - r2.t0) / 0.2; if (k > 1) { tracers.splice(i, 1); continue; }
        const a = Math.max(0, k - 0.35), b = Math.min(1, k + 0.1), L = (u) => [r2.a[0] + (r2.b[0] - r2.a[0]) * u, r2.a[1] + (r2.b[1] - r2.a[1]) * u, r2.a[2] + (r2.b[2] - r2.a[2]) * u];
        const p = project(L(a)), q = project(L(b)); if (!p || !q) continue;
        ctx.strokeStyle = `rgba(255,236,150,${1 - k * 0.6})`; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      // falling bombs
      for (let i = bombs.length - 1; i >= 0; i--) { const bo = bombs[i], u = (t - bo.t0) / bo.dur; if (u > 1) { bombs.splice(i, 1); continue; } const P0 = [bo.a[0] + (bo.b[0] - bo.a[0]) * u, bo.a[1] + (bo.b[1] - bo.a[1]) * u * u, bo.a[2] + (bo.b[2] - bo.a[2]) * u], p = project(P0); if (!p) continue; ctx.fillStyle = '#1e1a16'; ctx.beginPath(); ctx.ellipse(p[0], p[1], Math.max(2, p[2] * 0.035), Math.max(3, p[2] * 0.06), 0, 0, TAU); ctx.fill(); }
      // rings: dogfight rings round planes, sightings and blasts on the ground
      for (let i = rings.length - 1; i >= 0; i--) {
        const g = rings[i], k = (t - g.t0) / (g.boom ? 0.6 : 1.1); if (k > 1) { rings.splice(i, 1); continue; }
        const s = g.id != null ? shown[g.id] : null, Pw = s ? wpos(s) : [g.x, 0.02, g.z], p = project(Pw); if (!p) continue;
        const r = ((g.boom ? 0.15 : 0.45) + k * (g.boom ? 0.95 : 0.4)) * p[2];
        ctx.strokeStyle = g.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = g.boom ? 6 : 4; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, g.ground ? r * Math.max(0.2, Math.sin(cam.pitch)) : r, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // smoke, dust, flak, fire and sparks (far ones first)
      const order = parts.map(q => ({ q, p: project(q.p) })).filter(o => o.p).sort((a, b) => b.p[3] - a.p[3]);
      for (const { q, p } of order) {
        const k = q.life / q.max, add = q.kind === 'fire' || q.kind === 'spark';
        const grow = q.kind === 'smoke' ? 1 + k * 1.6 : q.kind === 'dust' ? 1 + k : q.kind === 'flak' ? 0.6 + k * 0.9 : 1 - k * 0.5;
        const r = Math.max(1.5, q.s * p[2] * grow), al = q.kind === 'smoke' ? 0.55 * (1 - k) * Math.min(1, k * 6) : q.kind === 'flak' ? 0.85 * (1 - k) : q.kind === 'dust' ? 0.5 * (1 - k) : 1 - k;
        if (add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(SPR[q.kind], p[0] - r, p[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // ace stars over the planes
      for (const p of st.planes) { const s = shown[p.id]; if (!p.kills || !s || s.alpha < 0.5) continue; const q = project(wpos(s)); if (!q) continue; const r = clamp(q[2] * 0.11, 5, 8), y = q[1] - clamp(q[2] * 0.45, 14, 34); for (let i = 0; i < Math.min(2, p.kills); i++) star(q[0] + (i - (Math.min(2, p.kills) - 1) / 2) * r * 2.2, y, r, '#ffd24a'); }
      // high clouds drifting over (thin, so they never hide a plane)
      for (const c of clouds) { const p = project([c.x, c.h, c.z]); if (!p) continue; const r = p[2] * 0.55 * c.s; ctx.globalAlpha = 0.07; for (const [dx, dy, k] of [[0, 0, 1], [0.8, -0.2, 1.1], [1.6, 0.05, 0.85], [0.8, 0.25, 0.9]]) ctx.drawImage(SPR.cloud, p[0] + dx * r * 0.7 - r * k, p[1] + dy * r * 0.7 - r * k, r * 2 * k, r * 2 * k); ctx.globalAlpha = 1; }
      // floating labels
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const p = project([l.x, l.h, l.z]); if (!p) continue;
        const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] - 16 * k);
        ctx.font = '400 22px "Big Shoulders Stencil Display", Impact, "Barlow Semi Condensed", system-ui, sans-serif';
        const w = ctx.measureText(l.text).width + 20;
        ctx.fillStyle = 'rgba(30,24,14,.86)'; rr2(ctx, -w / 2, -16, w, 32, 6); ctx.fill(); ctx.strokeStyle = 'rgba(201,162,63,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1);
        ctx.restore();
      }
    }

    // ---------- input ----------
    function hitTest(sx, sy) {
      const hits = [];
      // the facing arrows come first, with a generous target
      if (ui.pick && arrowSpots.length) { let ba = null, bd = 1e9; for (const a of arrowSpots) { const d = Math.hypot(sx - a.x, sy - a.y); if (d < a.r * 1.4 && d < bd) { bd = d; ba = a.ar; } } if (ba) { hits.push({ kind: 'arrow', data: ba }); return hits; } }
      // squares: a ray from the eye onto the board, then the nearest reachable square
      if (ui.dests) {
        const g = toBoard(sx, sy, 0.02); let best = null, bd = 0.72;
        if (g) for (const m of ui.dests) { const d = Math.max(Math.abs(g[0] - (m.x + 0.5)), Math.abs(g[1] - (m.y + 0.5))); if (d < bd) { bd = d; best = m; } }
        if (!best) { let bs = 26; for (const m of ui.dests) { const p = project([m.x + 0.5, 0.02, m.y + 0.5]); if (!p) continue; const d = Math.hypot(sx - p[0], sy - p[1]); if (d < bs) { bs = d; best = m; } } }
        if (best) hits.push({ kind: 'dest', data: best });
      }
      // planes: in the air where they fly, or by the ring on the square under them
      let best = null, bd = 1e9;
      for (const p of st.planes) { const s = shown[p.id]; if (!s || s.alpha < 0.5) continue; const Pw = wpos(s); for (const q of [Pw, [Pw[0], 0.02, Pw[2]]]) { const pr = project(q); if (!pr) continue; const d = Math.hypot(sx - pr[0], sy - pr[1]), lim = Math.max(26, pr[2] * 0.5); if (d < lim && d < bd) { bd = d; best = p; } } }
      if (best) hits.push({ kind: 'plane', data: best });
      const g = toBoard(sx, sy, 0.02); if (g && g[0] >= 0 && g[1] >= 0 && g[0] < W && g[1] < H) hits.push({ kind: 'cell', data: { x: Math.floor(g[0]), y: Math.floor(g[1]) } });
      return hits;
    }
    let down = null, pinch = null; const ptrs = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomBy = f => { cam.touched = true; if (!cam.zoomed) { cam.zoomed = true; cam.userMul = cam.mul; } cam.userMul = clamp(cam.userMul * f, 0.8, 3.6); };
    const panBy = (dx, dy) => { cam.touched = true; cam.user = true; const s = cam.dist * 0.0016 * (700 / Math.max(400, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx = clamp(cam.ty.tx - (dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch))), -P, W + P); cam.ty.tz = clamp(cam.ty.tz + (dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch))), -P, H + P); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ } if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); const d0 = down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey }; if (hooks.onLook) d0.lt = setTimeout(() => { if (down === d0 && !d0.moved && !pinch && st) { d0.look = true; hooks.onLook(hitTest(sx, sy), sx, sy); } }, 520); });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [sx, sy]);
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomBy(d / Math.max(1, pinch.d)); pinch.d = d; panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (!down) { if (e.pointerType === 'mouse' && hooks.onHover && st) hooks.onHover(hitTest(sx, sy), sx, sy); return; }
      if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) down.moved = true;
      if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.touched = true; cam.ty.yaw -= dx * 0.008; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.005, 0.38, 1.48); } }
      down.lx = sx; down.ly = sy;
    });
    ov.addEventListener('pointerup', e => { ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; down = null; return; } const d = down; down = null; if (d) clearTimeout(d.lt); if (!d || d.moved || d.look || !st) return; const [sx, sy] = local(e); hooks.onTap && hooks.onTap(hitTest(sx, sy), sx, sy); });
    ov.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; if (down) clearTimeout(down.lt); down = null; });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.onHover) hooks.onHover([], 0, 0); });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    return {
      three: true, hitTest, setState, resize, busy, frameBox, toScreen: (x, y) => { const p = project([x / CELL, 0, y / CELL]); return p ? { x: p[0], y: p[1] } : { x: -1, y: -1 }; }, drawPlane: Base.drawPlane, CELL,
      zoom: f => zoomBy(f), reset() { cam.zoomed = false; cam.user = false; }, follow(id) { cam.follow = id; }, focus(x, y) { cam.fx = x / CELL; cam.fz = y / CELL; }, release() { cam.user = false; },
      rotate: d => { cam.touched = true; cam.ty.yaw += d; }, tilt() { cam.touched = true; tiltI = (tiltI + 1) % PITCH.length; cam.ty.pitch = PITCH[tiltI]; },
      fit() { cam.touched = false; cam.zoomed = false; cam.user = false; tiltI = 1; cam.ty.pitch = PITCH[1]; cam.ty.yaw = defaultYaw(); },
      // the screen angle of a compass direction (for the dock's facing buttons)
      faceAngle(face) { const [dx, dy] = SA.DIRS[face], a = project([cam.tx, 0, cam.tz]), b = project([cam.tx + dx, 0, cam.tz + dy]); return a && b ? Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) * (Math.PI / 4) : faceAng(face); },
      freeze: on => { frozen = !!on; }, skip: all => { if (!busy() || frozen) return; if (all) skipAll = true; else if (cur) curT = cur.dur; },
      watching: () => !!(cur ? !cur.mine : queue.length && !queue[0].mine), skipping: () => skipAll, aimAt: () => cam.user ? null : [cam.fx * CELL, cam.fz * CELL], step: () => cur ? { kind: cur.kind, beat: cur.beat, k: curT / cur.dur, q: queue.length, t } : { q: queue.length, t },
      _debug: { cam, shown, project, toBoard, parts: () => parts.length, ui: () => ui }
    };
  }

  function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }
  const use3D = hasWebGL() && !/[?&]flat=1/.test(root.location ? root.location.search : '');
  root.SARender = Object.assign({}, Base, {
    Renderer(canvas, hooks) { const r = use3D ? Renderer3D(canvas, hooks) : null; return r || Base.Renderer(canvas, hooks); },
    Renderer2D: Base.Renderer, is3D: use3D
  });
})(typeof window !== 'undefined' ? window : globalThis);
