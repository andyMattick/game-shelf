/* Chasing Jesse James: the board in real 3D (WebGL 1, no libraries), with a flat 2D fallback.
 * A relief model of the Missouri-Kansas border country at sunset on a walnut frame: prairie and farm fields, wooded
 * river bottoms, the Ozark hills in the south-east and the Flint Hills in the west, the Missouri and its tributaries
 * as moving water, rail lines with ties and running trains, stage roads, horse trails, towns as little clusters of
 * buildings (bank, station, store, stables), farms, ranches and camps, a riverboat on the Missouri. Stops are discs
 * ringed in the colours of the travel they offer; their numbers are drawn on a 2D layer that keeps them readable.
 * Riders are miniatures (horse and rider in the lawman's colour; Jesse, only on his own screen, as a dark rider).
 * Moves are replayed from the game's event list (st.fx) as beats: what was picked, where it's going, then the
 * move (gallop, stagecoach, train, riverboat). Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan.
 * API: JJRender.create(canvas, hooks) -> { setState(st, view, ui), busy, skip, freeze, home, rotate, tilt, zoom,
 * flyTo, hitAt, resize, ... }. view = { side: 'j' | 'l' | null, isMine(ev) }. A lawman's view never gets Jesse. */
(function (root) {
  'use strict';
  const JJ = root.JJ, MAP = JJ.MAP, STOP = JJ.STOP, TAU = Math.PI * 2;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = () => root.JJ_TEST_SPEED || 1;
  // ---------- maths ----------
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
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, easeOut = k => 1 - Math.pow(1 - k, 3);
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, mat: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      quad(a, bb, c, dd, col) { b.tri(a, bb, c, col); b.tri(a, c, dd, col); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.12); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade(col, 0.92)); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.96)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.96)); },
      // a house: box walls and a gable roof along x
      house(x, z, w, h, dp, wall, roof, ry) { b.push(M.mul(M.T(x, 0, z), M.Ry(ry || 0))); b.box(0, 0, 0, w, h, dp, wall); const r0 = h, r1 = h + Math.min(w, dp) * 0.45, ov = 0.06 * Math.max(w, dp); const x0 = -w / 2 - ov, x1 = w / 2 + ov, z0 = -dp / 2 - ov, z1 = dp / 2 + ov; b.quad([x0, r0, z1], [x1, r0, z1], [x1, r1, 0], [x0, r1, 0], roof); b.quad([x1, r0, z0], [x0, r0, z0], [x0, r1, 0], [x1, r1, 0], shade(roof, 0.85)); b.tri([-w / 2, h, dp / 2], [-w / 2, h, -dp / 2], [-w / 2, r1, 0], wall); b.tri([w / 2, h, -dp / 2], [w / 2, h, dp / 2], [w / 2, r1, 0], wall); b.pop(); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings) { seg = seg || 8; const R = rings || 5, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } },
      disc(x, y, z, r0, r1, seg, col, from, to) { from = from || 0; to = to || TAU; for (let k = 0; k < seg; k++) { const a0 = from + (to - from) * k / seg, a1 = from + (to - from) * (k + 1) / seg; const p0 = [x + Math.cos(a0) * r1, y, z + Math.sin(a0) * r1], p1 = [x + Math.cos(a1) * r1, y, z + Math.sin(a1) * r1]; if (r0 <= 0) b.tri([x, y, z], p1, p0, col); else b.quad(p0, [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], p1, col); } }
    };
    return b;
  }
  // ---------- noise ----------
  const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  const ridged = (x, z) => { const a = 1 - Math.abs(noise(x, z) * 2 - 1), b2 = 1 - Math.abs(noise(x * 2.3 + 3.1, z * 2.3 + 7.7) * 2 - 1); return a * a * 0.65 + b2 * b2 * 0.35; };
  function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  const polyDist = (x, z, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(x, z, pts[i], pts[i + 1])); return m; };
  function chaikin(pts, n) { let p = pts.map(q => q.slice()); for (let k = 0; k < n; k++) { const o = [p[0]], L = p.length; for (let i = 0; i < L - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[L - 1]); p = o; } return p; }
  function resample(pts, step) { const o = [pts[0]]; let carry = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = step - carry; while (s < l) { o.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = l - (s - step); } const e = pts[pts.length - 1], q = o[o.length - 1]; if (Math.hypot(e[0] - q[0], e[1] - q[1]) > step * 0.3) o.push(e); else o[o.length - 1] = e; return o; }
  function polyLen(r) { let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return L; }
  function along(r, u) { let L = 0; const acc = [0]; for (let i = 1; i < r.length; i++) { L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); acc.push(L); } const s = clamp(u, 0, 1) * L; let i = 1; while (i < r.length - 1 && acc[i] < s) i++; const a = r[i - 1], b = r[i], f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }

  // ---------- the board: 1 unit = 10 km, x east, z south, y up ----------
  const BW = MAP.W / 10, BH = MAP.H / 10, X0 = -BW / 2, Z0 = -BH / 2, X1 = BW / 2, Z1 = BH / 2;
  const ux = km => km / 10 + X0, uz = km => km / 10 + Z0;
  const SP = []; for (const s of MAP.stops) SP[s.id] = [ux(s.x), uz(s.y)];
  const RIV = MAP.rivers.map(r => ({ name: r.name, big: r.big, w: r.w, pts: chaikin(r.pts.map(p => [ux(p[0]), uz(p[1])]), 2) }));
  const MO = RIV[0].pts;
  // the land, in board units (a relief model: heights exaggerated about 40 times, as a model maker would). Kansas rises
  // to the west; the Flint Hills are a long north-south band of grass ridges on the west edge; the Osage Cuestas are
  // east-facing steps across eastern Kansas; north of the Missouri the glaciated plains roll; the Ozarks in the
  // south-east are a dissected plateau of steep wooded hollows; every river cuts a valley with a flat bottom and bluffs.
  const WY = 0.078; // the Missouri's water level
  const bedAt = (R, X) => R.big ? 0.06 : 0.1 + 0.16 * clamp((330 - X) / 330, 0, 1);
  function relief(x, z) {
    const X = (x - X0) * 10, Y = (z - Z0) * 10; // km from the north-west corner
    let h = 0.3 + 0.32 * clamp(1 - X / 372, 0, 1) + 0.26 * fbm(X / 34, Y / 34) + 0.07 * fbm(X / 9, Y / 9);
    // glaciated plains north of the Missouri: rolling swells
    const gp = smooth(150, 90, Y) * smooth(60, 120, X); h += gp * 0.2 * fbm(X / 14 + 4, Y / 14 - 2);
    // Flint Hills: long grass ridges running north-south
    const fl = smooth(95, 15, X) * smooth(20, 70, Y); h += fl * (0.25 + 0.62 * ridged(X / 11 + 3, Y / 34));
    // Osage Cuestas: steps that climb gently east and drop at an east-facing scarp
    const cu = smooth(30, 70, X) * smooth(210, 170, X) * smooth(80, 120, Y);
    { const s = (X + Y * 0.28) / 34 + (noise(X / 25, Y / 25) - 0.5) * 0.5, f = s - Math.floor(s); h += cu * 0.3 * (f < 0.82 ? f / 0.82 : (1 - f) / 0.18); }
    // the Ozarks: a high plateau cut by a maze of steep hollows
    const oz = smooth(195, 300, X) * smooth(140, 235, Y);
    if (oz > 0) { const hol = 1 - smooth(0.0, 0.11, Math.abs(noise(X / 13 + 7, Y / 13 - 3) - 0.5)), hol2 = 1 - smooth(0.0, 0.08, Math.abs(noise(X / 6 - 2, Y / 6 + 5) - 0.5));
      h += oz * (0.55 + 0.75 * ridged(X / 15, Y / 15) - 0.55 * hol - 0.22 * hol2); }
    let wet = 0, bluff = 0, bottom = 0;
    for (const R of RIV) {
      const d = polyDist(x, z, R.pts) * 10, bed = bedAt(R, X);
      const flat = R.big ? 5.5 : 2.4, side = R.big ? 13 : 7 + 4 * oz;
      if (R.big) h += 0.2 * smooth(7, 13, d) * (1 - smooth(15, 26, d)) * (0.5 + 0.7 * ridged(X / 6, Y / 6)); // loess bluffs
      const k = 1 - smooth(flat, flat + side, d); h = h * (1 - k) + bed * k;
      bluff = Math.max(bluff, smooth(flat, flat + side * 0.4, d) * (1 - smooth(flat + side * 0.5, flat + side * 1.2, d)) * (R.big ? 1 : 0.6));
      bottom = Math.max(bottom, 1 - smooth(flat * 0.6, flat + side * 0.6, d));
      wet = Math.max(wet, 1 - smooth(0, flat + side * 1.6, d));
    }
    // a soft lip at the edge of the model
    const edge = Math.min(x - X0, X1 - x, z - Z0, Z1 - z); h *= 0.6 + 0.4 * smooth(0, 0.8, edge);
    return { h, wet, oz, fl, cu, gp, bluff, bottom };
  }

  // ---------- geometry of routes (shared by drawing and by animation) ----------
  const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
  const ROUTE = { h: new Map(), s: new Map(), t: new Map(), r: new Map() };
  for (const [a, b] of MAP.edges.h) { const A = SP[a], B = SP[b], n = [-(B[1] - A[1]), B[0] - A[0]], l = Math.hypot(n[0], n[1]) || 1, w = (hash2(a, b) - 0.5) * 0.22 * l; ROUTE.h.set(key(a, b), chaikin([A, [(A[0] + B[0]) / 2 + n[0] / l * w, (A[1] + B[1]) / 2 + n[1] / l * w], B], 2)); }
  for (const [a, b] of MAP.edges.s) { const A = SP[a], B = SP[b], n = [-(B[1] - A[1]), B[0] - A[0]], l = Math.hypot(n[0], n[1]) || 1, w = (hash2(b, a) - 0.5) * 0.12 * l; ROUTE.s.set(key(a, b), chaikin([A, [A[0] + (B[0] - A[0]) * 0.35 + n[0] / l * w, A[1] + (B[1] - A[1]) * 0.35 + n[1] / l * w], [A[0] + (B[0] - A[0]) * 0.7 - n[0] / l * w * 0.5, A[1] + (B[1] - A[1]) * 0.7 - n[1] / l * w * 0.5], B], 3)); }
  for (const r of MAP.rails) ROUTE.t.set(key(r.a, r.b), chaikin([r.a, ...r.via, r.b].map(i => SP[i]), 3));
  // riverboat legs follow the Missouri between landings
  const moAt = p => { let best = 1e9, bi = 0; MO.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < best) { best = d; bi = i; } }); return bi; };
  for (const [a, b] of MAP.edges.r) { const ia = moAt(SP[a]), ib = moAt(SP[b]); const seg = ia <= ib ? MO.slice(ia, ib + 1) : MO.slice(ib, ia + 1).reverse(); ROUTE.r.set(key(a, b), [SP[a], ...seg, SP[b]]); }
  function routePts(mode, a, b) {
    const m = mode === 'w' ? 'h' : mode, r = ROUTE[m] && ROUTE[m].get(key(a, b)); if (!r) return [SP[a], SP[b]];
    const A = SP[a], d0 = Math.hypot(r[0][0] - A[0], r[0][1] - A[1]), d1 = Math.hypot(r[r.length - 1][0] - A[0], r[r.length - 1][1] - A[1]);
    return d0 <= d1 ? r : r.slice().reverse();
  }
  function legPath(mode, from, to, via) { if ((mode === 'h' || mode === 'w') && via) return routePts('h', from, via).concat(routePts('h', via, to).slice(1)); return routePts(mode, from, to); }
  const MODE_COL = { w: '#e8dcc0', h: '#e0b45a', s: '#4fb06a', t: '#e0483c', r: '#4a9ad8', b: '#22252b' };

  // ---------- models (a rider is about 1 tall, facing +z, feet at y = 0) ----------
  function horseModel(b, coat, mane) {
    const dk = shade(coat, 0.78), hoof = hex('#2a2018');
    b.box(0, 0.34, -0.02, 0.24, 0.24, 0.5, coat); // barrel
    b.ball(0, 0.47, 0.21, 0.135, coat, 8, 5); b.ball(0, 0.47, -0.25, 0.14, coat, 8, 5); // chest and rump
    for (const [lx, lz, a] of [[-0.08, 0.22, -0.18], [0.08, 0.22, 0.12], [-0.08, -0.24, 0.16], [0.08, -0.24, -0.1]]) { b.push(M.mul(M.T(lx, 0.38, lz), M.Rx(a))); b.box(0, -0.36, 0, 0.065, 0.36, 0.075, dk); b.box(0, -0.38, 0.005, 0.07, 0.04, 0.085, hoof); b.pop(); }
    b.push(M.mul(M.T(0, 0.56, 0.28), M.Rx(-0.65))); b.box(0, 0, 0.0, 0.11, 0.32, 0.15, coat); b.pop(); // neck
    b.push(M.mul(M.T(0, 0.78, 0.43), M.Rx(0.55))); b.box(0, -0.07, 0.03, 0.1, 0.12, 0.27, coat); b.box(0, -0.09, 0.17, 0.085, 0.09, 0.03, shade(coat, 0.6)); // head, muzzle
    for (const s of [-1, 1]) b.box(s * 0.035, 0.04, -0.06, 0.025, 0.07, 0.025, coat); b.pop(); // ears
    b.push(M.mul(M.T(0, 0.64, 0.3), M.Rx(-0.65))); b.box(0, 0, -0.06, 0.035, 0.3, 0.05, mane); b.pop(); // mane
    b.push(M.mul(M.T(0, 0.5, -0.38), M.Rx(0.5))); b.box(0, -0.2, 0, 0.05, 0.26, 0.06, mane); b.pop(); // tail
  }
  function riderModel(coat, hat, horse, opt) {
    opt = opt || {}; const b = Builder(), C = hex(coat), skin = hex('#e0b48c'), H2 = hex(hat), leather = hex('#5a3a22');
    if (opt.base) { b.cyl(0, -0.08, 0, 0.36, 0.08, 28, shade(hex(opt.base), 0.62), 0.34, hex(opt.base)); b.cyl(0, -0.002, 0, 0.3, 0.004, 28, shade(hex(opt.base), 0.5)); }
    horseModel(b, hex(horse), shade(hex(horse), 0.45));
    b.box(0, 0.58, -0.04, 0.27, 0.04, 0.22, leather); b.box(0, 0.5, -0.04, 0.28, 0.1, 0.2, shade(hex(opt.blanket || coat), 0.8)); // saddle and blanket
    // the rider: a long duster that falls over the horse's flanks, arms forward to the reins
    b.box(0, 0.6, -0.06, 0.22, 0.32, 0.16, C); // torso
    for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.13, 0.62, -0.06), M.Rz(s * 0.12))); b.box(0, -0.22, 0, 0.06, 0.26, 0.17, shade(C, 0.85)); b.pop(); } // coat skirts and legs
    for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.13, 0.86, -0.02), M.Rx(-0.95))); b.box(0, -0.24, 0, 0.065, 0.24, 0.065, C); b.pop(); }
    b.box(0, 0.88, -0.05, 0.25, 0.05, 0.18, shade(C, 0.9)); // shoulders (the duster's cape)
    b.ball(0, 1.0, -0.04, 0.075, skin, 8, 5);
    if (opt.bandana) b.box(0, 0.965, 0.0, 0.135, 0.07, 0.1, hex(opt.bandana));
    // a wide-brimmed hat with a pinched crown
    b.cyl(0, 1.045, -0.04, 0.17, 0.018, 16, H2); b.cyl(0, 1.06, -0.04, 0.085, 0.1, 10, H2, 0.065); b.box(0, 1.07, -0.04, 0.176, 0.022, 0.176, shade(H2, 0.6));
    // a rifle slung across the back
    b.push(M.mul(M.T(0, 0.74, -0.15), M.Rz(0.85))); b.box(0, -0.2, 0, 0.025, 0.42, 0.025, hex('#3a2a1e')); b.pop();
    if (opt.badge) { b.push(M.T(-0.06, 0.78, 0.022)); for (const a of [0, TAU / 5, TAU * 2 / 5]) { b.push(M.Rz(a)); b.box(0, -0.035, 0, 0.018, 0.07, 0.012, hex('#ffd76a')); b.pop(); } b.pop(); }
    return b.data;
  }
  // a rider on foot (Andy, Dec 20: "the graphics for the thieves should be different if they are on horse or walking"):
  // no horse, standing, legs apart in a stride, a saddlebag over the shoulder
  function walkerModel(coat, hat, opt) {
    opt = opt || {}; const b = Builder(), C = hex(coat), skin = hex('#e0b48c'), H2 = hex(hat), boot = hex('#2a1c12'), trou = shade(C, 0.7);
    if (opt.base) { b.cyl(0, -0.08, 0, 0.3, 0.08, 24, shade(hex(opt.base), 0.62), 0.28, hex(opt.base)); b.cyl(0, -0.002, 0, 0.25, 0.004, 24, shade(hex(opt.base), 0.5)); }
    for (const [s, a] of [[-1, 0.32], [1, -0.32]]) { b.push(M.mul(M.T(s * 0.06, 0.42, 0), M.Rx(a))); b.box(0, -0.2, 0, 0.07, 0.21, 0.08, trou); b.box(0, -0.4, 0.03, 0.075, 0.04, 0.11, boot); b.pop(); } // striding legs
    b.box(0, 0.6, 0, 0.2, 0.2, 0.13, C); b.box(0, 0.42, 0, 0.21, 0.06, 0.14, shade(C, 0.8)); // torso, duster hem
    for (const [s, a] of [[-1, -0.35], [1, 0.35]]) { b.push(M.mul(M.T(s * 0.13, 0.78, 0), M.Rx(a))); b.box(0, -0.16, 0, 0.055, 0.17, 0.06, C); b.pop(); } // swinging arms
    b.box(0, 0.8, 0, 0.23, 0.04, 0.15, shade(C, 0.9)); b.ball(0, 0.9, 0, 0.07, skin, 8, 5);
    if (opt.bandana) b.box(0, 0.865, 0.04, 0.125, 0.06, 0.09, hex(opt.bandana));
    b.cyl(0, 0.945, 0, 0.16, 0.017, 16, H2); b.cyl(0, 0.96, 0, 0.08, 0.09, 10, H2, 0.06); b.box(0, 0.97, 0, 0.165, 0.02, 0.165, shade(H2, 0.6));
    b.box(0.14, 0.5, -0.06, 0.07, 0.13, 0.16, hex('#6a4a2a')); // a saddlebag carried by hand
    b.push(M.mul(M.T(0, 0.66, -0.1), M.Rz(0.85))); b.box(0, -0.17, 0, 0.022, 0.38, 0.022, hex('#3a2a1e')); b.pop();
    return b.data;
  }
  function coachModel(trim) { const b = Builder(), wood = hex('#6b3e22'), dk = hex('#2b1d14'), tr = hex(trim);
    b.box(0, 0.3, -0.25, 0.42, 0.42, 0.62, wood); b.box(0, 0.72, -0.25, 0.46, 0.04, 0.66, dk); b.box(0, 0.5, 0.06, 0.43, 0.08, 0.02, tr); b.box(0, 0.42, -0.25, 0.43, 0.05, 0.63, tr);
    for (const [x, z] of [[-0.24, 0.0], [0.24, 0.0], [-0.24, -0.5], [0.24, -0.5]]) { b.push(M.mul(M.T(x, 0.17, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.02, 0, 0.17, 0.04, 10, dk); b.pop(); }
    b.box(0, 0.6, 0.15, 0.3, 0.05, 0.16, dk); b.push(M.T(0, 0, 0.62)); horseModel(b, hex('#7a5232'), hex('#3a2616')); b.pop(); return b.data; }
  function locoModel(trim) { const b = Builder(), iron = hex('#26282c'), red = hex(trim || '#b03a2e'), brass = hex('#c9a24a');
    b.box(0, 0.08, 0, 0.36, 0.1, 1.2, iron); b.push(M.mul(M.T(0, 0.38, 0.1), M.Rx(Math.PI / 2))); b.cyl(0, -0.45, 0, 0.17, 0.9, 12, iron); b.pop();
    b.cyl(0, 0.5, 0.45, 0.07, 0.3, 8, iron, 0.12); b.cyl(0, 0.52, 0.05, 0.06, 0.1, 8, brass); b.box(0, 0.18, -0.4, 0.4, 0.5, 0.34, red); b.box(0, 0.68, -0.4, 0.46, 0.04, 0.4, iron);
    b.push(M.T(0, 0.03, 0.62)); b.box(0, 0, 0, 0.34, 0.12, 0.1, red); b.pop();
    for (const z of [-0.35, 0.0, 0.35]) for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.19, 0.13, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.02, 0, 0.13, 0.04, 10, red); b.pop(); }
    return b.data; }
  function carModel(col) { const b = Builder(), c = hex(col); b.box(0, 0.1, 0, 0.38, 0.38, 0.9, c); b.box(0, 0.48, 0, 0.42, 0.04, 0.95, shade(c, 0.6)); b.box(0, 0.02, 0, 0.3, 0.08, 0.8, hex('#222')); for (const z of [-0.3, 0.3]) for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.19, 0.08, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.02, 0, 0.08, 0.04, 8, hex('#222')); b.pop(); } return b.data; }
  function boatModel() { const b = Builder(), white = hex('#efe6d4'), red = hex('#a8382c'), dk = hex('#2a2420');
    b.box(0, 0, 0, 0.7, 0.14, 1.8, white); b.box(0, 0.14, 0.05, 0.6, 0.2, 1.4, white); b.box(0, 0.34, 0.05, 0.64, 0.03, 1.45, red); b.box(0, 0.37, -0.1, 0.4, 0.18, 0.6, white);
    for (const s of [-1, 1]) b.cyl(s * 0.16, 0.37, 0.55, 0.045, 0.55, 8, dk); b.box(0, 0.02, -1.0, 0.5, 0.34, 0.2, red); return b.data; }
  function bagModel() { const b = Builder(), c = hex('#c8a86a'); b.ball(0, 0.18, 0, 0.18, c, 9, 6); b.cyl(0, 0.32, 0, 0.06, 0.08, 8, shade(c, 0.8)); b.box(0, 0.2, 0.17, 0.12, 0.1, 0.02, hex('#3a6a2a')); return b.data; }
  function posterModel() { const b = Builder(); b.box(0, 0, 0, 0.05, 1.2, 0.05, hex('#5a3a22')); b.box(0, 0.75, 0.04, 0.6, 0.75, 0.02, hex('#e6d3a3')); b.box(0, 1.02, 0.055, 0.44, 0.08, 0.01, hex('#3a2a1a')); b.box(0, 0.78, 0.055, 0.26, 0.3, 0.01, hex('#6a5038')); return b.data; }
  function ringModel(r0, r1, n, dash) { const b = Builder(); n = n || 40; for (let k = 0; k < n; k++) { if (dash && k % 3 === 2) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  // Gang v Gang: a safehouse (a log cabin in the trees with a lantern in the window), a signpost at the edge of the
  // map for each escape track, a strongbox for the bank jobs
  function cabinModel() {
    const b = Builder(), log = hex('#5a3a24'), log2 = hex('#6e4a2e'), roof = hex('#3a2c22'), stone = hex('#8a8070');
    for (let k = 0; k < 6; k++) { const y = k * 0.06; b.box(0, y, -0.18, 0.62, 0.06, 0.05, k % 2 ? log : log2); b.box(0, y, 0.18, 0.62, 0.06, 0.05, k % 2 ? log2 : log); b.box(-0.3, y, 0, 0.05, 0.06, 0.4, k % 2 ? log : log2); b.box(0.3, y, 0, 0.05, 0.06, 0.4, k % 2 ? log2 : log); }
    b.quad([-0.38, 0.36, 0.26], [0.38, 0.36, 0.26], [0.38, 0.58, 0], [-0.38, 0.58, 0], roof); b.quad([0.38, 0.36, -0.26], [-0.38, 0.36, -0.26], [-0.38, 0.58, 0], [0.38, 0.58, 0], shade(roof, 0.85));
    b.tri([-0.3, 0.36, 0.2], [-0.3, 0.36, -0.2], [-0.3, 0.56, 0], log); b.tri([0.3, 0.36, -0.2], [0.3, 0.36, 0.2], [0.3, 0.56, 0], log);
    b.box(0.2, 0, -0.08, 0.1, 0.66, 0.1, stone); b.box(-0.1, 0, 0.205, 0.11, 0.2, 0.012, hex('#2a1a10')); // chimney, door
    b.box(-0.36, 0, 0.3, 0.05, 0.1, 0.05, hex('#4a3524')); b.box(-0.2, 0.08, 0.3, 0.3, 0.02, 0.02, hex('#4a3524')); // a hitching rail
    return b.data;
  }
  function windowModel() { const b = Builder(); b.box(0.12, 0.13, 0.207, 0.1, 0.09, 0.006, [1, 1, 1]); b.box(-0.302, 0.13, -0.02, 0.006, 0.09, 0.1, [1, 1, 1]); return b.data; }
  function signModel() {
    const b = Builder(), wood = hex('#6b4a2e'), board = hex('#d8c8a0');
    b.box(0, 0, 0, 0.07, 1.25, 0.07, wood); b.cyl(0, 1.25, 0, 0.05, 0.05, 6, wood);
    b.push(M.T(0, 0.95, 0)); b.box(0.22, 0, 0, 0.5, 0.2, 0.04, board); b.tri([0.47, 0, 0.021], [0.6, 0.1, 0.021], [0.47, 0.2, 0.021], board); b.tri([0.47, 0.2, -0.021], [0.6, 0.1, -0.021], [0.47, 0, -0.021], board); b.box(0.22, 0.075, 0.022, 0.4, 0.035, 0.004, hex('#5a2a1a')); b.pop();
    b.push(M.T(0, 0.62, 0)); b.box(-0.14, 0, 0, 0.36, 0.14, 0.04, shade(board, 0.9)); b.pop();
    b.box(0, 0, 0, 0.3, 0.06, 0.3, hex('#7a7060')); // a cairn at its foot
    return b.data;
  }
  function chestModel() { const b = Builder(), w = hex('#5a3a22'), iron = hex('#2a2a2e'), g = hex('#d8b040'); b.box(0, 0, 0, 0.32, 0.18, 0.22, w); b.box(0, 0.18, 0, 0.34, 0.06, 0.24, shade(w, 1.1)); for (const x of [-0.12, 0.12]) b.box(x, 0, 0, 0.03, 0.245, 0.23, iron); b.box(0, 0.1, 0.112, 0.06, 0.07, 0.01, g); return b.data; }
  function blobModel() { const b = Builder(), n = 18; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1], [0, 0, 0], [0, 0, 0]); } return b.data; }

  // ---------- the static scene ----------
  function buildScene(small) {
    const STEP = small ? 0.24 : 0.19;
    const nx = Math.ceil(BW / STEP) + 1, nz = Math.ceil(BH / STEP) + 1;
    const H = new Float32Array(nx * nz), info = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + Math.min(BW, i * STEP), z = Z0 + Math.min(BH, j * STEP), r = relief(x, z); H[j * nx + i] = r.h; info[j * nx + i] = r; }
    const hAt = (x, z) => { const fx = clamp((x - X0) / STEP, 0, nx - 1.001), fz = clamp((z - Z0) / STEP, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return H[j * nx + i] * (1 - u) * (1 - v) + H[j * nx + i + 1] * u * (1 - v) + H[(j + 1) * nx + i] * (1 - u) * v + H[(j + 1) * nx + i + 1] * u * v; };
    const V = 1.0; // the relief is already exaggerated in relief()
    const TV = new Float32Array(nx * nz * 10), TI = new Uint16Array((nx - 1) * (nz - 1) * 6);
    const prairie = hex('#cbb46a'), tallgrass = hex('#b3ac62'), grass = hex('#8fa457'), farm = hex('#9aa85c'), wood = hex('#3e5a2c'), ozw = hex('#4b5f30'), fall = hex('#8a6a34'), rock = hex('#a8875a'), sand = hex('#d9c99c'), bottomC = hex('#7d9a4e');
    // farm fields cluster around the towns on the Missouri side and along the rivers
    const towns = MAP.stops.filter(s => s.town).map(s => SP[s.id]);
    // baked low-sun shadows (the sun is low in the west: hills throw long shadows east) and ambient occlusion in hollows:
    // this is most of what makes a relief model read as 3D from above
    const SHD = new Float32Array(nx * nz);
    { const L = norm([-0.75, 0.5, 0.3]), ll = Math.hypot(L[0], L[2]), dx = L[0] / ll, dz = L[2] / ll, rise = L[1] / ll * 0.8, ds = STEP, steps = Math.ceil(6 / ds);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, h0 = H[k] * V; let ex = 0;
        for (let s = 1; s <= steps; s++) { const d = s * ds, x = X0 + i * STEP + dx * d, z = Z0 + j * STEP + dz * d; if (x < X0 || z < Z0 || x > X1 || z > Z1) break; const e = hAt(x, z) * V - (h0 + rise * d); if (e > ex) ex = e; if (h0 + rise * d > 2.6) break; }
        SHD[k] = smooth(0.0, 0.07, ex);
      }
      for (let p = 0; p < 2; p++) { const o = SHD.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; SHD[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) / 8; } } }
    const ak = 3;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + Math.min(BW, i * STEP), z = Z0 + Math.min(BH, j * STEP), y = H[k] * V, r = info[k];
      const hx = (H[j * nx + Math.min(nx - 1, i + 1)] - H[j * nx + Math.max(0, i - 1)]) * V / (2 * STEP), hz = (H[Math.min(nz - 1, j + 1) * nx + i] - H[Math.max(0, j - 1) * nx + i]) * V / (2 * STEP);
      const n = norm([-hx, 1, -hz]), slope = 1 - n[1];
      let avg = 0; for (const [di, dj] of [[-ak, 0], [ak, 0], [0, -ak], [0, ak], [-ak, -ak], [ak, ak], [-ak, ak], [ak, -ak]]) avg += H[clamp(j + dj, 0, nz - 1) * nx + clamp(i + di, 0, nx - 1)]; avg /= 8;
      const ao = 1 - clamp((avg - H[k]) * V * 1.6, -0.06, 0.28);
      // grassland: golden tallgrass in Kansas, greener toward Missouri
      const east = clamp((x - X0) / BW * 1.2 - 0.1 + (fbm(x * 0.35 + 3, z * 0.35) - 0.5) * 0.7, 0, 1);
      let c = mix(mix(prairie, tallgrass, r.fl * 0.8 + r.cu * 0.25), grass, east);
      // woods: river bottoms, bluffs and the Ozark hollows (with a touch of autumn), scattered groves elsewhere
      const grove = smooth(0.62, 0.78, fbm(x * 0.9 + 11, z * 0.9 - 7)) * (0.35 + east * 0.5) * (1 - r.fl);
      const woods = clamp(r.bottom * 0.55 + r.bluff * 0.9 + r.oz * (0.55 + 0.5 * smooth(0.02, 0.12, slope)) + grove, 0, 0.92);
      const wc = mix(mix(wood, ozw, r.oz), fall, r.oz * smooth(0.55, 0.8, noise(x * 1.7, z * 1.7)) * 0.55);
      c = mix(c, wc, woods);
      c = mix(c, bottomC, r.bottom * (1 - woods) * 0.6);
      c = mix(c, rock, smooth(0.1, 0.32, slope) * (0.45 + 0.35 * r.fl)); // limestone ledges on the scarps and Flint Hills
      // sand bars on the Missouri's banks
      c = mix(c, sand, smooth(0.11, 0.07, H[k]) * 0.55);
      let near = 9; for (const t of towns) { const d = Math.hypot(t[0] - x, t[1] - z); if (d < near) near = d; }
      const field = clamp((1 - smooth(0.6, 2.6, near)) * (1 - r.oz * 0.8) * (1 - woods) * (1 - r.fl * 0.7), 0, 0.98);
      c = mix(c, farm, field * 0.3);
      c = shade(c, (1 - 0.42 * SHD[k]) * ao * (0.97 + noise(x * 2.3, z * 2.3) * 0.06));
      TV.set([x, y, z, n[0], n[1], n[2], c[0], c[1], c[2], 3 + field * 0.45], k * 10);
    }
    let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; TI.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], q); q += 6; }
    const gAt = (x, z) => hAt(x, z) * V;
    // water: the rivers as ribbons on their beds
    const water = Builder(); water.mat = 4;
    for (const R of RIV) {
      const pts = resample(R.pts, 0.12), w = R.big ? 0.62 : 0.26;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b2 = pts[i + 1], dx = b2[0] - a[0], dz = b2[1] - a[1], l = Math.hypot(dx, dz) || 1, nx2 = -dz / l * w / 2, nz2 = dx / l * w / 2;
        const p = (q2, s) => [q2[0] + nx2 * s, bedAt(R, (q2[0] - X0) * 10) * V + 0.018, q2[1] + nz2 * s];
        water.quad(p(a, -1), p(a, 1), p(b2, 1), p(b2, -1), [R.big ? 1 : 0.5, 0, 0]);
      }
    }
    // ribbons: trails (dashed), stage roads, rail beds; draped on the land
    function ribbon(b, pts, w, col, mat, lift, dashScale) {
      const P = resample(pts, 0.08); let acc = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], c = P[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, ox = -dz / l * w / 2, oz = dx / l * w / 2;
        const y = q2 => Math.max(gAt(q2[0], q2[1]), WY) + lift;
        const A1 = [a[0] - ox, y([a[0] - ox, a[1] - oz]), a[1] - oz], A2 = [a[0] + ox, y([a[0] + ox, a[1] + oz]), a[1] + oz], C2 = [c[0] + ox, y([c[0] + ox, c[1] + oz]), c[1] + oz], C1 = [c[0] - ox, y([c[0] - ox, c[1] - oz]), c[1] - oz];
        const u0 = acc * (dashScale || 0), u1 = (acc + l) * (dashScale || 0); acc += l;
        b.data.push(...A1, u0, 1, 0, ...col, mat, ...A2, u0, 1, 0, ...col, mat, ...C2, u1, 1, 0, ...col, mat, ...A1, u0, 1, 0, ...col, mat, ...C2, u1, 1, 0, ...col, mat, ...C1, u1, 1, 0, ...col, mat);
      }
    }
    const rib = Builder();
    for (const r of ROUTE.h.values()) ribbon(rib, r, 0.05, hex('#d8c08a'), 5, 0.012, 7);
    for (const r of ROUTE.s.values()) { ribbon(rib, r, 0.13, hex('#7b5d3c'), 6, 0.014); ribbon(rib, r, 0.05, hex('#a7875c'), 6, 0.016); }
    const deco = Builder();
    const ballast = hex('#6e665a'), steel = hex('#3a3c40'), tie = hex('#4a3524');
    for (const r of ROUTE.t.values()) {
      ribbon(rib, r, 0.16, ballast, 6, 0.016);
      const P = resample(r, 0.1);
      for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], ang = Math.atan2(c[0] - a[0], c[1] - a[1]); deco.push(M.mul(M.T(a[0], Math.max(gAt(a[0], a[1]), WY) + 0.012, a[1]), M.Ry(ang))); deco.box(0, 0, 0, 0.15, 0.012, 0.03, tie); deco.pop(); }
      for (const s of [-1, 1]) { const off = r.map((p, i) => { const q2 = r[Math.min(r.length - 1, i + 1)], p0 = r[Math.max(0, i - 1)], dx = q2[0] - p0[0], dz = q2[1] - p0[1], l = Math.hypot(dx, dz) || 1; return [p[0] - dz / l * 0.045 * s, p[1] + dx / l * 0.045 * s]; }); ribbon(rib, off, 0.016, steel, 6, 0.03); }
    }
    // trees: wooded river bottoms and the Ozark hills
    const rnd = (() => { let s = 99; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
    const TREES = small ? 2600 : 5200; let placed = 0;
    const clearOf = (x, z, d) => { for (const s of MAP.stops) { const p = SP[s.id]; if (Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d && Math.hypot(p[0] - x, p[1] - z) < d) return false; } return true; };
    const ROADS = [...ROUTE.t.values(), ...ROUTE.s.values()].map(r => ({ r, x0: Math.min(...r.map(q => q[0])) - 0.2, x1: Math.max(...r.map(q => q[0])) + 0.2, z0: Math.min(...r.map(q => q[1])) - 0.2, z1: Math.max(...r.map(q => q[1])) + 0.2 }));
    for (let k = 0; k < TREES * 8 && placed < TREES; k++) {
      const x = X0 + 0.2 + rnd() * (BW - 0.4), z = Z0 + 0.2 + rnd() * (BH - 0.4), r = relief(x, z);
      const grove = smooth(0.62, 0.78, fbm(x * 0.9 + 11, z * 0.9 - 7)) * (1 - r.fl);
      const p = clamp(r.bottom * 0.6 + r.bluff * 1.1 + r.oz * 0.85 + grove * 0.7, 0, 1) * (0.55 + noise(x * 1.9, z * 1.9) * 0.6); if (rnd() > p) continue;
      if (!clearOf(x, z, 0.3)) continue;
      let onRoad = false; for (const rr of ROADS) if (x > rr.x0 && x < rr.x1 && z > rr.z0 && z < rr.z1 && polyDist(x, z, rr.r) < 0.11) { onRoad = true; break; } if (onRoad) continue;
      let inRiver = false; for (const R of RIV) if (polyDist(x, z, R.pts) < (R.big ? 0.4 : 0.18)) { inRiver = true; break; } if (inRiver) continue;
      const y = gAt(x, z), sc = 0.8 + rnd() * 0.7, g = mix(hex('#355427'), hex('#62763a'), rnd() * (1 - r.oz * 0.5)), autumn = r.oz * rnd() > 0.4 ? mix(g, rnd() < 0.5 ? hex('#b0602a') : hex('#c09a3a'), 0.6) : g;
      deco.cyl(x, y - 0.02, z, 0.025 * sc, 0.09 * sc, 4, hex('#4a3324'));
      if (r.oz > 0.4 && rnd() < 0.35) deco.cyl(x, y + 0.05 * sc, z, 0.11 * sc, 0.3 * sc, 6, shade(g, 0.8), 0); // cedars on the Ozark knobs
      else { deco.ball(x, y + 0.17 * sc, z, 0.12 * sc, autumn, 7, 4); if (rnd() < 0.5) deco.ball(x + 0.06 * sc, y + 0.13 * sc, z + 0.04 * sc, 0.085 * sc, shade(autumn, 0.9), 6, 4); }
      placed++;
    }
    // towns, farms and camps (models a little larger than life, as on any model railway, so they read from above)
    const town = Builder(), WALLS = ['#e0d0ac', '#b89a72', '#cdb68c', '#a57d5a', '#ece0c4', '#9a7a5c', '#c8a070'], ROOFS = ['#5d4636', '#7a3b2c', '#4f4a46', '#7a5a3a', '#3e4a52'];
    const SITE = [], TS = small ? 1.55 : 1.45, TD = 1.3;
    for (const s of MAP.stops) {
      const [cx, cz] = SP[s.id], R = (() => { let v = s.id * 9301 + 49297; return () => { v = (v * 9301 + 49297) % 233280; return v / 233280; }; })();
      const g = (x, z) => gAt(x, z);
      const put = (x, z, fn, ry) => { town.push(M.mul(M.mul(M.T(x, g(x, z) - 0.01, z), M.Ry(ry || 0)), M.S(TS))); fn(); town.pop(); };
      const at = (dx, dz) => [cx + dx * TD, cz + dz * TD];
      const site = { bank: null, station: null, store: null, stables: null };
      const wall = () => hex(WALLS[Math.floor(R() * WALLS.length)]), roof = () => hex(ROOFS[Math.floor(R() * ROOFS.length)]);
      // a false-front store: a box with a tall square facade
      const front = (w, h, d, c) => { town.box(0, 0, 0, w, h, d, c, shade(c, 0.8)); town.box(0, 0, d / 2, w * 1.02, h * 1.45, 0.012, shade(c, 1.08)); town.box(0, h * 0.42, d / 2 + 0.02, w * 0.9, 0.012, 0.04, hex('#4a3524')); };
      if (s.town) {
        const n = 3 + Math.min(6, (s.rail ? 3 : 0) + (s.stage ? 1 : 0) + (s.bank ? 2 : 0) + Math.floor(R() * 2));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + R() * 0.5, d = 0.24 + R() * 0.14, [x, z] = at(Math.cos(a) * d, Math.sin(a) * d);
          if (R() < 0.45) put(x, z, () => front(0.1 + R() * 0.04, 0.07 + R() * 0.03, 0.12, wall()), -a + Math.PI / 2);
          else put(x, z, () => town.house(0, 0, 0.11 + R() * 0.06, 0.07 + R() * 0.05, 0.09 + R() * 0.04, wall(), roof()), -a);
        }
        if (n >= 6) { const [x, z] = at(-0.05, -0.3); put(x, z, () => { town.house(0, 0, 0.1, 0.08, 0.16, hex('#f0eadc'), hex('#5a4a44')); town.box(0, 0, 0.09, 0.05, 0.16, 0.05, hex('#f0eadc')); town.cyl(0, 0.16, 0.09, 0.036, 0.11, 4, hex('#5a4a44'), 0); }, R()); } // a church
        if (s.bank) { const [x, z] = at(0.2, -0.2); site.bank = [x, g(x, z), z]; put(x, z, () => { town.box(0, 0, 0, 0.2, 0.15, 0.15, hex('#c9c0b0')); town.box(0, 0.15, 0, 0.22, 0.03, 0.17, hex('#8a8070')); town.box(0, 0.18, 0, 0.12, 0.04, 0.1, hex('#8a8070')); for (const c of [-0.07, 0, 0.07]) town.box(c, 0, 0.08, 0.02, 0.15, 0.02, hex('#f0e8d8')); town.box(0, 0.1, 0.081, 0.12, 0.035, 0.005, hex('#d8b040')); }); }
        if (s.rail) { const [x, z] = at(-0.24, 0.16); site.station = [x, g(x, z), z]; put(x, z, () => { town.house(0, 0, 0.28, 0.08, 0.11, hex('#c0643f'), hex('#4a3a30')); town.box(0, 0, 0.1, 0.32, 0.02, 0.07, hex('#8a7a62')); town.box(0.2, 0, -0.06, 0.012, 0.16, 0.012, hex('#5a4030')); // water tower
            town.cyl(0.2, 0.16, -0.06, 0.05, 0.08, 10, hex('#7a5a3a')); town.cyl(0.2, 0.24, -0.06, 0.055, 0.03, 10, hex('#4a3a30'), 0); }); }
      }
      if (s.store) { const [x, z] = at(-0.2, -0.17); site.store = [x, g(x, z), z]; put(x, z, () => { front(0.15, 0.09, 0.11, hex('#ece0c4')); for (let k = 0; k < 4; k++) town.box(-0.055 + k * 0.037, 0.06, 0.075, 0.037, 0.012, 0.05, hex(k % 2 ? '#f0e8d8' : '#b8382c')); }); }
      if (s.stables) { const [x, z] = at(0.21, 0.17); site.stables = [x, g(x, z), z]; put(x, z, () => { town.house(0, 0, 0.17, 0.09, 0.12, hex('#a33b2a'), hex('#3a2e28')); town.box(0, 0, 0.06, 0.06, 0.06, 0.005, hex('#e8d8b8')); for (let k = 0; k < 5; k++) town.box(-0.14 + k * 0.07, 0, 0.16, 0.012, 0.05, 0.012, hex('#7a5a3a')); town.box(0, 0.035, 0.16, 0.3, 0.01, 0.01, hex('#7a5a3a')); }); }
      if (s.hideout) { const [x, z] = at(0.16, -0.12); put(x, z, () => { town.house(0, 0, 0.16, 0.08, 0.12, hex('#6a5038'), hex('#3a3026'), 0.4); town.box(0.1, 0, 0.08, 0.03, 0.12, 0.03, hex('#4a3524')); }); site.hide = [x, g(x, z), z]; }
      if (!s.town && !s.hideout) {
        const nm = s.name; const [x, z] = at(0.18, -0.14);
        if (/Camp/.test(nm)) put(x, z, () => { for (let k = 0; k < 3; k++) { town.push(M.T(k * 0.1 - 0.1, 0, (k % 2) * 0.08)); town.cyl(0, 0, 0, 0.05, 0.09, 6, hex('#e6dcc4'), 0); town.pop(); } town.cyl(0.03, 0, -0.08, 0.025, 0.01, 6, hex('#3a2a20')); });
        else if (/Church|Schoolhouse/.test(nm)) put(x, z, () => { town.house(0, 0, 0.13, 0.08, 0.09, hex('#ece6d8'), hex('#5a4a44')); town.box(0.07, 0.08, 0, 0.04, 0.1, 0.04, hex('#ece6d8')); town.cyl(0.07, 0.18, 0, 0.03, 0.07, 4, hex('#5a4a44'), 0); });
        else if (/mill/.test(nm)) put(x, z, () => { town.house(0, 0, 0.12, 0.11, 0.1, hex('#a57d5a'), hex('#4a3a30')); town.push(M.mul(M.T(0.07, 0.07, 0), M.Rz(Math.PI / 2))); town.cyl(0, 0, 0, 0.06, 0.02, 10, hex('#5a4030')); town.pop(); });
        else if (/Ford|Landing|Crossing/.test(nm)) put(x, z, () => { town.box(0, 0, 0, 0.18, 0.02, 0.06, hex('#7a5a3a')); for (const p of [-0.08, 0.08]) town.box(p, -0.04, 0.03, 0.015, 0.07, 0.015, hex('#4a3524')); });
        else if (/Ridge|Knob|Bluff|Hollow|Spring|Grove|Creek|Prairie|Bottoms/.test(nm)) { /* open country */ }
        else put(x, z, () => { town.house(0, 0, 0.12, 0.07, 0.09, wall(), roof(), R() * 2); if (/ranch/.test(nm)) { for (let k = 0; k < 6; k++) town.box(-0.12 + k * 0.05, 0, 0.13, 0.01, 0.04, 0.01, hex('#7a5a3a')); town.box(0, 0.025, 0.13, 0.27, 0.008, 0.008, hex('#7a5a3a')); } else { town.house(0.03, -0.13, 0.08, 0.08, 0.07, hex('#a33b2a'), hex('#3a2e28'), 0.3); } });
      }
      SITE[s.id] = site;
    }
    // stop discs: a raised plate ringed with the colours of the travel it offers
    const disc = Builder();
    for (const s of MAP.stops) {
      const [x, z] = SP[s.id], y = Math.max(gAt(x, z), WY) + 0.035, r = s.town ? 0.19 : 0.15;
      disc.cyl(x, y - 0.06, z, r + 0.02, 0.06, 24, hex('#2a2018'));
      disc.mat = 0;
      const rings = []; if (s.rail) rings.push('#d43c30'); if (s.stage) rings.push('#3f9a58'); rings.push('#d9b35c');
      let rr = r; for (const c of rings) { disc.disc(x, y + 0.001, z, rr - 0.035, rr, 24, hex(c)); rr -= 0.035; }
      disc.disc(x, y + 0.0015, z, 0, rr, 24, hex('#f3ead2'));
    }
    // the walnut frame (as high as the land at its edge), the base and the table it stands on
    let edgeH = 0; for (let i = 0; i < nx; i++) edgeH = Math.max(edgeH, H[i], H[(nz - 1) * nx + i]); for (let j = 0; j < nz; j++) edgeH = Math.max(edgeH, H[j * nx], H[j * nx + nx - 1]);
    const frame = Builder(), wal = hex('#5a3a22'), wal2 = hex('#7a5232'), fw = 0.8, fh = edgeH * V + 0.1, fb = -0.6;
    frame.box(0, fb, Z0 - fw / 2, BW + fw * 2, fh - fb, fw, wal, wal2); frame.box(0, fb, Z1 + fw / 2, BW + fw * 2, fh - fb, fw, wal, wal2);
    frame.box(X0 - fw / 2, fb, 0, fw, fh - fb, BH, wal, wal2); frame.box(X1 + fw / 2, fb, 0, fw, fh - fb, BH, wal, wal2);
    frame.box(0, fh - 0.03, Z0 - fw - 0.04, BW + fw * 2 + 0.16, 0.06, 0.1, hex('#3a2414')); frame.box(0, fh - 0.03, Z1 + fw + 0.04, BW + fw * 2 + 0.16, 0.06, 0.1, hex('#3a2414'));
    frame.box(0, fb, 0, BW, -fb, BH, hex('#3a2a1a'));
    // brass corner studs and a brass plate on the near side
    for (const [x, z] of [[X0 - fw / 2, Z0 - fw / 2], [X1 + fw / 2, Z0 - fw / 2], [X0 - fw / 2, Z1 + fw / 2], [X1 + fw / 2, Z1 + fw / 2]]) frame.cyl(x, fh, z, 0.2, 0.05, 14, hex('#c9a24a'));
    frame.box(0, fh * 0.35, Z1 + fw + 0.01, 5, fh * 0.5, 0.02, hex('#b8913e'));
    // the table: dark oak, far past the frame, so moving the camera never shows empty sky
    frame.mat = 7; frame.quad([-160, fb, 160], [160, fb, 160], [160, fb, -160], [-160, fb, -160], hex('#3b281a'));
    let maxH = 0; for (let k = 0; k < H.length; k++) maxH = Math.max(maxH, H[k] * V);
    return { maxH, TV, TI, tn: TI.length, hAt: gAt, water: water.data, rib: rib.data, deco: deco.data, town: town.data, disc: disc.data, frame: frame.data, SITE, fh, fw, ribbon };
  }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = aT; gl_Position = uVP * w; }`;
  const FS = PREC + `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform vec4 uTint; uniform float uUnlit; uniform float uDetail;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.30, 0.22, 0.26), vec3(0.50, 0.50, 0.62), hemi);
      return c * (amb + vec3(0.96, 0.78, 0.57) * 0.92 * d); }
    vec3 grade(vec3 col){ float f = clamp((distance(vW, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.55); return col; }
    void main(){
      if (uUnlit > 1.5) { gl_FragColor = vec4(uTint.rgb, uTint.a * vC.r); return; }
      if (uUnlit > 0.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC; vec2 p = vW.xz;
      if (vT > 6.5) { // the table: oak planks with grain, darker away from the model
        float pl = floor(p.x * 0.45), gr = vnoise(vec2(p.x * 0.9 + pl * 7.0, p.y * 0.06 + pl * 3.0)) * 0.6 + vnoise(vec2(p.x * 6.0, p.y * 0.35)) * 0.4;
        vec3 tc = c * (0.82 + 0.3 * gr) * (0.9 + 0.1 * hash(vec2(pl, 1.0))); tc *= 1.0 - smoothstep(0.92, 1.0, fract(p.x * 0.45)) * 0.45;
        float far = smoothstep(18.0, 70.0, length(p)); tc *= 1.0 - far * 0.6;
        gl_FragColor = vec4(grade(lit(tc, vec3(0.0, 1.0, 0.0))), 1.0); return; }
      if (vT > 4.5) { // ribbons: trails (dashed), roads and rails
        if (vT < 5.5 && fract(vN.x) > 0.62) discard;
        c *= 0.92 + 0.12 * vnoise(p * 40.0); gl_FragColor = vec4(grade(lit(c, vec3(0.0, 1.0, 0.0))), 1.0); return; }
      if (vT > 3.5) { // water: muddy Missouri, clearer creeks
        float t = uTime; vec2 q = p * 6.0;
        vec3 wn = normalize(vec3((vnoise(q + vec2(t * 0.6, t * 0.2)) - 0.5) * 0.5, 1.0, (vnoise(q * 1.3 - vec2(t * 0.3, -t * 0.5)) - 0.5) * 0.5));
        vec3 base = mix(vec3(0.24, 0.48, 0.58), vec3(0.40, 0.46, 0.42), vC.r * 0.45);
        vec3 v = normalize(uEye - vW), h = normalize(uLight + v);
        vec3 col = base * (0.6 + 0.45 * max(dot(wn, uLight), 0.0)) + vec3(1.0, 0.78, 0.5) * pow(max(dot(wn, h), 0.0), 90.0) * 0.8;
        col += vec3(0.9, 0.75, 0.55) * pow(1.0 - max(dot(wn, v), 0.0), 4.0) * 0.25;
        gl_FragColor = vec4(grade(col), 0.92); return; }
      if (vT > 2.5) { // terrain: grass speckle, farm fields near towns
        float field = (vT - 3.0) / 0.45;
        c *= 0.95 + 0.07 * vnoise(p * 4.0) + 0.04 * vnoise(p * 23.0);
        if (field > 0.02) { vec2 g = p * vec2(5.5, 4.3) + vec2(vnoise(p * 0.7) * 2.0, 0.0); vec2 cell = floor(g), f = fract(g); float hh = hash(cell);
          vec3 fc = hh < 0.3 ? vec3(0.80, 0.68, 0.38) : hh < 0.55 ? vec3(0.52, 0.62, 0.30) : hh < 0.7 ? vec3(0.55, 0.42, 0.28) : hh < 0.85 ? vec3(0.70, 0.66, 0.36) : vec3(0.44, 0.54, 0.28);
          fc *= 0.94 + 0.08 * sin((hh > 0.5 ? f.x : f.y) * 70.0); float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
          fc = mix(fc, c * 0.8, 1.0 - smoothstep(0.02, 0.07, e)); c = mix(c, fc, smoothstep(0.05, 0.55, field) * step(0.25, hash(cell + 3.0)) * 0.85 * uDetail + smoothstep(0.05, 0.55, field) * step(0.25, hash(cell + 3.0)) * 0.3 * (1.0 - uDetail)); }
        float e2 = 0.05, b0 = vnoise(p * 11.0), bx = vnoise((p + vec2(e2, 0.0)) * 11.0), bz = vnoise((p + vec2(0.0, e2)) * 11.0);
        n = normalize(n + vec3((b0 - bx) * 2.5, 0.0, (b0 - bz) * 2.5) * 0.12);
        gl_FragColor = vec4(grade(lit(c, n)), 1.0); return; }
      if (vT > 1.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 col = lit(c, n); vec3 v = normalize(uEye - vW);
      col += vec3(1.0, 0.85, 0.6) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.14;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col), uTint.a); }`;

  // ---------- the renderer ----------
  function create(canvas, hooks) {
    const flat = /[?&]flat=1/.test(location.search);
    const gl = flat ? null : (canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true }));
    return Renderer(canvas, hooks || {}, gl);
  }
  function Renderer(canvas, hooks, gl) {
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    const FLAT = !gl; if (FLAT) canvas.style.display = 'none';
    const small = Math.min(screen.width, screen.height) < 700;
    const FONT = '"Alegreya Sans", "Trebuchet MS", sans-serif', DISP = '"Rye", Georgia, serif';
    let PO = null, scene = null, SC = null;
    const models = {};
    if (!FLAT) {
      const prog = (() => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p)); return p; })();
      PO = { p: prog, A: {}, U: {} }; for (const a of ['aP', 'aN', 'aC', 'aT']) PO.A[a] = gl.getAttribLocation(prog, a);
      for (const u of ['uVP', 'uM', 'uLight', 'uEye', 'uFogC', 'uFogN', 'uFogF', 'uTime', 'uTint', 'uUnlit', 'uDetail']) PO.U[u] = gl.getUniformLocation(prog, u);
      gl.useProgram(prog); for (const a in PO.A) if (PO.A[a] >= 0) gl.enableVertexAttribArray(PO.A[a]);
    }
    SC = buildScene(small);
    const hAt = SC.hAt, gY = (x, z) => Math.max(hAt(x, z), WY);
    // Gang v Gang: the escape tracks, from each exit stop straight to the edge of the map and across the frame to a
    // signpost pointing the way (Mexico, Canada, San Francisco, New York)
    const EXT = {};
    { const J = root.JJG; if (J) for (const k of J.DESTS) for (const s0 of J.EXITS[k].stops) {
      const A = SP[s0], edge = J.EXITS[k].edge, d = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[edge];
      const E = edge === 'north' ? [A[0], Z0] : edge === 'south' ? [A[0], Z1] : edge === 'west' ? [X0, A[1]] : [X1, A[1]];
      const inner = resample([A, [A[0] + (E[0] - A[0]) * 0.55 + d[1] * 0.12, A[1] + (E[1] - A[1]) * 0.55 + d[0] * 0.12], E], 0.1);
      const out = [E[0] + d[0] * SC.fw * 0.85, E[1] + d[1] * SC.fw * 0.85];
      EXT[s0] = { k, name: J.EXITS[k].name, icon: J.EXITS[k].icon, inner, pts: inner.concat([out]), E, d, sign: [E[0] + d[0] * SC.fw * 0.5 - d[1] * 0.28, SC.fh, E[1] + d[1] * SC.fw * 0.5 + d[0] * 0.28], face: Math.atan2(d[0], d[1]) - Math.PI / 2 };
    } }
    const exitTrack = s0 => EXT[s0] || null;
    let exitMesh = null;
    function buildExits() {
      const b = Builder(), dark = hex('#3a1a12'), red = hex('#b0402e');
      for (const k in EXT) { const x = EXT[k]; SC.ribbon(b, x.inner, 0.15, dark, 6, 0.02); SC.ribbon(b, x.inner, 0.07, red, 5, 0.026, 9);
        const L = Math.hypot(x.pts[x.pts.length - 1][0] - x.E[0], x.pts[x.pts.length - 1][1] - x.E[1]), ang = Math.atan2(x.d[0], x.d[1]);
        b.push(M.mul(M.T(x.E[0] + x.d[0] * L / 2, SC.fh + 0.005, x.E[1] + x.d[1] * L / 2), M.Ry(ang))); b.box(0, 0, 0, 0.15, 0.012, L, dark); for (let q = -L / 2 + 0.08; q < L / 2; q += 0.16) b.box(0, 0.012, q, 0.07, 0.008, 0.08, red); b.pop(); }
      return mesh(b.data);
    }
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => (FLAT ? null : { buf: buf(new Float32Array(data)), n: data.length / 10 });
    const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    if (!FLAT) scene = { tv: buf(SC.TV), ti: buf(SC.TI, gl.ELEMENT_ARRAY_BUFFER), water: mesh(SC.water), rib: mesh(SC.rib), deco: mesh(SC.deco), town: mesh(SC.town), disc: mesh(SC.disc), frame: mesh(SC.frame) };
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    function bindMesh(b) { const A = PO.A; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); }
    function draw(m, mm, tint, unlit) { if (!m || !m.n) return; bindMesh(m.buf); gl.uniformMatrix4fv(PO.U.uM, false, mm || ID); gl.uniform4fv(PO.U.uTint, tint || WHITE); gl.uniform1f(PO.U.uUnlit, unlit || 0); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
    const LIGHT = norm([-0.75, 0.5, 0.3]);

    // ---------- camera ----------
    let vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 30, 30]; const fovy = 0.6;
    const cam = { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0 }, fitDist: 40, maxD: 70, minD: 3, user: 0, home: true };
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.2, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, Math.max(0.1, dist * 0.05), dist * 4 + 40), M.look(e, c, [0, 1, 0])) }; };
    const FIT = [[X0, 0.2, Z0], [X1, 0.2, Z0], [X1, 0.2, Z1], [X0, 0.2, Z1]];
    const portrait = () => vw / vh < 0.85;
    const defaultPitch = () => FLAT ? Math.PI / 2 - 0.001 : portrait() ? 1.0 : 0.88;
    // where a point on the screen (NDC) meets the level y = 0.2 for a given view
    function ndcToPlane(V2, nx2, ny2) { const I = M.inv(V2), a = M.ap4(I, [nx2, ny2, -1, 1]), b = M.ap4(I, [nx2, ny2, 1, 1]); const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; const t = (0.2 - A[1]) / ((B[1] - A[1]) || 1e-6); return [A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t]; }
    // the view (at a given yaw and pitch) that just holds a set of points inside the margins, centred between them
    function fitPts(P, yaw, pitch, mx, myTop, myBot, dmin, dmax) {
      let tx = 0, tz = 0; for (const q of P) { tx += q[0]; tz += q[2]; } tx /= P.length; tz /= P.length;
      let dist = 40; const lim = (V2) => { for (const p of P) { const v = M.ap4(V2, p); if (v[3] <= 0) return false; const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) return false; } return true; };
      for (let it = 0; it < 6; it++) {
        let lo = 1, hi = 400; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2; if (lim(viewMat(yaw, pitch, d, tx, tz).VP)) hi = d; else lo = d; }
        dist = clamp(hi, dmin || 0, dmax || 1e9);
        const V2 = viewMat(yaw, pitch, dist, tx, tz).VP; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of P) { const v = M.ap4(V2, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const want = ndcToPlane(V2, 0, myBot - myTop), got = ndcToPlane(V2, (x0 + x1) / 2, (y0 + y1) / 2);
        tx += got[0] - want[0]; tz += got[1] - want[1];
      }
      return { yaw, pitch, dist, tx, tz };
    }
    // home: the whole model, filling the stage. A tall screen turns the board on its side (east up, the compass shows
    // north), which makes it a third bigger on a phone. A board much wider than the stage comes a little closer,
    // trimming its far east and west edges, so there are no empty bands above and below it.
    function fit(instant) {
      const pitch = defaultPitch(), mg = vw < 600 ? 0.015 : 0.025;
      let best = fitPts(FIT, 0, pitch, mg, mg + 0.01, mg);
      if (portrait() && !FLAT) { const f = fitPts(FIT, -Math.PI / 2, pitch, mg, mg + 0.01, mg); if (f.dist < best.dist * 0.92) best = f; }
      { const V2 = viewMat(best.yaw, best.pitch, best.dist, best.tx, best.tz).VP; let y0 = 1e9, y1 = -1e9; for (const p of FIT) { const v = M.ap4(V2, p); y0 = Math.min(y0, v[1] / v[3]); y1 = Math.max(y1, v[1] / v[3]); }
        const fh = (y1 - y0) / 2, f = clamp(fh / 0.94, FLAT ? 1 : 0.84, 1); if (f < 1) best = Object.assign({}, best, { dist: best.dist * f }); }
      cam.fitDist = best.dist; cam.maxD = best.dist * 1.35; cam.minD = Math.max(1.6, best.dist * 0.08); cam.fit = best;
      if (cam.home) { Object.assign(cam.ty, best); if (instant) Object.assign(cam, { yaw: best.yaw, pitch: best.pitch, dist: best.dist, tx: best.tx, tz: best.tz }); }
    }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 5), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; VP = v.VP; IVP = M.inv(VP);
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the ground (ray march against the relief)
    function pick(sx, sy) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (d[1] >= -1e-4) return null; let t = Math.max(0, (SC.maxH + 0.5 - A[1]) / d[1]); const stp = Math.max(0.02, cam.dist * 0.003);
      let prev = t; for (let i = 0; i < 2000; i++) { const x = A[0] + d[0] * t, y = A[1] + d[1] * t, z = A[2] + d[2] * t; if (y <= gY(x, z)) { let lo = prev, hi = t; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (A[1] + d[1] * m <= gY(A[0] + d[0] * m, A[2] + d[2] * m)) hi = m; else lo = m; } return [A[0] + d[0] * hi, A[1] + d[1] * hi, A[2] + d[2] * hi]; } prev = t; t += stp; if (y < -0.5) break; }
      return null;
    }
    const clampPan = () => { cam.ty.tx = clamp(cam.ty.tx, X0 - 1, X1 + 1); cam.ty.tz = clamp(cam.ty.tz, Z0 - 1, Z1 + 1); };
    function bringIntoView(P, dist) { if (cam.user > 0) return; const p = project(P); const off = !p || p[0] < vw * 0.14 || p[0] > vw * 0.86 || p[1] < vh * 0.16 || p[1] > vh * 0.84; if (dist && cam.ty.dist > dist) { cam.home = false; cam.ty.dist = dist; } if (off || dist) { const f = { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: off ? P[0] : cam.ty.tx, tz: off ? P[2] : cam.ty.tz }; keepOnBoard(f); cam.home = false; cam.ty.tx = f.tx; cam.ty.tz = f.tz; clampPan(); } }
    // frame the action: every point in view (with room for the tags), no farther than maxF and no closer than minF
    // of the home distance; nothing moves if it's all comfortably in view already
    function showPts(P, maxF, minF, force) {
      if (!P.length || (cam.user > 0 && !force)) return;
      const top = portrait() ? Math.min(0.32, 98 / Math.max(1, vh)) : 0.14; // (Dec 25) on a phone the reports banner lies over the top of the map: a band there, with its name tag, was hidden by it
      let ok = cam.ty.dist <= cam.fitDist * maxF * 1.02;
      if (ok) for (const q of P) { const p = project(q); if (!p || p[0] < vw * 0.1 || p[0] > vw * 0.9 || p[1] < vh * top || p[1] > vh * 0.9) { ok = false; break; } }
      if (ok) return;
      const Q = P.length > 1 ? P : [[P[0][0] - 0.9, P[0][1], P[0][2] - 0.9], [P[0][0] + 0.9, P[0][1], P[0][2] + 0.9]];
      const f = fitPts(Q, cam.ty.yaw, cam.ty.pitch, 0.08, portrait() ? top : 0.13, 0.08, cam.fitDist * minF, cam.fitDist * maxF);
      const f2 = Object.assign({}, f); keepOnBoard(f2);
      for (const k of [1, 0.8, 0.6, 0.4, 0.2]) { const tx = f.tx + (f2.tx - f.tx) * k, tz = f.tz + (f2.tz - f.tz) * k, V2 = viewMat(f.yaw, f.pitch, f.dist, tx, tz).VP; let inside = true; for (const q of Q) { const v = M.ap4(V2, q), sx = v[0] / v[3], sy = v[1] / v[3]; if (v[3] <= 0 || Math.abs(sx) > 0.9 || sy > (portrait() ? 1 - 2 * top + 0.02 : 0.82) || sy < -0.9) { inside = false; break; } } if (inside) { f.tx = tx; f.tz = tz; break; } }
      cam.home = false; cam.ty.tx = f.tx; cam.ty.tz = f.tz; cam.ty.dist = f.dist; clampPan();
    }
    // a close view slides back so the screen's edges don't run far past the model onto the table
    function keepOnBoard(f) {
      const m = 0.5;
      for (let it = 0; it < 3; it++) {
        const V2 = viewMat(f.yaw, f.pitch, f.dist, f.tx, f.tz).VP; let sx = 0, sz = 0;
        for (const [a, b2] of [[0, 0.9], [0, -0.95], [-0.95, 0], [0.95, 0]]) { const w = ndcToPlane(V2, a, b2); sx += clamp(w[0], X0 - m, X1 + m) - w[0]; sz += clamp(w[1], Z0 - m, Z1 + m) - w[1]; }
        if (Math.abs(sx) + Math.abs(sz) < 0.01) break; f.tx += sx; f.tz += sz;
      }
    }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } if (!FLAT) gl.viewport(0, 0, canvas.width, canvas.height); fit(!cam.ready); cam.ready = true; }

    // ---------- the game as shown ----------
    let st = null, view = { side: null }, ui = {}, lastSeq = -1, gidSeen = null;
    const disp = []; // where each piece is drawn (stop id); Jesse is index 0 and only kept for his own side; Gang v Gang riders are 100 + r (the gang's side only)
    let lastG = 0; // the gang's own beats (st.secret.gfx), on the gang's side only
    const GG = () => !!(st && st.mode === 'gang');
    const JGm = () => root.JJG, GHm = () => root.JJGHelp;
    // the pieces to draw: the classic chase's (Jesse first) or Gang v Gang's lawmen and the riders this screen may see
    function pieceIds() { if (!st) return []; if (!GG()) return st.pieces.map((_, i) => i); const o = []; for (let i = 1; i < st.pieces.length; i++) o.push(i); for (let r = 0; r < 6; r++) if (disp[100 + r] != null || anim[100 + r]) o.push(100 + r); return o; }
    const pColor = i => (i >= 100 ? JGm().GANG[i - 100].color : i === 0 ? '#1d1d22' : st.pieces[i].color);
    const pShort = i => (i >= 100 ? JGm().GANG[i - 100].short : i === 0 ? 'Jesse' : st.pieces[i].short);
    let t = 0, last = performance.now(), frozen = false;
    const queue = []; let cur = null, curT = 0, skipAll = false;
    const anim = {}; // piece -> { x, z, face, mode, k } while it travels
    const parts = [], fxMarks = []; // particles, timed markers (bags, posters)
    const pings = []; // a tapped place on the telegraph or the log: a short pulse ring (Andy, Dec 14)
    let seqHL = null, caption = null;
    const fast = () => !!(hooks.fast && hooks.fast());
    const isJesseView = () => view.side === 'j';
    function setState(s, v, u) {
      const g = s && s.gid;
      // a lawman's screen never holds Jesse's stop, whatever it is handed
      if (s && s.secret && !(v && v.side === 'j')) { s = Object.assign({}, s); delete s.secret; }
      const prevView = view.side; view = v || { side: null }; ui = u || {};
      if (!s) { st = null; return; }
      if (g !== gidSeen || !st || (u && u.noReplay)) {
        gidSeen = g; st = s; lastSeq = s.fx.seq; lastG = s.secret && s.secret.gfx ? s.secret.gfx.seq : 0; queue.length = 0; cur = null; for (const k in anim) delete anim[k]; syncDisp(); return;
      }
      const old = st; st = s;
      // never keep drawing a rider this screen may not see (Andy, Dec 18, rule F): the other side's, or a rival gang's,
      // even while the previous screen's beats are still in the queue (a one-device hand-over)
      if (GG()) { const sec = isJesseView() ? s.secret : null; for (let r = 0; r < 6; r++) if (!sec || (sec.masked && sec.masked.includes(r))) { disp[100 + r] = null; delete anim[100 + r]; }
        hits = hits.filter(h => h.piece == null || h.piece < 100 || disp[h.piece] != null); } // and no tap target for them before the next draw
      else if (!isJesseView() && !s.reveal) { disp[0] = null; delete anim[0]; }
      if (view.side == null) { queue.length = 0; cur = null; for (const k in anim) delete anim[k]; seqHL = null; return; } // the curtain: hold what's missed for whoever comes next
      if (!GG() && view.side === 'j' && s.secret && disp[0] == null) { const pend = s.secret.fx.find(x => x.seq > lastSeq); disp[0] = pend ? pend.from : s.secret.pos; }
      // the gang's own orders (only its own screen has them): this round's, in order, before the round's public beat
      if (GG() && view.side === 'j' && s.secret && s.secret.gfx) {
        const gf = s.secret.gfx.ev.filter(e => e.gseq > lastG && e.slot >= s.slot - (s.fx.seq > lastSeq ? 1 : 0));
        for (const e of gf) enqueueG(e); lastG = s.secret.gfx.seq;
      }
      const fresh = s.fx.ev.filter(e => e.seq > lastSeq);
      if (fresh.length) { for (const e of fresh) enqueue(e, old); lastSeq = s.fx.seq; }
      if (!busy()) syncDisp();
    }
    function syncDisp() {
      if (!st) return; st.pieces.forEach((p, i) => { if (i > 0) disp[i] = p.pos; });
      if (GG()) { disp[0] = null; const sec = isJesseView() ? st.secret : null; for (let r = 0; r < 6; r++) disp[100 + r] = sec && !st.gang[r].out && !sec.away[r] && !(sec.jailed && sec.jailed[r]) ? sec.pos[r] : null; return; }
      disp[0] = isJesseView() && st.secret ? st.secret.pos : (st.reveal ? st.reveal.pos : null);
    }
    const busy = () => !!(cur || queue.length);
    const D = { pick: 0.95, route: 0.95, move: 1.5, own: 0.75, log: 1.3, rob: 2.2, show: 2.0, caught: 2.4 };
    const dur = k => (fast() ? (k === 'move' ? 0.8 : k === 'own' ? 0.5 : 0.4) : D[k]) * SPEED();
    function step(o) { o.dur = o.dur || 1; queue.push(o); }
    const seqLog = (e, stage2) => { (root.__jjSeqLog = root.__jjSeqLog || []).push({ seq: e.seq, kind: e.kind, piece: e.piece, stage: stage2, t: Date.now(), gt: t }); hooks.seq && hooks.seq({ seq: e.seq, stage: stage2, busy: true, rob: e.rob }); };
    const stopP = (id, lift) => { const [x, z] = SP[id]; return [x, gY(x, z) + (lift || 0), z]; };
    function enqueue(e, old) {
      const mine = hooks.isMine ? hooks.isMine(e) : false;
      const P = st.pieces;
      if (e.kind === 'law') {
        const pc = P[e.piece], who = pc.short, tkw = JJ.TICKETS[e.tk].toLowerCase(), path = legPath(e.tk, e.from, e.to, e.via);
        if (!mine) {
          step({ kind: 'pick', mine, dur: dur('pick'), start() { seqLog(e, 'select'); seqHL = { piece: e.piece }; cap(`${pc.name} gets ready (${tkw}).`); showPts(resample(path, 1.2).map(q => [q[0], gY(q[0], q[1]), q[1]]).concat([stopP(e.from, PK() * 1.3), stopP(e.to)]), 0.8, 0.42); }, tick() {}, end() { } });
          step({ kind: 'route', mine, dur: dur('route'), start() { seqLog(e, 'target'); seqHL = { piece: e.piece, path, to: e.to, mode: e.tk }; cap(`${who} rides to ${STOP[e.to].name} ${/^on /.test(tkw) ? tkw : 'by ' + tkw}.`); showPts([stopP(e.from, PK() * 1.3), stopP(e.to)], 0.8, 0.42); }, tick() {}, end() { } });
        }
        step({ kind: 'move', mine, dur: dur(mine ? 'own' : 'move') * clamp(polyLen(path) / 2.2, 0.8, 1.8), start() { seqLog(e, 'move'); if (!mine) seqHL = { piece: e.piece, path, to: e.to, mode: e.tk }; anim[e.piece] = { path, mode: e.tk }; }, tick(k) { const a = anim[e.piece]; if (!a) return; const q = along(path, ease(k)); a.x = q.x; a.z = q.z; a.face = q.face; a.k = k; if (!reduced && Math.random() < 0.5) dust([q.x, gY(q.x, q.z), q.z], e.tk); if (e.tk === 't' && Math.random() < 0.4) smoke([q.x, gY(q.x, q.z) + 0.5, q.z], 1); if (!mine) bringIntoView([q.x, 0, q.z]); }, end() { delete anim[e.piece]; disp[e.piece] = e.to; seqHL = null; cap(null); } });
      } else if (e.kind === 'stay') {
        if (!mine) step({ kind: 'stay', dur: dur('pick') * 0.8, start() { seqLog(e, 'select'); seqHL = { piece: e.piece }; cap(`${P[e.piece].name} can't ride anywhere and waits.`); }, tick() {}, end() { seqHL = null; cap(null); } });
      } else if (e.kind === 'jesse') {
        const sf = isJesseView() && st.secret ? st.secret.fx.find(x => x.seq === e.seq) : null;
        const word = e.tk === 'b' ? 'by a back trail' : e.tk === 'w' ? 'on foot' : 'by ' + JJ.TICKETS[e.tk].toLowerCase();
        if (sf) { // his own screen: he rides there
          const path = legPath(sf.mode, sf.from, sf.to, sf.via);
          step({ kind: 'move', mine, dur: dur(mine ? 'own' : 'move') * clamp(polyLen(path) / 2.2, 0.8, 1.8), start() { seqLog(e, 'move'); if (!mine) cap(`Jesse rides ${word} to ${STOP[sf.to].name}.`); anim[0] = { path, mode: sf.mode }; }, tick(k) { const a = anim[0]; const q = along(path, ease(k)); a.x = q.x; a.z = q.z; a.face = q.face; if (!reduced && Math.random() < 0.5) dust([q.x, gY(q.x, q.z), q.z], sf.mode); bringIntoView([q.x, 0, q.z]); }, end() { delete anim[0]; disp[0] = sf.to; cap(null); } });
        } else if (!mine) { // the posse's screens: only the travel log, unless he was seen
          step({ kind: 'log', mine, dur: dur('log'), start() { seqLog(e, 'log'); seqHL = { log: e.slot }; cap(`Round ${e.slot}: Jesse rode ${word}${e.dir != null ? ', heading ' + JJ.DIRS[e.dir] : ''}${e.double ? ' (a double ride: he rides again)' : ''}.`); hooks.logFlash && hooks.logFlash(e.slot); }, tick() {}, end() { seqHL = null; cap(null); } });
        }
        if (e.rob) step({ kind: 'rob', mine, dur: dur('rob'), start() { seqLog(e, 'rob'); const s = SC.SITE[e.rob].bank || stopP(e.rob); cam.user = 0; showPts([s], 0.5, 0.3, true); if (!e.amb) { smoke([s[0], s[1] + 0.2, s[2]], 14); fxMarks.push({ kind: 'bag', at: e.rob, t0: t, life: 3.2 }); } cap(e.amb ? `Jesse rides into the bank at ${STOP[e.rob].name}...` : (e.roll && e.roll.off ? `Telegraph! Jesse tried the bank at ${STOP[e.rob].name}: 🎲 6, and the town marshal drove him off with nothing.` : `Telegraph! The bank at ${STOP[e.rob].name} was robbed: ${e.bags} bag${e.bags > 1 ? 's' : ''} of loot.${e.roll ? ` (🎲 ${e.roll.roll}${e.roll.n ? `: officers sprang a trap, caught on ${JJ.caughtFrom(e.roll.n)}–6, and he shot his way out` : ': no officers waiting, nobody could catch him'})` : ''}`)); if (!e.amb) hooks.sound && hooks.sound('rob'); }, tick(k) { if (!e.amb && Math.random() < 0.3) { const s = SC.SITE[e.rob].bank || stopP(e.rob); smoke([s[0], s[1] + 0.2, s[2]], 1); } }, end() { cap(null); } });
        if (e.shown) step({ kind: 'show', mine, dur: dur('show'), start() { seqLog(e, 'show'); cam.user = 0; showPts([stopP(e.shown, 1)], 0.55, 0.35, true); fxMarks.push({ kind: 'poster', at: e.shown, t0: t, life: 1e9, slot: e.slot }); cap(`Show-yourself round! Jesse was seen at ${STOP[e.shown].name}.`); hooks.sound && hooks.sound('show'); hooks.poster && hooks.poster(e); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'cop') { // the posse hid an officer (Andy, Dec 18): an outlaw learns only that it happened
        step({ kind: 'show', dur: dur('pick'), start() { seqLog(e, 'cop'); cap(isJesseView() ? `The posse hid an officer somewhere (${e.n} so far). You'll only find out at a robbery.` : `${P[e.piece].name} hid an officer (${e.n} so far).`); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'ambush') { // caught in the act at a bank: the die
        step({ kind: 'caught', dur: dur('caught') * 1.3, start() { seqLog(e, 'caught'); cam.user = 0; disp[0] = e.at; showPts([stopP(e.at, 1)], 0.45, 0.3, true); for (let i = 0; i < 24; i++) spark(stopP(e.at, 0.4)); cap(`🎲 ${e.roll}! Officers sprang a trap at the bank in ${STOP[e.at].name}: ${e.n} hidden officer${e.n > 1 ? 's were' : ' was'} waiting (caught on ${JJ.caughtFrom(e.n)}–6). Caught in the act.`); hooks.sound && hooks.sound('caught'); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'gang') { // Gang v Gang: the gang's whole round, as the travel log, the telegraph and the sightings
        const H = GHm();
        if (!isJesseView()) step({ kind: 'log', mine, dur: dur('log'), start() { seqLog(e, 'log'); seqHL = { log: e.slot }; cap(H.roundFlow(e, st, 'l').text + '.'); hooks.logFlash && hooks.logFlash(e.slot); }, tick() {}, end() { seqHL = null; cap(null); } });
        for (const x of e.robs) if (!isJesseView()) step({ kind: 'rob', mine, dur: dur('rob'), start() { seqLog(Object.assign({}, e, { rob: x.stop, bags: x.bags }), 'rob'); const s2 = (SC.SITE[x.stop] && SC.SITE[x.stop].bank) || stopP(x.stop); cam.user = 0; showPts([s2], 0.5, 0.3, true); smoke([s2[0], s2[1] + 0.2, s2[2]], 14); fxMarks.push({ kind: 'bag', at: x.stop, t0: t, life: 3.2 }); cap(H.robFlow(x, st) + '.'); hooks.sound && hooks.sound('rob'); }, tick() { if (Math.random() < 0.3) { const s2 = stopP(x.stop); smoke([s2[0], s2[1] + 0.2, s2[2]], 1); } }, end() { cap(null); } });
        if ((e.jailed && e.jailed.length) || (e.brk && e.brk.length) || (e.released && e.released.length)) { const at = [...(e.jailed || []).map(x => x.at), ...(e.brk || []).map(x => x.at), ...(e.released || []).map(x => x.at)]; step({ kind: 'show', mine, dur: dur('show'), start() { seqLog(e, 'jail'); cam.user = 0; showPts(at.map(x => stopP(x, 1)), 0.5, 0.32, true); const L0 = H.jailNews(e, st); cap(L0.join('. ') + '.'); }, tick() {}, end() { cap(null); } }); }
        if (e.shown.length) step({ kind: 'show', mine, dur: dur('show'), start() { seqLog(e, 'show'); cam.user = 0; showPts(e.shown.map(x => stopP(x, 1)), 0.6, 0.35, true); cap(`Show-yourself round! ${e.shown.length === 1 ? 'A rider was' : e.shown.length + ' riders were'} seen at ${e.shown.map(x => STOP[x].name).join(', ')}. Nobody can say who.`); hooks.sound && hooks.sound('show'); hooks.poster && hooks.poster(e); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'caught' && GG()) {
        step({ kind: 'caught', dur: dur('caught'), start() { seqLog(e, 'caught'); cam.user = 0; showPts([stopP(e.at, 1)], 0.45, 0.3, true); for (let i = 0; i < 24; i++) spark(stopP(e.at, 0.4)); cap(GHm().caughtText(e, st)); for (const r of e.who) { disp[100 + r] = null; delete anim[100 + r]; } hooks.sound && hooks.sound('caught'); }, tick() {}, end() { cap(null); } });
        if (e.jesseAt && !isJesseView()) step({ kind: 'show', dur: dur('show'), start() { seqLog(e, 'jesse'); showPts([stopP(e.jesseAt, 1)], 0.5, 0.32, true); cap(`They talked: Jesse James is at ${STOP[e.jesseAt].name} right now!`); hooks.sound && hooks.sound('show'); }, tick() {}, end() { cap(null); } });
        if (e.bobAt && !isJesseView()) step({ kind: 'show', dur: dur('show'), start() { seqLog(e, 'jesse'); showPts([stopP(e.bobAt, 1)], 0.5, 0.32, true); cap(`They talked: Bob Younger is at ${STOP[e.bobAt].name} right now!`); hooks.sound && hooks.sound('show'); }, tick() {}, end() { cap(null); } }); // (Dec 20) a caught Younger gives up Bob
      } else if (e.kind === 'witness' && GG()) { // a lawman's witnesses (Andy, Dec 13): the town, then an arrow each way they rode
        step({ kind: 'show', dur: dur('show') * 0.8, start() { seqLog(e, 'witness'); cap(GHm().witnessText(e, st) + '.'); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'story' && GG()) { // (Dec 20) a witness's story in the Gazette (true or bought: nobody can tell)
        const DW = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
        step({ kind: 'show', dur: dur('show') * 0.8, start() { seqLog(e, 'witness'); showPts([stopP(e.at, 1)], 0.5, 0.32, true); cap(`📰 Extra! A witness at ${STOP[e.at].name} tells the Gazette ${e.n === 1 ? 'a rider' : e.n + ' riders'} rode out ${DW[e.dir]}.`); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'closed' && GG()) { // a lawman rode onto a safehouse and closed it down (Andy, Dec 14)
        step({ kind: 'show', dur: dur('show') * 0.9, start() { seqLog(e, 'closed'); cam.user = 0; showPts([stopP(e.at, 1)], 0.5, 0.32, true); for (let i = 0; i < 14; i++) spark(stopP(e.at, 0.4)); cap(`${P[e.by].name} found a gang safehouse at ${STOP[e.at].name} and closed it down.`); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'over' && GG()) {
        step({ kind: 'over', dur: 0.3, start() {}, tick() {}, end() {} });
      } else if (e.kind === 'caught' || e.kind === 'trapped') {
        step({ kind: 'caught', dur: dur('caught'), start() { seqLog(e, 'caught'); cam.user = 0; disp[0] = e.at; showPts([stopP(e.at, 1)], 0.45, 0.3, true); for (let i = 0; i < 24; i++) spark(stopP(e.at, 0.4)); cap(e.kind === 'caught' ? `${P[e.piece].name} caught Jesse James at ${STOP[e.at].name}!` : `Jesse is boxed in at ${STOP[e.at].name}!`); hooks.sound && hooks.sound('caught'); }, tick() {}, end() { cap(null); } });
      } else if (e.kind === 'over') {
        step({ kind: 'over', dur: 0.3, start() { disp[0] = e.at; }, tick() {}, end() {} });
      }
    }
    // Gang v Gang, the gang's own screen: one order (a band's ride, a robbery, a stash, an escape) as beats
    function enqueueG(e) {
      if (e.kind === 'bribe') { const G0 = st.gang, BW = { hush: 'paid the witnesses to keep quiet', lie: 'paid a witness to tell the Gazette a false story', train: 'bribed a conductor (+1 train ride each)', stage: 'bribed a stage driver (+1 stagecoach ride each)', fresh: 'paid for fresh horses (+1 double ride each)' }; step({ kind: 'show', dur: dur('pick') * 0.8, start() { showPts([stopP(e.at, 0.5)], 0.5, 0.3, true); cap(`💵 ${e.who.map(r => G0[r].short).join(', ')} ${BW[e.bribe] || 'paid a bribe'} in ${STOP[e.at].name}: $${e.cost}.`); }, tick() {}, end() { cap(null); } }); return; } // (Dec 20)
      if (e.kind === 'give') { const G0 = st.gang; step({ kind: 'show', dur: dur('pick') * 0.8, start() { cap(`💰 ${G0[e.from].short} gave ${G0[e.to].short} $${e.n}.`); }, tick() {}, end() { cap(null); } }); return; } // sharing gold (Dec 18)
      if (!e.legs) return; // a horse stolen or bought: its words come with the order that rides it
      const mine = hooks.isMineG ? hooks.isMineG(e) : false, H = GHm(), names = H.names(st, e.who), ids = e.who.map(r => 100 + r);
      e.legs.forEach((L, li) => {
        const path = legPath(L.mode, L.from, L.to, L.via), tkw = L.tk === 'b' ? 'a back trail' : JJ.TICKETS[L.mode].toLowerCase();
        if (!mine && li === 0) {
          step({ kind: 'pick', mine, dur: dur('pick'), start() { hooks.seq && hooks.seq({ gseq: e.gseq, stage: 'select', busy: true }); seqHL = { pieces: ids }; cap(`${names} ${e.who.length === 1 ? 'gets' : 'get'} ready (${tkw}).`); showPts([stopP(L.from, PK() * 1.3), stopP(L.to)], 0.8, 0.42); }, tick() {}, end() {} });
          step({ kind: 'route', mine, dur: dur('route'), start() { seqHL = { pieces: ids, path, to: L.to, mode: L.tk === 'b' ? 'b' : L.mode }; cap(`${names} ${e.who.length === 1 ? 'rides' : 'ride'} to ${STOP[L.to].name} ${/^on /.test(tkw) ? tkw : 'by ' + tkw}.`); }, tick() {}, end() {} });
        }
        step({ kind: 'move', mine, dur: dur(mine ? 'own' : 'move') * clamp(polyLen(path) / 2.2, 0.8, 1.8), start() { hooks.seq && hooks.seq({ gseq: e.gseq, leg: li, stage: 'move', busy: true }); if (!mine) seqHL = { pieces: ids, path, to: L.to, mode: L.mode }; e.who.forEach((r, k) => { anim[100 + r] = { path, mode: L.mode, k: 0, lag: k * 0.06 }; }); },
          tick(k) { for (const r of e.who) { const a = anim[100 + r]; if (!a) continue; const q = along(path, ease(clamp(k - a.lag, 0, 1) / (1 - a.lag))); a.x = q.x; a.z = q.z; a.face = q.face; } const q = along(path, ease(k)); if (!reduced && Math.random() < 0.5) dust([q.x, gY(q.x, q.z), q.z], L.mode); if (L.mode === 't' && Math.random() < 0.4) smoke([q.x, gY(q.x, q.z) + 0.5, q.z], 1); bringIntoView([q.x, 0, q.z]); },
          end() { for (const r of e.who) { delete anim[100 + r]; disp[100 + r] = L.to; } seqHL = null; cap(null); } });
        if (L.rob) step({ kind: 'rob', mine, dur: dur('rob'), start() { hooks.seq && hooks.seq({ gseq: e.gseq, leg: li, stage: 'rob', busy: true }); const s2 = (SC.SITE[L.to] && SC.SITE[L.to].bank) || stopP(L.to); cam.user = 0; showPts([s2], 0.5, 0.3, true); smoke([s2[0], s2[1] + 0.2, s2[2]], 14); fxMarks.push({ kind: 'bag', at: L.to, t0: t, life: 3.2 }); cap(H.robText ? H.robText(L.rob, st) : `${H.names(st, L.rob.crew)} rob the ${H.JOBWORD[L.rob.kind]} at ${STOP[L.to].name}: ${L.rob.bags} bags.`); hooks.sound && hooks.sound('rob'); }, tick() {}, end() { cap(null); } });
        if (L.brk) step({ kind: 'rob', mine, dur: dur('rob'), start() { hooks.seq && hooks.seq({ gseq: e.gseq, leg: li, stage: 'brk', busy: true }); const s2 = stopP(L.to); cam.user = 0; showPts([s2], 0.5, 0.3, true); smoke([s2[0], s2[1] + 0.2, s2[2]], 10); cap(H.brkText(L.brk, st)); }, tick() {}, end() { cap(null); } });
        if (L.stash) step({ kind: 'stash', mine, dur: dur('rob') * 0.9, start() { hooks.seq && hooks.seq({ gseq: e.gseq, leg: li, stage: 'stash', busy: true }); showPts([stopP(L.to, 0.5)], 0.5, 0.3, true); fxMarks.push({ kind: 'stash', at: L.to, t0: t, life: 2.4 }); cap(`Stashed $${L.stash.bags.toLocaleString('en-US')} at the safehouse${L.stash.target ? ` (fund $${L.stash.after.toLocaleString('en-US')}${L.stash.open ? '' : ` of $${L.stash.target.toLocaleString('en-US')}`})` : ''}.${L.stash.dest ? ` Fares out to ${JGm().EXITS[L.stash.dest].name}!` : ''}`); }, tick() {}, end() { cap(null); } });
        if (L.away) step({ kind: 'away', mine, dur: dur('move') * 1.3, start() { hooks.seq && hooks.seq({ gseq: e.gseq, leg: li, stage: 'away', busy: true }); const ex = exitTrack(L.to); for (const r of L.away) anim[100 + r] = { path: ex ? ex.pts : [SP[L.to], SP[L.to]], mode: 'h', k: 0, lag: 0 }; cap(`${H.names(st, L.away)} ${L.away.length === 1 ? 'rides' : 'ride'} out along the track to ${ex ? ex.name : 'the border'}!`); hooks.sound && hooks.sound('show'); },
          tick(k) { for (const r of L.away) { const a = anim[100 + r]; if (!a) continue; const q = along(a.path, ease(k)); a.x = q.x; a.z = q.z; a.face = q.face; a.y = q.y; } }, end() { for (const r of L.away) { delete anim[100 + r]; disp[100 + r] = null; } cap(null); } });
      });
    }
    function cap(text) { caption = text; hooks.caption && hooks.caption(text); }
    function part(P, V, life, kind, size) { if (parts.length > 500) return; parts.push({ P: P.slice(), V, life: 0, max: life, kind, size }); }
    function dust(P, mode) { part([P[0] + (Math.random() - 0.5) * 0.1, P[1] + 0.02, P[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.15, 0.1 + Math.random() * 0.1, (Math.random() - 0.5) * 0.15], 0.9, mode === 'r' ? 'foam' : 'dust', 0.05 + Math.random() * 0.04); }
    function smoke(P, n) { for (let i = 0; i < n; i++) part([P[0] + (Math.random() - 0.5) * 0.1, P[1], P[2] + (Math.random() - 0.5) * 0.1], [0.08 + (Math.random() - 0.5) * 0.08, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.08], 2.2, 'smoke', 0.06 + Math.random() * 0.05); }
    function spark(P) { const a = Math.random() * TAU, v = 0.4 + Math.random() * 0.7; part(P.slice(), [Math.cos(a) * v, 0.5 + Math.random() * 0.8, Math.sin(a) * v], 0.9, 'spark', 0.03); }

    // ambient: trains running their lines, the riverboat on the Missouri
    const TRS = 0.5, trains = [...ROUTE.t.values()].map((r, i) => ({ r, len: polyLen(r), u: (i * 0.37) % 1, dir: i % 2 ? 1 : -1, sp: 0.35 + (i % 3) * 0.08, col: ['#b03a2e', '#2e5a8a', '#3a6a3a'][i % 3] })).filter((x, i) => i % 2 === 0);
    const boat = { r: MO, len: polyLen(MO), u: 0.3, dir: 1 };
    // stagecoaches on a few stage roads, running between their stations
    const coaches = [...ROUTE.s.values()].filter(r => polyLen(r) > 2.2).filter((r, i) => i % 9 === 3).slice(0, 7).map((r, i) => ({ r, len: polyLen(r), u: (i * 0.29) % 1, dir: i % 2 ? 1 : -1, sp: 0.3 }));

    // ---------- frame ----------
    let lastErr = null;
    function frame(now) {
      const raw = Math.max(0, Math.min(0.05, (now - last) / 1000)), dt = frozen ? 0 : raw; last = Math.max(last, now); t += dt;
      try {
        for (let g = 0, first = true; g < 300; g++, first = false) {
          if (!cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
          if (cur) { if (skipAll && !frozen) curT = cur.dur; else if (first && !frozen) curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length) { skipAll = false; seqHL = null; syncDisp(); hooks.seq && hooks.seq({ busy: false }); hooks.idle && hooks.idle(); if (pendFocus && !queue.length && !cur) { const id = pendFocus; pendFocus = null; doFocus(id); } } } }
          if (!skipAll || frozen || (!cur && !queue.length)) break;
        }
        if (cam.user > 0) cam.user -= raw;
        for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'spark') q.V[1] -= 2.5 * dt; else { q.V[0] *= 0.98; q.V[2] *= 0.98; } if (q.life > q.max) parts.splice(i, 1); }
        for (const tr of trains) { tr.u += tr.dir * dt * tr.sp / tr.len; if (tr.u > 1 || tr.u < 0) { tr.dir *= -1; tr.u = clamp(tr.u, 0, 1); } if (!reduced && Math.random() < dt * 6) { const q = along(tr.r, tr.u); smoke([q.x, gY(q.x, q.z) + 0.3, q.z], 1); } }
        for (const co of coaches) { co.u += co.dir * dt * co.sp / co.len; if (co.u > 0.97 || co.u < 0.03) { co.dir *= -1; co.u = clamp(co.u, 0.03, 0.97); } if (!reduced && Math.random() < dt * 3) { const q = along(co.r, co.u); dust([q.x, gY(q.x, q.z), q.z], 's'); } }
        boat.u += boat.dir * dt * 0.12 / boat.len; if (boat.u > 0.97 || boat.u < 0.03) boat.dir *= -1;
        updateCam(raw); updPK();
        if (FLAT) drawFlat(); else render3D();
        render2D();
      } catch (err) { if (!lastErr) { lastErr = err; console.error(err); } }
      root.requestAnimationFrame(frame);
    }
    // pieces read at every zoom: about 54 px tall on a desktop and 42 on a phone, never smaller than true model scale
    let pkS = 1.6; const PK = () => pkS;
    function updPK() { const p = project([cam.tx, 0.4, cam.tz]); if (p) pkS = clamp((vw < 600 ? 42 : 54) / 1.12 / p[2], 0.6, 3.4); }
    function piecePos(i) {
      const a = anim[i]; if (a && a.x != null) return { x: a.x, z: a.z, y: a.x < X0 || a.x > X1 || a.z < Z0 || a.z > Z1 ? SC.fh : null, face: a.face, moving: true, mode: a.mode };
      const s = disp[i]; if (!s) return null; let [x, z] = SP[s];
      if (i >= 100) { // a band: its riders stand in a little ring around the stop, so each one shows
        const band = []; for (let r = 0; r < 6; r++) if (disp[100 + r] === s && !anim[100 + r]) band.push(100 + r);
        if (band.length > 1) { const k = band.indexOf(i), n = band.length, R2 = PK() * (n === 2 ? 0.26 : 0.34), an = cam.yaw + k / n * TAU + 0.6; x += Math.cos(an) * R2; z += Math.sin(an) * R2; }
      }
      return { x, z, face: cam.yaw + Math.PI + 0.5, moving: false };
    }
    function frameUniforms() {
      const U = PO.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, [0.86, 0.62, 0.48]); gl.uniform1f(U.uFogN, cam.dist * 0.9); gl.uniform1f(U.uFogF, cam.dist * 2.6); gl.uniform1f(U.uDetail, clamp(1.6 - cam.dist / (cam.fitDist * 0.6), 0.2, 1));
    }
    function riderMesh(i) {
      if (i >= 100 && st && st.secret && JGm().mtOf && !JGm().mtOf(st.secret, i - 100)) { const G2 = JGm().GANG[i - 100]; // on foot (Dec 20)
        return i === 100 ? model('jessefoot', () => walkerModel('#2a2a30', '#141416', { bandana: '#c0281f', base: '#2a1a14' })) : model('gangfoot' + i, () => walkerModel(G2.color, '#1a1410', { bandana: G2.band, base: '#2a1a14' })); }
      if (i >= 100) { const G2 = JGm().GANG[i - 100]; if (i === 100) return riderMesh(0); return model('gang' + i, () => riderModel(G2.color, '#1a1410', ['#8a5a36', '#3a2a20', '#b07a48', '#6a4a30', '#d8c8a8', '#5a3a26'][i - 100], { bandana: G2.band, base: '#2a1a14', blanket: G2.color })); }
      if (i === -1) return model('outlaw', () => riderModel('#5a4a3c', '#241a12', '#4a3426', { base: '#7a6a58', bandana: '#3a3028', blanket: '#5a4a3c' }));
      if (i === 0) return model('jesse', () => riderModel('#2a2a30', '#141416', '#1e1a18', { bandana: '#c0281f', base: '#2a1a14', blanket: '#a8382c' }));
      const p = st.pieces[i]; return model('r' + i + p.color, () => riderModel(p.color, ['#3a2c22', '#e8dcc0', '#5a4632', '#2a2a2a', '#8a6a44'][i % 5], ['#8a5a36', '#d8c8a8', '#5a3a26', '#b07a48', '#7a7a7a'][i % 5], { badge: true, base: p.color, blanket: '#e8dcc0' }));
    }
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      frameUniforms();
      draw(scene.frame);
      bindMesh(scene.tv); gl.uniformMatrix4fv(PO.U.uM, false, ID); gl.uniform4fv(PO.U.uTint, WHITE); gl.uniform1f(PO.U.uUnlit, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, scene.ti); gl.drawElements(gl.TRIANGLES, SC.tn, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); draw(scene.rib); gl.polygonOffset(-2, -4); draw(scene.disc); gl.disable(gl.POLYGON_OFFSET_FILL);
      draw(scene.deco); draw(scene.town);
      // ambient trains and the riverboat
      for (const tr of trains) { const q = along(tr.r, tr.u), face = q.face + (tr.dir < 0 ? Math.PI : 0), y = gY(q.x, q.z) + 0.02; draw(model('loco' + tr.col, () => locoModel(tr.col)), M.mul(M.T(q.x, y, q.z), M.mul(M.Ry(face), M.S(TRS)))); for (let c = 1; c <= 3; c++) { const q2 = along(tr.r, tr.u - tr.dir * (0.66 + (c - 1) * 0.52) / tr.len); draw(model('car' + (c % 2), () => carModel(c % 2 ? '#7a4a2a' : '#5a6a3a')), M.mul(M.T(q2.x, gY(q2.x, q2.z) + 0.02, q2.z), M.mul(M.Ry(q2.face), M.S(TRS)))); } }
      for (const co of coaches) { const q = along(co.r, co.u); draw(model('coachA', () => coachModel('#b8382c')), M.mul(M.T(q.x, gY(q.x, q.z) + 0.03, q.z), M.mul(M.Ry(q.face + (co.dir < 0 ? Math.PI : 0)), M.S(0.48)))); }
      { const q = along(boat.r, boat.u); draw(model('boat', boatModel), M.mul(M.T(q.x, WY, q.z), M.mul(M.Ry(q.face + (boat.dir < 0 ? Math.PI : 0)), M.S(0.5)))); }
      // water on top, with blending
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1); draw(scene.water); gl.disable(gl.POLYGON_OFFSET_FILL);
      if (!st) { gl.disable(gl.BLEND); return; }
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), s = PK();
      gl.depthMask(false);
      // the posse's reckoning: a faint cloud over every stop he could be on
      if (ui.cloud && !isJesseView()) for (const [x, w] of ui.cloud) { const [px, pz] = SP[x]; draw(model('blob', blobModel), M.mul(M.T(px, gY(px, pz) + 0.035, pz), M.S(0.22 + 0.25 * Math.sqrt(w))), [0.85, 0.2, 0.15, clamp(0.25 + w * 2, 0.25, 0.7)], 2); }
      // legal destinations: rings in the colour of the travel
      if (ui.dests) for (const d of ui.dests) { const [px, pz] = SP[d.to], c = hex(MODE_COL[d.modes[0]] || '#ffd36b'); draw(model('ring', () => ringModel(0.2, 0.34)), M.mul(M.T(px, gY(px, pz) + 0.04, pz), M.S(1 + 0.15 * pulse)), c.concat(0.7 + 0.3 * pulse), 1);
        const m2 = waysOf(d); if (m2.length > 1) draw(model('ring2', () => ringModel(0.1, 0.17)), M.mul(M.T(px, gY(px, pz) + 0.045, pz), M.S(1 + 0.1 * pulse)), hex(MODE_COL[m2[1]]).concat(0.95), 1); } // a second way in: an inner ring
      if (ui.target) { const [px, pz] = SP[ui.target]; draw(model('dring', () => ringModel(0.22, 0.3, 30, true)), M.mul(M.T(px, gY(px, pz) + 0.05, pz), M.Ry(t)), [1, 0.95, 0.8, 1], 1); }
      if (ui.lastSeen) { const [px, pz] = SP[ui.lastSeen]; draw(model('sring', () => ringModel(0.2, 0.26, 30, true)), M.mul(M.T(px, gY(px, pz) + 0.045, pz), M.Ry(-t * 0.5)), [0.95, 0.35, 0.2, 0.85], 1); }
      // blob shadows under the pieces
      const drawn = [];
      for (const i of pieceIds()) { if (i === 0 && disp[0] == null && !anim[0]) continue; const pp = piecePos(i); if (!pp) continue; const yy = pp.y != null ? pp.y : gY(pp.x, pp.z); pp.yy = yy; drawn.push([i, pp]); draw(model('blob', blobModel), M.mul(M.T(pp.x, yy + 0.03, pp.z), M.S(s * (i >= 100 ? 0.45 : 0.55))), [0.05, 0.03, 0.02, 0.45], 2); }
      // selection rings
      for (const [i, pp] of drawn) {
        const sel = ui.sel === i || (ui.selG && ui.selG.includes(i)) || (seqHL && (seqHL.piece === i || (seqHL.pieces && seqHL.pieces.includes(i)))), mine = ui.mine && ui.mine.includes(i);
        if (!sel && !mine) continue; const col = i === 0 || i >= 100 ? [0.95, 0.85, 0.6] : hex(st.pieces[i].color);
        draw(model('pring', () => ringModel(0.5, 0.62)), M.mul(M.T(pp.x, pp.yy + 0.04, pp.z), M.S(s * (i >= 100 ? 0.8 : 1) * (sel ? 1 + 0.08 * pulse : 0.9))), (sel ? [1, 0.95, 0.75] : col).concat(sel ? 1 : 0.7), 1);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
      // the pieces
      for (const [i, pp] of drawn) {
        const y = pp.yy, lift = seqHL && (seqHL.piece === i || (seqHL.pieces && seqHL.pieces.includes(i))) && cur && cur.kind === 'pick' ? 0.12 * Math.sin(Math.min(1, curT / cur.dur) * Math.PI) * 2 : 0;
        const gal = pp.moving ? (pp.mode === 'w' ? Math.abs(Math.sin(t * 7)) * 0.03 : Math.abs(Math.sin(t * 14)) * 0.07) : 0;
        const base = M.mul(M.T(pp.x, y + 0.08 * s + lift + gal * s, pp.z), M.mul(M.Ry(pp.face), M.S(s)));
        const vbase = sc => M.mul(M.T(pp.x, y + 0.03 + gal * s * 0.3, pp.z), M.mul(M.Ry(pp.face), M.S(s * sc)));
        if (pp.moving && pp.mode === 's') draw(model('coach' + i, () => coachModel(pColor(i))), vbase(0.62));
        else if (pp.moving && pp.mode === 't') { const vb = vbase(0.5); draw(model('locoP' + i, () => locoModel(pColor(i))), vb); draw(model('car1', () => carModel('#7a4a2a')), M.mul(vb, M.T(0, 0, -1.05))); }
        else if (pp.moving && pp.mode === 'r') draw(model('boat', boatModel), M.mul(M.T(pp.x, WY, pp.z), M.mul(M.Ry(pp.face), M.S(s * 0.7))));
        else draw(riderMesh(i), M.mul(i >= 100 && !pp.moving ? M.mul(base, M.S(0.86)) : base, M.Rx(pp.moving && pp.mode !== 'w' ? Math.sin(t * 14) * 0.06 : 0)));
      }
      if (GG()) drawGang3D(s, pulse);
      // markers: loot bags rising from a robbed bank, wanted posters where he was seen
      for (let i = fxMarks.length - 1; i >= 0; i--) {
        const m = fxMarks[i], a = (t - m.t0) / m.life; if (a > 1) { fxMarks.splice(i, 1); continue; }
        const [px, pz] = SP[m.at], y = gY(px, pz);
        if (m.kind === 'bag') draw(model('bag', bagModel), M.mul(M.T(px + 0.2, y + 0.3 + easeOut(Math.min(1, a * 2)) * 0.5, pz - 0.2), M.mul(M.Ry(t * 2), M.S(s * 0.9))));
      }
      if (ui.poster && st) { const [px, pz] = SP[ui.poster]; draw(model('poster', posterModel), M.mul(M.T(px - 0.28, gY(px, pz), pz + 0.05), M.mul(M.Ry(cam.yaw), M.S(s * 0.8)))); }
      // particles
      gl.enable(gl.BLEND); gl.depthMask(false);
      for (const q of parts) { const a = 1 - q.life / q.max, col = q.kind === 'smoke' ? [0.78, 0.74, 0.7, 0.3 * a] : q.kind === 'spark' ? [1, 0.8, 0.3, a] : q.kind === 'foam' ? [0.9, 0.92, 0.9, 0.5 * a] : [0.72, 0.6, 0.42, 0.5 * a]; const sz = q.size * (q.kind === 'smoke' ? 1 + q.life * 1.2 : 1) * (q.kind === 'spark' ? 1 : s * 1.1); draw(model('puff', () => { const b = Builder(); b.ball(0, 0, 0, 1, [1, 1, 1], 6, 4); return b.data; }), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(sz)), col, 1); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // Gang v Gang on the board: the escape tracks and signposts, the jobs (a parked stagecoach, an express train at the
    // platform, a strongbox at the bank), the gang's safehouses (their screen only), the riders seen (unnamed) and the
    // poster where a caught rider said Jesse was
    const routeFrom = (m, a) => { for (const [k2, r] of ROUTE[m]) { const [x, y] = k2.split('-').map(Number); if (x === a || y === a) return routePts(m, a, x === a ? y : x); } return null; };
    function jobPose(j) {
      const [cx, cz] = SP[j.stop];
      if (j.kind === 'train') { const r = routeFrom('t', j.stop); if (r) { const q = along(r, Math.min(0.5, 0.55 / Math.max(0.6, polyLen(r)))); return { x: q.x, z: q.z, face: q.face }; } }
      if (j.kind === 'coach') { const r = routeFrom('s', j.stop); if (r) { const q = along(r, Math.min(0.45, 0.42 / Math.max(0.6, polyLen(r)))); return { x: q.x, z: q.z, face: q.face }; } }
      const b = SC.SITE[j.stop] && SC.SITE[j.stop].bank; if (b) return { x: b[0] + 0.16, z: b[2] + 0.18, face: 0.4 };
      return { x: cx + 0.3, z: cz + 0.22, face: 0.6 };
    }
    function drawGang3D(s, pulse) {
      if (!exitMesh) exitMesh = buildExits();
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -3); draw(exitMesh); gl.disable(gl.POLYGON_OFFSET_FILL);
      for (const k in EXT) { const x = EXT[k]; draw(model('sign', signModel), M.mul(M.T(x.sign[0], x.sign[1], x.sign[2]), M.mul(M.Ry(x.face), M.S(0.62)))); }
      for (const j of st.jobs || []) {
        const P = jobPose(j), y = gY(P.x, P.z), dim = j.robbed ? [0.5, 0.47, 0.45, 1] : WHITE;
        if (j.kind === 'coach') draw(model('coachJ', () => coachModel('#c9a24a')), M.mul(M.T(P.x, y + 0.02, P.z), M.mul(M.Ry(P.face), M.S(0.5))), dim);
        else if (j.kind === 'train') { const base = M.mul(M.T(P.x, y + 0.02, P.z), M.mul(M.Ry(P.face), M.S(0.48))); draw(model('locoJ', () => locoModel('#2e5a8a')), base, dim); draw(model('carJ', () => carModel('#c9a24a')), M.mul(base, M.T(0, 0, -1.05)), dim); }
        else draw(model('chest', chestModel), M.mul(M.T(P.x, y, P.z), M.mul(M.Ry(P.face), M.S(0.7))), dim);
        if (j.robbed && Math.random() < 0.03 && !reduced) smoke([P.x, y + 0.25, P.z], 1);
      }
      if (ui.safe) for (const sid of ui.safe) { const [x0, z0] = SP[sid], x = x0 + 0.34, z = z0 - 0.26, y = gY(x, z); const mm = M.mul(M.T(x, y - 0.01, z), M.mul(M.Ry(0.5), M.S(0.85)));
        draw(model('cabin', cabinModel), mm); draw(model('cwin', windowModel), mm, [1, 0.78 + 0.12 * pulse, 0.38, 1], 1); if (!reduced && Math.random() < 0.05) smoke([x + 0.05, y + 0.45, z - 0.02], 1); }
      if (ui.sights) for (const sg of ui.sights) { const [x0, z0] = SP[sg.stop], x = x0 + (sg.k || 0) * 0.3 * s, y = gY(x, z0); draw(model('blob', blobModel), M.mul(M.T(x, y + 0.03, z0), M.S(s * 0.5)), [0.05, 0.03, 0.02, 0.4], 2); draw(riderMesh(-1), M.mul(M.T(x, y + 0.08 * s, z0), M.mul(M.Ry(cam.yaw + Math.PI + 0.5), M.S(s * 0.92))), [0.92, 0.88, 0.84, 1]); }
      if (ui.bobSeen) { const [px, pz] = SP[ui.bobSeen.stop]; draw(model('poster', posterModel), M.mul(M.T(px - 0.28, gY(px, pz), pz + 0.05), M.mul(M.Ry(cam.yaw), M.S(s * 0.8)))); }
      if (ui.jesseSeen) { const [px, pz] = SP[ui.jesseSeen.stop]; draw(model('poster', posterModel), M.mul(M.T(px - 0.28, gY(px, pz), pz + 0.05), M.mul(M.Ry(cam.yaw), M.S(s * 0.8)))); }
      for (const m of fxMarks) if (m.kind === 'stash') { const a = (t - m.t0) / m.life, [x0, z0] = SP[m.at]; draw(model('bag', bagModel), M.mul(M.T(x0 + 0.34, gY(x0, z0) + 0.9 - easeOut(Math.min(1, a * 1.4)) * 0.7, z0 - 0.26), M.mul(M.Ry(t * 2), M.S(s * 0.8)))); }
    }

    // ---------- the flat fallback (no WebGL): a top-down map ----------
    let flatImg = null;
    function drawFlat() {
      // the flat view uses the same camera, looking straight down
      cam.ty.pitch = cam.pitch = Math.PI / 2 - 0.001; cam.ty.yaw = cam.yaw = 0;
      if (!flatImg) {
        flatImg = document.createElement('canvas'); const S = 30; flatImg.width = BW * S; flatImg.height = BH * S; const g = flatImg.getContext('2d');
        const id = g.createImageData(flatImg.width, flatImg.height);
        for (let y = 0; y < flatImg.height; y += 1) for (let x = 0; x < flatImg.width; x++) { const wx = X0 + x / S, wz = Z0 + y / S, r = relief(wx, wz), c = mix(mix(hex('#c4ad66'), hex('#86a052'), x / flatImg.width * 0.6 + 0.2), hex('#4d6a36'), clamp(r.wet + r.oz * 0.5, 0, 0.8)), sh = 0.85 + r.h * 0.6, o = (y * flatImg.width + x) * 4; id.data[o] = c[0] * 255 * sh; id.data[o + 1] = c[1] * 255 * sh; id.data[o + 2] = c[2] * 255 * sh; id.data[o + 3] = 255; }
        g.putImageData(id, 0, 0);
        const L = (pts, w, col, dash) => { g.beginPath(); pts.forEach((p, i) => { const X = (p[0] - X0) * S, Y = (p[1] - Z0) * S; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
        for (const R of RIV) L(R.pts, R.big ? 8 : 4, '#4a7a8a');
        for (const r of ROUTE.h.values()) L(r, 1.5, '#e0cc98', [5, 4]);
        for (const r of ROUTE.s.values()) L(r, 3.5, '#7b5d3c');
        for (const r of ROUTE.t.values()) { L(r, 5, '#3a3c40'); L(r, 2, '#d8d0c0', [3, 5]); }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#3b281a'; ctx.fillRect(0, 0, vw, vh);
      const a = project([X0, 0, Z0]), b = project([X1, 0, Z1]); if (a && b) ctx.drawImage(flatImg, a[0], a[1], b[0] - a[0], b[1] - a[1]);
      if (!st) return;
      const pr = id2 => project([SP[id2][0], 0, SP[id2][1]]);
      if (ui.cloud && !isJesseView()) for (const [x, w] of ui.cloud) { const p = pr(x); if (!p) continue; ctx.fillStyle = `rgba(200,50,40,${clamp(0.2 + w * 2, 0.2, 0.6)})`; ctx.beginPath(); ctx.arc(p[0], p[1], 12 + 14 * Math.sqrt(w), 0, TAU); ctx.fill(); }
      for (const i of pieceIds()) { const pp = piecePos(i); if (!pp) continue; const p = project([pp.x, 0, pp.z]); if (!p) continue; ctx.fillStyle = pColor(i); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p[0], p[1] - 12, 11, 0, TAU); ctx.fill(); ctx.stroke(); }
    }

    // the end of the chase: the whole path of every rider but Jesse's own (his is drawn on top, with round numbers)
    function endTrails() {
      const out = [], lp = {}; let round = 0;
      for (const ev of st.plog || []) { if (ev.init) ev.init.forEach((p, k) => { lp[k + 1] = [{ slot: 0, pos: p }]; }); else if (ev.j) round = ev.j.slot; else if (ev.g) round = ev.g.slot; else if (ev.l && lp[ev.l]) lp[ev.l].push({ slot: round, pos: ev.to }); }
      for (const i of Object.keys(lp)) if (st.pieces[i]) out.push({ pts: lp[i], col: st.pieces[i].color, w: 3, lab: '' }); // his miniature's tag names him
      if (GG() && st.reveal && st.reveal.path) {
        const P = st.reveal.path;
        for (let r = 1; r < st.gang.length; r++) {
          const G0 = st.gang[r], end = G0.out === 'caught' && G0.rode != null ? G0.rode + 1 : P.length, pts = [];
          for (let k = 0; k < Math.min(end, P.length); k++) { if (k > 0 && P[k - 1].away[r]) break; pts.push({ slot: P[k].slot, pos: P[k].pos[r] }); }
          if (pts.length) out.push({ pts, col: G0.band || '#555', ink: '#1d1d22', w: 3, dash: true, lab: G0.short + (G0.out === 'caught' ? ' (caught)' : P[P.length - 1].away[r] ? ' (away)' : '') });
        }
      }
      return out;
    }
    // the different ways into a lit stop, in the order the dock lists them (Jesse's modes, or a lawman's tickets)
    const waysOf = d => [...new Set(d.modes || [])];
    // ---------- the 2D layer: numbers, names, tags, routes being shown ----------
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    const boxes = []; let hits = [];
    const free = (x0, y0, x1, y1) => { for (const b of boxes) if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) return false; boxes.push([x0, y0, x1, y1]); return true; };
    function icon(kind, x, y, r) {
      ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.5;
      const bg = { bank: '#e3b23c', store: '#9b5fb4', stables: '#8a5230', hide: '#24201c', robbed: '#77706a' }[kind];
      ctx.fillStyle = bg; ctx.strokeStyle = 'rgba(20,14,8,.85)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#fff8e8';
      if (kind === 'bank' || kind === 'robbed') { ctx.font = `800 ${r * 1.5}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1); if (kind === 'robbed') { ctx.strokeStyle = '#ffdcd0'; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.6, r * 0.6); ctx.stroke(); } }
      else if (kind === 'store') { ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.35); ctx.lineTo(-r * 0.2, -r * 0.6); ctx.lineTo(0, -r * 0.35); ctx.lineTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.55, -r * 0.35); ctx.lineTo(r * 0.4, -r * 0.05); ctx.lineTo(r * 0.3, -r * 0.1); ctx.lineTo(r * 0.3, r * 0.6); ctx.lineTo(-r * 0.3, r * 0.6); ctx.lineTo(-r * 0.3, -r * 0.1); ctx.lineTo(-r * 0.4, -r * 0.05); ctx.closePath(); ctx.fill(); }
      else if (kind === 'stables') { ctx.lineWidth = r * 0.28; ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.45, Math.PI * 1.05, Math.PI * 1.95, false); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.05); ctx.lineTo(-r * 0.45, r * 0.5); ctx.moveTo(r * 0.45, r * 0.05); ctx.lineTo(r * 0.45, r * 0.5); ctx.stroke(); }
      else if (kind === 'hide') { ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.45); ctx.lineTo(0, -r * 0.55); ctx.lineTo(r * 0.6, r * 0.45); ctx.closePath(); ctx.fill(); ctx.fillStyle = bg; ctx.fillRect(-r * 0.15, r * 0.05, r * 0.3, r * 0.4); }
      ctx.restore();
    }
    let vignette = null, vigKey = '', trailT0 = null, trailKey = null;
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (!FLAT) ctx.clearRect(0, 0, vw, vh);
      boxes.length = 0; hits = [];
      if (!FLAT) { const k2 = vw + 'x' + vh; if (vigKey !== k2) { vigKey = k2; vignette = ctx.createRadialGradient(vw / 2, vh * 0.48, Math.min(vw, vh) * 0.45, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(20,10,6,0)'); vignette.addColorStop(1, 'rgba(20,10,6,0.42)'); } ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh); }
      compass();
      if (!st) return;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // the route being shown (a bot's or another player's pick)
      const showPath = seqHL && seqHL.path ? seqHL : ui.path ? { path: ui.path, mode: ui.pathMode } : null;
      if (showPath) {
        const sp = resample(showPath.path, 0.1).map(q => project([q[0], gY(q[0], q[1]) + 0.05, q[1]])).filter(Boolean);
        if (sp.length > 1) { ctx.lineCap = 'round'; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 30; for (const [w, c] of [[8, 'rgba(20,12,6,.6)'], [4, MODE_COL[showPath.mode] || '#ffd36b']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); sp.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } ctx.setLineDash([]); }
      }
      // intents: where a bot lawman will likely ride next (the UI hands them over for the card being shown)
      if (ui.intents && !busy()) for (const it of ui.intents) {
        if (!it.to || !st.pieces[it.pi]) continue;
        const sp = resample(legPath(it.tk, it.from, it.to, it.via), 0.1).map(q => project([q[0], gY(q[0], q[1]) + 0.07, q[1]])).filter(Boolean); if (sp.length < 2) continue;
        ctx.lineCap = 'round'; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 18;
        for (const [w, c] of [[7, 'rgba(20,12,6,.55)'], [3, st.pieces[it.pi].color]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); sp.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
        ctx.setLineDash([]); const a = sp[sp.length - 1], b = sp[Math.max(0, sp.length - 4)], an = Math.atan2(a[1] - b[1], a[0] - b[0]);
        ctx.fillStyle = st.pieces[it.pi].color; ctx.strokeStyle = 'rgba(20,12,6,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(an) * 4, a[1] + Math.sin(an) * 4); ctx.lineTo(a[0] - Math.cos(an - 0.5) * 14, a[1] - Math.sin(an - 0.5) * 14); ctx.lineTo(a[0] - Math.cos(an + 0.5) * 14, a[1] - Math.sin(an + 0.5) * 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // game over: his sealed trail opens, drawn ride by ride
      let trail = st.reveal && st.reveal.path && st.reveal.path.length && (!busy() || trailKey === st.gid + ':' + st.reveal.path.length) ? st.reveal.path : null;
      if (trail && GG()) { const end = st.gang[0].out === 'caught' ? st.gang[0].rode + 1 : trail.length; trail = trail.slice(0, end).filter((q, k) => k === 0 || !trail[k - 1].away[0]).map(q => ({ slot: q.slot, pos: q.pos[0] })); }
      if (trail) {
        // every other rider's whole path too (Andy, Dec 14: "the final map should show every rider's whole path"): the
        // lawmen from the public log, and in Gang v Gang each of the gang's riders from the opened trail
        const others = endTrails();
        const key = st.gid + ':' + trail.length; if (trailKey !== key) { trailKey = key; trailT0 = t; const P = trail.map(q => stopP(q.pos, 0.5)).concat(...others.map(o => o.pts.map(q => stopP(q.pos, 0.5)))); cam.user = 0; showPts(P, 1, 0.35, true); }
        const n = trail.length, shown = clamp((t - trailT0) / Math.max(1.5, n * 0.18), 0, 1) * n;
        const frac = n ? shown / n : 1;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const o of others) {
          const pp = o.pts.map(q => { const [x, z] = SP[q.pos]; return project([x, gY(x, z) + 0.08, z]); }), m = Math.max(1, Math.ceil(frac * pp.length));
          for (const [w, c] of [[o.w + 3, 'rgba(255,245,225,.8)'], [o.w, o.col]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.setLineDash(o.dash && c === o.col ? [7, 5] : []); ctx.beginPath(); let started = false;
            for (let i = 0; i < m; i++) { const q = pp[i]; if (!q) continue; started ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); started = true; } ctx.stroke(); }
          ctx.setLineDash([]);
          const s0 = pp[0]; if (s0) { ctx.fillStyle = o.col; ctx.strokeStyle = '#fff2dc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.rect(s0[0] - 4, s0[1] - 4, 8, 8); ctx.fill(); ctx.stroke(); }
          const q = pp[m - 1]; if (q && frac >= 1 && o.lab) { ctx.font = `800 11px ${FONT}`; const tw = ctx.measureText(o.lab).width + 10; plate(q[0], q[1] - 16, tw, 17, o.col, '#fff2dc'); ctx.fillStyle = o.ink || '#fff'; ctx.fillText(o.lab, q[0], q[1] - 15.5); }
        }
        const pts = trail.map(q => { const [x, z] = SP[q.pos]; return project([x, gY(x, z) + 0.08, z]); });
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [w, c] of [[7, 'rgba(255,240,210,.85)'], [3.5, '#7a1410']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.setLineDash(c === '#7a1410' ? [9, 6] : []); ctx.beginPath(); let started = false;
          for (let i = 0; i < n && i < shown; i++) { const q = pts[i]; if (!q) continue; let X = q[0], Y = q[1]; if (i + 1 > shown && i > 0 && pts[i - 1]) { const f = shown - i; X = pts[i - 1][0] + (q[0] - pts[i - 1][0]) * f; Y = pts[i - 1][1] + (q[1] - pts[i - 1][1]) * f; } started ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); started = true; } ctx.stroke(); }
        ctx.setLineDash([]);
        ctx.font = `800 10px ${FONT}`;
        for (let i = 0; i < n && i < shown; i++) { const q = pts[i]; if (!q) continue; ctx.fillStyle = '#7a1410'; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff2dc'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(String(trail[i].slot), q[0], q[1] + 0.5); boxes.push([q[0] - 8, q[1] - 8, q[0] + 8, q[1] + 8]); }
      }
      // pieces: name tags above the miniatures (and hit areas for taps)
      const s = PK(), small2 = vw < 600;
      const tagFs = small2 ? 11 : 12;
      const bandTagged = new Set();
      // (Dec 19) the escape signposts' names are drawn later: hold their places now so a rider's tag steps around them
      if (GG()) for (const L of exitLabels(small2)) boxes.push([L.px - L.w / 2 - (L.ax < 0 ? 12 : 0), L.py - L.h / 2, L.px + L.w / 2 + (L.ax > 0 ? 12 : 0), L.py + L.h / 2]); // (finish) held where it is drawn, slid inside the map
      for (const i of pieceIds()) {
        if (i === 0 && disp[0] == null && !anim[0]) continue; const pp = piecePos(i); if (!pp) continue;
        const gy = pp.y != null ? pp.y : gY(pp.x, pp.z);
        const top = project([pp.x, gy + s * 1.2, pp.z]), mid = project([pp.x, gy + s * 0.5, pp.z]), foot = project([pp.x, gy, pp.z]); if (!top || !mid || !foot) continue;
        const half = Math.max(10, (foot[1] - top[1]) * 0.35);
        hits.push({ piece: i, x: mid[0], y: mid[1], r: clamp((foot[1] - top[1]) * 0.65, 22, 44) });
        boxes.push([mid[0] - half, top[1], mid[0] + half, foot[1]]);
        let name = pShort(i);
        if (i >= 100 && !pp.moving) { // one tag for a band: "Jesse, Frank +1"
          const at = disp[i]; if (bandTagged.has(at)) continue; bandTagged.add(at);
          const band = []; for (let r = 0; r < 6; r++) if (disp[100 + r] === at && !anim[100 + r]) band.push(r);
          name = band.length <= 2 ? band.map(r => pShort(100 + r)).join(', ') : `${pShort(100 + band[0])} +${band.length - 1}`;
          if (isJesseView() && st.secret && JGm().mtOf) { const n = band.filter(r => JGm().mtOf(st.secret, r)).length; name = (n === band.length ? '🐎 ' : n ? '🐎🚶 ' : '🚶 ') + name; } // (Dec 20) on horse or on foot, at a glance
          if (isJesseView() && st.secret && st.secret.carry) { const bags = band.reduce((t, r) => t + (st.secret.carry[r] || 0), 0); if (bags) name += ` · $${bags.toLocaleString('en-US')}`; } // the band's money, on the map
          const c = project([SP[at][0], gY(SP[at][0], SP[at][1]) + s * 1.25, SP[at][1]]); if (c) { top[0] = c[0]; top[1] = c[1]; mid[0] = c[0]; }
        }
        ctx.font = `700 ${tagFs}px ${FONT}`; const w = ctx.measureText(name).width + 12, h = tagFs + 6;
        // (Dec 19) a rider's tag never hangs off the map's edge half cut ("e", "Hal"): it slides in while he is on screen.
        // (Dec 19 finish) the room is checked where the tag really goes, so two tags at the map's edge never land on each
        // other ("Hale" over "Cole"): up from his head, then under his feet, then beside him
        if (mid[0] < 0 || mid[0] > vw) continue; const tx0 = clamp(mid[0] - w / 2, 3, Math.max(3, vw - w - 3)), yTop = Math.max(3, top[1] - h - 2);
        let tx = tx0, y0 = null; const tries = [0, 1, 2, 3].map(k => [tx0, Math.max(3, top[1] - h - 2 - k * (h + 2))]).concat([[tx0, Math.min(vh - h - 3, foot[1] + 2)], [tx0, Math.min(vh - h - 3, foot[1] + h + 4)], [clamp(tx0 + w + 4, 3, Math.max(3, vw - w - 3)), yTop], [clamp(tx0 - w - 4, 3, Math.max(3, vw - w - 3)), yTop]]);
        for (const [cx, cy] of tries) if (free(cx, cy, cx + w, cy + h)) { tx = cx; y0 = cy; break; }
        if (y0 == null) y0 = yTop;
        tagsOut.push({ i, name, x: tx, y: y0, w, h, cx: tx + w / 2 });
      }
      // back trails (Andy, Dec 18): the outlaw's own secret trails to the 3 towns nearest him, dotted in ink, with a 🌲 and
      // the town's name; drawn only on an outlaw's screen (the posse never sees one)
      if (ui.backTrails && isJesseView() && SP[ui.backTrails.from]) {
        const bt = ui.backTrails, [x0, z0] = SP[bt.from];
        let named = false; // (second picture judge, Dec 25: the dotted lines read as rides on offer) one of them says what they are
        for (const to of bt.to) {
          const [x1, z1] = SP[to], pts = []; for (let k = 0; k <= 14; k++) { const f = k / 14, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, bow = Math.sin(f * Math.PI) * 0.12; const q = project([x + bow * (z1 - z0), gY(x + bow * (z1 - z0), z - bow * (x1 - x0)) + 0.06, z - bow * (x1 - x0)]); if (q) pts.push(q); }
          if (pts.length < 2) continue;
          ctx.save(); ctx.setLineDash(bt.on ? [7, 5] : [4, 5]); ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255,244,214,.75)'; ctx.lineWidth = bt.on ? 6.5 : 4.5; ctx.beginPath(); pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
          ctx.strokeStyle = '#1d1a16'; ctx.lineWidth = bt.on ? 3.5 : 2.2; ctx.beginPath(); pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); ctx.restore();
          const m = pts[Math.floor(pts.length / 2)];
          if (!bt.on && !named) { ctx.font = `700 ${small2 ? 10.5 : 11.5}px ${FONT}`; const tx = '🌲 back trail', w = ctx.measureText(tx).width + 10; for (const f of [0.6, 0.75, 0.45]) { const q = pts[Math.floor(pts.length * f)]; if (q[0] - w / 2 < 2 || q[0] + w / 2 > vw - 2 || !free(q[0] - w / 2, q[1] - 8, q[0] + w / 2, q[1] + 8)) continue; named = true; plate(q[0], q[1], w, 16, '#2b2620', 'rgba(255,240,200,.7)'); ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tx, q[0], q[1] + 1); break; } }
          if (bt.on && !small2) { ctx.font = `800 12px ${FONT}`; const tx = '🌲 back trail', w = ctx.measureText(tx).width + 12; if (free(m[0] - w / 2, m[1] - 9, m[0] + w / 2, m[1] + 9)) { plate(m[0], m[1], w, 18, '#2b2620', 'rgba(255,240,200,.9)'); ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tx, m[0], m[1] + 1); } }
        }
      }
      // places (Andy, Dec 18: no numbers, every place by name). Lit stops (where you can ride), the target, the hover and
      // the last sighting get a name badge in the travel colour; if a badge would sit on another it moves aside with a
      // short leader line. Every other stop is a small pin (red where he could be), and names come in as you zoom: town
      // names first (in the wood-type face), then farms and crossings close up, each only where it has room.
      const dests = new Map((ui.dests || []).map(d => [d.to, d]));
      const JOBSTOP = new Set(GG() ? (st.jobs || []).map(j => j.stop) : []);
      const order = [];
      for (const s2 of MAP.stops) { let pr = s2.town ? 2 : 1; if (dests.has(s2.id)) pr = 10; if (ui.cloud && ui.cloud.has(s2.id) && !isJesseView()) pr = Math.max(pr, 5); if (s2.id === ui.lastSeen || s2.id === ui.target || s2.id === ui.hover || (seqHL && seqHL.to === s2.id)) pr = 9; if (GG() ? JOBSTOP.has(s2.id) || EXT[s2.id] : (s2.hideout || s2.bank)) pr = Math.max(pr, 3); order.push([pr, s2]); }
      order.sort((a, b) => b[0] - a[0] || a[1].id - b[1].id);
      const lateLabels = []; let nBadge = 0; const maxBadge = small2 ? 12 : 14; // (Dec 25: a phone named only 7; a badge that finds no room still falls back to its pin) // more lit stops than that: the rest are coloured pins (tap one for its name)
      // lit towns, banks and hideouts first, then the rest (the order above puts every lit stop first)
      order.sort((a, b) => b[0] - a[0] || ((b[1].town || b[1].bank || b[1].hideout ? 1 : 0) - (a[1].town || a[1].bank || a[1].hideout ? 1 : 0)) || a[1].id - b[1].id);
      // (Dec 19) the lit stops past the badge limit are pins: drawn (and their room kept) before any badge, so no badge
      // sits on one
      const badgeDraws = [], litPin = new Set(); { let k = 0; for (const [pr, s2] of order) if (pr >= 9) { if (pr !== 9 && k >= maxBadge) litPin.add(s2.id); else k++; } }
      for (const pass of [0, 1]) for (const [k0, [pr, s2]] of order.entries()) { // pins first (lit pins too), then the name badges on top of them
        // (Dec 19 finish) Gang v Gang's signposts, job tags and safehouse labels go over the pins (a pin dot sat on "Sa◯fehouse")
        // and keep their room before any badge is placed
        if (pass === 1 && k0 === 0 && GG()) gang2D(s, small2);
        if ((pass === 0) !== (pr < 9 || litPin.has(s2.id))) continue;
        const [x, z] = SP[s2.id], p = project([x, gY(x, z) + 0.05, z]); if (!p || p[0] < -20 || p[0] > vw + 20 || p[1] < -20 || p[1] > vh + 20) continue;
        const ppu = p[2]; hits.push({ stop: s2.id, x: p[0], y: p[1], r: clamp(ppu * 0.32, 22, 40) });
        const d = dests.get(s2.id), cloud = pr === 5, txt = s2.name;
        let big = pr >= 9; const must = pr === 9;
        if (big && !must && litPin.has(s2.id)) { // a lit pin in the travel colour
          const r0 = clamp(ppu * 0.2, 6, 9), mc = d ? MODE_COL[d.modes[0]] : '#fff3d0'; ctx.beginPath(); ctx.arc(p[0], p[1], r0, 0, TAU); ctx.fillStyle = mc === '#e8dcc0' ? '#fff3d0' : mc; ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = 6 + 5 * Math.sin(t * 5); ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a120a'; ctx.stroke(); boxes.push([p[0] - r0, p[1] - r0, p[0] + r0, p[1] + r0]); continue;
        }
        if (big) nBadge++;
        if (!big) { // a pin: a small round marker, no text (the name comes with the zoom, below)
          const r0 = clamp(ppu * (s2.town ? 0.16 : 0.12), cloud ? 3.5 : 2, cloud ? 7 : 5.5);
          if (r0 >= 2.5 || cloud) { ctx.beginPath(); ctx.arc(p[0], p[1], r0, 0, TAU); ctx.fillStyle = cloud ? 'rgba(150,26,18,.92)' : 'rgba(250,243,225,.9)'; ctx.fill(); ctx.lineWidth = cloud ? 1.6 : 1.3; ctx.strokeStyle = cloud ? '#ffe8dc' : (s2.rail ? '#d43c30' : s2.stage ? '#3f9a58' : '#7a5a2e'); ctx.stroke(); }
          lateLabels.push([pr, s2, p, r0 * 2, r0 * 2]); continue;
        }
        const fs = clamp(ppu * 0.6, small2 ? 12.5 : 12, 15);
        ctx.font = `800 ${fs}px ${FONT}`;
        const w = ctx.measureText(txt).width + 14, h = fs + 8;
        // (Dec 19) a badge never runs off the map's edge: it slides in, with a leader line to its pin
        const inX = x0 => clamp(x0, w / 2 + 3, Math.max(w / 2 + 3, vw - w / 2 - 3)), inY = y0 => clamp(y0, h / 2 + 3, Math.max(h / 2 + 3, vh - h / 2 - 3));
        let bx = inX(p[0]), by = inY(p[1] - (h + 6) / 2), placed = free(bx - w / 2 - 1, by - h / 2 - 1, bx + w / 2 + 1, by + h / 2 + 1);
        if (!placed && big) { for (const [ox, oy] of [[0, -1.25], [0.9, -0.95], [-0.9, -0.95], [1.05, 0], [-1.05, 0], [0.9, 0.95], [-0.9, 0.95], [0, 1.25], [0, -2.3], [1.7, -1.4], [-1.7, -1.4]]) { const cx = inX(p[0] + ox * w), cy = inY(p[1] + oy * h); if (free(cx - w / 2 - 1, cy - h / 2 - 1, cx + w / 2 + 1, cy + h / 2 + 1)) { bx = cx; by = cy; placed = true; break; } } if (!placed && !must) { const r0 = clamp(ppu * 0.2, 6, 9), mc = d ? MODE_COL[d.modes[0]] : '#fff3d0'; ctx.beginPath(); ctx.arc(p[0], p[1], r0, 0, TAU); ctx.fillStyle = mc === '#e8dcc0' ? '#fff3d0' : mc; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a120a'; ctx.stroke(); nBadge--; continue; } if (!placed) boxes.push([bx - w / 2, by - h / 2, bx + w / 2, by + h / 2]); }
        if (!placed && !big) continue;
        { ctx.fillStyle = '#1a120a'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, TAU); ctx.fill(); } // the pin under a name badge
        if (bx !== p[0] || Math.abs(by - p[1]) > h) { ctx.strokeStyle = 'rgba(20,12,6,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, TAU); ctx.fill(); ctx.stroke(); hits.push({ stop: s2.id, x: bx, y: by, r: Math.max(18, w / 2 + 4) }); }
        const ring = s2.rail ? '#d43c30' : s2.stage ? '#3f9a58' : '#b89040';
        if (big) badgeDraws.push(() => { ctx.font = `800 ${fs}px ${FONT}`; // (Dec 19) every badge after every pin and leader line, so no pin dot sits on a name
          const mc = d ? MODE_COL[d.modes[0]] : '#fff3d0', ways = d ? waysOf(d) : [];
          const sq = !d && seqHL && seqHL.to === s2.id ? MODE_COL[seqHL.mode] : null;
          ctx.fillStyle = d ? (mc === '#e8dcc0' ? '#fff3d0' : mc) : sq ? sq : s2.id === ui.lastSeen ? '#f3d2c0' : '#fff3d0';
          ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = d ? 6 + 5 * Math.sin(t * 5) : 0; rr(bx - w / 2, by - h / 2, w, h, h / 2); ctx.fill(); ctx.shadowBlur = 0;
          // more than one way in (Andy, Dec 14): the badge is split, one colour per way, and a small tick under it
          if (ways.length > 1) { ctx.save(); rr(bx - w / 2, by - h / 2, w, h, h / 2); ctx.clip(); ways.forEach((m, k) => { const c0 = MODE_COL[m]; ctx.fillStyle = c0 === '#e8dcc0' ? '#fff3d0' : c0; ctx.fillRect(bx - w / 2 + (w * k) / ways.length, by - h / 2, w / ways.length + 0.5, h); }); ctx.restore(); }
          ctx.lineWidth = 2.5; ctx.strokeStyle = s2.id === ui.target ? '#fff' : '#1a120a'; rr(bx - w / 2, by - h / 2, w, h, h / 2); ctx.stroke();
          if (ways.length > 1) { ctx.lineWidth = 3; ctx.strokeStyle = '#1a120a'; ctx.strokeText(txt, bx, by + 1); ctx.fillStyle = '#fff'; ctx.fillText(txt, bx, by + 1); }
          else { ctx.fillStyle = (d && d.modes[0] !== 'w' && d.modes[0] !== 'h') || (sq && seqHL.mode !== 'w' && seqHL.mode !== 'h') ? '#fff' : '#22180e'; ctx.fillText(txt, bx, by + 1); }
        });
        void ring; lateLabels.push([pr, s2, [bx, by, p[2]], h, w]);
      }
      for (const f of badgeDraws) f(); badgeDraws.length = 0;
      // what's there (banks, hideouts; stores and stables on Jesse's screen or close up) and town names
      const zoomedIn = cam.dist < cam.fitDist * 0.62;
      for (const [pr, s2, p, h, w] of lateLabels) {
        const big = pr >= 9, ic = []; if (!GG()) { if (s2.bank) ic.push(st.banks[s2.id] ? 'robbed' : 'bank'); if (s2.hideout) ic.push('hide'); } if (zoomedIn || (isJesseView() && p[2] > 16)) { if (s2.store) ic.push('store'); if (s2.stables) ic.push('stables'); }
        const ir = clamp(p[2] * 0.28, 6, 8);
        ic.forEach((k, j) => { const ix = p[0] + (w ? w / 2 + ir + 2 : 0) + j * (ir * 2 + 2), iy = p[1]; if (free(ix - ir, iy - ir, ix + ir, iy + ir) || big) icon(k, ix, iy, ir); });
        const closeUp = cam.dist < cam.fitDist * 0.36;
        if (!big && ((s2.town && (zoomedIn || ((s2.bank || s2.rail) && p[2] > 12))) || s2.hideout || (closeUp && p[2] > 18))) {
          const nfs = s2.town ? clamp(p[2] * 0.55, 12, 15) : clamp(p[2] * 0.45, 11.5, 13); ctx.font = `${s2.town ? 400 : 600} ${nfs}px ${s2.town ? DISP : FONT}`; const nw = ctx.measureText(s2.name).width;
          const ny = p[1] + (h || 0) / 2 + nfs * 0.75;
          // (Dec 19) a name only where it fits whole: inside the map and clear of every other name and badge
          if (p[0] - nw / 2 - 3 >= 0 && p[0] + nw / 2 + 3 <= vw && ny - nfs * 0.6 >= 0 && ny + nfs * 0.6 <= vh && free(p[0] - nw / 2 - 4, ny - nfs * 0.7, p[0] + nw / 2 + 4, ny + nfs * 0.7)) { ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,20,10,.8)'; ctx.strokeText(s2.name, p[0], ny); ctx.fillStyle = '#fff4dc'; ctx.fillText(s2.name, p[0], ny); }
        }
      }
      // the riders' name tags on top
      for (const g2 of tagsOut) {
        const col = pColor(g2.i); ctx.font = `700 ${tagFs}px ${FONT}`;
        ctx.fillStyle = col; rr(g2.x, g2.y, g2.w, g2.h, g2.h / 2); ctx.fill(); ctx.strokeStyle = 'rgba(255,245,220,.95)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillText(g2.name, g2.cx, g2.y + g2.h / 2 + 0.5);
      }
      tagsOut.length = 0;
      // pings: a place tapped on the telegraph or the game log
      for (let i = pings.length - 1; i >= 0; i--) { const m = pings[i], a = (t - m.t0) / 1.8; if (a > 1 || !SP[m.at]) { pings.splice(i, 1); continue; } const [x, z] = SP[m.at], p = project([x, gY(x, z) + 0.05, z]); if (!p) continue;
        for (const k of [0, 0.33]) { const b = (a + k) % 1; ctx.globalAlpha = (1 - b) * 0.95; ctx.lineWidth = 4; ctx.strokeStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(p[0], p[1], 10 + 46 * b, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#1a120a'; ctx.beginPath(); ctx.arc(p[0], p[1], 12 + 46 * b, 0, TAU); ctx.stroke(); }
        ctx.globalAlpha = 1; }
      // last seen: a tag over the ring
      // the posse's own hidden officers (never on an outlaw's screen): a small badge on the bank or job
      if (ui.cops && !isJesseView()) for (const sid of Object.keys(ui.cops)) { const k = ui.cops[sid]; if (!(k > 0) || !SP[+sid]) continue; const [x0, z0] = SP[+sid], q = project([x0 - 0.3, gY(x0, z0) + 0.7, z0 + 0.2]); if (!q) continue; const tx = `🕵 ${k}`; ctx.font = `800 12px ${FONT}`; const w = ctx.measureText(tx).width + 12; plate(q[0], q[1], w, 20, '#26334a', '#cfe0ff'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tx, q[0], q[1] + 1); }
      if (ui.lastSeen && !isJesseView()) { const [x, z] = SP[ui.lastSeen], p = project([x, gY(x, z) + 0.6, z]); if (p) { const txt = ui.lastSeenText || 'Last seen'; ctx.font = `700 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; let y0 = p[1] - 34; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0, p[0] + w / 2, y0 + 20); k++) y0 -= 22; ctx.fillStyle = 'rgba(150,30,20,.94)'; rr(p[0] - w / 2, y0, w, 20, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, p[0], y0 + 10.5); } }
      // a loot bag's label
      for (const m of fxMarks) if (m.kind === 'bag') { const [x, z] = SP[m.at], a = (t - m.t0) / m.life, p = project([x + 0.2, gY(x, z) + 1.4, z - 0.2]); if (p) { ctx.globalAlpha = a > 0.8 ? (1 - a) / 0.2 : 1; ctx.font = `400 20px ${DISP}`; ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = 'rgba(30,20,10,.85)'; ctx.lineWidth = 4; let y = p[1] - 22 - 14 * a; const tw = ctx.measureText('ROBBED!').width; for (let k = 0; k < 4 && !free(p[0] - tw / 2, y - 12, p[0] + tw / 2, y + 12); k++) y -= 26; ctx.strokeText('ROBBED!', p[0], y); ctx.fillText('ROBBED!', p[0], y); ctx.globalAlpha = 1; } }
    }
    const tagsOut = [];
    // the ways out, as labels: where each goes on the screen, which way its border lies, and which are left out
    function exitLabels(small2) {
      const out = [], font = `400 ${small2 ? 12 : 13}px ${DISP}`; ctx.font = font; const h = small2 ? 20 : 22;
      for (const k in EXT) { const x = EXT[k], p = project([x.sign[0], x.sign[1] + 0.95 * 0.62, x.sign[2]]); if (!p || p[1] < 4 || p[1] > vh + h) continue;
        const txt = `${x.icon} Out: ${x.name}`, w = ctx.measureText(txt).width + 14, px = clamp(p[0], w / 2 + 14, Math.max(w / 2 + 14, vw - w / 2 - 14)), off = px !== p[0] && (p[0] < 0 || p[0] > vw);
        // which way the border lies on the screen: along the track, from the stop to where it leaves the board
        const a = project([x.E[0], SC.fh, x.E[1]]), b = project([x.E[0] + x.d[0] * 2, SC.fh, x.E[1] + x.d[1] * 2]); let ax = 0, ay = -1;
        if (off) { ax = p[0] < 0 ? -1 : 1; ay = 0; } else if (a && b) { const dx = b[0] - a[0], dy = b[1] - a[1]; if (Math.abs(dx) > Math.abs(dy)) { ax = dx < 0 ? -1 : 1; ay = 0; } else { ax = 0; ay = dy < 0 ? -1 : 1; } }
        out.push({ k, x, txt, font, w, h, px, py: p[1] - h, ax, ay, off }); }
      out.sort((m, n) => (m.off ? 1 : 0) - (n.off ? 1 : 0));
      const kept = out.filter((L, i) => !out.slice(0, i).some(M => M.x.k === L.x.k && (L.off || M.off || (Math.abs(M.px - L.px) < (M.w + L.w) / 2 + 30 && Math.abs(M.py - L.py) < 70))));
      // two different ways out never lie on each other (the whole map on a phone): the later one steps down
      kept.forEach((L, i) => { for (let n = 0; n < 4; n++) { const hit = kept.slice(0, i).find(M => Math.abs(M.px - L.px) < (M.w + L.w) / 2 + 14 && Math.abs(M.py - L.py) < h + 8); if (!hit) break; L.py = hit.py + h + 10; } });
      return kept;
    }
    // Gang v Gang labels: job tags (the loot, the crew as little figures, robbed ones crossed out), the signposts' names,
    // safehouses (gang only), the riders seen this round (unnamed) and where Jesse was
    function plate(x, y, w, h, fill, stroke) { ctx.fillStyle = fill; rr(x - w / 2, y - h / 2, w, h, 6); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke || 'rgba(30,18,8,.9)'; ctx.stroke(); }
    function figure(x, y, sz, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y - sz * 0.55, sz * 0.28, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - sz * 0.32, y + sz * 0.5); ctx.quadraticCurveTo(x - sz * 0.3, y - sz * 0.25, x, y - sz * 0.22); ctx.quadraticCurveTo(x + sz * 0.3, y - sz * 0.25, x + sz * 0.32, y + sz * 0.5); ctx.closePath(); ctx.fill(); ctx.fillRect(x - sz * 0.42, y - sz * 0.82, sz * 0.84, sz * 0.09); }
    function jobGlyph(kind, x, y, r) {
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#2b1d12'; ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 1.6;
      const SMALL = { store: '🏪', saloon: '🍺', ranch: '🐄' }; // quick-cash jobs (Dec 20)
      if (SMALL[kind]) { ctx.font = `${r * 1.8}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SMALL[kind], 0, 1); }
      else if (kind === 'bank') { ctx.font = `800 ${r * 1.7}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1); }
      else if (kind === 'coach') { ctx.fillRect(-r * 0.75, -r * 0.55, r * 1.1, r * 0.75); ctx.fillRect(-r * 0.85, -r * 0.7, r * 1.3, r * 0.14); for (const wx of [-r * 0.5, r * 0.15]) { ctx.beginPath(); ctx.arc(wx, r * 0.35, r * 0.26, 0, TAU); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.1); ctx.lineTo(r * 0.95, -r * 0.3); ctx.stroke(); }
      else { ctx.fillRect(-r * 0.85, -r * 0.2, r * 1.2, r * 0.55); ctx.fillRect(r * 0.05, -r * 0.65, r * 0.5, r * 0.5); ctx.fillRect(-r * 0.65, -r * 0.6, r * 0.22, r * 0.4); ctx.beginPath(); ctx.moveTo(-r * 0.95, r * 0.35); ctx.lineTo(-r * 1.15, r * 0.55); ctx.lineTo(-r * 0.75, r * 0.55); ctx.closePath(); ctx.fill(); for (const wx of [-r * 0.45, r * 0.25]) { ctx.beginPath(); ctx.arc(wx, r * 0.45, r * 0.2, 0, TAU); ctx.fill(); } }
      ctx.restore();
    }
    function gang2D(s, small2) {
      const far = cam.dist > cam.fitDist * 0.72;
      // signposts: where each escape track leaves the map
      // (pictures, fault 5, Dec 25) a way out looks like a way out, not a town: a dark plate with a gold edge and an
      // arrow at the border it leaves by; one label for an exit where its two tracks would stack or one is off screen
      for (const L of exitLabels(small2)) { const x = L.x, k = L.k, hot = ui.tickets && ui.tickets[x.k], hw = L.w / 2, hh = L.h / 2;
        ctx.fillStyle = hot ? '#7a1e14' : '#3a2416'; ctx.beginPath(); const tip = 11;
        if (L.ax > 0) { ctx.moveTo(L.px - hw, L.py - hh); ctx.lineTo(L.px + hw, L.py - hh); ctx.lineTo(L.px + hw + tip, L.py); ctx.lineTo(L.px + hw, L.py + hh); ctx.lineTo(L.px - hw, L.py + hh); }
        else if (L.ax < 0) { ctx.moveTo(L.px + hw, L.py - hh); ctx.lineTo(L.px - hw, L.py - hh); ctx.lineTo(L.px - hw - tip, L.py); ctx.lineTo(L.px - hw, L.py + hh); ctx.lineTo(L.px + hw, L.py + hh); }
        else if (L.ay < 0) { ctx.moveTo(L.px - hw, L.py + hh); ctx.lineTo(L.px - hw, L.py - hh); ctx.lineTo(L.px - 8, L.py - hh); ctx.lineTo(L.px, L.py - hh - 8); ctx.lineTo(L.px + 8, L.py - hh); ctx.lineTo(L.px + hw, L.py - hh); ctx.lineTo(L.px + hw, L.py + hh); }
        else { ctx.moveTo(L.px - hw, L.py - hh); ctx.lineTo(L.px + hw, L.py - hh); ctx.lineTo(L.px + hw, L.py + hh); ctx.lineTo(L.px + 8, L.py + hh); ctx.lineTo(L.px, L.py + hh + 8); ctx.lineTo(L.px - 8, L.py + hh); ctx.lineTo(L.px - hw, L.py + hh); }
        ctx.closePath(); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = hot ? '#ffe08a' : '#e0b45a'; ctx.stroke();
        ctx.font = L.font; ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.txt, L.px, L.py + 1);
        if (hot && !far) { const q = project([SP[+k][0], gY(SP[+k][0], SP[+k][1]) + 0.1, SP[+k][1]]); if (q) { ctx.font = `800 12px ${FONT}`; const t2 = `🎟 ${hot}`, w2 = ctx.measureText(t2).width + 12; plate(q[0], q[1] + 24, w2, 20, '#fff3c8', '#7a1e14'); ctx.fillStyle = '#5a1a10'; ctx.fillText(t2, q[0], q[1] + 25); } } }
      // jobs
      for (const j of st.jobs || []) {
        const [x0, z0] = SP[j.stop], p = project([x0, gY(x0, z0) + 0.05, z0]); if (!p || p[0] < -40 || p[0] > vw + 40 || p[1] < -40 || p[1] > vh + 40) continue;
        const robbed0 = !!j.robbed;
        // the full tag (loot, crew figures) when there's room for it; otherwise a round badge with the job's sign and its
        // crew number (a phone at most zooms, or wherever the full tag would cover a rider or another tag)
        const fullW = 22 + 6 + j.crew * 9.5 + 8 + 14 + 22, reachJ = !!(ui.dests || []).some(d => d.to === j.stop), fullOk = !small2 || cam.dist < cam.fitDist * 0.3 || (reachJ && cam.dist < cam.fitDist * 0.6); // (pictures, fault 4) on a phone the money tag is for a job this band can ride to now; the others are round badges until close up
        const jx = v => clamp(v, fullW / 2 + 3, Math.max(fullW / 2 + 3, vw - fullW / 2 - 3)), jy = v => clamp(v, 16, Math.max(16, vh - 16)); // (Dec 19) a job tag slides inside the map (finish: top and bottom too)
        let spot = null; if (fullOk) for (const [ox, oy] of [[0, 0], [fullW / 2 + 28, 0], [0, 60], [fullW / 2 + 28, 60]]) { const cx = jx(p[0] - fullW / 2 - 14 + ox), cy = jy(p[1] - 38 + oy); if (free(cx - fullW / 2, cy - 13, cx + fullW / 2, cy + 13)) { boxes.pop(); spot = [ox, oy]; break; } }
        if (!spot) {
          const r0 = 11; let cx = p[0] - 16, cy = p[1] - 18, room = false; for (const [ox, oy] of [[0, 0], [32, 0], [0, 36], [32, 36], [-10, -16], [-26, 10], [42, -14]]) { if (free(cx + ox - r0, cy + oy - r0, cx + ox + r0 + 8, cy + oy + r0)) { cx += ox; cy += oy; room = true; break; } }
          if (!room && !reachJ) { hits.push({ stop: j.stop, x: p[0], y: p[1], r: 22 }); continue; } // no room and not a job this band can reach: its stop keeps its pin, a tap still opens its card
          ctx.strokeStyle = 'rgba(30,18,8,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(cx, cy); ctx.stroke();
          ctx.fillStyle = robbed0 ? '#a89a88' : '#f6e6bc'; ctx.beginPath(); ctx.arc(cx, cy, r0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2; ctx.stroke(); jobGlyph(j.kind, cx, cy, r0 * 0.62);
          ctx.fillStyle = robbed0 ? '#6a5a48' : '#7a1e14'; ctx.beginPath(); ctx.arc(cx + r0 * 0.85, cy - r0 * 0.75, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff3dc'; ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(j.crew), cx + r0 * 0.85, cy - r0 * 0.75 + 0.5);
          if (robbed0) { ctx.strokeStyle = '#a8382c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx - r0 * 0.7, cy + r0 * 0.7); ctx.lineTo(cx + r0 * 0.7, cy - r0 * 0.7); ctx.stroke(); }
          hits.push({ stop: j.stop, x: cx, y: cy, r: 22 }); continue;
        }
        const sc = 1, H = 26, fig = 10, gW = 22, bags = '$' + j.bags.toLocaleString('en-US'); // dollars (Dec 20)
        ctx.font = `800 13px ${FONT}`; const bw = ctx.measureText(bags).width;
        const W = gW + 6 + j.crew * fig * 0.95 + 8 + bw + 10;
        const cx = jx(p[0] - fullW / 2 - 14 + spot[0]), cy = jy(p[1] - 38 + spot[1]); boxes.push([cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2]); // above-left of the stop, with a leader
        ctx.strokeStyle = 'rgba(30,18,8,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(cx, cy); ctx.stroke();
        const robbed = !!j.robbed;
        plate(cx, cy, W, H, robbed ? 'rgba(200,190,170,.92)' : '#f6e6bc', robbed ? 'rgba(90,70,50,.8)' : '#2b1d12');
        let x = cx - W / 2 + 6; ctx.fillStyle = robbed ? '#8a7a68' : '#c9a24a'; ctx.beginPath(); ctx.arc(x + gW / 2, cy, gW / 2, 0, TAU); ctx.fill(); jobGlyph(j.kind, x + gW / 2, cy, gW * 0.36); x += gW + 6;
        for (let c = 0; c < j.crew; c++) { figure(x + fig * 0.45, cy + fig * 0.15, fig, robbed ? '#8a7a68' : '#7a1e14'); x += fig * 0.95; }
        x += 6;
        ctx.fillStyle = robbed ? '#6a5a48' : '#2b1d12'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(bags, x, cy + 1); ctx.textAlign = 'center';
        if (robbed) { ctx.strokeStyle = '#a8382c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - W / 2 + 4, cy + H / 2 - 4); ctx.lineTo(cx + W / 2 - 4, cy - H / 2 + 4); ctx.stroke(); }
        hits.push({ stop: j.stop, x: cx, y: cy, r: Math.max(22, H) });
      }
      // safehouses (the gang's own screen, or everyone's once the chase is over)
      if (ui.closedSafe) for (const sid of ui.closedSafe) { const [x0, z0] = SP[sid], p = project([x0 + 0.34, gY(x0, z0) + 0.55, z0 - 0.26]); if (!p) continue; const txt = '🚫 Safehouse closed'; ctx.font = `800 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; let y0 = p[1] - 14; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0 - 10, p[0] + w / 2, y0 + 10); k++) y0 -= 22; plate(p[0], y0, w, 20, '#e2d6c0', '#5a4632'); ctx.fillStyle = '#4a3a2a'; ctx.fillText(txt, p[0], y0 + 1); hits.push({ stop: sid, x: p[0], y: y0, r: 22 }); }
      if (ui.safe) for (const sid of ui.safe) { const [x0, z0] = SP[sid], p = project([x0 + 0.34, gY(x0, z0) + 0.55, z0 - 0.26]); if (!p) continue; const txt = '🏚 Safehouse'; ctx.font = `800 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; if (p[0] < 0 || p[0] > vw) continue; p[0] = clamp(p[0], w / 2 + 3, Math.max(w / 2 + 3, vw - w / 2 - 3)); let y0 = p[1] - 14; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0 - 10, p[0] + w / 2, y0 + 10); k++) y0 -= 22; plate(p[0], y0, w, 20, '#dcefd8', '#1e5a2a'); ctx.fillStyle = '#1e4a22'; ctx.fillText(txt, p[0], y0 + 1); hits.push({ stop: sid, x: p[0], y: y0, r: 22 }); }
      // the riders seen this round, never named
      if (ui.sights) for (const sg of ui.sights) { const [x0, z0] = SP[sg.stop], p = project([x0 + (sg.k || 0) * 0.3 * s, gY(x0, z0) + s * 1.2, z0]); if (!p) continue; const txt = sg.k ? '?' : `? Seen, round ${sg.slot}`; ctx.font = `800 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; let y0 = p[1] - 12; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0 - 10, p[0] + w / 2, y0 + 10); k++) y0 -= 22; plate(p[0], y0, w, 20, 'rgba(90,70,56,.95)', '#f3e6c8'); ctx.fillStyle = '#fff3dc'; ctx.fillText(txt, p[0], y0 + 1); }
      if (ui.jesseSeen) { const [x0, z0] = SP[ui.jesseSeen.stop], p = project([x0, gY(x0, z0) + 0.9, z0]); if (p) { const txt = `Jesse was here, round ${ui.jesseSeen.slot}`; ctx.font = `700 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; let y0 = p[1] - 30; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0, p[0] + w / 2, y0 + 20); k++) y0 -= 22; ctx.fillStyle = 'rgba(29,29,34,.95)'; rr(p[0] - w / 2, y0, w, 20, 6); ctx.fill(); ctx.strokeStyle = '#c0281f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(txt, p[0], y0 + 10.5); } }
      if (ui.bobSeen) { const [x0, z0] = SP[ui.bobSeen.stop], p = project([x0, gY(x0, z0) + 0.9, z0]); if (p) { const txt = `Bob Younger was here, round ${ui.bobSeen.slot}`; ctx.font = `700 12px ${FONT}`; const w = ctx.measureText(txt).width + 14; let y0 = p[1] - 30; for (let k = 0; k < 3 && !free(p[0] - w / 2, y0, p[0] + w / 2, y0 + 20); k++) y0 -= 22; ctx.fillStyle = 'rgba(29,29,34,.95)'; rr(p[0] - w / 2, y0, w, 20, 6); ctx.fill(); ctx.strokeStyle = '#e8b0a0'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(txt, p[0], y0 + 10.5); } }
    }
    // a compass rose in the corner: the board turns, north is always shown
    function compass() {
      const c0 = project([cam.tx, 0.3, cam.tz]), c1 = project([cam.tx, 0.3, cam.tz - 2]); if (!c0 || !c1) return;
      const a = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]) + Math.PI / 2, R2 = vw < 600 ? 17 : 20, x = R2 + 22, y = vh - R2 - 12;
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(243,230,200,.92)'; ctx.strokeStyle = 'rgba(43,29,18,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.rotate(a); ctx.fillStyle = '#a8382c'; ctx.beginPath(); ctx.moveTo(0, -R2 + 3); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.moveTo(0, R2 - 3); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
      ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2b1d12'; ctx.translate(0, -R2 - 8); ctx.rotate(-a); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(243,230,200,.9)'; ctx.strokeText('N', 0, 0); ctx.fillText('N', 0, 0); ctx.restore();
      boxes.push([x - R2 - 4, y - R2 - 18, x + R2 + 4, y + R2 + 4]);
    }

    // ---------- input ----------
    function hitAt(sx, sy) {
      let best = null;
      for (const h of hits) { const d = Math.hypot(h.x - sx, h.y - sy); if (d > h.r) continue; const sc = d - (h.piece != null ? 5 : 0) - (ui.dests && ui.dests.some(q => q.to === h.stop) ? 10 : 0); if (!best || sc < best.sc) best = { sc, h }; }
      if (best) return best.h.piece != null ? { piece: best.h.piece, stop: disp[best.h.piece] } : { stop: best.h.stop };
      const g = pick(sx, sy); if (!g) return null; // the ray fallback: nearest stop to where it meets the land
      let bs = null, bd = 0.6; for (const s2 of MAP.stops) { const d = Math.hypot(SP[s2.id][0] - g[0], SP[s2.id][1] - g[2]); if (d < bd) { bd = d; bs = s2.id; } }
      return bs ? { stop: bs } : null;
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s2 = 2 * cam.dist * Math.tan(fovy / 2) / vh, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s2 + dy * si * s2 / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s2 - dy * c * s2 / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey }; const dn = down; dn.t0 = performance.now(); if (hooks.longPress && e.button !== 2) { dn.h0 = hitAt(sx, sy); dn.lp = setTimeout(() => { if (down === dn && !dn.moved && pts.size === 1) { dn.long = true; hooks.longPress(dn.h0, dn.x, dn.y); } }, 520); } });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; clearTimeout(down.lp); } if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan || FLAT) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.45, 1.45); } } down.lx = sx; down.ly = sy; return; }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 70) return; hoverT = now; hooks.hover(hitAt(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const d = down; down = null; if (d) clearTimeout(d.lp); if (!d || d.moved || d.long) return; if (hooks.longPress && e.button !== 2 && performance.now() - d.t0 >= 520) { hooks.longPress(d.h0, d.x, d.y); return; } const [sx, sy] = local(e); if (busy() && hooks.tapWhileBusy && hooks.tapWhileBusy()) { skip(false); return; } hooks.onTap && hooks.onTap(hitAt(sx, sy), sx, sy); });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover && !down) hooks.hover(null); });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; if (down) clearTimeout(down.lp); down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    let pendFocus = null;
    function doFocus(id) { if (cam.user > 0) return; const P = [stopP(id, PK() * 1.3)].concat((ui.dests || []).map(d => stopP(d.to))); showPts(P, 0.72, 0.38); }
    function skip(all) { if (!busy() || frozen) return; if (all) skipAll = true; else if (cur) curT = cur.dur; }
    const flyTo = (id, zf) => { if (!id) return; cam.user = 0; cam.home = false; cam.ty.tx = SP[id][0]; cam.ty.tz = SP[id][1]; cam.ty.dist = clamp(cam.fitDist / (zf || 2.2), cam.minD, cam.maxD); clampPan(); };
    return {
      flat: FLAT, setState, busy, skip, resize, flyTo, small: () => vw < 600,
      ping: id => { if (!id || !SP[id]) return; pings.push({ at: id, t0: t }); if (pings.length > 4) pings.shift(); }, pings: () => pings.map(p => p.at),
      focusTurn: id => { if (!id) return; if (busy()) { pendFocus = id; return; } doFocus(id); },
      home: () => { cam.home = true; cam.user = 0; fit(false); },
      rotate: d => { cam.home = false; cam.user = 3; cam.ty.yaw += d; },
      tilt: d => { cam.home = false; cam.user = 3; cam.ty.pitch = clamp(cam.ty.pitch + d, 0.45, 1.45); },
      zoom: f => zoomTo(cam.ty.dist / f),
      freeze: on => { frozen = !!on; },
      hitAt, watching: () => !!(cur ? !cur.mine : queue.length && !queue[0].mine), caption: () => caption,
      // tests: where a stop or a piece is on screen, the camera, a view from any angle
      _debug: {
        stopXY: id => { const [x, z] = SP[id], p = project([x, gY(x, z) + 0.03, z]); return p ? [p[0], p[1]] : null; },
        pieceXY: i => { const h = hits.find(q => q.piece === i); return h ? [h.x, h.y] : null; },
        setView: (yaw, pitch, distF) => { cam.home = false; cam.user = 0; Object.assign(cam.ty, { yaw, pitch, dist: cam.fitDist * (distF || 1), tx: 0, tz: 0 }); Object.assign(cam, { yaw, pitch, dist: cam.fitDist * (distF || 1), tx: 0, tz: 0 }); updateCam(0); },
        cam: () => ({ yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, fit: cam.fitDist }), disp: () => disp.slice(), step: () => (cur ? { kind: cur.kind, q: queue.length } : { q: queue.length }), err: () => lastErr && String(lastErr), pick,
        // is a stop hidden from the camera behind the land (a hill in front of it)?
        occluded: id => { const P = stopP(id, 0.04), d = sub(P, eye), L = Math.hypot(d[0], d[1], d[2]); for (let k = 0.02; k < 0.985; k += 0.004) { const x = eye[0] + d[0] * k, y = eye[1] + d[1] * k, z = eye[2] + d[2] * k; if (y < gY(x, z) - 0.01 && L * (1 - k) > 0.3) return true; } return false; }, t: () => t
      }
    };
  }
  root.JJRender = { create, MODE_COL, legPath };
})(typeof window !== 'undefined' ? window : globalThis);
