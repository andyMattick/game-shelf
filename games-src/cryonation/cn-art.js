/* CryoNation's stack, painted in code (the game's own drawing code, not the kit's picture hook).
 * Art direction (brief 12, showpiece screen):
 *   Looks like: a cutaway plate from an engineering manual of a vast cryo-ark, the strata of Metropolis seen in
 *     section: an amber, radiation-hazed surface with terraformers on the horizon; a lit, orderly Midsole of arcades and
 *     foundries; the damp, rusted Warrens of pipes and frosted pod ranks; and an Abyss that is nearly black, seen only
 *     as heat. ANGEL is one filament of light running down through all four, crisp at the top, broken at the bottom.
 *   Signature details: frost on pod ranks; condensation dripping in the Warrens; heat blobs in the Abyss; the scan
 *     sweep that loses its line as it goes deeper; stair shafts with people on them; terraformers that come closer.
 *   Cheap would be: four flat gradient boxes, neon outlines on black, generic icons, all-caps labels.
 * Static art is painted once per size and world state into an offscreen canvas; motion is drawn on top each frame. */
(function (G) {
  'use strict';
  const Art = G.CNArt = {};
  const BANDS = ['crown', 'midsole', 'warrens', 'abyss'];
  const WEIGHT = { crown: 1, midsole: 1, warrens: 1.15, abyss: 0.95 };

  // where everything sits. skyFrac: share of the height given to the surface sky.
  Art.layout = function (W, H, skyFrac) {
    const sky = Math.round(H * (skyFrac == null ? 0.13 : skyFrac));
    const rest = H - sky, tot = BANDS.reduce((a, b) => a + WEIGHT[b], 0);
    let y = sky; const bands = {};
    for (const id of BANDS) { const h = Math.round(rest * WEIGHT[id] / tot); bands[id] = { id, y, h }; y += h; }
    bands.abyss.h = H - bands.abyss.y;
    return { W, H, sky, bands };
  };

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- static paint ----------
  function paintSky(g, L, w) {
    const h = L.sky; if (h <= 0) return;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2d2a33'); gr.addColorStop(0.55, '#7a5d48'); gr.addColorStop(0.9, '#d9b07a'); gr.addColorStop(1, '#e8c890');
    g.fillStyle = gr; g.fillRect(0, 0, L.W, h);
    // a pale sun behind radiation haze
    const sx = L.W * 0.78, sy = h * 0.42, sr = Math.max(10, h * 0.18);
    const halo = g.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 4);
    halo.addColorStop(0, 'rgba(255,240,205,.75)'); halo.addColorStop(0.25, 'rgba(255,225,170,.25)'); halo.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = halo; g.fillRect(0, 0, L.W, h);
    g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(sx, sy, sr * 0.55, 0, 7); g.fill();
    // haze bands
    const r = rng(7);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(250,225,185,${0.05 + r() * 0.06})`; g.fillRect(0, h * (0.3 + r() * 0.6), L.W, 1 + r() * 3); }
    // the far ridge
    g.fillStyle = '#5b4636'; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= L.W; x += 12) g.lineTo(x, h - 6 - Math.sin(x * 0.013) * 4 - Math.sin(x * 0.051) * 2 - r() * 2);
    g.lineTo(L.W, h); g.closePath(); g.fill();
    // glassed ground after the Overbuild
    if (w.glassed) {
      const gx = L.W * w.glassX, gw = L.W * 0.3;
      const gg = g.createLinearGradient(gx, h - 14, gx, h);
      gg.addColorStop(0, 'rgba(190,240,245,.0)'); gg.addColorStop(1, 'rgba(200,245,250,.85)');
      g.fillStyle = gg; g.fillRect(gx, h - 14, gw, 14);
    }
  }

  function texture(g, x, y, w, h, seed, col, n, size) {
    const r = rng(seed); g.fillStyle = col;
    for (let i = 0; i < n; i++) { const s = 0.6 + r() * size; g.globalAlpha = 0.25 + r() * 0.5; g.fillRect(x + r() * w, y + r() * h, s, s); }
    g.globalAlpha = 1;
  }
  function podRow(g, x0, x1, y, ph, gap, cap, frost, seed, lit) {
    const r = rng(seed), pw = ph * 0.42;
    for (let x = x0; x < x1 - pw; x += pw + gap) {
      const gr = g.createLinearGradient(x, 0, x + pw, 0);
      gr.addColorStop(0, '#1c2a30'); gr.addColorStop(0.5, '#3c5560'); gr.addColorStop(1, '#16222a');
      g.fillStyle = gr; roundRect(g, x, y - ph, pw, ph, pw * 0.45); g.fill();
      g.fillStyle = r() < lit ? 'rgba(160,220,235,.55)' : 'rgba(70,110,125,.35)';
      roundRect(g, x + pw * 0.22, y - ph * 0.85, pw * 0.56, ph * 0.6, pw * 0.25); g.fill();
      g.fillStyle = cap; g.fillRect(x - 1, y - ph - 2, pw + 2, 3); g.fillRect(x - 1, y - 2, pw + 2, 3);
      if (frost) { g.fillStyle = 'rgba(225,240,248,.55)'; for (let k = 0; k < 4; k++) g.fillRect(x + r() * pw, y - ph * r(), 1.2, 1.2); }
    }
  }
  function roundRect(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function paintCrown(g, B, L, w) {
    const { y, h } = B, W = L.W;
    let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#6e5636'); gr.addColorStop(1, '#3a2b1c');
    g.fillStyle = gr; g.fillRect(0, y, W, h);
    texture(g, 0, y, W, h, 11, '#d9b77a', W * h / 260, 1.6);
    // terraces: stepped gilt ledges climbing to the right
    const steps = 5, tx = W * 0.38;
    for (let i = 0; i < steps; i++) {
      const sx = tx + i * W * 0.07, sy = y + h * (0.78 - i * 0.12);
      const lost = w.terrLost && i >= 2;
      g.fillStyle = lost ? '#8fb6bb' : (i % 2 ? '#7d6240' : '#866a45'); g.fillRect(sx, sy, W - sx, y + h - sy);
      g.fillStyle = lost ? 'rgba(220,250,255,.8)' : '#e3c06a'; g.fillRect(sx, sy, W - sx, 2);
      // small columned houses with warm windows
      const r = rng(30 + i);
      for (let k = 0; k < 3; k++) {
        const hx = sx + 8 + k * W * 0.045 + r() * 6, hw = W * 0.03, hh = h * 0.08;
        if (hx + hw > W - 4) break;
        g.fillStyle = lost ? '#a9d3d8' : '#b99868'; g.fillRect(hx, sy - hh, hw, hh);
        g.fillStyle = lost ? '#c8ecef' : '#5b4329'; g.beginPath(); g.moveTo(hx - 2, sy - hh); g.lineTo(hx + hw / 2, sy - hh - hh * 0.6); g.lineTo(hx + hw + 2, sy - hh); g.fill();
        g.fillStyle = lost ? 'rgba(255,255,255,.4)' : 'rgba(255,210,120,.9)'; g.fillRect(hx + hw * 0.35, sy - hh * 0.7, hw * 0.3, hh * 0.45);
      }
    }
    // the Sun Chancel (a gilt dome) and the Thaw Archive (columns), left of the terraces
    const cx = W * 0.3, cy = y + h * 0.72, cr = Math.min(h * 0.22, 34);
    if (!w.terrLost || true) {
      g.fillStyle = '#8a6c44'; g.fillRect(cx - cr * 1.2, cy, cr * 2.4, y + h - cy);
      const dg = g.createRadialGradient(cx - cr * 0.3, cy - cr * 0.5, 2, cx, cy, cr); dg.addColorStop(0, '#f6dc96'); dg.addColorStop(1, '#a8823e');
      g.fillStyle = dg; g.beginPath(); g.arc(cx, cy, cr, Math.PI, 0); g.fill();
      g.fillStyle = '#e3c06a'; g.fillRect(cx - 1, cy - cr - 10, 2, 10); g.fillRect(cx - cr * 1.25, cy - 1, cr * 2.5, 2);
      for (let k = -2; k <= 2; k++) { g.fillStyle = 'rgba(255,215,130,.8)'; g.fillRect(cx + k * cr * 0.42 - 2, cy + 6, 4, h * 0.12); }
    }
    const ax = W * 0.2, ay2 = y + h * 0.55;
    g.fillStyle = '#6f5636'; g.fillRect(ax - W * 0.04, ay2, W * 0.08, y + h - ay2);
    g.fillStyle = '#a7895a'; g.fillRect(ax - W * 0.045, ay2 - 4, W * 0.09, 4);
    for (let k = 0; k < 5; k++) { g.fillStyle = '#c2a46e'; g.fillRect(ax - W * 0.036 + k * W * 0.017, ay2 + 3, Math.max(2, W * 0.006), (y + h - ay2) * 0.7); }
    // heliostat mirrors along the surface line
    const hx0 = W * 0.42, hx1 = W * 0.72;
    for (let x = hx0; x < hx1; x += 9) {
      const alive = w.nodes.heliostat !== false;
      g.strokeStyle = alive ? '#4a3a28' : '#8bb'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 6); g.stroke();
      g.fillStyle = alive ? '#f3e2b5' : 'rgba(200,245,250,.6)'; g.save(); g.translate(x, y - 7); g.rotate(-0.5); g.fillRect(-3, -1, 6, 2.4); g.restore();
    }
    // the relay spire
    const spx = W * 0.86;
    if (w.nodes.spire !== false) {
      g.fillStyle = '#c9a964'; g.beginPath(); g.moveTo(spx - 5, y + h * 0.3); g.lineTo(spx, y - L.sky * 0.75); g.lineTo(spx + 5, y + h * 0.3); g.fill();
      g.fillStyle = '#5b4329'; for (let k = 1; k < 5; k++) g.fillRect(spx - 6 + k, y - L.sky * 0.75 * (k / 5) + 2, 12 - 2 * k, 1.5);
    } else { g.fillStyle = 'rgba(200,245,250,.7)'; g.fillRect(spx - 6, y - 10, 12, 10); }
    // gilt pods along the floor
    podRow(g, W * 0.5, W * 0.98, y + h - 3, Math.min(18, h * 0.22), 4, '#d8b45a', false, 3, 0.8);
    // floor line
    g.fillStyle = '#1b140d'; g.fillRect(0, y + h - 3, W, 3);
  }

  function paintMidsole(g, B, L, w) {
    const { y, h } = B, W = L.W;
    let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#22403f'); gr.addColorStop(1, '#152827');
    g.fillStyle = gr; g.fillRect(0, y, W, h);
    texture(g, 0, y, W, h, 21, '#8fd0c5', W * h / 420, 1.2);
    // ceiling lights
    for (let x = 14; x < W; x += 46) { const lg = g.createRadialGradient(x, y + 4, 1, x, y + 4, 26); lg.addColorStop(0, 'rgba(210,250,240,.35)'); lg.addColorStop(1, 'rgba(210,250,240,0)'); g.fillStyle = lg; g.fillRect(x - 26, y, 52, 30); g.fillStyle = '#d8fff6'; g.fillRect(x - 4, y + 2, 8, 2); }
    // the Kilns: squat domes with fire mouths, and a conveyor running to the Exchange
    for (const kx of [0.18, 0.26, 0.34]) {
      const x = W * kx, ky = y + h * 0.86, kr = Math.min(h * 0.2, 22);
      g.fillStyle = '#2b3a37'; g.beginPath(); g.arc(x, ky, kr, Math.PI, 0); g.fill();
      const fg = g.createRadialGradient(x, ky - 3, 1, x, ky - 3, kr * 0.9); fg.addColorStop(0, 'rgba(255,170,80,.9)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = fg; g.fillRect(x - kr, ky - kr, kr * 2, kr); g.fillStyle = '#ffb066'; g.fillRect(x - 4, ky - 7, 8, 7);
    }
    g.fillStyle = '#0f1b1b'; g.fillRect(W * 0.14, y + h * 0.6, W * 0.34, 4);
    for (let x = W * 0.14; x < W * 0.48; x += 12) { g.fillStyle = '#5c7a74'; g.fillRect(x, y + h * 0.6 - 5, 7, 5); }
    // the Ledger Arcade: arches with lit windows
    const ax0 = W * 0.48, ay = y + h * 0.88, ah = h * 0.42;
    for (let x = ax0, i = 0; x < W * 0.8; x += 22, i++) {
      g.fillStyle = '#0f1e1e'; g.beginPath(); g.moveTo(x, ay); g.lineTo(x, ay - ah * 0.6); g.arc(x + 9, ay - ah * 0.6, 9, Math.PI, 0); g.lineTo(x + 18, ay); g.fill();
      g.fillStyle = i % 3 ? 'rgba(240,200,120,.75)' : 'rgba(150,230,215,.7)'; g.fillRect(x + 5, ay - ah * 0.55, 8, ah * 0.3);
    }
    g.fillStyle = '#9ccfc4'; g.fillRect(ax0 - 4, ay - ah - 3, W * 0.33, 2);
    // the Skyward Foundry: stacks touching the Crown's floor
    const fx = W * 0.84;
    if (w.nodes.skyfoundry !== false) {
      g.fillStyle = '#273634'; g.fillRect(fx, y + h * 0.3, W * 0.13, h * 0.58);
      for (let k = 0; k < 3; k++) { g.fillStyle = '#1b2625'; g.fillRect(fx + 4 + k * 14, y, 7, h * 0.32); }
      const gl = g.createRadialGradient(fx + W * 0.065, y + h * 0.62, 2, fx + W * 0.065, y + h * 0.62, h * 0.3); gl.addColorStop(0, 'rgba(255,150,60,.8)'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gl; g.fillRect(fx - 10, y + h * 0.3, W * 0.2, h * 0.6);
    } else { g.fillStyle = 'rgba(190,240,245,.55)'; g.fillRect(fx, y + h * 0.3, W * 0.13, h * 0.58); g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 8; k++) g.fillRect(fx + k * 5, y + h * 0.3 + (k * 7) % (h * 0.5), 3, 1); }
    // the Thermal Ring
    const rx = W * 0.64, ry = y + h * 0.36, rr = Math.min(h * 0.26, 28);
    g.strokeStyle = '#0d1919'; g.lineWidth = 7; g.beginPath(); g.arc(rx, ry, rr, 0, 7); g.stroke();
    for (let k = 0; k < 12; k++) { g.strokeStyle = k % 2 ? 'rgba(255,170,80,.85)' : 'rgba(255,120,60,.6)'; g.lineWidth = 4; g.beginPath(); g.arc(rx, ry, rr, k * 0.52, k * 0.52 + 0.3); g.stroke(); }
    podRow(g, W * 0.5, W * 0.98, y + h - 3, Math.min(16, h * 0.2), 4, '#5fa39a', false, 5, 0.6);
    g.fillStyle = '#0a1414'; g.fillRect(0, y + h - 3, W, 3);
  }

  function paintWarrens(g, B, L, w) {
    const { y, h } = B, W = L.W;
    let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#2c2b22'); gr.addColorStop(1, '#171812');
    g.fillStyle = gr; g.fillRect(0, y, W, h);
    texture(g, 0, y, W, h, 31, '#7f6a4c', W * h / 200, 2.2);
    // rust stains running down
    const r = rng(33);
    for (let i = 0; i < W / 30; i++) { const x = r() * W, sh = h * (0.2 + r() * 0.5); const sg = g.createLinearGradient(0, y, 0, y + sh); sg.addColorStop(0, 'rgba(140,70,40,.45)'); sg.addColorStop(1, 'rgba(140,70,40,0)'); g.fillStyle = sg; g.fillRect(x, y, 2 + r() * 4, sh); }
    // the pipe net
    const pipe = (x0, y0, x1, y1, t) => { g.strokeStyle = '#4b4436'; g.lineWidth = t; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(200,180,140,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0 - t / 2 + 1); g.lineTo(x1, y1 - t / 2 + 1); g.stroke(); };
    pipe(0, y + h * 0.2, W, y + h * 0.2, 7); pipe(0, y + h * 0.32, W * 0.9, y + h * 0.32, 4);
    for (let x = W * 0.15; x < W; x += W * 0.11) { pipe(x, y, x, y + h * 0.7, 5); g.fillStyle = '#5c5242'; g.fillRect(x - 5, y + h * 0.2 - 5, 10, 10); }
    // quota boards: rows of lamps, most of them lit
    for (const qx of [0.2, 0.32]) { const x = W * qx, qy = y + h * 0.42; g.fillStyle = '#14150f'; g.fillRect(x, qy, W * 0.07, h * 0.24); for (let i = 0; i < 12; i++) { g.fillStyle = (i * 7 + qx * 100) % 5 < 4 ? 'rgba(255,190,90,.85)' : 'rgba(90,70,40,.6)'; g.fillRect(x + 4 + (i % 6) * (W * 0.07 - 8) / 6, qy + 5 + Math.floor(i / 6) * h * 0.1, 4, 4); } }
    podRow(g, W * 0.12, W * 0.44, y + h - 4, Math.min(17, h * 0.17), 3, '#7a6a50', true, 47, 0.35);
    // geothermal taps: glowing vents in the floor
    for (const tx of [0.55, 0.73, 0.9]) {
      const x = W * tx, vy = y + h * 0.78;
      const gl = g.createRadialGradient(x, vy, 2, x, vy, h * 0.28); gl.addColorStop(0, 'rgba(255,140,50,.85)'); gl.addColorStop(0.4, 'rgba(220,90,30,.35)'); gl.addColorStop(1, 'rgba(200,70,20,0)');
      g.fillStyle = gl; g.fillRect(x - h * 0.3, vy - h * 0.3, h * 0.6, h * 0.5);
      g.fillStyle = '#3a2c20'; g.fillRect(x - 9, vy, 18, 6); g.fillStyle = '#ffb36a'; g.fillRect(x - 6, vy + 1, 12, 2);
    }
    // the Pump Halls wheel
    const px = W * 0.64, py = y + h * 0.52, pr = Math.min(h * 0.17, 22);
    g.strokeStyle = '#5c5242'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, pr, 0, 7); g.stroke();
    for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(k * 0.785) * pr, py + Math.sin(k * 0.785) * pr); g.stroke(); }
    // frosted pod ranks, two deep
    const ph = Math.min(17, h * 0.17);
    podRow(g, W * 0.46, W * 0.99, y + h - 4 - ph - 3, ph, 3, '#7a6a50', true, 37, 0.45);
    podRow(g, W * 0.48, W * 0.99, y + h - 4, ph, 3, '#7a6a50', true, 39, 0.45);
    g.fillStyle = '#0c0d09'; g.fillRect(0, y + h - 3, W, 3);
  }

  function paintAbyss(g, B, L, w) {
    const { y, h } = B, W = L.W;
    let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#0b1019'); gr.addColorStop(1, '#03050a');
    g.fillStyle = gr; g.fillRect(0, y, W, h);
    texture(g, 0, y, W, h, 41, '#3a4c66', W * h / 500, 1.1);
    // brine wells: faint pools
    for (const bx of [0.58, 0.8]) { const x = W * bx, by = y + h * 0.75; const pg = g.createRadialGradient(x, by, 2, x, by, 40); pg.addColorStop(0, 'rgba(60,110,140,.4)'); pg.addColorStop(1, 'rgba(60,110,140,0)'); g.fillStyle = pg; g.fillRect(x - 40, by - 20, 80, 40); }
    // salvage drift: jagged silhouettes
    const r = rng(43); g.fillStyle = '#101722';
    g.beginPath(); g.moveTo(W * 0.45, y + h);
    for (let x = W * 0.45; x <= W; x += 8) g.lineTo(x, y + h - 6 - r() * h * 0.22);
    g.lineTo(W, y + h); g.closePath(); g.fill();
  }

  // the left-hand stair shaft linking every layer
  function paintShafts(g, L, w) {
    const x = L.W - 16, top = L.bands.crown.y, bot = L.H;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 7, top, 14, bot - top);
    g.strokeStyle = 'rgba(200,210,200,.25)'; g.lineWidth = 1;
    for (let yy = top; yy < bot; yy += 6) { g.beginPath(); g.moveTo(x - 6, yy); g.lineTo(x + 6, yy + 3); g.stroke(); }
    if (w.shaft) { // the Overbuild's new shaft, Crown straight to Warrens
      const sx = L.W * 0.4, y0 = L.bands.crown.y + L.bands.crown.h * 0.4, y1 = L.bands.warrens.y + 10;
      g.fillStyle = 'rgba(200,245,250,.12)'; g.fillRect(sx - 6, y0, 12, y1 - y0);
      g.strokeStyle = 'rgba(200,245,250,.6)'; g.beginPath(); g.moveTo(sx - 6, y0); g.lineTo(sx - 6, y1); g.moveTo(sx + 6, y0); g.lineTo(sx + 6, y1); g.stroke();
    }
  }

  const caches = { game: { key: '', canvas: null }, title: { key: '', canvas: null } };
  Art.paintStatic = function (L, w) {
    const d = Art.dpr || 1, key = [L.W, L.H, L.sky, d, JSON.stringify(w)].join('|');
    const slot = L.sky > L.H * 0.2 ? 'title' : 'game', cache = caches[slot];
    if (cache.key === key && cache.canvas) return cache.canvas;
    const c = cache.canvas || document.createElement('canvas');
    c.width = Math.round(L.W * d); c.height = Math.round(L.H * d);
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    paintSky(g, L, w);
    paintCrown(g, L.bands.crown, L, w); paintMidsole(g, L.bands.midsole, L, w); paintWarrens(g, L.bands.warrens, L, w); paintAbyss(g, L.bands.abyss, L, w);
    paintShafts(g, L, w);
    cache.key = key; cache.canvas = c;
    return c;
  };

  // ---------- motion, every frame ----------
  // s: { time, world, civs: { id: { dosed, schism, conflictWith[], rung, flash, colors[2] } }, selected, refugees, terra, sparks }
  Art.frame = function (g, L, s) {
    const T = s.time, W = L.W;
    g.drawImage(Art.paintStatic(L, s.world), 0, 0, L.W, L.H);
    // terraformers on the horizon: closer once the Overbuild is announced
    if (L.sky > 20) {
      const near = s.terra || 0, hy = L.sky - 4;
      for (let i = 0; i < 3; i++) {
        const x = W * (0.12 + i * 0.22) + Math.sin(T * 0.05 + i) * 6, sc = 0.45 + near * 0.55 + i * 0.05, mh = L.sky * 0.75 * sc;
        g.strokeStyle = `rgba(40,30,32,${0.55 + near * 0.3})`; g.lineWidth = 2 + near * 2;
        g.beginPath(); g.moveTo(x - mh * 0.3, hy); g.lineTo(x, hy - mh); g.lineTo(x + mh * 0.3, hy); g.moveTo(x, hy - mh); g.lineTo(x + mh * 0.6 * Math.cos(T * 0.2 + i), hy - mh + mh * 0.4 * Math.sin(T * 0.2 + i) + mh * 0.2); g.stroke();
        g.fillStyle = (Math.floor(T * 1.5 + i) % 2) ? 'rgba(255,90,60,.9)' : 'rgba(255,90,60,.3)'; g.fillRect(x - 1.5, hy - mh - 2, 3, 3);
      }
    }
    // the Warrens drip
    const wb = L.bands.warrens;
    for (let i = 0; i < 14; i++) { const x = W * (0.42 + ((i * 0.618) % 1) * 0.56), p = ((T * 0.35 + i * 0.37) % 1); g.fillStyle = 'rgba(180,210,215,.55)'; g.fillRect(x, wb.y + wb.h * 0.22 + p * wb.h * 0.6, 1.5, 3); }
    // heat signatures in the Abyss: all ANGEL can see down there
    const ab = L.bands.abyss;
    for (let i = 0; i < 7; i++) {
      const x = W * (0.4 + ((i * 0.381) % 1) * 0.55) + Math.sin(T * 0.3 + i) * 8, y = ab.y + ab.h * (0.3 + ((i * 0.53) % 1) * 0.5), r = 10 + 5 * Math.sin(T * 0.8 + i * 2);
      const hg = g.createRadialGradient(x, y, 1, x, y, r); hg.addColorStop(0, 'rgba(255,110,60,.5)'); hg.addColorStop(1, 'rgba(255,80,40,0)'); g.fillStyle = hg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // frost drifting down past the pods
    for (let i = 0; i < 24; i++) { const x = (i * 97.3 + T * 6) % W, y = L.sky + ((i * 53.1 + T * 9) % (L.H - L.sky)); g.fillStyle = 'rgba(225,240,248,.35)'; g.fillRect(x, y, 1.4, 1.4); }
    // people on the stair
    const sx = W - 16;
    for (const p of s.refugees || []) { const y = lerp(p.y0, p.y1, ((T * 0.12 + p.o) % 1)); g.fillStyle = '#e9e4d8'; g.fillRect(sx - 1.5, y - 3, 3, 5); }
    // per layer: doses, schisms, conflict, ANGEL's measures, flashes
    for (const id of BANDS) {
      const b = L.bands[id], c = s.civs[id] || {};
      if (c.dosed) { for (let i = 0; i < 3; i++) { const x = ((T * 14 + i * W / 3) % (W + 120)) - 60; const hz = g.createRadialGradient(x, b.y + b.h * 0.5, 4, x, b.y + b.h * 0.5, b.h * 0.8); hz.addColorStop(0, 'rgba(170,200,170,.28)'); hz.addColorStop(1, 'rgba(170,200,170,0)'); g.fillStyle = hz; g.fillRect(x - b.h, b.y, b.h * 2, b.h); } }
      if (c.schism) {
        const cx = W * 0.62; g.lineWidth = 2.5;
        g.strokeStyle = `rgba(255,236,200,${0.55 + 0.35 * Math.sin(T * 3)})`; g.beginPath(); g.moveTo(cx, b.y + 2);
        for (let k = 1; k <= 8; k++) g.lineTo(cx + ((k % 2) ? 10 : -10) * (0.6 + 0.4 * Math.sin(k * 7)), b.y + b.h * k / 8);
        g.stroke();
        if (c.colors) { g.fillStyle = c.colors[0] + '22'; g.fillRect(cx - W * 0.2, b.y, W * 0.2, b.h); g.fillStyle = c.colors[1] + '22'; g.fillRect(cx, b.y, W * 0.38, b.h); }
      }
      if (c.rung >= 2) { g.setLineDash([6, 5]); g.strokeStyle = `rgba(233,241,244,${0.25 + 0.12 * c.rung})`; g.lineWidth = c.rung >= 5 ? 3 : 1.5; g.strokeRect(2, b.y + 2, W - 4, b.h - 5); g.setLineDash([]); }
      if (c.flash) { g.fillStyle = `rgba(255,255,255,${0.35 * c.flash})`; g.fillRect(0, b.y, W, b.h); }
      if (s.selected === id) { g.strokeStyle = 'rgba(240,214,150,.95)'; g.lineWidth = 3; g.strokeRect(1.5, b.y + 1.5, W - 3, b.h - 3); }
    }
    // conflict: sparks on the boundary between two layers (or down the stair for far ones)
    for (const k of s.sparks || []) {
      const a = L.bands[k.a], b = L.bands[k.b], y = a.y < b.y ? a.y + a.h : b.y + b.h, x0 = W * 0.45;
      for (let i = 0; i < 10; i++) { const x = x0 + ((i * 0.13 + T * 0.4) % 1) * W * 0.5, j = Math.sin(T * 20 + i * 3) * 5; g.fillStyle = i % 2 ? 'rgba(255,190,90,.9)' : 'rgba(255,90,60,.8)'; g.fillRect(x, y + j - 1, 3, 2); }
      g.strokeStyle = 'rgba(255,120,70,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(W - 24, y); g.stroke();
    }
    // ANGEL: one filament down through the stack, crisp at the top, broken below; and its scan sweep
    const fx = W * 0.7;
    const seg = [[L.sky * 0.2, L.bands.midsole.y + L.bands.midsole.h, 0], [L.bands.warrens.y, L.bands.warrens.y + L.bands.warrens.h, 1], [L.bands.abyss.y, L.H, 2]];
    for (const [y0, y1, q] of seg) {
      g.strokeStyle = q === 0 ? 'rgba(233,241,244,.55)' : q === 1 ? 'rgba(233,241,244,.32)' : 'rgba(233,241,244,.18)';
      g.lineWidth = q === 0 ? 1.6 : 1.2;
      if (q) g.setLineDash(q === 1 ? [10, 7] : [2, 9]);
      g.beginPath(); g.moveTo(fx, y0); g.lineTo(fx, y1); g.stroke(); g.setLineDash([]);
    }
    const sweep = L.sky * 0.5 + ((T / 7) % 1) * (L.H - L.sky * 0.5);
    const deep = sweep > L.bands.abyss.y ? 2 : sweep > L.bands.warrens.y ? 1 : 0;
    g.fillStyle = `rgba(233,241,244,${[0.3, 0.18, 0.1][deep]})`;
    if (deep === 0) g.fillRect(0, sweep, W, 1.5);
    else for (let x = 0; x < W; x += deep === 1 ? 14 : 22) if (((x * 7 + Math.floor(T * 10)) % 5) > (deep === 1 ? 1 : 2)) g.fillRect(x, sweep + (deep === 2 ? Math.sin(x) * 3 : 0), deep === 1 ? 9 : 5, 1.5);
    // Overbuild strike flash
    if (s.strike) { g.fillStyle = `rgba(220,250,255,${0.6 * s.strike})`; g.fillRect(0, 0, W, L.bands.crown.y + L.bands.crown.h); }
  };
})(globalThis);
