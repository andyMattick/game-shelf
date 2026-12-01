/* Last Fleet: the flat fallback (no WebGL, or ?flat=1). The Reach seen from above on a 2D canvas: the lanes, the
 * stars, the planets on their orbits with their bugs, holders and bases, the stations with their names. Beats are
 * short flashes and labels; battles report on the map (no arena). Same API as the 3D renderer. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  function create(canvas, hooks) {
    const ctx = canvas.getContext('2d'), stage = canvas.parentElement;
    let st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, queue = [], cur = null, curT = 0, skipAll = false, t = 0, vw = 1, vh = 1, dpr = 1, sc = 20, ox = 0, oy = 0, msg = [];
    const resize = () => { const r = stage.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); vw = r.width; vh = r.height; canvas.width = vw * dpr; canvas.height = vh * dpr; fit(); };
    function fit() { if (!vis) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const S of vis.map.systems) { x0 = Math.min(x0, S.x - 4); x1 = Math.max(x1, S.x + 4); z0 = Math.min(z0, S.z - 4); z1 = Math.max(z1, S.z + 4); } const sf = hooks.safe ? hooks.safe() : { b: 0, r: 0 }; sc = Math.min((vw - (sf.r || 0)) / (x1 - x0), (vh - (sf.b || 0)) / (z1 - z0)); ox = (vw - (sf.r || 0)) / 2 - (x0 + x1) / 2 * sc; oy = (vh - (sf.b || 0)) / 2 - (z0 + z1) / 2 * sc; }
    const P = (x, z) => [ox + x * sc, oy + z * sc];
    const orbit = (k) => 0.95 + k * 0.5;
    const ppos = id => { const p = vis.map.planets[id], S = vis.map.systems[p.sys], k = S.planets.indexOf(id), a = p.phase + t * 0.02; return S.core ? [S.x, S.z] : [S.x + Math.cos(a) * orbit(k), S.z + Math.sin(a) * orbit(k)]; };
    function setState(s, v, u) { const prev = st; st = s; viewer = v; ui = u || ui; if (!s) { vis = null; queue = []; cur = null; return; } if (!prev || prev.gid !== s.gid || !vis) { vis = JSON.parse(JSON.stringify(s)); lastSeq = s.fx.seq; fit(); return; } for (const f of s.fxq.filter(f => f.seq > lastSeq)) { queue.push(f); lastSeq = f.seq; } }
    const busy = () => !!cur || queue.length > 0;
    function frame(now) {
      const dt = 1 / 60; t += dt; const held = hooks.paused && hooks.paused();
      if (!held && !cur && queue.length) { cur = queue.shift(); curT = 0; const f = cur; hooks.seq && hooks.seq({ stage: 'beat', kind: f.kind, pid: f.pid, seq: f.seq, busy: true }); if (f.kind === 'card') hooks.card && hooks.card(f); if (f.kind === 'turn') hooks.turn && hooks.turn(f); if (/ground|invade|space|swarm/.test(f.kind)) hooks.battle && hooks.battle(f); if (f.kind === 'collect' || f.kind === 'sell') hooks.ore && hooks.ore(f); msg.push({ text: f.kind, t0: t }); }
      if (cur && !held) { curT += skipAll ? 9 : dt; const fast = hooks.fastBots && hooks.fastBots(); if (curT > (fast ? 0.3 : 0.9) * (root.LF_TEST_SPEED || 1)) { cur = null; if (!queue.length) { vis = JSON.parse(JSON.stringify(st)); skipAll = false; hooks.seq && hooks.seq(null); hooks.idle && hooks.idle(); } } }
      draw(); root.requestAnimationFrame(frame);
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#04060f'; ctx.fillRect(0, 0, vw, vh); if (!vis) return;
      ctx.strokeStyle = 'rgba(95,212,255,.35)'; ctx.lineWidth = 2; for (const [a, b] of vis.map.lanes) { const A = vis.map.systems[a], B = vis.map.systems[b]; const p = P(A.x, A.z), q = P(B.x, B.z); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
      for (const S of vis.map.systems) { const p = P(S.x, S.z); const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], sc * 0.8); g.addColorStop(0, '#fff3c8'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], sc * 0.8, 0, TAU); ctx.fill(); ctx.fillStyle = '#e9f2ff'; ctx.font = `700 ${Math.max(10, sc * 0.5)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(S.name.toUpperCase(), p[0], p[1] + sc * 3.4); }
      for (const pl of vis.map.planets) { if (pl.kind === 'core') continue; const q = vis.pl[pl.id], [x, z] = ppos(pl.id), p = P(x, z), own = q.holder != null ? q.holder : q.base ? q.base.owner : null; ctx.fillStyle = q.bugs > 0 || q.hive > 0 ? '#a0389a' : q.bugs == null ? '#56607a' : '#5f8fb8'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(4, sc * 0.3), 0, TAU); ctx.fill(); if (own != null) { ctx.strokeStyle = vis.players[own].color; ctx.lineWidth = 2; ctx.stroke(); } if (q.hive > 0) { ctx.fillStyle = '#ff5adf'; ctx.fillText('👑', p[0], p[1] - sc * 0.4); } if (q.base) { ctx.fillStyle = '#fff'; ctx.fillText('🏠', p[0] + sc * 0.5, p[1]); } }
      for (const s of vis.stations) { if (!s.alive) continue; const S = vis.map.systems[s.sys], i = vis.stations.filter(x => x.alive && x.sys === s.sys).indexOf(s), a = Math.PI / 2 + i * 1.1, p = P(S.x + Math.cos(a) * 3, S.z + Math.sin(a) * 3); ctx.fillStyle = vis.players[s.pid].color; ctx.fillRect(p[0] - 9, p[1] - 4, 18, 8); if (ui.active === s.id) { ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.strokeRect(p[0] - 12, p[1] - 7, 24, 14); } ctx.fillStyle = '#fff'; ctx.font = '600 10px system-ui'; ctx.fillText(s.name, p[0], p[1] - 9); }
      if (ui.targets) for (const o of ui.targets) { const S = vis.map.systems[o.to], p = P(S.x, S.z); ctx.strokeStyle = '#ffcf6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p[0], p[1], sc * 3.1, 0, TAU); ctx.stroke(); }
    }
    function hitAt(x, y) {
      if (!vis) return null; let best = null, bd = 30;
      for (const s of vis.stations) { if (!s.alive) continue; const S = vis.map.systems[s.sys], i = vis.stations.filter(q => q.alive && q.sys === s.sys).indexOf(s), a = Math.PI / 2 + i * 1.1, p = P(S.x + Math.cos(a) * 3, S.z + Math.sin(a) * 3), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = { kind: 'station', id: s.id }; } }
      for (const pl of vis.map.planets) { const [px, pz] = ppos(pl.id), p = P(px, pz), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = { kind: 'planet', id: pl.id }; } }
      if (!best) for (const S of vis.map.systems) { const p = P(S.x, S.z), d = Math.hypot(p[0] - x, p[1] - y); if (d < sc * 3) best = { kind: 'system', id: S.id }; }
      return best;
    }
    canvas.addEventListener('pointerup', e => { const r = canvas.getBoundingClientRect(); const h = hitAt(e.clientX - r.left, e.clientY - r.top); if (busy() && hooks.tapWhileBusy && hooks.tapWhileBusy()) { curT = 99; return; } hooks.onTap && hooks.onTap(h, e.clientX - r.left, e.clientY - r.top); });
    canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = canvas.getBoundingClientRect(); hooks.hover && hooks.hover(hitAt(e.clientX - r.left, e.clientY - r.top), e.clientX - r.left, e.clientY - r.top); });
    root.addEventListener('resize', resize); resize(); root.requestAnimationFrame(frame);
    return { setState, busy, resize, sync: () => {}, is3D: false, setUI: u => { ui = u || {}; }, skip: all => { if (all) skipAll = true; else curT = 99; }, skipping: () => skipAll, botWait: busy, zoom() {}, rotate() {}, tilt() {}, home() {}, flySys() {}, flyPlanet() {}, flyStation() {}, arenaOn: () => false, arenaSkip() {}, hitAt, _debug: { started: () => [], cur: () => cur && cur.kind, queue: () => queue.length, planetXY: id => { const [x, z] = ppos(id); return P(x, z); } } };
  }
  root.LFRender2D = { create };
})(window);
