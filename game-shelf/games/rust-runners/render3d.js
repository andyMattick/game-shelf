/* Rust Runners in 3D (WebGL 1, no libraries): the desert highway as a model you can turn, tilt and zoom.
 * A flat playfield of seven lanes (blacktop road down the middle, packed dirt either side, boulders, rusty hulks),
 * dunes and saguaros on the shoulders, red-rock canyon walls with strata, telephone poles, mile markers, the
 * fortified oasis town of Haven at the far end, and the storm: a churning indigo wall that darkens and drowns
 * everything behind it, with rain and lightning. The rigs are painted, rusty miniatures (buggy, pickup, big rig)
 * that drive their paths square by square, lean into turns, kick up dust, spin out, smoke and burn.
 * Drag to orbit, pinch or wheel to zoom, two fingers / right-drag / shift-drag to pan. Badges, labels, paths and
 * effects are drawn on a 2D layer on top. Same public API as render.js (the 2D fallback). */
(function (root) {
  'use strict';
  const RR = root.RR, A = root.RRArt, TAU = Math.PI * 2;
  // ---------- matrices ----------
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
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  // flat-shaded triangle builder: 9 floats a vertex (position, normal, colour)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), P = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, P), sub(C, P))); d.push(P[0], P[1], P[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], C[0], C[1], C[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.1); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.92)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.92)); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct, oz) { oz = oz || 0; const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2 + oz), P(tw / 2, h, td / 2 + oz), P(tw / 2, h, -td / 2 + oz), P(-tw / 2, h, -td / 2 + oz)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.1)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      // a wheel lying along x (axle across the rig)
      wheel(x, y, z, r, w, col, hub) { const seg = 10; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, P = (a, s) => [x + s, y + Math.sin(a) * r, z + Math.cos(a) * r]; b.quad(P(a0, -w / 2), P(a1, -w / 2), P(a1, w / 2), P(a0, w / 2), shade(col, 0.9 + 0.2 * Math.abs(Math.sin(a0)))); b.tri([x + w / 2, y, z], P(a0, w / 2), P(a1, w / 2), shade(col, 1.25)); b.tri([x - w / 2, y, z], P(a1, -w / 2), P(a0, -w / 2), shade(col, 1.25)); } if (hub) { b.box(x + w / 2, y, z, 0.012, r * 0.9, r * 0.9, hub); b.box(x - w / 2, y, z, 0.012, r * 0.9, r * 0.9, hub); } },
      ball(x, y, z, r, col, seg, rings, sy) { seg = seg || 7; sy = sy || 1; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r * sy, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } }
    };
    return b;
  }
  // ---------- noise ----------
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;

  // ---------- the board: lanes along x, rows run away from the start along -z ----------
  const COLS = RR.COLS, FIN = RR.FINISH;
  const X = col => col - (COLS - 1) / 2, Z = row => -row;
  const GATE_Z = -(FIN - 0.5);
  const C = {
    sand: hex('#e2b47a'), sand2: hex('#d39a5e'), dirt: hex('#c99158'), dirt2: hex('#b98450'), shoulder: hex('#d7a46a'),
    rock: [hex('#b5562e'), hex('#cf7a42'), hex('#9c4428'), hex('#dd9658'), hex('#8a3a22'), hex('#c46a3a')], mesa: hex('#c48650'), scrub: hex('#7c7a3e'),
    oasis: hex('#8fa25a'), asph: hex('#3b3537'), asph2: hex('#2f2a2c'), line: hex('#f1e7d0'), yellow: hex('#f2c14a')
  };
  // canyon wall distance from the road centre at depth z (left and right differ)
  const wallAt = (z, side) => 6.6 + 1.6 * noise(z * 0.07 + side * 13, side * 3.1) + (side ? 0.4 : 0) + 1.4 * smooth(-(FIN - 6), -(FIN + 6), z) * 0;
  function heightAt(x, z) {
    const ax = Math.abs(x), side = x < 0 ? 0 : 1;
    if (ax < 3.62) return 0;
    let h = (fbm(x * 0.45 + 3, z * 0.3) - 0.35) * 0.4 * smooth(3.6, 5.6, ax);
    const w = wallAt(z, side), cliff = smooth(w, w + 1.3, ax + (noise(x * 1.3, z * 1.1) - 0.5) * 0.7);
    const top = 2.3 + 1.6 * fbm(z * 0.06 + side * 7, side * 5 + 1) + 0.9 * smooth(w + 3, w + 6, ax);
    // terraced (stepped) rock: a little quantising makes ledges
    const raw = cliff * top, step = 0.55, q = Math.floor(raw / step) * step, f = raw / step - Math.floor(raw / step);
    h = Math.max(h, q + step * smooth(0.55, 1, f));
    return Math.max(0, h);
  }
  function buildScene(st) {
    const t0 = (root.performance || Date).now();
    const LEN = st.track.length, ZN = 9, ZF = -(LEN + 26), XW = 15, SX = 0.25, SZ = 0.36;
    const nx = Math.round(2 * XW / SX) + 1, nz = Math.round((ZN - ZF) / SZ) + 1, N = nx * nz;
    const H = new Float32Array(N);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = heightAt(-XW + i * SX, ZN - j * SZ);
    const TV = new Float32Array(N * 12);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = -XW + i * SX, z = ZN - j * SZ, h = H[k], ax = Math.abs(x);
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const n = norm([(hl - hr) / (2 * SX), 1, (hu - hd) / (2 * SZ)]);
      let col, ao = 1;
      const steep = 1 - n[1];
      if (ax < 3.62) { col = mix(C.dirt, C.dirt2, noise(x * 2.3, z * 2.3)); }
      else {
        col = mix(C.sand, C.sand2, smooth(0.3, 0.8, fbm(x * 0.7 + 4, z * 0.5)));
        col = mix(col, C.shoulder, (1 - smooth(3.6, 4.6, ax)) * 0.6);
        // rock strata on the cliffs, a dusty mesa top
        if (h > 0.25) {
          const band = C.rock[Math.floor(Math.abs(h * 3.1 + noise(x * 0.4, z * 0.25) * 1.6)) % C.rock.length];
          const rk = mix(band, shade(band, 0.75), noise(x * 3, z * 3) * 0.6);
          col = mix(col, rk, smooth(0.25, 0.7, h) * Math.max(smooth(0.12, 0.35, steep), smooth(0.6, 1.2, h) * 0.55));
          if (steep < 0.1 && h > 1.5) col = mix(col, mix(C.mesa, C.scrub, smooth(0.55, 0.75, noise(x * 1.7, z * 1.7)) * 0.6), 0.75);
        }
        // the base of the walls sits in shade
        const w = wallAt(z, x < 0 ? 0 : 1); ao = 1 - 0.28 * smooth(w - 1.2, w + 0.2, ax) * (1 - smooth(0.3, 1.2, h));
      }
      // green round the oasis at Haven, scorched ground at the start
      const oz = smooth(GATE_Z - 1, GATE_Z - 6, z) * (1 - smooth(5, 9, ax)) * smooth(0.35, 0.6, noise(x * 0.9, z * 0.9) + 0.25);
      col = mix(col, mix(C.oasis, hex('#6f8a44'), noise(x * 3, z * 3)), oz * 0.8);
      col = shade(col, 0.94 + noise(x * 6, z * 6) * 0.12);
      TV.set([x, h, z, n[0], n[1], n[2], col[0], col[1], col[2], ao, ax < 3.62 ? 1 : 0, 0], k * 12);
    }
    const TI = new Uint16Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; TI[q++] = a; TI[q++] = c; TI[q++] = b; TI[q++] = b; TI[q++] = c; TI[q++] = d; }

    let seed = (st.gid | 0) || 1234567; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const G = Builder(), D = Builder(), GL = Builder();
    const isR = (r, c) => RR.cell(st, r, c) === 'R';
    // the road: blacktop squares, white edge lines, yellow dashes between road lanes, patched cracks
    for (let r = -6; r < LEN; r++) {
      const row = r < 0 ? 0 : r;
      for (let c = 0; c < COLS; c++) {
        if (!isR(row, c)) continue;
        const x = X(c), z = Z(r), x0 = x - 0.5, x1 = x + 0.5, z0 = z + 0.5, z1 = z - 0.5;
        const ac = mix(C.asph, C.asph2, hash2(r, c));
        G.quad([x0, 0.004, z0], [x1, 0.004, z0], [x1, 0.004, z1], [x0, 0.004, z1], ac);
        if (!isR(row, c - 1)) G.quad([x0 + 0.05, 0.008, z0], [x0 + 0.1, 0.008, z0], [x0 + 0.1, 0.008, z1], [x0 + 0.05, 0.008, z1], C.line);
        if (!isR(row, c + 1)) G.quad([x1 - 0.1, 0.008, z0], [x1 - 0.05, 0.008, z0], [x1 - 0.05, 0.008, z1], [x1 - 0.1, 0.008, z1], C.line);
        if (isR(row, c + 1)) G.quad([x1 - 0.022, 0.008, z0 - 0.16], [x1 + 0.022, 0.008, z0 - 0.16], [x1 + 0.022, 0.008, z1 + 0.16], [x1 - 0.022, 0.008, z1 + 0.16], C.yellow);
        // the road shifts lanes: a short ramp of rubble where it steps sideways
        if (r > 0 && isR(row, c) && !isR(row - 1, c)) G.quad([x0 + 0.1, 0.009, z0 + 0.02], [x1 - 0.1, 0.009, z0 + 0.02], [x1 - 0.1, 0.009, z0 - 0.04], [x0 + 0.1, 0.009, z0 - 0.04], shade(C.line, 0.8));
        if (hash2(r * 3, c * 7) < 0.28) { const cx = x + (hash2(r, c * 3) - 0.5) * 0.6, cz = z + (hash2(r * 5, c) - 0.5) * 0.6, a = hash2(r, c) * 3, l = 0.15 + hash2(c, r) * 0.25, ca = Math.cos(a) * l, sa = Math.sin(a) * l; G.quad([cx - ca - sa * 0.08, 0.007, cz - sa + ca * 0.08], [cx + ca - sa * 0.08, 0.007, cz + sa + ca * 0.08], [cx + ca + sa * 0.08, 0.007, cz + sa - ca * 0.08], [cx - ca + sa * 0.08, 0.007, cz - sa - ca * 0.08], hex('#252022')); }
      }
    }
    // start line: a checkered band across the lanes
    for (let c = 0; c < COLS * 4; c++) for (let k = 0; k < 2; k++) { const x0 = -3.5 + c * 0.25, z0 = 0.5 + k * 0.13; G.quad([x0, 0.01, z0 + 0.13], [x0 + 0.25, 0.01, z0 + 0.13], [x0 + 0.25, 0.01, z0], [x0, 0.01, z0], (c + k) % 2 ? hex('#f2e6cf') : hex('#262224')); }
    // the space grid: faint lines between squares (drawn see-through)
    for (let r = 0; r <= LEN; r++) { const z = Z(r) + 0.5; GL.quad([-3.5, 0, z + 0.012], [3.5, 0, z + 0.012], [3.5, 0, z - 0.012], [-3.5, 0, z - 0.012], [0, 0, 0]); }
    for (let c = 0; c <= COLS; c++) { const x = -3.5 + c; GL.quad([x - 0.012, 0, 0.5], [x + 0.012, 0, 0.5], [x + 0.012, 0, -LEN + 0.5], [x - 0.012, 0, -LEN + 0.5], [0, 0, 0]); }

    // boulders on blocked squares
    const boulder = (x, z, s, k) => { const base = C.rock[k % C.rock.length]; for (let i = 0; i < 3; i++) { const bx = x + (rnd() - 0.5) * 0.45 * s, bz = z + (rnd() - 0.5) * 0.45 * s, r = (0.16 + rnd() * 0.16) * s; D.push(M.T(bx, -r * 0.25, bz)).push(M.Ry(rnd() * TAU)); D.ball(0, r * 0.8, 0, r, mix(base, hex('#7a3a22'), rnd() * 0.4), 6, 4, 0.75); D.pop().pop(); } };
    for (let r = 0; r < LEN; r++) for (let c = 0; c < COLS; c++) if (RR.cell(st, r, c) === 'X') boulder(X(c), Z(r), 1.4, r + c);
    // saguaros, barrels, scrub and stones on the shoulders and up the canyon floor
    const cactus = (x, z, s) => { const g = hex('#5f8a43'), gd = hex('#4b7236'), h = (0.55 + rnd() * 0.5) * s; D.push(M.T(x, heightAt(x, z) - 0.02, z)).push(M.Ry(rnd() * TAU)); D.cyl(0, 0, 0, 0.075 * s, h, 7, g, 0.065 * s, gd); D.ball(0, h, 0, 0.065 * s, gd, 7, 3); const arms = rnd() < 0.8 ? (rnd() < 0.5 ? 2 : 1) : 0; for (let a = 0; a < arms; a++) { const sgn = a ? -1 : 1, ay = h * (0.35 + rnd() * 0.25), ah = h * (0.25 + rnd() * 0.25); D.box(sgn * 0.11 * s, ay, 0, 0.14 * s, 0.09 * s, 0.09 * s, gd); D.cyl(sgn * 0.17 * s, ay - 0.03 * s, 0, 0.05 * s, ah, 6, g, 0.045 * s, gd); D.ball(sgn * 0.17 * s, ay - 0.03 * s + ah, 0, 0.045 * s, gd, 6, 3); } D.pop().pop(); };
    const barrel = (x, z) => { D.push(M.T(x, heightAt(x, z), z)); D.cyl(0, 0, 0, 0.14, 0.32, 8, hex('#2f6e4c'), 0.15, hex('#44705a')); D.cyl(0, 0, 0, 0.11, 0.33, 8, hex('#a85a26'), 0.11); D.pop(); };
    const scrub = (x, z) => { const y = heightAt(x, z); for (let i = 0; i < 4; i++) D.ball(x + (rnd() - 0.5) * 0.25, y + 0.05, z + (rnd() - 0.5) * 0.25, 0.08 + rnd() * 0.06, mix(hex('#8c8a44'), hex('#6c6a32'), rnd()), 5, 3, 0.7); };
    const stone = (x, z) => { const y = heightAt(x, z), r = 0.08 + rnd() * 0.14; D.ball(x, y + r * 0.3, z, r, mix(C.rock[(rnd() * 6) | 0], hex('#8a6a4a'), 0.5), 5, 3, 0.6); };
    for (let n = 0; n < 1400; n++) {
      const side = rnd() < 0.5 ? -1 : 1, ax = 3.9 + Math.pow(rnd(), 1.4) * 6.5, x = side * ax, z = ZN - 1 - rnd() * (ZN - ZF - 2);
      const h = heightAt(x, z); if (h > 0.5) continue;
      const k = rnd(); if (k < 0.2) cactus(x, z, 0.9 + rnd() * 0.6); else if (k < 0.5) scrub(x, z); else if (k < 0.85) stone(x, z); else if (k < 0.87) barrel(x, z);
    }
    // a few boulders up on the mesas for silhouette
    for (let n = 0; n < 120; n++) { const side = rnd() < 0.5 ? -1 : 1, x = side * (9 + rnd() * 5), z = ZN - rnd() * (ZN - ZF); boulder(x, z, 1.2, n); }
    // telephone poles with sagging wires along the right shoulder, mile markers on the left
    const poleCol = hex('#5a3e28');
    const poles = []; for (let r = -6; r < LEN + 18; r += 4) { const x = 4.55 + noise(r, 1) * 0.15, z = Z(r) + 0.3; poles.push([x, z]); D.push(M.T(x, 0, z)).push(M.Rz((noise(r, 7) - 0.5) * 0.12)); D.box(0, 0.75, 0, 0.07, 1.5, 0.07, poleCol); D.box(0, 1.38, 0, 0.6, 0.05, 0.05, poleCol); for (const ix of [-0.24, 0, 0.24]) D.box(ix, 1.43, 0, 0.03, 0.06, 0.03, hex('#9fb8b0')); D.pop().pop(); }
    for (let i = 0; i < poles.length - 1; i++) { const [xa, za] = poles[i], [xb, zb] = poles[i + 1]; for (const ix of [-0.24, 0.24]) { let prev = null; for (let s = 0; s <= 8; s++) { const u = s / 8, p = [xa + (xb - xa) * u + ix, 1.42 - Math.sin(u * Math.PI) * 0.22, za + (zb - za) * u]; if (prev) { const dz = p[2] - prev[2], dy = p[1] - prev[1], L = Math.hypot(dz, dy); D.push(M.T((p[0] + prev[0]) / 2, (p[1] + prev[1]) / 2, (p[2] + prev[2]) / 2)).push(M.Rx(Math.atan2(dy, -dz))); D.box(0, 0, 0, 0.014, 0.014, L + 0.01, hex('#1e1a1a')); D.pop().pop(); } prev = p; } } }
    const signs = [];
    for (let r = 5; r < FIN; r += 5) { const x = -4.25, z = Z(r) - 0.3; D.box(x, 0.32, z, 0.05, 0.64, 0.05, hex('#9a9a92')); D.box(x, 0.62, z, 0.5, 0.32, 0.04, hex('#2f7a4e'), hex('#2f7a4e')); D.box(x, 0.62, z + 0.025, 0.46, 0.28, 0.01, hex('#2f7a4e')); signs.push({ row: r, p: [x, 0.62, z + 0.04] }); }
    // rusty hulks on the road
    for (const h of st.hulks) { D.push(M.T(X(h.col), 0, Z(h.row))).push(M.Ry(hash2(h.row, h.col) * TAU)).push(M.Rz(0.12 + hash2(h.col, h.row) * 0.2)); hulkModel(D, hash2(h.row * 3, h.col)); D.pop().pop().pop(); }
    // Haven: an adobe fort town in an oasis, gate across the road
    havenModel(D, rnd);
    const ms = Math.round(((root.performance || Date).now() - t0));
    return { TV, TI, decal: G.data, grid: GL.data, deco: D.data, signs, ms, LEN, ZF, ZN };
  }
  function hulkModel(b, h) {
    const rust = hex('#8a4a26'), rust2 = hex('#6a3418'), dark = hex('#2a2220');
    b.box(0, 0.12, 0, 0.42, 0.14, 0.7, mix(rust, rust2, h));
    b.frus(0, 0.19, 0.06, 0.38, 0.14, 0.34, 0.3, 0.24, mix(rust2, rust, h), null, 0.02);
    b.box(0, 0.22, -0.26, 0.36, 0.06, 0.18, shade(rust, 0.8));
    for (const [x, z] of [[-0.2, 0.22], [0.2, -0.22]]) b.wheel(x, 0.09, z, 0.09, 0.07, dark);
    b.box(0.08, 0.27, 0.1, 0.1, 0.03, 0.12, hex('#3a2a22'));
  }
  function havenModel(b, rnd) {
    const ad = hex('#e3c193'), ad2 = hex('#cfa676'), wood = hex('#6a4a2c'), z0 = GATE_Z;
    // walls from the gate to the canyon, with towers
    for (const s of [-1, 1]) {
      b.box(s * 4.3, 0.75, z0, 0.9, 1.5, 0.9, ad, shade(ad, 1.08)); b.box(s * 4.3, 1.56, z0, 1.02, 0.12, 1.02, ad2);
      for (const dx of [-0.38, 0, 0.38]) for (const dz of [-0.38, 0.38]) b.box(s * 4.3 + dx, 1.7, z0 + dz, 0.16, 0.16, 0.12, ad2);
      b.box(s * 4.3, 0.95, z0 + 0.46, 0.18, 0.3, 0.02, hex('#3a2418'));
      b.box(s * 6.4, 0.5, z0, 3.4, 1.0, 0.45, ad2, ad);
      for (let k = 0; k < 6; k++) b.box(s * (5 + k * 0.55), 1.08, z0, 0.22, 0.16, 0.46, ad2);
      // wooden gate leaves, swung open
      b.push(M.T(s * 3.8, 0, z0 - 0.1)).push(M.Ry(s * 1.2)); b.box(-s * 0.55, 0.5, 0, 1.1, 1.0, 0.07, wood); for (let k = 0; k < 4; k++) b.box(-s * (0.15 + k * 0.27), 0.5, 0.04, 0.04, 1.0, 0.02, shade(wood, 0.7)); b.pop().pop();
    }
    // the arch over the road
    b.box(0, 1.66, z0, 8.6, 0.16, 0.3, ad, shade(ad, 1.1)); b.box(0, 1.8, z0, 2.0, 0.14, 0.3, ad2);
    b.box(0, 1.6, z0 + 0.16, 2.2, 0.3, 0.03, hex('#2fb8ac'));
    // the town: adobe houses, a water tower, a windmill and palms by a pool
    const house = (x, z, w, d, h) => { b.box(x, h / 2, z, w, h, d, mix(ad, ad2, rnd()), shade(ad, 1.12)); for (let k = 0; k < Math.floor(w / 0.35); k++) b.cyl(x - w / 2 + 0.2 + k * 0.35, h - 0.12, z + d / 2, 0.025, 0.12, 5, wood); b.box(x + (rnd() - 0.5) * w * 0.5, h * 0.35, z + d / 2 + 0.01, 0.16, h * 0.5, 0.02, hex('#4a2c1c')); b.box(x - w * 0.25, h * 0.62, z + d / 2 + 0.01, 0.14, 0.14, 0.02, hex('#2a3a44')); };
    for (let n = 0; n < 34; n++) { const side = n % 2 ? 1 : -1, x = side * (4.3 + rnd() * 4.5), z = z0 - 1.6 - rnd() * 13; if (Math.abs(x) < 4.1) continue; house(x, z, 0.7 + rnd() * 0.8, 0.6 + rnd() * 0.6, 0.45 + rnd() * 0.55); }
    const wt = [5.6, z0 - 4.5]; for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) b.box(wt[0] + dx, 0.9, wt[1] + dz, 0.06, 1.8, 0.06, wood); b.cyl(wt[0], 1.8, wt[1], 0.48, 0.7, 12, hex('#7a8a8a'), 0.5, hex('#9aa8a6')); b.cyl(wt[0], 2.5, wt[1], 0.52, 0.25, 12, hex('#5a6a6a'), 0);
    const wm = [-6.2, z0 - 6]; b.frus(wm[0], 0, wm[1], 0.4, 2.2, 0.4, 0.08, 0.08, hex('#8a8a84')); b.push(M.T(wm[0], 2.2, wm[1] + 0.1)); for (let k = 0; k < 8; k++) { b.push(M.Rz(k / 8 * TAU)); b.box(0, 0.3, 0, 0.08, 0.6, 0.01, hex('#c9c2b0')); b.pop(); } b.pop();
    const pool = [-5.2, z0 - 3]; b.cyl(pool[0], 0, pool[1], 1.0, 0.04, 16, hex('#3fa9b8'), 1.0, hex('#4fc0c8'));
    const palm = (x, z) => { const h = 1.4 + rnd() * 0.7, lean = (rnd() - 0.5) * 0.3; b.push(M.T(x, 0, z)).push(M.Rz(lean)); for (let k = 0; k < 5; k++) b.cyl(0, k * h / 5, 0, 0.07 - k * 0.006, h / 5, 6, k % 2 ? hex('#7a5a36') : hex('#8a6a42'), 0.065 - k * 0.006, false); for (let k = 0; k < 7; k++) { b.push(M.T(0, h, 0)).push(M.Ry(k / 7 * TAU)).push(M.Rx(0.5)); b.quad([-0.08, 0, 0], [0.08, 0, 0], [0.03, -0.15, 0.7], [-0.03, -0.15, 0.7], k % 2 ? hex('#4f8a3a') : hex('#3f7a32')); b.pop().pop().pop(); } b.pop().pop(); };
    for (let n = 0; n < 9; n++) { const a = n / 9 * TAU; palm(pool[0] + Math.cos(a) * 1.35, pool[1] + Math.sin(a) * 1.35); }
    for (let n = 0; n < 10; n++) palm((n % 2 ? 1 : -1) * (4.2 + rnd() * 0.3), z0 - 1.5 - n * 1.3);
  }

  // ---------- rigs (facing -z, wheels on y=0) ----------
  function rigModel(size, colHex) {
    const b = Builder(), paint = hex(colHex), pd = shade(paint, 0.72), rust = hex('#8a4a26'), rust2 = hex('#a8602e'), steel = hex('#8a8c8e'), chrome = hex('#d8dcdc'), tire = hex('#1c1a1a'), dark = hex('#2a2626'), glass = hex('#2a3640');
    const patches = (n, w, y0, h, l) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, z = (hash2(size * 7 + i, i) - 0.5) * l; b.box(s * (w / 2 + 0.002), y0 + hash2(i, size) * h, z, 0.006, 0.04 + hash2(i * 3, size) * 0.05, 0.05 + hash2(size, i * 5) * 0.08, hash2(i, i) < 0.5 ? rust : rust2); } };
    if (size === 4) { // dune buggy: open frame, roll cage, huge rear tyres, engine out back
      b.box(0, 0.12, 0, 0.3, 0.06, 0.62, dark);
      b.frus(0, 0.12, -0.18, 0.3, 0.1, 0.26, 0.2, 0.16, paint, shade(paint, 1.12), -0.04);
      b.box(0, 0.19, 0.06, 0.34, 0.08, 0.3, paint, shade(paint, 1.1));
      for (const s of [-1, 1]) { b.box(s * 0.13, 0.36, 0.0, 0.025, 0.3, 0.025, steel); b.box(s * 0.13, 0.36, 0.2, 0.025, 0.3, 0.025, steel); b.push(M.T(s * 0.13, 0.42, -0.1)).push(M.Rx(0.6)); b.box(0, 0, 0, 0.022, 0.26, 0.022, steel); b.pop().pop(); }
      b.box(0, 0.51, 0.1, 0.29, 0.025, 0.24, steel); b.box(0, 0.51, 0.0, 0.29, 0.03, 0.03, steel);
      b.box(0, 0.24, 0.12, 0.14, 0.12, 0.08, hex('#3a2a22'));
      b.box(0, 0.22, 0.3, 0.2, 0.12, 0.12, steel, chrome); for (const s of [-1, 1]) b.cyl(s * 0.06, 0.2, 0.36, 0.022, 0.16, 6, chrome, 0.026);
      b.box(0, 0.13, -0.34, 0.3, 0.04, 0.04, steel); for (const s of [-1, 0, 1]) b.cyl(s * 0.1, 0.13, -0.36, 0.018, -0.06, 4, chrome, 0);
      for (const s of [-1, 1]) { b.wheel(s * 0.21, 0.1, -0.2, 0.1, 0.09, tire, steel); b.wheel(s * 0.22, 0.13, 0.2, 0.13, 0.12, tire, steel); }
      patches(4, 0.34, 0.16, 0.06, 0.3);
    } else if (size === 5) { // pickup: cab, bed, bull bar, roof lights
      b.box(0, 0.14, 0, 0.36, 0.1, 0.76, dark);
      b.box(0, 0.23, -0.2, 0.38, 0.12, 0.34, paint, shade(paint, 1.12));
      b.frus(0, 0.29, 0.02, 0.38, 0.16, 0.24, 0.34, 0.18, paint, shade(paint, 1.15), 0.02);
      b.box(0, 0.37, -0.1, 0.33, 0.004, 0.02, glass); b.push(M.T(0, 0.37, -0.09)).push(M.Rx(-0.75)); b.box(0, 0, 0, 0.3, 0.16, 0.01, glass); b.pop().pop();
      for (const s of [-1, 1]) b.box(s * 0.191, 0.38, 0.03, 0.005, 0.08, 0.14, glass);
      b.box(0, 0.24, 0.27, 0.38, 0.1, 0.26, pd); b.box(0, 0.3, 0.27, 0.3, 0.02, 0.22, hex('#4a3a30'));
      for (const s of [-1, 1]) b.box(s * 0.18, 0.31, 0.27, 0.02, 0.06, 0.26, paint);
      b.box(0, 0.31, 0.4, 0.38, 0.06, 0.02, paint);
      b.box(0.06, 0.34, 0.27, 0.12, 0.08, 0.12, hex('#6a5038'));
      b.box(0, 0.47, 0.0, 0.3, 0.03, 0.03, steel); for (const s of [-1, -0.33, 0.33, 1]) b.box(s * 0.12, 0.5, -0.01, 0.05, 0.04, 0.03, hex('#ffe9a0'));
      b.box(0, 0.2, -0.4, 0.4, 0.04, 0.04, steel); b.box(0, 0.26, -0.4, 0.3, 0.12, 0.025, steel); for (const s of [-1, 1]) b.box(s * 0.13, 0.25, -0.4, 0.03, 0.16, 0.04, steel);
      for (const s of [-1, 1]) b.box(s * 0.12, 0.25, -0.375, 0.07, 0.04, 0.01, hex('#fff3c4'));
      for (const s of [-1, 1]) { b.wheel(s * 0.2, 0.11, -0.24, 0.11, 0.09, tire, steel); b.wheel(s * 0.2, 0.11, 0.25, 0.11, 0.09, tire, steel); }
      patches(6, 0.38, 0.18, 0.1, 0.6);
    } else { // big rig: cab-over truck with a ram plow and a rusty tank trailer
      b.box(0, 0.15, 0.08, 0.36, 0.08, 0.96, dark);
      b.box(0, 0.34, -0.3, 0.44, 0.34, 0.3, paint, shade(paint, 1.12));
      b.box(0, 0.42, -0.455, 0.36, 0.12, 0.01, glass);
      b.box(0, 0.25, -0.46, 0.34, 0.12, 0.02, chrome);
      b.box(0, 0.53, -0.28, 0.4, 0.05, 0.22, pd);
      for (const s of [-1, 1]) b.cyl(s * 0.2, 0.3, -0.12, 0.025, 0.42, 6, chrome, 0.025);
      // ram plow
      b.push(M.T(0, 0.16, -0.54)).push(M.Rx(0.35)); b.box(0, 0, 0, 0.56, 0.18, 0.03, steel); for (let k = -2; k <= 2; k++) b.frus(k * 0.11, -0.02, -0.02, 0.05, 0.08, 0.03, 0, 0, chrome, null, -0.05); b.pop().pop();
      // tank trailer
      b.push(M.T(0, 0.36, 0.25)).push(M.Rx(Math.PI / 2)); b.cyl(0, -0.25, 0, 0.19, 0.5, 10, mix(rust, paint, 0.35), 0.19, rust2); b.pop().pop();
      b.push(M.T(0, 0.36, 0.25)).push(M.Rx(Math.PI / 2)); b.cyl(0, -0.08, 0, 0.195, 0.06, 10, paint, 0.195, false); b.cyl(0, 0.12, 0, 0.195, 0.06, 10, paint, 0.195, false); b.pop().pop();
      b.box(0, 0.56, 0.25, 0.12, 0.04, 0.1, steel);
      for (const s of [-1, 1]) { b.wheel(s * 0.21, 0.12, -0.32, 0.12, 0.1, tire, steel); b.wheel(s * 0.21, 0.12, 0.2, 0.12, 0.1, tire, steel); b.wheel(s * 0.21, 0.12, 0.44, 0.12, 0.1, tire, steel); }
      for (const s of [-1, 1]) b.box(s * 0.12, 0.3, -0.465, 0.07, 0.04, 0.01, hex('#fff3c4'));
      patches(6, 0.44, 0.22, 0.16, 0.2);
    }
    return b.data;
  }
  function droneModel() {
    const b = Builder(), body = hex('#3a3436'), red = hex('#ff4d3d');
    b.box(0, 0, 0, 0.22, 0.08, 0.22, body, hex('#5a5254')); b.ball(0, -0.06, 0, 0.06, hex('#20262a'), 6, 3);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { b.box(x * 0.12, 0.02, z * 0.12, 0.2, 0.025, 0.025, body); b.push(M.Ry(Math.PI / 2)); b.pop(); b.cyl(x * 0.2, 0.04, z * 0.2, 0.03, 0.05, 6, body); b.cyl(x * 0.2, 0.09, z * 0.2, 0.13, 0.008, 12, hex('#9aa0a4'), 0.13, hex('#b8bec2')); }
    b.box(0, 0.05, -0.12, 0.05, 0.03, 0.02, red);
    return b.data;
  }
  function ringModel(r0, r1, dash) { const b = Builder(), n = 40; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function blobModel() { const b = Builder(), n = 24; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1]); } return b.data; }
  function quadModel() { const b = Builder(); b.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], [1, 1, 1]); return b.data; }
  // a soft, lumpy cloud: smooth normals so it shades like vapour, not rock
  function cloudModel() {
    const d = [], R = 10, S = 18, P = (i, k) => { const th = i / R * Math.PI, ph = k / S * TAU, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], bump = 1 + 0.09 * Math.sin(ph * 3 + th * 2) + 0.06 * Math.sin(ph * 5 - th * 3); return { p: [n[0] * bump, n[1] * bump * 0.62, n[2] * bump], n }; };
    const v = (q) => d.push(q.p[0], q.p[1], q.p[2], q.n[0], q.n[1], q.n[2], 1, 1, 1);
    for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), e = P(i, k + 1); v(a); v(b); v(c); v(a); v(c); v(e); }
    return d;
  }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform float uStorm; uniform float uFlash;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n, float ao){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.40, 0.27, 0.24), vec3(0.56, 0.56, 0.68), hemi) * ao;
      return c * (amb + vec3(1.0, 0.82, 0.60) * 0.92 * d * mix(0.7, 1.0, ao)); }
    // the storm swallows everything behind its front: dark, cold and wet, with lightning
    float stormAt(vec3 w){ return smoothstep(uStorm - 0.5, uStorm + 1.6, w.z + (vnoise(w.xz * 0.7 + vec2(uTime * 0.35, 0.0)) - 0.5) * 1.3); }
    vec3 grade(vec3 col, vec3 w){ float s = stormAt(w); col = mix(col, col * vec3(0.30, 0.31, 0.48) + vec3(0.02, 0.02, 0.07), s * 0.88); col += vec3(0.55, 0.6, 0.85) * uFlash * (0.25 + s * 0.75);
      float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * f * 0.9);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.08); return col; }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint; uniform float uUnlit; uniform float uGrain; uniform float uStripe;
    void main(){
      if (uUnlit > 2.5) { vec3 n = normalize(vN); vec3 v = normalize(uEye - vW); float rim = pow(1.0 - abs(dot(n, v)), 2.0);
        vec3 c = uTint.rgb * (0.62 + 0.38 * n.y) + vec3(0.5, 0.5, 0.75) * uFlash + vec3(0.25, 0.22, 0.35) * rim;
        float f = clamp((distance(vW, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); c = mix(c, uFogC, f * f * 0.9);
        gl_FragColor = vec4(c, uTint.a * (1.0 - rim * 0.7)); return; }
      if (uUnlit > 0.0) { float a = uTint.a; if (uStripe > 0.0) a *= mix(0.35, 1.0, step(0.5, fract((vW.x - vW.z) * 1.6 - uTime * 0.25))); vec3 c = vC * uTint.rgb; if (uUnlit > 1.5) c = grade(c, vW); gl_FragColor = vec4(c, a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC;
      if (uGrain > 0.0) c *= 0.86 + 0.16 * vnoise(vW.xz * 9.0) + 0.08 * vnoise(vW.xz * 41.0);
      vec3 col = lit(c, n, 1.0);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(1.0, 0.75, 0.5) * rim * 0.12;
      vec3 h = normalize(uLight + v); col += vec3(1.0, 0.9, 0.75) * pow(max(dot(n, h), 0.0), 40.0) * 0.18 * (1.0 - uGrain);
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec3 aM; uniform mat4 uVP;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec3 vM;
    void main(){ vW = aP; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(aP, 1.0); }`;
  const FS_T = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec3 vM;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.9 + 0.12 * vnoise(p * 5.0) + 0.07 * vnoise(p * 23.0);
      // wind ripples in the sand, tyre ruts in the packed dirt lanes
      float sand = (1.0 - vM.y) * (1.0 - smoothstep(0.2, 0.9, vW.y));
      c *= 1.0 - sand * 0.07 * smoothstep(0.3, 1.0, sin(p.x * 3.0 + p.y * 9.0 + vnoise(p * 1.3) * 6.0));
      float lane = fract(p.x + 0.5); c *= 1.0 - vM.y * 0.06 * (1.0 - smoothstep(0.03, 0.09, abs(lane - 0.3))) - vM.y * 0.06 * (1.0 - smoothstep(0.03, 0.09, abs(lane - 0.7)));
      vec3 col = lit(c, n, vM.x);
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;

  function supported() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } }

  function Renderer(canvas, hooks) {
    const stage = canvas.parentElement;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL is not available');
    const ov = document.createElement('canvas'); ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = 'linear-gradient(180deg,#3a2e5c 0%,#7a3e5a 22%,#d8693a 44%,#f2a45e 56%,#e9b47c 100%)';
    const ctx = ov.getContext('2d');
    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
      const Aa = { p: gl.getAttribLocation(p, 'aP'), n: gl.getAttribLocation(p, 'aN'), c: gl.getAttribLocation(p, 'aC'), m: gl.getAttribLocation(p, 'aM') }, U = {};
      for (const k of ['uVP', 'uM', 'uTime', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uFogN', 'uFogF', 'uStorm', 'uFlash', 'uGrain', 'uStripe']) U[k] = gl.getUniformLocation(p, k);
      return { p, A: Aa, U };
    }
    const PO = program(VS_O, FS_O), PT = program(VS_T, FS_T);
    let curP = null;
    const use = P => { if (curP === P) return; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); gl.useProgram(P.p); for (const k of ['p', 'n', 'c', 'm']) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); curP = P; frameUniforms(P); };
    const buf = (data, kind) => { const bb = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, bb); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return bb; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 9 });
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, Aa = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(Aa.p, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(Aa.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(Aa.c, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, model || M.id()); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uUnlit, opt.vapour ? 3 : opt.unlit ? (opt.fog ? 2 : 1) : 0); gl.uniform1f(U.uGrain, opt.grain ? 1 : 0); gl.uniform1f(U.uStripe, opt.stripe ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.55, 0.62, -0.55]);
    let SC = null, scene = null, sceneKey = null;
    function buildFor(st) {
      const key = st.gid + ':' + st.track.length; if (key === sceneKey) return; sceneKey = key;
      if (scene) for (const k of ['tv', 'ti']) gl.deleteBuffer(scene[k]);
      for (const k of ['decal', 'grid', 'deco']) if (scene && scene[k]) gl.deleteBuffer(scene[k].buf);
      SC = buildScene(st);
      scene = { tv: buf(SC.TV), ti: buf(SC.TI, gl.ELEMENT_ARRAY_BUFFER), tn: SC.TI.length, decal: mesh(SC.decal), grid: mesh(SC.grid), deco: mesh(SC.deco) };
      root.__rrBuild = { ms: SC.ms, tris: SC.TI.length / 3 + (SC.decal.length + SC.deco.length) / 27 };
    }
    let vw = 1, vh = 1, dpr = 1, t = 0, flash = 0, vignette = null;
    let state = null, me = null, marks = null, sel = null, droneMode = false, pick = null, droneTgt = null, planning = false;
    const shown = {}; let stormShown = -3, lastSeq = 0;
    const queue = []; let cur = null, curT = 0;
    let seqShow = null, seqOn = false, lastReveal = null; // the step-by-step reveal: what's being shown right now
    const parts = [];
    const drone = { on: false, x: 0, y: 0, z: 0 };
    let tracer = null, beam = null, bolt = null, nextBolt = 2, fireworks = 0;
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- camera: orbit round a target on the road; it follows the action unless you've just panned ----------
    const fovy = 0.72, PITCH = [0.48, 0.74, 1.25];
    let angle = 1;
    const cam = { yaw: 0, pitch: PITCH[1], dist: 14, tx: 0, tz: 0, ty: { yaw: 0, pitch: PITCH[1], dist: 14, tx: 0, tz: 0 }, user: 0, mul: 1, base: 14, shake: 0 };
    let VP = M.id(), eye = [0, 10, 10], center = [0, 0, 0];
    const phone = () => vw < 620;
    function baseDist() { const asp = vw / vh, half = phone() ? 4.75 : 5.2; return clamp(half / (Math.tan(fovy / 2) * asp), phone() ? 12 : 10.5, 24); }
    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, [0.93, 0.68, 0.47]); gl.uniform1f(U.uFogN, 8 + cam.dist * 0.9); gl.uniform1f(U.uFogF, 30 + cam.dist * 3.2);
      gl.uniform1f(U.uStorm, Z(stormShown) - 0.5); gl.uniform1f(U.uFlash, flash);
    }
    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; cam.base = baseDist(); cam.ty.dist = cam.base * cam.mul;
    }
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look(e, c, [0, 1, 0])) }; };
    function updateCam(dt) {
      if (cam.user > 0) cam.user -= dt; else if (state) { cam.ty.tz = focusZ(); cam.ty.tx += (focusX() - cam.ty.tx) * Math.min(1, dt * 2); }
      if (state) cam.ty.tz = clamp(cam.ty.tz, -(state.track.length - 3), 3);
      const k = 1 - Math.exp(-dt * 6), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * Math.min(1, dt * 3.2);
      // the target is a little ahead of what we follow so more road shows in front
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; center = v.c;
      cam.shake *= Math.pow(0.02, dt);
      if (cam.shake > 0.05) { const s = cam.shake * 0.006; eye = [eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2] + (Math.random() - 0.5) * s]; VP = M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look(eye, center, [0, 1, 0])); } else VP = v.VP;
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.05) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the ground (y = 0)
    function ground(sx, sy) {
      const f = norm(sub(center, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), th = Math.tan(fovy / 2);
      const nx = (sx / vw) * 2 - 1, ny = 1 - (sy / vh) * 2, d = norm([f[0] + r[0] * nx * th * vw / vh + u[0] * ny * th, f[1] + r[1] * nx * th * vw / vh + u[1] * ny * th, f[2] + r[2] * nx * th * vw / vh + u[2] * ny * th]);
      if (d[1] >= -1e-4) return null; const k = -eye[1] / d[1]; return [eye[0] + d[0] * k, 0, eye[2] + d[2] * k];
    }

    // ---------- state in, animations out (same flow as the 2D view) ----------
    const slotOf = c => { const here = state.cars.filter(k => k.state !== 'gone' && k.row === c.row && k.col === c.col); if (here.length < 2) return 0; return here.indexOf(c) === 0 ? -1 : 1; };
    const restX = c => X(c.col) + slotOf(c) * 0.24;
    function setState(st, myPid, hl) {
      const same = st === state;
      const first = !state || st.gid !== state.gid;
      state = st; me = myPid; marks = hl ? hl.marks : null; sel = hl ? hl.sel : null; droneMode = hl ? !!hl.drone : false; pick = hl ? hl.pick || null : null; droneTgt = hl ? (hl.droneTgt ?? null) : null; planning = hl ? !!hl.planning : false;
      if (first) {
        buildFor(st);
        for (const k in shown) delete shown[k];
        for (const c of st.cars) shown[c.id] = { x: restX(c), z: Z(c.row), ang: c.state === 'wreck' ? 0.5 : 0, wreck: c.state === 'wreck', gone: c.state === 'gone', alpha: c.state === 'gone' ? 0 : 1, flip: 0, lean: 0, y: 0 };
        stormShown = st.storm; lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; parts.length = 0; seqShow = null; seqOn = false; lastReveal = null;
        cam.ty.tz = cam.tz = focusZ(); cam.user = 0; return;
      }
      if (same) return;
      const fresh = (st.fxq || []).filter(f => f.seq > lastSeq);
      if (st.fx && st.fx.seq > lastSeq && !fresh.length) fresh.push(st.fx);
      for (const f of fresh) enqueue(f);
      if (st.fx) lastSeq = Math.max(lastSeq, st.fx.seq || 0);
      queue.push({ dur: 0.35, kind: 'settle', start: reconcileStart, tick: reconcileTick, end: () => {} });
    }
    const busy = () => !!cur || queue.length > 0;
    let rec = null;
    function reconcileStart() {
      rec = [];
      for (const c of state.cars) {
        const s = shown[c.id] || (shown[c.id] = { x: restX(c), z: Z(c.row), ang: 0, alpha: 1, flip: 0, lean: 0, y: 0 });
        rec.push({ s, x0: s.x, z0: s.z, x1: restX(c), z1: Z(c.row), a0: s.alpha, a1: c.state === 'gone' ? 0 : 1, w: c.state === 'wreck', g0: s.ang, g1: c.state === 'wreck' ? (s.wreck ? s.ang : 0.5) : 0 });
      }
      rec.storm0 = stormShown; rec.storm1 = state.storm;
    }
    function reconcileTick(k) {
      const e = ease(k);
      for (const r of rec) { r.s.x = r.x0 + (r.x1 - r.x0) * e; r.s.z = r.z0 + (r.z1 - r.z0) * e; r.s.alpha = r.a0 + (r.a1 - r.a0) * e; r.s.ang = r.g0 + (r.g1 - r.g0) * e; r.s.lean *= 0.85; if (k >= 1) { r.s.wreck = r.w; r.s.gone = r.a1 === 0; } }
      stormShown = rec.storm0 + (rec.storm1 - rec.storm0) * e;
    }
    function enqueue(f) {
      const S = id => shown[id] || (shown[id] = { x: 0, z: 0, ang: 0, alpha: 1, flip: 0, lean: 0, y: 0 });
      // Step by step (the default): each driver's pick is shown in turn (their dice, then the rig and where it goes),
      // then the rigs drive one at a time in the order the turn resolves. Every screen builds the same steps from the
      // same fx, so online players all see the same sequence. "Fast bots" (or reduced motion) keeps the quick version.
      const stepwise = !reduced && !!(hooks.stepwise && hooks.stepwise());
      if (f.kind === 'reveal') {
        lastReveal = f;
        if (!stepwise) { queue.push({ dur: reduced ? 0.6 : 1.7, kind: 'reveal', start: () => { hooks.reveal && hooks.reveal(f); }, tick: () => {}, end: () => {} }); return; }
        const n = f.picks.length;
        f.picks.forEach((p, i) => {
          const q = hooks.isMine && hooks.isMine(p.pid) ? 0.6 : 1; // your own pick goes by quicker: you already know it
          const info = stage => ({ stage, pick: p, i, n });
          if (p.kind === 'pass') { queue.push({ dur: 0.7 * q, kind: 'seqPass', seq: true, start: () => { seqShow = null; hooks.seq && hooks.seq(info('pass')); }, tick: () => {}, end: () => {} }); return; }
          queue.push({ dur: 0.8 * q, kind: 'seqDice', seq: true, start: () => { followMany([p.car]); seqShow = { pid: p.pid, car: p.car, stage: 'dice' }; hooks.seq && hooks.seq(info('dice')); hooks.sound && hooks.sound('dice'); }, tick: () => {}, end: () => {} });
          queue.push({ dur: 1.0 * q, kind: 'seqPick', seq: true, start: () => { const s = S(p.car); followAt(p.kind === 'move' && p.row != null ? (s.z + Z(p.row)) / 2 : s.z); seqShow = { pid: p.pid, car: p.car, stage: 'pick', row: p.row, col: p.col, path: p.path, drone: p.drone, repair: p.kind === 'repair' }; hooks.seq && hooks.seq(info('pick')); hooks.sound && hooks.sound('step'); }, tick: () => {}, end: () => { seqShow = null; } });
        });
        return;
      }
      if (f.kind === 'moves') {
        const mkRun = m => { const s = S(m.car); const pts = [[s.x, s.z]].concat(m.path.map(([r, c]) => [X(c), Z(r)])); return { m, s, pts, ok: (m.events || []).filter(e => e.kind === 'crash' && e.ok).map(e => Object.assign({}, e)), bad: (m.events || []).find(e => e.kind === 'crash' && !e.ok), dust: 0 }; };
        const runTick = (r, k) => {
          const segs = r.pts.length - 1; if (!segs) return;
          const p = ease(k) * segs, i = Math.min(segs - 1, Math.floor(p)), u = p - i;
          const [x0, z0] = r.pts[i], [x1, z1] = r.pts[i + 1];
          r.s.x = x0 + (x1 - x0) * u; r.s.z = z0 + (z1 - z0) * u;
          const target = Math.atan2(x1 - x0, -(z1 - z0)), prev = r.s.ang; r.s.ang += (target - r.s.ang) * 0.22; r.s.lean = clamp((r.s.ang - prev) * 6, -0.25, 0.25); r.s.y = Math.abs(Math.sin(k * segs * Math.PI * 2)) * 0.02;
          if (t - r.dust > 0.035) { r.dust = t; dust(r.s.x - Math.sin(r.s.ang) * 0.4, r.s.z + Math.cos(r.s.ang) * 0.4, r.m.bonus ? 2 : 1); }
          for (const e of r.ok) if (!e.done && Math.abs(r.s.z - Z(e.at[0])) < 0.2 && Math.abs(r.s.x - X(e.at[1])) < 0.35) { e.done = true; sparks(r.s.x, 0.3, r.s.z, 22); cam.shake = 6; hooks.sound && hooks.sound('crunch'); hooks.toast && hooks.toast(`Crash roll ${e.roll}: smashed through!`); }
        };
        if (stepwise) {
          // one rig at a time; its starting point is read when its own step starts
          const rv = lastReveal && lastReveal.turn === f.turn ? lastReveal : null;
          f.list.forEach((m, i) => {
            const pick = rv ? rv.picks.find(p => p.pid === m.pid) : null; let r = null;
            const segs = Math.max(1, m.path.length);
            queue.push({ dur: clamp(segs * 0.16, 0.8, 1.4), kind: 'seqDrive', seq: true,
              start: () => { r = mkRun(m); followMany([m.car]); const end = m.path[m.path.length - 1] || null; seqShow = end ? { pid: m.pid, car: m.car, stage: 'drive', row: (pick && pick.row != null ? pick.row : end[0]), col: (pick && pick.col != null ? pick.col : end[1]) } : null; hooks.seq && hooks.seq({ stage: 'drive', pick, move: m, i, n: f.list.length }); hooks.sound && hooks.sound(m.bonus ? 'boost' : 'drive'); },
              tick: k => runTick(r, k), end: () => { r.s.ang *= 0.4; r.s.lean = 0; r.s.y = 0; seqShow = null; } });
            if ((m.events || []).some(e => e.kind === 'crash' && !e.ok)) queue.push(spinOut(m.car, `Crash roll ${m.events.find(e => e.kind === 'crash' && !e.ok).roll}: wrecked!`));
          });
          return;
        }
        const runs = f.list.map(mkRun);
        const most = Math.max(1, ...runs.map(r => r.pts.length - 1));
        const dur = reduced ? 0.3 : Math.max(0.8, most * 0.2);
        queue.push({ dur, kind: 'moves', start: () => { hooks.sound && hooks.sound(f.list.some(m => m.bonus) ? 'boost' : 'drive'); followMany(f.list.map(m => m.car)); },
          tick: k => { for (const r of runs) runTick(r, k); },
          end: () => { for (const r of runs) { r.s.ang *= 0.4; r.s.lean = 0; r.s.y = 0; } } });
        for (const r of runs) if (r.bad) queue.push(spinOut(r.m.car, `Crash roll ${r.bad.roll}: wrecked!`));
        return;
      }
      if (f.kind === 'ram') {
        const all = f.rolls.map(x => S(x.car)), mx = all.reduce((a, s) => a + s.x, 0) / all.length, mz = all.reduce((a, s) => a + s.z, 0) / all.length;
        queue.push({ dur: 0.6, kind: 'ram', start: () => { followAt(mz); hooks.ram && hooks.ram(f); hooks.sound && hooks.sound('slam'); cam.shake = 14; sparks(mx, 0.3, mz, 46); flashAt(mx, 0.3, mz, 0.9); },
          tick: k => { const o = Math.sin(k * Math.PI) * 0.2; all.forEach((s, i) => { const dx = (i % 2 ? 1 : -1) * o; s.x += dx - (s._o || 0); s._o = dx; s.lean = (i % 2 ? -1 : 1) * Math.sin(k * Math.PI) * 0.3; }); },
          end: () => { all.forEach(s => { s.x -= s._o || 0; s._o = 0; s.lean = 0; }); } });
        if (f.wrecked.length) f.wrecked.forEach(id => queue.push(spinOut(id, null))); else queue.push({ dur: 0.25, start: () => {}, tick: () => {}, end: () => {} });
        return;
      }
      if (f.kind === 'shoot') {
        const a = S(f.car), b = S(f.target);
        queue.push({ dur: 0.45, kind: 'shoot', start: () => { followAt(a.z); hooks.sound && hooks.sound('shot'); flashAt(a.x, 0.45, a.z - 0.35, 0.6); }, tick: k => { tracer = { a: [a.x, 0.42, a.z - 0.3], b: [b.x, 0.3, b.z], k }; }, end: () => { tracer = null; if (f.hit) { sparks(b.x, 0.3, b.z, 34); fire(b.x, b.z); flashAt(b.x, 0.3, b.z, 1); } else puff(b.x + 0.4, b.z - 0.1); } });
        if (f.hit) queue.push(spinOut(f.target, `Hit! (rolled ${f.roll})`)); else queue.push(note(`Missed (rolled ${f.roll})`));
        return;
      }
      if (f.kind === 'drone') {
        const b = S(f.target);
        queue.push({ dur: 1.1, kind: 'drone', start: () => { followAt(b.z); drone.on = true; drone.zap = false; hooks.sound && hooks.sound('drone'); },
          tick: k => { const e = easeOut(Math.min(1, k * 1.4)); drone.x = b.x + (1 - e) * 3; drone.y = 1.3 + (1 - e) * 5; drone.z = b.z - 0.4 - (1 - e) * 6; if (k > 0.75 && !drone.zap) { drone.zap = true; beam = { a: [drone.x, drone.y - 0.1, drone.z], b: [b.x, 0.3, b.z] }; } if (beam) beam.a = [drone.x, drone.y - 0.1, drone.z]; },
          end: () => { beam = null; drone.zap = false; if (f.hit) { sparks(b.x, 0.3, b.z, 50); cam.shake = 6; b.dizzy = 1.6; flashAt(b.x, 0.3, b.z, 0.8); } else puff(b.x - 0.4, b.z); } });
        queue.push(note(f.hit ? `Drone rolled ${f.roll}: stunned! It loses ${f.next ? 'its drive next round' : 'its drive this round'}.` : `Drone rolled ${f.roll}: missed`));
        queue.push({ dur: 0.7, start: () => {}, tick: () => { drone.y += 0.12; drone.x += 0.05; drone.z -= 0.04; }, end: () => { drone.on = false; } });
        return;
      }
      if (f.kind === 'repair') {
        const s = S(f.car);
        queue.push({ dur: 0.9, kind: 'repair', start: () => { followAt(s.z); hooks.sound && hooks.sound('wrench'); }, tick: k => { s.flip = 1 - easeOut(k); s.y = Math.sin(k * Math.PI) * 0.25; if (Math.random() < 0.4) sparks(s.x, 0.25, s.z, 2); }, end: () => { s.wreck = false; s.flip = 0; s.y = 0; s.ang = 0; } });
        return;
      }
      if (f.kind === 'storm') {
        const from = stormShown;
        queue.push({ dur: 1.0, kind: 'storm', start: () => { boltNow(); followAt(Z(f.to) - 2); }, tick: k => { stormShown = from + (f.to - from) * ease(k); for (const id of f.eaten) { const s = S(id); if (s.z > Z(stormShown) - 0.6) { s.alpha = Math.max(0, s.alpha - 0.04); s.ang += 0.2; s.y = -(1 - s.alpha) * 0.3; } } }, end: () => { for (const id of f.eaten) { S(id).alpha = 0; S(id).gone = true; } } });
        return;
      }
      if (f.kind === 'win') queue.push({ dur: 0.6, kind: 'win', start: () => { fireworks = 4.5; followAt(GATE_Z - 2); }, tick: () => {}, end: () => { hooks.win && hooks.win(f); } });
    }
    function spinOut(id, msg) {
      const s = shown[id];
      return { dur: 0.85, kind: 'wreck', start: () => { hooks.sound && hooks.sound('wreck'); if (msg && hooks.toast) hooks.toast(msg); cam.shake = Math.max(cam.shake, 8); fire(s.x, s.z); flashAt(s.x, 0.3, s.z, 0.7); },
        tick: k => { const e = easeOut(k); s.ang = (s._a0 == null ? (s._a0 = s.ang) : s._a0) + e * Math.PI * 1.6; s.flip = e; s.y = Math.sin(k * Math.PI) * 0.18; if (Math.random() < 0.5) smoke(s.x, s.z); },
        end: () => { s.wreck = true; s.flip = 0; s._a0 = null; s.ang = 0.5; s.y = 0; } };
    }
    const note = msg => ({ dur: 0.35, start: () => hooks.toast && hooks.toast(msg), tick: () => {}, end: () => {} });

    // ---------- particles (3D points drawn as soft sprites on the overlay) ----------
    const sprite = (r, g, b, soft) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; };
    const SPR = { dust: sprite(222, 178, 120, 0.35), smoke: sprite(60, 52, 56, 0.4), fire: sprite(255, 150, 50, 0.3), spark: sprite(255, 236, 160, 0.2), flash: sprite(255, 226, 150, 0.25), cloud: sprite(58, 56, 104, 0.5) };
    function P(x, y, z, vx, vy, vz, life, kind, r, add, grow) { parts.push({ x, y, z, vx, vy, vz, life: 0, max: life, kind, r, add, grow: grow == null ? 1.5 : grow }); }
    function dust(x, z, n) { for (let i = 0; i < n * 2; i++) P(x + (Math.random() - 0.5) * 0.3, 0.06, z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.3, 0.3 + Math.random() * 0.4, 0.8 + Math.random() * 0.6, 'dust', 0.09 + Math.random() * 0.08, false, 2.4); }
    function sparks(x, y, z, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 3.5; P(x, y, z, Math.cos(a) * v, 1 + Math.random() * 2.5, Math.sin(a) * v, 0.3 + Math.random() * 0.4, 'spark', 0.035 + Math.random() * 0.03, true, 0); } }
    function smoke(x, z) { P(x + (Math.random() - 0.5) * 0.25, 0.3, z + (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.2, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.2, 1.4 + Math.random(), 'smoke', 0.12 + Math.random() * 0.1, false, 2.6); }
    function fire(x, z) { for (let i = 0; i < 26; i++) P(x + (Math.random() - 0.5) * 0.25, 0.2, z + (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.4, 'fire', 0.08 + Math.random() * 0.08, true, 0.8); }
    function puff(x, z) { for (let i = 0; i < 12; i++) P(x, 0.25, z, (Math.random() - 0.5) * 1, (Math.random()) * 0.6, (Math.random() - 0.5) * 1, 0.6, 'dust', 0.1, false, 2); }
    function flashAt(x, y, z, s) { P(x, y, z, 0, 0, 0, 0.18, 'flash', 0.5 * s, true, 0.6); }

    const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    const dragging = () => !!(pinch || (down && down.moved));
    // ---------- follow the action ----------
    let followIds = null, followZ = null;
    function followMany(ids) { followIds = ids; followZ = null; }
    function followAt(z) { followIds = null; followZ = z; }
    function focusZ() {
      if (!state) return 0;
      const ahead = (phone() ? 2.2 : 1.2) + (cam.pitch < 0.6 ? 1.5 : 0);
      if (followZ != null) return followZ - ahead * 0.5;
      if (followIds && followIds.length) { const zs = followIds.filter(id => shown[id]).map(id => shown[id].z); if (zs.length) { const lo = Math.min(...zs), hi = Math.max(...zs); return (lo + hi) / 2 - ahead * 0.5; } }
      // planning: the picked rig near the bottom, every place it can go ahead of it
      if (planning && sel != null && shown[sel]) { const z0 = shown[sel].z, zs = (marks || []).map(m => Z(m.row)), far = zs.length ? Math.min(...zs) : z0 - 3; return z0 - Math.min(phone() ? 2.8 : 2.2, (z0 - far) * 0.5 + 0.5); }
      const mine = state.cars.filter(c => c.pid === me && c.state !== 'gone' && (!planning || (c.state === 'run' && !c.moved)));
      const zs = mine.length ? mine.map(c => Z(c.row)) : [Z(RR.leaderRow(state))];
      return (Math.min(...zs) + Math.max(...zs)) / 2 - ahead;
    }
    function focusX() { const off = phone() ? 0.32 : 0; if (followIds || followZ != null) return off; if (planning && sel != null && shown[sel]) return off + clamp(shown[sel].x * 0.3, -1, 1); return off; }

    // ---------- frame ----------
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; t += dt;
      if (!cur && queue.length) { cur = queue.shift(); curT = 0; if (seqOn && !cur.seq) { seqOn = false; seqShow = null; hooks.seq && hooks.seq(null); } if (cur.seq) seqOn = true; cur.start(); }
      if (cur) { curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { cur.end(); cur = null; if (!queue.length) { followIds = null; followZ = null; if (seqOn) { seqOn = false; seqShow = null; hooks.seq && hooks.seq(null); } if (!dragging()) cam.user = 0; hooks.idle && hooks.idle(); } } }
      cam.ty.dist = cam.base * cam.mul;
      updateCam(dt);
      flash = Math.max(0, flash - dt * 3);
      if (state) { render3D(); render2D(dt); }
      root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    let drawnCars = [];
    function carMatrix(s, c) {
      const shared = slotOf(c) !== 0 ? 0.92 : 1.12, fl = s.flip || 0;
      return M.mul(M.T(s.x, s.y || 0, s.z), M.mul(M.Ry(-s.ang), M.mul(M.Rz((s.lean || 0) + (s.wreck ? 0.18 : 0) + fl * 0.6), M.S(shared))));
    }
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pp of [PO, PT]) { curP = null; use(Pp); }
      // terrain
      use(PT); gl.bindBuffer(gl.ARRAY_BUFFER, scene.tv); const TA = PT.A;
      gl.vertexAttribPointer(TA.p, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(TA.n, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(TA.c, 3, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(TA.m, 3, gl.FLOAT, false, 48, 36);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, scene.ti); gl.drawElements(gl.TRIANGLES, scene.tn, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -3); draw(scene.decal, null, null, { grain: 1 }); gl.disable(gl.POLYGON_OFFSET_FILL);
      draw(scene.deco);
      // rigs
      drawnCars = [];
      const list = state.cars.filter(c => shown[c.id] && shown[c.id].alpha > 0.01);
      for (const c of list) {
        const s = shown[c.id], p = state.players[c.pid], wr = s.wreck || (s.flip || 0) > 0.6;
        const m = carMatrix(s, c), mm = model('rig' + c.size + p.pet, () => rigModel(c.size, RR.TEAMS[p.pet].color));
        const tint = wr ? [0.36, 0.3, 0.27, s.alpha] : c.stun && c.state === 'run' && state.phase === 'plan' ? [0.78, 0.74, 0.95, s.alpha] : [1, 1, 1, s.alpha];
        if (s.alpha < 0.99) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
        draw(mm, m, tint);
        gl.disable(gl.BLEND);
        drawnCars.push({ c, s, m, mm });
      }
      if (drone.on) draw(model('drone', droneModel), M.mul(M.T(drone.x, drone.y, drone.z), M.mul(M.Ry(t * 0.6), M.Rz(Math.sin(t * 3) * 0.06))));
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      // the space grid, faintly
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
      draw(scene.grid, null, [1, 1, 1, 0.2], { unlit: true });
      // storm warning: hazard stripes on the rows it reaches in the next 1, 2 and 3 rounds
      if (state.phase === 'plan' && !busy()) {
        const fc = RR.stormForecast(state, 3); let prev = state.storm; const BAND = [[1, 0.27, 0.2, 0.42], [1, 0.58, 0.16, 0.3], [1, 0.84, 0.31, 0.22]];
        fc.edges.forEach((edge, k) => { if (edge <= prev) return; const za = Z(prev) - 0.5, zb = Z(edge) - 0.5, pulse = k === 0 ? 0.8 + 0.2 * Math.sin(t * 4) : 1; const b = BAND[k]; draw(model('quad', quadModel), M.mul(M.T(0, 0.02, (za + zb) / 2), M.S(7, 1, za - zb)), [b[0], b[1], b[2], b[3] * pulse], { unlit: true, stripe: true }); prev = edge; });
      }
      // shadows for the rigs (one darkening per pixel, through the stencil)
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.polygonOffset(-1, -2);
      for (const d of drawnCars) draw(d.mm, M.mul(SHADOW(0.012), d.m), [0.12, 0.06, 0.03, 0.38 * d.s.alpha], { unlit: true });
      if (drone.on) draw(model('drone', droneModel), M.mul(SHADOW(0.012), M.T(drone.x, drone.y, drone.z)), [0.12, 0.06, 0.03, 0.3], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      // rings: my rigs that can still drive, the selected rig, the drone target
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const d of drawnCars) {
        const c = d.c, s = d.s; if (busy()) break;
        const mineReady = c.pid === me && planning && c.state === 'run' && !c.moved;
        if (sel === c.id) draw(model('ringS', () => ringModel(0.5, 0.62)), M.mul(M.T(s.x, 0.03, s.z), M.mul(M.Ry(t * 0.8), M.S(1 + pulse * 0.05))), [1, 0.55, 0.2, 0.95], { unlit: true });
        else if (mineReady) draw(model('ringD', () => ringModel(0.46, 0.53, true)), M.mul(M.T(s.x, 0.03, s.z), M.Ry(-t * 0.5)), [0.96, 0.92, 0.82, 0.7], { unlit: true });
        if (droneTgt === c.id || (droneMode && c.pid !== me && c.state === 'run')) draw(model('ringD2', () => ringModel(0.55, 0.64, true)), M.mul(M.T(s.x, 0.035, s.z), M.mul(M.Ry(t * 1.5), M.S(droneTgt === c.id ? 1 : 0.95 + pulse * 0.08))), [1, 0.3, 0.24, droneTgt === c.id ? 0.95 : 0.6 + pulse * 0.35], { unlit: true });
      }
      // where the picked rig can go: bold rings drawn over everything
      gl.disable(gl.POLYGON_OFFSET_FILL);
      if (marks && !busy()) {
        gl.disable(gl.DEPTH_TEST);
        for (const m of marks) { const col = m.ram ? [1, 0.3, 0.24] : m.crashes ? [1, 0.6, 0.24] : m.bonus ? [0.18, 0.72, 0.67] : [0.95, 0.9, 0.8], P0 = [X(m.col), 0.03, Z(m.row)], p = 0.5 + 0.5 * Math.sin(t * 5 + m.row);
          draw(model('blob', blobModel), M.mul(M.T(P0[0], P0[1], P0[2]), M.S(0.4)), col.concat(0.16 + 0.08 * p), { unlit: true });
          draw(model('ringM', () => ringModel(0.36, 0.44, true)), M.mul(M.T(P0[0], P0[1], P0[2]), M.mul(M.Ry(t * 0.7 + m.col), M.S(1 + p * 0.06))), col.concat(0.95), { unlit: true }); }
        gl.enable(gl.DEPTH_TEST);
      }
      // the step-by-step reveal: a ring round the rig being shown, and where it's going, in its driver's colour
      if (seqShow && state.players[seqShow.pid] && shown[seqShow.car]) {
        const col = hexRGB(RR.TEAMS[state.players[seqShow.pid].pet].color), s = shown[seqShow.car], q = 0.5 + 0.5 * Math.sin(t * 6);
        gl.disable(gl.DEPTH_TEST);
        if (seqShow.stage !== 'drive') draw(model('ringS', () => ringModel(0.5, 0.62)), M.mul(M.T(s.x, 0.03, s.z), M.mul(M.Ry(t * 0.8), M.S(1.05 + q * 0.08))), col.concat(0.95), { unlit: true });
        if (seqShow.row != null) { const P0 = [X(seqShow.col), 0.03, Z(seqShow.row)]; draw(model('blob', blobModel), M.mul(M.T(P0[0], P0[1], P0[2]), M.S(0.44)), col.concat(0.35), { unlit: true }); draw(model('ringP', () => ringModel(0.42, 0.5)), M.mul(M.T(P0[0], P0[1], P0[2]), M.S(1 + q * 0.08)), col.concat(1), { unlit: true }); }
        if (seqShow.drone != null && shown[seqShow.drone]) { const d = shown[seqShow.drone]; draw(model('ringD2', () => ringModel(0.55, 0.64, true)), M.mul(M.T(d.x, 0.035, d.z), M.mul(M.Ry(t * 1.5), M.S(1 + q * 0.06))), [1, 0.3, 0.24, 0.95], { unlit: true }); }
        gl.enable(gl.DEPTH_TEST);
      }
      if (pick && !busy()) { const P0 = [X(pick.col), 0.03, Z(pick.row)], q = 0.5 + 0.5 * Math.sin(t * 5); gl.disable(gl.DEPTH_TEST); draw(model('blob', blobModel), M.mul(M.T(P0[0], P0[1], P0[2]), M.S(0.42 + q * 0.03)), [0.91, 0.45, 0.16, 0.4], { unlit: true }); draw(model('ringP', () => ringModel(0.42, 0.5)), M.mul(M.T(P0[0], P0[1], P0[2]), M.S(1 + q * 0.06)), [0.91, 0.45, 0.16, 1], { unlit: true }); gl.enable(gl.DEPTH_TEST); }
      // the storm wall: churning clouds along the front, lit from above, drowned in their own dark
      const zf = Z(stormShown) - 0.5;
      for (let i = 0; i < 40; i++) {
        const row = i % 2, x = -15 + (i >> 1) * 1.55 + row * 0.75 + Math.sin(t * 0.4 + i) * 0.3, ph = t * 0.55 + i * 1.7, z = zf + 0.7 + row * 1.3 + Math.sin(ph) * 0.3, r = 0.95 + (i % 4) * 0.2 + Math.sin(ph * 1.3) * 0.1;
        const hgt = 0.15 + (i % 5) * 0.08 + row * 0.25 + (Math.abs(x) > 5.5 ? Math.max(0, heightAt(x, z)) * 0.9 : 0);
        draw(model('cloud', cloudModel), M.mul(M.T(x, hgt, z), M.mul(M.Ry(ph * 0.2), M.S(r, r * (0.8 + 0.2 * Math.sin(ph)), r))), [0.3, 0.29, 0.46, row ? 0.95 : 0.8], { vapour: true });
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // ---------- the 2D layer: badges, paths, labels, effects ----------
    const petCache = {};
    function petFace(pet, px) { const k = pet + px; if (petCache[k]) return petCache[k]; const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.translate(px / 2, px / 2 + px * 0.05); A.drawPet(c, pet, 0, 0, px * 0.36, RR.TEAMS[pet].color, {}); return (petCache[k] = cv); }
    let hits = [], warnLabels = [];
    const rrect = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
    function render2D(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits = [];
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.38, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(40,18,8,0)'); vignette.addColorStop(1, 'rgba(40,18,8,0.34)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const idle = !busy();
      // the picked route
      if (pick && idle && shown[pick.car]) {
        const s = shown[pick.car], pts = [[s.x, 0.06, s.z]].concat((pick.path || []).map(([r, c]) => [X(c), 0.06, Z(r)])).map(project).filter(Boolean);
        if (pts.length > 1) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.strokeStyle = 'rgba(40,16,4,.5)'; ctx.lineWidth = 8; ctx.stroke(); ctx.setLineDash([2, 12]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = '#ff9a4a'; ctx.lineWidth = 5; ctx.stroke(); ctx.setLineDash([]); }
        const gp = project([X(pick.col), 0.5, Z(pick.row)]); if (gp) { ctx.font = '400 13px Bungee, Impact, sans-serif'; const w = 38; rrect(gp[0] - w / 2, gp[1] - 12, w, 24, 6); ctx.fillStyle = '#e8742a'; ctx.fill(); ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText('GO', gp[0], gp[1] + 1); }
      }
      // the step-by-step reveal: the route the shown rig will take, dashed in its driver's colour
      if (seqShow && seqShow.stage === 'pick' && seqShow.path && shown[seqShow.car] && state.players[seqShow.pid]) {
        const s = shown[seqShow.car], col = RR.TEAMS[state.players[seqShow.pid].pet].color, pts = [[s.x, 0.06, s.z]].concat(seqShow.path.map(([r, c]) => [X(c), 0.06, Z(r)])).map(project).filter(Boolean);
        if (pts.length > 1) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.strokeStyle = 'rgba(40,16,4,.55)'; ctx.lineWidth = 8; ctx.stroke(); ctx.setLineDash([2, 12]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke(); ctx.setLineDash([]); }
        if (seqShow.drone != null && shown[seqShow.drone]) { const d = shown[seqShow.drone], gp = project([d.x, 0.9, d.z]); if (gp) { ctx.font = '22px sans-serif'; ctx.fillText('🛸', gp[0], gp[1] - 14); } }
      }
      // what each destination means: ram odds, a crash roll, the road bonus
      if (marks && idle) for (const m of marks) {
        const p = project([X(m.col), 0.03, Z(m.row)]); if (!p) continue;
        hits.push({ kind: 'mark', data: m, x: p[0], y: p[1], r: Math.max(20, p[2] * 0.45) });
        const lab = m.ram ? Math.round(m.ram * 100) + '%' : m.crashes ? '!' : m.bonus ? '⚡' : ''; if (!lab) continue;
        const col = m.ram ? '#ff4d3d' : m.crashes ? '#ff9a3c' : '#2fb8ac'; ctx.font = '800 14px "Barlow Semi Condensed", sans-serif'; const w = Math.max(22, ctx.measureText(lab).width + 12), y = p[1] - Math.max(14, p[2] * 0.42);
        rrect(p[0] - w / 2, y - 10, w, 20, 10); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(lab, p[0], y + 1);
      }
      // rig badges: the driver's face and the rig's size; ✓ drove, 💫 stunned, ⚡n storm rounds left
      const fc = state.phase === 'plan' && idle ? RR.stormForecast(state, 3) : null;
      const order = drawnCars.slice().sort((a, b) => b.s.z - a.s.z);
      for (const d of order) {
        const c = d.c, s = d.s, P0 = [s.x, 0.25, s.z], foot = project(P0); if (!foot) continue;
        hits.push({ kind: 'car', data: c, x: foot[0], y: foot[1], r: Math.max(22, foot[2] * 0.5), d: foot[3] });
        const top = project([s.x, (c.size === 6 ? 0.72 : c.size === 5 ? 0.6 : 0.6) + 0.18, s.z]); if (!top) continue;
        const col = RR.TEAMS[state.players[c.pid].pet].color, sc = clamp(foot[2] / 60, 0.62, 1.05), small = foot[2] < 26;
        ctx.globalAlpha = s.alpha * (s.wreck ? 0.72 : 1);
        if (small) { ctx.beginPath(); ctx.arc(top[0], top[1], 6, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; continue; }
        const r = 12 * sc, x = top[0], y = top[1] - r;
        hits.push({ kind: 'car', data: c, x, y, r: r + 6, d: foot[3] - 0.01 });
        ctx.strokeStyle = 'rgba(30,20,10,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.lineTo(x, top[1] + 2); ctx.stroke();
        const w = r * 2 + 14 * sc; rrect(x - r, y - r, w, r * 2, r); ctx.fillStyle = s.wreck ? '#4a4244' : '#2e2a2b'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = sel === c.id && planning ? '#ff9a4a' : col; ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 2, 0, TAU); ctx.clip(); ctx.fillStyle = '#1e1a1b'; ctx.fill(); ctx.drawImage(petFace(state.players[c.pid].pet, 64), x - r + 1, y - r + 2, (r - 1) * 2, (r - 1) * 2); ctx.restore();
        ctx.fillStyle = '#f2e6cf'; ctx.font = `400 ${Math.round(13 * sc)}px Bungee, Impact, sans-serif`; ctx.fillText(c.size, x + r + 6 * sc, y + 1);
        if (s.wreck && c.state === 'wreck') { ctx.font = `${Math.round(12 * sc)}px sans-serif`; ctx.fillText('💥', x - r - 4, y - r + 2); if (Math.random() < 0.06) smoke(s.x, s.z); }
        if (idle && c.moved && c.state === 'run' && state.phase === 'plan') { const bx = x + r + 12 * sc, by = y - r + 1; ctx.beginPath(); ctx.arc(bx, by, 8 * sc, 0, TAU); ctx.fillStyle = c.stun ? '#5a3ca0' : '#3a5a44'; ctx.fill(); ctx.strokeStyle = '#f2e6cf'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(10 * sc)}px sans-serif`; ctx.fillText(c.stun ? '💫' : '✓', bx, by + 1); }
        if (fc && c.state !== 'gone') { const k = fc.roundsLeft(c.row); if (k && (k < 3 || foot[2] > 52)) { const q = k === 1 ? 0.75 + 0.25 * Math.sin(t * 6) : 1, bx = x + 5 * sc, by = y - r - 9 * sc; ctx.globalAlpha = s.alpha * q; rrect(bx - 15 * sc, by - 9 * sc, 30 * sc, 18 * sc, 7 * sc); ctx.fillStyle = k === 1 ? '#d9362b' : k === 2 ? '#e8742a' : '#c9a227'; ctx.fill(); ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `400 ${Math.round(11 * sc)}px Bungee, Impact, sans-serif`; ctx.fillText('⚡' + k, bx, by + 1); ctx.globalAlpha = 1; } }
        if (droneTgt === c.id && idle) { ctx.font = '20px sans-serif'; ctx.fillText('🛸', x, y - r - 14); }
        // stunned: stars circling the rig
        if ((c.stun && c.state === 'run' && state.phase === 'plan') || s.dizzy > 0) { if (s.dizzy > 0) s.dizzy -= dt; ctx.font = `${Math.round(13 * sc)}px sans-serif`; for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1, q = project([s.x + Math.cos(a) * 0.32, 0.62, s.z + Math.sin(a) * 0.32]); if (q) ctx.fillText('⭐', q[0], q[1]); } }
        ctx.globalAlpha = 1;
      }
      // shots and the drone's beam
      if (tracer) { const e = Math.min(1, tracer.k * 1.3), a = tracer.a, b = tracer.b, L = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; const p0 = project(L(Math.max(0, e - 0.35))), p1 = project(L(e)); if (p0 && p1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 4; ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.restore(); } }
      if (beam) { const p0 = project(beam.a), p1 = project(beam.b); if (p0 && p1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,90,80,0.95)'; ctx.lineWidth = 4 + Math.random() * 3; ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.restore(); } }
      // particles
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i]; q.life += dt; if (q.life > q.max) { parts.splice(i, 1); continue; }
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.kind === 'spark') { q.vy -= 6 * dt; if (q.y < 0.02) { q.y = 0.02; q.vy *= -0.4; } } q.vx *= 0.97; q.vz *= 0.97;
        const p = project([q.x, q.y, q.z]); if (!p) continue;
        const a = 1 - q.life / q.max, r = Math.max(1.5, q.r * p[2] * (1 + (q.life / q.max) * q.grow));
        ctx.globalAlpha = q.add ? a : Math.min(1, (q.life / q.max) * 8) * a * (q.kind === 'smoke' ? 0.7 : 0.55);
        if (q.add) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(SPR[q.kind], p[0] - r, p[1] - r, r * 2, r * 2);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // rain in the storm, and lightning
      const zf = Z(stormShown) - 0.5;
      ctx.strokeStyle = 'rgba(200,210,255,0.32)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < 140; i++) { const x = -9 + ((i * 7.31) % 18), z = zf + 0.2 + ((i * 3.77) % 9), y = 3 - ((t * 7 + i * 0.37) % 3); const a = project([x, y, z]), b = project([x - 0.05, y - 0.35, z + 0.02]); if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } }
      ctx.stroke();
      nextBolt -= dt; if (nextBolt < 0) { nextBolt = 2.5 + Math.random() * 4; if (!reduced) boltNow(); }
      if (bolt) { bolt.life -= dt; const pts = bolt.pts.map(project); if (pts.every(Boolean)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(230,235,255,${Math.max(0, bolt.life * 4)})`; ctx.lineWidth = 3; ctx.shadowColor = '#bcd0ff'; ctx.shadowBlur = 18; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore(); } if (bolt.life <= 0) bolt = null; }
      // fireworks over Haven when someone makes it
      if (fireworks > 0) { fireworks -= dt; if (Math.random() < 0.12) { const x = (Math.random() - 0.5) * 6, z = GATE_Z - 1 - Math.random() * 3; for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, e = Math.random() * 0.8 + 0.2; P(x, 3 + Math.random(), z, Math.cos(a) * 2.2 * e, Math.sin(a) * 2.2 * e + 0.5, (Math.random() - 0.5) * 1.5, 0.9 + Math.random() * 0.5, 'spark', 0.05, true, 0); } } }
      // mile markers and the Haven sign
      ctx.font = '700 12px "Barlow Semi Condensed", sans-serif';
      for (const sg of SC.signs) { const p = project(sg.p); if (!p || p[2] < 34) continue; ctx.fillStyle = '#f2e6cf'; ctx.font = `700 ${Math.round(clamp(p[2] * 0.2, 9, 15))}px "Barlow Semi Condensed", sans-serif`; ctx.fillText(FIN - sg.row, p[0], p[1] + 1); }
      { const p = project([0, 1.62, GATE_Z + 0.3]); if (p && p[2] > 14) { const fs = Math.round(clamp(p[2] * 0.22, 10, 30)); ctx.font = `400 ${fs}px Bungee, Impact, sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,10,.6)'; ctx.strokeText('HAVEN', p[0], p[1]); ctx.fillStyle = '#fff6dc'; ctx.fillText('HAVEN', p[0], p[1]); } }
      drawWarnLabels();
      drawStrip();
      if (flash > 0) { ctx.fillStyle = `rgba(220,225,255,${flash * 0.35})`; ctx.fillRect(0, 0, vw, vh); }
    }
    function boltNow() { const zf = Z(stormShown) - 0.5, x = (Math.random() - 0.5) * 10, z = zf + 1 + Math.random() * 5; const pts = [[x, 7, z]]; let px = x, py = 7, pz = z; for (let i = 0; i < 9; i++) { px += (Math.random() - 0.5) * 0.9; py -= 0.78; pz += (Math.random() - 0.5) * 0.4; pts.push([px, Math.max(0, py), pz]); } bolt = { pts, life: 0.25 }; flash = 0.9; hooks.sound && hooks.sound('thunder'); }
    // labels for the storm bands, at the left edge of the screen
    function drawWarnLabels() {
      if (!state || state.phase !== 'plan' || busy()) return;
      const fc = RR.stormForecast(state, 3); let prev = state.storm;
      ctx.save(); ctx.font = '400 12px Bungee, Impact, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      fc.edges.forEach((edge, k) => {
        if (edge <= prev) return; const zm = (Z(prev) - 0.5 + Z(edge) - 0.5) / 2; prev = edge;
        const p = project([-3.5, 0, zm]); if (!p) return; const sy = p[1]; if (sy < (phone() ? 290 : 250) || sy > vh - 14) return;
        const text = k === 0 ? (fc.lastInRound ? '⚡ After this turn' : `⚡ In ${fc.turnsLeftInRound} turns`) : `⚡ ${k + 1} rounds`, w = ctx.measureText(text).width + 16, lx = 8;
        ctx.fillStyle = 'rgba(46,42,43,0.9)'; rrect(lx, sy - 12, w, 24, 8); ctx.fill();
        ctx.strokeStyle = ['#ff6a55', '#ff9a3c', '#e8c24a'][k]; ctx.lineWidth = 2; rrect(lx, sy - 12, w, 24, 8); ctx.stroke();
        ctx.fillStyle = ['#ffc2b8', '#ffd9a8', '#fff2c0'][k]; ctx.fillText(text, lx + 8, sy + 1);
      });
      ctx.restore();
    }
    // road map strip on the right edge: where everyone is, and the storm; tap it to look there
    let stripBox = null;
    function drawStrip() {
      const x = vw - 22, y0 = 64, y1 = vh - 20, H = y1 - y0;
      const Y = row => y1 - (Math.max(0, Math.min(FIN, row)) / FIN) * H;
      ctx.save();
      ctx.fillStyle = 'rgba(46,42,43,0.85)'; rrect(x - 7, y0 - 8, 14, H + 16, 7); ctx.fill();
      ctx.fillStyle = 'rgba(59,58,107,0.95)'; ctx.fillRect(x - 5, Y(stormShown), 10, y1 - Y(stormShown));
      ctx.fillStyle = '#2fb8ac'; ctx.fillRect(x - 5, y0 - 4, 10, 4);
      if (state.phase === 'plan') { const e = RR.stormForecast(state, 1).edges[0]; ctx.fillStyle = 'rgba(255,70,50,0.85)'; ctx.fillRect(x - 5, Y(e + 1), 10, Math.max(2, Y(stormShown) - Y(e + 1))); }
      for (const c of state.cars) { const s = shown[c.id]; if (!s || s.alpha < 0.1) continue; ctx.fillStyle = RR.TEAMS[state.players[c.pid].pet].color; ctx.globalAlpha = s.wreck ? 0.45 : 1; ctx.beginPath(); ctx.arc(x, Y(-s.z), 4, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      // what the camera is looking at
      const near = ground(vw / 2, vh - 4), far = ground(vw / 2, Math.max(4, vh * 0.2));
      if (near && far) { const ya = Y(-near[2]), yb = Y(-far[2]); ctx.strokeStyle = 'rgba(242,230,207,0.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 9, Math.min(ya, yb), 18, Math.max(4, Math.abs(ya - yb))); }
      ctx.restore();
      stripBox = { x0: x - 16, x1: x + 16, y0, y1, toRow: sy => (y1 - sy) / H * FIN };
    }

    // ---------- input: tap to pick (ray to the ground), drag to orbit, pinch/wheel to zoom, two fingers to pan ----------
    function hitsAt(sx, sy) {
      const out = [];
      const g = ground(sx, sy); const cell = g ? { row: Math.round(-g[2]), col: Math.round(g[0] + (COLS - 1) / 2) } : null;
      for (const h of hits) {
        const dpx = Math.hypot(h.x - sx, h.y - sy);
        if (h.kind === 'mark' && (dpx < h.r || (cell && cell.row === h.data.row && cell.col === h.data.col))) out.push({ kind: 'mark', data: h.data, x: h.x, y: h.y, r: h.r, dd: dpx });
        else if (h.kind === 'car' && dpx < h.r) out.push({ kind: 'car', data: h.data, x: h.x, y: h.y, r: h.r, dd: dpx });
      }
      if (cell) for (const c of state ? state.cars : []) if (c.state !== 'gone' && c.row === cell.row && c.col === cell.col && !out.some(o => o.kind === 'car' && o.data === c)) out.push({ kind: 'car', data: c, dd: 999 });
      const seen = new Set();
      return out.sort((a, b) => (a.kind === 'mark' ? 0 : 1) - (b.kind === 'mark' ? 0 : 1) || a.dd - b.dd).filter(h => { const k = h.kind + ':' + (h.kind === 'car' ? h.data.id : h.data.row + ',' + h.data.col); if (seen.has(k)) return false; seen.add(k); return true; });
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomBy = f => { cam.mul = clamp(cam.mul / f, 0.4, 2.4); };
    const panBy = (dx, dy) => { cam.user = 6; const s = cam.dist * 0.0022 * (700 / Math.max(400, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw), k = 1 / Math.max(0.45, Math.sin(cam.pitch)); cam.ty.tx = clamp(cam.ty.tx - (dx * c * s + dy * si * s * k), -6, 6); cam.ty.tz = cam.ty.tz + (dx * si * s - dy * c * s * k); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    // a long press looks at a rig (its card) without acting on it
    let lpT = null;
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ok */ } clearTimeout(lpT); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mul: cam.mul, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey };
      if (hooks.look) { const d0 = down; lpT = setTimeout(() => { if (down === d0 && !d0.moved && pts.size === 1) { d0.long = true; hooks.look(hitsAt(d0.x, d0.y), d0.x, d0.y); } }, 550); } });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover([], 0, 0); });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (!down && !pinch && e.pointerType === 'mouse' && hooks.hover) hooks.hover(hitsAt(sx, sy), sx, sy); // hover: a rig's card
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; cam.mul = clamp(pinch.mul * pinch.d / Math.max(10, d), 0.4, 2.4); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (!down) return;
      if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) down.moved = true;
      if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.ty.yaw -= dx * 0.007; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.3, 1.45); } }
      down.lx = sx; down.ly = sy;
    });
    ov.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const d = down; down = null; clearTimeout(lpT); if (!d || d.moved || d.long) return;
      const [sx, sy] = local(e);
      if (stripBox && sx >= stripBox.x0 && sx <= stripBox.x1 && sy >= stripBox.y0 - 6 && sy <= stripBox.y1 + 6) { cam.ty.tz = Z(stripBox.toRow(sy)) - 1; cam.user = 8; return; }
      if (cur && cur.seq) { skip(false); return; } // a tap during the step-by-step reveal skips ahead one step
      hooks.onTap && hooks.onTap(hitsAt(sx, sy));
    });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); if (e.shiftKey) { panBy(0, -e.deltaY * 0.6); return; } zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);

    // skip ahead: this step of the reveal, or (all) the rest of it
    function skip(all) {
      if (cur && cur.seq) curT = cur.dur;
      if (all) for (const q of queue) if (q.seq) q.dur = q.kind === 'seqDrive' ? 0.25 : 0.01;
    }
    // fly the camera to one rig (the "my rigs" strip); it stays there until the next snap back or the next turn
    // fly the camera to a row (the guided tour shows the storm this way)
    function focusRow(row) { cam.user = 30; cam.ty.tz = Z(row) - (phone() ? 1.1 : 0.6); cam.ty.tx = phone() ? 0.32 : 0; }
    function focusCar(id) {
      const s = shown[id]; if (!s) return;
      cam.user = 30; cam.ty.tz = s.z - (phone() ? 1.1 : 0.6) - (cam.pitch < 0.6 ? 0.8 : 0); cam.ty.tx = clamp(s.x * 0.6, -3, 3) + (phone() ? 0.32 : 0);
    }
    return {
      is3D: true, setState, busy, resize, zoom: f => zoomBy(f), skip, focusCar, focusRow,
      get seqActive() { return !!(cur && cur.seq) || queue.some(q => q.seq); },
      forget() { state = null; queue.length = 0; cur = null; seqShow = null; seqOn = false; },
      recenter() { cam.user = 0; cam.ty.tx = 0; cam.ty.yaw = 0; cam.ty.pitch = PITCH[angle]; },
      // 🎯 snap back: the default chase view centred on my rigs (keeps your zoom)
      snap() { followIds = null; followZ = null; cam.user = 0; cam.ty.tx = 0; cam.ty.yaw = 0; angle = 1; cam.ty.pitch = PITCH[1]; },
      ease() { if (!dragging()) cam.user = 0; },
      rotate(d) { cam.ty.yaw += d; },
      get angle() { return angle; }, setAngle(a) { angle = a; cam.ty.pitch = PITCH[a]; },
      debugKind: () => cur && cur.kind, _debug: { cam, project, ground, hitsAt, shown, get scene() { return SC; } },
      get chunks() { return {}; }
    };
  }
  root.RRRender3D = { Renderer, supported, heightAt };
})(typeof window !== 'undefined' ? window : globalThis);
