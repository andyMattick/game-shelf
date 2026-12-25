/* Stick Pilot: the clue on the goal line. What to do now and when: start down, power, speed, when to let a crate go, when to
 * give up and go round. It works from the same numbers the plane flies on. guide(f, D, o) gives { k, t, now }: k is which clue,
 * t the words, now = 1 for "this second" (yellow), 2 for "good" (green), -1 for a warning (red). null when there is nothing to say.
 * path(f, D) is the way down it wants: td = where to touch, sl = how steep, v = the speed (metres a second). */
(function () {
  'use strict';
  const KT = 1.944, FT = 3.281, kt = v => Math.round(v * KT), feet = v => Math.round(Math.abs(v) * FT / 10) * 10;
  // the speed to land at: heavy, icy or into a strong wind means faster
  const speed = f => 31 * Math.sqrt(f.mass / (f.P.wing * (1 - f.ice * .4))) + Math.max(0, -(f.wu || 0) * f.dir) * .2;
  // the power that holds this plane on a slope of sl at v: the same lift, drag and pull as in ui.js, solved for the throttle
  function power(f, sl, v) {
    const P = f.P, q = .0135 * v * v, CL = 9.81 * f.mass / (q * P.wing), flap = .045 * [1, 1.6, 2.1, 2.1, 2.5, 1.6, 1, 2.7][f.kind]; let t = 0;
    for (; t < 1; t += .01) if (6 * P.pw * t * f.hurt.pow * (1 - v / 95 / P.vn) - q * (.04 * P.dr + .055 * Math.min(CL * CL, 3) + f.ice * .05 + flap * (1 - Math.min(1, t * 2.2))) >= -9.81 * sl * f.mass) break;
    return t;
  }
  // the way in to D, flying towards dir: where to touch (td), how high that is, how steep to come down. sl: steeper than that, if you must
  function way(D, dir, ground, sl) {
    const e = D.e0 || D.e, td = D.x - dir * D.len * (D.deck ? .3 : .34); sl = Math.max(.07, sl || 0);
    for (let d = D.len * .4; d < 1700; d += 50) sl = Math.max(sl, (ground(td - dir * d) + 14 - e) / d); // over the hills in front of it
    return { td, e, sl: Math.min(sl, .15) };
  }
  function path(f, D, ground) { const w = way(D, f.dir, ground, f.sl), v = speed(f); return Object.assign(w, { v, thr: power(f, w.sl, v) }); }
  function crate(f, aim) {
    const next = f.targets.filter(q => !q.got && !f.crates.some(c => !c.down && c.q === q)).map(q => ({ q, d: (q.x - aim.x) * f.dir })).filter(o => o.d > -22).sort((a, b) => a.d - b.d)[0];
    if (!next) return f.exam || f.crates.some(c => !c.down) ? null : { k: 'again', t: 'Past the last circle. Turn round and try again', now: 0 };
    const s = next.d / Math.max(12, f.vf), h = f.y - next.q.y;
    if (next.d < Math.max(6, f.vf * .3)) return { k: 'drop', t: 'DROP! Now!', now: 1, u: 1 };
    if (s < 4) return { k: 'count' + Math.ceil(s), t: `Get ready. Drop in ${Math.ceil(s)}`, now: 1, u: 1 };
    if (h > 95 && s > 7) return { k: 'lower', t: `Circle in ${Math.round(s)} seconds. Go lower: you are ${feet(h)} feet up, try 200`, now: 0 };
    return { k: 'wait', t: `Circle in ${Math.round(s)} seconds. Hold this height. Crates: ${f.load}`, now: 0 };
  }
  function heli(f, D) {
    const d = (D.x - f.x) * f.dir, h = f.y - D.e, near = Math.abs(d) < D.len / 2 - 8;
    if (f.vy < -6 && h < 50) return { k: 'sink', t: 'Sinking too fast. More power', now: -1, u: 1 };
    if (near) return Math.abs(f.vf) > 6 ? { k: 'stop', t: 'Over it. Nose up until you stop', now: 1 } : { k: 'down', t: h > 12 ? 'Power just under half. Sink gently' : 'Nearly there. Keep it slow', now: 2 };
    if (d > 0 && d < 60 + f.vf * 7 && f.vf > 14) return { k: 'brake', t: 'Nose up to slow down', now: 1 };
    return null;
  }
  function land(f, D, g) {
    if (f.heli) return heli(f, D);
    const p = path(f, D, g), d = (p.td - f.x) * f.dir, H = f.y - p.e, edge = d - D.len * (D.deck ? .2 : .16), left = (D.x - f.x) * f.dir + D.len * (D.deck ? .19 : .46), V = kt(f.V), W = kt(p.v), pw = Math.round(p.thr * 20) * 5, under = D.deck ? 3 : 1.5;
    if (d < -D.len * .66) return null; // behind you: the line says so
    if (f.V < p.v * .87 && H > 4) return { k: 'slow', t: `Too slow: ${V} knots. Nose down, more power`, now: -1, u: 1 };
    // is there room? You come down 1 for every 8 you go (6.5 onto a deck, where nobody floats), and then you need to stop. On a deck you only need to reach a wire
    if (d < 420 && H > 2.5 && H * (D.deck ? 6.5 : 8) + (D.deck ? 0 : f.V * f.V / 7.5) > left) return { k: 'round', t: 'Too high to stop in time. Full power, go round', now: -1, u: 1 };
    if (edge <= 0 && H < 14) return f.vy < (D.deck ? -4 : -3.2) ? { k: 'hard', t: 'Sinking fast. Nose up!', now: -1, u: 1 } : { k: 'flare', t: D.deck ? 'Power to zero. Nose still, let it drop on' : 'Power to zero. Lift the nose a little', now: 1, u: 1 };
    if (f.eng !== 'ok') return { k: 'glide', t: `No engine. Nose down a little and hold ${W} knots`, now: 1 };
    // e: how far above the way down you will be a second from now. s: seconds until it is time to start
    const e = H + (f.vy + f.vf * p.sl) * 1.8 - Math.max(0, d) * p.sl - under, tol = 4 + Math.max(0, d) * .018, dip = D.deck ? 2 + Math.max(0, d) * .015 : tol, s = (d - H / p.sl) / Math.max(15, f.vf) - 6;
    if (e < -dip && (d < 1300 || H < 40)) { // under the path. Far out that is only cruising, so there it counts down instead
      if (s > 0) return s < 20 && H > 30 ? { k: 'soon', t: `${D.n}. Start down in ${Math.ceil(s)}`, now: 0 } : d < 900 ? { k: 'low', t: 'Too low. More power', now: -1 } : null;
      return { k: 'low', t: 'Too low. More power', now: -1 };
    }
    if (s > 0) return s < 20 ? { k: 'soon', t: `${D.n}. Start down in ${Math.ceil(s)}`, now: 0 } : null;
    if (e > tol) return f.V > p.v * 1.2 ? { k: 'highfast', t: `Too high and too fast. Power to zero`, now: 1 } : f.vy > -1.5 ? { k: 'start', t: 'Start down now. Power to zero', now: 1 } : { k: 'high', t: 'Too high. Power to zero', now: 1 };
    if (f.V > p.v * 1.17 && d < 1000) return { k: 'fast', t: `Too fast: ${V} knots, you want ${W}. Nose up a little`, now: 1 };
    if (f.vy > -1 && s < 0 && d > 150) return { k: 'start', t: 'Start down now. Power to zero', now: 1 };
    return { k: 'good', t: `Good. Hold ${W} knots, power about ${pw}%`, now: 2 };
  }
  // land in the way: right in front of you, or further off but too high to reach with an ordinary climb if you start later
  function hill(f, D, ground) {
    for (let s = 1.5; s < 26; s += .5) { const x = f.x + f.vf * f.dir * s; if (Math.abs(x - D.x) < D.len / 2 + 160) return null; const up = ground(x) + 10 - f.y; if (s < 8 ? up > f.vy * Math.min(s, 4) : up / s > 2.2) return { k: 'hill', t: s < 8 ? 'Hill! Full power, climb' : 'High ground ahead. Start climbing now', now: -1, u: 1 }; }
    return null;
  }
  window.StickGuide = { way, hill, land, crate, path, speed };
})();
