/* Legions of Rome: the artwork. Paints the terrain once (sea depth, hills, deserts, forests, rivers, coast cliffs,
 * province borders) and draws every piece as a little upright figure with light from the upper left. */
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
  function mk(w, h) { const c = typeof document !== 'undefined' ? document.createElement('canvas') : null; c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  // ---------- the terrain ----------
  function buildTerrain(M, TS) {
    const { GW, GH, G, land, rid } = M, N = GW * GH;
    const lonAt = x => M.LON0 + (x * G) / 40, latAt = y => M.LAT1 - (y * G) / 50;
    // distance (cells) from the coast, for both land and sea
    const dist = new Int16Array(N).fill(-1), q = new Int32Array(N); let qh = 0, qt = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const c = y * GW + x; const l = land[c]; if ((x > 0 && land[c - 1] !== l) || (x < GW - 1 && land[c + 1] !== l) || (y > 0 && land[c - GW] !== l) || (y < GH - 1 && land[c + GW] !== l)) { dist[c] = 0; q[qt++] = c; } }
    while (qh < qt) { const c = q[qh++], x = c % GW, y = (c / GW) | 0; for (const n of [x > 0 ? c - 1 : -1, x < GW - 1 ? c + 1 : -1, y > 0 ? c - GW : -1, y < GH - 1 ? c + GW : -1]) if (n >= 0 && dist[n] < 0 && land[n] === land[c]) { dist[n] = dist[c] + 1; q[qt++] = n; } }
    // elevation: ridges plus noise
    const ridges = M.RIDGES.map(r => r.map(([lon, lat]) => M.toW(lon, lat)));
    const elev = new Float32Array(N);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x; if (!land[c]) continue;
      const wx = (x + 0.5) * G, wy = (y + 0.5) * G; let e = 0;
      for (const r of ridges) for (let i = 0; i + 1 < r.length; i++) { const d = segDist(wx, wy, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]); if (d < 90) e = Math.max(e, Math.exp(-(d * d) / (2 * 26 * 26))); }
      e = e * (0.75 + 0.5 * fbm(x * 0.05, y * 0.05)) + fbm(x * 0.02 + 7, y * 0.02 + 3) * 0.22 * smooth(0, 6, dist[c]);
      elev[c] = e;
    }
    const img = mk(GW, GH), cx = img.getContext('2d'), id = cx.createImageData(GW, GH), px = id.data;
    const DEEP = [16, 52, 84], MID = [28, 86, 118], SHALLOW = [58, 142, 160];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const c = y * GW + x; let col;
      if (!land[c]) {
        const d = dist[c], n = fbm(x * 0.04, y * 0.04);
        col = d < 6 ? mixC(SHALLOW, MID, d / 6) : mixC(MID, DEEP, smooth(6, 40, d + n * 8));
        col = mixC(col, [col[0] + 10, col[1] + 14, col[2] + 16], n * 0.8 - 0.2);
      } else {
        const lon = lonAt(x), lat = latAt(y), e = elev[c], n = fbm(x * 0.06 + 11, y * 0.06 + 5);
        // climate: green north, olive Mediterranean, sand in the south and the east
        let desert = 0;
        if (lat < 33.2) desert = smooth(33.2, 31.4, lat);
        if (lon > 35.6 && lat < 34.5) desert = Math.max(desert, smooth(35.6, 37, lon) * smooth(34.5, 32.5, lat));
        if (lon > 30.2 && lon < 31.8 && lat < 31.4) desert *= 0.35 + 0.65 * smooth(0.15, 0.6, Math.abs(lon - 31.05 + (31 - lat) * 0.05)); // the green Nile
        if (lon > 38 && lat > 35 && lat < 37.5) desert *= 0.6;
        const north = smooth(41, 50, lat);
        let base = mixC([150, 146, 92], [92, 120, 64], north);           // olive to green
        base = mixC(base, [118, 128, 72], smooth(0.55, 0.75, n) * (1 - desert) * 0.7);
        base = mixC(base, [220, 190, 130], desert);                     // sand
        if (desert > 0.4) base = mixC(base, [235, 205, 150], smooth(0.45, 0.8, vnoise(x * 0.25, y * 0.08)) * 0.4);
        // hills and mountains
        base = mixC(base, [140, 122, 98], smooth(0.35, 0.7, e));
        base = mixC(base, [164, 158, 150], smooth(0.72, 0.92, e));
        if (lat > 41 && e > 0.86) base = mixC(base, [242, 244, 248], smooth(0.86, 0.98, e));
        // hillshade (light from the north west)
        const ex = (x > 0 ? elev[c - 1] : e) - (x < GW - 1 ? elev[c + 1] : e), ey = (y > 0 ? elev[c - GW] : e) - (y < GH - 1 ? elev[c + GW] : e);
        const sh = clamp01(0.5 + (ex + ey) * 4.5);
        col = base.map(v => v * (0.72 + sh * 0.56));
        // barbarian lands beyond the frontier: darker and greyer
        if (rid[c] < 0) { const g = (col[0] + col[1] + col[2]) / 3; col = mixC(col, [g, g, g], 0.45).map(v => v * 0.72); }
        // a pale beach line
        if (dist[c] === 0 && desert < 0.5) col = mixC(col, [214, 200, 160], 0.45);
      }
      const o = c * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
    }
    cx.putImageData(id, 0, 0);

    // vector land mask (crisp coasts)
    const TW = M.W * TS, TH = M.H * TS;
    const poly = (c, pts) => { c.beginPath(); pts.forEach(([lon, lat], i) => { const [x, y] = M.toW(lon, lat); i ? c.lineTo(x * TS, y * TS) : c.moveTo(x * TS, y * TS); }); c.closePath(); };
    const mask = mk(TW, TH), m = mask.getContext('2d');
    m.fillStyle = '#000'; m.fillRect(0, 0, TW, TH);
    m.globalCompositeOperation = 'destination-out'; for (const s of [M.MED, M.ATLANTIC, M.EUXINE, M.RED, M.CASPIAN, M.PERSIC]) { poly(m, s); m.fill(); }
    m.globalCompositeOperation = 'source-over'; for (const s of M.ISLANDS) { poly(m, s); m.fill(); }

    const tex = mk(TW, TH), t = tex.getContext('2d');
    t.imageSmoothingEnabled = true; t.imageSmoothingQuality = 'high';
    t.drawImage(img, 0, 0, TW, TH);
    // the cliff: land is a raised slab, its southern edge shows as an earthy face
    const cliff = mk(TW, TH), cl = cliff.getContext('2d');
    cl.drawImage(mask, 0, 0); cl.globalCompositeOperation = 'source-in'; cl.fillStyle = '#3d3022'; cl.fillRect(0, 0, TW, TH);
    t.globalAlpha = 0.55; t.drawImage(cliff, 0, 9 * TS); t.globalAlpha = 1; t.drawImage(cliff, 0, 5 * TS);
    const top = mk(TW, TH), tp = top.getContext('2d');
    tp.drawImage(img, 0, 0, TW, TH); tp.globalCompositeOperation = 'destination-in'; tp.drawImage(mask, 0, 0);
    t.drawImage(top, 0, 0);
    // paper grain over the land
    const grain = mk(256, 256), gr = grain.getContext('2d'), gd = gr.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) { const v = 128 + (hash(i, 99) - 0.5) * 60; gd.data[i * 4] = v; gd.data[i * 4 + 1] = v; gd.data[i * 4 + 2] = v; gd.data[i * 4 + 3] = 22; }
    gr.putImageData(gd, 0, 0);
    const gl = mk(TW, TH), gc = gl.getContext('2d'); gc.fillStyle = gc.createPattern(grain, 'repeat'); gc.fillRect(0, 0, TW, TH); gc.globalCompositeOperation = 'destination-in'; gc.drawImage(mask, 0, 0);
    t.globalCompositeOperation = 'overlay'; t.drawImage(gl, 0, 0); t.globalCompositeOperation = 'source-over';
    // rivers
    t.save(); t.lineCap = 'round'; t.lineJoin = 'round';
    for (const r of M.RIVERS) {
      const pts = r.map(([lon, lat]) => M.toW(lon, lat).map(v => v * TS));
      for (const [w, col] of [[4.2 * TS, 'rgba(40,70,90,.35)'], [2.6 * TS, '#5c95b0'], [1 * TS, 'rgba(200,230,240,.6)']]) {
        t.strokeStyle = col; t.lineWidth = w; t.beginPath();
        pts.forEach(([x, y], i) => { if (!i) return t.moveTo(x, y); const [px0, py0] = pts[i - 1]; const mx = (px0 + x) / 2 + Math.sin(i * 2.1) * 6 * TS, my = (py0 + y) / 2 + Math.cos(i * 1.7) * 6 * TS; t.quadraticCurveTo(mx, my, x, y); });
        t.stroke();
      }
    }
    t.restore();
    // borders between neighbours (and the frontier with the barbarians)
    const borders = edgeLoops(M, (a, b) => b >= -1 && b < 100 && b !== a && (b === -1 || a < b), true);
    t.save(); t.lineJoin = 'round'; t.lineCap = 'round';
    t.strokeStyle = 'rgba(60,40,20,.55)'; t.lineWidth = 2.2 * TS; t.setLineDash([5 * TS, 4 * TS]);
    for (const l of borders) { t.beginPath(); l.forEach(([x, y], i) => i ? t.lineTo(x * TS, y * TS) : t.moveTo(x * TS, y * TS)); t.stroke(); }
    t.restore();
    // outlines of each province (for highlights) and the coast (for surf)
    const outlines = M.provinces.map(p => { const loops = edgeLoops(M, (a, b) => a === p.id && b !== p.id, false); const path = new Path2D(); for (const l of loops) { l.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath(); } return path; });
    const coast = [M.MED, M.ATLANTIC, M.EUXINE, M.RED, M.CASPIAN, M.PERSIC].concat(M.ISLANDS).map(pl => pl.map(([lon, lat]) => M.toW(lon, lat)));
    // mountains and forests to stand on the map
    const peaks = [], trees = [];
    for (let y = 2; y < GH - 2; y += 5) for (let x = 2; x < GW - 2; x += 5) {
      const jx = x + Math.floor(hash(x, y) * 5), jy = y + Math.floor(hash(y, x) * 5), c = jy * GW + jx; if (!land[c] || dist[c] < 2) continue;
      const e = elev[c], lat = latAt(jy), wx = (jx + 0.5) * G, wy = (jy + 0.5) * G;
      if (e > 0.68 && hash(jx * 3, jy) < 0.2) peaks.push({ x: wx, y: wy, h: e, snow: e > 0.8 || lat > 45 });
      else if (e < 0.5 && lat > 42.5 && lat < 55 && hash(jx, jy * 7) < 0.18 + smooth(44, 50, lat) * 0.35 && vnoise(jx * 0.08, jy * 0.08) > 0.45) trees.push({ x: wx, y: wy, s: 0.8 + hash(jx, jy) * 0.5, wild: rid[c] < 0 });
      else if (e < 0.4 && lat > 35 && lat < 42.5 && hash(jx * 5, jy * 3) < 0.05) trees.push({ x: wx, y: wy, s: 0.7, olive: true, wild: rid[c] < 0 });
    }
    peaks.sort((a, b) => a.y - b.y); trees.sort((a, b) => a.y - b.y);
    return { tex, mask, TS, outlines, coast, peaks, trees };
  }
  // closed loops (world coords, smoothed) around cell edges where test(own, other) holds
  function edgeLoops(M, test, open) {
    const { GW, GH, G, rid } = M, starts = new Map(), add = (x1, y1, x2, y2) => { const k = x1 + ',' + y1; (starts.get(k) || starts.set(k, []).get(k)).push([x1, y1, x2, y2]); };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const a = rid[y * GW + x]; if (a < 0 || a >= 100) continue;
      const nb = (xx, yy) => (xx < 0 || yy < 0 || xx >= GW || yy >= GH) ? -2 : rid[yy * GW + xx];
      if (test(a, nb(x, y - 1))) add(x, y, x + 1, y);
      if (test(a, nb(x + 1, y))) add(x + 1, y, x + 1, y + 1);
      if (test(a, nb(x, y + 1))) add(x + 1, y + 1, x, y + 1);
      if (test(a, nb(x - 1, y))) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const [k, list] of starts) while (list.length) {
      let e = list.pop(); const pts = [[(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]];
      for (let guard = 0; guard < 100000; guard++) {
        const nx = starts.get(e[2] + ',' + e[3]); if (!nx || !nx.length) break;
        e = nx.pop(); pts.push([(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]);
      }
      if (pts.length < 3) continue;
      // smooth the staircase a little (Chaikin), then into world units
      let s = pts;
      for (let it = 0; it < 2; it++) { const o = []; for (let i = 0; i < s.length - (open ? 1 : 0); i++) { const a = s[i], b = s[(i + 1) % s.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } s = o; }
      loops.push(s.map(([x, y]) => [x * G, y * G]));
    }
    return loops;
  }

  // ---------- pieces: little figures with light from the upper left ----------
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = k < 0 ? 0 : 255, t = Math.abs(k); r = Math.round(r + (f - r) * t); g = Math.round(g + (f - g) * t); b = Math.round(b + (f - b) * t); return `rgb(${r},${g},${b})`; }
  function ground(c, w) { const g = c.createRadialGradient(0, 0, 1, 0, 0, w); g.addColorStop(0, 'rgba(20,14,8,.45)'); g.addColorStop(1, 'rgba(20,14,8,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, w, w * 0.38, 0, 0, TAU); c.fill(); }
  function body(c, col, x, y) {
    // legs, tunic, arms, head with helmet
    c.fillStyle = '#5a3a24'; c.fillRect(x - 3, y - 9, 2.4, 9); c.fillRect(x + 0.8, y - 9, 2.4, 9);
    const tg = c.createLinearGradient(x - 6, 0, x + 6, 0); tg.addColorStop(0, shade(col, 0.25)); tg.addColorStop(1, shade(col, -0.35));
    c.fillStyle = tg; c.beginPath(); c.moveTo(x - 6, y - 8); c.lineTo(x + 6, y - 8); c.lineTo(x + 5, y - 22); c.lineTo(x - 5, y - 22); c.closePath(); c.fill();
    c.fillStyle = '#9aa0a8'; c.fillRect(x - 5, y - 22, 10, 5); // armour
    c.fillStyle = '#d9a77c'; c.beginPath(); c.arc(x, y - 26, 4, 0, TAU); c.fill();
    c.fillStyle = '#b8bec6'; c.beginPath(); c.arc(x, y - 27.5, 4.4, Math.PI, 0); c.fill();
  }
  function infantry(c, col) {
    ground(c, 14);
    for (const [ox, oy, s] of [[-7, -3, 0.85], [7, -3, 0.85], [0, 2, 1]]) {
      c.save(); c.translate(ox, oy); c.scale(s, s);
      body(c, col, 0, 0);
      c.fillStyle = shade(col, -0.5); c.fillRect(-0.4, -36, 2, 6); c.fillStyle = col; c.fillRect(-2.5, -35, 5, 2.5); // plume
      c.strokeStyle = '#6b5236'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(7, -2); c.lineTo(9, -40); c.stroke(); c.fillStyle = '#c9ccd2'; c.beginPath(); c.moveTo(9, -40); c.lineTo(7.6, -46); c.lineTo(10.4, -46.5); c.closePath(); c.fill();
      // the big curved shield in the player's colour, with a gold boss
      const sg = c.createLinearGradient(-10, 0, 0, 0); sg.addColorStop(0, shade(col, 0.2)); sg.addColorStop(1, shade(col, -0.3));
      c.fillStyle = sg; c.strokeStyle = '#d8b04a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-9, -24); c.quadraticCurveTo(-11, -15, -9, -5); c.lineTo(-2, -5); c.quadraticCurveTo(-1, -15, -2, -24); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#f0cf6a'; c.beginPath(); c.arc(-5.5, -14.5, 1.7, 0, TAU); c.fill();
      c.restore();
    }
  }
  function horse(c, x, y, col) {
    const hg = c.createLinearGradient(0, y - 18, 0, y); hg.addColorStop(0, '#9a6a3e'); hg.addColorStop(1, '#5c3a20');
    c.fillStyle = hg;
    c.beginPath(); c.ellipse(x, y - 12, 11, 5.5, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(x + 7, y - 15); c.lineTo(x + 13, y - 25); c.lineTo(x + 17, y - 23); c.lineTo(x + 12, y - 12); c.closePath(); c.fill();
    c.fillStyle = '#4a2e18'; for (const lx of [-8, -4, 5, 9]) c.fillRect(x + lx, y - 9, 2, 9);
    c.strokeStyle = '#2e1c0e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 11, y - 14); c.quadraticCurveTo(x - 16, y - 10, x - 14, y - 4); c.stroke();
    if (col) { c.fillStyle = col; c.fillRect(x - 6, y - 17, 10, 6); c.fillStyle = '#d8b04a'; c.fillRect(x - 6, y - 12, 10, 1.4); }
  }
  function cavalry(c, col) {
    ground(c, 18);
    for (const [ox, oy] of [[-6, -4], [5, 2]]) {
      c.save(); c.translate(ox, oy);
      horse(c, 0, 0, col);
      // rider
      const tg = c.createLinearGradient(-4, 0, 4, 0); tg.addColorStop(0, shade(col, 0.25)); tg.addColorStop(1, shade(col, -0.35));
      c.fillStyle = tg; c.fillRect(-3, -28, 7, 11);
      c.fillStyle = '#d9a77c'; c.beginPath(); c.arc(0.5, -31, 3.4, 0, TAU); c.fill();
      c.fillStyle = '#b8bec6'; c.beginPath(); c.arc(0.5, -32.3, 3.8, Math.PI, 0); c.fill();
      c.fillStyle = col; c.fillRect(-0.5, -38, 2, 4);
      c.strokeStyle = '#6b5236'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-6, -14); c.lineTo(14, -40); c.stroke();
      c.restore();
    }
  }
  function catapult(c, col) {
    ground(c, 18);
    c.fillStyle = '#6b4a2a'; c.strokeStyle = '#3f2a16'; c.lineWidth = 1;
    c.fillRect(-15, -9, 30, 5); c.strokeRect(-15, -9, 30, 5);
    c.fillStyle = '#7d5833'; c.beginPath(); c.moveTo(-4, -9); c.lineTo(0, -24); c.lineTo(4, -9); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#5a3c20'; c.lineWidth = 3; c.beginPath(); c.moveTo(-12, -11); c.lineTo(10, -30); c.stroke();
    c.fillStyle = '#8a8580'; c.beginPath(); c.arc(11, -31, 3.5, 0, TAU); c.fill();
    for (const wx of [-10, 10]) { c.fillStyle = '#4a3220'; c.beginPath(); c.arc(wx, -3, 5, 0, TAU); c.fill(); c.fillStyle = '#8a6a44'; c.beginPath(); c.arc(wx, -3, 2, 0, TAU); c.fill(); }
    c.fillStyle = col; c.fillRect(-15, -12, 6, 3);
  }
  function leader(c, col, caesar) {
    ground(c, 18);
    horse(c, 0, 4, caesar ? '#6b2a8a' : col);
    // the cape flowing back, the rider, the plume
    c.fillStyle = caesar ? '#6b2a8a' : shade(col, -0.15);
    c.beginPath(); c.moveTo(-1, -26); c.quadraticCurveTo(-12, -18, -14, -8); c.lineTo(-4, -12); c.closePath(); c.fill();
    c.fillStyle = '#c9a24a'; c.fillRect(-3, -27, 7, 12);
    c.fillStyle = '#d9a77c'; c.beginPath(); c.arc(0.5, -30.5, 3.8, 0, TAU); c.fill();
    if (caesar) {
      c.strokeStyle = '#3f8a2c'; c.lineWidth = 2; c.beginPath(); c.arc(0.5, -31, 4.6, Math.PI * 0.9, Math.PI * 2.1); c.stroke(); // laurel
      c.fillStyle = '#f2d16b'; for (let i = 0; i < 5; i++) { const a = Math.PI * (0.95 + i * 0.27); c.beginPath(); c.ellipse(0.5 + Math.cos(a) * 4.8, -31 + Math.sin(a) * 4.8, 1.4, 0.8, a, 0, TAU); c.fill(); }
    } else {
      c.fillStyle = '#b8bec6'; c.beginPath(); c.arc(0.5, -32, 4.2, Math.PI, 0); c.fill();
      c.fillStyle = '#c8282e'; c.beginPath(); c.ellipse(0.5, -37.5, 5.5, 2.4, 0, Math.PI, 0); c.fill();
    }
  }
  // the legion's standard: an eagle on a pole with a banner in the player's colour
  function standard(c, col, caesar) {
    c.strokeStyle = '#4a3420'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -54); c.stroke();
    const bg = c.createLinearGradient(0, -48, 0, -30); bg.addColorStop(0, shade(col, 0.15)); bg.addColorStop(1, shade(col, -0.3));
    c.fillStyle = bg; c.beginPath(); c.moveTo(-9, -48); c.lineTo(9, -48); c.lineTo(9, -31); c.lineTo(0, -27); c.lineTo(-9, -31); c.closePath(); c.fill();
    c.strokeStyle = '#e2bd56'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#f2d16b'; c.font = '700 8px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(caesar ? 'SPQR' : '★', 0, -38);
    c.fillStyle = '#e2bd56'; c.beginPath(); c.moveTo(0, -60); c.lineTo(-7, -55); c.lineTo(-3, -55); c.lineTo(0, -52); c.lineTo(3, -55); c.lineTo(7, -55); c.closePath(); c.fill();
    c.beginPath(); c.arc(0, -61, 2, 0, TAU); c.fill();
  }
  function galley(c, col, t) {
    const bob = Math.sin(t || 0) * 1.2;
    c.save(); c.translate(0, bob);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(0, 3, 30, 5, 0, 0, TAU); c.fill();
    const hg = c.createLinearGradient(0, -10, 0, 4); hg.addColorStop(0, '#8a5a30'); hg.addColorStop(1, '#4a2e16');
    c.fillStyle = hg; c.beginPath(); c.moveTo(-28, -8); c.lineTo(26, -8); c.quadraticCurveTo(34, -12, 36, -16); c.quadraticCurveTo(32, 0, 22, 2); c.lineTo(-22, 2); c.quadraticCurveTo(-30, -2, -28, -8); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(-24, -9, 46, 3);
    c.strokeStyle = '#3a2410'; c.lineWidth = 1.2; for (let i = -20; i <= 18; i += 5) { c.beginPath(); c.moveTo(i, -2); c.lineTo(i - 4 + Math.sin((t || 0) * 3 + i) * 2, 6); c.stroke(); }
    c.strokeStyle = '#4a3420'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -8); c.lineTo(0, -40); c.stroke();
    const sg = c.createLinearGradient(-14, 0, 14, 0); sg.addColorStop(0, '#f4ead2'); sg.addColorStop(1, '#cfc2a2');
    c.fillStyle = sg; c.beginPath(); c.moveTo(-14, -38); c.quadraticCurveTo(0, -33, 14, -38); c.lineTo(13, -16); c.quadraticCurveTo(0, -13, -13, -16); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(-13, -30, 26, 5);
    c.restore();
  }
  function city(c, col, fort) {
    ground(c, 30);
    if (fort) { // walls with towers in a ring behind and in front of the houses
      const ring = (front) => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3, x = Math.cos(a) * 26, y = Math.sin(a) * 11; if ((y > 0) !== front) continue; c.fillStyle = '#bdb39d'; c.fillRect(x - 5, y - 11, 10, 11); c.fillStyle = '#8f8572'; c.fillRect(x - 5, y - 3, 10, 3); for (let k = -5; k < 5; k += 3.4) c.fillRect(x + k, y - 13, 2, 2); } };
      ring(false);
      houses(c, col);
      ring(true);
      for (const [x, y] of [[-26, 2], [26, 2], [0, 12]]) { c.fillStyle = '#c9bfa8'; c.fillRect(x - 5, y - 19, 10, 19); c.fillStyle = shade(col, -0.1); c.beginPath(); c.moveTo(x - 6, y - 19); c.lineTo(x, y - 27); c.lineTo(x + 6, y - 19); c.closePath(); c.fill(); }
    } else houses(c, col);
  }
  function houses(c, col) {
    const house = (x, y, w, h) => { c.fillStyle = '#e8dcc0'; c.fillRect(x - w / 2, y - h, w, h); c.fillStyle = '#c9b996'; c.fillRect(x + w / 2 - 3, y - h, 3, h); c.fillStyle = '#b5552c'; c.beginPath(); c.moveTo(x - w / 2 - 2, y - h); c.lineTo(x, y - h - 6); c.lineTo(x + w / 2 + 2, y - h); c.closePath(); c.fill(); c.fillStyle = '#5a3a24'; c.fillRect(x - 1.5, y - 5, 3, 5); };
    house(-14, 2, 12, 9); house(13, 3, 12, 8); house(-4, 8, 10, 7);
    // the temple
    c.fillStyle = '#efe7d4'; c.fillRect(-9, -4, 20, 3); c.fillRect(-8, -18, 18, 2);
    c.fillStyle = '#f7f1e2'; for (let i = 0; i < 5; i++) c.fillRect(-7 + i * 4, -16, 2, 12);
    c.fillStyle = '#d9cfb6'; c.beginPath(); c.moveTo(-9.5, -18); c.lineTo(1, -25); c.lineTo(11.5, -18); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(-1, -32, 1.6, 8); c.fillRect(0.6, -32, 6, 4);
  }
  function mountain(c, h, snow) {
    const s = 14 + h * 18;
    c.fillStyle = 'rgba(30,20,10,.25)'; c.beginPath(); c.ellipse(4, 1, s * 1.05, s * 0.28, 0, 0, TAU); c.fill();
    c.fillStyle = '#8c7e6c'; c.beginPath(); c.moveTo(-s, 0); c.lineTo(-s * 0.1, -s * 1.15); c.lineTo(s, 0); c.closePath(); c.fill();
    c.fillStyle = '#6a5e50'; c.beginPath(); c.moveTo(-s * 0.1, -s * 1.15); c.lineTo(s, 0); c.lineTo(s * 0.15, 0); c.closePath(); c.fill();
    if (snow) { c.fillStyle = '#f3f5f8'; c.beginPath(); c.moveTo(-s * 0.38, -s * 0.72); c.lineTo(-s * 0.1, -s * 1.15); c.lineTo(s * 0.32, -s * 0.72); c.lineTo(s * 0.1, -s * 0.8); c.lineTo(-s * 0.12, -s * 0.68); c.closePath(); c.fill(); }
  }
  function tree(c, s, olive) {
    c.fillStyle = 'rgba(20,30,10,.25)'; c.beginPath(); c.ellipse(3, 0.5, 6 * s, 2 * s, 0, 0, TAU); c.fill();
    c.fillStyle = '#4a3420'; c.fillRect(-0.8 * s, -5 * s, 1.6 * s, 5 * s);
    if (olive) { c.fillStyle = '#7b8a52'; c.beginPath(); c.arc(0, -7 * s, 4.5 * s, 0, TAU); c.fill(); c.fillStyle = '#95a468'; c.beginPath(); c.arc(-1.2 * s, -8 * s, 2.4 * s, 0, TAU); c.fill(); return; }
    c.fillStyle = '#2f4f24'; c.beginPath(); c.moveTo(-5 * s, -3 * s); c.lineTo(0, -15 * s); c.lineTo(5 * s, -3 * s); c.closePath(); c.fill();
    c.fillStyle = '#3f6a2e'; c.beginPath(); c.moveTo(-4 * s, -7 * s); c.lineTo(0, -16 * s); c.lineTo(1.4 * s, -8 * s); c.closePath(); c.fill();
  }

  // sprites are cached per kind and colour, drawn at 2x for sharp edges
  const cache = new Map();
  function sprite(kind, col, extra) {
    const key = kind + col + (extra || '');
    let s = cache.get(key); if (s) return s;
    const W = 96, H = 96, R = 2, cv = mk(W * R, H * R), c = cv.getContext('2d');
    c.scale(R, R); c.translate(W / 2, H * 0.78);
    if (kind === 'i') infantry(c, col); else if (kind === 'c') cavalry(c, col); else if (kind === 'k') catapult(c, col);
    else if (kind === 'general') leader(c, col, false); else if (kind === 'caesar') leader(c, col, true);
    else if (kind === 'standard') standard(c, col, extra === 'c');
    else if (kind === 'city') city(c, col, false); else if (kind === 'fort') city(c, col, true);
    // shop and key icons (they had none: Nov 29)
    else if (kind === 'galleyIcon') { c.save(); c.translate(0, -6); c.scale(0.95, 0.95); galley(c, col, 0); c.restore(); }
    else if (kind === 'roadIcon') {
      c.fillStyle = '#c9b48a'; c.beginPath(); c.moveTo(-10, 4); c.lineTo(10, 4); c.lineTo(4, -34); c.lineTo(-4, -34); c.closePath(); c.fill();
      c.strokeStyle = '#7d6a48'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#8f7d5a'; for (let y = -30; y < 2; y += 7) { const w = 3 + (y + 34) * 0.12; c.fillRect(-w / 2 + 0, y, w, 2.2); }
      c.fillStyle = '#e9e1cf'; c.fillRect(11, -14, 3, 18); c.fillStyle = col; c.fillRect(8, -20, 9, 6);
    }
    s = { cv, w: W, h: H, ax: W / 2, ay: H * 0.78 }; cache.set(key, s); return s;
  }

  // ---------- resources (an option): a log for wood, a cut stone block for stone, drawn in code ----------
  function resIcon(c, kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s / 20, s / 20); c.lineJoin = 'round';
    if (kind === 'wood') {
      c.rotate(-0.18);
      const g = c.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, '#a8703c'); g.addColorStop(1, '#5e3a1a');
      c.fillStyle = g; c.strokeStyle = '#2a170a'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-8, -5.5); c.lineTo(6, -5.5); c.lineTo(6, 5.5); c.lineTo(-8, 5.5); c.ellipse(-8, 0, 2.6, 5.5, 0, Math.PI / 2, -Math.PI / 2); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(40,20,8,.55)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-5, -2); c.lineTo(3, -2.4); c.moveTo(-4, 2.2); c.lineTo(4, 1.8); c.stroke();
      c.fillStyle = '#e8c48c'; c.strokeStyle = '#2a170a'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(6, 0, 3, 5.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#b07a40'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(6, 0, 1.6, 3, 0, 0, Math.PI * 2); c.stroke();
    } else {
      c.strokeStyle = '#1f1d1a'; c.lineWidth = 1.4;
      c.fillStyle = '#d9d5cb'; c.beginPath(); c.moveTo(-8, -3); c.lineTo(-1, -7); c.lineTo(8, -4); c.lineTo(1, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#a39d90'; c.beginPath(); c.moveTo(-8, -3); c.lineTo(1, 0); c.lineTo(1, 7.5); c.lineTo(-8, 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#7d776b'; c.beginPath(); c.moveTo(1, 0); c.lineTo(8, -4); c.lineTo(8, 3.5); c.lineTo(1, 7.5); c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }
  // the badge over resource land: its icon, a pick when there is a mine, the pile, and the workers there
  function resBadge(c, x, y, b, k, font) {
    const fs = 11 * k, h = 18 * k, parts = [];
    let w = 20 * k; if (b.mine) w += 14 * k; if (b.pile) w += c.measureText ? (String(b.pile).length * fs * 0.62 + 4 * k) : 14 * k; if (b.workers) w += (String(b.workers).length * fs * 0.62 + 16 * k);
    const x0 = x - w / 2, y0 = y - h / 2;
    c.save(); c.beginPath(); const r = 5 * k; c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, r); c.arcTo(x0 + w, y0 + h, x0, y0 + h, r); c.arcTo(x0, y0 + h, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.closePath();
    c.fillStyle = 'rgba(28,18,10,.82)'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = b.color || (b.kind === 'wood' ? '#c08a4a' : '#bdb6a6'); c.stroke();
    let cx = x0 + 10 * k; resIcon(c, b.kind, cx, y, 14 * k); cx += 10 * k;
    c.font = `800 ${fs}px ${font || 'Georgia, serif'}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    if (b.mine) { c.font = `${fs}px sans-serif`; c.fillText('⛏', cx, y + 0.5); cx += 14 * k; c.font = `800 ${fs}px ${font || 'Georgia, serif'}`; }
    if (b.pile) { c.fillStyle = '#ffe7a8'; c.fillText(String(b.pile), cx, y + 0.5); cx += String(b.pile).length * fs * 0.62 + 4 * k; }
    if (b.workers) { c.fillStyle = '#f6e3a8'; c.font = `${fs * 0.95}px sans-serif`; c.fillText('👷', cx, y + 0.5); cx += 13 * k; c.font = `800 ${fs}px ${font || 'Georgia, serif'}`; c.fillText(String(b.workers), cx, y + 0.5); }
    c.restore(); void parts;
    return [x0, y0, x0 + w, y0 + h];
  }
  // what the badges show, from a state with resources on: [{ p, kind, mine, pile, workers, haulers: [{ pid, n }] }]
  function resMarks(st) {
    const R = st && st.res; if (!R) return { land: [], other: [] };
    const out = [], hands = {}, carry = {};
    for (const h of R.hands) if (h.alive) { (hands[h.loc] = hands[h.loc] || []).push(h); }
    for (const k of Object.keys(R.land)) { const p = +k, pl = R.pile[p], hs = hands[p] || []; out.push({ p, kind: R.land[p], mine: !!R.mines[p], pile: pl ? pl.wood + pl.stone : 0, workers: hs.length, color: st.own[p] >= 0 ? null : null }); }
    for (const k of Object.keys(hands)) { const p = +k; if (R.land[p]) continue; const hs = hands[p], cargo = hs.reduce((a, h) => a + h.cargo.wood + h.cargo.stone, 0); carry[p] = { p, n: hs.length, cargo }; }
    for (const k of Object.keys(R.pile)) { const p = +k; if (R.land[p] || carry[p]) continue; const q = R.pile[p]; carry[p] = { p, n: 0, cargo: 0, pile: q.wood + q.stone }; }
    return { land: out, other: Object.values(carry) };
  }
  // the words floating over the map for each resource effect: [{ p, text }] (both renderers)
  const RES_FX = { mines: 1, haul: 1, hauls: 1, job: 1, resCapture: 1, captives: 1, craft: 1, cbids: 1, lootIn: 1, survey: 1, cityShare: 1 };
  const amt = u => [u && u.wood && u.wood + ' wood', u && u.stone && u.stone + ' stone'].filter(Boolean).join(', ');
  function resFx(f) {
    const out = [];
    if (f.kind === 'mines') { for (const x of f.list) out.push({ p: x.at, text: `+${x.n} ${x.res}${x.stock ? ' (to the store)' : ''}` }); for (const h of f.hauls || []) if (h.un) out.push({ p: h.at, text: `📦 +${amt(h.un)}` }); }
    if (f.kind === 'haul') out.push({ p: f.to, text: f.un ? `📦 +${amt(f.un)}` : f.ld ? `🧺 ${amt(f.ld)}` : f.kind === 'haul' && f.cargo && (f.cargo.wood + f.cargo.stone) ? `🧺 ${amt(f.cargo)}` : '👷' });
    if (f.kind === 'job') out.push({ p: f.at, text: f.job === 'mine' ? '⛏ to the mine' : '🧺 to hauling' });
    if (f.kind === 'hauls') for (const h of f.list) { if (h.hit) out.push({ p: h.hit.at, text: '🏹 Hauler cut down!' }); else if (h.miss) out.push({ p: h.miss.at, text: '🏹 The hauler gets through' }); else if (h.un) out.push({ p: h.at, text: `📦 +${amt(h.un)}` }); else if (h.to != null) out.push({ p: h.to, text: '👷' }); }
    if (f.kind === 'resCapture') out.push({ p: f.at, text: [f.caught && `⛓ ${f.caught} workers caught`, f.fled && `🏃 ${f.fled} fled`, (f.pile && (f.pile.wood || f.pile.stone)) && `🧺 ${amt(f.pile)} to carry off`].filter(Boolean).join(' · ') || '⛓' });
    if (f.kind === 'captives') out.push({ p: f.at, text: `${f.recruited ? `🤝 ${f.recruited} recruited` : ''}${f.recruited && f.killed ? ' · ' : ''}${f.killed ? `✕ ${f.killed} killed` : ''}` });
    if (f.kind === 'craft') out.push({ p: f.at, text: `🛠️ ${f.name} joins` });
    if (f.kind === 'lootIn') out.push({ p: f.at, text: `📦 loot +${amt(f.un)}` });
    if (f.kind === 'survey') out.push({ p: f.at, text: f.found ? `🧭 ${f.res === 'wood' ? 'Wood' : 'Stone'} found!` : `🧭 Nothing found (rolled ${f.roll}, needed ${f.need} or less)` });
    if (f.kind === 'cityShare') out.push({ p: f.at, text: `📦 ${amt(f)} taken from the store` });
    return out.filter(x => x.p != null && x.text);
  }
  root.LRArt = { buildTerrain, sprite, galley, mountain, tree, shade, fbm, hash, vnoise, mk, resIcon, resBadge, resMarks, resFx, RES_FX };
})(typeof window !== 'undefined' ? window : globalThis);
