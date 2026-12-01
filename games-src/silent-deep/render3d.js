/* Silent Deep: the sea in real 3D (WebGL 1, no libraries). One world, drawn two ways:
 *  - the Nautilus's side: a Victorian cut-away diorama in a brass frame: the sea floor (rocks, a trench, kelp, a wreck,
 *    volcanic vents, the sunken city), the water as glass, the Nautilus with its lamps lit, what it can see, bearings to
 *    what it can only hear, and a 🔭 viewport (a brass porthole at the bow);
 *  - the fleet's side: a holographic buoy grid (A-I, 1-9) over the same sea: the ships, the buoys, ripple readings
 *    with their headings, ping blips, HIT/MISS squares. Nothing under the water is ever drawn on that side.
 * Everything plays from the side's own view (SD.alienView / SD.subView): each new turn record plays beat by beat
 * (the pick, the target, then the move; then pings, salvos, readings). Drag to orbit, pinch/wheel to zoom, two fingers
 * or right-drag to pan; the 🎯 button resets the view. API: SDRender3D.Renderer(canvas, hooks) (null without WebGL). */
(function (root) {
  'use strict';
  const SD = root.SD, TAU = Math.PI * 2;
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
  // flat-shaded triangle builder: 10 floats a vertex (position, normal, colour, material: 0 painted, 1 metal, 2 glowing, 3 glossy)
  function Builder() {
    // material channel: mat (0 painted, 1 metal, 2 glowing, 3 glossy alien) + 4 * anim (0 none, 1 squid arms, 2 serpent wave, 3 jelly pulse,
    // 4 the screw, 5 buoy bob, 6 kelp sway, 8 squid mantle);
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
      seg(a, c, r0, r1, col, n, noCap) { const dv = sub(c, a), L = Math.hypot(dv[0], dv[1], dv[2]) || 1e-6, yaw = Math.atan2(dv[0], dv[2]), pitch = Math.atan2(Math.hypot(dv[0], dv[2]), dv[1]); n = n || 6; b.push(M.mul(M.T(a[0], a[1], a[2]), M.mul(M.Ry(yaw), M.Rx(pitch)))); for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, N0 = [Math.cos(a0), 0, Math.sin(a0)], N1 = [Math.cos(a1), 0, Math.sin(a1)], p0 = [N0[0] * r0, 0, N0[2] * r0], p1 = [N1[0] * r0, 0, N1[2] * r0], q0 = [N0[0] * r1, L, N0[2] * r1], q1 = [N1[0] * r1, L, N1[2] * r1]; b.triN(p1, p0, q0, N1, N0, N0, col); b.triN(p1, q0, q1, N1, N0, N1, col); if (r1 > 0.004 && !noCap) b.tri([0, L, 0], q1, q0, shade(col, 1.05)); } b.pop(); },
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
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;

  // ---------- the world: game units (0..90) to world units (one square = one unit, centre at 0) ----------
  const WX = x => (x - 45) / 10, WZ = y => (y - 45) / 10;
  const GX = X => X * 10 + 45, GY = Z => Z * 10 + 45;
  const DY = { surface: 0, shallow: -0.36, deep: -0.92 };
  const P3 = (p, depth) => [WX(p.x), depth == null ? 0 : DY[depth], WZ(p.y)];
  const HALF = 4.5, EXT = 1.6; // the board, and the diorama's rim beyond it
  const BASE = { '.': -1.5, T: -2.45, K: -1.42, W: -1.55, V: -1.38, C: -1.6, R: -1.2, X: -1.9 };
  function makeFloor(v) {
    const sqH = (c, r) => (c < 0 || r < 0 || c > 8 || r > 8) ? BASE.X : BASE[v.terr[r * 9 + c]] != null ? BASE[v.terr[r * 9 + c]] : BASE['.'];
    const harb = v.harbours.map(h => ({ X: h.c - 4, Z: h.r - 4, side: h.c === 0 ? 'w' : h.c === 8 ? 'e' : 'n' }));
    return function floorAt(X, Z) {
      const gx = X + 4.5, gz = Z + 4.5, c0 = Math.floor(gx - 0.5), r0 = Math.floor(gz - 0.5), fx = smooth(0, 1, gx - 0.5 - c0), fz = smooth(0, 1, gz - 0.5 - r0);
      let h = lerp(lerp(sqH(c0, r0), sqH(c0 + 1, r0), fx), lerp(sqH(c0, r0 + 1), sqH(c0 + 1, r0 + 1), fx), fz);
      h += (fbm(X * 1.3 + 7, Z * 1.3 + 3) - 0.5) * 0.28;
      // rock spires rise into islets
      const c = Math.floor(gx), r = Math.floor(gz);
      if (c >= 0 && r >= 0 && c < 9 && r < 9) for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        const cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc > 8 || rr > 8 || v.terr[rr * 9 + cc] !== 'R') continue;
        const d = Math.hypot(gx - cc - 0.5, gz - rr - 0.5); h = Math.max(h, -1.5 + 2.0 * (1 - smooth(0.12, 0.62, d)) + fbm(X * 4, Z * 4) * 0.25 * (1 - smooth(0.2, 0.6, d)));
      }
      // the land beyond the board: headlands around each harbour mouth, deep water elsewhere
      const out = Math.max(Math.abs(X) - HALF, Math.abs(Z) - HALF);
      if (out > 0) {
        h = lerp(h, -2.0, smooth(0, 0.6, out));
        for (const hb of harb) {
          let along, beyond; if (hb.side === 'w') { along = Z - hb.Z; beyond = -X - HALF; } else if (hb.side === 'e') { along = Z - hb.Z; beyond = X - HALF; } else { along = X - hb.X; beyond = -Z - HALF; }
          if (beyond < -0.2) continue;
          const span = 1 - smooth(1.6, 2.6, Math.abs(along)), cove = 1 - smooth(0.18, 0.42, Math.abs(along)) * (1 - smooth(0.9, 1.3, beyond));
          const land = span * smooth(-0.15, 0.25, beyond) * (1 - cove * 0.98);
          h = Math.max(h, lerp(h, 0.28 + fbm(X * 2, Z * 2) * 0.35 + smooth(0.3, 1.4, beyond) * 0.25, land));
        }
      }
      return h;
    };
  }

  // ---------- models (bow / front toward +z, about one unit long; scaled when drawn) ----------
  const C = { brass: rgb(222, 172, 78), brassD: rgb(150, 104, 40), iron: rgb(100, 108, 112), ironL: rgb(136, 142, 144), ironD: rgb(74, 80, 86), copper: rgb(176, 96, 56), lamp: rgb(255, 214, 140), glass: rgb(150, 230, 255),
    alien: rgb(20, 24, 34), alien2: rgb(38, 44, 60), cyan: rgb(60, 240, 255), mag: rgb(255, 70, 200), squid: rgb(150, 40, 46), squidB: rgb(214, 112, 92), squidS: rgb(226, 160, 142), serp: rgb(30, 84, 80), serpB: rgb(190, 214, 160), jelly: rgb(140, 220, 255), stone: rgb(176, 172, 150), wood: rgb(98, 70, 44) };
  // a surface of revolution about the z axis (prof: [radius, z] pairs, bow last), smooth-shaded; colFn(i) colours each band
  function latheZ(b, prof, seg, colFn, sy) {
    sy = sy || 1;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, z0] = prof[i], [r1, z1] = prof[i + 1], dz = z1 - z0 || 1e-4, sl = -(r1 - r0) / dz, col = colFn(i);
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const p00 = [c0 * r0, s0 * r0 * sy, z0], p01 = [c1 * r0, s1 * r0 * sy, z0], p10 = [c0 * r1, s0 * r1 * sy, z1], p11 = [c1 * r1, s1 * r1 * sy, z1];
        const n0 = norm([c0, s0 / sy, sl]), n1 = norm([c1, s1 / sy, sl]);
        if (r0 > 1e-4) b.triN(p00, p01, p11, n0, n1, n1, col); if (r1 > 1e-4) b.triN(p00, p11, p10, n0, n1, n0, col);
      }
    }
  }
  // the same about the y axis (prof: [radius, y]); flat gives a faceted (alien) surface
  function latheY(b, prof, seg, col, flat, twist) {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], tw0 = (twist || 0) * y0, tw1 = (twist || 0) * y1, c = typeof col === 'function' ? col(i) : col;
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU;
        const P = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
        const A = P(r0, y0, a0 + tw0), B = P(r0, y0, a1 + tw0), Cc = P(r1, y1, a1 + tw1), D = P(r1, y1, a0 + tw1);
        if (flat) { if (r0 > 1e-4) b.tri(A, Cc, B, c); if (r1 > 1e-4) b.tri(A, D, Cc, shade(c, 1.06)); }
        else { const dy = y1 - y0 || 1e-4, sl = -(r1 - r0) / dy, N = a => norm([Math.cos(a), sl, Math.sin(a)]); if (r0 > 1e-4) b.triN(A, Cc, B, N(a0), N(a1), N(a1), c); if (r1 > 1e-4) b.triN(A, D, Cc, N(a0), N(a0), N(a1), c); }
      }
    }
  }
  function nautilus() {
    const b = Builder(); b.mat = 1;
    // the hull: a long riveted cigar (Verne's spindle), iron plates with brass bands
    const L = 0.48, R = 0.098, prof = [];
    for (let i = 0; i <= 24; i++) { const u = -1 + 2 * i / 24, r = R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.2 : 2.6)), 0.5); prof.push([Math.max(0.004, r), u * L]); }
    prof[0][0] = 0; prof[24][0] = 0;
    latheZ(b, prof, 18, i => (i === 6 || i === 11 || i === 16) ? C.brass : i % 2 ? C.iron : C.ironD, 0.94);
    const rAt = z => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z / L), z > 0 ? 2.2 : 2.6)), 0.5);
    // rivet rows along the plate seams
    for (const z of [-0.28, -0.16, -0.04, 0.08, 0.2, 0.3]) { const r = rAt(z) + 0.002; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; b.ball(Math.cos(a) * r, Math.sin(a) * r * 0.94, z, 0.0055, C.brass, 4, 3); } }
    // the deck: a flat walkway with a low rail
    b.box(0, R * 0.92, -0.02, 0.06, 0.014, 0.62, C.ironL);
    for (let i = 0; i < 9; i++) b.cyl(0.028, R * 0.92, -0.28 + i * 0.065, 0.003, 0.03, 4, C.brass); for (let i = 0; i < 9; i++) b.cyl(-0.028, R * 0.92, -0.28 + i * 0.065, 0.003, 0.03, 4, C.brass);
    b.limb([0.028, R * 0.92 + 0.03, -0.28], [0.028, R * 0.92 + 0.03, 0.24], 0.004, C.brass); b.limb([-0.028, R * 0.92 + 0.03, -0.28], [-0.028, R * 0.92 + 0.03, 0.24], 0.004, C.brass);
    // the dorsal saw: a spine of teeth from the wheelhouse to the stern
    for (let i = 0; i < 12; i++) { const z = -0.36 + i * 0.05, y = rAt(z) * 0.94 + 0.008; b.tri([0, y, z - 0.028], [0, y + 0.045 - i * 0.001, z + 0.012], [0, y, z + 0.024], i % 2 ? C.brassD : C.brass); }
    // the ventral keel
    b.quad([0, -R * 0.9, -0.34], [0, -R * 0.9, 0.3], [0, -R * 0.9 - 0.025, 0.24], [0, -R * 0.9 - 0.025, -0.3], C.ironD);
    // the wheelhouse: a raised pilot house forward, its portholes lit
    b.push(M.T(0, R * 0.9, 0.24)); latheY(b, [[0.044, 0], [0.044, 0.04], [0.036, 0.055], [0.0, 0.062]], 12, C.brass, false); b.pop();
    b.mat = 2; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.26; b.ball(Math.cos(a) * 0.045, R * 0.9 + 0.024, 0.24 + Math.sin(a) * 0.045, 0.011, C.lamp, 6, 4); } b.mat = 1;
    // the arc lantern (the searchlight) aft, the great lamp at the bow under the wheelhouse
    b.push(M.T(0, R * 0.9, -0.16)); latheY(b, [[0.03, 0], [0.03, 0.03], [0.022, 0.04], [0, 0.044]], 10, C.brassD, false); b.pop();
    b.mat = 2; b.ball(0, R * 0.9 + 0.018, -0.13, 0.012, C.lamp, 6, 4); b.mat = 1;
    // the salon's great round viewports, one each side, glowing warm, in brass rims
    for (const sd of [-1, 1]) { const z = 0.1, r = rAt(z); b.push(M.mul(M.T(sd * r * 0.96, 0.0, z), M.Rz(-sd * Math.PI / 2))); b.cyl(0, -0.008, 0, 0.05, 0.016, 16, C.brass, 0.046); b.mat = 2; b.cyl(0, 0.006, 0, 0.04, 0.006, 16, rgb(255, 196, 110), 0.036); b.mat = 1; b.pop(); }
    // a row of small portholes aft
    b.mat = 2; for (const z of [-0.22, -0.1]) for (const sd of [-1, 1]) b.ball(sd * rAt(z) * 0.98, 0.012, z, 0.013, rgb(255, 210, 140), 6, 4); b.mat = 1;
    // the ram spur: a long brass point with four flanges, and the bow lamp
    b.push(M.T(0, 0, L - 0.04)); latheZ(b, [[0.03, 0], [0.026, 0.06], [0.014, 0.16], [0.0, 0.24]], 10, () => C.brass); b.pop();
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.tri([c * 0.02, s * 0.02, L - 0.02], [c * 0.055, s * 0.055, L - 0.03], [c * 0.006, s * 0.006, L + 0.12], k % 2 ? C.brassD : C.brass); }
    b.mat = 2; b.ball(0, 0.035, L - 0.05, 0.02, rgb(255, 236, 180), 8, 5); b.mat = 1;
    // stern: the dive planes, the rudder, and the screw (it spins in the shader)
    for (const sd of [-1, 1]) b.quad([sd * 0.03, 0, -0.33], [sd * 0.17, 0, -0.42], [sd * 0.17, 0, -0.47], [sd * 0.02, 0, -0.45], C.brassD);
    b.quad([0, 0.03, -0.33], [0, 0.15, -0.43], [0, 0.15, -0.48], [0, 0.02, -0.45], C.brassD); b.quad([0, -0.03, -0.33], [0, -0.12, -0.43], [0, -0.12, -0.47], [0, -0.02, -0.45], C.brassD);
    b.push(M.T(0, 0, -L - 0.03)); latheZ(b, [[0, -0.02], [0.014, -0.01], [0.014, 0.04]], 8, () => C.brass); b.pop();
    b.anim = 4; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.quad([Math.cos(a) * 0.01, Math.sin(a) * 0.01, -L - 0.04], [Math.cos(a - 0.25) * 0.105, Math.sin(a - 0.25) * 0.105, -L - 0.03], [Math.cos(a + 0.45) * 0.115, Math.sin(a + 0.45) * 0.115, -L - 0.055], [Math.cos(a + 0.4) * 0.01, Math.sin(a + 0.4) * 0.01, -L - 0.05], C.brass); } b.anim = 0;
    b.mat = 0; return b.data;
  }
  // the lamp beam: an additive cone from the bow forward, warm at the lamp, fading to nothing
  function beamModel() {
    const b = Builder(), n = 20, len = 2.4, rad = 0.55;
    for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; for (let j = 0; j < 4; j++) { const u0 = j / 4, u1 = (j + 1) / 4, f = u => [1.0 * Math.pow(1 - u, 1.6), 0.8 * Math.pow(1 - u, 1.6), 0.5 * Math.pow(1 - u, 1.6)]; const P = (u, a) => [Math.cos(a) * rad * (0.06 + u), Math.sin(a) * rad * (0.06 + u) * 0.7, u * len]; b.tri(P(u0, a0), P(u1, a0), P(u1, a1), f(u0), f(u1), f(u1)); b.tri(P(u0, a0), P(u1, a1), P(u0, a1), f(u0), f(u1), f(u0)); } }
    return b.data;
  }
  function hunter() {
    const b = Builder(); b.mat = 3;
    const hull = rgb(26, 30, 42), hullD = rgb(16, 18, 28), keel = rgb(12, 14, 22);
    // an arrowhead hull: a faceted wedge, widest at the stern, glossy black
    const top = [[0, 0.11, 0.62], [0.2, 0.1, -0.1], [0.17, 0.1, -0.5], [-0.17, 0.1, -0.5], [-0.2, 0.1, -0.1]];
    const mid = [[0, 0.0, 0.7], [0.27, 0.0, -0.12], [0.22, 0.0, -0.52], [-0.22, 0.0, -0.52], [-0.27, 0.0, -0.12]];
    const bot = [[0, -0.08, 0.5], [0.15, -0.09, -0.12], [0.12, -0.09, -0.46], [-0.12, -0.09, -0.46], [-0.15, -0.09, -0.12]];
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; b.quad(top[i], top[j], mid[j], mid[i], i === 2 ? hullD : hull); b.quad(mid[i], mid[j], bot[j], bot[i], keel); }
    b.tri(top[0], top[1], top[4], shade(hull, 1.25)); b.quad(top[1], top[2], top[3], top[4], shade(hull, 1.12)); b.tri(bot[0], bot[4], bot[1], keel); b.quad(bot[1], bot[4], bot[3], bot[2], keel);
    // twin mandible prongs at the bow
    for (const sd of [-1, 1]) { b.tri([sd * 0.1, 0.03, 0.3], [sd * 0.05, 0.0, 0.86], [sd * 0.16, 0.0, 0.25], hullD); b.tri([sd * 0.1, 0.03, 0.3], [sd * 0.05, 0.0, 0.86], [sd * 0.06, -0.04, 0.3], keel); }
    // the dorsal blade and the bridge
    b.tri([0, 0.11, 0.05], [0, 0.44, -0.4], [0, 0.11, -0.42], hullD); b.frus(0, 0.1, 0.12, 0.18, 0.06, 0.26, 0.1, 0.16, hullD);
    // thruster pods
    for (const sd of [-1, 1]) { b.push(M.mul(M.T(sd * 0.2, 0.03, -0.52), M.Rx(-Math.PI / 2))); b.cyl(0, 0, 0, 0.065, 0.14, 10, hullD, 0.05); b.pop(); }
    b.mat = 2;
    // the lit canopy, the glowing seams, the blade's edge, the engines
    b.egg(0, 0.165, 0.16, 0.05, 0.028, 0.1, C.cyan, 10, 5);
    for (const sd of [-1, 1]) {
      b.quad([sd * 0.002, 0.113, 0.6], [sd * 0.192, 0.103, -0.1], [sd * 0.178, 0.103, -0.13], [sd * 0.002, 0.113, 0.54], C.cyan);
      b.quad([sd * 0.272, 0.006, -0.1], [sd * 0.222, 0.006, -0.5], [sd * 0.222, -0.016, -0.5], [sd * 0.272, -0.016, -0.1], C.cyan);
      b.quad([sd * 0.002, 0.006, 0.7], [sd * 0.272, 0.006, -0.1], [sd * 0.272, -0.012, -0.1], [sd * 0.002, -0.012, 0.7], C.cyan);
    }
    b.tri([0, 0.44, -0.4], [0, 0.41, -0.4], [0, 0.12, 0.04], C.mag); b.tri([0, 0.44, -0.4], [0, 0.12, -0.42], [0, 0.12, -0.39], C.mag);
    for (const sd of [-1, 1]) { b.ball(sd * 0.2, 0.03, -0.67, 0.05, C.mag, 8, 5); b.ball(sd * 0.05, 0.0, 0.84, 0.014, C.mag, 5, 3); }
    // the hover glow under the keel
    b.quad([-0.08, -0.092, -0.36], [0.08, -0.092, -0.36], [0.06, -0.092, 0.3], [-0.06, -0.092, 0.3], rgb(16, 80, 104));
    b.mat = 0; return b.data;
  }
  function spire() {
    const b = Builder(); b.mat = 3;
    const hull = rgb(22, 26, 38), hull2 = rgb(34, 40, 56);
    // a broad faceted hull riding the swell
    latheY(b, [[0, -0.42], [0.08, -0.34], [0.2, -0.2], [0.46, -0.1], [0.64, -0.02], [0.6, 0.04], [0.42, 0.09], [0.24, 0.12], [0.16, 0.14]], 7, i => i % 2 ? hull : hull2, true);
    // underneath: hanging vanes and a pulsing emitter (what the Nautilus sees from below)
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, c = Math.cos(a), s = Math.sin(a); b.tri([c * 0.5, -0.09, s * 0.5], [c * 0.18, -0.2, s * 0.18], [c * 0.3, -0.3, s * 0.3], hull2); }
    b.mat = 2; b.ball(0, -0.44, 0, 0.05, C.mag, 8, 5); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; b.ball(Math.cos(a) * 0.3, -0.14, Math.sin(a) * 0.3, 0.02, C.cyan, 5, 3); } b.mat = 3;
    // the tower of the relay: a twisted, tapering heptagon
    latheY(b, [[0.18, 0.12], [0.17, 0.3], [0.13, 0.55], [0.09, 0.78], [0.05, 0.98], [0.0, 1.08]], 7, hull, true, 0.9);
    // the claws: ribs arching from the hull's rim up toward the tower
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, c = Math.cos(a), s = Math.sin(a); const tip = b.horn([c * 0.5, 0.02, s * 0.5], [c * 0.25, 1, s * 0.25], 0.62, 0.05, -1.25, [s, 0, -c], hull2, 6); b.mat = 2; b.ball(tip[0], tip[1], tip[2], 0.03, C.mag, 6, 4); b.mat = 3; }
    b.mat = 2;
    // glowing seams down the tower and round the hull
    for (let k = 0; k < 7; k += 2) { const a = k / 7 * TAU; for (let j = 0; j < 4; j++) { const y0 = 0.14 + j * 0.22, y1 = y0 + 0.16, r0 = 0.18 - j * 0.035, r1 = r0 - 0.03, a0 = a + y0 * 0.9, a1 = a + y1 * 0.9; b.quad([Math.cos(a0) * (r0 + 0.004), y0, Math.sin(a0) * (r0 + 0.004)], [Math.cos(a0 + 0.08) * (r0 + 0.004), y0, Math.sin(a0 + 0.08) * (r0 + 0.004)], [Math.cos(a1 + 0.08) * (r1 + 0.004), y1, Math.sin(a1 + 0.08) * (r1 + 0.004)], [Math.cos(a1) * (r1 + 0.004), y1, Math.sin(a1) * (r1 + 0.004)], C.cyan); } }
    for (let k = 0; k < 7; k++) { const a0 = k / 7 * TAU, a1 = (k + 1) / 7 * TAU; b.quad([Math.cos(a0) * 0.645, -0.005, Math.sin(a0) * 0.645], [Math.cos(a1) * 0.645, -0.005, Math.sin(a1) * 0.645], [Math.cos(a1) * 0.645, -0.025, Math.sin(a1) * 0.645], [Math.cos(a0) * 0.645, -0.025, Math.sin(a0) * 0.645], k % 2 ? C.cyan : rgb(40, 160, 200)); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.45; b.ball(Math.cos(a) * 0.5, 0.075, Math.sin(a) * 0.5, 0.028, C.cyan, 6, 4); }
    b.mat = 0; return b.data;
  }
  // the Spire's hovering parts: emitter rings and the crystal at the top (drawn spinning)
  function spireRing() { const b = Builder(); b.mat = 2; const n = 28; for (let k = 0; k < n; k++) { if (k % 7 === 6) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; const P = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r]; b.quad(P(1, 0.03, a0), P(1, 0.03, a1), P(0.86, 0.03, a1), P(0.86, 0.03, a0), C.cyan); b.quad(P(1, -0.03, a0), P(1, -0.03, a1), P(1, 0.03, a1), P(1, 0.03, a0), rgb(40, 170, 210)); } b.mat = 0; return b.data; }
  function crystal() { const b = Builder(); b.mat = 2; const top = [0, 1, 0], bot = [0, -1.4, 0]; for (let k = 0; k < 6; k++) { const a0 = k / 6 * TAU, a1 = (k + 1) / 6 * TAU, p0 = [Math.cos(a0) * 0.5, 0, Math.sin(a0) * 0.5], p1 = [Math.cos(a1) * 0.5, 0, Math.sin(a1) * 0.5]; b.tri(top, p1, p0, k % 2 ? C.mag : rgb(255, 140, 230)); b.tri(bot, p0, p1, k % 2 ? rgb(200, 40, 160) : C.mag); } b.mat = 0; return b.data; }
  // a water column thrown up by a shell: a ragged tapering tube, white at the crown
  function columnModel() { const b = Builder(), n = 14, H = 6; for (let j = 0; j < H; j++) for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, y0 = j / H, y1 = (j + 1) / H, r = y => (1 - y * 0.55) * (1 + 0.25 * Math.sin(y * 9)), j0 = 1 + (hash2(k, j) - 0.5) * 0.4, j1 = 1 + (hash2(k, j + 1) - 0.5) * 0.4, c0 = mix([0.55, 0.75, 0.85], [1, 1, 1], y0), c1 = mix([0.55, 0.75, 0.85], [1, 1, 1], y1); const P = (y, a, jj) => [Math.cos(a) * r(y) * jj, y, Math.sin(a) * r(y) * jj]; b.tri(P(y0, a0, j0), P(y0, a1, j0), P(y1, a1, j1), c0, c0, c1); b.tri(P(y0, a0, j0), P(y1, a1, j1), P(y1, a0, j1), c0, c1, c1); } return b.data; }
  // god rays: soft slanted sheets of light hanging from the surface, bright at the top and gone by the floor
  function raysModel() {
    const b = Builder(), sl = [0.35, 0, 0.22];
    for (let i = 0; i < 30; i++) {
      const x = (hash2(i, 11) - 0.5) * 9.4, z = (hash2(i, 12) - 0.5) * 9.4, w = 0.12 + hash2(i, 13) * 0.3, h = 1.6 + hash2(i, 14) * 1.0, a = hash2(i, 15) * Math.PI, k = 0.05 + hash2(i, 16) * 0.07;
      const top = [k, k * 1.35, k * 1.3], bot = [0, 0, 0];
      for (const da of [0, Math.PI / 2]) { const dx = Math.cos(a + da) * w, dz = Math.sin(a + da) * w; const A = [x - dx, -0.02, z - dz], B = [x + dx, -0.02, z + dz], Cc = [x + dx * 1.6 + sl[0] * h, -h, z + dz * 1.6 + sl[2] * h], D = [x - dx * 1.6 + sl[0] * h, -h, z - dz * 1.6 + sl[2] * h]; b.tri(A, B, Cc, top, top, bot); b.tri(A, Cc, D, top, bot, bot); }
    }
    return b.data;
  }
  // the shield dome: a lattice of light (drawn additive over a faint sphere)
  function latticeModel() { const b = Builder(); const w = 0.012; for (let i = 1; i <= 4; i++) { const th = i / 5 * Math.PI / 2, y = Math.sin(th), r = Math.cos(th); for (let k = 0; k < 36; k++) { const a0 = k / 36 * TAU, a1 = (k + 1) / 36 * TAU; b.quad([Math.cos(a0) * r, y - w, Math.sin(a0) * r], [Math.cos(a1) * r, y - w, Math.sin(a1) * r], [Math.cos(a1) * r, y + w, Math.sin(a1) * r], [Math.cos(a0) * r, y + w, Math.sin(a0) * r], [1, 1, 1]); } } for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(a + Math.PI / 2) * w, sp = Math.sin(a + Math.PI / 2) * w; for (let i = 0; i < 8; i++) { const t0 = i / 8 * Math.PI / 2, t1 = (i + 1) / 8 * Math.PI / 2; b.quad([c * Math.cos(t0) - cp, Math.sin(t0), s * Math.cos(t0) - sp], [c * Math.cos(t0) + cp, Math.sin(t0), s * Math.cos(t0) + sp], [c * Math.cos(t1) + cp, Math.sin(t1), s * Math.cos(t1) + sp], [c * Math.cos(t1) - cp, Math.sin(t1), s * Math.cos(t1) - sp], [1, 1, 1]); } } return b.data; }
  function buoyModel() {
    const b = Builder(); b.anim = 5; b.mat = 3;
    b.cyl(0, -0.16, 0, 0.05, 0.2, 8, C.alien, 0.06); b.cyl(0, 0.04, 0, 0.06, 0.05, 8, C.alien2, 0.03);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.tri([0, 0.0, 0], [Math.cos(a) * 0.12, -0.04, Math.sin(a) * 0.12], [0, 0.12, 0], C.alien2); }
    b.cyl(0, 0.09, 0, 0.012, 0.16, 5, C.alien2, 0.008);
    b.mat = 2; b.ball(0, 0.27, 0, 0.03, C.cyan, 6, 4); b.cyl(0, 0.035, 0, 0.062, 0.01, 8, C.cyan, 0.062, false); b.mat = 0; b.anim = 0; return b.data;
  }
  function probeModel() {
    const b = Builder(); b.mat = 3; b.egg(0, 0, 0, 0.05, 0.05, 0.12, C.alien, 8, 5);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.tri([Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.06], [Math.cos(a) * 0.1, Math.sin(a) * 0.1, -0.13], [Math.cos(a) * 0.03, Math.sin(a) * 0.03, -0.12], C.alien2); }
    b.mat = 2; b.ball(0, 0, 0.11, 0.03, C.mag, 6, 4); b.cyl(0, 0, 0, 0.052, 0.01, 10, C.cyan, 0.052, false); b.mat = 0; return b.data;
  }
  function decoyModel() { const b = Builder(); b.mat = 1; b.egg(0, 0, 0, 0.04, 0.04, 0.11, C.brass, 8, 4); b.tri([0, 0, -0.1], [0, 0.06, -0.17], [0, -0.06, -0.17], C.brassD); b.mat = 0; return b.data; }
  // a tapered arm along a curve with sucker rows on its inner face (the suckers face 'inward')
  function arm(b, base, dir, len, r, curl, inward, col, colS, suck, clubAt) {
    const n = 12; let P = base.slice(), D = norm(dir); const ax = norm(cross(D, inward));
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, rad = u => r * (1 - u * 0.88) * (clubAt && u > clubAt ? 1.0 + 0.9 * Math.sin((u - clubAt) / (1 - clubAt) * Math.PI) : 1);
      const Q = [P[0] + D[0] * len / n, P[1] + D[1] * len / n, P[2] + D[2] * len / n];
      b.seg(P, Q, Math.max(0.003, rad(u0)), Math.max(0.0025, rad(u1)), col, 8, i < n - 1);
      if (suck && (!clubAt || u0 > clubAt) && i < n - 1) { const iv = norm(cross(ax, D)), sx = cross(D, iv); for (const sd of [-0.45, 0.45]) { const s = rad(u0) * 0.36, Cn = [P[0] + iv[0] * rad(u0) * 0.8 + sx[0] * sd * rad(u0), P[1] + iv[1] * rad(u0) * 0.8 + sx[1] * sd * rad(u0), P[2] + iv[2] * rad(u0) * 0.8 + sx[2] * sd * rad(u0)]; b.seg(Cn, [Cn[0] + iv[0] * s * 0.5, Cn[1] + iv[1] * s * 0.5, Cn[2] + iv[2] * s * 0.5], s, s * 0.8, colS, 6); } }
      P = Q; const bend = curl * (0.3 + u0 * 1.6) / n, c = Math.cos(bend), s2 = Math.sin(bend), cr = cross(ax, D); D = norm([D[0] * c + cr[0] * s2, D[1] * c + cr[1] * s2, D[2] * c + cr[2] * s2]);
    }
    return P;
  }
  function squid() {
    const b = Builder();
    // the mantle: a long torpedo pointing backward, mottled, with the arrowhead fins at its tip (it pulses in the shader)
    b.anim = 8;
    const prof = []; for (let i = 0; i <= 14; i++) { const u = i / 14, z = -0.86 + u * 0.82, r = 0.17 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), 0.8) * (1 - Math.pow(Math.max(0, u - 0.85) / 0.15, 2) * 0.35); prof.push([u === 0 ? 0 : r, z]); }
    latheZ(b, prof, 16, i => i % 3 === 1 ? shade(C.squid, 1.15) : i % 3 === 2 ? shade(C.squid, 0.9) : C.squid, 0.9);
    for (const sd of [-1, 1]) { b.tri([sd * 0.05, 0, -0.56], [sd * 0.34, 0, -0.74], [0, 0, -0.9], C.squidB); b.tri([sd * 0.05, 0.002, -0.56], [0, 0.002, -0.9], [sd * 0.34, 0.002, -0.74], C.squid); }
    b.anim = 0;
    // the head, and the huge eyes (white, a dark pupil, a glowing ring)
    b.egg(0, 0, 0.05, 0.14, 0.12, 0.13, C.squidB, 14, 8);
    for (const sd of [-1, 1]) { b.ball(sd * 0.12, 0.02, 0.06, 0.068, rgb(236, 232, 214), 12, 8); b.mat = 1; b.ball(sd * 0.156, 0.024, 0.068, 0.046, rgb(230, 150, 50), 14, 8); b.ball(sd * 0.176, 0.026, 0.07, 0.03, rgb(4, 6, 10), 14, 8); b.mat = 2; b.ball(sd * 0.19, 0.04, 0.085, 0.007, rgb(255, 255, 240), 5, 3); b.mat = 0; }
    // eight arms with suckers and two long hunting tentacles with clubs (they curl in the shader)
    b.anim = 1;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); arm(b, [c * 0.07, s * 0.07, 0.14], [c * 0.4, s * 0.4, 1], 0.62, 0.036, 0.9, [-c, -s, 0], i % 2 ? C.squid : C.squidB, C.squidS, true); }
    for (const sd of [-1, 1]) arm(b, [sd * 0.04, -0.03, 0.15], [sd * 0.12, -0.05, 1], 1.05, 0.022, 0.5, [-sd, 0, 0], C.squidB, C.squidS, true, 0.72);
    b.anim = 0; return b.data;
  }
  function serpent() {
    const b = Builder(); b.anim = 2;
    // a long tube of a body (one smooth surface), a dorsal fin of webbed spines, a pale belly
    const n = 30, zs = [], rs = [];
    for (let i = 0; i <= n; i++) { const u = i / n; zs.push(0.52 - u * 2.1); rs.push(0.11 * (1 - Math.pow(u, 1.5) * 0.92)); }
    for (let i = 0; i < n; i++) { const prof = [[rs[i + 1], zs[i + 1]], [rs[i], zs[i]]]; latheZ(b, prof, 12, () => i % 2 ? C.serp : shade(C.serp, 1.12), 0.86); }
    // the belly scutes
    for (let i = 0; i < n - 2; i++) { const z = zs[i] - 0.03, r = rs[i]; b.quad([-r * 0.6, -r * 0.82, z + 0.035], [r * 0.6, -r * 0.82, z + 0.035], [r * 0.55, -r * 0.84, z - 0.035], [-r * 0.55, -r * 0.84, z - 0.035], C.serpB); }
    // the fin: spines joined by a web
    for (let i = 1; i < n - 3; i++) { const z0 = zs[i], z1 = zs[i + 1], y0 = rs[i] * 0.84, y1 = rs[i + 1] * 0.84, h0 = 0.09 * (1 - i / n), h1 = 0.09 * (1 - (i + 1) / n); b.quad([0, y0, z0], [0, y0 + h0, z0 - 0.04], [0, y1 + h1, z1 - 0.04], [0, y1, z1], i % 2 ? rgb(70, 150, 130) : rgb(110, 190, 150)); }
    // the head: a long jaw, a brow, horns, frills, glowing eyes
    b.push(M.T(0, 0.01, 0.6));
    latheZ(b, [[0.1, -0.1], [0.11, -0.02], [0.09, 0.08], [0.05, 0.17], [0.0, 0.2]], 12, i => i === 1 ? shade(C.serp, 1.2) : C.serp, 0.72);
    b.egg(0, -0.06, 0.06, 0.075, 0.03, 0.13, C.serpB, 10, 5);
    for (const sd of [-1, 1]) {
      b.horn([sd * 0.05, 0.06, -0.02], [sd * 0.25, 0.5, -1], 0.26, 0.022, 0.7, [0, 1, 0], rgb(220, 214, 170), 5);
      b.horn([sd * 0.08, 0.0, -0.08], [sd * 1, 0.1, -0.6], 0.14, 0.012, 0.3, [0, 1, 0], rgb(120, 200, 160), 3);
      b.tri([sd * 0.08, 0.02, -0.06], [sd * 0.24, 0.07, -0.18], [sd * 0.09, -0.04, -0.14], rgb(90, 170, 140)); b.tri([sd * 0.08, -0.02, -0.06], [sd * 0.22, -0.06, -0.2], [sd * 0.09, -0.05, -0.12], rgb(70, 140, 120));
      for (let k = 0; k < 4; k++) b.spike([sd * 0.045, -0.035, 0.03 + k * 0.035], [sd * 0.045, -0.065, 0.04 + k * 0.035], 0.008, rgb(240, 236, 220));
    }
    b.mat = 2; for (const sd of [-1, 1]) b.egg(sd * 0.068, 0.045, 0.06, 0.016, 0.014, 0.026, rgb(255, 230, 90), 8, 5); b.mat = 0;
    b.pop();
    // pectoral fins
    for (const sd of [-1, 1]) { b.tri([sd * 0.09, 0, 0.36], [sd * 0.32, -0.06, 0.2], [sd * 0.09, -0.02, 0.18], rgb(90, 170, 140)); b.tri([sd * 0.09, 0, 0.36], [sd * 0.28, -0.03, 0.3], [sd * 0.32, -0.06, 0.2], rgb(110, 190, 150)); }
    b.anim = 0; return b.data;
  }
  function jelly() {
    const b = Builder(); b.anim = 3; b.mat = 2;
    for (let i = 0; i < 7; i++) {
      const a = hash2(i, 1) * TAU, r = 0.12 + hash2(i, 2) * 0.36, y = (hash2(i, 3) - 0.5) * 0.36, s = 0.07 + hash2(i, 4) * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const c = mix(C.jelly, rgb(210, 140, 255), hash2(i, 5)), ci = shade(c, 0.55);
      // the bell: a translucent dome, a brighter rim, an inner glow
      b.push(M.T(x, y, z)); latheY(b, [[s, 0], [s * 1.02, s * 0.25], [s * 0.85, s * 0.6], [s * 0.45, s * 0.85], [0, s * 0.9]], 12, j => j === 0 ? shade(c, 1.4) : ci, false); b.ball(0, s * 0.35, 0, s * 0.4, shade(c, 1.2), 8, 5); b.pop();
      // frilly oral arms and long trailing threads
      for (let k = 0; k < 4; k++) { const ka = k / 4 * TAU + i; b.seg([x + Math.cos(ka) * s * 0.2, y, z + Math.sin(ka) * s * 0.2], [x + Math.cos(ka) * s * 0.35, y - s * 2.2, z + Math.sin(ka) * s * 0.35], 0.012, 0.004, shade(c, 0.8), 4); }
      for (let k = 0; k < 7; k++) { const ka = k / 7 * TAU; b.seg([x + Math.cos(ka) * s * 0.95, y, z + Math.sin(ka) * s * 0.95], [x + Math.cos(ka) * s * 1.05, y - s * (4 + hash2(i, k) * 3), z + Math.sin(ka) * s * 1.05], 0.004, 0.002, shade(c, 0.6), 3); }
    }
    b.mat = 0; b.anim = 0; return b.data;
  }
  // the sea floor's furniture, merged per game
  function floorProps(v, floorAt) {
    const b = Builder();
    for (let i = 0; i < 81; i++) {
      const t = v.terr[i], c = i % 9, r = Math.floor(i / 9), X0 = c - 4.5, Z0 = r - 4.5;
      if (t === 'K') { b.anim = 6; for (let k = 0; k < 16; k++) { const x = X0 + 0.1 + hash2(i, k) * 0.8, z = Z0 + 0.1 + hash2(k, i) * 0.8, y = floorAt(x, z), h = 0.6 + hash2(i + k, 3) * 0.6; let P = [x, y, z]; for (let s = 0; s < 5; s++) { const Q = [P[0] + Math.sin(s + k) * 0.03, P[1] + h / 5, P[2] + Math.cos(s + k) * 0.03]; b.seg(P, Q, 0.022 - s * 0.003, 0.018 - s * 0.003, mix(rgb(40, 110, 50), rgb(120, 150, 60), s / 5), 4); if (s % 2) b.tri(Q, [Q[0] + 0.08, Q[1] - 0.03, Q[2]], [Q[0] + 0.02, Q[1] - 0.12, Q[2]], rgb(70, 130, 50)); P = Q; } } b.anim = 0; }
      if (t === 'W') { // an old sailing ship on its side, broken-backed
        const x = X0 + 0.5, z = Z0 + 0.5, y = floorAt(x, z); b.push(M.mul(M.T(x, y + 0.05, z), M.mul(M.Ry(hash2(i, 9) * 3), M.Rz(0.5))));
        b.egg(0, 0, 0.08, 0.12, 0.1, 0.26, C.wood, 10, 5); b.box(0, 0.08, 0.05, 0.16, 0.02, 0.34, shade(C.wood, 1.2)); b.seg([0, 0.08, 0.1], [0.05, 0.5, 0.12], 0.015, 0.01, shade(C.wood, 0.8), 5); b.limb([-0.12, 0.38, 0.11], [0.2, 0.42, 0.13], 0.012, shade(C.wood, 0.7));
        // the broken stern: bare ribs
        for (let k = 0; k < 6; k++) { const z = -0.2 - k * 0.045; for (const sd of [-1, 1]) b.horn([0, -0.08, z], [sd, 0.6, 0], 0.2 - k * 0.012, 0.012, 1.6, [0, 0, 1], shade(C.wood, 0.75), 4); } b.limb([0, -0.08, -0.15], [0, -0.06, -0.5], 0.03, shade(C.wood, 0.7)); b.pop();
        // a fallen mast, barrels, a cannon
        const y2 = floorAt(x + 0.3, z - 0.25); b.limb([x + 0.05, y2 + 0.02, z - 0.4], [x + 0.42, y2 + 0.03, z + 0.05], 0.025, shade(C.wood, 0.85));
        for (let k = 0; k < 3; k++) { const bx = x - 0.3 + k * 0.08, bz = z + 0.3 - k * 0.05; b.cyl(bx, floorAt(bx, bz), bz, 0.035, 0.07, 8, shade(C.wood, 1.1), 0.03); }
        b.mat = 1; b.push(M.mul(M.T(x - 0.25, floorAt(x - 0.25, z - 0.2) + 0.03, z - 0.2), M.Ry(0.8))); latheZ(b, [[0.03, -0.1], [0.026, 0.0], [0.018, 0.12]], 8, () => rgb(60, 66, 64)); b.pop(); b.mat = 0; }
      if (t === 'V') { b.mat = 0; for (let k = 0; k < 3; k++) { const x = X0 + 0.25 + hash2(i, k) * 0.5, z = Z0 + 0.25 + hash2(k, i) * 0.5, y = floorAt(x, z), h = 0.2 + hash2(i, k + 5) * 0.25; b.cyl(x, y, z, 0.09, h, 7, rgb(40, 34, 34), 0.04); b.mat = 2; b.cyl(x, y + h, z, 0.045, 0.02, 7, rgb(255, 120, 40), 0.03); b.mat = 0; } }
      if (t === 'C') { // the drowned city: a ring of columns, arches, a cracked dome, a stair
        const x = X0 + 0.5, z = Z0 + 0.5, y = floorAt(x, z); b.box(x, y + 0.02, z, 0.86, 0.06, 0.86, shade(C.stone, 0.8));
        b.dome(x, y + 0.05, z, 0.24, 0.22, 0.24, C.stone, 14, 5);
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, px = x + Math.cos(a) * 0.36, pz = z + Math.sin(a) * 0.36, h = k % 3 ? 0.34 : 0.14; b.cyl(px, y + 0.05, pz, 0.025, h, 6, C.stone); if (k % 3) b.box(px, y + 0.05 + h, pz, 0.07, 0.025, 0.07, shade(C.stone, 1.1)); }
        for (let k = 0; k < 4; k++) b.box(x - 0.3 + k * 0.05, y + 0.06 + k * 0.03, z + 0.3, 0.05, 0.03, 0.16, shade(C.stone, 0.9));
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3, px = x + Math.cos(a) * 0.36, pz = z + Math.sin(a) * 0.36, qx = x + Math.cos(a + TAU / 10) * 0.36, qz = z + Math.sin(a + TAU / 10) * 0.36; b.limb([px, y + 0.4, pz], [qx, y + 0.4, qz], 0.03, shade(C.stone, 1.05)); }
        b.frus(x + 0.22, y + 0.05, z - 0.22, 0.08, 0.5, 0.08, 0.03, 0.03, shade(C.stone, 0.95)); b.frus(x - 0.25, y + 0.04, z - 0.12, 0.06, 0.1, 0.06, 0.06, 0.06, shade(C.stone, 0.8));
        b.mat = 2; b.ball(x, y + 0.28, z, 0.05, rgb(120, 255, 200), 8, 5); for (let k = 0; k < 4; k++) b.box(x + 0.22 + (k % 2 ? 0.041 : -0.041), y + 0.12 + k * 0.08, z - 0.22, 0.004, 0.035, 0.03, rgb(120, 255, 210)); b.mat = 0; }
      if ((t === '.' || t === 'T') && hash2(i, 91) < 0.55) for (let k = 0; k < 3; k++) {
        // a small cluster per square, in muted reef colours
        const cx0 = X0 + 0.2 + hash2(i + 40, 1) * 0.6, cz0 = Z0 + 0.2 + hash2(7, i + 40) * 0.6, x = cx0 + (hash2(i, k + 50) - 0.5) * 0.18, z = cz0 + (hash2(k + 50, i) - 0.5) * 0.18, y = floorAt(x, z), kind = hash2(i, k + 30), col = [rgb(176, 92, 70), rgb(128, 84, 140), rgb(178, 146, 86), rgb(80, 140, 128)][Math.floor(hash2(k, i + 3) * 4)];
        if (kind < 0.3) { for (let j = 0; j < 5; j++) { const a = (j - 2) * 0.35, h = 0.08 + hash2(i, j + k) * 0.06; b.tri([x, y, z], [x + Math.sin(a) * 0.07, y + h, z + 0.01], [x + Math.sin(a + 0.3) * 0.07, y + h * 0.9, z - 0.01], col); } }
        else if (kind < 0.55) { b.cyl(x, y, z, 0.025, 0.04, 6, shade(col, 0.8), 0.02); b.anim = 6; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; b.seg([x + Math.cos(a) * 0.015, y + 0.04, z + Math.sin(a) * 0.015], [x + Math.cos(a) * 0.04, y + 0.09, z + Math.sin(a) * 0.04], 0.005, 0.002, col, 3); } b.anim = 0; }
        else if (kind < 0.75) b.ball(x, y + 0.01, z, 0.025 + hash2(i, k) * 0.03, rgb(96, 90, 82), 5, 3);
        else { b.dome(x, y, z, 0.03, 0.015, 0.025, rgb(236, 220, 196), 6, 2); }
      }
      if (t === 'R') for (let k = 0; k < 5; k++) { const x = X0 + 0.15 + hash2(i, k + 1) * 0.7, z = Z0 + 0.15 + hash2(k + 2, i) * 0.7; b.ball(x, floorAt(x, z) + 0.02, z, 0.06 + hash2(i, k) * 0.06, rgb(90, 86, 80), 6, 4); }
    }
    // the harbours: a stone jetty and a lighthouse on the headland
    for (const h of v.harbours) {
      const side = h.c === 0 ? 'w' : h.c === 8 ? 'e' : 'n'; const X = h.c - 4, Z = h.r - 4;
      const L = side === 'w' ? [-HALF - 0.55, Z + 0.62] : side === 'e' ? [HALF + 0.55, Z - 0.62] : [X + 0.62, -HALF - 0.55];
      const y = Math.max(0.1, floorAt(L[0], L[1]));
      b.cyl(L[0], y - 0.05, L[1], 0.09, 0.55, 10, rgb(236, 232, 220), 0.07); b.cyl(L[0], y + 0.25, L[1], 0.095, 0.08, 10, rgb(170, 40, 40), 0.09, false);
      b.mat = 2; b.cyl(L[0], y + 0.5, L[1], 0.06, 0.08, 8, C.lamp, 0.06); b.mat = 0; b.cyl(L[0], y + 0.58, L[1], 0.08, 0.06, 8, rgb(60, 40, 30), 0);
      const J = side === 'w' ? [[-HALF - 0.1, Z - 0.2], [-HALF - 0.6, Z - 0.2]] : side === 'e' ? [[HALF + 0.1, Z + 0.2], [HALF + 0.6, Z + 0.2]] : [[X - 0.2, -HALF - 0.1], [X - 0.2, -HALF - 0.6]];
      b.limb([J[0][0], 0.02, J[0][1]], [J[1][0], 0.06, J[1][1]], 0.1, rgb(130, 120, 104));
      for (let k = 0; k < 3; k++) { const hx = L[0] + (side === 'n' ? 0.3 + k * 0.17 : (side === 'w' ? -0.35 : 0.35)), hz = L[1] + (side === 'n' ? -0.25 : 0.25 + k * 0.17); const hy = Math.max(0.05, floorAt(hx, hz)); b.box(hx, hy + 0.05, hz, 0.12, 0.1, 0.1, rgb(200, 186, 160)); b.frus(hx, hy + 0.1, hz, 0.14, 0.07, 0.12, 0.01, 0.12, rgb(120, 60, 50)); }
    }
    return b.data;
  }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform vec3 uAmbA; uniform vec3 uAmbB; uniform vec3 uSun; uniform float uHolo; uniform vec4 uLamp;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n, vec3 w){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y; vec3 amb = mix(uAmbA, uAmbB, hemi);
      // the Nautilus's arc lamps light the water around it
      vec3 lv = uLamp.xyz - w; float ld = length(lv); float lamp = uLamp.w * max(0.0, dot(n, lv / max(ld, 0.001)) * 0.7 + 0.3) / (1.0 + ld * ld * 1.6);
      float sunK = w.y < 0.0 ? exp(w.y * (uHolo > 0.5 ? 0.9 : 0.32)) : 1.0;
      return c * (amb + uSun * d * sunK + vec3(1.0, 0.82, 0.55) * lamp); }
    vec3 holo(vec3 col, vec3 w){ float l = dot(col, vec3(0.3, 0.55, 0.15)); vec3 h = mix(vec3(0.02, 0.12, 0.16), vec3(0.3, 1.0, 0.95), clamp(l * 1.4, 0.0, 1.0)); h *= 0.85 + 0.15 * sin(w.y * 90.0 + uTime * 6.0); return h; }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0);
      if (w.y < 0.0) col = uHolo > 0.5 ? mix(col, vec3(0.0, 0.06, 0.09), clamp(-w.y * 0.42, 0.0, 0.78)) : mix(col, vec3(0.05, 0.22, 0.28), clamp(-w.y * 0.16, 0.0, 0.38));
      vec3 over = max(col - 0.72, 0.0); col = min(col, 0.72) + over / (1.0 + over * 1.8);
      return mix(col, uFogC, f * 0.85); }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM; uniform vec4 uAnim;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ float an = floor(aT / 4.0 + 0.01); float mt = aT - an * 4.0; vec3 p = aP; float ph = uAnim.x;
      if (an > 0.5) {
        if (an < 1.5) { // the squid's arms curl and uncurl, each on its own beat (its angle round the head), more toward the tips
          float s = max(0.0, p.z - 0.12); float a = atan(p.y, p.x + 1e-4); vec2 rd = p.xy / max(length(p.xy), 1e-3);
          float w = sin(ph * 1.7 + a * 3.0 - s * 3.0); float curl = s * s * (0.55 + 0.45 * w) * uAnim.y;
          p.xy += rd * curl * 0.55 + vec2(-rd.y, rd.x) * sin(ph * 2.3 + a * 2.0 + s * 7.0) * 0.07 * s * uAnim.y; p.z -= curl * curl * 0.5 + s * s * 0.12 * uAnim.z; }
        else if (an < 2.5) { float tail = 0.35 + 0.65 * clamp(0.7 - p.z, 0.0, 2.2); p.x += sin(ph * 2.6 - p.z * 3.4) * 0.15 * tail * uAnim.y; p.y += sin(ph * 1.5 - p.z * 2.2) * 0.05 * tail; }
        else if (an < 3.5) { float k = 1.0 + 0.16 * sin(ph * 2.6 + p.x * 4.0 + p.z * 3.0); p.x *= k; p.z *= k; p.y += (1.0 - k) * 0.35 + sin(ph * 1.4 + p.z * 5.0) * 0.03; }
        else if (an < 4.5) { float a = ph * uAnim.w; float c = cos(a), s = sin(a); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
        else if (an < 5.5) { p.y += sin(ph * 2.0 + p.x * 3.0 + p.z * 2.0) * 0.025; }
        else if (an < 6.5) { p.x += sin(ph * 1.2 + p.y * 2.5 + p.z * 3.0) * 0.06 * max(0.0, p.y + 1.5); }
        else if (an > 7.5) { float k = 1.0 + 0.07 * sin(ph * 2.4) * clamp(-p.z * 2.0, 0.0, 1.0); p.x *= k; p.y *= k; }
      }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = mt; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT; uniform vec3 uRim; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow; uniform vec3 uHit; uniform float uWave;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 col;
      if (vT > 1.5 && vT < 2.5) { vec3 v0 = normalize(uEye - vW); float f = max(dot(n, v0), 0.0); col = vC * (0.5 + 0.7 * f) * (1.0 + uGlow) + vC * pow(f, 6.0) * 0.35;
        if (uWave > 0.0) col *= 1.0 + uWave * (0.55 * pow(0.5 + 0.5 * sin(uTime * 3.2 - (vW.x * 3.0 + vW.y * 9.0 + vW.z * 3.0)), 3.0) - 0.2); }
      else { col = lit(vC, n, vW); vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5); col += uRim * rim;
        if (vT > 0.5) { vec3 h = normalize(uLight + v); col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 24.0) * 0.55; }
        if (vT > 2.5) { // glossy black alien hulls: a sharp highlight and a reflected sky, strongest at grazing angles
          vec3 h = normalize(uLight + v); vec3 rf = reflect(-v, n); float fr = 0.12 + 0.88 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
          vec3 env = mix(vec3(0.02, 0.05, 0.08), vec3(0.42, 0.62, 0.72), smoothstep(-0.2, 0.9, rf.y)) + vec3(0.25, 0.9, 1.0) * 0.18 * pow(max(rf.y, 0.0), 12.0);
          col = col * 0.7 + env * fr * 0.85 + vec3(1.0) * pow(max(dot(n, h), 0.0), 90.0) * 1.1; } }
      col *= uTint.rgb; col += uHit;
      if (uHolo > 0.5 && (vT < 1.5 || vT > 2.5)) col = mix(col, holo(col, vW), 0.5);
      gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec4 aM; uniform mat4 uVP;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ vW = aP; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_T = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.84 + 0.2 * vnoise(p * 3.0) + 0.1 * vnoise(p * 13.0);
      if (vW.y < -1.15 && vM.z < 0.5) c *= 0.93 + 0.07 * sin(p.x * 14.0 + p.y * 5.0 + vnoise(p * 1.7) * 7.0);
      vec3 col = lit(c, n, vW);
      // caustics under the water
      if (vW.y < -0.05 && vM.z < 0.5) { vec2 q = p * 1.6 + vec2(uTime * 0.22, uTime * 0.16); float c1 = abs(sin(q.x + vnoise(q * 0.9 + uTime * 0.3) * 4.0) * sin(q.y + vnoise(q.yx * 0.8 - uTime * 0.25) * 4.0)); col += vec3(0.3, 0.55, 0.6) * pow(1.0 - c1, 6.0) * 0.2 * exp(vW.y * 0.5); }
      // vents glow, the city's runes shimmer
      col += vec3(1.0, 0.4, 0.1) * vM.x * (0.6 + 0.4 * sin(uTime * 2.3 + p.x * 3.0));
      col += vec3(0.3, 1.0, 0.75) * vM.y * (0.35 + 0.25 * sin(uTime * 1.4 + p.y * 9.0)) * step(0.85, fract(p.x * 6.0 + p.y * 3.0));
      if (uHolo > 0.5) { float hgt = vW.y * 5.0; float line = smoothstep(0.92, 1.0, abs(fract(hgt) - 0.5) * 2.0); vec3 hc = holo(col, vW) * 0.45 + vec3(0.1, 0.8, 0.9) * line * 0.35 * step(vW.y, 0.0); if (vM.z > 0.5) hc = mix(col, hc, 0.5); col = hc; }
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  // the water surface: aM.x = 1 on the board, the grid only there
  const FS_W = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM; uniform float uStorm0; uniform float uStorm1; uniform float uFog;
    void main(){ float t = uTime; vec2 p = vW.xz;
      if (vM.y > 0.5) { float dd = clamp(-vW.y / 2.6, 0.0, 1.0); vec3 gc = mix(vec3(0.09, 0.36, 0.42), vec3(0.01, 0.06, 0.12), dd); gc += vec3(0.5, 0.8, 0.85) * (1.0 - smoothstep(0.0, 0.05, -vW.y)) * 0.5; gc += vec3(0.2, 0.4, 0.45) * 0.08 * sin(vW.y * 30.0 + t); gl_FragColor = vec4(gc, 0.34 + dd * 0.32); return; }
      float nx = (vnoise(p * 2.2 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 3.1 + vec2(-t * 0.2, t * 0.3) + 7.0)) * 0.2;
      float nz = (vnoise(p * 2.6 + vec2(-t * 0.3, t * 0.15) + 3.0) - vnoise(p * 2.0 + vec2(t * 0.2, -t * 0.3) + 11.0)) * 0.2;
      float stormy = step(uStorm0, p.x + 4.5) * step(p.x + 4.5, uStorm1); nx *= 1.0 + stormy * 2.5; nz *= 1.0 + stormy * 2.5;
      vec3 n = normalize(vec3(nx, 1.0, nz)); vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 c = mix(vec3(0.05, 0.2, 0.26), vec3(0.02, 0.07, 0.12), smoothstep(0.0, 1.0, vC.x));
      vec3 col = c * (0.5 + 0.6 * d) + uAmbB * 0.08;
      vec3 hv = normalize(uLight + v); col += vec3(0.9, 0.9, 0.85) * pow(max(dot(n, hv), 0.0), 90.0) * 0.5;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.4)), v), 0.0), 4.0); col = mix(col, uFogC * 1.6 + 0.05, fr * 0.45);
      col = mix(col, vec3(0.32, 0.36, 0.42), stormy * 0.35);
      float a = 0.2 + 0.28 * fr;
      if (v.y < 0.0 && uHolo < 0.5) { // from below: Snell's window, a bright rippling disc of sky overhead, a dark silvered mirror beyond it
        float up = -v.y; vec3 nb = normalize(vec3(nx * 2.2, 1.0, nz * 2.2)); float wob = dot(nb.xz, nb.xz) * 6.0;
        float win = smoothstep(0.58, 0.72, up + (vnoise(p * 4.0 + t * 0.6) - 0.5) * 0.08);
        float sparkle = pow(vnoise(p * 9.0 + vec2(t * 0.9, -t * 0.7)) * vnoise(p * 7.0 - vec2(t * 0.5, t * 0.8)), 3.0) * 4.0;
        vec3 sky = mix(vec3(0.55, 0.8, 0.85), vec3(0.95, 1.0, 0.95), clamp(wob + sparkle, 0.0, 1.0));
        vec3 mirror = vec3(0.04, 0.16, 0.2) + vec3(0.12, 0.3, 0.32) * clamp(wob * 0.6 + sparkle * 0.3, 0.0, 1.0);
        col = mix(mirror, sky, win) * (1.0 - stormy * 0.45) * (1.0 - uFog * 0.3); a = mix(0.42, 0.75, win);
      } else if (v.y < 0.0) a = 0.3;
      if (uHolo > 0.5) {
        vec2 g = abs(fract(p + 0.5 + 4.5) - 0.5); float line = (1.0 - smoothstep(0.0, 0.03, min(g.x, g.y))) * vM.x;
        float fine = (1.0 - smoothstep(0.0, 0.012, min(abs(fract(p.x * 2.0 + 9.0) - 0.5), abs(fract(p.y * 2.0 + 9.0) - 0.5)))) * vM.x;
        col = mix(vec3(0.0, 0.05, 0.08), col * vec3(0.4, 0.8, 0.9), 0.6) + vec3(0.2, 0.95, 1.0) * (line * 0.55 + fine * 0.08) * (0.85 + 0.15 * sin(t * 2.0 + p.y));
        col += vec3(0.1, 0.4, 0.5) * vM.x * 0.06 * (0.5 + 0.5 * sin(p.y * 40.0 - t * 4.0));
        a = mix(0.62, 0.86, vM.x);
      } else { vec2 g = abs(fract(p + 0.5 + 4.5) - 0.5); float line = (1.0 - smoothstep(0.0, 0.018, min(g.x, g.y))) * vM.x; col += vec3(0.9, 0.8, 0.55) * line * 0.08; }
      col = mix(col, uFogC, uFog * 0.35);
      gl_FragColor = vec4(grade(col, vW), a); }`;

  function Renderer(canvas, hooks) {
    hooks = hooks || {};
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: false, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true });
    if (!gl) return null;
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    let lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { root.location.reload(); });
    const SPEED = () => root.SD_TEST_SPEED || 1;
    const UNAMES = ['uWave', 'uVP', 'uM', 'uTime', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uGlow', 'uFogN', 'uFogF', 'uAmbA', 'uAmbB', 'uSun', 'uHit', 'uAnim', 'uRim', 'uHolo', 'uLamp', 'uStorm0', 'uStorm1', 'uFog'];
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [ty, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(ty); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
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
    const ID = M.id(), WHITE = [1, 1, 1, 1], NOHIT = [0, 0, 0], NOANIM = [0, 0, 0, 0];
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      if (lastBuf !== m.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); lastBuf = m.buf; }
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uGlow, opt.glow || 0); gl.uniform3fv(U.uHit, opt.hit || NOHIT);
      gl.uniform4fv(U.uAnim, opt.anim || NOANIM); gl.uniform1f(U.uWave, opt.wave || 0); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawGrid(Pg, g) {
      use(Pg); const A = Pg.A; lastBuf = null; gl.bindBuffer(gl.ARRAY_BUFFER, g.vb);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, 52, 36);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    function ringModel(r0, r1, n, dash) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { if (dash && k % 3 === 2) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
    const sqModel = () => { const b = Builder(); const w = 0.04; b.quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, -0.5 + w], [-0.5, 0, -0.5 + w], [1, 1, 1]); b.quad([-0.5, 0, 0.5 - w], [0.5, 0, 0.5 - w], [0.5, 0, 0.5], [-0.5, 0, 0.5], [1, 1, 1]); b.quad([-0.5, 0, -0.5], [-0.5 + w, 0, -0.5], [-0.5 + w, 0, 0.5], [-0.5, 0, 0.5], [1, 1, 1]); b.quad([0.5 - w, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [0.5 - w, 0, 0.5], [1, 1, 1]); return b.data; };
    const fillSq = () => { const b = Builder(); b.quad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [1, 1, 1]); return b.data; };
    const arrowModel = () => { const b = Builder(); b.tri([0, 0, 0.5], [0.28, 0, 0.05], [-0.28, 0, 0.05], [1, 1, 1]); b.quad([-0.1, 0, 0.06], [0.1, 0, 0.06], [0.1, 0, -0.35], [-0.1, 0, -0.35], [1, 1, 1]); return b.data; };
    const sphereModel = () => { const b = Builder(); b.ball(0, 0, 0, 1, [1, 1, 1], 14, 8); return b.data; };

    // ---------- the scene (built per game) ----------
    let scene = null, sceneGid = null, floorAt = () => -1.5, ventTops = [];
    function buildScene(v) {
      floorAt = makeFloor(v);
      const R = HALF + EXT, n = 84, V = [], I = [];
      const vent = (X, Z) => { const c = Math.floor(X + 4.5), r = Math.floor(Z + 4.5); if (c < 0 || r < 0 || c > 8 || r > 8) return 0; const t = v.terr[r * 9 + c]; if (t !== 'V') return 0; return 0; };
      const tAt = (X, Z) => { const c = Math.floor(X + 4.5), r = Math.floor(Z + 4.5); return c < 0 || r < 0 || c > 8 || r > 8 ? 'X' : v.terr[r * 9 + c]; };
      const ventPts = [], cityPts = []; for (let i = 0; i < 81; i++) { if (v.terr[i] === 'V') ventPts.push([(i % 9) - 4, Math.floor(i / 9) - 4]); if (v.terr[i] === 'C') cityPts.push([(i % 9) - 4, Math.floor(i / 9) - 4]); }
      for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
        const X = -R + 2 * R * k / n, Z = -R + 2 * R * i / n, h = floorAt(X, Z), e = 0.04;
        const nn = norm([-(floorAt(X + e, Z) - floorAt(X - e, Z)) / (2 * e), 1, -(floorAt(X, Z + e) - floorAt(X, Z - e)) / (2 * e)]);
        const t = tAt(X, Z); let c;
        if (h > -0.05) c = mix(rgb(96, 104, 70), rgb(150, 140, 110), smooth(0, 0.5, fbm(X * 3, Z * 3)));
        else if (h > -1.15) c = mix(rgb(110, 104, 96), rgb(84, 80, 76), fbm(X * 4, Z * 4));
        else c = mix(rgb(150, 136, 102), rgb(118, 108, 86), fbm(X * 2, Z * 2));
        if (t === 'T') c = mix(c, rgb(40, 44, 58), 0.6); if (t === 'K') c = mix(c, rgb(70, 110, 60), 0.35); if (t === 'V') c = mix(c, rgb(46, 36, 34), 0.75); if (t === 'C') c = mix(c, rgb(170, 168, 150), 0.5);
        if (Math.abs(X) > HALF || Math.abs(Z) > HALF) c = shade(c, 0.85);
        let vg = 0; for (const q of ventPts) for (let j = 0; j < 3; j++) { const d = Math.hypot(X - q[0] - (hash2(j, q[0]) - 0.5) * 0.4, Z - q[1] - (hash2(q[1], j) - 0.5) * 0.4); vg = Math.max(vg, 1 - smooth(0.02, 0.35, d)); }
        let cg = 0; for (const q of cityPts) cg = Math.max(cg, 1 - smooth(0.25, 0.5, Math.max(Math.abs(X - q[0]), Math.abs(Z - q[1]))));
        V.push(X, h, Z, nn[0], nn[1], nn[2], c[0], c[1], c[2], vg * 0.8, cg, h > -0.05 ? 1 : 0, 0);
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b2 = a + 1, c2 = a + n + 1, d = c2 + 1; I.push(a, c2, b2, b2, c2, d); }
      // the diorama's skirt: strata down the four sides
      const S = [], SI = []; let base = 0; const sk = (pts) => { for (let j = 0; j < pts.length; j++) { const [X, Z, nx, nz] = pts[j], h = floorAt(X, Z); for (const y of [h, -3.4]) { const k2 = (y - (-3.4)) / Math.max(0.01, h + 3.4); const col = y === h ? rgb(120, 104, 80) : rgb(40, 30, 24); S.push(X, y, Z, nx, 0, nz, col[0], col[1], col[2], 0, 0, 1, 0); } if (j) { const a = base + (j - 1) * 2; SI.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } base += pts.length * 2; };
      const m = 60, line = (f) => { const p = []; for (let j = 0; j <= m; j++) p.push(f(j / m)); return p; };
      sk(line(u => [-R + 2 * R * u, R, 0, 1])); sk(line(u => [-R + 2 * R * u, -R, 0, -1])); sk(line(u => [R, -R + 2 * R * u, 1, 0])); sk(line(u => [-R, -R + 2 * R * u, -1, 0]));
      // the water: the board and its rim
      const WV = [], WI = [], wn = 48;
      for (let i = 0; i <= wn; i++) for (let k = 0; k <= wn; k++) { const X = -R + 2 * R * k / wn, Z = -R + 2 * R * i / wn, on = Math.abs(X) <= HALF + 0.001 && Math.abs(Z) <= HALF + 0.001 ? 1 : 0; const dep = clamp((-floorAt(X, Z)) / 2.4, 0, 1); WV.push(X, 0, Z, 0, 1, 0, dep, 0, 0, on, 0, 0, 0); }
      for (let i = 0; i < wn; i++) for (let k = 0; k < wn; k++) { const a = i * (wn + 1) + k, b2 = a + 1, c2 = a + wn + 1, d = c2 + 1; WI.push(a, c2, b2, b2, c2, d); }
      // the glass walls of the water (the cut-away)
      const G = [], GI = []; let gb = 0; const wall = (pts) => { for (let j = 0; j < pts.length; j++) { const [X, Z] = pts[j], h = Math.min(0, floorAt(X, Z)); for (const y of [0, h]) G.push(X, y, Z, 0, 0, 1, clamp(-y / 2.4, 0, 1), 0, 0, 0, 1, 0, 0); if (j) { const a = gb + (j - 1) * 2; GI.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } gb += pts.length * 2; };
      wall(line(u => [-R + 2 * R * u, R])); wall(line(u => [-R + 2 * R * u, -R])); wall(line(u => [R, -R + 2 * R * u])); wall(line(u => [-R, -R + 2 * R * u]));
      const mk = (Vv, Ii) => ({ vb: buf(new Float32Array(Vv)), ib: buf(new Uint16Array(Ii), gl.ELEMENT_ARRAY_BUFFER), n: Ii.length });
      if (scene) for (const k of ['floor', 'skirt', 'water', 'glass']) { gl.deleteBuffer(scene[k].vb); gl.deleteBuffer(scene[k].ib); }
      scene = { floor: mk(V, I), skirt: mk(S, SI), water: mk(WV, WI), glass: mk(G, GI) };
      delete models.props; model('props', () => floorProps(v, floorAt));
      delete models.cityGlow; model('cityGlow', () => { const b = Builder(), X = v.city.c - 4, Z = v.city.r - 4, y0 = floorAt(X, Z) + 0.2, n = 16; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, lo = [0.1, 0.32, 0.24], hi = [0, 0, 0]; b.tri([X + Math.cos(a0) * 0.18, y0, Z + Math.sin(a0) * 0.18], [X + Math.cos(a1) * 0.18, y0, Z + Math.sin(a1) * 0.18], [X + Math.cos(a1) * 0.45, -0.1, Z + Math.sin(a1) * 0.45], lo, lo, hi); b.tri([X + Math.cos(a0) * 0.18, y0, Z + Math.sin(a0) * 0.18], [X + Math.cos(a1) * 0.45, -0.1, Z + Math.sin(a1) * 0.45], [X + Math.cos(a0) * 0.45, -0.1, Z + Math.sin(a0) * 0.45], lo, hi, hi); } return b.data; });
      ventTops = []; for (let i = 0; i < 81; i++) if (v.terr[i] === 'V') { const X0 = (i % 9) - 4.5, Z0 = Math.floor(i / 9) - 4.5; for (let k = 0; k < 3; k++) { const x = X0 + 0.25 + hash2(i, k) * 0.5, z = Z0 + 0.25 + hash2(k, i) * 0.5, h = 0.2 + hash2(i, k + 5) * 0.25; ventTops.push([x, floorAt(x, z) + h + 0.03, z]); } }
      // brass rails along the top of the diorama (the sub's view)
      delete models.rails; model('rails', () => { const b = Builder(); b.mat = 1; const R2 = R + 0.02; for (const [a, c] of [[[-R2, -R2], [R2, -R2]], [[R2, -R2], [R2, R2]], [[R2, R2], [-R2, R2]], [[-R2, R2], [-R2, -R2]]]) { b.limb([a[0], 0.04, a[1]], [c[0], 0.04, c[1]], 0.06, C.brass); b.limb([a[0], -3.4, a[1]], [c[0], -3.4, c[1]], 0.08, C.brassD); } for (const [x, z] of [[-R2, -R2], [R2, -R2], [R2, R2], [-R2, R2]]) { b.limb([x, -3.4, z], [x, 0.04, z], 0.08, C.brassD); b.ball(x, 0.1, z, 0.09, C.brass, 8, 5); } b.mat = 0; return b.data; });
      sceneGid = v.gid;
    }

    // ---------- camera ----------
    let LIGHT = norm([-0.45, 0.8, 0.35]);
    let vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 20, 20], fovy = 0.7;
    const cam = { yaw: 0, pitch: 0.9, dist: 16, tx: 0, ty0: 0, tz: 0, ty: { yaw: 0, pitch: 0.9, dist: 16, tx: 0, tz: 0, ty0: 0 }, fitDist: 16, maxD: 30, minD: 3, user: 0, shake: 0, home: true, safe: { l: 0, t: 0, r: 0, b: 0 }, shift: [0, 0], porthole: 0 };
    const SHIFT = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cam.shift[0], cam.shift[1], 0, 1];
    const viewMat = (yaw, pitch, dist, tx, tz, ty0) => { const c = [tx, ty0 || 0, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, Math.max(0.05, dist * 0.03), dist * 4 + 40), M.look(e, c, [0, 1, 0]))) }; };
    const fw = () => vw - cam.safe.l - cam.safe.r, fh = () => vh - cam.safe.t - cam.safe.b;
    const portrait = () => fw() / Math.max(1, fh()) < 0.85;
    let side = 'alien';
    const squarish = () => fw() / Math.max(1, fh()) < 1.2;
    function homePitch() { return side === 'sub' ? (squarish() ? 1.0 : 0.55) : (portrait() ? 1.12 : 0.95); }
    function homeYaw() { return side === 'sub' ? 0.32 : 0; }
    function fit(instant) {
      const S2 = cam.safe; cam.shift = [(S2.l - S2.r) / vw, (S2.b - S2.t) / vh];
      const x0 = -1 + 2 * S2.l / vw, x1 = 1 - 2 * S2.r / vw, y1 = 1 - 2 * S2.t / vh, y0 = -1 + 2 * S2.b / vh, mx = (x1 - x0) * 0.01, my = (y1 - y0) * 0.02;
      const R = HALF + (side === 'sub' ? 0.9 : 0.5), pts = [];
      for (const [x, z] of [[-R, -R], [R, -R], [R, R], [-R, R], [0, R], [0, -R], [R, 0], [-R, 0]]) { pts.push([x, 0.5, z]); if (side === 'sub') pts.push([x, squarish() ? -1.2 : -2.6, z]); }
      const pitch = homePitch(), yaw = homeYaw(), ty0 = side === 'sub' ? -0.7 : 0;
      let lo = 3, hi = 120;
      for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2, V2 = viewMat(yaw, pitch, d, 0, 0, ty0).VP; let ok = true; for (const p of pts) { const q = M.ap4(V2, p); if (q[3] <= 0) { ok = false; break; } const sx = q[0] / q[3], sy = q[1] / q[3]; if (sx < x0 + mx || sx > x1 - mx || sy > y1 - my || sy < y0 + my) { ok = false; break; } } if (ok) hi = d; else lo = d; }
      cam.fitDist = hi; cam.maxD = hi * 1.5; cam.minD = Math.max(2, hi * 0.15);
      cam.fit = { yaw, pitch, dist: hi, tx: 0, tz: 0, ty0 };
      if (cam.home) { Object.assign(cam.ty, cam.fit); if (instant) Object.assign(cam, cam.fit); }
    }
    let safeT = -9;
    function checkSafe() { if (!hooks.safe || t - safeT < 0.4) return; safeT = t; const o = hooks.safe() || {}; const n = { l: Math.round(o.l || 0), t: Math.round(o.t || 0), r: Math.round(o.r || 0), b: Math.round(o.b || 0) }; const c = cam.safe; if (Math.abs(n.l - c.l) + Math.abs(n.t - c.t) + Math.abs(n.r - c.r) + Math.abs(n.b - c.b) > 6) { cam.safe = n; fit(!cam.ready2); cam.ready2 = true; } }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); safeT = -9; checkSafe(); fit(!cam.ready); cam.ready = true; }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 5), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k; cam.ty0 += ((T2.ty0 || 0) - cam.ty0) * k;
      let e, c;
      if (cam.porthole > 0.01 && PH.P) {
        // the viewport: from the Nautilus's bow, looking where it heads
        const v2 = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz, cam.ty0), f = PH.face, P = PH.P;
        const pe = [P[0] - Math.sin(f) * 0.5, P[1] + 0.08, P[2] - Math.cos(f) * 0.5], pc = [P[0] + Math.sin(f + PH.look) * 3, P[1] - 0.25, P[2] + Math.cos(f + PH.look) * 3];
        const u = ease(cam.porthole); e = [lerp(v2.e[0], pe[0], u), lerp(v2.e[1], pe[1], u), lerp(v2.e[2], pe[2], u)]; c = [lerp(v2.c[0], pc[0], u), lerp(v2.c[1], pc[1], u), lerp(v2.c[2], pc[2], u)];
        fovy = lerp(0.7, 1.15, u);
      } else { const v2 = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz, cam.ty0); e = v2.e; c = v2.c; fovy = 0.7; }
      const s = cam.shake * 0.004 * Math.max(1, cam.dist / 10); eye = e;
      const near = cam.porthole > 0.5 ? 0.02 : Math.max(0.05, cam.dist * 0.03);
      VP = M.mul(SHIFT(), M.mul(M.persp(fovy, vw / vh, near, cam.dist * 4 + 40), M.look(s ? [e[0] + (Math.random() - 0.5) * s, e[1] + (Math.random() - 0.5) * s, e[2] + (Math.random() - 0.5) * s] : e, c, [0, 1, 0])));
      IVP = M.inv(VP);
    }
    function project(p) { const q = M.ap4(VP, p); if (q[3] <= 0.01) return null; return [(q[0] / q[3] * 0.5 + 0.5) * vw, (1 - (q[1] / q[3] * 0.5 + 0.5)) * vh, vh / (q[3] * 2 * Math.tan(fovy / 2)), q[3]]; }
    function pickPlane(sx, sy, y0) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (Math.abs(d[1]) < 1e-5) return null; const tt = ((y0 || 0) - A[1]) / d[1]; if (tt < 0) return null;
      return [A[0] + d[0] * tt, y0 || 0, A[2] + d[2] * tt];
    }
    const clampPan = () => { const r = Math.hypot(cam.ty.tx, cam.ty.tz), m = 5; if (r > m) { cam.ty.tx *= m / r; cam.ty.tz *= m / r; } };
    function bringIntoView(Pt) { if (cam.user > 0 || cam.porthole > 0.5) return; const p = project(Pt); const off = !p || p[0] < cam.safe.l + 30 || p[0] > vw - cam.safe.r - 30 || p[1] < cam.safe.t + 40 || p[1] > vh - cam.safe.b - 30; if (off) { cam.home = false; cam.ty.tx = Pt[0] * 0.6; cam.ty.tz = Pt[2] * 0.6; clampPan(); } }
    function home() { cam.home = true; fit(false); Object.assign(cam.ty, cam.fit); }
    // key moments get a close-up; the end of the turn goes back to the whole sea
    function closeUp(P, k) { if (cam.user > 0 || cam.porthole > 0.5) return; cam.home = false; cam.closeUp = true; cam.ty.tx = clamp(P[0], -4, 4); cam.ty.tz = clamp(P[2], -4, 4); cam.ty.ty0 = Math.min(0, P[1]) * 0.6; cam.ty.dist = cam.fitDist * (k || 0.45); }

    // ---------- state, the view and the replay ----------
    let view = null, vis = null, ui = {}, t = 0, lastTurnShown = null;
    const queue = []; let cur = null, curT = 0, skipAll = false, beat = null;
    const parts = [], labels = [], rings = [], shells = [], flashes = [], columns = [];
    const anim = {}; // per piece: { P (world), face }
    const PH = { P: null, face: null, look: 0 };
    const snd = k => hooks.sound && hooks.sound(k);
    const speedK = () => SPEED() * (fastBots() ? 0.45 : 1) * (reduced ? 0.5 : 1);
    const fastBots = () => !!(hooks.fastBots && hooks.fastBots());
    const step = (dur, start, tick, end, tag) => queue.push({ tag: tag || '', base: dur, dur: dur * speedK(), start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) });
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { queue.length = 0; cur = null; skipAll = false; beat = null; hooks.seq && hooks.seq(null); };
    const label = (text, Pt, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - Pt[0], l.P[2] - Pt[2]) < 0.8 && t - l.t0 < l.dur * 0.8) lift += 0.42; labels.push({ text, P: [Pt[0], Pt[1] + lift, Pt[2]], color: color || '#fff', t0: t, dur: dur || 1.7, big }); };
    const headline = (text, color, subt) => { if (hooks.headline) hooks.headline(text, color, subt); };
    const seqInfo = (o) => hooks.seq && hooks.seq(o);
    const part = (Pt, V, life, kind, s, col) => parts.push({ P: Pt.slice(), V, life: 0, max: life, kind, s, col });
    function splash(Pt, n, big) { columns.push({ P: [Pt[0], 0, Pt[2]], t0: t, dur: big ? 1.5 : 1.1, h: big ? 1.5 : 0.9, r: big ? 0.16 : 0.1 }); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (big ? 1.0 : 0.6) * (0.4 + Math.random()); part([Pt[0], 0.02, Pt[2]], [Math.cos(a) * v * 0.5, (big ? 2.4 : 1.4) * (0.5 + Math.random()), Math.sin(a) * v * 0.5], 1.0, 'drop', 0.03); } for (let i = 0; i < 4; i++) part([Pt[0] + (Math.random() - 0.5) * 0.4, 0.02, Pt[2] + (Math.random() - 0.5) * 0.4], [0, 0.05, 0], 1.4, 'foam', big ? 0.5 : 0.3); }
    function boom(Pt, k, col) { part(Pt, [0, 0, 0], 0.5, 'flash', 0.8 * k, col); part([Pt[0], Pt[1] + 0.1, Pt[2]], [0, 0.4, 0], 0.9, 'fire', 0.4 * k, col); for (let i = 0; i < 14 * k; i++) { const a = Math.random() * TAU, v = 0.8 + Math.random() * 1.6; part(Pt, [Math.cos(a) * v, 0.6 + Math.random() * 1.8, Math.sin(a) * v], 0.6, 'spark', 0.02, col); } for (let i = 0; i < 3 * k; i++) part([Pt[0] + (Math.random() - 0.5) * 0.3, Pt[1], Pt[2] + (Math.random() - 0.5) * 0.3], [(Math.random() - 0.5) * 0.15, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.15], 2.4, 'smoke', 0.2); cam.shake = Math.max(cam.shake, 6 * k); }
    function bubbles(Pt, n) { for (let i = 0; i < n; i++) part([Pt[0] + (Math.random() - 0.5) * 0.3, Pt[1], Pt[2] + (Math.random() - 0.5) * 0.3], [(Math.random() - 0.5) * 0.1, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.1], 1.6, 'bubble', 0.025 + Math.random() * 0.03); }
    function ring(P, r, col, dur, opt) { rings.push(Object.assign({ P: P.slice(), r, col, t0: t, dur }, opt || {})); }
    // a ping: a shell of sound spreading through the water, reaching 25 in the shallows and 15 in the deep (seen from both sides)
    function pingFx(P, k) { const P0 = [P[0], 0.02, P[2]]; k = k || 1; ring(P0, 2.5 * k, '#ff4f9a', 1.3, { shell: true }); ring([P[0], DY.shallow, P[2]], 2.5 * k, '#ff6ab0', 1.3); ring([P[0], DY.deep, P[2]], 1.5 * k, '#ff6ab0', 1.3); ring(P0, 2.5 * k, '#ff9ad0', 0.9); flashes.push({ P: [P[0], 0.1, P[2]], t0: t, dur: 0.5, col: '#ff8ad0', r: 0.35 }); }
    const A_ = k => anim[k] || (anim[k] = {});
    const isMine = pid => !!(hooks.isMine && hooks.isMine(pid));
    function setView(v, uiState, opts) {
      ui = uiState || {};
      if (!v) { view = null; vis = null; resetQ(); return; }
      const fresh = !view || view.gid !== v.gid || view.side !== v.side || (view.side === 'sub' && view.pid !== v.pid);
      if (sceneGid !== v.gid) buildScene(v);
      if (v.side !== side) { side = v.side; cam.home = true; cam.porthole = 0; PH.on = false; fit(true); }
      view = v;
      if (fresh) { vis = makeVis(v); resetQ(); lastTurnShown = v.last ? v.last.turn : 0; if (opts && opts.replayLast && v.last) { vis = makeVis(v, true); lastTurnShown = v.last.turn - 1; } }
      if (v.last && v.last.turn > lastTurnShown) { const prev = lastTurnShown; lastTurnShown = v.last.turn; if (v.last.turn === prev + 1) playTurn(v.last, v); else { vis = makeVis(v); } }
      if (!busy()) sync();
    }
    // what's drawn: the view's pieces, with positions the replay can move
    function makeVis(v, beforeLast) {
      const tr = v.me && v.me.track || [];
      const o = { side: v.side, ships: (v.ships || []).filter(s => s.exact !== false && s.alive !== false).map(s => Object.assign({}, s)), buoys: (v.side === 'sub' ? v.me.buoys : v.buoys).map(b => Object.assign({}, b)), probes: v.side === 'alien' ? v.probes.map(p => Object.assign({}, p)) : [], contacts: v.side === 'sub' ? v.contacts.map(c => Object.assign({}, c)) : [], me: v.me ? Object.assign({}, v.me) : null, ally: (v.ally || []).map(a => Object.assign({}, a)), readings: [], blips: [], marks: [] };
      if (o.me && tr.length >= 2) { for (let i = tr.length - 1; i > 0; i--) { const dx = tr[i].x - tr[i - 1].x, dy = tr[i].y - tr[i - 1].y; if (Math.abs(dx) + Math.abs(dy) > 1) { o.me.face = Math.atan2(dx, dy); break; } } if (o.me.face != null && PH.face == null) PH.face = o.me.face; }
      if (beforeLast && v.last) {
        if (v.side === 'alien') { for (const m of v.last.moves) { const s = o.ships.find(x => x.id === m.ship); if (s) { s.x = m.from.x; s.y = m.from.y; } } for (const id of v.last.buoysLost) { const b = o.buoys.find(x => x.id === id); if (b) b.alive = true; } }
        else if (o.me && v.last.path && v.last.path.length) { o.me.x = v.last.path[0].x; o.me.y = v.last.path[0].y; o.me.depth = v.last.from ? v.last.from.depth : o.me.depth; for (const m of v.last.shipMoves || []) { const s = o.ships.find(x => x.id === m.id); if (s) { s.x = m.from.x; s.y = m.from.y; } } }
      }
      if (v.side === 'alien') for (const h of v.hist.slice(beforeLast ? -4 : -3)) { if (beforeLast && h === v.last) continue; addMarks(o, h, v); }
      return o;
    }
    function addMarks(o, h, v) {
      for (const r of h.readings) o.readings.push(Object.assign({ turn: h.turn }, r));
      for (const pg of h.pings) for (const c of pg.contacts) o.blips.push({ x: c.x, y: c.y, depth: c.depth, turn: h.turn });
      for (const s of h.sightings) o.marks.push({ kind: 'sight', x: s.x, y: s.y, turn: h.turn });
      for (const g of h.glows) o.marks.push({ kind: 'glow', x: g.x, y: g.y, turn: h.turn });
      for (const s of h.salvos) o.marks.push({ kind: s.result === 'hit' ? 'hit' : 'miss', c: s.sq.c, r: s.sq.r, turn: h.turn, deep: s.kind === 'charge' });
    }
    function sync() {
      if (!view) return; const keep = vis ? { readings: vis.readings, blips: vis.blips, marks: vis.marks } : null;
      vis = makeVis(view); for (const k in anim) delete anim[k];
      if (view.side === 'alien') { vis.readings = []; vis.blips = []; vis.marks = []; for (const h of view.hist.slice(-3)) addMarks(vis, h, view); }
    }
    // ---------- playing a turn, beat by beat (Andy's rule: the pick, the target, then the move) ----------
    const shipP = s => { const a = anim['s' + s.id]; return a && a.P ? a.P : [WX(s.x), 0, WZ(s.y)]; };
    const subP = () => { const a = anim.me; return a && a.P ? a.P : P3(vis.me, vis.me.depth); };
    const pidOfShip = id => { const s = (view.ships || []).find(x => x.id === id); return s ? s.owner : null; };
    function playTurn(h, v) {
      const T = h.turn;
      step(0.5, () => { seqInfo({ stage: 'turn', turn: T }); headline(`Turn ${T}`, side === 'sub' ? '#f2c66a' : '#6ff4ff', v.side === 'sub' ? 'What the Nautilus heard' : 'What the buoys heard'); }, null, null, 'turn');
      if (v.side === 'alien') playAlien(h, v); else playSub(h, v);
      step(0.2, null, null, () => { seqInfo(null); if (cam.closeUp && cam.user <= 0) { cam.closeUp = false; home(); } hooks.turnShown && hooks.turnShown(T); }, 'end');
    }
    function playAlien(h, v) {
      // 1. every ship: picked, its course and target shown, then it moves (own ships quickly)
      const acts = {}; for (const s of h.salvos) acts[s.ship] = s; for (const p of h.pings) acts[p.ship] = { kind: 'ping' }; for (const d of h.drops) acts[d.ship] = { kind: 'probe' }; for (const l of h.lays) acts[l.ship] = { kind: 'lay' }; for (const id of h.shields) acts[id] = { kind: 'shield' };
      for (const m of h.moves) {
        const s0 = vis.ships.find(x => x.id === m.ship); if (!s0) continue;
        const mine = isMine(pidOfShip(m.ship)), a = acts[m.ship];
        const A0 = [WX(m.from.x), 0, WZ(m.from.y)], B0 = [WX(m.to.x), 0, WZ(m.to.y)], moved = Math.hypot(B0[0] - A0[0], B0[2] - A0[2]) > 0.05;
        const what = a ? (a.kind === 'salvo' ? `salvo ${SD.sqName(a.aim)}!` : a.kind === 'charge' ? `deep charge ${SD.sqName(a.aim)}` : a.kind === 'ping' ? 'ping' : a.kind === 'probe' ? 'drops a probe' : a.kind === 'lay' ? 'lays a buoy' : 'shield dome') : moved ? 'moves' : 'holds';
        if (!mine) step(0.95, () => { beat = { stage: 'pick', P: A0, color: '#6ff4ff', t0: t, text: `${s0.name}: ${what}` }; bringIntoView(A0); seqInfo({ stage: 'pick', ship: m.ship, text: s0.name }); snd('hum'); }, null, null, 'pick:' + m.ship);
        if (!mine && (moved || (a && a.aim))) step(0.85, () => { const tgt = a && a.aim ? [WX(SD.sqCentre(a.aim.c, a.aim.r).x), 0, WZ(SD.sqCentre(a.aim.c, a.aim.r).y)] : null; beat = { stage: 'aim', P: A0, path: moved ? [A0, B0] : null, sq: a && a.aim, tgt, color: a && a.aim ? '#ff5a7a' : '#6ff4ff', t0: t }; seqInfo({ stage: 'aim', ship: m.ship }); }, null, null, 'aim:' + m.ship);
        if (moved) step(mine ? 0.45 : 0.9, () => { A_('s' + m.ship).P = A0.slice(); A_('s' + m.ship).face = Math.atan2(B0[0] - A0[0], B0[2] - A0[2]); seqInfo({ stage: 'move', ship: m.ship }); snd('glide'); }, k => { const e = ease(k); A_('s' + m.ship).P = [lerp(A0[0], B0[0], e), 0, lerp(A0[2], B0[2], e)]; if (Math.random() < 0.3) part([A_('s' + m.ship).P[0], 0.02, A_('s' + m.ship).P[2]], [0, 0.04, 0], 1.0, 'foam', 0.16); }, () => { s0.x = m.to.x; s0.y = m.to.y; A_('s' + m.ship).P = null; beat = null; }, 'move:' + m.ship);
        else step(0.05, null, null, () => { beat = null; }, 'hold:' + m.ship);
      }
      for (const tw of h.tows) step(0.4, () => { const b = vis.buoys.find(x => x.id === tw.buoy); if (b) { b.x = tw.to.x; b.y = tw.to.y; } label('Buoy towed', [WX(tw.to.x), 0.4, WZ(tw.to.y)], '#6ff4ff'); });
      // 2. pings: a ring sweeps out and every contact shows (no one knows what it is)
      for (const pg of h.pings) step(1.2, () => { const P = [WX(pg.at.x), 0.05, WZ(pg.at.y)]; pingFx(P); snd('ping'); label('PING', [P[0], 0.7, P[2]], '#ff8ac0'); bringIntoView(P); seqInfo({ stage: 'ping', ship: pg.ship }); }, null, () => { for (const c of pg.contacts) { vis.blips.push({ x: c.x, y: c.y, depth: c.depth, turn: h.turn, born: t }); } if (pg.contacts.length) label(`${pg.contacts.length} contact${pg.contacts.length > 1 ? 's' : ''}`, [WX(pg.at.x), 0.9, WZ(pg.at.y)], '#ff8ac0'); else label('nothing', [WX(pg.at.x), 0.9, WZ(pg.at.y)], '#9ab'); }, 'ping');
      // 3. salvos and deep charges: shells arc onto the square, HIT or MISS
      for (const s of h.salvos) {
        const sh = vis.ships.find(x => x.id === s.ship) || (view.ships || []).find(x => x.id === s.ship); if (!sh) continue;
        const A0 = [WX(sh.x), 0.3, WZ(sh.y)], c = SD.sqCentre(s.sq.c, s.sq.r), B0 = [WX(c.x), s.kind === 'charge' ? DY.deep : 0, WZ(c.y)];
        step(0.9, () => { shells.push({ A: A0, B: [B0[0], 0, B0[2]], t0: t, dur: 0.8, col: s.kind === 'charge' ? '#ffb04a' : '#ff4f7a' }); flashes.push({ P: A0, t0: t, dur: 0.35, col: s.kind === 'charge' ? '#ffd08a' : '#ff8ab0', r: 0.3 }); sparksAt(A0, s.kind === 'charge' ? '#ffd08a' : '#ff8ad0'); snd(s.kind === 'charge' ? 'drop' : 'salvo'); bringIntoView(B0); seqInfo({ stage: 'salvo', sq: SD.sqName(s.sq) }); }, null, () => {
          if (s.kind === 'charge') { boom(B0, 0.9, '#ffb060'); bubbles(B0, 18); } else { splash(B0, 18, true); boom([B0[0], 0.05, B0[2]], 0.6, '#ff9a5a'); }
          snd(s.result === 'hit' ? 'boom' : 'splash');
          vis.marks.push({ kind: s.result === 'hit' ? 'hit' : 'miss', c: s.sq.c, r: s.sq.r, turn: h.turn, born: t, deep: s.kind === 'charge' });
          label(s.cliff ? 'on the cliffs' : s.result === 'hit' ? 'HIT!' : 'miss', [B0[0], 0.6, B0[2]], s.result === 'hit' ? '#ff6a4a' : '#9fb4c0', 1.6, s.result === 'hit');
          if (s.scattered) label('off target', [B0[0], 1.0, B0[2]], '#c0c8d0');
        }, 'salvo');
      }
      for (const d of h.drops) step(0.6, () => { const P = [WX(d.x), -0.2, WZ(d.y)]; bubbles(P, 10); label('probe away', [P[0], 0.6, P[2]], '#ff8ad8'); if (!vis.probes.some(p => p.id === d.probe)) vis.probes.push({ id: d.probe, x: d.x, y: d.y, ttl: 4 }); snd('drop'); });
      for (const l of h.lays) step(0.5, () => { if (!vis.buoys.some(b => b.id === l.buoy)) vis.buoys.push({ id: l.buoy, name: 'new', x: l.x, y: l.y, alive: true }); label('buoy laid', [WX(l.x), 0.5, WZ(l.y)], '#6ff4ff'); });
      // 4. struck from below
      for (const s of h.struck) step(1.3, () => { const P = [WX(s.x), 0.1, WZ(s.y)]; closeUp(P, 0.5); if (s.shielded) { ring(P, 0.7, '#7af4ff', 0.6, { sphere: true }); label('Something hit the shield!', [P[0], 0.9, P[2]], '#7af4ff', 1.8, true); snd('clang'); return; } boom(P, s.sunk ? 1.6 : 1.0, '#ffb070'); splash(P, 24, true); label(s.sunk ? 'SUNK from below!' : 'Struck from below!', [P[0], 1.0, P[2]], '#ff7a5a', 2.0, true); snd(s.sunk ? 'sink' : 'boom'); const sh = vis.ships.find(x => x.id === s.ship); if (sh) { sh.hull = Math.max(0, sh.hull - s.dmg); if (s.sunk) sh.sinking = t; } seqInfo({ stage: 'struck', ship: s.ship }); });
      for (const id of h.buoysLost) step(0.6, () => { const b = vis.buoys.find(x => x.id === id); if (!b) return; b.alive = false; b.lostAt = t; label('buoy lost', [WX(b.x), 0.5, WZ(b.y)], '#ff9a7a'); snd('fizz'); });
      for (const id of h.probesLost) step(0.4, () => { const p = vis.probes.find(x => x.id === id); if (p) { label('probe lost', [WX(p.x), 0.3, WZ(p.y)], '#ff9a7a'); vis.probes = vis.probes.filter(x => x !== p); } });
      // 5. the readings: ripples rise on the grid one by one
      const rs = h.readings.slice();
      if (rs.length) step(0.4, () => { headline('The buoys report', '#6ff4ff', `${rs.length} reading${rs.length > 1 ? 's' : ''}`); seqInfo({ stage: 'readings', n: rs.length }); });
      for (const r of rs) step(fastBots() ? 0.35 : 0.6, () => { vis.readings.push(Object.assign({ turn: h.turn, born: t }, r)); const P = [WX(r.at.x), 0.03, WZ(r.at.y)]; ring(P, r.sure / 10 + 0.3, r.mag >= 3 ? '#ff5ad8' : r.mag === 2 ? '#ffc24a' : '#7af4ff', 1.2); snd('blip'); hooks.reading && hooks.reading(r); }, null, null, 'reading');
      for (const p of h.probeReports) step(0.4, () => { const P = [WX(p.at.x), -0.2, WZ(p.at.y)]; ring(P, 0.4, '#ff8ad8', 0.9); vis.readings.push(Object.assign({ turn: h.turn, born: t, probe: true, buoys: [], sure: 2 }, p)); });
      for (const s of h.sightings) step(0.8, () => { vis.marks.push({ kind: 'sight', x: s.x, y: s.y, turn: h.turn, born: t }); label('a dark shape!', [WX(s.x), 0.6, WZ(s.y)], '#ffe08a', 1.8, true); snd('alarm'); closeUp([WX(s.x), 0, WZ(s.y)], 0.6); });
      for (const g of h.glows) step(0.6, () => { vis.marks.push({ kind: 'glow', x: g.x, y: g.y, turn: h.turn, born: t }); label('a glow under the water', [WX(g.x), 0.5, WZ(g.y)], '#9ae8ff'); });
      for (const w of h.wrecks) step(1.2, () => { const P = [WX(w.x), 0, WZ(w.y)]; splash(P, 30, true); bubbles([P[0], -0.4, P[2]], 30); label('Wreckage rising!', [P[0], 0.9, P[2]], '#ffd36b', 2.2, true); snd('sink'); });
    }
    function playSub(h, v) {
      const me = vis.me; if (!me) return;
      // 1. our own course
      const path = (h.path || []).map(p => [WX(p.x), DY[h.depth || me.depth], WZ(p.y)]);
      const d0 = h.from ? DY[h.from.depth] : DY[me.depth];
      if (path.length > 1) {
        const mine = isMine(v.pid); const D = path.reduce((a, p, i) => i ? a + Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]) : 0, 0);
        if (!mine) step(0.9, () => { beat = { stage: 'pick', P: [path[0][0], d0, path[0][2]], color: '#f2c66a', t0: t, text: me.name }; seqInfo({ stage: 'pick', sub: true }); }, null, null, 'subpick');
        if (!mine) step(0.8, () => { beat = { stage: 'aim', P: [path[0][0], d0, path[0][2]], path, color: '#f2c66a', t0: t }; seqInfo({ stage: 'aim', sub: true }); }, null, null, 'subaim');
        step(clamp(D * 0.35, 0.6, 1.4) * (mine ? 0.8 : 1), () => { A_('me').P = [path[0][0], d0, path[0][2]]; seqInfo({ stage: 'move', sub: true }); snd(h.drive === 'flank' ? 'screw' : 'hum'); if (h.surprise) label('Surprise turn!', [path[0][0], 0.5, path[0][2]], '#f2c66a', 1.6, true); }, k => {
          const n = path.length - 1, u = k * n, i = Math.min(n - 1, Math.floor(u)), fr = u - i, P0 = path[i], P1 = path[i + 1];
          const y = lerp(d0, DY[h.depth], smooth(0, 1, k)); A_('me').P = [lerp(P0[0], P1[0], fr), y, lerp(P0[2], P1[2], fr)]; A_('me').face = Math.atan2(P1[0] - P0[0], P1[2] - P0[2]);
          if (Math.random() < 0.25) bubbles(A_('me').P, 1);
        }, () => { const e = h.path[h.path.length - 1]; me.x = e.x; me.y = e.y; me.depth = h.depth; A_('me').P = null; beat = null; }, 'submove');
      } else if (h.from && h.from.depth !== h.depth) step(0.6, () => { A_('me').P = P3(me, h.from.depth); }, k => { A_('me').P = [WX(me.x), lerp(DY[h.from.depth], DY[h.depth], ease(k)), WZ(me.y)]; }, () => { me.depth = h.depth; A_('me').P = null; });
      for (const e of h.events) if (e.k === 'decoy') step(0.5, () => { label('Decoy away', [WX(me.x), 0.3, WZ(me.y)], '#f2c66a'); snd('tick'); });
      for (const e of h.events) if (e.k === 'flare') step(0.7, () => { flashes.push({ P: subP(), t0: t, dur: 0.9, col: '#fff2c0', r: 1.6 }); label('Lamp flare!', [WX(me.x), 0.4, WZ(me.y)], '#fff2c0'); snd('flare'); });
      for (const e of h.events) if (e.k === 'shock') step(0.6, () => { flashes.push({ P: subP(), t0: t, dur: 0.7, col: '#9ad8ff', r: 0.8, arcs: true }); label('Hull electrified', [WX(me.x), 0.4, WZ(me.y)], '#9ad8ff'); snd('zap'); });
      // 2. the alien ships we can hear move
      for (const m of h.shipMoves || []) {
        const s0 = vis.ships.find(x => x.id === m.id); if (!s0) { vis.ships.push({ id: m.id, kind: m.kind, name: m.name, x: m.from.x, y: m.from.y, exact: true, hull: m.hull, max: m.max }); }
        const s1 = vis.ships.find(x => x.id === m.id); const A0 = [WX(m.from.x), 0, WZ(m.from.y)], B0 = [WX(m.to.x), 0, WZ(m.to.y)];
        if (Math.hypot(B0[0] - A0[0], B0[2] - A0[2]) < 0.05) continue;
        step(0.85, () => { beat = { stage: 'aim', P: A0, path: [A0, B0], color: '#7af4ff', t0: t, text: `${m.name} (heard)` }; bringIntoView(A0); snd('hum'); seqInfo({ stage: 'aim', ship: m.id }); }, null, null, 'heardaim:' + m.id);
        step(0.9, () => { A_('s' + m.id).P = A0; A_('s' + m.id).face = Math.atan2(B0[0] - A0[0], B0[2] - A0[2]); seqInfo({ stage: 'move', ship: m.id }); }, k => { const e = ease(k); A_('s' + m.id).P = [lerp(A0[0], B0[0], e), 0, lerp(A0[2], B0[2], e)]; }, () => { s1.x = m.to.x; s1.y = m.to.y; A_('s' + m.id).P = null; beat = null; }, 'heard:' + m.id);
      }
      // 3. ram and cut
      if (h.ram) step(1.3, () => { const P = [WX(h.ram.x), DY.shallow, WZ(h.ram.y)]; closeUp(P, 0.45); if (h.ram.hit) { boom([P[0], 0.05, P[2]], 1.2, '#ffcf7a'); splash([P[0], 0, P[2]], 26, true); label(h.ram.bounced ? 'The ram bounced off a shield!' : h.ram.sunk ? 'Rammed and sunk!' : h.ram.killed ? 'The beast is slain!' : 'RAMMED!', [P[0], 0.8, P[2]], '#ffcf7a', 2, true); snd('clang'); } else { label('The ram missed', [P[0], 0.5, P[2]], '#c0b090'); } seqInfo({ stage: 'ram', hit: h.ram.hit }); }, null, null, 'ram');
      if (h.cut) step(0.8, () => { const b = vis.buoys.find(x => x.id === h.cut.buoy); const P = b ? [WX(b.x), 0, WZ(b.y)] : subP(); if (h.cut.ok) { if (b) b.alive = false; sparksAt(P, '#7af4ff'); label('Cable cut!', [P[0], 0.6, P[2]], '#f2c66a', 1.6, true); snd('zap'); } else label('No cable in reach', [P[0], 0.5, P[2]], '#c0b090'); });
      // 4. pings heard: exactly where the pinger is
      for (const pg of h.pings) step(1.1, () => { const P = [WX(pg.x), 0.02, WZ(pg.y)]; pingFx(P); if (pg.found) flashes.push({ P: subP(), t0: t + 0.3, dur: 0.6, col: '#ff6aa0', r: 0.5 }); snd('ping'); label(pg.found ? 'PING! They have us!' : 'A ping, out there', [P[0], 0.8, P[2]], pg.found ? '#ff6a8a' : '#ff9ac0', 1.8, pg.found); if (pg.found) closeUp([(P[0] + WX(me.x)) / 2, -0.3, (P[2] + WZ(me.y)) / 2], 0.6); else bringIntoView(P); seqInfo({ stage: 'ping', found: pg.found }); }, null, null, 'subping');
      // 5. explosions: we hear every one, never who fired
      for (const sp of h.splashes) step(0.75, () => { const c = SD.sqCentre(sp.c, sp.r), P = [WX(c.x), sp.kind === 'charge' ? DY.deep : 0, WZ(c.y)]; shells.push({ A: [P[0] + (Math.random() - 0.5) * 2, 3.5, P[2] - 1.5], B: [P[0], 0, P[2]], t0: t, dur: 0.5, col: sp.kind === 'charge' ? '#ffb04a' : '#ff4f7a', fromSky: true }); const near = Math.hypot(P[0] - WX(me.x), P[2] - WZ(me.y)); seqInfo({ stage: 'splash', sq: SD.sqName(sp) }); setTimeout(() => {}, 0); }, null, () => { const c = SD.sqCentre(sp.c, sp.r), P = [WX(c.x), sp.kind === 'charge' ? DY.deep : 0, WZ(c.y)]; if (sp.kind === 'charge') { boom(P, 0.8, '#ffb060'); bubbles(P, 16); } else { splash(P, 16, true); boom([P[0], 0.05, P[2]], 0.5, '#ff9a5a'); } const near = Math.hypot(P[0] - WX(me.x), P[2] - WZ(me.y)); if (near < 1.3) cam.shake = 14; snd(sp.cliff ? 'splash' : 'boom'); label(sp.cliff ? 'on the cliffs' : SD.sqName(sp), [P[0], 0.5, P[2]], '#ffb08a'); }, 'splash');
      // 6. what we saw in the lamps; shadowers caught; monsters
      for (const sh of h.shadowers) step(0.9, () => { const P = [WX(sh.x), DY.deep, WZ(sh.y)]; flashes.push({ P, t0: t, dur: 0.8, col: '#fff2c0', r: 0.6 }); label(sh.what === 'probe' ? (sh.snagged ? 'Caught a shadower: probe snagged!' : 'A probe was shadowing us!') : sh.what === 'mon' ? `A ${monName(sh.kind)} was following us!` : 'Another boat behind us!', [P[0], 0.4, P[2]], '#f2c66a', 2, true); snd('tick'); seqInfo({ stage: 'shadow' }); closeUp([(P[0] + WX(me.x)) / 2, DY.deep, (P[2] + WZ(me.y)) / 2], 0.42); }, null, null, 'shadow');
      // what's in the lamps: a creature (or probe) seen last turn swims from where we saw it to where it is now; a new one appears
      for (const s of h.seen) { let c = null, from = null; step(s.what === 'mon' ? 0.9 : 0.6, () => { c = vis.contacts.find(x => x.what === s.what && x.id === s.id); if (c && c.exact !== false && Math.hypot(c.x - s.x, c.y - s.y) > 0.5) from = { x: c.x, y: c.y }; if (!c) { c = Object.assign({ exact: true }, s); vis.contacts.push(c); } c.exact = true; if (s.what !== 'mon') return; closeUp([(WX(s.x) + WX(me.x)) / 2, DY.deep, (WZ(s.y) + WZ(me.y)) / 2], 0.42); label(`${monName(s.kind)}!`, [WX(s.x), DY.shallow + 0.5, WZ(s.y)], '#ffd9a0', 1.6); snd(s.kind === 'squid' ? 'squid' : s.kind === 'serpent' ? 'groan' : 'tick'); }, k => { if (from && c) { const e = ease(k); c.x = lerp(from.x, s.x, e); c.y = lerp(from.y, s.y, e); } }, () => { if (c) { c.x = s.x; c.y = s.y; } }, s.what === 'mon' ? 'seen' : ''); }
      for (const hit of h.hits) step(1.3, () => { const P = subP(); closeUp(P, 0.38); const mon = hit.cause === 'squid' || hit.cause === 'serpent'; if (mon) { const c = vis.contacts.find(x => x.what === 'mon' && x.kind === hit.cause); if (c) A_('m' + c.id).lunge = { t0: t, to: P }; part(P, [0, 0.2, 0], 2.2, 'ink', 0.45, '#151020'); } boom(P, 1.0, mon ? '#c06060' : '#ffb070'); bubbles(P, 24); cam.shake = 16; label(mon ? (hit.cause === 'squid' ? 'Tentacles! The hull is hit' : 'The serpent strikes!') : hit.cause === 'dome' ? 'The shield threw us back!' : 'Hit! The hull is holed', [P[0], 0.6, P[2]], '#ff7a5a', 2.2, true); snd(mon ? 'squid' : 'boom'); me.hull = Math.max(0, me.hull - 1); seqInfo({ stage: 'hit', cause: hit.cause }); }, null, null, 'hit');
      for (const e of h.events) if (e.k === 'shocked') step(0.8, () => { flashes.push({ P: subP(), t0: t, dur: 0.8, col: '#9ad8ff', r: 1.0, arcs: true }); label(`The ${monName(e.mon)} is shocked off!`, [WX(me.x), 0.5, WZ(me.y)], '#9ad8ff', 1.8, true); snd('zap'); });
      for (const e of h.events) if (e.k === 'stung') step(0.6, () => { label('Jellyfish sting: charge drained', [WX(me.x), 0.4, WZ(me.y)], '#c8a0ff'); });
      for (const e of h.events) if (e.k === 'sunk') step(1.6, () => { const P = subP(); boom(P, 1.8, '#ffb070'); bubbles(P, 50); label('The Nautilus is lost', [P[0], 0.8, P[2]], '#ff7a5a', 2.6, true); snd('sink'); me.alive = false; });
      for (const e of h.events) if (e.k === 'done') step(1.4, () => { const P = subP(); label('Objective complete!', [P[0], 0.8, P[2]], '#f2c66a', 2.4, true); snd('win'); });
    }
    const monName = k => k === 'squid' ? 'giant squid' : k === 'serpent' ? 'sea serpent' : 'jellyfish swarm';
    function sparksAt(P, col) { for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.2; part(P, [Math.cos(a) * v, 0.5 + Math.random() * 1.2, Math.sin(a) * v], 0.5, 'spark', 0.02, col); } }

    // ---------- the frame ----------
    let last = performance.now(), frozen = false;
    function frame(now) {
      const dt = frozen ? 0 : Math.max(0, Math.min(root.SD_TEST_SPEED ? 0.5 : 0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      const held = hooks.paused && hooks.paused();
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; started.push({ tag: cur.tag, at: performance.now(), dur: cur.dur, base: cur.base, t }); if (started.length > 300) started.shift(); cur.start(); }
      if (cur && !held) { curT += skipAll ? cur.dur : dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && !cur) { beat = null; skipAll = false; sync(); seqInfo(null); hooks.idle && hooks.idle(); } } }
      if (cam.user > 0) cam.user -= dt;
      const pt = PH.on ? 1 : 0; cam.porthole += (pt - cam.porthole) * (1 - Math.exp(-dt * 4));
      if (PH.on && !PH.manual && PH.P) { const tg = drawn.filter(d => d.kind === 'mon' || d.kind === 'probe' || d.kind === 'rival').sort((a, b) => Math.hypot(a.P[0] - PH.P[0], a.P[2] - PH.P[2]) - Math.hypot(b.P[0] - PH.P[0], b.P[2] - PH.P[2]))[0]; let want = 0; if (tg) { let d = Math.atan2(tg.P[0] - PH.P[0], tg.P[2] - PH.P[2]) - (PH.face || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); want = clamp(d, -1.5, 1.5); } PH.look += (want - PH.look) * (1 - Math.exp(-dt * 2)); }
      checkSafe();
      cam.shake *= Math.pow(0.02, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'drop' || q.kind === 'spark') q.V[1] -= 5 * dt; if (q.kind === 'bubble' && q.P[1] > -0.02) q.life = q.max; if (q.life > q.max) parts.splice(i, 1); }
      if (vis && vis.me) { const P = subP(); PH.P = P; const a = anim.me; PH.face = a && a.face != null ? a.face : vis.me.face != null ? vis.me.face : PH.face || 0; }
      // the screw's wake and the vents' bubbles (the sub's side only: nothing under the water is drawn for the fleet)
      if (side === 'sub' && vis && dt > 0 && !reduced) {
        if (vis.me && vis.me.alive !== false) { const moving = !!(anim.me && anim.me.P); fizz.screw += dt * (moving ? 26 : 4); while (fizz.screw > 1) { fizz.screw--; const P = PH.P, f = PH.face || 0; part([P[0] - Math.sin(f) * 0.72 + (Math.random() - 0.5) * 0.08, P[1] + (Math.random() - 0.5) * 0.08, P[2] - Math.cos(f) * 0.72 + (Math.random() - 0.5) * 0.08], [-Math.sin(f) * (moving ? 0.4 : 0.1) + (Math.random() - 0.5) * 0.1, 0.25 + Math.random() * 0.35, -Math.cos(f) * (moving ? 0.4 : 0.1)], 1.6, 'bubble', 0.012 + Math.random() * 0.02); } }
        fizz.vent += dt * ventTops.length * 2.2; while (fizz.vent > 1 && ventTops.length) { fizz.vent--; const q = ventTops[Math.floor(Math.random() * ventTops.length)]; part([q[0] + (Math.random() - 0.5) * 0.05, q[1], q[2] + (Math.random() - 0.5) * 0.05], [(Math.random() - 0.5) * 0.08, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.08], 2.4, 'bubble', 0.015 + Math.random() * 0.025); }
      }
      updateCam(dt);
      if (!lost) { render3D(); render2D(); }
      root.requestAnimationFrame(frame);
    }
    const started = [], fizz = { screw: 0, vent: 0 };
    function frameUniforms(Pg) {
      const U = Pg.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye);
      const holoOn = side === 'alien' ? 1 : 0; gl.uniform1f(U.uHolo, holoOn);
      gl.uniform3fv(U.uRim, holoOn ? [0.1, 0.5, 0.6] : [0.12, 0.12, 0.16]);
      if (holoOn) { gl.uniform3fv(U.uFogC, [0.0, 0.04, 0.07]); gl.uniform3fv(U.uAmbA, [0.08, 0.14, 0.18]); gl.uniform3fv(U.uAmbB, [0.3, 0.45, 0.55]); gl.uniform3fv(U.uSun, [0.7, 0.85, 0.95]); }
      else { const k = ease(clamp(cam.porthole, 0, 1)); // through the viewport the deep is dark and the lamps do the work
        gl.uniform3fv(U.uFogC, [lerp(0.05, 0.015, k), lerp(0.1, 0.06, k), lerp(0.13, 0.085, k)]); gl.uniform3fv(U.uAmbA, [lerp(0.24, 0.06, k), lerp(0.26, 0.09, k), lerp(0.28, 0.11, k)]); gl.uniform3fv(U.uAmbB, [lerp(0.5, 0.16, k), lerp(0.58, 0.26, k), lerp(0.62, 0.3, k)]); gl.uniform3fv(U.uSun, [lerp(1.05, 0.25, k), lerp(0.96, 0.32, k), lerp(0.82, 0.34, k)]); }
      gl.uniform1f(U.uFogN, cam.porthole > 0.5 ? 0.5 : cam.dist * 0.8); gl.uniform1f(U.uFogF, cam.porthole > 0.5 ? 5.5 : cam.dist * 2.6 + 10);
      const lampOn = side === 'sub' && vis && vis.me && vis.me.alive !== false; const L = lampOn ? subP() : [0, -9, 0];
      gl.uniform4fv(U.uLamp, [L[0] + Math.sin(PH.face || 0) * 0.6, L[1] - 0.1, L[2] + Math.cos(PH.face || 0) * 0.6, lampOn ? 3.4 : 0]);
      const W = view && view.weather; gl.uniform1f(U.uStorm0, W && W.kind === 'storm' ? W.band[0] : -9); gl.uniform1f(U.uStorm1, W && W.kind === 'storm' ? W.band[1] + 1 : -9); gl.uniform1f(U.uFog, W && W.kind === 'fog' ? 1 : 0);
    }
    // ---------- drawing ----------
    let drawn = []; const beams = [], hovers = [];
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pg of [PO, PT, PW]) { curP = null; use(Pg); }
      drawn = []; beams.length = 0; hovers.length = 0;
      if (!scene || !vis) return;
      drawGrid(PT, scene.floor); drawGrid(PT, scene.skirt);
      draw(models.props, null, null, { anim: [t, 0, 0, 0] });
      if (side === 'sub' && cam.porthole < 0.3 && !cam.clean) draw(models.rails);
      const holo = side === 'alien';
      // the sub's own picture of the sea: itself, its ally, its contacts; the aliens never see under the water
      if (vis.me && vis.me.alive !== false) { const P = subP(), f = anim.me && anim.me.face != null ? anim.me.face : (vis.me.face || PH.face || 0); vis.me.face = f; if (cam.porthole < 0.7) draw(model('naut', nautilus), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(f), M.mul(M.Rz(Math.sin(t * 0.9) * 0.03), M.S(1.35)))), null, { anim: [t, 0, 0, anim.me && anim.me.P ? 16 : 6], glow: 0.15 }); drawn.push({ kind: 'me', P, h: 0.32 }); beams.push(M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(f + Math.sin(t * 0.4) * 0.06), M.mul(M.T(0, 0.05, 0.56), M.Rx(0.14))))); }
      for (const a of vis.ally) if (a.alive !== false) { const P = P3(a, a.depth); draw(model('naut', nautilus), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(0.4), M.S(1.0))), [0.85, 0.95, 1.1, 1], { anim: [t, 0, 0, 6] }); drawn.push({ kind: 'ally', id: a.id, P, h: 0.25, o: a }); beams.push(M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(0.4), M.mul(M.T(0, 0.04, 0.42), M.mul(M.Rx(0.14), M.S(0.75)))))); }
      for (const c of vis.contacts) {
        if (!c.exact) continue; const P = P3(c, c.depth || 'deep'), a = anim['m' + c.id] || {};
        let P2 = P; if (a.lunge) { const k = (t - a.lunge.t0) / 0.6; if (k < 1) { const e = Math.sin(k * Math.PI) * 0.7; P2 = [lerp(P[0], a.lunge.to[0], e), lerp(P[1], a.lunge.to[1], e), lerp(P[2], a.lunge.to[2], e)]; } }
        if (c.what === 'mon') {
          let f = (c.id * 1.7 + t * 0.15) % TAU; const mp = vis.me && vis.me.alive !== false ? subP() : null; if (mp && Math.hypot(mp[0] - P2[0], mp[2] - P2[2]) < 1.6) f = Math.atan2(mp[0] - P2[0], mp[2] - P2[2]) + Math.sin(t * 0.5 + c.id) * 0.25;
          if (c.kind === 'squid') draw(model('squid', squid), M.mul(M.T(P2[0], P2[1] + Math.sin(t * 1.3) * 0.05, P2[2]), M.mul(M.Ry(f), M.S(0.9))), null, { anim: [t + c.id, 1, 0.3, 0], glow: 0.2 });
          else if (c.kind === 'serpent') draw(model('serp', serpent), M.mul(M.T(P2[0], P2[1], P2[2]), M.mul(M.Ry(f), M.S(1.1))), null, { anim: [t + c.id, 1, 0, 0] });
          else { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); draw(model('jelly', jelly), M.mul(M.T(P2[0], DY.shallow, P2[2]), M.S(1.2)), [1, 1, 1, 0.8], { anim: [t, 0, 0, 0], glow: 0.4 }); gl.depthMask(true); gl.disable(gl.BLEND); }
          drawn.push({ kind: 'mon', id: c.id, P: P2, h: 0.3, o: c });
        } else if (c.what === 'probe') { draw(model('probe', probeModel), M.mul(M.T(P[0], DY.deep + 0.1, P[2]), M.mul(M.Ry(t), M.S(1.4))), null, { glow: 0.5 }); drawn.push({ kind: 'probe', id: c.id, P: [P[0], DY.deep + 0.1, P[2]], h: 0.12, o: c }); }
        else if (c.what === 'decoy') { draw(model('decoy', decoyModel), M.mul(M.T(P[0], DY.deep, P[2]), M.S(1.6))); drawn.push({ kind: 'decoy', id: c.id, P, h: 0.1, o: c }); }
        else if (c.what === 'sub') { draw(model('naut', nautilus), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(1.2), M.S(0.8))), [1.1, 0.8, 0.8, 1]); drawn.push({ kind: 'rival', id: c.id, P, h: 0.25, o: c }); }
      }
      // the fleet's probes (their own view)
      for (const p of vis.probes) { const P = [WX(p.x), DY.deep + 0.15, WZ(p.y)]; draw(model('probe', probeModel), M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(t * 0.8 + p.id), M.S(1.5))), null, { glow: 0.6 }); drawn.push({ kind: 'probe', id: p.id, P, h: 0.12, o: p }); }
      // ships
      for (const s of vis.ships) {
        if (s.alive === false && !s.sinking) continue; const P = shipP(s), a = anim['s' + s.id] || {}; let y = Math.sin(t * 1.6 + s.id) * 0.02, tilt = 0;
        if (s.sinking) { const k = clamp((t - s.sinking) / 2.5, 0, 1); y -= k * 1.4; tilt = k * 0.8; if (k >= 1) continue; }
        const f = a.face != null ? a.face : (s.face != null ? s.face : (s.kind === 'spire' ? 0 : Math.PI)); s.face = f;
        const hurt = s.max && s.hull < s.max ? [1, 0.85, 0.8, 1] : null;
        if (s.kind === 'spire') {
          const base = M.mul(M.T(P[0], P[1] + y, P[2]), M.mul(M.Ry(f + t * 0.05), M.mul(M.Rz(tilt), M.S(1.05))));
          draw(model('spire', spire), base, hurt, { glow: 0.3 + 0.15 * Math.sin(t * 2), wave: 1 });
          // the hovering emitter rings and the crystal: they float and turn on their own
          for (const [yy, r, sp] of [[0.5, 0.3, 0.6], [0.82, 0.2, -0.9]]) draw(model('sring', spireRing), M.mul(base, M.mul(M.T(0, yy + Math.sin(t * 1.3 + yy * 5) * 0.03, 0), M.mul(M.Ry(t * sp), M.mul(M.Rx(Math.sin(t * 0.7 + yy) * 0.08), M.S(r, 1, r))))), null, { glow: 0.4, wave: 1 });
          draw(model('crystal', crystal), M.mul(base, M.mul(M.T(0, 1.2 + Math.sin(t * 1.6) * 0.04, 0), M.mul(M.Ry(t * 1.2), M.S(0.07)))), null, { glow: 0.6 + 0.4 * Math.sin(t * 4) });
          if (s.shield) hovers.push({ dome: true, P: [P[0], 0, P[2]] });
        }
        else draw(model('hunter', hunter), M.mul(M.T(P[0], P[1] + y + 0.02, P[2]), M.mul(M.Ry(f), M.mul(M.Rz(tilt + Math.sin(t * 1.2 + s.id) * 0.03), M.S(1.15)))), hurt, { glow: 0.35, wave: 1 });
        if (!s.sinking) hovers.push({ P: [P[0], 0.012, P[2]], r: s.kind === 'spire' ? 0.85 : 0.5, ph: s.id });
        drawn.push({ kind: 'ship', id: s.id, P: [P[0], 0, P[2]], h: s.kind === 'spire' ? 1.0 : 0.35, o: s });
      }
      // buoys
      for (const b of vis.buoys) { if (!b.alive) { if (b.lostAt && t - b.lostAt < 1.2) { const k = (t - b.lostAt) / 1.2; draw(model('buoy', buoyModel), M.mul(M.T(WX(b.x), -k * 0.6, WZ(b.y)), M.S(1.1)), [1, 0.5, 0.4, 1]); } continue; } const P = [WX(b.x), 0, WZ(b.y)]; draw(model('buoy', buoyModel), M.mul(M.T(P[0], 0, P[2]), M.S(1.35)), null, { anim: [t + b.id, 0, 0, 0], glow: 0.25 + 0.25 * Math.sin(t * 2.5 + b.id) }); drawn.push({ kind: 'buoy', id: b.id, P, h: 0.32, o: b }); }
      // light in the water: the lamps' beams, god rays from the surface, the ships' hover glow, the shield dome
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      if (!holo) { for (const m of beams) draw(model('beam', beamModel), m, [1, 1, 1, cam.porthole > 0.5 ? 0.12 : 0.3], { unlit: true }); draw(model('rays', raysModel), M.T(0, 0, 0), [0.75, 0.95, 1, 0.5 + 0.12 * Math.sin(t * 0.6)], { unlit: true }); draw(models.cityGlow, null, [1, 1, 1, 0.7 + 0.3 * Math.sin(t * 1.1)], { unlit: true }); }
      for (const h of hovers) { if (h.dome) { draw(model('dome', sphereModel), M.mul(M.T(h.P[0], 0, h.P[2]), M.S(0.8, 0.66, 0.8)), [0.3, 0.9, 1.0, 0.1 + 0.04 * Math.sin(t * 3)], { unlit: true }); draw(model('lattice', latticeModel), M.mul(M.T(h.P[0], 0, h.P[2]), M.mul(M.Ry(t * 0.2), M.S(0.81, 0.67, 0.81))), [0.4, 0.95, 1.0, 0.45 + 0.15 * Math.sin(t * 5)], { unlit: true }); continue; } draw(model('ringf', () => ringModel(0.0, 1.0, 40)), M.mul(M.T(h.P[0], h.P[1], h.P[2]), M.S(h.r * (0.9 + 0.08 * Math.sin(t * 2 + h.ph)))), [0.2, 0.8, 1.0, holo ? 0.1 : 0.14], { unlit: true }); draw(model('ring', () => ringModel(0.9, 1.0, 48)), M.mul(M.T(h.P[0], h.P[1], h.P[2]), M.S(h.r * (0.7 + 0.4 * ((t * 0.6 + h.ph * 0.3) % 1)))), [0.3, 0.9, 1.0, 0.5 * (1 - ((t * 0.6 + h.ph * 0.3) % 1))], { unlit: true }); }
      // the water, then the glass of the cut-away
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (cam.porthole < 0.9) drawGrid(PW, scene.water);
      if (!holo && cam.porthole < 0.5) drawGrid(PW, scene.glass);
      gl.depthMask(true); gl.disable(gl.BLEND);
      // marks on the water: additive light
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      if (cam.clean) { gl.depthMask(true); gl.disable(gl.BLEND); return; }
      if (holo) drawAlienMarks(pulse); else drawSubMarks(pulse);
      drawPlan(pulse);
      for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i], k = (t - q.t0) / q.dur; if (k > 1) { rings.splice(i, 1); continue; } const c = hex(q.col); if (q.sphere) draw(model('sph', sphereModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(0.1 + easeOut(k) * q.r)), [c[0], c[1], c[2], (1 - k) * 0.22], { unlit: true });
        if (q.shell) { const R2 = 0.1 + easeOut(k) * q.r; draw(model('sph', sphereModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(R2, R2 * 0.38, R2)), [c[0], c[1], c[2], (1 - k) * 0.1], { unlit: true }); draw(model('lattice', latticeModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.mul(M.Ry(k), M.S(R2, -R2 * 0.38, R2))), [c[0], c[1], c[2], (1 - k) * 0.55], { unlit: true }); if (side === 'alien') draw(model('lattice', latticeModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(R2 * 0.6, R2 * 0.3, R2 * 0.6)), [c[0], c[1], c[2], (1 - k) * 0.3], { unlit: true }); } draw(model('ring', () => ringModel(0.9, 1.0, 48)), M.mul(M.T(q.P[0], q.P[1] + 0.01, q.P[2]), M.S(0.1 + easeOut(k) * q.r)), [c[0], c[1], c[2], (1 - k) * 0.9], { unlit: true }); }
      if (beat && beat.sq) { const C2 = [1, 0.3, 0.45], pz = 0.5 + 0.5 * Math.sin(t * 9); draw(model('sqo', sqModel), M.mul(sqT(beat.sq.c, beat.sq.r, 0.05), M.S(0.96 + 0.04 * pz)), [C2[0], C2[1], C2[2], 0.95], { unlit: true }); draw(model('sqf', fillSq), M.mul(sqT(beat.sq.c, beat.sq.r, 0.045), M.S(0.92)), [C2[0], C2[1], C2[2], 0.18 + 0.14 * pz], { unlit: true }); }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (let i = columns.length - 1; i >= 0; i--) { const q = columns[i], k = (t - q.t0) / q.dur; if (k > 1) { columns.splice(i, 1); continue; } if (k < 0) continue; const up = Math.sin(Math.min(1, k * 2.2) * Math.PI / 2), fall = smooth(0.45, 1, k), H = q.h * up * (1 - fall * 0.85), R2 = q.r * (1 + k * 1.8); draw(model('column', columnModel), M.mul(M.T(q.P[0], 0, q.P[2]), M.S(R2, Math.max(0.01, H), R2)), [1, 1, 1, 0.75 * (1 - fall)], { unlit: true }); draw(model('column', columnModel), M.mul(M.T(q.P[0], 0, q.P[2]), M.mul(M.Ry(1), M.S(R2 * 2.2, Math.max(0.01, H * 0.45), R2 * 2.2))), [1, 1, 1, 0.45 * (1 - fall)], { unlit: true }); }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (let i = flashes.length - 1; i >= 0; i--) { const q = flashes[i], k = (t - q.t0) / q.dur; if (k > 1) { flashes.splice(i, 1); continue; } const c = hex(q.col); draw(model('sph', sphereModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(q.r * (0.4 + 0.6 * easeOut(k)))), [c[0], c[1], c[2], (1 - k) * 0.35], { unlit: true }); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    const sqT = (c, r, y) => M.T(c - 4, y || 0.02, r - 4);
    function drawAlienMarks(pulse) {
      const T = view.turn;
      // salvo results: red X for hits, faint rings for misses, last two turns
      for (const m of vis.marks) {
        const age = T - 1 - m.turn; if (age > 1) continue; const fade = age <= 0 ? 1 : 0.45;
        if (m.kind === 'hit' || m.kind === 'miss') draw(model('sqo', sqModel), M.mul(sqT(m.c, m.r, 0.025), M.S(0.92)), m.kind === 'hit' ? [1, 0.3, 0.25, 0.8 * fade] : [0.5, 0.6, 0.7, 0.35 * fade], { unlit: true });
        if (m.kind === 'hit') draw(model('sqf', fillSq), M.mul(sqT(m.c, m.r, 0.02), M.S(0.9)), [1, 0.25, 0.2, 0.12 * fade], { unlit: true });
        if (m.kind === 'sight') { draw(model('ring', () => ringModel(0.9, 1.0, 48)), M.mul(M.T(WX(m.x), 0.03, WZ(m.y)), M.S(0.35 + 0.05 * pulse)), [1, 0.88, 0.5, 0.9 * fade], { unlit: true }); }
        if (m.kind === 'glow') draw(model('sph', sphereModel), M.mul(M.T(WX(m.x), -0.3, WZ(m.y)), M.S(0.35)), [0.5, 0.9, 1, 0.22 * fade], { unlit: true });
      }
      // the readings: rings sized by how sure, coloured by strength, an arrow for the heading
      for (const r of vis.readings) {
        const age = T - 1 - r.turn; if (age > 2) continue; const fade = age <= 0 ? 1 : age === 1 ? 0.45 : 0.2;
        const col = r.probe ? [1, 0.45, 0.85] : r.mag >= 3 ? [1, 0.35, 0.85] : r.mag === 2 ? [1, 0.76, 0.3] : [0.45, 0.95, 1];
        const P = [WX(r.at.x), r.probe ? -0.2 : 0.03, WZ(r.at.y)], R = Math.max(0.25, r.sure / 10);
        const born = r.born != null ? clamp((t - r.born) / 0.5, 0, 1) : 1;
        for (let k = 0; k < 3; k++) { const ph = ((t * 0.5 + k / 3 + r.id * 0.13) % 1); draw(model('ring', () => ringModel(0.88, 1.0, 48)), M.mul(M.T(P[0], P[1] + 0.005 * k, P[2]), M.S(R * (0.25 + ph * 0.9) * born)), [col[0], col[1], col[2], (1 - ph) * 0.7 * fade], { unlit: true }); }
        draw(model('ringf', () => ringModel(0.0, 1.0, 40)), M.mul(M.T(P[0], P[1], P[2]), M.S(R * born)), [col[0], col[1], col[2], 0.08 * fade], { unlit: true });
        if (r.head != null) { const v2 = SD.CVEC[r.head], f = Math.atan2(v2[0], v2[1]); draw(model('arrow', arrowModel), M.mul(M.T(P[0] + v2[0] * (R + 0.18), P[1] + 0.01, P[2] + v2[1] * (R + 0.18)), M.mul(M.Ry(f), M.S(0.28))), [col[0], col[1], col[2], 0.9 * fade], { unlit: true }); }
      }
      // ping blips: exact, with their depth stem
      for (const b of vis.blips) { const age = T - 1 - b.turn; if (age > 1) continue; const P = P3(b, b.depth), fade = age <= 0 ? 1 : 0.4; draw(model('sph', sphereModel), M.mul(M.T(P[0], P[1], P[2]), M.S(0.07 + 0.02 * pulse)), [1, 0.3, 0.55, 0.9 * fade], { unlit: true }); draw(model('stem', () => { const b2 = Builder(); b2.box(0, -0.5, 0, 0.012, 1, 0.012, [1, 1, 1]); return b2.data; }), M.mul(M.T(P[0], 0, P[2]), M.S(1, -P[1], 1)), [1, 0.3, 0.55, 0.6 * fade], { unlit: true }); draw(model('ring', () => ringModel(0.9, 1.0, 48)), M.mul(M.T(P[0], 0.02, P[2]), M.S(0.16)), [1, 0.3, 0.55, 0.8 * fade], { unlit: true }); }
      // the objectives they guard (they know the list, not the card)
      for (const h of view.harbours) draw(model('sqo', sqModel), M.mul(sqT(h.c, h.r, 0.022), M.S(0.96)), [0.4, 1, 0.8, 0.25 + 0.08 * pulse], { unlit: true });
      draw(model('sqo', sqModel), M.mul(sqT(view.city.c, view.city.r, 0.022), M.S(0.96)), [0.6, 1, 0.8, 0.2], { unlit: true });
      // the storm band
      if (view.weather && view.weather.kind === 'storm') { const W = view.weather.band; draw(model('sqf', fillSq), M.mul(M.T((W[0] + W[1]) / 2 - 4, 0.04, 0), M.S(W[1] - W[0] + 1, 1, 9)), [0.6, 0.7, 0.9, 0.06], { unlit: true }); }
    }
    function drawSubMarks(pulse) {
      const me = vis.me; if (!me) return;
      if (me.alive !== false && cam.porthole < 0.5) { const P = subP(), g = floorAt(P[0], P[2]) + 0.03; draw(model('ring', () => ringModel(0.9, 1.0, 48)), M.mul(M.T(P[0], g, P[2]), M.S(0.42 + 0.03 * pulse)), [1, 0.82, 0.4, 0.75], { unlit: true }); draw(model('ringf', () => ringModel(0.0, 1.0, 40)), M.mul(M.T(P[0], g - 0.01, P[2]), M.S(0.55)), [1, 0.85, 0.5, 0.12], { unlit: true }); draw(model('stem', () => { const b2 = Builder(); b2.box(0, -0.5, 0, 0.012, 1, 0.012, [1, 1, 1]); return b2.data; }), M.mul(M.T(P[0], P[1], P[2]), M.S(1, P[1] - g, 1)), [1, 0.85, 0.5, 0.35], { unlit: true }); }
      // our track
      const tr = me.track || []; for (let i = 1; i < tr.length; i++) { const A0 = P3(tr[i - 1], tr[i - 1].depth), B0 = P3(tr[i], tr[i].depth), L = Math.hypot(B0[0] - A0[0], B0[2] - A0[2]); if (L < 0.05) continue; const n = Math.ceil(L / 0.2); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; draw(model('sph', sphereModel), M.mul(M.T(lerp(A0[0], B0[0], u), lerp(A0[1], B0[1], u), lerp(A0[2], B0[2], u)), M.S(0.018)), [1, 0.85, 0.5, 0.5], { unlit: true }); } }
      // our objective
      const k = SD.CARDS[me.card]; if (k && k.kind !== 'raid') { const sq = k.kind === 'harbour' ? view.harbours[k.h] : view.city; draw(model('sqo', sqModel), M.mul(sqT(sq.c, sq.r, 0.03), M.S(0.96)), [1, 0.85, 0.4, 0.55 + 0.3 * pulse], { unlit: true }); }
      for (const h of view.harbours) if (!(k && k.kind === 'harbour' && view.harbours[k.h] === h)) draw(model('sqo', sqModel), M.mul(sqT(h.c, h.r, 0.025), M.S(0.96)), [1, 0.85, 0.5, 0.15], { unlit: true });
      // the last splashes, so you remember where they fired
      const last = view.last; if (last && !busy()) for (const sp of last.splashes) draw(model('sqo', sqModel), M.mul(sqT(sp.c, sp.r, 0.02), M.S(0.9)), [1, 0.45, 0.35, 0.35], { unlit: true });
    }
    function drawPlan(pulse) {
      const p = ui.plan; if (!p) return;
      const w = (a, col, r) => draw(model('ring', () => ringModel(0.94, 1.0, 64)), M.mul(M.T(a[0], a[1] + 0.01, a[2]), M.S(r)), col, { unlit: true });
      if (p.range) for (const rg of p.range) { const C2 = hex(rg.col || '#f2c66a'); w([WX(rg.x), rg.y != null ? rg.y : 0.02, WZ(rg.y2 != null ? rg.y2 : rg.gy)], [C2[0], C2[1], C2[2], 0.5 + 0.2 * pulse], rg.r / 10); }
      if (p.squares) for (const q of p.squares) { const C2 = hex(q.col || '#ff5a7a'); draw(model('sqo', sqModel), M.mul(sqT(q.c, q.r, 0.04), M.S(0.94 + 0.03 * pulse)), [C2[0], C2[1], C2[2], 0.9], { unlit: true }); draw(model('sqf', fillSq), M.mul(sqT(q.c, q.r, 0.035), M.S(0.9)), [C2[0], C2[1], C2[2], 0.14 + 0.06 * pulse], { unlit: true }); }
      if (p.hear) for (const b of p.hear) w([WX(b.x), 0.03, WZ(b.y)], [1, 0.45, 0.35, 0.55], b.r / 10);
    }

    // ---------- the 2D layer: names, plans, the beat, the porthole ----------
    // type: Cinzel / Oxanium when they load; otherwise the system faces that keep the look (engraved Victorian caps, a squared console face)
    const FONT = '"Cinzel", "Copperplate", "Copperplate Gothic Light", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
    const HOLO = '"Oxanium", "Bahnschrift", "DIN Alternate", "Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
    const SANS = '"Alegreya Sans", "Gill Sans", "Gill Sans MT", "Seravek", "Trebuchet MS", system-ui, sans-serif';
    const hits = [];
    const SPR = {}; const sprite = (k, col, soft) => SPR[k] || (SPR[k] = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); const [r, g, b] = hex(col).map(v => Math.round(v * 255)); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })());
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0;
      if (!vis || !view || cam.clean) return;
      const small = vw < 520, holo = side === 'alien';
      if (cam.porthole > 0.5) { drawParts(); drawShells(); porthole(); return; }
      // coordinates along the edges (the buoy grid's names)
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 9; i++) {
        for (const [P, txt] of [[[i - 4, 0, -HALF - 0.22], SD.COLS[i]], [[-HALF - 0.22, 0, i - 4], String(i + 1)]]) { const p = project(P); if (!p) continue; ctx.font = `800 ${clamp(p[2] * 0.28, 9, 15)}px ${holo ? HOLO : FONT}`; ctx.fillStyle = holo ? 'rgba(120,250,255,.85)' : 'rgba(255,226,160,.8)'; if (holo) { ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(70,232,255,.18)'; ctx.strokeText(txt, p[0], p[1]); } ctx.fillText(txt, p[0], p[1]); }
      }
      const plates = [], placed = [];
      const plate = o => { ctx.font = o.font; o.w = Math.ceil(ctx.measureText(o.text).width) + 14; o.h = o.hh || (small ? 20 : 18); plates.push(o); };
      const zoomK = 2 * Math.tan(fovy / 2) * cam.dist / vh, far = zoomK > 0.05;
      drawShells(); drawParts();
      if (!holo) subBearings(small, far, plate); else readingTags(small, plate);
      for (const d of drawn) {
        const p = project([d.P[0], d.P[1] + d.h, d.P[2]]); if (!p) continue; const base = project(d.P);
        if (d.kind === 'ship') { const s = d.o; plate({ pri: 4, ax: p[0], ay: p[1], text: s.name + (s.max ? ' ' + '▮'.repeat(Math.max(0, s.hull)) + '▯'.repeat(Math.max(0, s.max - s.hull)) : ''), font: `800 ${small ? 11 : 12}px ${HOLO}`, fill: holo ? 'rgba(0,30,40,.85)' : 'rgba(30,22,10,.85)', stroke: holo ? (ui.selShip === s.id ? '#ffffff' : '#46e8ff') : '#7af4ff', col: '#e8fdff', hit: { kind: 'ship', id: s.id } }); }
        else if (d.kind === 'me' && small && busy()) { /* the gold ring marks it; the beat's label tells the story */ }
        else if (d.kind === 'mon' && small && busy()) { /* idem */ }
        else if (d.kind === 'me') plate({ pri: 5, ax: p[0], ay: p[1], text: (vis.me.name || 'Nautilus') + ' ' + '♥'.repeat(Math.max(0, vis.me.hull)), font: `800 ${small ? 12 : 13}px ${FONT}`, fill: 'rgba(40,26,8,.9)', stroke: '#f2c66a', col: '#ffe9b8', hit: { kind: 'me', id: 0 } });
        else if (d.kind === 'ally') plate({ pri: 4, ax: p[0], ay: p[1], text: d.o.name + ' (ally)', font: `700 ${small ? 11 : 12}px ${FONT}`, fill: 'rgba(40,26,8,.85)', stroke: '#c9a24a', col: '#ffe9b8' });
        else if (d.kind === 'mon') plate({ pri: 4, ax: p[0], ay: p[1], text: monName(d.o.kind), font: `700 ${small ? 11 : 12}px ${FONT}`, fill: 'rgba(50,10,10,.85)', stroke: '#ff8a6a', col: '#ffe0d0', hit: { kind: 'mon', id: d.id } });
        else if (d.kind === 'probe') plate({ pri: 3, ax: p[0], ay: p[1], text: holo ? 'probe' : 'alien probe', font: `700 ${small ? 10 : 11}px ${HOLO}`, fill: 'rgba(40,0,30,.8)', stroke: '#ff6ad8', col: '#ffd8f4', hit: { kind: 'probe', id: d.id } });
        else if (d.kind === 'rival') plate({ pri: 4, ax: p[0], ay: p[1], text: d.o.name || 'another boat', font: `700 ${small ? 11 : 12}px ${FONT}`, fill: 'rgba(50,10,10,.85)', stroke: '#ff8a6a', col: '#ffe0d0', hit: { kind: 'rival', id: d.id } });
        else if (d.kind === 'buoy') { if ((holo ? !far : zoomK < 0.012) || ui.showBuoys) { ctx.font = `700 ${small ? 9 : 10}px ${HOLO}`; ctx.fillStyle = holo ? 'rgba(160,255,255,.75)' : 'rgba(180,240,250,.6)'; ctx.fillText(d.o.name, p[0], p[1] - 6); } if (base) hits.push({ kind: 'buoy', id: d.id, x0: base[0] - 16, x1: base[0] + 16, y0: base[1] - 26, y1: base[1] + 10, d: base[3] + 0.5 }); }
        if (base && (d.kind === 'ship' || d.kind === 'mon' || d.kind === 'probe' || d.kind === 'me' || d.kind === 'rival')) hits.push({ kind: d.kind, id: d.id, x0: base[0] - 24, x1: base[0] + 24, y0: Math.min(base[1], p[1]) - 14, y1: Math.max(base[1], p[1]) + 16, d: base[3] });
      }
      plates.sort((a, b) => b.pri - a.pri);
      const over = r => placed.some(q => r.x0 < q.x1 + 3 && r.x1 > q.x0 - 3 && r.y0 < q.y1 + 2 && r.y1 > q.y0 - 2);
      for (const o of plates) { const tries = [[0, 0]]; for (let k = 1; k <= 4; k++) { tries.push([0, -k * (o.h + 3)]); tries.push([k * (o.w * 0.55 + 4), -k * 4]); tries.push([-k * (o.w * 0.55 + 4), -k * 4]); } let best = null; for (const [dx, dy] of tries) { const cx = clamp(o.ax + dx, o.w / 2 + 2, vw - o.w / 2 - 2), y0 = clamp(o.ay - o.h + dy, 2, vh - o.h - 2), r = { x0: cx - o.w / 2, x1: cx + o.w / 2, y0, y1: y0 + o.h }; if (!over(r)) { best = r; break; } } if (!best) { const y0 = clamp(o.ay - o.h, 2, vh - o.h - 2); best = { x0: o.ax - o.w / 2, x1: o.ax + o.w / 2, y0, y1: y0 + o.h }; } placed.push(best); o.r = best; }
      for (const o of plates) { const r = o.r, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
        // a leader line when the plate had to step aside
        if (!o.bare && (Math.abs(cx - o.ax) > 6 || Math.abs(r.y1 - o.ay) > 8)) { const lx = o.lx != null ? o.lx : o.ax, ly = o.ly != null ? o.ly : o.ay; ctx.strokeStyle = o.stroke; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(clamp(lx, r.x0 + 6, r.x1 - 6), ly < r.y0 ? r.y0 : r.y1); ctx.stroke(); ctx.fillStyle = o.stroke; ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, TAU); ctx.fill(); }
        ctx.font = o.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (o.bare) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(o.text, cx, cy + 1); ctx.fillStyle = o.col; ctx.fillText(o.text, cx, cy + 1); continue; }
        rr(r.x0, r.y0, o.w, o.h, holo ? 3 : o.h / 2); ctx.fillStyle = o.fill; ctx.fill(); ctx.strokeStyle = o.stroke; if (holo) { ctx.globalAlpha = 0.25; ctx.lineWidth = 5; ctx.stroke(); ctx.globalAlpha = 1; } ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = o.col; ctx.fillText(o.text, cx, cy + 1);
        // tap targets at least 44 px
        if (o.hit) { const hw = Math.max(22, o.w / 2 + 4), hh = Math.max(22, o.h / 2 + 6); hits.push({ kind: o.hit.kind, id: o.hit.id, x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, d: -1 }); } }

      planOverlay(small);
      drawBeat();
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], a = (t - l.t0) / l.dur; if (a > 1) { labels.splice(i, 1); continue; }
        const p = project([l.P[0], l.P[1] + a * 0.5, l.P[2]]); if (!p) continue;
        ctx.globalAlpha = a < 0.1 ? a / 0.1 : a > 0.75 ? (1 - a) / 0.25 : 1;
        ctx.font = `900 ${l.big ? (small ? 16 : 22) : (small ? 12 : 14)}px ${holo ? HOLO : FONT}`; ctx.textAlign = 'center';
        const hw = ctx.measureText(l.text).width / 2 + 6, L0 = cam.safe.l + hw, R0 = vw - cam.safe.r - hw, lx = L0 < R0 ? clamp(p[0], L0, R0) : vw / 2, ly = Math.max(p[1], cam.safe.t + 24);
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(l.text, lx, ly); ctx.fillStyle = l.color; ctx.fillText(l.text, lx, ly); ctx.globalAlpha = 1;
      }
      weather2D(holo);
      if (holo) holoFx();
    }
    // weather both sides see: rain and lightning in the storm band, banks of fog drifting over the water
    function weather2D(holo) {
      const W = view.weather; if (!W || W.kind === 'clear' || reduced && W.kind !== 'fog') return;
      if (W.kind === 'storm' && W.band) {
        const x0 = W.band[0] - 4.5, x1 = W.band[1] + 1 - 4.5; ctx.save(); ctx.strokeStyle = holo ? 'rgba(150,240,255,.35)' : 'rgba(200,220,235,.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let i = 0; i < 220; i++) { const ph = (t * (1.6 + hash2(i, 7)) + hash2(i, 3)) % 1, X = x0 + hash2(i, 1) * (x1 - x0), Z = -4.6 + hash2(i, 2) * 9.2, Y = 2.2 * (1 - ph), a = project([X, Y, Z]), b2 = project([X + 0.05, Y - 0.28, Z + 0.03]); if (a && b2) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); } }
        ctx.stroke(); const fl = (t % 6.3); if (fl < 0.18) { ctx.fillStyle = `rgba(220,235,255,${(0.18 - fl) * 1.4})`; ctx.fillRect(0, 0, vw, vh); } ctx.restore();
      }
      if (W.kind === 'fog') { const g = ctx.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, 'rgba(180,190,200,.22)'); g.addColorStop(1, 'rgba(180,190,200,.05)'); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
        for (let i = 0; i < 14; i++) { const X = ((hash2(i, 4) * 12 + t * 0.06 * (0.5 + hash2(i, 5))) % 12) - 6, Z = (hash2(i, 6) - 0.5) * 10, p = project([X, 0.25, Z]); if (!p) continue; const r2 = clamp(p[2] * 2.2, 60, 420); ctx.globalAlpha = 0.18; ctx.drawImage(sprite('fog', '#c8d2da', 0.45), p[0] - r2, p[1] - r2 * 0.45, r2 * 2, r2 * 0.9); } ctx.globalAlpha = 1; }
    }
    // the fleet's console: scanlines, a sweep, a flicker, the haze at the edge of the projection
    function holoFx() {
      ctx.save(); if (!SPR.scan) { const c = document.createElement('canvas'); c.width = 4; c.height = 3; const x = c.getContext('2d'); x.fillStyle = 'rgba(80,240,255,0.045)'; x.fillRect(0, 0, 4, 1); SPR.scan = ctx.createPattern(c, 'repeat'); } ctx.translate(0, (t * 30) % 3); ctx.fillStyle = SPR.scan; ctx.fillRect(0, -3, vw, vh + 3); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sy = ((t * 70) % (vh + 240)) - 120, g = ctx.createLinearGradient(0, sy - 60, 0, sy + 60); g.addColorStop(0, 'rgba(70,232,255,0)'); g.addColorStop(0.5, 'rgba(70,232,255,.07)'); g.addColorStop(1, 'rgba(70,232,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, sy - 60, vw, 120);
      if (!reduced && hash2(Math.floor(t * 9), 77) > 0.93) { ctx.fillStyle = 'rgba(120,250,255,.05)'; ctx.fillRect(0, 0, vw, vh); const gy = hash2(Math.floor(t * 9), 78) * vh; ctx.fillStyle = 'rgba(120,250,255,.12)'; ctx.fillRect(0, gy, vw, 2); }
      const key = [vw, vh, cam.safe.l, cam.safe.t, cam.safe.r, cam.safe.b].join(); if (SPR.vigKey !== key) { const cx = cam.safe.l + fw() / 2, cy = cam.safe.t + fh() / 2, v2 = ctx.createRadialGradient(cx, cy, Math.min(fw(), fh()) * 0.35, cx, cy, Math.hypot(fw(), fh()) * 0.62); v2.addColorStop(0, 'rgba(0,10,16,0)'); v2.addColorStop(1, 'rgba(0,14,22,.6)'); SPR.vig = v2; SPR.vigKey = key; } ctx.fillStyle = SPR.vig; ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
    // the sub's ears: bearings to things it can hear but not see
    function subBearings(small, far, plate) {
      const me = vis.me; if (!me || me.alive === false) return; const c = project(subP()); if (!c) return;
      const items = []; for (const n of vis.contacts) if (n.what === 'noise') items.push({ dir: n.bearing, text: n.sound, band: n.band, col: n.band === 'near' ? '#ff9a6a' : '#e0b070', len: n.band === 'near' ? 70 : 110 });
      for (const s of (view.ships || [])) if (!s.exact) items.push({ dir: s.bearing, text: s.kind === 'spire' ? 'the Spire\'s hum' : 'alien hum', col: '#7af4ff', len: 130 });
      const byDir = {}; for (const it of items) { const k = it.dir; if (byDir[k]) { byDir[k].n++; if (it.band === 'near') { byDir[k].band = 'near'; byDir[k].col = it.col; } byDir[k].len = Math.min(byDir[k].len, it.len); } else byDir[k] = Object.assign({ n: 1 }, it); }
      for (const it of Object.values(byDir)) {
        const v2 = SD.CVEC[it.dir], P1 = project([WX(me.x + v2[0] * 18), DY[me.depth], WZ(me.y + v2[1] * 18)]); if (!P1) continue; let dx = P1[0] - c[0], dy = P1[1] - c[1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const x1 = c[0] + dx * it.len, y1 = c[1] + dy * it.len;
        ctx.save(); ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 20; ctx.strokeStyle = it.col; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c[0] + dx * 22, c[1] + dy * 22); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - dx * 9 - dy * 5, y1 - dy * 9 + dx * 5); ctx.lineTo(x1 - dx * 9 + dy * 5, y1 - dy * 9 - dx * 5); ctx.closePath(); ctx.fillStyle = it.col; ctx.fill(); ctx.restore();
        // the words are secondary: shorter when zoomed out on a small screen, and they step aside for the name plates
        const txt = (small && far ? it.text.split(' ').slice(-1)[0] : it.text) + (it.n > 1 ? ' +' + (it.n - 1) : '') + (it.band === 'near' ? ' (near)' : small && far ? '' : ' (far)');
        plate({ pri: 1, bare: true, ax: x1 + dx * 4, ay: y1 + dy * 14 + 9, text: txt, font: `italic 700 ${small ? 10 : 12}px ${FONT}`, col: it.col, stroke: it.col });
      }
    }
    function readingTags(small, plate) {
      const T = view.turn, quiet = busy() && !ui.forceTags;
      for (const r of vis.readings) {
        if (T - 1 - r.turn > 0 || r.probe) continue; const P = [WX(r.at.x), 0.03, WZ(r.at.y)], p = project(P); if (!p) continue;
        const col = r.mag >= 3 ? '#ff8ae0' : r.mag === 2 ? '#ffd27a' : '#9af6ff', R = Math.max(0.25, r.sure / 10);
        // where it could be: a solid edge when three buoys agree, dashed for two, dotted for one or the kelp
        ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.6; ctx.setLineDash(r.sure <= 4 ? [] : r.sure <= 7 ? [7, 5] : [2, 5]); ctx.beginPath();
        for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU, q = project([P[0] + Math.cos(a) * R, P[1], P[2] + Math.sin(a) * R]); if (q) k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); ctx.restore();
        if (quiet) continue;
        // the chip: strength, rough heading, and how sure (three dots: three buoys agree)
        const sure = r.sure <= 4 ? 3 : r.sure <= 7 ? 2 : 1;
        const txt = (r.mag >= 3 ? 'LARGE' : r.mag === 2 ? 'MED' : 'faint') + (r.head != null ? ' ' + ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][r.head] : '') + ' ' + '●'.repeat(sure) + '○'.repeat(3 - sure);
        plate({ pri: 2, ax: p[0], ay: p[1] + 28, lx: p[0], ly: p[1], hh: 17, text: txt, font: `800 ${small ? 10 : 11}px ${HOLO}`, fill: 'rgba(0,18,26,.85)', stroke: col, col });
      }
    }
    function planOverlay(small) {
      const p = ui.plan; if (!p) return;
      ctx.save(); ctx.lineCap = 'round';
      for (const ln of p.lines || []) { const pts = ln.pts.map(q => project([WX(q.x), ln.y != null ? ln.y : 0.02, WZ(q.y)])); if (pts.some(x => !x)) continue; ctx.setLineDash(ln.dash ? [8, 7] : []); ctx.lineDashOffset = -t * 25; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = ln.col; ctx.stroke(); const e = pts[pts.length - 1]; ctx.setLineDash([]); ctx.fillStyle = ln.col; ctx.beginPath(); ctx.arc(e[0], e[1], ln.end ? 7 : 4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke(); }
      for (const tg of p.tags || []) { const q = project([WX(tg.x), tg.y3 != null ? tg.y3 : 0.05, WZ(tg.y)]); if (!q) continue; ctx.font = `900 ${small ? 13 : 15}px ${side === 'alien' ? HOLO : FONT}`; ctx.textAlign = 'center'; const w = ctx.measureText(tg.text).width + 16; rr(q[0] - w / 2, q[1] - 34, w, 22, 11); ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fill(); ctx.strokeStyle = tg.col; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = tg.col; ctx.fillText(tg.text, q[0], q[1] - 22); }
      ctx.restore();
    }
    function drawShells() {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i], k = (t - s.t0) / s.dur; if (k > 1) { shells.splice(i, 1); continue; } const along = u => [lerp(s.A[0], s.B[0], u), lerp(s.A[1], s.B[1], u) + (s.fromSky ? 0 : Math.sin(u * Math.PI) * 2.2), lerp(s.A[2], s.B[2], u)]; const p = project(along(k)), sz = p ? clamp(p[2] * 0.22, 14, 40) : 0; const tr = []; for (let j = 0; j <= 14; j++) { const q = project(along(Math.max(0, k - 0.35) + Math.min(0.35, k) * j / 14)); if (q) tr.push(q); }
        for (const [w, a, c] of [[sz * 0.5, 0.25, s.col], [sz * 0.22, 0.7, s.col], [Math.max(1.5, sz * 0.07), 0.95, '#ffffff']]) { ctx.strokeStyle = c; ctx.globalAlpha = a; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); tr.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
        ctx.globalAlpha = 1; if (p) { ctx.drawImage(sprite('sh' + s.col, s.col, 0.3), p[0] - sz, p[1] - sz, sz * 2, sz * 2); ctx.drawImage(sprite('shw', '#ffffff', 0.2), p[0] - sz * 0.35, p[1] - sz * 0.35, sz * 0.7, sz * 0.7); } }
      ctx.globalCompositeOperation = 'source-over';
    }
    function drawParts() {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of parts) { const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'flash') { ctx.globalAlpha = 1 - k; const r2 = r * (0.7 + k); ctx.drawImage(sprite('f' + q.col, q.col, 0.25), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'fire') { ctx.globalAlpha = (1 - k) * 0.9; const r2 = r * (0.8 + k * 1.2); ctx.drawImage(sprite('fi' + q.col, q.col, 0.35), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = q.col || '#ffd88a'; ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); } }
      ctx.globalCompositeOperation = 'source-over';
      for (const q of parts) { const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'smoke') { ctx.globalAlpha = 0.5 * Math.min(1, k * 6) * (1 - k); const r2 = r * (1 + k * 2.2); ctx.drawImage(sprite('smoke', '#2a2830', 0.4), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'ink') { ctx.globalAlpha = 0.75 * (1 - k); const r2 = r * (1 + k * 3); ctx.drawImage(sprite('ink', '#120a18', 0.5), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'foam') { ctx.globalAlpha = 0.5 * (1 - k); const r2 = r * (1 + k * 1.6); ctx.drawImage(sprite('foam', '#eef6ff', 0.3), p[0] - r2, p[1] - r2 * 0.5, r2 * 2, r2); }
        else if (q.kind === 'drop') { ctx.globalAlpha = 0.9 * (1 - k); const r2 = clamp(p[2] * 0.025, 1.6, 5); ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.arc(p[0], p[1], r2, 0, TAU); ctx.fill(); }
        else if (q.kind === 'bubble') { ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, r), 0, TAU); ctx.stroke(); } }
      ctx.globalAlpha = 1;
    }
    function drawBeat() {
      if (!beat) return; const b = beat, pulse = 0.5 + 0.5 * Math.sin(t * 7), c = project(b.P); if (!c) return;
      ctx.lineWidth = 4; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.ellipse(c[0], c[1], 26 + 6 * pulse, (26 + 6 * pulse) * 0.55, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (b.path && (b.stage === 'aim')) { const k = Math.min(1, (t - b.t0) / 0.5); ctx.save(); ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); const n = b.path.length; let e = null; for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1); if (u > k + 1e-6) break; const q = project(b.path[i]); if (!q) continue; i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); e = q; } ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore(); if (e && k >= 1) { ctx.lineWidth = 3; ctx.strokeStyle = b.color; ctx.beginPath(); ctx.ellipse(e[0], e[1], 18, 10, 0, 0, TAU); ctx.stroke(); } }
      if (b.tgt) { const q = project(b.tgt); if (q) { ctx.strokeStyle = '#ff5a7a'; ctx.lineWidth = 3; const r = 16 + 4 * pulse; ctx.beginPath(); ctx.moveTo(q[0] - r, q[1]); ctx.lineTo(q[0] + r, q[1]); ctx.moveTo(q[0], q[1] - r * 0.6); ctx.lineTo(q[0], q[1] + r * 0.6); ctx.stroke(); ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 0.6, 0, 0, TAU); ctx.stroke(); const call = SD.sqName(b.sq) + '!'; ctx.font = `900 ${vw < 520 ? 24 : 30}px ${HOLO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const cw = ctx.measureText(call).width + 22, ch = vw < 520 ? 34 : 42, cy0 = q[1] - r - ch - 8; rr(q[0] - cw / 2, cy0, cw, ch, 4); ctx.fillStyle = 'rgba(40,0,12,.85)'; ctx.fill(); ctx.shadowColor = '#ff3a6a'; ctx.shadowBlur = 14; ctx.strokeStyle = '#ff5a7a'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#ffd0da'; ctx.fillText(call, q[0], cy0 + ch / 2 + 1); ctx.shadowBlur = 0; ctx.textBaseline = 'alphabetic'; } }
      if (b.text) { ctx.font = `800 14px ${side === 'alien' ? HOLO : FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(b.text).width + 18; rr(c[0] - w / 2, c[1] - 58, w, 24, 12); ctx.fillStyle = 'rgba(6,14,24,.9)'; ctx.fill(); ctx.strokeStyle = b.color; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(b.text, c[0], c[1] - 45); }
    }
    // the viewport: a round brass porthole with rivets, the deep beyond it
    function porthole() {
      const k = cam.porthole, cx = vw / 2 + cam.shift[0] * vw / 2, cy = vh / 2 - cam.shift[1] * vh / 2, R = Math.min(fw(), fh()) * 0.46;
      // the lamp's beam and the marine snow drifting through it
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createRadialGradient(cx, cy + R * 0.1, 0, cx, cy + R * 0.1, R * 0.9); beam.addColorStop(0, 'rgba(255,230,170,.22)'); beam.addColorStop(0.5, 'rgba(255,220,150,.08)'); beam.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = beam; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      for (let i = 0; i < 70; i++) { const ph = (t * (0.05 + hash2(i, 3) * 0.06) + hash2(i, 1)) % 1, x = cx - R + hash2(i, 2) * 2 * R + Math.sin(t * 0.7 + i) * 8, y = cy - R + ph * 2 * R, sz = 1 + hash2(i, 4) * 2.2; ctx.fillStyle = `rgba(230,240,220,${0.25 + 0.4 * hash2(i, 5)})`; ctx.fillRect(x, y, sz, sz); }
      ctx.restore();
      ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.beginPath(); ctx.rect(0, 0, vw, vh); ctx.arc(cx, cy, R, 0, TAU, true); ctx.fillStyle = '#1a120a'; ctx.fill('evenodd');
      const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,10,20,.65)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      const br = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); br.addColorStop(0, '#f6d58a'); br.addColorStop(0.45, '#a87a32'); br.addColorStop(1, '#5a3c14');
      ctx.lineWidth = R * 0.12; ctx.strokeStyle = br; ctx.beginPath(); ctx.arc(cx, cy, R + R * 0.06, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,240,200,.5)'; ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, TAU); ctx.stroke();
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = cx + Math.cos(a) * (R + R * 0.06), y = cy + Math.sin(a) * (R + R * 0.06); const rg = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, R * 0.035); rg.addColorStop(0, '#fff0c0'); rg.addColorStop(1, '#6a4a1a'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, R * 0.03, 0, TAU); ctx.fill(); }
      // a glint on the glass
      ctx.globalAlpha = 0.05 * k; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx - R * 0.42, cy - R * 0.55, R * 0.22, R * 0.06, -0.6, 0, TAU); ctx.fill();
      ctx.restore();
      // what's in the lamps
      const seen = drawn.filter(d => d.kind === 'mon' || d.kind === 'probe' || d.kind === 'rival');
      ctx.font = `700 ${Math.round(R * 0.07)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b8';
      ctx.fillText(seen.length ? seen.map(d => d.kind === 'mon' ? monName(d.o.kind) : d.kind === 'probe' ? 'an alien probe' : 'another boat').join(', ') : 'Dark water. The lamps show nothing near.', cx, cy + R * 0.82);
    }

    // ---------- input ----------
    function hitAt(sx, sy, planeY) {
      let best = null; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1 && (!best || b.d < best.d)) best = b;
      const p = pickPlane(sx, sy, planeY == null ? 0 : planeY); const pt = p ? { x: Math.round(GX(p[0])), y: Math.round(GY(p[2])) } : null;
      if (best) return { kind: best.kind, id: best.id, pt };
      if (!pt || pt.x < -2 || pt.y < -2 || pt.x > 92 || pt.y > 92) return null;
      return { kind: 'sea', pt };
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
    });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) down.moved = true;
        if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (cam.porthole > 0.5) { PH.manual = true; PH.look = clamp(PH.look - dx * 0.006, -1.5, 1.5); } else if (down.pan) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.12, 1.5); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hitAt(sx, sy, hooks.planeY ? hooks.planeY() : 0), sx, sy);
    });
    ov.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const d = down; down = null; if (!d || d.moved) return;
      const [sx, sy] = local(e);
      if (busy() && !(hooks.canAct && hooks.canAct())) { if (cur) curT = cur.dur; return; }
      if (cam.porthole > 0.5) return;
      const h = hitAt(sx, sy, hooks.planeY ? hooks.planeY() : 0);
      hooks.onTap && hooks.onTap(h ? Object.assign(h, { sx, sy }) : { kind: 'none', sx, sy });
    });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    const TILTS = [0.35, 0.7, 1.05, 1.45];
    return {
      cam, setView, busy, resize, sync, is3D: true,
      skip: all => { if (all) skipAll = true; else if (cur) curT = cur.dur; }, beat: () => beat && beat.stage,
      freeze: on => { frozen = !!on; },
      zoom: f => zoomTo(cam.ty.dist / f),
      rotate: d => { cam.home = false; cam.user = 1; cam.ty.yaw += d; },
      tilt: () => { cam.home = false; cam.user = 1; const i = TILTS.findIndex(x => x > cam.ty.pitch + 0.05); cam.ty.pitch = TILTS[i < 0 ? 0 : i]; return cam.ty.pitch; },
      overview: () => { cam.user = 0; PH.on = false; home(); },
      porthole: on => { PH.on = on == null ? !PH.on : !!on; PH.look = 0; PH.manual = false; return PH.on; }, portholeOn: () => !!PH.on,
      focus: (x, y) => { cam.user = 0; cam.home = false; cam.ty.tx = WX(x); cam.ty.tz = WZ(y); cam.ty.dist = cam.fitDist * 0.6; clampPan(); },
      hitAt, project: (x, y, d) => project(P3({ x, y }, d)),
      _debug: { vis: () => vis, drawn: () => drawn.map(d => ({ kind: d.kind, id: d.id, P: d.P })), started: () => started.slice(), view: (yaw, pitch, distK, x, z, y0) => { cam.home = false; cam.user = 1e9; Object.assign(cam.ty, { yaw, pitch, dist: cam.fitDist * distK }); if (x != null) { cam.ty.tx = x; cam.ty.tz = z; } if (y0 != null) cam.ty.ty0 = y0; }, snap: () => { Object.assign(cam, { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz, ty0: cam.ty.ty0 }); updateCam(0); render3D(); render2D(); }, screenOf: (kind, id) => { const d = drawn.find(x => x.kind === kind && x.id === id); return d ? project(d.P) : null; }, queue: () => queue.map(q => q.tag), freezeT: on => { frozen = !!on; }, clean: on => { cam.clean = !!on; } }
    };
  }
  root.SDRender3D = { Renderer, kit: { M, Builder, nautilus, hunter, spire, squid, serpent, jelly, rgb, mix } };
})(typeof window !== 'undefined' ? window : globalThis);
