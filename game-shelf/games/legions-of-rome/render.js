/* Legions of Rome: the 2.5D board. The painted map lies tilted away from you; mountains, forests, cities, legions and
 * galleys stand up on it. Every change in the game is replayed as an animation from the game's event list (fxq). */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, TILT = 0.62;
  const LR = root.LR, ART = root.LRArt, M = LR.M, P = M.provinces, SEA = M.seas;
  const COL = i => LR.COLORS[i].hex;
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, easeOut = k => 1 - Math.pow(1 - k, 3);
  const clone = s => JSON.parse(JSON.stringify(s));
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    const small = Math.min(screen.width, screen.height) < 700;
    const T = ART.buildTerrain(M, small ? 1 : 1.25);
    let vw = 0, vh = 0, dpr = 1;
    const cam = { x: M.W / 2, y: M.H / 2, z: 0.5, tz: 0.5, tx: M.W / 2, ty: M.H / 2, min: 0.3, max: 2.4, user: 0, shake: 0 };
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, tintDirty = true, tint = null, tintKey = '';
    const queue = []; let cur = null, curT = 0, t = 0, last = performance.now();
    const tokens = []; // legions and galleys on the move
    const parts = [], labels = [], bolts = [];
    const hitBoxes = [];

    // ---------- static extras ----------
    const waves = [], clouds = [];
    for (let i = 0; i < 520; i++) { const x = ART.hash(i, 3) * M.W, y = ART.hash(i, 7) * M.H; const r = LRMap.at(x, y); if (r >= 100) waves.push({ x, y, ph: ART.hash(i, 11) * TAU, s: 0.6 + ART.hash(i, 13) * 0.8 }); }
    for (let i = 0; i < 9; i++) clouds.push({ x: ART.hash(i, 21) * M.W, y: ART.hash(i, 23) * M.H, s: 0.8 + ART.hash(i, 25) * 0.9, v: 6 + ART.hash(i, 27) * 8 });
    const cloudImg = (() => { const c = ART.mk(220, 120), g = c.getContext('2d'); for (let i = 0; i < 14; i++) { const x = 40 + ART.hash(i, 1) * 140, y = 40 + ART.hash(i, 2) * 40, r = 22 + ART.hash(i, 3) * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } return c; })();
    const darkCloud = (() => { const c = ART.mk(260, 140), g = c.getContext('2d'); for (let i = 0; i < 18; i++) { const x = 40 + ART.hash(i, 31) * 180, y = 40 + ART.hash(i, 32) * 60, r = 24 + ART.hash(i, 33) * 30; const gr = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r); gr.addColorStop(0, 'rgba(120,128,142,.85)'); gr.addColorStop(0.6, 'rgba(62,68,82,.7)'); gr.addColorStop(1, 'rgba(40,44,56,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } return c; })();
    const peakSprites = {}; const peakSprite = (h, snow) => { const k = Math.round(h * 4) + (snow ? 's' : ''); if (!peakSprites[k]) { const c = ART.mk(120, 90), g = c.getContext('2d'); g.translate(60, 80); ART.mountain(g, Math.round(h * 4) / 4, snow); peakSprites[k] = c; } return peakSprites[k]; };
    const treeSprites = {}; const treeSprite = (olive) => { const k = olive ? 'o' : 't'; if (!treeSprites[k]) { const c = ART.mk(40, 50), g = c.getContext('2d'); g.translate(20, 44); g.scale(1.6, 1.6); ART.tree(g, 1, olive); treeSprites[k] = c; } return treeSprites[k]; };
    const wx2 = p => P[p].x, wy2 = p => P[p].y;
    const citySpot = p => [P[p].x - 34, P[p].y + 4];
    const ptOf = q => q.p != null ? [P[q.p].x, P[q.p].y] : [SEA[q.s].x, SEA[q.s].y];

    // ---------- camera ----------
    function resize() {
      dpr = Math.min(root.devicePixelRatio || 1, 2);
      vw = canvas.clientWidth; vh = canvas.clientHeight;
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      const fitW = vw / (M.W + 60), fitH = vh / ((M.H + 60) * TILT);
      cam.min = Math.min(fitW, fitH) * 0.95; cam.max = Math.max(1.6, cam.min * 5);
      if (!cam.inited) { cam.inited = true; cam.z = cam.tz = Math.max(cam.min, vw < 700 ? fitH * 1.25 : Math.min(fitW, fitH) * 1.8); }
      cam.tz = Math.max(cam.min, Math.min(cam.max, cam.tz));
    }
    root.addEventListener('resize', resize);
    resize();
    const proj = (x, y) => [(x - cam.x) * cam.z + vw / 2, (y - cam.y) * cam.z * TILT + vh / 2];
    const unproj = (sx, sy) => [(sx - vw / 2) / cam.z + cam.x, (sy - vh / 2) / (cam.z * TILT) + cam.y];
    const scaleAt = sy => Math.max(0.42, Math.min(1.05, cam.z * 1.15)) * (0.84 + 0.32 * Math.max(0, Math.min(1, sy / vh)));
    function clampCam() {
      const hw = vw / 2 / cam.z, hh = vh / 2 / (cam.z * TILT);
      cam.x = Math.max(Math.min(hw - 30, M.W / 2), Math.min(Math.max(M.W + 30 - hw, M.W / 2), cam.x));
      cam.y = Math.max(Math.min(hh - 30, M.H / 2), Math.min(Math.max(M.H + 30 - hh, M.H / 2), cam.y));
    }
    function focus(x, y, z) { cam.tx = x; cam.ty = y; if (z) cam.tz = Math.max(cam.min, Math.min(cam.max, z)); cam.user = 0; }

    // ---------- state ----------
    function setState(s, view, uiState) {
      const prev = st; st = s; viewer = view; ui = uiState || {};
      if (!s) { queue.length = 0; cur = null; tokens.length = 0; beat = null; bought = null; return; } // off the board: nothing left to replay
      if (!prev || prev.gid !== s.gid || !vis) { vis = clone(s); queue.length = 0; cur = null; tokens.length = 0; lastSeq = s.fx.seq; tintDirty = true; return; }
      const fresh = (s.fxq || []).filter(f => f.seq > lastSeq);
      if (fresh.length && fresh[0].seq > lastSeq + 1) { vis = clone(s); tintDirty = true; lastSeq = s.fx.seq; queue.length = 0; cur = null; tokens.length = 0; return; }
      for (const f of fresh) { play(f); lastSeq = f.seq; }
      if (!busy()) sync();
    }
    function sync() { if (!st) return; const ownKey = st.own.join(','); vis = clone(st); if (ownKey !== tintKey) tintDirty = true; }
    const busy = () => !!cur || queue.length > 0;
    const step = (dur, start, tick, end) => queue.push({ dur: reduced ? Math.min(dur, 0.25) : dur, start: start || (() => {}), tick: tick || (() => {}), end: end || (() => {}) });
    const label = (text, x, y, color, dur, big) => labels.push({ text, x, y, color: color || '#fff4d6', t0: t, dur: dur || 1.6, big });
    const army = (p, pid) => vis.army[p][pid] || (vis.army[p][pid] = { i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 });

    // ---------- watchable moves (same beats as the 3D board): pick -> path -> march ----------
    let beat = null, skipAll = false, bought = null;
    const watch = pid => !fastBotsOn() && !(hooks.isMine && hooks.isMine(pid));
    const seqInfo = (stage, f, extra) => hooks.seq && hooks.seq(Object.assign({ stage, pid: f.pid, kind: f.kind, from: f.from, to: f.to, u: f.u, leader: f.leader }, extra || {}));
    function beats(f, pts, what) {
      if (!watch(f.pid)) return;
      const color = COL(vis.players[f.pid].color), A = pts[0], B = pts[pts.length - 1];
      step(0.9, () => { beat = { stage: 'pick', pts, color, t0: t }; focus(A[0], A[1]); seqInfo('pick', f, { what }); });
      step(0.9, () => { beat = { stage: 'aim', pts, color, t0: t }; focus((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); seqInfo('aim', f, { what }); });
    }
    const goBeat = (f, pts, what, ff) => { if (watch(f.pid)) { beat = { stage: 'go', pts, color: COL(vis.players[f.pid].color), t0: t }; seqInfo('go', ff || f, { what }); } };
    const addBought = (pid, it) => { if (watch(pid)) (bought && bought.pid === pid ? bought : (bought = { pid, items: [] })).items.push(it); };
    function boughtSummary() { if (!bought) return; const b = bought; bought = null; if (!b.items.length || !watch(b.pid)) return; step(1.8, () => { hooks.bought && hooks.bought(b.pid, b.items); seqInfo('summary', { pid: b.pid, kind: 'buy' }, { items: b.items }); }); }
    function drawBeat() {
      if (!beat) return; const b = beat, k = Math.min(1, (t - b.t0) / 0.5), pulse = 0.5 + 0.5 * Math.sin(t * 7);
      const ring = (q, r, w) => { const [sx, sy] = proj(q[0], q[1]); ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.6, 0, 0, TAU); ctx.lineWidth = w; ctx.strokeStyle = b.color; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff4d6'; ctx.stroke(); };
      if (b.stage !== 'go') ring(b.pts[0], 24 + 6 * pulse, 5);
      if (b.stage !== 'pick') {
        ctx.save(); ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30; ctx.beginPath();
        const n = b.pts.length, upto = b.stage === 'aim' ? k : 1;
        b.pts.forEach((q, i) => { const [sx, sy] = proj(q[0], q[1]); if (!i) ctx.moveTo(sx, sy); else if (i / (n - 1) <= upto + 1e-6) ctx.lineTo(sx, sy); });
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,12,6,.55)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = b.color; ctx.stroke(); ctx.restore();
        if (b.stage === 'go' || k >= 1) ring(b.pts[n - 1], 20 + 5 * pulse, 4);
      }
    }
    // resources (an option): each mine yield, haul and capture is a short beat where it happens
    function resSync() { if (st && st.res && vis) { vis.res = clone(st.res); for (const p of vis.players) { const q = st.players[p.id]; if (q) { p.wood = q.wood; p.stone = q.stone; p.gold = q.gold; } } } }
    function playRes(f) {
      const marks = ART.resFx(f), who = f.pid != null ? f.pid : f.by, seen = who != null && watch(who), color = who != null && vis.players[who] ? COL(vis.players[who].color) : '#ffe7a8';
      if (f.kind === 'haul' && seen && f.from != null) {
        const pts = [ptOf({ p: f.from })].concat((f.path || [{ p: f.to }]).map(ptOf));
        step(reduced ? 0.4 : 0.85, () => { goBeat(f, pts, 'haul'); focus(pts[pts.length - 1][0], pts[pts.length - 1][1]); }, null, () => { beat = null; resSync(); for (const m of marks) label(m.text, P[m.p].x, P[m.p].y - 30, color, 1.2); });
        return;
      }
      step(fast() || !seen ? 0.25 : 0.7, () => { for (const m of marks) label(m.text, P[m.p].x, P[m.p].y - 30, color, 1.3); resSync(); });
    }
    function drawRes() {
      if (!vis || !vis.res) return;
      const M2 = ART.resMarks(vis), k = Math.max(0.75, Math.min(1.2, cam.z / 0.55));
      for (const b of M2.land) { const [x, y] = proj(P[b.p].x + 22, P[b.p].y + 60); if (x < -40 || x > vw + 40 || y < -20 || y > vh + 20) continue; const o = vis.own[b.p]; b.color = o >= 0 ? COL(vis.players[o].color) : null; ART.resBadge(ctx, x, y, b, k, '"Cinzel", Georgia, serif'); }
      for (const o of M2.other) { const [x, y] = proj(P[o.p].x - 30, P[o.p].y + 60); if (x < -40 || x > vw + 40 || y < -20 || y > vh + 20) continue; const txt = (o.n ? '👷' + o.n : '') + (o.cargo ? ' 🧺' + o.cargo : '') + (o.pile ? ' 📦' + o.pile : ''); ctx.font = `700 ${11 * k}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width + 10 * k; ctx.fillStyle = 'rgba(28,18,10,.82)'; ctx.fillRect(x - w / 2, y - 9 * k, w, 18 * k); ctx.fillStyle = '#f6e3a8'; ctx.fillText(txt, x, y + 0.5); }
    }
    function play(f) {
      if (ART.RES_FX[f.kind]) return playRes(f);
      if (f.kind === 'move' || f.kind === 'retreat') {
        const pts = [ptOf({ p: f.from })].concat((f.path || [{ p: f.to }]).map(ptOf));
        beats(f, pts, f.kind);
        const tok = { pid: f.pid, u: f.u, leaders: f.leader != null ? [f.leader] : f.leaders, x: pts[0][0], y: pts[0][1], sea: false, color: vis.players[f.pid].color, galley: f.galley };
        const dur = reduced ? 0.4 : Math.max(0.6, (pts.length - 1) * 0.5) * (fast() ? 0.7 : 1);
        step(dur, () => {
          goBeat(f, pts, f.kind);
          const a = army(f.from, f.pid); a.i -= f.u.i; a.c -= f.u.c; a.k -= f.u.k;
          for (const id of tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = -1; }
          if (f.galley != null) vis.galleys[f.galley].sea = -1;
          tokens.push(tok); focus(pts[0][0], pts[pts.length - 1][1] * 0.5 + pts[0][1] * 0.5);
          hooks.sound && hooks.sound(f.mode === 'sea' ? 'oars' : 'march');
        }, k => {
          const u = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), a = u - i;
          tok.x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * a; tok.y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * a;
          tok.sea = LRMap.at(tok.x, tok.y) >= 100 || (f.mode === 'sea' && a > 0.25 && a < 0.75 && i < pts.length - 2);
          if (!tok.sea && Math.random() < 0.3) dust(tok.x, tok.y);
          cam.tx = tok.x; cam.ty = tok.y;
        }, () => {
          tokens.splice(tokens.indexOf(tok), 1); beat = null;
          const a = army(f.to, f.pid); a.i += f.u.i; a.c += f.u.c; a.k += f.u.k;
          for (const id of tok.leaders) { const l = vis.leaders[id]; if (l) l.loc = f.to; }
          if (f.galley != null) { const g = st.galleys[f.galley]; vis.galleys[f.galley].sea = g ? g.sea : vis.galleys[f.galley].sea; }
        });
        return;
      }
      if (f.kind === 'sail') {
        const pts = [[SEA[f.from].x, SEA[f.from].y]].concat(f.path.map(z => [SEA[z].x, SEA[z].y]));
        const tok = { pid: f.pid, galleyOnly: true, x: pts[0][0], y: pts[0][1], color: vis.players[f.pid].color, sea: true };
        const fs = Object.assign({}, f, { to: f.path[f.path.length - 1] }); beats(fs, pts, 'sail');
        step(Math.max(0.8, (pts.length - 1) * 0.8), () => { goBeat(f, pts, 'sail', fs); vis.galleys[f.galley].sea = -1; tokens.push(tok); hooks.sound && hooks.sound('oars'); }, k => {
          const u = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), a = u - i;
          tok.x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * a; tok.y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * a; cam.tx = tok.x; cam.ty = tok.y;
        }, () => { tokens.splice(tokens.indexOf(tok), 1); beat = null; vis.galleys[f.galley].sea = pts.length ? f.path[f.path.length - 1] : f.from; });
        return;
      }
      if (f.kind === 'battle') {
        const [x, y] = f.sea ? [SEA[f.at].x, SEA[f.at].y] : [P[f.at].x, P[f.at].y];
        step(1.0, () => { focus(x, y, Math.max(cam.z, cam.min * 2.2)); hooks.sound && hooks.sound('horn'); label(f.sea ? 'Sea battle!' : 'Battle!', x, y - 10, '#ffd36b', 1.4, true); hooks.battle && hooks.battle(f); });
        return;
      }
      if (f.kind === 'round') {
        const [x, y] = f.sea ? [SEA[f.at].x, SEA[f.at].y] : [P[f.at].x, P[f.at].y];
        step(reduced ? 0.4 : 0.95, () => {
          hooks.round && hooks.round(f); hooks.sound && hooks.sound('clash');
          for (const s of f.shots) { if (s.hit) { const ox = (s.who === 'att' ? -1 : 1) * 30; boom(x + ox, y, 0.6); } }
        }, k => { if (Math.random() < 0.4) sparks(x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 16, 2); }, () => {
          if (f.sea) { // sink the right number of galleys
            for (const who of ['att', 'def']) { const pid = f[who], want = f.left[who].g; let have = vis.galleys.filter(g => g.alive && g.pid === pid && g.sea === f.at); for (let i = want; i < have.length; i++) have[i].alive = false; }
          } else for (const who of ['att', 'def']) { const a = army(f.at, f[who]); a.i = f.left[who].i; a.c = f.left[who].c; a.k = f.left[who].k; }
        });
        return;
      }
      if (f.kind === 'won') { const [x, y] = f.sea ? [SEA[f.at].x, SEA[f.at].y] : [P[f.at].x, P[f.at].y]; step(0.9, () => { label(`${vis.players[f.winner].name} wins!`, x, y - 20, COL(vis.players[f.winner].color), 1.6, true); hooks.sound && hooks.sound('fanfare'); hooks.won && hooks.won(f); }); return; }
      if (f.kind === 'captured') { step(0.7, () => { const l = vis.leaders[f.leader]; const at = f.at; if (l) l.alive = false; label('General captured!', P[at].x, P[at].y - 30, '#ffb0a0'); hooks.sound && hooks.sound('chain'); }); return; }
      if (f.kind === 'conquer') {
        step(fast() ? 0.35 : 0.6, () => { vis.own[f.at] = f.pid; tintDirty = true; flag(f.at, f.pid); hooks.sound && hooks.sound('flag'); hooks.conquer && hooks.conquer(f); }, null, null);
        return;
      }
      if (f.kind === 'eliminated') { step(2.2, () => { const h = st.players[f.pid].home; focus(P[h].x, P[h].y); label(`Caesar ${st.players[f.pid].name} is captured!`, P[h].x, P[h].y - 30, '#ffd36b', 2.4, true); hooks.sound && hooks.sound('fanfare'); hooks.eliminated && hooks.eliminated(f); }, null, () => { vis = clone(st); tintDirty = true; }); return; }
      if (f.kind === 'tribute') { const h = vis.players[f.pid].home; step(fast() ? 0.4 : 0.8, () => { coins(P[h].x, P[h].y); label(`+${f.amount} talents`, P[h].x, P[h].y - 40, '#ffd36b', 1.4); hooks.sound && hooks.sound('coins'); vis.players[f.pid].gold = st.players[f.pid].gold; hooks.tribute && hooks.tribute(f); }); return; }
      if (f.kind === 'merc') { // a mercenary band musters (or rises as guerrillas) in its homeland
        step(fast() ? 0.15 : watch(f.pid) ? 0.9 : 0.4, () => { const a = army(f.at, f.pid); a.i += f.u.i; a.c += f.u.c; a.k += f.u.k; if (watch(f.pid) || f.guerrilla) { focus(P[f.at].x, P[f.at].y); label((f.guerrilla ? '⚔️ Guerrillas!' : '+ Mercenaries'), P[f.at].x, P[f.at].y - 30, COL(vis.players[f.pid].color), 1.2); } sparks(P[f.at].x, P[f.at].y - 10, 10); });
        return;
      }
      if (f.kind === 'buy') {
        const seen = watch(f.pid); for (let q = 0; q < (f.n || 1); q++) addBought(f.pid, { item: f.item, at: f.at });
        step(fast() ? 0.12 : seen ? 0.75 : 0.35, () => {
          const pl = vis.players[f.pid];
          if (seen) { const [x, y] = f.item === 'galley' ? [SEA[f.at].x, SEA[f.at].y] : [P[f.at].x, P[f.at].y]; focus(x, y); label('+ ' + (f.n > 1 ? f.n + ' ' : '') + ({ i: 'Infantry', c: 'Cavalry', k: 'Catapult', galley: 'Galley', city: 'City', fort: vis.res ? (LR.deepOn(st) ? 'Palisade' : 'Wooden wall') : 'Walls', fortR: 'Rampart', fortS: 'Stone wall', worker: f.n > 1 ? 'Workers' : 'Worker', mine: 'Mine' })[f.item], x, y - 30, COL(pl.color), 1.2); seqInfo('buy', f, { item: f.item, at: f.at }); }
          if (f.item === 'worker' || f.item === 'mine' || f.wood || f.stone) resSync();
          if (f.item === 'i' || f.item === 'c' || f.item === 'k') { const a = army(f.at, f.pid); a[f.item] += f.n || 1; sparks(P[f.at].x, P[f.at].y - 10, 8); }
          else if (f.item === 'galley') { const g = st.galleys[st.galleys.length - 1]; if (!vis.galleys[g.id]) vis.galleys[g.id] = clone(g); splash(SEA[f.at].x, SEA[f.at].y); }
          else if ((f.item === 'fort' || f.item === 'fortS' || f.item === 'fortR') && f.layers) { const ls = LR.wallLayers(st, f.at).slice(0, f.layers).map(l => ({ m: l.m, d: l.d | 0 })); vis.walls = vis.walls || {}; vis.walls[f.at] = ls; vis.fort[f.at] = ls.some(l => l.m === 'stone') ? 2 : 1; const [x, y] = citySpot(f.at); built.push({ p: f.at, t0: t }); dust(x, y); } // deeper sieges: one more layer
          else if (f.item === 'fortS') { vis.fort[f.at] = 2; const [x, y] = citySpot(f.at); built.push({ p: f.at, t0: t }); dust(x, y); }
          else if (f.item === 'city' || f.item === 'fort') { vis[f.item][f.at] = 1; const [x, y] = citySpot(f.at); built.push({ p: f.at, t0: t }); dust(x, y); dust(x + 10, y); }
          hooks.sound && hooks.sound('build'); void pl;
        });
        return;
      }
      if (f.kind === 'road') { addBought(f.pid, { item: 'road', a: f.a, b: f.b }); step(0.6, () => { if (watch(f.pid)) { focus(P[f.a].x, P[f.a].y); seqInfo('buy', f, { item: 'road' }); } vis.roads.push({ a: f.a, b: f.b, pid: f.pid, t0: t }); hooks.sound && hooks.sound('build'); }); return; }
      if (f.kind === 'weather') { step(0.2, () => { vis.weather = clone(st.weather); hooks.weather && hooks.weather(f); }); return; }
      if (f.kind === 'treachery') { const h = st.players[f.victim].home; step(1.6, () => { hooks.treachery && hooks.treachery(f); label('🗡️ Treachery!', P[h].x, P[h].y - 30, '#ff8a7a', 2, true); cam.shake = 10; }); return; }
      if (f.kind === 'treaty') { step(0.6, () => { hooks.treaty && hooks.treaty(f); if (f.yes) { const a = P[st.players[f.from].home], b = P[st.players[f.to].home]; label('🕊️ Peace', (a.x + b.x) / 2, (a.y + b.y) / 2, '#e8f4ff', 1.6, true); } }); return; }
      if (f.kind === 'offer') { step(0.1, () => {}); return; }
      // deeper sieges (Dec 6, 2026): the catapults pound the walls; a broken wall comes off the city
      if (f.kind === 'batter') {
        const [x, y] = citySpot(f.at), hits = f.shots.filter(s2 => s2.hit).length;
        step(reduced ? 0.4 : 0.95, () => {
          focus(P[f.at].x, P[f.at].y); for (let i = 0; i < hits; i++) boom(x + (i - (hits - 1) / 2) * 12, y - 6, 0.5); dust(x, y);
          vis.walls = vis.walls || {}; if (f.walls.length) vis.walls[f.at] = clone(f.walls); else delete vis.walls[f.at]; vis.fort[f.at] = !f.walls.length ? 0 : f.walls.some(l => l.m === 'stone') ? 2 : 1;
          label(`🪨 ${hits} hit${hits === 1 ? '' : 's'} on the walls${f.broke ? (f.walls.length ? ' · a wall falls!' : ' · the walls are down!') : ''}`, P[f.at].x, P[f.at].y - 34, f.broke ? '#ffd36b' : '#f0e6d0', 1.4, !!f.broke);
          hooks.sound && hooks.sound(f.broke ? 'build' : 'clash');
        });
        return;
      }
      // promotion by experience (Dec 6, 2026): an army with 5 victories raises a soldier to general
      if (f.kind === 'promote') {
        step(fast() ? 0.3 : 1.0, () => { const L = st.leaders[f.leader]; if (L && !vis.leaders[f.leader]) vis.leaders[f.leader] = clone(L); const a = army(f.at, f.pid); a.i = Math.max(0, a.i - 1); focus(P[f.at].x, P[f.at].y); sparks(P[f.at].x, P[f.at].y - 10, 14); label('⭐ Veterans: a new general!', P[f.at].x, P[f.at].y - 34, COL(vis.players[f.pid].color), 1.6, true); hooks.sound && hooks.sound('fanfare'); });
        return;
      }
      if (f.kind === 'inflation') { step(0.2, () => { hooks.inflation && hooks.inflation(f); }); return; }
      if (f.kind === 'turn') { boughtSummary(); step(0.1, () => { hooks.turn && hooks.turn(f); }); return; }
      if (f.kind === 'over') { step(0.5, () => { hooks.over && hooks.over(f); }); return; }
    }
    // deeper sieges (Dec 6, 2026): the walls of a city as bars under it, innermost on top: brown wood, grey stone, each
    // filled by the catapult hits it can still take (LR.WALL_HP less its damage), so a battered wall shows it
    function wallPips(x, y, p, k) {
      const ls = LR.wallLayers(vis, p); if (!ls.length) return;
      const w = 40 * k, h = Math.max(5, 7 * k), gap = Math.max(1.5, 2 * k);
      ls.forEach((l, i) => {
        const yy = y - (ls.length - i) * (h + gap), full = LR.WALL_HP[l.m], left = full - (l.d | 0); // the outermost wall at the bottom
        ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.fillRect(x - w / 2 - 1, yy - 1, w + 2, h + 2);
        ctx.fillStyle = l.m === 'stone' || l.m === 'wall' ? '#b7bcc4' : l.m === 'ramp' ? '#c9a46a' : '#a0702e'; // palisade brown, rampart earth, stone grey
        for (let j = 0; j < full; j++) { const cw = (w - (full - 1) * gap) / full; if (j < left) ctx.fillRect(x - w / 2 + j * (cw + gap), yy, cw, h); }
      });
    }
    const built = [];
    // bots only hurry when the player turned on Fast bots (menu); otherwise every move is shown step by step
    const fastBotsOn = () => !!(hooks.fastBots && hooks.fastBots());
    const fast = () => st && st.players[st.turn] && st.players[st.turn].bot && fastBotsOn();
    function flag(p, pid) { labels.push({ flag: true, x: P[p].x, y: P[p].y, color: COL(vis.players[pid].color), t0: t, dur: 1.2 }); }

    // ---------- particles ----------
    const part = (x, y, vx, vy, life, kind, s) => parts.push({ x, y, vx, vy, life: 0, max: life, kind, s });
    function dust(x, y) { for (let i = 0; i < 2; i++) part(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 10, -6 - Math.random() * 6, 0.9, 'dust', 6 + Math.random() * 6); }
    function sparks(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 90; part(x, y, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 30, 0.6, 'spark', 2.5); } }
    function boom(x, y, k) { sparks(x, y, 16 * k); for (let i = 0; i < 6 * k; i++) part(x, y, (Math.random() - 0.5) * 40, -10 - Math.random() * 20, 1.1, 'smoke', 8 + Math.random() * 8); cam.shake = Math.max(cam.shake, 5 * k); }
    function coins(x, y) { for (let i = 0; i < 14; i++) part(x + (Math.random() - 0.5) * 30, y, (Math.random() - 0.5) * 50, -60 - Math.random() * 50, 1.2, 'coin', 4); }
    function splash(x, y) { for (let i = 0; i < 14; i++) { const a = Math.random() * TAU; part(x, y, Math.cos(a) * 40, Math.sin(a) * 20 - 20, 0.8, 'splash', 3); } }

    // ---------- loop ----------
    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(last, now); t += dt;
      const held = hooks.paused && hooks.paused(); // the ⏸️ pause holds the replay where it is
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; cur.start(); }
      if (cur && !held) { curT += skipAll ? cur.dur : dt; const k = Math.min(1, curT / cur.dur); cur.tick(k); if (k >= 1) { cur.end(); cur = null; if (!queue.length) { beat = null; skipAll = false; sync(); hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } } }
      if (cam.user > 0) cam.user -= dt;
      else { cam.x += (cam.tx - cam.x) * Math.min(1, dt * 3); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 3); }
      cam.z += (cam.tz - cam.z) * Math.min(1, dt * 6);
      clampCam(); cam.shake *= 0.88;
      for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind === 'coin' || q.kind === 'splash') q.vy += 120 * dt; else { q.vx *= 0.96; q.vy *= 0.96; } if (q.life > q.max) parts.splice(i, 1); }
      for (const c of clouds) { c.x += c.v * dt; if (c.x > M.W + 200) c.x = -200; }
      draw();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // ---------- drawing ----------
    function buildTint() {
      tintDirty = false; tintKey = vis.own.join(',');
      const g = ART.mk(M.GW, M.GH), c = g.getContext('2d'), id = c.createImageData(M.GW, M.GH), d = id.data;
      const rgb = st.players.map(p => { const n = parseInt(COL(p.color).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
      for (let i = 0; i < M.rid.length; i++) { const r = M.rid[i]; if (r < 0 || r >= 100) continue; const o = vis.own[r]; if (o < 0) continue; const [a, b, cc] = rgb[o]; d[i * 4] = a; d[i * 4 + 1] = b; d[i * 4 + 2] = cc; d[i * 4 + 3] = 150; }
      c.putImageData(id, 0, 0);
      const TW = T.tex.width, TH = T.tex.height;
      tint = tint || ART.mk(TW, TH); const tc = tint.getContext('2d');
      tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, TW, TH); tc.imageSmoothingEnabled = true; tc.drawImage(g, 0, 0, TW, TH);
      tc.globalCompositeOperation = 'destination-in'; tc.drawImage(T.mask, 0, 0);
      tc.globalCompositeOperation = 'source-over';
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, vh); bg.addColorStop(0, '#0b1f33'); bg.addColorStop(1, '#16405e'); ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
      if (!st || !vis) return;
      if (tintDirty) buildTint();
      const sx0 = (Math.random() - 0.5) * cam.shake, sy0 = (Math.random() - 0.5) * cam.shake;
      // the map plane
      ctx.save();
      ctx.translate(vw / 2 + sx0, vh / 2 + sy0); ctx.scale(cam.z, cam.z * TILT); ctx.translate(-cam.x, -cam.y);
      // a thick base under the whole board
      ctx.fillStyle = '#2a2016'; ctx.fillRect(-12, 0, M.W + 24, M.H + 26 / TILT);
      ctx.drawImage(T.tex, 0, 0, M.W, M.H);
      ctx.globalAlpha = 0.42; ctx.drawImage(tint, 0, 0, M.W, M.H); ctx.globalAlpha = 1;
      drawPlaneOverlays();
      ctx.restore();
      // everything that stands up
      hitBoxes.length = 0;
      drawStanding();
      drawWeatherAir();
      drawParts();
      drawBeat(); drawLabels();
      drawGhost();
      // haze toward the far edge, and a soft vignette
      const hz = ctx.createLinearGradient(0, 0, 0, vh * 0.35); hz.addColorStop(0, 'rgba(200,215,230,.38)'); hz.addColorStop(1, 'rgba(200,215,230,0)'); ctx.fillStyle = hz; ctx.fillRect(0, 0, vw, vh * 0.35);
      const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, vw / 2, vh / 2, Math.max(vw, vh) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,2,.38)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
    }
    function drawPlaneOverlays() {
      const lw = 1 / cam.z;
      // owner borders
      for (let p = 0; p < P.length; p++) { const o = vis.own[p]; if (o < 0) continue; ctx.strokeStyle = COL(vis.players[o].color); ctx.globalAlpha = 0.85; ctx.lineWidth = 2.4 * lw; ctx.stroke(T.outlines[p]); }
      ctx.globalAlpha = 1;
      // weather on the ground
      const W = vis.weather || { land: {}, sea: {} };
      for (const p in W.land) { const kind = W.land[p]; ctx.fillStyle = kind === 'snow' ? 'rgba(246,249,255,.32)' : kind === 'mud' ? 'rgba(60,48,30,.32)' : 'rgba(236,204,140,.42)'; ctx.fill(T.outlines[p]); }
      for (const z in W.sea) { const s = SEA[z], g = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, 260); g.addColorStop(0, 'rgba(10,16,28,.55)'); g.addColorStop(1, 'rgba(10,16,28,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 260, 0, TAU); ctx.fill(); }
      // sea glitter and surf
      ctx.strokeStyle = 'rgba(220,240,255,.5)'; ctx.lineWidth = 1.4 * lw;
      for (const w of waves) { const a = 0.5 + 0.5 * Math.sin(t * 1.4 + w.ph); if (a < 0.25) continue; ctx.globalAlpha = a * 0.6; const x = w.x + Math.sin(t * 0.5 + w.ph) * 4; ctx.beginPath(); ctx.arc(x, w.y, 7 * w.s, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.setLineDash([6, 10]); ctx.lineDashOffset = -t * 8; ctx.strokeStyle = 'rgba(240,250,255,.45)'; ctx.lineWidth = 1.6 * lw;
      for (const c of T.coast) { ctx.beginPath(); c.forEach(([x, y], i) => i ? ctx.lineTo(x, y + 2) : ctx.moveTo(x, y + 2)); ctx.closePath(); ctx.stroke(); }
      ctx.setLineDash([]);
      // roads
      ctx.lineCap = 'round';
      for (const r of vis.roads) {
        const [ax, ay] = citySpot(r.a), [bx, by] = citySpot(r.b), k = r.t0 != null ? Math.min(1, (t - r.t0) / 0.6) : 1;
        const ex = ax + (bx - ax) * k, ey = ay + (by - ay) * k;
        ctx.strokeStyle = 'rgba(60,44,28,.8)'; ctx.lineWidth = 6 * lw; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = '#d8c69c'; ctx.lineWidth = 3.2 * lw; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
      }
      // selection: the chosen province, where a legion can go, and where to build
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      if (ui.dests) for (const d of ui.dests) {
        if (d.sea) continue;
        const col = d.breach ? '170,90,230' : d.attack ? '220,60,40' : d.mode === 'sea' ? '90,170,230' : '255,230,150';
        ctx.fillStyle = `rgba(${col},${0.16 + 0.12 * pulse})`; ctx.fill(T.outlines[d.to]);
        ctx.strokeStyle = `rgba(${col},.95)`; ctx.lineWidth = 3 * lw; ctx.stroke(T.outlines[d.to]);
      }
      if (ui.marks) for (const p of ui.marks) { ctx.fillStyle = `rgba(255,230,150,${0.14 + 0.12 * pulse})`; ctx.fill(T.outlines[p]); ctx.strokeStyle = 'rgba(255,230,150,.9)'; ctx.lineWidth = 2.5 * lw; ctx.stroke(T.outlines[p]); }
      if (ui.seaMarks) for (const z of ui.seaMarks) { const s = SEA[z]; ctx.strokeStyle = `rgba(150,210,255,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 3 * lw; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(s.x, s.y, 70, 70, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
      if (ui.hover != null && ui.hover !== ui.sel) { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5 * lw; ctx.stroke(T.outlines[ui.hover]); }
      if (ui.sel != null) { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 4 * lw; ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 12; ctx.stroke(T.outlines[ui.sel]); ctx.shadowBlur = 0; }
      if (ui.battleAt != null) { ctx.strokeStyle = `rgba(255,80,50,${0.6 + 0.4 * pulse})`; ctx.lineWidth = 4 * lw; ctx.stroke(T.outlines[ui.battleAt]); }
      // cloud shadows on the ground
      for (const c of clouds) { ctx.globalAlpha = 0.14; ctx.drawImage(cloudImg, c.x - 110 * c.s + 40, c.y - 60 * c.s + 60, 220 * c.s, 120 * c.s * 1.4); }
      ctx.globalAlpha = 1;
    }

    // ---------- standing things ----------
    function drawStanding() {
      const list = [];
      const inView = (x, y, m) => { const [sx, sy] = proj(x, y); return sx > -m && sx < vw + m && sy > -m && sy < vh + m ? [sx, sy] : null; };
      for (const pk of T.peaks) { const s = inView(pk.x, pk.y, 80); if (s) list.push({ y: s[1], d: () => { const k = scaleAt(s[1]) * 0.95, img = peakSprite(pk.h, pk.snow || (vis.weather && vis.weather.season === 3)); ctx.drawImage(img, s[0] - 60 * k, s[1] - 80 * k, 120 * k, 90 * k); } }); }
      if (cam.z > cam.min * 1.2) for (const tr of T.trees) { const s = inView(tr.x, tr.y, 30); if (s) list.push({ y: s[1], d: () => { const k = scaleAt(s[1]) * tr.s * 0.9, img = treeSprite(tr.olive); ctx.globalAlpha = tr.wild ? 0.8 : 1; ctx.drawImage(img, s[0] - 20 * k, s[1] - 44 * k, 40 * k, 50 * k); ctx.globalAlpha = 1; } }); }
      // cities
      for (let p = 0; p < P.length; p++) if (vis.city[p]) {
        const [cx0, cy0] = citySpot(p), s = inView(cx0, cy0, 60); if (!s) continue;
        const o = vis.own[p], col = o >= 0 ? COL(vis.players[o].color) : '#9a8a70';
        const b = built.find(x => x.p === p), grow = b ? easeOut(Math.min(1, (t - b.t0) / 0.7)) : 1;
        list.push({ y: s[1], d: () => { const sp = ART.sprite(vis.fort[p] ? 'fort' : 'city', col), k = scaleAt(s[1]) * 0.95; ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(k, k * grow); ctx.drawImage(sp.cv, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore(); } });
        if (vis.opts && vis.opts.sieges && vis.fort[p]) list.push({ y: s[1] + 1e5, d: () => wallPips(s[0] - 30 * scaleAt(s[1]), s[1] - 4 * scaleAt(s[1]), p, scaleAt(s[1]) * 1.1) }); // deeper sieges: drawn over the camps
      }
      // legions in provinces
      for (let p = 0; p < P.length; p++) {
        const pids = new Set(Object.keys(vis.army[p]).filter(k => { const a = vis.army[p][k]; return a.i + a.c + a.k > 0; }).map(Number));
        for (const l of vis.leaders) if (l.alive && l.loc === p) pids.add(l.pid);
        const arr = [...pids]; arr.forEach((pid, i) => {
          const off = (i - (arr.length - 1) / 2) * 120, x = P[p].x + 14 + off, y = P[p].y + 4;
          const s = inView(x, y, 120); if (!s) return;
          list.push({ y: s[1], d: () => camp(s[0], s[1], p, pid) });
        });
      }
      // galleys
      for (let z = 0; z < SEA.length; z++) {
        const by = {}; for (const g of vis.galleys) if (g.alive && g.sea === z) by[g.pid] = (by[g.pid] || 0) + 1;
        Object.keys(by).forEach((pid, i, arr) => { const x = SEA[z].x + (i - (arr.length - 1) / 2) * 80, y = SEA[z].y; const s = inView(x, y, 80); if (!s) return; list.push({ y: s[1], d: () => galleyAt(s[0], s[1], +pid, by[pid], z) }); });
      }
      // things on the move
      for (const tk of tokens) { const s = proj(tk.x, tk.y); list.push({ y: s[1], d: () => tokenAt(s[0], s[1], tk) }); }
      list.sort((a, b) => a.y - b.y);
      for (const it of list) it.d();
      // names on top
      drawNames();
      drawRes();
    }
    // Dec 7, 2026: the 🍞 / 🚶 badges, worked out at most four times a second
    let bAt = 0, bList = [];
    function badgesNow() { const n = performance.now(); if (n - bAt > 250 || !bList) { bAt = n; bList = LR.badgesOf ? LR.badgesOf(vis) : []; } return bList; }
    function badge(x, y, text, k, col) {
      ctx.font = `700 ${Math.max(9, 12 * k)}px "Cinzel", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 8 * k, h = 15 * k;
      ctx.fillStyle = 'rgba(28,20,12,.88)'; roundRect(x - w / 2, y - h / 2, w, h, 4 * k); ctx.fill();
      ctx.strokeStyle = col || '#d8b04a'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#f6e3a8'; ctx.fillText(text, x, y + 0.5);
    }
    function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function spr(kind, col, x, y, k, extra) { const s = ART.sprite(kind, col, extra); ctx.drawImage(s.cv, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k); }
    function camp(sx, sy, p, pid) {
      const pl = vis.players[pid], col = COL(pl.color), k = scaleAt(sy);
      const a = vis.army[p][pid] || { i: 0, c: 0, k: 0 }, ls = vis.leaders.filter(l => l.alive && l.loc === p && l.pid === pid);
      const caesar = ls.some(l => l.kind === 'caesar'), gens = ls.filter(l => l.kind === 'general').length;
      const items = [];
      if (caesar) items.push(['caesar', 1]); if (gens) items.push(['general', gens]);
      if (a.i) items.push(['i', a.i]); if (a.c) items.push(['c', a.c]); if (a.k) items.push(['k', a.k]);
      const gap = 38 * k, x0 = sx - (items.length - 1) * gap / 2;
      const mineHere = pid === viewer, wHalf = (items.length + 1) * gap / 2 + 6 * k;
      ctx.save();
      if (mineHere) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 3);
        const g = ctx.createRadialGradient(sx - gap * 0.4, sy + 2 * k, 2, sx - gap * 0.4, sy + 2 * k, wHalf * 1.2);
        g.addColorStop(0, `rgba(255,215,94,${0.55 * pulse})`); g.addColorStop(1, 'rgba(255,215,94,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sx - gap * 0.4, sy + 2 * k, wHalf * 1.2, 20 * k, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(sx - gap * 0.4, sy + 2 * k, wHalf, 13 * k, 0, 0, TAU); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(20,12,6,.35)'; ctx.beginPath(); ctx.ellipse(sx - gap * 0.4, sy + 2 * k, wHalf, 13 * k, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.restore();
      // the standard behind the group
      spr('standard', col, x0 - gap * 0.75, sy - 4 * k, k * 1.05, caesar ? 'c' : '');
      if (mineHere) { ctx.font = `900 ${Math.round(16 * k)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = '#2a1a0a'; ctx.strokeText('★', x0 - gap * 0.75, sy - 72 * k); ctx.fillStyle = '#ffd75e'; ctx.fillText('★', x0 - gap * 0.75, sy - 72 * k); }
      items.forEach(([kind, n], i) => {
        const x = x0 + i * gap, y = sy + (i % 2 ? 3 : -2) * k;
        spr(kind, col, x, y, k * (kind === 'caesar' ? 0.88 : 0.78));
        if (n > 1 || kind === 'i' || kind === 'c' || kind === 'k') badge(x + 12 * k, y + 7 * k, String(n), k * 1.15, mineHere ? '#ffd75e' : col);
      });
      hitBoxes.push({ kind: 'prov', id: p, pid, x0: x0 - gap * 1.2, x1: x0 + items.length * gap, y0: sy - 80 * k, y1: sy + 16 * k });
      // Dec 7, 2026: the best general's level (★n, 🦸 a hero) over the general, and 🚶 turns away / 🍞 short rations by the camp
      { const gl = ls.filter(l => l.kind === 'general'), lv = gl.reduce((m, l) => Math.max(m, LR.lvOf(l)), 1), gi = items.findIndex(x => x[0] === 'general');
        if (gl.length && lv > 1 && gi >= 0) badge(x0 + gi * gap, sy - 30 * k, lv >= LR.LV_MAX ? '🦸★5' : '★' + lv, k * 1.05, '#f2c850');
        const bs = badgesNow().filter(b => b.p === p && b.pid === pid); bs.forEach((b, j) => badge(x0 + items.length * gap + 4 * k, sy - 10 * k + j * 17 * k, b.text, k * 1.1, b.kind === 'rations' ? '#ff8a5a' : '#c9a0ff')); }
      // a signpost for troops with no leader of their own (only your own camps)
      if (mineHere) {
        const free = poolOf(p, pid);
        if (free) { const px = x0 + items.length * gap - 4 * k, py = sy + 6 * k; signpost(px, py, k, free); hitBoxes.push({ kind: 'sign', id: p, pid, x0: px - 16 * k, x1: px + 34 * k, y0: py - 62 * k, y1: py + 4 * k }); }
      }
    }
    function poolOf(p, pid) {
      const a = vis.army[p][pid] || { i: 0, c: 0, k: 0 }; let n = a.i + a.c + a.k;
      for (const l of vis.leaders) if (l.alive && l.loc === p && l.pid === pid && l.u) n -= l.u.i + l.u.c + l.u.k;
      return Math.max(0, n);
    }
    function signpost(x, y, k, n) {
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      ctx.fillStyle = 'rgba(20,12,6,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 3.5, 0, 0, TAU); ctx.fill();
      const pg = ctx.createLinearGradient(-3, 0, 3, 0); pg.addColorStop(0, '#5a3a1c'); pg.addColorStop(1, '#8a5e32');
      ctx.fillStyle = pg; ctx.fillRect(-2.5, -54, 5, 54);
      // the board, pointing out of camp
      const sway = Math.sin(t * 2 + x * 0.01) * 0.04;
      ctx.rotate(sway);
      ctx.beginPath(); ctx.moveTo(-6, -56); ctx.lineTo(24, -56); ctx.lineTo(31, -47); ctx.lineTo(24, -38); ctx.lineTo(-6, -38); ctx.closePath();
      const bg = ctx.createLinearGradient(0, -56, 0, -38); bg.addColorStop(0, '#d9b277'); bg.addColorStop(1, '#a87a44');
      ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = '#4a2e14'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#3a220c'; ctx.font = '700 11px "Cinzel", Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n + ' free', 12, -46.5);
      ctx.restore();
    }
    // the piece you are dragging, under your finger
    let ghost = null;
    function drawGhost() {
      if (!ghost) return;
      const col = COL(ghost.color), k = 1.15;
      ctx.save(); ctx.globalAlpha = 0.92;
      ctx.fillStyle = 'rgba(255,215,94,.35)'; ctx.beginPath(); ctx.ellipse(ghost.x, ghost.y + 4, 34, 11, 0, 0, TAU); ctx.fill();
      spr('standard', col, ghost.x - 22, ghost.y, k * 0.9, ghost.kind === 'caesar' ? 'c' : '');
      spr(ghost.kind, col, ghost.x, ghost.y, k * 0.8);
      if (ghost.n) badge(ghost.x + 18, ghost.y + 6, String(ghost.n), 1.2, '#ffd75e');
      ctx.restore();
    }
    function galleyAt(sx, sy, pid, n, z) {
      const col = COL(vis.players[pid].color), k = scaleAt(sy) * 0.8;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(k, k); ART.galley(ctx, col, t * 2 + z); ctx.restore();
      if (n > 1) badge(sx + 24 * k, sy - 6 * k, String(n), k, col);
      hitBoxes.push({ kind: 'sea', id: z, pid, x0: sx - 34 * k, x1: sx + 36 * k, y0: sy - 42 * k, y1: sy + 6 * k });
    }
    function tokenAt(sx, sy, tk) {
      const col = COL(tk.color), k = scaleAt(sy);
      if (tk.galleyOnly || tk.sea) { ctx.save(); ctx.translate(sx, sy); ctx.scale(k * 0.8, k * 0.8); ART.galley(ctx, col, t * 4); ctx.restore(); if (!tk.galleyOnly) spr('standard', col, sx - 4 * k, sy - 16 * k, k * 0.6); return; }
      const bob = Math.abs(Math.sin(t * 9)) * 2 * k;
      const ls = (tk.leaders || []).map(id => vis.leaders[id]).filter(Boolean);
      spr('standard', col, sx - 26 * k, sy - bob, k * 0.9, ls.some(l => l.kind === 'caesar') ? 'c' : '');
      if (ls.length) spr(ls.some(l => l.kind === 'caesar') ? 'caesar' : 'general', col, sx - 6 * k, sy - bob, k * 0.6);
      let x = sx + 18 * k; for (const kind of ['i', 'c', 'k']) if (tk.u && tk.u[kind]) { spr(kind, col, x, sy + bob * 0.5, k * 0.55); badge(x + 9 * k, sy + 6 * k, String(tk.u[kind]), k * 0.8, col); x += 28 * k; }
    }
    function drawNames() {
      if (cam.z < cam.min * 1.05 && vw < 700) return;
      for (let p = 0; p < P.length; p++) {
        const [sx, sy] = proj(P[p].x, P[p].y + 36); if (sx < -60 || sx > vw + 60 || sy < -20 || sy > vh + 20) continue;
        const k = Math.max(0.75, Math.min(1.3, cam.z / 0.55));
        ctx.font = `600 ${11 * k}px "Cinzel", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const name = (P[p].short || P[p].name).toUpperCase(), v = P[p].value;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,10,.75)'; ctx.strokeText(name, sx, sy);
        ctx.fillStyle = P[p].home ? '#ffd0c0' : '#f8efd8'; ctx.fillText(name, sx, sy);
        // tribute value in a little coin
        const w = ctx.measureText(name).width / 2 + 10 * k;
        ctx.fillStyle = P[p].home ? '#b8262e' : '#2a2016'; ctx.beginPath(); ctx.arc(sx + w, sy, 7 * k, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#d8b04a'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#f6e3a8'; ctx.font = `700 ${8.5 * k}px Georgia, serif`; ctx.fillText(String(v), sx + w, sy + 0.5);
        const wx = vis.weather && vis.weather.land[p];
        if (wx) { ctx.font = `${12 * k}px sans-serif`; ctx.fillText(wx === 'snow' ? '❄️' : wx === 'mud' ? '🌧️' : '🌪️', sx - w, sy); }
      }
      if (cam.z > cam.min * 1.3) for (const s of SEA) {
        const [sx, sy] = proj(s.x, s.y + 46); if (sx < -80 || sx > vw + 80 || sy < -20 || sy > vh + 20) continue;
        ctx.font = `italic 500 ${11}px "Cinzel", Georgia, serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(210,235,250,.75)'; ctx.fillText(s.name, sx, sy);
        if (vis.weather && vis.weather.sea[s.id]) { ctx.font = '13px sans-serif'; ctx.fillText('⛈️', sx, sy - 16); }
      }
    }
    // rain, snow, sand and lightning in the air
    function drawWeatherAir() {
      const W = vis.weather; if (!W) return;
      const n = reduced ? 0 : 1;
      for (const z in W.sea) {
        const s = SEA[z]; const [sx, sy] = proj(s.x, s.y); if (sx < -300 || sx > vw + 300 || sy < -300 || sy > vh + 300) continue;
        const k = cam.z;
        // storm clouds over the sea
        for (let i = 0; i < 4; i++) { const ox = Math.sin(t * 0.25 + i * 1.7 + +z) * 30 * k + (i - 1.5) * 85 * k, oy = -120 * k + Math.cos(i * 2.3) * 18 * k; ctx.globalAlpha = 0.95; ctx.drawImage(darkCloud, sx + ox - 130 * k, sy + oy - 70 * k, 260 * k, 140 * k); }
        ctx.globalAlpha = 1;
        // rain
        if (n) { ctx.strokeStyle = 'rgba(190,210,235,.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 70; i++) { const rx = sx + (ART.hash(i, +z) - 0.5) * 420 * k, ry = sy - 100 * k + ((ART.hash(+z, i) * 200 + t * 260) % 200) * k; ctx.moveTo(rx, ry); ctx.lineTo(rx - 4 * k, ry + 12 * k); } ctx.stroke(); }
        // lightning
        if (n && ART.hash(Math.floor(t * 2.2), +z * 13) < 0.045) bolts.push({ x: sx + (ART.hash(Math.floor(t * 9), +z) - 0.5) * 300 * k, y: sy - 120 * k, h: 130 * k, t0: t });
      }
      for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i], a = 1 - (t - b.t0) / 0.25; if (a <= 0) { bolts.splice(i, 1); continue; } ctx.strokeStyle = `rgba(240,245,255,${a})`; ctx.lineWidth = 2.4; ctx.beginPath(); let x = b.x, y = b.y; ctx.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (ART.hash(s, Math.floor(b.t0 * 100)) - 0.5) * 30; y += b.h / 6; ctx.lineTo(x, y); } ctx.stroke(); ctx.fillStyle = `rgba(220,230,255,${a * 0.15})`; ctx.fillRect(0, 0, vw, vh); }
      for (const p in W.land) {
        const kind = W.land[p], [sx, sy] = proj(P[p].x, P[p].y); if (sx < -260 || sx > vw + 260 || sy < -260 || sy > vh + 260) continue;
        const k = cam.z;
        if (kind === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 28 * n; i++) { const fx = sx + (ART.hash(i, +p) - 0.5) * 300 * k + Math.sin(t + i) * 6 * k, fy = sy - 120 * k + ((ART.hash(+p, i) * 180 + t * 30) % 180) * k; ctx.beginPath(); ctx.arc(fx, fy, 1.6 + ART.hash(i, i) * 1.2, 0, TAU); ctx.fill(); } }
        else if (kind === 'mud') { ctx.strokeStyle = 'rgba(180,200,220,.45)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 45 * n; i++) { const rx = sx + (ART.hash(i, +p) - 0.5) * 300 * k, ry = sy - 110 * k + ((ART.hash(+p, i) * 160 + t * 220) % 160) * k; ctx.moveTo(rx, ry); ctx.lineTo(rx - 3 * k, ry + 10 * k); } ctx.stroke(); ctx.globalAlpha = 0.35; ctx.drawImage(cloudImg, sx - 160 * k, sy - 170 * k, 320 * k, 110 * k); ctx.globalAlpha = 1; }
        else { ctx.strokeStyle = 'rgba(230,200,140,.5)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 26 * n; i++) { const rx = sx - 160 * k + ((ART.hash(i, +p) * 320 + t * 120) % 320) * k, ry = sy - 60 * k + (ART.hash(+p, i) - 0.5) * 100 * k; ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + 10 * k, ry - 4 * k, rx + 22 * k, ry); } ctx.stroke(); }
      }
      // fair-weather clouds drifting high over the board
      for (const c of clouds) { const [sx, sy] = proj(c.x, c.y); if (sx < -300 || sx > vw + 300) continue; ctx.globalAlpha = 0.45; ctx.drawImage(cloudImg, sx - 110 * c.s * cam.z * 1.4, sy - 260 * cam.z * TILT - 60 * c.s * cam.z, 220 * c.s * cam.z * 1.4, 120 * c.s * cam.z); }
      ctx.globalAlpha = 1;
    }
    function drawParts() {
      for (const q of parts) {
        const [sx, sy] = proj(q.x, q.y), k = q.life / q.max, z = cam.z;
        if (q.kind === 'dust') { ctx.fillStyle = `rgba(200,180,140,${0.4 * (1 - k)})`; ctx.beginPath(); ctx.arc(sx, sy - 10 * z, q.s * z * (1 + k), 0, TAU); ctx.fill(); }
        else if (q.kind === 'smoke') { ctx.fillStyle = `rgba(70,64,58,${0.5 * (1 - k)})`; ctx.beginPath(); ctx.arc(sx, sy - 20 * z - k * 30 * z, q.s * z * (1 + k), 0, TAU); ctx.fill(); }
        else if (q.kind === 'coin') { ctx.fillStyle = `rgba(250,210,90,${1 - k})`; ctx.beginPath(); ctx.ellipse(sx, sy - 30 * z, 4, 3, q.life * 6, 0, TAU); ctx.fill(); }
        else if (q.kind === 'splash') { ctx.fillStyle = `rgba(230,245,255,${1 - k})`; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3); }
        else { ctx.fillStyle = `rgba(255,220,120,${1 - k})`; ctx.fillRect(sx - 1.5, sy - 20 * z, 3, 3); }
      }
    }
    function drawLabels() {
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], k = (t - l.t0) / l.dur; if (k > 1) { labels.splice(i, 1); continue; }
        const [sx, sy] = proj(l.x, l.y);
        if (l.flag) { // a banner drops into the conquered province
          const drop = easeOut(Math.min(1, k * 2)), z = scaleAt(sy);
          ctx.save(); ctx.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1; ctx.translate(sx, sy - 40 * z - (1 - drop) * 60);
          ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 40 * z); ctx.lineTo(0, -10 * z); ctx.stroke();
          ctx.fillStyle = l.color; ctx.fillRect(0, -10 * z, 22 * z, 14 * z); ctx.restore();
          continue;
        }
        const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(sx, sy - 30 - 18 * k);
        ctx.font = `700 ${l.big ? 22 : 15}px "Cinzel", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(l.text).width + 22;
        ctx.fillStyle = 'rgba(30,20,12,.85)'; roundRect(-w / 2, l.big ? -18 : -14, w, l.big ? 36 : 28, 6); ctx.fill();
        ctx.strokeStyle = '#d8b04a'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 1);
        ctx.restore();
      }
    }

    // ---------- input ----------
    function hit(sx, sy) {
      for (let i = hitBoxes.length - 1; i >= 0; i--) { const b = hitBoxes[i]; if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) return { kind: b.kind, id: b.id, pid: b.pid }; }
      const [x, y] = unproj(sx, sy), r = LRMap.at(x, y);
      if (r >= 100) return { kind: 'sea', id: r - 100 };
      if (r >= 0) return { kind: 'prov', id: r };
      // near a sea anchor (seas are big): nearest one
      return null;
    }
    let drag = null, pinch = null; const pts = new Map();
    canvas.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.tz }; drag = null; } else { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; const r = canvas.getBoundingClientRect(), h = hit(e.clientX - r.left, e.clientY - r.top); if (h && (h.kind === 'prov' || h.kind === 'sign') && h.pid != null) drag.h = h; } canvas.setPointerCapture(e.pointerId); });
    const provUnder = (cx, cy) => { const r = canvas.getBoundingClientRect(), h = hit(cx - r.left, cy - r.top); if (!h) return null; if (h.kind === 'sign') h.kind = 'prov'; h.sx = cx - r.left; h.sy = cy - r.top; return h; };
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); cam.tz = cam.z = Math.max(cam.min, Math.min(cam.max, pinch.z * d / pinch.d)); cam.user = 4; return; }
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > (e.pointerType === 'touch' ? 12 : 6)) { drag.moved = true; if (drag.h && hooks.dragStart) drag.piece = hooks.dragStart(drag.h) || null; }
      if (drag.piece) { const r = canvas.getBoundingClientRect(); ghost = Object.assign({}, drag.piece, { x: e.clientX - r.left, y: e.clientY - r.top - 18 }); hooks.dragOver && hooks.dragOver(provUnder(e.clientX, e.clientY)); return; }
      if (drag.moved) { cam.x = cam.tx = drag.cx - dx / cam.z; cam.y = cam.ty = drag.cy - dy / (cam.z * TILT); cam.user = 4; }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size < 2) pinch = null; drag = null; return; }
      if (drag && drag.piece) { ghost = null; hooks.drop && hooks.drop(provUnder(e.clientX, e.clientY)); drag = null; return; }
      if (drag && !drag.moved) { const r = canvas.getBoundingClientRect(); const h = hit(e.clientX - r.left, e.clientY - r.top); if (h) { h.sx = e.clientX - r.left; h.sy = e.clientY - r.top; } hooks.onTap && hooks.onTap(h); }
      drag = null;
    };
    let hoverT = 0;
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || drag || pinch) return;
      const now = performance.now(); if (now - hoverT < 60) return; hoverT = now;
      const r = canvas.getBoundingClientRect(); hooks.hover && hooks.hover(hit(e.clientX - r.left, e.clientY - r.top), e.clientX - r.left, e.clientY - r.top);
    });
    canvas.addEventListener('pointerleave', () => hooks.hover && hooks.hover(null));
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); if (drag && drag.piece) { ghost = null; hooks.drop && hooks.drop(null); } drag = null; pinch = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); const [wx, wy] = unproj(e.clientX - r.left, e.clientY - r.top); const z0 = cam.z; cam.tz = cam.z = Math.max(cam.min, Math.min(cam.max, cam.z * Math.exp(-e.deltaY * 0.0015))); const [wx2b, wy2b] = unproj(e.clientX - r.left, e.clientY - r.top); cam.x += wx - wx2b; cam.y += wy - wy2b; cam.tx = cam.x; cam.ty = cam.y; cam.user = 4; void z0; }, { passive: false });

    return { pan: (dx, dy) => { cam.tx -= dx / cam.z; cam.ty -= dy / (cam.z * TILT); cam.user = 4; }, skip: all => { if (all) skipAll = true; else if (cur) curT = cur.dur; }, beat: () => beat && beat.stage, beatDone: () => !!(cur && curT >= cur.dur), cam, setState, busy, resize, focus: (x, y, z) => focus(x, y, z), focusProv: (p, z) => focus(P[p].x, P[p].y, z), zoom: f => { cam.tz = Math.max(cam.min, Math.min(cam.max, cam.tz * f)); cam.user = 3; }, proj, sync };
  }
  // a small picture of a piece for the HUD
  function icon(kind, colorIdx, size) { const s = ART.sprite(kind, COL(colorIdx), kind === 'standard' ? 'c' : ''); const c = ART.mk(size, size), g = c.getContext('2d'); const k = size / 60; g.drawImage(s.cv, size / 2 - s.ax * k, size * 0.86 - s.ay * k, s.w * k, s.h * k); return c.toDataURL(); }
  root.LRRender = { Renderer, icon, TILT };
})(typeof window !== 'undefined' ? window : globalThis);
