/* Midnight Manor — hand-drawn canvas art: rooms, furniture, pets, chests.
 * Everything is drawn with code (no image files), so it stays sharp at any size. */
(function (root) {
  'use strict';
  const C = 240;      // world size of one room
  const W = 16;       // wall thickness

  // seeded random for stable art
  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const shade = (hex, amt) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = amt < 0 ? 0 : 255, p = Math.abs(amt); r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
  function rg(ctx, x, y, r0, r1, stops) { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
  function shadow(ctx, blur, oy, a) { ctx.shadowColor = `rgba(0,0,0,${a == null ? 0.55 : a})`; ctx.shadowBlur = blur; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = oy; }
  function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }

  // ---------- room styles ----------
  const STYLES = {
    foyer: { floor: 'marble', a: '#e9e2d2', b: '#2c2934', wall: '#5b2338', paper: 'damask', rug: ['#7a1f2e', '#d4a649'] },
    library: { floor: 'planks', a: '#6b4528', wall: '#24402f', paper: 'stripe', rug: ['#6d1f2b', '#c9a24a'] },
    music: { floor: 'herring', a: '#8a5a33', wall: '#352a55', paper: 'damask', rug: ['#22355e', '#d8b866'] },
    dining: { floor: 'herring', a: '#74462a', wall: '#561f22', paper: 'stripe', rug: ['#3b1c3a', '#d4a649'] },
    study: { floor: 'planks', a: '#55361f', wall: '#273548', paper: 'stripe', rug: ['#6a3a1a', '#e0c070'] },
    parlor: { floor: 'carpet', a: '#5e2033', wall: '#3a2647', paper: 'damask', rug: null },
    gallery: { floor: 'marble', a: '#dcd5c5', b: '#8f8676', wall: '#45301f', paper: 'panel', rug: ['#2f2340', '#c9a24a'] },
    kitchen: { floor: 'tile', a: '#cdb98d', b: '#94784c', wall: '#3f4d45', paper: 'panel', rug: null },
    bedroom: { floor: 'carpet', a: '#2f3d6e', wall: '#47283d', paper: 'damask', rug: null },
    nursery: { floor: 'planks', a: '#b38c5c', wall: '#4f6675', paper: 'stars', rug: ['#c26f8e', '#fff1c9'] },
    guest: { floor: 'carpet', a: '#3f5b3d', wall: '#3c3550', paper: 'stripe', rug: null },
    attic: { floor: 'planks', a: '#6c5842', wall: '#382f27', paper: 'beam', rug: null },
    observatory: { floor: 'tile', a: '#1b2642', b: '#26375c', wall: '#151c33', paper: 'stars', rug: ['#0e1630', '#cfd8ff'] },
    dressing: { floor: 'carpet', a: '#6e2f5f', wall: '#3d2440', paper: 'damask', rug: null },
    billiard: { floor: 'herring', a: '#4a2d1a', wall: '#1d3c2e', paper: 'panel', rug: ['#1f6b45', '#c9a24a'] },
    ballroom: { floor: 'marble', a: '#efe6d2', b: '#c6ad79', wall: '#5e4115', paper: 'panel', rug: null },
    wine: { floor: 'stone', a: '#4b4540', wall: '#2a2421', paper: 'brick', rug: null },
    store: { floor: 'stone', a: '#4f4a43', wall: '#2b2622', paper: 'brick', rug: null },
    furnace: { floor: 'stone', a: '#553f33', wall: '#2e1f18', paper: 'brick', rug: null },
    vault: { floor: 'stone', a: '#3d3d47', wall: '#1d1d26', paper: 'brick', rug: ['#3b2c55', '#9e8cd8'] },
    workshop: { floor: 'planks', a: '#5d4a36', wall: '#2c2722', paper: 'brick', rug: null },
    alchemy: { floor: 'stone', a: '#38473f', wall: '#1d2a24', paper: 'brick', rug: ['#203e33', '#7de3b2'] },
    pantry: { floor: 'tile', a: '#8c7a5c', b: '#6c5c42', wall: '#33302a', paper: 'brick', rug: null },
    armory: { floor: 'stone', a: '#46484c', wall: '#25272b', paper: 'brick', rug: ['#5a1a1a', '#c9c9d4'] }
  };

  // ---------- floors ----------
  function floorArt(ctx, st, rnd, x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const a = st.a;
    if (st.floor === 'planks') {
      const ph = 20;
      for (let yy = y, row = 0; yy < y + h; yy += ph, row++) {
        let xx = x - rnd() * 80;
        while (xx < x + w) {
          const len = 60 + rnd() * 70;
          ctx.fillStyle = shade(a, (rnd() - 0.5) * 0.22);
          ctx.fillRect(xx, yy, len, ph);
          ctx.fillStyle = lg(ctx, 0, yy, 0, yy + ph, ['rgba(255,255,255,0.07)', 'rgba(0,0,0,0.12)']);
          ctx.fillRect(xx, yy, len, ph);
          ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.6;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); const gy = yy + 4 + rnd() * (ph - 8); ctx.moveTo(xx + 4, gy); ctx.bezierCurveTo(xx + len * 0.3, gy + (rnd() - 0.5) * 4, xx + len * 0.7, gy + (rnd() - 0.5) * 4, xx + len - 4, gy); ctx.stroke(); }
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(xx + len - 1, yy, 1.4, ph);
          xx += len;
        }
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, yy + ph - 1, w, 1.2);
      }
    } else if (st.floor === 'herring') {
      const L = 34, T = 11;
      for (let i = -12; i < 22; i++) for (let j = -2; j < 16; j++) {
        const bx = x + i * T * 2 + (j % 2) * T, by = y + j * L * 0.5 - i * 0;
        ctx.save(); ctx.translate(bx + j * 0, by); ctx.rotate((j % 2 ? 1 : -1) * Math.PI / 4);
        ctx.fillStyle = shade(a, (rnd() - 0.5) * 0.25); ctx.fillRect(0, 0, L, T);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.strokeRect(0, 0, L, T);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, y, w, h);
    } else if (st.floor === 'marble') {
      const s = 34;
      for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) {
        const dark = (i + j) % 2 === 1;
        const base = dark ? st.b : st.a;
        ctx.fillStyle = lg(ctx, x + i * s, y + j * s, x + i * s + s, y + j * s + s, [shade(base, 0.06), base, shade(base, -0.08)]);
        ctx.fillRect(x + i * s, y + j * s, s, s);
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(80,70,60,0.18)'; ctx.lineWidth = 0.7;
        ctx.beginPath(); let vx = x + i * s + rnd() * s, vy = y + j * s; ctx.moveTo(vx, vy);
        for (let k = 0; k < 4; k++) { vx += (rnd() - 0.5) * 16; vy += s / 4; ctx.lineTo(vx, vy); } ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8;
      for (let i = 0; i * s < w; i++) { ctx.beginPath(); ctx.moveTo(x + i * s, y); ctx.lineTo(x + i * s, y + h); ctx.stroke(); }
      for (let j = 0; j * s < h; j++) { ctx.beginPath(); ctx.moveTo(x, y + j * s); ctx.lineTo(x + w, y + j * s); ctx.stroke(); }
    } else if (st.floor === 'tile') {
      const s = 26;
      for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) {
        ctx.fillStyle = shade((i + j) % 2 ? st.b : st.a, (rnd() - 0.5) * 0.1);
        ctx.fillRect(x + i * s + 1, y + j * s + 1, s - 2, s - 2);
      }
      if (st.paper === 'stars') { ctx.fillStyle = 'rgba(220,230,255,0.7)'; for (let k = 0; k < 40; k++) { ctx.beginPath(); ctx.arc(x + rnd() * w, y + rnd() * h, rnd() * 1.3 + 0.3, 0, 7); ctx.fill(); } }
    } else if (st.floor === 'stone') {
      ctx.fillStyle = shade(a, -0.35); ctx.fillRect(x, y, w, h);
      let yy = y;
      while (yy < y + h) {
        const rh = 26 + rnd() * 18; let xx = x - rnd() * 30;
        while (xx < x + w) {
          const rw = 30 + rnd() * 34;
          ctx.fillStyle = lg(ctx, xx, yy, xx + rw, yy + rh, [shade(a, 0.08 + (rnd() - 0.5) * 0.12), shade(a, -0.1 + (rnd() - 0.5) * 0.1)]);
          rr(ctx, xx + 1.5, yy + 1.5, rw - 3, rh - 3, 4); ctx.fill();
          if (rnd() < 0.3) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(xx + rw * rnd(), yy + 3); ctx.lineTo(xx + rw * rnd(), yy + rh - 3); ctx.stroke(); }
          xx += rw;
        }
        yy += rh;
      }
      for (let k = 0; k < 6; k++) { ctx.fillStyle = `rgba(60,90,50,${0.08 + rnd() * 0.1})`; ctx.beginPath(); ctx.ellipse(x + rnd() * w, y + rnd() * h, 10 + rnd() * 20, 6 + rnd() * 10, rnd() * 3, 0, 7); ctx.fill(); }
    } else if (st.floor === 'carpet') {
      ctx.fillStyle = a; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = shade(a, 0.18); ctx.lineWidth = 1;
      for (let i = -h; i < w; i += 16) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + h, y + h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + i + h, y); ctx.lineTo(x + i, y + h); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,220,150,0.18)';
      for (let i = 0; i < w; i += 16) for (let j = 0; j < h; j += 16) { ctx.beginPath(); ctx.arc(x + i + 8, y + j, 1.4, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(214,170,80,0.55)'; ctx.lineWidth = 3; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(x + 13, y + 13, w - 26, h - 26);
    }
    ctx.restore();
  }

  function rugArt(ctx, colors, cx, cy, w, h) {
    if (!colors) return;
    ctx.save(); shadow(ctx, 6, 2, 0.4);
    ctx.fillStyle = colors[0]; rr(ctx, cx - w / 2, cy - h / 2, w, h, 6); ctx.fill(); noShadow(ctx);
    ctx.strokeStyle = colors[1]; ctx.lineWidth = 2.5; rr(ctx, cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12, 4); ctx.stroke();
    ctx.lineWidth = 1; rr(ctx, cx - w / 2 + 11, cy - h / 2 + 11, w - 22, h - 22, 3); ctx.stroke();
    ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.moveTo(cx, cy - h / 2 + 18); ctx.lineTo(cx + w / 2 - 22, cy); ctx.lineTo(cx, cy + h / 2 - 18); ctx.lineTo(cx - w / 2 + 22, cy); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fillStyle = colors[1]; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = colors[1]; for (let i = cx - w / 2 + 6; i < cx + w / 2 - 4; i += 5) { ctx.fillRect(i, cy - h / 2 - 3, 1.5, 3); ctx.fillRect(i, cy + h / 2, 1.5, 3); }
    ctx.restore();
  }

  // north-wall wallpaper band (3/4 view gives a sense of height)
  function wallBand(ctx, st, rnd, x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [shade(st.wall, 0.12), st.wall]); ctx.fillRect(x, y, w, h);
    const p = st.paper;
    ctx.strokeStyle = shade(st.wall, 0.25); ctx.fillStyle = shade(st.wall, 0.22); ctx.lineWidth = 1;
    if (p === 'stripe') for (let i = x; i < x + w; i += 9) { ctx.fillRect(i, y, 3, h); }
    if (p === 'damask') for (let i = x + 6; i < x + w; i += 14) { ctx.beginPath(); ctx.ellipse(i, y + h / 2 - 2, 3, 6, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(i + 7, y + 4, 1.4, 0, 7); ctx.fill(); }
    if (p === 'panel') for (let i = x + 4; i < x + w; i += 26) { ctx.strokeRect(i, y + 4, 20, h - 10); }
    if (p === 'stars') for (let i = 0; i < 24; i++) { ctx.fillStyle = 'rgba(255,240,190,0.8)'; ctx.beginPath(); ctx.arc(x + rnd() * w, y + rnd() * h, rnd() * 1.4 + 0.4, 0, 7); ctx.fill(); }
    if (p === 'brick') { for (let j = 0, yy = y; yy < y + h; yy += 7, j++) for (let i = x - (j % 2) * 8; i < x + w; i += 16) { ctx.fillStyle = shade(st.wall, 0.1 + (rnd() - 0.5) * 0.15); ctx.fillRect(i + 1, yy + 1, 14, 5); } }
    if (p === 'beam') { ctx.fillStyle = shade(st.wall, 0.2); for (let i = x; i < x + w; i += 40) ctx.fillRect(i, y, 8, h); }
    // wainscot + shadow at floor line
    ctx.fillStyle = shade(st.wall, -0.35); ctx.fillRect(x, y + h - 6, w, 6);
    ctx.fillStyle = 'rgba(214,170,80,0.5)'; ctx.fillRect(x, y + h - 7, w, 1);
    ctx.restore();
    ctx.fillStyle = lg(ctx, 0, y + h, 0, y + h + 14, ['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)']); ctx.fillRect(x, y + h, w, 14);
  }

  // ---------- furniture (drawn centered at 0,0 inside a ~76px box) ----------
  const F = {};
  F.bookcase = (c, r) => {
    shadow(c, 8, 4); c.fillStyle = '#3b2414'; rr(c, -36, -32, 72, 64, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, 0, -32, 0, 32, ['#5a3820', '#2b190d']); rr(c, -33, -29, 66, 58, 3); c.fill();
    const cols = ['#8c2b2b', '#2f5d8c', '#3e7a4a', '#c99a3b', '#6a3d8c', '#b85c2e', '#2b6b6b', '#d4c4a0'];
    for (let s = 0; s < 3; s++) {
      const sy = -27 + s * 19; let bx = -31;
      while (bx < 29) { const bw = 3 + r() * 4, bh = 12 + r() * 4; c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(bx, sy + 16 - bh, bw, bh); c.fillStyle = 'rgba(255,230,160,0.5)'; c.fillRect(bx + bw / 2 - 0.4, sy + 16 - bh + 2, 0.8, 2); bx += bw + 0.6; }
      c.fillStyle = '#6e4628'; c.fillRect(-33, sy + 16, 66, 3);
    }
    c.strokeStyle = 'rgba(255,210,140,0.35)'; c.lineWidth = 1; rr(c, -36, -32, 72, 64, 4); c.stroke();
  };
  F.piano = (c) => {
    shadow(c, 10, 5);
    c.fillStyle = '#0d0d12'; c.beginPath(); c.moveTo(-34, -30); c.lineTo(24, -30); c.bezierCurveTo(40, -30, 38, -6, 26, 4); c.bezierCurveTo(14, 14, 14, 34, -6, 34); c.lineTo(-34, 34); c.closePath(); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -34, -30, 30, 30, ['#3a3a48', '#0b0b10', '#26262f']); c.beginPath(); c.moveTo(-30, -26); c.lineTo(22, -26); c.bezierCurveTo(34, -26, 33, -6, 22, 2); c.bezierCurveTo(11, 10, 11, 30, -6, 30); c.lineTo(-30, 30); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-26, -22); c.lineTo(14, -22); c.stroke();
    c.fillStyle = '#f3efe4'; c.fillRect(-38, -24, 6, 48);
    c.fillStyle = '#111'; for (let k = -22; k < 22; k += 4.5) if (Math.floor((k + 22) / 4.5) % 7 !== 2) c.fillRect(-38, k + 1, 3.4, 2.4);
    c.strokeStyle = '#c9a24a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-31, -26); c.lineTo(-31, 30); c.stroke();
  };
  F.clock = (c, r, t) => {
    shadow(c, 8, 4); c.fillStyle = '#3d2412'; rr(c, -16, -36, 32, 72, 6); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -16, 0, 16, 0, ['#2a170a', '#6e4220', '#2a170a']); rr(c, -14, -34, 28, 68, 5); c.fill();
    c.fillStyle = rg(c, 0, -18, 1, 11, ['#fff8e6', '#e6d3a8']); c.beginPath(); c.arc(0, -18, 10.5, 0, 7); c.fill();
    c.strokeStyle = '#c9a24a'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = '#222'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -18); c.lineTo(0, -25); c.moveTo(0, -18); c.lineTo(5, -16); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.5)'; rr(c, -7, -2, 14, 28, 5); c.fill();
    c.fillStyle = '#d9b45a'; c.beginPath(); c.arc(0, 18, 4.5, 0, 7); c.fill(); c.fillRect(-0.7, 0, 1.4, 16);
  };
  F.fireplace = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#6d6660'; rr(c, -38, -22, 76, 44, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, 0, -22, 0, 22, ['#9a928a', '#5f5852']); rr(c, -36, -20, 72, 40, 3); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.8; for (let i = -30; i < 36; i += 12) { c.beginPath(); c.moveTo(i, -20); c.lineTo(i, 20); c.stroke(); }
    c.fillStyle = '#140c08'; rr(c, -22, -10, 44, 24, 10); c.fill();
    c.fillStyle = '#3a2a20'; c.fillRect(-16, 6, 32, 4);
    c.fillStyle = '#5c3a22'; c.fillRect(-14, 2, 28, 4);
    c.fillStyle = '#c9a24a'; c.fillRect(-38, -24, 76, 3);
  };
  F.armchair = (c, r) => {
    const col = ['#7a1f2e', '#2a4f7a', '#2e6a4a', '#6a2e6a'][Math.floor(r() * 4)];
    shadow(c, 8, 4); c.fillStyle = shade(col, -0.35); rr(c, -26, -26, 52, 52, 12); c.fill(); noShadow(c);
    c.fillStyle = lg(c, 0, -26, 0, 26, [shade(col, 0.15), col]); rr(c, -24, -26, 48, 16, 8); c.fill();
    c.fillStyle = shade(col, -0.1); rr(c, -26, -14, 12, 38, 6); c.fill(); rr(c, 14, -14, 12, 38, 6); c.fill();
    c.fillStyle = rg(c, 0, 2, 2, 22, [shade(col, 0.25), col]); rr(c, -14, -10, 28, 30, 6); c.fill();
    c.fillStyle = 'rgba(214,170,80,0.8)'; for (let i = -20; i <= 20; i += 8) { c.beginPath(); c.arc(i, -19, 1.2, 0, 7); c.fill(); }
  };
  F.bed = (c) => {
    shadow(c, 10, 5); c.fillStyle = '#3d2412'; rr(c, -32, -36, 64, 72, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -30, 0, 30, 0, ['#4b3a78', '#6a58a8', '#4b3a78']); rr(c, -29, -22, 58, 54, 4); c.fill();
    c.strokeStyle = 'rgba(255,220,150,0.35)'; c.lineWidth = 1; for (let i = -22; i < 30; i += 10) { c.beginPath(); c.moveTo(-29, i); c.lineTo(29, i); c.stroke(); }
    c.fillStyle = '#f4efe3'; rr(c, -26, -32, 24, 13, 6); c.fill(); rr(c, 2, -32, 24, 13, 6); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-29, -20, 58, 3);
    c.fillStyle = '#c9a24a'; [[-32, -36], [28, -36], [-32, 32], [28, 32]].forEach(([x, y]) => { c.beginPath(); c.arc(x + 2, y + 2, 3.5, 0, 7); c.fill(); });
    c.strokeStyle = 'rgba(160,30,50,0.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -34); c.quadraticCurveTo(0, -26, 30, -34); c.stroke();
  };
  F.wardrobe = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#2e1b0d'; rr(c, -30, -34, 60, 68, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -28, 0, 28, 0, ['#4a2c16', '#7a4a26', '#4a2c16']); rr(c, -28, -32, 56, 64, 3); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 30); c.stroke();
    c.strokeStyle = 'rgba(255,200,120,0.25)'; rr(c, -24, -27, 20, 52, 3); c.stroke(); rr(c, 4, -27, 20, 52, 3); c.stroke();
    c.fillStyle = '#d9b45a'; c.beginPath(); c.arc(-4, 0, 2.2, 0, 7); c.fill(); c.beginPath(); c.arc(4, 0, 2.2, 0, 7); c.fill();
    c.fillStyle = '#c9a24a'; c.fillRect(-30, -36, 60, 3);
  };
  F.desk = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#3d2412'; rr(c, -36, -22, 72, 44, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -36, -22, 36, 22, ['#6e4220', '#4a2c16']); rr(c, -34, -20, 68, 40, 3); c.fill();
    c.fillStyle = '#2e5a3c'; rr(c, -24, -13, 36, 26, 2); c.fill();
    c.save(); c.rotate(-0.15); c.fillStyle = '#f1e6c8'; c.fillRect(-16, -10, 20, 24); c.strokeStyle = 'rgba(60,40,20,0.5)'; c.lineWidth = 0.6; for (let i = -6; i < 12; i += 3) { c.beginPath(); c.moveTo(-13, i); c.lineTo(1, i); c.stroke(); } c.restore();
    c.fillStyle = '#111'; c.beginPath(); c.arc(22, -8, 4, 0, 7); c.fill(); c.strokeStyle = '#eee'; c.lineWidth = 1; c.beginPath(); c.moveTo(22, -8); c.lineTo(30, -16); c.stroke();
    c.fillStyle = '#f5ecd5'; c.fillRect(20, 6, 6, 9); c.fillStyle = '#c9a24a'; c.fillRect(18, 13, 10, 3);
  };
  F.trunk = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#2f4a6a'; rr(c, -34, -20, 68, 40, 6); c.fill(); noShadow(c);
    c.fillStyle = lg(c, 0, -20, 0, 20, ['#4a6f96', '#253c58']); rr(c, -32, -18, 64, 36, 5); c.fill();
    c.fillStyle = '#6b4a2a'; c.fillRect(-20, -20, 7, 40); c.fillRect(13, -20, 7, 40);
    c.fillStyle = '#d9b45a'; [[-32, -18], [26, -18], [-32, 12], [26, 12]].forEach(([x, y]) => { c.fillRect(x, y, 6, 6); });
    c.fillStyle = '#d9b45a'; rr(c, -5, -4, 10, 9, 2); c.fill(); c.fillStyle = '#222'; c.fillRect(-1, -1, 2, 4);
  };
  F.barrel = (c) => {
    const one = (x, y, r) => { shadow(c, 6, 3); c.fillStyle = '#4a2c16'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); noShadow(c); c.fillStyle = rg(c, x - r * 0.3, y - r * 0.3, 1, r, ['#a06a3a', '#5e3a1c']); c.beginPath(); c.arc(x, y, r - 1.5, 0, 7); c.fill(); c.strokeStyle = '#2a2a2a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r - 3, 0, 7); c.stroke(); c.lineWidth = 1; c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.stroke(); c.fillStyle = '#222'; c.beginPath(); c.arc(x + r * 0.25, y, 1.8, 0, 7); c.fill(); };
    one(-14, -12, 17); one(16, -8, 15); one(0, 18, 16);
  };
  F.mirror = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#8a6a22'; c.beginPath(); c.ellipse(0, 0, 24, 33, 0, 0, 7); c.fill(); noShadow(c);
    c.strokeStyle = lg(c, -24, -33, 24, 33, ['#f7dc8a', '#9a7420', '#f2d27a']); c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 21, 30, 0, 0, 7); c.stroke();
    c.fillStyle = lg(c, -18, -26, 18, 26, ['#cfe4f0', '#6c8aa0', '#2c3f52', '#9fbfd2']); c.beginPath(); c.ellipse(0, 0, 18, 27, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(-7, -10, 3, 12, 0.4, 0, 7); c.fill();
    c.fillStyle = '#f2d27a'; c.beginPath(); c.arc(0, -34, 4, 0, 7); c.fill();
  };
  F.armor = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#3a3a40'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); noShadow(c);
    c.fillStyle = rg(c, -6, -6, 2, 26, ['#e8ecf2', '#9aa2ae', '#4c525c']); c.beginPath(); c.ellipse(0, 4, 24, 16, 0, 0, 7); c.fill();
    c.fillStyle = rg(c, -4, -10, 1, 13, ['#ffffff', '#b9c0ca', '#5a606a']); c.beginPath(); c.arc(0, -6, 12, 0, 7); c.fill();
    c.fillStyle = '#111'; c.fillRect(-7, -8, 14, 2.4);
    c.fillStyle = '#a81e2a'; c.beginPath(); c.moveTo(0, -18); c.bezierCurveTo(10, -30, 22, -26, 18, -14); c.bezierCurveTo(12, -20, 6, -18, 0, -14); c.fill();
    c.strokeStyle = '#ccd2da'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(24, -26); c.lineTo(24, 30); c.stroke(); c.fillStyle = '#dfe4ea'; c.beginPath(); c.moveTo(24, -34); c.lineTo(29, -24); c.lineTo(19, -24); c.fill();
  };
  F.painting = (c, r) => {
    shadow(c, 8, 4); c.fillStyle = '#7a5a18'; c.fillRect(-28, -34, 56, 68); noShadow(c);
    c.strokeStyle = lg(c, -28, -34, 28, 34, ['#f7dc8a', '#8a6418', '#f2d27a', '#8a6418']); c.lineWidth = 6; c.strokeRect(-25, -31, 50, 62);
    const bg = ['#2c3b2a', '#3a2433', '#22304a'][Math.floor(r() * 3)];
    c.fillStyle = rg(c, 0, -6, 4, 36, [shade(bg, 0.3), bg]); c.fillRect(-22, -28, 44, 56);
    c.fillStyle = '#e8c9a8'; c.beginPath(); c.ellipse(0, -8, 7, 9, 0, 0, 7); c.fill();
    c.fillStyle = '#3a2412'; c.beginPath(); c.ellipse(0, -14, 8, 5, 0, Math.PI, 0); c.fill();
    c.fillStyle = '#5a1e2a'; c.beginPath(); c.moveTo(-15, 28); c.quadraticCurveTo(-14, 2, 0, 2); c.quadraticCurveTo(14, 2, 15, 28); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(-2.6, -9, 0.9, 0, 7); c.arc(2.6, -9, 0.9, 0, 7); c.fill();
  };
  F.globe = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#4a2c16'; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fill(); noShadow(c);
    c.strokeStyle = '#c9a24a'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.stroke();
    c.fillStyle = rg(c, -7, -7, 2, 22, ['#9fd0ea', '#3a78a8', '#1b3f63']); c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill();
    c.fillStyle = '#c7b06a'; c.beginPath(); c.ellipse(-6, -4, 7, 10, 0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(8, 7, 5, 6, -0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(6, -11, 4, 3, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 0.7; c.beginPath(); c.ellipse(0, 0, 20, 7, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(0, 0, 8, 20, 0, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-8, -9, 5, 3, -0.6, 0, 7); c.fill();
  };
  F.crates = (c, r) => {
    const one = (x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); shadow(c, 6, 3); c.fillStyle = '#6a4a26'; c.fillRect(-s / 2, -s / 2, s, s); noShadow(c); c.fillStyle = lg(c, -s / 2, -s / 2, s / 2, s / 2, ['#b88a50', '#7a5428']); c.fillRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4); c.strokeStyle = '#4a3016'; c.lineWidth = 2; c.strokeRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4); c.beginPath(); c.moveTo(-s / 2 + 3, -s / 2 + 3); c.lineTo(s / 2 - 3, s / 2 - 3); c.stroke(); c.fillStyle = 'rgba(40,20,0,0.5)'; c.font = 'bold 7px Georgia'; c.textAlign = 'center'; c.fillText('FRAGILE', 0, s / 2 - 6); c.restore(); };
    one(-12, 8, 30, 0.08); one(14, 10, 26, -0.12); one(0, -16, 28, 0.2);
  };
  F.statue = (c) => {
    shadow(c, 8, 4); c.fillStyle = '#8b867c'; rr(c, -22, -22, 44, 44, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, -22, -22, 22, 22, ['#d7d2c6', '#9c968a']); rr(c, -20, -20, 40, 40, 3); c.fill();
    c.fillStyle = rg(c, -4, -4, 1, 18, ['#ffffff', '#d4cfc4', '#8e887c']); c.beginPath(); c.ellipse(0, 4, 15, 11, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(0, -6, 10, 0, 7); c.fill();
    c.strokeStyle = 'rgba(80,90,60,0.6)'; c.lineWidth = 2; c.beginPath(); c.arc(0, -9, 9, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  };
  const FIRE_OBJ = { fireplace: true };

  // ---------- room interior cache ----------
  const ROOM_SLOTS = [[62, 70], [178, 70], [178, 174], [62, 174]];
  function objectSlots(n) { return n === 2 ? [ROOM_SLOTS[0], ROOM_SLOTS[2]] : ROOM_SLOTS.slice(0, n); }
  const cache = {};
  function roomCanvas(tileIdx, tile, scale) {
    const key = tileIdx + '@' + scale;
    if (cache[key]) return cache[key];
    const cv = document.createElement('canvas'); cv.width = C * scale; cv.height = C * scale;
    const ctx = cv.getContext('2d'); ctx.scale(scale, scale);
    const st = STYLES[tile.style]; const rnd = srand(tileIdx * 977 + 13);
    floorArt(ctx, st, rnd, 0, 0, C, C);
    wallBand(ctx, st, rnd, W, W, C - 2 * W, 26);
    if (st.rug) rugArt(ctx, st.rug, C / 2, C / 2 + 10, 116, 86);
    // ambient occlusion around the edges
    ctx.fillStyle = rg(ctx, C / 2, C / 2 + 10, C * 0.25, C * 0.75, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']); ctx.fillRect(0, 0, C, C);
    tile.objects.forEach((o, i) => {
      const [x, y] = objectSlots(tile.objects.length)[i];
      ctx.save(); ctx.translate(x, y); F[o](ctx, srand(tileIdx * 31 + i)); ctx.restore();
    });
    cache[key] = cv; return cv;
  }

  // floor only (no wall band, no furniture): the 3D view builds walls and furniture as models
  function floorCanvas(tileIdx, tile, px) {
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const ctx = cv.getContext('2d'); ctx.scale(px / C, px / C);
    const st = STYLES[tile.style]; const rnd = srand(tileIdx * 977 + 13);
    floorArt(ctx, st, rnd, 0, 0, C, C);
    if (st.rug) rugArt(ctx, st.rug, C / 2, C / 2 + 10, 116, 86);
    ctx.fillStyle = rg(ctx, C / 2, C / 2 + 10, C * 0.3, C * 0.72, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.28)']); ctx.fillRect(0, 0, C, C);
    return cv;
  }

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

  // ---------- chest ----------
  function drawChest(c, x, y, s, opts) {
    opts = opts || {};
    c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
    shadow(c, 8, 4);
    c.fillStyle = '#4a2a12'; rr(c, -20, -12, 40, 26, 4); c.fill(); noShadow(c);
    c.fillStyle = lg(c, 0, -14, 0, 14, ['#a8692c', '#6a3e18']); rr(c, -19, -11, 38, 24, 3); c.fill();
    c.fillStyle = lg(c, 0, -20, 0, -4, ['#c47e38', '#7e4a1c']); c.beginPath(); c.moveTo(-19, -4); c.lineTo(-19, -12); c.quadraticCurveTo(0, -24, 19, -12); c.lineTo(19, -4); c.closePath(); c.fill();
    c.fillStyle = lg(c, -20, 0, 20, 0, ['#f7dc8a', '#a8801e', '#f7dc8a']);
    c.fillRect(-14, -16, 4, 29); c.fillRect(10, -16, 4, 29); c.fillRect(-19, -5, 38, 3);
    c.fillStyle = '#f7dc8a'; rr(c, -4, -6, 8, 9, 2); c.fill(); c.fillStyle = '#2a1a0a'; c.beginPath(); c.arc(0, -3, 1.5, 0, 7); c.fill(); c.fillRect(-0.7, -3, 1.4, 4);
    if (opts.ribbon) { c.fillStyle = opts.ribbon; c.beginPath(); c.moveTo(14, -18); c.lineTo(24, -22); c.lineTo(22, -14); c.closePath(); c.fill(); }
    if (opts.label != null) { c.fillStyle = 'rgba(15,10,25,0.85)'; c.beginPath(); c.arc(18, 10, 8, 0, 7); c.fill(); c.strokeStyle = '#f2d27a'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#f7e6b0'; c.font = 'bold 10px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(opts.label, 18, 10.5); }
    c.restore();
  }

  function drawKey(c, x, y, s, n) {
    c.save(); c.translate(x, y); c.scale(s / 40, s / 40); c.rotate(-0.6);
    c.strokeStyle = lg(c, -20, 0, 20, 0, ['#fff0b0', '#b88a2a', '#ffe49a']); c.lineWidth = 4;
    c.beginPath(); c.arc(-10, 0, 8, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-2, 0); c.lineTo(20, 0); c.moveTo(14, 0); c.lineTo(14, 6); c.moveTo(19, 0); c.lineTo(19, 5); c.stroke();
    c.restore();
  }

  // card art: furniture/special/clue drawn to a small canvas
  const cardCache = {};
  function cardArt(kind, sub, px) {
    const key = kind + ':' + sub + ':' + px;
    if (cardCache[key]) return cardCache[key];
    const cv = document.createElement('canvas'); cv.width = px; cv.height = px; const c = cv.getContext('2d');
    c.translate(px / 2, px / 2); c.scale(px / 90, px / 90);
    if (kind === 'o') F[sub](c, srand(sub.length * 17));
    else if (kind === 'pet') drawPet(c, sub, 0, 4, 28, '#2a2340');
    else if (kind === 'chest') drawChest(c, 0, 4, 56);
    else if (kind === 'key') drawKey(c, 0, 0, 70);
    cardCache[key] = cv.toDataURL(); return cardCache[key];
  }

  root.MMArt = { C, W, STYLES, F, FIRE_OBJ, objectSlots, roomCanvas, floorCanvas, drawPet, drawChest, drawKey, cardArt, rr, lg, rg, shade, srand, shadow, noShadow, PET_LOOK };
})(typeof window !== 'undefined' ? window : globalThis);
