/* Rust Runners — the highway view. Rigs are drawn from a "shown" copy that animations move along their paths;
 * the real game state only decides where they end up, so nothing ever jumps. */
(function (root) {
  'use strict';
  const A = root.RRArt, RR = root.RR;
  const { LW, RH, MARGIN } = A;
  const WORLD_W = (7 + MARGIN * 2) * LW;
  const CHUNK = 8;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const cx = col => (MARGIN + col) * LW + LW / 2;
  const cy = row => -row * RH - RH / 2;
  const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, vw = 0, vh = 0;
    const cam = { x: WORLD_W / 2, y: 0, z: 1, base: 1, mul: 1, ty: 0, shake: 0, follow: true, user: 0 };
    let state = null, me = null, marks = null, sel = null, droneMode = false, pick = null, droneTgt = null, planning = false;
    const shown = {};      // car id -> {x, y, ang, wreck, gone, alpha, flip, smoke}
    let stormShown = -3, lastSeq = 0;
    const queue = [];      // animation steps: {dur, start(), tick(k), end()}
    let cur = null, curT = 0;
    let seqShow = null, seqOn = false, lastReveal = null; // the step-by-step reveal
    const parts = [];
    let targets = [];
    const chunks = {};
    let t = 0, last = performance.now(), bolt = null, nextBolt = 2, flash = 0;
    const drone = { on: false, x: 0, y: 0 };

    function resize() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(root.devicePixelRatio || 1, 2.5);
      vw = r.width; vh = r.height; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      // show lots of the road: about 15 rows on a phone, 18 on a big screen; zoom buttons and pinch adjust it
      cam.base = Math.min(vw / ((7 + 0.6) * LW), vh / ((vw > 900 ? 18 : 15) * RH));
      cam.z = cam.base * cam.mul;
    }

    // ---------- state in, animations out ----------
    function setState(st, myPid, hl) {
      const same = st === state;
      const first = !state || st.gid !== state.gid;
      state = st; me = myPid; marks = hl ? hl.marks : null; sel = hl ? hl.sel : null; droneMode = hl ? !!hl.drone : false; pick = hl ? hl.pick || null : null; droneTgt = hl ? (hl.droneTgt ?? null) : null; planning = hl ? !!hl.planning : false;
      if (first) {
        for (const k in shown) delete shown[k];
        for (const c of st.cars) shown[c.id] = { x: cx(c.col), y: cy(c.row), ang: 0, wreck: c.state === 'wreck', gone: c.state === 'gone', alpha: c.state === 'gone' ? 0 : 1, flip: 0 };
        stormShown = st.storm; lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; seqShow = null; seqOn = false; lastReveal = null;
        cam.ty = cam.y = focusY(); return;
      }
      if (same) return;
      const fresh = (st.fxq || []).filter(f => f.seq > lastSeq);
      if (st.fx && st.fx.seq > lastSeq && !fresh.length) fresh.push(st.fx);
      for (const f of fresh) enqueue(f);
      if (st.fx) lastSeq = Math.max(lastSeq, st.fx.seq || 0);
      queue.push({ dur: 0.35, start: reconcileStart, tick: reconcileTick, end: () => {} });
    }
    const busy = () => !!cur || queue.length > 0;

    // anything the fx didn't cover glides to where the state says it is
    let rec = null;
    function reconcileStart() {
      rec = [];
      for (const c of state.cars) {
        const s = shown[c.id] || (shown[c.id] = { x: cx(c.col), y: cy(c.row), ang: 0, alpha: 1, flip: 0 });
        rec.push({ s, x0: s.x, y0: s.y, x1: cx(c.col), y1: cy(c.row), a0: s.alpha, a1: c.state === 'gone' ? 0 : 1, w: c.state === 'wreck', a: s.ang });
      }
      rec.storm0 = stormShown; rec.storm1 = state.storm;
    }
    function reconcileTick(k) {
      const e = ease(k);
      for (const r of rec) { r.s.x = r.x0 + (r.x1 - r.x0) * e; r.s.y = r.y0 + (r.y1 - r.y0) * e; r.s.alpha = r.a0 + (r.a1 - r.a0) * e; r.s.ang = r.a * (1 - e); if (k >= 1) { r.s.wreck = r.w; r.s.gone = r.a1 === 0; } }
      stormShown = rec.storm0 + (rec.storm1 - rec.storm0) * e;
    }

    function enqueue(f) {
      const S = (id) => shown[id] || (shown[id] = { x: 0, y: 0, ang: 0, alpha: 1, flip: 0 });
      // step by step (the default), the same steps as the 3D view: each pick in turn, then one rig at a time
      const stepwise = !reduced && !!(hooks.stepwise && hooks.stepwise());
      if (f.kind === 'reveal') {
        lastReveal = f;
        if (!stepwise) { queue.push({ dur: reduced ? 0.6 : 1.7, start: () => { hooks.reveal && hooks.reveal(f); }, tick: () => {}, end: () => {} }); return; }
        const n = f.picks.length;
        f.picks.forEach((p, i) => {
          const q = hooks.isMine && hooks.isMine(p.pid) ? 0.6 : 1;
          const info = stage => ({ stage, pick: p, i, n });
          if (p.kind === 'pass') { queue.push({ dur: 0.7 * q, kind: 'seqPass', seq: true, start: () => { seqShow = null; hooks.seq && hooks.seq(info('pass')); }, tick: () => {}, end: () => {} }); return; }
          queue.push({ dur: 0.8 * q, kind: 'seqDice', seq: true, start: () => { followMany([p.car]); seqShow = { pid: p.pid, car: p.car, stage: 'dice' }; hooks.seq && hooks.seq(info('dice')); hooks.sound && hooks.sound('dice'); }, tick: () => {}, end: () => {} });
          queue.push({ dur: 1.0 * q, kind: 'seqPick', seq: true, start: () => { const s = S(p.car); followAt(p.kind === 'move' && p.row != null ? (s.y + cy(p.row)) / 2 + RH * 2 : s.y + RH * 2); seqShow = { pid: p.pid, car: p.car, stage: 'pick', row: p.row, col: p.col, path: p.path, drone: p.drone }; hooks.seq && hooks.seq(info('pick')); hooks.sound && hooks.sound('step'); }, tick: () => {}, end: () => { seqShow = null; } });
        });
        return;
      }
      if (f.kind === 'moves') {
        const mkRun = m => {
          const s = S(m.car);
          const pts = [[s.x, s.y]].concat(m.path.map(([r, c]) => [cx(c), cy(r)]));
          return { m, s, pts, ok: (m.events || []).filter(e => e.kind === 'crash' && e.ok), bad: (m.events || []).find(e => e.kind === 'crash' && !e.ok), dust: 0 };
        };
        const runTick = (r, k) => {
          const segs = r.pts.length - 1; if (!segs) return;
          const p = ease(k) * segs, i = Math.min(segs - 1, Math.floor(p)), u = p - i;
          const [x0, y0] = r.pts[i], [x1, y1] = r.pts[i + 1];
          r.s.x = x0 + (x1 - x0) * u; r.s.y = y0 + (y1 - y0) * u;
          const target = Math.atan2(x1 - x0, -(y1 - y0)); r.s.ang += (target - r.s.ang) * 0.25;
          if (t - r.dust > 0.03) { r.dust = t; dust(r.s.x, r.s.y + 20, r.m.bonus ? 2 : 1); }
          for (const e of r.ok) if (!e.done && Math.abs(r.s.y - cy(e.at[0])) < 10 && Math.abs(r.s.x - cx(e.at[1])) < 20) { e.done = true; sparks(r.s.x, r.s.y - 10, 18); cam.shake = 6; hooks.sound && hooks.sound('crunch'); hooks.toast && hooks.toast(`Crash roll ${e.roll}: smashed through!`); }
        };
        if (stepwise) {
          const rv = lastReveal && lastReveal.turn === f.turn ? lastReveal : null;
          f.list.forEach((m, i) => {
            const pick = rv ? rv.picks.find(p => p.pid === m.pid) : null; let r = null;
            queue.push({ dur: Math.max(0.8, Math.min(1.4, Math.max(1, m.path.length) * 0.16)), kind: 'seqDrive', seq: true,
              start: () => { r = mkRun(m); followMany([m.car]); const end = m.path[m.path.length - 1]; seqShow = end ? { pid: m.pid, car: m.car, stage: 'drive', row: pick && pick.row != null ? pick.row : end[0], col: pick && pick.col != null ? pick.col : end[1] } : null; hooks.seq && hooks.seq({ stage: 'drive', pick, move: m, i, n: f.list.length }); hooks.sound && hooks.sound(m.bonus ? 'boost' : 'drive'); },
              tick: k => runTick(r, k), end: () => { r.s.ang *= 0.5; seqShow = null; } });
            if ((m.events || []).some(e => e.kind === 'crash' && !e.ok)) queue.push(spinOut(m.car, `Crash roll ${m.events.find(e => e.kind === 'crash' && !e.ok).roll}: wrecked!`));
          });
          return;
        }
        // every rig drives at the same time
        const runs = f.list.map(mkRun);
        const most = Math.max(1, ...runs.map(r => r.pts.length - 1));
        const dur = reduced ? 0.3 : Math.max(0.7, most * 0.17);
        queue.push({
          dur, start: () => { hooks.sound && hooks.sound(f.list.some(m => m.bonus) ? 'boost' : 'drive'); followMany(f.list.map(m => m.car)); },
          tick: (k) => { for (const r of runs) runTick(r, k); },
          end: () => { for (const r of runs) r.s.ang *= 0.5; }
        });
        for (const r of runs) if (r.bad) queue.push(spinOut(r.m.car, `Crash roll ${r.bad.roll}: wrecked!`));
        return;
      }
      if (f.kind === 'ram') {
        const all = f.rolls.map(x => S(x.car)), mx = all.reduce((a, s) => a + s.x, 0) / all.length, my = all.reduce((a, s) => a + s.y, 0) / all.length;
        queue.push({ dur: 0.55, start: () => { followAt(my); hooks.ram && hooks.ram(f); hooks.sound && hooks.sound('slam'); cam.shake = 14; sparks(mx, my, 40); },
          tick: (k) => { const o = Math.sin(k * Math.PI) * 12; all.forEach((s, i) => { const dx = (i % 2 ? 1 : -1) * o; s.x += dx - (s._o || 0); s._o = dx; }); },
          end: () => { all.forEach(s => { s.x -= s._o || 0; s._o = 0; }); } });
        if (f.wrecked.length) f.wrecked.forEach((id, i) => queue.push(spinOut(id, i ? null : null))); else queue.push({ dur: 0.25, start: () => {}, tick: () => {}, end: () => {} });
        return;
      }
      if (f.kind === 'shoot') {
        const a = S(f.car), b = S(f.target);
        queue.push({ dur: 0.45, start: () => { followAt(a.y); hooks.sound && hooks.sound('shot'); }, tick: (k) => { tracer = { x0: a.x, y0: a.y - 30, x1: b.x, y1: b.y, k }; }, end: () => { tracer = null; if (f.hit) { sparks(b.x, b.y, 30); fire(b.x, b.y); } else puff(b.x + 26, b.y - 10); } });
        if (f.hit) queue.push(spinOut(f.target, `Hit! (rolled ${f.roll})`)); else queue.push(note(`Missed (rolled ${f.roll})`));
        return;
      }
      if (f.kind === 'drone') {
        const b = S(f.target);
        queue.push({ dur: 1.1, start: () => { followAt(b.y); drone.on = true; hooks.sound && hooks.sound('drone'); },
          tick: (k) => { const e = easeOut(Math.min(1, k * 1.4)); drone.x = b.x + (1 - e) * 160; drone.y = b.y - 90 - (1 - e) * 420; if (k > 0.75 && !drone.zap) { drone.zap = true; beam = { x: drone.x, y: drone.y, x1: b.x, y1: b.y }; } },
          end: () => { beam = null; drone.zap = false; if (f.hit) { sparks(b.x, b.y, 50); cam.shake = 6; b.dizzy = 1.6; } else puff(b.x - 30, b.y); } });
        queue.push(note(f.hit ? `Drone rolled ${f.roll}: stunned! It loses ${f.next ? 'its drive next round' : 'its drive this round'}.` : `Drone rolled ${f.roll}: missed`));
        queue.push({ dur: 0.7, start: () => {}, tick: (k) => { drone.y -= 12; drone.x += 4; }, end: () => { drone.on = false; } });
        return;
      }
      if (f.kind === 'repair') {
        const s = S(f.car);
        queue.push({ dur: 0.9, start: () => { followAt(s.y); hooks.sound && hooks.sound('wrench'); }, tick: (k) => { s.flip = 1 - easeOut(k); if (Math.random() < 0.4) sparks(s.x, s.y, 2); }, end: () => { s.wreck = false; s.flip = 0; } });
        return;
      }
      if (f.kind === 'storm') {
        const from = stormShown;
        queue.push({ dur: 0.9, start: () => { boltNow(); }, tick: (k) => { stormShown = from + (f.to - from) * ease(k); for (const id of f.eaten) { const s = S(id); if (s.y > cy(stormShown) - 10) { s.alpha = Math.max(0, s.alpha - 0.05); s.ang += 0.15; } } }, end: () => { for (const id of f.eaten) { S(id).alpha = 0; S(id).gone = true; } } });
        return;
      }
      if (f.kind === 'win') { queue.push({ dur: 0.6, start: () => {}, tick: () => {}, end: () => { hooks.win && hooks.win(f); } }); }
    }
    function spinOut(id, msg) {
      const s = shown[id];
      return { dur: 0.8, start: () => { hooks.sound && hooks.sound('wreck'); if (msg && hooks.toast) hooks.toast(msg); cam.shake = Math.max(cam.shake, 8); },
        tick: (k) => { const e = easeOut(k); s.ang = (s._a0 == null ? (s._a0 = s.ang) : s._a0) + e * Math.PI * 1.6; s.flip = e; if (Math.random() < 0.5) smoke(s.x, s.y); },
        end: () => { s.wreck = true; s.flip = 0; s._a0 = null; s.ang = 0.5; } };
    }
    const note = (msg) => ({ dur: 0.35, start: () => hooks.toast && hooks.toast(msg), tick: () => {}, end: () => {} });
    let tracer = null, beam = null;

    // ---------- particles ----------
    function P(x, y, vx, vy, life, kind, s) { parts.push({ x, y, vx, vy, life: 0, max: life, kind, s }); }
    function dust(x, y, n) { for (let i = 0; i < n * 2; i++) P(x + (Math.random() - 0.5) * 20, y, (Math.random() - 0.5) * 40, 30 + Math.random() * 40, 0.8 + Math.random() * 0.6, 'dust', 4 + Math.random() * 6); }
    function sparks(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 80 + Math.random() * 220; P(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.3 + Math.random() * 0.4, 'spark', 1.5 + Math.random() * 2); } }
    function smoke(x, y) { P(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 20, -20 - Math.random() * 30, 1.2 + Math.random(), 'smoke', 8 + Math.random() * 8); }
    function fire(x, y) { for (let i = 0; i < 24; i++) P(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 40, -40 - Math.random() * 60, 0.4 + Math.random() * 0.4, 'fire', 4 + Math.random() * 5); }
    function puff(x, y) { for (let i = 0; i < 12; i++) P(x, y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.6, 'dust', 5); }

    // ---------- camera ----------
    let followIds = null, followY = null;
    function followMany(ids) { followIds = ids; followY = null; }
    function followAt(y) { followIds = null; followY = y; }
    function focusY() {
      if (!state) return 0;
      if (followY != null) return followY - RH * 2;
      if (followIds && followIds.length) { const ys = followIds.filter(id => shown[id]).map(id => shown[id].y); if (ys.length) { const lo = Math.min(...ys), hi = Math.max(...ys), span = vh / cam.z * 0.8; return hi - lo < span ? (lo + hi) / 2 - RH * 2 : lo + span / 2; } }
      // planning: keep the picked rig and every place it can go on screen
      if (planning && sel != null && shown[sel]) { const ys = [shown[sel].y].concat((marks || []).map(m => cy(m.row)), pick ? [cy(pick.row)] : []); return (Math.min(...ys) + Math.max(...ys)) / 2; }
      const mine = state.cars.filter(c => c.pid === me && c.state !== 'gone' && (!planning || (c.state === 'run' && !c.moved)));
      const ys = mine.length ? mine.map(c => cy(c.row)) : [cy(RR.leaderRow(state))];
      return (Math.min(...ys) + Math.max(...ys)) / 2 - RH * 3; // keep more road ahead than behind
    }

    // ---------- frame ----------
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      // run the animation queue
      if (!cur && queue.length) { cur = queue.shift(); curT = 0; if (seqOn && !cur.seq) { seqOn = false; seqShow = null; hooks.seq && hooks.seq(null); } if (cur.seq) seqOn = true; cur.start(); }
      if (cur) { curT += dt; const k = Math.min(1, curT / Math.max(0.01, cur.dur)); cur.tick(k); if (k >= 1) { cur.end(); cur = null; if (!queue.length) { followIds = null; followY = null; if (seqOn) { seqOn = false; seqShow = null; hooks.seq && hooks.seq(null); } if (!(down && moved)) { cam.user = 0; cam.follow = true; } hooks.idle && hooks.idle(); } } }
      // shown rigs facing forward again when resting
      if (cam.user > 0) cam.user -= dt; else if (cam.follow) cam.ty = focusY();
      cam.y += (cam.ty - cam.y) * Math.min(1, dt * 4);
      // keep camera inside the track
      if (state) { const top = cy(state.track.length - 4), bot = cy(-3) + RH; cam.y = Math.max(top + vh / 2 / cam.z, Math.min(bot - vh / 2 / cam.z + RH * 2, cam.y)); }
      cam.z += (cam.base * cam.mul - cam.z) * Math.min(1, dt * 8);
      cam.shake *= 0.88;
      draw(dt);
      requestAnimationFrame(frame);
    }

    function draw(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#c98d4e'; ctx.fillRect(0, 0, vw, vh);
      targets = [];
      if (!state) return;
      const sx = (Math.random() - 0.5) * cam.shake, sy = (Math.random() - 0.5) * cam.shake;
      ctx.save();
      ctx.translate(vw / 2 + sx, vh / 2 + sy); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
      const top = cam.y - vh / 2 / cam.z - RH, bot = cam.y + vh / 2 / cam.z + RH;
      // terrain chunks
      const r0 = Math.max(0, Math.floor(-bot / RH / CHUNK)), r1 = Math.floor(-top / RH / CHUNK);
      for (let k = r0 - 1; k <= r1 + 1; k++) {
        if (k < 0 || k * CHUNK >= state.track.length) { if (k < 0) { ctx.fillStyle = '#b07a44'; ctx.fillRect(0, -(k * CHUNK) * RH - CHUNK * RH, WORLD_W, CHUNK * RH); } continue; }
        ctx.drawImage(chunk(k), 0, -(k * CHUNK + CHUNK) * RH, WORLD_W, CHUNK * RH);
      }
      drawSpaces(top, bot);
      // start line
      ctx.fillStyle = 'rgba(242,230,207,0.8)'; for (let i = 0; i < 14; i++) ctx.fillRect(MARGIN * LW + i * (7 * LW / 14), cy(0) + RH / 2 - 4, 7 * LW / 28, 4);
      A.drawHaven(ctx, MARGIN * LW - 20, -RR.FINISH * RH, 7 * LW + 40);
      for (const h of state.hulks) A.drawHulk(ctx, cx(h.col), cy(h.row), h.row * 13 + h.col);
      drawMarks();
      drawPick();
      drawSeq();
      drawCars();
      drawFx();
      drawParticles(dt);
      drawStorm();
      drawStormWarning();
      if (drone.on) { ctx.save(); ctx.translate(drone.x, drone.y); A.drawDrone(ctx, t); ctx.restore(); }
      ctx.restore();
      drawHeat();
      drawWarnLabels();
      drawStrip();
      if (flash > 0) { ctx.fillStyle = `rgba(220,225,255,${flash})`; ctx.fillRect(0, 0, vw, vh); flash *= 0.85; if (flash < 0.02) flash = 0; }
    }

    // faint space outlines so the board reads as squares, and a mile marker every 5 rows
    function drawSpaces(top, bot) {
      const rTop = Math.min(state.track.length - 1, Math.ceil(-top / RH)), rBot = Math.max(0, Math.floor(-bot / RH));
      const x0 = MARGIN * LW, x1 = (MARGIN + 7) * LW;
      ctx.save();
      ctx.strokeStyle = 'rgba(70,35,12,0.22)'; ctx.lineWidth = 1.2;
      for (let r = rBot; r <= rTop + 1; r++) { const y = -r * RH; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
      for (let c = 0; c <= 7; c++) { const x = (MARGIN + c) * LW; ctx.beginPath(); ctx.moveTo(x, -(rTop + 1) * RH); ctx.lineTo(x, -rBot * RH); ctx.stroke(); }
      ctx.font = '700 15px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let r = Math.ceil(rBot / 5) * 5; r <= rTop; r += 5) {
        if (r === 0 || r >= RR.FINISH) continue;
        const y = -r * RH - RH + 14, x = x0 + 20; // a small sign in the corner of the left lane: rows left to Haven
        ctx.fillStyle = '#2f7a4e'; A.rr(ctx, x - 16, y - 10, 32, 20, 4); ctx.fill(); ctx.strokeStyle = '#f2e6cf'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#f2e6cf'; ctx.fillText(RR.FINISH - r, x, y + 0.5);
      }
      ctx.restore();
    }

    function chunk(k) {
      if (chunks[k]) return chunks[k];
      const cv = document.createElement('canvas'), sc = 2;
      cv.width = WORLD_W * sc; cv.height = CHUNK * RH * sc;
      A.paintChunk(cv.getContext('2d'), state.track, k * CHUNK, CHUNK, sc);
      chunks[k] = cv; return cv;
    }

    function drawPick() {
      if (!pick || busy()) return;
      const s = shown[pick.car]; if (!s) return;
      const pts = [[s.x, s.y]].concat((pick.path || []).map(([r, c]) => [cx(c), cy(r)]));
      ctx.save(); ctx.strokeStyle = 'rgba(232,116,42,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([2, 12]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]);
      const x = cx(pick.col), y = cy(pick.row), q = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.fillStyle = 'rgba(232,116,42,0.35)'; ctx.beginPath(); ctx.arc(x, y, 26 + q * 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8742a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 26 + q * 3, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '400 13px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GO', x, y + 1);
      ctx.restore();
    }
    // the step-by-step reveal: a ring on the rig being shown, its route and where it's going, in its driver's colour
    function drawSeq() {
      if (!seqShow || !shown[seqShow.car] || !state.players[seqShow.pid]) return;
      const s = shown[seqShow.car], col = RR.TEAMS[state.players[seqShow.pid].pet].color, q = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (seqShow.stage !== 'drive') { ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 32 + q * 3, 40 + q * 3, 0, 0, 7); ctx.stroke(); }
      if (seqShow.stage === 'pick' && seqShow.path) { const pts = [[s.x, s.y]].concat(seqShow.path.map(([r, c]) => [cx(c), cy(r)])); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.setLineDash([2, 12]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]); }
      if (seqShow.row != null) { const x = cx(seqShow.col), y = cy(seqShow.row); ctx.globalAlpha = 0.35; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 26 + q * 3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 26 + q * 3, 0, 7); ctx.stroke(); }
      if (seqShow.drone != null && shown[seqShow.drone]) { const d = shown[seqShow.drone]; ctx.strokeStyle = '#ff4d3d'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(d.x, d.y, 34, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🛸', d.x, d.y - 44); }
      ctx.restore();
    }
    function drawMarks() {
      if (!marks || busy()) return;
      for (const m of marks) {
        const x = cx(m.col), y = cy(m.row), p = 0.5 + 0.5 * Math.sin(t * 5 + m.row);
        const col = m.ram ? '#ff4d3d' : m.crashes ? '#ff9a3c' : m.bonus ? '#2fb8ac' : '#f2e6cf';
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20;
        ctx.beginPath(); ctx.arc(x, y, 22 + p * 3, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col + '33'; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
        ctx.fillStyle = col; ctx.font = '700 15px "Barlow Semi Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(m.ram ? Math.round(m.ram * 100) + '%' : m.crashes ? '!' : m.bonus ? '⚡' : '', x, y + 1);
        ctx.restore();
        targets.push({ kind: 'mark', data: m, x, y, r: 28 });
      }
    }

    function drawCars() {
      const list = state.cars.filter(c => shown[c.id] && shown[c.id].alpha > 0.01).sort((a, b) => shown[b.id].y - shown[a.id].y);
      for (const c of list) {
        const s = shown[c.id]; const p = state.players[c.pid];
        const col = RR.TEAMS[p.pet].color;
        ctx.save(); ctx.translate(s.x, s.y); ctx.globalAlpha = s.alpha;
        const mine = c.pid === me && planning;
        const isSel = sel === c.id;
        if (isSel || (mine && c.state === 'run' && !c.moved && !busy())) {
          const q = 0.5 + 0.5 * Math.sin(t * 4);
          ctx.strokeStyle = isSel ? '#e8742a' : 'rgba(242,230,207,0.6)'; ctx.lineWidth = isSel ? 4 : 2; ctx.beginPath(); ctx.ellipse(0, 4, 30 + q * 2, 38 + q * 2, 0, 0, 7); ctx.stroke();
        }
        if (droneTgt === c.id && !busy()) { ctx.save(); ctx.strokeStyle = '#ff4d3d'; ctx.lineWidth = 3; ctx.setLineDash([5, 4]); ctx.lineDashOffset = t * 30; ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.stroke(); ctx.restore(); ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🛸', 0, -44); }
        if (droneMode && c.pid !== me && c.state === 'run') { const q = 0.5 + 0.5 * Math.sin(t * 6); ctx.strokeStyle = `rgba(255,77,61,${0.6 + q * 0.4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.moveTo(-40, 0); ctx.lineTo(-24, 0); ctx.moveTo(40, 0); ctx.lineTo(24, 0); ctx.moveTo(0, -40); ctx.lineTo(0, -24); ctx.moveTo(0, 40); ctx.lineTo(0, 24); ctx.stroke(); }
        ctx.rotate(s.ang);
        const sc = 1 - (s.flip || 0) * 0.15; ctx.scale(sc, 1);
        A.drawRig(ctx, c.size, col, p.pet, { wreck: s.wreck || (s.flip || 0) > 0.6 });
        ctx.restore();
        if (s.wreck && c.state === 'wreck' && Math.random() < 0.08) smoke(s.x, s.y);
        // size badge
        ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x + 24, s.y + 22, 10, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2e2a2b'; ctx.font = '400 12px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.size, s.x + 24, s.y + 23); ctx.restore();
        if (c.moved && c.state === 'run' && state.phase === 'plan' && !busy()) {
          ctx.save(); ctx.globalAlpha = s.alpha * 0.9; ctx.fillStyle = c.stun ? 'rgba(90,60,160,0.9)' : 'rgba(46,42,43,0.85)'; ctx.beginPath(); ctx.arc(s.x - 24, s.y + 22, 9, 0, 7); ctx.fill();
          ctx.fillStyle = '#f2e6cf'; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.stun ? '💫' : '✓', s.x - 24, s.y + 23); ctx.restore();
        }
        // stunned: little stars circling the rig (while stunned, and for a moment after the hit)
        if ((c.stun && c.state === 'run' && state.phase === 'plan') || s.dizzy > 0) {
          if (s.dizzy > 0) s.dizzy -= 1 / 60;
          ctx.save(); ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = s.alpha;
          for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; ctx.fillText('⭐', s.x + Math.cos(a) * 22, s.y - 30 + Math.sin(a) * 7); }
          ctx.restore();
        }
        if (c.state !== 'gone' && state.phase === 'plan' && !busy()) {
          const k = RR.stormForecast(state, 3).roundsLeft(c.row);
          if (k) {
            const q = k === 1 ? 0.75 + 0.25 * Math.sin(t * 6) : 1;
            ctx.save(); ctx.globalAlpha = s.alpha * q;
            ctx.fillStyle = k === 1 ? '#d9362b' : k === 2 ? '#e8742a' : '#c9a227'; ctx.strokeStyle = '#2e2a2b'; ctx.lineWidth = 2;
            A.rr(ctx, s.x - 40, s.y - 40, 30, 20, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.font = '400 12px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⚡' + k, s.x - 25, s.y - 29);
            ctx.restore();
          }
        }
        targets.push({ kind: 'car', data: c, x: s.x, y: s.y, r: 30 });
      }
    }

    function drawFx() {
      if (tracer) {
        const { x0, y0, x1, y1, k } = tracer; const e = Math.min(1, k * 1.3);
        const hx = x0 + (x1 - x0) * e, hy = y0 + (y1 - y0) * e;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 3; ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(x0 + (x1 - x0) * Math.max(0, e - 0.3), y0 + (y1 - y0) * Math.max(0, e - 0.3)); ctx.lineTo(hx, hy); ctx.stroke();
        if (k < 0.2) { ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(x0, y0, 10, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (beam) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,90,80,0.9)'; ctx.lineWidth = 4 + Math.random() * 3; ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(beam.x1, beam.y1); ctx.stroke(); ctx.restore(); }
    }

    function drawParticles(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
        const a = 1 - p.life / p.max;
        ctx.save();
        if (p.kind === 'dust') { ctx.fillStyle = `rgba(222,180,120,${a * 0.45})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 + p.life), 0, 7); ctx.fill(); }
        else if (p.kind === 'smoke') { ctx.fillStyle = `rgba(50,45,50,${a * 0.4})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 + p.life * 1.5), 0, 7); ctx.fill(); }
        else { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.kind === 'fire' ? `rgba(255,${120 + 100 * a | 0},40,${a})` : `rgba(255,230,150,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill(); }
        ctx.restore();
      }
    }

    function boltNow() { const x = 40 + Math.random() * (WORLD_W - 80); const pts = [[x, cy(stormShown) + 20]]; let px = x, py = pts[0][1]; for (let i = 0; i < 9; i++) { px += (Math.random() - 0.5) * 60; py += 28 + Math.random() * 20; pts.push([px, py]); } bolt = { pts, life: 0.25 }; flash = 0.35; hooks.sound && hooks.sound('thunder'); }
    function drawStorm() {
      const yTop = cy(stormShown) - RH / 2; // the storm covers rows <= storm
      const yBot = cam.y + vh / 2 / cam.z + 60;
      if (yTop > yBot) return;
      ctx.save();
      // ragged dust front
      const front = ctx.createLinearGradient(0, yTop - 90, 0, yTop + 40);
      front.addColorStop(0, 'rgba(59,58,107,0)'); front.addColorStop(0.6, 'rgba(90,70,100,0.55)'); front.addColorStop(1, 'rgba(40,38,80,0.95)');
      ctx.fillStyle = front; ctx.beginPath(); ctx.moveTo(-50, yBot);
      for (let x = -50; x <= WORLD_W + 50; x += 20) ctx.lineTo(x, yTop - 30 + Math.sin(x / 40 + t * 1.7) * 14 + Math.sin(x / 13 - t * 3) * 6);
      ctx.lineTo(WORLD_W + 50, yBot); ctx.fill();
      ctx.fillStyle = lgStorm(yTop, yBot); ctx.fillRect(-50, yTop + 10, WORLD_W + 100, yBot - yTop);
      // rolling billows
      for (let i = 0; i < 9; i++) { const bx = ((i * 97 + t * (18 + i * 3)) % (WORLD_W + 200)) - 100, by = yTop + 30 + (i % 3) * 50; ctx.fillStyle = `rgba(${70 + i * 4},${66 + i * 3},${120 + i * 4},0.55)`; ctx.beginPath(); ctx.ellipse(bx, by, 90, 40, 0, 0, 7); ctx.fill(); }
      // rain
      ctx.strokeStyle = 'rgba(200,210,255,0.35)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 80; i++) { const rx = (i * 53 + t * 260) % WORLD_W, ry = yTop + ((i * 71 + t * 600) % Math.max(50, yBot - yTop)); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 6, ry + 18); ctx.stroke(); }
      // lightning
      nextBolt -= 1 / 60; if (nextBolt < 0) { nextBolt = 2.5 + Math.random() * 4; if (!reduced) boltNow(); }
      if (bolt) { bolt.life -= 1 / 60; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(230,235,255,${Math.max(0, bolt.life * 4)})`; ctx.lineWidth = 3; ctx.shadowColor = '#bcd0ff'; ctx.shadowBlur = 18; ctx.beginPath(); bolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); if (bolt.life <= 0) bolt = null; }
      ctx.restore();
    }
    // hazard stripes on the rows the storm reaches in the next 1, 2 and 3 rounds, with a label on each band
    const BAND = [{ c: '255,70,50', a: 0.34 }, { c: '255,150,40', a: 0.22 }, { c: '255,215,80', a: 0.14 }];
    let warnLabels = [];
    // labels sit at the left edge of the screen, whatever the zoom
    function drawWarnLabels() {
      ctx.save(); ctx.font = '400 12px Bungee, Impact, sans-serif'; ctx.textBaseline = 'middle';
      for (const l of warnLabels) {
        const sy = (l.y - cam.y) * cam.z + vh / 2; if (sy < 150 || sy > vh - 10) continue; // stay clear of the zoom buttons
        const w = ctx.measureText(l.text).width + 16, lx = 8; // on the roadside, left of the lanes
        ctx.fillStyle = 'rgba(46,42,43,0.9)'; A.rr(ctx, lx, sy - 12, w, 24, 8); ctx.fill();
        ctx.strokeStyle = ['#ff6a55', '#ff9a3c', '#e8c24a'][l.k]; ctx.lineWidth = 2; A.rr(ctx, lx, sy - 12, w, 24, 8); ctx.stroke();
        ctx.fillStyle = ['#ffc2b8', '#ffd9a8', '#fff2c0'][l.k]; ctx.fillText(l.text, lx + 8, sy + 1);
      }
      ctx.restore();
    }
    function drawStormWarning() {
      warnLabels = [];
      if (!state || state.phase !== 'plan' || busy()) return;
      const fc = RR.stormForecast(state, 3);
      let prev = state.storm;
      fc.edges.forEach((edge, k) => {
        if (edge <= prev) return;
        const yA = cy(edge) - RH / 2, yB = cy(prev + 1) + RH / 2, b = BAND[k];
        const pulse = k === 0 ? 0.75 + 0.25 * Math.sin(t * 4) : 1;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, yA, WORLD_W, yB - yA); ctx.clip();
        ctx.fillStyle = `rgba(${b.c},${b.a * pulse})`; ctx.fillRect(0, yA, WORLD_W, yB - yA);
        ctx.strokeStyle = `rgba(${b.c},${Math.min(1, b.a * 1.6) * pulse})`; ctx.lineWidth = 9;
        for (let x = -RH * 3; x < WORLD_W + RH * 3; x += 34) { ctx.beginPath(); ctx.moveTo(x, yB); ctx.lineTo(x + (yB - yA), yA); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = `rgba(${b.c},0.9)`; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(0, yA); ctx.lineTo(WORLD_W, yA); ctx.stroke(); ctx.setLineDash([]);
        warnLabels.push({ y: yA + Math.min(RH / 2, (yB - yA) / 2), k, text: k === 0 ? (fc.lastInRound ? '⚡ After this turn' : `⚡ In ${fc.turnsLeftInRound} turns`) : `⚡ ${k + 1} rounds` });
        prev = edge;
      });
    }
    function lgStorm(y0, y1) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(48,46,92,0.96)'); g.addColorStop(1, 'rgba(22,20,48,1)'); return g; }

    function drawHeat() { // warm late-afternoon light from the top
      const g = ctx.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, 'rgba(255,170,90,0.16)'); g.addColorStop(0.5, 'rgba(255,170,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
      const v = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, vw / 2, vh / 2, Math.max(vw, vh) * 0.8); v.addColorStop(0, 'rgba(40,20,10,0)'); v.addColorStop(1, 'rgba(40,20,10,0.35)'); ctx.fillStyle = v; ctx.fillRect(0, 0, vw, vh);
    }

    // road map strip on the right edge: where everyone is, and the storm
    function drawStrip() {
      const x = vw - 22, y0 = 64, y1 = vh - 20, H = y1 - y0;
      const Y = row => y1 - (Math.max(0, Math.min(RR.FINISH, row)) / RR.FINISH) * H;
      ctx.save();
      ctx.fillStyle = 'rgba(46,42,43,0.85)'; A.rr(ctx, x - 7, y0 - 8, 14, H + 16, 7); ctx.fill();
      ctx.fillStyle = 'rgba(59,58,107,0.95)'; ctx.fillRect(x - 5, Y(stormShown), 10, y1 - Y(stormShown));
      ctx.fillStyle = '#2fb8ac'; ctx.fillRect(x - 5, y0 - 4, 10, 4);
      if (state.phase === 'plan') { const e = RR.stormForecast(state, 1).edges[0]; ctx.fillStyle = 'rgba(255,70,50,0.85)'; ctx.fillRect(x - 5, Y(e + 1), 10, Math.max(2, Y(stormShown) - Y(e + 1))); }
      for (const c of state.cars) { const s = shown[c.id]; if (!s || s.alpha < 0.1) continue; const row = -(s.y + RH / 2) / RH; ctx.fillStyle = RR.TEAMS[state.players[c.pid].pet].color; ctx.globalAlpha = s.wreck ? 0.45 : 1; ctx.beginPath(); ctx.arc(x, Y(row), 4, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      const vy0 = Y(-(cam.y - vh / 2 / cam.z) / RH), vy1 = Y(-(cam.y + vh / 2 / cam.z) / RH);
      ctx.strokeStyle = 'rgba(242,230,207,0.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 9, vy0, 18, vy1 - vy0);
      ctx.restore();
      targets.push({ kind: 'strip', x: x, y: (y0 + y1) / 2, r: 0, screen: { x0: x - 14, x1: x + 14, y0, y1, toRow: sy => (y1 - sy) / H * RR.FINISH } });
    }

    // ---------- input ----------
    const toWorld = (sx, sy) => ({ x: (sx - vw / 2) / cam.z + cam.x, y: (sy - vh / 2) / cam.z + cam.y });
    let down = null, moved = false;
    const hitsAt = (sx, sy) => { const w = toWorld(sx, sy); return targets.filter(tg => tg.r && Math.hypot(tg.x - w.x, tg.y - w.y) < tg.r).sort((a, b) => (a.kind === 'mark' ? 0 : 1) - (b.kind === 'mark' ? 0 : 1) || Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y)); };
    let lpT = null; // a long press looks at a rig (its card) without acting on it
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); down = { x: e.offsetX, y: e.offsetY, cy: cam.ty }; moved = false; clearTimeout(lpT);
      if (hooks.look) { const d0 = down; lpT = setTimeout(() => { if (down === d0 && !moved) { d0.long = true; hooks.look(hitsAt(d0.x, d0.y), d0.x, d0.y); } }, 550); } });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hooks.hover) hooks.hover([], 0, 0); });
    canvas.addEventListener('pointermove', e => { if (!down && e.pointerType === 'mouse' && hooks.hover) hooks.hover(hitsAt(e.offsetX, e.offsetY), e.offsetX, e.offsetY); if (!down) return; const dy = e.offsetY - down.y; if (Math.abs(dy) > 8) moved = true; if (moved) { cam.ty = down.cy - dy / cam.z; cam.y = cam.ty; cam.user = 4; } });
    canvas.addEventListener('pointerup', e => {
      if (!down) return; const was = moved, long = down.long; down = null; clearTimeout(lpT); if (was || long) return;
      const sx = e.offsetX, sy = e.offsetY;
      const strip = targets.find(tg => tg.kind === 'strip' && sx >= tg.screen.x0 && sx <= tg.screen.x1 && sy >= tg.screen.y0 && sy <= tg.screen.y1);
      if (strip) { cam.ty = cy(strip.screen.toRow(sy)); cam.user = 5; return; }
      if (cur && cur.seq) { skip(false); return; } // a tap during the step-by-step reveal skips ahead one step
      const w = toWorld(sx, sy);
      const hits = targets.filter(tg => tg.r && Math.hypot(tg.x - w.x, tg.y - w.y) < tg.r).sort((a, b) => (a.kind === 'mark' ? 0 : 1) - (b.kind === 'mark' ? 0 : 1) || Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y));
      hooks.onTap && hooks.onTap(hits);
    });
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey) { zoomBy(Math.exp(-e.deltaY * 0.01)); return; } cam.ty += e.deltaY / cam.z; cam.user = 4; }, { passive: false });
    const touches = new Map(); let pinch0 = null;
    canvas.addEventListener('touchstart', e => { if (e.touches.length === 2) { const [a, b] = e.touches; pinch0 = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), m: cam.mul }; down = null; } }, { passive: true });
    canvas.addEventListener('touchmove', e => { if (pinch0 && e.touches.length === 2) { const [a, b] = e.touches; cam.mul = clampMul(pinch0.m * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch0.d); } }, { passive: true });
    canvas.addEventListener('touchend', e => { if (e.touches.length < 2) pinch0 = null; }, { passive: true });
    const clampMul = m => Math.max(0.55, Math.min(2.2, m));
    function zoomBy(f) { cam.mul = clampMul(cam.mul * f); }
    root.addEventListener('resize', resize);
    resize(); requestAnimationFrame(frame);

    function skip(all) {
      if (cur && cur.seq) curT = cur.dur;
      if (all) for (const q of queue) if (q.seq) q.dur = q.kind === 'seqDrive' ? 0.25 : 0.01;
    }
    return { setState, busy, resize, zoom: zoomBy, skip, debugKind: () => cur && cur.kind, forget() { state = null; queue.length = 0; cur = null; seqShow = null; seqOn = false; }, recenter() { cam.user = 0; cam.follow = true; },
      get seqActive() { return !!(cur && cur.seq) || queue.some(q => q.seq); },
      focusCar(id) { const s = shown[id]; if (!s) return; cam.ty = s.y - RH * 2; cam.user = 30; },
      focusRow(row) { cam.ty = cy(row) - RH * 2; cam.user = 30; },
      snap() { followIds = null; followY = null; cam.user = 0; cam.follow = true; },
      ease() { if (!(down && moved)) { cam.user = 0; cam.follow = true; } },
      get chunks() { return chunks; } };
  }
  root.RRRender = { Renderer };
})(typeof window !== 'undefined' ? window : globalThis);
