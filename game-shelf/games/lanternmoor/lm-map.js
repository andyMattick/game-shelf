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
const setLayout = name => { if (LAY === name) return false; LAY = name; const L = LAYOUTS[name]; KW = L.KW; KH = L.KH; Object.assign(K, { KW, KH, pos: L.pos, rivers: L.rivers, layout: name }); K.roadPaths = G.kmArt ? G.kmArt.roadPaths(L.pos, K.routes) : []; BG = BGS[name] || null; return true; };
G.kingdomLayers = G.kingdomLayers || [];
const rect = ci => { const [x, y] = K.pos[ci]; return { x: x - RS / 2, y: y - RS / 2, w: RS, h: RS }; };
/* land, sea, sand, snow and mountains, painted once per layout */
let BG = null; const BGS = {};
/* the illustrated sheet (lm-mapart.js), painted once per layout and kept */
const paintBG = () => { if (!BGS[LAY]) BGS[LAY] = G.kmArt.paint(LAY, KW, KH, K.pos, K.routes, .2); BG = BGS[LAY]; };
G.kingdomSheet = name => { const was = LAY; setLayout(name); paintBG(); const cv = BG; setLayout(was); BG = BGS[was] || null; return cv; };
setLayout(innerHeight > innerWidth ? 'tall' : 'wide');
/* paint the sheet ahead of time, once the game is quiet (one short pause), so the map then opens at once */
const prepaint = () => { if (BGS[LAY]) return; if (G.mode !== 'play' || ui.isOpen() || G.mission) { setTimeout(prepaint, 4000); return; } (window.requestIdleCallback || (f => setTimeout(f, 0)))(() => { try { paintBG(); if (!open) { DPR = Math.min(2, devicePixelRatio || 1); SW = innerWidth; SH = innerHeight; if (G.maps[G.S.city]) { planLow(G.S.city, G.maps[G.S.city]); warm(G.maps[G.S.city]); } } } catch (e) { } }, { timeout: 3000 }); };
/* the close-up town plan is prepared a little at a time while the game is quiet */
const warm = M => { const ric = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 50)); ric(dl => { try { if (!G.kmArt.warmPlan(M, () => dl.timeRemaining() < 3)) warm(M); } catch (e) { } }, { timeout: 2000 }); };
setTimeout(prepaint, 8000);
/* ---------- what you have seen ---------- */
const seen = ci => { const S = G.S; return ci === S.city || !!(S.visited && S.visited[ci]) || (S.doneCity && S.doneCity[ci] > 0) || S.cleared.includes(ci); };
const zoneSeen = (ci, z) => { const S = G.S, m = S.seenZ && S.seenZ[ci]; if (m == null) return seen(ci) && !(ci === S.city && S.seenZ); return !!(m & (1 << z)); };
let zt = 0;
const _ec = G.enterCity; G.enterCity = (...a) => { _ec(...a); const S = G.S; if (S) { (S.visited = S.visited || {})[S.city] = 1; S.seenZ = S.seenZ || {}; if (S.seenZ[S.city] == null) S.seenZ[S.city] = 0; } };
const _up = G.update; G.update = dt => { _up(dt); const S = G.S, p = G.P[0]; if (!S || !p || p.room || G.mode !== 'play') return; zt -= dt; if (zt > 0) return; zt = .5; S.seenZ = S.seenZ || {}; const z = G.zoneAt(p.x, p.y); S.seenZ[S.city] = (S.seenZ[S.city] || 0) | (1 << z); };

/* ---------- the overlay ---------- */
const css = document.createElement('style');
css.textContent = `#kmap{position:fixed;inset:0;z-index:60;background:#2b1e12;display:none;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Inter,system-ui,sans-serif}
#kmap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#kmap .kb{position:absolute;min-width:48px;height:48px;border-radius:24px;border:2px solid #5a3e1e;background:linear-gradient(#f6e9c8,#e0cb9c);color:#3a2614;font:700 20px Inter,sans-serif;display:grid;place-items:center;padding:0 12px;box-shadow:0 3px 8px rgba(0,0,0,.45);cursor:pointer}
#kmap .kb.sm{font-size:15px}#kmGo{left:50%;transform:translateX(-50%);bottom:74px;white-space:nowrap;background:linear-gradient(#f6dc8e,#d9b25a)}#kmap .kb:active{transform:scale(.95)}
#kmTop{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:8px;align-items:center;pointer-events:none}#kmTop>*{pointer-events:auto}#kmTop .kb{position:static;flex:none}
#kmTitle{flex:1;min-width:0;font:700 17px Cinzel,Georgia,serif;color:#6a2a14;background:linear-gradient(#f6e9c8,#e8d6aa);border-radius:10px;padding:8px 14px;border:2px solid #5a3e1e;box-shadow:0 3px 8px rgba(0,0,0,.45);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#kmTitle small{display:block;font:600 12.5px Inter,sans-serif;color:#4a3420;white-space:normal;line-height:1.25}
#kmZoom .kb.cap{display:flex;flex-direction:column;line-height:1;height:50px;gap:2px}#kmZoom .kb.cap i{font:700 10px Inter,sans-serif;font-style:normal;color:#3a2614}
#kmZoom{position:absolute;right:6px;top:72px;display:flex;flex-direction:column;gap:1px;padding:2px;background:rgba(244,232,200,.86);border:2px solid #5a3e1e;border-radius:14px;box-shadow:0 3px 8px rgba(0,0,0,.45)}
#kmZoom .kb{position:static;width:44px;min-width:44px;height:44px;padding:0;border:0;border-radius:10px;background:transparent;box-shadow:none;font-size:22px}#kmZoom .kb.sm{font-size:13px}#kmZoom .sep{height:1px;background:rgba(90,62,30,.5);margin:2px 6px}
#kmTitle .kmg{font:700 13px Inter,sans-serif;color:#3a2614;margin-left:6px}
#kmBot{position:absolute;left:10px;right:10px;bottom:12px;display:flex;gap:8px;flex-wrap:wrap;pointer-events:none}#kmBot .kb{position:static;pointer-events:auto}
#kmCard,#kmDrawer{position:absolute;left:10px;right:10px;bottom:72px;max-width:520px;margin:0 auto;background:linear-gradient(#f6e9c8,#ead8ac);border:2px solid #5a3e1e;border-radius:12px;padding:12px 14px;color:#2e1e0e;display:none;box-shadow:0 6px 24px rgba(0,0,0,.6)}
#kmCard .row2{display:flex;align-items:center;gap:12px}#kmCard .ic{font-size:30px}#kmCard b{font-size:16px;font-family:Cinzel,Georgia,serif}#kmCard p{margin:4px 0 0;font-size:13.5px;color:#4a3420}#kmCard .act{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
#kmCard .act button,#kmDrawer button.go{min-height:44px;padding:0 16px;border-radius:10px;border:2px solid #5a3e1e;font:800 15px Inter,sans-serif;background:#c8952a;color:#2a1808;cursor:pointer}#kmCard .act button.n{background:#e6d2a2;color:#3a2614}
#kmDrawer{max-height:55vh;overflow:auto}#kmDrawer h4{margin:0 0 8px;font:700 16px Cinzel,Georgia,serif;color:#6a2a14}#kmDrawer label{display:flex;align-items:center;gap:10px;min-height:40px;font-size:15px;border-bottom:1px solid rgba(62,42,22,.18)}
#kmDrawer input{width:22px;height:22px;accent-color:#8a5410}#kmDrawer .lg{display:grid;grid-template-columns:30px 1fr;gap:6px 8px;font-size:13.5px;align-items:center}#kmDrawer .lg span:nth-child(odd){font-size:18px;text-align:center}
#kmDrawer .lg2{grid-template-columns:48px 1fr;gap:4px 10px;font-size:14px}#kmDrawer .lg2 span{font-size:14px!important;text-align:left!important}#kmDrawer .lg2 canvas{position:static!important;display:block!important;width:48px!important;height:48px!important;inset:auto!important;transform:none!important}
@media (orientation:landscape) and (max-height:500px){#kmGo{bottom:14px}#kmZoom{top:60px}#kmTop{top:6px;right:336px}#kmTitle{padding:5px 12px;font-size:16px}#kmTitle small{font-size:12px}#kmBot{top:6px;bottom:auto;left:auto;right:8px;flex-wrap:nowrap}#kmBot .kb{height:46px}#kmCard,#kmDrawer{left:auto;right:74px;bottom:10px;width:400px;max-height:72vh}}`;
document.head.appendChild(css);
const el = document.createElement('div'); el.id = 'kmap';
el.innerHTML = `<canvas id="kmCv"></canvas><div id="kmTop"><div id="kmTitle"></div><button class="kb" id="kmX" aria-label="Close">✕</button></div>
<div id="kmZoom"><button class="kb" id="kmIn" aria-label="Zoom in">＋</button><button class="kb" id="kmOut" aria-label="Zoom out">－</button><div class="sep"></div><button class="kb sm" id="kmFit" aria-label="Fit">⤢ Fit</button><button class="kb sm cap" id="kmKing" aria-label="Kingdom">👑<i>Kingdom</i></button><button class="kb sm cap" id="kmMe" aria-label="Me">📍<i>Me</i></button></div>
<div id="kmBot"><button class="kb sm" id="kmFil">☰ Filters</button><button class="kb sm" id="kmLeg">ⓘ Legend</button><button class="kb sm" id="kmNear">🎯 Nearest quest</button></div>
<div id="kmCard"></div><div id="kmDrawer"></div>`;
document.body.appendChild(el);
const goBtn = document.createElement('button'); goBtn.id = 'kmGo'; goBtn.className = 'kb sm'; goBtn.style.display = 'none'; el.appendChild(goBtn);
const cv = $('kmCv'); let ctx = cv.getContext('2d'), DPR = 1, SW = 0, SH = 0;
const CATS = { obj: ['🎯', 'Current objective'], story: ['🔔', 'Quests, notices and halls'], jobs: ['🐴', 'Mount jobs'], side: ['🏇', 'Side activities'], shops: ['🛒', 'Shops and the impound yard'], home: ['🏠', 'Your hideout'], travel: ['🐎', 'Travel'], stunt: ['🪵', 'Leaps'], coll: ['⭐', 'Collectibles'] };
let filt = {}; try { filt = JSON.parse(localStorage.getItem('lanternmoor.kmapFilt') || '{}') || {}; } catch (e) { }
const fon = k => filt[k] !== 0;
/* camera: kingdom units → screen px. cur moves smoothly toward want */
const cam = { x: KW / 2, y: KH / 2, z: .05 }, want = { x: KW / 2, y: KH / 2, z: .05 };
let open = false, focus = -1, sel = null, icons = [], raf = 0;
/* the map area: under the title, above the bottom buttons, left of the zoom bar */
const LAND = () => SW > SH && SH < 500;
const view = () => LAND() ? { x0: 4, w: SW - 70, h: SH - 64 - 6, y0: 64 } : SW > SH ? { x0: 0, w: SW - 66, h: SH - 64 - 62, y0: 64 } : { x0: 0, w: SW - 62, h: SH - 70 - 70, y0: 70 };
const fitK = () => { const v = view(); return Math.min(v.w / KW, v.h / KH) * .995; };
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
const resize = () => { DPR = Math.min(2, devicePixelRatio || 1); SW = innerWidth; SH = innerHeight; DET = null; $('kmNear').textContent = LAND() ? '🎯 Nearest' : '🎯 Nearest quest'; cv.width = SW * DPR; cv.height = SH * DPR; if (setLayout(SH > SW ? 'tall' : 'wide') && open) { if (focus >= 0) zoomRealm(focus, true); else zoomKingdom(true); } };
/* ---------- drawing ---------- */
const lockLine = ci => { const S = G.S, cur = S.unlocked.filter(i => !S.cleared.includes(i)).map(i => D.CITIES[i].target - S.pts[i]).filter(n => n > 0), need = cur.length ? Math.min(...cur) : 0; return 'Free a realm first' + (need ? ' (' + fmt(need) + ' gold to go)' : '') + '.'; };
const realmStatus = ci => { const S = G.S, C = D.CITIES[ci], ch = NAP.main(S).chapters[ci], dragon = !!S.heists[C.id];
  if (!S.unlocked.includes(ci)) { const cur = S.unlocked.filter(i => !S.cleared.includes(i)).map(i => D.CITIES[i].target - S.pts[i]).filter(n => n > 0); const need = cur.length ? Math.min(...cur) : 0;
    return { t: '🔒 Locked', d: need ? 'Opens when you free a realm: ' + fmt(need) + ' gold to go' : 'Opens when you free a realm', col: '#5a4a3a', ch, dragon }; }
  if (S.cleared.includes(ci)) return { t: '✓ Freed', d: 'Freed. Chapter ' + ch.n + ' of 5' + (dragon ? ' · 🐉 beaten' : ''), col: '#2f5a1e', ch, dragon };
  return { t: short(S.pts[ci]) + ' / ' + short(C.target) + ' gold', d: 'Main quest ' + ch.n + ' of 5' + (dragon ? ' · 🐉 beaten' : ' · 🐉 ' + D.DRAGONS[C.dragon].n.split(' ')[0] + ' waits'), col: '#6a4410', ch, dragon }; };
/* ---------- drawing helpers ---------- */
const INK = '#3e2a16', TAU = Math.PI * 2, BGS_SCALE = .2, NAMEQ = []; let RPTS = [], SEAR = [], NEXT_TXT = '';
let DET = null, detT = 0; const PLOW = {};
const fogKey = () => { const S = G.S; return JSON.stringify(S.seenZ || {}) + '|' + Object.keys(S.visited || {}).join(',') + '|' + S.city; };
/* the sheet on screen, inside its inked frame */
const sheetBox = () => { const a = toS(140, 140), b = toS(KW - 140, KH - 140); return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }; };
const uiRects = () => ['kmTop', 'kmZoom', 'kmBot'].map(id => $(id).getBoundingClientRect()).filter(b => b.width > 0);
const covers = d => { const a = toK(0, 0), b = toK(SW, SH); return a.x >= d.x0 - 1 && a.y >= d.y0 - 1 && b.x <= d.x0 + d.w + 1 && b.y <= d.y0 + d.h + 1 || (d.x0 <= 0 && d.y0 <= 0 && d.x0 + d.w >= KW && d.y0 + d.h >= KH); };
const ring = () => G.kingsRoad ? { a: G.kingsRoad.a, b: G.kingsRoad.b, gates: G.gates ? G.gates() : [] } : null;
/* a whole town plan, small, for zooming and fading in */
const planLow = (ci, M) => { const sz = Math.min(1400, Math.max(400, Math.ceil(RS * fitR() * DPR / 100) * 100)), key = ci + '|' + sz + '|' + JSON.stringify((G.S.seenZ || {})[ci]); let p = PLOW[ci];
  if (!p || p.key !== key || p.M !== M) { p = PLOW[ci] = { key, M, cv: G.kmArt.planCanvas(M, sz, z => zoneSeen(ci, z), ring()) }; } return p.cv; };
/* the sharp copy: the sheet at this zoom, with the town plans laid in */
const makeDetail = () => { const m = .1; let a = toK(-SW * m, -SH * m), b = toK(SW * (1 + m), SH * (1 + m)); /* the whole screen, so nothing under the buttons shows the soft copy */
  const x0 = Math.max(0, a.x), y0 = Math.max(0, a.y), x1 = Math.min(KW, b.x), y1 = Math.min(KH, b.y); if (x1 <= x0 || y1 <= y0) return;
  const s = cam.z * DPR, cv = G.kmArt.paintPart(LAY, KW, KH, K.pos, K.routes, s, x0, y0, x1 - x0, y1 - y0), c = cv.getContext('2d'), RSs = RS * cam.z, mapA = Math.max(0, Math.min(1, (RSs - 150) / 100)); let plans = false;
  if (mapA > .95) for (let ci = 0; ci < 5; ci++) { const M = G.maps[ci]; if (!M || !M.t || !seen(ci)) continue; const r = rect(ci), ix0 = Math.max(x0, r.x), iy0 = Math.max(y0, r.y), ix1 = Math.min(x1, r.x + RS), iy1 = Math.min(y1, r.y + RS); if (ix1 <= ix0 || iy1 <= iy0) continue;
    const k = W / RS, cull = [(ix0 - r.x) * k, (iy0 - r.y) * k, (ix1 - ix0) * k, (iy1 - iy0) * k], s2 = s / k, tc = document.createElement('canvas'); tc.width = Math.ceil((ix1 - ix0) * s); tc.height = Math.ceil((iy1 - iy0) * s);
    G.kmArt.planDraw(tc.getContext('2d'), M, s2, -cull[0] * s2, -cull[1] * s2, cull, z => zoneSeen(ci, z), ring()); c.drawImage(tc, (ix0 - x0) * s, (iy0 - y0) * s); plans = true; }
  DET = { cv, x0, y0, w: x1 - x0, h: y1 - y0, z: cam.z, lay: LAY, fk: fogKey(), plans }; };
const short = n => n >= 1e6 ? (Math.round(n / 1e5) / 10) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n));
/* the mini key in the corner: King's Road, sea route, griffin, scale */
const keyRect = a => { if (a < .05 || LAY === 'tall') return null; const k = G.kmArt.keyBox(LAY, KW, KH), p = toS(k[0], k[1]), q = toS(k[0] + k[2], k[1] + k[3]); return { x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y }; };
const drawKey = (c, k, a) => { c.save(); c.globalAlpha = a; const { x, y, w, h } = k; c.fillStyle = 'rgba(244,232,200,.94)'; c.strokeStyle = INK; c.lineWidth = 1.4; c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); c.lineWidth = .8; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
  const rows = 3, lh = Math.min(15, (h - 26) / rows), f = Math.max(11, Math.min(12, lh - 2)); c.font = `600 ${f}px Inter,sans-serif`; c.textBaseline = 'middle'; c.fillStyle = INK;
  const sx = x + 9, ex = x + 36, tx = x + 42; let yy = y + 8 + lh / 2;
  c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.moveTo(sx, yy); c.lineTo(ex, yy); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#f3e4bd'; c.stroke(); c.lineWidth = 1; c.strokeStyle = '#7a4a1a'; c.setLineDash([3, 3]); c.stroke(); c.setLineDash([]); c.fillText("King's Road", tx, yy); yy += lh;
  c.strokeStyle = 'rgba(30,70,100,.9)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(sx, yy); c.lineTo(ex, yy); c.stroke(); c.setLineDash([]); c.fillText('Sea route', tx, yy); yy += lh;
  c.strokeStyle = 'rgba(80,50,120,.75)'; c.lineWidth = 1.8; c.setLineDash([1.5, 4]); c.beginPath(); c.moveTo(sx, yy); c.lineTo(ex, yy); c.stroke(); c.setLineDash([]); c.fillText('Griffin flight', tx, yy);
  const bw = Math.min(w - 50, 80), by = y + h - 13; for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f3e4bd' : INK; c.fillRect(sx + i * bw / 4, by - 3, bw / 4, 4); } c.strokeStyle = INK; c.lineWidth = .8; c.strokeRect(sx, by - 3, bw, 4);
  c.fillStyle = INK; c.font = `italic ${f - 1}px Georgia,serif`; c.fillText('40 leagues', sx + bw + 6, by - 1); c.restore(); };
/* a realm's tag: name, and gold or lock, on a small inked banner beside its city */
/* ---------- the realm banners on the kingdom view ---------- */
const overl = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
const rectOf = b => ({ x: b.left, y: b.top, w: b.width, h: b.height });
/* where a realm's banner goes: under its town if there is room, else beside or above; never over another town,
   banner, the key, the dragon or a button */
const placeTag = (c, ci, v, vbox, tags, sb, uiR, kb, extra) => { const S = G.S, C = D.CITIES[ci], st = realmStatus(ci), unl = S.unlocked.includes(ci), freed = S.cleared.includes(ci), small = SW < 500 || SH < 500;
  const l1 = (ci === S.city ? '📍 ' : !unl ? '🔒 ' : freed ? '✓ ' : '') + C.n + (st.dragon ? ' 🐉✓' : ''), l2 = !unl ? '' : (freed ? 'freed' : '🪙 ' + short(S.pts[ci]) + ' / ' + short(C.target) + ' gold') + '  ★ ' + st.ch.n + '/5';
  const f1 = 14, f2 = small ? 11.5 : 12; c.save(); c.font = `bold ${f1}px Cinzel,Georgia,serif`; const w1 = c.measureText(l1).width; c.font = `700 ${f2}px Inter,sans-serif`; const w2 = l2 ? c.measureText(l2).width : 0; c.restore(); const bw = Math.max(w1, w2) + 20, bh = l2 ? f1 + f2 + 11 : f1 + 9;
  const R1 = sb.x + sb.w - 3 - bw, L1 = sb.x + 3, rx = Math.min(v.cx + v.vs * .5 + 6, R1), lx = Math.max(v.cx - v.vs * .5 - 6 - bw, L1);
  const cands = [[v.cx - bw / 2, v.cy + v.vs * .3 + 2, 0], [v.cx - bw / 2, v.cy + v.vs * .3 + 14, 0], [v.cx - bw * .25, v.cy + v.vs * .3 + 2, 0], [v.cx - bw * .75, v.cy + v.vs * .3 + 2, 0], [rx, v.cy - bh / 2 + v.vs * .08, 1], [lx, v.cy - bh / 2 + v.vs * .08, 1], [v.cx - bw / 2, v.cy - v.vs * .62 - bh, 0], [v.cx + v.vs * .35, v.cy + v.vs * .3, 1], [v.cx - v.vs * .35 - bw, v.cy + v.vs * .3, 1]];
  const cost = (x, y, k) => { const R = { x, y, w: bw, h: bh }; let p = k; if (x < sb.x + 2 || y < sb.y + 2 || x + bw > sb.x + sb.w - 2 || y + bh > sb.y + sb.h - 2) p += 400; for (const o of vbox) if (o.ci !== ci && o.show && overl(R, o, 3)) p += 90; if (overl(R, { x: v.x + v.w * .15, y: v.y + v.h * .1, w: v.w * .7, h: v.h * .78 }, 0)) p += 40; for (const o of tags) if (overl(R, o, 4)) p += 300; if (kb && overl(R, kb, 4)) p += 200; for (const o of extra) if (overl(R, o, 3)) p += 120; for (const b of uiR) if (overl(R, rectOf(b), 3)) p += 200; let rp = 0; for (const q of RPTS) if (q.x > x - 2 && q.x < x + bw + 2 && q.y > y - 2 && q.y < y + bh + 2) rp += 4; p += Math.min(30, rp); for (const o of SEAR) if (overl(R, o, 2)) p += 70; return p; };
  const [x, y, side] = cands.map((q, k) => [cost(q[0], q[1], k * 12), q]).sort((a, b) => a[0] - b[0])[0][1];
  return { ci, x, y, w: bw, h: bh, side, l1, l2, f1, f2, unl, freed, v }; };
const drawTag = (c, T) => { const { x, y, w: bw, h: bh, side, l1, l2, f1, f2, unl, freed, v } = T; c.save();
  /* a short leader line from the banner to its town */
  c.strokeStyle = 'rgba(62,42,22,.55)'; c.lineWidth = 1; c.beginPath(); if (side) { const ex = x > v.cx ? x : x + bw; c.moveTo(ex, y + bh / 2); c.lineTo(v.cx + (x > v.cx ? v.vs * .3 : -v.vs * .3), v.cy + v.vs * .05); } else if (y > v.cy) { c.moveTo(x + bw / 2, y); c.lineTo(v.cx, v.cy + v.vs * .22); } else { c.moveTo(x + bw / 2, y + bh); c.lineTo(v.cx, v.cy - v.vs * .4); } c.stroke();
  const n = 6; c.shadowColor = 'rgba(40,24,10,.3)'; c.shadowBlur = 3; c.shadowOffsetY = 1; c.fillStyle = 'rgba(244,232,200,.95)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + bw, y); c.lineTo(x + bw - n, y + bh / 2); c.lineTo(x + bw, y + bh); c.lineTo(x, y + bh); c.lineTo(x + n, y + bh / 2); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(62,42,22,.8)'; c.lineWidth = 1.1; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = unl ? '#2e1e0e' : '#4a3a2a'; c.font = `bold ${f1}px Cinzel,Georgia,serif`; c.fillText(l1, x + bw / 2, y + f1 + (l2 ? 3 : 2)); c.fillStyle = !unl ? '#5a4a3a' : freed ? '#2f5a1e' : '#3a2614'; c.font = `700 ${f2}px Inter,sans-serif`; if (l2) c.fillText(l2, x + bw / 2, y + bh - 5); c.restore(); };
/* ---------- tokens: small inked medallions ---------- */
const GLY = new Map();
const emojiInk = (ic, px) => { const key = ic + px; let g = GLY.get(key); if (g) return g; const d = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas'), n = Math.ceil(px * 1.5 * d); cv.width = cv.height = n; const x = cv.getContext('2d'); x.scale(d, d); x.font = `${px}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ic, px * .75, px * .8);
  try { const im = x.getImageData(0, 0, n, n), a = im.data; for (let i = 0; i < a.length; i += 4) { const gr = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) * .55; a[i] = gr * 1.05 + 20; a[i + 1] = gr * .9 + 12; a[i + 2] = gr * .7 + 4; } x.putImageData(im, 0, 0); } catch (e) { }
  if (GLY.size > 200) GLY.clear(); GLY.set(key, cv); return cv; };
/* ---------- town-view tokens ---------- */
const GOLDC = '#c8952a', TEALC = '#2f9e90', GREYC = '#8a8070';
const kindOf = i => i.big ? 'target' : i.col === '#4cc4b4' || /side job/i.test(i.label || '') ? 'job' : i.ic === '🔔' || i.ic === '★' ? 'quest' : 'other';
const CATG = { story: 'flag', shops: 'sack', jobs: 'horse', side: 'swords', home: 'house', travel: 'horse', stunt: 'ramp', coll: 'gem', obj: 'star' };
const IC_G = { '🍀': 'shoe', '📜': 'scroll', '⚒️': 'anvil', '⚒': 'anvil', '🛡️': 'shield', '⚖️': 'shield', '⛵': 'ship', '⛴️': 'ship', '⚓': 'ship', '🐴': 'horse', '🐎': 'horse', '🏇': 'horse', '🍲': 'pot', '🥖': 'bread', '🕯️': 'candle', '🗝️': 'key', '⚔️': 'swords', '💥': 'swords', '🏠': 'house', '🪵': 'ramp' };
const WORD = { sack: 'Shop', flag: 'Hall', gem: 'Find', ramp: 'Leap', scroll: 'Notice', anvil: 'Smith', horse: 'Ride', ship: 'Boat', shield: 'Watch', swords: 'Fight', house: 'Home', key: 'Hideout', shoe: 'Shoe', pot: 'Tavern', bread: 'Bakery', candle: 'Candles' };
const wordOf = i => i.cat === 'coll' && /page/i.test(i.label || '') ? 'Page' : i.cat === 'stunt' ? 'Leap' : i.cat === 'story' && /notice/i.test(i.label || '') ? 'Notice' : i.cat === 'story' ? 'Hall' : WORD[glyphOf(i)] || 'Place';
const glyphOf = i => { if (kindOf(i) === 'other') { if (i.cat === 'stunt') return 'ramp'; if (i.cat === 'story' && /notice/i.test(i.label || '')) return 'scroll'; if (i.cat === 'story') return 'flag'; if (IC_G[i.ic]) return IC_G[i.ic]; } const k = kindOf(i); if (k === 'target') return 'star'; if (k === 'quest') return 'bell'; if (k === 'job') return 'bell'; if (i.cat === 'story' && /notice/i.test(i.label || '')) return 'scroll'; if (i.ic === '⚒️' || i.ic === '⚒') return 'anvil'; if (i.ic === '🛡️' || i.ic === '⚖️') return 'shield'; if (i.ic === '⛵' || i.ic === '⛴️' || i.ic === '⚓') return 'ship'; return CATG[i.cat] || 'gem'; };
const ringOf = i => { const k = kindOf(i); return k === 'job' ? TEALC : k === 'other' ? GREYC : GOLDC; };
const token = (c, x, y, r, i, n, hi, t) => { const col = ringOf(i); c.save();
  if (i.big) { const gl = c.createRadialGradient(x, y, r * .6, x, y, r * 2.1); gl.addColorStop(0, 'rgba(255,214,110,.75)'); gl.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 2.1, 0, TAU); c.fill(); const k = (t * 1.1) % 1; c.strokeStyle = GOLDC; c.lineWidth = 3; c.globalAlpha = .9 * (1 - k); c.beginPath(); c.arc(x, y, r + 3 + k * 10, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  c.fillStyle = 'rgba(40,24,10,.3)'; c.beginPath(); c.arc(x + 1.5, y + 2, r, 0, TAU); c.fill();
  c.fillStyle = i.big ? '#e0a832' : '#f4e8c8'; c.strokeStyle = hi ? '#b8452a' : INK; c.lineWidth = hi ? 2.8 : 1.8; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = col; c.lineWidth = i.big ? 3 : 2.6; c.beginPath(); c.arc(x, y, r - 3.6, 0, TAU); c.stroke();
  c.translate(x, y); if (i.big) { c.fillStyle = '#fff4d0'; c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * Math.PI / 5, rr = q % 2 ? r * .3 : r * .7; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); } else G.kmArt.inkGlyph(c, glyphOf(i), r * .56); c.translate(-x, -y);
  if (n > 1) { const bx = x + r * .8, by = y - r * .72; c.fillStyle = '#f4e8c8'; c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.arc(bx, by, 8, 0, TAU); c.fill(); c.stroke(); c.fillStyle = INK; c.font = 'bold 11px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), bx, by + .5); }
  c.restore(); };
const scrollTag = (c, x, y, tx) => { c.save(); c.font = 'italic bold 12px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(tx).width + 10, h = 15; c.fillStyle = 'rgba(244,232,200,.96)'; c.strokeStyle = 'rgba(62,42,22,.75)'; c.lineWidth = 1;
  c.beginPath(); c.rect(x - w / 2, y, w, h); c.fill(); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * w / 2, y + h / 2, 2.5, h / 2, 0, 0, TAU); c.fill(); c.stroke(); }
  c.fillStyle = INK; c.fillText(tx, x, y + h / 2 + .5); c.restore(); };
/* the target's label: the next step, wrapped onto up to three short lines (never cut off) */
const targetLines = (c, i) => { const txt = String(i.label || '').replace(/^Next: /, '').replace(/^★ /, '').replace(/\s*\(.*?\)\s*$/, ''); c.save(); c.font = 'italic bold 12.5px Georgia,serif'; const words = txt.split(/\s+/), L = []; let cur = '';
  for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (c.measureText(nx).width > 150 && cur) { L.push(cur); cur = w; } else cur = nx; } if (cur) L.push(cur); const lines = L.slice(0, 3); if (L.length > 3) lines[2] += ' …';
  const w = Math.max(...lines.map(l => c.measureText(l).width)) + 16; c.restore(); return { lines, w, h: lines.length * 15 + 8 }; };
const drawTargetLines = (c, x, y, T) => { c.save(); c.fillStyle = 'rgba(246,234,200,.97)'; c.strokeStyle = GOLDC; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x - T.w / 2, y, T.w, T.h, 4); c.fill(); c.stroke(); c.font = 'italic bold 12.5px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; T.lines.forEach((l, k) => c.fillText(l, x, y + 11 + k * 15)); c.restore(); };
/* you: a small hooded figure in a red cloak, facing your way, with "You" under it */
const youFigure = (c, x, y, ang, t, dir) => { c.save(); c.fillStyle = 'rgba(255,240,200,.45)'; c.beginPath(); c.arc(x, y, 15 + Math.sin(t * 4) * 2, 0, TAU); c.fill();
  c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = '#b8452a'; c.beginPath(); c.moveTo(19, 0); c.lineTo(12, -4.5); c.lineTo(12, 4.5); c.closePath(); c.fill(); c.restore();
  c.fillStyle = 'rgba(40,24,10,.3)'; c.beginPath(); c.ellipse(x + 1.5, y + 9, 8, 3, 0, 0, TAU); c.fill();
  c.fillStyle = '#b8452a'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 8, y + 9); c.lineTo(x - 8, y + 9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#f2d8b0'; c.beginPath(); c.arc(x, y - 9, 4.6, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#7a2a1a'; c.beginPath(); c.arc(x, y - 10.5, 4.8, Math.PI, 0); c.fill();
  c.restore(); scrollTag(c, x, y + 12, dir === '←' || dir === '↑' ? dir + ' You' : dir ? 'You ' + dir : 'You'); };
const keyStrip = (c, K, a) => { c.save(); c.globalAlpha = a; c.fillStyle = 'rgba(244,232,200,.94)'; c.strokeStyle = 'rgba(62,42,22,.7)'; c.lineWidth = 1; c.beginPath(); c.roundRect(K.x, K.y, K.w, K.h, 5); c.fill(); c.stroke();
  c.font = 'bold 11.5px Inter,sans-serif'; c.textBaseline = 'middle'; let x = K.x + 8; const y = K.y + K.h / 2;
  for (const [col, tx, star] of [[GOLDC, 'next', 1], [GOLDC, 'quest'], [TEALC, 'job'], [GREYC, 'other']]) { if (x > K.x + K.w - 30) break; c.strokeStyle = col; c.lineWidth = 2.4; c.fillStyle = star ? '#f6dc8e' : '#f4e8c8'; c.beginPath(); c.arc(x + 6, y, 6, 0, TAU); c.fill(); c.stroke(); c.fillStyle = INK; c.fillText(tx, x + 15, y + .5); x += 22 + c.measureText(tx).width; }
  c.restore(); };
/* landmarks of a realm, from the game's own map: castle, cathedral, market, wharf, mill, Watch House, tavern */
const landmarksOf = ci => { const M = G.maps[ci]; if (!M || !M.t) return []; if (M._lm) return M._lm; const N = Math.round(Math.sqrt(M.t.length)), ts = TS, Wd = N * ts, t = M.t, L = [];
  const zoneOf = (x, y) => Math.min(2, (x / (Wd / 3)) | 0) + 3 * Math.min(1, (y / (Wd / 2)) | 0);
  const centroid = (z, kinds) => { let sx = 0, sy = 0, n = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (kinds.includes(t[y * N + x]) && zoneOf(x * ts, y * ts) === z) { sx += x; sy += y; n++; } return n ? [(sx / n + .5) * ts, (sy / n + .5) * ts] : null; };
  if (M.castle) L.push({ k: 'castle', x: M.castle.cx, y: M.castle.cy });
  if (M.cathedral) L.push({ k: 'cathedral', x: M.cathedral.cx, y: M.cathedral.cy });
  (M.DZ || []).forEach((d, z) => {
    if (/market|square|bazaar|fair/i.test(d.n)) { const f = (M.deco || []).find(o => o.k === 'fountain' && zoneOf(o.x, o.y) === z); const p = f ? [f.x, f.y] : centroid(z, [8]); if (p) L.push({ k: 'market', x: p[0], y: p[1] }); }
    if (/wharf|harbo|dock|quay|port|pier/i.test(d.n)) { const q = (M.docks || []).find(o => zoneOf(o.x, o.y) === z) || (M.docks || [])[0]; if (q) L.push({ k: 'wharf', x: q.x, y: q.y }); }
    if (d.farm) { const p = centroid(z, [10, 11]); if (p) L.push({ k: 'mill', x: p[0], y: p[1] }); } });
  if (ci === G.S.city) for (const i of (G.mapIcons ? G.mapIcons() : [])) { if (i.label === 'Watch house') L.push({ k: 'watch', x: i.x, y: i.y }); if (i.label === 'Tavern') L.push({ k: 'tavern', x: i.x, y: i.y }); }
  return (M._lm = L); };
/* which markers show: the target, main-quest steps and bells always; the rest when zoomed in or turned on in Filters */
const DEFCAT = { obj: 1, story: 1 };
const mainish = i => i.big || i.cat === 'obj' || i.ic === '🔔' || i.ic === '★' || /main quest/i.test(String(i.label) + ' ' + String(i.desc));
const shows = (i, zin) => { const f = filt[i.cat]; if (f === 0) return false; if (mainish(i)) return true; return f === 1 || zin; };
const draw = () => {
  raf = 0; if (!open) return; const c = ctx, t = performance.now() / 1000, S = G.S;
  for (const k of ['x', 'y', 'z']) cam[k] += (want[k] - cam[k]) * .2;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.fillStyle = '#2b1e12'; c.fillRect(0, 0, SW, SH);
  if (!BG) paintBG(); const o = toS(0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const RSs = RS * cam.z, mapA = Math.max(0, Math.min(1, (RSs - 150) / 100)), detail = mapA > .8, fk = fogKey();
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 18; c.fillStyle = '#ead9b0'; c.fillRect(o.x, o.y, KW * cam.z, KH * cam.z); c.restore(); c.drawImage(BG, o.x, o.y, KW * cam.z, KH * cam.z);
  /* the sharp copy of what is on screen (sheet and town plans), redrawn at the right resolution once the view settles */
  const detOK = DET && DET.lay === LAY && DET.fk === fk && Math.abs(cam.z / DET.z - 1) < .2 && (!DET.plans || mapA > .95);
  if (detOK) { const a = toS(DET.x0, DET.y0); c.drawImage(DET.cv, a.x, a.y, DET.w * cam.z, DET.h * cam.z); }
  const still = Math.abs(want.z / cam.z - 1) < .004 && hyp(want.x - cam.x, want.y - cam.y) * cam.z < .6;
  if (still && cam.z * DPR > BGS_SCALE * 1.15 && !detT && !(detOK && Math.abs(cam.z / DET.z - 1) < .01 && covers(DET))) detT = setTimeout(() => { detT = 0; if (open) try { makeDetail(); } catch (e) { } }, 70);
  const sb = sheetBox(), nameA = Math.max(0, Math.min(1, 1 - (RSs - 140) / 90)), uiR = uiRects(), kb = keyRect(nameA);
  /* 1. where each town sits, and its banner (placed before the names, so the names make room) */
  const vbox = [], tags = [], dragon = [];
  RPTS = (K.roadPaths || []).flatMap(r => r.P.filter((q, k) => k % 2 === 0).map(([x, y]) => toS(x, y)));
  SEAR = (G.kmArt.SPEC[LAY].seas || []).map(([tx, x, y, rot]) => { const q = toS(x, y), L = tx.length * 5.5; return rot ? { x: q.x - 9, y: q.y - L, w: 18, h: L * 2 } : { x: q.x - L, y: q.y - 9, w: L * 2, h: 18 }; });
  for (let ci = 0; ci < 5; ci++) { const r = rect(ci), A = toS(r.x, r.y), M = G.maps[ci], vis = seen(ci), cx = A.x + RSs / 2, cy = A.y + RSs / 2, showMap = vis && M && M.t && mapA > 0, vs = Math.max(52, Math.min(showMap ? 210 : 400, RSs * .85));
    vbox.push({ ci, cx, cy, vs, A, showMap, x: cx - vs * .5, y: cy - vs * .58, w: vs, h: vs * .86, show: !(showMap && mapA > .5) });
    if (ci === 4 && !realmStatus(4).dragon) dragon.push({ x: cx - vs * .68, y: cy - vs * .46, w: vs * 1.36, h: vs * .32 }); }
  const comp = (() => { const [x, y, r] = G.kmArt.SPEC[LAY].compass, a = toS(x - r * 1.2, y - r * 1.35), b = toS(x + r * 1.2, y + r * 1.1); return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }; })();
  if (nameA > .05 || RSs < 230) for (const v of vbox) { if (RSs >= 230 && hyp(v.cx - centerOf().cx, v.cy - centerOf().cy) < RSs * .6) continue; if (!v.show && RSs >= 230) continue; if (v.cx < -200 || v.cx > SW + 200 || v.cy < -200 || v.cy > SH + 200) continue; tags.push(placeTag(c, v.ci, v, vbox, tags, sb, uiR, kb, dragon.concat([comp]))); }
  /* 2. names, clear of the towns, banners, key, compass and dragon */
  const avoid = vbox.filter(v => v.show).map(v => ({ x: v.x, y: v.y, w: v.w, h: v.h })).concat(tags, dragon, [comp], kb ? [kb] : []);
  G.kmArt.names(c, LAY, toS, nameA, sb, avoid);
  for (const L of G.kingdomLayers) try { L(c, toS, cam.z); } catch (e) { }
  /* 3. towns: the vignette, or the town plan when zoomed in */
  for (const v of vbox) { const ci = v.ci, unl = S.unlocked.includes(ci), st = realmStatus(ci); if (v.cx < -RSs || v.cx > SW + RSs || v.cy < -RSs || v.cy > SH + RSs) continue;
    if (v.showMap && !(detOK && DET.plans)) { const pc = planLow(ci, G.maps[ci]); if (pc) { c.save(); c.globalAlpha = mapA; c.drawImage(pc, v.A.x, v.A.y, RSs, RSs); c.restore(); } }
    const lockZ = !unl ? Math.max(0, Math.min(1, (RSs - 200) / 80)) : 0, va = (v.showMap ? 1 - mapA : 1) * (1 - lockZ);
    if (lockZ > .02) G.kmArt.unexplored(c, v.cx, v.cy, RSs * .9, lockZ, ci);
    if (va > .02) { c.save(); c.globalAlpha = va; G.kmArt.city(c, ci, v.cx, v.cy, v.vs, { cur: ci === S.city, freed: S.cleared.includes(ci), locked: !unl, unseen: !seen(ci), dragon: st.dragon }, t); if (ci === 4 && !st.dragon) G.kmArt.nightglass(c, v.cx, v.cy + v.vs * .25, v.vs, t); c.restore(); } }
  for (const T of tags) drawTag(c, T);
  if (kb) drawKey(c, kb, nameA);
  /* 4. inside a realm: landmarks, district names, the few tokens that matter, and you; one placer keeps them apart */
  icons = []; const p = G.P[0];
  const cr = rect(S.city), cA = toS(cr.x, cr.y), cv0 = view(), onScr = cA.x < cv0.x0 + cv0.w && cA.x + RSs > cv0.x0 && cA.y < cv0.y0 + cv0.h && cA.y + RSs > cv0.y0;
  if (RSs > 150 && G.M && p && onScr) { const ci = S.city, r = rect(ci), A = toS(r.x, r.y), sc = RSs / W, v = view();
    if (G.drawRouteBig) { c.save(); c.beginPath(); c.rect(A.x, A.y, RSs, RSs); c.clip(); c.translate(A.x, A.y); c.scale(.5, .5); try { G.drawRouteBig(c, sc * 2); } catch (e) { } c.restore(); }
    const SAFE = 12, VR = { x: Math.max(v.x0, A.x) + 6, y: Math.max(v.y0, A.y) + 6, w: 0, h: 0 }; VR.w = Math.min(v.x0 + v.w, A.x + RSs) - 6 - VR.x; VR.h = Math.min(v.y0 + v.h, A.y + RSs) - 6 - VR.y;
    const inVR = R => R.x >= VR.x && R.y >= VR.y && R.x + R.w <= VR.x + VR.w && R.y + R.h <= VR.y + VR.h;
    const placed = uiR.map(b => ({ x: b.left - SAFE, y: b.top - SAFE, w: b.width + SAFE * 2, h: b.height + SAFE * 2, ui: 1 })), P0 = { x: A.x + p.x * sc, y: A.y + p.y * sc };
    const free = (R, m, tok, big) => !placed.some(o => !(tok && o.lm) && !(big && o.label) && overl(R, o, m || 0));
    const YP = { x: P0.x, y: P0.y, dir: '' }; { const ins = R => R.x > VR.x + 18 && R.x < VR.x + VR.w - 18 && R.y > VR.y + 22 && R.y < VR.y + VR.h - 34; let k = 0;
      if (!ins(YP)) { YP.dir = P0.x < VR.x + 18 ? '←' : P0.x > VR.x + VR.w - 18 ? '→' : P0.y < VR.y + 22 ? '↑' : '↓'; YP.x = Math.max(VR.x + 22, Math.min(VR.x + VR.w - 22, YP.x)); YP.y = Math.max(VR.y + 26, Math.min(VR.y + VR.h - 38, YP.y)); }
      for (const b of uiR) { const B = { x: b.left - 22, y: b.top - 26, w: b.width + 44, h: b.height + 62 }; if (YP.x > B.x && YP.x < B.x + B.w && YP.y > B.y && YP.y < B.y + B.h) { const L = YP.x - B.x, Rr = B.x + B.w - YP.x, T = YP.y - B.y, Bo = B.y + B.h - YP.y, m = Math.min(L, Rr, T, Bo); if (m === L) { YP.x = B.x; YP.dir = YP.dir || '→'; } else if (m === Rr) { YP.x = B.x + B.w; YP.dir = YP.dir || '←'; } else if (m === T) { YP.y = B.y; YP.dir = YP.dir || '↓'; } else { YP.y = B.y + B.h; YP.dir = YP.dir || '↑'; } } } }
    const youR = { x: YP.x - 20, y: YP.y - 22, w: 40, h: 54, you: 1 }; placed.push(youR);
    /* the little key strip: what the ring colours mean */
    if (detail) {
      const lz = Math.max(34, Math.min(78, RSs * .1)), marks = (G.kmArt.townMarks ? G.kmArt.townMarks(G.maps[ci]) : []).concat(landmarksOf(ci).filter(L => L.k === 'watch' || L.k === 'tavern'));
      for (const L of marks) { let x = A.x + L.x * sc, y = A.y + L.y * sc; const sz = L.k === 'castle' || L.k === 'cathedral' ? lz * 1.25 : lz; if (x < VR.x - sz || x > VR.x + VR.w + sz || y < VR.y - sz || y > VR.y + VR.h + sz * 1.5) continue; x = Math.max(VR.x + sz * .56, Math.min(VR.x + VR.w - sz * .56, x)); y = Math.max(VR.y + sz * 1.31, Math.min(VR.y + VR.h - sz * .11, y)); const R = { x: x - sz * .55, y: y - sz * 1.3, w: sz * 1.1, h: sz * 1.4 }; if (!inVR(R) || placed.some(o => o.ui && overl(R, o, 0))) continue; c.save(); c.globalAlpha = mapA; G.kmArt.landmark(c, L.k, x, y, sz); c.restore(); R.lm = 1; placed.push(R); }
      const Mz = G.maps[ci]; (Mz && Mz.DZ || G.city.districts || []).forEach((d, z) => { const sn = zoneSeen(ci, z), txt = d.n, f = RSs > 420 ? 16 : 14; c.font = `italic ${sn ? 'bold ' : ''}${f}px Georgia,serif`; const w = c.measureText(txt).width + 10, h = f + 6;
        const zx = A.x + ((z % 3) + .5) * RSs / 3, zy = A.y + (z / 3 | 0) * RSs / 2, zh = RSs / 2; if (zx < VR.x || zx > VR.x + VR.w || zy + zh * .7 < VR.y || zy > VR.y + VR.h) return;
        let best = null; for (const [dx, dy] of [[0, .14], [0, .24], [0, .34], [-.25, .2], [.25, .2], [0, .46], [0, .6], [0, .74], [-.25, .5], [.25, .5]]) { let x = zx + dx * RSs / 3 - w / 2, y = Math.max(zy + dy * zh, VR.y + 2); x = Math.max(VR.x, Math.min(VR.x + VR.w - w, x)); const R = { x, y, w, h }; if (inVR(R) && free(R, 3)) { best = R; break; } }
        if (!best) return; best.label = 1; placed.push(best); NAMEQ.push(() => { if (best.dead) return; c.save(); c.globalAlpha = mapA; c.font = `italic ${sn ? 'bold ' : ''}${f}px Georgia,serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(243,232,204,.95)'; c.lineWidth = 4; c.strokeText(txt, best.x + w / 2, best.y + h / 2); c.fillStyle = sn ? '#3a2614' : 'rgba(104,94,84,.85)'; c.fillText(txt, best.x + w / 2, best.y + h / 2); c.restore(); }); }); }
    /* tokens: the target, quests and jobs; the rest only when asked for (Filters) or zoomed in further, never more than 12 */
    const zin = RSs > RS * fitR() * 1.9, all = (G.mapIcons ? G.mapIcons() : []).filter(i => filt[i.cat] !== 0);
    if (!all.some(i => i.big) && fon('obj') && G.navTarget) { const n = G.navTarget(p); if (n) all.push({ cat: 'obj', x: n.x, y: n.y, ic: '🎯', label: 'Next: ' + String((G.objInfo && G.objInfo(p) || {}).txt || n.label || '').replace(/^★ /, ''), desc: 'The quest line at the top says the same. Show me points the arrow here.', big: 1, col: n.col }); }
    const core = all.filter(i => kindOf(i) !== 'other'), extra = all.filter(i => kindOf(i) === 'other' && (zin || filt[i.cat] === 1));
    const cands = []; for (const i of core.concat(extra)) { let x = A.x + i.x * sc, y = A.y + i.y * sc; x = Math.max(A.x + 18, Math.min(A.x + RSs - 18, x)); y = Math.max(A.y + 18, Math.min(A.y + RSs - 18, y)); if (x < VR.x || y < VR.y || x > VR.x + VR.w || y > VR.y + VR.h) continue; cands.push(Object.assign({ ax: x, ay: y }, i)); }
    const pri = i => i.big ? 4 : kindOf(i) === 'quest' ? 3 : kindOf(i) === 'job' ? 2 : 0, cc = centerOf();
    cands.sort((a, b) => pri(b) - pri(a) || hyp(a.ax - cc.cx, a.ay - cc.cy) - hyp(b.ax - cc.cx, b.ay - cc.cy));
    const groups = []; for (const i of cands) { if (i.big) { groups.push([i]); continue; } const CR = RSs < 520 ? 50 : 34, g = groups.find(g => !g[0].big && hyp(g[0].ax - i.ax, g[0].ay - i.ay) < CR); if (g) g.push(i); else if (groups.length < 12) groups.push([i]); else { const n = groups.filter(g => !g[0].big).sort((a, b) => hyp(a[0].ax - i.ax, a[0].ay - i.ay) - hyp(b[0].ax - i.ax, b[0].ay - i.ay))[0]; if (n) n.push(i); } }
    const lineClear = (x0, y0, x1, y1, big) => { for (let k = 1; k < 10; k++) { const x = x0 + (x1 - x0) * k / 10, y = y0 + (y1 - y0) * k / 10; if (placed.some(o => ((o.label && !big) || o.ui || (o.you && !big) || o.tok) && x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h)) return false; } return true; };
    const TOK = [];
    for (const g of groups) { const i = g[0], kd = kindOf(i), r = i.big ? 19 : 15, lab = g.length > 1 ? g.length + ' here' : i.big ? 'next' : kd === 'quest' || kd === 'job' ? kd : zin ? wordOf(i) : '', tl = null, pad = i.big ? 10 : 3, below = lab ? 18 : 0;
      const hw = Math.max(r + pad, lab ? lab.length * 3.6 + 10 : 0), box = (x, y) => ({ x: x - hw, y: y - r - pad, w: hw * 2, h: (r + pad) * 2 + below });
      let at = null; for (const loose of [0, 1]) { if (at) break; for (const [d, k] of [[0, 0]].concat((i.big ? [30, 50, 75, 100, 130, 165, 200, 240] : loose ? [70, 90, 115, 140] : [26, 40, 56, 76, 100]).flatMap(d => [0, 1, 2, 3, 4, 5, 6, 7].map(k => [d, k])))) { const x = g[0].ax + Math.cos(k * Math.PI / 4 - Math.PI / 2) * d, y = g[0].ay + Math.sin(k * Math.PI / 4 - Math.PI / 2) * d, B = box(x, y); if (inVR(B) && free(B, 2, loose, i.big) && (!d || lineClear(g[0].ax, g[0].ay, x, y, i.big))) { at = [x, y, B]; break; } } }
      if (!at) { if (!i.big) { const near = TOK.filter(q => !q.i.big).sort((a, b) => hyp(a.x - g[0].ax, a.y - g[0].ay) - hyp(b.x - g[0].ax, b.y - g[0].ay))[0]; if (near) { near.g.push(...g); near.lab = near.g.length + ' here'; continue; } continue; } const x = Math.max(VR.x + hw + 2, Math.min(VR.x + VR.w - hw - 2, g[0].ax)), y = Math.max(VR.y + r + 4, Math.min(VR.y + VR.h - r - 4 - below, g[0].ay)); at = [x, y, box(x, y)]; }
      at[2].tok = 1; if (i.big) for (const o of placed) if (o.label && overl(o, at[2], 2)) o.dead = 1; placed.push(at[2]); TOK.push({ g, i, r, x: at[0], y: at[1], ax: g[0].ax, ay: g[0].ay, lab, tl, kd }); }
    for (const f of NAMEQ) f(); NAMEQ.length = 0;
    /* a moved token keeps a short line to a dot on its real spot */
    for (const q of TOK) if (hyp(q.x - q.ax, q.y - q.ay) > 6) { const d = hyp(q.x - q.ax, q.y - q.ay); c.save(); c.strokeStyle = 'rgba(62,42,22,.8)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(q.ax, q.ay); c.lineTo(q.x - (q.x - q.ax) / d * q.r, q.y - (q.y - q.ay) / d * q.r); c.stroke(); c.fillStyle = '#f4e8c8'; c.beginPath(); c.arc(q.ax, q.ay, 4.2, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(q.ax, q.ay, 2.6, 0, TAU); c.fill(); c.restore(); }
    for (const q of TOK.slice().reverse()) { const hi = sel && q.g.some(m => m.label === sel.label && m.x === sel.x); token(c, q.x, q.y, q.r, q.i, q.g.length, hi, t); if (q.lab) scrollTag(c, q.x, q.y + q.r + 2, q.lab); if (q.tl) drawTargetLines(c, q.x, q.y + q.r + 4, q.tl);
      if (q.g.length > 1) icons.push({ sx: q.x, sy: q.y, group: q.g, label: q.g.length + ' places', x: q.i.x, y: q.i.y }); else icons.push(Object.assign({}, q.i, { sx: q.x, sy: q.y })); }
    youFigure(c, YP.x, YP.y, p.ang, t, YP.dir);
    NEXT_TXT = (TOK.find(q => q.i.big) || {}).i; NEXT_TXT = NEXT_TXT ? String(NEXT_TXT.label || '').replace(/^Next: /, '').replace(/^★ /, '') : '';
  }
  /* title */
  const ttl = $('kmTitle'), f = focus >= 0 && cam.z > fitR() * .6 ? focus : -1, land = SW > SH && SH < 500, lockedF = f >= 0 && !S.unlocked.includes(f);
  const tx = f < 0 ? '🗺 The Kingdom · ★ ' + NAP.main(S).done + ' of 25<small>' + S.cleared.length + ' of 5 realms freed · tap a realm' + (land ? '' : ' to zoom in') + '</small>'
    : lockedF ? '🔒 ' + esc(D.CITIES[f].n) + ' is locked<small>' + esc(lockLine(f)) + '</small>'
    : '🗺 ' + D.CITIES[f].n + (!S.cleared.includes(f) ? ' <span class="kmg">🪙 ' + esc(realmStatus(f).t) + '</span>' : '') + '<small>' + (f === S.city && NEXT_TXT ? '<b style="color:#6a4410">★ Next:</b> ' + esc(NEXT_TXT) : esc(realmStatus(f).d)) + '</small>';
  if (ttl._t !== tx) { ttl._t = tx; ttl.innerHTML = tx; }
  const gk = lockedF ? '➜ Go to ' + D.CITIES[S.city].n : ''; if (goBtn._t !== gk) { goBtn._t = gk; goBtn.textContent = gk; goBtn.style.display = gk ? '' : 'none'; }
  if (lockedF) { const q = toS(K.pos[f][0], K.pos[f][1]), vv = view(), gx = Math.round(Math.max(vv.x0 + 110, Math.min(vv.x0 + vv.w - 110, q.x))), gy = Math.round(Math.max(vv.y0 + 10, Math.min(vv.y0 + vv.h - 56, q.y + RS * cam.z * .9 * .5 * .4))); if (goBtn._p !== gx + ',' + gy) { goBtn._p = gx + ',' + gy; goBtn.style.left = gx + 'px'; goBtn.style.top = gy + 'px'; goBtn.style.bottom = 'auto'; } } $('kmKing').style.display = cam.z > fitK() * 1.6 ? '' : 'none';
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
    [{ t: '🔍 Zoom in', fn: () => { hideCard(); zoomRealm(ci); } }].concat(!here && S.unlocked.includes(ci) ? [{ t: '✈ Travel here', fn: () => { if (G.travelTo) { closeMap(); G.travelTo(ci); } else showMe(G.hwy, 'The King\'s Road to ' + C.n, '#f0c040'); } }] : []).concat([{ t: 'Close', n: 1, fn: hideCard }]));
  G.onKingdomPlace && G.onKingdomPlace(ci); };
const waypointCard = (x, y) => { const d = G.districtAt && G.districtAt(x, y), p = G.P[0]; showCard(`<div class="row2"><span class="ic">📍</span><span style="flex:1"><b>Waypoint${d ? ' · ' + esc(d.n) : ''}</b> · ${M5(hyp(x - p.x, y - p.y))} m</span></div>`, [{ t: '➜ Set waypoint', fn: () => showMe({ x, y }, 'Waypoint' + (d ? ' · ' + d.n : ''), '#7ec4e0') }, { t: 'Close', n: 1, fn: hideCard }]); };
const filters = () => { hideCard(); if (drawer.style.display === 'block' && drawer._k === 'f') { drawer.style.display = 'none'; return; } drawer._k = 'f';
  drawer.innerHTML = '<h4>Show on the map</h4>' + Object.keys(CATS).map(k => `<label><input type="checkbox" data-c="${k}" ${filt[k] === 1 || (filt[k] !== 0 && DEFCAT[k]) ? 'checked' : ''}> ${CATS[k][0]} ${esc(CATS[k][1])}${DEFCAT[k] ? '' : ' <small style="color:#6a5440">(off: shown when zoomed in)</small>'}</label>`).join('') + '<div style="margin-top:10px"><button class="go" id="kmFD">Done</button></div>';
  drawer.style.display = 'block'; drawer.querySelectorAll('[data-c]').forEach(e => e.onchange = () => { filt[e.dataset.c] = e.checked ? 1 : 0; try { localStorage.setItem('lanternmoor.kmapFilt', JSON.stringify(filt)); } catch (x) { } }); $('kmFD').onclick = () => { drawer.style.display = 'none'; }; };
const LEG = [['🎯', 'Your quest target, and the dotted line to it'], ['★', 'Main quest notice (gold)'], ['★', 'The glowing gold star ("next"): where to go next. The step is written at the top'], ['🔔', 'Bell tokens: "quest" (gold ring, story) or "job" (teal ring, a quick paid job)'], ['⚪', 'Ring colours: gold = quest, teal = job, grey = other places (shops, halls, finds, leaps: shown in Filters or when you zoom in, with a one-word name)'], ['②', "'2 here': several places close together. Tap to list them, or zoom in"], ['🧍', 'You: the little figure in the red cloak'], ['🏰', 'Small pictures: the castle, cathedral, market, wharf, mill, Watch House and tavern'], ['☰', 'Shops, halls and the rest show when you zoom in (or turn them on in Filters)'], ['👑', 'A group\'s post or hall (its crest)'], ['🛒', 'Shops: 🥖 🕯️ 🌿 ⚒️ 🍲 🎨'], ['⚖️', 'The Watch impound yard'], ['🗝', 'Your secret hideout (once found)'], ['🏠', 'Your hideout and stable'], ['🐎', 'Travel: Coaching Inn, ferry, King\'s Road'], ['✎', 'District names in faint pencil, drawn paler: not visited yet. A faint pencil town on the kingdom map: not visited yet'], ['🔒', 'A realm that isn\'t open yet (grey, with a red wax seal)'], ['🏳', 'Banners and lantern glow: a freed realm'], ['🐉✓', 'Its dragon is beaten (a crossed-out dragon)'], ['═', 'The King\'s Road, with milestones and bridges'], ['⛵', 'Coastal ferry (dashed, over the sea)'], ['🦅', 'Griffin flights from where you are (dotted)'], ['🛤', 'The King\'s Road ring, the town wall and its gates (zoomed in)']];
/* Dec 18, 2026 (suggestion #13, "add a legend for what the icons mean"): the legend draws the map's own symbols (the
   same medallions, star, figure, landmarks and lines as the map), so each one can be matched by eye, not an emoji
   that looks nothing like it. Two parts: the town map, then the kingdom map. */
const LEGT = [
  ['next', 'Next: where to go now. The step is written in the top bar'],
  ['quest', 'Gold ring: quests (the ★ main quest\'s giver and the clan story bells)'],
  ['job', 'Teal ring: side quests and paid jobs'],
  ['other', 'Grey ring: other places: shops, halls, finds. Zoom in or use Filters'],
  ['many', 'Several places together: tap to list them'],
  ['you', 'You, facing the way you are going'],
  ['route', 'The way to your target, along the roads'],
  ['lm', 'Landmarks: castle, cathedral, market, wharf, mill, Watch House, tavern'],
  ['hall', 'A group\'s banner post or hall: jobs and gear'],
  ['home', 'Your hideout: stable, bed (save), Grand Quest Map'],
  ['boat', 'Boats, piers and the ferry'] ];
const LEGK = [
  ['road', 'The King\'s Road between the realms'],
  ['sea', 'Coastal ferry (over the sea)'],
  ['fly', 'Griffin flights'],
  ['lock', 'Not open yet: a red wax seal'],
  ['free', 'Freed realm: banners and lantern glow'],
  ['pencil', 'Not visited yet: drawn in faint pencil'] ];
const legIcon = (c, k, t) => { const x = 24, y = 24;
  const tok = (i, n) => token(c, x, y, 15, i, n || 1, 0, t);
  if (k === 'next') return tok({ big: 1, ic: '★' });
  if (k === 'quest') return tok({ ic: '🔔', cat: 'story' });
  if (k === 'job') return tok({ ic: '🔔', col: '#4cc4b4' });
  if (k === 'other') return tok({ ic: '🥖', cat: 'shops' });
  if (k === 'many') return tok({ ic: '🔔', cat: 'story' }, 3);
  if (k === 'you') return youFigure(c, x, y - 6, -.6, t);
  if (k === 'hall') return tok({ ic: '👑', cat: 'story', label: 'hall' });
  if (k === 'home') return tok({ ic: '🏠', cat: 'home' });
  if (k === 'boat') return tok({ ic: '⚓', cat: 'travel' });
  if (k === 'lm') return G.kmArt.landmark(c, 'castle', x, y + 6, 34);
  c.save(); c.lineCap = 'round';
  if (k === 'route') { c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(4, 36); c.lineTo(44, 12); c.stroke(); c.strokeStyle = GOLDC; c.lineWidth = 3.4; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(4, 36); c.lineTo(44, 12); c.stroke(); }
  if (k === 'road') { c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(4, 32); c.quadraticCurveTo(24, 10, 44, 20); c.stroke(); c.strokeStyle = '#efe2c0'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(62,42,22,.6)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.stroke(); }
  if (k === 'sea') { c.fillStyle = '#a9c8cf'; c.fillRect(2, 8, 44, 32); c.strokeStyle = INK; c.lineWidth = 1.6; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(4, 34); c.quadraticCurveTo(24, 14, 44, 24); c.stroke(); }
  if (k === 'fly') { c.strokeStyle = '#8a5410'; c.lineWidth = 2; c.setLineDash([1.5, 5]); c.beginPath(); c.moveTo(4, 38); c.quadraticCurveTo(24, -4, 44, 30); c.stroke(); }
  if (k === 'lock') { c.fillStyle = '#a8282a'; c.beginPath(); for (let q = 0; q < 14; q++) { const a = q / 14 * TAU, rr = q % 2 ? 13 : 15; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); c.strokeStyle = '#5a1012'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 8.5, 0, TAU); c.stroke(); c.fillStyle = '#f0c8a8'; c.font = 'bold 11px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('L', x, y + 1); }
  if (k === 'free') { G.kmArt.landmark(c, 'castle', x, y + 8, 30); c.fillStyle = '#b8452a'; c.fillRect(x + 6, y - 18, 10, 6); c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 6, y - 18); c.lineTo(x + 6, y - 6); c.stroke(); const g = c.createRadialGradient(x, y, 2, x, y, 22); g.addColorStop(0, 'rgba(255,214,110,.5)'); g.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 48, 48); }
  if (k === 'pencil') { c.globalAlpha = .45; G.kmArt.landmark(c, 'castle', x, y + 6, 32); c.globalAlpha = 1; c.fillStyle = 'rgba(62,42,22,.7)'; c.font = 'bold 16px Georgia,serif'; c.textAlign = 'center'; c.fillText('?', x + 14, y - 8); }
  c.restore(); };
const legend = () => { hideCard(); if (drawer.style.display === 'block' && drawer._k === 'l') { drawer.style.display = 'none'; return; } drawer._k = 'l';
  const rows = L => L.map(([k, txt]) => `<canvas width="96" height="96" data-lg="${k}"></canvas><span>${esc(txt)}</span>`).join('');
  drawer.innerHTML = '<h4>Legend: the town map</h4><div class="lg lg2">' + rows(LEGT) + '</div><h4 style="margin-top:12px">The kingdom map</h4><div class="lg lg2">' + rows(LEGK) + '</div><div style="margin-top:10px"><button class="go" id="kmLD">Close</button></div>';
  drawer.style.display = 'block'; const t = performance.now() / 1000;
  drawer.querySelectorAll('canvas[data-lg]').forEach(cv2 => { const c = cv2.getContext('2d'); c.scale(2, 2); try { legIcon(c, cv2.dataset.lg, t); } catch (e) { /* a symbol that can't draw leaves its row as text */ } });
  $('kmLD').onclick = () => { drawer.style.display = 'none'; }; };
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
  let b = null, bd = 26; for (const i of icons) { const d = hyp(i.sx - sx, i.sy - sy); if (d < bd) { bd = d; b = i; } }
  if (b && b.group) { /* a group of markers: zoom in to spread them out, or list them when fully zoomed in */
    if (want.z < zmax() * .7) { const k = toK(b.sx, b.sy); goTo(k.x, k.y, want.z * 2.2); }
    showCard(`<b>${b.group.length} here</b><p>Tap one to see what it is, or zoom in to spread them out.</p>`, b.group.slice(0, 6).map(i => ({ t: i.ic + ' ' + esc(String(i.label).replace(/^★ /, '').slice(0, 28)), n: 1, fn: () => markerCard(i) })).concat([{ t: 'Close', n: 1, fn: hideCard }])); return; }
  if (b) { markerCard(b); return; }
  const k = toK(sx, sy), ci = realmAt(k.x, k.y);
  if (ci < 0) { hideCard(); return; }
  const RSs = RS * cam.z, r = rect(ci), inside = k.x > r.x && k.x < r.x + r.w && k.y > r.y && k.y < r.y + r.h;
  if (RSs < 330 || ci !== G.S.city || !inside) { hideCard(); if (RSs < 330) zoomRealm(ci); realmCard(ci); return; }
  const w = K2W(ci, k.x, k.y); waypointCard(w.x, w.y); };
G.mapTap = tap;
/* ---------- open and close ---------- */
const closeMap = () => { if (!open) return; open = false; el.style.display = 'none'; G.paused = false; hideCard(); drawer.style.display = 'none'; if (raf) cancelAnimationFrame(raf); raf = 0; G.clearKP && G.clearKP(); };
const openMap = (how) => { if (!G.S || !G.M) return; if (ui.isOpen()) ui.close(); resize(); DET = null; open = true; el.style.display = 'block'; G.paused = true; hideCard(); drawer.style.display = 'none';
  if (how === 'kingdom') zoomKingdom(true); else zoomRealm(G.S.city, true);
  if (!raf) raf = requestAnimationFrame(draw); };
G.kingdomMap = { detail: () => DET && { z: DET.z, plans: DET.plans }, open: openMap, close: closeMap, isOpen: () => open, zoomRealm, zoomKingdom, cam, want, icons: () => icons, toS, W2K, frame: () => { if (open) { if (raf) cancelAnimationFrame(raf); draw(); } } };
ui.bigMap = () => { if (open) closeMap(); else openMap(); };
const _io = ui.isOpen; ui.isOpen = () => open || _io();
const _cl = ui.close; ui.close = () => { if (open) { closeMap(); if (!_io()) return; } _cl(); };
addEventListener('keydown', e => { if (!open) return; if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); closeMap(); } if (e.code === 'Equal' || e.code === 'NumpadAdd') goTo(want.x, want.y, want.z * 1.5); if (e.code === 'Minus' || e.code === 'NumpadSubtract') goTo(want.x, want.y, want.z / 1.5); }, true);
addEventListener('resize', () => { if (open) resize(); });
const btn = (id, fn) => $(id).onclick = e => { e.stopPropagation(); G.audio(); fn(); };
btn('kmGo', () => { hideCard(); zoomRealm(G.S.city); });
btn('kmX', closeMap); btn('kmIn', () => goTo(want.x, want.y, want.z * 1.6)); btn('kmOut', () => goTo(want.x, want.y, want.z / 1.6));
btn('kmFit', () => { const k = { x: want.x, y: want.y }, ci = realmAt(k.x, k.y); if (want.z > fitK() * 1.6 && ci >= 0) zoomRealm(ci); else zoomKingdom(); });
btn('kmKing', () => { hideCard(); zoomKingdom(); }); btn('kmFil', filters); btn('kmLeg', legend);
btn('kmNear', () => { closeMap(); G.goNearestJob && G.goNearestJob(); });
btn('kmMe', () => { const p = G.P[0]; if (!p) return; const k = W2K(G.S.city, p.x, p.y); focus = G.S.city; goTo(k.x, k.y, Math.max(want.z, fitR() * 1.5)); });
})();
