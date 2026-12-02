/* Strata Strike: the battle in 3D (WebGL 1, no libraries).
 * A cut-away diorama of one patch of sea: the sea floor and its rock pillars at the bottom, a clear water column you
 * can see the submarines through, sandy islands with palms and the fleets' HQs on top, and two stacked frames
 * above for the Air and Orbit layers. Corner posts carry the four layer colours, so every height reads at a glance.
 * Units are small painted models: subs under the water, hovercraft on it, choppers in the air, satellites in orbit,
 * each on a team-coloured ring with a line down to the square it is over. The "stack" view spreads the four layers
 * apart like a 3D chess set. Drag to turn and tilt, pinch or wheel to zoom, two fingers or right-drag to pan.
 * Labels, badges, beams, missiles and explosions are drawn on a 2D layer on top.
 * Same API as render.js (SSRender), which stays as the 2D fallback and for the unit icons. */
(function (root) {
  'use strict';
  const SS = root.SS, TEAM = SS.TEAMS, TAU = Math.PI * 2, H = SS.H;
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
    inv(m) { // general 4x4 inverse (for picking)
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
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return hash2(xi, zi) * (1 - u) * (1 - v) + hash2(xi + 1, zi) * u * (1 - v) + hash2(xi, zi + 1) * (1 - u) * v + hash2(xi + 1, zi + 1) * u * v; }
  // a geometry builder: flat-shaded triangles, 9 floats a vertex (position, normal, colour)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop(n) { for (let i = 0; i < (n || 1); i++) stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))); d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], C[0], C[1], C[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.08); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.8)); },
      // a slab whose top is inset on chosen sides: x0,x1,z0,z1 bottom; i = [l, r, back, front] top insets
      slab(x0, x1, z0, z1, y0, y1, ins, col, ct) { const B = [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], T = [[x0 + ins[0], y1, z1 - ins[3]], [x1 - ins[1], y1, z1 - ins[3]], [x1 - ins[1], y1, z0 + ins[2]], [x0 + ins[0], y1, z0 + ins[2]]]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(B[k], B[k1], T[k1], T[k], col); } b.quad(T[0], T[1], T[2], T[3], ct || shade(col, 1.08)); },
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2), P(tw / 2, h, td / 2), P(tw / 2, h, -td / 2), P(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.08)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings) { seg = seg || 6; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } }
    };
    return b;
  }

  // ---------- heights ----------
  const LY0 = [-0.95, 0.12, 1.65, 3.05];  // where each layer's units fly: Deep, Surface, Air, Orbit
  const SEP = [-1.9, 0, 2.3, 4.6];        // extra height per layer in the spread-out ("stack") view
  const FLOOR = -1.6, LAND = 0.26, BEACH = 0.1;
  const LNAME = ['Deep', 'Surface', 'Air', 'Orbit'];
  const LCOL = ['#3aa0c8', '#2fc3b4', '#8fc7f0', '#a58cff'];

  // ---------- models (facing +z, centred on the unit's flying height) ----------
  const C = { hull: hex('#5b6b7e'), hull2: hex('#3b4757'), steel: hex('#8b96a3'), glass: hex('#bfe9ff'), dark: hex('#1a1f27'), white: hex('#e9eef3'), gold: hex('#d9a93a'), panel: hex('#2b56c9'), panel2: hex('#3d73e8'), rubber: hex('#23262c') };
  function subModel(col) {
    const b = Builder(), tc = hex(col);
    b.push(M.S(0.17, 0.15, 0.46)); b.ball(0, 0, 0, 1, C.hull, 12, 6); b.pop();
    b.box(0, 0.035, 0, 0.345, 0.07, 0.66, tc);                                   // team band
    b.frus(0, 0.1, 0.06, 0.1, 0.16, 0.22, 0.07, 0.16, C.hull2, tc);               // sail, team cap
    b.box(0, 0.19, 0.06, 0.12, 0.012, 0.03, C.hull2);                             // sail planes
    b.box(0.015, 0.31, 0.11, 0.015, 0.1, 0.015, C.dark);                          // periscope
    b.box(0, 0, -0.43, 0.32, 0.02, 0.09, C.hull2); b.box(0, 0, -0.43, 0.02, 0.26, 0.09, C.hull2); // tail cross
    b.push(M.T(0, 0, -0.5)).push(M.Rx(Math.PI / 2)); b.cyl(0, 0, 0, 0.06, 0.03, 6, C.gold, 0.06); b.pop(2);
    return b.data;
  }
  function hoverModel(col) {
    const b = Builder(), tc = hex(col);
    b.push(M.S(1, 1, 1.4)); b.cyl(0, -0.08, 0, 0.27, 0.08, 16, C.rubber, 0.29, C.rubber); b.cyl(0, 0, 0, 0.25, 0.06, 16, tc, 0.22); b.pop();
    b.frus(0, 0.06, 0.1, 0.17, 0.09, 0.2, 0.13, 0.13, C.white, tc); b.push(M.T(0, 0.1, 0.2)).push(M.Rx(-0.5)); b.box(0, 0, 0, 0.15, 0.05, 0.01, C.glass); b.pop(2);
    b.box(0, 0.075, -0.12, 0.3, 0.025, 0.1, shade(tc, 0.75));
    for (const s of [-1, 1]) { b.push(M.T(s * 0.11, 0.17, -0.27)).push(M.Rx(Math.PI / 2)); b.cyl(0, -0.03, 0, 0.1, 0.06, 12, C.hull2, null, false); b.cyl(0, -0.01, 0, 0.025, 0.02, 6, C.steel); b.pop(2); b.box(s * 0.11, 0.17, -0.33, 0.012, 0.18, 0.05, tc); }
    return b.data;
  }
  function heliModel(col) {
    const b = Builder(), tc = hex(col), dk = shade(tc, 0.6);
    b.push(M.S(0.15, 0.14, 0.27)); b.ball(0, 0, 0.02, 1, tc, 12, 6); b.pop();
    b.push(M.S(0.12, 0.1, 0.13)); b.ball(0, 0.25, 1.05, 1, C.glass, 10, 5); b.pop();
    b.frus(0, -0.02, -0.4, 0.04, 0.06, 0.04, 0.07, 0.09, dk);
    b.push(M.T(0, 0.02, -0.27)).push(M.Rx(-Math.PI / 2)); b.cyl(0, 0, 0, 0.05, 0.36, 6, tc, 0.025); b.pop(2);
    b.box(0, 0.08, -0.6, 0.02, 0.16, 0.08, dk); b.box(0, 0.03, -0.55, 0.18, 0.015, 0.05, dk);
    b.box(0.02, 0.1, -0.62, 0.01, 0.18, 0.02, C.dark);                              // tail rotor
    for (const s of [-1, 1]) { b.box(s * 0.11, -0.18, 0.02, 0.025, 0.02, 0.4, C.dark); b.box(s * 0.08, -0.13, 0.08, 0.015, 0.09, 0.015, C.dark); b.box(s * 0.08, -0.13, -0.06, 0.015, 0.09, 0.015, C.dark); }
    b.cyl(0, 0.12, 0, 0.03, 0.06, 6, C.dark);
    return b.data;
  }
  function rotorModel() { const b = Builder(); b.box(0, 0, 0, 0.9, 0.012, 0.05, C.dark); b.box(0, 0, 0, 0.05, 0.012, 0.9, C.dark); b.cyl(0, -0.01, 0, 0.04, 0.03, 6, C.steel); return b.data; }
  function satModel(col) {
    const b = Builder(), tc = hex(col);
    b.box(0, 0, 0, 0.2, 0.2, 0.2, C.gold, shade(C.gold, 1.15)); b.box(0, 0, 0, 0.215, 0.06, 0.215, tc);
    for (const s of [-1, 1]) {
      b.box(s * 0.16, 0, 0, 0.12, 0.02, 0.02, C.steel);
      for (let k = 0; k < 4; k++) b.box(s * (0.24 + k * 0.1), 0, 0, 0.095, 0.015, 0.26, k % 2 ? C.panel2 : C.panel, shade(k % 2 ? C.panel2 : C.panel, 1.2));
    }
    b.cyl(0, 0.1, 0, 0.012, 0.06, 5, C.steel); b.cyl(0, 0.15, 0, 0.02, 0.06, 10, C.white, 0.11, false); b.box(0, 0.22, 0, 0.008, 0.06, 0.008, C.steel);
    b.cyl(0, -0.16, 0, 0.04, 0.06, 6, C.steel, 0.02);
    return b.data;
  }
  function hqModel(col) {
    const b = Builder(), tc = hex(col), con = hex('#9aa4b0'), con2 = hex('#6c7682');
    b.cyl(0, 0, 0, 0.36, 0.12, 6, con2, 0.33, con);
    b.cyl(0, 0.12, 0, 0.3, 0.05, 6, tc, 0.3, tc);
    b.push(M.S(1, 0.75, 1)); b.ball(0, 0.22, 0, 0.24, hex('#dfe5ec'), 12, 6); b.pop();
    b.box(0.2, 0.25, 0.12, 0.08, 0.12, 0.08, con); b.cyl(0.2, 0.31, 0.12, 0.012, 0.12, 5, C.steel);
    b.cyl(-0.22, 0.12, -0.14, 0.012, 0.62, 5, hex('#e8eef5'));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.5; b.box(Math.cos(a) * 0.33, 0.04, Math.sin(a) * 0.33, 0.04, 0.04, 0.04, hex('#ffe9a8')); }
    return b.data;
  }
  function dishModel() { const b = Builder(); b.push(M.Rx(-0.9)); b.cyl(0, 0, 0, 0.02, 0.06, 10, hex('#e8eef5'), 0.14, false); b.box(0, 0.07, 0, 0.008, 0.08, 0.008, C.steel); b.pop(); return b.data; }
  function flagModel(col) { const b = Builder(), c = hex(col), n = 6; for (let i = 0; i < n; i++) { const x0 = i / n * 0.26, x1 = (i + 1) / n * 0.26; b.quad([x0, 0, 0], [x1, 0, 0], [x1, 0.15, 0], [x0, 0.15, 0], shade(c, 1 - i * 0.03)); } return b.data; }
  function rubbleModel() { const b = Builder(); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.08 + (k % 3) * 0.09; b.push(M.T(Math.cos(a) * r, 0.03, Math.sin(a) * r)).push(M.Ry(a)).push(M.Rz(0.3 * (k % 2 ? 1 : -1))); b.box(0, 0, 0, 0.1 + (k % 2) * 0.06, 0.06, 0.08, k % 2 ? hex('#4b4f55') : hex('#2c2f34')); b.pop(3); } return b.data; }
  function ringModel(r0, r1, dash, n) { const b = Builder(); n = n || 40; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
  function discModel() { const b = Builder(), n = 24; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1]); } return b.data; }
  function tileModel(r) { const b = Builder(), s = 0.5 - r, n = 6, c = []; // a rounded square, flat
    for (let q = 0; q < 4; q++) { const cx = q === 0 || q === 3 ? s : -s, cz = q < 2 ? s : -s, a0 = q * Math.PI / 2; for (let k = 0; k <= n; k++) { const a = a0 + k / n * Math.PI / 2; c.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } }
    for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; b.tri([0, 0, 0], [q[0], 0, q[1]], [p[0], 0, p[1]], [1, 1, 1]); } return b.data; }
  function frameTileModel(r, w) { const b = Builder(), n = 6, ring = (s0, rr) => { const c = []; for (let q = 0; q < 4; q++) { const cx = q === 0 || q === 3 ? s0 : -s0, cz = q < 2 ? s0 : -s0, a0 = q * Math.PI / 2; for (let k = 0; k <= n; k++) { const a = a0 + k / n * Math.PI / 2; c.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]); } } return c; };
    const o = ring(0.5 - r, r), i2 = ring(0.5 - r, r - w); for (let i = 0; i < o.length; i++) { const j = (i + 1) % o.length; b.quad([o[i][0], 0, o[i][1]], [o[j][0], 0, o[j][1]], [i2[j][0], 0, i2[j][1]], [i2[i][0], 0, i2[i][1]], [1, 1, 1]); } return b.data; }
  function cubeModel() { const b = Builder(); b.box(0, 0.5, 0, 1, 1, 1, [1, 1, 1], [1, 1, 1]); return b.data; }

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
    vec3 lit(vec3 c, vec3 n){ float d = max(dot(n, uLight), 0.0); float hemi = 0.5 + 0.5 * n.y;
      vec3 amb = mix(vec3(0.20, 0.24, 0.32), vec3(0.50, 0.58, 0.70), hemi);
      return c * (amb + vec3(1.0, 0.94, 0.82) * 0.85 * d); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.5);
      float under = 1.0 - smoothstep(-0.15, 0.0, w.y); col = mix(col, col * vec3(0.55, 0.85, 1.0), under * 0.35);
      return col; }`;
  const VS_O = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM; uniform float uTime; uniform float uFlag;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 p = aP; if (uFlag > 0.0) { float x = p.x; p.z += (sin(x * 26.0 - uTime * 7.0 + uFlag * 1.7) * 0.6 + sin(x * 47.0 - uTime * 10.0 + uFlag) * 0.25) * x * 0.3; }
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint; uniform float uUnlit;
    void main(){ if (uUnlit > 0.0) { gl_FragColor = vec4(vC * uTint.rgb, uTint.a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 col = lit(vC, n);
      vec3 v = normalize(uEye - vW); float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.75, 0.85, 1.0) * rim * 0.14;
      vec3 hv = normalize(uLight + v); col += vec3(1.0) * pow(max(dot(n, hv), 0.0), 40.0) * 0.12;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), uTint.a); }`;
  // the sea surface: aC.x = how near the shore (foam), aC.y = 1 for open sea
  const VS_W = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM; uniform float uTime;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 p = aP; p.y += (sin(p.x * 2.1 + uTime * 1.4) * 0.5 + cos(p.z * 2.7 + uTime * 1.1) * 0.5) * 0.025;
      vec4 w = uM * vec4(p, 1.0); vW = w.xyz; vN = aN; vC = aC; gl_Position = uVP * w; }`;
  const FS_W = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint;
    void main(){ float t = uTime; vec2 p = vW.xz;
      float nx = (vnoise(p * 2.2 + vec2(t * 0.3, t * 0.1)) - vnoise(p * 2.7 + vec2(-t * 0.2, t * 0.25) + 7.0)) * 0.22;
      float nz = (vnoise(p * 2.5 + vec2(-t * 0.2, t * 0.14) + 3.0) - vnoise(p * 2.1 + vec2(t * 0.17, -t * 0.22) + 11.0)) * 0.22;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 c = mix(vec3(0.09, 0.46, 0.58), vec3(0.03, 0.22, 0.40), smoothstep(0.0, 0.6, vC.y));
      vec3 col = c * (0.55 + 0.5 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.96, 0.85) * pow(max(dot(n, hv), 0.0), 120.0) * 0.7;
      float fr = pow(1.0 - max(dot(normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.4)), v), 0.0), 4.0); col = mix(col, vec3(0.70, 0.86, 0.95), fr * 0.45);
      float foam = smoothstep(0.55, 1.0, vC.x + (vnoise(p * 9.0 + t * 0.6) - 0.5) * 0.5) ; col = mix(col, vec3(0.95, 0.98, 1.0), foam * 0.8);
      float caust = smoothstep(0.75, 0.95, vnoise(p * 4.0 + vec2(t * 0.4, -t * 0.3))) * 0.12; col += caust;
      float a = mix(uTint.a, 0.95, foam * 0.8) + fr * 0.2;
      gl_FragColor = vec4(grade(col, vW), clamp(a, 0.0, 1.0)); }`;

  function supported() {
    try { const c = document.createElement('canvas'); return !!(root.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; }
  }

  function Renderer(canvas, hooks) {
    const stage = canvas.parentElement;
    const pace = root.SSRender.Pacer(hooks); // watchable moves: see render.js
    // stars behind, labels and effects in front
    const bg = document.createElement('canvas'); bg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    stage.insertBefore(bg, canvas);
    const ov = document.createElement('canvas'); ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = 'radial-gradient(ellipse 110% 80% at 50% 18%, #26306e 0%, #121a45 40%, #070b22 80%)';
    const ctx = ov.getContext('2d'), bctx = bg.getContext('2d');
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('link', gl.getProgramInfoLog(p));
      const A = { p: gl.getAttribLocation(p, 'aP'), n: gl.getAttribLocation(p, 'aN'), c: gl.getAttribLocation(p, 'aC') }, U = {};
      for (const k of ['uVP', 'uM', 'uTime', 'uFlag', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uFogN', 'uFogF']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS_O, FS_O), PW = program(VS_W, FS_W);
    let cur = null;
    const use = P => { if (cur === P) return; for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i); gl.useProgram(P.p); for (const k of ['p', 'n', 'c']) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); cur = P; frameUniforms(P); };
    const mesh = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return { buf: b, n: data.length / 9 }; };
    const free = m => { if (m && m.buf) gl.deleteBuffer(m.buf); };
    function draw(m, model, tint, opt, P) {
      if (!m || !m.n) return; opt = opt || {}; P = P || PO; use(P); const U = P.U, A = P.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 36, 0); if (A.n >= 0) gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, model || M.id()); gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); if (U.uUnlit) gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); if (U.uFlag) gl.uniform1f(U.uFlag, opt.flag || 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    const LIGHT = norm([-0.45, 0.85, 0.35]), SH_L = norm([-0.18, 1, 0.12]);
    const RM = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const SPEED = RM ? 0.45 : 1;
    const STEP = { sub: 0.26, hover: 0.21, heli: 0.18, sat: 0.16 };

    let vw = 1, vh = 1, dpr = 1, st = null, me = null, sel = null, filter = -1, view = 'flat', sepK = 0, sepT = 0;
    let W = 7, board = null, mapKey = '';
    let t = 0, shake = 0;
    const pos = {}, ghosts = [], fxq = [], parts = [], rings = [];
    const cam = { yaw: 0, pitch: 0.9, dist: 16, tx: 0, tz: 0, ty: { yaw: 0, pitch: 0.9, dist: 16, tx: 0, tz: 0 }, maxD: 40, minD: 4, touched: false };
    let VP = M.id(), IVP = M.id(), eye = [0, 10, 10]; const fovy = 0.44;
    const Ly = L => LY0[L] + sepK * SEP[L];
    const cx2x = cx => cx - (W - 1) / 2, cy2z = cy => cy - (H - 1) / 2;
    const isLand = (x, y) => !!(st && x >= 0 && y >= 0 && x < W && y < H && st.map[y][x] === 'l');
    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, [0.07, 0.1, 0.25]); gl.uniform1f(U.uFogN, cam.dist * 0.9); gl.uniform1f(U.uFogF, cam.dist * 2.4);
    }

    // ---------- the board for this map ----------
    function buildBoard(map) {
      const D = Builder(), S2 = Builder(), Wt = [], rnd = (() => { let s = 99991; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
      const X0 = -W / 2, X1 = W / 2, Z0 = -H / 2, Z1 = H / 2;
      const land = (x, y) => x >= 0 && y >= 0 && x < W && y < H && map[y][x] === 'l';
      // sea floor: a gently rolling bed, sand in the shallows near islands, darker in the deep
      const R = 3, fh = (i, j) => { const x = X0 + i / R, z = Z0 + j / R; return FLOOR + 0.12 * noise(x * 1.3 + 4, z * 1.3) + 0.06 * noise(x * 3.1, z * 3.1 + 2); };
      const nearLand = (x, z) => { const cx = Math.floor(x - X0), cy = Math.floor(z - Z0); let m = 9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (land(cx + dx, cy + dy)) m = Math.min(m, Math.hypot(clamp(x, X0 + cx + dx, X0 + cx + dx + 1) - x, clamp(z, Z0 + cy + dy, Z0 + cy + dy + 1) - z)); return m; };
      const floorCol = (x, z) => { const nl = nearLand(x, z); let c = mix(hex('#b9ab80'), hex('#1f4a5e'), clamp(nl / 1.2, 0, 1)); c = mix(c, hex('#163646'), noise(x * 2, z * 2) * 0.45); return shade(c, 0.9 + noise(x * 6, z * 6) * 0.15); };
      for (let j = 0; j < H * R; j++) for (let i = 0; i < W * R; i++) {
        const x0 = X0 + i / R, x1 = X0 + (i + 1) / R, z0 = Z0 + j / R, z1 = Z0 + (j + 1) / R;
        const a = [x0, fh(i, j + 1), z1], b = [x1, fh(i + 1, j + 1), z1], c = [x1, fh(i + 1, j), z0], d = [x0, fh(i, j), z0];
        D.quad(a, b, c, d, floorCol((x0 + x1) / 2, (z0 + z1) / 2));
      }
      // seaweed and shells
      for (let n = 0; n < W * H * 0.9; n++) { const x = X0 + 0.2 + rnd() * (W - 0.4), z = Z0 + 0.2 + rnd() * (H - 0.4); if (land(Math.floor(x - X0), Math.floor(z - Z0))) continue; const hgt = 0.1 + rnd() * 0.22; if (rnd() < 0.65) { D.push(M.T(x, FLOOR + 0.05, z)).push(M.Ry(rnd() * TAU)); D.cyl(0, 0, 0, 0.03, hgt, 3, rnd() < 0.5 ? hex('#2f7a4a') : hex('#3c8f55'), 0); D.cyl(0.03, 0, 0.02, 0.02, hgt * 0.7, 3, hex('#4aa05a'), 0); D.pop(2); } else D.ball(x, FLOOR + 0.07, z, 0.05 + rnd() * 0.05, rnd() < 0.5 ? hex('#7d8790') : hex('#e58f7a'), 5, 3); }
      // islands: rock pillars from the sea floor, sand beaches, grass tops, palms
      const ROCK = [hex('#4a5560'), hex('#56606a'), hex('#3f4952')];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (land(x, y)) {
        const xa = X0 + x, za = Z0 + y, cx = xa + 0.5, cz = za + 0.5;
        const ins = s => (s ? 0 : 1), nl = ins(land(x - 1, y)), nr = ins(land(x + 1, y)), nb = ins(land(x, y - 1)), nf = ins(land(x, y + 1));
        D.slab(xa + nl * 0.16, xa + 1 - nr * 0.16, za + nb * 0.16, za + 1 - nf * 0.16, FLOOR + 0.02, -0.25, [-nl * 0.1, -nr * 0.1, -nb * 0.1, -nf * 0.1], ROCK[(x + y) % 3]);
        for (let k = 0; k < 3; k++) D.ball(cx + (rnd() - 0.5) * 0.8, FLOOR + 0.15 + rnd() * 0.5, cz + (rnd() - 0.5) * 0.8, 0.12 + rnd() * 0.1, ROCK[k], 5, 3);
        S2.slab(xa + nl * 0.03, xa + 1 - nr * 0.03, za + nb * 0.03, za + 1 - nf * 0.03, -0.3, BEACH, [nl * 0.1, nr * 0.1, nb * 0.1, nf * 0.1], hex('#d8c48e'), hex('#ead9a6'));
        S2.slab(xa + nl * 0.13, xa + 1 - nr * 0.13, za + nb * 0.13, za + 1 - nf * 0.13, BEACH - 0.01, LAND, [nl * 0.06, nr * 0.06, nb * 0.06, nf * 0.06], hex('#4d8f3e'), mix(hex('#5fae4a'), hex('#4b9a44'), noise(x * 3, y * 3)));
        if (SS.players == null) { /* no-op: HQ cells are decorated after */ }
        const isHQ = st && st.players.some(p => p.hq.x === x && p.hq.y === y);
        const n = isHQ ? 1 : 2 + (rnd() < 0.4 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const px = isHQ ? xa + (k ? 0.82 : 0.16) : xa + 0.22 + rnd() * 0.56, pz = isHQ ? za + 0.82 : za + 0.22 + rnd() * 0.56, h = 0.3 + rnd() * 0.18, lean = (rnd() - 0.5) * 0.5, rot = rnd() * TAU;
          S2.push(M.T(px, LAND, pz)).push(M.Ry(rot)).push(M.Rz(lean));
          S2.cyl(0, 0, 0, 0.025, h * 0.5, 5, hex('#8a6a3e'), 0.022); S2.cyl(0, h * 0.5, 0, 0.022, h * 0.5, 5, hex('#7a5a30'), 0.018);
          for (let f = 0; f < 6; f++) { const a = f / 6 * TAU; S2.push(M.T(0, h, 0)).push(M.Ry(a)); S2.tri([0, 0.01, 0], [0.24, -0.08, 0.07], [0.24, -0.08, -0.07], f % 2 ? hex('#2f8a3a') : hex('#3fa046')); S2.tri([0, 0.01, 0], [0.24, -0.08, -0.07], [0.24, -0.08, 0.07], hex('#2a7a34')); S2.pop(2); }
          S2.ball(0, h - 0.02, 0, 0.035, hex('#6b4a24'), 5, 3);
          S2.pop(3);
        }
        if (!isHQ && rnd() < 0.6) S2.ball(xa + 0.3 + rnd() * 0.4, LAND + 0.02, za + 0.3 + rnd() * 0.4, 0.06, hex('#8f8a7d'), 5, 3);
      }
      // the water column's glass sides and the plinth
      const PL = Builder();
      const plinth = hex('#1d2740'), trim = hex('#3a4a72');
      PL.box(0, FLOOR - 0.22, 0, W + 0.5, 0.44, H + 0.5, plinth, shade(plinth, 1.2));
      PL.box(0, FLOOR - 0.005, 0, W + 0.34, 0.03, H + 0.34, trim);
      // depth gauge: the four layer colours down each corner post
      const POST = []; const corners = [[X0 - 0.12, Z0 - 0.12], [X1 + 0.12, Z0 - 0.12], [X1 + 0.12, Z1 + 0.12], [X0 - 0.12, Z1 + 0.12]];
      for (const [x, z] of corners) { PL.box(x, FLOOR + 0.04, z, 0.2, 0.08, 0.2, trim); }
      // water surface: a grid; colour carries foam (near land) and open-sea depth
      const WR = 4; const WV = [];
      const shore = (x, z) => { const cx = Math.floor(x - X0), cy = Math.floor(z - Z0); let m = 9; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (land(cx + dx, cy + dy)) m = Math.min(m, Math.hypot(clamp(x, X0 + cx + dx, X0 + cx + dx + 1) - x, clamp(z, Z0 + cy + dy, Z0 + cy + dy + 1) - z)); return m; };
      const wv = (x, z) => { const s = shore(x, z); return [x, 0, z, 0, 1, 0, clamp(1 - s / 0.28, 0, 1), clamp(s / 2, 0, 1), 0]; };
      for (let j = 0; j < H * WR; j++) for (let i = 0; i < W * WR; i++) {
        const x0 = X0 + i / WR, x1 = X0 + (i + 1) / WR, z0 = Z0 + j / WR, z1 = Z0 + (j + 1) / WR;
        if (land(Math.floor(x0 - X0 + 1e-6), Math.floor(z0 - Z0 + 1e-6)) && land(Math.floor(x1 - X0 - 1e-6), Math.floor(z1 - Z0 - 1e-6)) && i % WR > 0 && j % WR > 0 && i % WR < WR - 1 && j % WR < WR - 1) continue;
        for (const p of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) WV.push(...wv(p[0], p[1]));
      }
      // glass sides of the water column (blended), deeper = darker
      const GL2 = Builder(), top = hex('#3fa7c4'), bot = hex('#0c2f52');
      const side = (a, b) => GL2.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], FLOOR, b[1]], [a[0], FLOOR, a[1]], top, bot);
      side([X0, Z1], [X1, Z1]); side([X1, Z1], [X1, Z0]); side([X1, Z0], [X0, Z0]); side([X0, Z0], [X0, Z1]);
      // the waterline strip on the glass
      const WL = Builder(); for (const [a, b] of [[[X0, Z1], [X1, Z1]], [[X1, Z1], [X1, Z0]], [[X1, Z0], [X0, Z0]], [[X0, Z0], [X0, Z1]]]) WL.quad([a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [b[0], -0.04, b[1]], [a[0], -0.04, a[1]], [0.85, 0.97, 1]);
      // the layer frames: a thin rim around the board at each height, and the corner posts
      const frame = (y, w) => { const F = Builder(), e = 0.06 + (w || 0); for (const [x0, z0, x1, z1] of [[X0 - e, Z1, X1 + e, Z1 + e], [X0 - e, Z0 - e, X1 + e, Z0], [X0 - e, Z0, X0, Z1], [X1, Z0, X1 + e, Z1]]) F.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.035, z1 - z0, [1, 1, 1], [1, 1, 1]); return F.data; };
      const brk = Builder(), e2 = 0.06, ln = 1.3; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = sx < 0 ? X0 - e2 / 2 : X1 + e2 / 2, z = sz < 0 ? Z0 - e2 / 2 : Z1 + e2 / 2; brk.box(x - sx * ln / 2, 0, z, ln, 0.035, e2, [1, 1, 1], [1, 1, 1]); brk.box(x, 0, z - sz * ln / 2, e2, 0.035, ln, [1, 1, 1], [1, 1, 1]); }
      const posts = Builder(); for (const [x, z] of corners) posts.cyl(x, 0, z, 0.035, 1, 6, [1, 1, 1], null, [1, 1, 1]);
      // grid lines for the air and orbit tables (shown when that layer is in use)
      const grid = Builder(); for (let i = 0; i <= W; i++) grid.box(X0 + i, 0, 0, 0.018, 0.004, H, [1, 1, 1], [1, 1, 1]); for (let j = 0; j <= H; j++) grid.box(0, 0, Z0 + j, W, 0.004, 0.018, [1, 1, 1], [1, 1, 1]);
      const plane = Builder(); plane.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], [1, 1, 1]);
      const wb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, wb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(WV), gl.STATIC_DRAW);
      return { floor: mesh(D.data), surf: mesh(S2.data), plinth: mesh(PL.data), water: { buf: wb, n: WV.length / 9 }, glass: mesh(GL2.data), wline: mesh(WL.data), frame: mesh(frame(0)), brackets: mesh(brk.data), posts: mesh(posts.data), corners, grid: mesh(grid.data), plane: mesh(plane.data), X0, X1, Z0, Z1, POST };
    }
    function freeBoard(b) { if (!b) return; for (const k of ['floor', 'surf', 'plinth', 'water', 'glass', 'wline', 'frame', 'brackets', 'posts', 'grid', 'plane']) free(b[k]); }

    // ---------- camera ----------
    const insetL = () => (hooks.insetLeft ? hooks.insetLeft() : 0);
    function viewMat(yaw, pitch, dist, tx, tz) { const c = [tx, 0.6 + sepK * 0.8, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look(e, c, [0, 1, 0])) }; }
    const phone = () => vw / vh < 0.8;
    const defaultPitch = () => phone() ? 0.95 : 0.76;
    // frame the whole board, every layer included, leaving room for the gauge on the left and the buttons on the right
    function fit(instant, resetAngles) {
      if (resetAngles) { cam.ty.yaw = 0; cam.ty.pitch = defaultPitch() - sepK * 0.3; }
      const yaw = cam.ty.yaw, pitch = cam.ty.pitch, pts = [];
      for (const y of [FLOOR - 0.3 + sepK * SEP[0], Ly(3) + 0.3]) for (const [x, z] of [[-W / 2 - 0.2, -H / 2 - 0.2], [W / 2 + 0.2, -H / 2 - 0.2], [W / 2 + 0.2, H / 2 + 0.2], [-W / 2 - 0.2, H / 2 + 0.2]]) pts.push([x, y, z]);
      const narrow = vw < 600, il = insetL() / vw * 2 + 0.02, ir = narrow ? 0.02 : 62 / vw * 2, myT = narrow ? 54 / vh * 2 : 0.05, myB = 0.05;
      let tx = 0, tz = 0, dist = 16, ox = 0;
      for (let it = 0; it < 6; it++) {
        let lo = 2, hi = 120; for (let k = 0; k < 30; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (sx < -1 + il || sx > 1 - ir || sy > 1 - myT || sy < -1 + myB) { ok = false; break; } } if (ok) hi = d; else lo = d; }
        dist = hi; const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = M.ap4(V, p), sx = v[0] / v[3], sy = v[1] / v[3]; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const tf = dist * Math.tan(fovy / 2) * 0.9, offY = ((y0 + y1) / 2 - (myB - myT) / 2) * tf / Math.max(0.3, Math.sin(pitch)), offX = ((x0 + x1) / 2 - (il - ir) / 2) * tf * (vw / vh);
        tx += Math.cos(yaw) * offX - Math.sin(yaw) * offY; tz += -Math.sin(yaw) * offX - Math.cos(yaw) * offY; ox = offX;
      }
      cam.ty.dist = dist; cam.ty.tx = tx; cam.ty.tz = tz; cam.maxD = dist * 1.6; cam.minD = Math.max(3, dist * 0.3); cam.home = { tx, tz };
      if (instant) Object.assign(cam, { dist, tx, tz, yaw: cam.ty.yaw, pitch: cam.ty.pitch });
      return ox;
    }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 7), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e;
      const s = shake * 0.01; VP = s ? M.mul(M.persp(fovy, vw / vh, 0.3, 300), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2]], v.c, [0, 1, 0])) : v.VP;
      IVP = M.inv(v.VP);
    }
    function project(p) { const v = M.ap4(VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    function ray(sx, sy) { const nx = sx / vw * 2 - 1, ny = 1 - sy / vh * 2; const a = M.ap4(IVP, [nx, ny, -1]), b = M.ap4(IVP, [nx, ny, 1]); const A = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], B = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; return { o: A, d: norm(sub(B, A)) }; }
    function onPlane(r, y) { if (Math.abs(r.d[1]) < 1e-5) return null; const k = (y - r.o[1]) / r.d[1]; if (k < 0) return null; return [r.o[0] + r.d[0] * k, y, r.o[2] + r.d[2] * k, k]; }
    const cellOf = p => p ? { x: Math.floor(p[0] + W / 2), y: Math.floor(p[2] + H / 2) } : null;
    const inside = c => c && c.x >= 0 && c.y >= 0 && c.x < W && c.y < H;

    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov, bg]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
      gl.viewport(0, 0, canvas.width, canvas.height); vignette = null; paintStars();
      if (!cam.touched) fit(true, !cam.fitted); cam.fitted = true;
    }
    function paintStars() {
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0); bctx.clearRect(0, 0, vw, vh); let s = 7;
      const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 220; i++) { const x = r() * vw, y = r() * vh, a = 0.15 + r() * 0.6, z = r() * 1.4 + 0.3; bctx.fillStyle = `rgba(225,235,255,${a * (1 - y / vh * 0.6)})`; bctx.beginPath(); bctx.arc(x, y, z, 0, TAU); bctx.fill(); }
      const g = bctx.createRadialGradient(vw * 0.78, vh * 0.12, 0, vw * 0.78, vh * 0.12, vw * 0.5); g.addColorStop(0, 'rgba(165,140,255,.16)'); g.addColorStop(1, 'rgba(165,140,255,0)'); bctx.fillStyle = g; bctx.fillRect(0, 0, vw, vh);
    }

    // ---------- state ----------
    const posOf = u => ({ x: u.x, y: u.y });
    function setState(s, myPid, selected, layerFilter) {
      const prev = st; st = s; me = myPid; sel = selected; filter = layerFilter;
      if (!s) return;
      if (s.w !== W || !board || mapKey !== JSON.stringify(s.map) + (prev && prev.gid === s.gid ? '' : s.gid)) {
        W = s.w; freeBoard(board); board = buildBoard(s.map); mapKey = JSON.stringify(s.map) + s.gid; if (!cam.touched) fit(true, true);
      }
      if (prev && prev.gid !== s.gid) { for (const k in pos) delete pos[k]; ghosts.length = 0; fxq.length = 0; }
      for (const u of s.units) {
        if (!u.alive) continue;
        const p = posOf(u), c = pos[u.id];
        if (!c) pos[u.id] = { x: p.x, y: p.y, tx: p.x, ty: p.y, segs: [], born: prev && prev.gid === s.gid ? t : -9, face: u.owner % 2 ? Math.PI : 0 };
        else { c.tx = p.x; c.ty = p.y; }
      }
      if (prev && prev.gid === s.gid) for (const u of s.units) {
        const pu = prev.units[u.id];
        if (pu && pu.alive && !u.alive) { const p = pos[u.id]; ghosts.push({ u: Object.assign({}, pu), x: p ? p.x : pu.x, y: p ? p.y : pu.y, face: p ? p.face : 0, dieAt: t + 3, made: t }); delete pos[u.id]; }
      }
    }
    function endOf(uid) { const p = pos[uid]; if (!p) return null; if (p.segs.length) { const sg = p.segs[p.segs.length - 1]; return { pt: sg.pts[sg.pts.length - 1], t: sg.t0 + sg.dur }; } return { pt: { x: p.tx, y: p.ty }, t }; }
    // world position of a unit of layer L standing at (cell) x,y
    const wp = (x, y, L) => [cx2x(x), L === 1 ? (isLand(Math.round(x), Math.round(y)) ? LAND + 0.08 : Ly(1)) : Ly(L), cy2z(y)];

    // animate one game event; delay = seconds from now. Returns seconds until it has fully played.
    function play(f, delay) {
      if (!st) return 0;
      const start = t + (delay || 0) + pace.plan(f, st, t + (delay || 0));
      let arrive = start;
      const a = st.units[f.u];
      const type = f.type || (a && a.type) || 'heli';
      if (f.kind === 'move' && pos[f.u] && f.path) {
        const pts = []; let px = null, py = null;
        for (const [cx, cy] of f.path) {
          let x = cx, y = cy;
          if (px != null && type === 'sat') { while (x - px > 1.5) x -= W; while (px - x > 1.5) x += W; while (y - py > 1.5) y -= H; while (py - y > 1.5) y += H; }
          pts.push({ x, y }); px = x; py = y;
        }
        const p = pos[f.u];
        const last = p.segs.length ? p.segs[p.segs.length - 1] : null;
        const t0 = Math.max(start, last ? last.t0 + last.dur : start);
        const dur = (0.15 + STEP[type] * (pts.length - 1)) * SPEED;
        p.segs.push({ t0, dur, pts, end: { x: f.to.x, y: f.to.y } });
        arrive = t0 + dur;
        if (hooks.onSound) hooks.onSound('move', t0 - t);
      } else if (f.kind === 'fire' && a) { const e = endOf(a.id); arrive = Math.max(start, e ? e.t : start); }
      else if (f.kind === 'reinforce' && pos[f.u]) { pos[f.u].born = start; pace.done(start + 0.9 * SPEED); return 0.9 * SPEED + (delay || 0); }
      let tEnd = arrive;
      (f.hits || []).forEach((h, i) => {
        const fireAt = arrive + i * 0.32 * SPEED;
        const fromCell = f.kind === 'move' && f.to ? f.to : f.at || null;
        const dur = (h.kind === 'ram' ? 0.12 : type === 'sub' ? 0.8 : type === 'hover' ? 0.7 : 0.5) * SPEED;
        fxq.push({ kind: h.kind === 'ram' ? 'ram' : type, from: fromCell, fromL: SS.LAYER[type], to: { x: h.x, y: h.y }, toL: h.kind === 'hq' ? -1 : SS.LAYER[h.type], start: fireAt, dur, hq: h.kind === 'hq', destroyed: h.destroyed, uid: f.u });
        if (hooks.onSound) hooks.onSound(h.kind === 'ram' ? 'ram' : type, fireAt - t);
        const impact = fireAt + dur;
        for (const g of ghosts) {
          if (h.unit != null && g.u.id === h.unit) g.dieAt = impact;
          if (h.destroyed && g.u.owner === h.pid) g.dieAt = impact + 0.25 + (g.u.id % 5) * 0.12;
        }
        tEnd = Math.max(tEnd, impact + (h.destroyed ? 1.6 : 0.9) * SPEED);
      });
      pace.done(tEnd);
      return tEnd - t;
    }
    // bring a rival's order into view when any of it is off screen (never while a finger or the mouse is on the board)
    function follow(c) {
      if (down || pts.size || !c.from) return; const near = c.to && Math.abs(c.to.x - c.from.x) <= 3 && Math.abs(c.to.y - c.from.y) <= 3; // a satellite wrapping round the edge: just follow the unit
      const cells = [c.from].concat(near ? [c.to] : []), L = SS.LAYER[c.type];
      const off = cells.some(q => { const p = project([cx2x(q.x), Ly(L), cy2z(q.y)]); return !p || p[0] < vw * 0.06 || p[0] > vw * 0.94 || p[1] < vh * 0.08 || p[1] > vh * 0.92; });
      if (!off) return; if (!cam.followed) cam.pre = { tx: cam.ty.tx, tz: cam.ty.tz }; // remembered, to go back to after
      cam.ty.tx = cells.reduce((a, q) => a + cx2x(q.x), 0) / cells.length; cam.ty.tz = cells.reduce((a, q) => a + cy2z(q.y), 0) / cells.length; cam.followed = true;
    }

    // ---------- effects ----------
    const sprite = (r, g, b, soft) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; };
    const SPR = { smoke: sprite(120, 124, 134, 0.4), fire: sprite(255, 170, 60, 0.3), flash: sprite(255, 240, 190, 0.2), foam: sprite(235, 248, 255, 0.35), bubble: sprite(190, 235, 255, 0.5), laser: sprite(140, 245, 255, 0.25), glow: sprite(255, 255, 255, 0.15) };
    function boom(P, big, kind) {
      const n = big ? 40 : 22, water = kind === 'splash', deep = P[1] < -0.2;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, sp = (big ? 1.3 : 0.8) * (0.3 + Math.random()), up = deep ? 0.3 : 0.6 + Math.random() * 0.9;
        parts.push({ spr: deep ? 'bubble' : water ? 'foam' : Math.random() < 0.55 ? 'fire' : 'smoke', add: !water && !deep, p: P.slice(), v: [Math.cos(a) * sp, up, Math.sin(a) * sp], g: deep ? -0.6 : water ? 2.2 : 0.4, life: 0.5 + Math.random() * (big ? 1.2 : 0.8), t0: t, r: big ? 0.3 : 0.2, grow: water ? 1.2 : 2.4, a: 0.95 });
      }
      parts.push({ spr: 'flash', add: 1, p: P.slice(), v: [0, 0, 0], life: 0.25, t0: t, r: big ? 0.9 : 0.55, grow: 0.6, a: 1 });
      rings.push({ p: P.slice(), t0: t, r: big ? 1.3 : 0.75, col: water || deep ? '200,240,255' : '255,200,120' });
      if (big) shake = 9; else shake = Math.max(shake, 3);
      hooks.onBoom && hooks.onBoom(big, kind);
    }
    function splash(P) { for (let i = 0; i < 10; i++) { const a = Math.random() * TAU; parts.push({ spr: 'foam', p: [P[0], 0.02, P[2]], v: [Math.cos(a) * 0.5, 1.2 + Math.random(), Math.sin(a) * 0.5], g: 4, life: 0.6, t0: t, r: 0.07, grow: 1, a: 0.9 }); } rings.push({ p: [P[0], 0.02, P[2]], t0: t, r: 0.6, col: '220,245,255' }); }

    // ---------- frame ----------
    function along(pts, k) {
      if (pts.length === 1) return pts[0];
      let total = 0; const segL = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segL.push(l); total += l; }
      let d = k * total;
      for (let i = 0; i < segL.length; i++) { if (d <= segL[i] || i === segL.length - 1) { const q = segL[i] ? Math.min(1, d / segL[i]) : 1; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * q, y: pts[i].y + (pts[i + 1].y - pts[i].y) * q }; } d -= segL[i]; }
      return pts[pts.length - 1];
    }
    let lastT = performance.now(), freezeAt = null; // freezeAt: tests and the cover stop the clock at a chosen moment
    function frame(now) {
      const dt0 = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); let dt = dt0 * pace.rate(t); lastT = now; pace.screen += dt0; if (freezeAt != null && t + dt >= freezeAt) dt = Math.max(0, freezeAt - t); t += dt; pace.tick(t, follow);
      if (cam.followed && !pace.watching(t) && !down && !pts.size) { cam.followed = false; if (cam.pre) { cam.ty.tx = cam.pre.tx; cam.ty.tz = cam.pre.tz; } } // back to your view once the rival's done
      sepK += (sepT - sepK) * Math.min(1, dt * 5); if (Math.abs(sepT - sepK) < 0.002) sepK = sepT;
      for (const k in pos) {
        const p = pos[k];
        if (p.segs.length) {
          const sg = p.segs[0];
          if (t < sg.t0) { const q = sg.pts[0]; p.x = q.x; p.y = q.y; p.moving = false; }
          else {
            const kk = Math.min(1, (t - sg.t0) / sg.dur), q = along(sg.pts, ease(kk));
            if (Math.hypot(q.x - p.x, q.y - p.y) > 0.004) p.face = Math.atan2(q.x - p.x, q.y - p.y);
            p.x = q.x; p.y = q.y; p.moving = kk < 1;
            if (kk >= 1) { p.segs.shift(); p.x = sg.end.x; p.y = sg.end.y; p.moving = false; }
          }
        } else if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.01) { p.x += (p.tx - p.x) * Math.min(1, dt * 7); p.y += (p.ty - p.y) * Math.min(1, dt * 7); }
      }
      for (const g of ghosts) if (g.dieAt - g.made > 2.9 && t > g.made + 2.5 && g.dieAt > t + 1) g.dieAt = t;
      for (let i = ghosts.length - 1; i >= 0; i--) if (t > ghosts[i].dieAt + 1.3) ghosts.splice(i, 1);
      shake = Math.max(0, shake - dt * 22);
      if (st && st.phase === 'over' && !cam.touched && !RM) cam.ty.yaw += dt * 0.12; // a slow victory lap
      updateCam(dt);
      if (st && board) { render3D(); render2D(dt); } else { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = SH_L, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    const teamCol = u => TEAM[st.players[u.owner].team].color;
    function unitModel(type, col) { return model(type + col, () => type === 'sub' ? subModel(col) : type === 'hover' ? hoverModel(col) : type === 'heli' ? heliModel(col) : satModel(col)); }
    const SCALE = { sub: 1.3, hover: 1.3, heli: 1.3, sat: 1.0 };
    // where to draw one unit (or ghost) this frame: matrix list + extras
    function unitDraw(u, p, ghost) {
      const L = SS.LAYER[u.type]; let x = p.x, y = p.y;
      if (u.type === 'sat' && !ghost) { x = ((x % W) + W) % W; y = ((y % H) + H) % H; if (x > W - 0.5) x -= W * (x > W - 0.5 + 0.5 ? 1 : 0); }
      const P = wp(x, y, L); let rx = 0, rz = 0, sc = SCALE[u.type], alpha = 1, face = p.face || 0;
      // idle motion
      if (L === 2) { P[1] += Math.sin(t * 2 + u.id) * 0.04; rx = p.moving ? 0.22 : 0; }
      if (L === 3) { P[1] += Math.sin(t * 1.2 + u.id) * 0.05; face = (p.face || 0) + Math.sin(t * 0.3 + u.id) * 0.4; }
      if (L === 1) { P[1] += Math.sin(t * 2.6 + u.id * 1.7) * 0.012; rz = Math.sin(t * 1.9 + u.id) * 0.04; rx = p.moving ? -0.06 : 0; }
      if (L === 0) { P[1] += Math.sin(t * 0.9 + u.id) * 0.03; }
      if (ghost && t > ghost.dieAt) {
        const k = Math.min(1, (t - ghost.dieAt) / (0.9 * SPEED));
        if (u.type === 'sub') { P[1] -= 0.4 * k; rx = 0.5 * k; alpha = 1 - k; }
        else if (u.type === 'hover') { P[1] -= 0.25 * k; rz = 0.6 * k; alpha = 1 - k * k; }
        else if (u.type === 'heli') { face += k * 9; P[1] -= (Ly(2) - 0.05) * k * k; rz = 0.5 * k; alpha = 1 - Math.max(0, k - 0.75) * 4; }
        else { face += k * 5; rz = k * 2; P[0] += 0.5 * k; P[1] += 0.3 * k; sc *= 1 - 0.6 * k; alpha = 1 - k; }
      }
      if (p.born > 0 && t - p.born < 0.9 * SPEED) { const k = Math.max(0, (t - p.born) / (0.9 * SPEED)); alpha *= k; sc *= 0.4 + 0.6 * ease(k); }
      else if (p.born > t) alpha = 0;
      const Mx = M.mul(M.T(P[0], P[1], P[2]), M.mul(M.Ry(face), M.mul(M.Rx(rx), M.mul(M.Rz(rz), M.S(sc)))));
      return { u, P, M: Mx, alpha, L, ghost, x, y };
    }
    let drawn = [];
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const P of [PO, PW]) { cur = null; use(P); }
      const B = board, dy0 = sepK * SEP[0], fDeep = filter >= 0 && filter !== 0 ? 0.55 : 1, fSurf = filter >= 0 && filter !== 1 ? 0.7 : 1;
      draw(B.plinth, M.T(0, dy0, 0)); draw(B.floor, M.T(0, dy0, 0), [fDeep, fDeep, fDeep, 1]);
      draw(B.surf, null, [fSurf, fSurf, fSurf, 1]);
      // HQs
      for (const pl of st.players) {
        const x = cx2x(pl.hq.x), z = cy2z(pl.hq.y), col = TEAM[pl.team].color;
        if (!pl.alive) { draw(model('rubble', rubbleModel), M.T(x, LAND, z)); if (Math.random() < 0.08) parts.push({ spr: 'smoke', p: [x + (Math.random() - 0.5) * 0.3, LAND + 0.2, z], v: [0.05, 0.5, 0.02], g: 0, life: 2.2, t0: t, r: 0.12, grow: 2.5, a: 0.5 }); continue; }
        draw(model('hq' + col, () => hqModel(col)), M.T(x, LAND, z));
        draw(model('dish', dishModel), M.mul(M.T(x + 0.2, LAND + 0.43, z + 0.12), M.Ry(t * 1.5)));
        draw(model('flag' + col, () => flagModel(col)), M.T(x - 0.22, LAND + 0.57, z - 0.14), null, { flag: 1 + pl.id * 0.7 });
      }
      // units
      drawn = [];
      const seeL = L => filter < 0 || filter === L;
      const list = [];
      for (const g of ghosts) list.push(unitDraw(g.u, { x: g.x, y: g.y, face: g.face, segs: [] }, g));
      for (const u of st.units) if (u.alive && pos[u.id]) list.push(unitDraw(u, pos[u.id]));
      const mineReady = u => st.phase === 'play' && u.owner === st.turn && u.owner === me;
      for (const d of list) {
        if (d.alpha < 0.999 || !seeL(d.L)) continue;
        const dim = !d.ghost && mineReady(d.u) && d.u.acted ? 0.62 : 1;
        draw(unitModel(d.u.type, teamCol(d.u)), d.M, [dim, dim, dim, 1]);
        if (d.u.type === 'heli') draw(model('rotor', rotorModel), M.mul(d.M, M.mul(M.T(0, 0.155, 0), M.Ry(t * 28 + d.u.id))));
        drawn.push(d);
      }
      // shadows of things in the air, on the water and islands (one darkening per pixel)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      for (const d of drawn) if (d.L >= 1 && !d.ghost) { const h = isLand(Math.round(d.x), Math.round(d.y)) ? LAND + 0.005 : 0.03; draw(unitModel(d.u.type, teamCol(d.u)), M.mul(SHADOW(h), d.M), [0.02, 0.06, 0.12, d.L === 3 ? 0.18 : d.L === 2 ? 0.3 : 0.36], { unlit: true }); }
      for (const pl of st.players) if (pl.alive) draw(model('hq' + TEAM[pl.team].color, () => hqModel(TEAM[pl.team].color)), M.mul(SHADOW(LAND + 0.005), M.T(cx2x(pl.hq.x), LAND, cy2z(pl.hq.y))), [0.02, 0.06, 0.12, 0.3], { unlit: true });
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
      // the sea
      draw(B.water, null, [1, 1, 1, sepK > 0.5 ? 0.5 : 0.66], null, PW);
      draw(B.wline, null, [1, 1, 1, 0.5], { unlit: true });
      draw(B.glass, M.T(0, 0, 0), [1, 1, 1, 0.22]);
      // fading or filtered-out units
      for (const d of list) {
        if (d.alpha >= 0.999 && seeL(d.L)) continue; if (d.alpha <= 0.01) continue;
        const a = d.alpha * (seeL(d.L) ? 1 : 0.16);
        draw(unitModel(d.u.type, teamCol(d.u)), d.M, [1, 1, 1, a]);
        drawn.push(d);
      }
      // layer frames and corner posts (the depth gauge, in 3D)
      gl.depthMask(false);
      const selU = sel && sel.u != null && st.units[sel.u] && st.units[sel.u].alive ? st.units[sel.u] : null, selL = selU ? SS.LAYER[selU.type] : -1;
      for (const L of [0, 1, 2, 3]) {
        const y = L === 0 ? FLOOR + 0.02 + sepK * SEP[0] : L === 1 ? 0.005 : Ly(L) - 0.42, c = hex(LCOL[L]), on = filter < 0 || filter === L;
        draw(L >= 2 && selL !== L && sepK < 0.5 ? B.brackets : B.frame, M.T(0, y, 0), c.concat(on ? (selL === L ? 1 : 0.85) : 0.2), { unlit: true });
        if (L >= 2 && (sepK > 0.05 || selL === L)) { draw(B.plane, M.T(0, y, 0), c.concat((selL === L ? 0.09 : 0) + sepK * 0.12), { unlit: true }); draw(B.grid, M.T(0, y + 0.002, 0), c.concat(selL === L ? 0.3 : 0.24 * sepK), { unlit: true }); }
        if (L === 0 && sepK > 0.05) draw(B.grid, M.T(0, y + 0.06, 0), c.concat(0.2 * sepK), { unlit: true });
      }
      for (let L = 0; L < 3; L++) { const y0 = L === 0 ? FLOOR + sepK * SEP[0] : L === 1 ? 0 : Ly(2) - 0.42, y1 = L === 0 ? 0 : L === 1 ? Ly(2) - 0.42 : Ly(3) - 0.42; draw(B.posts, M.mul(M.T(0, y0, 0), M.S(1, y1 - y0, 1)), hex(LCOL[L + (L === 0 ? 0 : 1)]).concat(0.85), { unlit: true }); }
      // highlights: where the selected unit can go (blue) or attack (red), on its own layer
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6);
      if (sel && sel.moves && selU) {
        const tile = model('tile', () => tileModel(0.12)), ft = model('ftile', () => frameTileModel(0.12, 0.05));
        for (const m of sel.moves) {
          const y = tileY(m.x, m.y, selL), Mx = M.T(cx2x(m.x), y, cy2z(m.y)), c = m.attack ? [1, 0.32, 0.3] : [0.45, 0.85, 1];
          draw(tile, M.mul(Mx, M.S(0.9)), c.concat(m.attack ? 0.32 + 0.14 * pulse : 0.2 + 0.08 * pulse), { unlit: true });
          draw(ft, M.mul(Mx, M.S(0.9)), c.concat(0.9), { unlit: true });
        }
      }
      // a rival's order: its route (blue) and target (red when it hits something), on the unit's own layer
      const cueList = pace.active(t);
      for (const c of cueList) {
        if (c.stage === 'select') continue;
        const L = SS.LAYER[c.type], tile = model('tile', () => tileModel(0.12)), ft = model('ftile', () => frameTileModel(0.12, 0.05));
        const mark = (x, y, col, a) => { const Mx = M.T(cx2x(x), tileY(x, y, L), cy2z(y)); draw(tile, M.mul(Mx, M.S(0.9)), col.concat(a), { unlit: true }); draw(ft, M.mul(Mx, M.S(0.9)), col.concat(0.95), { unlit: true }); };
        for (const [x, y] of c.path.slice(1, -1)) mark(x, y, [0.45, 0.85, 1], 0.16);
        if (c.kind === 'move' && c.to) mark(c.to.x, c.to.y, c.attack ? [1, 0.32, 0.3] : [0.45, 0.85, 1], 0.3 + 0.15 * pulse);
        for (const h of c.hits) if (h.x != null && !(c.to && h.x === c.to.x && h.y === c.to.y)) { const Mx = M.T(cx2x(h.x), tileY(h.x, h.y, h.kind === 'hq' ? 1 : SS.LAYER[h.type]), cy2z(h.y)); draw(tile, M.mul(Mx, M.S(0.9)), [1, 0.32, 0.3, 0.3 + 0.15 * pulse], { unlit: true }); draw(ft, M.mul(Mx, M.S(0.9)), [1, 0.32, 0.3, 0.95], { unlit: true }); }
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // ready units: a pulsing gold ring; the selected one: a turning dashed ring and a light shaft through every layer
      for (const d of drawn) {
        if (d.ghost || d.alpha < 0.5 || !seeL(d.L)) continue;
        const ringY = d.P[1] - (d.L === 0 ? 0.2 : d.L === 1 ? 0.08 : 0.26), Mx = M.T(d.P[0], ringY, d.P[2]), col = hex(teamCol(d.u));
        draw(model('disc', discModel), M.mul(Mx, M.S(0.34)), col.concat(d.L === 0 ? 0.3 : 0.2), { unlit: true });
        draw(model('ring', () => ringModel(0.31, 0.355)), Mx, col.concat(0.9), { unlit: true });
        if (mineReady(d.u) && !d.u.acted && !pos[d.u.id].moving && !(selU && selU.id === d.u.id)) draw(model('rring', () => ringModel(0.38, 0.43)), M.mul(Mx, M.S(1 + pulse * 0.08)), [1, 0.82, 0.25, 0.5 + 0.45 * pulse], { unlit: true });
        if (selU && selU.id === d.u.id) draw(model('dring', () => ringModel(0.4, 0.48, true)), M.mul(Mx, M.Ry(t * 1.2)), [1, 0.95, 0.6, 1], { unlit: true });
        if (cueList.some(c => c.uid === d.u.id && c.stage !== 'move')) draw(model('dring', () => ringModel(0.4, 0.48, true)), M.mul(M.mul(Mx, M.Ry(t * 1.6)), M.S(1.12 + pulse * 0.06)), col.concat(1), { unlit: true }); // the unit a rival picked
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const c of cueList) if (c.from && c.stage !== 'move') { const y0 = FLOOR + sepK * SEP[0], y1 = Ly(3) + 0.4, k = hex(TEAM[st.players[c.owner].team].color); draw(model('cube', cubeModel), M.mul(M.T(cx2x(c.from.x), y0, cy2z(c.from.y)), M.S(0.86, y1 - y0, 0.86)), k.concat(0.08 + 0.04 * pulse), { unlit: true }); }
      if (selU) {
        const cols = [{ x: selU.x, y: selU.y, c: [1, 0.85, 0.35] }].concat((sel.moves || []).filter(m => m.attack).map(m => ({ x: m.x, y: m.y, c: [1, 0.35, 0.3] })));
        const y0 = FLOOR + sepK * SEP[0], y1 = Ly(3) + 0.4;
        for (const k of cols) draw(model('cube', cubeModel), M.mul(M.T(cx2x(k.x), y0, cy2z(k.y)), M.S(0.86, y1 - y0, 0.86)), k.c.concat(0.07 + 0.03 * pulse), { unlit: true });
      }
      if (hover) { const y0 = FLOOR + sepK * SEP[0], y1 = Ly(3) + 0.4; draw(model('cube', cubeModel), M.mul(M.T(cx2x(hover.x), y0, cy2z(hover.y)), M.S(0.9, y1 - y0, 0.9)), [0.8, 0.9, 1, 0.06], { unlit: true }); for (const L of [0, 1, 2, 3]) draw(model('ftile', () => frameTileModel(0.12, 0.05)), M.T(cx2x(hover.x), tileY(hover.x, hover.y, L), cy2z(hover.y)), hex(LCOL[L]).concat(0.9), { unlit: true }); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    // the height a layer's highlight sits at, over square x,y
    function tileY(x, y, L) { if (L === 0) return Ly(0) - 0.22; if (L === 1) return isLand(x, y) ? LAND + 0.012 : 0.05; return Ly(L) - 0.42; }

    // ---------- 2D layer: labels, badges, beams, missiles, explosions ----------
    let vignette = null;
    const sqName = (x, y) => String.fromCharCode(65 + x) + (y + 1);
    function pill(text, x, y, col, fs, bgc) {
      ctx.font = `800 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`; const w = ctx.measureText(text).width + fs * 0.9, h = fs * 1.5;
      ctx.fillStyle = bgc || 'rgba(8,14,34,.86)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(text, x, y + 0.5); return w;
    }
    function render2D(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const B = board;
      // tethers: a dotted line from each flying unit down to the square under it
      for (const d of drawn) {
        if (d.L < 2 || d.ghost || d.alpha < 0.5) continue; const on = filter < 0 || filter === d.L; if (!on) continue;
        const a = project([d.P[0], d.P[1] - 0.26, d.P[2]]), g = project([d.P[0], isLand(Math.round(d.x), Math.round(d.y)) ? LAND : 0.02, d.P[2]]); if (!a || !g) continue;
        ctx.strokeStyle = teamCol(d.u); ctx.globalAlpha = 0.45; ctx.lineWidth = 1.4; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(g[0], g[1]); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.ellipse(g[0], g[1], Math.max(3, g[2] * 0.14), Math.max(1.5, g[2] * 0.06), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      // rulers: letters on the edge nearest the camera, numbers on the side nearest the camera
      const nearZ = Math.cos(cam.yaw) >= 0 ? B.Z1 + 0.42 : B.Z0 - 0.42, nearX = Math.sin(cam.yaw) >= 0 ? B.X1 + 0.42 : B.X0 - 0.42;
      const fsR = clamp(cam.ty.dist ? 13 * 16 / cam.dist : 12, 10, 15);
      ctx.font = `800 ${fsR}px "Atkinson Hyperlegible", system-ui, sans-serif`;
      for (let x = 0; x < W; x++) { const p = project([cx2x(x), 0, nearZ]); if (!p) continue; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(String.fromCharCode(65 + x), p[0] + 1, p[1] + 1); ctx.fillStyle = '#cfe6ff'; ctx.fillText(String.fromCharCode(65 + x), p[0], p[1]); }
      for (let y = 0; y < H; y++) { const p = project([nearX, 0, cy2z(y)]); if (!p) continue; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(String(y + 1), p[0] + 1, p[1] + 1); ctx.fillStyle = '#cfe6ff'; ctx.fillText(String(y + 1), p[0], p[1]); }
      // layer names on the corner post that sits furthest left on screen
      let best = null; for (const [x, z] of B.corners) { const p = project([x, 0, z]); if (p && (!best || p[0] < best.p[0])) best = { x, z, p }; }
      if (best && vw >= 600) {
        const fs = clamp(vw < 500 ? 11 : 12.5, 10, 14);
        for (const L of [3, 2, 1, 0]) {
          const y = L === 0 ? FLOOR + 0.35 + sepK * SEP[0] : L === 1 ? 0.12 : Ly(L) - 0.42, p = project([best.x, y, best.z]); if (!p) continue;
          const on = filter < 0 || filter === L; ctx.globalAlpha = on ? 1 : 0.4;
          ctx.font = `800 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`; const w = ctx.measureText(LNAME[L]).width + 14;
          const x = Math.max(p[0] - w / 2 - 10, insetL() + w / 2 + 4);
          pill(LNAME[L], x, p[1], LCOL[L], fs, LCOL[L] + 'dd'); ctx.globalAlpha = 1;
        }
      }
      // HQ shields
      for (const pl of st.players) {
        const p = project([cx2x(pl.hq.x), LAND + 0.95, cy2z(pl.hq.y)]); if (!p) continue; const col = TEAM[pl.team].color, s = clamp(p[2] * 0.11, 6, 10);
        if (!pl.alive) { pill('Knocked out', p[0], p[1], '#777', 11); continue; }
        const w = SS.HQ_HP * s * 2.3 + 8; ctx.fillStyle = 'rgba(8,14,34,.82)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(p[0] - w / 2, p[1] - s * 1.4, w, s * 2.8, s * 1.4); else ctx.rect(p[0] - w / 2, p[1] - s * 1.4, w, s * 2.8); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
        for (let i = 0; i < SS.HQ_HP; i++) { const on = i < pl.hq.hp, sx = p[0] - (SS.HQ_HP - 1) * s * 1.15 + i * s * 2.3, sy = p[1]; ctx.beginPath(); ctx.moveTo(sx, sy - s); ctx.lineTo(sx + s * 0.85, sy - s * 0.6); ctx.lineTo(sx + s * 0.7, sy + s * 0.35); ctx.lineTo(sx, sy + s); ctx.lineTo(sx - s * 0.7, sy + s * 0.35); ctx.lineTo(sx - s * 0.85, sy - s * 0.6); ctx.closePath(); ctx.fillStyle = on ? col : 'rgba(255,255,255,.12)'; ctx.fill(); ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke(); }
      }
      // done-for-this-turn ticks on my units
      for (const d of drawn) {
        if (d.ghost || !(st.phase === 'play' && d.u.owner === st.turn && d.u.owner === me && d.u.acted) || pos[d.u.id].moving) continue;
        const p = project([d.P[0], d.P[1] + 0.32, d.P[2]]); if (!p) continue; const r = 7;
        ctx.fillStyle = 'rgba(10,20,40,.88)'; ctx.beginPath(); ctx.arc(p[0] + 10, p[1], r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#a9c9e2'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(p[0] + 6.5, p[1]); ctx.lineTo(p[0] + 9, p[1] + 2.6); ctx.lineTo(p[0] + 13.5, p[1] - 2.6); ctx.stroke();
      }
      // selection and hover tags
      const selU = sel && sel.u != null && st.units[sel.u] && st.units[sel.u].alive ? st.units[sel.u] : null;
      if (selU && pos[selU.id] && !pos[selU.id].moving) { const L = SS.LAYER[selU.type], p = project([cx2x(selU.x), Ly(L) + 0.55, cy2z(selU.y)]); if (p) pill(`${sqName(selU.x, selU.y)} · ${LNAME[L]}`, p[0], p[1] - 6, '#ffe27a', 12); }
      if (hover && !selU) { const p = project([cx2x(hover.x), Ly(3) + 0.5, cy2z(hover.y)]); if (p) pill(sqName(hover.x, hover.y), p[0], p[1], 'rgba(180,220,255,.9)', 12); }
      for (const c of pace.active(t)) { // who picked what, and what it's doing
        if (c.stage === 'move' || !pos[c.uid]) continue; const L = SS.LAYER[c.type], q = pos[c.uid], p = project([cx2x(q.x), Ly(L) + 0.6, cy2z(q.y)]); if (!p) continue;
        const txt = `${st.players[c.owner].name}: ${SS.NAME[c.type]}${c.stage === 'target' ? (c.attack ? ' attacks!' : c.kind === 'fire' ? ' fires' : ' moves') : ''}`;
        ctx.font = '800 13px "Atkinson Hyperlegible", system-ui, sans-serif'; const hw = (ctx.measureText(txt).width + 13 * 0.9) / 2 + 4;
        pill(txt, clamp(p[0], hw, vw - hw), Math.max(16, p[1] - 10), TEAM[st.players[c.owner].team].color, 13);
      }
      // intents: where a rival's unit will likely go next turn (dashed arrow; red when it hits something)
      for (const m of marks) {
        const a = project(wp(m.from.x, m.from.y, m.L)), b = project(wp(m.to.x, m.to.y, m.L)); if (!a || !b) continue;
        const col = m.hit ? '#ff6b6b' : '#ffd36b', ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4;
        if (len > 8) { ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 18; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] - Math.cos(ang) * 10, b[1] - Math.sin(ang) * 10); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - Math.cos(ang - 0.45) * 14, b[1] - Math.sin(ang - 0.45) * 14); ctx.lineTo(b[0] - Math.cos(ang + 0.45) * 14, b[1] - Math.sin(ang + 0.45) * 14); ctx.closePath(); ctx.fill(); }
        if (m.hit) { const r = Math.max(10, b[2] * 0.3); ctx.beginPath(); ctx.ellipse(b[0], b[1], r, r * Math.max(0.35, Math.sin(cam.pitch)), 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
      }
      // beams, missiles, rockets, depth charges
      for (let i = fxq.length - 1; i >= 0; i--) {
        const f = fxq[i], k = (t - f.start) / f.dur; if (k < 0) continue;
        const B3 = f.hq ? [cx2x(f.to.x), LAND + 0.3, cy2z(f.to.y)] : wp(f.to.x, f.to.y, f.toL);
        const A3 = f.from ? wp(f.from.x, f.from.y, f.fromL) : null;
        if (!A3) { if (!f.done) { f.done = true; boom(B3, f.hq || f.destroyed); } fxq.splice(i, 1); continue; }
        if (k >= 1) { if (!f.done) { f.done = true; boom(B3, f.hq || f.destroyed, f.kind === 'hover' ? 'splash' : null); hooks.onHit && hooks.onHit(f); } if (k > 1.6) fxq.splice(i, 1); continue; }
        const lerp = (u, lift) => [A3[0] + (B3[0] - A3[0]) * u, A3[1] + (B3[1] - A3[1]) * u + (lift || 0) * Math.sin(u * Math.PI), A3[2] + (B3[2] - A3[2]) * u];
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (f.kind === 'sat') { // laser from orbit
          const a = project(A3), b = project(B3); if (a && b) { const w = 7 * (1 - k) + 1.5; ctx.strokeStyle = `rgba(120,240,255,${0.9 - k * 0.4})`; ctx.lineWidth = w * 2.2; ctx.shadowColor = '#7ff'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.6; ctx.stroke(); ctx.drawImage(SPR.laser, b[0] - 22, b[1] - 22, 44, 44); ctx.drawImage(SPR.laser, a[0] - 14, a[1] - 14, 28, 28); }
        } else if (f.kind === 'sub') { // missile from under the sea up to orbit
          const P = lerp(ease(k), 0.6), p = project(P); if (!f.broke && P[1] > 0) { f.broke = true; splash(P); }
          if (p) { parts.push({ spr: P[1] < 0 ? 'bubble' : 'smoke', p: P, v: [0, P[1] < 0 ? 0.4 : 0.05, 0], g: 0, life: P[1] < 0 ? 0.6 : 1.1, t0: t, r: 0.07, grow: 2.2, a: 0.7 }); ctx.drawImage(SPR.fire, p[0] - 9, p[1] - 9, 18, 18); ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, TAU); ctx.fill(); }
        } else if (f.kind === 'heli') { // rockets
          for (const o of [-0.12, 0.12]) { const P = lerp(k, 0.15); P[0] += o * Math.cos(cam.yaw); P[2] -= o * Math.sin(cam.yaw); const p = project(P); if (!p) continue; parts.push({ spr: 'smoke', p: P, v: [0, 0.1, 0], g: 0, life: 0.5, t0: t, r: 0.04, grow: 2, a: 0.5 }); ctx.drawImage(SPR.fire, p[0] - 7, p[1] - 7, 14, 14); }
        } else if (f.kind === 'hover') { // depth charges: tossed, splash, sink
          for (const o of [-0.15, 0, 0.15]) { const kk = clamp(k * 1.1 - Math.abs(o), 0, 1), surfK = 0.45, P = kk < surfK ? [A3[0] + (B3[0] - A3[0]) * kk / surfK * 0.9 + o, 0.12 + Math.sin(kk / surfK * Math.PI) * 0.45, A3[2] + (B3[2] - A3[2]) * kk / surfK * 0.9] : [B3[0] + o * 0.5, (B3[1] - 0.0) * (kk - surfK) / (1 - surfK), B3[2]]; if (kk >= surfK && !f['s' + o]) { f['s' + o] = 1; splash(P); } const p = project(P); if (!p) continue; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#20262e'; ctx.strokeStyle = '#d5dde6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], 3.2, 0, TAU); ctx.fill(); ctx.stroke(); }
        } else if (f.kind === 'ram') { const p = project(B3); if (p) ctx.drawImage(SPR.flash, p[0] - 30, p[1] - 30, 60, 60); }
        ctx.restore();
      }
      // particles and shock rings
      for (let n = parts.length - 1; n >= 0; n--) {
        const q = parts[n], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(n, 1); continue; } if (a < 0) continue; const tt = t - q.t0;
        const P = [q.p[0] + q.v[0] * tt, q.p[1] + q.v[1] * tt - 0.5 * (q.g || 0) * tt * tt, q.p[2] + q.v[2] * tt]; const p = project(P); if (!p) continue;
        const r = Math.max(1.5, q.r * p[2] * (1 + a * q.grow)), al = q.a * (q.add ? 1 - a : Math.min(1, a * 6) * (1 - a));
        if (q.add) ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(SPR[q.spr], p[0] - r, p[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      if (parts.length > 900) parts.splice(0, parts.length - 900);
      for (let n = rings.length - 1; n >= 0; n--) { const r = rings[n], k = (t - r.t0) / 0.6; if (k > 1) { rings.splice(n, 1); continue; } const p = project(r.p); if (!p) continue; ctx.strokeStyle = `rgba(${r.col},${1 - k})`; ctx.lineWidth = 3 * (1 - k) + 0.5; ctx.beginPath(); ctx.ellipse(p[0], p[1], r.r * p[2] * k, r.r * p[2] * k * Math.max(0.3, Math.sin(cam.pitch)), 0, 0, TAU); ctx.stroke(); }
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.4, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(0,0,10,0)'); vignette.addColorStop(1, 'rgba(0,0,10,.45)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
    }

    // ---------- picking: rays against the board, every layer ----------
    function pick(sx, sy) {
      const r = ray(sx, sy);
      // a highlighted square, at the height it is drawn
      let tileHit = null;
      if (sel && sel.moves && sel.u != null && st.units[sel.u]) {
        const L = SS.LAYER[st.units[sel.u].type]; let bk = 1e9;
        for (const m of sel.moves) { const P = onPlane(r, tileY(m.x, m.y, L)); if (!P) continue; const c = cellOf(P); if (c.x === m.x && c.y === m.y && P[3] < bk) { bk = P[3]; tileHit = { x: m.x, y: m.y }; } }
      }
      // the unit nearest the tap on screen
      let best = null, bd = 1e9;
      for (const d of drawn) {
        if (d.ghost || !d.u.alive) continue; if (filter >= 0 && d.L !== filter) continue;
        const p = project(d.P); if (!p) continue; const rad = Math.max(20, p[2] * 0.42);
        const dd = Math.hypot(p[0] - sx, p[1] - sy) - (d.u.owner === me && !d.u.acted ? 6 : 0);
        if (dd < rad && dd < bd) { bd = dd; best = d.u; }
      }
      let cell = tileHit;
      if (!cell && best) cell = { x: best.x, y: best.y };
      if (!cell) {
        if (sepK > 0.5) { // spread out: the nearest table the ray crosses inside the board
          let bk = 1e9; for (const L of [0, 1, 2, 3]) { const P = onPlane(r, L === 1 ? 0.05 : tileY(0, 0, L)); if (!P) continue; const c = cellOf(P); if (inside(c) && P[3] < bk) { bk = P[3]; cell = c; cell.layer = L; } }
        } else { const P = onPlane(r, 0.1); cell = cellOf(P); }
      }
      return { unit: best, x: cell ? cell.x : -1, y: cell ? cell.y : -1, inside: inside(cell), layer: cell && cell.layer != null ? cell.layer : null };
    }

    // ---------- input ----------
    let hover = null, down = null, pinch = null, hoverKey = '', marks = []; const pts = new Map();
    // hover (mouse): tell the screen which unit or square is under the pointer, once per change
    const hoverTell = p => { const k = p ? (p.unit ? 'u' + p.unit.id : p.inside ? p.x + ',' + p.y : '') : ''; if (k === hoverKey) return; hoverKey = k; hooks.onHover && hooks.onHover(k ? p : null); };
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const clampPan = () => { cam.ty.tx = clamp(cam.ty.tx, -W / 2 - 1, W / 2 + 1); cam.ty.tz = clamp(cam.ty.tz, -H / 2 - 1, H / 2 + 1); };
    const zoomTo = d => { cam.touched = true; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.touched = true; cam.followed = false; /* your own pan wins over following a rival */ const s = cam.dist * 0.0016 * (800 / Math.max(400, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, moved: false, pan: e.button === 2 || e.shiftKey, t0: performance.now() }; });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(1, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) down.moved = true; if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.touched = true; cam.ty.yaw -= dx * 0.008; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.005, 0.3, 1.45); } hover = null; } down.lx = sx; down.ly = sy; return; }
      if (e.pointerType === 'mouse' && st) { const p = pick(sx, sy); hover = p.inside ? { x: p.x, y: p.y } : null; hoverTell(p); }
    });
    ov.addEventListener('pointerleave', () => { hover = null; hoverTell(null); });
    ov.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const [sx, sy] = local(e), d = down; down = null; if (!d || d.moved || !st) return; if (pace.watching(t)) { pace.skip(false, t); return; } hooks.onTap && hooks.onTap(pick(sx, sy), performance.now() - d.t0 > 500); }); // a tap during a rival's order skips ahead; a long press only looks
    ov.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);

    return {
      setState, play, get now() { return t; }, RM, resize, is3D: true,
      busy: () => pace.busy(t), screenClock: () => pace.screen, watching: () => pace.watching(t), skip: all => pace.skip(all, t), skipOff: () => pace.skipOff(),
      // a hand-over on one device: put the board back as this player last saw it, then the orders since replay on top
      snap(s0) { for (const k in pos) delete pos[k]; ghosts.length = 0; fxq.length = 0; pace.reset(); st = null; setState(s0, me, null, filter); },
      get view() { return view; },
      setView(v) { view = v === 'stack' ? 'stack' : 'flat'; sepT = view === 'stack' ? 1 : 0; const keep = cam.touched; const s0 = sepK; sepK = sepT; fit(false, !keep); sepK = s0; if (!keep) cam.touched = false; },
      zoom(f) { zoomTo(cam.ty.dist / f); },
      // the 💡 line and the tour: ease the camera over a square; intents: arrows for where rival units will go
      focus(x, y) { if (!st) return; const q = project([cx2x(x), 0.3, cy2z(y)]); if (q && q[0] > insetL() + 30 && q[0] < vw - 30 && q[1] > 30 && q[1] < vh - 30) return; /* already on screen: leave the camera be */ cam.touched = true; cam.followed = false; cam.ty.tx = cx2x(x); cam.ty.tz = cy2z(y); clampPan(); },
      setMarks(list) { marks = (list || []).map(m => Object.assign({ L: SS.LAYER[m.type] }, m)); }, get marks() { return marks; },
      reset() { cam.touched = false; const s0 = sepK; sepK = sepT; fit(false, true); sepK = s0; },
      rotate(d) { cam.touched = true; cam.ty.yaw += d; },
      tilt(d) { cam.touched = true; if (d == null) { const P = [0.5, defaultPitch(), 1.32]; const i = P.findIndex(q => q > cam.ty.pitch + 0.05); cam.ty.pitch = P[i < 0 ? 0 : i]; } else cam.ty.pitch = clamp(cam.ty.pitch + d, 0.3, 1.45); },
      project: p => project(p), unitScreen: id => { const d = drawn.find(q => q.u.id === id && !q.ghost); return d ? project(d.P) : null; }, cellScreen: (x, y, L) => project([cx2x(x), tileY(x, y, L == null ? 1 : L), cy2z(y)]),
      _debug: { cam, get t() { return t; }, freezeAt: s => { freezeAt = s; }, pick: (x, y) => pick(x, y), probe: (x, y, mx, my, L) => { const r = ray(x, y), P = onPlane(r, tileY(mx, my, L)); return { P, c: cellOf(P), ty: tileY(mx, my, L), sel: sel && sel.moves && sel.moves.length, has: sel && sel.moves && sel.moves.some(m => m.x === mx && m.y === my), vw, vh }; }, fit: () => fit(false, true), sep: () => Math.abs(sepK - sepT) < 0.003 },
      ART: root.SSRender && root.SSRender.ART, CELL: 72
    };
  }

  root.SSRender3D = { Renderer, supported };
})(typeof window !== 'undefined' ? window : globalThis);
