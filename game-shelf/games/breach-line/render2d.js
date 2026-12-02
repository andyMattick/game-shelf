/* Breach Line: the flat 2D board, used only when this device has no WebGL. Same API as render3d.js
 * (BLRender2D.Renderer(canvas, hooks)); a top-down chart of the rift: rings, sectors, walls, cities, bugs and mechs.
 * It plays the fx queue as a short beat per event (pick, then result) so other players' moves are still followed. */
(function (root) {
  'use strict';
  const BL = root.BL, TAU = Math.PI * 2;
  const SECT = ['#e8483a', '#46c46a', '#3f8cff'], RR = [0.17, 0.33, 0.49, 0.65, 0.88], RB = [0.09, 0.25, 0.41, 0.57, 0.74];
  const ang = (s, f) => (s + (f == null ? 0.5 : f)) * TAU / 6 - TAU / 4 - TAU / 12;
  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d'); if (!ctx) return null;
    let st = null, ui = {}, vw = 1, vh = 1, dpr = 1, R = 1, cx = 0, cy = 0, lastSeq = 0, queue = [], cur = null, t0 = 0, msg = null;
    const hits = [];
    function resize() { const r = canvas.parentElement.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = r.width; vh = r.height; canvas.width = vw * dpr; canvas.height = vh * dpr; R = Math.min(vw, vh) * 0.47; cx = vw / 2; cy = vh / 2; draw(); }
    const P = (s, r, f, k) => { const a = ang(s, f), rad = R * (RR[r] + (k || 0)); return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]; };
    function setState(s, view, u) { const prev = st; st = s; ui = u || {}; if (!s) { queue = []; return; } if (!prev || prev.gid !== s.gid) lastSeq = s.fx.seq; for (const f of (s.fxq || []).filter(f => f.seq > lastSeq)) { lastSeq = f.seq; queue.push(f); } draw(); }
    function tick() {
      const now = performance.now(), held = hooks.paused && hooks.paused();
      if (!cur && queue.length && !held) { cur = queue.shift(); t0 = now; const mine = hooks.isMine && hooks.isMine(cur.pid); const watched = !mine && !(hooks.fastBots && hooks.fastBots()) && (cur.kind === 'card' || cur.kind === 'hcard' || cur.kind === 'mmove'); cur.dur = (watched ? 1000 : ['advance', 'wall', 'city', 'boss', 'flare', 'kill', 'dive', 'rise', 'mphase'].includes(cur.kind) ? 600 : 120) * (root.BL_TEST_SPEED || 1); msg = describe(cur); if (cur.kind === 'turn') hooks.turn && hooks.turn(cur); if (watched) hooks.seq && hooks.seq({ stage: 'pick', pid: cur.pid, text: msg }); if (cur.kind === 'over') hooks.over && hooks.over(cur); if (['xp', 'repair', 'breach', 'draw'].includes(cur.kind)) hooks.flow && hooks.flow(cur); }
      if (cur && now - t0 >= cur.dur) { cur = null; msg = null; if (!queue.length) { hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } }
      draw(); root.requestAnimationFrame(tick);
    }
    function describe(f) { if (f.kind === 'card') return BL.DCARDS[f.card].name; if (f.kind === 'hcard') return 'The Hive plays a card'; if (f.kind === 'boss') return (BL.BOSS[f.bug] ? BL.BOSS[f.bug].name : 'A boss') + ' rises!'; if (f.kind === 'wall') return f.up ? 'Wall rebuilt' : 'Wall breached!'; if (f.kind === 'city') return BL.CITY[f.s] + (f.hp ? ' hit!' : ' falls!'); if (f.kind === 'dive') return 'A mech dives into the rift!'; if (f.kind === 'rise') return 'Back up from the rift!'; return null; }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); hits.length = 0; if (!st) return;
      for (let s = 0; s < 6; s++) for (let r = 4; r >= 0; r--) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * (r === 4 ? 1 : RB[r + 1]), ang(s, 0), ang(s, 1)); ctx.closePath(); ctx.fillStyle = r === 4 ? '#1f2a20' : `rgba(${20 + r * 8},${40 + r * 14},${70 + r * 12},1)`; ctx.fill(); ctx.strokeStyle = 'rgba(160,220,255,.2)'; ctx.stroke(); }
      ctx.fillStyle = '#9a5aff'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.08, 0, TAU); ctx.fill();
      for (let s = 0; s < 6; s++) { ctx.strokeStyle = st.walls[s] ? SECT[Math.floor(s / 2)] : 'rgba(255,255,255,.15)'; ctx.lineWidth = st.walls[s] ? 6 : 2; ctx.beginPath(); ctx.arc(cx, cy, R * RB[4], ang(s, 0.04), ang(s, 0.96)); ctx.stroke(); const [x, y] = P(s, 4, 0.5, 0.05); ctx.fillStyle = st.cities[s] ? (st.cities[s] > 1 ? '#ffd690' : '#a08050') : '#442222'; ctx.fillRect(x - 9, y - 9, 18, 18); }
      const byS = {};
      for (const m of st.mons) { const k = m.s + ',' + m.r, i = byS[k] = (byS[k] || 0) + 1; const [x, y] = P(m.s, m.r, 0.2 + (i % 5) * 0.15, (Math.floor(i / 5) - 0.5) * 0.06); const rad = m.boss ? 13 : 7; ctx.fillStyle = m.boss ? '#ff4fc8' : '#c070ff'; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill(); if (ui.mons && ui.mons.includes(m.id)) { ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 3; ctx.stroke(); } ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(m.hp, x, y + 3); hits.push({ kind: 'mon', id: m.id, x, y, r: rad + 6 }); }
      for (const mc of st.mechs) { if (mc.diving) continue; const [x, y] = P(mc.s, mc.r, 0.5, 0.05); ctx.fillStyle = BL.MECHS[mc.id].color; ctx.fillRect(x - 9, y - 9, 18, 18); if (ui.selMech === mc.id || (ui.mechs && ui.mechs.includes(mc.id))) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.strokeRect(x - 11, y - 11, 22, 22); } hits.push({ kind: 'mech', id: mc.id, x, y, r: 14 }); }
      if (ui.spaces) for (const q of ui.spaces) { const [x, y] = P(q.s, q.r); ctx.strokeStyle = '#59e0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.stroke(); }
      if (st.raid) { ctx.fillStyle = 'rgba(40,0,40,.82)'; ctx.fillRect(0, 0, vw, vh); ctx.fillStyle = '#ffb6ea'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('THE HIVE CAVERN', cx, cy - 40); const M = st.mother; ctx.fillText(M.phase === 1 ? 'Claws ' + M.wp.map(w => w.plates + '/' + w.hp).join('  ') : M.phase === 2 ? `Heart ${M.heart} · guards ${M.guards}` : `Core ${M.core}`, cx, cy); }
      if (msg) { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(cx - 150, 14, 300, 30); ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText(msg, cx, 34); }
    }
    function hitAt(x, y) {
      for (const h of hits) if (Math.hypot(x - h.x, y - h.y) < h.r) return { kind: h.kind, id: h.id };
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / R; if (r > 1) return null;
      let a = Math.atan2(dy, dx) + TAU / 4 + TAU / 12; a = ((a % TAU) + TAU) % TAU; const s = Math.floor(a / (TAU / 6)) % 6; let ring = 0; for (let i = 0; i < 5; i++) if (r >= RB[i]) ring = i; return { kind: 'space', s, r: ring };
    }
    canvas.addEventListener('click', e => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (cur && !(hooks.canAct && hooks.canAct())) { t0 = 0; return; } const h = hitAt(x, y); hooks.onTap && hooks.onTap(h ? Object.assign(h, { sx: x, sy: y }) : { kind: 'none', sx: x, sy: y }); });
    root.addEventListener('resize', resize); resize(); root.requestAnimationFrame(tick);
    return { setState, busy: () => !!cur || queue.length > 0, resize, skip: all => { if (all) { queue = queue.filter(f => f.kind === 'over'); } t0 = 0; }, zoom() {}, overview() {}, cavern: () => !!(st && st.raid), hitAt, is3D: false };
  }
  root.BLRender2D = { Renderer };
})(typeof window !== 'undefined' ? window : globalThis);
