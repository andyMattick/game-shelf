/* CryoNation: the planet map, painted in code (the showpiece screen of the Colony game).
 * Art direction (brief 12):
 *   Looks like: a surveyor's cutaway plate of a frozen world, a Victorian geological section crossed with a mission
 *     chart: a violet-to-amber sky over a white ice plain; the wrecked colony ship, steaming vents, blue ice caves, the
 *     Crown's mirror field and relay spire; the colony's domes and the cryo-stack tower on the rim of a great shaft;
 *     and the Hole cut away beneath, numbered galleries going down through ice, rock and a warm violet Aether deep.
 *   Signature details: strata lines and frost sparkle in the crust; steam rising off the vents; glints on the mirrors;
 *     the cryo-stack's four lit bands in the faction colours; lamps in the drilled galleries and dark, dashed rock where
 *     nobody has drilled; Aether veins that glow brighter as the gauge climbs; aurora in the sky when it is high; the
 *     terraformers on the horizon walking closer once the Overbuild is announced; people walking out to the sites.
 *   Cheap would be: flat boxes, pins on a blank background, neon outlines, all-caps labels, emoji as art.
 * Static layers are painted once per size and state key into an offscreen canvas; motion is drawn on top each frame. */
(function (G) {
  'use strict';
  const Art = G.ColonyArt = {};
  const SITE_X = { caves: 0.085, wreck: 0.245, vents: 0.665, heliostat: 0.8, spire: 0.93 };
  Art.SITE_X = SITE_X;
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const lerp = (a, b, t) => a + (b - a) * t;
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // where everything sits on a W x H map
  Art.layout = function (W, H) {
    const ground = Math.round(H * (W > H * 1.6 ? 0.4 : 0.37)), crust = Math.round(H * 0.06);
    const cx = Math.round(W * 0.5), shaftW = Math.max(22, Math.round(Math.min(W, H) * 0.07));
    const top = ground + crust, bottom = H - 4, lh = (bottom - top) / 6;
    const levels = []; for (let i = 1; i <= 6; i++) levels.push({ i, y: top + (i - 0.5) * lh, y0: top + (i - 1) * lh, h: lh });
    const sites = {}; for (const k of Object.keys(SITE_X)) sites[k] = { x: Math.round(W * SITE_X[k]), y: ground };
    for (const l of levels) sites['hole' + l.i] = { x: cx, y: Math.round(l.y), level: l.i };
    const s = Math.max(0.7, Math.min(2.3, Math.min(W / 420, H / 330)));
    return { W, H, ground, crust, cx, shaftW, top, bottom, lh, levels, sites, s, colony: { x: cx, y: ground } };
  };

  // ---------- the static plate ----------
  function paintStatic(g, L, w) {
    const { W, H, ground, s } = L, r = rng(11);
    // sky
    let gr = g.createLinearGradient(0, 0, 0, ground);
    gr.addColorStop(0, '#171428'); gr.addColorStop(0.45, '#3b2c46'); gr.addColorStop(0.82, '#9a6f5a'); gr.addColorStop(1, '#d9b48c');
    g.fillStyle = gr; g.fillRect(0, 0, W, ground);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,245,230,${0.25 + r() * 0.5})`; g.fillRect(r() * W, r() * ground * 0.45, r() < 0.15 ? 1.6 : 1, 1); }
    // a small cold sun behind haze, and a ringed moon
    const sx = W * 0.39, sy = ground * 0.42, sr = 7 * s;
    const halo = g.createRadialGradient(sx, sy, 1, sx, sy, sr * 6); halo.addColorStop(0, 'rgba(255,236,200,.6)'); halo.addColorStop(1, 'rgba(255,220,180,0)');
    g.fillStyle = halo; g.fillRect(sx - sr * 6, sy - sr * 6, sr * 12, sr * 12);
    g.fillStyle = '#fff1d8'; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
    const mx = W * 0.58, my = ground * 0.2;
    g.fillStyle = '#c9c3d8'; g.beginPath(); g.arc(mx, my, 5 * s, 0, 7); g.fill();
    g.strokeStyle = 'rgba(220,214,235,.55)'; g.lineWidth = 1; g.beginPath(); g.ellipse(mx, my, 11 * s, 3 * s, -0.3, 0, 7); g.stroke();
    // far ice ranges, two layers
    for (const [col, hgt, sd] of [['#4b4a63', 0.34, 3], ['#5d6680', 0.2, 5]]) {
      const rr2 = rng(sd); g.fillStyle = col; g.beginPath(); g.moveTo(0, ground);
      for (let x = 0; x <= W + 20; x += 14 * s) g.lineTo(x, ground - ground * hgt * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.011 + sd) * Math.cos(x * 0.004))) - rr2() * 6);
      g.lineTo(W, ground); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(235,240,255,.18)'; g.lineWidth = 1; g.stroke();
    }
    // the ice plain
    gr = g.createLinearGradient(0, ground - 10 * s, 0, ground + 4); gr.addColorStop(0, '#cfd9e6'); gr.addColorStop(1, '#eef3f8');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, ground);
    for (let x = 0; x <= W; x += 10) g.lineTo(x, ground - 3 * s - Math.sin(x * 0.03) * 2 * s - Math.sin(x * 0.007) * 3 * s);
    g.lineTo(W, ground); g.closePath(); g.fill();
    // underground: the ice crust, then rock that warms toward the deep
    gr = g.createLinearGradient(0, ground, 0, H);
    gr.addColorStop(0, '#9fb6c8'); gr.addColorStop(L.crust / (H - ground), '#6f8598'); gr.addColorStop((L.crust + 4) / (H - ground), '#3a3540');
    gr.addColorStop(0.55, '#2c2230'); gr.addColorStop(1, '#3a1a22');
    g.fillStyle = gr; g.fillRect(0, ground, W, H - ground);
    // strata lines
    for (let i = 0; i < 26; i++) {
      const y = ground + 3 + (H - ground) * (i / 26) + r() * 6, a = i < 4 ? 0.35 : 0.12;
      g.strokeStyle = i < 4 ? `rgba(235,245,255,${a})` : `rgba(210,170,150,${a})`; g.lineWidth = i < 4 ? 1 : 1.2;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 24) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5); g.stroke();
    }
    // speckle: frost in the crust, ore in the rock
    for (let i = 0; i < W * (H - ground) / 90; i++) {
      const x = r() * W, y = ground + r() * (H - ground), deep = (y - ground) / (H - ground);
      g.fillStyle = deep < 0.12 ? 'rgba(240,250,255,.6)' : r() < 0.15 ? 'rgba(224,189,106,.55)' : `rgba(${150 + deep * 80},${120 - deep * 40},${130},.35)`;
      g.fillRect(x, y, 1.3, 1.3);
    }
    paintSites(g, L, w);
    paintHole(g, L, w);
  }

  function paintSites(g, L, w) {
    const { ground, s } = L, X = k => L.sites[k].x;
    // the Ice Caves: an ice cliff with arched mouths and icicles
    let x = X('caves');
    let gr = g.createLinearGradient(0, ground - 36 * s, 0, ground); gr.addColorStop(0, '#d6ecf7'); gr.addColorStop(1, '#88b7cf');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 34 * s, ground); g.lineTo(x - 28 * s, ground - 30 * s); g.lineTo(x - 6 * s, ground - 38 * s); g.lineTo(x + 20 * s, ground - 28 * s); g.lineTo(x + 34 * s, ground); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,70,95,.55)'; g.lineWidth = 1.2; g.stroke();
    for (const [dx, cw] of [[-14, 11], [9, 8]]) { g.fillStyle = '#1d3446'; g.beginPath(); g.ellipse(x + dx * s, ground, cw * s, 14 * s, 0, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(140,210,235,.35)'; g.beginPath(); g.ellipse(x + dx * s, ground, cw * s * 0.55, 8 * s, 0, Math.PI, 0); g.fill(); }
    g.fillStyle = '#eaf6fb'; for (let i = 0; i < 7; i++) { const ix = x - 22 * s + i * 7 * s; g.beginPath(); g.moveTo(ix, ground - 16 * s); g.lineTo(ix + 2 * s, ground - (10 - (i % 3) * 2) * s); g.lineTo(ix + 4 * s, ground - 16 * s); g.fill(); }
    // the Pathfinder: a broken hull half in the snow, ribs open to the sky
    x = X('wreck');
    g.save(); g.translate(x, ground - 6 * s); g.rotate(-0.13);
    gr = g.createLinearGradient(0, -20 * s, 0, 10 * s); gr.addColorStop(0, '#8c8f98'); gr.addColorStop(1, '#3d4048');
    g.fillStyle = gr; g.beginPath(); g.moveTo(-40 * s, 6 * s); g.quadraticCurveTo(-34 * s, -16 * s, -4 * s, -18 * s); g.lineTo(6 * s, -18 * s); g.lineTo(4 * s, 8 * s); g.closePath(); g.fill();
    g.strokeStyle = '#25272d'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = '#9da2ad'; g.lineWidth = 2 * s; for (let i = 0; i < 4; i++) { const rx = 12 * s + i * 7 * s; g.beginPath(); g.arc(rx, 6 * s, 15 * s - i * 2 * s, Math.PI * 1.05, Math.PI * 1.75); g.stroke(); }
    g.fillStyle = '#5c616c'; g.beginPath(); g.moveTo(-30 * s, -6 * s); g.lineTo(-38 * s, -26 * s); g.lineTo(-24 * s, -10 * s); g.fill();
    g.fillStyle = 'rgba(255,200,120,.9)'; for (let i = 0; i < 4; i++) g.fillRect(-26 * s + i * 6 * s, -9 * s, 2.2 * s, 2.2 * s);
    g.restore();
    g.fillStyle = '#eef3f8'; g.beginPath(); g.ellipse(x - 6 * s, ground, 36 * s, 5 * s, 0, Math.PI, 0); g.fill();
    // the Thermal Vents: dark mounds with orange throats (steam is drawn each frame)
    x = X('vents');
    for (const [dx, h] of [[-12, 12], [6, 16], [20, 9]]) {
      g.fillStyle = '#4a3b39'; g.beginPath(); g.moveTo(x + (dx - 10) * s, ground); g.quadraticCurveTo(x + dx * s, ground - h * 2 * s, x + (dx + 10) * s, ground); g.fill();
      g.fillStyle = '#ff9a4a'; g.beginPath(); g.ellipse(x + dx * s, ground - h * s + 1, 2.6 * s, 1.3 * s, 0, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(255,170,90,.18)'; g.beginPath(); g.ellipse(x + 4 * s, ground, 34 * s, 7 * s, 0, Math.PI, 0); g.fill();
    // the Heliostat Field: ranks of tilted mirrors
    x = X('heliostat');
    const glass = w.glassed.heliostat;
    for (let row = 0; row < 3; row++) for (let i = -3; i <= 3; i++) {
      const mx = x + i * 7 * s + row * 3 * s, my = ground - 3 * s - row * 4 * s;
      g.strokeStyle = '#3a3540'; g.lineWidth = 1; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx, my - 6 * s); g.stroke();
      g.save(); g.translate(mx, my - 7 * s); g.rotate(-0.55); g.fillStyle = glass ? 'rgba(170,240,245,.75)' : '#f4e6bf'; g.fillRect(-3.2 * s, -1, 6.4 * s, 2.4 * s); g.restore();
    }
    // the Relay Spire
    x = X('spire');
    g.fillStyle = w.glassed.spire ? '#9fd8dc' : '#6c5a45'; g.beginPath(); g.moveTo(x - 7 * s, ground); g.lineTo(x - 1.5 * s, ground - 56 * s); g.lineTo(x + 1.5 * s, ground - 56 * s); g.lineTo(x + 7 * s, ground); g.fill();
    g.strokeStyle = '#e0bd6a'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { const yy = ground - i * 11 * s, hw = 7 * s * (1 - i / 5.6); g.beginPath(); g.moveTo(x - hw - 3 * s, yy); g.lineTo(x + hw + 3 * s, yy); g.stroke(); }
    // glassed sites: the Overbuild's mark
    for (const k of Object.keys(w.glassed)) {
      if (!w.glassed[k] || !L.sites[k]) continue;
      const gx = L.sites[k].x; gr = g.createLinearGradient(0, ground - 30 * s, 0, ground + 4);
      gr.addColorStop(0, 'rgba(180,245,250,0)'); gr.addColorStop(1, 'rgba(190,248,252,.85)');
      g.fillStyle = gr; g.fillRect(gx - 38 * s, ground - 30 * s, 76 * s, 34 * s);
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; const r = rng(gx);
      for (let i = 0; i < 6; i++) { g.beginPath(); let px = gx - 30 * s + r() * 60 * s, py = ground - r() * 20 * s; g.moveTo(px, py); for (let j = 0; j < 3; j++) { px += (r() - 0.5) * 14 * s; py += r() * 7 * s; g.lineTo(px, py); } g.stroke(); }
    }
  }

  function paintHole(g, L, w) {
    const { cx, shaftW, ground, levels, s } = L, depth = w.depth;
    // the shaft: cut through the crust, ribbed with steel rings down to the drilled floor
    const floorY = depth > 0 ? levels[depth - 1].y0 + levels[depth - 1].h : L.top;
    let gr = g.createLinearGradient(cx - shaftW / 2, 0, cx + shaftW / 2, 0);
    gr.addColorStop(0, '#120f16'); gr.addColorStop(0.5, '#231c28'); gr.addColorStop(1, '#0e0b12');
    g.fillStyle = gr; g.fillRect(cx - shaftW / 2, ground - 2, shaftW, floorY - ground + 2);
    g.strokeStyle = '#6d6470'; g.lineWidth = 1.4;
    for (let y = ground + 8; y < floorY; y += 9 * s) { g.beginPath(); g.moveTo(cx - shaftW / 2, y); g.lineTo(cx + shaftW / 2, y); g.stroke(); }
    g.strokeStyle = '#a49aa6'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, ground); g.lineTo(cx, floorY); g.stroke();
    // undrilled rock below the floor: a dashed outline of the shaft still to come
    if (depth < 6) { g.setLineDash([4, 5]); g.strokeStyle = 'rgba(220,190,200,.28)'; g.strokeRect(cx - shaftW / 2, floorY, shaftW, L.bottom - floorY); g.setLineDash([]); }
    // galleries
    for (const l of levels) {
      const on = l.i <= depth, gw = Math.min(L.W * 0.36, 150 * s), gh = Math.max(9, Math.min(l.h * 0.46, 22 * s)), y = l.y - gh / 2;
      if (on) {
        gr = g.createLinearGradient(0, y, 0, y + gh); const warm = l.i / 6;
        gr.addColorStop(0, `rgb(${30 + warm * 40},${24 + warm * 6},${34 + warm * 10})`); gr.addColorStop(1, `rgb(${14 + warm * 20},${12},${18})`);
        g.fillStyle = gr; rr(g, cx - gw, y, gw * 2, gh, gh / 2); g.fill();
        g.strokeStyle = 'rgba(200,180,170,.4)'; g.lineWidth = 1; g.stroke();
        // lamps
        for (let k = -3; k <= 3; k++) { if (!k) continue; const lx = cx + k * gw / 3.4; g.fillStyle = 'rgba(255,200,120,.95)'; g.beginPath(); g.arc(lx, y + 3, 1.6 * s, 0, 7); g.fill(); const lg = g.createRadialGradient(lx, y + 3, 0, lx, y + 3, 10 * s); lg.addColorStop(0, 'rgba(255,190,110,.32)'); lg.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = lg; g.fillRect(lx - 10 * s, y - 7 * s, 20 * s, 20 * s); }
        // rails
        g.strokeStyle = 'rgba(160,150,150,.55)'; g.beginPath(); g.moveTo(cx - gw + gh / 2, y + gh - 2); g.lineTo(cx + gw - gh / 2, y + gh - 2); g.stroke();
      } else {
        g.setLineDash([3, 4]); g.strokeStyle = 'rgba(220,190,200,.2)'; rr(g, cx - gw, y, gw * 2, gh, gh / 2); g.stroke(); g.setLineDash([]);
        deepTeaser(g, L, l, gw);
      }
      // level numbers, in the left margin
      g.fillStyle = on ? 'rgba(240,226,200,.9)' : 'rgba(200,180,190,.45)'; g.font = `600 ${Math.round(12 * Math.min(1.25, s))}px "Iowan Old Style",Palatino,Georgia,serif`;
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(on ? `Level ${l.i}` : `${l.i} · undrilled`, 6, l.y);
    }
  }

  // what waits in rock nobody has drilled: warm pockets, crystal, heat, and at the bottom the planet's throat
  function deepTeaser(g, L, l, gw) {
    const { cx, s } = L, r = rng(l.i * 97), y = l.y;
    if (l.i === 3) for (let k = 0; k < 7; k++) { const x = cx + (r() - 0.5) * gw * 2.2, rad = (8 + r() * 14) * s; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,150,90,.22)'); gr.addColorStop(1, 'rgba(255,150,90,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    if (l.i === 4) for (let k = 0; k < 9; k++) {
      const x = cx + (r() - 0.5) * gw * 2.3, h = (6 + r() * 12) * s, w = h * 0.35, a = -0.6 + r() * 1.2;
      g.save(); g.translate(x, y + l.h * 0.25); g.rotate(a);
      g.fillStyle = r() < 0.5 ? 'rgba(170,140,255,.5)' : 'rgba(120,220,230,.45)'; g.beginPath(); g.moveTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h * 0.2); g.lineTo(-w, 0); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(240,235,255,.45)'; g.lineWidth = 0.8; g.stroke(); g.restore();
    }
    if (l.i === 5) { for (let k = 0; k < 4; k++) { const x = cx + (r() - 0.5) * gw * 1.8, rad = (20 + r() * 24) * s; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,110,60,.3)'); gr.addColorStop(1, 'rgba(255,110,60,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } g.strokeStyle = 'rgba(255,150,90,.35)'; g.lineWidth = 1.2; for (let k = 0; k < 3; k++) { g.beginPath(); let x = cx - gw + r() * gw * 2, yy = y - l.h * 0.3; g.moveTo(x, yy); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 18 * s; yy += l.h * 0.13; g.lineTo(x, yy); } g.stroke(); } }
    if (l.i === 6) {
      const w = gw * 1.25, h = l.h * 0.8;
      const gr = g.createRadialGradient(cx, y + h * 0.1, 2, cx, y, w); gr.addColorStop(0, 'rgba(8,4,10,.95)'); gr.addColorStop(0.6, 'rgba(40,14,30,.6)'); gr.addColorStop(1, 'rgba(60,20,40,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, y, w, h / 2, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(190,150,170,.3)'; g.lineWidth = 2 * s; for (let k = -3; k <= 3; k++) { g.beginPath(); g.ellipse(cx + k * w * 0.22, y, w * 0.08, h * 0.42, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.fillStyle = 'rgba(178,140,255,.5)'; g.beginPath(); g.arc(cx, y + h * 0.05, 3 * s, 0, 7); g.fill();
    }
  }

  // ---------- the colony on the rim: the cryo-stack tower, the domes, the drill gantry ----------
  function paintColony(g, L, f, t) {
    const { cx, ground, s } = L, sw = L.shaftW;
    // the drill gantry over the shaft
    g.strokeStyle = '#8f8590'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(cx - sw * 0.8, ground); g.lineTo(cx, ground - 30 * s); g.lineTo(cx + sw * 0.8, ground); g.stroke();
    g.fillStyle = '#c9b8a0'; rr(g, cx - 5 * s, ground - 34 * s, 10 * s, 8 * s, 2); g.fill();
    // the cryo-stack tower (the four layers, lit in faction colours), left of the shaft
    const tx = cx - sw * 0.8 - 20 * s, tw = 15 * s, th = 46 * s;
    g.fillStyle = '#2a2730'; rr(g, tx - tw / 2, ground - th, tw, th, 3); g.fill();
    const cols = f.facColors;
    ['crown', 'midsole', 'warrens', 'abyss'].forEach((k, i) => {
      const y = ground - th + 4 * s + i * (th - 8 * s) / 4, fr = f.frozen[k];
      g.fillStyle = cols[k]; g.globalAlpha = fr ? 0.25 : 0.75 + 0.2 * Math.sin(t * 1.3 + i); g.fillRect(tx - tw / 2 + 2.5 * s, y, tw - 5 * s, (th - 8 * s) / 4 - 2.5 * s); g.globalAlpha = 1;
      if (fr) { g.strokeStyle = '#e9f1f4'; g.lineWidth = 1; g.beginPath(); g.moveTo(tx - tw / 2 + 2, y + 2); g.lineTo(tx + tw / 2 - 2, y + 7 * s); g.stroke(); }
    });
    g.fillStyle = '#e9f1f4'; g.fillRect(tx - 0.6, ground - th - 9 * s, 1.2, 9 * s); g.beginPath(); g.arc(tx, ground - th - 9 * s, 1.8 * s, 0, 7); g.fill();
    // domes: one per building, coloured by who controls it; dark when unpowered
    const bs = f.buildings, n = bs.length, left = Math.ceil(n / 2);
    bs.forEach((b, i) => {
      const side = i < left ? -1 : 1, k = side < 0 ? i : i - left;
      const dx = side < 0 ? tx - tw / 2 - 12 * s - k * 17 * s : cx + sw * 0.8 + 12 * s + k * 17 * s, r = 7.5 * s;
      const gr = g.createRadialGradient(dx - r * 0.35, ground - r * 0.6, 1, dx, ground, r);
      gr.addColorStop(0, b.on ? '#f2f6f8' : '#77808a'); gr.addColorStop(1, b.on ? '#8fa6b6' : '#3c434b');
      g.fillStyle = gr; g.beginPath(); g.arc(dx, ground, r, Math.PI, 0); g.fill();
      g.strokeStyle = b.ctl ? cols[b.ctl] : 'rgba(30,40,50,.7)'; g.lineWidth = b.ctl ? 2.4 : 1; g.stroke();
      if (b.on) { g.fillStyle = 'rgba(255,210,140,.95)'; g.fillRect(dx - 1.5, ground - 3.5 * s, 3, 2.5 * s); }
    });
  }

  // ---------- motion, each frame ----------
  Art.frame = function (g, L, f) {
    const key = [L.W, L.H, f.depth, Object.keys(f.glassed).filter(k => f.glassed[k]).join(',')].join('|');
    if (!Art._c || Art._key !== key) {
      const c = Art._c || (Art._c = (G.document ? G.document.createElement('canvas') : null));
      if (c) { const d = Art.dpr || 1; c.width = Math.ceil(L.W * d); c.height = Math.ceil(L.H * d); const cg = c.getContext('2d'); cg.setTransform(d, 0, 0, d, 0, 0); paintStatic(cg, L, { depth: f.depth, glassed: f.glassed }); }
      Art._key = key;
    }
    g.drawImage(Art._c, 0, 0, L.W, L.H);
    const t = f.time, { ground, s, cx } = L;
    // aurora: the planet's Aether in the sky
    const ae = Math.min(1, f.aether / 40);
    if (ae > 0.15) {
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = `rgba(${170 + i * 20},${120 + i * 30},255,${0.08 + ae * 0.18})`; g.lineWidth = (6 + i * 4) * s;
        g.beginPath(); for (let x = -10; x <= L.W + 10; x += 16) g.lineTo(x, ground * (0.18 + i * 0.07) + Math.sin(x * 0.012 + t * 0.4 + i) * 8 * s); g.stroke();
      }
    }
    // terraformers on the horizon, nearer as the Overbuild comes
    const near = f.terra;
    for (let i = 0; i < 3; i++) {
      const x = L.W * (0.18 + i * 0.32) + Math.sin(t * 0.05 + i) * 6, h = (18 + near * 26) * s * (1 - i * 0.15), y = ground - 10 * s - (1 - near) * 4;
      g.strokeStyle = `rgba(40,30,40,${0.35 + near * 0.5})`; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x - h * 0.35, y); g.lineTo(x, y - h); g.lineTo(x + h * 0.32, y); g.moveTo(x, y - h); g.lineTo(x + h * 0.5, y - h * 0.6); g.stroke();
      g.fillStyle = near > 0 ? '#ff6a4a' : '#a0605a'; g.fillRect(x - 1, y - h - 1, 2, 2);
    }
    // aether veins in the deep, brighter as the gauge climbs
    for (const l of L.levels) if (l.i >= 3) {
      g.strokeStyle = `rgba(178,140,255,${0.1 + ae * 0.45 * (0.6 + 0.4 * Math.sin(t * 1.5 + l.i))})`; g.lineWidth = 1.5;
      g.beginPath(); for (let x = 0; x < L.W; x += 18) g.lineTo(x, l.y0 + l.h * 0.85 + Math.sin(x * 0.05 + l.i * 2) * 4); g.stroke();
    }
    // moods: gold where the planet gives, red where it fights, grey where it is shut
    for (const k of Object.keys(f.moods)) {
      const m = f.moods[k], p = L.sites[k]; if (!p || m === 'calm' || m === 'glassed') continue;
      const isHole = /^hole/.test(k), y = isHole ? p.y : ground - 12 * s, rad = (isHole ? 58 : 44) * s;
      const col = m === 'generous' ? '255,205,110' : m === 'hostile' ? '255,90,70' : '170,175,185';
      const a = m === 'hostile' ? 0.28 + 0.14 * Math.sin(t * 3) : 0.26;
      const gr = g.createRadialGradient(p.x, y, 0, p.x, y, rad); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(p.x - rad, y - rad, rad * 2, rad * 2);
      if (m === 'closed') { g.strokeStyle = 'rgba(200,205,215,.55)'; g.lineWidth = 1; for (let d = -3; d <= 3; d++) { g.beginPath(); g.moveTo(p.x - 20 * s + d * 8 * s, y + 12 * s); g.lineTo(p.x - 8 * s + d * 8 * s, y - 12 * s); g.stroke(); } }
    }
    // steam off the vents
    const vx = L.sites.vents.x;
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.25 + i / 9) % 1, x = vx + ((i % 3) - 1) * 14 * s + Math.sin(t + i) * 3 * s * ph, y = ground - 12 * s - ph * 46 * s;
      g.fillStyle = `rgba(235,235,240,${0.28 * (1 - ph)})`; g.beginPath(); g.arc(x, y, (3 + ph * 9) * s, 0, 7); g.fill();
    }
    // glints on the mirrors, and the spire's light
    const hx = L.sites.heliostat.x;
    if (!f.glassed.heliostat) { const k = Math.floor(t * 1.4) % 7; g.fillStyle = 'rgba(255,250,230,.9)'; g.beginPath(); g.arc(hx + (k - 3) * 7 * s, ground - 11 * s, 1.8 * s, 0, 7); g.fill(); }
    if (!f.glassed.spire && Math.sin(t * 3) > 0) { g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(L.sites.spire.x, ground - 57 * s, 2 * s, 0, 7); g.fill(); }
    paintColony(g, L, f, t);
    // walkers: people heading out to the sites
    for (const wk of f.walkers) {
      const p = Math.min(1, (t - wk.t0) / wk.dur); if (p < 0) continue;
      const a = { x: cx + (wk.dx || 0), y: ground - 2 }, b = wk.to;
      let x, y;
      if (wk.hole) { const mid = p < 0.35 ? p / 0.35 : 1; x = p < 0.35 ? lerp(a.x, cx, mid) : lerp(cx, b.x, (p - 0.35) / 0.65); y = p < 0.35 ? a.y : lerp(a.y, b.y, Math.min(1, (p - 0.35) / 0.4)); }
      else { x = lerp(a.x, b.x, p); y = ground - 3 * s - Math.abs(Math.sin(p * 30)) * 1.5; }
      g.fillStyle = wk.col; g.beginPath(); g.arc(x, y - 3 * s, 2.6 * s, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x - 2 * s, y - 0.5, 4 * s, 1.2);
    }
    // the laser
    if (f.laser > 0) {
      const a = f.laser, floorY = L.levels[Math.max(0, f.depth - 1)].y0 + L.levels[Math.max(0, f.depth - 1)].h;
      const gr = g.createLinearGradient(cx - 10 * s, 0, cx + 10 * s, 0);
      gr.addColorStop(0, 'rgba(255,120,200,0)'); gr.addColorStop(0.5, `rgba(255,235,250,${a})`); gr.addColorStop(1, 'rgba(255,120,200,0)');
      g.fillStyle = gr; g.fillRect(cx - 10 * s, ground - 34 * s, 20 * s, floorY - ground + 34 * s);
      for (let i = 0; i < 14; i++) { const ang = i * 0.45 + t * 9, rr3 = (4 + (i * 7 % 13)) * s; g.fillStyle = `rgba(255,210,240,${a})`; g.fillRect(cx + Math.cos(ang) * rr3, floorY - 4 + Math.sin(ang) * rr3 * 0.4, 2, 2); }
    }
    // a disaster: the whole plate flashes violet, then settles
    if (f.flash > 0) { g.fillStyle = `rgba(150,110,230,${f.flash * 0.35})`; g.fillRect(0, 0, L.W, L.H); }
  };
})(window);
