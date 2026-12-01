/* Last Stand: 1999 — the artwork. Paints the terrain once (ocean depth, the Rockies and Appalachians in relief, deserts,
 * plains, forests, lakes, rivers, the coast as a raised slab) and draws every piece as a small upright model lit from
 * the upper left: soldiers, partisans, armoured cars, hovertanks, helicopters, bombers, city skylines and laser towers. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // ---------- noise ----------
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => vnoise(x, y) * 0.5 + vnoise(x * 2.03, y * 2.03) * 0.27 + vnoise(x * 4.1, y * 4.1) * 0.15 + vnoise(x * 8.3, y * 8.3) * 0.08;
  const mix = (a, b, t) => a + (b - a) * t;
  const mixC = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y); }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  // ---------- the terrain ----------
  function buildTerrain(M, TS) {
    const { GW, GH, G, land, rid } = M, Nn = GW * GH;
    const lonAt = x => M.LON0 + (x * G) / M.SX, latAt = y => M.LAT1 - (y * G) / M.SY;
    const isLand = c => land[c] === 1 || land[c] === 3;
    const dist = new Int16Array(Nn).fill(-1), q = new Int32Array(Nn); let qh = 0, qt = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const c = y * GW + x, l = isLand(c); if ((x > 0 && isLand(c - 1) !== l) || (x < GW - 1 && isLand(c + 1) !== l) || (y > 0 && isLand(c - GW) !== l) || (y < GH - 1 && isLand(c + GW) !== l)) { dist[c] = 0; q[qt++] = c; } }
    while (qh < qt) { const c = q[qh++], x = c % GW, y = (c / GW) | 0; for (const n of [x > 0 ? c - 1 : -1, x < GW - 1 ? c + 1 : -1, y > 0 ? c - GW : -1, y < GH - 1 ? c + GW : -1]) if (n >= 0 && dist[n] < 0 && isLand(n) === isLand(c)) { dist[n] = dist[c] + 1; q[qt++] = n; } }
    // elevation: ridges (wide for the Rockies) plus noise
    const ridges = M.RIDGES.map((r, i) => ({ pts: r.map(([lon, lat]) => M.toW(lon, lat)), w: i === 5 ? 40 : i >= 13 && i <= 15 ? 20 : i === 12 ? 28 : 24, h: i === 5 ? 0.92 : i === 12 ? 0.66 : i >= 9 && i <= 11 ? 0.5 : i >= 16 ? 0.7 : 0.8 }));
    const elev = new Float32Array(Nn);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x; if (!isLand(c)) continue;
      const wx = (x + 0.5) * G, wy = (y + 0.5) * G; let e = 0;
      for (const r of ridges) for (let i = 0; i + 1 < r.pts.length; i++) { const d = segDist(wx, wy, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]); if (d < r.w * 3) e = Math.max(e, r.h * Math.exp(-(d * d) / (2 * r.w * r.w))); }
      const lon = lonAt(x);
      const plateau = 0.16 * smooth(-121, -113, lon) * (1 - smooth(-106, -101, lon)); // the high west
      e = e * (0.45 + 0.85 * fbm(x * 0.045, y * 0.045)) + plateau + fbm(x * 0.02 + 7, y * 0.02 + 3) * 0.16 * smooth(0, 6, dist[c]);
      elev[c] = e;
    }
    const img = mk(GW, GH), cx = img.getContext('2d'), id = cx.createImageData(GW, GH), px = id.data;
    const DEEP = [10, 36, 66], MID = [20, 70, 108], SHALLOW = [52, 128, 150], LAKE = [40, 104, 138];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x; let col;
      if (land[c] === 2) { const n = fbm(x * 0.08, y * 0.08); col = mixC(LAKE, [60, 130, 160], n * 0.5); }
      else if (!isLand(c)) {
        const d = dist[c], n = fbm(x * 0.04, y * 0.04);
        col = d < 5 ? mixC(SHALLOW, MID, d / 5) : mixC(MID, DEEP, smooth(5, 46, d + n * 8));
        col = mixC(col, [col[0] + 10, col[1] + 14, col[2] + 16], n * 0.8 - 0.2);
      } else {
        const lon = lonAt(x), lat = latAt(y), n = fbm(x * 0.06 + 11, y * 0.06 + 5), n2 = vnoise(x * 0.11, y * 0.11);
        if (land[c] === 1 && rid[c] < 0) { // land beyond the war: a flat, dim relief
          const e2 = elev[c], cold = lat > 40;
          let b = cold ? [70, 84, 70] : [150, 130, 100]; b = mixC(b, [b[0] * 1.15, b[1] * 1.12, b[2] * 1.1], n * 0.8); b = mixC(b, [120, 116, 112], smooth(0.4, 0.8, e2));
          const ex2 = (x > 0 ? elev[c - 1] : e2) - (x < GW - 1 ? elev[c + 1] : e2), ey2 = (y > 0 ? elev[c - GW] : e2) - (y < GH - 1 ? elev[c + GW] : e2);
          col = b.map(v => v * (0.62 + clamp01(0.5 + (ex2 + ey2) * 5) * 0.4));
          const o = c * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255; continue;
        }
        const e = elev[c];
        // climate: wet forest in the north-west and east, dry plains, desert in the south-west
        const arid = smooth(37.8, 33.5, lat) * smooth(-121.5, -116, lon) * (1 - smooth(-104, -100.5, lon)) + smooth(44, 39, lat) * smooth(-120.5, -118, lon) * (1 - smooth(-112.5, -110, lon)) * 0.75;
        const plains = smooth(-106, -102, lon) * (1 - smooth(-98, -94.5, lon));
        const wet = smooth(-96, -90, lon) + smooth(41, 43.5, lat) * smooth(-119.5, -122.5, lon);
        let base = [110, 132, 72];                                                         // temperate green
        base = mixC(base, [62, 104, 58], clamp01(wet) * 0.8);                              // forest east and north-west
        base = mixC(base, [176, 160, 98], plains * (1 - clamp01(arid)));                   // prairie gold
        base = mixC(base, [206, 168, 112], clamp01(arid));                                 // desert sand
        base = mixC(base, [186, 116, 82], smooth(0.5, 0.75, n2) * 0.3 * smooth(0.4, 0.9, arid));   // red rock
        base = mixC(base, [86, 136, 70], 0.6 * smooth(30.5, 28.5, lat) * smooth(-84, -82, lon));            // Florida
        base = mixC(base, [58, 92, 58], 0.5 * smooth(43.5, 45.5, lat) * smooth(-97, -94, lon) * (1 - smooth(-84, -81, lon))); // the north woods
        base = mixC(base, [base[0] * 1.08, base[1] * 1.06, base[2]], smooth(0.5, 0.8, n) * 0.6);
        // hills and mountains
        base = mixC(base, [128, 112, 90], smooth(0.32, 0.62, e));
        base = mixC(base, [150, 146, 140], smooth(0.68, 0.92, e));
        if (e > 0.86 && lat > 36) base = mixC(base, [236, 240, 246], smooth(0.86, 1.02, e) * smooth(36, 40, lat) * 0.9);
        const ex = (x > 0 ? elev[c - 1] : e) - (x < GW - 1 ? elev[c + 1] : e), ey = (y > 0 ? elev[c - GW] : e) - (y < GH - 1 ? elev[c + GW] : e);
        const sh = clamp01(0.5 + (ex + ey) * 5);
        col = base.map(v => v * (0.7 + sh * 0.6));
        // foreign land, outside the war: darker and greyer (the invaders' staging zones are tinted by the renderer)
        if (land[c] === 1) { const g = (col[0] + col[1] + col[2]) / 3; col = mixC(col, [g, g, g], rid[c] >= 0 ? 0.25 : 0.7).map(v => v * (rid[c] >= 0 ? 0.86 : 0.6)); }
        if (dist[c] === 0 && arid < 0.6) col = mixC(col, [214, 200, 160], 0.4);
      }
      const o = c * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
    }
    cx.putImageData(id, 0, 0);

    const TW = M.W * TS, TH = M.H * TS;
    const poly = (c, pts) => { c.beginPath(); pts.forEach(([lon, lat], i) => { const [x, y] = M.toW(lon, lat); i ? c.lineTo(x * TS, y * TS) : c.moveTo(x * TS, y * TS); }); c.closePath(); };
    const mask = mk(TW, TH), m = mask.getContext('2d');
    m.fillStyle = '#000'; poly(m, M.LAND); m.fill();
    m.globalCompositeOperation = 'destination-out'; poly(m, M.SOUND); m.fill(); for (const l of M.LAKES) { poly(m, l); m.fill(); }
    m.globalCompositeOperation = 'source-over';
    const tex = mk(TW, TH), t = tex.getContext('2d');
    t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'high';
    t.drawImage(img, 0, 0, TW, TH);
    // the land is a raised slab: its south edge shows as an earthy cliff
    const cliff = mk(TW, TH), cl = cliff.getContext('2d');
    cl.drawImage(mask, 0, 0); cl.globalCompositeOperation = 'source-in'; cl.fillStyle = '#3a2e20'; cl.fillRect(0, 0, TW, TH);
    t.globalAlpha = 0.5; t.drawImage(cliff, 0, 10 * TS); t.globalAlpha = 1; t.drawImage(cliff, 0, 5 * TS);
    const top = mk(TW, TH), tp = top.getContext('2d');
    tp.drawImage(img, 0, 0, TW, TH); tp.globalCompositeOperation = 'destination-in'; tp.drawImage(mask, 0, 0);
    t.drawImage(top, 0, 0);
    // paper grain
    const grain = mk(256, 256), gr = grain.getContext('2d'), gd = gr.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) { const v = 128 + (hash(i, 99) - 0.5) * 60; gd.data[i * 4] = v; gd.data[i * 4 + 1] = v; gd.data[i * 4 + 2] = v; gd.data[i * 4 + 3] = 20; }
    gr.putImageData(gd, 0, 0);
    const gl = mk(TW, TH), gc = gl.getContext('2d'); gc.fillStyle = gc.createPattern(grain, 'repeat'); gc.fillRect(0, 0, TW, TH); gc.globalCompositeOperation = 'destination-in'; gc.drawImage(mask, 0, 0);
    t.globalCompositeOperation = 'overlay'; t.drawImage(gl, 0, 0); t.globalCompositeOperation = 'source-over';
    // lake shores
    t.save(); t.strokeStyle = 'rgba(220,235,240,.5)'; t.lineWidth = 1.4 * TS; for (const l of M.LAKES) { poly(t, l); t.stroke(); } t.restore();
    // rivers
    t.save(); t.lineCap = 'round'; t.lineJoin = 'round';
    M.RIVERS.forEach((r, ri) => {
      const pts = r.map(([lon, lat]) => M.toW(lon, lat).map(v => v * TS)), w = ri === 0 ? 1.4 : ri === 1 || ri === 2 ? 1.15 : 0.9;
      for (const [lw, col] of [[4.4 * w * TS, 'rgba(30,60,80,.3)'], [2.6 * w * TS, '#4f8cab'], [0.9 * w * TS, 'rgba(200,230,240,.55)']]) {
        t.strokeStyle = col; t.lineWidth = lw; t.beginPath();
        pts.forEach(([x, y], i) => { if (!i) return t.moveTo(x, y); const [px0, py0] = pts[i - 1]; const mx = (px0 + x) / 2 + Math.sin(i * 2.1 + ri) * 5 * TS, my = (py0 + y) / 2 + Math.cos(i * 1.7 + ri) * 5 * TS; t.quadraticCurveTo(mx, my, x, y); });
        t.stroke();
      }
    });
    t.restore();
    // borders between territories (dashed) and the national border (solid)
    const NT = M.NT;
    const borders = edgeLoops(M, (a, b) => a < NT && b >= 0 && b < NT && a < b, true);
    t.save(); t.lineJoin = 'round'; t.lineCap = 'round';
    t.strokeStyle = 'rgba(40,30,18,.5)'; t.lineWidth = 2 * TS; t.setLineDash([5 * TS, 4 * TS]);
    for (const l of borders) { t.beginPath(); l.forEach(([x, y], i) => i ? t.lineTo(x * TS, y * TS) : t.moveTo(x * TS, y * TS)); t.stroke(); }
    t.setLineDash([]);
    const nat = edgeLoops(M, (a, b) => a < NT && (b === -1 || b >= NT) && b !== -2 && landAt(M, b) , true, true);
    t.strokeStyle = 'rgba(250,240,215,.7)'; t.lineWidth = 3.2 * TS;
    for (const l of nat) { t.beginPath(); l.forEach(([x, y], i) => i ? t.lineTo(x * TS, y * TS) : t.moveTo(x * TS, y * TS)); t.stroke(); }
    t.strokeStyle = 'rgba(60,30,20,.55)'; t.lineWidth = 1.2 * TS;
    for (const l of nat) { t.beginPath(); l.forEach(([x, y], i) => i ? t.lineTo(x * TS, y * TS) : t.moveTo(x * TS, y * TS)); t.stroke(); }
    t.restore();
    const outlines = M.nodes.map(p => { const loops = edgeLoops(M, (a, b) => a === p.id && b !== p.id, false); const path = new Path2D(); for (const l of loops) { l.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath(); } return path; });
    const coast = [M.LAND].concat(M.LAKES).map(pl => pl.map(([lon, lat]) => M.toW(lon, lat)));
    // mountains, forests and cacti to stand on the map
    const peaks = [], trees = [];
    for (let y = 2; y < GH - 2; y += 5) for (let x = 2; x < GW - 2; x += 5) {
      const jx = x + Math.floor(hash(x, y) * 5), jy = y + Math.floor(hash(y, x) * 5), c = jy * GW + jx; if (!isLand(c) || dist[c] < 2) continue;
      const e = elev[c], lat = latAt(jy), lon = lonAt(jx), wx = (jx + 0.5) * G, wy = (jy + 0.5) * G, far = land[c] === 1;
      const crowd = M.nodes.some(n => Math.abs(n.x - wx) < 60 && Math.abs(n.y - wy) < 44 || Math.abs(n.cx - wx) < 70 && Math.abs(n.cy - wy) < 60);
      if (e > 0.58 && hash(jx * 3, jy) < (crowd ? 0.03 : 0.16)) peaks.push({ x: wx, y: wy, h: Math.min(1, e), snow: e > 0.8 && lat > 37, far });
      else if (e < 0.55 && ((lon < -120.5 && lat > 41.5) || (lon > -96 && (lat > 43.5 || lat < 35)) || (lon > -86 && lat > 36)) && hash(jx, jy * 7) < 0.22 && vnoise(jx * 0.08, jy * 0.08) > 0.42) trees.push({ x: wx, y: wy, s: 0.8 + hash(jx, jy) * 0.5, kind: lon > -96 && lat < 35 ? 'pine2' : 'pine', far });
      else if (e < 0.55 && lon > -96 && lat > 35 && lat < 43.5 && hash(jx * 5, jy * 3) < 0.07) trees.push({ x: wx, y: wy, s: 0.8, kind: 'oak', far });
      else if (lat < 35.5 && lon > -117 && lon < -103 && e < 0.5 && hash(jx * 7, jy * 5) < 0.05) trees.push({ x: wx, y: wy, s: 0.9 + hash(jx, jy) * 0.4, kind: 'cactus', far });
    }
    peaks.sort((a, b) => a.y - b.y); trees.sort((a, b) => a.y - b.y);
    return { tex, mask, TS, outlines, coast, peaks, trees };
  }
  function landAt(M, b) { return true; }
  // closed loops (world coords, smoothed) around cell edges where test(own, other) holds
  function edgeLoops(M, test, open, landOnly) {
    const { GW, GH, G, rid, land } = M, starts = new Map(), add = (x1, y1, x2, y2) => { const k = x1 + ',' + y1; (starts.get(k) || starts.set(k, []).get(k)).push([x1, y1, x2, y2]); };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const a = rid[y * GW + x]; if (a < 0) continue;
      const nb = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) return -2; const c = yy * GW + xx; if (landOnly && !(land[c] === 1 || land[c] === 3)) return -2; return rid[c]; };
      if (test(a, nb(x, y - 1))) add(x, y, x + 1, y);
      if (test(a, nb(x + 1, y))) add(x + 1, y, x + 1, y + 1);
      if (test(a, nb(x, y + 1))) add(x + 1, y + 1, x, y + 1);
      if (test(a, nb(x - 1, y))) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const [, list] of starts) while (list.length) {
      let e = list.pop(); const pts = [[(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]];
      for (let guard = 0; guard < 100000; guard++) { const nx = starts.get(e[2] + ',' + e[3]); if (!nx || !nx.length) break; e = nx.pop(); pts.push([(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]); }
      if (pts.length < 3) continue;
      let s = pts;
      for (let it = 0; it < 2; it++) { const o = []; for (let i = 0; i < s.length - (open ? 1 : 0); i++) { const a = s[i], b = s[(i + 1) % s.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } s = o; }
      loops.push(s.map(([x, y]) => [x * G, y * G]));
    }
    return loops;
  }

  // ---------- pieces ----------
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = k < 0 ? 0 : 255, t = Math.abs(k); r = Math.round(r + (f - r) * t); g = Math.round(g + (f - g) * t); b = Math.round(b + (f - b) * t); return `rgb(${r},${g},${b})`; }
  function ground(c, w, a) { const g = c.createRadialGradient(0, 0, 1, 0, 0, w); g.addColorStop(0, `rgba(12,10,6,${a || 0.45})`); g.addColorStop(1, 'rgba(12,10,6,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, w, w * 0.38, 0, 0, TAU); c.fill(); }
  const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  function soldier(c, col, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#2b2a22'; c.fillRect(-3, -10, 2.6, 10); c.fillRect(0.6, -10, 2.6, 10);               // boots and legs
    c.fillStyle = lg(c, -6, 0, 6, 0, [[0, shade(col, 0.2)], [1, shade(col, -0.45)]]);
    c.beginPath(); c.moveTo(-5.5, -9); c.lineTo(5.5, -9); c.lineTo(5, -23); c.lineTo(-5, -23); c.closePath(); c.fill();
    c.fillStyle = shade(col, -0.55); c.fillRect(-5, -17, 10, 2);                                           // webbing
    c.fillStyle = '#d6a47a'; c.beginPath(); c.arc(0, -26.5, 3.8, 0, TAU); c.fill();
    c.fillStyle = shade(col, -0.35); c.beginPath(); c.ellipse(0, -28.3, 5.4, 3.4, 0, Math.PI, 0); c.fill(); c.fillRect(-5.6, -28.6, 11.2, 1.6); // helmet
    c.strokeStyle = '#1f1d18'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -14); c.lineTo(9, -24); c.stroke();  // rifle
    c.restore();
  }
  function infantry(c, col) { ground(c, 16); soldier(c, col, -8, -3, 0.85); soldier(c, col, 8, -3, 0.85); soldier(c, col, 0, 2, 1); }
  function partisan(c, col) {
    ground(c, 15);
    for (const [ox, oy, s, shirt] of [[-6, -2, 0.9, '#7a3a2a'], [6, 2, 1, '#3e5a3a']]) {
      c.save(); c.translate(ox, oy); c.scale(s, s);
      c.fillStyle = '#3a3a48'; c.fillRect(-3, -10, 2.6, 10); c.fillRect(0.6, -10, 2.6, 10);            // jeans
      c.fillStyle = shirt; c.fillRect(-5, -23, 10, 14);
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 0.8; for (let k = -3; k <= 3; k += 3) { c.beginPath(); c.moveTo(-5, -23 + k + 7); c.lineTo(5, -23 + k + 7); c.stroke(); c.beginPath(); c.moveTo(k, -23); c.lineTo(k, -9); c.stroke(); } // plaid
      c.fillStyle = col; c.fillRect(-5.4, -20, 3, 3);                                                         // armband
      c.fillStyle = '#d6a47a'; c.beginPath(); c.arc(0, -26.5, 3.8, 0, TAU); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(0, -28, 4, Math.PI, 0); c.fill(); c.fillRect(0, -28.4, 6, 1.6); // cap
      c.strokeStyle = '#5a3a1e'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-4, -8); c.lineTo(8, -28); c.stroke();
      c.restore();
    }
  }
  function mobile(c, col) {
    ground(c, 22);
    c.save(); c.translate(0, -3);
    // an eight-wheeled armoured car
    for (const wx of [-13, -5, 4, 12]) { c.fillStyle = '#1c1c1c'; c.beginPath(); c.ellipse(wx, 0, 3.8, 3.8, 0, 0, TAU); c.fill(); c.fillStyle = '#555'; c.beginPath(); c.arc(wx, 0, 1.4, 0, TAU); c.fill(); }
    c.fillStyle = lg(c, 0, -16, 0, -2, [[0, shade(col, 0.25)], [1, shade(col, -0.45)]]);
    c.beginPath(); c.moveTo(-18, -3); c.lineTo(-17, -11); c.lineTo(-10, -15); c.lineTo(14, -15); c.lineTo(19, -9); c.lineTo(18, -3); c.closePath(); c.fill();
    c.fillStyle = shade(col, -0.25); c.fillRect(-6, -20, 11, 5);                                              // hatch
    c.strokeStyle = '#222'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(5, -18); c.lineTo(15, -19); c.stroke();
    c.fillStyle = 'rgba(180,220,255,.7)'; c.fillRect(11, -13, 5, 3);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-16, -12, 30, 1.5);
    c.restore();
  }
  function hovertank(c, col) {
    // the glow underneath: it floats
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 22); g.addColorStop(0, 'rgba(120,220,255,.55)'); g.addColorStop(1, 'rgba(120,220,255,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 22, 7, 0, 0, TAU); c.fill();
    c.save(); c.translate(0, -7);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 4, 19, 3, 0, 0, TAU); c.fill();
    c.fillStyle = lg(c, 0, -12, 0, 2, [[0, shade(col, 0.3)], [0.5, col], [1, shade(col, -0.55)]]);
    c.beginPath(); c.moveTo(-20, 0); c.lineTo(-16, -8); c.lineTo(14, -9); c.lineTo(22, -3); c.lineTo(18, 2); c.lineTo(-17, 2); c.closePath(); c.fill();
    c.fillStyle = '#7fe0ff'; c.fillRect(-15, 0.5, 30, 1.4);                                                   // skirt glow
    c.fillStyle = lg(c, 0, -17, 0, -8, [[0, shade(col, 0.35)], [1, shade(col, -0.3)]]);
    c.beginPath(); c.moveTo(-8, -8); c.lineTo(-6, -15); c.lineTo(5, -15); c.lineTo(8, -8); c.closePath(); c.fill();  // turret
    c.strokeStyle = '#1e1e22'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(6, -12); c.lineTo(24, -13.5); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-14, -7.5, 26, 1.2);
    c.restore();
  }
  // helicopters and bombers fly: their models sit above a ground shadow
  function heli(c, col) {
    ground(c, 15, 0.3);
    c.save(); c.translate(0, -26);
    c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-9, 8); c.lineTo(8, 8); c.moveTo(-6, 4); c.lineTo(-6, 8); c.moveTo(5, 4); c.lineTo(5, 8); c.stroke(); // skids
    c.fillStyle = lg(c, 0, -6, 0, 6, [[0, shade(col, 0.3)], [1, shade(col, -0.5)]]);
    c.beginPath(); c.ellipse(-1, 0, 11, 6, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(8, -2); c.lineTo(27, -4); c.lineTo(27, 0); c.lineTo(8, 3); c.closePath(); c.fill();    // tail boom
    c.fillStyle = shade(col, -0.3); c.beginPath(); c.moveTo(24, -4); c.lineTo(28, -11); c.lineTo(29, -3); c.closePath(); c.fill();
    c.fillStyle = 'rgba(170,220,255,.85)'; c.beginPath(); c.ellipse(-7, -1, 4.5, 3.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#222'; c.fillRect(-2, -9, 3, 3);
    c.restore();
  }
  function bomber(c, col) {
    ground(c, 20, 0.25);
    c.save(); c.translate(0, -44);
    c.fillStyle = lg(c, 0, -10, 0, 10, [[0, shade(col, 0.35)], [1, shade(col, -0.5)]]);
    c.beginPath(); c.moveTo(24, 0); c.lineTo(-6, -4); c.lineTo(-18, -16); c.lineTo(-14, -3); c.lineTo(-22, -2); c.lineTo(-22, 2); c.lineTo(-14, 3); c.lineTo(-18, 14); c.lineTo(-6, 4); c.closePath(); c.fill();
    c.fillStyle = shade(col, -0.35); c.beginPath(); c.moveTo(-14, -1); c.lineTo(-20, -9); c.lineTo(-17, -1); c.closePath(); c.fill();
    c.fillStyle = 'rgba(170,220,255,.9)'; c.beginPath(); c.ellipse(14, -0.8, 4, 1.8, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,170,80,.9)'; c.beginPath(); c.arc(-22.5, 0, 1.8, 0, TAU); c.fill();
    c.restore();
  }
  function skyline(c, col, big, capital) {
    ground(c, big ? 34 : 28);
    const B = big ? [[-22, 30, 9], [-12, 46, 10], [-1, 58, 9], [9, 40, 11], [20, 28, 9], [-5, 22, 12]] : [[-17, 24, 9], [-6, 36, 10], [5, 30, 10], [15, 20, 8], [-2, 16, 11]];
    for (const [x, h, w] of B) {
      c.fillStyle = lg(c, x - w / 2, 0, x + w / 2, 0, [[0, '#d7dbe2'], [0.55, '#a8aeb9'], [1, '#6c7280']]);
      c.fillRect(x - w / 2, -h, w, h);
      c.fillStyle = 'rgba(255,226,140,.85)';
      for (let yy = -h + 4; yy < -3; yy += 5) for (let xx = x - w / 2 + 2; xx < x + w / 2 - 2; xx += 3.2) if (hash(xx * 7 | 0, yy * 3 | 0) < 0.55) c.fillRect(xx, yy, 1.6, 2);
    }
    if (capital) { c.fillStyle = '#f2efe6'; c.fillRect(-12, -14, 24, 12); c.beginPath(); c.arc(0, -14, 8, Math.PI, 0); c.fill(); c.fillRect(-1, -26, 2, 5); for (let i = -10; i <= 10; i += 4) { c.fillStyle = '#c8c4b8'; c.fillRect(i, -12, 1.4, 10); } }
    // the flag of whoever holds it
    const fx = big ? 0 : -6, fh = big ? 70 : 48;
    c.strokeStyle = '#333'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(fx, -fh + 30); c.lineTo(fx, -fh); c.stroke();
    c.fillStyle = col; c.fillRect(fx, -fh, 13, 8); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(fx, -fh, 13, 2);
  }
  function tower(c) {
    ground(c, 14);
    c.fillStyle = lg(c, -6, 0, 6, 0, [[0, '#f3f6fb'], [0.6, '#c3cad6'], [1, '#8a93a3']]);
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(-3, -50); c.lineTo(3, -50); c.lineTo(6, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,70,90,.5)'; c.lineWidth = 0.8; for (let y = -6; y > -48; y -= 6) { c.beginPath(); c.moveTo(-5.5 + (-y) * 0.05, y); c.lineTo(5.5 - (-y) * 0.05, y); c.stroke(); }
    c.fillStyle = '#4a5468'; c.fillRect(-7, -54, 14, 5);
    const g = c.createRadialGradient(0, -60, 1, 0, -60, 12); g.addColorStop(0, 'rgba(230,255,255,1)'); g.addColorStop(0.4, 'rgba(90,230,255,.8)'); g.addColorStop(1, 'rgba(90,230,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -60, 12, 0, TAU); c.fill();
    c.fillStyle = '#bff6ff'; c.beginPath(); c.moveTo(0, -67); c.lineTo(4, -60); c.lineTo(0, -54); c.lineTo(-4, -60); c.closePath(); c.fill();
  }
  function mountain(c, h, snow) {
    const s = 14 + h * 20;
    c.fillStyle = 'rgba(30,20,10,.25)'; c.beginPath(); c.ellipse(4, 1, s * 1.05, s * 0.28, 0, 0, TAU); c.fill();
    c.fillStyle = '#8a7c6a'; c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 0.1, -s * 1.15); c.lineTo(s, 0); c.closePath(); c.fill();
    c.fillStyle = '#665a4c'; c.beginPath(); c.moveTo(-s * 0.1, -s * 1.15); c.lineTo(s, 0); c.lineTo(s * 0.15, 0); c.closePath(); c.fill();
    if (snow) { c.fillStyle = '#f3f5f8'; c.beginPath(); c.moveTo(-s * 0.38, -s * 0.72); c.lineTo(-s * 0.1, -s * 1.15); c.lineTo(s * 0.32, -s * 0.72); c.lineTo(s * 0.1, -s * 0.8); c.lineTo(-s * 0.12, -s * 0.68); c.closePath(); c.fill(); }
  }
  function tree(c, s, kind) {
    c.fillStyle = 'rgba(20,30,10,.25)'; c.beginPath(); c.ellipse(3, 0.5, 6 * s, 2 * s, 0, 0, TAU); c.fill();
    if (kind === 'cactus') { c.fillStyle = '#4f7a3a'; c.fillRect(-1.5 * s, -14 * s, 3 * s, 14 * s); c.fillRect(-5 * s, -10 * s, 2.4 * s, 5 * s); c.fillRect(-5 * s, -7 * s, 4 * s, 2 * s); c.fillRect(3 * s, -12 * s, 2.4 * s, 5 * s); c.fillRect(1 * s, -9 * s, 4 * s, 2 * s); return; }
    c.fillStyle = '#4a3420'; c.fillRect(-0.8 * s, -5 * s, 1.6 * s, 5 * s);
    if (kind === 'oak') { c.fillStyle = '#4c6e34'; c.beginPath(); c.arc(0, -8 * s, 5 * s, 0, TAU); c.fill(); c.fillStyle = '#668a44'; c.beginPath(); c.arc(-1.5 * s, -9.5 * s, 2.6 * s, 0, TAU); c.fill(); return; }
    c.fillStyle = kind === 'pine2' ? '#365a2a' : '#26442a'; c.beginPath(); c.moveTo(-5 * s, -3 * s); c.lineTo(0, -16 * s); c.lineTo(5 * s, -3 * s); c.closePath(); c.fill();
    c.fillStyle = kind === 'pine2' ? '#4a7434' : '#345e36'; c.beginPath(); c.moveTo(-4 * s, -8 * s); c.lineTo(0, -17 * s); c.lineTo(1.4 * s, -9 * s); c.closePath(); c.fill();
  }

  // sprites are cached per kind and colour, drawn at 2x for sharp edges
  const cache = new Map();
  function sprite(kind, col, extra) {
    const key = kind + col + (extra || '');
    let s = cache.get(key); if (s) return s;
    const W = 96, H = 110, R = 2, cv = mk(W * R, H * R), c = cv.getContext('2d');
    c.scale(R, R); c.translate(W / 2, H * 0.8);
    if (kind === 'i') infantry(c, col); else if (kind === 'p') partisan(c, col); else if (kind === 'm') mobile(c, col); else if (kind === 't') hovertank(c, col);
    else if (kind === 'h') heli(c, col); else if (kind === 'b') bomber(c, col);
    else if (kind === 'city') skyline(c, col, extra === 'big', extra === 'capital'); else if (kind === 'tower') tower(c);
    s = { cv, w: W, h: H, ax: W / 2, ay: H * 0.8 }; cache.set(key, s); return s;
  }

  root.LSArt = { buildTerrain, sprite, mountain, tree, shade, fbm, hash, vnoise, mk };
})(typeof window !== 'undefined' ? window : globalThis);
