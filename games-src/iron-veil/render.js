/* Iron Veil: the 2.5D battlefield. A painted field seen at a low angle, with upright enamel-and-steel blocks.
 * Each block shows its rank to whoever is allowed to know it, and the veil crest to everyone else.
 * The field turns so the viewer's own army is always at the bottom. Moves and fights replay from st.fxq. */
(function (root) {
  'use strict';
  const IV = root.IV, TAU = Math.PI * 2;
  const COLORS = [
    { name: 'Crimson', main: '#b3262f', dark: '#5e0f15', light: '#ef7a74', metal: '#e9c46a' },
    { name: 'Jade', main: '#1f8a5b', dark: '#0b3f28', light: '#7fdcae', metal: '#e9c46a' },
    { name: 'Cobalt', main: '#2557b8', dark: '#0e2558', light: '#8db3f4', metal: '#d7dde6' },
    { name: 'Amber', main: '#c98516', dark: '#5f3c05', light: '#f6c46a', metal: '#d7dde6' }
  ];
  const colorOf = (st, pid) => (st.players.length === 2 ? COLORS[pid === 0 ? 0 : 2] : COLORS[pid]);
  const RANK_LABEL = { 0: 'FLAG', 1: 'SPY', 2: 'SCOUT', 3: 'MINER', 4: 'SERGEANT', 5: 'LIEUT.', 6: 'CAPTAIN', 7: 'MAJOR', 8: 'COLONEL', 9: 'GENERAL', 10: 'MARSHAL', 11: 'BOMB' };
  const BIG = { 0: '⚑', 1: '👁', 11: '✹' };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- block faces, drawn once and cached ----------
  const faceCache = new Map();
  function face(col, rank, known) {
    const key = col.name + ':' + rank + ':' + known;
    if (faceCache.has(key)) return faceCache.get(key);
    const W = 120, H = 140, c = mk(W, H), g = c.getContext('2d');
    // enamel plate with a steel rim
    const rim = g.createLinearGradient(0, 0, W, H); rim.addColorStop(0, '#f4f1e8'); rim.addColorStop(0.5, '#8d8f94'); rim.addColorStop(1, '#3c3e44');
    rr(g, 0, 0, W, H, 14); g.fillStyle = rim; g.fill();
    const en = g.createLinearGradient(0, 0, 0, H); en.addColorStop(0, col.light); en.addColorStop(0.18, col.main); en.addColorStop(1, col.dark);
    rr(g, 6, 6, W - 12, H - 12, 10); g.fillStyle = en; g.fill();
    // brushed sheen
    g.save(); rr(g, 6, 6, W - 12, H - 12, 10); g.clip();
    g.globalAlpha = 0.18; for (let y = 8; y < H; y += 3) { g.fillStyle = y % 6 ? '#fff' : '#000'; g.fillRect(6, y, W, 1); }
    g.globalAlpha = 0.35; const sh = g.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.35, 'rgba(255,255,255,.55)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!known) {
      // the veil crest: a shield with a chevron and a V
      g.save(); g.translate(W / 2, H / 2 - 4);
      g.beginPath(); g.moveTo(-30, -36); g.lineTo(30, -36); g.lineTo(30, 2); g.quadraticCurveTo(30, 30, 0, 44); g.quadraticCurveTo(-30, 30, -30, 2); g.closePath();
      const sg = g.createLinearGradient(0, -36, 0, 44); sg.addColorStop(0, col.metal); sg.addColorStop(1, '#6b5320');
      g.fillStyle = sg; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.45)'; g.stroke();
      g.fillStyle = col.dark; g.font = '900 44px "Cinzel", Georgia, serif'; g.fillText('V', 0, 2);
      g.restore();
    } else {
      // rank: a big number or symbol, the name underneath
      g.fillStyle = col.metal; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 5;
      if (BIG[rank]) { g.font = `900 ${rank === 1 ? 58 : 70}px Georgia, serif`; g.strokeText(BIG[rank], W / 2, H / 2 - 12); g.fillText(BIG[rank], W / 2, H / 2 - 12); }
      else { g.font = '900 72px "Cinzel", Georgia, serif'; g.strokeText(String(rank), W / 2, H / 2 - 12); g.fillText(String(rank), W / 2, H / 2 - 12); }
      if (rank === 3) { g.font = '900 26px Georgia'; g.fillText('⛏', W / 2 + 34, H / 2 - 40); }
      if (rank === 2) { g.font = '900 24px Georgia'; g.fillText('»', W / 2 + 34, H / 2 - 40); }
      if (rank >= 7 && rank <= 10) { g.font = '900 18px Georgia'; g.fillText('★'.repeat(rank - 6), W / 2, 22); }
      g.font = '800 17px "Barlow Semi Condensed", Arial, sans-serif'; g.lineWidth = 3; g.strokeText(RANK_LABEL[rank], W / 2, H - 24); g.fillText(RANK_LABEL[rank], W / 2, H - 24);
    }
    faceCache.set(key, c);
    return c;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- the field texture ----------
  function fieldTexture(f, seed) {
    const S = 64, c = mk(f.W * S, f.H * S), g = c.getContext('2d');
    let x = seed | 1; const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < f.W * f.H; i++) {
      const r = Math.floor(i / f.W), cc = i % f.W, X = cc * S, Y = r * S;
      if (!f.valid[i] && !f.lakes.includes(i)) continue;
      if (f.lakes.includes(i)) continue;
      const light = (r + cc) % 2 ? 0 : 8, tint = rnd() * 10;
      g.fillStyle = `hsl(${92 + tint - 6}, ${34 + rnd() * 8}%, ${30 + light / 2 + rnd() * 3}%)`; g.fillRect(X, Y, S, S);
      for (let k = 0; k < 26; k++) { g.fillStyle = `hsla(${80 + rnd() * 40}, 40%, ${rnd() < 0.5 ? 22 : 44}%, .35)`; g.fillRect(X + rnd() * S, Y + rnd() * S, 2, 3 + rnd() * 4); }
      if (rnd() < 0.12) { g.fillStyle = 'rgba(120,96,60,.35)'; g.beginPath(); g.ellipse(X + rnd() * S, Y + rnd() * S, 6 + rnd() * 8, 3 + rnd() * 4, rnd() * 3, 0, TAU); g.fill(); }
    }
    // grid lines
    g.strokeStyle = 'rgba(20,30,10,.45)'; g.lineWidth = 2;
    for (let i = 0; i < f.W * f.H; i++) if (f.valid[i]) { const r = Math.floor(i / f.W), cc = i % f.W; g.strokeRect(cc * S + 1, r * S + 1, S - 2, S - 2); }
    return c;
  }

  function Renderer(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let vw = 0, vh = 0, dpr = 1, st = null, vis = null, viewer = null, ui = {}, lastSeq = 0, t = 0, tex = null, texKey = '';
    let rot = 0; // quarter turns so the viewer's home is at the bottom
    const queue = []; let cur = null, curT = 0;
    const parts = [], labels = [], over = {}; // over[id] = { x, y, z (hop), alpha, flip, rank } while animating
    let shake = 0, flash = 0;
    let proj = null; // camera, rebuilt on resize / rotate
    const view = { z: 1, x: 0, y: 0 }; // a 2D zoom and pan on top of the camera
    let flatHome = null; // the view the 🎯 button and a new turn come back to
    function clampView() { view.z = Math.max(1, Math.min(3.2, view.z)); if (view.z === 1) { view.x = 0; view.y = 0; return; } view.x = Math.min(0, Math.max(vw - vw * view.z, view.x)); view.y = Math.min(vh * 0.15, Math.max(vh - vh * view.z, view.y)); }
    function zoomAt(sx, sy, f) { const z0 = view.z; view.z = Math.max(1, Math.min(3.2, view.z * f)); view.x = sx - (sx - view.x) * view.z / z0; view.y = sy - (sy - view.y) * view.z / z0; clampView(); }
    const clone = o => JSON.parse(JSON.stringify(o));

    function resize() {
      const r = canvas.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1);
      vw = Math.max(1, r.width); vh = Math.max(1, r.height); canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      camera();
    }
    // perspective camera: ground point (X across, Z away) -> screen
    // three camera heights: low and dramatic, raised (default), and nearly top-down
    const ANGLES = [{ d: 1.15, ht: 0.95, tall: 1.15, blk: 0.86, top: 0.18 }, { d: 1.9, ht: 2.3, tall: 0.6, blk: 0.62, top: 0.26 }, { d: 4.5, ht: 4.3, tall: 0, blk: 0.42, top: 0.36 }];
    let angle = 1; try { const a = +localStorage.getItem('iv:view'); if (a >= 0 && a <= 2 && localStorage.getItem('iv:view') != null) angle = a; } catch (e) { /* storage blocked */ }
    function camera() {
      if (!st) return;
      const f = IV.field(st), W = rot % 2 ? f.H : f.W, H = rot % 2 ? f.W : f.H;
      const tall = Math.max(0, Math.min(1.2, vh / vw - 0.9)); // portrait screens look down more steeply
      const A = ANGLES[angle], d = H * A.d, ht = H * A.ht * (1 + tall * A.tall), padTop = vh * (0.1 - tall * 0.04), padBot = vh * 0.04;
      const Fw = vw * 0.97 * d / W, Fh = (vh - padTop - padBot) / (ht / d - ht / (H + d) + 1.2 / d);
      const Fz = Math.min(Fw, Fh);
      const yNear = vh - padBot - Fz * 0.15 / d, hy = yNear - ht * Fz / d;
      proj = { W, H, d, ht, F: Fz, hy, cx: vw / 2 };
    }
    // board cell -> rotated grid coords (u across, v down the screen)
    function rotUV(f, r, c) {
      switch (rot) { case 1: return [f.H - 1 - r, c]; case 2: return [f.W - 1 - c, f.H - 1 - r]; case 3: return [r, f.W - 1 - c]; default: return [c, r]; }
    }
    function cellXY(i) { const f = IV.field(st); return rotUV(f, Math.floor(i / f.W), i % f.W); }
    // grid coords (center of cell at u+.5, v+.5) -> screen
    function P(u, v) { const X = u - proj.W / 2, Z = proj.H - v, k = proj.F / (Z + proj.d); return [proj.cx + X * k, proj.hy + proj.ht * k, k]; }
    function unP(sx, sy) { const Z = proj.ht * proj.F / (sy - proj.hy) - proj.d; const X = (sx - proj.cx) * (Z + proj.d) / proj.F; return [X + proj.W / 2, proj.H - Z]; }
    function cellAt(sx, sy) {
      if (!proj || sy <= proj.hy) return -1;
      const [u, v] = unP(sx, sy), f = IV.field(st); if (u < 0 || v < 0 || u >= proj.W || v >= proj.H) return -1;
      const uu = Math.floor(u), vv = Math.floor(v);
      for (let i = 0; i < f.W * f.H; i++) { const [a, b] = cellXY(i); if (a === uu && b === vv) return f.valid[i] ? i : -1; }
      return -1;
    }

    function setState(s, view, uiState) {
      const first = !st || s.gid !== st.gid;
      st = s; viewer = view; ui = uiState || {};
      const f = IV.field(st);
      const want = st.players.length === 4 ? (viewer == null ? 0 : viewer) : (viewer === 1 ? 2 : 0);
      if (want !== rot || first) { rot = want; camera(); }
      if (texKey !== st.gid + ':' + st.players.length) { tex = fieldTexture(f, st.gid); texKey = st.gid + ':' + st.players.length; }
      if (first || !vis) { vis = clone(st); lastSeq = st.fx.seq || 0; queue.length = 0; cur = null; cue = null; rushAll = false; for (const k in over) delete over[k]; return; }
      for (const e of st.fxq || []) if (e.seq > lastSeq) { queue.push({ e, after: s }); lastSeq = e.seq; }
      if (!queue.length && !cur) vis = clone(st);
    }
    const busy = () => !!cur || queue.length > 0;
    // a hand-over on one device: replay what happened since this player last looked (list[0] is what they last saw)
    function replay(list) {
      if (!list || list.length < 2 || !st) return false;
      queue.length = 0; cur = null; cue = null; rushAll = false; for (const k in over) delete over[k];
      vis = clone(list[0]); let last = list[0].fx.seq || 0;
      for (const s of list.slice(1)) for (const e of s.fxq || []) if (e.seq > last) { queue.push({ e, after: s }); last = e.seq; }
      lastSeq = Math.max(lastSeq, last); if (!queue.length) vis = clone(st); return queue.length > 0;
    }
    // ---------- watchable moves (Andy's rule, Nov 29, 2026): what it picked, where it's going, then the move ----------
    let cue = null, rushAll = false;
    const watched = e => !(hooks.isMine && hooks.isMine(e.pid));
    const fastBots = () => !!(hooks.fast && hooks.fast());
    function tell(stage, e) {
      const info = stage ? { stage, kind: e.kind, pid: e.pid, id: e.id, from: e.from, to: e.to, seq: e.seq, attack: e.kind === 'battle' } : null;
      if (root.__ivSeqLog) root.__ivSeqLog.push(info ? Object.assign({ t: Math.round(performance.now()), gt: Math.round(t * 1000) }, info) : null);
      hooks.seq && hooks.seq(info);
    }
    function beats(e, steps, path) {
      const mk = stage => ({ stage, id: e.id, pid: e.pid, from: e.from, to: e.to, path: path.slice(1), attack: e.kind === 'battle' });
      if (!watched(e)) { steps.push(step(0.01, null, null, () => { cue = mk('move'); })); return; }
      const f = fastBots() ? 0.4 : 1;
      steps.push(step(0.9 * f, null, null, () => { cue = mk('select'); hooks.sound && hooks.sound('pick'); tell('select', e); }));
      steps.push(step(0.8 * f, null, null, () => { cue = mk('target'); tell('target', e); }));
      steps.push(step(0.01, null, null, () => { cue = mk('move'); tell('move', e); }));
    }
    function skip(all) { if (cur && cur.watch) cur.rush = true; if (all) rushAll = true; }
    function sync() { if (st) vis = clone(st); }

    // ---------- animations ----------
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    function step(dur, tick, end, start) { return { dur, tick: tick || (() => { }), end: end || (() => { }), start }; }
    function begin(e, AF) { // AF: the game as it stands after this event
      const steps = [];
      const piece = id => vis.pieces[id];
      if (e.kind === 'move' || e.kind === 'battle') {
        const p = piece(e.id); if (!p) return [];
        const path = [e.from].concat(e.kind === 'battle' ? e.path.slice(0, -1) : e.path);
        const pts = path.map(cellXY);
        beats(e, steps, path);
        if (pts.length > 1) steps.push(step(Math.max(watched(e) && !fastBots() ? 0.75 : 0, Math.min(1.1, 0.28 * (pts.length - 1) + 0.12)), k => {
          const x = ease(k) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), fr = x - i;
          over[e.id] = { u: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * fr, v: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * fr, hop: Math.sin(fr * Math.PI) * 0.18 };
        }, () => { const last = pts[pts.length - 1]; over[e.id] = { u: last[0], v: last[1], hop: 0 }; hooks.sound && hooks.sound(e.kind === 'move' ? 'step' : 'step'); }));
        if (e.kind === 'move') { steps.push(step(0.01, null, () => { cue = null; delete over[e.id]; const q = piece(e.id); vis.board[q.pos] = -1; q.pos = e.to; vis.board[e.to] = e.id; if (e.shown) q.seen = true; if (e.dash) { q.pw = q.pw || {}; delete q.pw.dash; } hooks.moved && hooks.moved(e); })); return steps; }
        // the fight: lunge, both blocks flip to show their ranks, then the result
        const a0 = pts[pts.length - 1], b0 = cellXY(e.to);
        steps.push(step(0.35, k => { const l = Math.sin(k * Math.PI) * 0.35; over[e.id] = { u: a0[0] + (b0[0] - a0[0]) * l, v: a0[1] + (b0[1] - a0[1]) * l, hop: 0.05 }; }, () => { cue = null; hooks.sound && hooks.sound('clash'); spark(b0); }));
        steps.push(step(0.5, k => { const fl = Math.cos(k * Math.PI); over[e.id] = Object.assign(over[e.id] || { u: a0[0], v: a0[1] }, { flip: fl, rank: k > 0.5 ? e.ra : null }); over[e.def] = { u: b0[0], v: b0[1], flip: fl, rank: k > 0.5 ? e.rd : null }; }, () => { label(fightText(e), b0, e.res); }));
        steps.push(step(0.9, k => { over[e.id].flip = 1; over[e.id].rank = e.ra; over[e.def].flip = 1; over[e.def].rank = e.rd; const loseA = ['lose', 'fizzle', 'both', 'boom'].includes(e.res), loseD = ['win', 'defuse', 'flag', 'both', 'boom'].includes(e.res); if (loseA) over[e.id].alpha = 1 - k; if (loseD) over[e.def].alpha = 1 - k; },
          () => {
            const boom = e.rd === 11 && e.res !== 'defuse' || e.ra === 11 || (e.ua || []).includes('blast') || (e.ud || []).includes('blast');
            if (boom) { explode(b0); hooks.sound && hooks.sound('boom'); } else { shatter(b0, e.res); hooks.sound && hooks.sound(e.res === 'flag' ? 'win' : 'hit'); }
            if (['win', 'defuse', 'flag', 'both', 'boom'].includes(e.res)) shatterAt(e.def);
          }));
        steps.push(step(0.4, k => { if (['win', 'defuse', 'flag'].includes(e.res)) over[e.id] = { u: a0[0] + (b0[0] - a0[0]) * ease(k), v: a0[1] + (b0[1] - a0[1]) * ease(k), hop: Math.sin(k * Math.PI) * 0.12, rank: e.ra, flip: 1 }; },
          () => { delete over[e.id]; delete over[e.def]; vis = clone(AF); hooks.fight && hooks.fight(e); }));
        return steps;
      }
      if (e.kind === 'out') return [step(1.0, k => { for (const id of e.gone) { const q = piece(id); if (!q) continue; const [u, v] = cellXY(q.pos); over[id] = { u, v, alpha: 1 - k, sink: k }; } }, () => { for (const id of e.gone) delete over[id]; vis = clone(AF); hooks.out && hooks.out(e); })];
      if (e.kind === 'over') return [step(0.3, null, () => { hooks.over && hooks.over(e); })];
      if (e.kind === 'turn' || e.kind === 'start') return [step(0.05, null, () => { hooks.turn && hooks.turn(e); })];
      if (e.kind === 'ready') return [step(0.05, null, () => { vis = clone(AF); hooks.ready && hooks.ready(e); })];
      return [];
    }
    function fightText(e) {
      const n = r => IV.NAME[r];
      if (e.res === 'flag') return '⚑ Flag captured!';
      if ((e.ua || []).includes('blast') || (e.ud || []).includes('blast')) return '💥 Blast!';
      if (e.res === 'defuse') return '⛏ Defused!';
      if (e.res === 'fizzle') return '⛏ Bomb defused!';
      if (e.res === 'boom') return '💥 Boom!';
      if (e.rd === 11 && e.res === 'lose') return '💥 Bomb!';
      if (e.res === 'both') return `${n(e.ra)} = ${n(e.rd)}`;
      const extra = (e.ua || []).concat(e.ud || []).map(k => IV.POWERS[k].icon).join('');
      return (e.res === 'win' ? `${n(e.ra)} beats ${n(e.rd)}` : `${n(e.rd)} beats ${n(e.ra)}`) + (extra ? ' ' + extra : '');
    }
    function label(text, uv, res) { labels.push({ text, uv: [uv[0], uv[1]], t0: t, life: 1.8, col: res === 'flag' ? '#ffd76b' : '#fff6dc' }); }
    function spark(uv) { for (let i = 0; i < 18; i++) parts.push({ u: uv[0] + 0.5, v: uv[1] + 0.5, z: 0.5, du: (Math.random() - 0.5) * 2.4, dv: (Math.random() - 0.5) * 2.4, dz: 1 + Math.random() * 2, life: 0.5, t0: t, col: '#ffe08a', s: 2 }); }
    function shatter(uv) { for (let i = 0; i < 14; i++) parts.push({ u: uv[0] + 0.5, v: uv[1] + 0.5, z: 0.4, du: (Math.random() - 0.5) * 2, dv: (Math.random() - 0.5) * 2, dz: 1.5 + Math.random() * 2, life: 0.9, t0: t, col: '#c8ccd4', s: 4, grav: 1 }); }
    function shatterAt() { }
    function explode(uv) {
      shake = 14; flash = 0.6;
      for (let i = 0; i < 60; i++) { const a = Math.random() * TAU, sp = 0.6 + Math.random() * 3; parts.push({ u: uv[0] + 0.5, v: uv[1] + 0.5, z: 0.3, du: Math.cos(a) * sp, dv: Math.sin(a) * sp, dz: 1 + Math.random() * 3, life: 0.6 + Math.random() * 0.7, t0: t, col: i % 3 ? '#ff9b3d' : '#ffe27a', s: 3 + Math.random() * 4, grav: 1 }); }
      for (let i = 0; i < 18; i++) parts.push({ u: uv[0] + 0.5 + (Math.random() - 0.5) * 0.6, v: uv[1] + 0.5 + (Math.random() - 0.5) * 0.6, z: 0.4, du: (Math.random() - 0.5) * 0.4, dv: (Math.random() - 0.5) * 0.4, dz: 0.5 + Math.random(), life: 1.6, t0: t, col: 'rgba(60,55,50,.6)', s: 12 + Math.random() * 10, smoke: 1 });
    }

    // ---------- draw ----------
    let lastT = performance.now();
    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000)); lastT = now; t += dt;
      const held = !!(hooks.held && hooks.held()); // paused: the move waits where it is, then carries on
      if (!held && !cur && queue.length) { const q = queue.shift(), e = q.e; cur = { steps: begin(e, q.after || st), i: 0, k: 0, kind: e.kind, watch: (e.kind === 'move' || e.kind === 'battle') && watched(e) }; if (rushAll && cur.watch) cur.rush = true; if ((e.kind === 'move' || e.kind === 'battle') && !cur.watch) rushAll = false; } // Skip ▸▸ lasts until your own move (or your turn)
      for (let n = cur && cur.rush ? 12 : 1; n > 0 && cur && !held; n--) { // skipping: several steps in one frame
        const s = cur.steps[cur.i];
        if (!s) { cur = null; cue = null; if (!queue.length) { vis = clone(st); tell(null); hooks.idle && hooks.idle(); } }
        else { if (!s.on) { s.on = true; s.start && s.start(); } cur.k += dt * (cur.rush ? 8 : 1) / (fastBots() && cur.watch ? s.dur * 0.6 : s.dur); s.tick(Math.min(1, cur.k)); if (cur.k >= 1) { s.end(); cur.i++; cur.k = 0; } }
      }
      shake = Math.max(0, shake - dt * 30); flash = Math.max(0, flash - dt * 1.5);
      draw();
      root.requestAnimationFrame(frame);
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, vh); bg.addColorStop(0, '#20262b'); bg.addColorStop(0.45, '#39352c'); bg.addColorStop(1, '#1a1612'); ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
      if (!st || !proj || !vis) return;
      shakeX = (Math.random() - 0.5) * shake + view.x; shakeY = (Math.random() - 0.5) * shake + view.y;
      ctx.save(); ctx.translate(shakeX, shakeY); ctx.scale(view.z, view.z);
      const f = IV.field(st);
      drawTable(f);
      drawGround(f);
      drawMarks(f);
      drawBlocks(f);
      drawDestMarkers();
      drawParts();
      drawLabels();
      ctx.restore();
      if (flash > 0) { ctx.fillStyle = `rgba(255,230,180,${flash * 0.5})`; ctx.fillRect(0, 0, vw, vh); }
      const vg = ctx.createRadialGradient(vw / 2, vh * 0.6, Math.min(vw, vh) * 0.3, vw / 2, vh * 0.6, Math.max(vw, vh) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
    }
    function quad(u, v, w, h) { const a = P(u, v), b = P(u + w, v), c = P(u + w, v + h), d = P(u, v + h); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); }
    function drawTable() {
      // a thick wooden frame under the field
      const m = 0.45; quad(-m, -m, proj.W + 2 * m, proj.H + 2 * m);
      const a = P(0, proj.H + m); const wood = ctx.createLinearGradient(0, proj.hy, 0, a[1]); wood.addColorStop(0, '#4a3220'); wood.addColorStop(1, '#2a1a0e'); ctx.fillStyle = wood; ctx.fill();
      const [x0, y0] = P(-m, proj.H + m), [x1] = P(proj.W + m, proj.H + m); ctx.fillStyle = '#1a0f07'; ctx.fillRect(x0, y0, x1 - x0, Math.max(8, 26 * P(0, proj.H)[2] / 40));
    }
    function drawGround(f) {
      // map the texture cell by cell (a rotated, foreshortened grid)
      const S = 64;
      for (let i = 0; i < f.W * f.H; i++) {
        if (!f.valid[i] && !f.lakes.includes(i)) continue;
        const [u, v] = cellXY(i), r = Math.floor(i / f.W), c = i % f.W;
        if (f.lakes.includes(i)) {
          quad(u, v, 1, 1); const [, ly] = P(u, v + 1);
          const wg = ctx.createLinearGradient(0, P(u, v)[1], 0, ly); wg.addColorStop(0, '#1f5f7a'); wg.addColorStop(1, '#2f86a0'); ctx.fillStyle = wg; ctx.fill();
          ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(220,245,255,.35)'; ctx.lineWidth = 1.2;
          for (let k = 0; k < 4; k++) { const vv = v + ((k / 4 + t * 0.12 + (u * 0.37)) % 1); const p0 = P(u, vv), p1 = P(u + 1, vv); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, p0[1] - 2, p1[0], p1[1]); ctx.stroke(); }
          ctx.restore();
          continue;
        }
        // affine-ish: draw the cell's texture into its trapezoid using two triangles
        const p00 = P(u, v), p10 = P(u + 1, v), p01 = P(u, v + 1), p11 = P(u + 1, v + 1);
        const sx = c * S, sy = r * S;
        const rc = rotCorners(sx, sy, S);
        tri(rc[0], rc[1], rc[2], p00, p10, p01); tri(rc[1], rc[3], rc[2], p10, p11, p01);
      }
      // home zones get a faint wash in their colour during setup
      if (st.phase === 'setup') for (let pid = 0; pid < st.players.length; pid++) {
        const col = colorOf(st, pid);
        for (const i of IV.homeCells(f, pid)) { const [u, v] = cellXY(i); quad(u, v, 1, 1); ctx.fillStyle = hexA(col.main, pid === viewer ? 0.28 : 0.12); ctx.fill(); }
      }
    }
    // texture corners for a cell under rotation: [top-left, top-right, bottom-left, bottom-right] as seen on screen
    function rotCorners(x, y, S) {
      const TL = [x, y], TR = [x + S, y], BL = [x, y + S], BR = [x + S, y + S];
      switch (rot) { case 1: return [BL, TL, BR, TR]; case 2: return [BR, BL, TR, TL]; case 3: return [TR, BR, TL, BL]; default: return [TL, TR, BL, BR]; }
    }
    function tri(s0, s1, s2, d0, d1, d2) {
      // map source triangle (texture) to destination triangle (screen)
      const [x0, y0] = s0, [x1, y1] = s1, [x2, y2] = s2, [u0, v0] = d0, [u1, v1] = d1, [u2, v2] = d2;
      ctx.save(); ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.lineTo(u2, v2); ctx.closePath();
      // grow the clip a hair to hide seams
      const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3; ctx.translate(cx, cy); ctx.scale(1.012, 1.012); ctx.translate(-cx, -cy); ctx.clip();
      const den = x0 * (y2 - y1) - x1 * y2 + x2 * y1 + (x1 - x2) * y0; if (!den) { ctx.restore(); return; }
      const a = -(y0 * (u2 - u1) - y1 * u2 + y2 * u1 + (y1 - y2) * u0) / den, b = (y1 * v2 + y0 * (v1 - v2) - y2 * v1 + (y2 - y1) * v0) / den;
      const c = (x0 * (u2 - u1) - x1 * u2 + x2 * u1 + (x1 - x2) * u0) / den, d = -(x1 * v2 + x0 * (v1 - v2) - x2 * v1 + (x2 - x1) * v0) / den;
      const e = (x0 * (y2 * u1 - y1 * u2) + y0 * (x1 * u2 - x2 * u1) + (x2 * y1 - x1 * y2) * u0) / den, ff = (x0 * (y2 * v1 - y1 * v2) + y0 * (x1 * v2 - x2 * v1) + (x2 * y1 - x1 * y2) * v0) / den;
      const z = view.z; ctx.setTransform(a * dpr * z, b * dpr * z, c * dpr * z, d * dpr * z, (e * z + shakeX) * dpr, (ff * z + shakeY) * dpr);
      ctx.drawImage(tex, 0, 0);
      ctx.restore();
    }
    let shakeX = 0, shakeY = 0;
    function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
    // where the selected piece can go, drawn above the blocks so nothing hides it
    function drawDestMarkers() {
      if (!ui.dests || !ui.dests.length) return;
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      for (const d of ui.dests) {
        const [u, v] = cellXY(d.to), [x, y, k] = P(u + 0.5, v + 0.55);
        if (d.attack) {
          const yy = y - ANGLES[angle].blk * k * 0.55, r = 0.3 * k * (1 + pulse * 0.08);
          ctx.save(); ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 12; ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = Math.max(2.5, k * 0.05);
          ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.stroke();
          for (const a of [0, 1, 2, 3]) { const an = a * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r * 0.55, yy + Math.sin(an) * r * 0.55); ctx.lineTo(x + Math.cos(an) * r * 1.35, yy + Math.sin(an) * r * 1.35); ctx.stroke(); }
          ctx.restore();
          ctx.font = `900 ${Math.max(12, k * 0.26)}px Georgia`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('⚔', x, yy);
        } else {
          const r = 0.17 * k;
          ctx.save(); ctx.shadowColor = '#ffd76b'; ctx.shadowBlur = 14;
          ctx.fillStyle = `rgba(255,215,107,${0.55 + pulse * 0.35})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        }
      }
    }
    function drawMarks() {
      const glow = 0.6 + 0.4 * Math.sin(t * 5);
      const mark = (i, fill, stroke, w) => { const [u, v] = cellXY(i); quad(u + 0.04, v + 0.04, 0.92, 0.92); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w || 3; ctx.stroke(); } };
      if (ui.lastMove) { mark(ui.lastMove[0], 'rgba(255,240,200,.12)'); mark(ui.lastMove[1], 'rgba(255,240,200,.2)', 'rgba(255,240,200,.5)', 2); }
      if (ui.home) for (const i of ui.home) mark(i, null, 'rgba(255,255,255,.18)', 1);
      if (ui.dests) for (const d of ui.dests) mark(d.to, d.attack ? `rgba(230,60,50,${0.3 * glow})` : `rgba(255,220,110,${0.28 * glow})`, d.attack ? '#ff6b5e' : '#ffd76b', 2.5);
      if (ui.sel != null) mark(ui.sel, 'rgba(255,230,140,.25)', '#fff2c0', 4);
      if (ui.hover != null) mark(ui.hover, null, 'rgba(255,255,255,.7)', 2);
      if (cue) { // a rival's move: the piece it picked, then the path and target
        const oc = colorOf(vis, cue.pid).light; mark(cue.from, 'rgba(255,255,255,' + (0.12 + 0.1 * glow) + ')', oc, 4);
        if (cue.stage !== 'select') { for (const i of cue.path.slice(0, -1)) mark(i, 'rgba(255,235,160,.22)'); mark(cue.to, cue.attack ? `rgba(230,60,50,${0.4 * glow})` : `rgba(255,220,110,${0.38 * glow})`, cue.attack ? '#ff6b5e' : '#ffd76b', 4); }
      }
    }
    function drawBlocks(f) {
      const items = [];
      for (const p of vis.pieces) {
        const o = over[p.id];
        if (!p.alive && !o) continue;
        let u, v; if (o && o.u != null) { u = o.u; v = o.v; } else[u, v] = cellXY(p.pos);
        items.push({ p, u, v, o });
      }
      if (ui.draft) for (const [i, r] of ui.draft) { const [u, v] = cellXY(i); items.push({ p: { id: 'd' + i, o: viewer, r, pos: i, draft: true, pw: {} }, u, v, o: null }); }
      items.sort((a, b) => a.v - b.v);
      hitBlocks.length = 0;
      for (const it of items) block(it);
    }
    const hitBlocks = [];
    function block({ p, u, v, o }) {
      const col = colorOf(vis, p.o), [bx, by, k] = P(u + 0.5, v + 0.62);
      const alpha = o && o.alpha != null ? Math.max(0, o.alpha) : 1, hop = o && o.hop ? o.hop : 0, sink = o && o.sink ? o.sink : 0;
      const lift = cue && cue.id === p.id && !o && cue.stage !== 'move' ? 0.16 + Math.sin(t * 5) * 0.04 : 0; // the piece a rival picked rises
      const w = 0.74 * k, h = ANGLES[angle].blk * k, depth = ANGLES[angle].top * k, y = by - (hop + lift) * k + sink * h * 0.6;
      // shadow
      ctx.globalAlpha = alpha * 0.55; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.ellipse(bx + w * 0.06, by + 0.02 * k, w * 0.62, w * 0.2, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = alpha;
      const known = o && o.rank != null ? true : (p.draft || IV.knows(vis, viewer, p)) && p.r >= 0;
      const rank = o && o.rank != null ? o.rank : p.r;
      const flip = o && o.flip != null ? o.flip : 1, fw = w * Math.max(0.06, Math.abs(flip));
      // top of the block
      ctx.fillStyle = col.dark; ctx.beginPath(); ctx.moveTo(bx - fw / 2, y - h); ctx.lineTo(bx + fw / 2, y - h); ctx.lineTo(bx + fw / 2 - depth * 0.3, y - h - depth); ctx.lineTo(bx - fw / 2 + depth * 0.3, y - h - depth); ctx.closePath(); ctx.fill();
      const tg = ctx.createLinearGradient(0, y - h - depth, 0, y - h); tg.addColorStop(0, '#e9e6de'); tg.addColorStop(1, col.light); ctx.fillStyle = tg; ctx.globalAlpha = alpha * 0.55; ctx.fill(); ctx.globalAlpha = alpha;
      // the face
      ctx.drawImage(face(col, rank, known), bx - fw / 2, y - h, fw, h);
      if (p.draft) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.strokeRect(bx - fw / 2, y - h, fw, h); ctx.setLineDash([]); }
      // what the viewer remembers about an unknown enemy: it has moved (so it isn't a bomb or the flag)
      if (!known && p.moved && !p.draft) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `700 ${Math.max(9, 0.2 * k)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('👣', bx + w * 0.32, y - h * 0.82); }
      // revealed enemies get an eye, so you know they know
      const ml = p.draft ? 0 : IV.memoryLeft(vis, p);
      if (known && !p.draft && !IV.allied(vis, p.o, viewer) && !(o && o.rank != null) && vis.phase !== 'over') { ctx.font = `${Math.max(9, 0.18 * k)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(ml < 9 ? '⏳' + ml : '👁', bx + w * 0.3, y - h * 0.84); }
      if (p.o === viewer && ml > 0 && !p.draft && vis.phase === 'play') { ctx.font = `${Math.max(9, 0.17 * k)}px sans-serif`; ctx.textAlign = 'center'; ctx.globalAlpha = alpha * 0.8; ctx.fillText('👁', bx - w * 0.34, y - h * 0.84); ctx.globalAlpha = alpha; }
      // stored powers
      const pws = Object.keys(p.pw || {}).filter(x => p.pw[x]);
      if (pws.length && vis.opts.powers) { ctx.font = `${Math.max(10, 0.2 * k)}px sans-serif`; ctx.textAlign = 'center'; pws.forEach((x, n) => ctx.fillText(IV.POWERS[x].icon, bx - w * 0.3 + n * 0.22 * k, y - h - depth - 0.06 * k)); }
      // the selected piece glows
      if (ui.sel === p.pos && !o) { ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 3; ctx.shadowColor = '#ffd76b'; ctx.shadowBlur = 14; ctx.strokeRect(bx - w / 2, y - h, w, h); ctx.shadowBlur = 0; }
      ctx.globalAlpha = 1;
      if (!o && p.alive !== false) hitBlocks.push({ i: p.pos, x0: bx - w / 2, x1: bx + w / 2, y0: y - h - depth, y1: y });
    }
    function drawParts() {
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i], a = (t - q.t0) / q.life; if (a >= 1) { parts.splice(i, 1); continue; }
        const tt = t - q.t0, u = q.u + q.du * tt, v = q.v + q.dv * tt, z = q.z + q.dz * tt - (q.grav ? 4 * tt * tt : 0);
        if (z < 0 && !q.smoke) continue;
        const [x, y, k] = P(u, v);
        ctx.globalAlpha = 1 - a; ctx.fillStyle = q.col;
        if (q.smoke) { ctx.beginPath(); ctx.arc(x, y - (q.z + tt * 0.8) * k, q.s * (1 + a * 1.5) * k / 40, 0, TAU); ctx.fill(); }
        else ctx.fillRect(x - q.s / 2, y - z * k - q.s / 2, q.s, q.s);
      }
      ctx.globalAlpha = 1;
    }
    function drawLabels() {
      const pl = cue && cue.stage !== 'move' && vis.players[cue.pid];
      if (pl) { const [u, v] = cellXY(cue.from), [x, y, k] = P(u + 0.5, v + 0.5), txt = pl.name + (cue.stage === 'select' ? ' picks' : cue.attack ? ' attacks!' : ' moves'); ctx.font = '700 14px "Barlow Semi Condensed", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width + 18, yy = y - k * 1.15; ctx.fillStyle = 'rgba(18,14,10,.86)'; rr(ctx, x - w / 2, yy - 12, w, 24, 12); ctx.fill(); ctx.strokeStyle = colorOf(vis, cue.pid).light; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff6dc'; ctx.fillText(txt, x, yy + 1); }
      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i], a = (t - l.t0) / l.life; if (a >= 1) { labels.splice(i, 1); continue; }
        const [x, y, k] = P(l.uv[0] + 0.5, l.uv[1] + 0.5);
        const yy = y - k * 1.2 - a * 30;
        ctx.globalAlpha = a < 0.8 ? 1 : (1 - a) / 0.2;
        ctx.font = `900 ${Math.max(15, Math.min(26, k * 0.32))}px "Cinzel", Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(l.text).width + 20;
        ctx.fillStyle = 'rgba(20,14,8,.85)'; rr(ctx, x - w / 2, yy - 16, w, 32, 8); ctx.fill(); ctx.strokeStyle = l.col; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = l.col; ctx.fillText(l.text, x, yy + 1);
      }
      ctx.globalAlpha = 1;
    }

    // ---------- input ----------
    function hit(sx, sy) {
      sx = (sx - view.x) / view.z; sy = (sy - view.y) / view.z;
      for (let i = hitBlocks.length - 1; i >= 0; i--) { const b = hitBlocks[i]; if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) return b.i; }
      return cellAt(sx, sy);
    }
    let down = null, pinch = null; const pts = new Map();
    const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, local(e)); canvas.setPointerCapture(e.pointerId);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; down = null; return; }
      const [sx, sy] = local(e); down = { x: sx, y: sy, vx: view.x, vy: view.y, cell: hit(sx, sy), moved: false };
    });
    canvas.addEventListener('pointermove', e => {
      const [sx, sy] = local(e);
      if (pts.has(e.pointerId)) pts.set(e.pointerId, [sx, sy]);
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt(pinch.m[0], pinch.m[1], pinch.z * d / pinch.d / view.z); return; }
      if (down) {
        if (!down.moved && Math.abs(sx - down.x) + Math.abs(sy - down.y) > (e.pointerType === 'touch' ? 12 : 6)) { down.moved = true; if (down.cell >= 0 && hooks.dragStart) down.drag = hooks.dragStart(down.cell); }
        if (down.drag) hooks.dragOver && hooks.dragOver(hit(sx, sy));
        else if (down.moved && view.z > 1) { view.x = down.vx + sx - down.x; view.y = down.vy + sy - down.y; clampView(); }
        return;
      }
      if (e.pointerType === 'mouse' && hooks.hover) hooks.hover(hit(sx, sy));
    });
    canvas.addEventListener('pointerup', e => {
      pts.delete(e.pointerId);
      if (pinch) { if (pts.size < 2) pinch = null; down = null; return; }
      const [sx, sy] = local(e), c = hit(sx, sy), d = down; down = null;
      if (!d) return;
      if (d.drag) { hooks.drop && hooks.drop(c); return; }
      if (!d.moved) { if (cur && cur.watch) { skip(false); return; } hooks.onTap && hooks.onTap(c); } // a tap during a rival's move skips ahead
    });
    canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = null; if (down && down.drag && hooks.drop) hooks.drop(-1); down = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = local(e); zoomAt(sx, sy, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    canvas.addEventListener('pointerleave', () => hooks.hover && hooks.hover(-1));
    root.addEventListener('resize', resize);
    if (root.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas); // the dock grows and shrinks
    resize(); root.requestAnimationFrame(frame);
    return { setState, busy, resize, sync, hitAt: hit, replay, skip, skipOff: () => { rushAll = false; }, clock: () => t, shown: () => vis, watching: () => !!(cur && cur.watch) || queue.some(q => (q.e.kind === 'move' || q.e.kind === 'battle') && watched(q.e)), cue: () => cue && cue.stage, get angle() { return angle; }, setAngle: a => { angle = a; try { localStorage.setItem('iv:view', a); } catch (e) { /* storage blocked */ } camera(); }, zoom: f => zoomAt(vw / 2, vh * 0.7, f), resetView: () => { view.z = 1; clampView(); flatHome = { ...view }; }, focusHome: z => { if (!proj) return; const [x, y] = P(proj.W / 2, proj.H); view.z = 1; zoomAt(x, Math.min(vh - 6, y + 10), z); flatHome = { ...view }; }, away: () => !!flatHome && (Math.abs(view.z - flatHome.z) > 0.3 || Math.hypot(view.x - flatHome.x, view.y - flatHome.y) > 90), handsOn: () => !!down || pts.size > 0, focusCell: i => { if (!proj || i == null || i < 0) return; const [u, v] = cellXY(i), p = P(u + 0.5, v + 0.5); view.z = 1; view.x = 0; view.y = 0; zoomAt(p[0], p[1], 1.6); }, cellScreen: i => { const [u, v] = cellXY(i), p = P(u + 0.5, v + 0.5); return [p[0] * view.z + view.x, p[1] * view.z + view.y, p[2]]; } };
  }
  root.IVRender = { Renderer, COLORS, colorOf, face };
})(typeof window !== 'undefined' ? window : globalThis);
