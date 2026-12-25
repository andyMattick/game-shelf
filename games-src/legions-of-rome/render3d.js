/* Legions of Rome: the empire in real 3D (WebGL 1, no libraries).
 * A carved relief of the Roman world on a general's campaign table at dusk: the Alps, Pyrenees, Atlas, Taurus and
 * Carpathians rise from the land, rivers wind down to the sea, the Mediterranean is real water with depth, glints and
 * surf, and the barbarian lands beyond the frontier fade to grey. Provinces are tinted and edged in their Caesar's
 * colour. Cities are little Roman towns (a temple, red-roofed houses, walls and towers when fortified) under their
 * owner's flag; roads are paved ribbons. Legions are painted miniatures on a base in their Caesar's colour: a waving
 * standard, Caesar on a white horse with a golden laurel, generals on bays, legionaries with big shields, cavalry and
 * catapults; galleys row with their sails up. Labels, unit plates, weather and effects sit on a 2D layer on top.
 * Drag to orbit (rotate and tilt), pinch or wheel to zoom, two fingers or right-drag to pan. Drag one of your camps
 * to march it. Same API as the 2D renderer (render.js, kept as the fallback): LRRender3D.Renderer(canvas, hooks),
 * which returns null when WebGL isn't available. */
(function (root) {
  'use strict';
  const LR = root.LR, ART = root.LRArt, MP = LR.M, P = MP.provinces, SEA = MP.seas, TAU = Math.PI * 2;
  const COL = i => LR.COLORS[i].hex;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- small matrix kit (column-major) ----------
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
  // a geometry builder: flat-shaded triangles, 10 floats a vertex (position, normal, colour, material)
  // material: 0 painted, 1 polished metal (a glint), 2 glowing (unlit)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, mat: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.1); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct, oz) { oz = oz || 0; const Pp = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [Pp(-w / 2, 0, dp / 2), Pp(w / 2, 0, dp / 2), Pp(w / 2, 0, -dp / 2), Pp(-w / 2, 0, -dp / 2)], c = [Pp(-tw / 2, h, td / 2 + oz), Pp(tw / 2, h, td / 2 + oz), Pp(tw / 2, h, -td / 2 + oz), Pp(-tw / 2, h, -td / 2 + oz)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.1)); b.quad(a[3], a[2], a[1], a[0], shade(col, 0.6)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, half) { seg = seg || 6; const R = rings || 4, Pp = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r], lim = half ? Math.ceil(R / 2) : R; for (let i = 0; i < lim; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(Pp(t0, a0), Pp(t1, a1), Pp(t1, a0), col); else if (i === R - 1) b.tri(Pp(t0, a0), Pp(t0, a1), Pp(t1, a0), col); else b.quad(Pp(t0, a0), Pp(t0, a1), Pp(t1, a1), Pp(t1, a0), col); } } },
      // a gable roof along x: w wide (x), d deep (z), ridge h above y
      gable(x, y, z, w, d, h, col) { const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, r = [y + h]; b.quad([x0, y, z1], [x1, y, z1], [x1, r[0], z], [x0, r[0], z], col); b.quad([x1, y, z0], [x0, y, z0], [x0, r[0], z], [x1, r[0], z], shade(col, 0.82)); b.tri([x0, y, z0], [x0, y, z1], [x0, r[0], z], shade(col, 0.9)); b.tri([x1, y, z1], [x1, y, z0], [x1, r[0], z], shade(col, 0.9)); }
    };
    return b;
  }
  // ---------- noise ----------
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  const ridged = (x, z) => { const a = 1 - Math.abs(noise(x, z) * 2 - 1), b2 = 1 - Math.abs(noise(x * 2.3 + 3.1, z * 2.3 + 7.7) * 2 - 1); return a * a * 0.65 + b2 * b2 * 0.35; };
  function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  const polyDist = (x, z, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(x, z, pts[i], pts[i + 1])); return m; };
  function chaikin(pts, n, closed) { let p = pts.map(q => [q[0], q[1]]); for (let k = 0; k < n; k++) { const o = closed ? [] : [p[0]], L = p.length; for (let i = 0; i < (closed ? L : L - 1); i++) { const a = p[i], b = p[(i + 1) % L]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (!closed) o.push(p[L - 1]); p = o; } return p; }
  function resample(pts, step) { const o = [pts[0]]; let carry = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = step - carry; while (s < l) { o.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = l - (s - step); } const e = pts[pts.length - 1], q = o[o.length - 1]; if (Math.hypot(e[0] - q[0], e[1] - q[1]) > step * 0.3) o.push(e); else o[o.length - 1] = e; return o; }

  // ---------- the board: one unit is 60 map pixels; x east, z south, y up ----------
  const SC_ = 60, X0 = -MP.W / 2 / SC_, X1 = MP.W / 2 / SC_, Z0 = -MP.H / 2 / SC_, Z1 = MP.H / 2 / SC_, BASE = -0.75;
  const ux = wx => (wx - MP.W / 2) / SC_, uz = wy => (wy - MP.H / 2) / SC_, wxOf = x => x * SC_ + MP.W / 2, wyOf = z => z * SC_ + MP.H / 2;
  const LL = (lon, lat) => { const [x, y] = MP.toW(lon, lat); return [ux(x), uz(y)]; };
  const lonOf = x => wxOf(x) / 40 + MP.LON0, latOf = z => MP.LAT1 - wyOf(z) / 50;
  const CELL = MP.G / SC_, GW = MP.GW, GH = MP.GH;
  const cellOf = (x, z) => clamp(Math.floor(wyOf(z) / MP.G), 0, GH - 1) * GW + clamp(Math.floor(wxOf(x) / MP.G), 0, GW - 1);
  const ridAt = (x, z) => root.LRMap.at(wxOf(x), wyOf(z));
  // the mountains (the game's ridge lines), each with a height and a width
  const RH = [[0.55, 0.42], [0.85, 0.55], [0.42, 0.36], [0.5, 0.42], [0.42, 0.36], [0.52, 0.5], [0.62, 0.55], [0.5, 0.45], [0.6, 0.6], [0.42, 0.3], [0.8, 0.45], [0.36, 0.38], [0.48, 0.3], [0.3, 0.35], [0.32, 0.3], [0.26, 0.28], [0.42, 0.32], [0.36, 0.22], [0.26, 0.22], [0.42, 0.18], [0.38, 0.2], [0.3, 0.2], [0.3, 0.3], [0.36, 0.32]];
  const RANGES = MP.RIDGES.map((r, i) => ({ pts: r.map(p => LL(p[0], p[1])), h: (RH[i] || [0.35, 0.32])[0] * 1.45, w: (RH[i] || [0.35, 0.32])[1] }));
  const PLATEAUS = [[-4.0, 40.3, 4.2, 2.4, 0.1], [33.5, 38.9, 5.5, 2.0, 0.13], [39.5, 39.2, 3.5, 2.0, 0.16], [38.0, 31.5, 3.0, 2.5, 0.05], [24.5, 46.0, 2.5, 1.4, 0.05], [2.8, 45.4, 1.6, 1.2, 0.07]].map(([lon, lat, rx, ry, h]) => { const c = LL(lon, lat); return { x: c[0], z: c[1], rx: rx * 40 / SC_, rz: ry * 50 / SC_, h }; });
  const RIVW = [[0.03, 0.07], [0.035, 0.09], [0.025, 0.05], [0.025, 0.05], [0.025, 0.05], [0.022, 0.04], [0.025, 0.05], [0.025, 0.05], [0.022, 0.045], [0.025, 0.05], [0.02, 0.035], [0.04, 0.08], [0.03, 0.06], [0.03, 0.06], [0.02, 0.04], [0.02, 0.035]];
  const RIVERS = MP.RIVERS.map((r, i) => ({ pts: r.map(p => LL(p[0], p[1])), w0: (RIVW[i] || [0.025, 0.05])[0], w1: (RIVW[i] || [0.025, 0.05])[1] }));

  // ---------- terrain ----------
  function distField() {
    // chamfer distance from every cell to the nearest cell of the other kind (land or sea), signed: land +, sea -
    const n = GW * GH, L = MP.land, wet = new Uint8Array(n);
    for (let c = 0; c < n; c++) wet[c] = L[c] === 0 ? 1 : 0;
    const D = new Float32Array(n); for (let c = 0; c < n; c++) D[c] = 1e6;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const c = j * GW + i; for (const [di, dj] of [[1, 0], [0, 1]]) { const a = i + di, b = j + dj; if (a >= GW || b >= GH) continue; const e = b * GW + a; if (wet[c] !== wet[e]) { D[c] = 0.5; D[e] = 0.5; } } }
    const pass = (j0, j1, dj, i0, i1, di) => { for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) { const c = j * GW + i; let v = D[c]; const pi = i - di, pj = j - dj; if (pi >= 0 && pi < GW) { const e = j * GW + pi; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; } if (pj >= 0 && pj < GH) { const e = pj * GW + i; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; if (pi >= 0 && pi < GW) { const e2 = pj * GW + pi; if (wet[e2] === wet[c] && D[e2] + 1.414 < v) v = D[e2] + 1.414; } const qi = i + di; if (qi >= 0 && qi < GW) { const e3 = pj * GW + qi; if (wet[e3] === wet[c] && D[e3] + 1.414 < v) v = D[e3] + 1.414; } } D[c] = v; } };
    pass(0, GH, 1, 0, GW, 1); pass(GH - 1, -1, -1, GW - 1, -1, -1);
    for (let c = 0; c < n; c++) D[c] = (wet[c] ? -1 : 1) * (D[c] - 0.5) * CELL;
    return D;
  }
  function sampleGrid(A, x, z) { const fx = wxOf(x) / MP.G - 0.5, fz = wyOf(z) / MP.G - 0.5, i = clamp(Math.floor(fx), 0, GW - 2), j = clamp(Math.floor(fz), 0, GH - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1); return A[j * GW + i] * (1 - u) * (1 - v) + A[j * GW + i + 1] * u * (1 - v) + A[(j + 1) * GW + i] * (1 - u) * v + A[(j + 1) * GW + i + 1] * u * v; }
  const desertOf = (lon, lat) => { let d = 0; if (lat < 33.2) d = smooth(33.2, 31.4, lat); if (lon > 35.6 && lat < 34.5) d = Math.max(d, smooth(35.6, 37, lon) * smooth(34.5, 32.5, lat)); if (lon > 38 && lat < 37.5 && lat > 34.5) d = Math.max(d, 0.45 * smooth(38, 40, lon)); if (lon > 30.2 && lon < 31.8 && lat < 31.4) d *= 0.25 + 0.75 * smooth(0.12, 0.55, Math.abs(lon - 31.05 + (31 - lat) * 0.05)); return clamp(d, 0, 1); };
  function relief(x, z) {
    const lon = lonOf(x), lat = latOf(z);
    let h = 0.045, mt = 0;
    for (const p of PLATEAUS) { const d = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz); h += p.h * (1 - smooth(0.55, 1.05, d)) * (0.75 + 0.5 * fbm(x * 0.5, z * 0.5)); }
    for (const R of RANGES) {
      if (x < R.bb[0] || x > R.bb[1] || z < R.bb[2] || z > R.bb[3]) continue;
      const d = polyDist(x, z, R.pts), m = Math.exp(-Math.pow(d / R.w, 2)); if (m < 0.01) continue;
      const rr = ridged(x * 2.4 + R.h * 7, z * 2.4 - R.h * 3) * 0.7 + ridged(x * 1.2 - 3, z * 1.2 + R.h) * 0.3, f = fbm(x * 0.8 + 4, z * 0.8 - 2);
      h += m * R.h * (0.35 + 0.65 * f) * (0.45 + 0.75 * rr); mt = Math.max(mt, m * R.h * (0.6 + 0.4 * rr));
    }
    const des = desertOf(lon, lat);
    h += (fbm(x * 0.9 + 11, z * 0.9 + 4) - 0.5) * 0.07 * (1 - des * 0.6) + (noise(x * 3.1, z * 3.1) - 0.5) * 0.015;
    if (des > 0.3) h += Math.pow(Math.abs(Math.sin(x * 9 + noise(x * 2, z * 2) * 4)), 3) * 0.012 * des; // dunes
    return [Math.max(0.02, h), mt];
  }
  function buildTerrain(STEP) {
    for (const R of RANGES) { const xs = R.pts.map(p => p[0]), zs = R.pts.map(p => p[1]), m = R.w * 3; R.bb = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m]; }
    const SDG = distField();
    const nx = Math.round((X1 - X0) / STEP) + 1, nz = Math.round((Z1 - Z0) / STEP) + 1, N2 = nx * nz, sx = (X1 - X0) / (nx - 1), sz = (Z1 - Z0) / (nz - 1);
    const H = new Float32Array(N2), SD = new Float32Array(N2), MT = new Float32Array(N2), RV = new Float32Array(N2);
    const RIV = RIVERS.map(r => { const p = resample(chaikin(r.pts, 2), 0.1); p.w0 = r.w0; p.w1 = r.w1; const xs = p.map(q => q[0]), zs = p.map(q => q[1]); p.bb = [Math.min(...xs) - 0.7, Math.max(...xs) + 0.7, Math.min(...zs) - 0.7, Math.max(...zs) + 0.7]; return p; });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * sx, z = Z0 + j * sz, k = j * nx + i, sd = sampleGrid(SDG, x, z);
      let h, mt = 0;
      if (sd > 0) {
        const [rh, m] = relief(x, z); mt = m;
        h = 0.012 + (rh - 0.012) * smooth(0, 0.55, sd) + 0.018 * smooth(0, 0.12, sd);
        let rd = 9;
        for (const r of RIV) { if (x < r.bb[0] || x > r.bb[1] || z < r.bb[2] || z > r.bb[3]) continue; const d = polyDist(x, z, r); rd = Math.min(rd, d); if (d < 0.6) h -= Math.exp(-Math.pow(d / 0.16, 2)) * Math.max(0, h - 0.022) * 0.45; }
        RV[k] = rd;
      } else { h = -0.025 - 0.1 * smooth(0, 0.4, -sd) - 0.32 * smooth(0.5, 3.5, -sd); RV[k] = 9; }
      H[k] = h; SD[k] = sd; MT[k] = mt;
    }
    return { nx, nz, sx, sz, H, SD, MT, RV, RIV, SDG };
  }
  function heightAt(T, x, z) {
    const fi = (x - X0) / T.sx, fj = (z - Z0) / T.sz, i = clamp(Math.floor(fi), 0, T.nx - 2), j = clamp(Math.floor(fj), 0, T.nz - 2), u = clamp(fi - i, 0, 1), v = clamp(fj - j, 0, 1), H = T.H, n = T.nx;
    const h00 = H[j * n + i], h10 = H[j * n + i + 1], h01 = H[(j + 1) * n + i], h11 = H[(j + 1) * n + i + 1];
    return u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }
  const C = { olive: rgb(150, 146, 92), green: rgb(92, 120, 64), patch: rgb(118, 128, 72), sand: rgb(220, 190, 130), dune: rgb(235, 205, 150), hill: rgb(140, 122, 98), rock: rgb(150, 144, 136), rock2: rgb(170, 160, 146), snow: rgb(242, 244, 248), beach: rgb(222, 206, 160), wetsand: rgb(196, 178, 130), shelf: rgb(120, 150, 140), nile: rgb(96, 128, 62), forest: rgb(62, 90, 52) };
  // where things stand: a city spot and camp spots in each province (kept clear of trees)
  // where each province's city stands; refilled for the war's own map when a board is built (buildScene)
  const cityXZ = [];
  const placeCities = () => { cityXZ.length = 0; for (const p of P) cityXZ.push([ux(p.x - 58), uz(p.y + 4)]); }; // (Dec 12) a little further out: the bigger cities and camps stand apart
  const CAMP_SLOTS = [[0.28, 0.1], [0.42, -0.62], [0.95, 0.5], [-0.3, 0.72], [1.05, -0.35], [-0.4, -0.68]];
  function campXZ(p, i) {
    const s = CAMP_SLOTS[i % CAMP_SLOTS.length], a = [ux(P[p].x), uz(P[p].y)];
    for (let f = 1; f > 0.05; f -= 0.2) { const x = a[0] + s[0] * f, z = a[1] + s[1] * f; if (ridAt(x, z) === p && Math.hypot(x - cityXZ[p][0], z - cityXZ[p][1]) > 0.85) return [x, z]; }
    for (let f = 1; f > 0.05; f -= 0.2) { const x = a[0] + s[0] * f, z = a[1] + s[1] * f; if (ridAt(x, z) === p) return [x, z]; }
    return [a[0] + 0.05 * i, a[1] + 0.05 * i];
  }
  // ---------- the scene ----------
  function buildScene(small, u32) {
    placeCities();
    const t0 = (root.performance || Date).now();
    let STEP = small ? 0.16 : 0.12; if (!u32) while (((X1 - X0) / STEP + 1) * ((Z1 - Z0) / STEP + 1) > 65000) STEP += 0.01;
    const T = buildTerrain(STEP), { nx, nz, sx, sz, H, SD, MT, RV } = T, N2 = nx * nz;
    const hAt = (x, z) => heightAt(T, x, z), gAt = (A, x, z) => A[clamp(Math.round((z - Z0) / sz), 0, nz - 1) * nx + clamp(Math.round((x - X0) / sx), 0, nx - 1)];
    // in the empire (a province) or beyond the frontier (barbarian land): blurred so the edge is soft
    const IN = new Float32Array(N2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * sx, z = Z0 + j * sz, r = MP.rid[cellOf(x, z)]; IN[j * nx + i] = r >= 0 ? 1 : MP.land[cellOf(x, z)] ? 0 : 1; }
    for (let pass = 0; pass < 2; pass++) { const o = IN.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; IN[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) / 8; } }
    const WOOD = new Float32Array(N2), OLIVE = new Float32Array(N2);
    const SETTLE = P.map(p => [ux(p.x), uz(p.y), p.value >= 10 ? 1.1 : 0.7]);
    const TV = new Float32Array(N2 * 13), ak = Math.max(2, Math.round(0.4 / sx)), AOK = [[-ak, 0], [ak, 0], [0, -ak], [0, ak], [-ak, -ak], [ak, ak], [-ak, ak], [ak, -ak]];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + i * sx, z = Z0 + j * sz, h = H[k], sd = SD[k], mt = MT[k], lon = lonOf(x), lat = latOf(z);
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const n = norm([(hl - hr) * 1.7 / (2 * sx), 1, (hd - hu) * 1.7 / (2 * sz)]);
      let avg = 0; for (const [di, dj] of AOK) avg += H[clamp(j + dj, 0, nz - 1) * nx + clamp(i + di, 0, nx - 1)]; avg /= 8;
      let ao = 1 - clamp((avg - h) * 2.4, -0.08, 0.25);
      let col, farm = 0, foam = 0;
      if (sd > 0) {
        const f1 = fbm(x * 0.6 + 3, z * 0.6 + 8), f2 = fbm(x * 1.5 - 2, z * 1.5 + 5), des = desertOf(lon, lat), north = smooth(41, 50, lat);
        col = mix(C.olive, C.green, north);
        col = mix(col, C.patch, smooth(0.55, 0.75, f1) * (1 - des) * 0.7);
        col = mix(col, C.sand, des);
        if (des > 0.4) col = mix(col, C.dune, smooth(0.45, 0.8, noise(x * 6, z * 2)) * 0.4);
        // the green Nile and the river valleys
        col = mix(col, mix(C.nile, C.olive, north * 0.5), (1 - smooth(0.05, 0.32, RV[k])) * (0.3 + des * 0.6));
        // forests: the north and the hills
        const wood = clamp(smooth(0.5, 0.75, north + (f2 - 0.5) * 0.6 + mt * 0.5) * (1 - des) * smooth(0.06, 0.25, sd) * (1 - smooth(0.42, 0.6, h)), 0, 1);
        const olive = clamp(smooth(43.5, 41.5, lat) * smooth(33.5, 35.5, lat) * (1 - des) * smooth(0.45, 0.65, noise(x * 1.3 + 7, z * 1.3)) * (1 - smooth(0.25, 0.4, h)), 0, 1);
        WOOD[k] = wood; OLIVE[k] = olive;
        col = mix(col, C.forest, wood * 0.55);
        // farmland round the old settled lands, cut into fields in the shader
        for (const s of SETTLE) { const d = Math.hypot(x - s[0], z - s[1]); if (d < s[2]) farm = Math.max(farm, smooth(s[2], s[2] * 0.3, d)); }
        farm = Math.max(farm, (1 - smooth(0.05, 0.4, RV[k])) * 0.8);
        farm *= (1 - smooth(0.15, 0.32, mt)) * smooth(0.04, 0.25, sd) * (1 - wood * 0.8) * (1 - des * 0.85);
        // rock on the steep slopes and high ground, snow on the highest peaks of the north
        const steep = 1 - n[1];
        col = mix(col, C.hill, smooth(0.25, 0.5, h) * 0.6);
        col = mix(col, mix(C.rock, C.rock2, noise(x * 3, z * 3)), clamp(smooth(0.2, 0.45, steep) * 0.7 + smooth(0.55, 0.85, h) * 0.6, 0, 0.88));
        const snowLine = 0.82 - smooth(36, 46, lat) * 0.18 + (noise(x * 2.4, z * 2.4) - 0.5) * 0.1;
        col = mix(col, C.snow, smooth(snowLine, snowLine + 0.08, h) * (1 - smooth(0.4, 0.6, steep) * 0.6) * 0.92);
        col = mix(col, C.beach, (1 - smooth(0.03, 0.1, sd)) * (1 - smooth(0.04, 0.09, h)) * 0.85);
        // beyond the frontier: muted and darker
        const inp = IN[k], l = (col[0] + col[1] + col[2]) / 3; col = mix(mix([l, l, l], col, 0.45), col, inp); col = shade(col, 0.74 + 0.26 * inp);
        ao *= 1 - wood * 0.14;
      } else {
        const dep = clamp(-h / 0.4, 0, 1);
        col = mix(mix(C.beach, C.wetsand, smooth(0, 0.08, dep)), C.shelf, smooth(0.05, 0.3, dep)); col = mix(col, rgb(36, 70, 86), smooth(0.25, 0.9, dep));
        foam = 1 - smooth(0.05, 0.25, -sd);
      }
      if (sd > 0 && sd < 0.2) foam = 1;
      col = shade(col, 0.95 + noise(x * 5, z * 5) * 0.1);
      TV.set([x, h, z, n[0], n[1], n[2], col[0], col[1], col[2], farm, ao, foam, -clamp(mt * 1.6, 0, 1)], k * 13);
    }
    const TI = N2 > 65535 ? new Uint32Array((nx - 1) * (nz - 1) * 6) : new Uint16Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; TI[q++] = a; TI[q++] = c; TI[q++] = b; TI[q++] = b; TI[q++] = c; TI[q++] = d; }
    // the sea: the same grid at sea level where it's wet. colour = (depth, sea, 0)
    const WV = new Float32Array(N2 * 13), wi = [];
    for (let k = 0; k < N2; k++) WV.set([TV[k * 13], 0, TV[k * 13 + 2], 0, 1, 0, clamp(-H[k] / 0.4, 0, 1), 1, 0, -1, 0, 0, 0], k * 13);
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.min(H[a], H[b], H[c], H[d]) < 0.01) wi.push(a, c, b, b, c, d); }
    // rivers: tapered ribbons in their valleys
    const RVB = [];
    const ribbon = (pts, w0, w1, lift, put) => {
      const n = pts.length, side = [];
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2; side.push([-dz / l * w, dx / l * w]); }
      const L = pts.map((p, i) => { const s = side[i], A = [p[0] - s[0], 0, p[1] - s[1]], B = [p[0] + s[0], 0, p[1] + s[1]], hc = hAt(p[0], p[1]); A[1] = Math.max(hAt(A[0], A[2]), hc, 0) + lift; B[1] = Math.max(hAt(B[0], B[2]), hc, 0) + lift; return [A, B]; });
      for (let i = 0; i < n - 1; i++) put(L[i][0], L[i][1], L[i + 1][1], L[i + 1][0]);
    };
    for (const r of T.RIV) { const pts = r.filter(p => p[0] > X0 + 0.1 && p[0] < X1 - 0.1 && p[1] > Z0 + 0.1 && p[1] < Z1 - 0.1 && gAt(SD, p[0], p[1]) > -0.1); if (pts.length > 1) ribbon(pts, r.w0, r.w1, 0.01, (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) RVB.push(p[0], p[1], p[2], 0, 1, 0, 0.2, 0, 0, -1, 0, 0, 0); }); }
    // ---- trees: one mesh
    const D = Builder();
    let seed = 117; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const clearSpots = [];
    P.forEach((p, i) => { clearSpots.push([cityXZ[i][0], cityXZ[i][1], 0.36]); for (let s = 0; s < 4; s++) { const c = campXZ(i, s); clearSpots.push([c[0], c[1], 0.3]); } clearSpots.push([ux(p.x), uz(p.y + 36), 0.3]); });
    const blocked = (x, z) => clearSpots.some(c => Math.abs(c[0] - x) < c[2] && Math.abs(c[1] - z) < c[2] && Math.hypot(c[0] - x, c[1] - z) < c[2]);
    const CONIF = [rgb(44, 74, 49), rgb(53, 85, 58), rgb(47, 80, 64)], DECID = [rgb(75, 116, 52), rgb(86, 130, 58), rgb(98, 137, 58), rgb(71, 107, 48)], OLV = [rgb(120, 134, 86), rgb(106, 124, 80)], CYP = rgb(46, 72, 44);
    let trees = 0; const maxTrees = small ? 3200 : 7000;
    for (let n = 0; n < maxTrees * 8 && trees < maxTrees; n++) {
      const x = X0 + 0.2 + rnd() * (X1 - X0 - 0.4), z = Z0 + 0.2 + rnd() * (Z1 - Z0 - 0.4), w = gAt(WOOD, x, z), o = gAt(OLIVE, x, z), r0 = rnd();
      const isOlive = r0 < o * 0.35 && w < 0.3; if (!isOlive && r0 > w * 0.9) continue;
      const h = hAt(x, z); if (h < 0.025 || h > 0.62 || gAt(SD, x, z) < 0.08 || gAt(RV, x, z) < 0.05 || blocked(x, z)) continue;
      const lat = latOf(z), mt = gAt(MT, x, z), inp = ridAt(x, z) >= 0 ? 1 : 0.78, s = (isOlive ? 0.065 : 0.1) + rnd() * 0.05;
      D.push(M.T(x, h - 0.005, z)).push(M.Ry(rnd() * TAU)).push(M.S(s, s * (0.85 + rnd() * 0.4), s));
      if (isOlive) { if (rnd() < 0.18) { D.cyl(0, 0, 0, 0.04, 0.2, 3, rgb(74, 52, 32), 0); D.cyl(0, 0.1, 0, 0.14, 1.1, 5, shade(CYP, inp), 0); } else { const c = shade(OLV[(rnd() * 2) | 0], inp); D.cyl(0, 0, 0, 0.06, 0.32, 3, rgb(96, 78, 58), 0); D.ball(0, 0.42, 0, 0.3, c, 6, 3); } }
      else if (lat > 46 || mt > 0.22 || h > 0.32 ? rnd() < 0.8 : rnd() < 0.25) { const c = shade(CONIF[(rnd() * 3) | 0], inp); D.cyl(0, 0, 0, 0.06, 0.25, 3, rgb(74, 52, 32), 0); D.cyl(0, 0.15, 0, 0.32, 0.55, 5, c, 0); D.cyl(0, 0.45, 0, 0.22, 0.5, 5, shade(c, 1.12), 0); }
      else { const c = shade(lat > 44 && rnd() < 0.12 ? rgb(163, 118, 58) : DECID[(rnd() * 4) | 0], inp); D.cyl(0, 0, 0, 0.05, 0.3, 3, rgb(74, 52, 32), 0); D.cyl(0, 0.22, 0, 0.18, 0.2, 6, shade(c, 0.86), 0.34, false); D.cyl(0, 0.42, 0, 0.34, 0.32, 6, c, 0); }
      D.pop().pop().pop(); trees++;
    }
    // ---- the board's sides: earth strata cut away, the sea in section; a porphyry and bronze campaign table under it
    const edge = pts => {
      const LV = [[-0.22, rgb(122, 98, 66), rgb(132, 106, 72)], [-0.48, rgb(140, 116, 80), rgb(120, 100, 72)], [BASE, rgb(98, 80, 60), rgb(80, 66, 52)]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], ha = hAt(xa, za), hb = hAt(xb, zb);
        if (ha < 0 || hb < 0) D.quad([xa, 0, za], [xb, 0, zb], [xb, Math.min(0, hb), zb], [xa, Math.min(0, ha), za], rgb(40, 110, 140), rgb(20, 58, 84));
        let ya = ha, yb = hb;
        if (ha > -0.02 || hb > -0.02) { const ea = ya - 0.04, eb = yb - 0.04; D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], rgb(110, 124, 70), rgb(92, 104, 58)); ya = ea; yb = eb; }
        for (const [L, c0, c1] of LV) { const ea = Math.min(ya, L), eb = Math.min(yb, L); if (ya > ea + 1e-4 || yb > eb + 1e-4) D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], c0, c1); ya = ea; yb = eb; }
      }
    };
    const along = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.14), o = []; for (let k = 0; k <= n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); return o; };
    edge(along(X0, Z1, X1, Z1)); edge(along(X1, Z1, X1, Z0)); edge(along(X1, Z0, X0, Z0)); edge(along(X0, Z0, X0, Z1));
    const porph = rgb(74, 40, 30), porph2 = rgb(96, 54, 40), bronze = rgb(216, 176, 74), cxm = (X0 + X1) / 2, czm = (Z0 + Z1) / 2;
    D.box(cxm, BASE - 0.1, czm, X1 - X0 + 0.5, 0.2, Z1 - Z0 + 0.5, porph, porph2);
    D.mat = 1; D.box(cxm, BASE - 0.005, czm, X1 - X0 + 0.56, 0.03, Z1 - Z0 + 0.56, shade(bronze, 0.9)); D.mat = 0;
    D.box(cxm, BASE - 0.38, czm, X1 - X0 + 1.6, 0.34, Z1 - Z0 + 1.6, shade(porph, 0.6), shade(porph2, 0.8));
    D.mat = 1; D.box(cxm, BASE - 0.22, czm, X1 - X0 + 1.64, 0.04, Z1 - Z0 + 1.64, shade(bronze, 0.75)); D.mat = 0;
    const ms = Math.round(((root.performance || Date).now() - t0));
    return { T, TV, TI, WV, WI: N2 > 65535 ? new Uint32Array(wi) : new Uint16Array(wi), RV: RVB, deco: D.data, ribbon, heightAt: (x, z) => Math.max(0, hAt(x, z)), groundAt: hAt, ms, trees };
  }
  // ---------- province borders: smooth lines traced from the game's raster ----------
  function traceBorders() {
    const rid = MP.rid, land = MP.land, idAt = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH ? -2 : rid[j * GW + i];
    const pairs = new Map();
    const add = (L, R, ax, ay, bx, by) => { const k = L + ',' + R; let p = pairs.get(k); if (!p) { p = { L, R, edges: new Map(), n: 0 }; pairs.set(k, p); } const a = ay * (GW + 1) + ax; (p.edges.get(a) || p.edges.set(a, []).get(a)).push([bx, by]); p.n++; };
    // an edge between cells is oriented so that L is on its left; -1 is barbarian land, -2 off the board
    const edgeBetween = (c1, c2, ax, ay, bx, by) => {
      let L = c1, R = c2;
      if (L < 0 && R < 0) return;
      if (L < 0 || (R >= 0 && L > R)) { [L, R] = [R, L]; [ax, ay, bx, by] = [bx, by, ax, ay]; }
      add(L, R, ax, ay, bx, by);
    };
    for (let j = -1; j < GH; j++) for (let i = -1; i < GW; i++) {
      const a = idAt(i, j);
      const r = idAt(i + 1, j); if (a !== r && j >= 0) edgeBetween(a, r, i + 1, j, i + 1, j + 1);
      const d = idAt(i, j + 1); if (a !== d && i >= 0) edgeBetween(d, a, i, j + 1, i + 1, j + 1);
    }
    void land;
    const chains = [];
    for (const p of pairs.values()) {
      const E = p.edges, key = (x, y) => y * (GW + 1) + x;
      const inc = new Map(); for (const [, list] of E) for (const [bx, by] of list) { const k = key(bx, by); inc.set(k, (inc.get(k) || 0) + 1); }
      const take = k => { const l = E.get(k); if (!l || !l.length) return null; const e = l.pop(); if (!l.length) E.delete(k); return e; };
      const starts = [...E.keys()].filter(k => !inc.get(k)).concat([...E.keys()]);
      for (const s of starts) {
        while (E.has(s)) {
          let k = s; const pts = [[k % (GW + 1), Math.floor(k / (GW + 1))]];
          for (;;) { const e = take(k); if (!e) break; pts.push(e); k = key(e[0], e[1]); if (k === s) break; }
          if (pts.length > 2) chains.push({ L: p.L, R: p.R, closed: key(pts[0][0], pts[0][1]) === key(pts[pts.length - 1][0], pts[pts.length - 1][1]), pts });
        }
      }
    }
    for (const c of chains) {
      let p = c.pts.map(q => [ux(q[0] * MP.G), uz(q[1] * MP.G)]);
      if (c.closed) p.pop();
      const keep = []; for (let i = 0; i < p.length; i++) if (i === 0 || i === p.length - 1 || i % 3 === 0) keep.push(p[i]);
      p = keep.length > 2 ? chaikin(keep, 3, c.closed) : keep; if (c.closed) p.push(p[0]);
      c.p = p;
    }
    return chains;
  }

  // ---------- miniatures (model units: a legionary is 1 tall; facing +z, feet at y = 0) ----------
  const SKIN = [rgb(226, 180, 142), rgb(196, 146, 104), rgb(150, 104, 70)];
  const STEEL = rgb(178, 184, 192), BRASS = rgb(214, 172, 80), GOLD = rgb(242, 200, 80), LEATHER = rgb(92, 62, 38), WOODC = rgb(120, 82, 46), PURPLE = rgb(110, 42, 140);
  const teamOf = pid => hex(COL(pid)), lightOf = pid => mix(hex(COL(pid)), [1, 1, 1], 0.25), darkOf = pid => mix(hex(COL(pid)), [0.12, 0.08, 0.06], 0.45);
  function legionary(b, x, z, pid, sk, ry) {
    const team = teamOf(pid), tunic = mix(rgb(150, 40, 34), team, 0.35), crest = lightOf(pid);
    b.push(M.T(x, 0, z)).push(M.Ry(ry || 0));
    b.box(-0.08, 0.17, 0, 0.1, 0.34, 0.11, sk); b.box(0.08, 0.17, 0, 0.1, 0.34, 0.11, sk);
    b.box(-0.08, 0.03, 0.03, 0.11, 0.06, 0.16, LEATHER); b.box(0.08, 0.03, 0.03, 0.11, 0.06, 0.16, LEATHER);
    b.frus(0, 0.3, 0, 0.36, 0.16, 0.24, 0.34, 0.22, tunic); // the skirt of the tunic
    b.mat = 1; b.frus(0, 0.44, 0, 0.34, 0.3, 0.22, 0.38, 0.24, STEEL); b.mat = 0; // lorica
    b.box(0, 0.47, 0, 0.36, 0.04, 0.24, LEATHER);
    b.box(0.22, 0.6, 0.02, 0.09, 0.26, 0.1, tunic); b.box(-0.22, 0.6, 0.02, 0.09, 0.26, 0.1, tunic);
    b.ball(0, 0.84, 0, 0.1, sk, 6, 4);
    b.mat = 1; b.ball(0, 0.88, 0, 0.12, STEEL, 7, 4, true); b.box(0, 0.86, -0.1, 0.2, 0.05, 0.06, STEEL); b.mat = 0;
    b.box(0, 1.0, -0.01, 0.04, 0.09, 0.24, crest); // the crest
    // the scutum, curved, in the Caesar's colour with a brass boss
    b.push(M.T(-0.2, 0.46, 0.16));
    for (let k = 0; k < 3; k++) { const a0 = (k - 1.5) * 0.35, a1 = (k - 0.5) * 0.35, r = 0.42; b.quad([Math.sin(a0) * r, -0.32, Math.cos(a0) * r - r], [Math.sin(a1) * r, -0.32, Math.cos(a1) * r - r], [Math.sin(a1) * r, 0.32, Math.cos(a1) * r - r], [Math.sin(a0) * r, 0.32, Math.cos(a0) * r - r], k === 1 ? team : shade(team, 0.85)); b.quad([Math.sin(a1) * r, -0.32, Math.cos(a1) * r - r - 0.03], [Math.sin(a0) * r, -0.32, Math.cos(a0) * r - r - 0.03], [Math.sin(a0) * r, 0.32, Math.cos(a0) * r - r - 0.03], [Math.sin(a1) * r, 0.32, Math.cos(a1) * r - r - 0.03], LEATHER); }
    b.box(0, 0, 0.012, 0.3, 0.03, 0.02, BRASS); b.box(0, 0.3, 0.004, 0.32, 0.025, 0.02, BRASS); b.box(0, -0.3, 0.004, 0.32, 0.025, 0.02, BRASS);
    b.mat = 1; b.ball(0, 0, 0.03, 0.06, BRASS, 6, 3, true); b.mat = 0;
    b.pop();
    // the pilum
    b.push(M.T(0.27, 0.5, 0.06)).push(M.Rx(-0.12)); b.box(0, 0.3, 0, 0.03, 1.1, 0.03, WOODC); b.mat = 1; b.box(0, 0.95, 0, 0.02, 0.25, 0.02, STEEL); b.mat = 0; b.pop().pop();
    b.pop().pop();
  }
  function horse(b, coat, mane) {
    b.box(0, 0.62, 0, 0.32, 0.32, 0.95, coat);
    b.push(M.T(0, 0.78, 0.42)).push(M.Rx(-0.75)); b.box(0, 0.18, 0, 0.18, 0.44, 0.22, coat); b.pop().pop();
    b.push(M.T(0, 1.02, 0.66)).push(M.Rx(0.5)); b.box(0, 0, 0.06, 0.16, 0.16, 0.34, coat); b.pop().pop();
    b.push(M.T(0, 0.92, 0.48)).push(M.Rx(-0.75)); b.box(0, 0.12, -0.08, 0.06, 0.4, 0.08, mane); b.pop().pop();
    for (const [lx, lz] of [[-0.11, 0.36], [0.11, 0.36], [-0.11, -0.36], [0.11, -0.36]]) { b.box(lx, 0.25, lz, 0.08, 0.5, 0.09, coat); b.box(lx, 0.03, lz, 0.09, 0.06, 0.1, shade(mane, 0.8)); }
    b.push(M.T(0, 0.66, -0.5)).push(M.Rx(0.5)); b.box(0, -0.15, 0, 0.06, 0.36, 0.06, mane); b.pop().pop();
  }
  function rider(b, pid, caesar, lance) {
    const team = teamOf(pid), cloak = caesar ? PURPLE : team, sk = SKIN[caesar ? 0 : 1];
    b.box(0, 0.8, 0, 0.36, 0.06, 0.4, caesar ? GOLD : shade(team, 0.8)); // saddle cloth
    b.box(-0.15, 0.72, 0.06, 0.08, 0.28, 0.1, LEATHER); b.box(0.15, 0.72, 0.06, 0.08, 0.28, 0.1, LEATHER);
    b.mat = 1; b.frus(0, 0.84, 0, 0.3, 0.32, 0.2, 0.32, 0.22, caesar ? GOLD : STEEL); b.mat = 0;
    b.frus(0, 0.82, -0.13, 0.36, 0.36, 0.05, 0.3, 0.04, cloak); // the cloak
    b.push(M.T(0, 1.15, -0.14)).push(M.Rx(-0.35)); b.box(0, -0.25, 0, 0.36, 0.5, 0.04, cloak); b.pop().pop();
    b.ball(0, 1.27, 0, 0.1, sk, 6, 4);
    if (caesar) { b.mat = 1; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.box(Math.cos(a) * 0.1, 1.31, Math.sin(a) * 0.1, 0.06, 0.035, 0.06, GOLD); } b.mat = 0; }
    else { b.mat = 1; b.ball(0, 1.3, 0, 0.12, STEEL, 7, 4, true); b.mat = 0; b.box(0, 1.43, 0, 0.24, 0.1, 0.04, lightOf(pid)); }
    if (lance) { b.push(M.T(0.22, 1.0, 0.1)).push(M.Rx(-0.45)); b.box(0, 0.35, 0, 0.03, 1.4, 0.03, WOODC); b.mat = 1; b.box(0, 1.05, 0, 0.025, 0.16, 0.025, STEEL); b.mat = 0; b.pop().pop(); b.cyl(-0.22, 0.85, 0, 0.17, 0.04, 9, team); b.mat = 1; b.ball(-0.24, 0.85 + 0.02, 0, 0.04, BRASS, 5, 3); b.mat = 0; }
    else { b.push(M.T(0.2, 1.08, 0.12)).push(M.Rx(-1.0)); b.box(0, 0, 0, 0.08, 0.28, 0.08, cloak); b.mat = 1; b.box(0, 0.28, 0, 0.03, 0.32, 0.02, STEEL); b.mat = 0; b.pop().pop(); }
  }
  function leaderModel(pid, caesar) { const b = Builder(); horse(b, caesar ? rgb(232, 226, 214) : rgb(122, 78, 44), caesar ? rgb(200, 190, 176) : rgb(52, 34, 22)); rider(b, pid, caesar, false); return b.data; }
  function cavalryModel(pid) { const b = Builder(); horse(b, rgb(96, 64, 40), rgb(40, 28, 20)); rider(b, pid, false, true); return b.data; }
  function infantryModel(pid, n) { const b = Builder(), sl = [[-0.3, 0.12], [0.3, 0.12], [0, -0.3], [-0.6, -0.3], [0.6, -0.3]]; for (let i = 0; i < n; i++) legionary(b, sl[i][0], sl[i][1], pid, SKIN[i % 3], (i - 1) * 0.06); return b.data; }
  function catapultModel(pid) {
    const b = Builder(), w = WOODC, dk = shade(WOODC, 0.7);
    b.box(-0.26, 0.12, 0, 0.1, 0.1, 1.1, w); b.box(0.26, 0.12, 0, 0.1, 0.1, 1.1, w);
    b.box(0, 0.12, 0.42, 0.62, 0.08, 0.1, w); b.box(0, 0.12, -0.42, 0.62, 0.08, 0.1, w);
    for (const [x, z] of [[-0.33, 0.38], [0.33, 0.38], [-0.33, -0.38], [0.33, -0.38]]) { b.push(M.T(x, 0.14, z)).push(M.Rz(Math.PI / 2)); b.cyl(0, -0.04, 0, 0.14, 0.08, 8, dk, 0.14, shade(dk, 1.2)); b.pop().pop(); }
    b.box(-0.24, 0.42, 0.18, 0.08, 0.55, 0.08, w); b.box(0.24, 0.42, 0.18, 0.08, 0.55, 0.08, w); b.box(0, 0.66, 0.18, 0.56, 0.08, 0.1, w);
    b.box(0, 0.24, -0.1, 0.24, 0.14, 0.18, rgb(170, 150, 110)); // the rope torsion bundle
    b.push(M.T(0, 0.26, -0.1)).push(M.Rx(0.95)); b.box(0, 0.36, 0, 0.08, 0.76, 0.08, w); b.cyl(0, 0.72, 0, 0.1, 0.07, 7, dk, 0.13); b.pop().pop();
    b.box(0, 0.9, 0.18, 0.02, 0.4, 0.02, dk); b.push(M.T(0, 1.06, 0.18)); b.quad([0, 0, 0], [0.22, -0.02, 0], [0.22, 0.1, 0], [0, 0.12, 0], teamOf(pid)); b.quad([0.22, -0.02, 0], [0, 0, 0], [0, 0.12, 0], [0.22, 0.1, 0], teamOf(pid)); b.pop();
    return b.data;
  }
  // the standard: pole at the origin, the cloth hangs from a crossbar along +x (the vertex shader waves it)
  function poleModel(caesar) { const b = Builder(), H = caesar ? 2.3 : 2.0; b.cyl(0, 0, 0, 0.035, H, 6, WOODC); b.mat = 1; b.box(0.3, H - 0.12, 0, 0.62, 0.04, 0.04, GOLD); b.ball(0, H + 0.08, 0, 0.08, GOLD, 6, 4); b.box(0, H + 0.14, 0, 0.36, 0.06, 0.04, GOLD); b.box(0, H + 0.2, 0, 0.04, 0.14, 0.04, GOLD); if (caesar) for (let k = 0; k < 3; k++) { b.cyl(0, H - 0.5 - k * 0.3, 0, 0.11, 0.05, 8, GOLD); } b.mat = 0; return b.data; }
  function clothModel(pid, caesar) { const b = Builder(), c = caesar ? mix(teamOf(pid), PURPLE, 0.25) : teamOf(pid), w = 0.6, h = caesar ? 0.72 : 0.6; for (const zz of [0.004, -0.004]) { const q = (x0, y0, x1, y1, col) => zz > 0 ? b.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], col) : b.quad([x1, y0, zz], [x0, y0, zz], [x0, y1, zz], [x1, y1, zz], col); q(0, -h, w, 0, c); q(0, -h - 0.06, w, -h, GOLD); q(0.24, -h * 0.62, 0.36, -h * 0.38, GOLD); } return b.data; }
  function baseModel(pid, r) { const b = Builder(), c = teamOf(pid); b.cyl(0, 0, 0, r, 0.1, 24, shade(c, 0.8), r * 0.97, shade(c, 1.05)); b.cyl(0, 0.1, 0, r * 0.86, 0.012, 24, mix(rgb(120, 104, 70), c, 0.25), r * 0.86, mix(rgb(132, 118, 80), c, 0.2)); return b.data; }
  function signModel() { const b = Builder(); b.box(0, 0.5, 0, 0.06, 1.0, 0.06, WOODC); b.push(M.T(0, 0.86, 0.04)); b.quad([-0.05, -0.12, 0], [0.5, -0.12, 0], [0.6, 0, 0], [-0.05, 0.12, 0], rgb(216, 178, 119)); b.tri([0.5, -0.12, 0], [0.6, 0, 0], [0.5, 0.12, 0], rgb(216, 178, 119)); b.quad([-0.05, 0.12, 0], [0.6, 0, 0], [0.5, 0.12, 0], [-0.05, 0.12, 0], rgb(216, 178, 119)); b.pop(); return b.data; }
  // a galley: bow (with its ram) toward +z
  function galleyHull(pid) {
    const b = Builder(), hull = rgb(92, 60, 38), dk = rgb(60, 40, 26), deck = rgb(150, 112, 70), team = teamOf(pid);
    const O = [[0, 1.75], [0.24, 1.3], [0.36, 0.6], [0.38, -0.5], [0.3, -1.2], [0, -1.5], [-0.3, -1.2], [-0.38, -0.5], [-0.36, 0.6], [-0.24, 1.3]];
    for (let i = 0; i < O.length; i++) { const a = O[i], c = O[(i + 1) % O.length]; b.quad([a[0] * 0.55, -0.16, a[1] * 0.92], [c[0] * 0.55, -0.16, c[1] * 0.92], [c[0], 0.16, c[1]], [a[0], 0.16, a[1]], hull); }
    for (let i = 1; i < O.length - 1; i++) b.tri([O[0][0], 0.16, O[0][1]], [O[i + 1][0], 0.16, O[i + 1][1]], [O[i][0], 0.16, O[i][1]], deck);
    for (let i = 0; i < O.length; i++) { const a = O[i], c = O[(i + 1) % O.length]; b.quad([a[0] * 1.01, 0.05, a[1]], [c[0] * 1.01, 0.05, c[1]], [c[0] * 1.01, 0.12, c[1]], [a[0] * 1.01, 0.12, a[1]], team); }
    b.mat = 1; b.frus(0, -0.06, 1.75, 0.08, 0.1, 0.5, 0.06, 0.4, BRASS, null, 0.12); b.mat = 0; // the ram
    for (let k = 0; k < 6; k++) { const a = k / 6 * 1.6; b.box(0, 0.2 + Math.sin(a) * 0.5, -1.45 + Math.cos(a) * 0.3 - 0.3, 0.08, 0.1, 0.12, dk); } // the curled stern
    b.box(0, 0.24, -0.9, 0.42, 0.14, 0.4, dk); b.box(0, 0.33, -0.9, 0.46, 0.04, 0.44, team);
    b.cyl(0, 0.16, 0.15, 0.04, 1.7, 6, WOODC); b.box(0, 1.65, 0.15, 1.3, 0.05, 0.05, WOODC);
    // the sail, a little bellied, in the Caesar's colour with a band
    const sw = 0.6, top = 1.62, bot = 0.62, belly = 0.12;
    for (let k = 0; k < 4; k++) { const x0 = -sw + k * sw / 2, x1 = x0 + sw / 2, z0 = 0.2 + Math.sin((k / 4) * Math.PI) * belly, z1 = 0.2 + Math.sin(((k + 1) / 4) * Math.PI) * belly, c = k === 1 || k === 2 ? mix(team, [1, 1, 1], 0.15) : team; b.quad([x0, bot, z0], [x1, bot, z1], [x1, top, z1 - 0.04], [x0, top, z0 - 0.04], c); b.quad([x1, bot, z1 - 0.01], [x0, bot, z0 - 0.01], [x0, top, z0 - 0.05], [x1, top, z1 - 0.05], shade(c, 0.85)); }
    b.box(0, (top + bot) / 2, 0.2 + belly + 0.005, 0.12, top - bot, 0.01, rgb(240, 230, 200));
    return b.data;
  }
  function oarsModel() { const b = Builder(); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const z = -0.8 + k * 0.28; b.push(M.T(s * 0.36, 0.08, z)).push(M.Rz(s * 0.55)); b.box(s * 0.35, 0, 0, 0.75, 0.025, 0.025, rgb(140, 104, 64)); b.box(s * 0.7, 0, 0, 0.14, 0.012, 0.07, rgb(150, 112, 70)); b.pop().pop(); } return b.data; }
  // a Roman town: a temple, red-roofed houses round a forum; walls and towers when it is fortified
  function cityModel(fort, sd, wood) { // wood: a wooden wall (Resources on); otherwise the wall is stone
    const b = Builder(); let s = sd; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const marble = rgb(238, 232, 218), stone = rgb(204, 192, 168), roof = rgb(176, 82, 52), walls = [rgb(232, 214, 176), rgb(224, 200, 160), rgb(240, 226, 196), rgb(214, 186, 150)];
    b.cyl(0, -0.05, 0, 1.05, 0.08, 14, stone, 1.0, mix(stone, marble, 0.4));
    // the temple
    b.push(M.T(-0.05, 0.03, -0.12));
    b.box(0, 0.06, 0, 0.82, 0.12, 0.56, marble); b.box(0, 0.14, 0.32, 0.5, 0.04, 0.12, marble); b.box(0, 0.11, 0.36, 0.5, 0.04, 0.12, marble);
    for (let k = 0; k < 6; k++) for (const zz of [0.22, -0.22]) b.cyl(-0.33 + k * 0.132, 0.12, zz, 0.035, 0.36, 6, marble);
    b.box(0, 0.32, 0, 0.66, 0.36, 0.3, mix(marble, stone, 0.3));
    b.box(0, 0.51, 0, 0.84, 0.06, 0.56, marble);
    b.push(M.Ry(Math.PI / 2)); b.gable(0, 0.54, 0, 0.56, 0.84, 0.2, roof); b.pop();
    b.pop();
    // houses
    const spots = [[0.62, 0.35], [0.66, -0.3], [-0.64, 0.38], [-0.68, -0.28], [0.2, 0.66], [-0.3, 0.66], [0.4, -0.68], [-0.22, -0.72], [0.78, 0.02], [-0.8, 0.05]];
    for (const [x, z] of spots) { if (r() < 0.12) continue; const w = 0.22 + r() * 0.12, d = 0.18 + r() * 0.1, h = 0.14 + r() * 0.12, rot = Math.round(r() * 2) * Math.PI / 2 + (r() - 0.5) * 0.3; b.push(M.T(x, 0, z)).push(M.Ry(rot)); b.box(0, h / 2, 0, w, h, d, walls[(r() * 4) | 0]); b.gable(0, h, 0, w + 0.04, d + 0.04, 0.09, shade(roof, 0.9 + r() * 0.2)); b.pop().pop(); }
    if (fort) { // walls with towers
      const R = 1.2, n = 20, wc = wood ? rgb(142, 100, 60) : rgb(196, 182, 156);
      for (let k = 0; k < n; k++) { if (k === 4) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2, l = 2 * R * Math.sin(Math.PI / n); b.push(M.T(Math.cos(am) * R, 0, Math.sin(am) * R)).push(M.Ry(-am + Math.PI / 2)); b.box(0, 0.16, 0, l + 0.02, 0.32, 0.1, wc); for (let c = -1; c <= 1; c++) b.box(c * l * 0.33, 0.36, 0, l * 0.18, 0.08, 0.1, wc); b.pop().pop(); }
      for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; b.cyl(Math.cos(a) * R, 0, Math.sin(a) * R, 0.16, 0.48, 8, shade(wc, 0.95), 0.16, shade(wc, 1.1)); for (let c = 0; c < 6; c++) { const ca = c / 6 * TAU; b.box(Math.cos(a) * R + Math.cos(ca) * 0.13, 0.52, Math.sin(a) * R + Math.sin(ca) * 0.13, 0.07, 0.08, 0.07, wc); } }
      // the gate
      const ga = 4.5 / n * TAU; b.push(M.T(Math.cos(ga) * R, 0, Math.sin(ga) * R)).push(M.Ry(-ga + Math.PI / 2)); b.box(-0.2, 0.22, 0, 0.14, 0.44, 0.16, wc); b.box(0.2, 0.22, 0, 0.14, 0.44, 0.16, wc); b.box(0, 0.4, 0, 0.54, 0.1, 0.16, wc); b.pop().pop();
    }
    return b.data;
  }
  // one wall round a city (deeper sieges, Dec 6, 2026: up to 3, innermost first), in city-model units: R its radius,
  // wood or stone, lvl 0 (whole) to 2 (badly battered: gaps, fallen crenels, broken towers)
  // a wall ring of radius R around a city, styled by its kind (wallTypes, Dec 6, 2026): 'wood' a palisade of pointed
  // stakes with timber towers, 'ramp' a rampart (an earth bank on a stone footing, a timber breastwork on top), 'stone'
  // (and the plain 'wall' with Resources off) a crenellated stone wall with round towers. lvl 0..2: how battered it is.
  function wallRingModel(R, kind, lvl, sd) {
    const b = Builder(), n = Math.round(14 + R * 5), wood = kind === 'wood', ramp = kind === 'ramp';
    const wc = wood ? rgb(142, 100, 60) : ramp ? rgb(150, 116, 74) : rgb(196, 182, 156), rub = wood ? rgb(110, 78, 48) : ramp ? rgb(120, 92, 60) : rgb(160, 150, 130);
    const timber = rgb(126, 88, 52), footing = rgb(170, 160, 140);
    let s = sd; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const gate = Math.round(n * 0.22);
    for (let k = 0; k < n; k++) {
      if (k === gate) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, am = (a0 + a1) / 2, l = 2 * R * Math.sin(Math.PI / n), x = r();
      b.push(M.T(Math.cos(am) * R, 0, Math.sin(am) * R)).push(M.Ry(-am + Math.PI / 2));
      if (x < lvl * 0.16) { b.box(0, 0.04, 0, l * 0.7, 0.08, 0.16, rub); b.pop().pop(); continue; } // a breach: rubble
      const low = x < lvl * 0.4;
      if (wood) { // stakes, each sharpened, side by side
        const m = 4, sw = (l + 0.02) / m;
        for (let j = 0; j < m; j++) { const hh = (low ? 0.18 : 0.28) + r() * 0.05, xx = -l / 2 + sw * (j + 0.5); b.box(xx, hh / 2, 0, sw * 0.86, hh, 0.08, shade(wc, 0.92 + r() * 0.16)); b.frus(xx, hh, 0, sw * 0.86, 0.07, 0.08, 0.01, 0.01, shade(wc, 1.05)); }
        b.box(0, 0.16, -0.05, l + 0.02, 0.035, 0.03, timber); // the rail that ties them
      } else if (ramp) { // an earth bank on a stone footing, a timber breastwork on top
        b.box(0, 0.04, 0, l + 0.03, 0.08, 0.26, footing);
        b.frus(0, 0.08, 0, l + 0.03, low ? 0.1 : 0.16, 0.24, l + 0.03, 0.12, wc, shade(wc, 1.12));
        if (!low) for (let c = -1; c <= 1; c++) if (r() > lvl * 0.25) b.box(c * l * 0.33, 0.29, 0, l * 0.24, 0.07, 0.05, timber);
      } else { // stone: a wall with crenels
        const hgt = 0.32 * (low ? 0.55 + r() * 0.3 : 1);
        b.box(0, hgt / 2, 0, l + 0.02, hgt, 0.1, wc);
        if (hgt > 0.3) for (let c = -1; c <= 1; c++) if (r() > lvl * 0.25) b.box(c * l * 0.33, hgt + 0.04, 0, l * 0.18, 0.08, 0.1, wc);
      }
      b.pop().pop();
    }
    const towers = ramp ? 0 : 4 + Math.round(R > 1.4 ? 2 : 0);
    for (let k = 0; k < towers; k++) {
      const a = k / towers * TAU + 0.4 + R, broken = r() < lvl * 0.35, th = broken ? 0.24 : 0.48, tx = Math.cos(a) * R, tz = Math.sin(a) * R;
      if (wood) { // a timber tower on posts, with a little roof
        b.push(M.T(tx, 0, tz)).push(M.Ry(-a)); b.box(0, th / 2, 0, 0.2, th, 0.2, shade(timber, 0.95)); if (!broken) { b.box(0, th + 0.02, 0, 0.26, 0.04, 0.26, timber); b.frus(0, th + 0.04, 0, 0.26, 0.1, 0.26, 0.02, 0.02, rgb(96, 66, 40)); } b.pop().pop();
      } else {
        b.cyl(tx, 0, tz, 0.16, th, 8, shade(wc, 0.95), 0.16, shade(wc, 1.1));
        if (!broken) for (let c = 0; c < 6; c++) { const ca = c / 6 * TAU; b.box(tx + Math.cos(ca) * 0.13, 0.52, tz + Math.sin(ca) * 0.13, 0.07, 0.08, 0.07, wc); }
      }
    }
    const gc = wood || ramp ? timber : wc, gh = ramp ? 0.36 : 0.44;
    const ga = (gate + 0.5) / n * TAU; b.push(M.T(Math.cos(ga) * R, 0, Math.sin(ga) * R)).push(M.Ry(-ga + Math.PI / 2)); b.box(-0.2, gh / 2, 0, 0.14, gh, 0.16, gc); b.box(0.2, gh / 2, 0, 0.14, gh, 0.16, gc); b.box(0, gh - 0.04, 0, 0.54, 0.1, 0.16, gc); b.pop().pop();
    return b.data;
  }
  function flagModel(pid, w, h) { const b = Builder(), c = teamOf(pid); for (const zz of [0.003, -0.003]) { const q = (x0, y0, x1, y1, col) => zz > 0 ? b.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], col) : b.quad([x1, y0, zz], [x0, y0, zz], [x0, y1, zz], [x1, y1, zz], col); q(0, 0, w, h, c); q(0, h * 0.42, w, h * 0.58, GOLD); } return b.data; }
  function flagPole(hgt) { const b = Builder(); b.cyl(0, 0, 0, 0.012, hgt, 5, rgb(110, 80, 50)); b.mat = 1; b.ball(0, hgt + 0.01, 0, 0.02, GOLD, 5, 3); b.mat = 0; return b.data; }
  function ringModel(r0, r1, dash, n) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform vec3 uGrade;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n, float ao){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.30, 0.24, 0.24), vec3(0.52, 0.55, 0.64), hemi) * ao;
      return c * (amb + vec3(1.0, 0.88, 0.70) * 0.95 * d * mix(0.7, 1.0, ao)); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.45);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.1); return col * uGrade; }`;
  // province tint, weather and highlights, sampled from the game's raster
  const OVER = `uniform sampler2D uId; uniform sampler2D uPal; uniform sampler2D uOwn; uniform vec4 uMap;
    vec3 overlay(vec3 col, vec3 w){
      vec2 uv = vec2((w.x - uMap.x) * uMap.z, (w.z - uMap.y) * uMap.w);
      vec4 own = texture2D(uOwn, uv); col = mix(col, own.rgb, own.a);
      float id = floor(texture2D(uId, uv).r * 255.0 + 0.5) - 1.0;
      if (id >= 0.0) { float px = (id + 0.5) / 128.0; vec4 wx = texture2D(uPal, vec2(px, 0.625)); col = mix(col, wx.rgb, wx.a * (0.55 + 0.45 * vnoise(w.xz * 7.0)));
        vec4 hf = texture2D(uPal, vec2(px, 0.125)); col = mix(col, hf.rgb, hf.a); }
      return col; }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uFlag;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ vec3 p = aP; if (uFlag > 0.0) { float x = p.x; p.z += (sin(x * 9.0 - uTime * 6.0 + uFlag * 1.7) * 0.6 + sin(x * 17.0 - uTime * 9.0 + uFlag) * 0.25) * x * 0.25; }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = aT; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      if (vT > 1.5) { gl_FragColor = vec4(vC * (1.0 + uGlow), 1.0); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
      vec3 col = lit(vC, n, 1.0);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(1.0, 0.85, 0.65) * rim * 0.12;
      if (vT > 0.5) { vec3 h = normalize(uLight + v); col += vec3(1.0, 0.92, 0.75) * pow(max(dot(n, h), 0.0), 30.0) * 0.55; }
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec4 aM; uniform mat4 uVP; uniform float uTime;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ vec3 p = aP;
      if (aM.x < -0.5) { float amp = 0.006 * smoothstep(0.02, 0.3, aC.x) * aC.y; p.y += (sin(p.x * 1.9 + uTime * 1.3) * 0.5 + cos(p.z * 2.3 + uTime * 1.1) * 0.5) * amp; }
      vW = p; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_T = PREC + COMMON + OVER + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM; uniform float uDetail; uniform float uSnowH;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.9 + 0.12 * vnoise(p * 7.0) + 0.06 * vnoise(p * 29.0);
      float rough = smoothstep(0.1, 0.35, 1.0 - n.y) * 0.5 + clamp(-vM.w, 0.0, 1.0);
      if (rough > 0.01) { float e = 0.04, b0 = vnoise(p * 9.0), bx = vnoise((p + vec2(e, 0.0)) * 9.0), bz = vnoise((p + vec2(0.0, e)) * 9.0);
        float b1 = vnoise(p * 23.0 + 5.0), bx1 = vnoise((p + vec2(e * 0.4, 0.0)) * 23.0 + 5.0), bz1 = vnoise((p + vec2(0.0, e * 0.4)) * 23.0 + 5.0);
        n = normalize(n + vec3((b0 - bx) * 6.0 + (b1 - bx1) * 3.0, 0.0, (b0 - bz) * 6.0 + (b1 - bz1) * 3.0) * min(1.0, rough) * 0.35); c *= 1.0 - min(1.0, rough) * 0.1 * b1; }
      if (vM.x > 0.02) {
        vec2 q = p * 7.0 + vec2(vnoise(p * 2.0) * 0.6); vec2 cell = floor(q), f = fract(q); float h = hash(cell);
        vec3 fc = h < 0.3 ? vec3(0.78, 0.70, 0.42) : h < 0.55 ? vec3(0.55, 0.62, 0.34) : h < 0.7 ? vec3(0.62, 0.50, 0.32) : h < 0.85 ? vec3(0.68, 0.70, 0.42) : vec3(0.50, 0.58, 0.32);
        fc = mix(c, fc, 0.45 + 0.35 * uDetail); fc *= 0.94 + 0.06 * sin((h > 0.5 ? f.x : f.y) * 60.0);
        float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); fc = mix(fc, c * 0.85, (1.0 - smoothstep(0.02, 0.06, e)) * uDetail * 0.6);
        c = mix(c, fc, smoothstep(0.05, 0.5, vM.x) * step(0.2, hash(cell + 7.0)) * 0.8);
      }
      float sn = smoothstep(uSnowH, uSnowH + 0.06, vW.y + (vnoise(p * 5.0) - 0.5) * 0.06) * smoothstep(0.35, 0.8, n.y); c = mix(c, vec3(0.95, 0.96, 0.98), sn * 0.85);
      vec3 col = lit(c, n, vM.y);
      col = overlay(col, vW);
      float y = vW.y + 0.006 * sin(uTime * 1.6 + p.x * 3.0 + p.y * 2.0);
      float surf = (1.0 - smoothstep(0.0, 0.01, abs(y - 0.003))) * vM.z; col = mix(col, vec3(0.96, 0.97, 0.95), surf * 0.7);
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  const FS_W = PREC + COMMON + OVER + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ float t = uTime; vec2 p = vW.xz; float depth = vC.x, sea = vC.y;
      float nx = (vnoise(p * 7.0 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 9.0 + vec2(-t * 0.2, t * 0.3) + 7.0)) * 0.07 + sin(p.x * 5.2 + p.y * 1.7 + t * 1.4) * 0.02 * sea;
      float nz = (vnoise(p * 8.0 + vec2(-t * 0.3, t * 0.15) + 3.0) - vnoise(p * 6.5 + vec2(t * 0.2, -t * 0.3) + 11.0)) * 0.07 + cos(p.y * 5.6 - t * 1.2) * 0.02 * sea;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec3 deep = vec3(0.04, 0.16, 0.30), mid = vec3(0.08, 0.34, 0.48), shallow = vec3(0.22, 0.58, 0.62);
      vec3 c = mix(shallow, mid, smoothstep(0.0, 0.25, depth)); c = mix(c, deep, smoothstep(0.25, 1.0, depth));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.62 + 0.42 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.9, 0.7) * pow(max(dot(n, hv), 0.0), 260.0) * 0.35;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.5)), v), 0.0), 5.0); col = mix(col, vec3(0.70, 0.66, 0.66), fr * 0.3);
      float shore = 1.0 - smoothstep(0.0, 0.06, depth); float river = 1.0 - step(0.2, sea);
      float bands = smoothstep(0.65, 1.0, sin(depth * 70.0 - t * 2.0 + vnoise(p * 4.0) * 3.0)) * shore * step(0.5, sea);
      col = mix(col, vec3(0.94, 0.95, 0.92), bands * 0.45);
      float a = mix(0.62, 0.95, smoothstep(0.0, 0.25, depth)); a = mix(a, 0.92, river);
      col = mix(col, vec3(0.24, 0.47, 0.55) * (0.75 + 0.35 * d) + vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 60.0) * 0.4, river * 0.85);
      col = overlay(col, vW);
      gl_FragColor = vec4(grade(col, vW), a); }`;
  // ribbons: lines draped on the land; their width is kept in screen pixels
  const VS_R = `attribute vec3 aP; attribute vec2 aS; attribute vec2 aE; attribute vec4 aC; uniform mat4 uVP; uniform float uPx; uniform float uW; uniform float uOff;
    varying vec2 vE; varying vec4 vC;
    void main(){ vec3 p = aP; p.xz += aS * (uOff + aE.y * uW) * uPx; vE = aE; vC = aC; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_R = PREC + `varying vec2 vE; varying vec4 vC; uniform vec4 uTint; uniform float uDash; uniform float uSoft; uniform float uTime;
    void main(){ float e = abs(vE.y); float a = uSoft > 0.0 ? pow(1.0 - e, 1.6) : 1.0 - smoothstep(0.55, 1.0, e);
      if (uDash > 0.0) a *= step(0.45, fract(vE.x * uDash - uTime * 0.8));
      vec4 c = vC * uTint; gl_FragColor = vec4(c.rgb, c.a * a); }`;

  // opts.view: the Babylon.js view (view3d.js, LRView3D, already loaded). With it the map, the cities, the legions and
  // their shadows are a Babylon scene; everything else here (the replay of the fx queue and its timing, the camera,
  // taps and picking, the labels and plates, the arena) stays the same. Without it, or if it can't start, this is the
  // hand-written WebGL 1 board it has always been.
  function Renderer(canvas, hooks, opts) {
    hooks = hooks || {}; opts = opts || {};
    const small = Math.min(screen.width, screen.height) < 700;
    let BJ = null, gl = null;
    if (opts.view) { BJ = opts.view.create(canvas, { small, lost: () => { if (hooks.lost) hooks.lost(); else root.location.reload(); } }); if (!BJ) return null; gl = BJ.gl; }
    else gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true, stencil: true });
    if (!gl) return null;
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    const U32 = BJ ? true : !!gl.getExtension('OES_element_index_uint');
    // a phone can drop the GL context (for example in the background): stop drawing, and when it comes back let the
    // game reload itself (local games are saved after every move; online rooms rejoin). Babylon reports it itself.
    let lost = false;
    if (BJ) BJ.onLost(() => { lost = true; });
    else {
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { if (hooks.lost) hooks.lost(); else root.location.reload(); });
    }
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = {}; for (const a of names) A[a] = gl.getAttribLocation(p, a);
      const U = {}; for (const k of ['uVP', 'uM', 'uTime', 'uFlag', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uGlow', 'uFogN', 'uFogF', 'uDetail', 'uId', 'uPal', 'uOwn', 'uMap', 'uPx', 'uW', 'uOff', 'uDash', 'uSoft', 'uGrade', 'uSnowH']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    if (BJ) BJ.rawBegin(); // the arena's programs live on Babylon's context: keep Babylon's state cache honest
    const PO = program(VS_O, FS_O, ['aP', 'aN', 'aC', 'aT']), PT = program(VS_T, FS_T, ['aP', 'aN', 'aC', 'aM']), PW = program(VS_T, FS_W, ['aP', 'aN', 'aC', 'aM']), PR = program(VS_R, FS_R, ['aP', 'aS', 'aE', 'aC']);
    if (BJ) BJ.rawEnd();
    let curP = null;
    const use = Pg => { if (curP === Pg) return; for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.useProgram(Pg.p); for (const k in Pg.A) if (Pg.A[k] >= 0) gl.enableVertexAttribArray(Pg.A[k]); curP = Pg; frameUniforms(Pg); };
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    // a model keeps its triangles (10 floats a vertex); its GL buffer is made the first time it is drawn here, so with
    // Babylon (which builds its own meshes from the same triangles) only the arena's models get one
    const mesh = data => ({ data, buf: null, n: data.length / 10 });
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; if (!m.buf) m.buf = buf(new Float32Array(m.data)); opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36);
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uFlag, opt.flag || 0); gl.uniform1f(U.uGlow, opt.glow || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawGrid(Pg, vb, ib, n, arrays) {
      use(Pg); const A = Pg.A; gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, 52, 36);
      bindMaps(Pg);
      if (arrays) gl.drawArrays(gl.TRIANGLES, 0, n); else { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib.b); gl.drawElements(gl.TRIANGLES, n, ib.t, 0); }
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = Object.assign(mesh(fn()), { key: k }));
    const LIGHT = norm([-0.6, 0.68, -0.45]);
    const SC = buildScene(small, U32);
    const idx = arr => ({ b: buf(arr, gl.ELEMENT_ARRAY_BUFFER), t: arr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT });
    const scene = BJ ? null : { tv: buf(SC.TV), ti: idx(SC.TI), tn: SC.TI.length, wv: buf(SC.WV), wi: idx(SC.WI), wn: SC.WI.length, rv: buf(new Float32Array(SC.RV)), rn: SC.RV.length / 13, deco: mesh(SC.deco) };
    const hAt = SC.heightAt, gAt = SC.groundAt;
    // the game's raster as textures: ids (for highlights and weather) and the owner tint (rebuilt when land changes hands)
    const tex = (w, h, data, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const pidx = r => r < 0 ? -1 : r < 100 ? r : 96 + (r - 100); // palette slot: provinces 0-95 (78 at most), seas 96-127 (23)
    const idData = new Uint8Array(GW * GH * 4); for (let c = 0; c < GW * GH; c++) idData[c * 4] = pidx(MP.rid[c]) + 1;
    const palData = new Uint8Array(128 * 4 * 4), ownData = new Uint8Array(GW * GH * 4);
    const T_ID = BJ ? null : tex(GW, GH, idData, gl.NEAREST), T_PAL = BJ ? null : tex(128, 4, palData, gl.NEAREST), T_OWN = BJ ? null : tex(GW, GH, ownData, gl.LINEAR);
    const MAPU = [X0, Z0, 1 / (GW * CELL), 1 / (GH * CELL)];
    function bindMaps(Pg) { if (!Pg.U.uId) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_ID); gl.uniform1i(Pg.U.uId, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.uniform1i(Pg.U.uPal, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.uniform1i(Pg.U.uOwn, 2); gl.activeTexture(gl.TEXTURE0); gl.uniform4fv(Pg.U.uMap, MAPU); }
    const RGB = LR.COLORS.map(c => hex(c.hex).map(v => Math.round(v * 255)));
    let ownKey = '';
    function buildOwn() {
      ownKey = vis.own.join(',');
      const colOf = p => { const o = vis.own[p]; return o >= 0 && vis.players[o] ? RGB[vis.players[o].color] : null; };
      for (let c = 0; c < GW * GH; c++) { const r = MP.rid[c]; const col = r >= 0 && r < 100 ? colOf(r) : null; if (col) { ownData[c * 4] = col[0]; ownData[c * 4 + 1] = col[1]; ownData[c * 4 + 2] = col[2]; ownData[c * 4 + 3] = 62; } else { ownData[c * 4 + 3] = 0; } }
      for (let c = 0; c < GW * GH; c++) if (!ownData[c * 4 + 3]) { for (const e of [c - 1, c + 1, c - GW, c + GW]) { if (e < 0 || e >= GW * GH || !ownData[e * 4 + 3]) continue; ownData[c * 4] = ownData[e * 4]; ownData[c * 4 + 1] = ownData[e * 4 + 1]; ownData[c * 4 + 2] = ownData[e * 4 + 2]; break; } }
      if (BJ) BJ.setOwn(ownData); else { gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, ownData); }
      buildFront();
    }
    // ---- borders
    const CH = traceBorders();
    const ribbonBuf = (list, out) => { // list of { p, col:[r,g,b,a] } -> triangles (11 floats a vertex)
      for (const c of list) {
        const p = c.p, n = p.length; if (n < 2) continue; const sides = [];
        let s = 0; const S2 = [0]; for (let i = 1; i < n; i++) { s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); S2.push(s); }
        for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; sides.push([-dz / l, dx / l]); }
        const Y = p.map(q => Math.max(0, gAt(q[0], q[1])) + 0.008);
        c.start = out.length / 11;
        const V = (i, e) => out.push(p[i][0], Y[i], p[i][1], sides[i][0], sides[i][1], S2[i] * 12, e, c.col[0], c.col[1], c.col[2], c.col[3]);
        for (let i = 0; i < n - 1; i++) { V(i, -1); V(i, 1); V(i + 1, 1); V(i, -1); V(i + 1, 1); V(i + 1, -1); }
        c.count = out.length / 11 - c.start;
      }
      return out;
    };
    for (const c of CH) {
      const L = c.L, R = c.R, pl = L >= 0 && L < 100, pr = R >= 0 && R < 100;
      c.kind = pl && pr ? 'land' : (pl && R === -1) || (pr && L === -1) ? 'frontier' : L >= 100 && R >= 100 ? 'sea' : (pl || pr) && (L >= 100 || R >= 100) ? 'coast' : 'edge';
      c.col = c.kind === 'land' ? [0.22, 0.14, 0.08, 0.5] : c.kind === 'frontier' ? [0.32, 0.12, 0.06, 0.65] : c.kind === 'sea' ? [0.85, 0.92, 1, 0.16] : [1, 1, 1, 0];
    }
    const allCh = []; ribbonBuf(CH, allCh);
    const RB = BJ ? { b: null, n: allCh.length / 11 } : { b: buf(new Float32Array(allCh)), n: allCh.length / 11 };
    const byTer = {}; for (const c of CH) { for (const id of [c.L, c.R]) if (id >= 0) (byTer[id] = byTer[id] || []).push(c); }
    const frontBuf = BJ ? null : gl.createBuffer(); let frontN = 0;
    function buildFront() {
      const list = [];
      const ownCol = id => { const o = id >= 0 && id < 100 ? vis.own[id] : -1; return o >= 0 && vis.players[o] ? hex(COL(vis.players[o].color)).concat(1) : null; };
      for (const c of CH) { if (c.kind === 'edge' || c.kind === 'sea') continue; const a = c.L >= 0 && c.L < 100 ? vis.own[c.L] : -9, b = c.R >= 0 && c.R < 100 ? vis.own[c.R] : -9; if (a === b) continue; const ca = ownCol(c.L), cb = ownCol(c.R); if (ca) list.push({ p: c.p, col: ca, side: 1 }); if (cb) list.push({ p: c.p, col: cb, side: -1 }); }
      const out = []; for (const it of list) { const s0 = out.length; ribbonBuf([it], out); for (let k = s0; k < out.length; k += 11) out[k + 6] = out[k + 6] * 0.5 + 0.5 * it.side; }
      frontN = out.length / 11; if (BJ) { BJ.setFront(out); return; }
      gl.bindBuffer(gl.ARRAY_BUFFER, frontBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.length ? out : [0]), gl.DYNAMIC_DRAW);
    }
    function drawRibbon(b, first, count, w, off, tint, dash, soft) {
      use(PR); const A = PR.A, U = PR.U; gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aS, 2, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(A.aE, 2, gl.FLOAT, false, 44, 20); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 44, 28);
      gl.uniform1f(U.uW, w); gl.uniform1f(U.uOff, off || 0); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uDash, dash || 0); gl.uniform1f(U.uSoft, soft ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, first, count);
    }
    // ---- roads: paved ribbons between cities (rebuilt when one is laid)
    const roadBuf = BJ ? null : gl.createBuffer(); let roadN = 0, roadKey = null;
    function buildRoads() {
      const B = Builder(), now = t; let growing = false;
      for (const r of vis.roads) {
        const A = cityXZ[r.a], Bp = cityXZ[r.b], k = r.t0 != null ? clamp((now - r.t0) / 0.6, 0, 1) : 1; if (k < 1) growing = true; if (k <= 0) continue;
        const n = Math.max(4, Math.ceil(Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) / 0.06)), pts = [];
        for (let i = 0; i <= n; i++) { const u = i / n * k; pts.push([A[0] + (Bp[0] - A[0]) * u, A[1] + (Bp[1] - A[1]) * u]); }
        SC.ribbon(pts, 0.07, 0.07, 0.006, (a, b, c, d) => B.quad(a, b, c, d, rgb(84, 64, 44)));
        SC.ribbon(pts, 0.046, 0.046, 0.009, (a, b, c, d) => B.quad(a, b, c, d, rgb(216, 198, 156)));
      }
      const m = B.data; roadN = m.length / 10;
      if (BJ) BJ.setRoads(m); else { gl.bindBuffer(gl.ARRAY_BUFFER, roadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.length ? m : [0]), gl.DYNAMIC_DRAW); }
      roadKey = growing ? null : vis.roads.map(r => r.a + '-' + r.b).join(',');
    }
    root.__lrBuild = { ms: SC.ms, trees: SC.trees, chains: CH.length, tris: (SC.TI.length + SC.WI.length) / 3 + SC.deco.length / 30 };
    // the Babylon scene is built from the same data: the relief, the sea and the rivers, the trees and the table, the
    // province borders, and the game's raster (province ids) for the highlights, the owners' tint and the weather
    if (BJ) BJ.build({ SC, borders: allCh, idData, GW, GH, MAPU, LIGHT, X0, X1, Z0, Z1, BASE });

    // ---------- camera ----------
    let drawReady = false, vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 30, 30], uPx = 0.01, lookAt = null; const fovy = 0.62;
    const cam = { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0 }, fitDist: 40, maxD: 70, minD: 2.5, user: 0, shake: 0, home: true };
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.12, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, Math.max(0.1, dist * 0.04), dist * 4 + 40), M.look(e, c, [0, 1, 0])) }; };
    const FIT_PTS = [[X0 + 0.6, 0, Z0 + 1.2], [X1 - 0.6, 0, Z0 + 1.2], [X1 - 0.6, 0, Z1 - 0.6], [X0 + 0.6, 0, Z1 - 0.6]];
    const portrait = () => vw / vh < 0.85;
    const defaultPitch = () => portrait() ? 1.1 : 0.98;
    function fitFor(yaw, pitch) {
      let tx = 0, tz = 0.3, dist = 40; const mx = 0.02, myTop = 0.04, myBot = 0.03;
      for (let it = 0; it < 3; it++) {
        let lo = 3, hi = 200; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of FIT_PTS) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) { ok = false; break; } } if (ok) hi = d; else lo = d; }
        dist = hi; const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of FIT_PTS) { const v = M.ap4(V, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const ty2 = Math.tan(fovy / 2), ox = ((x0 + x1) / 2) * dist * ty2 * vw / vh, oy = ((y0 + y1) / 2 - (myBot - myTop)) * dist * ty2 / Math.sin(pitch) * 0.8;
        tx += Math.cos(yaw) * ox - Math.sin(yaw) * oy; tz += -Math.sin(yaw) * ox - Math.cos(yaw) * oy;
      }
      return { yaw, pitch, dist, tx, tz };
    }
    function fit(instant) {
      const best = fitFor(0, defaultPitch());
      cam.fitDist = best.dist; cam.maxD = best.dist * 1.3; cam.minD = Math.max(2.2, best.dist * (portrait() ? 0.05 : 0.09)); cam.fit = best;
      // on a phone the whole empire is tiny: the start view is a closer one (centred later on your home)
      const start = portrait() ? Object.assign({}, best, { dist: best.dist * 0.27 }) : best;
      if (cam.home) { Object.assign(cam.ty, start); if (instant) Object.assign(cam, { yaw: start.yaw, pitch: start.pitch, dist: start.dist, tx: start.tx, tz: start.tz }); }
    }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of BJ ? [ov] : [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } if (BJ) BJ.resize(); else gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; fit(!cam.ready); cam.ready = true; if (AR && AR.on) AR.fit(false); if (drawReady) { updateCam(0); render3D(); render2D(); } }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 6), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; const s = cam.shake * 0.004 * cam.dist / 10;
      lookAt = { e: s ? [eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]] : eye, c: v.c, near: Math.max(0.1, cam.dist * 0.04), far: cam.dist * 4 + 40 };
      VP = s ? M.mul(M.persp(fovy, vw / vh, lookAt.near, lookAt.far), M.look(lookAt.e, v.c, [0, 1, 0])) : v.VP;
      IVP = M.inv(VP); uPx = 2 * cam.dist * Math.tan(fovy / 2) / vh;
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the ground (the land or the sea surface)
    function pick(sx, sy) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (d[1] >= -1e-4) return null; let t = (1.2 - A[1]) / d[1]; if (t < 0) t = 0; const stpMax = Math.max(0.02, cam.dist * 0.003);
      // march along the ray, in small steps when it skims the ground (so a ridge crest is never stepped over)
      let prev = t; for (let i = 0; i < 6000; i++) { const x = A[0] + d[0] * t, y = A[1] + d[1] * t, z = A[2] + d[2] * t, hh = hAt(x, z); if (y <= hh) { let lo = prev, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, yy = A[1] + d[1] * m; if (yy <= hAt(A[0] + d[0] * m, A[2] + d[2] * m)) hi = m; else lo = m; } return [A[0] + d[0] * hi, A[1] + d[1] * hi, A[2] + d[2] * hi]; } prev = t; t += clamp((y - hh) * 0.7, 0.0015, stpMax); if (y < -0.3) break; }
      return null;
    }
    // (Dec 12) close in, the view stays mostly over the board (a capital on the map's edge leaves a thin band of table at
    // most), while the capital itself stays well clear of the screen's edge and its buttons
    const clampPan = () => {
      const yw = Math.abs(Math.atan2(Math.sin(cam.ty.yaw), Math.cos(cam.ty.yaw))), th = Math.tan(fovy / 2), d = cam.ty.dist;
      const hw = yw < 0.35 ? Math.max(1, Math.min((X1 - X0) / 2, d * th * vw / vh * 0.6)) : 1, hz = yw < 0.35 ? Math.max(0.8, Math.min((Z1 - Z0) / 2, d * th / Math.max(0.5, Math.sin(cam.ty.pitch)) * 0.4)) : 0.8;
      cam.ty.tx = clamp(cam.ty.tx, X0 + hw, X1 - hw); cam.ty.tz = clamp(cam.ty.tz, Z0 + hz, Z1 - Math.max(0.5, hz * 0.6));
    };
    // your empire, close enough that your capital, your army and a neighbour's city fill the screen (Dec 12)
    const empireDist = () => cam.fitDist * (portrait() ? 0.2 : 0.19);
    // When the nearest rival capital fits too (a little further out, never past 0.36 of the whole map), the view takes in
    // both, so a first-time player sees his capital, his army and an enemy city at once.
    function empireView(p) {
      const Pt = provPt(p); cam.user = 0; cam.home = false; cam.ty.pitch = defaultPitch();
      let cx = Pt[0], cz = Pt[2] + (portrait() ? 0.25 : -0.25), d = empireDist(); // landscape: the capital a little below the middle, under its banner
      const rivals = vis ? vis.players.filter(q => q.id !== viewer && !q.out && q.home != null && q.home !== p).map(q => provPt(q.home)).sort((a, b) => Math.hypot(a[0] - Pt[0], a[2] - Pt[2]) - Math.hypot(b[0] - Pt[0], b[2] - Pt[2])) : [];
      if (rivals.length) {
        const o = rivals[0], dx = Math.abs(o[0] - Pt[0]) / 2, dz = Math.abs(o[2] - Pt[2]) / 2, th = Math.tan(fovy / 2), K = 1.8;
        const need = Math.max(dx * K / (th * vw / vh), dz * K * Math.sin(cam.ty.pitch) / th);
        if (need <= cam.fitDist * 0.36) { cx = (Pt[0] + o[0]) / 2; cz = (Pt[2] + o[2]) / 2; d = Math.max(d, need); }
      }
      focusXZ(cx, cz, d);
    }
    function focusXZ(x, z, dist) { if (cam.user > 0 || (AR && AR.on)) return; cam.home = false; cam.ty.tx = x; cam.ty.tz = z; if (dist) cam.ty.dist = clamp(dist, cam.minD, cam.maxD); clampPan(); }
    // keep the action on screen: pan only if it would be near the edge or off it
    function bringIntoView(Pt, dist) { if (cam.user > 0 || (AR && AR.on)) return; const p = project(Pt); const off = !p || p[0] < vw * 0.15 || p[0] > vw * 0.85 || p[1] < vh * 0.16 || p[1] > vh * 0.82; if (off) { cam.home = false; cam.ty.tx = Pt[0]; cam.ty.tz = Pt[2]; clampPan(); } if (dist && cam.ty.dist > dist) { cam.home = false; cam.ty.dist = dist; } }
    // bots' turns play quicker than people's
    // bots only hurry when the player turned on Fast bots (menu); otherwise every move is shown step by step
    const fastBotsOn = () => !!(hooks.fastBots && hooks.fastBots());
    const fast = () => st && st.players[st.turn] && st.players[st.turn].bot && fastBotsOn();

    // ---------- state and the event replay (same timing as the 2D board) ----------
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0, fighting = null, AR = null;
    const queue = []; let cur = null, curT = 0;
    const tokens = [], parts = [], labels = [], flags = [], built = [], bolts = [];
    const clone = s => JSON.parse(JSON.stringify(s));
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) { resetQ(); ghost = null; return; } // off the board: nothing left to replay
      hlDirty = true;
      if (!prev || prev.gid !== s.gid || !vis) { vis = clone(s); resetQ(); lastSeq = s.fx.seq; buildOwn(); return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = clone(s); buildOwn(); lastSeq = s.fx.seq; resetQ(); return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
      if (!busy()) sync();
    }
    function sync() { if (!st) return; vis = clone(st); if (vis.own.join(',') !== ownKey) buildOwn(); }
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { queue.length = 0; cur = null; tokens.length = 0; fighting = null; beat = null; bought = null; skipAll = false; hooks.seq && hooks.seq(null); if (AR) AR.abort(); };
    const step = (dur, start, tick, end) => queue.push({ dur: reduced ? Math.min(dur, 0.25) : dur, start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) });
    const label = (text, Pt, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - Pt[0], l.P[2] - Pt[2]) < 0.6 && t - l.t0 < l.dur * 0.8) lift += 0.28; labels.push({ text, P: [Pt[0], Pt[1] + lift, Pt[2]], color: color || '#fff4d6', t0: t, dur: dur || 1.6, big }); };
    const army = (p, pid) => vis.army[p][pid] || (vis.army[p][pid] = { i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 });
    const snd = k => hooks.sound && hooks.sound(k);
    const provPt = p => { const x = ux(P[p].x), z = uz(P[p].y); return [x, hAt(x, z), z]; };
    const seaPt = z => [ux(SEA[z].x), 0, uz(SEA[z].y)];
    const ptOf = q => q.p != null ? provPt(q.p) : seaPt(q.s);
    const atPt = f => f.sea ? seaPt(f.at) : provPt(f.at);
    function route(pts) { if (pts.length < 2) return pts.map(p => [p[0], p[2]]); let r = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.12)); for (let k = i ? 1 : 0; k <= n; k++) r.push([a[0] + (b[0] - a[0]) * k / n, a[2] + (b[2] - a[2]) * k / n]); } if (pts.length > 2) r = chaikin(r, 3); return r; }
    function alongR(r, u) { let L = 0; const acc = [0]; for (let i = 1; i < r.length; i++) { L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); acc.push(L); } const s = u * L; let i = 1; while (i < r.length - 1 && acc[i] < s) i++; const a = r[i - 1], b = r[i], f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }

    // ---------- watchable moves (Andy, Nov 29, 2026): someone else's march shows as pick -> path -> march ----------
    // Driven by the fx queue, so every screen in an online room sees the same beats in the same order.
    let beat = null, skipAll = false, bought = null, falling = null;
    const watch = pid => !fastBotsOn() && !(hooks.isMine && hooks.isMine(pid));
    const simOn = () => !!(st && st.opts && st.opts.simul);
    const onScreen = Pt => { const q = project(Pt); return !!q && q[0] > 0 && q[0] < vw && q[1] > 0 && q[1] < vh; };
    const seqInfo = (stage, f, extra) => hooks.seq && hooks.seq(Object.assign({ stage, pid: f.pid, kind: f.kind, from: f.from, to: f.to, u: f.u, leader: f.leader }, extra || {}));
    function beats(f, pts, r, what) {
      if (!watch(f.pid)) return;
      const color = COL(vis.players[f.pid].color), A = pts[0], B = pts[pts.length - 1];
      step(0.9, () => { beat = { stage: 'pick', A, B, r, color, t0: t }; bringIntoView(A, cam.fitDist * (portrait() ? 0.5 : 0.62)); seqInfo('pick', f, { what }); snd('tick'); });
      step(0.9, () => { beat = { stage: 'aim', A, B, r, color, t0: t }; bringIntoView([(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2]); seqInfo('aim', f, { what }); });
    }
    function play(f) {
      if (hooks.news) hooks.news(f);
      if (AR && AR.take(f)) return; // the battle arena (arena3d.js) plays the rounds, the win and the captures
      if (f.kind === 'move' || f.kind === 'retreat') {
        const pts = [provPt(f.from)].concat((f.path || [{ p: f.to }]).map(ptOf)), r = route(pts);
        beats(f, pts, r, f.kind);
        const tok = { pid: f.pid, u: f.u, leaders: f.leader != null ? [f.leader] : f.leaders, P: pts[0].slice(), face: 0, sea: false, color: vis.players[f.pid].color };
        const dur = reduced ? 0.4 : Math.max(0.6, (pts.length - 1) * 0.5) * (fast() ? 0.7 : 1);
        let ld = 0;
        step(dur, () => {
          if (watch(f.pid)) { beat = { stage: 'go', A: pts[0], B: pts[pts.length - 1], r, color: COL(vis.players[f.pid].color), t0: t }; seqInfo('go', f, { what: f.kind }); }
          const a = army(f.from, f.pid); a.i -= f.u.i; a.c -= f.u.c; a.k -= f.u.k;
          for (const id of tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = -1; }
          if (f.galley != null && vis.galleys[f.galley]) vis.galleys[f.galley].sea = -1;
          tokens.push(tok); const e = pts[pts.length - 1]; bringIntoView([(pts[0][0] + e[0]) / 2, 0, (pts[0][2] + e[2]) / 2]);
          snd(f.mode === 'sea' ? 'oars' : 'march');
        }, k => {
          const a = alongR(r, ease(k)); tok.face = a.face; const g = gAt(a.x, a.z);
          tok.sea = g < 0.004 || ridAt(a.x, a.z) >= 100;
          tok.P = [a.x, tok.sea ? 0 : g, a.z];
          if (!tok.sea && t - ld > 0.08) { ld = t; dust(tok.P); } else if (tok.sea && t - ld > 0.06) { ld = t; wake(tok.P); }
        }, () => {
          tokens.splice(tokens.indexOf(tok), 1); beat = null;
          const a = army(f.to, f.pid); a.i += f.u.i; a.c += f.u.c; a.k += f.u.k;
          for (const id of tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = f.to; }
          if (f.galley != null && vis.galleys[f.galley]) { const g = st.galleys[f.galley]; vis.galleys[f.galley].sea = g ? g.sea : vis.galleys[f.galley].sea; }
        });
        return;
      }
      if (f.kind === 'sail') {
        const pts = [seaPt(f.from)].concat(f.path.map(z => seaPt(z))), r = route(pts);
        const tok = { pid: f.pid, galleyOnly: true, P: pts[0].slice(), face: 0, color: vis.players[f.pid].color, sea: true };
        let lw = 0; const fs = Object.assign({}, f, { to: f.path[f.path.length - 1] }); beats(fs, pts, r, 'sail');
        step(Math.max(0.8, (pts.length - 1) * 0.8), () => { if (watch(f.pid)) { beat = { stage: 'go', A: pts[0], B: pts[pts.length - 1], r, color: COL(vis.players[f.pid].color), t0: t }; seqInfo('go', fs, { what: 'sail' }); } if (vis.galleys[f.galley]) vis.galleys[f.galley].sea = -1; tokens.push(tok); snd('oars'); bringIntoView(pts[pts.length - 1]); }, k => {
          const a = alongR(r, ease(k)); tok.P = [a.x, 0, a.z]; tok.face = a.face; if (t - lw > 0.05) { lw = t; wake(tok.P); }
        }, () => { tokens.splice(tokens.indexOf(tok), 1); beat = null; if (vis.galleys[f.galley]) vis.galleys[f.galley].sea = f.path.length ? f.path[f.path.length - 1] : f.from; });
        return;
      }
      if (f.kind === 'battle') {
        const Pt = atPt(f);
        step(1.0, () => { fighting = { at: f.at, sea: f.sea }; if (cam.user <= 0) focusXZ(Pt[0], Pt[2] + 0.2, Math.min(cam.ty.dist, cam.fitDist * (portrait() ? 0.3 : 0.4))); snd('horn'); label(f.sea ? 'Sea battle!' : 'Battle!', Pt, '#ffd36b', 1.4, true); hooks.battle && hooks.battle(f); });
        if (AR && !f.sea && hooks.arena && hooks.arena(f)) AR.open(f); // land battles move to the arena (an option)
        return;
      }
      if (f.kind === 'round' && f.leftBy && !(AR && AR.on)) { // simultaneous orders: every side's numbers after the round
        const Pt = atPt(f);
        step(reduced ? 0.4 : 0.95, () => { fighting = { at: f.at, sea: f.sea }; hooks.round && hooks.round(f); snd('clash'); for (const s of f.shots) if (s.hit) setTimeout(() => boom([Pt[0] + (Math.random() - 0.5) * 0.4, Pt[1] + 0.04, Pt[2] + (Math.random() - 0.5) * 0.3], 0.6), Math.random() * 300); if (f.volley) label('First volley!', Pt, '#ffd36b', 1); }, null, () => {
          for (const q in f.leftBy) { const L = f.leftBy[q]; if (f.sea) { const have = vis.galleys.filter(g => g.alive && g.pid === +q && g.sea === f.at); for (let i = L.g; i < have.length; i++) { have[i].alive = false; splash([Pt[0], 0, Pt[2]], 10); } } else { const a = army(f.at, +q); a.i = L.i; a.c = L.c; a.k = L.k; } }
        });
        return;
      }
      if (f.kind === 'round') {
        const Pt = atPt(f), right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
        step(reduced ? 0.4 : 0.95, () => {
          fighting = { at: f.at, sea: f.sea }; hooks.round && hooks.round(f); snd('clash');
          for (const s of f.shots) { if (!s.hit) continue; const o = (s.who === 'att' ? 1 : -1) * 0.25; const q = [Pt[0] + right[0] * o, Pt[1] + 0.04, Pt[2] + right[2] * o]; setTimeout(() => boom(q, 0.7), Math.random() * 300); }
        }, () => { if (Math.random() < 0.4) sparks([Pt[0] + (Math.random() - 0.5) * 0.4, Pt[1] + 0.08, Pt[2] + (Math.random() - 0.5) * 0.3], 2); }, () => {
          if (f.sea) { for (const who of ['att', 'def']) { const pid = f[who], want = f.left[who].g; const have = vis.galleys.filter(g => g.alive && g.pid === pid && g.sea === f.at); for (let i = want; i < have.length; i++) { have[i].alive = false; splash([Pt[0], 0, Pt[2]], 10); smoke(Pt, 3); } } }
          else for (const who of ['att', 'def']) { const a = army(f.at, f[who]); a.i = f.left[who].i; a.c = f.left[who].c; a.k = f.left[who].k; }
        });
        return;
      }
      if (f.kind === 'won') { const Pt = atPt(f); step(0.9, () => { fighting = null; label(`${vis.players[f.winner].name} wins!`, Pt, COL(vis.players[f.winner].color), 1.6, true); snd('fanfare'); hooks.won && hooks.won(f); }); return; }
      if (f.kind === 'captured') { step(0.7, () => { const l = vis.leaders[f.leader]; if (l) l.alive = false; label('General captured!', provPt(f.at), '#ffb0a0'); snd('chain'); }); return; }
      if (f.kind === 'conquer') { step(fast() ? 0.35 : 0.6, () => { vis.own[f.at] = f.pid; buildOwn(); flags.push({ p: f.at, pid: vis.players[f.pid].color, t0: t }); snd('flag'); hooks.conquer && hooks.conquer(f); }); return; }
      if (f.kind === 'eliminated') { step(2.2, () => { const h = st.players[f.pid].home, Pt = provPt(h); if (cam.user <= 0) focusXZ(Pt[0], Pt[2]); label(`Caesar ${st.players[f.pid].name} is captured!`, Pt, '#ffd36b', 2.4, true); snd('fanfare'); hooks.eliminated && hooks.eliminated(f); }, null, () => { vis = clone(st); buildOwn(); }); return; }
      if (f.kind === 'tribute') { const h = vis.players[f.pid].home; step(fast() ? 0.4 : 0.8, () => { const Pt = provPt(h); coins(Pt); label(`+${f.amount} talents`, Pt, '#ffd36b', 1.4); snd('coins'); vis.players[f.pid].gold = st.players[f.pid].gold; hooks.tribute && hooks.tribute(f); }); return; }
      if (f.kind === 'merc') { // a mercenary band musters (or rises as guerrillas) in its homeland
        step(fast() ? 0.15 : watch(f.pid) && !simOn() ? 0.9 : 0.4, () => { const a = army(f.at, f.pid); a.i += f.u.i; a.c += f.u.c; a.k += f.u.k; if (watch(f.pid) || f.guerrilla) { if (!simOn()) bringIntoView(provPt(f.at)); label(f.guerrilla ? '⚔️ Guerrillas!' : '+ Mercenaries', provPt(f.at), COL(vis.players[f.pid].color), 1.2); } sparks(provPt(f.at), 10); snd('build'); });
        return;
      }
      if (f.kind === 'buy') {
        const seen = watch(f.pid) && !simOn();
        if (seen) { const bb = bought && bought.pid === f.pid ? bought : (bought = { pid: f.pid, items: [] }); for (let q = 0; q < (f.n || 1); q++) bb.items.push({ item: f.item, at: f.at }); }
        // simultaneous orders: everyone's purchases are placed at once at the start of the orders step; off the screen they
        // take no time (they used to hold the dock for 20 s or more, a third of a second each)
        step(fast() ? 0.12 : seen ? 0.75 : simOn() ? (onScreen(f.item === 'galley' ? seaPt(f.at) : provPt(f.at)) ? 0.3 : 0.04) : 0.35, () => {
          if (!seen && simOn() && watch(f.pid) && onScreen(provPt(f.at))) label('+ ' + (f.n > 1 ? f.n + ' ' : '') + ({ i: 'Infantry', c: 'Cavalry', k: 'Catapult', galley: 'Galley', city: 'City', worker: f.n > 1 ? 'Workers' : 'Worker', mine: 'Mine' }[f.item] || 'Walls'), f.item === 'galley' ? seaPt(f.at) : provPt(f.at), COL(vis.players[f.pid].color), 1.2);
          if (seen) { const Pt = f.item === 'galley' ? seaPt(f.at) : f.item === 'city' || f.item === 'fort' ? provPt(f.at) : provPt(f.at); bringIntoView(Pt); label('+ ' + (f.n > 1 ? f.n + ' ' : '') + ({ i: 'Infantry', c: 'Cavalry', k: 'Catapult', galley: 'Galley', city: 'City', fort: vis.res ? (LR.deepOn(st) ? 'Palisade' : 'Wooden wall') : 'Walls', fortR: 'Rampart', fortS: 'Stone wall', worker: f.n > 1 ? 'Workers' : 'Worker', mine: 'Mine' })[f.item], Pt, COL(vis.players[f.pid].color), 1.2); seqInfo('buy', f, { item: f.item, at: f.at }); }
          if (f.item === 'worker' || f.item === 'mine' || f.wood || f.stone) resSync();
          if (f.item === 'i' || f.item === 'c' || f.item === 'k') { const a = army(f.at, f.pid); a[f.item] += f.n || 1; sparks(provPt(f.at), 8); }
          else if (f.item === 'galley') { const g = st.galleys[st.galleys.length - 1]; if (g && !vis.galleys[g.id]) vis.galleys[g.id] = clone(g); splash(seaPt(f.at), 12); }
          else if ((f.item === 'fort' || f.item === 'fortS' || f.item === 'fortR') && f.layers) { const ls = ((st.walls || {})[f.at] || []).slice(0, f.layers).map(l => ({ m: l.m, d: l.d | 0 })); vis.walls = vis.walls || {}; vis.walls[f.at] = ls; vis.fort[f.at] = ls.some(l => l.m === 'stone') ? 2 : 1; built.push({ p: f.at, t0: t, ring: f.layers - 1 }); const c = cityXZ[f.at]; dust([c[0], hAt(c[0], c[1]), c[1]]); }
          else if (f.item === 'fortS') { vis.fort[f.at] = 2; built.push({ p: f.at, t0: t }); const c = cityXZ[f.at]; dust([c[0], hAt(c[0], c[1]), c[1]]); }
          else if (f.item === 'city' || f.item === 'fort') { vis[f.item][f.at] = 1; built.push({ p: f.at, t0: t }); const c = cityXZ[f.at]; dust([c[0], hAt(c[0], c[1]), c[1]]); dust([c[0] + 0.1, hAt(c[0], c[1]), c[1]]); }
          snd('build');
        });
        return;
      }
      if (f.kind === 'road') { if (watch(f.pid) && !simOn()) (bought && bought.pid === f.pid ? bought : (bought = { pid: f.pid, items: [] })).items.push({ item: 'road', a: f.a, b: f.b }); step(simOn() ? 0.35 : 0.6, () => { if (watch(f.pid) && !simOn()) { bringIntoView(provPt(f.a)); seqInfo('buy', f, { item: 'road' }); } vis.roads.push({ a: f.a, b: f.b, pid: f.pid, t0: t }); roadKey = null; snd('build'); }); return; }
      if (f.kind === 'weather') { step(0.2, () => { vis.weather = clone(st.weather); hlDirty = true; hooks.weather && hooks.weather(f); }); return; }
      if (f.kind === 'treachery') { const h = st.players[f.victim].home; step(1.6, () => { hooks.treachery && hooks.treachery(f); label('🗡️ Treachery!', provPt(h), '#ff8a7a', 2, true); if (onScreen(provPt(h))) cam.shake = 10; }); return; }
      if (f.kind === 'treaty') { step(0.6, () => { hooks.treaty && hooks.treaty(f); if (f.yes) { const a = provPt(st.players[f.from].home), b = provPt(st.players[f.to].home); label('🕊️ Peace', [(a[0] + b[0]) / 2, Math.max(a[1], b[1]), (a[2] + b[2]) / 2], '#e8f4ff', 1.6, true); } }); return; }
      if (f.kind === 'offer') { step(0.1, () => {}); return; }
      if (f.kind === 'inflation') { step(0.2, () => { hooks.inflation && hooks.inflation(f); }); return; }
      if (f.kind === 'turn') { boughtSummary(); step(0.1, () => { hooks.turn && hooks.turn(f); }); return; }
      // deeper sieges (Dec 6, 2026): the catapults pound the walls, stones fly from the besiegers' camp; a broken wall sinks
      if (f.kind === 'batter') {
        const c = cityXZ[f.at], C3 = [c[0], hAt(c[0], c[1]), c[1]], hits = f.shots.filter(x => x.hit).length, i0 = groupsAt(f.at).indexOf(f.by), from = campPos(f.at, i0 < 0 ? 0 : i0);
        const outer = LR.wallLayers(vis, f.at).length - 1;
        step(reduced ? 0.4 : 1.2, () => {
          bringIntoView(C3); snd('volley');
          stats.batter = (stats.batter || 0) + 1; f.shots.forEach((x, k) => setTimeout(() => { rock(from, C3, x.hit); stats.rocks = (stats.rocks || 0) + 1; }, k * 160));
          label(`🪨 ${hits} hit${hits === 1 ? '' : 's'} on the walls${f.broke ? (f.walls.length ? ': a wall falls!' : ': the walls are down!') : ''}`, C3, f.broke ? '#ffd36b' : '#f0e6d0', 1.6, !!f.broke);
          if (f.broke && outer >= 0) falling = { p: f.at, ring: outer, t0: t + 0.35 };
        }, null, () => {
          falling = null; vis.walls = vis.walls || {}; if (f.walls.length) vis.walls[f.at] = clone(f.walls); else delete vis.walls[f.at];
          vis.fort[f.at] = !f.walls.length ? 0 : f.walls.some(l => l.m === 'stone') ? 2 : 1; if (f.broke) { dust(C3); smoke(C3, 4); snd('build'); }
        });
        return;
      }
      if (ART.RES_FX[f.kind]) return playRes(f); // resources (an option)
      if (playSim(f)) return;
      if (f.kind === 'over') { step(0.5, () => { hooks.over && hooks.over(f); }); return; }
    }
    // ---------- resources (an option): mines yield, workers haul, captures; each is a beat where it happens ----------
    function resSync() { if (st && st.res && vis) { vis.res = clone(st.res); vis.leaders.forEach((l, i) => { if (st.leaders[i] && st.leaders[i].loot) l.loot = clone(st.leaders[i].loot); }); for (const p of vis.players) { const q = st.players[p.id]; if (q) { p.wood = q.wood; p.stone = q.stone; p.gold = q.gold; } } } }
    function playRes(f) {
      const marks = ART.resFx(f), who = f.pid != null ? f.pid : f.by, seen = who != null && watch(who), color = who != null && vis.players[who] ? COL(vis.players[who].color) : '#ffe7a8';
      if (f.kind === 'haul' && seen && f.from != null) {
        const pts = [provPt(f.from)].concat((f.path || [{ p: f.to }]).map(ptOf)), r = route(pts);
        step(reduced ? 0.4 : 0.85, () => { beat = { stage: 'go', A: pts[0], B: pts[pts.length - 1], r, color, t0: t }; bringIntoView(pts[pts.length - 1]); seqInfo('go', f, { what: 'haul' }); snd('tick'); }, null, () => { beat = null; resSync(); for (const m of marks) label(m.text, provPt(m.p), color, 1.2); });
        return;
      }
      step(fast() || !seen ? 0.25 : 0.7, () => { for (const m of marks) label(m.text, provPt(m.p), color, 1.3); if (seen && marks.length && f.kind !== 'mines' && !simOn()) bringIntoView(provPt(marks[0].p)); if (f.kind === 'resCapture' || f.kind === 'captives') snd('chain'); resSync(); });
    }
    // (Dec 12) when the nearest rival capital is off the screen, a chip at the edge points to it ("⚔ Caesar Galba ➜");
    // a tap flies there. Kept clear of the map's buttons (the right column, the arrow pad, the bottom row).
    let rivalPtr = null, ctlBoxes = null;
    function drawRival() {
      rivalPtr = null; if (!vis || viewer == null || !vis.players[viewer] || vis.players[viewer].out || (AR && AR.on) || cam.home) return;
      const mine = provPt(vis.players[viewer].home), rv = vis.players.filter(q => q.id !== viewer && !q.out && q.home != null).sort((a, b) => { const A = provPt(a.home), B = provPt(b.home); return Math.hypot(A[0] - mine[0], A[2] - mine[2]) - Math.hypot(B[0] - mine[0], B[2] - mine[2]); })[0];
      if (!rv) return; const Pt = provPt(rv.home), q = project(Pt); if (q && q[0] > 0 && q[0] < vw && q[1] > 0 && q[1] < vh) return;
      // the way to it on the screen: from the ground at the middle of the view, a short step toward it, projected
      const c0 = [cam.tx, hAt(cam.tx, cam.tz), cam.tz], L = Math.hypot(Pt[0] - c0[0], Pt[2] - c0[2]) || 1, st2 = Math.min(0.5, L), c1 = [c0[0] + (Pt[0] - c0[0]) / L * st2, c0[1], c0[2] + (Pt[2] - c0[2]) / L * st2], p0 = project(c0), p1 = project(c1); if (!p0 || !p1) return;
      const sl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, dx = (p1[0] - p0[0]) / sl, dy = (p1[1] - p0[1]) / sl;
      const txt = '⚔ ' + String(rv.name).replace(/^Caesar\s+/, ''); ctx.font = `800 14px ${BODY}`; const w = ctx.measureText(txt).width + 40, h = 34;
      const x0 = 8 + w / 2, x1 = vw - (portrait() ? 64 : 8) - w / 2, y0 = 12 + h / 2, y1 = vh - Math.min(portrait() ? 150 : 76, vh * 0.3) - h / 2, cx = vw / 2, cy = vh / 2;
      const kx = Math.abs(dx) < 1e-4 ? 1e9 : ((dx > 0 ? x1 : x0) - cx) / dx, ky = Math.abs(dy) < 1e-4 ? 1e9 : ((dy > 0 ? y1 : y0) - cy) / dy, k = Math.max(0, Math.min(kx, ky));
      const x0c = clamp(cx + dx * k, x0, x1), ang = Math.atan2(dy, dx), col = COL(rv.color); let y = clamp(cy + dy * k, y0, y1);
      if (!ctlBoxes || t - ctlBoxes.t > 0.5) { const list = []; if (root.document) { const sr = ov.getBoundingClientRect(); for (const e of root.document.querySelectorAll('#panPad button, #viewCtl button')) { const r = e.getBoundingClientRect(); if (r.width) list.push([r.left - sr.left, r.top - sr.top, r.right - sr.left, r.bottom - sr.top]); } } ctlBoxes = { t, list }; }
      const ctl = ctlBoxes.list;
      const free = b => !overlaps(b, 4) && !ctl.some(q => b[0] < q[2] + 6 && b[2] > q[0] - 6 && b[1] < q[3] + 6 && b[3] > q[1] - 6);
      let x = x0c; for (const [ox, oy] of [[0, 0], [0, -(h + 8)], [0, h + 8], [-(w * 0.6), 0], [0, -2 * (h + 8)], [-(w * 0.6), -(h + 8)], [0, 2 * (h + 8)], [-w, 0], [0, -3 * (h + 8)]]) { const xx = clamp(x0c + ox, x0, x1), yy = clamp(y + oy, y0, y1); if (free([xx - w / 2, yy - h / 2, xx + w / 2, yy + h / 2])) { x = xx; y = yy; break; } } // never over an army's banner, a name or the map's buttons
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; rr(x - w / 2, y - h / 2, w, h, 17); ctx.fillStyle = 'rgba(28,18,10,.9)'; ctx.fill(); ctx.restore();
      ctx.lineWidth = 2.4; ctx.strokeStyle = col; rr(x - w / 2, y - h / 2, w, h, 17); ctx.stroke();
      const lft = dx < -0.3; // the arrow on the side it points to
      ctx.textAlign = 'left'; ctx.fillStyle = '#fbe9c0'; ctx.fillText(txt, x - w / 2 + (lft ? 30 : 12), y + 1); ctx.textAlign = 'center';
      ctx.save(); ctx.translate(lft ? x - w / 2 + 15 : x + w / 2 - 15, y); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore();
      rivalPtr = { pid: rv.id, home: rv.home, x, y, w, h }; placed.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
      hits.push({ kind: 'rival', id: rv.home, pid: rv.id, x0: x - w / 2, x1: x + w / 2, y0: y - Math.max(h, 44) / 2, y1: y + Math.max(h, 44) / 2, d: -1 });
    }
    function drawRes(ppu) {
      if (!vis || !vis.res || (AR && AR.on)) return;
      const M2 = ART.resMarks(vis), k = clamp(ppu / 32, 0.85, 1.5), myH = new Set((ui.hands || []).map(w => w.p)); // (Dec 12) bigger mine and pile badges
      for (const b of M2.land) {
        const x = ux(P[b.p].x + 22), z = uz(P[b.p].y + 64), q = project([x, hAt(x, z) + 0.02, z]); if (!q || q[0] < -40 || q[0] > vw + 40 || q[1] < -20 || q[1] > vh + 20) continue;
        const o = vis.own[b.p]; b.color = o >= 0 ? COL(vis.players[o].color) : null;
        placed.push(ART.resBadge(ctx, q[0], q[1], b, k, FONT));
      }
      for (const o of M2.other) {
        if (myH.has(o.p) && !o.pile) continue; // your own workers have their own chip (below)
        const x = ux(P[o.p].x - 30), z = uz(P[o.p].y + 64), q = project([x, hAt(x, z) + 0.02, z]); if (!q || q[0] < -40 || q[0] > vw + 40 || q[1] < -20 || q[1] > vh + 20) continue;
        const txt = (o.n ? '👷' + o.n : '') + (o.cargo ? ' 🧺' + o.cargo : '') + (o.pile ? ' 📦' + o.pile : ''); ctx.font = `700 ${11 * k}px sans-serif`; const w = ctx.measureText(txt).width + 10 * k;
        rr(q[0] - w / 2, q[1] - 9 * k, w, 18 * k, 5 * k); ctx.fillStyle = 'rgba(28,18,10,.82)'; ctx.fill(); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1; ctx.stroke();
        ctx.textAlign = 'center'; ctx.fillStyle = '#f6e3a8'; ctx.fillText(txt, q[0], q[1] + 0.5); placed.push([q[0] - w / 2, q[1] - 9 * k, q[0] + w / 2, q[1] + 9 * k]);
      }
      // your workers (Dec 12): a chip you can tap for their orders, 36 px tall, with "idle" when one has nothing to do
      for (const w of ui.hands || []) {
        const x = ux(P[w.p].x - 52), z = uz(P[w.p].y + 58), q = project([x, hAt(x, z) + 0.02, z]); if (!q || q[0] < -40 || q[0] > vw + 40 || q[1] < -20 || q[1] > vh + 20) continue;
        const col = COL(vis.players[w.pid].color), txt = '👷 ' + w.n, fs = 15, hh = 36; ctx.font = `800 ${fs}px ${FONT}`; const tw = ctx.measureText(txt).width, iw = w.idle ? ctx.measureText('idle').width + 12 : 0, wd = Math.max(48, tw + 18 + iw);
        let x0 = q[0] - wd / 2, y0 = q[1] - hh / 2; const pulse = 0.5 + 0.5 * Math.sin(t * 4);
        for (const [dx, dy] of [[0, 0], [0, hh * 0.7], [-wd * 0.6, hh * 0.5], [wd * 0.6, hh * 0.5], [0, hh * 1.3], [-wd * 0.8, 0]]) { if (!overlaps([x0 + dx, y0 + dy, x0 + dx + wd, y0 + dy + hh], 2)) { x0 += dx; y0 += dy; break; } } // never over a name or a banner
        q[0] = x0 + wd / 2; q[1] = y0 + hh / 2;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; rr(x0, y0, wd, hh, 9); ctx.fillStyle = 'rgba(28,18,10,.92)'; ctx.fill(); ctx.restore();
        ctx.lineWidth = 2.4; ctx.strokeStyle = w.idle ? `rgba(255,200,80,${0.65 + 0.35 * pulse})` : col; rr(x0, y0, wd, hh, 9); ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = '#f6e3a8'; ctx.fillText(txt, x0 + 9, q[1] + 1);
        if (w.idle) { const ix = x0 + 9 + tw + 6; rr(ix - 3, q[1] - 10, iw - 4, 20, 6); ctx.fillStyle = '#e0a52a'; ctx.fill(); ctx.fillStyle = '#2a1a08'; ctx.font = `800 13px ${BODY}`; ctx.fillText('idle', ix + 1, q[1] + 1); }
        ctx.textAlign = 'center';
        placed.push([x0, y0, x0 + wd, y0 + hh]); hits.push({ kind: 'hand', id: w.p, pid: w.pid, x0: x0 - 4, x1: x0 + wd + 4, y0: y0 - 4, y1: y0 + hh + 4, d: q[3] - 0.05 });
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    }
    // ---------- simultaneous orders (engine: the simultaneous-orders section) ----------
    const hitsOf = shots => { const o = { i: 0, c: 0, k: 0 }; for (const s of shots || []) if (s.hit && o[s.kind] != null) o[s.kind]++; return o; };
    const lose = (p, pid, h) => { const a = army(p, pid); a.i = Math.max(0, a.i - h.i); a.c = Math.max(0, a.c - h.c); a.k = Math.max(0, a.k - h.k); };
    function playSim(f) {
      const k = f.kind;
      if (k === 'phase') { if (f.step === 'sorders' || f.step === 'sdiplo') boughtSummary(); if (!busy()) { hooks.sim && hooks.sim(f); return true; } step(0.6, () => { hooks.sim && hooks.sim(f); }); return true; } // a lone phase banner holds nothing up
      // a secret "done", offers delivered, a secret choice: nothing changes on the board, so no beat at all (Andy, Dec 12,
      // 2026: "the shaking comes with internal orders that aren't actually showing me anything"; each of these used to
      // make the board busy for a moment, and the dock swapped your orders out and back for every bot that finished)
      if (k === 'ready' || k === 'sround' || k === 'offers' || k === 'choice') return true;
      if (k === 'token' || k === 'timeout' || k === 'nowhere') { step(k === 'nowhere' ? 1.2 : 0.6, () => { hooks.sim && hooks.sim(f); if (k === 'nowhere' && f.at != null) label('Nowhere to run!', provPt(f.at), '#ff8a7a', 1.4, true); }); return true; }
      if (k === 'bids') { step(0.8, () => { hooks.sim && hooks.sim(f); }); return true; }
      if (k === 'promote') { step(0.9, () => { const Pt = provPt(f.at); bringIntoView(Pt); label(f.free ? '⭐ Veterans: a new general!' : '⭐ General!', Pt, COL(vis.players[f.pid].color), 1.4, true); sparks(Pt, 14); snd('build'); lose(f.at, f.pid, { i: 1, c: 0, k: 0 }); hooks.sim && hooks.sim(f); }, null, () => { const l = st.leaders[f.leader]; if (l && !vis.leaders[f.leader]) vis.leaders[f.leader] = clone(l); }); return true; }
      if (k === 'orders') { // every order as an arrow, all at once; they stay up until the marches move
        step(reduced ? 0.6 : 2.4, () => { revealed = f.list.map((o, i) => ({ pid: o.pid, from: o.from, to: o.to, path: o.path, n: i + 1, attack: o.attack, sea: o.leader == null })); planKey = null; hooks.sim && hooks.sim(f); snd('horn'); // the camera pulls back to take in every arrow
          const ps = f.list.flatMap(o => (o.leader == null ? [seaPt(o.from), seaPt(o.to)] : [provPt(o.from), provPt(o.to)]));
          if (ps.length) { const cx = ps.reduce((a, q) => a + q[0], 0) / ps.length, cz = ps.reduce((a, q) => a + q[2], 0) / ps.length, sp = Math.max(...ps.map(q => Math.hypot(q[0] - cx, q[2] - cz))); focusXZ(cx, cz, Math.min(cam.fitDist, Math.max(cam.fitDist * 0.35, sp * 2.6 + cam.fitDist * 0.15))); }
        });
        return true;
      }
      if (k === 'smove') { // every march at once
        const items = f.list.map(m => { const pts = m.sea ? [seaPt(m.from)].concat((m.path || [{ s: m.to }]).map(ptOf)) : [provPt(m.from)].concat((m.path || [{ p: m.to }]).map(ptOf)); return { m, pts, r: route(pts), tok: m.sea ? { pid: m.pid, galleyOnly: true, P: pts[0].slice(), face: 0, color: vis.players[m.pid].color, sea: true } : { pid: m.pid, u: m.u, leaders: m.leaders || [], P: pts[0].slice(), face: 0, sea: false, color: vis.players[m.pid].color } }; });
        const dur = reduced ? 0.5 : Math.max(1.0, Math.max(...items.map(x => x.pts.length - 1)) * 0.55);
        let ld = 0;
        step(dur, () => {
          revealed = null; planKey = null;
          for (const x of items) { const m = x.m; if (m.sea) { if (vis.galleys[m.galley]) vis.galleys[m.galley].sea = -1; } else { lose(m.from, m.pid, m.u); for (const id of x.tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = -1; } if (m.galley != null && vis.galleys[m.galley]) vis.galleys[m.galley].sea = -1; } tokens.push(x.tok); }
          snd('march');
        }, kk => { for (const x of items) { const a = alongR(x.r, ease(kk)); x.tok.face = a.face; const g = gAt(a.x, a.z); x.tok.sea = x.m.sea || g < 0.004 || ridAt(a.x, a.z) >= 100; x.tok.P = [a.x, x.tok.sea ? 0 : g, a.z]; } if (t - ld > 0.1) { ld = t; for (const x of items) (x.tok.sea ? wake : dust)(x.tok.P); } }, () => {
          for (const x of items) { tokens.splice(tokens.indexOf(x.tok), 1); const m = x.m; if (m.sea) { if (vis.galleys[m.galley]) vis.galleys[m.galley].sea = m.to; continue; } const a = army(m.to, m.pid); a.i += m.u.i; a.c += m.u.c; a.k += m.u.k; for (const id of x.tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = m.to; } if (m.galley != null && vis.galleys[m.galley]) { const g = st.galleys[m.galley]; vis.galleys[m.galley].sea = g ? g.sea : -1; } }
        });
        return true;
      }
      if (k === 'parting' || k === 'ambush') { // one free roll: a parting shot, a run-away attack, a break-out, an ambush
        const at = k === 'ambush' ? f.at : f.at, Pt = provPt(at), h = hitsOf(f.shots), n = h.i + h.c + h.k;
        step(reduced ? 0.6 : 1.5, () => { bringIntoView(Pt); hooks.sim && hooks.sim(f); label(`${k === 'ambush' ? '🏹 Ambush!' : f.rule === 'breakout' ? '💥 Break-out!' : '🏹 Parting shot!'} ${n ? n + ' hit' + (n > 1 ? 's' : '') : 'missed'}`, Pt, n ? '#ffd36b' : '#e6ddca', 1.4, true); snd(n ? 'clash' : 'volley'); if (n) boom([Pt[0], Pt[1] + 0.04, Pt[2]], 0.6); }, null, () => { lose(k === 'ambush' ? f.from : f.at, f.pid, h); });
        return true;
      }
      if (k === 'swap') { // two armies meet on the road between their provinces
        const A = provPt(f.a.from), B = provPt(f.b.from), M = [(A[0] + B[0]) / 2, Math.max(A[1], B[1]), (A[2] + B[2]) / 2];
        const ha = hitsOf(f.shots.filter(x => x.who === 'b')), hb = hitsOf(f.shots.filter(x => x.who === 'a'));
        step(reduced ? 0.6 : 1.3, () => { bringIntoView(M); hooks.sim && hooks.sim(f); label(f.round === 1 ? '⚔️ Swap! One round' : `Round ${f.round}`, M, '#ffd36b', 1.2, true); snd('clash'); if (ha.i + ha.c + ha.k + hb.i + hb.c + hb.k) boom(M, 0.6); fighting = { at: f.a.from, sea: false }; }, null, () => { fighting = null; lose(f.a.from, f.a.pid, ha); lose(f.b.from, f.b.pid, hb); });
        return true;
      }
      if (k === 'dig') { step(1.2, () => { hooks.sim && hooks.sim(f); label('⛏️ Dug in', provPt(f.at), '#ff8a7a', 1.6, true); snd('build'); }); return true; }
      if (k === 'draw') { step(0.9, () => { fighting = null; label('Nobody wins', f.sea ? seaPt(f.at) : provPt(f.at), '#e6ddca', 1.4, true); }); return true; }
      return false;
    }
    // at the end of someone else's buy phase: one readable line of everything they bought
    function boughtSummary() { if (!bought) return; const b = bought; bought = null; if (!b.items.length || !watch(b.pid)) return; step(1.8, () => { hooks.bought && hooks.bought(b.pid, b.items); seqInfo('summary', { pid: b.pid, kind: 'buy' }, { items: b.items }); }); }

    // ---------- particles (3D points, drawn as sprites on the 2D layer) ----------
    const part = (Pt, V, life, kind, s) => parts.push({ P: Pt.slice(), V, life: 0, max: life, kind, s });
    function dust(Pt) { for (let i = 0; i < 2; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, Pt[1] + 0.02, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.1, 0.08 + Math.random() * 0.06, (Math.random() - 0.5) * 0.1], 0.9, 'dust', 0.05 + Math.random() * 0.04); }
    function wake(Pt) { for (let i = 0; i < 2; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, 0.005, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.06], 1.4, 'foam', 0.05); }
    function splash(Pt, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; part([Pt[0], 0.02, Pt[2]], [Math.cos(a) * 0.25, 0.4 + Math.random() * 0.3, Math.sin(a) * 0.25], 0.7, 'drop', 0.012); } }
    function sparks(Pt, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.6; part([Pt[0], Pt[1] + 0.06, Pt[2]], [Math.cos(a) * v, 0.3 + Math.random() * 0.6, Math.sin(a) * v], 0.6, 'spark', 0.012); } }
    function smoke(Pt, n) { for (let i = 0; i < n; i++) part([Pt[0] + (Math.random() - 0.5) * 0.15, Pt[1] + 0.05, Pt[2] + (Math.random() - 0.5) * 0.15], [0.05 + (Math.random() - 0.5) * 0.06, 0.12 + Math.random() * 0.12, (Math.random() - 0.5) * 0.06], 2.0, 'smoke', 0.07 + Math.random() * 0.05); }
    function coins(Pt) { for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; part([Pt[0] + (Math.random() - 0.5) * 0.2, Pt[1] + 0.1, Pt[2] + (Math.random() - 0.5) * 0.2], [Math.cos(a) * 0.25, 0.7 + Math.random() * 0.5, Math.sin(a) * 0.25], 1.2, 'coin', 0.02); } }
    // a catapult stone: a lob from the camp to the walls (dust where it lands; a miss lands short)
    function rock(A, B, hit) { const T = 0.6, tx = hit ? B[0] : B[0] + (A[0] - B[0]) * 0.25, tz = hit ? B[2] : B[2] + (A[2] - B[2]) * 0.25, dy = (hit ? B[1] + 0.05 : B[1]) - (A[1] + 0.1); part([A[0], A[1] + 0.1, A[2]], [(tx - A[0]) / T, (dy + 0.5 * 2.4 * T * T) / T, (tz - A[2]) / T], T, 'rock', 0.03); setTimeout(() => { dust([tx, B[1], tz]); if (hit) boom([tx, B[1] + 0.04, tz], 0.45); }, T * 1000); }
    function boom(Pt, k) {
      part([Pt[0], Pt[1] + 0.05, Pt[2]], [0, 0, 0], 0.4, 'flash', 0.2 * k); part([Pt[0], Pt[1] + 0.06, Pt[2]], [0, 0.15, 0], 0.7, 'fire', 0.1 * k);
      sparks(Pt, Math.round(10 * k)); for (let i = 0; i < 5 * k; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, Pt[1] + 0.06, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.25, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.25], 1.6, 'smoke', 0.07 + Math.random() * 0.05);
      if (onScreen(Pt)) cam.shake = Math.max(cam.shake, 5 * k); // only for a blast you can see (never for something off the screen)
    }

    // ---------- the frame ----------
    let last = performance.now(), frozen = false; const stats = { made: performance.now(), frames: 0, first: 0 };
    function frame(now) {
      const dt = frozen ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      const held = hooks.paused && hooks.paused(); // the ⏸️ pause holds the replay where it is
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
      if (cur && !held) { curT += skipAll ? cur.dur : dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && AR) AR.idle(); if (!queue.length && !cur) { fighting = null; beat = null; skipAll = false; sync(); hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } } }
      if (cam.user > 0) cam.user -= dt;
      cam.shake *= Math.pow(0.02, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'drop' || q.kind === 'spark' || q.kind === 'coin' || q.kind === 'rock') q.V[1] -= 2.4 * dt; else { q.V[0] *= 0.985; q.V[2] *= 0.985; } if (q.life > q.max) parts.splice(i, 1); }
      updateCam(dt);
      if (vis && !lost && (roadKey === null || roadKey !== vis.roads.map(r => r.a + '-' + r.b).join(','))) buildRoads();
      if (!lost && !(root.LROly && root.LROly.covering())) { updatePal(); if (AR && AR.on) { if (BJ) BJ.rawBegin(); AR.render(dt); if (BJ) BJ.rawEnd(); } else { render3D(); render2D(); } }
      if (!stats.frames++) stats.first = performance.now();
      root.requestAnimationFrame(frame);
    }
    // ---- the palette: row 0 highlights, row 2 weather (one slot per province or sea)
    let hlDirty = true;
    function updatePal() {
      hlDirty = false; palData.fill(0); const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      const set = (x, rgbv, a, row) => { const o = ((row || 0) * 128 + pidx(x)) * 4; palData[o] = rgbv[0]; palData[o + 1] = rgbv[1]; palData[o + 2] = rgbv[2]; palData[o + 3] = Math.round(clamp(a, 0, 1) * 255); };
      if (vis && vis.weather) { for (const p in vis.weather.land) { const k = vis.weather.land[p]; set(+p, k === 'snow' ? [246, 249, 255] : k === 'mud' ? [74, 60, 40] : [236, 204, 140], k === 'snow' ? 0.62 : k === 'mud' ? 0.32 : 0.42, 2); } for (const z in vis.weather.sea) set(100 + +z, [16, 24, 36], 0.42, 2); }
      if (ui.dests) for (const d of ui.dests) set(d.to, d.breach ? [170, 90, 230] : d.attack ? [230, 70, 46] : d.mode === 'sea' ? [90, 170, 230] : [255, 226, 140], 0.24 + 0.14 * pulse);
      if (ui.marks) for (const x of ui.marks) set(x, [255, 230, 150], 0.22 + 0.14 * pulse);
      if (ui.seaMarks) for (const z of ui.seaMarks) set(100 + z, [150, 210, 255], 0.18 + 0.14 * pulse);
      { const ba = fighting ? (fighting.sea ? 100 + fighting.at : fighting.at) : ui.battleAt; if (ba != null) set(ba, [255, 70, 40], 0.14 + 0.16 * pulse); }
      if (ui.hover != null && ui.hover !== ui.sel) set(ui.hover, [255, 255, 255], 0.12);
      if (ui.sel != null) set(ui.sel, [255, 250, 225], 0.3);
      if (BJ) BJ.setPal(palData); else { gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 4, gl.RGBA, gl.UNSIGNED_BYTE, palData); }
    }
    function frameUniforms(Pg) {
      const U = Pg.U; gl.uniformMatrix4fv(U.uVP, false, VP); if (U.uLight) gl.uniform3fv(U.uLight, LIGHT); if (U.uEye) gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      if (U.uFogC) { const af = AR && AR.on && AR.fog; gl.uniform3fv(U.uFogC, af ? af.c : [0.24, 0.19, 0.18]); gl.uniform1f(U.uFogN, af ? af.n : cam.dist * 1.0); gl.uniform1f(U.uFogF, af ? af.f : cam.dist * 2.4); }
      if (U.uGrade) { const s = vis && vis.weather ? vis.weather.season : 0; gl.uniform3fv(U.uGrade, [[1.0, 1.0, 1.0], [1.04, 1.01, 0.95], [1.05, 0.98, 0.9], [0.95, 0.98, 1.05]][s]); }
      if (U.uSnowH) gl.uniform1f(U.uSnowH, vis && vis.weather && vis.weather.season === 3 ? 0.34 : 0.9);
      if (U.uDetail) gl.uniform1f(U.uDetail, clamp(1.5 - cam.dist / 16, 0.2, 1)); if (U.uPx) gl.uniform1f(U.uPx, uPx);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    // miniatures in the world. Andy, Dec 12, 2026: "the troops and generals are really small on the map, even when I zoom
    // in ... all the pieces are swallowed up by the board". They used to shrink in the world as you zoomed in (18 px on a
    // phone's start view, 26 px fully zoomed in), and cities were a fixed 0.25 (7 px). Now a camp is sized on the screen:
    // never under MIN_CAMP px across, about 2.7 times bigger in the world than before when you zoom in (so it keeps growing
    // with the zoom), and capped when zoomed far out, where the bold banners (render2D) carry the armies.
    const MIN_CAMP = 44, MIN_CITY = 48, ppuNow = () => 1 / Math.max(1e-6, uPx);
    const UK = () => clamp(MIN_CAMP / (2.7 * ppuNow()), 0.5, 0.95);
    const CITY_S = 0.42;
    // a city by its size: the capital biggest, a walled city a little bigger; at least MIN_CITY px across until far out
    const cityScale = p => clamp(MIN_CITY / (2.1 * ppuNow()), CITY_S, 1.0) * (P[p].home ? 1.3 : vis && vis.fort && vis.fort[p] ? 1.12 : 1), citySize = p => 1.05 * cityScale(p);
    const groupsAt = p => { const pids = new Set(); for (const k in vis.army[p]) { const a = vis.army[p][k]; if (a.i + a.c + a.k > 0) pids.add(+k); } for (const l of vis.leaders) if (l.alive && l.loc === p) pids.add(l.pid); return [...pids].sort((a, b) => a - b); };
    const campCache = {}; const campPos = (p, i) => { const k = p + ':' + i; if (!campCache[k]) { const c = campXZ(p, i); campCache[k] = [c[0], hAt(c[0], c[1]), c[1]]; } return campCache[k]; };
    const poolOf = (p, pid) => { const a = vis.army[p][pid] || { i: 0, c: 0, k: 0 }; let n = a.i + a.c + a.k; for (const l of vis.leaders) if (l.alive && l.loc === p && l.pid === pid && l.u) n -= l.u.i + l.u.c + l.u.k; return Math.max(0, n); };
    // the parts of one camp: [{ mesh, M, opt }] and its size
    function campParts(Pt, u, ls, pid, face, o) {
      o = o || {}; const out = [], s = UK() * (o.scale || 1), col = vis.players[pid].color;
      const base = M.mul(M.T(Pt[0], Pt[1], Pt[2]), M.mul(M.Ry(face), M.S(s)));
      const add = (m, l, opt) => out.push({ mesh: m, M: M.mul(base, l), opt });
      const caesar = ls.some(l => l.kind === 'caesar'), gens = ls.filter(l => l.kind === 'general').length;
      const fig = [];
      if (caesar) fig.push('caesar'); for (let g = 0; g < Math.min(2, gens); g++) fig.push('general');
      const inf = Math.min(5, u.i || 0), cav = Math.min(2, u.c || 0), cat = Math.min(1, u.k || 0), F = 1.3, y0 = o.bare ? 0 : 0.1;
      // a compact formation: leaders in front, the legion behind, horse on the right, the catapult on the left
      const lead = fig.length;
      let r = 1.2;
      const fm = (x, z, ry) => M.mul(M.T(x, y0, z), M.mul(M.Ry(ry || 0), M.S(F)));
      fig.forEach((k, i) => { const x = (i - (lead - 1) / 2) * 0.95 + (cat ? 0.15 : 0), z = 0.62; add(model(k + col, () => leaderModel(col, k === 'caesar')), fm(x, z, 0.25 * (i - (lead - 1) / 2)), { kind: k }); r = Math.max(r, Math.hypot(x, z) + 0.85); });
      if (inf) { add(model('inf' + col + inf, () => infantryModel(col, inf)), fm(0.05, lead ? -0.4 : 0.1, 0), { kind: 'i' }); r = Math.max(r, inf > 3 ? 1.55 : 1.35); }
      for (let c = 0; c < cav; c++) { const x = 1.1 + c * 0.4, z = -0.1 - c * 0.42; add(model('cav' + col, () => cavalryModel(col)), fm(x, z, -0.2), { kind: 'c' }); r = Math.max(r, Math.hypot(x, z) + 0.7); }
      if (cat) { const x = -1.1, z = -0.15; add(model('cat' + col, () => catapultModel(col)), fm(x, z, 0.3), { kind: 'k' }); r = Math.max(r, Math.hypot(x, z) + 0.75); }
      // the standard, at the back
      const sx = -0.7, sz = -0.95;
      add(model('pole' + (caesar ? 'c' : ''), () => poleModel(caesar)), M.mul(M.T(sx, y0, sz), M.S(1.15)), { kind: 'pole' });
      add(model('cloth' + col + (caesar ? 'c' : ''), () => clothModel(col, caesar)), M.mul(M.T(sx + 0.02, y0 + (caesar ? 2.18 : 1.88) * 1.15, sz), M.S(1.15)), { flag: 1 + (Pt[0] * 3 % 5), kind: 'cloth' });
      r = Math.max(r, 1.35);
      if (!o.bare) out.unshift({ mesh: model('base' + col + r.toFixed(1), () => baseModel(col, +r.toFixed(1))), M: base, opt: { base: 1 } });
      return { out, r: r * s, top: Pt[1] + s * (caesar ? 2.95 : 2.6) };
    }
    function galleyParts(Pt, pid, face, sc) {
      const s = UK() * 0.95 * (sc || 1), col = vis.players[pid].color, rock = Math.sin(t * 1.3 + Pt[0] * 2) * 0.04;
      const m = M.mul(M.T(Pt[0], Math.sin(t * 1.6 + Pt[2] * 3) * 0.006, Pt[2]), M.mul(M.Ry(face), M.mul(M.Rz(rock), M.S(s))));
      return [{ mesh: model('gal' + col, () => galleyHull(col)), M: m, opt: { kind: 'g' } }, { mesh: model('oars', oarsModel), M: M.mul(m, M.mul(M.T(0, 0.08, 0), M.Rx(Math.sin(t * 4 + Pt[0]) * 0.18))), opt: { kind: 'o' } }];
    }
    let drawn = [];
    const unitFace = () => cam.yaw + 0.5;
    // what stands on the board this frame: every model with its place (a 4x4 matrix), plus which of them cast the
    // planar shadows and the rings under your camps. The WebGL 1 board draws this list; the Babylon view (view3d.js)
    // turns it into instances of its own meshes, so both show exactly the same things in the same places.
    function sceneNow() {
      const items = [], shadowed = []; drawn = [];
      // cities, rising when just built, under their owner's flag
      for (let p = 0; p < P.length; p++) if (vis.city[p]) {
        const c = cityXZ[p], y = hAt(c[0], c[1]) - 0.01, b = built.find(x => x.p === p && x.ring == null), grow = b ? easeOut(Math.min(1, (t - b.t0) / 0.7)) : 1, fort = !!vis.fort[p], wood = fort && !!vis.res && vis.fort[p] === 1;
        const CS = cityScale(p), m = M.mul(M.T(c[0], y, c[1]), M.mul(M.Ry((p * 1.7) % TAU), M.S(CS, CS * Math.max(0.03, grow), CS)));
        const cm = model('city' + (p % 3), () => cityModel(false, 7 + p % 3, false)); items.push({ mesh: cm, M: m }); shadowed.push({ mesh: cm, M: m, g: y + 0.012 });
        // its walls, one ring each (LR.wallLayers: innermost first), more broken as they take hits; a new one rises, a
        // battered one that falls sinks into the ground (the batter beat)
        if (fort) LR.wallLayers(vis, p).forEach((l, i) => {
          const lvl = Math.min(2, Math.round(3 * (1 - LR.wallLeft(l) / LR.WALL_HP[l.m]))), // how battered: read from WALL_HP and wallLeft, never hard-coded
          wb = built.find(x => x.p === p && x.ring === i), wg = wb ? easeOut(Math.min(1, (t - wb.t0) / 0.7)) : grow;
          const fall = falling && falling.p === p && falling.ring === i ? clamp((t - falling.t0) / 0.8, 0, 1) : 0, R0 = 1.2 + i * 0.34;
          const rm = model('wall' + l.m + i + lvl + (p % 3), () => wallRingModel(R0, l.m, lvl, 31 + (p % 3) * 7 + i)), wm = M.mul(M.T(c[0], y - fall * 0.09, c[1]), M.mul(M.Ry((p * 1.7) % TAU), M.S(CS, CS * Math.max(0.03, wg * (1 - fall * 0.85)), CS)));
          items.push({ mesh: rm, M: wm }); shadowed.push({ mesh: rm, M: wm, g: y + 0.012 });
        });
        const o = vis.own[p]; if (o >= 0 && vis.players[o]) { const fk = CS / 0.25, fp = [c[0] + 0.12 * fk, y, c[1] + 0.05 * fk], hgt = 0.34 * grow * fk; items.push({ mesh: model('fpole', () => flagPole(0.34)), M: M.mul(M.T(fp[0], fp[1], fp[2]), M.S(fk, grow * fk, fk)) }); items.push({ mesh: model('cflag' + vis.players[o].color, () => flagModel(vis.players[o].color, 0.14, 0.09)), M: M.mul(M.T(fp[0], fp[1] + hgt - 0.09 * fk, fp[2]), M.S(fk)), opt: { flag: 1 + p * 0.37 } }); }
      }
      // banners planted on conquered land
      for (let i = flags.length - 1; i >= 0; i--) { const f = flags[i], a = (t - f.t0) / 1.6; if (a > 1) { flags.splice(i, 1); continue; } const Pt = provPt(f.p), drop = easeOut(Math.min(1, a * 3)), sc = a > 0.85 ? (1 - a) / 0.15 : 1, x = Pt[0] - 0.1, z = Pt[2] - 0.2, y = hAt(x, z) + (1 - drop) * 0.9; items.push({ mesh: model('fpole.5', () => flagPole(0.5)), M: M.mul(M.T(x, y, z), M.S(1, sc, 1)) }); items.push({ mesh: model('bflag' + f.pid, () => flagModel(f.pid, 0.24, 0.15)), M: M.mul(M.T(x, y + 0.5 * sc - 0.15, z), M.S(sc)), opt: { flag: 3 + i } }); }
      // the camps
      const face = unitFace();
      for (let p = 0; p < P.length; p++) {
        const g = groupsAt(p); g.forEach((pid, i) => {
          const a = vis.army[p][pid] || { i: 0, c: 0, k: 0 }, ls = vis.leaders.filter(l => l.alive && l.loc === p && l.pid === pid), Pt = campPos(p, i);
          const cp = campParts(Pt, a, ls, pid, face); drawn.push({ p, pid, P: Pt, cp, a, ls, i });
        });
      }
      // galleys
      const galDrawn = [];
      for (let z = 0; z < SEA.length; z++) {
        const by = {}; for (const g of vis.galleys) if (g.alive && g.sea === z) by[g.pid] = (by[g.pid] || 0) + 1;
        const ks = Object.keys(by); ks.forEach((pid, i) => { const s0 = seaPt(z), off = (i - (ks.length - 1) / 2) * 0.75, Pt = [s0[0] + off, 0, s0[2] + (i % 2 ? 0.25 : 0)]; galDrawn.push({ z, pid: +pid, n: by[pid], P: Pt, parts: galleyParts(Pt, +pid, -0.6 + z * 0.7) }); });
      }
      // things on the move (and the camp you are dragging)
      const toks = tokens.slice(); if (ghost && ghost.P) toks.push(ghost);
      for (const tk of toks) {
        const parts2 = [];
        if (tk.galleyOnly || tk.sea) parts2.push(...galleyParts(tk.P, tk.pid != null ? tk.pid : 0, tk.face));
        if (!tk.galleyOnly) { const ls = (tk.leaders || []).map(id => vis.leaders[id]).filter(Boolean); const fakeLs = tk.ghostKind ? [{ kind: tk.ghostKind }] : ls; const cp = campParts([tk.P[0], tk.P[1] + (tk.sea ? 0.06 : 0), tk.P[2]], tk.u || {}, fakeLs, tk.pid, tk.face + (tk.ghost ? face - tk.face : 0), { bare: true, scale: tk.sea ? 0.7 : 0.9 }); parts2.push(...cp.out); tk.top = cp.top; }
        drawn.push({ tok: tk, P: tk.P, cp: { out: parts2, r: 0.2 } });
      }
      for (const d of drawn) for (const m of d.cp.out) items.push({ mesh: m.mesh, M: m.M, tint: d.tok && d.tok.ghost ? [1, 1, 1, 1] : null, opt: m.opt && m.opt.flag ? { flag: m.opt.flag } : null, base: !!(m.opt && m.opt.base) });
      for (const g of galDrawn) for (const m of g.parts) items.push({ mesh: m.mesh, M: m.M, sea: true });
      // rings: gold for your camps, white for the selection
      const rings = [], pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const d of drawn) {
        if (d.tok) continue; const isSel = ui.sel === d.p && d.pid === (st ? st.turn : -1), mine = d.pid === viewer;
        if (!isSel && !mine) continue;
        const r = d.cp.r, g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.02;
        if (isSel) rings.push({ mesh: model('sring', () => ringModel(1.03, 1.15, true)), M: M.mul(M.T(d.P[0], g, d.P[2]), M.mul(M.Ry(t * 0.9), M.S(r * (1.04 + 0.04 * pulse)))), tint: [1, 0.96, 0.8, 1] });
        else rings.push({ mesh: model('mring', () => ringModel(1.03, 1.16)), M: M.mul(M.T(d.P[0], g, d.P[2]), M.S(r)), tint: [1, 0.84, 0.36, 0.55 + 0.35 * pulse] });
      }
      drawnGal = galDrawn;
      return { items, shadowed, galDrawn, rings };
    }
    // highlighted provinces and seas: glowing outlines over everything. Each is { x: province (or 100 + sea), col,
    // a0 + a1 * pulse: its strength, w: its width in pixels, dash }.
    function outlines() {
      const o = [], add = (x, col, a0, a1, w, dash) => o.push({ x, col, a0, a1, w, dash: dash || 0 });
      if (ui.dests) for (const d of ui.dests) add(d.to, d.breach ? [0.72, 0.42, 1] : d.attack ? [1, 0.36, 0.24] : d.mode === 'sea' ? [0.45, 0.75, 1] : [1, 0.86, 0.45], 0.95, 0, 2.8);
      if (ui.marks) for (const x of ui.marks) add(x, [1, 0.9, 0.6], 0.85, 0, 2.4);
      if (ui.seaMarks) for (const z of ui.seaMarks) add(100 + z, [0.6, 0.85, 1], 0.6, 0.4, 2.4, 3);
      { const ba = fighting ? (fighting.sea ? 100 + fighting.at : fighting.at) : ui.battleAt; if (ba != null) add(ba, [1, 0.32, 0.2], 0.6, 0.4, 3.2); }
      if (ui.hover != null && ui.hover !== ui.sel) add(ui.hover, [1, 1, 1], 0.85, 0, 2.0);
      if (ui.sel != null) { add(ui.sel, [1, 1, 0.94], 1, 0, 4.0); add(ui.sel, [1, 0.85, 0.4], 0.5, 0.4, 7); }
      return o;
    }
    function render3D() {
      if (BJ) {
        const sn = vis ? sceneNow() : null, s = vis && vis.weather ? vis.weather.season : 0;
        BJ.render({ t, eye: lookAt.e, center: lookAt.c, near: lookAt.near, far: lookAt.far, proj: M.persp(fovy, vw / vh, lookAt.near, lookAt.far), uPx, dist: cam.dist, fitDist: cam.fitDist,
          items: sn ? sn.items : [], rings: sn ? sn.rings : [], outlines: vis ? outlines() : [], byTer, roadN,
          grade: [[1.0, 1.0, 1.0], [1.04, 1.01, 0.95], [1.05, 0.98, 0.9], [0.95, 0.98, 1.05]][s], snowH: vis && vis.weather && vis.weather.season === 3 ? 0.34 : 0.9, detail: clamp(1.5 - cam.dist / 16, 0.2, 1) });
        return;
      }
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pg of [PO, PT, PW, PR]) { curP = null; use(Pg); }
      drawGrid(PT, scene.tv, scene.ti, scene.tn);
      draw(scene.deco);
      if (!vis) { finishWater(); return; }
      if (roadN) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -3); use(PO); const U = PO.U, A = PO.A; gl.bindBuffer(gl.ARRAY_BUFFER, roadBuf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); gl.uniformMatrix4fv(U.uM, false, ID); gl.uniform4fv(U.uTint, WHITE); gl.uniform1f(U.uUnlit, 0); gl.uniform1f(U.uFlag, 0); gl.uniform1f(U.uGlow, 0); gl.drawArrays(gl.TRIANGLES, 0, roadN); gl.disable(gl.POLYGON_OFFSET_FILL); }
      const { items, shadowed, galDrawn, rings } = sceneNow();
      for (const it of items) draw(it.mesh, it.M, it.tint, it.opt);
      finishWater();
      // borders and the owners' edges, draped
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
      drawRibbon(RB.b, 0, RB.n, 0.8, 0, null, 0, false);
      if (frontN) drawRibbon(frontBuf, 0, frontN, 1.7, 0, [1, 1, 1, 0.92], 0, false);
      // shadows (one darkening per pixel, through the stencil)
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.polygonOffset(-1, -2);
      for (const d of drawn) { const g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.004; const S0 = SHADOW(g); for (const m of d.cp.out) { if (m.opt && m.opt.base) continue; draw(m.mesh, M.mul(S0, m.M), [0.06, 0.04, 0.04, 0.34], { unlit: true }); } }
      for (const g of galDrawn) draw(g.parts[0].mesh, M.mul(SHADOW(0.004), g.parts[0].M), [0.02, 0.05, 0.08, 0.28], { unlit: true });
      for (const c of shadowed) draw(c.mesh, M.mul(SHADOW(c.g), c.M), [0.06, 0.04, 0.04, 0.3], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      for (const r of rings) draw(r.mesh, r.M, r.tint, { unlit: true });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // highlighted provinces and seas: glowing outlines drawn over everything
      gl.disable(gl.DEPTH_TEST);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const o of outlines()) { const x = o.x, a = o.a0 + o.a1 * pulse, w = o.w; for (const c of byTer[x] || []) { if (c.kind === 'edge') continue; const off = (c.L === x ? 1 : -1) * w * 0.5; drawRibbon(RB.b, c.start, c.count, w * 0.5, off, o.col.concat(a), o.dash, false); drawRibbon(RB.b, c.start, c.count, w * 2.2, off + (c.L === x ? 1 : -1) * w * 2, o.col.concat(a * 0.35), 0, true); } }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    let drawnGal = [];
    function finishWater() {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawGrid(PW, scene.wv, scene.wi, scene.wn);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); drawGrid(PW, scene.rv, null, scene.rn, true); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
    }

    // ---------- the 2D layer: names, unit plates, signposts, weather and effects ----------
    let vignette = null, lastPlates = []; const hits = [], pinLog = []; // pinLog: where the pins stand on the screen (tests)
    const FONT = '"Cinzel", Georgia, "Times New Roman", serif', BODY = '"Alegreya Sans", system-ui, sans-serif';
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    const placed = []; const overlaps = (r, pad) => placed.some(q => r[0] < q[2] + pad && r[2] > q[0] - pad && r[1] < q[3] + pad && r[3] > q[1] - pad);
    const SPR = {}; const sprite = (k, r, g, b, soft) => SPR[k] || (SPR[k] = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })());
    const ICO = {}; const ico = (kind, color) => { const k = kind + color; if (ICO[k]) return ICO[k]; const s = ART.sprite(kind, COL(color), kind === 'standard' ? 'c' : ''), c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), sc = 48 / 60; g.drawImage(s.cv, 24 - s.ax * sc, 48 * 0.9 - s.ay * sc, s.w * sc, s.h * sc); return (ICO[k] = c); };
    const storm = (() => { const c = document.createElement('canvas'); c.width = 260; c.height = 140; const g = c.getContext('2d'); for (let i = 0; i < 18; i++) { const x = 40 + ART.hash(i, 31) * 180, y = 40 + ART.hash(i, 32) * 60, r = 24 + ART.hash(i, 33) * 30; const gr = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r); gr.addColorStop(0, 'rgba(120,128,142,.85)'); gr.addColorStop(0.6, 'rgba(62,68,82,.7)'); gr.addColorStop(1, 'rgba(40,44,56,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } return c; })();
    const PNAME = P.map(p => (p.short || p.name).toUpperCase());
    let LABEL_ORDER = null; // a merged province shows its short name (the card has the whole one)
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0; placed.length = 0;
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.42, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(12,6,2,0)'); vignette.addColorStop(1, 'rgba(12,6,2,0.5)'); }
      if (!st || !vis) { ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh); return; }
      ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), ppu = 1 / uPx, full = ppu > 34;
      // 1. weather in the air (under the plates)
      drawWeather(ppu);
      // 2. unit plates over the camps (they come first: they are what you tap)
      const plates = [];
      for (const d of drawn) {
        if (d.tok) continue;
        const top = project([d.P[0], d.cp.top + 0.03, d.P[2]]), foot = project(d.P); if (!top || !foot) continue;
        if (foot[0] < -60 || foot[0] > vw + 60 || foot[1] < -60 || foot[1] > vh + 80) continue;
        const mine = d.pid === viewer, col = vis.players[d.pid].color, caesar = d.ls.some(l => l.kind === 'caesar'), gens = d.ls.filter(l => l.kind === 'general').length;
        const items = []; if (caesar) items.push(['caesar', 1]); if (gens) items.push(['general', gens]); for (const k of ['i', 'c', 'k']) if (d.a[k]) items.push([k, d.a[k]]);
        const fs = clamp(ppu * 0.22, 15, 18), ic = fs * 1.6, h = Math.max(32, fs * 2); // (Dec 12) at least 32 px tall
        ctx.font = `800 ${fs}px ${FONT}`;
        let w;
        const tot = (d.a.i || 0) + (d.a.c || 0) + (d.a.k || 0);
        if (full) { w = 8; for (const [k, n] of items) w += ic * 0.82 + (n > 1 || 'ick'.includes(k) ? ctx.measureText(String(n)).width + 4 : 0); w += mine ? fs * 0.9 : 0; }
        else { ctx.font = `900 ${fs * 1.1}px ${FONT}`; w = Math.max(44, 12 + ic * 0.86 + (tot ? ctx.measureText(String(tot)).width + 6 : 0) + (mine ? fs * 0.8 : 0)); ctx.font = `800 ${fs}px ${FONT}`; } // a bold banner: the leader, the strength
        let bx = top[0], by = top[1] - h * 0.55, box = [bx - w / 2, by - h / 2, bx + w / 2, by + h / 2];
        if (overlaps(box, 1)) { for (const [dx, dy] of [[w * 0.6, 0], [-w * 0.6, 0], [0, -h - 2], [w * 0.7, -h * 0.8], [-w * 0.7, -h * 0.8]]) { const b2 = [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy]; if (!overlaps(b2, 1)) { box = b2; bx += dx; by += dy; break; } } }
        placed.push(box, [foot[0] - d.cp.r * ppu * 0.9, top[1], foot[0] + d.cp.r * ppu * 0.9, foot[1] + d.cp.r * ppu * 0.4]); plates.push({ d, bx, by, w, h, fs, ic, items, mine, col, caesar, tot, foot, moved: bx !== top[0] });
        hits.push({ kind: 'prov', id: d.p, pid: d.pid, x0: Math.min(box[0], foot[0] - d.cp.r * ppu * 1.1), x1: Math.max(box[2], foot[0] + d.cp.r * ppu * 1.1), y0: box[1] - 2, y1: foot[1] + d.cp.r * ppu * 0.6 + 4, d: foot[3] });
        // a signpost for troops with no leader of their own (your own camps only)
        if (mine) { const free = poolOf(d.p, d.pid); if (free) { const rgt = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], sp = [d.P[0] + rgt[0] * d.cp.r * 1.35, d.P[1], d.P[2] + rgt[2] * d.cp.r * 1.35], s2 = project(sp); if (s2) d.sign = { s2, free, sp }; } }
      }
      // 3. names: provinces (with their tribute coin), then seas
      const nameAt = (Pt, txt, fs, color, coin, home, wx, plate) => {
        const p = project(Pt); if (!p || p[0] < -80 || p[0] > vw + 80 || p[1] < -20 || p[1] > vh + 20) return;
        ctx.font = `700 ${fs}px ${FONT}`; const tw = ctx.measureText(txt).width, w = tw + (coin ? fs * 1.5 : 0) + (wx ? fs * 1.4 : 0), y = p[1];
        let box = [p[0] - w / 2 - 2, y - fs * 0.62, p[0] + w / 2 + 2, y + fs * 0.62];
        if (overlaps(box, 1)) { let found = null; for (const dy of [1.3, 2.6, -1.3, 3.9]) { const b2 = [box[0], box[1] + fs * dy, box[2], box[3] + fs * dy]; if (!overlaps(b2, 1)) { found = b2; break; } } if (!found) return; box = found; }
        placed.push(box); const cy = (box[1] + box[3]) / 2, x0 = box[0] + 2 + (wx ? fs * 1.4 : 0), tx = x0 + tw / 2;
        if (plate) { rr(box[0] - 5, box[1] - 2, box[2] - box[0] + 10, box[3] - box[1] + 4, 6); ctx.fillStyle = 'rgba(28,18,10,.86)'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = plate; ctx.stroke(); } // a city's name on a banner in its owner's colour (Dec 12)
        ctx.lineWidth = Math.max(2.6, fs * 0.3); ctx.strokeStyle = 'rgba(30,18,10,.85)'; ctx.strokeText(txt, tx, cy + 0.5); ctx.fillStyle = color; ctx.fillText(txt, tx, cy + 0.5);
        if (coin) { const cx = x0 + tw + fs * 0.85, r = fs * 0.62; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = home ? '#b8262e' : '#2a2016'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = '#d8b04a'; ctx.stroke(); ctx.fillStyle = '#f6e3a8'; ctx.font = `800 ${fs * 0.72}px ${FONT}`; ctx.fillText(coin, cx, cy + 0.5); }
        if (wx) { ctx.font = `${fs * 1.05}px sans-serif`; ctx.fillText(wx, box[0] + 2 + fs * 0.6, cy + 0.5); }
      };
      // (Dec 7, 2026) the bigger maps: a phone held upright sees the whole empire smaller, so names show from a lower zoom;
      // homes first, then the biggest provinces, and a name that would overlap another is left out
      const showNames = !(portrait() && ppu < 15);
      if (!LABEL_ORDER || LABEL_ORDER.length !== P.length) LABEL_ORDER = P.map((q, i) => i).sort((a, b) => (P[b].home - P[a].home) || (P[b].cells - P[a].cells) || a - b);
      if (showNames) for (const p of LABEL_ORDER) { const x = ux(P[p].x), z = uz(P[p].y + 36), cityHere = !!vis.city[p] && vis.own[p] >= 0, fs = clamp(ppu * 0.2, cityHere ? 12.5 : 10.5, cityHere ? 16 : 14); const w = vis.weather && vis.weather.land[p]; nameAt([x, hAt(x, z) + 0.02, z], PNAME[p], fs, P[p].home ? '#ffd2c0' : '#f8efd8', String(P[p].value), P[p].home, w ? (w === 'snow' ? '❄️' : w === 'mud' ? '🌧️' : '🌪️') : null, cityHere ? COL(vis.players[vis.own[p]].color) : null); }
      drawRes(ppu); // resources: a log or a stone block on resource land, the mine, its pile and its workers
      if (ppu > 26) for (const s of SEA) { const p = project([ux(s.x), 0, uz(s.y + 40)]); if (!p) continue; const fs = clamp(ppu * 0.18, 10, 14); ctx.font = `italic 600 ${fs}px ${FONT}`; const txt = s.name + (vis.weather && vis.weather.sea[s.id] ? ' ⛈️' : ''), w = ctx.measureText(txt).width; const box = [p[0] - w / 2, p[1] - fs / 2, p[0] + w / 2, p[1] + fs / 2]; if (overlaps(box, 4)) continue; placed.push(box); ctx.fillStyle = 'rgba(214,236,250,.72)'; ctx.fillText(txt, p[0], p[1]); }
      // 4. the plates themselves
      lastPlates = plates.map(b => ({ p: b.d.p, pid: b.d.pid, w: Math.round(b.w), h: Math.round(b.h), banner: !full }));
      const badgeList = LR.badgesOf ? LR.badgesOf(vis) : [];
      for (const b of plates) {
        const x0 = b.bx - b.w / 2, y0 = b.by - b.h / 2, isSel = ui.sel === b.d.p && b.d.pid === st.turn;
        if (b.moved) { ctx.strokeStyle = 'rgba(20,12,6,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.bx, b.by + b.h / 2); ctx.lineTo(b.foot[0], b.foot[1] - 4); ctx.stroke(); }
        if (isSel) { ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = 10 + pulse * 6; }
        if (!full) { // zoomed out (Dec 12): a bold banner in the owner's colour with a tail pointing down at the army
          ctx.beginPath(); ctx.moveTo(b.bx - 7, y0 + b.h - 1); ctx.lineTo(b.bx, y0 + b.h + 8); ctx.lineTo(b.bx + 7, y0 + b.h - 1); ctx.closePath(); ctx.fillStyle = COL(b.col); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1c120a'; ctx.stroke();
          rr(x0, y0, b.w, b.h, 7); ctx.fillStyle = COL(b.col); ctx.fill(); ctx.shadowBlur = 0;
          const gr = ctx.createLinearGradient(0, y0, 0, y0 + b.h); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); rr(x0, y0, b.w, b.h, 7); ctx.fillStyle = gr; ctx.fill();
          ctx.lineWidth = 2.4; ctx.strokeStyle = '#1c120a'; rr(x0, y0, b.w, b.h, 7); ctx.stroke();
          if (b.mine || isSel) { ctx.lineWidth = 2; ctx.strokeStyle = isSel ? '#fff6d8' : '#ffd75e'; rr(x0 + 2.5, y0 + 2.5, b.w - 5, b.h - 5, 5); ctx.stroke(); }
        } else {
        rr(x0, y0, b.w, b.h, 6); ctx.fillStyle = 'rgba(32,20,12,.9)'; ctx.fill(); ctx.shadowBlur = 0;
        ctx.save(); rr(x0, y0, b.w, b.h, 6); ctx.clip(); ctx.fillStyle = COL(b.col); ctx.fillRect(x0, y0, 6, b.h); ctx.restore();
        ctx.lineWidth = b.mine || isSel ? 2.4 : 2; ctx.strokeStyle = isSel ? '#fff6d8' : b.mine ? '#ffd75e' : COL(b.col); rr(x0, y0, b.w, b.h, 6); ctx.stroke();
        }
        let x = x0 + 7; ctx.textAlign = 'left'; ctx.fillStyle = '#f6e3a8'; ctx.font = `800 ${b.fs}px ${FONT}`;
        if (b.mine) { ctx.fillStyle = '#ffd75e'; ctx.font = `900 ${b.fs * 0.9}px sans-serif`; ctx.fillText('★', x, b.by + 0.5); x += b.fs * 0.9; ctx.font = `800 ${b.fs}px ${FONT}`; ctx.fillStyle = '#f6e3a8'; }
        if (full) for (const [k, n] of b.items) { ctx.drawImage(ico(k, b.col), x - b.ic * 0.12, b.by - b.ic * 0.62, b.ic, b.ic); x += b.ic * 0.82; if (n > 1 || 'ick'.includes(k)) { ctx.fillText(String(n), x, b.by + 1); x += ctx.measureText(String(n)).width + 4; } }
        else { // the banner: the leader's portrait (Caesar, a general, or a soldier for troops with no leader), then the strength
          if (b.mine) x -= b.fs * 0.2;
          ctx.drawImage(ico(b.caesar ? 'caesar' : b.d.ls.length ? 'general' : 'i', b.col), x - b.ic * 0.12, b.by - b.ic * 0.6, b.ic, b.ic); x += b.ic * 0.8;
          if (b.tot) { ctx.font = `900 ${b.fs * 1.1}px ${FONT}`; ctx.lineWidth = 3.5; ctx.strokeStyle = '#1c120a'; ctx.strokeText(String(b.tot), x, b.by + 1); ctx.fillStyle = '#fffaf0'; ctx.fillText(String(b.tot), x, b.by + 1); }
        }
        ctx.textAlign = 'center';
        // Dec 7, 2026: the best general's level over the plate (★n; 🦸 a hero), and 🚶 turns away / 🍞 short rations beside it
        const lv = b.d.ls.reduce((m, l) => Math.max(m, l.kind === 'general' ? LR.lvOf(l) : 1), 1), tags = [];
        if (lv > 1) tags.push([lv >= LR.LV_MAX ? '🦸★5' : '★' + lv, '#f2c850']);
        for (const g of badgeList.filter(g => g.p === b.d.p && g.pid === b.d.pid)) tags.push([g.text, g.kind === 'rations' ? '#ff8a5a' : '#c9a0ff']);
        let tx = b.bx + b.w / 2 + 3; for (const [txt, c] of tags) { ctx.font = `800 ${b.fs * 0.85}px ${FONT}`; const tw = ctx.measureText(txt).width + 8; rr(tx, b.by - b.h * 0.42, tw, b.h * 0.84, 5); ctx.fillStyle = 'rgba(32,20,12,.92)'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = c; ctx.stroke(); ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText(txt, tx + 4, b.by + 0.5); ctx.textAlign = 'center'; tx += tw + 2; }
      }
      // signposts: "N free"
      for (const d of drawn) if (d.sign) {
        const { s2, free } = d.sign, k = clamp(ppu / 55, 0.75, 1.1), x = s2[0], y = s2[1];
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
        ctx.fillStyle = 'rgba(20,12,6,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 3.5, 0, 0, TAU); ctx.fill();
        const pg = ctx.createLinearGradient(-3, 0, 3, 0); pg.addColorStop(0, '#5a3a1c'); pg.addColorStop(1, '#8a5e32'); ctx.fillStyle = pg; ctx.fillRect(-2.5, -24, 5, 24);
        ctx.rotate(Math.sin(t * 2 + x * 0.01) * 0.04);
        ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(30, -30); ctx.lineTo(38, -21); ctx.lineTo(30, -12); ctx.lineTo(-6, -12); ctx.closePath();
        const bg = ctx.createLinearGradient(0, -30, 0, -12); bg.addColorStop(0, '#d9b277'); bg.addColorStop(1, '#a87a44'); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#4a2e14'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#3a220c'; ctx.font = `700 11px ${FONT}`; ctx.fillText(free + ' free', 14, -20.5); ctx.restore();
        hits.push({ kind: 'sign', id: d.p, pid: d.pid, x0: x - 10 * k, x1: x + 40 * k, y0: y - 34 * k, y1: y + 6 * k, d: s2[3] - 0.01 });
      }
      drawRival();
      // galley badges and hit areas
      for (const g of drawnGal) { const p = project([g.P[0], 0.12, g.P[2]]); if (!p) continue; const r = Math.max(16, UK() * 1.6 * ppu); if (g.n > 1) { ctx.font = `800 12px ${FONT}`; rr(p[0] + r * 0.4, p[1] - r * 0.9, 20, 16, 5); ctx.fillStyle = 'rgba(28,20,12,.9)'; ctx.fill(); ctx.strokeStyle = COL(vis.players[g.pid].color); ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#f6e3a8'; ctx.fillText(String(g.n), p[0] + r * 0.4 + 10, p[1] - r * 0.9 + 8.5); } hits.push({ kind: 'sea', id: g.z, pid: g.pid, x0: p[0] - r, x1: p[0] + r, y0: p[1] - r * 1.4, y1: p[1] + r * 0.5, d: p[3] }); }
      // 5. pins over the places a legion can go
      const pin = (Pt, col, glyph, sm) => { const p = project([Pt[0], Pt[1] + 0.05, Pt[2]]); if (!p) return; const r = sm ? 8 : 10, y = p[1] - (sm ? 16 : 22) - pulse * 3;
        ctx.beginPath(); ctx.moveTo(p[0], y + r + 9); ctx.lineTo(p[0] - 6, y + r - 2); ctx.lineTo(p[0] + 6, y + r - 2); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
        ctx.beginPath(); ctx.arc(p[0], y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff8e4'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${sm ? 10 : 12}px sans-serif`; ctx.fillText(glyph, p[0], y + 1); };
      pinLog.length = 0;
      if (ui.dests) for (const d of ui.dests) { const Pt = provPt(d.to); pin([Pt[0] - 0.25, Pt[1], Pt[2] - 0.1], d.breach ? '#8a4ad0' : d.attack ? '#d93a2b' : d.mode === 'sea' ? '#2f7fb8' : '#c99a2e', d.breach ? '🗡' : d.attack ? '⚔' : d.mode === 'sea' ? '⛵' : '➜', ui.dests.length > 6); }
      if (ui.marks) for (const x of ui.marks) { const c = cityXZ[x]; pin([c[0], hAt(c[0], c[1]), c[1]], '#c99a2e', '✚', ui.marks.length > 6); const q = project([c[0], hAt(c[0], c[1]) + 0.05, c[1]]); if (q) pinLog.push({ kind: 'prov', id: x, x: q[0], y: q[1] - (ui.marks.length > 6 ? 16 : 22) }); }
      if (ui.seaMarks) for (const z of ui.seaMarks) pin(seaPt(z), '#2f7fb8', '⛵', false);
      drawBeat(pin); drawIntents(pin); drawPlans(pin); drawSieges();
      drawParts();
      ctx.globalAlpha = 1;
      // 7. floating words
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const p = project([l.P[0], l.P[1] + 0.3, l.P[2]]); if (!p) continue; const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] - 22 - 18 * k);
        ctx.font = `700 ${l.big ? 21 : 15}px ${FONT}`; const w = ctx.measureText(l.text).width + 22;
        ctx.fillStyle = 'rgba(30,20,12,.88)'; rr(-w / 2, l.big ? -17 : -13, w, l.big ? 34 : 26, 6); ctx.fill(); ctx.strokeStyle = '#d8b04a'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1); ctx.restore();
      }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
    }
    // 6. effects (also drawn by the arena)
    function drawParts() {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.2, q.s * p[2]);
        if (q.kind === 'flash') { ctx.globalAlpha = 1 - k; const r2 = r * (0.7 + k); ctx.drawImage(sprite('flash', 255, 214, 140, 0.25), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'fire') { ctx.globalAlpha = (1 - k) * 0.9; const r2 = r * (0.8 + k * 1.2); ctx.drawImage(sprite('fire', 255, 130, 40, 0.35), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffd88a'; ctx.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4); }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'smoke') { ctx.globalAlpha = 0.6 * Math.min(1, k * 6) * (1 - k); const r2 = r * (1 + k * 2.2); ctx.drawImage(sprite('smoke', 70, 64, 58, 0.4), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'dust') { ctx.globalAlpha = 0.45 * (1 - k); const r2 = r * (1 + k * 1.5); ctx.drawImage(sprite('dust', 200, 180, 140, 0.35), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'foam') { ctx.globalAlpha = 0.6 * (1 - k); const r2 = r * (1 + k * 2); ctx.drawImage(sprite('foam', 245, 250, 255, 0.3), p[0] - r2, p[1] - r2, r2 * 2, r2 * 2); }
        else if (q.kind === 'drop') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#e6f4ff'; ctx.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4); }
        else if (q.kind === 'rock') { ctx.globalAlpha = 1; const r2 = Math.max(2.5, r); ctx.fillStyle = '#5a5248'; ctx.beginPath(); ctx.arc(p[0], p[1], r2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2a241c'; ctx.lineWidth = 1; ctx.stroke(); }
        else if (q.kind === 'coin') { ctx.globalAlpha = 1 - k * k; const r2 = Math.max(3, r); ctx.fillStyle = '#f6c84a'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r2, r2 * (0.4 + 0.6 * Math.abs(Math.sin(q.life * 9))), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#9a6a10'; ctx.lineWidth = 1; ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
    }
    // the watchable move: a pulsing ring on the legion it picked, then its road marked to the target
    function drawBeat(pin) {
      if (!beat) return; const b = beat, k = Math.min(1, (t - b.t0) / 0.5), pulse = 0.5 + 0.5 * Math.sin(t * 7);
      const ring = (Pt, rad, w) => { const c = project(Pt); if (!c) return; const r2 = rad; ctx.beginPath(); ctx.ellipse(c[0], c[1], r2, r2 * 0.55, 0, 0, TAU); ctx.lineWidth = w; ctx.strokeStyle = b.color; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff4d6'; ctx.stroke(); };
      if (b.stage === 'pick' || b.stage === 'aim') ring(b.A, 22 + 6 * pulse, 5);
      if (b.stage === 'aim' || b.stage === 'go') {
        const n = b.r.length, upto = b.stage === 'aim' ? Math.max(2, Math.round(n * k)) : n; ctx.save(); ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30;
        ctx.beginPath(); let on = false; for (let i = 0; i < upto; i++) { const q = b.r[i], c = project([q[0], Math.max(0, gAt(q[0], q[1])) + 0.03, q[1]]); if (!c) continue; if (on) ctx.lineTo(c[0], c[1]); else { ctx.moveTo(c[0], c[1]); on = true; } }
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,12,6,.55)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore();
        if (b.stage === 'aim' && k >= 1 || b.stage === 'go') { ring(b.B, 18 + 5 * pulse, 4); pin([b.B[0], b.B[1], b.B[2]], b.color, '➜', false); }
      }
    }
    // intents: a bot camp's likely next moves (ui.intents, from help.js), as thin dashed arrows while its card is open
    let intentKey = null, intentRoutes = [];
    function drawIntents(pin) {
      const list = ui.intents; if (!list || !list.length || busy() || (AR && AR.on)) return;
      const key = JSON.stringify(list.map(i => [i.pid, i.kind, i.from, i.to]));
      if (key !== intentKey) { intentKey = key; intentRoutes = list.map(i => { const pts = i.kind === 'sail' ? [seaPt(i.from)].concat((i.path || [{ s: i.to }]).map(ptOf)) : [provPt(i.from)].concat((i.path || [{ p: i.to }]).map(ptOf)); return { r: route(pts), B: pts[pts.length - 1], color: COL(vis.players[i.pid].color), attack: !!i.attack }; }); }
      for (const x of intentRoutes) {
        ctx.save(); ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 16; ctx.beginPath(); let on = false;
        for (const q of x.r) { const c = project([q[0], Math.max(0, gAt(q[0], q[1])) + 0.03, q[1]]); if (!c) continue; if (on) ctx.lineTo(c[0], c[1]); else { ctx.moveTo(c[0], c[1]); on = true; } }
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,12,6,.5)'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = x.attack ? '#ff6a50' : x.color; ctx.stroke(); ctx.restore();
        pin(x.B, x.attack ? '#d93a2b' : x.color, x.attack ? '⚔' : '➜', false);
      }
    }
    // planned marches (ui.plans: your own, made while you waited; ui.js): numbered dashed arrows in your colour. Unlike the
    // intents they stay up while others move, so you can plan during their beats (never in the arena)
    let planKey = null, planRoutes = [];
    // simultaneous orders: the revealed orders (every Caesar's arrows at once, from the 'orders' effect) and siege rings
    let revealed = null;
    function drawSieges() {
      const list = ui.sieges; if (!list || !list.length || (AR && AR.on)) return;
      for (const p of list) { const c = cityXZ[p], q = project([c[0], hAt(c[0], c[1]) + 0.02, c[1]]); if (!q) continue; const r = Math.max(18, q[2] * 0.22);
        ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 8; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,.6)'; ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * 0.55, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff6a50'; ctx.stroke(); ctx.restore();
        ctx.font = `800 13px sans-serif`; ctx.fillStyle = '#fff4d6'; ctx.fillText('⛏️', q[0] + r * 0.9, q[1] - r * 0.5); }
    }
    function drawPlans(pin) {
      const list = (ui.plans || []).concat(revealed || []); if (!list.length || (AR && AR.on)) return;
      const key = JSON.stringify(list.map(i => [i.from, i.to, i.stale, i.n, i.sea]));
      if (key !== planKey) { planKey = key; planRoutes = list.map(i => { const pts = i.sea ? [seaPt(i.from)].concat((i.path || [{ s: i.to }]).map(ptOf)) : [provPt(i.from)].concat((i.path || [{ p: i.to }]).map(ptOf)); return { r: route(pts), B: pts[pts.length - 1], color: i.stale ? '#8f8579' : COL(vis.players[i.pid].color), attack: !!i.attack && !i.stale, n: i.n }; }); }
      for (const x of planRoutes) {
        ctx.save(); ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 10; ctx.beginPath(); let on = false;
        for (const q of x.r) { const c = project([q[0], Math.max(0, gAt(q[0], q[1])) + 0.03, q[1]]); if (!c) continue; if (on) ctx.lineTo(c[0], c[1]); else { ctx.moveTo(c[0], c[1]); on = true; } }
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,12,6,.55)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = x.color; ctx.stroke(); ctx.restore();
        pin(x.B, x.attack ? '#d93a2b' : x.color, String(x.n), false);
      }
    }
    // rain, snow, sand and lightning in the air
    function drawWeather(ppu) {
      const W = vis.weather; if (!W) return; const n = reduced ? 0 : 1;
      for (const z in W.sea) {
        const s0 = seaPt(+z), base = project([s0[0], 1.0, s0[2]]), low = project(s0); if (!base || !low) continue;
        if (low[0] < -400 || low[0] > vw + 400 || low[1] < -400 || low[1] > vh + 400) continue;
        const k = Math.min(1.4, ppu / 50), ca = 0.62 * clamp(1.4 - ppu / 90, 0.2, 1);
        for (let i = 0; i < 4; i++) { const ox = Math.sin(t * 0.25 + i * 1.7 + +z) * 30 * k + (i - 1.5) * 85 * k, oy = Math.cos(i * 2.3) * 18 * k; ctx.globalAlpha = ca; ctx.drawImage(storm, base[0] + ox - 130 * k, base[1] + oy - 70 * k, 260 * k, 140 * k); }
        ctx.globalAlpha = 1;
        if (n) { ctx.strokeStyle = 'rgba(190,210,235,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); const hgt = Math.max(20, low[1] - base[1]); for (let i = 0; i < 60; i++) { const rx = base[0] + (ART.hash(i, +z) - 0.5) * 360 * k, ry = base[1] + ((ART.hash(+z, i) * hgt + t * 260) % hgt); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); } ctx.stroke(); }
        if (n && low[1] - base[1] > 40 && ART.hash(Math.floor(t * 2.2), +z * 13) < 0.045) bolts.push({ x: base[0] + (ART.hash(Math.floor(t * 9), +z) - 0.5) * 260 * k, y: base[1], h: Math.max(30, low[1] - base[1]), t0: t });
      }
      for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i], a = 1 - (t - b.t0) / 0.25; if (a <= 0) { bolts.splice(i, 1); continue; } ctx.strokeStyle = `rgba(240,245,255,${a})`; ctx.lineWidth = 2.4; ctx.beginPath(); let x = b.x, y = b.y; ctx.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (ART.hash(s, Math.floor(b.t0 * 100)) - 0.5) * 30; y += b.h / 6; ctx.lineTo(x, y); } ctx.stroke(); ctx.fillStyle = `rgba(220,230,255,${a * 0.12})`; ctx.fillRect(0, 0, vw, vh); }
      if (!n) return;
      for (const p in W.land) {
        const kind = W.land[p], Pt = provPt(+p), top = project([Pt[0], Pt[1] + 0.9, Pt[2]]), low = project(Pt); if (!top || !low) continue;
        if (low[0] < -200 || low[0] > vw + 200 || low[1] < -200 || low[1] > vh + 200) continue;
        const k = Math.min(1.5, ppu / 50), hgt = Math.max(20, low[1] - top[1]);
        if (kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 26; i++) { const fx = top[0] + (ART.hash(i, +p) - 0.5) * 240 * k + Math.sin(t + i) * 6 * k, fy = top[1] + ((ART.hash(+p, i) * hgt + t * 30 * k) % hgt); ctx.beginPath(); ctx.arc(fx, fy, 1.4 + ART.hash(i, i) * 1.2, 0, TAU); ctx.fill(); } }
        else if (kind === 'mud') { ctx.strokeStyle = 'rgba(190,206,226,.45)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 40; i++) { const rx = top[0] + (ART.hash(i, +p) - 0.5) * 240 * k, ry = top[1] + ((ART.hash(+p, i) * hgt + t * 220) % hgt); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 10); } ctx.stroke(); }
        else { ctx.strokeStyle = 'rgba(230,200,140,.5)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 22; i++) { const rx = low[0] - 130 * k + ((ART.hash(i, +p) * 260 + t * 120) % 260) * k, ry = low[1] - 30 * k + (ART.hash(+p, i) - 0.5) * 70 * k; ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + 10 * k, ry - 4 * k, rx + 22 * k, ry); } ctx.stroke(); }
      }
    }

    // ---------- input ----------
    function hit(sx, sy) {
      if (AR && AR.on) return null; // the arena has nothing to pick: taps skip a beat (pointerup)
      let best = null; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1 && (!best || b.d < best.d || (b.kind === 'sign' && best.kind !== 'sign'))) best = b;
      if (best) return { kind: best.kind, id: best.id, pid: best.pid };
      const p = pick(sx, sy); if (!p) return null; const r = ridAt(p[0], p[2]);
      if (r >= 100) return { kind: 'sea', id: r - 100 };
      if (r >= 0) return { kind: 'prov', id: r };
      return null;
    }
    let down = null, pinch = null, ghost = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s = uPx, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    const withXY = (h, sx, sy) => { if (h) { h.sx = sx; h.sy = sy; } return h; };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; if (ghost) { ghost = null; hooks.drop && hooks.drop(null); } return; }
      const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey };
      const h = hit(sx, sy); if (h && (h.kind === 'prov' || h.kind === 'sign') && h.pid != null && !down.pan) down.h = h;
      // a long press looks (the card) without acting
      const dd = down; if (hooks.look && !(AR && AR.on)) dd.lp = setTimeout(() => { if (down === dd && !dd.moved && !ghost) { dd.looked = true; hooks.look(withXY(hit(sx, sy), sx, sy)); } }, 550);
    });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (down.h && hooks.dragStart) { const pc = hooks.dragStart(Object.assign({}, down.h, { kind: 'prov' })); if (pc) ghost = { ghost: true, pid: st.turn, ghostKind: pc.kind, u: { i: Math.min(3, pc.n || 0) }, P: null, face: 0 }; } }
        if (ghost) { const g = pick(sx, sy - 10); ghost.P = g ? [g[0], Math.max(0, g[1]), g[2]] : null; ghost.sea = !!g && g[1] < 0.004; const h = hit(sx, sy); hooks.dragOver && hooks.dragOver(h && h.kind !== 'sea' ? withXY({ kind: 'prov', id: h.id }, sx, sy) : null); down.lx = sx; down.ly = sy; return; }
        if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, AR && AR.on ? 0.14 : 0.42, 1.45); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 60) return; hoverT = now; hooks.hover(hit(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => {
      pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const d = down; down = null; const [sx, sy] = local(e); if (d && d.lp) clearTimeout(d.lp);
      if (ghost) { ghost = null; const h = hit(sx, sy); hooks.drop && hooks.drop(h && h.kind !== 'sea' ? withXY({ kind: 'prov', id: h.id }, sx, sy) : null); return; }
      if (!d || d.moved || d.looked) return;
      if (AR && AR.on) { if (cur) curT = cur.dur; return; } // in the arena a tap finishes the beat it's on
      hooks.onTap && hooks.onTap(withXY(hit(sx, sy), sx, sy));
    });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; if (ghost) { ghost = null; hooks.drop && hooks.drop(null); } });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hooks.hover && hooks.hover(null); });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    // the battle arena: a 3D battlefield for land battles (arena3d.js), drawn on this same canvas
    AR = root.LRArena ? root.LRArena.create({ gl, ctx, stage, cam, draw, model, mesh, use, PO, PT, PW, PR, SHADOW, project, viewMat, fovy, step, snd, hooks, part, boom, sparks, smoke, dust, drawParts, rr, sprite, FONT, BODY, reduced,
      get t() { return t; }, get vw() { return vw; }, get vh() { return vh; }, get dpr() { return dpr; }, get vis() { return vis; }, get st() { return st; }, get viewer() { return viewer; },
      portrait, curP: () => { curP = null; }, mapFit: () => fit(false), busy, frozen: () => frozen, sync: () => { if (st) { vis = clone(st); buildOwn(); } } }) : null;
    resize(); drawReady = true; root.requestAnimationFrame(frame);
    const TILTS = [0.62, 0.98, 1.38];
    return {
      cam, setState, busy, resize, sync, is3D: true, view3d: BJ ? 'babylon' : 'classic',
      skip: all => { if (all) skipAll = true; else if (cur) curT = cur.dur; }, beat: () => beat && beat.stage, beatDone: () => !!(cur && curT >= cur.dur),
      focus: (wx, wy, zf) => { cam.user = 0; focusXZ(ux(wx), uz(wy), zf ? cam.fitDist / zf : 0); },
      focusProv: (p, zf) => { const Pt = provPt(p); cam.user = 0; const far = !zf && cam.ty.dist > cam.fitDist * 0.62, k = far ? 0.35 : 0; focusXZ(Pt[0] * (1 - k), (Pt[2] + 0.3) * (1 - k) + 0.3 * k, zf ? cam.fitDist / zf : far ? cam.fitDist * 0.55 : 0); }, // from far out: home, leaning toward the middle sea
      zoom: f => zoomTo(cam.ty.dist / f),
      pan: (dx, dy) => panBy(dx, dy), // screen pixels, as if dragging the map
      rotate: d => { cam.home = false; cam.user = 1; cam.ty.yaw += d; },
      tilt: () => { cam.home = false; cam.user = 1; const i = TILTS.findIndex(x => x > cam.ty.pitch + 0.05); cam.ty.pitch = TILTS[i < 0 ? 0 : i]; return cam.ty.pitch; },
      empire: p => empireView(p),
      // back to your empire after the others' moves, unless you are moving the map yourself
      goHome: p => { if (cam.user > 0 || (AR && AR.on)) return false; empireView(p); return true; },
      isOverview: () => cam.home || cam.ty.dist > cam.fitDist * 0.75,
      overview: () => { if (AR && AR.on) return AR.reset(); cam.home = true; cam.user = 0; const f = cam.fit; Object.assign(cam.ty, f); },
      arena: () => !!(AR && AR.on), arenaOff: () => { if (AR && AR.on && !busy()) AR.abort(); }, _arena: () => AR,
      proj: (wx, wy) => { const x = ux(wx), z = uz(wy), p = project([x, hAt(x, z), z]); return p ? [p[0], p[1]] : [-1e4, -1e4]; },
      hitAt: hit,
      // on-screen sizes in CSS pixels: each camp (its footprint across) and each city (the model across), for the size tests
      sizes: () => { const out = { camps: [], cities: [] }; if (!vis) return out; for (const d of drawn) { if (d.tok) continue; const a = project(d.P), b = project([d.P[0] + d.cp.r, d.P[1], d.P[2]]); if (a && b && a[0] > 0 && a[0] < vw && a[1] > 0 && a[1] < vh) out.camps.push({ p: d.p, pid: d.pid, px: Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2), x: Math.round(a[0]), y: Math.round(a[1]) }); } for (let p = 0; p < P.length; p++) if (vis.city[p]) { const c = cityXZ[p], y = hAt(c[0], c[1]), a = project([c[0], y, c[1]]), cs = citySize(p), b = project([c[0] + cs, y, c[1]]); if (a && b && a[0] > 0 && a[0] < vw && a[1] > 0 && a[1] < vh) out.cities.push({ p, own: vis.own[p], px: Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) }); } out.plates = lastPlates.slice(); out.rival = rivalPtr && Object.assign({}, rivalPtr); out.hands = hits.filter(h => h.kind === 'hand').map(h => ({ p: h.id, x: Math.round((h.x0 + h.x1) / 2), y: Math.round((h.y0 + h.y1) / 2), w: Math.round(h.x1 - h.x0), h: Math.round(h.y1 - h.y0) })); return out; },
      _debug: { pins: () => pinLog.slice(), rival: () => rivalPtr, queue: () => ({ n: queue.length, dur: cur ? cur.dur : null, t: curT, held: !!(hooks.paused && hooks.paused()) }), seek: k => { if (cur) { curT = cur.dur * k; cur.tick(Math.min(1, k)); } }, freeze: on => { frozen = !!on; }, project, pick, provPt, seaPt, campPos, hit, ground: (x, z) => hAt(x, z), build: root.__lrBuild, stats, bab: () => BJ && BJ.info(), visLeader: id => !!(vis && vis.leaders[id]), wallsDrawn: p => (vis && vis.city[p] && vis.fort[p] ? LR.wallLayers(vis, p).map(l => l.m) : []), falling: () => !!falling, bj: () => BJ, view: (yaw, pitch, distK, x, z) => { cam.home = false; cam.user = 1e9; Object.assign(cam.ty, { yaw, pitch, dist: cam.fitDist * distK }); if (x != null) { cam.ty.tx = x; cam.ty.tz = z; } }, snap: () => { Object.assign(cam, { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz }); updateCam(0); render3D(); render2D(); } }
    };
  }
  // the model kit, shared with the battle arena (arena3d.js)
  const kit = { glsl: { PREC, COMMON, OVER, VS_T, FS_W }, wallRingModel, M, Builder, legionary, horse, rider, leaderModel, cavalryModel, catapultModel, poleModel, clothModel, cityModel, flagModel, flagPole, ringModel, rgb, hex, mix, shade, clamp, smooth, ease, easeOut, noise, fbm, hash2, COL, SKIN, GOLD, STEEL, WOODC, TAU };
  root.LRRender3D = { Renderer, kit };
})(typeof window !== 'undefined' ? window : globalThis);
