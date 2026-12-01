/* Last Fleet: the Reach in real 3D (WebGL 1, no libraries).
 * One world you can turn, tilt and zoom: from far away a galaxy of star systems on a glowing Solar Quest-style track
 * of lanes over a spiral of dust and a nebula sky; close up a system with its star and its planets turning on their
 * orbits, each world painted by a shader (rock, ice, jungle, desert, ocean, lava, gas bands) with the Swarm's creep
 * spreading over it, a hive mother's pustules pulsing, bases with their domes and towers, orbital defences, pickets
 * circling, mining rigs; the battle stations (carrier groups) as big detailed ships with their escorts around them.
 * Labels, badges, the relay and the beats' rings sit on a 2D layer on top. Every event plays from the engine's fx queue
 * (the same on every screen): the pick, the target, then the move. Battles open in the arena (arena3d.js).
 * API: LFRender.create(canvas, hooks) -> renderer (null without WebGL); LFKit: the mesh kit for arena3d.js. */
(function (root) {
  'use strict';
  const LF = root.LF, TAU = Math.PI * 2;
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
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, easeOut = k => 1 - Math.pow(1 - k, 3);
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  const FONT = "'Exo 2','Saira',system-ui,sans-serif";

  // flat-shaded triangle builder: 10 floats a vertex (position, normal, colour, material: 0 painted, 1 metal, 2 glowing,
  // plus 4 x anim: 1 legs, 2 jaws, 3 breathe, 4 wings, 5 tail, 6 pulse, 7 bob); the vertex shader moves animated parts
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const nrmOf = m => { const i = M.inv(m); return [i[0], i[4], i[8], 0, i[1], i[5], i[9], 0, i[2], i[6], i[10], 0, 0, 0, 0, 1]; };
    const b = {
      data: d, mat: 0, anim: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat + 4 * b.anim; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      triN(a, bb, c, na, nb, nc, col) { const m = top(), N = nrmOf(m), mt = b.mat + 4 * b.anim; let V = [[M.ap(m, a), norm(M.ap(N, na))], [M.ap(m, bb), norm(M.ap(N, nb))], [M.ap(m, c), norm(M.ap(N, nc))]]; const fn = cross(sub(V[1][0], V[0][0]), sub(V[2][0], V[0][0])), av = [V[0][1][0] + V[1][1][0] + V[2][1][0], V[0][1][1] + V[1][1][1] + V[2][1][1], V[0][1][2] + V[1][1][2] + V[2][1][2]]; if (dot(fn, av) < 0) V = [V[0], V[2], V[1]]; for (const [P, n] of V) d.push(P[0], P[1], P[2], n[0], n[1], n[2], col[0], col[1], col[2], mt); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.12); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.9)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.9)); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, tMax) { seg = seg || 7; const R = rings || 5, TM = tMax || Math.PI, Nn = (t, a) => [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], Pp = (t, a) => { const n = Nn(t, a); return [x + n[0] * r, y + n[1] * r, z + n[2] * r]; };
        const q = (t0, a0, t1, a1) => b.triN(Pp(t0, a0), Pp(t0, a1), Pp(t1, a1), Nn(t0, a0), Nn(t0, a1), Nn(t1, a1), col), q2 = (t0, a0, t1, a1) => b.triN(Pp(t0, a0), Pp(t1, a1), Pp(t1, a0), Nn(t0, a0), Nn(t1, a1), Nn(t1, a0), col);
        for (let i = 0; i < R; i++) { const t0 = i / R * TM, t1 = (i + 1) / R * TM; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i > 0) q(t0, a0, t1, a1); if (i < R - 1 || TM < Math.PI) q2(t0, a0, t1, a1); } } },
      dome(x, y, z, sx, sy, sz, col, seg, rings) { b.push(M.mul(M.T(x, y, z), M.S(sx, sy, sz))); b.ball(0, 0, 0, 1, col, seg || 10, rings || 4, Math.PI / 2); b.pop(); },
      egg(x, y, z, sx, sy, sz, col, seg, rings) { b.push(M.mul(M.T(x, y, z), M.S(sx, sy, sz))); b.ball(0, 0, 0, 1, col, seg, rings); b.pop(); },
      seg(a, c, r0, r1, col, n) { const dv = sub(c, a), L = Math.hypot(dv[0], dv[1], dv[2]) || 1e-6, yaw = Math.atan2(dv[0], dv[2]), pitch = Math.atan2(Math.hypot(dv[0], dv[2]), dv[1]); n = n || 6; b.push(M.mul(M.T(a[0], a[1], a[2]), M.mul(M.Ry(yaw), M.Rx(pitch)))); for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, N0 = [Math.cos(a0), 0, Math.sin(a0)], N1 = [Math.cos(a1), 0, Math.sin(a1)], p0 = [N0[0] * r0, 0, N0[2] * r0], p1 = [N1[0] * r0, 0, N1[2] * r0], q0 = [N0[0] * r1, L, N0[2] * r1], q1 = [N1[0] * r1, L, N1[2] * r1]; b.triN(p1, p0, q0, N1, N0, N0, col); b.triN(p1, q0, q1, N1, N0, N1, col); if (r1 > 0.004) b.tri([0, L, 0], q1, q0, shade(col, 1.05)); } b.pop(); },
      horn(a, dir, len, r, bend, side, col, n) { let P = a.slice(), D = norm(dir); const k = n || 4, ax = norm(cross(D, side || [0, 1, 0])); for (let i = 0; i < k; i++) { const r0 = r * (1 - i / k), r1 = r * (1 - (i + 1) / k); const Q = [P[0] + D[0] * len / k, P[1] + D[1] * len / k, P[2] + D[2] * len / k]; b.seg(P, Q, Math.max(0.003, r0), Math.max(0.002, r1 * 0.9), col, 5); P = Q; const c = Math.cos(bend / k), s2 = Math.sin(bend / k), cr = cross(ax, D); D = norm([D[0] * c + cr[0] * s2, D[1] * c + cr[1] * s2, D[2] * c + cr[2] * s2]); } return P; },
      // a hull lofted along z through chamfered sections { z, w, h, y }: ships' bodies
      loft(secs, col, ctop, cbot) {
        const ring = s => { const w = s.w / 2, h = s.h / 2, c = Math.min(w, h) * (s.c == null ? 0.45 : s.c), y = s.y || 0; return [[-w + c, y + h], [w - c, y + h], [w, y + h - c], [w, y - h + c], [w - c, y - h], [-w + c, y - h], [-w, y - h + c], [-w, y + h - c]].map(([x, yy]) => [x + (s.x || 0), yy, s.z]); };
        const R = secs.map(ring);
        for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 8; k++) { const k1 = (k + 1) % 8, a = R[i][k], bq = R[i][k1], c = R[i + 1][k1], dd = R[i + 1][k]; const cc = k === 0 ? (ctop || shade(col, 1.15)) : k === 4 ? (cbot || shade(col, 0.55)) : k === 2 || k === 6 ? shade(col, 0.85) : col; b.quad(a, dd, c, bq, cc); }
        const capA = R[0], capB = R[R.length - 1]; for (let k = 1; k < 7; k++) { b.tri(capA[0], capA[k + 1], capA[k], shade(col, 0.7)); b.tri(capB[0], capB[k], capB[k + 1], shade(col, 0.95)); }
      },
      spike(base, tip, w, col) { const [x, y, z] = base; b.tri([x - w, y, z], [x + w, y, z], tip, col); b.tri([x + w, y, z], [x, y, z + w], tip, shade(col, 0.85)); b.tri([x, y, z + w], [x - w, y, z], tip, shade(col, 0.7)); b.tri([x, y, z - w], [x + w, y, z], tip, shade(col, 0.95)); b.tri([x - w, y, z], [x, y, z - w], tip, shade(col, 0.8)); }
    };
    return b;
  }

  // ---------- colours ----------
  const C = { hull: rgb(146, 154, 170), hull2: rgb(112, 120, 136), dark: rgb(40, 46, 58), deck: rgb(56, 62, 74), glass: rgb(150, 230, 255), engine: rgb(120, 220, 255), warm: rgb(255, 196, 120), red: rgb(255, 80, 70), gold: rgb(255, 210, 110), chit: rgb(60, 36, 72), chit2: rgb(104, 58, 120), bone: rgb(220, 206, 186), eye: rgb(150, 255, 120), flesh: rgb(130, 50, 110), vein: rgb(255, 70, 200) };

  // ---------- ship models (+z is the bow) ----------
  function engines(b, xs, y, z, r, len) { const sm = b.mat; for (const x of xs) { b.mat = 1; b.push(M.mul(M.T(x, y, z), M.Rx(-Math.PI / 2))); b.cyl(0, 0, 0, r, len, 10, C.dark, r * 1.15); b.pop(); b.mat = 2; b.push(M.mul(M.T(x, y, z - len - 0.005), M.Rx(-Math.PI / 2))); b.cyl(0, 0, 0, r * 0.82, 0.01, 10, C.engine, r * 0.82, C.engine); b.pop(); } b.mat = sm; }
  function turret(b, x, y, z, s, col) { const sm = b.mat; b.mat = 1; b.cyl(x, y, z, s * 0.5, s * 0.25, 8, shade(col, 0.8)); b.box(x, y + s * 0.38, z, s * 0.7, s * 0.3, s * 0.8, col); b.seg([x - s * 0.15, y + s * 0.4, z + s * 0.3], [x - s * 0.15, y + s * 0.42, z + s * 1.3], s * 0.07, s * 0.06, C.dark, 5); b.seg([x + s * 0.15, y + s * 0.4, z + s * 0.3], [x + s * 0.15, y + s * 0.42, z + s * 1.3], s * 0.07, s * 0.06, C.dark, 5); b.mat = sm; }
  // the battle station: a carrier group's flagship. Long armoured hull, a flight deck with runway lights, hangar mouths,
  // an island bridge, gun turrets, sensor masts and a bank of engines; its house colour on the bow and the fins
  function stationModel(col) {
    const b = Builder(), H = C.hull, tr = hex(col);
    b.mat = 1;
    b.loft([{ z: -1.05, w: 0.5, h: 0.3 }, { z: -0.8, w: 0.66, h: 0.38 }, { z: 0.45, w: 0.66, h: 0.36 }, { z: 0.82, w: 0.48, h: 0.28, y: -0.02 }, { z: 1.08, w: 0.2, h: 0.12, y: -0.04, c: 0.3 }], H, shade(H, 1.18), C.dark);
    // flight deck on top, a little wider than the hull
    b.mat = 0; b.box(0, 0.2, -0.05, 0.76, 0.035, 1.55, C.deck, C.deck);
    b.mat = 2; for (let i = 0; i < 9; i++) { const z = -0.75 + i * 0.17; b.box(-0.33, 0.222, z, 0.025, 0.01, 0.05, C.warm); b.box(0.33, 0.222, z, 0.025, 0.01, 0.05, C.warm); }
    b.box(0, 0.221, 0.55, 0.36, 0.006, 0.02, C.engine); b.box(0, 0.221, -0.6, 0.36, 0.006, 0.02, C.engine);
    b.mat = 0; b.box(0, 0.222, 0.7, 0.5, 0.008, 0.06, tr); b.box(0, 0.222, -0.68, 0.5, 0.008, 0.04, tr);
    // house colour bands down the flanks and on the bow
    b.box(-0.336, 0.06, 0.0, 0.02, 0.13, 1.1, tr); b.box(0.336, 0.06, 0.0, 0.02, 0.13, 1.1, tr); b.box(0, 0.2215, 0.05, 0.08, 0.006, 1.0, tr);
    b.mat = 2; b.box(-0.348, -0.005, 0.0, 0.008, 0.018, 1.05, shade(tr, 1.25)); b.box(0.348, -0.005, 0.0, 0.008, 0.018, 1.05, shade(tr, 1.25)); b.box(0.27, 0.552, -0.42, 0.135, 0.02, 0.225, tr); b.mat = 0;
    b.loft([{ z: 0.8, w: 0.5, h: 0.06, y: 0.1 }, { z: 1.0, w: 0.26, h: 0.05, y: 0.06 }], tr, shade(tr, 1.2));
    // hangar mouths with light inside
    for (const sd of [-1, 1]) { b.mat = 0; b.box(sd * 0.335, -0.02, 0.25, 0.02, 0.14, 0.42, rgb(18, 22, 30)); b.mat = 2; b.box(sd * 0.33, -0.07, 0.25, 0.012, 0.02, 0.36, C.warm); }
    // the island bridge
    b.mat = 1; b.box(0.27, 0.34, -0.38, 0.16, 0.24, 0.36, C.hull2, shade(C.hull2, 1.2)); b.box(0.27, 0.5, -0.42, 0.13, 0.09, 0.22, H);
    b.mat = 2; b.box(0.27, 0.42, -0.2, 0.15, 0.03, 0.01, C.glass); b.box(0.191, 0.42, -0.38, 0.01, 0.03, 0.3, C.glass); b.box(0.27, 0.51, -0.305, 0.12, 0.025, 0.01, C.glass);
    b.mat = 1; b.seg([0.27, 0.54, -0.45], [0.27, 0.78, -0.47], 0.008, 0.004, C.hull2, 4); b.seg([0.29, 0.54, -0.5], [0.33, 0.7, -0.56], 0.006, 0.003, C.hull2, 4);
    b.mat = 2; b.ball(0.27, 0.79, -0.47, 0.014, C.red, 5, 3);
    b.mat = 1; b.dome(0.25, 0.55, -0.36, 0.05, 0.035, 0.05, rgb(190, 200, 214), 8, 3);
    // turrets on sponsons, keel and stern details
    for (const [x, z] of [[-0.3, 0.55], [-0.3, -0.25], [0.3, 0.55]]) turret(b, x, 0.22, z, 0.12, C.hull2);
    b.mat = 1; b.box(0, -0.22, 0.1, 0.24, 0.06, 1.2, C.hull2); for (const sd of [-1, 1]) b.box(sd * 0.38, -0.08, -0.5, 0.1, 0.06, 0.5, C.hull2);
    b.mat = 0; for (const sd of [-1, 1]) { b.push(M.mul(M.T(sd * 0.42, -0.06, -0.86), M.Rz(sd * -0.5))); b.box(0, 0, 0, 0.18, 0.025, 0.28, tr); b.pop(); }
    engines(b, [-0.18, 0, 0.18], 0.02, -1.05, 0.075, 0.1); engines(b, [-0.3, 0.3], -0.08, -0.98, 0.05, 0.08);
    return b.data;
  }
  function escortModel(k, col) {
    const b = Builder(), tr = hex(col), H = C.hull; b.mat = 1;
    if (k === 'gun') { b.loft([{ z: -0.3, w: 0.16, h: 0.1 }, { z: 0.05, w: 0.18, h: 0.1 }, { z: 0.34, w: 0.04, h: 0.04 }], H); b.mat = 0; b.tri([-0.08, 0, -0.25], [-0.32, -0.02, -0.3], [-0.08, 0, 0.1], tr); b.tri([0.08, 0, 0.1], [0.32, -0.02, -0.3], [0.08, 0, -0.25], tr); b.mat = 2; b.box(0, 0.055, 0.05, 0.05, 0.02, 0.08, C.glass); engines(b, [0], 0, -0.3, 0.045, 0.05); }
    else if (k === 'des') { b.loft([{ z: -0.42, w: 0.16, h: 0.12 }, { z: 0.2, w: 0.18, h: 0.12 }, { z: 0.46, w: 0.05, h: 0.05 }], H); turret(b, 0, 0.06, 0.15, 0.08, C.hull2); turret(b, 0, 0.06, -0.08, 0.07, C.hull2); b.box(0, 0.11, -0.2, 0.08, 0.08, 0.1, C.hull2); b.mat = 0; b.box(-0.092, 0, 0, 0.01, 0.03, 0.5, tr); b.box(0.092, 0, 0, 0.01, 0.03, 0.5, tr); b.mat = 2; b.box(0, 0.152, -0.15, 0.06, 0.015, 0.01, C.glass); engines(b, [-0.05, 0.05], 0, -0.42, 0.04, 0.05); }
    else if (k === 'car') { b.loft([{ z: -0.36, w: 0.26, h: 0.09 }, { z: 0.36, w: 0.26, h: 0.09 }, { z: 0.44, w: 0.14, h: 0.06 }], H); b.mat = 0; b.box(0, 0.05, 0, 0.3, 0.012, 0.74, C.deck, C.deck); b.box(0, 0.057, 0.3, 0.2, 0.004, 0.05, tr); b.mat = 1; b.box(0.11, 0.1, -0.12, 0.05, 0.09, 0.14, C.hull2); b.mat = 2; b.box(0.11, 0.12, -0.05, 0.045, 0.015, 0.006, C.glass); engines(b, [-0.07, 0.07], 0, -0.36, 0.035, 0.05); }
    else if (k === 'trp') { b.loft([{ z: -0.26, w: 0.2, h: 0.16 }, { z: 0.16, w: 0.22, h: 0.18 }, { z: 0.3, w: 0.12, h: 0.1 }], rgb(126, 134, 120)); b.mat = 0; b.box(0, 0.095, 0, 0.16, 0.012, 0.3, tr); b.mat = 2; b.box(0, 0.06, 0.29, 0.07, 0.03, 0.01, C.glass); b.box(-0.112, -0.03, 0, 0.006, 0.02, 0.2, C.warm); b.box(0.112, -0.03, 0, 0.006, 0.02, 0.2, C.warm); engines(b, [-0.06, 0.06], 0, -0.26, 0.04, 0.04); }
    else if (k === 'min') { b.box(0, 0, 0, 0.18, 0.12, 0.26, rgb(196, 160, 70)); b.mat = 0; b.box(0, 0.065, 0, 0.12, 0.01, 0.16, tr); b.mat = 1; for (const sd of [-1, 1]) { b.seg([sd * 0.09, 0, 0.1], [sd * 0.17, -0.06, 0.24], 0.018, 0.014, C.hull2, 5); } b.push(M.mul(M.T(0, 0, 0.13), M.Rx(Math.PI / 2))); b.cyl(0, 0, 0, 0.05, 0.12, 8, C.hull2, 0.0); b.pop(); b.mat = 2; b.box(0, 0.03, 0.131, 0.06, 0.02, 0.005, C.warm); engines(b, [0], 0, -0.13, 0.04, 0.04); }
    else if (k === 'frt') { b.box(0, 0, 0, 0.05, 0.05, 0.6, H); const cc = [rgb(190, 90, 60), rgb(70, 130, 170), rgb(200, 170, 70), rgb(110, 150, 90)]; for (let i = 0; i < 4; i++) { b.mat = 0; b.box(0, 0.06, -0.2 + i * 0.13, 0.14, 0.09, 0.11, cc[i]); b.box(0, -0.06, -0.2 + i * 0.13, 0.14, 0.09, 0.11, cc[(i + 2) % 4]); } b.mat = 1; b.box(0, 0.02, 0.32, 0.1, 0.08, 0.08, H); b.mat = 0; b.box(0, 0.065, 0.32, 0.1, 0.01, 0.08, tr); b.mat = 2; b.box(0, 0.03, 0.361, 0.06, 0.02, 0.004, C.glass); engines(b, [0], 0, -0.3, 0.04, 0.04); }
    else if (k === 'sct') { b.loft([{ z: -0.2, w: 0.08, h: 0.06 }, { z: 0.05, w: 0.1, h: 0.07 }, { z: 0.3, w: 0.02, h: 0.02 }], H); b.mat = 0; b.tri([-0.04, 0, -0.15], [-0.18, 0, -0.22], [-0.04, 0, 0.05], tr); b.tri([0.04, 0, 0.05], [0.18, 0, -0.22], [0.04, 0, -0.15], tr); b.mat = 1; b.seg([0, 0.03, 0.0], [0, 0.16, -0.1], 0.004, 0.002, C.hull2, 4); b.mat = 2; b.ball(0, 0.165, -0.1, 0.012, C.glass, 5, 3); engines(b, [0], 0, -0.2, 0.03, 0.03); }
    else if (k === 'pik') { b.cyl(0, -0.03, 0, 0.16, 0.06, 12, H, 0.16, shade(H, 1.15)); b.mat = 0; b.cyl(0, 0.031, 0, 0.1, 0.01, 12, tr, 0.1, tr); turret(b, 0, 0.04, 0, 0.08, C.hull2); b.mat = 2; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(Math.cos(a) * 0.162, 0, Math.sin(a) * 0.162, 0.02, 0.02, 0.02, C.red); } }
    return b.data;
  }
  // a base on a world's surface (local y up): a dome, towers, a pad, an antenna with a beacon, lit windows
  function baseModel(col) {
    const b = Builder(), tr = hex(col);
    b.mat = 1; b.cyl(0, -0.05, 0, 0.5, 0.08, 14, C.hull2, 0.48);
    b.mat = 0; b.dome(0, 0.03, 0, 0.26, 0.2, 0.26, mix(tr, rgb(220, 230, 240), 0.45), 12, 5);
    b.mat = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(Math.cos(a) * 0.255, 0.07, Math.sin(a) * 0.255, 0.05, 0.025, 0.05, C.warm); }
    b.mat = 1; b.box(0.3, 0.16, -0.12, 0.12, 0.3, 0.12, C.hull, shade(C.hull, 1.2)); b.box(-0.28, 0.11, 0.18, 0.12, 0.2, 0.12, C.hull);
    b.mat = 0; b.box(0.3, 0.33, -0.12, 0.13, 0.04, 0.13, tr); b.box(-0.28, 0.22, 0.18, 0.13, 0.03, 0.13, tr);
    b.mat = 2; b.box(0.3, 0.2, -0.059, 0.08, 0.04, 0.005, C.glass); b.box(-0.28, 0.13, 0.241, 0.08, 0.03, 0.005, C.glass);
    b.mat = 1; b.seg([-0.12, 0.2, -0.28], [-0.12, 0.62, -0.28], 0.012, 0.006, C.hull2, 4); b.mat = 2; b.ball(-0.12, 0.63, -0.28, 0.025, C.red, 5, 3);
    b.mat = 0; b.cyl(0.05, 0.03, 0.34, 0.14, 0.015, 10, C.dark, 0.14); b.mat = 2; b.cyl(0.05, 0.046, 0.34, 0.1, 0.004, 10, C.gold, 0.1, false);
    return b.data;
  }
  function rigModel() { const b = Builder(); b.mat = 1; b.box(0, 0.08, 0, 0.08, 0.16, 0.08, rgb(200, 160, 70)); b.seg([0, 0.16, 0], [0, 0.34, 0], 0.012, 0.008, C.hull2, 4); b.seg([0, 0.3, 0], [0.12, 0.2, 0], 0.01, 0.008, C.hull2, 4); b.mat = 2; b.ball(0, 0.35, 0, 0.018, C.warm, 5, 3); b.box(0, 0.1, 0.041, 0.05, 0.02, 0.004, C.warm); return b.data; }
  function campModel(col) { const b = Builder(), tr = hex(col); for (const [x, z] of [[0, 0], [0.13, 0.07], [-0.11, 0.08]]) { b.mat = 0; b.push(M.T(x, 0, z)); b.tri([-0.05, 0, -0.06], [0.05, 0, -0.06], [0, 0.08, -0.06], mix(tr, rgb(90, 100, 80), 0.5)); b.quad([-0.05, 0, -0.06], [0, 0.08, -0.06], [0, 0.08, 0.06], [-0.05, 0, 0.06], mix(tr, rgb(90, 100, 80), 0.4)); b.quad([0, 0.08, -0.06], [0.05, 0, -0.06], [0.05, 0, 0.06], [0, 0.08, 0.06], mix(tr, rgb(90, 100, 80), 0.6)); b.pop(); } b.mat = 1; b.seg([0.02, 0, -0.12], [0.02, 0.2, -0.12], 0.006, 0.004, C.hull2, 4); b.mat = 0; b.box(0.06, 0.17, -0.12, 0.08, 0.05, 0.005, hex(col)); return b.data; }
  function platformModel() { const b = Builder(); b.mat = 1; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, a1 = (i + 1) / 12 * TAU; b.push(M.mul(M.T(Math.cos((a + a1) / 2) * 0.3, 0, Math.sin((a + a1) / 2) * 0.3), M.Ry(-(a + a1) / 2))); b.box(0, 0, 0, 0.05, 0.05, 0.17, C.hull); b.pop(); } b.cyl(0, -0.06, 0, 0.1, 0.12, 8, C.hull2); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.seg([0, 0, 0], [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], 0.015, 0.015, C.hull2, 4); turret(b, Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3, 0.08, C.hull2); } b.mat = 2; b.cyl(0, 0.065, 0, 0.05, 0.01, 8, C.engine, 0.05); return b.data; }
  function gunPodModel() { const b = Builder(); b.mat = 1; b.egg(0, 0, 0, 0.07, 0.05, 0.07, C.hull2, 8, 4); turret(b, 0, 0.03, 0, 0.07, C.hull); b.mat = 2; b.box(0, -0.04, 0, 0.03, 0.01, 0.03, C.red); return b.data; }
  // an ore crate: a bronze box with glowing gold bands (the lift beat carries these from a world up to the station)
  function crateModel() { const b = Builder(); b.mat = 1; b.box(0, 0, 0, 0.13, 0.1, 0.13, rgb(196, 132, 48)); b.mat = 2; b.box(0, 0.052, 0, 0.14, 0.012, 0.035, C.gold); b.box(0, 0.052, 0, 0.035, 0.012, 0.14, C.gold); b.box(0, 0, 0.066, 0.14, 0.02, 0.004, C.gold); return b.data; }
  function siloModel() { const b = Builder(); b.mat = 1; for (const [x, z] of [[0, 0], [0.07, 0.03], [-0.05, 0.06]]) { b.cyl(x, 0, z, 0.035, 0.12, 8, C.hull); b.mat = 0; b.cyl(x, 0.12, z, 0.036, 0.03, 8, C.red, 0); b.mat = 1; } return b.data; }
  function hiveModel() { const b = Builder(); b.mat = 0; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + hash2(i, 3), r = 0.08 + hash2(i, 7) * 0.12, h = 0.18 + hash2(i, 9) * 0.3; b.spike([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 1.6, h, Math.sin(a) * r * 1.6], 0.05, mix(C.chit, C.flesh, hash2(i, 1))); } b.anim = 6; b.mat = 2; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.ball(Math.cos(a) * 0.09, 0.05, Math.sin(a) * 0.09, 0.05, C.vein, 7, 4); } b.ball(0, 0.12, 0, 0.08, rgb(255, 120, 230), 8, 5); b.anim = 0; return b.data; }
  // a trade port: a turning ring station with spokes and docking arms
  function portModel() { const b = Builder(); b.mat = 1; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, a1 = (i + 1) / 16 * TAU; b.push(M.mul(M.T(Math.cos((a + a1) / 2) * 0.5, 0, Math.sin((a + a1) / 2) * 0.5), M.Ry(-(a + a1) / 2))); b.box(0, 0, 0, 0.12, 0.1, 0.2, i % 4 ? C.hull : C.hull2); b.pop(); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.seg([0, 0, 0], [Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48], 0.025, 0.025, C.hull2, 5); } b.cyl(0, -0.15, 0, 0.12, 0.3, 10, C.hull); b.mat = 2; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(Math.cos(a) * 0.561, 0, Math.sin(a) * 0.561, 0.02, 0.03, 0.06, i % 2 ? C.warm : C.glass); } b.cyl(0, 0.15, 0, 0.06, 0.02, 8, C.gold, 0.06); return b.data; }
  // Meridian Yards: a spire with three dock rings, cranes and a hull half-built in the slip
  function coreModel() {
    const b = Builder(); b.mat = 1; b.cyl(0, -0.9, 0, 0.16, 1.8, 10, C.hull, 0.1); b.cyl(0, 0.9, 0, 0.1, 0.3, 10, C.hull2, 0.0);
    for (const [y, r] of [[-0.4, 0.9], [0.1, 1.15], [0.55, 0.75]]) { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, a1 = (i + 1) / 20 * TAU; b.push(M.mul(M.T(Math.cos((a + a1) / 2) * r, y, Math.sin((a + a1) / 2) * r), M.Ry(-(a + a1) / 2))); b.box(0, 0, 0, 0.1, 0.08, r * 0.33, i % 5 ? C.hull : C.hull2); b.pop(); } for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + y; b.seg([0, y, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.03, 0.03, C.hull2, 5); } }
    b.mat = 2; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; b.box(Math.cos(a) * 1.21, 0.1, Math.sin(a) * 1.21, 0.02, 0.03, 0.08, i % 3 ? C.warm : C.glass); }
    b.ball(0, 1.22, 0, 0.05, C.red, 6, 4);
    // the slip: a half-built hull in its cradle with a crane
    b.mat = 1; b.push(M.mul(M.T(1.6, -0.1, 0), M.Ry(0.2))); for (let i = 0; i < 7; i++) b.box(0, 0, -0.6 + i * 0.2, 0.42, 0.04, 0.03, C.hull2); b.box(-0.2, 0, 0, 0.03, 0.04, 1.3, C.hull2); b.box(0.2, 0, 0, 0.03, 0.04, 1.3, C.hull2);
    b.loft([{ z: -0.4, w: 0.26, h: 0.18 }, { z: 0.3, w: 0.26, h: 0.18 }, { z: 0.5, w: 0.1, h: 0.08 }], C.hull); b.seg([0.3, 0, 0], [0.3, 0.5, 0], 0.02, 0.02, C.gold, 4); b.seg([0.3, 0.5, 0], [0, 0.5, 0.2], 0.015, 0.015, C.gold, 4); b.pop();
    return b.data;
  }
  const sphereData = (seg, rings) => { const b = Builder(); b.ball(0, 0, 0, 1, [1, 1, 1], seg, rings); return b.data; };
  function ringModel(r0, r1, n) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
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
  // objects are lit by their system's star (a point light), a cool fill from the camera side and a dim ambient
  const FS_O = PREC + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    uniform vec3 uLP; uniform vec3 uLC; uniform vec3 uEye; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow; uniform vec3 uHit; uniform vec3 uRim; uniform vec3 uAmb; uniform float uDirL; uniform vec4 uFog;
    vec3 fogged(vec3 c){ if (uFog.a <= 0.0) return c; float d = length(uEye - vW); return mix(c, uFog.rgb, 1.0 - exp(-d * uFog.a)); }
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(fogged(vC * uTint.rgb), uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(uEye - vW);
      vec3 L = uDirL > 0.5 ? normalize(uLP) : normalize(uLP - vW);
      if (vT > 1.5) { float f = max(dot(n, v), 0.0); vec3 gc = vC * (0.75 + 0.5 * f) * (1.0 + uGlow) + vC * pow(f, 4.0) * 0.4; gl_FragColor = vec4(fogged(gc * mix(vec3(1.0), uTint.rgb, 0.5)), uTint.a); return; }
      float d = max(dot(n, L), 0.0); float fill = max(dot(n, v), 0.0) * 0.22 + 0.08 * (0.5 + 0.5 * n.y);
      vec3 col = vC * (uAmb + uLC * d + vec3(0.42, 0.5, 0.7) * fill);
      float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6); col += uRim * rim;
      vec3 h = normalize(L + v); float sp = pow(max(dot(n, h), 0.0), vT > 0.5 ? 36.0 : 14.0) * (vT > 0.5 ? 0.85 : 0.18); col += uLC * sp * d;
      col *= uTint.rgb; col += uHit;
      gl_FragColor = vec4(fogged(col), uTint.a); }`;
  // the planets: a procedural world per kind, the Swarm's creep and a hive's pustules, an atmosphere at the rim
  const VS_PL = `attribute vec3 aP; attribute vec3 aN; uniform mat4 uVP; uniform mat4 uM; varying vec3 vL; varying vec3 vW; varying vec3 vN;
    void main(){ vL = aP; vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = normalize((uM * vec4(aN, 0.0)).xyz); gl_Position = uVP * w; }`;
  const FS_PL = PREC + `varying vec3 vL; varying vec3 vW; varying vec3 vN;
    uniform vec3 uLP; uniform vec3 uLC; uniform vec3 uEye; uniform float uTime; uniform float uKind; uniform float uSeed; uniform float uInf; uniform float uHive; uniform float uKnown; uniform vec3 uAtm; uniform float uHit; uniform float uSpin;
    float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1.0,0.0,0.0)), f.x), mix(h3(i + vec3(0.0,1.0,0.0)), h3(i + vec3(1.0,1.0,0.0)), f.x), f.y), mix(mix(h3(i + vec3(0.0,0.0,1.0)), h3(i + vec3(1.0,0.0,1.0)), f.x), mix(h3(i + vec3(0.0,1.0,1.0)), h3(i + vec3(1.0,1.0,1.0)), f.x), f.y), f.z); }
    float fbm(vec3 p){ return n3(p) * 0.5 + n3(p * 2.03 + 1.7) * 0.27 + n3(p * 4.11 + 3.1) * 0.15 + n3(p * 8.3 + 5.3) * 0.08; }
    void main(){
      float cs = cos(uSpin), sn = sin(uSpin); vec3 q = normalize(vL); vec3 r = vec3(q.x * cs - q.z * sn, q.y, q.x * sn + q.z * cs);
      vec3 p = r * 2.3 + vec3(uSeed, uSeed * 1.7, uSeed * 0.6);
      float e = fbm(p); vec3 col; float spec = 0.0; vec3 emit = vec3(0.0); float cloud = 0.0;
      if (uKind < 0.5) { col = mix(vec3(0.30, 0.27, 0.25), vec3(0.64, 0.58, 0.5), smoothstep(0.32, 0.68, e)); float cr = n3(p * 5.0); col *= 0.78 + 0.32 * smoothstep(0.5, 0.72, cr); col = mix(col, vec3(0.48, 0.36, 0.28), smoothstep(0.55, 0.75, n3(p * 1.3)) * 0.5); }
      else if (uKind < 1.5) { col = mix(vec3(0.55, 0.7, 0.84), vec3(0.94, 0.97, 1.0), smoothstep(0.38, 0.62, e)); float c = abs(n3(p * 4.0) - 0.5); col = mix(col, vec3(0.28, 0.5, 0.74), smoothstep(0.035, 0.0, c) * 0.7); spec = 0.5; }
      else if (uKind < 2.5) { float land = smoothstep(0.47, 0.51, e); vec3 green = mix(vec3(0.1, 0.36, 0.12), vec3(0.32, 0.48, 0.16), n3(p * 3.0)); col = mix(vec3(0.04, 0.17, 0.34), green, land); spec = (1.0 - land) * 0.7; cloud = 0.6; }
      else if (uKind < 3.5) { float b = sin(r.y * 7.0 + e * 5.0); col = mix(vec3(0.74, 0.48, 0.24), vec3(0.94, 0.76, 0.46), 0.5 + 0.5 * b); col *= 0.82 + 0.3 * e; col = mix(col, vec3(0.55, 0.3, 0.18), smoothstep(0.62, 0.8, n3(p * 2.0)) * 0.6); }
      else if (uKind < 4.5) { float land = smoothstep(0.63, 0.67, e); col = mix(mix(vec3(0.03, 0.14, 0.36), vec3(0.05, 0.3, 0.5), smoothstep(0.5, 0.63, e)), vec3(0.62, 0.6, 0.4), land); spec = (1.0 - land) * 0.9; cloud = 0.8; }
      else if (uKind < 5.5) { col = vec3(0.13, 0.08, 0.07) * (0.7 + 0.7 * e); float c = smoothstep(0.07, 0.0, abs(n3(p * 3.2) - 0.5)) + smoothstep(0.04, 0.0, abs(n3(p * 7.0) - 0.5)) * 0.6; emit = vec3(1.0, 0.36, 0.05) * c * (0.75 + 0.25 * sin(uTime * 2.0 + e * 9.0)); }
      else { float b = sin(r.y * 15.0 + fbm(p * 0.8 + vec3(0.0, uTime * 0.03, 0.0)) * 6.0); col = mix(vec3(0.7, 0.52, 0.36), vec3(0.92, 0.84, 0.68), 0.5 + 0.5 * b); col = mix(col, vec3(0.62, 0.34, 0.24), smoothstep(0.62, 0.8, n3(p * 1.4 + vec3(uTime * 0.02))) * 0.55); }
      if (cloud > 0.0) { float cl = smoothstep(0.55, 0.75, fbm(p * 1.3 + vec3(uTime * 0.015, 0.0, 0.0))); col = mix(col, vec3(0.96, 0.97, 1.0), cl * cloud); spec *= 1.0 - cl; }
      // the Swarm's creep: dark purple growth spreading as the infestation rises, with glowing veins
      if (uInf > 0.0) { float cr = fbm(p * 1.6 + 7.3); float th = 0.92 - uInf * 0.62; float m = smoothstep(th, th + 0.05, cr); col = mix(col, vec3(0.2, 0.04, 0.18), m * 0.92); spec *= 1.0 - m;
        float vein = smoothstep(0.03, 0.0, abs(n3(p * 6.0) - 0.5)) * m; emit += vec3(0.95, 0.15, 0.7) * vein * (0.55 + 0.45 * sin(uTime * 3.0 + cr * 22.0));
        float nest = smoothstep(0.8, 0.86, n3(p * 4.2 + 2.0)) * m; emit += vec3(1.0, 0.4, 0.9) * nest * (0.9 + 0.6 * sin(uTime * 5.0 + p.y * 9.0)) * (0.8 + uInf); col = mix(col, vec3(0.5, 0.08, 0.4), nest); }
      if (uHive > 0.0) { float s = smoothstep(0.74, 0.8, n3(p * 3.4 + 11.0)); emit += vec3(1.0, 0.3, 0.85) * s * (0.6 + 0.4 * sin(uTime * 4.0 + p.x * 3.0)) * 1.4; col = mix(col, vec3(0.35, 0.05, 0.3), s); }
      vec3 n = normalize(vN), v = normalize(uEye - vW), L = normalize(uLP - vW);
      float d = max(dot(n, L), 0.0), term = smoothstep(-0.12, 0.25, dot(n, L));
      vec3 c2 = col * (vec3(0.11, 0.12, 0.17) + uLC * d * 1.12) + uLC * spec * pow(max(dot(n, normalize(L + v)), 0.0), 40.0) * 0.6 * d;
      // night side: city lights would go here; the Swarm's glow stays lit
      c2 += emit * (0.55 + 0.45 * (1.0 - term));
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); c2 += mix(uAtm, vec3(1.0, 0.25, 0.85), uInf * 0.7) * rim * (0.25 + 0.95 * term);
      if (uKnown < 0.5) { float g = dot(c2, vec3(0.3, 0.55, 0.15)); c2 = mix(c2, vec3(g) * vec3(0.55, 0.62, 0.8), 0.7); float grid = smoothstep(0.92, 1.0, abs(sin(r.y * 18.0))) + smoothstep(0.94, 1.0, abs(sin(atan(r.z, r.x) * 9.0))); c2 += vec3(0.15, 0.3, 0.45) * grid * 0.35 * term; }
      c2 += vec3(1.0, 0.85, 0.6) * uHit;
      gl_FragColor = vec4(c2, 1.0); }`;
  // the stars: a boiling surface
  const FS_STAR = PREC + `varying vec3 vL; varying vec3 vW; varying vec3 vN; uniform vec3 uEye; uniform float uTime; uniform vec3 uLC; uniform float uSeed;
    float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1.0,0.0,0.0)), f.x), mix(h3(i + vec3(0.0,1.0,0.0)), h3(i + vec3(1.0,1.0,0.0)), f.x), f.y), mix(mix(h3(i + vec3(0.0,0.0,1.0)), h3(i + vec3(1.0,0.0,1.0)), f.x), mix(h3(i + vec3(0.0,1.0,1.0)), h3(i + vec3(1.0,1.0,1.0)), f.x), f.y), f.z); }
    void main(){ vec3 q = normalize(vL), p = q * 3.0 + uSeed; float g = n3(p * 2.0 + vec3(uTime * 0.15)) * 0.45 + n3(p * 5.1 - vec3(uTime * 0.25)) * 0.3 + n3(p * 11.0 + vec3(uTime * 0.4)) * 0.25;
      float spot = smoothstep(0.72, 0.8, n3(p * 1.3 + vec3(uTime * 0.02)));
      vec3 n = normalize(vN), v = normalize(uEye - vW); float f = max(dot(n, v), 0.0);
      vec3 c = mix(uLC * 0.85, vec3(1.0, 0.97, 0.9), smoothstep(0.3, 0.7, g)) * (0.55 + 0.55 * pow(f, 0.5)) * (1.0 - spot * 0.45) + uLC * pow(1.0 - f, 2.5) * 0.9;
      gl_FragColor = vec4(c, 1.0); }`;
  // additive sprites (glows, sparks, bolts): centre + corner, a soft round falloff
  const VS_SP = `attribute vec3 aP; attribute vec2 aO; attribute vec4 aC; attribute float aS; uniform mat4 uVP; uniform vec3 uR; uniform vec3 uU; varying vec2 vO; varying vec4 vC;
    void main(){ vO = aO; vC = aC; vec3 w = aP + (uR * aO.x + uU * aO.y) * aS; gl_Position = uVP * vec4(w, 1.0); }`;
  const FS_SP = PREC + `varying vec2 vO; varying vec4 vC; void main(){ float d = dot(vO, vO); if (d > 1.0) discard; float a = exp(-d * 4.0) * (1.0 - d); gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a); }`;
  // unlit vertex-coloured geometry with alpha (the sky, the galactic dust, lines)
  const VS_V = `attribute vec3 aP; attribute vec4 aC; uniform mat4 uVP; uniform mat4 uM; varying vec4 vC; void main(){ vC = aC; gl_Position = uVP * (uM * vec4(aP, 1.0)); }`;
  const FS_V = PREC + `varying vec4 vC; uniform vec4 uTint; void main(){ gl_FragColor = vC * uTint; }`;
  const VS_PT = `attribute vec3 aP; attribute vec4 aC; uniform mat4 uVP; uniform float uPx; varying vec4 vC; void main(){ vC = aC; gl_Position = uVP * vec4(aP, 1.0); gl_PointSize = aC.a * uPx; }`;
  const FS_PT = PREC + `varying vec4 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c) * 4.0; if (d > 1.0) discard; gl_FragColor = vec4(vC.rgb * (1.0 - d), 1.0); }`;
  // the lanes: ribbons with light flowing along them
  const VS_LN = `attribute vec3 aP; attribute vec2 aU; uniform mat4 uVP; varying vec2 vU; void main(){ vU = aU; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_LN = PREC + `varying vec2 vU; uniform vec4 uCol; uniform float uTime; uniform float uLen; uniform float uFlow;
    void main(){ float a = pow(max(0.0, 1.0 - abs(vU.y) * 2.0), 1.6); float dash = smoothstep(0.35, 0.5, fract(vU.x * uLen * 0.9 - uTime * 0.7 * uFlow)) * smoothstep(0.95, 0.8, fract(vU.x * uLen * 0.9 - uTime * 0.7 * uFlow));
      float core = smoothstep(0.25, 0.0, abs(vU.y)); float fade = smoothstep(0.0, 0.08, vU.x) * smoothstep(1.0, 0.92, vU.x);
      gl_FragColor = vec4(uCol.rgb * (a * 0.45 + dash * a * 0.9 + core * 0.5), 1.0) * uCol.a * fade; }`;

  function Renderer(canvas, hooks) {
    hooks = hooks || {};
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: false, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: false });
    if (!gl) return null;
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    let lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { if (hooks.lost) hooks.lost(); else root.location.reload(); });
    const SPEED = () => root.LF_TEST_SPEED || 1;
    const UN = ['uVP', 'uM', 'uTime', 'uLP', 'uLC', 'uEye', 'uTint', 'uUnlit', 'uGlow', 'uHit', 'uRim', 'uAmb', 'uDirL', 'uAnim', 'uAnim2', 'uKind', 'uSeed', 'uInf', 'uHive', 'uKnown', 'uAtm', 'uSpin', 'uR', 'uU', 'uPx', 'uCol', 'uLen', 'uFlow', 'uFog'];
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = {}; for (const a of names) A[a] = gl.getAttribLocation(p, a);
      const U = {}; for (const k of UN) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O, ['aP', 'aN', 'aC', 'aT']), PP = program(VS_PL, FS_PL, ['aP', 'aN']), PS = program(VS_PL, FS_STAR, ['aP', 'aN']);
    const PSP = program(VS_SP, FS_SP, ['aP', 'aO', 'aC', 'aS']), PV = program(VS_V, FS_V, ['aP', 'aC']), PPT = program(VS_PT, FS_PT, ['aP', 'aC']), PLN = program(VS_LN, FS_LN, ['aP', 'aU']);
    let curP = null, lastBuf = null;
    const use = Pg => { if (curP === Pg) return; lastBuf = null; for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); gl.useProgram(Pg.p); for (const k in Pg.A) if (Pg.A[k] >= 0) gl.enableVertexAttribArray(Pg.A[k]); curP = Pg; frameUniforms(Pg); };
    const buf = (data, kind, dyn) => { lastBuf = null; const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 10 });
    const ID = M.id(), WHITE = [1, 1, 1, 1], NOHIT = [0, 0, 0], NOANIM = [0, 0, 0, 1], NOANIM2 = [0, 0, 0, 0];
    let LP = [0, 0, 0], LC = [1, 0.95, 0.85], DIRL = 0, FOG = [0, 0, 0, 0];
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      if (lastBuf !== m.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); lastBuf = m.buf; }
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uGlow, opt.glow || 0); gl.uniform3fv(U.uHit, opt.hit || NOHIT);
      gl.uniform4fv(U.uAnim, opt.anim || NOANIM); gl.uniform4fv(U.uAnim2, opt.anim2 || NOANIM2); gl.uniform3fv(U.uLP, opt.lp || LP); gl.uniform3fv(U.uLC, opt.lc || LC); gl.uniform1f(U.uDirL, opt.dirl != null ? opt.dirl : DIRL); gl.uniform4fv(U.uFog, opt.fog || FOG);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const SPH = mesh(sphereData(36, 22)), SPH_LO = mesh(sphereData(18, 11));
    function drawSphere(Pg, m, model, set) { use(Pg); const A = Pg.A, U = Pg.U; if (lastBuf !== m.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); lastBuf = m.buf; } gl.uniformMatrix4fv(U.uM, false, model); if (set) set(U); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
    // ---------- dynamic sprite batch ----------
    let spData = new Float32Array(6 * 10 * 4096), spN = 0; const spBuf = gl.createBuffer();
    const CORN = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    function sprite(P, size, col, a) { if (spN >= 4096) return; let o = spN * 60; for (const [cx, cy] of CORN) { spData[o++] = P[0]; spData[o++] = P[1]; spData[o++] = P[2]; spData[o++] = cx; spData[o++] = cy; spData[o++] = col[0]; spData[o++] = col[1]; spData[o++] = col[2]; spData[o++] = a == null ? 1 : a; spData[o++] = size; } spN++; }
    function flushSprites() {
      if (!spN) return; use(PSP); const A = PSP.A; gl.bindBuffer(gl.ARRAY_BUFFER, spBuf); gl.bufferData(gl.ARRAY_BUFFER, spData.subarray(0, spN * 60), gl.DYNAMIC_DRAW); lastBuf = null;
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aO, 2, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 40, 20); gl.vertexAttribPointer(A.aS, 1, gl.FLOAT, false, 40, 36);
      gl.uniform3fv(PSP.U.uR, camR); gl.uniform3fv(PSP.U.uU, camU);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, spN * 6); gl.depthMask(true); gl.disable(gl.BLEND); spN = 0;
    }
    // vertex-coloured unlit meshes: 7 floats a vertex
    function vmesh(V, I, mode) { return { vb: buf(new Float32Array(V)), ib: I ? buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER) : null, n: I ? I.length : V.length / 7, mode: mode == null ? gl.TRIANGLES : mode }; }
    function drawV(m, model, tint, blend) {
      use(PV); const A = PV.A; gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); lastBuf = null; gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniformMatrix4fv(PV.U.uM, false, model || ID); gl.uniform4fv(PV.U.uTint, tint || WHITE);
      if (blend) { gl.enable(gl.BLEND); if (blend === 'add') gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      if (m.ib) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.drawElements(m.mode, m.n, gl.UNSIGNED_SHORT, 0); } else gl.drawArrays(m.mode, 0, m.n);
      if (blend) { gl.disable(gl.BLEND); gl.depthMask(true); }
    }
    // ---------- the sky: a nebula sphere and a field of stars ----------
    const sky = (() => {
      const V = [], I = [], NA = 64, NR = 32, R = 600;
      for (let i = 0; i <= NR; i++) for (let k = 0; k <= NA; k++) {
        const th = i / NR * Math.PI, ph = k / NA * TAU, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
        const u = d[0] * 2.2 + 3, v = d[2] * 2.2 + d[1] * 1.3 + 1, n1 = fbm(u, v), n2 = fbm(u * 1.7 + 4, v * 1.7 - 2), band = Math.exp(-Math.pow((d[1] + 0.15 * Math.sin(ph * 2)) * 2.6, 2));
        let c = [0.012, 0.016, 0.035];
        c = mix(c, [0.16, 0.05, 0.2], smooth(0.45, 0.8, n1) * 0.75 * (0.4 + band));
        c = mix(c, [0.03, 0.16, 0.22], smooth(0.5, 0.85, n2) * 0.65 * (0.3 + band));
        c = mix(c, [0.22, 0.12, 0.1], smooth(0.62, 0.9, n1 * n2 * 1.6) * 0.5);
        c = mix(c, [0.08, 0.09, 0.14], band * 0.45);
        V.push(d[0] * R, d[1] * R, d[2] * R, c[0], c[1], c[2], 1);
      }
      for (let i = 0; i < NR; i++) for (let k = 0; k < NA; k++) { const a = i * (NA + 1) + k, b2 = a + 1, c = a + NA + 1, d = c + 1; I.push(a, c, b2, b2, c, d); }
      const S = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 2600; i++) { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); const dir = [q * Math.cos(a), z, q * Math.sin(a)]; const band = Math.exp(-Math.pow(dir[1] * 3, 2)); if (r() > 0.35 + band * 0.6) continue; const t2 = r(), c = t2 < 0.15 ? [1, 0.82, 0.62] : t2 < 0.4 ? [0.72, 0.82, 1] : [1, 1, 1]; const sz = 1 + Math.pow(r(), 6) * 3.2, br = 0.45 + r() * 0.55; S.push(dir[0] * 560, dir[1] * 560, dir[2] * 560, c[0] * br, c[1] * br, c[2] * br, sz); }
      return { neb: vmesh(V, I), stars: { vb: buf(new Float32Array(S)), n: S.length / 7 } };
    })();
    function drawSky(VPsky) {
      gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
      use(PV); gl.uniformMatrix4fv(PV.U.uVP, false, VPsky); drawV(sky.neb, ID, WHITE); gl.uniformMatrix4fv(PV.U.uVP, false, VP);
      use(PPT); const A = PPT.A; gl.bindBuffer(gl.ARRAY_BUFFER, sky.stars.vb); lastBuf = null; gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 28, 12);
      gl.uniformMatrix4fv(PPT.U.uVP, false, VPsky); gl.uniform1f(PPT.U.uPx, dpr * 1.35); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, sky.stars.n); gl.disable(gl.BLEND); gl.uniformMatrix4fv(PPT.U.uVP, false, VP);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    }

    // ---------- the map's geometry ----------
    let map = null, geo = null;
    const SYS_STAR = [[1.0, 0.86, 0.62], [1.0, 0.72, 0.45], [0.75, 0.85, 1.0], [1.0, 0.95, 0.82], [1.0, 0.6, 0.4], [0.85, 0.9, 1.0]];
    function sysR(S) { let r = 0.8; for (const id of S.planets) { const p = map.planets[id]; r = Math.max(r, p.orbitV + p.size * (p.rings ? 1.75 : 0.9)); } return r; }
    function buildMap(m) {
      map = JSON.parse(JSON.stringify(m)); geo = {};
      // tighter orbits than the engine's numbers so neighbouring systems never overlap
      // worlds are drawn big (a gas giant twice a rock) and each orbit clears its neighbours; a crowded system shrinks
      // to fit the room it has before the next system on the track
      for (const S of map.systems) {
        S.starR = S.core ? 0.42 : 0.3 + (S.id % 3) * 0.04;
        let nn = 1e9; for (const T of map.systems) if (T !== S) nn = Math.min(nn, Math.hypot(T.x - S.x, T.z - S.z));
        const room = Math.max(2.2, nn / 2 - 1.05);
        const sz = id => { const p = map.planets[id]; return p.kind === 'core' ? 0.5 : p.kind === 'port' ? 0.24 : p.kind === 'gas' ? Math.min(0.62, p.size * 1.45) : Math.min(0.46, p.size * 1.4); };
        let f = 1; for (let it = 0; it < 12; it++) { let o = S.starR + 0.4, prev = 0; for (const id of S.planets) { const r = sz(id) * f, ring = map.planets[id].kind === 'gas' ? r * 0.75 : 0; o += prev + r + ring + 0.16; prev = r + ring; } if (o + prev <= room) break; f *= 0.93; }
        let o = S.starR + 0.4, prev = 0;
        for (const id of S.planets) { const p = map.planets[id], r = sz(id) * f, ring = p.kind === 'gas' ? r * 0.75 : 0; o += prev + r + ring + 0.16; prev = r + ring; p.sizeV = r; p.orbitV = S.core ? 2.05 : o; p.size = r; p.rings = p.kind === 'gas' && (p.id % 3 !== 1); }
      }
      for (const S of map.systems) { S.r = sysR(S); S.col = S.core ? [0.65, 0.85, 1.0] : SYS_STAR[S.id % SYS_STAR.length]; }
      // lanes: ribbons from rim to rim
      geo.lanes = map.lanes.map(([a, b]) => {
        const A = map.systems[a], B = map.systems[b], d = [B.x - A.x, 0, B.z - A.z], L = Math.hypot(d[0], d[2]), u = [d[0] / L, 0, d[2] / L], n = [-u[2], 0, u[0]], w = 0.16;
        const P0 = [A.x + u[0] * (A.r + 0.2), -0.02, A.z + u[2] * (A.r + 0.2)], P1 = [B.x - u[0] * (B.r + 0.2), -0.02, B.z - u[2] * (B.r + 0.2)];
        const V = [], N = 16; for (let i = 0; i <= N; i++) { const k = i / N, P = lerp3(P0, P1, k); V.push(P[0] + n[0] * w, P[1], P[2] + n[2] * w, k, -0.5, P[0] - n[0] * w, P[1], P[2] - n[2] * w, k, 0.5); }
        const I = []; for (let i = 0; i < N; i++) { const a0 = i * 2; I.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
        return { a, b, vb: buf(new Float32Array(V)), ib: buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER), n: I.length, len: Math.hypot(P1[0] - P0[0], P1[2] - P0[2]), P0, P1 };
      });
      // the galactic dust under the track: a faint spiral, additive
      const V = [], I = [], NR = 36, NA = 96, R0 = (map.rad || 10) * 1.9;
      for (let i = 0; i <= NR; i++) for (let k = 0; k <= NA; k++) {
        const r = i / NR * R0, a = k / NA * TAU, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 0.9;
        const arm = Math.pow(0.5 + 0.5 * Math.cos(2 * (a - Math.log(1 + r) * 1.8)), 3), f = fbm(x * 0.18 + 3, z * 0.18 + 1);
        const fall = Math.exp(-r / (R0 * 0.42)) * (1 - smooth(R0 * 0.75, R0, r)), core = Math.exp(-r * r / 6);
        const br = (0.05 + arm * 0.22 * (0.5 + f)) * fall + core * 0.25;
        const c = mix([0.25, 0.35, 0.7], [0.75, 0.45, 0.65], smooth(0.4, 0.7, f));
        V.push(x, -2.4, z, c[0] * br, c[1] * br, c[2] * br * 1.1, 1);
      }
      for (let i = 0; i < NR; i++) for (let k = 0; k < NA; k++) { const a = i * (NA + 1) + k, b2 = a + 1, c = a + NA + 1, d = c + 1; I.push(a, c, b2, b2, c, d); }
      geo.disc = vmesh(V, I);
      // a unit circle for orbits and rings (line strip)
      const ring = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU; ring.push(Math.cos(a), 0, Math.sin(a), 1, 1, 1, 1); } geo.circle = vmesh(ring, null, gl.LINE_STRIP);
      { const V = [], I = [], N = 72, B = 7; for (let k = 0; k <= N; k++) { const a = k / N * TAU; for (let j = 0; j <= B; j++) { const u = j / B, r = 1.3 + u * 0.45, band = 0.55 + 0.45 * Math.sin(u * 23 + 1.3) * Math.sin(u * 7.1), al = Math.sin(u * Math.PI) * (0.35 + 0.5 * band); V.push(Math.cos(a) * r, 0, Math.sin(a) * r, 0.86 * band + 0.1, 0.76 * band + 0.1, 0.62 * band + 0.1, al); } }
        for (let k = 0; k < N; k++) for (let j = 0; j < B; j++) { const a0 = k * (B + 1) + j, b0 = a0 + B + 1; I.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); } geo.gasRing = vmesh(V, I); }
      // nebula clouds under the board and a field of near stars that drift past as you turn (depth)
      { const R2 = (map.rad || 10); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; geo.neb = []; const NC = [[0.45, 0.12, 0.55], [0.1, 0.35, 0.6], [0.6, 0.2, 0.35], [0.15, 0.45, 0.5], [0.35, 0.18, 0.6]];
        for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = R2 * (0.3 + rnd() * 1.3); geo.neb.push({ P: [Math.cos(a) * r * 1.25, -4 - rnd() * 5, Math.sin(a) * r * 0.95], s: R2 * (0.5 + rnd() * 0.7), c: NC[i % NC.length], a: 0.1 + rnd() * 0.1 }); }
        const S2 = []; for (let i = 0; i < 900; i++) { const x = (rnd() - 0.5) * R2 * 5, z = (rnd() - 0.5) * R2 * 4, y = -6 - rnd() * 30 + (rnd() < 0.25 ? 26 + rnd() * 10 : 0), t2 = rnd(), c = t2 < 0.2 ? [1, 0.8, 0.6] : t2 < 0.45 ? [0.7, 0.82, 1] : [0.9, 0.92, 1], br = 0.35 + rnd() * 0.5; S2.push(x, y, z, c[0] * br, c[1] * br, c[2] * br, 1 + Math.pow(rnd(), 5) * 2.4); } geo.near = { vb: buf(new Float32Array(S2)), n: S2.length / 7 }; }
      geo.ringFlat = mesh(ringModel(0.9, 1.0, 48)); geo.ringThin = mesh(ringModel(0.975, 1.0, 72));
      fit(true);
    }
    const planetAngle = p => p.phase + t * 0.045 / Math.pow(p.orbitV, 1.4) * (reduced ? 0.2 : 1);
    function planetPos(id) { const p = map.planets[id], S = map.systems[p.sys], a = planetAngle(p); return [S.x + Math.cos(a) * p.orbitV, 0, S.z + Math.sin(a) * p.orbitV]; }
    const sysPos = id => { const S = map.systems[id]; return [S.x, 0, S.z]; };

    // ---------- camera ----------
    let vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), VPsky = M.id(), eye = [0, 20, 20], camR = [1, 0, 0], camU = [0, 1, 0]; const fovy = 0.72;
    const cam = { yaw: 0, pitch: 1.0, dist: 30, tx: 0, tz: 0, ty: { yaw: 0, pitch: 1.0, dist: 30, tx: 0, tz: 0 }, fitDist: 30, maxD: 60, minD: 2.2, user: 0, shake: 0, home: true, safe: { l: 0, t: 0, r: 0, b: 0 }, shift: [0, 0], fit: null };
    const SHIFT = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cam.shift[0], cam.shift[1], 0, 1];
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, Math.max(0.05, dist * 0.02), dist * 6 + 120), M.look(e, c, [0, 1, 0]))) }; };
    const portrait = () => (vw - cam.safe.l - cam.safe.r) / Math.max(1, vh - cam.safe.t - cam.safe.b) < 0.85;
    function fit(instant) {
      if (!map) return;
      const S2 = cam.safe; cam.shift = [(S2.l - S2.r) / vw, (S2.b - S2.t) / vh];
      const x0 = -1 + 2 * S2.l / vw, x1 = 1 - 2 * S2.r / vw, y1 = 1 - 2 * S2.t / vh, y0 = -1 + 2 * S2.b / vh;
      const pts = []; for (const S of map.systems) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; pts.push([S.x + Math.cos(a) * (S.r + 0.3), 0.3, S.z + Math.sin(a) * (S.r + 0.3)]); }
      const pt = portrait(), yaw = pt ? Math.PI / 2 : 0, pitch = pt ? 1.12 : 0.98;
      let lo = 4, hi = 300;
      for (let i = 0; i < 32; i++) { const d = (lo + hi) / 2, V = viewMat(yaw, pitch, d, 0, 0).VP; let ok = true; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (sx < x0 + 0.02 || sx > x1 - 0.02 || sy > y1 - 0.06 || sy < y0 + 0.03) { ok = false; break; } } if (ok) hi = d; else lo = d; }
      cam.fitDist = hi; cam.maxD = hi * 1.5; cam.minD = 2.0;
      cam.fit = { yaw, pitch, dist: hi, tx: 0, tz: 0 };
      if (cam.home) { Object.assign(cam.ty, cam.fit); if (instant) Object.assign(cam, cam.fit); }
    }
    let safeT = -9, blockedR = [];
    function checkSafe() { if (!hooks.safe || t - safeT < 0.4) return; safeT = t; blockedR = hooks.blocked ? hooks.blocked() || [] : []; const o = hooks.safe() || {}; const n = { l: Math.round(o.l || 0), t: Math.round(o.t || 0), r: Math.round(o.r || 0), b: Math.round(o.b || 0) }; const c = cam.safe; if (Math.abs(n.l - c.l) + Math.abs(n.t - c.t) + Math.abs(n.r - c.r) + Math.abs(n.b - c.b) > 6) { cam.safe = n; fit(!cam.ready2); cam.ready2 = true; } }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); safeT = -9; checkSafe(); fit(!cam.ready); cam.ready = true; if (arena && arena.resize) arena.resize(); }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 4), T2 = cam.ty;
      let dy = T2.yaw - cam.yaw; dy = ((dy + Math.PI) % TAU + TAU) % TAU - Math.PI; cam.yaw += dy * k;
      cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; VP = v.VP;
      if (cam.shake > 0.05) { const s = cam.shake * 0.004 * cam.dist; VP = M.mul(M.T((Math.random() - 0.5) * s * 0.02, (Math.random() - 0.5) * s * 0.02, 0), VP); }
      IVP = M.inv(VP);
      const fwd = norm(sub(v.c, v.e)); camR = norm(cross(fwd, [0, 1, 0])); camU = cross(camR, fwd);
      // the sky turns with the camera but never moves
      const L2 = M.look([0, 0, 0], fwd, [0, 1, 0]); VPsky = M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, 1, 2000), L2));
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function pickPlane(sx, sy, y0) { const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]); const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A)); if (Math.abs(d[1]) < 1e-5) return null; const tt = ((y0 || 0) - A[1]) / d[1]; if (tt < 0) return null; return [A[0] + d[0] * tt, y0 || 0, A[2] + d[2] * tt]; }
    const clampPan = () => { const lim = (map && map.rad || 10) * 1.6; const r = Math.hypot(cam.ty.tx, cam.ty.tz); if (r > lim) { cam.ty.tx *= lim / r; cam.ty.tz *= lim / r; } };
    function focus(Pt, dist, force) { if (cam.user > 0 && !force) return; cam.home = false; cam.ty.tx = Pt[0]; cam.ty.tz = Pt[2]; if (dist) cam.ty.dist = clamp(dist, cam.minD, cam.maxD); clampPan(); }
    function home() { cam.home = true; cam.user = 0; if (cam.fit) Object.assign(cam.ty, cam.fit); }
    const SYSD = () => clamp(portrait() ? 15 : 11.5, 6, cam.fitDist * 0.8);
    const focusSys = (id, force) => { if (!map || id == null) return; const S = map.systems[id]; focus([S.x, 0, S.z], Math.max(SYSD() * (S.core ? 0.9 : 0.66), (S.r + 1.5) * (portrait() ? 3.5 : 2.6)), force); };
    const fastBotsOn = () => !!(hooks.fastBots && hooks.fastBots());

    // ---------- state and the replay ----------
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0, alarm = -9;
    const queue = []; let cur = null, curT = 0, skipAll = false, beat = null;
    const parts = [], labels = [], flights = [], bolts = [], rings = [], links = [];
    const anim = {};   // per-station animation: { P: [x,y,z] while jumping, face }
    let arena = null;
    const clone = s => JSON.parse(JSON.stringify(s));
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || ui || {};
      if (!s) { resetQ(); vis = null; return; }
      if (!prev || prev.gid !== s.gid || !vis) { buildMap(s.map); vis = clone(s); resetQ(); lastSeq = s.fx.seq; for (const k in anim) delete anim[k]; return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = clone(s); lastSeq = s.fx.seq; resetQ(); return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
      if (!busy()) sync();
    }
    function sync() { if (!st) return; vis = clone(st); for (const k in anim) delete anim[k]; }
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { links.length = 0; queue.length = 0; cur = null; skipAll = false; beat = null; if (arena && arena.on()) arena.stop(); hooks.seq && hooks.seq(null); };
    const speedK = () => SPEED() * (reduced ? 0.5 : 1);
    let tagging = null, tagSeq = 0; const started = [];
    const step = (dur, start, tick, end, opt) => queue.push(Object.assign({ tag: tagging, seq: tagSeq, dur: dur * speedK(), start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) }, opt || {}));
    const label = (text, Pt, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - Pt[0], l.P[2] - Pt[2]) < 0.6 && t - l.t0 < l.dur * 0.8) lift += 0.35; labels.push({ text, P: [Pt[0], Pt[1] + lift, Pt[2]], color: color || '#fff', t0: t, dur: dur || 1.8, big }); };
    const snd = k => hooks.sound && hooks.sound(k);
    const headline = (text, color, sub) => hooks.headline && hooks.headline(text, color, sub);
    const caption = text => hooks.caption && hooks.caption(text);
    const isMine = pid => !!(hooks.isMine && hooks.isMine(pid));
    const watch = pid => !fastBotsOn() && !isMine(pid);
    const pcol = pid => (vis && vis.players[pid] ? vis.players[pid].color : '#ffffff');
    const sv = id => vis && vis.stations[id];
    const seqInfo = (stage, f, extra) => hooks.seq && hooks.seq(Object.assign({ stage, kind: f.kind, pid: f.pid, seq: f.seq, busy: true }, extra || {}));
    const pname = id => map.planets[id].name, sname = id => map.systems[id].name;
    // where a station sits in its system: slots round the outer edge, the first ones on the near side
    function stationSlot(s) {
      const S = map.systems[s.sys], here = vis.stations.filter(x => x.alive && x.sys === s.sys && !(anim[x.id] && anim[x.id].P));
      const i = Math.max(0, here.findIndex(x => x.id === s.id)), n = Math.max(5, here.length), a = Math.PI / 2 + 0.55 + i * TAU / n;
      const r = S.r + 0.85;
      return { P: [S.x + Math.cos(a) * r, 0.36 + (i % 2) * 0.18, S.z + Math.sin(a) * r], face: -a };
    }
    function stationPos(s) { const a = anim[s.id]; if (a && a.P) return { P: a.P, face: a.face }; return stationSlot(s); }
    const up = (P, h) => [P[0], P[1] + h, P[2]];

    // ---------- the beats ----------
    function play(f) {
      tagging = f.kind; tagSeq = f.seq; const k = f.kind, w = f.pid != null && f.pid >= 0 ? watch(f.pid) : !fastBotsOn(), fast = !w;
      switch (k) {
        case 'turn': {
          step(fast ? 0.35 : 0.85, () => { const s = f.sid != null && sv(f.sid); if (s) { focusSys(s.sys); beat = { kind: 'station', id: s.id, color: pcol(f.pid), t0: t, text: s.name }; } hooks.turn && hooks.turn(f); seqInfo('turn', f); }, null, () => { beat = null; });
          return;
        }
        case 'card': {
          const c = f.card, P0 = c.pl != null ? planetPos(c.pl) : null, sys = c.pl != null ? map.planets[c.pl].sys : 0;
          step(fast ? 0.9 : 1.9, () => { focusSys(sys); hooks.card && hooks.card(f); snd(c.k === 'outbreak' ? 'alarm' : c.k === 'surge' ? 'bigboom' : 'card'); seqInfo('card', f);
            if (P0) { rings.push({ P: P0, t0: t, dur: 1.3, r0: 0.2, r1: 1.6, col: c.k === 'surge' ? [1, 0.5, 0.1] : [1, 0.25, 0.8] }); burst(P0, c.k === 'infest' ? 18 : 40, [0.9, 0.2, 0.8], 1.2); }
            const h0 = c.hits.find(h => h.pl === c.pl); if (P0 && !(c.k === 'outbreak' && (c.jumps || []).length)) label(c.k === 'outbreak' ? '☣ OUTBREAK' : h0 && h0.hive ? '👑 a hive mother rises' : h0 && h0.add != null ? `+${h0.add} bugs` : '+? bugs', up(P0, 0.55), '#ff9ae6', 2.4, c.k !== 'infest'); },
            null, () => { for (const h of c.hits) { if (h.from != null) continue; const q = vis.pl[h.pl]; if (!q) continue; if (h.add != null && q.bugs != null) q.bugs += h.add; if (h.hive && q.hive != null) q.hive = 10; } });
          // the outbreak chain: the bugs jump from world to world, one arc after another
          const jumps = c.jumps || [];
          if (jumps.length) step(fast ? 0.8 : Math.min(3.6, 0.9 + jumps.length * 0.35), () => { alarm = t; const src = jumps[0][0]; rings.push({ P: planetPos(src), t0: t, dur: 1.2, r0: 0.3, r1: 3.2, col: [1, 0.15, 0.3] }); burst(planetPos(src), 50, [1, 0.2, 0.6], 2.2); label(`☣ OUTBREAK · CHAIN ×${new Set(jumps.map(j => j[1])).size}`, up(planetPos(src), 1.1), '#ff6ad0', 3.2, true);
              jumps.forEach(([a, b], i) => { const A = up(planetPos(a), 0.15), B = up(planetPos(b), 0.15), ar = 1.3 + 0.5 * Math.min(1, Math.hypot(B[0] - A[0], B[2] - A[2]) / 4); flights.push({ A, B, t0: t + i * 0.3 * speedK(), dur: 0.7, col: [1, 0.2, 0.75], size: 0.26, stream: true, arc: ar, hitAt: b, shock: true }); links.push({ a, b, t0: t + i * 0.3 * speedK(), grow: 0.7 * speedK(), dur: 3.6 * speedK(), col: [1, 0.22, 0.78], arc: ar, wide: true }); }); caption(`☣ Outbreak: the bugs jump to ${[...new Set(jumps.map(j => pname(j[1])))].join(', ')}`); cam.shake = 6; seqInfo('outbreak', f); },
            null, () => { for (const h of c.hits) { if (h.from == null) continue; const q = vis.pl[h.pl]; if (q && h.add != null && q.bugs != null) q.bugs += h.add; } });
          return;
        }
        case 'spread': step(fast ? 0.6 : 1.4, () => { f.jumps.forEach(([a, b], i) => { flights.push({ A: up(planetPos(a), 0.15), B: up(planetPos(b), 0.15), t0: t + i * 0.12 * speedK(), dur: 0.8, col: [0.95, 0.3, 0.8], size: 0.12, stream: true, arc: 0.8 }); links.push({ a, b, t0: t + i * 0.12 * speedK(), grow: 0.8 * speedK(), dur: 2.2 * speedK(), col: [0.9, 0.3, 0.8], arc: 0.8 }); }); caption('👑 The hive mothers spread their brood'); seqInfo('spread', f); snd('stir'); }, null, () => { for (const [, b] of f.jumps) { const q = vis.pl[b]; if (q && q.bugs != null) q.bugs += 1; } }); return;
        case 'suppress': step(fast ? 0.5 : 1.1, () => { const P = planetPos(f.pl); label('Base suppressed', up(P, 0.7), '#ffb36b', 2.2, true); burst(P, 16, [1, 0.5, 0.2], 0.8); snd('bad'); seqInfo('suppress', f); }, null, () => { const b = vis.pl[f.pl].base; if (b) b.down = true; }); return;
        case 'baselost': step(fast ? 0.8 : 1.6, () => { const P = planetPos(f.pl); focusSys(map.planets[f.pl].sys); for (let i = 0; i < 3; i++) burst([P[0], P[1] + map.planets[f.pl].sizeV, P[2]], 30, [1, 0.4, 0.2], 1.4); label('👑 Base destroyed', up(P, 0.8), '#ff7a6a', 2.6, true); cam.shake = 6; snd('bigboom'); seqInfo('baselost', f); }, null, () => { vis.pl[f.pl].base = null; }); return;
        case 'quiet': return;
        case 'jump': {
          const s0 = sv(f.sid); if (!s0) return;
          if (w) step(0.95, () => { const s = sv(f.sid); focusSys(s.sys); beat = { kind: 'station', id: f.sid, color: pcol(f.pid), t0: t, path: [f.from].concat(f.via != null ? [f.via] : [], [f.to]), text: `${s.name} → ${sname(f.to)}` }; caption(`${vis.players[f.pid].short}'s ${s.name} jumps to ${sname(f.to)}${f.via != null ? ` (two lanes, via ${sname(f.via)})` : ''}`); seqInfo('pick', f); snd('select'); }, null, () => { beat = null; });
          let A, B, mid;
          step(fast ? 0.7 : 1.5, () => { const s = sv(f.sid); const sp = stationPos(s); A = sp.P; const to = map.systems[f.to]; const tmp = Object.assign({}, s, { sys: f.to }); anim[f.sid] = { P: A.slice(), face: sp.face }; B = stationSlot(tmp).P; mid = f.via != null ? up(sysPos(f.via), 0.6) : null; focusSys(f.to); seqInfo('move', f); snd('jump'); void to; },
            k2 => { const e = ease(k2); let P; if (mid) { P = e < 0.5 ? lerp3(A, mid, e * 2) : lerp3(mid, B, e * 2 - 1); } else P = lerp3(A, B, e); P = [P[0], P[1] + Math.sin(e * Math.PI) * 0.5, P[2]]; const a = anim[f.sid]; const prev = a.P; a.P = P; const d = sub(P, prev); if (Math.hypot(d[0], d[2]) > 1e-4) a.face = Math.atan2(d[0], d[2]) - Math.PI / 2 - Math.PI / 2; if (Math.random() < 0.9) parts.push({ P: P.slice(), V: [(Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2], life: 0, max: 0.5, size: 0.18, col: hex(pcol(f.pid)) }); },
            () => { const s = sv(f.sid); s.sys = f.to; s.prev = f.from; s.fuel -= f.fuel; delete anim[f.sid]; rings.push({ P: up(stationSlot(s).P, 0), t0: t, dur: 0.6, r0: 0.1, r1: 0.9, col: hex(pcol(f.pid)) }); snd('arrive'); });
          return;
        }
        case 'scan': step(fast ? 0.4 : 0.9, () => { rings.push({ P: sysPos(f.sys), t0: t, dur: 1.0, r0: 0.3, r1: map.systems[f.sys].r + 0.8, col: [0.3, 0.9, 1] }); snd('scan'); if (isMine(f.pid)) label('Scouted', up(sysPos(f.sys), 1.0), '#7fe8ff'); }); return;
        case 'probe': step(fast ? 0.5 : 1.1, () => { const s = sv(f.sid); const A = stationPos(s).P, B = up(sysPos(f.to), 0.4); flights.push({ A, B, t0: t, dur: 0.9, col: [0.4, 0.9, 1], size: 0.12, back: true }); rings.push({ P: sysPos(f.to), t0: t + 0.45, dur: 0.9, r0: 0.3, r1: map.systems[f.to].r + 0.8, col: [0.3, 0.9, 1] }); snd('scan'); seqInfo('probe', f); }); return;
        case 'collect': {
          // your own lift is a real beat: ore crates rise from each world to the station, the counter ticks up (hooks.ore)
          const own = isMine(f.pid);
          step(own ? 1.7 : fast ? 0.35 : 0.8, () => { const s = sv(f.sid); const B = stationPos(s).P; if (own) focusSys(s.sys);
            for (const [pl, n] of (f.from || [])) { const A = up(planetPos(pl), map.planets[pl].sizeV * 0.9); burst(A, own ? 22 : 8, [1, 0.8, 0.3], 0.7); const k = own ? Math.min(6, Math.max(2, Math.ceil((n || 2) / 2))) : 1; for (let i = 0; i < k; i++) flights.push({ A, B, t0: t + i * 0.16, dur: own ? 1.0 : 0.7, col: [1, 0.8, 0.3], size: 0.1, crate: own, arc: 0.55 + i * 0.05 }); if (own) label(`⛏ +${n} ore`, up(planetPos(pl), 0.75), '#ffd36b', 2.2); }
            if (own) { rings.push({ P: up(B, 0), t0: t + 0.9, dur: 0.7, r0: 0.1, r1: 1.0, col: [1, 0.8, 0.3] }); setTimeout(() => label(`+${f.ore} ore · cargo ${f.cargo != null ? f.cargo : '?'}`, up(B, 0.55), '#ffd36b', 2.4, true), 700 * speedK()); }
            hooks.ore && hooks.ore(f); snd('coin'); seqInfo('collect', f); }, null, () => { for (const [pl, n] of (f.from || [])) { const q = vis.pl[pl]; if (q && q.ore != null && n != null) q.ore = Math.max(0, q.ore - n); } const s = sv(f.sid); if (s && f.cargo != null) s.cargo = f.cargo; });
          return;
        }
        case 'sell': {
          const own = isMine(f.pid);
          step(own ? 1.2 : fast ? 0.3 : 0.7, () => { const s = sv(f.sid); const P = stationPos(s).P; if (own) { burst(up(P, 0.3), 26, [1, 0.88, 0.4], 0.9); rings.push({ P: up(P, 0), t0: t, dur: 0.8, r0: 0.1, r1: 1.2, col: [1, 0.88, 0.4] }); label(`💰 +${f.ore} ₵`, up(P, 0.7), '#ffe07a', 2.4, true); }
            hooks.ore && hooks.ore(f); snd('coin'); seqInfo('sell', f); }, null, () => { const s = sv(f.sid); if (s && own) s.cargo = 0; });
          return;
        }
        case 'drop': case 'lift': {
          const s0 = sv(f.sid); if (!s0) return; const verb = k === 'drop' ? 'drops' : 'picks up';
          const what = Object.keys(f.ships).filter(x => f.ships[x]).map(x => `${f.ships[x]} ${LF.SHIPS[x].ico}`).join(' ');
          if (w) step(0.9, () => { beat = { kind: 'planet', id: f.pl, color: pcol(f.pid), t0: t, from: f.sid, text: `${verb} ${what}` }; focusSys(map.planets[f.pl].sys); caption(`${vis.players[f.pid].short}'s ${sv(f.sid).name} ${verb} ${dropWords(f.ships)} ${k === 'drop' ? 'on' : 'from'} ${pname(f.pl)}${f.rival ? ': an invasion!' : ''}`); seqInfo('pick', f); snd('select'); }, null, () => { beat = null; });
          step(fast ? 0.6 : 1.2, () => { const s = sv(f.sid); const A = stationPos(s).P, B = up(planetPos(f.pl), map.planets[f.pl].size * 0.7); const n = Math.min(6, Object.values(f.ships).reduce((a, b) => a + b, 0)); for (let i = 0; i < n; i++) flights.push({ A: k === 'drop' ? A : B, B: k === 'drop' ? B : A, t0: t + i * 0.12, dur: 1.0, col: hex(pcol(f.pid)), size: 0.16, ship: true, arc: 0.5, track: k === 'drop' ? f.pl : null }); links.push({ sid: f.sid, pl: f.pl, rev: k === 'lift', t0: t, grow: 1.0 * speedK(), dur: 2.4 * speedK(), col: hex(pcol(f.pid)), arc: 0.5 }); seqInfo('move', f); snd(k === 'drop' ? 'drop' : 'lift'); },
            null, () => { const s = sv(f.sid), q = vis.pl[f.pl]; for (const x in f.ships) { if (k === 'drop') { s.ships[x] -= f.ships[x]; if (!f.rival) q[x] = (q[x] || 0) + f.ships[x]; } else { s.ships[x] += f.ships[x]; q[x] = Math.max(0, (q[x] || 0) - f.ships[x]); } } if (k === 'drop' && !f.rival) q.holder = f.pid; });
          return;
        }
        case 'ground': case 'invade': case 'space': case 'swarm': return battle(f, w);
        case 'wiped': step(fast ? 0.6 : 1.2, () => { const P = planetPos(f.pl); burst(P, 30, [1, 0.3, 0.2], 1.4); label(`${f.min ? f.min + ' miners' : ''}${f.min && f.trp ? ' and ' : ''}${f.trp ? f.trp + ' troopers' : ''} lost`, up(P, 0.6), '#ff8a7a', 2.2, true); snd('bad'); seqInfo('wiped', f); }, null, () => { const q = vis.pl[f.pl]; q.min = 0; q.trp = 0; }); return;
        case 'base': step(fast ? 0.8 : 1.6, () => { focusSys(map.planets[f.pl].sys); const P = planetPos(f.pl); burst(up(P, map.planets[f.pl].size), 40, [1, 0.85, 0.5], 1.2); label('🏗 Base founded', up(P, 0.7), pcol(f.pid), 2.4, true); snd('build'); seqInfo('base', f); }, null, () => { vis.pl[f.pl].base = { owner: f.pid, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 } }; }); return;
        case 'def': step(fast ? 0.5 : 1.0, () => { const P = planetPos(f.pl); burst(up(P, 0.3), 16, [0.6, 0.9, 1], 0.8); label(`${LF.DEFS[f.kind].ico} ${LF.DEFS[f.kind].name}`, up(P, 0.7), '#bfe6ff', 1.8); snd('build'); seqInfo('def', f); }, null, () => { const b = vis.pl[f.pl].base; if (b) b.def[f.kind] = (b.def[f.kind] || 0) + 1; }); return;
        case 'buy': step(fast ? 0.45 : 0.95, () => { const s = sv(f.sid); const P = stationPos(s).P; burst(P, 14, hex(pcol(f.pid)), 0.8); label(`+${f.n} ${LF.SHIPS[f.ship].ico} ${f.n === 1 ? LF.SHIPS[f.ship].name : LF.SHIPS[f.ship].plural}`, up(P, 0.6), '#e8f4ff', 1.8); snd('buy'); seqInfo('buy', f); }, null, () => { const s = sv(f.sid); s.ships[f.ship] += f.n; }); return;
        case 'refuel': step(fast ? 0.45 : 1.0, () => { const s = sv(f.sid); const P = stationPos(s).P; const src = f.pl != null ? planetPos(f.pl) : up(sysPos(s.sys), 0); flights.push({ A: src, B: P, t0: t, dur: 0.6, col: [0.5, 1, 0.7], size: 0.1, stream: true }); label(f.to != null ? `⛽ ${f.cost} ₵ to ${vis.players[f.to].short}` : f.cost ? `⛽ ${f.cost} ₵` : '⛽ refuelled', up(P, 0.6), f.to != null ? pcol(f.to) : '#9fffc0', 2); snd('fuel'); seqInfo('refuel', f); }, null, () => { sv(f.sid).fuel = LF.STATION.fuel; }); return;
        case 'repair': step(fast ? 0.35 : 0.7, () => { const s = sv(f.sid); label(`🔧 +${f.n} hull`, up(stationPos(s).P, 0.6), '#bfe6ff'); snd('build'); }, null, () => { const s = sv(f.sid); s.hull = Math.min(LF.STATION.hull, s.hull + f.n); }); return;
        case 'upgrade': step(fast ? 0.35 : 0.8, () => { const s = sv(f.sid); label(`${f.kind === 'weapons' ? '🎯 Weapons' : '🦾 Armour'} ${f.lv}`, up(stationPos(s).P, 0.6), '#ffe07a', 2); snd('buy'); }); return;
        case 'stance': return;
        case 'stir': step(1.2, () => { const P = planetPos(f.pl); focusSys(map.planets[f.pl].sys); burst(P, 30, [0.5, 1, 0.3], 1.4); label('Something stirred the nest', up(P, 0.6), '#b6ff8a', 2.4, true); snd('stir'); seqInfo('stir', f); }, null, () => { const q = vis.pl[f.pl]; if (q.bugs != null && f.n != null) q.bugs += f.n; }); return;
        case 'rebuild': step(1.4, () => { focusSys(f.sys); headline('A new station', pcol(f.pid), `${vis.players[f.pid].short} commissions one at ${pname(f.pl)}`); snd('build'); }); return;
        case 'round': if (!fast || true) step(fast ? 0.4 : 1.1, () => { for (const m of f.mined || []) { if (vis.pl[m.pl] && vis.pl[m.pl].holder === viewer) label(`+${m.ore} ore`, up(planetPos(m.pl), 0.5), '#ffd36b', 1.8); } const tx = viewer != null && f.tax && f.tax[viewer]; const dug = (f.mined || []).filter(m => m.pid === viewer).reduce((n, m) => n + m.ore, 0); if (tx || dug) caption(`Round ${f.round} ends:${dug ? ` your miners dig ${dug} ore` : ''}${dug && tx ? ' and' : ''}${tx ? ` your bases pay ${tx} ₵` : ''}.`); snd('round'); }, null, () => { for (const m of f.mined || []) { const q = vis.pl[m.pl]; if (q && q.ore != null) q.ore += m.ore; } }); return;
        case 'out': step(1.6, () => { headline(`${vis.players[f.pid].short} is out`, pcol(f.pid), 'No ships left.'); snd('bad'); }); return;
        case 'over': step(1.2, () => { snd('over'); }); return;
      }
    }
    function dropWords(sh) { const o = []; for (const k of ['trp', 'min', 'pik', 'sct']) if (sh[k]) o.push(`${sh[k]} ${sh[k] === 1 ? LF.SHIPS[k].name.toLowerCase() : LF.SHIPS[k].plural}`); return o.join(', '); }
    // a battle: the arena (watch) or a short flash on the map (skip / fast bots / no arena)
    function battle(f, w) {
      const sys = f.sys != null ? f.sys : map.planets[f.pl].sys, P = f.pl != null ? planetPos(f.pl) : sysPos(sys);
      const wantArena = arena && hooks.watch ? hooks.watch(f) : false;
      if (w || wantArena) step(0.8, () => { focusSys(sys); beat = f.pl != null ? { kind: 'planet', id: f.pl, color: f.kind === 'swarm' || f.kind === 'ground' ? '#ff5adf' : pcol(f.pid), t0: t } : { kind: 'station', id: f.sid != null ? f.sid : -1, color: '#ff6a5a', t0: t }; caption(battleCaption(f)); seqInfo('pick', f); snd(f.kind === 'space' || f.kind === 'swarm' ? 'alarm' : 'drop'); }, null, () => { beat = null; });
      if (wantArena) {
        step(600, () => { seqInfo('arena', f); arena.start(f, vis, viewer); hooks.arena && hooks.arena(true, f); }, () => { if (!arena.on()) curT = 1e9; }, () => { if (arena.on()) arena.stop(); hooks.arena && hooks.arena(false, f); hooks.battle && hooks.battle(f); applyBattle(f); }, { arena: true });
      } else {
        step(w ? 1.3 : 0.6, () => { focusSys(sys); for (let i = 0; i < 4; i++) setTimeout(() => burst([P[0] + (Math.random() - 0.5) * 0.6, 0.2, P[2] + (Math.random() - 0.5) * 0.6], 20, f.kind === 'swarm' || f.kind === 'ground' ? [1, 0.3, 0.8] : [1, 0.6, 0.3], 1), i * 160 / speedK()); cam.shake = 4; label(battleSummary(f), up(P, 0.8), '#ffe0a0', 2.6, true); seqInfo('battle', f); snd('boom'); }, null, () => { hooks.battle && hooks.battle(f); applyBattle(f); });
      }
    }
    function battleCaption(f) { const P = vis.players; if (f.kind === 'space') return `⚔ ${P[f.pid].short} attacks ${P[f.def].short} in ${sname(f.sys)}`; if (f.kind === 'swarm') return `🦟 A swarm rises from ${pname(f.src)} against ${P[f.pid].short}`; if (f.kind === 'invade') return `🪖 ${P[f.pid].short} invades ${P[f.def].short}'s ${pname(f.pl)}`; return `🪖 ${P[f.pid].short}'s troopers fight the bugs on ${pname(f.pl)}`; }
    function battleSummary(f) {
      if (f.kind === 'ground') return f.res.cleared ? `Cleared! ${f.res.killed} bugs` : f.after.trp > 0 ? `Holding: ${f.res.killed} bugs killed` : 'Overrun';
      if (f.kind === 'invade') return f.res.won ? 'World taken!' : 'Thrown back';
      if (f.kind === 'swarm') return `Swarm: ${f.res.lost} ships lost`;
      const lost = f.res.lost || {}; return f.res.aDead ? 'Attacker destroyed!' : f.res.dDead.length ? 'Station destroyed!' : `${lost[f.pid] || 0} to ${lost[f.def] || 0} lost`;
    }
    function applyBattle(f) {
      // the battle's outcome reaches the map: worlds and fleets catch up with the state (the queue's end syncs the rest)
      if (f.kind === 'ground' && vis.pl[f.pl]) { const q = vis.pl[f.pl]; q.trp = f.after.trp; if (f.after.bugs != null) q.bugs = f.after.bugs; if (f.after.hive != null) q.hive = f.after.hive; if (f.res.baseLost) q.base = null; }
      if (f.kind === 'space' || f.kind === 'swarm') { for (const id of (f.res.dDead || f.res.dead || [])) if (sv(id)) sv(id).alive = false; if (f.res.aDead && sv(f.sid)) sv(f.sid).alive = false; }
    }
    function burst(P, n, col, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, v = (0.3 + Math.random()) * (sp || 1); parts.push({ P: P.slice(), V: [Math.cos(a) * v * Math.sqrt(1 - e * e), e * v * 0.6, Math.sin(a) * v * Math.sqrt(1 - e * e)], life: 0, max: 0.6 + Math.random() * 0.6, size: 0.06 + Math.random() * 0.1, col }); } }

    // ---------- the frame ----------
    let last = performance.now(), frozen = false;
    function frame(now) {
      const dt = frozen ? 0 : Math.max(0, Math.min(root.LF_TEST_SPEED ? 0.5 : 0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      const held = hooks.paused && hooks.paused();
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; started.push({ tag: cur.tag, seq: cur.seq, dur: cur.dur / speedK(), at: performance.now() }); if (started.length > 500) started.shift(); cur.start(); }
      if (cur && !held) {
        if (cur.arena && skipAll && arena.on()) arena.stop();
        curT += skipAll && !cur.arena ? cur.dur : dt; cur.tick(Math.min(1, curT / Math.max(0.01, cur.dur)));
        if (curT >= cur.dur) { const c = cur; cur = null; c.tick(1); c.end(); if (!queue.length && !cur) { beat = null; skipAll = false; caption(null); sync(); hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } }
      }
      if (cam.user > 0) cam.user -= dt;
      checkSafe();
      cam.shake *= Math.pow(0.02, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; q.V[0] *= 0.97; q.V[1] *= 0.97; q.V[2] *= 0.97; if (q.life > q.max) parts.splice(i, 1); }
      updateCam(dt);
      if (!lost) { if (arena && arena.on()) arena.frame(dt, held); else { render3D(); render2D(); } }
      root.requestAnimationFrame(frame);
    }
    function frameUniforms(Pg) {
      const U = Pg.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uTime, t); gl.uniform3fv(U.uEye, eye);
      if (U.uRim) gl.uniform3fv(U.uRim, [0.12, 0.16, 0.28]); if (U.uAmb) gl.uniform3fv(U.uAmb, [0.07, 0.075, 0.1]);
    }
    // ---------- drawing the Reach ----------
    let hits = [];
    const visible = P => { const p = project(P); return p && p[0] > -80 && p[0] < vw + 80 && p[1] > -80 && p[1] < vh + 80 ? p : null; };
    function render3D() {
      gl.clearColor(0.01, 0.012, 0.025, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      FOG = [0, 0, 0, 0]; curP = null; drawSky(VPsky); gl.disable(gl.CULL_FACE);
      hits = [];
      if (!vis || !map) return;
      for (const nb of geo.neb) sprite(nb.P, nb.s, nb.c, nb.a); flushSprites();
      { use(PPT); const A = PPT.A; gl.bindBuffer(gl.ARRAY_BUFFER, geo.near.vb); lastBuf = null; gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 28, 12); gl.uniformMatrix4fv(PPT.U.uVP, false, VP); gl.uniform1f(PPT.U.uPx, dpr * 1.25); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, geo.near.n); gl.depthMask(true); gl.disable(gl.BLEND); }
      drawV(geo.disc, ID, WHITE, 'add');
      drawLanes();
      const far = cam.dist > cam.fitDist * 0.62;
      // stars and their glow
      for (const S of map.systems) {
        const P = [S.x, 0, S.z]; if (!visible(P)) continue;
        if (!S.core) drawSphere(PS, SPH_LO, M.mul(M.T(S.x, 0, S.z), M.S(S.starR)), U => { gl.uniform3fv(U.uLC, S.col); gl.uniform1f(U.uSeed, S.id * 3.7); });
        sprite(P, S.core ? 2.2 : S.starR * (far ? 7 : 4.6), S.col, S.core ? 0.35 : far ? 0.85 : 0.6); sprite(P, S.starR * 2.2, [1, 1, 1], far ? 0.7 : 0.45);
        if (!far || S.core) { use(PV); drawV(geo.circle, M.mul(M.T(S.x, -0.01, S.z), M.S(S.r + 0.25)), [S.col[0] * 0.25, S.col[1] * 0.25, S.col[2] * 0.3, 1], 'add'); }
        hits.push(hitFor({ kind: 'system', id: S.id }, P, S.core ? 1.2 : S.starR * 1.6, 18));
      }
      // planets, orbits, and what is on them
      for (const S of map.systems) {
        LP = [S.x, 0, S.z]; LC = S.core ? [0.85, 0.92, 1.0] : S.col; DIRL = 0;
        if (!visible([S.x, 0, S.z]) && !S.planets.some(id => visible(planetPos(id)))) continue;
        for (const id of S.planets) {
          const p = map.planets[id], q = vis.pl[id], P = planetPos(id), owner = q.holder != null ? q.holder : q.base ? q.base.owner : null;
          const oc = owner != null ? hex(pcol(owner)) : [0.5, 0.6, 0.75]; drawV(geo.circle, M.mul(M.T(S.x, -0.005, S.z), M.S(p.orbitV)), owner != null ? [oc[0] * 0.55, oc[1] * 0.55, oc[2] * 0.55, 1] : [0.12, 0.16, 0.24, 1], 'add');
          if (p.kind === 'port') { draw(model('port', portModel), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(t * 0.3), M.S(p.sizeV * 1.3)))); hits.push(hitFor({ kind: 'planet', id }, P, p.sizeV, 16)); continue; }
          if (p.kind === 'core') { draw(model('core', coreModel), M.mul(M.T(S.x, 0, S.z), M.mul(M.Ry(t * 0.05), M.S(0.9)))); sprite([S.x, 1.1, S.z], 0.4, [1, 0.4, 0.3], 0.6 + 0.4 * Math.sin(t * 3)); hits.push(hitFor({ kind: 'planet', id }, [S.x, 0.2, S.z], 1.1, 20)); continue; }
          const known = q.bugs != null, lvl = known ? (q.bugs <= 0 ? 0 : q.bugs <= 4 ? 1 : q.bugs <= 8 ? 2 : 3) : 0, inf = known ? (q.hive > 0 ? 1 : [0, 0.38, 0.64, 0.86][lvl]) : 0, sel = ui.sel && ui.sel.kind === 'planet' && ui.sel.id === id;
          const flash = beat && beat.kind === 'planet' && beat.id === id ? 0.12 + 0.1 * Math.sin(t * 8) : 0;
          const mdl = M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Rz(p.tilt || 0), M.S(p.sizeV)));
          drawSphere(PP, cam.dist < 18 ? SPH : SPH_LO, mdl, U => { gl.uniform3fv(U.uLP, LP); gl.uniform3fv(U.uLC, LC); gl.uniform1f(U.uKind, ['rock', 'ice', 'jungle', 'desert', 'ocean', 'lava', 'gas'].indexOf(p.kind)); gl.uniform1f(U.uSeed, (id * 7.31) % 13); gl.uniform1f(U.uInf, inf); gl.uniform1f(U.uHive, known && q.hive > 0 ? 1 : 0); gl.uniform1f(U.uKnown, known ? 1 : 0); gl.uniform3fv(U.uAtm, ATM[p.kind] || [0.4, 0.6, 1]); gl.uniform1f(U.uHit, flash + (sel ? 0.06 : 0)); gl.uniform1f(U.uSpin, t * 0.12 + id); });
          const sz = p.sizeV, upP = [P[0], P[1] + sz * 0.985, P[2]];
          { const ac = ATM[p.kind] || [0.4, 0.6, 1], hc = inf > 0 ? mix(ac, [1, 0.25, 0.85], inf * 0.8) : ac; sprite(P, sz * 2.7, hc, 0.16 + inf * 0.12); }
          if (p.rings) { flushSprites(); const rm = M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Rz((p.tilt || 0) + 0.32), M.mul(M.Rx(0.18), M.S(sz)))); drawV(geo.gasRing, rm, [LC[0] * 0.9 + 0.1, LC[1] * 0.9 + 0.1, LC[2] * 0.9 + 0.1, 1], 'alpha'); }
          if (q.base) { const down = (known && (q.bugs > 0 || q.hive > 0)) || q.base.down, bs = Math.max(0.2, sz * 0.85), bc = q.base.owner == null ? [0.7, 0.75, 0.85] : hex(pcol(q.base.owner));
            draw(model('base' + (q.base.owner == null ? 'n' : q.base.owner), () => baseModel(q.base.owner == null ? '#9aa4b4' : pcol(q.base.owner))), M.mul(M.T(upP[0], upP[1] - sz * 0.06, upP[2]), M.S(bs)), down ? [0.32, 0.26, 0.3, 1] : null, { hit: down ? [0.22 + 0.2 * Math.max(0, Math.sin(t * 6)), 0.01, 0] : null });
            if (down) { sprite([upP[0], upP[1] + bs * 0.75, upP[2]], 0.16, [1, 0.25, 0.08], 0.5 + 0.5 * Math.max(0, Math.sin(t * 6))); for (let i = 0; i < 7; i++) { const a = t * 0.7 + i * 0.9, r = bs * (0.35 + 0.15 * Math.sin(t * 2 + i)); sprite([upP[0] + Math.cos(a) * r, upP[1] + 0.03, upP[2] + Math.sin(a) * r], 0.05, [0.95, 0.2, 0.75], 0.9); } }
            else { sprite([upP[0], upP[1] + 0.02, upP[2]], bs * 1.6, bc, 0.22); sprite([upP[0] - bs * 0.12, upP[1] + bs * 0.66, upP[2] - bs * 0.28], 0.07, [1, 0.3, 0.2], 0.5 + 0.5 * Math.sin(t * 3 + id)); }
            drawDefences(id, P, sz, q.base); }
          if (q.min > 0) for (let i = 0; i < Math.min(3, q.min); i++) { const a = 0.9 + i * 0.7, e = 0.55; const nrm = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]; draw(model('rig', rigModel), M.mul(M.T(P[0] + nrm[0] * sz, P[1] + nrm[1] * sz, P[2] + nrm[2] * sz), M.mul(M.Ry(-a), M.mul(M.Rz(-e), M.S(sz * 0.6))))); }
          if (q.trp > 0 && owner != null) { const a = -0.8, e = 0.6, nrm = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]; draw(model('camp' + owner, () => campModel(pcol(owner))), M.mul(M.T(P[0] + nrm[0] * sz, P[1] + nrm[1] * sz, P[2] + nrm[2] * sz), M.mul(M.Ry(-a), M.mul(M.Rz(-e), M.S(sz * 0.7))))); }
          if (known && q.hive > 0) { const a = 2.6, e = 0.7, nrm = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]; draw(model('hive', hiveModel), M.mul(M.T(P[0] + nrm[0] * sz, P[1] + nrm[1] * sz, P[2] + nrm[2] * sz), M.mul(M.Ry(-a), M.mul(M.Rz(-e), M.S(sz * 1.25)))), null, { anim: [t, 0, 0, 1], anim2: [0, 0, 0, 0.02] }); sprite([P[0] + nrm[0] * sz * 1.25, P[1] + nrm[1] * sz * 1.25, P[2] + nrm[2] * sz * 1.25], sz * 1.1, [1, 0.3, 0.85], 0.35 + 0.2 * Math.sin(t * 5)); if (root.LFArena && root.LFArena.motherModel) draw(model('mother', root.LFArena.motherModel), M.mul(M.T(P[0], P[1] + sz * 0.9, P[2]), M.mul(M.Ry(t * 0.25 + id), M.S(sz * 0.5))), null, { anim: [t, 0.03, 0.05, 1.3], anim2: [0, 0.8, 0.15, 0.05] }); sprite(P, sz * 3.6, [1, 0.2, 0.75], 0.26 + 0.12 * Math.sin(t * 4)); }
          // the swarm over an infested world: specks circling
          if (known && q.bugs > 0) { const n = Math.min(14, 2 + q.bugs); for (let i = 0; i < n; i++) { const a = t * (0.8 + (i % 3) * 0.3) + i * 2.4, r = sz * (1.35 + 0.25 * Math.sin(i * 1.7 + t)), y = Math.sin(t * 1.3 + i) * sz * 0.5; sprite([P[0] + Math.cos(a) * r, P[1] + y, P[2] + Math.sin(a) * r], 0.035 + 0.02 * (i % 2), [0.9, 0.25, 0.6], 0.9); } }
          // pickets circling in orbit
          if (q.pik > 0 && owner != null) for (let i = 0; i < Math.min(4, q.pik); i++) { const a = -t * 0.6 + i * TAU / Math.min(4, q.pik), r = sz * 1.7; draw(model('e:pik' + owner, () => escortModel('pik', pcol(owner))), M.mul(M.T(P[0] + Math.cos(a) * r, P[1] + 0.05, P[2] + Math.sin(a) * r), M.mul(M.Ry(-a), M.S(0.22)))); }
          if (q.sct > 0 && owner != null) { const a = t * 0.9, r = sz * 1.5; draw(model('e:sct' + owner, () => escortModel('sct', pcol(owner))), M.mul(M.T(P[0] + Math.cos(a) * r, P[1] + 0.12, P[2] + Math.sin(a) * r), M.mul(M.Ry(-a + Math.PI), M.S(0.25)))); }
          if (sel) draw(geo.ringFlat, M.mul(M.T(P[0], -0.01, P[2]), M.S(sz * 1.9)), [1, 0.85, 0.4, 1], { unlit: true });
          if (ui.lit && ui.lit.includes(id)) draw(geo.ringFlat, M.mul(M.T(P[0], -0.012, P[2]), M.S(sz * (1.7 + 0.12 * Math.sin(t * 5)))), [0.4, 1, 0.7, 1], { unlit: true });
          hits.push(hitFor({ kind: 'planet', id }, P, sz, 14));
        }
      }
      // the stations and their escorts
      for (const s of vis.stations) {
        if (!s.alive) continue; const sp = stationPos(s), P = sp.P, S = map.systems[s.sys]; if (!visible(P)) continue;
        LP = [S.x, 0, S.z]; LC = S.core ? [0.85, 0.92, 1] : S.col;
        const mine2 = s.pid === viewer, next = ui.next === s.id, act = ui.active === s.id, bob = Math.sin(t * 1.2 + s.id) * 0.03;
        const SC = 0.48, mdl = M.mul(M.T(P[0], P[1] + bob, P[2]), M.mul(M.Ry(sp.face), M.S(SC)));
        draw(model('st' + s.pid, () => stationModel(pcol(s.pid))), mdl, null, { hit: beat && beat.kind === 'station' && beat.id === s.id ? [0.12 + 0.1 * Math.sin(t * 8), 0.1, 0.05] : act ? [0.05, 0.05, 0.02] : null });
        // engine glow
        const back = M.ap(mdl, [0, 0.02, -1.15]); sprite(back, 0.26, [0.45, 0.85, 1], 0.9); sprite(M.ap(mdl, [0, 0.02, -1.35]), 0.16, [0.3, 0.7, 1], 0.5);
        // running lights: red to port, green to starboard, a white strobe on the mast, the house colour glowing on the flanks
        const blink = (Math.sin(t * 3 + s.id) > 0.2 ? 1 : 0.25), hc = hex(pcol(s.pid));
        sprite(M.ap(mdl, [-0.42, 0.0, -0.1]), 0.09, [1, 0.2, 0.15], blink); sprite(M.ap(mdl, [0.42, 0.0, -0.1]), 0.09, [0.2, 1, 0.4], blink); if (Math.sin(t * 5.3 + s.id * 2) > 0.85) sprite(M.ap(mdl, [0.27, 0.8, -0.47]), 0.2, [1, 1, 1], 1);
        sprite(M.ap(mdl, [0, 0.1, 0.95]), 0.18, hc, 0.5);
        // fighters launching from the hangar mouths, looping round and docking again
        if (!far && (s.ships.car > 0 || s.ships.gun > 0)) for (let i = 0; i < Math.min(4, 1 + s.ships.car * 2 + (s.ships.gun > 0 ? 1 : 0)); i++) {
          const ph = ((t * 0.16 + i * 0.27 + s.id * 0.13) % 1), sd = i % 2 ? 1 : -1, ang = ph * TAU;
          const lp2 = [sd * (0.36 + Math.sin(ang * 0.5) * 1.1), 0.05 + Math.sin(ang) * 0.35, 0.25 + Math.sin(ang) * 0.9 - (1 - Math.cos(ang)) * 0.4];
          const W2 = M.ap(mdl, lp2), W3 = M.ap(mdl, [sd * (0.36 + Math.sin((ang + 0.08) * 0.5) * 1.1), 0.05 + Math.sin(ang + 0.08) * 0.35, 0.25 + Math.sin(ang + 0.08) * 0.9 - (1 - Math.cos(ang + 0.08)) * 0.4]), dv = sub(W3, W2);
          draw(model('e:gun' + s.pid, () => escortModel('gun', pcol(s.pid))), M.mul(M.T(W2[0], W2[1], W2[2]), M.mul(M.Ry(Math.atan2(dv[0], dv[2])), M.S(0.1)))); sprite(W2, 0.05, [0.5, 0.85, 1], 0.8);
        }
        // escorts in a loose formation (up to 8 shown)
        const shown = []; for (const k of ['des', 'car', 'gun', 'pik', 'trp', 'frt', 'min', 'sct']) for (let i = 0; i < s.ships[k] && shown.length < 8; i++) shown.push(k);
        shown.forEach((k, i) => { const side = i % 2 ? 1 : -1, row = Math.floor(i / 2); const lp = [side * (0.75 + row * 0.12), -0.12 + (row % 2) * 0.2, 0.35 - row * 0.5]; const W = M.ap(M.mul(M.T(P[0], P[1] + bob * 1.5, P[2]), M.mul(M.Ry(sp.face), M.S(SC))), lp); draw(model('e:' + k + s.pid, () => escortModel(k, pcol(s.pid))), M.mul(M.T(W[0], W[1] + Math.sin(t * 1.7 + i) * 0.015, W[2]), M.mul(M.Ry(sp.face), M.S(0.3)))); sprite(M.ap(M.mul(M.T(W[0], W[1], W[2]), M.mul(M.Ry(sp.face), M.S(0.3))), [0, 0, -0.36]), 0.07, [0.45, 0.85, 1], 0.8); });
        if (act || next) { draw(geo.ringFlat, M.mul(M.T(P[0], P[1] - 0.22, P[2]), M.S(0.78 + 0.05 * Math.sin(t * 4))), act ? [1, 0.85, 0.35, 1] : [0.45, 0.85, 1, 1], { unlit: true }); }
        if (mine2) sprite(P, 1.3, hex(pcol(s.pid)), 0.12);
        hits.push(hitFor({ kind: 'station', id: s.id }, P, 0.55, 18));
      }
      // jump targets for the active station: a gold beacon at each reachable system
      if (ui.targets) for (const o of ui.targets) { const S = map.systems[o.to], pulse = 0.6 + 0.4 * Math.sin(t * 4); draw(geo.ringThin, M.mul(M.T(S.x, 0.02, S.z), M.S(S.r + 0.45 + 0.06 * pulse)), o.ok ? [1, 0.82, 0.3, 1] : [0.6, 0.4, 0.3, 1], { unlit: true }); sprite([S.x, 0.3, S.z], S.r * 1.4, [1, 0.7, 0.25], 0.08 + 0.05 * pulse); }
      // lingering trails: outbreak jumps, hive spreads, landings (an arc that grows, glows, then fades)
      for (let i = links.length - 1; i >= 0; i--) {
        const L = links[i], k = (t - L.t0) / L.dur; if (k < 0) continue; if (k > 1) { links.splice(i, 1); continue; }
        let A, B; if (L.sid != null) { const s0 = vis.stations[L.sid]; if (!s0) { links.splice(i, 1); continue; } A = stationPos(s0).P; B = up(planetPos(L.pl), map.planets[L.pl].sizeV * 0.8); if (L.rev) [A, B] = [B, A]; } else { A = up(planetPos(L.a), 0.15); B = up(planetPos(L.b), 0.15); }
        const g = clamp((t - L.t0) / Math.max(0.01, L.grow), 0, 1), fade = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1, N = 26;
        for (let j = 0; j <= N; j++) { const u = j / N; if (u > g) break; const Q = lerp3(A, B, u); Q[1] += Math.sin(u * Math.PI) * L.arc; sprite(Q, (L.wide ? 0.13 : 0.07) + 0.04 * (u > g - 0.08 ? 1 : 0), L.col, (L.wide ? 0.75 : 0.55) * fade); if (L.wide && j % 2 === 0) sprite(Q, 0.36, [0.7, 0.1, 0.5], 0.25 * fade); }
        const H2 = lerp3(A, B, g); H2[1] += Math.sin(g * Math.PI) * L.arc; if (g < 1) sprite(H2, 0.28, [1, 0.9, 1], 0.9 * fade);
      }
      // flights (dropships, cargo pods, scouts), bolts, rings, particles
      for (let i = flights.length - 1; i >= 0; i--) { const fl = flights[i], k = (t - fl.t0) / fl.dur; if (k < 0) continue; if (k > (fl.back ? 2 : 1)) { flights.splice(i, 1); continue; } const kk = fl.back && k > 1 ? 2 - k : k, e = ease(Math.min(1, kk)); const P = lerp3(fl.A, fl.B, e); P[1] += Math.sin(e * Math.PI) * (fl.arc || 0.35); if (fl.hitAt != null && k >= 0.98 && !fl.hitDone) { fl.hitDone = true; burst(planetPos(fl.hitAt), fl.shock ? 34 : 16, [1, 0.25, 0.8], fl.shock ? 1.5 : 0.9); rings.push({ P: planetPos(fl.hitAt), t0: t, dur: 0.8, r0: 0.1, r1: fl.shock ? 1.8 : 0.9, col: [1, 0.25, 0.8] }); if (fl.shock) { rings.push({ P: planetPos(fl.hitAt), t0: t + 0.12, dur: 0.9, r0: 0.1, r1: 1.2, col: [1, 0.6, 0.9] }); cam.shake = Math.max(cam.shake, 3); label('+bugs', up(planetPos(fl.hitAt), 0.55), '#ff9ae6', 1.6); } } if (fl.crate) { draw(model('crate', crateModel), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(t * 2 + i), M.S(1.5))), null); sprite(P, 0.2, [1, 0.8, 0.35], 0.55); for (let j = 1; j < 5; j++) { const e2 = Math.max(0, e - j * 0.04), Q = lerp3(fl.A, fl.B, e2); Q[1] += Math.sin(e2 * Math.PI) * (fl.arc || 0.35); sprite(Q, 0.07, [1, 0.75, 0.3], 0.5 - j * 0.08); } } else if (fl.ship) { const d = sub(fl.B, fl.A); draw(model('e:trp' + 0, () => escortModel('trp', '#cfd8e6')), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(Math.atan2(d[0], d[2])), M.S(0.38))), [fl.col[0] * 0.5 + 0.5, fl.col[1] * 0.5 + 0.5, fl.col[2] * 0.5 + 0.5, 1]); sprite(P, 0.16, [1, 0.85, 0.55], 0.9); for (let j = 1; j < 6; j++) { const e2 = Math.max(0, e - j * 0.035), Q = lerp3(fl.A, fl.B, e2); Q[1] += Math.sin(e2 * Math.PI) * (fl.arc || 0.35); sprite(Q, 0.09 * (1 - j * 0.12), fl.col, 0.6); } } else { sprite(P, fl.size * 1.6, fl.col, 0.9); if (fl.stream) for (let j = 1; j < 7; j++) { const e2 = Math.max(0, e - j * 0.05), Q = lerp3(fl.A, fl.B, e2); Q[1] += Math.sin(e2 * Math.PI) * (fl.arc || 0.35); sprite(Q, fl.size * (1 - j * 0.1), fl.col, 0.55); } } }
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], k = (t - r.t0) / r.dur; if (k < 0) continue; if (k > 1) { rings.splice(i, 1); continue; } const rr = lerp(r.r0, r.r1, easeOut(k)); drawV(geo.circle, M.mul(M.T(r.P[0], r.P[1] + 0.02, r.P[2]), M.S(rr)), [r.col[0] * (1 - k), r.col[1] * (1 - k), r.col[2] * (1 - k), 1], 'add'); drawV(geo.circle, M.mul(M.T(r.P[0], r.P[1] + 0.02, r.P[2]), M.S(rr * 0.97)), [r.col[0] * (1 - k) * 0.6, r.col[1] * (1 - k) * 0.6, r.col[2] * (1 - k) * 0.6, 1], 'add'); }
      for (const q of parts) { const k = q.life / q.max; sprite(q.P, q.size * (1 - k * 0.5), q.col, 1 - k); }
      flushSprites();
    }
    const ATM = { rock: [0.5, 0.45, 0.4], ice: [0.6, 0.85, 1.0], jungle: [0.4, 0.75, 1.0], desert: [1.0, 0.7, 0.4], ocean: [0.35, 0.65, 1.0], lava: [1.0, 0.4, 0.15], gas: [1.0, 0.85, 0.6] };
    function drawDefences(id, P, sz, b) {
      const d = b.def; let k = 0;
      for (let i = 0; i < d.plat; i++) { const a = t * 0.35 + i * Math.PI + id; draw(model('plat', platformModel), M.mul(M.T(P[0] + Math.cos(a) * sz * 1.9, P[1] + 0.12, P[2] + Math.sin(a) * sz * 1.9), M.mul(M.Ry(t * 0.5), M.S(0.6)))); k++; }
      for (let i = 0; i < d.gun; i++) { const a = -t * 0.5 + i * TAU / Math.max(1, d.gun) + 1; draw(model('gunpod', gunPodModel), M.mul(M.T(P[0] + Math.cos(a) * sz * 1.45, P[1] + 0.05, P[2] + Math.sin(a) * sz * 1.45), M.mul(M.Ry(-a), M.S(0.9)))); }
      for (let i = 0; i < d.sil; i++) { const a = 2.2 + i * 0.6, e = 0.9, nrm = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]; draw(model('silo', siloModel), M.mul(M.T(P[0] + nrm[0] * sz, P[1] + nrm[1] * sz, P[2] + nrm[2] * sz), M.mul(M.Ry(-a), M.mul(M.Rz(-e), M.S(sz * 0.9))))); }
      for (let i = 0; i < d.mine * 6; i++) { const a = t * 0.15 + i * TAU / (d.mine * 6), r = sz * 2.2; sprite([P[0] + Math.cos(a) * r, P[1] + 0.02 * Math.sin(i), P[2] + Math.sin(a) * r], 0.04, [1, 0.25, 0.2], 0.5 + 0.5 * Math.sin(t * 5 + i)); }
      if (d.shd > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); draw(SPH_LO, M.mul(M.T(P[0], P[1], P[2]), M.S(sz * 1.3)), [0.05, 0.13, 0.22, 1], { unlit: false, glow: 0, hit: [0.01, 0.03 + 0.02 * Math.sin(t * 2 + id), 0.06] }); gl.depthMask(true); gl.disable(gl.BLEND); }
      void k;
    }
    function drawLanes() {
      use(PLN); const A = PLN.A; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      const tg = ui.targets ? ui.targets.map(o => o.to) : [], from = ui.from;
      for (const L of geo.lanes) {
        gl.bindBuffer(gl.ARRAY_BUFFER, L.vb); lastBuf = null; gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(A.aU, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.ib);
        const hot = from != null && ((L.a === from && tg.includes(L.b)) || (L.b === from && tg.includes(L.a))) || (from != null && tg.some(x => (L.a === x || L.b === x) && ui.targets.find(o => o.to === x && o.via != null && (o.via === L.a || o.via === L.b))));
        const core = map.systems[L.a].core || map.systems[L.b].core;
        gl.uniform4fv(PLN.U.uCol, hot ? [1, 0.78, 0.32, 1] : core ? [0.55, 0.75, 1, 0.55] : [0.35, 0.72, 1, 0.6]); gl.uniform1f(PLN.U.uLen, L.len); gl.uniform1f(PLN.U.uFlow, L.a < L.b ? 1 : -1);
        gl.drawElements(gl.TRIANGLES, L.n, gl.UNSIGNED_SHORT, 0);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function hitFor(h, P, r, minPx) { const p = project(P); if (!p) return { x0: -9, x1: -9, y0: -9, y1: -9, d: 1e9 }; const R = Math.max(minPx, r * p[2] * 1.15); return Object.assign({ x0: p[0] - R, x1: p[0] + R, y0: p[1] - R, y1: p[1] + R, ax: p[0], ay: p[1], d: p[3] }, h); }

    // ---------- the 2D layer: labels, badges, the relay, the beat ----------
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); if (!vis || !map) return;
      const placed = blockedR.map(b => ({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 }));
      const free = (x0, y0, x1, y1) => !placed.some(b => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0) && x0 > 2 && y0 > 2 && x1 < vw - 2 && y1 < vh - 2;
      const near = cam.dist < cam.fitDist * 0.6, phone = vw < 560;
      const tag = (cx, cy, lines, opt) => {
        // a name plate with up to three lines; tries above, below, right, left (opt.below: below first); drops it if no
        // room (opt.must places it anyway). opt.lineColors colours lines 2 and 3.
        const fs = opt.fs || 12, ws = lines.map((ln, i) => { ctx.font = `${i ? 600 : 700} ${i ? fs - 1 : fs}px ${FONT}`; return ctx.measureText(ln).width; });
        const W = Math.max(...ws) + 14, H = fs + 9 + (lines.length - 1) * (fs + 1), off = opt.off || 14;
        const tries = opt.below ? [[cx - W / 2, cy + off], [cx + off, cy - H / 2], [cx - off - W, cy - H / 2], [cx - W / 2, cy - off - H]] : [[cx - W / 2, cy - off - H], [cx - W / 2, cy + off], [cx + off, cy - H / 2], [cx - off - W, cy - H / 2]];
        for (const [x, y] of tries) if (free(x, y, x + W, y + H) || opt.must) {
          placed.push({ x0: x, x1: x + W, y0: y, y1: y + H });
          rr(x, y, W, H, 6); ctx.fillStyle = opt.bg || 'rgba(6,10,22,.78)'; ctx.fill(); if (opt.edge) { ctx.strokeStyle = opt.edge; ctx.lineWidth = opt.edgeW || 1.5; ctx.stroke(); }
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          lines.forEach((ln, i) => { ctx.font = `${i ? 600 : 700} ${i ? fs - 1 : fs}px ${FONT}`; ctx.fillStyle = i === 0 ? opt.color || '#e8f0ff' : (opt.lineColors && opt.lineColors[i]) || opt.sub || '#9fb3d1'; ctx.fillText(ln, x + 7, y + 4 + i * (fs + 1) + (i ? 1 : 0)); });
          return true;
        }
        return false;
      };
      const H2 = root.LFHelp, LVC = { ok: '#ffd36b', warn: '#ffb36b', danger: '#ff7a6a' };
      const mineLine = id => { if (!H2 || viewer == null) return null; const w = H2.worldStatus(vis, viewer, id); return w.kind ? w : null; };
      // an outbreak washes the screen's edges red for a moment
      if (t - alarm < 2.2) { const a = (1 - (t - alarm) / 2.2) * (0.55 + 0.45 * Math.sin((t - alarm) * 12)); const g = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.3, vw / 2, vh / 2, Math.max(vw, vh) * 0.72); g.addColorStop(0, 'rgba(255,0,80,0)'); g.addColorStop(1, `rgba(255,20,110,${0.42 * a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh); }
      // the beat ring first (it matters most)
      drawBeat();
      // the viewer's relay: numbered badges and a dotted line in relay order
      if (viewer != null && vis.players[viewer] && !vis.players[viewer].out) {
        const me = vis.players[viewer], ids = me.relay.filter(id => vis.stations[id] && vis.stations[id].alive), pts = ids.map(id => project(up(stationPos(vis.stations[id]).P, 0.1)));
        ctx.save(); ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t * 14; ctx.strokeStyle = me.color + '88'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of pts.concat(pts.length > 1 ? [pts[0]] : [])) { if (!p) continue; if (first) { ctx.moveTo(p[0], p[1]); first = false; } else ctx.lineTo(p[0], p[1]); } ctx.stroke(); ctx.restore();
      }
      // stations: name plates (the active one first)
      const ss = vis.stations.filter(s => s.alive).sort((a, b) => (b.id === ui.active ? 2 : 0) + (b.pid === viewer ? 1 : 0) - (a.id === ui.active ? 2 : 0) - (a.pid === viewer ? 1 : 0));
      for (const s of ss) {
        const p = project(up(stationPos(s).P, 0.25)); if (!p || p[0] < 0 || p[0] > vw || p[1] < 0 || p[1] > vh) continue;
        const P2 = vis.players[s.pid], relayN = P2.relay.indexOf(s.id), n = LF.sumShips(s.ships);
        const l1 = `${s.pid === viewer && relayN >= 0 ? '①②③④⑤⑥⑦⑧'[relayN] + ' ' : ''}${s.name}`, l2 = near || s.id === ui.active ? `${n} ships · ⛽${s.fuel} · ${Math.round(100 * s.hull / LF.STATION.hull)}%` : null;
        if (far2() && s.pid !== viewer && s.id !== ui.active && phone) { ctx.fillStyle = P2.color; ctx.beginPath(); ctx.arc(p[0], p[1] - 10, 4, 0, TAU); ctx.fill(); continue; }
        tag(p[0], p[1], l2 ? [l1, l2] : [l1], { fs: phone ? 11 : 12, edge: P2.color, edgeW: s.id === ui.active ? 3 : 1.5, color: '#fff', bg: s.id === ui.active ? 'rgba(40,32,8,.9)' : 'rgba(6,10,22,.8)', off: 12, must: s.id === ui.active });
      }
      // systems: names (always) with a note for the Core and ports
      for (const S of map.systems) {
        const p = project([S.x, 0, S.z]); if (!p) continue; const y = project([S.x, 0, S.z + S.r + 0.3]);
        const yy = Math.max(p[1] + 10, y ? y[1] : p[1] + 20);
        ctx.font = `800 ${phone ? 12 : 14}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; const w = ctx.measureText(S.name.toUpperCase()).width + 12;
        if (!free(p[0] - w / 2, yy, p[0] + w / 2, yy + 18) && !S.core) continue; placed.push({ x0: p[0] - w / 2, x1: p[0] + w / 2, y0: yy, y1: yy + 18 });
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(S.name.toUpperCase(), p[0] + 1, yy + 1); ctx.fillStyle = S.core ? '#bfe6ff' : '#e9f2ff'; ctx.fillText(S.name.toUpperCase(), p[0], yy);
        const myYard = !S.core && viewer != null && LF.myBaseIn(vis, viewer, S.id), notes = [];
        if (S.core) notes.push([phone ? '🛒 shipyard · sells ore' : '🛒 shipyard · ⛽ fuel · sells ore', '#8fd8ff']); else if (S.port) notes.push([phone ? '⛽ port · sells ore' : '⛽ trade port · sells ore', '#8fb6d8']);
        if (myYard) notes.push([phone ? '🛒 your yard' : '🛒 your shipyard · ⛽ free', pcol(viewer)]);
        // the notes under a system's name (shipyard, port, your yard) keep clear of the plates like every other label
        let nn = 0, ix = p[0] + w / 2 + 1; for (const [n, c] of notes) { ctx.font = `700 ${phone ? 10 : 11}px ${FONT}`; const w2 = ctx.measureText(n).width + 8, y1 = yy + 16 + nn * 13;
          // no room for the words: the icon alone (🛒 or ⛽) just right of the name, if that fits
          if (!free(p[0] - w2 / 2, y1, p[0] + w2 / 2, y1 + 13)) { const ic = n.split(' ')[0], iw = ctx.measureText(ic).width + 4; if (free(ix, yy, ix + iw, yy + 15)) { placed.push({ x0: ix, x1: ix + iw, y0: yy, y1: yy + 15 }); ctx.textAlign = 'left'; ctx.fillStyle = c; ctx.fillText(ic, ix + 2, yy + 1); ctx.textAlign = 'center'; ix += iw; } continue; } placed.push({ x0: p[0] - w2 / 2, x1: p[0] + w2 / 2, y0: y1, y1: y1 + 13 }); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(n, p[0] + 1, y1 + 1); ctx.fillStyle = c; ctx.fillText(n, p[0], y1); nn++; }
        // the board readout: one pip a world. Filled in its holder's colour (a square for a base), ringed in magenta by
        // its bug level (thicker = worse; dashed = unscouted), a magenta crown dot for a hive mother
        if (!S.core && !near) {
          const ws = S.planets.filter(id => map.planets[id].kind !== 'port' && map.planets[id].kind !== 'core'), r0 = phone ? 4.5 : 5.5, gap = r0 * 2 + 5, y0 = yy + 24 + nn * 13 + r0, x0 = p[0] - (ws.length - 1) * gap / 2;
          if (free(x0 - r0 - 3, y0 - r0 - 4, x0 + (ws.length - 1) * gap + r0 + 3, y0 + r0 + 3)) {
            placed.push({ x0: x0 - r0 - 3, x1: x0 + (ws.length - 1) * gap + r0 + 3, y0: y0 - r0 - 4, y1: y0 + r0 + 3 });
            ws.forEach((id, i) => { const q = vis.pl[id], x = x0 + i * gap, own = q.base ? q.base.owner : q.holder, lv = q.bugs == null ? -1 : q.bugs <= 0 ? 0 : q.bugs <= 4 ? 1 : q.bugs <= 8 ? 2 : 3;
              ctx.beginPath(); if (q.base) ctx.rect(x - r0, y0 - r0, r0 * 2, r0 * 2); else ctx.arc(x, y0, r0, 0, TAU);
              ctx.fillStyle = own != null ? pcol(own) : 'rgba(20,28,48,.9)'; ctx.fill();
              ctx.save(); if (lv < 0) { ctx.setLineDash([2, 2]); ctx.strokeStyle = 'rgba(170,190,220,.7)'; ctx.lineWidth = 1.2; } else if (lv === 0) { ctx.strokeStyle = 'rgba(150,200,255,.55)'; ctx.lineWidth = 1.2; } else { ctx.strokeStyle = '#ff5adf'; ctx.lineWidth = 1 + lv; } ctx.stroke(); ctx.restore();
              if (q.hive > 0) { ctx.fillStyle = '#ff7ae6'; ctx.beginPath(); ctx.arc(x, y0 - r0 - 3, 2.6, 0, TAU); ctx.fill(); }
              if (q.base && (q.base.down || q.bugs > 0)) { ctx.strokeStyle = '#ff6a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - r0, y0 - r0); ctx.lineTo(x + r0, y0 + r0); ctx.stroke(); }
              // a base site: a small gold roof under the pip
              if (map.planets[id].site && !q.base) { ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.moveTo(x - 3.5, y0 + r0 + 6); ctx.lineTo(x, y0 + r0 + 2.5); ctx.lineTo(x + 3.5, y0 + r0 + 6); ctx.closePath(); ctx.fill(); } });
            // your mining here: one line a world (⛏ +2/round · stockpile 4, or why it isn't digging), in warning colours
            const ml = ws.map(id => [id, mineLine(id)]).filter(x => x[1]);
            if (ml.length) {
              const one = ml.length === 1, worst = ml.some(x => x[1].level === 'danger') ? 'danger' : ml.some(x => x[1].level === 'warn') ? 'warn' : 'ok';
              const lines = one ? [`${map.planets[ml[0][0]].name}`, ml[0][1].text] : [`⛏ ${ml.length} worlds`, ...ml.slice(0, 2).map(([id, w]) => `${map.planets[id].name.split(' ').pop()}: ${w.text}`)];
              tag(p[0], y0 + r0 + 3, lines, { fs: phone ? 10 : 11, off: 4, below: true, edge: LVC[worst], color: LVC[worst], lineColors: [null].concat(one ? [LVC[ml[0][1].level]] : ml.slice(0, 2).map(x => LVC[x[1].level])), bg: 'rgba(14,10,4,.82)' });
            }
          }
        }
      }
      // planets close up: name, bugs, holder, troops, miners, base
      if (near) for (const S of map.systems) for (const id of S.planets) {
        const pl = map.planets[id]; if (pl.kind === 'core') continue; const q = vis.pl[id], P = planetPos(id), p = project(P); if (!p || p[0] < 0 || p[0] > vw || p[1] < 0 || p[1] > vh) continue;
        const owner = q.holder != null ? q.holder : q.base ? q.base.owner : null; const parts2 = [];
        if (pl.kind !== 'port') { { const lv = q.bugs == null ? null : q.bugs <= 0 ? 0 : q.bugs <= 4 ? 1 : q.bugs <= 8 ? 2 : 3; parts2.push(lv == null ? '🪲?' : lv > 0 ? `🪲${q.bugs} ${'●'.repeat(lv)}${'○'.repeat(3 - lv)}` : '✓ clear'); } if (q.hive > 0) parts2.push('👑'); if (q.trp) parts2.push(`🪖${q.trp}`); if (q.min) parts2.push(`⛏${q.min}`); if (q.pik) parts2.push(`🛡${q.pik}`); if (q.base) parts2.push(q.bugs > 0 || q.hive > 0 ? '🏠⚠' : '🏠'); else if (pl.site) parts2.push('🏗site'); }
        const ml = pl.kind !== 'port' ? mineLine(id) : null, lines = [pl.name, parts2.join(' ')]; if (ml) lines.push(ml.text);
        const ok = tag(p[0], p[1], lines, { fs: phone ? 10 : 11, off: Math.max(10, pl.sizeV * p[2] * 1.1), edge: ml && ml.level !== 'ok' ? LVC[ml.level] : owner != null ? pcol(owner) : null, edgeW: ml && ml.level === 'danger' ? 2.5 : 1.5, sub: q.bugs > 0 || q.hive > 0 ? '#ffb3ea' : '#a9c2e0', lineColors: [null, null, ml ? LVC[ml.level] : null] });
        if (!ok) { ctx.fillStyle = owner != null ? pcol(owner) : 'rgba(200,220,255,.5)'; ctx.beginPath(); ctx.arc(p[0], p[1] + pl.sizeV * p[2] + 6, 3, 0, TAU); ctx.fill(); }
      }
      // floating labels from the beats
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; } const p = project(l.P); if (!p) continue;
        const a = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1; ctx.globalAlpha = a; ctx.font = `800 ${l.big ? 16 : 13}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        // floating words never sit on each other (or on the plates): step up until there is room
        let y = p[1] - 18 - k * 18; const w = ctx.measureText(l.text).width + 16; for (let tries = 0; tries < 6 && placed.some(b => p[0] - w / 2 < b.x1 && p[0] + w / 2 > b.x0 && y - 12 < b.y1 && y + 12 > b.y0); tries++) y -= 27; placed.push({ x0: p[0] - w / 2, x1: p[0] + w / 2, y0: y - 12, y1: y + 12 }); rr(p[0] - w / 2, y - 12, w, 24, 12); ctx.fillStyle = 'rgba(6,10,22,.82)'; ctx.fill(); ctx.strokeStyle = l.color; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = l.color; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1;
      }
    }
    const far2 = () => cam.dist > cam.fitDist * 0.62;
    function drawBeat() {
      if (!beat) return; const b = beat, pulse = 0.5 + 0.5 * Math.sin(t * 7);
      let P = null; if (b.kind === 'station' && vis.stations[b.id]) P = stationPos(vis.stations[b.id]).P; else if (b.kind === 'planet') P = planetPos(b.id); if (!P) return;
      const c = project(P); if (!c) return; const R = Math.max(22, (b.kind === 'planet' ? map.planets[b.id].sizeV : 0.45) * c[2] * 1.5) + 5 * pulse;
      ctx.lineWidth = 4; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (b.path) { const k = Math.min(1, (t - b.t0) / 0.6); ctx.save(); ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); const pts = b.path.map(id => project(sysPos(id))); const segs = pts.length - 1; let drawn2 = 0; for (let i = 0; i < pts.length; i++) { if (!pts[i]) continue; if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else { const u = Math.min(1, Math.max(0, k * segs - (i - 1))); const q = [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]; ctx.lineTo(q[0], q[1]); drawn2++; } } ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore(); const e = pts[pts.length - 1]; if (e && k >= 1) { ctx.lineWidth = 4; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.arc(e[0], e[1], 26 + 4 * pulse, 0, TAU); ctx.stroke(); } void drawn2; }
      if (b.from != null && vis.stations[b.from]) { const a = project(stationPos(vis.stations[b.from]).P); if (a) { ctx.save(); ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineWidth = 3; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore(); } }
      if (b.text) { ctx.font = `800 14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(b.text).width + 20, y = c[1] - R - 22; rr(c[0] - w / 2, y - 13, w, 26, 13); ctx.fillStyle = 'rgba(8,14,30,.92)'; ctx.fill(); ctx.strokeStyle = b.color; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(b.text, c[0], y + 1); }
    }

    // ---------- input ----------
    function hit(sx, sy) {
      if (arena && arena.on()) return null;
      const order = { station: 0, planet: 1, system: 2 };
      let best = null, bs = 1e9; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) { const sc = Math.hypot(sx - b.ax, sy - b.ay) / Math.max(1, (b.x1 - b.x0) / 2) + order[b.kind] * 0.35 + b.d * 0.002; if (sc < bs) { bs = sc; best = b; } }
      return best ? { kind: best.kind, id: best.id } : null;
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 5; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 5; const s = 2 * cam.dist * Math.tan(fovy / 2) / vh, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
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
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (arena && arena.on()) arena.zoom(pinch.d / Math.max(1, d)); else { zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); } pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; clearTimeout(down.lp); }
        if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (arena && arena.on()) arena.drag(dx, dy); else if (down.pan) panBy(dx, dy); else { cam.home = false; cam.user = 5; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.25, 1.52); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 70) return; hoverT = now; hooks.hover(hit(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const d = down; down = null; if (d) clearTimeout(d.lp); if (!d || d.moved || d.long) return;
      const [sx, sy] = local(e);
      if (arena && arena.on()) return;
      const h = hit(sx, sy);
      if (busy() && hooks.tapWhileBusy && hooks.tapWhileBusy()) { if (cur && !cur.arena) curT = cur.dur; return; }
      hooks.onTap && hooks.onTap(h, sx, sy, e.pointerType !== 'mouse');
    });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(null); });
    ov.addEventListener('wheel', e => { e.preventDefault(); if (arena && arena.on()) arena.zoom(Math.exp(e.deltaY * 0.0012)); else zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    const TILTS = [0.5, 0.95, 1.4];
    // ---------- the engine room for the arena ----------
    const E = { gl, ctx, M, model, mesh, draw, sprite, flushSprites, drawSphere, PP, SPH, SPH_LO, use, PO, drawSky: () => drawSky(VPsky), project: p => project(p), get vw() { return vw; }, get vh() { return vh; }, get dpr() { return dpr; }, get t() { return t; }, get blocked() { return blockedR; },
      setCam: (e, c, fov) => { const V = M.mul(M.persp(fov || 0.8, vw / vh, 0.05, 400), M.look(e, c, [0, 1, 0])); VP = V; IVP = M.inv(V); eye = e; const fwd = norm(sub(c, e)); camR = norm(cross(fwd, [0, 1, 0])); camU = cross(camR, fwd); VPsky = M.mul(M.persp(fov || 0.8, vw / vh, 1, 2000), M.look([0, 0, 0], fwd, [0, 1, 0])); curP = null; },
      light: (lp, lc, dirl) => { LP = lp; LC = lc; DIRL = dirl ? 1 : 0; }, fog: f => { FOG = f || [0, 0, 0, 0]; }, drawV: (...a) => drawV(...a), vmesh: (...a) => vmesh(...a), PV, sys: id => map && map.systems[id], snd, headline, caption, hooks, pcol, escortModel, stationModel, hex, rgb, FONT, rr: (...a) => rr(...a), speedK, get skipAll() { return skipAll; } };
    if (root.LFArena) arena = root.LFArena.create(E);
    resize(); root.requestAnimationFrame(frame);
    return {
      cam, setState, busy, resize, sync, is3D: true,
      setUI: u => { ui = u || {}; },
      skip: all => { if (all) skipAll = true; else if (cur) { if (cur.arena && arena.on()) arena.stop(); else curT = cur.dur; } },
      skipping: () => skipAll,
      botWait: () => busy(),
      zoom: f => zoomTo(cam.ty.dist / f), rotate: d => { cam.home = false; cam.user = 2; cam.ty.yaw += d; },
      tilt: () => { cam.home = false; cam.user = 2; const i = TILTS.findIndex(x => x > cam.ty.pitch + 0.05); cam.ty.pitch = TILTS[i < 0 ? 0 : i]; return cam.ty.pitch; },
      home: () => { if (arena && arena.on()) arena.home(); else home(); }, flySys: id => { cam.user = 0; focusSys(id, true); }, flyPlanet: id => { cam.user = 0; const P = planetPos(id); focus(P, 4.5, true); },
      flyStation: id => { cam.user = 0; if (vis && vis.stations[id]) focusSys(vis.stations[id].sys, true); },
      arenaOn: () => !!(arena && arena.on()), arenaSkip: () => { if (arena && arena.on()) arena.stop(); },
      hitAt: hit,
      _debug: { vis: () => vis, project, planetXY: id => { const p = project(planetPos(id)); return p && [p[0], p[1]]; }, stationP: id => { const s = vis && vis.stations[id]; return s ? stationPos(s).P : null; }, stationXY: id => { const s = vis && vis.stations[id]; if (!s) return null; const p = project(stationPos(s).P); return p && [p[0], p[1]]; }, sysXY: id => { const p = project(sysPos(id)); return p && [p[0], p[1]]; },
        freeze: on => { frozen = !!on; }, view: (yaw, pitch, dist, x, z) => { cam.home = false; cam.user = 1e9; Object.assign(cam.ty, { yaw, pitch, dist }); if (x != null) { cam.ty.tx = x; cam.ty.tz = z; } Object.assign(cam, { yaw, pitch, dist, tx: cam.ty.tx, tz: cam.ty.tz }); }, release: () => { cam.user = 0; },
        hits: () => hits.slice(), started: () => started.slice(), cur: () => cur && cur.tag, queue: () => queue.length, cam: () => cam, fitDist: () => cam.fitDist, arena: () => arena, map: () => map }
    };
  }

  root.LFKit = { M, Builder, rgb, hex, shade, mix, clamp, smooth, ease, easeOut, lerp, lerp3, hash2, fbm, noise, norm, sub, cross, dot, C, TAU, engines, turret, escortModel, stationModel, baseModel, PREC };
  root.LFRender = { create(canvas, hooks) { try { return Renderer(canvas, hooks); } catch (e) { console.error(e); return null; } } };
})(window);
