/* Breach Line: the board in real 3D (WebGL 1, no libraries).
 * An ocean rift at night: a glowing wound in the sea floor at the centre, terraced rings of Deep, Trench, Shelf and
 * Shallows under dark water, a concrete sea wall in six sections, and six lit coastal cities with their docks.
 * Giant bugs wade outward through the water; three giant mechs in orange, white and violet wade among them.
 * A raid cuts to the hive cavern below: Nhal-Varu, the Hive Mother, with her three coloured claws, brood heart and core.
 * Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan; the 🎯 button resets the view.
 * Labels, health bars and particles sit on a 2D layer on top. Everything plays from the engine's fx queue, so every
 * screen in an online room sees the same beats. API: BLRender3D.Renderer(canvas, hooks) (null without WebGL). */
(function (root) {
  'use strict';
  const BL = root.BL, TAU = Math.PI * 2, NS = 6;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- matrix kit (column-major) ----------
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
    ap4(m, p) { const [x, y, z] = p, w = p.length > 3 ? p[3] : 1; return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w, m[3] * x + m[7] * y + m[11] * z + m[15] * w]; },
    inv(a) {
      const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      return [(a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
        (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
        (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
        (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d];
    }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const rgb = (r, g, b) => [r / 255, g / 255, b / 255];
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, easeOut = k => 1 - Math.pow(1 - k, 3), easeIn3 = k => k * k * k;
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  // flat-shaded triangle builder: 10 floats a vertex (position, normal, colour, material: 0 painted, 1 metal, 2 glowing)
  function Builder() {
    // material channel: mat (0 painted, 1 metal, 2 glowing) + 4 * anim (0 none, 1 leg, 2 jaw, 3 breathe, 4 wing, 5 tail, 6 pulse, 7 bob);
    // the vertex shader moves animated vertices, so a whole creature stays one merged mesh (one draw call)
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const nrmOf = m => { const i = M.inv(m); return [i[0], i[4], i[8], 0, i[1], i[5], i[9], 0, i[2], i[6], i[10], 0, 0, 0, 0, 1]; };
    const b = {
      data: d, mat: 0, anim: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat + 4 * b.anim; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      // a triangle with its own (local) vertex normals: smooth organic surfaces
      triN(a, bb, c, na, nb, nc, col) { const m = top(), N = nrmOf(m), mt = b.mat + 4 * b.anim; let V = [[M.ap(m, a), norm(M.ap(N, na))], [M.ap(m, bb), norm(M.ap(N, nb))], [M.ap(m, c), norm(M.ap(N, nc))]]; const fn = cross(sub(V[1][0], V[0][0]), sub(V[2][0], V[0][0])), av = [V[0][1][0] + V[1][1][0] + V[2][1][0], V[0][1][1] + V[1][1][1] + V[2][1][1], V[0][1][2] + V[1][1][2] + V[2][1][2]]; if (dot(fn, av) < 0) V = [V[0], V[2], V[1]]; for (const [P, n] of V) d.push(P[0], P[1], P[2], n[0], n[1], n[2], col[0], col[1], col[2], mt); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.12); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.9)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.9)); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const Pp = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [Pp(-w / 2, 0, dp / 2), Pp(w / 2, 0, dp / 2), Pp(w / 2, 0, -dp / 2), Pp(-w / 2, 0, -dp / 2)], c = [Pp(-tw / 2, h, td / 2), Pp(tw / 2, h, td / 2), Pp(tw / 2, h, -td / 2), Pp(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.1)); b.quad(a[3], a[2], a[1], a[0], shade(col, 0.6)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, tMax) { seg = seg || 7; const R = rings || 5, TM = tMax || Math.PI, Nn = (t, a) => [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], Pp = (t, a) => { const n = Nn(t, a); return [x + n[0] * r, y + n[1] * r, z + n[2] * r]; };
        const q = (t0, a0, t1, a1) => b.triN(Pp(t0, a0), Pp(t0, a1), Pp(t1, a1), Nn(t0, a0), Nn(t0, a1), Nn(t1, a1), col), q2 = (t0, a0, t1, a1) => b.triN(Pp(t0, a0), Pp(t1, a1), Pp(t1, a0), Nn(t0, a0), Nn(t1, a1), Nn(t1, a0), col);
        for (let i = 0; i < R; i++) { const t0 = i / R * TM, t1 = (i + 1) / R * TM; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i > 0) q(t0, a0, t1, a1); if (i < R - 1 || TM < Math.PI) q2(t0, a0, t1, a1); } } },
      // a dome (upper half of an ellipsoid): carapace plates
      dome(x, y, z, sx, sy, sz, col, seg, rings) { b.push(M.mul(M.T(x, y, z), M.S(sx, sy, sz))); b.ball(0, 0, 0, 1, col, seg || 10, rings || 4, Math.PI / 2); b.pop(); },
      // a smooth tapered limb between two points (round section)
      seg(a, c, r0, r1, col, n) { const dv = sub(c, a), L = Math.hypot(dv[0], dv[1], dv[2]) || 1e-6, yaw = Math.atan2(dv[0], dv[2]), pitch = Math.atan2(Math.hypot(dv[0], dv[2]), dv[1]); n = n || 6; b.push(M.mul(M.T(a[0], a[1], a[2]), M.mul(M.Ry(yaw), M.Rx(pitch)))); for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, N0 = [Math.cos(a0), 0, Math.sin(a0)], N1 = [Math.cos(a1), 0, Math.sin(a1)], p0 = [N0[0] * r0, 0, N0[2] * r0], p1 = [N1[0] * r0, 0, N1[2] * r0], q0 = [N0[0] * r1, L, N0[2] * r1], q1 = [N1[0] * r1, L, N1[2] * r1]; b.triN(p1, p0, q0, N1, N0, N0, col); b.triN(p1, q0, q1, N1, N0, N1, col); if (r1 > 0.004) b.tri([0, L, 0], q1, q0, shade(col, 1.05)); } b.pop(); },
      // a curved horn/mandible/blade: a chain of tapered segments bending by 'bend' (radians) toward 'side'
      horn(a, dir, len, r, bend, side, col, n) { let P = a.slice(), D = norm(dir); const k = n || 4, ax = norm(cross(D, side || [0, 1, 0])); for (let i = 0; i < k; i++) { const r0 = r * (1 - i / k), r1 = r * (1 - (i + 1) / k); const Q = [P[0] + D[0] * len / k, P[1] + D[1] * len / k, P[2] + D[2] * len / k]; b.seg(P, Q, Math.max(0.003, r0), Math.max(0.002, r1 * 0.9), col, 5); P = Q; const c = Math.cos(bend / k), s2 = Math.sin(bend / k), cr = cross(ax, D); D = norm([D[0] * c + cr[0] * s2, D[1] * c + cr[1] * s2, D[2] * c + cr[2] * s2]); } return P; },
      // an ellipsoid (sx, sy, sz radii)
      egg(x, y, z, sx, sy, sz, col, seg, rings) { b.push(M.mul(M.T(x, y, z), M.S(sx, sy, sz))); b.ball(0, 0, 0, 1, col, seg, rings); b.pop(); },
      // a limb between two points with a square section
      limb(a, c, w, col) { const dv = sub(c, a), L = Math.hypot(dv[0], dv[1], dv[2]) || 1e-6, mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]; const yaw = Math.atan2(dv[0], dv[2]), pitch = Math.atan2(Math.hypot(dv[0], dv[2]), dv[1]); b.push(M.mul(M.T(mid[0], mid[1], mid[2]), M.mul(M.Ry(yaw), M.Rx(pitch)))); b.box(0, 0, 0, w, L, w, col); b.pop(); },
      spike(base, tip, w, col) { const [x, y, z] = base; b.tri([x - w, y, z], [x + w, y, z], tip, col); b.tri([x + w, y, z], [x, y, z + w], tip, shade(col, 0.85)); b.tri([x, y, z + w], [x - w, y, z], tip, shade(col, 0.7)); b.tri([x, y, z - w], [x + w, y, z], tip, shade(col, 0.95)); b.tri([x - w, y, z], [x, y, z - w], tip, shade(col, 0.8)); }
    };
    return b;
  }

  // ---------- the board's geometry ----------
  const RC = [1.9, 3.55, 5.2, 6.85, 9.35];      // ring centres
  const RB = [1.05, 2.72, 4.38, 6.03, 7.75];      // inner edge of each ring (the wall stands at 7.95)
  const WALL_R = 7.98, LAND_R = 8.35;
  const FLOOR = [-0.42, -0.34, -0.26, -0.17];     // sea floor under each ring
  const SECT = [rgb(220, 64, 52), rgb(64, 190, 96), rgb(56, 128, 232)];
  const SECT_HEX = ['#e8483a', '#46c46a', '#3f8cff'];
  const angOf = (s, f) => (s + (f == null ? 0.5 : f)) * TAU / NS - TAU / 4 - TAU / 12;
  const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  function floorAt(x, z) {
    const r = Math.hypot(x, z);
    if (r < RB[0]) return -0.6 - 2.2 * smooth(RB[0], 0.25, r);
    if (r > WALL_R + 0.15) return landAt(x, z);
    for (let i = 3; i >= 0; i--) if (r >= RB[i]) { const nxt = i < 3 ? FLOOR[i + 1] : -0.1; const edge = i < 3 ? RB[i + 1] : WALL_R; return lerp(FLOOR[i], nxt, smooth(edge - 0.45, edge, r)) + (fbm(x * 0.9, z * 0.9) - 0.5) * 0.06; }
    return FLOOR[0];
  }
  function landAt(x, z) { const r = Math.hypot(x, z); return -0.08 + 0.36 * smooth(WALL_R + 0.15, LAND_R + 0.55, r) + (fbm(x * 0.35 + 3, z * 0.35) - 0.45) * 0.5 * smooth(LAND_R + 1.5, 13, r) + smooth(12, 17, r) * 0.9; }
  const groundAt = (x, z) => Math.max(floorAt(x, z), -0.6);
  const cityPos = s => { const [x, z] = polar(angOf(s), 10.35); return [x, landAt(x, z), z]; };
  const dockPos = s => { const [x, z] = polar(angOf(s, 0.7), 8.75); return [x, 0, z]; };
  const BUG_SLOTS = [[0.5, 0], [0.33, 0.28], [0.67, 0.28], [0.33, -0.28], [0.67, -0.28], [0.2, 0.05], [0.8, 0.05], [0.5, 0.5], [0.5, -0.5], [0.2, 0.5], [0.8, 0.5], [0.2, -0.5], [0.8, -0.5], [0.42, 0.12], [0.58, -0.12]];
  function slotPos(s, r, i, mech) {
    let fa, fr;
    if (mech) { fa = [0.5, 0.3, 0.7][i % 3]; fr = r === 4 ? -0.3 : 0.62; }
    else { const q = BUG_SLOTS[i % BUG_SLOTS.length]; fa = q[0]; fr = q[1] * (r === 0 ? 0.75 : 1) + (i >= BUG_SLOTS.length ? 0.1 : 0); }
    const span = r === 0 ? 0.55 : 0.8; fa = 0.5 + (fa - 0.5) * span;
    const rad = RC[r] + fr * (r === 4 ? 0.5 : 0.62);
    const [x, z] = polar(angOf(s, fa), rad);
    const y = r === 4 ? (mech ? 0.0 : landAt(x, z)) : 0;
    return [x, y, z];
  }

  // ---------- colours ----------
  const C = {
    chit: rgb(62, 40, 78), chit2: rgb(104, 62, 128), eye: rgb(120, 255, 236), bone: rgb(220, 206, 180), steel: rgb(120, 128, 140), dark: rgb(34, 38, 46),
    acid: rgb(150, 255, 90), ember: rgb(255, 140, 40), wing: rgb(190, 220, 255), rust: rgb(150, 60, 40), iron: rgb(70, 80, 96), seam: rgb(80, 255, 220), plum: rgb(120, 40, 120),
    concrete: rgb(150, 152, 150), concrete2: rgb(118, 120, 122), win: rgb(255, 214, 130), winC: rgb(170, 220, 255), tower: rgb(70, 78, 92), tower2: rgb(92, 100, 116)
  };

  // ---------- bug models (one unit tall-ish; scaled per kind) ----------
  // Real creature silhouettes: segmented glossy carapace (metal material, so it catches the light), jointed legs (anim 1:
  // the shader walks them), mandibles that clack (anim 2), bellies that breathe (anim 3), wings that beat (anim 4),
  // tails that sway (anim 5), sacs and pustules that pulse (anim 6). +z is the front.
  function legRow(b, n, o) {
    const sv = b.anim, sm = b.mat; b.anim = 1; b.mat = o.mat || 0;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, z = lerp(o.z0, o.z1, u), sp = (0.5 - u) * (o.splay == null ? 0.8 : o.splay);
      for (const sd of [-1, 1]) {
        const hip = [sd * o.rx, o.y, z], knee = [sd * (o.rx + o.len * 0.45), o.y + o.len * (o.lift == null ? 0.55 : o.lift), z + sp * o.len * 0.45], foot = [sd * (o.rx + o.len * 0.95), 0.0, z + sp * o.len];
        const sg = o.w < 0.05 ? 4 : 5; b.seg(hip, knee, o.w, o.w * 0.8, o.col, sg); if (o.w >= 0.05) b.ball(knee[0], knee[1], knee[2], o.w * 0.85, shade(o.col, 1.2), 5, 3);
        b.seg(knee, foot, o.w * 0.75, o.w * 0.12, shade(o.col, 0.78), sg);
        if (o.spur) b.seg(knee, [knee[0] + sd * o.w * 1.6, knee[1] + o.w * 2.2, knee[2]], o.w * 0.35, 0.002, C.bone, 4);
      }
    }
    b.anim = sv; b.mat = sm;
  }
  function mandibles(b, x, y, z, size, col, spread) {
    const sv = b.anim; b.anim = 2;
    for (const sd of [-1, 1]) { const tip = b.horn([sd * x, y, z], [sd * (spread || 0.35), -0.15, 1], size, size * 0.16, -sd * 1.5, [1, 0, 0], col, size > 0.2 ? 4 : 3); b.seg([sd * x * 0.9, y - size * 0.05, z + size * 0.25], [sd * x * 0.3, y - size * 0.1, z + size * 0.5], size * 0.04, 0.003, C.bone, 4); void tip; }
    b.anim = sv;
  }
  function eyes(b, x, y, z, r, col, n) { const sm = b.mat; b.mat = 2; for (const sd of [-1, 1]) for (let i = 0; i < (n || 1); i++) b.ball(sd * (x + i * r * 1.1), y + (i % 2) * r * 0.9, z - i * r * 0.6, r * (1 - i * 0.2), col, r > 0.04 ? 7 : 5, r > 0.04 ? 4 : 3); b.mat = sm; }
  // a membrane wing: a rounded outline fanned from the root, darker at the edge, with glowing veins (anim 4: it beats)
  function wing(b, root, sd, L, W, sweep, lift, col, vein, spot) {
    const n = 9, P = (u, v) => [root[0] + sd * u * L, root[1] + lift * u + Math.sin(u * Math.PI) * 0.02, root[2] - sweep * u + v], out = [];
    for (let i = 0; i <= n; i++) { const u = i / n; out.push(P(u, 0.12 * W * Math.sin(u * Math.PI) - (u > 0.85 ? (u - 0.85) * W * 1.6 : 0))); }
    for (let i = n; i >= 0; i--) { const u = i / n; out.push(P(u, -W * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5 + 0.0001), 0.8) * (1 - 0.35 * u))); }
    const c0 = P(0.18, -W * 0.25), edge = shade(col, 0.6), sv = b.anim; b.anim = 4;
    for (let i = 0; i < out.length - 1; i++) b.tri(c0, out[i], out[i + 1], col, edge, edge);
    b.mat = 2; for (const k of [3, 6, n, n + 4, n + 7]) b.seg(c0, out[Math.min(out.length - 1, k)], 0.006 * L, 0.002, vein, 3);
    if (spot) { const e = P(0.62, -W * 0.38); b.push(M.T(e[0], e[1] + 0.006, e[2])); b.ball(0, 0, 0, W * 0.16, shade(spot, 0.7), 8, 2, Math.PI / 2); b.ball(0, 0.004, 0, W * 0.06, rgb(255, 220, 150), 6, 2, Math.PI / 2); b.pop(); }
    b.mat = 0; b.anim = sv;
  }
  // a row of overlapping carapace plates along the body (glossy), with glowing seams between them
  function plates(b, n, o) {
    const sm = b.mat;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, z = lerp(o.z0, o.z1, u), bulge = 1 - Math.pow(Math.abs(u - (o.peak == null ? 0.5 : o.peak)) * 1.6, 2) * 0.45;
      b.mat = 1; b.dome(0, o.y + (o.rise || 0) * bulge, z, o.sx * bulge, o.sy * bulge, o.sz, i % 2 ? o.col : shade(o.col, 1.15), o.seg || 10, 4);
      if (o.seam && i) { b.mat = 2; b.seg([-o.sx * bulge * 0.92, o.y + 0.005, z + o.sz * 0.55], [o.sx * bulge * 0.92, o.y + 0.005, z + o.sz * 0.55], o.sy * 0.06, o.sy * 0.06, o.seam, 4); }
    }
    b.mat = sm;
  }
  function crawlerOne(b, x, z, ry) {
    b.push(M.mul(M.T(x, 0, z), M.Ry(ry)));
    legRow(b, 3, { rx: 0.05, y: 0.15, len: 0.24, w: 0.02, col: C.chit, z0: 0.11, z1: -0.1, splay: 1.2, lift: 0.6 });
    b.anim = 3; b.egg(0, 0.14, -0.13, 0.11, 0.08, 0.15, C.chit2, 8, 5); b.anim = 0;
    plates(b, 3, { y: 0.15, z0: -0.2, z1: -0.04, sx: 0.115, sy: 0.07, sz: 0.07, col: rgb(84, 52, 110), seam: rgb(170, 90, 255), seg: 6 });
    b.mat = 1; b.egg(0, 0.16, 0.07, 0.085, 0.07, 0.085, rgb(78, 48, 100), 7, 4);
    b.egg(0, 0.15, 0.17, 0.07, 0.06, 0.065, C.chit, 7, 4); b.mat = 0;
    mandibles(b, 0.035, 0.13, 0.21, 0.09, C.bone);
    b.seg([0.03, 0.18, 0.2], [0.1, 0.3, 0.34], 0.006, 0.002, C.chit2, 4); b.seg([-0.03, 0.18, 0.2], [-0.1, 0.3, 0.34], 0.006, 0.002, C.chit2, 4);
    eyes(b, 0.035, 0.18, 0.21, 0.022, C.eye, 1);
    b.pop();
  }
  const MODELS = {
    crawler() { const b = Builder(); crawlerOne(b, 0, 0.16, 0.15); crawlerOne(b, -0.27, -0.15, -0.45); crawlerOne(b, 0.28, -0.12, 0.55); return b.data; },
    dart() { // a winged dart: needle body, four beating wings, a long stinger, legs dangling
      const b = Builder(), y = 0.58;
      b.mat = 1; b.egg(0, y, 0.12, 0.08, 0.075, 0.13, rgb(120, 96, 168), 9, 5); b.egg(0, y + 0.01, 0.3, 0.065, 0.06, 0.07, C.chit2, 8, 5); b.mat = 0;
      b.anim = 5; for (let i = 0; i < 4; i++) b.egg(0, y - 0.01 - i * 0.012, -0.06 - i * 0.12, 0.075 - i * 0.012, 0.065 - i * 0.01, 0.08, i % 2 ? rgb(130, 104, 180) : rgb(96, 70, 140), 8, 5);
      b.seg([0, y - 0.05, -0.5], [0, y - 0.1, -0.78], 0.025, 0.002, C.bone, 5); b.anim = 0;
      b.mat = 2; for (let i = 0; i < 3; i++) b.seg([-0.06 + 0.002 * i, y + 0.03, -0.06 - i * 0.12], [0.06, y + 0.03, -0.06 - i * 0.12], 0.008, 0.008, rgb(255, 120, 255), 4); b.mat = 0;
      mandibles(b, 0.03, y - 0.01, 0.35, 0.07, C.bone, 0.25);
      eyes(b, 0.04, y + 0.03, 0.33, 0.026, rgb(255, 120, 255), 1);
      b.anim = 4;
      for (const sd of [-1, 1]) { wing(b, [sd * 0.05, y + 0.06, 0.22], sd, 0.6, 0.22, 0.12, 0.1, rgb(190, 214, 255), rgb(150, 200, 255)); wing(b, [sd * 0.05, y + 0.05, 0.06], sd, 0.46, 0.17, 0.2, 0.06, rgb(160, 186, 240), rgb(150, 200, 255)); }
      b.anim = 0;
      legRow(b, 3, { rx: 0.04, y: y - 0.05, len: 0.2, w: 0.012, col: C.chit, z0: 0.2, z1: 0.02, splay: 0.4, lift: -0.4 });
      return b.data;
    },
    spitter() { // tall, a glowing acid sac on its back, a long neck ending in a spitting nozzle
      const b = Builder();
      legRow(b, 3, { rx: 0.12, y: 0.4, len: 0.42, w: 0.04, col: rgb(52, 64, 36), z0: 0.15, z1: -0.2, splay: 1.0, lift: 0.4, spur: true });
      b.mat = 1; b.egg(0, 0.42, -0.02, 0.17, 0.15, 0.24, rgb(64, 80, 42), 10, 6); plates(b, 3, { y: 0.46, z0: -0.1, z1: 0.15, sx: 0.16, sy: 0.08, sz: 0.1, col: rgb(74, 92, 48), seam: C.acid });
      b.mat = 2; b.anim = 6; b.egg(0, 0.6, -0.3, 0.2, 0.2, 0.24, C.acid, 12, 7); b.anim = 0; b.mat = 0;
      b.mat = 1; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.seg([Math.cos(a) * 0.2, 0.6, -0.3 + Math.sin(a) * 0.24], [Math.cos(a) * 0.05, 0.82, -0.32], 0.018, 0.012, rgb(40, 52, 28), 4); } b.mat = 0;
      b.anim = 5; b.seg([0, 0.5, 0.15], [0, 0.82, 0.3], 0.08, 0.07, rgb(70, 88, 46), 7); b.seg([0, 0.82, 0.3], [0, 1.02, 0.42], 0.07, 0.06, rgb(78, 96, 52), 7); b.anim = 0;
      b.mat = 1; b.egg(0, 1.05, 0.46, 0.09, 0.085, 0.12, C.chit2, 9, 5); b.mat = 0;
      b.push(M.mul(M.T(0, 1.03, 0.55), M.Rx(Math.PI / 2 - 0.2))); b.cyl(0, 0, 0, 0.05, 0.14, 8, rgb(60, 70, 40), 0.03); b.pop();
      b.mat = 2; b.ball(0, 1.0, 0.7, 0.04, C.acid, 7, 4); b.mat = 0;
      eyes(b, 0.05, 1.09, 0.53, 0.022, C.eye, 2);
      return b.data;
    },
    blister() { // a bloated bomber covered in glowing pustules that pulse and swell
      const b = Builder();
      legRow(b, 3, { rx: 0.16, y: 0.2, len: 0.26, w: 0.03, col: C.chit, z0: 0.15, z1: -0.15, splay: 1.0 });
      b.anim = 3; b.egg(0, 0.4, -0.03, 0.31, 0.27, 0.34, rgb(116, 38, 40), 12, 8); b.anim = 0;
      b.mat = 1; b.dome(0, 0.48, 0.05, 0.22, 0.17, 0.22, rgb(90, 30, 40), 10, 4); b.mat = 0;
      b.mat = 2; b.anim = 6; for (let i = 0; i < 13; i++) { const a = i * 2.4, el = 0.15 + (i % 4) * 0.13, R = 0.3; b.ball(Math.cos(a) * R * Math.cos(el) * 0.95, 0.4 + Math.sin(el) * 0.27 + 0.02, -0.03 + Math.sin(a) * R * Math.cos(el) * 1.05, 0.05 + (i % 3) * 0.025, i % 3 ? C.ember : rgb(255, 210, 90), 7, 4); } b.anim = 0; b.mat = 0;
      b.mat = 1; b.egg(0, 0.32, 0.33, 0.1, 0.085, 0.09, C.chit, 9, 5); b.mat = 0;
      mandibles(b, 0.04, 0.29, 0.38, 0.08, C.bone);
      eyes(b, 0.045, 0.36, 0.38, 0.02, rgb(255, 200, 90), 1);
      return b.data;
    },
    tumbler() { // open: an armoured pill bug on many little legs
      const b = Builder();
      legRow(b, 6, { rx: 0.12, y: 0.12, len: 0.16, w: 0.018, col: C.chit, z0: 0.28, z1: -0.28, splay: 0.6, lift: 0.4 });
      b.mat = 1; for (let i = 0; i < 8; i++) { const u = i / 7, z = 0.34 - u * 0.68, k = 1 - Math.pow((u - 0.45) * 1.7, 2) * 0.4; b.dome(0, 0.1, z, 0.22 * k, 0.24 * k, 0.1, i % 2 ? rgb(92, 108, 134) : rgb(124, 140, 164), 12, 5); }
      b.mat = 2; for (let i = 1; i < 8; i++) { const u = i / 7, z = 0.34 - u * 0.68 + 0.05, k = 1 - Math.pow((u - 0.45) * 1.7, 2) * 0.4; b.seg([-0.2 * k, 0.11, z], [0, 0.1 + 0.24 * k, z], 0.008, 0.008, rgb(255, 196, 90), 3); b.seg([0, 0.1 + 0.24 * k, z], [0.2 * k, 0.11, z], 0.008, 0.008, rgb(255, 196, 90), 3); } b.mat = 0;
      b.mat = 1; b.egg(0, 0.12, 0.4, 0.1, 0.07, 0.07, rgb(80, 92, 116), 9, 5); b.mat = 0;
      b.anim = 2; for (const sd of [-1, 1]) b.horn([sd * 0.04, 0.14, 0.44], [sd * 0.5, 0.3, 1], 0.24, 0.012, -sd * 0.8, [1, 0, 0], C.chit2, 4); b.anim = 0;
      eyes(b, 0.05, 0.15, 0.44, 0.018, C.eye, 1);
      return b.data;
    },
    tumblerBall() { // curled into an armoured ball: banded plates with glowing seams
      const b = Builder(); b.mat = 1;
      b.ball(0, 0.3, 0, 0.285, rgb(98, 114, 140), 14, 9);
      for (let i = 0; i < 7; i++) { const a = -1.3 + i / 6 * 2.6; b.push(M.mul(M.T(0, 0.3, 0), M.Rx(a))); b.push(M.Rz(Math.PI / 2)); b.cyl(0, -0.19, 0, 0.3, 0.06, 14, i % 2 ? rgb(112, 128, 154) : rgb(140, 156, 180), 0.3); b.cyl(0, -0.13, 0, 0.3, 0.26, 14, i % 2 ? rgb(112, 128, 154) : rgb(140, 156, 180), 0.3, false); b.pop(); b.pop(); }
      b.mat = 2; for (let i = 0; i < 6; i++) { b.push(M.mul(M.T(0, 0.3, 0), M.Rx(-1.08 + i * 0.43))); b.seg([-0.002, 0, 0.29], [0, 0.0, 0.295], 0.29, 0.29, rgb(255, 190, 90), 12); b.pop(); } b.mat = 0;
      return b.data;
    },
    razor() { // the spiked brute: a hunched quadruped with a crest of curved bone spikes and tusks
      const b = Builder();
      legRow(b, 2, { rx: 0.16, y: 0.38, len: 0.42, w: 0.06, col: rgb(110, 40, 30), z0: 0.22, z1: -0.28, splay: 1.4, lift: 0.35, spur: true });
      b.mat = 1; b.egg(0, 0.45, -0.05, 0.22, 0.2, 0.42, rgb(128, 46, 34), 11, 6);
      plates(b, 5, { y: 0.52, z0: -0.34, z1: 0.26, sx: 0.2, sy: 0.14, sz: 0.12, col: rgb(150, 56, 38), seam: rgb(255, 150, 60), peak: 0.6 });
      b.egg(0, 0.48, 0.42, 0.16, 0.14, 0.16, rgb(96, 34, 26), 10, 5); b.mat = 0;
      for (let i = 0; i < 6; i++) { const z = -0.32 + i * 0.12, h = 0.24 - Math.abs(i - 3) * 0.035; b.horn([0, 0.64 + (1 - Math.abs(i - 3) / 3) * 0.05, z], [0, 1, -0.5], h, 0.04, 0.8, [1, 0, 0], C.bone, 3); }
      for (const sd of [-1, 1]) { b.horn([sd * 0.18, 0.62, -0.05], [sd, 0.8, -0.3], 0.15, 0.03, 0.4, [0, 0, 1], C.bone, 3); b.horn([sd * 0.08, 0.4, 0.55], [sd * 0.5, 0.2, 1], 0.2, 0.03, sd * 1.4, [0, 1, 0], C.bone, 4); }
      mandibles(b, 0.06, 0.42, 0.56, 0.12, C.bone);
      eyes(b, 0.07, 0.53, 0.55, 0.026, rgb(255, 210, 80), 2);
      return b.data;
    },
    shell() { // the ironshell: a domed armoured beetle with a horn and glowing seams
      const b = Builder();
      legRow(b, 3, { rx: 0.28, y: 0.34, len: 0.4, w: 0.065, col: C.chit, z0: 0.28, z1: -0.28, splay: 1.0, lift: 0.3, spur: true });
      b.mat = 1; b.egg(0, 0.34, 0, 0.42, 0.18, 0.55, rgb(46, 54, 70), 12, 6);
      for (const sd of [-1, 1]) { b.push(M.mul(M.T(sd * 0.012, 0, 0), M.Rz(sd * 0.05))); b.dome(sd * 0.21, 0.36, -0.04, 0.24, 0.42, 0.56, sd < 0 ? C.iron : shade(C.iron, 1.12), 12, 6); b.pop(); }
      b.mat = 2; b.seg([0, 0.35, 0.52], [0, 0.79, 0.0], 0.012, 0.012, C.seam, 4); b.seg([0, 0.79, 0.0], [0, 0.35, -0.6], 0.012, 0.012, C.seam, 4);
      for (const z of [-0.3, 0.05, 0.3]) for (const sd of [-1, 1]) { const k = Math.sqrt(1 - (z / 0.56) * (z / 0.56)); b.seg([sd * 0.03, 0.36 + 0.42 * k, z], [sd * 0.43 * k, 0.38, z], 0.01, 0.01, C.seam, 3); }
      b.mat = 1; b.egg(0, 0.36, 0.56, 0.2, 0.15, 0.16, rgb(56, 64, 84), 10, 5); b.mat = 0;
      b.horn([0, 0.44, 0.66], [0, 0.6, 1], 0.36, 0.06, 0.9, [1, 0, 0], C.bone, 4);
      mandibles(b, 0.09, 0.3, 0.68, 0.14, C.bone);
      eyes(b, 0.1, 0.42, 0.66, 0.03, C.seam, 1);
      return b.data;
    }
  };
  // bosses: kaiju, each its own silhouette, about twice a mech's height
  const BOSS_MODELS = {
    brood() { // Skarn the Broodbearer: a vast egg sac glowing with young, ribbed, on four pairs of legs, hatchlings riding it
      const b = Builder();
      legRow(b, 4, { rx: 0.38, y: 0.95, len: 1.05, w: 0.09, col: C.chit, z0: 0.55, z1: -0.5, splay: 1.2, lift: 0.45, spur: true });
      b.anim = 3; b.egg(0, 1.25, -0.75, 0.78, 0.68, 0.95, rgb(120, 70, 104), 14, 9); b.anim = 0;
      b.mat = 2; b.anim = 6; for (let i = 0; i < 18; i++) { const a = i * 2.39, el = -0.3 + hash2(i, 1) * 1.2, R = 0.66; b.ball(Math.cos(a) * Math.cos(el) * R * 1.05, 1.25 + Math.sin(el) * 0.6, -0.75 + Math.sin(a) * Math.cos(el) * R * 1.3, 0.1 + hash2(i, 2) * 0.06, rgb(255, 200, 120), 7, 4); } b.anim = 0; b.mat = 0;
      b.mat = 1; for (let i = 0; i < 6; i++) { const z = -1.5 + i * 0.3, k = Math.sqrt(Math.max(0.05, 1 - Math.pow((z + 0.75) / 0.95, 2))); b.horn([-0.8 * k, 1.05, z], [0, 1, 0], 1.25 * k, 0.05, -2.6, [0, 0, 1], rgb(70, 40, 70), 6); }
      plates(b, 4, { y: 1.15, z0: 0.0, z1: 0.6, sx: 0.48, sy: 0.32, sz: 0.24, col: rgb(84, 50, 96), seam: rgb(255, 140, 220) });
      b.egg(0, 1.2, 0.95, 0.32, 0.28, 0.3, C.chit, 11, 6); b.mat = 0;
      mandibles(b, 0.14, 1.08, 1.15, 0.5, C.bone, 0.4);
      eyes(b, 0.12, 1.32, 1.14, 0.06, rgb(255, 200, 120), 3);
      for (const [x, z, r] of [[0.3, -0.4, 0.4], [-0.35, -0.9, -0.6], [0.1, -1.2, 2.4]]) { const y2 = 1.25 + 0.62 * Math.sqrt(Math.max(0, 1 - (x * x) / 0.6 - Math.pow((z + 0.75) / 0.95, 2))); b.push(M.mul(M.T(x, y2 - 0.05, z), M.mul(M.Ry(r), M.S(1.4)))); crawlerOne(b, 0, 0, 0); b.pop(); }
      return b.data;
    },
    tide() { // Vorrak the Tidecaller: a towering crustacean, glowing fin crest, two hammer claws raised, a fan tail
      const b = Builder(), sea = rgb(34, 88, 118), sea2 = rgb(22, 60, 86), glow = rgb(110, 255, 250);
      legRow(b, 3, { rx: 0.34, y: 0.95, len: 1.0, w: 0.1, col: sea2, z0: 0.3, z1: -0.5, splay: 1.0, lift: 0.4, spur: true });
      b.mat = 1; plates(b, 5, { y: 1.05, z0: -0.9, z1: 0.35, sx: 0.45, sy: 0.5, sz: 0.3, col: sea, seam: glow, peak: 0.75, rise: 0.15 });
      b.anim = 5; for (let i = 0; i < 4; i++) b.egg(0, 1.0 - i * 0.12, -1.15 - i * 0.28, 0.3 - i * 0.05, 0.22 - i * 0.03, 0.2, i % 2 ? sea : shade(sea, 1.2), 10, 5);
      for (const sd of [-1, 0, 1]) { b.mat = 2; b.tri([0, 0.62, -2.0], [sd * 0.45 + 0.01, 0.56, -2.55], [sd * 0.45 - 0.2, 0.6, -2.4], glow); b.mat = 1; } b.anim = 0;
      b.egg(0, 1.75, 0.55, 0.32, 0.3, 0.36, sea2, 11, 6); b.mat = 0;
      b.mat = 2; for (let i = 0; i < 6; i++) { const z = -0.7 + i * 0.25, h = 0.9 - Math.abs(i - 2.5) * 0.15; b.tri([0, 1.5, z - 0.16], [0, 1.5, z + 0.16], [0, 1.5 + h, z - 0.12], i % 2 ? glow : rgb(70, 200, 230)); } b.mat = 0;
      for (const sd of [-1, 1]) {
        const sh = [sd * 0.42, 1.55, 0.45], el = [sd * 0.95, 2.2, 0.75], wr = [sd * 0.85, 2.9, 1.05];
        b.seg(sh, el, 0.16, 0.13, sea, 7); b.ball(...el, 0.15, sea2, 7, 4); b.seg(el, wr, 0.13, 0.12, sea, 7);
        b.mat = 1; b.egg(wr[0], wr[1] + 0.1, wr[2] + 0.1, 0.28, 0.24, 0.32, shade(sea, 1.25), 11, 6); b.mat = 2; b.ball(wr[0], wr[1] + 0.12, wr[2] + 0.4, 0.09, glow, 7, 4); b.mat = 0;
      }
      b.anim = 2; for (const sd of [-1, 1]) b.horn([sd * 0.12, 1.85, 0.85], [sd * 0.4, 0.6, 1], 0.9, 0.025, -sd * 1.6, [1, 0, 0], glow, 5); b.anim = 0;
      eyes(b, 0.18, 1.9, 0.82, 0.07, glow, 2);
      return b.data;
    },
    iron() { // Old Ironjaw: a massive armoured beetle, overlapping gunmetal plates, a crushing serrated jaw, red seams
      const b = Builder(), gun = rgb(70, 78, 92), gun2 = rgb(96, 104, 118), red = rgb(255, 80, 50);
      legRow(b, 3, { rx: 0.55, y: 0.85, len: 0.95, w: 0.15, col: rgb(42, 46, 54), z0: 0.45, z1: -0.6, splay: 0.9, lift: 0.3, spur: true });
      b.mat = 1; b.egg(0, 0.9, -0.2, 0.85, 0.45, 1.1, rgb(48, 52, 62), 12, 7);
      for (let i = 0; i < 5; i++) { const z = -1.05 + i * 0.4, k = 1 - Math.pow((i - 2.4) / 3.2, 2); b.dome(0, 1.0 + k * 0.12, z, 0.92 * k, 0.62 * k + 0.12, 0.34, i % 2 ? gun : gun2, 14, 6); b.mat = 2; b.seg([-0.88 * k, 1.02, z + 0.22], [0, 1.66 + k * 0.1, z + 0.22], 0.025, 0.025, red, 4); b.seg([0, 1.66 + k * 0.1, z + 0.22], [0.88 * k, 1.02, z + 0.22], 0.025, 0.025, red, 4); b.mat = 1; }
      for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) b.horn([sd * 0.25, 1.62 - i * 0.03, -0.75 + i * 0.4], [sd * 0.35, 1, -0.3], 0.3, 0.07, 0.5, [0, 0, 1], rgb(130, 120, 104), 3);
      b.egg(0, 0.95, 0.95, 0.55, 0.42, 0.42, gun, 12, 6); b.dome(0, 1.12, 0.92, 0.5, 0.3, 0.42, gun2, 12, 4); b.mat = 0;
      b.anim = 2; b.mat = 1;
      for (const sd of [-1, 1]) { const P0 = [sd * 0.35, 0.82, 1.2]; b.horn(P0, [sd * 0.75, -0.05, 1], 1.15, 0.2, -sd * 2.2, [1, 0, 0], rgb(120, 116, 112), 6); for (let i = 0; i < 4; i++) { const a = -sd * 0.45 * i, dx = Math.sin(0.65 * sd + a), dz = Math.cos(0.65 * sd + a); b.horn([P0[0] + dx * 0.25 * (i + 0.6), 0.84, P0[2] + dz * 0.25 * (i + 0.6)], [-sd, 0.1, 0.2], 0.16, 0.04, 0, [0, 1, 0], C.bone, 2); } }
      b.anim = 0; b.mat = 0;
      eyes(b, 0.3, 1.12, 1.3, 0.07, red, 2);
      b.mat = 2; b.seg([-0.5, 0.96, 1.33], [0.5, 0.96, 1.33], 0.02, 0.02, red, 4); b.mat = 0;
      return b.data;
    },
    mire() { // Mirevenom: a swamp scorpion, pincers forward, a segmented tail arching over its back to a dripping venom bulb
      const b = Builder(), sw = rgb(52, 74, 38), sw2 = rgb(70, 96, 48);
      legRow(b, 4, { rx: 0.4, y: 0.8, len: 0.95, w: 0.08, col: rgb(40, 54, 30), z0: 0.35, z1: -0.6, splay: 1.2, lift: 0.4, spur: true });
      b.mat = 1; plates(b, 5, { y: 0.85, z0: -0.7, z1: 0.45, sx: 0.55, sy: 0.32, sz: 0.3, col: sw, seam: C.acid });
      b.mat = 2; b.anim = 6; b.egg(0, 1.1, -0.3, 0.38, 0.3, 0.4, C.acid, 12, 7); b.anim = 0; b.mat = 1;
      b.anim = 5; let P = [0, 0.95, -0.95], D = [0, 0.25, -1];
      for (let i = 0; i < 7; i++) { const a = 0.35 + i * 0.36, Q = [0, P[1] + Math.sin(a) * 0.36, P[2] - Math.cos(a) * 0.36 * (i < 4 ? 1 : -0.6)]; b.egg((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2, 0.2 - i * 0.015, 0.17 - i * 0.012, 0.22, i % 2 ? sw : sw2, 10, 5); P = Q; } void D;
      b.mat = 2; b.anim = 6; b.egg(P[0], P[1] + 0.12, P[2] + 0.1, 0.24, 0.22, 0.26, C.acid, 11, 6); b.anim = 5; b.mat = 1; b.horn([P[0], P[1] + 0.05, P[2] + 0.3], [0, -0.6, 1], 0.55, 0.07, 1.2, [1, 0, 0], C.bone, 5); b.anim = 0;
      b.egg(0, 0.88, 0.7, 0.32, 0.26, 0.3, sw2, 11, 6); b.mat = 0;
      for (const sd of [-1, 1]) { const sh = [sd * 0.35, 0.9, 0.7], el = [sd * 0.85, 0.95, 1.05], wr = [sd * 0.6, 0.85, 1.6]; b.seg(sh, el, 0.12, 0.1, sw, 7); b.seg(el, wr, 0.1, 0.12, sw2, 7); b.mat = 1; b.egg(wr[0], wr[1], wr[2] + 0.12, 0.2, 0.15, 0.3, sw2, 10, 5); b.mat = 0; b.anim = 2; b.horn([wr[0] + sd * 0.1, wr[1], wr[2] + 0.35], [sd * -0.2, 0, 1], 0.45, 0.07, sd * 1.2, [0, 1, 0], C.bone, 4); b.horn([wr[0] - sd * 0.1, wr[1], wr[2] + 0.35], [sd * 0.3, 0, 1], 0.38, 0.06, -sd * 1.0, [0, 1, 0], C.bone, 4); b.anim = 0; }
      eyes(b, 0.12, 1.05, 0.98, 0.05, C.acid, 3);
      return b.data;
    },
    wing() { // Hollowwing: a giant moth-wasp hovering on four great wings with glowing eye-spots, legs dangling, a stinger
      const b = Builder(), y = 1.75, pur = rgb(120, 96, 172);
      b.mat = 1; b.egg(0, y, 0.25, 0.3, 0.28, 0.42, pur, 12, 6); b.egg(0, y + 0.08, 0.82, 0.24, 0.22, 0.24, C.chit2, 11, 6); b.mat = 0;
      b.anim = 5; for (let i = 0; i < 6; i++) b.egg(0, y - 0.05 - i * 0.05, -0.25 - i * 0.24, 0.27 - i * 0.03, 0.24 - i * 0.025, 0.17, i % 2 ? pur : rgb(70, 46, 110), 10, 5);
      b.horn([0, y - 0.32, -1.6], [0, -0.4, -1], 0.6, 0.06, 0.6, [1, 0, 0], C.bone, 4);
      b.mat = 2; for (let i = 0; i < 5; i++) b.seg([-0.24 + i * 0.01, y + 0.06 - i * 0.05, -0.3 - i * 0.24], [0.24 - i * 0.02, y + 0.06 - i * 0.05, -0.3 - i * 0.24], 0.02, 0.02, rgb(255, 120, 255), 4); b.mat = 0; b.anim = 0;
      b.anim = 4;
      for (const sd of [-1, 1]) { wing(b, [sd * 0.2, y + 0.15, 0.5], sd, 1.75, 0.85, 0.3, 0.45, rgb(150, 126, 214), rgb(255, 160, 255), rgb(255, 90, 220)); wing(b, [sd * 0.2, y + 0.1, 0.05], sd, 1.3, 0.62, 0.55, 0.25, rgb(118, 96, 190), rgb(255, 160, 255), rgb(200, 80, 255)); }
      b.anim = 0;
      legRow(b, 3, { rx: 0.15, y: y - 0.2, len: 0.7, w: 0.05, col: C.chit, z0: 0.5, z1: 0.0, splay: 0.5, lift: -0.5 });
      mandibles(b, 0.08, y, 1.0, 0.3, C.bone, 0.3);
      eyes(b, 0.13, y + 0.15, 0.98, 0.09, rgb(255, 120, 255), 1);
      b.anim = 2; for (const sd of [-1, 1]) b.horn([sd * 0.06, y + 0.25, 1.0], [sd * 0.4, 1, 0.8], 0.8, 0.02, -sd * 0.8, [1, 0, 0], C.chit2, 5); b.anim = 0;
      return b.data;
    },
    queen() { // Queen Ssareth: an upright mantis queen, scythe arms raised, a golden crown, a long egg-laden abdomen behind
      const b = Builder(), q1 = rgb(76, 30, 88), q2 = rgb(110, 46, 124), mag = rgb(255, 80, 210);
      legRow(b, 2, { rx: 0.3, y: 0.95, len: 1.05, w: 0.09, col: C.chit, z0: 0.1, z1: -0.6, splay: 1.4, lift: 0.4, spur: true });
      b.anim = 3; b.egg(0, 1.0, -1.15, 0.58, 0.5, 1.0, q1, 14, 8); b.anim = 0;
      b.mat = 2; b.anim = 6; for (let i = 0; i < 7; i++) b.seg([-0.55 * Math.sin((i + 1) / 8 * Math.PI), 1.0, -1.95 + i * 0.23], [0.55 * Math.sin((i + 1) / 8 * Math.PI), 1.0, -1.95 + i * 0.23], 0.05, 0.05, mag, 5); b.anim = 0; b.mat = 0;
      b.mat = 1; plates(b, 4, { y: 1.05, z0: -1.9, z1: -0.4, sx: 0.5, sy: 0.4, sz: 0.3, col: q2, seam: mag });
      b.seg([0, 1.05, -0.1], [0, 2.0, 0.35], 0.3, 0.24, q2, 9); b.dome(0, 1.6, 0.25, 0.3, 0.42, 0.28, q1, 10, 4);
      b.egg(0, 2.15, 0.45, 0.2, 0.25, 0.2, q1, 10, 6); b.egg(0, 2.42, 0.58, 0.24, 0.2, 0.26, q2, 11, 6); b.mat = 0;
      for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; b.horn([Math.sin(a) * 0.18, 2.55, 0.55 + Math.cos(a) * 0.08 - 0.08], [Math.sin(a) * 0.5, 1, -0.2], 0.42 - Math.abs(i - 3) * 0.06, 0.04, -0.4, [Math.cos(a), 0, -Math.sin(a)], rgb(240, 196, 90), 3); }
      for (const sd of [-1, 1]) {
        const sh = [sd * 0.3, 1.9, 0.45], el = [sd * 0.75, 2.55, 0.85];
        b.seg(sh, el, 0.11, 0.09, q2, 7); b.ball(...el, 0.1, q1, 6, 4);
        b.mat = 1; b.horn(el, [sd * 0.1, -0.2, 1], 1.4, 0.13, 2.4, [1, 0, 0], rgb(200, 170, 220), 6); b.mat = 0;
      }
      mandibles(b, 0.08, 2.32, 0.78, 0.26, C.bone, 0.3);
      eyes(b, 0.15, 2.5, 0.74, 0.07, mag, 2);
      return b.data;
    }
  };
  // "+N power": glowing hex plates on each boss's back, one lit per point of power
  const BOSS_BACK = { brood: [[0, 1.95, -0.4], [0.45, 1.75, -0.95], [-0.45, 1.75, -0.95]], tide: [[0, 1.68, -0.3], [0.32, 1.5, 0.05], [-0.32, 1.5, 0.05]], iron: [[0, 1.86, -0.25], [0.42, 1.68, 0.15], [-0.42, 1.68, 0.15]], mire: [[0, 1.42, -0.3], [0.32, 1.2, 0.1], [-0.32, 1.2, 0.1]], wing: [[0, 2.02, 0.2], [0.18, 1.98, -0.2], [-0.18, 1.98, -0.2]], queen: [[0, 1.98, 0.3], [0.38, 1.5, -1.0], [-0.38, 1.5, -1.0]] };
  function powerPlate() { const b = Builder(); b.mat = 1; b.cyl(0, -0.05, 0, 0.17, 0.07, 6, rgb(60, 40, 40), 0.16); b.mat = 2; b.anim = 6; b.cyl(0, 0.0, 0, 0.13, 0.035, 6, rgb(255, 110, 40), 0.1, rgb(255, 190, 90)); b.anim = 0; b.mat = 0; return b.data; }
  // leg reach (model units) for the walk shader, and each kind's height for labels
  const LEG_TOP = { crawler: 0.17, dart: 0.6, spitter: 0.45, blister: 0.22, tumbler: 0.13, razor: 0.42, shell: 0.38, brood: 1.0, tide: 1.0, iron: 0.9, mire: 0.85, wing: 1.8, queen: 1.0 };
  const BUG_H = { crawler: 0.38, dart: 0.8, spitter: 1.15, blister: 0.75, tumbler: 0.45, razor: 0.85, shell: 0.95 };
  const BOSS_H = { brood: 2.0, tide: 3.3, iron: 1.9, mire: 2.6, wing: 2.4, queen: 3.0 };
  const PIECE = 2.05; // bugs read at a glance (was 1.7); bosses keep their own scale below
  const BUG_SCALE = { crawler: 1.15 * PIECE, dart: 1.0 * PIECE, spitter: 0.85 * PIECE, blister: 1.0 * PIECE, tumbler: 1.05 * PIECE, razor: 1.05 * PIECE, shell: 1.0 * PIECE };
  const BOSS_SCALE = 2.0, BOSS_K = { brood: 1.0, tide: 0.88, iron: 1.08, mire: 0.92, wing: 0.95, queen: 0.95 };

  // ---------- mechs ----------
  const MECH_COL = [rgb(255, 128, 32), rgb(226, 236, 248), rgb(168, 110, 255)];
  const MECH_TRIM = [rgb(60, 64, 72), rgb(40, 110, 200), rgb(250, 210, 90)];
  // Three real mech silhouettes, each built as torso + thigh + shin + upper arm + forearm so the knees and elbows bend:
  // Anvil, the heavy brawler (huge pauldrons, hazard stripes, giant fists, exhaust stacks); Kestrel, the fast striker
  // (slim, reverse-jointed legs, swept fins, a V visor); Lantern, the support artillery (an arc-lamp cannon on its
  // shoulder, a reactor pack with glowing coils). Panel lines, a glowing cockpit, gear bolted on where it belongs.
  const MECH_SH = [0.66, 0.44, 0.52], MECH_HIP = [0.24, 0.15, 0.19], HIP_Y = 0.95, KNEE = 0.44, SHIN = 0.5, ELBOW = 0.38;
  function mechParts(id) {
    const c = MECH_COL[id], t = MECH_TRIM[id], dk = rgb(46, 50, 58), st2 = rgb(150, 156, 168), vis = id === 2 ? rgb(255, 226, 120) : id === 1 ? rgb(120, 200, 255) : rgb(120, 240, 255);
    const torso = Builder(), thigh = Builder(), shin = Builder(), uarm = Builder(), farm = Builder();
    const panel = (b, a, z, w) => { b.seg(a, z, w || 0.012, w || 0.012, rgb(30, 32, 38), 4); };
    const hazard = (b, x0, x1, y, z, h) => { const n = 6; for (let i = 0; i < n; i++) b.box(lerp(x0, x1, (i + 0.5) / n), y, z, (x1 - x0) / n * 0.98, h, 0.02, i % 2 ? rgb(30, 30, 30) : rgb(255, 200, 40)); };
    if (id === 0) { // ANVIL
      torso.box(0, 1.0, 0, 0.6, 0.18, 0.42, dk); torso.frus(0, 0.92, 0, 0.5, 0.18, 0.38, 0.62, 0.42, rgb(70, 74, 84));
      torso.frus(0, 1.08, 0, 0.66, 0.6, 0.48, 1.08, 0.62, c, shade(c, 1.12)); torso.box(0, 1.5, 0.27, 0.66, 0.26, 0.08, shade(c, 1.08));
      hazard(torso, -0.3, 0.3, 1.27, 0.25, 0.08); torso.mat = 1; torso.box(0, 1.5, 0.315, 0.5, 0.05, 0.02, st2); torso.mat = 0;
      panel(torso, [-0.3, 1.2, 0.26], [-0.42, 1.62, 0.31]); panel(torso, [0.3, 1.2, 0.26], [0.42, 1.62, 0.31]); panel(torso, [-0.5, 1.67, 0.2], [0.5, 1.67, 0.2]);
      torso.box(0, 1.76, 0.02, 0.34, 0.2, 0.34, shade(c, 0.85)); torso.frus(0, 1.82, 0.06, 0.3, 0.16, 0.3, 0.24, 0.22, c);
      torso.box(0, 1.84, 0.2, 0.26, 0.07, 0.04, dk); torso.mat = 2; torso.box(0, 1.84, 0.225, 0.22, 0.03, 0.02, vis); torso.mat = 0;
      for (const sd of [-1, 1]) { torso.mat = 1; torso.dome(sd * 0.62, 1.66, 0, 0.3, 0.26, 0.32, shade(c, 0.95), 10, 4); torso.mat = 0; torso.box(sd * 0.62, 1.66, 0, 0.6, 0.05, 0.62, t); hazard(torso, sd * 0.5 - 0.1, sd * 0.5 + 0.18, 1.74, 0.3, 0.05); }
      for (const sd of [-1, 1]) { torso.cyl(sd * 0.22, 1.35, -0.36, 0.08, 0.6, 8, rgb(60, 62, 70), 0.07); torso.mat = 2; torso.cyl(sd * 0.22, 1.94, -0.36, 0.055, 0.02, 8, rgb(255, 140, 60)); torso.mat = 0; }
      torso.box(0, 1.35, -0.32, 0.5, 0.42, 0.14, dk);
      thigh.box(0, -0.2, 0, 0.24, 0.42, 0.28, c); thigh.mat = 1; thigh.seg([0.13, -0.05, 0.08], [0.13, -0.38, 0.05], 0.03, 0.03, st2, 5); thigh.mat = 0;
      shin.mat = 1; shin.dome(0, 0.02, 0.12, 0.15, 0.13, 0.12, shade(c, 1.1), 8, 3); shin.mat = 0; shin.frus(0, -0.42, 0.02, 0.26, 0.42, 0.3, 0.22, 0.26, dk); shin.box(0, -0.2, 0.16, 0.2, 0.3, 0.04, c);
      shin.frus(0, -0.5, 0.06, 0.34, 0.1, 0.5, 0.28, 0.36, rgb(70, 74, 84)); hazard(shin, -0.1, 0.1, -0.44, 0.32, 0.04);
      uarm.box(0, -0.18, 0, 0.24, 0.38, 0.24, c); uarm.mat = 1; uarm.seg([0, -0.05, -0.14], [0, -0.36, -0.12], 0.035, 0.03, st2, 5); uarm.mat = 0;
      farm.box(0, -0.16, 0, 0.26, 0.32, 0.26, dk); farm.box(0, -0.12, 0.13, 0.2, 0.22, 0.04, c);
      farm.mat = 1; farm.box(0, -0.42, 0.02, 0.34, 0.26, 0.34, rgb(96, 100, 112)); for (let i = 0; i < 4; i++) farm.box(-0.12 + i * 0.08, -0.43, 0.2, 0.06, 0.2, 0.04, rgb(130, 134, 144)); farm.mat = 0;
    } else if (id === 1) { // KESTREL
      torso.box(0, 1.0, 0, 0.36, 0.14, 0.3, dk); torso.frus(0, 1.02, 0, 0.3, 0.2, 0.28, 0.44, 0.34, rgb(70, 74, 84));
      torso.frus(0, 1.2, 0, 0.46, 0.5, 0.36, 0.78, 0.44, c, shade(c, 1.08)); torso.frus(0, 1.2, 0.18, 0.4, 0.42, 0.06, 0.6, 0.06, shade(c, 1.12));
      torso.box(0, 1.5, 0.23, 0.12, 0.3, 0.04, t); panel(torso, [-0.2, 1.24, 0.21], [-0.34, 1.62, 0.23]); panel(torso, [0.2, 1.24, 0.21], [0.34, 1.62, 0.23]);
      torso.push(M.mul(M.T(0, 1.8, 0.08), M.Rx(-0.25))); torso.frus(0, -0.06, 0, 0.26, 0.2, 0.3, 0.1, 0.36, c); torso.mat = 2; torso.tri([-0.12, 0.06, 0.16], [0, -0.02, 0.2], [0, 0.04, 0.19], vis); torso.tri([0.12, 0.06, 0.16], [0, 0.04, 0.19], [0, -0.02, 0.2], vis); torso.mat = 0; torso.pop();
      torso.seg([0.08, 1.88, -0.05], [0.12, 2.12, -0.2], 0.012, 0.006, dk, 4); torso.mat = 2; torso.ball(0.12, 2.13, -0.2, 0.025, rgb(255, 60, 60), 5, 3); torso.mat = 0;
      for (const sd of [-1, 1]) { torso.frus(sd * 0.44, 1.56, 0, 0.24, 0.18, 0.3, 0.16, 0.24, shade(c, 0.95)); torso.box(sd * 0.44, 1.66, 0, 0.2, 0.03, 0.26, t); torso.tri([sd * 0.16, 1.62, -0.2], [sd * 0.75, 2.05, -0.62], [sd * 0.18, 1.3, -0.24], shade(c, 0.9)); torso.tri([sd * 0.18, 1.3, -0.24], [sd * 0.75, 2.05, -0.62], [sd * 0.6, 1.5, -0.66], t); }
      for (const sd of [-1, 1]) { torso.cyl(sd * 0.12, 1.24, -0.24, 0.07, 0.3, 8, rgb(70, 74, 84), 0.05); }
      // reverse-jointed legs: the knee forward, the ankle behind
      thigh.seg([0, 0, 0], [0, -KNEE, 0.14], 0.1, 0.075, c, 7); thigh.box(0, -0.2, 0.1, 0.05, 0.22, 0.12, t);
      shin.seg([0, 0, 0.14], [0, -0.3, -0.12], 0.065, 0.05, dk, 6); shin.ball(0, -0.3, -0.12, 0.055, rgb(80, 84, 94), 6, 4); shin.seg([0, -0.3, -0.12], [0, -0.46, 0.02], 0.05, 0.045, rgb(70, 74, 84), 6);
      shin.mat = 1; shin.dome(0, 0.02, 0.2, 0.09, 0.08, 0.08, shade(c, 1.1), 8, 3); shin.mat = 0;
      for (const a of [-0.45, 0, 0.45]) shin.frus(Math.sin(a) * 0.08, -0.5, 0.06 + Math.cos(a) * 0.08, 0.07, 0.06, 0.2, 0.05, 0.14, c);
      uarm.box(0, -0.18, 0, 0.13, 0.36, 0.14, c); farm.box(0, -0.2, 0, 0.13, 0.36, 0.14, dk); farm.frus(0.0, -0.42, 0.02, 0.15, 0.1, 0.16, 0.12, 0.12, rgb(90, 96, 108));
      farm.mat = 1; farm.tri([0.075, 0.02, -0.02], [0.08, -0.48, 0.0], [0.08, 0.02, 0.16], rgb(200, 210, 230)); farm.mat = 0;
    } else { // LANTERN
      torso.box(0, 1.0, 0, 0.46, 0.16, 0.36, dk); torso.frus(0, 0.94, 0, 0.42, 0.16, 0.34, 0.54, 0.4, rgb(70, 74, 84));
      torso.box(0, 1.38, 0, 0.84, 0.56, 0.5, c, shade(c, 1.12)); torso.frus(0, 1.66, 0, 0.84, 0.1, 0.5, 0.7, 0.42, shade(c, 1.1));
      torso.box(0, 1.36, 0.26, 0.62, 0.34, 0.04, shade(c, 0.85)); panel(torso, [-0.31, 1.2, 0.285], [0.31, 1.2, 0.285]); panel(torso, [-0.31, 1.52, 0.285], [0.31, 1.52, 0.285]); panel(torso, [0, 1.2, 0.29], [0, 1.52, 0.29]);
      torso.box(0, 1.1, 0.24, 0.5, 0.06, 0.04, t);
      torso.ball(0, 1.86, 0.04, 0.2, shade(c, 0.9), 10, 6); torso.mat = 2; torso.ball(0, 1.86, 0.2, 0.085, vis, 8, 5); torso.mat = 0; torso.cyl(0, 1.85, 0.18, 0.11, 0.03, 10, t, 0.11, false);
      torso.seg([-0.16, 1.95, -0.05], [-0.22, 2.3, -0.1], 0.01, 0.005, dk, 4); torso.mat = 2; torso.ball(-0.22, 2.31, -0.1, 0.02, rgb(255, 230, 120), 5, 3); torso.mat = 0;
      for (const sd of [-1, 1]) { torso.frus(sd * 0.5, 1.56, 0, 0.26, 0.2, 0.36, 0.2, 0.3, shade(c, 0.92)); torso.box(sd * 0.5, 1.68, 0, 0.26, 0.04, 0.34, t); }
      // the arc lamp cannon on the right shoulder
      torso.push(M.mul(M.T(0.52, 1.9, 0.02), M.Rx(Math.PI / 2 - 0.15))); torso.cyl(0, -0.3, 0, 0.13, 0.6, 12, rgb(60, 62, 72), 0.11); torso.cyl(0, 0.28, 0, 0.17, 0.06, 12, t, 0.17); torso.mat = 2; torso.cyl(0, 0.33, 0, 0.13, 0.02, 12, vis); torso.mat = 0; torso.pop();
      torso.box(0.52, 1.76, 0, 0.12, 0.12, 0.2, dk);
      // the reactor pack with glowing coils
      torso.box(0, 1.4, -0.36, 0.56, 0.6, 0.24, dk); for (let i = 0; i < 3; i++) { torso.mat = 2; torso.cyl(0, 1.2 + i * 0.18, -0.48, 0.13, 0.04, 10, rgb(200, 140, 255)); torso.mat = 0; }
      thigh.box(0, -0.2, 0, 0.18, 0.42, 0.22, c); thigh.box(0, -0.2, 0.12, 0.14, 0.3, 0.03, t);
      shin.mat = 1; shin.dome(0, 0.02, 0.12, 0.12, 0.1, 0.1, shade(c, 1.1), 8, 3); shin.mat = 0; shin.box(0, -0.22, 0.02, 0.17, 0.42, 0.2, dk); shin.box(0, -0.2, 0.13, 0.14, 0.28, 0.03, c);
      shin.frus(0, -0.5, 0.04, 0.42, 0.08, 0.44, 0.3, 0.32, rgb(70, 74, 84));
      uarm.box(0, -0.18, 0, 0.17, 0.36, 0.18, c); farm.box(0, -0.18, 0, 0.17, 0.32, 0.18, dk); farm.box(0, -0.4, 0.02, 0.2, 0.16, 0.2, rgb(96, 100, 112));
    }
    // joints
    for (const b of [uarm]) { b.mat = 1; b.ball(0, 0, 0, [0.15, 0.09, 0.11][id], rgb(80, 84, 94), 8, 5); b.mat = 0; }
    farm.mat = 1; farm.ball(0, 0, 0, [0.13, 0.075, 0.095][id], rgb(80, 84, 94), 8, 5); farm.mat = 0;
    thigh.mat = 1; thigh.ball(0, 0, 0, [0.15, 0.1, 0.12][id], rgb(80, 84, 94), 8, 5); thigh.mat = 0;
    return { torso: torso.data, thigh: thigh.data, shin: shin.data, uarm: uarm.data, farm: farm.data, leg: thigh.data, arm: uarm.data };
  }
  // gear: 'sword', 'cryo', 'shield' on a forearm (origin at the elbow); the rest on the torso
  function gearModel(g) {
    const b = Builder();
    switch (g) {
      case 'sword': b.mat = 1; b.box(0.1, -0.78, 0.08, 0.04, 0.84, 0.14, rgb(190, 200, 210)); b.tri([0.1, -1.2, 0.01], [0.1, -1.36, 0.08], [0.1, -1.2, 0.15], rgb(220, 226, 236)); b.mat = 2; for (let i = 0; i < 9; i++) b.box(0.1, -0.42 - i * 0.09, 0.165, 0.05, 0.035, 0.04, rgb(255, 120, 40)); b.mat = 0; b.box(0.1, -0.36, 0.06, 0.1, 0.12, 0.2, rgb(50, 50, 56)); break;
      case 'pods': for (const sd of [-1, 1]) { b.frus(sd * 0.52, 1.8, -0.08, 0.24, 0.22, 0.32, 0.2, 0.28, rgb(62, 68, 58), rgb(80, 86, 74)); b.box(sd * 0.52, 1.84, 0.085, 0.26, 0.03, 0.02, rgb(200, 160, 40)); for (let i = 0; i < 6; i++) { b.mat = 2; b.ball(sd * 0.52 + ((i % 3) - 1) * 0.07, 1.92 + (Math.floor(i / 3) - 0.5) * 0.08, 0.085, 0.026, rgb(255, 120, 60), 5, 3); b.mat = 0; } } break;
      case 'shield': b.box(-0.09, -0.2, 0, 0.04, 0.2, 0.2, rgb(60, 64, 72)); b.mat = 2; b.push(M.mul(M.T(-0.12, -0.2, 0), M.Rz(Math.PI / 2))); b.cyl(0, 0, 0, 0.12, 0.02, 12, rgb(120, 220, 255)); b.pop(); b.mat = 0; break;
      case 'cable': b.push(M.mul(M.T(0, 1.42, -0.5), M.Rz(Math.PI / 2))); b.cyl(0, -0.2, 0, 0.14, 0.4, 12, rgb(150, 110, 50)); b.cyl(0, -0.22, 0, 0.17, 0.04, 12, rgb(60, 60, 66)); b.cyl(0, 0.18, 0, 0.17, 0.04, 12, rgb(60, 60, 66)); b.pop(); b.seg([0.2, 1.42, -0.5], [0.42, 1.1, -0.3], 0.015, 0.015, rgb(170, 170, 180), 4); b.mat = 1; b.horn([0.42, 1.1, -0.3], [0, -1, 0.3], 0.16, 0.025, 2.2, [1, 0, 0], rgb(200, 200, 210), 3); b.mat = 0; break;
      case 'cryo': b.box(-0.02, -0.28, 0.12, 0.12, 0.42, 0.12, rgb(200, 220, 240)); b.mat = 2; b.box(-0.02, -0.28, 0.185, 0.04, 0.36, 0.01, rgb(120, 220, 255)); b.push(M.T(-0.02, -0.5, 0.12)); b.cyl(0, 0, 0, 0.055, 0.03, 8, rgb(150, 240, 255)); b.pop(); b.mat = 0; break;
      case 'drones': b.box(0, 0, 0, 0.16, 0.05, 0.16, rgb(200, 205, 215)); b.mat = 2; b.ball(0, -0.03, 0, 0.035, rgb(120, 255, 160), 5, 3); b.mat = 0; for (const [x, z] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) b.cyl(x, 0.03, z, 0.06, 0.01, 8, rgb(80, 80, 90)); break;
      case 'core': b.box(0, 1.36, 0.3, 0.26, 0.26, 0.04, rgb(60, 60, 66)); b.mat = 2; b.ball(0, 1.36, 0.33, 0.1, rgb(255, 150, 60), 9, 6); b.mat = 0; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; b.seg([Math.cos(a) * 0.1, 1.36 + Math.sin(a) * 0.1, 0.33], [Math.cos(a) * 0.17, 1.36 + Math.sin(a) * 0.17, 0.33], 0.015, 0.015, rgb(220, 180, 60), 3); } break;
      case 'thrust': for (const sd of [-1, 1]) { b.cyl(sd * 0.2, 1.1, -0.46, 0.11, 0.5, 10, rgb(90, 96, 108), 0.085); b.cyl(sd * 0.2, 1.0, -0.46, 0.13, 0.1, 10, rgb(60, 62, 70), 0.1); b.mat = 2; b.cyl(sd * 0.2, 0.99, -0.46, 0.09, 0.02, 10, rgb(120, 200, 255)); b.mat = 0; } break;
      case 'plate': b.mat = 1; b.frus(0, 1.18, 0.33, 0.62, 0.42, 0.05, 0.7, 0.05, rgb(140, 146, 156)); for (let i = 0; i < 3; i++) b.seg([-0.28, 1.25 + i * 0.12, 0.37], [0.28, 1.25 + i * 0.12, 0.37], 0.012, 0.012, rgb(80, 84, 94), 4); b.mat = 0; break;
    }
    return b.data;
  }

  // ---------- walls, cities, docks ----------
  function wallModel(s) {
    const b = Builder(), a0 = angOf(s, 0.02), a1 = angOf(s, 0.98), n = 9, H = 0.66, T = 0.34, sc = SECT[Math.floor(s / 2)];
    const P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    for (let i = 0; i < n; i++) {
      const u0 = a0 + (a1 - a0) * i / n, u1 = a0 + (a1 - a0) * (i + 1) / n, um = (u0 + u1) / 2;
      const ri = WALL_R - T / 2, ro = WALL_R + T / 2, y0 = -0.45;
      const col = mix(C.concrete2, C.concrete, hash2(s, i) * 0.6 + 0.2);
      // a battered sea face (sloped), a straight land face, the walkway on top
      b.quad(P(u0, ri - 0.12, y0), P(u1, ri - 0.12, y0), P(u1, ri, H), P(u0, ri, H), shade(col, 0.95));
      b.quad(P(u1, ro, y0), P(u0, ro, y0), P(u0, ro, H), P(u1, ro, H), shade(col, 0.8));
      b.quad(P(u0, ri, H), P(u1, ri, H), P(u1, ro, H), P(u0, ro, H), shade(col, 1.12));
      b.quad(P(u0, ri + 0.02, H + 0.005), P(u1, ri + 0.02, H + 0.005), P(u1, ri + 0.06, H + 0.005), P(u0, ri + 0.06, H + 0.005), rgb(60, 62, 66));
      // the panel joints and the sector's colour band on the sea face
      b.quad(P(u0 + 0.002, ri - 0.125, y0), P(u0 + 0.006, ri - 0.125, y0), P(u0 + 0.006, ri - 0.005, H), P(u0 + 0.002, ri - 0.005, H), rgb(70, 72, 76));
      b.mat = 2; b.quad(P(u0, ri - 0.03, 0.34), P(u1, ri - 0.03, 0.34), P(u1, ri - 0.025, 0.42), P(u0, ri - 0.025, 0.42), shade(sc, 0.85)); b.mat = 0;
      // buttresses into the sea and rip-rap boulders at the foot
      if (i % 3 === 1) { const [x, z] = polar(um, ri - 0.2); b.push(M.mul(M.T(x, -0.2, z), M.Ry(-um))); b.frus(0, -0.25, 0, 0.32, 0.8, 0.18, 0.1, 0.12, shade(col, 0.9)); b.pop(); }
      for (let k = 0; k < 3; k++) { const a = u0 + (u1 - u0) * hash2(i * 3 + k, s), [x, z] = polar(a, ri - 0.25 - hash2(k, i) * 0.25), w = 0.1 + hash2(k + s, i) * 0.1; b.push(M.mul(M.T(x, -0.12, z), M.Ry(hash2(i, k) * 3))); b.box(0, 0, 0, w, w * 0.7, w * 1.1, rgb(88, 90, 92)); b.pop(); }
      // walkway railing posts and lamps
      if (i % 2 === 0) { const [x, z] = polar(um, ro - 0.04); b.box(x, H + 0.1, z, 0.025, 0.2, 0.025, rgb(80, 82, 86)); b.mat = 2; b.ball(x, H + 0.22, z, 0.03, rgb(255, 220, 150), 5, 3); b.mat = 0; }
      if (i % 2 === 1) b.box(...P(um, WALL_R - 0.06, H + 0.08), 0.2, 0.16, 0.2, col);
    }
    for (const a of [a0, a1]) { const [x, z] = polar(a, WALL_R); b.cyl(x, -0.45, z, 0.28, 1.3, 10, rgb(130, 132, 134)); b.cyl(x, 0.85, z, 0.33, 0.08, 10, rgb(150, 152, 154)); b.cyl(x, 0.93, z, 0.12, 0.18, 8, rgb(70, 72, 78)); b.mat = 2; b.ball(x, 1.15, z, 0.08, shade(sc, 1.2), 7, 4); b.mat = 0; }
    return b.data;
  }
  function rubbleModel(s) {
    const b = Builder(), a0 = angOf(s, 0.02), a1 = angOf(s, 0.98);
    // broken stubs of the wall with jagged tops, slabs tipped into the sea, rebar sticking out
    for (let i = 0; i < 9; i++) { const u0 = a0 + (a1 - a0) * i / 9, u1 = a0 + (a1 - a0) * (i + 1) / 9, h = -0.15 + hash2(s, i + 40) * 0.45; if (hash2(i, s + 7) < 0.3) continue; const P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], ri = WALL_R - 0.17, ro = WALL_R + 0.17; const h2 = h + (hash2(i, 3) - 0.5) * 0.25; b.quad(P(u0, ri, -0.45), P(u1, ri, -0.45), P(u1, ri, h2), P(u0, ri, h), C.concrete2); b.quad(P(u1, ro, -0.45), P(u0, ro, -0.45), P(u0, ro, h), P(u1, ro, h2), shade(C.concrete2, 0.8)); b.quad(P(u0, ri, h), P(u1, ri, h2), P(u1, ro, h2), P(u0, ro, h), rgb(96, 94, 92)); for (let k = 0; k < 2; k++) { const a = u0 + (u1 - u0) * (0.3 + k * 0.4), [x, z] = polar(a, WALL_R); b.seg([x, h, z], [x + (hash2(i, k) - 0.5) * 0.2, h + 0.25 + hash2(k, i) * 0.2, z + (hash2(k, i + 3) - 0.5) * 0.2], 0.012, 0.01, rgb(120, 70, 50), 3); } }
    for (let i = 0; i < 14; i++) { const a = angOf(s, 0.08 + 0.84 * hash2(s, i)), r = WALL_R + (hash2(i, s) - 0.6) * 0.9, [x, z] = polar(a, r), w = 0.14 + hash2(i, 3) * 0.24; b.push(M.mul(M.T(x, -0.12 + hash2(i, 9) * 0.12, z), M.mul(M.Ry(hash2(i, 5) * 3), M.Rz((hash2(i, 6) - 0.5) * 1.2)))); b.box(0, 0, 0, w, w * 0.5, w * 1.4, i % 2 ? C.concrete : C.concrete2); b.pop(); }
    for (const a of [a0, a1]) { const [x, z] = polar(a, WALL_R); b.cyl(x, -0.45, z, 0.28, 0.75, 10, rgb(110, 112, 114)); }
    return b.data;
  }
  // a city: towers with windows (the windows are glowing quads, a separate mesh so they can go dark)
  function cityModel(s, part) {
    const b = Builder(), rnd = i => hash2(s * 13 + i, 7);
    const base = cityPos(s), ang = angOf(s);
    for (let i = 0; i < 13; i++) {
      const a = ang + (rnd(i) - 0.5) * 0.6, r = 10.3 + (rnd(i + 40) - 0.5) * 1.7, [x, z] = polar(a, r), h = 0.55 + rnd(i + 80) * 2.1 * (1 - Math.abs(r - 10.3) * 0.3), w = 0.36 + rnd(i + 120) * 0.3, y = landAt(x, z) - 0.05;
      const broken = part === 'dmg' ? i % 2 === 0 : part === 'ruin';
      const hh = broken ? h * (0.2 + rnd(i + 9) * 0.25) : h;
      if (part === 'win' || part === 'winHalf') {
        if (part === 'winHalf' && i % 2 === 0) continue;
        b.mat = 2;
        const rows = Math.max(1, Math.floor(hh / 0.18));
        for (let k = 0; k < rows; k++) for (const [dx, dz, nx, nz] of [[0, w / 2 + 0.003, 0, 1], [0, -w / 2 - 0.003, 0, -1], [w / 2 + 0.003, 0, 1, 0], [-w / 2 - 0.003, 0, -1, 0]]) {
          if (hash2(i * 7 + k, dx * 31 + dz * 17) < 0.35) continue;
          const cy = y + 0.12 + k * 0.18, col = hash2(i, k) < 0.2 ? C.winC : C.win;
          b.push(M.mul(M.T(x + dx, cy, z + dz), M.Ry(Math.atan2(nx, nz)))); b.quad([-w * 0.34, 0, 0], [w * 0.34, 0, 0], [w * 0.34, 0.08, 0], [-w * 0.34, 0.08, 0], col); b.pop();
        }
        b.mat = 0; continue;
      }
      const col = mix(C.tower, C.tower2, rnd(i + 200)), top = shade(col, 1.2);
      b.box(x, y + hh / 2, z, w, hh, w, col, top);
      if (!broken && h > 1.2 && rnd(i + 300) < 0.6) { b.box(x, y + hh + 0.12, z, w * 0.68, 0.24, w * 0.68, shade(col, 1.05), top); b.box(x, y + hh + 0.27, z, w * 0.4, 0.06, w * 0.4, shade(col, 0.8)); }
      if (!broken) b.box(x, y + hh + 0.015, z, w * 1.02, 0.03, w * 1.02, shade(col, 0.7));
      if (!broken && h > 1.0) { b.box(x, y + hh + 0.3, z, 0.03, 0.3, 0.03, C.steel); b.mat = 2; b.ball(x, y + hh + 0.46, z, 0.03, rgb(255, 60, 50), 5, 3); b.mat = 0; }
      if (broken) for (let k = 0; k < 3; k++) b.box(x + (rnd(k + i) - 0.5) * 0.4, y + 0.05, z + (rnd(k + i + 3) - 0.5) * 0.4, 0.14, 0.1, 0.12, C.concrete2);
    }
    return b.data;
  }
  function dockModel(s) {
    const b = Builder(), [x, , z] = dockPos(s), a = angOf(s, 0.7);
    b.push(M.mul(M.T(x, 0, z), M.Ry(-a))); b.box(0, 0.05, 0, 1.1, 0.1, 0.38, rgb(100, 90, 80)); for (let i = 0; i < 5; i++) b.cyl(-0.48 + i * 0.24, -0.4, 0.16, 0.04, 0.45, 6, rgb(80, 70, 60));
    b.box(0.25, 0.6, -0.1, 0.08, 1.1, 0.08, rgb(220, 170, 40)); b.box(0.25, 1.15, 0.12, 0.06, 0.06, 0.75, rgb(220, 170, 40)); b.seg([0.25, 1.12, 0.45], [0.25, 0.55, 0.45], 0.008, 0.008, rgb(60, 60, 60), 3); b.box(0.25, 0.52, 0.45, 0.1, 0.06, 0.1, rgb(60, 60, 66));
    b.mat = 2; b.ball(0.25, 1.22, -0.1, 0.03, rgb(255, 60, 50), 5, 3); b.ball(-0.5, 0.16, 0.16, 0.025, rgb(255, 220, 150), 5, 3); b.mat = 0;
    for (const [bx, bz, L, c] of [[-0.25, 0.38, 0.5, rgb(170, 60, 50)], [0.35, 0.42, 0.38, rgb(220, 220, 225)]]) { b.anim = 7; b.frus(bx, -0.03, bz, L, 0.09, 0.16, L * 1.15, 0.2, c, rgb(200, 190, 170)); b.box(bx - L * 0.15, 0.1, bz, L * 0.35, 0.09, 0.12, rgb(230, 230, 235)); b.mat = 2; b.box(bx - L * 0.15, 0.11, bz + 0.061, L * 0.25, 0.03, 0.005, rgb(255, 220, 150)); b.mat = 0; b.anim = 0; }
    b.pop();
    return b.data;
  }
  function ringModel(r0, r1, n, dash) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { if (dash && k % 3 === 2) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function sectorFan(s, r0, r1) { const b = Builder(), n = 10; for (let k = 0; k < n; k++) { const a0 = angOf(s, k / n), a1 = angOf(s, (k + 1) / n); b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }

  // ---------- the Hive Mother and her cavern ----------
  // Nhal-Varu: a vast alien queen growing out of the hive floor. A breathing egg sac behind her, a spine and a ribcage
  // around the brood heart (seen between the ribs), armoured chest plates over the core (they crack open in phase 3), a
  // long crested head with a row of eyes, and three segmented claws ending in scythes, each with a glowing weak point.
  const MO = { flesh: rgb(118, 60, 132), flesh2: rgb(150, 78, 164), dark: rgb(58, 26, 70), bone: rgb(214, 190, 170), vein: rgb(255, 90, 220) };
  function motherBody() {
    const b = Builder();
    // roots spreading over the floor and the fleshy base
    b.egg(0, 0.3, -0.6, 3.2, 1.1, 2.8, MO.dark, 16, 7);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, r0 = 2.4; b.horn([Math.cos(a) * r0, 0.4, -0.6 + Math.sin(a) * r0], [Math.cos(a), -0.25, Math.sin(a)], 2.6 + hash2(i, 3), 0.28, 0.6, [0, 1, 0], i % 2 ? MO.dark : MO.flesh, 4); }
    // the egg sac behind her, breathing, lit from inside
    b.anim = 3; b.egg(0, 2.4, -3.6, 2.5, 2.1, 3.0, rgb(96, 46, 104), 16, 10); b.anim = 0;
    b.mat = 2; b.anim = 6; for (let i = 0; i < 22; i++) { const a = i * 2.39, el = -0.2 + hash2(i, 7) * 1.2; b.ball(Math.cos(a) * Math.cos(el) * 2.35, 2.4 + Math.sin(el) * 1.95, -3.6 + Math.sin(a) * Math.cos(el) * 2.8, 0.22 + hash2(i, 8) * 0.16, i % 3 ? rgb(255, 130, 220) : rgb(255, 200, 140), 8, 5); } b.anim = 0; b.mat = 0;
    b.mat = 1; for (let i = 0; i < 6; i++) { const z = -5.6 + i * 0.75, k = Math.sqrt(Math.max(0.1, 1 - Math.pow((z + 3.6) / 3.0, 2))); b.horn([-2.45 * k, 1.6, z], [0, 1, 0.05], 4.2 * k, 0.16, -2.9, [0, 0, 1], MO.dark, 7); } b.mat = 0;
    // the spine and the torso rising out of the base
    for (let i = 0; i < 7; i++) { const y = 0.9 + i * 0.72; b.mat = 1; b.egg(0, y, -0.7 - i * 0.05, 1.5 - i * 0.1, 0.42, 1.1, i % 2 ? MO.flesh : MO.flesh2, 14, 6); b.mat = 0; b.horn([0, y + 0.2, -1.6], [0, 0.6, -1], 0.7, 0.16, 0.6, [1, 0, 0], MO.bone, 3); }
    // the ribcage around the brood heart (heart at 0, 3.4, 1.6): curved ribs from the spine around to the front
    b.mat = 1; for (let i = 0; i < 6; i++) { const y = 2.2 + i * 0.5, w = 1.25 - Math.abs(i - 2.5) * 0.12; for (const sd of [-1, 1]) b.horn([sd * 0.5, y, -0.5], [sd, 0.05, 0.25], 2.9 * w, 0.13, -sd * 2.5, [0, 1, 0], MO.bone, 7); } b.mat = 0;
    b.mat = 2; b.ball(0, 3.4, 1.0, 0.9, rgb(120, 20, 70), 12, 7); b.mat = 0; // the dark cavity glow behind the heart
    // shoulders
    for (const sd of [-1, 1]) { b.mat = 1; b.egg(sd * 2.6, 4.3, 0.0, 1.0, 0.85, 0.95, MO.flesh2, 14, 7); b.dome(sd * 2.6, 4.75, 0.0, 0.9, 0.6, 0.85, MO.dark, 12, 4); b.mat = 0; for (let k = 0; k < 3; k++) b.horn([sd * (2.3 + k * 0.4), 5.1, -0.3 + k * 0.1], [sd * 0.4, 1, -0.3], 0.9 - k * 0.15, 0.13, 0.6, [0, 0, 1], MO.bone, 3); }
    b.seg([0, 3.0, 0.4], [0, 3.0, 1.2], 0.5, 0.45, MO.flesh, 9);
    // the neck and the long crested head
    b.seg([0, 5.2, -0.3], [0, 6.2, 0.7], 0.7, 0.5, MO.flesh, 10);
    b.mat = 1; b.egg(0, 6.5, 1.0, 0.85, 0.7, 1.1, MO.flesh2, 14, 8);
    b.push(M.mul(M.T(0, 7.15, -0.15), M.Rx(-0.55))); b.egg(0, 0, 0, 0.6, 0.55, 1.9, MO.dark, 14, 8); for (let i = 0; i < 5; i++) b.dome(0, 0.42 - i * 0.02, 0.9 - i * 0.45, 0.42 - i * 0.04, 0.22, 0.3, MO.flesh, 10, 3); b.pop(); b.mat = 0;
    for (let i = 0; i < 9; i++) { const a = -1.6 + i * 0.4; b.horn([Math.sin(a) * 0.7, 6.9, 0.7 + Math.cos(a) * 0.4 - 0.3], [Math.sin(a), 0.9, -0.6], 1.3 - Math.abs(i - 4) * 0.1, 0.12, 0.6, [Math.cos(a), 0, -Math.sin(a)], MO.bone, 4); }
    b.anim = 2; for (const sd of [-1, 1]) { b.horn([sd * 0.42, 6.0, 1.85], [sd * 0.4, -0.7, 1], 1.4, 0.16, -sd * 1.9, [1, 0, 0], MO.bone, 5); b.horn([sd * 0.2, 5.95, 2.0], [sd * 0.1, -1, 0.4], 0.8, 0.08, 0.3, [1, 0, 0], MO.bone, 3); } b.anim = 0;
    b.mat = 2; for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) b.ball(sd * (0.25 + i * 0.18), 6.62 + (i % 2) * 0.12 - i * 0.04, 1.95 - i * 0.2, 0.12 - i * 0.015, MO.vein, 8, 5); b.mat = 0;
    // glowing veins over the body
    b.mat = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.horn([Math.cos(a) * 1.4, 1.0, -0.7 + Math.sin(a) * 1.0], [Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2], 2.6, 0.04, 0.8, [Math.cos(a), 0, Math.sin(a)], MO.vein, 5); } b.mat = 0;
    return b.data;
  }
  // the armour over her core; in phase 3 it lies cracked open with molten seams
  function motherChest(cracked) {
    const b = Builder(); b.mat = 1;
    if (!cracked) { for (let i = 0; i < 3; i++) b.dome(0, 4.3 + i * 0.36, 1.25 - i * 0.08, 1.0 - i * 0.14, 0.5, 0.55, i % 2 ? MO.dark : rgb(84, 40, 96), 14, 5); }
    else { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = 0.95; b.push(M.mul(M.T(Math.cos(a) * r, 4.9 + Math.sin(a) * r * 0.7, 1.1), M.mul(M.Rz(a), M.Rx(-0.6)))); b.dome(0, 0, 0, 0.42, 0.22, 0.32, i % 2 ? MO.dark : rgb(84, 40, 96), 8, 3); b.pop(); b.mat = 2; b.seg([Math.cos(a) * 0.45, 4.9 + Math.sin(a) * 0.32, 1.45], [Math.cos(a) * 0.85, 4.9 + Math.sin(a) * 0.6, 1.3], 0.045, 0.02, rgb(255, 200, 120), 4); b.mat = 1; } }
    b.mat = 0; return b.data;
  }
  function motherClaw(col, broken) {
    const b = Builder(), c = broken ? rgb(70, 46, 66) : MO.flesh2, dk = broken ? rgb(50, 34, 50) : MO.dark;
    b.mat = 1; b.ball(0, 0, 0, 0.62, dk, 12, 7); b.mat = 0;
    b.seg([0, 0, 0], [0, -1.3, 1.2], 0.48, 0.36, c, 10);
    b.mat = 1; for (let i = 0; i < 3; i++) { const u = 0.2 + i * 0.25; b.push(M.mul(M.T(0, -1.3 * u, 1.2 * u), M.Rx(Math.atan2(1.2, 1.3) - Math.PI / 2 + Math.PI))); b.cyl(0, -0.12, 0, 0.5 - i * 0.04, 0.24, 10, i % 2 ? dk : shade(c, 1.15), 0.44 - i * 0.04); b.pop(); } b.mat = 0;
    if (broken) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.horn([Math.cos(a) * 0.3, -1.35 + Math.sin(a) * 0.3, 1.25], [Math.cos(a) * 0.4, -0.5 + Math.sin(a) * 0.4, 1], 0.35, 0.09, 0.2, [0, 1, 0], MO.bone, 2); } b.mat = 2; b.ball(0, -1.4, 1.3, 0.2, rgb(110, 40, 80), 7, 4); b.mat = 0; return b.data; }
    b.mat = 1; b.cyl(0, -1.3, 1.2, 0.5, 0.06, 12, dk, 0.5); b.mat = 0;
    b.seg([0, -1.3, 1.2], [0, -2.6, 1.6], 0.36, 0.26, c, 10);
    for (let i = 0; i < 4; i++) { const u = 0.15 + i * 0.22; b.horn([0, -1.3 - 1.3 * u + 0.25, 1.2 + 0.4 * u - 0.1], [0, 0.4, -1], 0.42 - i * 0.06, 0.08, 0.5, [1, 0, 0], MO.bone, 2); }
    b.mat = 1; b.ball(0, -2.6, 1.6, 0.3, dk, 10, 6); b.horn([0, -2.6, 1.6], [0, -0.55, 1], 2.4, 0.26, 1.3, [1, 0, 0], rgb(226, 206, 190), 7);
    for (const sd of [-1, 1]) b.horn([sd * 0.18, -2.65, 1.7], [sd * 0.5, -0.7, 0.8], 1.1, 0.12, -sd * 0.6, [0, 1, 0], MO.bone, 4); b.mat = 0;
    b.mat = 2; b.anim = 6; b.egg(0, -1.3, 1.32, 0.44, 0.44, 0.44, col, 14, 9); b.anim = 0; b.mat = 0;
    return b.data;
  }
  function clawPlate() { const b = Builder(); b.mat = 1; b.push(M.Rx(-0.75)); b.dome(0, -0.1, 0, 0.55, 0.32, 0.4, rgb(118, 108, 128), 12, 4); b.cyl(0, -0.12, 0, 0.56, 0.05, 12, rgb(80, 72, 92), 0.56); b.pop(); b.mat = 0; return b.data; }
  function cavernModel() {
    const b = Builder();
    // the floor: a hive of cells, rising into walls at the edge
    const R = 16, n = 30;
    const h = (r, a) => (noise(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6) - 0.5) * 0.5 + smooth(9, 16, r) * 4.5;
    for (let i = 0; i < n; i++) for (let k = 0; k < 44; k++) {
      const r0 = i / n * R, r1 = (i + 1) / n * R, a0 = k / 44 * TAU, a1 = (k + 1) / 44 * TAU;
      const P = (r, a) => [Math.cos(a) * r, h(r, a), Math.sin(a) * r];
      const cc = mix(rgb(36, 18, 44), rgb(70, 34, 66), noise(i * 0.7, k * 0.5) * (1 - smooth(10, 16, r0) * 0.5));
      b.quad(P(r0, a0), P(r0, a1), P(r1, a1), P(r1, a0), cc);
    }
    // the ceiling: a dark dome of flesh far overhead, with stalactites
    b.push(M.mul(M.T(0, -1, -1), M.S(29, 18, 29))); b.ball(0, 0, 0, 1, rgb(30, 12, 36), 24, 8, Math.PI / 2); b.pop(); // big enough that every cavern camera is inside it
    for (let k = 0; k < 26; k++) { const a = hash2(k, 11) * TAU, r = 4 + hash2(k, 12) * 9, [x, z] = polar(a, r), yTop = 11.5 - r * 0.25, L = 1.5 + hash2(k, 13) * 3; b.seg([x, yTop, z], [x + (hash2(k, 14) - 0.5) * 0.4, yTop - L, z], 0.32 + hash2(k, 15) * 0.25, 0.02, rgb(64, 34, 62), 6); b.mat = 2; b.ball(x + (hash2(k, 14) - 0.5) * 0.4, yTop - L - 0.05, z, 0.06, rgb(120, 255, 230), 5, 3); b.mat = 0; }
    // ribs arching overhead
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.2, [x, z] = polar(a, 12.5); b.seg([x, 2, z], [x * 0.75, 7, z * 0.75], 0.6, 0.45, rgb(90, 64, 70), 7); b.seg([x * 0.75, 7, z * 0.75], [x * 0.35, 10.5, z * 0.35], 0.45, 0.2, rgb(100, 72, 78), 7); }
    // bioluminescent veins crawling over the floor from her base
    b.mat = 2; for (let k = 0; k < 16; k++) { let a = k / 16 * TAU + hash2(k, 21), r = 2.8; for (let j = 0; j < 7; j++) { const a2 = a + (hash2(k, j) - 0.5) * 0.5, r2 = r + 0.9 + hash2(j, k) * 0.6; const p0 = polar(a, r), p1 = polar(a2, r2); b.seg([p0[0], h(r, a) + 0.04, p0[1] - 1.6], [p1[0], h(r2, a2) + 0.04, p1[1] - 1.6], 0.05 * (1 - j / 8), 0.04 * (1 - j / 8), k % 3 ? rgb(90, 230, 220) : rgb(255, 90, 220), 4); a = a2; r = r2; } } b.mat = 0;
    // egg pods, cocoons on the walls, and glowing pools
    for (let k = 0; k < 18; k++) { const a = hash2(k, 4) * TAU, r = 6 + hash2(k, 5) * 5, [x, z] = polar(a, r); b.egg(x, 0.35, z, 0.38, 0.55, 0.38, rgb(120, 70, 90), 9, 6); b.mat = 2; b.anim = 6; b.ball(x, 0.75, z, 0.13, rgb(255, 140, 220), 6, 4); b.anim = 0; b.mat = 0; }
    for (let k = 0; k < 10; k++) { const a = hash2(k, 31) * TAU, r = 12.5 + hash2(k, 32), [x, z] = polar(a, r), y = h(r, a) + 1.5 + hash2(k, 33) * 2; b.egg(x, y, z, 0.5, 0.9, 0.5, rgb(140, 110, 120), 9, 6); b.mat = 2; b.ball(x * 0.97, y, z * 0.97, 0.2, rgb(255, 170, 120), 6, 4); b.mat = 0; }
    b.mat = 2; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5, [x, z] = polar(a, 7.5); b.cyl(x, 0.02, z, 1.1, 0.02, 16, rgb(60, 210, 190)); b.cyl(x, 0.03, z, 0.55, 0.02, 12, rgb(150, 255, 230)); } b.mat = 0;
    return b.data;
  }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform vec3 uAmbA; uniform vec3 uAmbB; uniform vec3 uSun;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n, vec3 w){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(uAmbA, uAmbB, hemi);
      float rift = 1.0 / (1.0 + dot(w.xz, w.xz) * 0.08); vec3 rg = vec3(0.45, 0.25, 0.9) * rift * max(0.0, 0.4 + 0.6 * dot(n, normalize(vec3(-w.x, 1.2, -w.z))));
      return c * (amb + uSun * d + rg); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); return mix(col, uFogC, f * 0.85); }`;
  // uAnim: (time phase, leg stride, breathing, leg top height); uAnim2: (wing flap, jaw clack, tail sway, pulse)
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM; uniform vec4 uAnim; uniform vec4 uAnim2;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ float an = floor(aT / 4.0 + 0.01); float mt = aT - an * 4.0; vec3 p = aP; float ph = uAnim.x;
      if (an > 0.5) {
        if (an < 1.5) { float w = clamp(1.0 - p.y / max(0.05, uAnim.w), 0.0, 1.0); float sd = p.x > 0.0 ? 3.14159 : 0.0; float q = ph * 9.0 + p.z * 7.0 + sd; p.z += cos(q) * uAnim.y * w; p.y += max(0.0, sin(q)) * uAnim.y * w * 0.8; }
        else if (an < 2.5) { float c = max(0.0, sin(ph * 5.0)) * uAnim2.y; p.x *= 1.0 - 0.35 * c; }
        else if (an < 3.5) { p += aN * uAnim.z * (0.5 + 0.5 * sin(ph * 1.7)); }
        else if (an < 4.5) { float f = sin(ph * 14.0) * uAnim2.x; p.y += abs(p.x) * f; p.x *= 1.0 - abs(f) * 0.15; }
        else if (an < 5.5) { p.x += sin(ph * 1.6 + p.z * 1.5) * uAnim2.z * abs(p.z); }
        else if (an < 6.5) { p += aN * uAnim2.w * (0.5 + 0.5 * sin(ph * 4.5 + p.x * 9.0 + p.z * 7.0)); }
        else { p.y += sin(ph * 2.0 + p.x * 3.0 + p.z * 2.0) * 0.04; }
      }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = mt; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT; uniform vec3 uRim; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow; uniform vec3 uHit;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      if (vT > 1.5) { vec3 v0 = normalize(uEye - vW); float f = max(dot(n, v0), 0.0); vec3 gc = vC * (0.42 + 0.7 * f + 0.25 * max(dot(n, uLight), 0.0)) * (1.0 + uGlow) + vC * pow(f, 6.0) * 0.35;
        gl_FragColor = vec4(grade(gc, vW) * mix(vec3(1.0), uTint.rgb, 0.6), uTint.a); return; }
      vec3 col = lit(vC, n, vW);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5); col += uRim * rim;
      if (vT > 0.5) { vec3 h = normalize(uLight + v); col += vec3(0.9, 0.95, 1.0) * pow(max(dot(n, h), 0.0), 28.0) * 0.6; }
      col *= uTint.rgb; col += uHit;
      // under the water: tinted and dimmer
      if (vW.y < 0.0) col = mix(col, vec3(0.03, 0.12, 0.16), clamp(-vW.y * 1.4, 0.0, 0.55));
      gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  // the sea floor and the land: one mesh, colour per vertex, material in aM (x: sector colour weight, y: rift glow, z: land)
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec4 aM; uniform mat4 uVP;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ vW = aP; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_T = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM; uniform float uRift;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.86 + 0.18 * vnoise(p * 3.0) + 0.08 * vnoise(p * 11.0);
      vec3 col = lit(c, n, vW);
      float r = length(p);
      // the rift's glow on the floor around it, pulsing
      float g = (1.0 - smoothstep(0.6, 3.2, r)) * (0.65 + 0.35 * sin(uTime * 1.7 - r * 2.5)) * (1.0 + uRift);
      col += vec3(0.55, 0.25, 1.0) * g * 0.55 + vec3(0.2, 0.9, 0.8) * (1.0 - smoothstep(0.0, 1.0, r)) * 0.8 * (1.0 + uRift);
      // caustics: light rippling over the sea floor under the water
      if (vW.y < -0.05 && r < 7.9) { vec2 q = p * 1.7 + vec2(uTime * 0.25, uTime * 0.18); float c1 = abs(sin(q.x + vnoise(q * 0.9 + uTime * 0.3) * 4.0) * sin(q.y + vnoise(q.yx * 0.8 - uTime * 0.25) * 4.0)); float cau = pow(1.0 - c1, 6.0); col += vec3(0.25, 0.55, 0.65) * cau * 0.22 * smoothstep(1.2, 3.0, r); }
      // veins of light crawling out from the rift
      float vein = smoothstep(0.92, 1.0, sin(atan(p.y, p.x) * 9.0 + vnoise(p * 1.4) * 5.0)) * (1.0 - smoothstep(1.0, 4.5, r)) * step(vW.y, -0.1);
      col += vec3(0.6, 0.3, 1.0) * vein * (0.4 + 0.3 * sin(uTime * 2.0 + r));
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  const FS_W = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM; uniform float uRift;
    void main(){ float t = uTime; vec2 p = vW.xz; float r = length(p);
      float nx = (vnoise(p * 2.2 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 3.1 + vec2(-t * 0.2, t * 0.3) + 7.0)) * 0.18;
      float nz = (vnoise(p * 2.6 + vec2(-t * 0.3, t * 0.15) + 3.0) - vnoise(p * 2.0 + vec2(t * 0.2, -t * 0.3) + 11.0)) * 0.18;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      float depth = vC.x;
      vec3 deep = vec3(0.02, 0.05, 0.12), mid = vec3(0.03, 0.17, 0.25), shallow = vec3(0.07, 0.32, 0.36);
      vec3 c = mix(shallow, mid, smoothstep(0.0, 0.5, depth)); c = mix(c, deep, smoothstep(0.5, 1.0, depth));
      vec3 sc = vec3(vM.y, vM.z, vM.w); c = mix(c, sc * 0.6, 0.2 + 0.22 * smoothstep(1.5, 7.6, r));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.55 + 0.6 * d) + uAmbB * 0.08;
      vec3 hv = normalize(uLight + v); col += vec3(0.75, 0.85, 1.0) * pow(max(dot(n, hv), 0.0), 120.0) * 0.55;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.4)), v), 0.0), 4.0); col = mix(col, vec3(0.25, 0.32, 0.5), fr * 0.5);
      // the rift: an eye of light under the water
      float g = (1.0 - smoothstep(0.4, 3.0, r)); col += vec3(0.45, 0.2, 0.95) * g * (0.7 + 0.3 * sin(t * 1.7 - r * 2.5)) * (0.8 + uRift * 1.6);
      float swirl = smoothstep(0.6, 1.0, sin(atan(p.y, p.x) * 3.0 + r * 3.0 - t * 1.4)) * (1.0 - smoothstep(0.3, 1.6, r));
      col += vec3(0.3, 1.0, 0.9) * swirl * 0.35 * (1.0 + uRift);
      // surf against the wall and the shore
      float surf = smoothstep(0.75, 1.0, sin(r * 9.0 - t * 2.2 + vnoise(p * 2.0) * 3.0)) * smoothstep(7.2, 7.9, r) * (1.0 - smoothstep(8.6, 9.0, r));
      col = mix(col, vec3(0.85, 0.92, 0.95), surf * 0.4);
      float a = mix(0.62, 0.9, smoothstep(0.0, 1.0, depth)); a = mix(a, 0.5, g);
      gl_FragColor = vec4(grade(col, vW), a); }`;

  function Renderer(canvas, hooks) {
    hooks = hooks || {};
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true, stencil: true });
    if (!gl) return null;
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    let lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { if (hooks.lost) hooks.lost(); else root.location.reload(); });
    const SPEED = () => root.BL_TEST_SPEED || 1;
    const UNAMES = ['uVP', 'uM', 'uTime', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uGlow', 'uFogN', 'uFogF', 'uAmbA', 'uAmbB', 'uSun', 'uRift', 'uHit', 'uAnim', 'uAnim2', 'uRim'];
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = {}; for (const a of names) A[a] = gl.getAttribLocation(p, a);
      const U = {}; for (const k of UNAMES) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O, ['aP', 'aN', 'aC', 'aT']), PT = program(VS_T, FS_T, ['aP', 'aN', 'aC', 'aM']), PW = program(VS_T, FS_W, ['aP', 'aN', 'aC', 'aM']);
    let curP = null, lastBuf = null;
    const use = Pg => { if (curP === Pg) return; lastBuf = null; for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.useProgram(Pg.p); for (const k in Pg.A) if (Pg.A[k] >= 0) gl.enableVertexAttribArray(Pg.A[k]); curP = Pg; frameUniforms(Pg); };
    const buf = (data, kind) => { lastBuf = null; const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 10 });
    const ID = M.id(), WHITE = [1, 1, 1, 1], NOHIT = [0, 0, 0], NOANIM = [0, 0, 0, 1], NOANIM2 = [0, 0, 0, 0];
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      if (lastBuf !== m.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); lastBuf = m.buf; }
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uGlow, opt.glow || 0); gl.uniform3fv(U.uHit, opt.hit || NOHIT);
      gl.uniform4fv(U.uAnim, opt.anim || NOANIM); gl.uniform4fv(U.uAnim2, opt.anim2 || NOANIM2);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawGrid(Pg, vb, ib, n) {
      use(Pg); const A = Pg.A; lastBuf = null; gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, 52, 36);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    // ---------- the static scene: sea floor + land (polar grid), and the water ----------
    function polarGrid(rIn, rOut, nr, na, fn) {
      const V = [], I = [];
      for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) {
        const r = rIn + (rOut - rIn) * Math.pow(i / nr, 1.0), a = k / na * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
        V.push(...fn(x, z, r, a));
      }
      for (let i = 0; i < nr; i++) for (let k = 0; k < na; k++) { const a = i * (na + 1) + k, b2 = a + 1, c = a + na + 1, d = c + 1; I.push(a, c, b2, b2, c, d); }
      return { V: new Float32Array(V), I: new Uint16Array(I) };
    }
    const sectorTint = (a) => { let u = ((a + TAU / 4 + TAU / 12) / (TAU / NS)) % NS; if (u < 0) u += NS; const s = Math.floor(u); return SECT[Math.floor(s / 2)]; };
    const floorGeo = polarGrid(0.02, 19, 74, 96, (x, z, r, a) => {
      const h = floorAt(x, z), e = 0.05, hx = floorAt(x + e, z) - floorAt(x - e, z), hz = floorAt(x, z + e) - floorAt(x, z - e), n = norm([-hx / (2 * e), 1, -hz / (2 * e)]);
      let c;
      if (r < RB[0]) c = mix(rgb(30, 14, 50), rgb(90, 50, 140), smooth(0.2, 1.0, r));
      else if (r < WALL_R + 0.1) { c = mix(rgb(46, 52, 64), rgb(108, 102, 86), smooth(RB[0], WALL_R, r)); c = mix(c, sectorTint(a), 0.3 + 0.22 * smooth(RB[1], WALL_R, r)); const band = RB.some(b => Math.abs(r - b) < 0.05) ? 0.25 : 0; c = mix(c, rgb(140, 200, 220), band); }
      else { const sand = 1 - smooth(LAND_R + 0.1, LAND_R + 0.7, r); c = mix(mix(rgb(30, 38, 40), rgb(48, 54, 50), fbm(x * 0.5, z * 0.5)), rgb(110, 104, 88), sand); let cl = 0; for (let s2 = 0; s2 < NS; s2++) { const cp = cityPos(s2); cl = Math.max(cl, 1 - smooth(0.6, 2.4, Math.hypot(x - cp[0], z - cp[2]))); } c = mix(c, rgb(120, 96, 64), cl * 0.55); c = mix(c, rgb(14, 18, 26), smooth(11.5, 16, r)); }
      return [x, h, z, n[0], n[1], n[2], c[0], c[1], c[2], 0, 0, 0, 0];
    });
    const waterGeo = polarGrid(0.02, 8.55, 30, 96, (x, z, r, a) => { const depth = clamp(1 - (r - 0.6) / 7.2, 0, 1); const sc = sectorTint(a); return [x, 0, z, 0, 1, 0, depth, 0, 0, 0, sc[0], sc[1], sc[2]]; });
    const scene = { fv: buf(floorGeo.V), fi: buf(floorGeo.I, gl.ELEMENT_ARRAY_BUFFER), fn: floorGeo.I.length, wv: buf(waterGeo.V), wi: buf(waterGeo.I, gl.ELEMENT_ARRAY_BUFFER), wn: waterGeo.I.length };
    // the ocean beyond the land and the board's dark outer sea
    let LIGHT = norm([-0.5, 0.75, 0.35]);
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    // ---------- camera ----------
    let vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 20, 20]; const fovy = 0.7;
    const cam = { yaw: 0, pitch: 0.9, dist: 26, tx: 0, tz: 0.6, ty: { yaw: 0, pitch: 0.9, dist: 26, tx: 0, tz: 0.6 }, fitDist: 26, maxD: 40, minD: 4, user: 0, shake: 0, home: true, safe: { l: 0, t: 0, r: 0, b: 0 }, shift: [0, 0] };
    // a lens shift moves the picture's centre into the middle of the free area (the part the chips and the rail don't cover)
    const SHIFT = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cam.shift[0], cam.shift[1], 0, 1];
    const viewMat = (yaw, pitch, dist, tx, tz, ty) => { const c = [tx, ty || 0, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, Math.max(0.1, dist * 0.04), dist * 4 + 60), M.look(e, c, [0, 1, 0]))) }; };
    const fw = () => vw - cam.safe.l - cam.safe.r, fh = () => vh - cam.safe.t - cam.safe.b;
    const portrait = () => fw() / Math.max(1, fh()) < 0.85;
    function fit(instant) {
      // the whole board, walls and cities included, fits the free area of the screen
      const S2 = cam.safe; cam.shift = [(S2.l - S2.r) / vw, (S2.b - S2.t) / vh];
      const x0 = -1 + 2 * S2.l / vw, x1 = 1 - 2 * S2.r / vw, y1 = 1 - 2 * S2.t / vh, y0 = -1 + 2 * S2.b / vh, mx = (x1 - x0) * 0.005, my = (y1 - y0) * 0.02;
      // the home view is tight on the sea wall (the rift, all six sectors and every wall section in view; the cities sit at
      // the edges, their name plates kept on screen), and a little lower than straight down so pieces stand up
      const pts = []; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; pts.push([Math.cos(a) * 8.55, 0.75, Math.sin(a) * 8.55]); pts.push([Math.cos(a) * 8.85, 0.1, Math.sin(a) * 8.85]); }
      const pitch = portrait() ? 1.0 : 0.76;
      let lo = 4, hi = 160;
      for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2, V = viewMat(0, pitch, d, 0, 0.4).VP; let ok = true; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (sx < x0 + mx || sx > x1 - mx || sy > y1 - my || sy < y0 - 0.04) { ok = false; break; } } if (ok) hi = d; else lo = d; }
      cam.fitDist = hi; cam.maxD = hi * 1.4; cam.minD = Math.max(3, hi * 0.16);
      cam.fit = { yaw: 0, pitch, dist: hi, tx: 0, tz: portrait() ? 0.15 : 0.35 };
      if (cam.home) { Object.assign(cam.ty, cam.fit); if (instant) Object.assign(cam, cam.fit); }
      if (CV.on) { cavFit(); if (!cam.user || cam.user <= 0) cavEnter(!!instant); }
    }
    let safeT = -9, blockedR = [];
    function checkSafe() { if (!hooks.safe || t - safeT < 0.4) return; safeT = t; blockedR = hooks.blocked ? hooks.blocked() || [] : []; const o = hooks.safe() || {}; const n = { l: Math.round(o.l || 0), t: Math.round(o.t || 0), r: Math.round(o.r || 0), b: Math.round(o.b || 0) }; const c = cam.safe; if (Math.abs(n.l - c.l) + Math.abs(n.t - c.t) + Math.abs(n.r - c.r) + Math.abs(n.b - c.b) > 6) { cam.safe = n; fit(!cam.ready2); cam.ready2 = true; } }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); safeT = -9; checkSafe(); fit(!cam.ready); cam.ready = true; if (CV.on) cavFit(); }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 5), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz, CV.on ? 3.5 : 0); eye = v.e; const s = cam.shake * 0.006 * cam.dist / 10;
      VP = s ? M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, Math.max(0.1, cam.dist * 0.04), cam.dist * 4 + 60), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2] + (Math.random() - 0.5) * s], v.c, [0, 1, 0]))) : v.VP;
      IVP = M.inv(VP);
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the water surface (y = 0) or the land
    function pickPlane(sx, sy, y0) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (Math.abs(d[1]) < 1e-5) return null; const t = ((y0 || 0) - A[1]) / d[1]; if (t < 0) return null;
      return [A[0] + d[0] * t, y0 || 0, A[2] + d[2] * t];
    }
    function spaceAt(x, z) {
      const r = Math.hypot(x, z); if (r > 11.6 || r < 0.35) return null;
      let a = Math.atan2(z, x) + TAU / 4 + TAU / 12; a = ((a % TAU) + TAU) % TAU; const s = Math.floor(a / (TAU / NS)) % NS;
      let ring = 0; for (let i = 0; i < 5; i++) if (r >= (i === 4 ? WALL_R : RB[i]) - (i === 0 ? 0.7 : 0)) ring = i;
      return { s, r: ring };
    }
    const clampPan = () => { const r = Math.hypot(cam.ty.tx, cam.ty.tz), m = CV.on ? 6 : 10; if (r > m) { cam.ty.tx *= m / r; cam.ty.tz *= m / r; } };
    let following = false;
    function bringIntoView(Pt, dist) { if (cam.user > 0) return; if (following && !CV.on) { focus(Pt, cam.fitDist * 0.58); return; } const p = project(Pt); const off = !p || p[0] < vw * 0.12 || p[0] > vw * 0.88 || p[1] < vh * 0.12 || p[1] > vh * 0.86; if (off) { cam.home = false; cam.ty.tx = Pt[0] * 0.7; cam.ty.tz = Pt[2] * 0.7; clampPan(); } if (dist && cam.ty.dist > dist) { cam.home = false; cam.ty.dist = dist; } }
    function focus(Pt, dist) { if (cam.user > 0) return; cam.home = false; cam.ty.tx = Pt[0]; cam.ty.tz = Pt[2]; if (dist) cam.ty.dist = clamp(dist, cam.minD, cam.maxD); clampPan(); }
    function home() { cam.home = true; Object.assign(cam.ty, cam.fit); }
    const fastBotsOn = () => !!(hooks.fastBots && hooks.fastBots());

    // ---------- state and the replay ----------
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0;
    const queue = []; let cur = null, curT = 0, skipAll = false, beat = null;
    const parts = [], labels = [], debris = [], beams = [], bolts = [], shocks = [];
    const anim = {}; // per bug / mech animation state: { mon id: { P, face, lunge, dead, rise } }
    const clone = s => JSON.parse(JSON.stringify(s));
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) { resetQ(); vis = null; return; }
      if (!prev || prev.gid !== s.gid || !vis) { vis = clone(s); resetQ(); lastSeq = s.fx.seq; CV.on = !!s.raid; if (CV.on) cavEnter(true); return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = clone(s); lastSeq = s.fx.seq; resetQ(); CV.on = !!s.raid; return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
      if (!busy()) sync();
    }
    function sync() { if (!st) return; vis = clone(st); for (const k in anim) if (!vis.mons.some(m => 'm' + m.id === k) && !k.startsWith('x')) delete anim[k]; const want = !!st.raid; if (CV.on !== want) { CV.on = want; if (want) cavEnter(true); else home(); } }
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { queue.length = 0; cur = null; skipAll = false; beat = null; hooks.seq && hooks.seq(null); };
    const speedK = () => SPEED() * (reduced ? 0.4 : 1);
    let tagging = null, tagSeq = 0, started = [];
    const step = (dur, start, tick, end) => queue.push({ tag: tagging, seq: tagSeq, dur: dur * speedK(), start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) });
    const label = (text, Pt, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - Pt[0], l.P[2] - Pt[2]) < 0.8 && t - l.t0 < l.dur * 0.8) lift += 0.45; labels.push({ text, P: [Pt[0], Pt[1] + lift, Pt[2]], color: color || '#fff', t0: t, dur: dur || 1.6, big }); };
    const snd = k => hooks.sound && hooks.sound(k);
    // big announcements go to the screen's banner (never floating over the board's pieces)
    const headline = (text, color, sub) => { if (hooks.headline) hooks.headline(text, color, sub); else label(text, [0, 2.4, 0], color, 2.4, true); };
    const isMine = pid => !!(hooks.isMine && hooks.isMine(pid));
    const watch = pid => !fastBotsOn() && !isMine(pid);
    const seqInfo = (stage, f, extra) => hooks.seq && hooks.seq(Object.assign({ stage, kind: f.kind, pid: f.pid }, extra || {}));
    const monV = id => vis && vis.mons.find(m => m.id === id);
    // where a bug or mech stands on the board (vis positions, slots by order within the space)
    function monPos(m) {
      const a = anim['m' + m.id]; if (a && a.P) return a.P;
      if (LAY.slot.has(m.id)) return slotPos(m.s, m.r, LAY.slot.get(m.id), false);
      const same = vis.mons.filter(x => x.s === m.s && x.r === m.r); const i = same.indexOf(m);
      return slotPos(m.s, m.r, Math.max(0, i), false);
    }
    // crowded spaces: identical small bugs (same kind, health, frozen, curled) stand as one counted swarm with a badge,
    // and the pieces left get tidy slots. A bug that's moving in a beat steps out of its swarm until it lands.
    let LAY = { slot: new Map(), hide: new Set(), n: new Map() };
    function layoutMons() {
      const L = { slot: new Map(), hide: new Set(), n: new Map() }; if (!vis) return L;
      const spaces = new Map();
      for (const m of vis.mons) { const a = anim['m' + m.id]; if (a && (a.P || a.dead != null || a.rise != null)) continue; const k = m.s + ':' + m.r; if (!spaces.has(k)) spaces.set(k, []); spaces.get(k).push(m); }
      for (const list of spaces.values()) {
        const crowded = list.length > 3, shown = [];
        const groups = new Map();
        for (const m of list) { if (m.boss || !crowded) { shown.push(m); continue; } const g = m.kind + '|' + m.hp + '|' + (m.frozen ? 1 : 0) + '|' + (m.curled ? 1 : 0); if (!groups.has(g)) { groups.set(g, m); shown.push(m); L.n.set(m.id, 1); } else { const lead = groups.get(g); L.n.set(lead.id, L.n.get(lead.id) + 1); L.hide.add(m.id); L.slot.set(m.id, -1 - lead.id); } }
        shown.sort((x, y) => (y.boss ? 1 : 0) - (x.boss ? 1 : 0)); shown.forEach((m, i) => L.slot.set(m.id, i));
        for (const [id, v] of L.slot) if (v < 0) L.slot.set(id, L.slot.get(-1 - v));
      }
      for (const [id, n] of L.n) if (n < 2) L.n.delete(id);
      return L;
    }
    function mechPos(mc) {
      const a = anim['c' + mc.id]; if (a && a.P) return a.P;
      const same = vis.mechs.filter(x => !x.diving && x.s === mc.s && x.r === mc.r); const i = same.indexOf(mc);
      return slotPos(mc.s, mc.r, Math.max(0, i), true);
    }
    const spaceCenter = (s, r) => { const [x, z] = polar(angOf(s), RC[r]); return [x, r === 4 ? landAt(x, z) : 0, z]; };
    const wallMid = s => { const [x, z] = polar(angOf(s), WALL_R); return [x, 0.4, z]; };
    const top = (P, h) => [P[0], P[1] + h, P[2]];
    // ---------- particles ----------
    const part = (Pt, V, life, kind, s, col) => parts.push({ P: Pt.slice(), V, life: 0, max: life, kind, s, col });
    function splash(Pt, n, big) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (big ? 1.2 : 0.6) * (0.4 + Math.random()); part([Pt[0], 0.02, Pt[2]], [Math.cos(a) * v * 0.6, (big ? 2.2 : 1.4) * (0.5 + Math.random()), Math.sin(a) * v * 0.6], 0.9, 'drop', 0.03); } for (let i = 0; i < 3; i++) part([Pt[0] + (Math.random() - 0.5) * 0.3, 0.02, Pt[2] + (Math.random() - 0.5) * 0.3], [0, 0.05, 0], 1.2, 'foam', big ? 0.5 : 0.25); }
    function sparks(Pt, n, col) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.8 + Math.random() * 1.6; part(Pt, [Math.cos(a) * v, 0.6 + Math.random() * 1.8, Math.sin(a) * v], 0.55, 'spark', 0.02, col); } }
    function smoke(Pt, n, dark) { for (let i = 0; i < n; i++) part([Pt[0] + (Math.random() - 0.5) * 0.3, Pt[1], Pt[2] + (Math.random() - 0.5) * 0.3], [(Math.random() - 0.5) * 0.15, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.15], 2.4, dark ? 'smoke' : 'steam', 0.18 + Math.random() * 0.12); }
    function boom(Pt, k, col) {
      part(Pt, [0, 0, 0], 0.45, 'flash', 0.7 * k, col); part([Pt[0], Pt[1] + 0.1, Pt[2]], [0, 0.4, 0], 0.8, 'fire', 0.35 * k, col);
      sparks(Pt, Math.round(14 * k), col); smoke(Pt, Math.round(4 * k), true); cam.shake = Math.max(cam.shake, 6 * k);
    }
    function goo(Pt, col, n) { for (let i = 0; i < (n || 14); i++) { const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.2; part(Pt, [Math.cos(a) * v, 0.8 + Math.random() * 1.4, Math.sin(a) * v], 0.8, 'goo', 0.05, col); } }
    function chunks(Pt, n, col) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.4; debris.push({ P: [Pt[0] + (Math.random() - 0.5) * 0.8, Pt[1] + Math.random() * 0.4, Pt[2] + (Math.random() - 0.5) * 0.8], V: [Math.cos(a) * v, 1.2 + Math.random() * 2.2, Math.sin(a) * v], R: [Math.random() * 3, Math.random() * 3], W: [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9], s: 0.08 + Math.random() * 0.14, life: 0, col: col || C.concrete }); } }
    const BUGHURT = rgb(140, 255, 200);
    // ---------- playing the fx queue ----------
    function pickBeat(f, P, color, text) {
      if (!watch(f.pid)) return;
      step(0.95, () => { beat = { stage: 'pick', P, color, t0: t, text }; bringIntoView(P); seqInfo('pick', f, { text, card: f.card }); snd('tick'); });
    }
    function cardTargetPt(f) {
      if (f.mon != null) { const m = monV(f.mon); if (m) return top(monPos(m), 0.5); }
      if (f.mech != null && vis.mechs[f.mech]) return top(mechPos(vis.mechs[f.mech]), 1);
      if (f.sector != null) return wallMid(f.sector);
      if (f.to) return spaceCenter(f.to.s, f.to.r);
      return [0, 0.5, 0];
    }
    function play(f) {
      const k = f.kind; tagging = k; tagSeq = f.seq;
      switch (k) {
        case 'turn': step(0.12, () => { hooks.turn && hooks.turn(f); }); return;
        case 'card': {
          const c = BL.DCARDS[f.card], P = f.raid ? null : cardTargetPt(f);
          if (f.raid) { step(watch(f.pid) ? 0.9 : 0.25, () => { seqInfo('pick', f, { text: c.name, card: f.card }); hooks.cardShown && hooks.cardShown(f); snd('card'); }); return; }
          if (watch(f.pid)) { step(1.0, () => { beat = { stage: 'pick', P, color: f.mon != null ? '#ff6a5a' : '#8fd4ff', t0: t, text: c.name }; bringIntoView(P); seqInfo('pick', f, { text: c.name, card: f.card }); hooks.cardShown && hooks.cardShown(f); snd('card'); }); }
          else step(0.15, () => { hooks.cardShown && hooks.cardShown(f); snd('card'); });
          if (c.k === 'hit' || c.k === 'wing') step(0.5, () => { beat = null; const m = monV(f.mon); if (!m) return; const a = monPos(m), from = c.k === 'wing' ? [a[0] * 0.3, 7, a[2] * 0.3] : [a[0] * 1.35, 1.6, a[2] * 1.35]; beams.push({ A: from, B: top(a, 0.3), t0: t, dur: 0.45, col: c.k === 'wing' ? '#ffd36b' : SECT_HEX[c.col], w: c.k === 'wing' ? 5 : 3.5 }); snd(c.ring === 2 ? 'rail' : 'shot'); });
          else if (c.k === 'flak') step(0.6, () => { beat = null; for (const m of vis.mons) if (Math.floor(m.s / 2) === f.col && BL.def(m).fly) { const a = monPos(m); for (let i = 0; i < 4; i++) part(top(a, 0.6 + Math.random() * 0.6), [0, 0, 0], 0.35, 'flash', 0.25, '#ffd36b'); } snd('shot'); });
          else if (c.k === 'lance') step(0.2, () => { beat = null; });
          else if (c.k === 'resupply') step(0.3, () => { beat = null; });
          else step(0.15, () => { beat = null; });
          return;
        }
        case 'hurt': step(0.55, () => { const m = monV(f.mon); if (!m) return; m.hp = f.hp; const P = monPos(m); boomSmall(P, m); label('-' + f.dmg, top(P, m.boss ? 2.2 : 1.0), '#ffd36b', 1.2); a_(m).flash = t; snd('squish'); }); return;
        case 'flip': step(0.55, () => { const m = monV(f.mon); if (!m) return; m.curled = false; const P = monPos(m); sparks(top(P, 0.3), 10, '#cfe0ff'); label('Flipped open!', top(P, 1.0), '#cfe0ff'); snd('clang'); }); return;
        case 'kill': step(0.75, () => { const m = monV(f.mon); const P = m ? monPos(m) : spaceCenter(f.s, f.r); goo(top(P, 0.3), f.boss ? '#ff7ad6' : '#7affc4', f.boss ? 40 : 16); splash(P, f.boss ? 26 : 10, f.boss); if (f.boss) { boom(top(P, 1), 1.6, '#ff7ad6'); label('BOSS DOWN!', top(P, 2.6), '#ffd36b', 2.2, true); snd('roar'); } else snd('squish'); if (m) { a_(m).dead = t; a_(m).P = P; } }, null, () => { if (vis) vis.mons = vis.mons.filter(x => x.id !== f.mon); delete anim['m' + f.mon]; }); return;
        case 'advance': {
          const mv = f.moves; const paths = [];
          step(f.why === 'turn' ? 1.25 : 0.95, () => {
            for (const q of mv) { const m = monV(q.mon); if (!m) continue; const A = monPos(m); m.s = q.to.s; m.r = q.to.r; const same = vis.mons.filter(x => x.s === m.s && x.r === m.r); const B = q.bump ? A : slotPos(m.s, m.r, same.indexOf(m), false); paths.push({ m, A, B, bump: q.bump, over: q.over, wallP: q.bump ? wallMid(q.to.s) : null }); a_(m).P = A.slice(); }
            if (f.why === 'turn') { if (cam.user <= 0 && !CV.on) home(); snd('chitter'); } else snd('chitter');
            hooks.seq && hooks.seq({ stage: 'advance', why: f.why, n: mv.length });
          }, k2 => {
            const e = ease(k2);
            for (const p of paths) { const a = a_(p.m); if (p.bump) { const b = Math.sin(e * Math.PI) * 0.6; a.P = [lerp(p.A[0], p.wallP[0], b), p.A[1], lerp(p.A[2], p.wallP[2], b)]; } else { a.P = [lerp(p.A[0], p.B[0], e), lerp(p.A[1], p.B[1], e) + (p.over ? Math.sin(e * Math.PI) * 1.2 : 0), lerp(p.A[2], p.B[2], e)]; } a.face = Math.atan2(p.B[0] - p.A[0], p.B[2] - p.A[2]) || a.face; a.walk = t; if (Math.random() < 0.05) part([a.P[0], 0.02, a.P[2]], [0, 0.04, 0], 1.0, 'foam', 0.18); }
          }, () => { for (const p of paths) { const a = a_(p.m); a.P = null; } hooks.seq && hooks.seq(null); });
          return;
        }
        case 'wall': {
          step(f.up ? 0.9 : 1.1, () => {
            const P = wallMid(f.s); if (!f.up && !f.foam) focus([P[0] * 0.8, 0, P[2] * 0.8], cam.fitDist * 0.7); else bringIntoView(P);
            if (f.foam) { for (let i = 0; i < 16; i++) part(top(P, Math.random() * 0.4), [(Math.random() - 0.5) * 1.2, 0.6 + Math.random(), (Math.random() - 0.5) * 1.2], 1.0, 'foam', 0.2); label('Foam absorbs it', top(P, 1), '#e6f4ff'); vis.fort[f.s] = 0; snd('splash'); return; }
            if (f.up) { vis.walls[f.s] = 1; built[f.s] = t; label(f.mech != null ? 'Wall towed in!' : 'Wall rebuilt!', top(P, 1.2), '#9fe7a8', 1.6); snd('build'); return; }
            vis.walls[f.s] = 0; vis.fort[f.s] = 0; chunks(P, 26); boom(P, 1.0, '#ffb070'); splash(P, 30, true); smoke(P, 6, true); label(f.quake ? 'Seaquake!' : f.spit ? 'Spat down!' : 'WALL BREACHED', top(P, 1.4), '#ff8a6a', 2, true); cam.shake = 12; snd('wallFall'); hooks.seq && hooks.seq({ stage: 'hit', what: 'wall', s: f.s });
          });
          return;
        }
        case 'city': step(1.3, () => { const P = cityPos(f.s); focus([P[0] * 0.78, 0, P[2] * 0.78], cam.fitDist * 0.62); vis.cities[f.s] = f.hp; cityHit[f.s] = t; for (let i = 0; i < 3; i++) boom([P[0] + (Math.random() - 0.5) * 1.2, P[1] + 0.4 + Math.random() * 0.5, P[2] + (Math.random() - 0.5) * 1.2], 1.1, '#ff9a4a'); chunks(top(P, 0.4), 20, C.tower2); label(f.hp ? BL.CITY[f.s] + ' hit!' : BL.CITY[f.s] + ' FALLS', top(P, 2.0), '#ff7a5a', 2.4, true); cam.shake = 16; snd(f.hp ? 'boom' : 'cityFall'); hooks.seq && hooks.seq({ stage: 'hit', what: 'city', s: f.s }); }); return;
        case 'claw': step(0.65, () => { const m = monV(f.mon), mc = vis.mechs[f.mech]; if (!m || !mc) return; const A = monPos(m), B = mechPos(mc); a_(m).lunge = { t0: t, to: B }; const H = top(B, 1.0); sparks(H, 14, '#ffcf7a'); label('-' + f.dmg, top(B, 2.3), '#ff8a6a', 1.2); mc.armor = Math.max(0, mc.armor - f.dmg); ma(mc.id).hit = t; snd('clang'); cam.shake = Math.max(cam.shake, 3); }); return;
        case 'spit': step(0.75, () => { const m = monV(f.mon); if (!m) return; const A = top(monPos(m), 0.9), B = f.mech != null ? top(mechPos(vis.mechs[f.mech]), 1.2) : wallMid(f.s); beams.push({ A, B, t0: t, dur: 0.6, col: '#a6ff5a', w: 5, arc: 1.2, blob: true }); snd('spit'); }, null, () => { if (f.mech != null && vis.mechs[f.mech]) { const B = top(mechPos(vis.mechs[f.mech]), 1.2); goo(B, '#a6ff5a', 10); vis.mechs[f.mech].armor = Math.max(0, vis.mechs[f.mech].armor - 1); } }); return;
        case 'boom': step(0.7, () => { const P = spaceCenter(f.s, f.r); boom(top(P, 0.3), 1.4, '#ff8a3a'); splash(P, 24, true); label('BOOM', top(P, 1.5), '#ffb070', 1.4, true); snd('boom'); }); return;
        case 'shield': step(0.4, () => { const mc = vis.mechs[f.mech]; if (!mc) return; ma(mc.id).shield = t; label('Shield!', top(mechPos(mc), 2.4), '#8fe0ff'); }); return;
        case 'disabled': step(0.9, () => { const mc = vis.mechs[f.mech]; if (!mc) return; mc.down = true; mc.armor = 0; const P = mechPos(mc); boom(top(P, 1.2), 1.0, '#ff9a4a'); smoke(top(P, 1.3), 6, true); label(BL.MECHS[mc.id].name + ' DOWN', top(P, 2.6), '#ff7a5a', 2.2, true); snd('alarm'); }); return;
        case 'towed': { let A, B; step(1.2, () => { const mc = vis.mechs[f.mech]; if (!mc) return; A = mechPos(mc); mc.s = f.to.s; mc.r = f.to.r; B = slotPos(mc.s, mc.r, 0, true); ma(mc.id).P = A; }, k2 => { const mc = vis.mechs[f.mech]; if (!mc || !A) return; const e = ease(k2); ma(mc.id).P = [lerp(A[0], B[0], e), Math.sin(e * Math.PI) * 1.5, lerp(A[2], B[2], e)]; }, () => { if (vis.mechs[f.mech]) ma(f.mech).P = null; }); return; }
        case 'repair': step(0.5, () => { const mc = vis.mechs[f.mech]; if (!mc || mc.diving) return; mc.armor += f.n; const P = mechPos(mc); for (let i = 0; i < 10; i++) part(top(P, 0.4 + Math.random() * 1.4), [(Math.random() - 0.5) * 0.5, 0.6, (Math.random() - 0.5) * 0.5], 0.8, 'spark', 0.02, '#7aff9a'); label('+' + f.n, top(P, 2.3), '#7aff9a', 1.2); snd('repair'); hooks.flow && hooks.flow(f); }); return;
        case 'up': step(0.4, () => { const mc = vis.mechs[f.mech]; if (mc) { mc.down = false; label('Back in action', top(mechPos(mc), 2.5), '#7aff9a'); } }); return;
        case 'mmove': {
          const mc0 = vis.mechs[f.mech]; if (!mc0) return; const pts = f.path.map(q => slotPos(q.s, q.r, 0, true));
          if (watch(f.pid != null ? f.pid : (st && st.turn.pid))) {
            const pid = st && st.turn.pid;
            step(0.9, () => { beat = { stage: 'pick', P: top(mechPos(mc0), 0), color: BL.MECHS[f.mech].color, t0: t, text: BL.MECHS[f.mech].name }; bringIntoView(mechPos(mc0)); seqInfo('pick', { kind: 'mmove', pid }, { text: BL.MECHS[f.mech].name }); snd('servo'); });
            step(0.9, () => { beat = { stage: 'aim', P: top(mechPos(mc0), 0), path: pts, color: BL.MECHS[f.mech].color, t0: t }; seqInfo('aim', { kind: 'mmove', pid }, {}); });
          }
          let A;
          step(Math.max(0.9, (pts.length - 1) * 0.45), () => { const mc = vis.mechs[f.mech]; A = mechPos(mc); pts[0] = A; const e = f.path[f.path.length - 1]; mc.s = e.s; mc.r = e.r; ma(mc.id).P = A; beat = beat && beat.stage === 'aim' ? Object.assign(beat, { stage: 'go' }) : null; snd(f.how === 'jets' ? 'rise' : 'stomp'); }, k2 => {
            const mc = vis.mechs[f.mech], a = ma(mc.id), u = f.how === 'jets' ? ease(k2) : k2, n = pts.length - 1, i = Math.min(n - 1, Math.floor(u * n)), fr = u * n - i;
            const P0 = pts[i], P1 = pts[i + 1] || pts[i]; a.P = [lerp(P0[0], P1[0], fr), f.how === 'jets' ? Math.sin(u * Math.PI) * 2.6 : 0, lerp(P0[2], P1[2], fr)]; a.face = Math.atan2(P1[0] - P0[0], P1[2] - P0[2]); a.walk = t;
            if (f.how === 'jets') { if (Math.random() < 0.5) part([a.P[0], a.P[1] + 0.3, a.P[2]], [0, -1.5, 0], 0.4, 'fire', 0.12, '#8fd4ff'); } else if (Math.random() < 0.25) splash(a.P, 2);
          }, () => { const a = ma(f.mech); a.P = null; beat = null; if (f.how === 'jets') { const mc = vis.mechs[f.mech]; splash(mechPos(mc), 20, true); cam.shake = 5; } });
          return;
        }
        case 'order': {
          if (!watch(f.pid)) return;
          const mc = vis.mechs[f.mech]; if (!mc) return;
          const P = mechPos(mc), tg = (f.mons || (f.mon != null ? [f.mon] : [])).map(id => monV(id)).filter(Boolean).map(m => monPos(m));
          const txt = BL.MECHS[f.mech].name + ': ' + ({ brawl: 'brawl', missiles: 'missiles', dive: 'dive!' })[f.order];
          step(0.95, () => { beat = { stage: 'pick', P, color: BL.MECHS[f.mech].color, t0: t, text: txt }; bringIntoView(P); seqInfo('pick', f, { text: txt }); snd('servo'); });
          if (tg.length) step(0.85, () => { beat = { stage: 'aim', P, path: [P, tg[0]], color: BL.MECHS[f.mech].color, t0: t }; seqInfo('aim', f, {}); }, null, () => { beat = null; });
          return;
        }
        case 'brawl': case 'grapple': step(0.75, () => { const mc = vis.mechs[f.mech], m = monV(f.mon); if (!mc || !m) return; const P = monPos(m), Q = mechPos(mc); ma(mc.id).punch = { t0: t, to: P }; ma(mc.id).face = Math.atan2(P[0] - Q[0], P[2] - Q[2]); sparks(top(P, m.boss ? 1.1 : 0.4), 18, '#ffe08a'); cam.shake = Math.max(cam.shake, 5); snd(k === 'grapple' ? 'clang' : 'punch'); if (k === 'grapple') label('Grapple!', top(P, 1.5), '#ffd36b'); }); return;
        case 'blast': if (f.part) { cavFx(f); return; } step(0.75, () => { const mc = vis.mechs[f.mech], m = monV(f.mon); if (!mc || !m) return; const A = top(mechPos(mc), 1.3), B = top(monPos(m), 0.4); beams.push({ A, B, t0: t, dur: 0.55, col: '#c89aff', w: 8, glow: true }); part(B, [0, 0, 0], 0.5, 'flash', 0.9, '#d8b0ff'); snd('plasma'); cam.shake = 4; }); return;
        case 'missiles': step(0.85, () => { const mc = vis.mechs[f.mech]; if (!mc) return; const A = top(mechPos(mc), 1.9); for (const id of f.mons) { const m = monV(id); if (m) beams.push({ A, B: top(monPos(m), 0.4), t0: t, dur: 0.7, col: '#ffcf7a', w: 2.5, arc: 2.2, trail: true }); } snd('missiles'); }); return;
        case 'lance': step(1.0, () => { const m = monV(f.mon); if (!m) return; const P = monPos(m); beams.push({ A: [P[0], 30, P[2]], B: top(P, 0.2), t0: t, dur: 0.9, col: '#e8f4ff', w: 14, glow: true }); bringIntoView(P); snd('lance'); }, null, () => { const m = monV(f.mon); if (m) boom(top(monPos(m), 0.3), 1.2, '#cfe8ff'); }); return;
        case 'freeze': step(0.6, () => { const m = monV(f.mon); if (!m) return; m.frozen = 1; const P = monPos(m); for (let i = 0; i < 16; i++) part(top(P, Math.random() * 0.8), [(Math.random() - 0.5) * 0.8, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 0.8], 0.9, 'spark', 0.02, '#bfefff'); label('Frozen', top(P, 1.2), '#bfefff'); snd('freeze'); }); return;
        case 'fort': step(0.5, () => { vis.fort[f.s] = 1; const P = wallMid(f.s); for (let i = 0; i < 14; i++) part(top(P, Math.random() * 0.5), [(Math.random() - 0.5) * 0.8, 0.4, (Math.random() - 0.5) * 0.8], 1.2, 'foam', 0.22); label('Foamed', top(P, 1.1), '#e6f4ff'); snd('splash'); }); return;
        case 'heal': step(0.5, () => { if (f.mon != null) { const m = monV(f.mon); if (m) label(f.harden ? 'Hardened +1' : 'Heals', top(monPos(m), 1.2), '#c8ffb0'); } else label('The bugs heal', [0, 1.2, 0], '#c8ffb0'); snd('evolve'); }); return;
        case 'hcard': {
          const hp = st && BL.hivePlayer(st), c = st && st.hc[f.card];
          const nm = c ? (c.k === 'bug' ? BL.BUG[c.bug].name : c.k === 'ev' ? BL.EVENTS[c.ev].name : 'Boss') : 'Hive card';
          const P = f.sector != null ? spaceCenter(f.sector, 0) : f.mon != null && monV(f.mon) ? top(monPos(monV(f.mon)), 0.5) : [0, 0.4, 0];
          if (hp && watch(hp.id)) step(0.95, () => { beat = { stage: 'pick', P, color: '#c070ff', t0: t, text: nm, hive: true }; bringIntoView(P); seqInfo('pick', { kind: 'hcard', pid: hp.id }, { text: nm, hcard: f.card, ev: f.ev }); hooks.hiveShown && hooks.hiveShown(f); snd('chitter'); });
          else step(0.15, () => { hooks.hiveShown && hooks.hiveShown(f); });
          return;
        }
        case 'spawn': {
          let P;
          step(f.by === 'escort' ? 0.45 : 0.7, () => { beat = null; if (!vis.mons.some(m => m.id === f.mon)) vis.mons.push({ id: f.mon, kind: f.bug, boss: false, s: f.s, r: f.r, hp: f.hp || 1, max: f.max || f.hp || 1, curled: f.bug === 'tumbler', frozen: 0, power: 0, claw: 1 }); const m = monV(f.mon); P = monPos(m); a_(m).rise = t; splash(P, 12); part(top(P, 0.1), [0, 0, 0], 0.5, 'flash', 0.5, '#b080ff'); snd('spawn'); if (f.by === 'retaliate' || f.by === 'mother') bringIntoView(P); });
          return;
        }
        case 'flare': step(1.7, () => { CV.flare = t; if (cam.user <= 0 && !CV.on) focus([0, 0, 0.5], cam.fitDist * 0.6); snd('flare'); cam.shake = 6; hooks.flare && hooks.flare(f); }, null, () => { if (cam.user <= 0 && !CV.on) home(); }); return;
        case 'boss': {
          let P;
          step(2.2, () => { beat = null; if (!vis.mons.some(m => m.id === f.mon)) vis.mons.push({ id: f.mon, kind: f.bug, boss: true, s: f.s, r: 0, hp: f.hp, max: f.max, power: f.power, claw: f.claw, frozen: 0 }); const m = monV(f.mon); P = monPos(m); a_(m).rise = t; a_(m).riseDur = 1.6; CV.flare = t; if (cam.user <= 0) focus(P, cam.fitDist * 0.45); splash(P, 40, true); shocks.push({ t0: t, P: [P[0], 0.03, P[2]], r: 4.5, col: [0.8, 0.4, 1] }); boom(top(P, 0.5), 1.4, '#c070ff'); snd('roar'); cam.shake = 14; hooks.bossUp && hooks.bossUp(f); }, null, () => { if (cam.user <= 0) setTimeout(() => { if (!busy()) home(); }, 400); });
          return;
        }
        case 'breach': step(1.1, () => { CV.flare = t; headline('The rift is open', '#59e0ff', 'A mech in the Deep or the Trench can dive.'); snd('sonar'); hooks.seq && hooks.seq({ stage: 'breach' }); hooks.flow && hooks.flow(f); }); return;
        // experience: "+2 XP" rises over the mech that earned it (the UI ticks its chip and says it in a toast)
        case 'xp': step(0.05, () => { const mc = vis.mechs[f.mech]; if (mc) { mc.xp = f.xp; if (CV.on && mc.diving) label(`+${f.n} XP`, [CAV_MECH[0], 4.0, CAV_MECH[2]], '#ffe36b', 1.5); else if (!mc.diving) label(`+${f.n} XP`, top(mechPos(mc), 1.9), '#ffe36b', 1.5); } hooks.flow && hooks.flow(f); }); return;
        case 'level': step(1.0, () => { const mc = vis.mechs[f.mech]; if (!mc) return; mc.level = f.level; const P = mc.diving ? [0, 0, 0] : mechPos(mc); ma(mc.id).lvl = t; label(`${BL.MECHS[mc.id].name}: LEVEL ${f.level}!`, top(P, 2.8), '#ffe36b', 2.2, true); snd('level'); }); return;
        case 'gear': step(0.8, () => { const mc = vis.mechs[f.mech]; if (!mc) return; if (!mc.gear.includes(f.gear)) mc.gear.push(f.gear); ma(mc.id).lvl = t; label('+ ' + BL.GEAR[f.gear].name, top(mechPos(mc), 2.6), '#ffe36b', 2); snd('level'); }); return;
        case 'evolve': step(1.0, () => { CV.flare = t; snd('evolve'); hooks.evolved && hooks.evolved(f); }); return;
        case 'retal': step(0.9, () => { const P = spaceCenter(f.sector, 0); label('RETALIATION!', top(P, 1.8), '#ff7ad6', 2, true); CV.flare = t; snd('roar'); bringIntoView(P); }); return;
        case 'tide': step(1.0, () => { headline(`Tide ${f.n}`, '#ff4fc8'); snd('flare'); }); return;
        case 'trade': case 'tradeAsk': case 'tradeNo': case 'discard': case 'draw': case 'reshuffle': step(0.05, () => { hooks.note && hooks.note(f); }); return;
        case 'endTurn': case 'start': case 'defended': case 'evoOffer': case 'retaliate': step(0.05, () => { hooks.note && hooks.note(f); }); return;
        case 'acid': step(0.4, () => { const mc = vis.mechs[f.mech]; if (mc) { goo(top(mechPos(mc), 1), '#c8ff5a', 10); label('Acid!', top(mechPos(mc), 2.4), '#c8ff5a'); } }); return;
        // ---- raids
        case 'dive': {
          let A;
          // the mech leaps and plunges into the rift, the camera tilting down after it
          step(1.6, () => { const mc = vis.mechs[f.mech]; A = mechPos(mc); ma(mc.id).P = A; CV.flare = t; if (cam.user <= 0) { cam.home = false; Object.assign(cam.ty, { tx: 0, tz: 0.2, pitch: 1.2, dist: cam.fitDist * 0.42 }); } label(BL.MECHS[mc.id].name.toUpperCase() + ' DIVES!', top(A, 3.2), '#8fffe0', 2.0, true); snd('dive'); hooks.seq && hooks.seq({ stage: 'dive', mech: f.mech }); },
            k2 => { const mc = vis.mechs[f.mech]; if (!mc || !A) return; const e = ease(k2); ma(mc.id).P = [lerp(A[0], 0, e), Math.sin(e * Math.PI) * 2.6 - e * e * 3.5, lerp(A[2], 0, e)]; ma(mc.id).face = Math.atan2(-A[0], -A[2]); if (Math.random() < 0.5) part([ma(mc.id).P[0], ma(mc.id).P[1] + 0.3, ma(mc.id).P[2]], [0, -1.5, 0], 0.4, 'fire', 0.14, '#8fd4ff'); },
            () => { const mc = vis.mechs[f.mech]; if (!mc) return; mc.diving = true; ma(mc.id).P = null; splash([0, 0, 0], 50, true); shocks.push({ t0: t, P: [0, 0.03, 0], r: 3.5, col: [0.6, 0.4, 1] }); part([0, 0.4, 0], [0, 0, 0], 0.6, 'flash', 2.5, '#b080ff'); cam.shake = 8; });
          // down the throat of the rift: a spinning vortex, then the cavern opens below
          step(1.1, () => { CV.fade = t; CV.fadeDur = 1.1 * speedK(); if (cam.user <= 0) Object.assign(cam.ty, { pitch: 1.5, dist: Math.max(cam.minD, cam.fitDist * 0.12) }); snd('rise'); }, null, () => { vis.raid = vis.raid || { mech: f.mech, round: 1, way: 0 }; CV.on = true; cavEnter(); cam.pitch = 1.35; cam.dist = 30; cam.tx = 0; cam.tz = 0; CV.arrive = t; snd('sting'); });
          return;
        }
        case 'rdef': case 'strike': case 'plates': case 'mhit': case 'guards': case 'regrow': case 'mclaw': case 'nip': case 'evade': case 'seal': case 'mphase': case 'mdead': case 'stay': case 'squeeze':
          cavFx(f); return;
        case 'rise': case 'haul': {
          // the diver fires its jets straight up out of the cavern...
          step(0.9, () => { if (CV.on) { CV.rising = t; CV.riseDur = 0.9 * speedK(); headline(f.kind === 'haul' ? 'Dragged out!' : 'Shooting back up!', f.kind === 'haul' ? '#ff8a6a' : '#59e0ff'); snd('rise'); if (cam.user <= 0) Object.assign(cam.ty, { pitch: 0.06, dist: cam.ty.dist * 0.85 }); } });
          let B;
          // ...and bursts out of the rift on the surface in a geyser
          step(1.6, () => { CV.on = false; CV.rising = 0; CV.burst = t; CV.burstDur = 1.0 * speedK(); vis.raid = null; const mc = vis.mechs[f.mech]; if (!mc) return; mc.diving = false; if (f.kind === 'rise') { mc.s = f.s; mc.r = f.r; } B = f.kind === 'rise' ? slotPos(f.s, f.r, 0, true) : null; cam.user = 0; cam.home = false; Object.assign(cam.ty, { yaw: cam.fit.yaw, pitch: 0.55, dist: cam.fitDist * 0.55, tx: 0, tz: 0.6 }); Object.assign(cam, { pitch: 0.25, dist: cam.fitDist * 0.3, tx: 0, tz: 0 });
              splash([0, 0, 0], 50, true); for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, v = Math.random() * 0.9; part([Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3], [Math.cos(a) * v, 5 + Math.random() * 5, Math.sin(a) * v], 1.6, 'drop', 0.045); } for (let i = 0; i < 8; i++) part([0, 0.5 + i * 0.6, 0], [0, 2 + i * 0.4, 0], 1.2, 'steam', 0.6);
              shocks.push({ t0: t, P: [0, 0.03, 0], r: 5, col: [0.5, 1, 0.95] }); shocks.push({ t0: t + 0.2, P: [0, 0.03, 0], r: 3, col: [0.7, 0.5, 1] }); part([0, 0.4, 0], [0, 0, 0], 0.7, 'flash', 2.8, '#8fffe0'); cam.shake = 12; },
            k2 => { const mc = vis.mechs[f.mech]; if (!mc || !B) return; const e = easeOut(k2); ma(mc.id).P = [lerp(0, B[0], e), Math.sin(e * Math.PI) * 4.5 + (1 - e) * -1, lerp(0, B[2], e)]; ma(mc.id).face = Math.atan2(B[0], B[2]); if (Math.random() < 0.5) part([ma(mc.id).P[0], ma(mc.id).P[1] + 0.3, ma(mc.id).P[2]], [0, -2, 0], 0.4, 'fire', 0.16, '#8fd4ff'); },
            () => { if (vis.mechs[f.mech]) ma(f.mech).P = null; if (B) { splash(B, 24, true); shocks.push({ t0: t, P: [B[0], 0.03, B[2]], r: 1.6, col: [0.7, 0.9, 1] }); } setTimeout(() => { if (!busy() && cam.user <= 0) home(); }, 300); });
          return;
        }
        case 'over': step(0.6, () => { hooks.over && hooks.over(f); }); return;
        default: step(0.05);
      }
    }
    function boomSmall(P, m) { const H = top(P, m.boss ? 1.0 : 0.35); part(H, [0, 0, 0], 0.35, 'flash', m.boss ? 0.6 : 0.35, '#ffe0a0'); sparks(H, 10, '#ffd36b'); goo(H, '#7affc4', 5); }
    const a_ = m => anim['m' + m.id] || (anim['m' + m.id] = {});
    const ma = id => anim['c' + id] || (anim['c' + id] = {});
    const built = {}, cityHit = {};

    // ---------- the hive cavern ----------
    const CV = { on: false, flare: -9, fade: -9, rising: 0, mphase: -9 };
    const CAV_MECH = [0.6, 0, 5.4], CAV_PARTS = { wp0: [-3.6, 2.4, 1.3], wp1: [0, 1.7, 2.6], wp2: [3.6, 2.4, 1.3], guard: [0, 0.5, 3.4], heart: [0, 3.4, 0.4], core: [0, 4.9, 0.3] };
    const clawAt = i => [[-3.3, 4.2, 0.2], [0, 3.0, 1.2], [3.3, 4.2, 0.2]][i];
    const partPos = {};
    function cavFit() { cam.minD = 5; cam.maxD = 30; }
    function cavEnter(instant) { const d = portrait() ? 23 : 17; const T2 = { yaw: 0.38, pitch: portrait() ? 0.3 : 0.2, dist: d, tx: 0, tz: 1.2 }; labels.length = 0; Object.assign(cam.ty, T2); if (instant !== false) Object.assign(cam, T2); cam.user = 0; cam.home = false; cavFit(); }
    function cavFx(f) {
      const k = f.kind, M2 = () => vis.mother;
      const pPt = p => partPos[p] || CAV_PARTS[p] || CAV_PARTS.wp1;
      switch (k) {
        case 'rdef': step(1.0, () => { const d = BL.DEFENCES[f.def]; CV.def = { k: f.def, t0: t }; headline('She answers: ' + d.name, '#ff4fc8'); snd(f.def === 'claw' ? 'roar' : 'evolve'); hooks.seq && hooks.seq({ stage: 'rdef', def: f.def }); }); return;
        case 'strike': case 'blast': step(0.8, () => { CV.lunge = { t0: t, to: pPt(f.part), how: f.how }; if (k === 'blast' || f.how === 'plasma') beams.push({ A: [CAV_MECH[0], 2.0, CAV_MECH[2]], B: pPt(f.part), t0: t, dur: 0.55, col: '#c89aff', w: 10, glow: true }); sparks(pPt(f.part), 22, '#ffe08a'); cam.shake = Math.max(cam.shake, 6); snd(k === 'blast' || f.how === 'plasma' ? 'plasma' : 'punch'); }); return;
        case 'plates': step(0.5, () => { const i = f.part.startsWith('wp') ? +f.part[2] : 1; const w = M2().wp[i]; if (w) w.plates = Math.max(0, w.plates - f.n); chunks(pPt(f.part), 8, rgb(110, 100, 120)); label('Plate cracked!', top(pPt(f.part), 1), '#e6d8ff'); snd('clang'); }); return;
        case 'mhit': step(0.55, () => { const M0 = M2(); if (f.part.startsWith('wp')) M0.wp[+f.part[2]].hp = f.left; else if (f.part === 'heart') M0.heart = f.left; else if (f.part === 'core') M0.core = f.left; goo(pPt(f.part), '#ff7ad6', 18); part(pPt(f.part), [0, 0, 0], 0.4, 'flash', 1.0, '#ffb0e8'); label('-' + f.dmg, top(pPt(f.part), 1.2), '#ffd36b', 1.4, true); CV.hurt = t; snd('squish'); }); return;
        case 'guards': step(0.6, () => { M2().guards = Math.max(0, M2().guards + f.n); if (f.n > 0) { label(`+${f.n} brood guards`, [0, 1.6, 3.6], '#ff9ad6', 1.6); snd('spawn'); } else { goo(CAV_PARTS.guard, '#7affc4', 14); label(`${-f.n} guard${f.n < -1 ? 's' : ''} down`, [0, 1.6, 3.6], '#9fe7a8'); snd('squish'); } }); return;
        case 'regrow': step(0.6, () => { label('She hardens', top(pPt(f.part), 1.2), '#e6d8ff'); if (f.part.startsWith('wp')) M2().wp[+f.part[2]].plates++; snd('evolve'); }); return;
        case 'mclaw': step(0.85, () => { CV.swipe = t; const mcv = vis.mechs[f.mech]; if (mcv) mcv.armor = Math.max(0, mcv.armor - f.dmg); sparks([CAV_MECH[0], 1.6, CAV_MECH[2]], 22, '#ffcf7a'); label('-' + f.dmg, [CAV_MECH[0], 3.4, CAV_MECH[2]], '#ff8a6a', 1.3, true); cam.shake = 14; snd('roar'); }); return;
        case 'nip': step(0.6, () => { const mcv = vis.mechs[f.mech]; if (mcv) mcv.armor = Math.max(0, mcv.armor - f.dmg); sparks([CAV_MECH[0], 0.8, CAV_MECH[2]], 12, '#ffcf7a'); label('Minions bite -' + f.dmg, [CAV_MECH[0], 2.8, CAV_MECH[2]], '#ff8a6a'); snd('chitter'); }); return;
        case 'evade': step(0.6, () => { CV.swipe = t; label('Jets: she misses!', [CAV_MECH[0], 3.2, CAV_MECH[2]], '#8fd4ff', 1.4, true); snd('rise'); }); return;
        case 'seal': step(0.8, () => { CV.seal = t; label('The way out closes', [CAV_MECH[0], 4.2, CAV_MECH[2]], '#ff8a6a', 1.6, true); if (vis.raid) vis.raid.way = f.way; snd('stomp'); cam.shake = 6; }); return;
        case 'mphase': step(2.2, () => { vis.mother.phase = f.phase; CV.mphase = t; CV.flare = t; boom([0, 4, 1], 2.2, '#ff7ad6'); headline(f.phase === 2 ? 'Her claws are broken' : 'Her core burns', '#ffd36b', f.phase === 2 ? 'The brood heart is open.' : 'Phase 3: strike the core.'); snd('mother'); cam.shake = 18; }); return;
        case 'mdead': step(2.8, () => { vis.mother.phase = 4; CV.dead = t; for (let i = 0; i < 5; i++) setTimeout(() => boom([(Math.random() - 0.5) * 4, 2 + Math.random() * 4, (Math.random() - 0.5) * 2], 2.2, '#ffffff'), i * 280); headline('Nhal-Varu is dead', '#ffffff', 'The rift seals.'); snd('mother'); cam.shake = 22; }); return;
        case 'stay': step(0.4, () => { if (vis.raid) vis.raid.round = f.round; label('One more shot!', [CAV_MECH[0], 3.2, CAV_MECH[2]], '#ffd36b'); }); return;
        case 'squeeze': step(0.7, () => { label('Squeezing out -' + f.dmg, [CAV_MECH[0], 3.2, CAV_MECH[2]], '#ff8a6a', 1.4, true); cam.shake = 8; snd('clang'); }); return;
      }
    }

    // ---------- the frame ----------
    const warm = [...Object.keys(BOSS_MODELS).map(k => ['B' + k, BOSS_MODELS[k]]), ...Object.keys(MODELS).map(k => ['b' + k, MODELS[k]]).filter(([k]) => k !== 'btumblerBall'), ['btumblerc', MODELS.tumblerBall], ['pplate', powerPlate], ['mother', motherBody], ['cavern', cavernModel], ['mchest', () => motherChest(false)], ['mchestx', () => motherChest(true)], ['cplate', clawPlate], ...[0, 1, 2].flatMap(i => [['claw' + i, () => motherClaw(SECT[i], false)], ['claw' + i + 'x', () => motherClaw(SECT[i], true)]])];
    let last = performance.now(), frozen = false;
    function frame(now) {
      const dt = frozen ? 0 : Math.max(0, Math.min(root.BL_TEST_SPEED ? 0.5 : 0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      const held = hooks.paused && hooks.paused();
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; started.push({ tag: cur.tag, seq: cur.seq, dur: cur.dur / speedK(), at: performance.now() }); if (started.length > 400) started.shift(); cur.start(); }
      if (cur && !held) { curT += skipAll ? cur.dur : dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && !cur) { beat = null; skipAll = false; sync(); hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } } }
      if (cam.user > 0) cam.user -= dt;
      checkSafe();
      // warm the meshes up front, one per frame while nothing plays, so a boss's first appearance never hitches
      if (vis && !cur && warm.length) { const [k, fn] = warm.shift(); model(k, fn); }
      cam.shake *= Math.pow(0.015, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'drop' || q.kind === 'spark' || q.kind === 'goo') q.V[1] -= 5 * dt; if (q.life > q.max) parts.splice(i, 1); }
      for (let i = debris.length - 1; i >= 0; i--) { const q = debris[i]; q.life += dt; q.V[1] -= 6 * dt; for (let j = 0; j < 3; j++) q.P[j] += q.V[j] * dt; q.R[0] += q.W[0] * dt; q.R[1] += q.W[1] * dt; if (q.P[1] < -0.3) { q.P[1] = -0.3; q.V = [0, 0, 0]; q.W = [0, 0]; } if (q.life > 3) debris.splice(i, 1); }
      updateCam(dt);
      if (!lost) { if (CV.on) renderCavern(); else render3D(); render2D(); }
      root.requestAnimationFrame(frame);
    }
    function frameUniforms(Pg) {
      const U = Pg.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye);
      gl.uniform3fv(U.uRim, CV.on ? [0.95, 0.35, 0.85] : [0.11, 0.13, 0.22]);
      if (CV.on) { gl.uniform3fv(U.uFogC, [0.09, 0.025, 0.11]); gl.uniform1f(U.uFogN, 9); gl.uniform1f(U.uFogF, 36); gl.uniform3fv(U.uAmbA, [0.28, 0.12, 0.26]); gl.uniform3fv(U.uAmbB, [0.62, 0.38, 0.72]); gl.uniform3fv(U.uSun, [1.0, 0.7, 0.95]); }
      else { gl.uniform3fv(U.uFogC, [0.05, 0.08, 0.14]); gl.uniform1f(U.uFogN, cam.dist * 0.7); gl.uniform1f(U.uFogF, cam.dist * 2.6 + 12); gl.uniform3fv(U.uAmbA, [0.1, 0.1, 0.16]); gl.uniform3fv(U.uAmbB, [0.36, 0.42, 0.58]); gl.uniform3fv(U.uSun, [0.85, 0.88, 1.0]); }
      const fl = Math.max(0, 1 - (t - CV.flare) / 1.8);
      gl.uniform1f(U.uRift, fl * 1.5 + (vis && vis.breach > 0 ? 0.4 + 0.3 * Math.sin(t * 4) : 0));
    }
    // ---------- drawing the board ----------
    let drawn = [];
    const DMG = (mc) => { const r = mc.armor / BL.maxArmor(mc); return r; };
    function drawBug(m, P, face, sh) {
      const a = a_(m), kind = m.kind; let s = m.boss ? BOSS_SCALE * (BOSS_K[kind] || 1) : BUG_SCALE[kind] || 1, y = P[1];
      if (a.rise != null) { const k = clamp((t - a.rise) / (a.riseDur || 0.7), 0, 1); y += (1 - easeOut(k)) * (m.boss ? -4.5 : -1.6); }
      if (a.dead != null) { const k = clamp((t - a.dead) / 0.6, 0, 1); y -= k * 0.8; s *= 1 - k * 0.5; }
      let P2 = [P[0], y, P[2]];
      if (a.lunge) { const k = (t - a.lunge.t0) / 0.5; if (k < 1) { const e = Math.sin(k * Math.PI) * 0.35; P2 = [lerp(P[0], a.lunge.to[0], e), y, lerp(P[2], a.lunge.to[2], e)]; } }
      const walking = a.walk && t - a.walk < 0.1, flyer = kind === 'dart' || (m.boss && kind === 'wing');
      const bob = flyer ? Math.sin(t * 3 + m.id) * 0.12 : walking ? Math.abs(Math.sin(t * 14 + m.id)) * 0.04 : 0;
      // the pill bug curls into a ball (a squash as it changes) and really rolls when it moves
      const curled = kind === 'tumbler' && m.curled;
      if (a.wasCurled !== curled) { if (a.wasCurled != null) a.curlT = t; a.wasCurled = curled; }
      const ck = a.curlT != null ? clamp((t - a.curlT) / 0.45, 0, 1) : 1, squash = ck < 1 ? 1 - Math.sin(ck * Math.PI) * 0.35 : 1;
      if (curled) { if (a.lastP) { const dd = Math.hypot(P2[0] - a.lastP[0], P2[2] - a.lastP[2]); a.roll = (a.roll || 0) + dd / (0.3 * s); } a.lastP = P2.slice(); }
      const md = m.boss ? model('B' + kind, BOSS_MODELS[kind]) : model('b' + kind + (curled ? 'c' : ''), curled ? MODELS.tumblerBall : MODELS[kind]);
      const roll = curled && a.roll ? M.mul(M.T(0, 0.3, 0), M.mul(M.Rx(a.roll), M.T(0, -0.3, 0))) : ID;
      const mm = M.mul(M.T(P2[0], P2[1] + bob, P2[2]), M.mul(M.Ry(face), M.mul(M.S(s, s * squash, s), roll)));
      const fl = a.flash != null && t - a.flash < 0.25 ? [0.6, 0.6, 0.6] : null;
      const glow = m.boss ? 0.05 + m.power * 0.08 + 0.08 * Math.sin(t * 3) : 0.1;
      const tint = m.frozen ? [0.7, 0.9, 1.3, 1] : null;
      // idle life: legs shuffle, jaws clack, bellies breathe, wings beat; a full stride while it walks
      const ph = t + m.id * 1.7, stride = m.frozen ? 0 : walking ? (m.boss ? 0.14 : 0.07) : (m.boss ? 0.03 : 0.018);
      const anim = [ph * (walking ? 1.6 : 0.5), stride, m.frozen ? 0 : (m.boss ? 0.035 : 0.012), LEG_TOP[kind] || 0.3];
      const anim2 = [m.frozen ? 0.05 : (m.boss ? 0.28 : 0.45), m.frozen ? 0 : 1, m.boss ? 0.04 : 0.06, m.frozen ? 0 : (kind === 'blister' ? 0.035 : 0.02)];
      draw(md, mm, tint, { glow, hit: fl, anim, anim2 });
      const g = Math.max(-0.45, groundAt(P2[0], P2[2])) + 0.01;
      if (sh) sh.push({ mesh: md, M: mm, g: flyer ? g : g, anim, anim2 });
      // a boss's power: glowing hex plates on its back, one per point, and a ring of fire at its feet
      if (m.boss && m.power) {
        const pp = model('pplate', powerPlate), pts = BOSS_BACK[kind] || BOSS_BACK.iron;
        for (let i = 0; i < Math.min(3, m.power); i++) { const q = pts[i]; draw(pp, M.mul(mm, M.mul(M.T(q[0], q[1], q[2]), M.mul(M.Rz(-q[0] * 0.6), M.S(1.1 + 0.08 * Math.sin(t * 5 + i))))), null, { glow: 0.5 + 0.4 * Math.sin(t * 5 + i), anim, anim2 }); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); draw(model('pring', () => ringModel(1.0, 1.25, 40)), M.mul(M.T(P[0], 0.03, P[2]), M.S((1.1 + 0.1 * Math.sin(t * 4)) * PIECE)), [1, 0.45, 0.2, 0.25 + 0.12 * m.power], { unlit: true }); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      const h = m.boss ? (BOSS_H[kind] || 2.2) * s : (curled ? 0.6 : BUG_H[kind] || 0.6) * s;
      return { P: P2, h };
    }
    function drawMech(mc, P, face, sh, cav) {
      const a = ma(mc.id), id = mc.id;
      const torso = model('mech' + id, () => { const p = mechParts(id); for (const k of ['thigh', 'shin', 'uarm', 'farm']) models['m' + k + id] = mesh(p[k]); return p.torso; });
      const thigh = models['mthigh' + id], shin = models['mshin' + id], uarm = models['muarm' + id], farm = models['mfarm' + id];
      const r = DMG(mc), down = mc.down, dmgTint = down ? [0.42, 0.42, 0.48, 1] : r < 0.35 ? [0.72, 0.64, 0.62, 1] : r < 0.7 ? [0.9, 0.85, 0.82, 1] : WHITE;
      const walking = a.walk && t - a.walk < 0.12, ph = t * 8 + id, sw = walking ? Math.sin(ph) : 0;
      let base = M.mul(M.T(P[0], P[1] + (down ? -0.28 : 0), P[2]), M.Ry(face));
      if (down) base = M.mul(base, M.Rx(0.3));
      const S0 = (id === 0 ? 1.12 : id === 1 ? 0.98 : 1.04) * (cav ? 1.15 : 1.6);
      base = M.mul(base, M.S(S0));
      const fl = a.hit != null && t - a.hit < 0.25 ? [0.7, 0.4, 0.3] : null;
      const out = [];
      // the visor flickers when it's badly hurt
      const vg = r < 0.35 && !down ? (Math.sin(t * 23) > 0.2 ? 0.25 : -0.6) : down ? -0.8 : 0.25;
      const put = (m, mm, tint, glow) => { draw(m, mm, tint || dmgTint, { hit: fl, glow: glow == null ? vg : glow }); out.push({ mesh: m, M: mm }); };
      // punch: a wind-up, a straight right with the body twisting into it, a lunge
      let pk = 0, wind = 0; if (a.punch) { const k = (t - a.punch.t0) / 0.55; if (k < 1) { pk = k < 0.3 ? 0 : Math.sin((k - 0.3) / 0.7 * Math.PI); wind = k < 0.3 ? Math.sin(k / 0.3 * Math.PI / 2) : Math.max(0, 1 - (k - 0.3) * 4); } }
      if (cav && CV.lunge) { const k = (t - CV.lunge.t0) / 0.7; if (k < 1) pk = Math.sin(k * Math.PI); }
      const idle = Math.sin(t * 1.6 + id * 2), bodyY = walking ? Math.abs(Math.cos(ph)) * 0.06 : idle * 0.012;
      const body = M.mul(base, M.mul(M.T(0, bodyY + (down ? -0.25 : 0), pk * 0.22 - wind * 0.06), M.Ry(pk * 0.28 - wind * 0.2)));
      put(torso, body);
      const hipX = MECH_HIP[id], shX = MECH_SH[id];
      for (const sd of [-1, 1]) {
        // legs: the hip swings, the knee bends on the forward swing
        const swing = down ? (sd > 0 ? -1.3 : 0.15) : -sw * sd * 0.5, knee = down ? (sd > 0 ? 1.6 : 0.3) : walking ? 0.15 + Math.max(0, Math.sin(ph + sd * Math.PI / 2)) * 0.7 : 0.08;
        const th = M.mul(base, M.mul(M.T(sd * hipX, HIP_Y + bodyY * 0.5 + (down ? -0.25 : 0), 0), M.Rx(swing)));
        put(thigh, th, null, 0);
        put(shin, M.mul(th, M.mul(M.T(0, -KNEE, 0), M.Rx(knee))), null, 0);
        // arms: the right one throws the punch, the left guards; they swing as it walks
        const isR = sd > 0, armSw = walking ? sw * sd * 0.45 : 0;
        const up = isR ? -pk * 1.45 + wind * 0.5 + armSw : (pk ? -0.5 * pk : 0) + armSw + idle * 0.03 + (down ? 0.6 : 0);
        const fore = isR ? -0.5 * (1 - pk) - wind * 0.9 : -0.9 - (pk ? 0.4 * pk : 0) + (down ? 0.4 : 0);
        const ua = M.mul(body, M.mul(M.T(sd * shX, 1.55, 0), M.mul(M.Rz(sd * 0.08), M.Rx(up))));
        put(uarm, ua, null, 0);
        const fa = M.mul(ua, M.mul(M.T(0, -ELBOW, 0), M.Rx(fore)));
        put(farm, fa, null, 0);
        if (isR && mc.gear.includes('sword')) put(model('g:sword', () => gearModel('sword')), fa, WHITE, 0.4 + pk);
        if (!isR && mc.gear.includes('cryo')) put(model('g:cryo', () => gearModel('cryo')), M.mul(fa, M.S(-1, 1, 1)), WHITE, 0.3);
        if (!isR && mc.gear.includes('shield')) put(model('g:shield', () => gearModel('shield')), fa, WHITE, 0.4);
      }
      for (const g of ['pods', 'cable', 'core', 'thrust', 'plate']) if (mc.gear.includes(g)) put(model('g:' + g, () => gearModel(g)), body, WHITE, g === 'core' ? 0.4 + 0.3 * Math.sin(t * 5) : 0.2);
      if (mc.gear.includes('drones')) for (let i = 0; i < 2; i++) { const an = t * 1.6 + i * Math.PI; draw(model('g:drones', () => gearModel('drones')), M.mul(base, M.T(Math.cos(an) * 0.8, 2.15 + Math.sin(t * 3 + i) * 0.1, Math.sin(an) * 0.8)), WHITE, { glow: 0.3 }); }
      // thruster flames while it flies (jets, a dive or the rise)
      if (mc.gear.includes('thrust') && P[1] > 0.4 && Math.random() < 0.6) for (const sd of [-1, 1]) { const q = M.ap(body, [sd * 0.2, 0.95, -0.46]); part(q, [0, -1.6, 0], 0.3, 'fire', 0.14, '#8fd4ff'); }
      // the energy shield bubble when ready
      if (mc.gear.includes('shield') && !mc.shieldUsed && !down) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); draw(model('bubble', () => { const b = Builder(); b.ball(0, 0, 0, 1, [1, 1, 1], 14, 8); return b.data; }), M.mul(base, M.mul(M.T(0, 1.1, 0), M.S(1.0, 1.2, 1.0))), [0.3, 0.7, 1.0, (a.shield != null && t - a.shield < 0.5 ? 0.35 : 0.08)], { unlit: true }); gl.depthMask(true); gl.disable(gl.BLEND); }
      // damage: sparks and smoke from a hurt mech, heavier as it gets worse
      if (!cav && (r < 0.7 || down) && Math.random() < (down ? 0.3 : r < 0.35 ? 0.2 : 0.06)) { const q = M.ap(body, [(Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 0.3, 0.1]); if (Math.random() < 0.55) smoke(q, 1, true); else sparks(q, 4, '#ffcf7a'); }
      if (sh) for (const o of out) sh.push({ mesh: o.mesh, M: o.M, g: Math.max(-0.45, groundAt(P[0], P[2])) + 0.01 });
      return { P, h: 2.15 * S0 };
    }
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      LIGHT = norm([-0.5, 0.75, 0.35]);
      for (const Pg of [PO, PT, PW]) { curP = null; use(Pg); }
      drawGrid(PT, scene.fv, scene.fi, scene.fn);
      drawn = []; const sh = [];
      if (!vis) { water(); return; }
      // walls and rubble
      for (let s = 0; s < NS; s++) {
        if (vis.walls[s]) { const b = built[s], k = b != null ? easeOut(clamp((t - b) / 0.8, 0, 1)) : 1; const wm = model('wall' + s, () => wallModel(s)), mm = M.mul(M.T(0, -0.45 * (1 - k), 0), M.S(1, Math.max(0.05, k), 1)); draw(wm, mm); sh.push({ mesh: wm, M: mm, g: -0.12 }); if (vis.fort[s]) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); draw(wm, M.mul(M.T(0, 0.02, 0), M.S(1.004, 1.06, 1.004)), [0.85, 0.95, 1, 0.35], { unlit: true }); gl.disable(gl.BLEND); } }
        else { draw(model('rub' + s, () => rubbleModel(s))); if (Math.random() < 0.05) { const P = wallMid(s); smoke([P[0] + (Math.random() - 0.5) * 1.2, 0.3, P[2] + (Math.random() - 0.5) * 1.2], 1, true); } }
        // the city: towers always; windows by health
        const hp = vis.cities[s], flick = cityHit[s] != null && t - cityHit[s] < 1.2 && Math.sin(t * 40) > 0;
        draw(model('city' + s + (hp >= 2 ? 'a' : hp === 1 ? 'd' : 'r'), () => cityModel(s, hp >= 2 ? 'whole' : hp === 1 ? 'dmg' : 'ruin')));
        if (hp && !flick) draw(model('win' + s + hp, () => cityModel(s, hp >= 2 ? 'win' : 'winHalf')), null, null, { glow: 0.2 + 0.1 * Math.sin(t * 0.7 + s) });
        if (hp === 1 && Math.random() < 0.06) { const P = cityPos(s); smoke([P[0] + (Math.random() - 0.5) * 0.8, P[1] + 0.9, P[2] + (Math.random() - 0.5) * 0.8], 1, true); if (Math.random() < 0.5) part([P[0] + (Math.random() - 0.5) * 0.8, P[1] + 0.6 + Math.random() * 0.6, P[2] + (Math.random() - 0.5) * 0.8], [0, 0.3, 0], 0.7, 'fire', 0.1, '#ff8a3a'); }
        if (!hp && Math.random() < 0.08) { const P = cityPos(s); smoke([P[0] + (Math.random() - 0.5), P[1] + 0.3, P[2] + (Math.random() - 0.5)], 1, true); if (Math.random() < 0.3) part([P[0] + (Math.random() - 0.5), P[1] + 0.2, P[2] + (Math.random() - 0.5)], [0, 0.3, 0], 0.8, 'fire', 0.12, '#ff7a3a'); }
      }
      // the docks (one merged mesh, the boats bob) and the sector buoys on the dividers (one mesh, bobbing in the shader)
      draw(model('docks', () => { let d = []; for (let s2 = 0; s2 < NS; s2++) d = d.concat(dockModel(s2)); return d; }), null, null, { anim: [t, 0, 0, 1] });
      draw(model('buoys', () => { const b = Builder(); b.anim = 7; for (let s2 = 0; s2 < NS; s2++) for (let r = 1; r <= 3; r++) { const [x, z] = polar(angOf(s2, 0), RB[r] + 0.05); b.cyl(x, -0.1, z, 0.08, 0.22, 7, rgb(60, 64, 70)); b.cyl(x, 0.12, z, 0.1, 0.02, 7, rgb(220, 120, 40)); b.mat = 2; b.ball(x, 0.17, z, 0.05, [1, 1, 1], 6, 4); b.mat = 0; } return b.data; }), null, null, { glow: 0.15 + 0.15 * Math.sin(t * 3), anim: [t, 0, 0, 1] });
      // bugs
      const face = m => { const a = a_(m); if (a.face != null) return a.face; return Math.atan2(-Math.cos(angOf(m.s)), -Math.sin(angOf(m.s))) + Math.PI; };
      const MF = m => Math.atan2(Math.cos(angOf(m.s)), Math.sin(angOf(m.s)));
      LAY = layoutMons();
      for (const m of vis.mons) { if (LAY.hide.has(m.id)) continue; const P = monPos(m); const r = drawBug(m, P, a_(m).face != null ? a_(m).face : MF(m), sh); drawn.push({ kind: 'mon', id: m.id, P: r.P, h: r.h, m, n: LAY.n.get(m.id) || 1 }); }
      // mechs (a diver is below)
      for (const mc of vis.mechs) { if (mc.diving) continue; const P = mechPos(mc); const fc = ma(mc.id).face != null ? ma(mc.id).face : Math.atan2(-Math.cos(angOf(mc.s)), -Math.sin(angOf(mc.s))); const r = drawMech(mc, P, fc, sh); drawn.push({ kind: 'mech', id: mc.id, P: r.P, h: r.h, mc }); }
      // debris
      for (const q of debris) draw(model('chunk', () => { const b = Builder(); b.box(0, 0, 0, 1, 0.7, 1.2, [1, 1, 1]); return b.data; }), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.mul(M.Rx(q.R[0]), M.mul(M.Rz(q.R[1]), M.S(q.s)))), [q.col[0], q.col[1], q.col[2], 1]);
      // shadows (one darkening per pixel, through the stencil)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      for (const c of sh) draw(c.mesh, M.mul(SHADOW(c.g), c.M), [0.0, 0.02, 0.05, 0.4], { unlit: true, anim: c.anim, anim2: c.anim2 });
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
      water();
      // highlights: targets, selection, sector fans
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      if (ui.sectors) for (const s of ui.sectors) draw(model('fan' + s, () => sectorFan(s, RB[0], WALL_R)), M.T(0, 0.04, 0), [0.8, 0.4, 1, 0.22 + 0.14 * pulse], { unlit: true });
      if (ui.spaces) for (const q of ui.spaces) draw(model('sp' + q.s + q.r, () => sectorFan(q.s, q.r === 0 ? 0.7 : RB[q.r], q.r === 4 ? 11.2 : q.r === 3 ? WALL_R - 0.15 : RB[q.r + 1])), M.T(0, 0.05, 0), [0.45, 0.9, 1, 0.14 + 0.1 * pulse], { unlit: true });
      if (INTENT && !busy()) { const ring = model('ring', () => ringModel(0.85, 1.0, 40)); for (const k in INTENT.walls) { const P = wallMid(+k); draw(ring, M.mul(M.T(P[0], 0.07, P[2]), M.S(1.25 + 0.25 * pulse)), [1, 0.25, 0.2, 0.55 + 0.4 * pulse], { unlit: true }); } for (const k in INTENT.cities) { const P = cityPos(+k); draw(ring, M.mul(M.T(P[0], P[1] + 0.08, P[2]), M.S(1.8 + 0.3 * pulse)), [1, 0.25, 0.2, 0.55 + 0.4 * pulse], { unlit: true }); } }
      for (let s = 0; s < NS; s++) if (!vis.walls[s]) draw(model('gap' + s, () => sectorFan(s, WALL_R - 0.45, WALL_R + 0.35)), M.T(0, 0.06, 0), [1, 0.3, 0.15, 0.22 + 0.12 * pulse], { unlit: true });
      if (ui.walls) for (const s of ui.walls) { const P = wallMid(s); draw(model('ring', () => ringModel(0.85, 1.0, 40)), M.mul(M.T(P[0], 0.06, P[2]), M.S(1.4 + 0.1 * pulse)), [0.6, 1, 0.7, 0.9], { unlit: true }); }
      for (const d of drawn) {
        const tgt = d.kind === 'mon' ? ui.mons && ui.mons.includes(d.id) : ui.mechs && ui.mechs.includes(d.id);
        const sel = d.kind === 'mech' ? ui.selMech === d.id : ui.selMon === d.id;
        if (!tgt && !sel) continue;
        const r0 = (d.kind === 'mech' ? 0.5 : d.m && d.m.boss ? 1.5 : 0.4) * PIECE;
        draw(model('ring', () => ringModel(0.85, 1.0, 40)), M.mul(M.T(d.P[0], 0.05, d.P[2]), M.mul(M.Ry(t * 0.8), M.S(r0 * (1.05 + 0.08 * pulse)))), sel ? [1, 0.95, 0.6, 1] : d.kind === 'mech' ? [0.5, 0.9, 1, 0.9] : [1, 0.35, 0.3, 0.95], { unlit: true });
      }
      // shock rings racing over the water (dives, the rise, boss arrivals)
      for (let i = shocks.length - 1; i >= 0; i--) { const q = shocks[i], k = (t - q.t0) / 1.1; if (k > 1) { shocks.splice(i, 1); continue; } if (k < 0) continue; draw(model('ring', () => ringModel(0.85, 1.0, 40)), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(0.3 + easeOut(k) * q.r)), [q.col[0], q.col[1], q.col[2], (1 - k) * 0.8], { unlit: true }); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function water() {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      drawGrid(PW, scene.wv, scene.wi, scene.wn);
      gl.depthMask(true); gl.disable(gl.BLEND);
      // ring boundaries, sector dividers and each sector's colour band along the wall, glowing on the water
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      if (!CV.on) {
        // ring lines, sector dividers and the sector colour bands along the wall: one merged mesh, colours baked in
        draw(model('lines', () => { const bake = (d, c) => { for (let i = 0; i < d.length; i += 10) { d[i + 6] = c[0]; d[i + 7] = c[1]; d[i + 8] = c[2]; } return d; }; let d = []; for (let i = 1; i <= 3; i++) d = d.concat(bake(ringModel(RB[i] - 0.04, RB[i] + 0.04, 96, true), [0.3, 0.5, 0.6]));
          for (let s2 = 0; s2 < NS; s2++) { const b = Builder(), a = angOf(s2, 0); b.push(M.Ry(-a)); b.quad([RB[0], 0, -0.03], [WALL_R - 0.2, 0, -0.03], [WALL_R - 0.2, 0, 0.03], [RB[0], 0, 0.03], [1, 1, 1]); b.pop(); d = d.concat(bake(b.data, [0.34, 0.46, 0.54])); const sc = SECT[Math.floor(s2 / 2)]; d = d.concat(bake(sectorFan(s2, WALL_R - 0.75, WALL_R - 0.17), [sc[0] * 0.55, sc[1] * 0.55, sc[2] * 0.55])); d = d.concat(bake(sectorFan(s2, RB[0] + 0.1, WALL_R - 0.75), [sc[0] * 0.07, sc[1] * 0.07, sc[2] * 0.07])); }
          return d; }), M.T(0, 0.022, 0), [1, 1, 1, 0.9 + 0.1 * Math.sin(t * 1.5)], { unlit: true });
        draw(model('rb0', () => ringModel(RB[0] - 0.03, RB[0] + 0.03, 64)), M.T(0, 0.02, 0), [0.7, 0.5, 1, 0.55 + 0.2 * Math.sin(t * 2)], { unlit: true });
      }
      for (const d of drawn) { if (d.P[1] > 0.4 || Math.hypot(d.P[0], d.P[2]) > WALL_R) continue; const s = (d.kind === 'mech' ? 0.6 : d.m && d.m.boss ? 2.0 : 0.55) * (1 + 0.06 * Math.sin(t * 3 + d.id)); draw(model('foamring', () => ringModel(0.75, 1.0, 24)), M.mul(M.T(d.P[0], 0.015, d.P[2]), M.S(s)), [0.7, 0.85, 0.95, 0.3], { unlit: true }); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // ---------- the cavern ----------
    function renderCavern() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      LIGHT = norm([0.3, 0.8, 0.6]);
      for (const Pg of [PO]) { curP = null; use(Pg); }
      drawn = [];
      draw(model('cavern', cavernModel), null, null, { glow: 0.25 + 0.2 * Math.sin(t * 1.3), anim: [t, 0, 0, 1], anim2: [0, 0, 0, 0.04] });
      const Mo = vis.mother, ph = Mo.phase, sw = CV.swipe != null ? clamp((t - CV.swipe) / 0.7, 0, 1) : 1;
      const breathe = Math.sin(t * 1.2) * 0.06, dead = CV.dead != null ? clamp((t - CV.dead) / 2.5, 0, 1) : 0;
      const body = M.mul(M.T(0, breathe - dead * 3, -1.6), M.mul(M.Rx(-dead * 0.4), M.S(1.3 + 0.02 * Math.sin(t * 2))));
      const hurt = CV.hurt != null && t - CV.hurt < 0.25 ? [0.5, 0.2, 0.4] : null;
      const mAnim = [t, 0, 0.05 + (ph >= 3 ? 0.03 : 0), 1], mAnim2 = [0, 1, 0, 0.06 + (ph >= 3 ? 0.04 : 0)];
      draw(model('mother', motherBody), body, null, { glow: 0.15 + (ph >= 3 ? 0.35 + 0.2 * Math.sin(t * 6) : 0), hit: hurt, anim: mAnim, anim2: mAnim2 });
      draw(model('mchest' + (ph >= 3 ? 'x' : ''), () => motherChest(ph >= 3)), body, null, { glow: ph >= 3 ? 0.6 + 0.4 * Math.sin(t * 7) : 0, hit: hurt });
      drawn.push({ kind: 'mother', P: [0, 6.6, -0.6], h: 0 });
      // the three claws (red, green, blue weak points)
      for (let i = 0; i < 3; i++) {
        const w = Mo.wp[i], broken = w.hp <= 0, at = clawAt(i);
        let swing = broken ? 0.9 : Math.sin(t * 1.4 + i * 2) * 0.12;
        if (sw < 1 && i === 1) swing -= Math.sin(sw * Math.PI) * 1.0;
        const cm = M.mul(body, M.mul(M.T(at[0], at[1], at[2]), M.mul(M.Rz((i - 1) * -0.55), M.Rx(swing))));
        draw(model('claw' + i + (broken ? 'x' : ''), () => motherClaw(SECT[i], broken)), cm, null, { glow: 0.3 + 0.3 * Math.sin(t * 4 + i), hit: hurt, anim: mAnim, anim2: [0, 0, 0, 0.05] });
        if (!broken) for (let p = 0; p < w.plates; p++) draw(model('cplate', clawPlate), M.mul(cm, M.T(0, -1.0 - p * 0.35, 1.45 + p * 0.1)));
        const P = M.ap(cm, [0, -1.3, 1.25]); partPos['wp' + i] = P; if (ph === 1) drawn.push({ kind: 'part', id: 'wp' + i, P, h: 0.4, w });
      }
      // the heart (phase 2) and the core (phase 3)
      if (ph === 2 || (dead && Mo.heart > 0)) {
        const k = ph === 2 ? 0.5 + Mo.heart * 0.12 : 0.3; const beat2 = 1 + 0.12 * Math.max(0, Math.sin(t * 6));
        draw(model('heart', () => { const b = Builder(); b.mat = 2; b.ball(0, 0, 0, 1, rgb(255, 60, 140), 14, 9); b.ball(0.45, 0.35, 0.2, 0.6, rgb(230, 40, 120), 10, 6); b.ball(-0.4, 0.4, 0.1, 0.55, rgb(240, 50, 130), 10, 6); b.mat = 1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.horn([Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0], [Math.cos(a), Math.sin(a), -0.6], 1.6, 0.13, 0.7, [0, 0, 1], rgb(150, 40, 90), 4); } b.mat = 0; return b.data; }), M.mul(body, M.mul(M.T(0, 3.4, 1.6), M.S(k * beat2))), null, { glow: 0.5 + 0.5 * Math.max(0, Math.sin(t * 6)) });
        partPos.heart = M.ap(body, [0, 3.4, 1.6]); drawn.push({ kind: 'part', id: 'heart', P: partPos.heart, h: 0.5 });
      }
      if (ph >= 3) { const k = 0.3 + Mo.core * 0.1; draw(model('core', () => { const b = Builder(); b.mat = 2; b.ball(0, 0, 0, 1, rgb(255, 250, 220), 14, 9); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.horn([Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.cos(a), Math.sin(a), 0.3], 0.9, 0.12, 0.4, [0, 0, 1], rgb(255, 170, 90), 3); } b.mat = 0; return b.data; }), M.mul(body, M.mul(M.T(0, 4.9, 1.5), M.mul(M.Rz(t * 0.8), M.S(k * (1 + 0.15 * Math.sin(t * 9)))))), null, { glow: 0.9 + 0.3 * Math.sin(t * 9) });
        if (Math.random() < 0.3) { const q = M.ap(body, [0, 4.9, 1.6]); part(q, [(Math.random() - 0.5) * 1.5, 0.5 + Math.random(), (Math.random() - 0.5) * 1.5], 0.7, 'spark', 0.02, '#ffd08a'); } partPos.core = M.ap(body, [0, 4.9, 1.5]); drawn.push({ kind: 'part', id: 'core', P: partPos.core, h: 0.5 }); }
      // brood guards scuttling at her feet
      for (let i = 0; i < Math.min(8, Mo.guards || 0); i++) { const an = -0.5 + i * 0.5 - (Math.min(8, Mo.guards) - 1) * 0.25 + 0.25, P = [Math.sin(an) * 2.2, 0.0, 3.2 + Math.cos(an) * 0.6]; draw(model('brazor', MODELS.razor), M.mul(M.T(P[0] + Math.sin(t * 1.3 + i) * 0.08, P[1], P[2]), M.mul(M.Ry(an * 0.5), M.S(1.9))), null, { glow: 0.2, anim: [t + i, 0.03, 0.02, LEG_TOP.razor], anim2: [0, 1, 0.06, 0.02] }); }
      // drips from the ceiling
      if (Math.random() < 0.35) { const a = Math.random() * TAU, r = 3 + Math.random() * 9; part([Math.cos(a) * r, 9 + Math.random() * 2, Math.sin(a) * r], [0, -1, 0], 2.0, 'drop', 0.03); }
      if (Mo.guards) drawn.push({ kind: 'part', id: 'guard', P: CAV_PARTS.guard, h: 0.3 });
      // the diver
      const R = vis.raid, mc = R && vis.mechs[R.mech];
      if (mc) {
        let P = CAV_MECH.slice();
        if (CV.lunge) { const k = (t - CV.lunge.t0) / 0.7; if (k < 1) { const e = Math.sin(k * Math.PI) * 0.6; P = [lerp(P[0], CV.lunge.to[0], e), Math.sin(k * Math.PI) * (CV.lunge.how === 'jets' ? 2.0 : 0.8) + lerp(0, CV.lunge.to[1] - 1.2, e), lerp(P[2], CV.lunge.to[2] + 1.2, e)]; } }
        if (CV.rising) { const k = clamp((t - CV.rising) / (CV.riseDur || 0.8), 0, 1); P[1] += easeIn3(k) * 12; if (Math.random() < 0.6) part([P[0], P[1] + 0.2, P[2]], [0, -2, 0], 0.4, 'fire', 0.3, '#8fd4ff'); }
        drawMech(mc, P, Math.PI + 0.1, null, true);
        drawn.push({ kind: 'diver', P, h: 2.3, mc });
      }
      // the way out: a shaft of light from above, narrowing as it closes
      const way = R ? R.way || 0 : 0;
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      draw(model('shaft', () => { const b = Builder(); b.cyl(0, 0, 0, 1, 1, 16, [1, 1, 1], 0.5, false); return b.data; }), M.mul(M.T(CAV_MECH[0], 3.2, CAV_MECH[2] + 0.5), M.S(Math.max(0.08, 0.75 - way * 0.16), 12, Math.max(0.08, 0.75 - way * 0.16))), [0.4, 1, 0.9, 0.05 + 0.02 * Math.sin(t * 3)], { unlit: true });
      for (const d of drawn) if (d.kind === 'part' && ui.parts && ui.parts.includes(d.id)) draw(model('ring', () => ringModel(0.85, 1.0, 40)), M.mul(M.T(d.P[0], d.P[1], d.P[2] + 0.2), M.mul(M.Rx(Math.PI / 2), M.S(0.75 + 0.08 * Math.sin(t * 5)))), d.id === ui.selPart ? [1, 0.95, 0.6, 1] : [1, 0.5, 0.8, 0.9], { unlit: true });
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // ---------- the 2D layer ----------
    const FONT = '"Oxanium", "Rajdhani", system-ui, sans-serif';
    const hits = [];
    const SPR = {}; const sprite = (k, col, soft) => SPR[k] || (SPR[k] = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); const [r, g, b] = hex(col).map(v => Math.round(v * 255)); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })());
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0;
      if (!vis) return;
      const small = vw < 520;
      // ---- name plates: one placement pass so they never pile up (priority order, nudged apart, a leader line back
      // to the piece when moved); small bugs get only a health bar, hidden when zoomed out unless they're hurt
      const plates = [], placed = blockedR.slice();
      const zoomK = 2 * Math.tan(fovy / 2) * cam.dist / vh; // world units per pixel at the target
      const far = zoomK > 0.06;
      const plate = (o) => { ctx.font = o.font; o.w = Math.ceil(ctx.measureText(o.text).width) + 14 + (o.icon ? 12 : 0); o.h = o.hh || 18; plates.push(o); };
      for (const d of drawn) {
        const p = project(top(d.P, d.h + 0.15)); if (!p) continue; const base = project(d.P);
        if (d.kind === 'mon') {
          const m = d.m;
          if (m.boss) plate({ pri: 3, ax: p[0], ay: p[1], text: BL.BOSS[m.kind].short + (m.power ? `  +${m.power}` : ''), font: `800 ${small ? 11 : 13}px ${FONT}`, fill: 'rgba(40,6,40,.86)', stroke: m.power ? '#ff9a5a' : '#ff7ad6', col: '#ffe6f6', bar: { k: m.hp / m.max, col: '#ff5ab8', ticks: m.max <= 10 ? m.max : 0, w: 70, h: 6 }, hh: 18, hit: { kind: 'mon', id: m.id, base } });
          else {
            const w = Math.max(14, Math.min(30, m.max * 8)), show = m.hp < m.max || (m.max >= 2 && !far);
            if (show) bar(p[0] - w / 2, p[1] - 6, w, 4, m.hp / m.max, '#7affc4', m.max <= 8 ? m.max : 0);
            ctx.font = '12px system-ui'; ctx.textAlign = 'center';
            if (m.frozen) ctx.fillText('❄', p[0] + w / 2 + 8, p[1] - 4);
            if (m.kind === 'tumbler' && m.curled) { ctx.font = `${small ? 13 : 15}px system-ui`; ctx.fillText('🛡️', p[0] - w / 2 - 10, p[1] - 4); }
            if (d.n > 1) { const bx = p[0] + w / 2 + 12, by = p[1] - 6, rr2 = small ? 10 : 11; ctx.beginPath(); ctx.arc(bx, by, rr2, 0, TAU); ctx.fillStyle = 'rgba(40,6,36,.92)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ff7ad6'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `800 ${small ? 11 : 12}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('×' + d.n, bx, by + 1); ctx.textBaseline = 'alphabetic'; }
          }
          if (base) { const cx = (base[0] + p[0]) / 2, x0 = Math.min(base[0], p[0]) - 20, x1 = Math.max(base[0], p[0]) + 20 + (d.n > 1 ? 16 : 0), y0 = p[1] - 12, y1 = base[1] + 10, hw = Math.max(22, (x1 - x0) / 2), cy = (y0 + y1) / 2, hh = Math.max(22, (y1 - y0) / 2); const mid = project(top(d.P, d.h * 0.45)) || base; hits.push({ kind: 'mon', id: m.id, n: d.n, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, d: base[3] - (m.boss ? 0.3 : 0), ax: mid[0], ay: mid[1] }); }
        } else if (d.kind === 'mech' || d.kind === 'diver') {
          const mc = d.mc, mx = BL.maxArmor(mc);
          const nm = BL.MECHS[mc.id].name.toUpperCase() + (mc.level && !far ? ' ' + '★'.repeat(mc.level) : '') + (mc.down ? ' ✕' : '');
          plate({ pri: 4, ax: p[0], ay: p[1], text: nm, font: `800 ${small ? 11 : 12}px ${FONT}`, fill: 'rgba(8,14,24,.88)', stroke: BL.MECHS[mc.id].color, col: mc.down ? '#ff8a7a' : '#fff', bar: { k: mc.armor / mx, col: mc.armor / mx < 0.35 ? '#ff6a4a' : '#8fd4ff', ticks: mx, w: 52, h: 6 }, hit: d.kind === 'mech' ? { kind: 'mech', id: mc.id, base } : null });
          if (d.kind === 'mech' && base) { const cx = (base[0] + p[0]) / 2, cy = (base[1] + p[1]) / 2, hw = Math.max(24, Math.abs(base[0] - p[0]) / 2 + 22), hh = Math.max(24, Math.abs(base[1] - p[1]) / 2 + 8); const mid = project(top(d.P, d.h * 0.45)) || base; hits.push({ kind: 'mech', id: mc.id, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, d: base[3] - 0.5, ax: mid[0], ay: mid[1] }); }
        } else if (d.kind === 'part') {
          const nm = d.id === 'guard' ? `BROOD GUARDS ×${vis.mother.guards}` : d.id === 'heart' ? `BROOD HEART ${vis.mother.heart}` : d.id === 'core' ? `CORE ${vis.mother.core}` : `${BL.COLS[+d.id[2]].toUpperCase()} CLAW`;
          const col = d.id.startsWith('wp') ? SECT_HEX[+d.id[2]] : '#ff7ad6', w0 = d.w;
          plate({ pri: 5, ax: p[0], ay: p[1], text: nm, font: `800 ${small ? 11 : 13}px ${FONT}`, fill: 'rgba(30,6,30,.88)', stroke: col, col: '#fff', bar: w0 ? (w0.hp > 0 ? { k: w0.hp / BL.MOTHER.claw, col: '#ff5ab8', ticks: BL.MOTHER.claw, w: 52, h: 6, sub: w0.plates ? '▣'.repeat(w0.plates) + ' plate' : '' } : { sub: 'broken' }) : null, hit: { kind: 'part', id: d.id, base: p, pad: 40 } });
        }
      }
      if (!CV.on) for (let s2 = 0; s2 < NS; s2++) {
        const P = cityPos(s2), p = project(top(P, 1.9)); if (!p) continue; const hp = vis.cities[s2];
        plate({ pri: 1, ax: p[0], ay: p[1], text: BL.CITY[s2] + (hp === 1 ? ' ◐' : hp === 0 ? ' ✕' : ''), font: `800 ${clamp(p[2] * 0.2, 10, 14)}px ${FONT}`, fill: hp ? 'rgba(10,16,28,.74)' : 'rgba(60,12,12,.8)', stroke: SECT_HEX[Math.floor(s2 / 2)], col: hp ? '#eef4ff' : '#ff9a8a', hh: 20, hit: { kind: 'city', id: s2, base: p } });
      }
      // place: the most important first; each tries its own spot, then steps up, then sideways
      plates.sort((a2, b2) => b2.pri - a2.pri);
      const over = (r) => placed.some(q => r.x0 < q.x1 + 3 && r.x1 > q.x0 - 3 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
      for (const o of plates) {
        const H2 = o.h + (o.bar && o.bar.w ? 10 : 0) + (o.bar && o.bar.sub ? 12 : 0);
        const tries = [[0, 0]]; for (let k = 1; k <= 5; k++) tries.push([0, -k * (H2 + 3)]); for (let k = 1; k <= 3; k++) { tries.push([k * (o.w * 0.55 + 4), -k * 6]); tries.push([-k * (o.w * 0.55 + 4), -k * 6]); } for (let k = 1; k <= 2; k++) tries.push([0, k * (H2 + 3) + 30]);
        let best = null;
        for (const [dx, dy] of tries) { const cx = clamp(o.ax + dx, o.w / 2 + 2, vw - o.w / 2 - 2), y0 = clamp(o.ay - H2 + dy, 2, vh - H2 - 2), r = { x0: cx - o.w / 2, x1: cx + o.w / 2, y0, y1: y0 + H2 }; if (!over(r)) { best = r; break; } }
        if (!best && o.pri <= 1) { o.hidden = true; continue; } // no room: a city name gives way rather than overlap
        if (!best) { const y0 = clamp(o.ay - H2, 2, vh - H2 - 2); best = { x0: o.ax - o.w / 2, x1: o.ax + o.w / 2, y0, y1: y0 + H2 }; }
        placed.push(best); o.r = best;
      }
      for (const o of plates) {
        if (o.hidden) continue;
        const r = o.r, cx = (r.x0 + r.x1) / 2, moved = Math.abs(cx - o.ax) > 6 || Math.abs(r.y1 - o.ay) > 8;
        if (moved) { ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(o.ax, o.ay); ctx.lineTo(clamp(o.ax, r.x0 + 6, r.x1 - 6), r.y1 > o.ay ? r.y0 : r.y1); ctx.stroke(); ctx.strokeStyle = o.stroke; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = o.stroke; ctx.beginPath(); ctx.arc(o.ax, o.ay, 2.5, 0, TAU); ctx.fill(); }
        ctx.font = o.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        rr(r.x0, r.y0, o.w, o.h, o.h / 2); ctx.fillStyle = o.fill; ctx.fill(); ctx.strokeStyle = o.stroke; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = o.col; ctx.fillText(o.text, cx, r.y0 + o.h / 2 + 1);
        if (o.bar && o.bar.w) bar(cx - o.bar.w / 2, r.y0 + o.h + 3, o.bar.w, o.bar.h, o.bar.k, o.bar.col, o.bar.ticks);
        if (o.bar && o.bar.sub) { ctx.font = `700 11px ${FONT}`; ctx.fillStyle = '#d8d0e8'; ctx.fillText(o.bar.sub, cx, r.y0 + o.h + (o.bar.w ? 17 : 8)); }
        if (o.hit) { const pad = o.hit.pad || 0, hw = Math.max(22, o.w / 2, pad), cy = (r.y0 + r.y1) / 2, hh = Math.max(22, (r.y1 - r.y0) / 2); hits.push({ kind: o.hit.kind, id: o.hit.id, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh + pad, d: o.hit.base ? o.hit.base[3] - 1 : 0 }); }
      }
      // ring names on the water, only where no piece or plate is near them
      if (!CV.on && !far) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const lab = ['DEEP', 'TRENCH', 'SHELF', 'SHALLOWS'];
        const busyAt = (x, y) => placed.some(q => x > q.x0 - 30 && x < q.x1 + 30 && y > q.y0 - 12 && y < q.y1 + 12) || drawn.some(d => { const q = project(d.P); const big = d.m && d.m.boss ? 3.2 : 1; return q && Math.abs(q[0] - x) < 46 * big && Math.abs(q[1] - y) < 30 * big + (big > 1 ? 60 : 0); });
        for (let r = 0; r < 4; r++) for (const s2 of [0, 3]) { const [x, z] = polar(angOf(s2, 0) + 0.075, RC[r]); const p = project([x, 0.02, z]); if (!p || busyAt(p[0], p[1])) continue; ctx.font = `700 ${clamp(p[2] * 0.2, 8, 12)}px ${FONT}`; ctx.fillStyle = 'rgba(170,225,255,.5)'; ctx.fillText(lab[r], p[0], p[1]); }
      }
      if (!CV.on && INTENT && !busy()) drawIntents();
      drawBeams(); drawParts(); drawBeat();
      // labels
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], a = (t - l.t0) / l.dur; if (a > 1) { labels.splice(i, 1); continue; }
        const p = project([l.P[0], l.P[1] + a * 0.6, l.P[2]]); if (!p) continue;
        ctx.globalAlpha = a < 0.1 ? a / 0.1 : a > 0.75 ? (1 - a) / 0.25 : 1;
        ctx.font = `900 ${l.big ? (small ? 17 : 24) : (small ? 13 : 15)}px ${FONT}`; ctx.textAlign = 'center'; const hw = ctx.measureText(l.text).width / 2 + 6, L0 = cam.safe.l + hw, R0 = vw - cam.safe.r - hw, lx = L0 < R0 ? clamp(p[0], L0, R0) : vw / 2; p[1] = Math.max(p[1], cam.safe.t + 22); // inside the free area, never under the chips or the rail
        ctx.lineWidth = l.big ? 5 : 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(l.text, lx, p[1]); ctx.fillStyle = l.color; ctx.fillText(l.text, lx, p[1]);
        ctx.globalAlpha = 1;
      }
      // fades: the dive, the flare and the cavern's vignette
      if (CV.on) { const g = ctx.createRadialGradient(vw / 2, vh * 0.45, vh * 0.2, vw / 2, vh / 2, Math.max(vw, vh) * 0.8); const way = vis.raid ? vis.raid.way || 0 : 0; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(20,0,20,${0.45 + way * 0.1})`); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh); }
      transitions();
      const sl = CV.seal != null ? t - CV.seal : 9; if (sl < 0.8) { ctx.fillStyle = `rgba(40,0,20,${(1 - sl / 0.8) * 0.5})`; ctx.fillRect(0, 0, vw, vh); }
      const mp = t - CV.mphase; if (mp >= 0 && mp < 1) { ctx.fillStyle = `rgba(255,120,220,${(1 - mp) * 0.45})`; ctx.fillRect(0, 0, vw, vh); }
    }
    // the plunge into the rift (a spinning vortex that swallows the screen, then thins away in the cavern) and the burst
    // back out (speed lines streaming down as the diver climbs, a flash and a ring as it breaks the surface)
    function transitions() {
      const cx = vw / 2 + cam.shift[0] * vw / 2, cy = vh / 2 - cam.shift[1] * vh / 2, R = Math.hypot(vw, vh) * 0.6;
      const fd = (t - CV.fade) / (CV.fadeDur || 1.1);
      if (fd >= 0 && fd < 1.7) {
        const a = fd < 1 ? Math.pow(fd, 1.3) : Math.max(0, 1 - (fd - 1) / 0.7);
        ctx.save(); ctx.globalAlpha = 1;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, `rgba(230,210,255,${a})`); g.addColorStop(0.15, `rgba(150,80,255,${a * 0.9})`); g.addColorStop(0.6, `rgba(40,10,80,${a * 0.85})`); g.addColorStop(1, `rgba(6,2,16,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) { const base = i / 14 * TAU + t * 3.2; ctx.strokeStyle = i % 2 ? `rgba(120,255,230,${a * 0.5})` : `rgba(200,140,255,${a * 0.6})`; ctx.lineWidth = 3 + (i % 3) * 3; ctx.beginPath(); for (let j = 0; j <= 24; j++) { const u = j / 24, r = R * (1 - u) * (1 - u * 0.1), an = base + u * 4.5 + fd * 2; const x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r * 0.8; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        for (let i = 0; i < 40; i++) { const an = hash2(i, 3) * TAU + t * 0.6, ph = (t * 1.6 + hash2(i, 5)) % 1, r0 = R * (1 - ph), r1 = r0 * 0.82; ctx.strokeStyle = `rgba(255,255,255,${a * 0.35 * ph})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0 * 0.8); ctx.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1 * 0.8); ctx.stroke(); }
        if (fd > 0.8 && fd < 1.25) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(255,250,255,${Math.max(0, 1 - Math.abs(fd - 1.0) / 0.25) * 0.9})`; ctx.fillRect(0, 0, vw, vh); }
        ctx.restore();
      }
      if (CV.on && CV.rising) { const k = clamp((t - CV.rising) / (CV.riseDur || 0.9), 0, 1); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const x = hash2(i, 9) * vw, ph = (t * 2.4 + hash2(i, 8)) % 1, y = ph * vh * 1.2 - vh * 0.1, L = 40 + hash2(i, 7) * 90; ctx.strokeStyle = `rgba(160,255,240,${k * 0.5})`; ctx.lineWidth = 1.5 + hash2(i, 6) * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + L * (0.5 + k)); ctx.stroke(); } ctx.restore(); if (k > 0.7) { ctx.fillStyle = `rgba(220,255,250,${(k - 0.7) / 0.3 * 0.85})`; ctx.fillRect(0, 0, vw, vh); } }
      const bd = (t - (CV.burst || -99)) / (CV.burstDur || 1);
      if (bd >= 0 && bd < 1) { ctx.fillStyle = `rgba(220,255,250,${(1 - bd) * (1 - bd) * 0.85})`; ctx.fillRect(0, 0, vw, vh); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(160,255,240,${(1 - bd) * 0.7})`; for (let i = 0; i < 28; i++) { const an = i / 28 * TAU + hash2(i, 2), r0 = R * (0.1 + bd * 0.9), r1 = r0 + 30 + 60 * (1 - bd); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); ctx.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); ctx.stroke(); } ctx.restore(); }
    }
    function bar(x, y, w, h, k, col, ticks) {
      rr(x - 1, y - 1, w + 2, h + 2, 3); ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(x, y, Math.max(0, w * clamp(k, 0, 1)), h);
      if (ticks && ticks > 1 && ticks <= 10) { ctx.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 1; i < ticks; i++) ctx.fillRect(x + w * i / ticks - 0.5, y, 1, h); }
    }
    function drawBeams() {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i], k = (t - b.t0) / b.dur; if (k > 1) { beams.splice(i, 1); continue; }
        const along = u => [lerp(b.A[0], b.B[0], u), lerp(b.A[1], b.B[1], u) + (b.arc ? Math.sin(u * Math.PI) * b.arc : 0), lerp(b.A[2], b.B[2], u)];
        if (b.blob || b.trail) { const u = clamp(k * 1.25, 0, 1), p = project(along(u)); if (p) { const r = b.blob ? 10 : 6; ctx.drawImage(sprite('b' + b.col, b.col, 0.3), p[0] - r, p[1] - r, r * 2, r * 2); } if (b.trail) { ctx.strokeStyle = 'rgba(255,220,160,.5)'; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j <= 10; j++) { const q = project(along(u * j / 10)); if (q) j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); } continue; }
        const pa = project(b.A), pb = project(b.B); if (!pa || !pb) continue;
        const a = 1 - k; ctx.lineCap = 'round';
        ctx.strokeStyle = b.col; ctx.globalAlpha = a * 0.5; ctx.lineWidth = b.w * 2.4; ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
        ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = b.w * 0.5; ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function drawParts() {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'flash') { ctx.globalAlpha = 1 - k; const r2 = r * (0.7 + k); ctx.drawImage(sprite('f' + (q.col || '#ffe0a0'), q.col || '#ffe0a0', 0.25), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'fire') { ctx.globalAlpha = (1 - k) * 0.9; const r2 = r * (0.8 + k * 1.2); ctx.drawImage(sprite('fi' + (q.col || '#ff8a3a'), q.col || '#ff8a3a', 0.35), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col || '#ffd88a'; ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'smoke' || q.kind === 'steam') { ctx.globalAlpha = (q.kind === 'smoke' ? 0.55 : 0.35) * Math.min(1, k * 6) * (1 - k); const r2 = r * (1 + k * 2.2); ctx.drawImage(sprite(q.kind, q.kind === 'smoke' ? '#2a2830' : '#c8d8e8', 0.4), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'foam') { ctx.globalAlpha = 0.5 * (1 - k); const r2 = r * (1 + k * 1.6); ctx.drawImage(sprite('foam', '#eef6ff', 0.3), p[0] - r2, p[1] - r2 * 0.5, r2 * 2, r2); }
        else if (q.kind === 'drop') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#d8f0ff'; ctx.fillRect(p[0] - 1.4, p[1] - 1.4, 2.8, 2.8); }
        else if (q.kind === 'goo') { ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col || '#7affc4'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.6, r), 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    // intent markers (like Into the Breach): an arrow on the water to where each bug goes next Hive turn, and an icon over
    // the ones that will hurt something (a wall, a city, a mech). Only what the defenders can know (ui.js runs the
    // engine's own move on their view).
    let INTENT = null;
    const ICON = { wall: '💥', city: '🔥', claw: '⚔', spit: '💧', boom: '💣', frozen: '❄', guard: '🛡️' };
    function arrow(a, b, col, dash) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 18) return;
      const ux = dx / L, uy = dy / L, s0 = 10, e0 = 6, A = [a[0] + ux * s0, a[1] + uy * s0], B = [b[0] - ux * e0, b[1] - uy * e0], hd = 11;
      ctx.save(); ctx.lineCap = 'round'; if (dash) ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0] - ux * hd * 0.6, B[1] - uy * hd * 0.6); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(B[0] - ux * hd - uy * hd * 0.6, B[1] - uy * hd + ux * hd * 0.6); ctx.lineTo(B[0] - ux * hd + uy * hd * 0.6, B[1] - uy * hd - ux * hd * 0.6); ctx.closePath();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
    }
    function drawIntents() {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4), small = vw < 520;
      for (const d of drawn) {
        if (d.kind !== 'mon') continue; const it = INTENT.mons[d.id]; if (!it || !it.mark) continue; const k = it.mark;
        const g = project([d.P[0], 0.05, d.P[2]]); if (!g) continue;
        const harm = k.kind === 'wall' || k.kind === 'city', col = harm ? '#ff5a4a' : k.kind === 'claw' || k.kind === 'boom' ? '#ffb03a' : k.kind === 'spit' ? '#9aff5a' : k.escort ? '#ff8ae0' : 'rgba(205,240,255,.92)';
        let to = null;
        if (k.to) { const sl = LAY.slot.has(d.id) ? LAY.slot.get(d.id) : 0; to = slotPos(k.to.s, k.to.r, sl, false); to = [to[0], 0.05, to[2]]; }
        else if (k.wall != null) to = wallMid(k.wall);
        else if (k.city != null) to = cityPos(k.city);
        else if (k.kind === 'spit' && k.mech != null && vis.mechs[k.mech]) to = top(mechPos(vis.mechs[k.mech]), 0.8);
        if (to) { const q = project(to); if (q) arrow(g, q, k.to ? (harm ? '#ff7a5a' : col) : col, k.fly || k.kind === 'spit'); }
        if (k.to && harm) { const tgt = k.wall != null ? wallMid(k.wall) : cityPos(k.city), q = project(tgt), q0 = project(to); if (q && q0) arrow(q0, q, col, true); }
        const ic = ICON[k.kind]; if (!ic) continue;
        const hp = project(top(d.P, d.h + 0.15)); if (!hp) continue;
        const r0 = (small ? 11 : 12) + (harm ? pulse * 1.5 : 0), x = hp[0] - (d.m.boss ? 46 : 22), y = hp[1] - 4;
        ctx.beginPath(); ctx.arc(x, y, r0, 0, TAU); ctx.fillStyle = harm ? 'rgba(90,10,10,.92)' : 'rgba(8,14,26,.9)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
        ctx.font = `${small ? 12 : 13}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(ic, x, y + 1); ctx.textBaseline = 'alphabetic';
      }
    }
    // the watchable beat: a pulsing ring on what was picked, the path marked, a card name tag
    function drawBeat() {
      if (!beat) return; const b = beat, pulse = 0.5 + 0.5 * Math.sin(t * 7);
      const c = project(b.P); if (!c) return;
      ctx.lineWidth = 5; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.ellipse(c[0], c[1], 26 + 6 * pulse, (26 + 6 * pulse) * 0.55, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (b.path && (b.stage === 'aim' || b.stage === 'go')) {
        const k = b.stage === 'aim' ? Math.min(1, (t - b.t0) / 0.5) : 1; ctx.save(); ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; ctx.beginPath();
        const n = b.path.length; for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1); if (u > k + 1e-6) break; const q = project([b.path[i][0], 0.05, b.path[i][2]]); if (!q) continue; i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore();
        const e = project([b.path[n - 1][0], 0.05, b.path[n - 1][2]]); if (e && k >= 1) { ctx.lineWidth = 4; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.ellipse(e[0], e[1], 20, 11, 0, 0, TAU); ctx.stroke(); }
      }
      if (b.text) { ctx.font = `800 14px ${FONT}`; ctx.textAlign = 'center'; const w = ctx.measureText(b.text).width + 18; rr(c[0] - w / 2, c[1] - 58, w, 24, 12); ctx.fillStyle = b.hive ? 'rgba(60,10,60,.9)' : 'rgba(8,20,36,.9)'; ctx.fill(); ctx.strokeStyle = b.color; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(b.text, c[0], c[1] - 45); }
    }

    // ---------- input ----------
    function hit(sx, sy) {
      // of the pieces under the finger, the one whose middle is nearest wins (a small bug at a mech's feet stays pickable);
      // nearer the camera breaks a tie
      let best = null, bs = 1e9; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) { const sc = Math.hypot(sx - (b.ax != null ? b.ax : (b.x0 + b.x1) / 2), sy - (b.ay != null ? b.ay : (b.y0 + b.y1) / 2)) + b.d * 0.5; if (sc < bs) { bs = sc; best = b; } }
      if (best) return best.n > 1 ? { kind: best.kind, id: best.id, n: best.n } : { kind: best.kind, id: best.id };
      if (CV.on) return null;
      const p = pickPlane(sx, sy, 0); if (!p) return null;
      const sp = spaceAt(p[0], p[2]); if (!sp) return null;
      const pw = pickPlane(sx, sy, 0.45), rr0 = pw ? Math.hypot(pw[0], pw[2]) : 0;
      return pw && Math.abs(rr0 - WALL_R) < 0.5 ? { kind: 'space', s: sp.s, r: sp.r, wall: (spaceAt(pw[0], pw[2]) || sp).s } : { kind: 'space', s: sp.s, r: sp.r };
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s = 2 * cam.dist * Math.tan(fovy / 2) / vh, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; }
      const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey };
      if (e.pointerType !== 'mouse' && hooks.inspect) { const d0 = down; d0.lp = setTimeout(() => { if (down === d0 && !d0.moved && !pinch) { d0.long = true; hooks.inspect(hit(sx, sy), sx, sy); } }, 480); }
    });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; clearTimeout(down.lp); }
        if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, CV.on ? 0.05 : 0.3, 1.5); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 70) return; hoverT = now; hooks.hover(hit(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const d = down; down = null; if (d) clearTimeout(d.lp); if (!d || d.moved || d.long) return;
      const [sx, sy] = local(e);
      const h = hit(sx, sy);
      // a tap during someone else's beats finishes the beat; otherwise it's a pick
      if (busy() && !(hooks.canAct && hooks.canAct())) { if (cur) curT = cur.dur; return; }
      hooks.onTap && hooks.onTap(h ? Object.assign(h, { sx, sy }) : { kind: 'none', sx, sy });
    });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(null); });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    const TILTS = [0.42, 0.86, 1.35];
    return {
      cam, setState, busy, resize, sync, is3D: true,
      setIntents: I => { INTENT = I || null; },
      // follow the action: beats pull the camera in close; turning it on goes straight to the hottest spot
      follow: (on, spot) => { if (on == null) return following; following = !!on; cam.user = 0; if (following && vis && !CV.on) { let P = null, k = 0.55; if (spot && spot.mon != null) { const m = monV(spot.mon); if (m) { P = monPos(m); if (m.boss) k = 0.78; } } else if (spot && spot.sector != null) P = spaceCenter(spot.sector, 2); if (P) focus(P, cam.fitDist * k); } else if (!following && !CV.on) home(); return following; },
      skip: all => { if (all) skipAll = true; else if (cur) curT = cur.dur; }, beat: () => beat && beat.stage,
      cavern: () => CV.on,
      zoom: f => zoomTo(cam.ty.dist / f),
      rotate: d => { cam.home = false; cam.user = 1; cam.ty.yaw += d; },
      tilt: () => { cam.home = false; cam.user = 1; const i = TILTS.findIndex(x => x > cam.ty.pitch + 0.05); cam.ty.pitch = TILTS[i < 0 ? 0 : i]; return cam.ty.pitch; },
      overview: () => { cam.user = 0; if (CV.on) cavEnter(false); else home(); },
      focusSpace: (s, r) => { cam.user = 0; focus(spaceCenter(s, r), cam.fitDist * 0.6); },
      focusMech: id => { if (!vis || !vis.mechs[id]) return; cam.user = 0; focus(mechPos(vis.mechs[id]), cam.fitDist * 0.55); },
      hitAt: hit,
      _debug: { vis: () => vis, drawn: () => drawn.map(d => ({ kind: d.kind, id: d.id, P: d.P })), project, freeze: on => { frozen = !!on; }, view: (yaw, pitch, distK, x, z) => { cam.home = false; cam.user = 1e9; Object.assign(cam.ty, { yaw, pitch, dist: cam.fitDist * distK }); if (x != null) { cam.ty.tx = x; cam.ty.tz = z; } }, snap: () => { Object.assign(cam, { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz }); updateCam(0); if (CV.on) renderCavern(); else render3D(); render2D(); }, screenOf: (kind, id) => { const d = drawn.find(x => x.kind === kind && x.id === id); if (!d) return null; const p = project(top(d.P, d.h * 0.5)); return p ? [p[0], p[1]] : null; }, spacePt: (s, r) => { const p = project(spaceCenter(s, r)); return p ? [p[0], p[1]] : null; }, hits: () => hits.slice(), cv: CV, started: () => started.slice(), cur: () => cur && cur.tag, queue: () => queue.length }
    };
  }
  root.BLRender3D = { Renderer, kit: { M, Builder, MODELS, BOSS_MODELS, mechParts, rgb, mix, shade } };
})(typeof window !== 'undefined' ? window : globalThis);
