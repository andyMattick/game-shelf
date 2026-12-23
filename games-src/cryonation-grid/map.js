/* CryoNation: the planet seen from above (Andy, Dec 19, 2026: "the bite of cryo should be top down on the planet
 * watching your people go to and from and sending them to work"). The showpiece screen of the Colony game.
 *
 * Art direction (brief 12):
 *   Looks like: an expedition surveyor's chart of a polar base at dusk, seen from straight above, the kind of inked
 *     plate in an illustrated atlas of Antarctic stations: blue-white ice with pressure ridges, crevasses and wind-carved
 *     sastrugi, packed-snow trails with sled tracks, and the colony a warm ring of lit domes around the cryo vault.
 *   Signature details: the vault's four lit rings in the faction colours; sodium-orange light pooling on the snow round
 *     every dome, lamp post and work site; the Hole as a terraced open pit whose spiral ramp and lamp rings open level by
 *     level as the laser drills (undrilled levels lie under an ice lid); steam off the vents; glints on the mirror field;
 *     the wreck's split hull half drifted over; violet Aether haze creeping across the ice as the gauge climbs; a compass
 *     rose, scale bar and inked double border. Colonists are little figures you can tell apart by shape: miners in hoods,
 *     engineers in yellow hard hats with a tool case, soldiers square-shouldered in helmets with a rifle.
 *   Cheap would be: flat circles with text, grey straight lines for paths, neon outlines, emoji as art, an empty field.
 *
 * Pure presentation: it reads a frame description built by colony-ui.js and never touches the game state. World units:
 * a 1500 x 1000 chart. The static ground is painted once per (size, Hole depth, glassed sites) into an offscreen canvas;
 * lights, haze, steam, buildings, effects and people are drawn on top each frame. */
(function (G) {
  'use strict';
  const M = G.ColonyMap = {};
  const W = M.W = 1500, H = M.H = 1000;
  const TAU = Math.PI * 2;
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  M.hash = hash;
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- where everything is ----------
  const C0 = { x: 760, y: 540 }, BASE_R = 150;
  const SITES = {
    colony:    { x: C0.x, y: C0.y, r: BASE_R, label: 'Colony', kind: 'colony' },
    wreck:     { x: 300, y: 262, r: 100, label: 'The Wreck', kind: 'mission' },
    salvage:   { x: 505, y: 372, r: 58, label: 'Scrapfield', kind: 'mission' },
    training:  { x: 830, y: 238, r: 60, label: 'Old Camp', kind: 'mission' },
    heliostat: { x: 1088, y: 262, r: 92, label: 'Mirror Field', kind: 'mission' },
    spire:     { x: 1388, y: 470, r: 56, label: 'The Spire', kind: 'mission' },
    caves:     { x: 172, y: 610, r: 86, label: 'Ice Caves', kind: 'mission' },
    food:      { x: 470, y: 742, r: 72, label: 'Farm Dome', kind: 'mission' },
    vents:     { x: 770, y: 878, r: 80, label: 'Vents', kind: 'mission' },
    hole:      { x: 1132, y: 730, r: 176, label: 'The Hole', kind: 'hole' }
  };
  M.SITES = SITES;
  const HOLE = SITES.hole, LV = 23; // terrace width per level
  const ringOut = i => HOLE.r - (i - 1) * LV; // outer radius of level i's terrace
  M.ringOut = ringOut;
  const levelAng = i => -2.55 + i * 1.02;
  function holeSpot(i) { const a = levelAng(i), r = ringOut(i) - LV * 0.5; return { x: HOLE.x + Math.cos(a) * r, y: HOLE.y + Math.sin(a) * r * 0.92 }; }
  for (let i = 1; i <= 6; i++) { const p = holeSpot(i); SITES['hole' + i] = { x: p.x, y: p.y, r: 22, label: 'Level ' + i, kind: 'level', level: i }; }
  // inside the colony
  const polar = (a, r) => ({ x: C0.x + Math.cos(a) * r, y: C0.y + Math.sin(a) * r });
  const deg = d => d * Math.PI / 180;
  const QUARTERS = { zenith: polar(deg(208), 118), dusk: polar(deg(332), 118), verdant: polar(deg(152), 118), forge: polar(deg(28), 118) };
  M.QUARTERS = QUARTERS;
  const SPOTS = { vault: { x: C0.x, y: C0.y }, plaza: { x: C0.x, y: C0.y + 42 }, hospital: polar(deg(90), 120), garrison: polar(deg(270), 120) };
  M.SPOTS = SPOTS;
  M.domePos = i => { if (i < 12) { const a = deg(-90 + 15 + i * (360 / 12)); return polar(a, 78); } const a = deg(-90 + (i - 12) * (360 / 8)); return polar(a, 50); };

  // trails: from the colony's edge out to each site, a gentle curve; the Hole's ramp spirals down to each level
  const ROADS = {};
  const BEND = { wreck: 0.18, salvage: -0.1, training: 0.12, heliostat: -0.14, spire: 0.1, caves: -0.16, food: 0.12, vents: -0.1, hole: 0.08 };
  for (const k of Object.keys(BEND)) {
    const s = SITES[k], dx = s.x - C0.x, dy = s.y - C0.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    const a = { x: C0.x + ux * (BASE_R - 6), y: C0.y + uy * (BASE_R - 6) };
    const stop = k === 'hole' ? s.r + 4 : s.r * 0.55;
    const b = { x: s.x - ux * stop, y: s.y - uy * stop };
    const m = { x: (a.x + b.x) / 2 - uy * d * BEND[k], y: (a.y + b.y) / 2 + ux * d * BEND[k] };
    const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * m.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * m.y + t * t * b.y }); }
    ROADS[k] = pts;
  }
  const RIM_A = Math.atan2(ROADS.hole[ROADS.hole.length - 1].y - HOLE.y, ROADS.hole[ROADS.hole.length - 1].x - HOLE.x);
  // the ramp: from the rim, round and down; level i is reached after i steps of the spiral
  function rampTo(level) {
    const pts = [], a0 = RIM_A, a1 = levelAng(level);
    let da = a1 - a0; while (da < 0.3) da += TAU; // always wind the same way
    const steps = Math.max(4, Math.round(da / 0.25));
    for (let i = 1; i <= steps; i++) { const t = i / steps, r = lerp(HOLE.r - 4, ringOut(level) - LV * 0.5, t); const a = a0 + da * t; pts.push({ x: HOLE.x + Math.cos(a) * r, y: HOLE.y + Math.sin(a) * r * 0.92 }); }
    return pts;
  }
  M.road = k => ROADS[k];
  // the way from the colony hub to a place: (colony) [] ; (site) its trail ; (hole level) the trail then the ramp
  function wayOut(place) {
    if (!place || place === 'colony') return [];
    if (/^hole\d$/.test(place)) return ROADS.hole.concat(rampTo(+place.slice(4)));
    return ROADS[place] || [];
  }
  M.path = function (from, to) {
    if (from === to) return [];
    if (/^hole/.test(from) && /^hole/.test(to) && from !== 'hole' && to !== 'hole') { // level to level: along the ramp
      const a = rampTo(+from.slice(4)), b = rampTo(+to.slice(4));
      return a.slice().reverse().concat(b);
    }
    return wayOut(from).slice().reverse().concat(wayOut(to));
  };

  // ---------- the static chart ----------
  let SC = null, SK = null;
  function blob(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function paintGround(g) {
    const r = rng(7);
    // the ice: cold white to blue, darker toward the edges of the chart
    let gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#dfe8f1'); gr.addColorStop(0.5, '#e9f0f6'); gr.addColorStop(1, '#d3e0ec');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // plates of old ice and snow, faint
    for (let i = 0; i < 90; i++) blob(g, r() * W, r() * H, 60 + r() * 160, r() < 0.5 ? 'rgba(198,216,232,.35)' : 'rgba(250,252,255,.4)');
    // the frozen lake by the caves: glossy blue with cracks
    g.save(); g.translate(250, 790); g.rotate(-0.35);
    gr = g.createRadialGradient(-20, -10, 10, 0, 0, 150); gr.addColorStop(0, '#bfe0f0'); gr.addColorStop(0.7, '#9cc7de'); gr.addColorStop(1, 'rgba(156,199,222,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 150, 70, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { g.beginPath(); let x = (r() - 0.5) * 220, y = (r() - 0.5) * 90; g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 24; g.lineTo(x, y); } g.stroke(); }
    g.restore();
    // ranges at the north and west edges of the chart: shaded ridges seen from above
    const ridge = (pts, wid) => {
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y);
        g.strokeStyle = pass ? 'rgba(255,255,255,.75)' : 'rgba(92,116,146,.42)'; g.lineWidth = pass ? 2 : wid; g.lineJoin = 'round'; g.stroke();
      }
      for (let i = 1; i < pts.length; i++) { // spurs: shaded on the south-east side
        const p = pts[i], q = pts[i - 1], nx = -(p.y - q.y), ny = p.x - q.x, d = Math.hypot(nx, ny) || 1;
        for (const sgn of [1, -1]) { g.strokeStyle = sgn > 0 ? 'rgba(80,104,136,.35)' : 'rgba(255,255,255,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + sgn * nx / d * (wid * 0.9 + r() * 10), p.y + sgn * ny / d * (wid * 0.9 + r() * 10)); g.stroke(); }
      }
    };
    const north = []; for (let x = -20; x <= 1020; x += 34) north.push({ x, y: 40 + Math.sin(x * 0.013) * 16 + r() * 10 }); ridge(north, 18);
    const west = []; for (let y = 150; y <= 1020; y += 34) west.push({ x: 22 + Math.sin(y * 0.02) * 10 + r() * 8, y }); ridge(west, 14);
    const east = []; for (let y = 600; y <= 1020; y += 30) east.push({ x: 1455 + Math.sin(y * 0.03) * 12 + r() * 6, y }); ridge(east, 12);
    // nunataks: dark rock poking through the ice, with blown snow on the lee side
    for (const [x, y, s] of [[640, 140, 1], [985, 420, 0.8], [1330, 300, 0.7], [380, 520, 0.7], [1000, 950, 0.9], [120, 380, 0.8], [1260, 120, 0.6], [560, 960, 0.6]]) {
      g.fillStyle = 'rgba(70,86,104,.18)'; g.beginPath(); g.ellipse(x + 10 * s, y + 8 * s, 30 * s, 14 * s, 0.4, 0, TAU); g.fill();
      g.fillStyle = '#5d6877'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rad = (14 + r() * 10) * s; g.lineTo(x + Math.cos(a) * rad * 1.3, y + Math.sin(a) * rad * 0.8); } g.closePath(); g.fill();
      g.strokeStyle = '#3c4552'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(245,249,252,.9)'; g.beginPath(); g.ellipse(x - 6 * s, y - 4 * s, 9 * s, 5 * s, 0.4, 0, TAU); g.fill();
    }
    // crevasses: dark blue cuts with a bright lip
    for (const [x, y, a, n] of [[560, 220, 0.5, 5], [1010, 160, -0.3, 4], [1290, 820, 1.1, 5], [330, 450, 1.3, 4], [880, 690, -0.6, 3], [140, 860, 0.2, 4]]) {
      for (let k = 0; k < n; k++) {
        const ox = x + k * 14 * Math.cos(a + 1.57), oy = y + k * 14 * Math.sin(a + 1.57), len = 30 + r() * 40;
        g.beginPath(); g.moveTo(ox - Math.cos(a) * len / 2, oy - Math.sin(a) * len / 2);
        for (let j = 1; j <= 5; j++) g.lineTo(ox - Math.cos(a) * len / 2 + Math.cos(a) * len * j / 5 + (r() - 0.5) * 4, oy - Math.sin(a) * len / 2 + Math.sin(a) * len * j / 5 + (r() - 0.5) * 4);
        g.strokeStyle = 'rgba(48,82,120,.55)'; g.lineWidth = 2.2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.8; g.stroke();
      }
    }
    // sastrugi: the wind carves the snow into ridges, all one way
    g.strokeStyle = 'rgba(120,146,176,.22)'; g.lineWidth = 1.1;
    for (let i = 0; i < 520; i++) { const x = r() * W, y = r() * H, l = 6 + r() * 14; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.5, y - 2, x + l, y + 1.5); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 400; i++) g.fillRect(r() * W, r() * H, 1.2, 1.2);
  }
  function paintTrails(g) {
    for (const k of Object.keys(ROADS)) {
      const pts = ROADS[k];
      const line = () => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); };
      g.lineCap = 'round'; g.lineJoin = 'round';
      line(); g.strokeStyle = 'rgba(122,146,172,.5)'; g.lineWidth = 17; g.stroke();
      line(); g.strokeStyle = '#f4f1ea'; g.lineWidth = 13; g.stroke();
      // sled runners
      for (const off of [-3.2, 3.2]) {
        g.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1; const x = p.x - dy / d * off, y = p.y + dx / d * off; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = 'rgba(150,140,125,.45)'; g.lineWidth = 1; g.stroke();
      }
      // trail markers: little poles with a flag every so often
      for (let i = 4; i < pts.length - 1; i += 5) { const p = pts[i]; g.fillStyle = '#3c4552'; g.fillRect(p.x + 9, p.y - 7, 1.6, 8); g.fillStyle = '#e46a4c'; g.beginPath(); g.moveTo(p.x + 10.6, p.y - 7); g.lineTo(p.x + 16, p.y - 5.2); g.lineTo(p.x + 10.6, p.y - 3.6); g.fill(); }
    }
  }
  function paintSites(g, glassed) {
    const r = rng(23);
    // ---- the Wreck: the Pathfinder's hull broken in two, drifted over
    let s = SITES.wreck;
    g.save(); g.translate(s.x, s.y); g.rotate(-0.42);
    g.fillStyle = 'rgba(60,78,100,.22)'; g.beginPath(); g.ellipse(12, 16, 120, 34, 0, 0, TAU); g.fill();
    const hull = (x0, x1, nose) => {
      const gr = g.createLinearGradient(0, -24, 0, 24); gr.addColorStop(0, '#a7adb7'); gr.addColorStop(0.5, '#7b818c'); gr.addColorStop(1, '#4b505a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x0, -20); g.lineTo(x1 - (nose ? 24 : 0), -22); if (nose) g.quadraticCurveTo(x1 + 8, 0, x1 - 24, 22); else g.lineTo(x1 + 4, 0), g.lineTo(x1, 21); g.lineTo(x0, 20); g.closePath(); g.fill();
      g.strokeStyle = '#2b2f36'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(40,44,52,.5)'; g.lineWidth = 1; for (let x = x0 + 9; x < x1 - 10; x += 9) { g.beginPath(); g.moveTo(x, -19); g.lineTo(x, 19); g.stroke(); }
    };
    hull(-104, -12, false); hull(8, 104, true);
    // the open ribs where it broke
    g.strokeStyle = '#c3c8d0'; g.lineWidth = 2.2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-4 + i * 3, 0, 20 - i * 2, -1.25, 1.25); g.stroke(); }
    // windows that still have power: warm
    g.fillStyle = '#ffd08a'; for (let i = 0; i < 6; i++) g.fillRect(24 + i * 11, -14, 4, 3);
    // the engine bells at the stern
    for (const y of [-11, 11]) { g.fillStyle = '#3a3f48'; g.beginPath(); g.ellipse(-108, y, 7, 8, 0, 0, TAU); g.fill(); g.strokeStyle = '#1f2228'; g.stroke(); }
    // snow drifted over its windward side
    g.fillStyle = 'rgba(246,249,252,.92)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(-90 + i * 22, -20 + r() * 4, 16 + r() * 8, 6 + r() * 3, 0, 0, TAU); g.fill(); }
    g.restore();
    // debris on the ice
    for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 70 + r() * 50; g.save(); g.translate(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.7); g.rotate(r() * 3); g.fillStyle = r() < 0.5 ? '#6f7680' : '#8d939c'; g.fillRect(-4, -2, 7 + r() * 6, 3 + r() * 2); g.restore(); }
    // ---- Ship Salvage: scrap heaps, a crane, crates in rows
    s = SITES.salvage;
    g.fillStyle = 'rgba(120,128,138,.25)'; g.beginPath(); g.ellipse(s.x, s.y, 62, 44, 0.2, 0, TAU); g.fill();
    for (const [dx, dy, rad] of [[-24, -8, 18], [8, 14, 15], [22, -18, 12]]) {
      for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * rad; g.save(); g.translate(s.x + dx + Math.cos(a) * d, s.y + dy + Math.sin(a) * d); g.rotate(r() * 3); g.fillStyle = ['#7c838d', '#9aa1aa', '#5d636c', '#a0775a'][i % 4]; g.fillRect(-4, -2, 8, 4); g.restore(); }
    }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#8a6a48'; g.fillRect(s.x - 34 + (i % 3) * 11, s.y + 22 + Math.floor(i / 3) * 10, 9, 8); g.strokeStyle = '#4e3a26'; g.lineWidth = 1; g.strokeRect(s.x - 34 + (i % 3) * 11, s.y + 22 + Math.floor(i / 3) * 10, 9, 8); }
    g.strokeStyle = '#d6a43a'; g.lineWidth = 4; g.beginPath(); g.moveTo(s.x + 30, s.y + 26); g.lineTo(s.x - 10, s.y - 30); g.stroke(); g.strokeStyle = '#7a5d1f'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#e7b54a'; g.fillRect(s.x + 24, s.y + 20, 14, 12);
    // ---- Military Training: a fenced yard with targets and a flag
    s = SITES.training;
    g.fillStyle = 'rgba(214,224,234,.9)'; rr(g, s.x - 56, s.y - 36, 112, 72, 6); g.fill();
    g.strokeStyle = '#5a6574'; g.lineWidth = 1.5; g.setLineDash([5, 4]); rr(g, s.x - 56, s.y - 36, 112, 72, 6); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(120,130,145,.5)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(s.x - 44 + i * 6, s.y - 26); g.lineTo(s.x - 44 + i * 6, s.y + 26); g.stroke(); }
    for (const [dx, dy] of [[30, -18], [30, 2], [30, 22]]) { for (const [rad, c] of [[8, '#f4f1ea'], [5.5, '#c94f3d'], [3, '#f4f1ea'], [1.4, '#c94f3d']]) { g.fillStyle = c; g.beginPath(); g.arc(s.x + dx, s.y + dy, rad, 0, TAU); g.fill(); } }
    g.fillStyle = '#3c4552'; g.fillRect(s.x - 50, s.y - 52, 2, 18); g.fillStyle = '#4f7fae'; g.fillRect(s.x - 48, s.y - 52, 14, 8);
    // ---- the Mirror field: arcs of heliostats round a receiver tower
    s = SITES.heliostat;
    const gl = glassed.heliostat;
    g.fillStyle = 'rgba(60,78,100,.15)'; g.beginPath(); g.ellipse(s.x, s.y + 6, 100, 62, 0, 0, TAU); g.fill();
    for (let ring = 0; ring < 4; ring++) for (let k = -5; k <= 5; k++) {
      const a = Math.PI / 2 + k * 0.24, rad = 30 + ring * 18, x = s.x + Math.cos(a) * rad * 1.45, y = s.y - 6 + Math.sin(a) * rad * 0.85;
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
      g.fillStyle = '#2f3540'; g.fillRect(-6, -3.4, 12, 6.8);
      const mg = g.createLinearGradient(-5, -3, 5, 3); mg.addColorStop(0, gl ? '#c9f6f9' : '#fff5d6'); mg.addColorStop(1, gl ? '#86d6de' : '#b9c7d6');
      g.fillStyle = mg; g.fillRect(-5, -2.6, 10, 5.2); g.restore();
    }
    g.fillStyle = '#4a4250'; g.beginPath(); g.arc(s.x, s.y - 14, 9, 0, TAU); g.fill(); g.fillStyle = '#ffe4a8'; g.beginPath(); g.arc(s.x, s.y - 14, 4.5, 0, TAU); g.fill();
    // ---- the Relay Spire: a lattice tower seen from above, guy wires, and its long shadow
    s = SITES.spire;
    g.fillStyle = 'rgba(52,66,86,.22)'; g.beginPath(); g.moveTo(s.x - 6, s.y); g.lineTo(s.x - 120, s.y + 70); g.lineTo(s.x - 112, s.y + 82); g.lineTo(s.x + 6, s.y + 6); g.fill();
    g.strokeStyle = '#59606b'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x + Math.cos(a) * 50, s.y + Math.sin(a) * 44); g.stroke(); g.fillStyle = '#3c4552'; g.fillRect(s.x + Math.cos(a) * 50 - 2, s.y + Math.sin(a) * 44 - 2, 4, 4); }
    g.fillStyle = glassed.spire ? '#9fd8dc' : '#6f5d48'; g.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - Math.PI / 2; g.lineTo(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 15); } g.closePath(); g.fill();
    g.strokeStyle = '#e0bd6a'; g.lineWidth = 1.2; for (const k of [11, 7, 3.5]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - Math.PI / 2; g.lineTo(s.x + Math.cos(a) * k, s.y + Math.sin(a) * k); } g.closePath(); g.stroke(); }
    // ---- the Ice Caves: a blue ice cliff with dark mouths
    s = SITES.caves;
    g.save(); g.translate(s.x, s.y);
    g.fillStyle = 'rgba(52,90,130,.25)'; g.beginPath(); g.ellipse(8, 18, 98, 54, 0.2, 0, TAU); g.fill();
    let cg = g.createLinearGradient(-80, -60, 60, 60); cg.addColorStop(0, '#f2fbff'); cg.addColorStop(0.55, '#a8d8ec'); cg.addColorStop(1, '#6aa6c6');
    g.fillStyle = cg; g.beginPath(); const cav = [[-86, 12], [-70, -34], [-30, -58], [18, -54], [62, -30], [84, 6], [60, 30], [20, 22], [-30, 34], [-66, 34]];
    g.moveTo(cav[0][0], cav[0][1]); for (const [x, y] of cav) g.lineTo(x + (r() - 0.5) * 6, y + (r() - 0.5) * 6); g.closePath(); g.fill();
    g.strokeStyle = '#3f6f92'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; for (let i = 0; i < 8; i++) { g.beginPath(); const x = -60 + r() * 120, y = -40 + r() * 50; g.moveTo(x, y); g.lineTo(x + 10 + r() * 14, y + 6 + r() * 8); g.stroke(); }
    for (const [dx, dy, w] of [[-34, 22, 17], [14, 16, 14], [48, 4, 10]]) { g.fillStyle = '#18324a'; g.beginPath(); g.ellipse(dx, dy, w, w * 0.55, 0, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(120,200,235,.35)'; g.beginPath(); g.ellipse(dx, dy, w * 0.55, w * 0.32, 0, Math.PI, 0); g.fill(); }
    g.restore();
    // ---- Food Plants: rows of lit greenhouse tunnels
    s = SITES.food;
    g.fillStyle = 'rgba(80,100,90,.18)'; g.beginPath(); g.ellipse(s.x, s.y + 4, 78, 52, 0, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) {
      const x = s.x - 58, y = s.y - 40 + i * 21;
      const tg = g.createLinearGradient(0, y, 0, y + 15); tg.addColorStop(0, '#e9fbe6'); tg.addColorStop(0.5, '#a9d6a2'); tg.addColorStop(1, '#5f9a62');
      g.fillStyle = tg; rr(g, x, y, 116, 15, 7.5); g.fill(); g.strokeStyle = '#3d6644'; g.lineWidth = 1; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.55)'; for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(x + k * 11.6, y + 1); g.lineTo(x + k * 11.6, y + 14); g.stroke(); }
    }
    // ---- the Vents: black volcanic ground, warm pools, orange throats
    s = SITES.vents;
    g.save(); g.translate(s.x, s.y);
    cg = g.createRadialGradient(0, 0, 10, 0, 0, 92); cg.addColorStop(0, '#4a3c38'); cg.addColorStop(0.7, '#6a5a55'); cg.addColorStop(1, 'rgba(160,150,150,0)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(0, 0, 96, 66, 0, 0, TAU); g.fill();
    for (const [dx, dy, w] of [[-40, -14, 22], [34, 18, 18], [-6, 30, 14]]) { const pg = g.createRadialGradient(dx, dy, 1, dx, dy, w); pg.addColorStop(0, '#7fe1dc'); pg.addColorStop(1, 'rgba(70,170,180,.2)'); g.fillStyle = pg; g.beginPath(); g.ellipse(dx, dy, w, w * 0.6, 0.3, 0, TAU); g.fill(); }
    for (const [dx, dy] of [[-10, -20], [18, -6], [-30, 14], [42, -26]]) { g.fillStyle = '#2b2220'; g.beginPath(); g.arc(dx, dy, 7, 0, TAU); g.fill(); g.fillStyle = '#ff9a4a'; g.beginPath(); g.arc(dx, dy, 3.2, 0, TAU); g.fill(); }
    g.restore();
    // ---- glassed sites: the Overbuild's mark, a sheet of fused crystal
    for (const k of Object.keys(glassed)) {
      if (!glassed[k] || !SITES[k]) continue;
      s = SITES[k]; const gx = s.x, gy = s.y, rad = s.r * 1.15;
      const gg = g.createRadialGradient(gx, gy, 4, gx, gy, rad); gg.addColorStop(0, 'rgba(200,250,255,.92)'); gg.addColorStop(0.75, 'rgba(150,226,236,.75)'); gg.addColorStop(1, 'rgba(150,226,236,0)');
      g.fillStyle = gg; g.beginPath(); g.arc(gx, gy, rad, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.1; const r2 = rng(gx);
      for (let i = 0; i < 14; i++) { const a = r2() * TAU; g.beginPath(); g.moveTo(gx, gy); let x = gx, y = gy; for (let j = 0; j < 4; j++) { x += Math.cos(a + (r2() - 0.5)) * rad / 4; y += Math.sin(a + (r2() - 0.5)) * rad / 4; g.lineTo(x, y); } g.stroke(); }
    }
  }
  // the Hole: an open pit of terraces; drilled levels lit, the next ones under an ice lid
  function paintHole(g, depth) {
    const { x, y } = HOLE;
    g.save(); g.translate(x, y); g.scale(1, 0.92);
    // spoil heaps round the rim
    const r = rng(31);
    for (let i = 0; i < 30; i++) { const a = r() * TAU, d = HOLE.r + 8 + r() * 26; g.fillStyle = r() < 0.5 ? 'rgba(120,108,104,.55)' : 'rgba(150,140,136,.5)'; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 7 + r() * 9, 4 + r() * 5, a, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(40,40,52,.25)'; g.beginPath(); g.arc(4, 8, HOLE.r + 6, 0, TAU); g.fill();
    for (let i = 1; i <= 6; i++) {
      const ro = ringOut(i), open = i <= depth;
      if (!open) break;
      const t = i / 6;
      const gr = g.createRadialGradient(-ro * 0.3, -ro * 0.3, ro * 0.2, 0, 0, ro);
      gr.addColorStop(0, `rgb(${150 - t * 90},${138 - t * 92},${140 - t * 78})`); gr.addColorStop(1, `rgb(${112 - t * 70},${100 - t * 72},${106 - t * 60})`);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, ro, 0, TAU); g.fill();
      // the terrace wall: lit edge on the north-west, shadow on the south-east
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,240,225,.35)'; g.beginPath(); g.arc(0, 0, ro - 1.5, Math.PI * 0.75, Math.PI * 1.75); g.stroke();
      g.strokeStyle = 'rgba(10,8,14,.5)'; g.beginPath(); g.arc(0, 0, ro - 1.5, Math.PI * 1.75, Math.PI * 2.75); g.stroke();
      // rock strata speckle
      for (let k = 0; k < 40; k++) { const a = r() * TAU, d = ro - r() * LV; g.fillStyle = i >= 4 ? (r() < 0.4 ? 'rgba(178,140,255,.6)' : 'rgba(255,170,110,.4)') : 'rgba(30,26,30,.35)'; g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.6, 1.6); }
    }
    // the ramp: a lighter band spiralling down through the open levels
    if (depth > 0) {
      g.strokeStyle = 'rgba(232,224,210,.55)'; g.lineWidth = 7; g.lineCap = 'round';
      const pts = rampTo(depth);
      g.beginPath(); g.moveTo(Math.cos(RIM_A) * (HOLE.r - 4), Math.sin(RIM_A) * (HOLE.r - 4)); for (const p of pts) g.lineTo(p.x - x, (p.y - y) / 0.92); g.stroke();
      g.strokeStyle = 'rgba(90,80,80,.5)'; g.lineWidth = 1; g.stroke();
    }
    // the ice lid over everything not yet drilled, with the drill's survey cross
    const lid = depth < 6 ? ringOut(depth + 1) : 0;
    if (lid > 0) {
      const lg = g.createRadialGradient(-lid * 0.3, -lid * 0.3, 2, 0, 0, lid); lg.addColorStop(0, '#f1f8fc'); lg.addColorStop(1, '#a9c6da');
      g.fillStyle = lg; g.beginPath(); g.arc(0, 0, lid, 0, TAU); g.fill();
      g.strokeStyle = '#6f8fa8'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(90,120,150,.45)'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.2; g.beginPath(); g.moveTo(0, 0); let px = 0, py = 0; for (let j = 0; j < 3; j++) { px += Math.cos(a + (r() - 0.5) * 0.6) * lid / 3; py += Math.sin(a + (r() - 0.5) * 0.6) * lid / 3; g.lineTo(px, py); } g.stroke(); }
      g.setLineDash([4, 4]); g.strokeStyle = 'rgba(200,70,60,.7)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, Math.max(10, lid - LV * 0.8), 0, TAU); g.stroke(); g.setLineDash([]);
    } else { // the planet's throat: the bottom of the shaft
      const tg = g.createRadialGradient(0, 0, 2, 0, 0, ringOut(6) - LV); tg.addColorStop(0, '#07040a'); tg.addColorStop(1, '#2a1430'); g.fillStyle = tg; g.beginPath(); g.arc(0, 0, ringOut(6) - LV + 4, 0, TAU); g.fill();
    }
    // the drill gantry over the centre
    g.strokeStyle = '#3c4552'; g.lineWidth = 4; g.beginPath(); g.moveTo(-26, -26); g.lineTo(26, 26); g.moveTo(26, -26); g.lineTo(-26, 26); g.stroke();
    g.strokeStyle = '#d6a43a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#2b2f36'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.fillStyle = '#e46a4c'; g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
    g.restore();
  }
  function paintColonyGround(g) {
    const { x, y } = C0;
    // compacted snow plaza with a ring road
    let gr = g.createRadialGradient(x, y, 20, x, y, BASE_R + 10); gr.addColorStop(0, '#f6f3ec'); gr.addColorStop(0.85, '#e7e9ec'); gr.addColorStop(1, 'rgba(220,228,236,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, BASE_R + 10, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(122,146,172,.6)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); g.arc(x, y, BASE_R - 4, 0, TAU); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#d9d4c9'; g.lineWidth = 10; g.beginPath(); g.arc(x, y, 100, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(150,140,125,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 104, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, 96, 0, TAU); g.stroke();
    // spokes to the vault
    for (let i = 0; i < 4; i++) { const a = deg(45 + i * 90); g.strokeStyle = '#e1dcd1'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); g.lineTo(x + Math.cos(a) * 96, y + Math.sin(a) * 96); g.stroke(); }
    // the faction quarters: rows of habitat modules with coloured roof stripes
    for (const f of Object.keys(QUARTERS)) {
      const q = QUARTERS[f], a = Math.atan2(q.y - y, q.x - x);
      g.save(); g.translate(q.x, q.y); g.rotate(a + Math.PI / 2);
      for (let i = 0; i < 3; i++) { const hx = -24 + i * 17; g.fillStyle = 'rgba(40,52,66,.22)'; rr(g, hx + 2, -8, 13, 19, 4); g.fill(); g.fillStyle = '#d6dde5'; rr(g, hx, -10, 13, 19, 4); g.fill(); g.strokeStyle = '#59646f'; g.lineWidth = 1; g.stroke(); g.fillStyle = FAC_COL[f]; g.fillRect(hx + 1.5, -3, 10, 4); }
      g.restore();
    }
    // the hospital: a white dome with a red cross; the garrison: a squat bunker with a flag
    const hp = SPOTS.hospital; g.fillStyle = 'rgba(40,52,66,.22)'; g.beginPath(); g.arc(hp.x + 3, hp.y + 4, 19, 0, TAU); g.fill();
    let dg = g.createRadialGradient(hp.x - 6, hp.y - 6, 2, hp.x, hp.y, 18); dg.addColorStop(0, '#ffffff'); dg.addColorStop(1, '#c9d4de'); g.fillStyle = dg; g.beginPath(); g.arc(hp.x, hp.y, 18, 0, TAU); g.fill(); g.strokeStyle = '#59646f'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#d24a3c'; g.fillRect(hp.x - 2.5, hp.y - 9, 5, 18); g.fillRect(hp.x - 9, hp.y - 2.5, 18, 5);
    const gp = SPOTS.garrison; g.fillStyle = 'rgba(40,52,66,.25)'; rr(g, gp.x - 17, gp.y - 9, 36, 22, 4); g.fill(); g.fillStyle = '#7c8794'; rr(g, gp.x - 18, gp.y - 12, 36, 22, 4); g.fill(); g.strokeStyle = '#3c4552'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#3c4552'; for (let i = 0; i < 4; i++) g.fillRect(gp.x - 13 + i * 8, gp.y - 4, 4, 3);
    // lamp posts round the ring
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const p = polar(a, BASE_R - 4); g.fillStyle = '#3c4552'; g.beginPath(); g.arc(p.x, p.y, 2.2, 0, TAU); g.fill(); }
  }
  // compass rose, scale bar and the inked border: it's a chart
  function paintChart(g) {
    const cx = 92, cy = 905;
    g.strokeStyle = 'rgba(40,56,76,.7)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, 28, 0, TAU); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, l = i % 2 ? 22 : 40; g.fillStyle = i % 4 === 0 ? '#2c3a4c' : 'rgba(44,58,76,.55)'; g.beginPath(); g.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.lineTo(cx + Math.cos(a + 0.35) * 7, cy + Math.sin(a + 0.35) * 7); g.lineTo(cx + Math.cos(a - 0.35) * 7, cy + Math.sin(a - 0.35) * 7); g.closePath(); g.fill(); }
    g.fillStyle = '#2c3a4c'; g.font = '600 15px "Iowan Old Style",Palatino,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', cx, cy - 50);
    // scale bar
    const sx = 1300, sy = 972; g.fillStyle = '#2c3a4c'; for (let i = 0; i < 4; i++) { if (i % 2 === 0) g.fillRect(sx + i * 32, sy, 32, 5); } g.strokeStyle = '#2c3a4c'; g.lineWidth = 1; g.strokeRect(sx, sy, 128, 5);
    g.font = 'italic 13px "Iowan Old Style",Palatino,Georgia,serif'; g.textAlign = 'left'; g.fillText('two kilometres', sx, sy - 9);
    // border
    g.strokeStyle = 'rgba(30,44,62,.75)'; g.lineWidth = 3; g.strokeRect(4, 4, W - 8, H - 8); g.lineWidth = 1; g.strokeRect(11, 11, W - 22, H - 22);
    for (let x = 60; x < W - 20; x += 60) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 11); g.moveTo(x, H - 4); g.lineTo(x, H - 11); g.stroke(); }
    for (let y = 60; y < H - 20; y += 60) { g.beginPath(); g.moveTo(4, y); g.lineTo(11, y); g.moveTo(W - 4, y); g.lineTo(W - 11, y); g.stroke(); }
  }
  const DOME_MARK = { o2: '#7cc6f2', energy: '#f2c230', food: '#7fc47a', metal: '#9aa1aa', rare: '#e0874a', aether: '#f08a3c', other: '#f4f1ea' };
  const FAC_COL = { zenith: '#7fb2ee', dusk: '#b98ae6', verdant: '#5cc59a', forge: '#e07a52' };
  M.FAC_COL = FAC_COL;
  function staticLayer(scale, depth, glassed) {
    const key = [scale, depth, Object.keys(glassed).filter(k => glassed[k]).sort().join(',')].join('|');
    if (SC && SK === key) return SC;
    const c = SC || (SC = G.document.createElement('canvas'));
    c.width = Math.ceil(W * scale); c.height = Math.ceil(H * scale);
    const g = c.getContext('2d'); g.setTransform(scale, 0, 0, scale, 0, 0);
    paintGround(g); paintTrails(g); paintSites(g, glassed); paintHole(g, depth); paintColonyGround(g); paintChart(g);
    SK = key; M.paints = (M.paints || 0) + 1;
    return c;
  }

  // sprites, made once: a warm light, a violet haze puff, a steam puff
  const SPR = {};
  function sprite(name, size, stops) {
    if (SPR[name]) return SPR[name];
    const c = G.document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr; g.fillRect(0, 0, size, size); SPR[name] = c; return c;
  }
  const light = () => sprite('light', 128, [[0, 'rgba(255,196,120,.85)'], [0.35, 'rgba(255,170,90,.35)'], [1, 'rgba(255,160,80,0)']]);
  const haze = () => sprite('haze', 128, [[0, 'rgba(255,150,60,.5)'], [0.5, 'rgba(240,120,50,.22)'], [1, 'rgba(230,110,40,0)']]);
  const steam = () => sprite('steam', 64, [[0, 'rgba(248,250,252,.8)'], [1, 'rgba(248,250,252,0)']]);
  const goldS = () => sprite('gold', 128, [[0, 'rgba(255,224,140,.9)'], [0.4, 'rgba(255,205,110,.4)'], [1, 'rgba(255,200,100,0)']]);
  const redS = () => sprite('red', 128, [[0, 'rgba(255,110,90,.75)'], [0.45, 'rgba(240,80,70,.3)'], [1, 'rgba(230,70,60,0)']]);
  const whiteS = () => sprite('white', 128, [[0, 'rgba(255,255,255,.95)'], [0.5, 'rgba(240,246,250,.6)'], [1, 'rgba(240,246,250,0)']]);
  const gasS = () => sprite('gas', 128, [[0, 'rgba(150,230,150,.55)'], [0.5, 'rgba(160,140,240,.3)'], [1, 'rgba(150,120,230,0)']]);
  function spr(g, img, x, y, r, a) { if (a <= 0) return; g.globalAlpha = Math.min(1, a); g.drawImage(img, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

  // ---------- people ----------
  // A figure: { key, kind: 'miner'|'engineer'|'farmer'|'soldier'|'scientist'|'civilian', col (who it serves), ring (its layer, if different), x, y,
  // path: [points], place (where it stands now), act: idle|work|guard|heal|wait, hurt, born, gone }
  M.Crowd = function () { this.figs = {}; this.list = []; this.t = 0; };
  const CP = M.Crowd.prototype;
  // targets: [{ key, kind, col, ring, place, spot:{x,y}, act, hurt, from }] ; instant: put everyone in place (on load)
  CP.sync = function (targets, instant) {
    const seen = {};
    for (const tg of targets) {
      seen[tg.key] = 1;
      let f = this.figs[tg.key];
      if (!f) {
        const start = instant || !tg.from ? tg.spot : tg.from;
        f = this.figs[tg.key] = { key: tg.key, x: start.x, y: start.y, path: [], place: instant || !tg.from ? tg.place : tg.fromPlace || 'colony', born: this.t, phase: (hash(tg.key) % 1000) / 1000 * TAU, alpha: instant ? 1 : 0 };
        this.list.push(f);
      }
      f.gone = false; f.kind = tg.kind; f.col = tg.col; f.ring = tg.ring; f.act = tg.act; f.hurt = tg.hurt; f.small = tg.small;
      const moved = !f.goal || Math.abs(f.goal.x - tg.spot.x) > 0.5 || Math.abs(f.goal.y - tg.spot.y) > 0.5 || f.goalPlace !== tg.place;
      if (moved) {
        if (instant) { f.x = tg.spot.x; f.y = tg.spot.y; f.path = []; f.place = tg.place; }
        else {
          const way = f.place === tg.place ? [] : M.path(f.place || 'colony', tg.place);
          f.path = way.concat([tg.spot]); f.place = tg.place;
          f.left = this.t;
        }
        f.goal = { x: tg.spot.x, y: tg.spot.y }; f.goalPlace = tg.place;
      }
    }
    for (const f of this.list) if (!seen[f.key] && !f.gone) { f.gone = true; f.goneAt = this.t; }
  };
  // seconds until everyone who is walking has arrived (for the bots' beat)
  CP.busy = function (speed) {
    let worst = 0;
    for (const f of this.list) { if (f.gone || !f.path.length) continue; let d = Math.hypot(f.path[0].x - f.x, f.path[0].y - f.y); for (let i = 1; i < f.path.length; i++) d += Math.hypot(f.path[i].x - f.path[i - 1].x, f.path[i].y - f.path[i - 1].y); worst = Math.max(worst, d / (WALK * speed * (f.hurt ? 0.6 : 1))); }
    return worst;
  };
  const WALK = 150; // world units a second at 1x
  M.WALK = WALK;
  CP.step = function (dt, speed) {
    this.t += dt;
    for (const f of this.list) {
      f.alpha = f.gone ? Math.max(0, f.alpha - dt * 1.2) : Math.min(1, f.alpha + dt * 2.5);
      if (!f.path.length) continue;
      let step = WALK * speed * dt * (f.hurt ? 0.6 : 1);
      while (step > 0 && f.path.length) {
        const p = f.path[0], dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy);
        if (d <= step) { f.x = p.x; f.y = p.y; f.path.shift(); step -= d; } else { f.x += dx / d * step; f.y += dy / d * step; f.dir = dx < 0 ? -1 : 1; step = 0; }
      }
    }
    this.list = this.list.filter(f => !(f.gone && f.alpha <= 0));
    for (const k of Object.keys(this.figs)) if (this.figs[k].gone && this.figs[k].alpha <= 0) delete this.figs[k];
  };
  CP.walking = function () { return this.list.filter(f => f.path.length && !f.gone).length; };
  // draw every figure; px is the size of a figure in world units for this zoom (so it is never too small on screen)
  CP.draw = function (g, px, t) {
    // where the walkers are headed: a dotted trail in their colour, so you can follow them out and home
    const seenTrail = {};
    g.lineWidth = px * 0.14; g.setLineDash([px * 0.3, px * 0.35]); g.lineCap = 'round';
    for (const f of this.list) {
      if (f.gone || f.path.length < 2) continue;
      const end = f.path[f.path.length - 1], k = f.col + Math.round(end.x / 40) + ',' + Math.round(end.y / 40); if (seenTrail[k]) continue; seenTrail[k] = 1;
      g.strokeStyle = f.col; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(f.x, f.y); for (const q of f.path) g.lineTo(q.x, q.y); g.stroke();
      g.globalAlpha = 1; g.fillStyle = f.col; g.beginPath(); g.arc(end.x, end.y, px * 0.22, 0, TAU); g.fill();
    }
    g.setLineDash([]); g.globalAlpha = 1;
    const L = this.list.slice().sort((a, b) => a.y - b.y);
    for (const f of L) drawFig(g, f, px * (f.small && !f.path.length ? 0.78 : 1), t);
  };
  function drawFig(g, f, h, t) {
    if (f.alpha <= 0.01) return;
    const walking = f.path.length > 0, ph = f.phase + t * (walking ? 11 : 2.2);
    let x = f.x, y = f.y;
    // the activity loop at a site
    let lean = 0, bob = 0;
    if (walking) bob = Math.abs(Math.sin(ph)) * h * 0.07;
    else if (f.act === 'work') { lean = Math.sin(ph * 1.6) * 0.18; bob = Math.max(0, Math.sin(ph * 1.6)) * h * 0.05; }
    else if (f.act === 'guard') { x += Math.sin(t * 0.7 + f.phase) * h * 0.5; }
    else if (f.act === 'idle') { x += Math.sin(t * 0.35 + f.phase) * h * 0.25; }
    g.globalAlpha = f.alpha;
    const u = h / 20; // one unit of the 20-unit-tall figure
    // shadow
    g.fillStyle = 'rgba(30,44,62,.32)'; g.beginPath(); g.ellipse(x + u * 2, y + u * 0.5, u * 6.5, u * 2.4, 0, 0, TAU); g.fill();
    if (f.act === 'heal') { // lying in a bed
      g.fillStyle = '#ffffff'; rr(g, x - u * 9, y - u * 4, u * 18, u * 7, u * 2); g.fill(); g.strokeStyle = '#2b3542'; g.lineWidth = Math.max(0.8, u * 0.8); g.stroke();
      g.fillStyle = f.col; rr(g, x - u * 3, y - u * 3, u * 11, u * 5, u * 2); g.fill();
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(x - u * 5.5, y - u * 0.6, u * 2.4, 0, TAU); g.fill(); g.stroke();
      g.globalAlpha = 1; return;
    }
    g.save(); g.translate(x, y - bob); g.rotate(lean); if (f.dir < 0) g.scale(-1, 1);
    const ink = '#1d2733', lw = Math.max(0.9, u * 0.9);
    g.lineWidth = lw; g.strokeStyle = ink;
    // legs, stepping when walking
    const lg = walking ? Math.sin(ph) * u * 2.2 : 0;
    g.beginPath(); g.moveTo(-u * 1.6, -u * 5); g.lineTo(-u * 1.6 + lg, 0); g.moveTo(u * 1.6, -u * 5); g.lineTo(u * 1.6 - lg, 0); g.stroke();
    if (f.kind === 'soldier') {
      // square shoulders, a helmet, a rifle over the shoulder
      g.fillStyle = f.col; rr(g, -u * 5, -u * 13, u * 10, u * 9, u * 1.6); g.fill(); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-u * 5, -u * 9.5, u * 10, u * 1.6);
      g.strokeStyle = '#2b2620'; g.lineWidth = u * 1.5; g.beginPath(); g.moveTo(-u * 4, -u * 5); g.lineTo(u * 6, -u * 17); g.stroke(); g.lineWidth = lw; g.strokeStyle = ink;
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15.5, u * 3, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#4b5a3f'; g.beginPath(); g.arc(0, -u * 16.2, u * 3.6, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    } else if (f.kind === 'engineer') {
      // a coat, a yellow hard hat, a tool case
      g.fillStyle = f.col; g.beginPath(); g.moveTo(-u * 4, -u * 4.5); g.lineTo(-u * 3.4, -u * 12.5); g.lineTo(u * 3.4, -u * 12.5); g.lineTo(u * 4, -u * 4.5); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c9a24f'; g.fillRect(u * 3.4, -u * 8, u * 4, u * 3.4); g.strokeRect(u * 3.4, -u * 8, u * 4, u * 3.4);
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15.3, u * 2.9, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#f2c230'; g.beginPath(); g.arc(0, -u * 16, u * 3.5, Math.PI, 0); g.lineTo(u * 4.6, -u * 15.6); g.lineTo(-u * 4.6, -u * 15.6); g.closePath(); g.fill(); g.stroke();
    } else if (f.kind === 'farmer') {
      // a farmer: a long coat and a wide-brimmed hat, a seed bag at the hip
      g.fillStyle = f.col; g.beginPath(); g.moveTo(-u * 3.6, -u * 4.5); g.lineTo(-u * 3, -u * 12.5); g.lineTo(u * 3, -u * 12.5); g.lineTo(u * 3.6, -u * 4.5); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7a9a4a'; g.beginPath(); g.arc(-u * 3.8, -u * 7, u * 1.8, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15.2, u * 2.9, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#d9c27a'; g.beginPath(); g.ellipse(0, -u * 16.4, u * 5.6, u * 1.5, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -u * 16.6, u * 2.6, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    } else if (f.kind === 'scientist') {
      // a scientist: a long white coat with their colour underneath, goggles, a flask in hand
      g.fillStyle = '#f4f7fa'; g.beginPath(); g.moveTo(-u * 4, -u * 3.4); g.lineTo(-u * 3.2, -u * 12.5); g.lineTo(u * 3.2, -u * 12.5); g.lineTo(u * 4, -u * 3.4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = f.col; g.beginPath(); g.moveTo(-u * 1.8, -u * 12.5); g.lineTo(u * 1.8, -u * 12.5); g.lineTo(0, -u * 5); g.closePath(); g.fill();
      g.fillStyle = '#c9a8f0'; g.beginPath(); g.moveTo(u * 5, -u * 11); g.lineTo(u * 7.4, -u * 6); g.lineTo(u * 2.8, -u * 6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15.3, u * 2.9, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#8fd0f0'; g.fillRect(-u * 2.7, -u * 16.6, u * 5.4, u * 1.7); g.strokeRect(-u * 2.7, -u * 16.6, u * 5.4, u * 1.7);
    } else if (f.kind === 'civilian') {
      // a civilian: a plain jumper and a woolly hat, no tools
      g.fillStyle = f.col; rr(g, -u * 3.6, -u * 12.6, u * 7.2, u * 8.2, u * 2.4); g.fill(); g.stroke();
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15.2, u * 2.9, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#d8dde2'; g.beginPath(); g.arc(0, -u * 16, u * 3.1, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    } else {
      // a miner: round padded coat and a hood with a headlamp
      g.fillStyle = f.col; g.beginPath(); g.ellipse(0, -u * 8.6, u * 4.6, u * 4.8, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#f1d9c4'; g.beginPath(); g.arc(0, -u * 15, u * 2.9, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = f.col; g.lineWidth = u * 1.5; g.beginPath(); g.arc(0, -u * 15, u * 3.4, Math.PI * 0.95, Math.PI * 2.05); g.stroke(); g.strokeStyle = ink; g.lineWidth = lw;
      g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(u * 1.6, -u * 18, u * 1.1, 0, TAU); g.fill();
      if (f.act === 'work') { g.strokeStyle = '#3c3530'; g.lineWidth = u * 1.2; g.beginPath(); g.moveTo(u * 3, -u * 9); g.lineTo(u * 8, -u * 14 + Math.sin(ph * 1.6) * u * 3); g.stroke(); g.lineWidth = lw; g.strokeStyle = ink; }
    }
    g.restore();
    // the layer they woke from, when they serve another faction: a ring at the feet
    if (f.ring) { g.strokeStyle = f.ring; g.lineWidth = Math.max(1.2, u * 1.2); g.beginPath(); g.ellipse(x, y + u * 0.3, u * 5.5, u * 2, 0, 0, TAU); g.stroke(); }
    if (f.hurt) { const cx = x + u * 5, cy = y - u * 17; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, u * 3.2, 0, TAU); g.fill(); g.fillStyle = '#d24a3c'; g.fillRect(cx - u * 0.8, cy - u * 2.2, u * 1.6, u * 4.4); g.fillRect(cx - u * 2.2, cy - u * 0.8, u * 4.4, u * 1.6); }
    if (!walking && f.act === 'work' && f.kind === 'engineer' && Math.sin(t * 5 + f.phase * 3) > 0.6) { g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(x + u * 7, y - u * 7, u * 1.3, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }

  // where a person stands at a place: a little ring or grid round the anchor, by index
  M.spotAt = function (anchor, i, n, spread) {
    if (i === 0 && n === 1) return { x: anchor.x, y: anchor.y };
    const ring = Math.floor(Math.sqrt(i)), k = i - ring * ring, m = 2 * ring + 1;
    const a = (k / Math.max(1, m)) * TAU + ring * 0.7, d = (ring + 1) * (spread || 15);
    return { x: anchor.x + Math.cos(a) * d * 1.25, y: anchor.y + Math.sin(a) * d * 0.8 };
  };

  // ---------- each frame ----------
  // view: { sc (screen px per world unit), ox, oy (screen px of world 0,0), dpr, sw, sh }
  // f: { time, depth, glassed, moods, aether, terra, obTarget, buildings: [{pos, on, ctl, def, off}], crowd, fx: [...],
  //      laser, flash, hint: [placeIds], sel: placeId, lit: {placeId: true} (people working there) }
  M.frame = function (g, view, f) {
    const { sc, ox, oy, dpr, sw, sh } = view, t = f.time;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the chart lies on a slate map table, ruled faintly, so the margins read as the table and not as empty space
    g.fillStyle = '#1c2836'; g.fillRect(0, 0, sw, sh);
    g.strokeStyle = 'rgba(160,190,220,.07)'; g.lineWidth = 1; const step = Math.max(18, 60 * sc);
    for (let x = (ox % step) - step; x < sw; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, sh); g.stroke(); }
    for (let y = (oy % step) - step; y < sh; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(sw, y); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(ox + 6, oy + 8, W * sc, H * sc);
    // shake (a surge or tremor)
    let shx = 0, shy = 0;
    for (const e of f.fx) if ((e.type === 'surge' || e.type === 'tremor' || e.type === 'collapse') && t - e.t0 < 1.2) { const a = (1.2 - (t - e.t0)) * 3; shx += Math.sin(t * 60) * a; shy += Math.cos(t * 53) * a; }
    g.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * (ox + shx), dpr * (oy + shy));
    g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); // nothing spills off the chart
    const lay = staticLayer(view.layerScale || 1, f.depth, f.glassed);
    g.drawImage(lay, 0, 0, W, H);
    // dusk: a cool wash over the ice, so the colony lights carry
    g.fillStyle = `rgba(36,58,92,${0.16 + Math.min(0.12, f.aether / 300)})`; g.fillRect(0, 0, W, H);
    // the Hole's lamps on each open terrace
    for (let i = 1; i <= f.depth; i++) { const rad = ringOut(i) - 4; for (let k = 0; k < 8 + i; k++) { const a = k / (8 + i) * TAU + i; const lx = HOLE.x + Math.cos(a) * rad, ly = HOLE.y + Math.sin(a) * rad * 0.92; g.fillStyle = '#ffd690'; g.fillRect(lx - 1.4, ly - 1.4, 2.8, 2.8); } }
    // buildings: domes on the ring, glazed, coloured by who controls them; dark when unpowered
    for (const b of f.buildings) drawDome(g, b, t);
    // warm light pools (additive): the colony, lit domes, and any site where people are working
    g.globalCompositeOperation = 'lighter';
    const L = light();
    spr(g, L, C0.x, C0.y, 210, 0.55);
    for (let i = 0; i < 16; i++) { const p = polar(i / 16 * TAU, BASE_R - 4); spr(g, L, p.x, p.y, 26, 0.55); }
    for (const b of f.buildings) if (b.on) spr(g, L, b.pos.x, b.pos.y, 40, 0.5);
    spr(g, L, SPOTS.hospital.x, SPOTS.hospital.y, 34, 0.45);
    for (const k of Object.keys(f.lit || {})) { const p = SITES[k]; if (p) spr(g, L, p.x, p.y, (p.r || 30) * 1.4, 0.55); }
    spr(g, L, SITES.wreck.x + 20, SITES.wreck.y - 10, 60, 0.3);
    for (let i = 1; i <= f.depth; i++) spr(g, L, HOLE.x, HOLE.y, ringOut(i) + 10, 0.08);
    g.globalCompositeOperation = 'source-over';
    // the vault: four rings in the faction colours, the frozen ones dark
    drawVault(g, f, t);
    // moods: gold where the planet gives, red where it fights, grey slashes where it is shut
    for (const k of Object.keys(f.moods)) {
      const m = f.moods[k], p = SITES[k]; if (!p || m === 'calm' || m === 'glassed') continue;
      if (/^hole\d/.test(k) && +k.slice(4) > f.depth) continue;
      const rad = (p.kind === 'level' ? 46 : p.r * 1.35);
      if (m === 'generous') spr(g, goldS(), p.x, p.y, rad, 0.55 + 0.15 * Math.sin(t * 2));
      if (m === 'hostile') spr(g, redS(), p.x, p.y, rad, 0.45 + 0.2 * Math.sin(t * 3.2));
      if (m === 'closed') { spr(g, whiteS(), p.x, p.y, rad, 0.8); g.strokeStyle = 'rgba(90,110,130,.6)'; g.lineWidth = 2; for (let d = -3; d <= 3; d++) { g.beginPath(); g.moveTo(p.x - 26 + d * 12, p.y + 22); g.lineTo(p.x - 8 + d * 12, p.y - 22); g.stroke(); } }
    }
    // steam off the vents
    const V = SITES.vents, S = steam();
    for (let i = 0; i < 10; i++) { const k = (t * 0.22 + i / 10) % 1, vx = V.x + [-10, 18, -30, 42][i % 4] + Math.sin(t + i) * 8 * k, vy = V.y + [-20, -6, 14, -26][i % 4] - k * 70; spr(g, S, vx, vy, 10 + k * 28, 0.55 * (1 - k)); }
    // glints on the mirrors, the spire's beacon
    if (!f.glassed.heliostat) { const k = Math.floor(t * 1.3) % 11; const a = Math.PI / 2 + (k - 5) * 0.24; spr(g, whiteS(), SITES.heliostat.x + Math.cos(a) * 66, SITES.heliostat.y - 6 + Math.sin(a) * 39, 9, 0.9); }
    if (!f.glassed.spire && Math.sin(t * 3) > 0) { g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(SITES.spire.x, SITES.spire.y, 4, 0, TAU); g.fill(); spr(g, redS(), SITES.spire.x, SITES.spire.y, 18, 0.7); }
    // the Overbuild: its target ringed once it is named; the terraformers at the edge of the chart, nearer as it comes
    if (f.obTarget && SITES[f.obTarget] && !f.glassed[f.obTarget]) { const p = SITES[f.obTarget]; g.setLineDash([10, 7]); g.lineDashOffset = -t * 20; g.strokeStyle = 'rgba(214,60,50,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, p.r + 18, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (f.terra > 0) for (let i = 0; i < 3; i++) { const k = f.terra, x = 1480 - k * 90 - i * 70, y = 120 + i * 120 + Math.sin(t * 0.4 + i) * 6; drawTerraformer(g, x, y, 0.8 + k * 0.6, t + i); }
    // people
    const px = Math.max(26, 15 / sc); // never smaller than about 15 screen px
    f.crowd.draw(g, px, t);
    // names inked on the chart (on a small map, for places with nothing on them right now): 14 px on screen, with a halo
    if (f.names && f.names.length) {
      g.font = `italic 700 ${15 / sc}px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const k of f.names) { const b = nameBox(k, sc); g.lineWidth = 4 / sc; g.strokeStyle = 'rgba(246,249,252,.95)'; g.strokeText(SITES[k].label, b.x + b.w / 2, b.y + b.h / 2); g.fillStyle = '#1b2a3a'; g.fillText(SITES[k].label, b.x + b.w / 2, b.y + b.h / 2); }
    }
    // Aether haze: violet fog drifting over the ice, thicker by the Hole, more of it as the gauge climbs
    const ae = clamp(f.aether / 40, 0, 1), HZ = haze();
    if (ae > 0.08) {
      const n = Math.round(4 + ae * 26);
      for (let i = 0; i < n; i++) {
        const sx = (i * 397 + 113) % W, sy = (i * 619 + 71) % H, dr = t * (6 + (i % 5) * 2);
        const x = ((sx + dr) % (W + 300)) - 150, y = sy + Math.sin(t * 0.2 + i) * 30;
        const near = Math.hypot(x - HOLE.x, y - HOLE.y) < 360 ? 1.4 : 1;
        spr(g, HZ, x, y, 120 + (i % 4) * 40, (0.1 + ae * 0.45) * near);
      }
      spr(g, HZ, HOLE.x, HOLE.y, 200 + ae * 140, 0.25 + ae * 0.5);
    }
    // the laser: a column of light down the shaft
    if (f.laser > 0) { const a = f.laser; spr(g, whiteS(), HOLE.x, HOLE.y, 70, a); g.strokeStyle = `rgba(255,190,240,${a})`; g.lineWidth = 9; g.beginPath(); g.moveTo(HOLE.x, HOLE.y - 300); g.lineTo(HOLE.x, HOLE.y); g.stroke(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 3; g.stroke(); for (let i = 0; i < 16; i++) { const an = i * 0.4 + t * 9, rr2 = 10 + (i * 7 % 30); g.fillStyle = `rgba(255,220,245,${a})`; g.fillRect(HOLE.x + Math.cos(an) * rr2, HOLE.y + Math.sin(an) * rr2 * 0.9, 3, 3); } }
    // passing effects: disasters, finds, the glassing
    for (const e of f.fx) drawFx(g, e, t, f);
    // where to look: the guided round and the sites you can send to pulse
    for (const k of f.hint || []) { const p = SITES[k]; if (!p) continue; const a = 0.5 + 0.5 * Math.sin(t * 4); g.strokeStyle = `rgba(255,236,170,${0.5 + a * 0.5})`; g.lineWidth = 3 / sc + 1.5; g.beginPath(); g.arc(p.x, p.y, (p.kind === 'level' ? 26 : p.r * 0.95) + a * 8, 0, TAU); g.stroke(); }
    if (f.sel && SITES[f.sel]) { const p = SITES[f.sel]; g.strokeStyle = '#fff3c4'; g.lineWidth = 3 / sc + 2; g.setLineDash([8, 6]); g.lineDashOffset = -t * 16; g.beginPath(); g.arc(p.x, p.y, (p.kind === 'level' ? 28 : p.r) + 6, 0, TAU); g.stroke(); g.setLineDash([]); }
    // a disaster or the glassing: the whole chart flashes
    if (f.flash > 0) { g.fillStyle = `rgba(170,130,255,${f.flash * 0.3})`; g.fillRect(0, 0, W, H); }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  function drawVault(g, f, t) {
    const { x, y } = C0;
    g.fillStyle = 'rgba(30,44,62,.35)'; g.beginPath(); g.arc(x + 4, y + 5, 33, 0, TAU); g.fill();
    g.fillStyle = '#3a4250'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; g.lineTo(x + Math.cos(a) * 33, y + Math.sin(a) * 33); } g.closePath(); g.fill(); g.strokeStyle = '#1d2733'; g.lineWidth = 1.5; g.stroke();
    ['zenith', 'dusk', 'verdant', 'forge'].forEach((k, i) => {
      const r = 27 - i * 6, fr = f.frozen && f.frozen[k];
      g.strokeStyle = FAC_COL[k]; g.globalAlpha = fr ? 0.22 : 0.75 + 0.25 * Math.sin(t * 1.3 + i); g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = 1;
      if (fr) { g.strokeStyle = '#e9f1f4'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, 0.3, 1.3); g.stroke(); }
    });
    g.fillStyle = '#e9f1f4'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
    // the vault door, facing the plaza
    g.fillStyle = '#c9a24f'; rr(g, x - 7, y + 28, 14, 7, 2); g.fill();
  }
  function drawDome(g, b, t) {
    const { x, y } = b.pos, r = 17;
    g.fillStyle = 'rgba(30,44,62,.3)'; g.beginPath(); g.arc(x + 3, y + 4, r + 1, 0, TAU); g.fill();
    const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.45, 1, x, y, r);
    if (b.on) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#dbe6ee'); gr.addColorStop(1, '#93a9bb'); } else { gr.addColorStop(0, '#9aa3ad'); gr.addColorStop(1, '#4d5662'); }
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(60,80,100,.45)'; g.lineWidth = 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y, r * (0.35 + i * 0.25), r, 0, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
    if (b.on) { g.fillStyle = 'rgba(255,200,120,.85)'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
    g.lineWidth = b.ctl ? 3.4 : 1.2; g.strokeStyle = b.ctl ? FAC_COL[b.ctl] : '#59646f'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    const mk = DOME_MARK[b.mark || 'other'];
    if (mk) { g.fillStyle = mk; g.strokeStyle = '#1d2733'; g.lineWidth = 1; g.beginPath(); if (b.shape === 'cross') { g.fillRect(x - 1.8, y - 6, 3.6, 12); g.fillRect(x - 6, y - 1.8, 12, 3.6); } else if (b.shape === 'square') { g.rect(x - 4.5, y - 4.5, 9, 9); g.fill(); g.stroke(); } else { g.arc(x, y, 5, 0, TAU); g.fill(); g.stroke(); } }
    if (b.fresh && t - b.fresh < 1) { const k = t - b.fresh; g.strokeStyle = `rgba(255,236,170,${1 - k})`; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + k * 30, 0, TAU); g.stroke(); }
  }
  function drawTerraformer(g, x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(30,24,34,.25)'; g.beginPath(); g.ellipse(18, 22, 40, 14, 0.3, 0, TAU); g.fill();
    g.strokeStyle = '#2b2430'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + t * 0.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 30, Math.sin(a) * 26); g.stroke(); }
    g.fillStyle = '#3a3040'; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.fillStyle = '#ff6a4a'; g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
    g.restore();
  }
  // passing effects. e: { type, site?, t0, dur, ... }
  function drawFx(g, e, t, f) {
    const k = (t - e.t0) / (e.dur || 2); if (k < 0 || k > 1) return;
    const fade = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
    const p = SITES[e.site] || C0;
    if (e.type === 'gold') { spr(g, goldS(), p.x, p.y, (p.r || 40) * (1.2 + k * 0.8), fade); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t, d = (p.r || 40) * (0.4 + k); g.fillStyle = `rgba(255,240,190,${fade})`; g.fillRect(p.x + Math.cos(a) * d - 2, p.y + Math.sin(a) * d * 0.8 - 2, 4, 4); } }
    else if (e.type === 'red') spr(g, redS(), p.x, p.y, (p.r || 40) * (1.4 + k * 0.6), fade * 0.9);
    else if (e.type === 'fog' || e.type === 'haze') { const n = 14; for (let i = 0; i < n; i++) { const x = -200 + k * (W + 400) * (0.7 + (i % 3) * 0.15), y = (i * 157) % H; spr(g, haze(), x - i * 60, y, 220, fade * 0.7); } }
    else if (e.type === 'wind') { g.strokeStyle = `rgba(255,255,255,${0.75 * fade})`; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const y = (i * 73) % H, x = ((i * 211 + (t - e.t0) * 900) % (W + 200)) - 100; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y + 6); g.stroke(); } }
    else if (e.type === 'whiteout') { for (const s of e.sites || []) { const q = SITES[s]; spr(g, whiteS(), q.x, q.y, q.r * 2.2, fade); } }
    else if (e.type === 'surge' || e.type === 'tremor' || e.type === 'collapse') { for (let i = 0; i < 3; i++) { const kk = (k * 2 + i / 3) % 1; g.strokeStyle = `rgba(${e.type === 'surge' ? '170,120,255' : '120,90,70'},${(1 - kk) * fade})`; g.lineWidth = 4; g.beginPath(); g.ellipse(HOLE.x, HOLE.y, HOLE.r * (0.5 + kk), HOLE.r * 0.92 * (0.5 + kk), 0, 0, TAU); g.stroke(); } if (e.type === 'surge') { g.strokeStyle = `rgba(60,40,90,${fade})`; g.lineWidth = 3; const r = rng(5); for (let i = 0; i < 6; i++) { let x = HOLE.x, y = HOLE.y; const a = r() * TAU; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += Math.cos(a + (r() - 0.5)) * 40 * Math.min(1, k * 3); y += Math.sin(a + (r() - 0.5)) * 40 * Math.min(1, k * 3); g.lineTo(x, y); } g.stroke(); } } }
    else if (e.type === 'storm') { // lightning walks between the domes
      const bs = f.buildings; if (bs.length > 1 && Math.sin(t * 22) > 0.2) { const r = rng(Math.floor(t * 8)); const a = bs[Math.floor(r() * bs.length)].pos, b = bs[Math.floor(r() * bs.length)].pos; g.strokeStyle = `rgba(230,215,255,${fade})`; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x, a.y - 200); let x = a.x, y = a.y - 200; for (let j = 0; j < 7; j++) { x = lerp(a.x, b.x, j / 6) + (r() - 0.5) * 30; y = lerp(a.y - 200, b.y, j / 6); g.lineTo(x, y); } g.stroke(); }
      spr(g, haze(), C0.x, C0.y, 320, fade * 0.6);
    }
    else if (e.type === 'frost') { g.strokeStyle = `rgba(255,255,255,${fade})`; g.lineWidth = 2; for (const b of f.buildings) { g.beginPath(); g.arc(b.pos.x, b.pos.y, 20, 0, TAU); g.stroke(); } spr(g, whiteS(), C0.x, C0.y, 200, fade * 0.5); }
    else if (e.type === 'gas') { for (let i = 0; i < 6; i++) spr(g, gasS(), HOLE.x + Math.cos(i + t * 0.5) * 40, HOLE.y + Math.sin(i * 1.7 + t * 0.4) * 30, 90 + k * 60, fade * 0.8); }
    else if (e.type === 'bloom') spr(g, haze(), HOLE.x, HOLE.y, HOLE.r * (1.2 + k), fade);
    else if (e.type === 'worms') { // something long comes up through the ice at the colony
      g.strokeStyle = `rgba(70,60,80,${fade})`; g.lineWidth = 12; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const bx = C0.x - 200 + i * 180, by = C0.y + 190 - i * 60; g.beginPath(); for (let j = 0; j <= 10; j++) { const x = bx + j * 10, y = by - Math.sin(j / 10 * Math.PI) * 50 * Math.min(1, k * 2) + Math.sin(t * 6 + j) * 3; j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    }
    else if (e.type === 'glass') { // the terraformers' beam, then the site fuses to glass
      spr(g, whiteS(), p.x, p.y, p.r * (1 + k * 1.5), fade); g.strokeStyle = `rgba(190,250,255,${fade})`; g.lineWidth = 14; g.beginPath(); g.moveTo(W + 50, -50); g.lineTo(p.x, p.y); g.stroke(); g.strokeStyle = `rgba(255,255,255,${fade})`; g.lineWidth = 4; g.stroke();
    }
    else if (e.type === 'build' || e.type === 'dust') { const b = e.pos || p; g.strokeStyle = e.type === 'build' ? `rgba(255,236,170,${1 - k})` : `rgba(140,130,120,${1 - k})`; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, 18 + k * 40, 0, TAU); g.stroke(); }
    else if (e.type === 'famine') { spr(g, whiteS(), SITES.food.x, SITES.food.y, 140, fade * 0.8); spr(g, whiteS(), C0.x, C0.y, 160, fade * 0.6); }
    else if (e.type === 'quiet') { spr(g, whiteS(), HOLE.x, HOLE.y, 260 * (1 - k * 0.5), fade * 0.5); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = 100 + k * 400; g.fillStyle = `rgba(230,240,255,${fade})`; g.fillRect(HOLE.x + Math.cos(a) * d, HOLE.y + Math.sin(a) * d * 0.7, 3, 3); } }
    else if (e.type === 'night') { g.fillStyle = `rgba(10,16,30,${fade * 0.45})`; g.fillRect(0, 0, W, H); }
  }
  M.drawFx = drawFx;
  // where a site's inked name sits (world units): under its art, or beside it where the chart is crowded
  const NAME_AT = { colony: [0, 1], salvage: [-0.15, 1.05], training: [0, 1.05], food: [0, 1.05], wreck: [0.1, 0.62], caves: [0, 1.0], heliostat: [0, 0.8], spire: [0, 1.15], vents: [1.05, -0.35], hole: [0, 1.0] };
  function nameBox(k, sc) {
    const p = SITES[k], a = NAME_AT[k] || [0, 1], h = 20 / sc, w = (SITES[k].label.length * 8.4 + 8) / sc;
    return { x: p.x + a[0] * p.r - (a[0] > 0.5 ? 0 : w / 2), y: p.y + a[1] * p.r + 2 / sc, w, h };
  }
  M.nameBox = nameBox;
})(window);
