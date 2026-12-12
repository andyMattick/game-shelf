/* ---------------------------------------------------------------------------
 * clay.js — a tiny "claymation" drawing kit for the 2D canvas.
 * Soft rounded shapes, chunky drop shadows, thumbprint texture, and stop-motion
 * jitter (positions snap to 8 frames per second). No gradients, no images: every
 * shape is a few fills, so it is cheap and easy to port (Unity: replace with a
 * clay sprite sheet / material; these functions document the look).
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const K = {}; // the Clay kit (filled at the end)
  const TAU = Math.PI * 2;
  const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  let calm = false;

  function hsl2hex(h, s, l) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; const x = (v) => Math.round(v * 255).toString(16).padStart(2, '0'); return '#' + x(f(0)) + x(f(8)) + x(f(4)); }
  function shade(hex, k) { // k in -1..1: toward black / white (accepts #rrggbb or hsl(h,s%,l%))
    if (hex.charCodeAt(0) === 104) { const m = /hsl\(([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%\)/.exec(hex); hex = m ? hsl2hex(+m[1], +m[2] / 100, +m[3] / 100) : '#888888'; }
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = k < 0 ? 0 : 255, a = Math.abs(k);
    r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }

  // Stop-motion jitter: a value that changes 8 times a second.
  function jit(seed, now, amp) { if (calm) return 0; return (hash(seed * 131 + Math.floor(now * 8) * 7919) - 0.5) * 2 * amp; }
  const tq = (now) => (calm ? 0 : Math.floor(now * 8) / 8); // quantised time for stop-motion animation

  // A lump of clay: shadow, base, belly shade, highlight, thumbprints.
  function blob(c, x, y, w, h, r, color, opt) {
    opt = opt || {};
    if (opt.shadow !== false) { c.fillStyle = 'rgba(25,8,35,.30)'; rr(c, x + 1.5, y + 3, w, h, r); c.fill(); }
    c.fillStyle = color; rr(c, x, y, w, h, r); c.fill();
    c.save(); rr(c, x, y, w, h, r); c.clip();
    if (h < w * 1.8) { c.fillStyle = shade(color, -0.22); c.globalAlpha = 0.55; ell(c, x + w * 0.5, y + h * 1.05, w * 0.62, h * 0.38); c.fill(); } // belly shade (squat shapes only)
    c.globalAlpha = 1;
    c.globalAlpha = 0.32; c.fillStyle = shade(color, 0.6); ell(c, x + w * 0.34, y + Math.min(h * 0.2, w * 0.2), w * 0.3, Math.min(h * 0.13, w * 0.1), -0.25); c.fill(); // soft highlight
    if (w >= 22 && h >= 22 && opt.prints !== false) { // thumbprint ridges
      const seed = Math.floor(x * 7 + y * 13 + w * 3 + 1);
      c.lineWidth = 1; c.lineCap = 'round';
      for (let i = 0; i < Math.min(7, Math.floor(w * h / 500) + 1); i++) {
        const px = x + 4 + hash(seed + i) * (w - 8), py = y + 4 + hash(seed + i + 40) * (h - 8), pr = 2 + hash(seed + i + 80) * 3.5;
        c.strokeStyle = i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(40,10,30,.10)';
        c.beginPath(); c.arc(px, py, pr, hash(seed + i) * 6, hash(seed + i) * 6 + 3.2); c.stroke();
        c.beginPath(); c.arc(px, py, pr * 0.55, hash(seed + i) * 6 + 0.4, hash(seed + i) * 6 + 3); c.stroke();
      }
    }
    c.restore();
  }

  // ---- bowling lane (static parts cached in an offscreen canvas; pins and ball are drawn live)
  const laneCache = {};
  function laneStatic(c, w, h, df) {
    blob(c, 0, 0, w, h, Math.min(14, w / 5), '#8a4f86');                       // frame
    const gw = Math.max(5, w * 0.13);
    for (const gx of [5, w - 5 - gw]) { c.fillStyle = '#3d2352'; rr(c, gx, 10, gw, h - 18, gw / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.10)'; rr(c, gx + (gx < w / 2 ? gw * 0.55 : 1), 14, gw * 0.35, h - 26, 2); c.fill(); }
    const sx = 5 + gw + 2, sw = w - 2 * sx;
    blob(c, sx, 8, sw, h - 14, 7, '#f4c27a', { shadow: false, prints: false });   // honey-coloured boards
    const n = 7;
    for (let i = 0; i < n; i++) { const bx = sx + i * sw / n; c.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(150,80,10,.08)'; c.fillRect(bx, 12, sw / n, h - 22); }
    c.strokeStyle = '#d99a52'; c.lineWidth = 1.8; c.lineCap = 'round';
    for (let i = 1; i < n; i++) { const bx = sx + i * sw / n; c.beginPath(); c.moveTo(bx, 16 + h * df); c.lineTo(bx + (hash(i) - 0.5) * 1.5, h - 14); c.stroke(); }
    c.strokeStyle = 'rgba(160,90,20,.22)'; c.lineWidth = 1;                         // wood grain squiggles
    for (let i = 0; i < 26; i++) { const gx = sx + 3 + hash(i + 300) * (sw - 6), gy = 16 + h * df + hash(i + 400) * (h * (1 - df) - 40); c.beginPath(); c.moveTo(gx, gy); c.quadraticCurveTo(gx + 2.5, gy + 4, gx - 1, gy + 8); c.stroke(); }
    blob(c, sx, 8, sw, h * df, 7, '#a2638f', { shadow: false });                    // pin deck
    c.fillStyle = '#2a1938'; rr(c, sx + 2, 9, sw - 4, 7, 3); c.fill();             // pit
    c.fillStyle = '#fff3d6'; rr(c, sx, h - 36, sw, 3.2, 1.6); c.fill();            // foul line
    c.fillStyle = '#e2a158';                                                         // arrows
    for (let i = 0; i < 5; i++) { const ax = sx + sw * (0.18 + i * 0.16), ay = h * 0.58 + Math.abs(i - 2) * 5; c.beginPath(); c.moveTo(ax, ay - 5); c.lineTo(ax + 2.6, ay + 2.5); c.lineTo(ax - 2.6, ay + 2.5); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.35)';                                           // approach dots
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(sx + sw * (0.12 + i * 0.126), h - 22, 1.3, 0, TAU); c.fill(); }
    return { sx, sw, deckH: h * df };
  }
  function laneSprite(w, h, df) {
    const key = w + 'x' + h + ':' + df; if (laneCache[key]) return laneCache[key];
    const S = 2, cv = root.document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
    const c = cv.getContext('2d'); c.scale(S, S); const info = laneStatic(c, w, h, df);
    return (laneCache[key] = { cv, info });
  }
  // Draw the cached lane centred at (cx, cy). Stop-motion wobble keeps it alive.
  function lane(c, cx, cy, w, h, df, now, seed) {
    const sp = laneSprite(w, h, df);
    c.save(); c.translate(cx + jit(seed, now, 0.6), cy + jit(seed + 1, now, 0.6)); c.rotate(jit(seed + 2, now, 0.004));
    c.drawImage(sp.cv, -w / 2, -h / 2, w, h); c.restore();
    return sp.info;
  }

  // ---- a clay bowling pin; (x,y) is its centre, s its size (~body half-width * 1.8)
  function pin(c, x, y, s, o) {
    o = o || {}; if (K.watch) K.watch('pin', c, x, y, o); c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.sc !== undefined && o.sc !== 1) c.scale(o.sc, o.sc); if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    c.fillStyle = 'rgba(25,8,35,.28)'; ell(c, s * 0.2, s * 1.05, s * 0.62, s * 0.24); c.fill();
    c.fillStyle = '#fff0d2'; ell(c, 0, s * 0.35, s * 0.58, s * 0.88); c.fill();          // body
    ell(c, 0, -s * 0.38, s * 0.32, s * 0.42); c.fill();                                   // neck
    c.beginPath(); c.arc(0, -s * 0.88, s * 0.36, 0, TAU); c.fill();                       // head
    c.fillStyle = 'rgba(150,80,30,.20)'; ell(c, s * 0.22, s * 0.4, s * 0.3, s * 0.72); c.fill();
    c.fillStyle = '#d9483b'; rr(c, -s * 0.36, -s * 0.62, s * 0.72, s * 0.15, s * 0.07); c.fill(); rr(c, -s * 0.34, -s * 0.38, s * 0.68, s * 0.13, s * 0.06); c.fill();
    c.fillStyle = 'rgba(255,255,255,.65)'; ell(c, -s * 0.22, s * 0.12, s * 0.1, s * 0.34, 0.05); c.fill();
    c.restore();
  }

  // ---- a clay bowling ball
  function ball(c, x, y, r, color, now, seed, rot) {
    const col = color || '#3b6fd4'; c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(25,8,35,.30)'; ell(c, r * 0.35, r * 1.05, r * 0.95, r * 0.34); c.fill();
    c.fillStyle = shade(col, -0.3); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(-r * 0.1, -r * 0.1, r * 0.86, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, -r * 0.38, -r * 0.42, r * 0.3, r * 0.16, -0.6); c.fill();
    if (rot) { c.strokeStyle = shade(col, 0.4); c.lineWidth = Math.max(0.8, r * 0.16); c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 0.62, rot, rot + 1.5); c.stroke(); c.rotate(rot); }
    c.fillStyle = shade(col, -0.65); for (const [hx, hy] of [[0.12, -0.22], [0.42, 0.02], [0.14, 0.26]]) { c.beginPath(); c.arc(r * hx, r * hy, r * 0.12, 0, TAU); c.fill(); }
    c.restore();
  }

  // ---- string of party lights
  function lights(c, w, y, now) {
    const cols = ['#ff7b6b', '#ffd166', '#7bd88f', '#6ec6ff', '#c792ff'];
    c.strokeStyle = 'rgba(20,8,30,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y);
    for (let i = 0; i <= 12; i++) c.lineTo(i * w / 12, y + Math.sin(i / 12 * Math.PI) * 14); c.stroke();
    for (let i = 1; i < 12; i++) {
      const bx = i * w / 12, by = y + Math.sin(i / 12 * Math.PI) * 14 + 5 + jit(i, now, 0.7), col = cols[i % 5];
      c.fillStyle = shade(col, -0.25); c.beginPath(); c.arc(bx, by, 4.6, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(bx - 0.5, by - 0.6, 3.8, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(bx - 1.4, by - 1.6, 1.2, 0, TAU); c.fill();
    }
  }

  // ---- a clay person. (x,y) = feet. o: scale, shirt, trim, skin, hat ('cap'|'tuft'|'bald'), mustache, pose, now, seed, look (-1..1), tag
  function person(c, x, y, o) {
    const sc = o.scale || 1, now = o.now || 0, seed = o.seed || 1, pose = o.pose || 'idle', t = tq(now);
    const shirt = o.shirt || '#d94f4f', trim = o.trim || '#fff0d2', skin = o.skin || '#f0b192', pants = o.pants || '#3b3f6b';
    const bob = calm ? 0 : (pose === 'cheer' ? -Math.abs(Math.sin(t * 7)) * 6 : pose === 'sad' ? Math.sin(t * 2) * 0.8 : Math.sin(t * 3 + seed) * 1.6);
    const sway = calm ? 0 : (pose === 'idle' ? Math.sin(t * 2 + seed) * 1.5 : 0);
    c.save(); c.translate(x + jit(seed, now, 0.7) + sway, y + jit(seed + 5, now, 0.7)); c.scale(sc * (o.flip ? -1 : 1), sc);
    c.fillStyle = 'rgba(25,8,35,.28)'; ell(c, 2, 2, 36, 8); c.fill();                       // ground shadow
    c.translate(0, bob);
    // legs + shoes
    blob(c, -20, -34, 16, 32, 7, pants, { prints: false }); blob(c, 4, -34, 16, 32, 7, pants, { prints: false });
    blob(c, -25, -9, 24, 12, 6, '#d9483b', { prints: false }); blob(c, 1, -9, 24, 12, 6, '#d9483b', { prints: false });
    // arms (behind torso for idle, raised for cheer)
    const arm = (sx, dir) => {
      let hx, hy;
      if (pose === 'cheer') { hx = sx + dir * 14; hy = -104 - Math.abs(Math.sin(t * 7 + dir)) * 6; }
      else if (pose === 'sad') { hx = sx * 0.62; hy = -84; }
      else if (pose === 'smug') { hx = dir > 0 ? sx + 10 : sx * 0.5; hy = dir > 0 ? -48 : -36; }
      else if (pose === 'throw') { hx = dir > 0 ? sx + 22 : sx + 6; hy = dir > 0 ? -62 : -42; }
      else { hx = sx + dir * 9; hy = -38; }
      c.strokeStyle = shade(shirt, -0.25); c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, -62); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = shirt; c.lineWidth = 13; c.beginPath(); c.moveTo(sx, -62); c.lineTo((sx + hx) / 2, (-62 + hy) / 2); c.stroke();
      c.fillStyle = skin; c.beginPath(); c.arc(hx, hy, 8, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(hx - 2, hy - 2, 2.6, 0, TAU); c.fill();
    };
    arm(-30, -1); arm(30, 1);
    // torso
    blob(c, -32, -78, 64, 54, 24, shirt);
    c.fillStyle = trim; rr(c, -32, -62, 64, 7, 3); c.fill(); rr(c, -32, -50, 64, 7, 3); c.fill();   // stripes
    c.fillStyle = shade(shirt, 0.35); for (const bx of [-0, 0]) { c.beginPath(); c.arc(bx, -34, 2.4, 0, TAU); c.fill(); }
    if (o.tag) { c.fillStyle = trim; rr(c, 6, -73, 22, 9, 3); c.fill(); c.fillStyle = shade(shirt, -0.3); c.font = 'bold 7px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(o.tag, 17, -66); }
    // head
    const hy0 = -102;
    c.fillStyle = skin; for (const ex of [-25, 25]) { c.beginPath(); c.arc(ex, hy0 + 4, 7, 0, TAU); c.fill(); }
    blob(c, -26, hy0 - 24, 52, 50, 24, skin, { prints: true });
    c.fillStyle = shade(skin, -0.12); c.beginPath(); c.arc(0, hy0 + 6, 6.2, 0, TAU); c.fill(); c.fillStyle = shade(skin, 0.3); c.beginPath(); c.arc(-1.4, hy0 + 4.4, 2, 0, TAU); c.fill(); // nose
    const lk = (o.look || 0) * 2.4;
    for (const ex of [-10, 10]) { c.fillStyle = '#fffdf6'; ell(c, ex, hy0 - 4, 7, pose === 'sad' ? 9 : 8); c.fill(); c.fillStyle = '#2a1830'; c.beginPath(); c.arc(ex + lk, hy0 - 3 + (pose === 'sad' ? 2 : 0), 3.2, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + lk - 1, hy0 - 4.4, 1, 0, TAU); c.fill(); }
    c.strokeStyle = '#3a2418'; c.lineWidth = 3; c.lineCap = 'round';
    const br = (ex, dy, tilt) => { c.beginPath(); c.moveTo(ex - 6, hy0 - 15 + dy + tilt); c.lineTo(ex + 6, hy0 - 15 + dy - tilt); c.stroke(); };
    if (pose === 'cheer') { br(-10, -3, 1); br(10, -3, -1); } else if (pose === 'sad') { br(-10, 0, -3); br(10, 0, 3); } else if (pose === 'smug') { br(-10, 1, 0); br(10, -4, -1.5); } else { br(-10, 0, 0.5); br(10, 0, -0.5); }
    if (o.mustache) { c.fillStyle = '#4a2c1d'; ell(c, -7, hy0 + 12, 9, 5, 0.25); c.fill(); ell(c, 7, hy0 + 12, 9, 5, -0.25); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; ell(c, -9, hy0 + 10.5, 4, 1.4, 0.25); c.fill(); }
    c.strokeStyle = '#7a2e2e'; c.fillStyle = '#7a2e2e'; c.lineWidth = 2.6;
    if (pose === 'cheer') { ell(c, 0, hy0 + 19, 8, 6); c.fill(); c.fillStyle = '#ff8fa3'; ell(c, 0, hy0 + 21.5, 4.5, 2.6); c.fill(); }
    else if (pose === 'sad') { c.beginPath(); c.arc(0, hy0 + 25, 8, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else if (pose === 'smug') { c.beginPath(); c.moveTo(-7, hy0 + 20); c.quadraticCurveTo(2, hy0 + 25, 9, hy0 + 17); c.stroke(); }
    else { c.beginPath(); c.arc(0, hy0 + 14, 9, 0.25, Math.PI - 0.25); c.stroke(); }
    // hat / hair
    if (o.hat === 'cap') { blob(c, -27, hy0 - 32, 54, 22, 11, '#2f5fb8', { prints: false }); blob(c, -4, hy0 - 15, 34, 8, 4, '#2f5fb8', { prints: false }); c.fillStyle = '#fff0d2'; c.beginPath(); c.arc(0, hy0 - 25, 3, 0, TAU); c.fill(); }
    else if (o.hat === 'tuft') { c.fillStyle = '#5a341f'; for (const [tx, ty, tr] of [[-12, -27, 8], [0, -31, 9], [12, -27, 8]]) { c.beginPath(); c.arc(tx, hy0 + ty, tr, 0, TAU); c.fill(); } }
    c.restore();
  }

  // ---- a chunky clay tablet to hold text
  function tablet(c, x, y, w, h, color) { blob(c, x, y, w, h, 12, color || '#5a3a6e'); }

  // =====================================================================================
  // BOWLING KIT: a back-view clay bowler, a small pin-physics simulation, ball trail/spin,
  // pinsetter sweep bar, ball return hood, confetti / sparkles / POW bursts.
  // =====================================================================================
  const PALETTE = ['#ff6b6b', '#ffd23f', '#4ecdc4', '#7b8cff', '#ff9ff3', '#8ce36f', '#ff9f43'];
  const sm = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const hs = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  // pin deck coordinates (units): x across the lane, y toward the bowler (head pin = [0,21], back row y = 0)
  const PIN_POS = [[-12, 0], [-4, 0], [4, 0], [12, 0], [-8, 7], [0, 7], [8, 7], [-4, 14], [4, 14], [0, 21]];
  // pins are removed from the END of this list first: head pin, second row, third row, then the back row (corners survive longest)
  const PIN_KEEP = [0, 3, 1, 2, 4, 6, 5, 8, 7, 9];

  function puff(c, x, y, r, t, seed) { // a ring of dust lumps that grows and fades; t = seconds since it began
    if (t < 0 || t > 0.9) return; const k = t / 0.9; c.save(); c.globalAlpha = (1 - k) * 0.75;
    for (let i = 0; i < 6; i++) { const a = hash(seed + i) * TAU, d = r * (0.3 + k * 1.1) * (0.7 + hash(seed + i + 9) * 0.5); c.fillStyle = i % 2 ? '#f3e2c0' : '#e0c79a'; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - k * r * 0.4, Math.max(0.3, r * (0.34 - k * 0.14)), 0, TAU); c.fill(); }
    c.restore();
  }
  function sparkle(c, x, y, r, t, col) {
    const k = 0.5 + 0.5 * Math.sin(t * 14), R = r * (0.35 + 0.65 * k); c.fillStyle = col || '#fff6b0'; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? R * 0.28 : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath(); c.fill();
  }
  function burst(c, x, y, r, t, seed) { // clay "POW" star
    if (t < 0 || t > 0.5) return; const k = t / 0.5, R = r * (0.5 + sm(k * 2) * 0.7) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 * 0.6 : 1);
    c.save(); c.translate(x, y); c.rotate(hash(seed) * 6);
    for (const [col, m] of [['#ff7b3a', 1], ['#ffd23f', 0.78], ['#fff6c8', 0.45]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = (i % 2 ? 0.55 : 1) * R * m * (0.9 + hash(seed + i) * 0.2); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); }
    c.restore();
  }
  // ballistic clay confetti; stateless (t = seconds since it started)
  function confetti(c, x, y, t, seed, n, spread, sz) {
    if (t < 0 || t > 2.4) return; sz = sz || 1;
    for (let i = 0; i < n; i++) {
      const h1 = hash(seed + i * 5), h2 = hash(seed + i * 5 + 1), h3 = hash(seed + i * 5 + 2), a = -Math.PI / 2 + (h1 - 0.5) * spread, sp = (60 + h2 * 110) * sz;
      const px = x + Math.cos(a) * sp * t * 0.9 + Math.sin(t * 5 + h3 * 9) * 3 * sz, py = y + Math.sin(a) * sp * t + 0.5 * 190 * sz * t * t;
      const al = t < 1.8 ? 1 : 1 - (t - 1.8) / 0.6; if (al <= 0) continue;
      c.save(); c.globalAlpha = al; c.translate(px, py); c.rotate(h3 * 6 + t * (3 + h2 * 8));
      const col = PALETTE[Math.floor(h1 * 97) % 7], s2 = (2.0 + h3 * 1.6) * sz;
      c.fillStyle = shade(col, -0.3);
      if (i % 3 === 0) { c.beginPath(); c.arc(0.6, 0.8, s2, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(0, 0, s2, 0, TAU); c.fill(); }
      else { rr(c, -s2 * 1.1 + 0.5, -s2 * 0.6 + 0.8, s2 * 2.2, s2 * 1.2, s2 * 0.5); c.fill(); c.fillStyle = col; rr(c, -s2 * 1.1, -s2 * 0.6, s2 * 2.2, s2 * 1.2, s2 * 0.5); c.fill(); }
      c.restore();
    }
  }
  // chunky clay lettering that pops in with a bounce
  function shout(c, text, x, y, t, size, col) {
    if (t < 0 || t > 1.8) return; const pop = t < 0.25 ? 1 + 0.35 * Math.sin(t / 0.25 * Math.PI) : 1, al = t > 1.4 ? 1 - (t - 1.4) / 0.4 : 1;
    c.save(); c.globalAlpha = al; c.translate(x, y - Math.min(t, 1) * size * 0.4); c.rotate(-0.06 + jit(size, t + 3, 0.02)); c.scale(pop, pop);
    c.font = 'bold ' + size + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(25,8,35,.55)'; c.lineWidth = size * 0.34; c.strokeText(text, size * 0.05, size * 0.12);
    c.strokeStyle = '#3a1c4c'; c.lineWidth = size * 0.28; c.strokeText(text, 0, 0);
    c.fillStyle = col || '#ffd23f'; c.fillText(text, 0, 0);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.save(); c.beginPath(); c.rect(-size * 3, -size * 0.8, size * 6, size * 0.4); c.clip(); c.fillText(text, 0, 0); c.restore();
    c.restore();
  }

  // ---- ball path in lane pixels: o = { sx, sy, ex, ey, hook } or { sx, sy, gx, ey } (gutter ball)
  function ballAt(p, o) {
    p = clamp01(p);
    const x = o.gx !== undefined ? lerp(o.sx, o.gx, sm(p * 1.15)) : lerp(o.sx, o.ex, Math.pow(p, 1.6)) + o.hook * Math.sin(Math.PI * p);
    return { x, y: lerp(o.sy, o.ey, p) };
  }
  function trail(c, o, p, r, now) { // oily sheen + dust kicked up behind a rolling ball
    for (let i = 7; i >= 1; i--) {
      const q = p - i * 0.03; if (q < 0) continue; const b = ballAt(q, o), k = 1 - i / 8;
      c.fillStyle = 'rgba(255,255,255,' + (0.22 * k).toFixed(3) + ')'; ell(c, b.x, b.y + r * 0.35, r * (0.62 + 0.1 * k), r * 0.5); c.fill();
      if (i % 2) { const sd = (hash(i * 7 + Math.floor(o.sx)) - 0.5) * 2; c.fillStyle = 'rgba(214,170,110,' + (0.55 * k).toFixed(3) + ')'; c.beginPath(); c.arc(b.x + sd * r * 1.1, b.y + r * 0.6 + jit(i, now, 0.8), Math.max(0.3, r * 0.22 * k + 0.4), 0, TAU); c.fill(); }
    }
  }

  // ---- pin physics: a tiny deterministic simulation, run once per roll and cached
  const planCache = {}; let planN = 0;
  function pinPlan(key, pins, K, aimX, edge) {
    if (planCache[key]) return planCache[key];
    if (planN > 150) { for (const q in planCache) delete planCache[q]; planN = 0; }
    planN++;
    const seed = hs(key), R = 2.6, DT = 1 / 60, STEPS = 100;
    const P = pins.map((p, i) => ({ k: p.k, i, x: p.x, y: p.y, vx: 0, vy: 0, rot: 0, w: 0, tA: -1, tgt: 0, sp: 0, ox: 0, oy: 0, ovx: 0, ovy: 0, wob: 0, wt: 0, dead: -1, gut: false, inK: K.indexOf(p.k) >= 0 }));
    let sx = 0, n = 0; for (const p of P) if (p.inK) { sx += p.x; n++; }
    const endX = n ? Math.max(-9, Math.min(9, sx / n)) : aimX;
    const activate = (p, dx, dy, speed, t) => {
      const h1 = hash(seed + p.i * 11), h2 = hash(seed + p.i * 11 + 3);
      p.tA = t; p.sp = speed; p.vx = dx * speed * 1.0 + (h1 - 0.5) * 22; p.vy = Math.min(-3, dy * speed * 0.4 - 7 - h2 * 12); p.w = (h1 - 0.5) * 30; p.tgt = Math.atan2(p.vx, -p.vy);
    };
    const frames = [];
    for (let s = 0; s <= STEPS; s++) {
      const t = s * DT, bY = 24 - 55 * t, bX = aimX + (endX - aimX) * clamp01((24 - bY) / 26);
      for (const p of P) {
        if (p.dead >= 0) continue; const dx = p.x - bX, dy = p.y - bY, d = Math.hypot(dx, dy) || 0.01;
        if (d < R + 3.2) { if (p.inK && p.tA < 0) activate(p, dx / d, dy / d, 44 + 20 * hash(seed + p.i), t); else if (!p.inK) { p.wob = 1; p.wt = t; p.ovx = (dx / d) * 18; p.ovy = -6; } }
      }
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
        const A = P[a], B = P[b]; if (A.dead >= 0 || B.dead >= 0) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy); if (d >= 2 * R || d < 0.001) continue;
        const nx = dx / d, ny = dy / d, aOn = A.tA >= 0, bOn = B.tA >= 0; if (!aOn && !bOn) continue;
        if (aOn && bOn) {
          const va = A.vx * nx + A.vy * ny, vb = B.vx * nx + B.vy * ny, dv = (va - vb) * 0.9;
          if (dv > 0) { A.vx -= nx * dv; A.vy -= ny * dv; B.vx += nx * dv; B.vy += ny * dv; }
          const ov = (2 * R - d) / 2; A.x -= nx * ov; A.y -= ny * ov; B.x += nx * ov; B.y += ny * ov; A.tgt = Math.atan2(A.vx, -A.vy); B.tgt = Math.atan2(B.vx, -B.vy);
        } else {
          const on = aOn ? A : B, off = aOn ? B : A, sg = aOn ? 1 : -1, ox = sg * nx, oy = sg * ny, spd = Math.hypot(on.vx, on.vy);
          if (off.inK) { activate(off, ox, oy, Math.max(14, spd * 0.9 + 6), t); on.vx *= 0.7; on.vy *= 0.7; }
          else { off.wob = 1; off.wt = t; off.ovx = ox * 14; off.ovy = oy * 14; const vn = on.vx * ox + on.vy * oy; if (vn > 0) { on.vx -= 1.7 * vn * ox; on.vy -= 1.7 * vn * oy; } const ov = 2 * R - d; on.x -= ox * ov; on.y -= oy * ov; }
          on.tgt = Math.atan2(on.vx, -on.vy);
        }
      }
      for (const p of P) {
        if (p.tA >= 0 && p.dead < 0) {
          const f = Math.exp(-2.3 * DT); p.vx *= f; p.vy *= f; p.x += p.vx * DT; p.y += p.vy * DT; p.rot += p.w * DT; p.w *= Math.exp(-1.2 * DT);
          if (!p.gut && Math.abs(p.x) > edge && p.y > -4) { p.gut = true; p.x = (p.x < 0 ? -1 : 1) * (edge + 3.5); p.vx = 0; p.vy = -24; }
          if (p.gut) p.vy = Math.min(p.vy, -20);
          if (p.y < -5.5) p.dead = t;
        }
        p.ox += p.ovx * DT; p.oy += p.ovy * DT; p.ovx += (-150 * p.ox - 8 * p.ovx) * DT; p.ovy += (-150 * p.oy - 8 * p.ovy) * DT;
      }
      frames.push(P.map((p) => {
        const act = p.tA >= 0, kk = act ? Math.min(1, (t - p.tA) / 0.2) : 0, tilt = kk * kk * (3 - 2 * kk);
        let rot, z = 0;
        if (act) { rot = tilt * p.tgt + p.rot * 0.5; z = 5 * Math.sin(Math.PI * Math.min(1, (t - p.tA) / 0.42)) * Math.min(1, p.sp / 36); }
        else { const wv = Math.exp(-3.2 * Math.max(0, t - p.wt)); rot = p.wob ? Math.sin((t - p.wt) * 32) * 0.28 * wv + p.ox * 0.05 : 0; }
        const sc = p.dead >= 0 ? Math.max(0, 1 - (t - p.dead) / 0.2) : 1;
        return { k: p.k, x: p.x + p.ox, y: p.y + p.oy - (p.dead >= 0 ? (t - p.dead) * 6 : 0), rot, z, s: sc, act, gut: p.gut };
      }));
    }
    return (planCache[key] = { frames, DT, endX, aimX });
  }
  function pinsAt(plan, vt, o) { // draw list of pins vt seconds after the ball reached the pins
    o = o || {}; const q = calm ? vt : Math.floor(vt * 15) / 15, fi = Math.max(0, Math.min(plan.frames.length - 1, Math.round(q / plan.DT))), f = plan.frames[fi], out = [];
    for (const p of f) {
      if (p.s <= 0.02) continue; if (o.done && p.act) continue; let y = p.y, z = p.z;
      if (o.bar !== undefined && p.act && !p.gut) { y = Math.min(y, o.bar - 2.4); if (y < -6) continue; }
      if (o.lift && !p.act) z += 3.5;
      out.push({ k: p.k, x: p.x, y, rot: p.rot, z, s: p.s, act: p.act, gut: p.gut });
    }
    return out;
  }

  // ---- ball return hood (a clay dome at the foot of the lane)
  function hood(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    blob(c, -11, -12, 22, 16, 8, '#6b7480', { prints: false }); c.fillStyle = '#242a33'; ell(c, 0, -4, 7, 3.4); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; ell(c, -4, -9, 5, 1.6, -0.3); c.fill();
    c.restore();
  }
  // ---- pinsetter sweep bar
  function sweepBar(c, x0, x1, y, now) {
    const j = jit(7, now, 0.5); c.fillStyle = 'rgba(25,8,35,.3)'; rr(c, x0 + 1, y + 3 + j, x1 - x0, 5, 2.5); c.fill();
    c.fillStyle = '#7d8794'; rr(c, x0, y - 1 + j, x1 - x0, 5.5, 2.7); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, x0 + 3, y - 0.3 + j, x1 - x0 - 6, 1.6, 0.8); c.fill();
    c.fillStyle = '#4d5560'; for (const hx of [x0, x1]) { c.beginPath(); c.arc(hx, y + 1.7 + j, 3.2, 0, TAU); c.fill(); }
  }

  // ---- a clay bowler seen from behind. (x,y) = feet.
  // o: s (scale), ph (throw phase 0..1 | null), mood ('cheer'|'sad'|null), mt (seconds since mood began), ball (color | falsy), now, seed, shirt, pants, skin, hair, hat ('cap'|'tuft'|'bald'), capCol, num
  function bowler(c, x, y, o) {
    if (K.watch) K.watch('bowler', c, x, y, o); // tests watch where and how the bowler is drawn (tests/laneturn.js)
    const s = o.s || 1, now = o.now || 0, seed = o.seed || 1, t = tq(now), mood = o.mood || null;
    let ph = o.ph; if (ph !== null && ph !== undefined && !calm) ph = Math.floor(ph * 12) / 12;
    const shirt = o.shirt || '#d94f4f', pants = o.pants || '#3b3f6b', skin = o.skin || '#f0b192', hair = o.hair || '#5a341f';
    let th = 0.35 + (calm ? 0 : Math.sin(t * 2.2 + seed) * 0.05), dy = 0, crouch = 0, lean = 0, hold = !!o.ball, lunge = 0, sway = calm ? 0 : Math.sin(t * 1.7 + seed) * 1.2, up = 0;
    if (ph !== null && ph !== undefined) {
      if (ph < 0.3) { th = 0.35 + 0.1 * Math.sin(ph * 40); dy = -ph * 12; }
      else if (ph < 0.5) { const k = sm((ph - 0.3) / 0.2); th = lerp(0.35, 2.3, k); dy = -3.6 - k * 3; crouch = k * 2; }
      else if (ph < 0.65) { const k = sm((ph - 0.5) / 0.15); th = lerp(2.3, 0, k); dy = -6.6 - k * 5; crouch = 2 + k * 8; lean = k * 0.14; lunge = k; }
      else { const k = sm((ph - 0.65) / 0.35); th = lerp(0, -2.6, k); dy = -11.6; crouch = 10 * (1 - k); lean = 0.14 * (1 - k); lunge = 1 - k * 0.6; hold = false; }
      if (ph >= 0.65) hold = false; sway = 0;
    }
    const mt = o.mt || 0; let cheer = false, sad = false;
    let pump = false, slump = false, shrug = false;
    if (mood === 'cheer') { cheer = true; up = calm ? 0 : Math.abs(Math.sin(t * 7)) * 10; hold = false; dy = 0; }
    else if (mood === 'sad') { sad = true; crouch = 5; sway = calm ? 0 : Math.sin(mt * 18) * 3 * Math.max(0, 1 - mt * 0.7); th = 0.05; hold = false; }
    else if (mood === 'pump') { pump = true; hold = false; crouch = 3; up = calm ? 0 : Math.max(0, Math.sin(t * 9)) * 3; } // fist pump: one arm punches up
    else if (mood === 'slump') { slump = true; hold = false; crouch = 9; lean = 0.22; th = -0.1; sway = 0; }      // shoulders down, head down
    else if (mood === 'shrug') { shrug = true; hold = false; th = 0.9; }
    const hy = -94 + crouch * 0.6;
    // which side of the bowler we see (Dec 11 2026, Andy: "putting lanes sideways makes the bowlers look weird"): the lane
    // decides. 'back' (pins up the screen, the first look), 'front' (pins down the screen: we see the face) or 'side'
    // (pins to the right, dir 1, or to the left, dir -1). The figure always stands upright; the step toward the pins
    // goes the lane's way.
    const view = o.view || 'back';
    if (view === 'side') { bowlerSide(c, x, y, o, { s, now, seed, t, th, dy, crouch, lean, hold, lunge, up, cheer, sad, pump, slump, shrug, shirt, pants, skin, hair, hy, ph }); return; }
    const front = view === 'front';
    c.save(); c.translate(x + jit(seed, now, 0.6) + sway * s, y + jit(seed + 5, now, 0.6)); c.scale(front ? -s : s, s); // from the front the throwing arm is on our left
    c.fillStyle = 'rgba(25,8,35,.3)'; ell(c, 1, 2, 30, 7); c.fill();
    c.translate(0, front ? -dy * 0.7 - up : dy - up); // from the front, the step toward the pins comes down the screen
    // legs + shoes (the front leg slides forward in the lunge)
    const fl = -lunge * 7, rl = lunge * 3;
    blob(c, -19, -30 + crouch + fl * 0.4, 15, 31 - crouch - fl * 0.4, 6, pants, { prints: false, shadow: false });
    blob(c, 4, -30 + crouch + rl * 0.2, 15, 31 - crouch, 6, pants, { prints: false, shadow: false });
    blob(c, -23, -9 + fl, 21, 11, 5, '#d9483b', { prints: false, shadow: false }); blob(c, 2, -9 + rl * 0.4, 21, 11, 5, '#d9483b', { prints: false, shadow: false });
    c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, -21, -3 + fl, 17, 2.6, 1.3); c.fill(); rr(c, 4, -3 + rl * 0.4, 17, 2.6, 1.3); c.fill();
    c.save(); c.translate(0, -30 + crouch); c.rotate(lean * (o.lean || 1)); c.translate(0, 30 - crouch);
    // left arm (behind the torso)
    const sy0 = -58 + crouch, L = 30;
    const arm = (sx, hx, hy2, hand) => {
      c.strokeStyle = shade(shirt, -0.28); c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy0); c.lineTo(hx, hy2); c.stroke();
      c.strokeStyle = shirt; c.lineWidth = 12; c.beginPath(); c.moveTo(sx, sy0); c.lineTo(lerp(sx, hx, 0.55), lerp(sy0, hy2, 0.55)); c.stroke();
      c.fillStyle = hand; c.beginPath(); c.arc(hx, hy2, 6, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(hx - 1.6, hy2 - 1.8, 2, 0, TAU); c.fill();
    };
    let lhx, lhy;
    if (cheer) { lhx = -30; lhy = -100 - (calm ? 0 : Math.abs(Math.sin(t * 7 + 1)) * 6); }
    else if (sad) { lhx = -22; lhy = sy0 + 30; }
    else { const psi = -(0.35 + 0.35 * Math.sin(th * 0.9)); lhx = -19 + Math.sin(psi) * L * 0.9; lhy = sy0 + Math.cos(psi) * L * 0.9; }
    arm(-19, lhx, lhy, skin);
    // torso, back stripes, number
    blob(c, -23, -66 + crouch, 46, 46 - crouch * 0.3, 18, shirt);
    c.fillStyle = o.trim || '#fff0d2'; rr(c, -23, -52 + crouch, 46, 6, 3); c.fill();
    if (o.num !== undefined && !front) { c.fillStyle = o.trim || '#fff0d2'; rr(c, -9, -64 + crouch, 18, 11, 4); c.fill(); c.fillStyle = shade(shirt, -0.35); c.font = 'bold 9px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(String(o.num), 0, -55.5 + crouch); }
    // head (from behind: hair, ears, neck; from the front: the face, under the hair or cap)
    c.save(); c.translate(0, hy + 22); if (sad) c.rotate(-0.16); c.translate(0, -hy - 22);
    c.fillStyle = skin; rr(c, -6, -70 + crouch, 12, 8, 3); c.fill();
    for (const ex of [-17, 17]) { c.fillStyle = skin; c.beginPath(); c.arc(ex, hy + 14, 6.5, 0, TAU); c.fill(); }
    if (front) face(c, hy, o, skin, hair, cheer || pump, sad || slump);
    else {
      blob(c, -17, hy - 6, 34, 34, 15, o.hat === 'bald' ? skin : hair, { shadow: false });
      if (o.hat === 'cap') { blob(c, -19, hy - 10, 38, 20, 10, o.capCol || '#2f5fb8', { prints: false, shadow: false }); c.fillStyle = '#fff0d2'; c.beginPath(); c.arc(0, hy - 2, 3, 0, TAU); c.fill(); }
      else if (o.hat === 'tuft') { c.fillStyle = hair; for (const [tx, ty, tr] of [[-9, -10, 7], [0, -14, 8], [9, -10, 7]]) { c.beginPath(); c.arc(tx, hy + ty, tr, 0, TAU); c.fill(); } }
    }
    c.restore();
    // throwing (right) arm + ball
    let rhx, rhy;
    if (cheer) { rhx = 30; rhy = -100 - (calm ? 0 : Math.abs(Math.sin(t * 7)) * 6); }
    else if (pump) { rhx = 22; rhy = -104 - (calm ? 0 : Math.max(0, Math.sin(t * 9)) * 8); }
    else if (slump) { rhx = 17; rhy = sy0 + 34; }
    else if (shrug) { rhx = 30; rhy = sy0 - 6; }
    else if (sad) { rhx = 22; rhy = sy0 + 30; }
    else { rhx = 19 + Math.sin(th) * L * 0.6; rhy = sy0 + Math.cos(th) * L; }
    arm(19, rhx, rhy, skin);
    if (hold) ball(c, rhx + 2, rhy + 8, 9, o.ball, now, seed);
    c.restore();
    if (sad) { // a small personal rain cloud
      const cy = hy - 26 - (calm ? 0 : Math.sin(t * 3) * 2);
      c.fillStyle = '#7b8190'; for (const [cx2, r2] of [[-12, 8], [0, 11], [13, 8]]) { c.beginPath(); c.arc(cx2, cy, r2, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,255,255,.22)'; ell(c, -4, cy - 6, 8, 3, -0.2); c.fill();
      c.strokeStyle = '#6ec6ff'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const ry = ((t * 40 + i * 8) % 22); c.beginPath(); c.moveTo(-9 + i * 9, cy + 12 + ry); c.lineTo(-9 + i * 9, cy + 16 + ry); c.stroke(); }
    }
    c.restore();
  }

  // the bowler's face, seen from the front (a lane whose pins are down the screen): hair or cap on top, eyes looking down
  // the lane, a smile (a grin for a strike, a frown for a gutter)
  function face(c, hy, o, skin, hair, happy, glum) {
    blob(c, -17, hy - 6, 34, 34, 15, skin, { shadow: false });
    if (o.hat === 'cap') { blob(c, -19, hy - 10, 38, 17, 9, o.capCol || '#2f5fb8', { prints: false, shadow: false }); c.fillStyle = shade(o.capCol || '#2f5fb8', -0.2); ell(c, 0, hy + 5, 15, 4); c.fill(); }
    else if (o.hat !== 'bald') { blob(c, -17, hy - 8, 34, 15, 8, hair, { shadow: false, prints: false }); if (o.hat === 'tuft') { c.fillStyle = hair; for (const [tx, ty, tr] of [[-9, -9, 6], [0, -12, 7], [9, -9, 6]]) { c.beginPath(); c.arc(tx, hy + ty, tr, 0, TAU); c.fill(); } } }
    for (const ex of [-6.5, 6.5]) { c.fillStyle = '#fffdf6'; ell(c, ex, hy + 11, 4, 4.4); c.fill(); c.fillStyle = '#2a1830'; c.beginPath(); c.arc(ex, hy + 12.4, 2.2, 0, TAU); c.fill(); }
    c.fillStyle = shade(skin, -0.14); c.beginPath(); c.arc(0, hy + 16.5, 2.8, 0, TAU); c.fill();
    c.strokeStyle = '#7a2e2e'; c.fillStyle = '#7a2e2e'; c.lineWidth = 2.2; c.lineCap = 'round';
    if (happy) { ell(c, 0, hy + 22, 5, 3.6); c.fill(); }
    else if (glum) { c.beginPath(); c.arc(0, hy + 26, 5, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else { c.beginPath(); c.arc(0, hy + 19, 5, 0.3, Math.PI - 0.3); c.stroke(); }
  }
  // a small personal rain cloud over a sad bowler (cy: its middle)
  function rainCloud(c, cy, t) {
    c.fillStyle = '#7b8190'; for (const [cx2, r2] of [[-12, 8], [0, 11], [13, 8]]) { c.beginPath(); c.arc(cx2, cy, r2, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,255,255,.22)'; ell(c, -4, cy - 6, 8, 3, -0.2); c.fill();
    c.strokeStyle = '#6ec6ff'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const ry = ((t * 40 + i * 8) % 22); c.beginPath(); c.moveTo(-9 + i * 9, cy + 12 + ry); c.lineTo(-9 + i * 9, cy + 16 + ry); c.stroke(); }
  }
  // ---- the clay bowler in profile, for a lane turned sideways: faces right (o.dir 1) or left (-1), the throwing arm
  // swings like a pendulum along the lane (back, down, through and up), the front foot slides toward the pins in the
  // lunge, and the whole figure steps toward the pins as it throws. P: the pose bowler() worked out.
  function bowlerSide(c, x, y, o, P) {
    const { s, now, seed, t, th, dy, crouch, lean, hold, lunge, up, cheer, sad, pump, slump, shrug, shirt, pants, skin, hair, hy, ph } = P, dir = o.dir < 0 ? -1 : 1, swing = ph !== null && ph !== undefined;
    c.save(); c.translate(x + jit(seed, now, 0.6), y + jit(seed + 5, now, 0.6)); c.scale(s * dir, s);
    c.fillStyle = 'rgba(25,8,35,.3)'; ell(c, 1, 2, 26, 7); c.fill();
    c.translate(-dy * 0.9, -up); // the step toward the pins
    const hip = -30 + crouch, leg = (hx, fx, col) => { c.strokeStyle = col; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx, hip); c.lineTo(fx, -7); c.stroke(); };
    const shoe = (fx) => { blob(c, fx - 8, -10, 21, 11, 5, '#d9483b', { prints: false, shadow: false }); c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, fx - 7, -3, 19, 2.6, 1.3); c.fill(); };
    const bx = -3 - lunge * 11, fx = 3 + lunge * 13; // back foot, front foot
    leg(-2, bx, shade(pants, -0.22)); shoe(bx); leg(2, fx, pants); shoe(fx);
    c.save(); c.translate(0, hip); c.rotate(lean * 2.4 + (slump ? 0.3 : 0)); c.translate(0, -hip);
    const sy0 = -58 + crouch, L = 30;
    const arm = (sx, hx, hy2, col) => {
      c.strokeStyle = shade(col, -0.28); c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy0); c.lineTo(hx, hy2); c.stroke();
      c.strokeStyle = col; c.lineWidth = 11; c.beginPath(); c.moveTo(sx, sy0); c.lineTo(lerp(sx, hx, 0.55), lerp(sy0, hy2, 0.55)); c.stroke();
      c.fillStyle = skin; c.beginPath(); c.arc(hx, hy2, 6, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(hx - 1.6, hy2 - 1.8, 2, 0, TAU); c.fill();
    };
    // the far arm (behind the body) balances the throw: forward and out while the ball swings back
    let fhx, fhy;
    if (cheer) { fhx = -16; fhy = -100 - (calm ? 0 : Math.abs(Math.sin(t * 7 + 1)) * 6); } else if (sad || slump) { fhx = -2; fhy = sy0 + 30; } else if (shrug) { fhx = -14; fhy = sy0 - 4; }
    else if (swing) { fhx = 6 + Math.max(0, Math.sin(th)) * 16; fhy = sy0 + 22 - Math.max(0, Math.sin(th)) * 10; } else { fhx = -4; fhy = sy0 + 27; }
    arm(-3, fhx, fhy, shade(shirt, -0.12));
    // torso, the stripe, the shirt's number on the back
    blob(c, -15, -66 + crouch, 30, 46 - crouch * 0.3, 14, shirt);
    c.fillStyle = o.trim || '#fff0d2'; rr(c, -15, -52 + crouch, 30, 6, 3); c.fill();
    // head in profile: ear, nose forward, one eye looking down the lane, hair or a cap with its peak forward
    c.save(); c.translate(0, hy + 22); if (sad || slump) c.rotate(0.22); c.translate(0, -hy - 22);
    c.fillStyle = skin; rr(c, -5, -70 + crouch, 11, 8, 3); c.fill();
    blob(c, -15, hy - 6, 30, 33, 14, skin, { shadow: false });
    c.fillStyle = shade(skin, -0.1); c.beginPath(); c.arc(15, hy + 14, 3.6, 0, TAU); c.fill(); // nose
    if (o.hat === 'cap') { blob(c, -17, hy - 10, 33, 17, 9, o.capCol || '#2f5fb8', { prints: false, shadow: false }); c.fillStyle = shade(o.capCol || '#2f5fb8', -0.15); rr(c, 8, hy + 1, 17, 5, 2.5); c.fill(); }
    else if (o.hat !== 'bald') { blob(c, -17, hy - 8, 25, 19, 9, hair, { shadow: false, prints: false }); blob(c, -17, hy - 2, 12, 22, 6, hair, { shadow: false, prints: false }); if (o.hat === 'tuft') { c.fillStyle = hair; for (const [tx, ty, tr] of [[-8, -10, 6], [2, -12, 7]]) { c.beginPath(); c.arc(tx, hy + ty, tr, 0, TAU); c.fill(); } } }
    c.fillStyle = skin; c.beginPath(); c.arc(-3, hy + 13, 5, 0, TAU); c.fill(); c.fillStyle = shade(skin, -0.15); c.beginPath(); c.arc(-3, hy + 13, 2.2, 0, TAU); c.fill(); // ear
    c.fillStyle = '#fffdf6'; ell(c, 8, hy + 9, 3.4, 4); c.fill(); c.fillStyle = '#2a1830'; c.beginPath(); c.arc(9.4, hy + 10, 2, 0, TAU); c.fill(); // eye
    c.strokeStyle = '#7a2e2e'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath();
    if (cheer || pump) { c.fillStyle = '#7a2e2e'; ell(c, 10, hy + 21, 3.4, 3); c.fill(); } else if (sad || slump) { c.moveTo(6, hy + 22); c.lineTo(12, hy + 20.5); c.stroke(); } else { c.moveTo(6, hy + 20); c.quadraticCurveTo(9, hy + 22, 12, hy + 19.5); c.stroke(); }
    c.restore();
    // the throwing arm (near side): a pendulum along the lane; between throws it carries the ball at the hip
    let rhx, rhy;
    if (cheer) { rhx = 12; rhy = -102 - (calm ? 0 : Math.abs(Math.sin(t * 7)) * 6); }
    else if (pump) { rhx = 12; rhy = -104 - (calm ? 0 : Math.max(0, Math.sin(t * 9)) * 8); }
    else if (slump || sad) { rhx = 3; rhy = sy0 + 31; }
    else if (shrug) { rhx = 17; rhy = sy0 - 5; }
    else if (swing) { rhx = -Math.sin(th) * L; rhy = sy0 + Math.cos(th) * L; }
    else if (hold) { rhx = 13; rhy = sy0 + 17; }
    else { rhx = 3; rhy = sy0 + 28; }
    arm(1, rhx, rhy, shirt);
    if (hold) ball(c, rhx + 1, rhy + 7, 9, o.ball, now, seed);
    c.restore();
    if (sad) rainCloud(c, hy - 26 - (calm ? 0 : Math.sin(t * 3) * 2), t);
    c.restore();
  }

  // ---- a timeline for one roll "slice" of a lane (sub = 0..1). Schedule (in sub): release .06, ball arrives .40,
  // scatter .40-.62, sweep .64-.76, ball pops from the return .78, respot .80-.86, next bowler walks up .86-1.
  // Between throws the bowler walks to the ball return, waits for the ball if it is not back yet, picks it up and walks
  // back (Andy, Dec 2026: "make them pick up the ball instead of constantly bowling"). fast: the lane's ball comes back on
  // its own (a Ball Return or a Ball Runner covers it), so it is at the hood early; otherwise the bowler stands waiting.
  function pickupTimes(fast) { const arrive = fast ? 0.52 : 0.72; const pick = Math.max(0.58, arrive); return { arrive, pick, back: pick + 0.05 }; }
  // handoff: the next throw is someone else's (a shared lane game): this bowler fetches the ball and steps aside with it
  function sliceTimeline(sub, first, hasNext, fast, handoff) {
    const o = { ballP: null, vt: (sub - 0.40) * 5, ph: null, walk: 0, hoodBall: false, carry: false };
    if (hasNext) {
      const P = pickupTimes(fast !== false);
      if (sub >= 0.46 && sub < P.pick) o.walk = Math.min(1, (sub - 0.46) / 0.1);                       // over to the ball return
      else if (sub >= P.pick && sub < P.back) { o.walk = 1; o.carry = true; }                           // picks it up
      else if (handoff && sub >= P.back) { o.walk = 1; o.carry = true; }                               // waits by the return; the next bowler is up
      else if (sub >= P.back && sub < 0.86) { o.walk = Math.max(0, 1 - (sub - P.back) / Math.max(0.04, 0.84 - P.back)); o.carry = true; } // back to the line
      o.hoodBall = sub >= P.arrive && sub < P.pick;
    }
    if (sub >= 0.06) o.ballP = clamp01((sub - 0.06) / 0.34);
    if (first && sub < 0.06) o.ph = 0.4 + sub / 0.06 * 0.25;
    else if (!first && sub < 0.06) o.ph = 0.5 + sub / 0.06 * 0.15;
    else if (sub < 0.18) o.ph = 0.65 + (sub - 0.06) / 0.12 * 0.35;
    else if (hasNext && !handoff && sub >= 0.86) o.ph = (sub - 0.86) / 0.14 * 0.5;
    return o;
  }

  // ---- the whole lane action. g: geometry + timeline (see game.js drawLane / boDraw)
  // g = { now, key, px, py0, sx, sy, edge, cx, half, gutX, ry, br, ps, sz, ballCol, before, after, respotTo, ballP, vt, ph, cel, shout, hood:{x,y}, bowler:{x,y,s,...look} }
  const seed0 = (k) => hs(k);
  // g.put(x, y, draw): for a turned lane (game.js) the bowler and the shout are drawn upright afterwards, at the turned spot
  function bowlScene(c, g) {
    const put = g.put || ((x, y, f) => f(x, y));
    const now = g.now, ux = (u) => g.px + u * g.sx, uy = (v) => g.py0 + v * g.sy, vt = g.vt, items = [];
    const before = g.before, after = Math.min(g.after, before), K = [], pins = [];
    for (let k = 0; k < before; k++) { const p = PIN_POS[PIN_KEEP[k]]; pins.push({ k, x: p[0], y: p[1] }); }
    for (let k = after; k < before; k++) K.push(k);
    const seed = hs(g.key), side = g.relX !== undefined ? (g.relX < g.cx ? -1 : 1) : (hash(seed0(g.key)) < 0.5 ? -1 : 1), gutter = K.length === 0 && before > 0 && g.ballP !== null && g.ballP !== undefined;
    let aimX = 0;
    if (K.length) { if (K.indexOf(9) >= 0 && K.length >= 5) aimX = side * 2.3; else { let s2 = 0; for (const k of K) s2 += PIN_POS[PIN_KEEP[k]][0]; aimX = Math.max(-10, Math.min(10, s2 / K.length)); } }
    const plan = K.length ? pinPlan(g.key + ':' + before + ':' + after + ':' + Math.round(g.edge), pins, K, aimX, g.edge) : null;
    const relX = g.relX !== undefined ? g.relX : g.cx + side * g.half * (0.35 + 0.3 * hash(seed + 5));
    const spec = gutter ? { sx: relX, sy: g.ry, gx: g.cx + side * g.gutX, ey: uy(24) } : { sx: relX, sy: g.ry, ex: ux(aimX), ey: uy(24), hook: side * g.half * 0.22 };
    // ---- ball
    let bl = null;
    if (g.ballP !== null && g.ballP !== undefined) {
      if (vt < 0) { if (g.ballP > 0) { const b = ballAt(g.ballP, spec), sc = 1 - 0.22 * g.ballP; trail(c, spec, g.ballP, g.br * sc, now); bl = { x: b.x, y: b.y, r: g.br * sc, rot: g.ballP * 26 * side }; } }
      else { const bu = 24 - 55 * vt; if (bu > -7) { const f = clamp01((24 - bu) / 26), bx = gutter ? spec.gx : ux(aimX + ((plan ? plan.endX : aimX) - aimX) * f); bl = { x: bx, y: uy(bu), r: g.br * 0.78 * (bu < -2 ? 1 - (-2 - bu) / 5 : 1), rot: 26 * side + vt * 30 * side }; } }
    }
    // ---- pins
    const sweepOn = vt >= 1.2 && vt < 1.8, sweepDone = vt >= 1.8, barU = lerp(32, -9, clamp01((vt - 1.2) / 0.6)), lift = vt >= 1.15 && vt < 2.0;
    let states = [];
    if (vt < 0) for (const p of pins) states.push({ k: p.k, x: p.x, y: p.y, rot: 0, z: 0, s: 1, act: false });
    else if (plan) states = pinsAt(plan, vt, { bar: (sweepOn || sweepDone) ? barU : undefined, done: sweepDone, lift });
    else for (const p of pins) states.push({ k: p.k, x: p.x, y: p.y, rot: 0, z: lift ? 3.5 : 0, s: 1, act: false });
    if (g.respotTo > after && vt >= 2.0) for (let k = after; k < g.respotTo; k++) { const p = PIN_POS[PIN_KEEP[k]], e = Math.min(1, (vt - 2.0) / 0.25); states.push({ k, x: p[0], y: p[1], rot: 0, z: (1 - e * e) * 12, s: 1, act: false, fresh: true }); }
    // pins stand upright on a turned lane too (put), and pins and ball overlap in the screen's order (depth)
    const depth = g.depth || ((x, y) => y);
    for (const st of states) items.push({ y: depth(ux(st.x), uy(st.y)), f: () => {
      const X = ux(st.x) + jit(st.k + seed, now, g.ps * 0.05), Y0 = uy(st.y) + jit(st.k + seed + 40, now, g.ps * 0.05);
      put(X, Y0, (PX, PY) => {
        const Y = PY - st.z * g.sy * 0.8; c.save(); if (st.gut) c.globalAlpha = 0.92; pin(c, PX, st.gut ? Y + g.ps * 0.35 : Y, g.ps, { rot: st.rot, sc: st.s }); c.restore();
        if (st.fresh) puff(c, PX, PY + g.ps * 0.9, g.ps * 0.9, vt - 2.25, st.k * 5 + seed);
      });
    } });
    if (bl) items.push({ y: depth(bl.x, bl.y), f: () => put(bl.x, bl.y, (X, Y) => ball(c, X, Y, bl.r, g.ballCol, now, seed, bl.rot)) });
    items.sort((a, b) => a.y - b.y); for (const it of items) it.f();
    // ---- pinsetter sweep bar (across the lane, so on a turned lane it is drawn turned, after the pins it sweeps)
    if (sweepOn) { const x0 = ux(-17) - g.ps * 0.5, x1 = ux(17) + g.ps * 0.5, by = uy(barU) - g.ps * 0.2, mx = (x0 + x1) / 2;
      put(mx, by, (X, Y, r) => { c.save(); c.translate(X, Y); if (r) c.rotate(r * Math.PI / 2); sweepBar(c, x0 - mx, x1 - mx, 0, now); c.restore(); }); }
    // ---- POW + celebration
    if (K.length >= 3 && vt >= 0 && vt < 0.5) burst(c, ux(aimX), uy(19), g.ps * 2.6, vt, seed);
    const cel = g.cel;
    if ((cel === 'strike' || cel === 'spare') && vt >= 0.3) {
      const ct = vt - 0.3; put(g.px, uy(8), (X, Y) => confetti(c, X, Y, ct, seed, cel === 'strike' ? 30 : 16, 2.3, g.sz)); // confetti falls down the screen
      if (ct < 1.4) for (let i = 0; i < 4; i++) sparkle(c, ux(-13 + i * 8.7), uy(4 + (i % 2) * 14) - ct * g.sy * 2, g.ps * (0.9 + (i % 2) * 0.3), ct + i * 0.7, i % 2 ? '#fff6b0' : '#ffd0f0');
      if (g.shout) put(g.px, uy(40), (X, Y) => shout(c, cel === 'strike' ? 'STRIKE!' : 'SPARE!', X, Y, ct, g.shoutSize || 12 * g.sz, cel === 'strike' ? '#ffd23f' : '#7bd88f'));
    }
    // ---- ball waiting at the return hood
    if (g.hood && (g.hoodBall !== undefined ? g.hoodBall : vt >= 1.9 && (g.ph === null || g.ph === undefined))) {
      const pop = g.hoodT !== undefined ? g.hoodT : vt - 1.9, hop = Math.max(0, 0.3 - pop) * g.br * 6 * Math.abs(Math.sin(pop * 18));
      ball(c, g.hood.x, g.hood.y - g.br * 1.3 - hop, g.br * 0.9, g.ballCol, now, seed, 0);
    }
    // ---- the bowler
    const bw = g.bowler;
    if (bw) {
      let mood = bw.mood || null, mt = bw.mt || 0; // a reaction the game asks for (the bowling rhythm's react beat)
      if (!mood && !bw.noMood && (g.ph === null || g.ph === undefined) && vt >= 0.45 && vt < 2.3 && cel) { mood = (cel === 'strike' || cel === 'spare') ? 'cheer' : cel === 'gutter' ? 'sad' : null; mt = vt - 0.45; }
      const ph = g.ph === undefined ? null : g.ph, wk = g.walk || 0;
      // walking to the ball return and back: slide toward the hood with a little bob
      const bx = bw.x + (g.hood ? (g.hood.x - 9 - bw.x) * wk : 0), by = bw.y + (g.hood ? (g.hood.y + 4 - bw.y) * wk * 0.6 : 0) - (wk > 0 && wk < 1 ? Math.abs(Math.sin(now * 14)) * 1.2 : 0);
      put(bx, by, (X, Y) => bowler(c, X, Y, Object.assign({}, bw, { ph, mood: wk > 0 ? null : mood, mt, now, seed: bw.seed || seed, ball: g.carry || (ph !== null && ph < 0.65) || (ph === null && vt < 0 && g.ballP === null && !g.noIdleBall) ? g.ballCol : null })));
    }
  }


  // =====================================================================================
  // ATTRACTION / AMENITY / DECOR KIT. Static clay art is cached in an offscreen canvas per
  // type+size; the moving parts (screens, cars, flames, steam...) are drawn live on top.
  // =====================================================================================
  const bean = (c, x, y, w, h, col, r) => blob(c, x, y, w, h, r === undefined ? Math.min(w, h) / 2 : r, col, { shadow: false, prints: false });
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0.2, r), 0, TAU); c.fill(); };
  const bead = (c, x, y, r, col) => { dot(c, x + r * 0.14, y + r * 0.2, r, shade(col, -0.32)); dot(c, x, y, r * 0.88, col); c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, x - r * 0.3, y - r * 0.35, r * 0.28, r * 0.16, -0.5); c.fill(); };
  const txt = (c, s, x, y, col, size) => { c.font = 'bold ' + size + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = col; c.fillText(s, x, y); };
  const plush = (c, x, y, r, col) => { dot(c, x - r * 0.75, y - r * 0.7, r * 0.42, shade(col, -0.2)); dot(c, x + r * 0.75, y - r * 0.7, r * 0.42, shade(col, -0.2)); bead(c, x, y, r, col); dot(c, x - r * 0.32, y - r * 0.1, r * 0.1, '#2a1830'); dot(c, x + r * 0.32, y - r * 0.1, r * 0.1, '#2a1830'); dot(c, x, y + r * 0.2, r * 0.16, shade(col, 0.45)); };
  const awning = (c, x, y, w, h, c1, c2) => {
    const n = Math.max(4, Math.round(w / 8)), sw = w / n;
    c.fillStyle = 'rgba(25,8,35,.28)'; rr(c, x + 1, y + 3, w, h, 4); c.fill();
    for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? c2 : c1; rr(c, x + i * sw, y, sw + 0.4, h - 3, 2); c.fill(); dot(c, x + i * sw + sw / 2, y + h - 3, sw / 2, i % 2 ? c2 : c1); }
    c.fillStyle = 'rgba(255,255,255,.28)'; rr(c, x + 2, y + 1.5, w - 4, 2.6, 1.3); c.fill();
  };
  const counter = (c, x, y, w, h, col) => { blob(c, x, y, w, h, 6, col); c.fillStyle = shade(col, 0.28); rr(c, x + 1.5, y + 1, w - 3, 4, 2); c.fill(); };
  const steam = (c, x, y, t, n, col) => { for (let i = 0; i < n; i++) { const k = ((t * 0.8 + i / n) % 1); c.globalAlpha = (1 - k) * 0.55; dot(c, x + Math.sin(k * 6 + i * 2) * 3, y - k * 14, 2 + k * 2.4, col || '#ffffff'); } c.globalAlpha = 1; };
  const mini = (c, x, y, o) => { // tiny clay guest, feet at (x,y)
    const s = o.s || 1, col = o.col || '#d94f4f', a1 = o.arm === undefined ? -0.3 : o.arm, a2 = o.arm2 === undefined ? a1 : o.arm2;
    c.fillStyle = 'rgba(25,8,35,.28)'; ell(c, x + 0.5, y + 0.5, 5 * s, 2 * s); c.fill();
    c.strokeStyle = shade(col, -0.22); c.lineWidth = 2.8 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 4 * s, y - 9 * s); c.lineTo(x - 7 * s, y - (9 - 7 * a1) * s); c.moveTo(x + 4 * s, y - 9 * s); c.lineTo(x + 7 * s, y - (9 - 7 * a2) * s); c.stroke();
    c.fillStyle = o.skin || '#f0b192'; dot(c, x - 7 * s, y - (9 - 7 * a1) * s, 1.8 * s, o.skin || '#f0b192'); dot(c, x + 7 * s, y - (9 - 7 * a2) * s, 1.8 * s, o.skin || '#f0b192');
    bean(c, x - 4.2 * s, y - 11 * s, 8.4 * s, 9.4 * s, col, 3.6 * s);
    bean(c, x - 3.5 * s, y - 18.4 * s, 7 * s, 7 * s, o.skin || '#f0b192', 3.5 * s);
    if (o.hat) bean(c, x - 3.9 * s, y - 19 * s, 7.8 * s, 3.4 * s, o.hat, 1.7 * s);
    dot(c, x - 1.3 * s, y - 15 * s, 0.7 * s, '#2a1830'); dot(c, x + 1.3 * s, y - 15 * s, 0.7 * s, '#2a1830');
  };
  const fig = (id, n) => ({ col: `hsl(${Math.floor(hash(id * 19 + n * 7) * 360)},62%,56%)`, skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'][Math.floor(hash(id * 3 + n) * 5)] });

  const ST = {}, DY = {}; // static / dynamic drawers: (c, w, h, v) and (c, w, h, now, st)
  const ARC_COLS = ['#7b2cbf', '#2f6fd6', '#d94f4f', '#2a9d8f', '#e08a1e', '#c2417d'];
  ST.arcade = (c, w, h, v) => { const col = ARC_COLS[v % 6]; blob(c, 3, 2, 26, 28, 8, col); bean(c, 6, 4, 20, 7, shade(col, 0.4), 4); bean(c, 7, 12, 18, 10, '#15101f', 4); bean(c, 6, 23, 20, 6, shade(col, -0.28), 3); bead(c, 11, 25.5, 2.2, '#e63946'); dot(c, 17, 26, 1.7, '#ffd23f'); dot(c, 22, 26, 1.7, '#7bd88f'); };
  DY.arcade = (c, w, h, now, st) => {
    const t = tq(now), act = st.n > 0;
    if (act) { for (let i = 0; i < 4; i++) bean(c, 9 + hash(Math.floor(t * 4) * 3 + i + st.id) * 12, 14 + hash(Math.floor(t * 4) * 5 + i + 9 + st.id) * 4, 4, 3, ['#8dffb0', '#ffe96b', '#ff7b9c', '#7bd8ff'][i], 1.5); c.fillStyle = 'rgba(160,255,200,.12)'; rr(c, 6, 11, 20, 12, 4); c.fill(); if (Math.floor(t * 4) % 2) { bead(c, 5, 5, 1.6, '#fff6b0'); bead(c, 27, 5, 1.6, '#fff6b0'); } bead(c, 11 + Math.sin(t * 9) * 1.2, 25.5, 2.2, '#e63946'); c.fillStyle = '#fff'; rr(c, 14, 29, 4, 3 + Math.floor(t * 4) % 3, 1); c.fill(); }
    else { bean(c, 9, 14, 14, 6, '#0b3a22', 2); }
  };
  ST.pinball = (c, w, h) => { blob(c, 2, 2, 28, 60, 9, '#e63946'); bean(c, 4, 3, 24, 10, '#ffd23f', 5); bean(c, 6, 15, 20, 34, '#183a5c', 6); bean(c, 4, 50, 24, 10, '#a82733', 4); for (const [bx, by, bc] of [[12, 24, '#ff6b9d'], [21, 22, '#7bd8ff'], [16, 33, '#8ce36f']]) bead(c, bx, by, 3.4, bc); c.fillStyle = '#e8e8f0'; rr(c, 9, 41, 6, 2.6, 1.3); c.fill(); rr(c, 17, 41, 6, 2.6, 1.3); c.fill(); txt(c, 'PIN', 16, 11, '#a82733', 7); };
  DY.pinball = (c, w, h, now, st) => {
    const t = tq(now), act = st.n > 0; if (!act) return;
    const bx = 16 + Math.sin(t * 5.3) * 7, by = 28 + Math.sin(t * 7.7) * 10; bead(c, bx, by, 2.2, '#eef');
    for (const [px, py, pc] of [[12, 24], [21, 22], [16, 33]]) { if (Math.hypot(bx - px, by - py) < 6) { sparkle(c, px, py, 5, t * 3, '#fff6b0'); } }
    const fl = Math.floor(t * 4) % 2; c.fillStyle = '#e8e8f0'; c.save(); c.translate(9, 42.3); c.rotate(fl ? -0.4 : 0.2); rr(c, 0, -1.3, 6, 2.6, 1.3); c.fill(); c.restore(); c.save(); c.translate(23, 42.3); c.rotate(fl ? -0.2 : 0.4); rr(c, -6, -1.3, 6, 2.6, 1.3); c.fill(); c.restore();
  };
  ST.airhockey = (c, w, h) => { blob(c, 2, 2, 60, 28, 9, '#2a9d8f'); bean(c, 6, 6, 52, 20, '#bff3ea', 6); c.fillStyle = '#e45b6e'; rr(c, 31, 7, 2, 18, 1); c.fill(); dot(c, 32, 16, 4, 'rgba(228,91,110,.35)'); bean(c, 4, 12, 3, 8, '#1a5f55', 1.5); bean(c, 57, 12, 3, 8, '#1a5f55', 1.5); };
  DY.airhockey = (c, w, h, now, st) => {
    const t = tq(now), act = st.n > 0, px = act ? 32 + Math.sin(t * 6.1) * 17 : 32, py = act ? 16 + Math.sin(t * 9.3) * 6 : 16;
    bead(c, px, py, 2.4, '#222');
    if (act) { bead(c, 12 + Math.sin(t * 4) * 2, 16 + Math.sin(t * 5) * 5, 3.6, '#e63946'); bead(c, 52 + Math.sin(t * 4.5) * 2, 16 + Math.sin(t * 6) * 5, 3.6, '#ffd23f'); c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) dot(c, 10 + hash(i + Math.floor(t * 4)) * 44, 8 + hash(i + 7 + Math.floor(t * 4)) * 16, 0.7, '#fff'); }
    else { bead(c, 12, 16, 3.6, '#e63946'); bead(c, 52, 16, 3.6, '#ffd23f'); }
  };
  ST.bumper = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 18, '#e9e2f2'); blob(c, 9, 9, w - 18, h - 18, 12, '#25396b', { shadow: false, prints: false });
    c.save(); rr(c, 9, 9, w - 18, h - 18, 12); c.clip(); c.fillStyle = 'rgba(120,150,230,.35)'; for (let i = -2; i < 9; i++) { c.beginPath(); c.moveTo(14 + i * 22, 9); c.lineTo(30 + i * 22, 9); c.lineTo(14 + i * 22 + (h - 18) * 0.5, h - 9); c.lineTo(i * 22 - 2 + (h - 18) * 0.5, h - 9); c.closePath(); c.fill(); } c.restore();
    for (const [bx, by, bc] of [[10, 10, '#ff6b6b'], [w - 10, 10, '#ffd23f'], [10, h - 10, '#4ecdc4'], [w - 10, h - 10, '#ff9ff3']]) bead(c, bx, by, 6.5, bc);
    for (let i = 0; i < 8; i++) { bead(c, 26 + i * ((w - 52) / 7), 4.5, 3.2, i % 2 ? '#ff6b6b' : '#ffd23f'); bead(c, 26 + i * ((w - 52) / 7), h - 4.5, 3.2, i % 2 ? '#4ecdc4' : '#ffd23f'); }
  };
  const CAR_COLS = ['#ff4d6d', '#ffd23f', '#3ddc97', '#ff9f1c'];
  DY.bumper = (c, w, h, now, st) => {
    const n = st.n, pos = [];
    for (let i = 0; i < 4; i++) {
      const active = i < n, a = tq(now) * 1.5 + i * 1.7 + st.id, k = (n > 0 && active) ? 1 : 0;
      const cx = k ? w / 2 + Math.cos(a) * (w / 2 - 34) : 28 + i * 34, cy = k ? h / 2 + Math.sin(a * 1.3) * (h / 2 - 26) : h - 18;
      const hd = k ? Math.atan2(Math.cos(a * 1.3) * 1.3 * (h / 2 - 26), -Math.sin(a) * (w / 2 - 34)) : 0; pos.push({ x: cx, y: cy, k });
      c.save(); c.translate(cx + jit(i + 31, now, 0.5), cy + jit(i + 41, now, 0.5)); c.rotate(hd);
      c.fillStyle = 'rgba(25,8,35,.3)'; rr(c, -11, -5, 24, 17, 7); c.fill();
      bean(c, -12, -7, 24, 15, shade(CAR_COLS[i], -0.25), 7); bean(c, -12, -8, 24, 14, CAR_COLS[i], 7); bean(c, -2, -5, 11, 9, 'rgba(25,20,45,.75)', 3);
      c.fillStyle = 'rgba(255,255,255,.4)'; ell(c, -5, -6, 4, 1.4, -0.2); c.fill(); dot(c, 10, -4, 1.4, '#fff6b0'); dot(c, 10, 3, 1.4, '#fff6b0');
      if (k) { c.rotate(-hd); bean(c, -3.5, -10.5, 7, 7, fig(st.id, i).skin, 3.5); dot(c, -1.4, -7.5, 0.7, '#2a1830'); dot(c, 1.4, -7.5, 0.7, '#2a1830'); }
      c.restore();
    }
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (pos[i].k && pos[j].k && Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) < 26) { const mx = (pos[i].x + pos[j].x) / 2, my = (pos[i].y + pos[j].y) / 2; burst(c, mx, my, 9, (tq(now) * 3) % 0.5, i * 4 + j); }
  };
  ST.claw = (c, w, h) => { blob(c, 3, 2, 26, 28, 8, '#ff9f1c'); bean(c, 6, 5, 20, 16, '#fff3d6', 4); bean(c, 6, 23, 20, 6, '#c77700', 3); c.fillStyle = '#d98400'; rr(c, 6, 5, 20, 3, 1.5); c.fill(); for (const [px, py, pc] of [[10, 18, '#ff7b9c'], [16, 17, '#7bd8ff'], [22, 18, '#8ce36f'], [13, 14.5, '#c792ff'], [19, 14.5, '#ffd166']]) plush(c, px, py, 2.9, pc); bead(c, 10, 26, 2, '#e63946'); dot(c, 19, 26, 1.5, '#ffd23f'); };
  DY.claw = (c, w, h, now, st) => {
    const t = tq(now), act = st.n > 0, cyc = (t * 0.7 + st.id * 0.3) % 1, x = act ? 16 + Math.sin(t * 2.2 + st.id) * 6 : 16, drop = act ? (cyc < 0.5 ? Math.sin(cyc * Math.PI * 2) * 7 : 0) : 0, open = act && cyc < 0.25 ? 3.6 : 1.8;
    c.strokeStyle = '#555'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, 8); c.lineTo(x, 9 + drop); c.stroke(); bean(c, x - 2.2, 8 + drop, 4.4, 3, '#888', 1.5);
    c.strokeStyle = '#aaa'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 11 + drop); c.lineTo(x - open, 14.5 + drop); c.moveTo(x, 11 + drop); c.lineTo(x + open, 14.5 + drop); c.stroke();
    if (act && cyc >= 0.5 && cyc < 0.85) plush(c, x, 15 + drop - 2, 2.6, '#ffd166');
    if (act) { bead(c, 10 + Math.sin(t * 8) * 0.8, 26, 2, '#e63946'); }
  };
  ST.minigolf = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 14, '#8b5a2b'); blob(c, 8, 8, w - 16, h - 16, 10, '#3fa356', { shadow: false, prints: true });
    c.fillStyle = 'rgba(120,220,130,.45)'; c.beginPath(); c.moveTo(30, 50); c.quadraticCurveTo(80, 30, 120, 62); c.quadraticCurveTo(160, 92, 196, 60); c.lineTo(196, 78); c.quadraticCurveTo(160, 108, 118, 80); c.quadraticCurveTo(80, 50, 30, 70); c.closePath(); c.fill();
    bean(c, 22, 52, 22, 22, '#2b7a3f', 11); bean(c, 130, 78, 34, 20, '#f1d9a0', 10); bean(c, 54, 82, 38, 26, '#5ab4e8', 12); c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, 62, 86, 10, 2.6, -0.2); c.fill();
    c.fillStyle = '#16341f'; ell(c, 192, 66, 6, 3.6); c.fill(); c.fillStyle = '#e9e2f2'; rr(c, 191, 44, 2, 22, 1); c.fill(); bean(c, 193, 44, 10, 7, '#e63946', 3);
    bean(c, 102, 44, 22, 24, '#e9e2f2', 7); bean(c, 98, 36, 30, 12, '#d94f4f', 6); c.fillStyle = '#7a4a1e'; rr(c, 108, 58, 10, 10, 3); c.fill();
    for (const [rx, ry] of [[40, 24], [172, 98], [92, 106]]) { bean(c, rx, ry, 12, 9, '#9c9ca8', 4); }
  };
  DY.minigolf = (c, w, h, now, st) => {
    const t = tq(now), a = t * 2.6;
    c.save(); c.translate(113, 40); for (let i = 0; i < 4; i++) { c.save(); c.rotate(a + i * Math.PI / 2); bean(c, -2.2, -26, 4.4, 26, i % 2 ? '#fff0d2' : '#ff9ff3', 2); c.restore(); } dot(c, 0, 0, 3.4, '#7a4a1e'); c.restore();
    c.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - k; ell(c, 73, 95, 4 + k * 12, 1.6 + k * 4); c.stroke(); } c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < Math.min(st.n, 4); i++) {
      const f = fig(st.id, i), sw = Math.sin(t * 2.2 + i * 1.7), px = 30 + i * 7, py = 70 + (i % 2) * 8;
      mini(c, px, py, { col: f.col, skin: f.skin, arm: 0.1 + Math.max(0, sw) * 0.5, s: 1.05, hat: i % 2 ? '#2f5fb8' : null });
      c.strokeStyle = '#d8d8e0'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(px + 7, py - 6); c.lineTo(px + 10 + sw * 4, py + 1); c.stroke();
      const k = (t * 0.35 + i * 0.27) % 1, bx = lerp(px + 12, 192, sm(k)), by = lerp(py, 66, sm(k)) - Math.sin(k * Math.PI) * 6; bead(c, bx, by, 2.2, '#fff');
    }
  };
  ST.laser = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 14, '#241a3d'); blob(c, 8, 8, w - 16, h - 16, 10, '#150d28', { shadow: false, prints: false });
    c.strokeStyle = 'rgba(93,58,168,.5)'; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(8 + i * (w - 16) / 8, 8); c.lineTo(8 + i * (w - 16) / 8, h - 8); c.stroke(); } for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(8, 8 + i * (h - 16) / 6); c.lineTo(w - 8, 8 + i * (h - 16) / 6); c.stroke(); }
    for (const [lw, a] of [[7, 0.18], [4, 0.4], [1.8, 1]]) { c.strokeStyle = `rgba(190,110,255,${a})`; c.lineWidth = lw; rr(c, 7, 7, w - 14, h - 14, 11); c.stroke(); }
    for (const [ox, oy, ow, oh, oc] of [[40, 40, 26, 26, '#5b3aa8'], [w - 70, 40, 26, 26, '#2a8f9f'], [w / 2 - 14, h / 2 - 12, 28, 28, '#8f3a8f'], [30, h - 60, 24, 24, '#2a8f9f'], [w - 56, h - 60, 24, 24, '#5b3aa8']]) { blob(c, ox, oy, ow, oh, 9, oc); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; rr(c, ox + 1, oy + 1, ow - 2, oh - 2, 8); c.stroke(); }
  };
  DY.laser = (c, w, h, now, st) => {
    const t = tq(now), cols = ['#ff3b6b', '#2be4ff', '#a2ff4d'], pts = [];
    for (let i = 0; i < 4; i++) { const k = 0.25 + 0.05 * i; c.globalAlpha = 0.13; dot(c, 40 + ((t * 8 * (0.4 + i * 0.3) + i * 80) % (w - 60)), 30 + i * 36 + Math.sin(t + i) * 8, 22, '#b48cff'); } c.globalAlpha = 1;
    for (let i = 0; i < Math.min(st.n, 6); i++) { pts.push({ x: 22 + hash(i * 7 + Math.floor(t * 1.5) + st.id) * (w - 44), y: 22 + hash(i * 13 + Math.floor(t * 1.5) + 5 + st.id) * (h - 44), c: cols[i % 3] }); }
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 2) % pts.length]; if (pts.length > 1) { for (const [lw, a] of [[5, 0.2], [2.2, 0.9]]) { c.strokeStyle = p.c; c.globalAlpha = a; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y - 8); c.lineTo(q.x, q.y - 8); c.stroke(); } c.globalAlpha = 1; sparkle(c, q.x, q.y - 8, 5, t * 3 + i, '#fff'); } }
    for (const p of pts.slice().sort((a, b) => a.y - b.y)) { const f = fig(st.id, p.x | 0); mini(c, p.x, p.y, { col: shade(p.c, -0.2), skin: f.skin, arm: 0.5, arm2: 0.2, s: 1.1 }); dot(c, p.x, p.y - 8, 2, '#fff'); }
  };
  ST.photobooth = (c, w, h) => { blob(c, 3, 2, 26, 28, 8, '#8338ec'); bean(c, 6, 4, 20, 7, '#fff0d2', 3); txt(c, 'PHOTO', 16, 9.6, '#8338ec', 5.6); blob(c, 7, 12, 18, 17, 5, '#ffd166', { shadow: false, prints: false }); c.strokeStyle = 'rgba(200,120,20,.45)'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(7 + i * 3.6, 13); c.lineTo(7 + i * 3.6 + 0.6, 28); c.stroke(); } };
  DY.photobooth = (c, w, h, now, st) => {
    const t = tq(now), act = st.n > 0; if (!act) return;
    const fl = Math.floor(t * 2) % 4 === 0; const wig = Math.sin(t * 12) * 0.8; c.fillStyle = 'rgba(255,209,102,.9)'; rr(c, 10 + wig, 14, 12, 15, 3); c.fill();
    c.fillStyle = '#d9483b'; rr(c, 10, 28, 5, 3, 1.5); c.fill(); rr(c, 17, 28, 5, 3, 1.5); c.fill(); if (fl) { sparkle(c, 16, 18, 14, t * 6, '#ffffff'); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, 3, 2, 26, 28, 8); c.fill(); }
  };
  ST.ballpit = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 22, '#f72585'); blob(c, 10, 10, w - 20, h - 20, 15, '#ffd1e8', { shadow: false, prints: false });
    const cols = ['#ff6b6b', '#ffd23f', '#4ecdc4', '#7b8cff', '#ff9ff3', '#8ce36f', '#ff9f43']; const L = [];
    for (let i = 0; i < 46; i++) L.push({ x: 18 + hash(i + 3) * (w - 36), y: 18 + hash(i + 40) * (h - 36), c: cols[i % 7] }); L.sort((a, b) => a.y - b.y); for (const b of L) bead(c, b.x, b.y, 6.5, b.c);
    bean(c, 4, 4, w - 8, 6, shade('#f72585', 0.25), 3);
  };
  DY.ballpit = (c, w, h, now, st) => {
    const t = tq(now), cols = ['#ff6b6b', '#ffd23f', '#4ecdc4', '#7b8cff'];
    for (let i = 0; i < Math.min(st.n, 6); i++) { const f = fig(st.id, i), px = 30 + hash(i * 5 + st.id) * (w - 60), py = 40 + hash(i * 9 + 3 + st.id) * (h - 70), bob = Math.abs(Math.sin(t * 5 + i * 1.3)) * 7; mini(c, px, py - bob + 4, { col: f.col, skin: f.skin, arm: 0.9, arm2: 0.6 + Math.sin(t * 7 + i) * 0.4, s: 1.3 }); }
    if (st.n > 0) for (let i = 0; i < 5; i++) { const k = (t * 1.2 + i * 0.37) % 1; bead(c, 20 + hash(i + 9) * (w - 40), 30 + hash(i + 20) * (h - 50) - Math.sin(k * Math.PI) * 22, 6, cols[i % 4]); }
  };
  ST.vr = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 22, '#00b4d8'); blob(c, 10, 10, w - 20, h - 20, 15, '#06203a', { shadow: false, prints: false });
    c.strokeStyle = 'rgba(100,220,255,.35)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(10 + i * (w - 20) / 6, 12); c.lineTo(10 + i * (w - 20) / 6, h - 12); c.stroke(); c.beginPath(); c.moveTo(12, 10 + i * (h - 20) / 6); c.lineTo(w - 12, 10 + i * (h - 20) / 6); c.stroke(); }
    for (const [px, py] of [[6, 6], [w - 18, 6], [6, h - 18], [w - 18, h - 18]]) { bean(c, px, py, 12, 12, '#7be8ff', 6); }
  };
  DY.vr = (c, w, h, now, st) => {
    const t = tq(now), a = t * 1.4; const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    c.strokeStyle = `rgba(120,240,255,${0.25 + pulse * 0.4})`; c.lineWidth = 2; ell(c, w / 2, h / 2, 26 + pulse * 6, 26 + pulse * 6); c.stroke();
    c.strokeStyle = '#9ff0ff'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.save(); c.translate(w / 2, h / 2 - 4 + Math.sin(t * 2) * 3); c.rotate(a);
    c.strokeRect(-10, -10, 20, 20); c.rotate(0.6); c.strokeStyle = '#ff9ff3'; c.strokeRect(-7, -7, 14, 14); c.restore();
    const sl = [[26, 30], [w - 26, 30], [26, h - 24], [w - 26, h - 24]];
    for (let i = 0; i < Math.min(st.n, 4); i++) { const f = fig(st.id, i), [px, py] = sl[i], sw = Math.sin(t * 4 + i * 2); mini(c, px, py + 8, { col: f.col, skin: f.skin, arm: 0.4 + sw * 0.6, arm2: 0.4 - sw * 0.6, s: 1.3 }); bean(c, px - 5, py - 14, 10, 4.4, '#222a44', 2); bean(c, px - 4, py - 13.4, 8, 2.4, `hsl(${(t * 80 + i * 90) % 360},90%,65%)`, 1.2); }
  };
  // Escape Room (4x3): a plum clay box with a padlocked door, clue panels and a ticking clock; inside, the group hunts clues
  ST.escape = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 14, '#3d405b'); blob(c, 9, 9, w - 18, h - 26, 9, '#1f2135', { shadow: false, prints: false });
    for (const [px, py, pc] of [[16, 16, '#f2cc8f'], [44, 14, '#81b29a'], [70, 18, '#e07a5f'], [96, 15, '#f2cc8f']]) { bean(c, px, py, 16, 12, pc, 3); bean(c, px + 3, py + 3, 10, 2, shade(pc, -0.35), 1); bean(c, px + 3, py + 7, 7, 2, shade(pc, -0.35), 1); }
    bean(c, w / 2 - 13, h - 26, 26, 20, '#6d4c41', 5); bean(c, w / 2 - 10, h - 23, 20, 15, '#8d6e63', 4);
    bead(c, w / 2 + 6, h - 15, 2, '#ffd23f'); blob(c, w / 2 - 5, h - 19, 10, 8, 3, '#c9a227', { shadow: false, prints: false }); c.strokeStyle = '#c9a227'; c.lineWidth = 2.2; c.beginPath(); c.arc(w / 2, h - 19, 3.6, Math.PI, 0); c.stroke();
    txt(c, 'ESCAPE', w / 2, 52, '#f2cc8f', 9);
  };
  DY.escape = (c, w, h, now, st) => {
    const t = tq(now), a = t * 1.3; dot(c, w - 18, 54, 8, '#f4f1de'); c.strokeStyle = '#3d405b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(w - 18, 54); c.lineTo(w - 18 + Math.cos(a) * 6, 54 + Math.sin(a) * 6); c.stroke();
    for (let i = 0; i < Math.min(st.n, 5); i++) { const f = fig(st.id, i), px = 20 + i * 19 + Math.sin(t * 2 + i) * 3, py = 46 + (i % 2) * 6; mini(c, px, py, { col: f.col, skin: f.skin, arm: 0.6 + Math.sin(t * 3 + i) * 0.4, arm2: 0.3, s: 1.1 }); }
    if (st.n > 0 && Math.floor(t * 2) % 5 === 0) sparkle(c, 30 + hash(Math.floor(t * 2) + st.id) * (w - 60), 22, 5, t * 4, '#fff6b0'); // a clue found
  };
  // Lounge (4x2, Dec 10 2026): a back bar with bottles, a neon LOUNGE sign, a curved booth and bar stools; grown-ups
  // sit and sip while it is open (st.n), and the neon hums
  ST.lounge = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 12, '#3c1a5b'); blob(c, 6, 5, w - 12, 18, 6, '#24103a', { shadow: false, prints: false });
    for (let i = 0; i < 9; i++) { const bx = 12 + i * 11.5, col = ['#7bd8ff', '#ffd23f', '#8ce36f', '#ff7b9c', '#c792ff'][i % 5]; bean(c, bx - 2.2, 8 + (i % 2) * 2, 4.4, 10 - (i % 2) * 2, col, 2); dot(c, bx, 7 + (i % 2) * 2, 1.1, shade(col, -0.3)); }
    counter(c, 6, 24, w - 12, 12, '#8d5a3b'); bean(c, w / 2 - 22, 25.5, 44, 8, '#2a1210', 3); txt(c, 'LOUNGE', w / 2, 32.2, '#ff9ff3', 7.4);
    for (let i = 0; i < 5; i++) { const sx = 18 + i * 22; bean(c, sx - 4, 40, 8, 4, '#c2417d', 2); bean(c, sx - 1, 43, 2, 7, '#5a4a5a', 1); }
    blob(c, w - 36, h - 18, 30, 14, 6, '#7b2cbf'); bean(c, w - 32, h - 15, 22, 7, '#9d4edd', 3); dot(c, w - 21, h - 9, 3.4, '#e9c27c');
    c.strokeStyle = '#fff0d2'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(14, h - 15); c.lineTo(20, h - 15); c.lineTo(17, h - 11); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(17, h - 11); c.lineTo(17, h - 7); c.moveTo(15, h - 7); c.lineTo(19, h - 7); c.stroke();
  };
  DY.lounge = (c, w, h, now, st) => {
    const t = tq(now), on = st.n > 0; c.globalAlpha = on ? 0.55 + 0.2 * Math.sin(t * 5) : 0.18; c.strokeStyle = '#ff9ff3'; c.lineWidth = 2; rr(c, w / 2 - 24, 24.5, 48, 10, 4); c.stroke(); c.globalAlpha = 1;
    for (let i = 0; i < Math.min(st.n, 5); i++) { const f = fig(st.id, i); mini(c, 18 + i * 22, 44, { col: f.col, skin: f.skin, arm: 0.5 + (Math.floor(t * 2 + i) % 3 === 0 ? 0.5 : 0), arm2: -0.2, s: 0.95 }); }
    if (on) sparkle(c, 20 + hash(Math.floor(t * 2) + st.id) * (w - 40), 10, 3.5, t * 4, '#fff6b0');
  };
  // Roller Rink (6x4): a wooden oval in a coral clay rail, a disco ball, skaters looping the oval
  ST.rink = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 40, '#e76f51'); blob(c, 12, 12, w - 24, h - 24, 32, '#d4a373', { shadow: false, prints: false });
    c.strokeStyle = 'rgba(120,70,30,.28)'; c.lineWidth = 1; for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(14, 12 + i * (h - 24) / 9); c.lineTo(w - 14, 12 + i * (h - 24) / 9); c.stroke(); }
    blob(c, w / 2 - 34, h / 2 - 12, 68, 24, 12, '#f4a261', { shadow: false, prints: false }); txt(c, 'ROLLER', w / 2, h / 2 + 4, '#7a2e14', 12);
    bean(c, 4, 4, w - 8, 6, shade('#e76f51', 0.25), 3);
  };
  DY.rink = (c, w, h, now, st) => {
    const t = tq(now), cx = w / 2, cy = h / 2, rx = w / 2 - 30, ry = h / 2 - 26;
    c.strokeStyle = 'rgba(80,60,90,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, 12); c.stroke(); bead(c, cx, 16, 6, '#c9d6df');
    for (let k = 0; k < 6; k++) { const ang = t * 1.7 + k; dot(c, cx + Math.cos(ang) * 4, 16 + Math.sin(ang) * 4, 1.2, ['#ff9ff3', '#7bd8ff', '#ffe96b'][k % 3]); }
    for (let i = 0; i < Math.min(st.n, 8); i++) { const f = fig(st.id, i), ang = t * 1.1 + i * (Math.PI * 2 / 8), wob = Math.sin(t * 6 + i) * 0.3;
      mini(c, cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry + 8, { col: f.col, skin: f.skin, arm: 0.9 + wob, arm2: 0.9 - wob, s: 1.15 }); }
  };
  ST.snack = (c, w, h) => { counter(c, 2, 9, w - 4, 22, '#8d5a2b'); awning(c, 0, 0, w, 13, '#e63946', '#fff0d2'); bean(c, 22, 16, 26, 11, '#2a2438', 4); txt(c, 'SNACKS', 35, 24, '#ffe8a3', 7); blob(c, 5, 11, 13, 17, 5, '#d94f4f', { shadow: false, prints: false }); bean(c, 7, 13, 9, 8, '#fff3d6', 3); bead(c, 54, 21, 4, '#d9a05b'); bead(c, 58, 24, 3.2, '#c98a45'); };
  DY.snack = (c, w, h, now, st) => { const t = tq(now), act = st.n > 0; for (let i = 0; i < (act ? 5 : 2); i++) { const k = (t * (act ? 1.6 : 0.5) + i * 0.21) % 1; c.globalAlpha = 1 - k * 0.6; bead(c, 8 + hash(i * 3 + Math.floor(t * 2)) * 7, 20 - Math.sin(k * Math.PI) * 12, 1.8, '#fffbe8'); } c.globalAlpha = 1; if (act) steam(c, 54, 20, t, 3); };
  ST.prizecounter = (c, w, h) => { bean(c, 4, 1, w - 8, 12, '#c9507f', 4); const cols = ['#ffd166', '#7bd8ff', '#ff9ff3', '#8ce36f', '#c792ff', '#ff9f43']; for (let i = 0; i < 6; i++) plush(c, 12 + i * 14.5, 8.5, 3.6, cols[i]); counter(c, 2, 12, w - 4, 19, '#ff70a6'); bean(c, 26, 16, 44, 11, '#7a2a52', 4); txt(c, 'PRIZES', 48, 24.4, '#ffe8a3', 8); bean(c, 76, 17, 14, 9, '#fff0d2', 3); };
  DY.prizecounter = (c, w, h, now, st) => { const t = tq(now), act = st.n > 0; c.strokeStyle = '#fff0d2'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(80, 26); for (let i = 1; i <= 6; i++) c.lineTo(80 + Math.sin(t * (act ? 9 : 2) + i) * 3 + i * 1.6, 26 + i * 0.4); c.stroke(); if (act) sparkle(c, 48 + Math.sin(t * 5) * 16, 6, 5, t * 4, '#fff6b0'); };
  ST.soda = (c, w, h) => { blob(c, 5, 2, 22, 28, 6, '#d00000'); bean(c, 8, 5, 16, 9, '#fff0d2', 4); txt(c, 'SODA', 16, 12, '#d00000', 6); bean(c, 9, 16, 14, 9, '#2a0a0a', 3); for (let i = 0; i < 3; i++) bead(c, 12 + i * 4.2, 20.5, 1.9, ['#ff9f1c', '#7bd8ff', '#8ce36f'][i]); bean(c, 20, 26, 5, 2.4, '#999', 1); bead(c, 10, 26.6, 1.5, '#ffd23f'); };
  DY.soda = (c, w, h, now, st) => { const t = tq(now), act = st.n > 0; if (!act) return; for (let i = 0; i < 5; i++) { const k = (t * 1.3 + i * 0.2) % 1; c.globalAlpha = 1 - k; dot(c, 10 + hash(i + 3) * 12, 26 - k * 14, 1 + hash(i) * 1.2, '#fff'); } c.globalAlpha = 1; };
  ST.pizza = (c, w, h) => { counter(c, 2, 12, w - 4, 19, '#b4532a'); c.fillStyle = '#fff0d2'; for (let i = 0; i < 12; i++) if (i % 2) { rr(c, 4 + i * 7.6, 13, 7.6, 4, 1); c.fill(); } blob(c, 8, 0, 32, 20, 12, '#8c3b22'); bean(c, 14, 6, 20, 13, '#2a1008', 8); blob(c, 62, 4, 24, 10, 3, '#f4e2c0', { shadow: false, prints: false }); bean(c, 64, 6, 20, 5, '#d94f4f', 2); bean(c, 44, 19, 32, 9, '#2a2438', 4); txt(c, 'PIZZA', 60, 26, '#ffe8a3', 7); };
  DY.pizza = (c, w, h, now, st) => { const t = tq(now), act = st.n > 0; for (let i = 0; i < 4; i++) { c.globalAlpha = 0.85; bean(c, 17 + i * 4.5 + Math.sin(t * 9 + i * 2) * 1.2, 11 + Math.sin(t * 7 + i) * 1.4, 4, 5 + (i % 2) * 2, i % 2 ? '#ff9f1c' : '#ffd23f', 2); } c.globalAlpha = 1; steam(c, 24, 2, t, 3); if (act) { const k = (t * 1.5) % 1, tx = 50, ty = 14 - Math.sin(k * Math.PI) * 11; c.save(); c.translate(tx, ty); c.rotate(t * 8); dot(c, 0, 0, 5.5, '#e8b25c'); dot(c, 0, 0, 4.6, '#d94f4f'); dot(c, -1.4, -1, 1.2, '#fff0b0'); dot(c, 1.6, 1, 1.2, '#fff0b0'); c.restore(); } };
  ST.restroom = (c, w, h) => { blob(c, 2, 2, w - 4, h - 4, 10, '#bfe3f2'); bean(c, 2, 2, w - 4, 14, '#6aa9c9', 8); bean(c, 20, 3, 24, 11, '#fff0d2', 4); txt(c, 'WC', 32, 12.4, '#2a6a8a', 8.4); bean(c, 9, 20, 20, 38, '#8ec5dd', 5); bean(c, 35, 20, 20, 38, '#f2b6c8', 5); dot(c, 19, 28, 3.2, '#2a6a8a'); bean(c, 16, 32, 6, 9, '#2a6a8a', 2.6); dot(c, 45, 28, 3.2, '#a2385d'); c.fillStyle = '#a2385d'; c.beginPath(); c.moveTo(45, 31); c.lineTo(41, 41); c.lineTo(49, 41); c.closePath(); c.fill(); bead(c, 26, 40, 1.4, '#ffd23f'); bead(c, 38, 40, 1.4, '#ffd23f'); };
  DY.restroom = (c, w, h, now, st) => { const t = tq(now); if (st.n > 0) { const sw = 0.55 + 0.25 * Math.sin(t * 6); c.fillStyle = '#2a4a5a'; rr(c, 9, 20, 20 * (1 - sw * 0.0), 38, 5); c.fill(); bean(c, 9, 20, 20 * sw, 38, '#8ec5dd', 5); } };
  ST.giftshop = (c, w, h) => { counter(c, 2, 12, w - 4, 19, '#2a9d8f'); awning(c, 0, 0, w, 14, '#2a9d8f', '#ffe08a'); bean(c, 33, 16, 30, 11, '#1f4f4a', 4); txt(c, 'GIFTS', 48, 24.2, '#ffe8a3', 8); plush(c, 12, 22, 4.2, '#ff9ff3'); bean(c, 70, 17, 8, 9, '#fff', 3); bean(c, 80, 18, 9, 9, '#ffd166', 3); bead(c, 20, 25, 2.6, '#7bd8ff'); };
  ST.proshop = (c, w, h) => { counter(c, 2, 12, w - 4, 19, '#1d3557'); awning(c, 0, 0, w, 14, '#1d3557', '#ffd23f'); bean(c, 33, 16, 30, 11, '#0b132b', 4); txt(c, 'PRO SHOP', 48, 24.2, '#ffd23f', 7); bead(c, 12, 22, 4.4, '#3b6fd4'); bead(c, 22, 23, 4, '#d4533b'); bean(c, 68, 17, 9, 9, '#e9c27c', 3); bean(c, 80, 18, 10, 8, '#7b2cbf', 3); };
  DY.giftshop = (c, w, h, now, st) => { const t = tq(now); sparkle(c, 70 + Math.sin(t * 2) * 14, 8, 4, t * 3, '#fff'); if (st.n > 0) { c.save(); c.translate(84, 14); c.rotate(Math.sin(t * 6) * 0.3); bean(c, -4, 0, 9, 10, '#ff6b6b', 3); c.restore(); } };
  // Front Desk (Dec 7 2026): a long check-in counter with a bell, a shoe cubby and a CHECK-IN sign
  ST.desk = (c, w, h) => { blob(c, 1, 0, w - 2, 14, 5, '#1d3a44'); for (let i = 0; i < 6; i++) bean(c, 6 + i * 14.5, 2.5, 11.5, 4.6, i % 2 ? '#e9c27c' : '#7bd8ff', 2); counter(c, 1, 12, w - 2, 19, '#264653'); bean(c, w / 2 - 22, 17, 44, 9, '#10262d', 4); txt(c, 'CHECK-IN', w / 2, 24, '#ffd23f', 7.2); dot(c, 12, 15, 3.2, '#ffd23f'); dot(c, 12, 13.6, 1.2, '#fff6cf'); bean(c, w - 22, 14, 14, 5, '#f4f1de', 2); };
  DY.desk = (c, w, h, now, st) => { if (st.n > 0) { c.fillStyle = 'rgba(255,210,63,' + (0.35 + 0.25 * Math.sin(now * 6)) + ')'; c.beginPath(); c.arc(12, 13, 6, 0, 7); c.fill(); } };
  ST.camera = (c, w, h) => { blob(c, 9, 3, 14, 6, 3, '#495057'); blob(c, 4, 9, 22, 13, 5, '#343a40'); dot(c, 22, 15.5, 4.2, '#111'); dot(c, 22, 15.5, 2, '#4cc9f0'); };
  DY.camera = (c, w, h, now) => { if (Math.floor(now * 1.5) % 2) dot(c, 8, 12, 1.8, '#ff2d55'); };
  // Staff Room (Dec 7 2026): a green door, a little sofa, a kettle and a STAFF sign
  ST.staffroom = (c, w, h) => { blob(c, 1, 1, w - 2, h - 2, 8, '#a7c957'); bean(c, 4, 4, w - 8, 12, '#386641', 4); txt(c, 'STAFF', w / 2, 12.6, '#f2e8cf', 7); bean(c, 6, h - 26, 30, 14, '#bc4749', 5); bean(c, 8, h - 32, 26, 8, '#9c3a3c', 4); bean(c, w - 22, 22, 14, 30, '#386641', 3); dot(c, w - 11, 38, 1.6, '#ffd23f'); bead(c, 44, h - 20, 4, '#f2e8cf'); };
  DY.staffroom = (c, w, h, now, st) => { const t = tq(now); for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i * 0.33) % 1; c.globalAlpha = (1 - k) * 0.7; dot(c, 44 + Math.sin(t * 3 + i) * 1.5, h - 26 - k * 10, 1.4 + k, '#fff'); } c.globalAlpha = 1; };
  ST.locker = (c, w, h) => { blob(c, 1, 1, w - 2, h - 2, 5, '#3c5a73'); for (let i = 0; i < 4; i++) { bean(c, 4 + i * 14.5, 4, 12.5, h - 9, '#577590', 3); dot(c, 14 + i * 14.5, h / 2, 1.5, '#ffd23f'); } };
  ST.shoes = (c, w, h) => { blob(c, 2, 0, w - 4, 15, 5, '#6b0f1a'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { bean(c, 5 + i * 14.4, 2.4 + j * 6.3, 12.6, 5.4, '#3d0710', 2); bean(c, 7 + i * 14.4, 3.6 + j * 6.3, 8.6, 3.2, (i + j) % 2 ? '#7bd8ff' : '#fff0d2', 1.5); } counter(c, 2, 14, w - 4, 17, '#c1121f'); bean(c, 17, 18, 30, 9, '#2a0a0a', 4); txt(c, 'SHOES', 32, 25, '#ffe8a3', 7.4); };
  ST.sanitizer = (c, w, h) => { blob(c, 5, 4, 22, 24, 7, '#00b4d8'); bean(c, 8, 7, 16, 6, '#caf0f8', 3); bean(c, 9, 16, 14, 8, '#07324a', 3); dot(c, 16, 10, 2, '#0077b6'); bead(c, 23, 26, 1.4, '#ffd23f'); };
  DY.sanitizer = (c, w, h, now, st) => { const t = tq(now), act = st.n > 0 || true; for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i * 0.25) % 1; c.globalAlpha = (1 - k) * 0.9; dot(c, 12 + hash(i + Math.floor(t)) * 8, 22 - k * 9, 1.2 + (1 - k), '#d8f6ff'); } c.globalAlpha = 1; sparkle(c, 12 + Math.sin(t * 3) * 6, 18, 3.4, t * 5, '#fff'); if (Math.floor(t * 2) % 2) dot(c, 16, 10, 2.2, '#ff7b9c'); };
  ST.ballreturn = (c, w, h) => { blob(c, 3, 8, 26, 21, 11, '#6b7480'); bean(c, 7, 16, 18, 9, '#242a33', 4); bean(c, 7, 10, 12, 3, 'rgba(255,255,255,.3)', 1.5); };
  DY.ballreturn = (c, w, h, now, st) => { const t = tq(now), k = (t * 0.6) % 1; bead(c, 12 + k * 8, 17 + Math.sin(k * 6) * 0.8, 3.8, '#3b6fd4'); bead(c, 22, 14.5, 4.4, '#d4533b'); };
  ST.ballrack = (c, w, h, v) => { blob(c, 2, 5, w - 4, 25, 6, '#6d597a'); bean(c, 4, 6, w - 8, 5, shade('#6d597a', 0.3), 2.5); const cols = ['#3b6fd4', '#d4533b', '#3bb36f', '#a35bd4', '#ffd23f', '#ff7b9c']; for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) bead(c, 8.5 + i * 9.4, 14.4 + r * 9, 4, cols[(i + r * 2 + v) % 6]); };
  ST.party = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 14, '#ff9bc2'); blob(c, 8, 8, w - 16, h - 16, 10, '#ffd6e8', { shadow: false, prints: true });
    for (let i = 0; i < 26; i++) { c.fillStyle = PALETTE[i % 7]; rr(c, 12 + hash(i) * (w - 28), 12 + hash(i + 9) * (h - 28), 4, 2.4, 1.2); c.fill(); }
    blob(c, 34, 36, 60, 28, 11, '#fff0d2'); c.fillStyle = '#ff70a6'; for (let i = 0; i < 6; i++) rr(c, 40 + i * 9, 38, 4.5, 24, 2), c.fill();
    for (const [px, py] of [[44, 46], [84, 46], [52, 56], [76, 56]]) { dot(c, px, py, 4.2, '#ffffff'); dot(c, px, py, 2.6, '#f1e4ec'); } // clean plates: the cake comes out only for a party (DY.party, st.cake)
    for (const [gx, gy, gc] of [[100, 60, '#7b8cff'], [108, 68, '#ffd23f'], [96, 72, '#4ecdc4']]) { bean(c, gx, gy, 12, 11, gc, 3); c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, gx + 5, gy, 2.4, 11, 1); c.fill(); }
  };
  DY.party = (c, w, h, now, st) => {
    const t = tq(now); lights(c, w, 4, now);
    for (let i = 0; i < 3; i++) { const bx = 16 + i * 11, by = 56 - Math.sin(t * 2 + i * 1.7) * 4; c.strokeStyle = 'rgba(40,20,50,.5)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(bx, by + 8); c.lineTo(bx + Math.sin(t + i) * 2, by + 24); c.stroke(); ell(c, bx, by, 7, 8.4); c.fillStyle = shade(['#ff6b6b', '#7bd8ff', '#ffd23f'][i], -0.25); c.fill(); ell(c, bx - 0.8, by - 0.8, 6.2, 7.6); c.fillStyle = ['#ff6b6b', '#7bd8ff', '#ffd23f'][i]; c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, bx - 2.4, by - 3, 1.8, 2.6, -0.4); c.fill(); }
    if (st.cake) { // Dec 10 2026 (Andy: "the cake is never going away"): the cake and its lit candles only while a party is on
      bean(c, 54, 26, 20, 12, '#ffb3d1', 5); bean(c, 58, 18, 12, 10, '#fff', 4); for (let i = 0; i < 3; i++) bean(c, 60 + i * 3.4, 12, 1.8, 6, ['#7bd8ff', '#ffd23f', '#8ce36f'][i], 0.9);
      for (let i = 0; i < 3; i++) { const fl = 1 + (Math.floor(t * 8 + i) % 2) * 0.5; c.fillStyle = '#ffb703'; ell(c, 60 + i * 3.4, 10, 1.4, 2.2 * fl); c.fill(); } }
    if (st.n > 0) { sparkle(c, 30 + Math.sin(t * 3) * 20, 40, 5, t * 4, '#fff6b0'); sparkle(c, 98 + Math.sin(t * 2) * 10, 30, 4, t * 5, '#ffd0f0'); }
  };
  // Lane Table (2x1): a round clay table with four stools, where bowlers wait their turn (and Servers bring orders)
  ST.lanetable = (c, w, h) => { for (const [x, y] of [[9, 6], [w - 9, 6], [9, h - 6], [w - 9, h - 6]]) { blob(c, x - 5, y - 4, 10, 8, 4, '#5a3412', { prints: false }); bean(c, x - 4, y - 3, 8, 4, '#c26a3a', 2); }
    blob(c, w / 2 - 18, h / 2 - 9, 36, 18, 8, '#8d5a3b'); bean(c, w / 2 - 15, h / 2 - 7, 30, 10, '#b07a4f', 5); dot(c, w / 2 - 6, h / 2 - 2, 2.6, '#ffd23f'); dot(c, w / 2 + 6, h / 2 - 1, 2.2, '#ff6b6b'); };
  DY.lanetable = (c, w, h, now, st) => { if (st && st.n) { const t = tq(now); for (let i = 0; i < Math.min(4, st.n); i++) sparkle(c, w / 2 - 12 + i * 8, h / 2 - 8 + Math.sin(t * 3 + i) * 2, 2.5, t * 4 + i, '#fff6b0'); } };
  ST.bench = (c, w, h) => { blob(c, 4, 4, 24, 8, 3.5, '#7a4a1e', { prints: false }); blob(c, 4, 13, 24, 9, 4, '#a35f2b'); bean(c, 6, 21, 4, 7, '#5a3412', 1.8); bean(c, 22, 21, 4, 7, '#5a3412', 1.8); };
  ST.bin = (c, w, h) => { blob(c, 9, 8, 14, 21, 5, '#6b7280'); c.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 3; i++) rr(c, 12 + i * 4, 12, 1.6, 14, 0.8), c.fill(); blob(c, 7, 4, 18, 7, 3.5, '#9aa1ad', { prints: false }); dot(c, 16, 7, 2, '#555'); };
  ST.plant = (c, w, h) => { blob(c, 9, 19, 14, 10, 4, '#c26a3a'); bean(c, 8, 18, 16, 4, '#d98150', 2); };
  DY.plant = (c, w, h, now) => { const t = tq(now); for (const [lx, ly, lr, a, cc] of [[11, 10, 6, -0.5, '#2f9e44'], [21, 10, 6, 0.5, '#2f9e44'], [16, 6, 7, 0, '#3fb957'], [14, 14, 5, -0.2, '#51cf66'], [19, 14, 5, 0.2, '#51cf66']]) { c.save(); c.translate(16, 20); c.rotate(Math.sin(t * 1.5 + lx) * 0.06); ell(c, lx - 16, ly - 20, lr * 0.8, lr * 1.5, a); c.fillStyle = shade(cc, -0.25); c.fill(); ell(c, lx - 16.6, ly - 20.6, lr * 0.74, lr * 1.4, a); c.fillStyle = cc; c.fill(); c.restore(); } };
  ST.scoreboard = (c, w, h) => { blob(c, 2, 2, w - 4, h - 4, 7, '#2a2342'); bean(c, 6, 6, w - 12, h - 12, '#05070f', 4); dot(c, 6, 5, 1.8, '#ffd23f'); dot(c, w - 6, 5, 1.8, '#ffd23f'); };
  DY.scoreboard = (c, w, h, now, st) => { const t = tq(now); txt(c, st.text || '0-0-0', w / 2, h / 2 + 4, Math.floor(t * 3) % 8 === 0 ? '#c8ffdc' : '#7dffb0', 11); c.fillStyle = 'rgba(125,255,176,.07)'; rr(c, 6, 6, w - 12, h - 12, 4); c.fill(); };
  ST.fountain = (c, w, h) => { blob(c, 4, 4, 56, 56, 26, '#e8dcc0'); bean(c, 9, 9, 46, 46, '#4cc9f0', 21); c.fillStyle = 'rgba(255,255,255,.3)'; ell(c, 22, 18, 10, 3, -0.4); c.fill(); blob(c, 25, 24, 14, 18, 6, '#e8dcc0'); bean(c, 21, 20, 22, 7, '#f4ead2', 3.5); for (const [cx2, cy2] of [[18, 44], [44, 40], [40, 20]]) dot(c, cx2, cy2, 1.2, '#ffd23f'); };
  DY.fountain = (c, w, h, now) => { const t = tq(now); for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; c.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.7})`; c.lineWidth = 1.6; ell(c, 32, 40, 8 + k * 16, 4 + k * 8); c.stroke(); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, k = (t * 1.2 + i * 0.13) % 1, r = k * 13; c.globalAlpha = 1 - k * 0.5; dot(c, 32 + Math.cos(a) * r, 22 - Math.sin(k * Math.PI) * 9 + k * 6 + Math.sin(a) * r * 0.4, 1.6, '#d8f6ff'); } c.globalAlpha = 1; };
  ST.neon = (c, w, h) => { bean(c, 12, 20, 8, 10, '#4a3a5c', 3); blob(c, 3, 3, 26, 18, 6, '#2a1838'); };
  DY.neon = (c, w, h, now) => { const t = tq(now), fl = Math.floor(t * 4 + 3) % 11 === 0 ? 0.55 : 1; for (const [lw, a] of [[8, 0.12], [5, 0.25]]) { c.strokeStyle = `rgba(255,0,110,${a * fl})`; c.lineWidth = lw; rr(c, 4, 4, 24, 16, 6); c.stroke(); } c.strokeStyle = `rgba(255,120,180,${fl})`; c.lineWidth = 1.6; rr(c, 4, 4, 24, 16, 6); c.stroke(); c.save(); c.globalAlpha = fl; txt(c, 'OPEN', 16, 15, '#ff7bb5', 9); c.restore(); };

  // ---- the Fun zone (Dec 9 2026): the laser room on the floor is a small side room (the arena is behind its door, in the
  // course designer); a pool table; long-drive bays facing a net; a DJ booth and a skate rental for the rink. st.fz (from
  // game.js): { ev: rink event, theme, lv, best: today's best drive, music, guard, dj }
  const LZ_THEME = { neon: ['#ff4fd8', '#7b2cbf'], space: ['#7bd8ff', '#3a5a9f'], jungle: ['#a7e36b', '#3f7a2a'] };
  ST.laser = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 12, '#2b1a46');                                            // the room's walls
    blob(c, 12, 28, w - 24, h - 78, 8, '#0d0719', { shadow: false, prints: false });        // the window onto the arena
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(12 + i * (w - 24) / 6, 30); c.lineTo(12 + i * (w - 24) / 6, h - 52); c.stroke(); }
    bean(c, 10, h - 46, w - 20, 34, '#3a2a5c', 6);                                          // the lobby corridor
    for (let i = 0; i < 5; i++) { bean(c, 16 + i * 12, h - 42, 9, 14, ['#ff4d6d', '#4ea8ff'][i % 2], 3); }  // vests on the rack
    bean(c, w - 52, h - 40, 36, 10, '#5a3a8a', 4);                                          // a bench
    bean(c, w / 2 - 17, h - 30, 34, 28, '#6b4a9a', 5); bean(c, w / 2 - 13, h - 26, 26, 22, '#8a64c0', 4); dot(c, w / 2 + 8, h - 15, 2, '#ffd23f'); // the door
    bean(c, w / 2 - 56, 5, 112, 20, '#14091f', 7);                                          // the sign
  };
  DY.laser = (c, w, h, now, st) => {
    const t = tq(now), F = st.fz || {}, th = LZ_THEME[F.theme] || LZ_THEME.neon, fl = Math.floor(t * 4 + st.id) % 13 === 0 ? 0.5 : 1;
    for (const [lw, a] of [[6, 0.15], [3, 0.35]]) { c.strokeStyle = th[0]; c.globalAlpha = a * fl; c.lineWidth = lw; rr(c, w / 2 - 54, 6, 108, 18, 7); c.stroke(); } c.globalAlpha = 1;
    txt(c, 'LASER TAG', w / 2, 20, th[0], 12);
    c.save(); rr(c, 12, 28, w - 24, h - 78, 8); c.clip(); c.fillStyle = th[1]; c.globalAlpha = 0.25; c.fillRect(12, 28, w - 24, h - 78); c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { c.globalAlpha = 0.18; dot(c, 30 + ((t * 9 * (0.5 + i * 0.3) + i * 60) % (w - 50)), 46 + i * 18, 18, '#b48cff'); } c.globalAlpha = 1; // fog drifting past the window
    const n = Math.min(st.n || 0, 8); const ps = [];
    for (let i = 0; i < n; i++) ps.push({ x: 22 + hash(i * 7 + Math.floor(t * 1.2) + st.id) * (w - 44), y: 40 + hash(i * 13 + Math.floor(t * 1.2) + st.id) * (h - 100), col: i % 2 ? '#ff4d6d' : '#4ea8ff' });
    for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; if (ps.length > 1 && p.col !== q.col && Math.floor(t * 3 + i) % 3 === 0) { c.strokeStyle = p.col; c.lineWidth = 2; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(p.x, p.y - 6); c.lineTo(q.x, q.y - 6); c.stroke(); c.globalAlpha = 1; sparkle(c, q.x, q.y - 6, 4, t * 3 + i, '#fff'); } }
    for (const p of ps) { dot(c, p.x, p.y - 4, 4.5, p.col); dot(c, p.x, p.y - 10, 3, '#f3c09f'); }
    c.restore();
    if (n) { bean(c, w - 66, h - 64, 58, 13, '#c1121f', 5); txt(c, 'MATCH ON · ' + n, w - 37, h - 54.5, '#fff', 7.5); }
    else { bean(c, w - 58, h - 64, 50, 13, '#2a1838', 5); txt(c, 'NEXT GAME', w - 33, h - 54.5, '#c9b3e8', 7); }
  };
  // Pool Table (3x2): a wooden rail, the felt (green, blue club felt, red tournament cloth), six pockets, a rack waiting
  const FELT_COL = ['#1b7a43', '#1f5fa8', '#8a1f2e'];
  ST.pool = (c, w, h) => {
    blob(c, 4, 6, w - 8, h - 12, 9, '#6b3d1f');
    for (const [px, py] of [[6, 8], [w / 2, 7], [w - 6, 8], [6, h - 8], [w / 2, h - 7], [w - 6, h - 8]]) dot(c, px, py, 4, '#0b0b0b');
  };
  DY.pool = (c, w, h, now, st) => {
    const t = tq(now), F = st.fz || {}, fx = 12, fy = 13, fw = w - 24, fh = h - 26; c.fillStyle = FELT_COL[F.lv || 0]; rr(c, fx, fy, fw, fh, 3); c.fill();
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(fx + fw * 0.25, fy, 1, fh);
    const cols = ['#f2c12e', '#2a5fd4', '#d93a2f', '#7b3fb0', '#f07b22', '#2a9d4b', '#8a2b1f', '#1a1a1a'];
    if (!st.n) { let k = 0; for (let r = 0; r < 4; r++) for (let j = 0; j <= r; j++) dot(c, fx + fw * 0.7 + r * 4.4, fy + fh / 2 + (j - r / 2) * 5, 2.3, cols[(k++) % 8]); dot(c, fx + fw * 0.25, fy + fh / 2, 2.4, '#f8f4e8'); return; }
    for (let i = 0; i < 9; i++) { const a = hash(i + st.id) * TAU + t * 0.6 * (i % 3), r = 6 + hash(i + 9) * 14; dot(c, fx + fw / 2 + Math.cos(a) * r * 1.6, fy + fh / 2 + Math.sin(a) * r * 0.7, 2.3, i ? cols[i % 8] : '#f8f4e8'); }
    for (let i = 0; i < Math.min(st.n, 2); i++) { const f = fig(st.id, i), px = i ? w - 4 : 4, py = h / 2 + 10, sw = Math.sin(t * 3 + i * 2); mini(c, px, py, { col: f.col, skin: f.skin, arm: 0.6 + sw * 0.2, s: 1.0 }); c.strokeStyle = '#d9b26b'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(px + (i ? -2 : 2), py - 8); c.lineTo(px + (i ? -22 : 22) + sw * 3, py - 14); c.stroke(); }
  };
  // Long-Drive Bays (6x3): three mats facing a big net, a screen with the day's longest drive
  ST.drive = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 10, '#2f5d36');
    blob(c, 8, 8, w - 16, 26, 5, '#1e3a24', { shadow: false, prints: false }); c.strokeStyle = 'rgba(220,255,220,.28)'; c.lineWidth = 1;
    for (let x = 10; x < w - 10; x += 6) { c.beginPath(); c.moveTo(x, 9); c.lineTo(x, 33); c.stroke(); } for (let y = 12; y < 33; y += 6) { c.beginPath(); c.moveTo(9, y); c.lineTo(w - 9, y); c.stroke(); }
    for (let i = 0; i < 3; i++) { const bx = 10 + i * (w - 20) / 3; bean(c, bx + 6, h - 30, (w - 20) / 3 - 12, 22, '#3f9a4c', 4); bean(c, bx + (w - 20) / 6 - 5, h - 22, 10, 6, '#7a5a3a', 2); if (i) { c.fillStyle = '#20402a'; c.fillRect(bx - 1, h - 36, 3, 30); } }
    bean(c, w / 2 - 34, 38, 68, 18, '#0b132b', 4);
  };
  DY.drive = (c, w, h, now, st) => {
    const t = tq(now), F = st.fz || {}; txt(c, F.best ? 'BEST ' + F.best + ' YD' : 'LONG DRIVE', w / 2, 51, F.best ? '#ffd23f' : '#7dffb0', 9);
    if (F.lv) for (let i = 0; i < 3; i++) dot(c, 18 + i * (w - 20) / 3, 44, 2, ['#7bd8ff', '#ff9f1c'][F.lv - 1] || '#fff');
    for (let i = 0; i < Math.min(st.n || 0, 3); i++) {
      const f = fig(st.id, i), bx = 10 + i * (w - 20) / 3 + (w - 20) / 6, k = (t * 0.7 + i * 0.37) % 1, sw = k < 0.3 ? -0.8 + k * 6 : 1;
      mini(c, bx - 9, h - 12, { col: f.col, skin: f.skin, arm: 0.2 + Math.max(0, sw) * 0.6, s: 1.1, hat: i % 2 ? '#2f5fb8' : null });
      c.strokeStyle = '#ddd'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx - 7, h - 20); c.lineTo(bx - 7 + Math.cos(-1.6 + sw * 1.6) * 12, h - 20 + Math.sin(-1.6 + sw * 1.6) * 12); c.stroke();
      if (k > 0.3) { const f2 = (k - 0.3) / 0.7; dot(c, lerp(bx, bx + (hash(i + Math.floor(t)) - 0.5) * 30, f2), lerp(h - 20, 20, f2) - Math.sin(f2 * Math.PI) * 10, 1.8, '#fff'); } else dot(c, bx, h - 19, 1.8, '#fff');
    }
  };
  // DJ Booth (2x1): two turntables, a laptop, lights in the colours of the music
  const DJ_COL = { disco: ['#ff4fd8', '#ffd23f', '#7bd8ff'], '80s': ['#00f5d4', '#f15bb5', '#fee440'], pop: ['#ffd23f', '#ff6b6b', '#4ecdc4'] };
  ST.djbooth = (c, w, h) => { counter(c, 2, 10, w - 4, 21, '#3c096c'); for (const x of [14, w - 14]) { dot(c, x, 18, 7, '#111'); dot(c, x, 18, 2.2, '#888'); } bean(c, w / 2 - 8, 12, 16, 10, '#c9d6df', 2); bean(c, w / 2 - 14, 2, 28, 8, '#240046', 3); };
  DY.djbooth = (c, w, h, now, st) => { const t = tq(now), cols = DJ_COL[(st.fz && st.fz.music) || 'disco']; for (let i = 0; i < 3; i++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + i * 2); dot(c, w / 2 - 10 + i * 10, 6, 2.6, cols[i]); } c.globalAlpha = 1; for (const x of [14, w - 14]) { c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 18); c.lineTo(x + Math.cos(t * 4) * 6, 18 + Math.sin(t * 4) * 6); c.stroke(); } };
  // Skate Rental (2x1): a counter with pairs of skates on the shelf
  ST.skaterental = (c, w, h) => { blob(c, 2, 0, w - 4, 15, 5, '#7a2e14'); for (let i = 0; i < 4; i++) { bean(c, 6 + i * 14, 3, 11, 7, ['#f4a261', '#e9c46a', '#2a9d8f', '#e76f51'][i], 3); dot(c, 8 + i * 14, 11, 1.6, '#222'); dot(c, 14 + i * 14, 11, 1.6, '#222'); } counter(c, 2, 14, w - 4, 17, '#e76f51'); bean(c, 12, 18, 40, 9, '#3a1408', 4); txt(c, 'SKATES', 32, 25, '#ffe8a3', 7.2); };
  // the Roller Rink's events: Couples Skate (pairs and hearts), Limbo (a bar and a line), the Rink Guard on the edge
  const rinkBase = DY.rink;
  DY.rink = (c, w, h, now, st) => {
    const F = st.fz || {}, t = tq(now), cx = w / 2, cy = h / 2, rx = w / 2 - 30, ry = h / 2 - 26;
    if (F.dj) { const cols = DJ_COL[F.music] || DJ_COL.disco; for (let i = 0; i < 4; i++) { const a = t * 1.3 + i * 1.6; c.globalAlpha = 0.16; dot(c, cx + Math.cos(a) * rx * 0.6, cy + Math.sin(a) * ry * 0.6, 22, cols[i % 3]); } c.globalAlpha = 1; }
    if (F.ev === 'couples') {
      for (let i = 0; i < Math.max(2, Math.ceil(Math.min(st.n || 0, 8) / 2)); i++) { const ang = t * 0.9 + i * (TAU / 4), f1 = fig(st.id, i * 2), f2 = fig(st.id, i * 2 + 1), x = cx + Math.cos(ang) * rx, y = cy + Math.sin(ang) * ry + 8;
        mini(c, x - 4, y, { col: f1.col, skin: f1.skin, arm: 0.5, arm2: 1.4, s: 1.1 }); mini(c, x + 4, y, { col: f2.col, skin: f2.skin, arm: 1.4, arm2: 0.5, s: 1.1 }); }
      for (let i = 0; i < 5; i++) { const k = (t * 0.5 + i * 0.2) % 1; c.globalAlpha = 1 - k; txt(c, '♥', 20 + hash(i + 3) * (w - 40), h - 14 - k * (h - 30), '#ff70a6', 10); } c.globalAlpha = 1;
      txt(c, 'COUPLES SKATE', cx, cy + 4, '#ffd6ff', 10);
    } else if (F.ev === 'limbo') {
      const by = cy + 2; c.fillStyle = '#5a3412'; c.fillRect(cx - 26, by - 14, 3, 22); c.fillRect(cx + 23, by - 14, 3, 22); c.fillStyle = '#ffd23f'; c.fillRect(cx - 26, by - 2 + Math.sin(t) * 2, 52, 3);
      for (let i = 0; i < Math.min(Math.max(st.n || 0, 3), 6); i++) { const f = fig(st.id, i), k = (t * 0.35 + i / 6) % 1, x = lerp(cx - 70, cx + 70, k), low = Math.abs(x - cx) < 18; mini(c, x, by + 8, { col: f.col, skin: f.skin, arm: low ? 1.6 : 0.8, arm2: low ? 1.6 : 0.8, s: low ? 0.8 : 1.1 }); }
      txt(c, 'LIMBO!', cx, cy - 14, '#ffe96b', 11);
    } else rinkBase(c, w, h, now, st);
    if (F.guard) { const a = -t * 0.7 + 1, x = cx + Math.cos(a) * (rx + 12), y = cy + Math.sin(a) * (ry + 10) + 8; mini(c, x, y, { col: '#e76f51', skin: '#f1c27d', arm: 0.9, arm2: 0.3, s: 1.2, hat: '#ffd23f' }); }
  };

  // Movie Theater (5x4): a red-brick screening room, a marquee with tonight's film, poster frames and the doors
  ST.theater = (c, w, h) => {
    blob(c, 2, 2, w - 4, h - 4, 10, '#7a1f2e');
    c.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 34; y < h - 8; y += 8) for (let x = 6 + ((y / 8) % 2) * 6; x < w - 8; x += 12) c.fillRect(x, y, 10, 1.4);
    bean(c, 8, 6, w - 16, 26, '#1d0b12', 6);                                                  // the marquee board
    for (const px of [12, w - 38]) { bean(c, px, 40, 26, 36, '#f2e3c6', 3); bean(c, px + 3, 43, 20, 30, '#3a2a5c', 2); } // poster frames
    bean(c, w / 2 - 24, h - 34, 48, 32, '#3b0d17', 5); for (const dx of [-21, 1]) bean(c, w / 2 + dx, h - 31, 20, 28, '#a4161a', 4); dot(c, w / 2 - 3, h - 17, 1.8, '#ffd23f'); dot(c, w / 2 + 3, h - 17, 1.8, '#ffd23f');
    bean(c, w / 2 - 32, h - 40, 64, 6, '#ffd23f', 3);                                          // the awning over the doors
  };
  DY.theater = (c, w, h, now, st) => {
    const t = tq(now), F = st.fz || {}, title = (F.film || 'COMING SOON').toUpperCase();
    for (let i = 0; i < 22; i++) { const on = F.reduce ? true : (Math.floor(t * 6) + i) % 3 !== 0, x = 10 + i * (w - 20) / 21; dot(c, x, 8, 1.6, on ? '#ffe96b' : '#7a5a10'); dot(c, x, 30, 1.6, on ? '#ffe96b' : '#7a5a10'); }
    const fs = Math.max(6, Math.min(10, (w - 24) / Math.max(8, title.length) * 1.7)); txt(c, title.length > 30 ? title.slice(0, 29) + '…' : title, w / 2, 23, '#fff3c4', fs); txt(c, 'NOW SHOWING', w / 2, 15, '#ffb3c1', 5.5);
    const pc = ['#ff6a45', '#4ecdc4', '#ffd23f', '#c792ff']; for (const [i, px] of [[0, 12], [1, w - 38]]) { c.fillStyle = pc[(i + Math.floor(hash(st.id) * 4)) % 4]; c.fillRect(px + 5, 47, 16, 10); c.fillStyle = '#fff6'; c.fillRect(px + 5, 60, 16, 2); c.fillRect(px + 5, 64, 12, 2); }
    if (F.sold) { bean(c, w / 2 - 26, 36, 52, 12, '#c1121f', 4); txt(c, 'SOLD OUT', w / 2, 45, '#fff', 7.5); }
    if (F.inside) { c.fillStyle = 'rgba(160,200,255,' + (0.18 + 0.12 * Math.sin(t * 5)) + ')'; c.fillRect(w / 2 - 20, h - 30, 40, 4); bean(c, w - 30, h - 46, 22, 10, '#2a1838', 4); txt(c, F.inside + ' in', w - 19, h - 38.5, '#ffe9b8', 6); }
    if (F.lv) txt(c, F.lv === 2 ? 'MEGA' : '2 SCREENS', w / 2, 40 + (F.sold ? 14 : 0), '#ffd23f', 6);
  };

  const itemCache = {};
  function itemSprite(type, w, h, v) {
    const key = type + '|' + w + 'x' + h + '|' + v; if (itemCache[key]) return itemCache[key];
    const S = 2, cv = root.document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
    const c = cv.getContext('2d'); c.scale(S, S); if (ST[type]) ST[type](c, w, h, v);
    return (itemCache[key] = cv);
  }
  // Draw one attraction / amenity / decor piece in pixel rect (x,y,w,h). st: { id, n (people using it), text }
  function item(c, type, x, y, w, h, now, st) {
    st = st || {}; const id = st.id || 0, v = type === 'arcade' || type === 'ballrack' ? Math.floor(hash(id * 7 + 3) * 6) : 0;
    const sp = itemSprite(type, w, h, v);
    c.save(); c.translate(x + jit(id + 11, now, 0.5), y + jit(id + 12, now, 0.5)); c.rotate(jit(id + 13, now, 0.003));
    c.drawImage(sp, 0, 0, w, h); if (DY[type]) DY[type](c, w, h, now, st); c.restore();
  }


  // =====================================================================================
  // STAFF, CRITTERS, LITTER, FLOOR + WALLS, BADGES
  // =====================================================================================
  const STAFF_COL = { rinkguard: '#e76f51', projectionist: '#2b2d42', usher: '#a4161a', concession: '#ffb703', server: '#e63946', handyman: '#f77f00', janitor: '#2ec4b6', mascot: '#8d5524', security: '#1d3557', ballrunner: '#6a4c93', shoecleaner: '#00a896', lawyer: '#2b2d42', booker: '#d62839', scheduler: '#4361ee' };
  // o: { now, id, working, moving, skin }.  (x,y) = feet.
  function staff(c, x, y, type, o) {
    const now = o.now || 0, id = o.id || 1, t = tq(now), col = STAFF_COL[type] || '#888', skin = o.skin || '#f0b192', work = !!o.working;
    const big = type === 'mascot' ? 1.35 : 1.12, bob = calm ? 0 : (work ? 0 : Math.sin(now * 12 + id) * 1.3);
    c.save(); c.translate(x + jit(id, now, 0.5), y + 9 + jit(id + 5, now, 0.5)); c.scale(big, big);
    c.fillStyle = 'rgba(25,8,35,.3)'; ell(c, 1, 1, 8, 3); c.fill(); c.translate(0, bob);
    const swing = calm ? 0 : Math.sin(t * (work ? 9 : 4) + id);
    // arms behind
    c.strokeStyle = shade(col, -0.25); c.lineWidth = 3.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, -10); c.lineTo(-8, -5 + swing * 1.5); c.moveTo(5, -10); c.lineTo(8, -5 - swing * 1.5); c.stroke();
    dot(c, -8, -5 + swing * 1.5, 2, skin); dot(c, 8, -5 - swing * 1.5, 2, skin);
    // tools
    if (type === 'handyman') { c.save(); c.translate(8, -5 - swing * 1.5); c.rotate(work ? swing * 0.9 - 0.6 : -0.5); c.fillStyle = '#9aa1ad'; rr(c, -1, -9, 2.2, 9, 1); c.fill(); bean(c, -3, -11.5, 6.4, 3.4, '#c4c9d2', 1.7); c.restore(); }
    else if (type === 'janitor') { c.save(); c.translate(-9 + (work ? swing * 3 : 0), -4); c.rotate(work ? swing * 0.25 : 0.1); c.fillStyle = '#9b7a4a'; rr(c, -0.9, -16, 1.8, 18, 0.9); c.fill(); bean(c, -4.5, 1, 9, 4.6, '#d8dce6', 2.3); c.restore(); }
    else if (type === 'ballrunner') { bead(c, 0, -3, 4.2, '#3b6fd4'); }
    else if (type === 'lawyer') { c.fillStyle = '#7a4b22'; rr(c, 5, -5 - swing * 1.5, 8, 6, 1.5); c.fill(); c.fillStyle = '#d9a441'; rr(c, 8, -6.4 - swing * 1.5, 2, 1.6, 0.6); c.fill(); }
    else if (type === 'booker') { c.strokeStyle = '#222'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, -22, 7.2, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); dot(c, -7, -19, 1.8, '#222'); }
    else if (type === 'shoecleaner') { bean(c, 6.4, -9, 3.6, 6.4, '#8ce36f', 1.5); bean(c, 7, -10.6, 2.4, 2, '#eef', 1); if (work) { sparkle(c, 12 + swing * 2, -12, 3.4, t * 6, '#fff'); sparkle(c, -11, -7, 2.8, t * 5 + 1, '#d8f6ff'); } }
    // body
    blob(c, -6.5, -14, 13, 14, 5.6, col, { shadow: false, prints: false });
    if (type === 'handyman') { c.fillStyle = '#ffd23f'; rr(c, -6.5, -9, 13, 2.2, 1); c.fill(); }
    else if (type === 'janitor') { c.fillStyle = '#e8fbf8'; rr(c, -3, -13, 6, 6, 2); c.fill(); }
    else if (type === 'security') { c.fillStyle = '#ffd23f'; sparkle(c, 3, -9, 2.4, 0, '#ffd23f'); }
    else if (type === 'shoecleaner') { bean(c, -4.6, -9, 9.2, 8.6, '#f4f8f6', 3.4); }
    else if (type === 'ballrunner') { c.fillStyle = '#fff0d2'; rr(c, -6.5, -9, 13, 2, 1); c.fill(); }
    else if (type === 'lawyer') { c.fillStyle = '#e63946'; rr(c, -1, -13, 2, 8, 1); c.fill(); c.fillStyle = '#f4f1de'; rr(c, -3.5, -13.5, 7, 2, 1); c.fill(); }
    if (type === 'mascot') { // bear costume
      blob(c, -7.5, -15, 15, 15, 7, '#8d5524', { shadow: false, prints: false });
      dot(c, -6.5, -24, 3.2, '#6e3f17'); dot(c, 6.5, -24, 3.2, '#6e3f17'); dot(c, -6.5, -24, 1.7, '#c98a5a'); dot(c, 6.5, -24, 1.7, '#c98a5a');
      bean(c, -7.4, -23.5, 14.8, 12.4, '#a9713a', 6); bean(c, -3.6, -16.6, 7.2, 5.2, '#e9c9a0', 2.6); dot(c, 0, -15.6, 1.3, '#2a1830'); dot(c, -3, -20.3, 1, '#2a1830'); dot(c, 3, -20.3, 1, '#2a1830');
      c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(0, -11); c.lineTo(-4.4, -13); c.lineTo(-4.4, -9); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0, -11); c.lineTo(4.4, -13); c.lineTo(4.4, -9); c.closePath(); c.fill(); dot(c, 0, -11, 1.3, '#ff8fa3');
      const wv = calm ? 0 : Math.sin(t * 6) * 3; c.strokeStyle = '#8d5524'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(7, -10); c.lineTo(11, -17 + wv); c.stroke(); dot(c, 11, -17 + wv, 2.2, '#a9713a');
    } else {
      bean(c, -4.6, -22, 9.2, 9.2, skin, 4.6); dot(c, -1.8, -17.6, 0.8, '#2a1830'); dot(c, 1.8, -17.6, 0.8, '#2a1830'); c.strokeStyle = '#7a2e2e'; c.lineWidth = 0.9; c.beginPath(); c.arc(0, -16.4, 1.8, 0.3, Math.PI - 0.3); c.stroke();
      if (type === 'handyman') { bean(c, -5.6, -24.6, 11.2, 5.4, '#ffd23f', 2.8); bean(c, -2, -26, 4, 2.4, '#ffe680', 1.2); }
      else if (type === 'janitor') { bean(c, -5.2, -24.4, 10.4, 4.4, '#1f9d92', 2.2); bean(c, 1, -21.4, 6.4, 1.8, '#1f9d92', 0.9); }
      else if (type === 'security') { bean(c, -5.4, -25, 10.8, 5, '#14243f', 2.4); dot(c, 0, -22.6, 1.1, '#ffd23f'); bean(c, -4, -19.4, 8, 2.4, '#111', 1.2); }
      else if (type === 'ballrunner') { bean(c, -5, -21.4, 10, 2.4, '#ff6b9d', 1.2); }
      else if (type === 'shoecleaner') { bean(c, -5.2, -24, 10.4, 4, '#f4f8f6', 2); }
    }
    c.restore();
    if (work && type !== 'shoecleaner') { c.save(); c.translate(x, y); for (let i = 0; i < 2; i++) { const k = (t * 1.4 + i * 0.5) % 1; c.globalAlpha = 1 - k; sparkle(c, -6 + i * 12, -14 - k * 8, 3, t * 5 + i, '#ffe680'); } c.restore(); }
  }

  function pigeon(c, x, y, now) {
    const t = tq(now), hop = calm ? 0 : Math.abs(Math.sin(t * 7)) * 2.2, step = Math.floor(t * 7) % 2;
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(25,8,35,.28)'; ell(c, 1, 8, 8, 2.4); c.fill();
    c.strokeStyle = '#ff9f43'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-1, 3); c.lineTo(-1 + step * 2, 7); c.moveTo(2, 3); c.lineTo(2 + (1 - step) * 2, 7); c.stroke();
    c.translate(0, -hop);
    bean(c, -9, -5, 6, 6, '#6c7a89', 3); bean(c, -8, -3, 18, 11, '#8d99ae', 5.4); bean(c, -5, -1, 10, 6, '#74839a', 3);
    ell(c, 6, -3.4, 3, 2); c.fillStyle = '#74c69d'; c.fill(); ell(c, 6.4, -3, 2, 1.2); c.fillStyle = '#a06bd0'; c.fill();
    dot(c, 8, -6, 3.6, '#8d99ae'); dot(c, 7.2, -6.8, 2.6, '#a3adc0'); dot(c, 9.4, -7, 0.9, '#2a1830'); c.fillStyle = '#ffb703'; c.beginPath(); c.moveTo(11, -6.4); c.lineTo(14, -5.4); c.lineTo(11, -4.6); c.closePath(); c.fill();
    c.restore();
  }

  function litter(c, x, y, seed) {
    const k = Math.floor(hash(seed) * 3), r = hash(seed + 7) * 6;
    c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = 'rgba(25,8,35,.25)'; ell(c, 1, 2, 5.4, 2.2); c.fill();
    if (k === 0) { bead(c, 0, 0, 4.2, '#efe6cf'); c.strokeStyle = 'rgba(120,100,70,.5)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-2.4, -1); c.lineTo(1, 1.2); c.moveTo(-1, 2); c.lineTo(2, -2); c.stroke(); }
    else if (k === 1) { bean(c, -3.4, -2.6, 7, 5.4, '#d94f4f', 2.2); bean(c, -3.2, -1, 6.6, 1.6, '#fff', 0.8); dot(c, 3.6, 0, 1.8, '#a82733'); }
    else { bean(c, -4.6, -2, 9.2, 4, '#d9a05b', 2); c.fillStyle = '#9c6644'; dot(c, -1.4, 0, 0.8, '#9c6644'); dot(c, 1.6, -0.4, 0.8, '#9c6644'); bean(c, -2, 2, 5, 2.6, '#e8c07a', 1.2); }
    c.restore();
  }
  function bit(c, x, y, col, t) { // a floating clay confetti lump (UI confetti)
    c.save(); c.translate(x, y); c.rotate(t * 6 + x); c.fillStyle = shade(col, -0.3); rr(c, -2.4, -1.4, 5.4, 3.4, 1.4); c.fill(); c.fillStyle = col; rr(c, -2.7, -1.8, 5.4, 3.4, 1.4); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; rr(c, -1.8, -1.3, 2.6, 1, 0.5); c.fill(); c.restore();
  }
  function ghost(c, x, y, w, h, now, seed) { // a wobbly clay sheet-ghost over an object
    const gx = x + w / 2 + (calm ? 0 : Math.sin(tq(now) * 3 + seed) * 6), gy = y + h * 0.45;
    c.fillStyle = 'rgba(210,225,255,.28)'; rr(c, x, y, w, h, 8); c.fill();
    c.fillStyle = 'rgba(25,8,35,.2)'; c.beginPath(); c.arc(gx + 1, gy + 4, 11, Math.PI, 0); c.lineTo(gx + 12, gy + 17); c.lineTo(gx - 10, gy + 17); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.arc(gx, gy, 11, Math.PI, 0); c.lineTo(gx + 11, gy + 14); for (let i = 0; i < 4; i++) c.arc(gx + 8.25 - i * 5.5, gy + 14, 2.75, 0, Math.PI); c.lineTo(gx - 11, gy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; ell(c, gx - 4, gy - 6, 4, 1.6, -0.4); c.fill();
    dot(c, gx - 4, gy - 1, 2.2, '#2a1830'); dot(c, gx + 4, gy - 1, 2.2, '#2a1830'); ell(c, gx, gy + 5, 2.6, 3); c.fillStyle = '#2a1830'; c.fill();
  }
  function badge(c, x, y, r, fill, text, tcol, size) { // a little clay button with a symbol or number
    c.fillStyle = 'rgba(25,8,35,.35)'; c.beginPath(); c.arc(x + 1, y + 2, r, 0, TAU); c.fill(); dot(c, x, y, r, shade(fill, -0.3)); dot(c, x - r * 0.08, y - r * 0.1, r * 0.88, fill);
    c.fillStyle = 'rgba(255,255,255,.4)'; ell(c, x - r * 0.3, y - r * 0.42, r * 0.34, r * 0.18, -0.5); c.fill(); if (text) txt(c, text, x, y + (size || r) * 0.36, tcol || '#fff', size || r * 1.25);
  }
  function bubble(c, text, x, y) { // thought bubble
    c.font = '10px "Trebuchet MS", sans-serif'; const tw = c.measureText(text).width + 12, bx = x - tw / 2, by = y - 14;
    c.fillStyle = 'rgba(25,8,35,.3)'; rr(c, bx + 1, by + 3, tw, 16, 7); c.fill(); c.fillStyle = '#fff7ea'; rr(c, bx, by, tw, 16, 7); c.fill();
    dot(c, x, by + 19, 2.4, '#fff7ea'); dot(c, x + 2, by + 24, 1.4, '#fff7ea'); c.fillStyle = '#3a2418'; c.textAlign = 'center'; c.fillText(text, x, by + 11.5);
  }
  function broken(c, x, y, w, h, now) { // OUT OF ORDER: red clay wash, caution rope, sign
    c.fillStyle = 'rgba(214,40,57,.32)'; rr(c, x, y, w, h, 8); c.fill();
    if (Math.floor(now * 3) % 2) { c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.setLineDash([8, 5]); rr(c, x + 1.5, y + 1.5, w - 3, h - 3, 8); c.stroke(); c.setLineDash([]); }
    const fs = Math.max(6, Math.min(11, w / 6.5)), tw = Math.min(w - 4, fs * 9.6); c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(-0.08);
    blob(c, -tw / 2, -fs * 0.9, tw, fs * 1.8, fs * 0.7, '#ffd23f', { prints: false }); txt(c, 'OUT OF ORDER', 0, fs * 0.36, '#6b1020', fs); c.restore();
  }
  function wear(c, x, y, w, h, a) { // dusty grey smudge as an attraction wears down
    c.fillStyle = `rgba(80,80,80,${a})`; rr(c, x, y, w, h, 8); c.fill(); c.fillStyle = `rgba(60,50,40,${a * 0.9})`; for (let i = 0; i < 5; i++) { ell(c, x + 6 + hash(i + x) * (w - 12), y + 6 + hash(i + y + 9) * (h - 12), 3 + hash(i) * 4, 2 + hash(i + 4) * 3); c.fill(); }
  }


  // ---- starting situations (Dec 11 2026): a boarded-up machine, a flooded one, grime, flood water, the windows
  function plank(c, x0, y0, x1, y1, th, seed) { // one nailed clay board from (x0,y0) to (x1,y1)
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); c.save(); c.translate(x0, y0); c.rotate(a);
    c.fillStyle = 'rgba(25,8,35,.35)'; rr(c, 1, 2.5, L, th, 2.5); c.fill();
    const col = ['#b07a46', '#a06c3b', '#bc8550'][Math.floor(hash(seed) * 3)]; c.fillStyle = col; rr(c, 0, 0, L, th, 2.5); c.fill();
    c.strokeStyle = 'rgba(70,35,10,.45)'; c.lineWidth = 0.8; for (let i = 0; i < 3; i++) { const yy = th * (0.3 + 0.2 * i); c.beginPath(); c.moveTo(4 + hash(seed + i) * 6, yy); c.lineTo(L - 4 - hash(seed + i + 9) * 8, yy + (hash(seed + i + 3) - 0.5)); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, 2, 1, L - 4, th * 0.22, 1); c.fill();
    for (const nx of [4, L - 4]) { c.fillStyle = '#3a3a44'; c.beginPath(); c.arc(nx, th / 2, 1.5, 0, TAU); c.fill(); c.fillStyle = '#9aa0b0'; c.beginPath(); c.arc(nx - 0.4, th / 2 - 0.4, 0.6, 0, TAU); c.fill(); }
    c.restore();
  }
  function boarded(c, x, y, w, h, seed) { // a machine the last owner boarded up: dusty, planks nailed across, a hand-painted sign
    c.fillStyle = 'rgba(58,44,40,.55)'; rr(c, x, y, w, h, 8); c.fill();
    c.fillStyle = 'rgba(120,110,95,.35)'; for (let i = 0; i < 6; i++) { ell(c, x + 6 + hash(seed + i) * (w - 12), y + 8 + hash(seed + i + 20) * (h - 16), 4 + hash(i + seed) * 6, 3 + hash(seed + i + 5) * 4); c.fill(); }
    const th = Math.max(7, Math.min(12, w * 0.22)), n = h > w * 1.6 ? 3 : 2;
    for (let i = 0; i < n; i++) { const yy = y + h * (i + 0.6) / (n + 0.2); plank(c, x - 3, yy - th / 2 + (hash(seed + i) - 0.5) * 6, x + w + 3, yy + th / 2 + (hash(seed + i + 7) - 0.5) * 10, th, seed + i * 11); }
    plank(c, x + 2, y + 4, x + w - 2, y + Math.min(h - 4, w * 1.4), th * 0.9, seed + 99);
    // cobweb in the corner
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.7; const cx = x + 2, cy = y + 2, R = Math.min(14, w * 0.4);
    for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); }
    for (const k of [0.45, 0.8]) { c.beginPath(); for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; const px = cx + Math.cos(a) * R * k, py = cy + Math.sin(a) * R * k; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); }
    const fs = Math.max(7, Math.min(11, w / 5.5)); c.save(); c.translate(x + w / 2, y + h * 0.5); c.rotate(-0.12);
    const tw = Math.min(w + 6, fs * 8.6); blob(c, -tw / 2, -fs * 1.05, tw, fs * 2.1, 3, '#f1e3c4', { prints: false });
    txt(c, 'NEEDS', 0, -fs * 0.05, '#8a1c1c', fs * 0.85); txt(c, 'REPAIR', 0, fs * 0.85, '#8a1c1c', fs * 0.85); c.restore();
  }
  function flooded(c, x, y, w, h, now) { // standing water over a machine the storm got
    c.fillStyle = 'rgba(64,140,200,.42)'; rr(c, x, y + h * 0.35, w, h * 0.65, 8); c.fill();
    c.strokeStyle = 'rgba(220,245,255,.7)'; c.lineWidth = 1.2; const q = tq(now);
    for (let i = 0; i < 3; i++) { const yy = y + h * (0.5 + 0.15 * i), off = Math.sin(q * 2 + i) * 3; c.beginPath(); c.moveTo(x + 4, yy); for (let xx = x + 4; xx <= x + w - 4; xx += 6) c.lineTo(xx, yy + Math.sin((xx - x) / 5 + q * 3 + i) * 1.4 + off * 0.2); c.stroke(); }
  }
  // the floor: old grime (a fixer-upper), flood water, and windows along the back wall (boarded until the place is fixed)
  function lgrad(c, x0, y0, x1, y1, stops) { if (!c.createLinearGradient) return stops[stops.length - 1][1]; const g = c.createLinearGradient(x0, y0, x1, y1); if (!g || !g.addColorStop) return stops[stops.length - 1][1]; for (const [k, col] of stops) g.addColorStop(k, col); return g; } // (a test canvas may have no gradients)
  function sitFloor(c, o) {
    const T = o.T, p = o.plot;
    if (o.grime > 0) { c.save(); c.beginPath(); c.rect(p.x0 * T, p.y0 * T, (p.x1 - p.x0) * T, (p.y1 - p.y0) * T); c.clip();
      const n = Math.round(70 * o.grime); for (let i = 0; i < n; i++) { const gx = (p.x0 + hash(i * 3 + 1) * (p.x1 - p.x0)) * T, gy = (p.y0 + hash(i * 7 + 2) * (p.y1 - p.y0)) * T, r = 8 + hash(i + 5) * 22;
        c.fillStyle = `rgba(${90 + Math.floor(hash(i) * 30)},${70 + Math.floor(hash(i + 1) * 20)},40,${0.13 + 0.12 * hash(i + 9)})`; ell(c, gx, gy, r, r * (0.5 + hash(i + 4) * 0.4), hash(i + 2) * 3); c.fill(); }
      c.strokeStyle = 'rgba(60,40,30,.25)'; c.lineWidth = 1.2; for (let i = 0; i < Math.round(14 * o.grime); i++) { const gx = (p.x0 + hash(i * 5 + 3) * (p.x1 - p.x0)) * T, gy = (p.y0 + hash(i * 11 + 4) * (p.y1 - p.y0)) * T; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 10 + hash(i) * 18, gy + (hash(i + 3) - 0.5) * 14); c.lineTo(gx + 16 + hash(i + 1) * 20, gy + 6); c.stroke(); }
      c.restore(); }
    if (o.flood) { const F = o.flood, fx = F.x0 * T, fy = F.y0 * T, fw = (F.x1 - F.x0) * T, fh = (F.y1 - F.y0) * T; c.save();
      c.fillStyle = lgrad(c, fx, 0, fx + fw, 0, [[0, 'rgba(70,150,210,.25)'], [0.12, 'rgba(60,135,200,.5)'], [1, 'rgba(40,110,180,.58)']]); c.beginPath(); c.moveTo(fx + 10, fy); for (let yy = fy; yy <= fy + fh; yy += 14) c.lineTo(fx + 6 * Math.sin(yy / 17) + 4, yy); c.lineTo(fx + fw, fy + fh); c.lineTo(fx + fw, fy); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(225,246,255,.55)'; c.lineWidth = 1.4; for (let i = 0; i < Math.round(fw * fh / 2600); i++) { const rx = fx + 14 + hash(i * 13 + 1) * (fw - 24), ry = fy + 8 + hash(i * 17 + 5) * (fh - 16); c.beginPath(); c.ellipse(rx, ry, 7 + hash(i) * 8, 2.5 + hash(i + 2) * 2, 0, 0.2, Math.PI - 0.2); c.stroke(); }
      blob(c, fx + fw / 2 - 58, fy + fh / 2 - 13, 116, 26, 8, '#1c5d8c', { prints: false }); txt(c, '\u{1F30A} FLOODED', fx + fw / 2, fy + fh / 2 + 5, '#e6f6ff', 13); c.restore(); }
    if (o.windows) { const W = o.windows, n = W.n, span = (p.x1 - p.x0) * T, ww = 46, wh = 26;
      for (let i = 0; i < n; i++) { const wx = p.x0 * T + span * (i + 0.5) / n - ww / 2, wy = 1, bd = i < W.boarded;
        c.fillStyle = 'rgba(25,8,35,.35)'; rr(c, wx + 1, wy + 3, ww, wh, 4); c.fill(); c.fillStyle = '#5a3a6e'; rr(c, wx - 2, wy - 1, ww + 4, wh + 4, 5); c.fill();
        if (!bd) { c.fillStyle = lgrad(c, wx, wy, wx + ww, wy + wh, [[0, '#bfe9ff'], [1, '#6fb6e8']]); rr(c, wx + 2, wy + 1, ww - 4, wh, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(wx + 8, wy + wh); c.lineTo(wx + 18, wy + 1); c.lineTo(wx + 24, wy + 1); c.lineTo(wx + 14, wy + wh); c.fill(); c.fillStyle = '#5a3a6e'; c.fillRect(wx + ww / 2 - 1.2, wy + 1, 2.4, wh); }
        else { c.fillStyle = '#2a1d24'; rr(c, wx + 2, wy + 1, ww - 4, wh, 3); c.fill(); plank(c, wx - 3, wy + 5, wx + ww + 3, wy + 9, 7, i * 5 + 1); plank(c, wx - 3, wy + wh - 6, wx + ww + 2, wy + wh - 11, 7, i * 5 + 2); plank(c, wx + 3, wy + 2, wx + ww - 4, wy + wh - 2, 6, i * 5 + 3); } }
    }
  }
  // ---- floor + walls. Tile patterns are tiny cached canvases used as repeating fills.
  const floorPat = {}, wallCache = {};
  function tilePattern(c, inside) {
    const key = inside ? 'in' : 'out'; if (floorPat[key] !== undefined) return floorPat[key];
    const S = 2, N = 4, T = 32, cv = root.document.createElement('canvas'); cv.width = cv.height = N * T * S; const g = cv.getContext('2d'); g.scale(S, S);
    const A = inside ? ['#e6d9b1', '#d9cb9d', '#e0d2a6', '#d4c697'] : ['#807992', '#766f89', '#7b7490', '#726b85'];
    g.fillStyle = inside ? '#b5a674' : '#5a536d'; g.fillRect(0, 0, N * T, N * T);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const col = A[(i + j) % 2 ? 1 : 0], v = hash(i * 7 + j * 31 + (inside ? 0 : 99)), x = i * T + 1.2, y = j * T + 1.2;
      g.fillStyle = col; rr(g, x, y, T - 2.4, T - 2.4, 5); g.fill();
      g.save(); rr(g, x, y, T - 2.4, T - 2.4, 5); g.clip(); g.fillStyle = shade(col, 0.5); g.globalAlpha = 0.28; ell(g, x + 8 + v * 6, y + 6, 11, 4, -0.3); g.fill(); g.fillStyle = shade(col, -0.35); g.globalAlpha = 0.22; ell(g, x + 16, y + T - 1, 17, 6); g.fill(); g.globalAlpha = 1;
      g.lineWidth = 0.9; g.lineCap = 'round'; for (let q = 0; q < 2; q++) { const px = x + 6 + hash(i + j * 9 + q * 5) * (T - 14), py = y + 6 + hash(j + i * 7 + q * 3 + 50) * (T - 14), pr = 2.6 + hash(q + i + j) * 2.4; g.strokeStyle = q % 2 ? 'rgba(255,255,255,.16)' : 'rgba(60,30,20,.10)'; g.beginPath(); g.arc(px, py, pr, v * 6, v * 6 + 3.4); g.stroke(); }
      g.restore();
    }
    let pat; try { pat = c.createPattern(cv, 'repeat'); if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix([1 / S, 0, 0, 1 / S, 0, 0])); } catch (e) { pat = null; }
    return (floorPat[key] = pat || null);
  }
  function wallSprite(len, th, horiz, mid) { // a row of chunky clay bricks with an optional sign in the middle
    const key = len + 'x' + th + (horiz ? 'h' : 'v') + (mid || ''); if (wallCache[key]) return wallCache[key];
    const S = 2, L = len, cv = root.document.createElement('canvas'); cv.width = Math.round((horiz ? L : th + 3) * S); cv.height = Math.round((horiz ? th + 3 : L) * S); const g = cv.getContext('2d'); g.scale(S, S);
    if (!horiz) { g.translate(0, L); g.rotate(-Math.PI / 2); } // draw along x, rotated to vertical
    g.fillStyle = 'rgba(25,8,35,.3)'; rr(g, 0.5, 2.5, L, th, 4); g.fill(); g.fillStyle = '#3a2b5c'; rr(g, 0, 0, L, th, 4); g.fill();
    const n = Math.max(1, Math.floor(L / 30)), bw = L / n;
    for (let i = 0; i < n; i++) { const col = i % 2 ? '#4a3870' : '#43336a'; g.fillStyle = col; rr(g, i * bw + 0.8, 0.8, bw - 1.6, th - 1.6, 3.4); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, i * bw + 3, 1.6, bw - 6, 2.4, 1.2); g.fill(); g.fillStyle = 'rgba(20,8,40,.25)'; rr(g, i * bw + 3, th - 3.6, bw - 6, 2, 1); g.fill(); }
    if (mid) { const tw = 118; blob(g, L / 2 - tw / 2, 0.5, tw, th - 1, 5, '#5a3a6e', { shadow: false, prints: false }); g.font = 'bold 10px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd24a'; g.fillText(mid, L / 2, th - 3.2); }
    return (wallCache[key] = cv);
  }
  function matSprite(w, h) {
    const key = 'mat' + w + 'x' + h; if (wallCache[key]) return wallCache[key];
    const S = 2, cv = root.document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S); const g = cv.getContext('2d'); g.scale(S, S);
    blob(g, 1, 1, w - 2, h - 3, 7, '#9b2226'); g.strokeStyle = 'rgba(255,232,163,.55)'; g.lineWidth = 1.2; g.setLineDash([3, 2.4]); rr(g, 5, 5, w - 10, h - 11, 4); g.stroke(); g.setLineDash([]);
    g.font = 'bold 10px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffe8a3'; g.fillText('WELCOME', w / 2, h / 2 + 3);
    return (wallCache[key] = cv);
  }
  // o: { W, H, T, plot:{x0,y0,x1,y1}, ent:{x,w}, last }
  function floor(c, o) {
    const T = o.T, Wp = o.W * T, Hp = o.H * T, p = o.plot, pin = tilePattern(c, true), pout = tilePattern(c, false);
    c.fillStyle = pout || '#766f89'; c.fillRect(0, 0, Wp, Hp);
    c.fillStyle = pin || '#d8cfa8'; c.fillRect(p.x0 * T, p.y0 * T, (p.x1 - p.x0) * T, (p.y1 - p.y0) * T);
    // clay rope around the plot
    const rx = p.x0 * T + 1, ry = p.y0 * T + 1, rw = (p.x1 - p.x0) * T - 2, rh = (p.y1 - p.y0) * T - 2;
    c.lineCap = 'round'; c.setLineDash([11, 7]);
    c.strokeStyle = 'rgba(25,8,35,.28)'; c.lineWidth = 5; c.strokeRect(rx + 1, ry + 2.5, rw, rh); c.strokeStyle = '#d99a00'; c.lineWidth = 4.2; c.strokeRect(rx, ry, rw, rh); c.strokeStyle = '#ffd23f'; c.lineWidth = 2.2; c.strokeRect(rx, ry - 0.8, rw, rh); c.setLineDash([]);
    // wall shadows, walls
    c.fillStyle = 'rgba(25,8,35,.16)'; c.fillRect(12, 12, Wp - 24, 7); c.fillRect(12, 12, 7, Hp - 24); c.fillRect(Wp - 19, 12, 7, Hp - 24);
    const ex = o.ent.x * T, ew = o.ent.w * T;
    c.drawImage(wallSprite(Wp, 12, true, 'Pinwheel Fun Center'), 0, 0, Wp, 15);
    c.drawImage(wallSprite(Hp, 12, false), 0, 0, 15, Hp); c.drawImage(wallSprite(Hp, 12, false), Wp - 12, 0, 15, Hp);
    if (ex > 14) c.drawImage(wallSprite(ex, 12, true), 0, Hp - 12, ex, 15); if (Wp - ex - ew > 14) c.drawImage(wallSprite(Wp - ex - ew, 12, true), ex + ew, Hp - 12, Wp - ex - ew, 15);
    c.drawImage(matSprite(ew, T - 4), ex, Hp - T + 4, ew, T - 4);
    if (!o.last) { c.font = 'bold 11px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(25,8,35,.38)'; c.fillText('(unbuilt land: expand to build here)', Wp / 2, Hp - 70); }
  }

  // ---- the wall clock (Dec 12 2026, Andy: "Can we put a clock in the bowling alley to know what time of day it is")
  // A 1960s starburst clock over the lanes, in clay: gold rays tipped with bowling balls, a plum rim with an inked
  // outline, a cream face with bold 12 / 3 / 6 / 9, a bowling-pin hour hand and a minute hand with a ball counterweight,
  // an AM / PM window, and a purple arc on the dial for cosmic bowling (8:20 to 10). When the lights go down it turns
  // black-light: a dark face, a neon rim, glowing hands and the arc lit up.
  // o: { min: minutes since midnight (600 = 10 AM), cosFrom, cosTo: minutes, cosmic: 0..1, now, rays: bool, brand: bool }
  function wallClock(c, cx, cy, R, o) {
    o = o || {}; const f = clamp01(o.cosmic || 0), now = o.now || 0, ink = '#2a1840';
    const mix = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = (sh) => Math.round(((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * t); return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1); };
    const ang = (m) => ((m / 60) % 12) / 12 * TAU - Math.PI / 2;
    const neon = `hsl(${Math.round((now * 50) % 360)},95%,68%)`;
    c.save();
    // the wall bracket it hangs from
    c.fillStyle = 'rgba(25,8,35,.35)'; rr(c, cx - R * 0.22 + 2, cy - R * 1.2 + 3, R * 0.44, R * 0.3, R * 0.08); c.fill();
    c.fillStyle = '#c99a1a'; rr(c, cx - R * 0.22, cy - R * 1.2, R * 0.44, R * 0.3, R * 0.08); c.fill(); c.strokeStyle = ink; c.lineWidth = Math.max(1, R * 0.035); c.stroke();
    dot(c, cx - R * 0.12, cy - R * 1.05, R * 0.04, '#7a5200'); dot(c, cx + R * 0.12, cy - R * 1.05, R * 0.04, '#7a5200');
    // soft shadow on the wall
    c.fillStyle = 'rgba(25,8,35,.32)'; ell(c, cx + R * 0.08, cy + R * 0.14, R * (o.rays === false ? 1.08 : 1.34), R * (o.rays === false ? 1.08 : 1.3)); c.fill();
    // the starburst: 12 rays, long on the hours with a little bowling ball at the tip, short between
    if (o.rays !== false) {
      const gold = mix('#ffc23d', '#ff7ad9', f * 0.7), goldD = mix('#a86b00', '#7a1f8f', f);
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU - Math.PI / 2, long = i % 2 === 0, L = R * (long ? 1.36 : 1.17), w = R * (long ? 0.085 : 0.06);
        const px = Math.cos(a), py = Math.sin(a), qx = -py, qy = px, r0 = R * 0.9;
        c.beginPath(); c.moveTo(cx + px * r0 + qx * w, cy + py * r0 + qy * w); c.lineTo(cx + px * L, cy + py * L); c.lineTo(cx + px * r0 - qx * w, cy + py * r0 - qy * w); c.closePath();
        c.fillStyle = long ? gold : goldD; c.fill(); c.strokeStyle = ink; c.lineWidth = Math.max(0.8, R * 0.025); c.stroke();
        if (long) { const bx = cx + px * (L + R * 0.02), by = cy + py * (L + R * 0.02), br = R * 0.075, bc = PALETTE[(i / 2) % PALETTE.length];
          dot(c, bx, by, br + Math.max(0.6, R * 0.02), ink); dot(c, bx, by, br, f > 0.5 ? mix(bc, '#ffffff', 0.25) : bc); dot(c, bx - br * 0.3, by - br * 0.3, br * 0.3, 'rgba(255,255,255,.6)'); } }
    }
    // the rim: a plum clay ring with an inked edge, a highlight and a darker belly; neon at cosmic
    if (f > 0) { c.save(); c.shadowColor = neon; c.shadowBlur = R * 0.5 * f; dot(c, cx, cy, R * 1.0, neon); c.restore(); }
    dot(c, cx, cy, R + Math.max(1.2, R * 0.05), ink);
    dot(c, cx, cy, R, mix('#6b4380', '#3a1660', f));
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
    c.fillStyle = 'rgba(20,6,30,.3)'; ell(c, cx + R * 0.2, cy + R * 0.75, R * 0.95, R * 0.5); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)'; ell(c, cx - R * 0.35, cy - R * 0.62, R * 0.55, R * 0.22, -0.5); c.fill();
    c.restore();
    // the gold bezel and the face
    const Rf = R * 0.8;
    dot(c, cx, cy, Rf + R * 0.06, mix('#e2b33a', '#ff7ad9', f)); dot(c, cx, cy, Rf + R * 0.015, ink);
    dot(c, cx, cy, Rf, mix('#fff3de', '#1d1035', f));
    c.save(); c.beginPath(); c.arc(cx, cy, Rf, 0, TAU); c.clip();
    c.fillStyle = mix('#ecd8b0', '#120a24', f); c.globalAlpha = 0.6; ell(c, cx + Rf * 0.25, cy + Rf * 0.95, Rf * 1.1, Rf * 0.55); c.fill(); c.globalAlpha = 1;
    c.lineWidth = Math.max(0.6, R * 0.02); c.lineCap = 'round'; // thumbprints in the clay
    for (let i = 0; i < 4; i++) { const px = cx + (hash(i * 7 + 3) - 0.5) * Rf * 1.1, py = cy + (hash(i * 11 + 5) - 0.5) * Rf * 1.1, pr = Rf * (0.08 + hash(i) * 0.08); c.strokeStyle = f > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(90,50,30,.10)'; c.beginPath(); c.arc(px, py, pr, hash(i + 2) * 6, hash(i + 2) * 6 + 3.2); c.stroke(); }
    c.restore();
    // cosmic bowling's arc on the dial, with a little moon where it starts
    if (o.cosFrom !== undefined) {
      const a0 = ang(o.cosFrom), a1 = a0 + Math.min(TAU * 0.98, ((o.cosTo === undefined ? 1320 : o.cosTo) - o.cosFrom) / 720 * TAU), rr0 = Rf * 0.86; // a late night's arc runs on past 12
      c.save(); c.lineCap = 'round'; c.lineWidth = R * 0.13;
      if (f > 0) { c.shadowColor = '#c77dff'; c.shadowBlur = R * 0.35 * f; }
      c.strokeStyle = f > 0 ? mix('#b06cff', '#e2a8ff', f) : 'rgba(122,58,214,.75)'; c.beginPath(); c.arc(cx, cy, rr0, a0, a1); c.stroke(); c.restore();
      const mx = cx + Math.cos(a0) * rr0, my = cy + Math.sin(a0) * rr0, mr = R * 0.1;
      dot(c, mx, my, mr + Math.max(0.6, R * 0.02), ink); dot(c, mx, my, mr, '#ffe27a'); dot(c, mx + mr * 0.45, my - mr * 0.25, mr * 0.82, f > 0.5 ? '#2a1450' : '#7a3ad6');
    }
    // minute pips, hour bars, and bold 12 / 3 / 6 / 9
    const tick = mix('#5a3a6e', '#7bf7ff', f);
    for (let i = 0; i < 60; i++) { if (i % 5 === 0) continue; const a = i / 60 * TAU; dot(c, cx + Math.sin(a) * Rf * 0.9, cy - Math.cos(a) * Rf * 0.9, Math.max(0.5, R * 0.018), tick); }
    c.lineCap = 'round';
    for (let i = 0; i < 12; i++) { if (i % 3 === 0) continue; const a = i / 12 * TAU, r1 = Rf * 0.92, r2 = Rf * 0.74; c.strokeStyle = tick; c.lineWidth = Math.max(1, R * 0.06); c.beginPath(); c.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); c.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2); c.stroke(); }
    const fs = Math.max(6, R * 0.34), num = mix('#4a2560', '#9ff8ff', f);
    c.save(); if (f > 0) { c.shadowColor = '#7bf7ff'; c.shadowBlur = R * 0.2 * f; }
    c.font = '900 ' + fs + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = num;
    for (const [n, a] of [[12, 0], [3, 0.25], [6, 0.5], [9, 0.75]]) { const t = a * TAU, rr1 = Rf * 0.66; c.fillText(String(n), cx + Math.sin(t) * rr1, cy - Math.cos(t) * rr1 + fs * 0.04); }
    c.restore();
    // AM / PM window and the maker's name
    const min = o.min === undefined ? 600 : o.min, pm = (min % 1440) >= 720; // past midnight it is AM again
    if (R >= 18) { const ww = R * 0.46, wh = R * 0.2, wy = cy - Rf * 0.36; c.fillStyle = f > 0.5 ? '#2a1450' : '#5a3a6e'; rr(c, cx - ww / 2, wy - wh / 2, ww, wh, wh * 0.4); c.fill(); c.strokeStyle = ink; c.lineWidth = Math.max(0.6, R * 0.02); c.stroke();
      c.font = '900 ' + Math.max(5, wh * 0.78) + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = f > 0.5 ? '#ffe27a' : '#ffd23f'; c.fillText(pm ? 'PM' : 'AM', cx, wy + wh * 0.06); }
    if (o.brand !== false && R >= 26) { c.font = '800 ' + Math.max(4, R * 0.11) + 'px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = f > 0.5 ? 'rgba(220,180,255,.75)' : 'rgba(90,58,110,.75)'; c.fillText('PINWHEEL', cx, cy + Rf * 0.36); }
    c.textBaseline = 'alphabetic';
    // the hands: a bowling-pin hour hand, a long minute hand with a bowling-ball counterweight
    const ah = ang(min), am = ((min % 60) / 60) * TAU - Math.PI / 2, glow = f > 0;
    { const L = Rf * 0.56, ux = Math.cos(ah), uy = Math.sin(ah), vx = -uy, vy = ux, P = (d, w) => [cx + ux * d + vx * w, cy + uy * d + vy * w];
      const prof = [[-0.12, 0.05], [0.05, 0.1], [0.35, 0.16], [0.6, 0.12], [0.72, 0.07], [0.82, 0.08], [0.95, 0.07], [1.02, 0]];
      c.save(); if (glow) { c.shadowColor = '#ffffff'; c.shadowBlur = R * 0.25 * f; }
      c.beginPath(); prof.forEach(([d, w], i) => { const [x, y] = P(d * L, w * R); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); for (let i = prof.length - 2; i >= 0; i--) { const [x, y] = P(prof[i][0] * L, -prof[i][1] * R); c.lineTo(x, y); } c.closePath();
      c.fillStyle = glow ? '#fdfdff' : '#fffaf0'; c.fill(); c.strokeStyle = ink; c.lineWidth = Math.max(0.8, R * 0.03); c.stroke(); c.restore();
      for (const d of [0.63, 0.69]) { const [x1, y1] = P(d * L, 0.11 * R), [x2, y2] = P(d * L, -0.11 * R); c.strokeStyle = '#e63946'; c.lineWidth = Math.max(0.8, R * 0.035); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } }
    { const L = Rf * 0.78, ux = Math.cos(am), uy = Math.sin(am), vx = -uy, vy = ux, w = R * 0.075, br = R * 0.095; // the minute hand ends in a little bowling ball
      c.save(); if (glow) { c.shadowColor = '#7bf7ff'; c.shadowBlur = R * 0.3 * f; }
      c.beginPath(); c.moveTo(cx - ux * R * 0.12 + vx * w * 0.6, cy - uy * R * 0.12 + vy * w * 0.6); c.lineTo(cx + ux * (L - br) + vx * w * 0.35, cy + uy * (L - br) + vy * w * 0.35); c.lineTo(cx + ux * (L - br) - vx * w * 0.35, cy + uy * (L - br) - vy * w * 0.35); c.lineTo(cx - ux * R * 0.12 - vx * w * 0.6, cy - uy * R * 0.12 - vy * w * 0.6); c.closePath();
      c.fillStyle = glow ? '#7bf7ff' : '#4a2560'; c.fill(); c.strokeStyle = glow ? '#ffffff' : ink; c.lineWidth = Math.max(0.6, R * 0.02); c.stroke(); c.restore();
      const bx = cx + ux * L, by = cy + uy * L; dot(c, bx, by, br + Math.max(0.6, R * 0.022), glow ? '#ffffff' : ink); dot(c, bx, by, br, glow ? '#ff4fd8' : '#2f5fb8'); dot(c, bx - br * 0.35, by - br * 0.35, br * 0.28, 'rgba(255,255,255,.55)');
      for (const [hx, hy] of [[-0.3, 0.05], [0.1, -0.35], [0.32, 0.12]]) dot(c, bx + hx * br, by + hy * br, br * 0.16, ink); }
    // the centre cap and the glass
    dot(c, cx, cy, R * 0.09, ink); dot(c, cx, cy, R * 0.065, '#e2b33a'); dot(c, cx - R * 0.02, cy - R * 0.02, R * 0.025, '#fff3c4');
    c.save(); c.beginPath(); c.arc(cx, cy, Rf, 0, TAU); c.clip(); c.fillStyle = f > 0.5 ? 'rgba(200,160,255,.10)' : 'rgba(255,255,255,.22)';
    c.beginPath(); c.moveTo(cx - Rf * 0.95, cy - Rf * 0.1); c.quadraticCurveTo(cx - Rf * 0.6, cy - Rf * 0.95, cx + Rf * 0.25, cy - Rf * 0.98); c.quadraticCurveTo(cx - Rf * 0.35, cy - Rf * 0.6, cx - Rf * 0.95, cy - Rf * 0.1); c.fill(); c.restore();
    c.restore();
  }

  root.Clay = K; Object.assign(K, {
    watch: null, // tests only: watch(kind, ctx, x, y, o) is told of every bowler and pin drawn
    hash, shade, rr, ell, jit, tq, blob, lane, laneSprite, pin, ball, lights, person, tablet, setCalm(v) { calm = !!v; },
    PIN_POS, PIN_KEEP, bowler, bowlScene, sliceTimeline, pinPlan, pinsAt, ballAt, trail, hood, sweepBar, puff, sparkle, burst, confetti, shout,
    item, mini, staff, pigeon, litter, bit, ghost, badge, bubble, broken, wear, floor, boarded, flooded, sitFloor, plank, lgrad, wallClock,
  });
})(typeof window !== 'undefined' ? window : globalThis);
