/* Strata Strike — the battle view. Everything is drawn in code: sea, islands, HQs, subs, hovercraft, choppers,
 * satellites, clouds, beams, missiles and explosions. Four layers share each square, drawn at four heights. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const CELL = 72;
  const LIFT = [10, 0, -22, -42]; // drawing height per layer: Deep, Surface, Air, Orbit
  const TEAM = SS.TEAMS;

  function srand(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const shade = (hex, amt) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = amt < 0 ? 0 : 255, p = Math.abs(amt); r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const lg = (c, x0, y0, x1, y1, s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((col, i) => g.addColorStop(i / (s.length - 1), col)); return g; };
  const rg = (c, x, y, r0, r1, s) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); s.forEach((col, i) => g.addColorStop(i / (s.length - 1), col)); return g; };

  // ---------- unit art (centered at 0,0, facing right; ~36px) ----------
  const ART = {};
  ART.sub = (c, col, t) => {
    c.fillStyle = 'rgba(0,10,30,.35)'; c.beginPath(); c.ellipse(0, 4, 20, 6, 0, 0, 7); c.fill();
    c.fillStyle = lg(c, 0, -7, 0, 7, ['#5d6b7a', '#1d2633']); c.beginPath(); c.ellipse(0, 0, 19, 6.5, 0, 0, 7); c.fill();
    c.fillStyle = col; c.fillRect(-14, -1.2, 26, 2.4);
    c.fillStyle = lg(c, 0, -12, 0, -4, ['#6f7d8c', '#2a3442']); rr(c, -4, -11, 9, 7, 2); c.fill();
    c.fillStyle = '#2a3442'; c.fillRect(1, -16, 1.6, 6);
    c.fillStyle = '#1d2633'; c.beginPath(); c.moveTo(-19, 0); c.lineTo(-25, -5); c.lineTo(-25, 5); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -1.5, 15, 3, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.fillStyle = `rgba(200,240,255,${0.5 + 0.5 * Math.sin(t * 4)})`; c.beginPath(); c.arc(10, -1, 1.3, 0, 7); c.fill();
  };
  ART.hover = (c, col, t) => {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(1, 5, 20, 10, 0, 0, 7); c.fill();
    c.fillStyle = lg(c, 0, -10, 0, 10, ['#3b3f47', '#17191e']); rr(c, -19, -10, 38, 20, 9); c.fill(); // skirt
    c.fillStyle = lg(c, 0, -8, 0, 8, [shade(col, 0.35), col, shade(col, -0.35)]); rr(c, -15, -7.5, 30, 15, 6); c.fill();
    c.fillStyle = lg(c, 0, -5, 0, 5, ['#d9f2ff', '#6aa7c9']); rr(c, 2, -5, 9, 10, 3); c.fill();
    c.fillStyle = '#20242b'; for (const s of [-1, 1]) { c.beginPath(); c.arc(-11, s * 5, 4, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.8; c.save(); c.translate(-11, s * 5); c.rotate(t * 20); c.beginPath(); c.moveTo(-3, 0); c.lineTo(3, 0); c.stroke(); c.restore(); }
    c.fillStyle = '#e8eef5'; c.fillRect(-6, -1, 7, 2);
  };
  ART.heli = (c, col, t) => {
    c.fillStyle = lg(c, -16, 0, 16, 0, [shade(col, -0.4), col, shade(col, 0.3)]);
    c.beginPath(); c.ellipse(3, 0, 12, 7, 0, 0, 7); c.fill();
    c.fillRect(-20, -2, 14, 4);
    c.fillStyle = shade(col, -0.3); c.beginPath(); c.moveTo(-22, -6); c.lineTo(-18, -6); c.lineTo(-17, 6); c.lineTo(-22, 6); c.fill();
    c.fillStyle = lg(c, 8, -5, 14, 5, ['#e6f7ff', '#5fa0c4']); c.beginPath(); c.ellipse(9, 0, 5.5, 5, 0, -1.4, 1.4); c.fill();
    c.strokeStyle = '#1b1f26'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-6, -8); c.lineTo(10, -8); c.moveTo(-6, 8); c.lineTo(10, 8); c.stroke();
    // rotor blur
    c.save(); c.rotate(t * 30);
    c.fillStyle = 'rgba(230,235,245,.18)'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill();
    c.strokeStyle = 'rgba(25,28,35,.75)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-20, 0); c.lineTo(20, 0); c.moveTo(0, -20); c.lineTo(0, 20); c.stroke();
    c.restore();
    c.fillStyle = '#1b1f26'; c.beginPath(); c.arc(0, 0, 2.4, 0, 7); c.fill();
  };
  ART.sat = (c, col, t) => {
    c.save(); c.rotate(Math.sin(t * 0.6) * 0.15);
    for (const s of [-1, 1]) {
      c.fillStyle = lg(c, s * 6, -6, s * 22, 6, ['#1a3a8a', '#3a6ad8', '#1a3a8a']); c.fillRect(s > 0 ? 7 : -23, -6, 16, 12);
      c.strokeStyle = 'rgba(180,210,255,.6)'; c.lineWidth = 0.6; for (let k = 1; k < 4; k++) { const xx = (s > 0 ? 7 : -23) + k * 4; c.beginPath(); c.moveTo(xx, -6); c.lineTo(xx, 6); c.stroke(); }
      c.beginPath(); c.moveTo(s > 0 ? 7 : -23, 0); c.lineTo(s > 0 ? 23 : -7, 0); c.stroke();
      c.fillStyle = '#9aa4b2'; c.fillRect(s > 0 ? 5 : -7, -1, 2, 2);
    }
    c.fillStyle = lg(c, -6, -6, 6, 6, ['#fff3c4', '#d8a93a', '#8a6418']); rr(c, -6, -6, 12, 12, 2); c.fill();
    c.fillStyle = col; c.fillRect(-6, -1.5, 12, 3);
    c.strokeStyle = '#dfe6f0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -11); c.stroke(); c.beginPath(); c.arc(0, -12, 3, Math.PI * 0.15, Math.PI * 0.85, true); c.stroke();
    c.restore();
    c.fillStyle = `rgba(255,80,80,${Math.sin(t * 5) > 0 ? 1 : 0.2})`; c.beginPath(); c.arc(0, 8, 1.4, 0, 7); c.fill();
  };

  const RM = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const SPEED = RM ? 0.45 : 1;
  const STEP = { sub: 0.26, hover: 0.21, heli: 0.18, sat: 0.16 };
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

  // ---------- watchable moves (Andy's rule, Nov 29, 2026), shared by both renderers ----------
  // Every other fleet's order (bots, online rivals, a hand-over) gets a "select" beat (the unit it picked) and a
  // "target" beat (its route and target marked) before it moves or fires. Your own orders skip the beats. Driven from
  // the game's fx history, on the field's own clock, so every screen sees the same sequence. A tap skips this order,
  // Skip skips them all; Fast bots shortens the beats; a pause stops the clock.
  function Pacer(hooks) {
    const cues = []; let warpTo = -1, lastEnd = 0, live = false, skipRest = false; // skipRest: Skip ▸▸ runs through the rest of the rivals' orders until your turn
    const fast = () => !!(hooks.fast && hooks.fast());
    function log(c, stage, t) {
      const info = stage ? { stage, kind: c.kind, pid: c.owner, u: c.uid, seq: c.seq, attack: c.attack } : null;
      if (root.__ssSeqLog) root.__ssSeqLog.push(info ? Object.assign({ t: Math.round(performance.now()), gt: Math.round(t * 1000) }, info) : null);
      hooks.seq && hooks.seq(info);
    }
    return {
      cues,
      // called by play(): the seconds of beats to wait before the order itself plays
      plan(f, st, start) {
        if (f.kind !== 'move' && f.kind !== 'fire') return 0;
        const u = st.units[f.u]; if (!u || (hooks.isMine && hooks.isMine(u.owner))) { skipRest = false; return 0; }
        const k = fast() ? 0.4 : 1, hits = f.hits || [], from = f.from || f.at;
        const to = f.kind === 'move' ? f.to : hits[0] && hits[0].x != null ? { x: hits[0].x, y: hits[0].y } : f.at;
        cues.push({ seq: f.seq, kind: f.kind, uid: f.u, owner: u.owner, type: f.type || u.type, from, to, path: f.path || [], hits, attack: hits.length > 0, t0: start, t1: start + 0.9 * k, t2: start + 1.7 * k, tEnd: start + 1.7 * k + 0.3, stage: null });
        return 1.7 * k;
      },
      done(tEnd) { const c = cues[cues.length - 1]; if (c && tEnd > c.t2) c.tEnd = tEnd; lastEnd = Math.max(lastEnd, tEnd); if (skipRest) warpTo = Math.max(warpTo, lastEnd); },
      // move the stages along; returns the clock rate for this frame (0 paused, fast while skipping)
      rate(t) { if (hooks.held && hooks.held()) return 0; return t < warpTo ? 25 : 1; },
      tick(t, follow) {
        for (let i = 0; i < cues.length; i++) {
          const c = cues[i], stage = t < c.t0 ? null : t < c.t1 ? 'select' : t < c.t2 ? 'target' : t < c.tEnd ? 'move' : 'done';
          if (stage === c.stage) continue;
          if (stage === 'select' && follow) follow(c);
          const ORDER = ['select', 'target', 'move', 'done'], from = ORDER.indexOf(c.stage), to = ORDER.indexOf(stage);
          for (let j = from + 1; j <= Math.min(to, 2); j++) log(c, ORDER[j], t); // every beat is logged in order, even one a skip ran through
          c.stage = stage; live = true;
          if (stage === 'done') { cues.splice(i, 1); i--; }
        }
        if (live && !cues.some(c => c.stage)) { live = false; log(null, null, t); }
      },
      active: t => cues.filter(c => c.stage && c.stage !== 'done'),
      watching: t => cues.some(c => t < c.tEnd),
      busy: t => t < lastEnd,
      skipOff() { skipRest = false; },
      skip(all, t) { if (all) { skipRest = true; warpTo = Math.max(lastEnd, ...cues.map(c => c.tEnd)); } else { const c = cues.find(q => q.stage && t < q.tEnd); if (c) warpTo = Math.max(warpTo, c.tEnd); } },
      end: () => lastEnd,
      screen: 0, // time as a full-speed screen sees it (a Skip makes the board clock run ahead of it)
      reset() { cues.length = 0; warpTo = -1; lastEnd = 0; live = false; skipRest = false; }
    };
  }

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    const pace = Pacer(hooks);
    let dpr = 1, vw = 0, vh = 0;
    let st = null, me = null, sel = null, filter = -1;
    // 'flat': one board, layers drawn at four heights.  'stack': four tilted tables, one per layer, stacked like 3D chess.
    let view = 'flat', US = 1;
    const SQ = 0.36, SK = 0.32, GAPW = 50, TOPPAD = 40;
    const BWf = () => gw() * CELL, BHf = () => SS.H * CELL;
    const bandH = () => BHf() * SQ + GAPW;
    const idxOf = L => 3 - L; // Orbit on top, Deep at the bottom
    function P(x, y, L) { return { x: x + (BHf() - y) * SK, y: TOPPAD + idxOf(L) * bandH() + y * SQ }; }
    const gw = () => (st ? st.w : 7);
    const cam = { x: gw() * CELL / 2, y: SS.H * CELL / 2, z: 1, tz: 1, tx: gw() * CELL / 2, ty: SS.H * CELL / 2, user: false };
    const pos = {}; const ghosts = []; const fxq = []; const parts = []; const rings = [];
    let now = 0; const t0 = performance.now();
    let tiles = null; let mapKey = '';
    const stars = Array.from({ length: 140 }, (_, i) => { const r = srand(i * 9 + 1); return { x: r(), y: r(), s: r() * 1.4 + 0.2, p: r() * 6 }; });
    const clouds = Array.from({ length: 7 }, (_, i) => { const r = srand(i * 31 + 7); return { x: r() * 9 * CELL, y: r() * SS.H * CELL, s: 0.7 + r() * 0.8, v: 6 + r() * 8 }; });

    function resize() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(root.devicePixelRatio || 1, 2.5);
      vw = r.width; vh = r.height; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      fit();
    }
    function fit() {
      const inset = hooks.insetLeft ? hooks.insetLeft() : 0;
      if (view === 'stack') {
        const W = BWf() + BHf() * SK, H = TOPPAD + 4 * bandH();
        cam.fit = Math.min((vw - inset) / (W + 100), vh / (H + 30));
        if (!cam.user) { cam.tz = cam.fit; cam.tx = W / 2 + 18 - (inset / 2) / cam.fit; cam.ty = H / 2; }
        return;
      }
      const bw = gw() * CELL + 64, bh = SS.H * CELL + 80; cam.fit = Math.min((vw - inset) / bw, vh / bh); if (!cam.user) { cam.tz = cam.fit; cam.tx = gw() * CELL / 2 - 12 - (inset / 2) / cam.fit; cam.ty = SS.H * CELL / 2 - 16; }
    }

    const unitPos = (u) => ({ x: u.x * CELL + CELL / 2, y: u.y * CELL + CELL / 2 });
    function setState(s, myPid, selected, layerFilter) {
      const prev = st; st = s; me = myPid; sel = selected; filter = layerFilter;
      if (!s) return;
      if (!tiles || mapKey !== JSON.stringify(s.map)) { tiles = buildTiles(s.map); mapKey = JSON.stringify(s.map); fit(); }
      if (prev && prev.gid !== s.gid) { for (const k in pos) delete pos[k]; ghosts.length = 0; }
      for (const u of s.units) {
        if (!u.alive) continue;
        const p = unitPos(u); const cur = pos[u.id];
        if (!cur) pos[u.id] = { x: p.x, y: p.y, tx: p.x, ty: p.y, segs: [], born: prev && prev.gid === s.gid ? now : -9, face: u.owner % 2 ? -1 : 1 };
        else { cur.tx = p.x; cur.ty = p.y; }
      }
      if (prev && prev.gid === s.gid) for (const u of s.units) {
        const pu = prev.units[u.id];
        if (pu && pu.alive && !u.alive) { const p = pos[u.id]; ghosts.push({ u: Object.assign({}, pu), x: p ? p.x : pu.x * CELL + CELL / 2, y: p ? p.y : pu.y * CELL + CELL / 2, face: p ? p.face : 1, dieAt: now + 3, made: now }); delete pos[u.id]; }
      }
    }

    // where an attacker will be once its move finishes
    function endOf(uid) { const p = pos[uid]; if (!p) return null; if (p.segs.length) { const sg = p.segs[p.segs.length - 1]; return { pt: sg.pts[sg.pts.length - 1], t: sg.t0 + sg.dur }; } return { pt: { x: p.tx, y: p.ty }, t: now }; }

    // animate one game event; delay = seconds from now to start. Returns seconds until it has fully played.
    function play(f, delay) {
      if (!st) return 0;
      const start = now + (delay || 0) + pace.plan(f, st, now + (delay || 0));
      let arrive = start;
      const a = st.units[f.u];
      const type = f.type || (a && a.type) || 'heli';
      if (f.kind === 'move' && pos[f.u] && f.path) {
        const pts = []; let px = null, py = null;
        for (const [cx, cy] of f.path) {
          let wx = cx * CELL + CELL / 2, wy = cy * CELL + CELL / 2;
          if (px != null && type === 'sat') { while (wx - px > CELL * 1.5) wx -= gw() * CELL; while (px - wx > CELL * 1.5) wx += gw() * CELL; while (wy - py > CELL * 1.5) wy -= SS.H * CELL; while (py - wy > CELL * 1.5) wy += SS.H * CELL; }
          pts.push({ x: wx, y: wy }); px = wx; py = wy;
        }
        const p = pos[f.u];
        const last = p.segs.length ? p.segs[p.segs.length - 1] : null;
        const t0 = Math.max(start, last ? last.t0 + last.dur : start);
        const dur = (0.15 + STEP[type] * (pts.length - 1)) * SPEED;
        p.segs.push({ t0, dur, pts, end: { x: f.to.x * CELL + CELL / 2, y: f.to.y * CELL + CELL / 2 } });
        arrive = t0 + dur;
        if (hooks.onSound) hooks.onSound('move', t0 - now);
      } else if (f.kind === 'fire' && a) { const e = endOf(a.id); arrive = Math.max(start, e ? e.t : start); }
      else if (f.kind === 'reinforce' && pos[f.u]) { pos[f.u].born = start; pace.done(start + 0.9 * SPEED); return 0.9 * SPEED + (delay || 0); }
      let tEnd = arrive;
      (f.hits || []).forEach((h, i) => {
        const fireAt = arrive + i * 0.32 * SPEED;
        const fromPt = f.kind === 'move' && f.to ? { x: f.to.x * CELL + CELL / 2, y: f.to.y * CELL + CELL / 2 } : (f.at ? { x: f.at.x * CELL + CELL / 2, y: f.at.y * CELL + CELL / 2 } : null);
        const from = fromPt ? { x: fromPt.x, y: fromPt.y + LIFT[SS.LAYER[type]] } : null;
        const to = h.kind === 'hq' ? { x: h.x * CELL + CELL / 2, y: h.y * CELL + CELL / 2 - 6 } : { x: h.x * CELL + CELL / 2, y: h.y * CELL + CELL / 2 + LIFT[SS.LAYER[h.type]] };
        const dur = (h.kind === 'ram' ? 0.08 : 0.5) * SPEED;
        const toRaw = { x: h.x * CELL + CELL / 2, y: h.y * CELL + CELL / 2 };
        fxq.push({ kind: h.kind === 'ram' ? 'ram' : type, from, to, start: fireAt, dur, hq: h.kind === 'hq', destroyed: h.destroyed,
          fromRaw: fromPt, fromL: SS.LAYER[type], toRaw, toL: h.kind === 'hq' ? 1 : SS.LAYER[h.type] });
        if (hooks.onSound) hooks.onSound(h.kind === 'ram' ? 'ram' : type, fireAt - now);
        const impact = fireAt + dur;
        for (const g of ghosts) {
          if (h.unit != null && g.u.id === h.unit) g.dieAt = impact;
          if (h.destroyed && g.u.owner === h.pid) g.dieAt = impact + 0.25 + (g.u.id % 5) * 0.12;
        }
        tEnd = Math.max(tEnd, impact + (h.destroyed ? 1.6 : 0.9) * SPEED);
      });
      pace.done(tEnd);
      return tEnd - now;
    }
    // a zoomed-in board pans to a rival's unit when it's picked
    function follow(c) { if (!cam.user || !c.from) return; const fx = c.from.x * CELL + CELL / 2, fy = c.from.y * CELL + CELL / 2, hw = vw / 2 / cam.z, hh = vh / 2 / cam.z; if (Math.abs(fx - cam.tx) > hw * 0.8 || Math.abs(fy - cam.ty) > hh * 0.8) { cam.tx = fx; cam.ty = fy; } }
    // a rival's order: the unit it picked (ring), then its route and target (red when it hits something)
    function drawCues(stackL) {
      for (const c of pace.active(now)) {
        const L = SS.LAYER[c.type], col = (TEAM[st.players[c.owner].team] || {}).color || '#ffe27a', q = 0.5 + 0.5 * Math.sin(now * 5);
        const cell = (x, y, fill, stroke) => { if (stackL != null) { cellPoly(x, y, stackL, 3); } else { rr(ctx, x * CELL + 4, y * CELL + 4, CELL - 8, CELL - 8, 10); } ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); };
        if (stackL != null && stackL !== L) continue;
        if (c.from) cell(c.from.x, c.from.y, 'rgba(255,240,190,' + (0.14 + 0.1 * q) + ')', col);
        if (c.stage !== 'select') {
          for (const [x, y] of c.path.slice(1, -1)) cell(x, y, 'rgba(120,220,255,.18)', 'rgba(160,230,255,.5)');
          const tgt = c.attack ? c.hits.filter(h => h.x != null).map(h => ({ x: h.x, y: h.y })) : [];
          if (c.kind === 'move' && c.to) cell(c.to.x, c.to.y, c.attack ? `rgba(255,90,90,${0.25 + 0.2 * q})` : `rgba(120,220,255,${0.22 + 0.15 * q})`, c.attack ? '#ff8a8a' : '#a0e6ff');
          for (const h of tgt) if (!(c.to && h.x === c.to.x && h.y === c.to.y)) cell(h.x, h.y, `rgba(255,90,90,${0.25 + 0.2 * q})`, '#ff8a8a');
        }
      }
    }
    function drawCueTags() {
      for (const c of pace.active(now)) {
        if (c.stage === 'move' || !pos[c.uid]) continue;
        const p = pos[c.uid], L = SS.LAYER[c.type], y = p.y + LIFT[L], name = st.players[c.owner].name;
        ctx.save(); ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 3 / cam.z; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16; ctx.setLineDash([8 / cam.z, 6 / cam.z]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.arc(p.x, y, 32, 0, 7); ctx.stroke(); ctx.restore();
        const txt = `${name}: ${SS.NAME[c.type]}${c.stage === 'target' ? (c.attack ? ' attacks!' : c.kind === 'fire' ? ' fires' : ' moves') : ''}`, z = cam.z;
        ctx.font = `800 ${12 / z}px "Atkinson Hyperlegible", system-ui, sans-serif`; const tw = ctx.measureText(txt).width + 10 / z, x0 = cam.x - vw / 2 / z + 4 / z, x1 = cam.x + vw / 2 / z - tw - 4 / z;
        tag(txt, Math.max(x0, Math.min(x1, p.x - 30)), y - 44, '#ffe27a'); // kept on screen
      }
    }

    function boom(x, y, big, kind) {
      const n = big ? 70 : 40;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, sp = (big ? 140 : 90) * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.7, kind: kind || (Math.random() < 0.6 ? 'fire' : 'smoke'), s: 2 + Math.random() * 4 }); }
      rings.push({ x, y, t: now, max: big ? 70 : 44, col: kind === 'splash' ? '200,240,255' : '255,200,120' });
      hooks.onBoom && hooks.onBoom(big, kind);
    }

    // ---------- static map art ----------
    function buildTiles(map) {
      const cv = document.createElement('canvas'); const S = 2; cv.width = gw() * CELL * S; cv.height = SS.H * CELL * S;
      const c = cv.getContext('2d'); c.scale(S, S);
      // deep sea
      c.fillStyle = lg(c, 0, 0, gw() * CELL, SS.H * CELL, ['#0b4a6e', '#0a3352', '#0c4d6b']); c.fillRect(0, 0, gw() * CELL, SS.H * CELL);
      const r = srand(5);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(120,220,255,${0.03 + r() * 0.05})`; c.beginPath(); c.ellipse(r() * gw() * CELL, r() * SS.H * CELL, 8 + r() * 30, 3 + r() * 8, r() * 3, 0, 7); c.fill(); }
      // land
      for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) if (map[y][x] === 'l') {
        const R = srand(x * 37 + y * 101 + 3); const X = x * CELL, Y = y * CELL;
        const nb = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < gw() && ny < SS.H && map[ny][nx] === 'l'; };
        const inset = s => (nb(...s) ? 0 : 9);
        const l = inset([-1, 0]), rt = inset([1, 0]), t = inset([0, -1]), b = inset([0, 1]);
        c.fillStyle = 'rgba(120,230,220,.35)'; rr(c, X + l - 6, Y + t - 6, CELL - l - rt + 12, CELL - t - b + 12, 18); c.fill();
        c.fillStyle = '#e7d29a'; rr(c, X + l - 1, Y + t - 1, CELL - l - rt + 2, CELL - t - b + 2, 14); c.fill();
        c.fillStyle = lg(c, X, Y, X + CELL, Y + CELL, ['#5fbf5a', '#3c9a4b', '#2f7c3e']); rr(c, X + l + 5, Y + t + 5, CELL - l - rt - 10, CELL - t - b - 10, 11); c.fill();
        for (let k = 0; k < 14; k++) { c.fillStyle = `rgba(${30 + R() * 40},${100 + R() * 60},${40 + R() * 30},.6)`; c.beginPath(); c.arc(X + 14 + R() * (CELL - 28), Y + 14 + R() * (CELL - 28), 2 + R() * 5, 0, 7); c.fill(); }
        // palms
        for (let k = 0; k < 2; k++) {
          const px = X + 18 + R() * (CELL - 36), py = Y + 18 + R() * (CELL - 36);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(px + 4, py + 4, 9, 4, 0, 0, 7); c.fill();
          c.strokeStyle = '#2d6b2f'; c.lineWidth = 3.2; c.lineCap = 'round';
          for (let f = 0; f < 6; f++) { const a = f / 6 * 6.28 + R(); c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * 6, py + Math.sin(a) * 6 - 3, px + Math.cos(a) * 11, py + Math.sin(a) * 11); c.stroke(); }
          c.fillStyle = '#7a5a2a'; c.beginPath(); c.arc(px, py, 2.2, 0, 7); c.fill();
        }
      }
      // grid
      c.strokeStyle = 'rgba(200,240,255,.10)'; c.lineWidth = 1;
      for (let i = 0; i <= gw(); i++) { c.beginPath(); c.moveTo(i * CELL, 0); c.lineTo(i * CELL, SS.H * CELL); c.stroke(); }
      for (let i = 0; i <= SS.H; i++) { c.beginPath(); c.moveTo(0, i * CELL); c.lineTo(gw() * CELL, i * CELL); c.stroke(); }
      return cv;
    }

    // ---------- frame ----------
    function frame() {
      const real = (performance.now() - t0) / 1000, dt0 = Math.min(0.1, Math.max(0, real - (frame.l == null ? real : frame.l))); frame.l = real;
      const dt = dt0 * pace.rate(now); now += dt; pace.screen += dt0; pace.tick(now, follow);
      cam.z += (cam.tz - cam.z) * Math.min(1, dt * 6); cam.x += (cam.tx - cam.x) * Math.min(1, dt * 6); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 6);
      for (const k in pos) {
        const p = pos[k];
        if (p.segs.length) {
          const sg = p.segs[0];
          if (now < sg.t0) { const q = sg.pts[0]; p.x = q.x; p.y = q.y; }
          else {
            const kk = Math.min(1, (now - sg.t0) / sg.dur);
            const q = along(sg.pts, ease(kk));
            if (Math.abs(q.x - p.x) > 0.5) p.face = q.x > p.x ? 1 : -1;
            p.x = q.x; p.y = q.y; p.moving = kk < 1;
            if (kk >= 1) { p.segs.shift(); p.x = sg.end.x; p.y = sg.end.y; p.moving = false; }
          }
        } else if (Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.5) { p.x += (p.tx - p.x) * Math.min(1, dt * 7); p.y += (p.ty - p.y) * Math.min(1, dt * 7); }
      }
      for (const g of ghosts) if (g.dieAt - g.made > 2.9 && now > g.made + 2.5 && g.dieAt > now + 1) g.dieAt = now;
      draw(dt);
      requestAnimationFrame(frame);
    }
    function along(pts, k) {
      if (pts.length === 1) return pts[0];
      let total = 0; const segL = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segL.push(l); total += l; }
      let d = k * total;
      for (let i = 0; i < segL.length; i++) { if (d <= segL[i] || i === segL.length - 1) { const t = segL[i] ? Math.min(1, d / segL[i]) : 1; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t }; } d -= segL[i]; }
      return pts[pts.length - 1];
    }
    const toWorld = (sx, sy) => ({ x: (sx - vw / 2) / cam.z + cam.x, y: (sy - vh / 2) / cam.z + cam.y });

    function draw(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = lg(ctx, 0, 0, 0, vh, ['#050818', '#0b1433', '#0a1a33']); ctx.fillRect(0, 0, vw, vh);
      for (const s of stars) { ctx.fillStyle = `rgba(230,240,255,${0.3 + 0.5 * Math.sin(now * 1.3 + s.p) ** 2})`; ctx.beginPath(); ctx.arc(s.x * vw, s.y * vh, s.s, 0, 7); ctx.fill(); }
      if (!st) return;
      ctx.save(); ctx.translate(vw / 2, vh / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
      const BW = gw() * CELL, BH = SS.H * CELL;
      if (view === 'stack') { drawStack(dt, BW, BH); ctx.restore(); vignette(); return; }
      // board frame + glow
      ctx.save(); ctx.shadowColor = 'rgba(80,200,255,.35)'; ctx.shadowBlur = 40; ctx.fillStyle = '#06213a'; rr(ctx, -10, -10, BW + 20, BH + 20, 18); ctx.fill(); ctx.restore();
      ctx.save(); rr(ctx, 0, 0, BW, BH, 10); ctx.clip();
      ctx.drawImage(tiles, 0, 0, BW, BH);
      drawWaves(BW, BH);
      drawFlatNames(BW, BH);
      drawHQs();
      drawHighlights(); drawCues();
      drawLayer(0); drawSurfaceGlints(BW, BH);
      drawLayer(1);
      drawShadows();
      drawLayer(2);
      drawClouds(dt, BW, BH);
      ctx.restore();
      drawFlatRulers(BW, BH);
      if (hover) drawHoverFlat(hover.x, hover.y);
      drawLayer(3);
      drawSelection(); drawCueTags();
      drawFx(dt);
      ctx.restore();
      vignette();
    }
    function vignette() { const v = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, vw / 2, vh / 2, Math.max(vw, vh) * 0.8); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, vw, vh); }

    // ---------- stacked view: four tables, one per layer ----------
    const LNAME = ['Deep', 'Surface', 'Air', 'Orbit'];
    const LCOL = ['#3aa0c8', '#7fd6c2', '#bfe3ff', '#b9a8ff'];
    function onBoard(L) { ctx.save(); ctx.transform(1, 0, -SK, SQ, BHf() * SK, TOPPAD + idxOf(L) * bandH()); }
    function cellPoly(x, y, L, inset) { const a = P(x * CELL + inset, y * CELL + inset, L), b = P((x + 1) * CELL - inset, y * CELL + inset, L), c = P((x + 1) * CELL - inset, (y + 1) * CELL - inset, L), d = P(x * CELL + inset, (y + 1) * CELL - inset, L); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); }
    function paintBoard(L, BW, BH, dt) {
      const r = srand(L * 77 + 3);
      if (L === 3) { // orbit: night sky with a coordinate grid
        ctx.fillStyle = lg(ctx, 0, 0, BW, BH, ['#140f3a', '#0a0b26', '#16123f']); ctx.fillRect(0, 0, BW, BH);
        for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(230,230,255,${0.25 + 0.5 * Math.sin(now + i) ** 2})`; ctx.fillRect(r() * BW, r() * BH, 2.2, 2.2); }
      } else if (L === 2) { // air: open sky, island shadows far below
        ctx.fillStyle = lg(ctx, 0, 0, BW, BH, ['#2a5f8f', '#3d7cb0', '#2a5f8f']); ctx.fillRect(0, 0, BW, BH);
        for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) if (st.map[y][x] === 'l') { ctx.fillStyle = 'rgba(20,50,40,.28)'; rr(ctx, x * CELL + 8, y * CELL + 8, CELL - 16, CELL - 16, 14); ctx.fill(); }
        drawClouds(dt, BW, BH);
      } else if (L === 1) { // surface: the real map
        ctx.drawImage(tiles, 0, 0, BW, BH); drawWaves(BW, BH);
      } else { // deep: the sea floor; islands are rock that subs can't pass
        ctx.fillStyle = lg(ctx, 0, 0, BW, BH, ['#04263d', '#031a2c', '#052a40']); ctx.fillRect(0, 0, BW, BH);
        for (let i = 0; i < 40; i++) { ctx.strokeStyle = 'rgba(120,200,230,.08)'; ctx.lineWidth = 2; const yy = r() * BH, xx = r() * BW; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 20, yy - 6, xx + 40, yy); ctx.stroke(); }
        for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) if (st.map[y][x] === 'l') { ctx.fillStyle = lg(ctx, x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL, ['#4a4f58', '#2a2e36']); rr(ctx, x * CELL + 4, y * CELL + 4, CELL - 8, CELL - 8, 12); ctx.fill(); }
      }
      ctx.strokeStyle = L === 1 ? 'rgba(200,240,255,.14)' : 'rgba(200,220,255,.18)'; ctx.lineWidth = 1.5;
      for (let i = 0; i <= gw(); i++) { ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, BH); ctx.stroke(); }
      for (let i = 0; i <= SS.H; i++) { ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(BW, i * CELL); ctx.stroke(); }
      ctx.strokeStyle = LCOL[L]; ctx.lineWidth = 3; ctx.strokeRect(0, 0, BW, BH);
    }
    function drawStack(dt, BW, BH) {
      // table legs joining the corners of all four tables
      ctx.save(); ctx.strokeStyle = 'rgba(170,200,255,.28)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      for (const [cx, cy] of [[0, 0], [BW, 0], [0, BH], [BW, BH]]) { const a = P(cx, cy, 3), b = P(cx, cy, 0); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y + 8); ctx.stroke(); }
      ctx.restore();
      const selU = sel && sel.u != null && st.units[sel.u] && st.units[sel.u].alive ? st.units[sel.u] : null;
      const selL = selU ? SS.LAYER[selU.type] : -1;
      for (const L of [3, 2, 1, 0]) {
        const dim = filter >= 0 && filter !== L;
        ctx.save(); ctx.globalAlpha = dim ? 0.3 : 1;
        // table edge (thickness) under the front edge
        const fl = P(0, BH, L), fr = P(BW, BH, L), br = P(BW, 0, L);
        ctx.fillStyle = shade(LCOL[L], -0.55); ctx.beginPath(); ctx.moveTo(fl.x, fl.y); ctx.lineTo(fr.x, fr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(br.x, br.y + 9); ctx.lineTo(fr.x, fr.y + 9); ctx.lineTo(fl.x, fl.y + 9); ctx.closePath(); ctx.fill();
        onBoard(L); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, BW, BH); ctx.clip(); paintBoard(L, BW, BH, dt); if (selL === L) drawHighlights(); ctx.restore(); ctx.restore(); drawCues(L);
        // square names (A1, B1, ...) on every table: the same name sits straight above or below on the others
        drawSquareNames(L);
        // the layer's name beside its table
        const lab = P(BW, BH * 0.5, L); ctx.fillStyle = LCOL[L]; ctx.font = '700 22px "Atkinson Hyperlegible", system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(LNAME[L], lab.x + 12, lab.y);
        if (L === 1) drawHQs();
        if (L === 1) for (const u of st.units) if (u.alive && SS.LAYER[u.type] === 2 && pos[u.id]) { const q = P(pos[u.id].x, pos[u.id].y, 1); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 16, 6, 0, 0, 7); ctx.fill(); }
        // units standing on this table
        US = 0.82;
        for (const g of ghosts) if (SS.LAYER[g.u.type] === L) drawUnitStack(g.u, { x: g.x, y: g.y, face: g.face, segs: [] }, g);
        for (const u of st.units) if (u.alive && SS.LAYER[u.type] === L && pos[u.id]) drawUnitStack(u, pos[u.id]);
        US = 1;
        ctx.restore();
      }
      for (let i = ghosts.length - 1; i >= 0; i--) if (now > ghosts[i].dieAt + 1.2) ghosts.splice(i, 1);
      // a glowing column through the selected unit's square on every table, and through squares it can attack
      if (selU) {
        const cols = [{ x: selU.x, y: selU.y, c: '255,226,122' }].concat((sel.moves || []).filter(m => m.attack).map(m => ({ x: m.x, y: m.y, c: '255,110,110' })));
        for (const k of cols) {
          for (const L of [3, 2, 1, 0]) { cellPoly(k.x, k.y, L, 3); ctx.strokeStyle = `rgba(${k.c},.85)`; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = `rgba(${k.c},.12)`; ctx.fill(); }
          if (k === cols[0]) for (const L of [3, 2, 1, 0]) { const q = P((k.x + 1) * CELL, k.y * CELL + CELL / 2, L); tag(`${sqName(k.x, k.y)} · ${LNAME[L]}`, q.x + 6 / cam.z, q.y, `rgb(${k.c})`); }
          const a = P(k.x * CELL + CELL / 2, k.y * CELL + CELL / 2, 3), b = P(k.x * CELL + CELL / 2, k.y * CELL + CELL / 2, 0);
          const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, `rgba(${k.c},.05)`); g.addColorStop(0.5, `rgba(${k.c},.32)`); g.addColorStop(1, `rgba(${k.c},.05)`);
          ctx.strokeStyle = g; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        const p = pos[selU.id]; if (p) { const q = P(p.x, p.y, selL); ctx.save(); ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 3; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.ellipse(q.x, q.y - 6, 28, 18, 0, 0, 7); ctx.stroke(); ctx.restore(); }
      }
      if (hover) drawHoverStack(hover.x, hover.y);
      drawFx(dt);
    }
    const sqName = (x, y) => String.fromCharCode(65 + x) + (y + 1);
    function tag(text, x, y, col) {
      const z = cam.z; ctx.save(); ctx.font = `800 ${12 / z}px "Atkinson Hyperlegible", system-ui, sans-serif`;
      const w = ctx.measureText(text).width + 10 / z, h = 17 / z;
      ctx.fillStyle = 'rgba(8,14,30,.85)'; rr(ctx, x, y - h / 2, w, h, 5 / z); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5 / z; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 5 / z, y + 0.5 / z);
      ctx.restore();
    }
    function drawHoverStack(x, y) {
      const a = P(x * CELL + CELL / 2, y * CELL + CELL / 2, 3), b = P(x * CELL + CELL / 2, y * CELL + CELL / 2, 0);
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 / cam.z; ctx.setLineDash([5 / cam.z, 5 / cam.z]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
      for (const L of [3, 2, 1, 0]) {
        cellPoly(x, y, L, 2); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2 / cam.z; ctx.stroke();
        const q = P((x + 1) * CELL, y * CELL + CELL / 2, L);
        tag(`${sqName(x, y)} · ${LNAME[L]}`, q.x + 6 / cam.z, q.y, LCOL[L]);
      }
    }
    function drawHoverFlat(x, y) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5; rr(ctx, x * CELL + 3, y * CELL + 3, CELL - 6, CELL - 6, 8); ctx.stroke(); ctx.restore();
      tag(sqName(x, y), (x + 1) * CELL + 4, y * CELL + CELL / 2, 'rgba(180,220,255,.9)');
    }
    function drawSquareNames(L) {
      const z = cam.z, fs = 8.5 / z; // about 8.5 screen pixels at any zoom
      if (CELL * z < 26) return; // squares too small on screen to hold a name
      ctx.save(); ctx.font = `700 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const ink = L === 1 ? 'rgba(235,250,255,.5)' : L === 0 ? 'rgba(170,225,245,.45)' : 'rgba(225,235,255,.45)';
      const busy = new Set(st.units.filter(u => u.alive && SS.LAYER[u.type] === L).map(u => u.x + ',' + u.y));
      for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) {
        if (busy.has(x + ',' + y)) continue;
        const q = P(x * CELL + 4 / z, y * CELL + 3 / z, L);
        ctx.fillStyle = 'rgba(0,10,25,.55)'; ctx.fillText(sqName(x, y), q.x + 1 / z, q.y + 1 / z);
        ctx.fillStyle = ink; ctx.fillText(sqName(x, y), q.x, q.y);
      }
      // rulers: letters along the front edge, numbers down the left edge
      ctx.font = `800 ${fs * 1.2}px "Atkinson Hyperlegible", system-ui, sans-serif`; ctx.fillStyle = LCOL[L];
      ctx.textAlign = 'center';
      for (let x = 0; x < gw(); x++) { const q = P(x * CELL + CELL / 2, SS.H * CELL, L); ctx.fillText(String.fromCharCode(65 + x), q.x, q.y + 4 / z); }
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let y = 0; y < SS.H; y++) { const q = P(0, y * CELL + CELL / 2, L); ctx.fillText(String(y + 1), q.x - 5 / z, q.y); }
      ctx.restore();
    }
    function drawFlatNames(BW, BH) {
      ctx.save(); ctx.font = '700 11px "Atkinson Hyperlegible", system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) { ctx.fillStyle = 'rgba(0,10,25,.35)'; ctx.fillText(sqName(x, y), x * CELL + 6, y * CELL + 5); ctx.fillStyle = 'rgba(235,248,255,.5)'; ctx.fillText(sqName(x, y), x * CELL + 5, y * CELL + 4); }
      ctx.restore();
    }
    function drawFlatRulers(BW, BH) {
      ctx.save(); ctx.font = '800 13px "Atkinson Hyperlegible", system-ui, sans-serif'; ctx.fillStyle = 'rgba(170,215,255,.85)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let x = 0; x < gw(); x++) ctx.fillText(String.fromCharCode(65 + x), x * CELL + CELL / 2, BH + 13);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (let y = 0; y < SS.H; y++) ctx.fillText(String(y + 1), -14, y * CELL + CELL / 2);
      ctx.restore();
    }
    function drawUnitStack(u, p, ghost) {
      const L = SS.LAYER[u.type]; const col = TEAM[st.players[u.owner].team].color;
      let x = p.x, y = p.y; const BW = BWf(), BH = BHf();
      if (u.type === 'sat' && !ghost) { x = ((x % BW) + BW) % BW; y = ((y % BH) + BH) % BH; }
      const q = P(x, y, L); const bob = L >= 2 ? Math.sin(now * 2 + u.id) * 2 : 0;
      drawUnitAt(u, p, ghost, col, L, q.x, q.y - 10 + bob);
    }

    function drawWaves(BW, BH) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) if (st.map[y][x] === 'w') {
        const X = x * CELL, Y = y * CELL;
        for (let k = 0; k < 2; k++) {
          const ph = now * 0.8 + x * 1.7 + y * 2.3 + k * 3;
          ctx.strokeStyle = `rgba(160,230,255,${0.05 + 0.05 * Math.sin(ph)})`; ctx.lineWidth = 1.4;
          ctx.beginPath(); const yy = Y + 20 + k * 30 + Math.sin(ph) * 4;
          ctx.moveTo(X + 8, yy); ctx.quadraticCurveTo(X + CELL / 2, yy - 6, X + CELL - 8, yy); ctx.stroke();
        }
      }
      ctx.restore();
    }
    function drawSurfaceGlints(BW, BH) { // the water surface laid over submarines
      ctx.save(); ctx.globalAlpha = 0.28;
      for (let y = 0; y < SS.H; y++) for (let x = 0; x < gw(); x++) if (st.map[y][x] === 'w') { ctx.fillStyle = `rgba(40,150,200,${0.6 + 0.2 * Math.sin(now + x + y)})`; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      ctx.restore();
    }

    function drawHQs() {
      for (const p of st.players) {
        let X = p.hq.x * CELL + CELL / 2, Y = p.hq.y * CELL + CELL / 2; const col = TEAM[p.team].color;
        if (view === 'stack') { const q = P(X, Y, 1); X = q.x; Y = q.y - 6; }
        ctx.save(); ctx.translate(X, Y); if (view === 'stack') ctx.scale(0.8, 0.8);
        if (!p.alive) { ctx.fillStyle = 'rgba(30,30,30,.8)'; ctx.beginPath(); ctx.arc(0, 2, 22, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(80,80,80,.6)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.sin(now + i) * 6, -10 - ((now * 12 + i * 9) % 30), 6 + i, 0, 7); ctx.fill(); } ctx.restore(); continue; }
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(3, 8, 26, 12, 0, 0, 7); ctx.fill();
        ctx.fillStyle = lg(ctx, -24, 0, 24, 0, ['#6c7480', '#aab3bf', '#5e6672']); rr(ctx, -24, -10, 48, 22, 6); ctx.fill();
        ctx.fillStyle = rg(ctx, -6, -14, 2, 22, ['#f2f6fb', '#9aa6b5', '#5b6574']); ctx.beginPath(); ctx.arc(0, -8, 15, Math.PI, 0); ctx.fill();
        ctx.fillStyle = col; ctx.fillRect(-24, 4, 48, 4);
        // radar dish
        ctx.save(); ctx.translate(14, -16); ctx.rotate(now * 1.5); ctx.strokeStyle = '#dfe6f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, -1, 1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.restore();
        // flag
        ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-14, -32); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-14, -32); ctx.quadraticCurveTo(-6, -30 + Math.sin(now * 5) * 2, 0, -29); ctx.lineTo(-14, -24); ctx.fill();
        // shields
        for (let i = 0; i < SS.HQ_HP; i++) { const on = i < p.hq.hp; ctx.fillStyle = on ? col : 'rgba(255,255,255,.15)'; ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.3)'; ctx.lineWidth = 1.2; const sx = -12 + i * 12, sy = 24; ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 5, sy - 4); ctx.lineTo(sx + 4, sy + 2); ctx.lineTo(sx, sy + 6); ctx.lineTo(sx - 4, sy + 2); ctx.lineTo(sx - 5, sy - 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      }
    }

    function unitAlpha(u) { return filter < 0 || SS.LAYER[u.type] === filter ? 1 : 0.18; }
    function drawUnit(u, p, ghost) {
      const L = SS.LAYER[u.type]; const col = TEAM[st.players[u.owner].team].color;
      let x = p.x, y = p.y + LIFT[L] + (L >= 2 ? Math.sin(now * 2 + u.id) * 2 : 0);
      const BW = gw() * CELL, BH = SS.H * CELL;
      if (u.type === 'sat' && !ghost) { // in orbit: sliding off one edge brings it back on the other
        if (x < 0 || x > BW || p.y < 0 || p.y > BH) { const wx = ((x % BW) + BW) % BW, wy = (((p.y) % BH) + BH) % BH; const save = { x: p.x, y: p.y }; p.x = wx; p.y = wy; drawUnitAt(u, p, null, col, L, wx, wy + LIFT[L]); p.x = save.x; p.y = save.y; }
      }
      drawUnitAt(u, p, ghost, col, L, x, y);
    }
    function drawUnitAt(u, p, ghost, col, L, x, y) {
      let rot = 0, scl = 1, alpha = unitAlpha(u);
      if (ghost && now > ghost.dieAt) {
        const k = Math.min(1, (now - ghost.dieAt) / (0.9 * SPEED));
        if (u.type === 'sub') { y += 16 * k; alpha *= 1 - k; scl = 1 - 0.3 * k; if (Math.random() < 0.3) parts.push({ x: x + (Math.random() - 0.5) * 20, y, vx: 0, vy: -30, life: 0, max: 0.6, kind: 'splash', s: 1.5 }); }
        else if (u.type === 'hover') { y += 8 * k; rot = 0.5 * k; alpha *= 1 - k; scl = 1 - 0.2 * k; }
        else if (u.type === 'heli') { rot = k * 7; y += 34 * k * k; x += 10 * k; alpha *= 1 - k * k; if (Math.random() < 0.5) parts.push({ x, y, vx: 0, vy: -10, life: 0, max: 0.8, kind: 'smoke', s: 3 }); }
        else { rot = k * 4; x += 18 * k; y -= 10 * k; scl = 1 - 0.5 * k; alpha *= 1 - k; if (Math.random() < 0.4) parts.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0, max: 0.4, kind: 'fire', s: 1.5 }); }
      }
      if (p.born > 0 && now - p.born < 0.9 * SPEED) { const k = Math.max(0, (now - p.born) / (0.9 * SPEED)); alpha *= k; scl *= 0.4 + 0.6 * ease(k); if (k > 0 && k < 1) { ctx.save(); ctx.strokeStyle = rgba(col, 1 - k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 10 + 30 * k, 0, 7); ctx.stroke(); ctx.restore(); } }
      else if (p.born > now) alpha = 0;
      if (alpha <= 0.01) return;
      ctx.save(); ctx.globalAlpha *= alpha;
      if (L === 0) ctx.globalAlpha *= 0.85;
      ctx.fillStyle = rg(ctx, x, y, 2, 32, [rgba(col, L === 3 ? 0.5 : 0.35), rgba(col, 0)]); ctx.beginPath(); ctx.arc(x, y, 32 * US, 0, 7); ctx.fill();
      const wakeK = p.moving ? 1.8 : 1;
      if (L === 1) for (let k = 0; k < 3; k++) { const ph = (now * 1.6 * wakeK + k / 3) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.35 * (1 - ph) * (p.moving ? 1.4 : 1)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x - (p.face || 1) * (16 + ph * 14 * wakeK), y, 6 + ph * 12, -1, 1); ctx.stroke(); }
      if (L === 0) for (let k = 0; k < 3; k++) { const ph = (now * 0.7 * wakeK + k * 0.33 + u.id * 0.1) % 1; ctx.fillStyle = `rgba(200,240,255,${0.5 * (1 - ph)})`; ctx.beginPath(); ctx.arc(x - (p.face || 1) * (8 + ph * 10) + k * 2, y - 6 - ph * 14, 1.5 + k * 0.4, 0, 7); ctx.fill(); }
      if (L === 3 && !ghost && view === 'flat') { ctx.strokeStyle = rgba(col, 0.35); ctx.setLineDash([3, 5]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y - LIFT[3]); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = rgba(col, 0.6); ctx.beginPath(); ctx.ellipse(x, y - LIFT[3], 10, 4, 0, 0, 7); ctx.stroke(); }
      ctx.translate(x, y); ctx.rotate(rot + (p.moving && L >= 1 && L <= 2 ? (p.face || 1) * 0.12 : 0)); ctx.scale((p.face || 1) * scl * 1.3 * US * (L === 3 ? 0.95 : 1), scl * 1.3 * US);
      ART[u.type](ctx, col, now + u.id);
      ctx.restore();
      if (!ghost && st.phase === 'play' && u.owner === st.turn && u.owner === me && !p.moving) {
        if (u.acted) { ctx.fillStyle = 'rgba(10,20,40,.8)'; ctx.beginPath(); ctx.arc(x + 14, y - 13, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#a9c9e2'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 11, y - 13); ctx.lineTo(x + 13.5, y - 10.5); ctx.lineTo(x + 17, y - 15.5); ctx.stroke(); }
        else { const q = 0.5 + 0.5 * Math.sin(now * 4 + u.id); ctx.strokeStyle = `rgba(255,206,58,${0.35 + 0.4 * q})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.stroke(); }
      }
    }
    function drawLayer(L) {
      for (const g of ghosts) if (SS.LAYER[g.u.type] === L) drawUnit(g.u, { x: g.x, y: g.y, face: g.face, segs: [] }, g);
      for (let i = ghosts.length - 1; i >= 0; i--) if (now > ghosts[i].dieAt + 1.2) ghosts.splice(i, 1);
      for (const u of st.units) if (u.alive && SS.LAYER[u.type] === L && pos[u.id]) drawUnit(u, pos[u.id]);
    }
    function drawShadows() {
      for (const u of st.units) if (u.alive && SS.LAYER[u.type] === 2 && pos[u.id]) { const p = pos[u.id]; ctx.fillStyle = `rgba(0,0,0,${0.28 * unitAlpha(u)})`; ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 6, 15, 7, 0, 0, 7); ctx.fill(); }
    }
    function drawClouds(dt, BW, BH) {
      for (const c of clouds) {
        if (!RM) c.x += c.v * dt; if (c.x > BW + 80) c.x = -80;
        ctx.save(); ctx.globalAlpha = filter < 0 ? 0.16 : 0.07; ctx.fillStyle = '#ffffff';
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(c.x + k * 16 * c.s, c.y + Math.sin(k) * 6, 22 * c.s, 13 * c.s, 0, 0, 7); ctx.fill(); }
        ctx.restore();
      }
    }

    function drawHighlights() {
      if (!sel || !sel.moves) return;
      for (const m of sel.moves) {
        const X = m.x * CELL, Y = m.y * CELL; const attack = m.attack;
        const q = 0.5 + 0.5 * Math.sin(now * 4 + m.x + m.y);
        ctx.fillStyle = attack ? `rgba(255,90,90,${0.22 + 0.15 * q})` : `rgba(120,220,255,${0.12 + 0.08 * q})`; rr(ctx, X + 4, Y + 4, CELL - 8, CELL - 8, 10); ctx.fill();
        ctx.strokeStyle = attack ? `rgba(255,140,140,${0.7 + 0.3 * q})` : 'rgba(160,230,255,.55)'; ctx.lineWidth = 2; ctx.stroke();
        if (attack) { ctx.save(); ctx.translate(X + CELL / 2, Y + CELL - 13); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke(); ctx.restore(); }
      }
    }
    function drawSelection() {
      if (!sel || sel.u == null) return;
      const u = st.units[sel.u]; if (!u || !u.alive || !pos[u.id]) return;
      const p = pos[u.id]; const y = p.y + LIFT[SS.LAYER[u.type]];
      ctx.save(); ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 3; ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.arc(p.x, y, 30, 0, 7); ctx.stroke(); ctx.restore();
    }

    function drawFx(dt) {
      for (let i = fxq.length - 1; i >= 0; i--) {
        const f = fxq[i]; const k = (now - f.start) / f.dur;
        if (k < 0) continue;
        let A = f.from, B = f.to;
        if (view === 'stack') { if (f.fromRaw) { A = P(f.fromRaw.x, f.fromRaw.y, f.fromL); A.y -= 10; } if (f.toRaw) { B = P(f.toRaw.x, f.toRaw.y, f.toL); B.y -= 10; } }
        if (!A) { if (!f.done) { f.done = true; boom(B.x, B.y, f.hq); } fxq.splice(i, 1); continue; }
        if (k >= 1) { if (!f.done) { f.done = true; boom(B.x, B.y, f.hq || f.destroyed, f.kind === 'hover' ? 'splash' : null); hooks.onHit && hooks.onHit(f); } if (k > 1.6) fxq.splice(i, 1); continue; }
        const x = A.x + (B.x - A.x) * k, y = A.y + (B.y - A.y) * k;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (f.kind === 'sat') { // laser
          ctx.strokeStyle = `rgba(120,240,255,${1 - k * 0.5})`; ctx.lineWidth = 5 * (1 - k) + 1; ctx.shadowColor = '#7ff'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        } else if (f.kind === 'sub') { // missile from below
          for (let s = 0; s < 8; s++) { const kk = Math.max(0, k - s * 0.04); parts.push({ x: A.x + (B.x - A.x) * kk, y: A.y + (B.y - A.y) * kk, vx: 0, vy: 0, life: 0, max: 0.4, kind: 'smoke', s: 2 }); }
          ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
        } else if (f.kind === 'heli') { for (const o of [-6, 6]) { ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(x + o, y, 3, 0, 7); ctx.fill(); parts.push({ x: x + o, y, vx: 0, vy: 0, life: 0, max: 0.25, kind: 'fire', s: 1.5 }); } }
        else if (f.kind === 'hover') { for (const o of [-8, 0, 8]) { ctx.fillStyle = '#e8eef5'; ctx.beginPath(); ctx.arc(x + o, y + o * 0.3, 3, 0, 7); ctx.fill(); } }
        ctx.restore();
      }
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; const k = (now - r.t) / 0.6; if (k > 1) { rings.splice(i, 1); continue; } ctx.strokeStyle = `rgba(${r.col},${1 - k})`; ctx.lineWidth = 3 * (1 - k) + 0.5; ctx.beginPath(); ctx.arc(r.x, r.y, r.max * k, 0, 7); ctx.stroke(); }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
        const a = 1 - p.life / p.max;
        ctx.save();
        if (p.kind === 'fire') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,${120 + 100 * a | 0},40,${a})`; }
        else if (p.kind === 'splash') { ctx.fillStyle = `rgba(220,245,255,${a})`; }
        else ctx.fillStyle = `rgba(90,90,100,${a * 0.6})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (p.kind === 'smoke' ? 1 + (1 - a) * 2 : 1), 0, 7); ctx.fill(); ctx.restore();
      }
    }

    // ---------- input ----------
    let hover = null, hoverKey = '', marks = [], downAt = 0;
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !st) { hover = null; return; }
      const r = canvas.getBoundingClientRect(), w = toWorld(e.clientX - r.left, e.clientY - r.top);
      let cell = null;
      if (view === 'stack') {
        for (const L of [3, 2, 1, 0]) { const y = (w.y - TOPPAD - idxOf(L) * bandH()) / SQ, x = w.x - (BHf() - y) * SK; if (y >= 0 && y < BHf() && x >= 0 && x < BWf()) { cell = { x: Math.floor(x / CELL), y: Math.floor(y / CELL) }; break; } }
      } else { const x = Math.floor(w.x / CELL), y = Math.floor(w.y / CELL); if (x >= 0 && y >= 0 && x < gw() && y < SS.H) cell = { x, y }; }
      hover = cell;
      const p = pick(e.clientX - r.left, e.clientY - r.top), k = p.unit ? 'u' + p.unit.id : cell ? cell.x + ',' + cell.y : '';
      if (k !== hoverKey) { hoverKey = k; hooks.onHover && hooks.onHover(k ? p : null); }
    });
    canvas.addEventListener('pointerleave', () => { hover = null; if (hoverKey) { hoverKey = ''; hooks.onHover && hooks.onHover(null); } });
    function pick(sx, sy) {
      const w = toWorld(sx, sy);
      if (view === 'stack') {
        let best = null, bd = 30, cell = null;
        for (const u of st.units) {
          if (!u.alive || !pos[u.id]) continue; if (filter >= 0 && SS.LAYER[u.type] !== filter) continue;
          const BW = BWf(), BH = BHf(); let x = pos[u.id].x, y = pos[u.id].y; if (u.type === 'sat') { x = ((x % BW) + BW) % BW; y = ((y % BH) + BH) % BH; }
          const q = P(x, y, SS.LAYER[u.type]); const d = Math.hypot(q.x - w.x, q.y - 10 - w.y) + (u.owner === me && !u.acted ? -6 : 0);
          if (d < bd) { bd = d; best = u; }
        }
        for (const L of [3, 2, 1, 0]) { // which table and square the tap landed on
          const y = (w.y - TOPPAD - idxOf(L) * bandH()) / SQ, x = w.x - (BHf() - y) * SK;
          if (y >= 0 && y < BHf() && x >= 0 && x < BWf()) { cell = { x: Math.floor(x / CELL), y: Math.floor(y / CELL), layer: L }; break; }
        }
        return { unit: best, x: cell ? cell.x : -1, y: cell ? cell.y : -1, inside: !!cell, layer: cell ? cell.layer : null };
      }
      const cx = Math.floor(w.x / CELL), cy = Math.floor(w.y / CELL);
      let best = null, bd = 30;
      for (const u of st.units) {
        if (!u.alive || !pos[u.id]) continue; if (filter >= 0 && SS.LAYER[u.type] !== filter) continue;
        const p = pos[u.id]; const d = Math.hypot(p.x - w.x, p.y + LIFT[SS.LAYER[u.type]] - w.y);
        const bias = u.owner === me && !u.acted ? -6 : 0;
        if (d + bias < bd) { bd = d + bias; best = u; }
      }
      return { unit: best, x: cx, y: cy, inside: cx >= 0 && cy >= 0 && cx < gw() && cy < SS.H };
    }
    const pointers = new Map(); let drag = null, pinch = null, moved = false;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = false; downAt = performance.now(); drag = { x: e.offsetX, y: e.offsetY, cx: cam.tx, cy: cam.ty }; if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.tz }; } });
    canvas.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (pointers.size === 2 && pinch) { const [a, b] = [...pointers.values()]; cam.tz = clampZ(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); cam.user = true; moved = true; return; }
      if (drag && cam.z > cam.fit * 1.05) { const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y; if (Math.hypot(dx, dy) > 8) moved = true; if (moved) { cam.tx = drag.cx - dx / cam.z; cam.ty = drag.cy - dy / cam.z; cam.x = cam.tx; cam.y = cam.ty; } }
    });
    const up = e => { const had = pointers.has(e.pointerId); pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; if (had && !moved && !pointers.size && st) { if (pace.watching(now)) pace.skip(false, now); else hooks.onTap && hooks.onTap(pick(e.offsetX, e.offsetY), performance.now() - downAt > 500); } if (!pointers.size) drag = null; }; // a tap during a rival's order skips ahead
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); drag = null; pinch = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tz = clampZ(cam.tz * Math.exp(-e.deltaY * 0.0015)); cam.user = true; }, { passive: false });
    const clampZ = z => Math.max((cam.fit || 0.5) * 0.9, Math.min((cam.fit || 1) * 3, z));
    root.addEventListener('resize', resize);
    resize(); requestAnimationFrame(frame);

    // a hand-over on one device: put the board back as this player last saw it, then the orders since replay on top
    function snap(s0) { for (const k in pos) delete pos[k]; ghosts.length = 0; fxq.length = 0; pace.reset(); st = null; setState(s0, me, null, filter); }
    return { setState, play, snap, get now() { return now; }, busy: () => pace.busy(now), screenClock: () => pace.screen, watching: () => pace.watching(now), skip: all => pace.skip(all, now), skipOff: () => pace.skipOff(), RM, resize, get view() { return view; }, setView(v) { view = v === 'stack' ? 'stack' : 'flat'; cam.user = false; fit(); cam.z = cam.tz; cam.x = cam.tx; cam.y = cam.ty; }, zoom(f) { cam.tz = clampZ(cam.tz * f); cam.user = true; }, reset() { cam.user = false; fit(); }, focus(x, y) { if (view !== 'flat') return; cam.tx = (x + 0.5) * CELL; cam.ty = (y + 0.5) * CELL; cam.user = true; }, setMarks(list) { marks = list || []; }, get marks() { return marks; }, ART, CELL };
  }

  // standalone unit drawing (for icons in the page)
  function unitIcon(type, color, px) {
    const cv = document.createElement('canvas'); cv.width = px; cv.height = px; const c = cv.getContext('2d');
    c.translate(px / 2, px / 2); c.scale(px / 56, px / 56); ART[type](c, color, 0.3); return cv.toDataURL();
  }

  root.SSRender = { Renderer, unitIcon, ART, CELL, LIFT, Pacer };
})(typeof window !== 'undefined' ? window : globalThis);
