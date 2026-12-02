/* Spirit of '76: the 2.5D battlefield. Painted hexes seen at an angle, raised hills, trees, farmhouses, stone walls
 * and redoubts, with little regiments of standing soldiers. Moves, volleys, charges and routs replay from st.fxq. */
(function (root) {
  'use strict';
  const SV = root.SV, TAU = Math.PI * 2, R3 = Math.sqrt(3);
  const COATS = {
    cont: { coat: '#24407a', face: '#e8d7a8', hat: '#1b1712', legs: '#e9e1c8' },
    mil: { coat: '#7a5a34', face: '#c9b38a', hat: '#4a3620', legs: '#8a7a5a', round: true },
    rif: { coat: '#8d8758', face: '#6a6440', hat: '#3c2f1e', legs: '#6e6040', round: true },
    fr: { coat: '#eeeae0', face: '#2f4f9a', hat: '#1b1712', legs: '#f2efe6' },
    brit: { coat: '#c0262c', face: '#1e2f6a', hat: '#141212', legs: '#ece6d4' },
    hes: { coat: '#2a3f6e', face: '#c63a32', hat: '#b9a26a', legs: '#e6dfc6', mitre: true },
    jag: { coat: '#2f5a36', face: '#b03028', hat: '#1b1712', legs: '#4a4a3a' }
  };
  const SIDE_COL = ['#2c56a8', '#c0262c'];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cache = new Map();
  function sprite(key, w, h, draw) { if (cache.has(key)) return cache.get(key); const c = mk(w, h); draw(c.getContext('2d')); cache.set(key, c); return c; }
  // a soldier, 40x80 at 2x scale; feet at (20,76)
  function soldier(nat, pose) {
    const C = COATS[nat] || COATS.cont;
    return sprite('s' + nat + pose, 40, 80, g => {
      g.translate(20, 0);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 76, 10, 3, 0, 0, TAU); g.fill();
      g.fillStyle = C.legs; g.fillRect(-6, 50, 5, 24); g.fillRect(1, 50, 5, 24);
      g.fillStyle = '#1a1410'; g.fillRect(-7, 72, 6, 4); g.fillRect(1, 72, 6, 4);
      // coat with tails and facings
      g.fillStyle = C.coat; g.beginPath(); g.moveTo(-9, 24); g.lineTo(9, 24); g.lineTo(11, 56); g.lineTo(-11, 56); g.closePath(); g.fill();
      g.fillStyle = C.face; g.fillRect(-3, 25, 6, 20);
      g.strokeStyle = '#f2ecdc'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, 26); g.lineTo(7, 48); g.moveTo(8, 26); g.lineTo(-7, 48); g.stroke();
      // head
      g.fillStyle = '#e2b48c'; g.beginPath(); g.arc(0, 18, 6, 0, TAU); g.fill();
      g.fillStyle = C.hat;
      if (C.mitre) { g.beginPath(); g.moveTo(-6, 15); g.lineTo(6, 15); g.lineTo(2, -2); g.lineTo(-2, -2); g.closePath(); g.fill(); }
      else if (C.round) { g.beginPath(); g.ellipse(0, 13, 10, 3, 0, 0, TAU); g.fill(); g.fillRect(-5, 6, 10, 7); }
      else { g.beginPath(); g.moveTo(-11, 14); g.lineTo(11, 14); g.lineTo(0, 7); g.closePath(); g.fill(); g.fillRect(-6, 8, 12, 6); }
      // musket at the shoulder (or levelled)
      g.strokeStyle = '#5a3a1e'; g.lineWidth = 2.4; g.beginPath();
      if (pose === 'aim') { g.moveTo(-4, 30); g.lineTo(18, 26); } else { g.moveTo(7, 52); g.lineTo(9, 4); }
      g.stroke(); g.strokeStyle = '#cfd4da'; g.lineWidth = 1.2; g.beginPath(); if (pose === 'aim') { g.moveTo(18, 26); g.lineTo(20, 25.6); } else { g.moveTo(9, 4); g.lineTo(9.3, -4); } g.stroke();
    });
  }
  function rider(nat) {
    const C = COATS[nat] || COATS.cont;
    return sprite('r' + nat, 70, 80, g => {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(35, 76, 24, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#5a3a24'; g.beginPath(); g.ellipse(35, 48, 22, 10, 0, 0, TAU); g.fill();
      g.fillRect(16, 50, 4, 24); g.fillRect(24, 52, 4, 22); g.fillRect(44, 52, 4, 22); g.fillRect(52, 50, 4, 24);
      g.beginPath(); g.moveTo(52, 44); g.lineTo(64, 30); g.lineTo(68, 36); g.lineTo(58, 50); g.closePath(); g.fill();
      g.fillStyle = '#2a1a10'; g.fillRect(10, 44, 6, 14);
      g.fillStyle = C.coat; g.fillRect(29, 22, 12, 22);
      g.fillStyle = '#e2b48c'; g.beginPath(); g.arc(35, 17, 5.5, 0, TAU); g.fill();
      g.fillStyle = '#1b1712'; g.beginPath(); g.moveTo(28, 13); g.lineTo(42, 13); g.lineTo(38, 4); g.lineTo(31, 4); g.closePath(); g.fill();
      g.strokeStyle = '#d9dde2'; g.lineWidth = 2; g.beginPath(); g.moveTo(41, 26); g.lineTo(56, 8); g.stroke();
    });
  }
  function cannonSprite() {
    return sprite('cannon', 70, 50, g => {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(35, 46, 26, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#6b4a26'; g.fillRect(10, 30, 36, 6);
      const br = g.createLinearGradient(0, 20, 0, 32); br.addColorStop(0, '#c9a35a'); br.addColorStop(1, '#6a4e1e');
      g.fillStyle = br; g.beginPath(); g.moveTo(20, 22); g.lineTo(64, 24); g.lineTo(64, 30); g.lineTo(20, 32); g.closePath(); g.fill();
      for (const x of [22, 44]) { g.strokeStyle = '#3e2a14'; g.lineWidth = 3; g.beginPath(); g.arc(x, 38, 8, 0, TAU); g.stroke(); g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.moveTo(x, 38); g.lineTo(x + Math.cos(a) * 8, 38 + Math.sin(a) * 8); } g.lineWidth = 1.2; g.stroke(); }
    });
  }
  function treeSprite(k) {
    return sprite('tree' + k, 50, 80, g => {
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(25, 76, 16, 4, 0, 0, TAU); g.fill();
      g.fillStyle = '#5a3c22'; g.fillRect(22, 50, 6, 26);
      const greens = k % 2 ? ['#2f5a2a', '#3d7033', '#4f8a3e'] : ['#2a4f2e', '#36663a', '#46804a'];
      if (k === 2) { for (let i = 0; i < 3; i++) { g.fillStyle = greens[i]; g.beginPath(); g.moveTo(25, 4 + i * 14); g.lineTo(45 - i * 2, 40 + i * 12); g.lineTo(5 + i * 2, 40 + i * 12); g.closePath(); g.fill(); } }
      else for (let i = 0; i < 3; i++) { g.fillStyle = greens[i]; g.beginPath(); g.arc(25 + (i - 1) * 7, 34 - i * 8, 17 - i * 3, 0, TAU); g.fill(); }
    });
  }
  function houseSprite(k) {
    return sprite('house' + k, 60, 60, g => {
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(6, 52, 50, 6);
      g.fillStyle = k ? '#d9c9a4' : '#b8644a'; g.fillRect(10, 28, 40, 26);
      g.fillStyle = '#4a3a30'; g.beginPath(); g.moveTo(6, 30); g.lineTo(30, 10); g.lineTo(54, 30); g.closePath(); g.fill();
      g.fillStyle = '#2a2420'; g.fillRect(38, 12, 5, 12);
      g.fillStyle = '#f3e3a8'; g.fillRect(16, 36, 7, 7); g.fillRect(37, 36, 7, 7); g.fillStyle = '#4a2e1e'; g.fillRect(26, 40, 8, 14);
    });
  }
  function flagSprite(side) {
    return sprite('flag' + side, 40, 70, g => {
      g.strokeStyle = '#3a2a18'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(6, 68); g.lineTo(6, 4); g.stroke();
      if (side === 0) { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#f4f0e6' : '#b32234'; g.fillRect(7, 5 + i * 3, 30, 3); } g.fillStyle = '#2c3e8a'; g.fillRect(7, 5, 13, 12); g.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.fillRect(13 + Math.cos(a) * 3.5, 11 + Math.sin(a) * 3.5, 1.5, 1.5); } }
      else { g.fillStyle = '#c4202a'; g.fillRect(7, 5, 30, 21); g.fillStyle = '#1f2e6a'; g.fillRect(7, 5, 14, 10); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(7, 5); g.lineTo(21, 15); g.moveTo(21, 5); g.lineTo(7, 15); g.moveTo(14, 5); g.lineTo(14, 15); g.moveTo(7, 10); g.lineTo(21, 10); g.stroke(); g.strokeStyle = '#c4202a'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, 5); g.lineTo(14, 15); g.moveTo(7, 10); g.lineTo(21, 10); g.stroke(); }
    });
  }
  // terrain tile textures
  function tile(t) {
    return sprite('tile' + t, 96, 96, g => {
      const base = { '.': ['#7c9a4a', '#6d8c40'], w: ['#4b6a32', '#3f5c2a'], h: ['#a3a060', '#8e8a50'], t: ['#9c8c6a', '#8a7a5a'], r: ['#2f6f94', '#2a6388'], f: ['#5d97a8', '#4d8796'], b: ['#2f6f94', '#2a6388'], s: ['#7c9a4a', '#6d8c40'], R: ['#9a8358', '#86704a'], m: ['#5f7a58', '#4e6a50'] }[t] || ['#7c9a4a', '#6d8c40'];
      const gr = g.createLinearGradient(0, 0, 96, 96); gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]); g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
      let x = t.charCodeAt(0) * 7 + 3; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${t === 'r' || t === 'b' || t === 'f' ? '220,240,255' : '30,40,10'},${rnd() * 0.18})`; g.fillRect(rnd() * 96, rnd() * 96, 2 + rnd() * 3, 1 + rnd() * 2); }
      if (t === 'f') for (let k = 0; k < 14; k++) { g.fillStyle = '#9a9a8a'; g.beginPath(); g.ellipse(rnd() * 96, rnd() * 96, 4, 3, 0, 0, TAU); g.fill(); }
      if (t === 'm') for (let k = 0; k < 40; k++) { g.strokeStyle = '#2f4a2a'; g.lineWidth = 1.5; const a = rnd() * 96, b = rnd() * 96; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 2, b - 8); g.stroke(); }
      if (t === 't') { g.fillStyle = 'rgba(120,100,70,.5)'; g.fillRect(40, 0, 16, 96); g.fillRect(0, 40, 96, 16); }
    });
  }

  // Bots are always watchable: before another side's move, volley, charge or march off the field, one beat rings the
  // unit it picked (and an officer's whole group when he orders several), then one marks where it goes (path dots, or
  // the target with its dice), then the animation plays. Your own moves skip the beats (you already know them), and so
  // does Fast bots (menu). Both renderers use this, so every screen plays the same steps from the game's fx queue.
  function leadSteps(e, hooks, U, show, view) {
    if (e.adv || !(hooks.stepwise && hooks.stepwise())) return [];
    const side = e.kind === 'order' ? e.side : U(e.u) ? U(e.u).side : null;
    if (side == null || (hooks.isMine && hooks.isMine(side))) return [];
    const beat = (kind, dur, ui, stage, hexes) => { let on = false; return { kind, seq: true, dur, tick: () => { if (on) return; on = true; show(ui); if (view) view(hexes); if (hooks.seq) hooks.seq({ stage, kind: e.kind, side, u: e.u, t: e.t, units: e.units, dice: e.dice, steps: e.path ? e.path.length : 0, cannon: !!e.cannon }); if (stage !== 'target' && hooks.sound) hooks.sound('pick'); }, end: () => show(null) }; };
    if (e.kind === 'order') { if (!e.units || e.units.length < 2) return []; const hx = e.units.map(U).filter(Boolean).map(u => u.at); return [beat('seqOrder', 0.9, { group: hx }, 'order', hx)]; }
    if (!['move', 'fire', 'charge', 'exit'].includes(e.kind)) return [];
    const u = U(e.u); if (!u) return [];
    const hx = [u.at].concat(e.kind === 'move' ? e.path : e.kind === 'exit' ? [] : [e.at]);
    const tgt = e.kind === 'move' ? { sel: u.at, moves: e.path.slice() } : e.kind === 'exit' ? { sel: u.at } : { sel: u.at, [e.kind]: [{ at: e.at, dice: e.dice.length }] };
    return [beat('seqSelect', 0.8, { sel: u.at }, 'select', hx), beat('seqTarget', 1.0, tgt, 'target', hx)];
  }

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let vw = 1, vh = 1, dpr = 1, st = null, vis = null, viewer = 0, ui = {}, lastSeq = 0, t = 0, rot = 0;
    const queue = []; let cur = null;
    let baseUI = {}, seqUI = null, seqOn = false, held = false, skipAll = false, replaying = false; // the bot beats (leadSteps), pause and Skip
    const showSeq = s => { seqUI = s; ui = s || baseUI; if (s) seqOn = true; };
    const over = {}, parts = [], labels = [], diceShow = []; let shake = 0;
    const view = { z: 1, x: 0, y: 0 };
    const ANG = [{ d: 1.2, ht: 1.0, blk: 1.0 }, { d: 1.9, ht: 2.2, blk: 0.82 }, { d: 4.5, ht: 4.3, blk: 0.62 }];
    let angle = 1; try { const a = localStorage.getItem('sv:view'); if (a != null && +a >= 0 && +a <= 2) angle = +a; } catch (e) { /* blocked */ }
    let proj = null;
    const GW = SV.W + 0.5, GH = (SV.H - 1) * 0.866 + 1.155;
    const clone = o => JSON.parse(JSON.stringify(o));
    function resize() { const r = canvas.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = Math.max(1, r.width); vh = Math.max(1, r.height); canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); camera(); }
    function camera() {
      const tall = Math.max(0, Math.min(1.2, vh / vw - 0.9)), A = ANG[angle];
      const W = GW + 0.6, H = GH + 0.6, d = H * A.d, ht = H * A.ht * (1 + tall * (angle === 2 ? 0 : 0.6)), padTop = vh * 0.12, padBot = vh * 0.03;
      const F = Math.min(vw * 0.96 * d / W, (vh - padTop - padBot) / (ht / d - ht / (H + d) + 1.0 / d));
      // centre the field (with room above it for standing troops)
      const near = ht * F / d, far = ht * F / (H + d), mid = (padTop + vh - padBot) / 2 + 0.25 * F / d;
      proj = { W, H, d, ht, F, hy: Math.min(vh - padBot - F * 0.1 / d - near, mid - (near + far) / 2), cx: vw / 2 };
    }
    // grid point (x across, y down, in hex units) -> screen; z lifts it
    function P(x, y, z) {
      if (rot) { x = GW - x; y = GH - y; }
      const X = x - GW / 2, Z = proj.H - 0.3 - y, k = proj.F / (Z + proj.d);
      return [proj.cx + X * k, proj.hy + proj.ht * k - (z || 0) * k, k];
    }
    function unP(sx, sy) { const Z = proj.ht * proj.F / (sy - proj.hy) - proj.d, X = (sx - proj.cx) * (Z + proj.d) / proj.F; let x = X + GW / 2, y = proj.H - 0.3 - Z; if (rot) { x = GW - x; y = GH - y; } return [x, y]; }
    const hc = i => { const [c, r] = SV.cr(i); return [c + (r & 1 ? 0.5 : 0) + 0.5, r * 0.866 + 0.577]; };
    const elev = i => { const t = st.map[i]; return t === 'h' ? 0.22 : t === 'R' ? 0.26 : 0; };
    const corners = i => { const [x, y] = hc(i); const out = []; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * Math.PI / 3; out.push([x + Math.cos(a) * 0.577, y + Math.sin(a) * 0.577]); } return out; };
    function hexPath(i, z, shrink) {
      const [x0, y0] = hc(i); ctx.beginPath();
      corners(i).forEach(([x, y], k) => { const p = P(x0 + (x - x0) * (shrink || 1), y0 + (y - y0) * (shrink || 1), z); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.closePath();
    }
    function cellAt(sx, sy) {
      if (!proj || sy <= proj.hy) return -1;
      const [x, y] = unP(sx, sy); let best = -1, bd = 0.6;
      for (let i = 0; i < SV.W * SV.H; i++) { const [cx, cy] = hc(i), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i; } }
      return best;
    }
    function setState(s, view_, uiState) {
      const first = !st || s.gid !== st.gid;
      st = s; viewer = view_; baseUI = uiState || {}; ui = seqUI || baseUI;
      const sc = SV.SCENARIOS[s.bi], want = viewer != null && sc && sc.home[viewer] === 'top' ? 1 : viewer == null && sc && sc.home[0] === 'top' ? 1 : 0; // your own edge is always at the bottom
      if (want !== rot || first) { rot = want; camera(); }
      if (first || !vis) { vis = clone(st); lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; for (const k in over) delete over[k]; return; }
      for (const e of st.fxq || []) if (e.seq > lastSeq) { queue.push(e); lastSeq = e.seq; }
      if (!queue.length && !cur) vis = clone(st);
    }
    const busy = () => !!cur || queue.length > 0;

    // ---------- animations ----------
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const step = (dur, tick, end) => ({ dur, tick: tick || (() => { }), end: end || (() => { }) });
    const U = id => vis.units[id];
    // zoomed in on a phone: bring the action into view
    function viewHexes(hx) { if (view.z <= 1 || !hx.length) return; let sx = 0, sy = 0; for (const i of hx) { const [x, y] = hc(i), p = P(x, y, elev(i)); sx += p[0]; sy += p[1]; } sx /= hx.length; sy /= hx.length; const X = sx * view.z + view.x, Y = sy * view.z + view.y; if (X > vw * 0.1 && X < vw * 0.9 && Y > vh * 0.15 && Y < vh * 0.85) return; view.x = vw / 2 - sx * view.z; view.y = vh / 2 - sy * view.z; clampView(); }
    function begin(e) {
      const lead = skipAll ? [] : leadSteps(e, replaying ? Object.assign({}, hooks, { isMine: () => false }) : hooks, U, showSeq, viewHexes), steps = begin0(e, lead.length > 0);
      for (const s of steps) s.kind = s.kind || e.kind;
      // the moment the effect lands: the UI says what it gained or cost (help.js flows)
      return lead.concat(steps, [Object.assign(step(0.01, null, () => { if (hooks.beat && !replaying) hooks.beat(e); }), { kind: e.kind })]);
    }
    function begin0(e, slow) {
      if (e.kind === 'move' || e.kind === 'retreat') {
        const pts = [e.from].concat(e.path).map(hc), u = U(e.u); if (!u) return [];
        return [step(Math.max(slow ? 0.8 : 0, 0.32 * e.path.length + 0.1), k => { const x = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i; over[e.u] = { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, walk: true, z: 0 }; }, () => { delete over[e.u]; u.at = e.path[e.path.length - 1]; hooks.sound && hooks.sound('step'); })];
      }
      if (e.kind === 'fire' || e.kind === 'back' || e.kind === 'charge') {
        const a = U(e.u), tg = U(e.t); if (!a || !tg) return [];
        const A = hc(a.at), B = hc(tg.at), steps = [];
        if (e.kind === 'charge') steps.push(step(0.35, k => { const l = Math.sin(k * Math.PI) * 0.45; over[e.u] = { x: A[0] + (B[0] - A[0]) * l, y: A[1] + (B[1] - A[1]) * l, walk: true }; }, () => { delete over[e.u]; hooks.sound && hooks.sound('clash'); spark(B); }));
        else steps.push(step(0.5, k => { over[e.u] = { x: A[0], y: A[1], aim: true }; if (k > 0.3 && !over[e.u].shot) { over[e.u].shot = true; smoke(A, B, e.cannon); hooks.sound && hooks.sound(e.cannon ? 'boom' : 'volley'); } }, () => { delete over[e.u]; if (e.cannon) { cannonBall(A, B); } }));
        steps.push(step(0.9, () => { }, () => { }));
        diceAt(B, e.dice, steps);
        return steps;
      }
      if (e.kind === 'broken') { const u = U(e.u); if (!u) return []; const B = hc(e.at); return [step(0.8, k => { over[e.u] = { x: B[0], y: B[1], fall: k }; }, () => { delete over[e.u]; u.alive = false; label('Broken!', B, '#ffcf8a'); hooks.sound && hooks.sound('hit'); })]; }
      if (e.kind === 'exit') { const u = U(e.u); if (!u) return []; const B = hc(e.at); return [step(0.7, k => { over[e.u] = { x: B[0], y: B[1] + (rotDir(u) * k * 0.8), alpha: 1 - k, walk: true }; }, () => { delete over[e.u]; u.alive = false; })]; }
      if (e.kind === 'objective') return [step(0.8, null, () => { label('🔥 ' + e.label + '!', hc(e.at), '#ffd56b'); hooks.sound && hooks.sound('win'); })];
      if (e.kind === 'order') return [step(0.01, null, () => { e.units.forEach(id => { const u = U(id); if (u) u.ordered = true; }); })];
      if (e.kind === 'turn' || e.kind === 'over' || e.kind === 'endTurn') return [step(0.05, null, () => { hooks[e.kind] && hooks[e.kind](e); })];
      return [];
    }
    const rotDir = u => { const o = SV.SCENARIOS[st.bi].obj.find(x => x.type === 'exit' && x.side === u.side); return o && o.edge === 0 ? -1 : 1; };
    function diceAt(B, dice, steps) { steps[steps.length - 1].tick = k => { if (!diceShow.length || diceShow[0].B !== B) diceShow.splice(0, diceShow.length, { B, dice, t0: t }); }; steps[steps.length - 1].end = () => { diceShow.length = 0; }; }
    function smoke(A, B, big) {
      const dx = B[0] - A[0], dy = B[1] - A[1], n = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < (big ? 14 : 22); i++) parts.push({ x: A[0] + dx / n * 0.3 + (Math.random() - 0.5) * 0.4, y: A[1] + dy / n * 0.3 + (Math.random() - 0.5) * 0.3, z: 0.35, vx: dx / n * 0.25 + (Math.random() - 0.5) * 0.1, vy: dy / n * 0.25, vz: 0.15, life: 1.6 + Math.random(), t0: t, r: big ? 0.16 : 0.1, col: 'rgba(235,232,225,', smoke: 1 });
      for (let i = 0; i < 6; i++) parts.push({ x: A[0] + dx / n * 0.35, y: A[1] + dy / n * 0.35, z: 0.35, vx: dx / n * 2, vy: dy / n * 2, vz: 0, life: 0.12, t0: t, r: 0.05, col: 'rgba(255,220,120,' });
    }
    function cannonBall(A, B) { parts.push({ ball: 1, A, B, t0: t, life: 0.5 }); setTimeout(() => { for (let i = 0; i < 16; i++) parts.push({ x: B[0], y: B[1], z: 0.05, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, vz: 1 + Math.random(), life: 0.7, t0: t, r: 0.04, col: 'rgba(110,90,60,', grav: 1 }); shake = 6; }, 500); }
    function spark(B) { for (let i = 0; i < 14; i++) parts.push({ x: B[0], y: B[1], z: 0.4, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: Math.random() * 1.5, life: 0.4, t0: t, r: 0.03, col: 'rgba(255,230,150,' }); }
    function label(text, B, col) { labels.push({ text, B, t0: t, col }); }

    let lastT = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; t += dt;
      if (!held) {
        if (!cur && queue.length) cur = { steps: begin(queue.shift()), i: 0, k: 0 };
        if (cur) { const s = cur.steps[cur.i]; if (!s) { cur = null; if (!queue.length) { vis = clone(st); seqEnd(); hooks.idle && hooks.idle(); } } else { cur.k += dt / (skipAll ? Math.min(s.dur, 0.06) : s.dur); s.tick(Math.min(1, cur.k)); if (cur.k >= 1) { s.end(); cur.i++; cur.k = 0; } } }
      }
      shake = Math.max(0, shake - dt * 25);
      draw(); root.requestAnimationFrame(frame);
    }
    function seqEnd() { skipAll = false; replaying = false; seqUI = null; ui = baseUI; if (seqOn) { seqOn = false; hooks.seq && hooks.seq(null); } }
    // pass and play: after the hand-over, the other side's turn plays again, step by step, from where it began
    function replay(from, events) { if (!st || busy() || !events.length) return false; vis = clone(from); for (const k in over) delete over[k]; replaying = true; for (const e of events) if (!/^(turn|endTurn|over)$/.test(e.kind)) queue.push(e); return true; }
    // a tap skips one step of a bot's move; Skip (all) plays the rest of it at once
    function skip(all) { if (all) skipAll = true; if (cur && cur.steps[cur.i]) cur.k = Math.max(cur.k, 1); }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, vh); bg.addColorStop(0, '#d9c7a0'); bg.addColorStop(0.5, '#a4855a'); bg.addColorStop(1, '#5a4128'); ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
      if (!st || !vis || !proj) return;
      ctx.save(); ctx.translate(view.x + (Math.random() - 0.5) * shake, view.y + (Math.random() - 0.5) * shake); ctx.scale(view.z, view.z);
      drawTable(); drawHexes(); drawMarks(); drawStanding(); drawMarkers(); drawParts(); drawDice(); drawLabels();
      ctx.restore();
      const vg = ctx.createRadialGradient(vw / 2, vh * 0.6, Math.min(vw, vh) * 0.35, vw / 2, vh * 0.6, Math.max(vw, vh) * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,20,5,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
    }
    function drawTable() {
      const m = 0.5, pts = [P(-m, -m), P(GW + m, -m), P(GW + m, GH + m), P(-m, GH + m)];
      ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
      const g = ctx.createLinearGradient(0, pts[0][1], 0, pts[2][1]); g.addColorStop(0, '#e9dcb8'); g.addColorStop(1, '#cdb98a'); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#5a3e22'; ctx.lineWidth = 6; ctx.stroke();
      const a = P(-m, GH + m), b = P(GW + m, GH + m); ctx.fillStyle = '#4a321c'; ctx.fillRect(a[0], a[1], b[0] - a[0], Math.max(8, 18 * a[2] / 60));
    }
    const order = () => { const n = SV.W * SV.H, ids = []; for (let i = 0; i < n; i++) ids.push(i); return ids.sort((a, b) => (rot ? -1 : 1) * (hc(a)[1] - hc(b)[1])); };
    function drawHexes() {
      for (const i of order()) {
        const t0 = st.map[i], z = elev(i);
        if (z) { // a raised hill: side walls toward the viewer
          const cs = corners(i);
          for (let k = 0; k < 6; k++) { const a = cs[k], b = cs[(k + 1) % 6]; const pa = P(a[0], a[1], 0), pb = P(b[0], b[1], 0), qa = P(a[0], a[1], z), qb = P(b[0], b[1], z); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(qb[0], qb[1]); ctx.lineTo(qa[0], qa[1]); ctx.closePath(); ctx.fillStyle = t0 === 'R' ? '#6e5634' : '#7a7442'; ctx.fill(); }
        }
        hexPath(i, z); ctx.save(); ctx.clip();
        const [x, y] = hc(i), a = P(x - 0.6, y - 0.6, z), b = P(x + 0.6, y + 0.6, z);
        ctx.drawImage(tile(t0), Math.min(a[0], b[0]) - 2, Math.min(a[1], b[1]) - 2, Math.abs(b[0] - a[0]) + 4, Math.abs(b[1] - a[1]) + 4);
        if (t0 === 'r' || t0 === 'b' || t0 === 'f') { ctx.strokeStyle = 'rgba(230,245,255,.35)'; ctx.lineWidth = 1.2; for (let k = 0; k < 3; k++) { const yy = y - 0.4 + ((k / 3 + t * 0.15 + x * 0.13) % 1) * 0.8, p0 = P(x - 0.6, yy), p1 = P(x + 0.6, yy); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, p0[1] - 2, p1[0], p1[1]); ctx.stroke(); } }
        if (z) { ctx.fillStyle = 'rgba(255,250,210,.12)'; ctx.fill(); }
        ctx.restore();
        hexPath(i, z); ctx.strokeStyle = 'rgba(40,30,10,.32)'; ctx.lineWidth = 1; ctx.stroke();
        if (t0 === 'b') { const p0 = P(x, y - 0.5), p1 = P(x, y + 0.5); ctx.strokeStyle = '#7a5530'; ctx.lineWidth = Math.max(4, p0[2] * 0.25); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }
        if (t0 === 'R') { hexPath(i, z, 0.78); ctx.strokeStyle = '#4e3a1e'; ctx.lineWidth = Math.max(3, P(x, y)[2] * 0.09); ctx.stroke(); hexPath(i, z, 0.62); ctx.strokeStyle = '#8a6c3c'; ctx.lineWidth = 2; ctx.stroke(); }
      }
    }
    function drawMarks() {
      const glow = 0.55 + 0.45 * Math.sin(t * 5);
      const mark = (i, fill, stroke, w) => { hexPath(i, elev(i), 0.9); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w || 3; ctx.stroke(); } };
      if (ui.moves) for (const i of ui.moves) mark(i, `rgba(255,214,90,${0.16 + 0.1 * glow})`, 'rgba(255,214,90,.65)', 1.5);
      if (ui.sel != null) mark(ui.sel, 'rgba(255,240,180,.25)', '#fff3c0', 3.5);
      if (ui.group) for (const i of ui.group) mark(i, `rgba(255,240,180,${0.18 + 0.14 * glow})`, '#fff3c0', 3);
      if (ui.hover != null && ui.hover >= 0) mark(ui.hover, null, 'rgba(255,255,255,.7)', 2);
    }
    // everything standing, back to front
    function drawStanding() {
      const items = [];
      for (let i = 0; i < SV.W * SV.H; i++) {
        const t0 = st.map[i], [x, y] = hc(i), z = elev(i);
        if (t0 === 'w') [[-0.22, -0.18, 0], [0.2, -0.1, 1], [-0.05, 0.2, 2], [0.26, 0.24, 0]].forEach(([dx, dy, k], n) => items.push({ y: y + dy, d: () => { const p = P(x + dx, y + dy, z); const s = treeSprite((k + i) % 3), sc = p[2] / 115; ctx.drawImage(s, p[0] - 25 * sc, p[1] - 76 * sc, 50 * sc, 80 * sc); } }));
        if (t0 === 't') [[-0.2, -0.12, 0], [0.22, 0.05, 1], [-0.08, 0.24, 0]].forEach(([dx, dy, k]) => items.push({ y: y + dy, d: () => { const p = P(x + dx, y + dy, z); const sc = p[2] / 160, s = houseSprite((k + i) % 2); ctx.drawImage(s, p[0] - 30 * sc, p[1] - 56 * sc, 60 * sc, 60 * sc); } }));
        if (t0 === 's') items.push({ y: y + 0.05, d: () => wall(i) });
      }
      // objectives: a flag in the holder's colours
      const sc0 = SV.SCENARIOS[st.bi];
      sc0.obj.forEach((o, k) => { if (!o.hex) return; const i = SV.idx(o.hex[0], o.hex[1]), [x, y] = hc(i); items.push({ y: y - 0.3, d: () => { const p = P(x - 0.3, y - 0.3, elev(i)), c = st.ctrl[k], sc = p[2] / 110; if (c === 0 || c === 1) ctx.drawImage(flagSprite(c), p[0] - 6 * sc, p[1] - 68 * sc, 40 * sc, 70 * sc); else { ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 60 * sc); ctx.stroke(); ctx.fillStyle = '#f4ead0'; ctx.fillRect(p[0], p[1] - 60 * sc, 24 * sc, 14 * sc); } const lab = `${o.label} ★${o.vp}`; ctx.font = `800 ${Math.max(10, 11 * sc * 1.4)}px "Barlow Semi Condensed", Arial`; ctx.textAlign = 'center'; const w = ctx.measureText(lab).width + 8; ctx.fillStyle = 'rgba(30,20,8,.75)'; ctx.fillRect(p[0] - w / 2, p[1] + 2, w, 15); ctx.fillStyle = c === 0 ? '#bcd0ff' : c === 1 ? '#ffc0b8' : '#f4ead0'; ctx.fillText(lab, p[0], p[1] + 13); } }); });
      for (const u of vis.units) {
        const o = over[u.id]; if (!u.alive && !o) continue;
        const [x, y] = o ? [o.x, o.y] : hc(u.at);
        items.push({ y: y + 0.01, d: () => regiment(u, x, y, o) });
      }
      items.sort((a, b) => (rot ? -1 : 1) * (a.y - b.y));
      hits.length = 0;
      for (const it of items) it.d();
    }
    function wall(i) {
      const [x, y] = hc(i), a = P(x - 0.45, y + 0.1), b = P(x + 0.45, y - 0.05), h = a[2] * 0.08;
      ctx.fillStyle = '#8c8a80'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0], b[1] - h); ctx.lineTo(a[0], a[1] - h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a584e'; ctx.lineWidth = 1; for (let k = 1; k < 8; k++) { const f = k / 8; ctx.beginPath(); ctx.moveTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); ctx.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - h); ctx.stroke(); }
    }
    const hits = [];
    function regiment(u, x, y, o) {
      const i = u.at, z = o ? 0 : elev(i), p = P(x, y, z), k = p[2], s = k / 82 * ANG[angle].blk;
      const alpha = o && o.alpha != null ? o.alpha : 1, fall = o && o.fall ? o.fall : 0;
      ctx.globalAlpha = Math.max(0, alpha * (1 - fall * 0.8));
      const mineMark = u.side === viewer;
      // base: a coloured ring in the side's colour, gold if it's yours and ordered
      ctx.beginPath(); ctx.ellipse(p[0], p[1], 0.42 * k, 0.15 * k, 0, 0, TAU);
      ctx.fillStyle = 'rgba(20,14,6,.28)'; ctx.fill(); ctx.lineWidth = Math.max(2, k * 0.035);
      ctx.strokeStyle = u.ordered && st.turn === u.side ? '#ffd65a' : SIDE_COL[u.side]; ctx.stroke();
      const spent = st.turn === u.side && u.ordered && (u.fired || u.charged) && !o;
      if (spent) ctx.globalAlpha *= 0.6;
      const walk = o && o.walk ? Math.sin(t * 14) : 0, aim = o && o.aim;
      if (u.type === 'cannon') {
        const cs = cannonSprite(); ctx.save(); ctx.translate(p[0], p[1]); if ((u.side === 0) !== !rot) ctx.scale(-1, 1); ctx.drawImage(cs, -35 * s, -46 * s, 70 * s, 50 * s); ctx.restore();
        for (let n = 0; n < Math.min(2, u.str); n++) { const sp = soldier(u.nat, 'shoulder'); ctx.drawImage(sp, p[0] + (n ? 0.26 : -0.32) * k - 20 * s * 0.8, p[1] - 76 * s * 0.8 + 0.06 * k, 40 * s * 0.8, 80 * s * 0.8); }
      } else if (u.type === 'dragoon') {
        for (let n = 0; n < u.str; n++) { const dx = (n - (u.str - 1) / 2) * 0.24, dy = (n % 2) * 0.06, sp = rider(u.nat); ctx.save(); ctx.translate(p[0] + dx * k, p[1] + dy * k - Math.abs(walk) * 2); if (fall) ctx.rotate(fall * 1.2 * (n % 2 ? 1 : -1)); if ((u.side === 0) === !!rot) ctx.scale(-1, 1); ctx.drawImage(sp, -35 * s * 0.8, -76 * s * 0.8, 70 * s * 0.8, 80 * s * 0.8); ctx.restore(); }
      } else {
        const n = u.str, cols = Math.min(n, 3);
        for (let m = 0; m < n; m++) {
          const row = Math.floor(m / cols), col = m % cols, dx = (col - (cols - 1) / 2) * 0.2 + row * 0.1, dy = -row * 0.12 + (col % 2) * 0.03;
          const sp = soldier(u.nat, aim ? 'aim' : 'shoulder'); ctx.save(); ctx.translate(p[0] + dx * k, p[1] + dy * k - (walk && m % 2 ? Math.abs(walk) * 2 : 0)); if (fall) ctx.rotate(fall * 1.4 * (m % 2 ? 1 : -1)); if (aim && (u.side === 1) !== !!rot) ctx.scale(-1, 1); ctx.drawImage(sp, -20 * s, -76 * s, 40 * s, 80 * s); ctx.restore();
        }
      }
      if (u.o) { const f = flagSprite(u.side); ctx.drawImage(f, p[0] - 0.42 * k - 6 * s, p[1] - 0.02 * k - 68 * s * 1.1, 40 * s * 1.1, 70 * s * 1.1); }
      ctx.globalAlpha = 1;
      // strength pips
      if (!fall) {
        const bx = p[0] + 0.36 * k, by = p[1] - 0.02 * k, r = Math.max(6, 0.08 * k);
        ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fillStyle = mineMark ? '#fff3c4' : '#f4ead0'; ctx.fill(); ctx.strokeStyle = SIDE_COL[u.side]; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#2a1c0c'; ctx.font = `900 ${Math.round(r * 1.3)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(u.str), bx, by + 0.5);
        if (mineMark && st.phase === 'play' && st.turn === viewer && u.ordered && !spent) { ctx.font = `${Math.round(r * 1.2)}px sans-serif`; ctx.fillText('✦', bx, by - r * 1.7); }
      }
      if (!o && u.alive) hits.push({ i: u.at, x0: p[0] - 0.42 * k, x1: p[0] + 0.45 * k, y0: p[1] - 0.8 * k * ANG[angle].blk, y1: p[1] + 0.12 * k });
    }
    // where the selected unit can act: drawn above everything
    function drawMarkers() {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      const at = (i, fn) => { const [x, y] = hc(i), p = P(x, y, elev(i)); fn(p[0], p[1], p[2]); };
      if (ui.moves) for (const i of ui.moves) at(i, (x, y, k) => { ctx.save(); ctx.shadowColor = '#ffd76b'; ctx.shadowBlur = 10; ctx.fillStyle = `rgba(255,215,107,${0.6 + pulse * 0.35})`; ctx.beginPath(); ctx.ellipse(x, y, 0.13 * k, 0.07 * k, 0, 0, TAU); ctx.fill(); ctx.restore(); });
      const ring = (x, y, k, col, sym) => { const yy = y - 0.45 * k * ANG[angle].blk, r = 0.24 * k * (1 + pulse * 0.08); ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.5, k * 0.04); ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.stroke(); ctx.restore(); ctx.font = `900 ${Math.max(12, k * 0.22)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(sym, x, yy); };
      if (ui.fire) for (const f of ui.fire) at(f.at, (x, y, k) => { ring(x, y, k, '#ff5a4e', '◎'); ctx.font = `900 ${Math.max(11, k * 0.15)}px Georgia`; ctx.fillStyle = '#fff4d0'; ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 3; ctx.strokeText(f.dice + '🎲', x, y - 0.8 * k * ANG[angle].blk); ctx.fillText(f.dice + '🎲', x, y - 0.8 * k * ANG[angle].blk); });
      if (ui.charge) for (const f of ui.charge) at(f.at, (x, y, k) => { ring(x, y, k, '#ffa53a', '⚔'); ctx.font = `900 ${Math.max(11, k * 0.15)}px Georgia`; ctx.fillStyle = '#fff4d0'; ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 3; ctx.strokeText(f.dice + '🎲', x, y - 0.8 * k * ANG[angle].blk); ctx.fillText(f.dice + '🎲', x, y - 0.8 * k * ANG[angle].blk); });
    }
    function drawParts() {
      for (let n = parts.length - 1; n >= 0; n--) {
        const q = parts[n], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(n, 1); continue; }
        if (q.ball) { const x = q.A[0] + (q.B[0] - q.A[0]) * a, y = q.A[1] + (q.B[1] - q.A[1]) * a, p = P(x, y, 0.4 + Math.sin(a * Math.PI) * 0.8); ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2, p[2] * 0.04), 0, TAU); ctx.fill(); continue; }
        const tt = t - q.t0, p = P(q.x + q.vx * tt, q.y + q.vy * tt, q.z + q.vz * tt - (q.grav ? 3 * tt * tt : 0));
        ctx.fillStyle = q.col + (q.smoke ? 0.55 * (1 - a) : 1 - a) + ')';
        ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, q.r * p[2] * (q.smoke ? 1 + a * 2 : 1)), 0, TAU); ctx.fill();
      }
    }
    function drawDice() {
      for (const d of diceShow) {
        const p = P(d.B[0], d.B[1], 0.9), k = p[2], sz = Math.max(16, k * 0.2), n = d.dice.length;
        d.dice.forEach((v, m) => {
          const x = p[0] + (m - (n - 1) / 2) * sz * 1.2, y = p[1] - sz;
          ctx.fillStyle = v >= 5 ? '#c0262c' : v === 1 ? '#f4f0e0' : '#e8dcc0'; ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - sz / 2, y - sz / 2, sz, sz, 4) : ctx.rect(x - sz / 2, y - sz / 2, sz, sz); ctx.fill(); ctx.stroke();
          ctx.fillStyle = v >= 5 ? '#fff' : '#2a1a0a'; ctx.font = `900 ${sz * 0.7}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(v >= 5 ? '✸' : v === 1 ? '⚑' : String(v), x, y + 1);
        });
      }
    }
    function drawLabels() {
      for (let n = labels.length - 1; n >= 0; n--) {
        const l = labels[n], a = (t - l.t0) / 1.8; if (a >= 1) { labels.splice(n, 1); continue; }
        const p = P(l.B[0], l.B[1], 1.2), y = p[1] - a * 30;
        ctx.globalAlpha = a < 0.8 ? 1 : (1 - a) / 0.2; ctx.font = `900 ${Math.max(15, Math.min(24, p[2] * 0.26))}px "IM Fell English SC", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(l.text).width + 18; ctx.fillStyle = 'rgba(40,26,10,.88)'; ctx.fillRect(p[0] - w / 2, y - 15, w, 30); ctx.fillStyle = l.col; ctx.fillText(l.text, p[0], y + 1); ctx.globalAlpha = 1;
      }
    }

    // ---------- input ----------
    function hit(sx, sy) { sx = (sx - view.x) / view.z; sy = (sy - view.y) / view.z; for (let n = hits.length - 1; n >= 0; n--) { const b = hits[n]; if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) return b.i; } return cellAt(sx, sy); }
    function clampView() { view.z = Math.max(1, Math.min(3.2, view.z)); if (view.z === 1) { view.x = 0; view.y = 0; return; } view.x = Math.min(0, Math.max(vw - vw * view.z, view.x)); view.y = Math.min(vh * 0.1, Math.max(vh - vh * view.z, view.y)); }
    function zoomAt(sx, sy, f) { const z0 = view.z; view.z = Math.max(1, Math.min(3.2, view.z * f)); view.x = sx - (sx - view.x) * view.z / z0; view.y = sy - (sy - view.y) * view.z / z0; clampView(); }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); canvas.setPointerCapture(e.pointerId); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; } const [sx, sy] = local(e); down = { x: sx, y: sy, vx: view.x, vy: view.y, cell: hit(sx, sy), moved: false }; });
    canvas.addEventListener('pointermove', e => {
      const [sx, sy] = local(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoomAt(pinch.m[0], pinch.m[1], pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d / view.z); return; }
      if (down) { if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (down.cell >= 0 && hooks.dragStart) down.drag = hooks.dragStart(down.cell); } if (down.drag) hooks.dragOver && hooks.dragOver(hit(sx, sy)); else if (down.moved && view.z > 1) { view.x = down.vx + sx - down.x; view.y = down.vy + sy - down.y; clampView(); } return; }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hit(sx, sy), sx, sy);
    });
    canvas.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; down = null; return; } const [sx, sy] = local(e), c = hit(sx, sy), d = down; down = null; if (!d) return; if (d.drag) return hooks.drop && hooks.drop(c); if (!d.moved) { if (seqOn && cur) return skip(false); hooks.onTap && hooks.onTap(c, sx, sy); } });
    canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; if (down && down.drag && hooks.drop) hooks.drop(-1); down = null; });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(-1); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = local(e); zoomAt(sx, sy, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    root.addEventListener('resize', resize); if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas);
    resize(); root.requestAnimationFrame(frame);
    return { setState, busy, resize, hitAt: hit, skip, replay, hold: b => { held = !!b; }, get held() { return held; }, debugKind: () => (cur && cur.steps[cur.i] ? cur.steps[cur.i].kind : null), get angle() { return angle; }, setAngle: a => { angle = a; try { localStorage.setItem('sv:view', a); } catch (e) { /* blocked */ } camera(); }, zoom: f => zoomAt(vw / 2, vh * 0.55, f), fit: () => { view.z = 1; clampView(); if (vw < 600) zoomAt(vw / 2, vh * 0.52, 1.45); },
      cellScreen: i => { const [x, y] = hc(i), p = P(x, y, elev(i)); return [p[0] * view.z + view.x, p[1] * view.z + view.y]; } };
  }
  const icon = (nat, type, size) => { const c = mk(size, size), g = c.getContext('2d'); const s = type === 'cannon' ? cannonSprite() : type === 'dragoon' ? rider(nat) : soldier(nat, 'shoulder'); const k = size / Math.max(s.width, s.height); g.drawImage(s, (size - s.width * k) / 2, size - s.height * k, s.width * k, s.height * k); return c.toDataURL(); };
  root.SVRender = { Renderer, leadSteps, COATS, SIDE_COL, icon, flag: side => flagSprite(side).toDataURL(), soldierCanvas: nat => soldier(nat, 'shoulder') };
})(typeof window !== 'undefined' ? window : globalThis);
