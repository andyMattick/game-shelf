/* Spirit of '76: the battlefield in real 3D (WebGL 1, no libraries).
 * A painted diorama on a lamplit war table: one continuous low-poly landscape (hills slope, rivers cut channels with
 * banks, colours blend between hexes) inside a walnut frame, with a hex grid drawn on it. Crafted woods, colonial
 * houses, dry-stone walls that join up, earthwork redoubts and plank bridges. Regiments are painted miniatures on
 * bases rimmed in their side's colour: line infantry in a rank, skirmishers loose and kneeling, militia in mixed
 * homespun, dragoons on horses with raised sabres, guns with crews, officers with a colour that waves.
 * Light: warm key sun, cool sky fill, rim light, baked contact shading, planar stencil shadows and soft blob shadows,
 * a lamp pool that fades the table into the dark. Labels, badges, dice and smoke sit on a 2D layer on top.
 * Drag to orbit (rotate and tilt), pinch or wheel to zoom, two fingers or right-drag to pan.
 * Same API as the old renderer: SVRender.Renderer(canvas, hooks). Style rules: README.md, "Visual style". */
(function (root) {
  'use strict';
  const SV = root.SV, RND = root.SVRender, TAU = Math.PI * 2;
  const W = SV.W, H = SV.H;
  // ---------- small matrix kit (column-major) ----------
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    look(e, c, u) {
      const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
    },
    T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    Ry: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    Rx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    Rz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    S: (x, y, z) => [x, 0, 0, 0, 0, y == null ? x : y, 0, 0, 0, 0, z == null ? x : z, 0, 0, 0, 0, 1],
    ap(m, p) { const [x, y, z] = p; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
    ap4(m, p) { const [x, y, z] = p; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s], lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // value noise for paint variation
  const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, s = t => t * t * (3 - 2 * t), a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1), su = s(u), sv = s(v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.3 + 7.1, y * 2.3 + 3.7) * 0.3 + vnoise(x * 5.3 + 1.3, y * 5.3 + 9.2) * 0.15;

  // ---------- palette (see README, "Visual style") ----------
  const PAL = {
    grass: hex('#7f9c45'), grassDry: hex('#9aa456'), grassLush: hex('#6b8c3a'), wood: hex('#4f6b2e'), hill: hex('#a0a75c'), town: hex('#8a9150'),
    earth: hex('#8d7149'), marsh: hex('#5f7646'), bank: hex('#8a7552'), bed: hex('#34463c'), fordBed: hex('#8a7a56'),
    road: hex('#ad9265'), roadEdge: hex('#8d7a55'), stone: hex('#9a978c'), table: hex('#5e3f25'), frame: hex('#4a2c18'), frameTop: hex('#6a4426'),
    brass: hex('#c9a04a'), water: hex('#1c4a56'), pool: hex('#2c4a42'), back: [0.085, 0.06, 0.04]
  };
  const SIDE_COL = RND.SIDE_COL, SIDE_RGB = SIDE_COL.map(hex);
  const SIDE_DARK = [hex('#1b3a78'), hex('#7c1418')];
  // world layout
  const HT = { '.': 0.1, w: 0.11, h: 0.36, t: 0.1, r: -0.15, f: -0.07, b: -0.15, s: 0.1, R: 0.4, m: 0.055 };
  const WATER_Y = -0.03, TABLE_Y = -0.42, FX = 6.95, FZ = 4.22, FW = 0.55, FTOP = 0.25;
  const wet = t => t === 'r' || t === 'f' || t === 'b';
  const posOf = (c, r) => [c + (r & 1 ? 0.5 : 0) - (W - 0.5) / 2, r * 0.866 - (H - 1) * 0.866 / 2];
  const wc = i => { const [c, r] = SV.cr(i); return posOf(c, r); };
  const standOf = t => t === 'b' ? 0.125 : t === 'f' ? WATER_Y - 0.012 : t === 'r' ? WATER_Y : HT[t] != null ? HT[t] : 0.1;
  const topOf = (st, i) => standOf(st.map[i]);
  const HR = 0.57735, INNER = 0.58; // hex corner radius; the flat inner part of a hex
  const ringDir = j => { const a = (-90 + 30 * j) * Math.PI / 180, r = j & 1 ? 0.5 : HR; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const DIRS = Array.from({ length: 12 }, (_, j) => ringDir(j));
  const LIGHT = norm([-0.5, 0.78, 0.36]);
  const US = 1.12; // regiments are modelled a little small and scaled up to fill the hex
  const WIND = -0.25; // flags stream toward +x, a little toward +z (a Ry angle)

  // ---------- mesh builder: triangles with flat normals and vertex colours, under a transform stack ----------
  function Builder() {
    const d = [], stack = [M.id()];
    const top = () => stack[stack.length - 1];
    const b = {
      data: d, cf: null,
      push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) {
        const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A)));
        let ca = col, cb = c2 || col, cc = c3 || col;
        if (b.cf) { ca = b.cf(A, ca); cb = b.cf(B, cb); cc = b.cf(C, cc); }
        d.push(A[0], A[1], A[2], n[0], n[1], n[2], ca[0], ca[1], ca[2], B[0], B[1], B[2], n[0], n[1], n[2], cb[0], cb[1], cb[2], C[0], C[1], C[2], n[0], n[1], n[2], cc[0], cc[1], cc[2]);
      },
      quad(a, bb, c, dd, col, c2, c3, c4) { b.tri(a, bb, c, col, c2, c3); b.tri(a, c, dd, col, c3, c4); },
      box(x, y, z, w, h, dp, col, colTop) {
        const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2, ct = colTop || shade(col, 1.06);
        b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct);
        b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
        b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
        b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
        b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
        b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6));
      },
      // a frustum of a box from y to y+h
      taper(x, y, z, w0, d0, w1, d1, h, col, colTop) {
        const P = (w, dd, yy) => [[x - w / 2, yy, z + dd / 2], [x + w / 2, yy, z + dd / 2], [x + w / 2, yy, z - dd / 2], [x - w / 2, yy, z - dd / 2]];
        const A = P(w0, d0, y), B = P(w1, d1, y + h);
        for (let k = 0; k < 4; k++) b.quad(A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], col);
        b.quad(B[0], B[1], B[2], B[3], colTop || col); b.quad(A[3], A[2], A[1], A[0], shade(col, 0.7));
      },
      // a square prism from point a to point c (limbs, belts, muskets), tapering
      seg(a, c, w0, d0, w1, d1, col, col2) {
        const Y = norm(sub(c, a)), ref = Math.abs(Y[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], X = norm(cross(ref, Y)), Z = cross(X, Y);
        const ring = (o, w, dd) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => add(o, add(scl(X, w * sx / 2), scl(Z, dd * sz / 2))));
        const A = ring(a, w0, d0), B = ring(c, w1, d1 == null ? w1 : d1);
        for (let k = 0; k < 4; k++) b.quad(A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], col, col, col2 || col, col2 || col);
        b.quad(B[0], B[1], B[2], B[3], col2 || col); b.quad(A[3], A[2], A[1], A[0], col);
      },
      // a round prism from a to c
      cylSeg(a, c, r0, r1, n, col, capCol) {
        const Y = norm(sub(c, a)), ref = Math.abs(Y[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], X = norm(cross(ref, Y)), Z = cross(X, Y);
        const pt = (o, r, k) => { const t = k / n * TAU; return add(o, add(scl(X, Math.cos(t) * r), scl(Z, Math.sin(t) * r))); };
        for (let k = 0; k < n; k++) {
          const a0 = pt(a, r0, k), a1 = pt(a, r0, k + 1), c0 = pt(c, r1, k), c1 = pt(c, r1, k + 1);
          b.quad(a0, a1, c1, c0, col); b.tri(c, c0, c1, capCol || col); b.tri(a, a1, a0, capCol || col);
        }
      },
      // vertical cylinder / cone from y to y+h
      cyl(x, y, z, r, h, seg, col, rTop, colTop) {
        const rt = rTop == null ? r : rTop;
        for (let k = 0; k < seg; k++) {
          const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU;
          const p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
          const q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt];
          if (rt > 0) { b.quad(p1, p0, q0, q1, col); b.tri([x, y + h, z], q1, q0, colTop || shade(col, 1.06)); } else b.tri(p1, p0, q0, col);
        }
      },
      ball(x, y, z, r, col, seg, rings) {
        seg = seg || 6; rings = rings || 4;
        const P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r];
        for (let i = 0; i < rings; i++) {
          const t0 = i / rings * Math.PI, t1 = (i + 1) / rings * Math.PI;
          for (let k = 0; k < seg; k++) {
            const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU;
            if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col);
            else if (i === rings - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col);
            else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col);
          }
        }
      },
      ell(x, y, z, rx, ry, rz, col, seg, rings) { b.push(M.T(x, y, z)).push(M.S(rx, ry, rz)); b.ball(0, 0, 0, 1, col, seg, rings); b.pop().pop(); }
    };
    return b;
  }
  // darken a mesh toward its feet (cheap ambient occlusion at the contact)
  function bakeAO(data, y0, y1, lo) { for (let k = 0; k < data.length; k += 9) { const f = lo + (1 - lo) * smooth(y0, y1, data[k + 1]); data[k + 6] *= f; data[k + 7] *= f; data[k + 8] *= f; } return data; }
  // flatten triangles onto the plane y = h along the light (static shadows)
  function projectShadow(data, h, out) {
    const a = LIGHT[0] / LIGHT[1], c = LIGHT[2] / LIGHT[1];
    for (let k = 0; k < data.length; k += 9) { const y = data[k + 1]; out.push(data[k] - a * (y - h), h, data[k + 2] - c * (y - h), 0, 1, 0, 0, 0, 0); }
  }
  // a soft round shadow: colour.r carries the alpha
  function blob(out, x, y, z, rx, rz, a, rot) {
    const n = 12, cs = Math.cos(rot || 0), sn = Math.sin(rot || 0), P = (k, f) => { const t = k / n * TAU, u = Math.cos(t) * rx * f, v = Math.sin(t) * rz * f; return [x + u * cs - v * sn, y, z + u * sn + v * cs]; };
    for (let k = 0; k < n; k++) {
      const i0 = P(k, 0.55), i1 = P(k + 1, 0.55), o0 = P(k, 1), o1 = P(k + 1, 1);
      out.push(x, y, z, 0, 1, 0, a, 0, 0, ...i1, 0, 1, 0, a * 0.8, 0, 0, ...i0, 0, 1, 0, a * 0.8, 0, 0);
      out.push(...i0, 0, 1, 0, a * 0.8, 0, 0, ...i1, 0, 1, 0, a * 0.8, 0, 0, ...o1, 0, 1, 0, 0, 0, 0);
      out.push(...i0, 0, 1, 0, a * 0.8, 0, 0, ...o1, 0, 1, 0, 0, 0, 0, ...o0, 0, 1, 0, 0, 0, 0);
    }
  }

  // ---------- the field: one continuous landscape over the hexes ----------
  function buildScene(st) {
    const B = Builder(), Wt = Builder(), shadow = [], blobs = [], grid = [], cells = [];
    let seed = (st.gid ^ 0x5bd1e995) | 0; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // every hex plus a ring of make-believe hexes under the frame, so the land runs on to the edge
    const all = [], byCR = new Map(), byPos = new Map(), pkey = (x, z) => Math.round(x * 4) + ',' + Math.round(z / 0.1443375673); // exact hex-lattice index of centres, corners and edge midpoints
    for (let r = -1; r <= H; r++) for (let c = -1; c <= W; c++) {
      const real = c >= 0 && r >= 0 && c < W && r < H, cc = clamp(c, 0, W - 1), rr = clamp(r, 0, H - 1);
      let t = st.map[rr * W + cc];
      if (!real) t = ({ w: '.', t: '.', s: '.', R: 'h', b: 'r', f: 'r' })[t] || t;
      const [x, z] = posOf(c, r), h = real ? HT[t] : Math.min(HT[t], 0.2);
      const cell = { c, r, x, z, t, h, real, i: real ? r * W + c : -1 };
      all.push(cell); byCR.set(c + ',' + r, cell); byPos.set(pkey(x, z), cell);
    }
    const nb = (cell, j) => byPos.get(pkey(cell.x + DIRS[j][0] * 2, cell.z + DIRS[j][1] * 2)); // j odd: the neighbour across that edge
    const baseCol = (t, x, z) => {
      const n = fbm(x * 1.1, z * 1.1), n2 = vnoise(x * 0.45 + 30, z * 0.45 + 11);
      let c;
      if (t === 'w') c = mix(PAL.wood, hex('#5e5a2c'), vnoise(x * 3, z * 3) * 0.45);
      else if (t === 'h') c = mix(PAL.hill, PAL.grassDry, n2 * 0.6);
      else if (t === 't') c = mix(PAL.town, PAL.grass, 0.35);
      else if (t === 'R') c = PAL.earth;
      else if (t === 'm') c = mix(PAL.marsh, hex('#4e5f3c'), n);
      else if (t === 'r' || t === 'b') c = PAL.bed;
      else if (t === 'f') c = PAL.fordBed;
      else c = mix(mix(PAL.grassLush, PAL.grass, n2), PAL.grassDry, smooth(0.55, 0.9, n2) * 0.5);
      return shade(c, 0.86 + 0.28 * n);
    };
    // the outer ring of every hex is shared with its neighbours: heights and colours average there
    const shared = new Map();
    for (const cell of all) for (let j = 0; j < 12; j++) {
      const x = cell.x + DIRS[j][0], z = cell.z + DIRS[j][1], k = pkey(x, z);
      let s = shared.get(k); if (!s) shared.set(k, s = { x, z, h: 0, n: 0, col: [0, 0, 0], wet: false, cells: [] });
      s.h += cell.h; s.n++; const cc = baseCol(cell.t, x, z); s.col[0] += cc[0]; s.col[1] += cc[1]; s.col[2] += cc[2]; if (wet(cell.t)) s.wet = true; s.cells.push(cell);
    }
    for (const s of shared.values()) {
      s.h /= s.n; s.col = s.col.map(v => v / s.n);
      if (!s.wet && s.cells.every(c => c.t !== 'R')) s.h += (hash2(Math.round(s.x * 50), Math.round(s.z * 50)) - 0.5) * 0.014;
      if (s.wet && s.h > WATER_Y - 0.05) s.col = mix(s.col, PAL.bank, smooth(WATER_Y - 0.05, WATER_Y + 0.02, s.h) * 0.8 + 0.1);
      if (s.wet && s.h < WATER_Y - 0.03) s.col = mix(s.col, PAL.bed, 0.6);
      s.x = clamp(s.x, -FX - 0.2, FX + 0.2); s.z = clamp(s.z, -FZ - 0.2, FZ + 0.2);
    }
    const outer = (cell, j) => shared.get(pkey(cell.x + DIRS[j][0], cell.z + DIRS[j][1]));
    // a point on the surface of a hex, along ring direction j, at fraction f of the way out (0 centre, 1 edge)
    const surf = (cell, j, f) => {
      const o = outer(cell, j), ix = cell.x + DIRS[j][0] * INNER, iz = cell.z + DIRS[j][1] * INNER;
      if (f <= INNER) return [cell.x + DIRS[j][0] * f, cell.h, cell.z + DIRS[j][1] * f];
      const u = (f - INNER) / (1 - INNER); return [ix + (o.x - ix) * u, cell.h + (o.h - cell.h) * u, iz + (o.z - iz) * u];
    };
    // height anywhere inside a hex (interpolating between ring directions)
    const heightIn = (cell, x, z) => {
      const dx = x - cell.x, dz = z - cell.z, a = Math.atan2(dz, dx) * 180 / Math.PI + 90, jf = ((a / 30) % 12 + 12) % 12, j0 = Math.floor(jf), u = jf - j0;
      const rr = Math.hypot(dx, dz), R0 = Math.hypot(DIRS[j0][0], DIRS[j0][1]), f = rr / R0;
      const h0 = surf(cell, j0, Math.min(1, f))[1], h1 = surf(cell, (j0 + 1) % 12, Math.min(1, f))[1];
      return h0 + (h1 - h0) * u;
    };
    // terrain
    for (const cell of all) {
      const C = [cell.x, cell.h, cell.z], cc = baseCol(cell.t, cell.x, cell.z);
      const I = DIRS.map(d => [cell.x + d[0] * INNER, cell.h, cell.z + d[1] * INNER]);
      const IC = I.map(p => baseCol(cell.t, p[0], p[2]));
      for (let j = 0; j < 12; j++) {
        const j1 = (j + 1) % 12, o0 = outer(cell, j), o1 = outer(cell, j1), O0 = [o0.x, o0.h, o0.z], O1 = [o1.x, o1.h, o1.z];
        B.tri(C, I[j1], I[j], cc, IC[j1], IC[j]);
        B.tri(I[j], I[j1], O1, IC[j], IC[j1], o1.col); B.tri(I[j], O1, O0, IC[j], o1.col, o0.col);
      }
    }
    // the landscape is smooth-shaded (normals averaged where triangles meet); slopes turn drier and browner
    {
      const D = B.data, acc = new Map(), k3 = (k) => Math.round(D[k] * 1000) + ',' + Math.round(D[k + 2] * 1000) + ',' + Math.round(D[k + 1] * 1000);
      for (let k = 0; k < D.length; k += 9) { const f = D[k + 4] < 0 ? -1 : 1, key = k3(k); let a = acc.get(key); if (!a) acc.set(key, a = [0, 0, 0]); a[0] += D[k + 3] * f; a[1] += D[k + 4] * f; a[2] += D[k + 5] * f; }
      for (let k = 0; k < D.length; k += 9) { const n = norm(acc.get(k3(k))); D[k + 3] = n[0]; D[k + 4] = n[1]; D[k + 5] = n[2]; const sl = smooth(0.97, 0.72, n[1]) * 0.45; if (sl > 0) { const c = mix([D[k + 6], D[k + 7], D[k + 8]], hex('#8e8450'), sl); D[k + 6] = c[0]; D[k + 7] = c[1]; D[k + 8] = c[2]; } }
    }
    // grid lines: a thin dark strip just inside each playable hex
    const G = Builder(); const gcol = [1, 1, 1];
    for (const cell of all) {
      if (!cell.real || cell.t === 'r') continue;
      for (let j = 0; j < 12; j++) {
        const j1 = (j + 1) % 12;
        const a0 = surf(cell, j, 1), a1 = surf(cell, j1, 1), b0 = surf(cell, j, 0.935), b1 = surf(cell, j1, 0.935);
        if (wet(cell.t)) { const y = standOf(cell.t) + 0.016; a0[1] = a1[1] = b0[1] = b1[1] = y; }
        G.quad(a0, a1, b1, b0, gcol);
      }
    }
    grid.push(...G.data);
    // per-hex highlight geometry: a fill and an edge, kept in one buffer and drawn by range
    const HL = Builder(), hlRange = {};
    for (const cell of all) {
      if (!cell.real) continue;
      const y0 = wet(cell.t) ? standOf(cell.t) + 0.02 : null, P = (j, f) => { const p = surf(cell, j, f); if (y0 != null) p[1] = y0; return p; };
      const start = HL.data.length / 9;
      for (let j = 0; j < 12; j++) { const j1 = (j + 1) % 12, C = [cell.x, y0 != null ? y0 : cell.h, cell.z]; HL.tri(C, P(j1, INNER), P(j, INNER), gcol); HL.quad(P(j, INNER), P(j1, INNER), P(j1, 0.95), P(j, 0.95), gcol); }
      const mid = HL.data.length / 9;
      for (let j = 0; j < 12; j++) { const j1 = (j + 1) % 12; HL.quad(P(j, 0.8), P(j1, 0.8), P(j1, 0.96), P(j, 0.96), gcol); }
      hlRange[cell.i] = { fill: [start, mid - start], edge: [mid, HL.data.length / 9 - mid] };
    }
    // ---- decorations: each also casts a shadow on its own hex ----
    const tuft = (b, x, y, z, col) => { for (let k = 0; k < 4; k++) { const a = rnd() * TAU, l = 0.025 + rnd() * 0.025, lx = Math.cos(a) * 0.014, lz = Math.sin(a) * 0.014; b.tri([x - lz * 0.5, y, z + lx * 0.5], [x + lz * 0.5, y, z - lx * 0.5], [x + lx, y + l, z + lz], shade(col, 0.92), shade(col, 0.92), shade(col, 1.25)); } };
    const tree = (b, x, y, z, s, conifer) => {
      const g0 = conifer ? mix(hex('#2a4a30'), hex('#33553a'), rnd()) : mix(hex('#3d6a2c'), hex('#5a7e30'), rnd()), autumn = !conifer && rnd() < 0.12 ? hex('#8a7a2c') : null, g = autumn ? mix(g0, autumn, 0.5) : g0;
      b.cf = (p, c) => c.length === 4 ? c : shade(c, 0.72 + 0.5 * clamp((p[1] - y) / (0.5 * s), 0, 1));
      b.push(M.T(x, y, z)).push(M.Ry(rnd() * TAU)).push(M.S(s));
      b.cyl(0, 0, 0, 0.022, 0.16, 5, hex('#4a3320'), 0.013);
      if (conifer) { b.cyl(0, 0.08, 0, 0.12, 0.17, 7, g, 0); b.cyl(0, 0.17, 0, 0.095, 0.16, 7, shade(g, 1.05), 0); b.cyl(0, 0.26, 0, 0.065, 0.15, 7, shade(g, 1.1), 0); }
      else { b.ell(0, 0.24, 0, 0.12, 0.1, 0.12, g, 7, 4); b.ell(0.05, 0.3, 0.03, 0.085, 0.08, 0.085, shade(g, 1.06), 6, 4); b.ell(-0.05, 0.27, -0.04, 0.08, 0.075, 0.08, shade(g, 0.95), 6, 4); }
      b.pop().pop().pop(); b.cf = null;
      blob(blobs, x, y + 0.004, z, 0.16 * s, 0.16 * s, 0.4);
    };
    const house = (b, x, y, z, rot, big) => {
      const kinds = [['#ece4d0', '#4e3a30'], ['#a8543c', '#3e3a38'], ['#c9b48a', '#5a4438'], ['#8e8a80', '#4a3a32'], ['#e0d6b8', '#6a3a2a']], [wc0, rc0] = kinds[Math.floor(rnd() * kinds.length)];
      const wall = hex(big ? '#b0a48a' : wc0), roof = hex(big ? '#3e3a38' : rc0), w = big ? 0.36 : 0.22 + rnd() * 0.05, dpt = big ? 0.22 : 0.15, hh = big ? 0.17 : 0.11 + rnd() * 0.03, rh = big ? 0.1 : 0.08;
      b.push(M.T(x, y, z)).push(M.Ry(rot));
      b.box(0, hh / 2, 0, w, hh, dpt, wall, wall);
      const e = 0.025, r0 = [-w / 2 - e, hh - 0.005, dpt / 2 + e], r1 = [w / 2 + e, hh - 0.005, dpt / 2 + e], r2 = [w / 2 + e, hh + rh, 0], r3 = [-w / 2 - e, hh + rh, 0];
      b.quad(r0, r1, r2, r3, roof); b.quad([w / 2 + e, hh - 0.005, -dpt / 2 - e], [-w / 2 - e, hh - 0.005, -dpt / 2 - e], r3, r2, shade(roof, 0.9));
      b.tri([w / 2, hh, dpt / 2], [w / 2, hh, -dpt / 2], [w / 2, hh + rh, 0], wall); b.tri([-w / 2, hh, -dpt / 2], [-w / 2, hh, dpt / 2], [-w / 2, hh + rh, 0], wall);
      const brick = hex('#7a3a2a');
      b.box(w / 2 - 0.03, hh + rh * 0.7, 0, 0.04, rh * 1.1, 0.05, brick); if (big || rnd() < 0.5) b.box(-w / 2 + 0.03, hh + rh * 0.7, 0, 0.04, rh * 1.1, 0.05, brick);
      const pane = hex('#2a2620'), sash = hex('#f2ead8'), nw = big ? 4 : 2;
      for (const s of [1, -1]) for (let k = 0; k < nw; k++) {
        const wx = (k - (nw - 1) / 2) * (w / (nw + 0.3)); if (s === 1 && !big && Math.abs(wx) < 0.02) continue;
        b.box(wx, hh * 0.62, s * (dpt / 2 + 0.002), 0.036, 0.046, 0.004, sash); b.box(wx, hh * 0.62, s * (dpt / 2 + 0.004), 0.026, 0.036, 0.003, pane);
      }
      b.box(0, 0.035, dpt / 2 + 0.003, 0.034, 0.07, 0.005, hex('#4a2e1e'));
      if (big) { b.box(0, hh + rh + 0.03, 0, 0.07, 0.07, 0.07, hex('#efe8d8')); b.cyl(0, hh + rh + 0.065, 0, 0.045, 0.07, 6, hex('#5a6a6a'), 0); }
      b.pop().pop();
      blob(blobs, x, y + 0.004, z, w * 0.75, dpt * 0.95, 0.42, -rot);
    };
    const ROADS = new Set(['t', 'b']);
    for (const cell of all) {
      if (!cell.real) continue;
      const { x, z, h, t } = cell, deco = Builder();
      const free = (minR, maxR) => { const a = rnd() * TAU, r = minR + rnd() * (maxR - minR); const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; return [px, heightIn(cell, px, pz), pz]; };
      if (t === 'w') {
        const n = 6 + Math.floor(rnd() * 3), a0 = rnd() * TAU;
        for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU + (rnd() - 0.5) * 0.5, r = 0.33 + rnd() * 0.17, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; tree(deco, px, heightIn(cell, px, pz), pz, 0.95 + rnd() * 0.45, rnd() < 0.35); }
        for (let k = 0; k < 3; k++) { const p = free(0.1, 0.45); deco.ell(p[0], p[1] + 0.02, p[2], 0.05, 0.035, 0.05, hex('#3f6630'), 6, 3); }
        for (let k = 0; k < 4; k++) { const p = free(0, 0.5); tuft(B, p[0], p[1], p[2], hex('#6e8a3c')); }
      }
      if (t === 't') {
        // roads to neighbouring town hexes and bridges, and one road out
        const links = []; for (let j = 1; j < 12; j += 2) { const n2 = nb(cell, j); if (n2 && n2.real && ROADS.has(n2.t)) links.push(j); }
        if (links.length < 2) { const opts = [1, 3, 5, 7, 9, 11].filter(j => { const n2 = nb(cell, j); return n2 && n2.real && !wet(n2.t) && !links.includes(j); }); if (opts.length) links.push(opts[Math.floor(rnd() * opts.length)]); }
        const rp = (j, f, side) => { const p = surf(cell, j, f), d = DIRS[j], l = Math.hypot(d[0], d[1]); return [p[0] - d[1] / l * side, p[1] + 0.005, p[2] + d[0] / l * side]; };
        for (const j of links) for (const [s0, s1, col] of [[-0.075, -0.05, PAL.roadEdge], [-0.05, 0.05, PAL.road], [0.05, 0.075, PAL.roadEdge]]) for (let k = 0; k < 4; k++) { const f0 = k / 4, f1 = (k + 1) / 4; B.quad(rp(j, f0, s0), rp(j, f1, s0), rp(j, f1, s1), rp(j, f0, s1), shade(col, 0.95 + rnd() * 0.1)); }
        B.cyl(x, h + 0.004, z, 0.09, 0.002, 10, PAL.road);
        const objHere = SV.SCENARIOS[st.bi].obj.some(o => o.hex && SV.idx(o.hex[0], o.hex[1]) === cell.i);
        let slots = [0, 2, 4, 6, 8, 10].filter(j => !links.includes((j + 1) % 12) && !links.includes((j + 11) % 12)); // corner slots clear of the roads
        if (slots.length < 2) slots = [0, 2, 4, 6, 8, 10].filter(j => !(links.includes((j + 1) % 12) && links.includes((j + 11) % 12)));
        const want = Math.min(slots.length, 2 + Math.floor(rnd() * 2));
        for (let k = 0; k < want; k++) {
          const j = slots.splice(Math.floor(rnd() * slots.length), 1)[0], d = DIRS[j], big = objHere && k === 0;
          const px = x + d[0] * (big ? 0.66 : 0.72), pz = z + d[1] * (big ? 0.66 : 0.72);
          house(deco, px, heightIn(cell, px, pz), pz, -Math.atan2(d[1], d[0]) + Math.PI / 2, big);
        }
        if (slots.length && rnd() < 0.7) { const j = slots[0], d = DIRS[j], px = x + d[0] * 0.72, pz = z + d[1] * 0.72; tree(deco, px, heightIn(cell, px, pz), pz, 0.8, false); }
      }
      if (t === 's') {
        // dry-stone walls run from hex to hex
        const links = []; for (let j = 1; j < 12; j += 2) { const n2 = nb(cell, j); if (n2 && n2.real && n2.t === 's') links.push(j); }
        if (links.length === 0) { const j = [1, 3, 5][Math.floor(rnd() * 3)]; links.push(j, (j + 6) % 12); }
        else if (links.length === 1) links.push((links[0] + 6) % 12);
        for (const j of links) {
          const n = 9;
          for (let k = 0; k < n; k++) {
            const f = (k + 0.5) / n, p = surf(cell, j, f * 0.5 / Math.hypot(DIRS[j][0], DIRS[j][1]) * 1.0);
            const d = DIRS[j], ang = -Math.atan2(d[1], d[0]);
            deco.push(M.T(p[0], p[1], p[2])).push(M.Ry(ang));
            const sc = shade(PAL.stone, 0.75 + rnd() * 0.35);
            deco.box((rnd() - 0.5) * 0.01, 0.022, (rnd() - 0.5) * 0.012, 0.058, 0.044, 0.06, sc);
            deco.box((rnd() - 0.5) * 0.015, 0.06, (rnd() - 0.5) * 0.01, 0.05, 0.036, 0.048, shade(sc, 0.95 + rnd() * 0.15));
            if (rnd() < 0.4) deco.box(0, 0.086, 0, 0.04, 0.02, 0.04, mix(sc, hex('#7a8a5a'), 0.4));
            deco.pop().pop();
          }
        }
        for (let k = 0; k < 5; k++) { const p = free(0.1, 0.5); tuft(B, p[0], p[1], p[2], hex('#86a04a')); }
      }
      if (t === 'R') {
        // an earthwork: a raised parapet ring with sharpened stakes and gabions
        const earth = PAL.earth, sod = hex('#7a8a48');
        for (let j = 0; j < 12; j++) {
          const j1 = (j + 1) % 12;
          const P = (jj, f, dy) => { const p = surf(cell, jj, f); p[1] += dy; return p; };
          const ib = [P(j, 0.62, 0), P(j1, 0.62, 0)], it = [P(j, 0.68, 0.11), P(j1, 0.68, 0.11)], ot = [P(j, 0.8, 0.1), P(j1, 0.8, 0.1)], ob = [P(j, 0.97, 0), P(j1, 0.97, 0)];
          B.quad(ib[0], ib[1], it[1], it[0], shade(earth, 0.85)); B.quad(it[0], it[1], ot[1], ot[0], shade(earth, 1.05)); B.quad(ot[0], ot[1], ob[1], ob[0], mix(earth, sod, 0.6));
          if (j % 2 === 0) for (let s = 0; s < 2; s++) { const p = P(j, 0.88, 0.04), d = DIRS[j], l = Math.hypot(d[0], d[1]), dx = d[0] / l, dz = d[1] / l, o = (s - 0.5) * 0.08, q = [p[0] - dz * o, p[1], p[2] + dx * o]; deco.seg(q, [q[0] + dx * 0.11, q[1] + 0.07, q[2] + dz * 0.11], 0.014, 0.014, 0.002, 0.002, hex('#c8b48a')); }
          if (j % 4 === 1) { const p = P(j, 0.74, 0.11); deco.cyl(p[0], p[1], p[2], 0.035, 0.06, 7, hex('#8a7448'), 0.035, hex('#6e5a38')); }
        }
        B.cyl(x, h + 0.003, z, 0.3, 0.002, 10, shade(earth, 0.9));
      }
      if (t === 'h') { if (rnd() < 0.7) { const p = free(0.2, 0.55); deco.ell(p[0], p[1] + 0.02, p[2], 0.05 + rnd() * 0.03, 0.035, 0.045, shade(PAL.stone, 0.8 + rnd() * 0.2), 5, 3); } for (let k = 0; k < 4; k++) { const p = free(0.05, 0.7); tuft(B, p[0], p[1], p[2], hex('#b4b866')); } }
      if (t === '.') { for (let k = 0; k < 4; k++) { const p = free(0.05, 0.6); tuft(B, p[0], p[1], p[2], hex('#9ab650')); } if (rnd() < 0.25) { const p = free(0.3, 0.55); deco.ell(p[0], p[1] + 0.025, p[2], 0.06, 0.045, 0.05, hex('#4f7a32'), 6, 3); blob(blobs, p[0], p[1] + 0.004, p[2], 0.08, 0.07, 0.3); } if (rnd() < 0.3) { const fc = rnd() < 0.5 ? hex('#e8d86a') : rnd() < 0.5 ? hex('#f2efe6') : hex('#c98ab8'); for (let k = 0; k < 7; k++) { const p = free(0.1, 0.6), y = p[1] + 0.004; for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; B.tri([p[0], y, p[2]], [p[0] + Math.cos(a + 0.35) * 0.011, y, p[2] + Math.sin(a + 0.35) * 0.011], [p[0] + Math.cos(a - 0.35) * 0.011, y, p[2] + Math.sin(a - 0.35) * 0.011], fc); } } } }
      if (t === 'm') {
        for (let k = 0; k < 3; k++) { const p = free(0.05, 0.4), r = 0.08 + rnd() * 0.08; for (let q = 0; q < 9; q++) { const a0 = q / 9 * TAU, a1 = (q + 1) / 9 * TAU, rr0 = r * (0.8 + 0.4 * hash2(k, q)), rr1 = r * (0.8 + 0.4 * hash2(k, q + 1)); Wt.tri([p[0], p[1] + 0.006, p[2]], [p[0] + Math.cos(a1) * rr1, p[1] + 0.006, p[2] + Math.sin(a1) * rr1], [p[0] + Math.cos(a0) * rr0, p[1] + 0.006, p[2] + Math.sin(a0) * rr0], PAL.pool); } }
        for (let k = 0; k < 9; k++) { const p = free(0.1, 0.6), col = rnd() < 0.5 ? hex('#6e7a3a') : hex('#9a9050'); for (let q = 0; q < 4; q++) { const a = rnd() * TAU, l = 0.08 + rnd() * 0.07; deco.tri([p[0] - 0.006, p[1], p[2]], [p[0] + 0.006, p[1], p[2]], [p[0] + Math.cos(a) * 0.03, p[1] + l, p[2] + Math.sin(a) * 0.03], shade(col, 0.8), shade(col, 0.8), shade(col, 1.2)); } }
      }
      if (t === 'f') { for (let k = 0; k < 9; k++) { const p = free(0.05, 0.5); deco.ell(p[0], WATER_Y - 0.01, p[2], 0.03 + rnd() * 0.03, 0.03, 0.025 + rnd() * 0.02, shade(PAL.stone, 0.7 + rnd() * 0.3), 5, 3); } }
      if (t === 'b') {
        // a plank bridge across the river, on the axis with the most land at both ends
        let best = 1, bs = -1; for (const j of [1, 3, 5]) { const a = nb(cell, j), c2 = nb(cell, j + 6), s = (a && !wet(a.t) ? 2 : a && a.t === 'b' ? 1 : 0) + (c2 && !wet(c2.t) ? 2 : c2 && c2.t === 'b' ? 1 : 0) + (j === 3 ? -0.5 : 0); if (s > bs) { bs = s; best = j; } }
        const d = DIRS[best], ang = Math.atan2(d[1], d[0]), wood = hex('#7a5a34'), dark = hex('#4a3420'), y0 = standOf('b');
        deco.push(M.T(x, 0, z)).push(M.Ry(-ang));
        for (let k = -7; k <= 7; k++) deco.box(k * 0.045, y0 - 0.012, 0, 0.04, 0.024, 0.34, shade(wood, 0.85 + 0.3 * rnd()));
        for (const s of [-1, 1]) { deco.box(0, y0 + 0.07, s * 0.165, 0.7, 0.018, 0.018, dark); for (let k = -3; k <= 3; k++) deco.box(k * 0.1, y0 + 0.03, s * 0.165, 0.02, 0.08, 0.02, dark); for (const k of [-0.22, 0.22]) deco.box(k, (y0 + HT.b) / 2 - 0.02, s * 0.15, 0.04, y0 - HT.b + 0.04, 0.04, dark); }
        deco.pop().pop();
      }
      bakeAO(deco.data, h - 0.02, h + 0.14, 0.6);
      B.data.push(...deco.data); projectShadow(deco.data, (wet(t) ? WATER_Y : h) + 0.005, shadow);
    }
    // water: one sheet over the board, the river channels show through it
    Wt.quad([-FX, WATER_Y, -FZ], [FX, WATER_Y, -FZ], [FX, WATER_Y, FZ], [-FX, WATER_Y, FZ], PAL.water);
    // ---- the frame, the table and a few things left on it ----
    const T = Builder();
    const prof = [[-0.02, -0.25, 'wood2'], [-0.02, FTOP - 0.06, 'brass'], [0.03, FTOP, 'top'], [FW - 0.1, FTOP, 'top'], [FW, FTOP - 0.07, 'wood'], [FW, TABLE_Y + 0.1, 'wood2'], [FW + 0.06, TABLE_Y + 0.07, 'wood2'], [FW + 0.06, TABLE_Y, 'wood2']];
    const corner = (o, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]][k].map((s, q) => q === 0 ? s * (FX + o) : s * (FZ + o));
    for (let p = 0; p < prof.length - 1; p++) {
      const [oa, ya] = prof[p], [ob, yb, kind] = prof[p + 1];
      for (let s = 0; s < 4; s++) {
        const A0 = corner(oa, s), A1 = corner(oa, (s + 1) % 4), B0 = corner(ob, s), B1 = corner(ob, (s + 1) % 4), N = 26;
        for (let k = 0; k < N; k++) {
          const f0 = k / N, f1 = (k + 1) / N, L = (a, b2, f) => [a[0] + (b2[0] - a[0]) * f, a[1] + (b2[1] - a[1]) * f];
          const a0 = L(A0, A1, f0), a1 = L(A0, A1, f1), b0 = L(B0, B1, f0), b1 = L(B0, B1, f1);
          const g = (f) => { const u = (s % 2 ? a0[1] : a0[0]) + f; return 0.8 + 0.3 * vnoise(u * 0.9 + s * 17, p * 3.1) + 0.12 * Math.sin(u * 7 + vnoise(u, s) * 4); };
          const base = kind === 'brass' ? PAL.brass : kind === 'top' ? PAL.frameTop : PAL.frame;
          const c0 = kind === 'brass' ? base : shade(base, g(0)), c1 = kind === 'brass' ? base : shade(base, g(1 / N * 26));
          T.quad([a0[0], ya, a0[1]], [a1[0], ya, a1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]], c0, c1, c1, c0);
        }
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = sx * (FX + FW / 2), cz = sz * (FZ + FW / 2); T.box(cx, FTOP + 0.006, cz, 0.36, 0.012, 0.36, PAL.brass, shade(PAL.brass, 1.1)); T.cyl(cx, FTOP + 0.012, cz, 0.06, 0.012, 8, shade(PAL.brass, 0.8)); }
    for (const sz of [-1, 1]) T.box(0, FTOP - 0.17, sz * (FZ + FW + 0.003), 1.1, 0.14, 0.008, PAL.brass, PAL.brass);
    // the table: oak planks, darker close to the frame
    const PW = 1.05, X0 = -26, X1 = 26, step = 1.6;
    const sdf = (x, z) => { const qx = Math.abs(x) - (FX + FW + 0.06), qz = Math.abs(z) - (FZ + FW + 0.06); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0); };
    for (let pz = -20; pz < 20; pz += PW) {
      const tint = 0.82 + hash2(Math.round(pz * 10), 5) * 0.3, rows = [pz, pz + 0.025, pz + PW - 0.025, pz + PW];
      for (let x = X0; x < X1; x += step) for (let r = 0; r < 3; r++) {
        const zz0 = rows[r], zz1 = rows[r + 1], edge = r !== 1;
        const col = (xx, zz) => { const sh = sdf(xx - LIGHT[0] * 0.5, zz - LIGHT[2] * 0.5), ao = 0.35 + 0.65 * smooth(-0.05, 1.4, sh) * (0.75 + 0.25 * smooth(0, 0.3, sdf(xx, zz))); const g = 0.85 + 0.3 * vnoise(xx * 0.7, zz * 9 + pz) + 0.1 * Math.sin(xx * 2.3 + zz * 30); return shade(PAL.table, tint * g * ao * (edge ? 0.62 : 1)); };
        T.quad([x, TABLE_Y, zz0], [x + step, TABLE_Y, zz0], [x + step, TABLE_Y, zz1], [x, TABLE_Y, zz1], col(x, zz0), col(x + step, zz0), col(x + step, zz1), col(x, zz1));
      }
    }
    // props: a rolled map, an inkwell and quill on a sheet of orders, a spare tricorne, a compass, dice
    const props = Builder(), Y0 = TABLE_Y, ZB = FZ + FW;
    props.push(M.T(-3.6, Y0 + 0.2, ZB + 1.45)).push(M.Ry(0.22));
    props.cylSeg([-1.15, 0, 0], [1.15, 0, 0], 0.2, 0.2, 14, hex('#e6d6ac'), hex('#c4aa78'));
    props.cylSeg([-0.12, 0, 0], [0.12, 0, 0], 0.212, 0.212, 14, hex('#8e2a22'));
    props.pop().pop();
    props.push(M.T(3.4, Y0 + 0.002, ZB + 1.3)).push(M.Ry(-0.18));
    props.quad([-0.8, 0, -0.55], [0.8, 0, -0.55], [0.8, 0, 0.55], [-0.8, 0, 0.55], hex('#eadfc0'));
    for (let k = 0; k < 7; k++) props.quad([-0.62, 0.002, -0.38 + k * 0.11], [0.3 + hash2(k, 3) * 0.3, 0.002, -0.38 + k * 0.11], [0.3 + hash2(k, 3) * 0.3, 0.002, -0.365 + k * 0.11], [-0.62, 0.002, -0.365 + k * 0.11], hex('#4a3a2a'));
    props.pop().pop();
    props.push(M.T(4.55, Y0, ZB + 1.05));
    props.taper(0, 0, 0, 0.42, 0.42, 0.36, 0.36, 0.26, hex('#1d2a36'), hex('#2c3c4a')); props.cyl(0, 0.26, 0, 0.11, 0.06, 10, PAL.brass); props.cyl(0, 0.32, 0, 0.08, 0.012, 10, hex('#111111'));
    props.seg([0.02, 0.28, 0.02], [-0.5, 1.15, -0.25], 0.014, 0.014, 0.008, 0.008, hex('#d8d0bc'));
    for (let k = 0; k < 10; k++) { const f = 0.3 + k * 0.07, p = lerp3([0.02, 0.28, 0.02], [-0.5, 1.15, -0.25], f), w = 0.09 * Math.sin(Math.PI * (k + 1) / 11); props.quad(p, lerp3([0.02, 0.28, 0.02], [-0.5, 1.15, -0.25], f + 0.07), add(lerp3([0.02, 0.28, 0.02], [-0.5, 1.15, -0.25], f + 0.07), [w * 0.8, 0, -w * 0.5]), add(p, [w * 0.8, 0, -w * 0.5]), shade(hex('#f1ebde'), 0.9 + k * 0.012)); }
    props.pop();
    props.push(M.T(-4.4, Y0, -ZB - 1.55)).push(M.Ry(0.5)).push(M.S(5.5)); hat(props, 'tricorne', 0, hex('#1b1712'), hex('#d8b65a'), 0); props.pop().pop().pop();
    props.push(M.T(-1.2, Y0, -ZB - 1.75)).push(M.Ry(0.4)); props.cyl(0, 0, 0, 0.42, 0.09, 18, PAL.brass, null, shade(PAL.brass, 0.8)); props.cyl(0, 0.09, 0, 0.36, 0.004, 18, hex('#efe6cc'));
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, r = k % 2 ? 0.16 : 0.3, c = k % 2 ? hex('#6a5a3a') : hex('#2a2218'); props.tri([0, 0.097, 0], [Math.cos(a) * r, 0.097, Math.sin(a) * r], [Math.cos(a + 0.35) * 0.06, 0.097, Math.sin(a + 0.35) * 0.06], c); props.tri([0, 0.097, 0], [Math.cos(a - 0.35) * 0.06, 0.097, Math.sin(a - 0.35) * 0.06], [Math.cos(a) * r, 0.097, Math.sin(a) * r], shade(c, 1.4)); }
    props.tri([0, 0.1, -0.03], [0.24, 0.1, 0], [0, 0.1, 0.03], hex('#a82222')); props.tri([0, 0.1, 0.03], [-0.24, 0.1, 0], [0, 0.1, -0.03], hex('#d8d8d8')); props.cyl(0, 0.098, 0, 0.025, 0.01, 8, PAL.brass); props.pop().pop();
    for (const [dx, dz, r] of [[4.3, -ZB - 1.4, 0.3], [4.85, -ZB - 1.25, 1.1]]) {
      props.push(M.T(dx, Y0 + 0.14, dz)).push(M.Ry(r)); props.box(0, 0, 0, 0.28, 0.28, 0.28, hex('#efe6cf'));
      for (const [px, pz] of [[-0.07, -0.07], [0.07, 0.07], [0, 0], [-0.07, 0.07], [0.07, -0.07]]) props.box(px, 0.141, pz, 0.045, 0.004, 0.045, hex('#8a1a1a'));
      props.pop().pop();
    }
    bakeAO(props.data, Y0, Y0 + 0.25, 0.65);
    T.data.push(...props.data); projectShadow(props.data, Y0 + 0.004, shadow);
    projectShadow(T.data.slice(0, 26 * 4 * 7 * 54), Y0 + 0.003, shadow); // the frame's shadow on the table
    return { world: B.data.concat(T.data), water: Wt.data, shadow, blobs, grid, hl: HL.data, hlRange };
  }

  // ---------- painted miniatures (facing +z, feet at y=0) ----------
  const NATS = {
    cont: { coat: '#2a4a8a', facing: '#e3cf9c', vest: '#e3cf9c', breech: '#e8dfc4', gaiter: '#1d1a16', hat: 'tricorne', hatCol: '#1b1712', trim: '#d8d0bc', belts: '#f2ecdc', hair: '#5a3d22', skirts: 1 },
    mil: { coat: ['#7a5a34', '#5e6052', '#8f6e3c'], facing: null, vest: ['#c9b48a', '#a85a3a', '#d8cfb4'], breech: ['#8a7a5a', '#5a4a32', '#6e5e44'], gaiter: '#b8ab8c', hat: 'round', hatCol: ['#4a3620', '#2f2a22', '#6a5232'], belts: '#5a4026', hair: '#4a3020', skirts: 1, noBay: 1 },
    rif: { coat: ['#c2b27e', '#a89e6a', '#b6a070'], facing: '#8a7a4a', vest: null, breech: '#6e6040', gaiter: '#5a4a32', hat: 'round', hatCol: '#3c2f1e', belts: '#5a4026', hair: '#5a3d22', skirts: 1, fringe: '#e8dcb8', rifle: 1, noBay: 1 },
    fr: { coat: '#eeeae0', facing: '#2f4f9a', vest: '#eeeae0', breech: '#f2efe6', gaiter: '#1d1a16', hat: 'tricorne', hatCol: '#1b1712', trim: '#f2ecdc', belts: '#f2ecdc', hair: '#d8d2c4', skirts: 1 },
    brit: { coat: '#c42a2e', facing: '#1e2f6a', vest: '#efe8d4', breech: '#efe8d4', gaiter: '#1d1a16', hat: 'tricorne', hatCol: '#141212', trim: '#f2ecdc', belts: '#f4efe2', hair: '#d8d2c4', skirts: 1 },
    hes: { coat: '#24386a', facing: '#c63a32', vest: '#e6d87a', breech: '#e6d87a', gaiter: '#1d1a16', hat: 'mitre', hatCol: '#c9a04a', belts: '#f2ecdc', hair: '#8a6a40', skirts: 1 },
    jag: { coat: '#2f5a36', facing: '#b03028', vest: '#2f5a36', breech: '#4a4a3a', gaiter: '#2a2620', hat: 'tricorne', hatCol: '#1b1712', trim: '#2f5a36', belts: '#5a4026', hair: '#5a3d22', skirts: 1, rifle: 1, noBay: 1 }
  };
  const SKINS = ['#e3b48c', '#d9a47a', '#c98e66', '#ebc29c'];
  function style(nat, v) {
    const N = NATS[nat] || NATS.cont, pick = x => Array.isArray(x) ? x[v % x.length] : x, h = x => x ? hex(pick(x)) : null;
    return { coat: h(N.coat), facing: h(N.facing) || shade(h(N.coat), 0.85), vest: h(N.vest), breech: h(N.breech), gaiter: h(N.gaiter), hat: N.hat, hatCol: h(N.hatCol), trim: h(N.trim), belts: h(N.belts), hair: h(N.hair), skirts: N.skirts, fringe: h(N.fringe), rifle: N.rifle, noBay: N.noBay, skin: hex(SKINS[(v * 7 + nat.length) % SKINS.length]), regular: !!N.facing };
  }
  function hat(b, kind, y, col, trim, sec) {
    if (kind === 'tricorne') {
      b.cyl(0, y, 0, 0.031, 0.032, 7, col, 0.026);
      const A = [90, 150, 210, 270, 330, 30].map(a => a * Math.PI / 180), out = A.map((a, k) => k % 2 === 0 ? [Math.cos(a) * 0.068, y + 0.012, Math.sin(a) * 0.068] : [Math.cos(a) * 0.043, y + 0.044, Math.sin(a) * 0.043]), inn = A.map(a => [Math.cos(a) * 0.03, y + 0.004, Math.sin(a) * 0.03]);
      for (let k = 0; k < 6; k++) { const k1 = (k + 1) % 6; b.quad(inn[k], inn[k1], out[k1], out[k], col); }
      if (trim) for (let k = 0; k < 6; k++) b.seg(out[k], out[(k + 1) % 6], 0.0035, 0.0035, 0.0035, 0.0035, trim);
      if (sec) b.ball(0.04, y + 0.03, 0.035, 0.009, sec, 5, 3);
    } else if (kind === 'round') {
      for (let k = 0; k < 10; k++) { const a0 = k / 10 * TAU, a1 = (k + 1) / 10 * TAU, dr = (a) => -0.008 * (0.5 + 0.5 * Math.cos(a * 2)); b.quad([Math.cos(a0) * 0.03, y + 0.004, Math.sin(a0) * 0.03], [Math.cos(a1) * 0.03, y + 0.004, Math.sin(a1) * 0.03], [Math.cos(a1) * 0.076, y + 0.004 + dr(a1), Math.sin(a1) * 0.076], [Math.cos(a0) * 0.076, y + 0.004 + dr(a0), Math.sin(a0) * 0.076], col); }
      b.cyl(0, y, 0, 0.034, 0.044, 8, col, 0.03, shade(col, 1.1)); b.cyl(0, y + 0.004, 0, 0.0355, 0.01, 8, shade(col, 0.6), 0.035);
    } else if (kind === 'mitre') {
      b.taper(0, y - 0.004, -0.004, 0.064, 0.056, 0.02, 0.02, 0.11, hex('#c63a32'));
      b.quad([-0.034, y - 0.004, 0.026], [0.034, y - 0.004, 0.026], [0.011, y + 0.1, 0.008], [-0.011, y + 0.1, 0.008], col);
      b.ball(0, y + 0.11, -0.004, 0.013, hex('#f2ecdc'), 5, 3);
    } else if (kind === 'helmet') {
      b.ell(0, y + 0.006, 0, 0.037, 0.034, 0.041, col, 7, 4);
      b.seg([0, y + 0.03, 0.03], [0, y + 0.042, -0.035], 0.016, 0.03, 0.014, 0.02, sec || hex('#1a1410'));
      b.seg([0, y + 0.035, -0.035], [0, y - 0.03, -0.06], 0.014, 0.012, 0.01, 0.01, sec || hex('#1a1410'));
      b.box(0, y - 0.002, 0.04, 0.06, 0.008, 0.024, shade(col, 0.7));
      b.cyl(0, y - 0.004, 0, 0.039, 0.014, 8, trim || hex('#c9a04a'), 0.039);
    }
  }
  function musket(b, a, c, S) {
    const d = norm(sub(c, a)), L = Math.hypot(...sub(c, a)), wood = hex('#6a4426'), steel = hex('#4a4c50');
    b.seg(a, add(a, scl(d, L * 0.6)), 0.014, 0.026, 0.011, 0.014, wood);
    b.seg(add(a, scl(d, L * 0.32)), c, 0.008, 0.008, 0.007, 0.007, steel);
    if (!S.noBay) b.seg(c, add(c, scl(d, 0.075)), 0.006, 0.003, 0.002, 0.002, hex('#d8dde2'));
  }
  // arm positions per pose (elbow, hand), with the weapon line
  const POSE = {
    shoulder: { R: [[-0.07, 0.235, 0.01], [-0.064, 0.175, 0.03]], L: [[0.082, 0.245, 0.035], [0.062, 0.215, 0.066]], gun: [[0.062, 0.19, 0.07], [0.07, 0.56, -0.075]] },
    present: { R: [[-0.095, 0.275, 0.03], [-0.045, 0.29, 0.075]], L: [[0.035, 0.262, 0.08], [-0.018, 0.298, 0.168]], gun: [[-0.04, 0.3, -0.01], [-0.02, 0.322, 0.39]] },
    charge: { R: [[-0.085, 0.225, -0.01], [-0.055, 0.205, 0.03]], L: [[0.06, 0.235, 0.08], [-0.012, 0.25, 0.15]], gun: [[-0.055, 0.195, -0.02], [-0.005, 0.31, 0.37]], lean: 0.14 },
    kneel: { R: [[-0.095, 0.275, 0.03], [-0.045, 0.29, 0.075]], L: [[0.035, 0.262, 0.08], [-0.018, 0.298, 0.168]], gun: [[-0.04, 0.3, -0.01], [-0.02, 0.322, 0.39]], drop: 0.085 },
    officer: { R: [[-0.088, 0.35, 0.04], [-0.082, 0.415, 0.085]], L: [[0.072, 0.24, 0.0], [0.066, 0.18, 0.025]], sword: [[-0.082, 0.415, 0.085], [-0.05, 0.62, 0.2]] },
    bearer: { R: [[-0.072, 0.25, 0.045], [-0.014, 0.265, 0.075]], L: [[0.072, 0.29, 0.05], [-0.01, 0.345, 0.075]], pole: [[-0.012, 0.0, 0.075], [-0.012, 0.72, 0.075]] },
    crew: { R: [[-0.088, 0.24, 0.04], [-0.062, 0.25, 0.1]], L: [[0.035, 0.3, 0.075], [-0.056, 0.36, 0.1]], rammer: [[-0.062, 0.02, 0.1], [-0.054, 0.56, 0.1]] }
  };
  function figure(b, S, pose, opt) {
    opt = opt || {}; const K = POSE[pose], drop = K.drop || 0, black = hex('#16120e');
    // legs
    if (pose === 'kneel') {
      b.box(0.028, 0.009, 0.1, 0.032, 0.018, 0.058, black); b.seg([0.028, 0.016, 0.09], [0.028, 0.115, 0.1], 0.03, 0.032, 0.034, 0.036, S.gaiter); b.seg([0.028, 0.115, 0.1], [0.026, 0.125, 0.0], 0.036, 0.038, 0.042, 0.044, S.breech);
      b.seg([-0.03, 0.022, 0.05], [-0.03, 0.025, -0.07], 0.03, 0.03, 0.03, 0.03, S.gaiter); b.box(-0.03, 0.03, -0.085, 0.03, 0.05, 0.02, black); b.seg([-0.03, 0.02, 0.05], [-0.026, 0.125, 0.0], 0.036, 0.038, 0.042, 0.044, S.breech);
    } else {
      const st = pose === 'charge' ? 0.045 : 0.012;
      for (const s of [1, -1]) { const fz = s * st; b.box(s * 0.025, 0.009, fz + 0.01, 0.032, 0.018, 0.058, black); b.seg([s * 0.025, 0.016, fz], [s * 0.025, 0.11, fz * 0.5], 0.03, 0.032, 0.034, 0.036, S.gaiter); b.seg([s * 0.025, 0.11, fz * 0.5], [s * 0.026, 0.205, 0], 0.036, 0.038, 0.042, 0.044, S.breech); }
    }
    b.push(M.T(0, -drop, 0)); if (K.lean) b.push(M.mul(M.T(0, 0.2, 0), M.mul(M.Rx(K.lean), M.T(0, -0.2, 0))));
    // body
    if (S.skirts) b.taper(0, 0.115, -0.006, 0.104, 0.074, 0.088, 0.058, 0.1, S.coat);
    if (S.fringe) b.taper(0, 0.112, -0.006, 0.108, 0.078, 0.104, 0.075, 0.014, S.fringe);
    b.taper(0, 0.2, 0, 0.082, 0.052, 0.108, 0.06, 0.115, S.coat);
    if (S.vest) b.quad([-0.022, 0.2, 0.0275], [0.022, 0.2, 0.0275], [0.022, 0.31, 0.0305], [-0.022, 0.31, 0.0305], S.vest);
    if (S.regular) for (const s of [-1, 1]) b.quad([s * 0.022, 0.235, 0.029], [s * 0.04, 0.235, 0.029], [s * 0.044, 0.312, 0.031], [s * 0.022, 0.312, 0.031], S.facing);
    if (S.belts) { b.seg([0.048, 0.312, 0.031], [-0.036, 0.205, 0.029], 0.012, 0.004, 0.012, 0.004, S.belts); if (S.regular) b.seg([-0.048, 0.312, 0.031], [0.036, 0.205, 0.029], 0.012, 0.004, 0.012, 0.004, S.belts); }
    if (opt.sash) b.taper(0, 0.2, 0, 0.086, 0.056, 0.088, 0.058, 0.022, opt.sash);
    b.box(-0.04, 0.2, -0.034, 0.042, 0.032, 0.02, hex('#1d1712'));
    b.box(0, 0.322, 0.003, 0.034, 0.02, 0.032, S.regular ? black : S.vest || S.coat);
    // head
    b.ball(0, 0.358, 0.003, 0.032, S.skin, 8, 5); b.box(0, 0.354, 0.035, 0.009, 0.014, 0.01, shade(S.skin, 0.92));
    b.ell(0, 0.364, -0.012, 0.032, 0.03, 0.026, S.hair, 7, 4); b.seg([0, 0.355, -0.035], [0, 0.315, -0.046], 0.012, 0.012, 0.009, 0.009, S.hair);
    hat(b, opt.hat || S.hat, 0.378, opt.hatCol || S.hatCol, opt.trim || S.trim, opt.cockade);
    // arms
    for (const [sx, k] of [[-1, 'R'], [1, 'L']]) {
      const sh = [sx * 0.058, 0.302, 0], [e, hd] = K[k];
      b.seg(sh, e, 0.031, 0.031, 0.027, 0.027, S.coat); b.seg(e, hd, 0.027, 0.027, 0.023, 0.023, S.coat);
      b.seg(lerp3(e, hd, 0.62), lerp3(e, hd, 0.92), 0.031, 0.031, 0.031, 0.031, S.regular ? S.facing : shade(S.coat, 0.9)); b.ball(hd[0], hd[1], hd[2], 0.0135, S.skin, 5, 3);
      if (opt.epaulettes) b.box(sh[0], 0.31, 0, 0.032, 0.012, 0.04, hex('#d8b65a'));
    }
    if (K.gun) musket(b, K.gun[0], K.gun[1], S);
    if (K.sword) { const [a, c] = K.sword; b.box(a[0], a[1], a[2], 0.026, 0.008, 0.026, hex('#c9a04a')); b.seg(a, c, 0.008, 0.003, 0.004, 0.002, hex('#e8ecf0')); }
    if (K.pole) { b.cylSeg(K.pole[0], K.pole[1], 0.0065, 0.0065, 5, hex('#4a3220')); b.ball(K.pole[1][0], K.pole[1][1] + 0.01, K.pole[1][2], 0.012, PAL.brass, 5, 3); }
    if (K.rammer) { b.cylSeg(K.rammer[0], K.rammer[1], 0.006, 0.006, 5, hex('#8a6a40')); b.cylSeg(K.rammer[1], add(K.rammer[1], [0, 0.04, 0]), 0.014, 0.014, 6, hex('#2a2420')); }
    if (K.lean) b.pop(); b.pop();
    return b;
  }
  function horse(b, v, sideCol, S) {
    const coats = ['#6a3f22', '#8a4a26', '#3a2a1e', '#a49c90'], hc = hex(coats[v % coats.length]), dark = v % 4 === 3 ? hex('#6a6460') : hex('#1e1612'), hoof = hex('#1a1410');
    b.ell(0, 0.2, 0, 0.056, 0.064, 0.135, hc, 9, 5);
    b.ell(0, 0.215, 0.09, 0.052, 0.062, 0.06, hc, 7, 4); b.ell(0, 0.21, -0.09, 0.054, 0.06, 0.06, hc, 7, 4);
    b.seg([0, 0.23, 0.1], [0, 0.335, 0.17], 0.052, 0.07, 0.036, 0.048, hc);
    b.seg([0, 0.35, 0.16], [0, 0.3, 0.255], 0.04, 0.05, 0.028, 0.034, hc); b.box(0, 0.297, 0.255, 0.03, 0.03, 0.02, shade(hc, 0.7));
    for (const s of [-1, 1]) b.seg([s * 0.012, 0.36, 0.165], [s * 0.016, 0.39, 0.155], 0.012, 0.01, 0.004, 0.004, hc);
    b.seg([0, 0.36, 0.15], [0, 0.25, 0.075], 0.014, 0.03, 0.014, 0.03, dark);
    b.seg([0, 0.24, -0.125], [0, 0.11, -0.17], 0.026, 0.026, 0.016, 0.016, dark);
    const legs = [[0.03, 0.085, false], [-0.03, 0.085, true], [0.032, -0.09, false], [-0.032, -0.09, false]];
    for (const [x, z, up] of legs) {
      const top = [x, 0.18, z], knee = up ? [x, 0.11, z + 0.07] : [x, 0.095, z + (z > 0 ? 0.0 : -0.012)], ft = up ? [x, 0.055, z + 0.04] : [x, 0.016, z];
      b.seg(top, knee, 0.036, 0.042, 0.024, 0.026, hc); b.seg(knee, ft, 0.019, 0.02, 0.017, 0.018, v % 2 ? hc : shade(dark, 1.3)); b.box(ft[0], ft[1] - 0.006, ft[2] + 0.004, 0.022, 0.016, 0.026, hoof);
    }
    // the side's saddle cloth, so horsemen read as blue or red from any angle
    for (const s of [-1, 1]) { b.quad([s * 0.058, 0.17, -0.06], [s * 0.058, 0.17, 0.065], [s * 0.05, 0.25, 0.055], [s * 0.05, 0.25, -0.05], sideCol); b.quad([s * 0.0585, 0.165, -0.065], [s * 0.0585, 0.165, 0.07], [s * 0.0585, 0.178, 0.07], [s * 0.0585, 0.178, -0.065], S.facing); }
    b.box(0, 0.262, 0.0, 0.085, 0.02, 0.1, hex('#3a2416'));
  }
  function riderOn(b, S) {
    const black = hex('#16120e');
    for (const s of [-1, 1]) { b.seg([s * 0.032, 0.28, 0], [s * 0.066, 0.228, 0.05], 0.038, 0.04, 0.034, 0.036, S.breech); b.seg([s * 0.066, 0.228, 0.05], [s * 0.062, 0.14, 0.02], 0.034, 0.036, 0.03, 0.04, black); }
    b.push(M.T(0, 0.075, -0.01));
    b.taper(0, 0.2, 0, 0.082, 0.052, 0.108, 0.06, 0.115, S.coat);
    if (S.regular) for (const s of [-1, 1]) b.quad([s * 0.022, 0.235, 0.029], [s * 0.04, 0.235, 0.029], [s * 0.044, 0.312, 0.031], [s * 0.022, 0.312, 0.031], S.facing);
    b.seg([0.048, 0.312, 0.031], [-0.036, 0.205, 0.029], 0.012, 0.004, 0.012, 0.004, hex('#f2ecdc'));
    b.box(0, 0.322, 0.003, 0.034, 0.02, 0.032, black);
    b.ball(0, 0.358, 0.003, 0.032, S.skin, 8, 5); b.box(0, 0.354, 0.035, 0.009, 0.014, 0.01, shade(S.skin, 0.92));
    hat(b, 'helmet', 0.38, hex('#1e1a16'), hex('#c9a04a'), S.regular && S.coat[0] > 0.5 ? hex('#1a1410') : hex('#e8e0cc'));
    const R = [[-0.058, 0.302, 0], [-0.092, 0.34, 0.045], [-0.085, 0.395, 0.09]], L = [[0.058, 0.302, 0], [0.07, 0.25, 0.05], [0.03, 0.235, 0.12]];
    for (const A of [R, L]) { b.seg(A[0], A[1], 0.031, 0.031, 0.027, 0.027, S.coat); b.seg(A[1], A[2], 0.027, 0.027, 0.023, 0.023, S.coat); b.ball(A[2][0], A[2][1], A[2][2], 0.0135, S.skin, 5, 3); }
    b.box(R[2][0], R[2][1], R[2][2], 0.026, 0.008, 0.026, PAL.brass);
    b.seg(R[2], [-0.055, 0.6, 0.16], 0.008, 0.003, 0.004, 0.002, hex('#e8ecf0'));
    b.pop();
  }
  function riderModel(nat, side, v) {
    const S = style(nat, v), b = Builder();
    b.push(M.S(1.12)); horse(b, v, SIDE_RGB[side], S); b.push(M.T(0, 0, -0.005)); riderOn(b, S); b.pop(); b.pop();
    return bakeAO(b.data, 0, 0.14, 0.62);
  }
  function soldierModel(nat, pose, v, extra) {
    const S = style(nat, v), b = Builder();
    if (extra === 'officer') figure(b, S, 'officer', { sash: S.coat[0] > 0.6 ? hex('#7a1e2a') : hex('#c9b06a'), epaulettes: 1, hat: 'tricorne', hatCol: hex('#16120e'), trim: hex('#d8b65a'), cockade: hex('#1a1a1a') });
    else figure(b, S, pose);
    return bakeAO(b.data, 0, 0.12, 0.6);
  }
  function cannonModel(side) {
    const b = Builder(), bronze = hex('#9a7838'), carriage = side === 1 ? hex('#56646c') : hex('#6b5636'), iron = hex('#2a2826');
    b.push(M.S(1.15));
    for (const s of [-1, 1]) {
      const cx = s * 0.085, cy = 0.085, R = 0.083;
      for (let k = 0; k < 14; k++) { const a0 = k / 14 * TAU, a1 = (k + 1) / 14 * TAU; b.seg([cx, cy + Math.sin(a0) * R, Math.cos(a0) * R], [cx, cy + Math.sin(a1) * R, Math.cos(a1) * R], 0.016, 0.018, 0.016, 0.018, k % 2 ? carriage : shade(carriage, 0.9)); }
      for (let k = 0; k < 14; k++) { const a0 = k / 14 * TAU, a1 = (k + 1) / 14 * TAU; b.seg([cx + s * 0.002, cy + Math.sin(a0) * (R + 0.008), Math.cos(a0) * (R + 0.008)], [cx + s * 0.002, cy + Math.sin(a1) * (R + 0.008), Math.cos(a1) * (R + 0.008)], 0.014, 0.006, 0.014, 0.006, iron); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; b.seg([cx, cy, 0], [cx, cy + Math.sin(a) * R, Math.cos(a) * R], 0.01, 0.01, 0.008, 0.008, carriage); }
      b.cylSeg([cx - s * 0.02, cy, 0], [cx + s * 0.025, cy, 0], 0.022, 0.016, 8, shade(carriage, 0.8));
      b.seg([s * 0.038, 0.11, 0.06], [s * 0.018, 0.012, -0.32], 0.014, 0.05, 0.014, 0.035, carriage);
    }
    b.seg([-0.09, 0.085, 0], [0.09, 0.085, 0], 0.02, 0.02, 0.02, 0.02, iron);
    b.box(0, 0.03, -0.3, 0.06, 0.03, 0.04, shade(carriage, 0.85));
    const br = [0, 0.128, -0.1], mz = [0, 0.142, 0.24];
    b.cylSeg(br, mz, 0.028, 0.019, 10, bronze); b.cylSeg(lerp3(br, mz, 0.94), add(mz, [0, 0.001, 0.008]), 0.024, 0.024, 10, bronze, hex('#1a1612'));
    b.cylSeg(lerp3(br, mz, 0.3), lerp3(br, mz, 0.34), 0.031, 0.031, 10, shade(bronze, 0.85)); b.cylSeg(lerp3(br, mz, 0.02), lerp3(br, mz, 0.08), 0.031, 0.031, 10, shade(bronze, 0.85));
    b.ball(0, 0.126, -0.118, 0.014, bronze, 6, 3);
    b.pop();
    return bakeAO(b.data, 0, 0.1, 0.65);
  }
  // flag cloth: x from the pole outward, y hanging down from the top; painted per cell so it can wave
  function clothModel(kind) {
    const b = Builder(), NX = 14, NY = 10, Wd = 0.3, Ht = 0.2;
    const red = hex('#b32234'), white = hex('#f4f0e6'), blue = hex('#22346e'), gbRed = hex('#c4202a'), gbBlue = hex('#1f2e6a');
    const colAt = (u, v) => {
      if (kind === 0) { if (u < 0.42 && v < 0.54) { const su = u / 0.42 * 5, sv = v / 0.54 * 4; return (Math.abs(su % 1 - 0.5) < 0.25 && Math.abs(sv % 1 - 0.5) < 0.25 && ((Math.floor(su) + Math.floor(sv)) % 2 === 0)) ? white : blue; } return Math.floor(v * 13) % 2 ? white : red; }
      if (kind === 1) { if (u < 0.45 && v < 0.5) { const x = u / 0.45, y = v / 0.5, d1 = Math.abs(x - y), d2 = Math.abs(x - (1 - y)); if (Math.abs(x - 0.5) < 0.09 || Math.abs(y - 0.5) < 0.12) return Math.abs(x - 0.5) < 0.05 || Math.abs(y - 0.5) < 0.07 ? gbRed : white; if (d1 < 0.12 || d2 < 0.12) return white; return gbBlue; } return gbRed; }
      const edge = u < 0.06 || u > 0.94 || v < 0.08 || v > 0.92; return edge ? hex('#8a6a3a') : hex('#eadcb8');
    };
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const u0 = i / NX, u1 = (i + 1) / NX, v0 = j / NY, v1 = (j + 1) / NY, c = colAt((u0 + u1) / 2, (v0 + v1) / 2);
      b.quad([u0 * Wd, -v0 * Ht, 0], [u1 * Wd, -v0 * Ht, 0], [u1 * Wd, -v1 * Ht, 0], [u0 * Wd, -v1 * Ht, 0], c);
    }
    return b.data;
  }
  function poleModel(h) { const b = Builder(); b.cyl(0, 0, 0, 0.009, h, 6, hex('#3a2a18')); b.ball(0, h + 0.012, 0, 0.016, PAL.brass, 6, 3); b.cyl(0, 0, 0, 0.05, 0.02, 8, hex('#5a4a36'), 0.04); return b.data; }
  // the stand each regiment is glued to, rimmed in its side's colour
  const BASES = { line: [0.33, 0.21, 0.06], light: [0.31, 0.31, 0.31], dragoon: [0.25, 0.36, 0.08], cannon: [0.27, 0.32, 0.07] };
  function baseShape(type, grow) {
    const [hx, hz, r] = BASES[type], pts = [], n = 8;
    for (let q = 0; q < 4; q++) { const cx = (q === 0 || q === 3 ? 1 : -1) * (hx - r), cz = (q < 2 ? 1 : -1) * (hz - r); for (let k = 0; k <= n; k++) { const a = (q * 90 + k / n * 90) * Math.PI / 180; pts.push([cx + Math.cos(a) * (r + grow), cz + Math.sin(a) * (r + grow)]); } }
    return pts;
  }
  function baseModel(type, side) {
    const b = Builder(), P = baseShape(type, 0), Pi = baseShape(type, -0.022), top = 0.026, rim = SIDE_RGB[side], flock = hex('#5d7a34');
    const n = P.length;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n, a = P[k], c = P[k1], ai = Pi[k], ci = Pi[k1];
      b.quad([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], top - 0.004, c[1]], [a[0], top - 0.004, a[1]], shade(rim, 0.78));
      b.quad([a[0], top - 0.004, a[1]], [c[0], top - 0.004, c[1]], [ci[0], top, ci[1]], [ai[0], top, ai[1]], shade(rim, 1.15));
      const fa = shade(flock, 0.9 + 0.2 * hash2(k, 1)), fc = shade(flock, 0.9 + 0.2 * hash2(k1, 1));
      b.tri([0, top, 0], [ci[0], top, ci[1]], [ai[0], top, ai[1]], shade(flock, 1.05), fc, fa);
    }
    return b.data;
  }
  function baseRingModel(type) { const b = Builder(), A = baseShape(type, 0.015), C = baseShape(type, 0.06), n = A.length; for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; b.quad([A[k][0], 0, A[k][1]], [A[k1][0], 0, A[k1][1]], [C[k1][0], 0, C[k1][1]], [C[k][0], 0, C[k][1]], [1, 1, 1]); } return b.data; }
  function baseBlobModel(type) { const out = [], A = baseShape(type, 0.0), C = baseShape(type, 0.11), n = A.length; for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; out.push(0, 0, 0, 0, 1, 0, 0.55, 0, 0, A[k1][0], 0, A[k1][1], 0, 1, 0, 0.55, 0, 0, A[k][0], 0, A[k][1], 0, 1, 0, 0.55, 0, 0); out.push(A[k][0], 0, A[k][1], 0, 1, 0, 0.55, 0, 0, A[k1][0], 0, A[k1][1], 0, 1, 0, 0.55, 0, 0, C[k1][0], 0, C[k1][1], 0, 1, 0, 0, 0, 0); out.push(A[k][0], 0, A[k][1], 0, 1, 0, 0.55, 0, 0, C[k1][0], 0, C[k1][1], 0, 1, 0, 0, 0, 0, C[k][0], 0, C[k][1], 0, 1, 0, 0, 0, 0); } return out; }
  function footBlobModel() { const out = []; blob(out, 0, 0, 0, 0.06, 0.06, 0.5); return out; }

  // ---------- WebGL ----------
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC;
    uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uMode; uniform float uPhase;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 p = aP; vec3 n = aN;
      if (uMode > 1.5 && uMode < 2.5) { float k = p.x, ph = k * 24.0 - uTime * 6.5 + uPhase;
        p.z += sin(ph) * k * 0.3; p.y += cos(k * 15.0 - uTime * 4.0 + uPhase) * k * 0.05 - k * k * 0.25;
        float df = cos(ph) * 24.0 * k * 0.3 + sin(ph) * 0.3; n = normalize(vec3(-df * sign(n.z + 0.0001), 0.0, 1.0)); }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(n, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    uniform vec3 uLight; uniform vec3 uEye; uniform vec3 uFogC; uniform vec4 uTint; uniform float uMode; uniform float uTime; uniform float uDesat; uniform float uRim;
    void main(){
      if (uMode > 3.5) { gl_FragColor = vec4(uTint.rgb, vC.r * uTint.a); return; }
      if (uMode > 2.5) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 V = normalize(uEye - vW); vec3 n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
      vec3 sun = vec3(1.0, 0.88, 0.7); vec3 col; float alpha = uTint.a;
      if (uMode > 0.5 && uMode < 1.5) {
        vec2 p = vW.xz; float t = uTime;
        vec2 g = vec2(cos(p.x * 4.1 + t * 1.3 + sin(p.y * 2.0)) * 0.55 + cos(p.x * 9.3 - p.y * 4.1 + t * 2.2) * 0.3 + cos(p.x * 23.0 + p.y * 7.0 - t * 3.1) * 0.12,
                      sin(p.y * 5.2 - t * 1.1 + p.x * 1.3) * 0.55 + sin(p.y * 11.0 + p.x * 3.0 - t * 2.6) * 0.28 + sin(p.y * 27.0 - p.x * 5.0 + t * 2.9) * 0.1);
        vec3 nw = normalize(vec3(g.x * 0.12, 1.0, g.y * 0.12));
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(nw, V), 0.0), 5.0);
        vec3 Hh = normalize(uLight + V); float sp = pow(max(dot(nw, Hh), 0.0), 260.0);
        vec3 deep = vC * (0.55 + 0.45 * max(dot(nw, uLight), 0.0));
        col = mix(deep, vec3(0.62, 0.72, 0.8), clamp(fres * 1.4 + 0.08, 0.0, 0.6)) + sun * sp * 1.1;
        alpha = 0.72 + 0.25 * fres;
      } else {
        float d = max(dot(n, uLight), 0.0);
        vec3 amb = mix(vec3(0.42, 0.35, 0.26), vec3(0.52, 0.58, 0.68), 0.5 + 0.5 * n.y);
        float nv = max(dot(n, V), 0.0), fr = pow(1.0 - nv, 3.0);
        col = vC * (amb * 0.84 + sun * d * 0.86 + vec3(0.13, 0.12, 0.1) * nv * uRim * 1.6) + vC * fr * uRim * vec3(0.95, 0.88, 0.75);
      }
      vec2 q = vW.xz / vec2(7.6, 4.9); float r = length(q);
      col *= 0.3 + 0.7 * (1.0 - smoothstep(1.15, 2.6, r));
      col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), uDesat);
      col *= uTint.rgb;
      float l = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(vec3(l), col, 1.1);
      col = mix(col, uFogC, smoothstep(1.5, 3.6, r));
      gl_FragColor = vec4(col, alpha); }`;
  const MODE = { lit: 0, water: 1, flag: 2, unlit: 3, blob: 4 };

  function Renderer(canvas, hooks) {
    // layers: the GL canvas (passed in) and a 2D overlay above it that also takes the pointer
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = '#160f09';
    const ctx = ov.getContext('2d');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true, premultipliedAlpha: false });
    if (!gl) { const r = RND.Renderer2D ? RND.Renderer2D(canvas, hooks) : null; if (r) return r; }
    const prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    const A = { p: gl.getAttribLocation(prog, 'aP'), n: gl.getAttribLocation(prog, 'aN'), c: gl.getAttribLocation(prog, 'aC') };
    const U = {}; for (const k of ['uVP', 'uM', 'uTime', 'uMode', 'uPhase', 'uLight', 'uEye', 'uFogC', 'uTint', 'uDesat', 'uRim']) U[k] = gl.getUniformLocation(prog, k);
    function mesh(data) { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return { buf, n: data.length / 9 }; }
    function free(m) { if (m && m.buf) gl.deleteBuffer(m.buf); }
    let boundBuf = null;
    function draw(m, model, tint, opt, range) {
      if (!m || !m.n) return; opt = opt || {};
      if (boundBuf !== m.buf) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 36, 24); boundBuf = m.buf; }
      gl.uniformMatrix4fv(U.uM, false, model || ID); gl.uniform4fv(U.uTint, tint || WHITE);
      gl.uniform1f(U.uMode, opt.mode || 0); gl.uniform1f(U.uDesat, opt.desat || 0); gl.uniform1f(U.uRim, opt.rim == null ? 0.15 : opt.rim); gl.uniform1f(U.uPhase, opt.phase || 0);
      if (range) gl.drawArrays(gl.TRIANGLES, range[0], range[1]); else gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const ID = M.id(), WHITE = [1, 1, 1, 1];
    [A.p, A.n, A.c].forEach(a => gl.enableVertexAttribArray(a));
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    let scene = null, sceneKey = '';

    let vw = 1, vh = 1, dpr = 1, st = null, vis = null, viewer = 0, ui = {}, lastSeq = 0, t = 0;
    const queue = []; let cur = null;
    let baseUI = {}, seqUI = null, seqOn = false, held = false, skipAll = false, replaying = false, seqCam = null; // bot beats (RND.leadSteps), pause and Skip
    const showSeq = s => { seqUI = s; ui = s || baseUI; if (s) seqOn = true; };
    const over = {}, parts = [], labels = [], diceShow = [], faceCur = {}; let shake = 0;
    const PITCH_W = [0.5, 0.86, 1.3], PITCH_P = [0.68, 1.04, 1.36];
    const pitchOf = a => (vw / vh < 0.8 ? PITCH_P : PITCH_W)[a]; // tall screens look down more steeply
    let angle = 1; try { const a = localStorage.getItem('sv:view'); if (a != null && +a >= 0 && +a <= 2) angle = +a; } catch (e) { /* blocked */ }
    const cam = { yaw: 0, pitch: PITCH_W[angle], dist: 14, tx: 0, tz: 0, ty: { yaw: 0, pitch: PITCH_W[angle], dist: 14, tx: 0, tz: 0 }, fitD: 14 };
    let VP = M.id(), eye = [0, 10, 10]; const fovy = 0.6;
    const clone = o => JSON.parse(JSON.stringify(o));

    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (!cam.fitted) fit(true);
    }
    function camAt(c) {
      const tg = [c.tx, 0.15, c.tz], e = [tg[0] + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, tg[1] + Math.sin(c.pitch) * c.dist, tg[2] + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist];
      return { VP: M.mul(M.persp(fovy, vw / vh, 0.25, 90), M.look(e, tg, [0, 1, 0])), eye: e };
    }
    // the closest camera that shows the whole field, centred on screen
    function fitView(pitch, yaw) {
      const phone = vw < 640, X = phone ? 6.8 : 7.5, Z = phone ? 4.2 : 4.85, mx = phone ? 0.995 : 0.95, my = 0.93, pts = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.1, 0.55]) pts.push([sx * X, y, sz * Z]);
      let tx = 0, tz = 0, d = 14;
      const fits = dd => { const { VP } = camAt({ yaw, pitch, dist: dd, tx, tz }); for (const p of pts) { const v = M.ap4(VP, p); if (v[3] < 0.3) return false; if (Math.abs(v[0] / v[3]) > mx || Math.abs(v[1] / v[3]) > my) return false; } return true; };
      for (let it = 0; it < 4; it++) {
        let lo = 2, hi = 90; for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; } d = hi;
        const { VP } = camAt({ yaw, pitch, dist: d, tx, tz }); let y0 = 9, y1 = -9; for (const p of pts) { const v = M.ap4(VP, p), y = v[1] / v[3]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const mid = (y0 + y1) / 2; if (Math.abs(mid) < 0.01) break;
        const s = mid * d * Math.tan(fovy / 2) / Math.max(0.3, Math.sin(pitch)) * 0.9; tx -= Math.sin(yaw) * s; tz -= Math.cos(yaw) * s;
      }
      return { d, tx, tz };
    }
    const clampD = d => Math.max(3.2, Math.min(Math.max(18, cam.fitD * 1.6), d));
    function fit(instant) { const f = fitView(cam.ty.pitch, cam.ty.yaw); cam.fitD = f.d; cam.ty.dist = f.d; cam.ty.tx = f.tx; cam.ty.tz = f.tz; if (instant) Object.assign(cam, { dist: f.d, tx: f.tx, tz: f.tz, yaw: cam.ty.yaw, pitch: cam.ty.pitch }); cam.fitted = true; }
    function updateCam(dt) {
      const k = Math.min(1, dt * 7), T = cam.ty;
      cam.yaw += (T.yaw - cam.yaw) * k; cam.pitch += (T.pitch - cam.pitch) * k; cam.dist += (T.dist - cam.dist) * k; cam.tx += (T.tx - cam.tx) * k; cam.tz += (T.tz - cam.tz) * k;
      const c = camAt(cam); eye = c.eye; VP = c.VP;
      if (shake > 0.01) { const sx = (Math.random() - 0.5) * shake * 0.008, sy = (Math.random() - 0.5) * shake * 0.008; VP = M.mul(M.T(sx, sy, 0), VP); }
    }
    // world -> screen (CSS px); s = pixels per world unit at that depth
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function ray(sx, sy) {
      const c = [cam.tx, 0.15, cam.tz], f = norm(sub(c, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), th = Math.tan(fovy / 2);
      const x = (sx / vw * 2 - 1) * th * vw / vh, y = (1 - sy / vh * 2) * th;
      return norm([f[0] + r[0] * x + u[0] * y, f[1] + r[1] * x + u[1] * y, f[2] + r[2] * x + u[2] * y]);
    }
    function cellAt(sx, sy) {
      if (!st) return -1; const d = ray(sx, sy); let best = -1, bt = 1e9;
      for (let i = 0; i < W * H; i++) {
        const y = st.map[i] === 'r' ? WATER_Y : topOf(st, i); if (Math.abs(d[1]) < 1e-6) continue;
        const tt = (y - eye[1]) / d[1]; if (tt <= 0 || tt >= bt) continue;
        const px = eye[0] + d[0] * tt, pz = eye[2] + d[2] * tt, [x, z] = wc(i);
        if (Math.hypot(px - x, pz - z) < 0.52) { bt = tt; best = i; }
      }
      return best;
    }

    function setState(s, view_, uiState) {
      const first = !st || s.gid !== st.gid;
      st = s; viewer = view_; baseUI = uiState || {}; ui = seqUI || baseUI;
      const key = s.gid + ':' + s.bi;
      if (key !== sceneKey) {
        sceneKey = key; const sc = buildScene(s);
        if (scene) for (const k in scene) if (scene[k] && scene[k].buf) free(scene[k]);
        scene = { world: mesh(sc.world), water: mesh(sc.water), shadow: mesh(sc.shadow), blobs: mesh(sc.blobs), grid: mesh(sc.grid), hl: mesh(sc.hl), hlRange: sc.hlRange };
        const S0 = SV.SCENARIOS[s.bi], homeTop = viewer != null ? S0.home[viewer] === 'top' : S0.home[0] === 'top';
        cam.ty.yaw = cam.yaw = homeTop ? Math.PI : 0; cam.ty.pitch = cam.pitch = pitchOf(angle); fit(true);
      }
      if (first || !vis) { vis = clone(st); lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; for (const k in over) delete over[k]; return; }
      for (const e of st.fxq || []) if (e.seq > lastSeq) { queue.push(e); lastSeq = e.seq; }
      if (!queue.length && !cur) vis = clone(st);
    }
    const busy = () => !!cur || queue.length > 0;

    // ---------- animations (world coordinates) ----------
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const step = (dur, tick, end) => ({ dur, tick: tick || (() => { }), end: end || (() => { }) });
    const Uv = id => vis.units[id];
    const at3 = i => { const [x, z] = wc(i); return [x, topOf(st, i), z]; };
    // the camera brings a bot's action into view when it is off screen (and a little closer on a phone), and goes back afterwards
    function viewHexes(hx) {
      if (!hx.length) return; const P = hx.map(at3);
      let spread = 0; for (const p of P) for (const q of P) spread = Math.max(spread, Math.hypot(p[0] - q[0], p[2] - q[2]));
      const d0 = seqCam ? seqCam.dist : cam.ty.dist, want = vw < 640 ? clamp(spread * 1.6 + 6, d0 * 0.6, d0) : cam.ty.dist, closer = want < cam.ty.dist - 0.5;
      const off = P.some(p => { const q = project([p[0], p[1] + 0.4, p[2]]); return !q || q[0] < vw * 0.08 || q[0] > vw * 0.92 || q[1] < vh * 0.14 || q[1] > vh * 0.86; });
      if (!off && !closer) return;
      if (!seqCam) seqCam = { tx: cam.ty.tx, tz: cam.ty.tz, dist: cam.ty.dist }; seqCam.at = null;
      cam.ty.tx = clamp(P.reduce((a, p) => a + p[0], 0) / P.length, -7, 7); cam.ty.tz = clamp(P.reduce((a, p) => a + p[2], 0) / P.length, -4.6, 4.6); if (closer) cam.ty.dist = want; seqCam.set = [cam.ty.tx, cam.ty.tz, cam.ty.dist];
    }
    function begin(e) {
      const lead = skipAll ? [] : RND.leadSteps(e, replaying ? Object.assign({}, hooks, { isMine: () => false }) : hooks, Uv, showSeq, viewHexes), steps = begin0(e, lead.length > 0);
      for (const s of steps) s.kind = s.kind || e.kind;
      // the moment the effect lands: the UI says what it gained or cost (help.js flows), not before
      const landed = Object.assign(step(0.01, null, () => { if (hooks.beat && !replaying) hooks.beat(e); }), { kind: e.kind });
      return lead.concat(steps, [landed]);
    }
    function begin0(e, slow) {
      if (e.kind === 'move' || e.kind === 'retreat') {
        const pts = [e.from].concat(e.path).map(at3), u = Uv(e.u); if (!u) return [];
        return [step(Math.max(slow ? 0.8 : 0, 0.42 * e.path.length + 0.1), k => { const x = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i, a = pts[i], b = pts[i + 1]; over[e.u] = { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + Math.sin(f * Math.PI) * Math.max(0, Math.abs(b[1] - a[1]) * 0.25), a[2] + (b[2] - a[2]) * f], walk: true, face: Math.atan2(b[0] - a[0], b[2] - a[2]) + (e.kind === 'retreat' ? Math.PI : 0) }; }, () => { delete over[e.u]; u.at = e.path[e.path.length - 1]; hooks.sound && hooks.sound('step'); })];
      }
      if (e.kind === 'fire' || e.kind === 'back' || e.kind === 'charge') {
        const a = Uv(e.u), tg = Uv(e.t); if (!a || !tg) return [];
        const P0 = at3(a.at), P1 = at3(tg.at), face = Math.atan2(P1[0] - P0[0], P1[2] - P0[2]), steps = [];
        if (e.kind === 'charge') steps.push(step(0.5, k => { const l = Math.sin(k * Math.PI) * 0.55; over[e.u] = { p: [P0[0] + (P1[0] - P0[0]) * l, P0[1] + (P1[1] - P0[1]) * l, P0[2] + (P1[2] - P0[2]) * l], walk: true, charge: true, face }; }, () => { delete over[e.u]; hooks.sound && hooks.sound('clash'); spark(P1); }));
        else steps.push(step(0.75, k => { const o = over[e.u] || (over[e.u] = { p: P0, face, aim: true }); o.p = P0; o.face = face; o.aim = true; if (k > 0.4 && !o.shot) { o.shot = t; smoke(P0, P1, e.cannon, a); hooks.sound && hooks.sound(e.cannon ? 'boom' : 'volley'); } }, () => { delete over[e.u]; if (e.cannon) cannonBall(P0, P1); }));
        const s2 = step(0.95, () => { if (!diceShow.length) diceShow.push({ P: P1, dice: e.dice, t0: t }); }, () => { diceShow.length = 0; });
        steps.push(s2); return steps;
      }
      if (e.kind === 'broken') { const u = Uv(e.u); if (!u) return []; const P = at3(e.at); return [step(0.9, k => { over[e.u] = { p: P, fall: k }; }, () => { delete over[e.u]; u.alive = false; label('Broken!', P, '#ffcf8a'); hooks.sound && hooks.sound('hit'); })]; }
      if (e.kind === 'exit') { const u = Uv(e.u); if (!u) return []; const P = at3(e.at), o = SV.SCENARIOS[st.bi].obj.find(x => x.type === 'exit' && x.side === u.side), dz = o && o.edge === 0 ? -1 : 1; return [step(0.8, k => { over[e.u] = { p: [P[0], P[1], P[2] + dz * k * 0.9], alpha: 1 - k, walk: true, face: dz > 0 ? 0 : Math.PI }; }, () => { delete over[e.u]; u.alive = false; })]; }
      if (e.kind === 'objective') return [step(0.8, null, () => { label('🔥 ' + e.label + '!', at3(e.at), '#ffd56b'); hooks.sound && hooks.sound('win'); })];
      if (e.kind === 'order') return [step(0.01, null, () => { e.units.forEach(id => { const u = Uv(id); if (u) u.ordered = true; }); })];
      if (e.kind === 'turn' || e.kind === 'over' || e.kind === 'endTurn') return [step(0.05, null, () => { hooks[e.kind] && hooks[e.kind](e); })];
      return [];
    }
    function smoke(P0, P1, big, u) {
      const dx = P1[0] - P0[0], dz = P1[2] - P0[2], n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n, px = -fz, pz = fx;
      const muzzles = big ? [[0, 0.42, 0.19]] : Array.from({ length: Math.max(1, u ? u.str : 3) }, (_, m) => [(m - ((u ? u.str : 3) - 1) / 2) * 0.15, 0.48, 0.4]);
      for (const [o, fw, hy] of muzzles) {
        const mx = P0[0] + fx * fw + px * o, mz = P0[2] + fz * fw + pz * o, my = P0[1] + hy;
        parts.push({ p: [mx, my, mz], v: [fx * 0.4, 0, fz * 0.4], life: big ? 0.16 : 0.1, t0: t, r: big ? 0.35 : 0.16, kind: 'flash' });
        for (let i = 0; i < (big ? 16 : 6); i++) { const sp = 0.2 + Math.random() * (big ? 0.9 : 0.6); parts.push({ p: [mx + (Math.random() - 0.5) * 0.06, my + (Math.random() - 0.5) * 0.05, mz + (Math.random() - 0.5) * 0.06], v: [fx * sp + (Math.random() - 0.5) * 0.1, 0.03 + Math.random() * 0.06, fz * sp + (Math.random() - 0.5) * 0.1], life: 3 + Math.random() * 1.8, t0: t + Math.random() * 0.1, r: big ? 0.2 : 0.13, grow: big ? 3 : 2.6, kind: 'smoke', drag: 1.3 }); }
      }
    }
    function cannonBall(P0, P1) { parts.push({ ball: 1, P0, P1, t0: t, life: 0.5 }); setTimeout(() => { for (let i = 0; i < 8; i++) parts.push({ p: [P1[0] + (Math.random() - 0.5) * 0.2, P1[1] + 0.04, P1[2] + (Math.random() - 0.5) * 0.2], v: [(Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5], life: 1.4, t0: t, r: 0.08, grow: 1.6, kind: 'dust' }); for (let i = 0; i < 14; i++) parts.push({ p: [P1[0], P1[1] + 0.05, P1[2]], v: [(Math.random() - 0.5) * 1.4, 1 + Math.random(), (Math.random() - 0.5) * 1.4], life: 0.8, t0: t, r: 0.02, col: '90,70,45', grav: 1 }); shake = 8; }, 500); }
    function spark(P) { for (let i = 0; i < 16; i++) parts.push({ p: [P[0], P[1] + 0.25, P[2]], v: [(Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2], life: 0.4, t0: t, r: 0.022, col: '255,230,150', grav: 1, add: 1 }); for (let i = 0; i < 5; i++) parts.push({ p: [P[0] + (Math.random() - 0.5) * 0.3, P[1] + 0.05, P[2] + (Math.random() - 0.5) * 0.3], v: [(Math.random() - 0.5) * 0.3, 0.15, (Math.random() - 0.5) * 0.3], life: 1.2, t0: t, r: 0.08, grow: 1.5, kind: 'dust' }); }
    function label(text, P, col) { labels.push({ text, P, t0: t, col }); }

    // ---------- frame ----------
    let lastT = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; t += dt;
      if (!held) {
        if (!cur && queue.length) cur = { steps: begin(queue.shift()), i: 0, k: 0 };
        if (cur) { const s = cur.steps[cur.i]; if (!s) { cur = null; if (!queue.length) { vis = clone(st); seqEnd(); hooks.idle && hooks.idle(); } } else { cur.k += dt / (skipAll ? Math.min(s.dur, 0.06) : s.dur); s.tick(Math.min(1, cur.k)); if (cur.k >= 1) { s.end(); cur.i++; cur.k = 0; } } }
      }
      if (seqCam && seqCam.at != null && !busy() && t - seqCam.at > 1.6) { if (seqCam.set && Math.abs(cam.ty.tx - seqCam.set[0]) < 1e-6 && Math.abs(cam.ty.tz - seqCam.set[1]) < 1e-6 && Math.abs(cam.ty.dist - seqCam.set[2]) < 1e-6) { cam.ty.tx = seqCam.tx; cam.ty.tz = seqCam.tz; cam.ty.dist = seqCam.dist; } seqCam = null; }
      shake = Math.max(0, shake - dt * 25);
      updateCam(dt); render3D(dt); render2D();
      root.requestAnimationFrame(frame);
    }
    function seqEnd() {
      skipAll = false; replaying = false; seqUI = null; ui = baseUI;
      if (seqCam) seqCam.at = t; // eases back a moment later, unless the bot's next order follows
      if (seqOn) { seqOn = false; hooks.seq && hooks.seq(null); }
    }
    // pass and play: after the hand-over, the other side's turn plays again, step by step, from where it began
    function replay(from, events) { if (!st || busy() || !events.length) return false; vis = clone(from); for (const k in over) delete over[k]; replaying = true; for (const e of events) if (!/^(turn|endTurn|over)$/.test(e.kind)) queue.push(e); return true; }
    // a tap skips one step of a bot's move; Skip (all) plays the rest of it at once
    function skip(all) { if (all) skipAll = true; if (cur && cur.steps[cur.i]) cur.k = Math.max(cur.k, 1); }
    const SHADOW_FLAT = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    const SHADOW_TINT = [0.06, 0.04, 0.03, 0.34];
    function render3D(dt) {
      const bg = PAL.back; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      if (!st || !scene) return;
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); // two-sided: the shader turns normals toward the eye
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t); gl.uniform3fv(U.uFogC, PAL.back);
      gl.disable(gl.BLEND); gl.depthMask(true);
      draw(scene.world, null, null, { rim: 0.12 });
      const units = unitDraws(dt);
      for (const d of units) for (const m of d.parts) draw(m.mesh, m.M, d.tint, { rim: 0.55, desat: d.desat, mode: m.mode, phase: m.phase });
      // objective flags
      for (const f of objFlags()) { draw(model('pole74', () => poleModel(0.74)), f.M, null, { rim: 0.4 }); draw(model('cloth' + f.kind, () => clothModel(f.kind)), f.cloth, null, { mode: MODE.flag, phase: f.phase, rim: 0.3 }); }
      // translucent: water, then shadows and soft contact shading, then highlights
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      draw(scene.water, null, null, { mode: MODE.water });
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -4);
      draw(scene.grid, null, [0.12, 0.09, 0.04, 0.17], { mode: MODE.unlit });
      draw(scene.blobs, null, [0.05, 0.035, 0.02, 1], { mode: MODE.blob });
      for (const d of units) if (!d.fall) { draw(model('bblob' + d.u.type, () => baseBlobModel(d.u.type)), d.baseM, [0.05, 0.035, 0.02, 0.9 * d.alpha], { mode: MODE.blob }); }
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      draw(scene.shadow, null, SHADOW_TINT, { mode: MODE.unlit });
      for (const d of units) if (d.alpha > 0.3) { const S = SHADOW_FLAT(d.ground + 0.033); for (const m of d.parts) if (!m.noShadow) draw(m.mesh, M.mul(S, m.M), SHADOW_TINT, { mode: MODE.unlit }); }
      for (const f of objFlags()) { const S = SHADOW_FLAT(f.ground + 0.006); draw(model('pole74', () => poleModel(0.74)), M.mul(S, f.M), SHADOW_TINT, { mode: MODE.unlit }); }
      gl.disable(gl.STENCIL_TEST);
      // highlights on the ground
      const pulse = 0.5 + 0.5 * Math.sin(t * 5), R = scene.hlRange;
      const hl = (i, col, a, part) => { const r = R[i]; if (r) draw(scene.hl, null, [col[0], col[1], col[2], a], { mode: MODE.unlit }, r[part]); };
      if (ui.lastMove) for (const i of ui.lastMove) hl(i, [1, 1, 0.8], 0.12, 'fill');
      if (ui.moves) for (const i of ui.moves) { hl(i, [1, 0.84, 0.35], 0.16 + 0.08 * pulse, 'fill'); hl(i, [1, 0.84, 0.35], 0.5, 'edge'); }
      if (ui.fire) for (const f of ui.fire) { hl(f.at, [1, 0.25, 0.2], 0.14 + 0.1 * pulse, 'fill'); hl(f.at, [1, 0.3, 0.22], 0.75 + 0.2 * pulse, 'edge'); }
      if (ui.charge) for (const f of ui.charge) { hl(f.at, [1, 0.6, 0.15], 0.14 + 0.1 * pulse, 'fill'); hl(f.at, [1, 0.62, 0.2], 0.75 + 0.2 * pulse, 'edge'); }
      if (ui.hover != null && ui.hover >= 0) { hl(ui.hover, [1, 1, 1], 0.12, 'fill'); hl(ui.hover, [1, 1, 1], 0.45, 'edge'); }
      if (ui.sel != null) { hl(ui.sel, [1, 0.95, 0.7], 0.2, 'fill'); hl(ui.sel, [1, 0.97, 0.8], 0.95, 'edge'); }
      if (ui.group) for (const i of ui.group) { hl(i, [1, 0.95, 0.7], 0.14 + 0.1 * pulse, 'fill'); hl(i, [1, 0.97, 0.8], 0.85, 'edge'); }
      // the gold ring of units that still have orders to carry out, and the selected unit
      for (const d of units) if (!d.fall && (d.ordered || d.sel)) { const col = d.sel ? [1, 0.96, 0.75] : [1, 0.8, 0.25]; draw(model('bring' + d.u.type, () => baseRingModel(d.u.type)), M.mul(d.baseM, M.T(0, 0.004, 0)), [col[0], col[1], col[2], (d.sel ? 0.75 + 0.25 * pulse : 0.55 + 0.35 * pulse) * d.alpha], { mode: MODE.unlit }); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // the 3D flags that stand on objective hexes, in the holder's colours
    let flagCache = null, flagKey = '';
    function objFlags() {
      const sc = SV.SCENARIOS[st.bi], key = st.bi + ':' + JSON.stringify(st.ctrl);
      if (flagKey === key && flagCache) return flagCache;
      flagKey = key; flagCache = [];
      sc.obj.forEach((o, k) => {
        if (!o.hex) return; const i = SV.idx(o.hex[0], o.hex[1]), [x, z] = wc(i), y = topOf(st, i), c = st.ctrl[k];
        const px = x - 0.4, pz = z - 0.2, base = M.T(px, y, pz);
        flagCache.push({ M: base, cloth: M.mul(M.T(px, y + 0.73, pz), M.mul(M.Ry(WIND), M.S(0.85))), kind: c === 0 ? 0 : c === 1 ? 1 : 2, phase: k * 1.7, ground: y });
      });
      return flagCache;
    }
    // what to draw for each unit this frame
    function unitDraws(dt) {
      const out = [];
      if (!vis) return out;
      const alive = vis.units.filter(u => u.alive || over[u.id]);
      const selId = ui.sel != null ? (alive.find(u => u.at === ui.sel && !over[u.id]) || {}).id : null;
      for (const u of alive) {
        const o = over[u.id], P = o && o.p ? o.p : at3(u.at);
        // face the nearest enemy unless an animation says otherwise, turning smoothly
        let face = o && o.face != null ? o.face : null;
        if (face == null) { let best = 1e9; for (const e of alive) if (e.side !== u.side) { const Q = at3(e.at), d = Math.hypot(Q[0] - P[0], Q[2] - P[2]); if (d < best) { best = d; face = Math.atan2(Q[0] - P[0], Q[2] - P[2]); } } if (face == null) face = u.side === 0 ? Math.PI : 0; }
        let fc = faceCur[u.id]; if (fc == null) fc = face; let df = face - fc; df = Math.atan2(Math.sin(df), Math.cos(df)); fc += df * Math.min(1, dt * (o ? 14 : 5)); faceCur[u.id] = fc;
        const fall = o && o.fall ? o.fall : 0, alpha = o && o.alpha != null ? o.alpha : 1, walk = o && o.walk ? t * 13 : 0;
        const spent = st.turn === u.side && u.ordered && (u.fired || u.charged) && !o && st.phase === 'play';
        const base = M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(fc), M.S(US))), parts2 = [];
        const addM = (mesh, local, opt) => parts2.push(Object.assign({ mesh, M: M.mul(base, local) }, opt || {}));
        const shotAge = o && o.shot ? t - o.shot : 9, kick = shotAge < 0.18 ? (1 - shotAge / 0.18) : 0;
        const pose = o && o.charge ? 'charge' : o && o.aim ? 'present' : null;
        const bob = m => Math.abs(Math.sin(walk + m * 1.7)) * 0.022;
        const fallAt = (m, x, z) => fall ? M.mul(M.T(x, 0, z), M.mul(M.Rz(fall * 1.45 * (m % 2 ? 1 : -1)), M.T(0, -fall * 0.02, 0))) : M.T(x, 0, z);
        const fig = (key, fn, m, x, z, rot) => addM(model(key, fn), M.mul(fallAt(m, x, z), M.mul(M.T(0, bob(m), -kick * 0.02), M.Ry(rot || 0))));
        const n = u.type === 'cannon' ? Math.min(2, u.str) : u.str, nat = u.nat;
        addM(model('base' + u.type + u.side, () => baseModel(u.type, u.side)), fall ? M.T(0, -fall * 0.03, 0) : ID, { noShadow: true });
        if (u.type === 'cannon') {
          addM(model('cannon' + u.side, () => cannonModel(u.side)), M.mul(M.T(0, 0.026, 0.06 - kick * 0.09), fall ? M.Rz(fall * 0.4) : ID));
          const crew = [[-0.19, -0.16], [0.19, -0.16]];
          for (let m = 0; m < n; m++) { const p = m === 0 ? 'crew' : (pose ? 'present' : 'shoulder'); fig('f' + nat + p + m, () => soldierModel(nat, p === 'present' ? 'shoulder' : p, m), m, crew[m][0], crew[m][1] + 0.0, 0); }
        } else if (u.type === 'dragoon') {
          const slots = [[0, 0.1], [-0.12, -0.13], [0.12, -0.13], [0, -0.3], [-0.2, -0.32]];
          for (let m = 0; m < n; m++) fig('r' + nat + u.side + (m % 4), () => riderModel(nat, u.side, m % 4), m, slots[m][0], slots[m][1] + 0.0, 0);
        } else if (u.type === 'light') {
          const slots = [[-0.15, 0.12], [0.15, 0.1], [0.0, -0.02], [-0.17, -0.14], [0.16, -0.15]];
          for (let m = 0; m < n; m++) { const p = pose === 'charge' ? 'charge' : m % 3 === 0 ? 'kneel' : (pose || 'shoulder'); const v = nat === 'mil' || nat === 'rif' ? m : 0; fig('f' + nat + p + v, () => soldierModel(nat, p, v), m, slots[m][0], slots[m][1] + 0.03, (hash2(u.id, m) - 0.5) * 0.5); }
        } else {
          const fc2 = n <= 4 ? n : Math.ceil(n / 2), two = n > fc2;
          for (let m = 0; m < n; m++) { const rank = m < fc2 ? 0 : 1, c = rank ? m - fc2 : m, rn = rank ? n - fc2 : fc2; const x = (c - (rn - 1) / 2) * 0.14 + rank * 0.07, z = (two ? 0.1 : 0.06) - rank * 0.13; const p = pose || 'shoulder', v = nat === 'mil' || nat === 'rif' ? m : 0; fig('f' + nat + p + v, () => soldierModel(nat, p, v), m, x, z, 0); }
        }
        if (u.o) {
          // an officer and the colours
          const back = u.type === 'line' ? -0.13 : u.type === 'light' ? -0.2 : -0.26, bx = u.type === 'dragoon' || u.type === 'cannon' ? -0.24 : -0.17;
          if (u.type === 'line' || u.type === 'light') { fig('of' + nat, () => soldierModel(nat, 'officer', 1, 'officer'), 5, 0.18, back, 0.2); fig('fb' + nat, () => soldierModel(nat, 'bearer', 2), 6, bx, back, 0); addM(model('cloth' + u.side, () => clothModel(u.side)), M.mul(fallAt(6, bx - 0.012, back + 0.075), M.mul(M.T(0, 0.71 + bob(6), 0), M.mul(M.Ry(WIND - fc), M.S(0.8)))), { mode: MODE.flag, phase: u.id }); }
          else { addM(model('pole72', () => poleModel(0.72)), M.T(bx, 0.02, back)); addM(model('cloth' + u.side, () => clothModel(u.side)), M.mul(M.T(bx, 0.73, back), M.mul(M.Ry(WIND - fc), M.S(0.8))), { mode: MODE.flag, phase: u.id }); }
        }
        const k = 0.35 + 0.65 * alpha;
        out.push({ u, pos: P, ground: P[1], parts: parts2, baseM: base, tint: [k * (spent ? 0.82 : 1), k * (spent ? 0.82 : 1), k * (spent ? 0.82 : 1), 1], desat: spent ? 0.75 : 0, alpha: alpha * (1 - fall * 0.8), fall, sel: u.id === selId, ordered: u.ordered && st.turn === u.side && st.phase === 'play' && !spent && u.side === viewer });
      }
      return out;
    }

    // ---------- the 2D layer: labels, badges, markers, dice, smoke ----------
    const hits = [];
    const puffCache = {};
    function puff(col) {
      if (puffCache[col]) return puffCache[col];
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = k ? 12 : 0, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r * 0.8, rr = k ? 16 : 22; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${col},0.5)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
      return (puffCache[col] = c);
    }
    function pill(x, y, w, h, fill, stroke) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); } }
    function die(x, y, sz, v, hit, back) {
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-sz / 2 + 2, -sz / 2 + 3, sz, sz, sz * 0.2); else ctx.rect(-sz / 2 + 2, -sz / 2 + 3, sz, sz); ctx.fill();
      const g = ctx.createLinearGradient(0, -sz / 2, 0, sz / 2); g.addColorStop(0, hit ? '#e0383c' : back ? '#fff6dc' : '#f3ead2'); g.addColorStop(1, hit ? '#9c1a20' : back ? '#e8c88a' : '#d6c8a4');
      ctx.fillStyle = g; ctx.strokeStyle = hit ? '#5a0c10' : back ? '#a0601a' : '#6a5a3a'; ctx.lineWidth = back ? 2.5 : 1.5; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-sz / 2, -sz / 2, sz, sz, sz * 0.2); else ctx.rect(-sz / 2, -sz / 2, sz, sz); ctx.fill(); ctx.stroke();
      const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[v] || [];
      ctx.fillStyle = hit ? '#fff' : v === 1 ? '#a0601a' : '#2a1a0a';
      for (const [px, py] of P) { ctx.beginPath(); ctx.arc(px * sz * 0.26, py * sz * 0.26, sz * (v === 1 ? 0.13 : 0.085), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0;
      if (!st || !vis) return;
      const boxes = [], free = (x, y, w, h) => !boxes.some(o => x < o[2] && x + w > o[0] && y < o[3] && y + h > o[1]);
      const place = (x, y, w, h, dirs, optional) => { for (const k of dirs || [0, 1, -1, 2, -2, 3]) { const yy = y + k * (h + 3); if (free(x - w / 2, yy - h / 2, w, h)) { boxes.push([x - w / 2, yy - h / 2, x + w / 2, yy + h / 2]); return yy; } } if (optional) return null; boxes.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); return y; };
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      // move dots
      if (ui.moves) for (const i of ui.moves) { const P = at3(i), p = project([P[0], P[1] + 0.02, P[2]]); if (!p) continue; const r = Math.max(4, p[2] * 0.075), ry = r * Math.max(0.4, Math.sin(cam.pitch)); ctx.fillStyle = 'rgba(40,24,4,.45)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 1.5, r, ry, 0, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(255,214,96,${0.8 + pulse * 0.2})`; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, ry, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,250,220,.9)'; ctx.lineWidth = 1.2; ctx.stroke(); }
      // smoke, flashes, sparks
      for (let n = parts.length - 1; n >= 0; n--) {
        const q = parts[n], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(n, 1); continue; } if (a < 0) continue;
        if (q.ball) { const p = project([q.P0[0] + (q.P1[0] - q.P0[0]) * a, q.P0[1] + 0.3 + Math.sin(a * Math.PI) * 0.8, q.P0[2] + (q.P1[2] - q.P0[2]) * a]); if (p) { ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2, p[2] * 0.035), 0, TAU); ctx.fill(); } continue; }
        const tt = t - q.t0, dr = q.drag ? (1 - Math.exp(-q.drag * tt)) / q.drag : tt, wind = q.kind === 'smoke' || q.kind === 'dust' ? [0.09 * tt, 0.07 * tt, 0.03 * tt] : [0, 0, 0];
        const p = project([q.p[0] + q.v[0] * dr + wind[0], q.p[1] + q.v[1] * dr + wind[1] - (q.grav ? 3 * tt * tt : 0), q.p[2] + q.v[2] * dr + wind[2]]); if (!p) continue;
        if (q.kind === 'smoke' || q.kind === 'dust') { const s = q.r * p[2] * (1 + a * q.grow) * 2.4, al = Math.min(1, a * 8) * (1 - a) * (q.kind === 'dust' ? 0.8 : 0.95); ctx.globalAlpha = al; ctx.drawImage(puff(q.kind === 'dust' ? '120,96,64' : '238,234,226'), p[0] - s / 2, p[1] - s / 2, s, s); ctx.globalAlpha = 1; continue; }
        if (q.kind === 'flash') { const s = q.r * p[2] * (1.2 - a * 0.5); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], s); g.addColorStop(0, `rgba(255,240,190,${1 - a})`); g.addColorStop(0.35, `rgba(255,170,60,${0.8 * (1 - a)})`); g.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], s, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; continue; }
        if (q.add) ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${q.col},${1 - a})`; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.2, q.r * p[2]), 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      }
      // unit badges and hit boxes
      const badgeList = [];
      for (const u of vis.units) {
        const o = over[u.id]; if (!u.alive && !o) continue; if (o && o.fall) continue;
        const P = o && o.p ? o.p : at3(u.at), foot = project(P), head = project([P[0], P[1] + (u.type === 'dragoon' ? 0.78 : 0.69), P[2]]); if (!foot || !head) continue;
        const s = foot[2], r = Math.max(7.5, Math.min(12.5, s * 0.07));
        badgeList.push({ u, o, foot, head, r, d: foot[3] });
        if (u.alive && !o) hits.push({ i: u.at, x0: foot[0] - s * 0.44, x1: foot[0] + s * 0.44, y0: head[1] - r * 2, y1: foot[1] + s * 0.14, d: foot[3] });
      }
      badgeList.sort((a, b) => b.d - a.d);
      for (const B of badgeList) {
        const { u, head, r } = B, bx = head[0], by = head[1];
        const spent = u.ordered && (u.fired || u.charged), myTurn = st.phase === 'play' && st.turn === u.side, active = myTurn && u.ordered && !spent && u.side === viewer, dim = myTurn && spent;
        boxes.push([bx - r - 2, by - r - 2, bx + r + 2, by + r + 2]);
        ctx.save(); ctx.globalAlpha = dim ? 0.55 : 1;
        ctx.beginPath(); ctx.arc(bx + 0.5, by + 1.8, r + 0.8, 0, TAU); ctx.fillStyle = 'rgba(20,10,2,.4)'; ctx.fill(); // a cheap drop shadow
        ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fillStyle = dim ? '#6a6458' : SIDE_COL[u.side]; ctx.fill();
        ctx.lineWidth = active ? 2.6 : 1.8; ctx.strokeStyle = active ? '#ffd45a' : '#f4ead0'; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(r * 1.25)}px "Barlow Semi Condensed", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(u.str), bx, by + 0.5);
        // strength pips under the badge: filled for what is left
        if (u.max > 1 && r > 8) { const pw = 4, gap = 1.5, tot = u.max * pw + (u.max - 1) * gap; for (let k = 0; k < u.max; k++) { ctx.fillStyle = k < u.str ? '#f4ead0' : 'rgba(30,20,10,.55)'; ctx.fillRect(bx - tot / 2 + k * (pw + gap), by + r + 2.5, pw, 3); } }
        if (active) { ctx.font = `${Math.round(r * 1.05)}px sans-serif`; ctx.fillStyle = '#ffd45a'; ctx.strokeStyle = 'rgba(40,24,4,.8)'; ctx.lineWidth = 3; ctx.strokeText('✦', bx + r * 1.15, by - r * 0.9); ctx.fillText('✦', bx + r * 1.15, by - r * 0.9); }
        ctx.restore();
      }
      // targets: a pill with the dice you'd roll, kept clear of badges and of each other
      const tag = (i, col, sym, dice) => {
        const P = at3(i), anchor = project([P[0], P[1] + 0.8, P[2]]); if (!anchor) return; const sz = clamp(anchor[2] * 0.15, 10.5, 17);
        ctx.font = `800 ${Math.round(sz)}px "Barlow Semi Condensed", Arial, sans-serif`; const txt = `${sym} ${dice}`, w = ctx.measureText(txt).width + sz * 1.5 + 9, h = sz + 8;
        const y = place(anchor[0], anchor[1] - h / 2 - 6, w, h, [0, -1, 1, -2, 2]), bob = 2.5 * pulse;
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(anchor[0], y + h / 2 - bob); ctx.lineTo(anchor[0], Math.max(y + h / 2 - bob, anchor[1])); ctx.stroke();
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 8; pill(anchor[0] - w / 2, y - h / 2 - bob, w, h, 'rgba(30,14,6,.88)', col); ctx.restore();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, anchor[0] - w / 2 + 6, y + 1 - bob);
        die(anchor[0] + w / 2 - sz * 0.7 - 4, y - bob, sz * 0.92, 5, false, false);
      };
      // intents: what an enemy unit will likely do next turn, as dashed arrows (help.js intents)
      if (ui.intents) for (const it of ui.intents) {
        let from = it.from;
        for (const s of it.steps) {
          const to = s.kind === 'move' ? s.to : s.kind === 'exit' ? null : s.at; if (to == null) continue;
          const A = at3(from), B = at3(to), a = project([A[0], A[1] + 0.35, A[2]]), b = project([B[0], B[1] + 0.35, B[2]]); if (!a || !b) continue;
          const col = s.kind === 'move' ? 'rgba(255,236,190,.95)' : s.kind === 'charge' ? '#ffa53a' : '#ff5a4e', ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = Math.max(9, Math.min(15, b[2] * 0.1));
          ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(30,14,6,.7)'; ctx.lineWidth = 5.5; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 18;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] - Math.cos(ang) * hl * 0.6, b[1] - Math.sin(ang) * hl * 0.6); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = col; ctx.strokeStyle = 'rgba(30,14,6,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - Math.cos(ang - 0.45) * hl, b[1] - Math.sin(ang - 0.45) * hl); ctx.lineTo(b[0] - Math.cos(ang + 0.45) * hl, b[1] - Math.sin(ang + 0.45) * hl); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
          if (s.kind === 'move') from = to;
        }
      }
      if (ui.fire) for (const f of ui.fire) tag(f.at, '#ff5a4e', '◎', f.dice);
      if (ui.charge) for (const f of ui.charge) tag(f.at, '#ffa53a', '⚔', f.dice);
      // objectives: one name per group of neighbouring objectives with the same name, a ★ chip per hex
      const sc = SV.SCENARIOS[st.bi], groups = [];
      sc.obj.forEach((o, k) => { if (!o.hex) return; const i = SV.idx(o.hex[0], o.hex[1]); let g = groups.find(G => G.label === o.label && G.items.some(it => SV.dist(it.i, i) <= 1)); if (!g) groups.push(g = { label: o.label, items: [] }); g.items.push({ o, k, i }); });
      const holdCol = c => c === 0 ? '#c4d6ff' : c === 1 ? '#ffc4bc' : '#f4ead0';
      for (const g of groups) {
        let sx = 0, sy = 0, by = -1e9, n = 0, s = 12;
        for (const it of g.items) { const P = at3(it.i), p = project([P[0], P[1], P[2] + 0.0]); if (!p) continue; sx += p[0]; sy += p[1]; by = Math.max(by, p[1]); n++; s = p[2];
          // a chip by the flag
          const fp = project([P[0] - 0.4, P[1] + 0.8, P[2] - 0.2]); if (fp) { const txt = '★' + it.o.vp; ctx.font = `800 ${Math.max(10, Math.min(13, s * 0.11))}px "Barlow Semi Condensed", Arial, sans-serif`; const w = ctx.measureText(txt).width + 8, c = st.ctrl[it.k]; const yy = place(fp[0], fp[1] - 9, w, 15, [0, -1, 1]); pill(fp[0] - w / 2, yy - 7.5, w, 15, c === 0 ? 'rgba(28,52,120,.9)' : c === 1 ? 'rgba(140,20,26,.9)' : 'rgba(40,28,12,.85)', 'rgba(244,234,208,.8)'); ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, fp[0], yy + 0.5); }
        }
        if (!n) continue;
        const txt = g.items.length > 1 ? g.label : `${g.label} ★${g.items[0].o.vp}`, c = st.ctrl[g.items[0].k];
        const fs = vw < 640 ? Math.max(10, Math.min(13, s * 0.13)) : Math.max(12, Math.min(15, s * 0.13)); ctx.font = `600 ${fs}px "IM Fell English SC", Georgia, serif`; const w = ctx.measureText(txt).width + 12, h = fs + 6;
        const x = sx / n, y0 = (g.items.length > 1 ? by : sy / n) + Math.max(12, s * 0.3), y = place(x, y0, w, h, [0, 1, 2, -1, 3], true); if (y == null) continue; // no room: the ★ chips still mark it
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1; ctx.fillStyle = 'rgba(36,24,10,.82)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.restore();
        ctx.strokeStyle = 'rgba(201,160,74,.75)'; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2 + 2.5, y - h / 2 + 2.5, w - 5, h - 5);
        ctx.fillStyle = holdCol(c); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 1);
      }
      // exit edges
      for (const o of sc.obj) if (o.type === 'exit') {
        const zEdge = o.edge === 0 ? -(FZ + 0.05) : FZ + 0.05, p = project([0, FTOP, zEdge]); if (!p) continue;
        const live = !o.need || st.keys[o.need], up = project([0, FTOP, zEdge + (o.edge === 0 ? -1 : 1)]), arrow = up && up[1] < p[1] ? '▲' : '▼';
        const txt = `${arrow} ${o.label} ★${o.vp} each ${arrow}`; ctx.font = `600 ${vw < 640 ? 12 : 14}px "IM Fell English SC", Georgia, serif`; const w = ctx.measureText(txt).width + 16, h = vw < 640 ? 18 : 20;
        const y = place(p[0], Math.max(12, Math.min(vh - 12, p[1])), w, h, [0, 1, -1]);
        ctx.globalAlpha = live ? 1 : 0.55; pill(p[0] - w / 2, y - h / 2, w, h, o.side === 0 ? 'rgba(28,52,120,.88)' : 'rgba(140,20,26,.88)', 'rgba(244,234,208,.8)');
        ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, p[0], y + 1); ctx.globalAlpha = 1;
      }
      // dice
      for (const d of diceShow) {
        const p = project([d.P[0], d.P[1] + 1.05, d.P[2]]); if (!p) continue; const sz = Math.max(22, Math.min(34, p[2] * 0.2)), n = d.dice.length, age = t - (d.t0 || t);
        if (!n) { ctx.font = '800 14px "Barlow Semi Condensed", Arial, sans-serif'; const w = ctx.measureText('No dice').width + 16; pill(p[0] - w / 2, p[1] - 11, w, 22, 'rgba(30,14,6,.85)', 'rgba(244,234,208,.7)'); ctx.fillStyle = '#f4ead0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('No dice', p[0], p[1] + 1); }
        d.dice.forEach((v, m) => { const k = clamp((age - m * 0.06) / 0.25, 0, 1), x = p[0] + (m - (n - 1) / 2) * sz * 1.25, y = p[1] - (1 - k) * 26 + Math.sin(k * Math.PI) * -6; ctx.globalAlpha = k; die(x, y, sz, k < 1 ? 1 + Math.floor((t * 20 + m) % 6) : v, k >= 1 && v >= 5, k >= 1 && v === 1); ctx.globalAlpha = 1; });
      }
      for (let n = labels.length - 1; n >= 0; n--) {
        const l = labels[n], a = (t - l.t0) / 1.8; if (a >= 1) { labels.splice(n, 1); continue; }
        const p = project([l.P[0], l.P[1] + 1.1, l.P[2]]); if (!p) continue; const y = p[1] - a * 30;
        ctx.globalAlpha = a < 0.8 ? 1 : (1 - a) / 0.2; ctx.font = `400 ${Math.max(17, Math.min(24, p[2] * 0.2))}px "IM Fell English SC", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(l.text).width + 22; ctx.fillStyle = 'rgba(36,24,10,.9)'; ctx.fillRect(p[0] - w / 2, y - 15, w, 30); ctx.strokeStyle = 'rgba(201,160,74,.8)'; ctx.strokeRect(p[0] - w / 2 + 3, y - 12, w - 6, 24); ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1;
      }
    }

    // ---------- input: tap, drag a unit, orbit, pinch, pan ----------
    function hit(sx, sy) { let best = null; for (const b of hits) if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1 && (!best || b.d < best.d)) best = b; return best ? best.i : cellAt(sx, sy); }
    let down = null, pinch = null, lookT = null; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const panBy = (dx, dy) => { const s = cam.dist * 0.0016 * (900 / Math.max(500, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx = clamp(cam.ty.tx - (dx * c + dy * si) * s, -7, 7); cam.ty.tz = clamp(cam.ty.tz - (-dx * si + dy * c) * s, -4.6, 4.6); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, local(e)); ov.setPointerCapture(e.pointerId);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; }
      const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, cell: hit(sx, sy), moved: false, pan: e.button === 2 || e.shiftKey };
      // a long press looks (the piece's card) without acting
      const d0 = down; clearTimeout(lookT); lookT = setTimeout(() => { if (down === d0 && !d0.moved && !pinch && hooks.look) { d0.look = true; hooks.look(d0.cell, d0.x, d0.y); } }, 550);
    });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; cam.ty.dist = clampD(pinch.dist * pinch.d / d); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (!down.pan && down.cell >= 0 && hooks.dragStart) down.drag = hooks.dragStart(down.cell); }
        if (down.drag) hooks.dragOver && hooks.dragOver(hit(sx, sy));
        else if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.ty.yaw -= dx * 0.008; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.005, 0.3, 1.45); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hit(sx, sy), sx, sy);
    });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const [sx, sy] = local(e), c = hit(sx, sy), d = down; down = null; if (!d) return; clearTimeout(lookT); if (d.look) return; if (d.drag) return hooks.drop && hooks.drop(c); if (!d.moved) { if (seqOn && cur) return skip(false); hooks.onTap && hooks.onTap(c, sx, sy); } });
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; if (down && down.drag && hooks.drop) hooks.drop(-1); down = null; });
    // a finger lifting also "leaves": only the mouse leaving the field closes the hover card
    ov.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(-1); });
    ov.addEventListener('wheel', e => { e.preventDefault(); cam.ty.dist = clampD(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => { const f = cam.fitted, untouched = Math.abs(cam.ty.dist - cam.fitD) < 0.01; resize(); if (f && untouched) { cam.ty.pitch = pitchOf(angle); fit(false); } }).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    return {
      setState, busy, resize, hitAt: hit, skip, replay, hold: b => { held = !!b; }, get held() { return held; },
      debugKind: () => (cur && cur.steps[cur.i] ? cur.steps[cur.i].kind : null), _debug: { cam, project, at3, seqCam: () => seqCam },
      get angle() { return angle; },
      setAngle: a => { angle = a; cam.ty.pitch = pitchOf(a); const f = fitView(pitchOf(a), cam.ty.yaw); cam.fitD = f.d; cam.ty.dist = f.d; cam.ty.tx = f.tx; cam.ty.tz = f.tz; try { localStorage.setItem('sv:view', a); } catch (e) { /* blocked */ } },
      rotate: d => { cam.ty.yaw += d; },
      zoom: f => { cam.ty.dist = clampD(cam.ty.dist / f); },
      fit: () => fit(false),
      cellScreen: i => { const P = at3(i), p = project(P); return p ? [p[0], p[1]] : [0, 0]; },
      // a points beat: "+1 ★" rises over the hex where it was won
      float: (i, text, col) => { if (st && i != null && i >= 0) label(text, at3(i), col || '#ffd56b'); },
      // the tour and the 💡 line bring a hex into view (the camera eases there)
      focus: i => { if (i == null || i < 0) return; const [x, z] = wc(i); cam.ty.tx = clamp(x, -7, 7); cam.ty.tz = clamp(z, -4.6, 4.6); },
      // a hex's place on the stage now, or null when it is behind the camera or off the stage
      hexScreen: i => { if (!st) return null; const P = at3(i), p = project([P[0], P[1] + 0.3, P[2]]); return p && p[0] >= 0 && p[0] <= vw && p[1] >= 0 && p[1] <= vh ? [p[0], p[1]] : null; },
      _cam: o => { Object.assign(cam.ty, o); Object.assign(cam, o); } // for screenshots and tests
    };
  }
  // unit-key icons drawn from the same miniatures, so the key matches the field
  const icon2d = RND.icon; let IC = null;
  function icon3d(nat, type, size) {
    try {
      if (!IC) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 192;
        const gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('no gl');
        const pr = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
        gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
        const U = {}; for (const k of ['uVP', 'uM', 'uTime', 'uMode', 'uPhase', 'uLight', 'uEye', 'uFogC', 'uTint', 'uDesat', 'uRim']) U[k] = gl.getUniformLocation(pr, k);
        const at = ['aP', 'aN', 'aC'].map(n => gl.getAttribLocation(pr, n)); at.forEach(a => gl.enableVertexAttribArray(a));
        IC = { cv, gl, U, at, meshes: {} };
      }
      const { cv, gl, U, at, meshes } = IC, side = nat === 'brit' || nat === 'hes' || nat === 'jag' ? 1 : 0;
      const get = (k, fn) => { if (!meshes[k]) { const buf = gl.createBuffer(), d = fn(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); meshes[k] = { buf, n: d.length / 9 }; } return meshes[k]; };
      const parts = [[get('base' + type + side, () => baseModel(type, side)), ID0]];
      const fig = (pose, v, x, z, r) => parts.push([get('f' + nat + pose + v, () => soldierModel(nat, pose, v)), M.mul(M.T(x, 0.026, z), M.Ry(r || 0))]);
      if (type === 'cannon') { parts.push([get('cannon' + side, () => cannonModel(side)), M.T(0, 0.026, 0.06)]); fig('crew', 0, -0.19, -0.16); }
      else if (type === 'dragoon') parts.push([get('r' + nat + side + 0, () => riderModel(nat, side, 0)), M.T(0, 0.026, 0.02)]);
      else if (type === 'light') { fig('kneel', 0, -0.13, 0.1, 0.2); fig('shoulder', 1, 0.12, 0.0, -0.2); fig('shoulder', 2, -0.02, -0.15, 0.1); }
      else { fig('shoulder', 0, -0.14, 0.04); fig('shoulder', 0, 0, 0.04); fig('shoulder', 0, 0.14, 0.04); }
      const k = type === 'dragoon' ? 1.12 : type === 'cannon' ? 0.98 : 0.9, eye = [0.6 * k, 0.5 * k, 0.76 * k], VP = M.mul(M.persp(0.62, 1, 0.05, 20), M.look(eye, [0, type === 'dragoon' ? 0.27 : 0.17, 0], [0, 1, 0]));
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform3fv(U.uFogC, PAL.back); gl.uniform1f(U.uTime, 0);
      gl.uniform1f(U.uMode, 0); gl.uniform1f(U.uDesat, 0); gl.uniform1f(U.uRim, 0.55); gl.uniform1f(U.uPhase, 0); gl.uniform4fv(U.uTint, [1, 1, 1, 1]);
      for (const [m, mm] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(at[0], 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(at[1], 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(at[2], 3, gl.FLOAT, false, 36, 24); gl.uniformMatrix4fv(U.uM, false, mm); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
      const out = document.createElement('canvas'); out.width = out.height = size; out.getContext('2d').drawImage(cv, 0, 0, size, size);
      return out.toDataURL();
    } catch (e) { return icon2d ? icon2d(nat, type, size) : ''; }
  }
  const ID0 = M.id();
  if (typeof document !== 'undefined') RND.icon = icon3d;
  RND._buildScene = buildScene; // for tests
  RND.Renderer2D = RND.Renderer;
  RND.Renderer = Renderer;
})(typeof window !== 'undefined' ? window : globalThis);
