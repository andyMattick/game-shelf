/* Signal and Noise — the living city map.
 * Districts lit by sodium (Lantern) or LED (Meridian), needles, cores and their network links.
 * transition() replays a cycle: couriers travel from each machine's home along the streets, needles swing when
 * they arrive, traces reveal cores and grow links, strikes travel and hit, destroyed cores shatter and links snap. */
(function (root) {
  'use strict';
  const SN = root.SN, srand = root.SNArt.srand;
  const VW = 1000, VH = 640;
  const POLY = [
    [[0, 440], [360, 420], [330, 640], [0, 640]],
    [[0, 170], [340, 200], [360, 420], [0, 440]],
    [[340, 200], [450, 170], [660, 250], [650, 450], [360, 420]],
    [[480, 0], [1000, 0], [1000, 230], [660, 250], [450, 170]],
    [[360, 420], [650, 450], [720, 640], [330, 640]],
    [[660, 250], [1000, 230], [1000, 640], [720, 640], [650, 450]],
    [[0, 0], [480, 0], [450, 170], [340, 200], [0, 170]]
  ];
  const CENT = [[175, 530], [170, 300], [505, 315], [770, 110], [520, 535], [835, 430], [225, 85]];
  const HOME = { L: [70, 610], M: [955, 40] };
  const COL = { L: [242, 165, 65], M: [169, 211, 245] };
  const SLATE = [24, 40, 60], HARBOR = [16, 32, 51], STREET = [58, 88, 120];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  function inside(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c; } return c; }
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const BLD = POLY.map((poly, di) => {
    const r = srand(di * 101 + 7), out = [];
    for (let k = 0; k < 500 && out.length < 36; k++) {
      const w = 14 + r() * 32, h = 12 + r() * 28, x = r() * VW, y = r() * VH;
      if (![[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(p => inside(p, poly))) continue;
      const [cx, cy] = CENT[di]; if (Math.abs(x + w / 2 - cx) < 70 && Math.abs(y + h / 2 - cy) < 40) continue;
      if (out.some(b => x < b.x + b.w + 7 && x + w + 7 > b.x && y < b.y + b.h + 7 && y + h + 7 > b.y)) continue;
      const win = []; for (let i = 0; i < Math.floor(w * h / 60); i++) win.push([x + 3 + r() * (w - 6), y + 3 + r() * (h - 6), r()]);
      out.push({ x, y, w, h, win });
    }
    return out;
  });
  // street-shaped route: leave home, run along one axis, then the other, ending at the district
  function route(side, d, k) {
    const [hx, hy] = HOME[side], [cx, cy] = CENT[d];
    const tx = cx + (side === 'L' ? -26 : 26) + (k % 3 - 1) * 8, ty = cy - 10 + Math.floor(k / 3) * 6;
    const mid = side === 'L' ? [hx + (k % 2) * 6, ty] : [tx, hy + (k % 2) * 6];
    return [[hx, hy], mid, [tx, ty]];
  }
  function along(pts, f) {
    const segs = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); tot += l; }
    let dist = f * tot;
    for (let i = 0; i < segs.length; i++) { if (dist <= segs[i] || i === segs.length - 1) { const k = segs[i] ? Math.min(1, dist / segs[i]) : 1; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; } dist -= segs[i]; }
    return pts[pts.length - 1];
  }
  const plen = pts => { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; };

  function Map(canvas, hooks) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, W = 0, H = 0, s = 1, ox = 0, oy = 0, view = {}, now = 0, t0 = performance.now();
    let base = null;   // the state shown when nothing is animating
    let anim = null;   // { start, prev, next, rep, couriers, needles, reveals, deaths, strikes, total, done }
    function resize() { const r = canvas.getBoundingClientRect(); dpr = Math.min(root.devicePixelRatio || 1, 2.5); W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); s = Math.min(W / VW, H / VH); ox = (W - VW * s) / 2; oy = (H - VH * s) / 2; }
    const snap = st => ({ c: st.districts.map(d => d.c), cores: { L: st.cores.L.map(c => Object.assign({}, c)), M: st.cores.M.map(c => Object.assign({}, c)) }, names: st.districts.map(d => d.name) });

    function set(st, v) { view = v || {}; if (!anim) base = snap(st); else anim.next = snap(st); }

    function transition(prevSt, st, rep, done) {
      view = view || {};
      const prev = snap(prevSt), next = snap(st);
      if (reduced()) { base = next; done && setTimeout(done, 200); return 0.2; }
      const couriers = [], needles = [], reveals = {}, deaths = {}, strikes = [];
      let k = 0, n = 0; const total = rep.push.reduce((a, p, d) => a + p.L + p.M + rep.blocked[d], 0);
      const gap = Math.min(0.1, 1.1 / Math.max(1, total));
      rep.push.forEach((p, d) => {
        const arr = { L: 0, M: 0 };
        for (const side of SN.SIDES) {
          const count = p[side] + (side === 'M' ? rep.blocked[d] : 0);
          for (let i = 0; i < count; i++) {
            const pts = route(side, d, i), st0 = 0.1 + n++ * gap, dur = 0.55 + plen(pts) / 1300;
            couriers.push({ side, d, pts, start: st0, dur, blocked: side === 'M' && i >= p.M });
            arr[side] = Math.max(arr[side], st0 + dur);
          }
        }
        const reach = Math.max(arr.L, arr.M) || 0.4;
        const target = Math.max(-3, Math.min(3, prev.c[d] + p.L - p.M));
        needles.push({ d, from: prev.c[d], to: target, start: reach, dur: 0.45 });
        k++;
      });
      const needleEnd = d => { const nd = needles.find(x => x.d === d); return nd.start + nd.dur; };
      rep.found.forEach(f => { const idx = prev.cores[f.side].findIndex((c, i) => c.alive && !c.known && c.d === f.d && next.cores[f.side][i].known); const t = needles.find(x => x.d === f.d).start; if (idx >= 0) reveals[f.side + idx] = t; });
      rep.sweeps.forEach((w, j) => {
        const ts = needleEnd(w.d) + 0.15 + j * 0.25, dur = 0.75;
        const enemy = SN.OTHER[w.side];
        const from = (() => { const own = next.cores[w.side].map((c, i) => ({ c, i })).filter(o => o.c.alive && o.c.known); return own.length ? coreXY(w.side, own[0].i, next) : HOME[w.side]; })();
        strikes.push({ side: w.side, d: w.d, from, start: ts, dur });
        prev.cores[enemy].forEach((c, i) => { if (c.alive && !next.cores[enemy][i].alive && c.d === w.d) { deaths[enemy + i] = ts + dur; if (!c.known) reveals[enemy + i] = ts + dur - 0.01; } });
        const nd = needles.find(x => x.d === w.d);
        nd.reset = { start: ts + dur + 0.35, to: next.c[w.d] };
      });
      const end = Math.max(1.2, ...couriers.map(c => c.start + c.dur), ...needles.map(x => (x.reset ? x.reset.start + 0.5 : x.start + x.dur)), ...strikes.map(x => x.start + x.dur + 0.8)) + 0.35;
      anim = { start: now, prev, next, rep, couriers, needles, reveals, deaths, strikes, total: end, done };
      return end;
    }

    function disp() {
      if (!anim) return { st: base, t: null };
      const t = now - anim.start;
      if (t >= anim.total) { base = anim.next; const cb = anim.done; anim = null; cb && cb(); return { st: base, t: null }; }
      const c = anim.needles.map(nd => {
        let v = t < nd.start ? nd.from : lerp(nd.from, nd.to, ease((t - nd.start) / nd.dur));
        if (nd.reset && t >= nd.reset.start) v = lerp(nd.to, nd.reset.to, ease((t - nd.reset.start) / 0.45));
        return v;
      });
      const cores = {};
      for (const side of SN.SIDES) cores[side] = anim.prev.cores[side].map((pc, i) => {
        const rv = anim.reveals[side + i], dt = anim.deaths[side + i];
        return { d: pc.d, known: pc.known || (rv != null && t >= rv), alive: pc.alive && !(dt != null && t >= dt) };
      });
      return { st: { c, cores, names: anim.prev.names }, t };
    }

    function coreXY(side, idx, st) { const c = st.cores[side][idx]; const same = st.cores[side].filter((q, j) => q.d === c.d && j < idx).length; const [cx, cy] = CENT[c.d]; return [cx + (side === 'L' ? -48 : 48) + same * 12, cy + 34 + same * 6]; }

    function frame() { now = (performance.now() - t0) / 1000; draw(); requestAnimationFrame(frame); }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = rgba(HARBOR, 1); ctx.fillRect(0, 0, W, H);
      const D = disp(); const st = D.st;
      ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s);
      ctx.fillStyle = rgba(SLATE, 1); ctx.fillRect(0, 0, VW, VH);
      if (st) {
        st.c.forEach((c, i) => district(c, i));
        water(); streets(); homes();
        links(st, D.t);
        if (D.t != null) { couriers(D.t); strikes(D.t); }
        cores(st, D.t);
        marks();
      }
      ctx.restore();
      if (st) st.c.forEach((c, i) => label(st, c, i));
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8); v.addColorStop(0, 'rgba(16,32,51,0)'); v.addColorStop(1, 'rgba(10,20,34,.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    function path(poly) { ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); }
    function district(c, i) {
      const poly = POLY[i], k = Math.min(1, Math.abs(c) / 3), side = c > 0 ? 'L' : c < 0 ? 'M' : null;
      ctx.save(); path(poly); ctx.clip();
      ctx.fillStyle = rgba(side ? mix(SLATE, mix(SLATE, COL[side], 0.35), k) : SLATE, 1); ctx.fillRect(0, 0, VW, VH);
      const lamp = side ? COL[side] : [120, 140, 170];
      for (const b of BLD[i]) {
        ctx.fillStyle = 'rgba(8,16,28,.45)'; ctx.fillRect(b.x + 3, b.y + 4, b.w, b.h);
        ctx.fillStyle = rgba(mix([34, 52, 74], lamp, 0.06 + k * 0.1), 1); ctx.fillRect(b.x, b.y, b.w, b.h);
        for (const [wx, wy, wr] of b.win) {
          const lit = wr < 0.25 + k * 0.55;
          const a = lit ? (side === 'L' ? 0.55 + 0.35 * Math.sin(now * 0.7 + wr * 50) : 0.8) : 0.12;
          ctx.fillStyle = rgba(lit ? lamp : [90, 110, 140], a); ctx.fillRect(wx, wy, 2.4, 2.4);
        }
      }
      if (side) { const [cx, cy] = CENT[i]; const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 230); g.addColorStop(0, rgba(COL[side], 0.18 * k + 0.04)); g.addColorStop(1, rgba(COL[side], 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
      ctx.restore();
      path(poly); ctx.lineWidth = 1.5 + k * 2.5; ctx.strokeStyle = side ? rgba(COL[side], 0.35 + 0.5 * k) : rgba(STREET, 0.9); ctx.stroke();
    }
    function water() {
      ctx.fillStyle = rgba(HARBOR, 1);
      ctx.beginPath(); ctx.moveTo(0, 520); ctx.bezierCurveTo(90, 560, 170, 600, 230, 640); ctx.lineTo(0, 640); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(HARBOR, 1); ctx.lineWidth = 20; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(470, -10); ctx.bezierCurveTo(440, 120, 330, 160, 345, 300); ctx.bezierCurveTo(360, 420, 300, 520, 200, 640); ctx.stroke();
      ctx.strokeStyle = rgba(STREET, 0.5); ctx.lineWidth = 1; ctx.stroke();
    }
    function streets() { ctx.save(); ctx.strokeStyle = rgba(STREET, 0.35); ctx.lineWidth = 1; for (let x = 25; x <= VW; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); } for (let y = 25; y <= VH; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); } ctx.restore(); }
    function homes() {
      // Lantern's lighthouse with a slow beam; Meridian's mast with a steady blink
      const [lx, ly] = HOME.L, [mx, my] = HOME.M;
      ctx.save();
      if (!reduced()) { const a = now * 0.6; const g = ctx.createRadialGradient(lx, ly - 30, 0, lx, ly - 30, 260); g.addColorStop(0, 'rgba(242,165,65,.28)'); g.addColorStop(1, 'rgba(242,165,65,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx, ly - 30); ctx.arc(lx, ly - 30, 260, a - 0.18, a + 0.18); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#d9cbb0'; ctx.beginPath(); ctx.moveTo(lx - 9, ly + 8); ctx.lineTo(lx - 5, ly - 26); ctx.lineTo(lx + 5, ly - 26); ctx.lineTo(lx + 9, ly + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8e3b2a'; ctx.fillRect(lx - 7, ly - 12, 14, 5);
      ctx.fillStyle = rgba(COL.L, 1); ctx.beginPath(); ctx.arc(lx, ly - 30, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = rgba(COL.M, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, my + 40); ctx.lineTo(mx, my - 8); ctx.moveTo(mx - 10, my + 40); ctx.lineTo(mx, my + 4); ctx.lineTo(mx + 10, my + 40); ctx.stroke();
      const blink = reduced() ? 1 : (Math.floor(now * 1.2) % 2 ? 1 : 0.35); ctx.fillStyle = rgba(COL.M, blink); ctx.beginPath(); ctx.arc(mx, my - 10, 5, 0, 7); ctx.fill();
      ctx.restore();
    }
    function links(st, t) {
      for (const side of SN.SIDES) {
        const list = st.cores[side].map((c, i) => ({ c, i })).filter(o => o.c.known && (o.c.alive || (anim && anim.deaths[side + o.i] != null && t != null && t - anim.deaths[side + o.i] < 0.8)));
        for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
          const A = list[a], B = list[b];
          const p1 = coreXY(side, A.i, st), p2 = coreXY(side, B.i, st);
          let grow = 1, cut = null;
          if (anim && t != null) {
            const ra = anim.reveals[side + A.i], rb = anim.reveals[side + B.i];
            const rt = Math.max(ra != null && !anim.prev.cores[side][A.i].known ? ra : 0, rb != null && !anim.prev.cores[side][B.i].known ? rb : 0);
            if (rt) grow = ease((t - rt) / 0.8);
            const da = anim.deaths[side + A.i], db = anim.deaths[side + B.i];
            const dt = Math.min(da != null ? da : 1e9, db != null ? db : 1e9);
            if (dt < 1e9 && t >= dt) cut = (t - dt) / 0.8;
          } else if (!A.c.alive || !B.c.alive) continue;
          if (grow <= 0) continue;
          const mxp = (p1[0] + p2[0]) / 2, myp = Math.min(p1[1], p2[1]) - 50;
          ctx.save(); ctx.strokeStyle = rgba(COL[side], 0.6 * (cut != null ? 1 - cut : 1)); ctx.lineWidth = side === 'L' ? 2 : 1.6;
          ctx.setLineDash(side === 'L' ? [3, 6] : [12, 5]); if (!reduced()) ctx.lineDashOffset = -now * (side === 'L' ? 14 : 26);
          if (cut != null) {
            // snapped: each half pulls back toward its own core
            const r = 1 - ease(cut);
            ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo(lerp(p1[0], mxp, r), lerp(p1[1], myp, r), lerp(p1[0], mxp, r * 0.9), lerp(p1[1], myp, r * 0.9) + cut * 30); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(p2[0], p2[1]); ctx.quadraticCurveTo(lerp(p2[0], mxp, r), lerp(p2[1], myp, r), lerp(p2[0], mxp, r * 0.9), lerp(p2[1], myp, r * 0.9) + cut * 30); ctx.stroke();
          } else {
            const N = 24; ctx.beginPath(); for (let q = 0; q <= N * grow; q++) { const f = q / N; const x = (1 - f) * (1 - f) * p1[0] + 2 * (1 - f) * f * mxp + f * f * p2[0], y = (1 - f) * (1 - f) * p1[1] + 2 * (1 - f) * f * myp + f * f * p2[1]; q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
    function cores(st, t) {
      for (const side of SN.SIDES) st.cores[side].forEach((c, i) => {
        if (!c.known) return;
        const [x, y] = coreXY(side, i, st);
        const dt = anim && t != null ? anim.deaths[side + i] : null, rv = anim && t != null ? anim.reveals[side + i] : null;
        ctx.save(); ctx.translate(x, y);
        if (rv != null && t - rv < 0.6 && !anim.prev.cores[side][i].known) { const k = ease((t - rv) / 0.6); ctx.scale(k, k); ctx.strokeStyle = rgba(COL[side], 1 - k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 40 * (1 - k) + 14, 0, 7); ctx.stroke(); }
        if (c.alive) {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28); g.addColorStop(0, rgba(COL[side], 0.5)); g.addColorStop(1, rgba(COL[side], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.fill();
          if (side === 'L') { ctx.fillStyle = rgba(COL.L, 1); ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.strokeStyle = '#fbe3bb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke(); }
          else { ctx.fillStyle = rgba(HARBOR, 1); ctx.strokeStyle = rgba(COL.M, 1); ctx.lineWidth = 2.5; hex(0, 0, 12); ctx.fill(); ctx.stroke(); ctx.fillStyle = rgba(COL.M, 1); ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill(); }
        } else if (dt != null && t - dt < 1.1) {
          const k = (t - dt) / 1.1;
          for (let q = 0; q < 8; q++) { const a = q * 0.785 + 0.3, r = 6 + ease(k) * 34; ctx.fillStyle = rgba(COL[side], 1 - k); ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r + k * k * 20); ctx.rotate(a + k * 4); ctx.fillRect(-3, -2, 6, 4); ctx.restore(); }
          ctx.strokeStyle = rgba([255, 255, 255], 1 - k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 10 + k * 50, 0, 7); ctx.stroke();
        } else {
          ctx.globalAlpha = 0.5; ctx.strokeStyle = rgba(COL[side], 0.7); ctx.lineWidth = 1.5; hex(0, 0, 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.moveTo(7, -7); ctx.lineTo(-7, 7); ctx.stroke();
        }
        ctx.restore();
      });
    }
    function hex(x, y, r) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; k ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
    function couriers(t) {
      for (const c of anim.couriers) {
        const f = (t - c.start) / c.dur; if (f < 0) continue;
        const col = COL[c.side];
        if (f >= 1) { const g = t - c.start - c.dur; if (g < 0.5) { const [x, y] = c.pts[c.pts.length - 1]; ctx.strokeStyle = rgba(c.blocked ? COL.L : col, 1 - g / 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6 + g * 50, 0, 7); ctx.stroke(); } continue; }
        const e = ease(c.blocked ? Math.min(f, 0.92) : f);
        // fading trail along the route
        ctx.save(); ctx.lineCap = 'round';
        for (let q = 0; q < 10; q++) { const a = Math.max(0, e - q * 0.025); const [x, y] = along(c.pts, a); ctx.fillStyle = rgba(col, 0.5 * (1 - q / 10)); ctx.beginPath(); ctx.arc(x, y, 4 - q * 0.3, 0, 7); ctx.fill(); }
        const [x, y] = along(c.pts, e);
        ctx.shadowColor = rgba(col, 1); ctx.shadowBlur = 12; ctx.fillStyle = c.side === 'L' ? '#fde2b5' : '#eef7ff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
        if (c.blocked && f > 0.85) { ctx.shadowBlur = 0; ctx.strokeStyle = rgba(COL.L, 1); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke(); }
        ctx.restore();
      }
    }
    function strikes(t) {
      for (const k of anim.strikes) {
        const f = (t - k.start) / k.dur; if (f < 0) continue;
        const [x0, y0] = k.from, [x1, y1] = CENT[k.d], cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 140;
        const pt = u => [(1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1];
        ctx.save();
        if (f < 1) {
          const e = ease(f);
          ctx.strokeStyle = rgba(COL[k.side], 0.85); ctx.lineWidth = 3; ctx.beginPath(); for (let q = Math.max(0, e - 0.25); q <= e; q += 0.02) { const [x, y] = pt(q); q === Math.max(0, e - 0.25) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
          const [x, y] = pt(e); ctx.shadowColor = rgba(COL[k.side], 1); ctx.shadowBlur = 20; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
        } else {
          const g = (t - k.start - k.dur) / 0.9;
          if (g < 1) { for (let q = 0; q < 3; q++) { const r = (g * 1.2 - q * 0.12) * 300; if (r > 0) { ctx.strokeStyle = rgba(COL[k.side], (1 - g) * 0.8); ctx.lineWidth = 6 - q * 1.6; ctx.beginPath(); ctx.arc(x1, y1, r, 0, 7); ctx.stroke(); } } ctx.globalAlpha = (1 - g) * 0.3; ctx.fillStyle = rgba(COL[k.side], 1); path(POLY[k.d]); ctx.fill(); }
        }
        ctx.restore();
      }
    }
    function marks() {
      const m = view.marks || {};
      for (const side of SN.SIDES) {
        if (m[side] == null) continue;
        const [cx, cy] = CENT[m[side]];
        ctx.save(); ctx.strokeStyle = rgba(COL[side], 0.95); ctx.lineWidth = 2.5; ctx.shadowColor = rgba(COL[side], 1); ctx.shadowBlur = 10;
        const r = 40 + (reduced() ? 0 : 3 * Math.sin(now * 2.5 + (side === 'L' ? 0 : 1.5)));
        if (side === 'L') { ctx.beginPath(); ctx.arc(cx - 6, cy, r, 0, 7); ctx.stroke(); }
        else { ctx.translate(cx + 6, cy); ctx.setLineDash([8, 6]); hex(0, 0, r + 4); ctx.stroke(); }
        ctx.restore();
      }
      if (m.agenda != null) { ctx.save(); ctx.strokeStyle = 'rgba(220,196,142,.6)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; path(POLY[m.agenda]); ctx.stroke(); ctx.restore(); }
    }
    function label(st, c, i) {
      const [cx, cy] = CENT[i], X = ox + cx * s, Y = oy + cy * s;
      const fs = Math.max(11, Math.min(16, 16 * s * 1.5));
      ctx.save(); ctx.font = `600 ${fs}px "Barlow Condensed", "Arial Narrow", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const name = st.names[i], tw = ctx.measureText(name).width, cw = Math.max(6, Math.min(11, fs * 0.65)), bw = Math.max(tw + 16, cw * 6 + 20), bh = fs + 16;
      ctx.fillStyle = 'rgba(16,32,51,.88)'; roundRect(X - bw / 2, Y - bh / 2 - 4, bw, bh + 4, 6); ctx.fill();
      ctx.fillStyle = '#e9eef5'; ctx.fillText(name, X, Y - 5);
      const y2 = Y + fs * 0.5;
      for (let q = -3; q <= 3; q++) {
        if (q === 0) { ctx.fillStyle = 'rgba(233,238,245,.55)'; ctx.fillRect(X - 1, y2 - 1, 2, 7); continue; }
        const x = X + q * (cw + 2) - Math.sign(q) * 1 - cw / 2;
        const side = q > 0 ? 'L' : 'M', fillv = side === 'L' ? Math.max(0, Math.min(1, c - (q - 1))) : Math.max(0, Math.min(1, -c - (-q - 1)));
        ctx.fillStyle = 'rgba(233,238,245,.12)'; ctx.fillRect(x, y2, cw, 5);
        if (fillv > 0) { ctx.fillStyle = rgba(COL[side], 1); const w = cw * fillv; ctx.fillRect(side === 'L' ? x : x + cw - w, y2, w, 5); }
        if (Math.abs(q) === 3) { ctx.strokeStyle = rgba(COL[side], 0.6); ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y2 - 1.5, cw + 1, 8); }
      }
      ctx.restore();
    }
    function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function hit(px, py) { const x = (px - ox) / s, y = (py - oy) / s; return POLY.findIndex(p => inside([x, y], p)); }
    canvas.addEventListener('click', e => { const r = canvas.getBoundingClientRect(); const i = hit(e.clientX - r.left, e.clientY - r.top); if (i >= 0 && hooks && hooks.onDistrict) hooks.onDistrict(i); });
    root.addEventListener('resize', resize);
    resize(); requestAnimationFrame(frame);
    return { set, transition, resize, get busy() { return !!anim; } };
  }
  root.SNMap = { Map, VW, VH };
})(typeof window !== 'undefined' ? window : globalThis);
