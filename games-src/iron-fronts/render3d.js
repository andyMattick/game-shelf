/* Iron Fronts — the theater in real 3D (WebGL 1, no libraries), in the house style of Last Stand and the sister games.
 * A relief model of the theater on a map-room table: mountain ranges, rivers and coasts from the theater's own data,
 * land cover by climate (taiga, steppe, farmland, jungle, desert, snow), the sea with depth, waves and surf. Land is
 * tinted by its owner and outlined with smooth borders traced from the game's raster; every frontline is drawn in both
 * sides' colours. Victory cities are 3D towns with flags; factories smoke. Units are low-poly miniatures (infantry
 * squads, field guns, tanks, anti-aircraft guns, fighters, bombers, submarines, destroyers, cruisers, carriers,
 * battleships, transports) on bases in their owner's colour, with a count plate for each kind.
 * Drag to orbit (rotate and tilt), pinch or wheel to zoom, two fingers or right-drag to pan. Taps are ray-picked.
 * IFRender.Renderer(canvas, theaterId, hooks) -> { setState, busy, resize, overview, zoom, rotate, focusNode, freeze,
 * dispose, hitAt, _debug }. Without WebGL a flat 2D board with the same API is used. Style: README.md, "Visual style". */
(function (root) {
  'use strict';
  const E = root.IFE, IFMap = root.IFMap, TAU = Math.PI * 2, KINDS = E.KINDS, KK = E.K;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  // a geometry builder: flat-shaded triangles, 10 floats a vertex (position, normal, colour, material)
  // material: 0 painted, 1 windows (town buildings), 2 glowing (unlit)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, mat: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.1); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct, oz) { oz = oz || 0; const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2 + oz), P(tw / 2, h, td / 2 + oz), P(tw / 2, h, -td / 2 + oz), P(-tw / 2, h, -td / 2 + oz)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.1)); b.quad(a[3], a[2], a[1], a[0], shade(col, 0.6)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, half) { seg = seg || 6; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r], lim = half ? Math.ceil(R / 2) : R; for (let i = 0; i < lim; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } },
      // a hull outline extruded: pts are [x, z] around the deck, from y0 (keel, narrowed) to y1 (deck)
      hull(pts, y0, y1, k, col, deck) { const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; b.quad([a[0] * k, y0, a[1] * (0.5 + k / 2)], [c[0] * k, y0, c[1] * (0.5 + k / 2)], [c[0], y1, c[1]], [a[0], y1, a[1]], col); } for (let i = 1; i < n - 1; i++) b.tri([pts[0][0], y1, pts[0][1]], [pts[i + 1][0], y1, pts[i + 1][1]], [pts[i][0], y1, pts[i][1]], deck || shade(col, 1.12)); }
    };
    return b;
  }
  // ---------- noise and lines ----------
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  const ridged = (x, z) => { const a = 1 - Math.abs(noise(x, z) * 2 - 1), b2 = 1 - Math.abs(noise(x * 2.3 + 3.1, z * 2.3 + 7.7) * 2 - 1); return a * a * 0.65 + b2 * b2 * 0.35; };
  function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  const polyDist = (x, z, pts) => { if (pts.length === 1) return Math.hypot(x - pts[0][0], z - pts[0][1]); let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(x, z, pts[i], pts[i + 1])); return m; };
  function chaikin(pts, n, closed) { let p = pts.map(q => [q[0], q[1]]); for (let k = 0; k < n; k++) { const o = closed ? [] : [p[0]], L = p.length; for (let i = 0; i < (closed ? L : L - 1); i++) { const a = p[i], b = p[(i + 1) % L]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (!closed) o.push(p[L - 1]); p = o; } return p; }
  function resample(pts, step) { const o = [pts[0]]; let carry = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = step - carry; while (s < l) { o.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = l - (s - step); } const e = pts[pts.length - 1], q = o[o.length - 1]; if (Math.hypot(e[0] - q[0], e[1] - q[1]) > step * 0.3) o.push(e); else o[o.length - 1] = e; return o; }

  // ---------- a theater's world: map pixels to world units (the board is about 44 units across; x east, z south) ----------
  const worlds = {};
  function World(thId) {
    if (worlds[thId]) return worlds[thId];
    const MP = IFMap.build(thId), T = MP.th, SCL = Math.max(MP.W, MP.H) / 44;
    const W = { MP, T, SCL, N: MP.nodes, NL: MP.NL, GW: MP.GW, GH: MP.GH, CELL: MP.C / SCL };
    W.ux = px => px / SCL - MP.W / 2 / SCL; W.uz = py => py / SCL - MP.H / 2 / SCL;
    W.wxOf = x => (x + MP.W / 2 / SCL) * SCL; W.wyOf = z => (z + MP.H / 2 / SCL) * SCL;
    W.X0 = -MP.W / 2 / SCL; W.X1 = MP.W / 2 / SCL; W.Z0 = -MP.H / 2 / SCL; W.Z1 = MP.H / 2 / SCL;
    W.LL = (lon, lat) => { const p = MP.toW(lon, lat); return [W.ux(p[0]), W.uz(p[1])]; };
    W.lonOf = x => MP.lon0 + W.wxOf(x) / MP.SX; W.latOf = z => MP.lat1 - W.wyOf(z) / MP.SY;
    W.deg = MP.SY / SCL;                      // world units in a degree of latitude
    W.cellOf = (x, z) => { const i = clamp((W.wxOf(x) / MP.C) | 0, 0, MP.GW - 1), j = clamp((W.wyOf(z) / MP.C) | 0, 0, MP.GH - 1); return j * MP.GW + i; };
    W.at = (x, z) => MP.at(W.wxOf(x), W.wyOf(z));
    W.vex = T.id === 'pacific' ? 0.78 : 1.3;   // vertical exaggeration of the ranges: the Pacific board is a wider world
    worlds[thId] = W;
    return W;
  }
  // a chamfer distance (in world units) from every raster cell to the nearest cell of the other kind (land or water)
  function distField(W) {
    const GW = W.GW, GH = W.GH, n = GW * GH, L = W.MP.land, wet = new Uint8Array(n);
    for (let c = 0; c < n; c++) wet[c] = L[c] === 0 || L[c] === 2 ? 1 : 0;
    const D = new Float32Array(n).fill(1e6);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const c = j * GW + i; for (const [di, dj] of [[1, 0], [0, 1]]) { const a = i + di, b = j + dj; if (a >= GW || b >= GH) continue; const e = b * GW + a; if (wet[c] !== wet[e]) { D[c] = 0.5; D[e] = 0.5; } } }
    const pass = (j0, j1, dj, i0, i1, di) => { for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) { const c = j * GW + i; let v = D[c]; const pi = i - di, pj = j - dj; if (pi >= 0 && pi < GW) { const e = j * GW + pi; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; } if (pj >= 0 && pj < GH) { const e = pj * GW + i; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; if (pi >= 0 && pi < GW) { const e2 = pj * GW + pi; if (wet[e2] === wet[c] && D[e2] + 1.414 < v) v = D[e2] + 1.414; } const qi = i + di; if (qi >= 0 && qi < GW) { const e3 = pj * GW + qi; if (wet[e3] === wet[c] && D[e3] + 1.414 < v) v = D[e3] + 1.414; } } D[c] = v; } };
    pass(0, GH, 1, 0, GW, 1); pass(GH - 1, -1, -1, GW - 1, -1, -1);
    for (let c = 0; c < n; c++) D[c] = (wet[c] ? -1 : 1) * (D[c] - 0.5) * W.CELL;
    // smooth the staircase of the raster coast (a slight bias toward land keeps small islands)
    for (let pass = 0; pass < 2; pass++) { const o = D.slice(); for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const c = j * GW + i; D[c] = (o[c] * 4 + o[c - 1] + o[c + 1] + o[c - GW] + o[c + GW]) / 8; } }
    for (let c = 0; c < n; c++) D[c] += W.CELL * 0.22;
    return D;
  }
  // the coasts and the in-play lines straight from the theater's polygons, on a fine grid (half the terrain step), so
  // shores and the edge of neutral land are smooth curves instead of the game raster's staircase. Visual only: the
  // game's own raster still decides which place a point belongs to. Types as the raster: 0 sea, 1 land out of play,
  // 2 lake or water out of play, 3 land in play. SD: signed distance to the shore (world units, + on land).
  function fineMask(W, fs) {
    const T = W.T, fnx = Math.ceil((W.X1 - W.X0) / fs) + 1, fnz = Math.ceil((W.Z1 - W.Z0) / fs) + 1, n = fnx * fnz;
    const land = new Uint8Array(n), reg = new Uint8Array(n);
    const fill = (poly, fn) => {
      const pts = poly.map(p => W.LL(p[0], p[1])), m = pts.length;
      let z0 = 1e9, z1 = -1e9; for (const p of pts) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      for (let j = Math.max(0, Math.floor((z0 - W.Z0) / fs)); j <= Math.min(fnz - 1, Math.ceil((z1 - W.Z0) / fs)); j++) {
        const z = W.Z0 + j * fs, xs = [];
        for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m]; if ((a[1] <= z && b[1] > z) || (b[1] <= z && a[1] > z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.ceil((xs[k] - W.X0) / fs)), b = Math.min(fnx - 1, Math.floor((xs[k + 1] - W.X0) / fs)); for (let i = a; i <= b; i++) fn(j * fnx + i); }
      }
    };
    if (T.base === 'land') land.fill(1);
    for (const p of T.land || []) fill(p, c => { land[c] = 1; });
    for (const p of T.water || []) fill(p, c => { land[c] = 0; });
    for (const p of T.islands || []) fill(p, c => { land[c] = 1; });
    for (const p of T.lakes || []) fill(p, c => { if (land[c]) land[c] = 2; });
    for (const p of T.waterOff || []) fill(p, c => { if (land[c] === 0) land[c] = 2; });
    const tags = ['off']; for (const r of T.regions || []) if (!tags.includes(r.tag)) tags.push(r.tag);
    for (const r of T.regions || []) { const v = r.tag === 'off' ? 0 : 1; fill(r.poly, c => { reg[c] = v; }); }
    for (let c = 0; c < n; c++) if (land[c] === 1 && reg[c]) land[c] = 3;
    // chamfer distance to the other kind, then smoothed
    const wet = new Uint8Array(n); for (let c = 0; c < n; c++) wet[c] = land[c] === 0 || land[c] === 2 ? 1 : 0;
    const D = new Float32Array(n).fill(1e6);
    for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) { const c = j * fnx + i; if (i + 1 < fnx && wet[c] !== wet[c + 1]) { D[c] = 0.5; D[c + 1] = 0.5; } if (j + 1 < fnz && wet[c] !== wet[c + fnx]) { D[c] = 0.5; D[c + fnx] = 0.5; } }
    const pass = (j0, j1, dj, i0, i1, di) => { for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) { const c = j * fnx + i; let v = D[c]; const pi = i - di, pj = j - dj; if (pi >= 0 && pi < fnx) { const e = j * fnx + pi; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; } if (pj >= 0 && pj < fnz) { const e = pj * fnx + i; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; if (pi >= 0 && pi < fnx) { const e2 = pj * fnx + pi; if (wet[e2] === wet[c] && D[e2] + 1.414 < v) v = D[e2] + 1.414; } const qi = i + di; if (qi >= 0 && qi < fnx) { const e3 = pj * fnx + qi; if (wet[e3] === wet[c] && D[e3] + 1.414 < v) v = D[e3] + 1.414; } } D[c] = v; } };
    pass(0, fnz, 1, 0, fnx, 1); pass(fnz - 1, -1, -1, fnx - 1, -1, -1);
    for (let c = 0; c < n; c++) D[c] = (wet[c] ? -1 : 1) * (D[c] - 0.5) * fs;
    for (let k = 0; k < 2; k++) { const o = D.slice(); for (let j = 1; j < fnz - 1; j++) for (let i = 1; i < fnx - 1; i++) { const c = j * fnx + i; D[c] = (o[c] * 4 + o[c - 1] + o[c + 1] + o[c - fnx] + o[c + fnx]) / 8; } }
    for (let c = 0; c < n; c++) D[c] += fs * 0.3;
    const F = { fnx, fnz, fs, SD: D, TY: land };
    F.sd = (x, z) => { const fx = (x - W.X0) / fs, fz = (z - W.Z0) / fs, i = clamp(Math.floor(fx), 0, fnx - 2), j = clamp(Math.floor(fz), 0, fnz - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1); return D[j * fnx + i] * (1 - u) * (1 - v) + D[j * fnx + i + 1] * u * (1 - v) + D[(j + 1) * fnx + i] * (1 - u) * v + D[(j + 1) * fnx + i + 1] * u * v; };
    F.ty = (x, z) => land[clamp(Math.round((z - W.Z0) / fs), 0, fnz - 1) * fnx + clamp(Math.round((x - W.X0) / fs), 0, fnx - 1)];
    return F;
  }
  function sampleGrid(W, A, x, z) { const fx = W.wxOf(x) / W.MP.C - 0.5, fz = W.wyOf(z) / W.MP.C - 0.5, i = clamp(Math.floor(fx), 0, W.GW - 2), j = clamp(Math.floor(fz), 0, W.GH - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1); return A[j * W.GW + i] * (1 - u) * (1 - v) + A[j * W.GW + i + 1] * u * (1 - v) + A[(j + 1) * W.GW + i] * (1 - u) * v + A[(j + 1) * W.GW + i + 1] * u * v; }
  // ---------- the relief: broad shapes per theater, plus the theater's mountain ranges ----------
  function relief(W, x, z) {
    const id = W.T.id, wk = id === 'pacific' ? 5.5 : 2.2;
    // the broad uplands are drawn with lon/lat masks; warp them with noise so their edges are ragged hills, not straight lines
    const lon = W.lonOf(x) + (fbm(x * 0.42 + 21, z * 0.42 - 7) - 0.5) * wk + (fbm(x * 1.7 - 5, z * 1.7 + 9) - 0.5) * wk * 0.45, lat = W.latOf(z) + (fbm(x * 0.42 - 13, z * 0.42 + 17) - 0.5) * wk * 0.8 + (fbm(x * 1.7 + 14, z * 1.7 - 3) - 0.5) * wk * 0.36;
    let h = 0.05 + (fbm(x * 0.5 + 11, z * 0.5 + 4) - 0.5) * 0.07 + (noise(x * 2.9, z * 2.9) - 0.5) * 0.014, mt = 0;
    if (id === 'eastern') {
      h += 0.05 * Math.exp(-Math.pow(Math.hypot(lon - 33, (lat - 57.3) * 1.6) / 2.2, 2));             // the Valdai hills
      h += 0.04 * smooth(46, 40, lon) * smooth(49, 52, lat) * (1 - smooth(55, 58, lat));               // the Central Russian upland
      h -= 0.03 * Math.exp(-Math.pow(Math.hypot(lon - 27.5, (lat - 52) * 1.8) / 2.5, 2));             // the Pripet marshes
      h -= 0.03 * smooth(46, 49, lon) * smooth(49, 46, lat);                                         // the Caspian lowland
      h += 0.12 * smooth(10, 14, lon) * smooth(58, 61, lat) * (1 - smooth(19, 22, lon));             // the Scandinavian plateau
    } else {
      const lo2 = lon + (fbm(x * 1.25 + 5, z * 1.25 + 1) - 0.5) * 5, la2 = lat + (fbm(x * 1.25 - 8, z * 1.25 + 3) - 0.5) * 3.5;
      const tib = smooth(27.2, 30.5, la2) * smooth(104, 98.5, lo2), rt = ridged(x * 1.7 + 3, z * 1.7 - 5);
      h += 0.4 * tib + 0.1 * tib * fbm(x * 0.8, z * 0.8) + 0.16 * tib * rt * rt; mt = Math.max(mt, tib * (0.35 + 0.35 * rt));
      const mon = smooth(39, 42.5, la2) * smooth(119, 116, lo2) * smooth(92, 97, lo2);
      h += 0.22 * mon + 0.07 * mon * ridged(x * 1.3 - 9, z * 1.3 + 2); mt = Math.max(mt, mon * 0.15); // the Mongolian plateau
      h += 0.14 * smooth(22, 24, lat) * (1 - smooth(28, 29.5, lat)) * smooth(99, 101, lon) * (1 - smooth(107, 109, lon)); // Yunnan
      h += 0.18 * smooth(240, 242, lon) * smooth(33, 36, lat);                                       // the Great Basin
      h += 0.08 * smooth(50, 55, lat) * smooth(105, 112, lon) * (1 - smooth(160, 168, lon));          // Siberian uplands
      h += 0.05 * smooth(122, 118, lon) * smooth(-20, -26, lat) * smooth(112, 116, lon);              // the Western Plateau
    }
    for (const R of W.R) {
      if (x < R.bb[0] || x > R.bb[1] || z < R.bb[2] || z > R.bb[3]) continue;
      const d = polyDist(x, z, R.pts), m = Math.exp(-Math.pow(d / R.w, 2)); if (m < 0.01) continue;
      const rr = ridged(x * 2.2 / R.sc + R.h * 7, z * 2.2 / R.sc - R.h * 3) * 0.7 + ridged(x * 1.1 / R.sc - 3, z * 1.1 / R.sc + R.h) * 0.3, f = fbm(x * 0.8 / R.sc + 4, z * 0.8 / R.sc - 2);
      const v = m * R.h * (0.35 + 0.65 * f) * (R.sharp ? 0.45 + 0.75 * rr : 1);
      h += v; mt = Math.max(mt, m * R.h * (0.6 + 0.4 * rr));
    }
    return [Math.max(0.02, h), mt];
  }
  const C = {
    tundra: hex('#8d9274'), taiga: hex('#3e5c3f'), mixed: hex('#56783f'), fields: hex('#93a75a'), steppe: hex('#b9b376'), dry: hex('#c6b884'), semi: hex('#c9b88e'), wet: hex('#5f7f55'),
    decid: hex('#557c3c'), farm: hex('#8aa654'), loess: hex('#c2b27a'), rice: hex('#7fa356'), jungle: hex('#2f6a33'), green: hex('#6b9447'), forestJ: hex('#4a7a3e'), alpine: hex('#9d8f74'),
    gobi: hex('#c8b48a'), red: hex('#c0794a'), desert: hex('#d6b884'), scrub: hex('#9e9a62'), dryUS: hex('#b6a56e'), conif: hex('#3a5c3c'), rock: hex('#8c8579'), rock2: hex('#a09684'),
    snow: hex('#f2f4f6'), sand: hex('#e4d4a2'), wetsand: hex('#c8b483'), shelf: hex('#8d9a86')
  };
  // land cover: colour, how wooded (0..1), how farmed (field pattern 0..1) and the kind of tree (0 conifer, 1 broadleaf, 2 palm)
  function climate(W, lon, lat, sd, f1, f2, rlon, rlat) {
    if (rlon == null) { rlon = lon; rlat = lat; }
    const n = (f1 - 0.5) * 2, id = W.T.id; let col, wood, farm = 0, tt = 1;
    if (id === 'eastern') {
      if (lat > 67.6 + n) { col = mix(C.tundra, C.taiga, smooth(69, 66, lat) * 0.5); wood = 0.12; tt = 0; }
      else if (lat > 59.5 + n * 1.5) { col = C.taiga; wood = 0.86; tt = 0; }
      else if (lat > 54.6 + n * 1.5) { col = mix(C.mixed, C.taiga, smooth(57, 60, lat)); wood = 0.62; tt = f2 < 0.5 ? 0 : 1; }
      else if (lat > 50.8 + n || lon < 24) { col = mix(C.fields, C.decid, smooth(0.55, 0.8, f2) * 0.6); wood = lon < 24 ? 0.32 : 0.28; farm = 0.75; }
      else { col = mix(mix(C.fields, C.steppe, smooth(48.5, 46.5, lat) + smooth(38, 45, lon) * 0.6), C.dry, smooth(44, 48, lon)); wood = 0.04; farm = smooth(44, 38, lon) * 0.7; }
      if (lon > 45 && lat < 48.5) { col = mix(col, C.semi, smooth(45, 48, lon) * smooth(48.5, 46.5, lat)); wood *= 0.3; farm *= 0.3; }
      if (lon < 28.5 && lat < 46.5) { col = mix(col, C.decid, 0.35); wood = Math.max(wood, 0.42); }
      if (lon < 21 && lat > 58) { col = mix(col, C.conif, 0.6); wood = Math.max(wood, 0.7); tt = 0; }
      const marsh = Math.exp(-Math.pow(Math.hypot(lon - 27.5, (lat - 52) * 1.8) / 2.6, 2)); col = mix(col, C.wet, marsh * 0.7); wood = Math.max(wood, marsh * 0.6);
    } else {
      if (lat > 51.5 + n) { col = lat > 59 + n ? mix(C.tundra, C.taiga, 0.4) : C.taiga; wood = lat > 59 ? 0.35 : 0.75; tt = 0; }
      else if (lon > 224 && lat > 28) { const north = smooth(40, 46, lat); col = mix(C.dryUS, C.conif, north); wood = 0.1 + north * 0.6; tt = north > 0.5 ? 0 : 1; }
      else if (lat > 39.5 + n * 0.5) { const gobi = smooth(118.5, 115, lon) * smooth(40, 42.5, lat); col = mix(mix(C.mixed, C.farm, 0.4), C.gobi, gobi); wood = 0.35 * (1 - gobi); farm = 0.45 * (1 - gobi); tt = f2 < 0.5 ? 0 : 1; }
      else if (lat > 27.5) {
        if (lon < 101.5) { col = C.alpine; wood = 0.04; }
        else if (lon > 126) { col = C.forestJ; wood = 0.72; tt = f2 < 0.4 ? 0 : 1; }
        else if (lat > 32.5) { col = C.loess; wood = 0.08; farm = 0.85; }
        else { col = C.rice; wood = 0.3; farm = 0.7; }
      }
      else if (lat > 11.5 + n) { col = mix(C.green, C.farm, smooth(0.4, 0.7, f2) * 0.5); wood = 0.42; farm = lat > 18 ? 0.55 : 0.3; tt = lat < 18 && f2 > 0.7 ? 2 : 1; if (lon < 92 && lat > 20) { col = mix(col, C.rice, 0.5); farm = 0.75; wood = 0.2; } }
      else if (lat > -11) { col = C.jungle; wood = 0.88; tt = f2 > 0.62 ? 2 : 1; }
      else if (lon > 165) { col = mix(C.green, C.farm, 0.4); wood = 0.35; farm = 0.4; }
      else { const inland = smooth(0.6, 2.2, sd); col = mix(mix(C.scrub, C.green, smooth(146, 151, lon) * 0.8), mix(C.desert, C.red, smooth(0.45, 0.7, f2)), inland * (1 - smooth(146, 150, lon) * 0.7)); wood = (1 - inland) * 0.35; farm = (1 - inland) * smooth(145, 150, lon) * 0.4; }
      if (sd < 0.35 && Math.abs(lat) < 25 && W.MP.land[W.cellOf(W.LL(rlon, rlat)[0], W.LL(rlon, rlat)[1])] === 3 && islandish(W, rlon, rlat)) { col = mix(C.jungle, C.green, 0.3); wood = 0.75; tt = 2; }
    }
    return [col, wood, farm, tt];
  }
  const islandish = (W, lon, lat) => { const r = W.at(W.LL(lon, lat)[0], W.LL(lon, lat)[1]); return r >= 0 && W.N[r].island; };
  function buildTerrain(W, STEP) {
    W.R = (W.T.ranges || []).map(R => { const pts = R.pts.map(p => W.LL(p[0], p[1])), w = Math.max(0.16, R.w * W.deg * (W.T.id === 'pacific' ? 1.6 : 1)), xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), m = w * 3; return { pts, h: R.h * W.vex, w, sharp: R.sharp, sc: W.T.id === 'pacific' ? 0.6 : 1, bb: [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m] }; });
    const FM = fineMask(W, STEP * 0.5);
    const nx = Math.round((W.X1 - W.X0) / STEP) + 1, nz = Math.round((W.Z1 - W.Z0) / STEP) + 1, N2 = nx * nz, sx = (W.X1 - W.X0) / (nx - 1), sz = (W.Z1 - W.Z0) / (nz - 1);
    const H = new Float32Array(N2), SD = new Float32Array(N2), MT = new Float32Array(N2), LK = new Uint8Array(N2), RV = new Float32Array(N2);
    const RIV = (W.T.rivers || []).map(r => { const p = resample(chaikin(r.map(q => W.LL(q[0], q[1])), 2), 0.1); const xs = p.map(q => q[0]), zs = p.map(q => q[1]); p.bb = [Math.min(...xs) - 0.6, Math.max(...xs) + 0.6, Math.min(...zs) - 0.6, Math.max(...zs) + 0.6]; return p; });
    const towns = W.N.filter(n => !n.sea).map(n => { const p = [W.ux(n.cx), W.uz(n.cy)], r = townR(W, n); return { x: p[0], z: p[1], r }; });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = W.X0 + i * sx, z = W.Z0 + j * sz, k = j * nx + i;
      const sd = FM.sd(x, z), lake = FM.ty(x, z) === 2;
      let h, mt = 0;
      if (sd > 0) {
        const [rh, m] = relief(W, x, z); mt = m;
        // height runs through zero at the shore in step with the distance, so the waterline is a smooth curve, not the grid's zigzag
        h = 0.032 * clamp(sd / 0.08, 0, 1) + (rh - 0.012) * smooth(0, 0.7, sd);
        let rd = 9;
        for (const r of RIV) { if (x < r.bb[0] || x > r.bb[1] || z < r.bb[2] || z > r.bb[3]) continue; const d = polyDist(x, z, r); rd = Math.min(rd, d); if (d < 0.6) h -= Math.exp(-Math.pow(d / 0.16, 2)) * Math.max(0, h - 0.025) * 0.4; }
        RV[k] = rd;
        for (const t of towns) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r * 1.4) { const w = smooth(t.r * 1.4, t.r * 0.5, d) * smooth(0, 0.2, sd); h = h + (Math.min(h, 0.07) - h) * w; mt *= 1 - w; } }
      } else {
        h = lake ? -0.03 * clamp(-sd / 0.08, 0, 1) - 0.1 * smooth(0, 0.5, -sd) : -0.035 * clamp(-sd / 0.08, 0, 1) - 0.12 * smooth(0, 0.45, -sd) - 0.38 * smooth(0.5, 4, -sd);
        RV[k] = 9;
      }
      H[k] = h; SD[k] = sd; MT[k] = mt; LK[k] = lake ? 1 : 0;
    }
    return { nx, nz, sx, sz, H, SD, MT, LK, RV, RIV, FM };
  }
  function heightAt(T, X0, Z0, x, z) {
    const fi = (x - X0) / T.sx, fj = (z - Z0) / T.sz, i = clamp(Math.floor(fi), 0, T.nx - 2), j = clamp(Math.floor(fj), 0, T.nz - 2), u = clamp(fi - i, 0, 1), v = clamp(fj - j, 0, 1), H = T.H, n = T.nx;
    const h00 = H[j * n + i], h10 = H[j * n + i + 1], h01 = H[(j + 1) * n + i], h11 = H[(j + 1) * n + i + 1];
    return u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }
  const townKind = n => n.cap ? 3 : n.vc ? 2 : (n.fac || n.town) ? 1 : 0;
  const townR = (W, n) => [0.12, 0.17, 0.24, 0.32][townKind(n)] * (W.T.id === 'pacific' ? 0.8 : 1) * (n.island ? 0.7 : 1);

  // ---------- the scene ----------
  function buildScene(W, small, u32) {
    const t0 = (root.performance || Date).now();
    const area = (W.X1 - W.X0) * (W.Z1 - W.Z0), target = small ? 70000 : (u32 ? 165000 : 64000);
    let STEP = Math.sqrt(area / target);
    const T = buildTerrain(W, STEP), { nx, nz, sx, sz, H, SD, MT, LK, RV } = T, N2 = nx * nz, X0 = W.X0, Z0 = W.Z0;
    const hAt = (x, z) => heightAt(T, X0, Z0, x, z), gAt = (A, x, z) => A[clamp(Math.round((z - Z0) / sz), 0, nz - 1) * nx + clamp(Math.round((x - X0) / sx), 0, nx - 1)];
    // in play or out of play (neutral land is muted): blurred so the change is soft
    const IN = new Float32Array(N2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * sx, z = Z0 + j * sz, c = T.FM.ty(x, z); IN[j * nx + i] = c === 3 || c === 0 ? 1 : 0; }
    for (let pass = 0; pass < 4; pass++) { const o = IN.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; IN[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) / 8; } }
    const WOOD = new Float32Array(N2), TT = new Uint8Array(N2);
    const TV = new Float32Array(N2 * 13), ak = Math.max(2, Math.round(0.4 / sx)), AOK = [[-ak, 0], [ak, 0], [0, -ak], [0, ak], [-ak, -ak], [ak, ak], [-ak, ak], [ak, -ak]];
    const snowBase = W.T.id === 'pacific' ? 0.78 : 0.78;
    // baked sun shadows: from each point, walk toward a low afternoon sun (the scene light's direction, lower) and see
    // whether the relief rises above the ray. Mountains throw long soft shadows across the plains, which is most of
    // what makes a relief model read as 3D from above.
    const SHD = new Float32Array(N2);
    { const lx = -0.55, lz = -0.42, ll = Math.hypot(lx, lz), dx = lx / ll, dz = lz / ll, rise = 0.42, ds = sx * 1.2, steps = Math.ceil(3.2 / ds);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, h0 = Math.max(H[k], 0); if (SD[k] <= -0.05) continue; let ex = 0;
        for (let s = 1; s <= steps; s++) { const d = s * ds, x = X0 + i * sx + dx * d, z = Z0 + j * sz + dz * d; if (x < X0 || z < Z0) break; const e = hAt(x, z) - (h0 + rise * d); if (e > ex) ex = e; if (h0 + rise * d > 1.9) break; }
        SHD[k] = smooth(0.0, 0.05, ex);
      }
      for (let p = 0; p < 2; p++) { const o = SHD.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; SHD[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) / 8; } } }
    // land cover first, on its own: the climate's zones are lon/lat bands, so the lookup point is warped by two octaves
    // of noise (ragged, natural edges instead of straight lines), and the colours, woods and fields are then blended
    // across a few grid steps, so a zone change never shows the grid's staircase
    const CB = new Float32Array(N2 * 3), FW = new Float32Array(N2 * 2), LANDV = new Uint8Array(N2);
    { const wa = W.T.id === 'pacific' ? 1.35 : 0.6;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, x = X0 + i * sx, z = Z0 + j * sz, sd = SD[k]; if (sd <= 0) continue; LANDV[k] = 1;
        const xw = x + (fbm(x * 0.7 + 31, z * 0.7 - 12) - 0.5) * wa * 2 + (noise(x * 3.3 + 7, z * 3.3 - 4) - 0.5) * wa * 0.5, zw = z + (fbm(x * 0.7 - 17, z * 0.7 + 23) - 0.5) * wa * 2 + (noise(x * 3.3 - 9, z * 3.3 + 2) - 0.5) * wa * 0.5;
        const f1 = fbm(x * 0.55 + 3, z * 0.55 + 8), f2 = fbm(x * 1.4 - 2, z * 1.4 + 5);
        const cl = climate(W, W.lonOf(xw), W.latOf(zw), sd, f1, f2, W.lonOf(x), W.latOf(z)); CB.set(cl[0], k * 3); FW[k * 2] = cl[1]; FW[k * 2 + 1] = cl[2]; TT[k] = cl[3];
      }
      for (let pass = 0; pass < 3; pass++) { const oc = CB.slice(), of = FW.slice();
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!LANDV[k]) continue; let wsum = 4; const acc = [oc[k * 3] * 4, oc[k * 3 + 1] * 4, oc[k * 3 + 2] * 4, of[k * 2] * 4, of[k * 2 + 1] * 4];
          for (const e of [k - 1, k + 1, k - nx, k + nx, k - nx - 1, k - nx + 1, k + nx - 1, k + nx + 1]) { if (!LANDV[e]) continue; const wt = e === k - 1 || e === k + 1 || e === k - nx || e === k + nx ? 2 : 1; wsum += wt; acc[0] += oc[e * 3] * wt; acc[1] += oc[e * 3 + 1] * wt; acc[2] += oc[e * 3 + 2] * wt; acc[3] += of[e * 2] * wt; acc[4] += of[e * 2 + 1] * wt; }
          CB[k * 3] = acc[0] / wsum; CB[k * 3 + 1] = acc[1] / wsum; CB[k * 3 + 2] = acc[2] / wsum; FW[k * 2] = acc[3] / wsum; FW[k * 2 + 1] = acc[4] / wsum; } } }
    // a smoothed height for the snow line, so snow lies on the mountains' shapes, not as speckles on every bump
    const HS = new Float32Array(N2);
    { const HT = new Float32Array(N2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let d = -2; d <= 2; d++) s += H[j * nx + clamp(i + d, 0, nx - 1)]; HT[j * nx + i] = s / 5; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let d = -2; d <= 2; d++) s += HT[clamp(j + d, 0, nz - 1) * nx + i]; HS[j * nx + i] = s / 5; } }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + i * sx, z = Z0 + j * sz, h = H[k], sd = SD[k], mt = MT[k], lon = W.lonOf(x), lat = W.latOf(z);
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const n = norm([(hl - hr) * 3.0 / (2 * sx), 1, (hd - hu) * 3.0 / (2 * sz)]);
      let avg = 0; for (const [di, dj] of AOK) avg += H[clamp(j + dj, 0, nz - 1) * nx + clamp(i + di, 0, nx - 1)]; avg /= 8;
      let ao = 1 - clamp((avg - h) * 2.2, -0.08, 0.25);
      let col, farm = 0, foam = 0;
      if (sd > 0) {
        const f2 = fbm(x * 1.4 - 2, z * 1.4 + 5);
        col = [CB[k * 3], CB[k * 3 + 1], CB[k * 3 + 2]]; let wood = FW[k * 2]; farm = FW[k * 2 + 1] * (1 - smooth(0.12, 0.3, mt)) * smooth(0.04, 0.3, sd);
        wood = clamp(wood * (0.6 + f2 * 0.8) * smooth(0.06, 0.25, sd) * (1 - farm * 0.6) + mt * 0.3 * (h < snowBase ? 1 : 0), 0, 1);
        WOOD[k] = wood;
        col = mix(col, shade(col, 0.82), wood * 0.45);
        const steep = 1 - n[1];
        col = mix(col, mix(C.rock, C.rock2, noise(x * 3, z * 3)), clamp(smooth(0.3, 0.55, steep) * 0.7 + smooth(0.5, 0.85, h) * 0.5 + mt * 0.4, 0, 0.88));
        const snowLine = snowBase - (Math.abs(lat) - 40) * 0.012 + (fbm(x * 1.2, z * 1.2) - 0.5) * 0.12, hs = h * 0.35 + HS[k] * 0.65;
        col = mix(col, C.snow, smooth(snowLine, snowLine + 0.14, hs) * (1 - smooth(0.55, 0.8, steep) * 0.55) * 0.9);
        if (Math.abs(lat) > 64 && W.T.id === 'pacific') col = mix(col, C.snow, 0.35);
        if (!LK[k]) col = mix(col, C.sand, (1 - smooth(0.02, 0.1, sd)) * (1 - smooth(0.05, 0.1, h)) * (Math.abs(lat) < 40 ? 0.95 : 0.45));
        else col = mix(col, C.wetsand, (1 - smooth(0.02, 0.1, sd)) * 0.5);
        col = mix(col, mix(C.farm, C.wet, 0.4), (1 - smooth(0.05, 0.3, RV[k])) * 0.3);
        // neutral land: the same real country, a little faded and darker (not grey concrete)
        const inp = IN[k], l = (col[0] + col[1] + col[2]) / 3; col = mix(mix([l, l, l * 0.96], col, 0.68), col, inp); col = shade(col, 0.84 + 0.16 * inp);
        ao *= 1 - wood * 0.12;
        col = shade(col, 1 - 0.4 * SHD[k]);
      } else {
        const dep = clamp(-h / 0.5, 0, 1);
        col = mix(mix(C.sand, C.wetsand, smooth(0, 0.08, dep)), C.shelf, smooth(0.05, 0.3, dep)); col = mix(col, hex('#2a4a58'), smooth(0.25, 0.9, dep));
        foam = (LK[k] ? 0.5 : 1) * (1 - smooth(0.05, 0.25, -sd));
      }
      if (sd > 0 && sd < 0.2) foam = LK[k] ? 0.5 : 1;
      col = shade(col, 0.96 + noise(x * 5, z * 5) * 0.08);
      TV.set([x, h, z, n[0], n[1], n[2], col[0], col[1], col[2], farm, ao, foam, -clamp(mt * 1.6, 0, 1)], k * 13);
    }
    const TI = N2 > 65535 ? new Uint32Array((nx - 1) * (nz - 1) * 6) : new Uint16Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; TI[q++] = a; TI[q++] = c; TI[q++] = b; TI[q++] = b; TI[q++] = c; TI[q++] = d; }
    // the sea and lakes: the same grid at sea level, where it's wet. colour = (depth, sea?, out of play?)
    const WV = new Float32Array(N2 * 13), wi = [];
    for (let k = 0; k < N2; k++) WV.set([TV[k * 13], 0, TV[k * 13 + 2], 0, 1, 0, clamp(-H[k] / 0.5, 0, 1), LK[k] ? 0.4 : 1, 0, -1, 0, 0, 0], k * 13);
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.min(H[a], H[b], H[c], H[d]) < 0.05) wi.push(a, c, b, b, c, d); }
    // rivers: tapered ribbons in their valleys
    const RVB = [];
    const ribbon = (pts, w0, w1, lift, put) => {
      const n = pts.length, side = [];
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2; side.push([-dz / l * w, dx / l * w]); }
      const L = pts.map((p, i) => { const s = side[i], A = [p[0] - s[0], 0, p[1] - s[1]], B = [p[0] + s[0], 0, p[1] + s[1]], hc = hAt(p[0], p[1]); A[1] = Math.max(hAt(A[0], A[2]), hc, 0) + lift; B[1] = Math.max(hAt(B[0], B[2]), hc, 0) + lift; return [A, B]; });
      for (let i = 0; i < n - 1; i++) put(L[i][0], L[i][1], L[i + 1][1], L[i + 1][0]);
    };
    const rw = W.T.id === 'pacific' ? 0.6 : 1;
    for (const r of T.RIV) { const pts = r.filter(p => p[0] > X0 + 0.1 && p[0] < W.X1 - 0.1 && p[1] > Z0 + 0.1 && p[1] < W.Z1 - 0.1 && gAt(SD, p[0], p[1]) > -0.05); if (pts.length > 1) ribbon(pts, 0.03 * rw, 0.07 * rw, 0.01, (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) RVB.push(p[0], p[1], p[2], 0, 1, 0, 0.2, 0, 0, -1, 0, 0, 0); }); }
    // ---- where the units stand, and where the towns sit
    const D = Builder();
    let seed = 1941; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const townXZ = W.N.map(n => n.sea ? null : [W.ux(n.cx), W.uz(n.cy)]);
    const inTer = (x, z, id) => W.at(x, z) === id;
    const STAND = W.N.map(n => {
      const p = [W.ux(n.x), W.uz(n.y)];
      if (n.sea) return [p[0], 0, p[1]];
      // away from the town, inside the territory, on dry land
      const c = townXZ[n.id], r0 = townR(W, n) + 0.3;
      if (Math.hypot(p[0] - c[0], p[1] - c[1]) > r0 && gAt(SD, p[0], p[1]) > 0.1) return [p[0], hAt(p[0], p[1]), p[1]];
      const a0 = Math.atan2(p[1] - c[1], p[0] - c[0]);
      for (const rr of [r0, r0 * 0.8, r0 * 1.3, r0 * 0.6]) for (let k = 0; k < 16; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr; if (inTer(x, z, n.id) && gAt(SD, x, z) > 0.06) return [x, hAt(x, z), z]; }
      return [p[0], Math.max(0, hAt(p[0], p[1])), p[1]];
    });
    // a second spot for a besieging army (attackers stand here during a battle), and the factory beside the town
    const FAC = W.N.map(n => { if (n.sea) return null; const c = townXZ[n.id], s = STAND[n.id], a0 = Math.atan2(s[2] - c[1], s[0] - c[0]) + 2.1, rr = townR(W, n) + 0.12; for (let k = 0; k < 12; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr; if (gAt(SD, x, z) > 0.05 && Math.hypot(x - s[0], z - s[2]) > 0.3 && inTer(x, z, n.id)) return [x, hAt(x, z), z]; } return [c[0] - 0.2, hAt(c[0] - 0.2, c[1]), c[1]]; });
    const clearSpots = [].concat(STAND.map((s, i) => [s[0], s[2], W.N[i].sea ? 0 : 0.42]), W.N.filter(n => !n.sea).map(n => [townXZ[n.id][0], townXZ[n.id][1], townR(W, n) + 0.06]), FAC.filter(Boolean).map(s => [s[0], s[2], 0.18]));
    const blocked = (x, z) => clearSpots.some(c => c[2] && Math.abs(c[0] - x) < c[2] && Math.abs(c[1] - z) < c[2] && Math.hypot(c[0] - x, c[1] - z) < c[2]);
    // forests
    const CONIF = [hex('#2c4a31'), hex('#35553a'), hex('#2f5040')], DECID = [hex('#4b7434'), hex('#56823a'), hex('#62893a'), hex('#476b30')], PALM = [hex('#3d7a34'), hex('#4f8a3a')];
    let trees = 0; const maxTrees = small ? 3200 : 7000, ts = W.T.id === 'pacific' ? 0.7 : 1;
    for (let n = 0; n < maxTrees * 7 && trees < maxTrees; n++) {
      const x = X0 + 0.2 + rnd() * (W.X1 - X0 - 0.4), z = Z0 + 0.2 + rnd() * (W.Z1 - Z0 - 0.4), w = gAt(WOOD, x, z); if (rnd() > w * 0.9 * (0.25 + 1.2 * smooth(0.32, 0.68, fbm(x * 2.2 + 40, z * 2.2 - 13)))) continue; // in woods and groves, not an even sprinkle
      const h = hAt(x, z); if (h < 0.02 || gAt(SD, x, z) < 0.05 || blocked(x, z) || gAt(RV, x, z) < 0.05 || h > 0.9) continue;
      const tt = gAt(TT, x, z), inp = W.MP.land[W.cellOf(x, z)] === 3 ? 1 : 0.8, s = (0.1 + rnd() * 0.06) * ts * (0.9 + inp * 0.1);
      D.push(M.T(x, h - 0.005, z)).push(M.Ry(rnd() * TAU)).push(M.S(s, s * (0.85 + rnd() * 0.4), s));
      if (tt === 0) { const c = shade(CONIF[(rnd() * 3) | 0], inp); D.cyl(0, 0, 0, 0.06, 0.25, 3, hex('#4a3420'), 0); D.cyl(0, 0.15, 0, 0.32, 0.55, 5, c, 0); D.cyl(0, 0.45, 0, 0.22, 0.5, 5, shade(c, 1.12), 0); }
      else if (tt === 2) { const c = shade(PALM[(rnd() * 2) | 0], inp); D.push(M.Rz(0.15)); D.cyl(0, 0, 0, 0.04, 0.75, 4, hex('#6a5236'), 0.03); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; D.quad([0, 0.75, 0], [Math.cos(a) * 0.4, 0.62, Math.sin(a) * 0.4], [Math.cos(a + 0.35) * 0.42, 0.6, Math.sin(a + 0.35) * 0.42], [0, 0.76, 0], c); } D.pop(); }
      else { const c = shade(DECID[(rnd() * 4) | 0], inp); D.cyl(0, 0, 0, 0.05, 0.3, 3, hex('#4a3420'), 0); D.cyl(0, 0.22, 0, 0.18, 0.2, 6, shade(c, 0.86), 0.34, false); D.cyl(0, 0.42, 0, 0.34, 0.32, 6, c, 0); }
      D.pop().pop().pop(); trees++;
    }
    // ---- the towns: a cluster of buildings each (separate meshes so an occupied town can be shaded)
    const townMesh = [];
    const ROOF = W.T.id === 'eastern' ? [hex('#8a3b2a'), hex('#6e4a36'), hex('#4f5a5e'), hex('#9a5a3a')] : [hex('#4c5a62'), hex('#7a4a32'), hex('#5a5048'), hex('#8a6a4a')];
    const WALL = [hex('#d9cfb8'), hex('#c8bca2'), hex('#b9ab90'), hex('#e3dccb'), hex('#a8a090')];
    for (const n of W.N) {
      if (n.sea || !townKind(n)) continue;
      const B = Builder(), [cx, cz] = townXZ[n.id], R = townR(W, n), y0 = hAt(cx, cz) - 0.01, kind = townKind(n), stp = 0.055 * (W.T.id === 'pacific' ? 0.85 : 1), n2 = Math.ceil(R / stp);
      for (let gi = -n2; gi <= n2; gi++) for (let gj = -n2; gj <= n2; gj++) {
        const bx = cx + gi * stp + (rnd() - 0.5) * 0.01, bz = cz + gj * stp + (rnd() - 0.5) * 0.01, d = Math.hypot(bx - cx, bz - cz) / R; if (d > 1 || rnd() < 0.15) continue;
        if (gAt(SD, bx, bz) < 0.02) continue;
        const fall = Math.pow(1 - d, 1.2), hgt = 0.018 + (0.03 + 0.05 * kind) * fall * (0.5 + rnd() * 0.7), w = 0.03 + rnd() * 0.016, dp = 0.03 + rnd() * 0.016, wc = WALL[(rnd() * WALL.length) | 0], rc = ROOF[(rnd() * ROOF.length) | 0];
        B.mat = hgt > 0.04 ? 1 : 0; B.box(bx, y0 + hgt / 2, bz, w, hgt, dp, wc, shade(wc, 0.8)); B.mat = 0;
        B.frus(bx, y0 + hgt, bz, w * 1.05, 0.016, dp * 1.05, w * 0.15, dp * 0.95, rc, shade(rc, 1.1));
      }
      // landmarks: a domed church or palace for capitals and victory cities, a tower for the rest
      B.mat = 0;
      if (kind >= 2) {
        const lx = cx + 0.02, lz = cz - 0.02, s = kind === 3 ? 1.3 : 1, w = hex('#efe9dc');
        if (W.T.id === 'eastern' && E.TH.byId.eastern.powers[E.board('eastern').pk[n.owner]].key === 'su') { B.box(lx, y0 + 0.03 * s, lz, 0.07 * s, 0.06 * s, 0.07 * s, hex('#c8574a')); B.cyl(lx, y0 + 0.06 * s, lz, 0.018 * s, 0.05 * s, 6, w); B.ball(lx, y0 + 0.12 * s, lz, 0.026 * s, hex('#d9b14a'), 8, 6); B.cyl(lx, y0 + 0.14 * s, lz, 0.008 * s, 0.03 * s, 4, hex('#d9b14a'), 0); }
        else if (W.T.id === 'pacific' && (n.owner === 'jp' || n.owner === 'cn')) { for (let k = 0; k < 3; k++) { const y = y0 + k * 0.035 * s; B.box(lx, y + 0.012 * s, lz, (0.06 - k * 0.012) * s, 0.025 * s, (0.06 - k * 0.012) * s, hex('#b8423a')); B.frus(lx, y + 0.024 * s, lz, (0.085 - k * 0.015) * s, 0.012 * s, (0.085 - k * 0.015) * s, (0.03 - k * 0.006) * s, (0.03 - k * 0.006) * s, hex('#3e3a36')); } }
        else { B.box(lx, y0 + 0.035 * s, lz, 0.08 * s, 0.07 * s, 0.05 * s, w); B.cyl(lx, y0 + 0.07 * s, lz, 0.02 * s, 0.025 * s, 8, w); B.ball(lx, y0 + 0.1 * s, lz, 0.022 * s, hex('#8fb0a0'), 8, 6, true); }
      }
      townMesh[n.id] = B.data;
    }
    // ---- the board's sides: earth strata cut away, the sea in section, on a dark wooden table with a brass rail
    const edge = pts => {
      const LV = [[-0.25, hex('#6e5a40'), hex('#7a6446')], [-0.55, hex('#7c674a'), hex('#6c5a44')], [-0.9, hex('#5a4c3e'), hex('#4a3f35')]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], ha = hAt(xa, za), hb = hAt(xb, zb);
        if (ha < 0 || hb < 0) D.quad([xa, 0, za], [xb, 0, zb], [xb, Math.min(0, hb), zb], [xa, Math.min(0, ha), za], hex('#2f6f86'), hex('#173a50'));
        let ya = ha, yb = hb;
        if (ha > -0.02 || hb > -0.02) { const ea = ya - 0.04, eb = yb - 0.04; D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], hex('#6f7d45'), hex('#5d6a3a')); ya = ea; yb = eb; }
        for (const [L, c0, c1] of LV) { const ea = Math.min(ya, L), eb = Math.min(yb, L); if (ya > ea + 1e-4 || yb > eb + 1e-4) D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], c0, c1); ya = ea; yb = eb; }
      }
    };
    const along = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.16), o = []; for (let k = 0; k <= n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); return o; };
    edge(along(X0, W.Z1, W.X1, W.Z1)); edge(along(W.X1, W.Z1, W.X1, Z0)); edge(along(W.X1, Z0, X0, Z0)); edge(along(X0, Z0, X0, W.Z1));
    const wood = hex('#3b2a1c'), wood2 = hex('#4d3624'), brass = hex('#c9a24a'), cxm = (X0 + W.X1) / 2, czm = (Z0 + W.Z1) / 2;
    D.box(cxm, -0.9 - 0.12, czm, W.X1 - X0 + 0.5, 0.24, W.Z1 - Z0 + 0.5, wood, wood2);
    D.mat = 2; D.box(cxm, -0.9 - 0.005, czm, W.X1 - X0 + 0.54, 0.03, W.Z1 - Z0 + 0.54, shade(brass, 0.8)); D.mat = 0;
    D.box(cxm, -0.9 - 0.4, czm, W.X1 - X0 + 1.4, 0.3, W.Z1 - Z0 + 1.4, shade(wood, 0.75), shade(wood2, 0.9));
    const ms = Math.round(((root.performance || Date).now() - t0));
    return { T, TV, TI, WV, WI: N2 > 65535 ? new Uint32Array(wi) : new Uint16Array(wi), RV: RVB, deco: D.data, townMesh, STAND, FAC, townXZ, heightAt: (x, z) => Math.max(0, hAt(x, z)), groundAt: hAt, sdAt: (x, z) => T.FM.sd(x, z), ms, trees, STEP };
  }
  // ---------- territory borders: smooth lines traced from the game's raster ----------
  function traceBorders(W) {
    const GW = W.GW, GH = W.GH, rid = W.MP.rid, land = W.MP.land, idAt = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH ? -1 : rid[j * GW + i];
    const typ = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH ? 0 : land[j * GW + i];
    const pairs = new Map();
    const add = (L, R, ax, ay, bx, by, nat) => { const k = L + ',' + R + (nat ? 'n' : ''); let p = pairs.get(k); if (!p) { p = { L, R, nat, edges: new Map() }; pairs.set(k, p); } const a = ay * (GW + 1) + ax; (p.edges.get(a) || p.edges.set(a, []).get(a)).push([bx, by]); };
    const edgeBetween = (c1, c2, i1, j1, i2, j2, ax, ay, bx, by) => {
      let L = c1, R = c2, nat = false;
      if (L < 0 && R < 0) return;
      if (L < 0) { [L, R] = [R, L]; [ax, ay, bx, by] = [bx, by, ax, ay]; nat = typ(i1, j1) === 1; } else if (R < 0) { nat = typ(i2, j2) === 1; }
      else if (L > R) { [L, R] = [R, L]; [ax, ay, bx, by] = [bx, by, ax, ay]; }
      add(L, R, ax, ay, bx, by, nat);
    };
    for (let j = -1; j < GH; j++) for (let i = -1; i < GW; i++) {
      const a = idAt(i, j);
      const r = idAt(i + 1, j); if (a !== r && j >= 0) edgeBetween(a, r, i, j, i + 1, j, i + 1, j, i + 1, j + 1);
      const d = idAt(i, j + 1); if (a !== d && i >= 0) edgeBetween(d, a, i, j + 1, i, j, i, j + 1, i + 1, j + 1);
    }
    const chains = [];
    for (const p of pairs.values()) {
      const Ed = p.edges, key = (x, y) => y * (GW + 1) + x;
      const inc = new Map(); for (const [, list] of Ed) for (const [bx, by] of list) { const k = key(bx, by); inc.set(k, (inc.get(k) || 0) + 1); }
      const take = k => { const l = Ed.get(k); if (!l || !l.length) return null; const e = l.pop(); if (!l.length) Ed.delete(k); return e; };
      const starts = [...Ed.keys()].filter(k => !inc.get(k)).concat([...Ed.keys()]);
      for (const s of starts) {
        while (Ed.has(s)) {
          let k = s; const pts = [[k % (GW + 1), Math.floor(k / (GW + 1))]];
          for (;;) { const e = take(k); if (!e) break; pts.push(e); k = key(e[0], e[1]); if (k === s) break; }
          if (pts.length > 2) chains.push({ L: p.L, R: p.R, nat: p.nat, closed: key(pts[0][0], pts[0][1]) === key(pts[pts.length - 1][0], pts[pts.length - 1][1]), pts });
        }
      }
    }
    for (const c of chains) {
      let p = c.pts.map(q => [W.ux(q[0] * W.MP.C), W.uz(q[1] * W.MP.C)]);
      if (c.closed) p.pop();
      const keep = []; for (let i = 0; i < p.length; i++) if (i === 0 || i === p.length - 1 || i % 3 === 0) keep.push(p[i]);
      p = keep.length > 2 ? chaikin(keep, 3, c.closed) : keep; if (c.closed) p.push(p[0]);
      c.p = p;
    }
    return chains;
  }

  // ---------- unit models (model units: an infantryman is 1 tall; facing +z, feet at y = 0) ----------
  const SKIN = [hex('#e2b48e'), hex('#b98760'), hex('#8a5a3c')];
  const olive = (c, k) => shade(mix(hex(c), hex('#6b6e4c'), (k == null ? 0.45 : k) * 0.75), 1.16);
  function figure(b, x, z, coat, pants, hat, band, sk, ry) {
    b.push(M.T(x, 0, z)).push(M.Ry(ry || 0));
    b.box(-0.08, 0.2, 0, 0.1, 0.4, 0.12, pants); b.box(0.08, 0.2, 0, 0.1, 0.4, 0.12, pants); b.box(-0.08, 0.03, 0.03, 0.11, 0.06, 0.17, hex('#2a2622')); b.box(0.08, 0.03, 0.03, 0.11, 0.06, 0.17, hex('#2a2622'));
    b.frus(0, 0.38, 0, 0.34, 0.36, 0.2, 0.38, 0.22, coat);
    b.box(-0.22, 0.58, 0.04, 0.09, 0.28, 0.1, coat); b.push(M.T(0.2, 0.62, 0.08)).push(M.Rx(-0.9)); b.box(0, -0.06, 0, 0.09, 0.26, 0.1, coat); b.pop().pop();
    b.box(-0.17, 0.66, 0, 0.04, 0.06, 0.2, band);
    b.ball(0, 0.84, 0, 0.1, sk, 6, 4);
    b.ball(0, 0.88, 0, 0.135, hat, 7, 4, true); b.box(0, 0.875, 0, 0.29, 0.02, 0.29, shade(hat, 0.8));
    b.push(M.T(0.13, 0.6, 0.2)).push(M.Rx(-1.1)).push(M.Rz(0.3)); b.box(0, 0, 0, 0.05, 0.62, 0.06, hex('#262626')); b.box(0, -0.15, 0.02, 0.06, 0.2, 0.07, hex('#5a3a22')); b.pop().pop().pop();
    b.box(0, 0.45, -0.13, 0.22, 0.2, 0.08, shade(pants, 0.8));
    b.pop().pop();
  }
  function infantry(c) { const b = Builder(), coat = olive(c, 0.5), pants = shade(coat, 0.8), hat = mix(hex(c), hex('#3d4232'), 0.55), band = mix(hex(c), hex('#ffffff'), 0.25);
    figure(b, -0.3, 0.12, coat, pants, hat, band, SKIN[0], 0.1); figure(b, 0.3, 0.12, coat, pants, hat, band, SKIN[1], -0.1); figure(b, 0, -0.32, coat, pants, hat, band, SKIN[2], 0); return b.data; }
  function wheel(b, x, y, z, r, w) { b.push(M.T(x, y, z)).push(M.Rz(Math.PI / 2)); b.cyl(0, -w / 2, 0, r, w, 8, hex('#1e1f1f'), r, hex('#4a4c4c')); b.pop().pop(); }
  function artillery(c) { const b = Builder(), body = olive(c, 0.55), dk = shade(body, 0.7);
    wheel(b, -0.42, 0.26, 0.05, 0.26, 0.1); wheel(b, 0.42, 0.26, 0.05, 0.26, 0.1);
    b.box(0, 0.3, 0.05, 0.82, 0.08, 0.1, dk); b.box(0, 0.42, 0.24, 0.7, 0.4, 0.05, body); // the shield
    b.push(M.T(0, 0.44, 0.1)).push(M.Rx(-Math.PI / 2 + 0.25)); b.cyl(0, 0, 0, 0.07, 1.05, 7, dk, 0.055); b.pop().pop();
    b.push(M.T(0, 0.28, -0.2)).push(M.Rx(0.18)); b.box(-0.16, 0, -0.3, 0.06, 0.06, 0.8, dk); b.box(0.16, 0, -0.3, 0.06, 0.06, 0.8, dk); b.pop().pop();
    b.box(0, 0.44, 0.27, 0.7, 0.06, 0.06, hex(c));
    return b.data; }
  function tank(c) { const b = Builder(), body = olive(c, 0.4), dk = shade(body, 0.7), tr = hex('#2a2a26');
    for (const s of [-1, 1]) { b.box(s * 0.42, 0.16, 0, 0.22, 0.3, 1.45, tr); for (let k = -2; k <= 2; k++) wheel(b, s * 0.42, 0.14, k * 0.28, 0.12, 0.24); }
    b.frus(0, 0.12, 0, 0.7, 0.3, 1.4, 0.66, 1.2, body, shade(body, 1.08), -0.02);
    b.box(0, 0.32, 0, 1.08, 0.05, 1.42, dk);
    b.frus(0, 0.42, -0.08, 0.62, 0.24, 0.62, 0.48, 0.48, body, shade(body, 1.12));
    b.push(M.T(0, 0.55, 0.2)).push(M.Rx(-Math.PI / 2)); b.cyl(0, 0, 0, 0.055, 0.85, 6, dk, 0.05); b.pop().pop();
    b.box(0, 0.43, -0.08, 0.64, 0.05, 0.64, hex(c)); b.cyl(0.12, 0.66, -0.16, 0.08, 0.06, 7, dk);
    return b.data; }
  function aaGun(c) { const b = Builder(), body = olive(c, 0.55), dk = shade(body, 0.68);
    b.cyl(0, 0, 0, 0.5, 0.12, 10, dk, 0.46); for (let k = 0; k < 4; k++) { b.push(M.Ry(k * TAU / 4 + 0.4)); b.box(0, 0.05, 0.62, 0.1, 0.06, 0.5, dk); b.pop(); }
    b.cyl(0, 0.12, 0, 0.18, 0.25, 8, body); b.box(0, 0.3, 0, 0.36, 0.22, 0.3, body);
    for (const s of [-0.08, 0.08]) { b.push(M.T(s, 0.36, 0.05)).push(M.Rx(-0.75)); b.cyl(0, 0, 0, 0.035, 1.0, 5, dk, 0.03); b.pop().pop(); }
    b.box(0, 0.3, -0.16, 0.38, 0.06, 0.04, hex(c));
    return b.data; }
  function fighter(c) { const b = Builder(), body = mix(hex(c), hex('#77806c'), 0.35), dk = shade(body, 0.72), stripe = hex(c);
    b.push(M.Rx(-Math.PI / 2)); b.cyl(0, -0.75, 0, 0.07, 0.4, 7, body, 0.12); b.cyl(0, -0.35, 0, 0.12, 0.75, 7, body, 0.13); b.cyl(0, 0.4, 0, 0.13, 0.12, 7, dk, 0.1); b.pop();
    b.quad([-0.95, 0.0, 0.18], [0.95, 0.0, 0.18], [0.8, 0.0, -0.12], [-0.8, 0.0, -0.12], body); b.quad([-0.95, -0.025, 0.18], [-0.8, -0.025, -0.12], [0.8, -0.025, -0.12], [0.95, -0.025, 0.18], dk);
    b.box(0, -0.012, 0.03, 1.9, 0.025, 0.02, dk);
    b.quad([-0.35, 0.02, -0.62], [0.35, 0.02, -0.62], [0.3, 0.02, -0.78], [-0.3, 0.02, -0.78], body); b.quad([0, 0.02, -0.58], [0, 0.3, -0.75], [0, 0.3, -0.8], [0, 0.02, -0.8], dk);
    b.box(0, 0.12, 0.08, 0.16, 0.1, 0.32, hex('#20303c'), hex('#5a7a8c'));
    for (const s of [-1, 1]) b.box(s * 0.62, 0.006, 0.02, 0.22, 0.012, 0.2, stripe);
    b.mat = 0; b.cyl(0, 0, 0.53, 0.05, 0.02, 6, hex('#2a2a2a'));
    return b.data; }
  function prop() { const b = Builder(); b.mat = 2; for (let k = 0; k < 16; k++) { const a0 = k / 16 * TAU, a1 = (k + 1) / 16 * TAU; b.tri([0, 0, 0], [Math.cos(a0) * 0.34, Math.sin(a0) * 0.34, 0], [Math.cos(a1) * 0.34, Math.sin(a1) * 0.34, 0], [0.75, 0.75, 0.72], [0.4, 0.4, 0.4], [0.4, 0.4, 0.4]); } return b.data; }
  function bomber(c) { const b = Builder(), body = mix(hex(c), hex('#828a80'), 0.45), dk = shade(body, 0.72), stripe = hex(c);
    b.push(M.Rx(-Math.PI / 2)); b.cyl(0, -1.0, 0, 0.08, 0.5, 8, body, 0.15); b.cyl(0, -0.5, 0, 0.15, 1.2, 8, body, 0.15); b.cyl(0, 0.7, 0, 0.15, 0.25, 8, body, 0.06); b.pop();
    b.quad([-1.55, 0.02, 0.22], [1.55, 0.02, 0.22], [1.35, 0.02, -0.12], [-1.35, 0.02, -0.12], body); b.quad([-1.55, -0.02, 0.22], [-1.35, -0.02, -0.12], [1.35, -0.02, -0.12], [1.55, -0.02, 0.22], dk);
    b.box(0, 0.0, 0.05, 3.1, 0.04, 0.03, dk);
    for (const s of [-0.95, -0.45, 0.45, 0.95]) { b.push(M.T(s, -0.02, 0.25)).push(M.Rx(-Math.PI / 2)); b.cyl(0, -0.25, 0, 0.065, 0.45, 6, dk, 0.05); b.pop().pop(); }
    b.quad([-0.55, 0.03, -0.92], [0.55, 0.03, -0.92], [0.45, 0.03, -1.1], [-0.45, 0.03, -1.1], body); b.quad([0, 0.03, -0.85], [0, 0.42, -1.05], [0, 0.42, -1.12], [0, 0.03, -1.12], dk);
    b.box(0, 0.14, 0.62, 0.18, 0.08, 0.2, hex('#20303c'), hex('#5a7a8c'));
    for (const s of [-1, 1]) b.box(s * 1.05, 0.03, 0.05, 0.3, 0.012, 0.25, stripe);
    return b.data; }
  // ships: hulls in a battleship grey cast in the power's colour (like the plastic pieces), a stripe along the deck edge
  const shipGrey = c => shade(mix(hex('#6d767f'), hex(c), 0.42), 0.92);
  const hullPts = (L, W2) => [[0, L], [W2 * 0.7, L * 0.62], [W2, L * 0.15], [W2 * 0.95, -L * 0.8], [W2 * 0.6, -L], [-W2 * 0.6, -L], [-W2 * 0.95, -L * 0.8], [-W2, L * 0.15], [-W2 * 0.7, L * 0.62]];
  function turret(b, z, y, s, col, dir) { b.cyl(0, y, z, 0.09 * s, 0.07 * s, 8, col); b.push(M.T(0, y + 0.04 * s, z + 0.05 * s * dir)).push(M.Rx(dir * -Math.PI / 2)); for (const x of [-0.03, 0.03]) b.cyl(x * s, 0, 0, 0.014 * s, 0.22 * s, 4, shade(col, 0.7), 0.012 * s); b.pop().pop(); }
  function ship(c, k) {
    const b = Builder(), hull = shipGrey(c), dk = shade(hull, 0.7), sup = shade(hull, 1.22), stripe = hex(c);
    const spec = { sub: [0.95, 0.12], dd: [0.9, 0.15], cru: [1.15, 0.19], cv: [1.4, 0.26], bb: [1.45, 0.25], tpt: [1.0, 0.22] }[k];
    const L = spec[0], W2 = spec[1];
    if (k === 'sub') { b.push(M.Rx(-Math.PI / 2)); b.cyl(0, -L, 0, 0.04, 0.3, 8, dk, 0.12); b.cyl(0, -L + 0.3, 0, 0.12, L * 2 - 0.55, 8, dk, 0.12); b.cyl(0, L - 0.25, 0, 0.12, 0.25, 8, dk, 0.02); b.pop(); b.box(0, 0.14, 0.12, 0.08, 0.16, 0.28, shade(dk, 1.15)); b.box(0, 0.06, 0, 0.26, 0.03, 0.1, stripe); b.cyl(0, 0.22, 0.16, 0.01, 0.1, 4, dk); return b.data; }
    b.hull(hullPts(L, W2), -0.12, 0.07, 0.75, hull, k === 'cv' ? hex('#5b5650') : shade(hull, 1.1));
    for (const s of [-1, 1]) b.quad([s * W2 * 0.98, 0.055, L * 0.1], [s * W2 * 0.94, 0.055, -L * 0.8], [s * W2 * 0.95, 0.075, -L * 0.8], [s * W2 * 0.99, 0.075, L * 0.1], stripe);
    if (k === 'dd') { b.box(0, 0.13, 0.15, 0.14, 0.12, 0.3, sup); b.cyl(0, 0.15, -0.15, 0.04, 0.16, 6, dk); turret(b, 0.5, 0.07, 0.8, sup, 1); turret(b, -0.55, 0.07, 0.8, sup, -1); }
    else if (k === 'cru') { b.box(0, 0.15, 0.1, 0.2, 0.16, 0.45, sup); b.box(0, 0.27, 0.18, 0.12, 0.12, 0.18, sup); b.cyl(0, 0.2, -0.22, 0.05, 0.18, 6, dk); turret(b, 0.6, 0.07, 1.1, sup, 1); turret(b, 0.38, 0.11, 1.0, sup, 1); turret(b, -0.65, 0.07, 1.1, sup, -1); }
    else if (k === 'bb') { b.box(0, 0.16, 0.05, 0.26, 0.2, 0.6, sup); b.frus(0, 0.26, 0.14, 0.18, 0.22, 0.22, 0.1, 0.12, sup); b.cyl(0, 0.26, -0.22, 0.07, 0.22, 7, dk); turret(b, 0.85, 0.07, 1.5, sup, 1); turret(b, 0.55, 0.13, 1.4, sup, 1); turret(b, -0.62, 0.13, 1.4, sup, -1); turret(b, -0.95, 0.07, 1.5, sup, -1); }
    else if (k === 'cv') { b.box(0, 0.09, 0, W2 * 2.3, 0.04, L * 1.85, hex('#55514a'), hex('#6a6358')); b.box(0, 0.115, 0, 0.012, 0.004, L * 1.6, hex('#e8e2d0')); b.box(W2 + 0.03, 0.2, -0.15, 0.1, 0.22, 0.3, sup); b.cyl(W2 + 0.03, 0.31, -0.2, 0.04, 0.1, 6, dk); b.box(-W2 * 0.4, 0.112, L * 0.55, W2, 0.006, 0.05, stripe); }
    else if (k === 'tpt') { b.box(0, 0.12, -0.55, 0.3, 0.14, 0.3, sup); b.cyl(0, 0.19, -0.6, 0.045, 0.16, 6, dk); for (const z of [0.15, 0.55]) { b.box(0, 0.08, z, 0.32, 0.02, 0.28, hex('#4a4038')); b.cyl(0.1, 0.07, z - 0.18, 0.012, 0.3, 4, dk); } }
    return b.data;
  }
  function factoryModel(c) { const b = Builder(), brick = hex('#8a5a44'), dk = hex('#4a3a32'), roof = hex('#5a5e62');
    b.box(0, 0.12, 0, 0.9, 0.24, 0.55, brick); for (let k = 0; k < 4; k++) { const x = -0.34 + k * 0.226; b.quad([x - 0.11, 0.24, 0.28], [x + 0.11, 0.24, 0.28], [x + 0.11, 0.38, 0.28], [x - 0.11, 0.24, 0.28], roof); b.quad([x + 0.11, 0.24, -0.28], [x - 0.11, 0.24, -0.28], [x - 0.11, 0.24, -0.28], [x + 0.11, 0.38, -0.28], roof); b.quad([x - 0.11, 0.24, 0.28], [x + 0.11, 0.38, 0.28], [x + 0.11, 0.38, -0.28], [x - 0.11, 0.24, -0.28], shade(roof, 1.15)); b.quad([x + 0.11, 0.38, 0.28], [x + 0.11, 0.24, 0.28], [x + 0.11, 0.24, -0.28], [x + 0.11, 0.38, -0.28], hex('#9fb0b8')); }
    b.cyl(0.32, 0, -0.18, 0.07, 0.75, 7, dk, 0.055); b.cyl(0.12, 0, -0.18, 0.06, 0.62, 7, dk, 0.05); b.box(0, 0.2, 0.28, 0.92, 0.04, 0.012, hex(c));
    return b.data; }
  // a miniature's stand: a bevelled rim in the power's colour round a field-grey top, so the models stand out from it
  function baseModel(c, r) { const b = Builder(), cc = hex(c); b.cyl(0, 0, 0, r, 0.1, 28, shade(cc, 0.85), r * 0.95, shade(cc, 1.12)); b.cyl(0, 0.1, 0, r * 0.84, 0.014, 28, mix(cc, hex('#5d5a48'), 0.72), r * 0.84, mix(cc, hex('#77735c'), 0.7)); return b.data; }
  function flagModel(c, w, h, emblem, star) {
    const b = Builder(), L = (x0, y0, x1, y1, col, z) => b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col), cc = hex(c), wt = hex('#f4f0e6');
    L(0, 0, w, h, cc, 0);
    for (const z of [0.003, -0.003]) {
      if (emblem === 'cross') { L(w * 0.3, h * 0.42, w * 0.7, h * 0.58, wt, z); L(w * 0.42, h * 0.2, w * 0.58, h * 0.8, wt, z); }
      else if (emblem === 'star' || emblem === 'roundel') { for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, cx = w * 0.4, cy = h / 2, r = h * (emblem === 'star' ? (k % 2 ? 0.14 : 0.3) : 0.3), r1 = h * (emblem === 'star' ? ((k + 1) % 2 ? 0.14 : 0.3) : 0.3); b.tri([cx, cy, z], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z], [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, z], emblem === 'star' ? hex('#ffd34a') : wt); } }
      else { for (let k = 0; k < 12; k++) { const a0 = k / 12 * TAU, a1 = (k + 1) / 12 * TAU, cx = w * 0.45, cy = h / 2, r = h * 0.26; b.tri([cx, cy, z], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z], [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z], wt); } }
      if (star) { for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU - Math.PI / 2, a1 = (k + 1) / 10 * TAU - Math.PI / 2, cx = w * 0.84, cy = h * 0.78, r = h * (k % 2 ? 0.07 : 0.16), r1 = h * ((k + 1) % 2 ? 0.07 : 0.16); b.tri([cx, cy, z * 2], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z * 2], [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, z * 2], hex('#ffd34a')); } }
    }
    return b.data; }
  function poleModel(hgt) { const b = Builder(); b.cyl(0, 0, 0, 0.006, hgt, 5, hex('#c8ccd0')); b.ball(0, hgt + 0.008, 0, 0.011, hex('#e8c95a'), 5, 3); return b.data; }
  function ringModel(r0, r1, dash, n) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function discModel() { const b = Builder(), n = 20; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1], [0, 0, 0], [0, 0, 0]); } return b.data; }
  function craftModel(c) { const b = Builder(), hull = hex('#66707a'), dk = hex('#454d55'); b.frus(0, -0.2, 0, 1.3, 0.3, 2.0, 1.5, 2.2, dk, hull); b.box(-0.72, 0.25, -0.1, 0.06, 0.3, 2.0, hull); b.box(0.72, 0.25, -0.1, 0.06, 0.3, 2.0, hull); b.box(0, 0.25, 1.05, 1.5, 0.3, 0.08, dk); b.box(0, 0.42, -1.0, 0.6, 0.3, 0.3, shade(hull, 1.1)); b.box(0, 0.42, 0, 1.52, 0.05, 1.6, hex(c)); return b.data; }
  const unitData = (k, c) => k === 'inf' ? infantry(c) : k === 'art' ? artillery(c) : k === 'tank' ? tank(c) : k === 'aa' ? aaGun(c) : k === 'ftr' ? fighter(c) : k === 'bmb' ? bomber(c) : k === 'fac' ? factoryModel(c) : ship(c, k);
  // how big each model is drawn (relative to an infantry squad), and how far apart they stand
  const KSC = { inf: 1, art: 1, tank: 0.95, aa: 0.95, ftr: 1.05, bmb: 1.0, sub: 1.25, dd: 1.3, cru: 1.35, cv: 1.45, bb: 1.5, tpt: 1.3 };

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
    vec3 lit(vec3 c, vec3 n, float ao){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.27, 0.26, 0.26), vec3(0.52, 0.56, 0.60), hemi) * ao;
      return c * (amb + vec3(1.0, 0.93, 0.80) * 0.9 * d * mix(0.7, 1.0, ao)); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.5);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.1); return col * vec3(1.02, 1.0, 0.97); }`;
  const OVER = `uniform sampler2D uId; uniform sampler2D uPal; uniform sampler2D uOwn; uniform vec4 uMap;
    vec3 overlay(vec3 col, vec3 w, float ownK){
      vec2 uv = vec2((w.x - uMap.x) * uMap.z, (w.z - uMap.y) * uMap.w);
      vec4 own = texture2D(uOwn, uv);
      col = mix(col, own.rgb, clamp(own.a, 0.0, 0.8) * ownK);
      float id = floor(texture2D(uId, uv).r * 255.0 + 0.5) - 1.0;
      if (id >= 0.0) { vec4 hf = texture2D(uPal, vec2((id + 0.5) / 128.0, 0.375)); col = mix(col, hf.rgb, hf.a); }
      return col; }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uFlag;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ vec3 p = aP; if (uFlag > 0.0) { float x = p.x; p.z += (sin(x * 70.0 - uTime * 7.0 + uFlag * 1.7) * 0.6 + sin(x * 130.0 - uTime * 10.0 + uFlag) * 0.25) * x * 0.3; p.y -= x * x * 0.4; }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = aT; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      if (vT > 1.5) { gl_FragColor = vec4(vC * (1.0 + uGlow) * uTint.rgb, uTint.a); return; } float boost = vT > 1.5 ? 0.0 : uGlow;
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC;
      if (vT > 0.5 && abs(n.y) < 0.5) { float hc = abs(n.x) > 0.5 ? vW.z : vW.x; vec2 g = vec2(hc * 160.0, vW.y * 200.0); vec2 f = fract(g), cl = floor(g);
        float win = step(0.35, f.x) * step(0.4, f.y); c = mix(c, c * 0.5 + vec3(0.05, 0.06, 0.08), win * 0.6); c += vec3(1.0, 0.82, 0.5) * win * step(0.9, hash(cl)) * 0.4; }
      vec3 col = lit(c, n, 1.0);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.85, 0.85, 0.8) * rim * 0.12; col = col * (1.0 + boost) + vec3(1.0, 0.95, 0.82) * rim * boost * 1.4;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec4 aM; uniform mat4 uVP; uniform float uTime;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ vec3 p = aP;
      if (aM.x < -0.5) { float amp = 0.008 * smoothstep(0.02, 0.3, aC.x) * aC.y; p.y += (sin(p.x * 1.9 + uTime * 1.3) * 0.5 + cos(p.z * 2.3 + uTime * 1.1) * 0.5) * amp; }
      vW = p; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_T = PREC + COMMON + OVER + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM; uniform float uDetail;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.9 + 0.12 * vnoise(p * 7.0) + 0.06 * vnoise(p * 29.0);
      float rough = smoothstep(0.1, 0.35, 1.0 - n.y) * 0.5 + clamp(-vM.w, 0.0, 1.0);
      if (rough > 0.01) { float e = 0.04, b0 = vnoise(p * 9.0), bx = vnoise((p + vec2(e, 0.0)) * 9.0), bz = vnoise((p + vec2(0.0, e)) * 9.0);
        float b1 = vnoise(p * 23.0 + 5.0), bx1 = vnoise((p + vec2(e * 0.4, 0.0)) * 23.0 + 5.0), bz1 = vnoise((p + vec2(0.0, e * 0.4)) * 23.0 + 5.0);
        n = normalize(n + vec3((b0 - bx) * 6.0 + (b1 - bx1) * 3.0, 0.0, (b0 - bz) * 6.0 + (b1 - bz1) * 3.0) * min(1.0, rough) * 0.35); c *= 1.0 - min(1.0, rough) * 0.1 * b1; }
      if (vM.x > 0.02) {
        vec2 q = p * 13.0 + vec2(vnoise(p * 3.0) * 0.6, 0.0); vec2 cell = floor(q), f = fract(q); float h = hash(cell);
        vec3 fc = h < 0.3 ? vec3(0.76, 0.70, 0.42) : h < 0.55 ? vec3(0.52, 0.64, 0.33) : h < 0.7 ? vec3(0.62, 0.52, 0.34) : h < 0.85 ? vec3(0.64, 0.70, 0.40) : vec3(0.46, 0.58, 0.30);
        fc = mix(c, fc, 0.28 + 0.3 * uDetail); fc *= 0.94 + 0.06 * sin((h > 0.5 ? f.x : f.y) * 60.0);
        float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); fc = mix(fc, c * 0.85, (1.0 - smoothstep(0.02, 0.06, e)) * uDetail * 0.6);
        c = mix(c, fc, smoothstep(0.05, 0.5, vM.x) * step(0.18, hash(cell + 7.0)) * 0.8);
      }
      vec3 col = lit(c, n, vM.y);
      col = overlay(col, vW, 1.0);
      float y = vW.y + 0.008 * sin(uTime * 1.6 + p.x * 3.0 + p.y * 2.0);
      float surf = (1.0 - smoothstep(0.0, 0.012, abs(y - 0.003))) * vM.z; col = mix(col, vec3(0.96, 0.97, 0.95), surf * 0.7);
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  const FS_W = PREC + COMMON + OVER + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ float t = uTime; vec2 p = vW.xz; float depth = vC.x, sea = vC.y;
      float nx = (vnoise(p * 7.0 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 9.0 + vec2(-t * 0.2, t * 0.3) + 7.0)) * 0.07 + sin(p.x * 5.2 + p.y * 1.7 + t * 1.4) * 0.02 * sea;
      float nz = (vnoise(p * 8.0 + vec2(-t * 0.3, t * 0.15) + 3.0) - vnoise(p * 6.5 + vec2(t * 0.2, -t * 0.3) + 11.0)) * 0.07 + cos(p.y * 5.6 - t * 1.2) * 0.02 * sea;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec3 deep = vec3(0.04, 0.14, 0.24), mid = vec3(0.09, 0.30, 0.42), shallow = vec3(0.22, 0.56, 0.60);
      vec3 c = mix(shallow, mid, smoothstep(0.0, 0.22, depth)); c = mix(c, deep, smoothstep(0.22, 1.0, depth));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.62 + 0.42 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 260.0) * 0.3;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.5)), v), 0.0), 5.0); col = mix(col, vec3(0.62, 0.72, 0.80), fr * 0.3);
      float shore = 1.0 - smoothstep(0.0, 0.06, depth); float river = 1.0 - step(0.2, sea);
      float bands = smoothstep(0.65, 1.0, sin(depth * 70.0 - t * 2.0 + vnoise(p * 4.0) * 3.0)) * shore * step(0.5, sea);
      col = mix(col, vec3(0.94, 0.95, 0.92), bands * 0.45);
      float a = mix(0.62, 0.95, smoothstep(0.0, 0.22, depth)); a = mix(a, 0.92, river);
      col = mix(col, vec3(0.24, 0.47, 0.55) * (0.75 + 0.35 * d) + vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 60.0) * 0.4, river * 0.85);
      col = overlay(col, vW, 0.0);
      gl_FragColor = vec4(grade(col, vW), a); }`;
  const VS_R = `attribute vec3 aP; attribute vec2 aS; attribute vec2 aE; attribute vec4 aC; uniform mat4 uVP; uniform float uPx; uniform float uW; uniform float uOff;
    varying vec2 vE; varying vec4 vC;
    void main(){ vec3 p = aP; p.xz += aS * (uOff + aE.y * uW) * uPx; vE = aE; vC = aC; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_R = PREC + `varying vec2 vE; varying vec4 vC; uniform vec4 uTint; uniform float uDash; uniform float uSoft; uniform float uTime;
    void main(){ float e = abs(vE.y); float a = uSoft > 0.0 ? pow(1.0 - e, 1.6) : 1.0 - smoothstep(0.55, 1.0, e);
      if (uDash > 0.0) a *= step(0.45, fract(vE.x * uDash - uTime * 0.8));
      vec4 c = vC * uTint; gl_FragColor = vec4(c.rgb, c.a * a); }`;

  // ======================= the renderer =======================
  function Renderer(canvas, thId, hooks) {
    hooks = hooks || {};
    const stage = canvas.parentElement;
    const gl = (!root.IF_FORCE_2D && (canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true, stencil: true }))) || null;
    if (!gl) return Flat(canvas, thId, hooks);
    const W = World(thId), N = W.N, NL = W.NL, P = W.T.powers, COL = pw => P[pw].hex;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none'; canvas.style.display = 'block';
    const ctx = ov.getContext('2d');
    const U32 = !!gl.getExtension('OES_element_index_uint');
    const small = Math.min(screen.width, screen.height) < 700;
    function program(vs, fs, names) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = {}; for (const a of names) A[a] = gl.getAttribLocation(p, a);
      const U = {}; for (const k of ['uVP', 'uM', 'uTime', 'uFlag', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uGlow', 'uFogN', 'uFogF', 'uDetail', 'uId', 'uPal', 'uOwn', 'uMap', 'uPx', 'uW', 'uOff', 'uDash', 'uSoft']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O, ['aP', 'aN', 'aC', 'aT']), PT = program(VS_T, FS_T, ['aP', 'aN', 'aC', 'aM']), PW = program(VS_T, FS_W, ['aP', 'aN', 'aC', 'aM']), PR = program(VS_R, FS_R, ['aP', 'aS', 'aE', 'aC']);
    let curP = null;
    const use = Pp => { if (curP === Pp) return; for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.useProgram(Pp.p); for (const k in Pp.A) if (Pp.A[k] >= 0) gl.enableVertexAttribArray(Pp.A[k]); curP = Pp; frameUniforms(Pp); };
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 10 });
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36);
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uFlag, opt.flag || 0); gl.uniform1f(U.uGlow, opt.glow || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawGrid(Pp, vb, ib, n, arrays) {
      use(Pp); const A = Pp.A; gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, 52, 36);
      bindMaps(Pp);
      if (arrays) gl.drawArrays(gl.TRIANGLES, 0, n); else { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib.b); gl.drawElements(gl.TRIANGLES, n, ib.t, 0); }
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.55, 0.72, -0.42]);
    const SC = buildScene(W, small, U32);
    const idx = arr => ({ b: buf(arr, gl.ELEMENT_ARRAY_BUFFER), t: arr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT });
    const scene = { tv: buf(SC.TV), ti: idx(SC.TI), tn: SC.TI.length, wv: buf(SC.WV), wi: idx(SC.WI), wn: SC.WI.length, rv: buf(new Float32Array(SC.RV.length ? SC.RV : [0])), rn: SC.RV.length / 13, deco: mesh(SC.deco), town: SC.townMesh.map(d => d ? mesh(d) : null) };
    const hAt = SC.heightAt, gAt = SC.groundAt; let TOPH = 1.6; for (const v of SC.T.H) if (v + 0.2 > TOPH) TOPH = v + 0.2;
    // the game's raster as textures: territory ids (for highlights) and the owner tint (rebuilt when land changes hands)
    const tex = (w, h, data, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const GW = W.GW, GH = W.GH, RID = W.MP.rid;
    const idData = new Uint8Array(GW * GH * 4); for (let c = 0; c < GW * GH; c++) idData[c * 4] = RID[c] + 1;
    const T_ID = tex(GW, GH, idData, gl.NEAREST);
    const palData = new Uint8Array(128 * 4 * 4), T_PAL = tex(128, 4, palData, gl.NEAREST);
    const ownData = new Uint8Array(GW * GH * 4), T_OWN = tex(GW, GH, ownData, gl.LINEAR);
    const MAPU = [W.X0, W.Z0, 1 / (GW * W.CELL), 1 / (GH * W.CELL)];
    function bindMaps(Pp) { if (!Pp.U.uId) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_ID); gl.uniform1i(Pp.U.uId, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.uniform1i(Pp.U.uPal, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.uniform1i(Pp.U.uOwn, 2); gl.activeTexture(gl.TEXTURE0); gl.uniform4fv(Pp.U.uMap, MAPU); }
    const RGB = P.map(p => hex(p.hex).map(v => Math.round(v * 255)));
    let ownKey = '';
    function buildOwn() {
      ownKey = vis.map(v => v.o).join(',');
      const raw = new Uint8Array(GW * GH * 4);
      for (let c = 0; c < GW * GH; c++) { const r = RID[c]; if (r < 0 || N[r].sea) continue; const o = vis[r].o, col = RGB[o]; raw[c * 4] = col[0]; raw[c * 4 + 1] = col[1]; raw[c * 4 + 2] = col[2]; raw[c * 4 + 3] = 70; }
      ownData.set(raw);
      // spread each territory's tint into the water cells round it (the water itself is never tinted), so land that the
      // smooth coast draws past the raster's shore is still in its owner's colour
      const L = W.MP.land, wetC = c => L[c] === 0 || L[c] === 2;
      for (let pass = 0; pass < 2; pass++) { const src = pass ? ownData.slice() : raw; for (let c = 0; c < GW * GH; c++) if (RID[c] < 0 || N[RID[c]].sea) { if (src[c * 4 + 3] && pass) continue; for (const e of [c - 1, c + 1, c - GW, c + GW]) { if (e < 0 || e >= GW * GH || !src[e * 4 + 3]) continue; ownData[c * 4] = src[e * 4]; ownData[c * 4 + 1] = src[e * 4 + 1]; ownData[c * 4 + 2] = src[e * 4 + 2]; if (wetC(c)) ownData[c * 4 + 3] = src[e * 4 + 3]; break; } } }
      gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, ownData);
      buildFront();
    }
    // ---- borders
    const CH = traceBorders(W);
    const ribbonBuf = (list, out) => {
      for (const c of list) {
        const p = c.p, n = p.length; if (n < 2) continue; const sides = [];
        let s = 0; const S2 = [0]; for (let i = 1; i < n; i++) { s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); S2.push(s); }
        for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; sides.push([-dz / l, dx / l]); }
        const Y = p.map(q => Math.max(0, gAt(q[0], q[1])) + 0.008);
        c.start = out.length / 11;
        const V = (i, e) => out.push(p[i][0], Y[i], p[i][1], sides[i][0], sides[i][1], S2[i], e, c.col[0], c.col[1], c.col[2], c.col[3]);
        for (let i = 0; i < n - 1; i++) { V(i, -1); V(i, 1); V(i + 1, 1); V(i, -1); V(i + 1, 1); V(i + 1, -1); }
        c.count = out.length / 11 - c.start;
      }
      return out;
    };
    for (const c of CH) {
      const L = c.L, R = c.R, sl = L >= 0 && N[L].sea, sr = R >= 0 && N[R].sea;
      if (R >= 0 && !sl && !sr) c.kind = 'land';
      else if (R >= 0 && sl && sr) c.kind = 'sea';
      else if (R < 0 && c.nat && !sl) c.kind = 'nation';
      else c.kind = 'coast';
      c.col = c.kind === 'land' ? [0.12, 0.1, 0.08, 0.55] : c.kind === 'sea' ? [0.85, 0.92, 1, 0.3] : c.kind === 'nation' ? [0.98, 0.96, 0.9, 0.5] : [1, 1, 1, 0];
    }
    const allCh = []; ribbonBuf(CH, allCh);
    const RB = { b: buf(new Float32Array(allCh)), n: allCh.length / 11 };
    const byTer = N.map(() => []); for (const c of CH) { if (c.L >= 0) byTer[c.L].push(c); if (c.R >= 0) byTer[c.R].push(c); }
    const frontBuf = gl.createBuffer(); let frontN = 0;
    function buildFront() {
      const list = [];
      for (const c of CH) { if (c.kind !== 'land') continue; const a = vis[c.L].o, b = vis[c.R].o; if (a === b || P[a].team === P[b].team) continue; list.push({ p: c.p, col: hex(COL(a)).concat(1), side: 1 }, { p: c.p, col: hex(COL(b)).concat(1), side: -1 }); }
      const out = []; for (const it of list) { const s0 = out.length; ribbonBuf([it], out); for (let k = s0; k < out.length; k += 11) out[k + 6] = out[k + 6] * 0.5 + 0.5 * it.side; }
      gl.bindBuffer(gl.ARRAY_BUFFER, frontBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.length ? out : [0]), gl.DYNAMIC_DRAW); frontN = out.length / 11;
    }
    function drawRibbon(b, first, count, w, off, tint, dash, soft) {
      use(PR); const A = PR.A, U = PR.U; gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aS, 2, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(A.aE, 2, gl.FLOAT, false, 44, 20); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 44, 28);
      gl.uniform1f(U.uW, w); gl.uniform1f(U.uOff, off || 0); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uDash, dash || 0); gl.uniform1f(U.uSoft, soft ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, first, count);
    }
    root.__ifBuild = { ms: SC.ms, trees: SC.trees, chains: CH.length, verts: SC.TV.length / 13, step: SC.STEP };

    // ---------- camera ----------
    let drawReady = false, vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 30, 30], uPx = 0.01; const fovy = 0.62;
    const cam = { yaw: 0, pitch: 0.98, dist: 40, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.98, dist: 40, tx: 0, tz: 0 }, fitDist: 40, maxD: 70, minD: 2, user: 0, shake: 0, home: true };
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.15, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, Math.max(0.05, dist * 0.03), dist * 4 + 40), M.look(e, c, [0, 1, 0])) }; };
    const FIT_PTS = [[W.X0 + 0.3, 0, W.Z0 + 0.3], [W.X1 - 0.3, 0, W.Z0 + 0.3], [W.X1 - 0.3, 0, W.Z1 - 0.3], [W.X0 + 0.3, 0, W.Z1 - 0.3]];
    const portrait = () => vw / vh < 0.85;
    const defaultPitch = () => portrait() ? 1.18 : 0.92;
    function fitFor(yaw, pitch) {
      let tx = 0, tz = 0.3, dist = 40; const mx = portrait() ? -0.06 : 0.02, myTop = 0.06, myBot = 0.04;
      for (let it = 0; it < 3; it++) {
        let lo = 2, hi = 300; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of FIT_PTS) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) { ok = false; break; } } if (ok) hi = d; else lo = d; }
        dist = hi; const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of FIT_PTS) { const v = M.ap4(V, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const ty2 = Math.tan(fovy / 2), ox = ((x0 + x1) / 2) * dist * ty2 * vw / vh, oy = ((y0 + y1) / 2 - (myBot - myTop)) * dist * ty2 / Math.sin(pitch) * 0.8;
        tx += Math.cos(yaw) * ox - Math.sin(yaw) * oy; tz += -Math.sin(yaw) * ox - Math.cos(yaw) * oy;
      }
      return { yaw, pitch, dist, tx, tz };
    }
    // how much of the screen the board covers in a view (the area of its projected outline, 1 = the whole screen)
    function fillOf(f) { const { VP: V } = viewMat(f.yaw, f.pitch, f.dist, f.tx, f.tz), q = FIT_PTS.map(p => { const v = M.ap4(V, p); return [v[0] / v[3], v[1] / v[3]]; }); let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p[0] * n[1] - n[0] * p[1]; } return Math.abs(a) / 8; }
    function fit(instant) {
      // a tall screen turns a wide board on its side (north to the left), which makes it much bigger on a phone
      const P0 = defaultPitch(); let best = fitFor(0, P0);
      if (portrait() || vw / vh < 1.25) { const f = fitFor(-Math.PI / 2, P0); if (f.dist < best.dist * 0.85) best = f; }
      // a board that leaves an empty band (a square-ish phone stage above the orders dock): look down a little more
      // steeply, which makes the board taller on screen, until it fills the stage (never flatter than straight down)
      { let bf = fillOf(best); if (bf < 0.8) for (const dp of [0.08, 0.16, 0.24, 0.32]) { const p2 = Math.min(1.36, P0 + dp); if (p2 <= best.pitch) continue; const f = fitFor(best.yaw, p2), ff = fillOf(f); if (ff > bf + 0.025) { best = f; bf = ff; } } }
      // a board much wider than the screen leaves dark bands above and below it (a phone with the orders dock open):
      // come in closer, trimming a little off the far east and west edges, until it fills more of the height
      { const { VP: V } = viewMat(best.yaw, best.pitch, best.dist, best.tx, best.tz); let y0 = 1e9, y1 = -1e9; for (const p of FIT_PTS) { const v = M.ap4(V, p); y0 = Math.min(y0, v[1] / v[3]); y1 = Math.max(y1, v[1] / v[3]); }
        const fh = (y1 - y0) / 2, f = clamp(fh / 0.86, portrait() ? 0.78 : 0.9, 1);
        if (f < 1) {
          best = Object.assign({}, best, { dist: best.dist * f });
          // and slide along the trimmed axis toward the armies (yours count triple), so the edge that's cut is the quiet one
          if (vis) { let sx2 = 0, sz2 = 0, sw = 0; for (let x = 0; x < N.length; x++) for (const g of vis[x].s) { const n = E.tot(g.u) * (viewer.includes(g.pw) ? 3 : 1); if (!n) continue; const p = SC.STAND[x]; sx2 += p[0] * n; sz2 += p[2] * n; sw += n; }
            if (sw) { const c = Math.cos(best.yaw), si = Math.sin(best.yaw), ext = Math.abs(c) * (W.X1 - W.X0) + Math.abs(si) * (W.Z1 - W.Z0), slack = (1 - f) / 2 * ext * 0.9, sh = clamp((sx2 / sw - best.tx) * c - (sz2 / sw - best.tz) * si, -slack, slack); best.tx += c * sh; best.tz -= si * sh; } }
        } }
      cam.fitDist = best.dist; cam.maxD = best.dist * 1.35; cam.minD = best.dist / 8; cam.fit = best;
      if (cam.home) { Object.assign(cam.ty, best); if (instant) Object.assign(cam, { yaw: best.yaw, pitch: best.pitch, dist: best.dist, tx: best.tx, tz: best.tz }); }
    }
    function resize() { dirty = true; const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; fit(!cam.ready); cam.ready = true; if (!cam.home && cam.ty.dist >= cam.fitDist * 0.95 && cam.user <= 0) { cam.home = true; Object.assign(cam.ty, cam.fit); } if (!cam.home) clampPan(); if (drawReady) { updateCam(0); render3D(); render2D(); } }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 6), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; const s = cam.shake * 0.004 * cam.dist / 10;
      VP = s ? M.mul(M.persp(fovy, vw / vh, Math.max(0.05, cam.dist * 0.03), cam.dist * 4 + 40), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]], v.c, [0, 1, 0])) : v.VP;
      IVP = M.inv(VP); uPx = 2 * cam.dist * Math.tan(fovy / 2) / vh;
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the ground (the land or the sea surface)
    function pick(sx, sy) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (d[1] >= -1e-4) return null; let t = (TOPH - A[1]) / d[1]; if (t < 0) t = 0; const stp = Math.max(0.01, cam.dist * 0.003);
      let prev = t; for (let i = 0; i < 3000; i++) { const x = A[0] + d[0] * t, y = A[1] + d[1] * t, z = A[2] + d[2] * t; if (y <= hAt(x, z)) { let lo = prev, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, yy = A[1] + d[1] * m; if (yy <= hAt(A[0] + d[0] * m, A[2] + d[2] * m)) hi = m; else lo = m; } return [A[0] + d[0] * hi, A[1] + d[1] * hi, A[2] + d[2] * hi]; } prev = t; t += stp; if (y < -0.5) break; }
      return null;
    }
    // what the screen sees of the table, around the target: where the rays through the screen's corners and edges meet it
    function spanOf(yaw, pitch, dist) {
      const I = M.inv(viewMat(yaw, pitch, dist, 0, 0).VP); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const a = M.ap4(I, [sx, sy, -1, 1]), b = M.ap4(I, [sx, sy, 1, 1]), A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], d = sub([b[0] / b[3], b[1] / b[3], b[2] / b[3]], A);
        if (d[1] >= -1e-6) return null; const tt = (0.05 - A[1]) / d[1], x = A[0] + d[0] * tt, z = A[2] + d[2] * tt; if (Math.hypot(x, z) > 160) return null;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      return [x0, x1, z0, z1];
    }
    // keep the target on the table, and (closer in) keep the table under the whole screen: no void beside the board
    const clampPan = () => {
      const T2 = cam.ty; T2.tx = clamp(T2.tx, W.X0 + 0.5, W.X1 - 0.5); T2.tz = clamp(T2.tz, W.Z0 + 0.5, W.Z1 - 0.5);
      if (cam.home || vw < 2) return;
      const sp = spanOf(T2.yaw, T2.pitch, T2.dist); if (!sp) return; const m = -0.15;
      const lx = W.X0 - m - sp[0], hx = W.X1 + m - sp[1], lz = W.Z0 - m - sp[2], hz = W.Z1 + m - sp[3];
      // (when the view is wider than the board, keep the target in view rather than centring the table away from it)
      T2.tx = lx <= hx ? clamp(T2.tx, lx, hx) : clamp(T2.tx, hx, lx); T2.tz = lz <= hz ? clamp(T2.tz, lz, hz) : clamp(T2.tz, hz, lz);
    };
    function focusXZ(x, z, dist) { if (cam.user > 0) return; cam.home = false; cam.ty.tx = x; cam.ty.tz = z; if (dist) cam.ty.dist = clamp(dist, cam.minD, cam.maxD); clampPan(); }
    function bringIntoView(Pt, dist) { if (cam.user > 0) return; const p = project(Pt); const off = !p || p[0] < vw * 0.14 || p[0] > vw * 0.86 || p[1] < vh * 0.16 || p[1] > vh * 0.82; if (off) { cam.home = false; cam.ty.tx = Pt[0]; cam.ty.tz = Pt[2]; } if (dist && cam.ty.dist > dist) { cam.home = false; cam.ty.dist = dist; } if (off || dist) clampPan(); }
    const fast = () => st && st.players[st.ctrl[st.turn]] && st.players[st.ctrl[st.turn]].bot;
    const speed = () => (root.IF_TEST_SPEED || 1) * (reduced ? 0.35 : 1) * (fast() && hooks.fastBots && hooks.fastBots() ? 0.4 : 1);
    // someone else's action (a bot, or another player online): shown step by step for this screen to follow
    const watching = pw => pw != null && pw >= 0 && !viewer.includes(pw);
    let aim = null, skipping = false;

    // ---------- state and the event replay ----------
    let st = null, vis = null, viewer = [], ui = {}, lastSeq = 0, t = 0, fighting = null;
    const queue = []; let cur = null, curT = 0;
    const tokens = [], parts = [], labels = [], tracers = [], flags = [], drops = [];
    const snapVis = s => N.map((_, x) => E.look(s, x));
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view || []; ui = uiState || {};
      if (!s) return;
      hlDirty = true; dirty = true;
      if (!prev || prev.gid !== s.gid || !vis) { vis = snapVis(s); resetQ(); lastSeq = s.fx.seq; buildOwn(); if (s.battle) { const T0 = ptOf(s.battle.at); fighting = s.battle.at; cam.home = false; cam.ty.tx = T0[0]; cam.ty.tz = T0[2] + 0.2; cam.ty.dist = Math.min(cam.ty.dist, cam.fitDist * 0.3); clampPan(); } return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = snapVis(s); buildOwn(); lastSeq = s.fx.seq; resetQ(); return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
    }
    function sync() { if (!st) return; vis = snapVis(st); if (vis.map(v => v.o).join(',') !== ownKey) buildOwn(); }
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { queue.length = 0; cur = null; tokens.length = 0; fighting = null; aim = null; skipping = false; };
    let playing = null;
    const step = (dur, start, tick, end) => { const f = playing; queue.push({ kind: f.kind, f, dur: dur * speed(), start: () => { hooks.fx && hooks.fx(f); (start || (() => {}))(); }, tick: tick || (() => {}), end: end || (() => {}) }); };
    const label = (text, Pt, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - Pt[0], l.P[2] - Pt[2]) < 0.8 && t - l.t0 < l.dur * 0.8) lift += 0.3; labels.push({ text, P: [Pt[0], Pt[1] + lift, Pt[2]], color: color || '#fff4d6', t0: t, dur: dur || 1.6, big }); };
    const applyAfter = after => { let o = false; for (const k in after) { const a = after[k]; if (vis[k].o !== a.o) o = true; vis[k] = a; } if (o) buildOwn(); };
    const snd = k => hooks.sound && hooks.sound(k);
    const ptOf = x => SC.STAND[x];
    const townOf = x => { const c = SC.townXZ[x]; return [c[0], hAt(c[0], c[1]), c[1]]; };
    // the size of the miniatures: they grow as the camera pulls back, so at the whole-board view they still read as
    // soldiers, guns, tanks, planes and ships (not specks), and stay true-to-table when you zoom in
    const UK = () => 0.62 * (W.T.id === 'pacific' ? 0.72 : 1) * clamp(Math.pow(cam.dist / (cam.fitDist * 0.35), 0.45), 0.85, 1.75);
    // where each owner's group stands at a place (a second group stands to one side)
    function groupPos(x, gi, n) {
      const s = ptOf(x), u = UK(); if (n <= 1) return s;
      const off = N[x].sea ? [[-1.3, 0.2], [1.3, -0.2], [0, 1.4], [0, -1.4]][gi] : [[-1.1, 0.25], [1.1, -0.25], [0.1, 1.2], [0, -1.2]][gi] || [0, 0];
      const px = s[0] + off[0] * u * 2.2, pz = s[2] + off[1] * u * 2.2;
      return [px, N[x].sea ? 0 : Math.max(0, hAt(px, pz)), pz];
    }
    const groupsAt = x => vis[x].s.filter(g => E.tot(g.u) > 0);
    function posOf(x, pw) { const gs = groupsAt(x), i = gs.findIndex(g => g.pw === pw); return groupPos(x, i < 0 ? gs.length : i, Math.max(gs.length, i < 0 ? gs.length + 1 : gs.length)); }
    function route(pts) { if (pts.length < 2) return pts.map(p => [p[0], p[2]]); let r = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.12)); for (let k = i ? 1 : 0; k <= n; k++) r.push([a[0] + (b[0] - a[0]) * k / n, a[2] + (b[2] - a[2]) * k / n]); } if (pts.length > 2) r = chaikin(r, 3); return r; }
    function alongR(r, u) { let L = 0; const acc = [0]; for (let i = 1; i < r.length; i++) { L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); acc.push(L); } const s = u * L; let i = 1; while (i < r.length - 1 && acc[i] < s) i++; const a = r[i - 1], b = r[i] || a, f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
    const takeFrom = (x, pw, u, c) => { const g = vis[x].s.find(q => q.pw === pw); if (!g) return; for (const k in u || {}) g.u[k] = Math.max(0, (g.u[k] || 0) - u[k]); for (const k in c || {}) g.c[k] = Math.max(0, (g.c[k] || 0) - c[k]); };
    function play(f) {
      const k = f.kind; playing = f;
      if (k === 'turn') { step(0.2, () => { if (cam.user <= 0 && !cam.home) { cam.home = true; fit(false); } }); return; }
      if (k === 'move') {
        const pw = f.pw, from = f.from, mode = f.mode, air = Object.keys(f.u).every(q => KK[q].cls === 'air'), sea = Object.keys(f.u).every(q => KK[q].cls === 'sea');
        const pts = [posOf(from, pw)].concat(f.path.map((y, i) => i === f.path.length - 1 ? posOf(y, pw) : ptOf(y)));
        const r = route(pts), tok = { pw, u: mode === 'unload' || mode === 'load' ? f.u : f.u, c: f.cargo, P: pts[0].slice(), face: 0, air, sea: sea || mode === 'load', craft: mode === 'unload' };
        let ld = 0;
        if (watching(pw)) step(0.75, () => { aim = { r, pw, from, to: f.to, t0: t }; const e = pts[pts.length - 1]; bringIntoView([(pts[0][0] + e[0]) / 2, 0, (pts[0][2] + e[2]) / 2]); hlDirty = true; });
        const dur = mode === 'load' || mode === 'unload' ? 0.9 : Math.max(0.85, (pts.length - 1) * (air ? 0.45 : 0.6));
        step(dur, () => {
          if (mode === 'unload') takeFrom(from, pw, null, f.u); else takeFrom(from, pw, f.u, f.cargo);
          tokens.push(tok); const e = pts[pts.length - 1]; if (watching(pw) || pts.length > 2) bringIntoView([(pts[0][0] + e[0]) / 2, 0, (pts[0][2] + e[2]) / 2]);
          snd(air ? 'plane' : sea || mode === 'unload' ? 'boat' : 'engine');
        }, q => {
          const a = alongR(r, ease(q)); tok.face = a.face;
          const g = hAt(a.x, a.z), onSea = sea || (mode === 'unload' && q < 0.8) || (mode === 'load' && q > 0.4);
          tok.P = [a.x, air ? Math.max(0, g) + Math.sin(q * Math.PI) * 0.5 : onSea ? 0 : Math.max(0, g), a.z];
          if (t - ld > 0.05) { ld = t; if (onSea && !air) wake(tok.P); else if (!air) dust(tok.P); }
        }, () => { aim = null; hlDirty = true; tokens.splice(tokens.indexOf(tok), 1); applyAfter(f.after); if (mode === 'unload') { splash(ptOf(f.to), 5); dust(ptOf(f.to)); } });
        return;
      }
      if (k === 'capture') {
        step(0.7, () => { applyAfter(f.after); flag(f.at, f.pw); snd(N[f.at].vc ? 'capture' : 'flag'); if (N[f.at].vc) label(f.pw !== f.by ? `${N[f.at].vc} is free!` : `${N[f.at].vc} falls`, townOf(f.at), P[f.pw].light, 1.9, true); if (f.plunder) label(`+$${f.plunder}`, ptOf(f.at), '#ffe27a', 1.6); });
        return;
      }
      if (k === 'battle') {
        const T0 = ptOf(f.at);
        step(0.9, () => { fighting = f.at; if (cam.user <= 0) focusXZ(T0[0], T0[2] + 0.2, Math.min(cam.ty.dist, cam.fitDist * 0.3)); snd('alarm'); label(f.type === 'raid' ? 'Bombing raid!' : 'Battle!', T0, '#ffd36b', 1.2, true); });
        return;
      }
      if (k === 'roll') {
        const at = f.at, A = st ? st.battle && st.battle.at === at ? st.battle.A : null : null, gs = groupsAt(at);
        const aPw = A != null ? A : (gs[1] ? gs[1].pw : gs[0] && gs[0].pw), dPw = gs.find(g => g.pw !== aPw) ? gs.find(g => g.pw !== aPw).pw : aPw;
        const PA = posOf(at, aPw), PD = posOf(at, dPw), fromSea = N[at].adj.find(y => N[y].sea);
        const shots = [];
        f.a.forEach(s => shots.push([PA, PD, s])); f.d.forEach(s => shots.push([PD, PA, s])); (f.bomb || []).forEach(s => shots.push([fromSea != null ? ptOf(fromSea) : PA, PD, s, 1]));
        step(1.1, () => { snd(f.phase === 'aa' ? 'aa' : 'guns'); }, q => { const n = shots.length; for (let i = 0; i < n; i++) { const s0 = i / Math.max(1, n) * 0.75; if (q >= s0 && !shots[i].f) { shots[i].f = 1; shot(shots[i][0], shots[i][1], shots[i][2], shots[i][3]); } } });
        return;
      }
      if (k === 'cas') {
        const Pc = posOf(f.at, f.pw);
        step(0.55, () => { applyAfter(f.after); const n = E.tot(f.lost); for (let i = 0; i < Math.min(4, n); i++) setTimeout(() => boom([Pc[0] + (Math.random() - 0.5) * 0.3, Pc[1] + 0.05, Pc[2] + (Math.random() - 0.5) * 0.3], N[f.at].sea ? 0.8 : 0.7), i * 120 * speed()); if (n) snd('boom'); if (N[f.at].sea && n) splash(Pc, 10); if (f.dmg && f.dmg.bb) label('Battleship damaged', Pc, '#ffcf8a', 1.2); });
        return;
      }
      if (k === 'battleEnd') { const T0 = ptOf(f.at); step(0.8, () => { fighting = null; applyAfter(f.after); label(f.win === 'A' ? (f.cap ? `${N[f.at].name} taken` : 'Victory') : f.win === 'D' ? 'Holds!' : 'Stalemate', T0, f.win === 'A' ? P[f.A].light : P[f.D].light, 1.4, true); if (f.win === 'A') snd('cheer'); }); return; }
      if (k === 'retreat') {
        const T0 = posOf(f.at, f.pw), toks = f.moves.map(m => ({ pw: f.pw, u: m.u, P: T0.slice(), face: 0, to: posOf(m.to, f.pw) }));
        step(0.8, () => { for (const m of f.moves) takeFrom(f.at, f.pw, m.u); tokens.push(...toks); label('Retreat', T0, '#ffe7a0', 1); }, q => { for (const tk of toks) { const e = ease(q), x = T0[0] + (tk.to[0] - T0[0]) * e, z = T0[2] + (tk.to[2] - T0[2]) * e; tk.P = [x, Math.max(0, hAt(x, z)), z]; } }, () => { for (const tk of toks) tokens.splice(tokens.indexOf(tk), 1); applyAfter(f.after); });
        return;
      }
      if (k === 'place') {
        const Pp = ptOf(f.at), sea = N[f.at].sea, tok = { pw: f.pw, u: { [f.k]: f.n }, P: [Pp[0], Pp[1] + 1.5, Pp[2]], face: 0, sea };
        step(0.6, () => { if (f.k === 'fac') { applyAfter(f.after); sparks(SC.FAC[f.at] || Pp, 14); snd('build'); return; } takeFrom(f.at, f.pw, {}); tokens.push(tok); if (watching(f.pw)) bringIntoView(Pp); snd('place'); }, q => { tok.P = [Pp[0], Pp[1] + (sea ? 0 : 1.5 * (1 - easeOut(q))), Pp[2]]; tok.scale = sea ? easeOut(q) : 1; }, () => { const i = tokens.indexOf(tok); if (i >= 0) tokens.splice(i, 1); applyAfter(f.after); if (sea) splash(Pp, 8); else dust(Pp); });
        return;
      }
      if (k === 'income') { const c = E.capitalOf(st, f.pw); if (c >= 0 && f.n) step(0.35, () => { label(`+$${f.n}`, townOf(c), '#ffe27a', 1.5); snd('coins'); }); return; }
      if (k === 'raid') { const Pp = SC.FAC[f.at] || ptOf(f.at); step(1.0, () => { snd('bombs'); for (let i = 0; i < 5; i++) setTimeout(() => boom([Pp[0] + (Math.random() - 0.5) * 0.4, Pp[1], Pp[2] + (Math.random() - 0.5) * 0.4], 0.8), i * 150 * speed()); label(`-$${f.dmg}`, Pp, '#ff9a80', 1.5, true); }); return; }
      if (k === 'lost') { const Pp = ptOf(f.at); step(0.6, () => { applyAfter(f.after); smoke(Pp, 6); label('Lost: no place to land', Pp, '#cfd8e0', 1.4); snd('splash'); }); return; }
      if (k === 'buy' && watching(f.pw) && f.cart) { const c = E.capitalOf(st, f.pw), list = Object.keys(f.cart).filter(q => f.cart[q] > 0).map(q => KK[q] ? `${f.cart[q]} ${f.cart[q] > 1 ? KK[q].many : KK[q].one}` : q === 'fac' ? 'a factory' : q === 'hut' ? "a codebreakers' hut" : q === 'cipher' ? 'a new cipher' : '').filter(Boolean).join(', '); if (c >= 0 && list) { step(1.3, () => { bringIntoView(townOf(c)); label(`${P[f.pw].short || P[f.pw].name} buys ${list}`, townOf(c), P[f.pw].light, 1.7, true); snd('coins'); }); return; } }
      // Signals, event cards and weather
      if (k === 'weather') { if (f.region && f.nodes && f.nodes.length) { const c = wxCentre({ nodes: f.nodes }); step(1.3, () => { hlDirty = true; if (c) { bringIntoView(c); label(`${WXICON[f.wk] || '☂'} ${f.name} over ${f.region}`, c, f.wk === 'snow' ? '#eef4ff' : '#cfe0f0', 2.0, true); } snd(f.wk === 'storm' ? 'boom' : 'splash'); }); } else step(0.2, () => { hlDirty = true; }); return; }
      if (k === 'card') { step(f.played != null ? 2.2 : 2.8, () => snd('turn')); return; }
      if (k === 'orders') { const c = E.capitalOf(st, f.pw); step(0.7, () => { if (c >= 0) label('Orders sealed', townOf(c), P[f.pw].light, 1.3, true); snd('pick'); }); return; }
      if (k === 'intercept') { const c = E.capitalOf(st, f.pw); step(0.9, () => { if (c >= 0) { bringIntoView(townOf(c)); label('📡 Signal intercepted', townOf(c), P[f.pw].light, 1.5, true); } snd('alarm'); }); return; }
      if (k === 'dig') { const Pp = ptOf(f.at); step(0.8, () => { bringIntoView(Pp); dust(Pp); dust(Pp); label('Digging in: +1', Pp, '#ffe2a0', 1.3, true); snd('build'); }); return; }
      if (k === 'leak') { const c = E.capitalOf(st, f.pw); step(1.1, () => { if (c >= 0) label('Loose orders: the enemy reads more', townOf(c), '#d4b8ff', 1.8, true); snd('bad'); }); return; }
      if (k === 'signal') { const c = E.capitalOf(st, f.pw); if (f.up || f.n === 0) { step(0.9, () => { if (c >= 0) label(`📡 Codebreakers: level ${f.lvl}`, townOf(c), P[f.pw].light, 1.6, true); snd('coins'); }); } else step(0.05); return; }
      if (k === 'hut' || k === 'cipher') { const c = k === 'hut' ? f.at : E.capitalOf(st, f.pw); step(0.9, () => { if (c >= 0) label(k === 'hut' ? "📡 Codebreakers' hut" : '📡 A new cipher', townOf(c), P[f.pw].light, 1.6, true); snd('build'); }); return; }
      if (k === 'money') { const c = E.capitalOf(st, f.pw); if (c >= 0 && f.n) { step(0.6, () => { label(`${f.n > 0 ? '+' : '−'}$${Math.abs(f.n)}`, townOf(c), f.n > 0 ? '#ffe27a' : '#ff9a80', 1.5, true); snd('coins'); }); return; } step(0.05); return; }
      // the coward's roll (Dec 12): a die over the battle, clean getaway or caught
      if (k === 'coward') { const Pp = ptOf(f.at); step(1.1, () => { bringIntoView(Pp); snd(f.ok ? 'flag' : 'alarm'); label(`🎲 ${f.r} (needs ${f.need}+): ${f.ok ? 'clean getaway' : 'caught!'}`, Pp, f.ok ? '#bfe7b0' : '#ffb0a0', 1.6, true); }, null, () => applyAfter(f.after)); return; }
      // artillery bombards the place next door: shells arc over, the guns stay put (Dec 12)
      if (k === 'bombard') {
        const A0 = posOf(f.from, f.pw), B0 = ptOf(f.to), shots = (f.a || []).map(x => [A0, B0, x]).concat((f.d || []).map(x => [B0, A0, x]));
        step(1.3, () => { bringIntoView([(A0[0] + B0[0]) / 2, 0, (A0[2] + B0[2]) / 2]); snd('guns'); label(`💥 Bombard: ${f.hits} hit${f.hits === 1 ? '' : 's'}`, B0, '#ffd36b', 1.6, true); },
          q => { for (let i = 0; i < shots.length; i++) if (!shots[i].f && q >= i / Math.max(1, shots.length) * 0.7) { shots[i].f = 1; shot(shots[i][0], shots[i][1], shots[i][2], 1); } }, () => applyAfter(f.after));
        return;
      }
      if (k === 'buy' || k === 'round' || k === 'over') { step(0.25); return; }
      step(0.05);
    }
    function flag(x, pw) { flags.push({ x, pw, t0: t }); }
    function shot(A, B, s, arc) {
      const j = () => (Math.random() - 0.5) * 0.2, air = KK[s.k] && KK[s.k].cls === 'air';
      const a = [A[0] + j(), A[1] + (air ? 0.42 : 0.07), A[2] + j()], b = [B[0] + j() * 1.4, B[1] + 0.06, B[2] + j() * 1.4];
      tracers.push({ a, b, t0: t, h: s.h, aa: s.k === 'aa', arc: arc ? 0.6 : 0.12, dur: (arc ? 0.6 : 0.38) * speed() });
      flash(a, s.k === 'bb' || s.k === 'cru' ? 0.6 : 0.3);
      if (s.h) setTimeout(() => boom(b, 0.55), (arc ? 500 : 300) * speed()); else setTimeout(() => (N[fighting != null ? fighting : 0] && N[fighting != null ? fighting : 0].sea ? splash(b, 3) : dust(b)), 300 * speed());
    }
    // ---------- particles (3D points, drawn as sprites on the 2D layer) ----------
    const part = (Pt, V, life, kind, s) => parts.push({ P: Pt.slice(), V, life: 0, max: life, kind, s });
    function dust(Pt) { for (let i = 0; i < 2; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, Pt[1] + 0.02, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.1, 0.08 + Math.random() * 0.06, (Math.random() - 0.5) * 0.1], 0.9, 'dust', 0.05 + Math.random() * 0.04); }
    function wake(Pt) { for (let i = 0; i < 2; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, 0.005, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08], 1.6, 'foam', 0.06); }
    function splash(Pt, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; part([Pt[0], 0.02, Pt[2]], [Math.cos(a) * 0.25, 0.4 + Math.random() * 0.3, Math.sin(a) * 0.25], 0.7, 'drop', 0.012); } }
    function sparks(Pt, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.6; part(Pt, [Math.cos(a) * v, 0.3 + Math.random() * 0.6, Math.sin(a) * v], 0.6, 'spark', 0.012); } }
    function smoke(Pt, n) { for (let i = 0; i < n; i++) part([Pt[0] + (Math.random() - 0.5) * 0.15, Pt[1] + 0.05, Pt[2] + (Math.random() - 0.5) * 0.15], [0.05 + (Math.random() - 0.5) * 0.06, 0.12 + Math.random() * 0.12, (Math.random() - 0.5) * 0.06], 2.2, 'smoke', 0.07 + Math.random() * 0.05); }
    function flash(Pt, s) { part(Pt, [0, 0, 0], 0.14, 'flash', 0.05 * (s || 1) * 3); }
    function boom(Pt, k) {
      part([Pt[0], Pt[1] + 0.05, Pt[2]], [0, 0, 0], 0.4, 'flash', 0.22 * k); part([Pt[0], Pt[1] + 0.06, Pt[2]], [0, 0.15, 0], 0.7, 'fire', 0.12 * k);
      part([Pt[0], Pt[1] + 0.01, Pt[2]], [0, 0, 0], 0.6, 'ring', 0.4 * k);
      sparks(Pt, Math.round(10 * k)); for (let i = 0; i < 6 * k; i++) part([Pt[0] + (Math.random() - 0.5) * 0.1, Pt[1] + 0.06, Pt[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.25, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.25], 1.8, 'smoke', 0.08 + Math.random() * 0.06);
      for (let i = 0; i < 6 * k; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.5; part([Pt[0], Pt[1] + 0.05, Pt[2]], [Math.cos(a) * v, 0.6 + Math.random() * 0.8, Math.sin(a) * v], 0.9, 'debris', 0.012); }
      cam.shake = Math.max(cam.shake, 5 * k);
    }

    // ---------- the frame ----------
    let last = performance.now(), smokeT = 0, frozen = false, alive = true, drawCost = 0, lastDraw = 0, dirty = true;
    function frame(now) {
      if (!alive) return;
      const dt = frozen ? 0 : Math.max(0, Math.min(root.IF_TEST_SPEED ? 0.6 : 0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      if (skipping && !cur && !queue.length) skipping = false; showSkip();
      // the event replay: several short steps can finish in one frame when frames are slow
      let budget = skipping ? dt * 8 : dt, guard = 40;
      do {
        if (!cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); dirty = true; }
        if (!cur) break;
        const room = Math.max(0.01, cur.dur) - curT, use = Math.min(budget, room); curT += use; budget -= use;
        const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k);
        if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length) { sync(); hooks.idle && hooks.idle(); } }
      } while (budget > 1e-4 && guard-- > 0);
      if (cam.user > 0) cam.user -= dt;
      cam.shake *= Math.pow(0.02, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'debris' || q.kind === 'drop' || q.kind === 'spark') q.V[1] -= 2.4 * dt; else { q.V[0] *= 0.985; q.V[2] *= 0.985; } if (q.life > q.max) parts.splice(i, 1); }
      // occupied towns smoulder, factories smoke, damaged battleships burn
      smokeT += dt; if (vis && smokeT > 0.5 && !reduced && dt > 0) { smokeT = 0;
        for (let x = 0; x < NL; x++) { const n = N[x]; if (n.vc && st && vis[x].o !== st.orig[x] && Math.random() < 0.5) { const c = townOf(x); part([c[0] + (Math.random() - 0.5) * 0.15, c[1] + 0.1, c[2] + (Math.random() - 0.5) * 0.15], [0.05, 0.1 + Math.random() * 0.05, 0.02], 3, 'haze', 0.05); }
          if (vis[x].f && Math.random() < 0.6) { const p = SC.FAC[x]; part([p[0] + 0.05 * UK() / 0.15, p[1] + 0.12 * UK() / 0.15, p[2] - 0.03], [0.04, 0.09, 0.01], 2.6, 'haze', 0.04); } }
        for (let x = 0; x < N.length; x++) for (const g of vis[x].s) if (g.d && Math.random() < 0.7) { const p = posOf(x, g.pw); part([p[0], 0.1, p[2]], [0.03, 0.12, 0.02], 2, 'smoke', 0.05); } }
      const moving = Math.abs(cam.ty.yaw - cam.yaw) + Math.abs(cam.ty.pitch - cam.pitch) + Math.abs(cam.ty.dist - cam.dist) / Math.max(1, cam.dist) + Math.abs(cam.ty.tx - cam.tx) + Math.abs(cam.ty.tz - cam.tz) > 1e-3 || cam.shake > 0.05;
      updateCam(dt);
      // draw every frame while anything moves; when idle and frames are expensive (software rendering, old phones),
      // the waves, flags and pulsing rings tick over a few times a second instead
      const active = dirty || moving || cur || queue.length || (ui.cb && performance.now() - ui.cb.t0 < ui.cb.dur * 1000) || (ui.orders && ui.orders.some(o => o.grow && performance.now() - o.grow < 900)) || parts.length || tracers.length || labels.length || flags.length || tokens.length || (!reduced && st && st.wx && st.wx.length && drawCost < 45 && now - lastDraw > 40);
      if (root.IF_TEST_SPEED && drawCost > 40 ? now - lastDraw > 400 : (active || drawCost < 18 || now - lastDraw > (drawCost < 60 ? 120 : 450))) {
        const t0 = performance.now();
        if (hlDirty || aim || ui.dests || ui.marks || ui.intelX || ui.battleAt != null || fighting != null || wasFight) { wasFight = fighting != null; updatePal(); }
        render3D(); render2D(); dirty = false; lastDraw = now;
        drawCost = drawCost * 0.8 + (performance.now() - t0) * 0.2;
      }
      root.requestAnimationFrame(frame);
    }
    let hlDirty = true, wasFight = false;
    const DEST = { attack: [235, 70, 50], take: [255, 150, 60], load: [120, 210, 255], unload: [120, 210, 255], raid: [255, 120, 80], move: [255, 214, 100], loose: [170, 110, 255], order: [235, 70, 50], decoy: [232, 200, 120], react: [120, 200, 140], full: [120, 116, 104], bombard: [255, 170, 60] };
    const WXTINT = { snow: [244, 248, 255], rain: [84, 100, 112], storm: [52, 60, 80] }, WXA = { snow: 0.42, rain: 0.26, storm: 0.3 };
    function updatePal() {
      hlDirty = false; palData.fill(0); const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      const set = (x, rgb, a) => { const o = (128 + x) * 4; palData[o] = rgb[0]; palData[o + 1] = rgb[1]; palData[o + 2] = rgb[2]; palData[o + 3] = Math.round(clamp(a, 0, 1) * 255); };
      // weather lies over its region: snow whitens it, rain and storm darken it
      if (st && st.wx) for (const w of st.wx) for (const x of w.nodes) set(x, WXTINT[w.kind] || WXTINT.rain, N[x].sea ? WXA[w.kind] * 0.7 : WXA[w.kind] || 0.2);
      if (ui.intelX) for (const x of ui.intelX) set(x, [235, 70, 50], 0.12 + 0.1 * pulse);
      if (ui.dests) for (const d of ui.dests) set(d.to, DEST[d.type] || DEST.move, (N[d.to].sea ? 0.2 : 0.28) + 0.16 * pulse);
      if (ui.marks) for (const x of ui.marks) set(x, (ui.markRGB || '255,230,150').split(',').map(Number), 0.26 + 0.16 * pulse);
      { const ba = fighting != null ? fighting : ui.battleAt; if (ba != null) set(ba, [255, 70, 40], N[ba].sea ? 0.05 + 0.05 * pulse : 0.14 + 0.14 * pulse); }
      if (ui.sel != null) set(ui.sel, [255, 250, 230], 0.3);
      if (aim) { set(aim.to, hex(COL(aim.pw)).map(v => Math.round(v * 255)), 0.3 + 0.2 * pulse); if (!N[aim.from].sea) set(aim.from, [255, 250, 230], 0.22); }
      gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 4, gl.RGBA, gl.UNSIGNED_BYTE, palData);
    }
    function frameUniforms(Pp) {
      const U = Pp.U; gl.uniformMatrix4fv(U.uVP, false, VP); if (U.uLight) gl.uniform3fv(U.uLight, LIGHT); if (U.uEye) gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      if (U.uFogC) { gl.uniform3fv(U.uFogC, [0.14, 0.19, 0.18]); gl.uniform1f(U.uFogN, cam.dist * 1.0); gl.uniform1f(U.uFogF, cam.dist * 2.4); }
      if (U.uDetail) gl.uniform1f(U.uDetail, clamp(1.5 - cam.dist / 20, 0.2, 1)); if (U.uPx) gl.uniform1f(U.uPx, uPx);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    const unitMesh = (k, pw) => model(k + pw, () => unitData(k, COL(pw)));
    const GROUND = ['inf', 'art', 'tank', 'aa'], AIRS = ['ftr', 'bmb'], SHIPS = ['bb', 'cv', 'cru', 'dd', 'sub', 'tpt'];
    const SLOTS = [[], [[0, 0]], [[-0.68, 0], [0.68, 0]], [[-0.76, 0.4], [0.76, 0.4], [0, -0.66]], [[-0.72, 0.56], [0.72, 0.56], [-0.72, -0.56], [0.72, -0.56]]];
    // the models of one owner's group at a place: [{ mesh, M, opt, air }], plus where to put the count tags
    function stackParts(Pt, g, face, o) {
      o = o || {}; const out = [], tags = [], s = UK() * (o.scale || 1), u = g.u, pw = g.pw, sea = !!o.sea;
      const base = M.mul(M.T(Pt[0], Pt[1], Pt[2]), M.mul(M.Ry(face), M.S(s)));
      const add = (m, l, opt, isAir) => out.push({ mesh: m, M: M.mul(base, l), opt, air: isAir });
      const ground = GROUND.filter(k => u[k] > 0), air = AIRS.filter(k => u[k] > 0), ships = SHIPS.filter(k => u[k] > 0);
      let r = 0.9, top = 1.05;
      if (!sea) {
        const sl = SLOTS[Math.min(4, ground.length)] || [];
        for (const p of sl) r = Math.max(r, Math.hypot(p[0], p[1]) + 0.62);
        if (ground.length && !o.bare) add(model('base' + pw + r.toFixed(2), () => baseModel(COL(pw), r)), M.id(), { base: 1 });
        ground.forEach((k, i) => {
          const p = sl[i] || [0, 0], n = u[k], copies = n >= 6 ? 3 : n >= 2 ? 2 : 1, sc = KSC[k] * (k === 'inf' ? 1.25 : 0.82);
          for (let c = 0; c < copies; c++) { const dx = c === 0 ? 0 : c === 1 ? 0.34 : -0.34, dz = c === 0 ? 0 : -0.38; add(unitMesh(k, pw), M.mul(M.T(p[0] + dx, (o.bare ? 0 : 0.1), p[1] + dz), M.S(sc)), { kind: k }); }
          tags.push({ k, n, P: M.ap(base, [p[0], 0.1 + (k === 'inf' ? 0.95 : 0.6) * sc, p[1]]) });
        });
      } else {
        // a fleet in two columns: the big ships to port, the rest to starboard
        let zL = 0.9, zR = 0.7;
        ships.forEach((k, i) => {
          const n = u[k], copies = n >= 4 ? 3 : n >= 2 ? 2 : 1, len = { bb: 1.45, cv: 1.4, cru: 1.15, dd: 0.9, sub: 0.95, tpt: 1.0 }[k] * 1.35, col = (k === 'bb' || k === 'cv' || k === 'cru') ? -0.55 : 0.55;
          for (let c = 0; c < copies; c++) { const z = (col < 0 ? zL : zR) - len * 0.5 - c * 0.35, x = col + c * 0.28 * Math.sign(col); add(unitMesh(k, pw), M.mul(M.T(x, Math.sin(t * 1.3 + i + c + Pt[0]) * 0.02, z), M.mul(M.Rz(Math.sin(t * 1.1 + i * 2 + Pt[2]) * 0.03), M.S(1.35))), { kind: k }); }
          tags.push({ k, n, P: M.ap(base, [col, 0.45, (col < 0 ? zL : zR) - len * 0.5]) });
          if (col < 0) zL -= len + 0.15 + (copies - 1) * 0.35; else zR -= len + 0.15 + (copies - 1) * 0.35;
          r = Math.max(r, Math.abs(Math.min(zL, zR)) * 0.6 + 0.9);
        });
        if (g.c && E.tot(g.c)) { const tz = zR + 0.6; add(unitMesh('inf', pw), M.mul(M.T(0.55, 0.12, tz), M.S(0.35)), { kind: 'inf' }); }
        top = 0.8;
      }
      air.forEach((k, i) => {
        const n = u[k], a = (i / Math.max(1, air.length)) * TAU + 0.7, rr = air.length > 1 ? 0.75 : 0, x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.8, alt = (k === 'ftr' ? 2.0 : 2.7) + Math.sin(t * 1.7 + i * 2 + Pt[0]) * 0.1 + (o.air ? 0.2 : 0);
        const copies = n >= 4 ? 3 : n >= 2 ? 2 : 1, sc = k === 'ftr' ? 0.62 : 0.6;
        for (let c = 0; c < copies; c++) {
          const m = M.mul(M.T(x + (c === 1 ? 0.55 : c === 2 ? -0.55 : 0), alt - c * 0.12, z - (c ? 0.45 : 0)), M.mul(M.Rz(Math.sin(t * 1.2 + i + c) * 0.08), M.S(sc)));
          add(unitMesh(k, pw), m, { kind: k }, true);
          const pz = k === 'ftr' ? 0.56 : 0.5; for (const px of k === 'ftr' ? [0] : [-0.95, -0.45, 0.45, 0.95]) add(model('prop', prop), M.mul(m, M.mul(M.T(px, k === 'ftr' ? 0 : -0.02, pz), M.Rz(t * 30 + c))), { prop: 1 }, true);
        }
        tags.push({ k, n, P: M.ap(base, [x, alt + 0.3, z]) });
        top = Math.max(top, alt + 0.4);
      });
      return { out, tags, r: r * s, top: Pt[1] + s * top };
    }
    let drawn = [];
    const stackFace = () => cam.yaw + 0.55;
    const towerTint = x => { if (!st || vis[x].o === st.orig[x]) return WHITE; return mix([0.8, 0.78, 0.76], hex(COL(vis[x].o)), 0.2).concat(1); };
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const Pp of [PO, PT, PW, PR]) { curP = null; use(Pp); }
      drawGrid(PT, scene.tv, scene.ti, scene.tn);
      draw(scene.deco);
      if (!vis) { finishWater(); return; }
      for (let x = 0; x < NL; x++) if (scene.town[x]) draw(scene.town[x], ID, towerTint(x));
      // factories and flags on the towns
      for (let x = 0; x < NL; x++) {
        const n = N[x];
        if (vis[x].f) { const p = SC.FAC[x], s = 0.16 * (W.T.id === 'pacific' ? 0.8 : 1); draw(model('fac', () => factoryModel('#8a5a44')), M.mul(M.T(p[0], p[1] - 0.01, p[2]), M.mul(M.Ry(0.4), M.S(s)))); }
        if (!townKind(n)) continue;
        const o = vis[x].o, c = SC.townXZ[x], fp = [c[0] + 0.02, hAt(c[0], c[1]), c[1] + 0.02], ph = n.cap ? 0.3 : n.vc ? 0.24 : 0.16, fw = n.cap ? 0.16 : 0.12;
        draw(model('pole' + ph, () => poleModel(ph)), M.T(fp[0], fp[1], fp[2]));
        draw(model('flag' + o + (n.vc ? 'v' : '') + fw, () => flagModel(COL(o), fw, fw * 0.62, P[o].emblem, !!n.vc)), M.T(fp[0], fp[1] + ph - fw * 0.62, fp[2]), null, { flag: 1 + x * 0.37 });
      }
      for (let i = flags.length - 1; i >= 0; i--) { const f = flags[i], a = (t - f.t0) / 2.6; if (a > 1) { flags.splice(i, 1); continue; } const Pp = ptOf(f.x), drop = easeOut(Math.min(1, a * 3)), sc = a > 0.85 ? (1 - a) / 0.15 : 1, x = Pp[0] - 0.25, z = Pp[2] - 0.12, y = Math.max(0, hAt(x, z)) + (1 - drop) * 1.2; draw(model('pole.35', () => poleModel(0.35)), M.mul(M.T(x, y, z), M.S(1, sc, 1))); draw(model('flagL' + f.pw, () => flagModel(COL(f.pw), 0.2, 0.13, P[f.pw].emblem)), M.mul(M.T(x, y + 0.35 * sc - 0.13, z), M.S(sc)), null, { flag: 3 + i }); }
      // the stacks
      drawn = [];
      const face = stackFace();
      for (let x = 0; x < N.length; x++) { const gs = groupsAt(x); gs.forEach((g, gi) => { const Pp = groupPos(x, gi, gs.length), sp = stackParts(Pp, g, face, { sea: N[x].sea }); drawn.push({ x, P: Pp, sp, pw: g.pw, g }); }); }
      for (const tk of tokens) { const g = { pw: tk.pw, u: tk.u, c: tk.c || {} }, sp = stackParts(tk.P, g, tk.face, { sea: tk.sea && !tk.air, bare: true, air: tk.air, scale: tk.scale }); if (tk.craft) sp.out.push({ mesh: model('craft' + tk.pw, () => craftModel(COL(tk.pw))), M: M.mul(M.T(tk.P[0], tk.P[1] + Math.sin(t * 3) * 0.01, tk.P[2]), M.mul(M.Ry(tk.face), M.S(UK() * 0.9))), opt: { base: 1 } }); drawn.push({ tok: tk, P: tk.P, sp, pw: tk.pw }); }
      for (const d of drawn) for (const m of d.sp.out) draw(m.mesh, m.M, null, { glow: m.opt && m.opt.prop ? 0 : m.opt && m.opt.base ? 0.08 : 0.32 });
      finishWater();
      // borders and frontlines, draped
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
      drawRibbon(RB.b, 0, RB.n, 0.75, 0, null, 0, false);
      if (frontN) drawRibbon(frontBuf, 0, frontN, 1.6, 0, [1, 1, 1, 0.95], 0, false);
      // shadows (one darkening a pixel, through the stencil)
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.polygonOffset(-1, -2);
      for (const d of drawn) { const g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.004; const S0 = SHADOW(g); for (const m of d.sp.out) { if (m.opt && (m.opt.base || m.opt.prop)) continue; draw(m.mesh, M.mul(S0, m.M), [0.03, 0.04, 0.05, m.air ? 0.2 : 0.32], { unlit: true }); } }
      gl.disable(gl.STENCIL_TEST);
      // rings: gold for your stacks, dashed and pulsing for those that can still move, white for the selection
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), srcSet = new Set(ui.sources || []);
      // every fleet at sea sits on a soft slick of its power's colour, so whose ships are whose reads at a glance
      for (const d of drawn) { if (d.tok || !N[d.x].sea || !E.tot(d.g.u)) continue; draw(model('slick', () => ringModel(0, 1, false, 32)), M.mul(M.T(d.P[0], 0.012, d.P[2]), M.S(d.sp.r * 1.02, 1, d.sp.r * 1.02)), mix(hex(COL(d.pw)), [1, 1, 1], 0.3).concat(0.22), { unlit: true }); }
      for (const d of drawn) {
        if (d.tok) continue; const x = d.x, mine = viewer.includes(d.pw), isSel = ui.sel === x && mine, src = srcSet.has(x) && mine; if (!isSel && !src && !mine) continue;
        const r = d.sp.r, g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.02;
        if (isSel) draw(model('sring', () => ringModel(1.05, 1.3, true)), M.mul(M.T(d.P[0], g, d.P[2]), M.mul(M.Ry(t * 0.9), M.S(r * (1.05 + 0.04 * pulse)))), [1, 0.96, 0.8, 1], { unlit: true });
        else if (src) draw(model('gring', () => ringModel(1.04, 1.22, true)), M.mul(M.T(d.P[0], g, d.P[2]), M.mul(M.Ry(-t * 0.5), M.S(r * (1.04 + 0.05 * pulse)))), [1, 0.82, 0.3, 0.6 + 0.4 * pulse], { unlit: true });
        else draw(model('mring', () => ringModel(1.02, 1.1)), M.mul(M.T(d.P[0], g, d.P[2]), M.S(r)), [1, 0.84, 0.36, 0.7], { unlit: true });
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // highlighted places: glowing outlines over everything
      gl.disable(gl.DEPTH_TEST);
      const outl = (x, rgb, a, w, dash) => { for (const c of byTer[x]) { if (c.kind === 'coast' && !N[x].sea && false) continue; const off = (c.L === x ? 1 : -1) * w * 0.5; drawRibbon(RB.b, c.start, c.count, w * 0.5, off, rgb.concat(a), dash, false); drawRibbon(RB.b, c.start, c.count, w * 2.2, off + (c.L === x ? 1 : -1) * w * 2, rgb.concat(a * 0.35), 0, true); } };
      const f3 = c => c.map(v => v / 255);
      if (ui.dests) for (const d of ui.dests) outl(d.to, f3(DEST[d.type] || DEST.move), 0.95, 2.8);
      if (ui.marks) for (const x of ui.marks) outl(x, f3((ui.markRGB || '255,230,150').split(',').map(Number)), 0.85, 2.4);
      if (ui.sources) for (const x of ui.sources) if (!N[x].sea || true) outl(x, [1, 0.84, 0.37], 0.35 + 0.3 * pulse, 1.8, 4);
      { const ba = fighting != null ? fighting : ui.battleAt; if (ba != null) outl(ba, [1, 0.32, 0.2], 0.6 + 0.4 * pulse, 3.2); }
      if (ui.hover != null && ui.hover >= 0 && ui.hover !== ui.sel) outl(ui.hover, [1, 1, 1], 0.85, 2.0);
      if (ui.sel != null) { outl(ui.sel, [1, 1, 0.94], 1, 3.8); outl(ui.sel, [1, 0.85, 0.4], 0.5 + 0.4 * pulse, 6); }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function finishWater() {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawGrid(PW, scene.wv, scene.wi, scene.wn);
      if (scene.rn) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); drawGrid(PW, scene.rv, null, scene.rn, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
      gl.disable(gl.BLEND);
    }

    // ---------- the 2D layer: names, badges, count tags, markers and effects ----------
    let vignette = null; const hits = [];
    const FONT = '"Barlow Condensed", "Arial Narrow", "Roboto Condensed", Roboto, sans-serif';
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    const placed = []; const overlaps = (r, pad) => placed.some(q => r[0] < q[2] + pad && r[2] > q[0] - pad && r[1] < q[3] + pad && r[3] > q[1] - pad);
    const SPR = {}; const sprite = (k, r, g, b, soft) => SPR[k] || (SPR[k] = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })());
    const SEAS = (W.T.labels || []).map(([n, lon, lat]) => { const p = W.LL(lon, lat); return { n, P: [p[0], 0, p[1]] }; });
    const NAMES = N.map(n => n.name.toUpperCase());
    // ---------- Signals and weather on the map ----------
    // sample points over every place (from the raster), for weather and its clouds
    let wxPool = null;
    function wxPts(x) {
      if (!wxPool) { wxPool = N.map(() => []); const MP = W.MP; for (let c = 0; c < MP.GW * MP.GH; c++) { const r = MP.rid[c]; if (r < 0) continue; const px = (c % MP.GW + 0.5) * MP.C, py = (((c / MP.GW) | 0) + 0.5) * MP.C; wxPool[r].push([W.ux(px), W.uz(py)]); } wxPool = wxPool.map((l, i) => { const s2 = Math.max(1, Math.ceil(l.length / 70)), o = []; for (let k = (i * 7) % s2; k < l.length; k += s2) { const q = l[k]; o.push([q[0], N[i].sea ? 0 : Math.max(0, hAt(q[0], q[1])), q[1]]); } return o; }); }
      return wxPool[x];
    }
    const wxCentre = w => { let x = 0, z = 0, n = 0; for (const y of w.nodes) { const p = ptOf(y); x += p[0]; z += p[2]; n++; } return n ? [x / n, 0.3, z / n] : null; };
    const WXICON = { snow: '❄', rain: '☂', storm: '⚡' };
    function drawWeather() {
      if (!st || !st.wx || !st.wx.length) return;
      const H = W.T.id === 'pacific' ? 0.75 : 0.95;
      for (const w of st.wx) {
        const pool = []; for (const x of w.nodes) for (const p of wxPts(x)) pool.push(p);
        if (!pool.length) continue;
        const kind = w.kind || 'rain', snow = kind === 'snow', storm = kind === 'storm';
        // a low ceiling of cloud over the region
        const cs = Math.max(1, Math.floor(pool.length / (small ? 14 : 24)));
        const ck = storm ? ['cloudS', 38, 42, 56] : snow ? ['cloudW', 226, 232, 242] : ['cloudR', 112, 122, 134];
        for (let i = 0; i < pool.length; i += cs) { const p = pool[i], dr = Math.sin(t * 0.12 + i * 1.7) * 0.15; const q = project([p[0] + dr, p[1] + H + hash2(i, 5) * 0.12, p[2]]); if (!q) continue; const r = clamp(q[2] * (0.45 + hash2(i, 8) * 0.25), 14, 150); ctx.globalAlpha = storm ? 0.72 : snow ? 0.45 : 0.5; ctx.drawImage(sprite(ck[0], ck[1], ck[2], ck[3], 0.5), q[0] - r, q[1] - r * 0.55, r * 2, r * 1.1); }
        // rain, snow or a storm falling out of it
        const n = Math.min(small ? 140 : (storm ? 380 : 280), pool.length * 5), sp = snow ? 0.2 : storm ? 1.45 : 1.05, wind = storm ? 0.22 : snow ? 0 : 0.07;
        ctx.lineCap = 'round'; ctx.lineWidth = storm ? 1.8 : 1.3;
        ctx.strokeStyle = storm ? '#d2dcee' : '#b8cfe0'; ctx.fillStyle = '#f6f9ff';
        for (let i = 0; i < n; i++) {
          const p = pool[(i * 7919) % pool.length], ph = hash2(i, 3.7), jx = (hash2(i, 1.3) - 0.5) * 0.5, jz = (hash2(i, 2.1) - 0.5) * 0.5;
          const f = (t * sp * (0.8 + 0.4 * hash2(i, 4.4)) + ph) % 1, y = p[1] + H * (1 - f), sway = snow ? Math.sin(t * 1.4 + i) * 0.06 : 0;
          const a3 = [p[0] + jx + sway + wind * f, y, p[2] + jz], q = project(a3); if (!q) continue;
          ctx.globalAlpha = Math.min(1, f * 5, (1 - f) * 8) * (snow ? 0.95 : storm ? 0.85 : 0.7);
          if (snow) { const r = clamp(q[2] * 0.014, 1.3, 3.4); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.fill(); }
          else { const q2 = project([a3[0] - wind * 0.5, y + 0.1, a3[2]]); if (!q2) continue; ctx.beginPath(); ctx.moveTo(q2[0], q2[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
        }
        // lightning now and then
        if (storm && !reduced) { const T2 = t * 0.5 + w.nodes[0] * 0.37, cyc = T2 % 1; if (cyc < 0.07) { const p = pool[Math.floor(hash2(Math.floor(T2), 9) * pool.length)], a = project([p[0], p[1] + H, p[2]]), b = project(p); if (a && b) { const k = 1 - cyc / 0.07; ctx.globalAlpha = k; ctx.strokeStyle = '#f7f3ff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let s2 = 1; s2 <= 6; s2++) { const u = s2 / 6; ctx.lineTo(a[0] + (b[0] - a[0]) * u + (s2 < 6 ? (hash2(s2, Math.floor(T2)) - 0.5) * 22 : 0), a[1] + (b[1] - a[1]) * u); } ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * k; ctx.drawImage(sprite('flash', 255, 250, 255, 0.3), b[0] - 110, b[1] - 110, 220, 220); ctx.globalCompositeOperation = 'source-over'; } } }
      }
      ctx.globalAlpha = 1;
    }
    // the weather's tag: a small tag on the region's edge (its top edge on screen first), in a spot clear of every stack
    // badge, stack and label, so it never hides the units it is about. Far out it is just the weather's icon.
    function drawWxTags(onFoot, ppu) {
      if (!st || !st.wx) return;
      for (const w of st.wx) {
        const pool = []; for (const x of w.nodes) for (const p of wxPts(x)) { const q = project([p[0], p[1] + 0.05, p[2]]); if (q && q[0] > 4 && q[0] < vw - 4 && q[1] > 4 && q[1] < vh - 4) pool.push(q); }
        if (!pool.length) continue;
        // the name when it is close enough, or the screen roomy enough (a desktop), and there's a free spot; else the icon
        const snow = w.kind === 'snow'; let far = ppu < 12 && !(vw >= 700 && vh >= 380), spot = null, txt, tw, th;
        // candidates: the region's top edge, then its bottom, left and right edges, then the rest of it
        const byY = pool.slice().sort((a, b) => a[1] - b[1]), byX = pool.slice().sort((a, b) => a[0] - b[0]), n = byY.length;
        const cand = [byY[0], byY[1], byY[2], byY[n - 1], byY[n - 2], byX[0], byX[n - 1], byX[1], byX[n - 2]];
        for (let k = 1; k < 10; k++) cand.push(byY[Math.floor(k * n / 10)]);
        for (const icon of far ? [true] : [false, true]) { far = icon; txt = icon ? (WXICON[w.kind] || '☂') : `${WXICON[w.kind] || '☂'} ${w.name.toUpperCase()}`;
        ctx.font = `800 ${icon ? 14 : 12}px ${FONT}`; tw = icon ? 26 : ctx.measureText(txt).width + 16; th = icon ? 26 : 22;
        // (on the edge itself first, then just outside it: above, beside, below)
        for (const [ox, oy] of [[0, 0], [0, -th - 6], [tw * 0.6 + 8, 0], [-tw * 0.6 - 8, 0], [0, th + 6]]) { for (const q of cand) { if (!q) continue; const cx = clamp(q[0] + ox, tw / 2 + 4, vw - tw / 2 - 4), cy = clamp(q[1] - th * 0.3 + oy, th / 2 + 4, vh - th / 2 - 4), box = [cx - tw / 2, cy - th / 2, cx + tw / 2, cy + th / 2]; if (!overlaps(box, 3) && !onFoot(box, { x: -1 })) { spot = { cx, cy, box }; break; } } if (spot) break; }
        if (spot) break; }
        // no free spot: the icon alone at the top edge, under the badges (they are drawn after it)
        if (!spot) { const q = byY[0], cx = clamp(q[0], 17, vw - 17), cy = clamp(q[1], 17, vh - 17); spot = { cx, cy, box: [cx - 13, cy - 13, cx + 13, cy + 13] }; }
        placed.push(spot.box);
        rr(spot.box[0], spot.box[1], tw, th, th / 2); ctx.fillStyle = snow ? 'rgba(236,242,252,.93)' : 'rgba(22,30,40,.9)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = snow ? '#8fa8c8' : '#9fb7cf'; ctx.stroke();
        ctx.fillStyle = snow ? '#1d2a3c' : '#e4eef8'; ctx.fillText(txt, spot.cx, spot.cy + 0.5);
      }
    }
    // the attacker's own orders, as chinagraph arrows on the map (decoys dashed in brass)
    // the codebreakers' reveal: every intercept station pulses and sends radio waves toward the enemy (ui.cb, set by
    // the dock for a few seconds; only transforms of a few arcs a frame)
    function drawCodebreak() {
      const cb = ui.cb; if (!cb) return; const age = (performance.now() - cb.t0) / 1000; if (age > cb.dur) return;
      const fade = Math.min(1, age * 3, (cb.dur - age) * 2);
      for (const s of cb.st) {
        const a = project(ptOf(s.x)); if (!a) continue; const b = s.aim != null ? project(ptOf(s.aim)) : null;
        const ang = b ? Math.atan2(b[1] - a[1], b[0] - a[0]) : -Math.PI / 2, col = s.mine ? '127,208,240' : '240,162,58';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 3; i++) { const k = (age * 0.9 + i / 3) % 1, r = 10 + k * 60; ctx.strokeStyle = `rgba(${col},${(1 - k) * 0.9 * fade})`; ctx.beginPath(); ctx.arc(a[0], a[1] - 8, r, ang - 0.6, ang + 0.6); ctx.stroke(); }
        const p = 0.5 + 0.5 * Math.sin(age * 9); ctx.fillStyle = `rgba(${col},${0.35 + 0.4 * p * fade})`; ctx.beginPath(); ctx.arc(a[0], a[1] - 8, 7 + 4 * p, 0, TAU); ctx.fill();
      }
    }
    function drawOrders() {
      const list = (ui.orders || []).concat(ui.intents || []);
      if (!list.length) return;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const o of list) {
        const A = ptOf(o.from), B = ptOf(o.to), L = Math.hypot(B[0] - A[0], B[2] - A[2]), lift = Math.min(1.3, 0.2 + L * 0.22), sp = [];
        for (let i = 0; i <= 28; i++) { const u = 0.06 + 0.86 * i / 28, pp = project([A[0] + (B[0] - A[0]) * u, Math.max(A[1], 0) + (Math.max(B[1], 0) - Math.max(A[1], 0)) * u + Math.sin(u * Math.PI) * lift + 0.06, A[2] + (B[2] - A[2]) * u]); if (pp) sp.push(pp); }
        if (sp.length < 4) continue;
        // a cracked order's arrow draws itself across the map (the codebreakers' reveal); its tag waits for the end
        const grow = o.grow ? Math.max(0, Math.min(1, (performance.now() - o.grow) / 750)) : 1;
        if (grow < 1) { if (grow <= 0) continue; sp.length = Math.min(sp.length, Math.max(4, Math.ceil(sp.length * grow))); }
        // simultaneous rounds: your own plan (your colour), enemy orders your codebreakers cracked (blue, dashed) and
        // yours the enemy cracked (SEEN)
        const col = o.cracked ? '#3fb6e0' : o.seen ? '#f0a23a' : o.mine ? (o.col || '#e8c060') : o.intent ? o.col : o.decoy ? '#e8c878' : o.loose ? '#a77cff' : '#d9483a';
        ctx.beginPath(); sp.forEach((pp, i) => i ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1])); ctx.strokeStyle = 'rgba(10,12,12,.72)'; ctx.lineWidth = o.decoy || o.intent ? 6 : 8; ctx.stroke();
        if (o.decoy || o.intent || o.cracked || o.seen) { ctx.setLineDash(o.intent ? [14, 7] : o.cracked || o.seen ? [12, 6] : [9, 8]); ctx.lineDashOffset = -t * 18; }
        ctx.strokeStyle = col; ctx.lineWidth = o.decoy ? 3 : 4.5; ctx.stroke(); ctx.setLineDash([]);
        const a = sp[sp.length - 1], b0 = sp[sp.length - 4], ang = Math.atan2(a[1] - b0[1], a[0] - b0[0]);
        ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(ang) * 10, a[1] + Math.sin(ang) * 10); ctx.lineTo(a[0] + Math.cos(ang + 2.5) * 14, a[1] + Math.sin(ang + 2.5) * 14); ctx.lineTo(a[0] + Math.cos(ang - 2.5) * 14, a[1] + Math.sin(ang - 2.5) * 14); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff8e4'; ctx.stroke();
        arrowLines.push({ sp, o });   // (a tap on the arrow explains it: arrowAt)
        // its tag says what kind of arrow it is (or, for your own moves, how many units); placed later, once the stack
        // badges have taken their places. Far out on a phone a kind's tag keeps its word and drops its count.
        const txt = grow < 1 ? '' : o.cracked ? `🔓 INTERCEPTED ${o.n || ''}`.trim() : o.seen ? `👁 SEEN ${o.n || ''}`.trim() : o.decoy ? '🎭 DECOY' : o.intent ? `⚠ FORECAST ${o.n || ''}`.trim() : String(o.n || ''); if (txt) orderTags.push({ sp, txt, col, o, decoy: !!(o.decoy || o.cracked || o.seen || o.intent), far: o.cracked ? '🔓 INTERCEPTED' : o.seen ? '👁 SEEN' : o.intent ? '⚠ FORECAST' : '🎭 DECOY' });
      }
    }
    // the orders' tags: on the arrow if that spot is free, else pushed off to one side with a leader line to the arrow,
    // never over a stack badge or a stack's models. A count is a square paper tag (a badge is round), and far out it is
    // left off (the dock lists every order, and the arrows say enough); a decoy's tag shrinks to a small D but shows.
    const orderTags = [], arrowLines = [], tagHits = [];
    // what arrow (or arrow tag) is under a screen point: tags first (a 44 px target around each), then within 12 px of a
    // line. Returns the arrow's ui entry ({ kind, from, to, ... }) or null.
    function arrowAt(sx, sy, linesToo) {
      let best = null, bd = 1e9;
      for (const h of tagHits) { const b = h.box, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, hw = Math.max(22, (b[2] - b[0]) / 2), hh = Math.max(22, (b[3] - b[1]) / 2); if (Math.abs(sx - cx) <= hw && Math.abs(sy - cy) <= hh) { const d = Math.hypot((sx - cx) / hw, (sy - cy) / hh); if (d < bd) { bd = d; best = h.o; } } }
      if (best || !linesToo) return best;
      bd = 12;
      for (const a of arrowLines) for (let i = 1; i < a.sp.length; i++) { const p = a.sp[i - 1], q = a.sp[i], dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((sx - p[0]) * dx + (sy - p[1]) * dy) / L2)), d = Math.hypot(sx - p[0] - dx * k, sy - p[1] - dy * k); if (d < bd) { bd = d; best = a.o; } }
      return best;
    }
    // does a tap land in a stack's own badge (its real box, not the 44 px zone around it)?
    const onBadge = (sx, sy) => hits.some(h => sx >= h.box[0] && sx <= h.box[2] && sy >= h.box[1] && sy <= h.box[3]);
    function placeOrderTags(onFoot) {
      const far = uPx > 1 / 12 && !(vw >= 700 && vh >= 380);
      for (const g of orderTags) {
        if (far && !g.decoy) continue;
        const txt = far && g.decoy ? g.far || 'D' : g.txt, fs = far ? 11 : 12; ctx.font = `800 ${fs}px ${FONT}`;
        const w2 = ctx.measureText(txt).width + (far ? 9 : 12), h2 = far ? 17 : 20, L = g.sp.length;
        let best = null;
        for (const u of [0.5, 0.36, 0.64, 0.22, 0.78]) {
          const i = Math.round(u * (L - 1)), m = g.sp[i], a = g.sp[Math.max(0, i - 1)], b = g.sp[Math.min(L - 1, i + 1)];
          let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          for (const off of [0, 22, -22, 36, -36, 52, -52]) {
            const cx = m[0] + nx * off, cy = m[1] + ny * off, box = [cx - w2 / 2, cy - h2 / 2, cx + w2 / 2, cy + h2 / 2];
            if (box[0] < 2 || box[2] > vw - 2 || box[1] < 2 || box[3] > vh - 2) continue;
            if (!overlaps(box, 2) && !onFoot(box, { x: -1 })) { best = { cx, cy, box, m, off }; break; }
          }
          if (best) break;
        }
        if (!best) { if (!g.decoy) continue; const m = g.sp[L >> 1]; best = { cx: m[0], cy: m[1], box: [m[0] - w2 / 2, m[1] - h2 / 2, m[0] + w2 / 2, m[1] + h2 / 2], m, off: 0 }; }
        placed.push(best.box); tagHits.push({ box: best.box, o: g.o });
        if (best.off) { ctx.beginPath(); ctx.moveTo(best.m[0], best.m[1]); ctx.lineTo(best.cx, best.cy); ctx.strokeStyle = 'rgba(10,12,12,.75)'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = g.col; ctx.lineWidth = 1.4; ctx.stroke(); ctx.beginPath(); ctx.arc(best.m[0], best.m[1], 2.6, 0, TAU); ctx.fillStyle = g.col; ctx.fill(); }
        rr(best.box[0], best.box[1], w2, h2, g.decoy ? h2 / 2 : 3); ctx.fillStyle = g.decoy ? '#2a2416' : '#fff6e0'; ctx.fill(); ctx.lineWidth = g.decoy ? 1.5 : 2; ctx.strokeStyle = g.col; ctx.stroke(); ctx.fillStyle = g.decoy ? g.col : '#8e1f14'; ctx.fillText(txt, best.cx, best.cy + 0.5);
      }
      orderTags.length = 0;
    }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0; placed.length = 0; arrowLines.length = 0; tagHits.length = 0;
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.42, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(3,6,5,0)'); vignette.addColorStop(1, 'rgba(3,6,5,0.45)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      if (!st || !vis) return;
      ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), ppu = 1 / uPx;
      drawWeather(); drawOrders(); drawCodebreak(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // 1. stack badges first (they are what you tap)
      const badges = [];
      // every stack's foot is kept clear: a badge never sits on another stack's models, so a tap there is unambiguous
      // (nor on the spot where any other place's army would stand, which is where people tap a place)
      const feet = []; for (const d of drawn) { if (d.tok || !E.tot(d.g.u)) continue; const f = project(d.P); if (f) feet.push([f[0] - 11, f[1] - 13, f[0] + 11, f[1] + 5, d.x]); }
      for (let x = 0; x < N.length; x++) { if (groupsAt(x).length) continue; const f = project(ptOf(x)); if (f && f[0] > -20 && f[0] < vw + 20 && f[1] > -20 && f[1] < vh + 20) feet.push([f[0] - 7, f[1] - 7, f[0] + 7, f[1] + 7, x]); }
      const onFoot = (b, me) => feet.some(f => f[4] !== me.x && b[0] < f[2] && b[2] > f[0] && b[1] < f[3] && b[3] > f[1]);
      for (const d of drawn) {
        if (d.tok) continue; const x = d.x, n = E.tot(d.g.u); if (!n) continue;
        const top = project([d.P[0], d.sp.top + 0.03, d.P[2]]), foot = project(d.P); if (!top || !foot) continue;
        const mine = viewer.includes(d.pw), fs = clamp(ppu * 0.13, 11, 15), txt = String(n) + (E.tot(d.g.c) ? '+' + E.tot(d.g.c) : '') + (d.g.a ? ' ★' + d.g.a : ''), w = Math.max(fs * 1.5, fs * 0.6 * txt.length + fs * 0.9) + (mine ? fs * 0.85 : 0), h = fs * 1.35;
        let bx = top[0], by = top[1] - h * 0.55 - 3; let box = [bx - w / 2, by - h / 2, bx + w / 2, by + h / 2];
        if (overlaps(box, 1) || onFoot(box, d)) { for (const [dx, dy] of [[0, -h - 2], [w * 0.6, -h * 0.6], [-w * 0.6, -h * 0.6], [w * 0.85, 0], [-w * 0.85, 0], [0, -2 * h - 4], [w, -h], [-w, -h], [w * 1.3, 0], [-w * 1.3, 0], [w * 1.2, -2 * h], [-w * 1.2, -2 * h], [0, -3 * h - 6]]) { const b2 = [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy]; if (!overlaps(b2, 1) && !onFoot(b2, d)) { box = b2; bx += dx; by += dy; break; } } }
        placed.push(box); badges.push({ d, x, n, txt, mine, bx, by, w, h, fs, foot, moved: bx !== top[0] || by !== top[1] - h * 0.55 - 3 });
        hits.push({ id: x, box, fx: foot[0], fy: foot[1], rx: Math.max(9, Math.min(d.sp.r * ppu * 0.8, 46)), ry: Math.max(8, Math.min(d.sp.r * ppu * 0.5, 30)) });
      }
      // 1b. the orders' tags and the weather's tag: after the badges, so they find room around them
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; placeOrderTags(onFoot); drawWxTags(onFoot, ppu);
      // 2. count tags beside each kind when close enough to read them
      const tagsOn = ppu > 30;
      if (tagsOn) for (const d of drawn) { if (d.tok) continue; for (const tg of d.sp.tags) { if (tg.n < 2) continue; const p = project(tg.P); if (!p) continue; const fs = clamp(ppu * 0.1, 11, 14), txt = '×' + tg.n; ctx.font = `800 ${fs}px ${FONT}`; const w = ctx.measureText(txt).width + 8, box = [p[0] - w / 2, p[1] - fs * 0.62, p[0] + w / 2, p[1] + fs * 0.62]; if (overlaps(box, 0)) continue; placed.push(box); rr(box[0], box[1], w, fs * 1.24, 4); ctx.fillStyle = 'rgba(10,14,12,.82)'; ctx.fill(); ctx.fillStyle = '#fff6dc'; ctx.fillText(txt, p[0], p[1] + 0.5); } }
      // 3. town names, then (closer in) territory and sea names, then the theater's labels
      const nameAt = (Pt, txt, fs, weight, color, pri, dotCol, italic) => {
        const p = project(Pt); if (!p || p[0] < -60 || p[0] > vw + 60 || p[1] < -20 || p[1] > vh + 20) return;
        ctx.font = `${italic ? 'italic ' : ''}${weight} ${fs}px ${FONT}`; const w = ctx.measureText(txt).width + (dotCol ? fs : 0), y = p[1];
        let box = [p[0] - w / 2 - 2, y - fs * 0.6, p[0] + w / 2 + 2, y + fs * 0.6];
        if (overlaps(box, 1)) { if (pri > 0) return; const b2 = [box[0], box[1] + fs * 1.15, box[2], box[3] + fs * 1.15]; if (overlaps(b2, 1)) return; box = b2; }
        placed.push(box); const cy = (box[1] + box[3]) / 2, tx = (box[0] + box[2]) / 2 + (dotCol ? fs * 0.5 : 0);
        ctx.lineWidth = Math.max(2.5, fs * 0.28); ctx.strokeStyle = 'rgba(6,9,8,.82)'; ctx.strokeText(txt, tx, cy + 0.5); ctx.fillStyle = color; ctx.fillText(txt, tx, cy + 0.5);
        if (dotCol) { const dx = tx - ctx.measureText(txt).width / 2 - fs * 0.55; ctx.beginPath(); ctx.arc(dx, cy, fs * 0.3, 0, TAU); ctx.fillStyle = dotCol; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
      };
      for (let x = 0; x < NL; x++) { const n = N[x]; if (!n.vc) continue; const o = vis[x].o, c = SC.townXZ[x], fs = clamp(ppu * 0.14, 10, 14) * (n.cap ? 1.1 : 1); nameAt([c[0], hAt(c[0], c[1]) - 0.02, c[1] + townR(W, n) + 0.08], '★ ' + n.vc.toUpperCase(), fs, 800, '#ffe9a8', 0, COL(o)); }
      if (ppu > 26) for (let x = 0; x < N.length; x++) { const n = N[x], Pp = ptOf(x), hasU = groupsAt(x).length; const fs = clamp(ppu * 0.11, 10, 13); nameAt([Pp[0], Pp[1], Pp[2] + (hasU ? 0.38 : 0)], n.sea ? n.name : n.name + (ppu > 60 && n.value ? ' ' + n.value : ''), fs, n.sea ? 600 : 700, n.sea ? 'rgba(200,228,240,.85)' : 'rgba(244,238,222,.94)', 1, null, n.sea); }
      for (const s of SEAS) { const p = project(s.P); if (!p) continue; const fs = clamp(ppu * 0.16, 11, 17); ctx.font = `italic 600 ${fs}px ${FONT}`; const w = ctx.measureText(s.n).width; const box = [p[0] - w / 2, p[1] - fs / 2, p[0] + w / 2, p[1] + fs / 2]; if (overlaps(box, 4)) continue; placed.push(box); ctx.fillStyle = s.n[1] === ' ' ? 'rgba(236,230,210,.45)' : 'rgba(200,225,240,.5)'; ctx.fillText(s.n, p[0], p[1]); }
      // 4. the badges themselves
      const srcs = new Set(ui.sources || []);
      for (const b of badges) {
        const col = COL(b.d.pw), x0 = b.bx - b.w / 2, y0 = b.by - b.h / 2, isSel = ui.sel === b.x && b.mine;
        ctx.strokeStyle = 'rgba(8,10,10,.55)'; ctx.lineWidth = 1.5; if (b.moved) { ctx.beginPath(); ctx.moveTo(b.bx, b.by + b.h / 2); ctx.lineTo(b.foot[0], b.foot[1] - 3); ctx.stroke(); }
        if (srcs.has(b.x) && b.mine && !isSel) { ctx.setLineDash([4, 3]); ctx.lineDashOffset = -t * 12; rr(x0 - 4, y0 - 4, b.w + 8, b.h + 8, (b.h + 8) / 2); ctx.strokeStyle = `rgba(255,214,94,${0.55 + 0.45 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]); }
        if (isSel) { ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = 10 + pulse * 6; }
        rr(x0, y0, b.w, b.h, b.h / 2); ctx.fillStyle = col; ctx.fill(); ctx.shadowBlur = 0;
        ctx.lineWidth = b.mine || isSel ? 2.4 : 1.6; ctx.strokeStyle = isSel ? '#fff6d8' : b.mine ? '#ffd75e' : 'rgba(255,255,255,.8)'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${b.fs}px ${FONT}`; ctx.fillText(b.txt, b.mine ? b.bx + b.fs * 0.38 : b.bx, b.by + 0.5);
        if (b.mine) { ctx.font = `900 ${b.fs * 0.85}px sans-serif`; ctx.fillStyle = '#ffd75e'; ctx.fillText('★', x0 + b.fs * 0.68, b.by + 0.5); }
      }
      // 5. effects: tracers, particles
      ctx.globalCompositeOperation = 'lighter';
      for (let i = tracers.length - 1; i >= 0; i--) {
        const r = tracers[i], a = (t - r.t0) / r.dur; if (a > 1.4) { tracers.splice(i, 1); continue; }
        const p = Math.min(1, a), q0 = Math.max(0, p - 0.3), Pq = u => [r.a[0] + (r.b[0] - r.a[0]) * u, r.a[1] + (r.b[1] - r.a[1]) * u + Math.sin(u * Math.PI) * r.arc, r.a[2] + (r.b[2] - r.a[2]) * u];
        const s0 = project(Pq(q0)), s1 = project(Pq(p)); if (!s0 || !s1) continue;
        ctx.globalAlpha = a > 1 ? (1.4 - a) / 0.4 : 1; const lw = clamp(s1[2] * 0.02, 1.6, 4); ctx.lineCap = 'round';
        ctx.strokeStyle = r.h ? 'rgba(255,150,60,.45)' : 'rgba(255,220,150,.3)'; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = r.aa ? 'rgba(255,240,140,1)' : r.h ? 'rgba(255,214,120,1)' : 'rgba(255,236,190,.75)'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        if (a < 1) ctx.drawImage(sprite('flash', 255, 214, 140, 0.25), s1[0] - lw * 2.5, s1[1] - lw * 2.5, lw * 5, lw * 5); ctx.globalAlpha = 1;
      }
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.2, q.s * p[2]);
        if (q.kind === 'flash') { ctx.globalAlpha = 1 - k; const rr2 = r * (0.7 + k); ctx.drawImage(sprite('flash', 255, 214, 140, 0.25), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'fire') { ctx.globalAlpha = (1 - k) * 0.9; const rr2 = r * (0.8 + k * 1.2); ctx.drawImage(sprite('fire', 255, 130, 40, 0.35), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffd88a'; ctx.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4); }
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.5, q.s * p[2]);
        if (q.kind === 'smoke' || q.kind === 'haze') { ctx.globalAlpha = (q.kind === 'haze' ? 0.35 : 0.6) * Math.min(1, k * 6) * (1 - k); const rr2 = r * (1 + k * 2.2); ctx.drawImage(sprite('smoke', 70, 68, 66, 0.4), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'dust') { ctx.globalAlpha = 0.45 * (1 - k); const rr2 = r * (1 + k * 1.5); ctx.drawImage(sprite('dust', 200, 180, 140, 0.35), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'foam') { ctx.globalAlpha = 0.6 * (1 - k); const rr2 = r * (1 + k * 2); ctx.drawImage(sprite('foam', 245, 250, 255, 0.3), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'debris') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#2a2018'; ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
        else if (q.kind === 'drop') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#e6f4ff'; ctx.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4); }
        else if (q.kind === 'ring') { const c = []; for (let s = 0; s <= 24; s++) { const a = s / 24 * TAU, pp = project([q.P[0] + Math.cos(a) * q.s * (0.2 + k), q.P[1], q.P[2] + Math.sin(a) * q.s * (0.2 + k)]); if (pp) c.push(pp); } ctx.globalAlpha = 0.7 * (1 - k); ctx.strokeStyle = '#fff0c8'; ctx.lineWidth = 2.5 * (1 - k) + 0.5; ctx.beginPath(); c.forEach((pp, s) => s ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1])); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      // 6. markers over the places you can tap: drawn above everything
      // a pin never sits on a stack badge (the badge is what you read and tap): it steps aside with a leader line to
      // its place, and a tap on the pin itself picks that place
      const bBoxes = badges.map(b => [b.bx - b.w / 2, b.by - b.h / 2, b.bx + b.w / 2, b.by + b.h / 2]), pinBoxes = [];
      const hitsAny = (r, pad) => bBoxes.concat(pinBoxes).some(q => r[0] < q[2] + pad && r[2] > q[0] - pad && r[1] < q[3] + pad && r[3] > q[1] - pad);
      const pin = (x, col, glyph, smallPin) => { const Pp = ptOf(x), p = project([Pp[0], Pp[1] + 0.05, Pp[2]]); if (!p) return null; const r = smallPin ? 8 : 11, y0 = p[1] - (smallPin ? 18 : 24), d = r * 2 + 8;
        let px = p[0], py = y0;
        for (const [dx, dy] of [[0, 0], [d, 6], [-d, 6], [0, -r * 2 - 10], [d * 1.7, 10], [-d * 1.7, 10], [d, -r * 2], [-d, -r * 2]]) { const b2 = [p[0] + dx - r, y0 + dy - r, p[0] + dx + r, y0 + dy + r + 10]; if (!hitsAny(b2, 1)) { px = p[0] + dx; py = y0 + dy; break; } }
        const box = [px - r, py - r, px + r, py + r + 10]; pinBoxes.push(box); hits.push({ id: x, box, fx: -1e4, fy: -1e4, rx: 1, ry: 1 });
        const moved = px !== p[0] || py !== y0, y = py - pulse * 3;
        if (moved) { ctx.beginPath(); ctx.moveTo(px, y + r); ctx.lineTo(p[0], p[1]); ctx.strokeStyle = 'rgba(8,10,10,.7)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke(); ctx.beginPath(); ctx.arc(p[0], p[1], 3.2, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff8e4'; ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(px, y + r + 10); ctx.lineTo(px - 7, y + r - 2); ctx.lineTo(px + 7, y + r - 2); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
        ctx.beginPath(); ctx.arc(px, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff8e4'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${smallPin ? 11 : 13}px ${FONT}`; ctx.fillText(glyph, px, y + 1); return { x: px, y: py, r, p }; };
      const PIN = { attack: ['#d93a2b', '⚔'], take: ['#e2702a', '⚑'], load: ['#2a8fc4', '⇣'], unload: ['#2a8fc4', '⇡'], raid: ['#c4502a', '✸'], move: ['#c99a2e', '➜'], loose: ['#8a5cd6', '?'], order: ['#d93a2b', '✎'], decoy: ['#b08a2e', '✎'], react: ['#3e8f5a', '➜'], full: ['#6f6a5a', '⊘'], bombard: ['#d9822a', '💥'] };
      if (ui.dests) for (const d of ui.dests) { const pp = PIN[d.type] || PIN.move; pin(d.to, pp[0], pp[1], ui.dests.length > 8 && d.type === 'move'); }
      if (ui.marks) for (const x of ui.marks) pin(x, ui.markGlyph ? (ui.markCol || '#c99a2e') : '#c99a2e', ui.markGlyph || '✚', ui.marks.length > 6);
      // what the intercept told the defender: targets (with the size when known), where attacks start, suspects
      if (ui.intel) for (const it of ui.intel) {
        const col = it.kind === 'target' ? '#d93a2b' : it.kind === 'from' ? '#e2702a' : it.kind === 'decoy' ? '#6f6a5a' : '#8a7f62';
        const pn = pin(it.x, col, it.kind === 'target' ? '⚔' : it.kind === 'from' ? '◎' : it.kind === 'decoy' ? '✕' : '?', it.kind === 'from');
        // its words (the size, the kind of troops): above the pin, or beside it, clear of badges and other pins; far out
        // on a crowded map they wait for a closer look (the telegram and the dock say the same)
        if (it.text && pn) { ctx.font = `800 11px ${FONT}`; const w2 = ctx.measureText(it.text).width + 10; let at = null;
          for (const [cx, cy] of [[pn.x, pn.y - pn.r - 11], [pn.x + pn.r + w2 / 2 + 4, pn.y], [pn.x - pn.r - w2 / 2 - 4, pn.y], [pn.p[0], pn.p[1] + 14]]) { const b2 = [cx - w2 / 2, cy - 8, cx + w2 / 2, cy + 8]; if (b2[0] > 2 && b2[2] < vw - 2 && b2[1] > 2 && b2[3] < vh - 2 && !hitsAny(b2, 1)) { at = [cx, cy, b2]; break; } }
          if (!at && ppu >= 26) at = [pn.x, pn.y - pn.r - 11, null];
          if (at) { if (at[2]) pinBoxes.push(at[2]); const y = at[1] - pulse * 3; rr(at[0] - w2 / 2, y - 8, w2, 16, 8); ctx.fillStyle = 'rgba(12,14,12,.88)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = '#fff1d6'; ctx.fillText(it.text, at[0], y + 0.5); } }
      }
      // barbed wire (stays for the game, works for the side that built it) and the minefields this side knows of
      if (st.wire) for (let x = 0; x < NL; x++) { const tm = st.wire[x]; if (!tm) continue; const Pp = ptOf(x), u = UK() * 1.05, c = []; for (let k = 0; k <= 36; k++) { const a = k / 36 * TAU, rr2 = u * (k % 2 ? 0.92 : 1.08), q = project([Pp[0] + Math.cos(a) * rr2, Math.max(0, hAt(Pp[0] + Math.cos(a) * rr2, Pp[2] + Math.sin(a) * rr2)) + 0.02, Pp[2] + Math.sin(a) * rr2]); if (q) c.push(q); }
        if (c.length > 4) { const col = tm === 'axis' ? '#c9d2da' : '#f0b8a8'; ctx.beginPath(); c.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.strokeStyle = 'rgba(10,10,10,.75)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
          const q = c[Math.floor(c.length * 0.75)]; if (ppu > 14) { ctx.font = `800 11px ${FONT}`; rr(q[0] - 19, q[1] - 8, 38, 16, 8); ctx.fillStyle = 'rgba(16,16,14,.88)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = col; ctx.fillText('WIRE', q[0], q[1] + 0.5); } } }
      if (ui.mines) for (const m of ui.mines) pin(m.at, m.own ? '#6f7f8f' : '#b8432f', '✷', false);
      // intercept stations (they go with their territory, like factories)
      if (st.stn) for (let x = 0; x < NL; x++) if (st.stn[x]) pin(x, '#2f7fa8', '📡', ppu < 14);
      // a territory dug in for this turn: a ring of sandbags and +1
      if (st.sig && st.sig.dig != null && N[st.sig.dig]) { const Pp = ptOf(st.sig.dig), u = UK() * 1.3, c = []; for (let k = 0; k <= 28; k++) { const a = k / 28 * TAU, q = project([Pp[0] + Math.cos(a) * u, Math.max(0, hAt(Pp[0] + Math.cos(a) * u, Pp[2] + Math.sin(a) * u)) + 0.02, Pp[2] + Math.sin(a) * u]); if (q) c.push(q); }
        if (c.length > 4) { ctx.beginPath(); c.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.strokeStyle = 'rgba(20,16,8,.7)'; ctx.lineWidth = 7; ctx.stroke(); ctx.setLineDash([6, 3]); ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 4.5; ctx.stroke(); ctx.setLineDash([]);
          const q = c[Math.floor(c.length * 0.25)]; ctx.font = `800 12px ${FONT}`; rr(q[0] - 22, q[1] - 9, 44, 18, 9); ctx.fillStyle = '#d8b25a'; ctx.fill(); ctx.fillStyle = '#1d1606'; ctx.fillText('⛏ +1', q[0], q[1] + 0.5); } }
      // 6b. someone else's move, before it happens: where from, the way, and where to
      if (aim) {
        const k = Math.min(1, (t - aim.t0) / 0.45), sp = []; for (let i = 0; i < aim.r.length; i++) { if (i / (aim.r.length - 1) > k) break; const q = aim.r[i], pp = project([q[0], Math.max(0, gAt(q[0], q[1])) + 0.04, q[1]]); if (pp) sp.push(pp); }
        if (sp.length > 1) {
          const col = COL(aim.pw); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); sp.forEach((pp, i) => i ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1])); ctx.strokeStyle = 'rgba(8,10,10,.7)'; ctx.lineWidth = 8; ctx.stroke();
          ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.stroke(); ctx.setLineDash([]);
          const a = sp[sp.length - 1], b0 = sp[Math.max(0, sp.length - 4)], ang = Math.atan2(a[1] - b0[1], a[0] - b0[0]);
          if (k >= 1) { ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(ang) * 9, a[1] + Math.sin(ang) * 9); ctx.lineTo(a[0] + Math.cos(ang + 2.5) * 13, a[1] + Math.sin(ang + 2.5) * 13); ctx.lineTo(a[0] + Math.cos(ang - 2.5) * 13, a[1] + Math.sin(ang - 2.5) * 13); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff8e4'; ctx.stroke(); }
          const o = sp[0]; ctx.beginPath(); ctx.arc(o[0], o[1], 9 + pulse * 3, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = '#fff8e4'; ctx.stroke();
        }
      }
      // 7. floating words
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const p = project([l.P[0], l.P[1] + 0.35, l.P[2]]); if (!p) continue; const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] - 22 - 18 * k);
        ctx.font = `800 ${l.big ? 21 : 15}px ${FONT}`; const w = ctx.measureText(l.text).width + 22;
        ctx.fillStyle = 'rgba(10,14,12,.88)'; rr(-w / 2, l.big ? -17 : -13, w, l.big ? 34 : 26, 5); ctx.fill(); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1); ctx.restore();
      }
    }

    // ---------- input ----------
    // a tap: on a stack's badge, or close around the foot of its models, picks that stack's place; anywhere else
    // the ray from the eye picks the land or sea under the finger. The nearest candidate wins.
    function hit(sx, sy) {
      let best = null, bs = 1, bestRim = false;
      for (const h of hits) {
        // a badge or pin takes taps over at least 44 x 44 px around its centre (the nearest one wins where they meet)
        const b = h.box, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, hw = Math.max(22, (b[2] - b[0]) / 2 + 3), hh = Math.max(22, (b[3] - b[1]) / 2 + 3); let sc = 9;
        let fr = false; if (Math.abs(sx - cx) <= hw && Math.abs(sy - cy) <= hh) { const core = 0.5 * Math.hypot((sx - cx) / Math.max(8, (b[2] - b[0]) / 2), (sy - cy) / Math.max(8, (b[3] - b[1]) / 2)), rim = 0.9 + 0.064 * Math.hypot((sx - cx) / hw, (sy - cy) / hh); sc = Math.min(core, rim); fr = rim < core; }
        const e = Math.hypot((sx - h.fx) / h.rx, (sy - (h.fy - h.ry * 0.3)) / h.ry); if (e < 1) { const fs2 = 0.12 + 0.75 * Math.min(1, Math.hypot(sx - h.fx, sy - h.fy + 3) / 30); if (fs2 < sc) { sc = fs2; fr = false; } } // the nearest stand wins, big stack or small
        if (sc < bs) { bs = sc; best = h; bestRim = fr; }
      }
      // a tap in a badge's outer rim, right on another place's own spot (where its army would stand), is that place's
      if (best && bestRim) { const g0 = pick(sx, sy), g = g0 ? W.at(g0[0], g0[2]) : -1; if (g >= 0 && g !== best.id) { const q = project(ptOf(g)); if (q && Math.hypot(q[0] - sx, q[1] - sy) < 20) return g; } }
      if (best) return best.id;
      const p = pick(sx, sy); if (!p) return -1; return W.at(p[0], p[2]);
    }
    // Skip: while someone else's moves play, a tap on the map (or the button) races through them
    const skipBtn = document.createElement('button'); skipBtn.className = 'skipBtn hidden'; skipBtn.type = 'button'; skipBtn.textContent = 'Skip ⏩'; skipBtn.setAttribute('aria-label', 'Skip to the end of these moves'); stage.appendChild(skipBtn);
    const watchedNow = () => { const f = cur ? cur.f : queue[0] && queue[0].f; if (!f) return false; if (f.pw != null) return watching(f.pw); return !!(st && watching(st.turn)); };
    let skipShown = false; function showSkip() { const on = !skipping && (!!cur || queue.length > 0) && watchedNow(); if (on !== skipShown) { skipShown = on; skipBtn.classList.toggle('hidden', !on); } }
    const doSkip = () => { skipping = true; skipShown = false; skipBtn.classList.add('hidden'); };
    skipBtn.addEventListener('click', e => { e.stopPropagation(); doSkip(); });
    // Touch (Dec 12, 2026; Andy: "pinching and zooming on the Iron Fronts game is acting weird"): the map follows the
    // fingers directly, with no easing while they are down (easing made it lag and keep sliding after they lifted).
    // A pinch zooms around the point between the fingers (that bit of ground stays under them) and never turns or tilts
    // the map; one finger pans (the ground under it follows it); a double-tap zooms in there (at the closest zoom: back to
    // the whole map). A pinch, a pan, a finger left over after a pinch and the second tap of a double-tap are never taps
    // on a territory. A mouse still drags to turn the map (right-drag or shift-drag pans), and the wheel zooms around the
    // pointer. Turning and tilting on a phone: the ⟲ ⟳ 🎥 buttons.
    let down = null, pinch = null, lastTap = null, quiet = 0; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const ZMAX = 8;   // the closest zoom: 8 times the whole-map view (a territory fills a good part of a phone)
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); clampPan(); dirty = true; };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s = uPx, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    // the camera jumps to where it is heading (direct manipulation: no easing)
    const snap = () => { Object.assign(cam, { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz }); updateCam(0); dirty = true; };
    // where the ray through a screen point meets the level y0 (null above the horizon)
    function rayPlane(sx, sy, y0) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], d = sub([b[0] / b[3], b[1] / b[3], b[2] / b[3]], A); if (d[1] >= -1e-6) return null;
      const k = (y0 - A[1]) / d[1]; return [A[0] + d[0] * k, y0, A[2] + d[2] * k];
    }
    // the bit of ground under a screen point (the land itself, else the table's level)
    const groundUnder = (sx, sy) => pick(sx, sy) || rayPlane(sx, sy, 0.05);
    // slide the camera (no turn, no tilt) so that ground point G sits under screen point (sx, sy); moving the camera
    // sideways moves the whole view rigidly, so one step is exact (twice: the edge clamp may have stepped in)
    function anchor(G, sx, sy) {
      for (let k = 0; k < 2; k++) { snap(); const H = rayPlane(sx, sy, G[1]); if (!H) return; cam.ty.tx += G[0] - H[0]; cam.ty.tz += G[2] - H[2]; clampPan(); }
      snap();
    }
    const startPinch = () => {
      const ids = [...pts.keys()].slice(0, 2), [a, b] = ids.map(i => pts.get(i)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      cam.home = false; cam.user = 4; snap();
      pinch = { ids, d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), dist: cam.ty.dist, G: groundUnder(m[0], m[1]) };
    };
    const startPan = (sx, sy) => { cam.home = false; cam.user = 4; snap(); return groundUnder(sx, sy); };
    // a double-tap: zoom in two times around the point (from the closest zoom: back to the whole map)
    function zoomAtTap(sx, sy) {
      if (cam.ty.dist <= cam.minD * 1.05) { overview(); return; }
      snap(); const P0 = groundUnder(sx, sy), nd = clamp(cam.ty.dist / 2, cam.minD, cam.maxD), k = nd / cam.ty.dist;
      cam.home = false; cam.user = 4; cam.ty.dist = nd; if (P0) { cam.ty.tx = P0[0] + (cam.ty.tx - P0[0]) * k; cam.ty.tz = P0[2] + (cam.ty.tz - P0[2]) * k; } clampPan(); dirty = true;
    }
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      const q = local(e); pts.set(e.pointerId, q); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (pts.size === 2) { if (down) down.cancel = true; lastTap = null; down = null; startPinch(); return; }
      if (pts.size > 2) return;
      const touch = e.pointerType !== 'mouse';
      down = { x: q[0], y: q[1], lx: q[0], ly: q[1], moved: false, touch, pan: touch || e.button === 2 || e.shiftKey, t0: performance.now(), G: null };
    });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch) {
        if (!pinch.ids.every(i => pts.has(i))) return;
        const [a, b] = pinch.ids.map(i => pts.get(i)), d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        cam.home = false; cam.user = 4; cam.ty.dist = clamp(pinch.dist * pinch.d / d, cam.minD, cam.maxD);
        if (pinch.G) anchor(pinch.G, m[0], m[1]); else { clampPan(); snap(); }
        return;
      }
      if (down) {
        if (!down.moved && Math.hypot(sx - down.x, sy - down.y) > (down.touch ? 10 : 5)) { down.moved = true; if (down.pan) down.G = startPan(down.x, down.y); }
        if (down.moved) {
          if (down.pan) { if (down.G) anchor(down.G, sx, sy); else { panBy(sx - down.lx, sy - down.ly); snap(); } }
          else { const dx = sx - down.lx, dy = sy - down.ly; cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.4, 1.45); clampPan(); }
        }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 60) return; hoverT = now; hooks.hover(hit(sx, sy), sx, sy); }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (pinch) {
        if (pinch.ids.includes(e.pointerId)) {
          pinch = null; quiet = (e.timeStamp || performance.now()) + 350; lastTap = null;
          // one finger left: it carries on panning from where it is (never a tap)
          if (pts.size === 1) { const [id, q] = [...pts.entries()][0]; down = { x: q[0], y: q[1], lx: q[0], ly: q[1], moved: true, touch: true, pan: true, t0: 0, cancel: true, G: startPan(q[0], q[1]) }; }
          else down = null;
        }
        return;
      }
      if (pts.size) return;
      const d = down; down = null;
      if (!d || d.cancel || e.type === 'pointercancel') return;
      if (d.moved) { quiet = (e.timeStamp || performance.now()) + 350; lastTap = null; if (d.pan) snap(); return; }
      if (skipShown) { doSkip(); return; }
      const [sx, sy] = local(e), now = e.timeStamp || performance.now();   // (the event's own time: a slow frame after the first tap must not stretch a double-tap)
      // the second tap of a double-tap zooms in instead (not while placing units, where taps on a factory add one each)
      if (d.touch && lastTap && now - lastTap.t < (root.IF_DBL_MS || 360) && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 32 && !(hooks.dblTapOK && !hooks.dblTapOK())) { lastTap = null; quiet = now + 350; zoomAtTap(sx, sy); return; }
      lastTap = d.touch ? { t: now, x: sx, y: sy } : null;
      if (now < quiet) return;
      // a tap on an arrow's tag explains the arrow (a stack's own badge still wins)
      if (hooks.onArrow) { const ar = arrowAt(sx, sy, false); if (ar && !onBadge(sx, sy)) { hooks.onArrow(ar, sx, sy); return; } }
      hooks.onTap && hooks.onTap(hit(sx, sy), sx, sy, performance.now() - d.t0 > 550);
    };
    ov.addEventListener('pointerup', up);
    ov.addEventListener('pointercancel', up);
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hooks.hover && hooks.hover(-1); });
    ov.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = local(e); snap(); const G = groundUnder(sx, sy); cam.home = false; cam.user = 4; cam.ty.dist = clamp(cam.ty.dist * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)), cam.minD, cam.maxD); if (G) anchor(G, sx, sy); else { clampPan(); snap(); } }, { passive: false });
    const onResize = () => resize(); root.addEventListener('resize', onResize); const ro = root.ResizeObserver ? new ResizeObserver(onResize) : null; if (ro) ro.observe(stage);
    resize(); drawReady = true; root.requestAnimationFrame(frame);
    const overview = () => { cam.home = true; cam.user = 0; fit(false); };
    return {
      cam, setState, busy, resize, sync, overview, mode: '3d',
      focusNode: (x, zf) => { const Pp = ptOf(x); cam.user = 0; focusXZ(Pp[0], Pp[2], zf ? cam.fitDist / zf : 0); },
      zoom: f => zoomTo(cam.ty.dist / f), rotate: d => { cam.home = false; cam.user = 2; cam.ty.yaw += d; clampPan(); dirty = true; },
      // the tilt button: the usual raised view, a low dramatic one, and straight down
      tilt: () => { const P0 = (cam.fit && cam.fit.pitch) || defaultPitch(), opts = [P0, 0.68, 1.42], i = opts.findIndex(p => Math.abs(p - cam.ty.pitch) < 0.05); const k = (i + 1) % opts.length; cam.home = false; cam.user = 2; cam.ty.pitch = opts[k]; clampPan(); dirty = true; return k; },
      screenOf: x => { const p = project(ptOf(x)); return p ? [p[0], p[1]] : null; }, tagBoxes: () => tagHits.map(h => ({ box: h.box, kind: h.o && h.o.kind, from: h.o && h.o.from, to: h.o && h.o.to })),   // (the Codebreaker school points at places and arrow tags)
      hitAt: hit, arrowAt, onStack: (sx, sy) => { const g = pick(sx, sy); const id = hit(sx, sy), ground = g ? W.at(g[0], g[2]) : -1; return { id, ground, stack: id !== ground }; }, freeze: on => { frozen = !!on; },
      skip: doSkip, skipping: () => skipping, dispose() { alive = false; skipBtn.remove(); root.removeEventListener('resize', onResize); if (ro) ro.disconnect(); ov.remove(); const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); },
      _debug: { tags: () => tagHits.map(h => ({ box: h.box, kind: h.o && h.o.kind, from: h.o && h.o.from, to: h.o && h.o.to })), aim: () => aim ? { to: aim.to, pw: aim.pw } : null, skipShown: () => skipShown, fitFor: (y, p) => { const f = fitFor(y, p); cam.home = false; Object.assign(cam.ty, f); return f; }, step: () => cur ? { kind: cur.kind, k: curT / cur.dur, q: queue.length, t } : { q: queue.length, t }, badges: () => hits.map(h => ({ id: h.id, cx: (h.box[0] + h.box[2]) / 2, cy: (h.box[1] + h.box[3]) / 2 })), stand: x => ptOf(x), sd: SC.sdAt, ground: (x, z) => Math.max(0, gAt(x, z)), project, pick, build: root.__ifBuild, world: W, snapCam: () => { Object.assign(cam, { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz }); updateCam(0); }, parts: () => parts.length }
    };
  }

  // ======================= the 2D fallback (no WebGL): the raster map seen from above =======================
  function Flat(canvas, thId, hooks) {
    const W = World(thId), N = W.N, MP = W.MP, P = W.T.powers, stage = canvas.parentElement;
    canvas.style.display = 'block'; canvas.style.pointerEvents = 'auto'; canvas.style.touchAction = 'none';
    const ctx = canvas.getContext('2d'); let st = null, ui = {}, viewer = [], vis = null, dpr = 1, vw = 1, vh = 1, alive = true, frozen = false;
    const view = { s: 1, x: 0, y: 0 }; const base = document.createElement('canvas'); base.width = MP.GW; base.height = MP.GH; const bctx = base.getContext('2d');
    function paintBase() { const img = bctx.createImageData(MP.GW, MP.GH); for (let c = 0; c < MP.GW * MP.GH; c++) { const r = MP.rid[c], L = MP.land[c]; let col = L === 0 || L === 2 ? [38, 78, 96] : L === 1 ? [92, 90, 74] : [120, 140, 90]; if (r >= 0 && !N[r].sea && vis) { const o = hex(P[vis[r].o].hex).map(v => v * 255); col = mix([128, 140, 96], o, 0.45); } img.data.set([col[0], col[1], col[2], 255], c * 4); } bctx.putImageData(img, 0, 0); }
    const toS = (px, py) => [(px / MP.C) * view.s + view.x, (py / MP.C) * view.s + view.y];
    function fit() { view.s = fitS = Math.min(vw / MP.GW, vh / MP.GH) * 0.96; view.x = (vw - MP.GW * view.s) / 2; view.y = (vh - MP.GH * view.s) / 2; }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = r.width; vh = r.height; canvas.width = vw * dpr; canvas.height = vh * dpr; fit(); }
    let queue = 0, until = 0; const tags2 = [];
    function frame() {
      if (!alive) return; tags2.length = 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0d1310'; ctx.fillRect(0, 0, vw, vh);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(base, view.x, view.y, MP.GW * view.s, MP.GH * view.s);
      if (vis) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 12px sans-serif';
        for (const x of (ui.dests || []).map(d => d.to).concat(ui.marks || [])) { const [sx, sy] = toS(N[x].x, N[x].y); ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, 16, 0, TAU); ctx.stroke(); }
        for (let x = 0; x < N.length; x++) { const gs = vis[x].s.filter(g => E.tot(g.u)); gs.forEach((g, i) => { const [sx, sy] = toS(N[x].x, N[x].y); const bx = sx + (i - (gs.length - 1) / 2) * 26; ctx.fillStyle = P[g.pw].hex; ctx.beginPath(); ctx.arc(bx, sy, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = viewer.includes(g.pw) ? '#ffd75e' : '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(String(E.tot(g.u)), bx, sy + 0.5); if (g.a) { ctx.fillStyle = '#ffe27a'; ctx.fillText('★' + g.a, bx, sy - 17); } }); if (N[x].vc) { const [sx, sy] = toS(N[x].cx, N[x].cy); ctx.fillStyle = '#ffe9a8'; ctx.fillText('★ ' + N[x].vc, sx, sy + 18); } }
        if (ui.sel != null) { const [sx, sy] = toS(N[ui.sel].x, N[ui.sel].y); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, 20, 0, TAU); ctx.stroke(); }
        // weather, orders and intercepts, flat
        if (st && st.wx) for (const w of st.wx) for (const x of w.nodes) { const [sx, sy] = toS(N[x].x, N[x].y); ctx.fillStyle = w.kind === 'snow' ? 'rgba(240,246,255,.55)' : 'rgba(30,40,55,.45)'; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(w.kind === 'snow' ? '❄' : w.kind === 'storm' ? '⚡' : '☂', sx, sy - 14); }
        for (const o of (ui.orders || []).concat(ui.intents || [])) { const g = o.grow ? Math.max(0, Math.min(1, (performance.now() - o.grow) / 750)) : 1; if (g <= 0) continue; const [ax, ay] = toS(N[o.from].x, N[o.from].y), [bx0, by0] = toS(N[o.to].x, N[o.to].y), bx = ax + (bx0 - ax) * g, by = ay + (by0 - ay) * g; ctx.strokeStyle = o.cracked ? '#3fb6e0' : o.seen ? '#f0a23a' : o.mine ? (o.col || '#e8c060') : o.intent ? o.col : o.decoy ? '#e8c878' : '#d9483a'; ctx.lineWidth = 3; ctx.setLineDash(o.decoy || o.intent || o.cracked || o.seen ? [6, 5] : []); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
          if (g >= 1) { const txt = o.cracked ? `🔓 INTERCEPTED ${o.n || ''}`.trim() : o.seen ? `👁 SEEN ${o.n || ''}`.trim() : o.decoy ? '🎭 DECOY' : o.intent ? `⚠ FORECAST ${o.n || ''}`.trim() : String(o.n || ''), cx = (ax + bx) / 2, cy = (ay + by) / 2, w = ctx.measureText(txt).width + 10; ctx.fillStyle = 'rgba(16,20,18,.9)'; ctx.fillRect(cx - w / 2, cy - 9, w, 18); ctx.strokeStyle = ctx.fillStyle = o.cracked ? '#3fb6e0' : o.seen ? '#f0a23a' : o.intent ? (o.col || '#e8c060') : '#f3e6c0'; ctx.lineWidth = 1; ctx.strokeRect(cx - w / 2, cy - 9, w, 18); ctx.fillText(txt, cx, cy + 0.5); tags2.push({ box: [cx - w / 2, cy - 9, cx + w / 2, cy + 9], o }); } }
        if (st.wire) for (let x = 0; x < N.length; x++) if (st.wire[x]) { const [sx, sy] = toS(N[x].x, N[x].y); ctx.fillStyle = '#e8e2d0'; ctx.fillText('#WIRE', sx, sy + 22); }
        if (st.stn) for (let x = 0; x < N.length; x++) if (st.stn[x]) { const [sx, sy] = toS(N[x].x, N[x].y); ctx.fillStyle = '#7fd0f0'; ctx.fillText('📡', sx - 16, sy - 16); }
        if (ui.cb) { const age = (performance.now() - ui.cb.t0) / 1000; if (age < ui.cb.dur) for (const c of ui.cb.st) { const [sx, sy] = toS(N[c.x].x, N[c.x].y); ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const k = (age * 0.9 + i / 3) % 1; ctx.strokeStyle = `rgba(${c.mine ? '127,208,240' : '240,162,58'},${(1 - k) * 0.9})`; ctx.beginPath(); ctx.arc(sx - 16, sy - 16, 8 + k * 46, 0, TAU); ctx.stroke(); } } }
        for (const m of ui.mines || []) { const [sx, sy] = toS(N[m.at].x, N[m.at].y); ctx.fillStyle = m.own ? '#9fb0c0' : '#e0603a'; ctx.fillText('✷', sx + 16, sy - 16); }
        for (const it of ui.intel || []) { const [sx, sy] = toS(N[it.x].x, N[it.x].y); ctx.fillStyle = it.kind === 'target' ? '#d93a2b' : '#e2702a'; ctx.fillText(it.kind === 'target' ? '⚔' : '◎', sx, sy - 22); }
      }
      if (queue && performance.now() > until && !frozen) { queue = 0; if (st) { vis = N.map((_, x) => E.look(st, x)); paintBase(); } hooks.idle && hooks.idle(); }
      root.requestAnimationFrame(frame);
    }
    function setState(s, v, u) {
      const prev = st; st = s; viewer = v || []; ui = u || {}; if (!s) return;
      if (!prev || prev.gid !== s.gid || !vis) { vis = N.map((_, x) => E.look(s, x)); paintBase(); return; }
      const fresh = (s.fxq || []).filter(f => !prev.fx || f.seq > prev.fx.seq);
      if (fresh.length) { for (const f of fresh) hooks.fx && hooks.fx(f); queue = 1; until = performance.now() + 250 * fresh.length * (root.IF_TEST_SPEED || 1); }
    }
    // touch, as in 3D (Dec 12, 2026): pinch zooms around the point between the fingers, one finger (or a mouse) drags the
    // map, a double-tap zooms in; only a still tap is a tap on a territory (before, every finger lifting was a tap)
    let fitS = 1; const ZMAX = 8;
    // the map may slide until its edge is 40% of the way in (so the spot under the fingers can stay there near an edge), no further
    const lim = () => { view.s = Math.max(fitS * 0.9, Math.min(fitS * ZMAX, view.s)); const w = MP.GW * view.s, h = MP.GH * view.s; view.x = Math.min(vw * 0.4, Math.max(vw * 0.6 - w, view.x)); view.y = Math.min(vh * 0.4, Math.max(vh * 0.6 - h, view.y)); };
    const zoomAt = (sx, sy, ns) => { const mx = (sx - view.x) / view.s, my = (sy - view.y) / view.s; view.s = Math.max(fitS * 0.9, Math.min(fitS * ZMAX, ns)); view.x = sx - mx * view.s; view.y = sy - my * view.s; lim(); };
    const pts = new Map(); let down = null, pinch = null, lastTap = null, quiet = 0;
    const loc = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { const q = loc(e); pts.set(e.pointerId, q); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (pts.size === 2) { const ids = [...pts.keys()], [a, b] = ids.map(i => pts.get(i)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pinch = { ids, d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), s: view.s, mx: (m[0] - view.x) / view.s, my: (m[1] - view.y) / view.s }; down = null; lastTap = null; return; }
      if (pts.size > 2) return; down = { x: q[0], y: q[1], vx: view.x, vy: view.y, moved: false, touch: e.pointerType !== 'mouse', t0: performance.now() }; });
    canvas.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const q = loc(e); pts.set(e.pointerId, q);
      if (pinch) { if (!pinch.ids.every(i => pts.has(i))) return; const [a, b] = pinch.ids.map(i => pts.get(i)), d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; view.s = Math.max(fitS * 0.9, Math.min(fitS * ZMAX, pinch.s * d / pinch.d)); view.x = m[0] - pinch.mx * view.s; view.y = m[1] - pinch.my * view.s; lim(); return; }
      if (down) { if (!down.moved && Math.hypot(q[0] - down.x, q[1] - down.y) > (down.touch ? 10 : 5)) down.moved = true; if (down.moved) { view.x = down.vx + q[0] - down.x; view.y = down.vy + q[1] - down.y; lim(); } } });
    const up = e => { if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (pinch) { if (pinch.ids.includes(e.pointerId)) { pinch = null; quiet = (e.timeStamp || performance.now()) + 350; if (pts.size === 1) { const q = [...pts.values()][0]; down = { x: q[0], y: q[1], vx: view.x, vy: view.y, moved: true, touch: true, cancel: true }; } } return; }
      if (pts.size) return; const d = down; down = null; if (!d || d.cancel || d.moved || e.type === 'pointercancel') { if (d && d.moved) quiet = (e.timeStamp || performance.now()) + 350; return; }
      const [sx, sy] = loc(e), now = e.timeStamp || performance.now();
      if (d.touch && lastTap && now - lastTap.t < (root.IF_DBL_MS || 360) && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 32 && !(hooks.dblTapOK && !hooks.dblTapOK())) { lastTap = null; quiet = now + 350; if (view.s >= fitS * ZMAX * 0.98) fit(); else zoomAt(sx, sy, view.s * 2); return; }
      lastTap = d.touch ? { t: now, x: sx, y: sy } : null; if (now < quiet) return;
      if (hooks.onArrow) { const ar = arrowAt(sx, sy, false); if (ar) { hooks.onArrow(ar, sx, sy); return; } }
      const px = (sx - view.x) / view.s * MP.C, py = (sy - view.y) / view.s * MP.C; hooks.onTap && hooks.onTap(MP.at(px, py), sx, sy, now - d.t0 > 550); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = loc(e); zoomAt(sx, sy, view.s * Math.exp(-e.deltaY * 0.001)); }, { passive: false });
    // arrows and their tags, for a tap to explain them (as in 3D)
    function arrowAt(sx, sy, linesToo) { let best = null, bd = 1e9; for (const h of tags2) { const cx = (h.box[0] + h.box[2]) / 2, cy = (h.box[1] + h.box[3]) / 2, hw = Math.max(22, (h.box[2] - h.box[0]) / 2), hh = 22; if (Math.abs(sx - cx) <= hw && Math.abs(sy - cy) <= hh) { const dd = Math.hypot((sx - cx) / hw, (sy - cy) / hh); if (dd < bd) { bd = dd; best = h.o; } } } if (best || !linesToo) return best;
      bd = 12; for (const o of (ui.orders || []).concat(ui.intents || [])) { const [ax, ay] = toS(N[o.from].x, N[o.from].y), [bx, by] = toS(N[o.to].x, N[o.to].y), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((sx - ax) * dx + (sy - ay) * dy) / L2)), dd = Math.hypot(sx - ax - dx * k, sy - ay - dy * k); if (dd < bd) { bd = dd; best = o; } } return best; }
    root.addEventListener('resize', resize); resize(); root.requestAnimationFrame(frame);
    return { setState, busy: () => !!queue, resize, overview: fit, zoom: f => zoomAt(vw / 2, vh / 2, view.s * f), rotate: () => {}, focusNode: () => {}, screenOf: x => toS(N[x].x, N[x].y), tagBoxes: () => [], freeze: on => { frozen = !!on; }, hitAt: () => -1, arrowAt, mode: '2d', dispose() { alive = false; root.removeEventListener('resize', resize); },
      _debug: { view: () => ({ z: view.s / fitS, s: view.s, x: view.x, y: view.y }), toMap: (sx, sy) => [(sx - view.x) / view.s, (sy - view.y) / view.s], toScreen: g => [g[0] * view.s + view.x, g[1] * view.s + view.y] } };
  }

  // ======================= unit pictures for the HUD: the same models, drawn once into a small picture =======================
  let IG = null;
  function iconGL() {
    if (IG !== null) return IG;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: true });
      if (!gl) return (IG = false);
      const vs = 'attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; varying vec3 vC; varying vec3 vN; void main(){ vC = aC; vN = aN; gl_Position = uVP * vec4(aP, 1.0); }';
      const fs = PREC + 'varying vec3 vC; varying vec3 vN; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float d = max(dot(n, normalize(vec3(-0.5, 0.8, 0.6))), 0.0); float h = 0.5 + 0.5 * n.y; gl_FragColor = vec4(vC * (mix(vec3(0.3), vec3(0.6), h) + vec3(0.85) * d), 1.0); }';
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); } gl.linkProgram(p);
      IG = { c, gl, p, A: { aP: gl.getAttribLocation(p, 'aP'), aN: gl.getAttribLocation(p, 'aN'), aC: gl.getAttribLocation(p, 'aC') }, U: gl.getUniformLocation(p, 'uVP'), b: gl.createBuffer() };
      return IG;
    } catch (e) { return (IG = false); }
  }
  const ICON_VIEW = { inf: [0.75, 1.3, 0.45], art: [0.55, 1.5, 0.5], tank: [0.55, 1.5, 0.4], aa: [0.6, 1.4, 0.55], ftr: [0.9, 2.0, 0.0], bmb: [0.9, 3.0, 0.0], sub: [0.45, 1.9, 0.08], dd: [0.45, 1.9, 0.12], cru: [0.45, 2.2, 0.15], cv: [0.45, 2.6, 0.12], bb: [0.45, 2.7, 0.15], tpt: [0.45, 2.0, 0.12], fac: [0.5, 1.2, 0.25] };
  const iconCache = {};
  function icon(kind, colHex, size) {
    const key = kind + colHex + size; if (iconCache[key]) return iconCache[key];
    const G = iconGL(), out = document.createElement('canvas'); out.width = out.height = size; const o = out.getContext('2d');
    if (G) {
      const gl = G.gl, data = new Float32Array(unitData(kind, colHex)), v = ICON_VIEW[kind] || [0.6, 2, 0.3];
      gl.viewport(0, 0, 96, 96); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(G.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [a, off] of [['aP', 0], ['aN', 12], ['aC', 24]]) { gl.enableVertexAttribArray(G.A[a]); gl.vertexAttribPointer(G.A[a], 3, gl.FLOAT, false, 40, off); }
      const yaw = 0.75, pitch = v[0], dist = v[1], c = [0, v[2], 0], e = [Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist];
      gl.uniformMatrix4fv(G.U, false, M.mul(M.persp(0.62, 1, 0.05, 20), M.look(e, c, [0, 1, 0])));
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 10);
      o.drawImage(G.c, 0, 0, size, size);
    } else {
      o.fillStyle = colHex; o.beginPath(); o.arc(size / 2, size / 2, size * 0.36, 0, TAU); o.fill(); o.fillStyle = '#fff'; o.font = `800 ${size * 0.3}px sans-serif`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText((KK[kind] ? KK[kind].short : 'F').slice(0, 3), size / 2, size / 2);
    }
    return (iconCache[key] = out.toDataURL());
  }
  root.IFRender = { Renderer, icon, World };
})(typeof window !== 'undefined' ? window : globalThis);
