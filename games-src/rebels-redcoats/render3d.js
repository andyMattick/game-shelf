/* Patriots’ Road (was Rebels & Redcoats): the colonies in 3D (WebGL 1, no libraries).
 * A carved relief board of the Eastern Seaboard on a campaign table: smooth hills and the Appalachian ridges,
 * patchwork farmland round the towns, forests, marshes and beaches, winding rivers and lakes, draped roads,
 * crafted towns with church spires, star forts and wharves, and a sea with depth, glints and surf. The armies are
 * painted miniatures on based stands led by a mounted general under a waving colour; garrisons hold earthworks.
 * Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan. Labels, badges, path previews and
 * effects are drawn on a 2D layer on top. */
(function (root) {
  'use strict';
  const RC = root.RC, MAP = RC.MAP, TW = MAP.TOWNS, TAU = Math.PI * 2;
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
  // a geometry builder: flat-shaded triangles, 9 floats a vertex (position, normal, colour)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))); d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], C[0], C[1], C[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.08); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); },
      // a tapered box (frustum): bottom w x dp, top tw x td
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2), P(tw / 2, h, td / 2), P(tw / 2, h, -td / 2), P(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.08)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings) { seg = seg || 6; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } }
    };
    return b;
  }
  // ---------- noise ----------
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 5.2, z * 2.1 + 1.3) * 0.3 + noise(x * 4.3 + 9.7, z * 4.3 + 3.1) * 0.2;
  function segDist(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  const polyDist = (x, z, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segDist(x, z, pts[i], pts[i + 1])); return m; };
  // smooth a polyline (Chaikin), then resample it every `step`
  function chaikin(pts, n) { let p = pts.map(q => [q[0], q[1]]); for (let k = 0; k < n; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[p.length - 1]); p = o; } return p; }
  function resample(pts, step) { const o = [pts[0]]; let carry = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = step - carry; while (s < l) { o.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s += step; } carry = l - (s - step); } const e = pts[pts.length - 1], q = o[o.length - 1]; if (Math.hypot(e[0] - q[0], e[1] - q[1]) > step * 0.3) o.push(e); else o[o.length - 1] = e; return o; }
  // ---------- the board ----------
  const X0 = -16, X1 = 17, Z0 = -22, Z1 = 21.5, STEP = 0.2, BASE = -1.5;
  const SEGS = []; for (const P of [MAP.COAST_XZ].concat(MAP.ISLANDS_XZ || [], MAP.LAKES_XZ || [])) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; SEGS.push([a, b]); }
  function signedDist(x, z) { let m = 1e9; for (const [a, b] of SEGS) { if ((a[0] - x > m && b[0] - x > m) || (x - a[0] > m && x - b[0] > m) || (a[1] - z > m && b[1] - z > m) || (z - a[1] > m && z - b[1] > m)) continue; const d = segDist(x, z, a, b); if (d < m) m = d; } return MAP.onLand(x, z) ? m : -m; }
  const tanh = x => { const e = Math.exp(2 * x); return (e - 1) / (e + 1); };
  function relief(x, z) {
    const dr = polyDist(x, z, MAP.RIDGE), m = Math.exp(-Math.pow(dr / 2.0, 2)), ridges = 1 - Math.abs(Math.sin(dr * 2.7 + noise(x * 0.5, z * 0.5) * 2.4));
    let h = m * (0.5 + 0.6 * fbm(x * 0.4 + 3, z * 0.4)) * (0.5 + 0.5 * ridges);
    const pd = polyDist(x, z, MAP.PLATEAU); h += Math.exp(-Math.pow(pd / 3.0, 2)) * 0.26 * (0.6 + 0.8 * fbm(x * 0.9 + 1, z * 0.9 + 7));
    for (const [px, pz, r, hh] of MAP.PEAKS || []) { const d = Math.hypot(x - px, z - pz); if (d < r * 2.2) h += Math.exp(-Math.pow(d / r, 2)) * hh * (0.55 + 0.7 * fbm(x * 0.9 + 4, z * 0.9 - 2)); }
    return h;
  }
  function buildTerrain() {
    const nx = Math.round((X1 - X0) / STEP) + 1, nz = Math.round((Z1 - Z0) / STEP) + 1, N = nx * nz;
    const H = new Float32Array(N), SD = new Float32Array(N), MT = new Float32Array(N), LK = new Uint8Array(N);
    const RIV = MAP.RIVERS.map(r => Object.assign(resample(chaikin(r, 2), 0.25), { w0: r.w0, w1: r.w1 })); for (const r of RIV) { r.bb = [Math.min(...r.map(p => p[0])) - 1.2, Math.max(...r.map(p => p[0])) + 1.2, Math.min(...r.map(p => p[1])) - 1.2, Math.max(...r.map(p => p[1])) + 1.2]; }
    // town plateaus: each town sits on a level spot
    const raw = (x, z, sd, mt) => 0.09 * tanh(sd / 0.35) + (sd > 0 ? 0.15 * smooth(0.4, 5, sd) + mt * smooth(0.3, 3, sd) + ((fbm(x * 0.6, z * 0.6) - 0.5) * 0.16 + (noise(x * 1.7, z * 1.7) - 0.5) * 0.05) * smooth(0.2, 1.5, sd) : -0.5 * smooth(0.2, 7, -sd));
    const townH = TW.map(t => { const sd = signedDist(t.x, t.z); return clamp(raw(t.x, t.z, sd, relief(t.x, t.z)), 0.07, 0.7); });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, k = j * nx + i, sd = signedDist(x, z), lake = sd < 0 && MAP.inLake && MAP.inLake(x, z);
      const mt = sd > 0 ? relief(x, z) : 0; let h = raw(x, z, sd, mt);
      if (lake) h = 0.09 * tanh(sd / 0.35) - 0.22 * smooth(0.1, 2.5, -sd);
      if (sd > 0) {
        for (const r of RIV) { if (x < r.bb[0] || x > r.bb[1] || z < r.bb[2] || z > r.bb[3]) continue; const d = polyDist(x, z, r); if (d < 1.2) h -= Math.exp(-Math.pow(d / 0.42, 2)) * Math.max(0, h - 0.035) * 0.6; }
        for (let t = 0; t < TW.length; t++) { const d = Math.hypot(x - TW[t].x, z - TW[t].z); if (d < 1.15) { const w = Math.pow(1 - d / 1.15, 1.5) * smooth(0.0, 0.35, sd); h += (townH[t] - h) * Math.min(1, w * 1.6); } }
      }
      H[k] = h; SD[k] = sd; MT[k] = mt; LK[k] = lake ? 1 : 0;
    }
    return { nx, nz, H, SD, MT, LK, RIV };
  }
  // height of the drawn surface (matches the triangle split of each cell)
  function heightAt(T, x, z) {
    const fi = (x - X0) / STEP, fj = (z - Z0) / STEP, i = clamp(Math.floor(fi), 0, T.nx - 2), j = clamp(Math.floor(fj), 0, T.nz - 2), u = clamp(fi - i, 0, 1), v = clamp(fj - j, 0, 1), H = T.H, n = T.nx;
    const h00 = H[j * n + i], h10 = H[j * n + i + 1], h01 = H[(j + 1) * n + i], h11 = H[(j + 1) * n + i + 1];
    return u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }
  const gridAt = (T, A, x, z) => { const i = clamp(Math.round((x - X0) / STEP), 0, T.nx - 1), j = clamp(Math.round((z - Z0) / STEP), 0, T.nz - 1); return A[j * T.nx + i]; };
  const C = {
    grass: hex('#a3b263'), grass2: hex('#7f9a48'), dry: hex('#b4b06a'), floor: hex('#4b6532'), marsh: hex('#7d8c55'), marsh2: hex('#94985e'),
    high: hex('#76854c'), rock: hex('#8f8672'), rock2: hex('#a39b86'), sand: hex('#e2d29e'), wetsand: hex('#bfae7d'), shelf: hex('#9c9a74'), deep: hex('#2a4a58')
  };
  // ---------- scene ----------
  function buildScene() {
    const t0 = (root.performance || Date).now();
    const T = buildTerrain(), { nx, nz, H, SD, MT, LK } = T, N = nx * nz;
    const hAt = (x, z) => heightAt(T, x, z);
    // how settled (farmed) and how wooded the land is
    const dTown = (x, z) => { let m = 1e9; for (const t of TW) m = Math.min(m, Math.hypot(x - t.x, z - t.z) * (t.key ? 0.75 : 1)); return m; };
    const farmAt = (x, z, sd, mt) => { const belt = (x > -3 && z > -11 && z < 3) ? 0.6 * (1 - smooth(0.8, 3.0, sd)) : 0, reach = z > 6 ? 2.2 : 3.0; return clamp(Math.max(1 - smooth(0.9, reach, dTown(x, z)), belt) * (1 - smooth(0.18, 0.5, mt)) * smooth(0.12, 0.45, sd) * smooth(0.3, 0.5, fbm(x * 1.1 + 11, z * 1.1)), 0, 1); };
    const woodAt = (x, z, sd, mt, farm) => { const frontier = (x < -5 || z < -11) ? 0.12 : 0; return clamp(smooth(0.43, 0.57, fbm(x * 0.42 + 5, z * 0.42 - 3) + 0.4 * mt + frontier) * (1 - farm * 0.95) * smooth(0.12, 0.4, sd), 0, 1); };
    const FARM = new Float32Array(N), WOOD = new Float32Array(N);
    // ---- terrain vertices: position, smooth normal, colour, (farm, ao, foam)
    const TV = new Float32Array(N * 12);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + i * STEP, z = Z0 + j * STEP, h = H[k], sd = SD[k], mt = MT[k];
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)], hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const n = norm([(hl - hr) / (2 * STEP), 1, (hd - hu) / (2 * STEP)]);
      // cavity: lower than the neighbourhood means less sky
      let avg = 0, cnt = 0; for (let dj = -3; dj <= 3; dj += 3) for (let di = -3; di <= 3; di += 3) { const a = clamp(i + di, 0, nx - 1), c = clamp(j + dj, 0, nz - 1); avg += H[c * nx + a]; cnt++; } avg /= cnt;
      let ao = 1 - clamp((avg - h) * 1.4, -0.06, 0.16);
      let col, farm = 0, foam = 0;
      if (sd > 0) {
        farm = farmAt(x, z, sd, mt); const wood = woodAt(x, z, sd, mt, farm); FARM[k] = farm; WOOD[k] = wood;
        const g = fbm(x * 1.2 + 2, z * 1.2 + 9);
        col = mix(C.grass, C.grass2, smooth(0.3, 0.75, g));
        col = mix(col, C.dry, smooth(6, 16, z) * 0.45 * (1 - smooth(0.2, 0.6, mt)));
        col = mix(col, C.high, smooth(0.2, 0.7, h) * 0.7);
        col = mix(col, C.floor, wood * 0.85);
        const marsh = (1 - smooth(0.06, 0.14, h)) * (1 - smooth(0.3, 2.2, sd)) * smooth(0.42, 0.6, noise(x * 1.3 + 7, z * 1.3)) * (z > -2 ? 1 : 0.35);
        col = mix(col, mix(C.marsh, C.marsh2, noise(x * 4, z * 4)), marsh * 0.85);
        const steep = 1 - n[1]; col = mix(col, mix(C.rock, C.rock2, noise(x * 3, z * 3)), smooth(0.2, 0.42, steep) * 0.85);
        if (!LK[k]) { const beach = (1 - smooth(0.04, 0.16, sd)) * (1 - smooth(0.02, 0.06, h)); col = mix(col, C.sand, beach * 0.9); }
        else col = mix(col, C.wetsand, (1 - smooth(0.04, 0.18, sd)) * 0.6);
        ao *= 1 - wood * 0.16;
      } else {
        const dep = clamp(-h / 0.5, 0, 1);
        col = mix(mix(C.sand, C.wetsand, smooth(0, 0.08, dep)), C.shelf, smooth(0.05, 0.3, dep)); col = mix(col, C.deep, smooth(0.25, 0.9, dep));
        foam = (LK[k] ? 0.5 : 1) * (1 - smooth(0.15, 0.5, -sd));
      }
      if (sd > 0 && sd < 0.6) foam = LK[k] ? 0.5 : 1;
      col = shade(col, 0.95 + noise(x * 5, z * 5) * 0.1);
      TV.set([x, h, z, n[0], n[1], n[2], col[0], col[1], col[2], farm, ao, foam], k * 12);
    }
    const TI = new Uint16Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; TI[q++] = a; TI[q++] = c; TI[q++] = b; TI[q++] = b; TI[q++] = c; TI[q++] = d; }
    // ---- the sea and lakes: the same grid at sea level, only where it is wet. colour = (depth, sea?, 0)
    const WV = new Float32Array(N * 12); const wi = [];
    for (let k = 0; k < N; k++) { const x = TV[k * 12], z = TV[k * 12 + 2], dep = clamp(-H[k] / 0.5, 0, 1); WV.set([x, 0, z, 0, 1, 0, dep, LK[k] ? 0.4 : 1, 0, 0, 0, 0], k * 12); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.min(H[a], H[b], H[c], H[d]) < 0.012) wi.push(a, c, b, b, c, d); }
    // ---- rivers: tapered ribbons of water laid in their valleys (water format, depth ~0.2, not sea)
    const RV = [];
    const ribbon = (out, pts, w0, w1, lift, fmt) => {
      const n = pts.length, L = [], side = [];
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = (w0 + (w1 - w0) * i / (n - 1)) / 2; side.push([-dz / l * w, dx / l * w]); }
      for (let i = 0; i < n; i++) { const p = pts[i], s = side[i], A = [p[0] - s[0], 0, p[1] - s[1]], B = [p[0] + s[0], 0, p[1] + s[1]]; A[1] = Math.max(hAt(A[0], A[2]), hAt(p[0], p[1]), 0) + lift; B[1] = Math.max(hAt(B[0], B[2]), hAt(p[0], p[1]), 0) + lift; L.push([A, B]); }
      for (let i = 0; i < n - 1; i++) fmt(out, L[i][0], L[i][1], L[i + 1][1], L[i + 1][0], i / (n - 1));
    };
    const waterQuad = (out, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) out.push(p[0], p[1], p[2], 0, 1, 0, 0.22, 0, 0, 0, 0, 0); };
    for (const r of T.RIV) { const pts = r.filter(p => p[0] > X0 - 1 && p[0] < X1 + 1 && p[1] > Z0 - 1 && p[1] < Z1 + 1); if (pts.length > 1) ribbon(RV, pts, r.w0 || 0.06, r.w1 || 0.14, 0.018, waterQuad); }
    // ---- roads: gently winding, kept off the water, draped on the ground
    const roads = {};
    MAP.ROADS.forEach(([ia, ib], ri) => {
      const A = TW[MAP.byId[ia]], B = TW[MAP.byId[ib]], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz), px = -dz / l, pz = dx / l, n = Math.max(4, Math.ceil(l / 0.3));
      const amp = Math.min(0.5, l * 0.07), ph = hash2(ri, 3) * TAU, ph2 = hash2(ri, 7) * TAU;
      let pts = []; for (let k = 0; k <= n; k++) { const t = k / n, o = Math.sin(t * Math.PI) * amp * (Math.sin(t * 5.1 + ph) * 0.7 + Math.sin(t * 9.3 + ph2) * 0.3); pts.push([A.x + dx * t + px * o, A.z + dz * t + pz * o]); }
      for (let pass = 0; pass < 3; pass++) for (let k = 1; k < pts.length - 1; k++) { const p = pts[k]; if (gridAt(T, SD, p[0], p[1]) > 0.25) continue; let best = null; for (let s = 0.15; s < 1.6 && !best; s += 0.15) for (const sg of [1, -1]) { const q2 = [p[0] + px * s * sg, p[1] + pz * s * sg]; if (gridAt(T, SD, q2[0], q2[1]) > 0.3) { best = q2; break; } } if (best) pts[k] = best; }
      for (let pass = 0; pass < 2; pass++) pts = pts.map((p, k) => k === 0 || k === pts.length - 1 ? p : [(pts[k - 1][0] + p[0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + p[1] * 2 + pts[k + 1][1]) / 4]);
      pts = resample(chaikin(pts, 2), 0.12);
      roads[A.i + '-' + B.i] = pts; roads[B.i + '-' + A.i] = pts.slice().reverse();
    });
    // ---- decals (drawn with polygon offset) and objects
    const G = Builder(), D = Builder();
    const decalQuad = col => (out, a, b, c, d) => G.quad(a, b, c, d, col);
    for (const k in roads) { const [a, b] = k.split('-').map(Number); if (a > b) continue; ribbon(null, roads[k], 0.15, 0.15, 0.022, decalQuad(hex('#8c7548'))); ribbon(null, roads[k], 0.08, 0.08, 0.03, decalQuad(hex('#c4a670'))); }
    const disc = (x, z, r, col, lift) => { const seg = 14, c0 = [x, hAt(x, z) + lift, z]; for (let s = 0; s < seg; s++) { const a0 = s / seg * TAU, a1 = (s + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, 0, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, 0, z + Math.sin(a1) * r]; p0[1] = hAt(p0[0], p0[2]) + lift; p1[1] = hAt(p1[0], p1[2]) + lift; G.tri(c0, p1, p0, col); } };
    let seed = 1234567; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // forests: clustered trees where the land is wooded
    const roadNear = (x, z) => { for (const k in roads) { const p = roads[k]; if (Math.abs(p[0][0] - x) > 8 && Math.abs(p[p.length - 1][0] - x) > 8) continue; for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i][0] - x) < 0.2 && Math.abs(p[i][1] - z) < 0.2) return true; } return false; };
    const nearTown = (x, z, r) => TW.some(t => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && Math.hypot(t.x - x, t.z - z) < r);
    const CONIF = [hex('#2c4d31'), hex('#365a37'), hex('#2f5540')], DECID = [hex('#4f7a36'), hex('#5c8a3b'), hex('#6a8f3a'), hex('#4a6f31')], AUTUMN = [hex('#b07a2e'), hex('#a8552c'), hex('#c49a3a')];
    let trees = 0;
    for (let n = 0; n < 15000 && trees < 5200; n++) {
      const x = X0 + 0.2 + rnd() * (X1 - X0 - 0.4), z = Z0 + 0.2 + rnd() * (Z1 - Z0 - 0.4), w = gridAt(T, WOOD, x, z), f = gridAt(T, FARM, x, z);
      const lone = f > 0.2 && rnd() < 0.025; if (!lone && rnd() > w * 0.95) continue;
      const h = hAt(x, z); if (h < 0.03 || gridAt(T, SD, x, z) < 0.15 || nearTown(x, z, 0.75) || roadNear(x, z)) continue;
      const mt = gridAt(T, MT, x, z), north = z < -6 || h > 0.45, s = (0.5 + rnd() * 0.45) * (lone ? 0.9 : 1);
      D.push(M.T(x, h - 0.01, z)).push(M.Ry(rnd() * TAU)).push(M.S(s, s * (0.85 + rnd() * 0.35), s));
      if (north ? rnd() < 0.72 : rnd() < 0.22 + mt * 0.5) { const c = CONIF[(rnd() * 3) | 0]; D.cyl(0, 0, 0, 0.035, 0.1, 3, hex('#4a3420'), 0); D.cyl(0, 0.05, 0, 0.16, 0.26, 5, c, 0); D.cyl(0, 0.19, 0, 0.11, 0.24, 5, shade(c, 1.12), 0); }
      else { const c = (z < -3 && rnd() < 0.14) ? AUTUMN[(rnd() * 3) | 0] : DECID[(rnd() * 4) | 0]; D.cyl(0, 0, 0, 0.03, 0.14, 3, hex('#4a3420'), 0); D.cyl(0, 0.08, 0, 0.05, 0.1, 5, shade(c, 0.85), 0.17, false); D.cyl(0, 0.18, 0, 0.17, 0.16, 5, c, 0); }
      D.pop().pop().pop(); trees++;
    }
    // towns: houses lined along the roads out of town, a green, churches, star forts and wharves
    const WALL = [hex('#ece4cf'), hex('#e3d8bd'), hex('#bdb3a0'), hex('#a5503a'), hex('#b9ab8e'), hex('#c9a86a')], ROOF = [hex('#4b4646'), hex('#5e4636'), hex('#6b5240'), hex('#3f4650')];
    const house = (x, z, rot, s, brick, tall) => {
      const h = hAt(x, z), wc = brick ? (rnd() < 0.7 ? WALL[3] : WALL[4]) : WALL[(rnd() * WALL.length) | 0], rc = ROOF[(rnd() * ROOF.length) | 0], ht = tall ? 0.16 : 0.1;
      D.push(M.T(x, h, z)).push(M.Ry(rot)).push(M.S(s));
      D.box(0, ht / 2 - 0.03, 0, 0.18, ht + 0.06, 0.12, wc);
      D.quad([-0.1, ht, 0.07], [0.1, ht, 0.07], [0.1, ht + 0.075, 0], [-0.1, ht + 0.075, 0], rc); D.quad([0.1, ht, -0.07], [-0.1, ht, -0.07], [-0.1, ht + 0.075, 0], [0.1, ht + 0.075, 0], shade(rc, 0.82));
      D.tri([0.09, ht, 0.06], [0.09, ht, -0.06], [0.09, ht + 0.075, 0], wc); D.tri([-0.09, ht, -0.06], [-0.09, ht, 0.06], [-0.09, ht + 0.075, 0], wc);
      D.box(0.06, ht + 0.06, 0.02, 0.025, 0.07, 0.025, hex('#7a4a36'));
      D.box(0, ht * 0.45, 0.061, 0.03, 0.05, 0.004, hex('#3a2a1c')); for (const wx of [-0.055, 0.055]) D.box(wx, ht * 0.55, 0.061, 0.025, 0.03, 0.004, hex('#55636b'));
      D.pop().pop().pop();
    };
    const church = (x, z, rot, s) => { const h = hAt(x, z); D.push(M.T(x, h, z)).push(M.Ry(rot)).push(M.S(s)); const w = hex('#f2eee2'); D.box(0, 0.06, -0.06, 0.15, 0.18, 0.24, w); D.quad([-0.085, 0.15, -0.18], [-0.085, 0.15, 0.06], [0, 0.22, 0.06], [0, 0.22, -0.18], hex('#4b4646')); D.quad([0.085, 0.15, 0.06], [0.085, 0.15, -0.18], [0, 0.22, -0.18], [0, 0.22, 0.06], shade(hex('#4b4646'), 0.85)); D.box(0, 0.15, 0.1, 0.1, 0.36, 0.1, w); D.box(0, 0.36, 0.1, 0.075, 0.08, 0.075, w); D.cyl(0, 0.4, 0.1, 0.055, 0.03, 8, hex('#e8e2d0')); D.cyl(0, 0.43, 0.1, 0.05, 0.22, 8, hex('#39434f'), 0); D.ball(0, 0.66, 0.1, 0.012, hex('#d9b24a'), 5, 3); D.pop().pop().pop(); };
    const hall = (x, z, rot, s) => { const h = hAt(x, z); D.push(M.T(x, h, z)).push(M.Ry(rot)).push(M.S(s)); const b = hex('#a5503a'); D.box(0, 0.06, 0, 0.32, 0.2, 0.16, b); D.frus(0, 0.16, 0, 0.32, 0.06, 0.16, 0.24, 0.04, hex('#4b4646')); D.box(0, 0.25, 0, 0.06, 0.06, 0.06, hex('#f0ebdc')); D.cyl(0, 0.28, 0, 0.035, 0.07, 8, hex('#d9c27a'), 0); for (const wx of [-0.11, -0.055, 0, 0.055, 0.11]) D.box(wx, 0.08, 0.081, 0.025, 0.05, 0.004, hex('#e8e2d0')); D.pop().pop().pop(); };
    const fort = (cx, cz, r) => {
      const h = hAt(cx, cz), outer = [], inner = [];
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; const c = [Math.cos(a), Math.sin(a)], s = [Math.cos(a + Math.PI / 4), Math.sin(a + Math.PI / 4)], s2 = [Math.cos(a - Math.PI / 4), Math.sin(a - Math.PI / 4)];
        outer.push([c[0] * r * 0.55 + s2[0] * r * 0.22, c[1] * r * 0.55 + s2[1] * r * 0.22], [c[0] * r * 1.25, c[1] * r * 1.25], [c[0] * r * 0.55 + s[0] * r * 0.22, c[1] * r * 0.55 + s[1] * r * 0.22]); }
      for (const p of outer) inner.push([p[0] * 0.78, p[1] * 0.78]);
      const n = outer.length, grass = hex('#7d8648'), slope = hex('#8b7650'), wall = hex('#9a8e74');
      for (let k = 0; k < n; k++) { const k1 = (k + 1) % n, o0 = outer[k], o1 = outer[k1], i0 = inner[k], i1 = inner[k1], P = (p, y) => [cx + p[0], h + y, cz + p[1]];
        D.quad(P(o0, -0.04), P(o1, -0.04), P(o1, 0.07), P(o0, 0.07), wall); D.quad(P(o0, 0.07), P(o1, 0.07), P([i1[0] * 1.08, i1[1] * 1.08], 0.09), P([i0[0] * 1.08, i0[1] * 1.08], 0.09), grass); D.quad(P([i0[0] * 1.08, i0[1] * 1.08], 0.09), P([i1[0] * 1.08, i1[1] * 1.08], 0.09), P(i1, 0.01), P(i0, 0.01), slope); }
      disc(cx, cz, r * 0.62, hex('#b8a77a'), 0.012);
      D.box(cx + r * 0.2, h + 0.05, cz - r * 0.15, 0.2, 0.1, 0.1, hex('#9b8a6a')); D.quad([cx + r * 0.2 - 0.11, h + 0.1, cz - r * 0.15 + 0.06], [cx + r * 0.2 + 0.11, h + 0.1, cz - r * 0.15 + 0.06], [cx + r * 0.2 + 0.11, h + 0.14, cz - r * 0.15], [cx + r * 0.2 - 0.11, h + 0.14, cz - r * 0.15], hex('#5e4636'));
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, x = cx + Math.cos(a) * r * 1.05, z = cz + Math.sin(a) * r * 1.05; D.push(M.T(x, h + 0.09, z)).push(M.Ry(-a)); D.box(0, 0.02, 0, 0.06, 0.03, 0.04, hex('#4a3a22')); D.cyl(0.02, 0.03, 0, 0.012, 0.09, 6, hex('#2a2622'), 0.009); D.pop().pop(); }
    };
    const sloop = (x, z, rot) => { D.push(M.T(x, -0.01, z)).push(M.Ry(rot)).push(M.S(0.8)); D.frus(0, 0, 0, 0.1, 0.06, 0.34, 0.12, 0.38, hex('#4a3020'), hex('#a88a5a')); D.cyl(0, 0.06, 0.02, 0.006, 0.36, 4, hex('#3a2a18')); D.quad([0, 0.12, 0.03], [0, 0.4, 0.03], [0, 0.12, -0.14], [0, 0.12, -0.14], hex('#efe6d0')); D.pop().pop().pop(); };
    const flagSpot = [];
    const SLOTS = TW.map(tw => { const dirs = tw.adj.map(o => { const p = roads[tw.i + '-' + o], q2 = p[Math.min(p.length - 1, 5)]; return Math.atan2(q2[1] - tw.z, q2[0] - tw.x); }), cand = [];
      for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, gap = Math.min(...dirs.map(d => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))))), wet = gridAt(T, SD, tw.x + Math.cos(a) * 0.7, tw.z + Math.sin(a) * 0.7); cand.push({ a, sc: gap + (wet < 0.15 ? -3 : 0) + Math.sin(a) * 0.15 }); }
      cand.sort((p, q2) => q2.sc - p.sc); const out = []; for (const c of cand) if (out.every(o => Math.abs(Math.atan2(Math.sin(c.a - o), Math.cos(c.a - o))) > 1.0)) out.push(c.a); return out; });
    for (const t of TW) {
      const clear = SLOTS[t.i].slice(0, 2).map(a => [t.x + Math.cos(a) * 0.66, t.z + Math.sin(a) * 0.66]);
      const roadsOut = t.adj.map(o => { const p = roads[t.i + '-' + o]; const q2 = p[Math.min(p.length - 1, 4)]; return Math.atan2(q2[1] - t.z, q2[0] - t.x); });
      const big = t.key ? 1 : 0, fr = t.fort ? 0.36 : 0, built = [];
      disc(t.x, t.z, t.key ? 0.42 : 0.26, hex('#c3b080'), 0.014);
      roadsOut.forEach((a, ri) => {
        const n = big ? 4 : 2, ca = Math.cos(a), sa = Math.sin(a);
        for (let k = 0; k < n; k++) for (const sgn of [1, -1]) {
          if (!big && rnd() < 0.3) continue;
          const d = Math.max(fr + 0.18, 0.32) + k * (big ? 0.16 : 0.2) + rnd() * 0.04, off = (0.13 + rnd() * 0.03) * sgn, x = t.x + ca * d - sa * off, z = t.z + sa * d + ca * off;
          if (gridAt(T, SD, x, z) < 0.12 || clear.some(c => Math.hypot(c[0] - x, c[1] - z) < 0.42) || built.some(q2 => Math.hypot(q2[0] - x, q2[1] - z) < (big ? 0.14 : 0.17))) continue; built.push([x, z]);
          house(x, z, -a + (sgn > 0 ? 0 : Math.PI), (big ? 1.0 : 0.85) * (0.9 + rnd() * 0.2), big && rnd() < 0.55, big && rnd() < 0.5);
        }
      });
      if (t.key) { const a = roadsOut[0] + 0.8; church(t.x + Math.cos(a) * 0.22, t.z + Math.sin(a) * 0.22, -a, 1.15); const a2 = a + Math.PI * 0.9; if (!t.fort) hall(t.x + Math.cos(a2) * 0.2, t.z + Math.sin(a2) * 0.2, -a2 + Math.PI / 2, 1); }
      else if (!t.fort && rnd() < 0.7) { const a = (roadsOut[0] || 0) + 1.3; church(t.x + Math.cos(a) * 0.22, t.z + Math.sin(a) * 0.22, -a, 0.85); }
      if (t.fort) fort(t.x, t.z, 0.34);
      if (t.port) { let best = 0, bd = 1e9; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, d = gridAt(T, SD, t.x + Math.cos(a) * 0.9, t.z + Math.sin(a) * 0.9); if (d < bd) { bd = d; best = a; } } let r0 = 0.3; while (r0 < 1.6 && gridAt(T, SD, t.x + Math.cos(best) * r0, t.z + Math.sin(best) * r0) > 0.02) r0 += 0.05; if (r0 < 1.6) { const ca = Math.cos(best), sa = Math.sin(best), x = t.x + ca * (r0 + 0.12), z = t.z + sa * (r0 + 0.12); D.push(M.T(x, 0.03, z)).push(M.Ry(-best)); D.box(0, 0, 0, 0.36, 0.025, 0.1, hex('#8a6a44')); for (const px of [-0.15, 0, 0.15]) for (const pz of [-0.045, 0.045]) D.box(px, -0.04, pz, 0.018, 0.09, 0.018, hex('#4a3420')); D.pop().pop(); sloop(x + ca * 0.1 - sa * 0.16, z + sa * 0.1 + ca * 0.16, -best); } }
      flagSpot[t.i] = [t.x + (t.fort ? 0 : 0.1), hAt(t.x, t.z), t.z + (t.fort ? 0 : -0.08), t.key || t.fort ? 1.25 : 0.9];
    }
    // the board's sides: cut-away sea and earth strata, on a walnut plinth
    const edge = pts => {
      const LV = [[-0.35, hex('#6e5436'), hex('#7a5f3f')], [-0.9, hex('#7d6444'), hex('#6c5640')], [BASE, hex('#5a4a3c'), hex('#4a3e34')]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], ha = hAt(xa, za), hb = hAt(xb, zb);
        if (ha < 0 || hb < 0) D.quad([xa, 0, za], [xb, 0, zb], [xb, Math.min(0, hb), zb], [xa, Math.min(0, ha), za], hex('#3f8aa0'), hex('#1d4a62'));
        let ya = ha, yb = hb;
        if (ha > -0.02 || hb > -0.02) { const ea = ya - 0.05, eb = yb - 0.05; D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], hex('#6f8a45'), hex('#5d6e3a')); ya = ea; yb = eb; }
        for (const [L, c0, c1] of LV) { const ea = Math.min(ya, L), eb = Math.min(yb, L); if (ya > ea + 1e-4 || yb > eb + 1e-4) D.quad([xa, ya, za], [xb, yb, zb], [xb, eb, zb], [xa, ea, za], c0, c1); ya = ea; yb = eb; }
      }
    };
    const along = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / STEP), o = []; for (let k = 0; k <= n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); return o; };
    edge(along(X0, Z1, X1, Z1)); edge(along(X1, Z1, X1, Z0)); edge(along(X1, Z0, X0, Z0)); edge(along(X0, Z0, X0, Z1));
    const wood = hex('#3a2617'), brass = hex('#b8913f');
    D.box((X0 + X1) / 2, BASE - 0.18, (Z0 + Z1) / 2, X1 - X0 + 0.7, 0.36, Z1 - Z0 + 0.7, wood, shade(wood, 1.2));
    D.box((X0 + X1) / 2, BASE + 0.0, (Z0 + Z1) / 2, X1 - X0 + 0.72, 0.04, Z1 - Z0 + 0.72, brass);
    D.box((X0 + X1) / 2, BASE - 0.42, (Z0 + Z1) / 2, X1 - X0 + 1.1, 0.12, Z1 - Z0 + 1.1, shade(wood, 0.8));
    const ms = Math.round(((root.performance || Date).now() - t0));
    return { T, TV, TI, WV, WI: new Uint16Array(wi), RV, decal: G.data, deco: D.data, roads, flagSpot, SLOTS, heightAt: (x, z) => Math.max(0, hAt(x, z)), sdAt: (x, z) => gridAt(T, SD, x, z), ms, trees };
  }
  // ---------- models (facing +z, feet at y=0) ----------
  // coat, facings, breeches/waistcoat, hat, hat kind (0 tricorn, 1 round hat, 2 mitre cap)
  const COATS = {
    cont: ['#24407a', '#e8d7a8', '#e9e1c8', '#1b1712'], mil: ['#7a5a34', '#c9b38a', '#8a7a5a', '#4a3620', 1], fr: ['#f0ece2', '#2f4f9a', '#f2efe6', '#1b1712'],
    reg: ['#c4262c', '#1e2f6a', '#ece6d4', '#141212'], hes: ['#2a3f6e', '#c63a32', '#e6dfc6', '#b9a26a', 2], loy: ['#2f5a36', '#e8d7a8', '#d9d2b8', '#1b1712']
  };
  const SKIN = hex('#e2b48e');
  function hatOn(b, kind, col, y) { if (kind === 2) { b.cyl(0, y - 0.004, 0, 0.022, 0.075, 6, col, 0.006); } else if (kind === 1) { b.cyl(0, y, 0, 0.044, 0.006, 8, col); b.cyl(0, y + 0.004, 0, 0.022, 0.028, 7, col); } else { b.cyl(0, y, 0, 0.05, 0.014, 3, col, 0.04); b.cyl(0, y + 0.004, 0, 0.022, 0.022, 6, col); } }
  function soldier(nat) {
    const C = COATS[nat] || COATS.cont, b = Builder(), coat = hex(C[0]), face = hex(C[1]), legs = hex(C[2]), hat = hex(C[3]), white = hex('#f1ece0'), dark = hex('#1d1a16');
    b.box(-0.02, 0.05, 0, 0.026, 0.1, 0.03, legs); b.box(0.02, 0.05, 0, 0.026, 0.1, 0.03, legs); b.box(-0.02, 0.008, 0.006, 0.028, 0.016, 0.04, dark); b.box(0.02, 0.008, 0.006, 0.028, 0.016, 0.04, dark);
    b.frus(0, 0.075, -0.004, 0.09, 0.05, 0.06, 0.075, 0.05, coat);                          // coat skirts
    b.frus(0, 0.115, 0, 0.074, 0.09, 0.048, 0.086, 0.054, coat);                            // body
    b.box(0, 0.16, 0.026, 0.03, 0.08, 0.004, nat === 'mil' ? hex('#d8c8a0') : legs);         // waistcoat
    b.box(-0.026, 0.165, 0.027, 0.014, 0.07, 0.004, face); b.box(0.026, 0.165, 0.027, 0.014, 0.07, 0.004, face); // lapels
    if (nat !== 'mil') { b.push(M.T(0, 0.158, 0.03)).push(M.Rz(0.6)); b.box(0, 0, 0, 0.01, 0.1, 0.004, white); b.pop().pop(); b.push(M.T(0, 0.158, 0.031)).push(M.Rz(-0.6)); b.box(0, 0, 0, 0.01, 0.1, 0.004, white); b.pop().pop(); }
    b.box(-0.05, 0.155, 0.006, 0.02, 0.075, 0.024, coat); b.box(-0.05, 0.115, 0.01, 0.016, 0.012, 0.02, face);
    b.push(M.T(0.05, 0.17, 0.012)).push(M.Rx(-0.5)); b.box(0, -0.02, 0, 0.02, 0.07, 0.024, coat); b.pop().pop();
    b.ball(0, 0.226, 0, 0.024, SKIN, 7);
    if (nat === 'mil' || nat === 'cont' || nat === 'fr') b.box(0, 0.22, -0.02, 0.026, 0.02, 0.01, hex('#e8e2d6'));
    hatOn(b, C[4] || 0, hat, 0.243);
    b.push(M.T(0.058, 0.16, 0.02)).push(M.Rx(0.18)); b.box(0, 0.06, 0, 0.012, 0.2, 0.016, hex('#5a3a1e')); b.box(0, 0.18, 0, 0.006, 0.06, 0.006, hex('#cfd4da')); b.pop().pop();
    b.box(-0.03, 0.105, -0.03, 0.035, 0.03, 0.012, hex('#2a2018'));
    return b.data;
  }
  function horse(b, col) {
    const dk = shade(col, 0.8);
    b.frus(0, 0.12, 0, 0.07, 0.07, 0.22, 0.08, 0.2, col);
    for (const [x, z] of [[-0.025, 0.08], [0.025, 0.08], [-0.025, -0.08], [0.025, -0.08]]) b.frus(x, 0, z, 0.018, 0.13, 0.02, 0.026, 0.03, dk);
    b.push(M.T(0, 0.17, 0.1)).push(M.Rx(-0.75)); b.frus(0, 0, 0, 0.05, 0.12, 0.06, 0.04, 0.045, col); b.pop().pop();
    b.push(M.T(0, 0.26, 0.16)).push(M.Rx(0.35)); b.frus(0, 0, 0, 0.04, 0.035, 0.1, 0.03, 0.07, col); b.pop().pop();
    b.box(0, 0.25, 0.08, 0.012, 0.05, 0.08, hex('#2a1e14'));
    b.push(M.T(0, 0.17, -0.11)).push(M.Rx(0.5)); b.box(0, -0.04, 0, 0.02, 0.1, 0.02, hex('#2a1e14')); b.pop().pop();
    b.box(0, 0.195, 0, 0.074, 0.01, 0.08, hex('#5a1e1e'));
  }
  function rider(nat, gen, side) {
    const C = COATS[nat] || COATS.cont, b = Builder(), coat = hex(C[0]), face = hex(C[1]);
    horse(b, hex(gen ? '#ece6da' : (side ? '#5a3a24' : '#7a5030')));
    b.box(-0.02, 0.2, 0.01, 0.022, 0.06, 0.05, hex(C[2])); b.box(0.02, 0.2, 0.01, 0.022, 0.06, 0.05, hex(C[2]));
    b.frus(0, 0.215, -0.005, 0.07, 0.1, 0.05, 0.075, 0.048, coat);
    b.box(0, 0.27, 0.026, 0.026, 0.06, 0.004, face);
    b.ball(0, 0.335, -0.005, 0.023, SKIN, 7);
    if (gen) { b.box(-0.042, 0.315, -0.005, 0.02, 0.008, 0.03, hex('#e2bd55')); b.box(0.042, 0.315, -0.005, 0.02, 0.008, 0.03, hex('#e2bd55')); b.push(M.T(0, 0.37, -0.005)).push(M.Ry(Math.PI / 2)); b.cyl(0, -0.006, 0, 0.05, 0.016, 3, hex('#16130f'), 0.03); b.pop().pop(); b.box(0, 0.36, 0.01, 0.006, 0.02, 0.006, hex('#f4efe2')); b.push(M.T(0.05, 0.3, 0.03)).push(M.Rx(-0.9)); b.box(0, 0.04, 0, 0.016, 0.08, 0.02, coat); b.pop().pop(); }
    else { hatOn(b, nat === 'reg' ? 1 : 0, hex('#16130f'), 0.352); b.push(M.T(0.045, 0.3, 0.02)).push(M.Rx(0.45)); b.box(0, 0.07, 0, 0.007, 0.16, 0.007, hex('#d9dde2')); b.pop().pop(); }
    return b.data;
  }
  function cannon() { const b = Builder(); b.frus(0, 0.03, -0.06, 0.06, 0.04, 0.22, 0.05, 0.2, hex('#6b4a26')); b.push(M.T(0, 0.085, -0.02)).push(M.Rx(Math.PI / 2 - 0.1)); b.cyl(0, -0.03, 0, 0.03, 0.24, 8, hex('#b8913f'), 0.02); b.pop().pop(); for (const s of [-1, 1]) { b.push(M.T(s * 0.05, 0.065, 0.01)).push(M.Rz(Math.PI / 2)); b.cyl(0, -0.01, 0, 0.065, 0.02, 10, hex('#3e2a14')); b.pop().pop(); } return b.data; }
  function ship(side) {
    const b = Builder(), hull = hex(side ? '#2a221c' : '#4a3020'), band = hex('#d8b04a'), sail = hex('#f2ecdc');
    b.frus(0, -0.06, 0, 0.12, 0.14, 0.5, 0.2, 0.62, hull, hex('#6a4a2c'));
    b.box(0, 0.06, 0, 0.205, 0.022, 0.6, band); b.box(0, 0.11, -0.25, 0.18, 0.08, 0.14, hull, hex('#6a4a2c')); for (const s2 of [-1, 1]) for (let k = 0; k < 6; k++) b.box(s2 * 0.101, 0.035, -0.22 + k * 0.08, 0.004, 0.022, 0.03, hex('#1a1410'));
    b.frus(0, 0.03, 0.31, 0.1, 0.05, 0.03, 0.02, 0.2, hull); b.push(M.T(0, 0.1, 0.36)).push(M.Rx(1.15)); b.box(0, 0.1, 0, 0.008, 0.25, 0.008, hex('#3a2a18')); b.pop().pop();
    for (const [z, hgt] of [[-0.14, 0.62], [0.04, 0.72], [0.2, 0.58]]) { b.cyl(0, 0.07, z, 0.009, hgt, 5, hex('#3a2a18')); for (const [y, w, hh] of [[0.24, 0.32, 0.17], [0.43, 0.26, 0.13], [0.58, 0.18, 0.08]]) { if (y + hh / 2 > hgt) continue; b.quad([-w / 2, y - hh / 2, z + 0.03], [w / 2, y - hh / 2, z + 0.03], [w / 2 * 0.9, y + hh / 2, z], [-w / 2 * 0.9, y + hh / 2, z], sail); b.box(0, y + hh / 2, z, w, 0.006, 0.006, hex('#3a2a18')); } }
    return b.data;
  }
  // flags: pole at x = 0, cloth along +x (the vertex shader waves it)
  function flagModel(side, w, h) {
    const b = Builder(), L = (x0, y0, x1, y1, col, z) => { b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col); };
    if (side === 0) { for (let k = 0; k < 13; k++) L(0, h - (k + 1) * h / 13, w, h - k * h / 13, hex(k % 2 ? '#f4f0e6' : '#b32234'), 0); const cw = w * 0.42, ch = h * 7 / 13; for (const z of [0.002, -0.002]) { L(0, h - ch, cw, h, hex('#2c3e8a'), z); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, sx = cw / 2 + Math.cos(a) * cw * 0.3, sy = h - ch / 2 + Math.sin(a) * ch * 0.3, s = Math.min(cw, ch) * 0.07; L(sx - s, sy - s, sx + s, sy + s, hex('#ffffff'), z * 2); } } }
    else {
      L(0, 0, w, h, hex('#23367a'), 0);
      const diag = (z, wd, col) => { const t = wd / 2, d = Math.hypot(w, h), ox = h / d * t, oy = w / d * t; b.quad([0 + ox, 0 - oy, z], [w + ox, h - oy, z], [w - ox, h + oy, z], [0 - ox, 0 + oy, z], col); b.quad([0 - ox, h - oy, z], [w - ox, 0 - oy, z], [w + ox, 0 + oy, z], [0 + ox, h + oy, z], col); };
      for (const z of [0.002, -0.002]) { diag(z, h * 0.2, hex('#f4f0e6')); }
      for (const z of [0.004, -0.004]) { L(w / 2 - h * 0.17, 0, w / 2 + h * 0.17, h, hex('#f4f0e6'), z); L(0, h / 2 - h * 0.17, w, h / 2 + h * 0.17, hex('#f4f0e6'), z); }
      for (const z of [0.006, -0.006]) { L(w / 2 - h * 0.1, 0, w / 2 + h * 0.1, h, hex('#c8202c'), z); L(0, h / 2 - h * 0.1, w, h / 2 + h * 0.1, hex('#c8202c'), z); }
    }
    return b.data;
  }
  function poleModel(hgt) { const b = Builder(); b.cyl(0, 0, 0, 0.008, hgt, 5, hex('#5a3d22')); b.ball(0, hgt + 0.01, 0, 0.014, hex('#d9b24a'), 5, 3); return b.data; }
  function baseModel(side) { const b = Builder(), rim = hex(side ? '#a8242a' : '#28509e'); b.cyl(0, 0, 0, 1, 0.045, 20, rim, 1, rim); b.cyl(0, 0.045, 0, 0.9, 0.008, 20, hex('#6c7a40'), 0.9, hex('#6c7a40')); return b.data; }
  function redoubtModel() { const b = Builder(); for (let k = 0; k < 11; k++) { const a = k / 12 * TAU + 0.6; b.cyl(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26, 0.045, 0.08, 6, hex(k % 2 ? '#7a6040' : '#8a7048'), 0.045, hex('#6a7a3a')); } b.cyl(0, 0, 0, 0.24, 0.012, 14, hex('#a89670')); return b.data; }
  function pennantModel(side) { const b = Builder(); b.tri([0, 0, 0], [0.16, -0.035, 0], [0, -0.07, 0], hex(side ? '#c4202a' : '#2c4e9a')); return b.data; }
  function ringModel(r0, r1, dash) { const b = Builder(), n = 40; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function blobModel() { const b = Builder(), n = 18; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [0, 0, 0]); } return b.data; }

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
      vec3 amb = mix(vec3(0.34, 0.30, 0.26), vec3(0.54, 0.57, 0.62), hemi) * ao;
      return c * (amb + vec3(1.0, 0.90, 0.74) * 0.88 * d * mix(0.75, 1.0, ao)); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.55);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.1); return col * vec3(1.03, 1.0, 0.95); }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uFlag;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 p = aP; if (uFlag > 0.0) { float x = p.x; p.z += (sin(x * 22.0 - uTime * 6.0 + uFlag * 1.7) * 0.6 + sin(x * 41.0 - uTime * 9.0 + uFlag) * 0.25) * x * 0.32; p.y -= x * x * 0.25; }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint; uniform float uUnlit;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 col = lit(vC, n, 1.0);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.95, 0.85, 0.65) * rim * 0.1;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_T = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec3 aM; uniform mat4 uVP; uniform float uTime;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec3 vM;
    void main(){ vec3 p = aP;
      if (aM.x < -0.5) { float amp = 0.012 * smoothstep(0.02, 0.3, aC.x) * aC.y; p.y += (sin(p.x * 1.9 + uTime * 1.3) * 0.5 + cos(p.z * 2.3 + uTime * 1.1) * 0.5) * amp; }
      vW = p; vN = aN; vC = aC; vM = aM; gl_Position = uVP * vec4(p, 1.0); }`;
  const FS_T = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec3 vM; uniform float uDetail;
    void main(){ vec3 n = normalize(vN); vec3 c = vC; vec2 p = vW.xz;
      c *= 0.9 + 0.13 * vnoise(p * 6.0) + 0.06 * vnoise(p * 23.0);
      if (vM.x > 0.02) {
        vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p * 2.3; q.x += floor(q.y) * 0.37; vec2 cell = floor(q), f = fract(q); float h = hash(cell);
        vec3 fc = h < 0.25 ? vec3(0.82, 0.74, 0.47) : h < 0.5 ? vec3(0.62, 0.70, 0.38) : h < 0.64 ? vec3(0.64, 0.52, 0.34) : h < 0.82 ? vec3(0.70, 0.73, 0.43) : vec3(0.76, 0.66, 0.42); fc = mix(c, fc, 0.55 + 0.35 * uDetail);
        fc *= 0.92 + 0.08 * sin((h > 0.5 ? f.x : f.y) * 44.0);
        float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); float hedge = (1.0 - smoothstep(0.025, 0.07, e)) * uDetail;
        fc = mix(fc, vec3(0.30, 0.40, 0.21), hedge * 0.8);
        c = mix(c, fc, smoothstep(0.05, 0.5, vM.x) * step(0.22, hash(cell + 7.0)) * 0.92);
      }
      vec3 col = lit(c, n, vM.y);
      float y = vW.y + 0.012 * sin(uTime * 1.6 + p.x * 3.0 + p.y * 2.0);
      float surf = (1.0 - smoothstep(0.0, 0.014, abs(y - 0.004))) * vM.z; col = mix(col, vec3(0.96, 0.95, 0.90), surf * 0.75);
      col *= 1.0 - (1.0 - smoothstep(-0.02, 0.0, vW.y)) * 0.12;
      gl_FragColor = vec4(grade(col, vW), 1.0); }`;
  const FS_W = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying vec3 vM;
    void main(){ float t = uTime; vec2 p = vW.xz; float depth = vC.x, sea = vC.y;
      float nx = (vnoise(p * 2.2 + vec2(t * 0.25, t * 0.1)) - vnoise(p * 2.6 + vec2(-t * 0.15, t * 0.2) + 7.0)) * 0.12 + sin(p.x * 2.2 + p.y * 1.1 + t * 1.4) * 0.035 * sea;
      float nz = (vnoise(p * 2.5 + vec2(-t * 0.2, t * 0.12) + 3.0) - vnoise(p * 2.1 + vec2(t * 0.17, -t * 0.22) + 11.0)) * 0.12 + cos(p.y * 2.6 - t * 1.2) * 0.035 * sea;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec3 deep = vec3(0.06, 0.20, 0.31), mid = vec3(0.12, 0.37, 0.47), shallow = vec3(0.28, 0.58, 0.62);
      vec3 c = mix(shallow, mid, smoothstep(0.0, 0.3, depth)); c = mix(c, deep, smoothstep(0.3, 1.0, depth));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.6 + 0.45 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.92, 0.75) * pow(max(dot(n, hv), 0.0), 160.0) * 0.55;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.5)), v), 0.0), 5.0); col = mix(col, vec3(0.72, 0.78, 0.80), fr * 0.3);
      float shore = 1.0 - smoothstep(0.0, 0.07, depth); float river = 1.0 - step(0.2, sea);
      float bands = smoothstep(0.6, 1.0, sin(depth * 55.0 - t * 2.0 + vnoise(p * 4.0) * 3.0)) * shore * step(0.5, sea);
      col = mix(col, vec3(0.94, 0.95, 0.92), bands * 0.45);
      float a = mix(0.62, 0.95, smoothstep(0.0, 0.3, depth)); a = mix(a, 0.9, river); col = mix(col, mix(shallow, mid, 0.55) * (0.75 + 0.35 * d) + vec3(1.0, 0.92, 0.75) * pow(max(dot(n, hv), 0.0), 60.0) * 0.5, river * 0.6);
      gl_FragColor = vec4(grade(col, vW), a); }`;

  function Renderer(canvas, hooks) {
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = 'radial-gradient(ellipse 120% 90% at 50% 42%, #6e5a3c 0%, #4a3a26 45%, #241a10 100%)';
    const ctx = ov.getContext('2d');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = { p: gl.getAttribLocation(p, 'aP'), n: gl.getAttribLocation(p, 'aN'), c: gl.getAttribLocation(p, 'aC'), m: gl.getAttribLocation(p, 'aM') }, U = {};
      for (const k of ['uVP', 'uM', 'uTime', 'uFlag', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uFogN', 'uFogF', 'uDetail']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O), PT = program(VS_T, FS_T), PW = program(VS_T, FS_W);
    let cur = null;
    const use = P => { if (cur === P) return; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); gl.useProgram(P.p); for (const k of ['p', 'n', 'c', 'm']) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); cur = P; frameUniforms(P); };
    const buf = (data, kind) => { const b = gl.createBuffer(); gl.bindBuffer(kind || gl.ARRAY_BUFFER, b); gl.bufferData(kind || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 9 });
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, model || M.id()); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uFlag, opt.flag || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawGrid(P, vb, ib, n, arrays) {
      use(P); const A = P.A; gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 48, 0); if (A.n >= 0) gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 48, 12); if (A.c >= 0) gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 48, 24); if (A.m >= 0) gl.vertexAttribPointer(A.m, 3, gl.FLOAT, false, 48, 36);
      if (arrays) gl.drawArrays(gl.TRIANGLES, 0, n); else { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); }
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.6, 0.62, 0.3]);
    const SC = buildScene();
    // water verts carry aM.x = -1 so the shared vertex shader rolls the sea
    for (let k = 0; k < SC.WV.length; k += 12) SC.WV[k + 9] = -1;
    const scene = { tv: buf(SC.TV), ti: buf(SC.TI, gl.ELEMENT_ARRAY_BUFFER), tn: SC.TI.length, wv: buf(SC.WV), wi: buf(SC.WI, gl.ELEMENT_ARRAY_BUFFER), wn: SC.WI.length, rv: buf(new Float32Array(SC.RV)), rn: SC.RV.length / 12, decal: mesh(SC.decal), deco: mesh(SC.deco) };
    const hAt = SC.heightAt;
    root.__rcBuild = { ms: SC.ms, trees: SC.trees, tris: (SC.TI.length + SC.WI.length) / 3 + SC.RV.length / 36 + (SC.decal.length + SC.deco.length) / 27 };
    let vw = 1, vh = 1, dpr = 1, st = null, vis = null, viewer = 0, ui = {}, lastSeq = 0, t = 0, shake = 0;
    const queue = []; let cur2 = null; const over = {}, parts = [], labels = [];
    let baseUI = {}, seqUI = null, seqOn = false, held = false, skipAll = false, seqCam = null; // bot beats (lead), pause and Skip
    const showSeq = s => { seqUI = s; ui = s || baseUI; if (s) seqOn = true; };
    const cam = { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.95, dist: 40, tx: 0, tz: 0 }, maxD: 70 };
    let VP = M.id(), eye = [0, 30, 30]; const fovy = 0.6;
    const clone = o => JSON.parse(JSON.stringify(o));
    const PITCH = [0.5, 0.95, 1.35]; let angle = 1;
    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, [0.80, 0.75, 0.62]); gl.uniform1f(U.uFogN, cam.dist * 0.9); gl.uniform1f(U.uFogF, cam.dist * 2.6); if (U.uDetail) gl.uniform1f(U.uDetail, clamp(1.6 - cam.dist / 40, 0.25, 1));
    }
    function resize() { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; if (!cam.fitted || !cam.touched) fit(true, true); }
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.2, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, 0.5, 400), M.look(e, c, [0, 1, 0])) }; };
    // frame every town (with a little room) for the current turn and tilt
    const BOX = (() => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const t2 of TW) { a = Math.min(a, t2.x); b = Math.max(b, t2.x); c = Math.min(c, t2.z); d = Math.max(d, t2.z); } return [a - 1.2, b + 1.6, c - 1.4, d + 1.2]; })();
    const defaultYaw = () => vw / vh < 0.8 ? -0.42 : 0;
    function fit(instant, resetYaw) {
      if (resetYaw) cam.ty.yaw = defaultYaw();
      const yaw = cam.ty.yaw, pitch = cam.ty.pitch, pts = []; for (const t2 of TW) for (const [dx, dz] of [[-1.1, 0], [1.1, 0], [0, -1.5], [0, 0.9]]) pts.push([t2.x + dx, 0, t2.z + dz]);
      let tx = (BOX[0] + BOX[1]) / 2, tz = (BOX[2] + BOX[3]) / 2, dist = 40;
      const mx = 0.02, myTop = 0.07, myBot = 0.06;
      for (let it = 0; it < 3; it++) {
        let lo = 5, hi = 200; for (let k = 0; k < 30; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) { ok = false; break; } } if (ok) hi = d; else lo = d; }
        dist = hi; const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = M.ap4(V, p), sy = v[1] / v[3]; y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const off = ((y0 + y1) / 2 - (myBot - myTop)) * dist * 0.35; tx -= Math.sin(yaw) * off; tz -= Math.cos(yaw) * off;
      }
      cam.ty.dist = dist; cam.ty.tx = tx; cam.ty.tz = tz; cam.maxD = Math.max(dist * 1.25, 20); if (instant) Object.assign(cam, { dist, tx, tz, yaw: cam.ty.yaw }); cam.fitted = true;
    }
    function updateCam(dt) { const k = 1 - Math.exp(-dt * 7), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k; const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; const s = shake * 0.012; VP = s ? M.mul(M.persp(fovy, vw / vh, 0.5, 400), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]], v.c, [0, 1, 0])) : v.VP; }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function setState(s, view_, uiState) {
      const first = !st || s.gid !== st.gid; st = s; viewer = view_; baseUI = uiState || {}; ui = seqUI || baseUI;
      if (first) { cam.ty.pitch = PITCH[angle]; fit(true, true); }
      if (first || !vis) { vis = clone(st); lastSeq = st.fx.seq || 0; queue.length = 0; cur2 = null; for (const k in over) delete over[k]; return; }
      for (const e of st.fxq || []) if (e.seq > lastSeq) { queue.push(e); lastSeq = e.seq; }
      if (!queue.length && !cur2) vis = clone(st);
    }
    const busy = () => !!cur2 || queue.length > 0;
    // where each army stands in its town (several armies share a town)
    const SLOTS = SC.SLOTS;
    function spot(s, a) {
      const t2 = TW[a.at], here = s.armies.filter(x => x.alive && x.at === a.at && (RC.count(x.u) || x.gen)).sort((p, q) => (p.gen ? 0 : 1) - (q.gen ? 0 : 1) || p.id - q.id), idx = Math.max(0, here.indexOf(a)), sl = SLOTS[a.at];
      const ang = sl[idx % sl.length], r = (a.gen ? 0.66 : 0.5) + Math.floor(idx / sl.length) * 0.3;
      const x = t2.x + Math.cos(ang) * r, z = t2.z + Math.sin(ang) * r; return [x, hAt(x, z), z];
    }
    const townP = i => [TW[i].x, hAt(TW[i].x, TW[i].z), TW[i].z];
    // a route along the roads (or straight, if two towns have no road), as [x, z] points
    function roadRoute(from, path) { let pts = []; let at = from; for (const nx2 of path) { const r = SC.roads[at + '-' + nx2] || [[TW[at].x, TW[at].z], [TW[nx2].x, TW[nx2].z]]; pts = pts.concat(pts.length ? r.slice(1) : r); at = nx2; } return pts; }
    // a sea route between two ports: a path search over the water (past the board's edge, the open sea)
    const SG = (() => { const s2 = 0.2, x0 = X0, z0 = Z0 - 2.4, nxg = Math.ceil((X1 + 2.8 - x0) / s2) + 1, nzg = Math.ceil((Z1 - z0) / s2) + 1, cost = new Float32Array(nxg * nzg);
      for (let j = 0; j < nzg; j++) for (let i = 0; i < nxg; i++) { const x = x0 + i * s2, z = z0 + j * s2, sd = (x > X1 - 0.1 || z < Z0 + 0.1) ? -2 : SC.sdAt(x, z); cost[j * nxg + i] = sd < -0.04 ? 1 + 3 * Math.max(0, 0.7 + sd) : Infinity; }
      return { s: s2, x0, z0, nxg, nzg, cost }; })();
    function offshore(i) { const t2 = TW[i]; let best = [t2.x, t2.z], bd = 1e9; for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; for (const r of [0.5, 0.8, 1.2, 1.7, 2.3]) { const x = t2.x + Math.cos(a) * r, z = t2.z + Math.sin(a) * r, d = SC.sdAt(x, z); if (d < -0.15 && r + d * 0.3 < bd) { bd = r + d * 0.3; best = [x, z]; } } } return best; }
    function seaRoute(from, to) {
      const G = SG, cell = p => { const i = clamp(Math.round((p[0] - G.x0) / G.s), 0, G.nxg - 1), j = clamp(Math.round((p[1] - G.z0) / G.s), 0, G.nzg - 1); let best = -1, bd = 1e9; for (let r = 0; r <= 9 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= G.nxg || b >= G.nzg || G.cost[b * G.nxg + a] === Infinity) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = b * G.nxg + a; } } return best; };
      const a = offshore(from), b = offshore(to), s0 = cell(a), g = cell(b);
      let mid = [];
      if (s0 >= 0 && g >= 0) {
        const N = G.nxg * G.nzg, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), heap = [[0, s0]]; dist[s0] = 0;
        const gx = g % G.nxg, gz = (g / G.nxg) | 0, hh = k => Math.hypot(k % G.nxg - gx, ((k / G.nxg) | 0) - gz);
        const push = it => { heap.push(it); let c = heap.length - 1; while (c > 0) { const p2 = (c - 1) >> 1; if (heap[p2][0] <= heap[c][0]) break; [heap[p2], heap[c]] = [heap[c], heap[p2]]; c = p2; } };
        const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
        const done = new Uint8Array(N); while (heap.length) { const [, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === g) break; const i = k % G.nxg, j = (k / G.nxg) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a2 = i + di, b2 = j + dj; if (a2 < 0 || b2 < 0 || a2 >= G.nxg || b2 >= G.nzg) continue; const n2 = b2 * G.nxg + a2, c = G.cost[n2]; if (c === Infinity) continue; const nd = dist[k] + c * (di && dj ? 1.414 : 1); if (nd < dist[n2]) { dist[n2] = nd; prev[n2] = k; push([nd + hh(n2), n2]); } } }
        let g2 = 0; for (let k = g; k >= 0 && g2++ < 5000; k = prev[k]) { mid.push([G.x0 + (k % G.nxg) * G.s, G.z0 + ((k / G.nxg) | 0) * G.s]); if (k === s0) break; } mid.reverse(); mid = mid.filter((p, i) => i % 3 === 0 || i === mid.length - 1);
      }
      return resample(chaikin([[TW[from].x, TW[from].z], a].concat(mid, [b, [TW[to].x, TW[to].z]]), 3), 0.15);
    }
    function along(pts, u) { let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); } const s = u * L; let i = 1; while (i < pts.length - 1 && acc[i] < s) i++; const a = pts[i - 1], b = pts[i], f = (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
    // ---------- animations ----------
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const step = (dur, tick, end) => ({ dur, tick: tick || (() => { }), end: end || (() => { }) });
    // keep a fight on screen: pan (and zoom in a little) if it would happen off the edge
    function bringIntoView(P) { const p = project(P); if (p && p[0] > vw * 0.12 && p[0] < vw * 0.88 && p[1] > vh * 0.15 && p[1] < vh * 0.75) return; cam.ty.tx = P[0]; cam.ty.tz = P[2]; clampPan(); }
    // Bots are always watchable: before the other side marches, sails or musters, one beat rings the army it picked,
    // then one draws its road or sea lane to the town it is heading for (red if a battle waits there), then it moves.
    // A muster shows a short summary of what joined. Your own moves skip the beats, and so does Fast bots (menu).
    function lead(e) {
      if (skipAll || !(hooks.stepwise && hooks.stepwise())) return [];
      const A = vis.armies[e.army != null ? e.army : -1], side = e.kind === 'muster' ? e.side : A ? A.side : null;
      if (side == null || (hooks.isMine && hooks.isMine(side))) return [];
      const beat = (kind, dur, show, info, P) => { let on = false; return { kind, seq: true, dur, tick: () => { if (on) return; on = true; showSeq(show); if (P) seqView(P); hooks.seq && hooks.seq(Object.assign({ side, e }, info)); if (info.stage !== 'target') hooks.sound && hooks.sound('pick'); }, end: () => showSeq(null) }; };
      if (e.kind === 'muster') { const g = (e.gains || []).filter(x => vis.armies[x.army]); if (!g.length) return []; return [beat('seqMuster', 1.5, { sel: g[0].army }, { stage: 'muster', gains: g, at: e.at }, [townP(e.at)])]; }
      if ((e.kind !== 'march' && e.kind !== 'sail') || !A || !A.alive) return [];
      const to = e.kind === 'sail' ? e.to : e.path[e.path.length - 1], sea = e.kind === 'sail';
      const attack = vis.armies.some(x => x.alive && x.at === to && x.side !== side && (RC.count(x.u) || x.gen));
      const pts = (sea ? seaRoute(e.from, e.to) : roadRoute(e.from, e.path)).map(p => [p[0], sea ? 0.02 : hAt(p[0], p[1]) + 0.04, p[1]]);
      const g = { to, attack, sea }, P0 = spot(vis, A);
      return [beat('seqSelect', 0.8, { sel: A.id }, { stage: 'select', army: A.id, to, attack, sea }, [P0]),
        beat('seqTarget', 1.1, { sel: A.id, targets: [g], route: { g, pts } }, { stage: 'target', army: A.id, to, attack, sea }, [P0, townP(to)])];
    }
    // the camera brings a bot's action into view (closer in on the whole-colonies map), and eases back afterwards
    function seqView(Ps) {
      let spread = 0; for (const P of Ps) for (const Q of Ps) spread = Math.max(spread, Math.hypot(P[0] - Q[0], P[2] - Q[2]));
      const d0 = seqCam ? seqCam.dist : cam.ty.dist, want = clamp(spread * 2 + 14, 16, d0), closer = Math.abs(want - cam.ty.dist) > 2 && want < d0 - 2;
      const off = Ps.some(P => { const p = project(P); return !p || p[0] < vw * 0.1 || p[0] > vw * 0.9 || p[1] < vh * 0.15 || p[1] > vh * 0.78; }); if (!off && !closer) return;
      if (!seqCam) seqCam = { tx: cam.ty.tx, tz: cam.ty.tz, dist: cam.ty.dist }; seqCam.at = null;
      cam.ty.tx = Ps.reduce((s, P) => s + P[0], 0) / Ps.length; cam.ty.tz = Ps.reduce((s, P) => s + P[2], 0) / Ps.length; if (closer) cam.ty.dist = want; clampPan(); seqCam.set = [cam.ty.tx, cam.ty.tz, cam.ty.dist];
    }
    function seqEnd() {
      skipAll = false; seqUI = null; ui = baseUI;
      if (seqCam) seqCam.at = t; // eases back a moment later, unless the bot's next move follows
      if (seqOn) { seqOn = false; hooks.seq && hooks.seq(null); }
    }
    // a tap skips one step of a bot's move; Skip (all) plays the rest of it at once
    function skip(all) { if (all) skipAll = true; if (cur2 && cur2.steps[cur2.i]) cur2.k = Math.max(cur2.k, 1); }
    function begin(e) {
      const L = lead(e), steps = begin0(e, L.length > 0);
      for (const s of steps) s.kind = s.kind || e.kind;
      return L.concat(steps);
    }
    function begin0(e, slow) {
      const A0 = vis.armies[e.army];
      if (e.kind === 'march' || e.kind === 'retreat') {
        if (!A0) return []; const s0 = spot(vis, A0), route = [[s0[0], s0[2]]].concat(roadRoute(e.from != null ? e.from : A0.at, e.path).slice(1)); let lastDust = 0;
        return [step(Math.max(slow ? 1 : 0, 0.6 * e.path.length + 0.2), k => { const q = along(route, ease(k)); over[e.army] = { p: [q.x, hAt(q.x, q.z), q.z], walk: true, face: q.face }; if (t - lastDust > 0.07 && k < 0.97) { lastDust = t; dust([q.x, hAt(q.x, q.z), q.z]); } }, () => { delete over[e.army]; A0.at = e.path[e.path.length - 1]; hooks.sound && hooks.sound('step'); })];
      }
      if (e.kind === 'sail') {
        if (!A0) return []; const route = seaRoute(e.from, e.to); let lastW = 0;
        return [step(1.8, k => { const q = along(route, ease(k)), fade = clamp((X1 + 0.2 - q.x) / 0.8, 0, 1) * clamp((q.z - Z0 + 0.2) / 0.8, 0, 1); over[e.army] = { p: [q.x, 0, q.z], ship: true, face: q.face, fade }; if (t - lastW > 0.05 && fade > 0.5) { lastW = t; wake([q.x, 0.02, q.z]); } }, () => { delete over[e.army]; A0.at = e.to; hooks.sound && hooks.sound('step'); })];
      }
      if (e.kind === 'battle') { const P = townP(e.at); bringIntoView(P); return [step(1.6, k => { if (k > 0.05 && !e._s) { e._s = 1; battleFx(e, P, 1); hooks.sound && hooks.sound('volley'); hooks.battle && hooks.battle(e); } if (k > 0.45 && !e._t) { e._t = 1; battleFx(e, P, 2); hooks.sound && hooks.sound('boom'); shake = 6; } }, () => { for (const a of st.armies) { const v = vis.armies[a.id]; if (v) v.u = clone(a.u); } label(e.result === 'attacker' ? 'Victory!' : 'Repulsed!', P, '#ffd56b'); })]; } // losses show now; who is destroyed or falls back plays next
      if (e.kind === 'card') { if (TW[e.at]) bringIntoView(townP(e.at)); } if (e.kind === 'card') return [step(0.1, null, () => { skirmishFx(e); hooks.card && hooks.card(e); }), step(1.6, null, () => { vis = clone(st); })];
      if (e.kind === 'destroyed') { const P = A0 ? spot(vis, A0) : townP(e.at); return [step(0.9, k => { over[e.army] = { p: P, fall: k }; }, () => { delete over[e.army]; if (A0) A0.alive = false; puff(P, 6, 0.3); label('Destroyed!', P, '#ffb0a0'); hooks.sound && hooks.sound('hit'); hooks.flow && hooks.flow(e); })]; }
      if (e.kind === 'flag') return [step(0.3, null, () => { vis.ctrl[e.at] = e.side; hooks.flow && hooks.flow(e); })];
      // recruits: each town's new troops rise as a label over it, then the screen says it (hooks.flow: toast, counter)
      if (e.kind === 'reinforce') return [step(0.9, k => { if (k > 0.05 && !e._l) { e._l = 1; const by = {}; for (const x of e.adds || []) by[x.at] = (by[x.at] || 0) + x.n; for (const at in by) label('+' + by[at], townP(+at), e.side ? '#ffb4a8' : '#b8d0ff'); hooks.flow && hooks.flow(e); } }, () => { vis = clone(st); })];
      if (e.kind === 'arrive') return [step(0.2, null, () => { vis = clone(st); const A = vis.armies[e.army]; if (A) label('+' + RC.count(A.u), townP(e.at), e.side ? '#ffb4a8' : '#b8d0ff'); hooks.flow && hooks.flow(e); })];
      if (e.kind === 'france' || e.kind === 'muster') return [step(0.2, null, () => { vis = clone(st); if (e.kind === 'france') hooks.flow && hooks.flow(e); })];
      if (e.kind === 'turn' || e.kind === 'over' || e.kind === 'endTurn' || e.kind === 'season') return [step(0.05, null, () => { hooks[e.kind] && hooks[e.kind](e); })];
      return [];
    }
    // ---------- effects (2D sprites over the 3D scene) ----------
    const sprite = (r, g, b, soft) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; };
    const SPR = { smoke: sprite(238, 234, 226, 0.45), dark: sprite(150, 140, 128, 0.4), dust: sprite(196, 172, 128, 0.35), flash: sprite(255, 226, 140, 0.25), foam: sprite(250, 252, 255, 0.3) };
    const wind = [0.18, 0, -0.06];
    function puff(P, n, spread, kind) { for (let i = 0; i < n; i++) parts.push({ spr: kind || 'smoke', p: [P[0] + (Math.random() - 0.5) * spread, P[1] + 0.15 + Math.random() * 0.15, P[2] + (Math.random() - 0.5) * spread], v: [wind[0] + (Math.random() - 0.5) * 0.12, 0.12 + Math.random() * 0.14, wind[2] + (Math.random() - 0.5) * 0.12], life: 2.4 + Math.random() * 1.6, t0: t + Math.random() * 0.3, r: 0.26 + Math.random() * 0.14, grow: 2.4, a: 0.75 }); }
    function flash(P, delay, r) { parts.push({ spr: 'flash', add: 1, p: P, v: [0, 0, 0], life: 0.16, t0: t + delay, r: r || 0.17, grow: 0.3, a: 1 }); parts.push({ spr: 'smoke', p: [P[0], P[1], P[2]], v: [wind[0] + (Math.random() - 0.5) * 0.08, 0.1 + Math.random() * 0.08, wind[2]], life: 2.6 + Math.random() * 1.2, t0: t + delay, r: 0.16, grow: 3.4, a: 0.7 }); }
    function dust(P) { parts.push({ spr: 'dust', p: [P[0] + (Math.random() - 0.5) * 0.3, P[1] + 0.04, P[2] + (Math.random() - 0.5) * 0.3], v: [(Math.random() - 0.5) * 0.1, 0.08, (Math.random() - 0.5) * 0.1], life: 0.9, t0: t, r: 0.1, grow: 2, a: 0.45 }); }
    function wake(P) { parts.push({ spr: 'foam', p: P, v: [0, 0, 0], life: 1.1, t0: t, r: 0.08, grow: 2.5, a: 0.6 }); }
    function volley(P, face, n, delay0) { const cx = Math.sin(face), cz = Math.cos(face); for (let i = 0; i < n; i++) { const s = (Math.random() - 0.5) * 0.6, x = P[0] + cx * 0.2 + cz * s, z = P[2] + cz * 0.2 - cx * s; flash([x, P[1] + 0.28, z], delay0 + i * 0.05 + Math.random() * 0.08); } }
    function arc(a, b, delay) { parts.push({ ball: 1, a, b, v: [0, 0, 0], p: a, life: 0.55, t0: t + delay, r: 0.03, a2: 1 }); parts.push({ spr: 'dark', p: [b[0], b[1] + 0.05, b[2]], v: [0, 0.35, 0], life: 1.3, t0: t + delay + 0.55, r: 0.14, grow: 2.5, a: 0.7 }); parts.push({ spr: 'flash', add: 1, p: [b[0], b[1] + 0.08, b[2]], v: [0, 0, 0], life: 0.2, t0: t + delay + 0.55, r: 0.25, grow: 0.5, a: 1 }); }
    function battleFx(e, P, phase) {
      const here = vis.armies.filter(a => a.alive && a.at === e.at && RC.count(a.u)), spots = here.map(a => ({ a, s: spot(vis, a) }));
      for (const { a, s } of spots) { const foe = spots.find(o => o.a.side !== a.side), face = foe ? Math.atan2(foe.s[0] - s[0], foe.s[2] - s[2]) : 0; volley(s, face, phase === 1 ? 14 : 9, phase === 1 ? 0 : 0.1);
        if (a.u.art && foe) for (let i = 0; i < Math.min(3, a.u.art) * phase; i++) arc([s[0], s[1] + 0.2, s[2]], [foe.s[0] + (Math.random() - 0.5) * 0.5, foe.s[1], foe.s[2] + (Math.random() - 0.5) * 0.5], 0.1 + i * 0.22); }
      if (!spots.length) volley(P, 0, 8, 0);
      if (phase === 2) { puff(P, 22, 1.4); parts.push({ ring: 1, p: [P[0], P[1] + 0.05, P[2]], v: [0, 0, 0], life: 0.6, t0: t, r: 1.4 }); }
    }
    function skirmishFx(e) { const A = vis.armies[e.mover], B = vis.armies[e.stood]; if (!A || !B || !A.alive || !B.alive) return; const a = spot(vis, A), b = spot(vis, B), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; const f = Math.atan2(b[0] - a[0], b[2] - a[2]); volley([a[0] * 0.6 + m[0] * 0.4, a[1], a[2] * 0.6 + m[2] * 0.4], f, 5, 0); volley([b[0] * 0.6 + m[0] * 0.4, b[1], b[2] * 0.6 + m[2] * 0.4], f + Math.PI, 5, 0.25); hooks.sound && hooks.sound('volley'); }
    function label(text, P, col) { labels.push({ text, P, t0: t, col }); }
    // ---------- frame ----------
    let lastT = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; t += dt;
      if (!held) {
        if (!cur2 && queue.length) { const e = queue.shift(); cur2 = { steps: begin(e), i: 0, k: 0, kind: e.kind }; }
        if (cur2) { const s = cur2.steps[cur2.i]; if (!s) { cur2 = null; if (!queue.length) { vis = clone(st); seqEnd(); hooks.idle && hooks.idle(); } } else { cur2.k += dt / (skipAll ? Math.min(s.dur, 0.06) : s.dur); s.tick(Math.min(1, cur2.k)); if (cur2.k >= 1) { s.end(); cur2.i++; cur2.k = 0; } } }
      }
      if (seqCam && seqCam.at != null && !busy() && t - seqCam.at > 1.6) { if (seqCam.set && Math.abs(cam.ty.tx - seqCam.set[0]) < 1e-6 && Math.abs(cam.ty.tz - seqCam.set[1]) < 1e-6 && Math.abs(cam.ty.dist - seqCam.set[2]) < 1e-6) { cam.ty.tx = seqCam.tx; cam.ty.tz = seqCam.tz; cam.ty.dist = seqCam.dist; } seqCam = null; }
      shake = Math.max(0, shake - dt * 20); updateCam(dt); render3D(); render2D(); root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    const FIG = 1.45; // figure scale on the map
    // the miniatures for one army: a based regiment led by a general under his colour, or a garrison in its earthwork
    function armyParts(a, P, face, o) {
      const out = [], base = M.mul(M.T(P[0], P[1], P[2]), M.Ry(face)), add = (m, l, opt) => out.push({ mesh: m, M: M.mul(base, l), opt });
      const fall = o && o.fall || 0, walk = o && o.walk ? t * 10 : 0, fm = m => fall ? M.Rz(fall * 1.5 * (m % 2 ? 1 : -1)) : M.id(), sink = fall ? -fall * 0.1 : 0;
      if (o && o.ship) { const f = o.fade == null ? 1 : o.fade; add(model('ship' + a.side, () => ship(a.side)), M.mul(M.T(0, Math.sin(t * 2) * 0.03, 0), M.mul(M.Rz(Math.sin(t * 1.6) * 0.05), M.S(2.2 * f)))); add(model('flag' + a.side, () => flagModel(a.side, 0.36, 0.24)), M.mul(M.T(0, 0.02 + 1.6 * f, -0.33 * f), M.mul(M.Ry(Math.PI / 2), M.S(f * 1.4))), { flag: 3 }); return out; }
      const kinds = RC.KINDS.filter(k => a.u[k]).sort((p, q) => RC.UNITS[q].lose - RC.UNITS[p].lose);
      const figs = []; for (const k of kinds) for (let n = 0; n < a.u[k]; n++) figs.push(k);
      if (!a.gen) { // garrison
        add(model('redoubt', redoubtModel), M.T(0, sink, 0));
        const shown = figs.slice(0, 3); shown.forEach((k, m) => { const ang = m / Math.max(1, shown.length) * TAU + 0.4, r = shown.length > 1 ? 0.11 : 0, nat = k === 'cav' ? (a.side ? 'reg' : 'cont') : k === 'art' ? (a.side ? 'reg' : 'cont') : k; add(model('s' + nat, () => soldier(nat)), M.mul(M.T(Math.cos(ang) * r, sink, Math.sin(ang) * r), M.mul(fm(m), M.S(FIG * 0.95)))); });
        add(model('pole0.6', () => poleModel(0.6)), M.T(0.2, 0, -0.18)); add(model('pen' + a.side, () => pennantModel(a.side)), M.T(0.2, 0.6, -0.18), { flag: 2 });
        return out;
      }
      const shown = figs.slice(0, 10), front = shown.filter(k => k !== 'art'), guns = shown.filter(k => k === 'art'), cols = Math.min(5, Math.max(1, Math.ceil(front.length / 2)));
      const rows = Math.ceil(front.length / cols), sp = front.some(k => k === 'cav') ? 0.2 : 0.16;
      const rx = Math.max(0.36, cols * sp / 2 + 0.16 + (guns.length ? 0.16 : 0)), rz = 0.26 + rows * 0.1;
      add(model('base' + a.side, () => baseModel(a.side)), M.mul(M.T(0, -0.035 + sink, -0.08), M.S(rx, 1, rz)), { base: 1 });
      front.forEach((k, m) => {
        const r = Math.floor(m / cols), c = m % cols, rowN = Math.min(cols, front.length - r * cols), x = (c - (rowN - 1) / 2) * sp + (r % 2 ? sp * 0.25 : 0), z = -0.02 - r * 0.2, bob = Math.abs(Math.sin(walk + m * 1.7)) * 0.02;
        const nat = k === 'cav' ? (a.side ? 'reg' : 'cont') : k;
        if (k === 'cav') add(model('cav' + nat + a.side, () => rider(nat, false, a.side)), M.mul(M.T(x, bob + 0.012 + sink, z), M.mul(fm(m), M.S(FIG * 0.85))));
        else add(model('s' + nat, () => soldier(nat)), M.mul(M.T(x, bob + 0.012 + sink, z), M.mul(fm(m), M.S(FIG))));
      });
      guns.forEach((k, m) => { const x = (m % 2 ? -1 : 1) * (cols * sp / 2 + 0.14), z = -0.05 - Math.floor(m / 2) * 0.24; add(model('can', cannon), M.mul(M.T(x, 0.012 + sink, z), M.mul(fm(m), M.S(FIG)))); });
      add(model('gen' + a.side, () => rider(a.side ? 'reg' : 'cont', true, a.side)), M.mul(M.T(0, Math.abs(Math.sin(walk)) * 0.02 + 0.012 + sink, 0.2), M.mul(fm(9), M.S(FIG * 1.18))));
      const fx = -Math.min(0.3, cols * sp / 2) - 0.02;
      add(model('pole1.0', () => poleModel(1.0)), M.mul(M.T(fx, 0.01 + sink, 0.05), fm(3)));
      add(model('flag' + a.side, () => flagModel(a.side, 0.36, 0.24)), M.mul(M.T(fx, 0.75 + sink, 0.05), fm(3)), { flag: 1 + a.id * 0.37 });
      return out;
    }
    let drawn = [];
    const pathCache = { key: null, list: [] };
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const P of [PO, PT, PW]) { cur = null; use(P); }
      drawGrid(PT, scene.tv, scene.ti, scene.tn);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -3); draw(scene.decal); gl.disable(gl.POLYGON_OFFSET_FILL);
      draw(scene.deco);
      // town colours
      if (vis) for (const tw of TW) { const c = vis.ctrl[tw.i]; if (c !== 0 && c !== 1) continue; const f = SC.flagSpot[tw.i], s = f[3]; draw(model('tpole', () => poleModel(0.5)), M.mul(M.T(f[0], f[1], f[2]), M.S(s))); draw(model('flag' + c, () => flagModel(c, 0.36, 0.24)), M.mul(M.T(f[0], f[1] + 0.34 * s, f[2]), M.S(s * 0.55)), null, { flag: 2 + tw.i * 0.71 }); }
      drawn = [];
      if (vis) for (const a of vis.armies) {
        const o = over[a.id]; if (!a.alive && !o) continue; if (!RC.count(a.u) && !a.gen) continue;
        const P = o && o.p ? o.p : spot(vis, a);
        let face = o && o.face != null ? o.face : facing(a, P);
        const ps = armyParts(a, P, face, o), spent = st && st.turn === a.side && a.moved && st.phase === 'play', sel = ui.sel === a.id;
        for (const m of ps) draw(m.mesh, m.M, m.opt && m.opt.base && sel ? [1.35, 1.25, 0.9, 1] : spent ? [0.7, 0.7, 0.7, 1] : null, m.opt);
        drawn.push({ a, P, ps, o });
      }
      // water over the sea bed and the rivers
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawGrid(PW, scene.wv, scene.wi, scene.wn);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); drawGrid(PW, scene.rv, null, scene.rn, true);
      // shadows for the troops (one darkening per pixel, through the stencil)
      gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.polygonOffset(-1, -2);
      for (const d of drawn) if (!(d.o && d.o.ship)) for (const m of d.ps) if (!(m.opt && m.opt.base)) draw(m.mesh, M.mul(SHADOW(d.P[1] + 0.022), m.M), [0.08, 0.06, 0.03, 0.32], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      // the selected army: a turning gold ring under its stand
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      if (ui.sel != null && vis && vis.armies[ui.sel] && vis.armies[ui.sel].alive && !over[ui.sel]) { const P = spot(vis, vis.armies[ui.sel]); draw(model('dring', () => ringModel(0.62, 0.74, true)), M.mul(M.T(P[0], P[1] + 0.03, P[2]), M.mul(M.Ry(t * 0.8), M.S(1 + pulse * 0.04))), [1, 0.85, 0.35, 0.95], { unlit: true }); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // where it can go: bold rings drawn over everything
      if (ui.targets && ui.targets.length) {
        gl.disable(gl.DEPTH_TEST); const ring = model('ring', () => ringModel(0.6, 0.78)), blob = model('blob', blobModel);
        for (const g of ui.targets) { const P = townP(g.to), c = g.attack ? [1, 0.3, 0.22] : g.sea ? [0.45, 0.78, 1] : [1, 0.82, 0.3]; draw(blob, M.mul(M.T(P[0], P[1] + 0.05, P[2]), M.S(0.78)), c.concat(0.1 + 0.06 * pulse), { unlit: true }); draw(ring, M.mul(M.T(P[0], P[1] + 0.05, P[2]), M.S(1 + 0.08 * pulse)), c.concat(0.9), { unlit: true }); }
        gl.enable(gl.DEPTH_TEST);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function facing(a, P) { const foe = vis.armies.find(x => x.alive && x.at === a.at && x.side !== a.side && (RC.count(x.u) || x.gen)); if (foe) { const Q = spot(vis, foe); return Math.atan2(Q[0] - P[0], Q[2] - P[2]); } return cam.yaw + (a.side ? 0.45 : -0.45); }
    // ---------- labels, badges, paths, effects ----------
    const hits = [], intentPts = {}; let vignette = null;
    const SIDE_COL = ['#2c56a8', '#c0262c'], SIDE_DK = ['#1b3a78', '#861a1e'];
    function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    const placed = []; const overlaps = (r, pad) => placed.some(q => r[0] < q[2] + pad && r[2] > q[0] - pad && r[1] < q[3] + pad && r[3] > q[1] - pad);
    function marchPaths() {
      if (ui.route) return [ui.route]; // a bot's chosen road, drawn during its beat
      const key = st && ui.sel != null ? st.gid + ':' + (st.fx && st.fx.seq) + ':' + ui.sel + ':' + (ui.targets || []).length : null;
      if (key === pathCache.key) return pathCache.list; pathCache.key = key; pathCache.list = [];
      if (!key || !ui.targets) return pathCache.list;
      const A = st.armies[ui.sel]; if (!A) return pathCache.list; let mt = null; try { mt = RC.marchTargets(st, A); } catch (err) { mt = null; }
      for (const g of ui.targets) { let pts; if (g.sea) pts = seaRoute(A.at, g.to); else { const path = mt && mt.get(g.to) || [g.to]; pts = roadRoute(A.at, path); } pathCache.list.push({ g, pts: pts.map(p => [p[0], g.sea ? 0.02 : hAt(p[0], p[1]) + 0.04, p[1]]) }); }
      return pathCache.list;
    }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0; placed.length = 0;
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.48, Math.min(vw, vh) * 0.35, vw / 2, vh * 0.48, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(30,18,6,0)'); vignette.addColorStop(1, 'rgba(30,18,6,0.38)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      if (!st || !vis) return;
      ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // paths for the selected army
      const paths = marchPaths(), pulse = 0.5 + 0.5 * Math.sin(t * 5);
      for (const { g, pts } of paths) {
        const col = g.attack ? '#ff5a43' : g.sea ? '#7cc4ff' : '#ffd25a'; const sp = pts.map(project).filter(Boolean); if (sp.length < 2) continue;
        ctx.beginPath(); sp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.setLineDash([]); ctx.strokeStyle = 'rgba(30,20,8,.55)'; ctx.lineWidth = 6; ctx.stroke();
        ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = col; ctx.lineWidth = 3.2; ctx.stroke(); ctx.setLineDash([]);
        const e = sp[sp.length - 1], b = sp[Math.max(0, sp.length - 4)];
        const ang = Math.atan2(e[1] - b[1], e[0] - b[0]); ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-9, -7); ctx.lineTo(-9, 7); ctx.closePath(); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(30,20,8,.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill(); ctx.restore();
      }
      // intents: where an enemy army will likely go next turn, a dashed arrow in its side's colour
      for (const it of ui.intents || []) {
        const k = it.from + ':' + it.to + ':' + (it.sea ? 1 : 0) + ':' + (it.path || []).join('-');
        if (!intentPts[k]) intentPts[k] = (it.sea ? seaRoute(it.from, it.to) : roadRoute(it.from, it.path || [it.to])).map(p => [p[0], it.sea ? 0.02 : hAt(p[0], p[1]) + 0.05, p[1]]);
        const sp = intentPts[k].map(project).filter(Boolean); if (sp.length < 2) continue; const col = it.side ? '#e0483a' : '#5d8ee8';
        ctx.beginPath(); sp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.setLineDash([]); ctx.strokeStyle = 'rgba(30,20,8,.6)'; ctx.lineWidth = 7; ctx.stroke();
        ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 22; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.stroke(); ctx.setLineDash([]);
        const e = sp[sp.length - 1], b = sp[Math.max(0, sp.length - 4)], ang = Math.atan2(e[1] - b[1], e[0] - b[0]);
        ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-12, -9); ctx.lineTo(-12, 9); ctx.closePath(); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(30,20,8,.75)'; ctx.lineWidth = 2; ctx.stroke(); ctx.fill(); ctx.restore();
        if (it.attack) { ctx.font = '800 16px "Barlow Semi Condensed", Arial'; ctx.fillStyle = '#fff6dc'; ctx.strokeStyle = 'rgba(30,20,8,.85)'; ctx.lineWidth = 3; ctx.strokeText('⚔', e[0], e[1] - 16); ctx.fillText('⚔', e[0], e[1] - 16); }
      }
      // target markers above the towns
      for (const g of ui.targets || []) { const P = townP(g.to), p = project([P[0], P[1] + 0.9, P[2]]); if (!p) continue; const y = p[1] - 6 - pulse * 5, col = g.attack ? '#d93a2b' : g.sea ? '#2f7fcf' : '#c99a2e', r = 13;
        ctx.beginPath(); ctx.moveTo(p[0], y + r + 9); ctx.lineTo(p[0] - 7, y + r - 2); ctx.lineTo(p[0] + 7, y + r - 2); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
        ctx.beginPath(); ctx.arc(p[0], y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '800 15px "Barlow Semi Condensed", Arial'; ctx.fillText(g.attack ? '⚔' : g.sea ? '⚓' : '➜', p[0], y + 1); placed.push([p[0] - r, y - r, p[0] + r, y + r + 9]); }
      // army badges: the selected and ready armies first, garrisons last
      const order = drawn.filter(d => !(d.o && d.o.fall)).map(d => ({ d, pri: ui.sel === d.a.id ? 0 : d.a.gen ? (d.a.side === viewer && !d.a.moved ? 1 : 2) : 3 })).sort((p, q) => p.pri - q.pri);
      const badges = [];
      for (const { d } of order) {
        const a = d.a, n = RC.count(a.u), foot = project(d.P), top = project([d.P[0], d.P[1] + (a.gen ? 1.15 : 0.6), d.P[2]]); if (!top || !foot) continue;
        if (!a.gen) { const r = clamp(foot[2] * 0.2, 8, 11), y = top[1]; const box = [top[0] - r, y - r, top[0] + r, y + r]; badges.push({ kind: 'gar', a, d, x: top[0], y, r, box, foot }); placed.push(box); continue; }
        const fs = clamp(foot[2] * 0.36, 12, 15), name = RC.GENERALS[a.gen].name; ctx.font = `800 ${fs}px "Barlow Semi Condensed", Arial`;
        const cw = fs * 1.75, w = cw + ctx.measureText(name).width + 12, h = fs * 1.6; let x = top[0], y = top[1], box = null, compact = false;
        if (foot[2] >= 15) for (const dy of [0, -h - 3]) { const b = [x - w / 2, y + dy - h / 2, x + w / 2, y + dy + h / 2]; if (!overlaps(b, 2)) { box = b; y += dy; break; } }
        if (!box) { compact = true; const r = fs * 0.95; box = [x - r, y - r, x + r, y + r]; for (const dx of [0, 2 * r + 3, -2 * r - 3]) { const b = [x + dx - r, y - r, x + dx + r, y + r]; if (!overlaps(b, 1)) { box = b; x += dx; break; } } }
        placed.push(box); badges.push({ kind: 'gen', a, d, x, y, w, h, fs, cw, name, n, box, compact, foot });
      }
      // town names: key cities, then busy towns, then the rest if there's room
      const busyT = new Set(); for (const a of vis.armies) if (a.alive && (RC.count(a.u) || a.gen)) busyT.add(a.at); for (const g of ui.targets || []) busyT.add(g.to);
      const towns = TW.map(tw => ({ tw, pri: tw.key ? 0 : busyT.has(tw.i) ? 1 : 2 })).sort((p, q) => p.pri - q.pri);
      for (const { tw, pri } of towns) {
        const P = townP(tw.i), p0 = project(P); if (!p0) continue; const p = [p0[0], p0[1] + clamp(p0[2] * 0.5, 12, 30), p0[2], p0[3]];
        if (pri === 2 && p[2] < 22) continue;
        const c = vis.ctrl[tw.i], fs = clamp(p[2] * 0.4, 11, 16) * (tw.key ? 1.12 : 1);
        ctx.font = tw.key ? `400 ${fs * 1.12}px "IM Fell English SC", "IM Fell English", Georgia, serif` : `700 ${fs}px "Barlow Semi Condensed", Arial`;
        const txt = tw.name, tw2 = ctx.measureText(txt).width, mark = fs * 0.9, w = tw2 + mark + 4, x0 = p[0] - w / 2; let y = p[1];
        let box = [x0 - 2, y - fs * 0.62, x0 + w + 2, y + fs * 0.62];
        if (overlaps(box, 1)) { if (pri === 2) continue; const b2 = [box[0], box[1] + fs * 1.2, box[2], box[3] + fs * 1.2]; if (!overlaps(b2, 1)) { box = b2; y += fs * 1.2; } else if (pri === 1) continue; }
        placed.push(box);
        const tx = x0 + mark + 4 + tw2 / 2;
        ctx.lineWidth = 3.6; ctx.strokeStyle = 'rgba(246,238,216,.92)'; ctx.strokeText(txt, tx, y + 0.5); ctx.fillStyle = '#2b2117'; ctx.fillText(txt, tx, y + 0.5);
        const mx = x0 + mark / 2 + 1, col = c === 0 ? SIDE_COL[0] : c === 1 ? SIDE_COL[1] : '#8a7a5c';
        if (tw.key) { ctx.font = `800 ${fs * 1.05}px Arial`; ctx.lineWidth = 3; ctx.strokeText('★', mx, y); ctx.fillStyle = col; ctx.fillText('★', mx, y); }
        else { ctx.beginPath(); ctx.arc(mx, y, fs * 0.26, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
        if (tw.fort) { ctx.font = `700 ${fs * 0.7}px Arial`; ctx.fillStyle = 'rgba(43,33,23,.7)'; }
        hits.push({ kind: 'town', id: tw.i, x0: box[0], x1: box[2], y0: box[1] - 3, y1: box[3] + 3, d: p[3] + 0.5 });
      }
      // sea names, if there's room
      for (const s of MAP.SEAS) { const p = project([s.x, 0, s.z]); if (!p) continue; const fs = clamp(p[2] * 0.36, 11, 15); ctx.font = `italic 400 ${fs}px "IM Fell English", Georgia, serif`; const txt = s.name + (st.french.joined && st.french.arrive <= st.round && st.french.fleet === s.id ? ' · French fleet' : ''), w = ctx.measureText(txt).width; const box = [p[0] - w / 2, p[1] - fs / 2, p[0] + w / 2, p[1] + fs / 2]; if (overlaps(box, 2)) continue; placed.push(box); ctx.fillStyle = 'rgba(226,240,246,.78)'; ctx.fillText(txt, p[0], p[1]); }
      // draw the badges last so they sit on top
      for (const b of badges) {
        const a = b.a, spent = st.turn === a.side && a.moved && st.phase === 'play';
        ctx.globalAlpha = spent ? 0.7 : 1;
        ctx.strokeStyle = 'rgba(30,20,8,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x, b.kind === 'gar' ? b.y + b.r : b.y + (b.compact ? b.fs * 0.95 : b.h / 2)); ctx.lineTo(b.foot[0], b.foot[1] - 4); ctx.stroke();
        if (b.kind === 'gar') {
          ctx.beginPath(); ctx.moveTo(b.x - b.r, b.y - b.r * 0.9); ctx.lineTo(b.x + b.r, b.y - b.r * 0.9); ctx.lineTo(b.x + b.r, b.y + b.r * 0.1); ctx.quadraticCurveTo(b.x + b.r * 0.8, b.y + b.r * 0.8, b.x, b.y + b.r * 1.15); ctx.quadraticCurveTo(b.x - b.r * 0.8, b.y + b.r * 0.8, b.x - b.r, b.y + b.r * 0.1); ctx.closePath();
          ctx.fillStyle = SIDE_COL[a.side]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#f4ead0'; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = `800 ${b.r * 1.3}px "Barlow Semi Condensed", Arial`; ctx.fillText(RC.count(a.u), b.x, b.y + 0.5);
          hits.push({ kind: 'army', id: a.id, x0: b.x - b.r - 4, x1: b.x + b.r + 4, y0: b.y - b.r - 4, y1: b.foot[1] + 4, d: b.foot[3] });
        } else if (b.compact) {
          const r = b.fs * 0.95; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fillStyle = SIDE_COL[a.side]; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = ui.sel === a.id ? '#ffd25a' : '#f4ead0'; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = `800 ${b.fs}px "Barlow Semi Condensed", Arial`; ctx.fillText(b.n, b.x, b.y + 0.5);
          hits.push({ kind: 'army', id: a.id, x0: b.x - r - 3, x1: b.x + r + 3, y0: b.y - r - 3, y1: Math.max(b.y + r, b.foot[1]) + 3, d: b.foot[3] });
        } else {
          const x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, sel = ui.sel === a.id;
          if (sel) { ctx.shadowColor = 'rgba(255,210,90,.95)'; ctx.shadowBlur = 12 + pulse * 6; }
          rr(x0, y0, b.w, b.h, b.h / 2); ctx.fillStyle = a.side === viewer ? '#fff6d8' : '#f2e8cc'; ctx.fill(); ctx.shadowBlur = 0;
          ctx.lineWidth = sel ? 3 : 2; ctx.strokeStyle = sel ? '#e2a92c' : SIDE_DK[a.side]; ctx.stroke();
          rr(x0, y0, b.cw, b.h, b.h / 2); ctx.fillStyle = SIDE_COL[a.side]; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = `800 ${b.fs * 1.05}px "Barlow Semi Condensed", Arial`; ctx.fillText(b.n, x0 + b.cw / 2, b.y + 0.5);
          ctx.fillStyle = '#2a1c0c'; ctx.font = `800 ${b.fs}px "Barlow Semi Condensed", Arial`; ctx.textAlign = 'left'; ctx.fillText(b.name, x0 + b.cw + 5, b.y + 0.5); ctx.textAlign = 'center';
          if (a.side === viewer && st.turn === viewer && st.phase === 'play' && !a.moved && st.moves > 0) { ctx.beginPath(); ctx.arc(x0 + b.w - 1, y0 + 1, 5 + pulse * 1.2, 0, TAU); ctx.fillStyle = '#e8b53a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff6d8'; ctx.stroke(); }
          hits.push({ kind: 'army', id: a.id, x0: Math.min(x0, b.foot[0] - b.foot[2] * 0.5), x1: Math.max(x0 + b.w, b.foot[0] + b.foot[2] * 0.5), y0: y0 - 2, y1: b.foot[1] + b.foot[2] * 0.2, d: b.foot[3] });
        }
        ctx.globalAlpha = 1;
      }
      // smoke, flashes, cannon balls
      for (let n = parts.length - 1; n >= 0; n--) {
        const q = parts[n], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(n, 1); continue; } if (a < 0) continue; const tt = t - q.t0;
        if (q.ball) { const u = a, x = q.a[0] + (q.b[0] - q.a[0]) * u, z = q.a[2] + (q.b[2] - q.a[2]) * u, y = q.a[1] + (q.b[1] - q.a[1]) * u + Math.sin(u * Math.PI) * 0.9; const p = project([x, y, z]); if (!p) continue; ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.8, 0.035 * p[2]), 0, TAU); ctx.fill(); continue; }
        if (q.ring) { const p = project(q.p); if (!p) continue; ctx.strokeStyle = `rgba(255,240,200,${0.6 * (1 - a)})`; ctx.lineWidth = 3 * (1 - a) + 1; ctx.beginPath(); ctx.ellipse(p[0], p[1], q.r * p[2] * a, q.r * p[2] * a * 0.45, 0, 0, TAU); ctx.stroke(); continue; }
        const p = project([q.p[0] + q.v[0] * tt, q.p[1] + q.v[1] * tt, q.p[2] + q.v[2] * tt]); if (!p) continue;
        const r = Math.max(2, q.r * p[2] * (1 + a * q.grow)), al = q.a * (q.add ? 1 - a : Math.min(1, a * 6) * (1 - a));
        if (q.add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(SPR[q.spr], p[0] - r, p[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      for (let n = labels.length - 1; n >= 0; n--) {
        const l = labels[n], a = (t - l.t0) / 2; if (a >= 1) { labels.splice(n, 1); continue; } const p = project([l.P[0], l.P[1] + 1.7, l.P[2]]); if (!p) continue; const y = p[1] - a * 26;
        ctx.globalAlpha = a < 0.8 ? Math.min(1, a * 8) : (1 - a) / 0.2; ctx.font = '400 22px "IM Fell English SC", Georgia, serif'; const w = ctx.measureText(l.text).width + 26, h = 32;
        ctx.beginPath(); ctx.moveTo(p[0] - w / 2 - 10, y - h / 2); ctx.lineTo(p[0] + w / 2 + 10, y - h / 2); ctx.lineTo(p[0] + w / 2 + 2, y); ctx.lineTo(p[0] + w / 2 + 10, y + h / 2); ctx.lineTo(p[0] - w / 2 - 10, y + h / 2); ctx.lineTo(p[0] - w / 2 - 2, y); ctx.closePath();
        ctx.fillStyle = 'rgba(52,32,14,.92)'; ctx.fill(); ctx.strokeStyle = '#c79a3a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1;
      }
    }
    // ---------- input ----------
    function hit(sx, sy) { let best = null; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) { const pri = b.kind === 'army' ? 0 : 1; if (!best || pri < best.pri || (pri === best.pri && b.d < best.d)) best = Object.assign({ pri }, b); } if (best) return { kind: best.kind, id: best.id }; let bt = null, bd = 60; for (const tw of TW) { const p = project(townP(tw.i)); if (!p) continue; const d = Math.hypot(p[0] - sx, p[1] - sy); if (d < bd) { bd = d; bt = tw.i; } } return bt != null ? { kind: 'town', id: bt } : null; }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const clampPan = () => { cam.ty.tx = clamp(cam.ty.tx, X0 + 1, X1 - 1); cam.ty.tz = clamp(cam.ty.tz, Z0 + 1, Z1 - 1); };
    const zoomTo = d => { cam.touched = true; cam.ty.dist = clamp(d, 4.5, cam.maxD); };
    const panBy = (dx, dy) => { cam.touched = true; const s = cam.dist * 0.0018 * (700 / Math.max(400, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); ov.setPointerCapture(e.pointerId); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, h: hit(sx, sy), moved: false, pan: e.button === 2 || e.shiftKey, ts: e.timeStamp }; });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / d); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (!down.pan && down.h && down.h.kind === 'army' && hooks.dragStart) down.drag = hooks.dragStart(down.h); } if (down.drag) hooks.dragOver && hooks.dragOver(hit(sx, sy)); else if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.touched = true; cam.ty.yaw -= dx * 0.007; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.004, 0.32, 1.42); } } down.lx = sx; down.ly = sy; return; }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hit(sx, sy), sx, sy);
    });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const [sx, sy] = local(e), h = hit(sx, sy), d = down; down = null; if (!d) return; if (d.drag) return hooks.drop && hooks.drop(h);
      // a long press (half a second or more, by the events' own times) looks without acting
      if (!d.moved && d.h && hooks.look && e.timeStamp - d.ts >= 500 && !(seqOn && cur2)) return hooks.look(d.h, d.x, d.y);
      if (!d.moved) { if (seqOn && cur2) return skip(false); hooks.onTap && hooks.onTap(h, sx, sy); } });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; if (down && down.drag && hooks.drop) hooks.drop(null); down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    return { setState, busy, resize, hitAt: hit, skip, hold: b => { held = !!b; }, get held() { return held; }, debugKind: () => (cur2 && cur2.steps[cur2.i] ? cur2.steps[cur2.i].kind : null), get angle() { return angle; }, setAngle: a => { cam.touched = true; angle = a; cam.ty.pitch = PITCH[a]; }, rotate: d => { cam.touched = true; cam.ty.yaw += d; }, zoom: f => zoomTo(cam.ty.dist / f), fit: () => fit(false, true),
      focus: i => { cam.touched = true; cam.ty.tx = TW[i].x; cam.ty.tz = TW[i].z; clampPan(); cam.ty.dist = Math.min(cam.ty.dist, 18); }, townScreen: i => project(townP(i)), _debug: { seaRoute, roadRoute, spot: a => spot(vis, a), over, vis: () => vis, drawn: () => drawn, busy, parts: () => parts.length, kind: () => cur2 && cur2.kind } };
  }
  root.RCRender = { Renderer, COATS };
})(typeof window !== 'undefined' ? window : globalThis);
