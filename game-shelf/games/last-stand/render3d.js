/* Last Stand: one city in 3D (WebGL 1, no libraries). The city is a model on a dark table: roads, the water, and each
 * space as a block of buildings by its kind (towers, homes, fort walls, a station, the radio mast, a gateway ramp),
 * reshaped by what the war has done to it (rubble, fire, a gutted shell, a walled pen, alien growth, a caved-in
 * tunnel). Units stand on the spaces as small pieces in their side's colour. Drag to turn, pinch or wheel to zoom;
 * a tap picks a space. Same picture as the 2D map: everything comes from the state and the viewer's own vault.
 * LSRender3D.Renderer(canvas, { tap(x) }) -> { set(st, c, view), resize(), stop() } */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const M = {
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    look(e, c, u) { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const hex = s => { const n = parseInt((s || '#888888').slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
  // flat-shaded triangles: position, normal, colour, glow (10 floats a vertex)
  function Builder() {
    const d = [];
    const tri = (A, B, C, col, g) => { const n = norm(cross(sub(B, A), sub(C, A))); for (const P of [A, B, C]) d.push(P[0], P[1], P[2], n[0], n[1], n[2], col[0], col[1], col[2], g || 0); };
    const quad = (a, b, c, e, col, g) => { tri(a, b, c, col, g); tri(a, c, e, col, g); };
    const b = {
      data: d, tri, quad,
      box(x, y, z, w, h, dp, col, g) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - dp / 2, z1 = z + dp / 2, top = shade(col, 1.15);
        quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, g); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, g); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, g); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(col, 0.85), g); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(col, 0.85), g); },
      disc(x, y, z, r, col, seg, g) { seg = seg || 18; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], col, g); } },
      cyl(x, y, z, r, h, col, seg, rt, g) { seg = seg || 10; rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; const p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; quad(p1, p0, q0, q1, col, g); tri([x, y + h, z], q1, q0, shade(col, 1.15), g); } },
      seg(a, bb, wd, y, col, g) { const dx = bb[0] - a[0], dz = bb[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * wd / 2, nz = dx / l * wd / 2; quad([a[0] + nx, y, a[1] + nz], [bb[0] + nx, y, bb[1] + nz], [bb[0] - nx, y, bb[1] - nz], [a[0] - nx, y, a[1] - nz], col, g); }
    };
    return b;
  }
  // ear clipping for the water polygons
  function earcut(pts) {
    const idx = pts.map((p, i) => i), out = []; let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const ccw = area > 0, conv = (a, b, c) => { const z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return ccw ? z > 0 : z < 0; };
    const inside = (p, a, b, c) => { const s = (u, v, w) => (u[0] - w[0]) * (v[1] - w[1]) - (v[0] - w[0]) * (u[1] - w[1]); const d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
    let guard = 0;
    while (idx.length > 3 && guard++ < 500) { let cut = false; for (let i = 0; i < idx.length; i++) { const a = pts[idx[(i + idx.length - 1) % idx.length]], b = pts[idx[i]], c = pts[idx[(i + 1) % idx.length]]; if (!conv(a, b, c)) continue; if (idx.some(j => j !== idx[i] && j !== idx[(i + idx.length - 1) % idx.length] && j !== idx[(i + 1) % idx.length] && inside(pts[j], a, b, c))) continue; out.push([a, b, c]); idx.splice(i, 1); cut = true; break; } if (!cut) break; }
    if (idx.length === 3) out.push(idx.map(i => pts[i]));
    return out;
  }
  const S3 = 0.12;   // map units (0-100) to world units
  const W = (x, y) => [(x - 50) * S3, (y - 50) * S3];

  function Renderer(canvas, hooks) {
    const gl = canvas.getContext('webgl', { antialias: true }) || canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('no webgl');
    const vs = `attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute float g;uniform mat4 VP;uniform float t;varying vec3 vc;varying float vg;varying float vl;
      void main(){vec3 q=p;gl_Position=VP*vec4(q,1.0);vc=c;vg=g;vl=max(dot(n,normalize(vec3(-0.4,1.0,0.5))),0.0);}`;
    const fs = `precision mediump float;varying vec3 vc;varying float vg;varying float vl;uniform float t;
      void main(){vec3 col=vc*(0.38+0.72*vl);if(vg>0.5){float f=0.75+0.25*sin(t*9.0+gl_FragCoord.x*0.05);col=vc*f*1.25;}gl_FragColor=vec4(col,1.0);}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pg); gl.useProgram(pg);
    const loc = { p: gl.getAttribLocation(pg, 'p'), n: gl.getAttribLocation(pg, 'n'), c: gl.getAttribLocation(pg, 'c'), g: gl.getAttribLocation(pg, 'g'), VP: gl.getUniformLocation(pg, 'VP'), t: gl.getUniformLocation(pg, 't') };
    const buf = gl.createBuffer(); let count = 0;
    gl.enable(gl.DEPTH_TEST);
    const cam = { yaw: 0.35, pitch: 0.95, dist: 15 };
    let spaces = [], stopped = false, dirty = true, VPm = null;
    const E = root.LS, R = E && E.R(), A = root.LSArt;
    function build(st, c, view) {
      const C = E.CITY(st, c), cs = st.cities[c], b = Builder();
      // the table and the ground
      b.box(0, -0.6, 0, 14.4, 0.6, 14.4, [0.06, 0.08, 0.11]);
      b.box(0, 0, 0, 12.6, 0.015, 12.6, shade(hex(C.ground || '#55604a'), cs.dark ? 0.4 : 0.8));
      for (const poly of C.water || []) for (const t of earcut(poly)) { const P = t.map(q => { const [x, z] = W(q[0], q[1]); return [x, 0.025, z]; }); b.tri(P[0], P[2], P[1], [0.12, 0.25, 0.4]); b.tri(P[0], P[1], P[2], [0.12, 0.25, 0.4]); }
      C.edges.forEach((e, i) => { const a = C.spaces[e.a], bb = C.spaces[e.b], cut = cs.cut[i]; b.seg(W(a.x, a.y), W(bb.x, bb.y), e.t === 'road' ? 0.26 : 0.14, 0.04, cut ? [0.45, 0.16, 0.12] : e.t === 'tunnel' ? [0.35, 0.27, 0.2] : e.t === 'ferry' ? [0.3, 0.55, 0.75] : [0.62, 0.6, 0.55]); });
      // walls across roads: a pale ridged wall over the middle of the road, edged in its builder's mark colour
      (cs.wall || []).forEach((o, i) => { if (o == null) return; const e = C.edges[i], a = C.spaces[e.a], bb = C.spaces[e.b], lerp = t => [a.x + (bb.x - a.x) * t, a.y + (bb.y - a.y) * t]; const p0 = W(...lerp(0.34)), p1 = W(...lerp(0.66)); b.seg(p0, p1, 0.3, 0.42, [0.86, 0.81, 0.68]); b.seg(p0, p1, 0.34, 0.05, hex(markCol(st, o)), 1); });
      spaces = [];
      C.spaces.forEach((p, x) => {
        const [wx, wz] = W(p.x, p.y), sp = cs.sp[x], t = sp.t;
        spaces.push({ x, P: [wx, 0.1, wz] });
        const own = sp.own === 0 ? hex('#1d4f7a') : sp.own != null ? shade(hex(markCol(st, sp.own)), 0.5) : [0.2, 0.22, 0.27];
        b.cyl(wx, 0.03, wz, 0.66, 0.06, own, 20);
        const h = (p.h || 0.5) * 1.6;
        if (t === 'rubble') { for (let k = 0; k < 7; k++) b.box(wx + Math.cos(k * 2.1) * 0.3, 0.09, wz + Math.sin(k * 1.7) * 0.3, 0.16 + (k % 3) * 0.05, 0.08 + (k % 2) * 0.08, 0.16, [0.42, 0.36, 0.3]); }
        else if (t === 'fire') { b.box(wx, 0.09, wz, 0.5, h * 0.5, 0.5, [0.95, 0.42, 0.12], 1); b.box(wx + 0.12, 0.09, wz - 0.1, 0.22, h * 0.8, 0.22, [1, 0.7, 0.2], 1); }
        else if (t === 'shell' && sp.tc === 'stripped') { const tc = [0.25, 0.5, 0.47]; for (const ox of [-0.24, 0.24]) for (const oz of [-0.24, 0.24]) b.box(wx + ox, 0.09, wz + oz, 0.05, h * 0.55, 0.05, tc); b.box(wx, 0.09 + h * 0.55, wz - 0.24, 0.53, 0.04, 0.04, tc); b.box(wx, 0.09 + h * 0.55, wz + 0.24, 0.53, 0.04, 0.04, tc); }
        else if (t === 'spire') {
          // the Spire, stage by stage (salvage delivered): a stepped tower of teal plates, a beacon on top when finished
          const st2 = sp.go != null ? E.spireStage(st, sp.go) : 0, tc = hex('#3fb6a8');
          b.box(wx, 0.09, wz, 0.9, 0.08, 0.9, shade(tc, 0.5));
          for (let k = 0; k < 4; k++) { const w2 = 0.62 - k * 0.12, y = 0.17 + k * 0.42; if (k < st2) b.box(wx, y, wz, w2, 0.42, w2, shade(tc, 0.8 + k * 0.1), 0); else { for (const ox of [-1, 1]) for (const oz of [-1, 1]) b.box(wx + ox * w2 / 2, y, wz + oz * w2 / 2, 0.03, 0.42, 0.03, [0.5, 0.55, 0.55]); } }
          if (st2 >= 4) { b.cyl(wx, 1.85, wz, 0.08, 0.6, [0.8, 1, 0.95], 6, 0, 1); }
        }
        else if (t === 'nest') { const gc = [0.5, 0.68, 0.2]; for (let k = 0; k < 5; k++) b.cyl(wx + Math.cos(k * 1.3) * 0.26, 0.09, wz + Math.sin(k * 1.3) * 0.26, 0.17, 0.22 + (k % 2) * 0.1, gc, 7, 0.05); b.cyl(wx, 0.09, wz, 0.22, 0.4, [0.7, 0.9, 0.35], 7, 0.08, 1); }
        else if (t === 'scorched') { b.disc(wx, 0.095, wz, 0.55, [0.08, 0.06, 0.05]); for (let k = 0; k < 4; k++) b.box(wx + Math.cos(k * 1.9) * 0.3, 0.1, wz + Math.sin(k * 1.9) * 0.3, 0.05, 0.03, 0.05, [0.9, 0.35, 0.1], 1); }
        else if (t === 'wired') { const wc = [0.37, 0.82, 1]; b.box(wx, 0.09, wz, 0.45, h * 0.6, 0.45, [0.2, 0.3, 0.36]); for (const [ax, az, bx2, bz2] of [[-0.5, -0.5, 0.5, -0.5], [0.5, -0.5, 0.5, 0.5], [-0.5, 0.5, 0.5, 0.5], [-0.5, -0.5, -0.5, 0.5]]) b.seg([wx + ax, wz + az], [wx + bx2, wz + bz2], 0.04, 0.1, wc, 1); b.box(wx, 0.09 + h * 0.6, wz, 0.1, 0.1, 0.1, [0.9, 0.97, 1], 1); }
        else if (t === 'shell') { b.box(wx - 0.22, 0.09, wz, 0.06, h * 0.5, 0.5, [0.35, 0.36, 0.38]); b.box(wx + 0.22, 0.09, wz, 0.06, h * 0.5, 0.5, [0.35, 0.36, 0.38]); b.box(wx, 0.09, wz - 0.22, 0.5, h * 0.4, 0.06, [0.33, 0.34, 0.36]); }
        else if (t === 'caved') { b.disc(wx, 0.1, wz, 0.32, [0.05, 0.05, 0.06]); }
        else if (t === 'pod') {
          // a cluster pod: glossy orbs grown onto the building, glowing faintly while someone is held inside
          const full = (st.caps || []).some(k => k.c === c && k.at === x), pc = [0.66, 0.2, 0.43];
          b.box(wx, 0.09, wz, 0.42, h * 0.45, 0.42, [0.35, 0.33, 0.38]);
          for (let k = 0; k < 7; k++) { const a = k * 0.9, r = k < 6 ? 0.3 : 0, ox = Math.cos(a) * r, oz = Math.sin(a) * r, y = 0.09 + h * 0.45 + (k === 6 ? 0.18 : (k % 2) * 0.1); b.cyl(wx + ox, y, wz + oz, 0.13, 0.12, shade(pc, 1.1), 8, 0.16, full ? 1 : 0); b.cyl(wx + ox, y + 0.12, wz + oz, 0.16, 0.12, shade(pc, 1.3), 8, 0.02, full ? 1 : 0); }
        }
        else if (t === 'growth') { const gc = hex(sp.go != null ? markCol(st, sp.go) : '#8a6cff'); for (let k = 0; k < 6; k++) b.cyl(wx + Math.cos(k) * 0.28, 0.09, wz + Math.sin(k * 1.3) * 0.28, 0.06, 0.25 + (k % 3) * 0.15, gc, 5, 0, 1); }
        else {
          const kind = p.kind;
          if (kind === 'big') { b.box(wx, 0.09, wz, 0.5, h, 0.5, [0.55, 0.6, 0.68]); b.box(wx + 0.25, 0.09, wz + 0.2, 0.28, h * 0.6, 0.28, [0.5, 0.55, 0.62]); }
          else if (kind === 'hood') { for (let k = 0; k < 4; k++) { const ox = (k % 2 - 0.5) * 0.45, oz = (Math.floor(k / 2) - 0.5) * 0.45; b.box(wx + ox, 0.09, wz + oz, 0.24, 0.18, 0.24, [0.7, 0.6, 0.48]); b.cyl(wx + ox, 0.27, wz + oz, 0.17, 0.12, [0.55, 0.25, 0.2], 4, 0); } }
          else if (kind === 'strong') { for (const [ox, oz, w2, d2] of [[0, -0.3, 0.7, 0.1], [0, 0.3, 0.7, 0.1], [-0.3, 0, 0.1, 0.7], [0.3, 0, 0.1, 0.7]]) b.box(wx + ox, 0.09, wz + oz, w2, 0.26, d2, [0.5, 0.48, 0.42]); b.box(wx, 0.09, wz, 0.24, 0.38, 0.24, [0.45, 0.43, 0.38]); }
          else if (kind === 'under') { b.box(wx, 0.09, wz, 0.5, 0.1, 0.34, [0.3, 0.3, 0.34]); b.box(wx, 0.09, wz - 0.17, 0.5, 0.2, 0.04, [0.22, 0.22, 0.26]); }
          else if (kind === 'relay') { if (cs.tower !== 'gone') { b.cyl(wx, 0.09, wz, 0.18, 1.7, [0.7, 0.72, 0.75], 4, 0.03); b.box(wx, 1.6, wz, 0.08, 0.08, 0.08, [1, 0.3, 0.2], 1); } else b.box(wx, 0.09, wz, 0.4, 0.08, 0.1, [0.4, 0.4, 0.42]); }
          else if (kind === 'gate') { b.box(wx, 0.09, wz, 0.66, 0.12, 0.3, [0.45, 0.45, 0.42]); b.box(wx + 0.25, 0.09, wz, 0.16, 0.36, 0.3, [0.55, 0.5, 0.35]); }
          if (t === 'pen') { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.box(wx + Math.cos(a) * 0.5, 0.09, wz + Math.sin(a) * 0.5, 0.05, 0.34, 0.05, [0.88, 0.57, 0.23]); } }
        }
        if (sp.bar) b.box(wx - 0.45, 0.09, wz + 0.45, 0.3, 0.12, 0.06, [0.95, 0.75, 0.2]);
      });
      // salvage haulers: a flatbed with crates, beside the space
      for (const hh of st.hauls || []) if (hh.c === c) { const p = C.spaces[hh.at], [wx, wz] = W(p.x, p.y); b.box(wx - 0.55, 0.06, wz + 0.6, 0.5, 0.12, 0.28, [0.15, 0.3, 0.3]); for (let k = 0; k < Math.min(3, hh.n); k++) b.box(wx - 0.7 + k * 0.16, 0.18, wz + 0.6, 0.13, 0.13, 0.2, [0.25, 0.71, 0.66]); }
      // units: a small piece per unit, up to 6 a group, around the space
      const groups = new Map();
      const add = (o, k, at, n, col) => { const key = o + ':' + k + ':' + at; const g = groups.get(key) || { o, k, at, n: 0, col }; g.n += n; groups.set(key, g); };
      for (const u of st.u) if (u.c === c) add(u.hj ? 'j' + u.o : u.o, u.k, u.at, 1, u.o === 0 || u.hj ? '#4fb3ff' : markCol(st, u.o));
      if (view && view.vault && st.seats[view.viewer] && st.seats[view.viewer].hidden && st.seats[view.viewer].c === c) for (const q of view.vault.units) add(view.viewer, q.k, q.at, 1, '#c7b8ff');
      const seen = cs.seen; if (seen && seen.r === st.round && view.viewer !== seen.s) for (const at in seen.at) for (const v of seen.at[at]) add(seen.s, v[0], +at, 1, '#c7b8ff');
      const per = {};
      for (const g of groups.values()) {
        const p = C.spaces[g.at], [wx, wz] = W(p.x, p.y), i = per[g.at] = (per[g.at] || 0) + 1, ang = i * 1.9 + (g.o === 0 ? 0 : Math.PI), col = hex(g.col);
        const bx = wx + Math.cos(ang) * 0.95, bz = wz + Math.sin(ang) * 0.95;
        b.cyl(bx, 0.03, bz, 0.34, 0.03, shade(col, 0.45), 12);
        for (let j = 0; j < Math.min(6, g.n); j++) { const ox = (j % 3 - 1) * 0.22, oz = (Math.floor(j / 3) - 0.5) * 0.22; const y = g.k === 'f' ? 0.7 : 0.06;
          if (g.k === 'g') { b.cyl(bx + ox, y, bz + oz, 0.09, 0.3, col, 6); b.cyl(bx + ox, y + 0.3, bz + oz, 0.075, 0.08, shade(col, 1.3), 6); }
          else if (g.k === 'h') { b.box(bx + ox, y, bz + oz, 0.22, 0.16, 0.15, col); b.box(bx + ox, y + 0.16, bz + oz, 0.08, 0.05, 0.08, shade(col, 1.2)); }
          else { b.box(bx + ox, y, bz + oz, 0.28, 0.04, 0.09, col); b.box(bx + ox, y, bz + oz, 0.06, 0.04, 0.28, shade(col, 0.8)); }
          if (String(g.o)[0] === 'j') b.box(bx + ox, y + (g.k === 'h' ? 0.26 : g.k === 'f' ? 0.08 : 0.42), bz + oz, 0.07, 0.07, 0.07, [0.9, 0.97, 1], 1); }
      }
      const arr = new Float32Array(b.data); count = arr.length / 10;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      dirty = true;
    }
    function markCol(st, s) { const m = R.MARKS.sig.find(q => q.id === st.seats[s].mark.sig); return m ? m.col : '#b9b0a2'; }
    function resize() { const r = canvas.getBoundingClientRect(), dpr = Math.min(2, root.devicePixelRatio || 1); canvas.width = Math.max(2, r.width * dpr); canvas.height = Math.max(2, r.height * dpr); dirty = true; }
    function draw(now) {
      if (stopped) return;
      if (canvas.offsetParent !== null) {
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.03, 0.05, 0.08, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const e = [Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, Math.sin(cam.pitch) * cam.dist, Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist];
        VPm = M.mul(M.persp(0.8, canvas.width / canvas.height, 0.3, 80), M.look(e, [0, 0, 0], [0, 1, 0]));
        gl.uniformMatrix4fv(loc.VP, false, new Float32Array(VPm)); gl.uniform1f(loc.t, now / 1000);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        const F = 40; gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, F, 0); gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, F, 12); gl.enableVertexAttribArray(loc.c); gl.vertexAttribPointer(loc.c, 3, gl.FLOAT, false, F, 24); gl.enableVertexAttribArray(loc.g); gl.vertexAttribPointer(loc.g, 1, gl.FLOAT, false, F, 36);
        if (count) gl.drawArrays(gl.TRIANGLES, 0, count);
      }
      setTimeout(() => requestAnimationFrame(draw), 33);
    }
    // turning, zooming, tapping
    const pts = new Map(); let moved = 0, pinch0 = null;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.dist }; } });
    canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; cam.dist = Math.max(6, Math.min(30, pinch0.dist * pinch0.d / Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])))); } else if (pts.size === 1) { cam.yaw -= dx * 0.008; cam.pitch = Math.max(0.3, Math.min(1.45, cam.pitch + dy * 0.006)); } });
    const up = e => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (was && moved < 8 && hooks && hooks.tap) { const x = pickAt(e); if (x != null) hooks.tap(x); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => pts.delete(e.pointerId));
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(6, Math.min(30, cam.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
    function project(P) { if (!VPm) return null; const m = VPm, x = m[0] * P[0] + m[4] * P[1] + m[8] * P[2] + m[12], y = m[1] * P[0] + m[5] * P[1] + m[9] * P[2] + m[13], w = m[3] * P[0] + m[7] * P[1] + m[11] * P[2] + m[15]; if (w <= 0) return null; const r = canvas.getBoundingClientRect(); return [(x / w * 0.5 + 0.5) * r.width, (1 - (y / w * 0.5 + 0.5)) * r.height]; }
    function pickAt(e) { const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let best = null, bd = 40; for (const s of spaces) { const q = project(s.P); if (!q) continue; const d = Math.hypot(q[0] - px, q[1] - py); if (d < bd) { bd = d; best = s.x; } } return best; }
    // short labels over the canvas: each space's name, and what it has become
    const lab = root.document.createElement('div'); lab.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
    canvas.parentNode.insertBefore(lab, canvas.nextSibling);
    let labels = [];
    function placeLabels() {
      if (stopped) return; const vis = canvas.offsetParent !== null && !canvas.classList.contains('hidden'); lab.style.display = vis ? '' : 'none';
      if (vis) { const cr = canvas.getBoundingClientRect(), pr = canvas.parentNode.getBoundingClientRect(); labels.forEach((L, i) => { const q = project(L.P); const e = lab.children[i]; if (!e) return; if (!q) { e.style.display = 'none'; return; } e.style.display = ''; e.style.left = (q[0] + cr.left - pr.left) + 'px'; e.style.top = (q[1] + cr.top - pr.top + 14) + 'px'; }); }
      setTimeout(placeLabels, 120);
    }
    function setLabels(list) { labels = list; lab.innerHTML = list.map(L => `<div style="position:absolute;transform:translate(-50%,0);font:700 11px Barlow Condensed,sans-serif;color:#e8eef6;text-shadow:0 1px 2px #000,0 0 3px #000;white-space:nowrap;text-align:center">${L.t}${L.sub ? `<br><span style="color:#ffd27a">${L.sub}</span>` : ''}</div>`).join(''); }
    resize(); requestAnimationFrame(draw); placeLabels();
    return { set(st, c, view) { build(st, c, view); if (view && view.labels) setLabels(spaces.map(s2 => Object.assign({ P: [s2.P[0], 0.6, s2.P[2]] }, view.labels[s2.x] || { t: '' }))); }, resize, stop() { stopped = true; lab.remove(); }, project, _spaces: () => spaces };
  }
  root.LSRender3D = { Renderer };
})(typeof window !== 'undefined' ? window : globalThis);
