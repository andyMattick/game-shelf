/* Sky Aces: board renderer. A painted 1918-style field map seen from the clouds: farmland, a river, the trench
 * line through No Man's Land, four airfields and their sandbagged flak guns. Biplanes fly above their shadows.
 * Every change is animated from the game's event queue (fxq), so other screens replay what they missed:
 * take-off, flying square by square, flak bursts, dogfights (tracers, roll outs, loops), crashes and landings. */
(function (root) {
  'use strict';
  const SA = root.SA;
  const CELL = 64, PAD = 34;
  const BW = SA.W * CELL, BH = SA.H * CELL;
  const TAU = Math.PI * 2;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const easeOut = k => 1 - (1 - k) * (1 - k);
  const cx = x => x * CELL + CELL / 2, cy = y => y * CELL + CELL / 2;
  const faceAng = f => [-Math.PI / 2, 0, Math.PI / 2, Math.PI][f];
  const lerpAng = (a, b, k) => { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * k; };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = k < 0 ? 0 : 255, t = Math.abs(k); r = Math.round(r + (f - r) * t); g = Math.round(g + (f - g) * t); b = Math.round(b + (f - b) * t); return `rgb(${r},${g},${b})`; }

  // ---------- plane pictures (arcade-kit/ART.md): plane-<squadron> art, when it has a file, replaces the drawn plane ----------
  const ART_BOX = 64; // the drawn plane spans about 64 units: the picture is fitted into that square, nose to +x
  function planeArt(color) {
    const A = root.Art; if (!A) return null;
    const q = SA.SQUADRONS.find(s => s.color === color);
    return q ? A.img('plane-' + q.name.toLowerCase()) : null;
  }
  function fitArt(c, im) { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, f = ART_BOX / Math.max(iw, ih), w = iw * f, h = ih * f; c.drawImage(im, -w / 2, -h / 2, w, h); }
  const silhouettes = new WeakMap();
  function silhouette(im) { // the picture's outline in the shadow colour, made once
    let s = silhouettes.get(im); if (s) return s;
    s = document.createElement('canvas'); s.width = im.naturalWidth; s.height = im.naturalHeight;
    const g = s.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(25,30,15)'; g.fillRect(0, 0, s.width, s.height);
    silhouettes.set(im, s); return s;
  }

  // ---------- the biplane, drawn nose to +x, centred on the wings ----------
  function drawPlane(c, color, o) {
    o = o || {};
    const k = o.scale || 1, roll = o.roll || 0;
    c.save(); c.scale(k, k);
    const sy = Math.cos(roll); // a barrel roll squashes the wings
    c.scale(1, Math.max(0.12, Math.abs(sy)));
    const im = planeArt(color);
    if (im) { fitArt(c, im); c.restore(); return; }
    const dark = shade(color, -0.35), light = shade(color, 0.25);
    // lower wing (peeks out behind the top one)
    c.fillStyle = shade(color, -0.2); rr(c, -7, -27, 14, 54, 5); c.fill();
    // fuselage and tail
    c.fillStyle = '#d9c9a3'; c.beginPath(); c.moveTo(22, -5); c.quadraticCurveTo(26, 0, 22, 5); c.lineTo(-24, 3); c.lineTo(-28, 0); c.lineTo(-24, -3); c.closePath(); c.fill();
    c.fillStyle = color; rr(c, -30, -11, 9, 22, 3); c.fill();
    c.fillStyle = dark; c.fillRect(-31, -1.5, 9, 3);
    // top wing with ribs and squadron colours
    c.fillStyle = light; rr(c, -4, -31, 17, 62, 6); c.fill();
    c.strokeStyle = 'rgba(60,40,20,.28)'; c.lineWidth = 1;
    for (let i = -24; i <= 24; i += 8) { c.beginPath(); c.moveTo(-3, i); c.lineTo(12, i); c.stroke(); }
    c.fillStyle = color; rr(c, -4, -31, 17, 9, 5); c.fill(); rr(c, -4, 22, 17, 9, 5); c.fill();
    // emblem (a ring and a star point, not any real insignia)
    for (const s of [-1, 1]) { c.fillStyle = '#f4ead2'; c.beginPath(); c.arc(4.5, s * 15, 5, 0, TAU); c.fill(); c.fillStyle = dark; c.beginPath(); c.arc(4.5, s * 15, 2.6, 0, TAU); c.fill(); }
    // cockpit and engine cowl
    c.fillStyle = '#3a2a18'; c.beginPath(); c.ellipse(-9, 0, 4.5, 3.4, 0, 0, TAU); c.fill();
    c.fillStyle = '#5a5a5a'; c.beginPath(); c.ellipse(20, 0, 4, 6, 0, 0, TAU); c.fill();
    // propeller: a blur disc while the engine runs
    if (o.prop) { c.fillStyle = 'rgba(240,240,230,.28)'; c.beginPath(); c.ellipse(25, 0, 2.2, 12, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,30,20,.55)'; c.lineWidth = 2.2; const a = o.prop; c.beginPath(); c.moveTo(25, Math.sin(a) * 12); c.lineTo(25, -Math.sin(a) * 12); c.stroke(); }
    else { c.strokeStyle = '#4a3420'; c.lineWidth = 3; c.beginPath(); c.moveTo(25, -10); c.lineTo(25, 10); c.stroke(); }
    c.restore();
  }
  function drawShadow(c, o, color) {
    c.save(); c.scale(o.scale || 1, (o.scale || 1) * Math.max(0.15, Math.abs(Math.cos(o.roll || 0))));
    const im = color && planeArt(color);
    if (im) { c.globalAlpha *= 0.28; fitArt(c, silhouette(im)); c.restore(); return; }
    c.fillStyle = 'rgba(25,30,15,.28)';
    rr(c, -4, -31, 17, 62, 6); c.fill(); c.beginPath(); c.moveTo(22, -5); c.lineTo(-28, -3); c.lineTo(-28, 3); c.lineTo(22, 5); c.fill(); rr(c, -30, -11, 9, 22, 3); c.fill();
    c.restore();
  }

  // a factory or bridge (kind), whole or bombed, with its owner's pennant, centred on the origin (also the map key's picture)
  function drawTarget(c, kind, dead, id, flag) {
    if (kind === 'bridge') {
      // a river running down the square, with the bridge across it
      c.fillStyle = '#6f97ab'; c.beginPath(); c.moveTo(-12, -32); for (let i = 0; i <= 8; i++) c.lineTo(-12 + Math.sin(i * 1.3 + id) * 3, -32 + i * 8); c.lineTo(12, 32); for (let i = 8; i >= 0; i--) c.lineTo(12 + Math.sin(i * 1.3 + id + 1) * 3, -32 + i * 8); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; for (const yy of [-20, 4, 22]) { c.beginPath(); c.moveTo(-5, yy); c.lineTo(4, yy + 3); c.stroke(); }
      c.fillStyle = '#c9b48a'; c.fillRect(-30, -5, 13, 10); c.fillRect(17, -5, 13, 10); // the road on each bank
      if (!dead) {
        c.fillStyle = '#8a6a44'; c.fillRect(-18, -8, 36, 16);
        c.strokeStyle = '#5a4128'; c.lineWidth = 1; for (let i = -16; i <= 16; i += 4) { c.beginPath(); c.moveTo(i, -8); c.lineTo(i, 8); c.stroke(); }
        c.fillStyle = '#4a3624'; c.fillRect(-18, -10, 36, 3); c.fillRect(-18, 7, 36, 3);
      } else {
        c.fillStyle = '#5a4128'; c.save(); c.rotate(0.35); c.fillRect(-20, -6, 14, 12); c.restore(); c.save(); c.rotate(-0.4); c.fillRect(6, -6, 14, 12); c.restore();
        c.fillStyle = 'rgba(30,25,20,.5)'; c.beginPath(); c.ellipse(0, 0, 16, 9, 0, 0, TAU); c.fill();
      }
    } else {
      if (!dead) {
        c.fillStyle = 'rgba(40,30,20,.3)'; c.fillRect(-22, -8, 48, 28);
        c.fillStyle = '#9c5a43'; c.fillRect(-24, -10, 46, 26);
        c.fillStyle = '#6b5a4e'; c.beginPath(); c.moveTo(-24, -10); for (let i = 0; i < 4; i++) { c.lineTo(-24 + i * 11.5 + 11.5, -20); c.lineTo(-24 + i * 11.5 + 11.5, -10); } c.closePath(); c.fill();
        c.fillStyle = '#e8d9a8'; for (let i = 0; i < 4; i++) c.fillRect(-20 + i * 11, 0, 6, 6);
        c.fillStyle = '#5a4a40'; c.fillRect(14, -30, 6, 22); c.fillRect(4, -26, 5, 16);
      } else {
        c.fillStyle = 'rgba(30,25,20,.55)'; c.beginPath(); c.ellipse(0, 4, 26, 16, 0, 0, TAU); c.fill();
        c.fillStyle = '#6b3f30'; c.fillRect(-18, -2, 12, 8); c.fillRect(2, 2, 14, 6); c.fillStyle = '#4a3c34'; c.fillRect(-6, -8, 5, 12);
      }
    }
    // whose it is: a little pennant
    if (!dead) { c.strokeStyle = '#3a3026'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-26, 20); c.lineTo(-26, 2); c.stroke(); c.fillStyle = flag; c.beginPath(); c.moveTo(-26, 2); c.lineTo(-14, 6); c.lineTo(-26, 10); c.closePath(); c.fill(); }
  }

  // a flak pit: sandbags, the gun in squadron colour (col), and what this viewer knows about it (own: their own side's gun)
  function drawFlak(c, col, a, own) {
    for (let i = 0; i < 10; i++) { const ang = i / 10 * TAU; c.fillStyle = i % 2 ? '#bfa877' : '#a99364'; c.beginPath(); c.ellipse(Math.cos(ang) * 17, Math.sin(ang) * 17, 6, 4.5, ang, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(60,50,30,.5)'; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
    // the gun barrel, painted in squadron colour
    c.strokeStyle = a.shown && !a.hit ? '#7a7a70' : '#3a3a34'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(9, -9); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill();
    // what you know about it: your own guns, and enemy guns once they have fired
    const tag = a.shown ? (a.hit ? 'HIT' : 'DUD') : own ? (a.hit ? 'hit' : 'dud') : '?';
    c.font = `800 ${a.shown ? 11 : 10}px "Barlow Semi Condensed", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(tag).width + 8;
    c.fillStyle = a.shown ? (a.hit ? '#b3261e' : '#6b6b60') : own ? 'rgba(40,40,30,.75)' : 'rgba(40,30,20,.85)';
    rr(c, -w / 2, 14, w, 14, 4); c.fill(); c.fillStyle = '#fff'; c.fillText(tag, 0, 21.5);
  }

  // ---------- the map, painted once per game ----------
  function paintMap(seed) {
    const cv = document.createElement('canvas'); const S = 2;
    cv.width = (BW + PAD * 2) * S; cv.height = (BH + PAD * 2) * S;
    const c = cv.getContext('2d'); c.scale(S, S); c.translate(PAD, PAD);
    const r = srand(seed);
    // paper border
    c.fillStyle = '#e8dcbc'; c.fillRect(-PAD, -PAD, BW + PAD * 2, BH + PAD * 2);
    // fields: a patchwork, greener in the west, golder in the east, muddy in the middle
    const fieldCols = ['#9bb07a', '#a9b979', '#b9b97e', '#8fa86f', '#c3b77d', '#a2ad6c', '#b6c08a', '#cdbd86'];
    c.fillStyle = '#a7b27c'; c.fillRect(0, 0, BW, BH);
    for (let i = 0; i < 150; i++) {
      const w = 40 + r() * 140, h = 30 + r() * 110, x = r() * BW - 20, y = r() * BH - 20, a = (r() - 0.5) * 0.5;
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = fieldCols[(r() * fieldCols.length) | 0]; c.globalAlpha = 0.75; c.fillRect(0, 0, w, h);
      if (r() < 0.5) { c.strokeStyle = 'rgba(80,90,50,.25)'; c.lineWidth = 1; for (let k = 6; k < h; k += 6) { c.beginPath(); c.moveTo(2, k); c.lineTo(w - 2, k); c.stroke(); } }
      c.restore();
    }
    c.globalAlpha = 1;
    // hedgerows and lanes
    c.strokeStyle = 'rgba(70,90,45,.55)'; c.lineWidth = 3; c.setLineDash([3, 4]);
    for (let i = 0; i < 26; i++) { c.beginPath(); const x = r() * BW, y = r() * BH; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 300, y + (r() - 0.5) * 220); c.stroke(); }
    c.setLineDash([]);
    c.strokeStyle = 'rgba(205,180,130,.9)'; c.lineWidth = 5;
    for (let i = 0; i < 5; i++) { c.beginPath(); let x = r() * BW, y = 0; c.moveTo(x, y); while (y < BH) { y += 60; x += (r() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
    // a river winding north to south
    c.strokeStyle = '#6f9fb4'; c.lineWidth = 13; c.lineCap = 'round';
    c.beginPath(); let rx = BW * (0.22 + r() * 0.1); c.moveTo(rx, -10);
    for (let y = 60; y <= BH + 40; y += 60) { rx += (r() - 0.5) * 90; c.quadraticCurveTo(rx + (r() - 0.5) * 80, y - 30, rx, y); }
    c.stroke(); c.strokeStyle = 'rgba(220,240,245,.35)'; c.lineWidth = 3; c.stroke();
    // villages: clusters of red roofs
    for (let v = 0; v < 7; v++) {
      const vx = r() * BW, vy = r() * BH; if (Math.abs(vx - BW / 2) < CELL * 2.2) continue;
      for (let i = 0; i < 7; i++) { c.save(); c.translate(vx + (r() - 0.5) * 60, vy + (r() - 0.5) * 50); c.rotate((r() - 0.5) * 0.6); c.fillStyle = r() < 0.6 ? '#a8533b' : '#7c6c5c'; c.fillRect(-7, -5, 14, 10); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-7, 0, 14, 5); c.restore(); }
      c.fillStyle = '#5f6e3d'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(vx + (r() - 0.5) * 90, vy + (r() - 0.5) * 80, 4 + r() * 4, 0, TAU); c.fill(); }
    }
    // woods
    for (let w = 0; w < 9; w++) { const wx = r() * BW, wy = r() * BH; if (Math.abs(wx - BW / 2) < CELL * 2.5) continue; for (let i = 0; i < 26; i++) { c.fillStyle = r() < 0.5 ? '#4d6236' : '#5c7240'; c.beginPath(); c.arc(wx + (r() - 0.5) * 80, wy + (r() - 0.5) * 60, 5 + r() * 7, 0, TAU); c.fill(); } }
    // No Man's Land: churned mud, craters, wire, and a trench line on each side
    const nx0 = SA.NML[0] * CELL, nx1 = (SA.NML[1] + 1) * CELL;
    const g = c.createLinearGradient(nx0 - 30, 0, nx1 + 30, 0); g.addColorStop(0, 'rgba(120,100,70,0)'); g.addColorStop(0.15, 'rgba(118,96,66,.9)'); g.addColorStop(0.85, 'rgba(118,96,66,.9)'); g.addColorStop(1, 'rgba(120,100,70,0)');
    c.fillStyle = g; c.fillRect(nx0 - 30, 0, nx1 - nx0 + 60, BH);
    for (let i = 0; i < 70; i++) { const x = nx0 + r() * (nx1 - nx0), y = r() * BH, s = 4 + r() * 11; c.fillStyle = 'rgba(70,55,38,.75)'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(150,130,95,.6)'; c.beginPath(); c.arc(x - s * 0.25, y - s * 0.25, s * 0.55, 0, TAU); c.fill(); }
    for (const tx of [nx0 - 8, nx1 + 8]) {
      c.strokeStyle = '#4b3b28'; c.lineWidth = 6; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(tx, -5);
      for (let y = 0; y <= BH + 20; y += 20) c.lineTo(tx + ((y / 20) % 2 ? 8 : -8), y);
      c.stroke(); c.strokeStyle = 'rgba(200,180,140,.45)'; c.lineWidth = 1.5; c.stroke();
    }
    c.strokeStyle = 'rgba(40,30,20,.55)'; c.lineWidth = 1;
    for (const wx of [nx0 + 18, nx1 - 18]) { c.beginPath(); for (let y = 0; y < BH; y += 6) { c.moveTo(wx - 4, y); c.lineTo(wx + 4, y + 6); c.moveTo(wx + 4, y); c.lineTo(wx - 4, y + 6); } c.stroke(); }
    // airfields: a mown strip, a tent hangar and a windsock in squadron colours
    for (const s of SA.SQUADRONS) {
      const L = SA.landingCells(s), xs = L.map(p => p[0]), ys = L.map(p => p[1]);
      const x0 = Math.min(...xs) * CELL - 10, y0 = Math.min(...ys) * CELL - 10, x1 = (Math.max(...xs) + 1) * CELL + 10, y1 = (Math.max(...ys) + 1) * CELL + 10;
      c.fillStyle = '#b7c590'; rr(c, x0, y0, x1 - x0, y1 - y0, 14); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([8, 6]); rr(c, x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8, 10); c.stroke(); c.setLineDash([]);
      for (const [x, y] of L) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx(x) - 12, cy(y) + 16); c.lineTo(cx(x) + 12, cy(y) + 16); c.moveTo(cx(x), cy(y) + 16); c.lineTo(cx(x), cy(y) + 4); c.stroke(); }
      const [kx, ky] = s.corner; const hx = cx(kx), hy = cy(ky);
      c.fillStyle = '#d8ccaa'; c.beginPath(); c.moveTo(hx - 20, hy + 14); c.lineTo(hx, hy - 16); c.lineTo(hx + 20, hy + 14); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.moveTo(hx, hy - 16); c.lineTo(hx + 20, hy + 14); c.lineTo(hx, hy + 14); c.closePath(); c.fill();
      c.fillStyle = s.color; c.fillRect(hx - 5, hy - 22, 12, 6);
    }
    // the grid: faint survey lines and square names
    c.strokeStyle = 'rgba(60,50,30,.16)'; c.lineWidth = 1;
    for (let i = 0; i <= SA.W; i++) { c.beginPath(); c.moveTo(i * CELL, 0); c.lineTo(i * CELL, BH); c.stroke(); }
    for (let i = 0; i <= SA.H; i++) { c.beginPath(); c.moveTo(0, i * CELL); c.lineTo(BW, i * CELL); c.stroke(); }
    c.font = '700 10px "Barlow Semi Condensed", system-ui, sans-serif'; c.textBaseline = 'top'; c.fillStyle = 'rgba(40,32,18,.4)';
    for (let y = 0; y < SA.H; y++) for (let x = 0; x < SA.W; x++) c.fillText(SA.sqName(x, y), x * CELL + 4, y * CELL + 3);
    // map frame and rulers
    c.strokeStyle = '#3c3020'; c.lineWidth = 3; c.strokeRect(0, 0, BW, BH);
    c.fillStyle = '#3c3020'; c.font = '700 15px "Barlow Semi Condensed", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let x = 0; x < SA.W; x++) { c.fillText(String.fromCharCode(65 + x), cx(x), -16); c.fillText(String.fromCharCode(65 + x), cx(x), BH + 16); }
    for (let y = 0; y < SA.H; y++) { c.fillText(String(y + 1), -17, cy(y)); c.fillText(String(y + 1), BW + 17, cy(y)); }
    // paper grain and a warm vignette
    for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '60,45,20' : '255,250,235'},${r() * 0.06})`; c.fillRect(r() * BW, r() * BH, 2, 2); }
    const v = c.createRadialGradient(BW / 2, BH / 2, BH * 0.3, BW / 2, BH / 2, BW * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(70,45,15,.28)');
    c.fillStyle = v; c.fillRect(0, 0, BW, BH);
    return cv;
  }

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, vw = 0, vh = 0, st = null, viewer = null, ui = {}, map = null, mapGid = null;
    const cam = { x: BW / 2, y: BH / 2, z: 1, fit: 1, mul: 1, auto: 1, zoomed: false, user: false, shake: 0, fx: BW / 2, fy: BH / 2, follow: null };
    const shown = {};      // plane id -> { x, y, ang, alt, scale, roll, alpha, state, fire }
    const queue = []; let cur = null, curT = 0, lastSeq = 0, t = 0, last = performance.now();
    const parts = [], tracers = [], labels = [], rings = [];
    const clouds = Array.from({ length: 6 }, (_, i) => { const r = srand(i * 41 + 9); return { x: r() * BW, y: r() * BH, s: 0.7 + r() * 0.9, v: 5 + r() * 8 }; });

    function resize() {
      const b = canvas.getBoundingClientRect(); dpr = Math.min(root.devicePixelRatio || 1, 2.5);
      vw = b.width; vh = b.height; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); fit();
    }
    function fit() {
      cam.fit = Math.min(vw / (BW + PAD * 2 + 10), vh / (BH + PAD * 2 + 10));
      // tall screens: zoom in until the map fills the height, and follow the action
      cam.auto = Math.max(1, Math.min(2.4, (vh / (BH + PAD * 2 + 10)) / cam.fit));
      if (!cam.zoomed) cam.mul = cam.box || cam.auto;
    }
    function frameBox(b) {
      if (!b) { cam.box = null; if (!cam.zoomed) cam.mul = cam.auto; return; }
      const w = b.x1 - b.x0 + CELL * 2.2, h = b.y1 - b.y0 + CELL * 2.2;
      const z = Math.min(vw / w, vh / h);
      cam.box = Math.max(1, Math.min(cam.auto, z / cam.fit));
      if (!cam.zoomed) cam.mul = cam.box;
      cam.fx = (b.x0 + b.x1) / 2; cam.fy = (b.y0 + b.y1) / 2; cam.user = false;
    }
    root.addEventListener('resize', resize);

    function snap(p) {
      const s = shown[p.id] || (shown[p.id] = {});
      Object.assign(s, { x: cx(p.x), y: cy(p.y), ang: faceAng(p.face), alt: p.state === 'air' ? 1 : 0, scale: 1, roll: 0, alpha: p.state === 'down' ? 0 : 1, state: p.state, fire: false });
      return s;
    }
    const tgtShown = {}; // id -> { seen, dead } as far as the animations have got
    const syncTargets = () => { for (const tg of st.targets || []) tgtShown[tg.id] = { seen: tg.seen, dead: tg.dead }; };
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) return;
      if (!map || mapGid !== s.gid) { map = paintMap(s.gid); mapGid = s.gid; }
      if (!prev || prev.gid !== s.gid) { for (const k in shown) delete shown[k]; for (const k in tgtShown) delete tgtShown[k]; queue.length = 0; cur = null; lastSeq = s.fx.seq; s.planes.forEach(snap); syncTargets(); return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1 && lastSeq) { s.planes.forEach(snap); syncTargets(); lastSeq = s.fx.seq; return; } // missed too much: just show where things are
      for (const tg of s.targets || []) if (!tgtShown[tg.id]) tgtShown[tg.id] = { seen: false, dead: false };
      // targets that changed without an animation of their own (a sighting from a plane shot down on the way, say)
      if (!fresh.length && !busy()) syncTargets();
      for (const f of fresh) { play(f); lastSeq = f.seq; }
    }
    const busy = () => !!cur || queue.length > 0;

    // ---------- animation steps ----------
    // pacing (Andy's rule, Nov 29, 2026): every other player's flight (bots, people online or on this device) shows the
    // plane it picked, then its route and where it ends up, then the flight itself, slower than your own already-known
    // moves. "Fast bots" (menu) drops the extra beats and speeds the rest up. A tap skips a step, Skip the rest; a pause
    // (freeze) holds everything where it is.
    let seqHL = null, skipAll = false, frozen = false, playMine = false, playF = null;
    const fast = () => !!(hooks.fastBots && hooks.fastBots());
    const ownerOf = id => st.sq[st.planes[id].sq].owner;
    const pidOf = f => f.pid != null ? f.pid : f.p != null ? ownerOf(f.p) : f.a != null ? ownerOf(f.a) : null;
    const mineFx = f => { const pid = pidOf(f); return pid != null && !!(hooks.mine && hooks.mine(pid)); };
    const watch = () => !playMine && !fast();
    const step = (dur, start, tick, end, beatOK) => { const mine = playMine, kind = playF ? playF.kind : ''; queue.push({ kind, mine, beat: !!beatOK, nom: reduced && !beatOK ? Math.min(dur, 0.2) : dur, dur: reduced && !beatOK ? Math.min(dur, 0.2) : dur * (root.SA_TEST_SPEED || 1), start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) }); };
    const tell = (stage, f, text, xy) => hooks.seq && hooks.seq({ stage, kind: f.kind, pid: pidOf(f), seq: f.seq, mine: cur ? cur.mine : playMine, text, xy: xy ? [Math.round(xy.x), Math.round(xy.y)] : null, gt: +t.toFixed(3), dur: cur ? +cur.nom.toFixed(2) : 0 });
    // bring a few squares (board pixels) into view, unless the player has moved the camera themselves
    const show = pts => { if (cam.user || !pts.length) return; cam.follow = null; const xs = pts.map(q => q.x), ys = pts.map(q => q.y); frameBox({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }); };
    // a beat that only shows something: the plane picked, or its route and where it will end up
    const beat = (dur, stage, f, hl, text, pts) => step(dur, () => { seqHL = hl; show(pts || []); tell(stage, f, text, pts && pts[pts.length - 1]); }, null, () => { seqHL = null; }, true);
    const who = f => { const pid = pidOf(f); return pid != null && st.players[pid] ? st.players[pid].name : ''; };
    const sqn = id => SA.SQUADRONS[st.planes[id].sq].name;
    const S = id => shown[id] || snap(st.planes[id]);
    const label = (text, x, y, color, dur) => labels.push({ text, x, y, color: color || '#fff', t0: t, dur: dur || 1.4 });
    // the game explains itself: when an event's animation has played, tell the UI (its toast and counters follow the beat)
    function play(f) { const n0 = queue.length; play1(f); if (!hooks.flow) return; if (queue.length > n0) { const it = queue[queue.length - 1], e = it.end; it.end = () => { e(); hooks.flow(f); }; } else hooks.flow(f); }
    function play1(f) {
      playF = f; playMine = mineFx(f);
      if (f.kind === 'launch') {
        const p = S(f.p);
        if (watch()) beat(0.7, 'select', f, { sel: f.p }, `${who(f)}: the ${sqn(f.p)} plane takes off`, [{ x: p.x, y: p.y }]);
        step(0.75, () => { hooks.sound && hooks.sound('engine'); p.state = 'air'; label('Take off', p.x, p.y - 40, '#fff2c8', 1); },
          k => { p.alt = easeOut(k); p.scale = 0.85 + 0.15 * easeOut(k); for (let i = 0; i < 2; i++) dust(p.x - Math.cos(p.ang) * 24, p.y - Math.sin(p.ang) * 24, 1); }, () => { p.alt = 1; p.scale = 1; });
        return;
      }
      if (f.kind === 'roll') { step(reduced ? 0.3 : 1.15, () => hooks.dice && hooks.dice(f)); return; }
      if (f.kind === 'fly') {
        const p = S(f.p), color = colorOf(f.p);
        const pts = [f.from].concat(f.path).map(([x, y]) => ({ x: cx(x), y: cy(y) }));
        const segT = watch() ? 0.42 : !playMine && fast() ? 0.2 : 0.24, dur = Math.max(watch() ? 0.9 : 0.3, (pts.length - 1) * segT);
        if (watch()) {
          const end = f.path[f.path.length - 1], dest = { x: end[0], y: end[1], land: !!f.land, face: f.face, path: f.path, risk: 0, from: f.from };
          const where = f.land ? 'lands' : `flies ${f.path.length} square${f.path.length === 1 ? '' : 's'} to ${SA.sqName(end[0], end[1])}`;
          beat(0.8, 'select', f, { sel: f.p }, `${who(f)}: the ${sqn(f.p)} plane`, [pts[0]]);
          // (a flight cut short by flak shows no route first: where it stops would give the gun away before it fires)
          if (!f.down) beat(0.9, 'target', f, { sel: f.p, dests: [dest], pick: dest }, `${who(f)}: the ${sqn(f.p)} plane ${where}`, pts);
        }
        const flakAt = {}; for (const fl of f.flak || []) flakAt[fl.i + 1] = fl;
        let lastIdx = 0;
        step(dur, () => { hooks.useDie && hooks.useDie(f.pid, f.die); hooks.sound && hooks.sound('engine'); if (!cam.user) hooks.follow && hooks.follow(f.p); tell('move', f, `${who(f)}: the ${sqn(f.p)} plane flies`, pts[pts.length - 1]); },
          k => {
            const u = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), a = u - i;
            const q = spline(pts, i, ease(a)), q2 = spline(pts, i, Math.min(1, ease(a) + 0.05));
            p.x = q.x; p.y = q.y;
            const want = Math.atan2(q2.y - q.y, q2.x - q.x);
            if (Math.hypot(q2.x - q.x, q2.y - q.y) > 0.01) p.ang = lerpAng(p.ang, want, 0.35);
            const idx = Math.floor(u + 0.5);
            if (idx !== lastIdx) { for (let j = lastIdx + 1; j <= idx; j++) if (flakAt[j]) { flakBurst(pts[j].x, pts[j].y, flakAt[j].hit); label(flakAt[j].hit ? 'Flak hit!' : 'Flak missed', pts[j].x, pts[j].y - 44, flakAt[j].hit ? '#ffb0a0' : '#f4ead2'); } lastIdx = idx; }
            if (f.land) { const kk = Math.max(0, (u - (pts.length - 2)) / 1); p.alt = 1 - easeOut(Math.min(1, kk)); p.scale = 1 - 0.15 * Math.min(1, kk); }
          },
          () => { const e = pts[pts.length - 1]; p.x = e.x; p.y = e.y; });
        if (f.down) { crash(f.p, color); return; }
        if (f.land) { step(0.35, () => { label('Landed', p.x, p.y - 36, '#fff2c8', 1); }, k => { p.ang = lerpAng(p.ang, faceAng(f.face), k); }, () => { p.alt = 0; p.state = 'ground'; p.scale = 1; }); return; }
        const a0 = { v: 0 };
        step(0.28, () => { a0.v = p.ang; }, k => { p.ang = lerpAng(a0.v, faceAng(f.face), ease(k)); }, () => { p.ang = faceAng(f.face); });
        return;
      }
      if (f.kind === 'spot') {
        step(0.9, () => {
          hooks.sound && hooks.sound('ping');
          for (const id of f.targets) { const tg = st.targets[id]; tgtShown[id].seen = true; rings.push({ x: cx(tg.x), y: cy(tg.y), t0: t, color: '#ffe08a' }); label(`${SA.TARGET_NAME[tg.kind] === 'bridge' ? 'Bridge' : 'Factory'} spotted!`, cx(tg.x), cy(tg.y) - 40, '#ffe08a', 1.5); }
          const tg = st.targets[f.targets[0]]; cam.fx = cx(tg.x); cam.fy = cy(tg.y); cam.follow = null;
        });
        return;
      }
      if (f.kind === 'bomb') {
        const a = S(f.p), tg = st.targets[f.target], x = cx(tg.x), y = cy(tg.y), drops = [];
        step(1.1, () => { hooks.card && hooks.card(f.p, 'B' + f.v, 'Bombs away'); hooks.sound && hooks.sound('whoosh'); tgtShown[f.target].seen = true; cam.fx = x; cam.fy = y; cam.follow = null; },
          k => { a.alt = 1 - Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.45; if (drops.length < 3 && k > drops.length * 0.18) drops.push({ k0: k, x: a.x + (drops.length - 1) * 8 }); for (const d of drops) { const u = Math.min(1, (k - d.k0) / 0.35); if (u < 1) part(d.x + (x - d.x) * u, a.y - 10 + (y - a.y + 10) * u, 0, 0, 0.05, 'spark', 5); } },
          () => { a.alt = 1; boom(x, y, 1.6); cam.shake = 16; hooks.sound && hooks.sound('boom'); tgtShown[f.target].dead = true; label(`${tg.kind === 'bridge' ? 'Bridge' : 'Factory'} destroyed!`, x, y - 44, '#ffb0a0', 1.8); });
        step(0.5);
        return;
      }
      if (f.kind === 'engage') {
        const a = S(f.a), d = S(f.d);
        const txt = { head: 'HEAD-ON!', tail: 'ON THE TAIL!', side: 'SIDE SHOT!' }[f.angle];
        step(0.9, () => { hooks.sound && hooks.sound('alarm'); rings.push({ id: f.a, t0: t, color: colorOf(f.a) }, { id: f.d, t0: t, color: colorOf(f.d) }); label(txt, (a.x + d.x) / 2, Math.min(a.y, d.y) - 46, '#ffe08a', 1.6); cam.fx = (a.x + d.x) / 2; cam.fy = (a.y + d.y) / 2; cam.follow = null; });
        return;
      }
      if (f.kind === 'shot') {
        const a = S(f.a), d = S(f.d);
        step(0.75, () => { hooks.card && hooks.card(f.a, 'B' + f.v, f.reply ? 'Fires back' : 'Fires'); hooks.sound && hooks.sound('guns'); },
          k => { if (Math.random() < 0.6) tracers.push({ x0: a.x + Math.cos(a.ang) * 26, y0: a.y - 10 * a.alt + Math.sin(a.ang) * 26, x1: d.x + (Math.random() - 0.5) * 26, y1: d.y - 10 * d.alt + (Math.random() - 0.5) * 26, t0: t, color: '#ffe9a0' }); });
        return;
      }
      if (f.kind === 'dodge') {
        const d = S(f.d), a0 = { x: 0, y: 0 };
        step(0.85, () => { hooks.card && hooks.card(f.d, 'R', 'Rolls out'); hooks.sound && hooks.sound('whoosh'); a0.x = d.x; a0.y = d.y; label('Missed!', d.x, d.y - 44, '#d8f4ff'); },
          k => { d.roll = k * TAU; const off = Math.sin(k * Math.PI) * 18; d.x = a0.x - Math.sin(d.ang) * off; d.y = a0.y + Math.cos(d.ang) * off; }, () => { d.roll = 0; d.x = a0.x; d.y = a0.y; });
        return;
      }
      if (f.kind === 'loop') {
        // the looping plane climbs up and over, and comes down behind the other one; the other flies on beneath it
        const p = S(f.p), o = S(f.other), from = { x: 0, y: 0, ang: 0 }, oFrom = { x: 0, y: 0 };
        const pl = st.planes[f.p], ol = st.planes[f.other];
        step(1.3, () => { hooks.card && hooks.card(f.p, 'L', 'Loops'); hooks.sound && hooks.sound('whoosh'); Object.assign(from, { x: p.x, y: p.y, ang: p.ang }); Object.assign(oFrom, { x: o.x, y: o.y }); label('LOOP!', p.x, p.y - 50, '#ffe08a'); },
          k => {
            const tx = cx(pl.x), ty = cy(pl.y), e = ease(k);
            p.x = from.x + (tx - from.x) * e; p.y = from.y + (ty - from.y) * e;
            p.scale = 1 + Math.sin(k * Math.PI) * 0.55; p.alt = 1 + Math.sin(k * Math.PI) * 1.6;
            p.ang = from.ang + Math.PI * 2 * e * 0 + (k < 0.5 ? 0 : 0); p.roll = Math.sin(k * Math.PI) * 0.9;
            o.x = oFrom.x + (cx(ol.x) - oFrom.x) * e; o.y = oFrom.y + (cy(ol.y) - oFrom.y) * e;
          },
          () => { p.scale = 1; p.alt = 1; p.roll = 0; p.ang = faceAng(pl.face); p.x = cx(pl.x); p.y = cy(pl.y); o.x = cx(ol.x); o.y = cy(ol.y); });
        return;
      }
      if (f.kind === 'cancel') { const a = S(f.a), d = S(f.d); step(0.6, () => { sparks((a.x + d.x) / 2, (a.y + d.y) / 2 - 10, 26); label('Both miss!', (a.x + d.x) / 2, (a.y + d.y) / 2 - 44, '#f4ead2'); hooks.sound && hooks.sound('ping'); }); return; }
      if (f.kind === 'hold') { const a = S(f.a); step(0.5, () => label('Holds fire', a.x, a.y - 44, '#f4ead2')); return; }
      if (f.kind === 'strafe') {
        const a = S(f.a), tg = S(f.t), base = { alt: 1 };
        if (watch()) beat(0.8, 'target', f, { sel: f.a, movable: [f.t] }, `${who(f)}: the ${sqn(f.a)} plane strafes the parked ${sqn(f.t)} plane`, [{ x: a.x, y: a.y }, { x: tg.x, y: tg.y }]);
        step(0.9, () => { hooks.card && hooks.card(f.a, 'B' + f.v, 'Strafes'); hooks.sound && hooks.sound('guns'); },
          k => { a.alt = 1 - Math.sin(k * Math.PI) * 0.6; a.scale = 1 - Math.sin(k * Math.PI) * 0.1; if (Math.random() < 0.6) tracers.push({ x0: a.x + Math.cos(a.ang) * 24, y0: a.y - 10 * a.alt, x1: tg.x + (Math.random() - 0.5) * 30, y1: tg.y + (Math.random() - 0.5) * 30, t0: t, color: '#ffe9a0' }); },
          () => { a.alt = base.alt; a.scale = 1; });
        return;
      }
      if (f.kind === 'down') {
        const p = S(f.p);
        if (f.ground) { step(0.8, () => { boom(p.x, p.y, 1.1); hooks.sound && hooks.sound('boom'); label('Destroyed', p.x, p.y - 40, '#ffb0a0'); }, k => { p.alpha = 1 - k; }, () => { p.state = 'down'; p.alpha = 0; }); return; }
        crash(f.p, colorOf(f.p), f.by);
        return;
      }
      if (f.kind === 'over') { step(0.6, null, null, () => hooks.over && hooks.over(f)); }
    }
    function crash(id, color, by) {
      const p = S(id), from = { x: 0, y: 0, ang: 0 };
      step(1.5, () => { p.fire = true; Object.assign(from, { x: p.x, y: p.y, ang: p.ang }); hooks.sound && hooks.sound('dive'); if (by != null) label(st.planes[by].kills >= 2 ? 'Double Ace!' : st.planes[by].kills === 1 ? 'Ace!' : 'Shot down!', p.x, p.y - 50, '#ffd36a', 1.8); },
        k => { p.ang = from.ang + k * TAU * 1.6; p.alt = 1 - easeOut(k); p.scale = 1 - 0.35 * k; p.x = from.x + Math.cos(from.ang) * 40 * k; p.y = from.y + Math.sin(from.ang) * 40 * k; smoke(p.x, p.y - 10 * p.alt, 1); if (Math.random() < 0.5) fire(p.x, p.y - 10 * p.alt, 1); },
        () => { boom(p.x, p.y, 1.3); cam.shake = 9; hooks.sound && hooks.sound('boom'); p.state = 'down'; p.alpha = 0; p.fire = false; });
    }
    function spline(pts, i, a) { // Catmull-Rom through the square centres: smooth banking turns
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const a2 = a * a, a3 = a2 * a;
      const f = (v0, v1, v2, v3) => 0.5 * ((2 * v1) + (-v0 + v2) * a + (2 * v0 - 5 * v1 + 4 * v2 - v3) * a2 + (-v0 + 3 * v1 - 3 * v2 + v3) * a3);
      return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
    }
    const colorOf = id => SA.SQUADRONS[st.planes[id].sq].color;

    // ---------- particles ----------
    function part(x, y, vx, vy, life, kind, s) { parts.push({ x, y, vx, vy, life: 0, max: life, kind, s }); }
    function dust(x, y, n) { for (let i = 0; i < n; i++) part(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, 0.7, 'dust', 4 + Math.random() * 4); }
    function smoke(x, y, n) { for (let i = 0; i < n; i++) part(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 16, -10 - Math.random() * 16, 1.4, 'smoke', 6 + Math.random() * 6); }
    function fire(x, y, n) { for (let i = 0; i < n * 3; i++) part(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 30, -20 - Math.random() * 40, 0.45, 'fire', 3 + Math.random() * 4); }
    function sparks(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 160; part(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.35 + Math.random() * 0.3, 'spark', 1.5 + Math.random() * 1.5); } }
    function boom(x, y, k) { sparks(x, y, 30 * k); fire(x, y, 10 * k); for (let i = 0; i < 14 * k; i++) part(x, y, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 90, 1.6, 'smoke', 10 + Math.random() * 12); rings.push({ x, y, t0: t, color: '#ffcf70', boom: true }); }
    function flakBurst(x, y, hit) { for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, d = 10 + Math.random() * 26; part(x + Math.cos(a) * d, y - 14 + Math.sin(a) * d, 0, -4, 1.3, 'flak', 9 + Math.random() * 8); } sparks(x, y - 12, hit ? 24 : 8); hooks.sound && hooks.sound('flak'); cam.shake = Math.max(cam.shake, hit ? 6 : 3); }

    // ---------- drawing ----------
    const toWorld = (sx, sy) => ({ x: (sx - vw / 2) / cam.z + cam.x, y: (sy - vh / 2) / cam.z + cam.y });
    const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + vw / 2, y: (y - cam.y) * cam.z + vh / 2 });
    function frame(now) {
      const rawDt = Math.min(0.05, (now - last) / 1000), dt = frozen ? 0 : rawDt; last = now; t += dt;
      for (let g = 0, first = true; g < 400; g++, first = false) {
      if (!cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
      if (cur) { if (skipAll && !frozen) curT = cur.dur; else if (first && !frozen) curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { const c = cur; cur = null; c.end(); if (!queue.length && st) { st.planes.forEach(p => { const s = shown[p.id]; if (!s || s.state !== p.state || Math.abs(s.x - cx(p.x)) > 1 || Math.abs(s.y - cy(p.y)) > 1) snap(p); }); skipAll = false; hooks.idle && hooks.idle(); } } }
      if (!skipAll || frozen || (!cur && !queue.length)) break;
      }
      if (!busy()) skipAll = false;
      cam.z += (cam.fit * cam.mul - cam.z) * Math.min(1, rawDt * 8); // the camera still settles during a pause
      if (!cam.user) {
        let tx = cam.fx, ty = cam.fy;
        if (busy() && cam.follow != null && shown[cam.follow]) { tx = shown[cam.follow].x; ty = shown[cam.follow].y; }
        cam.x += (tx - cam.x) * Math.min(1, rawDt * 3); cam.y += (ty - cam.y) * Math.min(1, rawDt * 3);
      }
      const hw = vw / 2 / cam.z, hh = vh / 2 / cam.z; cam.x = Math.max(Math.min(hw - PAD, BW / 2), Math.min(Math.max(BW + PAD - hw, BW / 2), cam.x)); cam.y = Math.max(Math.min(hh - PAD, BH / 2), Math.min(Math.max(BH + PAD - hh, BH / 2), cam.y));
      cam.shake *= 0.86;
      for (const c of clouds) { c.x += c.v * dt; if (c.x > BW + 160) c.x = -160; }
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.97; q.vy *= 0.97; if (q.life > q.max) parts.splice(i, 1); }
      for (const s of Object.values(shown)) if (s.fire && Math.random() < 0.4) smoke(s.x, s.y - 10 * s.alt, 1);
      { const realUI = ui; if (seqHL) ui = seqHL; draw(); ui = realUI; }
      requestAnimationFrame(frame);
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#2b2a22'; ctx.fillRect(0, 0, vw, vh);
      if (!st) return;
      const sh = cam.shake;
      ctx.save(); ctx.translate(vw / 2 + (Math.random() - 0.5) * sh, vh / 2 + (Math.random() - 0.5) * sh); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.fillStyle = '#e8dcbc'; ctx.fillRect(-PAD, -PAD, BW + PAD * 2, BH + PAD * 2); ctx.restore();
      ctx.drawImage(map, -PAD, -PAD, BW + PAD * 2, BH + PAD * 2);
      drawTargets();
      drawFog();
      drawAA();
      drawWrecks();
      drawMarks();
      drawIntents();
      // parked planes, then shadows of flying ones, then the planes themselves (higher ones last)
      const live = st.planes.map(p => ({ p, s: shown[p.id] })).filter(o => o.s && o.s.alpha > 0.01);
      for (const o of live) if (o.s.alt < 0.05) planeAt(o);
      for (const o of live) if (o.s.alt >= 0.05) { ctx.save(); ctx.translate(o.s.x + 6 + 14 * o.s.alt, o.s.y + 8 + 16 * o.s.alt); ctx.rotate(o.s.ang); ctx.globalAlpha = 0.9 * o.s.alpha; drawShadow(ctx, o.s, SA.SQUADRONS[o.p.sq].color); ctx.restore(); }
      drawParts(['dust', 'smoke']);
      live.filter(o => o.s.alt >= 0.05).sort((a, b) => a.s.alt - b.s.alt).forEach(planeAt);
      drawRings(); drawTracers(); drawParts(['flak', 'fire', 'spark']);
      drawClouds();
      drawPick();
      drawLabels();
      ctx.restore();
    }
    function planeAt(o) {
      const { p, s } = o, col = SA.SQUADRONS[p.sq].color;
      ctx.save(); ctx.translate(s.x, s.y - 10 * s.alt); ctx.globalAlpha = s.alpha;
      // selection and "can move" halos
      if (ui.sel === p.id) { ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
      else if (ui.movable && ui.movable.includes(p.id)) { ctx.strokeStyle = `rgba(255,246,200,${0.45 + 0.35 * Math.sin(t * 4)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke(); }
      ctx.rotate(s.ang);
      drawPlane(ctx, col, { scale: (s.alt > 0.05 ? 0.92 : 0.78) * s.scale, roll: s.roll, prop: s.alt > 0.05 ? t * 40 + p.id : 0 });
      ctx.restore();
      // ace stars and the cards-in-hand count
      if (p.kills && s.alpha > 0.5) { ctx.save(); ctx.translate(s.x - 14, s.y - 10 * s.alt - 30); for (let i = 0; i < Math.min(2, p.kills); i++) star(i * 13, 0, 6, '#ffd24a'); ctx.restore(); }
    }
    function star(x, y, r, col) { ctx.fillStyle = col; ctx.strokeStyle = '#5a3c00'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    function drawAA() {
      const mySide = viewer != null && st.players[viewer] ? st.players[viewer].side : null;
      for (const s of st.sq) for (const a of s.aa) {
        const x = cx(a.x), y = cy(a.y), col = SA.SQUADRONS[s.id].color, own = mySide === SA.SQUADRONS[s.id].side;
        ctx.save(); ctx.translate(x, y); drawFlak(ctx, col, a, own); ctx.restore();
      }
    }
    // your own targets always show; enemy ones once spotted
    function drawTargets() {
      const mySide = viewer != null && st.players[viewer] ? st.players[viewer].side : null;
      for (const tg of st.targets || []) {
        const sh = tgtShown[tg.id] || { seen: tg.seen, dead: tg.dead };
        if (tg.side !== mySide && !sh.seen) continue;
        const x = cx(tg.x), y = cy(tg.y), flag = tg.side === 0 ? '#2f7fd0' : '#c8392f';
        ctx.save(); ctx.translate(x, y); drawTarget(ctx, tg.kind, sh.dead, tg.id, flag); ctx.restore();
        if (tg.kind !== 'bridge') { if (!sh.dead && Math.random() < 0.08) smoke(x + 17, y - 32, 1); else if (sh.dead && Math.random() < 0.06) smoke(x, y - 4, 1); }
      }
    }
    // enemy ground your side hasn't flown near yet sits under a haze
    function drawFog() {
      const mySide = viewer != null && st.players[viewer] ? st.players[viewer].side : null;
      if (mySide == null || !st.scout) return;
      const m = st.scout[mySide];
      ctx.save(); ctx.fillStyle = 'rgba(70,64,52,.38)';
      for (let y = 0; y < SA.H; y++) for (let x = 0; x < SA.W; x++) if (m[y * SA.W + x] === '0') ctx.fillRect(x * CELL, y * CELL, CELL + 0.5, CELL + 0.5);
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      for (let y = 0; y < SA.H; y++) for (let x = 0; x < SA.W; x++) if (m[y * SA.W + x] === '0' && (x + y) % 2) ctx.fillRect(x * CELL + 8, y * CELL + 8, CELL - 16, CELL - 16);
      ctx.restore();
    }
    function drawWrecks() {
      for (const p of st.planes) {
        if (p.state !== 'down') continue; const s = shown[p.id]; if (s && s.alpha > 0.05) continue;
        const x = cx(p.x) + ((p.id * 13) % 20) - 10, y = cy(p.y) + ((p.id * 7) % 16) - 8;
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.id * 1.3);
        ctx.fillStyle = 'rgba(30,25,20,.45)'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 14, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4a4036'; ctx.fillRect(-14, -3, 26, 6); ctx.fillStyle = shade(SA.SQUADRONS[p.sq].color, -0.45); ctx.fillRect(-4, -14, 9, 26);
        ctx.restore();
        if (Math.random() < 0.05) smoke(x, y, 1);
      }
    }
    // intents: where an enemy plane may go next turn (dashed, in its squadron's colour, with an arrowhead)
    function drawIntents() {
      if (!ui.intents) return;
      for (const it of ui.intents) {
        const pts = [it.from].concat(it.path || [it.to]).map(([x, y]) => [cx(x), cy(y)]); if (pts.length < 2) continue;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(20,14,6,.5)'; ctx.lineWidth = 6; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
        ctx.strokeStyle = it.color; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 18; ctx.stroke(); ctx.setLineDash([]);
        const a = pts[pts.length - 2], b = pts[pts.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = 12;
        ctx.fillStyle = it.color; ctx.strokeStyle = 'rgba(20,14,6,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(ang) * r, b[1] + Math.sin(ang) * r); ctx.lineTo(b[0] + Math.cos(ang + 2.5) * r, b[1] + Math.sin(ang + 2.5) * r); ctx.lineTo(b[0] + Math.cos(ang - 2.5) * r, b[1] + Math.sin(ang - 2.5) * r); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (it.tag) { ctx.font = '800 11px "Barlow Semi Condensed", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(it.tag).width + 10; ctx.fillStyle = it.threat ? '#b3261e' : 'rgba(40,30,20,.88)'; rr(ctx, b[0] - w / 2, b[1] + 14, w, 16, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(it.tag, b[0], b[1] + 22.5); }
        ctx.restore();
      }
    }
    function drawMarks() {
      if (!ui.dests) return;
      const done = new Set();
      for (const m0 of ui.dests) {
        const key = m0.x + ',' + m0.y + (m0.land ? 'L' : ''); if (done.has(key)) continue; done.add(key);
        const same = ui.dests.filter(o => o.x === m0.x && o.y === m0.y && !!o.land === !!m0.land);
        const m = Object.assign({}, m0, { risk: Math.min(...same.map(o => o.risk)), attack: same.some(o => o.attack), bomb: same.some(o => o.bomb) });
        const x = cx(m.x), y = cy(m.y);
        ctx.save();
        const col = m.risk >= 100 ? '200,40,30' : m.land ? '255,255,255' : m.risk ? '255,190,80' : '255,246,200';
        ctx.fillStyle = `rgba(${col},${ui.pick && ui.pick.x === m.x && ui.pick.y === m.y ? 0.45 : 0.22})`; ctx.strokeStyle = `rgba(${col},.95)`; ctx.lineWidth = 2.5;
        rr(ctx, x - 26, y - 26, 52, 52, 10); ctx.fill(); ctx.stroke();
        ctx.font = '800 12px "Barlow Semi Condensed", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2a1e0e';
        if (m.land) { ctx.fillStyle = '#fff'; rr(ctx, x - 20, y + 10, 40, 14, 4); ctx.fill(); ctx.fillStyle = '#2a1e0e'; ctx.fillText('LAND', x, y + 17.5); }
        else if (m.risk >= 100) { ctx.fillStyle = '#fff'; ctx.fillText('FLAK', x, y + 17); }
        else if (m.risk) { ctx.fillText('flak?', x, y + 17); }
        if (m.attack) { ctx.fillStyle = '#b3261e'; rr(ctx, x - 22, y - 25, 44, 14, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('ATTACK', x, y - 17.5); }
        else if (m.bomb) { ctx.fillStyle = '#e07a1f'; rr(ctx, x - 20, y - 25, 40, 14, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('BOMB', x, y - 17.5); }
        ctx.restore();
      }
    }
    // arrow size: at least 24 screen pixels across in radius however far the map is zoomed out
    const arrowR = () => Math.max(22, 24 / cam.z);
    const arrowD = () => Math.max(CELL * 0.78, arrowR() * 2.15);
    function drawPick() {
      const pk = ui.pick; if (!pk) return;
      // the route
      const pts = [pk.from || [st.planes[ui.sel].x, st.planes[ui.sel].y]].concat(pk.path).map(([x, y]) => ({ x: cx(x), y: cy(y) }));
      ctx.save(); ctx.strokeStyle = 'rgba(255,250,230,.95)'; ctx.lineWidth = 4; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 40; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 0; i < pts.length - 1; i++) for (let k = 1; k <= 8; k++) { const q = spline(pts, i, k / 8); ctx.lineTo(q.x, q.y); } ctx.stroke(); ctx.restore();
      // a ghost of the plane where it will end up, facing the way it will be flying
      if (pk.land) return;
      const x = cx(pk.x), y = cy(pk.y);
      ctx.save(); ctx.translate(x, y - 10); ctx.rotate(faceAng(pk.face)); ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 4);
      drawPlane(ctx, SA.SQUADRONS[st.planes[ui.sel].sq].color, { scale: 0.9, roll: 0, prop: t * 40 });
      ctx.restore();
      // big arrows round the square, one for each way the plane can end up facing (tap one to fly)
      if (pk.arrows) for (const ar of pk.arrows) {
        const [dx, dy] = SA.DIRS[ar.face], R0 = arrowR(), ax = x + dx * arrowD(), ay = y + dy * arrowD();
        ctx.save(); ctx.translate(ax, ay);
        ctx.fillStyle = ar.attack ? 'rgba(200,57,47,.95)' : ar.sel ? 'rgba(255,240,200,.98)' : 'rgba(255,244,214,.9)'; ctx.strokeStyle = '#2a1e0e'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.rotate(faceAng(ar.face)); ctx.fillStyle = ar.attack ? '#fff' : '#2a1e0e';
        const k = R0 / 22; ctx.beginPath(); ctx.moveTo(13 * k, 0); ctx.lineTo(-6 * k, -11 * k); ctx.lineTo(-2 * k, 0); ctx.lineTo(-6 * k, 11 * k); ctx.closePath(); ctx.fill();
        ctx.restore();
        // the cost of a turn under the arrow
        if (ar.turn || ar.attack) { const txt = (ar.attack ? { head: 'Head-on', tail: 'Tail', side: 'Side' }[ar.attack] : '') + (ar.turn ? (ar.attack ? ' · ' : '') + '−' + ar.turn : ''); ctx.font = `800 ${Math.round(R0 * 0.5)}px "Barlow Semi Condensed", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width + 10; ctx.fillStyle = ar.attack ? '#c8392f' : 'rgba(30,24,14,.85)'; rr(ctx, ax - w / 2, ay + R0 + 2, w, R0 * 0.7, 5); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(txt, ax, ay + R0 + 2 + R0 * 0.35); }
      }
    }
    function drawParts(kinds) {
      for (const q of parts) {
        if (!kinds.includes(q.kind)) continue; const k = q.life / q.max;
        if (q.kind === 'smoke') { ctx.fillStyle = `rgba(60,55,50,${0.45 * (1 - k)})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (1 + k), 0, TAU); ctx.fill(); }
        else if (q.kind === 'dust') { ctx.fillStyle = `rgba(200,185,140,${0.4 * (1 - k)})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (1 + k), 0, TAU); ctx.fill(); }
        else if (q.kind === 'flak') { ctx.fillStyle = `rgba(25,22,20,${0.75 * (1 - k)})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (0.6 + k * 0.8), 0, TAU); ctx.fill(); }
        else if (q.kind === 'fire') { ctx.fillStyle = `rgba(255,${140 + 80 * (1 - k) | 0},40,${0.9 * (1 - k)})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (1 - k * 0.5), 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = `rgba(255,230,140,${1 - k})`; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
      }
    }
    function drawTracers() {
      for (let i = tracers.length - 1; i >= 0; i--) {
        const r2 = tracers[i], k = (t - r2.t0) / 0.18; if (k > 1) { tracers.splice(i, 1); continue; }
        const a = Math.max(0, k - 0.35), b = Math.min(1, k + 0.1);
        ctx.strokeStyle = `rgba(255,236,150,${1 - k * 0.6})`; ctx.lineWidth = 2.2; ctx.beginPath();
        ctx.moveTo(r2.x0 + (r2.x1 - r2.x0) * a, r2.y0 + (r2.y1 - r2.y0) * a); ctx.lineTo(r2.x0 + (r2.x1 - r2.x0) * b, r2.y0 + (r2.y1 - r2.y0) * b); ctx.stroke();
      }
    }
    function drawRings() {
      for (let i = rings.length - 1; i >= 0; i--) {
        const g = rings[i], k = (t - g.t0) / (g.boom ? 0.6 : 1.1); if (k > 1) { rings.splice(i, 1); continue; }
        const s = g.id != null ? shown[g.id] : null, x = s ? s.x : g.x, y = s ? s.y - 10 * s.alt : g.y;
        ctx.strokeStyle = g.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = g.boom ? 6 : 4; ctx.beginPath(); ctx.arc(x, y, (g.boom ? 10 : 30) + k * (g.boom ? 60 : 26), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    function drawClouds() {
      for (const c of clouds) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
        ctx.fillStyle = 'rgba(40,40,30,.08)'; for (const [x, y, r] of [[30, 40, 34], [70, 44, 28], [0, 46, 24]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,250,.17)'; for (const [x, y, r] of [[0, 0, 30], [32, -10, 36], [68, 2, 28], [34, 10, 30]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
    function drawLabels() {
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(l.x, l.y - 14 * k);
        ctx.font = '400 22px "Big Shoulders Stencil Display", "Barlow Semi Condensed", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(l.text).width + 18;
        ctx.fillStyle = 'rgba(30,24,14,.82)'; rr(ctx, -w / 2, -15, w, 30, 6); ctx.fill();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1);
        ctx.restore();
      }
    }

    // ---------- input ----------
    function hitTest(sx, sy) {
      const w = toWorld(sx, sy), hits = [];
      const minR = 24 / cam.z; // at least about 24 screen pixels around every target, however far out the map is zoomed
      // the facing arrows come first, with a generous target
      if (ui.pick && ui.pick.arrows) { let ba = null, bda = arrowR() * 1.35; for (const ar of ui.pick.arrows) { const [dx, dy] = SA.DIRS[ar.face]; const d = Math.hypot(w.x - (cx(ui.pick.x) + dx * arrowD()), w.y - (cy(ui.pick.y) + dy * arrowD())); if (d < bda) { bda = d; ba = ar; } } if (ba) { hits.push({ kind: 'arrow', data: ba }); return hits; } }
      if (ui.dests) { let best = null, bd = Math.max(CELL * 0.72, minR); for (const m of ui.dests) { const d = Math.max(Math.abs(w.x - cx(m.x)), Math.abs(w.y - cy(m.y))); if (d < bd) { bd = d; best = m; } } if (best) hits.push({ kind: 'dest', data: best }); }
      let best = null, bd = 34;
      for (const p of st.planes) { const s = shown[p.id]; if (!s || s.alpha < 0.5) continue; const d = Math.hypot(w.x - s.x, w.y - (s.y - 10 * s.alt)); if (d < bd) { bd = d; best = p; } }
      if (best) hits.push({ kind: 'plane', data: best });
      const gx = Math.floor(w.x / CELL), gy = Math.floor(w.y / CELL); if (gx >= 0 && gy >= 0 && gx < SA.W && gy < SA.H) hits.push({ kind: 'cell', data: { x: gx, y: gy } });
      return hits;
    }
    let drag = null;
    const localXY = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    canvas.addEventListener('pointerdown', e => { const d0 = drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, id: e.pointerId }; if (hooks.onLook) d0.lt = setTimeout(() => { if (drag === d0 && !d0.moved && st) { d0.look = true; const [sx, sy] = localXY(e); hooks.onLook(hitTest(sx, sy), sx, sy); } }, 520); });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.onHover) hooks.onHover([], 0, 0); });
    canvas.addEventListener('pointermove', e => {
      if (!drag && e.pointerType === 'mouse' && hooks.onHover && st) { const [sx, sy] = localXY(e); hooks.onHover(hitTest(sx, sy), sx, sy); return; }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, slop = e.pointerType === 'mouse' ? 6 : 16;
      if (Math.hypot(dx, dy) > slop && cam.z > cam.fit * 1.01) drag.moved = true; // nothing to pan when the whole map fits
      if (drag.moved) { cam.user = true; cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; }
    });
    canvas.addEventListener('pointercancel', () => { if (drag) clearTimeout(drag.lt); drag = null; });
    canvas.addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; clearTimeout(d.lt); if (d.moved || d.look || !st) return; const b = canvas.getBoundingClientRect(); hooks.onTap && hooks.onTap(hitTest(e.clientX - b.left, e.clientY - b.top), e.clientX - b.left, e.clientY - b.top); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    function zoom(f) { cam.mul = Math.max(1, Math.min(3, cam.mul * f)); cam.zoomed = true; }

    resize(); requestAnimationFrame(frame);
    return { hitTest, setState, resize, busy, zoom, reset() { cam.zoomed = false; cam.mul = cam.auto; cam.user = false; }, follow(id) { cam.follow = id; }, focus(x, y) { cam.fx = x; cam.fy = y; }, frameBox, toScreen, release() { cam.user = false; }, drawPlane, CELL,
      freeze: on => { frozen = !!on; }, skip: all => { if (!busy() || frozen) return; if (all) skipAll = true; else if (cur) curT = cur.dur; },
      watching: () => !!(cur ? !cur.mine : queue.length && !queue[0].mine), skipping: () => skipAll, aimAt: () => cam.user ? null : [cam.fx, cam.fy], step: () => cur ? { kind: cur.kind, beat: cur.beat, k: curT / cur.dur, q: queue.length, t } : { q: queue.length, t } };
  }

  // a little plane picture for the HUD (data URL)
  const iconCache = {};
  function planeIcon(color, px, rot) {
    const k = color + px + (rot || 0) + (planeArt(color) ? 'art' : ''); if (iconCache[k]) return iconCache[k];
    const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d');
    c.translate(px / 2, px / 2); c.rotate(rot == null ? -Math.PI / 2 : rot); c.scale(px / 72, px / 72); drawPlane(c, color, {});
    return (iconCache[k] = cv.toDataURL());
  }

  root.SARender = { Renderer, drawPlane, drawShadow, drawTarget, drawFlak, planeIcon, CELL };
})(typeof window !== 'undefined' ? window : globalThis);
