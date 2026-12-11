/* Lanternmoor: the art of the kingdom map (Dec 11, 2026). Andy: "Let's put a little effort into the kingdom map... 5
   squares on an island is bad... I expect more." An illustrated fantasy map in ink and watercolour, drawn in code:
   - paint(): the parchment sheet for one layout (tall for phones held upright, wide for landscape), painted once and
     cached: aged paper with grain, worn edges and folds; a noisy coastline with bays, capes, islands and lakes, inked with
     ripple lines in the sea; washes of green, ochre and grey-blue; tapering rivers; terrain as map symbols (inked forests,
     the Forge Peaks with smoking vents, the snow-capped Frost Wilds, the stippled Dune Wastes with an oasis and mesas,
     hills, patchwork farmland, marsh hatching); the King's Road as a double inked line with milestones and bridges;
     region names in spaced italic along the land; a compass rose, a title cartouche, a scale bar, a sea serpent, a ship
     and a border frame
   - city(): each realm as a small walled-city vignette, drawn live because it shows the realm's state (freed: banners
     and lantern glow; current: a gentle pulse; locked: grey with a wax padlock seal; not visited: faint pencil and "?";
     its dragon beaten: a small crossed-out dragon)
   - roads(): the King's Road curves between realms, for Stage 3's travel lines */
(() => {
const G = window.G;
const TAU = Math.PI * 2, hyp = Math.hypot;
const INK = '#3e2a16', INK2 = '#5a4026', PAPER = '#ead9b0', SEA = '#b4c8be', LAND = '#e4d3a2';
/* ---------- noise ---------- */
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
const vn = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy); const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
const fbm = (x, y, s, o) => { let v = 0, a = .5, f = 1; for (let i = 0; i < (o || 4); i++) { v += a * vn(x * f, y * f, s + i * 17); f *= 2.03; a *= .5; } return v / .9375; };
const rng = seed => { let t = seed | 0; return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
/* ---------- the land of each layout ---------- */
const SPEC = {
 wide: { cn: x => 430 + 200 * Math.sin(x * .0013), cw: y => 1700 + 350 * Math.sin(y * .0009 + .5), cs: x => x < 10500 ? 6200 + 250 * Math.sin(x * .001) : 1e9,
  bumps: [[1250, 2200, 700, 2.4], [8900, 6650, 600, 2.2], [12300, 760, 450, -3.4], [1100, 1250, 280, 3.4], [4500, 6750, 380, 3.6], [5600, 6800, 240, 3.2], [6700, 5950, 650, -3.2], [2150, 4400, 420, -2.4], [9300, 2900, 380, -3.2], [14500, 3300, 420, -3.2], [12200, 5650, 230, -3.2]],
  rivers: [[[6900, 2050], [6100, 2600], [5200, 2900], [4300, 2800], [3500, 3050], [2700, 2800], [1800, 2650], [500, 2700]], [[12600, 2000], [13300, 2600], [14100, 3000], [14450, 3250]], [[7200, 2300], [7450, 3200], [7050, 4000], [6800, 4700], [6750, 5500]]],
  marsh: [2500, 2350, 520], oasis: 10, seas: [['The Western Sea', 640, 3300, -Math.PI / 2, 300], ['The Southern Sea', 6900, 6760, 0, 200], ['The Frozen Sea', 10900, 330, 0, 170]],
  regions: [['The Forge Peaks', 4100, 1680, 0, 220, -100], ['The Frost Wilds', 13400, 3150, 0, 250, 120], ['The Dune Wastes', 12300, 6050, 0, 280, -140], ['The Green Vale', 3300, 5300, 0, 200, 90]],
  ferries: [[0, 1, [[2000, 3300], [1300, 4600], [1500, 6350], [3600, 6550], [5500, 6500], [6600, 6050]]], [0, 4, [[2000, 3300], [1250, 2300], [1350, 900], [2600, 240], [6000, 230], [9500, 260], [11800, 330], [12300, 720]]]],
  compass: [15150, 1150, 380], cart: [2300, 700, 4000, 650], serpent: [4300, 6800, .8], alt: { 'The Forge Peaks': [[9600, 2350], [5200, 2500]], 'The Frost Wilds': [[13900, 3700]], 'The Dune Wastes': [[12600, 6650]], 'The Frozen Sea': [[8600, 330], [13000, 300], [5200, 330]], 'The Southern Sea': [[5200, 6850], [8200, 6850], [3600, 6750]], 'The Western Sea': [[700, 4300], [600, 5200]], 'The Green Vale': [[3600, 5000]] }, mid: [['oasis', 9100, 3700], ['ruin', 8200, 3000, 400], ['ruin', 10050, 4250, 340], ['dunes', 8700, 4150], ['dunes', 9600, 3000]], tracks: [[[7400, 4950], [8300, 4300], [9100, 3900], [9900, 4300], [10350, 4700]], [[9100, 3500], [8600, 2900], [7900, 2350]]], ship: [1150, 4950, 1], ship2: [9600, 6900, -1], marshName: ['Reedmere', 2500, 2300], key: 'bl' },
 tall: { cn: x => 380 + 150 * Math.sin(x * .002), cw: y => 700 + 250 * Math.sin(y * .0011), cs: x => 10200 + 250 * Math.sin(x * .0017 + 1),
  bumps: [[480, 3800, 520, 2.4], [6300, 10500, 520, 2.2], [4300, 700, 420, -3.4], [350, 7600, 270, 3.6], [330, 1650, 250, 3.4], [3500, 10050, 600, -3.2], [5800, 3800, 380, -3.2], [5650, 7300, 220, -3.2], [1150, 4700, 330, -2.2]],
  rivers: [[[2150, 3450], [2600, 4200], [2350, 5000], [2050, 5600], [1550, 6250], [1100, 6700], [300, 6850]], [[4700, 2150], [5200, 2900], [5700, 3500]], [[5600, 4150], [4500, 4900], [3850, 6000], [3650, 7400], [3450, 8500], [3500, 9700]]],
  marsh: [1250, 7350, 460], oasis: 7, seas: [['The Western Sea', 300, 6450, -Math.PI / 2, 260], ['Southern Sea', 5300, 10760, 0, 200], ['Frozen Sea', 5900, 230, 0, 150]],
  regions: [['The Forge Peaks', 2300, 1350, 0, 230, -90], ['The Frost Wilds', 5300, 3350, 0, 210, 90], ['The Dune Wastes', 5300, 8150, 0, 220, 110], ['The Green Vale', 1900, 7800, 0, 190, -80]],
  ferries: [[0, 1, [[1100, 5950], [480, 7400], [600, 9600], [1300, 10600], [2700, 10650], [3500, 10120]]], [0, 4, [[1100, 5950], [420, 4400], [600, 2500], [700, 1000], [1700, 230], [3300, 220], [4300, 650]]]],
  compass: [6250, 950, 360], cart: [800, 430, 3300, 620], serpent: [430, 9150, .42], ship: [330, 8450, 1], alt: { 'The Forge Peaks': [[1700, 1900], [3000, 4100]], 'The Green Vale': [[1800, 8400], [2300, 8800]], 'The Dune Wastes': [[5300, 7600], [5400, 8800]], 'The Frost Wilds': [[5600, 2500], [5600, 3900]], 'Frozen Sea': [[3900, 220]], 'Southern Sea': [[4700, 10760], [2600, 10800]], 'The Western Sea': [[250, 9700], [300, 8000]] }, mid: [['ruin', 5950, 4650, 360], ['dunes', 5500, 5050]], tracks: [[[4900, 6000], [5500, 5300], [6000, 4800], [6400, 4300]]], ship2: [6000, 10830, 1], marshName: ['Reedmere', 1250, 7050], key: 'bl' } };
const CITY = ['bay', 'sun', 'iron', 'desert', 'snow'];
const field = (S, pos, x, y) => { let f = Math.min((x - S.cw(y)) / 700, (S.cs(x) - y) / 700, (y - S.cn(x)) / 700) + (fbm(x / 1400, y / 1400, 3, 5) - .5) * 1.5;
  for (const [bx, by, r, a] of S.bumps) { const d2 = ((x - bx) ** 2 + (y - by) ** 2) / (r * r); if (d2 < 9) f += a * Math.exp(-d2); }
  for (const [cx, cy] of pos) { const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / 810000; if (d2 < 9) f += 2.2 * Math.exp(-d2); }
  return f; };
/* ---------- the King's Road between realms ---------- */
const roadPaths = (pos, routes) => routes.map(([a, b], i) => { const A = pos[a], B = pos[b], mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dx = B[0] - A[0], dy = B[1] - A[1], L = hyp(dx, dy), k = (i % 2 ? 1 : -1) * .14;
  const cx = mx - dy / L * L * k, cy = my + dx / L * L * k, P = []; for (let j = 0; j <= 48; j++) { const t = j / 48, u = 1 - t; P.push([u * u * A[0] + 2 * u * t * cx + t * t * B[0], u * u * A[1] + 2 * u * t * cy + t * t * B[1]]); } return { a, b, P }; });
const distToPoly = (x, y, P) => { let best = 1e9; for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l)), d = hyp(x - x0 - dx * t, y - y0 - dy * t); if (d < best) best = d; } return best; };
/* ---------- glyphs (kingdom units) ---------- */
const tree = (c, x, y, s, r) => { c.fillStyle = 'rgba(62,42,22,.18)'; c.beginPath(); c.ellipse(x + s * .25, y + s * .1, s * .45, s * .18, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = s * .08; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * .35); c.stroke();
  c.fillStyle = ['#8fa565', '#7f9a5a', '#9aad6a'][(r * 3) | 0]; c.beginPath(); c.arc(x, y - s * .55, s * .38, 0, TAU); c.fill(); c.lineWidth = s * .07; c.stroke(); c.fillStyle = 'rgba(255,255,220,.35)'; c.beginPath(); c.arc(x - s * .12, y - s * .66, s * .14, 0, TAU); c.fill(); };
const pine = (c, x, y, s, snow) => { c.fillStyle = 'rgba(62,42,22,.18)'; c.beginPath(); c.ellipse(x + s * .2, y + s * .05, s * .32, s * .12, 0, 0, TAU); c.fill(); c.fillStyle = snow ? '#6f8a78' : '#5f7a52'; c.strokeStyle = INK; c.lineWidth = s * .07;
  c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .3, y - s * .45); c.lineTo(x + s * .18, y - s * .45); c.lineTo(x + s * .38, y); c.lineTo(x - s * .38, y); c.lineTo(x - s * .18, y - s * .45); c.lineTo(x - s * .3, y - s * .45); c.closePath(); c.fill(); c.stroke();
  if (snow) { c.fillStyle = '#f6f8f8'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .14, y - s * .74); c.lineTo(x - s * .14, y - s * .74); c.closePath(); c.fill(); } };
const mountain = (c, x, y, w, h, o) => { o = o || {}; const lean = o.lean || 0, px = x + lean * w * .2, py = y - h;
  c.fillStyle = 'rgba(62,42,22,.16)'; c.beginPath(); c.ellipse(x + w * .15, y, w * .55, h * .08, 0, 0, TAU); c.fill();
  c.fillStyle = o.snow ? '#e8ecea' : '#dccaa0'; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(px, py); c.lineTo(x + w * .05, y); c.closePath(); c.fill();
  c.fillStyle = o.snow ? '#aebcc4' : o.dark ? '#8a7258' : '#a88d68'; c.beginPath(); c.moveTo(px, py); c.lineTo(x + w / 2, y); c.lineTo(x + w * .05, y); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(62,42,22,.45)'; c.lineWidth = w * .02; for (let i = 1; i < 5; i++) { const t = i / 5; c.beginPath(); c.moveTo(px + (x + w / 2 - px) * t, py + (y - py) * t); c.lineTo(px + (x + w * .05 - px) * t * .9 + w * .03, y - h * .02 * i); c.stroke(); }
  if (o.snow || o.cap) { c.fillStyle = '#fbfcfb'; c.beginPath(); c.moveTo(px, py); c.lineTo(px + w * .16, py + h * .3); c.lineTo(px + w * .05, py + h * .24); c.lineTo(px - w * .04, py + h * .33); c.lineTo(px - w * .13, py + h * .27); c.closePath(); c.fill(); }
  c.strokeStyle = INK; c.lineWidth = w * .035; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(px, py); c.lineTo(x + w / 2, y); c.stroke();
  if (o.vent) { c.fillStyle = 'rgba(230,110,40,.85)'; c.beginPath(); c.arc(px, py + h * .05, w * .05, 0, TAU); c.fill(); wisp(c, px + w * .02, py - h * .06, h * .55, w * .03); } };
/* smoke as inked wisps curling up */
const wisp = (c, x, y, h, lw) => { c.save(); c.strokeStyle = 'rgba(62,42,22,.55)'; c.lineWidth = lw; c.lineCap = 'round'; for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(x + k * h * .08, y); c.bezierCurveTo(x + h * .25 + k * h * .1, y - h * .3, x - h * .15, y - h * .55, x + h * .15 + k * h * .12, y - h * (.85 + k * .1)); c.stroke(); c.lineWidth *= .7; } c.restore(); };
const hill = (c, x, y, w) => { c.strokeStyle = INK2; c.lineWidth = w * .05; c.fillStyle = 'rgba(170,175,110,.55)'; c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y - w * .55, x + w / 2, y); c.fill(); c.stroke(); c.lineWidth = w * .03; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + w * (.05 + i * .1), y - w * (.18 - i * .05)); c.lineTo(x + w * (.1 + i * .1), y - w * (.06 - i * .02)); c.stroke(); } };
const dune = (c, x, y, w) => { c.strokeStyle = 'rgba(120,80,30,.75)'; c.lineWidth = w * .045; c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x - w * .1, y - w * .32, x + w / 2, y - w * .05); c.stroke(); c.fillStyle = 'rgba(120,80,30,.45)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(x - w * .2 + i * w * .09, y - w * .02 + (i % 2) * w * .06, w * .018, 0, TAU); c.fill(); } };
const palm = (c, x, y, s) => { c.strokeStyle = '#6a4a26'; c.lineWidth = s * .09; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * .15, y - s * .5, x + s * .05, y - s); c.stroke(); c.strokeStyle = '#4f7a3a'; c.lineWidth = s * .08; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * .55; c.beginPath(); c.moveTo(x + s * .05, y - s); c.quadraticCurveTo(x + s * .05 + Math.cos(a) * s * .35, y - s + Math.sin(a) * s * .35 - s * .1, x + s * .05 + Math.cos(a) * s * .55, y - s + Math.sin(a) * s * .55 + s * .12); c.stroke(); } };
const ruin = (c, x, y, w) => { c.save(); c.strokeStyle = INK; c.lineWidth = w * .035; c.fillStyle = '#e4d2a8';
  for (const [dx, h] of [[-.38, .5], [-.14, .78], [.12, .32], [.36, .62]]) { c.fillRect(x + dx * w - w * .06, y - h * w, w * .12, h * w); c.beginPath(); c.moveTo(x + dx * w - w * .06, y); c.lineTo(x + dx * w - w * .06, y - h * w); c.lineTo(x + dx * w - w * .02, y - h * w - w * .05); c.lineTo(x + dx * w + w * .06, y - h * w + w * .03); c.lineTo(x + dx * w + w * .06, y); c.stroke(); }
  c.beginPath(); c.moveTo(x - w * .2, y - w * .78); c.quadraticCurveTo(x - w * .02, y - w * 1.02, x + w * .12, y - w * .7); c.stroke(); c.fillStyle = 'rgba(120,80,30,.4)'; for (let i = 0; i < 5; i++) c.fillRect(x - w * .5 + i * w * .22, y + w * .02, w * .1, w * .05); c.restore(); };
const mesa = (c, x, y, w) => { c.fillStyle = '#d29a5a'; c.strokeStyle = INK; c.lineWidth = w * .03; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w * .32, y - w * .32); c.lineTo(x + w * .3, y - w * .32); c.lineTo(x + w / 2, y); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(110,60,20,.55)'; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x - w * (.5 - i * .06), y - w * i * .1); c.lineTo(x + w * (.5 - i * .06), y - w * i * .1); c.stroke(); } };
const field4 = (c, x, y, w, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(62,42,22,.55)'; c.lineWidth = w * .025; c.fillRect(-w / 2, -w * .35, w, w * .7); c.strokeRect(-w / 2, -w * .35, w, w * .7); c.strokeStyle = 'rgba(62,42,22,.25)'; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(-w / 2 + i * w / 6, -w * .35); c.lineTo(-w / 2 + i * w / 6, w * .35); c.stroke(); } c.restore(); };
/* ---------- lettering ---------- */
let SPACING = .42;
const spaced = (c, text, x, y, size, rot, bend, alpha) => { c.save(); c.translate(x, y); c.rotate(rot || 0); c.font = `italic ${size}px Georgia,'Times New Roman',serif`; const chars = text.split(''), gap = size * SPACING, ws = chars.map(ch => c.measureText(ch).width + gap), tot = ws.reduce((a, b) => a + b, 0) - gap;
  let at = -tot / 2; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (let i = 0; i < chars.length; i++) { const mid = at + ws[i] / 2 - gap / 2, u = mid / (tot / 2), yy = (bend || 0) * (1 - u * u), ang = -(bend || 0) * 2 * u / (tot / 2) * .5; c.save(); c.translate(mid, yy); c.rotate(Math.atan(ang)); c.strokeStyle = 'rgba(234,217,176,.85)'; c.lineWidth = size * .22; c.strokeText(chars[i], 0, 0); c.fillStyle = `rgba(62,42,22,${alpha || .82})`; c.fillText(chars[i], 0, 0); c.restore(); at += ws[i]; }
  c.restore(); };
/* ---------- furniture ---------- */
const compass = (c, x, y, r) => { c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = r * .025; c.fillStyle = 'rgba(234,217,176,.6)'; c.beginPath(); c.arc(0, 0, r * .72, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, r * .62, 0, TAU); c.stroke();
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * .62, Math.sin(a) * r * .62); c.lineTo(Math.cos(a) * r * (i % 4 ? .67 : .72), Math.sin(a) * r * (i % 4 ? .67 : .72)); c.stroke(); }
  const pt = (a, l, w, fillL, fillR) => { const ca = Math.cos(a), sa = Math.sin(a), cl = Math.cos(a - Math.PI / 2), sl = Math.sin(a - Math.PI / 2); c.fillStyle = fillL; c.beginPath(); c.moveTo(0, 0); c.lineTo(ca * l, sa * l); c.lineTo(cl * w, sl * w); c.closePath(); c.fill(); c.stroke(); c.fillStyle = fillR; c.beginPath(); c.moveTo(0, 0); c.lineTo(ca * l, sa * l); c.lineTo(-cl * w, -sl * w); c.closePath(); c.fill(); c.stroke(); };
  for (let i = 0; i < 4; i++) pt(i * Math.PI / 2 + Math.PI / 4, r * .5, r * .08, '#c9b48a', '#8a6a3a');
  for (let i = 0; i < 4; i++) pt(i * Math.PI / 2 - Math.PI / 2, r * .95, r * .13, i ? '#efe2c2' : '#b8452a', i ? '#5a4026' : '#7a2a1a');
  c.fillStyle = '#d8a83a'; c.beginPath(); c.arc(0, 0, r * .06, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = INK; c.font = `bold ${r * .26}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, -r * 1.1); c.restore(); };
const cartouche = (c, x, y, w, h) => { c.save(); c.translate(x, y); const r = h * .45;
  c.fillStyle = 'rgba(62,42,22,.18)'; c.fillRect(r * .3 + 20, 40, w - r * .6, h);
  c.fillStyle = '#f3e4bd'; c.strokeStyle = INK; c.lineWidth = 14; c.beginPath(); c.moveTo(r * .5, 0); c.lineTo(w - r * .5, 0); c.quadraticCurveTo(w - r * 1.1, h / 2, w - r * .5, h); c.lineTo(r * .5, h); c.quadraticCurveTo(r * 1.1, h / 2, r * .5, 0); c.closePath(); c.fill(); c.stroke();
  for (const sx of [r * .5, w - r * .5]) { c.fillStyle = '#d9c38e'; c.beginPath(); c.ellipse(sx, h / 2, r * .32, h * .55, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.ellipse(sx, h / 2, r * .16, h * .3, 0, 0, TAU); c.stroke(); }
  c.lineWidth = 6; c.strokeStyle = 'rgba(62,42,22,.5)'; c.strokeRect(r * 1.15, h * .12, w - r * 2.3, h * .76);
  c.fillStyle = '#6a2a14'; let fs = h * .44; c.font = `bold ${fs}px Cinzel,Georgia,serif`; while (c.measureText('The Kingdom of Lanternmoor').width > w - r * 2.8 && fs > 40) { fs -= 8; c.font = `bold ${fs}px Cinzel,Georgia,serif`; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('The Kingdom of Lanternmoor', w / 2, h * .52);
  c.restore(); };
const scalebar = (c, x, y, w) => { c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = 10; c.fillStyle = INK; for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f3e4bd' : INK; c.fillRect(i * w / 4, -40, w / 4, 50); } c.strokeRect(0, -40, w, 50);
  c.fillStyle = INK; c.font = 'italic 150px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'top'; for (let i = 0; i <= 4; i += 2) c.fillText(String(i * 10), i * w / 4, 30); c.fillText('leagues', w / 2, 200); c.restore(); };
const serpent = (c, x, y, d) => { c.save(); c.translate(x, y); c.scale(d, Math.abs(d)); c.strokeStyle = INK; c.lineWidth = 16; c.fillStyle = '#6f9a7a';
  for (let i = 0; i < 3; i++) { const hx = -380 + i * 230; c.beginPath(); c.moveTo(hx - 80, 0); c.bezierCurveTo(hx - 70, -170, hx + 70, -170, hx + 80, 0); c.lineTo(hx + 45, 0); c.bezierCurveTo(hx + 40, -100, hx - 40, -100, hx - 45, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#b8452a'; c.beginPath(); c.moveTo(hx - 20, -150); c.lineTo(hx, -205); c.lineTo(hx + 20, -150); c.fill(); c.fillStyle = '#6f9a7a'; }
  c.beginPath(); c.moveTo(310, 0); c.bezierCurveTo(300, -200, 430, -260, 470, -190); c.lineTo(520, -175); c.lineTo(480, -140); c.bezierCurveTo(440, -150, 380, -110, 360, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(455, -195, 12, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(62,42,22,.5)'; c.lineWidth = 8; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(-520 + i * 30 + 420 * (i + 2) * .5, 30); c.quadraticCurveTo(-480 + 420 * (i + 2) * .5, 10, -440 + 420 * (i + 2) * .5, 30); c.stroke(); } c.restore(); };
const ship = (c, x, y, d) => { c.save(); c.translate(x, y); c.scale(d * 1.1, 1.1); c.strokeStyle = INK; c.lineWidth = 12; c.fillStyle = '#8a5d34'; c.beginPath(); c.moveTo(-170, 0); c.lineTo(170, 0); c.lineTo(120, 70); c.lineTo(-130, 70); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -280); c.stroke(); c.fillStyle = '#f3ead2'; c.beginPath(); c.moveTo(10, -260); c.quadraticCurveTo(150, -150, 10, -30); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-10, -220); c.quadraticCurveTo(-120, -130, -10, -40); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#b8452a'; c.beginPath(); c.moveTo(0, -280); c.lineTo(70, -265); c.lineTo(0, -250); c.fill(); c.strokeStyle = 'rgba(62,42,22,.5)'; c.lineWidth = 8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 190, 70); c.quadraticCurveTo(s * 230, 50, s * 270, 75); c.stroke(); } c.restore(); };

/* ---------- the sheet ----------
   build() works out the land, coast, rivers, roads and every map symbol once per layout; render() draws any part of
   the sheet at any scale from that, so a zoomed-in view is drawn sharp at its own resolution instead of blown up.
   Names (regions, seas) are not painted in: the map draws them live at a fixed screen size. */
let NOISE = null, GLS_NOW = 1;
const noiseTile = () => { if (NOISE) return NOISE; const n = document.createElement('canvas'); n.width = n.height = 192; const x = n.getContext('2d'), im = x.createImageData(192, 192), r = rng(77);
  for (let i = 0; i < im.data.length; i += 4) { const v = 170 + r() * 85; im.data[i] = v; im.data[i + 1] = v * .96; im.data[i + 2] = v * .88; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return NOISE = n; };
const GEO = {};
const build = (name, KW, KH, pos, routes) => {
  const key = name + KW + 'x' + KH; if (GEO[key]) return GEO[key];
  const S = SPEC[name], R0 = rng(name === 'wide' ? 11 : 23);
  /* the land: marching squares over the field */
  const cell = 55, nx = Math.ceil(KW / cell) + 1, ny = Math.ceil(KH / cell) + 1, F = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[j * nx + i] = field(S, pos, i * cell, j * cell);
  const land = new Path2D(), coast = new Path2D();
  /* whole land cells are merged into runs, so the fill has few pieces and no hairline seams between them */
  for (let j = 0; j < ny - 1; j++) { let run = -1;
    for (let i = 0; i < nx; i++) {
      const full = i < nx - 1 && F[j * nx + i] > 0 && F[j * nx + i + 1] > 0 && F[(j + 1) * nx + i + 1] > 0 && F[(j + 1) * nx + i] > 0;
      if (full) { if (run < 0) run = i; continue; }
      if (run >= 0) { land.rect(run * cell - 1, j * cell - 1, (i - run) * cell + 2, cell + 2); run = -1; }
      if (i >= nx - 1) continue;
      const x = i * cell, y = j * cell, v = [F[j * nx + i], F[j * nx + i + 1], F[(j + 1) * nx + i + 1], F[(j + 1) * nx + i]], k = (v[0] > 0) | (v[1] > 0) << 1 | (v[2] > 0) << 2 | (v[3] > 0) << 3;
      if (!k) continue;
      const C = [[x, y], [x + cell, y], [x + cell, y + cell], [x, y + cell]], poly = [], pts = [];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if (a > 0) poly.push(C[e]); if ((a > 0) !== (b > 0)) { const t = a / (a - b), P = [C[e][0] + (C[(e + 1) % 4][0] - C[e][0]) * t, C[e][1] + (C[(e + 1) % 4][1] - C[e][1]) * t]; poly.push(P); pts.push(P); } }
      land.moveTo(poly[0][0], poly[0][1]); for (let q = 1; q < poly.length; q++) land.lineTo(poly[q][0], poly[q][1]); land.closePath();
      for (let q = 0; q + 1 < pts.length; q += 2) { coast.moveTo(pts[q][0], pts[q][1]); coast.lineTo(pts[q + 1][0], pts[q + 1][1]); } } }
  const rivers = S.rivers.map((rv, ri) => { const P = []; for (let i = 0; i < rv.length - 1; i++) { const [x0, y0] = rv[i], [x1, y1] = rv[i + 1]; for (let k = 0; k < 10; k++) { const t = k / 10, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, n = (fbm(x / 500, y / 500, 41 + ri) - .5) * 260, L = hyp(x1 - x0, y1 - y0); P.push([x - (y1 - y0) / L * n, y + (x1 - x0) / L * n]); } } P.push(rv[rv.length - 1]); return P; });
  const roads = roadPaths(pos, routes), isLand = (x, y) => field(S, pos, x, y) > .35;
  /* room kept clear: cities, roads, rivers, the compass, the cartouche and the key box */
  const [qx, qy, qr] = S.compass, [tx, ty, tw, th] = S.cart, KB = keyBox(name, KW, KH);
  const LR = (S.regions || []).map(([t, x, y]) => [x, y, t.length * 125, 260]).concat([[S.marshName[1], S.marshName[2], 700, 200]]);
  const free = (x, y) => LR.every(([lx, ly, hw, hh]) => Math.abs(x - lx) > hw || Math.abs(y - ly) > hh) && hyp(x - qx, y - qy) > qr * 1.55 && !(x > tx - 250 && x < tx + tw + 250 && y > ty - 300 && y < ty + th + 250) && !(x > KB[0] - 200 && x < KB[0] + KB[2] + 200 && y > KB[1] - 300 && y < KB[1] + KB[3] + 200);
  const clear = (x, y, cityR, roadR) => free(x, y) && pos.every(([cx, cy]) => hyp(x - cx, y - cy) > cityR) && roads.every(r => distToPoly(x, y, r.P) > roadR) && rivers.every(P => distToPoly(x, y, P) > 150);
  const GL = []; /* map symbols: [y, x, radius, draw(c)] */
  const add = (x, y, r, f, fine) => (fine ? GLF : GL).push([y, x, r, f]), GLF = [];
  const E = pos[2], Fr = pos[4], Sd = pos[3], oas = S.bumps[S.oasis] || [Sd[0] + 1000, Sd[1] + 800];
  /* the Forge Peaks */
  const ER = name === 'tall' ? 1500 : 1750;
  for (let y = E[1] - 2000; y < E[1] + 1700; y += 330) for (let x = E[0] - 2400; x < E[0] + 2400; x += 380) { const jx = x + (R0() - .5) * 220, jy = y + (R0() - .5) * 180, d = hyp((jx - E[0]) / 1.2, jy - E[1]); if (d > ER + fbm(jx / 900, jy / 900, 5) * 400 || !isLand(jx, jy) || !clear(jx, jy, 840, 240)) continue;
    const h = 300 + R0() * 200 * (1 - d / 2400), o = { dark: R0() < .3, vent: R0() < .12, cap: h > 520, lean: R0() - .5 }; add(jx, jy, h * 1.4, c => mountain(c, jx, jy, h * 1.1, h, o)); }
  /* the Frost Wilds: snowy peaks and pines */
  for (let y = Fr[1] - 2000; y < Fr[1] + 2400; y += 200) for (let x = Fr[0] - 2600; x < Fr[0] + 2600; x += 200) { const jx = x + (R0() - .5) * 140, jy = y + (R0() - .5) * 140, d = hyp(jx - Fr[0], jy - Fr[1]); if (d > 2500 || !isLand(jx, jy) || !clear(jx, jy, 820, 200)) continue;
    if (d > 1100 && d < 2000 && R0() < .28 && jy < Fr[1] + 100) { const h = 360 + R0() * 120, o = { snow: 1, lean: R0() - .5 }; add(jx, jy, 520, c => mountain(c, jx, jy, 380, h, o)); }
    else if (fbm(jx / 900, jy / 900, 9) > .45) { const s2 = 120 + R0() * 40; add(jx, jy, 180, c => pine(c, jx, jy, s2, 1)); } }
  /* the Dune Wastes: the whole desert, round Sandreach and south-east of it */
  const desert = (x, y) => hyp(x - Sd[0], (y - Sd[1]) * .9) < 3300 || (x > Sd[0] - 600 && y > Sd[1] - 300 && hyp(x - Sd[0], y - Sd[1]) < 4600);
  for (let y = Sd[1] - 2800; y < Sd[1] + 3400; y += 400) for (let x = Sd[0] - 3200; x < Sd[0] + 4400; x += 440) { const jx = x + (R0() - .5) * 260, jy = y + (R0() - .5) * 200; if (!desert(jx, jy) || !isLand(jx, jy) || !clear(jx, jy, 820, 200) || hyp(jx - oas[0], jy - oas[1]) < 420 || fbm(jx / 700, jy / 700, 21) < .4) continue;
    const w = 340 + R0() * 140; add(jx, jy, w, c => dune(c, jx, jy, w)); }
  for (const [dx, dy] of [[1500, -900], [-1700, 1500]]) { const x = Sd[0] + dx, y = Sd[1] + dy; if (isLand(x, y) && clear(x, y, 820, 260)) add(x, y, 500, c => ruin(c, x, y, 420)); }
  /* the empty middle of the desert: a second oasis, ruins and a caravan track */
  const MID = S.mid || []; for (const [kind, x, y, k2] of MID) { if (!isLand(x, y)) continue;
    if (kind === 'oasis') { add(x, y + 40, 260, c => { c.fillStyle = '#9fc4bf'; c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.ellipse(x, y, 230, 120, 0, 0, TAU); c.fill(); c.stroke(); }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, px = x + Math.cos(a) * 330, py = y + Math.sin(a) * 190; add(px, py, 260, c => palm(c, px, py, 170)); } }
    if (kind === 'ruin') add(x, y, 500, c => ruin(c, x, y, k2 || 380));
    if (kind === 'dunes') for (let i = 0; i < 9; i++) { const jx = x + (R0() - .5) * 2400, jy = y + (R0() - .5) * 1300, w = 300 + R0() * 120; if (isLand(jx, jy) && clear(jx, jy, 820, 200)) add(jx, jy, w, c => dune(c, jx, jy, w)); } }
  const tracks = (S.tracks || []).map(P => P.filter(([x, y]) => isLand(x, y)));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = oas[0] + Math.cos(a) * (oas[2] + 140), y = oas[1] + Math.sin(a) * (oas[2] * .8 + 110); add(x, y, 260, c => palm(c, x, y, 190)); }
  /* farmland round Thornwick and Saltmere */
  const FC = ['#d9cf8a', '#b9c27a', '#cdb67a', '#c6cf8e', '#e0c98a'];
  for (const ci of [0, 1]) { const [cx, cy] = pos[ci]; for (let i = 0; i < 46; i++) { const a = R0() * TAU, r = 900 + R0() * 900, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .8; if (!isLand(x, y) || !clear(x, y, 820, 150) || desert(x, y) || hyp(x - Sd[0], y - Sd[1]) < 3900 || hyp(x - S.marsh[0], y - S.marsh[1]) < S.marsh[2] + 450) continue; const w = 230 + R0() * 120, an = a * .3 + (R0() - .5) * .5, col = FC[(R0() * 5) | 0]; GL.push([y - 400, x, w, c => field4(c, x, y, w, an, col)]); } }
  /* forests and hills over the rest (never in the desert, the peaks or the snow) */
  const biome = (x, y) => hyp((x - E[0]) / 1.2, y - E[1]) < ER + 300 || hyp(x - Fr[0], y - Fr[1]) < 2100 || desert(x, y) || hyp(x - Sd[0], y - Sd[1]) < 3700;
  for (let y = 300; y < KH - 200; y += 150) for (let x = 300; x < KW - 200; x += 150) { const jx = x + (R0() - .5) * 110, jy = y + (R0() - .5) * 110; if (biome(jx, jy) || !isLand(jx, jy)) continue; const n = fbm(jx / 1700, jy / 1700, 13);
    if (n > .57 && clear(jx, jy, 900, 170)) { const north = jy < KH * .42, s2 = north ? 120 + R0() * 30 : 130 + R0() * 30, r2 = R0(); add(jx, jy, 200, north ? c => pine(c, jx, jy, s2) : c => tree(c, jx, jy, s2, r2)); }
    else if (n > .47 && n < .49 && R0() < .35 && clear(jx, jy, 1000, 220)) add(jx, jy, 300, c => { hill(c, jx - 90, jy, 240); hill(c, jx + 80, jy + 30, 200); }); }
  /* marsh hatching */
  { const [mx, my, mr] = S.marsh, M = []; for (let i = 0; i < 70; i++) { const a = R0() * TAU, r = Math.sqrt(R0()) * mr, x = mx + Math.cos(a) * r, y = my + Math.sin(a) * r * .7; if (isLand(x, y)) M.push([x, y]); }
    GL.push([my, mx, mr + 100, c => { const q = GLS_NOW; c.save(); c.strokeStyle = 'rgba(62,90,60,.7)'; c.lineWidth = 10 * q; for (const [x, y] of M) { c.beginPath(); c.moveTo(x - 60 * q, y); c.lineTo(x + 60 * q, y); c.moveTo(x - 20 * q, y); c.lineTo(x - 30 * q, y - 50 * q); c.moveTo(x + 5 * q, y); c.lineTo(x + 5 * q, y - 60 * q); c.moveTo(x + 25 * q, y); c.lineTo(x + 38 * q, y - 45 * q); c.stroke(); } c.restore(); }, 1]); }
  for (const [cx, cy] of pos) for (let i = 0; i < 260; i++) { const a = R0() * TAU, r = 1000 + Math.sqrt(R0()) * 1500, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (!isLand(x, y) || !clear(x, y, 950, 90)) continue; const k = R0(), sz = 40 + R0() * 25, an = (R0() - .5) * .8, col = FC[(R0() * 5) | 0];
    if (biome(x, y)) { if (desert(x, y)) add(x, y, 80, c => dune(c, x, y, sz * 2.2), 1); else if (hyp(x - Fr[0], y - Fr[1]) < 2600) add(x, y, 60, c => pine(c, x, y, sz, 1), 1); else add(x, y, 60, c => { c.fillStyle = 'rgba(62,42,22,.35)'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }, 1); }
    else if (k < .45) add(x, y, 60, c => tree(c, x, y, sz, k * 2), 1); else if (k < .75 && hyp(x - S.marsh[0], y - S.marsh[1]) > S.marsh[2]) add(x, y - 100, 90, c => field4(c, x, y, sz * 1.8, an, col), 1); else add(x, y, 40, c => { c.strokeStyle = 'rgba(80,100,50,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 10, y); c.lineTo(x - 14, y - 16); c.moveTo(x, y); c.lineTo(x, y - 20); c.moveTo(x + 10, y); c.lineTo(x + 15, y - 15); c.stroke(); }, 1); }
  GL.sort((a, b) => a[0] - b[0]); GLF.sort((a, b) => a[0] - b[0]);
  const blots = []; for (let i = 0; i < 26; i++) blots.push([R0() * KW, R0() * KH, 500 + R0() * 1200]);
  return (GEO[key] = { name, S, KW, KH, pos, land, coast, rivers, roads, GL, GLF, blots, tracks }); };
/* draw the part of the sheet x0..x0+w, y0..y0+h (kingdom units) into c at s px per unit, from canvas px (0,0) */
const render = (c, g, s, x0, y0, w, h) => {
  const { S, KW, KH, pos, land, coast, rivers, roads, GL, GLF } = g;
  const LWK = Math.max(.3, Math.min(1, Math.pow(.2 / s, .75))), GLS = Math.max(.32, Math.min(1, Math.pow(.24 / s, 1.1))); /* zoomed in: thinner lines, smaller symbols */
  c.save(); c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s); c.lineCap = 'round'; c.lineJoin = 'round';
  const vis = (x, y, r) => x + r > x0 && x - r < x0 + w && y + r > y0 && y - r < y0 + h;
  c.fillStyle = SEA; c.fillRect(x0, y0, w, h);
  /* ripples in the sea along the coast */
  for (const [lw, a] of [[420, .22], [280, .32], [150, .45]]) { c.strokeStyle = `rgba(70,100,105,${a})`; c.lineWidth = lw; c.stroke(coast); c.strokeStyle = SEA; c.lineWidth = lw - 14; c.stroke(coast); }
  /* the land, washed in colour */
  c.fillStyle = LAND; c.fill(land); c.save(); c.clip(land);
  const wash = (x, y, r, col, a) => { if (!vis(x, y, r)) return; const gr = c.createRadialGradient(x, y, r * .1, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, col + '00'); c.globalAlpha = a; c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  wash(pos[0][0], pos[0][1], 3600, '#b4c482', .7); wash(pos[1][0], pos[1][1], 3200, '#bac884', .65);
  wash(pos[2][0], pos[2][1], 2300, '#d6c29c', .6); wash(pos[3][0], pos[3][1], 3000, '#ebc67c', .8); wash(pos[3][0], pos[3][1], 2000, '#eec777', .7); wash(pos[3][0] + 900, pos[3][1] + 900, 2600, '#ecc985', .6); wash(pos[4][0], pos[4][1], 3000, '#dce4e6', .95); wash(pos[4][0] + 900, pos[4][1] - 500, 2200, '#eef2f2', .8);
  for (const [bx, by, br] of g.blots) wash(bx, by, br, '#f6ecd0', .08); /* light watercolour blotches (no grey-brown smudges) */
  c.strokeStyle = 'rgba(110,120,60,.22)'; c.lineWidth = 220; c.stroke(coast); c.strokeStyle = 'rgba(110,120,60,.2)'; c.lineWidth = 90; c.stroke(coast);
  c.restore();
  /* rivers: thin at the source, wider to the mouth */
  for (const P of rivers) for (const [col, add] of [[INK2, 16 * LWK], ['#8fb3b8', 0]]) { c.strokeStyle = col; for (let i = 1; i < P.length; i++) { if (!vis(P[i][0], P[i][1], 400)) continue; c.lineWidth = (18 + 70 * i / P.length) * (.5 + LWK * .5) + add; c.beginPath(); c.moveTo(P[i - 1][0], P[i - 1][1]); c.lineTo(P[i][0], P[i][1]); c.stroke(); } }
  c.strokeStyle = INK; c.lineWidth = 20 * LWK; c.stroke(coast);
  /* caravan tracks: dotted, with camel prints */
  c.save(); c.strokeStyle = 'rgba(110,70,30,.7)'; c.lineWidth = 14 * LWK; c.setLineDash([40 * LWK, 60 * LWK]); for (const P of g.tracks || []) { if (P.length < 2) continue; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); c.lineTo(P[P.length - 1][0], P[P.length - 1][1]); c.stroke(); } c.restore();
  const glyph = (x, y, f) => { if (GLS < .99) { c.save(); c.translate(x, y); c.scale(GLS, GLS); c.translate(-x, -y); f(c); c.restore(); } else f(c); };
  GLS_NOW = GLS; for (const [y, x, r, f, raw] of GL) if (vis(x, y, r)) { if (raw) f(c); else glyph(x, y, f); }
  if (GLS < .7) for (const [y, x, r, f] of GLF) if (vis(x, y, r)) f(c);
  /* the King's Road: a double inked line, milestones, bridges */
  const stone = (x, y) => { const k = 26 * Math.max(.6, LWK); c.fillStyle = '#d8ccb0'; c.strokeStyle = INK; c.lineWidth = 7 * LWK; c.beginPath(); c.moveTo(x - k, y + k * .7); c.lineTo(x - k, y - k * .5); c.quadraticCurveTo(x, y - k * 1.5, x + k, y - k * .5); c.lineTo(x + k, y + k * .7); c.closePath(); c.fill(); c.stroke(); };
  for (const r of roads) { const pth = new Path2D(), A0 = pos[r.a], B0 = pos[r.b], Q = r.P.filter(([x, y]) => hyp(x - A0[0], y - A0[1]) > 620 && hyp(x - B0[0], y - B0[1]) > 620); Q.forEach(([x, y], i) => i ? pth.lineTo(x, y) : pth.moveTo(x, y)); const rw = .45 + LWK * .55; c.strokeStyle = INK; c.lineWidth = 80 * rw; c.stroke(pth); c.strokeStyle = '#f3e4bd'; c.lineWidth = 80 * rw - 34 * LWK; c.stroke(pth); c.strokeStyle = 'rgba(110,60,25,.85)'; c.lineWidth = 14 * LWK; c.setLineDash([60 * rw, 70 * rw]); c.stroke(pth); c.setLineDash([]);
    for (let i = 6; i < r.P.length - 5; i += 7) { const [x, y] = r.P[i]; stone(x, y); }
    if (Q.length > 1) { stone(Q[0][0], Q[0][1]); stone(Q[Q.length - 1][0], Q[Q.length - 1][1]); }
    let last = -9; for (let i = 1; i < r.P.length - 1; i++) { const [x, y] = r.P[i]; if (i - last > 4 && rivers.some(P => distToPoly(x, y, P) < 60)) { last = i; const [xa, ya] = r.P[i - 1], [xb, yb] = r.P[i + 1], a = Math.atan2(yb - ya, xb - xa); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#c9b48a'; c.strokeStyle = INK; c.lineWidth = 12 * LWK; c.fillRect(-110, -55, 220, 110); c.beginPath(); c.moveTo(-110, -55); c.quadraticCurveTo(0, -95, 110, -55); c.moveTo(-110, 55); c.quadraticCurveTo(0, 95, 110, 55); c.stroke(); c.restore(); } } }
  /* sea furniture */
  if (vis(S.serpent[0], S.serpent[1], 700)) serpent(c, S.serpent[0], S.serpent[1], S.serpent[2]);
  for (const sh of [S.ship, S.ship2]) if (vis(sh[0], sh[1], 400)) ship(c, sh[0], sh[1], sh[2]);
  if (vis(S.compass[0], S.compass[1], S.compass[2] * 1.3)) compass(c, ...S.compass);
  /* the frame */
  c.strokeStyle = INK; c.lineWidth = 26 * LWK; c.strokeRect(70, 70, KW - 140, KH - 140); c.lineWidth = 9 * LWK; c.strokeRect(130, 130, KW - 260, KH - 260);
  for (const [x, y] of [[70, 70], [KW - 70, 70], [70, KH - 70], [KW - 70, KH - 70]]) { c.fillStyle = '#efe0b8'; c.beginPath(); c.arc(x, y, 70, 0, TAU); c.fill(); c.lineWidth = 12; c.stroke(); c.fillStyle = '#b8452a'; c.beginPath(); c.arc(x, y, 30, 0, TAU); c.fill(); }
  /* paper: grain (in screen pixels) and worn, darker edges (in kingdom units) */
  c.globalCompositeOperation = 'multiply';
  const gr = c.createRadialGradient(KW / 2, KH / 2, Math.max(KW, KH) * .4, KW / 2, KH / 2, Math.max(KW, KH) * .72); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(170,120,70,.38)'); c.fillStyle = gr; c.fillRect(x0, y0, w, h);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .38; const pat = c.createPattern(noiseTile(), 'repeat'); c.fillStyle = pat; c.fillRect(0, 0, Math.ceil(w * s), Math.ceil(h * s));
  c.restore(); };
const paint = (name, KW, KH, pos, routes, s) => {
  const t0 = performance.now(), g = build(name, KW, KH, pos, routes), cv = document.createElement('canvas'); cv.width = Math.round(KW * s); cv.height = Math.round(KH * s);
  render(cv.getContext('2d'), g, s, 0, 0, KW, KH); cv.ms = Math.round(performance.now() - t0); return cv; };
/* a sharp copy of part of the sheet, for zoomed-in views */
const paintPart = (name, KW, KH, pos, routes, s, x0, y0, w, h) => { const g = build(name, KW, KH, pos, routes), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * s)); cv.height = Math.max(1, Math.ceil(h * s)); render(cv.getContext('2d'), g, s, x0, y0, w, h); return cv; };
/* the key box in the corner (kingdom units, used to keep symbols out from under it): x, y, w, h */
const keyBox = (name, KW, KH) => name === 'wide' ? [230, KH - 1640, 3500, 1410] : [0, 0, 0, 0];
/* names, drawn live at a fixed screen size (the map calls this every frame); a = opacity */
const names = (c, name, toS, a, bounds0, avoid) => { avoid = avoid || []; const bounds = { x: bounds0.x + 12, y: bounds0.y + 8, w: bounds0.w - 24, h: bounds0.h - 16 }; const S = SPEC[name], out = []; if (a <= .01) return out; c.save(); c.globalAlpha = a; const small = bounds.w < 500;
  const [cx, cy, cw, ch] = S.cart, p = toS(cx, cy), q = toS(cx + cw, cy + ch), k = (q.x - p.x) / cw; c.save(); c.translate(p.x, p.y); c.scale(k, k); cartouche(c, 0, 0, cw, ch); c.restore(); out.push({ x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y });
  const hit = (R, L, m) => { m = m || 0; return L.some(o => R.x < o.x + o.w + m && R.x + R.w + m > o.x && R.y < o.y + o.h + m && R.y + R.h + m > o.y); };
  SPACING = small ? .24 : .38;
  const put = (t, x, y, rot, px, alpha, alt) => { const anchors = [[x, y]].concat(alt || []); for (const [ax, ay] of anchors) { if (tryAt(t, ax, ay, rot, px, alpha)) return; } };
  const o0 = toS(0, 0), kk = toS(1000, 0).x - o0.x, pos = (G.KINGDOM || {}).pos || [], sea = R => { for (let q = 0; q <= 8; q++) { const sx = R.x + R.w * (R.w > R.h ? q / 8 : .5), sy = R.y + R.h * (R.w > R.h ? .5 : q / 8); if (field(S, pos, (sx - o0.x) / kk * 1000, (sy - o0.y) / kk * 1000) > -.08) return false; } return true; };
  let SEA_ONLY = false;
  const tryAt = (t, x, y, rot, px, alpha) => { const p = toS(x, y); c.font = `italic ${px}px Georgia,'Times New Roman',serif`; let L = 0; for (const ch of t) L += c.measureText(ch).width + px * SPACING; L = L / 2 + 4;
    const fit = (X, Y) => rot ? [Math.max(bounds.x + px, X), Math.max(bounds.y + L, Math.min(bounds.y + bounds.h - L, Y))] : [Math.max(bounds.x + L, Math.min(bounds.x + bounds.w - L, X)), Math.max(bounds.y + px, Math.min(bounds.y + bounds.h - px, Y))];
    const rectAt = (X, Y) => rot ? { x: X - px * .8, y: Y - L, w: px * 1.6, h: L * 2 } : { x: X - L, y: Y - px * .75, w: L * 2, h: px * 1.5 };
    const tries = rot ? [[0, 0], [0, -40], [0, 40], [0, -80], [0, 80], [0, -120], [0, 120]] : [[0, 0], [0, -20], [0, 20], [-40, 0], [40, 0], [0, -38], [0, 38], [-70, 0], [70, 0], [-40, -30], [40, -30], [-40, 30], [40, 30], [0, -56], [0, 56], [-100, 0], [100, 0]];
    let best = null; for (const [dx, dy] of tries) { const [X, Y] = fit(p.x + dx, p.y + dy), R = rectAt(X, Y); if (!hit(R, avoid) && !hit(R, out, 7) && (!SEA_ONLY || sea(R))) { best = [X, Y, R]; break; } }
    if (!best) return false;
    if (!SEA_ONLY) { const B = best[2]; c.save(); c.globalAlpha = a * .8; c.shadowColor = 'rgba(238,226,192,1)'; c.shadowBlur = 10; c.fillStyle = 'rgba(238,226,192,.82)'; c.beginPath(); c.roundRect(B.x + 2, B.y + 1, B.w - 4, B.h - 2, B.h / 2); c.fill(); c.restore(); }
    spaced(c, t, best[0], best[1], px, rot, 0, alpha); out.push(best[2]); return true; };
  for (const [t, x, y, rot] of S.regions) put(t, x, y, rot, small ? 13 : 14, .9, (S.alt || {})[t]);
  SEA_ONLY = true; for (const [t, x, y, rot] of S.seas) put(t, x, y, rot, small ? 12 : 13, .8, (S.alt || {})[t]); SEA_ONLY = false;
  SPACING = .42;
  put(S.marshName[0], S.marshName[1], S.marshName[2], 0, 12, .75);
  c.restore(); return out; };

/* ---------- the cities (live: they show the realm's state) ---------- */
const ROOF = [['#a8503a', '#8a4a32', '#b86a3a'], ['#c87a3e', '#e8dcc8', '#b8603e'], ['#5e626a', '#7d6e5c', '#4b4f55'], ['#d8b880', '#c09058', '#ece0c0'], ['#e6ecf0', '#c8d0d8', '#f2f4f6']];
const WALL = ['#c4b89c', '#d8ccb0', '#8e8478', '#e0c898', '#b8b4aa'];
const house = (c, x, y, w, h, roof, steep) => { c.fillStyle = '#efe4cc'; c.fillRect(x - w / 2, y - h * .4, w, h * .4); c.strokeRect(x - w / 2, y - h * .4, w, h * .4); c.fillStyle = roof; c.beginPath(); c.moveTo(x - w / 2 - 1, y - h * .4); c.lineTo(x, y - h * (steep ? 1.25 : .9)); c.lineTo(x + w / 2 + 1, y - h * .4); c.closePath(); c.fill(); c.stroke(); };
const tower = (c, x, y, w, h, roof, wall) => { c.fillStyle = wall; c.fillRect(x - w / 2, y - h, w, h); c.strokeRect(x - w / 2, y - h, w, h); c.fillStyle = roof; c.beginPath(); c.moveTo(x - w / 2 - 2, y - h); c.lineTo(x, y - h - w * 1.2); c.lineTo(x + w / 2 + 2, y - h); c.closePath(); c.fill(); c.stroke(); };
const flag = (c, x, y, t, col) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 9); c.stroke(); const w = Math.sin(t * 6 + x) * 1.5; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 9); c.quadraticCurveTo(x + 4, y - 9 + w, x + 8, y - 7.5); c.lineTo(x, y - 5.5); c.closePath(); c.fill(); };
const dragonGlyph = (c, x, y, s, col) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.beginPath(); c.moveTo(-10, 2); c.quadraticCurveTo(-2, -2, 6, 0); c.lineTo(11, -3); c.lineTo(9, 1); c.quadraticCurveTo(2, 4, -10, 2); c.fill(); c.beginPath(); c.moveTo(-2, 0); c.lineTo(-8, -10); c.lineTo(-1, -5); c.lineTo(3, -11); c.lineTo(3, -1); c.closePath(); c.fill(); c.restore(); };
/* one realm. size = width in screen px; st: { cur, freed, locked, unseen, dragon, pulse } */
/* a large city picture keeps fine ink lines: every line width on this context is scaled while it draws */
const LWD = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'lineWidth');
const thinLines = (c, f) => { if (f >= .99 || Object.prototype.hasOwnProperty.call(c, 'lineWidth')) return false; Object.defineProperty(c, 'lineWidth', { configurable: true, get() { return LWD.get.call(c) / f; }, set(v) { LWD.set.call(c, v * f); } }); return true; };
const cityLive = (c, ci, x, y, size, st, t) => { const th = thinLines(c, Math.min(1, Math.pow(110 / size, .55))); try { cityLive0(c, ci, x, y, size, st, t); } finally { if (th) delete c.lineWidth; } };
const cityLive0 = (c, ci, x, y, size, st, t) => {
  const k = size / 100, id = CITY[ci], roof = ROOF[ci], wall = WALL[ci];
  c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
  if (st.freed && !st.unseen) { const g = c.createRadialGradient(0, 0, 5, 0, 0, 62); g.addColorStop(0, `rgba(255,214,110,${.5 + .15 * Math.sin(t * 2)})`); g.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, TAU); c.fill(); }
  if (st.cur) { c.strokeStyle = `rgba(184,69,42,${.55 + .35 * Math.sin(t * 3)})`; c.lineWidth = 2.2; c.setLineDash([5, 4]); c.beginPath(); c.ellipse(0, 6, 54 + Math.sin(t * 3) * 3, 38 + Math.sin(t * 3) * 2, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
  c.fillStyle = 'rgba(62,42,22,.22)'; c.beginPath(); c.ellipse(4, 22, 48, 16, 0, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.6;
  /* behind the walls */
  if (id === 'iron') { for (const [mx, h, w] of [[-26, 46, 44], [6, 62, 56], [34, 40, 40]]) mountain(c, mx, -2, w, h, { dark: mx > 0, vent: mx === 6 }); }
  if (id === 'bay') { c.fillStyle = '#b5bf7e'; c.beginPath(); c.moveTo(-40, 6); c.quadraticCurveTo(-8, -38, 30, 6); c.fill(); c.stroke(); }
  if (id === 'sun') { c.fillStyle = SEA; c.beginPath(); c.ellipse(4, 26, 52, 16, 0, 0, Math.PI); c.fill(); c.strokeStyle = INK; c.stroke(); c.strokeStyle = 'rgba(70,100,105,.6)'; c.lineWidth = 1; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-36 + i * 26, 33); c.quadraticCurveTo(-30 + i * 26, 30, -24 + i * 26, 33); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; }
  /* the wall */
  const ry = id === 'iron' ? 16 : 22, cy = id === 'iron' ? 12 : 8;
  c.fillStyle = wall; c.beginPath(); c.ellipse(0, cy, 42, ry, 0, id === 'sun' ? Math.PI * 1.02 : 0, id === 'sun' ? Math.PI * 1.98 : TAU); c.lineWidth = 5.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = wall; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = INK;
  /* houses inside */
  const R = rng(ci * 97 + 5), H = []; for (let i = 0; i < 14; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .82, hx = Math.cos(a) * 34 * r, hy = cy + Math.sin(a) * (ry - 6) * r; H.push([hy, hx]); } H.sort((a, b) => a[0] - b[0]);
  c.lineWidth = 1; for (const [hy, hx] of H) { if (id === 'desert' && R() < .35) { c.fillStyle = '#efe4cc'; c.fillRect(hx - 4, hy - 5, 8, 5); c.strokeRect(hx - 4, hy - 5, 8, 5); c.fillStyle = R() < .5 ? '#e0b84a' : '#f2ead6'; c.beginPath(); c.arc(hx, hy - 5, 4, Math.PI, 0); c.fill(); c.stroke(); } else house(c, hx, hy, 7, 8, roof[(R() * 3) | 0], id === 'snow'); }
  if (id === 'snow') { c.fillStyle = '#fbfcfb'; for (const [hy, hx] of H) { c.beginPath(); c.moveTo(hx, hy - 10); c.lineTo(hx + 2, hy - 7); c.lineTo(hx - 2, hy - 7); c.fill(); } }
  c.lineWidth = 1.4;
  /* towers on the wall */
  const TW = id === 'sun' ? [-38, -20, 20, 38].map(dx => [dx, cy - Math.sqrt(Math.max(0, 1 - (dx / 42) ** 2)) * ry]) : [-40, -22, 0, 22, 40].map((dx, i) => [dx, cy + (i % 2 ? -1 : 1) * Math.sqrt(Math.max(0, 1 - (dx / 42) ** 2)) * ry]);
  for (const [tx, ty] of TW.sort((a, b) => a[1] - b[1])) { tower(c, tx, ty + 3, 7, 10, roof[0], wall); if (st.freed && !st.unseen) flag(c, tx, ty - 15, t, '#d8a83a'); }
  /* the landmark */
  if (id === 'bay') { const kx = -6, ky = -14; c.fillStyle = wall; c.fillRect(kx - 10, ky - 16, 20, 16); c.strokeRect(kx - 10, ky - 16, 20, 16); for (const dx of [-12, 12]) tower(c, kx + dx, ky, 7, 20, '#2f5a8a', wall); tower(c, kx, ky - 14, 9, 14, '#2f5a8a', wall); flag(c, kx, ky - 42, t, '#b8452a');
    c.strokeStyle = '#7fa8b4'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-52, 20); c.quadraticCurveTo(-10, 12, 10, 24); c.quadraticCurveTo(30, 34, 54, 28); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.4; c.fillStyle = '#c9b48a'; c.fillRect(-4, 15, 9, 8); c.strokeRect(-4, 15, 9, 8); }
  if (id === 'sun') { const lx = 40, ly = 22; c.fillStyle = '#f4f0e6'; c.beginPath(); c.moveTo(lx - 5, ly); c.lineTo(lx - 3, ly - 30); c.lineTo(lx + 3, ly - 30); c.lineTo(lx + 5, ly); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#b8452a'; c.fillRect(lx - 4.4, ly - 10, 8.8, 4); c.fillRect(lx - 3.6, ly - 22, 7.2, 4);
    const gl = .5 + .4 * Math.sin(t * 2.4); c.fillStyle = `rgba(255,214,110,${gl})`; c.beginPath(); c.arc(lx, ly - 33, 7, 0, TAU); c.fill(); c.fillStyle = '#f0c040'; c.beginPath(); c.arc(lx, ly - 33, 2.6, 0, TAU); c.fill();
    for (const [sx, sy, d] of [[-24, 34, 1], [6, 38, -1]]) { c.save(); c.translate(sx, sy); c.scale(d * .05, .05); ship(c, 0, 0, 1); c.restore(); } }
  if (id === 'iron') { for (const [fx, fy] of [[-14, 14], [8, 10], [22, 16]]) { const g = .6 + .4 * Math.sin(t * 5 + fx); c.fillStyle = `rgba(255,140,40,${g})`; c.fillRect(fx - 2, fy - 5, 4, 4); wisp(c, fx, fy - 7, 20, .9); } }
  if (id === 'desert') { for (const mx of [-16, 18]) { c.fillStyle = '#efe4cc'; c.fillRect(mx - 2.5, -14, 5, 24); c.strokeRect(mx - 2.5, -14, 5, 24); c.fillStyle = '#e0b84a'; c.beginPath(); c.arc(mx, -15, 4, 0, TAU); c.fill(); c.stroke(); } c.fillStyle = '#e0b84a'; c.beginPath(); c.arc(0, 2, 11, Math.PI, 0); c.fill(); c.stroke(); c.fillStyle = '#f2ead6'; c.fillRect(-11, 2, 22, 8); c.strokeRect(-11, 2, 22, 8); palm(c, 40, 26, 22); }
  if (id === 'snow') { c.fillStyle = '#b8b4aa'; c.fillRect(-6, -10, 12, 16); c.strokeRect(-6, -10, 12, 16); c.fillStyle = '#5e626a'; c.beginPath(); c.moveTo(-7, -10); c.lineTo(0, -46); c.lineTo(7, -10); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fbfcfb'; c.beginPath(); c.moveTo(0, -46); c.lineTo(2, -38); c.lineTo(-2, -38); c.fill(); c.fillStyle = '#f0c040'; c.fillRect(-1.5, -6, 3, 5);
    pine(c, -46, 20, 16, 1); pine(c, 48, 18, 14, 1); }
  /* the realm's dragon, beaten */
  if (st.dragon && !st.unseen) { dragonGlyph(c, 46, -30, 1.4, '#7a2a1a'); c.strokeStyle = '#b8452a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(38, -40); c.lineTo(58, -22); c.moveTo(58, -40); c.lineTo(38, -22); c.stroke(); }
  c.restore(); };
/* a red wax seal with a stamped lantern (locked realms) */
const waxSeal = (c, x, y, r) => { c.save(); c.translate(x, y); const R = rng(7);
  c.fillStyle = 'rgba(60,10,5,.3)'; c.beginPath(); c.ellipse(r * .12, r * .18, r * 1.05, r * .98, 0, 0, TAU); c.fill();
  c.fillStyle = '#a3241a'; c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, k = 1 + (R() - .5) * .16 + (i % 6 === 0 ? .12 : 0); c.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } c.closePath(); c.fill();
  c.strokeStyle = '#5e0f08'; c.lineWidth = r * .07; c.stroke();
  c.strokeStyle = 'rgba(255,190,170,.35)'; c.lineWidth = r * .08; c.beginPath(); c.arc(-r * .1, -r * .1, r * .78, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
  c.strokeStyle = '#6e140c'; c.lineWidth = r * .09; c.beginPath(); c.arc(0, 0, r * .68, 0, TAU); c.stroke();
  /* the stamped lantern */
  c.strokeStyle = '#f0c8b0'; c.fillStyle = 'rgba(240,200,176,.25)'; c.lineWidth = r * .09; c.lineJoin = 'round';
  c.beginPath(); c.arc(0, -r * .38, r * .12, Math.PI, 0); c.stroke();
  c.beginPath(); c.moveTo(-r * .2, -r * .3); c.lineTo(r * .2, -r * .3); c.lineTo(r * .26, r * .28); c.lineTo(-r * .26, r * .28); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-r * .3, r * .36); c.lineTo(r * .3, r * .36); c.stroke(); c.beginPath(); c.moveTo(0, -r * .3); c.lineTo(0, r * .28); c.stroke();
  c.fillStyle = '#f0c8b0'; c.beginPath(); c.ellipse(0, -r * .02, r * .07, r * .11, 0, 0, TAU); c.fill(); c.restore(); };
/* locked and not-yet-visited realms: drawn once into a small canvas and turned to grey pencil (a canvas filter is far
   too slow on phones without a GPU), then reused */
const GREY = new Map();
const city = (c, ci, x, y, size, st, t) => {
  if (!st.locked && !st.unseen) return cityLive(c, ci, x, y, size, st, t);
  const sz = Math.max(24, Math.round(size / 8) * 8), dpr = Math.min(2, devicePixelRatio || 1), key = ci + '|' + (st.locked ? 1 : 0) + (st.unseen ? 1 : 0) + (st.dragon ? 1 : 0) + '|' + sz;
  let im = GREY.get(key);
  if (!im) { im = document.createElement('canvas'); const W = Math.ceil(sz * 1.4 * dpr), H = Math.ceil(sz * 1.4 * dpr); im.width = W; im.height = H; const x2 = im.getContext('2d'); x2.scale(dpr, dpr);
    cityLive(x2, ci, sz * .7, sz * .74, sz, { dragon: st.dragon }, 0);
    const d = x2.getImageData(0, 0, W, H), a = d.data, k = st.locked ? .85 : .4;
    for (let i = 0; i < a.length; i += 4) { const g = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11, r = g * 1.02 + 8, gg = g * .97 + 4, b = g * .86; a[i] = a[i] + (r - a[i]) * k; a[i + 1] = a[i + 1] + (gg - a[i + 1]) * k; a[i + 2] = a[i + 2] + (b - a[i + 2]) * k; if (st.unseen && st.locked) a[i + 3] *= .92; }
    x2.putImageData(d, 0, 0);
    x2.save(); x2.translate(sz * .7, sz * .74); x2.scale(sz / 100, sz / 100);
    if (st.locked) waxSeal(x2, 34, 22, 13);
    if (false) { x2.fillStyle = '#f4e8c8'; x2.strokeStyle = 'rgba(62,42,22,.8)'; x2.lineWidth = 1.2; x2.beginPath(); x2.arc(38, -26, 10, 0, TAU); x2.fill(); x2.stroke(); x2.fillStyle = 'rgba(62,42,22,.9)'; x2.font = 'italic bold 15px Georgia,serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText('?', 38, -25); }
    x2.restore(); if (GREY.size > 60) GREY.clear(); GREY.set(key, im); }
  c.drawImage(im, x - sz * .7, y - sz * .74, sz * 1.4, sz * 1.4); };
/* ---------- a realm as an illustrated town plan (the zoomed realm view) ----------
   Not the tile grid: the town as the kingdom map promises it. A walled town whose wall is a rounded, hand-drawn shape
   (bulging round Castle Hill), with the country (fields, trees, roads) running up to it; a few bold main streets with
   gatehouses where they leave; the blocks between them as hatched building masses cut by winding lanes; an open market
   square; Castle Hill drawn with contour hatching; the river as one watercolour band with banks, ripples and bridges.
   Broadly true to the game's layout (districts, river, wharf, parks and main roads sit where they are), not tile-exact. */
const PT = { GR: 0, ROAD: 1, WALK: 2, WATER: 3, BRIDGE: 4, PARK: 5, BLD: 6, SAND: 7, PLAZA: 8, DOCK: 9, YARD: 10, DIRT: 11 };
const mixHex = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
let HATCH = null;
const hatchPat = c => { if (!HATCH) { HATCH = document.createElement('canvas'); HATCH.width = HATCH.height = 6; const x = HATCH.getContext('2d'); x.strokeStyle = 'rgba(62,42,22,.32)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-1, 7); x.lineTo(7, -1); x.moveTo(-1, 1); x.lineTo(1, -1); x.moveTo(5, 7); x.lineTo(7, 5); x.stroke(); } return c.createPattern(HATCH, 'repeat'); };
const ROOFS = ['#a8503a', '#8a4a32', '#9a6a4a', '#7d6e5c', '#b86a3a', '#6e5a4a'];
const townGeo = M => { if (M._tg) return M._tg;
  const N = Math.round(Math.sqrt(M.t.length)), ts = 40, W = N * ts, t = M.t, C = W / 2, R = rng(N * 7 + (M.D && M.D.seed || 1));
  const zoneOf = (x, y) => Math.min(2, (x / (W / 3)) | 0) + 3 * Math.min(1, (y / (W / 2)) | 0);
  const KR = G.kingsRoad || { a: 20, b: 160 };
  /* landmarks from the game's own map */
  const marks = []; if (M.castle) marks.push({ k: 'castle', x: M.castle.cx, y: M.castle.cy }); if (M.cathedral) marks.push({ k: 'cathedral', x: M.cathedral.cx, y: M.cathedral.cy });
  const centroid = (z, kinds) => { let sx = 0, sy = 0, n = 0; for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (kinds.includes(t[y * N + x]) && zoneOf(x * ts, y * ts) === z) { sx += x; sy += y; n++; } return n ? [(sx / n + .5) * ts, (sy / n + .5) * ts] : null; };
  (M.DZ || []).forEach((d, z) => {
    if (/market|square|bazaar|fair/i.test(d.n)) { const f = (M.deco || []).find(o => o.k === 'fountain' && zoneOf(o.x, o.y) === z); const p = f ? [f.x, f.y] : centroid(z, [PT.PLAZA]) || [((z % 3) + .5) * W / 3, ((z / 3 | 0) + .5) * W / 2]; marks.push({ k: 'market', x: p[0], y: p[1] }); }
    if (/wharf|harbo|dock|quay|port|pier/i.test(d.n)) { const q = (M.docks || []).find(o => zoneOf(o.x, o.y) === z) || (M.docks || [])[0]; if (q) marks.push({ k: 'wharf', x: q.x, y: q.y }); }
    if (d.farm) { const p = centroid(z, [PT.YARD, PT.DIRT]); if (p) marks.push({ k: 'mill', x: p[0], y: p[1] }); } });
  const castle = marks.find(m => m.k === 'castle'), market = marks.find(m => m.k === 'market'), cath = marks.find(m => m.k === 'cathedral');
  /* the wall: a rounded square with a wobble, bulging out round the castle; always outside the King's Road ring */
  const RT = new Float32Array(360), R0 = W * .48;
  for (let i = 0; i < 360; i++) { const a = i / 360 * TAU, ca = Math.cos(a), sa = Math.sin(a); let r = R0 / Math.pow(Math.pow(Math.abs(ca), 4) + Math.pow(Math.abs(sa), 4), .25);
    r += (fbm(ca * 1.6 + 5, sa * 1.6 + 5, 91, 3) - .5) * W * .03;
    if (castle) { const ac = Math.atan2(castle.y - C, castle.x - C), d = Math.abs(((a - ac + Math.PI * 3) % TAU) - Math.PI); r += W * .03 * Math.exp(-d * d * 10); }
    const ringR = ((KR.b - KR.a) / 2 + 2) * ts / Math.max(Math.abs(ca), Math.abs(sa)); r = Math.max(r, ringR); r = Math.min(r, W * .493 / Math.max(Math.abs(ca), Math.abs(sa))); RT[i] = r; }
  const rAt = a => { const f = ((a / TAU) % 1 + 1) % 1 * 360, i = Math.floor(f), u = f - i; return RT[i % 360] * (1 - u) + RT[(i + 1) % 360] * u; };
  const inside = (x, y, m) => hyp(x - C, y - C) < rAt(Math.atan2(y - C, x - C)) - (m || 0);
  const wall = new Path2D(), wallPts = []; for (let i = 0; i <= 360; i += 2) { const a = i / 360 * TAU, r = RT[i % 360]; const p = [C + Math.cos(a) * r, C + Math.sin(a) * r]; wallPts.push(p); i ? wall.lineTo(p[0], p[1]) : wall.moveTo(p[0], p[1]); } wall.closePath();
  /* water: a smoothed field over the tiles (bridges count as water), tapering out at the realm's edge */
  const isW = k => k === PT.WATER || k === PT.BRIDGE, F = new Float32Array((N + 1) * (N + 1));
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) { let s2 = 0, n = 0; for (let dy = -3; dy <= 2; dy++) for (let dx = -3; dx <= 2; dx++) { const tx = Math.max(0, Math.min(N - 1, x + dx)), ty = Math.max(0, Math.min(N - 1, y + dy)); s2 += isW(t[ty * N + tx]) ? 1 : 0; n++; }
    let v = s2 / n; if (v > 0 && v < 1) v += (fbm(x / 8, y / 8, 77, 3) - .5) * .8; const e = Math.min(x, y, N - x, N - y); if (!inside(x * ts, y * ts)) v *= Math.min(1, .35 + e / 8); F[y * (N + 1) + x] = v; }
  const wv = (x, y) => { const i = Math.max(0, Math.min(N, Math.round(x / ts))), j = Math.max(0, Math.min(N, Math.round(y / ts))); return F[j * (N + 1) + i]; };
  const water = new Path2D(), bank = new Path2D();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = [F[y * (N + 1) + x] - .5, F[y * (N + 1) + x + 1] - .5, F[(y + 1) * (N + 1) + x + 1] - .5, F[(y + 1) * (N + 1) + x] - .5], k = (v[0] > 0) | (v[1] > 0) << 1 | (v[2] > 0) << 2 | (v[3] > 0) << 3; if (!k) continue;
    const Cc = [[x * ts, y * ts], [(x + 1) * ts, y * ts], [(x + 1) * ts, (y + 1) * ts], [x * ts, (y + 1) * ts]]; if (k === 15) { water.rect(Cc[0][0] - .5, Cc[0][1] - .5, ts + 1, ts + 1); continue; } const poly = [], pts = [];
    for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if (a > 0) poly.push(Cc[e]); if ((a > 0) !== (b > 0)) { const u = a / (a - b), Q = [Cc[e][0] + (Cc[(e + 1) % 4][0] - Cc[e][0]) * u, Cc[e][1] + (Cc[(e + 1) % 4][1] - Cc[e][1]) * u]; poly.push(Q); pts.push(Q); } }
    water.moveTo(poly[0][0], poly[0][1]); for (let q = 1; q < poly.length; q++) water.lineTo(poly[q][0], poly[q][1]); water.closePath(); for (let q = 0; q + 1 < pts.length; q += 2) { bank.moveTo(pts[q][0], pts[q][1]); bank.lineTo(pts[q + 1][0], pts[q + 1][1]); } }
  const ripples = []; for (let y = 3; y < N; y += 4) for (let x = 3 + (y % 8 ? 2 : 0); x < N; x += 6) if (F[y * (N + 1) + x] > .97 && F[(y - 2) * (N + 1) + x] > .9 && F[(y + 2) * (N + 1) + x] > .9) ripples.push([x * ts + (hash(x, y, 5) - .5) * ts * 2, y * ts]);
  /* main streets: the road lines through the district middles, plus the King's Road ring */
  const lineAt = (vert, want) => { let best = null, bd = 1e9; for (let k = 2; k < N - 2; k++) { let c = 0; for (let j = 0; j < N; j++) { const v = t[vert ? j * N + k : k * N + j]; if (v === PT.ROAD || v === PT.BRIDGE) c++; } if (c / N < .55) continue; if (Math.abs(k - KR.a - 1) < 5 || Math.abs(k - KR.b - 1) < 5) continue; const d = Math.abs(k - want); if (d < bd) { bd = d; best = k; } } return best == null ? want : best + .5; };
  const mains = []; for (const f of [1 / 3, 2 / 3]) mains.push({ v: 1, k: lineAt(1, N * f) * ts }); for (const f of [.27, .73]) mains.push({ v: 0, k: lineAt(0, N * f) * ts });
  const roads = [], gates = [], country = [];
  for (const m of mains) { const P = []; for (let u = 0; u <= W; u += ts * 3) { const w = (fbm(u / (ts * 25), m.k / 900, 33, 2) - .5) * ts * 2.2; P.push(m.v ? [m.k + w, u] : [u, m.k + w]); }
    let i0 = 0, i1 = P.length - 1; while (i0 < i1 && !inside(P[i0][0], P[i0][1])) i0++; while (i1 > i0 && !inside(P[i1][0], P[i1][1])) i1--; roads.push(P.slice(i0, i1 + 1));
    for (const [gi, dir] of [[i0, -1], [i1, 1]]) { const g = P[gi], o = P[Math.max(0, Math.min(P.length - 1, gi + dir))]; if (wv(g[0], g[1]) > .4) continue; gates.push({ x: g[0], y: g[1], a: Math.atan2(o[1] - g[1], o[0] - g[0]) }); country.push(dir < 0 ? P.slice(0, gi + 1) : P.slice(gi)); } }
  const ringA = (KR.a + 1) * ts, ringB = (KR.b + 1) * ts;
  /* cells (4 x 4 tiles): building masses, parks, the market square, Castle Hill */
  const g4 = 4, gs = g4 * ts, CN = Math.ceil(N / g4), cell = new Uint8Array(CN * CN), dz = new Uint8Array(CN * CN);
  for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { let n = 0, wt = 0, pk = 0, rd = 0, dk = 0; for (let y = j * g4; y < Math.min(N, j * g4 + g4); y++) for (let x = i * g4; x < Math.min(N, i * g4 + g4); x++) { const k = t[y * N + x]; n++; if (isW(k)) wt++; if (k === PT.PARK) pk++; if (k === PT.ROAD || k === PT.PLAZA) rd++; if (k === PT.DOCK) dk++; }
    const cx = (i + .5) * gs, cy = (j + .5) * gs, id = j * CN + i; dz[id] = zoneOf(cx, cy);
    if (!inside(cx, cy, gs * .6) || wt / n > .25 || wv(cx, cy) > .35 || dk) continue;
    if (castle && hyp(cx - castle.x, cy - castle.y) < 13 * ts) { cell[id] = 4; continue; }
    if (market && Math.abs(cx - market.x) < 6 * ts && Math.abs(cy - market.y) < 4.5 * ts) { cell[id] = 3; continue; }
    if (cath && hyp(cx - cath.x, cy - cath.y) < 5 * ts) { cell[id] = 5; continue; }
    if (pk / n > .4) { cell[id] = 2; continue; }
    if (hash(i, j, 17) > .015) cell[id] = 1; }
  const J = new Float32Array((CN + 1) * (CN + 1) * 2); for (let y = 0; y <= CN; y++) for (let x = 0; x <= CN; x++) { J[(y * (CN + 1) + x) * 2] = x * gs + (hash(x, y, 3) - .5) * gs * .32; J[(y * (CN + 1) + x) * 2 + 1] = y * gs + (hash(x, y, 4) - .5) * gs * .32; }
  const P = (x, y) => [J[(y * (CN + 1) + x) * 2], J[(y * (CN + 1) + x) * 2 + 1]];
  const quad = (pth, x, y) => { const a = P(x, y), b = P(x + 1, y), d = P(x + 1, y + 1), e = P(x, y + 1); pth.moveTo(a[0], a[1]); pth.lineTo(b[0], b[1]); pth.lineTo(d[0], d[1]); pth.lineTo(e[0], e[1]); pth.closePath(); };
  const edge = (pth, x, y, side) => { const S2 = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]][side], a = P(x + S2[0], y + S2[1]), b = P(x + S2[2], y + S2[3]); pth.moveTo(a[0], a[1]); pth.lineTo(b[0], b[1]); };
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const massBy = [0, 1, 2, 3, 4, 5].map(() => new Path2D()), massAll = new Path2D(), massEdge = new Path2D(), parks = new Path2D(), ridges = [];
  for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) { const id = y * CN + x, k = cell[id];
    if (k === 1) { quad(massBy[dz[id]], x, y); quad(massAll, x, y); for (let d = 0; d < 4; d++) { const nx = x + DIR[d][0], ny = y + DIR[d][1]; if (nx < 0 || ny < 0 || nx >= CN || ny >= CN || cell[ny * CN + nx] !== 1) edge(massEdge, x, y, d); }
      const n2 = 1 + (hash(x, y, 8) * 2 | 0); for (let q = 0; q < n2; q++) { const px0 = (x + .2 + hash(x, y, 20 + q) * .6) * gs, py0 = (y + .2 + hash(x, y, 30 + q) * .6) * gs, h = hash(x, y, 40 + q) < .5; ridges.push([px0, py0, h]); } }
    if (k === 2) quad(parks, x, y); }
  const trees = []; for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) if (cell[y * CN + x] === 2) for (let q = 0; q < 3; q++) trees.push([(x + .2 + hash(x, y, 50 + q) * .6) * gs, (y + .2 + hash(x, y, 60 + q) * .6) * gs, .5 + hash(x, y, 70 + q) * .35]);
  /* winding lanes through the masses (broken up, never a full grid) */
  const lanes = [], step = ts * 2;
  for (const vert of [1, 0]) for (let k = 7; k < N - 4; k += 11 + (hash(k, vert, 81) * 4 | 0)) { if (mains.some(m => m.v === vert && Math.abs(m.k / ts - k) < 4)) continue; let cur = null;
    for (let u = 0, seg = 0; u <= W; u += step) { if ((u / step | 0) % 7 === 0) seg = hash(k, (u / step / 7) | 0, vert + 90); const on = seg > .32; if (!on) { cur = null; continue; } const w = (fbm(u / (ts * 18), k / 7, 55 + vert, 2) - .5) * ts * 2.6, p = vert ? [k * ts + w, u] : [u, k * ts + w]; if (!cur) lanes.push(cur = []); cur.push(p); } }
  /* country round the wall: field strips and copses, fading towards the realm's edge */
  const out = []; for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const cx = (i + .5) * gs, cy = (j + .5) * gs; if (inside(cx, cy, -gs * .9) || wv(cx, cy) > .3) continue; const e = Math.min(cx, cy, W - cx, W - cy) / (gs * 3), h = hash(i, j, 101);
    if (h < .55) out.push(['f', cx + (hash(i, j, 102) - .5) * gs * .5, cy + (hash(i, j, 103) - .5) * gs * .5, gs * (.8 + hash(i, j, 104) * .5), (hash(i, j, 105) - .5) * .9, Math.min(1, e), ['#d6cf8c', '#bcc47e', '#cfba80', '#c8d092'][(h * 7 | 0) % 4]]);
    else if (h < .8) out.push(['t', cx, cy, gs * .3, 0, Math.min(1, e)]); }
    const g0 = { N, ts, W, C, inside, wall, wallPts, water, bank, ripples, roads, gates, country, ringA, ringB, massBy, massAll, massEdge, parks, ridges, trees, lanes, out, marks, castle, market, cath, wv, cell, CN, gs, dz, R: [] };
  g0.roofs = tier => g0.R[tier] || (g0.R[tier] = buildRoofs(g0, tier));
  return (M._tg = g0); };
/* rooftops for every building block, built once per detail tier: 0 = town level (2 x 2 houses a block),
   1 = close up (3 x 3); each house is a small roof with a sunlit side, a shadow side and a ridge */
const RC = ['#b5654a', '#a05a40', '#8f6c54', '#b08458', '#7e6c5e', '#c09468', '#956049', '#8a7f70', '#a86a4c'];
const buildRoofs = (g, tier) => { const chim = new Path2D(), { cell, CN, gs, dz } = g, by = new Map(), out2 = new Path2D(), ridge = new Path2D(), yards = [];
  const LAY5 = [[[0, 0, 1, .48, 1], [0, .52, 1, .48, 1]], [[0, 0, .48, 1, 0], [.52, 0, .48, 1, 0]], [[0, 0, .48, .48, 1], [.52, 0, .48, .48, 0], [0, .52, .48, .48, 0], [.52, .52, .48, .48, 1]], [[0, 0, 1, .3, 1], [0, .35, 1, .3, 1], [0, .7, 1, .3, 1]], [[0, 0, .62, .55, 1], [.66, 0, .34, 1, 0], [0, .6, .62, .4, 1]], [[0, 0, .3, 1, 0], [.35, 0, .3, 1, 0], [.7, 0, .3, 1, 0]]];
  for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const id = j * CN + i; if (cell[id] !== 1) continue; const yard = hash(i, j, 111) < .12, m = gs * (tier ? .07 : .05), bx = i * gs + m, byy = j * gs + m, bs = gs - m * 2;
    let L = LAY5[(hash(i, j, 123) * LAY5.length) | 0]; if (yard) { yards.push([(i + .5) * gs, (j + .5) * gs, gs * .2, hash(i, j, 112) < .45 ? 'well' : 'garden']); L = [[0, 0, 1, .26, 1], [0, .74, 1, .26, 1], [0, .3, .26, .4, 0], [.74, .3, .26, .4, 0]]; }
    L.forEach(([u, v, uw, vh, horiz], k) => { const hx = i * 37 + k, hy = j * 41 + k, gap = gs * (tier ? .035 : .02), x0 = bx + u * bs + gap, y0 = byy + v * bs + gap, w = uw * bs - gap * 2, h = vh * bs - gap * 2; if (w <= 0 || h <= 0) return;
      const jt = Math.min(w, h) * .09, J2 = q2 => [(hash(hx, hy, 130 + q2) - .5) * jt * 2, (hash(hx, hy, 140 + q2) - .5) * jt * 2], A1 = J2(0), B1 = J2(1), C1 = J2(2), D1 = J2(3);
      const a = [x0 + A1[0], y0 + A1[1]], b = [x0 + w + B1[0], y0 + B1[1]], c2 = [x0 + w + C1[0], y0 + h + C1[1]], d = [x0 + D1[0], y0 + h + D1[1]], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const col = RC[(dz[id] * 2 + (hash(hx, hy, 121) * 5 | 0)) % RC.length]; let P2 = by.get(col); if (!P2) by.set(col, P2 = { L: new Path2D(), D: new Path2D() });
      const poly = (pth, pts) => { pth.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) pth.lineTo(q[0], q[1]); pth.closePath(); };
      const inset = Math.min(w, h) * .28;
      if (horiz) { const m1 = mid(a, d), m2 = mid(b, c2); poly(P2.L, [a, b, m2, m1]); poly(P2.D, [m1, m2, c2, d]); ridge.moveTo(m1[0] + inset, m1[1]); ridge.lineTo(m2[0] - inset, m2[1]); }
      else { const m1 = mid(a, b), m2 = mid(d, c2); poly(P2.L, [a, m1, m2, d]); poly(P2.D, [m1, b, c2, m2]); ridge.moveTo(m1[0], m1[1] + inset); ridge.lineTo(m2[0], m2[1] - inset); }
      poly(out2, [a, b, c2, d]); if (tier && hash(hx, hy, 122) < .3) chim.rect((a[0] + c2[0]) / 2 + w * .18, (a[1] + c2[1]) / 2 - h * .15, gs * .05, gs * .05); }); }
  return { by, out: out2, ridge, yards, chim }; };
const planDraw = (c, M, s, ox, oy, cull, seen) => {
  const g = townGeo(M), { W, ts } = g, px = v => v / s, DZ = M.DZ || [];
  c.save(); c.setTransform(s, 0, 0, s, ox, oy); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.rect(0, 0, W, W); c.clip();
  /* the country round the town */
  for (const [k, x, y, w, a, al, col] of g.out) { c.globalAlpha = al; if (k === 'f') { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(62,42,22,.5)'; c.lineWidth = Math.max(px(.8), ts * .06); c.fillRect(-w / 2, -w * .3, w, w * .6); c.strokeRect(-w / 2, -w * .3, w, w * .6); c.strokeStyle = 'rgba(62,42,22,.22)'; c.beginPath(); for (let q = 1; q < 5; q++) { c.moveTo(-w / 2 + q * w / 5, -w * .3); c.lineTo(-w / 2 + q * w / 5, w * .3); } c.stroke(); c.restore(); }
    else { for (let q = 0; q < 3; q++) { const tx = x + (q - 1) * w * .9, ty = y + (q % 2) * w * .5; c.fillStyle = q % 2 ? '#9aae6c' : '#86a060'; c.strokeStyle = INK2; c.lineWidth = Math.max(px(.7), ts * .06); c.beginPath(); c.arc(tx, ty, w * .55, 0, TAU); c.fill(); c.stroke(); } } }
  c.globalAlpha = 1;
  for (const P of g.country) { if (P.length < 2) continue; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const p of P) c.lineTo(p[0], p[1]); c.strokeStyle = 'rgba(62,42,22,.7)'; c.lineWidth = Math.max(ts * 1.6, px(3.5)); c.stroke(); c.strokeStyle = '#ecdcb4'; c.lineWidth = Math.max(ts * 1.6, px(3.5)) - Math.max(px(1.4), ts * .2); c.stroke(); }
  /* inside the wall */
  c.save(); c.clip(g.wall);
  c.fillStyle = '#efe3c2'; c.fillRect(0, 0, W, W);
  for (let z = 0; z < 6; z++) { const col = DZ[z] && DZ[z].col; if (!col) continue; c.globalAlpha = .09; c.fillStyle = col; c.fillRect((z % 3) * W / 3, (z / 3 | 0) * W / 2, W / 3, W / 2); } c.globalAlpha = 1;
  /* parks */
  c.fillStyle = '#c6cf92'; c.fill(g.parks); for (const [x, y, k] of g.trees) { const r = ts * 1.6 * k; c.fillStyle = 'rgba(62,42,22,.16)'; c.beginPath(); c.arc(x + r * .3, y + r * .3, r, 0, TAU); c.fill(); c.fillStyle = k > .7 ? '#86a060' : '#9aae6c'; c.strokeStyle = INK2; c.lineWidth = Math.max(px(.7), ts * .08); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); }
  /* Castle Hill: a green rise with contour lines and hachures */
  if (g.castle) { const { x, y } = g.castle; const gr = c.createRadialGradient(x, y, ts * 3, x, y, ts * 14); gr.addColorStop(0, '#c4cd8cbb'); gr.addColorStop(1, '#c4cd8c00'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, ts * 14, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(62,42,22,.45)'; c.lineWidth = Math.max(px(.8), ts * .1); for (const rr of [12.5, 10]) { c.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, w = 1 + (fbm(Math.cos(a) + rr, Math.sin(a), 12, 2) - .5) * .25; c.lineTo(x + Math.cos(a) * rr * ts * w, y + Math.sin(a) * rr * ts * w * .85); } c.stroke(); }
    c.lineWidth = Math.max(px(.7), ts * .08); c.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; c.moveTo(x + Math.cos(a) * 12.5 * ts, y + Math.sin(a) * 12.5 * ts * .85); c.lineTo(x + Math.cos(a) * 14 * ts, y + Math.sin(a) * 14 * ts * .85); } c.stroke();
    /* the bailey: a walled courtyard with towers, cobbled, round the keep */
    const BP = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU - Math.PI / 2, rr = ts * (7 + hash(i, 3, 61) * 1.2); BP.push([x + Math.cos(a) * rr, y + 1.5 * ts + Math.sin(a) * rr * .8]); }
    c.beginPath(); BP.forEach(([bx, byy], i) => i ? c.lineTo(bx, byy) : c.moveTo(bx, byy)); c.closePath(); c.fillStyle = '#ebe0c2'; c.fill(); if (s * ts >= 2) { c.fillStyle = 'rgba(62,42,22,.22)'; for (let i = 0; i < 70; i++) { const a = hash(i, 1, 62) * TAU, d = Math.sqrt(hash(i, 2, 62)) * ts * 6; c.fillRect(x + Math.cos(a) * d, y + 1.5 * ts + Math.sin(a) * d * .75, ts * .28, ts * .28); } }
    c.strokeStyle = INK; c.lineWidth = Math.max(px(3), ts * .75); c.stroke(); c.strokeStyle = '#d2c3a0'; c.lineWidth = Math.max(px(1.8), ts * .5); c.stroke();
    for (const [bx, byy] of BP) { c.fillStyle = '#d8cab0'; c.strokeStyle = INK; c.lineWidth = Math.max(px(1), ts * .12); c.beginPath(); c.arc(bx, byy, Math.max(px(3.5), ts * .95), 0, TAU); c.fill(); c.stroke(); } }
  /* building masses: roof tone per district, hatching, ink outline, roof ridges; lanes cut through */
  g.massBy.forEach((p2, z) => { c.fillStyle = mixHex(ROOFS[z], '#efe3c2', .78); c.fill(p2); });
  { const pxT = s * ts, RF = g.roofs(pxT >= 5 ? 1 : 0); c.save(); c.translate(ts * .28, ts * .32); c.fillStyle = 'rgba(62,42,22,.28)'; c.fill(RF.out); c.restore();
    for (const [col, P2] of RF.by) { c.fillStyle = mixHex(col, '#f0e2c4', .28); c.fill(P2.L); c.fillStyle = mixHex(col, '#3e2a16', .2); c.fill(P2.D); }
    if (pxT >= 2) { c.strokeStyle = 'rgba(62,42,22,.75)'; c.lineWidth = Math.max(px(.6), ts * .07); c.stroke(RF.out); c.strokeStyle = 'rgba(40,24,10,.55)'; c.lineWidth = Math.max(px(.55), ts * .06); c.stroke(RF.ridge); if (RF.chim) { c.fillStyle = '#6e5a4a'; c.fill(RF.chim); } }
    for (const [x, y, r, k] of RF.yards) { c.fillStyle = k === 'garden' ? '#c3cd8c' : '#efe4c6'; c.strokeStyle = 'rgba(62,42,22,.7)'; c.lineWidth = Math.max(px(.6), ts * .07); c.beginPath(); c.rect(x - r, y - r, r * 2, r * 2); c.fill(); c.stroke();
      if (k === 'well') { c.fillStyle = '#9fc0bb'; c.beginPath(); c.arc(x, y, r * .35, 0, TAU); c.fill(); c.stroke(); } else { c.fillStyle = '#86a060'; c.beginPath(); c.arc(x, y, r * .5, 0, TAU); c.fill(); c.stroke(); } } }
  c.strokeStyle = 'rgba(62,42,22,.6)'; c.lineWidth = Math.max(px(.8), ts * .1); c.stroke(g.massEdge);
  if (false) { c.strokeStyle = 'rgba(62,42,22,.55)'; c.lineWidth = Math.max(px(.8), ts * .1); c.beginPath(); for (const [x, y, h] of g.ridges) { if (h) { c.moveTo(x - ts * 1.1, y); c.lineTo(x + ts * 1.1, y); } else { c.moveTo(x, y - ts * 1.1); c.lineTo(x, y + ts * 1.1); } } c.stroke(); }
  c.save(); c.clip(g.massAll); const lw = Math.max(ts * .9, px(2)); for (const L of g.lanes) { if (L.length < 2) continue; c.beginPath(); c.moveTo(L[0][0], L[0][1]); for (const p of L) c.lineTo(p[0], p[1]); c.strokeStyle = INK; c.lineWidth = lw + Math.max(px(1.6), ts * .24); c.stroke(); c.strokeStyle = '#efe3c2'; c.lineWidth = lw; c.stroke(); } c.restore();
  /* the market square: open, cobbled */
  if (g.market) { const { x, y } = g.market, w = 11 * ts, h = 8 * ts; c.fillStyle = '#f3e9cc'; c.strokeStyle = INK; c.lineWidth = Math.max(px(1.2), ts * .14); c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, ts * 1.5); c.fill(); c.stroke(); if (s * ts >= 3) { c.fillStyle = 'rgba(62,42,22,.25)'; for (let i = 0; i < 40; i++) c.fillRect(x - w / 2 + ts + hash(i, 1, 7) * (w - ts * 2), y - h / 2 + ts + hash(i, 2, 7) * (h - ts * 2), ts * .3, ts * .3); }
    if (s * ts >= 1.6) for (let k = 0; k < 8; k++) { const sx = x - w / 2 + ts * 1.3 + (k % 4) * (w - ts * 2.6) / 3, sy = y + (k < 4 ? -h * .3 : h * .3), sw = ts * 1.8, sh = ts * 1.2; c.fillStyle = '#f4ecd4'; c.fillRect(sx - sw / 2, sy - sh / 2, sw, sh); c.fillStyle = k % 2 ? '#b8452a' : '#2f6a8a'; for (let st = 0; st < 3; st++) c.fillRect(sx - sw / 2 + st * sw / 3, sy - sh / 2, sw / 6, sh); c.strokeStyle = INK; c.lineWidth = Math.max(px(.6), ts * .08); c.strokeRect(sx - sw / 2, sy - sh / 2, sw, sh); } }
  /* main streets, bold; the King's Road ring with its gold centre line */
  const road = (draw, wd) => { c.beginPath(); draw(); c.strokeStyle = INK; c.lineWidth = wd + Math.max(px(2), ts * .3); c.stroke(); c.strokeStyle = '#f7eed6'; c.lineWidth = wd; c.stroke(); };
  const rw = Math.max(ts * 2.2, px(5));
  road(() => c.roundRect(g.ringA, g.ringA, g.ringB - g.ringA, g.ringB - g.ringA, ts * 8), rw * 1.15);
  for (const P of g.roads) road(() => { c.moveTo(P[0][0], P[0][1]); for (const p of P) c.lineTo(p[0], p[1]); }, rw);
  c.strokeStyle = 'rgba(176,120,30,.85)'; c.lineWidth = Math.max(px(1.2), ts * .2); c.setLineDash([Math.max(px(5), ts * 2), Math.max(px(4), ts * 1.6)]); c.beginPath(); c.roundRect(g.ringA, g.ringA, g.ringB - g.ringA, g.ringB - g.ringA, ts * 8); c.stroke(); c.setLineDash([]);
  c.restore();
  /* water, over everything on the ground, then its bridges */
  c.save(); c.fillStyle = '#a2c3be'; c.fill(g.water); c.clip(g.water); c.strokeStyle = 'rgba(222,238,232,.75)'; c.lineWidth = ts * 2.4; c.stroke(g.bank); c.strokeStyle = 'rgba(70,110,112,.3)'; c.lineWidth = ts * .9; c.stroke(g.bank); c.restore();
  c.strokeStyle = 'rgba(60,96,100,.5)'; c.lineWidth = Math.max(px(.9), ts * .12); c.beginPath(); for (const [x, y] of g.ripples) { c.moveTo(x - ts * 1.4, y); c.quadraticCurveTo(x, y - ts * .7, x + ts * 1.4, y); } c.stroke();
  c.strokeStyle = INK; c.lineWidth = Math.max(px(1.3), ts * .16); c.stroke(g.bank);
  /* docks on the water */
  const N = g.N, t = M.t; c.fillStyle = '#b08a5c'; c.strokeStyle = 'rgba(62,42,22,.85)'; c.lineWidth = Math.max(px(.8), ts * .06); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (t[y * N + x] === PT.DOCK) { c.fillRect(x * ts, y * ts, ts, ts); c.strokeRect(x * ts, y * ts, ts, ts); }
  /* stone bridges where the main streets cross water */
  const bridge = P => { let run = null; const flush = () => { if (!run || run.length < 2) { run = null; return; } const a = run[0], b = run[run.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = hyp(b[0] - a[0], b[1] - a[1]) + ts * 3, w = rw * .62 + ts * .5;
      c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(ang); c.fillStyle = '#ece2c8'; c.strokeStyle = INK; c.lineWidth = Math.max(px(1.3), ts * .16); c.fillRect(-L / 2, -w, L, w * 2); c.beginPath(); c.moveTo(-L / 2, -w); c.lineTo(L / 2, -w); c.moveTo(-L / 2, w); c.lineTo(L / 2, w); c.stroke();
      c.lineWidth = Math.max(px(.9), ts * .1); for (const sy of [-1, 1]) { c.beginPath(); for (let k = -L / 2 + ts; k < L / 2 - ts * .5; k += ts * 2.4) { c.moveTo(k, sy * w); c.quadraticCurveTo(k + ts * 1.2, sy * (w + ts * 1.1), k + ts * 2.4, sy * w); } c.stroke(); } c.restore(); run = null; };
    for (const p of P) { if (g.wv(p[0], p[1]) > .5) (run = run || []).push(p); else flush(); } flush(); };
  for (const P of g.roads) bridge(P);
  for (const sd of [[[g.ringA, g.ringA], [g.ringB, g.ringA]], [[g.ringA, g.ringB], [g.ringB, g.ringB]], [[g.ringA, g.ringA], [g.ringA, g.ringB]], [[g.ringB, g.ringA], [g.ringB, g.ringB]]]) { const P = []; for (let u = 0; u <= 1; u += .01) P.push([sd[0][0] + (sd[1][0] - sd[0][0]) * u, sd[0][1] + (sd[1][1] - sd[0][1]) * u]); bridge(P); }
  /* districts not visited yet: paler, like pencil */
  c.save(); c.clip(g.wall); for (let z = 0; z < 6; z++) if (!seen(z)) { c.fillStyle = 'rgba(244,236,212,.5)'; c.fillRect((z % 3) * W / 3, (z / 3 | 0) * W / 2, W / 3, W / 2); } c.restore();
  /* the town wall: stone walk, crenels, round towers, gatehouses */
  const ww = Math.max(px(4.5), ts * 1.1); c.strokeStyle = INK; c.lineWidth = ww + Math.max(px(2.2), ts * .3); c.stroke(g.wall); c.strokeStyle = '#d2c3a0'; c.lineWidth = ww; c.stroke(g.wall);
  c.strokeStyle = INK; c.lineWidth = Math.max(px(1), ts * .14); c.setLineDash([Math.max(px(2), ts * .6), Math.max(px(2), ts * .6)]); c.stroke(g.wall); c.setLineDash([]);
  const tower = (x, y, r) => { c.fillStyle = 'rgba(62,42,22,.25)'; c.beginPath(); c.arc(x + r * .25, y + r * .3, r, 0, TAU); c.fill(); c.fillStyle = '#d8cab0'; c.strokeStyle = INK; c.lineWidth = Math.max(px(1.2), r * .14); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#a8503a'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.lineTo(x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62); } c.closePath(); c.fill(); c.stroke(); };
  const tr = Math.max(px(5.5), ts * 1.7), WP = g.wallPts;
  for (let i = 0; i < WP.length - 1; i += 9) { const [x, y] = WP[i]; if (g.gates.some(q => hyp(q.x - x, q.y - y) < tr * 4)) continue; tower(x, y, tr); }
  for (const q of g.gates) { const nx = -Math.sin(q.a), ny = Math.cos(q.a), d = rw * .5 + tr * .9; c.fillStyle = '#f7eed6'; c.beginPath(); c.arc(q.x, q.y, ww * .9, 0, TAU); c.fill(); for (const sd of [-1, 1]) tower(q.x + nx * d * sd, q.y + ny * d * sd, tr * 1.15); }
  c.restore(); };
const planCanvas = (M, size, seen) => { const cv = document.createElement('canvas'), W = townGeo(M).W; cv.width = cv.height = size; const s = size / W; planDraw(cv.getContext('2d'), M, s, 0, 0, [0, 0, W, W], seen); return cv; };
const warmPlan = M => { townGeo(M); return true; };
const townMarks = M => townGeo(M).marks;
/* a realm that isn't open yet, zoomed in: an unexplored parchment patch with faint pencil outlines and the seal */
const cloud = (c, x, y, w) => { const n = 4, bw = w / n; c.beginPath(); c.moveTo(x - w / 2, y); for (let i = 0; i < n; i++) { const cx = x - w / 2 + bw * (i + .5), rr = bw * (.5 + (i % 2) * .08); c.arc(cx, y - rr * (.1 + (i % 2) * .35), rr, Math.PI, 0, false); } c.lineTo(x + w / 2, y); c.quadraticCurveTo(x, y + bw * .55, x - w / 2, y); c.closePath(); c.fillStyle = 'rgba(244,236,214,.96)'; c.fill(); c.strokeStyle = 'rgba(62,42,22,.7)'; c.lineWidth = 1.4; c.stroke();
  c.strokeStyle = 'rgba(62,42,22,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - w * .3, y - bw * .1); c.quadraticCurveTo(x, y - bw * .35, x + w * .25, y - bw * .1); c.stroke(); };
const unexplored = (c, x, y, size, a, ci) => { c.save(); c.globalAlpha = a; const r = size * .5;
  const gr = c.createRadialGradient(x, y, r * .3, x, y, r * 1.05); gr.addColorStop(0, 'rgba(240,228,198,.95)'); gr.addColorStop(.8, 'rgba(240,228,198,.8)'); gr.addColorStop(1, 'rgba(240,228,198,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r * 1.05, 0, TAU); c.fill();
  /* a faint pencil sketch of the town */
  c.globalAlpha = a * .3; cityLive(c, ci == null ? 0 : ci, x, y + r * .05, r * 1.05, {}, 0); c.globalAlpha = a;
  /* inked fog drifting over it */
  for (const [dx, dy, w] of [[-.55, -.42, .5], [.5, -.5, .44], [-.72, .1, .42], [.7, .05, .46], [-.4, .5, .5], [.42, .52, .46], [.05, -.72, .38], [0, .74, .4]]) cloud(c, x + dx * r, y + dy * r, w * r);
  c.strokeStyle = 'rgba(62,42,22,.35)'; c.lineWidth = 1; for (const [dx, dy] of [[-.2, -.2], [.25, .25], [-.3, .3]]) { c.beginPath(); c.moveTo(x + dx * r - r * .2, y + dy * r); c.bezierCurveTo(x + dx * r - r * .05, y + dy * r - r * .06, x + dx * r + r * .05, y + dy * r + r * .06, x + dx * r + r * .2, y + dy * r); c.stroke(); }
  waxSeal(c, x, y - r * .05, Math.max(18, r * .16));
  c.font = `italic bold ${Math.max(15, Math.min(22, r * .1))}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(244,236,214,.95)'; c.lineWidth = 4; c.strokeText('Unexplored', x, y + r * .24); c.fillStyle = 'rgba(70,52,34,.9)'; c.fillText('Unexplored', x, y + r * .24); c.restore(); };
/* landmarks, drawn live at a size in screen px, in the kingdom map's ink style */
const landmark = (c, kind, x, y, sz) => { const k = sz / 40; c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 1.6 / Math.max(1, k * .8);
  c.fillStyle = 'rgba(62,42,22,.22)'; c.beginPath(); c.ellipse(3, 2, 20, 6, 0, 0, TAU); c.fill();
  const box = (x0, y0, w, h, f) => { c.fillStyle = f; c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h); };
  const roof = (x0, y0, w, h, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x0 - 1, y0); c.lineTo(x0 + w / 2, y0 - h); c.lineTo(x0 + w + 1, y0); c.closePath(); c.fill(); c.stroke(); };
  const flag = (fx, fy, col) => { c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 9); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(fx, fy - 9); c.lineTo(fx + 7, fy - 7); c.lineTo(fx, fy - 5); c.fill(); };
  if (kind === 'castle') { box(-14, -16, 28, 16, '#ddd0b0'); for (const tx of [-17, 11]) { box(tx, -26, 7, 26, '#d2c4a2'); roof(tx, -26, 7, 8, '#2f5a8a'); } box(-5, -30, 10, 14, '#d2c4a2'); roof(-5, -30, 10, 10, '#2f5a8a'); flag(0, -40, '#b8452a'); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, 4, Math.PI, 0); c.fill(); for (let i = -12; i < 12; i += 4) c.fillRect(i, -19, 2, 3); }
  else if (kind === 'cathedral') { box(-15, -14, 22, 14, '#e2d6ba'); roof(-15, -14, 22, 8, '#7d6e5c'); box(7, -22, 9, 22, '#e2d6ba'); c.fillStyle = '#5e626a'; c.beginPath(); c.moveTo(6, -22); c.lineTo(11.5, -44); c.lineTo(17, -22); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(11.5, -44); c.lineTo(11.5, -50); c.moveTo(9, -47.5); c.lineTo(14, -47.5); c.stroke(); c.fillStyle = '#c9a24a'; c.beginPath(); c.arc(-4, -8, 3, 0, TAU); c.fill(); c.stroke(); }
  else if (kind === 'market') { c.fillStyle = '#efe4c4'; c.beginPath(); c.ellipse(0, -2, 20, 9, 0, 0, TAU); c.fill(); c.stroke(); for (const [sx, col] of [[-14, '#b8452a'], [10, '#2f6a8a']]) { box(sx - 4, -12, 9, 7, '#e8dcc0'); c.fillStyle = col; c.beginPath(); c.moveTo(sx - 6, -12); c.lineTo(sx + .5, -18); c.lineTo(sx + 7, -12); c.closePath(); c.fill(); c.stroke(); } c.fillStyle = '#b4cfd0'; c.beginPath(); c.ellipse(-1, -3, 6, 3, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-1, -3); c.lineTo(-1, -10); c.stroke(); c.strokeStyle = '#5d8ea0'; c.beginPath(); c.moveTo(-1, -10); c.quadraticCurveTo(-5, -11, -5, -6); c.moveTo(-1, -10); c.quadraticCurveTo(3, -11, 3, -6); c.stroke(); }
  else if (kind === 'wharf') { c.fillStyle = '#b08a5c'; c.fillRect(-4, -18, 8, 22); c.strokeRect(-4, -18, 8, 22); for (let i = -16; i < 4; i += 4) { c.beginPath(); c.moveTo(-4, i); c.lineTo(4, i); c.stroke(); } for (const [bx, by, d] of [[-13, -6, 1], [13, -11, -1]]) { c.save(); c.translate(bx, by); c.scale(d, 1); c.fillStyle = '#8a5d34'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(4, 3); c.lineTo(-4, 3); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -11); c.stroke(); c.fillStyle = '#f3ead2'; c.beginPath(); c.moveTo(1, -10); c.quadraticCurveTo(7, -5, 1, -1); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
  else if (kind === 'mill') { box(-6, -20, 12, 20, '#e2d6ba'); roof(-6, -20, 12, 7, '#a8503a'); c.save(); c.translate(0, -18); c.rotate(.35); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = '#f3ead2'; c.fillRect(1, -2, 16, 4); c.strokeRect(1, -2, 16, 4); } c.restore(); c.fillStyle = INK; c.beginPath(); c.arc(0, -18, 1.6, 0, TAU); c.fill(); }
  else if (kind === 'watch') { box(-13, -14, 26, 14, '#cfc6b4'); roof(-13, -14, 26, 9, '#4b4f55'); c.fillStyle = '#2f4a7a'; c.beginPath(); c.moveTo(-4, -10); c.lineTo(4, -10); c.lineTo(4, -5); c.quadraticCurveTo(0, -1, -4, -5); c.closePath(); c.fill(); c.stroke(); flag(10, -18, '#2f4a7a'); }
  else if (kind === 'tavern') { box(-13, -13, 22, 13, '#e6d6b2'); roof(-13, -13, 22, 9, '#8a4a32'); c.beginPath(); c.moveTo(9, -10); c.lineTo(16, -10); c.moveTo(14, -10); c.lineTo(14, -6); c.stroke(); c.fillStyle = '#c9a24a'; c.fillRect(11, -6, 6, 5); c.strokeRect(11, -6, 6, 5); c.fillStyle = '#8a5d34'; c.beginPath(); c.ellipse(-16, -3, 3, 4, 0, 0, TAU); c.fill(); c.stroke(); }
  c.restore(); };
/* ---------- ink glyphs for map tokens (drawn in a circle of radius r, ink on parchment) ---------- */
const GL_OF = { '🔔': 'bell', '★': 'star', '⭐': 'star', '👑': 'crown', '💀': 'skull', '⚒️': 'anvil', '⚒': 'anvil', '🐴': 'horse', '🐎': 'horse', '🏇': 'horse', '📜': 'scroll', '🪙': 'coin', '🏠': 'house', '⛵': 'ship', '⛴️': 'ship', '⛴': 'ship', '⚓': 'anchor', '🛡️': 'shield', '🛡': 'shield', '🍲': 'pot', '🧪': 'flask', '🌿': 'leaf', '🗝️': 'key', '🗝': 'key', '🔑': 'key', '⚔️': 'swords', '⚔': 'swords', '🎯': 'target', '🍀': 'shoe', '👺': 'mask', '🪓': 'axe', '🪨': 'rock', '🐺': 'paw', '🦇': 'bat', '🧺': 'basket', '🎨': 'brush', '🪣': 'bucket', '🥖': 'bread', '🕯️': 'candle', '🕯': 'candle', '⚖️': 'scales', '⚖': 'scales', '🧥': 'cloak', '🏝': 'palm', '🪵': 'log', '💥': 'burst', '🛤': 'gate', '🛤️': 'gate', '🦎': 'lizard', '🐂': 'horse' };
const GL_NAMES = new Set(['sack', 'gem', 'ramp', 'flag'].concat(Object.values(GL_OF)));
const inkGlyph = (c, ic, r) => { const g = GL_OF[ic] || (GL_NAMES.has(ic) ? ic : null); if (!g) return false; c.save(); c.scale(r, r); c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = .13; c.lineCap = 'round'; c.lineJoin = 'round';
  const L = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  switch (g) {
    case 'bell': c.beginPath(); c.moveTo(-.62, .45); c.quadraticCurveTo(-.5, .3, -.48, -.1); c.quadraticCurveTo(-.45, -.62, 0, -.64); c.quadraticCurveTo(.45, -.62, .48, -.1); c.quadraticCurveTo(.5, .3, .62, .45); c.closePath(); c.fill(); c.beginPath(); c.arc(0, .58, .14, 0, TAU); c.fill(); L(0, -.64, 0, -.8); c.stroke(); break;
    case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .36 : .82; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); break;
    case 'crown': L(-.7, .45, -.7, -.35, -.35, .05, 0, -.55, .35, .05, .7, -.35, .7, .45); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; for (const x of [-.35, 0, .35]) { c.beginPath(); c.arc(x, .22, .08, 0, TAU); c.fill(); } break;
    case 'skull': c.beginPath(); c.arc(0, -.12, .6, Math.PI * .85, Math.PI * .15); c.lineTo(.32, .6); c.lineTo(-.32, .6); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; for (const x of [-.24, .24]) { c.beginPath(); c.arc(x, -.08, .15, 0, TAU); c.fill(); } c.beginPath(); c.moveTo(0, .12); c.lineTo(-.08, .28); c.lineTo(.08, .28); c.fill(); break;
    case 'anvil': L(-.75, -.32, .55, -.32, .75, -.18, .3, -.05, .22, .25, .5, .5, -.5, .5, -.22, .25, -.3, -.05, -.6, -.12); c.closePath(); c.fill(); break;
    case 'horse': c.beginPath(); c.moveTo(-.25, .7); c.lineTo(-.2, .15); c.quadraticCurveTo(-.35, -.25, -.05, -.55); c.lineTo(.05, -.75); c.lineTo(.15, -.55); c.quadraticCurveTo(.5, -.4, .65, -.05); c.lineTo(.5, .08); c.quadraticCurveTo(.25, -.05, .2, .1); c.lineTo(.35, .7); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; c.beginPath(); c.arc(.18, -.32, .07, 0, TAU); c.fill(); break;
    case 'scroll': c.fillStyle = '#f3e6c6'; c.beginPath(); c.rect(-.5, -.55, .9, 1.1); c.fill(); c.stroke(); c.beginPath(); c.arc(-.5, -.45, .14, 0, TAU); c.stroke(); c.beginPath(); c.arc(.4, .45, .14, 0, TAU); c.stroke(); for (const y of [-.25, 0, .25]) { L(-.3, y, .25, y); c.stroke(); } break;
    case 'coin': c.beginPath(); c.arc(0, 0, .62, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, .42, 0, TAU); c.stroke(); L(0, -.26, 0, .26); c.stroke(); break;
    case 'house': L(-.6, -.05, 0, -.65, .6, -.05); c.stroke(); c.beginPath(); c.rect(-.45, -.05, .9, .65); c.stroke(); c.fillRect(-.12, .2, .24, .4); break;
    case 'ship': L(-.7, .2, .7, .2, .45, .55, -.45, .55); c.closePath(); c.fill(); L(0, .2, 0, -.7); c.stroke(); c.beginPath(); c.moveTo(.05, -.65); c.quadraticCurveTo(.6, -.25, .05, .1); c.closePath(); c.stroke(); break;
    case 'anchor': c.beginPath(); c.arc(0, -.55, .15, 0, TAU); c.stroke(); L(0, -.4, 0, .6); c.stroke(); L(-.35, -.2, .35, -.2); c.stroke(); c.beginPath(); c.arc(0, .15, .5, .3, Math.PI - .3); c.stroke(); break;
    case 'shield': c.beginPath(); c.moveTo(-.55, -.6); c.lineTo(.55, -.6); c.lineTo(.55, 0); c.quadraticCurveTo(.5, .5, 0, .72); c.quadraticCurveTo(-.5, .5, -.55, 0); c.closePath(); c.fill(); c.strokeStyle = '#f3e6c6'; L(0, -.45, 0, .5); c.stroke(); L(-.4, -.1, .4, -.1); c.stroke(); break;
    case 'pot': c.beginPath(); c.moveTo(-.6, -.15); c.lineTo(.6, -.15); c.quadraticCurveTo(.6, .6, 0, .6); c.quadraticCurveTo(-.6, .6, -.6, -.15); c.fill(); L(-.75, -.15, .75, -.15); c.stroke(); for (const x of [-.25, .1]) { c.beginPath(); c.moveTo(x, -.35); c.quadraticCurveTo(x + .15, -.5, x, -.7); c.stroke(); } break;
    case 'flask': c.beginPath(); c.moveTo(-.14, -.7); c.lineTo(.14, -.7); c.lineTo(.14, -.25); c.lineTo(.55, .5); c.lineTo(-.55, .5); c.lineTo(-.14, -.25); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-.38, .2); c.lineTo(.38, .2); c.lineTo(.55, .5); c.lineTo(-.55, .5); c.closePath(); c.fill(); break;
    case 'leaf': c.beginPath(); c.moveTo(-.55, .55); c.quadraticCurveTo(-.6, -.5, .6, -.6); c.quadraticCurveTo(.55, .45, -.55, .55); c.fill(); c.strokeStyle = '#f3e6c6'; L(-.45, .45, .35, -.35); c.stroke(); break;
    case 'key': c.beginPath(); c.arc(-.35, 0, .25, 0, TAU); c.stroke(); L(-.1, 0, .7, 0); c.stroke(); L(.45, 0, .45, .25); c.stroke(); L(.62, 0, .62, .2); c.stroke(); break;
    case 'swords': for (const d of [-1, 1]) { L(-.55 * d, -.6, .45 * d, .45); c.stroke(); L(.25 * d, .55, .6 * d, .2); c.stroke(); } break;
    case 'target': for (const q of [.62, .38]) { c.beginPath(); c.arc(0, 0, q, 0, TAU); c.stroke(); } c.beginPath(); c.arc(0, 0, .14, 0, TAU); c.fill(); break;
    case 'shoe': c.lineWidth = .2; c.beginPath(); c.arc(0, -.05, .48, Math.PI * .8, Math.PI * .2, false); c.stroke(); c.fillStyle = '#f3e6c6'; for (const a of [-2.6, -2, -1.15, -.55]) { c.beginPath(); c.arc(Math.cos(a) * .48, -.05 + Math.sin(a) * .48, .05, 0, TAU); c.fill(); } break;
    case 'mask': c.beginPath(); c.moveTo(-.65, -.45); c.lineTo(-.3, -.25); c.lineTo(.3, -.25); c.lineTo(.65, -.45); c.lineTo(.5, .3); c.quadraticCurveTo(0, .75, -.5, .3); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; for (const x of [-.25, .25]) { c.beginPath(); c.ellipse(x, 0, .12, .07, x > 0 ? -.4 : .4, 0, TAU); c.fill(); } break;
    case 'axe': L(-.5, .65, .35, -.45); c.stroke(); c.beginPath(); c.moveTo(.15, -.6); c.quadraticCurveTo(.75, -.55, .7, .05); c.lineTo(.3, -.25); c.closePath(); c.fill(); break;
    case 'rock': c.beginPath(); c.moveTo(-.65, .45); c.lineTo(-.45, -.15); c.lineTo(-.1, -.5); c.lineTo(.35, -.35); c.lineTo(.65, .1); c.lineTo(.55, .45); c.closePath(); c.fill(); c.strokeStyle = '#f3e6c6'; L(-.1, -.3, .05, .15, .3, .25); c.stroke(); break;
    case 'paw': c.beginPath(); c.ellipse(0, .25, .32, .26, 0, 0, TAU); c.fill(); for (const [x, y] of [[-.45, -.15], [-.17, -.45], [.17, -.45], [.45, -.15]]) { c.beginPath(); c.ellipse(x, y, .12, .16, 0, 0, TAU); c.fill(); } break;
    case 'bat': c.beginPath(); c.moveTo(0, -.15); c.quadraticCurveTo(-.35, -.55, -.75, -.2); c.quadraticCurveTo(-.55, 0, -.6, .2); c.quadraticCurveTo(-.35, .05, -.2, .25); c.lineTo(0, .1); c.lineTo(.2, .25); c.quadraticCurveTo(.35, .05, .6, .2); c.quadraticCurveTo(.55, 0, .75, -.2); c.quadraticCurveTo(.35, -.55, 0, -.15); c.fill(); break;
    case 'basket': c.beginPath(); c.moveTo(-.6, -.05); c.lineTo(.6, -.05); c.lineTo(.45, .55); c.lineTo(-.45, .55); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -.05, .42, Math.PI, 0); c.stroke(); c.strokeStyle = '#f3e6c6'; c.lineWidth = .07; for (const x of [-.25, 0, .25]) { L(x, .05, x * .85, .48); c.stroke(); } break;
    case 'brush': L(.55, -.6, -.15, .1); c.stroke(); c.beginPath(); c.moveTo(-.1, .05); c.quadraticCurveTo(-.55, .1, -.6, .6); c.quadraticCurveTo(-.15, .55, -.05, .2); c.closePath(); c.fill(); break;
    case 'bucket': c.beginPath(); c.moveTo(-.5, -.25); c.lineTo(.5, -.25); c.lineTo(.38, .55); c.lineTo(-.38, .55); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -.25, .45, Math.PI, 0); c.stroke(); break;
    case 'bread': c.beginPath(); c.ellipse(0, .05, .72, .35, -.3, 0, TAU); c.fill(); c.strokeStyle = '#f3e6c6'; for (const x of [-.3, 0, .3]) { L(x - .08, -.08 + x * .3, x + .12, .12 + x * .3); c.stroke(); } break;
    case 'candle': c.fillRect(-.18, -.2, .36, .8); c.beginPath(); c.moveTo(0, -.7); c.quadraticCurveTo(.2, -.4, 0, -.3); c.quadraticCurveTo(-.2, -.4, 0, -.7); c.fill(); break;
    case 'scales': L(0, -.65, 0, .55); c.stroke(); L(-.35, .55, .35, .55); c.stroke(); L(-.6, -.4, .6, -.4); c.stroke(); for (const x of [-.55, .55]) { c.beginPath(); c.arc(x, .05, .22, 0, Math.PI); c.fill(); L(x, -.4, x - .2, .05); c.stroke(); L(x, -.4, x + .2, .05); c.stroke(); } break;
    case 'cloak': c.beginPath(); c.moveTo(0, -.7); c.quadraticCurveTo(-.3, -.6, -.3, -.3); c.lineTo(-.6, .65); c.lineTo(.6, .65); c.lineTo(.3, -.3); c.quadraticCurveTo(.3, -.6, 0, -.7); c.fill(); break;
    case 'palm': L(0, .65, .08, -.35); c.stroke(); for (const a of [-2.6, -2, -1.2, -.6]) { c.beginPath(); c.moveTo(.08, -.35); c.quadraticCurveTo(.08 + Math.cos(a) * .4, -.35 + Math.sin(a) * .45, .08 + Math.cos(a) * .62, -.35 + Math.sin(a) * .2 + .2); c.stroke(); } L(-.6, .65, .6, .65); c.stroke(); break;
    case 'log': c.beginPath(); c.moveTo(-.65, -.2); c.lineTo(.5, -.2); c.lineTo(.5, .3); c.lineTo(-.65, .3); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; c.beginPath(); c.ellipse(.5, .05, .12, .25, 0, 0, TAU); c.fill(); c.stroke(); break;
    case 'burst': c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = i % 2 ? .3 : .72; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); break;
    case 'gate': c.beginPath(); c.moveTo(-.6, .6); c.lineTo(-.6, -.3); c.lineTo(-.3, -.3); c.lineTo(-.3, -.6); c.lineTo(.3, -.6); c.lineTo(.3, -.3); c.lineTo(.6, -.3); c.lineTo(.6, .6); c.closePath(); c.fill(); c.fillStyle = '#f3e6c6'; c.beginPath(); c.moveTo(-.22, .6); c.lineTo(-.22, .1); c.arc(0, .1, .22, Math.PI, 0); c.lineTo(.22, .6); c.fill(); break;
    case 'sack': c.beginPath(); c.moveTo(-.2, -.45); c.quadraticCurveTo(-.65, -.1, -.6, .3); c.quadraticCurveTo(-.55, .65, 0, .65); c.quadraticCurveTo(.55, .65, .6, .3); c.quadraticCurveTo(.65, -.1, .2, -.45); c.closePath(); c.fill(); L(-.28, -.55, .28, -.55); c.stroke(); c.beginPath(); c.moveTo(-.15, -.62); c.lineTo(-.3, -.8); c.moveTo(.15, -.62); c.lineTo(.3, -.8); c.stroke(); c.strokeStyle = '#f3e6c6'; c.lineWidth = .1; L(0, -.05, 0, .4); c.stroke(); L(-.14, .02, .14, .02); c.stroke(); break;
    case 'gem': c.beginPath(); c.moveTo(-.55, -.2); c.lineTo(-.3, -.55); c.lineTo(.3, -.55); c.lineTo(.55, -.2); c.lineTo(0, .65); c.closePath(); c.fill(); c.strokeStyle = '#f3e6c6'; c.lineWidth = .08; L(-.55, -.2, .55, -.2); c.stroke(); L(-.15, -.55, -.2, -.2, 0, .6); c.stroke(); break;
    case 'ramp': c.beginPath(); c.moveTo(-.75, .6); c.lineTo(.15, .6); c.lineTo(.15, .05); c.closePath(); c.fill(); c.lineWidth = .14; c.beginPath(); c.moveTo(.05, -.05); c.quadraticCurveTo(.35, -.85, .72, -.05); c.stroke(); c.beginPath(); c.moveTo(.72, -.05); c.lineTo(.5, -.12); c.moveTo(.72, -.05); c.lineTo(.74, -.28); c.stroke(); break;
    case 'flag': L(-.45, .7, -.45, -.7); c.stroke(); c.beginPath(); c.moveTo(-.45, -.65); c.quadraticCurveTo(0, -.8, .6, -.55); c.lineTo(.4, -.25); c.lineTo(.6, 0); c.quadraticCurveTo(0, -.2, -.45, -.05); c.closePath(); c.fill(); break;
    case 'lizard': c.beginPath(); c.ellipse(0, 0, .18, .45, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -.5, .15, 0, TAU); c.fill(); L(0, .4, .2, .7); c.stroke(); for (const [x, y] of [[-.4, -.25], [.4, -.25], [-.4, .25], [.4, .25]]) { L(0, y * .8, x, y); c.stroke(); } break;
  }
  c.restore(); return true; };
/* the Lantern-Eater over Frosthollow until it is beaten */
const nightglass = (c, x, y, s, t) => { const a = t * .5; c.save(); c.translate(x + Math.cos(a) * s * .55, y - s * .55 + Math.sin(a) * s * .12); c.globalAlpha = .75; dragonGlyph(c, 0, 0, (s / 60) * (-Math.sin(a) > 0 ? 1 : -1), '#3a2f5a'); c.restore(); };
/* ferry routes follow the drawn coast: points that fall on land (the coast is noisy) are pushed out to sea, once per layout */
const SEAP = {};
const seaPath = (name, pos, W0) => { const key = name + JSON.stringify(W0[0]) + W0.length; if (SEAP[key]) return SEAP[key]; const S = SPEC[name], A = W0[0], Z = W0[W0.length - 1], P = [];
  for (let i = 0; i < W0.length - 1; i++) { const [x0, y0] = W0[i], [x1, y1] = W0[i + 1], n = Math.max(1, Math.ceil(hyp(x1 - x0, y1 - y0) / 250)); for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]); }
  P.push(Z.slice()); const f = (x, y) => field(S, pos, x, y), far = p => hyp(p[0] - A[0], p[1] - A[1]) > 1300 && hyp(p[0] - Z[0], p[1] - Z[1]) > 1300;
  for (const p of P) { if (!far(p)) continue; for (let k = 0; k < 80 && f(p[0], p[1]) > -.25; k++) { const gx = f(p[0] + 60, p[1]) - f(p[0] - 60, p[1]), gy = f(p[0], p[1] + 60) - f(p[0], p[1] - 60), g = hyp(gx, gy) || 1; p[0] -= gx / g * 70; p[1] -= gy / g * 70; } }
  for (let r = 0; r < 3; r++) for (let i = 1; i < P.length - 1; i++) { if (!far(P[i])) continue; const q = [(P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4]; if (f(q[0], q[1]) < -.1) P[i] = q; }
  let i = 0, j = P.length - 1; while (i < j && f(P[i][0], P[i][1]) > -.05) i++; while (j > i && f(P[j][0], P[j][1]) > -.05) j--; /* start and end at the harbour, on the water */
  return (SEAP[key] = j - i > 2 ? P.slice(i, j + 1) : P); };
G.kmArt = { waxSeal, wisp, paint, paintPart, names, keyBox, city, nightglass, roadPaths, seaPath, SPEC, planDraw, planCanvas, warmPlan, townMarks, unexplored, landmark, inkGlyph };
})();
