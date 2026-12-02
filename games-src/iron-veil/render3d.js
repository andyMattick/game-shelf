/* Iron Veil: the battlefield in 3D (WebGL 1, no libraries).
 * A general's campaign table in a field tent: a walnut tray with brass inlay on a planked table, a grass field of
 * raised turf tiles, sunken lakes with rippling water and stones, and enamel-and-steel rank blocks on steel plinths.
 * Every block faces its owner. Its faces and top show the rank only to a viewer who is allowed to know it (the same
 * IV.knows rule as the flat renderer); everyone else sees the veil crest. Moves, fights, bombs, powers and knock-outs
 * replay from st.fxq. Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan; drag one of your
 * blocks to move it. Taps are ray-picked against the blocks and the field, so they land right from any angle.
 * Labels, badges, move markers and effects are drawn on a 2D layer on top. Same API as the flat renderer in
 * render.js, which stays as the fallback when WebGL isn't available (or with ?flat=1). */
(function (root) {
  'use strict';
  const IV = root.IV, RND = root.IVRender, TAU = Math.PI * 2;
  if (!RND || !IV) return;
  const Flat = RND.Renderer;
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
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  // a geometry builder: flat-shaded triangles, 9 floats a vertex (position, normal, colour or uv)
  function Builder() {
    const d = [], stack = [M.id()], top = () => stack[stack.length - 1];
    const b = {
      data: d, push(m) { stack.push(M.mul(top(), m)); return b; }, pop() { stack.pop(); return b; },
      tri(a, bb, c, col, c2, c3) { const m = top(), A = M.ap(m, a), B = M.ap(m, bb), C = M.ap(m, c), n = norm(cross(sub(B, A), sub(C, A))); d.push(A[0], A[1], A[2], n[0], n[1], n[2], col[0], col[1], col[2], B[0], B[1], B[2], n[0], n[1], n[2], (c2 || col)[0], (c2 || col)[1], (c2 || col)[2], C[0], C[1], C[2], n[0], n[1], n[2], (c3 || col)[0], (c3 || col)[1], (c3 || col)[2]); },
      quad(a, bb, c, dd, col, c2) { b.tri(a, bb, c, col, c2 ? col : null, c2); b.tri(a, c, dd, col, c2, c2 ? c2 : null); },
      // a quad with its own uv at each corner (textured)
      uvquad(a, bb, c, dd, ua, ub, uc, ud) { b.tri(a, bb, c, ua.concat(0), ub.concat(0), uc.concat(0)); b.tri(a, c, dd, ua.concat(0), uc.concat(0), ud.concat(0)); },
      box(x, y, z, w, h, dp, col, ct) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - dp / 2, z1 = z + dp / 2; ct = ct || shade(col, 1.08); b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], ct); b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col); b.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col); b.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col); },
      frus(x, y, z, w, h, dp, tw, td, col, ct) { const P = (sx, sy, sz) => [x + sx, y + sy, z + sz], a = [P(-w / 2, 0, dp / 2), P(w / 2, 0, dp / 2), P(w / 2, 0, -dp / 2), P(-w / 2, 0, -dp / 2)], c = [P(-tw / 2, h, td / 2), P(tw / 2, h, td / 2), P(tw / 2, h, -td / 2), P(-tw / 2, h, -td / 2)]; for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; b.quad(a[k], a[k1], c[k1], c[k], col); } b.quad(c[0], c[1], c[2], c[3], ct || shade(col, 1.08)); },
      cyl(x, y, z, r, h, seg, col, rt, ct) { rt = rt == null ? r : rt; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], q0 = [x + Math.cos(a0) * rt, y + h, z + Math.sin(a0) * rt], q1 = [x + Math.cos(a1) * rt, y + h, z + Math.sin(a1) * rt]; if (rt > 0) { b.quad(p1, p0, q0, q1, col); if (ct !== false) b.tri([x, y + h, z], q1, q0, ct || shade(col, 1.1)); } else b.tri(p1, p0, q0, col); } },
      ball(x, y, z, r, col, seg, rings) { seg = seg || 6; const R = rings || 4, P = (t, a) => [x + Math.sin(t) * Math.cos(a) * r, y + Math.cos(t) * r, z + Math.sin(t) * Math.sin(a) * r]; for (let i = 0; i < R; i++) { const t0 = i / R * Math.PI, t1 = (i + 1) / R * Math.PI; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; if (i === 0) b.tri(P(t0, a0), P(t1, a1), P(t1, a0), col); else if (i === R - 1) b.tri(P(t0, a0), P(t0, a1), P(t1, a0), col); else b.quad(P(t0, a0), P(t0, a1), P(t1, a1), P(t1, a0), col); } } }
    };
    return b;
  }
  const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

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
      vec3 amb = mix(vec3(0.30, 0.26, 0.22), vec3(0.50, 0.52, 0.56), hemi);
      return c * (amb + vec3(1.0, 0.90, 0.74) * 0.92 * d); }
    vec3 grade(vec3 col, vec3 w){ float f = clamp((distance(w, uEye) - uFogN) / (uFogF - uFogN), 0.0, 1.0); col = mix(col, uFogC, f * 0.85);
      float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, 1.08); return col * vec3(1.03, 1.0, 0.95); }`;
  const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; uniform mat4 uVP; uniform mat4 uM;
    varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ vec4 w = uM * vec4(aP, 1.0); vW = w.xyz; vN = (uM * vec4(aN, 0.0)).xyz; vC = aC; gl_Position = uVP * w; }`;
  const FS_O = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW; uniform vec4 uTint; uniform float uUnlit; uniform float uMat; uniform float uSpec;
    uniform sampler2D uTex; uniform float uTexOn;
    void main(){ vec3 c = vC; float a = uTint.a;
      if (uTexOn > 0.5) { vec4 tx = texture2D(uTex, vC.xy); c = tx.rgb; a *= tx.a; if (a < 0.02) discard; }
      if (uUnlit > 0.0) { gl_FragColor = vec4(c * uTint.rgb, a); return; }
      vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec2 p = vW.xz;
      if (uMat > 0.5 && uMat < 1.5) {
        c *= 0.84 + 0.18 * vnoise(p * 6.0) + 0.10 * vnoise(p * 29.0);
        float blade = smoothstep(0.62, 1.0, vnoise(p * vec2(70.0, 110.0))); c = mix(c, c * 1.3 + vec3(0.03, 0.05, 0.0), blade * 0.4);
        float clover = smoothstep(0.7, 0.9, vnoise(p * 3.1 + 11.0)); c = mix(c, c * vec3(0.92, 1.05, 0.85), clover * 0.35);
      } else if (uMat > 1.5 && uMat < 2.5) {
        vec2 q = abs(n.x) > 0.5 ? vec2(vW.z, vW.y) : vec2(vW.x, vW.z + vW.y);
        float g = vnoise(vec2(q.x * 0.6, q.y * 6.0)); float ring = sin(q.y * 11.0 + g * 5.0) * 0.5 + 0.5;
        c *= 0.80 + 0.2 * ring + 0.07 * vnoise(q * vec2(3.0, 40.0));
      }
      vec3 col = lit(c, n);
      vec3 v = normalize(uEye - vW); vec3 h = normalize(uLight + v);
      col += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 12.0 + uSpec * 60.0) * uSpec;
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); col += vec3(0.95, 0.85, 0.65) * rim * 0.07;
      col *= uTint.rgb; gl_FragColor = vec4(grade(col, vW), a); }`;
  const FS_W = PREC + COMMON + `varying vec3 vC; varying vec3 vN; varying vec3 vW;
    void main(){ float t = uTime; vec2 p = vW.xz;
      float nx = (vnoise(p * 3.2 + vec2(t * 0.35, t * 0.12)) - vnoise(p * 3.7 + vec2(-t * 0.2, t * 0.28) + 7.0)) * 0.2;
      float nz = (vnoise(p * 3.5 + vec2(-t * 0.25, t * 0.16) + 3.0) - vnoise(p * 3.1 + vec2(t * 0.22, -t * 0.3) + 11.0)) * 0.2;
      vec3 n = normalize(vec3(nx, 1.0, nz));
      vec2 e = abs(fract(p + 0.5) - 0.5); float edge = vC.x;
      vec3 deep = vec3(0.05, 0.22, 0.33), shallow = vec3(0.20, 0.50, 0.56);
      vec3 c = mix(deep, shallow, 0.35 + 0.3 * vnoise(p * 1.5 + t * 0.05));
      vec3 v = normalize(uEye - vW); float d = max(dot(n, uLight), 0.0);
      vec3 col = c * (0.62 + 0.45 * d);
      vec3 hv = normalize(uLight + v); col += vec3(1.0, 0.94, 0.8) * pow(max(dot(n, hv), 0.0), 140.0) * 0.9;
      float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0); col = mix(col, vec3(0.70, 0.78, 0.80), fr * 0.35);
      gl_FragColor = vec4(grade(col, vW), 0.86); }`;

  function webglOK() {
    try { if (/[?&]flat=1/.test(root.location ? root.location.search : '')) return false; const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; }
  }

  // ---------- block faces as textures ----------
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const BIG = { 0: '⚑', 1: '👁', 11: '✹' };
  // the top of a block: a narrow enamel plate with the rank (or the veil's V)
  const topCache = new Map();
  function topFace(col, rank, known) {
    const key = col.name + ':' + (known ? rank : -1);
    if (topCache.has(key)) return topCache.get(key);
    const W = 256, H = 128, c = mk(W, H), g = c.getContext('2d');
    const rim = g.createLinearGradient(0, 0, W, H); rim.addColorStop(0, '#f4f1e8'); rim.addColorStop(0.5, '#8d8f94'); rim.addColorStop(1, '#3c3e44');
    g.fillStyle = rim; g.fillRect(0, 0, W, H);
    const en = g.createLinearGradient(0, 0, 0, H); en.addColorStop(0, col.light); en.addColorStop(0.25, col.main); en.addColorStop(1, col.dark);
    g.fillStyle = en; g.fillRect(8, 8, W - 16, H - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col.metal; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 6;
    if (!known) { g.font = '900 78px "Cinzel", Georgia, serif'; g.strokeText('V', W / 2, H / 2 + 4); g.fillText('V', W / 2, H / 2 + 4); }
    else if (BIG[rank]) { g.font = `900 ${rank === 1 ? 70 : 86}px Georgia, serif`; g.strokeText(BIG[rank], W / 2, H / 2 + 4); g.fillText(BIG[rank], W / 2, H / 2 + 4); }
    else { g.font = '900 92px "Cinzel", Georgia, serif'; g.strokeText(String(rank), W / 2, H / 2 + 6); g.fillText(String(rank), W / 2, H / 2 + 6); }
    topCache.set(key, c); return c;
  }

  function Renderer3D(canvas, hooks) {
    const stage = canvas.parentElement;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl', { antialias: true, alpha: true, stencil: true, premultipliedAlpha: false });
    if (!gl) throw new Error('no webgl');
    const ov = document.createElement('canvas'); ov.id = 'cvOverlay'; ov.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    stage.insertBefore(ov, canvas.nextSibling); canvas.style.pointerEvents = 'none';
    stage.style.background = 'radial-gradient(ellipse 120% 90% at 50% 38%, #5a4c38 0%, #342b20 48%, #15110c 100%)';
    const ctx = ov.getContext('2d');
    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + gl.getProgramInfoLog(p));
      const A = { p: gl.getAttribLocation(p, 'aP'), n: gl.getAttribLocation(p, 'aN'), c: gl.getAttribLocation(p, 'aC') }, U = {};
      for (const k of ['uVP', 'uM', 'uTime', 'uLight', 'uEye', 'uFogC', 'uTint', 'uUnlit', 'uFogN', 'uFogF', 'uMat', 'uSpec', 'uTex', 'uTexOn']) U[k] = gl.getUniformLocation(p, k);
      return { p, A, U };
    }
    const PO = program(VS, FS_O), PW = program(VS, FS_W);
    let curP = null;
    const use = P => { if (curP === P) return; gl.useProgram(P.p); for (const k of ['p', 'n', 'c']) if (P.A[k] >= 0) gl.enableVertexAttribArray(P.A[k]); curP = P; frameUniforms(P); };
    const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    const mesh = data => ({ buf: buf(new Float32Array(data)), n: data.length / 9 });
    const models = {}; const model = (k, fn) => models[k] || (models[k] = mesh(fn()));
    function draw(m, mm, tint, opt) {
      if (!m || !m.n) return; opt = opt || {}; const P = opt.water ? PW : PO; use(P); const U = P.U, A = P.A;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 36, 0); if (A.n >= 0) gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 36, 12); if (A.c >= 0) gl.vertexAttribPointer(A.c, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(U.uM, false, mm || M.id());
      if (!opt.water) {
        gl.uniform4fv(U.uTint, tint || [1, 1, 1, 1]); gl.uniform1f(U.uUnlit, opt.unlit ? 1 : 0); gl.uniform1f(U.uMat, opt.mat || 0); gl.uniform1f(U.uSpec, opt.spec || 0);
        gl.uniform1f(U.uTexOn, opt.tex ? 1 : 0); if (opt.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, opt.tex); gl.uniform1i(U.uTex, 0); }
      }
      gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    // textures: face canvases are redrawn into a power-of-two canvas so they can be mipmapped (crisp at any angle)
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    const texCache = new Map();
    function texFrom(key, src, W, H) {
      if (texCache.has(key)) return texCache.get(key);
      const c = mk(W, H); c.getContext('2d').drawImage(src, 0, 0, W, H);
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      texCache.set(key, tx); return tx;
    }
    // hidden ranks: the rank is only ever passed on when the viewer knows it; otherwise the veil (-1) is drawn
    const faceTex = (col, rank, known) => texFrom('f:' + col.name + ':' + (known ? rank : -1), RND.face(col, known ? rank : -1, known), 256, 256);
    const topTex = (col, rank, known) => texFrom('t:' + col.name + ':' + (known ? rank : -1), topFace(col, known ? rank : -1, known), 256, 128);

    const LIGHT = norm([-0.45, 0.85, 0.42]);
    let vw = 1, vh = 1, dpr = 1, st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0, shake = 0, flashA = 0;
    const queue = []; let cur = null; const over = {}, parts = [], labels = [];
    const clone = o => JSON.parse(JSON.stringify(o));
    const PITCH = [0.6, 0.98, 1.4];
    let angle = 1; try { const a = localStorage.getItem('iv:view'); if (a != null && +a >= 0 && +a <= 2) angle = +a; } catch (e) { /* storage blocked */ }
    const cam = { yaw: 0, pitch: PITCH[angle], dist: 16, tx: 0, tz: 0, ty: { yaw: 0, pitch: PITCH[angle], dist: 16, tx: 0, tz: 0 }, minD: 4, maxD: 40, touched: false };
    let VP = M.id(), eye = [0, 10, 10], center = [0, 0, 0], faced = null; const fovy = 0.62;

    // ---------- the field (built once per field size) ----------
    let F = null, scene = null, sceneN = 0;
    const W2 = () => F.W / 2, H2 = () => F.H / 2;
    const cellXY = i => [i % F.W, Math.floor(i / F.W)];
    const wpos = (u, v) => [u - F.W / 2 + 0.5, v - F.H / 2 + 0.5]; // grid (col,row) -> world x,z
    const homeDir = pid => { let x = 0, z = 0; const cells = IV.homeCells(F, pid); for (const i of cells) { const [c, r] = cellXY(i), w = wpos(c, r); x += w[0]; z += w[1]; } return [x / cells.length, z / cells.length]; };
    const ownerYaw = pid => { const [x, z] = homeDir(pid); return Math.atan2(x, z); };
    const TABLE_Y = -0.5, RIM = 0.62, RIM_TOP = 0.16;
    function buildScene() {
      const f = F, W = f.W, H = f.H, wood = Builder(), grass = Builder(), plain = Builder(), brass = Builder(), water = Builder();
      const lake = new Set(f.lakes);
      const isValid = (r, c) => r >= 0 && c >= 0 && r < H && c < W && f.valid[r * W + c];
      // the planked table
      const span = Math.max(W, H) / 2 + 14, plank = 1.3;
      for (let z = -span, k = 0; z < span; z += plank, k++) { const col = mix(hex('#3d2817'), hex('#4c331d'), hash2(k, 3)); wood.box(0, TABLE_Y - 0.2, z + plank / 2, span * 2, 0.4, plank - 0.04, col, shade(col, 1.04)); }
      // the walnut tray and its rim, with a brass inlay
      const RW = W / 2 + RIM, RH = H / 2 + RIM, walnut = hex('#5b3a22'), walnutT = hex('#6b4529'), brassC = hex('#c9a23f');
      wood.box(0, (TABLE_Y + RIM_TOP) / 2, -(H / 2 + RIM / 2), W + RIM * 2, RIM_TOP - TABLE_Y, RIM, walnut, walnutT);
      wood.box(0, (TABLE_Y + RIM_TOP) / 2, (H / 2 + RIM / 2), W + RIM * 2, RIM_TOP - TABLE_Y, RIM, walnut, walnutT);
      wood.box(-(W / 2 + RIM / 2), (TABLE_Y + RIM_TOP) / 2, 0, RIM, RIM_TOP - TABLE_Y, H, walnut, walnutT);
      wood.box((W / 2 + RIM / 2), (TABLE_Y + RIM_TOP) / 2, 0, RIM, RIM_TOP - TABLE_Y, H, walnut, walnutT);
      // a moulded foot under the rim
      wood.box(0, TABLE_Y + 0.04, 0, W + RIM * 2 + 0.24, 0.08, H + RIM * 2 + 0.24, shade(walnut, 0.75));
      const inlay = (x, z, w, d) => brass.box(x, RIM_TOP + 0.008, z, w, 0.016, d, brassC);
      inlay(0, -(H / 2 + 0.12), W + 0.3, 0.05); inlay(0, H / 2 + 0.12, W + 0.3, 0.05); inlay(-(W / 2 + 0.12), 0, 0.05, H + 0.3); inlay(W / 2 + 0.12, 0, 0.05, H + 0.3);
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { brass.box(sx * (RW - 0.22), RIM_TOP + 0.012, sz * (RH - 0.22), 0.26, 0.024, 0.26, brassC); brass.cyl(sx * (RW - 0.22), RIM_TOP + 0.024, sz * (RH - 0.22), 0.05, 0.02, 8, shade(brassC, 1.2)); }
      // 4 armies: the corners are walnut blocks, so the field is a plus
      const green = [hex('#52763a'), hex('#5c8141'), hex('#4c6f35'), hex('#58793d')], soil = hex('#3a2b1b');
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const i = r * W + c, [x, z] = wpos(c, r);
        if (!f.valid[i] && !lake.has(i)) { wood.box(x, (TABLE_Y + RIM_TOP) / 2, z, 1.0, RIM_TOP - TABLE_Y, 1.0, walnut, walnutT); continue; }
        if (lake.has(i)) {
          // a sunken basin: a pebbly floor, water on top, stones and reeds round the banks
          plain.box(x, TABLE_Y + 0.07, z, 1, 0.14, 1, hex('#5c5340'));
          water.quad([x - 0.5, -0.16, z + 0.5], [x + 0.5, -0.16, z + 0.5], [x + 0.5, -0.16, z - 0.5], [x - 0.5, -0.16, z - 0.5], [0, 0, 0]);
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (lake.has((r + dr) * W + c + dc) && r + dr >= 0 && r + dr < H && c + dc >= 0 && c + dc < W) continue;
            for (let k = 0; k < 4; k++) { const s = (k + 0.5) / 4 - 0.5 + (hash2(i * 7 + k, dr * 3 + dc) - 0.5) * 0.15, px = x + (dc ? dc * 0.44 : s), pz = z + (dr ? dr * 0.44 : s), rr = 0.05 + hash2(i, k * 5 + dr) * 0.06; plain.ball(px, -0.15, pz, rr, mix(hex('#7c7a70'), hex('#a39d8c'), hash2(k, i)), 6, 3); }
            if (hash2(i, dr * 5 + dc * 11) < 0.6) for (let k = 0; k < 5; k++) { const s = (hash2(i + k, dr + 9) - 0.5) * 0.8, px = x + (dc ? dc * 0.4 : s), pz = z + (dr ? dr * 0.4 : s); plain.push(M.T(px, -0.18, pz)).push(M.Rz((hash2(k, i) - 0.5) * 0.4)).push(M.Rx((hash2(i, k) - 0.5) * 0.4)); plain.cyl(0, 0, 0, 0.012, 0.32 + hash2(k, i + 3) * 0.18, 3, mix(hex('#6f8a3a'), hex('#b1a65a'), hash2(i, k + 1)), 0.003); plain.pop().pop().pop(); }
          }
          continue;
        }
        plain.box(x, (TABLE_Y - 0.08) / 2, z, 1, -0.08 - TABLE_Y, 1, soil, soil);
        const g = mix(green[(r + c) % 2 ? 1 : 0], green[2 + ((r * 3 + c) % 2)], hash2(r, c) * 0.5);
        grass.box(x, -0.045, z, 0.95, 0.09, 0.95, shade(g, 0.8), shade(g, (r + c) % 2 ? 1.0 : 1.08));
        // a few tufts and flowers
        if (hash2(c * 3, r * 5) < 0.18) { const px = x + (hash2(r, c + 9) - 0.5) * 0.7, pz = z + (hash2(r + 4, c) - 0.5) * 0.7; for (let k = 0; k < 3; k++) { plain.push(M.T(px + (k - 1) * 0.03, 0, pz)).push(M.Rz((k - 1) * 0.35)); plain.cyl(0, 0, 0, 0.012, 0.07, 3, shade(g, 0.85), 0); plain.pop().pop(); } if (hash2(r, c) < 0.07) plain.ball(px, 0.07, pz, 0.018, hash2(c, r) < 0.5 ? hex('#efe7c6') : hex('#e3b84a'), 5, 3); }
      }
      // props on the table: a brass compass, an ink pot with a quill, a rolled map, spare dice of steel
      const px = W / 2 + RIM + 1.5, pz = H / 2 - 0.5;
      plain.push(M.T(px, TABLE_Y, pz)); brass.push(M.T(px, TABLE_Y, pz));
      brass.cyl(0, 0, 0, 0.62, 0.1, 24, brassC, null, shade(brassC, 1.1)); plain.cyl(0, 0.1, 0, 0.52, 0.012, 24, hex('#efe6cf'));
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; plain.box(Math.cos(a) * 0.44, 0.115, Math.sin(a) * 0.44, k % 4 ? 0.02 : 0.05, 0.006, 0.02, hex('#3a2c1c')); }
      plain.push(M.T(0, 0.12, 0)).push(M.Ry(0.6)); plain.tri([0, 0, -0.4], [0.06, 0, 0], [-0.06, 0, 0], hex('#b3262f')); plain.tri([0, 0, 0.4], [-0.06, 0, 0], [0.06, 0, 0], hex('#e9e6de')); plain.pop().pop(); brass.cyl(0, 0.12, 0, 0.04, 0.02, 8, brassC);
      plain.pop(); brass.pop();
      const ix = -(W / 2 + RIM + 1.3), iz = H / 2 - 1.6;
      plain.cyl(ix, TABLE_Y, iz, 0.26, 0.34, 10, hex('#1e2a33'), 0.18); plain.cyl(ix, TABLE_Y + 0.34, iz, 0.12, 0.08, 10, hex('#13181d'), 0.12);
      plain.push(M.T(ix + 0.02, TABLE_Y + 0.38, iz)).push(M.Rz(-0.45)).push(M.Rx(0.2)); plain.box(0, 0.4, 0, 0.012, 0.8, 0.012, hex('#e8e2d2')); for (let k = 0; k < 8; k++) plain.box(0.04, 0.45 + k * 0.05, 0, 0.08 - Math.abs(k - 4) * 0.012, 0.045, 0.004, hex('#f4efe2')); plain.pop().pop().pop();
      plain.push(M.T(-(W / 2 + RIM + 1.6), TABLE_Y + 0.16, -(H / 2 - 1.5))).push(M.Ry(0.5)).push(M.Rz(Math.PI / 2)); plain.cyl(0, -0.9, 0, 0.16, 1.8, 12, hex('#e6d9b5'), null, hex('#d4c49a')); plain.cyl(0, -0.05, 0, 0.165, 0.1, 12, hex('#9e2a2a')); plain.pop().pop().pop();
      for (let k = 0; k < 3; k++) { const x = W / 2 + RIM + 1.2 + k * 0.5, z = -(H / 2 - 1.2) + (k % 2) * 0.4; plain.push(M.T(x, TABLE_Y, z)).push(M.Ry(k * 0.7)); plain.box(0, 0.15, 0, 0.3, 0.3, 0.3, hex('#b8bcc4'), hex('#d7dbe2')); plain.pop().pop(); }
      return { wood: mesh(wood.data), grass: mesh(grass.data), plain: mesh(plain.data), brass: mesh(brass.data), water: mesh(water.data) };
    }

    // ---------- models ----------
    const BW = 0.74, BD = 0.38, BH = 0.8, PL = 0.07; // block width, depth, height above the plinth, plinth height
    function blockModel(col) {
      const b = Builder(), main = hex(col.main), dark = hex(col.dark), light = hex(col.light), steel = hex('#9aa0a8');
      b.box(0, PL / 2, 0, BW + 0.06, PL, BD + 0.08, shade(steel, 0.8), steel);
      b.frus(0, PL, 0, BW, BH, BD, BW - 0.04, BD - 0.04, main, mix(light, main, 0.5));
      // steel trim along the top edge
      b.box(0, PL + BH - 0.012, 0, BW - 0.02, 0.024, BD - 0.02, steel);
      // darker side panels so the silhouette reads from any side
      for (const s of [-1, 1]) b.quad([s * (BW / 2 + 0.001), PL + 0.05, BD / 2 - 0.04], [s * (BW / 2 + 0.001), PL + 0.05, -BD / 2 + 0.04], [s * ((BW - 0.04) / 2 + 0.001), PL + BH - 0.05, -BD / 2 + 0.06], [s * ((BW - 0.04) / 2 + 0.001), PL + BH - 0.05, BD / 2 - 0.06], mix(main, dark, 0.45));
      return b.data;
    }
    // both big faces carry the same texture: the owner sees the front, everyone else the back, both drawn for this viewer
    function facesModel() {
      const b = Builder(), y0 = PL + 0.04, y1 = PL + BH - 0.04, zb = BD / 2 + 0.003, zt = (BD - 0.04) / 2 + 0.003, xb = BW / 2 - 0.035, xt = (BW - 0.04) / 2 - 0.035;
      const zAt = y => zb + (zt - zb) * (y - PL) / BH, xAt = y => xb + (xt - xb) * (y - PL) / BH;
      b.uvquad([-xAt(y0), y0, zAt(y0)], [xAt(y0), y0, zAt(y0)], [xAt(y1), y1, zAt(y1)], [-xAt(y1), y1, zAt(y1)], [0, 1], [1, 1], [1, 0], [0, 0]);
      b.uvquad([xAt(y0), y0, -zAt(y0)], [-xAt(y0), y0, -zAt(y0)], [-xAt(y1), y1, -zAt(y1)], [xAt(y1), y1, -zAt(y1)], [0, 1], [1, 1], [1, 0], [0, 0]);
      return b.data;
    }
    function topModel() { const b = Builder(), y = PL + BH + 0.002, x = (BW - 0.04) / 2 - 0.04, z = (BD - 0.04) / 2 - 0.03; b.uvquad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1], [1, 1], [1, 0], [0, 0]); return b.data; }
    function sqModel(s) { const b = Builder(), h = s / 2; b.quad([-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h], [1, 1, 1]); return b.data; }
    function frameModel(s, w) { const b = Builder(), h = s / 2, i = h - w; b.quad([-h, 0, h], [h, 0, h], [h, 0, i], [-h, 0, i], [1, 1, 1]); b.quad([-h, 0, -i], [h, 0, -i], [h, 0, -h], [-h, 0, -h], [1, 1, 1]); b.quad([-h, 0, i], [-i, 0, i], [-i, 0, -i], [-h, 0, -i], [1, 1, 1]); b.quad([i, 0, i], [h, 0, i], [h, 0, -i], [i, 0, -i], [1, 1, 1]); return b.data; }
    function ringModel(r0, r1, dash) { const b = Builder(), n = 40; for (let k = 0; k < n; k++) { if (dash && k % 4 === 3) continue; const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.quad([Math.cos(a0) * r1, 0, Math.sin(a0) * r1], [Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [1, 1, 1]); } return b.data; }
    function discModel() { const b = Builder(), n = 28; for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU; b.tri([0, 0, 0], [Math.cos(a1), 0, Math.sin(a1)], [Math.cos(a0), 0, Math.sin(a0)], [1, 1, 1]); } return b.data; }

    function frameUniforms(P) {
      const U = P.U; gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, t);
      gl.uniform3fv(U.uFogC, [0.23, 0.19, 0.14]); gl.uniform1f(U.uFogN, cam.dist * 1.05); gl.uniform1f(U.uFogF, cam.dist * 2.4);
    }
    // ---------- camera ----------
    function resize() {
      const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height);
      for (const c of [canvas, ov]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); } gl.viewport(0, 0, canvas.width, canvas.height); vignette = null;
      if (F && (!cam.touched || !cam.fitted)) fit(true);
    }
    const viewMat = (yaw, pitch, dist, tx, tz) => { const c = [tx, 0.3, tz], e = [c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist]; return { e, c, VP: M.mul(M.persp(fovy, vw / vh, 0.3, 200), M.look(e, c, [0, 1, 0])) }; };
    function fitPts() { const pts = [], W = F.W, H = F.H; for (const [x, z] of [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]]) { pts.push([x, 0, z], [x, 0.95, z]); } if (F.n === 4) { pts.length = 0; for (let i = 0; i < W * H; i++) if (F.valid[i] || F.lakes.includes(i)) { const [c, r] = cellXY(i), [x, z] = wpos(c, r); pts.push([x - 0.5, 0, z - 0.5], [x + 0.5, 0, z + 0.5], [x + 0.5, 0.95, z - 0.5], [x - 0.5, 0.95, z + 0.5]); } } return pts; }
    function fitDist(yaw, pitch, tx, tz, pts) {
      const phone = vw < 600, mx = phone ? 0.015 : 0.04, myTop = 0.05, myBot = phone ? 0.02 : 0.04;
      let lo = 2, hi = 120; for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2, { VP: V } = viewMat(yaw, pitch, d, tx, tz); let ok = true; for (const p of pts) { const v = M.ap4(V, p); if (v[3] <= 0) { ok = false; break; } const sx = v[0] / v[3], sy = v[1] / v[3]; if (Math.abs(sx) > 1 - mx * 2 || sy > 1 - myTop * 2 || sy < -1 + myBot * 2) { ok = false; break; } } if (ok) hi = d; else lo = d; }
      return hi;
    }
    function fit(instant) {
      if (!F) return;
      const yaw = cam.ty.yaw, pitch = cam.ty.pitch, pts = fitPts(); let tx = 0, tz = 0, dist = 20;
      for (let it = 0; it < 3; it++) {
        dist = fitDist(yaw, pitch, tx, tz, pts); const { VP: V } = viewMat(yaw, pitch, dist, tx, tz); let y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = M.ap4(V, p), sy = v[1] / v[3]; y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        const off = (y0 + y1) / 2 * dist * 0.3 / Math.max(0.3, Math.sin(pitch)); tx -= Math.sin(yaw) * off; tz -= Math.cos(yaw) * off;
      }
      cam.fitD = dist; cam.ty.dist = dist; cam.ty.tx = tx; cam.ty.tz = tz; cam.maxD = dist * 1.6; cam.minD = Math.max(3.2, dist * 0.3); cam.fitted = true;
      if (instant) Object.assign(cam, { dist, tx, tz, yaw: cam.ty.yaw, pitch: cam.ty.pitch });
    }
    function updateCam(dt) {
      const k = 1 - Math.exp(-dt * 7), T2 = cam.ty; cam.yaw += (T2.yaw - cam.yaw) * k; cam.pitch += (T2.pitch - cam.pitch) * k; cam.dist += (T2.dist - cam.dist) * k; cam.tx += (T2.tx - cam.tx) * k; cam.tz += (T2.tz - cam.tz) * k;
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz); eye = v.e; center = v.c; VP = v.VP; pickVP = v.VP;
      if (shake > 0.01) { const s = shake * 0.02; VP = M.mul(M.persp(fovy, vw / vh, 0.3, 200), M.look([eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2] + (Math.random() - 0.5) * s], v.c, [0, 1, 0])); }
    }
    let pickVP = M.id();
    function project(p, V) { const v = M.ap4(V || VP, p); if (v[3] <= 0.01) return null; return [(v[0] / v[3] * 0.5 + 0.5) * vw, (1 - (v[1] / v[3] * 0.5 + 0.5)) * vh, vh / (v[3] * 2 * Math.tan(fovy / 2)), v[3]]; }
    const clampPan = () => { if (!F) return; const lim = Math.max(F.W, F.H) / 2; cam.ty.tx = clamp(cam.ty.tx, -lim, lim); cam.ty.tz = clamp(cam.ty.tz, -lim, lim); };
    const zoomTo = d => { cam.touched = true; cam.ty.dist = clamp(d, cam.minD, cam.maxD); };
    const panBy = (dx, dy) => { cam.touched = true; const s = cam.dist * 0.0016 * (700 / Math.max(400, vh)), c = Math.cos(cam.yaw), si = Math.sin(cam.yaw); cam.ty.tx -= dx * c * s + dy * si * s / Math.max(0.5, Math.sin(cam.pitch)); cam.ty.tz += dx * si * s - dy * c * s / Math.max(0.5, Math.sin(cam.pitch)); clampPan(); };
    function faceViewer(instant) {
      if (viewer == null || !F) return;
      const y = ownerYaw(viewer); cam.ty.yaw = cam.yaw + wrapA(y - cam.yaw); faced = viewer;
      if (!cam.touched || instant) fit(instant); else { cam.ty.tx = 0; cam.ty.tz = 0; }
      if (instant) cam.yaw = cam.ty.yaw;
    }

    // ---------- state ----------
    function setState(s, view, uiState) {
      const first = !st || s.gid !== st.gid;
      st = s; viewer = view; ui = uiState || {};
      const n = st.players.length;
      if (n !== sceneN) { F = IV.field(st); scene = buildScene(); sceneN = n; cam.fitted = false; }
      if (first) { cam.touched = false; faced = null; cam.ty.pitch = PITCH[angle]; if (viewer == null) { cam.ty.yaw = cam.yaw = st.players.length === 2 ? 0 : 0; fit(true); } }
      if (viewer != null && viewer !== faced) faceViewer(first);
      else if (!cam.fitted) fit(true);
      if (first || !vis) { vis = clone(st); lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; cue = null; rushAll = false; for (const k in over) delete over[k]; return; }
      for (const e of st.fxq || []) if (e.seq > lastSeq) { queue.push({ e, after: s }); lastSeq = e.seq; }
      if (!queue.length && !cur) vis = clone(st);
    }
    const busy = () => !!cur || queue.length > 0;
    // a hand-over on one device: replay what happened since this player last looked (list[0] is what they last saw)
    function replay(list) {
      if (!list || list.length < 2 || !st) return false;
      queue.length = 0; cur = null; cue = null; rushAll = false; for (const k in over) delete over[k];
      vis = clone(list[0]); let last = list[0].fx.seq || 0;
      for (const s of list.slice(1)) for (const e of s.fxq || []) if (e.seq > last) { queue.push({ e, after: s }); last = e.seq; }
      lastSeq = Math.max(lastSeq, last); if (!queue.length) vis = clone(st); return queue.length > 0;
    }
    let home = null; const keepHome = () => { home = { yaw: cam.ty.yaw, pitch: cam.ty.pitch, dist: cam.ty.dist, tx: cam.ty.tx, tz: cam.ty.tz }; };
    function sync() { if (st) vis = clone(st); }

    // ---------- animations ----------
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const step = (dur, tick, end, start) => ({ dur, tick: tick || (() => { }), end: end || (() => { }), start });
    // ---------- watchable moves (Andy's rule, Nov 29, 2026): what it picked, where it's going, then the move ----------
    // Every other player's move (bots, online rivals, a hand-over) gets a "select" beat and a "target" beat before it
    // moves; your own moves (you just made them) skip the beats. All driven by st.fxq, so every screen sees the same.
    let cue = null, rushAll = false;
    const watched = e => !(hooks.isMine && hooks.isMine(e.pid));
    const fastBots = () => !!(hooks.fast && hooks.fast());
    function tell(stage, e) {
      const info = stage ? { stage, kind: e.kind, pid: e.pid, id: e.id, from: e.from, to: e.to, seq: e.seq, attack: e.kind === 'battle' } : null;
      if (root.__ivSeqLog) root.__ivSeqLog.push(info ? Object.assign({ t: Math.round(performance.now()), gt: Math.round(t * 1000) }, info) : null);
      hooks.seq && hooks.seq(info);
    }
    function beats(e, steps, path) {
      const mk = stage => ({ stage, id: e.id, pid: e.pid, from: e.from, to: e.to, path: path.slice(1), attack: e.kind === 'battle' });
      if (!watched(e)) { steps.push(step(0.01, null, null, () => { cue = mk('move'); })); return; }
      const f = fastBots() ? 0.4 : 1;
      steps.push(step(0.9 * f, null, null, () => { cue = mk('select'); follow([e.from, e.to]); hooks.sound && hooks.sound('pick'); tell('select', e); }));
      steps.push(step(0.8 * f, null, null, () => { cue = mk('target'); tell('target', e); }));
      steps.push(step(0.01, null, null, () => { cue = mk('move'); tell('move', e); }));
    }
    // bring the action into view if any of it is off screen (never while a finger or the mouse is on the field)
    function follow(cells) {
      if (!F || down || ptrs.size) return;
      const ws = cells.map(i => W3(cellXY(i))); let off = false;
      for (const w of ws) { const p = project([w[0], 0.4, w[2]], pickVP); if (!p || p[0] < vw * 0.08 || p[0] > vw * 0.92 || p[1] < vh * 0.1 || p[1] > vh * 0.9) off = true; }
      if (!off) return;
      cam.touched = true; cam.ty.tx = ws.reduce((a, w) => a + w[0], 0) / ws.length; cam.ty.tz = ws.reduce((a, w) => a + w[2], 0) / ws.length; clampPan();
    }
    // skip ahead: the rest of this move (a tap on the field), or every move still waiting (the Skip button)
    function skip(all) { if (cur && cur.watch) cur.rush = true; if (all) rushAll = true; }
    const W3 = uv => { const [x, z] = wpos(uv[0], uv[1]); return [x, 0, z]; };
    function begin(e, AF) { // AF: the game as it stands after this event
      const steps = [], piece = id => vis.pieces[id];
      if (e.kind === 'move' || e.kind === 'battle') {
        const p = piece(e.id); if (!p) return [];
        const path = [e.from].concat(e.kind === 'battle' ? e.path.slice(0, -1) : e.path), pts = path.map(cellXY), col = RND.colorOf(vis, p.o);
        beats(e, steps, path);
        if (e.dash) steps.push(step(0.01, null, null, () => label('🏃 Dash!', W3(pts[0]), '#ffe9a8')));
        if (pts.length > 1) steps.push(step(Math.max(watched(e) && !fastBots() ? 0.75 : 0, Math.min(1.1, 0.28 * (pts.length - 1) + 0.12)), k => {
          const x = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), fr = x - i;
          const u = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * fr, v = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * fr;
          over[e.id] = { u, v, hop: Math.sin(fr * Math.PI) * (pts.length > 2 ? 0.12 : 0.22) };
          if (e.dash || pts.length > 2) { if (Math.random() < 0.6) parts.push({ spr: 'streak', p: [wpos(u, v)[0], 0.4, wpos(u, v)[1]], v: [0, 0.05, 0], life: 0.45, t0: t, r: 0.32, grow: -0.6, a: 0.55, tint: col.light }); }
        }, () => { const last = pts[pts.length - 1]; over[e.id] = { u: last[0], v: last[1], hop: 0 }; dust(W3(last), 6); hooks.sound && hooks.sound('step'); }));
        if (e.kind === 'move') {
          steps.push(step(0.01, null, () => { cue = null; delete over[e.id]; const q = piece(e.id); vis.board[q.pos] = -1; q.pos = e.to; vis.board[e.to] = e.id; if (e.shown) { q.seen = true; ring(W3(cellXY(e.to)), 0.7, '#fff2c0', 0.5); } if (e.dash) { q.pw = q.pw || {}; delete q.pw.dash; } hooks.moved && hooks.moved(e); }));
          return steps;
        }
        // the fight: lunge, both blocks spin to show their ranks, then the result
        const a0 = pts[pts.length - 1], b0 = cellXY(e.to), A = W3(a0), B = W3(b0), mid = [(A[0] + B[0]) / 2, 0.5, (A[2] + B[2]) / 2];
        steps.push(step(0.35, k => { const l = Math.sin(k * Math.PI) * 0.35; over[e.id] = { u: a0[0] + (b0[0] - a0[0]) * l, v: a0[1] + (b0[1] - a0[1]) * l, hop: 0.05 + Math.sin(k * Math.PI) * 0.12, tilt: Math.sin(k * Math.PI) * 0.25 }; },
          () => { cue = null; hooks.sound && hooks.sound('clash'); sparks(mid, 26); shake = Math.max(shake, 3); }));
        const used = (e.ua || []).concat(e.ud || []);
        steps.push(step(0.55, k => { const sp = k * Math.PI; over[e.id] = Object.assign(over[e.id] || { u: a0[0], v: a0[1] }, { spin: sp, rank: k > 0.5 ? e.ra : null, hop: Math.sin(k * Math.PI) * 0.25, tilt: 0 }); over[e.def] = { u: b0[0], v: b0[1], spin: -sp, rank: k > 0.5 ? e.rd : null, hop: Math.sin(k * Math.PI) * 0.25 }; },
          () => { label(fightText(e), B, e.res); for (const k of used) powerBurst(k, (e.ua || []).includes(k) ? A : B); }));
        const loseA = ['lose', 'fizzle', 'both', 'boom'].includes(e.res), loseD = ['win', 'defuse', 'flag', 'both', 'boom'].includes(e.res);
        // the result lands at the start of this step: the loser topples and fades
        let landed = false;
        steps.push(step(0.9, k => {
          if (!landed) { landed = true; impact(e, A, B, loseA, loseD); }
          over[e.id].spin = 0; over[e.id].rank = e.ra; over[e.def].spin = 0; over[e.def].rank = e.rd;
          if (loseA) { over[e.id].alpha = 1 - k; over[e.id].fall = k; } if (loseD) { over[e.def].alpha = 1 - k; over[e.def].fall = k; }
        }));
        steps.push(step(0.4, k => { if (['win', 'defuse', 'flag'].includes(e.res)) over[e.id] = { u: a0[0] + (b0[0] - a0[0]) * ease(k), v: a0[1] + (b0[1] - a0[1]) * ease(k), hop: Math.sin(k * Math.PI) * 0.15, rank: e.ra }; },
          () => {
            delete over[e.id]; delete over[e.def];
            // a power absorbed by the winner: it rises over the block
            const won = ['win', 'defuse', 'flag'].includes(e.res) ? e.id : e.res === 'lose' ? e.def : null;
            if (won != null && AF.opts.powers) { const before = vis.pieces[won].pw || {}, after = (AF.pieces[won] && AF.pieces[won].pw) || {}; const got = Object.keys(after).find(k => after[k] && !before[k]); if (got && AF.pieces[won].alive) { const P = W3(cellXY(AF.pieces[won].pos)); powerBurst(got, P, true); } }
            vis = clone(AF); hooks.fight && hooks.fight(e);
          }));
        return steps;
      }
      if (e.kind === 'out') return [step(1.0, k => { for (const id of e.gone) { const q = piece(id); if (!q) continue; const [u, v] = cellXY(q.pos); over[id] = { u, v, alpha: 1 - k, sink: k }; if (Math.random() < 0.08) dust(W3([u, v]), 1); } }, () => { for (const id of e.gone) delete over[id]; vis = clone(AF); hooks.out && hooks.out(e); })];
      if (e.kind === 'over') return [step(0.3, null, () => { hooks.over && hooks.over(e); })];
      if (e.kind === 'turn' || e.kind === 'start') return [step(0.05, null, () => { hooks.turn && hooks.turn(e); })];
      if (e.kind === 'ready') return [step(0.05, null, () => { vis = clone(AF); hooks.ready && hooks.ready(e); })];
      return [];
    }
    function impact(e, A, B, loseA, loseD) {
      const boom = e.rd === 11 && e.res !== 'defuse' || e.ra === 11 || (e.ua || []).includes('blast') || (e.ud || []).includes('blast');
      if (boom) { explode(B); hooks.sound && hooks.sound('boom'); }
      else {
        hooks.sound && hooks.sound(e.res === 'flag' ? 'win' : 'hit');
        if (e.res === 'defuse') { ring(B, 0.9, '#9fe3ff', 0.7); sparks([B[0], 0.3, B[2]], 18, '#bfefff'); }
        if (e.res === 'flag') { ring(B, 2.2, '#ffd76b', 1.2); for (let i = 0; i < 50; i++) { const a = Math.random() * TAU, s = 0.6 + Math.random() * 2; parts.push({ shard: 1, p: [B[0], 0.8, B[2]], v: [Math.cos(a) * s, 2 + Math.random() * 2.5, Math.sin(a) * s], g: 4, life: 1.6 + Math.random(), t0: t, r: 0.06, col: ['#ffd76b', '#fff3c9', '#e9c46a', '#ffffff'][i % 4], spin: Math.random() * 10 }); } flashA = 0.35; }
      }
      const col = (id, P) => { const q = vis.pieces[id]; if (q) shards(P, RND.colorOf(vis, q.o)); };
      if (loseA) col(e.id, A.map((x, i) => i === 1 ? x : x * 0.5 + B[i] * 0.5)); if (loseD) col(e.def, B);
    }
    function fightText(e) {
      const n = r => IV.NAME[r];
      if (e.res === 'flag') return '⚑ Flag captured!';
      if ((e.ua || []).includes('blast') || (e.ud || []).includes('blast')) return '💥 Blast!';
      if (e.res === 'defuse') return '⛏ Defused!';
      if (e.res === 'fizzle') return '⛏ Bomb defused!';
      if (e.res === 'boom') return '💥 Boom!';
      if (e.rd === 11 && e.res === 'lose') return '💥 Bomb!';
      if (e.res === 'both') return `${n(e.ra)} = ${n(e.rd)}`;
      const extra = (e.ua || []).concat(e.ud || []).map(k => IV.POWERS[k].icon).join('');
      return (e.res === 'win' ? `${n(e.ra)} beats ${n(e.rd)}` : `${n(e.rd)} beats ${n(e.ra)}`) + (extra ? ' ' + extra : '');
    }
    // ---------- effects (2D sprites over the 3D scene) ----------
    const sprite = (r, g, b, soft) => { const c = mk(64, 64), x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(soft, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; };
    const SPR = { smoke: sprite(110, 104, 96, 0.45), dust: sprite(176, 156, 118, 0.35), fire: sprite(255, 128, 32, 0.45), flash: sprite(255, 236, 170, 0.25), spark: sprite(255, 224, 140, 0.15), streak: sprite(255, 255, 255, 0.2), glow: sprite(255, 215, 107, 0.3) };
    function label(text, P, res) { labels.push({ text, P, t0: t, col: res === 'flag' ? '#ffd76b' : typeof res === 'string' && res[0] === '#' ? res : '#fff6dc' }); }
    function dust(P, n) { for (let i = 0; i < n; i++) parts.push({ spr: 'dust', p: [P[0] + (Math.random() - 0.5) * 0.6, 0.05, P[2] + (Math.random() - 0.5) * 0.6], v: [(Math.random() - 0.5) * 0.4, 0.25, (Math.random() - 0.5) * 0.4], life: 0.8, t0: t, r: 0.14, grow: 1.8, a: 0.5 }); }
    function sparks(P, n, col) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 1 + Math.random() * 3; parts.push({ spark: 1, p: [P[0], P[1], P[2]], v: [Math.cos(a) * s, 0.5 + Math.random() * 2.5, Math.sin(a) * s], g: 6, life: 0.35 + Math.random() * 0.3, t0: t, col: col || '#ffe08a' }); } parts.push({ spr: 'flash', add: 1, p: P, v: [0, 0, 0], life: 0.18, t0: t, r: 0.6, grow: 0.5, a: 1 }); }
    function shards(P, col) { for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, s = 0.5 + Math.random() * 1.6; parts.push({ shard: 1, p: [P[0] + (Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.5, P[2] + (Math.random() - 0.5) * 0.3], v: [Math.cos(a) * s, 1 + Math.random() * 2, Math.sin(a) * s], g: 7, floor: 0.02, life: 1.3, t0: t, r: 0.05 + Math.random() * 0.05, col: i % 3 ? col.main : i % 2 ? col.light : '#c8ccd4', spin: (Math.random() - 0.5) * 16 }); } dust(P, 5); }
    function ring(P, r, col, life) { parts.push({ ring: 1, p: [P[0], 0.03, P[2]], r, col, life: life || 0.6, t0: t }); }
    function explode(P) {
      shake = 16; flashA = 0.55;
      parts.push({ spr: 'flash', add: 1, p: [P[0], 0.5, P[2]], v: [0, 0, 0], life: 0.35, t0: t, r: 2.2, grow: 0.6, a: 1 });
      for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, s = Math.random() * 1.2; parts.push({ spr: i % 3 ? 'fire' : 'flash', add: 1, p: [P[0] + Math.cos(a) * 0.2, 0.3 + Math.random() * 0.4, P[2] + Math.sin(a) * 0.2], v: [Math.cos(a) * s, 1 + Math.random() * 1.5, Math.sin(a) * s], life: 0.6 + Math.random() * 0.5, t0: t, r: 0.4 + Math.random() * 0.35, grow: 1.2, a: 1 }); }
      for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, s = Math.random() * 0.6; parts.push({ spr: 'smoke', p: [P[0] + Math.cos(a) * 0.3, 0.5 + Math.random() * 0.6, P[2] + Math.sin(a) * 0.3], v: [Math.cos(a) * s + 0.1, 0.5 + Math.random() * 0.7, Math.sin(a) * s], life: 1.8 + Math.random() * 1.2, t0: t + 0.3 + Math.random() * 0.3, r: 0.35 + Math.random() * 0.3, grow: 2.2, a: 0.55 }); }
      sparks([P[0], 0.4, P[2]], 40, '#ffc062');
      for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, s = 1.5 + Math.random() * 3.5; parts.push({ shard: 1, p: [P[0], 0.3, P[2]], v: [Math.cos(a) * s, 1.5 + Math.random() * 3, Math.sin(a) * s], g: 8, floor: 0.02, life: 1.1, t0: t, r: 0.04 + Math.random() * 0.04, col: i % 2 ? '#3a3026' : '#6a5a40', spin: (Math.random() - 0.5) * 20 }); }
      ring(P, 2.4, '#ffd8a0', 0.7); ring(P, 1.4, '#ffffff', 0.45);
      scorch.push({ x: P[0], z: P[2], t0: t });
    }
    const scorch = [];
    function powerBurst(k, P, gained) {
      const pw = IV.POWERS[k]; if (!pw) return;
      parts.push({ icon: pw.icon, p: [P[0], 1.1, P[2]], v: [0, 0.6, 0], life: 1.6, t0: t, r: 0.4 });
      parts.push({ spr: 'glow', add: 1, p: [P[0], 0.5, P[2]], v: [0, 0.2, 0], life: 0.9, t0: t, r: 0.9, grow: 0.6, a: 0.9 });
      ring(P, 1.0, gained ? '#ffd76b' : '#ff9a6b', 0.8);
      if (gained) label(`${pw.icon} ${pw.name}!`, [P[0], 0.4, P[2]], '#ffe9a8');
    }

    // ---------- draw ----------
    let lastT = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.1, (now - lastT) / 1000)); lastT = now; t += dt;
      const held = !!(hooks.held && hooks.held()); // paused: the move waits where it is, then carries on
      if (!held && !cur && queue.length) { const q = queue.shift(), e = q.e; cur = { steps: begin(e, q.after || st), i: 0, k: 0, kind: e.kind, watch: (e.kind === 'move' || e.kind === 'battle') && watched(e) }; if (rushAll && cur.watch) cur.rush = true; if ((e.kind === 'move' || e.kind === 'battle') && !cur.watch) rushAll = false; } // Skip ▸▸ lasts until your own move (or your turn)
      for (let n = cur && cur.rush ? 12 : 1; n > 0 && cur && !held; n--) { // skipping: several steps in one frame
        const s = cur.steps[cur.i];
        if (!s) { cur = null; cue = null; if (!queue.length) { vis = clone(st); tell(null); hooks.idle && hooks.idle(); } }
        else { if (!s.on) { s.on = true; s.start && s.start(); } cur.k += dt * (cur.rush ? 8 : 1) / (fastBots() && cur.watch ? s.dur * 0.6 : s.dur); s.tick(Math.min(1, cur.k)); if (cur.k >= 1) { s.end(); cur.i++; cur.k = 0; } }
      }
      shake = Math.max(0, shake - dt * 30); flashA = Math.max(0, flashA - dt * 1.4);
      if (vw > 2 && vh > 2 && st && F) { updateCam(dt); render3D(); render2D(); }
      root.requestAnimationFrame(frame);
    }
    const SHADOW = h => { const l = LIGHT, a = l[0] / l[1], c = l[2] / l[1]; return [1, 0, 0, 0, -a, 0, -c, 0, 0, 0, 1, 0, a * h, h, c * h, 1]; };
    let drawn = [];
    function blockItems() {
      const items = [];
      for (const p of vis.pieces) {
        const o = over[p.id]; if (!p.alive && !o) continue;
        let u, v; if (o && o.u != null) { u = o.u; v = o.v; } else[u, v] = cellXY(p.pos);
        items.push({ p, u, v, o });
      }
      if (ui.draft) for (const [i, r] of ui.draft) { const [u, v] = cellXY(i); items.push({ p: { id: 'd' + i, o: viewer, r, pos: i, draft: true, pw: {}, alive: true }, u, v, o: null }); }
      return items;
    }
    function blockMat(it) {
      const { p, o } = it, [x, z] = wpos(it.u, it.v), alpha = o && o.alpha != null ? Math.max(0, o.alpha) : 1;
      let y = 0, X = x, Z = z;
      if (o && o.hop) y += o.hop * 1.6;
      if (o && o.sink) y -= o.sink * 0.7;
      const sel = ui.sel === p.pos && !o;
      if (sel) y += 0.1 + Math.sin(t * 4) * 0.03;
      if (cue && cue.id === p.id && !o && cue.stage !== 'move') y += 0.16 + Math.sin(t * 5) * 0.04; // the piece a rival picked rises
      if (drag && drag.cell === p.pos && !o && drag.at) { X = drag.at[0]; Z = drag.at[2]; y = 0.45; }
      let yaw = ownerYaw(p.o) + (o && o.spin ? o.spin : 0);
      let m = M.mul(M.T(X, y, Z), M.Ry(yaw));
      if (o && o.tilt) m = M.mul(m, M.Rx(-o.tilt));
      if (o && o.fall) m = M.mul(m, M.mul(M.T(0, 0, -BD / 2), M.Rx(-o.fall * 1.4)));
      return { m, alpha, X, y, Z, sel, yaw };
    }
    function render3D() {
      gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      for (const P of [PO, PW]) { curP = null; use(P); }
      draw(scene.wood, null, null, { mat: 2, spec: 0.12 });
      draw(scene.grass, null, null, { mat: 1 });
      draw(scene.plain, null, null, { spec: 0.05 });
      draw(scene.brass, null, null, { spec: 0.9 });
      // ground marks: home rows, last move, where the selected piece can go, selection and hover
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
      const sq = model('sq', () => sqModel(0.94)), fr = model('frame', () => frameModel(0.94, 0.06)), frT = model('frameT', () => frameModel(0.96, 0.1)), pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const at = (i, y) => { const [c, r] = cellXY(i), [x, z] = wpos(c, r); return M.T(x, y || 0.004, z); };
      for (const s of scorch) { if (t - s.t0 > 20) continue; draw(model('disc', discModel), M.mul(M.T(s.x, 0.003, s.z), M.S(0.45)), [0.08, 0.06, 0.04, 0.55 * Math.max(0, 1 - (t - s.t0) / 20)], { unlit: true }); }
      if (st.phase === 'setup') for (let pid = 0; pid < st.players.length; pid++) { const col = mix(hex(RND.colorOf(st, pid).light), [1, 1, 1], 0.35); for (const i of IV.homeCells(F, pid)) draw(sq, at(i), col.concat(pid === viewer ? 0.2 + 0.05 * pulse : 0.08), { unlit: true }); }
      if (ui.lastMove) { draw(sq, at(ui.lastMove[0]), [1, 0.95, 0.8, 0.14], { unlit: true }); draw(sq, at(ui.lastMove[1]), [1, 0.95, 0.8, 0.22], { unlit: true }); draw(fr, at(ui.lastMove[1]), [1, 0.95, 0.8, 0.5], { unlit: true }); }
      if (ui.home) for (const i of ui.home) draw(fr, at(i), [1, 1, 1, 0.22], { unlit: true });
      if (ui.dests) for (const d of ui.dests) { const c = d.attack ? [1, 0.28, 0.22] : [1, 0.84, 0.36]; draw(sq, at(d.to), c.concat(0.22 + 0.14 * pulse), { unlit: true }); draw(frT, at(d.to), c.concat(0.9), { unlit: true }); }
      if (ui.sel != null) { draw(frT, at(ui.sel), [1, 0.95, 0.7, 1], { unlit: true }); draw(model('selring', () => ringModel(0.5, 0.6, true)), M.mul(at(ui.sel, 0.008), M.Ry(t * 0.8)), [1, 0.85, 0.35, 0.95], { unlit: true }); }
      if (cue) {
        const oc = hex(RND.colorOf(vis, cue.pid).light), tc = cue.attack ? [1, 0.28, 0.22] : [1, 0.84, 0.36];
        draw(frT, at(cue.from), oc.concat(1), { unlit: true }); draw(sq, at(cue.from), oc.concat(0.28 + 0.12 * pulse), { unlit: true });
        if (cue.stage === 'select') draw(model('selring', () => ringModel(0.5, 0.6, true)), M.mul(at(cue.from, 0.008), M.Ry(t * 1.2)), oc.concat(0.95), { unlit: true });
        else { for (const i of cue.path.slice(0, -1)) draw(sq, at(i), [1, 0.92, 0.6, 0.22], { unlit: true }); draw(sq, at(cue.to), tc.concat(0.3 + 0.16 * pulse), { unlit: true }); draw(frT, at(cue.to), tc.concat(1), { unlit: true }); }
      }
      if (ui.hover != null && ui.hover >= 0) draw(fr, at(ui.hover), [1, 1, 1, 0.75], { unlit: true });
      if (drag && drag.at && drag.over != null && drag.over >= 0) draw(frT, at(drag.over), [1, 1, 1, 0.95], { unlit: true });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      // water
      draw(scene.water, null, null, { water: true });
      gl.depthMask(true); gl.disable(gl.BLEND);
      // the blocks
      const items = blockItems(); drawn = [];
      for (const it of items) { const bm = blockMat(it); drawn.push(Object.assign(it, bm)); }
      // shadows, through the stencil so overlaps don't double up
      gl.enable(gl.BLEND); gl.depthMask(false); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      for (const d of drawn) { if (d.o && d.o.sink) continue; const col = RND.colorOf(vis, d.p.o); draw(model('blk' + col.name, () => blockModel(col)), M.mul(SHADOW(0.004), d.m), [0.05, 0.04, 0.02, 0.38 * d.alpha], { unlit: true }); }
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
      const solid = drawn.filter(d => d.alpha >= 0.999), fading = drawn.filter(d => d.alpha < 0.999);
      const blk = (d, a) => {
        const { p, o } = d, col = RND.colorOf(vis, p.o);
        // what this viewer may know: a rank revealed in a fight (o.rank), their own or an ally's, or one they remember
        const known = o && o.rank != null ? true : (p.draft || IV.knows(vis, viewer, p)) && p.r >= 0;
        const rank = known ? (o && o.rank != null ? o.rank : p.r) : -1;
        d.shown = rank;
        const lit = d.sel ? [1.25, 1.2, 1.05, a] : p.draft ? [0.95, 0.95, 0.95, a] : [1, 1, 1, a];
        draw(model('blk' + col.name, () => blockModel(col)), d.m, lit, { spec: 0.5 });
        draw(model('faces', facesModel), d.m, lit, { tex: faceTex(col, rank, known), spec: 0.35 });
        // the top plate reads the right way up from whichever side the camera is on
        const back = Math.sin(d.yaw) * (eye[0] - d.X) + Math.cos(d.yaw) * (eye[2] - d.Z) < 0;
        draw(model('top', topModel), back ? M.mul(d.m, M.Ry(Math.PI)) : d.m, lit, { tex: topTex(col, rank, known), spec: 0.35 });
      };
      for (const d of solid) blk(d, 1);
      if (fading.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const d of fading) blk(d, d.alpha); gl.depthMask(true); gl.disable(gl.BLEND); }
    }
    // ---------- the 2D layer: move markers, badges, labels, effects ----------
    let vignette = null; const markers = []; // move markers as drawn on screen: a tap on one counts, whatever is behind it
    function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
    function render2D() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      // badges over the blocks: what the viewer remembers about them, and powers they carry
      const showOver = vis.phase !== 'over';
      const order = drawn.slice().sort((a, b) => (b.Z * Math.cos(cam.yaw) + b.X * Math.sin(cam.yaw)) - (a.Z * Math.cos(cam.yaw) + a.X * Math.sin(cam.yaw))).reverse();
      for (const d of order) {
        const { p, o } = d; if (p.draft || d.alpha < 0.5) continue;
        const top = project([d.X, d.y + PL + BH + 0.12, d.Z]); if (!top) continue;
        const s = clamp(top[2] * 0.24, 9, 17), chips = [];
        const known = o && o.rank != null ? true : IV.knows(vis, viewer, p) && p.r >= 0;
        const ml = IV.memoryLeft(vis, p);
        if (!known && p.moved) chips.push('👣');
        if (known && !IV.allied(vis, p.o, viewer) && !(o && o.rank != null) && showOver && viewer != null) chips.push(ml < 9 ? '⏳' + ml : '👁');
        if (p.o === viewer && ml > 0 && vis.phase === 'play') chips.push('👁');
        const pws = Object.keys(p.pw || {}).filter(x => p.pw[x]); if (pws.length && vis.opts.powers) for (const x of pws) chips.push(IV.POWERS[x].icon);
        if (!chips.length) continue;
        ctx.font = `700 ${s}px "Barlow Semi Condensed", Arial, sans-serif`;
        const ws = chips.map(c => ctx.measureText(c).width + s * 0.5), tw = ws.reduce((a, b) => a + b, 0) + (chips.length - 1) * 2; let x = top[0] - tw / 2;
        chips.forEach((c, i) => { const w = ws[i], isPw = i >= chips.length - pws.length && vis.opts.powers && pws.length; rr(x, top[1] - s * 0.72, w, s * 1.44, s * 0.72); ctx.fillStyle = isPw ? 'rgba(80,52,8,.88)' : 'rgba(18,14,10,.78)'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = isPw ? 'rgba(255,215,107,.9)' : 'rgba(255,255,255,.28)'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(c, x + w / 2, top[1] + 0.5); x += w + 2; });
      }
      // where the selected piece can go: gold dots on the ground, red sights above an enemy block, drawn over everything
      markers.length = 0;
      for (const d of ui.dests || []) {
        const [c, r] = cellXY(d.to), [x, z] = wpos(c, r);
        if (d.attack) {
          const p = project([x, PL + BH + 0.55 + pulse * 0.08, z]); if (!p) continue; const R = clamp(p[2] * 0.24, 11, 20);
          ctx.save(); ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(p[0], p[1] + R + 9); ctx.lineTo(p[0] - 7, p[1] + R - 1); ctx.lineTo(p[0] + 7, p[1] + R - 1); ctx.closePath(); ctx.fillStyle = '#d93a2b'; ctx.fill();
          ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.fillStyle = '#d93a2b'; ctx.fill(); ctx.restore(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = `900 ${R * 1.05}px Georgia, serif`; ctx.fillText('⚔', p[0], p[1] + 1);
          markers.push({ i: d.to, x: p[0], y: p[1], r: R + 6 });
        } else {
          const p = project([x, 0.03, z]); if (!p) continue; const R = clamp(p[2] * 0.13, 6, 13) * (1 + pulse * 0.1);
          ctx.save(); ctx.shadowColor = '#ffd76b'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.ellipse(p[0], p[1], R, R * Math.max(0.45, Math.sin(cam.pitch)), 0, 0, TAU); ctx.fillStyle = `rgba(255,215,107,${0.75 + pulse * 0.25})`; ctx.fill(); ctx.restore();
          ctx.lineWidth = 2; ctx.strokeStyle = '#fff6d0'; ctx.stroke();
          markers.push({ i: d.to, x: p[0], y: p[1], r: Math.max(R + 8, 16) });
        }
      }
      // a rival's move: the sight over its target, and a caption over the piece it picked
      if (cue && cue.stage !== 'move') {
        const [c0, r0] = cellXY(cue.from), [fx0, fz0] = wpos(c0, r0), pf = project([fx0, PL + BH + 0.75, fz0]);
        if (cue.stage === 'target') {
          const [c1, r1] = cellXY(cue.to), [x1, z1] = wpos(c1, r1), p = project([x1, cue.attack ? PL + BH + 0.55 + pulse * 0.08 : 0.03, z1]);
          if (p) { const R = clamp(p[2] * 0.24, 11, 20); ctx.save(); ctx.shadowColor = cue.attack ? '#ff3b30' : '#ffd76b'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(p[0], p[1], cue.attack ? R : R * 0.7, 0, TAU); ctx.fillStyle = cue.attack ? '#d93a2b' : 'rgba(255,215,107,.9)'; ctx.fill(); ctx.restore(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff6dc'; ctx.stroke(); if (cue.attack) { ctx.fillStyle = '#fff'; ctx.font = `900 ${R * 1.05}px Georgia, serif`; ctx.fillText('⚔', p[0], p[1] + 1); } }
        }
        const pl = vis.players[cue.pid];
        if (pf && pl) { const txt = pl.name + (cue.stage === 'select' ? ' picks' : cue.attack ? ' attacks!' : ' moves'), s = 14; ctx.font = `700 ${s}px "Barlow Semi Condensed", Arial, sans-serif`; const w = ctx.measureText(txt).width + 18, x = clamp(pf[0], w / 2 + 4, vw - w / 2 - 4); rr(x - w / 2, pf[1] - 26, w, 24, 12); ctx.fillStyle = 'rgba(18,14,10,.86)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = RND.colorOf(vis, cue.pid).light; ctx.stroke(); ctx.fillStyle = '#fff6dc'; ctx.fillText(txt, x, pf[1] - 14); }
      }
      // effects
      for (let n = parts.length - 1; n >= 0; n--) {
        const q = parts[n], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(n, 1); continue; } if (a < 0) continue; const tt = t - q.t0;
        if (q.ring) { const pts = []; for (let k = 0; k <= 32; k++) { const an = k / 32 * TAU, P = project([q.p[0] + Math.cos(an) * q.r * ease(Math.min(1, a * 1.3)), q.p[1], q.p[2] + Math.sin(an) * q.r * ease(Math.min(1, a * 1.3))]); if (P) pts.push(P); } if (pts.length < 3) continue; ctx.beginPath(); pts.forEach((P, i) => i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1])); ctx.globalAlpha = 1 - a; ctx.strokeStyle = q.col; ctx.lineWidth = 4 * (1 - a) + 1; ctx.stroke(); ctx.globalAlpha = 1; continue; }
        let y = q.p[1] + q.v[1] * tt - (q.g ? 0.5 * q.g * tt * tt : 0); if (q.floor != null && y < q.floor) y = q.floor;
        const P = project([q.p[0] + q.v[0] * tt * (q.floor != null && y <= q.floor ? 0.6 : 1), y, q.p[2] + q.v[2] * tt * (q.floor != null && y <= q.floor ? 0.6 : 1)]); if (!P) continue;
        if (q.icon) { ctx.globalAlpha = a < 0.7 ? 1 : (1 - a) / 0.3; const s = clamp(P[2] * 0.5, 18, 36) * (1 + Math.min(1, a * 5) * 0.2); ctx.font = `${s}px sans-serif`; ctx.fillText(q.icon, P[0], P[1]); ctx.globalAlpha = 1; continue; }
        if (q.spark) { ctx.globalAlpha = 1 - a; ctx.strokeStyle = q.col; ctx.lineWidth = 2; const P2 = project([q.p[0] + q.v[0] * (tt - 0.03), q.p[1] + q.v[1] * (tt - 0.03) - 0.5 * q.g * (tt - 0.03) * (tt - 0.03), q.p[2] + q.v[2] * (tt - 0.03)]); if (P2) { ctx.beginPath(); ctx.moveTo(P2[0], P2[1]); ctx.lineTo(P[0], P[1]); ctx.stroke(); } ctx.globalAlpha = 1; continue; }
        if (q.shard) { const s = Math.max(2, q.r * P[2]); ctx.globalAlpha = a < 0.7 ? 1 : (1 - a) / 0.3; ctx.save(); ctx.translate(P[0], P[1]); ctx.rotate((q.spin || 0) * tt); ctx.fillStyle = q.col; ctx.fillRect(-s / 2, -s / 2, s, s * 0.7); ctx.restore(); ctx.globalAlpha = 1; continue; }
        const r = Math.max(2, q.r * P[2] * Math.max(0.1, 1 + a * q.grow)), al = q.a * (q.add ? 1 - a : Math.min(1, a * 6) * (1 - a));
        if (q.add || q.spr === 'streak') ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al; ctx.drawImage(SPR[q.spr], P[0] - r, P[1] - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      for (let n = labels.length - 1; n >= 0; n--) {
        const l = labels[n], a = (t - l.t0) / 1.9; if (a >= 1) { labels.splice(n, 1); continue; }
        const p = project([l.P[0], 1.7, l.P[2]]); if (!p) continue; const y = p[1] - a * 26;
        ctx.globalAlpha = a < 0.8 ? Math.min(1, a * 8) : (1 - a) / 0.2;
        const fs = clamp(p[2] * 0.3, 15, 24); ctx.font = `900 ${fs}px "Cinzel", Georgia, serif`; const w = ctx.measureText(l.text).width + 26, h = fs + 14;
        ctx.beginPath(); ctx.moveTo(p[0] - w / 2 - 10, y - h / 2); ctx.lineTo(p[0] + w / 2 + 10, y - h / 2); ctx.lineTo(p[0] + w / 2 + 2, y); ctx.lineTo(p[0] + w / 2 + 10, y + h / 2); ctx.lineTo(p[0] - w / 2 - 10, y + h / 2); ctx.lineTo(p[0] - w / 2 - 2, y); ctx.closePath();
        ctx.fillStyle = 'rgba(24,18,10,.92)'; ctx.fill(); ctx.strokeStyle = '#c9a23f'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1;
      }
      if (!vignette) { vignette = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.35, vw / 2, vh * 0.5, Math.hypot(vw, vh) * 0.62); vignette.addColorStop(0, 'rgba(10,6,2,0)'); vignette.addColorStop(1, 'rgba(10,6,2,0.45)'); }
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, vw, vh);
      if (flashA > 0) { ctx.fillStyle = `rgba(255,230,180,${flashA * 0.5})`; ctx.fillRect(0, 0, vw, vh); }
    }

    // ---------- picking: a ray from the camera against the blocks, then the field ----------
    function ray(sx, sy) {
      const v = viewMat(cam.yaw, cam.pitch, cam.dist, cam.tx, cam.tz), f = norm(sub(v.c, v.e)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), th = Math.tan(fovy / 2);
      const nx = (sx / vw) * 2 - 1, ny = 1 - (sy / vh) * 2;
      return { o: v.e, d: norm([f[0] + r[0] * nx * th * vw / vh + u[0] * ny * th, f[1] + r[1] * nx * th * vw / vh + u[1] * ny * th, f[2] + r[2] * nx * th * vw / vh + u[2] * ny * th]) };
    }
    function plane(R, y) { if (Math.abs(R.d[1]) < 1e-6) return null; const k = (y - R.o[1]) / R.d[1]; if (k < 0) return null; return [R.o[0] + R.d[0] * k, y, R.o[2] + R.d[2] * k]; }
    function cellAtWorld(P) { if (!P || !F) return -1; const c = Math.floor(P[0] + F.W / 2), r = Math.floor(P[2] + F.H / 2); if (c < 0 || r < 0 || c >= F.W || r >= F.H) return -1; const i = r * F.W + c; return F.valid[i] ? i : -1; }
    function hit(sx, sy) {
      if (!F) return -1;
      if (ui.dests && ui.dests.length) { let bm = null, bd = 1e9; for (const m of markers) { const dd = Math.hypot(m.x - sx, m.y - sy); if (dd <= m.r && dd < bd) { bd = dd; bm = m; } } if (bm) return bm.i; }
      const R = ray(sx, sy); let best = -1, bt = 1e9;
      for (const d of drawn) {
        if (d.o || d.p.alive === false) continue; if (drag && drag.cell === d.p.pos) continue;
        const h = 0.42, lo = [d.X - h, 0, d.Z - h], hi = [d.X + h, d.y + PL + BH + 0.05, d.Z + h]; let t0 = 0, t1 = 1e9, ok = true;
        for (let k = 0; k < 3 && ok; k++) { if (Math.abs(R.d[k]) < 1e-9) { if (R.o[k] < lo[k] || R.o[k] > hi[k]) ok = false; continue; } let a = (lo[k] - R.o[k]) / R.d[k], b = (hi[k] - R.o[k]) / R.d[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) ok = false; }
        if (ok && t0 < bt) { bt = t0; best = d.p.pos; }
      }
      if (best >= 0) return best;
      return cellAtWorld(plane(R, 0));
    }
    let down = null, pinch = null, drag = null; const ptrs = new Map();
    const local = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    ov.addEventListener('contextmenu', e => e.preventDefault());
    ov.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, local(e)); try { ov.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.ty.dist, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; if (drag && hooks.drop) hooks.drop(-1); drag = null; down = null; return; }
      const [sx, sy] = local(e); down = { x: sx, y: sy, lx: sx, ly: sy, cell: hit(sx, sy), moved: false, pan: e.button === 2 || e.shiftKey };
    });
    ov.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [sx, sy]);
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoomTo(pinch.dist * pinch.d / Math.max(10, d)); panBy(m[0] - pinch.m[0], m[1] - pinch.m[1]); pinch.m = m; return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (!down.pan && down.cell >= 0 && hooks.dragStart && hooks.dragStart(down.cell)) { down.drag = true; drag = { cell: down.cell, at: null, over: -1 }; } }
        if (down.drag) { const P = plane(ray(sx, sy), 0.45); drag.at = P; const c = cellAtWorld(plane(ray(sx, sy), 0)); drag.over = c; hooks.dragOver && hooks.dragOver(c); }
        else if (down.moved) { const dx = sx - down.lx, dy = sy - down.ly; if (down.pan) panBy(dx, dy); else { cam.touched = true; cam.ty.yaw -= dx * 0.008; cam.ty.pitch = clamp(cam.ty.pitch + dy * 0.005, 0.35, 1.5); } }
        down.lx = sx; down.ly = sy; return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hit(sx, sy));
    });
    ov.addEventListener('pointerup', e => {
      ptrs.delete(e.pointerId); if (pinch) { if (ptrs.size < 2) pinch = null; down = null; return; }
      const [sx, sy] = local(e), d = down; down = null; if (!d) return;
      if (d.drag) { const c = drag && drag.over != null ? drag.over : hit(sx, sy); drag = null; hooks.drop && hooks.drop(c); return; }
      if (!d.moved) { if (cur && cur.watch) { skip(false); return; } hooks.onTap && hooks.onTap(hit(sx, sy)); } // a tap during a rival's move skips ahead
    });
    ov.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; if (down && down.drag && hooks.drop) hooks.drop(-1); drag = null; down = null; });
    ov.addEventListener('wheel', e => { e.preventDefault(); zoomTo(cam.ty.dist * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    ov.addEventListener('pointerleave', () => { if (!down) hooks.hover && hooks.hover(-1); });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    resize(); root.requestAnimationFrame(frame);
    const api = {
      is3D: true, setState, busy, resize, sync, hitAt: hit, replay, skip, skipOff: () => { rushAll = false; }, clock: () => t, shown: () => vis, watching: () => !!(cur && cur.watch) || queue.some(q => (q.e.kind === 'move' || q.e.kind === 'battle') && watched(q.e)), cue: () => cue && cue.stage,
      get angle() { return angle; },
      setAngle: a => { angle = a; try { localStorage.setItem('iv:view', a); } catch (e) { /* storage blocked */ } cam.ty.pitch = PITCH[a]; if (!cam.touched) fit(false); else { const keep = cam.ty.dist; fit(false); cam.ty.dist = clamp(keep, cam.minD, cam.maxD); } },
      rotate: d => { cam.touched = true; cam.ty.yaw += d; },
      zoom: f => zoomTo(cam.ty.dist / f),
      resetView: () => { cam.touched = false; cam.ty.pitch = PITCH[angle]; if (viewer != null) cam.ty.yaw = cam.yaw + wrapA(ownerYaw(viewer) - cam.yaw); fit(false); keepHome(); },
      focusHome: z => { if (!F) return; cam.ty.pitch = PITCH[angle]; if (viewer != null) cam.ty.yaw = cam.yaw + wrapA(ownerYaw(viewer) - cam.yaw); fit(false); cam.touched = true; const k = 1 - 1 / z; if (viewer != null) { const [hx, hz] = homeDir(viewer); cam.ty.tx = hx * k * 0.85; cam.ty.tz = hz * k * 0.85; } cam.ty.dist = clamp(cam.fitD / (1 + (z - 1) * 0.55), cam.minD, cam.maxD); keepHome(); },
      // has the player turned, zoomed, tilted or panned well away from their home view? (the turn and curtain ease back)
      away: () => { if (!F || !home) return false; const T2 = cam.ty, yaw = viewer != null ? ownerYaw(viewer) : home.yaw; return Math.abs(wrapA(T2.yaw - yaw)) > 0.6 || Math.abs(T2.pitch - home.pitch) > 0.35 || T2.dist / home.dist > 1.4 || T2.dist / home.dist < 0.7 || Math.hypot(T2.tx - home.tx, T2.tz - home.tz) > 2.5; },
      handsOn: () => !!down || ptrs.size > 0,
      // the 💡 line looks at a square: the camera eases toward it and closes in a little (🎯 or your next turn eases home)
      focusCell: i => { if (!F || i == null || i < 0) return; const [c, r] = cellXY(i), [x, z] = wpos(c, r); cam.touched = true; cam.ty.tx = x * 0.7; cam.ty.tz = z * 0.7; cam.ty.dist = clamp(Math.min(cam.ty.dist, (cam.fitD || cam.ty.dist) * 0.8), cam.minD, cam.maxD); },
      cellScreen: i => { const [c, r] = cellXY(i), [x, z] = wpos(c, r), p = project([x, 0, z]); return p ? [p[0], p[1], p[2]] : [0, 0, 0]; },
      _debug: { skip: () => { queue.length = 0; cur = null; cue = null; rushAll = false; for (const k in over) delete over[k]; if (st) vis = clone(st); hooks.idle && hooks.idle(); }, cam, over, step: () => cur ? cur.kind + ':' + cur.i : null, drawn: () => drawn, parts: () => parts.length, project: p => project(p, pickVP), cellCenter: i => { const [c, r] = cellXY(i), [x, z] = wpos(c, r); return [x, 0, z]; }, shown: () => drawn.map(d => ({ id: d.p.id, pos: d.p.pos, o: d.p.o, draft: !!d.p.draft, anim: !!d.o, shown: d.shown })), viewer: () => viewer, blockTop: i => { const d = drawn.find(q => q.p.pos === i && !q.o); return d ? [d.X, d.y + PL + BH, d.Z] : null; } }
    };
    return api;
  }

  RND.Flat = Flat;
  RND.Renderer = function (canvas, hooks) {
    if (webglOK()) {
      try { return Renderer3D(canvas, hooks); } catch (e) {
        console.error('Iron Veil: 3D field failed, using the flat one.', e);
        const o = document.getElementById('cvOverlay'); if (o) o.remove();
        const c2 = canvas.cloneNode(false); c2.style.pointerEvents = ''; canvas.replaceWith(c2); canvas = c2;
      }
    }
    return Flat(canvas, hooks);
  };
})(typeof window !== 'undefined' ? window : globalThis);
