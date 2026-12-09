/* Legions of Rome: the Olympic events (Andy, Dec 7, 2026; DESIGN.md "The Olympics"). Four short games of real skill,
 * drawn on a 2D canvas in a colosseum, all art made here in code. The rules (who enters, medals, prizes) are in
 * engine.js; this file only plays a Caesar's events and hands back his throws: LROly.run({ events: [{ ev, n, plus, lv }],
 * name, color, onDone(scores) }) where scores is { i: [x], c: [x], k: [x], g: [x] }: one throw per event (Andy, Dec 7,
 * 2026: no more tries). n units sent; plus is the % that extra units add (+10% each extra, at most +30%), lv a general's
 * level bonus %; the engine adds them when the scores are revealed.
 *   i  Javelin: stop the power bar, then the angle bar. Longest throw wins (metres).
 *   c  Chariot race: steer between three lanes to dodge, whip when the whip ring is green. Fastest time wins (seconds).
 *   k  Target shoot: set the catapult's angle and power, allowing for the wind shown. Closest to the bullseye wins.
 *   g  Archery: a moving target and a swaying aim; release at the right moment, 3 arrows a round. Highest score wins.
 * Each event: a 3-second how-to card, a free practice try that doesn't count (it can be skipped), the one scored throw,
 * and a result screen. Phones: big buttons, tap, hold, swipe and drag. Computers: click, Space and the arrow keys.
 * Fair on a slow phone: every bar and target moves by the clock (performance.now), presses are judged at the moment of
 * the press, and the race runs in fixed 1/120 s steps of game time, so the frame rate never changes a score. */
(function (root) {
  'use strict';
  const doc = root.document;
  const Snd = () => root.LRSound || null;
  const now = () => (root.performance ? performance.now() : Date.now()) / 1000;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const tri = x => { const m = ((x % 2) + 2) % 2; return m < 1 ? m : 2 - m; }; // 0 → 1 → 0 every 2 units
  const r1 = x => Math.round(x * 100) / 100; // olyPrecision (Andy, Dec 7, later): every score to the hundredth
  const EV = {
    i: { name: 'Javelin', icon: '🎯', unit: 'm', hi: true, troop: 'infantry', fmt: x => x.toFixed(2) + ' m',
      howto: ['Tap to stop the <b>power</b> bar as high as you can.', 'Tap again to stop the <b>angle</b> near the gold mark (40°).', 'The longest throw wins.'] },
    c: { name: 'Chariot race', icon: '🐎', unit: 's', hi: false, troop: 'cavalry', fmt: x => x.toFixed(2) + ' s',
      howto: ['Steer between the three lanes to miss the rocks: <b>swipe</b>, the ◀ ▶ buttons or the arrow keys.', '<b>Whip</b> when the ring turns green for a burst of speed. Too early or late, the horses stumble.', 'The fastest time wins.'] },
    k: { name: 'Target shoot', icon: '🪨', unit: 'm', hi: false, troop: 'catapults', fmt: x => x.toFixed(2) + ' m off',
      howto: ['Set the <b>angle</b> and the <b>power</b>: drag on the field, or use the buttons or arrow keys.', 'Watch the <b>wind</b> flag: it carries the stone.', 'Fire! Closest to the bullseye wins.'] },
    g: { name: 'Archery', icon: '🏹', unit: 'pts', hi: true, troop: 'generals', fmt: x => x.toFixed(2) + ' points',
      howto: ['The target slides and your aim sways.', 'Tap to loose an arrow when the aim sits on the gold. The target keeps moving while the arrow flies.', '3 arrows in your round; the highest score wins.'] }
  };

  // ---------- styles (kept here so the event screens travel as one file) ----------
  function css() {
    if (doc.getElementById('olyCss')) return;
    const s = doc.createElement('style'); s.id = 'olyCss';
    s.textContent = `
.olyStage{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#1a0f0a;color:#f6ecd6;font:500 16px/1.3 'Alegreya Sans',system-ui,sans-serif;height:100vh;height:var(--appH,100dvh);overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.olyHead{display:flex;align-items:center;gap:10px;padding:calc(6px + env(safe-area-inset-top,0px)) 12px 6px;background:linear-gradient(180deg,#f3ead8,#ddcfb2);color:#2a1a12;border-bottom:3px solid #d8b04a;flex:none}
.olyHead .evn{font:800 18px Cinzel,Georgia,serif;letter-spacing:.03em;white-space:nowrap}
.olyHead .tr{font:700 14px Cinzel,Georgia,serif;color:#6b4a1a;white-space:nowrap}
.olyHead .bs{margin-left:auto;font-weight:800;white-space:nowrap}
.olyBox{position:relative;flex:1 1 auto;min-height:0}
.olyBox canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.olyCtl{flex:none;display:flex;gap:8px;justify-content:center;align-items:stretch;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));background:linear-gradient(180deg,#3a251a,#24160f);border-top:2px solid rgba(216,176,74,.5);flex-wrap:nowrap}
.olyCtl button{-webkit-tap-highlight-color:transparent;min-height:56px;min-width:56px;border:0;border-radius:10px;font:800 17px Cinzel,Georgia,serif;letter-spacing:.04em;color:#f6ecd6;background:linear-gradient(180deg,#4f3626,#3a2518);box-shadow:inset 0 0 0 1px rgba(216,176,74,.4),0 3px 0 rgba(0,0,0,.5);padding:6px 12px;touch-action:none}
.olyCtl button.go{background:linear-gradient(180deg,#f2d16b,#c99a32);color:#2a1a0a;box-shadow:0 3px 0 #7a5a1a;flex:1 1 auto;max-width:340px}
.olyCtl button.on{filter:brightness(1.35)}
.olyCtl .grp{display:flex;gap:6px;align-items:center}
.olyCtl .grp small{font:700 12px Cinzel,Georgia,serif;color:#c9b48e;text-align:center;min-width:46px}
.olyKeys{flex:none;text-align:center;font:600 13px 'Alegreya Sans',sans-serif;color:#c9b48e;padding:0 8px 6px;background:#24160f}
@media (pointer:coarse){.olyKeys{display:none}}
.olyCard{position:absolute;inset:0;display:grid;place-items:center;padding:14px;background:rgba(18,10,6,.55)}
.olyCard.hidden{display:none}
.olyCard .in{width:min(460px,100%);max-height:100%;overflow:auto;background:linear-gradient(180deg,rgba(58,37,26,.97),rgba(36,22,15,.97));border:2px solid #d8b04a;border-radius:14px;padding:16px 18px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.6)}
.olyCard h2{margin:0 0 6px;font:800 24px Cinzel,Georgia,serif;color:#f2d16b}
.olyCard ol{text-align:left;margin:8px 0 10px;padding-left:22px}
.olyCard li{margin:5px 0}
.olyCard .bar{height:8px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden;margin:10px 0 4px}
.olyCard .bar i{display:block;height:100%;width:0;background:#f2d16b}
.olyCard .big{font:900 34px Cinzel,Georgia,serif;color:#f2d16b;margin:6px 0}
.olyCard table{width:100%;border-collapse:collapse;margin:6px 0 10px}
.olyCard td{padding:5px 6px;border-bottom:1px solid rgba(216,176,74,.25)}
.olyCard .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}
.olyCard button{min-height:48px;border:0;border-radius:10px;padding:8px 18px;font:800 16px Cinzel,Georgia,serif;color:#2a1a0a;background:linear-gradient(180deg,#f2d16b,#c99a32);box-shadow:0 3px 0 #7a5a1a}
.olyCard button.sec{background:linear-gradient(180deg,#4f3626,#3a2518);color:#f6ecd6;box-shadow:inset 0 0 0 1px rgba(216,176,74,.4)}
.olyCard .mut{color:#c9b48e;font-size:14px}
@media (max-width:600px){.olyCtl.two{flex-wrap:wrap;row-gap:8px}.olyCtl.two button.go{order:-1;flex:1 1 100%;max-width:none;min-height:50px}.olyCtl.two .grp{flex:1 1 0;justify-content:center}}
@media (max-height:500px) and (max-width:600px){.olyCtl.two button.go{min-height:44px}}
@media (max-height:500px){.olyCtl button{min-height:46px}.olyHead{padding-top:4px;padding-bottom:4px}.olyCard .in{padding:10px 14px}.olyCard h2{font-size:19px}.olyKeys{display:none}}
`;
    doc.head.appendChild(s);
  }

  // ---------- the colosseum, drawn once per size into its own canvas ----------
  function colosseum(w, h, opts) {
    const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const horizon = Math.round(h * (opts.horizon || 0.42));
    // sky and the awning (velarium)
    const sky = g.createLinearGradient(0, 0, 0, horizon); sky.addColorStop(0, '#6fa3cf'); sky.addColorStop(1, '#f3d9a6'); g.fillStyle = sky; g.fillRect(0, 0, w, horizon);
    const tiers = 3, top = Math.round(horizon * 0.18), th = (horizon - top) / tiers;
    // the stone wall, three tiers of arches
    for (let t = 0; t < tiers; t++) {
      const y = top + t * th, shade = 196 - t * 18;
      g.fillStyle = `rgb(${shade + 20},${shade},${shade - 40})`; g.fillRect(0, y, w, th);
      g.fillStyle = 'rgba(80,50,30,.35)'; g.fillRect(0, y + th - 3, w, 3);
      const aw = Math.max(18, th * 0.75), n = Math.ceil(w / aw) + 1;
      for (let i = 0; i < n; i++) {
        const x = i * aw + (t % 2) * aw / 2, ah = th * 0.62, ax = x + aw * 0.2, axw = aw * 0.6;
        g.fillStyle = '#4a2e1c'; g.beginPath(); g.moveTo(ax, y + th - 3); g.lineTo(ax, y + th - ah + axw / 2); g.arc(ax + axw / 2, y + th - ah + axw / 2, axw / 2, Math.PI, 0); g.lineTo(ax + axw, y + th - 3); g.fill();
        // the crowd in the arches: heads in many colours
        const cols = ['#b8262e', '#2f63b8', '#d39b1e', '#2f8a4c', '#7b3fa0', '#f3ead8', '#8a5a2b'];
        for (let k = 0; k < 3; k++) { g.fillStyle = cols[(i * 3 + k + t * 5) % cols.length]; g.beginPath(); g.arc(ax + axw * (0.22 + k * 0.28), y + th - ah * 0.42 + (k % 2) * 3, Math.max(2, axw * 0.12), 0, 7); g.fill(); g.fillStyle = '#e8c49a'; g.beginPath(); g.arc(ax + axw * (0.22 + k * 0.28), y + th - ah * 0.62 + (k % 2) * 3, Math.max(1.5, axw * 0.08), 0, 7); g.fill(); }
      }
    }
    // the cornice and banners in the Caesars' colours
    g.fillStyle = '#d9ccb0'; g.fillRect(0, top - 6, w, 8);
    const bc = ['#7b3fa0', '#b8262e', '#d39b1e', '#2f63b8', '#2f8a4c', '#8a5a2b'];
    for (let i = 0, n = Math.max(4, Math.floor(w / 110)); i < n; i++) {
      const x = (i + 0.5) * w / n; g.fillStyle = '#6b4a1a'; g.fillRect(x - 1, 2, 2, top);
      g.fillStyle = bc[i % bc.length]; g.beginPath(); g.moveTo(x + 1, 6); g.lineTo(x + 26, 6); g.lineTo(x + 26, top - 10); g.lineTo(x + 13, top - 18); g.lineTo(x + 1, top - 10); g.fill();
      g.fillStyle = '#f2d16b'; g.beginPath(); g.arc(x + 13.5, top * 0.45, 4, 0, 7); g.fill();
    }
    // the podium wall and the sand
    g.fillStyle = '#8c6a48'; g.fillRect(0, horizon - 8, w, 10);
    g.fillStyle = '#d8b04a'; g.fillRect(0, horizon - 9, w, 2);
    const sand = g.createLinearGradient(0, horizon, 0, h); sand.addColorStop(0, '#e2c48e'); sand.addColorStop(1, '#c9a46a'); g.fillStyle = sand; g.fillRect(0, horizon, w, h - horizon);
    // raked sand: soft stripes
    g.strokeStyle = 'rgba(150,110,60,.18)'; g.lineWidth = 1;
    for (let y = horizon + 8; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 30) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2); g.stroke(); }
    return c;
  }

  // ---------- small drawing kit ----------
  function txt(g, s, x, y, size, col, align, font) { g.font = `${font || 800} ${size}px Cinzel, Georgia, serif`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; if (font !== 700) { g.lineJoin = 'round'; g.lineWidth = Math.max(3, size / 5); g.strokeStyle = 'rgba(30,18,10,.85)'; g.strokeText(s, x, y); } g.fillStyle = col || '#f6ecd6'; g.fillText(s, x, y); }
  function plate(g, x, y, w, h) { rr(g, x, y, w, h, 8); g.fillStyle = 'rgba(30,18,10,.6)'; g.fill(); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function meter(g, x, y, w, h, v, label, zone) { // a vertical bar from the bottom, v 0..1; zone [a, b] in gold
    rr(g, x, y, w, h, 6); g.fillStyle = 'rgba(20,12,8,.7)'; g.fill(); g.strokeStyle = '#d8b04a'; g.lineWidth = 2; g.stroke();
    if (zone) { g.fillStyle = 'rgba(242,209,107,.35)'; g.fillRect(x + 3, y + h - zone[1] * h, w - 6, (zone[1] - zone[0]) * h); }
    const gr = g.createLinearGradient(0, y + h, 0, y); gr.addColorStop(0, '#2f8a4c'); gr.addColorStop(0.6, '#d39b1e'); gr.addColorStop(1, '#b8262e');
    g.fillStyle = gr; g.fillRect(x + 4, y + h - 4 - v * (h - 8), w - 8, v * (h - 8));
    txt(g, label, x + w / 2, y + h + 14, 13, '#f6ecd6');
  }
  function soldier(g, x, y, s, col, pose) { // a legionary seen from the side, facing right
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#7a4a2a'; g.fillRect(-4, -18, 3, 18); g.fillRect(2, -18, 3, 18); // legs
    g.fillStyle = col; g.fillRect(-7, -40, 14, 24); // tunic
    g.fillStyle = '#b9b2a2'; g.fillRect(-7, -38, 14, 9); // armour
    g.fillStyle = '#e8c49a'; g.beginPath(); g.arc(0, -47, 6, 0, 7); g.fill(); // head
    g.fillStyle = '#c0a050'; g.beginPath(); g.arc(0, -49, 6.5, Math.PI, 0); g.fill(); g.fillStyle = '#b8262e'; g.fillRect(-1.5, -61, 3, 8); // helmet and crest
    if (pose === 'throw') { g.strokeStyle = '#e8c49a'; g.lineWidth = 3; g.beginPath(); g.moveTo(2, -36); g.lineTo(-10, -52); g.stroke(); }
    if (pose === 'bow') { g.strokeStyle = '#6b4a1a'; g.lineWidth = 2.5; g.beginPath(); g.arc(10, -38, 13, -1.2, 1.2); g.stroke(); g.strokeStyle = '#e8c49a'; g.lineWidth = 3; g.beginPath(); g.moveTo(2, -36); g.lineTo(12, -38); g.stroke(); }
    g.restore();
  }

  // ===================== the events =====================
  // Each event: start(t), press(t) (tap, click, Space), key(k, t) for arrows, drag(dx, dy) on the field, update(t)
  // (returns a score when the try is over), draw(g, w, h, t), and the buttons it wants.
  function javelin() {
    const POW = 0.62, ANG = 0.8; // seconds for the bar to go from bottom to top
    let ph = 'power', t0 = 0, t1 = 0, t2 = 0, p = 0, a = 0, dist = 0;
    return {
      buttons: [{ id: 'press', label: 'Stop the bar', go: true }], keys: 'Space or click: stop the bar',
      start(t) { ph = 'power'; t0 = t; },
      press(t) {
        if (ph === 'power') { p = tri((t - t0) / POW); ph = 'angle'; t1 = t; Snd() && Snd().click(); }
        else if (ph === 'angle') {
          a = 10 + 70 * tri((t - t1) / ANG); ph = 'fly'; t2 = t;
          const f = Math.max(0, Math.cos((a - 40) / 50 * Math.PI / 2)); dist = clamp(97 * Math.pow(p, 1.3) * f, 0, 100);
          Snd() && Snd().volley();
        }
      },
      label() { return ph === 'power' ? 'Stop the power' : ph === 'angle' ? 'Stop the angle' : '…'; },
      update(t) { return ph === 'fly' && t - t2 > 2.1 ? r1(dist) : null; },
      draw(g, w, h, t) {
        const S = clamp(Math.min(w, h) / 300, 1, 1.7), x0 = Math.max(w * 0.1, 34 * S), ground = h * 0.86, scale = (w - x0 - 30) / 100; // metres to pixels
        // distance markers on the sand
        for (let m = 10; m <= 100; m += 10) { const x = x0 + m * scale; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x - 1, ground - 2, 2, 10); if (m % 20 === 0 || w > 600) txt(g, m + ' m', x, ground + 20, 12, '#4a3022', 'center', 700); }
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x0 + 6, ground - 30, 3, 38); // the foul line
        const pv = ph === 'power' ? tri((t - t0) / POW) : p, av = ph === 'angle' ? 10 + 70 * tri((t - t1) / ANG) : ph === 'fly' ? a : 40;
        soldier(g, x0 - 12 * S, ground, S, '#b8262e', ph === 'fly' ? null : 'throw');
        // the power bar, across the top of the sand
        const bw = Math.min(w * 0.7, 440), bx = (w - bw) / 2, byy = h * 0.5, bh = 26;
        rr(g, bx, byy, bw, bh, 8); g.fillStyle = 'rgba(20,12,8,.72)'; g.fill(); g.strokeStyle = '#d8b04a'; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(242,209,107,.35)'; g.fillRect(bx + bw * 0.9, byy + 3, bw * 0.1 - 3, bh - 6);
        const grd = g.createLinearGradient(bx, 0, bx + bw, 0); grd.addColorStop(0, '#2f8a4c'); grd.addColorStop(0.6, '#d39b1e'); grd.addColorStop(1, '#b8262e');
        g.fillStyle = grd; g.fillRect(bx + 4, byy + 4, (bw - 8) * pv, bh - 8);
        txt(g, ph === 'power' ? 'Power: tap to stop!' : `Power ${Math.round(p * 100)}%`, w / 2, byy - 16, 15, ph === 'power' ? '#f2d16b' : '#f6ecd6');
        if (ph !== 'fly') { // the javelin in the hand, at the angle, with the dial around the hand: gold is 32 to 48 degrees
          const rad = av * Math.PI / 180, L = 46 * S, hx = x0 - 14 * S, hy = ground - 54 * S, R = 58 * S;
          g.fillStyle = 'rgba(20,12,8,.3)'; g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, R, -80 * Math.PI / 180, -10 * Math.PI / 180); g.closePath(); g.fill();
          g.fillStyle = 'rgba(242,209,107,.75)'; g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, R, -48 * Math.PI / 180, -32 * Math.PI / 180); g.closePath(); g.fill();
          g.strokeStyle = '#6b4a1a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(hx - Math.cos(rad) * L * 0.35, hy + Math.sin(rad) * L * 0.35); g.lineTo(hx + Math.cos(rad) * L, hy - Math.sin(rad) * L); g.stroke();
          g.fillStyle = '#c0c0c0'; g.beginPath(); g.arc(hx + Math.cos(rad) * L, hy - Math.sin(rad) * L, 3, 0, 7); g.fill();
          if (ph === 'angle') txt(g, `Angle ${Math.round(av)}°: tap!`, hx + R * 0.9, hy - R - 8, 15, '#f2d16b', 'left');
        } else { // the flight: a parabola to the landing point over 1.6 s
          const k = clamp((t - t2) / 1.6, 0, 1), X = x0 + dist * scale * k, peak = (dist * scale) * Math.tan(a * Math.PI / 180) / 4;
          const sy = Math.min(1, (h * 0.5) / Math.max(1, peak)), Y = ground - 40 - 4 * peak * sy * k * (1 - k);
          const slope = Math.atan2(-(4 * peak * sy * (1 - 2 * k)), dist * scale);
          g.save(); g.translate(X, Y); g.rotate(slope); g.strokeStyle = '#6b4a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-24, 0); g.lineTo(18, 0); g.stroke(); g.fillStyle = '#c0c0c0'; g.beginPath(); g.moveTo(18, -3); g.lineTo(26, 0); g.lineTo(18, 3); g.fill(); g.restore();
          if (k >= 1) txt(g, r1(dist).toFixed(2) + ' m', clamp(X, 70, w - 70), ground - 70, 26, '#f2d16b');
        }
      }
    };
  }

  function chariot(color) {
    const LEN = 260, STEP = 1 / 120, CYCLE = 0.9, GREEN = [0.62, 0.92]; // the whip ring is green for the last 30% of each turn
    let st, acc = 0, last = 0, started = false;
    const reset = () => {
      const obs = []; let d = 34; while (d < LEN - 15) { obs.push({ d, lane: Math.floor(Math.random() * 3) }); d += 22 + Math.random() * 14; }
      st = { x: 0, lane: 1, lx: 1, sp: 20, boost: 0, slow: 0, time: 0, obs, hit: 0, flash: 0, msg: '', msgT: 0, countdown: 2.2, done: false };
    };
    reset();
    const ringPos = time => (time % CYCLE) / CYCLE;
    const step = () => {
      if (st.countdown > 0) { st.countdown -= STEP; return; }
      st.time += STEP;
      const target = st.slow > 0 ? 9 : st.boost > 0 ? 31 : 20;
      st.sp += (target - st.sp) * Math.min(1, STEP * 6);
      st.x += st.sp * STEP; st.boost = Math.max(0, st.boost - STEP); st.slow = Math.max(0, st.slow - STEP); st.msgT = Math.max(0, st.msgT - STEP);
      st.lx += (st.lane - st.lx) * Math.min(1, STEP * 12);
      for (const o of st.obs) if (!o.passed && st.x >= o.d) { o.passed = true; if (Math.abs(st.lx - o.lane) < 0.55) { st.slow = 0.8; st.hit++; st.msg = 'Crash!'; st.msgT = 0.8; Snd() && Snd().impact(); } }
      if (st.x >= LEN) st.done = true;
    };
    return {
      buttons: [{ id: 'left', label: '◀' }, { id: 'press', label: 'Whip!', go: true }, { id: 'right', label: '▶' }], keys: 'Left and right arrows: steer · Space: whip',
      start(t) { reset(); last = t; acc = 0; started = true; },
      press() {
        if (!st || st.countdown > 0 || st.done) return;
        const r = ringPos(st.time);
        if (r >= GREEN[0] && r <= GREEN[1]) { st.boost = 0.75; st.msg = 'Good whip!'; st.msgT = 0.5; Snd() && Snd().charge(); }
        else { st.slow = Math.max(st.slow, 0.25); st.msg = 'Too soon!'; st.msgT = 0.5; Snd() && Snd().bad(); }
      },
      key(k) { if (!st || st.done) return; if (k === 'left') st.lane = Math.max(0, st.lane - 1); if (k === 'right') st.lane = Math.min(2, st.lane + 1); },
      swipe(dx) { this.key(dx < 0 ? 'left' : 'right'); },
      update(t) {
        if (!started) return null;
        acc += Math.min(0.25, Math.max(0, t - last)); last = t; // a long pause (the tab in the background) is not race time
        while (acc >= STEP && !st.done) { step(); acc -= STEP; }
        return st.done && !st.end ? ((st.end = t), null) : st.done && t - st.end > 1.2 ? r1(st.time) : null;
      },
      draw(g, w, h) {
        // the track seen from above, scrolling toward you: three lanes of sand between the spina and the wall
        const lw = Math.min(w * 0.22, h * 0.32), tx = w / 2 - lw * 1.5, by = h * 0.8, ppm = h / 60; // pixels a metre
        g.fillStyle = '#c9a46a'; g.fillRect(tx - 20, 0, lw * 3 + 40, h);
        g.fillStyle = '#8c6a48'; g.fillRect(tx - 26, 0, 8, h); g.fillRect(tx + lw * 3 + 18, 0, 8, h);
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.setLineDash([16, 16]); g.lineDashOffset = (st.x * ppm) % 32;
        for (let l = 1; l < 3; l++) { g.beginPath(); g.moveTo(tx + l * lw, 0); g.lineTo(tx + l * lw, h); g.stroke(); }
        g.setLineDash([]);
        // the finish line
        const fy = by - (LEN - st.x) * ppm; if (fy > -20 && fy < h) { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#fff' : '#222'; g.fillRect(tx + i * lw * 3 / 12, fy - 6, lw * 3 / 12, 12); } }
        // rocks and broken wheels
        for (const o of st.obs) { const y = by - (o.d - st.x) * ppm; if (y < -30 || y > h + 30) continue; const x = tx + (o.lane + 0.5) * lw; g.fillStyle = '#6e6a62'; g.beginPath(); g.ellipse(x, y, lw * 0.26, lw * 0.16, 0, 0, 7); g.fill(); g.fillStyle = '#8f8a80'; g.beginPath(); g.ellipse(x - lw * 0.06, y - lw * 0.04, lw * 0.12, lw * 0.07, 0, 0, 7); g.fill(); }
        // the chariot: two horses and the car, in your colour
        const cx = tx + (st.lx + 0.5) * lw, s = lw / 90;
        g.save(); g.translate(cx, by); g.scale(s, s);
        for (const hx of [-14, 14]) { g.fillStyle = '#5a3a22'; g.beginPath(); g.ellipse(hx, -46, 9, 22, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx, -72, 5, 9, 0, 0, 7); g.fill(); }
        g.strokeStyle = '#3a2518'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, -60); g.stroke();
        g.fillStyle = color || '#b8262e'; rr(g, -20, -22, 40, 30, 8); g.fill(); g.fillStyle = '#d8b04a'; g.fillRect(-26, -6, 6, 20); g.fillRect(20, -6, 6, 20);
        g.fillStyle = '#e8c49a'; g.beginPath(); g.arc(0, -8, 7, 0, 7); g.fill();
        g.restore();
        // the whip ring
        const R = Math.min(48, h * 0.09, w * 0.09), rx = w - R - 18, ry = R + 18, rp = ringPos(st.time), green = rp >= GREEN[0] && rp <= GREEN[1];
        g.lineWidth = 9; g.strokeStyle = 'rgba(20,12,8,.7)'; g.beginPath(); g.arc(rx, ry, R, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(47,138,76,.9)'; g.beginPath(); g.arc(rx, ry, R, -Math.PI / 2 + GREEN[0] * 2 * Math.PI, -Math.PI / 2 + GREEN[1] * 2 * Math.PI); g.stroke();
        g.strokeStyle = green ? '#7dff9a' : '#f6ecd6'; g.lineWidth = 4; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(-Math.PI / 2 + rp * 2 * Math.PI) * R, ry + Math.sin(-Math.PI / 2 + rp * 2 * Math.PI) * R); g.stroke();
        txt(g, green ? 'WHIP!' : 'whip', rx, ry + R + 16, 14, green ? '#7dff9a' : '#c9b48e');
        // the clock, distance and messages
        txt(g, st.time.toFixed(2) + ' s', 18 + 50, 30, 24, '#f2d16b');
        txt(g, Math.max(0, Math.round(LEN - st.x)) + ' m to go', 18 + 50, 58, 13, '#f6ecd6');
        if (st.countdown > 0) txt(g, st.countdown > 1.5 ? 'Ready…' : st.countdown > 0.6 ? 'Steady…' : 'Go!', w / 2, h * 0.38, 40, '#f2d16b');
        if (st.msgT > 0) txt(g, st.msg, cx, by - 110 * s, 20, st.msg === 'Good whip!' ? '#7dff9a' : '#ffb4a0');
        if (st.done) txt(g, st.time.toFixed(2) + ' s', w / 2, h * 0.4, 36, '#f2d16b');
      }
    };
  }

  function catapult() {
    const G = 9.8, AIM = 12; // seconds to aim before it fires itself
    let ph = 'aim', ang = 45, pow = 70, wind = 0, D = 150, t0 = 0, tf = 0, land = 0, miss = 0, hold = null;
    const vOf = () => pow / 100 * 50;
    const flight = () => { const v = vOf(), r = ang * Math.PI / 180, T = 2 * v * Math.sin(r) / G; return { T, x: v * v * Math.sin(2 * r) / G + wind * T * 0.8 }; };
    return {
      buttons: [{ grp: 'Angle', items: [{ id: 'down', label: '▼', hold: true }, { id: 'up', label: '▲', hold: true }] }, { id: 'press', label: 'Fire!', go: true }, { grp: 'Power', items: [{ id: 'left', label: '−', hold: true }, { id: 'right', label: '+', hold: true }] }],
      keys: 'Up and down: angle · Left and right: power · drag on the field · Space: fire',
      start(t) { ph = 'aim'; t0 = t; ang = 45; pow = 70; wind = Math.round((Math.random() * 12 - 6) * 2) / 2; D = Math.round(110 + Math.random() * 100); },
      key(k) { if (ph !== 'aim') return; if (k === 'up') ang = clamp(ang + 1, 15, 75); if (k === 'down') ang = clamp(ang - 1, 15, 75); if (k === 'right') pow = clamp(pow + 1, 30, 100); if (k === 'left') pow = clamp(pow - 1, 30, 100); },
      drag(dx, dy) { if (ph !== 'aim') return; ang = clamp(ang - dy * 0.15, 15, 75); pow = clamp(pow + dx * 0.15, 30, 100); },
      press(t) { if (ph !== 'aim') return; ph = 'fly'; tf = t; const f = flight(); land = f.x; miss = clamp(Math.abs(land - D), 0, 99); Snd() && Snd().thump(); },
      label() { return ph === 'aim' ? 'Fire!' : '…'; },
      update(t) {
        if (ph === 'aim' && t - t0 > AIM) this.press(t);
        if (ph === 'fly' && t - tf > 2.6 && !this.hitDone) { this.hitDone = true; Snd() && (miss < 6 ? Snd().cheer() : Snd().impact()); }
        if (ph === 'fly' && t - tf > 3.4) { this.hitDone = false; return r1(miss); }
        return null;
      },
      draw(g, w, h, t) {
        const s = clamp(Math.min(w, h) / 320, 0.9, 1.6), ground = h * 0.84, x0 = Math.max(w * 0.08, 30 * s), scale = (w - x0 - 24) / 260;
        // the target: rings on the sand
        const tx = x0 + D * scale;
        for (let i = 5; i >= 1; i--) { g.fillStyle = i % 2 ? '#b8262e' : '#f3ead8'; g.beginPath(); g.ellipse(tx, ground, i * 5 * scale + 4, (i * 5 * scale + 4) * 0.28, 0, 0, 7); g.fill(); }
        const ry = (25 * scale + 4) * 0.28;
        g.fillStyle = '#f2d16b'; g.beginPath(); g.ellipse(tx, ground, 5, 2, 0, 0, 7); g.fill();
        txt(g, `target at ${D} m`, tx, ground + ry + 14, 13, '#4a3022', 'center', 700);
        // the catapult
        const rad = ang * Math.PI / 180;
        g.save(); g.translate(x0, ground); g.scale(s, s);
        g.fillStyle = '#6b4a1a'; g.fillRect(-26, -12, 52, 10); g.fillStyle = '#3a2518'; g.beginPath(); g.arc(-18, -2, 7, 0, 7); g.arc(18, -2, 7, 0, 7); g.fill();
        g.fillStyle = '#8a5a2b'; g.fillRect(-4, -30, 8, 20);
        const armA = ph === 'aim' ? rad : Math.max(-0.2, rad - (t - tf) * 6);
        g.strokeStyle = '#8a5a2b'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -26); g.lineTo(-Math.cos(armA) * 40, -26 - Math.sin(armA) * 40); g.stroke();
        if (ph === 'aim') { g.fillStyle = '#777'; g.beginPath(); g.arc(-Math.cos(armA) * 40, -26 - Math.sin(armA) * 40, 6, 0, 7); g.fill(); }
        g.restore();
        // the aim line (direction only, not where it lands)
        if (ph === 'aim') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(x0, ground - 30 * s); g.lineTo(x0 + Math.cos(rad) * 90 * (0.4 + pow / 100), ground - 30 * s - Math.sin(rad) * 90 * (0.4 + pow / 100)); g.stroke(); g.setLineDash([]); }
        // the stone in flight
        if (ph === 'fly') {
          const k = clamp((t - tf) / 2.6, 0, 1), f = flight(), v = vOf(), T = f.T * k, X = v * Math.cos(rad) * T + wind * T * T / Math.max(0.01, f.T) * 0.8, Y = v * Math.sin(rad) * T - G * T * T / 2;
          const yScale = Math.min(scale, (ground - h * 0.08) / Math.max(1, (v * v * Math.sin(rad) ** 2) / (2 * G)));
          const sx = x0 + X * scale, sy = ground - 30 * s - Y * yScale;
          g.fillStyle = '#555'; g.beginPath(); g.arc(sx, Math.min(ground, sy), 6, 0, 7); g.fill();
          if (k >= 1) { txt(g, miss < 0.5 ? 'Bullseye!' : r1(miss).toFixed(2) + ' m off', clamp(sx, 80, w - 80), ground - 60, 24, miss < 6 ? '#7dff9a' : '#f2d16b'); g.fillStyle = 'rgba(60,40,20,.5)'; g.beginPath(); g.ellipse(x0 + land * scale, ground, 12, 4, 0, 0, 7); g.fill(); }
        }
        // the wind flag
        const fx = w * 0.5, fy = h * 0.47; g.fillStyle = '#6b4a1a'; g.fillRect(fx - 2, fy, 4, 60);
        const wl = Math.abs(wind) * 9 + 6, dir = wind >= 0 ? 1 : -1, wav = Math.sin(t * 8) * 4;
        g.fillStyle = '#b8262e'; g.beginPath(); g.moveTo(fx, fy + 2); g.lineTo(fx + dir * wl, fy + 8 + wav); g.lineTo(fx, fy + 20); g.fill();
        txt(g, wind === 0 ? 'No wind' : `Wind ${Math.abs(wind)} ${wind > 0 ? '→ with you' : '← against you'}`, fx, fy + 76, 15, '#f6ecd6');
        // angle, power and the clock
        plate(g, 8, h * 0.45, 132, 62); txt(g, `Angle ${Math.round(ang)}°`, 18, h * 0.45 + 18, 18, '#f2d16b', 'left'); txt(g, `Power ${Math.round(pow)}%`, 18, h * 0.45 + 44, 18, '#f2d16b', 'left');
        if (ph === 'aim') { plate(g, w - 78, h * 0.45, 70, 34); txt(g, `${Math.max(0, Math.ceil(AIM - (t - t0)))} s`, w - 18, h * 0.45 + 17, 18, '#f6ecd6', 'right'); }
      }
    };
  }

  function archery() {
    const FLY = 0.35, SHOT = 5; // the arrow's flight; seconds before an arrow looses itself
    let arrows = [], tA = 0, t0 = 0, total = 0, fin = 0;
    const tgt = t => 0.36 * Math.sin(2 * Math.PI * (t - t0) / 2.4); // the target's centre, in target widths from the middle
    const aim = t => ({ x: 0.05 * Math.sin(2 * Math.PI * (t - t0) / 0.9 + 1), y: 0.05 * Math.cos(2 * Math.PI * (t - t0) / 1.3) });
    return {
      buttons: [{ id: 'press', label: 'Loose!', go: true }], keys: 'Space or click: loose an arrow',
      start(t) { arrows = []; tA = t; t0 = t; total = 0; fin = 0; },
      press(t) {
        if (arrows.length >= 3 || (arrows.length && t - arrows[arrows.length - 1].t < FLY)) return;
        const a = aim(t), dx = a.x - tgt(t + FLY), dy = a.y, r = Math.hypot(dx, dy), ring = Math.max(0, r1(10 - r / 0.025)); // to the hundredth: the closer to the gold, the more
        arrows.push({ t, dx, dy, ring }); total = r1(total + ring); tA = t; Snd() && Snd().volley();
        if (arrows.length === 3) fin = t;
      },
      label() { return `Loose! (${3 - arrows.length} left)`; },
      update(t) { if (arrows.length < 3 && t - tA > SHOT) this.press(t); return fin && t - fin > 1.4 ? total : null; },
      draw(g, w, h, t) {
        const tw = Math.min(w * 0.3, h * 0.42), cy = h * 0.5, cx = w / 2 + tgt(t) * tw * 2;
        // the target on its stand
        g.fillStyle = '#6b4a1a'; g.fillRect(cx - 4, cy, 8, h * 0.4);
        for (let i = 10; i >= 1; i--) { g.fillStyle = i <= 2 ? '#f2d16b' : i <= 4 ? '#b8262e' : i <= 6 ? '#2f63b8' : i <= 8 ? '#222' : '#f3ead8'; g.beginPath(); g.arc(cx, cy, i * tw * 0.05, 0, 7); g.fill(); }
        // arrows already in it, where they struck (relative to the target)
        for (const a of arrows) if (t - a.t >= FLY) { const ax = cx + a.dx * tw * 2, ay = cy + a.dy * tw * 2; g.strokeStyle = '#3a2518'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 10, ay + 14); g.stroke(); g.fillStyle = '#f3ead8'; g.fillRect(ax + 8, ay + 12, 6, 6); }
        // the aim: a bronze ring that sways, fixed in the middle of the field
        if (arrows.length < 3) { const a = aim(t), ax = w / 2 + a.x * tw * 2, ay = cy + a.y * tw * 2; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(ax, ay, 12, 0, 7); g.moveTo(ax - 20, ay); g.lineTo(ax + 20, ay); g.moveTo(ax, ay - 20); g.lineTo(ax, ay + 20); g.stroke(); }
        soldier(g, w * 0.1, h * 0.92, Math.max(1, h / 300), '#7b3fa0', 'bow');
        txt(g, `${total.toFixed(2)} points`, 18, 30, 22, '#f2d16b', 'left');
        txt(g, `Arrows: ${'➶ '.repeat(3 - arrows.length) || '—'}`, 18, 58, 15, '#f6ecd6', 'left');
        const last = arrows[arrows.length - 1]; if (last && t - last.t > FLY && t - last.t < FLY + 0.9) txt(g, last.ring ? `${last.ring}!` : 'Miss', cx, cy - tw * 0.6, 28, last.ring >= 8 ? '#7dff9a' : '#f2d16b');
        if (arrows.length < 3) txt(g, `${Math.max(0, Math.ceil(SHOT - (t - tA)))} s`, w - 20, 30, 16, '#c9b48e', 'right');
      }
    };
  }
  const MAKE = { i: javelin, c: chariot, k: catapult, g: archery };

  // ===================== the stage: one Caesar's events, one after another =====================
  let cur = null;
  // one throw per event (Andy, Dec 7, 2026): what it is called, and the line on the how-to card ("3 catapults: one shot, +20%")
  const shotWord = ev => (ev === 'i' ? 'throw' : ev === 'c' ? 'race' : ev === 'k' ? 'shot' : 'round of 3 arrows');
  function entryLine(ent) {
    const E = EV[ent.ev], n = ent.n || 1, troop = n > 1 ? E.troop : ({ infantry: 'infantry', cavalry: 'cavalry', catapults: 'catapult', generals: 'general' })[E.troop] || E.troop;
    return `<b>${n} ${troop}: one ${shotWord(ent.ev)}${ent.plus ? `, +${ent.plus}%` : ''}.</b>${ent.lv ? ` Your general's level adds +${ent.lv}%.` : ''} After a free practice, only one counts.`;
  }
  function run(opts) {
    css(); close();
    const events = (opts.events || []).filter(e => (e.n || e.tries) > 0), scores = {};
    const box = doc.createElement('div'); box.className = 'olyStage'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Olympic events');
    box.innerHTML = `<div class="olyHead"><span class="evn"></span><span class="tr"></span><span class="bs"></span></div><div class="olyBox"><canvas></canvas><div class="olyCard hidden"><div class="in"></div></div></div><div class="olyCtl"></div><div class="olyKeys"></div>`;
    doc.body.appendChild(box);
    const cv = box.querySelector('canvas'), g = cv.getContext('2d'), card = box.querySelector('.olyCard'), cardIn = card.querySelector('.in'), ctl = box.querySelector('.olyCtl');
    const S = { ei: 0, game: null, mode: 'card', tries: [], practice: false, n: 0, bg: null, bgKey: '', raf: 0, holds: {}, onCard: null };
    cur = { box, S, events, close: () => { cancelAnimationFrame(S.raf); root.removeEventListener('keydown', onKey); root.removeEventListener('keyup', onKeyUp); box.remove(); cur = null; } };
    const e = () => events[S.ei], ev = () => EV[e().ev];
    function head() {
      box.querySelector('.evn').textContent = `${ev().icon} ${ev().name}`;
      box.querySelector('.tr').textContent = S.mode === 'card' ? '' : S.practice ? 'Practice: it doesn\'t count' : `Your one ${shotWord(e().ev)}: it counts`;
      const best = S.tries.length ? S.tries.reduce((b, x) => (b == null || (ev().hi ? x > b : x < b) ? x : b), null) : null;
      box.querySelector('.bs').textContent = best != null ? 'Best: ' + ev().fmt(best) : '';
    }
    function showCard(html, onGo) { card.classList.remove('hidden'); cardIn.innerHTML = html; S.onCard = onGo; const b = cardIn.querySelector('[data-go]'); if (b) b.onclick = () => go(); function go() { if (S.onCard !== onGo) return; S.onCard = null; card.classList.add('hidden'); onGo(); } S.cardGo = go; }
    function buttons(game) {
      ctl.innerHTML = ''; box.querySelector('.olyKeys').textContent = game ? '⌨️ ' + game.keys : ''; ctl.classList.toggle('two', !!(game && game.buttons.some(b => b.grp)));
      if (!game) return;
      const mk = (b) => { const x = doc.createElement('button'); x.type = 'button'; x.textContent = b.label; x.dataset.id = b.id; if (b.go) x.className = 'go'; bindBtn(x, b); return x; };
      for (const b of game.buttons) {
        if (b.grp) { const gEl = doc.createElement('div'); gEl.className = 'grp'; gEl.appendChild(mk(b.items[0])); const sm = doc.createElement('small'); sm.textContent = b.grp; gEl.appendChild(sm); gEl.appendChild(mk(b.items[1])); ctl.appendChild(gEl); }
        else ctl.appendChild(mk(b));
      }
    }
    function bindBtn(x, b) {
      const fire = () => input(b.id, now());
      x.addEventListener('pointerdown', ev0 => { ev0.preventDefault(); x.classList.add('on'); fire(); if (b.hold) { clearInterval(S.holds[b.id]); S.holds[b.id] = setInterval(fire, 70); } });
      const up = () => { x.classList.remove('on'); clearInterval(S.holds[b.id]); };
      x.addEventListener('pointerup', up); x.addEventListener('pointerleave', up); x.addEventListener('pointercancel', up);
      x.addEventListener('click', ev0 => ev0.preventDefault());
    }
    function input(id, t) {
      if (S.mode !== 'play' || !S.game) return;
      if (id === 'press') S.game.press(t);
      else if (S.game.key) S.game.key(id, t);
      const lb = ctl.querySelector('[data-id="press"]'); if (lb && S.game.label) lb.textContent = S.game.label();
    }
    // the field: a tap is a press; a swipe steers (the race); a drag aims (the catapult)
    let pd = null;
    cv.addEventListener('pointerdown', p => { if (S.onCard) return; pd = { x: p.clientX, y: p.clientY, lx: p.clientX, ly: p.clientY, t: now(), moved: false }; try { cv.setPointerCapture(p.pointerId); } catch (x) { /* ignore */ } });
    cv.addEventListener('pointermove', p => { if (!pd || S.mode !== 'play' || !S.game) return; const dx = p.clientX - pd.lx, dy = p.clientY - pd.ly; if (Math.hypot(p.clientX - pd.x, p.clientY - pd.y) > 12) pd.moved = true; if (S.game.drag && pd.moved) { S.game.drag(dx, dy); pd.lx = p.clientX; pd.ly = p.clientY; } });
    cv.addEventListener('pointerup', p => { if (!pd) return; const dx = p.clientX - pd.x, dy = p.clientY - pd.y, t = pd.t; const was = pd; pd = null; if (S.onCard) return; if (S.mode !== 'play' || !S.game) return; if (S.game.swipe && Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) return S.game.swipe(dx); if (!was.moved) input('press', t); });
    card.addEventListener('pointerup', p => { if (p.target.closest('button')) return; if (S.cardTap) S.cardGo && S.cardGo(); });
    const KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    function onKey(k) {
      if (k.key === ' ' || k.key === 'Enter') { k.preventDefault(); if (S.onCard) { if (!k.repeat) S.cardGo(); return; } if (!k.repeat) input('press', now()); return; }
      const id = KEY[k.key]; if (!id) return; k.preventDefault();
      if (S.mode !== 'play' || !S.game) return;
      if (S.game.swipe && k.repeat) return; // the race: one lane a press
      input(id, now());
    }
    function onKeyUp() { /* holds are handled by the browser's key repeat */ }
    root.addEventListener('keydown', onKey); root.addEventListener('keyup', onKeyUp);

    // the flow of one event: how-to (3 s), the practice try (can be skipped), the one scored throw, the result
    function startEvent() {
      S.tries = []; S.mode = 'card'; S.game = null; buttons(null); head();
      const E = ev(), ent = e();
      showCard(`<h2>${E.icon} ${E.name}</h2><div class="mut">${entryLine(ent)}</div><ol>${E.howto.map(x => `<li>${x}</li>`).join('')}</ol><div class="bar"><i></i></div><div class="row"><button data-go>Start</button></div>`, () => practiceAsk());
      S.cardTap = true;
      const bar = cardIn.querySelector('.bar i'), t0 = now(), mine = S.onCard;
      (function tick() { if (S.onCard !== mine) return; const k = (now() - t0) / 3; bar.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) return S.cardGo(); setTimeout(tick, 50); })();
    }
    function practiceAsk() {
      S.cardTap = false;
      showCard(`<h2>A practice ${e().ev === 'c' ? 'race' : e().ev === 'g' ? 'round' : 'shot'}</h2><p>One free try to get the feel of it. It doesn't count.</p><div class="row"><button class="sec" id="olySkip">Skip practice</button><button data-go>Practise</button></div>`, () => play(true));
      cardIn.querySelector('#olySkip').onclick = () => { S.onCard = null; card.classList.add('hidden'); play(false); };
    }
    function play(practice) {
      S.practice = practice; S.mode = 'play'; S.game = MAKE[e().ev](opts.color); buttons(S.game); head(); S.playT0 = now(); S.game.start(S.playT0);
    }
    function tryOver(score) {
      S.mode = 'card'; buttons(null);
      const E = ev();
      if (S.practice) { showCard(`<h2>Practice: ${E.fmt(score)}</h2><p class="mut">That one didn't count. Now for real!</p><div class="row"><button data-go>Go</button></div>`, () => play(false)); S.cardTap = true; return; }
      const prev = S.tries.length ? S.tries.reduce((b, x) => (E.hi ? Math.max(b, x) : Math.min(b, x))) : null;
      S.tries.push(score); head();
      const best = prev == null || (E.hi ? score > prev : score < prev);
      if (best && Snd()) Snd().cheer();
      scores[e().ev] = S.tries.slice(0, 1); // one throw per event
      const last = S.ei === events.length - 1, pl = (e().plus || 0) + (e().lv || 0);
      showCard(`<h2>${E.icon} ${E.name}: done</h2><div>Your ${shotWord(e().ev)}: <span class="big">${E.fmt(score)}</span></div>${pl ? `<p>🎖️ <b>+${pl}%</b> is added when the scores are revealed (${[e().plus && `+${e().plus}% for ${e().n} ${E.troop}`, e().lv && `+${e().lv}% for your general's level`].filter(Boolean).join(', ')}).</p>` : ''}<p class="mut">Nobody sees it until everyone has played. Then all the scores are shown together.</p><div class="row"><button data-go>${last ? 'Send my scores 🏟️' : 'Next event: ' + EV[events[S.ei + 1].ev].name}</button></div>`, () => { if (last) { cur && cur.close(); opts.onDone && opts.onDone(scores); } else { S.ei++; startEvent(); } });
      S.cardTap = false;
    }
    function frame() {
      S.raf = requestAnimationFrame(frame);
      const dpr = Math.min(2, root.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ek = events.length ? e().ev : 'i', key = W + 'x' + H + ek;
      if (S.bgKey !== key) { S.bgKey = key; S.bg = colosseum(W, H, { horizon: ek === 'c' ? 0.16 : 0.42 }); }
      g.drawImage(S.bg, 0, 0, W, H);
      const t = now();
      if (S.game) { const sc = S.mode === 'play' ? S.game.update(t) : null; S.game.draw(g, W, H, t); if (sc != null && S.mode === 'play') tryOver(sc); }
    }
    frame();
    if (!events.length) { opts.onDone && opts.onDone({}); close(); return; }
    startEvent();
    return cur;
  }
  function close() { if (cur) cur.close(); }

  // a banner for the screens around the events (the reveal, the medal table): the colosseum with a title over it
  function banner(canvas, title) {
    const W = canvas.clientWidth || 360, H = canvas.clientHeight || 90, dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(colosseum(W, H, { horizon: 0.82 }), 0, 0);
    if (title) { const fs = Math.min(28, W / 14); g.font = `800 ${fs}px Cinzel, Georgia, serif`; const tw = g.measureText(title).width + 36; plate(g, (W - tw) / 2, H * 0.55 - fs * 0.85, tw, fs * 1.7); txt(g, title, W / 2, H * 0.55, fs, '#f2d16b'); }
  }
  // test hooks: what is on the stage now (tests play the events with real input and read this to know when to act)
  function status() { if (!cur) return null; const S = cur.S, E = cur.events[S.ei]; return { ev: E ? E.ev : null, name: E ? EV[E.ev].name : null, mode: S.onCard ? 'card' : S.mode, practice: S.practice, tries: S.tries.slice(), age: S.mode === 'play' ? now() - S.playT0 : null, card: S.onCard ? cur.box.querySelector('.olyCard h2').textContent : null }; }

  root.LROly = { EV, run, close, banner, status, colosseum, covering: () => !!cur };
})(typeof window !== 'undefined' ? window : globalThis);
