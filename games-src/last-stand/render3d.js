/* Last Stand: 1999 — the continent in real 3D (WebGL 1, no libraries).
 * A relief model of North America on a steel situation table: the Rockies, the Sierra, the Cascades and the
 * Appalachians rise from the land, the Great Plains climb west, the Colorado Plateau is cut by canyons, rivers wind
 * to the sea, the Great Lakes and the coasts are real water with surf. Territories are tinted by their owner and
 * outlined with smooth borders; each frontline is drawn in both sides' colours. The 30 cities are 3D skylines with
 * a few landmarks. Units are low-poly miniatures on bases in their owner's colour: infantry squads, partisans,
 * wheeled mobile units, hovertanks on glowing pads, helicopters with spinning rotors, flying-wing bombers. Laser
 * towers fire visible beams. Invasion fleets wait offshore and staging camps across the Mexican border.
 * Drag to orbit (rotate and tilt), pinch or wheel to zoom, two fingers or right-drag to pan.
 * Same API as the old renderer: LSRender.Renderer(canvas, hooks). Style rules: README.md, "Visual style". */
(function (root) {
  'use strict';
  const LS = root.LS, ART = root.LSArt, MP = LS.M, N = LS.N, NT = LS.NT, KINDS = LS.KINDS, TAU = Math.PI * 2;
  const COL = pw => LS.POWERS[pw].hex, tot = LS.tot;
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
  // material: 0 painted, 1 glass and windows (city towers), 2 glowing (unlit)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, mat: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.1); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); },
      // a tapered box (frustum): bottom w x dp at y, top tw x td at y + h
      frus(x, y, z, w, h, dp, tw, td, col, ct, oz) { oz = oz || 0; const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2 + oz), P(tw / 2, h, td / 2 + oz), P(tw / 2, h, -td / 2 + oz), P(-tw / 2, h, -td / 2 + oz)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.1)); b.quad(a[3], a[2], a[1], a[0], shade(col, 0.6)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, half) { seg = seg || 6; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r], lim = half ? Math.ceil(R / 2) : R; for (let i = 0; i < lim; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } }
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
  const SC_ = 60, X0 = -MP.W / 2 / SC_, X1 = MP.W / 2 / SC_, Z0 = -MP.H / 2 / SC_, Z1 = MP.H / 2 / SC_, BASE = -0.9;
  const ux = wx => (wx - MP.W / 2) / SC_, uz = wy => (wy - MP.H / 2) / SC_, wxOf = x => x * SC_ + MP.W / 2, wyOf = z => z * SC_ + MP.H / 2;
  const LL = (lon, lat) => [ux((lon - MP.LON0) * MP.SX), uz((MP.LAT1 - lat) * MP.SY)];
  const lonOf = x => wxOf(x) / MP.SX + MP.LON0, latOf = z => MP.LAT1 - wyOf(z) / MP.SY;
  const CELL = MP.G / SC_, GW = MP.GW, GH = MP.GH;
  const cellOf = (x, z) => clamp(Math.floor(wyOf(z) / MP.G), 0, GH - 1) * GW + clamp(Math.floor(wxOf(x) / MP.G), 0, GW - 1);
  // purely visual geography: relief, extra water and rivers (the game's own map data stays untouched)
  const R_ = (pts, h, w, sharp) => ({ pts: pts.map(p => LL(p[0], p[1])), h, w: w * 0.75, sharp });
  const RANGES = [
    R_([[-119.0, 51.5], [-116.4, 50.0], [-115.0, 48.9], [-113.8, 47.6], [-112.8, 46.2], [-111.4, 45.2], [-110.2, 44.4], [-109.4, 43.3], [-108.0, 42.1], [-106.5, 40.8], [-106.0, 39.4], [-105.6, 37.7], [-105.5, 36.2], [-105.7, 35.3]], 0.95, 1.3, 1), // the Rockies
    R_([[-107.6, 40.3], [-106.6, 39.0], [-107.2, 38.0], [-108.1, 37.5]], 0.85, 1.1, 1), // Colorado high country, San Juans
    R_([[-116.2, 47.2], [-115.4, 45.6], [-114.6, 44.4], [-113.4, 44.4]], 0.7, 1.4, 1), // Bitterroots, Idaho
    R_([[-111.7, 42.0], [-111.6, 39.8], [-111.8, 38.0]], 0.55, 0.55, 1), // Wasatch
    R_([[-111.0, 40.7], [-109.6, 40.8]], 0.5, 0.45, 1), // Uintas
    R_([[-110.2, 43.9], [-108.7, 42.4]], 0.62, 0.55, 1), // Wind River
    R_([[-107.6, 45.0], [-107.0, 43.8]], 0.5, 0.45, 1), // Bighorns
    R_([[-110.9, 45.5], [-109.6, 44.6]], 0.55, 0.6, 1), // Absaroka, Beartooth
    R_([[-121.2, 40.5], [-120.2, 39.2], [-119.2, 37.8], [-118.3, 36.4], [-118.3, 35.4]], 0.9, 0.6, 1), // Sierra Nevada
    R_([[-121.6, 49.2], [-121.5, 47.0], [-121.8, 45.4], [-122.0, 44.0], [-122.2, 42.3], [-122.3, 41.2]], 0.55, 0.65, 1), // Cascades
    R_([[-123.0, 49.4], [-125.0, 50.4], [-127.4, 51.5]], 0.75, 1.0, 1), // Coast Mountains
    R_([[-123.9, 48.0], [-123.2, 47.6]], 0.45, 0.4, 1), // Olympics
    R_([[-123.6, 46.6], [-123.7, 44.6], [-123.8, 43.0], [-123.5, 41.8], [-123.1, 40.2], [-122.4, 38.8], [-121.7, 37.2], [-120.9, 35.7], [-120.2, 34.8]], 0.22, 0.55, 0.6), // Coast Ranges
    R_([[-123.4, 42.4], [-122.9, 41.0]], 0.4, 0.55, 1), // Klamath
    R_([[-119.3, 34.6], [-117.6, 34.3], [-116.7, 33.8], [-116.4, 32.9]], 0.42, 0.4, 1), // Transverse, Peninsular
    R_([[-105.8, 33.6], [-105.6, 32.4]], 0.32, 0.4, 1), // Sacramento Mountains
    R_([[-111.6, 34.6], [-110.0, 34.3], [-109.2, 33.6]], 0.28, 0.5, 0.8), // Mogollon Rim
    R_([[-104.0, 44.6], [-103.6, 43.6]], 0.3, 0.45, 0.8), // Black Hills
    R_([[-94.6, 36.2], [-92.2, 36.6], [-91.0, 37.3]], 0.15, 1.1, 0.6), // Ozarks
    R_([[-94.6, 34.7], [-92.8, 34.6]], 0.12, 0.5, 0.6), // Ouachitas
    R_([[-86.0, 33.6], [-84.4, 34.9], [-83.4, 35.6], [-81.8, 36.4], [-80.2, 37.6], [-78.8, 38.8], [-77.8, 40.0], [-76.8, 41.2], [-75.4, 42.0], [-74.3, 42.3]], 0.36, 1.0, 1), // Appalachians
    R_([[-74.6, 44.4], [-74.0, 43.4]], 0.32, 0.55, 1), // Adirondacks
    R_([[-72.9, 44.9], [-72.8, 43.0]], 0.24, 0.35, 1), // Green Mountains
    R_([[-71.7, 44.4], [-70.2, 45.4], [-69.0, 46.1]], 0.28, 0.5, 1), // White Mountains, Maine
    R_([[-108.8, 30.8], [-106.8, 27.6], [-105.3, 24.6], [-104.4, 21.8]], 0.7, 1.6, 1), // Sierra Madre Occidental
    R_([[-100.9, 26.6], [-101.4, 25.3], [-100.3, 24.0], [-99.5, 21.8]], 0.55, 0.9, 1), // Sierra Madre Oriental
    R_([[-115.7, 31.5], [-114.6, 30.0], [-113.5, 28.4], [-112.1, 26.4], [-110.7, 24.2]], 0.4, 0.5, 1), // Baja
    R_([[-103.9, 30.7], [-103.3, 29.5]], 0.24, 0.5, 0.8), // Davis and Chisos
    R_([[-74.5, 46.6], [-71.0, 47.6], [-67.0, 49.0]], 0.22, 1.2, 0.7) // Laurentians
  ];
  const PEAKS = [[-121.76, 46.85, 0.3, 0.42], [-121.7, 45.37, 0.24, 0.32], [-122.19, 41.41, 0.3, 0.4], [-122.18, 46.2, 0.2, 0.22], [-121.81, 48.77, 0.22, 0.28], [-118.3, 36.6, 0.3, 0.22], [-105.04, 38.84, 0.25, 0.2], [-110.8, 43.74, 0.25, 0.3]].map(([lon, lat, r, h]) => { const p = LL(lon, lat); return [p[0], p[1], r, h]; });
  const BAYS = [ // inlets the game's raster doesn't carve
    [[-76.3, 39.5], [-76.0, 39.2], [-76.1, 38.6], [-75.95, 38.0], [-76.0, 37.2], [-76.3, 37.0], [-76.4, 37.6], [-76.4, 38.3], [-76.6, 38.8], [-76.5, 39.3]], // Chesapeake
    [[-75.5, 39.7], [-75.1, 39.2], [-74.95, 38.95], [-75.15, 38.85], [-75.45, 39.15], [-75.6, 39.5]], // Delaware Bay
    [[-122.55, 37.95], [-122.25, 37.85], [-122.05, 37.55], [-122.2, 37.5], [-122.4, 37.75], [-122.5, 37.82]] // San Francisco Bay
  ].map(p => p.map(q => LL(q[0], q[1])));
  const RIVW = [[0.05, 0.11], [0.035, 0.06], [0.04, 0.07], [0.03, 0.045], [0.04, 0.07], [0.028, 0.045], [0.028, 0.04], [0.028, 0.045], [0.028, 0.04], [0.028, 0.04], [0.035, 0.06], [0.028, 0.04]];
  const RIVERS = MP.RIVERS.map((r, i) => ({ pts: r.map(p => LL(p[0], p[1])), w0: (RIVW[i] || [0.04, 0.06])[0], w1: (RIVW[i] || [0.04, 0.06])[1], canyon: i === 3 }))
    .concat([{ pts: [[-76.3, 44.0], [-75.2, 44.9], [-73.6, 45.5], [-72.0, 46.4], [-70.4, 47.2], [-68.6, 48.4], [-66.6, 49.4], [-64.6, 50.2]].map(p => LL(p[0], p[1])), w0: 0.05, w1: 0.16 }, // St. Lawrence
      { pts: [[-84.4, 35.9], [-83.0, 36.5], [-82.0, 37.6]].map(p => LL(p[0], p[1])), w0: 0.03, w1: 0.04 }]);
  const inBay = (x, z) => { for (const P of BAYS) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } if (c) return true; } return false; };
  // big cities and landmarks
  const cityR = name => 0.2 * Math.sqrt(Math.min(2.2, BIGC[name] || 1)) + 0.07;
  const BIGC = { 'New York': 3, 'Los Angeles': 2, Chicago: 2, Houston: 2, Philadelphia: 1.5, Dallas: 1.6, 'San Francisco': 1.6, Detroit: 1.4, Boston: 1.5, Atlanta: 1.5, Seattle: 1.5, Miami: 1.4, Washington: 1.3, Denver: 1.3, Pittsburgh: 1.2, Minneapolis: 1.3, 'St. Louis': 1.2 };

  // ---------- terrain ----------
  function distField() {
    // chamfer distance (in cells) from every cell to the nearest cell of the other kind: land or water
    const n = GW * GH, L = MP.land, wet = new Uint8Array(n);
    for (let c = 0; c < n; c++) wet[c] = L[c] === 0 || L[c] === 2 ? 1 : 0;
    const D = new Float32Array(n);
    for (let c = 0; c < n; c++) D[c] = 1e6;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const c = j * GW + i; for (const [di, dj] of [[1, 0], [0, 1]]) { const a = i + di, b = j + dj; if (a >= GW || b >= GH) continue; const e = b * GW + a; if (wet[c] !== wet[e]) { D[c] = 0.5; D[e] = 0.5; } } }
    const pass = (j0, j1, dj, i0, i1, di) => { for (let j = j0; j !== j1; j += dj) for (let i = i0; i !== i1; i += di) { const c = j * GW + i; let v = D[c]; const pi = i - di, pj = j - dj; if (pi >= 0 && pi < GW) { const e = j * GW + pi; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; } if (pj >= 0 && pj < GH) { const e = pj * GW + i; if (wet[e] === wet[c] && D[e] + 1 < v) v = D[e] + 1; if (pi >= 0 && pi < GW) { const e2 = pj * GW + pi; if (wet[e2] === wet[c] && D[e2] + 1.414 < v) v = D[e2] + 1.414; } const qi = i + di; if (qi >= 0 && qi < GW) { const e3 = pj * GW + qi; if (wet[e3] === wet[c] && D[e3] + 1.414 < v) v = D[e3] + 1.414; } } D[c] = v; } };
    pass(0, GH, 1, 0, GW, 1); pass(GH - 1, -1, -1, GW - 1, -1, -1);
    for (let c = 0; c < n; c++) D[c] = (wet[c] ? -1 : 1) * (D[c] - 0.5) * CELL;
    return D;
  }
  function sampleGrid(A, x, z) { const fx = wxOf(x) / MP.G - 0.5, fz = wyOf(z) / MP.G - 0.5, i = clamp(Math.floor(fx), 0, GW - 2), j = clamp(Math.floor(fz), 0, GH - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1); return A[j * GW + i] * (1 - u) * (1 - v) + A[j * GW + i + 1] * u * (1 - v) + A[(j + 1) * GW + i] * (1 - u) * v + A[(j + 1) * GW + i + 1] * u * v; }
  // the relief of the land (without coasts or rivers)
  function relief(x, z) {
    const lon = lonOf(x), lat = latOf(z);
    let h = 0.05, mt = 0;
    // the Great Plains climb towards the Rockies; the interior West is high plateau
    const plains = smooth(97.5, 104.8, -lon) * (lat > 29 ? 1 : smooth(26, 29, lat));
    h += 0.3 * plains * (1 - smooth(106, 108, -lon) * 0.2);
    const west = smooth(104.5, 106.5, -lon) * (1 - smooth(118.5, 120.6, -lon)) * smooth(30.5, 32.5, lat);
    h += 0.09 * west + 0.06 * west * fbm(x * 0.6, z * 0.6);
    const cp = Math.exp(-Math.pow(Math.hypot(lon + 110.4, (lat - 37.2) * 1.3) / 3.4, 2)); h += 0.12 * cp; // Colorado Plateau
    const snake = Math.exp(-Math.pow(polyDist(x, z, SNAKE) / 0.7, 2)); h -= 0.08 * snake * west;
    const colPl = smooth(115.5, 117.5, -lon) * (1 - smooth(119.8, 121, -lon)) * smooth(44.5, 46, lat) * (1 - smooth(47.8, 48.8, lat)); h -= 0.14 * colPl; // Columbia Plateau
    const mex = smooth(99.5, 101.5, -lon) * (1 - smooth(106.5, 108.5, -lon)) * (1 - smooth(27.5, 29.5, lat)); h += 0.26 * mex;
    const cv = Math.exp(-Math.pow(polyDist(x, z, CVAL) / 0.55, 2)); h -= cv * 0.12; // Central Valley
    // Basin and Range: rows of short north-south ranges
    const bas = smooth(113.0, 114.2, -lon) * (1 - smooth(118.6, 119.6, -lon)) * smooth(35.5, 37.5, lat) * (1 - smooth(42.5, 44, lat));
    if (bas > 0) { const r = ridged(x * 1.5 + 3, z * 0.42 + 1); h += bas * Math.pow(r, 2.2) * 0.3; mt += bas * r * 0.5; }
    // the mountain ranges
    for (const R of RANGES) {
      if (x < R.bb[0] || x > R.bb[1] || z < R.bb[2] || z > R.bb[3]) continue;
      const d = polyDist(x, z, R.pts), m = Math.exp(-Math.pow(d / R.w, 2)); if (m < 0.01) continue;
      const rr = ridged(x * 2.2 + R.h * 7, z * 2.2 - R.h * 3) * 0.7 + ridged(x * 1.1 - 3, z * 1.1 + R.h) * 0.3, f = fbm(x * 0.8 + 4, z * 0.8 - 2);
      const v = m * R.h * (0.35 + 0.65 * f) * (R.sharp ? 0.45 + 0.75 * rr : 1);
      h += v; mt = Math.max(mt, m * R.h * (0.6 + 0.4 * rr));
    }
    for (const [px, pz, r, hh] of PEAKS) { const d = Math.hypot(x - px, z - pz); if (d < r * 2.5) { h += Math.exp(-Math.pow(d / r, 1.6)) * hh; mt = Math.max(mt, hh * 1.3 * Math.exp(-d / r)); } }
    // the Appalachians are folded: long parallel ridges and valleys
    const ap = Math.exp(-Math.pow(polyDist(x, z, APP) / 0.75, 2)); if (ap > 0.02) h += ap * 0.07 * Math.pow(Math.abs(Math.sin(polyDist(x, z, APP) * 14)), 3);
    // rolling hills everywhere, a little more in the east and north
    h += (fbm(x * 0.9 + 11, z * 0.9 + 4) - 0.5) * 0.06 + (noise(x * 3.1, z * 3.1) - 0.5) * 0.015;
    return [Math.max(0.02, h), mt];
  }
  let SNAKE, CVAL, APP;
  function buildTerrain(STEP) {
    SNAKE = [[-111.0, 43.6], [-113.0, 42.7], [-115.0, 42.9], [-116.9, 44.0]].map(p => LL(p[0], p[1]));
    CVAL = [[-122.2, 40.4], [-121.6, 38.6], [-120.4, 37.0], [-119.2, 35.4]].map(p => LL(p[0], p[1]));
    APP = RANGES[20].pts;
    for (const R of RANGES) { const xs = R.pts.map(p => p[0]), zs = R.pts.map(p => p[1]), m = R.w * 3; R.bb = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m]; }
    const SDG = distField();
    const nx = Math.round((X1 - X0) / STEP) + 1, nz = Math.round((Z1 - Z0) / STEP) + 1, N2 = nx * nz, sx = (X1 - X0) / (nx - 1), sz = (Z1 - Z0) / (nz - 1);
    const H = new Float32Array(N2), SD = new Float32Array(N2), MT = new Float32Array(N2), LK = new Uint8Array(N2), RV = new Float32Array(N2);
    const RIV = RIVERS.map(r => { const p = resample(chaikin(r.pts, 2), 0.12); p.w0 = r.w0; p.w1 = r.w1; p.canyon = r.canyon; const xs = p.map(q => q[0]), zs = p.map(q => q[1]); p.bb = [Math.min(...xs) - 0.8, Math.max(...xs) + 0.8, Math.min(...zs) - 0.8, Math.max(...zs) + 0.8]; return p; });
    const cities = N.filter(n => n.city).map(n => { const p = [ux(n.cx), uz(n.cy)], r = cityR(n.name) * 1.3; let m = 0, k = 0; for (let a = 0; a < 8; a++) for (const f of [0.4, 1]) { const x = p[0] + Math.cos(a * TAU / 8) * r * f, z = p[1] + Math.sin(a * TAU / 8) * r * f; if (sampleGrid(SDG, x, z) > 0) { m += relief(x, z)[0]; k++; } } return { x: p[0], z: p[1], r, h: Math.max(0.03, k ? m / k : 0.05) }; });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * sx, z = Z0 + j * sz, k = j * nx + i;
      let sd = sampleGrid(SDG, x, z); const c = MP.land[cellOf(x, z)], lake = c === 2 || (sd < 0.3 && sd > -0.4 && MP.land[cellOf(x, z)] === 2);
      if (inBay(x, z)) sd = Math.min(sd, -0.05);
      let h, mt = 0;
      if (sd > 0) {
        const [rh, m] = relief(x, z); mt = m;
        h = 0.012 + (rh - 0.012) * smooth(0, 0.7, sd) + 0.02 * smooth(0, 0.15, sd);
        let rd = 9;
        for (const r of RIV) { if (x < r.bb[0] || x > r.bb[1] || z < r.bb[2] || z > r.bb[3]) continue; const d = polyDist(x, z, r); rd = Math.min(rd, d); if (d < 0.8) { const w = r.canyon ? 0.08 : 0.2; h -= Math.exp(-Math.pow(d / w, 2)) * Math.max(0, h - 0.025) * (r.canyon ? 0.42 : 0.4); } }
        RV[k] = rd;
        for (const ct of cities) { const d = Math.hypot(x - ct.x, z - ct.z); if (d < ct.r * 1.3) { const w = smooth(ct.r * 1.3, ct.r * 0.55, d) * smooth(0, 0.25, sd); h = h + (Math.min(h, ct.h * 0.85 + 0.02) - h) * w; mt *= 1 - w; } }
      } else {
        h = lake ? -0.02 - 0.12 * smooth(0, 0.6, -sd) : -0.025 - 0.12 * smooth(0, 0.5, -sd) - 0.38 * smooth(0.6, 5, -sd);
        RV[k] = 9;
      }
      H[k] = h; SD[k] = sd; MT[k] = mt; LK[k] = lake ? 1 : 0;
    }
    return { nx, nz, sx, sz, H, SD, MT, LK, RV, RIV, SDG };
  }
  function heightAt(T, x, z) {
    const fi = (x - X0) / T.sx, fj = (z - Z0) / T.sz, i = clamp(Math.floor(fi), 0, T.nx - 2), j = clamp(Math.floor(fj), 0, T.nz - 2), u = clamp(fi - i, 0, 1), v = clamp(fj - j, 0, 1), H = T.H, n = T.nx;
    const h00 = H[j * n + i], h10 = H[j * n + i + 1], h01 = H[(j + 1) * n + i], h11 = H[(j + 1) * n + i + 1];
    return u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }
  const C = {
    prairie: hex('#9fae5e'), farm: hex('#8aa654'), short: hex('#c2b27a'), desert: hex('#d8c294'), red: hex('#bf7a4e'), sage: hex('#a8a283'), chap: hex('#a69a66'),
    decid: hex('#557c3c'), conif: hex('#3c5e3b'), pine: hex('#5f8344'), boreal: hex('#4d6646'), wet: hex('#6a8d5c'), rock: hex('#8c8579'), rock2: hex('#a09684'), snow: hex('#f3f5f8'),
    sand: hex('#e6d6a4'), wetsand: hex('#c8b483'), shelf: hex('#8d9a86'), tundra: hex('#7f8a68')
  };
  // ---------- the scene ----------
  function buildScene(small, u32) {
    const t0 = (root.performance || Date).now();
    const T = buildTerrain(small ? 0.19 : u32 ? 0.12 : 0.16), { nx, nz, sx, sz, H, SD, MT, LK, RV } = T, N2 = nx * nz;
    const hAt = (x, z) => heightAt(T, x, z), gAt = (A, x, z) => A[clamp(Math.round((z - Z0) / sz), 0, nz - 1) * nx + clamp(Math.round((x - X0) / sx), 0, nx - 1)];
    // in play (the USA and the staging zones) or outside it (Canada, Mexico): blurred
    const IN = new Float32Array(N2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * sx, z = Z0 + j * sz, c = cellOf(x, z); IN[j * nx + i] = MP.land[c] === 3 || MP.land[c] === 2 ? 1 : 0; }
    for (let pass = 0; pass < 2; pass++) { const o = IN.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; IN[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - nx] + o[k + nx]) / 8; } }
    const WOOD = new Float32Array(N2), FARM = new Float32Array(N2);
    const CITYG = N.filter(n => n.city).map(n => [ux(n.cx), uz(n.cy), cityR(n.name)]);
    const TV = new Float32Array(N2 * 13), ak = Math.max(2, Math.round(0.48 / sx)), AOK = [[-ak, 0], [ak, 0], [0, -ak], [0, ak], [-ak, -ak], [ak, ak], [-ak, ak], [ak, -ak]].map(([a, b2]) => [Math.round(a * 0.8), Math.round(b2 * 0.8)]);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + i * sx, z = Z0 + j * sz, h = H[k], sd = SD[k], mt = MT[k], lon = lonOf(x), lat = latOf(z);
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const n = norm([(hl - hr) * 1.7 / (2 * sx), 1, (hd - hu) * 1.7 / (2 * sz)]);
      let avg = 0; for (const [di, dj] of AOK) avg += H[clamp(j + dj, 0, nz - 1) * nx + clamp(i + di, 0, nx - 1)]; avg /= 8;
      let ao = 1 - clamp((avg - h) * 2.2, -0.08, 0.25);
      let col, farm = 0, foam = 0, pivot = 0;
      if (sd > 0) {
        // moisture: wet east, dry west, a wet Pacific Northwest, wetter on high ground
        const f1 = fbm(x * 0.55 + 3, z * 0.55 + 8), f2 = fbm(x * 1.4 - 2, z * 1.4 + 5);
        let wet = smooth(103.5, 95, -lon);
        wet = Math.max(wet, smooth(120.8, 123.2, -lon) * smooth(41.5, 44, lat));
        wet = Math.max(wet, 0.5 * smooth(121.5, 123, -lon) * smooth(37, 39, lat));
        wet += mt * 0.9 * (1 - smooth(31, 33, lat) * 0) + (f1 - 0.5) * 0.25;
        if (lat > 48.6) wet = Math.max(wet, 0.55 + 0.25 * smooth(110, 100, -lon));
        wet = clamp(wet, 0, 1.2);
        const south = smooth(36.5, 31, lat), north = smooth(44, 47.5, lat);
        // the dry land: short grass on the plains, sage in the Great Basin, red rock on the Colorado Plateau, sand in the deserts
        let dryc = mix(C.short, C.sage, smooth(104.5, 108, -lon));
        const redRock = Math.exp(-Math.pow(Math.hypot(lon + 110.6, (lat - 36.9) * 1.25) / 2.3, 2)); dryc = mix(dryc, C.red, clamp(redRock * 0.75 + (f2 - 0.5) * 0.5, 0, 0.7));
        const desert = smooth(34.8, 32.6, lat) * smooth(103.5, 106, -lon) + smooth(36.4, 34.2, lat) * smooth(113.5, 115, -lon) * (1 - smooth(119.8, 121, -lon)) + (1 - smooth(29.5, 31.5, lat)) * smooth(104, 106, -lon);
        dryc = mix(dryc, C.desert, clamp(desert, 0, 1) * 0.85);
        dryc = mix(dryc, C.chap, smooth(116.5, 118.5, -lon) * smooth(36.5, 33.5, lat) * smooth(0.02, 0.6, sd) * 0.7);
        // the green land: prairie and farms, deciduous woods in the east, pines in the south, conifers north and up high
        let green = mix(C.prairie, C.decid, smooth(0.65, 0.95, wet + (f2 - 0.5) * 0.35) * smooth(93, 88, -lon));
        green = mix(green, C.pine, south * smooth(97, 92, -lon) * 0.75);
        green = mix(green, C.conif, clamp(smooth(119.5, 121.5, -lon) * 0.85 + mt * 1.3 + north * smooth(96, 90, -lon) * 0.5, 0, 1));
        if (lat > 48.8) green = mix(green, C.boreal, smooth(48.8, 50, lat) * smooth(102, 96, -lon));
        col = mix(dryc, green, smooth(0.25, 0.7, wet));
        // wetlands: the Everglades, the delta, the bayous
        const wl = smooth(27.6, 26.3, lat) * smooth(82, 80.8, -lon) + Math.exp(-Math.pow(Math.hypot(lon + 91.0, (lat - 29.9) * 1.4) / 1.2, 2)) * 0.9;
        col = mix(col, C.wet, clamp(wl, 0, 1) * 0.85);
        // farms: the corn belt, the Central Valley and the delta (fields in the shader); pivots on the high plains
        farm = clamp(smooth(99.5, 96, -lon) * smooth(81.5, 84, -lon) * smooth(35.5, 37.5, lat) * (1 - smooth(46, 47.5, lat)) * 0.95
          + Math.exp(-Math.pow(polyDist(x, z, CVAL) / 0.55, 2)) * 0.9 + Math.exp(-Math.pow(Math.hypot(lon + 90.9, (lat - 33.2) * 1.0) / 1.4, 2)) * 0.8
          + smooth(97, 95, -lon) * smooth(92, 94, -lon) * smooth(29.5, 31, lat) * (1 - smooth(36, 37, lat)) * 0.6, 0, 1) * (1 - smooth(0.12, 0.3, mt)) * smooth(0.04, 0.3, sd);
        pivot = smooth(97.5, 99.5, -lon) * (1 - smooth(102.6, 104, -lon)) * smooth(34.5, 36, lat) * (1 - smooth(42.6, 44, lat)) * smooth(0.45, 0.6, noise(x * 0.7 + 3, z * 0.7)) * (1 - smooth(0.1, 0.3, mt));
        const wood = clamp(smooth(0.72, 1.0, wet + (f2 - 0.5) * 0.7 + mt * 0.4) * (1 - farm * 0.9) * smooth(0.08, 0.3, sd) * (1 - wl * 0.6), 0, 1);
        WOOD[k] = wood; FARM[k] = farm;
        col = mix(col, shade(col, 0.82), wood * 0.5);
        // rock on the steep slopes and high ground, snow on the highest peaks
        const steep = 1 - n[1];
        col = mix(col, mix(C.rock, C.rock2, noise(x * 3, z * 3)), clamp(smooth(0.22, 0.45, steep) * 0.7 + smooth(0.78, 1.02, h) * 0.6, 0, 0.88));
        const snowLine = 1.0 - (lat - 40) * 0.03 + (noise(x * 2.4, z * 2.4) - 0.5) * 0.12;
        col = mix(col, C.snow, smooth(snowLine, snowLine + 0.08, h) * (1 - smooth(0.4, 0.6, steep) * 0.6) * 0.92);
        // beaches and lake shores
        if (!LK[k]) col = mix(col, C.sand, (1 - smooth(0.03, 0.12, sd)) * (1 - smooth(0.05, 0.1, h)) * (lat < 40 || lon > -76 ? 0.95 : 0.5));
        else col = mix(col, C.wetsand, (1 - smooth(0.02, 0.1, sd)) * 0.5);
        // the cities' streets
        { let u = 0; for (const ct of CITYG) { const d = Math.hypot(x - ct[0], z - ct[1]); if (d < ct[2] * 1.4) u = Math.max(u, smooth(ct[2] * 1.4, ct[2] * 0.5, d)); } if (u > 0) col = mix(col, mix(hex('#8d877c'), hex('#6f6c66'), noise(x * 30, z * 30)), u * 0.75); }
        // the river valleys are greener
        col = mix(col, mix(C.farm, C.wet, 0.4), (1 - smooth(0.05, 0.3, RV[k])) * 0.35);
        // outside the play area: muted
        const inp = IN[k], l = (col[0] + col[1] + col[2]) / 3; col = mix(mix([l, l, l], col, 0.55), col, inp); col = shade(col, 0.78 + 0.22 * inp);
        ao *= 1 - wood * 0.12;
      } else {
        const dep = clamp(-h / 0.5, 0, 1);
        col = mix(mix(C.sand, C.wetsand, smooth(0, 0.08, dep)), C.shelf, smooth(0.05, 0.3, dep)); col = mix(col, hex('#2a4a58'), smooth(0.25, 0.9, dep));
        foam = (LK[k] ? 0.5 : 1) * (1 - smooth(0.06, 0.3, -sd));
      }
      if (sd > 0 && sd < 0.25) foam = LK[k] ? 0.5 : 1;
      col = shade(col, 0.96 + noise(x * 5, z * 5) * 0.08);
      TV.set([x, h, z, n[0], n[1], n[2], col[0], col[1], col[2], farm, ao, foam, pivot > 0.03 ? pivot : -clamp(mt * 1.6, 0, 1)], k * 13);
    }
    const TI = N2 > 65535 ? new Uint32Array((nx - 1) * (nz - 1) * 6) : new Uint16Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; TI[q++] = a; TI[q++] = c; TI[q++] = b; TI[q++] = b; TI[q++] = c; TI[q++] = d; }
    // the sea and lakes: the same grid at sea level, where it's wet. colour = (depth, sea?, 0)
    const WV = new Float32Array(N2 * 13), wi = [];
    for (let k = 0; k < N2; k++) WV.set([TV[k * 13], 0, TV[k * 13 + 2], 0, 1, 0, clamp(-H[k] / 0.5, 0, 1), LK[k] ? 0.4 : 1, 0, -1, 0, 0, 0], k * 13);
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.min(H[a], H[b], H[c], H[d]) < 0.01) wi.push(a, c, b, b, c, d); }
    // rivers: tapered ribbons in their valleys
    const RVB = [];
    const ribbon = (pts, w0, w1, lift, put) => {
      const n = pts.length, side = [];
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2; side.push([-dz / l * w, dx / l * w]); }
      const L = pts.map((p, i) => { const s = side[i], A = [p[0] - s[0], 0, p[1] - s[1]], B = [p[0] + s[0], 0, p[1] + s[1]], hc = hAt(p[0], p[1]); A[1] = Math.max(hAt(A[0], A[2]), hc, 0) + lift; B[1] = Math.max(hAt(B[0], B[2]), hc, 0) + lift; return [A, B]; });
      for (let i = 0; i < n - 1; i++) put(L[i][0], L[i][1], L[i + 1][1], L[i + 1][0]);
    };
    for (const r of T.RIV) { const pts = r.filter(p => p[0] > X0 + 0.1 && p[0] < X1 - 0.1 && p[1] > Z0 + 0.1 && p[1] < Z1 - 0.1 && gAt(SD, p[0], p[1]) > -0.1); if (pts.length > 1) ribbon(pts, r.w0, r.w1, 0.012, (a, b, c, d) => { for (const p of [a, b, c, a, c, d]) RVB.push(p[0], p[1], p[2], 0, 1, 0, 0.2, 0, 0, -1, 0, 0, 0); }); }
    // ---- static decoration: one mesh
    const D = Builder(), G = Builder();
    let seed = 1999; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // where the units stand and where the cities sit (kept clear of trees)
    const cityXZ = N.map(n => n.city ? [ux(n.cx), uz(n.cy)] : null);
    const inTer = (x, z, id) => LSMap.at(wxOf(x), wyOf(z)) === id;
    const STAND = N.map(n => {
      if (n.zone) { const p = [ux(n.x), uz(n.y)]; return [p[0], n.sea ? 0 : Math.max(0, hAt(p[0], p[1])), p[1]]; }
      if (!n.city) { const p = [ux(n.x), uz(n.y)]; return [p[0], hAt(p[0], p[1]), p[1]]; }
      const c = cityXZ[n.id], a0 = Math.atan2(uz(n.y) - c[1], ux(n.x) - c[0]), rr = cityR(n.name) + 0.26;
      for (let k = 0; k < 16; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr; if (inTer(x, z, n.id) && gAt(SD, x, z) > 0.12) return [x, hAt(x, z), z]; }
      return [c[0] + 0.3, hAt(c[0] + 0.3, c[1] + 0.3), c[1] + 0.3];
    });
    const TOWER = N.map(n => { if (!n.city) return null; const c = cityXZ[n.id], s = STAND[n.id], a0 = Math.atan2(s[2] - c[1], s[0] - c[0]) + Math.PI * 0.62, rr = cityR(n.name) + 0.06;
      for (let k = 0; k < 12; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, x = c[0] + Math.cos(a) * rr, z = c[1] + Math.sin(a) * rr; if (gAt(SD, x, z) > 0.06 && Math.hypot(x - s[0], z - s[2]) > 0.4) return [x, hAt(x, z), z]; } return [c[0] - 0.25, hAt(c[0] - 0.25, c[1]), c[1]]; });
    const clearSpots = [].concat(STAND.filter((s, i) => !N[i].zone).map(s => [s[0], s[2], 0.36]), N.filter(n => n.city).map(n => [cityXZ[n.id][0], cityXZ[n.id][1], cityR(n.name) + 0.08]), TOWER.filter(Boolean).map(s => [s[0], s[2], 0.16]));
    const blocked = (x, z) => clearSpots.some(c => Math.abs(c[0] - x) < c[2] && Math.abs(c[1] - z) < c[2] && Math.hypot(c[0] - x, c[1] - z) < c[2]);
    // highways between the cities, kept off the water
    const byName = {}; N.forEach(n => { byName[n.name] = n.id; });
    const HW = [['Seattle', 'Portland', 'San Francisco', 'Los Angeles', 'San Diego'], ['Los Angeles', 'Phoenix', 'El Paso', 'San Antonio', 'Houston', 'New Orleans', 'Jacksonville'], ['San Francisco', 'Salt Lake City', 'Denver', 'Kansas City', 'St. Louis', 'Pittsburgh', 'Philadelphia', 'New York'],
      ['Seattle', 'Minneapolis', 'Chicago', 'Detroit'], ['Miami', 'Jacksonville', 'Washington', 'Philadelphia', 'New York', 'Boston'], ['Los Angeles', 'Las Vegas', 'Salt Lake City'], ['El Paso', 'Albuquerque', 'Denver'], ['Albuquerque', 'Oklahoma City', 'Memphis', 'Atlanta'],
      ['San Antonio', 'Dallas', 'Oklahoma City', 'Kansas City', 'Minneapolis'], ['Chicago', 'St. Louis', 'Memphis', 'New Orleans'], ['Detroit', 'Atlanta', 'Jacksonville'], ['Dallas', 'Atlanta'], ['Chicago', 'Pittsburgh'], ['Pittsburgh', 'Washington'], ['Houston', 'Dallas'], ['Las Vegas', 'Phoenix'], ['Boston', 'Detroit']];
    const roads = [];
    HW.forEach((chain, ci) => { for (let s = 0; s < chain.length - 1; s++) {
      const A = cityXZ[byName[chain[s]]], B = cityXZ[byName[chain[s + 1]]]; if (!A || !B) continue; const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), px = -dz / l, pz = dx / l, n = Math.max(6, Math.ceil(l / 0.25)), amp = Math.min(0.35, l * 0.05), ph = hash2(ci, s) * TAU;
      let pts = []; for (let k = 0; k <= n; k++) { const t = k / n, o = Math.sin(t * Math.PI) * amp * Math.sin(t * 4.3 + ph); pts.push([A[0] + dx * t + px * o, A[1] + dz * t + pz * o]); }
      for (let pass = 0; pass < 4; pass++) for (let k = 1; k < pts.length - 1; k++) { const p = pts[k]; if (sampleGrid(T.SDG, p[0], p[1]) > 0.12) continue; let best = null; for (let r = 0.15; r < 2.5 && !best; r += 0.15) for (const sg of [1, -1]) { const q2 = [p[0] + px * r * sg, p[1] + pz * r * sg]; if (sampleGrid(T.SDG, q2[0], q2[1]) > 0.18) { best = q2; break; } } if (best) pts[k] = best; }
      for (let pass = 0; pass < 2; pass++) pts = pts.map((p, k) => k === 0 || k === pts.length - 1 ? p : [(pts[k - 1][0] + p[0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + p[1] * 2 + pts[k + 1][1]) / 4]);
      roads.push(resample(chaikin(pts, 2), 0.05));
    } });
    for (const r of roads) ribbon(r, 0.026, 0.026, 0.006, (a, b, c, d) => G.quad(a, b, c, d, hex('#c2b596')));
    const roadNear = (x, z) => roads.some(p => { if (Math.abs(p[0][0] - x) > 9 && Math.abs(p[p.length - 1][0] - x) > 9) return false; for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i][0] - x) < 0.08 && Math.abs(p[i][1] - z) < 0.08) return true; return false; });
    // forests
    const CONIF = [hex('#2c4a31'), hex('#35553a'), hex('#2f5040')], DECID = [hex('#4b7434'), hex('#56823a'), hex('#62893a'), hex('#476b30')], PINE = [hex('#4a6e36'), hex('#55783a')];
    let trees = 0; const maxTrees = small ? 3600 : 7500;
    for (let n = 0; n < maxTrees * 6 && trees < maxTrees; n++) {
      const x = X0 + 0.2 + rnd() * (X1 - X0 - 0.4), z = Z0 + 0.2 + rnd() * (Z1 - Z0 - 0.4), w = gAt(WOOD, x, z); if (rnd() > w * 0.9) continue;
      const h = hAt(x, z); if (h < 0.03 || h > 0.88 - (latOf(z) - 40) * 0.02 || gAt(SD, x, z) < 0.1 || blocked(x, z) || gAt(RV, x, z) < 0.06 || roadNear(x, z)) continue;
      const lat = latOf(z), lon = lonOf(x), mt = gAt(MT, x, z), inp = MP.land[cellOf(x, z)] === 3 ? 1 : 0.8, s = (0.11 + rnd() * 0.06) * (0.9 + inp * 0.1);
      const conif = lon < -100 || lat > 45.5 || mt > 0.25 || h > 0.4 ? rnd() < 0.85 : lat < 33.5 ? rnd() < 0.45 : rnd() < 0.15;
      D.push(M.T(x, h - 0.005, z)).push(M.Ry(rnd() * TAU)).push(M.S(s, s * (0.85 + rnd() * 0.4), s));
      if (conif) { const c = shade(lat < 33.5 ? PINE[(rnd() * 2) | 0] : CONIF[(rnd() * 3) | 0], inp); D.cyl(0, 0, 0, 0.06, 0.25, 3, hex('#4a3420'), 0); D.cyl(0, 0.15, 0, 0.32, 0.55, 5, c, 0); D.cyl(0, 0.45, 0, 0.22, 0.5, 5, shade(c, 1.12), 0); }
      else { const c = shade(lat > 42 && rnd() < 0.12 ? hex('#a3763a') : DECID[(rnd() * 4) | 0], inp); D.cyl(0, 0, 0, 0.05, 0.3, 3, hex('#4a3420'), 0); D.cyl(0, 0.22, 0, 0.18, 0.2, 6, shade(c, 0.86), 0.34, false); D.cyl(0, 0.42, 0, 0.34, 0.32, 6, c, 0); }
      D.pop().pop().pop(); trees++;
    }
    // invasion fleets offshore and staging camps across the border (decoration, in each power's colours)
    const fleet = [];
    N.filter(n => n.zone).forEach((n, zi) => {
      const s = STAND[n.id];
      if (n.sea) { for (let k = 0; k < 2; k++) { for (let tries = 0; tries < 20; tries++) { const a = rnd() * TAU, r = 0.6 + rnd() * 0.5, x = s[0] + Math.cos(a) * r, z = s[2] + Math.sin(a) * r; if (gAt(SD, x, z) < -0.25 && LSMap.at(wxOf(x), wyOf(z)) === n.id) { fleet.push({ x, z, rot: (n.power === 1 ? Math.PI / 2 : -Math.PI / 2) + (rnd() - 0.5) * 0.8, pw: n.power, big: k === 0, ph: rnd() * TAU }); break; } } } }
      else { for (let k = 0; k < 4; k++) { const a = rnd() * TAU, r = 0.45 + rnd() * 0.35, x = s[0] + Math.cos(a) * r, z = s[2] + Math.sin(a) * r, h = hAt(x, z); if (h < 0.02) continue; const c = mix(hex(COL(n.power)), hex('#7d7559'), 0.55);
        D.push(M.T(x, h, z)).push(M.Ry(rnd() * TAU)); if (k < 3) { D.quad([-0.06, 0, 0.05], [0.06, 0, 0.05], [0.06, 0.06, 0], [-0.06, 0.06, 0], c); D.quad([0.06, 0, -0.05], [-0.06, 0, -0.05], [-0.06, 0.06, 0], [0.06, 0.06, 0], shade(c, 0.85)); D.tri([0.06, 0, 0.05], [0.06, 0, -0.05], [0.06, 0.06, 0], shade(c, 0.9)); D.tri([-0.06, 0, -0.05], [-0.06, 0, 0.05], [-0.06, 0.06, 0], shade(c, 0.9)); }
        else { D.box(0, 0.02, 0, 0.05, 0.04, 0.04, hex('#6a5a3a')); D.box(0.05, 0.015, 0.01, 0.04, 0.03, 0.04, hex('#7a6a48')); } D.pop().pop(); } }
    });
    // ---- the cities: a skyline each (separate meshes so an occupied city can be shaded)
    const cityMesh = [];
    const GLASS = [hex('#8fa3b8'), hex('#9fb4c4'), hex('#7f93a8'), hex('#b4c0c8'), hex('#a4a9ad'), hex('#c9c2b0'), hex('#6d7f92'), hex('#d3cfc4')];
    for (const n of N) {
      if (!n.city) continue;
      const B = Builder(), [cx, cz] = cityXZ[n.id], big = BIGC[n.name] || 1, R = cityR(n.name), y0 = hAt(cx, cz) - 0.01;
      // the plaza and streets
      const used = [], step = 0.07, n2 = Math.ceil(R / step);
      const hmax = 0.12 + 0.13 * big;
      for (let gi = -n2; gi <= n2; gi++) for (let gj = -n2; gj <= n2; gj++) {
        const bx = cx + gi * step + (rnd() - 0.5) * 0.012, bz = cz + gj * step + (rnd() - 0.5) * 0.012, d = Math.hypot(bx - cx, bz - cz) / R; if (d > 1 || rnd() < 0.12) continue;
        if (gAt(SD, bx, bz) < 0.03 || inBay(bx, bz)) continue;
        const fall = Math.pow(1 - d, 1.4), hgt = Math.max(0.02, hmax * fall * (0.45 + rnd() * 0.75) + 0.015), w = 0.035 + rnd() * 0.02, dp = 0.035 + rnd() * 0.02, c = GLASS[(rnd() * GLASS.length) | 0];
        B.mat = hgt > 0.05 ? 1 : 0; B.box(bx, y0 + hgt / 2, bz, w, hgt, dp, c, shade(c, 0.75));
        if (hgt > 0.12 && rnd() < 0.5) { B.box(bx, y0 + hgt + 0.015, bz, w * 0.65, 0.03, dp * 0.65, c, shade(c, 0.7)); if (rnd() < 0.5) { B.mat = 0; B.box(bx, y0 + hgt + 0.05, bz, 0.004, 0.05, 0.004, hex('#c8ccd0')); } }
        B.mat = 0; used.push([bx, bz, hgt]);
      }
      // landmarks
      const at = (lon, lat) => LL(lon, lat), h0 = x => x;
      if (n.name === 'Washington') { B.mat = 0; const w = hex('#f2efe6'); B.box(cx - 0.05, y0 + 0.03, cz + 0.06, 0.16, 0.05, 0.07, w); B.cyl(cx - 0.05, y0 + 0.055, cz + 0.06, 0.035, 0.04, 10, w); B.ball(cx - 0.05, y0 + 0.095, cz + 0.06, 0.035, w, 10, 6, true); B.frus(cx + 0.12, y0, cz + 0.02, 0.022, 0.2, 0.022, 0.012, 0.012, w); B.frus(cx + 0.12, y0 + 0.2, cz + 0.02, 0.012, 0.015, 0.012, 0.0, 0.0, w); }
      if (n.name === 'Seattle') { B.mat = 0; const w = hex('#e8e8e2'); B.cyl(cx - 0.09, y0, cz + 0.07, 0.006, 0.24, 5, w); B.cyl(cx - 0.09, y0 + 0.23, cz + 0.07, 0.035, 0.012, 10, w, 0.025); B.cyl(cx - 0.09, y0 + 0.242, cz + 0.07, 0.003, 0.04, 4, w); }
      if (n.name === 'St. Louis') { B.mat = 0; const w = hex('#dfe4e8'); for (let k = 0; k < 16; k++) { const a0 = k / 16 * Math.PI, a1 = (k + 1) / 16 * Math.PI, P = a => [cx + 0.13 + Math.cos(a) * 0.08, y0 + Math.sin(a) * 0.2, cz + 0.05]; const p0 = P(a0), p1 = P(a1); B.quad([p0[0], p0[1], p0[2] - 0.006], [p1[0], p1[1], p1[2] - 0.006], [p1[0], p1[1], p1[2] + 0.006], [p0[0], p0[1], p0[2] + 0.006], w); B.quad([p0[0], p0[1], p0[2] + 0.006], [p1[0], p1[1], p1[2] + 0.006], [p1[0], p1[1] - 0.012, p1[2] + 0.006], [p0[0], p0[1] - 0.012, p0[2] + 0.006], shade(w, 0.85)); } }
      if (n.name === 'San Francisco') { const [gx, gz] = at(-122.48, 37.81), red = hex('#c4472c'), y1 = 0.075; B.mat = 0; B.box(gx, y1, gz - 0.1, 0.03, 0.012, 0.38, red); for (const dz of [-0.2, 0.0]) { B.box(gx - 0.012, y1 + 0.03, gz + dz, 0.008, 0.1, 0.008, red); B.box(gx + 0.012, y1 + 0.03, gz + dz, 0.008, 0.1, 0.008, red); B.box(gx, y1 + 0.075, gz + dz, 0.03, 0.006, 0.008, red); } }
      if (n.name === 'New York') { B.mat = 0; const w = hex('#5d9c86'); const [lx, lz] = [cx + 0.05, cz + 0.33]; if (gAt(SD, lx, lz) < 0) { B.box(lx, 0.01, lz, 0.05, 0.03, 0.05, hex('#9b8f7c')); B.frus(lx, 0.025, lz, 0.02, 0.05, 0.02, 0.012, 0.012, w); B.ball(lx, 0.08, lz, 0.008, w, 5, 3); B.box(lx + 0.006, 0.095, lz, 0.003, 0.025, 0.003, hex('#e8c95a')); } }
      cityMesh[n.id] = B.data;
    }
    // ---- the board's sides: earth strata cut away, the sea in section, on a steel table with an amber trim
    const edge = pts => {
      const LV = [[-0.25, hex('#6e5a40'), hex('#7a6446')], [-0.55, hex('#7c674a'), hex('#6c5a44')], [BASE, hex('#5a4c3e'), hex('#4a3f35')]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], ha = hAt(xa, za), hb = hAt(xb, zb);
        if (ha < 0 || hb < 0) D.quad([xa, 0, za], [xb, 0, zb], [xb, Math.min(0, hb), zb], [xa, Math.min(0, ha), za], hex('#2f6f86'), hex('#173a50'));
        let ya = ha, yb = hb;
        if (ha > -0.02 || hb > -0.02) { const ea = ya - 0.04, eb = yb - 0.04; D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], hex('#6f7d45'), hex('#5d6a3a')); ya = ea; yb = eb; }
        for (const [L, c0, c1] of LV) { const ea = Math.min(ya, L), eb = Math.min(yb, L); if (ya > ea + 1e-4 || yb > eb + 1e-4) D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], c0, c1); ya = ea; yb = eb; }
      }
    };
    const along = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.16), o = []; for (let k = 0; k <= n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); return o; };
    edge(along(X0, Z1, X1, Z1)); edge(along(X1, Z1, X1, Z0)); edge(along(X1, Z0, X0, Z0)); edge(along(X0, Z0, X0, Z1));
    const steel = hex('#28313d'), steel2 = hex('#3a4554'), amber = hex('#f2b33d'), cxm = (X0 + X1) / 2, czm = (Z0 + Z1) / 2;
    D.box(cxm, BASE - 0.12, czm, X1 - X0 + 0.5, 0.24, Z1 - Z0 + 0.5, steel, steel2);
    D.mat = 2; D.box(cxm, BASE - 0.005, czm, X1 - X0 + 0.54, 0.03, Z1 - Z0 + 0.54, shade(amber, 0.85)); D.mat = 0;
    D.box(cxm, BASE - 0.4, czm, X1 - X0 + 1.4, 0.3, Z1 - Z0 + 1.4, shade(steel, 0.75), shade(steel2, 0.9));
    const ms = Math.round(((root.performance || Date).now() - t0));
    return { T, TV, TI, WV, WI: N2 > 65535 ? new Uint32Array(wi) : new Uint16Array(wi), RV: RVB, decal: G.data, deco: D.data, cityMesh, STAND, TOWER, cityXZ, fleet, heightAt: (x, z) => Math.max(0, hAt(x, z)), groundAt: hAt, sdAt: (x, z) => sampleGrid(T.SDG, x, z), ms, trees };
  }
  // ---------- territory borders: smooth lines traced from the game's raster ----------
  function traceBorders() {
    const rid = MP.rid, land = MP.land, idAt = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH ? -1 : rid[j * GW + i];
    const typ = (i, j) => i < 0 || j < 0 || i >= GW || j >= GH ? 0 : land[j * GW + i];
    const pairs = new Map(); // "L,R" -> { L, R, out: Map(vertexKey -> [edges]) }
    const add = (L, R, ax, ay, bx, by, nat) => { const k = L + ',' + R + (nat ? 'n' : ''); let p = pairs.get(k); if (!p) { p = { L, R, nat, edges: new Map(), n: 0 }; pairs.set(k, p); } const a = ay * (GW + 1) + ax; (p.edges.get(a) || p.edges.set(a, []).get(a)).push([bx, by]); p.n++; };
    // an edge between cells is oriented so that L is on its left
    const edgeBetween = (c1, c2, i1, j1, i2, j2, ax, ay, bx, by) => {
      // (ax,ay)->(bx,by) has c1 on its left
      let L = c1, R = c2, nat = false;
      if (L < 0 && R < 0) return;
      if (L < 0) { [L, R] = [R, L]; [ax, ay, bx, by] = [bx, by, ax, ay]; nat = typ(i1, j1) === 1; } else if (R < 0) { nat = typ(i2, j2) === 1; }
      else if (L > R) { [L, R] = [R, L]; [ax, ay, bx, by] = [bx, by, ax, ay]; }
      add(L, R, ax, ay, bx, by, nat);
    };
    for (let j = -1; j < GH; j++) for (let i = -1; i < GW; i++) {
      const a = idAt(i, j);
      const r = idAt(i + 1, j); if (a !== r && j >= 0) edgeBetween(a, r, i, j, i + 1, j, i + 1, j, i + 1, j + 1); // the edge at x = i + 1, running south: a (west of it) is on its left
      const d = idAt(i, j + 1); if (a !== d && i >= 0) edgeBetween(d, a, i, j + 1, i, j, i, j + 1, i + 1, j + 1);
    }
    const chains = [];
    for (const p of pairs.values()) {
      const E = p.edges, key = (x, y) => y * (GW + 1) + x;
      // count incoming edges so chains start at their ends
      const inc = new Map(); for (const [, list] of E) for (const [bx, by] of list) { const k = key(bx, by); inc.set(k, (inc.get(k) || 0) + 1); }
      const take = k => { const l = E.get(k); if (!l || !l.length) return null; const e = l.pop(); if (!l.length) E.delete(k); return e; };
      const starts = [...E.keys()].filter(k => !inc.get(k)).concat([...E.keys()]);
      for (const s of starts) {
        while (E.has(s)) {
          let k = s; const pts = [[k % (GW + 1), Math.floor(k / (GW + 1))]];
          for (;;) { const e = take(k); if (!e) break; pts.push(e); k = key(e[0], e[1]); if (k === s) break; }
          if (pts.length > 2) chains.push({ L: p.L, R: p.R, nat: p.nat, closed: key(pts[0][0], pts[0][1]) === key(pts[pts.length - 1][0], pts[pts.length - 1][1]), pts });
        }
      }
    }
    // smooth: thin the staircase, then Chaikin; ends stay put so chains meet at their junctions
    for (const c of chains) {
      let p = c.pts.map(q => [ux(q[0] * MP.G), uz(q[1] * MP.G)]);
      if (c.closed) p.pop();
      const keep = []; for (let i = 0; i < p.length; i++) if (i === 0 || i === p.length - 1 || i % 3 === 0) keep.push(p[i]);
      p = keep.length > 2 ? chaikin(keep, 3, c.closed) : keep; if (c.closed) p.push(p[0]);
      c.p = p;
    }
    return chains;
  }

  // ---------- unit models (model units: an infantryman is 1 tall; facing +z, feet at y = 0) ----------
  const SKIN = [hex('#e2b48e'), hex('#b98760'), hex('#8a5a3c')];
  const darkOf = pw => mix(hex(COL(pw)), hex('#3c4232'), 0.58), lightOf = pw => mix(hex(COL(pw)), hex('#ffffff'), 0.2);
  const bodyOf = pw => mix(hex(['#7488a6', '#9a6a60', '#a8895a', '#8a76a6'][pw]), hex('#7a7f6a'), 0.2);
  function figure(b, x, z, coat, pants, hat, band, kind, sk, ry) {
    b.push(M.T(x, 0, z)).push(M.Ry(ry || 0));
    b.box(-0.08, 0.2, 0, 0.1, 0.4, 0.12, pants); b.box(0.08, 0.2, 0, 0.1, 0.4, 0.12, pants); b.box(-0.08, 0.03, 0.03, 0.11, 0.06, 0.17, hex('#2a2622')); b.box(0.08, 0.03, 0.03, 0.11, 0.06, 0.17, hex('#2a2622'));
    b.frus(0, 0.38, 0, 0.34, 0.36, 0.2, 0.38, 0.22, coat);
    b.box(-0.22, 0.58, 0.04, 0.09, 0.28, 0.1, coat); b.push(M.T(0.2, 0.62, 0.08)).push(M.Rx(-0.9)); b.box(0, -0.06, 0, 0.09, 0.26, 0.1, coat); b.pop().pop();
    b.box(-0.17, 0.66, 0, 0.04, 0.06, 0.2, band); // armband / shoulder flash
    b.ball(0, 0.84, 0, 0.1, sk, 6, 4);
    if (kind === 0) b.ball(0, 0.87, 0, 0.13, hat, 7, 4, true), b.box(0, 0.87, 0, 0.27, 0.025, 0.27, shade(hat, 0.8));
    else if (kind === 1) b.cyl(0, 0.89, 0.01, 0.11, 0.05, 7, hat), b.box(0, 0.9, 0.11, 0.14, 0.02, 0.08, hat);
    else if (kind === 2) b.cyl(0, 0.9, 0, 0.12, 0.04, 7, hat, 0.1);
    else b.box(0, 0.9, 0, 0.21, 0.07, 0.2, hat);
    b.push(M.T(0.13, 0.6, 0.2)).push(M.Rx(-1.1)).push(M.Rz(0.3)); b.box(0, 0, 0, 0.05, 0.6, 0.06, hex('#262626')); b.box(0, -0.15, 0.02, 0.06, 0.18, 0.07, hex('#5a3a22')); b.pop().pop().pop();
    b.box(0, 0.45, -0.13, 0.22, 0.2, 0.08, shade(pants, 0.8)); // pack
    b.pop().pop();
  }
  function infantry(pw) { const b = Builder(), coat = mix(hex(COL(pw)), hex('#6b7150'), 0.42), pants = mix(coat, hex('#4c5038'), 0.45), hat = mix(hex(COL(pw)), hex('#4a4f3a'), 0.45), band = lightOf(pw);
    figure(b, -0.3, 0.12, coat, pants, hat, band, 0, SKIN[0], 0.1); figure(b, 0.3, 0.12, coat, pants, hat, band, 0, SKIN[1], -0.1); figure(b, 0, -0.32, coat, pants, hat, band, 0, SKIN[2], 0); return b.data; }
  function partisans(pw) { const b = Builder(), band = lightOf(pw);
    figure(b, -0.3, 0.12, hex('#6b4a30'), hex('#3d4a5c'), hex('#2e2a24'), band, 1, SKIN[0], 0.2); figure(b, 0.3, 0.1, hex('#55643c'), hex('#5a4a36'), hex('#3d3a30'), band, 2, SKIN[1], -0.15); figure(b, 0, -0.32, hex('#3e5872'), hex('#2f3540'), hex('#7a2c26'), band, 3, SKIN[2], 0); return b.data; }
  function wheel(b, x, y, z, r, w) { b.push(M.T(x, y, z)).push(M.Rz(Math.PI / 2)); b.cyl(0, -w / 2, 0, r, w, 8, hex('#1e1f1f'), r, hex('#4a4c4c')); b.pop().pop(); }
  function mobile(pw) { const b = Builder(), body = bodyOf(pw), dk = shade(body, 0.78), stripe = hex(COL(pw));
    for (const z of [-0.5, -0.17, 0.17, 0.5]) for (const s of [-1, 1]) wheel(b, s * 0.37, 0.17, z, 0.17, 0.13);
    b.frus(0, 0.1, 0, 0.66, 0.28, 1.4, 0.74, 1.4, dk);
    b.frus(0, 0.38, -0.06, 0.74, 0.24, 1.24, 0.6, 1.0, body); b.quad([-0.37, 0.38, 0.56], [0.37, 0.38, 0.56], [0.3, 0.62, 0.44], [-0.3, 0.62, 0.44], shade(body, 1.05));
    b.box(0, 0.5, -0.06, 0.76, 0.06, 0.9, stripe);
    b.cyl(0, 0.62, -0.08, 0.17, 0.12, 8, dk); b.box(0, 0.7, 0.18, 0.05, 0.05, 0.4, hex('#2a2c2c'));
    b.box(0.22, 0.65, 0.4, 0.12, 0.05, 0.08, hex('#3b4a58')); b.box(-0.24, 0.66, -0.45, 0.03, 0.3, 0.03, hex('#222'));
    return b.data; }
  function hovertank(pw) { const b = Builder(), body = mix(bodyOf(pw), hex('#7c8590'), 0.25), dk = shade(body, 0.72), stripe = hex(COL(pw));
    b.mat = 2; for (const z of [-0.4, 0.35]) for (const s of [-1, 1]) b.box(s * 0.3, 0.02, z, 0.18, 0.04, 0.3, mix(hex('#8ff0ff'), lightOf(pw), 0.3)); b.mat = 0;
    b.frus(0, 0.05, 0, 0.84, 0.18, 1.5, 0.9, 1.5, dk);
    b.frus(0, 0.23, -0.05, 0.9, 0.16, 1.4, 0.72, 1.0, body, null, -0.08); b.quad([-0.45, 0.23, 0.65], [0.45, 0.23, 0.65], [0.36, 0.39, 0.37], [-0.36, 0.39, 0.37], shade(body, 1.08));
    b.box(-0.47, 0.18, 0, 0.06, 0.16, 1.3, dk); b.box(0.47, 0.18, 0, 0.06, 0.16, 1.3, dk);
    b.box(0, 0.32, -0.1, 0.92, 0.04, 0.6, stripe);
    b.frus(0, 0.39, -0.12, 0.56, 0.17, 0.62, 0.4, 0.44, body, shade(body, 1.15), 0.04);
    b.box(0, 0.47, 0.5, 0.07, 0.07, 0.86, hex('#2a2e33')); b.box(0, 0.47, 0.95, 0.1, 0.1, 0.08, hex('#1d2024'));
    return b.data; }
  function heli(pw) { const b = Builder(), body = mix(bodyOf(pw), hex('#5a6155'), 0.2), dk = shade(body, 0.75), stripe = hex(COL(pw)), glass = hex('#24384c');
    b.frus(0, 0.18, 0.1, 0.36, 0.42, 0.9, 0.3, 0.7, body);
    b.frus(0, 0.24, 0.62, 0.3, 0.26, 0.18, 0.12, 0.08, body); b.box(0, 0.5, 0.34, 0.24, 0.16, 0.5, glass, shade(glass, 1.4));
    b.push(M.T(0, 0.42, -0.3)).push(M.Rx(-Math.PI / 2)); b.cyl(0, 0, 0, 0.1, 1.0, 6, body, 0.05); b.pop().pop();
    b.box(0, 0.58, -1.25, 0.04, 0.32, 0.2, dk); b.box(0, 0.46, -1.15, 0.4, 0.03, 0.12, dk);
    b.box(0, 0.35, 0.05, 0.84, 0.05, 0.2, dk); for (const s of [-1, 1]) { b.push(M.T(s * 0.38, 0.28, 0.08)).push(M.Rx(Math.PI / 2)); b.cyl(0, -0.15, 0, 0.06, 0.3, 6, hex('#2d3030')); b.pop().pop(); }
    b.box(0, 0.42, 0.1, 0.38, 0.06, 0.6, stripe);
    for (const s of [-1, 1]) { b.box(s * 0.2, 0.02, 0.1, 0.03, 0.03, 0.9, hex('#2a2a2a')); b.box(s * 0.2, 0.09, -0.15, 0.025, 0.14, 0.025, hex('#2a2a2a')); b.box(s * 0.2, 0.09, 0.35, 0.025, 0.14, 0.025, hex('#2a2a2a')); }
    b.cyl(0, 0.6, 0.05, 0.07, 0.1, 6, dk);
    return b.data; }
  function rotor() { const b = Builder(); b.cyl(0, 0, 0, 0.06, 0.04, 6, hex('#333')); for (let k = 0; k < 4; k++) { b.push(M.Ry(k * Math.PI / 2)); b.box(0.5, 0.02, 0, 0.9, 0.012, 0.08, hex('#2b2b2b')); b.pop(); } return b.data; }
  function tailRotor() { const b = Builder(); for (let k = 0; k < 2; k++) { b.push(M.Rx(k * Math.PI / 2)); b.box(0, 0, 0, 0.012, 0.36, 0.04, hex('#2b2b2b')); b.pop(); } return b.data; }
  function bomber(pw) { const b = Builder(), body = mix(hex('#3a4048'), hex(COL(pw)), 0.18), top = shade(body, 1.12), stripe = hex(COL(pw));
    const P = [[0, 0.1, 1.0], [1.35, 0, -0.25], [1.05, 0, -0.5], [0.7, 0, -0.25], [0.35, 0, -0.55], [0, 0, -0.32]];
    for (const s of [1, -1]) { const Q = P.map(p => [p[0] * s, p[1], p[2]]); for (let i = 1; i < Q.length - 1; i++) { if (s > 0) b.tri(Q[0], Q[i], Q[i + 1], top); else b.tri(Q[0], Q[i + 1], Q[i], top); const lo = q => [q[0], q[1] - 0.08, q[2]]; if (s > 0) b.tri(lo(Q[0]), lo(Q[i + 1]), lo(Q[i]), shade(body, 0.7)); else b.tri(lo(Q[0]), lo(Q[i]), lo(Q[i + 1]), shade(body, 0.7)); }
      for (let i = 1; i < Q.length - 1; i++) { const a = Q[i], c = Q[i + 1]; b.quad(a, c, [c[0], c[1] - 0.08, c[2]], [a[0], a[1] - 0.08, a[2]], body); }
      b.quad(Q[0], [Q[0][0], Q[0][1] - 0.08, Q[0][2]], [Q[1][0], Q[1][1] - 0.08, Q[1][2]], Q[1], body); }
    b.frus(0, 0.02, 0.15, 0.36, 0.14, 0.9, 0.2, 0.6, top);
    b.box(0, 0.12, 0.55, 0.16, 0.05, 0.22, hex('#1c2a38'));
    for (const s of [1, -1]) { b.quad([s * 0.2, 0.051, 0.72], [s * 1.25, 0.004, -0.18], [s * 1.3, 0.006, -0.24], [s * 0.2, 0.053, 0.6], stripe); }
    b.mat = 2; b.box(0.18, 0.02, -0.4, 0.1, 0.04, 0.04, hex('#ffb870')); b.box(-0.18, 0.02, -0.4, 0.1, 0.04, 0.04, hex('#ffb870'));
    return b.data; }
  function baseModel(pw, r) { const b = Builder(), c = hex(COL(pw)); b.cyl(0, 0, 0, r, 0.1, 22, shade(c, 0.8), r * 0.97, shade(c, 1.05)); b.cyl(0, 0.1, 0, r * 0.86, 0.012, 22, mix(c, hex('#2a3038'), 0.55), r * 0.86, mix(c, hex('#3a424c'), 0.5)); return b.data; }
  // an assault ship: the stack stands on its flight deck, the island sits to starboard
  function transport(pw) { const b = Builder(), hull = hex('#5f6873'), dk = hex('#3c434b'), deck = hex('#4a5058'), stripe = hex(COL(pw)), L = 2.2, W2 = 1.05;
    const O = [[0, L + 0.7], [W2 * 0.55, L + 0.1], [W2, L - 0.6], [W2, -L], [-W2, -L], [-W2, L - 0.6], [-W2 * 0.55, L + 0.1]];
    for (let i = 0; i < O.length; i++) { const a = O[i], c = O[(i + 1) % O.length]; b.quad([a[0] * 0.8, -0.3, a[1] * 0.96], [c[0] * 0.8, -0.3, c[1] * 0.96], [c[0], 0.12, c[1]], [a[0], 0.12, a[1]], hull); }
    for (let i = 1; i < O.length - 1; i++) b.tri([O[0][0], 0.12, O[0][1]], [O[i + 1][0], 0.12, O[i + 1][1]], [O[i][0], 0.12, O[i][1]], deck);
    for (let i = 0; i < O.length; i++) { const a = O[i], c = O[(i + 1) % O.length]; b.quad([a[0], 0.02, a[1]], [c[0], 0.02, c[1]], [c[0] * 1.002, 0.1, c[1] * 1.002], [a[0] * 1.002, 0.1, a[1] * 1.002], stripe); }
    b.box(0, 0.125, 0, 0.05, 0.006, 3.6, hex('#d8d2c0')); for (let k = -3; k <= 3; k++) b.box(0, 0.125, k * 0.5, 0.5, 0.006, 0.05, hex('#d8d2c0'));
    b.box(W2 - 0.22, 0.45, -1.1, 0.34, 0.66, 1.0, hex('#8a929b')); b.box(W2 - 0.22, 0.88, -1.15, 0.26, 0.22, 0.6, hex('#9aa2aa')); b.cyl(W2 - 0.22, 0.99, -1.2, 0.025, 0.45, 4, dk); b.box(W2 - 0.22, 1.3, -1.2, 0.3, 0.02, 0.02, dk);
    return b.data; }
  function landingCraft(pw) { const b = Builder(), hull = hex('#66707a'), dk = hex('#454d55'), stripe = hex(COL(pw));
    b.frus(0, -0.2, 0, 1.3, 0.3, 2.0, 1.5, 2.2, dk, hull); b.box(-0.72, 0.25, -0.1, 0.06, 0.3, 2.0, hull); b.box(0.72, 0.25, -0.1, 0.06, 0.3, 2.0, hull); b.box(0, 0.25, 1.05, 1.5, 0.3, 0.08, dk); b.box(0, 0.42, -1.0, 0.6, 0.3, 0.3, shade(hull, 1.1)); b.box(0, 0.42, 0, 1.52, 0.05, 1.6, stripe); return b.data; }
  function warship(pw, big) { const b = Builder(), hull = hex('#5d6670'), dk = hex('#3d444c'), sup = hex('#8a929b'), stripe = hex(COL(pw)), L = big ? 1 : 0.7;
    const P = (x, y, z) => [x, y, z * L];
    const hullPts = [[0, 1.0], [0.16, 0.55], [0.2, 0], [0.18, -0.85], [0, -0.92], [-0.18, -0.85], [-0.2, 0], [-0.16, 0.55]];
    for (let i = 0; i < hullPts.length; i++) { const a = hullPts[i], c = hullPts[(i + 1) % hullPts.length]; b.quad(P(a[0] * 0.75, -0.1, a[1]), P(c[0] * 0.75, -0.1, c[1]), P(c[0], 0.08, c[1]), P(a[0], 0.08, a[1]), dk); }
    for (let i = 1; i < hullPts.length - 1; i++) b.tri(P(hullPts[0][0], 0.08, hullPts[0][1]), P(hullPts[i + 1][0], 0.08, hullPts[i + 1][1]), P(hullPts[i][0], 0.08, hullPts[i][1]), shade(hull, 1.1));
    b.box(0, 0.06, -0.05 * L, 0.405, 0.025, 1.6 * L, stripe);
    b.box(0, 0.15, -0.1 * L, 0.24, 0.16, 0.5 * L, sup); b.box(0, 0.27, -0.02 * L, 0.18, 0.1, 0.22 * L, sup); b.cyl(0, 0.3, -0.12 * L, 0.012, 0.3, 4, dk); b.box(0, 0.5, -0.12 * L, 0.12, 0.012, 0.012, dk);
    b.cyl(0, 0.08, 0.45 * L, 0.07, 0.06, 7, sup); b.box(0, 0.12, 0.58 * L, 0.025, 0.025, 0.2, dk); b.cyl(0, 0.08, -0.55 * L, 0.06, 0.05, 7, sup);
    b.cyl(0, 0.22, -0.32 * L, 0.05, 0.12, 6, dk); return b.data; }
  function towerModel() { const b = Builder(), con = hex('#9da3a6'), steel = hex('#bcc5cc'), dk = hex('#4c555d'), glow = hex('#8ff0ff');
    b.cyl(0, 0, 0, 0.17, 0.07, 8, shade(con, 0.85), 0.14, con); b.cyl(0, 0.07, 0, 0.1, 0.05, 8, dk, 0.09);
    for (let k = 0; k < 3; k++) { b.push(M.Ry(k * TAU / 3)); b.quad([0.02, 0.1, 0], [0.12, 0.08, 0], [0.04, 0.42, 0], [0.02, 0.42, 0], steel); b.quad([0.02, 0.42, 0], [0.04, 0.42, 0], [0.12, 0.08, 0], [0.02, 0.1, 0], shade(steel, 0.8)); b.pop(); }
    b.cyl(0, 0.1, 0, 0.045, 0.5, 6, steel, 0.028); for (const y of [0.22, 0.38, 0.54]) b.cyl(0, y, 0, 0.055, 0.02, 8, dk);
    b.cyl(0, 0.6, 0, 0.065, 0.03, 8, dk, 0.08); b.mat = 2; b.cyl(0, 0.63, 0, 0.05, 0.07, 6, glow, 0); b.push(M.Rx(Math.PI)); b.cyl(0, -0.63, 0, 0.05, 0.04, 6, shade(glow, 0.85), 0); b.pop(); b.mat = 0;
    return b.data; }
  // flags: pole at x = 0, cloth along +x (the vertex shader waves it). US: stripes and a canton; invaders: original emblems
  function flagModel(pw, w, h) {
    const b = Builder(), L = (x0, y0, x1, y1, col, z) => b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col);
    if (pw === 0) { for (let k = 0; k < 7; k++) L(0, h - (k + 1) * h / 7, w, h - k * h / 7, hex(k % 2 ? '#f4f0e6' : '#b32234'), 0); const cw = w * 0.42, ch = h * 4 / 7; for (const z of [0.002, -0.002]) { L(0, h - ch, cw, h, hex('#2c3e8a'), z); for (let k = 0; k < 6; k++) { const sx = cw * (0.2 + (k % 3) * 0.3), sy = h - ch * (0.3 + Math.floor(k / 3) * 0.4), s = ch * 0.07; L(sx - s, sy - s, sx + s, sy + s, hex('#ffffff'), z * 2); } } }
    else { const c = hex(COL(pw)), wt = hex('#f4f0e6'); L(0, 0, w, h, c, 0); for (const z of [0.003, -0.003]) { if (pw === 1) { for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, cx = w * 0.42, cy = h / 2, r = h * 0.28; b.tri([cx, cy, z], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z], [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z], wt); } } else if (pw === 2) { L(0, h * 0.38, w, h * 0.62, wt, z); L(w * 0.42, h * 0.43, w * 0.58, h * 0.57, c, z * 2); } else { L(w * 0.3, 0, w * 0.42, h, wt, z); L(0, h * 0.44, w, h * 0.56, wt, z); } } }
    return b.data; }
  function poleModel(hgt) { const b = Builder(); b.cyl(0, 0, 0, 0.006, hgt, 5, hex('#c8ccd0')); b.ball(0, hgt + 0.008, 0, 0.011, hex('#e8c95a'), 5, 3); return b.data; }
  function chuteModel() { const b = Builder(); const c1 = hex('#e8e2d0'), c2 = hex('#8a8f6a'); for (let i = 0; i < 3; i++) for (let k = 0; k < 10; k++) { const t0 = i / 6 * Math.PI, t1 = (i + 1) / 6 * Math.PI, a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, P = (t, a) => [Math.sin(t) * Math.cos(a), Math.cos(t) * 0.6, Math.sin(t) * Math.sin(a)], c = k % 2 ? c1 : c2; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), c); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), c); } return b.data; }
  function ringModel(r0, r1, dash, n) { const b = Builder(); n = n || 48; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function discModel() { const b = Builder(), n = 20; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1], [0, 0, 0], [0, 0, 0]); } return b.data; }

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
      vec3 amb = mix(vec3(0.26, 0.25, 0.28), vec3(0.50, 0.56, 0.66), hemi) * ao;
      return c * (amb + vec3(1.0, 0.93, 0.80) * 0.92 * d * mix(0.7, 1.0, ao)); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.5);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.12); return col * vec3(1.0, 1.0, 1.02); }`;
  // territory tint and highlights, sampled from the game's raster
  const OVER = `uniform sampler2D uId; uniform sampler2D uPal; uniform sampler2D uOwn; uniform vec4 uMap;
    vec3 overlay(vec3 col, vec3 w, float wet){
      vec2 uv = vec2((w.x - uMap.x) * uMap.z, (w.z - uMap.y) * uMap.w);
      vec4 own = texture2D(uOwn, uv);
      float zone = step(0.5, own.a); float a = zone > 0.5 ? (own.a - 0.5) * 2.0 : own.a * 2.0;
      float stripe = smoothstep(0.5, 0.62, abs(fract((w.x - w.z) * 3.0) - 0.5) * 2.0); float hatch = zone > 0.5 ? 0.3 + 1.1 * stripe : 1.0;
      col = mix(col, own.rgb * (zone > 0.5 ? 1.15 : 1.0), clamp(a * hatch, 0.0, 0.8));
      float id = floor(texture2D(uId, uv).r * 255.0 + 0.5) - 1.0;
      if (id >= 0.0) { vec4 hf = texture2D(uPal, vec2((id + 0.5) / 128.0, 0.375)); col = mix(col, hf.rgb, hf.a); }
      return col; }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uFlag;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ vec3 p = aP; if (uFlag > 0.0) { float x = p.x; p.z += (sin(x * 70.0 - uTime * 7.0 + uFlag * 1.7) * 0.6 + sin(x * 130.0 - uTime * 10.0 + uFlag) * 0.25) * x * 0.3; p.y -= x * x * 0.4; }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; vT = aT; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT; uniform vec4 uTint; uniform float uUnlit; uniform float uGlow;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      if (vT > 1.5) { gl_FragColor = vec4(vC * (1.0 + uGlow), 1.0); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC;
      if (vT > 0.5 && abs(n.y) < 0.5) { float hc = abs(n.x) > 0.5 ? vW.z : vW.x; vec2 g = vec2(hc * 150.0, vW.y * 190.0); vec2 f = fract(g), cl = floor(g);
        float win = step(0.3, f.x) * step(0.35, f.y); c = mix(c, c * 0.45 + vec3(0.05, 0.08, 0.12), win * 0.75); c += vec3(1.0, 0.82, 0.5) * win * step(0.86, hash(cl)) * 0.45; }
      vec3 col = lit(c, n, 1.0);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.75, 0.85, 1.0) * rim * 0.12;
      if (vT > 0.5) { vec3 h = normalize(uLight + v); col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 40.0) * 0.25; }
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
        vec2 q = p * 6.0; vec2 cell = floor(q), f = fract(q); float h = hash(cell);
        vec3 fc = h < 0.3 ? vec3(0.74, 0.70, 0.42) : h < 0.55 ? vec3(0.52, 0.64, 0.33) : h < 0.7 ? vec3(0.60, 0.50, 0.33) : h < 0.85 ? vec3(0.64, 0.70, 0.40) : vec3(0.46, 0.58, 0.30);
        fc = mix(c, fc, 0.45 + 0.35 * uDetail); fc *= 0.94 + 0.06 * sin((h > 0.5 ? f.x : f.y) * 60.0);
        float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); fc = mix(fc, c * 0.85, (1.0 - smoothstep(0.02, 0.06, e)) * uDetail * 0.6);
        c = mix(c, fc, smoothstep(0.05, 0.5, vM.x) * step(0.18, hash(cell + 7.0)) * 0.85);
      }
      if (vM.w > 0.03) { vec2 q = p * 11.0; vec2 cell = floor(q), f = fract(q) - 0.5; float r = length(f); float on = step(0.45, hash(cell + 3.0)) * step(0.3, vnoise(p * 1.3));
        c = mix(c, mix(vec3(0.42, 0.56, 0.28), vec3(0.62, 0.62, 0.36), hash(cell)), (1.0 - smoothstep(0.4, 0.46, r)) * on * smoothstep(0.05, 0.4, vM.w) * (0.35 + 0.45 * uDetail)); }
      vec3 col = lit(c, n, vM.y);
      col = overlay(col, vW, 0.0);
      float y = vW.y + 0.008 * sin(uTime * 1.6 + p.x * 3.0 + p.y * 2.0);
      float surf = (1.0 - smoothstep(0.0, 0.012, abs(y - 0.003))) * vM.z; col = mix(col, vec3(0.96, 0.97, 0.95), surf * 0.7);
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  const FS_W = PREC + COMMON + OVER + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec4 vM;
    void main(){ float t = uTime; vec2 p = vW.xz; float depth = vC.x, sea = vC.y;
      float nx = (vnoise(p * 7.0 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 9.0 + vec2(-t * 0.2, t * 0.3) + 7.0)) * 0.07 + sin(p.x * 5.2 + p.y * 1.7 + t * 1.4) * 0.02 * sea;
      float nz = (vnoise(p * 8.0 + vec2(-t * 0.3, t * 0.15) + 3.0) - vnoise(p * 6.5 + vec2(t * 0.2, -t * 0.3) + 11.0)) * 0.07 + cos(p.y * 5.6 - t * 1.2) * 0.02 * sea;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec3 deep = vec3(0.04, 0.15, 0.27), mid = vec3(0.09, 0.32, 0.44), shallow = vec3(0.24, 0.55, 0.60);
      vec3 c = mix(shallow, mid, smoothstep(0.0, 0.25, depth)); c = mix(c, deep, smoothstep(0.25, 1.0, depth));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.62 + 0.42 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 260.0) * 0.3;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.5)), v), 0.0), 5.0); col = mix(col, vec3(0.62, 0.72, 0.80), fr * 0.3);
      float shore = 1.0 - smoothstep(0.0, 0.06, depth); float river = 1.0 - step(0.2, sea);
      float bands = smoothstep(0.65, 1.0, sin(depth * 70.0 - t * 2.0 + vnoise(p * 4.0) * 3.0)) * shore * step(0.5, sea);
      col = mix(col, vec3(0.94, 0.95, 0.92), bands * 0.45);
      float a = mix(0.6, 0.95, smoothstep(0.0, 0.25, depth)); a = mix(a, 0.92, river);
      col = mix(col, vec3(0.24, 0.47, 0.55) * (0.75 + 0.35 * d) + vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 60.0) * 0.4, river * 0.85);
      col = overlay(col, vW, 1.0);
      gl_FragColor = vec4(grade(col, vW), a); }`;
  // ribbons: lines draped on the land; their width is kept in screen pixels
  const VS_R = `attribute vec3 aP; attribute vec2 aS; attribute vec2 aE; attribute vec4 aC; uniform mat4 uVP; uniform float uPx; uniform float uW; uniform float uOff;
    varying vec2 vE; varying vec4 vC;
    void main(){ vec3 p = aP; p.xz += aS * (uOff + aE.y * uW) * uPx; vE = aE; vC = aC; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_R = PREC + `varying vec2 vE; varying vec4 vC; uniform vec4 uTint; uniform float uDash; uniform float uSoft; uniform float uTime;
    void main(){ float e = abs(vE.y); float a = uSoft > 0.0 ? pow(1.0 - e, 1.6) : 1.0 - smoothstep(0.55, 1.0, e);
      if (uDash > 0.0) a *= step(0.45, fract(vE.x * uDash - uTime * 0.8));
      vec4 c = vC * uTint; gl_FragColor = vec4(c.rgb, c.a * a); }`;

  function Renderer(canvas, hooks) {
    hooks = hooks || {};
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.className = 'ov3d'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    const ctx = ov.getContext('2d');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { alpha: true, stencil: true });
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
    const use = P => { if (curP === P) return; for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.useProgram(P.p); for (const k in P.A) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); curP = P; frameUniforms(P); };
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 10 });
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36);
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uFlag, opt.flag || 0); gl.uniform1f(U.uGlow, opt.glow || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    function drawGrid(P, vb, ib, n, arrays) {
      use(P); const A = P.A; gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 52, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 52, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 52, 24); gl.vertexAttribPointer(A.aM, 4, gl.FLOAT, false, 52, 36);
      bindMaps(P);
      if (arrays) gl.drawArrays(gl.TRIANGLES, 0, n); else { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib.b); gl.drawElements(gl.TRIANGLES, n, ib.t, 0); }
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.55, 0.72, -0.42]);
    const SC = buildScene(small, U32);
    const idx = arr => { return { b: buf(arr, gl.ELEMENT_ARRAY_BUFFER), t: arr instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; };
    const scene = { tv: buf(SC.TV), ti: idx(SC.TI), tn: SC.TI.length, wv: buf(SC.WV), wi: idx(SC.WI), wn: SC.WI.length, rv: buf(new Float32Array(SC.RV)), rn: SC.RV.length / 13, decal: mesh(SC.decal), deco: mesh(SC.deco), city: SC.cityMesh.map(d => d ? mesh(d) : null) };
    const hAt = SC.heightAt, gAt = SC.groundAt;
    // the game's raster as textures: territory ids (for highlights) and owner tint (rebuilt when land changes hands)
    const tex = (w, h, data, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const idData = new Uint8Array(GW * GH * 4); for (let c = 0; c < GW * GH; c++) idData[c * 4] = MP.rid[c] + 1;
    const T_ID = tex(GW, GH, idData, gl.NEAREST);
    const palData = new Uint8Array(128 * 4 * 4), T_PAL = tex(128, 4, palData, gl.NEAREST);
    const ownData = new Uint8Array(GW * GH * 4), T_OWN = tex(GW, GH, ownData, gl.LINEAR);
    const MAPU = [X0, Z0, 1 / (GW * CELL), 1 / (GH * CELL)];
    function bindMaps(P) { if (!P.U.uId) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T_ID); gl.uniform1i(P.U.uId, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.uniform1i(P.U.uPal, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.uniform1i(P.U.uOwn, 2); gl.activeTexture(gl.TEXTURE0); gl.uniform4fv(P.U.uMap, MAPU); }
    const RGB = LS.POWERS.map(p => hex(p.hex).map(v => Math.round(v * 255)));
    let ownKey = '';
    function buildOwn() {
      ownKey = vis.own.join(',');
      const tintA = N.map(n => { const o = vis.own[n.id]; if (n.zone) return 0.5 + 0.5 * (n.sea ? 0.3 : 0.2); return o === 0 ? 0.0 : 0.21; });
      const raw = new Float32Array(GW * GH * 4);
      for (let c = 0; c < GW * GH; c++) { const r = MP.rid[c]; if (r < 0) continue; const o = vis.own[r], col = RGB[o]; raw[c * 4] = col[0]; raw[c * 4 + 1] = col[1]; raw[c * 4 + 2] = col[2]; raw[c * 4 + 3] = tintA[r] * 255; }
      // carry each territory's colour a little past its edge so the tint never bleeds to black at a border
      for (let c = 0; c < GW * GH; c++) { ownData[c * 4] = raw[c * 4]; ownData[c * 4 + 1] = raw[c * 4 + 1]; ownData[c * 4 + 2] = raw[c * 4 + 2]; ownData[c * 4 + 3] = raw[c * 4 + 3]; }
      for (let c = 0; c < GW * GH; c++) if (MP.rid[c] < 0) { for (const e of [c - 1, c + 1, c - GW, c + GW]) { if (e < 0 || e >= GW * GH || MP.rid[e] < 0) continue; ownData[c * 4] = raw[e * 4]; ownData[c * 4 + 1] = raw[e * 4 + 1]; ownData[c * 4 + 2] = raw[e * 4 + 2]; break; } }
      gl.bindTexture(gl.TEXTURE_2D, T_OWN); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, ownData);
      buildFront();
    }
    // ---- borders
    const CH = traceBorders();
    const ribbonBuf = (list, out) => { // list of { p, col:[r,g,b,a] } → triangles (11 floats a vertex)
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
    const isZone = id => id >= 0 && N[id].zone;
    for (const c of CH) {
      const L = c.L, R = c.R, zl = isZone(L), zr = isZone(R);
      if (R >= 0 && !zl && !zr) c.kind = 'land';
      else if (R >= 0 && zl && zr) c.kind = 'sea';
      else if (R < 0 && c.nat && !zl) c.kind = 'nation';
      else if (R < 0 && zl && N[L].sea) c.kind = 'zoneout';
      else if (R >= 0 && (zl !== zr) && !(zl ? N[L] : N[R]).sea) c.kind = 'border';
      else c.kind = 'coast';
      c.col = c.kind === 'land' ? [0.12, 0.1, 0.08, 0.5] : c.kind === 'sea' || c.kind === 'zoneout' ? [0.85, 0.92, 1, 0.28] : c.kind === 'nation' || c.kind === 'border' ? [0.98, 0.96, 0.9, 0.55] : [1, 1, 1, 0];
    }
    const allCh = []; ribbonBuf(CH, allCh);
    const RB = { b: buf(new Float32Array(allCh)), n: allCh.length / 11 };
    const byTer = N.map(() => []); for (const c of CH) { byTer[c.L].push(c); if (c.R >= 0) byTer[c.R].push(c); }
    const frontBuf = gl.createBuffer(); let frontN = 0;
    function buildFront() {
      const list = [];
      for (const c of CH) { if (c.kind !== 'land') continue; const a = vis.own[c.L], b = vis.own[c.R]; if (a === b) continue; list.push({ p: c.p, col: hex(COL(a)).concat(1), side: 1 }, { p: c.p, col: hex(COL(b)).concat(1), side: -1 }); }
      const out = []; for (const it of list) { const s0 = out.length; ribbonBuf([it], out); for (let k = s0; k < out.length; k += 11) { out[k + 6] = out[k + 6] * 0.5 + 0.5 * it.side; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, frontBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out.length ? out : [0]), gl.DYNAMIC_DRAW); frontN = out.length / 11;
    }
    function drawRibbon(b, first, count, w, off, tint, dash, soft) {
      use(PR); const A = PR.A, U = PR.U; gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(A.aS, 2, gl.FLOAT, false, 44, 12); gl.vertexAttribPointer(A.aE, 2, gl.FLOAT, false, 44, 20); gl.vertexAttribPointer(A.aC, 4, gl.FLOAT, false, 44, 28);
      gl.uniform1f(U.uW, w); gl.uniform1f(U.uOff, off || 0); gl.uniform4fv(U.uTint, tint || WHITE); gl.uniform1f(U.uDash, dash || 0); gl.uniform1f(U.uSoft, soft ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, first, count);
    }
    root.__lsBuild = { ms: SC.ms, trees: SC.trees, chains: CH.length, tris: (SC.TI.length + SC.WI.length) / 3 + (SC.deco.length + SC.decal.length) / 30 };

    // ---------- camera ----------
    let drawReady = false, vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 30, 30], uPx = 0.01; const fovy = 0.62;
    const cam = { yaw: 0, pitch: 0.98, dist: 40, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.98, dist: 40, tx: 0, tz: 0 }, fitDist: 40, maxD: 70, minD: 3.2, user: 0, shake: 0, home: true };
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.15, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, Math.max(0.1, dist * 0.04), dist * 4 + 40), M.look(e, c, [0, 1, 0])) }; };
    const FIT_PTS = [[-126.9, 49.4], [-66.6, 49.4], [-66.6, 24.6], [-126.9, 24.6]].map(([lon, lat]) => { const p = LL(lon, lat); return [p[0], 0, p[1]]; });
    const portrait = () => vw / vh < 0.85;
    const defaultPitch = () => portrait() ? 1.08 : 1.04;
    function fitFor(yaw, pitch) {
      let tx = 0.3, tz = 0.2, dist = 40; const mx = 0.03, myTop = 0.05, myBot = 0.05;
      for (let it = 0; it < 3; it++) {
        let lo = 3, hi = 200; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of FIT_PTS) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) { ok = false; break; } } if (ok) hi = d; else lo = d; }
        dist = hi; const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of FIT_PTS) { const v = M.ap4(V, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const ty2 = Math.tan(fovy / 2), ox = ((x0 + x1) / 2) * dist * ty2 * vw / vh, oy = ((y0 + y1) / 2 - (myBot - myTop)) * dist * ty2 / Math.sin(pitch) * 0.8;
        tx += Math.cos(yaw) * ox - Math.sin(yaw) * oy; tz += -Math.sin(yaw) * ox - Math.cos(yaw) * oy;
      }
      return { yaw, pitch, dist, tx, tz };
    }
    function fit(instant) {
      // a tall screen turns the continent on its side (east at the top), which doubles its size on a phone
      const pitch = defaultPitch(); let best = fitFor(0, pitch);
      if (portrait()) { const f = fitFor(-Math.PI / 2 + 0.1, pitch); if (f.dist < best.dist * 0.85) best = f; }
      cam.fitDist = best.dist; cam.maxD = best.dist * 1.35; cam.minD = Math.max(3.2, best.dist * 0.13); cam.fit = best;
      if (cam.home) { Object.assign(cam.ty, best); if (instant) Object.assign(cam, { yaw: best.yaw, pitch: best.pitch, dist: best.dist, tx: best.tx, tz: best.tz }); }
    }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; fit(!cam.ready); cam.ready = true; if (drawReady) { updateCam(0); render3D(); render2D(); } }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 6), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; const s = cam.shake * 0.004 * cam.dist / 10;
      VP = s ? M.mul(M.persp(fovy, vw / vh, Math.max(0.1, cam.dist * 0.04), cam.dist * 4 + 40), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]], v.c, [0, 1, 0])) : v.VP;
      IVP = M.inv(VP); uPx = 2 * cam.dist * Math.tan(fovy / 2) / vh;
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    // a screen point to the ground (the land or the sea surface)
    function pick(sx, sy) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (d[1] >= -1e-4) return null; let t = (1.3 - A[1]) / d[1]; if (t < 0) t = 0; const stp = Math.max(0.02, cam.dist * 0.004);
      let prev = t; for (let i = 0; i < 1500; i++) { const x = A[0] + d[0] * t, y = A[1] + d[1] * t, z = A[2] + d[2] * t; if (y <= hAt(x, z)) { let lo = prev, hi = t; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2, yy = A[1] + d[1] * m; if (yy <= hAt(A[0] + d[0] * m, A[2] + d[2] * m)) hi = m; else lo = m; } return [A[0] + d[0] * hi, A[1] + d[1] * hi, A[2] + d[2] * hi]; } prev = t; t += stp; if (y < -0.5) break; }
      return null;
    }
    const clampPan = () => { cam.ty.tx = clamp(cam.ty.tx, X0 + 1, X1 - 1); cam.ty.tz = clamp(cam.ty.tz, Z0 + 0.5, Z1 - 0.5); };
    function focusXZ(x, z, dist) { if (cam.user > 0) return; cam.home = false; cam.ty.tx = x; cam.ty.tz = z; if (dist) cam.ty.dist = clamp(dist, cam.minD, cam.maxD); clampPan(); }
    // keep the action on screen: pan only if it would be near the edge or off it
    function bringIntoView(P, dist) { if (cam.user > 0) return; const p = project(P); const off = !p || p[0] < vw * 0.16 || p[0] > vw * 0.84 || p[1] < vh * 0.18 || p[1] > vh * 0.8; if (off) { cam.home = false; cam.ty.tx = P[0]; cam.ty.tz = P[2]; clampPan(); } if (dist && cam.ty.dist > dist) { cam.home = false; cam.ty.dist = dist; } }
    // pacing (Andy's rule, Nov 29, 2026): everyone else's actions (bots, other people online or on this device) play at full
    // length with a "what it picked" and a "where it's going" beat first; your own already-known moves play quicker.
    // "Fast bots" (menu) drops the extra beats and speeds the rest up.
    const fast = () => !!(hooks.fastBots && hooks.fastBots());
    let playMine = false, runSpeed = 1, seqHL = null, skipAll = false;
    const speed = () => (root.LS_TEST_SPEED || 1) * (reduced ? 0.35 : 1) * (playMine ? 0.75 : fast() ? 0.45 : 1);
    const mineFx = f => { if (hooks.watchAll && hooks.watchAll()) return false; const pw = f.pw != null ? f.pw : 0; return Array.isArray(viewer) && viewer.includes(pw); };
    const watch = () => !playMine && !fast();

    // ---------- state and the event replay ----------
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0, fighting = null;
    const queue = []; let cur = null, curT = 0;
    const tokens = [], parts = [], labels = [], beams = [], tracers = [], rises = [], flags = [];
    const snapVis = s => ({ own: s.own.slice(), n: s.n.map(u => Object.assign({}, u)), laser: s.laser.slice() });
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) return;
      hlDirty = true;
      if (!prev || prev.gid !== s.gid || !vis) { vis = snapVis(s); resetQ(); lastSeq = s.fx.seq; buildOwn(); if (s.v === 0) for (const f of s.fxq || []) play(f); return; } // a brand-new war: announce the first turn and its landing summary
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = snapVis(s); buildOwn(); lastSeq = s.fx.seq; resetQ(); return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
    }
    function sync() { if (!st) return; vis = snapVis(st); if (vis.own.join(',') !== ownKey) buildOwn(); }
    const busy = () => !!cur || queue.length > 0;
    const resetQ = () => { queue.length = 0; cur = null; tokens.length = 0; fighting = null; seqHL = null; skipAll = false; hlDirty = true; };
    let playing = '', playF = null;
    const step = (dur, start, tick, end) => { const kind = playing, sp = speed(), mine = playMine; queue.push({ kind, mine, dur: dur * sp, nom: dur * sp / (root.LS_TEST_SPEED || 1), start: () => { runSpeed = sp; hooks.begin && hooks.begin(kind); (start || (() => {}))(); }, tick: tick || (() => {}), end: end || (() => {}) }); };
    // tell the UI what is on screen now (the caption under the map, and the test log)
    const tell = (stage, f, text) => hooks.seq && hooks.seq({ stage, kind: f.kind, pw: f.pw != null ? f.pw : 0, seq: f.seq, mine: cur ? cur.mine : playMine, text, at: f.to != null ? f.to : f.at, gt: +t.toFixed(3), dur: cur ? +cur.nom.toFixed(2) : 0 });
    // a beat that only shows something: the unit picked, or where it's going (highlights, a pin, a caption)
    const beat = (dur, stage, f, hl, text, P, dist) => step(dur, () => { seqHL = hl; hlDirty = true; if (P) bringIntoView(P, dist); tell(stage, f, text); }, null, () => { seqHL = null; hlDirty = true; });
    const PWN = pw => LS.POWERS[pw].short, ONE = k => LS.KIND[k].one, NM = x => N[x].name;
    const label = (text, P, color, dur, big) => { let lift = 0; for (const l of labels) if (Math.hypot(l.P[0] - P[0], l.P[2] - P[2]) < 0.8 && t - l.t0 < l.dur) { if (big && l.big) l.dur = Math.min(l.dur, t - l.t0 + 0.15); /* a new headline at the same spot replaces the old one */ else if (t - l.t0 < l.dur * 0.8) lift += 0.32; } labels.push({ text, P: [P[0], P[1] + lift, P[2]], color: color || '#fff4d6', t0: t, dur: dur || 1.6, big }); };
    const applyAfter = after => { let o = false; for (const k in after) { const a = after[k]; if (vis.own[k] !== a.o) o = true; vis.own[k] = a.o; vis.n[k] = Object.assign({}, a.n); vis.laser[k] = a.l; } if (o) buildOwn(); };
    const snd = k => !skipAll && hooks.sound && hooks.sound(k);
    const ptOf = x => SC.STAND[x];
    const cityOf = x => { const c = SC.cityXZ[x]; return [c[0], hAt(c[0], c[1]), c[1]]; };
    const towerTop = x => { const p = SC.TOWER[x]; return [p[0], p[1] + 0.66 * TS, p[2]]; };
    const TS = 1.15; // laser tower scale
    // where landing craft come in from: far offshore, or from deep in Mexico
    function offMap(z) { const s = ptOf(z), n = N[z]; if (n.power === 1) return [Math.max(X0 + 0.25, s[0] - 3.2), 0, s[2] + 0.5]; if (n.power === 3) return [Math.min(X1 - 0.25, s[0] + 3.2), 0, s[2] + 0.7]; return [s[0] + 0.3, hAt(s[0] + 0.3, Z1 - 0.2), Z1 - 0.2]; }
    // a smooth route through the stand points
    function route(pts) { if (pts.length < 2) return pts; let r = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(4, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.12)); for (let k = i ? 1 : 0; k <= n; k++) r.push([a[0] + (b[0] - a[0]) * k / n, a[2] + (b[2] - a[2]) * k / n]); } if (pts.length > 2) r = chaikin(r, 3); return r; }
    function alongR(r, u) { let L = 0; const acc = [0]; for (let i = 1; i < r.length; i++) { L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); acc.push(L); } const s = u * L; let i = 1; while (i < r.length - 1 && acc[i] < s) i++; const a = r[i - 1], b = r[i], f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }

    function play(f) {
      const k = f.kind; playing = k; playF = f; playMine = mineFx(f);
      if (k === 'turn') { step(0.15, () => { hooks.turn && hooks.turn(f); if (cam.user <= 0 && !cam.home) { cam.home = true; fit(false); } }); return; }
      if (k === 'wave') { step(watch() ? 1.4 : 0.6, () => { tell('muster', f, `${LS.POWERS[f.pw].name} lands ${LS.desc(f.u)}`); hooks.wave && hooks.wave(f); const zs = N.filter(n => n.zone && n.power === f.pw); if (zs.length) { const P = zs.map(z => ptOf(z.id)); focusXZ(P.reduce((s, p) => s + p[0], 0) / P.length + (f.pw === 1 ? 2.5 : f.pw === 3 ? -2.5 : 0), P.reduce((s, p) => s + p[2], 0) / P.length + (f.pw === 2 ? -1.5 : 0), cam.fitDist * (portrait() ? 0.75 : 0.6)); } }); return; }
      if (k === 'land') {
        const P1 = ptOf(f.at), P0 = offMap(f.at), sea = N[f.at].sea, tok = { pw: f.pw, u: { [f.k]: 1 }, P: P0.slice(), face: Math.atan2(P1[0] - P0[0], P1[2] - P0[2]), sea, craft: sea };
        let lw = 0;
        if (watch()) beat(0.5, 'target', f, { marks: [f.at], markGlyph: '✚' }, `${PWN(f.pw)}: a ${ONE(f.k)} lands at ${NM(f.at)}`, P1);
        step(watch() ? 0.7 : 0.6, () => { tokens.push(tok); bringIntoView(P1); tell('move', f, `${PWN(f.pw)}: a ${ONE(f.k)} lands at ${NM(f.at)}`); snd(sea ? 'boat' : 'engine'); }, q => { const e = easeOut(q); tok.P = [P0[0] + (P1[0] - P0[0]) * e, 0, P0[2] + (P1[2] - P0[2]) * e]; tok.P[1] = sea ? 0 : hAt(tok.P[0], tok.P[2]); if (t - lw > 0.03) { lw = t; if (sea) wake(tok.P); else dust(tok.P); } }, () => { tokens.splice(tokens.indexOf(tok), 1); applyAfter(f.after); if (sea) splash(P1, 6); });
        return;
      }
      if (k === 'move') {
        const pts = [ptOf(f.from)].concat(f.path.map(ptOf)), r = route(pts);
        const air = !f.u.i && !f.u.p && !f.u.m && !f.u.t, tok = { pw: f.pw, u: f.u, P: pts[0].slice(), face: 0, air };
        let ld = 0; const e0 = pts[pts.length - 1], mid = [(pts[0][0] + e0[0]) / 2, 0, (pts[0][2] + e0[2]) / 2];
        if (watch()) {
          beat(0.8, 'select', f, { sel: f.from }, `${PWN(f.pw)}: ${LS.desc(f.u)} in ${NM(f.from)}`, pts[0]);
          beat(0.8, 'target', f, { sel: f.from, dests: [{ to: f.to, enter: !!f.cap }], path: r }, `${PWN(f.pw)}: ${LS.desc(f.u)}, ${NM(f.from)} to ${NM(f.to)}${f.cap ? ' (takes it)' : ''}`, mid);
        }
        step(Math.max(0.8, (pts.length - 1) * 0.6), () => {
          const a = vis.n[f.from]; for (const q of KINDS) a[q] = Math.max(0, a[q] - (f.u[q] || 0));
          tokens.push(tok); bringIntoView(mid); tell('move', f, `${PWN(f.pw)}: ${LS.desc(f.u)}, ${NM(f.from)} to ${NM(f.to)}`);
          snd(air ? 'rotor' : 'engine');
        }, q => {
          const a = alongR(r, ease(q)); const g = Math.max(0, hAt(a.x, a.z)); tok.face = a.face;
          tok.P = [a.x, air ? g + Math.sin(q * Math.PI) * 0.35 : (N[f.from].zone && N[f.from].sea && q < 0.3 ? Math.max(0, g) : g), a.z];
          if (!air && t - ld > 0.06) { ld = t; dust(tok.P); }
        }, () => {
          tokens.splice(tokens.indexOf(tok), 1); applyAfter(f.after);
          if (f.cap && hooks.flow) hooks.flow(f);
          if (f.cap) { flag(f.to, f.pw); snd(N[f.to].city ? 'capture' : 'flag'); if (f.cap.laser && f.pw !== 0) { boom(towerTop(f.to), 1.4); label('Laser tower destroyed!', cityOf(f.to), '#ff9a80', 1.6); } if (N[f.to].city) label(f.pw === 0 ? `${N[f.to].name} is free!` : `${N[f.to].name} falls`, cityOf(f.to), f.pw === 0 ? '#bcd6ff' : LS.POWERS[f.pw].light, 1.8, true); }
        });
        return;
      }
      if (k === 'battle') {
        const T0 = ptOf(f.at), from = f.from.map(ptOf);
        if (watch()) beat(1.0, 'select', f, { sources: f.from.slice(), targets: [f.at] }, `${PWN(f.pw)} picks ${NM(f.at)}: ${LS.desc(f.A)} attack from ${f.from.map(NM).join(', ')}`, T0);
        step(0.9, () => { fighting = f.at; tell('battle', f, `${PWN(f.pw)} attacks ${NM(f.at)}`); if (cam.user <= 0) { const F = from.reduce((a, p) => [a[0] + p[0] / from.length, a[1] + p[2] / from.length], [0, 0]); focusXZ(T0[0] * 0.65 + F[0] * 0.35, T0[2] * 0.65 + F[1] * 0.35 - 0.3, Math.min(cam.ty.dist, cam.fitDist * 0.34)); } snd('alarm'); label('Battle!', T0, '#ffd36b', 1.2, true); hooks.battle && hooks.battle(f, 0); });
        // the defender fires first: tracers from the target to the attackers
        step(1.0, () => { hooks.battle && hooks.battle(f, 1); tell('dice', f, `${NM(f.at)} fires first: ${f.dShots.filter(q => q.res === 'hit').length} hit${f.dShots.filter(q => q.res === 'hit').length === 1 ? '' : 's'}`); snd('guns'); }, q => {
          const n = f.dShots.length; for (let i = 0; i < n; i++) { const s0 = i / Math.max(1, n) * 0.7; if (q >= s0 && !f.dShots[i]._f) { f.dShots[i]._f = 1; shot(T0, from[i % from.length], f.dShots[i]); } }
        }, () => { for (const s of f.dShots) delete s._f; });
        step(1.0, () => { hooks.battle && hooks.battle(f, 2); tell('dice', f, `${PWN(f.pw)} fires back: ${f.aShots.filter(q => q.res === 'hit').length} hit${f.aShots.filter(q => q.res === 'hit').length === 1 ? '' : 's'}`); snd('guns'); }, q => {
          const n = f.aShots.length; for (let i = 0; i < n; i++) { const s0 = i / Math.max(1, n) * 0.7; if (q >= s0 && !f.aShots[i]._f) { f.aShots[i]._f = 1; shot(from[i % from.length], T0, f.aShots[i]); } }
        }, () => { for (const s of f.aShots) delete s._f; });
        if (f.retreat) for (const r of f.retreat) {
          const P1 = ptOf(r.to), tok = { pw: f.def, u: { [r.k]: 1 }, P: T0.slice(), face: Math.atan2(P1[0] - T0[0], P1[2] - T0[2]) };
          step(0.55, () => { tokens.push(tok); vis.n[f.at][r.k] = Math.max(0, vis.n[f.at][r.k] - 1); label('Falls back', T0, '#ffe7a0', 1); }, q => { const e = ease(q), x = T0[0] + (P1[0] - T0[0]) * e, z = T0[2] + (P1[2] - T0[2]) * e; tok.P = [x, Math.max(0, hAt(x, z)), z]; }, () => { tokens.splice(tokens.indexOf(tok), 1); });
        }
        step(watch() ? 1.0 : 0.7, () => { fighting = null; applyAfter(f.after); hooks.battle && hooks.battle(f, 3); if (f.cleared) { label(`${N[f.at].name} is clear`, T0, '#ffd36b', 1.5, true); snd('cheer'); } else label('Holds!', T0, LS.POWERS[f.def].light, 1.3, true); });
        return;
      }
      if (k === 'laser') {
        const A = towerTop(f.from), B0 = ptOf(f.at), B = [B0[0], B0[1] + 0.12, B0[2]];
        if (watch()) beat(0.9, 'target', f, { sel: f.from, marks: [f.at], markRGB: '120,230,255', markGlyph: '✸' }, `The ${NM(f.from)} tower aims at ${NM(f.at)}`, [(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2]);
        step(1.0, () => { bringIntoView([(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2]); tell('move', f, `The ${NM(f.from)} tower fires at ${NM(f.at)}`); snd('laser'); beams.push({ A, B, t0: t, hit: f.hit, dur: 0.9 * runSpeed }); flash(A, 0.6, true); hooks.laser && hooks.laser(f); }, null, () => { applyAfter(f.after); hooks.flow && hooks.flow(f); if (f.hit) { boom(B, 1.1); snd('boom'); label(`${LS.KIND[f.k].one} destroyed`, B0, '#9ff4ff', 1.3); } else { sparks(B, 8); label('Miss', B0, '#cfd8e0', 1); } });
        return;
      }
      if (k === 'laserBuilt') { const P = SC.TOWER[f.at]; if (watch()) beat(0.8, 'target', f, { marks: [f.at], markRGB: '120,230,255', markGlyph: '▲' }, `A laser tower for ${NM(f.at)}`, P); step(1.0, () => { bringIntoView(P); tell('move', f, `A laser tower rises over ${NM(f.at)}`); rises.push({ at: f.at, t0: t }); applyAfter(f.after); hooks.flow && hooks.flow(f); snd('build'); sparks([P[0], P[1] + 0.2, P[2]], 16); label('Laser tower', cityOf(f.at), '#9ff4ff', 1.4); }); return; }
      if (k === 'card') { step(watch() ? 1.5 : 1.1, () => { tell('card', f, 'A partisan card is played'); hooks.card && hooks.card(f); snd('radio'); }); return; }
      if (k === 'place') {
        const P1 = ptOf(f.at), tok = { pw: 0, u: { [f.k]: 1 }, P: [P1[0], P1[1] + 2.2, P1[2]], chute: true, face: 0 };
        if (watch()) beat(0.5, 'target', f, { marks: [f.at], markGlyph: '✚' }, `A ${ONE(f.k)} for ${NM(f.at)}`, P1);
        step(0.8, () => { tokens.push(tok); bringIntoView(P1); tell('move', f, `A ${ONE(f.k)} drops into ${NM(f.at)}`); snd('drop'); }, q => { tok.P = [P1[0] + Math.sin(q * 5) * 0.05, P1[1] + 2.2 * (1 - easeOut(q)), P1[2]]; }, () => { tokens.splice(tokens.indexOf(tok), 1); applyAfter(f.after); dust(P1); dust(P1); if (f.cap && hooks.flow) hooks.flow(f); if (f.cap) { flag(f.at, 0); if (N[f.at].city) label(`${N[f.at].name} is free!`, cityOf(f.at), '#bcd6ff', 1.8, true); } });
        return;
      }
      if (k === 'supply') {
        const xs = Object.keys(f.lost).map(Number);
        step(1.3, () => { snd('bad'); xs.forEach(x => { const P = ptOf(x); label('🏳️ Out of supply', P, '#fff', 1.6); smoke(P, 8); }); bringIntoView(ptOf(xs[0])); }, null, () => { applyAfter(f.after); hooks.flow && hooks.flow(f); });
        return;
      }
      if (k === 'round') { step(0.3, () => hooks.round && hooks.round(f)); return; }
      if (k === 'draw') { step(0.2, () => hooks.draw && hooks.draw(f)); return; }
      if (k === 'over') { step(0.6, () => hooks.over && hooks.over(f)); return; }
    }
    function flag(x, pw) { flags.push({ x, pw, t0: t }); }
    function shot(A, B, s) {
      const air = s.k === 'h' || s.k === 'b', j = () => (Math.random() - 0.5) * 0.18;
      const a = [A[0] + j(), A[1] + (air ? 0.32 : 0.08), A[2] + j()], b = [B[0] + j() * 1.4, B[1] + 0.06, B[2] + j() * 1.4];
      tracers.push({ a, b, t0: t, res: s.res, dur: 0.38 * runSpeed });
      flash(a, 0.3);
      if (s.res === 'hit') setTimeout(() => boom(b, 0.75), 300 * runSpeed); else if (s.res === 'back') setTimeout(() => sparks(b, 6), 300 * runSpeed); else setTimeout(() => dust(b), 300 * runSpeed);
    }
    // ---------- particles (3D points, drawn as sprites on the 2D layer) ----------
    const part = (P, V, life, kind, s, extra) => parts.push(Object.assign({ P: P.slice(), V, life: 0, max: life, kind, s }, extra || {}));
    function dust(P) { for (let i = 0; i < 2; i++) part([P[0] + (Math.random() - 0.5) * 0.1, P[1] + 0.02, P[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.1, 0.08 + Math.random() * 0.06, (Math.random() - 0.5) * 0.1], 0.9, 'dust', 0.05 + Math.random() * 0.04); }
    function wake(P) { for (let i = 0; i < 2; i++) part([P[0] + (Math.random() - 0.5) * 0.12, 0.005, P[2] + (Math.random() - 0.5) * 0.12], [(Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08], 1.6, 'foam', 0.07); }
    function splash(P, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; part([P[0], 0.02, P[2]], [Math.cos(a) * 0.25, 0.4 + Math.random() * 0.3, Math.sin(a) * 0.25], 0.7, 'drop', 0.012); } }
    function sparks(P, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.6; part(P, [Math.cos(a) * v, 0.3 + Math.random() * 0.6, Math.sin(a) * v], 0.6, 'spark', 0.012); } }
    function smoke(P, n) { for (let i = 0; i < n; i++) part([P[0] + (Math.random() - 0.5) * 0.15, P[1] + 0.05, P[2] + (Math.random() - 0.5) * 0.15], [0.05 + (Math.random() - 0.5) * 0.06, 0.12 + Math.random() * 0.12, (Math.random() - 0.5) * 0.06], 2.2, 'smoke', 0.07 + Math.random() * 0.05); }
    function flash(P, s, cyan) { part(P, [0, 0, 0], 0.14, cyan ? 'cflash' : 'flash', 0.05 * (s || 1) * 3); }
    function boom(P, k) {
      part([P[0], P[1] + 0.05, P[2]], [0, 0, 0], 0.4, 'flash', 0.22 * k); part([P[0], P[1] + 0.06, P[2]], [0, 0.15, 0], 0.7, 'fire', 0.12 * k);
      part([P[0], P[1] + 0.01, P[2]], [0, 0, 0], 0.6, 'ring', 0.4 * k);
      sparks(P, Math.round(10 * k)); for (let i = 0; i < 6 * k; i++) part([P[0] + (Math.random() - 0.5) * 0.1, P[1] + 0.06, P[2] + (Math.random() - 0.5) * 0.1], [(Math.random() - 0.5) * 0.25, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.25], 1.8, 'smoke', 0.08 + Math.random() * 0.06);
      for (let i = 0; i < 6 * k; i++) { const a = Math.random() * TAU, v = 0.3 + Math.random() * 0.5; part([P[0], P[1] + 0.05, P[2]], [Math.cos(a) * v, 0.6 + Math.random() * 0.8, Math.sin(a) * v], 0.9, 'debris', 0.012); }
      cam.shake = Math.max(cam.shake, 6 * k);
    }

    // ---------- the frame ----------
    let last = performance.now(), smokeT = 0, frozen = false;
    function frame(now) {
      const rawDt = Math.max(0, Math.min(0.05, (now - last) / 1000)), dt = frozen ? 0 : rawDt; last = Math.max(last, now); t += dt;
      // the event queue, one step after another; Skip runs the rest through at once (a pause holds even that)
      for (let g = 0, first = true; g < 400; g++, first = false) {
        if (!cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
        if (cur) { if (skipAll && !frozen) curT = cur.dur; else if (first && !frozen) curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && !cur) { skipAll = false; sync(); hooks.idle && hooks.idle(); } } }
        if (!skipAll || frozen || (!cur && !queue.length)) break;
      }
      if (cam.user > 0) cam.user -= dt;
      cam.shake *= Math.pow(0.02, dt);
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'debris' || q.kind === 'drop' || q.kind === 'spark') q.V[1] -= 2.4 * dt; else { q.V[0] *= 0.985; q.V[2] *= 0.985; } if (q.life > q.max) parts.splice(i, 1); }
      // occupied cities smoulder
      smokeT += dt; if (vis && smokeT > 0.45 && !reduced) { smokeT = 0; for (const n of N) if (n.city && vis.own[n.id] !== 0 && Math.random() < 0.5) { const c = cityOf(n.id); part([c[0] + (Math.random() - 0.5) * 0.2, c[1] + 0.12, c[2] + (Math.random() - 0.5) * 0.2], [0.06, 0.1 + Math.random() * 0.05, 0.02], 3.2, 'haze', 0.06); } }
      updateCam(rawDt); // the camera still settles on the action during a pause
      const realUI = ui; if (seqHL) ui = Object.assign({ hover: realUI.hover }, seqHL);
      if (hlDirty || ui.dests || ui.targets || ui.marks || ui.battleAt != null || fighting != null || wasFight) { wasFight = fighting != null; updatePal(); }
      render3D(); render2D(); ui = realUI;
      root.requestAnimationFrame(frame);
    }
    // ---- the highlight palette (one row per territory)
    let hlDirty = true, wasFight = false;
    function updatePal() {
      hlDirty = false; palData.fill(0); const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      const set = (x, rgb, a) => { const o = (128 + x) * 4; palData[o] = rgb[0]; palData[o + 1] = rgb[1]; palData[o + 2] = rgb[2]; palData[o + 3] = Math.round(clamp(a, 0, 1) * 255); };
      const rgbOf = s => s.split(',').map(Number);
      if (ui.dests) for (const d of ui.dests) set(d.to, d.enter ? [255, 140, 50] : [255, 214, 100], 0.3 + 0.16 * pulse);
      if (ui.marks) for (const x of ui.marks) set(x, rgbOf(ui.markRGB || '255,230,150'), 0.26 + 0.16 * pulse);
      if (ui.targets) for (const x of ui.targets) set(x, [235, 60, 45], 0.22 + 0.16 * pulse);
      { const ba = fighting != null ? fighting : ui.battleAt; if (ba != null) set(ba, [255, 70, 40], 0.16 + 0.16 * pulse); }
      if (ui.sel != null && !(ui.targets && ui.targets.includes(ui.sel))) set(ui.sel, [255, 250, 230], 0.34);
      gl.bindTexture(gl.TEXTURE_2D, T_PAL); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 4, gl.RGBA, gl.UNSIGNED_BYTE, palData);
    }
    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); if (U.uLight) gl.uniform3fv(U.uLight, LIGHT); if (U.uEye) gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      if (U.uFogC) { gl.uniform3fv(U.uFogC, [0.16, 0.2, 0.27]); gl.uniform1f(U.uFogN, cam.dist * 1.0); gl.uniform1f(U.uFogF, cam.dist * 2.4); }
      if (U.uDetail) gl.uniform1f(U.uDetail, clamp(1.5 - cam.dist / 20, 0.2, 1)); if (U.uPx) gl.uniform1f(U.uPx, uPx);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    // unit models in the world: a little bigger when the camera is far out, so they still read
    const UK = () => 0.2 * clamp(Math.pow(cam.dist / (cam.fitDist * 0.4), 0.3), 0.85, 1.12);
    const SLOTS = [[], [[0, 0]], [[-0.62, 0.05], [0.62, -0.05]], [[-0.72, 0.3], [0.72, 0.3], [0, -0.58]], [[-0.66, 0.52], [0.66, 0.52], [-0.66, -0.52], [0.66, -0.52]], [[-0.84, 0.55], [0.84, 0.55], [-0.84, -0.55], [0.84, -0.55], [0, 0]]];
    const unitMesh = (k, pw) => model(k + pw, () => k === 'i' ? infantry(pw) : k === 'p' ? partisans(pw) : k === 'm' ? mobile(pw) : k === 't' ? hovertank(pw) : k === 'h' ? heli(pw) : bomber(pw));
    // the parts of one stack: [{ mesh, M, opt, air, g }]
    function stackParts(P, u, pw, face, o) {
      o = o || {}; const out = [], s = UK(), list = []; for (const k of KINDS) for (let n = 0; n < (u[k] || 0); n++) list.push(k);
      const ground = list.filter(k => k !== 'h' && k !== 'b'), air = list.filter(k => k === 'h' || k === 'b');
      const base = M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(face), M.S(s)));
      const add = (m, l, opt, isAir) => out.push({ mesh: m, M: M.mul(base, l), opt, air: isAir });
      const sl = SLOTS[Math.min(5, ground.length)] || [];
      let r = 0.95; for (const p of sl) r = Math.max(r, Math.hypot(p[0], p[1]) + 0.72);
      const onShip = o.ship, lift = onShip ? 0.18 : 0.1;
      if (onShip) add(model('tr' + pw, () => transport(pw)), M.mul(M.T(0, Math.sin(t * 1.6 + P[0]) * 0.03 - 0.02, 0), M.mul(M.Ry(-0.5), M.mul(M.Rz(Math.sin(t * 1.3 + P[2]) * 0.02), M.S(r / 1.0, 1, r / 2.0)))), { base: 1 });
      else if (o.craft) add(model('lc' + pw, () => landingCraft(pw)), M.mul(M.T(0, Math.sin(t * 3) * 0.02, 0), M.S(1.35)), { base: 1 });
      else if (!o.bare) add(model('base' + pw + r.toFixed(2), () => baseModel(pw, r)), M.id(), { base: 1 });
      ground.forEach((k, i) => { const p = sl[i] || [0, 0]; const bob = k === 't' ? 0.28 + Math.sin(t * 2.2 + i + P[0] * 3) * 0.05 : 0; add(unitMesh(k, pw), M.mul(M.T(p[0], lift + bob + (o.craft ? 0.18 : 0), p[1]), M.mul(M.Ry(k === 'i' || k === 'p' ? 0 : 0.0), M.S(k === 'm' || k === 't' ? 0.92 : 1))), { kind: k }); if (k === 't') out[out.length - 1].hover = [p[0], p[1]]; });
      air.forEach((k, i) => {
        const n = air.length, a = (i / Math.max(1, n)) * TAU + 0.6 + (n > 1 ? 0 : 0), rr = n > 1 ? 0.75 : 0, x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.8, alt = (k === 'h' ? 2.3 : 3.4) + Math.sin(t * 1.7 + i * 2 + P[0]) * 0.12 + (o.air ? 0 : 0);
        if (k === 'h') { const m = M.mul(M.T(x, alt, z), M.Rz(Math.sin(t * 1.2 + i) * 0.05)); add(unitMesh('h', pw), m, { kind: 'h' }, true); add(model('rotor', rotor), M.mul(m, M.mul(M.T(0, 0.68, 0.05), M.Ry(t * 24 + i))), { rotor: 1 }, true); add(model('trotor', tailRotor), M.mul(m, M.mul(M.T(0.05, 0.6, -1.26), M.Rx(t * 30))), { kind: 'r' }, true); }
        else { const m = M.mul(M.T(x * 1.1, alt, z), M.mul(M.Rz(Math.sin(t * 0.9 + i) * 0.12), M.S(1.15))); add(unitMesh('b', pw), m, { kind: 'b' }, true); }
      });
      return { out, r: r * s, top: P[1] + s * (air.some(k => k === 'b') ? 4.0 : air.length ? 3.1 : ground.some(k => k === 't') ? 1.1 : 1.1) };
    }
    let drawn = [];
    const stackFace = () => cam.yaw + 0.55;
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const P of [PO, PT, PW, PR]) { curP = null; use(P); }
      drawGrid(PT, scene.tv, scene.ti, scene.tn);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -3); draw(scene.decal); gl.disable(gl.POLYGON_OFFSET_FILL);
      draw(scene.deco);
      if (!vis) { finishWater(); return; }
      // cities (an occupied city is darker and tinted by its occupier)
      for (const n of N) if (n.city && scene.city[n.id]) { const o = vis.own[n.id]; draw(scene.city[n.id], ID, o === 0 ? WHITE : mix([0.78, 0.76, 0.76], hex(COL(o)), 0.18).concat(1)); }
      // fleets offshore bob at anchor
      for (const f of SC.fleet) draw(model('ws' + f.pw + (f.big ? 'b' : 's'), () => warship(f.pw, f.big)), M.mul(M.T(f.x, Math.sin(t * 1.4 + f.ph) * 0.006, f.z), M.mul(M.Ry(f.rot), M.mul(M.Rz(Math.sin(t * 1.1 + f.ph) * 0.03), M.S(0.3)))));
      // laser towers (rising when just built) and city flags
      const towers = [];
      for (const n of N) if (n.city) {
        if (vis.laser[n.id]) { const P = SC.TOWER[n.id], r = rises.find(q => q.at === n.id), g = r ? easeOut(Math.min(1, (t - r.t0) / 0.9)) : 1; const m = M.mul(M.T(P[0], P[1] - 0.01, P[2]), M.S(TS, TS * Math.max(0.02, g), TS)); draw(model('tower', towerModel), m, null, { glow: 0.3 + 0.3 * Math.sin(t * 3 + n.id) }); towers.push(m); }
        const o = vis.own[n.id], c = SC.cityXZ[n.id], big = BIGC[n.name] || 1, fp = [c[0] + 0.02, hAt(c[0], c[1]), c[1] + 0.02], ph = 0.16 + 0.12 * Math.min(2.2, big);
        draw(model('pole' + ph.toFixed(2), () => poleModel(ph)), M.T(fp[0], fp[1], fp[2]));
        draw(model('flag' + o, () => flagModel(o, 0.13, 0.08)), M.T(fp[0], fp[1] + ph - 0.085, fp[2]), null, { flag: 1 + n.id * 0.37 });
      }
      // planted flags when land changes hands
      for (let i = flags.length - 1; i >= 0; i--) { const f = flags[i], a = (t - f.t0) / 2.6; if (a > 1) { flags.splice(i, 1); continue; } const P = ptOf(f.x), drop = easeOut(Math.min(1, a * 3)), sc = a > 0.85 ? (1 - a) / 0.15 : 1, x = P[0] - 0.28, z = P[2] - 0.12, y = Math.max(0, hAt(x, z)) + (1 - drop) * 1.2; draw(model('pole.35', () => poleModel(0.35)), M.mul(M.T(x, y, z), M.S(1, sc, 1))); draw(model('flag' + f.pw + 'L', () => flagModel(f.pw, 0.2, 0.13)), M.mul(M.T(x, y + 0.35 * sc - 0.13, z), M.S(sc)), null, { flag: 3 + i }); }
      // the stacks
      drawn = [];
      const face = stackFace();
      for (let x = 0; x < N.length; x++) { const u = vis.n[x]; if (!tot(u)) continue; const P = ptOf(x), sp = stackParts(P, u, vis.own[x], face, { ship: N[x].zone && N[x].sea }); drawn.push({ x, P, sp, pw: vis.own[x] }); }
      for (const tk of tokens) { const sp = stackParts(tk.P, tk.u, tk.pw, tk.face, { craft: tk.craft, bare: !tk.craft }); drawn.push({ tok: tk, P: tk.P, sp, pw: tk.pw }); if (tk.chute) { const top = tk.P[1] + UK() * 1.2 + 0.3; draw(model('chute', chuteModel), M.mul(M.T(tk.P[0], top, tk.P[2]), M.S(0.22, 0.22, 0.22))); tk.chuteTop = top; } }
      const sel = ui.sel;
      for (const d of drawn) for (const m of d.sp.out) draw(m.mesh, m.M, null, m.opt && m.opt.rotor ? { unlit: 0 } : null);
      finishWater();
      // territory borders and frontlines, draped
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
      drawRibbon(RB.b, 0, RB.n, 0.75, 0, null, 0, false);
      if (frontN) { drawRibbon(frontBuf, 0, frontN, 1.6, 0, [1, 1, 1, 0.95], 0, false); }
      // shadows (one darkening per pixel, through the stencil)
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.polygonOffset(-1, -2);
      for (const d of drawn) { const g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.004; const S0 = SHADOW(g); for (const m of d.sp.out) { if (m.opt && (m.opt.base)) continue; draw(m.mesh, M.mul(S0, m.M), [0.03, 0.04, 0.06, m.air ? 0.22 : 0.34], { unlit: true }); } }
      for (const m of towers) draw(model('tower', towerModel), M.mul(SHADOW(0.004 + m[13] * 0 + gAt(m[12], m[14])), m), [0.03, 0.04, 0.06, 0.3], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      // hovertank glow on the ground
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const d of drawn) for (const m of d.sp.out) if (m.hover) { const p = M.ap(m.M, [0, 0, 0]); const g = Math.max(0, gAt(p[0], p[2])) + 0.01; draw(model('disc', discModel), M.mul(M.T(p[0], g, p[2]), M.S(UK() * 0.85)), [0.45, 0.95, 1, 0.55 + 0.15 * Math.sin(t * 6 + p[0] * 9)], { unlit: true }); }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      // rings: gold for your stacks that can still move, white for the selection
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const srcSet = new Set(ui.sources || []);
      for (const d of drawn) {
        if (d.tok) continue; const x = d.x, mine = viewer != null && (viewer.includes ? viewer.includes(d.pw) : viewer === d.pw);
        const isSel = sel === x, src = srcSet.has(x); if (!isSel && !src && !mine) continue;
        const r = d.sp.r, g = Math.max(0, gAt(d.P[0], d.P[2])) + 0.02;
        if (isSel) draw(model('sring', () => ringModel(1.05, 1.32, true)), M.mul(M.T(d.P[0], g, d.P[2]), M.mul(M.Ry(t * 0.9), M.S(r * (1.05 + 0.04 * pulse)))), [1, 0.96, 0.8, 1], { unlit: true });
        else if (src) draw(model('gring', () => ringModel(1.04, 1.24)), M.mul(M.T(d.P[0], g, d.P[2]), M.S(r * (1.04 + 0.06 * pulse))), [1, 0.82, 0.3, 0.6 + 0.4 * pulse], { unlit: true });
        else draw(model('mring', () => ringModel(1.03, 1.13)), M.mul(M.T(d.P[0], g, d.P[2]), M.S(r)), [1, 0.84, 0.36, 0.7], { unlit: true });
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // highlighted territories: glowing outlines drawn over everything
      gl.disable(gl.DEPTH_TEST);
      const outl = (x, rgb, a, w, dash) => { for (const c of byTer[x]) { if (c.kind === 'coast' && false) continue; const off = (c.L === x ? 1 : -1) * w * 0.5; drawRibbon(RB.b, c.start, c.count, w * 0.5, off, rgb.concat(a), dash, false); drawRibbon(RB.b, c.start, c.count, w * 2.2, off + (c.L === x ? 1 : -1) * w * 2, rgb.concat(a * 0.35), 0, true); } };
      const RGBf = s => s.split(',').map(v => Number(v) / 255);
      if (ui.dests) for (const d of ui.dests) outl(d.to, d.enter ? [1, 0.58, 0.2] : [1, 0.84, 0.38], 0.95, 3.0);
      if (ui.marks) for (const x of ui.marks) outl(x, RGBf(ui.markRGB || '255,230,150'), 0.85, 2.4);
      if (ui.targets) for (const x of ui.targets) outl(x, [1, 0.3, 0.22], 0.95, 2.6);
      if (ui.sources) for (const x of ui.sources) outl(x, [1, 0.84, 0.37], 0.6 + 0.4 * pulse, 2.4, 4);
      { const ba = fighting != null ? fighting : ui.battleAt; if (ba != null) outl(ba, [1, 0.32, 0.2], 0.6 + 0.4 * pulse, 3.2); }
      if (ui.hover != null && ui.hover >= 0 && ui.hover !== sel) outl(ui.hover, [1, 1, 1], 0.85, 2.0);
      if (sel != null) { outl(sel, [1, 1, 0.94], 1, 4.2); outl(sel, [1, 0.85, 0.4], 0.5 + 0.4 * pulse, 7); }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function finishWater() {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawGrid(PW, scene.wv, scene.wi, scene.wn);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); drawGrid(PW, scene.rv, null, scene.rn, true); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
    }

    // ---------- the 2D layer: names, badges, markers, beams and effects ----------
    let vignette = null; const hits = [];
    const FONT = '"Barlow Condensed", "Arial Narrow", "Roboto Condensed", Roboto, sans-serif';
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    const placed = []; const overlaps = (r, pad) => placed.some(q => r[0] < q[2] + pad && r[2] > q[0] - pad && r[1] < q[3] + pad && r[3] > q[1] - pad);
    const SPR = {}; const sprite = (k, r, g, b, soft) => SPR[k] || (SPR[k] = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })());
    const SEAS = [['PACIFIC OCEAN', -126.5, 39.5], ['ATLANTIC OCEAN', -69.5, 36.2], ['GULF OF MEXICO', -89.5, 26.6], ['C A N A D A', -100, 50.4], ['M E X I C O', -104.5, 25.6]].map(([n, lon, lat]) => { const p = LL(lon, lat); return { n, P: [p[0], 0, p[1]] }; });
    const CNAME = N.map(n => n.name.toUpperCase());
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0; placed.length = 0;
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.42, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(3,6,12,0)'); vignette.addColorStop(1, 'rgba(3,6,12,0.45)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      if (!st || !vis) return;
      ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), ppu = 1 / uPx; // pixels per world unit at the target
      // 1. stack badges (they come first: they are what you tap)
      const badges = [];
      for (const d of drawn) {
        if (d.tok) continue; const x = d.x, u = vis.n[x], n = tot(u); if (!n) continue;
        const top = project([d.P[0], d.sp.top + 0.04, d.P[2]]), foot = project(d.P); if (!top || !foot) continue;
        const mine = viewer != null && (viewer.includes ? viewer.includes(d.pw) : viewer === d.pw), fs = clamp(ppu * 0.17, 11, 15);
        const close = ppu > 110, txt = String(n), w = Math.max(fs * 1.5, fs * 0.62 * txt.length + fs * 0.9) + (mine ? fs * 0.85 : 0), h = fs * 1.35;
        let bx = top[0], by = top[1] - h * 0.3; let box = [bx - w / 2, by - h / 2, bx + w / 2, by + h / 2];
        if (overlaps(box, 1)) { for (const [dx, dy] of [[w * 0.7, 0], [-w * 0.7, 0], [0, -h - 2], [w * 0.75, -h * 0.8], [-w * 0.75, -h * 0.8]]) { const b2 = [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy]; if (!overlaps(b2, 1)) { box = b2; bx += dx; by += dy; break; } } }
        placed.push(box); badges.push({ d, x, n, mine, bx, by, w, h, fs, foot, close, moved: bx !== top[0] || by !== top[1] - h * 0.3 });
        hits.push({ id: x, x0: Math.min(box[0], foot[0] - d.sp.r * ppu * 1.1), x1: Math.max(box[2], foot[0] + d.sp.r * ppu * 1.1), y0: box[1] - 2, y1: foot[1] + d.sp.r * ppu * 0.6 + 4, d: foot[3] });
      }
      // 2. city names, then (closer in) the other territories and the zones, then the seas
      const zoomK = ppu;
      const nameAt = (x, P, txt, fs, weight, color, pri, dotCol) => {
        const p = project(P); if (!p || p[0] < -60 || p[0] > vw + 60 || p[1] < -20 || p[1] > vh + 20) return;
        ctx.font = `${weight} ${fs}px ${FONT}`; const w = ctx.measureText(txt).width + (dotCol ? fs : 0), y = p[1];
        let box = [p[0] - w / 2 - 2, y - fs * 0.6, p[0] + w / 2 + 2, y + fs * 0.6];
        if (overlaps(box, 1)) { if (pri > 0) return; const b2 = [box[0], box[1] + fs * 1.15, box[2], box[3] + fs * 1.15]; if (overlaps(b2, 1)) return; box = b2; }
        placed.push(box); const cy = (box[1] + box[3]) / 2, tx = (box[0] + box[2]) / 2 + (dotCol ? fs * 0.5 : 0);
        ctx.lineWidth = Math.max(2.5, fs * 0.28); ctx.strokeStyle = 'rgba(6,9,15,.82)'; ctx.strokeText(txt, tx, cy + 0.5); ctx.fillStyle = color; ctx.fillText(txt, tx, cy + 0.5);
        if (dotCol) { const dx = tx - ctx.measureText(txt).width / 2 - fs * 0.55; ctx.beginPath(); ctx.arc(dx, cy, fs * 0.3, 0, TAU); ctx.fillStyle = dotCol; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
      };
      for (const n of N) if (n.city) { const o = vis.own[n.id], c = SC.cityXZ[n.id], fs = clamp(zoomK * 0.17, 10, 14) * (BIGC[n.name] >= 2 ? 1.08 : 1); nameAt(n.id, [c[0], hAt(c[0], c[1]) - 0.02, c[1] + cityR(n.name) + 0.1], CNAME[n.id], fs, 800, o === 0 ? '#f4f7ff' : LS.POWERS[o].light, 0, o === 0 ? null : COL(o)); }
      if (zoomK > 34) for (const n of N) if (!n.city) { const P = ptOf(n.id), hasU = tot(vis.n[n.id]); const fs = clamp(zoomK * 0.14, 10, 13); nameAt(n.id, [P[0], P[1], P[2] + (hasU ? 0.42 : 0)], (n.mountain ? '▲ ' : '') + n.name, fs, n.zone ? 700 : 600, n.zone ? LS.POWERS[n.power].light : n.mountain ? '#efe3cc' : 'rgba(240,236,222,.92)', 1); }
      for (const s of SEAS) { const p = project(s.P); if (!p) continue; const fs = clamp(zoomK * 0.2, 11, 17); ctx.font = `italic 600 ${fs}px ${FONT}`; const w = ctx.measureText(s.n).width; const box = [p[0] - w / 2, p[1] - fs / 2, p[0] + w / 2, p[1] + fs / 2]; if (overlaps(box, 4)) continue; placed.push(box); ctx.fillStyle = s.n.includes(' ') && s.n.length < 14 && s.n[1] === ' ' ? 'rgba(230,226,210,.42)' : 'rgba(200,225,240,.5)'; ctx.fillText(s.n, p[0], p[1]); }
      // 3. the badges themselves
      const srcs = new Set(ui.sources || []);
      for (const b of badges) {
        const col = COL(b.d.pw), x0 = b.bx - b.w / 2, y0 = b.by - b.h / 2, isSel = ui.sel === b.x;
        ctx.strokeStyle = 'rgba(8,10,16,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.bx, b.by + b.h / 2); ctx.lineTo(b.foot[0], b.foot[1] - 3); if (b.moved) ctx.stroke();
        if (srcs.has(b.x) && !isSel) { ctx.setLineDash([4, 3]); ctx.lineDashOffset = -t * 12; rr(x0 - 4, y0 - 4, b.w + 8, b.h + 8, (b.h + 8) / 2); ctx.strokeStyle = `rgba(255,214,94,${0.55 + 0.45 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]); }
        if (isSel) { ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = 10 + pulse * 6; }
        rr(x0, y0, b.w, b.h, b.h / 2); ctx.fillStyle = col; ctx.fill(); ctx.shadowBlur = 0;
        ctx.lineWidth = b.mine || isSel ? 2.4 : 1.6; ctx.strokeStyle = isSel ? '#fff6d8' : b.mine ? '#ffd75e' : 'rgba(255,255,255,.8)'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${b.fs}px ${FONT}`; ctx.fillText(String(b.n), b.mine ? b.bx + b.fs * 0.38 : b.bx, b.by + 0.5);
        if (b.mine) { ctx.font = `900 ${b.fs * 0.85}px sans-serif`; ctx.fillStyle = '#ffd75e'; ctx.fillText('★', x0 + b.fs * 0.68, b.by + 0.5); }
      }
      // 4. effects: laser beams, tracers, particles
      ctx.globalCompositeOperation = 'lighter';
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i], a = (t - b.t0) / b.dur; if (a > 1) { beams.splice(i, 1); continue; }
        const A = project(b.A), B2 = project(b.B); if (!A || !B2) continue;
        const grow = Math.min(1, a * 4), fade = a > 0.6 ? (1 - a) / 0.4 : 1, ex = A[0] + (B2[0] - A[0]) * grow, ey = A[1] + (B2[1] - A[1]) * grow, kA = clamp(A[2] * 0.018, 0.8, 1.6), kB = clamp(B2[2] * 0.018, 0.8, 1.6), kE = kA + (kB - kA) * grow;
        const beamPoly = (w0, w1, c) => { const dx = ex - A[0], dy = ey - A[1], l = Math.hypot(dx, dy) || 1, nx2 = -dy / l, ny2 = dx / l; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(A[0] + nx2 * w0, A[1] + ny2 * w0); ctx.lineTo(ex + nx2 * w1, ey + ny2 * w1); ctx.lineTo(ex - nx2 * w1, ey - ny2 * w1); ctx.lineTo(A[0] - nx2 * w0, A[1] - ny2 * w0); ctx.closePath(); ctx.fill(); };
        ctx.globalAlpha = fade; const fl = 0.85 + Math.random() * 0.3;
        ctx.globalCompositeOperation = 'source-over'; beamPoly(5 * kA, 5 * kE, 'rgba(0,20,40,.5)'); ctx.globalCompositeOperation = 'lighter';
        beamPoly(14 * kA * fl, 14 * kE * fl, 'rgba(30,150,255,.16)'); beamPoly(6 * kA, 6 * kE, 'rgba(70,210,255,.45)'); beamPoly(2.6 * kA, 2.6 * kE, 'rgba(170,245,255,.92)'); beamPoly(1 * kA, 1 * kE, '#ffffff');
        const glow = (x, y, r) => ctx.drawImage(sprite('cyan', 150, 240, 255, 0.25), x - r, y - r, r * 2, r * 2);
        glow(A[0], A[1], 18 * kA * fl); glow(ex, ey, 30 * kE * (0.8 + Math.random() * 0.4));
        ctx.globalAlpha = 1;
      }
      for (let i = tracers.length - 1; i >= 0; i--) {
        const r = tracers[i], a = (t - r.t0) / r.dur; if (a > 1.4) { tracers.splice(i, 1); continue; }
        const p = Math.min(1, a), q0 = Math.max(0, p - 0.3), P = u => [r.a[0] + (r.b[0] - r.a[0]) * u, r.a[1] + (r.b[1] - r.a[1]) * u + Math.sin(u * Math.PI) * 0.12, r.a[2] + (r.b[2] - r.a[2]) * u];
        const s0 = project(P(q0)), s1 = project(P(p)); if (!s0 || !s1) continue;
        ctx.globalAlpha = a > 1 ? (1.4 - a) / 0.4 : 1; const lw = clamp(s1[2] * 0.02, 1.6, 4); ctx.lineCap = 'round';
        ctx.strokeStyle = r.res === 'hit' ? 'rgba(255,150,60,.45)' : 'rgba(255,220,150,.3)'; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = r.res === 'hit' ? 'rgba(255,214,120,1)' : r.res === 'back' ? 'rgba(255,244,160,.95)' : 'rgba(255,236,190,.75)'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        if (a < 1) ctx.drawImage(sprite('flash', 255, 214, 140, 0.25), s1[0] - lw * 2.5, s1[1] - lw * 2.5, lw * 5, lw * 5); ctx.globalAlpha = 1;
      }
      for (const q of parts) {
        const p = project(q.P); if (!p) continue; const k = q.life / q.max, r = Math.max(1.2, q.s * p[2]);
        if (q.kind === 'flash') { ctx.globalAlpha = 1 - k; const rr2 = r * (0.7 + k); ctx.drawImage(sprite('flash', 255, 214, 140, 0.25), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
        else if (q.kind === 'cflash') { ctx.globalAlpha = 1 - k; const rr2 = r * (0.7 + k); ctx.drawImage(sprite('cyan', 150, 240, 255, 0.25), p[0] - rr2, p[1] - rr2, rr2 * 2, rr2 * 2); }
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
      // parachute lines
      for (const tk of tokens) if (tk.chute && tk.chuteTop) { const a = project([tk.P[0], tk.P[1] + UK() * 0.9, tk.P[2]]); if (!a) continue; ctx.strokeStyle = 'rgba(235,235,225,.8)'; ctx.lineWidth = 1; for (const dx of [-1, 1]) for (const dz of [-1, 1]) { const b = project([tk.P[0] + dx * 0.15, tk.chuteTop, tk.P[2] + dz * 0.15]); if (b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } } }
      // 5. markers over the targets: drawn above everything
      const pin = (x, col, glyph, small) => { const P = ptOf(x), p = project([P[0], P[1] + 0.05, P[2]]); if (!p) return; const r = small ? 8 : 11, y = p[1] - (small ? 18 : 24) - pulse * 3;
        ctx.beginPath(); ctx.moveTo(p[0], y + r + 10); ctx.lineTo(p[0] - 7, y + r - 2); ctx.lineTo(p[0] + 7, y + r - 2); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
        ctx.beginPath(); ctx.arc(p[0], y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff8e4'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${small ? 11 : 13}px ${FONT}`; ctx.fillText(glyph, p[0], y + 1); };
      if (ui.dests) for (const d of ui.dests) pin(d.to, d.enter ? '#e2702a' : '#c99a2e', d.enter ? '⚑' : '➜', ui.dests.length > 8);
      if (ui.targets && !(ui.sel != null && ui.targets.length === 1 && ui.targets[0] === ui.sel && false)) for (const x of ui.targets) pin(x, '#d93a2b', '⚔');
      if (ui.marks) for (const x of ui.marks) pin(x, ui.markRGB === '120,230,255' ? '#1f9fc4' : '#c99a2e', ui.markGlyph || (ui.markRGB === '120,230,255' ? (st.step === 'laser' ? '✸' : '▲') : '✚'), ui.marks.length > 6);
      // intents: what the other side will likely attack next turn (hover a territory), drawn as arrows
      if (ui.intents) for (const it of ui.intents) {
        const B = ptOf(it.at), b = project([B[0], B[1] + 0.08, B[2]]); if (!b) continue; const col = LS.POWERS[it.pw].light;
        for (const x of it.from) {
          const A = ptOf(x), a = project([A[0], A[1] + 0.08, A[2]]); if (!a) continue;
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.25;
          ctx.lineCap = 'round'; ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 24;
          for (const [w, c] of [[7, 'rgba(8,10,16,.65)'], [3.5, col]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(mx, my, b[0], b[1]); ctx.stroke(); }
          ctx.setLineDash([]); const an = Math.atan2(b[1] - my, b[0] - mx); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(8,10,16,.75)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(an) * 4, b[1] + Math.sin(an) * 4); ctx.lineTo(b[0] + Math.cos(an + 2.6) * 15, b[1] + Math.sin(an + 2.6) * 15); ctx.lineTo(b[0] + Math.cos(an - 2.6) * 15, b[1] + Math.sin(an - 2.6) * 15); ctx.closePath(); ctx.stroke(); ctx.fill();
        }
      }
      // another player's planned route, shown for a moment before the move
      if (ui.path && ui.path.length > 1) {
        const sp = ui.path.map(q => project([q[0], Math.max(0, hAt(q[0], q[1])) + 0.06, q[1]])).filter(Boolean);
        if (sp.length > 1) { ctx.lineCap = 'round'; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; for (const [w, c] of [[7, 'rgba(8,10,16,.6)'], [3.5, '#ffd36b']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); sp.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); } ctx.setLineDash([]);
          const a = sp[sp.length - 1], b = sp[Math.max(0, sp.length - 4)], an = Math.atan2(a[1] - b[1], a[0] - b[0]); ctx.fillStyle = '#ffd36b'; ctx.strokeStyle = 'rgba(8,10,16,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(an) * 6, a[1] + Math.sin(an) * 6); ctx.lineTo(a[0] + Math.cos(an + 2.5) * 14, a[1] + Math.sin(an + 2.5) * 14); ctx.lineTo(a[0] + Math.cos(an - 2.5) * 14, a[1] + Math.sin(an - 2.5) * 14); ctx.closePath(); ctx.stroke(); ctx.fill(); }
      }
      // 6. floating words
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const p = project([l.P[0], l.P[1] + 0.35, l.P[2]]); if (!p) continue; const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p[0], p[1] - 22 - 18 * k);
        ctx.font = `800 ${l.big ? 21 : 15}px ${FONT}`; const w = ctx.measureText(l.text).width + 22;
        ctx.fillStyle = 'rgba(8,12,20,.88)'; rr(-w / 2, l.big ? -17 : -13, w, l.big ? 34 : 26, 5); ctx.fill(); ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1); ctx.restore();
      }
    }

    // ---------- input ----------
    function hit(sx, sy) {
      let best = null; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1 && (!best || b.d < best.d)) best = b; if (best) return best.id;
      const p = pick(sx, sy); if (!p) return -1; return LSMap.at(wxOf(p[0]), wyOf(p[2]));
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s = uPx, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey, t0: performance.now() }; });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) down.moved = true; if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.42, 1.45); } } down.lx = sx; down.ly = sy; return; }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 60) return; hoverT = now; hooks.hover(hit(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const d = down; down = null; if (!d || d.moved) return; const [sx, sy] = local(e); hooks.onTap && hooks.onTap(hit(sx, sy), sx, sy, performance.now() - d.t0 > 520); });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hooks.hover && hooks.hover(-1); });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); drawReady = true; root.requestAnimationFrame(frame);
    const overview = () => { cam.home = true; cam.user = 0; fit(false); };
    return {
      cam, setState, busy, resize, sync, overview,
      visOwn: () => (vis ? vis.own : null), visLaser: () => (vis ? vis.laser : null), // the map as the player sees it now (beats still to play aren't on it yet)
      focus: (wx, wy, zf) => { cam.user = 0; focusXZ(ux(wx), uz(wy), zf ? cam.fitDist / zf : 0); },
      focusNode: (x, zf) => { const P = ptOf(x); cam.user = 0; focusXZ(P[0], P[2], zf ? cam.fitDist / zf : 0); },
      zoom: f => zoomTo(cam.ty.dist / f), proj: (wx, wy) => { const x = ux(wx), z = uz(wy), p = project([x, hAt(x, z), z]); return p ? [p[0], p[1]] : [-1e4, -1e4]; },
      hitAt: hit, rotate: d => { cam.home = false; cam.ty.yaw += d; },
      freeze: on => { frozen = !!on; }, // a pause holds every animation (a battle's dice included) where it is
      // a tap skips the step on screen; Skip (all) plays the rest of the queue through at once
      skip: all => { if (!busy() || frozen) return; if (all) skipAll = true; else if (cur) curT = cur.dur; },
      watching: () => !!(cur ? !cur.mine : queue.length && !queue[0].mine), debugKind: () => cur ? cur.kind + (seqHL ? ':beat' : '') : '',
      _debug: { aimView: P => { const v = viewMat(cam.ty.yaw, cam.ty.pitch, cam.ty.dist, cam.ty.tx, cam.ty.tz), q = M.ap4(v.VP, P); return q[3] > 0.01 && Math.abs(q[0] / q[3]) <= 1 && Math.abs(q[1] / q[3]) <= 1; }, freeze: on => { frozen = !!on; }, fitFor: (y, p) => { const f = fitFor(y, p); cam.home = false; Object.assign(cam.ty, f); return f; }, step: () => cur ? { kind: cur.kind, k: curT / cur.dur, q: queue.length, t } : { q: queue.length, t }, skip: s => { st = s; vis = snapVis(s); lastSeq = s.fx.seq; resetQ(); buildOwn(); }, parts: () => parts.length, stand: x => ptOf(x), project, pick, build: root.__lsBuild }
    };
  }
  // a small picture of a unit for the HUD (the painted sprites)
  function icon(kind, pw, size) {
    const s = ART.sprite(kind, COL(pw), kind === 'city' ? 'big' : ''); const c = ART.mk(size, size), g = c.getContext('2d');
    const k = size / (kind === 'b' ? 70 : kind === 'h' ? 62 : kind === 'city' || kind === 'tower' ? 84 : 52), ay = kind === 'b' ? 0.98 : kind === 'h' ? 0.92 : 0.86;
    g.drawImage(s.cv, size / 2 - s.ax * k, size * ay - s.ay * k + (kind === 'b' ? -size * 0.1 + 44 * k * 0.6 : kind === 'h' ? 26 * k * 0.4 : 0), s.w * k, s.h * k); return c.toDataURL();
  }
  root.LSRender = { Renderer, icon };
})(typeof window !== 'undefined' ? window : globalThis);
