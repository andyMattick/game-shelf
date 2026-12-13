/* Midnight Manor — the mansion view: camera, rooms, doors, stairs, pawns, lighting, effects, and tap targets. */
(function (root) {
  'use strict';
  const { C, W, roomCanvas, drawPet, drawChest, objectSlots, rr, lg, rg, shade, srand, shadow, noShadow } = root.MMArt;
  const MM = root.MM;
  const DW = 58; // door width

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, vw = 0, vh = 0;
    const cam = { x: C / 2, y: C / 2, z: 1, tx: C / 2, ty: C / 2, tz: 1, follow: true };
    let floor = 1, floorFade = 1, lastFloorChange = 0;
    let state = null, me = null, hl = null;
    const pawnPos = {}; // pid -> {x,y,f}
    const reveal = {};  // roomId -> time first seen
    const doorAnim = {}; // 'room:side' -> time opened
    const particles = [];
    let targets = [];
    let t0 = performance.now(), now = 0;
    const light = document.createElement('canvas'); const lctx = light.getContext('2d');
    const dust = Array.from({ length: 70 }, (_, i) => { const r = srand(i * 11 + 3); return { x: r() * 2000 - 1000, y: r() * 1600 - 1300, s: r() * 1.6 + 0.4, v: r() * 6 + 2, p: r() * 6 }; });

    function resize() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(root.devicePixelRatio || 1, 2.5);
      vw = r.width; vh = r.height; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      light.width = canvas.width; light.height = canvas.height;
      // the starting zoom (Dec 12, 2026): a room fills about half the shorter side (as in 3D); never smaller than 64 px
      cam.minZ = 64 / C; cam.maxZ = Math.max(2.4, Math.max(vw, vh) * 1.4 / C);
      if (!cam.userZoomed) cam.tz = defaultZ();
    }

    const defaultZ = () => { const m = Math.min(vw, vh); return (m < 600 ? Math.max(150, Math.min(260, m * 0.56)) : Math.max(200, Math.min(330, m * 0.5))) / C; };
    const roomXY = (room) => ({ x: room.x * C, y: room.y * C });
    function pawnSpot(st, p, i) {
      const OFF = [[-30, 16], [30, 16], [-30, 58], [30, 58]];
      const slotIdx = st.players.filter(q => q.room === p.room && q.id < p.id).length;
      const o = OFF[slotIdx % 4];
      if (p.room === 'out') return { x: C / 2 + o[0] * 1.3, y: C + 46 + (o[1] - 16) * 0.6, f: 1 };
      const r = st.rooms[p.room];
      return { x: r.x * C + C / 2 + o[0], y: r.y * C + C / 2 + o[1] - 8, f: r.f };
    }

    function setState(st, myPid, highlights) {
      const prev = state; state = st; me = myPid; hl = highlights || null;
      if (!st) return;
      for (const r of st.rooms) if (!(r.id in reveal)) reveal[r.id] = prev ? now : -9999;
      st.players.forEach((p, i) => {
        const dest = pawnSpot(st, p, i);
        let pp = pawnPos[p.id];
        if (!pp || !prev) { pawnPos[p.id] = { x: dest.x, y: dest.y, f: dest.f, alpha: 1, scale: 1, spin: 0, steps: [], step: null }; return; }
        const was = prev.players[p.id] ? prev.players[p.id].room : p.room;
        if (was === p.room) { if (Math.hypot(pp.x - dest.x, pp.y - dest.y) > 2 && !pp.steps.length) pp.steps.push({ k: 'walk', x: dest.x, y: dest.y, dur: 0.3 }); return; }
        route(st, pp, was, p.room, dest, p.id);
      });
      if (prev) for (const r of st.rooms) for (const s of MM.SIDES) { const a = prev.rooms[r.id] && prev.rooms[r.id].doors[s]; if (a === 'closed' && r.doors[s] !== 'closed') doorAnim[r.id + ':' + s] = now; }
    }

    // how a pawn gets from one room to another: through the doorway, down the stairs, or through a swirl of magic
    function doorPt(A, side, inset) { return { x: A.x * C + C / 2 + MM.DX[side] * (C / 2 - inset), y: A.y * C + C / 2 + MM.DY[side] * (C / 2 - inset) }; }
    function route(st, pp, from, to, dest, pid) {
      const Q = pp.steps;
      const walk = (x, y, d) => Q.push({ k: 'walk', x, y, dur: d || 0.34 });
      if (from === 'out' || to === 'out') { // the front doors
        const door = { x: C / 2, y: C - 4 };
        walk(door.x, door.y); walk(dest.x, dest.y); return;
      }
      const A = st.rooms[from], B = st.rooms[to];
      const side = MM.SIDES.find(sd => A.doors[sd] === to);
      if (side && A.f === B.f) { const d = doorPt(A, side, 0); walk(d.x, d.y); walk(dest.x, dest.y); return; }
      if (side) { // stairs: walk onto them, go down/up out of sight, come out of the other end
        const a = doorPt(A, side, 40), b = doorPt(B, MM.OPP[side], 40);
        walk(a.x, a.y);
        Q.push({ k: 'fade', a: 0, sc: B.f > A.f ? 1.25 : 0.6, dur: 0.35 });
        Q.push({ k: 'jump', x: b.x, y: b.y, f: B.f, pid });
        Q.push({ k: 'fade', a: 1, sc: 1, dur: 0.35 });
        walk(dest.x, dest.y); return;
      }
      // passage, trapdoor, swap, pounce: swirl away and swirl in
      Q.push({ k: 'fade', a: 0, sc: 0.2, spin: 6, dur: 0.5, fx: 'magic' });
      Q.push({ k: 'jump', x: dest.x, y: dest.y, f: dest.f, pid });
      Q.push({ k: 'fade', a: 1, sc: 1, spin: 0, dur: 0.5, fx: 'magic' });
    }
    function stepPawns(dt) {
      for (const k in pawnPos) {
        const pp = pawnPos[k];
        if (!pp.step && pp.steps.length) { pp.step = pp.steps.shift(); pp.st = 0; pp.from = { x: pp.x, y: pp.y, a: pp.alpha, sc: pp.scale, spin: pp.spin }; if (pp.step.k === 'walk') pp.hop = now; if (pp.step.fx) burstAtPawn(+k, pp.step.fx); }
        const s = pp.step; if (!s) continue;
        if (s.k === 'act' && !s.begun) { s.begun = true; if (s.onStart) s.onStart(); }
        if (s.k === 'jump') {
          pp.x = s.x; pp.y = s.y; pp.f = s.f; pp.step = null;
          if (state && state.turn === s.pid && cam.follow) { setFloor(s.f); cam.tx = s.x; cam.ty = s.y; }
          continue;
        }
        pp.st += dt; const u = Math.min(1, pp.st / s.dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        if (s.k === 'walk') { pp.x = pp.from.x + (s.x - pp.from.x) * e; pp.y = pp.from.y + (s.y - pp.from.y) * e; }
        if (s.k === 'fade') { pp.alpha = pp.from.a + (s.a - pp.from.a) * e; pp.scale = pp.from.sc + (s.sc - pp.from.sc) * e; pp.spin = pp.from.spin + ((s.spin || 0) - pp.from.spin) * e; }
        if (state && state.turn === +k && cam.follow) { if (pp.f !== floor && s.k !== 'fade') setFloor(pp.f); cam.tx = pp.x; cam.ty = pp.y - 10; }
        if (u >= 1) { if (s.onEnd) s.onEnd(); pp.step = null; }
      }
    }
    const pawnsBusy = () => Object.values(pawnPos).some(p => p.step || p.steps.length) || cards.length > 0;

    // ---------- watchable turns (Andy, Nov 29, 2026): someone else's action shows what it picked, then its target ----------
    // Queued on the pawn like every other step, from the game's fx, so each screen shows the same beats in the same order.
    let aim = null, skipAll = false;
    const held = () => !!(hooks.paused && hooks.paused());
    function aimPt(i) {
      if (!state) return null;
      if (i.target != null && pawnPos[i.target]) { const q = pawnPos[i.target]; return { x: q.x, y: q.y, f: q.f }; }
      if (i.exit) return { x: C / 2, y: C - 4, f: 1 };
      const r = state.rooms[i.room]; if (!r) return null;
      if (i.side) { const d = doorPt(r, i.side, 34); return { x: d.x, y: d.y, f: r.f }; }
      if (i.obj) { const o = objPos(i.room, i.obj); if (o) return { x: o.x, y: o.y, f: r.f }; }
      if (i.chest != null) return { x: r.x * C + C / 2, y: r.y * C + C / 2 - 30, f: r.f };
      return { x: r.x * C + C / 2, y: r.y * C + C / 2, f: r.f };
    }
    function intent(pid, info) {
      const pp = pawnPos[pid]; if (!pp) return;
      const seq = stage => hooks.seq && hooks.seq(Object.assign({ stage, pid }, info));
      pp.steps.push({ k: 'act', dur: 0.9, onStart: () => { aim = { pid, stage: 'pick', info, t0: now }; if (info.say) say(pid, info.say, 1.8); seq('pick'); } });
      pp.steps.push({ k: 'act', dur: 0.9, onStart: () => { aim = { pid, stage: 'aim', info, t0: now, P: aimPt(info) }; if (info.say && !bubbles[pid]) say(pid, info.say, 1.0); seq('aim'); }, onEnd: () => { aim = null; seq('go'); } });
    }
    function then(pid, fn) { const pp = pawnPos[pid]; if (!pp) { fn(); return; } pp.steps.push({ k: 'act', dur: 0.01, onStart: fn }); }
    // the explorer being watched may not be the one whose turn it is now (its last action can end its turn)
    function skip(all) { if (all) { skipAll = true; return; } let pp = pawnPos[aim ? aim.pid : state && state.turn]; if (!pp || !pp.step) pp = Object.values(pawnPos).find(q => q.step); if (pp && pp.step && pp.step.dur) pp.st = pp.step.dur; }

    // ---------- showing what other players do ----------
    const bubbles = {};   // pid -> {text, t0, dur}
    const cards = [];     // clue cards floating up out of furniture
    let looking = null;   // {room, obj, until}: magnifier over furniture being searched
    const wobble = {};    // chest id -> until
    let keyFly = null;    // {from:{x,y}, to:{x,y}, t0, dur}
    let marks = [];       // {x, y, t0, ok}: tick or cross over a chest
    function say(pid, text, dur) { bubbles[pid] = { text, t0: now, dur: dur || 1.6 }; }
    function objPos(roomId, obj) { const r = state.rooms[roomId]; if (!r) return null; const t = MM.TILES[r.tile]; const i = t.objects.indexOf(obj); if (i < 0) return null; const [ox, oy] = objectSlots(t.objects.length)[i]; return { x: r.x * C + ox, y: r.y * C + oy }; }
    function standNear(pt, roomId) { const r = state.rooms[roomId]; const cx = r.x * C + C / 2, cy = r.y * C + C / 2 + 10; const dx = cx - pt.x, dy = cy - pt.y, d = Math.hypot(dx, dy) || 1; return { x: pt.x + dx / d * 46, y: pt.y + dy / d * 46 }; }
    function home(pid) { const p = state.players[pid]; return pawnSpot(state, p, pid); }
    // walk to the door, wait while the door die rolls, then (if it stayed shut) walk back
    function doorWalk(pid, roomId, side, opens, dur) {
      const pp = pawnPos[pid]; if (!pp || roomId == null || !state.rooms[roomId]) return;
      const d = doorPt(state.rooms[roomId], side, 34);
      pp.steps.push({ k: 'walk', x: d.x, y: d.y, dur: 0.45 });
      pp.steps.push({ k: 'act', dur, onStart: () => say(pid, opens ? 'Let\'s see what\'s in here…' : 'Come on, open up…', dur) });
      if (!opens) { const h = home(pid); pp.steps.push({ k: 'act', dur: 0.4, onStart: () => say(pid, 'Stuck!', 1) }); pp.steps.push({ k: 'walk', x: h.x, y: h.y, dur: 0.45 }); }
    }
    // walk to the furniture, rummage under a magnifying glass, a card floats up, walk back
    function search(pid, roomId, obj, face, onReveal) {
      const pp = pawnPos[pid]; const op = objPos(roomId, obj); if (!pp || !op) { onReveal && onReveal(); return; }
      const near = standNear(op, roomId), h = home(pid);
      pp.steps.push({ k: 'walk', x: near.x, y: near.y, dur: 0.5 });
      pp.steps.push({ k: 'act', dur: 1.3, onStart: () => { looking = { x: op.x, y: op.y, until: now + 1.3, f: state.rooms[roomId].f }; say(pid, 'Searching the ' + MM.OBJECTS[obj] + '…', 1.3); hooks.sound && hooks.sound('rummage'); },
        onEnd: () => { cards.push({ x: op.x, y: op.y - 20, t0: now, dur: 1.5, face, f: state.rooms[roomId].f }); onReveal && onReveal(); } });
      pp.steps.push({ k: 'act', dur: 1.1 });
      pp.steps.push({ k: 'walk', x: h.x, y: h.y, dur: 0.45 });
    }
    // walk to the chest, a key flies in, the chest wobbles, tick or cross
    function tryKey(pid, chestId, roomId, ok, onDone) {
      const pp = pawnPos[pid]; if (!pp || !state.rooms[roomId]) { onDone && onDone(); return; }
      const r = state.rooms[roomId]; const chestPt = { x: r.x * C + C / 2, y: r.y * C + C / 2 - 30 };
      const near = { x: chestPt.x - 40, y: chestPt.y + 34 };
      pp.steps.push({ k: 'walk', x: near.x, y: near.y, dur: 0.45 });
      pp.steps.push({ k: 'act', dur: 1.2, onStart: () => { keyFly = { from: { x: near.x, y: near.y - 20 }, to: chestPt, t0: now, dur: 0.6 }; wobble[chestId] = now + 1.2; say(pid, 'Does this key fit?', 1.2); },
        onEnd: () => { marks.push({ x: chestPt.x, y: chestPt.y - 30, t0: now, ok }); say(pid, ok ? 'It fits!' : 'Wrong key.', 1.4); onDone && onDone(); } });
      pp.steps.push({ k: 'act', dur: 0.6 });
    }
    function drawShowing() {
      // magnifier circling the furniture being searched
      if (looking && now < looking.until && looking.f === floor) {
        const a = now * 5, mx = looking.x + Math.cos(a) * 16, my = looking.y + Math.sin(a) * 10 - 6;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg(ctx, looking.x, looking.y, 4, 50, ['rgba(255,230,150,.35)', 'rgba(255,230,150,0)']); ctx.beginPath(); ctx.arc(looking.x, looking.y, 50, 0, 7); ctx.fill(); ctx.restore();
        ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.6);
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(22, 22); ctx.stroke();
        ctx.fillStyle = 'rgba(200,235,255,.45)'; ctx.strokeStyle = '#e3b95b'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-4, -4, 3, 0, 7); ctx.fill(); ctx.restore();
        if (Math.random() < 0.3) particles.push({ x: looking.x + (Math.random() - 0.5) * 50, y: looking.y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 30, vy: -20, life: 0, max: 0.8, f: floor, kind: 'dust', s: 1.5 });
      }
      // a key flying to a chest
      if (keyFly) { const k = Math.min(1, (now - keyFly.t0) / keyFly.dur); if (k >= 1) keyFly = null; else { const x = keyFly.from.x + (keyFly.to.x - keyFly.from.x) * k, y = keyFly.from.y + (keyFly.to.y - keyFly.from.y) * k - Math.sin(k * Math.PI) * 30; root.MMArt.drawKey(ctx, x, y, 30); } }
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; const k = (now - m.t0) / 1.4; if (k > 1) { marks.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.translate(m.x, m.y - k * 16); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = m.ok ? '#79e0a4' : '#ff6b7d'; ctx.beginPath(); if (m.ok) { ctx.moveTo(-10, 0); ctx.lineTo(-2, 8); ctx.lineTo(12, -10); } else { ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); } ctx.stroke(); ctx.restore(); }
      // clue cards rising out of the furniture
      for (let i = cards.length - 1; i >= 0; i--) {
        const c = cards[i]; const k = (now - c.t0) / c.dur; if (k > 1) { cards.splice(i, 1); continue; } if (c.f !== floor) continue;
        const e = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3), y = c.y - e * 46, flip = Math.min(1, Math.max(0, (k - 0.25) * 4));
        ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1; ctx.translate(c.x, y); ctx.scale(Math.abs(Math.cos(flip * Math.PI)) * 0.9 + 0.1, 1);
        const showFace = flip > 0.5 && c.face !== 'secret';
        ctx.fillStyle = showFace ? '#f4ead3' : '#3a2a66'; ctx.strokeStyle = '#e3b95b'; ctx.lineWidth = 2.5; rr(ctx, -16, -22, 32, 44, 5); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (!showFace) { ctx.fillStyle = '#e3b95b'; ctx.font = 'bold 22px Georgia'; ctx.fillText('?', 0, 1); }
        else if (c.face === 'chest') root.MMArt.drawChest(ctx, 0, 2, 24);
        else if (/^key\d+$/.test(c.face)) { root.MMArt.drawKey(ctx, 0, -4, 26); ctx.fillStyle = '#2a1606'; ctx.font = 'bold 15px Georgia'; ctx.fillText('#' + c.face.slice(3), 0, 13); }
        else { ctx.font = '20px serif'; ctx.fillText({ cobweb: '🕸️', lantern: '🏮', swap: '🕳️', pounce: '🌬️', passage: '🚪', stealT: '🦹', pickAll: '🫳' }[c.face] || '✨', 0, 1); }
        ctx.restore();
      }
      // the watchable turn: a ring on the explorer, then a dotted line to what it picked (world coordinates here)
      if (aim) {
        const pp = pawnPos[aim.pid], pulse = 0.5 + 0.5 * Math.sin(now * 7), col = aim.info.color || '#e3b95b';
        const ring = (x, y, r) => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2); ctx.lineWidth = 4.5; ctx.strokeStyle = col; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#f4ead3'; ctx.stroke(); };
        ctx.save();
        const showP = pp && pp.f === floor && pp.alpha > 0.3; if (showP) ring(pp.x, pp.y, 30 + 5 * pulse);
        if (aim.stage === 'aim' && aim.P && aim.P.f === floor) {
          const T = aim.P, k = Math.min(1, (now - aim.t0) / 0.45);
          if (showP) { ctx.setLineDash([9, 8]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); ctx.moveTo(pp.x, pp.y); ctx.lineTo(pp.x + (T.x - pp.x) * k, pp.y + (T.y - pp.y) * k); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(11,10,28,.6)'; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]); }
          if (k >= 1) { ring(T.x, T.y, 26 + 5 * pulse); if (aim.info.glyph) { ctx.font = '24px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(aim.info.glyph, T.x, T.y - 34); } }
        }
        ctx.restore();
      }
      // speech bubbles over pawns
      for (const pid in bubbles) {
        const b = bubbles[pid], pp = pawnPos[pid]; const k = (now - b.t0) / b.dur;
        if (k > 1 || !pp) { delete bubbles[pid]; continue; } if (pp.f !== floor || pp.alpha < 0.3) continue;
        const a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.font = '700 13px Nunito, system-ui, sans-serif'; const w = Math.min(190, ctx.measureText(b.text).width + 20);
        const x = pp.x, y = pp.y - 52 - (1 - a) * 6;
        ctx.fillStyle = 'rgba(244,234,211,.96)'; rr(ctx, x - w / 2, y - 14, w, 26, 13); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 6, y + 11); ctx.lineTo(x, y + 20); ctx.lineTo(x + 6, y + 11); ctx.fill();
        ctx.fillStyle = '#2a1f3f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.text, x, y, w - 14); ctx.restore();
      }
    }

    function focus(pid, force) {
      if (!state) return;
      const p = state.players[pid]; if (!p) return;
      const pp = pawnPos[pid]; if (pp && (pp.step || pp.steps.length)) { if (cam.follow || force) { if (pp.f !== floor) setFloor(pp.f); cam.tx = pp.x; cam.ty = pp.y - 10; } return; } // the walk itself keeps the camera on them
      const f = p.room === 'out' ? 1 : state.rooms[p.room].f;
      if (f !== floor) setFloor(f);
      if (cam.follow || force) { const a = hooks.area && hooks.area(pid); if (a) fitArea(a, force); else { const s = pawnSpot(state, p, pid); cam.tx = s.x; cam.ty = s.y - 10; } }
    }
    // frame my area: my room, nudged toward the rooms I can go to, as far as my room stays whole on screen
    function fitArea(a, force) {
      const r0 = state && state.rooms[a.me]; if (!r0) return;
      if (r0.f !== floor) setFloor(r0.f);
      const rs = [r0].concat((a.rooms || []).map(id => state.rooms[id]).filter(r => r && r.f === r0.f));
      if (!cam.userZoomed || force) { cam.userZoomed = false; const z0 = defaultZ(), ex = Math.max(...rs.map(r => r.x)) - Math.min(...rs.map(r => r.x)) + 1, ey = Math.max(...rs.map(r => r.y)) - Math.min(...rs.map(r => r.y)) + 1; cam.tz = Math.max(z0 * 0.72, Math.min(z0, (vw - 40) / (ex * C), (vh - 40) / (ey * C))); }
      const bx = (Math.min(...rs.map(r => r.x)) + Math.max(...rs.map(r => r.x)) + 1) / 2 * C, by = (Math.min(...rs.map(r => r.y)) + Math.max(...rs.map(r => r.y)) + 1) / 2 * C;
      const cx = r0.x * C + C / 2, cy = r0.y * C + C / 2, limX = Math.max(0, vw / 2 / cam.tz - C * 0.5 - 60 / cam.tz), limY = Math.max(0, vh / 2 / cam.tz - C * 0.5 - 60 / cam.tz);
      cam.tx = cx + Math.max(-limX, Math.min(limX, bx - cx)); cam.ty = cy + Math.max(-limY, Math.min(limY, by - cy));
    }
    function focusRoom(id) { const r = state.rooms[id]; if (r.f !== floor) setFloor(r.f); cam.tx = r.x * C + C / 2; cam.ty = r.y * C + C / 2; }
    function setFloor(f) { if (f === floor) return; floor = f; lastFloorChange = now; floorFade = 0; hooks.onFloor && hooks.onFloor(f); }

    function burst(roomId, kind) {
      if (!state || state.rooms[roomId] == null) return;
      const r = state.rooms[roomId]; const cx = r.x * C + C / 2, cy = r.y * C + C / 2;
      const n = kind === 'gold' ? 90 : kind === 'dust' ? 40 : 34;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (kind === 'gold' ? 120 : 60) * (0.3 + Math.random());
        particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'gold' ? 80 : 20), life: 0, max: 1 + Math.random() * 0.8, f: r.f, kind, s: 1.5 + Math.random() * 3 });
      }
    }
    function burstAtPawn(pid, kind) { const p = pawnPos[pid]; if (!p) return; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.3, sp = 40 + Math.random() * 90; particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: 1 + Math.random(), f: p.f, kind, s: 1.5 + Math.random() * 3 }); } }

    // ---------- drawing ----------
    function frame() {
      now = (performance.now() - t0) / 1000;
      const dt = Math.min(0.05, now - (frame.last || now)); frame.last = now;
      cam.x += (cam.tx - cam.x) * Math.min(1, dt * 5); cam.y += (cam.ty - cam.y) * Math.min(1, dt * 5); cam.z += (cam.tz - cam.z) * Math.min(1, dt * 6);
      floorFade = Math.min(1, floorFade + dt * 2.5);
      if (!held()) stepPawns(skipAll ? 30 : dt); if (skipAll && !pawnsBusy()) skipAll = false; // ⏸️ holds every walk where it is
      if (aim && aim.stage === 'aim' && aim.P && cam.follow) { const pp = pawnPos[aim.pid]; if (pp && pp.f === aim.P.f) { cam.tx = (pp.x + aim.P.x) / 2; cam.ty = (pp.y + aim.P.y) / 2; } }
      draw(dt);
      requestAnimationFrame(frame);
    }

    const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + vw / 2, y: (y - cam.y) * cam.z + vh / 2 });
    const toWorld = (sx, sy) => ({ x: (sx - vw / 2) / cam.z + cam.x, y: (sy - vh / 2) / cam.z + cam.y });

    function draw(dt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // night backdrop
      ctx.fillStyle = lg(ctx, 0, 0, 0, vh, ['#0b0a1c', '#141029', '#07060f']); ctx.fillRect(0, 0, vw, vh);
      targets = [];
      if (!state) return;
      ctx.save();
      ctx.translate(vw / 2, vh / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
      const a = 0.35 + 0.65 * easeOut(floorFade);
      ctx.globalAlpha = a;
      drawBlueprint();
      if (floor === 1) drawGrounds();
      const rooms = state.rooms.filter(r => r.f === floor);
      // floor below shows faintly through
      ctx.globalAlpha = a * 0.08; for (const r of state.rooms.filter(r => r.f === floor - 1)) ctx.drawImage(roomCanvas(r.tile, MM.TILES[r.tile], 1), r.x * C, r.y * C, C, C); ctx.globalAlpha = a;
      for (const r of rooms) drawRoom(r);
      for (const r of rooms) drawWalls(r);
      drawUnknownDoors(rooms);
      drawPassages(rooms);
      drawChests(rooms);
      drawPawns();
      drawShowing();
      drawParticles(dt);
      ctx.globalAlpha = 1;
      ctx.restore();
      drawLighting(rooms);
      drawDust(dt);
      drawRoomLabels(rooms);
    }
    const easeOut = t => 1 - Math.pow(1 - t, 3);

    function drawBlueprint() {
      const b = MM.BOUNDS;
      ctx.save();
      ctx.strokeStyle = 'rgba(120,140,220,0.10)'; ctx.lineWidth = 1 / cam.z;
      ctx.setLineDash([6, 8]);
      for (let x = b.x0; x <= b.x1 + 1; x++) { ctx.beginPath(); ctx.moveTo(x * C, b.y0 * C); ctx.lineTo(x * C, (b.y1 + 1) * C); ctx.stroke(); }
      for (let y = b.y0; y <= b.y1 + 1; y++) { ctx.beginPath(); ctx.moveTo(b.x0 * C, y * C); ctx.lineTo((b.x1 + 1) * C, y * C); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(160,170,240,0.18)'; ctx.lineWidth = 3 / cam.z; ctx.strokeRect(b.x0 * C, b.y0 * C, (b.x1 - b.x0 + 1) * C, (b.y1 - b.y0 + 1) * C);
      ctx.restore();
    }

    function drawGrounds() {
      // front garden + path + lamps below the foyer
      const y0 = C, x0 = -C * 1.5;
      ctx.save();
      ctx.fillStyle = lg(ctx, 0, y0, 0, y0 + 160, ['#1b2a22', '#0e1712']); ctx.fillRect(x0, y0, C * 4, 170);
      const r = srand(42);
      for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(${60 + r() * 40},${100 + r() * 50},${60 + r() * 30},0.5)`; ctx.fillRect(x0 + r() * C * 4, y0 + r() * 160, 1.2, 3 + r() * 4); }
      ctx.fillStyle = lg(ctx, 0, y0, 0, y0 + 160, ['#6d6458', '#3c362f']);
      ctx.beginPath(); ctx.moveTo(C / 2 - 44, y0); ctx.lineTo(C / 2 + 44, y0); ctx.lineTo(C / 2 + 70, y0 + 170); ctx.lineTo(C / 2 - 70, y0 + 170); ctx.fill();
      ctx.fillStyle = '#8a8070'; for (let k = 0; k < 3; k++) ctx.fillRect(C / 2 - 56 - k * 4, y0 + 4 + k * 9, 112 + k * 8, 7);
      for (const lx of [C / 2 - 92, C / 2 + 92]) { // lamp posts
        ctx.fillStyle = '#16161c'; ctx.fillRect(lx - 2, y0 + 20, 4, 60); ctx.fillStyle = '#2a2a34'; rr(ctx, lx - 8, y0 + 8, 16, 16, 3); ctx.fill();
        const fl = 0.85 + Math.sin(now * 7 + lx) * 0.05 + Math.sin(now * 13) * 0.04;
        ctx.fillStyle = `rgba(255,214,140,${fl})`; ctx.fillRect(lx - 5, y0 + 11, 10, 10);
      }
      ctx.fillStyle = 'rgba(230,226,255,0.65)'; ctx.font = `italic 13px Georgia`; ctx.textAlign = 'center';
      ctx.fillText('the front steps', C / 2, y0 + 150);
      ctx.restore();
    }

    function drawRoom(r) {
      const t = MM.TILES[r.tile]; const { x, y } = roomXY(r);
      const age = now - reveal[r.id];
      const k = Math.min(1, Math.max(0, age / 0.7));
      ctx.save();
      if (k < 1) { const s = 0.85 + 0.15 * easeOut(k); ctx.translate(x + C / 2, y + C / 2); ctx.scale(s, s); ctx.translate(-x - C / 2, -y - C / 2); ctx.globalAlpha *= easeOut(k); }
      ctx.drawImage(roomCanvas(r.tile, t, cam.z > 1.1 ? 3 : 2), x, y, C, C);
      // live fire + candles
      t.objects.forEach((o, i) => {
        const [ox, oy] = objectSlots(t.objects.length)[i];
        if (o === 'fireplace') drawFire(x + ox, y + oy + 2);
        // searchable glow
        const canSearch = hl && hl.search && hl.search[r.id] && hl.search[r.id].includes(o);
        if (canSearch) {
          const p = 0.5 + 0.5 * Math.sin(now * 4 + i);
          ctx.save(); ctx.strokeStyle = `rgba(255,220,120,${0.5 + 0.45 * p})`; ctx.lineWidth = 3; ctx.shadowColor = '#ffd36a'; ctx.shadowBlur = 16; rr(ctx, x + ox - 40, y + oy - 40, 80, 80, 12); ctx.stroke(); ctx.restore();
          ctx.save(); ctx.fillStyle = 'rgba(255,240,190,0.9)'; for (let s = 0; s < 3; s++) { const a = now * 2 + s * 2.1 + i; ctx.beginPath(); ctx.arc(x + ox + Math.cos(a) * 34, y + oy + Math.sin(a) * 34, 1.8 + Math.sin(now * 6 + s) * 0.8, 0, 7); ctx.fill(); } ctx.restore();
        }
        if (r.f === floor) addTarget('obj', { room: r.id, obj: o }, x + ox - 40, y + oy - 40, 80, 80);
      });
      // sconces
      for (const sx of [0.27, 0.73]) { const fl = 0.8 + Math.sin(now * 9 + sx * 50 + r.id) * 0.1 + Math.sin(now * 23 + r.id) * 0.06; ctx.fillStyle = '#c9a24a'; ctx.fillRect(x + C * sx - 3, y + W + 6, 6, 10); ctx.fillStyle = `rgba(255,210,120,${fl})`; ctx.beginPath(); ctx.ellipse(x + C * sx, y + W + 4, 2.2, 4, 0, 0, 7); ctx.fill(); }
      // tap target for moving / passage picking
      addTarget('room', { room: r.id }, x + W, y + W, C - 2 * W, C - 2 * W, true);
      // highlight move targets
      if (hl && hl.move && hl.move.includes(r.id)) { const p = 0.5 + 0.5 * Math.sin(now * 3.5); ctx.save(); ctx.fillStyle = `rgba(140,200,255,${0.06 + 0.06 * p})`; ctx.fillRect(x + W, y + W, C - 2 * W, C - 2 * W); ctx.strokeStyle = `rgba(150,210,255,${0.35 + 0.35 * p})`; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 20; ctx.strokeRect(x + W + 5, y + W + 5, C - 2 * W - 10, C - 2 * W - 10); ctx.restore(); }
      if (hl && hl.pick && hl.pick.includes(r.id)) { const p = 0.5 + 0.5 * Math.sin(now * 4); ctx.save(); ctx.strokeStyle = `rgba(190,130,255,${0.5 + 0.4 * p})`; ctx.lineWidth = 4; ctx.shadowColor = '#b47cff'; ctx.shadowBlur = 18; ctx.strokeRect(x + W + 4, y + W + 4, C - 2 * W - 8, C - 2 * W - 8); ctx.restore(); }
      // on your turn the rooms you can't use right now sit back a little (Dec 12, 2026)
      if (hl && state.players[me] && state.players[me].room !== r.id && !(hl.move || []).includes(r.id) && !(hl.pick || []).includes(r.id)) { ctx.fillStyle = 'rgba(6,4,16,0.38)'; ctx.fillRect(x, y, C, C); }
      if (hl && hl.move && hl.move.includes(r.id)) { const R2 = 17 / cam.z, cx = x + C / 2, cy = y + C * 0.74; ctx.save(); ctx.globalAlpha = 0.82 + 0.18 * Math.sin(now * 4.5); ctx.fillStyle = 'rgba(20,40,60,0.78)'; ctx.beginPath(); ctx.arc(cx, cy, R2, 0, 7); ctx.fill(); ctx.strokeStyle = '#9fe3ff'; ctx.lineWidth = 2 / cam.z; ctx.stroke(); ctx.font = `${R2 * 1.05}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👣', cx, cy + 1 / cam.z); ctx.restore(); }
      ctx.restore();
    }

    function drawFire(cx, cy) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const fx = cx - 12 + i * 4, h = 10 + Math.sin(now * 11 + i * 1.7) * 4 + Math.sin(now * 17 + i) * 3;
        ctx.fillStyle = rg(ctx, fx, cy, 0, h, ['rgba(255,240,170,0.95)', 'rgba(255,140,40,0.7)', 'rgba(200,40,10,0)']);
        ctx.beginPath(); ctx.ellipse(fx, cy - h * 0.3, 4, h, 0, 0, 7); ctx.fill();
      }
      ctx.restore();
    }

    function drawWalls(r) {
      const { x, y } = roomXY(r);
      const wallCol = shade(root.MMArt.STYLES[MM.TILES[r.tile].style].wall, -0.45);
      ctx.save();
      for (const s of MM.SIDES) {
        const d = r.doors[s];
        const hasGap = d !== undefined && d !== 'wall';
        const seg = (x0, y0, w, h) => { ctx.fillStyle = wallCol; ctx.fillRect(x0, y0, w, h); };
        const horiz = s === 'N' || s === 'S';
        const wx = s === 'E' ? x + C - W : x, wy = s === 'S' ? y + C - W : y;
        const len = C, mid = (len - DW) / 2;
        if (!hasGap) { horiz ? seg(wx, wy, len, W) : seg(wx, wy, W, len); }
        else { if (horiz) { seg(wx, wy, mid, W); seg(wx + mid + DW, wy, mid, W); } else { seg(wx, wy, W, mid); seg(wx, wy + mid + DW, W, mid); } }
        // wall top highlight
        ctx.fillStyle = 'rgba(255,230,190,0.12)';
        if (horiz) ctx.fillRect(wx, wy + (s === 'N' ? 0 : W - 2), len, 2); else ctx.fillRect(wx + (s === 'W' ? 0 : W - 2), wy, 2, len);
        // what's in the doorway
        const gx = horiz ? wx + mid : wx, gy = horiz ? wy : wy + mid, gw = horiz ? DW : W, gh = horiz ? W : DW;
        if (d === 'wall' && MM.TILES[r.tile].doors.length && wasDoor(r, s)) drawSealed(r, s, gx, gy, gw, gh);
        else if (d === 'closed') drawDoor(r, s, gx, gy, gw, gh);
        else if (d === 'front') drawFront(r, gx, gy, gw, gh);
        else if (typeof d === 'number') {
          const o = state.rooms[d];
          if (o.f !== r.f) drawStairs(r, s, o);
          else { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(gx, gy, gw, gh); ctx.fillStyle = '#7a5a30'; if (horiz) { ctx.fillRect(gx - 3, gy, 3, gh); ctx.fillRect(gx + gw, gy, 3, gh); } else { ctx.fillRect(gx, gy - 3, gw, 3); ctx.fillRect(gx, gy + gh, gw, 3); } }
          if (hl && hl.move && hl.move.includes(d) && state.players[me] && state.players[me].room === r.id) addTarget('room', { room: d }, gx - 14, gy - 14, gw + 28, gh + 28);
        }
      }
      // corner posts
      ctx.fillStyle = shade(wallCol, 0.1); for (const [cx, cy] of [[x, y], [x + C - W, y], [x, y + C - W], [x + C - W, y + C - W]]) ctx.fillRect(cx, cy, W, W);
      ctx.restore();
    }
    function wasDoor(r, s) { const t = MM.TILES[r.tile]; return [...t.doors].some(b => MM.SIDES[(MM.SIDES.indexOf(b) + r.rot) % 4] === s); }

    function drawDoor(r, s, gx, gy, gw, gh) {
      const horiz = s === 'N' || s === 'S';
      const can = hl && hl.open && hl.open.some(o => o.room === r.id && o.side === s);
      ctx.save();
      ctx.fillStyle = lg(ctx, gx, gy, gx + gw, gy + gh, ['#6e4220', '#a0662e', '#6e4220']); ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(30,15,5,0.7)'; ctx.lineWidth = 1;
      if (horiz) { for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(gx + (gw / 4) * i, gy); ctx.lineTo(gx + (gw / 4) * i, gy + gh); ctx.stroke(); } }
      else { for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + (gh / 4) * i); ctx.lineTo(gx + gw, gy + (gh / 4) * i); ctx.stroke(); } }
      ctx.fillStyle = '#e8c35a'; ctx.beginPath(); ctx.arc(gx + gw / 2, gy + gh / 2, 2.6, 0, 7); ctx.fill();
      if (can) {
        const p = 0.5 + 0.5 * Math.sin(now * 5);
        ctx.shadowColor = '#ffcc55'; ctx.shadowBlur = 22; ctx.strokeStyle = `rgba(255,215,110,${0.6 + 0.4 * p})`; ctx.lineWidth = 3; ctx.strokeRect(gx - 2, gy - 2, gw + 4, gh + 4);
        ctx.shadowBlur = 0;
        // light spilling under the door
        const ox = MM.DX[s] * 18, oy = MM.DY[s] * 18;
        ctx.fillStyle = rg(ctx, gx + gw / 2 + ox, gy + gh / 2 + oy, 2, 40, ['rgba(255,210,120,0.35)', 'rgba(255,210,120,0)']); ctx.fillRect(gx + gw / 2 + ox - 40, gy + gh / 2 + oy - 40, 80, 80);
        // key icon
        root.MMArt.drawKey(ctx, gx + gw / 2 - MM.DX[s] * 28, gy + gh / 2 - MM.DY[s] * 28, 26);
      }
      ctx.restore();
      addTarget('door', { room: r.id, side: s }, gx - 16, gy - 16, gw + 32, gh + 32);
    }
    function drawSealed(r, s, gx, gy, gw, gh) {
      const nx = r.x + MM.DX[s], ny = r.y + MM.DY[s];
      const outside = nx < MM.BOUNDS.x0 || nx > MM.BOUNDS.x1 || ny < MM.BOUNDS.y0 || ny > MM.BOUNDS.y1;
      ctx.save();
      if (outside) { // moonlit window
        ctx.fillStyle = lg(ctx, gx, gy, gx + gw, gy + gh, ['#2b3b6e', '#8aa0e0', '#2b3b6e']); ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2; ctx.strokeRect(gx, gy, gw, gh);
        const horiz = s === 'N' || s === 'S'; ctx.beginPath(); if (horiz) { ctx.moveTo(gx + gw / 2, gy); ctx.lineTo(gx + gw / 2, gy + gh); } else { ctx.moveTo(gx, gy + gh / 2); ctx.lineTo(gx + gw, gy + gh / 2); } ctx.stroke();
        // moonbeam onto the floor
        const ix = -MM.DX[s], iy = -MM.DY[s];
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rg(ctx, gx + gw / 2 + ix * 40, gy + gh / 2 + iy * 40, 4, 60, ['rgba(140,170,255,0.18)', 'rgba(140,170,255,0)']);
        ctx.fillRect(gx + gw / 2 + ix * 40 - 60, gy + gh / 2 + iy * 40 - 60, 120, 120);
      } else {
        ctx.fillStyle = '#3a302a'; ctx.fillRect(gx, gy, gw, gh);
        ctx.fillStyle = '#5a4a3e'; const horiz = s === 'N' || s === 'S';
        for (let i = 0; i < 6; i++) horiz ? ctx.fillRect(gx + 2 + (i % 3) * (gw / 3), gy + 2 + Math.floor(i / 3) * (gh / 2), gw / 3 - 3, gh / 2 - 3) : ctx.fillRect(gx + 2 + Math.floor(i / 3) * (gw / 2), gy + 2 + (i % 3) * (gh / 3), gw / 2 - 3, gh / 3 - 3);
      }
      ctx.restore();
    }
    function drawFront(r, gx, gy, gw, gh) {
      ctx.save();
      ctx.fillStyle = lg(ctx, gx, gy, gx + gw, gy, ['#4a1d10', '#8a3a1c', '#4a1d10']); ctx.fillRect(gx - 6, gy - 2, gw + 12, gh + 4);
      ctx.strokeStyle = '#e8c35a'; ctx.lineWidth = 1.6; ctx.strokeRect(gx - 6, gy - 2, gw + 12, gh + 4); ctx.beginPath(); ctx.moveTo(gx + gw / 2, gy - 2); ctx.lineTo(gx + gw / 2, gy + gh + 2); ctx.stroke();
      const can = hl && hl.exit;
      if (can) { const p = 0.5 + 0.5 * Math.sin(now * 5); ctx.shadowColor = '#9fe3ff'; ctx.shadowBlur = 24; ctx.strokeStyle = `rgba(160,230,255,${0.6 + 0.4 * p})`; ctx.lineWidth = 3; ctx.strokeRect(gx - 8, gy - 4, gw + 16, gh + 8); }
      ctx.restore();
      addTarget('front', {}, gx - 14, gy - 16, gw + 28, gh + 40);
    }
    function drawStairs(r, s, other) {
      const up = other.f > r.f;
      const { x, y } = roomXY(r);
      const horiz = s === 'N' || s === 'S';
      const depth = 46, n = 6;
      // stairs sit just inside the doorway
      let sx, sy, sw, sh;
      if (s === 'N') { sx = x + (C - DW) / 2; sy = y + W; sw = DW; sh = depth; }
      if (s === 'S') { sx = x + (C - DW) / 2; sy = y + C - W - depth; sw = DW; sh = depth; }
      if (s === 'W') { sx = x + W; sy = y + (C - DW) / 2; sw = depth; sh = DW; }
      if (s === 'E') { sx = x + C - W - depth; sy = y + (C - DW) / 2; sw = depth; sh = DW; }
      ctx.save(); shadow(ctx, 8, 3, 0.5);
      ctx.fillStyle = up ? '#6b4a2a' : '#2a1d12'; ctx.fillRect(sx, sy, sw, sh); noShadow(ctx);
      for (let i = 0; i < n; i++) {
        const f = i / n;
        // toward the door = higher (up) or deeper (down)
        const towardDoor = (s === 'N' || s === 'W') ? 1 - f : f;
        const tone = up ? 0.05 + towardDoor * 0.35 : -0.1 - towardDoor * 0.5;
        ctx.fillStyle = shade('#8a6238', tone);
        if (horiz) ctx.fillRect(sx, sy + i * (sh / n), sw, sh / n - 1.2); else ctx.fillRect(sx + i * (sw / n), sy, sw / n - 1.2, sh);
      }
      ctx.fillStyle = '#c9a24a'; if (horiz) { ctx.fillRect(sx - 3, sy, 3, sh); ctx.fillRect(sx + sw, sy, 3, sh); } else { ctx.fillRect(sx, sy - 3, sw, 3); ctx.fillRect(sx, sy + sh, sw, 3); }
      // label
      let lx = sx + sw / 2, ly = sy + sh / 2;
      if (s === 'N') ly = sy + sh + 14; if (s === 'S') ly = sy - 14; if (s === 'W') lx = sx + sw + 30; if (s === 'E') lx = sx - 30;
      ctx.fillStyle = 'rgba(15,10,28,0.8)'; rr(ctx, lx - 26, ly - 11, 52, 22, 11); ctx.fill();
      ctx.strokeStyle = up ? '#9fe3ff' : '#ffb36a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((up ? '▲ ' : '▼ ') + (other.f === 0 ? 'Cellar' : other.f === 2 ? 'Upper' : 'Ground'), lx, ly + 0.5);
      ctx.restore();
      addTarget('stairs', { room: other.id, from: r.id }, sx - 6, sy - 6, sw + 12, sh + 12);
    }

    function drawUnknownDoors(rooms) {
      // a soft "?" in empty cells beyond closed doors
      const seen = new Set();
      for (const r of rooms) for (const s of MM.SIDES) if (r.doors[s] === 'closed') {
        const nx = r.x + MM.DX[s], ny = r.y + MM.DY[s]; const k = nx + ',' + ny; if (seen.has(k)) continue; seen.add(k);
        if (MM.roomAt(state, nx, ny, floor)) continue;
        const cx = nx * C + C / 2, cy = ny * C + C / 2;
        ctx.save(); ctx.globalAlpha *= 0.22 + 0.08 * Math.sin(now * 1.5 + nx + ny);
        ctx.fillStyle = 'rgba(160,170,255,0.25)'; rr(ctx, nx * C + 30, ny * C + 30, C - 60, C - 60, 18); ctx.fill();
        ctx.fillStyle = '#c8ccff'; ctx.font = 'bold 64px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', cx, cy + 4);
        ctx.restore();
      }
    }

    function drawPassages(rooms) {
      for (const r of rooms) if (state.passages.includes(r.id)) {
        const cx = r.x * C + C - 46, cy = r.y * C + C - 46;
        ctx.save();
        for (let i = 0; i < 4; i++) { ctx.strokeStyle = `rgba(180,120,255,${0.7 - i * 0.15})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, 20 - i * 4, 14 - i * 3, now * (1 + i * 0.4), 0, Math.PI * 1.5); ctx.stroke(); }
        ctx.fillStyle = rg(ctx, cx, cy, 1, 22, ['rgba(220,190,255,0.9)', 'rgba(110,40,200,0.3)', 'rgba(60,0,120,0)']); ctx.beginPath(); ctx.ellipse(cx, cy, 22, 16, 0, 0, 7); ctx.fill();
        ctx.restore();
        addTarget('passage', { room: r.id }, cx - 26, cy - 22, 52, 44);
      }
    }

    function drawChests(rooms) {
      const ids = new Set(rooms.map(r => r.id));
      const byRoom = {};
      for (const c of state.chests) if ((c.state === 'room' || c.state === 'dropped') && ids.has(c.room)) (byRoom[c.room] = byRoom[c.room] || []).push(c);
      for (const rid in byRoom) {
        const r = state.rooms[rid]; const list = byRoom[rid];
        list.forEach((c, i) => {
          const cx = r.x * C + C / 2 + (i - (list.length - 1) / 2) * 42, cy = r.y * C + C / 2 - 30;
          const bob = Math.sin(now * 2 + c.id) * 1.5 + (wobble[c.id] > now ? Math.sin(now * 40) * 2.5 : 0);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg(ctx, cx, cy, 2, 34, ['rgba(255,210,110,0.35)', 'rgba(255,210,110,0)']); ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.fill(); ctx.restore();
          drawChest(ctx, cx, cy + bob, 38, { label: c.id + 1, ribbon: c.state === 'dropped' ? petColor(c.owner) : null });
          const tryable = hl && hl.chest && hl.chest.includes(c.id);
          if (tryable) { const p = 0.5 + 0.5 * Math.sin(now * 5); ctx.save(); ctx.strokeStyle = `rgba(255,225,120,${0.5 + 0.5 * p})`; ctx.lineWidth = 2.5; ctx.shadowColor = '#ffd36a'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 7); ctx.stroke(); ctx.restore(); }
          addTarget('chest', { chest: c.id }, cx - 24, cy - 22, 48, 44);
        });
      }
    }
    const petColor = (pid) => (state.players[pid] ? MM.PETS[state.players[pid].pet].color : '#fff');

    function drawPawns() {
      const list = state.players.filter(p => pawnPos[p.id] && pawnPos[p.id].f === floor).sort((a, b) => pawnPos[a.id].y - pawnPos[b.id].y);
      for (const p of list) {
        const pp = pawnPos[p.id];
        const active = state.turn === p.id && state.phase === 'play';
        const walking = pp.step && pp.step.k === 'walk';
        const hopT = now - (pp.hop || -9); const hop = walking ? Math.abs(Math.sin(hopT * 9)) * 9 : 0;
        if (pp.alpha < 0.02) continue;
        ctx.save(); ctx.globalAlpha *= pp.alpha; ctx.translate(pp.x, pp.y); ctx.rotate(pp.spin || 0); ctx.scale(pp.scale, pp.scale); ctx.translate(-pp.x, -pp.y);
        const breathe = Math.sin(now * 2.2 + p.id) * 1.2;
        const R = 21;
        // ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(pp.x, pp.y + R * 0.9, R * (1 - hop / 60), R * 0.32, 0, 0, 7); ctx.fill();
        if (active) { const q = 0.5 + 0.5 * Math.sin(now * 4); ctx.save(); ctx.strokeStyle = `rgba(255,230,140,${0.5 + 0.5 * q})`; ctx.lineWidth = 3; ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.ellipse(pp.x, pp.y + R * 0.9, R * 1.35 + q * 3, R * 0.5 + q, 0, 0, 7); ctx.stroke(); ctx.restore(); }
        const blink = (Math.floor(now * 10 + p.id * 13) % 37) === 0;
        drawPet(ctx, p.pet, pp.x, pp.y - hop + breathe * 0.3, R, MM.PETS[p.pet].color, { blink });
        if (p.carrying != null) drawChest(ctx, pp.x + R * 0.95, pp.y + R * 0.55 - hop, 22, { label: p.carrying + 1 });
        // name tag
        ctx.save(); ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; const tw = ctx.measureText(p.name).width + 12;
        ctx.fillStyle = 'rgba(12,8,24,0.78)'; rr(ctx, pp.x - tw / 2, pp.y + R + 8, tw, 16, 8); ctx.fill(); ctx.fillStyle = MM.PETS[p.pet].color; ctx.fillRect(pp.x - tw / 2 + 4, pp.y + R + 14, 4, 4);
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(p.name, pp.x + 2, pp.y + R + 16.5); ctx.restore();
        ctx.restore();
        addTarget('pawn', { pid: p.id }, pp.x - R, pp.y - R, R * 2, R * 2);
      }
    }

    function drawParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]; p.life += dt; if (p.life > p.max) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'gold' ? 160 : p.kind === 'dust' ? -10 : 30) * dt; p.vx *= 0.98;
        if (p.f !== floor) continue;
        const a = 1 - p.life / p.max;
        ctx.save(); ctx.globalCompositeOperation = p.kind === 'dust' ? 'source-over' : 'lighter';
        ctx.fillStyle = p.kind === 'gold' ? `rgba(255,${200 + Math.random() * 55 | 0},90,${a})` : p.kind === 'dust' ? `rgba(200,200,210,${a * 0.6})` : p.kind === 'magic' ? `rgba(200,150,255,${a})` : `rgba(255,240,180,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (p.kind === 'dust' ? 3 : 1), 0, 7); ctx.fill(); ctx.restore();
      }
    }

    function drawLighting(rooms) {
      // darkness everywhere, rooms dimly lit, warm pools around pawns, fires and sconces
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, light.width, light.height);
      lctx.fillStyle = 'rgba(4,3,14,0.9)'; lctx.fillRect(0, 0, light.width, light.height);
      lctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (vw / 2 - cam.x * cam.z), dpr * (vh / 2 - cam.y * cam.z));
      lctx.globalCompositeOperation = 'destination-out';
      for (const r of rooms) { const age = Math.min(1, (now - reveal[r.id]) / 0.9); lctx.fillStyle = `rgba(0,0,0,${0.6 * age})`; lctx.fillRect(r.x * C, r.y * C, C, C); }
      if (floor === 1) { lctx.fillStyle = 'rgba(0,0,0,0.45)'; lctx.fillRect(-C, C, C * 3, 170); }
      const hole = (x, y, rad, a) => { const g = lctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.beginPath(); lctx.arc(x, y, rad, 0, 7); lctx.fill(); };
      for (const p of state.players) { const pp = pawnPos[p.id]; if (pp && pp.f === floor) hole(pp.x, pp.y, 150 + Math.sin(now * 8 + p.id) * 4, 0.95); }
      for (const r of rooms) {
        const t = MM.TILES[r.tile];
        t.objects.forEach((o, i) => { if (o === 'fireplace') { const [ox, oy] = objectSlots(t.objects.length)[i]; hole(r.x * C + ox, r.y * C + oy, 120 + Math.sin(now * 9 + i) * 8, 0.9); } });
        if (state.chests.some(c => (c.state === 'room' || c.state === 'dropped') && c.room === r.id)) hole(r.x * C + C / 2, r.y * C + C / 2 - 30, 70, 0.8);
      }
      lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(light, 0, 0);
      // warm glow tint
      ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (vw / 2 - cam.x * cam.z), dpr * (vh / 2 - cam.y * cam.z));
      ctx.globalCompositeOperation = 'lighter';
      for (const p of state.players) { const pp = pawnPos[p.id]; if (!pp || pp.f !== floor) continue; const g = ctx.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, 120); g.addColorStop(0, 'rgba(255,190,100,0.12)'); g.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pp.x, pp.y, 120, 0, 7); ctx.fill(); }
      for (const r of rooms) MM.TILES[r.tile].objects.forEach((o, i) => { if (o !== 'fireplace') return; const [ox, oy] = objectSlots(MM.TILES[r.tile].objects.length)[i]; const x = r.x * C + ox, y = r.y * C + oy; const g = ctx.createRadialGradient(x, y, 0, x, y, 110); g.addColorStop(0, `rgba(255,120,40,${0.22 + Math.sin(now * 10) * 0.04})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 110, 0, 7); ctx.fill(); });
      ctx.globalCompositeOperation = 'source-over';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // vignette
      const v = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, vw, vh);
    }

    function drawDust(dt) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const d of dust) {
        d.y -= d.v * dt; d.x += Math.sin(now * 0.6 + d.p) * 6 * dt; if (d.y < -1300) d.y = 300;
        const s = toScreen(d.x + cam.x * 0.6, d.y + cam.y * 0.6);
        const sx = ((s.x % vw) + vw) % vw, sy = ((s.y % vh) + vh) % vh;
        ctx.fillStyle = `rgba(255,235,200,${0.12 + 0.1 * Math.sin(now * 2 + d.p)})`; ctx.beginPath(); ctx.arc(sx, sy, d.s, 0, 7); ctx.fill();
      }
      ctx.restore();
    }

    function drawRoomLabels(rooms) {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fs = Math.max(10, Math.min(14, 12 * cam.z));
      ctx.font = `600 ${fs}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const r of rooms) {
        const p = toScreen(r.x * C + C * 0.3, r.y * C + W + 13);
        const name = MM.TILES[r.tile].name; const w = ctx.measureText(name).width + 18;
        ctx.fillStyle = 'rgba(20,12,6,0.82)'; rr(ctx, p.x - w / 2, p.y - fs * 0.8, w, fs * 1.6, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(232,195,90,0.85)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#f5e2b0'; ctx.fillText(name, p.x, p.y + 0.5);
      }
      ctx.restore();
    }

    function addTarget(kind, data, x, y, w, h, low) { targets.push({ kind, data, x, y, w, h, low: !!low }); }

    // taps (Dec 12, 2026): every target has a core (where it is drawn) and a zone at least 44 x 44 px with a little
    // slack; hits come back with their distance from the finger (0 on the core), and the UI picks or asks
    const ZONE = 44, SLACK = 12;
    // (everything but a room's floor is drawn at least 44 x 44 px on screen for taps, however far out you zoom)
    function screenTargets() { return targets.map(t => { const a = toScreen(t.x, t.y), b = toScreen(t.x + t.w, t.y + t.h), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, hw = t.kind === 'room' && !t.low ? Math.max(23, (b.x - a.x) / 2) : t.kind === 'room' ? (b.x - a.x) / 2 : Math.max(23, (b.x - a.x) / 2), hh = t.kind === 'room' && !t.low ? Math.max(23, (b.y - a.y) / 2) : t.kind === 'room' ? (b.y - a.y) / 2 : Math.max(23, (b.y - a.y) / 2); return { kind: t.kind, data: t.data, x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh, depth: 0 }; }); }
    function hit(sx, sy) {
      const pri = { door: 6, front: 6, stairs: 5, chest: 5, passage: 4, obj: 3, pawn: 2, room: 1 };
      const out = [];
      for (const t of screenTargets()) {
        const w = t.x1 - t.x0, h = t.y1 - t.y0, cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2;
        const d = Math.hypot(Math.max(0, Math.abs(sx - cx) - w / 2), Math.max(0, Math.abs(sy - cy) - h / 2));
        if (d > SLACK + Math.max(0, (ZONE - Math.min(w, h)) / 2)) continue;
        out.push({ kind: t.kind, data: t.data, d: Math.round(d * 10) / 10, w: Math.round(w), h: Math.round(h), cx, cy });
      }
      return out.sort((a, b) => (a.d > 0) - (b.d > 0) || pri[b.kind] - pri[a.kind] || a.d - b.d);
    }

    // ---------- input: the house follows the fingers (as in 3D): one finger slides, a pinch zooms around the point
    // between the fingers, a double-tap on empty floor zooms in there; a pinch, a slide, the finger left over after a
    // pinch and a double-tap's second tap are never taps. The wheel zooms around the pointer. ----------
    const pointers = new Map(); let drag = null, pinch = null, lastTap = null, quiet = 0;
    const clampZ = z => Math.max(cam.minZ || 0.2, Math.min(cam.maxZ || 2.4, z));
    const snapCam = () => { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; };
    // put world point P under screen point (sx, sy) at zoom z, with no easing
    const anchor = (P, sx, sy, z) => { cam.tz = cam.z = z; cam.tx = cam.x = P.x - (sx - vw / 2) / z; cam.ty = cam.y = P.y - (sy - vh / 2) / z; cam.follow = false; };
    const zoomAt = (sx, sy, f) => { snapCam(); const P = toWorld(sx, sy); cam.userZoomed = true; anchor(P, sx, sy, clampZ(cam.z * f)); };
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => {
      try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } const q = pos(e); if (e.isPrimary && pointers.size) { pointers.clear(); pinch = null; drag = null; } pointers.set(e.pointerId, q);
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; snapCam(); const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z: cam.z, P: toWorld(m.x, m.y) }; drag = null; lastTap = null; return; }
      if (pointers.size > 2) return;
      drag = { x: q.x, y: q.y, moved: false, touch: e.pointerType !== 'mouse', P: null };
    });
    canvas.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return; const q = pos(e); pointers.set(e.pointerId, q);
      if (pinch && pointers.size >= 2) { const [a, b] = [...pointers.values()]; cam.userZoomed = true; anchor(pinch.P, (a.x + b.x) / 2, (a.y + b.y) / 2, clampZ(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)); return; }
      if (!drag) return;
      if (!drag.moved && Math.hypot(q.x - drag.x, q.y - drag.y) > (drag.touch ? 10 : 6)) { drag.moved = true; snapCam(); drag.P = toWorld(drag.x, drag.y); }
      if (drag.moved) { anchor(drag.P, q.x, q.y, cam.z); hooks.onPan && hooks.onPan(); }
    });
    const up = e => {
      if (!pointers.has(e.pointerId)) return; pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) { pinch = null; quiet = performance.now() + 350; lastTap = null; if (pointers.size === 1) { const q = [...pointers.values()][0]; snapCam(); drag = { x: q.x, y: q.y, moved: true, touch: true, cancel: true, P: toWorld(q.x, q.y) }; } } return; }
      if (pointers.size) return;
      const d = drag; drag = null;
      if (!d || d.cancel || e.type === 'pointercancel') return;
      if (d.moved) { quiet = performance.now() + 250; lastTap = null; return; }
      const q = pos(e), t = performance.now(); if (t < quiet) return;
      if (d.touch && lastTap && t - lastTap.t < 450 && Math.hypot(q.x - lastTap.x, q.y - lastTap.y) < 34) { lastTap = null; quiet = t + 300; zoomAt(q.x, q.y, 2); return; }
      const acted = hooks.onTap ? hooks.onTap(hit(q.x, q.y), e) : false;
      lastTap = d.touch && !acted ? { t, x: q.x, y: q.y } : null;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); const q = pos(e); zoomAt(q.x, q.y, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

    root.addEventListener('resize', resize);
    resize(); requestAnimationFrame(frame);

    return {
      reset() { aim = null; skipAll = false; state = null; me = null; hl = null; for (const k in pawnPos) delete pawnPos[k]; for (const k in reveal) delete reveal[k]; for (const k in doorAnim) delete doorAnim[k]; particles.length = 0; cards.length = 0; for (const k in bubbles) delete bubbles[k]; looking = null; keyFly = null; marks = []; cam.follow = true; cam.userZoomed = false; },
      setState, setHighlights(h) { hl = h || null; }, focus, focusRoom, busy: pawnsBusy, intent, then, skip, beat: () => aim && aim.stage, beatDone: () => { const pp = aim && pawnPos[aim.pid]; return !!(pp && pp.step && pp.step.dur != null && pp.st >= pp.step.dur); }, say, doorWalk, search, tryKey, setFloor, get floor() { return floor; }, burst, burstAtPawn, resize,
      zoom(f) { cam.tz = clampZ(cam.tz * f); cam.userZoomed = true; }, zoomAt, roomPx: () => C * cam.tz, screenTargets,
      recenter() { cam.follow = true; cam.userZoomed = false; resize(); if (state) focus(hooks.focusPid ? hooks.focusPid() : state.turn, true); },
      get follow() { return cam.follow; },
      // where a room or an explorer is on screen (the guided tour's spotlight and the resource beats), or null off this floor
      roomScreen(id) { const r = state && state.rooms[id]; if (!r || r.f !== floor) return null; return toScreen(r.x * C + C / 2, r.y * C + C / 2); },
      pawnScreen(pid) { const pp = pawnPos[pid]; if (!pp || pp.f !== floor) return null; return toScreen(pp.x, pp.y - 20); },
      hitAt: hit
    };
  }

  root.MMRender = { Renderer };
})(typeof window !== 'undefined' ? window : globalThis);
