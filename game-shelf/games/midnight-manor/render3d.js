/* Midnight Manor: the mansion in 3D (WebGL 1, no libraries).
 * A dollhouse you look down into: each room tile drops into place as its door opens, with real walls, doorways,
 * staircases going up or down into a stair well, windows, the front doors and a lantern-lit garden. Furniture and the
 * four pets are small models; candle, fire and lantern light pool around them, and the moon casts their shadows.
 * The floor you're looking at is solid, the one below shows dimly through, and floors above lift away.
 * Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan. Labels, name tags, speech bubbles, cards,
 * sparkles and the magnifier are drawn on a 2D layer on top. Taps are ray-picked against the board.
 * Same public API as render.js (the 2D fallback), so ui.js works with either. */
(function (root) {
  'use strict';
  const MM = root.MM, ART = root.MMArt, TAU = Math.PI * 2;
  const C = ART.C, WPX = ART.W, DWPX = 58;            // px sizes used by the game logic (one room = C px)
  const LH = 1.15, WH = 0.34, WT = WPX / C, DWU = DWPX / C, MID = (1 - DWU) / 2;
  const LV = f => (f - 1) * LH;                       // the height of a floor: cellar below, upper above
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
    ap4(m, p) { const [x, y, z] = p; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; },
    inv(m) { // general 4x4 inverse (for ray picking)
      const a = m, o = new Array(16);
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return M.id(); d = 1 / d;
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
      return o;
    }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  // ---------- geometry builder: flat-shaded triangles, 9 floats a vertex (position, normal, colour) ----------
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), Cc = M.ap(m, c), n = norm(cross(sub(B, A), sub(Cc, A))); d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], Cc[0], Cc[1], Cc[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.1); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade(col, 0.85)); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.93)); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.93)); },
      // box by its corners
      bx(x0, y0, z0, x1, y1, z1, col, ct) { b.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), col, ct); },
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2), P(tw / 2, h, td / 2), P(tw / 2, h, -td / 2), P(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.08)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings, colFn) { seg = seg || 8; const R = rings || 5, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, cc = colFn ? colFn(i, k) : col; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), cc); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), cc); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), cc); } } },
      // an upright prism from a top-view outline (x,z points, counter-clockwise seen from above)
      prism(pts, y0, y1, col, ct) { const n = pts.length; for (let k = 0; k < n; k++) { const a = pts[k], c = pts[(k + 1) % n]; b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], col); } for (let k = 1; k < n - 1; k++) { b.tri([pts[0][0], y1, pts[0][1]], [pts[k + 1][0], y1, pts[k + 1][1]], [pts[k][0], y1, pts[k][1]], ct || shade(col, 1.1)); b.tri([pts[0][0], y0, pts[0][1]], [pts[k][0], y0, pts[k][1]], [pts[k + 1][0], y0, pts[k + 1][1]], shade(col, 0.6)); } },
      // a flat ring lying on y=0
      ring(r0, r1, seg, col, gap) { for (let k = 0; k < seg; k++) { if (gap && k % gap === gap - 1) continue; const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], col); } }
    };
    return b;
  }
  const srand = ART.srand;

  // ---------- furniture (origin at the slot, on the floor, facing +z: toward the front door) ----------
  const WOOD = hex('#5a3820'), WOOD2 = hex('#3b2414'), GOLD = hex('#d8b25a'), BRASS = hex('#b8913f'), STONE = hex('#8a7f74'), DARK = hex('#151018'), CREAM = hex('#efe6cf'), SILVER = hex('#b9c0cc');
  const FURN = {
    bookcase(b, r) {
      b.bx(-0.15, 0, -0.085, 0.15, 0.36, -0.07, WOOD2); // back
      for (const x of [-0.15, 0.135]) b.bx(x, 0, -0.085, x + 0.015, 0.36, 0.03, WOOD);
      b.bx(-0.16, 0.355, -0.095, 0.16, 0.375, 0.04, shade(WOOD, 1.15));
      const cols = ['#8c2b2b', '#2f5d8c', '#3e7a4a', '#c99a3b', '#6a3d8c', '#b85c2e', '#2b6b6b', '#d4c4a0'].map(hex);
      for (let s = 0; s < 4; s++) {
        const y = 0.012 + s * 0.086; b.bx(-0.135, y - 0.012, -0.07, 0.135, y, 0.028, WOOD);
        let x = -0.132; while (x < 0.12) { const w = 0.012 + r() * 0.014, h = 0.05 + r() * 0.025; if (x + w > 0.133) break; b.bx(x, y, -0.06, x + w, y + h, 0.016 + r() * 0.008, cols[(r() * cols.length) | 0]); x += w + 0.002; }
      }
    },
    piano(b) {
      const outline = [[-0.13, 0.12], [0.13, 0.12], [0.135, 0.0], [0.1, -0.07], [0.04, -0.11], [0.0, -0.16], [-0.13, -0.16]];
      const blk = hex('#17161d');
      for (const [x, z] of [[-0.11, 0.1], [0.11, 0.1], [-0.08, -0.13]]) b.cyl(x, 0, z, 0.012, 0.1, 6, blk);
      b.prism(outline, 0.1, 0.165, blk, hex('#2a2933'));
      b.bx(-0.13, 0.13, 0.12, 0.13, 0.15, 0.17, CREAM); // keys
      for (let k = 0; k < 14; k++) if (k % 7 !== 2 && k % 7 !== 6) b.bx(-0.125 + k * 0.018, 0.15, 0.12, -0.115 + k * 0.018, 0.158, 0.145, DARK);
      b.bx(-0.13, 0.12, 0.165, 0.13, 0.13, 0.175, blk);
      b.push(M.T(-0.13, 0.165, 0)).push(M.Rz(-0.55)).push(M.T(0.13, 0, 0)); b.prism(outline.map(([x, z]) => [x * 0.98, z * 0.98]), 0, 0.008, blk, hex('#33323d')); b.pop().pop().pop();
      b.bx(0.0, 0.165, -0.02, 0.006, 0.26, 0.0, BRASS); // lid prop
      b.bx(-0.08, 0.165, 0.09, 0.08, 0.22, 0.1, blk); // music stand
      b.bx(-0.07, 0.0, 0.2, 0.07, 0.07, 0.25, hex('#2a1a12'), hex('#5a1f2c')); // bench
    },
    clock(b) {
      const w = hex('#4a2a14'), w2 = hex('#6a4022');
      b.bx(-0.06, 0, -0.045, 0.06, 0.06, 0.045, w);
      b.bx(-0.045, 0.06, -0.035, 0.045, 0.27, 0.035, w2);
      b.bx(-0.03, 0.1, 0.034, 0.03, 0.24, 0.038, hex('#1a1210')); b.ball(0, 0.13, 0.038, 0.014, GOLD, 8, 4); b.bx(-0.002, 0.13, 0.036, 0.002, 0.23, 0.039, GOLD);
      b.bx(-0.06, 0.27, -0.045, 0.06, 0.37, 0.045, w);
      b.frus(0, 0.37, 0, 0.12, 0.03, 0.09, 0.06, 0.05, w2);
      b.push(M.T(0, 0.32, 0.045)).push(M.Rx(Math.PI / 2)); b.cyl(0, 0, 0, 0.036, 0.006, 14, CREAM, null, CREAM); b.cyl(0, -0.002, 0, 0.041, 0.006, 14, GOLD); b.pop().pop();
      b.bx(-0.002, 0.318, 0.052, 0.002, 0.345, 0.054, DARK); b.bx(-0.002, 0.318, 0.052, 0.02, 0.322, 0.054, DARK);
    },
    fireplace(b) {
      const st = hex('#857565'), st2 = hex('#6c5e52');
      b.bx(-0.17, 0, -0.05, 0.17, 0.012, 0.09, hex('#5a5048'));
      for (const x of [-0.16, 0.1]) b.bx(x, 0.012, -0.06, x + 0.06, 0.22, 0.05, st);
      b.bx(-0.1, 0.17, -0.06, 0.1, 0.22, 0.05, st2);
      b.bx(-0.1, 0.012, -0.06, 0.1, 0.17, -0.04, hex('#0d0807')); b.bx(-0.1, 0.012, -0.06, 0.1, 0.02, 0.04, hex('#1a1210'));
      b.bx(-0.185, 0.22, -0.075, 0.185, 0.245, 0.07, WOOD, shade(WOOD, 1.2));
      b.bx(-0.13, 0.245, -0.07, 0.13, 0.36, -0.02, st2); // chimney breast
      b.push(M.T(0, 0.035, 0.0)).push(M.Rz(Math.PI / 2)); b.cyl(0, -0.07, 0, 0.016, 0.14, 6, hex('#4a2a14')); b.pop().pop();
      b.push(M.T(0, 0.05, -0.015)).push(M.Ry(0.4)).push(M.Rz(Math.PI / 2)); b.cyl(0, -0.06, 0, 0.014, 0.12, 6, hex('#5a3418')); b.pop().pop().pop();
      for (const x of [-0.14, 0.14]) { b.cyl(x, 0.245, 0.0, 0.009, 0.04, 6, CREAM); }
      b.cyl(0, 0.245, 0.0, 0.025, 0.035, 8, BRASS, 0.018);
    },
    armchair(b) {
      const v = hex('#7a1f2e'), v2 = hex('#9a2a3c');
      for (const [x, z] of [[-0.08, 0.07], [0.08, 0.07], [-0.08, -0.07], [0.08, -0.07]]) b.bx(x - 0.01, 0, z - 0.01, x + 0.01, 0.04, z + 0.01, WOOD2);
      b.bx(-0.1, 0.04, -0.09, 0.1, 0.085, 0.09, v);
      b.bx(-0.075, 0.085, -0.06, 0.075, 0.105, 0.085, v2);
      b.push(M.T(0, 0.08, -0.085)).push(M.Rx(-0.15)); b.bx(-0.1, 0, -0.02, 0.1, 0.17, 0.02, v); b.box(0, 0.172, 0, 0.18, 0.02, 0.04, v2); b.pop().pop();
      for (const x of [-0.1, 0.07]) { b.bx(x, 0.04, -0.08, x + 0.03, 0.14, 0.09, v); b.bx(x - 0.002, 0.14, -0.08, x + 0.032, 0.15, 0.095, v2); }
      b.bx(-0.1, 0.085, 0.088, 0.1, 0.09, 0.092, GOLD);
    },
    bed(b) {
      const frame = hex('#4a2a14'), quilt = hex('#4b3b8c'), quilt2 = hex('#6a58b0');
      b.bx(-0.13, 0, -0.16, 0.13, 0.07, 0.15, frame);
      b.bx(-0.12, 0.07, -0.15, 0.12, 0.1, 0.14, CREAM);
      b.bx(-0.125, 0.09, -0.04, 0.125, 0.11, 0.145, quilt, quilt2); b.bx(-0.125, 0.06, 0.14, 0.125, 0.11, 0.148, quilt);
      for (const x of [-0.06, 0.06]) b.box(x, 0.112, -0.11, 0.09, 0.03, 0.06, hex('#f6f1e6'));
      b.bx(-0.13, 0.07, -0.17, 0.13, 0.22, -0.15, frame, shade(frame, 1.3));
      for (const [x, z] of [[-0.13, -0.16], [0.13, -0.16], [-0.13, 0.15], [0.13, 0.15]]) b.cyl(x, 0, z, 0.009, 0.36, 6, frame);
      const cloth = hex('#5a2a4a');
      b.bx(-0.14, 0.355, -0.17, 0.14, 0.37, 0.16, cloth, shade(cloth, 1.2));
      for (const z of [-0.17, 0.155]) b.bx(-0.14, 0.32, z, 0.14, 0.355, z + 0.008, cloth);
      for (const x of [-0.14, 0.132]) b.bx(x, 0.32, -0.17, x + 0.008, 0.355, 0.16, cloth);
      for (const x of [-0.135, 0.12]) b.bx(x, 0.12, 0.13, x + 0.015, 0.33, 0.15, shade(cloth, 1.1)); // tied curtains
    },
    wardrobe(b) {
      const w = hex('#5a3518'), w2 = hex('#7a4a24');
      for (const x of [-0.11, 0.09]) b.bx(x, 0, -0.06, x + 0.02, 0.02, 0.06, WOOD2);
      b.bx(-0.12, 0.02, -0.07, 0.12, 0.34, 0.06, w);
      b.bx(-0.135, 0.34, -0.08, 0.135, 0.365, 0.075, w2, shade(w2, 1.2));
      for (const x of [-0.11, 0.004]) { b.bx(x, 0.04, 0.06, x + 0.106, 0.32, 0.066, w2); b.bx(x + 0.015, 0.06, 0.066, x + 0.091, 0.3, 0.069, shade(w2, 0.85)); }
      for (const x of [-0.012, 0.012]) b.ball(x, 0.18, 0.072, 0.007, GOLD, 6, 3);
    },
    desk(b) {
      const w = hex('#6a4022');
      for (const x of [-0.11, 0.1]) for (const z of [-0.055, 0.045]) b.bx(x, 0, z, x + 0.012, 0.12, z + 0.012, WOOD2);
      b.bx(0.04, 0.05, -0.06, 0.115, 0.12, 0.06, w); b.ball(0.077, 0.085, 0.062, 0.006, GOLD, 6, 3);
      b.bx(-0.125, 0.12, -0.07, 0.125, 0.14, 0.07, w, shade(w, 1.2));
      b.bx(-0.06, 0.14, -0.03, 0.03, 0.143, 0.05, hex('#f2ead6'));
      b.cyl(0.07, 0.14, -0.03, 0.014, 0.022, 8, DARK);
      b.push(M.T(0.07, 0.17, -0.03)).push(M.Rz(-0.4)); b.bx(-0.002, -0.01, -0.003, 0.004, 0.07, 0.003, CREAM); b.pop().pop();
      b.cyl(-0.09, 0.14, -0.04, 0.012, 0.004, 8, BRASS); b.cyl(-0.09, 0.144, -0.04, 0.006, 0.05, 6, CREAM);
      // a chair
      b.bx(-0.05, 0.0, 0.09, 0.05, 0.075, 0.15, w); b.bx(-0.05, 0.075, 0.14, 0.05, 0.17, 0.155, w);
    },
    trunk(b) {
      const t = hex('#2c4a7a'), t2 = hex('#3d5f96');
      b.bx(-0.11, 0, -0.065, 0.11, 0.1, 0.065, t);
      for (let k = 0; k < 6; k++) { const a0 = k / 6 * Math.PI, a1 = (k + 1) / 6 * Math.PI, z0 = Math.cos(a0) * 0.065, y0 = 0.1 + Math.sin(a0) * 0.04, z1 = Math.cos(a1) * 0.065, y1 = 0.1 + Math.sin(a1) * 0.04; b.quad([-0.11, y0, z0], [0.11, y0, z0], [0.11, y1, z1], [-0.11, y1, z1], t2); b.tri([0.11, 0.1, 0], [0.11, y1, z1], [0.11, y0, z0], t); b.tri([-0.11, 0.1, 0], [-0.11, y0, z0], [-0.11, y1, z1], t); }
      for (const x of [-0.07, 0.06]) { b.bx(x, -0.001, -0.067, x + 0.016, 0.1, 0.067, hex('#5a3a1e')); }
      b.bx(-0.02, 0.06, 0.064, 0.02, 0.1, 0.07, BRASS);
    },
    barrel(b) {
      const w = hex('#7a4f2a'), band = hex('#2e2a28');
      const one = (x, z, s) => { b.cyl(x, 0, z, 0.055 * s, 0.065 * s, 10, w, 0.065 * s, false); b.cyl(x, 0.065 * s, z, 0.065 * s, 0.065 * s, 10, w, 0.055 * s, shade(w, 1.25)); for (const y of [0.015, 0.11]) b.cyl(x, y * s, z, 0.059 * s + 0.002, 0.008, 10, band, 0.061 * s + 0.002, false); };
      one(-0.06, -0.03, 1); one(0.065, -0.04, 1); one(0.0, 0.07, 0.85);
    },
    mirror(b) {
      for (const s of [-1, 1]) { b.bx(s * 0.06 - 0.006, 0, -0.05, s * 0.06 + 0.006, 0.012, 0.05, WOOD2); b.cyl(s * 0.075, 0.01, 0, 0.007, 0.2, 6, GOLD); }
      b.push(M.T(0, 0.2, 0)).push(M.Rx(-0.1)); b.push(M.S(0.085, 0.15, 0.012)); b.ball(0, 0, 0, 1, GOLD, 16, 8); b.pop(); b.push(M.T(0, 0, 0.004)).push(M.S(0.07, 0.132, 0.012)); b.ball(0, 0, 0, 1, hex('#bfd3ea'), 16, 8); b.pop().pop(); b.pop().pop();
    },
    armor(b) {
      const s = SILVER, s2 = hex('#8e96a4');
      b.bx(-0.07, 0, -0.07, 0.07, 0.03, 0.07, STONE);
      for (const x of [-0.025, 0.025]) b.cyl(x, 0.03, 0, 0.016, 0.12, 8, s2, 0.02);
      b.frus(0, 0.15, 0, 0.07, 0.11, 0.05, 0.09, 0.06, s);
      for (const x of [-0.055, 0.055]) { b.ball(x, 0.25, 0, 0.022, s, 8, 4); b.cyl(x * 1.05, 0.15, 0.005, 0.012, 0.1, 6, s2); }
      b.ball(0, 0.29, 0, 0.03, s, 10, 5); b.bx(-0.022, 0.282, 0.024, 0.022, 0.29, 0.032, DARK);
      b.cyl(0, 0.315, -0.005, 0.006, 0.05, 6, hex('#b8242a'), 0.002);
      b.push(M.T(-0.075, 0.18, 0.025)).push(M.Ry(-0.25)); b.bx(-0.008, -0.06, -0.035, 0.0, 0.05, 0.035, hex('#8a1f24')); b.bx(-0.009, -0.01, -0.005, 0.001, 0.0, 0.005, GOLD); b.pop().pop();
      b.cyl(0.08, 0.03, 0.02, 0.005, 0.33, 5, WOOD); b.push(M.T(0.08, 0.36, 0.02)); b.bx(-0.002, -0.01, -0.025, 0.002, 0.04, 0.02, s); b.pop();
    },
    painting(b) {
      for (const [x, z, a] of [[-0.06, 0.04, -0.2], [0.06, 0.04, 0.2]]) { b.push(M.T(x, 0, z)).push(M.Rz(a)).push(M.Rx(0.15)); b.bx(-0.006, 0, -0.006, 0.006, 0.3, 0.006, WOOD); b.pop().pop().pop(); }
      b.push(M.T(0, 0, -0.05)).push(M.Rx(-0.25)); b.bx(-0.006, 0, -0.006, 0.006, 0.3, 0.006, WOOD); b.pop().pop();
      b.push(M.T(0, 0.12, 0.035)).push(M.Rx(-0.15));
      b.bx(-0.1, 0, -0.008, 0.1, 0.18, 0.004, GOLD, shade(GOLD, 1.2));
      b.bx(-0.085, 0.015, 0.004, 0.085, 0.165, 0.007, hex('#22382e'));
      b.push(M.T(0, 0.105, 0.008)).push(M.S(0.026, 0.032, 0.002)); b.ball(0, 0, 0, 1, hex('#e3b48e'), 10, 5); b.pop();
      b.push(M.T(0, 0.042, 0.008)).push(M.S(0.05, 0.035, 0.002)); b.ball(0, 0, 0, 1, hex('#5a1f2c'), 10, 5); b.pop();
      b.pop().pop();
      b.bx(-0.09, 0.105, 0.01, 0.09, 0.115, 0.06, WOOD);
    },
    globe(b) {
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; b.push(M.Ry(a)).push(M.T(0, 0, 0.04)).push(M.Rx(0.35)); b.bx(-0.006, 0, -0.006, 0.006, 0.1, 0.006, WOOD); b.pop().pop().pop(); }
      b.cyl(0, 0.09, 0, 0.012, 0.05, 6, BRASS);
      const sea = hex('#2b5d9a'), land = hex('#6b9a4a'), land2 = hex('#c9b37a');
      b.push(M.T(0, 0.2, 0)).push(M.Rz(0.4));
      b.ball(0, 0, 0, 0.07, sea, 14, 8, (i, k) => { const h = Math.sin(i * 2.1 + k * 1.3) + Math.sin(k * 0.7 + i * 3.7); return h > 0.9 ? land : h > 0.6 ? land2 : sea; });
      for (let k = 0; k < 20; k++) { const a0 = k / 20 * TAU, a1 = (k + 1) / 20 * TAU, r = 0.082, r2 = 0.09; b.quad([Math.cos(a0) * r, Math.sin(a0) * r, -0.004], [Math.cos(a1) * r, Math.sin(a1) * r, -0.004], [Math.cos(a1) * r2, Math.sin(a1) * r2, 0.004], [Math.cos(a0) * r2, Math.sin(a0) * r2, 0.004], GOLD); }
      b.pop().pop();
    },
    crates(b, r) {
      const w = hex('#8a6a3a'), w2 = hex('#6a4e28');
      const crate = (x, y, z, s, a) => { b.push(M.T(x, y, z)).push(M.Ry(a)); b.bx(-s, 0, -s, s, 2 * s, s, w, shade(w, 1.15)); for (const e of [-s, s - 0.012]) { b.bx(e - 0.001, 0, s, e + 0.013, 2 * s, s + 0.004, w2); b.bx(-s, e + s, s, s, e + s + 0.012, s + 0.004, w2); } b.pop().pop(); };
      crate(-0.05, 0, -0.03, 0.06, 0.2); crate(0.07, 0, 0.0, 0.05, -0.3); crate(-0.04, 0.12, -0.03, 0.045, 0.5);
    },
    statue(b) {
      const mar = hex('#e6e1d6'), mar2 = hex('#cfc8b8');
      b.bx(-0.07, 0, -0.07, 0.07, 0.1, 0.07, mar2, mar); b.bx(-0.08, 0.1, -0.08, 0.08, 0.115, 0.08, mar);
      b.frus(0, 0.115, 0, 0.07, 0.12, 0.06, 0.05, 0.04, mar);
      b.frus(0, 0.235, 0, 0.05, 0.06, 0.04, 0.06, 0.035, mar);
      b.ball(0, 0.32, 0, 0.026, mar, 10, 5);
      b.push(M.T(0.035, 0.27, 0)).push(M.Rz(-2.5)); b.cyl(0, 0, 0, 0.01, 0.09, 6, mar); b.pop().pop();
      b.push(M.T(-0.03, 0.27, 0)).push(M.Rz(0.5)); b.cyl(0, 0, 0, 0.01, 0.07, 6, mar); b.pop().pop();
    }
  };
  const FURN_H = { bookcase: 0.38, piano: 0.26, clock: 0.4, fireplace: 0.36, armchair: 0.26, bed: 0.37, wardrobe: 0.37, desk: 0.2, trunk: 0.15, barrel: 0.14, mirror: 0.36, armor: 0.37, painting: 0.32, globe: 0.29, crates: 0.22, statue: 0.35 };
  function furnModel(o) { const b = Builder(); FURN[o](b, srand(o.length * 37 + 11)); return b.data; }

  // ---------- pets (token radius 1, standing on a coloured base, facing +z) ----------
  const LOOK = ART.PET_LOOK;
  function petModel(pet, color) {
    const L = LOOK[pet], fur = hex(L.fur), dark = hex(L.dark), b = Builder();
    const ring = hex(color), gold = hex('#e8c35a');
    b.cyl(0, 0, 0, 1.0, 0.16, 24, shade(ring, 0.8), 1.0, ring); b.cyl(0, 0.16, 0, 1.02, 0.05, 24, gold, 0.92, shade(gold, 1.1));
    const light = pet === 'dog' ? hex('#f6e3c4') : pet === 'fox' ? hex('#fff4e8') : pet === 'cat' ? hex('#d6d2e2') : hex('#fff7fb');
    for (const [x, z] of [[-0.28, 0.25], [0.28, 0.25], [-0.3, -0.25], [0.3, -0.25]]) b.ball(x, 0.32, z, 0.17, pet === 'fox' ? dark : fur, 8, 4);
    b.push(M.T(0, 0.72, 0)).push(M.S(0.58, 0.55, 0.66)); b.ball(0, 0, 0, 1, fur, 12, 6); b.pop().pop();
    b.push(M.T(0, 0.68, 0.32)).push(M.S(0.36, 0.38, 0.3)); b.ball(0, 0, 0, 1, light, 10, 5); b.pop().pop(); // chest fluff
    // head
    b.ball(0, 1.42, 0.12, 0.56, fur, 14, 7);
    b.push(M.T(0, 1.3, 0.52)).push(M.S(0.3, 0.22, 0.24)); b.ball(0, 0, 0, 1, light, 10, 5); b.pop().pop();
    b.ball(0, 1.38, 0.74, 0.085, pet === 'bunny' ? hex('#e86a96') : hex('#241a1a'), 8, 4);
    for (const s of [-1, 1]) { b.ball(s * 0.22, 1.53, 0.58, 0.085, hex('#1a1420'), 8, 4); b.ball(s * 0.22 + 0.03, 1.57, 0.65, 0.03, hex('#ffffff'), 6, 3); b.ball(s * 0.36, 1.33, 0.5, 0.07, hex('#ff8fa6'), 6, 3); }
    // ears
    if (L.ear === 'flop') for (const s of [-1, 1]) { b.push(M.T(s * 0.5, 1.45, 0.05)).push(M.Rz(s * 0.35)).push(M.S(0.16, 0.38, 0.26)); b.ball(0, 0, 0, 1, dark, 10, 5); b.pop().pop().pop(); }
    if (L.ear === 'point' || L.ear === 'fox') for (const s of [-1, 1]) { b.push(M.T(s * 0.32, 1.82, 0.08)).push(M.Rz(-s * 0.3)); b.cyl(0, 0, 0, 0.2, 0.42, 6, L.ear === 'fox' ? fur : fur, 0); b.cyl(0, 0.02, 0.06, 0.11, 0.3, 5, L.ear === 'fox' ? dark : hex('#e6a0b6'), 0); b.pop().pop(); }
    if (L.ear === 'long') for (const s of [-1, 1]) { b.push(M.T(s * 0.2, 2.15, 0.0)).push(M.Rz(-s * 0.22)).push(M.S(0.15, 0.55, 0.1)); b.ball(0, 0, 0, 1, fur, 10, 6); b.pop().pop().pop(); b.push(M.T(s * 0.2, 2.15, 0.06)).push(M.Rz(-s * 0.22)).push(M.S(0.08, 0.42, 0.06)); b.ball(0, 0, 0, 1, hex('#f1a8c2'), 8, 5); b.pop().pop().pop(); }
    if (pet === 'cat') for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.bx(s * 0.35 - 0.12, 1.32 + k * 0.07, 0.6, s * 0.35 + 0.12, 1.33 + k * 0.07, 0.61, hex('#5a5472'));
    // tails
    if (pet === 'dog') { b.push(M.T(0, 0.85, -0.6)).push(M.Rx(-0.9)); b.cyl(0, 0, 0, 0.09, 0.4, 6, fur, 0.05); b.pop().pop(); }
    if (pet === 'cat') { b.push(M.T(0, 0.6, -0.6)).push(M.Rx(-0.4)); b.cyl(0, 0, 0, 0.07, 0.75, 6, dark, 0.05); b.pop().pop(); }
    if (pet === 'bunny') b.ball(0, 0.65, -0.68, 0.2, hex('#ffffff'), 8, 4);
    if (pet === 'fox') { b.push(M.T(0, 0.6, -0.75)).push(M.Rx(-0.7)).push(M.S(0.24, 0.5, 0.24)); b.ball(0, 0, 0, 1, fur, 10, 5); b.pop().pop().pop(); b.ball(0, 1.0, -1.05, 0.15, hex('#fff4e8'), 8, 4); }
    // the lantern every explorer carries
    b.bx(0.5, 0.78, 0.22, 0.56, 0.82, 0.28, BRASS);
    b.cyl(0.62, 0.48, 0.38, 0.1, 0.02, 8, BRASS); b.cyl(0.62, 0.5, 0.38, 0.085, 0.2, 8, hex('#ffd98a'), 0.085, false); b.frus(0.62, 0.7, 0.38, 0.2, 0.08, 0.2, 0.06, 0.06, BRASS);
    return b.data;
  }
  function chestModel() {
    const b = Builder(), w = hex('#8a5426'), w2 = hex('#a8692c'), band = hex('#e8c35a');
    b.bx(-0.5, 0, -0.32, 0.5, 0.45, 0.32, w, w2);
    for (let k = 0; k < 7; k++) { const a0 = k / 7 * Math.PI, a1 = (k + 1) / 7 * Math.PI, z0 = Math.cos(a0) * 0.32, y0 = 0.45 + Math.sin(a0) * 0.26, z1 = Math.cos(a1) * 0.32, y1 = 0.45 + Math.sin(a1) * 0.26; b.quad([-0.5, y0, z0], [0.5, y0, z0], [0.5, y1, z1], [-0.5, y1, z1], k % 2 ? w2 : shade(w2, 1.1)); b.tri([0.5, 0.45, 0], [0.5, y1, z1], [0.5, y0, z0], w); b.tri([-0.5, 0.45, 0], [-0.5, y0, z0], [-0.5, y1, z1], w); for (const x of [-0.36, 0.26]) b.quad([x, y0 + 0.004, z0 * 1.02], [x + 0.1, y0 + 0.004, z0 * 1.02], [x + 0.1, y1 + 0.004, z1 * 1.02], [x, y1 + 0.004, z1 * 1.02], band); }
    for (const x of [-0.36, 0.26]) b.bx(x, -0.005, -0.33, x + 0.1, 0.455, 0.33, band);
    b.bx(-0.51, 0.4, -0.33, 0.51, 0.46, 0.33, band);
    b.bx(-0.09, 0.22, 0.32, 0.09, 0.44, 0.36, band, shade(band, 1.2)); b.bx(-0.02, 0.27, 0.36, 0.02, 0.34, 0.37, DARK);
    return b.data;
  }
  function doorModel(front) {
    const b = Builder(), w = front ? hex('#8a3a1c') : hex('#7a4a22'), w2 = front ? hex('#a84a24') : hex('#9a6030');
    if (front) { b.bx(0, 0, -0.02, 0.5, 1, 0.02, w); b.bx(0.06, 0.08, 0.02, 0.44, 0.44, 0.03, w2); b.bx(0.06, 0.52, 0.02, 0.44, 0.92, 0.03, w2); b.ball(0.42, 0.5, 0.035, 0.035, GOLD, 6, 3); return b.data; }
    b.bx(0, 0, -0.02, 1, 1, 0.02, w); for (let k = 1; k < 4; k++) b.bx(k * 0.25 - 0.01, 0.02, 0.02, k * 0.25 + 0.01, 0.98, 0.026, shade(w, 0.7));
    b.bx(0.06, 0.6, 0.02, 0.94, 0.64, 0.03, BRASS); b.ball(0.86, 0.48, 0.04, 0.05, GOLD, 6, 3);
    return b.data;
  }
  function quadModel() { const b = Builder(); b.quad([0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0], [1, 1, 1]); return b.data; }
  function frameModel(th) { const b = Builder(); const c = [1, 1, 1]; b.bx(0, 0, 0, 1, 0.001, th, c); b.bx(0, 0, 1 - th, 1, 0.001, 1, c); b.bx(0, 0, 0, th, 0.001, 1, c); b.bx(1 - th, 0, 0, 1, 0.001, 1, c); return b.data; }
  function ringModel(r0, r1, gap) { const b = Builder(); b.ring(r0, r1, 48, [1, 1, 1], gap); return b.data; }
  function discModel() { const b = Builder(), n = 24; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1]); } return b.data; }
  function flameModel() { const b = Builder(); b.push(M.S(1, 1, 1)); b.cyl(0, 0, 0, 0.5, 1, 6, [1, 0.62, 0.2], 0); b.cyl(0, 0, 0, 0.28, 0.7, 6, [1, 0.95, 0.6], 0); b.pop(); return b.data; }

  // ---------- one room: walls, doorways, stairs, windows, sconces (furniture and door leaves are drawn on their own) ----------
  // u: along the wall (0..1), v: into the room from the wall's outer face. Returns world x,z in the room's 0..1 square.
  const XZ = (s, u, v) => s === 'N' ? [u, v] : s === 'S' ? [u, 1 - v] : s === 'W' ? [v, u] : [1 - v, u];
  function wallBox(b, s, u0, u1, v0, v1, y0, y1, col, ct) { const [xa, za] = XZ(s, u0, v0), [xb, zb] = XZ(s, u1, v1); b.bx(Math.min(xa, xb), y0, Math.min(za, zb), Math.max(xa, xb), y1, Math.max(za, zb), col, ct); }
  const wasDoor = (r, s) => { const t = MM.TILES[r.tile]; return [...t.doors].some(b => MM.SIDES[(MM.SIDES.indexOf(b) + r.rot) % 4] === s); };
  const inBounds = (x, y) => x >= MM.BOUNDS.x0 && x <= MM.BOUNDS.x1 && y >= MM.BOUNDS.y0 && y <= MM.BOUNDS.y1;
  function stairKind(st, r, s) { const d = r.doors[s]; if (typeof d !== 'number' || !st.rooms[d]) return null; const o = st.rooms[d]; return o.f > r.f ? 'up' : o.f < r.f ? 'down' : null; }
  function roomMesh(st, r) {
    const t = MM.TILES[r.tile], sty = ART.STYLES[t.style], b = Builder(), e = Builder();
    const wall = hex(sty.wall), wallIn = shade(mix(wall, [0.9, 0.8, 0.65], 0.12), 1.25), cap = hex('#2a1c14'), trim = hex('#c9a24a'), frame = hex('#5a3a1e');
    const wells = [];
    for (const s of MM.SIDES) {
      const d = r.doors[s], gap = d !== undefined && d !== 'wall';
      const segs = gap ? [[0, MID], [MID + DWU, 1]] : [[0, 1]];
      for (const [u0, u1] of segs) {
        wallBox(b, s, u0, u1, 0, WT, 0, WH, wall, cap);
        wallBox(b, s, u0, u1, WT - 0.004, WT + 0.004, 0, 0.035, hex('#2a1a10'));     // skirting
        wallBox(b, s, u0, u1, WT - 0.003, WT + 0.003, WH - 0.05, WH - 0.04, trim);  // picture rail
        wallBox(b, s, u0, u1, WT - 0.002, WT + 0.002, 0.035, WH - 0.05, wallIn);    // wallpaper
      }
      const sk = gap ? stairKind(st, r, s) : null;
      if (gap && d !== 'closed') { // a framed doorway
        wallBox(b, s, MID - 0.018, MID, -0.01, WT + 0.01, 0, WH * 0.92, frame); wallBox(b, s, MID + DWU, MID + DWU + 0.018, -0.01, WT + 0.01, 0, WH * 0.92, frame);
        if (d === 'front') { // a pediment and a glowing fanlight over the front doors, columns on the porch
          wallBox(b, s, MID - 0.02, MID + DWU + 0.02, -0.01, WT + 0.01, WH * 0.86, WH, hex('#6a2a14'));
          for (let k = 0; k < 4; k++) wallBox(b, s, MID - 0.06 + k * 0.045, MID + DWU + 0.06 - k * 0.045, -0.035, WT * 0.5, WH + k * 0.022, WH + (k + 1) * 0.022, k ? shade(hex('#e9e2d2'), 0.9) : GOLD);
          wallBox(e, s, MID + 0.03, MID + DWU - 0.03, -0.004, 0.004, WH * 0.88, WH * 0.98, [1, 0.72, 0.36]);
          for (const u of [MID - 0.07, MID + DWU + 0.03]) { wallBox(b, s, u, u + 0.04, -0.1, -0.06, -0.02, WH + 0.01, hex('#e9e2d2'), CREAM); wallBox(b, s, u - 0.008, u + 0.048, -0.108, -0.052, WH, WH + 0.02, GOLD); }
          wallBox(b, s, MID - 0.08, MID + DWU + 0.08, -0.11, -0.02, WH + 0.01, WH + 0.035, hex('#e9e2d2'), CREAM);
        }
        else wallBox(b, s, MID - 0.018, MID + DWU + 0.018, -0.01, WT + 0.01, WH * 0.84, WH * 0.92, frame);
      }
      if (d === 'closed') wallBox(b, s, MID, MID + DWU, 0, WT, WH * 0.84, WH, wall, cap);
      if (d === 'wall' && wasDoor(r, s)) {
        const nx = r.x + MM.DX[s], ny = r.y + MM.DY[s];
        if (!inBounds(nx, ny)) { // a moonlit window
          wallBox(b, s, MID, MID + DWU, 0, WT, 0, 0.09, wall, cap); wallBox(b, s, MID, MID + DWU, 0, WT, WH - 0.06, WH, wall, cap);
          wallBox(e, s, MID, MID + DWU, WT * 0.45, WT * 0.55, 0.09, WH - 0.06, [0.42, 0.55, 0.95]);
          wallBox(b, s, MID + DWU / 2 - 0.006, MID + DWU / 2 + 0.006, WT * 0.4, WT * 0.6, 0.09, WH - 0.06, DARK); wallBox(b, s, MID, MID + DWU, WT * 0.4, WT * 0.6, 0.2, 0.212, DARK);
          wallBox(b, s, MID - 0.01, MID + DWU + 0.01, WT, WT + 0.03, 0.08, 0.095, frame);
        } else wallBox(b, s, MID, MID + DWU, 0.005, WT - 0.005, 0, WH * 0.98, hex('#5a4034'), hex('#6a5044')); // bricked up
      }
      if (sk === 'up') { // steps climbing to the doorway
        const n = 6, depth = 0.24, sd = depth / n;
        for (let i = 0; i < n; i++) { const h = (n - i) / n * WH * 0.82; wallBox(b, s, MID + 0.006, MID + DWU - 0.006, WT + i * sd, WT + (i + 1) * sd, 0, h, shade(hex('#8a6238'), 0.8 + 0.4 * (n - i) / n), shade(hex('#a8784a'), 0.9 + 0.3 * (n - i) / n)); }
        for (const u of [MID - 0.006, MID + DWU - 0.006]) { wallBox(b, s, u, u + 0.012, WT, WT + depth, 0, WH * 0.9, hex('#4a2e18')); wallBox(b, s, u - 0.002, u + 0.014, WT, WT + depth, WH * 0.9, WH * 0.93, trim); }
      }
      if (sk === 'down') { // a stair well: steps go down into the dark
        const n = 6, depth = 4 / 12, sd = depth / n, u0 = 4 / 12, u1 = 8 / 12;
        wells.push([s, u0, u1, 0, depth]);
        for (let i = 0; i < n; i++) { const y = -0.42 * (n - i) / n - 0.01; wallBox(b, s, u0 + 0.01, u1 - 0.01, i * sd, (i + 1) * sd, -0.5, y, shade(hex('#6a4a2a'), 0.35 + 0.6 * i / n), shade(hex('#8a6238'), 0.4 + 0.6 * i / n)); }
        wallBox(b, s, u0, u0 + 0.01, 0, depth, -0.5, 0.0, hex('#2a1e18')); wallBox(b, s, u1 - 0.01, u1, 0, depth, -0.5, 0.0, hex('#2a1e18'));
        wallBox(b, s, u0, u1, depth - 0.01, depth, -0.5, 0.0, hex('#2a1e18'));
        for (const u of [u0 - 0.004, u1 - 0.008]) wallBox(b, s, u, u + 0.012, WT, depth, 0, 0.1, trim); // a little brass rail round the well
        wallBox(b, s, u0 - 0.004, u1 + 0.004, depth - 0.012, depth, 0, 0.1, trim);
      }
    }
    // corner posts
    for (const [x, z] of [[0, 0], [1 - WT, 0], [0, 1 - WT], [1 - WT, 1 - WT]]) { b.bx(x - 0.004, 0, z - 0.004, x + WT + 0.004, WH + 0.025, z + WT + 0.004, shade(wall, 0.75), hex('#3a281a')); }
    // sconces on the north wall
    for (const sx of [0.27, 0.73]) if (!(r.doors.N !== undefined && r.doors.N !== 'wall' && Math.abs(sx - 0.5) < 0.2)) { b.bx(sx - 0.012, 0.2, WT, sx + 0.012, 0.215, WT + 0.03, BRASS); b.bx(sx - 0.006, 0.215, WT + 0.018, sx + 0.006, 0.245, WT + 0.03, CREAM); e.bx(sx - 0.006, 0.245, WT + 0.018, sx + 0.006, 0.27, WT + 0.03, [1, 0.8, 0.4]); }
    // the floor, with holes for any stair wells (texture coordinates come from the tile's place in the atlas)
    const F = [], N = 12, col = r.tile % 8, row = (r.tile / 8) | 0;
    const inWell = (cx, cz) => wells.some(([s, u0, u1, v0, v1]) => { for (let k = 0; k < 1; k++) { const [xa, za] = XZ(s, u0, v0), [xb, zb] = XZ(s, u1, v1); if (cx > Math.min(xa, xb) && cx < Math.max(xa, xb) && cz > Math.min(za, zb) && cz < Math.max(za, zb)) return true; } return false; });
    const UV = (x, z) => [(col * 256 + 3 + x * 250) / 2048, (row * 256 + 3 + z * 250) / 1024];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x0 = i / N, x1 = (i + 1) / N, z0 = j / N, z1 = (j + 1) / N; if (inWell((x0 + x1) / 2, (z0 + z1) / 2)) continue;
      const P = [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]];
      for (const [x, z] of P) { const uv = UV(x, z); F.push(x, 0, z, uv[0], uv[1]); }
    }
    // the edge of the floor slab (no cap, so stair wells stay open)
    const slab = hex('#2a201c');
    b.quad([0, 0, 1], [1, 0, 1], [1, -0.06, 1], [0, -0.06, 1], slab); b.quad([1, 0, 0], [0, 0, 0], [0, -0.06, 0], [1, -0.06, 0], slab);
    b.quad([0, 0, 0], [0, 0, 1], [0, -0.06, 1], [0, -0.06, 0], slab); b.quad([1, 0, 1], [1, 0, 0], [1, -0.06, 0], [1, -0.06, 1], slab);
    return { solid: b.data, glow: e.data, floor: F };
  }
  const roomSig = (st, r) => MM.SIDES.map(s => { const d = r.doors[s]; return d === undefined ? '-' : typeof d === 'number' ? (stairKind(st, r, s) || 'o') : d; }).join(',');

  // ---------- shaders ----------
  const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
  `;
  const COMMON = `uniform vec3 uMoon; uniform vec3 uEye; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; uniform float uTime;
    uniform vec4 uPL[8]; uniform vec3 uPC[8]; uniform float uWarm; uniform vec4 uTint; uniform float uDim;
    vec3 lit(vec3 c, vec3 n, vec3 w){
      float d = max(dot(n, uMoon), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 L = mix(vec3(0.13, 0.10, 0.13), vec3(0.30, 0.30, 0.44), hemi) + vec3(0.55, 0.62, 0.92) * d * 0.62 + vec3(1.0, 0.80, 0.55) * uWarm * (0.55 + 0.45 * hemi);
      for (int i = 0; i < 8; i++) { vec3 dv = uPL[i].xyz - w; float dist = length(dv); float a = clamp(1.0 - dist / max(uPL[i].w, 0.001), 0.0, 1.0); a *= a; float nd = max(dot(n, dv / max(dist, 0.001)), 0.0) * 0.7 + 0.3; L += uPC[i] * a * nd; }
      return c * L; }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.85);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l) * vec3(0.55, 0.6, 0.85), col, 1.0 - uDim * 0.6); return col * (1.0 - uDim * 0.55); }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform float uUnlit;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 col = lit(vC, n, vW);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.55, 0.6, 0.95) * rim * 0.12;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  const VS_F = `attribute vec3 aP; attribute vec2 aU; uniform mat4 uVP; uniform mat4 uM; varying vec3 vW; varying vec2 vU;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vU = aU; gl_Position = uVP * w; }`;
  const FS_F = PREC + COMMON + `varying vec3 vW; varying vec2 vU; uniform sampler2D uTex;
    void main(){ vec3 c = texture2D(uTex, vU).rgb; c = pow(c, vec3(1.08)); vec3 col = lit(c, vec3(0.0, 1.0, 0.0), vW) * uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;

  function supported() { try { const c = document.createElement('canvas'); return !!(root.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } }

  function Renderer(canvas, hooks) {
    const stage = canvas.parentElement;
    const ov = document.createElement('canvas'); ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = 'radial-gradient(ellipse 110% 85% at 50% 35%, #1d1840 0%, #110d26 50%, #06050e 100%)';
    const ctx = ov.getContext('2d');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    function program(vs, fs, attrs) {
      const p = gl.createProgram();
      for (const [ty, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(ty); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = {}; for (const a of attrs) A[a] = gl.getAttribLocation(p, a);
      const U = {}; for (const k of ['uVP', 'uM', 'uTime', 'uMoon', 'uEye', 'uFogC', 'uFogN', 'uFogF', 'uTint', 'uUnlit', 'uWarm', 'uDim', 'uTex', 'uPL', 'uPC']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O, ['aP', 'aN', 'aC']), PF = program(VS_F, FS_F, ['aP', 'aU']);
    let cur = null;
    const use = P => { if (cur === P) return; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); gl.useProgram(P.p); for (const k in P.A) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); cur = P; frameUniforms(P); };
    const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: data.length ? buf(new Float32Array(data)) : null, n: data.length / 9 });
    const fmesh = data => ({ buf: data.length ? buf(new Float32Array(data)) : null, n: data.length / 5 });
    const freeMesh = m => { if (m && m.buf) gl.deleteBuffer(m.buf); };
    let drawOpt = { warm: 0.3, dim: 0 };
    function draw(m, model, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; use(PO); const U = PO.U, A = PO.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(A.aN, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(A.aC, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, model || M.id()); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0);
      gl.uniform1f(U.uWarm, opt.warm != null ? opt.warm : drawOpt.warm); gl.uniform1f(U.uDim, opt.dim != null ? opt.dim : drawOpt.dim);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function drawFloor(m, model, tint, dim) {
      if (!m || !m.n) return; use(PF); const U = PF.U, A = PF.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.aP, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(A.aU, 2, gl.FLOAT, false, 20, 12);
      gl.uniformMatrix4fv(U.uM, false, model); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uWarm, drawOpt.warm); gl.uniform1f(U.uDim, dim || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    // the floor atlas: every tile's floor art, drawn once
    const atlas = document.createElement('canvas'); atlas.width = 2048; atlas.height = 1024;
    { const a = atlas.getContext('2d'); MM.TILES.forEach((t, i) => a.drawImage(ART.floorCanvas(i, t, 256), (i % 8) * 256, ((i / 8) | 0) * 256)); }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const MOON = norm([-0.35, 0.85, 0.42]);
    // the grounds round the house: lawn, a stone path to the front steps, lamp posts, trees and a low hedge
    const grounds = (() => {
      const b = Builder(), e = Builder(), B = MM.BOUNDS, rnd = srand(77);
      const g = 0.02, X0 = B.x0 - 4, X1 = B.x1 + 5, Z0 = B.y0 - 4, Z1 = B.y1 + 5;
      for (let x = X0; x < X1; x += 0.5) for (let z = Z0; z < Z1; z += 0.5) { const n = rnd(); if (x >= B.x0 - 0.01 && x < B.x1 + 1 && z >= B.y0 - 0.01 && z < B.y1 + 1) continue; b.quad([x, -g, z + 0.5], [x + 0.5, -g, z + 0.5], [x + 0.5, -g, z], [x, -g, z], mix(hex('#1c2c22'), hex('#26392a'), n)); }
      const pit = hex('#2a2430'), px0 = B.x0, px1 = B.x1 + 1, pz0 = B.y0, pz1 = B.y1 + 1, pd = -0.56;
      b.quad([px0, -g, pz0], [px1, -g, pz0], [px1, pd, pz0], [px0, pd, pz0], pit); b.quad([px1, -g, pz1], [px0, -g, pz1], [px0, pd, pz1], [px1, pd, pz1], shade(pit, 0.8));
      b.quad([px0, -g, pz1], [px0, -g, pz0], [px0, pd, pz0], [px0, pd, pz1], shade(pit, 0.9)); b.quad([px1, -g, pz0], [px1, -g, pz1], [px1, pd, pz1], [px1, pd, pz0], shade(pit, 0.9));
      const path = hex('#6d6458');
      b.bx(0.5 - 0.17, -g, 1, 0.5 + 0.17, -g + 0.012, 2.6, path, hex('#7a7064'));
      for (let k = 0; k < 3; k++) b.bx(0.5 - 0.24 - k * 0.02, -g, 1.0 + k * 0.05, 0.5 + 0.24 + k * 0.02, 0.06 - k * 0.022, 1.05 + k * 0.05, hex('#8a8070'));
      for (const lx of [0.5 - 0.38, 0.5 + 0.38]) { b.cyl(lx, -g, 1.3, 0.016, 0.42, 6, hex('#16161c')); b.bx(lx - 0.035, 0.39, 1.3 - 0.035, lx + 0.035, 0.46, 1.3 + 0.035, hex('#2a2a34')); e.bx(lx - 0.025, 0.4, 1.3 - 0.025, lx + 0.025, 0.45, 1.3 + 0.025, [1, 0.84, 0.55]); b.frus(lx, 0.46, 1.3, 0.08, 0.04, 0.08, 0.01, 0.01, hex('#2a2a34')); }
      // hedge round the house plot, leaving the path open
      const hedge = hex('#18301e');
      const hz = B.y1 + 1.6, hx0 = B.x0 - 0.6, hx1 = B.x1 + 1.6, hz0 = B.y0 - 0.6;
      b.bx(hx0, -g, hz - 0.08, 0.5 - 0.3, 0.12, hz + 0.08, hedge); b.bx(0.5 + 0.3, -g, hz - 0.08, hx1, 0.12, hz + 0.08, hedge);
      b.bx(hx0 - 0.16, -g, hz0, hx0, 0.12, hz + 0.08, hedge); b.bx(hx1, -g, hz0, hx1 + 0.16, 0.12, hz + 0.08, hedge); b.bx(hx0 - 0.16, -g, hz0 - 0.16, hx1 + 0.16, 0.12, hz0, hedge);
      for (let k = 0; k < 26; k++) { let x, z; do { x = X0 + rnd() * (X1 - X0); z = Z0 + rnd() * (Z1 - Z0); } while (x > hx0 - 0.5 && x < hx1 + 0.5 && z > hz0 - 0.5 && z < hz + 0.5); const s = 0.6 + rnd() * 0.6, c = mix(hex('#13251a'), hex('#1e3324'), rnd()); b.cyl(x, -g, z, 0.04 * s, 0.25 * s, 5, hex('#2a1e16')); b.cyl(x, 0.15 * s, z, 0.32 * s, 0.6 * s, 7, c, 0); b.cyl(x, 0.45 * s, z, 0.24 * s, 0.5 * s, 7, shade(c, 1.15), 0); }
      return { solid: mesh(b.data), glow: mesh(e.data) };
    })();
    // a plate for the floor you're on: the mansion's footprint, faintly gridded so you can see where rooms can go
    const plate = (() => { const b = Builder(), B = MM.BOUNDS; b.bx(B.x0 - 0.06, -0.1, B.y0 - 0.06, B.x1 + 1.06, -0.012, B.y1 + 1.06, hex('#1d1a2a'), hex('#24203a')); return mesh(b.data); })();

    let vw = 1, vh = 1, dpr = 1, now = 0;
    let state = null, me = null, hl = null, floor = 1;
    const vis = [0, 1, 0];                 // how visible each floor is (animated)
    const pawnPos = {}, reveal = {}, doorAnim = {}, landed = {};
    const rooms3 = {};                     // room id -> { sig, solid, glow, floor }
    const particles = [], bubbles = {}, cards = [], wobble = {}; let looking = null, keyFly = null, marks = [];
    let targets = [], tops = [], VP = M.id(), IVP = M.id(), eye = [0, 3, 3];
    const fovy = 0.72, PITCH = [0.62, 0.98, 1.32];
    const cam = { yaw: 0, pitch: 0.98, dist: 3, tx: 0.5, ty: 0, tz: 0.5, follow: true, userZoomed: false, t: { yaw: 0, pitch: 0.98, dist: 3, tx: 0.5, ty: 0, tz: 0.5 } };
    let tilt = 1;
    // the starting zoom (Dec 12, 2026): a room fills about half the house's shorter side (on a phone about 190 px, so
    // furniture, doors and chests inside it are finger-sized), and 🎯 frames your room and where you can go from it
    const roomTarget = () => { const m = Math.min(vw, vh); return m < 600 ? clamp(m * 0.56, 150, 260) : clamp(m * 0.5, 200, 330); };
    const defaultDist = () => clamp(vh / (2 * Math.tan(fovy / 2) * roomTarget()), 0.6, 12);
    const frameUniforms = P => {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uMoon, MOON); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, now);
      gl.uniform3fv(U.uFogC, [0.045, 0.04, 0.1]); gl.uniform1f(U.uFogN, cam.dist * 0.9); gl.uniform1f(U.uFogF, cam.dist * 2.9); gl.uniform4fv(U.uPL, lightPos); gl.uniform3fv(U.uPC, lightCol);
      if (U.uTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uTex, 0); }
    };
    const lightPos = new Float32Array(32), lightCol = new Float32Array(24);

    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height);
      if (!cam.userZoomed) cam.t.dist = defaultDist();
      if (!resize.done) { resize.done = true; Object.assign(cam, { dist: cam.t.dist }); }
    }
    const roomCenter = r => [r.x + 0.5, LV(r.f), r.y + 0.5];
    const W3 = (px, py, f) => [px / C, LV(f), py / C];

    // ---------- pawns: where they stand, and how they walk (same choreography as the 2D view) ----------
    function pawnSpot(st, p) {
      const OFF = [[-30, 16], [30, 16], [-30, 58], [30, 58]];
      const slotIdx = st.players.filter(q => q.room === p.room && q.id < p.id).length;
      const o = OFF[slotIdx % 4];
      if (p.room === 'out') return { x: C / 2 + o[0] * 1.3, y: C + 46 + (o[1] - 16) * 0.6, f: 1 };
      const r = st.rooms[p.room];
      return { x: r.x * C + C / 2 + o[0], y: r.y * C + C / 2 + o[1] - 8, f: r.f };
    }
    function setState(st, myPid, highlights) {
      const prev = state; state = st; me = myPid; hl = highlights || null;
      if (!st) return;
      for (const r of st.rooms) if (!(r.id in reveal)) { reveal[r.id] = prev ? now : -9999; landed[r.id] = !prev; }
      st.players.forEach(p => {
        const dest = pawnSpot(st, p);
        const pp = pawnPos[p.id];
        if (!pp || !prev) { pawnPos[p.id] = { x: dest.x, y: dest.y, f: dest.f, alpha: 1, scale: 1, spin: 0, steps: [], step: null, face: 0, lift: 0 }; return; }
        const was = prev.players[p.id] ? prev.players[p.id].room : p.room;
        if (was === p.room) { if (Math.hypot(pp.x - dest.x, pp.y - dest.y) > 2 && !pp.steps.length) pp.steps.push({ k: 'walk', x: dest.x, y: dest.y, dur: 0.3 }); return; }
        route(st, pp, was, p.room, dest, p.id);
      });
      if (prev) for (const r of st.rooms) for (const s of MM.SIDES) { const a = prev.rooms[r.id] && prev.rooms[r.id].doors[s]; if (a === 'closed' && r.doors[s] !== 'closed') doorAnim[r.id + ':' + s] = now; }
    }
    function doorPt(A, side, inset) { return { x: A.x * C + C / 2 + MM.DX[side] * (C / 2 - inset), y: A.y * C + C / 2 + MM.DY[side] * (C / 2 - inset) }; }
    function route(st, pp, from, to, dest, pid) {
      const Q = pp.steps, walk = (x, y, d) => Q.push({ k: 'walk', x, y, dur: d || 0.34 });
      if (from === 'out' || to === 'out') { walk(C / 2, C - 4); walk(dest.x, dest.y); return; }
      const A = st.rooms[from], B = st.rooms[to];
      const side = MM.SIDES.find(sd => A.doors[sd] === to);
      if (side && A.f === B.f) { const d = doorPt(A, side, 0); walk(d.x, d.y); walk(dest.x, dest.y); return; }
      if (side) { // stairs: climb (or go down) the steps out of sight, come out at the other end
        const a = doorPt(A, side, 40), b = doorPt(B, MM.OPP[side], 40), up = B.f > A.f;
        walk(a.x, a.y);
        Q.push({ k: 'fade', a: 0, sc: 1, lift: up ? 0.3 : -0.35, dur: 0.4 });
        Q.push({ k: 'jump', x: b.x, y: b.y, f: B.f, pid, lift: up ? -0.3 : 0.35 });
        Q.push({ k: 'fade', a: 1, sc: 1, lift: 0, dur: 0.4 });
        walk(dest.x, dest.y); return;
      }
      Q.push({ k: 'fade', a: 0, sc: 0.2, spin: 6, dur: 0.5, fx: 'magic' });
      Q.push({ k: 'jump', x: dest.x, y: dest.y, f: dest.f, pid });
      Q.push({ k: 'fade', a: 1, sc: 1, spin: 0, dur: 0.5, fx: 'magic' });
    }
    function stepPawns(dt) {
      for (const k in pawnPos) {
        const pp = pawnPos[k];
        if (!pp.step && pp.steps.length) { pp.step = pp.steps.shift(); pp.st = 0; pp.from = { x: pp.x, y: pp.y, a: pp.alpha, sc: pp.scale, spin: pp.spin, lift: pp.lift || 0 }; if (pp.step.k === 'walk') pp.hop = now; if (pp.step.fx) burstAtPawn(+k, pp.step.fx); }
        const s = pp.step; if (!s) continue;
        if (s.k === 'act' && !s.begun) { s.begun = true; if (s.onStart) s.onStart(); }
        if (s.k === 'jump') {
          pp.x = s.x; pp.y = s.y; pp.f = s.f; pp.step = null; if (s.lift != null) pp.lift = s.lift;
          if (state && state.turn === s.pid && cam.follow) { setFloor(s.f); cam.t.tx = s.x / C; cam.t.tz = s.y / C; }
          continue;
        }
        pp.st += dt; const u = Math.min(1, pp.st / s.dur), e = ease(u);
        if (s.k === 'walk') { const nx = pp.from.x + (s.x - pp.from.x) * e, ny = pp.from.y + (s.y - pp.from.y) * e; if (Math.hypot(s.x - pp.from.x, s.y - pp.from.y) > 4) pp.face = Math.atan2(s.x - pp.from.x, s.y - pp.from.y); pp.x = nx; pp.y = ny; }
        if (s.k === 'fade') { pp.alpha = pp.from.a + (s.a - pp.from.a) * e; pp.scale = pp.from.sc + (s.sc - pp.from.sc) * e; pp.spin = pp.from.spin + ((s.spin || 0) - pp.from.spin) * e; if (s.lift != null) pp.lift = pp.from.lift + (s.lift - pp.from.lift) * e; }
        if (state && state.turn === +k && cam.follow) { if (pp.f !== floor && s.k !== 'fade') setFloor(pp.f); cam.t.tx = pp.x / C; cam.t.tz = pp.y / C; }
        if (u >= 1) { if (s.onEnd) s.onEnd(); pp.step = null; }
      }
    }
    const pawnsBusy = () => Object.values(pawnPos).some(p => p.step || p.steps.length) || cards.length > 0;

    // ---------- watchable turns (Andy, Nov 29, 2026): someone else's action shows what it picked, then its target ----------
    // Queued on the pawn like every other step, from the game's fx, so each screen shows the same beats in the same order.
    let aim = null, skipAll = false;
    const held = () => !!(hooks.paused && hooks.paused());
    function aimPt(i) {
      if (!state) return null;
      if (i.target != null && pawnPos[i.target]) { const q = pawnPos[i.target]; return { x: q.x, y: q.y, f: q.f }; }
      if (i.exit) return { x: C / 2, y: C - 4, f: 1 };
      const r = state.rooms[i.room]; if (!r) return null;
      if (i.side) { const d = doorPt(r, i.side, 34); return { x: d.x, y: d.y, f: r.f }; }
      if (i.obj) { const o = objPx(i.room, i.obj); if (o) return { x: o.x, y: o.y, f: r.f }; }
      if (i.chest != null) return { x: r.x * C + C / 2, y: r.y * C + C / 2 - 30, f: r.f };
      return { x: r.x * C + C / 2, y: r.y * C + C / 2, f: r.f };
    }
    function intent(pid, info) {
      const pp = pawnPos[pid]; if (!pp) return;
      const seq = stage => hooks.seq && hooks.seq(Object.assign({ stage, pid }, info));
      pp.steps.push({ k: 'act', dur: 0.9, onStart: () => { aim = { pid, stage: 'pick', info, t0: now }; if (info.say) say(pid, info.say, 1.8); seq('pick'); } });
      pp.steps.push({ k: 'act', dur: 0.9, onStart: () => { aim = { pid, stage: 'aim', info, t0: now, P: aimPt(info) }; if (info.say && !bubbles[pid]) say(pid, info.say, 1.0); seq('aim'); }, onEnd: () => { aim = null; seq('go'); } });
    }
    function then(pid, fn) { const pp = pawnPos[pid]; if (!pp) { fn(); return; } pp.steps.push({ k: 'act', dur: 0.01, onStart: fn }); }
    // the explorer being watched may not be the one whose turn it is now (its last action can end its turn)
    function skip(all) { if (all) { skipAll = true; return; } let pp = pawnPos[aim ? aim.pid : state && state.turn]; if (!pp || !pp.step) pp = Object.values(pawnPos).find(q => q.step); if (pp && pp.step && pp.step.dur) pp.st = pp.step.dur; }
    function say(pid, text, dur) { bubbles[pid] = { text, t0: now, dur: dur || 1.6 }; }
    function objPx(roomId, obj) { if (!state) return null; const r = state.rooms[roomId]; if (!r) return null; const t = MM.TILES[r.tile]; const i = t.objects.indexOf(obj); if (i < 0) return null; const [ox, oy] = ART.objectSlots(t.objects.length)[i]; return { x: r.x * C + ox, y: r.y * C + oy }; }
    function standNear(pt, roomId) { const r = state.rooms[roomId]; const cx = r.x * C + C / 2, cy = r.y * C + C / 2 + 10; const dx = cx - pt.x, dy = cy - pt.y, d = Math.hypot(dx, dy) || 1; return { x: pt.x + dx / d * 50, y: pt.y + dy / d * 50 }; }
    function home(pid) { return pawnSpot(state, state.players[pid]); }
    function doorWalk(pid, roomId, side, opens, dur) {
      const pp = pawnPos[pid]; if (!pp || !state || roomId == null || !state.rooms[roomId]) return;
      const d = doorPt(state.rooms[roomId], side, 34);
      pp.steps.push({ k: 'walk', x: d.x, y: d.y, dur: 0.45 });
      pp.steps.push({ k: 'act', dur, onStart: () => say(pid, opens ? 'Let\'s see what\'s in here…' : 'Come on, open up…', dur) });
      if (!opens) { const h = home(pid); pp.steps.push({ k: 'act', dur: 0.4, onStart: () => say(pid, 'Stuck!', 1) }); pp.steps.push({ k: 'walk', x: h.x, y: h.y, dur: 0.45 }); }
    }
    function search(pid, roomId, obj, face, onReveal) {
      const pp = pawnPos[pid]; const op = objPx(roomId, obj); if (!pp || !op) { onReveal && onReveal(); return; }
      const near = standNear(op, roomId), h = home(pid), f = state.rooms[roomId].f;
      pp.steps.push({ k: 'walk', x: near.x, y: near.y, dur: 0.5 });
      pp.steps.push({ k: 'act', dur: 1.3, onStart: () => { looking = { x: op.x, y: op.y, until: now + 1.3, f, h: FURN_H[obj] || 0.3 }; say(pid, 'Searching the ' + MM.OBJECTS[obj] + '…', 1.3); hooks.sound && hooks.sound('rummage'); },
        onEnd: () => { cards.push({ x: op.x, y: op.y, t0: now, dur: 1.5, face, f, h: FURN_H[obj] || 0.3 }); onReveal && onReveal(); } });
      pp.steps.push({ k: 'act', dur: 1.1 });
      pp.steps.push({ k: 'walk', x: h.x, y: h.y, dur: 0.45 });
    }
    function chestPx(r, i, n) { return { x: r.x * C + C / 2 + (i - (n - 1) / 2) * 46, y: r.y * C + C / 2 - 30 }; }
    function tryKey(pid, chestId, roomId, ok, onDone) {
      const pp = pawnPos[pid]; if (!pp || !state || !state.rooms[roomId]) { onDone && onDone(); return; }
      const r = state.rooms[roomId]; const cp = { x: r.x * C + C / 2, y: r.y * C + C / 2 - 30 };
      const near = { x: cp.x - 40, y: cp.y + 36 };
      pp.steps.push({ k: 'walk', x: near.x, y: near.y, dur: 0.45 });
      pp.steps.push({ k: 'act', dur: 1.2, onStart: () => { keyFly = { from: W3(near.x, near.y, r.f), to: W3(cp.x, cp.y, r.f), t0: now, dur: 0.6 }; wobble[chestId] = now + 1.2; say(pid, 'Does this key fit?', 1.2); },
        onEnd: () => { marks.push({ p: W3(cp.x, cp.y, r.f), t0: now, ok }); say(pid, ok ? 'It fits!' : 'Wrong key.', 1.4); onDone && onDone(); } });
      pp.steps.push({ k: 'act', dur: 0.6 });
    }
    function focus(pid, force) {
      if (!state) return; const p = state.players[pid]; if (!p) return;
      const pp = pawnPos[pid];
      if (pp && (pp.step || pp.steps.length)) { if (cam.follow || force) { if (pp.f !== floor) setFloor(pp.f); cam.t.tx = pp.x / C; cam.t.tz = pp.y / C; if (force) cam.follow = true; } return; }
      const f = p.room === 'out' ? 1 : state.rooms[p.room].f;
      if (f !== floor) setFloor(f);
      if (cam.follow || force) {
        const a = hooks.area && hooks.area(pid);
        if (a) fitArea(a, force); else { const s = pawnSpot(state, p); cam.t.tx = s.x / C; cam.t.tz = s.y / C; }
        if (force) cam.follow = true;
      }
    }
    // frame my area: my room, nudged toward the rooms I can go to, as far as my room stays whole on screen
    function fitArea(a, force) {
      const r0 = state && state.rooms[a.me]; if (!r0) return;
      if (r0.f !== floor) setFloor(r0.f);
      const c = Math.cos(cam.t.yaw), si = Math.sin(cam.t.yaw), sp = Math.max(0.5, Math.sin(cam.t.pitch));
      const rs = [r0].concat((a.rooms || []).map(id => state.rooms[id]).filter(r => r && r.f === r0.f));
      if (!cam.userZoomed || force) {
        // zoom out a little (to 72% of the starting room size at most) when that brings the rooms I can go to on screen
        cam.userZoomed = false; const s0 = vh / (2 * defaultDist() * Math.tan(fovy / 2));
        const cs = rs.flatMap(r => [[r.x, r.y], [r.x + 1, r.y], [r.x, r.y + 1], [r.x + 1, r.y + 1]]), pr = cs.map(([x, z]) => x * c - z * si), pd = cs.map(([x, z]) => x * si + z * c);
        const eR = Math.max(...pr) - Math.min(...pr), eD = Math.max(...pd) - Math.min(...pd) + 0.35;
        const sFit = Math.min((vw - 40) / eR, (vh - 40) / (eD * sp));
        cam.t.dist = vh / (2 * Math.tan(fovy / 2) * clamp(sFit, s0 * 0.72, s0));
      }
      const s = vh / (2 * cam.t.dist * Math.tan(fovy / 2));
      const bx = (Math.min(...rs.map(r => r.x)) + Math.max(...rs.map(r => r.x)) + 1) / 2, bz = (Math.min(...rs.map(r => r.y)) + Math.max(...rs.map(r => r.y)) + 1) / 2;
      const ox = bx - (r0.x + 0.5), oz = bz - (r0.y + 0.5);
      const limR = Math.max(0, vw / 2 / s - 0.5 - 60 / s), limD = Math.max(0, vh / 2 / (s * sp) - 0.5 - 60 / (s * sp)); // my room and its doors stay 60 px clear of the edges
      const or = clamp(ox * c - oz * si, -limR, limR), od = clamp(ox * si + oz * c, -limD, limD);
      cam.t.tx = r0.x + 0.5 + c * or + si * od; cam.t.tz = r0.y + 0.5 - si * or + c * od;
    }
    function focusRoom(id) { if (!state || !state.rooms[id]) return; const r = state.rooms[id]; if (r.f !== floor) setFloor(r.f); cam.t.tx = r.x + 0.5; cam.t.tz = r.y + 0.5; }
    function setFloor(f) { if (f === floor) return; floor = f; hooks.onFloor && hooks.onFloor(f); }

    // ---------- particles (3D points drawn as glowing sprites on the 2D layer) ----------
    function burst(roomId, kind) {
      if (!state || state.rooms[roomId] == null) return;
      const [cx, cy, cz] = roomCenter(state.rooms[roomId]);
      const n = kind === 'gold' ? 90 : kind === 'dust' ? 40 : 34;
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (kind === 'gold' ? 0.5 : 0.25) * (0.3 + Math.random()); particles.push({ p: [cx, cy + 0.12, cz], v: [Math.cos(a) * sp, 0.3 + Math.random() * (kind === 'gold' ? 0.8 : 0.4), Math.sin(a) * sp], life: 0, max: 1 + Math.random() * 0.8, f: state.rooms[roomId].f, kind, s: 1.5 + Math.random() * 3 }); }
    }
    function burstAtPawn(pid, kind) { const p = pawnPos[pid]; if (!p) return; const [x, y, z] = W3(p.x, p.y, p.f); for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, sp = 0.15 + Math.random() * 0.35; particles.push({ p: [x, y + 0.12, z], v: [Math.cos(a) * sp, 0.2 + Math.random() * 0.5, Math.sin(a) * sp], life: 0, max: 1 + Math.random(), f: p.f, kind, s: 1.5 + Math.random() * 3 }); } }
    function landDust(r) { const [cx, cy, cz] = roomCenter(r); for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, e = Math.random() < 0.5; const x = cx + (e ? Math.cos(a) * 0.55 : (Math.random() - 0.5)), z = cz + (e ? Math.sin(a) * 0.55 : (Math.random() < 0.5 ? -0.5 : 0.5)); particles.push({ p: [x, cy + 0.02, z], v: [(x - cx) * 0.5, 0.08 + Math.random() * 0.15, (z - cz) * 0.5], life: 0, max: 0.9 + Math.random() * 0.6, f: r.f, kind: 'dust', s: 2 + Math.random() * 3 }); } }

    // ---------- camera ----------
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 6), T = cam.t;
      T.ty = LV(floor);
      cam.yaw += (T.yaw - cam.yaw) * k; cam.pitch += (T.pitch - cam.pitch) * k; cam.dist += (T.dist - cam.dist) * k;
      cam.tx += (T.tx - cam.tx) * k; cam.ty += (T.ty - cam.ty) * (1 - Math.exp(-dt * 4)); cam.tz += (T.tz - cam.tz) * k;
      const c = [cam.tx, cam.ty + 0.05, cam.tz];
      eye = [c[0] + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, c[1] + Math.sin(cam.pitch) * cam.dist, c[2] + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist];
      VP = M.mul(M.persp(fovy, vw / vh, 0.05, 60), M.look(eye, c, [0, 1, 0])); IVP = M.inv(VP);
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function ray(sx, sy) { const nx = sx / vw * 2 - 1, ny = 1 - sy / vh * 2; const a = M.ap4(IVP, [nx, ny, -1]), b = M.ap4(IVP, [nx, ny, 1]); const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; return { o: A, d: norm(sub(B, A)) }; }
    function onPlane(sx, sy, y) { const r = ray(sx, sy); if (Math.abs(r.d[1]) < 1e-5) return null; const t = (y - r.o[1]) / r.d[1]; if (t < 0) return null; return [r.o[0] + r.d[0] * t, y, r.o[2] + r.d[2] * t]; }

    // ---------- lights: lanterns, fires, chests, garden lamps (the 8 nearest the camera) ----------
    function gatherLights() {
      const L = [];
      if (state) {
        for (const p of state.players) { const pp = pawnPos[p.id]; if (!pp || pp.alpha < 0.1 || Math.abs(pp.f - floor) > 0) continue; const [x, y, z] = W3(pp.x, pp.y, pp.f); L.push([x + 0.05, y + 0.18, z + 0.04, 1.05 + Math.sin(now * 8 + p.id) * 0.03, 0.95, 0.66, 0.36]); }
        for (const r of state.rooms) { if (r.f !== floor) continue; const t = MM.TILES[r.tile]; t.objects.forEach((o, i) => { if (o !== 'fireplace') return; const [ox, oy] = ART.objectSlots(t.objects.length)[i]; const fl = 0.85 + Math.sin(now * 11 + i) * 0.08 + Math.sin(now * 23) * 0.05; L.push([r.x + ox / C, LV(r.f) + 0.1, r.y + oy / C + 0.08, 1.0, 1.1 * fl, 0.5 * fl, 0.18 * fl]); }); }
        for (const c of state.chests) if ((c.state === 'room' || c.state === 'dropped') && state.rooms[c.room] && state.rooms[c.room].f === floor) { const r = state.rooms[c.room]; L.push([r.x + 0.5, LV(r.f) + 0.2, r.y + 0.38, 0.45, 0.6, 0.45, 0.15]); }
        for (const id of state.passages) { const r = state.rooms[id]; if (r && r.f === floor) L.push([r.x + 1 - 46 / C, LV(r.f) + 0.08, r.y + 1 - 46 / C, 0.45, 0.45, 0.2, 0.7]); }
      }
      if (floor === 1) for (const lx of [0.12, 0.88]) L.push([lx, 0.42, 1.3, 1.0, 0.8, 0.6, 0.3]);
      L.sort((a, b) => Math.hypot(a[0] - cam.tx, a[2] - cam.tz) - Math.hypot(b[0] - cam.tx, b[2] - cam.tz));
      lightPos.fill(0); lightCol.fill(0);
      L.slice(0, 8).forEach((l, i) => { lightPos.set([l[0], l[1], l[2], l[3]], i * 4); lightCol.set([l[4], l[5], l[6]], i * 3); });
    }

    // ---------- frame ----------
    let lastT = performance.now(); const fps = { n: 0 };
    function frame(tm) {
      const dt = Math.max(0, Math.min(0.2, (tm - lastT) / 1000)); lastT = tm; now += dt; fps.n++;
      for (let f = 0; f < 3; f++) { const goal = f === floor ? 1 : f === floor - 1 ? 0.6 : 0; vis[f] += (goal - vis[f]) * (1 - Math.exp(-dt * 6)); if (Math.abs(goal - vis[f]) < 0.002) vis[f] = goal; }
      if (!held()) stepPawns(skipAll ? 30 : dt); if (skipAll && !pawnsBusy()) skipAll = false; // ⏸️ holds every walk where it is
      if (aim && aim.stage === 'aim' && aim.P && cam.follow) { const pp = pawnPos[aim.pid]; if (pp && pp.f === aim.P.f) { cam.t.tx = (pp.x + aim.P.x) / 2 / C; cam.t.tz = (pp.y + aim.P.y) / 2 / C; } }
      updateCam(dt); gatherLights();
      if (canvas.width > 1) { render3D(); render2D(dt); }
      root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = MOON, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    function roomGeo(r) {
      const sig = roomSig(state, r); let g = rooms3[r.id];
      if (!g || g.sig !== sig || g.tile !== r.tile) { if (g) { freeMesh(g.solid); freeMesh(g.glow); freeMesh(g.floor); } const m = roomMesh(state, r); g = rooms3[r.id] = { sig, tile: r.tile, solid: mesh(m.solid), glow: mesh(m.glow), floor: fmesh(m.floor) }; }
      return g;
    }
    function roomDrop(r) { const age = now - reveal[r.id], k = clamp(age / 0.75, 0, 1); if (k >= 1 && !landed[r.id]) { landed[r.id] = true; landDust(r); hooks.sound && hooks.sound('land'); } return k >= 1 ? 0 : (1 - easeOut(k)) * 0.9; }
    let shadowList = [];
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const P of [PO, PF]) { cur = null; use(P); }
      targets = []; shadowList = [];
      if (!state) return;
      const pulse = 0.5 + 0.5 * Math.sin(now * 4.5);
      // grounds (only above the cellar)
      const gv = floor >= 1 ? 1 : 0;
      if (gv) { drawOpt = { warm: 0.06, dim: floor === 2 ? 0.6 : 0 }; draw(grounds.solid); draw(grounds.glow, null, [1, 1, 1, 1], { unlit: true }); }
      // the plate for the floor you're on
      drawOpt = { warm: 0.0, dim: 0 }; const py = LV(floor);
      if (floor === 0) draw(plate, M.T(0, py, 0)); else if (floor === 1) draw(plate, M.T(0, -0.5, 0)); // the cellar floor / the dug-out plot under the house
      // rooms, floor by floor: the one below dimmed, the current one solid
      const order = [floor - 1, floor].filter(f => f >= 0 && f <= 2 && vis[f] > 0.01);
      for (const f of order) {
        const cur3 = f === floor, dim = cur3 ? 0 : 0.72 + (1 - vis[f]) * 0.28;
        // on your turn the rooms you can't use right now sit back a little, so the lit ones stand out (Dec 12, 2026)
        const myRoom = hl && state.players[me] ? state.players[me].room : null, lit = hl ? new Set([myRoom, ...(hl.move || []), ...(hl.pick || [])]) : null;
        for (const r of state.rooms) if (r.f === f) drawRoom(r, cur3, cur3 && lit && !lit.has(r.id) ? 0.34 : dim, pulse);
        if (cur3) { drawChests(f, pulse); }
        drawPawns(f, cur3, dim);
      }
      // stencil shadows from the moon for pawns, chests and furniture on the current floor
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      for (const s of shadowList) draw(s.m, M.mul(SHADOW(s.y + 0.003), s.M), [0.02, 0.01, 0.04, s.a], { unlit: true });
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // grid on the plate, unknown cells, highlights, portals (see-through, no depth writes)
      drawOverlays3D(pulse);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function drawRoom(r, current, dim, pulse) {
      const g = roomGeo(r), drop = current ? roomDrop(r) : 0, Mr = M.T(r.x, LV(r.f) + drop, r.y);
      drawOpt = { warm: current ? 0.34 : 0.15, dim };
      drawFloor(g.floor, Mr, [1, 1, 1, 1], dim);
      draw(g.solid, Mr);
      draw(g.glow, Mr, [1, 0.85 + Math.sin(now * 9 + r.id) * 0.1, 0.8, 1], { unlit: true });
      const t = MM.TILES[r.tile];
      t.objects.forEach((o, i) => {
        const [ox, oy] = ART.objectSlots(t.objects.length)[i], x = r.x + ox / C, z = r.y + oy / C, y = LV(r.f) + drop;
        const can = current && hl && hl.search && hl.search[r.id] && hl.search[r.id].includes(o);
        const Mo = M.T(x, y, z), m = model('f:' + o, () => furnModel(o));
        draw(m, Mo, can ? [1.15 + 0.35 * pulse, 1.05 + 0.3 * pulse, 0.85, 1] : null);
        if (o === 'fireplace') { const fl = 0.8 + Math.sin(now * 13 + r.id) * 0.12 + Math.sin(now * 29) * 0.08; draw(model('flame', flameModel), M.mul(M.T(x, y + 0.03, z + 0.0), M.S(0.09, 0.11 * fl, 0.05)), [1, 1, 1, 1], { unlit: true }); draw(model('flame', flameModel), M.mul(M.T(x - 0.04, y + 0.03, z - 0.01), M.S(0.06, 0.08 * (1.6 - fl), 0.04)), [1, 0.9, 0.8, 1], { unlit: true }); }
        if (current) { shadowList.push({ m, M: Mo, y, a: 0.4 }); targets.push({ kind: 'obj', data: { room: r.id, obj: o }, box: [x - 0.16, y, z - 0.16, x + 0.16, y + (FURN_H[o] || 0.3), z + 0.16] }); }
      });
      // door leaves
      for (const s of MM.SIDES) {
        const d = r.doors[s]; if (d === undefined || d === 'wall') continue;
        const base = sideBase(r, s), yy = LV(r.f) + drop;
        if (d === 'closed') {
          const can = current && hl && hl.open && hl.open.some(o => o.room === r.id && o.side === s);
          draw(model('door', () => doorModel(false)), M.mul(M.T(base.x, yy, base.z), M.mul(M.Ry(base.a), M.S(DWU, WH * 0.84, 1))), can ? [1.5 + 0.5 * pulse, 1.25 + 0.35 * pulse, 0.7, 1] : null);
          if (current) targets.push({ kind: 'door', data: { room: r.id, side: s }, box: gapBox(r, s, yy, WH * 0.84, 0.06) });
        } else if (d === 'front') {
          const k = 0.15 + (hl && hl.exit ? 0.35 + 0.2 * pulse : 0);
          for (const sg of [0, 1]) { const hx = sg ? base.x + Math.cos(base.a) * DWU : base.x, hz = sg ? base.z - Math.sin(base.a) * DWU : base.z; draw(model('front', () => doorModel(true)), M.mul(M.T(hx, yy, hz), M.mul(M.Ry(sg ? base.a + Math.PI + k : base.a - k), M.S(DWU, WH * 0.86, 1))), hl && hl.exit ? [1.2, 1.5 + 0.4 * pulse, 1.7 + 0.4 * pulse, 1] : null); }
          if (current) targets.push({ kind: 'front', data: {}, box: gapBox(r, s, yy, WH * 0.9, 0.16) });
        } else if (typeof d === 'number' && state.rooms[d] && state.rooms[d].f === r.f) {
          // an opened door swings back into the room it belonged to
          const t0 = doorAnim[r.id + ':' + s], own = t0 != null || (doorAnim[d + ':' + MM.OPP[s]] == null && r.id < d);
          if (own) { const k = t0 == null ? 1 : clamp((now - t0) / 0.6, 0, 1); draw(model('door', () => doorModel(false)), M.mul(M.T(base.x, yy, base.z), M.mul(M.Ry(base.a - easeOut(k) * 1.45), M.S(DWU, WH * 0.84, 1)))); }
        }
        if (current && typeof d === 'number' && state.rooms[d]) {
          const o = state.rooms[d];
          if (o.f !== r.f) targets.push({ kind: 'stairs', data: { room: o.id, from: r.id }, box: stairBox(r, s, yy, o.f > r.f) });
          else if (hl && hl.move && hl.move.includes(d) && state.players[me] && state.players[me].room === r.id) targets.push({ kind: 'room', data: { room: d }, plane: gapRect(r, s, 0.07), y: yy });
        }
      }
      if (current) targets.push({ kind: 'room', data: { room: r.id }, plane: [r.x + WT, r.y + WT, r.x + 1 - WT, r.y + 1 - WT], y: LV(r.f) + drop });
    }
    // where a wall's door leaf hangs: its hinge at the start of the gap, facing into the room
    function sideBase(r, s) { return s === 'N' ? { x: r.x + MID, z: r.y + WT / 2, a: 0 } : s === 'S' ? { x: r.x + MID + DWU, z: r.y + 1 - WT / 2, a: Math.PI } : s === 'W' ? { x: r.x + WT / 2, z: r.y + MID + DWU, a: Math.PI / 2 } : { x: r.x + 1 - WT / 2, z: r.y + MID, a: -Math.PI / 2 }; }
    function gapRect(r, s, pad) { const [xa, za] = XZ(s, MID, -pad), [xb, zb] = XZ(s, MID + DWU, WT + pad); return [r.x + Math.min(xa, xb), r.y + Math.min(za, zb), r.x + Math.max(xa, xb), r.y + Math.max(za, zb)]; }
    function gapBox(r, s, y, h, pad) { const q = gapRect(r, s, pad); return [q[0], y, q[1], q[2], y + h, q[3]]; }
    function stairBox(r, s, y, up) { const [xa, za] = XZ(s, MID - 0.02, 0), [xb, zb] = XZ(s, MID + DWU + 0.02, 0.36); return [r.x + Math.min(xa, xb), y + (up ? 0 : -0.1), r.y + Math.min(za, zb), r.x + Math.max(xa, xb), y + (up ? WH * 0.8 : 0.05), r.y + Math.max(za, zb)]; }
    const chestAt = {};
    function drawChests(f, pulse) {
      for (const k in chestAt) delete chestAt[k];
      const byRoom = {};
      for (const c of state.chests) if ((c.state === 'room' || c.state === 'dropped') && state.rooms[c.room] && state.rooms[c.room].f === f) (byRoom[c.room] = byRoom[c.room] || []).push(c);
      for (const rid in byRoom) {
        const r = state.rooms[rid], list = byRoom[rid], drop = roomDrop(r);
        list.forEach((c, i) => {
          const p = chestPx(r, i, list.length), x = p.x / C, z = p.y / C, y = LV(r.f) + drop;
          const wob = wobble[c.id] > now ? Math.sin(now * 40) * 0.08 : 0, bob = Math.sin(now * 2 + c.id) * 0.004;
          const Mc = M.mul(M.T(x, y + bob, z), M.mul(M.Ry(wob), M.S(0.15))), m = model('chest', chestModel);
          const can = hl && hl.chest && hl.chest.includes(c.id);
          draw(m, Mc, can ? [1.3 + 0.3 * pulse, 1.2 + 0.25 * pulse, 0.9, 1] : null);
          shadowList.push({ m, M: Mc, y, a: 0.45 });
          targets.push({ kind: 'chest', data: { chest: c.id }, box: [x - 0.1, y, z - 0.08, x + 0.1, y + 0.13, z + 0.08] });
          chestAt[c.id] = { p: [x, y + 0.13, z], can };
        });
      }
    }
    const petTint = {};
    function drawPawns(f, current, dim) {
      for (const p of state.players) {
        const pp = pawnPos[p.id]; if (!pp || pp.f !== f || pp.alpha < 0.02) continue;
        const walking = pp.step && pp.step.k === 'walk', hop = walking ? Math.abs(Math.sin((now - (pp.hop || 0)) * 9)) * 0.035 : 0;
        const [x, y0, z] = W3(pp.x, pp.y, pp.f), y = y0 + hop + (pp.lift || 0);
        const face = walking ? pp.face : cam.yaw + Math.sin(now * 0.7 + p.id) * 0.25;
        const breathe = 1 + Math.sin(now * 2.2 + p.id) * 0.02;
        const sc = 0.1 * pp.scale;
        const Mp = M.mul(M.T(x, y, z), M.mul(M.Ry(face + (pp.spin || 0)), M.S(sc, sc * breathe, sc)));
        const m = model('pet:' + p.pet + ':' + MM.PETS[p.pet].color, () => petModel(p.pet, MM.PETS[p.pet].color));
        if (pp.alpha < 0.99) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
        drawOpt = { warm: 0.42, dim };
        draw(m, Mp, [1, 1, 1, pp.alpha]);
        if (p.carrying != null) draw(model('chest', chestModel), M.mul(Mp, M.mul(M.T(-0.9, 0.9, 0.7), M.S(1.2))), [1, 1, 1, pp.alpha]);
        if (pp.alpha < 0.99) gl.disable(gl.BLEND);
        if (current) {
          shadowList.push({ m, M: Mp, y: y0, a: 0.5 * pp.alpha });
          targets.push({ kind: 'pawn', data: { pid: p.id }, box: [x - 0.1, y0, z - 0.1, x + 0.1, y0 + 0.26, z + 0.1] });
        }
      }
    }
    function drawOverlays3D(pulse) {
      const yF = LV(floor);
      gl.depthMask(false);
      // the footprint grid of the floor you're on
      draw(model('grid', () => { const b = Builder(), B = MM.BOUNDS, w = 0.006, c = [1, 1, 1]; for (let x = B.x0; x <= B.x1 + 1; x++) b.bx(x - w, 0, B.y0, x + w, 0.001, B.y1 + 1, c); for (let z = B.y0; z <= B.y1 + 1; z++) b.bx(B.x0, 0, z - w, B.x1 + 1, 0.001, z + w, c); return b.data; }), M.T(0, yF - 0.008, 0), [0.55, 0.6, 1, 0.16], { unlit: true });
      // unknown rooms beyond closed doors
      const seen = new Set();
      for (const r of state.rooms) if (r.f === floor) for (const s of MM.SIDES) if (r.doors[s] === 'closed') {
        const nx = r.x + MM.DX[s], ny = r.y + MM.DY[s], k = nx + ',' + ny; if (seen.has(k) || !inBounds(nx, ny) || MM.roomAt(state, nx, ny, floor)) continue; seen.add(k);
        draw(model('quad', quadModel), M.mul(M.T(nx + 0.12, yF - 0.004, ny + 0.12), M.S(0.76, 1, 0.76)), [0.55, 0.55, 1, 0.07 + 0.04 * Math.sin(now * 1.5 + nx + ny)], { unlit: true });
        draw(model('frame', () => frameModel(0.025)), M.mul(M.T(nx + 0.12, yF - 0.002, ny + 0.12), M.S(0.76, 1, 0.76)), [0.7, 0.72, 1, 0.22], { unlit: true });
      }
      // where you can walk, and where a passage can go
      for (const r of state.rooms) {
        if (r.f !== floor) continue; const y = LV(r.f) + roomDrop(r) + 0.004;
        if (hl && hl.move && hl.move.includes(r.id)) { draw(model('quad', quadModel), M.mul(M.T(r.x + WT, y, r.y + WT), M.S(1 - 2 * WT, 1, 1 - 2 * WT)), [0.5, 0.78, 1, 0.1 + 0.08 * pulse], { unlit: true }); draw(model('frame', () => frameModel(0.025)), M.mul(M.T(r.x + WT + 0.03, y + 0.001, r.y + WT + 0.03), M.S(1 - 2 * WT - 0.06, 1, 1 - 2 * WT - 0.06)), [0.6, 0.85, 1, 0.55 + 0.35 * pulse], { unlit: true }); }
        if (hl && hl.pick && hl.pick.includes(r.id)) draw(model('frame', () => frameModel(0.035)), M.mul(M.T(r.x + WT + 0.02, y + 0.001, r.y + WT + 0.02), M.S(1 - 2 * WT - 0.04, 1, 1 - 2 * WT - 0.04)), [0.78, 0.5, 1, 0.6 + 0.35 * pulse], { unlit: true });
        // searchable furniture: a gold ring on the floor
        if (hl && hl.search && hl.search[r.id]) { const t = MM.TILES[r.tile]; for (const o of hl.search[r.id]) { const i = t.objects.indexOf(o); if (i < 0) continue; const [ox, oy] = ART.objectSlots(t.objects.length)[i]; draw(model('ring', () => ringModel(0.88, 1, 0)), M.mul(M.T(r.x + ox / C, y + 0.002, r.y + oy / C), M.mul(M.Ry(now * 0.6), M.S(0.19 + 0.01 * pulse))), [1, 0.85, 0.4, 0.55 + 0.4 * pulse], { unlit: true }); } }
      }
      // tryable chests and the explorer whose turn it is
      for (const id in chestAt) { const c = chestAt[id]; if (c.can) draw(model('ring', () => ringModel(0.88, 1, 0)), M.mul(M.T(c.p[0], c.p[1] - 0.128, c.p[2]), M.S(0.13 + 0.01 * pulse)), [1, 0.88, 0.45, 0.6 + 0.35 * pulse], { unlit: true }); }
      if (state.phase === 'play') { const pp = pawnPos[state.turn]; if (pp && pp.f === floor && pp.alpha > 0.3) { const [x, y, z] = W3(pp.x, pp.y, pp.f); draw(model('dring', () => ringModel(0.84, 1, 4)), M.mul(M.T(x, y + 0.006, z), M.mul(M.Ry(now * 0.9), M.S(0.12 + 0.008 * pulse))), [1, 0.88, 0.5, 0.8], { unlit: true }); } }
      // secret passages: a turning violet portal
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const id of state.passages) { const r = state.rooms[id]; if (!r || r.f !== floor) continue; const x = r.x + 1 - 46 / C, z = r.y + 1 - 46 / C, y = LV(r.f) + roomDrop(r) + 0.006; draw(model('disc', discModel), M.mul(M.T(x, y, z), M.S(0.1)), [0.55, 0.3, 1, 0.5], { unlit: true }); for (let i = 0; i < 3; i++) draw(model('pring', () => ringModel(0.82, 1, 6)), M.mul(M.T(x, y + 0.002 + i * 0.002, z), M.mul(M.Ry(now * (1.2 + i * 0.5) * (i % 2 ? -1 : 1)), M.S(0.1 - i * 0.025))), [0.8, 0.6, 1, 0.8], { unlit: true }); targets.push({ kind: 'passage', data: { room: r.id }, box: [x - 0.11, y, z - 0.11, x + 0.11, y + 0.04, z + 0.11] }); }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // ---------- the 2D layer: labels, name tags, bubbles, cards, sparkles ----------
    function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    const SPR = {}; const sprite = (key, r, g, b) => { if (SPR[key]) return SPR[key]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.3, `rgba(${r},${g},${b},.6)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (SPR[key] = c); };
    const dust = Array.from({ length: 60 }, (_, i) => { const r = srand(i * 11 + 3); return { x: r(), y: r(), s: r() * 1.6 + 0.4, v: r() * 0.01 + 0.004, p: r() * 6 }; });
    function render2D(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); tops = [];
      if (!state) return;
      // glows: fires, lamps, lanterns (soft additive light on top)
      ctx.globalCompositeOperation = 'lighter';
      for (const r of state.rooms) { if (r.f !== floor) continue; const t = MM.TILES[r.tile]; t.objects.forEach((o, i) => { if (o !== 'fireplace') return; const [ox, oy] = ART.objectSlots(t.objects.length)[i]; const p = project([r.x + ox / C, LV(r.f) + 0.08, r.y + oy / C]); if (!p) return; const s = p[2] * 0.32 * (1 + Math.sin(now * 10) * 0.05); ctx.globalAlpha = 0.5; ctx.drawImage(sprite('fire', 255, 140, 50), p[0] - s, p[1] - s, s * 2, s * 2); }); }
      for (const p0 of state.players) { const pp = pawnPos[p0.id]; if (!pp || pp.f !== floor || pp.alpha < 0.1) continue; const [x, y, z] = W3(pp.x, pp.y, pp.f); const p = project([x + 0.05, y + 0.07 + (pp.lift || 0), z + 0.03]); if (!p) continue; const s = p[2] * 0.09; ctx.globalAlpha = 0.55 * pp.alpha; ctx.drawImage(sprite('lamp', 255, 210, 120), p[0] - s, p[1] - s, s * 2, s * 2); }
      if (floor === 1) for (const lx of [0.12, 0.88]) { const p = project([lx, 0.425, 1.3]); if (p) { const s = p[2] * 0.22; ctx.globalAlpha = 0.45; ctx.drawImage(sprite('lamp', 255, 210, 120), p[0] - s, p[1] - s, s * 2, s * 2); } }
      ctx.globalAlpha = 1;
      // particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const q = particles[i]; q.life += dt; if (q.life > q.max) { particles.splice(i, 1); continue; }
        q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.v[1] -= (q.kind === 'gold' ? 1.2 : q.kind === 'dust' ? -0.05 : 0.3) * dt; q.v[0] *= 0.98; q.v[2] *= 0.98;
        if (q.f !== floor) continue; const p = project(q.p); if (!p) continue;
        const a = 1 - q.life / q.max, s = Math.max(2, q.s * p[2] / 260) * (q.kind === 'dust' ? 2.5 : 1.6);
        ctx.globalCompositeOperation = q.kind === 'dust' ? 'source-over' : 'lighter'; ctx.globalAlpha = a * (q.kind === 'dust' ? 0.35 : 0.9);
        const spr = q.kind === 'gold' ? sprite('gold', 255, 210, 90) : q.kind === 'dust' ? sprite('dust', 200, 196, 210) : q.kind === 'magic' ? sprite('magic', 200, 150, 255) : sprite('spark', 255, 240, 180);
        ctx.drawImage(spr, p[0] - s, p[1] - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // dust motes in the lantern light
      for (const d of dust) { d.y -= d.v * dt; if (d.y < 0) d.y = 1; const x = ((d.x + Math.sin(now * 0.3 + d.p) * 0.02 - cam.tx * 0.03) % 1 + 1) % 1 * vw, y = d.y * vh; ctx.fillStyle = `rgba(255,235,200,${0.1 + 0.08 * Math.sin(now * 2 + d.p)})`; ctx.beginPath(); ctx.arc(x, y, d.s, 0, 7); ctx.fill(); }
      // stair signs first (where they go), so a room plaque slides aside rather than sit under one (Dec 12, 2026)
      ctx.font = '800 12px Nunito, system-ui, sans-serif';
      const signs = [];
      for (const r of state.rooms) if (r.f === floor) for (const s of MM.SIDES) { const k = stairKind(state, r, s); if (!k) continue; const o = state.rooms[r.doors[s]]; const [x, z] = XZ(s, 0.5, k === 'up' ? 0.1 : 0.2); const p = project([r.x + x, LV(r.f) + (k === 'up' ? WH + 0.04 : 0.03) + roomDrop(r), r.y + z]); if (!p) continue; const txt = (k === 'up' ? '▲ ' : '▼ ') + MM.TILES[o.tile].name; const w = ctx.measureText(txt).width + 18; signs.push({ k, o, r, txt, x: p[0], y: p[1], w, box: [p[0] - w / 2, p[1] - 11, w, 22] }); }
      const over = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
      // the keys over doors you can open are in the way too (a plaque never sits on a key you need to tap)
      if (hl && hl.open) for (const r of state.rooms) if (r.f === floor) for (const sd of MM.SIDES) if (r.doors[sd] === 'closed' && hl.open.some(o => o.room === r.id && o.side === sd)) { const [x, z] = XZ(sd, 0.5, WT * 0.5); const p = project([r.x + x, LV(r.f) + WH + 0.08, r.y + z]); if (p) { const ks = clamp(p[2] * 0.13, 20, 34) * 0.8; signs.push({ key: true, box: [p[0] - ks, p[1] - ks, ks * 2, ks * 2] }); } }
      // room plaques (skip any that would land on top of one already drawn)
      const used = [];
      const fs = clamp(13 * Math.sqrt(defaultDist() / cam.dist), 11, 15);
      ctx.font = `700 ${fs}px Cinzel, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const r of state.rooms) {
        if (r.f !== floor) continue; const p = project([r.x + 0.27, LV(r.f) + WH + 0.02 + roomDrop(r), r.y + WT * 0.5]); if (!p || p[0] < -60 || p[0] > vw + 60 || p[1] < -20 || p[1] > vh + 20) continue;
        const name = MM.TILES[r.tile].name, w = ctx.measureText(name).width + 18, h = fs * 1.6, box = [p[0] - w / 2, p[1] - h / 2, w, h];
        for (const g of signs) if (over(box, g.box)) box[0] = Math.min(box[0], g.box[0] - w - 4); // slide left of a stair sign
        if (signs.some(g => over(box, g.box)) || used.some(u => over(box, u))) continue; used.push(box); p[0] = box[0] + w / 2;
        ctx.fillStyle = 'rgba(24,14,8,0.86)'; rr(box[0], box[1], w, h, 5); ctx.fill(); ctx.strokeStyle = 'rgba(232,195,90,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#f5e2b0'; ctx.fillText(name, p[0], p[1] + 0.5);
        tops.push({ kind: 'room', data: { room: r.id }, x0: box[0], y0: box[1], x1: box[0] + w, y1: box[1] + h });
      }
      // rooms you can walk to: footprints on a gold disc in the middle of the room
      if (hl && hl.move && hl.move.length) for (const r of state.rooms) {
        if (r.f !== floor || !hl.move.includes(r.id)) continue; const p = project([r.x + 0.5, LV(r.f) + 0.02 + roomDrop(r), r.y + 0.5]); if (!p) continue;
        const R2 = clamp(p[2] * 0.07, 13, 20); ctx.save(); ctx.globalAlpha = 0.82 + 0.18 * Math.sin(now * 4.5);
        ctx.fillStyle = 'rgba(20,40,60,0.78)'; ctx.beginPath(); ctx.arc(p[0], p[1], R2, 0, 7); ctx.fill(); ctx.strokeStyle = '#9fe3ff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = `${Math.round(R2 * 1.05)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👣', p[0], p[1] + 1); ctx.restore();
        tops.push({ kind: 'room', data: { room: r.id }, x0: p[0] - R2, y0: p[1] - R2, x1: p[0] + R2, y1: p[1] + R2 });
      }
      // unknown cells: a soft question mark
      ctx.font = `700 ${Math.round(clamp(46 * Math.sqrt(defaultDist() / cam.dist), 26, 64))}px Georgia, serif`;
      const seen = new Set();
      for (const r of state.rooms) if (r.f === floor) for (const s of MM.SIDES) if (r.doors[s] === 'closed') { const nx = r.x + MM.DX[s], ny = r.y + MM.DY[s], k = nx + ',' + ny; if (seen.has(k) || !inBounds(nx, ny) || MM.roomAt(state, nx, ny, floor)) continue; seen.add(k); const p = project([nx + 0.5, LV(floor) + 0.08, ny + 0.5]); if (!p) continue; ctx.fillStyle = `rgba(200,204,255,${0.28 + 0.1 * Math.sin(now * 1.5 + nx + ny)})`; ctx.fillText('?', p[0], p[1]); }
      // stair signs
      ctx.font = '800 12px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const g of signs) { if (g.key) continue; ctx.fillStyle = 'rgba(15,10,28,0.88)'; rr(g.box[0], g.box[1], g.w, 22, 11); ctx.fill(); ctx.strokeStyle = g.k === 'up' ? '#9fe3ff' : '#ffb36a'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(g.txt, g.x, g.y + 0.5); tops.push({ kind: 'stairs', data: { room: g.o.id, from: g.r.id }, x0: g.box[0], y0: g.box[1], x1: g.box[0] + g.w, y1: g.box[1] + 22 }); }
      // keys over doors you can open, and the front door when you can leave
      for (const r of state.rooms) if (r.f === floor) for (const s of MM.SIDES) {
        if (r.doors[s] === 'closed' && hl && hl.open && hl.open.some(o => o.room === r.id && o.side === s)) { const [x, z] = XZ(s, 0.5, WT * 0.5); const p = project([r.x + x, LV(r.f) + WH + 0.08 + Math.sin(now * 3) * 0.015, r.y + z]); if (p) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = p[2] * 0.18; ctx.globalAlpha = 0.7; ctx.drawImage(sprite('lamp', 255, 210, 120), p[0] - g, p[1] - g, g * 2, g * 2); ctx.restore(); const ks = clamp(p[2] * 0.13, 20, 34); ART.drawKey(ctx, p[0], p[1], ks); tops.push({ kind: 'door', data: { room: r.id, side: s }, x0: p[0] - ks * 0.6, y0: p[1] - ks * 0.6, x1: p[0] + ks * 0.6, y1: p[1] + ks * 0.6 }); } }
      }
      if (floor === 1) { const p = project([0.5, 0.02, 1.62]); if (p) { ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = 'rgba(230,226,255,0.7)'; ctx.fillText('the front steps', p[0], p[1]); } }
      // chest numbers
      for (const c of state.chests) if (chestAt[c.id] && (c.state === 'room' || c.state === 'dropped')) { const cp = chestAt[c.id].p, p = project([cp[0] + 0.07, cp[1] + 0.02, cp[2]]); if (!p) continue; badge(p[0], p[1], c.id + 1, c.state === 'dropped' && state.players[c.owner] ? MM.PETS[state.players[c.owner].pet].color : null); }
      // name tags (nudged down so they never sit on each other), carried chests
      const tags = [];
      for (const p0 of state.players) {
        const pp = pawnPos[p0.id]; if (!pp || pp.f !== floor || pp.alpha < 0.3) continue; const [x, y, z] = W3(pp.x, pp.y, pp.f); const p = project([x, y + (pp.lift || 0), z]); if (!p) continue;
        ctx.globalAlpha = pp.alpha; ctx.font = '800 11px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(p0.name).width + 16; let ty = p[1] + Math.max(10, p[2] * 0.11);
        for (let k = 0; k < 5 && (tags.some(u => Math.abs(u[0] - p[0]) < (u[1] + tw) / 2 && Math.abs(u[2] - ty) < 18) || signs.some(g => over([p[0] - tw / 2, ty, tw, 17], g.box))); k++) ty += 19; tags.push([p[0], tw, ty]);
        ctx.fillStyle = 'rgba(12,8,24,0.84)'; rr(p[0] - tw / 2, ty, tw, 17, 8.5); ctx.fill(); ctx.fillStyle = MM.PETS[p0.pet].color; ctx.beginPath(); ctx.arc(p[0] - tw / 2 + 7, ty + 8.5, 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(p0.name, p[0] + 3, ty + 9);
        if (p0.carrying != null) { const q = project([x, y + 0.2, z]); if (q) badge(q[0] - q[2] * 0.08, q[1], p0.carrying + 1); }
        ctx.globalAlpha = 1;
      }
      drawShowing();
      // vignette
      const v = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, vw / 2, vh / 2, Math.max(vw, vh) * 0.78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, vw, vh);
    }
    function badge(x, y, n, ribbon) { ctx.save(); ctx.fillStyle = 'rgba(15,10,25,0.9)'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.strokeStyle = ribbon || '#f2d27a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#f7e6b0'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + 0.5); ctx.restore(); }
    function drawShowing() {
      // magnifier circling the furniture being searched
      if (looking && now < looking.until && looking.f === floor) {
        const c = project([looking.x / C, LV(looking.f) + looking.h + 0.04, looking.y / C]);
        if (c) { const a = now * 5, mx = c[0] + Math.cos(a) * 14, my = c[1] + Math.sin(a) * 8 - 6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; const g = 46; ctx.drawImage(sprite('lamp', 255, 220, 140), c[0] - g, c[1] - g, g * 2, g * 2); ctx.restore(); ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.6); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(22, 22); ctx.stroke(); ctx.fillStyle = 'rgba(200,235,255,.45)'; ctx.strokeStyle = '#e3b95b'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-4, -4, 3, 0, 7); ctx.fill(); ctx.restore(); }
        if (Math.random() < 0.3) particles.push({ p: [looking.x / C + (Math.random() - 0.5) * 0.2, LV(looking.f) + Math.random() * looking.h, looking.y / C + (Math.random() - 0.5) * 0.2], v: [(Math.random() - 0.5) * 0.1, 0.1, (Math.random() - 0.5) * 0.1], life: 0, max: 0.8, f: looking.f, kind: 'dust', s: 1.5 });
      }
      if (keyFly) { const k = Math.min(1, (now - keyFly.t0) / keyFly.dur); if (k >= 1) keyFly = null; else { const P = [keyFly.from[0] + (keyFly.to[0] - keyFly.from[0]) * k, keyFly.from[1] + 0.15 + Math.sin(k * Math.PI) * 0.15, keyFly.from[2] + (keyFly.to[2] - keyFly.from[2]) * k]; const p = project(P); if (p) ART.drawKey(ctx, p[0], p[1], 30); } }
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; const k = (now - m.t0) / 1.4; if (k > 1) { marks.splice(i, 1); continue; } const p = project([m.p[0], m.p[1] + 0.22 + k * 0.08, m.p[2]]); if (!p) continue; ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(p[0], p[1]); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = m.ok ? '#79e0a4' : '#ff6b7d'; ctx.beginPath(); if (m.ok) { ctx.moveTo(-10, 0); ctx.lineTo(-2, 8); ctx.lineTo(12, -10); } else { ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); } ctx.stroke(); ctx.restore(); }
      // clue cards rising out of the furniture (others only ever see the back of a secret card)
      for (let i = cards.length - 1; i >= 0; i--) {
        const c = cards[i]; const k = (now - c.t0) / c.dur; if (k > 1) { cards.splice(i, 1); continue; } if (c.f !== floor) continue;
        const e = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3), p = project([c.x / C, LV(c.f) + c.h + e * 0.22, c.y / C]); if (!p) continue;
        const flip = Math.min(1, Math.max(0, (k - 0.25) * 4)), sc = clamp(p[2] / 300, 0.9, 1.6);
        ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1; ctx.translate(p[0], p[1]); ctx.scale((Math.abs(Math.cos(flip * Math.PI)) * 0.9 + 0.1) * sc, sc);
        const showFace = flip > 0.5 && c.face !== 'secret';
        ctx.fillStyle = showFace ? '#f4ead3' : '#3a2a66'; ctx.strokeStyle = '#e3b95b'; ctx.lineWidth = 2.5; rr(-16, -22, 32, 44, 5); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (!showFace) { ctx.fillStyle = '#e3b95b'; ctx.font = 'bold 22px Georgia'; ctx.fillText('?', 0, 1); }
        else if (c.face === 'chest') ART.drawChest(ctx, 0, 2, 24);
        else if (/^key\d+$/.test(c.face)) { ART.drawKey(ctx, 0, -4, 26); ctx.fillStyle = '#2a1606'; ctx.font = 'bold 15px Georgia'; ctx.fillText('#' + c.face.slice(3), 0, 13); }
        else { ctx.font = '20px serif'; ctx.fillText({ cobweb: '🕸️', lantern: '🏮', swap: '🕳️', pounce: '🌬️', passage: '🚪', stealT: '🦹', pickAll: '🫳' }[c.face] || '✨', 0, 1); }
        ctx.restore();
      }
      // the watchable turn: a ring on the explorer, then a dotted line to what it picked
      if (aim) {
        const pp = pawnPos[aim.pid], pulse = 0.5 + 0.5 * Math.sin(now * 7), col = aim.info.color || '#e3b95b';
        const sp = pp && pp.f === floor && pp.alpha > 0.3 ? project(W3(pp.x, pp.y, pp.f)) : null;
        const ring = (q, k) => { const r = Math.max(16, q[2] * 0.11) + 4 * pulse; ctx.beginPath(); ctx.ellipse(q[0], q[1], r * k, r * 0.55 * k, 0, 0, TAU); ctx.lineWidth = 4.5; ctx.strokeStyle = col; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#f4ead3'; ctx.stroke(); };
        ctx.save();
        if (sp) ring(sp, 1);
        if (aim.stage === 'aim' && aim.P && aim.P.f === floor) {
          const tp = project(W3(aim.P.x, aim.P.y, aim.P.f)), k = Math.min(1, (now - aim.t0) / 0.45);
          if (tp) {
            if (sp) { ctx.setLineDash([8, 7]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(sp[0] + (tp[0] - sp[0]) * k, sp[1] + (tp[1] - sp[1]) * k); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(11,10,28,.6)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]); }
            if (k >= 1) { ring(tp, 1.15); if (aim.info.glyph) { ctx.font = '22px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(aim.info.glyph, tp[0], tp[1] - Math.max(22, tp[2] * 0.14) - 6); } }
          }
        }
        ctx.restore();
      }
      // speech bubbles over the pets
      for (const pid in bubbles) {
        const b = bubbles[pid], pp = pawnPos[pid]; const k = (now - b.t0) / b.dur;
        if (k > 1 || !pp) { delete bubbles[pid]; continue; } if (pp.f !== floor || pp.alpha < 0.3) continue;
        const [x, y, z] = W3(pp.x, pp.y, pp.f), p = project([x, y + 0.24 + (pp.lift || 0), z]); if (!p) continue;
        const a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.font = '700 13px Nunito, system-ui, sans-serif'; const w = Math.min(200, ctx.measureText(b.text).width + 20);
        const bx = clamp(p[0], w / 2 + 4, vw - w / 2 - 4), by = Math.max(20, p[1] - 14 - (1 - a) * 6);
        ctx.fillStyle = 'rgba(244,234,211,.96)'; rr(bx - w / 2, by - 14, w, 26, 13); ctx.fill(); ctx.beginPath(); ctx.moveTo(p[0] - 6, by + 11); ctx.lineTo(p[0], by + 20); ctx.lineTo(p[0] + 6, by + 11); ctx.fill();
        ctx.fillStyle = '#2a1f3f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.text, bx, by, w - 14); ctx.restore();
      }
    }

    // ---------- taps: ray-picked against the board ----------
    // Dec 12, 2026 (Andy: "The rooms are often too small and difficult to click on what I want"). Every target has a
    // core (where it is drawn on screen) and a zone: the core grown to at least 44 x 44 px plus a little slack, so a
    // near miss still counts. Hits come back with their distance from the finger (0 on the core): the UI then picks the
    // one the current step needs, and asks with a small chooser when two of them could be meant.
    const ZONE = 44, SLACK = 12;
    // a 3D box on screen: the outline of its 8 corners (a convex hull, tighter than its bounding box)
    function hull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], hi = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); } return lo.slice(0, -1).concat(hi.slice(0, -1)); }
    function boxScreen(b) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, d = 0; const P = [];
      for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) { const p = project([X, Y, Z]); if (!p) return null; P.push([p[0], p[1]]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); d += p[3]; }
      return { x0, y0, x1, y1, d: d / 8, poly: hull(P) };
    }
    function quadScreen(q, y) { const P = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]].map(([x, z]) => project([x, y, z])); return P.some(p => !p) ? null : P; }
    function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
    function polyDist(P, x, y) { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L, 0, 1); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)); } return m; }
    // every target on screen with its core box (for tests and the chooser's ring), the zone is ZONE/SLACK around it
    function screenTargets() {
      const out = [];
      for (const t of targets) {
        if (t.box) { const b = boxScreen(t.box); if (b) out.push({ kind: t.kind, data: t.data, poly: b.poly, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, depth: b.d }); }
        else if (t.plane) { const P = quadScreen(t.plane, t.y); if (P) out.push({ kind: t.kind, data: t.data, poly: P, x0: Math.min(...P.map(p => p[0])), y0: Math.min(...P.map(p => p[1])), x1: Math.max(...P.map(p => p[0])), y1: Math.max(...P.map(p => p[1])), depth: 99 }); }
      }
      // labels and icons drawn on top (stair signs, keys on doors, room plaques, 👣): their own screen boxes, on top
      for (const t of tops) { const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2, hw = Math.max(23, (t.x1 - t.x0) / 2), hh = Math.max(23, (t.y1 - t.y0) / 2); out.push(Object.assign({ top: true, depth: -1 }, t, { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh })); } // an icon on top hits over 44 x 44 px at least
      return out;
    }
    function hit(sx, sy) {
      const pri = { door: 6, front: 6, stairs: 5, chest: 5, passage: 4, obj: 3, pawn: 2, room: 1 };
      const out = [];
      for (const t of screenTargets()) {
        const w = t.x1 - t.x0, h = t.y1 - t.y0, cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2;
        let d;
        if (t.poly) d = inPoly(t.poly, sx, sy) ? 0 : polyDist(t.poly, sx, sy);
        else d = Math.hypot(Math.max(0, Math.abs(sx - cx) - w / 2), Math.max(0, Math.abs(sy - cy) - h / 2));
        const reach = SLACK + Math.max(0, (ZONE - Math.min(w, h)) / 2);
        if (d > reach) continue;
        out.push({ kind: t.kind, data: t.data, d: Math.round(d * 10) / 10, w: Math.round(w), h: Math.round(h), cx, cy, depth: t.depth, top: !!t.top });
      }
      return out.sort((a, b) => (a.d > 0) - (b.d > 0) || (b.top && !b.d) - (a.top && !a.d) || pri[b.kind] - pri[a.kind] || a.d - b.d || a.depth - b.depth);
    }
    // ---------- touch and mouse (the Iron Fronts way, Dec 12, 2026) ----------
    // On touch the house follows the fingers directly: one finger slides it (the floor under the finger stays under it),
    // a pinch zooms around the point between the fingers and never turns or tilts it, a double-tap on empty floor zooms
    // in there. A pinch, a slide, the finger left over after a pinch and a double-tap's second tap are never taps.
    // A mouse drags to turn the house (right- or shift-drag slides it) and the wheel zooms around the pointer.
    let down = null, pinch = null, lastTap = null, quiet = 0; const pts = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const clampPan = () => { const B = MM.BOUNDS; cam.t.tx = clamp(cam.t.tx, B.x0 - 0.5, B.x1 + 1.5); cam.t.tz = clamp(cam.t.tz, B.y0 - 0.5, B.y1 + 2.2); };
    // px per world unit at the point the camera looks at, for a camera distance d
    const pxPerUnit = d => vh / (2 * d * Math.tan(fovy / 2));
    // zoom limits: never so far out that a room is under 64 px across, never closer than a room filling ~1.6 screens
    const maxDist = () => clamp(vh / (2 * Math.tan(fovy / 2) * 64), 2, 14), minDist = () => clamp(vh / (2 * Math.tan(fovy / 2) * Math.max(vw, vh) * 1.6), 0.35, 1.2);
    const snap = () => { Object.assign(cam, { yaw: cam.t.yaw, pitch: cam.t.pitch, dist: cam.t.dist, tx: cam.t.tx, tz: cam.t.tz }); cam.ty = cam.t.ty = LV(floor); updateCam(0); };
    const zoomTo = d => { cam.userZoomed = true; cam.t.dist = clamp(d, minDist(), maxDist()); };
    const panBy = (dx, dy) => { cam.follow = false; const s = 1 / pxPerUnit(cam.dist), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.t.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.t.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    const groundUnder = (sx, sy) => onPlane(sx, sy, LV(floor));
    // slide the camera (no turn, no tilt) so that floor point G sits under screen point (sx, sy)
    function anchor(G, sx, sy) { for (let k = 0; k < 2; k++) { snap(); const H = onPlane(sx, sy, G[1]); if (!H) return; cam.t.tx += G[0] - H[0]; cam.t.tz += G[2] - H[2]; clampPan(); } snap(); }
    function zoomAt(sx, sy, f) { snap(); const G = groundUnder(sx, sy); zoomTo(cam.t.dist / f); cam.follow = false; if (G) anchor(G, sx, sy); else snap(); }
    const startPinch = () => { const ids = [...pts.keys()].slice(0, 2), [a, b] = ids.map(i => pts.get(i)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; cam.follow = false; snap(); pinch = { ids, d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), dist: cam.t.dist, G: groundUnder(m[0], m[1]) }; };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      const q = local(e); if (e.isPrimary && pts.size) { pts.clear(); pinch = null; down = null; } // a new gesture: forget fingers whose lift was lost
      pts.set(e.pointerId, q); try { ov.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      if (pts.size === 2) { down = null; lastTap = null; startPinch(); return; }
      if (pts.size > 2) return;
      const touch = e.pointerType !== 'mouse';
      down = { x: q[0], y: q[1], lx: q[0], ly: q[1], moved: false, touch, pan: touch || e.button === 2 || e.shiftKey, G: null };
    });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch) {
        if (!pinch.ids.every(i => pts.has(i))) return;
        const [a, b] = pinch.ids.map(i => pts.get(i)), d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        zoomTo(pinch.dist * pinch.d / d); if (pinch.G) anchor(pinch.G, m[0], m[1]); else snap(); return;
      }
      if (!down) return;
      if (!down.moved && Math.hypot(sx - down.x, sy - down.y) > (down.touch ? 10 : 6)) { down.moved = true; cam.follow = false; if (down.pan) { snap(); down.G = groundUnder(down.x, down.y); } }
      if (down.moved) {
        if (down.pan) { if (down.G) anchor(down.G, sx, sy); else { panBy(sx - down.lx, sy - down.ly); snap(); } }
        else { cam.t.yaw -= (sx - down.lx) * 0.008; cam.t.pitch = clamp(cam.t.pitch + (sy - down.ly) * 0.005, 0.38, 1.45); }
      }
      down.lx = sx; down.ly = sy;
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (pinch) {
        if (pinch.ids.includes(e.pointerId)) {
          pinch = null; quiet = performance.now() + 350; lastTap = null;
          // one finger left: it carries on sliding from where it is (never a tap)
          if (pts.size === 1) { const q = [...pts.values()][0]; snap(); down = { x: q[0], y: q[1], lx: q[0], ly: q[1], moved: true, touch: true, pan: true, cancel: true, G: groundUnder(q[0], q[1]) }; } else down = null;
        }
        return;
      }
      if (pts.size) return;
      const d = down; down = null;
      if (!d || d.cancel || e.type === 'pointercancel') return;
      if (d.moved) { quiet = performance.now() + 250; lastTap = null; return; }
      const [sx, sy] = local(e), now2 = performance.now();
      if (now2 < quiet) return;
      // a double-tap on something that did nothing (empty floor, a look) zooms in two times there
      if (d.touch && lastTap && now2 - lastTap.t < 450 && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 34) { lastTap = null; quiet = now2 + 300; if (hooks.onDoubleTap) hooks.onDoubleTap(); zoomAt(sx, sy, 2); return; }
      const acted = hooks.onTap ? hooks.onTap(hit(sx, sy), e) : false;
      lastTap = d.touch && !acted ? { t: now2, x: sx, y: sy } : null;
    };
    ov.addEventListener('pointerup', up);
    ov.addEventListener('pointercancel', up);
    ov.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = local(e); zoomAt(sx, sy, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);

    return {
      is3D: true,
      reset() { aim = null; skipAll = false; state = null; me = null; hl = null; for (const o of [pawnPos, reveal, doorAnim, landed, bubbles, wobble]) for (const k in o) delete o[k]; for (const k in rooms3) { freeMesh(rooms3[k].solid); freeMesh(rooms3[k].glow); freeMesh(rooms3[k].floor); delete rooms3[k]; } particles.length = 0; cards.length = 0; looking = null; keyFly = null; marks = []; cam.follow = true; },
      setState, setHighlights(h) { hl = h || null; }, focus, focusRoom, busy: pawnsBusy, intent, then, skip, beat: () => aim && aim.stage, beatDone: () => { const pp = aim && pawnPos[aim.pid]; return !!(pp && pp.step && pp.step.dur != null && pp.st >= pp.step.dur); }, say, doorWalk, search, tryKey, setFloor, get floor() { return floor; }, burst, burstAtPawn, resize,
      zoom(f) { zoomTo(cam.t.dist / f); cam.follow = false; },
      rotate(d) { cam.t.yaw += d; },
      tiltNext() { tilt = (tilt + 1) % PITCH.length; cam.t.pitch = PITCH[tilt]; return tilt; },
      recenter() { cam.follow = true; cam.userZoomed = false; cam.t.dist = defaultDist(); cam.t.pitch = PITCH[tilt = 1]; if (state) focus(hooks.focusPid ? hooks.focusPid() : state.turn, true); },
      zoomAt, roomPx: () => pxPerUnit(cam.t.dist), screenTargets,
      get follow() { return cam.follow; },
      // where a room or an explorer is on screen (the guided tour's spotlight and the resource beats), or null off this floor
      roomScreen(id) { const r = state && state.rooms[id]; if (!r || r.f !== floor) return null; const p = project([r.x + 0.5, LV(r.f) + 0.05, r.y + 0.5]); return p ? { x: p[0], y: p[1] } : null; },
      pawnScreen(pid) { const pp = pawnPos[pid]; if (!pp || pp.f !== floor) return null; const [x, y, z] = W3(pp.x, pp.y, pp.f), p = project([x, y + 0.2, z]); return p ? { x: p[0], y: p[1] } : null; },
      hitAt: hit, project, _debug: { cam, targets: () => targets, pawnPos, vis, now: () => now, fps }
    };
  }
  root.MMRender3D = { Renderer, supported };
})(typeof window !== 'undefined' ? window : globalThis);
