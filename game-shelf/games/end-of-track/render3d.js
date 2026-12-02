/* End of Track: the map in real 3D (hand-written WebGL 1, no libraries), with a flat 2D fallback.
 * A relief model of the 1860s West from the Pacific to the Missouri: the heightfield from map.js cut into chunks with
 * two levels of detail (only chunks in view are drawn), a painted terrain texture (prairie, sagebrush, alkali, salt,
 * badlands, rock) with snow on the peaks, rivers as moving ribbons, lakes and the ocean, instanced forests, the hex
 * grid and the game's overlays drawn in the shader from a per-hex data texture, cities and towns as clusters of
 * buildings, mills and mines, the nations' lodges and the buffalo herds, every line's track (ties, rails, bridges,
 * trestles, tunnel portals), survey stakes, the railhead's work train and camp, supply trains running the lines.
 * Every event (st.fxq) is replayed as beats: what was picked, where, then the work. Drag to turn, pinch or wheel to
 * zoom, two fingers or right-drag to pan.
 * API: ETRender.create(canvas, hooks) -> { setState(view, viewer, ui), busy, skip, freeze, home, rotate, tilt, zoom,
 * flyTo, hitAt, resize, is3D, _debug }. */
(function (root) {
  'use strict';
  const ET = root.ET, MAP = ET.MAP, NH = ET.NH, TAU = Math.PI * 2;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = () => root.ET_TEST_SPEED || 1;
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
  const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, mat: 0, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))), mt = b.mat; c2 = c2 || col; c3 = c3 || col; d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], mt, B[0], B[1], B[2], n[0], n[1], n[2], c2[0], c2[1], c2[2], mt, C[0], C[1], C[2], n[0], n[1], n[2], c3[0], c3[1], c3[2], mt); },
      quad(a, bb, c, dd, col) { b.tri(a, bb, c, col); b.tri(a, c, dd, col); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.12); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade(col, 0.9)); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.95)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.95)); },
      house(x, z, w, h, dp, wall, roof, ry, y0) { b.push(M.mul(M.T(x, y0 || 0, z), M.Ry(ry || 0))); b.box(0, 0, 0, w, h, dp, wall); const r0 = h, r1 = h + Math.min(w, dp) * 0.5, ov = 0.06 * Math.max(w, dp); const x0 = -w / 2 - ov, x1 = w / 2 + ov, z0 = -dp / 2 - ov, z1 = dp / 2 + ov; b.quad([x0, r0, z1], [x1, r0, z1], [x1, r1, 0], [x0, r1, 0], roof); b.quad([x1, r0, z0], [x0, r0, z0], [x0, r1, 0], [x1, r1, 0], shade(roof, 0.85)); b.tri([-w / 2, h, dp / 2], [-w / 2, h, -dp / 2], [-w / 2, r1, 0], wall); b.tri([w / 2, h, -dp / 2], [w / 2, h, dp / 2], [w / 2, r1, 0], wall); b.pop(); },
      front(x, z, w, h, dp, wall, trim, ry, y0) { b.push(M.mul(M.T(x, y0 || 0, z), M.Ry(ry || 0))); b.box(0, 0, 0, w, h, dp, wall); b.box(0, h, dp / 2 - 0.01, w * 1.05, h * 0.35, 0.02, trim); b.box(0, 0, dp / 2 + 0.03, w * 0.9, h * 0.06, 0.06, shade(wall, 0.7)); b.pop(); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, sy) { seg = seg || 8; sy = sy || 1; const R = rings || 5, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r * sy, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } },
      disc(x, y, z, r0, r1, seg, col) { for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; const p0 = [x + Math.cos(a0) * r1, y, z + Math.sin(a0) * r1], p1 = [x + Math.cos(a1) * r1, y, z + Math.sin(a1) * r1]; if (r0 <= 0) b.tri([x, y, z], p1, p0, col); else b.quad(p0, [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], p1, col); } }
    };
    return b;
  }

  // ---------- the board: 1 unit = 10 km, x east, z south, y up ----------
  const WK = MAP.wkm / 10, HK = MAP.hkm / 10, X0 = -WK / 2, Z0 = -HK / 2, X1 = WK / 2, Z1 = HK / 2;
  const VEX = 0.00072; // metres to board units: a relief model, heights about 7 times true
  const F = MAP.fine, FW = F.w, FH = F.h, FSZ = F.s / 10;
  const b64 = s => { const bin = atob(s), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; };
  const FHGT = b64(F.hgt), FWAT = b64(F.wat);
  // world point -> hex id (pointy-top, odd rows shifted)
  function hexAt(x, z) {
    const px = (x - X0) * 10 - MAP.hw / 2, pz = (z - Z0) * 10 - MAP.oy;
    const q = (Math.sqrt(3) / 3 * px - pz / 3) / MAP.r, r = (2 / 3 * pz) / MAP.r;
    let cx = q, cz = r, cy = -q - r, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
    const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    const row = rz, col = rx + (row - (row & 1)) / 2;
    if (row < 0 || row >= MAP.rows || col < 0 || col >= MAP.cols) return -1;
    return row * MAP.cols + col;
  }
  const HY = new Float32Array(FW * FH); for (let i = 0; i < FW * FH; i++) { const m = FHGT[i] * 20 - 100; HY[i] = FWAT[i] === 2 ? -0.06 : Math.max(0.014, m * VEX); }
  const hAtC = (x, z) => { const fx = clamp((x - X0) / FSZ, 0, FW - 1.001), fz = clamp((z - Z0) / FSZ, 0, FH - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return HY[j * FW + i] * (1 - u) * (1 - v) + HY[j * FW + i + 1] * u * (1 - v) + HY[(j + 1) * FW + i] * (1 - u) * v + HY[(j + 1) * FW + i + 1] * u * v; };
  const ridged = (x, z) => { const a = 1 - Math.abs(noise(x, z) * 2 - 1), b = 1 - Math.abs(noise(x * 2.3 + 3.1, z * 2.3 + 7.7) * 2 - 1), c = 1 - Math.abs(noise(x * 5.1 + 1.7, z * 5.1 - 2.2) * 2 - 1); return a * a * 0.55 + b * b * 0.3 + c * c * 0.15; };
  // the detail grid: twice the fine grid, with ridges and gullies in rough country (smoothed across hex edges) and
  // none in the river bottoms, so mountains read as mountains
  const DS = FSZ / 2, DW = (FW - 1) * 2 + 1, DH = (FH - 1) * 2 + 1;
  const DHY = new Float32Array(DW * DH);
  (function buildDetail() {
    const AMP = new Float32Array(FW * FH), ROUGH = { mtn: 0.34, peaks: 0.42, pass: 0.26, canyon: 0.36, hills: 0.3, bad: 0.34, sand: 0.12 };
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const x = X0 + i * FSZ, z = Z0 + j * FSZ, h = hexAt0(x, z); if (h < 0) continue; const k = ET.TK[ET.H_T[h]], rel = MAP.hex[h][6] * 10; AMP[j * FW + i] = FWAT[j * FW + i] ? 0 : Math.min(1400, rel) * (ROUGH[k] || 0.06) * VEX + 0.012; }
    for (let pass = 0; pass < 2; pass++) { const o = AMP.slice(); for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) { const k = j * FW + i; AMP[k] = (o[k] * 4 + o[k - 1] + o[k + 1] + o[k - FW] + o[k + FW]) / 8; } }
    // river bottoms: a mask drawn from the river lines
    const RM = new Float32Array(DW * DH); let rmask = null;
    if (root.document) { const cv = document.createElement('canvas'); cv.width = DW; cv.height = DH; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, DW, DH); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const r of MAP.rivers) { g.lineWidth = (r.s === 3 ? 3.2 : r.s === 2 ? 2.4 : 1.6) * 10 / (DS * 10) ; g.beginPath(); r.p.forEach(([a, b2], k) => { const X = a / 10 / DS, Y = b2 / 10 / DS; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); } g.filter = 'blur(2px)'; g.drawImage(cv, 0, 0); rmask = g.getImageData(0, 0, DW, DH).data; for (let k = 0; k < DW * DH; k++) RM[k] = rmask[k * 4] / 255; }
    const ampAt = (x, z) => { const fx = clamp((x - X0) / FSZ, 0, FW - 1.001), fz = clamp((z - Z0) / FSZ, 0, FH - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return AMP[j * FW + i] * (1 - u) * (1 - v) + AMP[j * FW + i + 1] * u * (1 - v) + AMP[(j + 1) * FW + i] * (1 - u) * v + AMP[(j + 1) * FW + i + 1] * u * v; };
    for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
      const x = X0 + Math.min(WK, i * DS), z = Z0 + Math.min(HK, j * DS), base = hAtC(x, z), k = j * DW + i;
      if (base <= 0.002) { DHY[k] = base; continue; }
      const amp = ampAt(x, z) * (1 - Math.min(1, RM[k] * 1.6));
      const r = ridged(x * 0.55, z * 0.55) - 0.42, und = (fbm(x * 0.9 + 3, z * 0.9 - 1) - 0.5) * 0.035;
      DHY[k] = base + amp * r * 1.6 + und * (1 - RM[k]);
      if (base > 0.004 && DHY[k] < 0.004) DHY[k] = 0.004;
    }
    // lake beds carved from each lake's outline with a ragged shore, so the water meets the land in a natural line
    // (not the fine grid's steps); the land just outside stays above the water
    for (const L of MAP.lakes) {
      if (L.kind !== 'lake') continue;
      const cx = L.xy[0] / 10 + X0, cz = L.xy[1] / 10 + Z0, lv = Math.max(0.02, L.level * VEX), a = (L.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rx = L.rx / 10, ry = L.ry / 10, R = Math.max(rx, ry) * 1.45;
      const i0 = Math.max(0, Math.floor((cx - R - X0) / DS)), i1 = Math.min(DW - 1, Math.ceil((cx + R - X0) / DS)), j0 = Math.max(0, Math.floor((cz - R - Z0) / DS)), j1 = Math.min(DH - 1, Math.ceil((cz + R - Z0) / DS));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + i * DS, z = Z0 + j * DS, dx = x - cx, dz = z - cz, u = dx * ca + dz * sa, v = -dx * sa + dz * ca, e = Math.hypot(u / rx, v / ry);
        if (e > 1.35) continue; const en = lakeE(e, x, z, L), k = j * DW + i;
        if (en < 1) DHY[k] = Math.min(DHY[k], lv - 0.012 - 0.06 * Math.sqrt(1 - en));
        else DHY[k] = Math.max(DHY[k], lv + 0.012 + (en - 1) * 0.14);
      }
    }
  })();
  function lakeE(e, x, z, L) { return e * (1 + 0.2 * (fbm(x * 1.6 + L.level * 0.01, z * 1.6) - 0.5)); }
  function hexAt0(x, z) { return hexAt(x, z); }
  const hAt = (x, z) => { const fx = clamp((x - X0) / DS, 0, DW - 1.001), fz = clamp((z - Z0) / DS, 0, DH - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return DHY[j * DW + i] * (1 - u) * (1 - v) + DHY[j * DW + i + 1] * u * (1 - v) + DHY[(j + 1) * DW + i] * (1 - u) * v + DHY[(j + 1) * DW + i + 1] * u * v; };
  const WATER_Y = 0.0;
  const gY = (x, z) => Math.max(hAt(x, z), WATER_Y);
  const HX = i => { const [x, y] = ET.hexXY(i); return [x / 10 + X0, y / 10 + Z0]; };
  const HP = (i, lift) => { const [x, z] = HX(i); return [x, gY(x, z) + (lift || 0), z]; };
  const HR = MAP.r / 10, HWU = MAP.hw / 10; // hex radius and width in units
  // ---------- the painted terrain texture ----------
  // the land's colours, read at a glance from the whole map: tallgrass green by the Missouri, shortgrass gold on the
  // high plains, sand-hill buff, badlands rose, sage-grey Great Basin, white alkali and salt, dark forested ranges
  const TCOL = {
    ocean: '#2f5f7a', lake: '#9a9478', plains: '#7c9c45', short: '#c4a862', sand: '#d2b97c', valley: '#7f9e47', marsh: '#5e8a58', bad: '#c97f5e',
    hills: '#a68d5a', canyon: '#b0683f', mtn: '#7f7562', pass: '#8e7f62', peaks: '#9a958c', basin: '#a8a585', alkali: '#e2d8bc', salt: '#f3efe4'
  };
  const TC = {}; for (const k in TCOL) TC[k] = hex(TCOL[k]);
  function paintTexture(TW, TH, bakeShade) { // bakeShade: put the hillshade in the colour (the flat map); otherwise it goes in alpha for the shader
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d');
    const sx = TW / WK, sz = TH / HK, hexCol = new Array(NH);
    const conifer = hex('#2c4a2a'), decid = hex('#4a6a2a');
    for (let h = 0; h < NH; h++) { const k = ET.TK[ET.H_T[h]]; let c = TC[k]; const w = ET.H_W[h]; if (w && ET.H_T[h] > 1) c = mix(c, ET.H_E[h] > 1400 ? conifer : decid, w === 2 ? 0.7 : 0.45); hexCol[h] = c; }
    // the river bottoms (cottonwood and willow green) and the channels, as masks
    const mk = document.createElement('canvas'); mk.width = TW; mk.height = TH; const mg = mk.getContext('2d'); mg.fillStyle = '#000'; mg.fillRect(0, 0, TW, TH); mg.lineCap = 'round'; mg.lineJoin = 'round';
    const riverPath = r => { mg.beginPath(); r.p.forEach(([a, b2], k) => { const X = (a / 10) * sx, Y = (b2 / 10) * sz; if (k) mg.lineTo(X, Y); else mg.moveTo(X, Y); }); };
    for (const r of MAP.rivers) { mg.strokeStyle = 'rgb(255,0,0)'; mg.lineWidth = (r.s === 3 ? 1.5 : r.s === 2 ? 1.1 : 0.7) * sx; riverPath(r); mg.stroke(); }
    { const t2 = document.createElement('canvas'); t2.width = TW; t2.height = TH; const g2 = t2.getContext('2d'); g2.filter = `blur(${Math.max(1, Math.round(0.35 * sx))}px)`; g2.drawImage(mk, 0, 0); mg.clearRect(0, 0, TW, TH); mg.drawImage(t2, 0, 0); }
    mg.globalCompositeOperation = 'lighter';
    for (const r of MAP.rivers) { mg.strokeStyle = 'rgb(0,255,0)'; mg.lineWidth = Math.max(1.2, (r.s === 3 ? 0.42 : r.s === 2 ? 0.3 : 0.2) * sx); riverPath(r); mg.stroke(); }
    mg.globalCompositeOperation = 'source-over';
    const MD = mg.getImageData(0, 0, TW, TH).data;
    const lakes = MAP.lakes.filter(L => L.kind === 'lake').map(L => ({ L, cx: L.xy[0] / 10 + X0, cz: L.xy[1] / 10 + Z0, ca: Math.cos((L.rot || 0) * Math.PI / 180), sa: Math.sin((L.rot || 0) * Math.PI / 180), rx: L.rx / 10, ry: L.ry / 10, R: Math.max(L.rx, L.ry) / 10 * 1.6, salt: /Salt|Mono|Pyramid|Walker|Winnemucca/.test(L.n) }));
    const poly = (h, scale) => { const [cx, cz] = HX(h); g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, x = (cx + Math.cos(a) * HR * scale - X0) * sx, y = (cz + Math.sin(a) * HR * scale - Z0) * sz; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
    for (let h = 0; h < NH; h++) { const c = hexCol[h]; g.fillStyle = `rgb(${c.map(v => Math.round(v * 255)).join(',')})`; poly(h, 1.04); g.fill(); }
    // blend the terrains into each other over about a quarter of a hex
    const tmp = document.createElement('canvas'); tmp.width = TW; tmp.height = TH; const tg = tmp.getContext('2d'); tg.filter = `blur(${Math.max(2, Math.round(HR * sx * 0.42))}px)`; tg.drawImage(cv, 0, 0);
    const id = tg.getImageData(0, 0, TW, TH), D = id.data, D0 = D.slice(), WP = HR * 0.55; // colours read through a warp, so no hex outlines show
    const farm = [hex('#b7a35a'), hex('#7d9a45'), hex('#9a8a4a'), hex('#a7b060'), hex('#8a9a50')], rock = hex('#8a8174'), salt = hex('#f4f1ea'), redrock = hex('#b4643a');
    const ripC = hex('#5f8a38'), chanC = hex('#2f5f72'), alpine = hex('#8e8b80'), beach = hex('#d9cfae'), crust = hex('#f1ede2'), sageC = hex('#8f9a7c');
    const L3 = norm([-0.55, 0.62, 0.42]); // the same sun as the 3D light, so baked and live shading agree
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      const o = (j * TW + i) * 4, x = X0 + (i + 0.5) / sx, z = Z0 + (j + 0.5) / sz;
      const wx = (fbm(x * 0.9 + 11, z * 0.9) - 0.5) * 2 * WP, wz = (fbm(x * 0.9, z * 0.9 + 17) - 0.5) * 2 * WP, sxw = clamp(Math.round(i + wx * sx), 0, TW - 1), szw = clamp(Math.round(j + wz * sz), 0, TH - 1), ow = (szw * TW + sxw) * 4;
      let c = [D0[ow] / 255, D0[ow + 1] / 255, D0[ow + 2] / 255];
      const h = hexAt(x + wx, z + wz), k = h >= 0 ? ET.TK[ET.H_T[h]] : 'ocean';
      const n1 = fbm(x * 1.3, z * 1.3), n2 = noise(x * 7.0, z * 7.0), n3 = noise(x * 19, z * 19);
      c = shade(c, 0.88 + n1 * 0.2 + (n2 - 0.5) * 0.06 + (n3 - 0.5) * 0.02);
      // slope from the detail heights: rock shows on the steep ground
      const e = DS * 0.7, y0 = hAt(x, z), hx1 = hAt(x + e, z) - hAt(x - e, z), hz1 = hAt(x, z + e) - hAt(x, z - e), slope = Math.hypot(hx1, hz1) / (2 * e), m = y0 / VEX;
      const red = k === 'bad' || k === 'canyon' && h >= 0 && ET.lonLat(h)[0] > -112.5 && ET.lonLat(h)[1] < 40.5;
      c = mix(c, red ? redrock : rock, smooth(0.35, 0.9, slope) * 0.7);
      if (k === 'bad') c = shade(c, 0.84 + 0.26 * Math.sin(y0 * 55 + n1 * 3));
      if (k === 'canyon') c = shade(c, 0.9 + 0.16 * Math.sin(y0 * 40 + n1 * 2));
      if (k === 'sand') c = shade(c, 0.95 + 0.08 * Math.sin((x * 0.9 + z * 1.4) * (4 + n1 * 2) + n1 * 9) * smooth(0.3, 0.7, n2));
      if (k === 'basin' || k === 'hills' && ET.lonLat(h)[0] < -110) c = mix(c, sageC, (n3 - 0.35) * 0.5 * (n2 > 0.45 ? 1 : 0.4));
      if ((k === 'valley' || (k === 'plains' && ET.H_E[h] < 360)) && slope < 0.3) { const fc = Math.floor(x * 1.9 + n1 * 1.2) * 31 + Math.floor(z * 2.3 + n2 * 0.4) * 17; c = mix(c, farm[Math.abs(fc) % 5], 0.22); }
      if (k === 'alkali' || k === 'salt') c = mix(c, salt, smooth(0.45, 0.72, n1) * 0.7);
      if (k === 'marsh') c = mix(c, hex('#4e7c86'), smooth(0.55, 0.72, n2) * 0.55);
      if (h >= 0 && ET.H_W[h]) c = shade(c, 0.74 + 0.36 * smooth(0.3, 0.72, noise(x * 2.2 + 3, z * 2.2)) + (noise(x * 4.1 + 5, z * 4.1) - 0.5) * 0.2); // canopy: clumps and clearings (low frequencies: no texel dither up close)
      // above the timberline, bare rock and tundra
      if (m > 3000) c = mix(c, alpine, smooth(3000, 3400, m + (n2 - 0.5) * 300) * 0.75);
      // river bottoms green, the channel blue (it shows when the 3D ribbon is too thin to see)
      const rip = MD[o] / 255, chan = MD[o + 1] / 255;
      if (rip > 0.02 && m < 2600 && k !== 'ocean') c = mix(c, ripC, rip * (k === 'mtn' || k === 'peaks' ? 0.25 : 0.55));
      if (chan > 0.05) c = mix(c, chanC, Math.min(1, chan) * 0.8);
      // lake shores: a pale beach, salt crust round the salt lakes
      for (const q of lakes) {
        const dx = x - q.cx, dz = z - q.cz; if (Math.abs(dx) > q.R || Math.abs(dz) > q.R) continue;
        const ee = lakeE(Math.hypot((dx * q.ca + dz * q.sa) / q.rx, (-dx * q.sa + dz * q.ca) / q.ry), x, z, q.L);
        if (ee < 1.12) c = mix(c, q.salt ? crust : beach, (1 - smooth(0.98, 1.12, ee)) * (q.salt ? 0.5 : 0.32));
      }
      // hillshade from the same sun: the ranges stand out from far away
      const nx = -hx1 / (2 * e) * 1.6, nz = -hz1 / (2 * e) * 1.6, nl = Math.hypot(nx, 1, nz), hs = (nx * L3[0] + L3[1] + nz * L3[2]) / nl / L3[1];
      const hsv = k === 'ocean' ? 1 : clamp(0.62 + 0.38 * hs, 0.5, 1.25);
      if (bakeShade) c = shade(c, hsv);
      D[o] = clamp(c[0], 0, 1) * 255; D[o + 1] = clamp(c[1], 0, 1) * 255; D[o + 2] = clamp(c[2], 0, 1) * 255; D[o + 3] = bakeShade ? 255 : Math.round(128 + (hsv - 0.5) / 0.75 * 127);
    }
    g.putImageData(id, 0, 0); return cv;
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
  // instanced trees: the mesh plus a per-tree position/scale and colour
  const VS_TREE = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute float aT; attribute vec4 iP; attribute vec3 iC; uniform mat4 uVP; uniform float uTime;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    void main(){ vec3 p = aP * iP.w; p.x += sin(uTime * 1.3 + iP.x * 3.0) * 0.012 * aP.y; vec4 w = vec4(p + iP.xyz, 1.0); vW = w.xyz; vN = aN; vC = aC * iC; vT = aT; gl_Position = uVP * w; }`;
  const FSH = PREC + `uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime; uniform vec4 uTint; uniform float uUnlit;
    uniform sampler2D uTex; uniform sampler2D uHex; uniform sampler2D uNat; uniform float uGrid; uniform float uHS; uniform float uSnow; uniform vec4 uMap; uniform vec4 uHexG; uniform float uSel;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vT;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    vec3 lit(vec3 c, vec3 n){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.30, 0.27, 0.30), vec3(0.55, 0.60, 0.72), hemi);
      return c * (amb + vec3(1.0, 0.88, 0.70) * 0.85 * d); }
    vec3 grade(vec3 col){ float f = clamp((distance(vW, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); return mix(col, uFogC, f * 0.6); }
    // the hex under a point: (col, row, distance to the edge in board units)
    vec3 hexOf(vec2 p){
      float R = uHexG.x, HWm = uHexG.y; vec2 q0 = vec2((p.x - uMap.x) * 10.0 - HWm * 0.5, (p.y - uMap.y) * 10.0 - uHexG.z);
      float q = (0.57735027 * q0.x - q0.y / 3.0) / R, r = (0.6666667 * q0.y) / R;
      vec3 c = vec3(q, -q - r, r), rc = floor(c + 0.5), d = abs(rc - c);
      if (d.x > d.y && d.x > d.z) rc.x = -rc.y - rc.z; else if (d.y > d.z) rc.y = -rc.x - rc.z; else rc.z = -rc.x - rc.y;
      float row = rc.z, col = rc.x + (row - mod(row, 2.0)) * 0.5;
      vec2 ctr = vec2(HWm * (col + 0.5 + mod(row, 2.0) * 0.5), uHexG.z + row * 1.5 * R);
      vec2 dd = q0 + vec2(HWm * 0.5, uHexG.z) - ctr;
      float e = max(abs(dd.x), max(abs(dot(dd, vec2(0.5, 0.8660254))), abs(dot(dd, vec2(-0.5, 0.8660254)))));
      return vec3(col, row, (HWm * 0.5 - e) / 10.0);
    }
    void main(){
      if (uUnlit > 1.5) { gl_FragColor = vec4(uTint.rgb, uTint.a * vC.r); return; }
      if (uUnlit > 0.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 c = vC; vec2 p = vW.xz;
      if (vT > 6.5) { // the table under the model: dark walnut
        float gr = vnoise(vec2(p.x * 0.5, p.y * 0.04)) * 0.6 + vnoise(vec2(p.x * 3.0, p.y * 0.2)) * 0.4;
        vec3 tc = c * (0.8 + 0.35 * gr); tc *= 1.0 - smoothstep(30.0, 160.0, length(p)) * 0.55;
        gl_FragColor = vec4(grade(lit(tc, vec3(0.0, 1.0, 0.0))), 1.0); return; }
      if (vT > 4.5) { // track ballast and the stakes' paint: flat, slightly speckled
        c *= 0.9 + 0.14 * vnoise(p * 50.0); gl_FragColor = vec4(grade(lit(c, n)) * uTint.rgb, uTint.a); return; }
      if (vT > 3.5) { // water: lakes, the ocean, rivers
        float t = uTime; vec2 q = p * 3.0;
        vec3 wn = normalize(vec3((vnoise(q + vec2(t * 0.5, t * 0.2)) - 0.5) * 0.6, 1.0, (vnoise(q * 1.4 - vec2(t * 0.3, -t * 0.4)) - 0.5) * 0.6));
        vec3 base = mix(vec3(0.16, 0.36, 0.48), vec3(0.30, 0.44, 0.46), vC.r);
        vec3 v = normalize(uEye - vW), h = normalize(uLight + v);
        vec3 col = base * (0.62 + 0.42 * max(dot(wn, uLight), 0.0)) + vec3(1.0, 0.9, 0.7) * pow(max(dot(wn, h), 0.0), 80.0) * 0.7;
        col += vec3(0.8, 0.85, 0.9) * pow(1.0 - max(dot(wn, v), 0.0), 4.0) * 0.22;
        gl_FragColor = vec4(grade(col), 0.9); return; }
      if (vT > 2.5) { // the land: painted texture, snow on the heights, the hex grid and the game's overlays
        vec2 uv = vec2((p.x - uMap.x) / uMap.z, (p.y - uMap.y) / uMap.w);
        vec4 tx = texture2D(uTex, uv); c = tx.rgb;
        float hsh = 0.5 + (tx.a - 0.502) / 0.498 * 0.75; c *= mix(1.0, hsh, uHS); // baked hillshade: strong far out, light up close
        float slope0 = 1.0 - normalize(vN).y;
        c *= 0.93 + 0.1 * vnoise(p * 9.0) + (vnoise(p * 41.0) - 0.5) * (0.1 + slope0 * 0.35); // ground detail: grass tufts, scree
        float slope = 1.0 - n.y, hgt = vW.y;
        float sn = vnoise(p * 2.0), snow = smoothstep(uSnow, uSnow + 0.45, hgt + (sn - 0.5) * 0.5) * (1.0 - smoothstep(0.35, 0.75, slope)) * 0.92;
        c = mix(c, vec3(0.93, 0.95, 0.99), snow);
        if (uSnow < 2.0) { // winter: frost and drifts over the high plains and the basin
          float fr = smoothstep(0.3, 1.2, hgt + (vnoise(p * 4.0) - 0.5) * 0.5) * (0.4 + 0.45 * vnoise(p * 11.0));
          c = mix(c, vec3(0.9, 0.92, 0.96), fr * 0.72); c *= vec3(0.94, 0.97, 1.04); }
        float e2 = 0.06, b0 = vnoise(p * 7.0), bx = vnoise((p + vec2(e2, 0.0)) * 7.0), bz = vnoise((p + vec2(0.0, e2)) * 7.0);
        n = normalize(n + vec3((b0 - bx) * 3.0, 0.0, (b0 - bz) * 3.0) * 0.15);
        vec3 col = lit(c, n);
        vec4 na = texture2D(uNat, uv); col = mix(col, na.rgb, na.a * 0.7); // the nations' lands: a soft wash, a dashed border
        vec3 hx = hexOf(p);
        if (hx.x >= 0.0 && hx.y >= 0.0 && hx.x < 78.0 && hx.y < 33.0) {
          vec4 o = texture2D(uHex, vec2((hx.x + 0.5) / 128.0, (hx.y + 0.5) / 64.0));
          float edge = 1.0 - smoothstep(0.0, 0.05 + uGrid * 0.03, hx.z);
          col = mix(col, o.rgb, o.a * 0.55 * (0.55 + 0.45 * edge));
          col = mix(col, o.rgb * 1.25, o.a * edge * 0.6);
          col = mix(col, col * 0.7, edge * uGrid * 0.5);
          if (abs(hx.x + hx.y * 78.0 - uSel) < 0.5) { float pulse = 0.6 + 0.4 * sin(uTime * 5.0); col = mix(col, vec3(1.0, 0.92, 0.55), (1.0 - smoothstep(0.0, 0.22, hx.z)) * pulse); }
        }
        gl_FragColor = vec4(grade(col), 1.0); return; }
      if (vT > 1.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 col = lit(c, n); vec3 v = normalize(uEye - vW);
      col += vec3(1.0, 0.85, 0.6) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.12;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col), uTint.a); }`;

  // ---------- models (about 1 unit tall at scale 1) ----------
  function locoModel(col) { const b = Builder(), iron = hex('#26282c'), c = hex(col), brass = hex('#c9a24a'), red = hex('#9a2a20');
    b.box(0, 0.12, 0, 0.32, 0.06, 1.15, iron); b.push(M.mul(M.T(0, 0.34, 0.15), M.Rx(Math.PI / 2))); b.cyl(0, -0.45, 0, 0.17, 0.85, 10, iron); b.pop();
    b.box(0, 0.18, -0.35, 0.36, 0.5, 0.36, c); b.box(0, 0.68, -0.35, 0.42, 0.04, 0.44, shade(c, 0.6));
    b.cyl(0, 0.48, 0.48, 0.06, 0.3, 8, iron, 0.11); b.cyl(0, 0.5, 0.1, 0.07, 0.07, 8, brass); b.box(0, 0.06, 0.62, 0.34, 0.12, 0.08, red);
    for (const z of [-0.3, 0.05, 0.4]) for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.18, 0.15, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.03, 0, z > 0.3 ? 0.08 : 0.15, 0.05, 10, red); b.pop(); }
    b.box(0, 0.14, -0.85, 0.32, 0.28, 0.42, shade(c, 0.8)); return b.data; }
  function carModel(col, load) { const b = Builder(), c = hex(col); b.box(0, 0.08, 0, 0.32, 0.06, 0.9, hex('#2a2420')); if (load === 'rails') { for (let k = 0; k < 5; k++) b.box(-0.1 + k * 0.05, 0.14, 0, 0.03, 0.05, 0.86, hex('#55595e')); } else if (load === 'ties') { for (let k = 0; k < 3; k++) b.box(0, 0.14 + k * 0.05, 0, 0.3, 0.05, 0.8, hex('#6b4a2c')); } else { b.box(0, 0.14, 0, 0.3, 0.3, 0.84, c); b.box(0, 0.44, 0, 0.34, 0.04, 0.88, shade(c, 0.6)); } for (const z of [-0.3, 0.3]) for (const s of [-1, 1]) { b.push(M.mul(M.T(s * 0.17, 0.06, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.02, 0, 0.07, 0.04, 8, hex('#1e1e1e')); b.pop(); } return b.data; }
  function tentModel(col) { const b = Builder(), c = hex(col || '#e6dcc4'); b.push(M.T(0, 0, 0)); b.quad([-0.2, 0, 0.25], [0.2, 0, 0.25], [0, 0.28, 0.25], [0, 0.28, 0.25], c); b.quad([-0.2, 0, -0.25], [-0.2, 0, 0.25], [0, 0.28, 0.25], [0, 0.28, -0.25], shade(c, 0.9)); b.quad([0.2, 0, 0.25], [0.2, 0, -0.25], [0, 0.28, -0.25], [0, 0.28, 0.25], shade(c, 0.8)); b.tri([-0.2, 0, -0.25], [0, 0.28, -0.25], [0.2, 0, -0.25], c); b.pop(); return b.data; }
  function stakeModel(col) { const b = Builder(), c = hex(col); b.box(0, 0, 0, 0.03, 0.42, 0.03, hex('#d8c8a0')); b.mat = 5; b.quad([0.015, 0.42, 0], [0.2, 0.37, 0], [0.2, 0.27, 0], [0.015, 0.3, 0], c); return b.data; }
  function figureModel(col) { const b = Builder(), c = hex(col); b.box(0, 0.1, 0, 0.07, 0.12, 0.05, c); b.ball(0, 0.27, 0, 0.035, hex('#c8a07a'), 6, 4); b.cyl(0, 0.29, 0, 0.055, 0.015, 8, hex('#3a2a1a')); b.cyl(0, 0.3, 0, 0.03, 0.03, 8, hex('#3a2a1a')); b.box(-0.02, 0, 0, 0.03, 0.1, 0.03, hex('#2a2a30')); b.box(0.02, 0, 0, 0.03, 0.1, 0.03, hex('#2a2a30')); return b.data; }
  // a boarding car: the two-storey bunk car the crews slept in, in the line's colour
  function bunkModel(col) { const b = Builder(), c = hex(col), dark = hex('#2a2420'); b.box(0, 0.08, 0, 0.32, 0.05, 1.0, dark); b.box(0, 0.13, 0, 0.32, 0.4, 0.96, shade(c, 0.8)); b.box(0, 0.53, 0, 0.36, 0.04, 1.0, hex('#3a2e26')); b.mat = 2; for (const s2 of [-1, 1]) for (let k = 0; k < 4; k++) for (const yy of [0.22, 0.38]) b.box(s2 * 0.162, yy, -0.33 + k * 0.22, 0.004, 0.06, 0.08, [0.12, 0.1, 0.08]); b.mat = 0; for (const z of [-0.33, 0.33]) for (const s2 of [-1, 1]) { b.push(M.mul(M.T(s2 * 0.17, 0.06, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.02, 0, 0.07, 0.04, 8, hex('#1e1e1e')); b.pop(); } return b.data; }
  // each railroad's railhead camp has its own look, so you know whose end of track you are looking at: CB&P's
  // army-style rows of wall tents, KV&W's "Hell on Wheels" street of canvas saloons, S&S's crews' A-frame tents round a
  // cookhouse, S&E's log huts and a corral. All fly the line's flag and keep stacks of ties and rails.
  function campModel(line, col) {
    const b = Builder(), c = hex(col), canvas = hex('#eee6cf'), canvas2 = hex('#d8cdb2'), wood = hex('#7a5638'), roofW = hex('#5a4434'), steel = hex('#55595e'), tieC = hex('#6b4a2c');
    b.cyl(0.1, 0, 0.55, 0.014, 0.95, 5, hex('#e0d8c8')); b.quad([0.114, 0.95, 0.55], [0.48, 0.91, 0.55], [0.48, 0.73, 0.55], [0.114, 0.76, 0.55], c);
    for (let k = 0; k < 4; k++) b.box(-0.05, k * 0.035, -0.55, 0.36, 0.033, 0.13, tieC); for (let k = 0; k < 3; k++) b.box(0.32, k * 0.03, -0.55, 0.12, 0.028, 0.46, steel);
    const tent = (x, z, ry, cc, s2) => b.house(x, z, 0.16 * s2, 0.06 * s2, 0.24 * s2, cc, shade(cc, 0.93), ry);
    const aframe = (x, z, ry, cc) => { b.push(M.mul(M.T(x, 0, z), M.Ry(ry))); b.quad([-0.1, 0, 0.13], [0, 0.15, 0.13], [0, 0.15, -0.13], [-0.1, 0, -0.13], cc); b.quad([0.1, 0, -0.13], [0, 0.15, -0.13], [0, 0.15, 0.13], [0.1, 0, 0.13], shade(cc, 0.85)); b.tri([-0.1, 0, 0.13], [0.1, 0, 0.13], [0, 0.15, 0.13], shade(cc, 0.75)); b.pop(); };
    if (line === 'E1') { for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) tent(0.35 + k * 0.22, -0.3 + r * 0.32, 0, canvas, 1); b.house(0.55, 0.62, 0.5, 0.1, 0.22, canvas2, mix(canvas2, c, 0.55), 0); }
    else if (line === 'E2') { for (const sd of [0, 1]) for (let k = 0; k < 4; k++) { const x = 0.32 + sd * 0.48, z = -0.35 + k * 0.26, cc = k % 2 ? canvas : canvas2; b.front(x, z, 0.18, 0.15, 0.2, hex(['#b08a60', '#9a7450', '#c4a070', '#8a6a48'][(k + sd) % 4]), shade(wood, 0.9), sd ? -Math.PI / 2 : Math.PI / 2); b.house(x + (sd ? 0.14 : -0.14), z, 0.12, 0.05, 0.2, cc, shade(cc, 0.9), 0); } b.box(0.56, 0, 0.62, 0.3, 0.1, 0.16, mix(canvas2, c, 0.5)); }
    else if (line === 'W1') { for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, r = 0.32 + (k % 2) * 0.12; aframe(0.6 + Math.cos(a) * r, 0.05 + Math.sin(a) * r * 0.9, a, k % 3 ? hex('#b9bcb4') : hex('#a4a89e')); } b.house(0.6, 0.05, 0.2, 0.1, 0.16, wood, roofW, 0.3); b.cyl(0.78, 0, 0.2, 0.05, 0.05, 8, hex('#2a2a2a')); }
    else { for (let k = 0; k < 4; k++) { const x = 0.35 + (k % 2) * 0.34, z = -0.3 + Math.floor(k / 2) * 0.36; b.house(x, z, 0.2, 0.09, 0.16, hex('#6e5238'), hex('#4a3a2c'), 0.2 * (k - 1.5)); } for (let k = 0; k < 3; k++) tent(0.95, -0.3 + k * 0.25, 0, canvas, 0.9); for (let s2 = 0; s2 < 4; s2++) { const a = s2 * Math.PI / 2; b.box(0.55 + Math.cos(a) * 0.16, 0, 0.6 + Math.sin(a) * 0.16, s2 % 2 ? 0.02 : 0.32, 0.06, s2 % 2 ? 0.32 : 0.02, wood); } }
    return b.data;
  }
  // a freight wagon with its canvas hoops and a span of mules
  function wagonModel() { const b = Builder(), wood = hex('#7a5a3a'), canvas = hex('#efe7d2'); b.box(0, 0.08, 0, 0.18, 0.08, 0.36, wood); for (let k = 0; k < 4; k++) { const z = -0.14 + k * 0.093; b.ball(0, 0.16, z, 0.095, canvas, 8, 4, 0.9); } for (const z of [-0.12, 0.12]) for (const s2 of [-1, 1]) { b.push(M.mul(M.T(s2 * 0.1, 0.06, z), M.Rz(Math.PI / 2))); b.cyl(0, -0.012, 0, 0.06, 0.024, 8, hex('#3a2a1a')); b.pop(); } for (const z of [0.36, 0.52]) for (const s2 of [-1, 1]) { b.box(s2 * 0.045, 0.04, z, 0.05, 0.07, 0.13, hex('#5a4434')); b.box(s2 * 0.045, 0.09, z + 0.08, 0.035, 0.05, 0.05, hex('#4a3828')); for (const zz of [-0.04, 0.04]) b.box(s2 * 0.045, 0, z + zz, 0.012, 0.045, 0.012, hex('#3a2a1e')); } return b.data; }
  // a work gang member with a pick or shovel over the shoulder
  function gangModel(col) { const b = Builder(), c = hex(col); b.box(0, 0.1, 0, 0.07, 0.12, 0.05, c); b.ball(0, 0.27, 0, 0.035, hex('#c8a07a'), 6, 4); b.cyl(0, 0.29, 0, 0.06, 0.012, 8, hex('#5a4a30')); b.cyl(0, 0.3, 0, 0.03, 0.035, 8, hex('#5a4a30')); b.box(-0.02, 0, 0, 0.03, 0.1, 0.03, hex('#3a3a40')); b.box(0.02, 0, 0, 0.03, 0.1, 0.03, hex('#3a3a40')); b.push(M.mul(M.T(0.05, 0.2, 0), M.Rz(-0.6))); b.box(0, -0.12, 0, 0.012, 0.26, 0.012, hex('#8a6a44')); b.box(0, 0.12, 0, 0.07, 0.015, 0.015, hex('#4a4c52')); b.pop(); return b.data; }
  // the crowd at the last spike: people in their best, two flags with bunting between them
  function crowdModel() { const b = Builder(), coats = ['#2a2a30', '#3a3040', '#5a3a2a', '#2a3a4a', '#6a2a2a', '#3a4a2a'];
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + hash2(i, 3) * 0.2, r = 0.55 + hash2(i, 5) * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8; if (Math.abs(z) < 0.16) continue; b.box(x, 0, z, 0.03, 0.05, 0.022, hex(coats[i % 6])); b.box(x, 0.05, z, 0.034, 0.055, 0.026, hex(coats[(i + 2) % 6])); b.ball(x, 0.125, z, 0.017, hex('#d0a888'), 5, 3); b.cyl(x, 0.14, z, 0.024, 0.008, 6, hex('#2a2020')); b.cyl(x, 0.145, z, 0.014, 0.02, 6, hex('#2a2020')); }
    for (const sd of [-1, 1]) { b.cyl(sd * 0.5, 0, -0.35, 0.008, 0.5, 5, hex('#ddd')); for (let k = 0; k < 7; k++) b.box(sd * 0.5 + 0.09, 0.44 - k * 0.012, -0.35, 0.18, 0.012, 0.004, k % 2 ? hex('#f4f0e6') : hex('#b02a2a')); b.box(sd * 0.5 + 0.035, 0.405, -0.35, 0.07, 0.045, 0.005, hex('#2a3a7a')); }
    for (let k = 0; k < 10; k++) { const u = k / 10, x = -0.5 + u, y = 0.42 - Math.sin(u * Math.PI) * 0.08; b.box(x + 0.05, y - 0.03, -0.35, 0.05, 0.03, 0.004, k % 3 === 0 ? hex('#b02a2a') : k % 3 === 1 ? hex('#f4f0e6') : hex('#2a3a7a')); }
    return b.data; }
  // a cavalry post: army tents in a row, a guidon, picketed horses
  function cavModel() { const b = Builder(), canvas = hex('#f2eee2'), blue = hex('#2a3658'), horse = hex('#5a3c26');
    for (let k = 0; k < 4; k++) { const x = -0.3 + k * 0.2; b.quad([x - 0.07, 0, 0.09], [x, 0.12, 0.09], [x, 0.12, -0.09], [x - 0.07, 0, -0.09], canvas); b.quad([x + 0.07, 0, -0.09], [x, 0.12, -0.09], [x, 0.12, 0.09], [x + 0.07, 0, 0.09], shade(canvas, 0.85)); b.tri([x - 0.07, 0, 0.09], [x + 0.07, 0, 0.09], [x, 0.12, 0.09], shade(canvas, 0.75)); }
    b.cyl(0.45, 0, 0, 0.008, 0.55, 4, hex('#d8d0c0')); b.quad([0.458, 0.55, 0], [0.62, 0.53, 0], [0.57, 0.49, 0], [0.62, 0.45, 0], hex('#b02a2a')); b.quad([0.458, 0.55, 0], [0.62, 0.45, 0], [0.458, 0.45, 0], [0.458, 0.5, 0], hex('#f4f0e6'));
    b.box(0, 0.07, 0.3, 0.7, 0.01, 0.01, hex('#6a5a44'));
    for (let k = 0; k < 4; k++) { const x = -0.25 + k * 0.16; b.box(x, 0.05, 0.38, 0.05, 0.05, 0.13, horse); b.box(x, 0.09, 0.3, 0.035, 0.05, 0.05, shade(horse, 0.85)); for (const zz of [0.33, 0.43]) b.box(x, 0, zz, 0.035, 0.05, 0.015, shade(horse, 0.7)); }
    b.box(0.3, 0, -0.2, 0.04, 0.1, 0.03, blue); b.ball(0.3, 0.12, -0.2, 0.018, hex('#d0a888'), 5, 3); b.cyl(0.3, 0.135, -0.2, 0.026, 0.01, 6, blue);
    return b.data; }
  function spikeModel() { const b = Builder(), g = hex('#f2c94c'); b.cyl(0, 0, 0, 0.03, 0.5, 8, g, 0.03); b.cyl(0, 0.5, 0, 0.06, 0.04, 10, shade(g, 1.1)); return b.data; }
  function puffModel() { const b = Builder(); b.ball(0, 0, 0, 1, [1, 1, 1], 6, 4); return b.data; }
  function ringModel(r0, r1, n, dash) { const b = Builder(); n = n || 40; for (let k = 0; k < n; k++) { if (dash && k % 3 === 2) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function hexRingModel(w) { const b = Builder(), r1 = HR * 0.98, r0 = r1 - (w || 0.12); for (let k = 0; k < 6; k++) { const a0 = Math.PI / 6 + k * Math.PI / 3, a1 = a0 + Math.PI / 3; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  // trees, about 1 unit tall at scale 1 (placed at a fraction of that): 0 ponderosa pine (tiered), 1 fir/spruce (a tall
  // narrow spire), 2 aspen (white trunk, oval crown), 3 cottonwood (broad lumpy crown, river bottoms), 4 juniper (a low
  // round bush, Basin and canyon country). The crown is white and takes each tree's own colour.
  const TREE_KINDS = 5;
  function treeMesh(kind) {
    const b = Builder(), trunk = hex('#5a4030'), W = [1, 1, 1];
    if (kind === 0) { b.cyl(0, 0, 0, 0.045, 0.22, 5, trunk); b.cyl(0, 0.16, 0, 0.24, 0.4, 6, W, 0); b.cyl(0, 0.38, 0, 0.18, 0.36, 6, shade(W, 0.94), 0); b.cyl(0, 0.58, 0, 0.11, 0.32, 6, W, 0); }
    else if (kind === 1) { b.cyl(0, 0, 0, 0.04, 0.12, 5, trunk); b.cyl(0, 0.08, 0, 0.19, 0.95, 7, W, 0); b.cyl(0, 0.08, 0, 0.21, 0.28, 7, shade(W, 0.9), 0.12); }
    else if (kind === 2) { b.cyl(0, 0, 0, 0.026, 0.42, 5, hex('#e6e2d6')); b.ball(0, 0.56, 0, 0.14, W, 6, 4, 1.7); }
    else if (kind === 3) { b.cyl(0, 0, 0, 0.06, 0.3, 5, hex('#5e4a38')); b.ball(0, 0.44, 0, 0.22, W, 7, 4, 0.8); b.ball(0.13, 0.4, 0.06, 0.16, shade(W, 0.92), 6, 4, 0.8); b.ball(-0.11, 0.42, -0.08, 0.15, shade(W, 0.96), 6, 4, 0.8); }
    else { b.ball(0, 0.1, 0, 0.16, W, 6, 4, 0.75); b.ball(0.08, 0.07, 0.05, 0.1, shade(W, 0.9), 5, 3, 0.8); }
    return b.data;
  }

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
    const smallDev = Math.min(screen.width, screen.height) < 700;
    const FONT = '"Alegreya Sans", "Gill Sans", "Gill Sans MT", "Trebuchet MS", "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif', DISP = '"Rye", "Rockwell Extra Bold", Rockwell, "Rockwell Nova", Clarendon, "Bookman Old Style", "Roboto Slab", "Noto Serif", Georgia, serif';
    let PO = null, PT = null, IX = null; const models = {};
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => (FLAT || !data.length ? null : { buf: buf(new Float32Array(data)), n: data.length / 10 });
    const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    function program(vs, fs, attrs, unis) {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const o = { p, A: {}, U: {} }; for (const a of attrs) o.A[a] = gl.getAttribLocation(p, a); for (const u of unis) o.U[u] = gl.getUniformLocation(p, u); return o;
    }
    const UNIS = ['uVP', 'uM', 'uLight', 'uEye', 'uFogC', 'uFogN', 'uFogF', 'uTime', 'uTint', 'uUnlit', 'uTex', 'uHex', 'uGrid', 'uSnow', 'uMap', 'uHexG', 'uSel', 'uHS', 'uNat'];
    let texTerrain = null, texHex = null, texNat = null, natKey = ''; const hexData = new Uint8Array(128 * 64 * 4);
    if (!FLAT) {
      PO = program(VS, FSH, ['aP', 'aN', 'aC', 'aT'], UNIS);
      IX = gl.getExtension('ANGLE_instanced_arrays');
      if (IX) PT = program(VS_TREE, FSH, ['aP', 'aN', 'aC', 'aT', 'iP', 'iC'], UNIS);
      gl.useProgram(PO.p);
      // textures
      const tcv = paintTexture(smallDev ? 1024 : 2048, smallDev ? 512 : 1024);
      texTerrain = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texTerrain);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tcv); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texNat = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texNat);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      texHex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texHex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, hexData);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // ---------- static scene: terrain chunks with two levels of detail, water, rivers, the table ----------
    const CH = 48; const chunks = [];
    if (!FLAT) {
      const nx = Math.ceil((DW - 1) / CH), nz = Math.ceil((DH - 1) / CH);
      const nrm = (i, j) => { const l = DHY[j * DW + Math.max(0, i - 1)], r = DHY[j * DW + Math.min(DW - 1, i + 1)], u = DHY[Math.max(0, j - 1) * DW + i], d = DHY[Math.min(DH - 1, j + 1) * DW + i]; return norm([(l - r) / (2 * DS), 1, (u - d) / (2 * DS)]); };
      for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) {
        const i0 = cx * CH, j0 = cz * CH, i1 = Math.min(DW - 1, i0 + CH), j1 = Math.min(DH - 1, j0 + CH), w = i1 - i0 + 1, hgt = j1 - j0 + 1;
        const V = new Float32Array(w * hgt * 10); let ymin = 1e9, ymax = -1e9;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = X0 + Math.min(WK, i * DS), z = Z0 + Math.min(HK, j * DS), y = DHY[j * DW + i], n = nrm(i, j), k = ((j - j0) * w + (i - i0)) * 10;
          V[k] = x; V[k + 1] = y; V[k + 2] = z; V[k + 3] = n[0]; V[k + 4] = n[1]; V[k + 5] = n[2]; V[k + 6] = 0; V[k + 7] = 0; V[k + 8] = 0; V[k + 9] = 3;
          ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
        }
        const idx = step => { const o = []; for (let j = 0; j < hgt - 1; j += step) for (let i = 0; i < w - 1; i += step) { const i2 = Math.min(w - 1, i + step), j2 = Math.min(hgt - 1, j + step), a = j * w + i, b2 = j * w + i2, c = j2 * w + i, d = j2 * w + i2; o.push(a, c, b2, b2, c, d); } return new Uint16Array(o); };
        const L0 = idx(1), L1 = idx(2), L2 = idx(4);
        chunks.push({ vb: buf(V), ib: [buf(L0, gl.ELEMENT_ARRAY_BUFFER), buf(L1, gl.ELEMENT_ARRAY_BUFFER), buf(L2, gl.ELEMENT_ARRAY_BUFFER)], n: [L0.length, L1.length, L2.length], bb: [X0 + i0 * DS, ymin, Z0 + j0 * DS, X0 + i1 * DS, ymax + 0.6, Z0 + j1 * DS], trees: null });
      }
    }
    // water: lakes and the ocean (cells flagged in the fine grid) and the rivers as ribbons
    const scene = {};
    if (!FLAT) {
      const wb = Builder(); wb.mat = 4;
      wb.quad([X0, WATER_Y, Z1], [X1, WATER_Y, Z1], [X1, WATER_Y, Z0], [X0, WATER_Y, Z0], [0, 0, 0]);
      for (const L of MAP.lakes) { // each lake a sheet at its own level reaching past the carved shore; the land above it hides the rest
        if (L.kind !== 'lake') continue; const cx = L.xy[0] / 10 + X0, cz = L.xy[1] / 10 + Z0, y = Math.max(0.02, L.level * VEX), a = (L.rot || 0) * Math.PI / 180, n = 48;
        const pt = k => { const t = k / n * TAU, u = Math.cos(t) * L.rx / 10 * 1.06, v = Math.sin(t) * L.ry / 10 * 1.06; return [cx + u * Math.cos(a) - v * Math.sin(a), y, cz + u * Math.sin(a) + v * Math.cos(a)]; };
        for (let k = 0; k < n; k++) wb.tri([cx, y, cz], pt(k + 1), pt(k), [0.35, 0, 0]);
      }
      for (const r of MAP.rivers) {
        const pts = r.p.map(([a, b2]) => [a / 10 + X0, b2 / 10 + Z0]), w = r.s === 3 ? 0.42 : r.s === 2 ? 0.26 : 0.13;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b2 = pts[i + 1], L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.25));
          for (let s = 0; s < n; s++) {
            const u0 = s / n, u1 = (s + 1) / n, p0 = [a[0] + (b2[0] - a[0]) * u0, a[1] + (b2[1] - a[1]) * u0], p1 = [a[0] + (b2[0] - a[0]) * u1, a[1] + (b2[1] - a[1]) * u1];
            const dx = (b2[0] - a[0]) / L, dz = (b2[1] - a[1]) / L, ox = -dz * w / 2, oz = dx * w / 2;
            const y0 = gY(p0[0], p0[1]) + 0.02, y1 = gY(p1[0], p1[1]) + 0.02;
            wb.quad([p0[0] - ox, y0, p0[1] - oz], [p0[0] + ox, y0, p0[1] + oz], [p1[0] + ox, y1, p1[1] + oz], [p1[0] - ox, y1, p1[1] - oz], [r.s === 3 ? 0.9 : 0.6, 0, 0]);
          }
        }
      }
      scene.water = mesh(wb.data);
      // the walnut table and a raised frame around the model
      const tb = Builder(); tb.mat = 7; const fy = -0.35; tb.quad([-260, fy, 260], [260, fy, 260], [260, fy, -260], [-260, fy, -260], hex('#4a3322'));
      tb.mat = 0; const fw = 1.2, wood = hex('#5c3c24');
      tb.box(0, fy, Z0 - fw / 2 - 0.05, WK + fw * 2 + 0.1, 0.45, fw, wood); tb.box(0, fy, Z1 + fw / 2 + 0.05, WK + fw * 2 + 0.1, 0.45, fw, wood);
      tb.box(X1 + fw / 2 + 0.05, fy, 0, fw, 0.45, HK + 0.1, wood); tb.box(X0 - fw / 2 - 0.05, fy, 0, fw, 0.45, HK + 0.1, wood);
      // the model's edge walls: the land's cross-section
      const ED = Builder(); ED.mat = 0; const dirt = hex('#6b5238');
      for (let i = 0; i < DW - 1; i++) { const xa = X0 + i * DS, xb = Math.min(X1, xa + DS); for (const [z, j] of [[Z0, 0], [Z1, DH - 1]]) { const ya = Math.max(DHY[j * DW + i], WATER_Y), yb = Math.max(DHY[j * DW + i + 1], WATER_Y); ED.quad([xa, fy, z], [xb, fy, z], [xb, yb, z], [xa, ya, z], dirt); } }
      for (let j = 0; j < DH - 1; j++) { const za = Z0 + j * DS, zb = Math.min(Z1, za + DS); for (const [x, i] of [[X0, 0], [X1, DW - 1]]) { const ya = Math.max(DHY[j * DW + i], WATER_Y), yb = Math.max(DHY[(j + 1) * DW + i], WATER_Y); ED.quad([x, fy, za], [x, fy, zb], [x, yb, zb], [x, ya, za], dirt); } }
      scene.table = mesh(tb.data.concat(ED.data));
    }
    // forests: trees on the wooded hexes, kept per chunk so far chunks can skip them
    const treeChunk = (x, z) => { const cx = Math.floor((x - X0) / DS / CH), cz = Math.floor((z - Z0) / DS / CH), nx = Math.ceil((DW - 1) / CH); return chunks[cz * nx + cx]; };
    if (!FLAT) {
      const per = new Map(), TS = 0.3, dens = smallDev ? 0.6 : 1;
      const lakeAt = (x, z) => MAP.lakes.some(L => L.kind === 'lake' && Math.hypot((x - L.xy[0] / 10 - X0) / (L.rx / 10), (z - L.xy[1] / 10 - Z0) / (L.ry / 10)) < 1.5 && hAt(x, z) < Math.max(0.02, L.level * VEX) + 0.012);
      const put = (x, z, kind, sc, col) => { const y = hAt(x, z); if (y < 0.006) return; const ch = treeChunk(x, z); if (!ch) return; if (!per.has(ch)) per.set(ch, Array.from({ length: TREE_KINDS }, () => [])); per.get(ch)[kind].push(x, y - 0.008, z, sc * TS, col[0], col[1], col[2]); };
      const tint = (c, x, z, v) => [c[0] * (1 - v / 2 + hash2(x, 1.3) * v), c[1] * (1 - v / 2 + hash2(z, 2.1) * v), c[2] * (1 - v / 2 + hash2(x + z, 3.7) * v)];
      const PINE = [0.3, 0.44, 0.24], FIR = [0.2, 0.33, 0.22], ASPEN = [0.5, 0.62, 0.3], COTTON = [0.44, 0.56, 0.26], JUNI = [0.36, 0.42, 0.28];
      // forests: clumps and clearings from a noise field, species by height
      for (let h = 0; h < NH; h++) {
        const w = ET.H_W[h]; if (!w || ET.H_T[h] <= 1) continue; const [cx, cz] = HX(h), n = Math.round((w === 2 ? 64 : 30) * dens);
        for (let k = 0; k < n; k++) {
          const a = hash2(h, k) * TAU, r = Math.sqrt(hash2(k, h + 7)) * HR * 0.98, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
          if (hexAt(x, z) !== h || lakeAt(x, z)) continue; const y = hAt(x, z), m = y / VEX;
          if (fbm(x * 1.4 + 7, z * 1.4) < (w === 2 ? 0.36 : 0.5) || m > 3350) continue;
          const asp = m > 1900 && m < 3100 && noise(x * 0.7 + 3, z * 0.7) > 0.6, hs = hash2(x * 3.1, z * 1.7);
          const kind = asp ? 2 : m < 1300 ? (hs < 0.75 ? 3 : 0) : m > 2500 ? (hs < 0.6 ? 1 : 0) : (hs < 0.75 ? 0 : 1);
          const sc = 0.75 + hash2(z, x) * 0.55 - (m > 3000 ? 0.25 : 0), snowy = y > 2.3;
          const base = kind === 0 ? PINE : kind === 1 ? FIR : kind === 2 ? ASPEN : COTTON;
          put(x, z, kind, sc, snowy ? mix(tint(base, x, z, 0.25), [0.85, 0.88, 0.9], 0.35) : tint(base, x, z, 0.25));
        }
      }
      // cottonwoods and willows along the rivers below the mountains
      for (const rv of MAP.rivers) {
        const pts = rv.p.map(([a, b2]) => [a / 10 + X0, b2 / 10 + Z0]), stp = rv.s === 3 ? 0.42 : 0.6;
        for (let i = 0; i < pts.length - 1; i++) {
          const A = pts[i], B = pts[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (!L) continue; const ox = -(B[1] - A[1]) / L, oz = (B[0] - A[0]) / L;
          for (let s2 = 0; s2 < L; s2 += stp) {
            const u = s2 / L, px = A[0] + (B[0] - A[0]) * u, pz = A[1] + (B[1] - A[1]) * u, h = hexAt(px, pz); if (h < 0) continue; const k = ET.TK[ET.H_T[h]];
            if (k === 'mtn' || k === 'peaks' || k === 'ocean' || k === 'lake' || k === 'salt' || ET.H_E[h] > 2300) continue;
            for (const sd of [-1, 1]) { const q = hash2(px * 5.1 + sd, pz * 3.3); if (q > (rv.s === 3 ? 0.8 : 0.6) * dens) continue; const off = (rv.s === 3 ? 0.32 : 0.2) + q * 0.35, x = px + ox * off * sd, z = pz + oz * off * sd; if (lakeAt(x, z)) continue; put(x, z, 3, 0.65 + q * 0.5, tint(COTTON, x, z, 0.3)); }
          }
        }
      }
      // juniper and pinyon dotting the Basin, the canyon country and the dry hills
      for (let h = 0; h < NH; h++) {
        if (ET.H_W[h]) continue; const k = ET.TK[ET.H_T[h]]; if (!(k === 'basin' || k === 'hills' || k === 'canyon' || k === 'mtn' || k === 'pass')) continue; if (ET.lonLat(h)[0] > -104.5) continue;
        const [cx, cz] = HX(h), n = Math.round((k === 'basin' ? 5 : 8) * dens);
        for (let i = 0; i < n; i++) { const a = hash2(h + 0.5, i) * TAU, r = Math.sqrt(hash2(i + 0.5, h)) * HR * 0.95, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (hexAt(x, z) !== h || noise(x * 2.2, z * 2.2) < 0.45 || lakeAt(x, z)) continue; put(x, z, 4, 0.7 + hash2(x, z) * 0.6, tint(JUNI, x, z, 0.3)); }
      }
      // shuffle each chunk's trees so the far level of detail thins them evenly
      for (const [ch, arr] of per) ch.trees = arr.map(a => {
        if (!a.length) return null; const n = a.length / 7, idx = Array.from({ length: n }, (_, i) => i).sort((p, q) => hash2(p * 1.7, 3.1) - hash2(q * 1.7, 3.1)), o = new Float32Array(a.length);
        idx.forEach((s2, d) => { for (let c = 0; c < 7; c++) o[d * 7 + c] = a[s2 * 7 + c]; }); return { b: buf(o), n };
      });
      for (let k = 0; k < TREE_KINDS; k++) models['tree' + k] = mesh(treeMesh(k));
    }
    // cities (neutral): clusters of buildings, bigger with more traffic
    function cityMesh() {
      const b = Builder();
      MAP.cities.forEach((c, k) => {
        const [x, z] = HX(c.hex), n = 4 + c.traffic * 3 + (c.start ? 4 : 0);
        const walls = ['#d8cbb0', '#c9a57a', '#b0886a', '#e2d6c0', '#a86a4a'], roofs = ['#6a4a34', '#4a3a30', '#7a5038', '#5a5a5a'];
        for (let i = 0; i < n; i++) {
          const a = hash2(k, i) * TAU, r = 0.15 + Math.sqrt(hash2(i, k)) * 0.75, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = gY(px, pz);
          const w = 0.1 + hash2(i, 3) * 0.08, h = 0.1 + hash2(i, 5) * 0.12 * (1 + c.traffic / 4);
          if (hash2(i, 9) < 0.35) b.front(px, pz, w, h * 1.2, w * 1.2, hex(walls[i % 5]), hex(walls[(i + 2) % 5]), Math.round(a / (Math.PI / 2)) * Math.PI / 2, y);
          else b.house(px, pz, w, h, w * 1.3, hex(walls[i % 5]), hex(roofs[i % 4]), Math.round(a / (Math.PI / 2)) * Math.PI / 2, y);
        }
        if (c.name === 'Salt Lake City') { const y = gY(x, z); b.box(x + 0.25, y, z - 0.2, 0.22, 0.32, 0.3, hex('#e8e0d0')); for (const dx of [-0.08, 0.08]) b.cyl(x + 0.25 + dx, y + 0.32, z - 0.33, 0.03, 0.18, 6, hex('#e8e0d0'), 0.01); }
        if (/Fort/.test(c.name)) { const y = gY(x, z); for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2; b.box(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, s % 2 ? 0.05 : 0.6, 0.12, s % 2 ? 0.6 : 0.05, hex('#7a5a3a')); } b.cyl(x, y, z, 0.01, 0.5, 5, hex('#ddd')); }
        if (c.name === 'Virginia City') { const y = gY(x, z); b.box(x - 0.3, y, z + 0.2, 0.12, 0.35, 0.12, hex('#5a4a3a')); b.box(x - 0.3, y + 0.35, z + 0.2, 0.2, 0.05, 0.05, hex('#3a3a3a')); }
      });
      return b.data;
    }
    // the nations: lodges at their homeland's heart (tipis on the plains, brush houses in the Basin, bark houses at Tahoe)
    function nationMesh() {
      const b = Builder();
      ET.NAT.forEach((nn, k) => {
        const hs = ET.NAT_HEX[k]; if (!hs.length) return;
        const cx = nn.c[0] / 10 + X0, cz = nn.c[1] / 10 + Z0; let best = hs[0], bd = 1e9; for (const h of hs) { const [x, z] = HX(h); const d = Math.hypot(x - cx, z - cz) + (ET.H_T[h] >= 10 ? 5 : 0); if (d < bd) { bd = d; best = h; } }
        const spots = [best].concat(hs.filter(h => ET.dist(h, best) >= 4 && ET.H_T[h] < 10).filter((h, i) => i % 9 === 0).slice(0, 2));
        const col = hex(nn.col), hide = hex('#e7d9bc'), brush = hex('#8a7a52');
        for (const h of spots) {
          const [x, z] = HX(h);
          for (let i = 0; i < 7; i++) {
            const a = i / 7 * TAU + hash2(h, i), r = 0.35 + hash2(i, h) * 0.25, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = gY(px, pz);
            if (nn.lodge === 'tipi') { b.cyl(px, y, pz, 0.09, 0.28, 8, i % 3 ? hide : mix(hide, col, 0.45), 0); b.cyl(px, y + 0.24, pz, 0.012, 0.08, 4, hex('#6a4a2a'), 0.02); }
            else if (nn.lodge === 'earth') b.ball(px, y, pz, 0.13, hex('#8a7050'), 8, 4, 0.55);
            else if (nn.lodge === 'bark') b.cyl(px, y, pz, 0.08, 0.2, 7, hex('#6a5038'), 0);
            else b.ball(px, y, pz, 0.1, brush, 7, 4, 0.7);
          }
          const y = gY(x, z); b.cyl(x, y, z, 0.05, 0.02, 8, hex('#3a2a1a')); // the fire ring
        }
      });
      // buffalo herds on the plains game sites
      MAP.sites.forEach((s, k) => { if (s.kind !== 'game') return; const [x, z] = HX(s.hex); for (let i = 0; i < 9; i++) { const px = x + (hash2(k, i) - 0.5) * 1.3, pz = z + (hash2(i, k) - 0.5) * 1.0, y = gY(px, pz); b.push(M.mul(M.T(px, y, pz), M.Ry(hash2(i, i) * TAU))); b.ball(0, 0.06, 0, 0.06, hex('#4a3020'), 6, 4, 0.8); b.ball(0.05, 0.08, 0, 0.04, hex('#3a2418'), 6, 4); b.pop(); } });
      return b.data;
    }
    if (!FLAT) { scene.cities = mesh(cityMesh()); scene.nations = mesh(nationMesh()); }

    // ---------- camera ----------
    let vw = 1, vh = 1, dpr = 1, VP = M.id(), IVP = M.id(), eye = [0, 30, 30]; const fovy = 0.62;
    const cam = { yaw: 0, pitch: 0.9, dist: 120, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.9, dist: 120, tx: 0, tz: 0 }, fitDist: 120, maxD: 200, minD: 3, user: 0, home: true };
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.6, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, Math.max(0.15, dist * 0.04), dist * 4 + 200), M.look(e, c, [0, 1, 0])) }; };
    const FIT = [[X0, 0.6, Z0], [X1, 0.6, Z0], [X1, 0.6, Z1], [X0, 0.6, Z1]];
    const portrait = () => vw / vh < 0.9;
    const defaultPitch = () => FLAT ? Math.PI / 2 - 0.001 : portrait() ? 1.3 : 1.36;
    function ndcToPlane(V2, nx2, ny2) { const I = M.inv(V2), a = M.ap4(I, [nx2, ny2, -1, 1]), b = M.ap4(I, [nx2, ny2, 1, 1]); const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; const t = (0.6 - A[1]) / ((B[1] - A[1]) || 1e-6); return [A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t]; }
    let safe = { l: 0, t: 0, r: 0, b: 0 };
    function fitPts(P, yaw, pitch, mx, myTop, myBot, dmin, dmax) {
      let tx = 0, tz = 0; for (const q of P) { tx += q[0]; tz += q[2]; } tx /= P.length; tz /= P.length;
      const sl = safe.l / vw, sr = safe.r / vw, st2 = safe.t / vh, sb = safe.b / vh;
      let dist = 40; const lim = V2 => { for (const p of P) { const v = M.ap4(V2, p); if (v[3] <= 0) return false; const sx = v[0] / v[3], sy = v[1] / v[3]; if (sx < -1 + (mx + sl) * 2 || sx > 1 - (mx + sr) * 2 || sy > 1 - (myTop + st2) * 2 || sy < -1 + (myBot + sb) * 2) return false; } return true; };
      for (let it = 0; it < 6; it++) {
        let lo = 1, hi = 600; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2; if (lim(viewMat(yaw, pitch, d, tx, tz).VP)) hi = d; else lo = d; }
        dist = clamp(hi, dmin || 0, dmax || 1e9);
        const V2 = viewMat(yaw, pitch, dist, tx, tz).VP; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of P) { const v = M.ap4(V2, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const want = ndcToPlane(V2, (sl - sr), (sb - st2) + (myBot - myTop)), got = ndcToPlane(V2, (x0 + x1) / 2, (y0 + y1) / 2);
        tx += got[0] - want[0]; tz += got[1] - want[1];
      }
      return { yaw, pitch, dist, tx, tz };
    }
    function boardArea(f) { const V2 = viewMat(f.yaw, f.pitch, f.dist, f.tx, f.tz).VP, q = FIT.map(p => { const v = M.ap4(V2, p); return [v[0] / v[3], v[1] / v[3]]; }); let a = 0; for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4]; a += A[0] * B[1] - B[0] * A[1]; } return Math.abs(a); }
    function fit(instant) {
      const pitch = defaultPitch(), mg = 0.006;
      let best = fitPts(FIT, 0, pitch, mg, mg, mg);
      // a tall stage: also try the board turned to run up the screen, seen lower down the route from the Missouri
      // toward the Pacific, and keep whichever shows the board bigger
      if (portrait() && !FLAT) { const f = fitPts(FIT, Math.PI / 2, 1.02, mg, mg, mg); if (boardArea(f) > boardArea(best) * 1.04) best = f; }
      cam.fitDist = best.dist; cam.maxD = best.dist * 1.4; cam.minD = Math.max(2.2, best.dist * 0.035); cam.fit = best;
      if (cam.home) { Object.assign(cam.ty, best); if (instant) Object.assign(cam, { yaw: best.yaw, pitch: best.pitch, dist: best.dist, tx: best.tx, tz: best.tz }); }
    }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 4.5), T2 = cam.ty; let dy = T2.yaw - cam.yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
      cam.yaw += dy * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; VP = v.VP; IVP = M.inv(VP);
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function pick(sx, sy) {
      const nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, a = M.ap4(IVP, [nx2, ny2, -1, 1]), b = M.ap4(IVP, [nx2, ny2, 1, 1]);
      const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]], d = norm(sub(B, A));
      if (d[1] >= -1e-4) return null; let t = Math.max(0, (3.4 - A[1]) / d[1]); const stp = Math.max(0.03, cam.dist * 0.002);
      let prev = t; for (let i = 0; i < 3000; i++) { const x = A[0] + d[0] * t, y = A[1] + d[1] * t, z = A[2] + d[2] * t; if (y <= gY(x, z)) { let lo = prev, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (A[1] + d[1] * m <= gY(A[0] + d[0] * m, A[2] + d[2] * m)) hi = m; else lo = m; } return [A[0] + d[0] * hi, A[1] + d[1] * hi, A[2] + d[2] * hi]; } prev = t; t += stp; if (y < -1) break; }
      return null;
    }
    const clampPan = () => { cam.ty.tx = clamp(cam.ty.tx, X0, X1); cam.ty.tz = clamp(cam.ty.tz, Z0, Z1); };
    function showPts(P, maxF, minF, force) {
      if (!P.length || (cam.user > 0 && !force)) return;
      let ok = cam.ty.dist <= cam.fitDist * maxF * 1.02;
      if (ok) for (const q of P) { const p = project(q); if (!p || p[0] < safe.l + vw * 0.08 || p[0] > vw - safe.r - vw * 0.08 || p[1] < safe.t + vh * 0.12 || p[1] > vh - safe.b - vh * 0.1) { ok = false; break; } }
      if (ok) return;
      const Q = P.length > 1 ? P : [[P[0][0] - 1.4, P[0][1], P[0][2] - 1.4], [P[0][0] + 1.4, P[0][1], P[0][2] + 1.4]];
      const f = fitPts(Q, cam.ty.yaw, cam.ty.pitch, 0.08, 0.14, 0.1, cam.fitDist * minF, cam.fitDist * maxF);
      cam.home = false; cam.ty.tx = f.tx; cam.ty.tz = f.tz; cam.ty.dist = f.dist; clampPan();
    }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(smallDev ? 2 : 1.75, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } if (!FLAT) gl.viewport(0, 0, canvas.width, canvas.height); if (hooks.safe) safe = hooks.safe() || safe; fit(!cam.ready); cam.ready = true; }

    // ---------- the game as shown ----------
    let st = null, viewer = null, ui = {}, lastSeq = -1, gidSeen = null;
    let t = 0, last = performance.now(), frozen = false;
    const queue = []; let cur = null, curT = 0, skipAll = false;
    const parts = [], marks = [];
    let seqHL = null, caption = null;
    const shown = { track: 0, towns: new Set(), stakes: new Set(), sites: new Set() };
    let trackAnim = null; // { idx, k }
    const fast = () => !!(hooks.fastBots && hooks.fastBots());
    const busy = () => !!(cur || queue.length);
    const D = { pick: 0.85, lay: 0.95, own: 0.55, cap: 0.85, quick: 0.3, big: 1.6, season: 1.3, spike: 4.6 };
    const dur = k => (fast() ? Math.min(D[k], k === 'spike' ? 2 : k === 'lay' ? 0.5 : 0.35) : D[k]) * SPEED();
    function step(o) { o.dur = o.dur || 0.5; queue.push(o); }
    const started = []; // for tests: every step started, with its tag and declared duration
    const seqLog = (e, stage2) => { (root.__etSeqLog = root.__etSeqLog || []).push({ seq: e.seq, kind: e.kind, pid: e.pid, stage: stage2, t: Date.now() }); hooks.seq && hooks.seq({ seq: e.seq, stage: stage2, pid: e.pid, kind: e.kind, busy: true }); };
    const name = pid => (st && st.players[pid] ? st.players[pid].short : '');
    const isMine = pid => !!(hooks.isMine && hooks.isMine(pid));
    function cap(text) { caption = text; hooks.caption && hooks.caption(text); }
    function setState(s, v, u) {
      ui = u || ui || {};
      if (!s) { st = null; gidSeen = null; queue.length = 0; cur = null; return; }
      viewer = v;
      if (s.gid !== gidSeen || !st || (u && u.noReplay)) {
        gidSeen = s.gid; st = s; lastSeq = s.fx.seq; queue.length = 0; cur = null; syncShown(); rebuildAll(); pushHex(); return;
      }
      const old = st; st = s;
      const fresh = s.fxq.filter(e => e.seq > lastSeq);
      if (fresh.length) { fresh.forEach((e, i) => { if (e.kind === 'job' && fresh.slice(i + 1).some(f => f.kind === 'track' && f.hex === e.hex && f.pid === e.pid)) return; enqueue(e, old); }); lastSeq = s.fx.seq; }
      if (!busy()) { syncShown(); rebuildAll(); }
      pushHex();
    }
    function syncShown() {
      if (!st) return; shown.track = st.trackLog.length; shown.towns = new Set(st.towns.map((_, k) => k)); shown.stakes = new Set(); st.players.forEach(p => st.survey[p.id].forEach(h => shown.stakes.add(p.id + ':' + h))); shown.sites = new Set(st.sites.map((s, k) => (s.built ? k : -1)).filter(k => k >= 0)); trackAnim = null;
    }
    // ---------- dynamic meshes: track, stakes, towns, facilities ----------
    let trackMesh = null, trackPieces = [], stakeMesh = null, townMesh = null, siteMesh = null;
    // where the straight run from a to b crosses a mapped river (0..1 along it), for placing the bridge over the water
    function riverCross(A, B) {
      let best = null; for (const r of MAP.rivers) for (let i = 0; i < r.p.length - 1; i++) {
        const C = [r.p[i][0] / 10 + X0, r.p[i][1] / 10 + Z0], E = [r.p[i + 1][0] / 10 + X0, r.p[i + 1][1] / 10 + Z0], d1 = [B[0] - A[0], B[1] - A[1]], d2 = [E[0] - C[0], E[1] - C[1]], den = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(den) < 1e-9) continue;
        const u = ((C[0] - A[0]) * d2[1] - (C[1] - A[1]) * d2[0]) / den, v = ((C[0] - A[0]) * d1[1] - (C[1] - A[1]) * d1[0]) / den; if (u > 0.08 && u < 0.92 && v >= 0 && v <= 1 && (best == null || Math.abs(u - 0.5) < Math.abs(best - 0.5))) best = u; }
      return best;
    }
    function segPts(a, b2) { const A = HX(a), B = HX(b2), n = 12, out = []; for (let i = 0; i <= n; i++) { const u = i / n, x = A[0] + (B[0] - A[0]) * u, z = A[1] + (B[1] - A[1]) * u; out.push([x, z]); } return out; }
    function trackGeom(b, a, h, pid, kind, upto) {
      // ballast, ties and two rails from hex a's centre to hex h's centre; a timber trestle on X-braced bents where the
      // ground falls away, a truss on stone abutments over a river, rock walls where the line cuts through hills and
      // mountains, stone portals at a tunnel's ends
      const P = segPts(a, h), col = hex(st.players[pid].color), steel = hex('#4a4c52'), tie = hex('#5a3f2a'), ballast = mix(hex('#7a6e60'), col, 0.12), timber = hex('#6a4a2e'), stone = hex('#9a9184');
      const tunnel = kind === 'tunnel', bridge = kind === 'bridge' || kind === 'trestle', n = P.length - 1, last = Math.max(1, Math.round(n * (upto == null ? 1 : upto)));
      const tk = ET.tkey(h), cut = !bridge && !tunnel && (tk === 'hills' || tk === 'mtn' || tk === 'pass' || tk === 'canyon');
      const yAt = (x, z, u) => { const g = gY(x, z); if (bridge) { const ya = gY(P[0][0], P[0][1]), yb = gY(P[n][0], P[n][1]); return Math.max(g + 0.04, ya + (yb - ya) * u + 0.06); } return g + 0.035; };
      // where a river bridge crosses: the lowest ground on the way
      let low = -1; if (kind === 'bridge') { const u = riverCross(P[0], P[n]); if (u != null) low = clamp(Math.round(u * n), 2, n - 2); else { let m = 1e9; for (let i = 2; i < n - 1; i++) { const g = gY(P[i][0], P[i][1]); if (g < m) { m = g; low = i; } } } }
      const across = (x, z, ang, y0) => { b.push(M.mul(M.T(x, y0, z), M.Ry(ang))); };
      for (let i = 0; i < last; i++) {
        const p0 = P[i], p1 = P[i + 1], u0 = i / n, u1 = (i + 1) / n, dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1, ox = -dz / L, oz = dx / L, ang = Math.atan2(dx, dz);
        if (tunnel && u0 > 0.32 && u1 < 0.68) continue;
        const y0 = yAt(p0[0], p0[1], u0), y1 = yAt(p1[0], p1[1], u1), g0 = gY(p0[0], p0[1]), high = bridge && y0 - g0 > 0.03;
        b.mat = 5;
        const bw = high ? 0.075 : 0.1; b.quad([p0[0] - ox * bw, y0 - 0.008, p0[1] - oz * bw], [p0[0] + ox * bw, y0 - 0.008, p0[1] + oz * bw], [p1[0] + ox * bw, y1 - 0.008, p1[1] + oz * bw], [p1[0] - ox * bw, y1 - 0.008, p1[1] - oz * bw], bridge ? timber : ballast);
        b.mat = 0;
        for (let s2 = 0; s2 < 4; s2++) { const u = (s2 + 0.5) / 4, x = p0[0] + dx * u, z = p0[1] + dz * u, y = y0 + (y1 - y0) * u, tw = 0.078; b.quad([x - ox * tw - dx / L * 0.011, y + 0.004, z - oz * tw - dz / L * 0.011], [x + ox * tw - dx / L * 0.011, y + 0.004, z + oz * tw - dz / L * 0.011], [x + ox * tw + dx / L * 0.011, y + 0.004, z + oz * tw + dz / L * 0.011], [x - ox * tw + dx / L * 0.011, y + 0.004, z - oz * tw + dz / L * 0.011], tie); }
        for (const s2 of [-1, 1]) { const rw = 0.008, ro = 0.045 * s2; b.quad([p0[0] + ox * (ro - rw), y0 + 0.013, p0[1] + oz * (ro - rw)], [p0[0] + ox * (ro + rw), y0 + 0.013, p0[1] + oz * (ro + rw)], [p1[0] + ox * (ro + rw), y1 + 0.013, p1[1] + oz * (ro + rw)], [p1[0] - ox * (-ro + rw), y1 + 0.013, p1[1] - oz * (-ro + rw)], steel); }
        // a trestle bent: two splayed posts, a cap and an X brace
        if (high && (kind === 'trestle' || Math.abs(i - low) > 1)) { const H2 = y0 - g0 + 0.02, w2 = 0.07 + H2 * 0.12, d = Math.hypot(2 * w2, H2), th = Math.atan2(H2, 2 * w2); across(p0[0], p0[1], ang, g0 - 0.02); for (const sd of [-1, 1]) { b.push(M.mul(M.T(sd * w2, 0, 0), M.Rz(sd * -0.1))); b.box(0, 0, 0, 0.014, H2 + 0.01, 0.014, timber); b.pop(); } b.box(0, H2 - 0.012, 0, 0.17, 0.014, 0.02, shade(timber, 0.85)); for (const sd of [-1, 1]) { b.push(M.mul(M.T(0, H2 / 2, 0), M.Rz(sd * th))); b.box(0, -0.004, 0, d, 0.008, 0.008, shade(timber, 0.8)); b.pop(); } b.pop(); }
        // the rock walls of a cut
        if (cut && u0 >= 0.25 && u1 <= 0.75) for (const sd of [-1, 1]) { const ia = 0.12, oa = 0.2, wy0 = gY(p0[0] + ox * oa * sd, p0[1] + oz * oa * sd) + 0.05, wy1 = gY(p1[0] + ox * oa * sd, p1[1] + oz * oa * sd) + 0.05; b.quad([p0[0] + ox * ia * sd, y0 - 0.01, p0[1] + oz * ia * sd], [p1[0] + ox * ia * sd, y1 - 0.01, p1[1] + oz * ia * sd], [p1[0] + ox * oa * sd, Math.max(wy1, y1 + 0.05), p1[1] + oz * oa * sd], [p0[0] + ox * oa * sd, Math.max(wy0, y0 + 0.05), p0[1] + oz * oa * sd], shade(stone, 0.82 + 0.15 * hash2(i, sd))); }
      }
      // a truss over the river, on stone abutments
      if (low > 0 && last > low + 1) { const A = P[low - 1], B = P[low + 1], ya = yAt(A[0], A[1], (low - 1) / n) + 0.012, yb = yAt(B[0], B[1], (low + 1) / n) + 0.012, dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), yy = (ya + yb) / 2, ironC = hex('#3e4248');
        across((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, ang, yy);
        for (const sd of [-1, 1]) { const x = sd * 0.075; b.box(x, 0.1, 0, 0.012, 0.012, L * 0.86, ironC); b.box(x, 0, 0, 0.012, 0.012, L, ironC); const nb = 6; for (let k = 0; k <= nb; k++) { const z = -L * 0.43 + k * L * 0.86 / nb; b.box(x, 0, z, 0.01, 0.1, 0.01, ironC); if (k < nb) { const dz2 = L * 0.86 / nb, dd = Math.hypot(dz2, 0.1); b.push(M.mul(M.T(x, 0.05, z + dz2 / 2), M.Rx(Math.atan2(0.1, dz2) * (k < nb / 2 ? 1 : -1)))); b.box(0, -0.004, 0, 0.007, 0.008, dd, shade(ironC, 1.2)); b.pop(); } } }
        for (let k = 0; k <= 6; k++) b.box(0, 0.1, -L * 0.43 + k * L * 0.86 / 6, 0.16, 0.01, 0.01, ironC);
        b.pop();
        for (const [Q, y] of [[A, ya], [B, yb]]) { const g = gY(Q[0], Q[1]); across(Q[0], Q[1], ang, g - 0.03); b.box(0, 0, 0, 0.2, y - g + 0.02, 0.08, stone); b.pop(); }
      }
      if (tunnel) for (const u of [0.32, 0.68]) { const i = Math.round(u * n), p = P[i], q = P[Math.min(n, i + 1)], ang = Math.atan2(q[0] - p[0], q[1] - p[1]), y = gY(p[0], p[1]); b.push(M.mul(M.T(p[0], y - 0.02, p[1]), M.Ry(ang))); b.box(0, 0, 0, 0.34, 0.3, 0.07, stone); b.box(0, 0.3, 0, 0.38, 0.04, 0.09, shade(stone, 0.85)); b.mat = 2; b.box(0, 0.02, u < 0.5 ? -0.036 : 0.036, 0.17, 0.2, 0.01, [0.05, 0.04, 0.04]); b.mat = 0; b.pop(); }
    }
    function rebuildTrack() {
      if (FLAT || !st) return; const b = Builder(); trackPieces = [];
      for (let k = 0; k < shown.track; k++) { const [h, pid, kind, from] = st.trackLog[k]; if (from == null || from < 0) continue; const before = b.data.length; trackGeom(b, from, h, pid, kind); trackPieces.push([before, b.data.length]); }
      trackMesh = mesh(b.data);
    }
    function rebuildStakes() {
      if (FLAT || !st) return; const b = Builder();
      for (const key of shown.stakes) { const [pid, h] = key.split(':').map(Number); if (st.track[h]) continue; const [x, z] = HX(h), j = pid * 0.22 - 0.33, y = gY(x + j, z - 0.3); b.push(M.T(x + j, y, z - 0.3)); const d = stakeModel(st.players[pid].color); for (let i = 0; i < d.length; i += 10) b.data.push(d[i] + x + j, d[i + 1] + y, d[i + 2] + z - 0.3, d[i + 3], d[i + 4], d[i + 5], d[i + 6], d[i + 7], d[i + 8], d[i + 9]); b.pop(); }
      stakeMesh = mesh(b.data);
    }
    // towns grow in stages along a main street beside the track: a tent camp (level 1), false-fronts among the tents (2),
    // a street of false-fronts with houses behind (3), brick blocks (4 and up), and a hub's roundhouse and turntable.
    // Each investment is its own building: church and steeple, the doctor's white house with a red cross, a water tank,
    // the fort's stockade and blockhouses, the newspaper, the depot with its platform. Dead towns are charred ruins.
    function rebuildTowns() {
      if (FLAT || !st) return; const b = Builder();
      const brick = hex('#8a4634'), brick2 = hex('#9a5a3e'), walls = ['#d9c7a2', '#c4a070', '#e6dcc6', '#b98f66', '#a8885e'], dark = [0.1, 0.08, 0.07];
      st.towns.forEach((t2, k) => {
        if (!shown.towns.has(k)) return; const [cx, cz] = HX(t2.hex), col = hex(st.players[t2.owner] ? st.players[t2.owner].color : '#888888'), lvl = Math.max(1, t2.level);
        const tl = st.trackLog.find(q => q[0] === t2.hex && q[3] != null && q[3] >= 0) || st.trackLog.find(q => q[3] === t2.hex);
        let sa = hash2(k, 7) * Math.PI; if (tl) { const o = tl[0] === t2.hex ? tl[3] : tl[0], [ax, az] = HX(o); sa = Math.atan2(cx - ax, cz - az); }
        const dx = Math.sin(sa), dz = Math.cos(sa), qx = Math.cos(sa), qz = -Math.sin(sa), A = [cx + qx * 0.5, cz + qz * 0.5];
        const W = (lx, lz) => [A[0] + qx * lx + dx * lz, A[1] + qz * lx + dz * lz], face = lx => (lx > 0 ? Math.atan2(-qx, -qz) : Math.atan2(qx, qz));
        const at = (lx, lz, fn) => { const [x, z] = W(lx, lz); fn(x, z, gY(x, z)); };
        if (t2.dead) { // charred frames, fallen walls, a lone chimney
          for (let i = 0; i < 7; i++) { const lz = -0.5 + i * 0.16, lx = (i % 2 ? 1 : -1) * 0.15; at(lx, lz, (x, z, y) => { b.push(M.mul(M.T(x, y, z), M.Ry(sa + hash2(i, k) * 0.6))); b.box(0, 0, 0, 0.12, 0.025, 0.14, hex('#3a3430')); for (const s2 of [-1, 1]) b.box(s2 * 0.05, 0, 0.05, 0.014, 0.05 + hash2(k, i + s2) * 0.07, 0.014, hex('#1e1a18')); b.pop(); if (i % 3 === 0) b.box(x, y, z, 0.03, 0.12, 0.03, hex('#6a5a50')); }); }
          return;
        }
        const TENT = tentModel(), tent = (x, z, y, ry) => { const m = M.mul(M.T(x, y, z), M.mul(M.Ry(ry), M.S(0.55))), r = M.Ry(ry); for (let q = 0; q < TENT.length; q += 10) { const P0 = M.ap(m, [TENT[q], TENT[q + 1], TENT[q + 2]]), N0 = M.ap(r, [TENT[q + 3], TENT[q + 4], TENT[q + 5]]); b.data.push(P0[0], P0[1], P0[2], N0[0], N0[1], N0[2], TENT[q + 6], TENT[q + 7], TENT[q + 8], TENT[q + 9]); } };
        const front = (lx, lz, i) => at(lx, lz, (x, z, y) => b.front(x, z, 0.12, 0.13 + hash2(i, k) * 0.04, 0.16, hex(walls[(i + k) % 5]), mix(hex(walls[(i + k + 2) % 5]), col, 0.3), face(lx), y));
        const house = (lx, lz, i) => at(lx, lz, (x, z, y) => b.house(x, z, 0.11, 0.08, 0.14, hex(walls[(i + k + 1) % 5]), hex(i % 2 ? '#5a4030' : '#6a4a3a'), face(lx), y));
        const brickB = (lx, lz, i) => at(lx, lz, (x, z, y) => { const h = 0.15 + hash2(i, k + 3) * 0.04, c = i % 2 ? brick : brick2; b.push(M.mul(M.T(x, y, z), M.Ry(face(lx)))); b.box(0, 0, 0, 0.15, h, 0.16, c); b.box(0, h, 0.0, 0.16, 0.018, 0.17, shade(c, 0.7)); b.mat = 2; for (const wx of [-0.04, 0, 0.04]) for (const wy of [0.04, 0.1]) b.box(wx, wy, 0.081, 0.022, 0.035, 0.004, dark); b.mat = 0; b.pop(); });
        // the street: which kind of building stands in each slot, by level
        const slots = []; for (let i = 0; i < 8; i++) for (const sd of [-1, 1]) slots.push([sd * 0.15, -0.6 + i * 0.17]);
        const nFront = [0, 0, 4, 8, 8, 10][Math.min(5, lvl)], nBrick = [0, 0, 0, 0, 4, 6][Math.min(5, lvl)], nHouse = [0, 1, 2, 4, 6, 8][Math.min(5, lvl)], nTent = [0, 5, 3, 1, 0, 0][Math.min(5, lvl)];
        slots.slice(0, nFront + nBrick).forEach(([lx, lz], i) => (i < nBrick ? brickB : front)(lx, lz, i));
        for (let i = 0; i < nHouse; i++) house((i % 2 ? 1 : -1) * 0.36, -0.55 + Math.floor(i / 2) * 0.32 + (i % 2) * 0.1, i);
        for (let i = 0; i < nTent; i++) at((i % 2 ? 1 : -1) * (0.15 + hash2(i, k) * 0.25), -0.4 + i * 0.22, (x, z, y) => tent(x, z, y, sa + i));
        // the investments
        const inv = t2.inv || {};
        if (inv.church) at(0.1, -0.95, (x, z, y) => { b.house(x, z, 0.13, 0.15, 0.22, hex('#f2eee4'), hex('#7a3a2a'), sa, y); const [tx, tz] = W(0.1, -0.86); b.box(tx, y, tz, 0.06, 0.26, 0.06, hex('#f2eee4')); b.cyl(tx, y + 0.26, tz, 0.045, 0.14, 4, hex('#5a3a2a'), 0); });
        if (inv.doctor) at(0.42, 0.55, (x, z, y) => { b.house(x, z, 0.12, 0.1, 0.14, hex('#fbfbf6'), hex('#8a8a86'), face(1), y); b.mat = 2; b.box(x, y + 0.155, z, 0.08, 0.004, 0.022, [0.75, 0.12, 0.1]); b.box(x, y + 0.155, z, 0.022, 0.004, 0.08, [0.75, 0.12, 0.1]); b.mat = 0; });
        if (inv.tower) at(-0.3, 0.72, (x, z, y) => { for (const s2 of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + s2[0] * 0.04, y, z + s2[1] * 0.04, 0.014, 0.24, 0.014, hex('#4a3a2a')); b.cyl(x, y + 0.24, z, 0.085, 0.12, 10, hex('#7a5a3a'), 0.085); b.cyl(x, y + 0.36, z, 0.09, 0.05, 10, hex('#4a3a2a'), 0); });
        if (inv.fort) at(0.74, -0.25, (x, z, y) => { b.push(M.mul(M.T(x, y, z), M.Ry(sa))); const pal = hex('#6a4a2a'); for (const sd of [-1, 1]) { b.box(0, 0, sd * 0.2, 0.42, 0.1, 0.03, pal); b.box(sd * 0.2, 0, 0, 0.03, 0.1, 0.42, pal); } for (const sd of [-1, 1]) { b.box(sd * 0.2, 0, sd * 0.2, 0.1, 0.16, 0.1, hex('#5a3e24')); b.box(sd * 0.2, 0.16, sd * 0.2, 0.12, 0.02, 0.12, hex('#3a2a1a')); } b.house(0, -0.05, 0.16, 0.07, 0.1, hex('#8a6a48'), hex('#4a3a2a'), 0); b.cyl(0.05, 0, 0.08, 0.008, 0.42, 4, hex('#ddd')); b.quad([0.05, 0.42, 0.08], [0.21, 0.39, 0.08], [0.21, 0.32, 0.08], [0.05, 0.34, 0.08], hex('#b03030')); b.pop(); });
        if (inv.paper) at(0.15, 0.78, (x, z, y) => { b.front(x, z, 0.12, 0.17, 0.16, hex('#e8e0c8'), hex('#2a2a2a'), face(0.15), y); b.mat = 2; b.box(x, y + 0.2, z, 0.1, 0.03, 0.005, [0.95, 0.92, 0.82]); b.mat = 0; });
        if (inv.depot) at(-0.33, 0, (x, z, y) => { b.house(x, z, 0.14, 0.12, 0.42, hex('#c9a24a'), hex('#6a3a2a'), sa, y); const [px2, pz2] = W(-0.42, 0); b.push(M.mul(M.T(px2, y, pz2), M.Ry(sa))); b.box(0, 0, 0, 0.06, 0.03, 0.6, hex('#8a7a66')); b.box(0, 0.13, 0, 0.09, 0.012, 0.56, hex('#5a3a2a')); for (const zz of [-0.25, 0, 0.25]) b.box(0.02, 0.03, zz, 0.01, 0.1, 0.01, hex('#4a3a2a')); b.pop(); });
        if (t2.hub) { const [rx, rz] = W(-1.05, 0.55), ry = gY(rx, rz); b.push(M.mul(M.T(rx, ry, rz), M.Ry(sa))); for (let s2 = 0; s2 < 7; s2++) { const a0 = -Math.PI / 2 + s2 / 7 * Math.PI, a1 = -Math.PI / 2 + (s2 + 1) / 7 * Math.PI, am = (a0 + a1) / 2; b.push(M.mul(M.T(Math.sin(am) * 0.38, 0, Math.cos(am) * 0.38), M.Ry(am))); b.box(0, 0, 0, 0.17, 0.16, 0.24, brick); b.box(0, 0.16, 0, 0.18, 0.02, 0.26, hex('#3a3a3a')); b.mat = 2; b.box(0, 0.01, -0.121, 0.11, 0.12, 0.004, dark); b.mat = 0; b.pop(); } b.cyl(0, 0, 0, 0.18, 0.01, 16, hex('#6a5a4a')); b.box(0, 0.01, 0, 0.03, 0.012, 0.36, hex('#4a4c52')); b.pop(); b.cyl(cx + qx * 0.5, gY(cx + qx * 0.5, cz + qz * 0.5), cz + qz * 0.5, 0.012, 0.55, 6, hex('#e8e0d0')); const fy = gY(cx + qx * 0.5, cz + qz * 0.5) + 0.55; b.quad([cx + qx * 0.5, fy, cz + qz * 0.5], [cx + qx * 0.5 + dx * 0.22, fy - 0.03, cz + qz * 0.5 + dz * 0.22], [cx + qx * 0.5 + dx * 0.22, fy - 0.13, cz + qz * 0.5 + dz * 0.22], [cx + qx * 0.5, fy - 0.12, cz + qz * 0.5], col); }
      });
      townMesh = mesh(b.data);
    }
    function rebuildSites() {
      if (FLAT || !st) return; const b = Builder();
      st.sites.forEach((s, k) => {
        if (!s.built || !shown.sites.has(k)) return; const S = MAP.sites[k], [x0, z0] = HX(S.hex), x = x0 - 0.45, z = z0 + 0.35, y = gY(x, z), col = s.owner >= 0 && st.players[s.owner] ? hex(st.players[s.owner].color) : hex('#9a9080');
        if (S.kind === 'wood') { b.house(x, z, 0.26, 0.1, 0.16, hex('#8a6a4a'), mix(hex('#5a4030'), col, 0.3), 0.3, y); for (let i = 0; i < 4; i++) { b.push(M.mul(M.T(x + 0.25, y + 0.025 + (i % 2) * 0.03, z - 0.1 + i * 0.035), M.Rz(Math.PI / 2))); b.cyl(0, -0.12, 0, 0.018, 0.24, 6, hex('#7a5a3a')); b.pop(); } }
        if (S.kind === 'coal' || S.kind === 'iron') { b.box(x, y, z, 0.05, 0.3, 0.05, hex('#4a3a2a')); b.box(x, y + 0.3, z, 0.18, 0.03, 0.04, hex('#3a3a3a')); b.cyl(x + 0.1, y + 0.28, z, 0.04, 0.01, 8, hex('#2a2a2a')); b.box(x + 0.2, y, z + 0.05, 0.2, 0.08, 0.12, mix(hex('#5a5048'), col, 0.3)); b.ball(x - 0.15, y, z + 0.1, 0.1, S.kind === 'coal' ? hex('#1e1e22') : hex('#7a4a3a'), 6, 4, 0.5); if (S.kind === 'iron') { b.box(x + 0.35, y, z - 0.1, 0.22, 0.14, 0.16, hex('#6a5a52')); b.cyl(x + 0.42, y + 0.14, z - 0.1, 0.03, 0.3, 8, hex('#4a3a32')); } }
        if (S.kind === 'game') { for (let i = 0; i < 3; i++) { b.push(M.T(x + i * 0.12, y, z)); const d = tentModel('#d8c6a0'); for (let q = 0; q < d.length; q += 10) b.data.push(d[q] * 0.5 + x + i * 0.12, d[q + 1] * 0.5 + y, d[q + 2] * 0.5 + z, d[q + 3], d[q + 4], d[q + 5], d[q + 6], d[q + 7], d[q + 8], d[q + 9]); b.pop(); } b.box(x + 0.15, y, z + 0.18, 0.3, 0.12, 0.01, hex('#6a4a2a')); }
        b.cyl(x, y + 0.36, z - 0.06, 0.006, 0.12, 4, hex('#ddd')); b.mat = 5; b.quad([x, y + 0.48, z - 0.06], [x + 0.1, y + 0.45, z - 0.06], [x + 0.1, y + 0.4, z - 0.06], [x, y + 0.42, z - 0.06], col); b.mat = 0;
      });
      siteMesh = mesh(b.data);
    }
    function rebuildAll() { rebuildTrack(); rebuildStakes(); rebuildTowns(); rebuildSites(); }
    // the nations' homelands as a soft overlay: a light wash of each nation's colour, stronger where its mood toward
    // you is bad, brighter on sacred places, and a dashed line only along the homeland's outer edge, so the land
    // under it still reads. Redrawn only when it changes.
    function pushNations() {
      const on = ui.nations !== false, moods = on ? ET.NAT.map((_, k) => (viewer != null && st.nations[k] ? st.nations[k].mood[viewer] : 0)) : [], key = on + '|' + moods.join(',');
      if (key === natKey) return; natKey = key;
      const TW = smallDev ? 512 : 1024, TH = TW / 2, sx = TW / WK, sz = TH / HK, cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d');
      if (on) {
        const poly = (g, h, sc) => { const [cx, cz] = HX(h); g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, x = (cx + Math.cos(a) * HR * sc - X0) * sx, y = (cz + Math.sin(a) * HR * sc - Z0) * sz; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
        const fill = document.createElement('canvas'); fill.width = TW; fill.height = TH; const fg = fill.getContext('2d');
        ET.NAT.forEach((nn, k) => { const m = moods[k], a = m <= -3 ? 0.34 : m >= 3 ? 0.18 : 0.22; fg.fillStyle = nn.col; for (const h of ET.NAT_HEX[k]) { fg.globalAlpha = ET.H_F[h] & 1 ? 0.55 : a; poly(fg, h, 1.03); fg.fill(); } });
        g.filter = `blur(${Math.max(1, Math.round(HR * sx * 0.35))}px)`; g.drawImage(fill, 0, 0); g.filter = 'none';
        // the homeland's outer edge, dashed
        g.lineWidth = Math.max(2, 0.22 * sx); g.setLineDash([0.7 * sx, 0.45 * sx]); g.lineCap = 'round';
        ET.NAT.forEach((nn, k) => { const own = new Set(ET.NAT_HEX[k]); g.strokeStyle = nn.col; g.globalAlpha = 0.95; g.beginPath(); for (const h of own) { const [cx, cz] = HX(h); for (const j of ET.NBR[h]) { if (own.has(j)) continue; const [jx, jz] = HX(j), mx = (cx + jx) / 2, mz = (cz + jz) / 2, dl = Math.hypot(jx - cx, jz - cz) || 1, ux = -(jz - cz) / dl * HR / 2, uz = (jx - cx) / dl * HR / 2; g.moveTo((mx - ux - X0) * sx, (mz - uz - Z0) * sz); g.lineTo((mx + ux - X0) * sx, (mz + uz - Z0) * sz); } } g.stroke(); });
        g.globalAlpha = 1; g.setLineDash([]);
      }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texNat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    }
    // the per-hex overlay texture: nation lands (when shown), my land, lit hexes for the current tool, surveys, goal hexes
    function pushHex() {
      if (FLAT || !st) return; hexData.fill(0);
      const put = (h, c, a) => { const col = h % MAP.cols, row = Math.floor(h / MAP.cols), o = (row * 128 + col) * 4; const A = hexData[o + 3] / 255, B = a; const k = B / Math.max(0.001, A + B * (1 - A)); hexData[o] = hexData[o] * (1 - k) + c[0] * 255 * k; hexData[o + 1] = hexData[o + 1] * (1 - k) + c[1] * 255 * k; hexData[o + 2] = hexData[o + 2] * (1 - k) + c[2] * 255 * k; hexData[o + 3] = Math.min(255, (A + B * (1 - A)) * 255); };
      pushNations();
      if (st.opts.n === 2 && ui.goal !== false) for (const g of ET.GOAL) put(g, [1, 0.85, 0.3], 0.45);
      if (viewer != null && st.land[viewer]) for (const L of st.land[viewer]) put(L.hex, [1, 0.82, 0.25], 0.6);
      if (ui.grade) for (const [h, c] of ui.grade) put(h, hex(c), 0.62);
      if (ui.lit) for (const h of ui.lit) put(h, hex(ui.litCol || '#fff4c0'), 0.55);
      if (ui.bad) for (const h of ui.bad) put(h, [0.9, 0.3, 0.25], 0.45);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texHex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 64, gl.RGBA, gl.UNSIGNED_BYTE, hexData);
    }

    // ---------- the beats: every event as watchable steps ----------
    const P3 = (h, l) => HP(h, l || 0);
    function focus(hexes, maxF, minF, force) { const P = hexes.filter(h => h != null && h >= 0).map(h => P3(h, 0.3)); if (P.length) showPts(P, maxF || 0.45, minF || 0.18, force); }
    // the office: orders, hiring, money and the like from one line follow each other in one ledger beat that grows
    // (one line of text per action), so a bot's paperwork reads at a glance instead of taking a beat each
    function ledger(e, text) {
      const last = queue.length ? queue[queue.length - 1] : cur;
      if (last && last.tag === 'ledger' && last.pid === e.pid && (last === cur ? curT < last.dur * 0.8 : true) && last.lines.length < 6) { last.lines.push(text); last.dur = Math.min(dur('cap') * 2.6, last.dur + dur('cap') * 0.45); if (last === cur) cap(`${name(e.pid)}: ${last.lines.join(' · ')}`); seqLog(e, 'ledger'); return; }
      const o = { tag: 'ledger', pid: e.pid, lines: [text], dur: dur('cap') * 0.85, start() { seqLog(e, 'ledger'); cap(`${name(e.pid)}: ${o.lines.join(' · ')}`); }, tick() {}, end() { cap(null); } };
      step(o);
    }
    function enqueue(e, old) {
      const mine = e.pid != null && isMine(e.pid), who = name(e.pid), P = st.players[e.pid];
      const cbeat = (text, d, extra) => step(Object.assign({ tag: e.kind, dur: dur(d || 'cap'), start() { seqLog(e, 'cap'); cap(text); }, tick() {}, end() {} }, extra || {}));
      switch (e.kind) {
        case 'turn': if (!mine) step({ tag: 'turn', dur: dur('quick') * 2, start() { seqLog(e, 'turn'); cap(`${P.lname}'s turn`); focus([P.head], 0.5, 0.2); }, tick() {}, end() {} }); else step({ tag: 'turn', dur: 0.05, start() { hooks.turn && hooks.turn(e); }, tick() {}, end() {} }); break;
        case 'card': cbeat(`${who}: ${ET.CARDS[e.k].ico} ${ET.CARDS[e.k].name}. ${e.res}`, mine ? 'quick' : 'cap', { tag: 'card', start() { seqLog(e, mine ? 'own' : 'pick'); cap(`${who}: ${ET.CARDS[e.k].ico} ${ET.CARDS[e.k].name}. ${e.res}`); if (!mine) hooks.cardBeat && hooks.cardBeat(e); } }); break;
        case 'track': {
          const idx = st.trackLog.findIndex(q => q[0] === e.hex && q[1] === e.pid);
          if (!mine) step({ tag: 'pick', dur: dur('pick'), start() { seqLog(e, 'pick'); seqHL = { hex: e.hex, from: e.from, pid: e.pid }; cap(`${who} lays track ${ET.describeHex(e.hex)}${e.parts.length ? ' (' + e.parts.join(', ') + ')' : ''}.`); focus([e.from, e.hex], 0.3, 0.085); }, tick() {}, end() {} });
          step({ tag: 'lay', dur: dur(mine ? 'own' : 'lay'), start() { seqLog(e, 'move'); if (idx >= 0) { shown.track = Math.max(shown.track, idx); trackAnim = { idx, k: 0 }; } hooks.sound && hooks.sound(e.parts.includes('tunnel') ? 'blast' : 'rail'); if (!mine) focus([e.from, e.hex], 0.3, 0.085); }, tick(k) { if (trackAnim) trackAnim.k = k; if (Math.random() < 0.6) dust(P3(e.hex, 0.05)); if (e.parts.includes('tunnel') && Math.random() < 0.3) smoke(P3(e.hex, 0.2), 1); }, end() { trackAnim = null; if (idx >= 0) shown.track = Math.max(shown.track, idx + 1); seqHL = null; rebuildTrack(); rebuildStakes(); cap(null); } });
          break;
        }
        case 'job': if (!mine) cbeat(`${who} starts work ${ET.describeHex(e.hex)}${e.parts.length ? ': ' + e.parts.join(', ') : ''}${e.fee ? ` (passage $${e.fee}k)` : ''}.`, 'pick', { tag: 'pick', start() { seqLog(e, 'pick'); seqHL = { hex: e.hex, pid: e.pid }; cap(`${who} starts work ${ET.describeHex(e.hex)}${e.parts.length ? ': ' + e.parts.join(', ') : ''}${e.fee ? ` (passage $${e.fee}k)` : ''}.`); focus([e.hex], 0.42, 0.16); }, end() { seqHL = null; } }); break;
        case 'work': step({ tag: 'work', dur: dur(mine ? 'quick' : 'cap'), start() { seqLog(e, mine ? 'own' : 'move'); seqHL = { hex: e.hex, pid: e.pid }; const left = Object.keys(e.need).filter(k => e.need[k]).map(k => k + e.need[k]).join(' '); cap(`${who}'s crews work ${ET.describeHex(e.hex)}: ${left ? 'still to do ' + left : 'done'}.`); if (!mine) focus([e.hex], 0.42, 0.16); hooks.sound && hooks.sound(e.used.X ? 'blast' : 'dig'); }, tick() { if (Math.random() < 0.5) dust(P3(e.hex, 0.05)); if (e.used.X && Math.random() < 0.3) smoke(P3(e.hex, 0.2), 1); }, end() { seqHL = null; cap(null); } }); break;
        case 'survey': {
          const last = queue.length ? queue[queue.length - 1] : cur;
          if (last && last.tag === 'survey' && last.pid === e.pid && last.hexes.length < 8 && (last !== cur || curT < last.dur * 0.75)) { last.hexes.push(e.hex); last.dur = Math.min(dur('cap') * 2, last.dur + dur('quick') * 0.7); if (last === cur && !mine) { cap(`${who}'s surveyors stake out ${last.hexes.length} hexes.`); focus(last.hexes, 0.6, 0.2); } break; }
          const o = { tag: 'survey', pid: e.pid, hexes: [e.hex], dur: dur('quick') * (mine ? 1 : 1.6), start() { seqLog(e, mine ? 'own' : 'pick'); if (!mine) { cap(`${who}'s surveyors stake out ${o.hexes.length > 1 ? o.hexes.length + ' hexes' : ET.describeHex(o.hexes[0])}.`); focus(o.hexes, 0.6, 0.2); } hooks.sound && hooks.sound('stake'); }, tick(k) { const n = Math.ceil(k * o.hexes.length); let ch = false; for (let i = 0; i < n; i++) { const key = e.pid + ':' + o.hexes[i]; if (!shown.stakes.has(key)) { shown.stakes.add(key); ch = true; } } if (ch) rebuildStakes(); }, end() { for (const h of o.hexes) shown.stakes.add(e.pid + ':' + h); rebuildStakes(); cap(null); } };
          step(o); break;
        }
        case 'town': {
          if (!mine) step({ tag: 'pick', dur: dur('pick'), start() { seqLog(e, 'pick'); seqHL = { hex: e.hex, pid: e.pid }; cap(`${who} plats a town site: ${e.name}.`); focus([e.hex], 0.4, 0.15); }, tick() {}, end() {} });
          step({ tag: 'town', dur: dur('cap'), start() { seqLog(e, 'move'); shown.towns.add(e.town); rebuildTowns(); hooks.sound && hooks.sound('build'); for (let i = 0; i < 10; i++) dust(P3(e.hex, 0.05)); }, tick() {}, end() { seqHL = null; cap(null); } });
          break;
        }
        case 'invest': { const t2 = st.towns[e.town]; cbeat(`${who} builds a ${ET.INVEST[e.kind].name} in ${t2.name}.`, mine ? 'quick' : 'cap', { start() { seqLog(e, mine ? 'own' : 'pick'); cap(`${who} builds a ${ET.INVEST[e.kind].ico} ${ET.INVEST[e.kind].name} in ${t2.name}.`); rebuildTowns(); if (!mine) focus([t2.hex], 0.45, 0.18); } }); break; }
        case 'facility': { const S = MAP.sites[e.site]; cbeat(`${who} ${e.bought ? 'buys' : 'builds'} the ${ET.FACIL[S.kind].name} at ${S.name}.`, mine ? 'quick' : 'pick', { start() { seqLog(e, mine ? 'own' : 'pick'); cap(`${who} ${e.bought ? 'buys' : 'builds'} the ${ET.FACIL[S.kind].ico} ${ET.FACIL[S.kind].name} at ${S.name}.`); shown.sites.add(e.site); rebuildSites(); if (!mine) focus([S.hex], 0.45, 0.18); } }); break; }
        case 'order': if (!mine) ledger(e, `${e.rush ? 'rushes' : 'orders'} ${ET.fmtGoods(e.goods)} ($${e.cost}k)`); break;
        case 'hire': if (!mine) ledger(e, `hires ${ET.fmtCrew(e.crew)}`); break;
        case 'fire': if (!mine) ledger(e, `lays off ${ET.fmtCrew(e.crew)}`); break;
        case 'pay': if (!mine) ledger(e, `goes to ${ET.PAY[e.level].name}`); break;
        case 'money': if (!mine) ledger(e, e.how === 'loan' ? 'borrows $10k' : e.how === 'repay' ? 'repays a loan' : e.how === 'grant' ? `sells grant land for $${e.v}k` : e.how === 'goods' ? `sells surplus stock for $${e.v}k` : e.how === 'inspect' ? 'calls the inspector' : e.how === 'lots' ? `auctions town lots for $${e.v}k` : 'raises money'); break;
        case 'share': if (!mine) ledger(e, `${e.buy ? 'buys' : 'sells'} a ${name(e.line)} share ($${e.v}k)`); break;
        case 'doctor': if (!mine) ledger(e, e.on ? `hires ${P.doctorName}` : `lets ${P.doctorName} go`); break;
        case 'cavalry': cbeat(e.on ? `${who} calls in the cavalry.` : `${who} sends the cavalry home.`, mine ? 'quick' : 'cap'); break;
        case 'treaty': case 'passage': case 'trade': case 'visit': case 'forced': {
          const nn = ET.NAT[e.nat]; const txt = e.kind === 'treaty' ? `${who} signs a treaty with the ${nn.name}.` : e.kind === 'passage' ? `${who} agrees to pay the ${nn.name} for passage.` : e.kind === 'trade' ? `${who} trades with the ${nn.name}.` : e.kind === 'visit' ? `${P.doctorName} treats the sick among the ${nn.name}.` : `${who} forces track onto ${nn.name} land!`;
          step({ tag: 'nation', dur: dur(mine ? 'quick' : 'cap'), start() { seqLog(e, mine ? 'own' : 'pick'); cap(txt); if (!mine) focus(e.hex != null ? [e.hex] : ET.NAT_HEX[e.nat].filter((h, i) => i % 12 === 0), 0.7, 0.25); if (e.kind === 'forced') hooks.sound && hooks.sound('alarm'); }, tick() {}, end() { cap(null); } });
          break;
        }
        case 'raid': step({ tag: 'raid', dur: dur('big'), start() { seqLog(e, 'raid'); cam.user = 0; focus([e.hex], 0.2, 0.06, true); cap(`${ET.NAT[e.nat].name} raid on the ${who} ${e.target === 'town' || e.target === 'fort' ? 'town' : e.target === 'train' ? 'supply line' : e.target === 'beaten' ? 'line: the cavalry turns them back' : e.target === 'camp' ? 'camp' : 'railhead stock'}.`); hooks.sound && hooks.sound('raid'); }, tick() { for (let i = 0; i < 2; i++) if (Math.random() < 0.8) fire(P3(e.hex, 0.1)); if (Math.random() < 0.4) smoke(P3(e.hex, 0.3), 2); }, end() { cap(null); } }); break;
        case 'blizzard': step({ tag: 'weather', dur: dur('big'), start() { seqLog(e, 'weather'); focus([e.hex], 0.5, 0.2); cap(`Blizzard at the ${who} railhead${e.snow ? ': snowbound' : ''}.`); hooks.sound && hooks.sound('wind'); }, tick(k) { whiteout = Math.sin(Math.PI * Math.min(1, k * 1.15)); for (let i = 0; i < 4; i++) snow(P3(e.hex, 1.5)); }, end() { whiteout = 0; if (e.snow) snowbound.add(e.pid); cap(null); } }); break;
        case 'disease': cbeat(`Typhoid in the ${who} camp.`, 'cap'); break;
        case 'missed': step({ tag: 'missed', dur: dur('big'), start() { seqLog(e, 'missed'); cap(e.interest ? `${who} can't meet its interest!` : `${who} misses payroll! Crews walk off.`); hooks.headline && hooks.headline(e.interest ? 'Interest unpaid' : 'Payroll missed', '#c0392b', P.lname); hooks.sound && hooks.sound('bad'); focus([P.head], 0.5, 0.2); }, tick() {}, end() { cap(null); } }); break;
        case 'scandal': step({ tag: 'scandal', dur: dur('big'), start() { seqLog(e, 'scandal'); hooks.headline && hooks.headline('Scandal!', '#c0392b', `A committee exposes the ${P.lname}'s contracts. Fine $${e.fine}k.`); hooks.sound && hooks.sound('bad'); }, tick() {}, end() {} }); break;
        case 'bankrupt': step({ tag: 'bankrupt', dur: dur('big') * 1.4, start() { seqLog(e, 'bankrupt'); hooks.headline && hooks.headline('Bankrupt', '#c0392b', `The ${P.lname} goes under. Its assets go to auction.`); hooks.sound && hooks.sound('bad'); focus([P.head], 0.6, 0.25, true); }, tick() {}, end() {} }); break;
        case 'townHit': case 'townDead': case 'decline': { const t2 = st.towns[e.town]; if (!t2) break; if (e.kind === 'decline' && !isMine(t2.owner)) break; cbeat(e.kind === 'townDead' ? `${t2.name} is a ghost town.` : e.kind === 'decline' ? `${t2.name} is emptying out.` : `${e.why === 'fire' ? 'Fire' : e.why === 'disease' ? 'Disease' : 'Drought'} in ${t2.name}.`, 'cap', { start() { seqLog(e, 'town'); rebuildTowns(); cap(e.kind === 'townDead' ? `${t2.name} is a ghost town.` : e.kind === 'decline' ? `The railhead has moved on: ${t2.name} is emptying out.` : `${e.why === 'fire' ? 'Fire sweeps' : e.why === 'disease' ? 'Disease in' : 'Drought dries up'} ${t2.name}.`); focus([t2.hex], 0.5, 0.2); if (e.why === 'fire') for (let i = 0; i < 12; i++) fire(P3(t2.hex, 0.1)); } }); break; }
        case 'hub': { const t2 = st.towns[e.town]; step({ tag: 'hub', dur: dur('big'), start() { seqLog(e, 'hub'); rebuildTowns(); hooks.headline && hooks.headline(`${t2.name} is a hub`, st.players[e.pid].color, `of the ${st.players[e.pid].lname}`); focus([t2.hex], 0.4, 0.16); }, tick() {}, end() {} }); break; }
        case 'hubLost': { const t2 = st.towns[e.town]; cbeat(`${t2.name} is no longer a hub.`, 'cap'); break; }
        case 'grow': break;
        case 'season': step({ tag: 'season', dur: dur('season'), start() { seqLog(e, 'season'); if (e.season !== 3) snowbound.clear(); hooks.headline && hooks.headline(`${ET.SEASONS[e.season]} ${e.year}`, e.season === 3 ? '#a8c8e8' : '#c9a24a', e.season === 3 ? 'Winter: high-country work at half pace; blizzards stop it.' : `Round ${e.round} of ${st.opts.rounds}`); hooks.sound && hooks.sound('season'); }, tick() {}, end() {} }); break;
        case 'payday': step({ tag: 'payday', dur: dur('cap'), start() { seqLog(e, 'payday'); hooks.payday && hooks.payday(e); hooks.sound && hooks.sound('coins'); }, tick() {}, end() {} }); break;
        case 'defect': cbeat(`Crews leave the ${name(e.from)} for the ${name(e.to)} camp.`, 'cap'); break;
        case 'desert': cbeat(`${who}'s men desert.`, 'cap'); break;
        case 'treatyBroken': cbeat(`${who} breaks its treaty with the ${ET.NAT[e.nat].name}.`, 'cap'); break;
        case 'natShrink': cbeat(`The ${ET.NAT[e.nat].name} lose hunting grounds as the herds scatter.`, 'cap'); break;
        case 'auction': cbeat('Auction: sealed bids on the bankrupt line\'s assets.', 'cap'); break;
        case 'auctionDone': cbeat('The auction closes.', 'cap', { start() { seqLog(e, 'auction'); cap('The auction closes.'); rebuildTowns(); rebuildSites(); hooks.auctionDone && hooks.auctionDone(e); } }); break;
        case 'over': { // the ceremony: the camera comes down low and circles the last spike, a crowd, flags and fireworks
          let y0 = 0; const big = e.at != null && (e.why === 'spike' || e.why === 'pacific' || e.why === 'derelict');
          step({ tag: 'over', dur: dur('spike'), start() { seqLog(e, 'over'); cam.user = 0; if (e.at != null) { spikeAt = e.at; if (big) { const [x, z] = HX(e.at); cam.home = false; y0 = cam.ty.yaw; Object.assign(cam.ty, { tx: x, tz: z, pitch: 0.48, dist: clamp(cam.fitDist * 0.032, cam.minD, cam.maxD) }); } else focus([e.at], 0.3, 0.12, true); }
              if (big) { const L = (e.lines || []).map(i => st.players[i]).filter(Boolean), dt2 = `${ET.SEASONS[ET.season(st)]} ${ET.year(st)}`; hooks.headline && hooks.headline(e.why === 'spike' ? 'The Golden Spike' : e.why === 'pacific' ? 'To the Pacific!' : 'The road is through', '#f2c94c', e.why === 'spike' && L.length > 1 ? `The ${L[0].lname} meets the ${L[1].lname}. ${dt2}` : L.length ? `The ${L[0].lname} · ${dt2}` : dt2); }
              hooks.sound && hooks.sound(big ? 'spike' : 'season'); },
            tick(k) { if (spikeAt == null) return; if (big) { cam.ty.yaw = y0 + k * 1.1; if (Math.random() < 0.6) spark(P3(spikeAt, 0.3 + k * 0.4)); if (Math.random() < 0.16) { const [fx, fz] = HX(spikeAt); firework([fx + (Math.random() - 0.5) * 2.4, gY(fx, fz) + 1.4 + Math.random() * 1.2, fz + (Math.random() - 0.5) * 1.6]); } } else if (Math.random() < 0.5) spark(P3(spikeAt, 0.4 + k)); },
            end() { hooks.over && hooks.over(); } }); break; }
        case 'find': if (mine) cbeat(`Your surveyors find ${MAP.sites[e.site].kind === 'coal' ? 'coal' : 'iron'} at ${MAP.sites[e.site].name}!`, 'cap', { start() { seqLog(e, 'find'); cap(`Your surveyors find ${MAP.sites[e.site].kind === 'coal' ? 'a coal seam' : 'iron ore'}: ${MAP.sites[e.site].name}. Only you know.`); focus([MAP.sites[e.site].hex], 0.5, 0.2); } }); break;
        case 'contract': { const C = ET.CONTRACTS[e.k]; cbeat(`${who} signs ${C.name}: $${C.pay}k a round.`, mine ? 'quick' : 'cap', { start() { seqLog(e, mine ? 'own' : 'pick'); cap(`${who} signs ${ET.CONTRACT_KIND[C.kind].ico} ${C.name}: $${C.pay}k a round.`); if (!mine) focus([C.hex], 0.4, 0.15); hooks.sound && hooks.sound('coins'); } }); break; }
        case 'gold': step({ tag: 'gold', dur: dur('big'), start() { seqLog(e, 'gold'); focus([e.hex], 0.3, 0.1); hooks.headline && hooks.headline('Gold!', '#f2c94c', `${name(e.pid)} reaches a strike: a boomtown springs up`); hooks.sound && hooks.sound('coins'); }, tick() { if (Math.random() < 0.3) spark(P3(e.hex, 0.3)); }, end() {} }); break;
        case 'scout': if (mine) cbeat(`Your scouts map ${e.area.length} hexes${e.got ? ` and find ${e.got} thing${e.got === 1 ? '' : 's'} the maps did not show` : ''}.`, 'quick', { start() { seqLog(e, 'own'); cap(`Your scouts map ${e.area.length} hexes${e.got ? ` and find ${e.got} thing${e.got === 1 ? '' : 's'} the maps did not show` : ': nothing new'}.`); focus(e.area, 0.5, 0.2); } }); break;
        case 'flood': cbeat(`Spring flood: a ${who} bridge washes out ($${e.cost}k).`, 'cap', { start() { seqLog(e, 'flood'); cap(`Spring flood: a ${who} bridge washes out. Repairs $${e.cost}k.`); focus([e.hex], 0.4, 0.15); } }); break;
        case 'landEvent': cbeat(e.ev === 'fire' ? `Prairie fire at the ${who} railhead.` : e.ev === 'dust' ? `A dust storm fouls the ${who} water.` : `A rockslide buries the ${who} grade.`, 'cap'); break;
        default: break;
      }
    }
    let spikeAt = null;
    let whiteout = 0; const snowbound = new Set();
    function part(P, V, life, kind, size, col) { if (parts.length > 420) return; parts.push({ P: P.slice(), V, life: 0, max: life, kind, size, col }); }
    function firework(P) { const cols = [[1, 0.85, 0.3], [1, 0.35, 0.3], [0.95, 0.95, 1], [0.5, 0.7, 1]], c = cols[Math.floor(Math.random() * 4)]; for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, v = 0.8 + Math.random() * 0.5, r2 = Math.sqrt(1 - u * u); part(P, [Math.cos(a) * r2 * v, u * v + 0.2, Math.sin(a) * r2 * v], 1.4, 'spark', 0.06, c); } }
    function dust(P) { part([P[0] + (Math.random() - 0.5) * 0.4, P[1] + 0.02, P[2] + (Math.random() - 0.5) * 0.4], [(Math.random() - 0.5) * 0.2, 0.15 + Math.random() * 0.15, (Math.random() - 0.5) * 0.2], 1.0, 'dust', 0.05 + Math.random() * 0.05); }
    function smoke(P, n) { for (let i = 0; i < n; i++) part([P[0] + (Math.random() - 0.5) * 0.1, P[1], P[2] + (Math.random() - 0.5) * 0.1], [0.1 + (Math.random() - 0.5) * 0.1, 0.3 + Math.random() * 0.2, (Math.random() - 0.5) * 0.1], 2.4, 'smoke', 0.06 + Math.random() * 0.05); }
    function fire(P) { part([P[0] + (Math.random() - 0.5) * 0.5, P[1], P[2] + (Math.random() - 0.5) * 0.5], [(Math.random() - 0.5) * 0.1, 0.4 + Math.random() * 0.3, (Math.random() - 0.5) * 0.1], 1.2, 'fire', 0.09 + Math.random() * 0.09); if (Math.random() < 0.4) smoke(P, 1); }
    function snow(P) { part([P[0] + (Math.random() - 0.5) * 3, P[1] + Math.random(), P[2] + (Math.random() - 0.5) * 3], [0.3 + Math.random() * 0.2, -0.5, 0.1], 2.2, 'snow', 0.025); }
    function spark(P) { const a = Math.random() * TAU, v = 0.4 + Math.random() * 0.8; part(P.slice(), [Math.cos(a) * v, 0.6 + Math.random() * 0.8, Math.sin(a) * v], 1.0, 'spark', 0.035); }

    // ambient supply trains running each line between its terminal and the railhead
    const trains = [];
    function linePath(pid) { // the main line from the terminal to the head, as hex ids
      const out = []; let h = st.players[pid].head; const byHex = {}; for (const [hh, p, , from] of st.trackLog) if (p === pid) byHex[hh] = from;
      for (let k = 0; k < 200 && h != null && h >= 0; k++) { out.push(h); const f = byHex[h]; if (f == null || f < 0) break; h = f; } return out.reverse();
    }

    // ---------- frame ----------
    let lastErr = null;
    function frame(now) {
      const raw = Math.max(0, Math.min(0.05, (now - last) / 1000)), paused = hooks.paused && hooks.paused(), dt = frozen || paused ? 0 : raw; last = Math.max(last, now); t += dt;
      try {
        for (let g = 0, first = true; g < 400; g++, first = false) {
          if (!cur && queue.length && !paused) { cur = queue.shift(); curT = 0; started.push({ tag: cur.tag, dur: cur.dur, at: performance.now() }); cur.start(); }
          if (cur) { if (skipAll && !frozen && !paused) curT = cur.dur; else if (first) curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length) { skipAll = false; seqHL = null; syncShown(); rebuildAll(); pushHex(); hooks.seq && hooks.seq({ busy: false }); hooks.idle && hooks.idle(); } } }
          if (!skipAll || frozen || paused || (!cur && !queue.length)) break;
        }
        if (cam.user > 0) cam.user -= raw;
        for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.P[0] += q.V[0] * dt; q.P[1] += q.V[1] * dt; q.P[2] += q.V[2] * dt; if (q.kind === 'spark') q.V[1] -= 2.5 * dt; else if (q.kind !== 'snow') { q.V[0] *= 0.98; q.V[2] *= 0.98; } if (q.life > q.max) parts.splice(i, 1); }
        updateCam(raw);
        if (FLAT) drawFlat(); else render3D();
        render2D();
      } catch (err) { if (!lastErr) { lastErr = err; console.error(err); } }
      root.requestAnimationFrame(frame);
    }
    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, st && ET.season(st) === 3 ? [0.8, 0.82, 0.87] : [0.78, 0.74, 0.70]); gl.uniform1f(U.uFogN, cam.dist * 1.1); gl.uniform1f(U.uFogF, cam.dist * 3.4);
      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uHex, 1); gl.uniform1i(U.uNat, 2); gl.uniform1f(U.uGrid, clamp(1.35 - cam.dist / (cam.fitDist * 0.3), 0, 1)); gl.uniform1f(U.uHS, clamp(0.3 + cam.dist / (cam.fitDist * 0.45), 0.3, 1));
      const sea = st ? ET.season(st) : 1; gl.uniform1f(U.uSnow, [2.2, 2.6, 2.35, 1.6][sea]);
      gl.uniform4fv(U.uMap, [X0, Z0, WK, HK]); gl.uniform4fv(U.uHexG, [MAP.r, MAP.hw, MAP.oy, 0]); gl.uniform1f(U.uSel, ui.sel != null ? ui.sel : -9);
    }
    const LIGHT = norm([-0.55, 0.62, 0.42]);
    function bindMesh(P, b) { const A = P.A; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 40, 24); gl.vertexAttribPointer(A.aT, 1, gl.FLOAT, false, 40, 36); }
    function draw(m, mm, tint, unlit, count, first) { if (!m || !m.n) return; bindMesh(PO, m.buf); gl.uniformMatrix4fv(PO.U.uM, false, mm || ID); gl.uniform4fv(PO.U.uTint, tint || WHITE); gl.uniform1f(PO.U.uUnlit, unlit || 0); gl.drawArrays(gl.TRIANGLES, first || 0, count || m.n); }
    // which chunks are in view (bounding boxes against the view), and how far
    function chunkVisible(bb) {
      let inside = 0; const cs = [[bb[0], bb[1], bb[2]], [bb[3], bb[1], bb[2]], [bb[0], bb[1], bb[5]], [bb[3], bb[1], bb[5]], [bb[0], bb[4], bb[2]], [bb[3], bb[4], bb[2]], [bb[0], bb[4], bb[5]], [bb[3], bb[4], bb[5]]];
      let l = 0, r = 0, u = 0, d = 0, n = 0; for (const c of cs) { const v = M.ap4(VP, c); if (v[3] <= 0) { n++; continue; } const x = v[0] / v[3], y = v[1] / v[3]; if (x < -1.1) l++; if (x > 1.1) r++; if (y < -1.1) d++; if (y > 1.1) u++; inside++; }
      return !(l === 8 || r === 8 || u === 8 || d === 8 || n === 8);
    }
    let drawnChunks = 0;
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      gl.useProgram(PO.p); for (const a in PO.A) if (PO.A[a] >= 0) gl.enableVertexAttribArray(PO.A[a]);
      frameUniforms(PO);
      draw(scene.table);
      // terrain chunks, LOD by distance to the eye
      bindMesh(PO, chunks[0].vb); gl.uniformMatrix4fv(PO.U.uM, false, ID); gl.uniform4fv(PO.U.uTint, WHITE); gl.uniform1f(PO.U.uUnlit, 0);
      drawnChunks = 0; const visible = [];
      for (const c of chunks) {
        if (!chunkVisible(c.bb)) continue; visible.push(c); drawnChunks++;
        const cx = (c.bb[0] + c.bb[3]) / 2, cz = (c.bb[2] + c.bb[5]) / 2, d = Math.hypot(cx - eye[0], (c.bb[1] + c.bb[4]) / 2 - eye[1], cz - eye[2]);
        const lod = d < 45 ? 0 : d < (smallDev ? 80 : 110) ? 1 : 2; c.lod = lod; c.d = d;
        bindMesh(PO, c.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ib[lod]); gl.drawElements(gl.TRIANGLES, c.n[lod], gl.UNSIGNED_SHORT, 0);
      }
      draw(scene.cities); draw(scene.nations); draw(siteMesh); draw(townMesh);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      if (trackMesh) { if (trackAnim && trackPieces[trackAnim.idx]) { /* the newest piece is drawn growing below */ } draw(trackMesh); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      if (trackAnim && st) { const [h, pid, kind, from] = st.trackLog[trackAnim.idx] || []; if (from != null && from >= 0) { const b = Builder(); trackGeom(b, from, h, pid, kind, Math.max(0.08, easeOut(trackAnim.k))); const m = mesh(b.data); draw(m); if (m) gl.deleteBuffer(m.buf); } }
      draw(stakeMesh);
      // trees (instanced), near chunks only on phones, thinner far away
      if (IX && PT) {
        gl.useProgram(PT.p); frameUniforms(PT); gl.uniform4fv(PT.U.uTint, WHITE); gl.uniform1f(PT.U.uUnlit, 0);
        for (let k = 0; k < TREE_KINDS; k++) {
          const m = models['tree' + k]; if (!m) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); for (const [a, s2, o] of [['aP', 3, 0], ['aN', 3, 12], ['aC', 3, 24], ['aT', 1, 36]]) { gl.enableVertexAttribArray(PT.A[a]); gl.vertexAttribPointer(PT.A[a], s2, gl.FLOAT, false, 40, o); IX.vertexAttribDivisorANGLE(PT.A[a], 0); }
          for (const c of visible) {
            const tr = c.trees && c.trees[k]; if (!tr || c.lod === 2) continue;
            gl.bindBuffer(gl.ARRAY_BUFFER, tr.b); gl.enableVertexAttribArray(PT.A.iP); gl.vertexAttribPointer(PT.A.iP, 4, gl.FLOAT, false, 28, 0); IX.vertexAttribDivisorANGLE(PT.A.iP, 1);
            gl.enableVertexAttribArray(PT.A.iC); gl.vertexAttribPointer(PT.A.iC, 3, gl.FLOAT, false, 28, 16); IX.vertexAttribDivisorANGLE(PT.A.iC, 1);
            const n = c.lod === 1 ? Math.ceil(tr.n * (smallDev ? 0.35 : 0.6)) : tr.n;
            IX.drawArraysInstancedANGLE(gl.TRIANGLES, 0, m.n, n);
          }
          IX.vertexAttribDivisorANGLE(PT.A.iP, 0); IX.vertexAttribDivisorANGLE(PT.A.iC, 0); gl.disableVertexAttribArray(PT.A.iP); gl.disableVertexAttribArray(PT.A.iC);
        }
        gl.useProgram(PO.p); for (const a in PO.A) if (PO.A[a] >= 0) gl.enableVertexAttribArray(PO.A[a]);
      }
      if (!st) { drawWater(); return; }
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), PK = pieceScale();
      // the railheads: the work train with its boarding car, the line's own camp, and ahead of the rails the graded bed,
      // the gangs at work and the freight wagons
      for (const p of st.players) {
        if (p.out) continue; const head = p.head, [hx, hz] = HX(head), y = gY(hx, hz);
        const lp = trainCache[p.id] || (trainCache[p.id] = linePath(p.id)); const prev = lp.length > 1 ? lp[lp.length - 2] : null;
        const [px, pz] = prev != null ? HX(prev) : [hx - 1, hz]; const ang = Math.atan2(hx - px, hz - pz);
        const S2 = PK * 0.55, back = 0.35, bx = hx - Math.sin(ang) * back, bz = hz - Math.cos(ang) * back;
        draw(model('loco' + p.color, () => locoModel(p.color)), M.mul(M.T(bx, gY(bx, bz) + 0.05, bz), M.mul(M.Ry(ang), M.S(S2))));
        for (let c = 1; c <= 3; c++) { const d2 = c === 3 ? 3.05 : c, cx = bx - Math.sin(ang) * d2 * S2, cz = bz - Math.cos(ang) * d2 * S2; const m2 = c === 3 ? model('bunk' + p.color, () => bunkModel(p.color)) : model('car' + c, () => carModel('#7a4a2a', c === 1 ? 'rails' : 'ties')); draw(m2, M.mul(M.T(cx, gY(cx, cz) + 0.05, cz), M.mul(M.Ry(ang), M.S(S2)))); }
        const CS = Math.max(PK * 0.6, 0.62), sideX = hx + Math.cos(ang) * 0.25 - Math.sin(ang) * 0.5, sideZ = hz - Math.sin(ang) * 0.25 - Math.cos(ang) * 0.5;
        draw(model('camp' + p.line, () => campModel(p.line, p.color)), M.mul(M.T(sideX, gY(sideX, sideZ) - 0.005, sideZ), M.mul(M.Ry(ang), M.S(CS))));
        if (p.job) {
          const [jx, jz] = HX(p.job.hex), jdx = jx - hx, jdz = jz - hz, jl = Math.hypot(jdx, jdz) || 1, ux = jdx / jl, uz = jdz / jl, ja = Math.atan2(jdx, jdz);
          const need = p.job.need, left = (need.G || 0) + (need.B || 0) + (need.X || 0), done = need.G ? 0.35 : 0.85; // graded bed: further along once the grading is done
          draw(model('grade', () => { const b = Builder(); b.mat = 5; b.quad([-0.11, 0.03, 0], [0.11, 0.03, 0], [0.11, 0.03, 1], [-0.11, 0.03, 1], hex('#8a7356')); return b.data; }), M.mul(M.T(hx, Math.max(y, gY(jx, jz)) - 0.005, hz), M.mul(M.Ry(ja), M.S(1, 1, jl * done))));
          const fig = model('gang' + p.color, () => gangModel(p.color)), nF = 7;
          for (let i = 0; i < nF; i++) { const along = 0.25 + (i / nF) * jl * done, side = (i % 2 ? 1 : -1) * (0.16 + 0.05 * Math.sin(i * 2.1)), fx = hx + ux * along - uz * side, fz = hz + uz * along + ux * side, bob = Math.abs(Math.sin(t * 6 + i * 1.7)) * 0.02; draw(fig, M.mul(M.T(fx, gY(fx, fz) + bob, fz), M.mul(M.Ry(ja + (i % 2 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(t * 3 + i) * 0.3), M.S(PK * 0.75)))); }
          for (let w2 = 0; w2 < 2; w2++) { const along = jl * done * (0.35 + w2 * 0.35), side = 0.42 + w2 * 0.06, wx = hx + ux * along + uz * side, wz = hz + uz * along - ux * side; draw(model('wagon', wagonModel), M.mul(M.T(wx, gY(wx, wz), wz), M.mul(M.Ry(ja + 0.15), M.S(PK * 0.75)))); }
          if (left && need.X && !reduced && Math.random() < 0.03) smoke([jx, gY(jx, jz) + 0.1, jz], 3);
        }
        if (p.cavalry) { const ox = hx - Math.cos(ang) * 0.7 - Math.sin(ang) * 0.2, oz = hz + Math.sin(ang) * 0.7 - Math.cos(ang) * 0.2; draw(model('cav', cavModel), M.mul(M.T(ox, gY(ox, oz), oz), M.mul(M.Ry(ang), M.S(CS)))); }
        if (snowbound.has(p.id) && ET.season(st) === 3) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, r = 0.3 + (i % 2) * 0.15, sx2 = bx + Math.cos(a) * r, sz2 = bz + Math.sin(a) * r; draw(model('puff', puffModel), M.mul(M.T(sx2, gY(sx2, sz2), sz2), M.S(0.22 * CS, 0.07 * CS, 0.18 * CS)), [0.95, 0.97, 1, 1], 0); }
        if (!reduced && Math.random() < 0.08) smoke([bx, y + PK * 0.45, bz], 1);
      }
      // supply trains running each line
      for (const p of st.players) {
        if (p.out) continue; const lp = trainCache[p.id] || (trainCache[p.id] = linePath(p.id)); if (lp.length < 4) continue;
        const L = lp.length - 1, sp = 1.6 / Math.max(4, L), u = (t * sp + p.id * 0.31) % 2, k = u < 1 ? u : 2 - u, f = k * (L - 1.2), i0 = Math.floor(f), fr = f - i0;
        const A = HX(lp[i0]), B = HX(lp[Math.min(L, i0 + 1)]), x = A[0] + (B[0] - A[0]) * fr, z = A[1] + (B[1] - A[1]) * fr, ang = Math.atan2(B[0] - A[0], B[1] - A[1]) + (u < 1 ? 0 : Math.PI);
        draw(model('loco' + p.color, () => locoModel(p.color)), M.mul(M.T(x, gY(x, z) + 0.05, z), M.mul(M.Ry(ang), M.S(PK * 0.4))));
        if (!reduced && Math.random() < 0.06) smoke([x, gY(x, z) + PK * 0.3, z], 1);
      }
      // highlights
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const hl = (h, col, a, w) => { const [x, z] = HX(h); draw(model('hexring' + (w || ''), () => hexRingModel(w)), M.mul(M.T(x, gY(x, z) + 0.06, z), M.S(1)), col.concat(a), 1); };
      if (seqHL && seqHL.hex != null) { const col = st.players[seqHL.pid] ? hex(st.players[seqHL.pid].color) : [1, 0.9, 0.5]; hl(seqHL.hex, [1, 0.95, 0.7], 0.6 + 0.4 * pulse, 0.18); hl(seqHL.hex, col, 0.9, 0.08); if (seqHL.from != null && seqHL.from >= 0) hl(seqHL.from, col, 0.5); }
      if (ui.sel != null && ui.sel >= 0) hl(ui.sel, [1, 0.92, 0.5], 0.75 + 0.25 * pulse, 0.14);
      if (ui.job != null) hl(ui.job, [1, 0.7, 0.3], 0.7, 0.1);
      // the golden spike
      if (st.phase === 'over' && spikeAt != null) { const [x, z] = HX(spikeAt), y = gY(x, z); draw(model('spike', spikeModel), M.mul(M.T(x, y + 0.02, z), M.mul(M.Ry(t), M.S(1.8 + 0.15 * pulse)))); draw(model('ring', () => ringModel(0.3, 0.42, 40)), M.mul(M.T(x, y + 0.05, z), M.S(1 + 0.25 * pulse)), [1, 0.86, 0.35, 0.55 - 0.3 * pulse], 1);
        gl.depthMask(true); gl.disable(gl.BLEND); draw(model('crowd', crowdModel), M.mul(M.T(x, y, z), M.mul(M.Ry(0.3), M.S(1.5)))); gl.enable(gl.BLEND); gl.depthMask(false); }
      gl.depthMask(true); gl.disable(gl.BLEND);
      drawWater();
      // particles
      gl.enable(gl.BLEND); gl.depthMask(false);
      for (const q of parts) { const a = 1 - q.life / q.max, col = q.col ? q.col.concat(a) : q.kind === 'smoke' ? [0.75, 0.72, 0.7, 0.35 * a] : q.kind === 'spark' ? [1, 0.85, 0.3, a] : q.kind === 'fire' ? [1, 0.45 + 0.3 * a, 0.1, 0.8 * a] : q.kind === 'snow' ? [1, 1, 1, 0.85 * a] : [0.7, 0.6, 0.45, 0.45 * a]; const sz = q.size * (q.kind === 'smoke' ? 1 + q.life * 1.3 : 1) * (q.kind === 'snow' || q.kind === 'spark' ? 1 : PK); draw(model('puff', puffModel), M.mul(M.T(q.P[0], q.P[1], q.P[2]), M.S(sz)), col, 1); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function drawWater() { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1); draw(scene.water); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); }
    const trainCache = {};
    // pieces read at every zoom
    function pieceScale() { const p = project([cam.tx, 0.6, cam.tz]); if (!p) return 1; return clamp((vw < 600 ? 30 : 38) / p[2], 0.45, 2.6); }

    // ---------- the flat fallback (no WebGL): the painted map from above ----------
    let flatImg = null;
    function drawFlat() {
      cam.ty.pitch = cam.pitch = Math.PI / 2 - 0.001; if (!flatImg) flatImg = paintTexture(1024, 512, true);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#3a2a1c'; ctx.fillRect(0, 0, vw, vh);
      const a = project([X0, 0, Z0]), b = project([X1, 0, Z1]); if (a && b) ctx.drawImage(flatImg, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      if (!st) return;
      for (const [h, pid, , from] of st.trackLog.slice(0, shown.track)) { if (from == null || from < 0) continue; const A = project(P3(from)), B = project(P3(h)); if (!A || !B) continue; ctx.strokeStyle = st.players[pid].color; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]); }
      if (ui.lit) for (const h of ui.lit) { const p = project(P3(h)); if (p) { ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(4, p[2] * HR * 0.8), 0, TAU); ctx.stroke(); } }
    }

    // ---------- the 2D layer: names, badges, the compass ----------
    const hits = [], flakes = [];
    const mix3 = (a, b2, k) => { const A = hex(a), B = hex(b2), c = mix(A, B, k); return `rgb(${c.map(v => Math.round(v * 255)).join(',')})`; };
    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function render2D() {
      if (!FLAT) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); } else ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hits.length = 0;
      const small = vw < 560, zoomK = 2 * Math.tan(fovy / 2) * cam.dist / vh, near = zoomK < 0.045, mid = zoomK < 0.11;
      const plates = [], placed = (hooks.blocked ? hooks.blocked() : []).map(r => ({ x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1 }));
      const far = !mid, dots = [];
      const plate = o => { ctx.font = o.font; if (o.ls) ctx.letterSpacing = o.ls * 10 + 'px'; o.tw = Math.ceil(ctx.measureText(o.text).width); if (o.ls) ctx.letterSpacing = '0px'; o.cw = 0; if (o.chip) { ctx.font = `800 ${o.chipSz}px ${FONT}`; o.cw = Math.ceil(ctx.measureText(o.chip.text).width) + 10; } o.w = o.tw + (o.bare ? 6 : 14) + (o.cw ? o.cw + 4 : 0); o.h = o.hh || 18; plates.push(o); };
      // map names: ranges, regions, waters, rivers (only when there is room)
      for (const L of MAP.labels) {
        if (L.k === 'river' && !mid) continue; if (L.k === 'region' && near) continue; if (far && (L.k === 'region' || L.k === 'water') && (small || vw < 1100)) continue;
        const x = L.xy[0] / 10 + X0, z = L.xy[1] / 10 + Z0, p = project([x, gY(x, z) + 0.2, z]); if (!p) continue;
        const sz = L.k === 'range' ? clamp(13 / Math.sqrt(zoomK * 9), 10, 17) : clamp(12 / Math.sqrt(zoomK * 9), 9, 15);
        plate({ pri: L.k === 'range' ? 1.2 : 1, ax: p[0], ay: p[1], text: L.k === 'range' || L.k === 'region' ? L.n.toUpperCase() : L.n, font: `${L.k === 'river' || L.k === 'water' ? 'italic 600' : '700'} ${Math.round(sz)}px ${L.k === 'range' ? DISP : FONT}`, bare: true, col: L.k === 'water' || L.k === 'river' ? '#d8eef8' : L.k === 'range' ? '#fff3dc' : '#f6ecd2', sh: 'rgba(30,20,10,.85)', hh: sz + 2, center: true, ls: L.k === 'range' || L.k === 'region' ? 0.12 : 0 });
      }
      if (st) {
        // nations
        // nations: lettered on their land like a map, with a chip for their mood toward you (red is trouble)
        ET.NAT.forEach((nn, k) => { if (ui.nations === false) return; const cx = nn.c[0] / 10 + X0, cz = nn.c[1] / 10 + Z0, p = project([cx, gY(cx, cz) + 0.4, cz]); if (!p) return; const N = st.nations[k], m = viewer != null ? N.mood[viewer] : 0, fs = far ? (small ? 10.5 : 11.5) : (small ? 11.5 : 13); plate({ pri: 2, ax: p[0], ay: p[1], text: nn.name.toUpperCase(), font: `italic 800 ${fs}px ${FONT}`, bare: true, ls: 0.1, col: mix3(nn.col, '#ffffff', 0.62), sh: 'rgba(24,14,8,.9)', hh: fs + 4, center: true, chip: viewer != null ? { text: m > 0 ? '+' + m : String(m).replace('-', '\u2212'), fill: m <= -3 ? '#a8382c' : m < 0 ? '#9a6a2a' : m >= 3 ? '#4a7a2a' : '#5a5046' } : null, chipSz: fs - 0.5, alt: true, hit: { kind: 'nation', id: k } }); });
        // cities and towns
        MAP.cities.forEach((c, k) => { const p = project(P3(c.hex, 0.45)); if (!p) return; if (far && !c.start && c.traffic < 3) { dots.push({ x: p[0], y: p[1], col: '#f3e6c8', r: 3, hit: { kind: 'city', id: k, hex: c.hex } }); return; } plate({ pri: c.start ? 3 : 2.5, ax: p[0], ay: p[1], text: c.name, font: `700 ${small || !mid ? 10.5 : 13}px ${DISP}`, hh: small || !mid ? 16 : 18, fill: 'rgba(243,230,200,.92)', stroke: '#5a4030', col: '#2b1d12', hit: { kind: 'city', id: k, hex: c.hex } }); });
        // towns: from far out only hubs and your own towns get a name (the rest are dots in their line's colour)
        st.towns.forEach((t2, k) => { if (!shown.towns.has(k)) return; const p = project(P3(t2.hex, 0.4)); if (!p) return; const o = st.players[t2.owner]; if (far) dots.push({ x: p[0], y: p[1], col: t2.dead ? '#6a605a' : o ? o.color : '#888', r: t2.hub ? 5 : 3.5, ring: true, hit: { kind: 'town', id: k, hex: t2.hex } }); if (far && !t2.hub && !(isMine(t2.owner) && !t2.dead && t2.level >= 2)) return; plate({ pri: t2.hub ? 3.5 : 2.8, ax: p[0] + 6, ay: p[1], alt: true, text: (t2.dead ? '✝ ' : t2.hub ? '★ ' : '') + t2.name + (t2.dead || far ? '' : ' ' + '▪'.repeat(t2.level)), font: `700 ${small ? 11 : 12.5}px ${FONT}`, fill: t2.dead ? 'rgba(60,50,46,.85)' : 'rgba(250,244,230,.94)', stroke: o ? o.color : '#888', col: t2.dead ? '#cfc4b8' : '#2b1d12', hit: { kind: 'town', id: k, hex: t2.hex } }); });
        // passes (named) when near
        if (mid) for (const [h, n] of MAP.passes) { const p = project(P3(h, 0.3)); if (!p) continue; plate({ pri: 1.6, ax: p[0], ay: p[1], text: '⛰ ' + n, font: `600 ${small ? 10.5 : 12}px ${FONT}`, fill: 'rgba(40,34,30,.75)', stroke: '#c9b89a', col: '#f3e6c8', hit: { kind: 'hex', hex: h } }); }
        // railhead badges
        for (const p0 of st.players) { if (p0.out) continue; const q = project(P3(p0.head, 0.9)); if (!q) continue; plate({ pri: 5 + (isMine(p0.id) ? 1 : 0), ax: q[0], ay: q[1], text: `${p0.short}  ${p0.trackN}`, font: `800 ${small ? 11.5 : 13}px ${FONT}`, fill: p0.color, stroke: '#1a120a', col: '#fff', hit: { kind: 'line', id: p0.id, hex: p0.head } }); }
        // the selected or highlighted hex: what it is
        if (seqHL && seqHL.hex != null) { const q = project(P3(seqHL.hex, 0.6)); if (q) plate({ pri: 7, ax: q[0], ay: q[1] - 8, text: ET.TERRAIN_NAME[ET.tkey(seqHL.hex)] + (ET.PASS[seqHL.hex] ? ': ' + ET.PASS[seqHL.hex] : ''), font: `800 ${small ? 11.5 : 13}px ${FONT}`, fill: 'rgba(20,14,8,.88)', stroke: '#f2c94c', col: '#fff3c8' }); }
      }
      // from far out the track is a coloured line on the map, so every line's progress reads at a glance
      if (st && !near) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let pass = 0; pass < 2; pass++) for (let k = 0; k < shown.track; k++) {
          const [h, pid, , from] = st.trackLog[k]; if (from == null || from < 0) continue; const A = project(P3(from, 0.05)), B = project(P3(h, 0.05)); if (!A || !B) continue;
          ctx.strokeStyle = pass ? st.players[pid].color : 'rgba(20,12,6,.75)'; ctx.lineWidth = pass ? (mid ? 2.6 : 3.2) : (mid ? 5 : 5.8); ctx.globalAlpha = st.players[pid].out ? 0.45 : 1;
          ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // route choices: a coloured dashed line for each, its letter at the far end (tap it to look at that route)
      if (st && ui.routes) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const r of ui.routes) {
          const pts = [r.from].concat(r.hexes).filter(h => h != null && h >= 0).map(h => project(P3(h, 0.12))); if (pts.some(q => !q) || pts.length < 2) continue;
          for (let pass = 0; pass < 2; pass++) { ctx.setLineDash(pass ? (r.chosen ? [] : [9, 6]) : []); ctx.strokeStyle = pass ? r.col : 'rgba(18,10,4,.8)'; ctx.globalAlpha = r.dim ? 0.45 : 1; ctx.lineWidth = pass ? (r.chosen ? 4.5 : 3.2) : (r.chosen ? 8 : 6); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke(); }
          ctx.setLineDash([]); ctx.globalAlpha = 1;
          const e = pts[pts.length - 1]; plate({ pri: 4.6, ax: e[0], ay: e[1] - 4, text: r.label, font: `800 ${small ? 12 : 13.5}px ${FONT}`, fill: r.col, stroke: '#1a120a', col: '#140c06', hh: small ? 20 : 22, alt: true, hit: { kind: 'route', id: r.id, hex: r.hexes[r.hexes.length - 1] } });
        }
      }
      // what the land holds, near the railhead: features everyone knows and what your scouts found
      if (st && ui.feats && !far) for (const f of ui.feats) { const q = project(P3(f.h, 0.35)); if (!q) continue; plate({ pri: f.hidden ? 2.2 : 1.3, ax: q[0], ay: q[1], text: f.ico, font: `${small ? 13 : 15}px ${FONT}`, fill: f.hidden ? 'rgba(255,236,170,.95)' : 'rgba(250,244,230,.86)', stroke: f.hidden ? '#b8860b' : 'rgba(60,40,24,.7)', col: '#2b1d12', hh: small ? 20 : 22, hit: { kind: 'hex', hex: f.h } }); }
      // winter: snow falling over the close views; a blizzard whites the screen out
      const winter = st && ET.season(st) === 3 && !far && !reduced;
      if (winter || whiteout > 0.01) {
        const dt2 = Math.min(0.1, Math.max(0, t - (render2D.t || t))), n = whiteout > 0.01 ? 220 : 70; render2D.t = t; flakes.length = Math.min(flakes.length, n); while (flakes.length < n) flakes.push({ x: Math.random(), y: Math.random(), v: 0.05 + Math.random() * 0.1, s: 1 + Math.random() * 2 });
        const wind = 0.04 + whiteout * 0.35; ctx.fillStyle = 'rgba(255,255,255,.85)';
        for (const f of flakes) { f.y += f.v * dt2 * (1 + whiteout * 3); f.x += wind * dt2 * (1 + f.s * 0.3); if (f.y > 1) { f.y -= 1; f.x = Math.random(); } if (f.x > 1) f.x -= 1; ctx.beginPath(); ctx.arc(f.x * vw, f.y * vh, f.s * (1 + whiteout * 0.5), 0, TAU); ctx.fill(); }
        if (whiteout > 0.01) { ctx.fillStyle = `rgba(232,238,248,${(whiteout * 0.45).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh); }
      } else render2D.t = t;
      for (const d of dots) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fillStyle = d.col; ctx.fill(); ctx.lineWidth = d.ring ? 1.6 : 1.2; ctx.strokeStyle = d.ring ? '#fbf3e0' : 'rgba(30,20,10,.85)'; ctx.stroke(); if (d.hit) hits.push(Object.assign({ x0: d.x - 22, x1: d.x + 22, y0: d.y - 22, y1: d.y + 22, small: true }, d.hit)); }
      plates.sort((a, b) => b.pri - a.pri);
      const over = r => placed.some(q => r.x0 < q.x1 + 2 && r.x1 > q.x0 - 2 && r.y0 < q.y1 + 1 && r.y1 > q.y0 - 1);
      for (const o of plates) {
        const tries = [[0, 0]]; if (o.pri >= 5) { for (let k = 1; k <= 3; k++) tries.push([0, -k * (o.h + 3)]); for (let k = 1; k <= 2; k++) { tries.push([k * (o.w * 0.55 + 4), -k * 5]); tries.push([-k * (o.w * 0.55 + 4), -k * 5]); } } else if (o.pri >= 2.5 || o.alt) { tries.push([0, -(o.h + 2)], [o.w * 0.5 + 4, 0], [-o.w * 0.5 - 4, 0], [0, o.h + 4], [o.w * 0.5 + 6, -(o.h + 4)], [-o.w * 0.5 - 6, -(o.h + 4)]); }
        let best = null;
        for (const [dx, dy] of tries) { let cx = o.ax + dx; const y0 = o.ay - o.h + dy - (o.center ? -o.h / 2 : 0); if (o.ax < -4 || o.ax > vw + 4 || o.ay < -4 || o.ay > vh + 4) { best = null; break; } cx = clamp(cx, o.w / 2 + 2, vw - o.w / 2 - 2); const r = { x0: cx - o.w / 2, x1: cx + o.w / 2, y0, y1: y0 + o.h }; if (r.y1 < 0 || r.y0 > vh) { best = null; break; } if (!over(r)) { best = r; break; } }
        if (!best) { o.hidden = true; continue; }
        placed.push(best); o.r = best;
      }
      for (const o of plates.slice().reverse()) {
        if (o.hidden) continue; const r = o.r, cx = (r.x0 + r.x1) / 2, moved = Math.abs(cx - o.ax) > 6 || Math.abs(r.y1 - o.ay) > 8;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = o.font;
        const hitBox = () => { if (!o.hit) return; const hx0 = Math.min(r.x0 - 4, cx - 22), hx1 = Math.max(r.x1 + 4, cx + 22), cy = (r.y0 + r.y1) / 2, hy0 = Math.min(r.y0 - 6, cy - 22), hy1 = Math.max(r.y1 + 6, cy + 22); hits.push(Object.assign({ x0: hx0, x1: hx1, y0: hy0, y1: hy1 }, o.hit)); };
        if (o.bare) {
          if (moved && o.chip) { ctx.strokeStyle = 'rgba(20,12,6,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(o.ax, o.ay); ctx.lineTo(clamp(o.ax, r.x0 + 6, r.x1 - 6), r.y1 > o.ay ? r.y0 + 2 : r.y1 - 2); ctx.stroke(); }
          const tx = o.chip ? r.x0 + 3 + o.tw / 2 : cx; if (o.ls) ctx.letterSpacing = o.ls * 10 + 'px'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = o.sh; ctx.strokeText(o.text, tx, r.y0 + o.h / 2); ctx.fillStyle = o.col; ctx.fillText(o.text, tx, r.y0 + o.h / 2); if (o.ls) ctx.letterSpacing = '0px';
          if (o.chip) { const x0 = r.x1 - o.cw - 2, ch = o.chipSz + 5; rr(x0, r.y0 + (o.h - ch) / 2, o.cw, ch, ch / 2); ctx.fillStyle = o.chip.fill; ctx.fill(); ctx.strokeStyle = 'rgba(255,245,225,.85)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.font = `800 ${o.chipSz}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(o.chip.text, x0 + o.cw / 2, r.y0 + o.h / 2 + 0.5); }
          hitBox(); continue; }
        if (moved) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(o.ax, o.ay); ctx.lineTo(clamp(o.ax, r.x0 + 6, r.x1 - 6), r.y1 > o.ay ? r.y0 : r.y1); ctx.stroke(); ctx.strokeStyle = o.stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
        rr(r.x0, r.y0, o.w, o.h, 5); ctx.fillStyle = o.fill; ctx.fill(); ctx.strokeStyle = o.stroke; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = o.col; ctx.fillText(o.text, cx, r.y0 + o.h / 2 + 1);
        hitBox();
      }
      compass();
    }
    function compass() {
      const c0 = project([cam.tx, 0.6, cam.tz]), c1 = project([cam.tx, 0.6, cam.tz - 3]); if (!c0 || !c1) return;
      const a = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]) + Math.PI / 2, R2 = vw < 600 ? 16 : 19, x = safe.l + R2 + 12, y = vh - safe.b - R2 - 12;
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(243,230,200,.92)'; ctx.strokeStyle = 'rgba(43,29,18,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.rotate(a); ctx.fillStyle = '#a8382c'; ctx.beginPath(); ctx.moveTo(0, -R2 + 3); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.moveTo(0, R2 - 3); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
      ctx.font = `800 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2b1d12'; ctx.translate(0, -R2 - 8); ctx.rotate(-a); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(243,230,200,.9)'; ctx.strokeText('N', 0, 0); ctx.fillText('N', 0, 0); ctx.restore();
    }

    // ---------- input ----------
    function hitAt(sx, sy) {
      for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (sx >= h.x0 && sx <= h.x1 && sy >= h.y0 && sy <= h.y1) return Object.assign({}, h, { hex: h.hex != null ? h.hex : null }); }
      const g = FLAT ? (() => { const I = M.inv(VP), nx2 = sx / vw * 2 - 1, ny2 = 1 - sy / vh * 2, w = ndcToPlane(VP, nx2, ny2); return [w[0], 0, w[1]]; })() : pick(sx, sy); if (!g) return null;
      const h = hexAt(g[0], g[2]); return h >= 0 ? { kind: 'hex', hex: h } : null;
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomTo = d => { cam.home = false; cam.user = 4; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.home = false; cam.user = 4; const s2 = 2 * cam.dist * Math.tan(fovy / 2) / vh, c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s2 + dy * si * s2 / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s2 - dy * c * s2 / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    let pressT = null;
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; clearTimeout(pressT); return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey, touch: e.pointerType !== 'mouse', at: performance.now() }; clearTimeout(pressT); if (down.touch && hooks.inspect) pressT = setTimeout(() => { if (down && !down.moved) { down.long = true; hooks.inspect(hitAt(sx, sy)); } }, 520); });
    let hoverT = 0;
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (down.touch ? 12 : 6)) { down.moved = true; clearTimeout(pressT); } if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan || FLAT) panBy(dx, dy); else { cam.home = false; cam.user = 4; cam.ty.yaw -= dx * 0.006; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.35, 1.5); } } down.lx = sx; down.ly = sy; return; }
      if (e.pointerType === 'mouse' && hooks.hover) { const now = performance.now(); if (now - hoverT < 60) return; hoverT = now; hooks.hover(hitAt(sx, sy), sx, sy); }
    });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); clearTimeout(pressT); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const d = down; down = null; if (!d || d.moved || d.long) return; const [sx, sy] = local(e); if (busy() && hooks.tapWhileBusy && hooks.tapWhileBusy()) { skip(false); return; } hooks.onTap && hooks.onTap(hitAt(sx, sy), sx, sy, d.touch); });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; clearTimeout(pressT); });
    ov.addEventListener('pointerleave', () => { if (hooks.hover) hooks.hover(null); });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    function skip(all) { if (!busy() || frozen) return; if (all) skipAll = true; else if (cur) curT = cur.dur; }
    // a close look (the railhead, a hex) comes in low and tilted, so the relief, the camp and the trees read
    const flyTo = (h, zf) => { if (h == null || h < 0) return; cam.user = 0; cam.home = false; const [x, z] = HX(h); zf = zf || 3; cam.ty.tx = x; cam.ty.tz = z; cam.ty.dist = clamp(cam.fitDist / (zf >= 4 ? zf * 3.2 : zf), cam.minD, cam.maxD); if (zf >= 4) cam.ty.pitch = Math.min(cam.ty.pitch, 0.8); clampPan(); };
    return {
      is3D: !FLAT, flat: FLAT, setState, busy, skip, resize, flyTo, hitAt,
      botWait: () => !!(queue.length || (cur && cur.tag !== 'ledger' && cur.tag !== 'survey')),
      focusTurn: hexes => { cam.user = 0; focus(hexes, 0.42, 0.14, true); },
      setUI(u) { ui = Object.assign({}, ui, u); pushHex(); },
      home: () => { cam.home = true; cam.user = 0; fit(false); },
      rotate: d => { cam.home = false; cam.user = 3; cam.ty.yaw += d; },
      tilt: d => { cam.home = false; cam.user = 3; cam.ty.pitch = d == null ? (cam.ty.pitch > 1.0 ? 0.6 : 1.25) : clamp(cam.ty.pitch + d, 0.35, 1.5); },
      zoom: f => zoomTo(cam.ty.dist / f),
      freeze: on => { frozen = !!on; },
      watching: () => !!cur, caption: () => caption,
      invalidateTrains: () => { for (const k in trainCache) delete trainCache[k]; },
      _debug: {
        hexXY: h => { const p = project(P3(h, 0.03)); return p ? [p[0], p[1]] : null; }, project, cam: () => ({ yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, fit: cam.fitDist, tx: cam.tx, tz: cam.tz }),
        setView: (yaw, pitch, distF, tx, tz) => { cam.home = false; cam.user = 0; const o = { yaw, pitch, dist: cam.fitDist * (distF || 1), tx: tx == null ? cam.tx : tx, tz: tz == null ? cam.tz : tz }; Object.assign(cam.ty, o); Object.assign(cam, o); updateCam(0); },
        viewHex: (h, distF, yaw, pitch) => { const [x, z] = HX(h); cam.home = false; cam.user = 0; const o = { yaw: yaw == null ? cam.yaw : yaw, pitch: pitch == null ? cam.pitch : pitch, dist: cam.fitDist * (distF || 0.2), tx: x, tz: z }; Object.assign(cam.ty, o); Object.assign(cam, o); updateCam(0); },
        started: () => started.slice(), cur: () => (cur ? cur.tag : null), q: () => queue.length, err: () => lastErr && String(lastErr), chunks: () => ({ total: chunks.length, drawn: drawnChunks }), freeze: on => { frozen = !!on; }, hexAt, pick, HX, gY, t: () => t,
        bareHexes: () => hits.filter(h => h.kind === 'town' || h.kind === 'city')
      }
    };
  }
  root.ETRender = { create };
})(typeof window !== 'undefined' ? window : globalThis);
