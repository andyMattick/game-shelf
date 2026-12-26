/* Neoterica land: shaped, vertex-coloured terrain for the six districts, water, fields, fences, stalls, paths, scars and memorials.
   Land.h(d, lx, lz) gives the local terrain height (0 = the district's base), so everything can stand on the real ground. */
var Land = (function () {
  var L = {}, B = window.BABYLON, R = 1.86, INR = R * Math.cos(Math.PI / 6);
  function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function noise(x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function fbm(x, y) { return noise(x, y) * 0.6 + noise(x * 2.3, y * 2.3) * 0.3 + noise(x * 5.1, y * 5.1) * 0.1; }
  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  /* height functions per terrain (local x/z in tank units, r = distance from centre) */
  L.FN = {
    shore: function (x, z, r) { return 0.06 + 0.32 * ss(-1.6, 1.4, x) + 0.04 * fbm(x * 3 + 1, z * 3); },
    grove: function (x, z, r) { return 0.2 + 0.08 * Math.sin(x * 2.1 + 0.4) * Math.cos(z * 1.7) + 0.08 * fbm(x * 2.5, z * 2.5 + 5); },
    ridge: function (x, z, r) { var ridge = Math.max(0, 1 - Math.abs(z * 0.85 + 0.35 * x) * 0.95); return 0.14 + 0.62 * Math.pow(ridge, 1.6) + 0.14 * fbm(x * 3.3 + 9, z * 3.3); },
    hollow: function (x, z, r) { return 0.06 + 0.42 * ss(0.2, 1.6, r) + 0.03 * fbm(x * 3, z * 3 + 2); },
    flats: function (x, z, r) { return 0.12 + 0.02 * fbm(x * 4, z * 4); },
    spire: function (x, z, r) { var t = Math.max(0, 1.75 - r); return 0.1 + Math.floor(t * 2.4) * 0.15 + 0.03 * fbm(x * 4, z * 4); }
  };
  L.PAL = {
    shore: function (h, x, z, n) { var wet = 1 - ss(0.08, 0.2, h); return mix([0.86, 0.78, 0.55], [0.55, 0.48, 0.33], wet * 0.9 + n * 0.1); },
    grove: function (h, x, z, n) { return mix([0.33, 0.56, 0.27], [0.18, 0.38, 0.17], n); },
    ridge: function (h, x, z, n) { return mix([0.42, 0.41, 0.4], [0.76, 0.75, 0.72], ss(0.25, 0.75, h) * 0.8 + n * 0.2); },
    hollow: function (h, x, z, n) { return mix([0.3, 0.26, 0.33], [0.42, 0.48, 0.32], ss(0.15, 0.4, h) * 0.7 + n * 0.3); },
    flats: function (h, x, z, n) { var crack = Math.abs(noise(x * 6, z * 6) - 0.5) < 0.03 ? 0.25 : 0; return mix([0.94, 0.93, 0.88], [0.7, 0.68, 0.62], crack + n * 0.1); },
    spire: function (h, x, z, n) { var edge = (h * 6.67) % 1 < 0.2 ? 0.25 : 0; return mix([0.66, 0.42, 0.28], [0.85, 0.62, 0.42], edge + n * 0.15); }
  };
  function mix(a, b, t) { t = Math.min(1, Math.max(0, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  L.terrainOf = []; L.base = []; L.cx = []; L.cz = []; L.maxH = [];
  L.inside = function (lx, lz) { for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; if (lx * Math.cos(a) + lz * Math.sin(a) > INR) return false; } return true; };
  /* the ground mesh of one district: a grid clamped to the hexagon, heights and vertex colours from its terrain */
  var grainTex = null;
  L.grain = function (scene) {
    if (grainTex) return grainTex; var t = new B.DynamicTexture('grain', { width: 256, height: 256 }, scene, true), c = t.getContext(), r = 1;
    var rnd = function () { r = (r * 16807) % 2147483647; return r / 2147483647; };
    c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 2600; i++) { var x = rnd() * 256, y = rnd() * 256, v = 175 + Math.floor(rnd() * 80); c.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.lineWidth = 1 + rnd(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 5); c.stroke(); }
    for (i = 0; i < 260; i++) { var px = rnd() * 256, py = rnd() * 256, pv = 150 + Math.floor(rnd() * 90); c.fillStyle = 'rgb(' + pv + ',' + pv + ',' + pv + ')'; c.beginPath(); c.arc(px, py, 1 + rnd() * 2.2, 0, Math.PI * 2); c.fill(); }
    t.update(); t.wrapU = t.wrapV = B.Texture.WRAP_ADDRESSMODE; grainTex = t; return t;
  };
  L.build = function (scene, d, terrain, cx, cz, baseY, sub) {
    L.terrainOf[d] = terrain; L.base[d] = baseY; L.cx[d] = cx; L.cz[d] = cz;
    var g = B.MeshBuilder.CreateGround('land' + d, { width: R * 2.05, height: R * 2.05, subdivisions: sub, updatable: true }, scene);
    var pos = g.getVerticesData(B.VertexBuffer.PositionKind), cols = [], mx = 0;
    for (var i = 0; i < pos.length; i += 3) {
      var x = pos[i], z = pos[i + 2], s = 0;
      for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; s = Math.max(s, (x * Math.cos(a) + z * Math.sin(a)) / INR); }
      if (s > 1) { x /= s; z /= s; }
      var h = L.h(d, x, z); mx = Math.max(mx, h);
      pos[i] = x; pos[i + 1] = h; pos[i + 2] = z;
      var c = L.PAL[terrain](h, x, z, fbm(x * 4 + d, z * 4)); cols.push(c[0], c[1], c[2], 1);
    }
    L.maxH[d] = mx;
    g.updateVerticesData(B.VertexBuffer.PositionKind, pos); g.setVerticesData(B.VertexBuffer.ColorKind, cols);
    var nor = []; B.VertexData.ComputeNormals(pos, g.getIndices(), nor); g.updateVerticesData(B.VertexBuffer.NormalKind, nor); g.refreshBoundingInfo(); /* picking and culling use the raised hills */
    var m = new B.StandardMaterial('landm' + d, scene); m.diffuseColor = new B.Color3(1, 1, 1); m.specularColor = new B.Color3(0.05, 0.05, 0.05); g.material = m;
    /* a fine ground texture (grass strokes, pebbles, soil speckles) multiplies the terrain colours, so close up the ground has grain */
    m.diffuseTexture = L.grain(scene); m.diffuseTexture.uScale = m.diffuseTexture.vScale = 6;
    g.position.set(cx, baseY, cz); g.receiveShadows = true; g.metadata = { district: d };
    return g;
  };
  /* ---------- ONE connected landscape: the six districts are regions of the same land ---------- */
  L.POOL = { x: -5.35, z: 3.2, r: 1.25, y: 0.3 };
  L.STREAM = [[5.9, 3.7], [4.6, 3.35], [3.0, 3.45], [1.3, 3.25], [-0.6, 3.45], [-2.4, 3.3], [-3.8, 3.35], [-4.6, 3.25]];
  L.setup = function (list) { list.forEach(function (o, d) { L.terrainOf[d] = o.terrain; L.base[d] = o.baseY; L.cx[d] = o.x; L.cz[d] = o.z; }); };
  function weights(x, z) { var w = [], t = 0; for (var d = 0; d < L.cx.length; d++) { var dx = x - L.cx[d], dz = z - L.cz[d], v = Math.exp(-(dx * dx + dz * dz) / 1.15); w.push(v); t += v; } t = t || 1; for (d = 0; d < w.length; d++) w[d] /= t; return w; }
  L.weights = weights;
  L.districtAt = function (x, z) { var best = 0, bd = 1e9; for (var d = 0; d < L.cx.length; d++) { var dx = x - L.cx[d], dz = z - L.cz[d], dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = d; } } return best; };
  function segDist(px, pz, ax, az, bx, bz) { var vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz))), qx = ax + vx * t - px, qz = az + vz * t - pz; return Math.sqrt(qx * qx + qz * qz); }
  L.streamDist = function (x, z) { var m = 9; for (var i = 0; i < L.STREAM.length - 1; i++) m = Math.min(m, segDist(x, z, L.STREAM[i][0], L.STREAM[i][1], L.STREAM[i + 1][0], L.STREAM[i + 1][1])); return m; };
  L.roads = [];
  L.roadDist = function (x, z) { var m = 9; L.roads.forEach(function (r) { m = Math.min(m, segDist(x, z, r[0], r[1], r[2], r[3])); }); return m; };
  function rawH(x, z) { var w = weights(x, z), h = 0; for (var d = 0; d < w.length; d++) { if (w[d] < 0.002) continue; var f = L.FN[L.terrainOf[d]], lx = x - L.cx[d], lz = z - L.cz[d]; h += w[d] * (L.base[d] + f(lx, lz, Math.sqrt(lx * lx + lz * lz))); } return h; }
  L.H = function (x, z) {
    var h = rawH(x, z);
    var pd = Math.sqrt((x - L.POOL.x) * (x - L.POOL.x) + (z - L.POOL.z) * (z - L.POOL.z)); if (pd < L.POOL.r + 0.6) h = h + (L.POOL.y - 0.12 - h) * (1 - ss(L.POOL.r - 0.3, L.POOL.r + 0.6, pd));
    var sd = L.streamDist(x, z); if (sd < 0.22) h -= 0.07 * (1 - ss(0.05, 0.22, sd));
    return h;
  };
  /* local height for a district (kept for everything that stands on the ground) */
  L.h = function (d, lx, lz) { if (L.base[d] == null) return 0; return L.H(L.cx[d] + lx, L.cz[d] + lz) - L.base[d]; };
  L.buildOne = function (scene, W, D, sub) {
    var g = B.MeshBuilder.CreateGround('landall', { width: W - 0.2, height: D - 0.2, subdivisions: sub, updatable: true }, scene);
    var pos = g.getVerticesData(B.VertexBuffer.PositionKind), cols = [], ROAD = [0.66, 0.57, 0.42], WATER = [0.2, 0.42, 0.55];
    for (var i = 0; i < pos.length; i += 3) {
      var x = pos[i], z = pos[i + 2], h = L.H(x, z), w = weights(x, z), c = [0, 0, 0], n = fbm(x * 4, z * 4);
      for (var d = 0; d < w.length; d++) { if (w[d] < 0.002) continue; var lx = x - L.cx[d], lz = z - L.cz[d], cc = L.PAL[L.terrainOf[d]](h - L.base[d], lx, lz, fbm(x * 4 + d, z * 4)); c[0] += w[d] * cc[0]; c[1] += w[d] * cc[1]; c[2] += w[d] * cc[2]; }
      /* a faint dotted line where two districts meet */
      var s1 = 0, s2 = 0; w.forEach(function (v) { if (v > s1) { s2 = s1; s1 = v; } else if (v > s2) s2 = v; });
      if (s1 - s2 < 0.06 && Math.sin(x * 9 + z * 9) > 0.35) c = mix(c, [0.98, 0.92, 0.7], 0.32);
      var rd = L.roadDist(x, z); if (rd < 0.16) c = mix(c, ROAD, 0.85 * (1 - ss(0.08, 0.16, rd)) + n * 0.05);
      var sd = L.streamDist(x, z); if (sd < 0.24) c = mix(c, WATER, 0.6 * (1 - ss(0.06, 0.24, sd)));
      var pd = Math.sqrt((x - L.POOL.x) * (x - L.POOL.x) + (z - L.POOL.z) * (z - L.POOL.z)); if (pd < L.POOL.r + 0.4) c = mix(c, [0.82, 0.74, 0.52], 0.6 * (1 - ss(L.POOL.r, L.POOL.r + 0.4, pd)));
      pos[i + 1] = h; cols.push(c[0], c[1], c[2], 1);
    }
    g.updateVerticesData(B.VertexBuffer.PositionKind, pos); g.setVerticesData(B.VertexBuffer.ColorKind, cols);
    var nor = []; B.VertexData.ComputeNormals(pos, g.getIndices(), nor); g.updateVerticesData(B.VertexBuffer.NormalKind, nor); g.refreshBoundingInfo(); /* picking and culling use the raised hills */
    var m = new B.StandardMaterial('landallm', scene); m.diffuseColor = new B.Color3(1, 1, 1); m.specularColor = new B.Color3(0.05, 0.05, 0.05); m.diffuseTexture = L.grain(scene); m.diffuseTexture.uScale = 26; m.diffuseTexture.vScale = 17; g.material = m;
    g.receiveShadows = true; g.metadata = { land: true };
    for (var d2 = 0; d2 < L.cx.length; d2++) { var mx = 0; for (var k = 0; k < 40; k++) { var a = k * 0.157, r = (k % 5) * 0.35; mx = Math.max(mx, L.h(d2, Math.cos(a) * r, Math.sin(a) * r)); } L.maxH[d2] = mx; }
    return g;
  };
  /* the stream's water: a ribbon that follows the carved bed */
  L.buildStream = function (scene, mat) {
    var left = [], right = [], P = L.STREAM;
    for (var i = 0; i < P.length - 1; i++) for (var s = 0; s < 6; s++) { var t = s / 6, x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, z = P[i][1] + (P[i + 1][1] - P[i][1]) * t, dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], len = Math.sqrt(dx * dx + dz * dz), nx = -dz / len * 0.09, nz = dx / len * 0.09; left.push(new B.Vector3(x + nx, L.H(x + nx, z + nz) + 0.035, z + nz)); right.push(new B.Vector3(x - nx, L.H(x - nx, z - nz) + 0.035, z - nz)); }
    var rb = B.MeshBuilder.CreateRibbon('stream', { pathArray: [left, right] }, scene); rb.material = mat; rb.isPickable = false; L.waters.push({ m: rb, y: 0, ph: 1, ribbon: true }); return rb;
  };
  /* water surfaces that shimmer */
  L.waters = [];
  L.water = function (scene, name, x, y, z, rad, mat) { var w = B.MeshBuilder.CreateDisc(name, { radius: rad, tessellation: 28 }, scene); w.rotation.x = Math.PI / 2; w.position.set(x, y, z); w.material = mat; w.isPickable = false; L.waters.push({ m: w, y: y, ph: Math.random() * 6 }); return w; };
  L.tick = function (t) { L.waters.forEach(function (w) { if (w.ribbon) return; w.m.position.y = w.y + Math.sin(t * 1.3 + w.ph) * 0.006; var s = 1 + Math.sin(t * 0.9 + w.ph) * 0.012; w.m.scaling.set(s, s, 1); }); };
  return L;
})();
