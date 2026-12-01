/* Rust Runners — drawings: terrain, road, rigs, drone, storm, Haven gate, pet drivers. All code, no image files. */
(function (root) {
  'use strict';
  const LW = 64, RH = 64; // lane width, row height (world units)
  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const shade = (hex, amt) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = amt < 0 ? 0 : 255, p = Math.abs(amt); r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
  function rg(ctx, x, y, r0, r1, stops) { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
  function shadow(ctx, blur, oy, a, ox) { ctx.shadowColor = `rgba(0,0,0,${a == null ? 0.55 : a})`; ctx.shadowBlur = blur; ctx.shadowOffsetX = ox || 0; ctx.shadowOffsetY = oy; }
  function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }

  // ---------- pets ----------
  const PET_LOOK = {
    dog: { fur: '#d8a35c', dark: '#8a5a2b', ear: 'flop' },
    cat: { fur: '#a7a3b8', dark: '#5e5a72', ear: 'point' },
    bunny: { fur: '#f3e9ee', dark: '#e3a3bb', ear: 'long' },
    fox: { fur: '#e8743b', dark: '#3a2218', ear: 'fox' }
  };
  function drawPet(c, pet, x, y, r, ring, opts) {
    opts = opts || {};
    const L = PET_LOOK[pet];
    c.save(); c.translate(x, y);
    // ears behind
    c.fillStyle = L.ear === 'fox' ? L.fur : L.dark;
    if (L.ear === 'long') { for (const s of [-1, 1]) { c.save(); c.rotate(s * 0.22); c.fillStyle = L.fur; c.beginPath(); c.ellipse(s * r * 0.35, -r * 1.15, r * 0.26, r * 0.62, 0, 0, 7); c.fill(); c.fillStyle = '#f1a8c2'; c.beginPath(); c.ellipse(s * r * 0.35, -r * 1.1, r * 0.13, r * 0.45, 0, 0, 7); c.fill(); c.restore(); } }
    if (L.ear === 'point' || L.ear === 'fox') for (const s of [-1, 1]) { c.fillStyle = L.ear === 'fox' ? L.fur : L.fur; c.beginPath(); c.moveTo(s * r * 0.85, -r * 0.2); c.lineTo(s * r * 0.75, -r * 1.12); c.lineTo(s * r * 0.15, -r * 0.7); c.closePath(); c.fill(); c.fillStyle = L.ear === 'fox' ? L.dark : '#e6a0b6'; c.beginPath(); c.moveTo(s * r * 0.72, -r * 0.45); c.lineTo(s * r * 0.7, -r * 0.98); c.lineTo(s * r * 0.35, -r * 0.7); c.closePath(); c.fill(); }
    // token ring
    shadow(c, r * 0.6, r * 0.25, 0.6);
    c.fillStyle = ring; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); noShadow(c);
    c.strokeStyle = lg(c, -r, -r, r, r, ['#fff1b8', '#b88a2a', '#ffe49a']); c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, 0, r - r * 0.06, 0, 7); c.stroke();
    // face
    c.fillStyle = rg(c, -r * 0.25, -r * 0.3, r * 0.1, r * 0.85, [shade(L.fur, 0.25), L.fur]); c.beginPath(); c.arc(0, r * 0.04, r * 0.76, 0, 7); c.fill();
    if (L.ear === 'flop') for (const s of [-1, 1]) { c.fillStyle = L.dark; c.beginPath(); c.ellipse(s * r * 0.68, r * 0.0, r * 0.22, r * 0.46, s * -0.35, 0, 7); c.fill(); }
    if (pet === 'fox') { c.fillStyle = '#fff4e8'; c.beginPath(); c.moveTo(-r * 0.7, r * 0.05); c.quadraticCurveTo(-r * 0.2, r * 0.25, 0, r * 0.72); c.quadraticCurveTo(r * 0.2, r * 0.25, r * 0.7, r * 0.05); c.quadraticCurveTo(0, r * 0.9, -r * 0.7, r * 0.05); c.fill(); }
    if (pet === 'dog') { c.fillStyle = '#f6e3c4'; c.beginPath(); c.ellipse(0, r * 0.33, r * 0.36, r * 0.27, 0, 0, 7); c.fill(); }
    if (pet === 'cat') { c.strokeStyle = 'rgba(70,60,90,0.5)'; c.lineWidth = r * 0.06; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(s * r * 0.05, -r * 0.5 + k * r * 0.1); c.lineTo(s * r * 0.15, -r * 0.62 + k * r * 0.1); c.stroke(); } }
    // eyes
    const blink = opts.blink ? 0.15 : 1;
    for (const s of [-1, 1]) {
      c.fillStyle = '#1a1420'; c.beginPath(); c.ellipse(s * r * 0.28, -r * 0.1, r * 0.11, r * 0.14 * blink, 0, 0, 7); c.fill();
      if (blink > 0.5) { c.fillStyle = '#fff'; c.beginPath(); c.arc(s * r * 0.28 + r * 0.04, -r * 0.15, r * 0.045, 0, 7); c.fill(); }
    }
    // nose + mouth
    c.fillStyle = pet === 'bunny' ? '#e86a96' : '#241a1a'; c.beginPath(); c.ellipse(0, r * 0.17, r * 0.1, r * 0.07, 0, 0, 7); c.fill();
    c.strokeStyle = '#3a2620'; c.lineWidth = r * 0.05; c.beginPath(); c.moveTo(0, r * 0.22); c.quadraticCurveTo(-r * 0.12, r * 0.36, -r * 0.2, r * 0.3); c.moveTo(0, r * 0.22); c.quadraticCurveTo(r * 0.12, r * 0.36, r * 0.2, r * 0.3); c.stroke();
    if (pet === 'cat' || pet === 'bunny') { c.strokeStyle = 'rgba(40,30,40,0.55)'; c.lineWidth = r * 0.03; for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(s * r * 0.22, r * 0.2); c.lineTo(s * r * 0.7, r * 0.15 + k * r * 0.12); c.stroke(); } }
    c.fillStyle = 'rgba(255,120,140,0.35)'; c.beginPath(); c.arc(-r * 0.45, r * 0.18, r * 0.1, 0, 7); c.arc(r * 0.45, r * 0.18, r * 0.1, 0, 7); c.fill();
    c.restore();
  }


  root.RRArt = Object.assign(root.RRArt || {}, { drawPet, PET_LOOK });


  // ---------- terrain chunk (8 rows) ----------
  const SAND = '#d9a465', SAND2 = '#c98d4e', ASPH = '#3b3637';
  const MARGIN = 3; // extra desert lanes drawn on each side
  function paintChunk(ctx, track, r0, n, scale) {
    const W = (7 + MARGIN * 2) * LW, H = n * RH;
    ctx.save(); ctx.scale(scale, scale);
    const rnd = srand(r0 * 7919 + 17);
    // sand base with dune bands
    ctx.fillStyle = SAND; ctx.fillRect(0, 0, W, H);
    // soft light patches seeded per chunk, drawn from the neighbours too so chunk edges don't show
    for (let j = -1; j <= 1; j++) { const rb = srand((r0 / n + j) * 7919 + 17); for (let i = 0; i < 14; i++) { const y = rb() * H - j * H, x = rb() * W, rad = 90 + rb() * 80, a = 0.12 + rb() * 0.1; if (y < -rad || y > H + rad) continue; ctx.fillStyle = rg(ctx, x, y, 4, rad, [`rgba(255,220,160,${a})`, 'rgba(255,220,160,0)']); ctx.fillRect(x - 170, y - 170, 340, 340); } }
    for (let i = 0; i < 10; i++) { const y = rnd() * H; ctx.strokeStyle = `rgba(150,95,45,${0.12 + rnd() * 0.1})`; ctx.lineWidth = 2 + rnd() * 3; ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x / 70 + i) * 8); ctx.stroke(); }
    for (let i = 0; i < 900; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(120,70,30,0.25)' : 'rgba(255,235,190,0.25)'; ctx.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); }
    // cliffs / canyon walls at the far edges
    for (const side of [0, 1]) {
      const x0 = side ? W - LW * 1.1 : 0;
      ctx.fillStyle = lg(ctx, side ? x0 : LW * 1.1, 0, side ? W : 0, 0, ['#a8643a', '#7a3e22', '#5a2a18']);
      ctx.beginPath(); ctx.moveTo(side ? W : 0, 0);
      for (let y = 0; y <= H; y += 16) ctx.lineTo(side ? x0 + 10 + Math.sin((y + r0 * RH) / 37) * 10 + rnd() * 6 : LW * 1.1 - 10 - Math.sin((y + r0 * RH) / 41) * 10 - rnd() * 6, y);
      ctx.lineTo(side ? W : 0, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,130,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    }
    // per-cell: road, rocks
    for (let k = 0; k < n; k++) {
      const row = r0 + k; if (row >= track.length) break;
      const y = H - (k + 1) * RH;
      for (let c = 0; c < 7; c++) {
        const t = track[row][c], x = (c + MARGIN) * LW;
        if (t === 'R') {
          ctx.fillStyle = ASPH; ctx.fillRect(x - 0.5, y - 0.5, LW + 1, RH + 1);
          for (let i = 0; i < 40; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; ctx.fillRect(x + rnd() * LW, y + rnd() * RH, 2, 2); }
          if (rnd() < 0.25) { ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); let cx = x + rnd() * LW, cy = y + rnd() * RH; ctx.moveTo(cx, cy); for (let j = 0; j < 4; j++) { cx += (rnd() - 0.5) * 22; cy += (rnd() - 0.5) * 22; ctx.lineTo(cx, cy); } ctx.stroke(); }
        }
      }
      // road edges + lane dashes
      for (let c = 0; c < 7; c++) {
        const t = track[row][c], x = (c + MARGIN) * LW;
        if (t !== 'R') continue;
        const L = c > 0 && track[row][c - 1] === 'R', Rr = c < 6 && track[row][c + 1] === 'R';
        ctx.fillStyle = '#e8d9b0';
        if (!L) ctx.fillRect(x + 3, y, 3, RH);
        if (!Rr) ctx.fillRect(x + LW - 6, y, 3, RH);
        if (Rr) { ctx.fillStyle = 'rgba(255,214,90,0.85)'; ctx.fillRect(x + LW - 1.5, y + 10, 3, RH - 24); }
      }
      for (let c = 0; c < 7; c++) if (track[row][c] === 'X') drawRock(ctx, (c + MARGIN) * LW + LW / 2, y + RH / 2, srand(row * 31 + c));
      // cacti and bones on the margins
      for (let m = 0; m < MARGIN; m++) for (const side of [0, 1]) {
        const x = side ? (7 + MARGIN + m) * LW : m * LW;
        if (rnd() < 0.22 && m > 0 === !side || rnd() < 0.12) drawCactus(ctx, x + LW / 2 + (rnd() - 0.5) * 20, y + RH / 2, srand(row * 97 + m + side * 5));
        else if (rnd() < 0.08) drawScrub(ctx, x + LW / 2, y + RH / 2, srand(row * 7 + m));
      }
    }
    ctx.restore();
  }
  function drawRock(c, x, y, r) {
    c.save(); c.translate(x, y);
    shadow(c, 8, 6, 0.45, 4);
    c.fillStyle = '#8a5b3c'; c.beginPath(); const n = 9, R = 24;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr2 = R * (0.75 + r() * 0.35); i ? c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2 * 0.85) : c.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2 * 0.85); } c.closePath(); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -20, -20, 20, 20, ['#d29a6a', '#9a6640', '#6a3e22']); c.fill();
    c.fillStyle = 'rgba(255,220,180,0.35)'; c.beginPath(); c.ellipse(-6, -8, 9, 5, -0.5, 0, 7); c.fill();
    c.strokeStyle = 'rgba(60,30,15,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, -2); c.lineTo(6, 6); c.lineTo(4, 14); c.stroke();
    c.restore();
  }
  function drawCactus(c, x, y, r) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(80,40,10,0.3)'; c.beginPath(); c.ellipse(6, 8, 14, 6, 0.4, 0, 7); c.fill();
    const col = r() < 0.5 ? '#4f8a3c' : '#3f7a3a';
    c.fillStyle = rg(c, -3, -3, 1, 14, [shade(col, 0.3), col, shade(col, -0.3)]); c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill();
    c.strokeStyle = shade(col, -0.35); c.lineWidth = 1; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i) * 10, Math.sin(i) * 10); c.stroke(); }
    for (const [ax, ay] of [[-12, 4], [11, -5]]) { c.fillStyle = col; c.beginPath(); c.arc(ax, ay, 5.5, 0, 7); c.fill(); }
    if (r() < 0.4) { c.fillStyle = '#ff7ab0'; c.beginPath(); c.arc(2, -3, 2.6, 0, 7); c.fill(); }
    c.restore();
  }
  function drawScrub(c, x, y, r) { c.save(); c.translate(x, y); c.strokeStyle = '#7a6a3a'; c.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const a = r() * 6.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * (6 + r() * 8), Math.sin(a) * (6 + r() * 8)); c.stroke(); } c.restore(); }

  // ---------- rusty hulk (hazard) ----------
  function drawHulk(c, x, y, seed) {
    const r = srand(seed);
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 1.2);
    shadow(c, 8, 5, 0.5, 3);
    c.fillStyle = '#5a3a2a'; rr(c, -15, -24, 30, 48, 6); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -15, 0, 15, 0, ['#4a2e20', '#8a5034', '#4a2e20']); rr(c, -13, -22, 26, 44, 5); c.fill();
    for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(${150 + r() * 60},${70 + r() * 30},20,0.5)`; c.beginPath(); c.arc((r() - 0.5) * 22, (r() - 0.5) * 40, 1.5 + r() * 3, 0, 7); c.fill(); }
    c.fillStyle = '#1a1412'; rr(c, -10, -12, 20, 10, 2); c.fill();
    c.strokeStyle = '#2a1a12'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, 6); c.lineTo(8, 14); c.moveTo(6, 2); c.lineTo(-4, 16); c.stroke();
    c.fillStyle = '#222'; for (const [wx, wy] of [[-16, -14], [16, -14], [-16, 14]]) { c.beginPath(); c.ellipse(wx, wy, 3, 6, 0, 0, 7); c.fill(); }
    c.restore();
  }

  // ---------- rigs (top-down, nose up) ----------
  function wheel(c, x, y, w, h) { c.fillStyle = '#141414'; rr(c, x - w / 2, y - h / 2, w, h, 2.5); c.fill(); c.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = -h / 2 + 2; i < h / 2 - 1; i += 3) c.fillRect(x - w / 2 + 1, y + i, w - 2, 1); }
  function paint(c, col, x, y, w, h, r) { c.fillStyle = lg(c, x, y, x + w, y, [shade(col, -0.35), shade(col, 0.15), col, shade(col, -0.3)]); rr(c, x, y, w, h, r); c.fill(); }
  function rust(c, rnd, w, h, n) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${130 + rnd() * 50},${60 + rnd() * 30},20,${0.25 + rnd() * 0.3})`; c.beginPath(); c.ellipse((rnd() - 0.5) * w, (rnd() - 0.5) * h, 1 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); c.fill(); } }
  function driver(c, pet, x, y, r) { if (root.RRArt.drawPet) root.RRArt.drawPet(c, pet, x, y, r, '#1a1a22', {}); }

  function drawRig(c, size, col, pet, opts) {
    opts = opts || {};
    const rnd = srand(size * 101 + col.length);
    c.save();
    if (opts.wreck) { c.rotate(0.5); }
    if (size === 4) { // buggy: roll cage, huge tires
      shadow(c, 10, 6, 0.5, 4);
      wheel(c, -13, -12, 9, 15); wheel(c, 13, -12, 9, 15); wheel(c, -14, 13, 11, 17); wheel(c, 14, 13, 11, 17); noShadow(c);
      if (opts.wreck) { c.fillStyle = '#2a2420'; rr(c, -10, -20, 20, 40, 6); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -12); c.lineTo(8, -12); c.moveTo(-8, 12); c.lineTo(8, 12); c.moveTo(0, -18); c.lineTo(0, 18); c.stroke(); }
      else {
        paint(c, col, -10, -20, 20, 40, 7);
        c.strokeStyle = '#2a2a2a'; c.lineWidth = 2.4; rr(c, -9, -6, 18, 16, 3); c.stroke(); c.beginPath(); c.moveTo(-9, 2); c.lineTo(9, 2); c.stroke();
        driver(c, pet, 0, 2, 6.5);
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-7, -18, 3, 9);
        c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(-5, -19, 2, 0, 7); c.arc(5, -19, 2, 0, 7); c.fill();
        rust(c, rnd, 18, 36, 6);
      }
    } else if (size === 5) { // pickup with spare tire and bull bar
      shadow(c, 10, 6, 0.5, 4);
      wheel(c, -14, -15, 7, 13); wheel(c, 14, -15, 7, 13); wheel(c, -14, 16, 7, 13); wheel(c, 14, 16, 7, 13); noShadow(c);
      if (opts.wreck) { c.fillStyle = '#2a2420'; rr(c, -13, -28, 26, 56, 5); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-10, -15); c.lineTo(10, -15); c.moveTo(-10, 16); c.lineTo(10, 16); c.moveTo(0, -26); c.lineTo(0, 26); c.stroke(); }
      else {
        paint(c, col, -13, -28, 26, 56, 6);
        c.fillStyle = '#1d2830'; rr(c, -10, -14, 20, 9, 2); c.fill(); c.fillStyle = 'rgba(160,220,255,0.35)'; c.fillRect(-8, -13, 6, 3);
        c.fillStyle = shade(col, -0.25); rr(c, -11, -4, 22, 14, 3); c.fill(); driver(c, pet, 0, 3, 6);
        c.fillStyle = shade(col, -0.45); rr(c, -11, 11, 22, 15, 2); c.fill();
        c.fillStyle = '#151515'; c.beginPath(); c.arc(0, 18.5, 6, 0, 7); c.fill(); c.fillStyle = '#555'; c.beginPath(); c.arc(0, 18.5, 2.5, 0, 7); c.fill();
        c.fillStyle = '#8a8a90'; c.fillRect(-14, -31, 28, 3); for (let i = -12; i <= 12; i += 6) c.fillRect(i, -34, 2, 4);
        c.fillStyle = '#ffd36a'; c.fillRect(-10, -28, 5, 2.5); c.fillRect(5, -28, 5, 2.5);
        rust(c, rnd, 24, 52, 9);
      }
    } else { // big rig: cab + armored trailer with spikes
      shadow(c, 12, 7, 0.55, 5);
      for (const wy of [-20, 6, 14, 26]) { wheel(c, -16, wy, 7, 11); wheel(c, 16, wy, 7, 11); } noShadow(c);
      if (opts.wreck) { c.fillStyle = '#2a2420'; rr(c, -15, -36, 30, 72, 4); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 3; c.beginPath(); c.moveTo(-12, -20); c.lineTo(12, -20); c.moveTo(-12, 10); c.lineTo(12, 10); c.moveTo(-12, 26); c.lineTo(12, 26); c.moveTo(0, -34); c.lineTo(0, 34); c.stroke(); }
      else {
        paint(c, col, -14, -36, 28, 24, 6);
        c.fillStyle = '#1d2830'; rr(c, -11, -32, 22, 8, 2); c.fill(); c.fillStyle = 'rgba(160,220,255,0.35)'; c.fillRect(-9, -31, 7, 3);
        driver(c, pet, 0, -18, 6.2);
        c.fillStyle = '#9a9aa2'; c.fillRect(-16, -39, 32, 3.5); c.fillStyle = '#c8c8d0'; for (let i = -14; i <= 12; i += 5) { c.beginPath(); c.moveTo(i, -39); c.lineTo(i + 2.5, -45); c.lineTo(i + 5, -39); c.fill(); }
        c.fillStyle = '#ccc'; c.fillRect(-15, -14, 3, 6); c.fillRect(12, -14, 3, 6);
        c.fillStyle = lg(c, -15, 0, 15, 0, ['#4a4a50', '#8a8a92', '#6a6a72', '#3a3a40']); rr(c, -15, -9, 30, 45, 3); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; for (let i = -6; i < 34; i += 8) { c.beginPath(); c.moveTo(-15, i); c.lineTo(15, i); c.stroke(); }
        c.fillStyle = col; c.fillRect(-15, 10, 30, 6);
        c.fillStyle = '#ffd36a'; c.fillRect(-12, -36, 6, 2.5); c.fillRect(6, -36, 6, 2.5);
        c.fillStyle = '#d33'; c.fillRect(-14, 34, 5, 2); c.fillRect(9, 34, 5, 2);
        rust(c, rnd, 26, 66, 12);
      }
    }
    c.restore();
  }
  const RIG_LEN = { 4: 46, 5: 64, 6: 84 };

  function drawDrone(c, t) {
    c.save();
    shadow(c, 10, 14, 0.35);
    c.strokeStyle = '#2a2a30'; c.lineWidth = 4; c.beginPath(); c.moveTo(-16, -16); c.lineTo(16, 16); c.moveTo(16, -16); c.lineTo(-16, 16); c.stroke(); noShadow(c);
    for (const [x, y] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) {
      c.fillStyle = '#1c1c22'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
      c.save(); c.translate(x, y); c.rotate(t * 40); c.fillStyle = 'rgba(200,220,255,0.35)'; c.beginPath(); c.ellipse(0, 0, 11, 2.2, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 0, 2.2, 11, 0, 0, 7); c.fill(); c.restore();
    }
    c.fillStyle = lg(c, -9, -9, 9, 9, ['#e8e8f0', '#8a8a96']); rr(c, -9, -9, 18, 18, 5); c.fill();
    c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(0, 0, 3 + Math.sin(t * 12) * 0.8, 0, 7); c.fill();
    c.restore();
  }

  function drawHaven(c, x, y, w) { // fortified town gate across the road at the finish
    c.save();
    c.fillStyle = lg(c, 0, y - 120, 0, y, ['#2a1a2a', '#5a3a32']); c.fillRect(x, y - 110, w, 110);
    c.fillStyle = 'rgba(255,200,120,0.15)'; for (let i = 0; i < 26; i++) c.fillRect(x + 20 + i * (w - 40) / 26, y - 100 + (i % 3) * 22, 10, 14);
    // wall + towers
    c.fillStyle = '#6e4a36'; c.fillRect(x, y - 26, w, 26);
    for (let i = 0; i < w; i += 22) { c.fillStyle = '#7e5640'; c.fillRect(x + i, y - 34, 14, 10); }
    for (const tx of [x + w * 0.28, x + w * 0.72]) { c.fillStyle = '#5a3a2a'; c.fillRect(tx - 18, y - 70, 36, 70); c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(tx, y - 104); c.lineTo(tx + 22, y - 96); c.lineTo(tx, y - 88); c.fill(); c.fillStyle = '#3a2a22'; c.fillRect(tx - 1.5, y - 106, 3, 36); }
    // checkered finish line
    const s = 12; for (let i = 0; i * s < w; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f4f0e6'; c.fillRect(x + i * s, y + j * s, s, s); }
    c.fillStyle = '#ffe9a8'; c.font = 'bold 26px "Bungee", Impact, sans-serif'; c.textAlign = 'center'; c.fillText('HAVEN', x + w / 2, y - 44);
    c.restore();
  }

  root.RRArt = Object.assign(root.RRArt || {}, { LW, RH, MARGIN, srand, shade, rr, lg, rg, shadow, noShadow, paintChunk, drawHulk, drawRig, RIG_LEN, drawDrone, drawHaven, drawRock });
})(typeof window !== 'undefined' ? window : globalThis);
