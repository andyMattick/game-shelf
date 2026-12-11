/* Lanternmoor Stage 2 (Dec 11, 2026): the kingdom map. Andy: "Can we also get an expandable map of the whole kingdom?"
   🗺 opens a full-screen map of all five realms: Thornwick on the river by the western sea, Saltmere on the southern
   coast, Emberforge in the forge mountains, Sandreach in the eastern desert and Frosthollow in the northern snow, with
   the King's Road, the rivers and the sea between them. Each realm shows its walls and districts, whether it is freed
   (✓) or locked (🔒, with the gold to go), its main quest chapter and whether its dragon is beaten.
   - pinch / drag (touch), wheel / drag (mouse), big + − Fit and Kingdom buttons; zooming is smooth
   - tap a realm to zoom into its full map: the realm map with its markers, your quest line and you
   - tap a marker for a small card with Show me (sets the arrow); tap empty ground in your realm for a waypoint
   - fog: realms you haven't reached are faint, and districts you haven't been to show "?". Hideouts appear once found
   - Filters (which markers) and a Legend are drawers, so on a phone the map has the whole screen
   For Stage 3: G.KINGDOM holds the layout and the routes (roads now; ferries and griffin flights can be added), and
   G.kingdomLayers draws extra layers; G.onKingdomPlace(ci) is called when a realm is tapped (fast travel later). */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS, W } = TC, hyp = Math.hypot, ui = G.ui;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
/* ---------- the kingdom: realm squares in kingdom units, roads, rivers, coast ---------- */
/* two layouts of the same kingdom: wide for landscape screens, tall for phones held upright (so the land fills the
   screen between the title and the buttons). Both keep north up, the sea to the west and the desert to the south-east */
const RS = 1750;
const LAYOUTS = {
 wide: { KW: 16000, KH: 7000, pos: [[3200, 3300], [6500, 5000], [7000, 1500], [11000, 4800], [12800, 1400]],
  rivers: [[[7000, 2400], [5600, 2900], [4300, 2350], [2400, 2250], [1000, 2600], [0, 2700]], [[12800, 2400], [12200, 3300], [14000, 3800], [16000, 3900]]],
  coast: c => { c.moveTo(2000, 0); c.bezierCurveTo(1400, 1500, 2100, 2500, 1600, 3600); c.bezierCurveTo(1000, 4800, 1800, 5900, 2900, 6200); c.bezierCurveTo(4000, 6600, 4600, 6900, 6000, 6800); c.bezierCurveTo(8000, 6700, 9000, 7000, 10000, 7000); c.lineTo(16000, 7000); c.lineTo(16000, 0); },
  blobs: [[11000, 4800, 3500, '#e2c98d'], [12500, 6000, 2500, '#e8d29a'], [12800, 1300, 3200, '#eef2f4'], [14500, 600, 2200, '#f6f8fa'], [7000, 1500, 2600, '#8a7a62', .9], [6500, 5000, 1700, '#86b05a', .6]],
  mtn: [7000, 1500], forest: [2400, 600, 7000, 2800], seas: [['The Western Sea', 700, 4300, -Math.PI / 2], ['The Dune Wastes', 13600, 6600, 0], ['The Frost Wilds', 12800, 330, 0], ['The Forge Peaks', 7000, 330, 0]] },
 tall: { KW: 7000, KH: 11000, pos: [[1900, 5900], [3300, 9200], [2200, 2900], [4900, 6400], [4900, 1500]],
  rivers: [[[2200, 3800], [1500, 4600], [900, 5000], [0, 5200]], [[5600, 2400], [6200, 3600], [7000, 3900]]],
  coast: c => { c.moveTo(1100, 0); c.bezierCurveTo(600, 2000, 1300, 3500, 800, 4600); c.bezierCurveTo(300, 5600, 900, 7600, 1500, 8600); c.bezierCurveTo(2000, 9800, 2600, 10400, 3800, 10500); c.bezierCurveTo(5000, 10600, 6000, 10200, 7000, 10300); c.lineTo(7000, 0); },
  blobs: [[5300, 7000, 2600, '#e2c98d'], [6200, 8200, 1800, '#e8d29a'], [5200, 900, 2600, '#eef2f4'], [6500, 300, 1600, '#f6f8fa'], [2200, 2900, 1900, '#8a7a62', .9], [3300, 9200, 1300, '#86b05a', .6]],
  mtn: [2200, 2900], forest: [1300, 3900, 2600, 1500], seas: [['The Western Sea', 380, 7600, -Math.PI / 2], ['The Dune Wastes', 5600, 9100, 0], ['The Frost Wilds', 4900, 400, 0], ['The Forge Peaks', 2200, 1650, 0]] } };
const K = G.KINGDOM = { RS, routes: [[0, 1, 'road'], [0, 2, 'road'], [2, 4, 'road'], [2, 3, 'road'], [1, 3, 'road']], layouts: LAYOUTS };
let KW = 16000, KH = 7000, LAY = null;
const setLayout = name => { if (LAY === name) return false; LAY = name; const L = LAYOUTS[name]; KW = L.KW; KH = L.KH; Object.assign(K, { KW, KH, pos: L.pos, rivers: L.rivers, layout: name }); BG = null; return true; };
G.kingdomLayers = G.kingdomLayers || [];
const rect = ci => { const [x, y] = K.pos[ci]; return { x: x - RS / 2, y: y - RS / 2, w: RS, h: RS }; };
/* land, sea, sand, snow and mountains, painted once per layout */
let BG = null;
const paintBG = () => { const L = LAYOUTS[LAY], cv = document.createElement('canvas'), s = .2; cv.width = KW * s; cv.height = KH * s; const c = cv.getContext('2d'); c.scale(s, s);
  c.fillStyle = '#2f6a8a'; c.fillRect(0, 0, KW, KH);
  c.fillStyle = '#7f9e5a'; c.beginPath(); L.coast(c); c.closePath(); c.fill();
  const blob = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, r * .2, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a || 1; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
  for (const b of L.blobs) blob(...b);
  const [mx, my] = L.mtn, [fx, fy, fw, fh] = L.forest, desert = K.pos[3], snow = K.pos[4];
  c.fillStyle = '#5e5244'; c.strokeStyle = '#efe6d2'; c.lineWidth = 18; for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 1050 + (i * 137 % 900), x = mx + Math.cos(a) * r, y = my + Math.sin(a) * r * .7; if (hyp(x - mx, y - my) < 900 || LAY === 'tall' && x < 1500) continue; c.beginPath(); c.moveTo(x - 150, y + 120); c.lineTo(x, y - 140); c.lineTo(x + 150, y + 120); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x - 50, y - 46); c.lineTo(x, y - 140); c.lineTo(x + 50, y - 46); c.stroke(); }
  c.fillStyle = '#3f6e3a'; for (let i = 0; i < 70; i++) { const x = fx + (i * 977 % fw), y = fy + (i * 613 % fh); if (hyp(x - mx, y - my) < 1500 || hyp(x - desert[0], y - desert[1]) < 1800 || hyp(x - snow[0], y - snow[1]) < 1500) continue; c.beginPath(); c.arc(x, y, 70 + (i % 3) * 25, 0, 7); c.fill(); }
  c.strokeStyle = '#4a9ac0'; c.lineCap = 'round'; c.lineJoin = 'round'; for (const rv of K.rivers) { c.lineWidth = 70; c.beginPath(); rv.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.55)'; c.font = 'italic 260px Georgia,serif'; c.textAlign = 'center'; for (const [t, x, y, r] of L.seas) { c.save(); c.translate(x, y); c.rotate(r); c.fillText(t, 0, 0); c.restore(); }
  BG = cv; };
setLayout(innerHeight > innerWidth ? 'tall' : 'wide');
/* ---------- what you have seen ---------- */
const seen = ci => { const S = G.S; return ci === S.city || !!(S.visited && S.visited[ci]) || (S.doneCity && S.doneCity[ci] > 0) || S.cleared.includes(ci); };
const zoneSeen = (ci, z) => { const S = G.S, m = S.seenZ && S.seenZ[ci]; if (m == null) return seen(ci) && !(ci === S.city && S.seenZ); return !!(m & (1 << z)); };
let zt = 0;
const _ec = G.enterCity; G.enterCity = (...a) => { _ec(...a); const S = G.S; if (S) { (S.visited = S.visited || {})[S.city] = 1; S.seenZ = S.seenZ || {}; if (S.seenZ[S.city] == null) S.seenZ[S.city] = 0; } };
const _up = G.update; G.update = dt => { _up(dt); const S = G.S, p = G.P[0]; if (!S || !p || p.room || G.mode !== 'play') return; zt -= dt; if (zt > 0) return; zt = .5; S.seenZ = S.seenZ || {}; const z = G.zoneAt(p.x, p.y); S.seenZ[S.city] = (S.seenZ[S.city] || 0) | (1 << z); };

/* ---------- the overlay ---------- */
const css = document.createElement('style');
css.textContent = `#kmap{position:fixed;inset:0;z-index:60;background:#0b0d12;display:none;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Inter,system-ui,sans-serif}
#kmap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#kmap .kb{position:absolute;min-width:48px;height:48px;border-radius:24px;border:2px solid rgba(240,192,64,.7);background:rgba(24,18,12,.92);color:#f6eedc;font:700 20px Inter,sans-serif;display:grid;place-items:center;padding:0 12px;box-shadow:0 3px 10px rgba(0,0,0,.5);cursor:pointer}
#kmap .kb.sm{font-size:15px}#kmap .kb:active{transform:scale(.95)}
#kmTop{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:8px;align-items:center;pointer-events:none}#kmTop>*{pointer-events:auto}#kmTop .kb{position:static;flex:none}
#kmTitle{flex:1;min-width:0;font:700 17px Cinzel,Georgia,serif;color:#f0c040;background:rgba(24,18,12,.88);border-radius:14px;padding:8px 14px;border:1px solid rgba(240,192,64,.4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#kmTitle small{display:block;font:600 12px Inter,sans-serif;color:#cdbf9e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#kmZoom{position:absolute;right:8px;top:72px;display:flex;flex-direction:column;gap:2px;padding:4px;background:rgba(24,18,12,.92);border:1.5px solid rgba(240,192,64,.6);border-radius:16px;box-shadow:0 3px 10px rgba(0,0,0,.5)}
#kmZoom .kb{position:static;width:44px;min-width:44px;height:44px;padding:0;border:0;border-radius:12px;background:transparent;box-shadow:none;font-size:22px}#kmZoom .kb.sm{font-size:13px}#kmZoom .sep{height:1px;background:rgba(240,192,64,.35);margin:2px 6px}
#kmTitle .kmg{font:700 13px Inter,sans-serif;color:#f0c040;margin-left:6px}
#kmBot{position:absolute;left:10px;right:10px;bottom:12px;display:flex;gap:8px;flex-wrap:wrap;pointer-events:none}#kmBot .kb{position:static;pointer-events:auto}
#kmCard,#kmDrawer{position:absolute;left:10px;right:10px;bottom:72px;max-width:520px;margin:0 auto;background:rgba(30,22,14,.97);border:1.5px solid rgba(240,192,64,.55);border-radius:16px;padding:12px 14px;color:#f6eedc;display:none;box-shadow:0 6px 24px rgba(0,0,0,.6)}
#kmCard .row2{display:flex;align-items:center;gap:12px}#kmCard .ic{font-size:30px}#kmCard b{font-size:16px}#kmCard p{margin:4px 0 0;font-size:13.5px;color:#d8cba8}#kmCard .act{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
#kmCard .act button,#kmDrawer button.go{min-height:44px;padding:0 16px;border-radius:12px;border:0;font:800 15px Inter,sans-serif;background:#f0c040;color:#1a1208;cursor:pointer}#kmCard .act button.n{background:#3a2e20;color:#f6eedc}
#kmDrawer{max-height:55vh;overflow:auto}#kmDrawer h4{margin:0 0 8px;font:700 15px Cinzel,Georgia,serif;color:#f0c040}#kmDrawer label{display:flex;align-items:center;gap:10px;min-height:40px;font-size:15px;border-bottom:1px solid rgba(255,255,255,.08)}
#kmDrawer input{width:22px;height:22px}#kmDrawer .lg{display:grid;grid-template-columns:30px 1fr;gap:6px 8px;font-size:13.5px;align-items:center}#kmDrawer .lg span:nth-child(odd){font-size:18px;text-align:center}
@media (orientation:landscape) and (max-height:500px){#kmZoom{top:62px}#kmCard,#kmDrawer{left:auto;right:74px;bottom:66px;width:400px;max-height:70vh}}`;
document.head.appendChild(css);
const el = document.createElement('div'); el.id = 'kmap';
el.innerHTML = `<canvas id="kmCv"></canvas><div id="kmTop"><div id="kmTitle"></div><button class="kb" id="kmX" aria-label="Close">✕</button></div>
<div id="kmZoom"><button class="kb" id="kmIn" aria-label="Zoom in">＋</button><button class="kb" id="kmOut" aria-label="Zoom out">－</button><div class="sep"></div><button class="kb sm" id="kmFit" aria-label="Fit">⤢ Fit</button><button class="kb sm" id="kmKing" aria-label="Kingdom">👑</button><button class="kb sm" id="kmMe" aria-label="Me">📍</button></div>
<div id="kmBot"><button class="kb sm" id="kmFil">☰ Filters</button><button class="kb sm" id="kmLeg">ⓘ Legend</button><button class="kb sm" id="kmNear">🎯 Nearest quest</button></div>
<div id="kmCard"></div><div id="kmDrawer"></div>`;
document.body.appendChild(el);
const cv = $('kmCv'); let ctx = cv.getContext('2d'), DPR = 1, SW = 0, SH = 0;
const CATS = { obj: ['🎯', 'Current objective'], story: ['🔔', 'Quests, notices and halls'], jobs: ['🐴', 'Mount jobs'], side: ['🏇', 'Side activities'], shops: ['🛒', 'Shops and the impound yard'], home: ['🏠', 'Your hideout'], travel: ['🐎', 'Travel'], stunt: ['🪵', 'Leaps'], coll: ['⭐', 'Collectibles'] };
let filt = {}; try { filt = JSON.parse(localStorage.getItem('lanternmoor.kmapFilt') || '{}') || {}; } catch (e) { }
const fon = k => filt[k] !== 0;
/* camera: kingdom units → screen px. cur moves smoothly toward want */
const cam = { x: KW / 2, y: KH / 2, z: .05 }, want = { x: KW / 2, y: KH / 2, z: .05 };
let open = false, focus = -1, sel = null, icons = [], raf = 0;
/* the map area: under the title, above the bottom buttons, left of the zoom bar */
const view = () => SW > SH ? { x0: 0, w: SW - 66, h: SH - 64 - 62, y0: 64 } : { x0: 0, w: SW - 62, h: SH - 70 - 70, y0: 70 };
const fitK = () => { const v = view(); return Math.min(v.w / KW, v.h / KH) * .98; };
const fitR = () => { const v = view(); return Math.min(v.w, v.h) / RS * .94; };
const zmin = () => fitK() * .75, zmax = () => fitR() * 6;
const centerOf = () => { const v = view(); return { cx: v.x0 + v.w / 2, cy: v.y0 + v.h / 2 }; };
const toS = (x, y) => { const { cx, cy } = centerOf(); return { x: cx + (x - cam.x) * cam.z, y: cy + (y - cam.y) * cam.z }; };
const toK = (sx, sy) => { const { cx, cy } = centerOf(); return { x: cam.x + (sx - cx) / cam.z, y: cam.y + (sy - cy) / cam.z }; };
const goTo = (x, y, z, now) => { want.x = x; want.y = y; want.z = Math.max(zmin(), Math.min(zmax(), z)); if (now) Object.assign(cam, want); };
const zoomRealm = (ci, now) => { const [x, y] = K.pos[ci]; focus = ci; goTo(x, y, fitR(), now); };
const zoomKingdom = now => { focus = -1; goTo(KW / 2, KH / 2, fitK(), now); };
const realmAt = (x, y) => { for (let i = 0; i < 5; i++) { const r = rect(i); if (x > r.x - 80 && x < r.x + r.w + 80 && y > r.y - 120 && y < r.y + r.h + 80) return i; } return -1; };
const W2K = (ci, x, y) => { const r = rect(ci); return { x: r.x + x / W * RS, y: r.y + y / W * RS }; };
const K2W = (ci, x, y) => { const r = rect(ci); return { x: (x - r.x) / RS * W, y: (y - r.y) / RS * W }; };
const resize = () => { DPR = Math.min(2, devicePixelRatio || 1); SW = innerWidth; SH = innerHeight; cv.width = SW * DPR; cv.height = SH * DPR; if (setLayout(SH > SW ? 'tall' : 'wide') && open) { if (focus >= 0) zoomRealm(focus, true); else zoomKingdom(true); } };
/* ---------- drawing ---------- */
const realmStatus = ci => { const S = G.S, C = D.CITIES[ci], ch = NAP.main(S).chapters[ci], dragon = !!S.heists[C.id];
  if (!S.unlocked.includes(ci)) { const cur = S.unlocked.filter(i => !S.cleared.includes(i)).map(i => D.CITIES[i].target - S.pts[i]).filter(n => n > 0); const need = cur.length ? Math.min(...cur) : 0;
    return { t: '🔒 Locked', d: need ? 'Opens when you free a realm: ' + fmt(need) + ' gold to go' : 'Opens when you free a realm', col: '#9a8e7e', ch, dragon }; }
  if (S.cleared.includes(ci)) return { t: '✓ Freed', d: 'Freed. Chapter ' + ch.n + ' of 5' + (dragon ? ' · 🐉 beaten' : ''), col: '#7fbf5a', ch, dragon };
  return { t: fmt(S.pts[ci]) + ' / ' + fmt(C.target) + ' gold', d: 'Main quest ' + ch.n + ' of 5' + (dragon ? ' · 🐉 beaten' : ' · 🐉 ' + D.DRAGONS[C.dragon].n.split(' ')[0] + ' waits'), col: '#f0c040', ch, dragon }; };
const draw = () => {
  raf = 0; if (!open) return; const c = ctx, t = performance.now() / 1000, S = G.S;
  for (const k of ['x', 'y', 'z']) cam[k] += (want[k] - cam[k]) * .2;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.fillStyle = '#2f6a8a'; c.fillRect(0, 0, SW, SH);
  if (!BG) paintBG(); const o = toS(0, 0); c.imageSmoothingEnabled = true; c.drawImage(BG, o.x, o.y, KW * cam.z, KH * cam.z);
  /* roads and later routes */
  c.save(); c.lineCap = 'round'; for (const [a, b, kind] of K.routes) { if (kind !== 'road') continue; const A = toS(...K.pos[a]), B = toS(...K.pos[b]); c.strokeStyle = 'rgba(60,40,20,.7)'; c.lineWidth = Math.max(3, 70 * cam.z); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); c.strokeStyle = '#d8c08a'; c.lineWidth = Math.max(1.5, 34 * cam.z); c.setLineDash([Math.max(6, 120 * cam.z), Math.max(4, 70 * cam.z)]); c.stroke(); c.setLineDash([]); }
  c.restore(); for (const L of G.kingdomLayers) try { L(c, toS, cam.z); } catch (e) { }
  /* realms */
  const RSs = RS * cam.z, detail = RSs > 230;
  for (let ci = 0; ci < 5; ci++) { const r = rect(ci), A = toS(r.x, r.y), C = D.CITIES[ci], M = G.maps[ci], vis = seen(ci), unl = S.unlocked.includes(ci);
    c.save(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(A.x + 6, A.y + 8, RSs, RSs);
    if (vis && M && M.mini) { c.globalAlpha = 1; c.drawImage(M.mini, A.x, A.y, RSs, RSs); }
    else { c.globalAlpha = 1; c.fillStyle = (C.D.pal && C.D.pal.grass) || '#7a9a52'; c.fillRect(A.x, A.y, RSs, RSs); c.globalAlpha = .25; c.fillStyle = (C.D.pal && C.D.pal.road) || '#a89a84'; for (let i = 1; i < 6; i++) { c.fillRect(A.x + RSs * i / 6 - 1, A.y, 2, RSs); c.fillRect(A.x, A.y + RSs * i / 6 - 1, RSs, 2); } c.globalAlpha = 1; }
    /* fog: unseen districts */
    for (let z = 0; z < 6; z++) { if (vis && zoneSeen(ci, z)) continue; const zx = A.x + (z % 3) * RSs / 3, zy = A.y + (z / 3 | 0) * RSs / 2; c.fillStyle = vis ? 'rgba(20,24,32,.55)' : 'rgba(20,24,32,.45)'; c.fillRect(zx, zy, RSs / 3, RSs / 2);
      if (RSs > 90) { c.fillStyle = 'rgba(246,238,220,.55)'; c.font = `bold ${Math.max(11, Math.min(30, RSs / 12))}px Cinzel,Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', zx + RSs / 6, zy + RSs / 4); } }
    /* districts */
    if (detail) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(A.x + RSs / 3, A.y); c.lineTo(A.x + RSs / 3, A.y + RSs); c.moveTo(A.x + RSs * 2 / 3, A.y); c.lineTo(A.x + RSs * 2 / 3, A.y + RSs); c.moveTo(A.x, A.y + RSs / 2); c.lineTo(A.x + RSs, A.y + RSs / 2); c.stroke(); c.setLineDash([]);
      (C.districts || D.DIST[C.id] || []).forEach((d, z) => { if (vis && !zoneSeen(ci, z) || !vis) return; const x = A.x + ((z % 3) + .5) * RSs / 3, y = A.y + (z / 3 | 0) * RSs / 2 + 14; c.font = `bold ${Math.min(13, RSs / 34)}px Cinzel,Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(d.n.toUpperCase()).width + 10; c.fillStyle = 'rgba(10,11,16,.7)'; c.fillRect(x - w / 2, y - 8, w, 16); c.fillStyle = d.col; c.fillText(d.n.toUpperCase(), x, y); }); }
    /* walls */
    c.strokeStyle = unl ? '#c4bca8' : '#7a7468'; c.lineWidth = Math.max(2, 26 * cam.z); c.strokeRect(A.x, A.y, RSs, RSs); c.fillStyle = unl ? '#9a9282' : '#5a5448'; const tw = Math.max(4, 60 * cam.z); for (const [tx, ty] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [.5, 1], [0, .5], [1, .5]]) c.fillRect(A.x + tx * RSs - tw / 2, A.y + ty * RSs - tw / 2, tw, tw);
    if (!unl) { c.fillStyle = 'rgba(10,10,14,.35)'; c.fillRect(A.x, A.y, RSs, RSs); }
    c.restore();
    /* the realm's label (zoomed into a realm, its status is in the title card instead) */
    if (RSs >= 230 && hyp(A.x + RSs / 2 - centerOf().cx, A.y + RSs / 2 - centerOf().cy) < RSs * .6) continue;
    const st = realmStatus(ci), small = RSs < 230, f1 = small ? 12 : 16, f2 = small ? 10 : 12, lh = f1 + f2 + 10, lx = A.x + RSs / 2, ly = small ? A.y + RSs + lh + 6 : A.y - 6;
    const l1 = (ci === S.city ? '📍 ' : '') + C.n + (st.dragon ? ' 🐉✓' : ''), l2 = (small && !S.unlocked.includes(ci) ? '🔒' : st.t) + ' · ★ ' + st.ch.n + '/5';
    c.save(); c.textAlign = 'center'; c.font = `bold ${f1}px Cinzel,Georgia,serif`; const w1 = c.measureText(l1).width; c.font = `700 ${f2}px Inter,sans-serif`; const w2 = c.measureText(l2).width, bw = Math.max(w1, w2) + 14;
    c.fillStyle = 'rgba(20,14,8,.9)'; c.beginPath(); c.roundRect(lx - bw / 2, ly - lh, bw, lh, 8); c.fill(); c.strokeStyle = st.col; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#f6eedc'; c.font = `bold ${f1}px Cinzel,Georgia,serif`; c.fillText(l1, lx, ly - lh + f1 + 2); c.fillStyle = st.col; c.font = `700 ${f2}px Inter,sans-serif`; c.fillText(l2, lx, ly - 5); c.restore();
  }
  /* your realm: markers, the quest line, you */
  icons = []; const ci = S.city, r = rect(ci), A = toS(r.x, r.y), sc = RSs / W, p = G.P[0];
  if (RSs > 150 && G.M && p) {
    c.save(); c.beginPath(); c.rect(A.x, A.y, RSs, RSs); c.clip(); c.translate(A.x, A.y);
    if (G.drawMapExtra && RSs > 300) try { G.drawMapExtra(c, RSs); } catch (e) { }
    if (G.drawRouteBig) { c.save(); c.scale(.5, .5); try { G.drawRouteBig(c, sc * 2); } catch (e) { } c.restore(); }
    c.restore();
    const L = (G.mapIcons ? G.mapIcons() : []).filter(i => fon(i.cat)), rad = RSs > 500 ? 13 : 10;
    /* between quests the next goal is the target (never nothing) */
    if (!L.some(i => i.big) && fon('obj') && G.navTarget) { const n = G.navTarget(p); if (n) L.push({ cat: 'obj', x: n.x, y: n.y, ic: '🎯', label: 'Next: ' + String((G.objInfo && G.objInfo(p) || {}).txt || n.label || '').replace(/^★ /, ''), desc: 'The quest line at the top says the same. Show me points the arrow here.', big: 1, col: n.col }); }
    for (const i of L) { const x = A.x + i.x * sc, y = A.y + i.y * sc; if (x < -20 || y < -20 || x > SW + 20 || y > SH + 20) continue; if (!i.imp && !i.big && RSs < 420) continue; icons.push(Object.assign({ sx: x, sy: y }, i));
      if (i.big) { const k = (t * 1.3) % 1; c.strokeStyle = i.col || '#f0c040'; c.lineWidth = 3; c.globalAlpha = 1 - k; c.beginPath(); c.arc(x, y, 14 + k * 26, 0, 7); c.stroke(); c.globalAlpha = 1; }
      c.globalAlpha = i.dim ? .45 : 1; c.fillStyle = i.col || 'rgba(10,11,16,.85)'; c.strokeStyle = i === sel || sel && sel.label === i.label && sel.x === i.x ? '#fff' : 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, i.big ? rad + 3 : rad, 0, 7); c.fill(); c.stroke();
      c.font = `${i.big ? rad + 4 : rad + 1}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(i.ic, x, y + 1); c.globalAlpha = 1; }
    const P = { x: A.x + p.x * sc, y: A.y + p.y * sc }; c.save(); c.translate(P.x, P.y); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(0, 0, 16 + Math.sin(t * 4) * 3, 0, 7); c.fill(); c.rotate(p.ang); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(13, 0); c.lineTo(-8, -8); c.lineTo(-8, 8); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  /* title */
  const ttl = $('kmTitle'), f = focus >= 0 && cam.z > fitR() * .6 ? focus : -1, tx = f >= 0 ? '🗺 ' + D.CITIES[f].n + (S.unlocked.includes(f) && !S.cleared.includes(f) ? ' <span class="kmg">' + esc(realmStatus(f).t) + '</span>' : '') + '<small>' + esc(realmStatus(f).d) + '</small>' : '🗺 The Kingdom<small>Main quest ' + NAP.main(S).done + ' of 25 · ' + S.cleared.length + ' of 5 realms freed · tap a realm</small>';
  if (ttl._t !== tx) { ttl._t = tx; ttl.innerHTML = tx; } $('kmKing').style.display = cam.z > fitK() * 1.6 ? '' : 'none';
  raf = requestAnimationFrame(draw);
};
/* ---------- cards and drawers ---------- */
const card = $('kmCard'), drawer = $('kmDrawer');
const hideCard = () => { card.style.display = 'none'; sel = null; };
const showCard = (html, btns) => { drawer.style.display = 'none'; card.innerHTML = html + '<div class="act">' + btns.map((b, i) => `<button data-b="${i}" class="${b.n ? 'n' : ''}">${b.t}</button>`).join('') + '</div>'; card.style.display = 'block'; card.querySelectorAll('[data-b]').forEach(e => e.onclick = ev => { ev.stopPropagation(); G.audio(); btns[+e.dataset.b].fn(); }); };
const showMe = (o, label, col) => { closeMap(); G.pin = { x: o.x, y: o.y, label, col: col || '#7ec4e0' }; G.gps = null; G.msg('➜ Arrow: ' + label, '#7ec4e0', 2.2); };
const markerCard = i => { sel = i; const p = G.P[0]; showCard(`<div class="row2"><span class="ic">${i.ic}</span><span style="flex:1;min-width:0"><b>${esc(i.label)}</b> · ${M5(hyp(i.x - p.x, i.y - p.y))} m<p>${esc(G.keysToTouch(i.desc || ''))}</p></span></div>`,
  [{ t: '➜ Show me', fn: () => showMe(i, i.label, i.col) }, { t: 'Close', n: 1, fn: hideCard }]); };
const realmCard = ci => { const C = D.CITIES[ci], st = realmStatus(ci), S = G.S, here = ci === S.city;
  showCard(`<div class="row2"><span class="ic">${here ? '📍' : S.unlocked.includes(ci) ? '🏰' : '🔒'}</span><span style="flex:1"><b>${esc(C.n)}</b>${here ? ' · you are here' : ''}<p>${esc(C.tag)}</p><p style="color:${st.col}">${esc(st.d)}</p>${seen(ci) ? '' : '<p>You haven\'t been here yet.</p>'}</span></div>`,
    [{ t: '🔍 Zoom in', fn: () => { hideCard(); zoomRealm(ci); } }].concat(!here && S.unlocked.includes(ci) ? [{ t: '➜ Route', fn: () => { showMe(G.hwy, 'The King\'s Road to ' + C.n, '#f0c040'); } }] : []).concat([{ t: 'Close', n: 1, fn: hideCard }]));
  G.onKingdomPlace && G.onKingdomPlace(ci); };
const waypointCard = (x, y) => { const d = G.districtAt && G.districtAt(x, y), p = G.P[0]; showCard(`<div class="row2"><span class="ic">📍</span><span style="flex:1"><b>Waypoint${d ? ' · ' + esc(d.n) : ''}</b> · ${M5(hyp(x - p.x, y - p.y))} m</span></div>`, [{ t: '➜ Set waypoint', fn: () => showMe({ x, y }, 'Waypoint' + (d ? ' · ' + d.n : ''), '#7ec4e0') }, { t: 'Close', n: 1, fn: hideCard }]); };
const filters = () => { hideCard(); if (drawer.style.display === 'block' && drawer._k === 'f') { drawer.style.display = 'none'; return; } drawer._k = 'f';
  drawer.innerHTML = '<h4>Show on the map</h4>' + Object.keys(CATS).map(k => `<label><input type="checkbox" data-c="${k}" ${fon(k) ? 'checked' : ''}> ${CATS[k][0]} ${esc(CATS[k][1])}</label>`).join('') + '<div style="margin-top:10px"><button class="go" id="kmFD">Done</button></div>';
  drawer.style.display = 'block'; drawer.querySelectorAll('[data-c]').forEach(e => e.onchange = () => { filt[e.dataset.c] = e.checked ? 1 : 0; try { localStorage.setItem('lanternmoor.kmapFilt', JSON.stringify(filt)); } catch (x) { } }); $('kmFD').onclick = () => { drawer.style.display = 'none'; }; };
const LEG = [['📍', 'You (the white arrow)'], ['🎯', 'Your quest target, and the dotted line to it'], ['★', 'Main quest notice (gold)'], ['🔔', 'Quest bell (gold story, teal side jobs)'], ['👑', 'A group\'s post or hall (its crest)'], ['🛒', 'Shops: 🥖 🕯️ 🌿 ⚒️ 🍲 🎨'], ['⚖️', 'The Watch impound yard'], ['🗝', 'Your secret hideout (once found)'], ['🏠', 'Your hideout and stable'], ['🐎', 'Travel: Coaching Inn, ferry, King\'s Road'], ['?', 'A district you haven\'t been to'], ['🔒', 'A realm that isn\'t open yet'], ['🐉✓', 'Its dragon is beaten']];
const legend = () => { hideCard(); if (drawer.style.display === 'block' && drawer._k === 'l') { drawer.style.display = 'none'; return; } drawer._k = 'l'; drawer.innerHTML = '<h4>Legend</h4><div class="lg">' + LEG.map(([a, b]) => `<span>${a}</span><span>${esc(b)}</span>`).join('') + '</div><div style="margin-top:10px"><button class="go" id="kmLD">Close</button></div>'; drawer.style.display = 'block'; $('kmLD').onclick = () => { drawer.style.display = 'none'; }; };
/* ---------- input: drag, pinch, wheel, tap ---------- */
const pts = new Map(); let downAt = 0, moved = 0, pinch = null;
cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { downAt = performance.now(); moved = 0; } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: hyp(a.x - b.x, a.y - b.y), z: cam.z, m: toK((a.x + b.x) / 2, (a.y + b.y) / 2) }; } });
cv.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY;
  if (pts.size >= 2 && pinch) { const [a, b] = [...pts.values()], d = hyp(a.x - b.x, a.y - b.y), z = Math.max(zmin(), Math.min(zmax(), pinch.z * d / pinch.d)); cam.z = want.z = z; const { cx, cy } = centerOf(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; cam.x = want.x = pinch.m.x - (mx - cx) / z; cam.y = want.y = pinch.m.y - (my - cy) / z; moved = 99; }
  else { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; want.x = cam.x; want.y = cam.y; } } });
const up = e => { const had = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!had || pts.size) return; if (moved <= 6 && performance.now() - downAt < 500) tap(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); const m = toK(e.clientX, e.clientY), z = Math.max(zmin(), Math.min(zmax(), cam.z * Math.exp(-e.deltaY * .0015))); const { cx, cy } = centerOf(); cam.z = want.z = z; cam.x = want.x = m.x - (e.clientX - cx) / z; cam.y = want.y = m.y - (e.clientY - cy) / z; }, { passive: false });
const tap = (sx, sy) => { drawer.style.display = 'none';
  let b = null, bd = 26; for (const i of icons) { const d = hyp(i.sx - sx, i.sy - sy); if (d < bd) { bd = d; b = i; } } if (b) { markerCard(b); return; }
  const k = toK(sx, sy), ci = realmAt(k.x, k.y);
  if (ci < 0) { hideCard(); return; }
  const RSs = RS * cam.z, r = rect(ci), inside = k.x > r.x && k.x < r.x + r.w && k.y > r.y && k.y < r.y + r.h;
  if (RSs < 330 || ci !== G.S.city || !inside) { hideCard(); if (RSs < 330) zoomRealm(ci); realmCard(ci); return; }
  const w = K2W(ci, k.x, k.y); waypointCard(w.x, w.y); };
G.mapTap = tap;
/* ---------- open and close ---------- */
const closeMap = () => { if (!open) return; open = false; el.style.display = 'none'; G.paused = false; hideCard(); drawer.style.display = 'none'; if (raf) cancelAnimationFrame(raf); raf = 0; G.clearKP && G.clearKP(); };
const openMap = (how) => { if (!G.S || !G.M) return; if (ui.isOpen()) ui.close(); resize(); open = true; el.style.display = 'block'; G.paused = true; hideCard(); drawer.style.display = 'none';
  if (how === 'kingdom') zoomKingdom(true); else zoomRealm(G.S.city, true);
  if (!raf) raf = requestAnimationFrame(draw); };
G.kingdomMap = { open: openMap, close: closeMap, isOpen: () => open, zoomRealm, zoomKingdom, cam, want, icons: () => icons, toS, W2K, frame: () => { if (open) { if (raf) cancelAnimationFrame(raf); draw(); } } };
ui.bigMap = () => { if (open) closeMap(); else openMap(); };
const _io = ui.isOpen; ui.isOpen = () => open || _io();
const _cl = ui.close; ui.close = () => { if (open) { closeMap(); if (!_io()) return; } _cl(); };
addEventListener('keydown', e => { if (!open) return; if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); closeMap(); } if (e.code === 'Equal' || e.code === 'NumpadAdd') goTo(want.x, want.y, want.z * 1.5); if (e.code === 'Minus' || e.code === 'NumpadSubtract') goTo(want.x, want.y, want.z / 1.5); }, true);
addEventListener('resize', () => { if (open) resize(); });
const btn = (id, fn) => $(id).onclick = e => { e.stopPropagation(); G.audio(); fn(); };
btn('kmX', closeMap); btn('kmIn', () => goTo(want.x, want.y, want.z * 1.6)); btn('kmOut', () => goTo(want.x, want.y, want.z / 1.6));
btn('kmFit', () => { const k = { x: want.x, y: want.y }, ci = realmAt(k.x, k.y); if (want.z > fitK() * 1.6 && ci >= 0) zoomRealm(ci); else zoomKingdom(); });
btn('kmKing', () => { hideCard(); zoomKingdom(); }); btn('kmFil', filters); btn('kmLeg', legend);
btn('kmNear', () => { closeMap(); G.goNearestJob && G.goNearestJob(); });
btn('kmMe', () => { const p = G.P[0]; if (!p) return; const k = W2K(G.S.city, p.x, p.y); focus = G.S.city; goTo(k.x, k.y, Math.max(want.z, fitR() * 1.5)); });
})();
