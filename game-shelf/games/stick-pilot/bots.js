/* Stick Pilot's bot pilots. A bot's whole flight is worked out before it takes off, so every screen shows the same bot in
 * the same place at the same second and nothing about it has to be sent.
 * route({ a, z, level, v, delay, rings, errs }): a and z are strips, level = the height it cruises at, errs = how far off
 * the middle of each ring it flies. at(r, t, ground) = where it is t seconds into the flight. */
(function (root) {
  'use strict';
  const PULL = 3.2, LIFT = 190, CLIMB = .115, GLIDE = .1, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const NAMES = ['Wobbles', 'Captain Nod', 'Biscuit', 'Granny Prop', 'Left Turn Lou', 'Gravy', 'Mayday May', 'Tin Tim', 'Aunt Flo', 'Skids'];
  const SKILLS = { easy: { t: 'Learner', v: 38, miss: .45, crash: .16, tip: .1, rv: 66, rm: .3, rc: .1, turn: 7.4 }, normal: { t: 'Pilot', v: 43, miss: .22, crash: .08, tip: .3, rv: 75, rm: .13, rc: .06, turn: 6.4 }, hard: { t: 'Ace', v: 48, miss: .08, crash: .03, tip: .5, rv: 83, rm: .03, rc: .03, turn: 5.4 } };
  /* An air race. Everybody flies the same trick plane through the same checkpoints, with a loop after each one marked loop. The clock
   * stops at the last one; MISS and SKIP seconds go on it for a missed checkpoint and a loop you never flew.
   * racer(skill, rings, wind) = how one bot will fly it. marks(r, fly, rings) = its clock at every checkpoint, penalties in. */
  const MISS = 5, SKIP = 8, rnd = (a, b) => a + (b - a) * Math.random();
  function racer(skill, rings, wind) {
    const k = SKILLS[skill] || SKILLS.normal;
    return { v: Math.round((k.rv + rnd(-2, 2) + (wind || 0) * .7) * 10) / 10, delay: Math.round(rnd(.2, 1.2) * 100) / 100, crash: 0,
      errs: rings.map(() => Math.round(Math.random() < k.rm ? (Math.random() < .7 ? 1 : -1) * rnd(22, 30) : rnd(-9, 9))), turns: rings.map(h => (h.loop && Math.random() > k.rm ? Math.round((k.turn + rnd(-.4, .4)) * 10) / 10 : 0)) };
  }
  function marks(r, fly, rings) {
    let pen = 0; return r.rings.map((h, i) => { if (Math.abs(fly.errs[i]) >= rings[i].r) pen += MISS; if (i && rings[i - 1].loop && !fly.turns[i - 1]) pen += SKIP; return { at: h.t, t: Math.round((h.t + pen) * 10) / 10 }; });
  }
  function route(o) {
    const d = Math.sign(o.z.x - o.a.x) || 1, x0 = o.a.x - d * (o.a.len / 2 - 35 + (o.back || 0)), S = Math.abs(o.z.x - d * o.z.len * .38 - x0), v = o.v || 43, ta = v / PULL, xa = v * ta / 2, stopA = o.z.deck ? 13 : 4.5;
    const r = { d, x0, S, v, ta, xa, stopA, a: o.a, z: o.z, e0: o.a.e0 || o.a.e, e1: o.z.e0 || o.z.e, level: o.level, delay: o.delay || 0, rings: null };
    if (o.turns) return raceRoute(r, o);
    r.T = r.delay + ta + (S - xa) / v + v / stopA; r.up = r.delay + Math.sqrt(2 * LIFT / PULL); r.air = r.T - r.up;
    if (o.rings && o.rings.length) r.rings = o.rings.map((h, i) => { const s = Math.abs(h.x - x0); return { s, y: h.y - 1.5 + (o.errs ? o.errs[i] || 0 : 0), t: Math.round((r.delay + ta + (s - xa) / v) * 100) / 100 }; });
    return r;
  }
  // the same flight at race speed: flat out to the line, loops on the way, then slow enough to land
  function raceRoute(r, o) {
    const v = r.v, slow = Math.min(v, 46), end = Math.abs(o.rings[o.rings.length - 1].x - r.x0) + 60, brake = (v * v - slow * slow) / 12; r.climb = .22; r.pull = 6.5; r.ta = v / r.pull; r.xa = v * r.ta / 2; r.stopA = o.z.deck ? 13 : 6;
    const t1 = r.ta + (end - r.xa) / v, t2 = t1 + (v - slow) / 6, t3 = t2 + Math.max(0, r.S - end - brake) / slow; r.race = { t1, t2, t3, end, brake, slow }; r.loops = []; let more = 0;
    r.rings = o.rings.map((h, i) => {
      const s = Math.abs(h.x - r.x0), q = s < r.xa ? Math.sqrt(2 * s / r.pull) : r.ta + (s - r.xa) / v, m = { s, y: h.y - 1.5 + (o.errs[i] || 0), t: Math.round((r.delay + q + more) * 100) / 100 };
      if (o.turns[i]) { r.loops.push({ q: q + .5, t: o.turns[i] }); more += o.turns[i]; } return m;
    });
    r.T = r.delay + t3 + slow / r.stopA + more; r.up = r.delay + Math.sqrt(2 * LIFT / r.pull); r.air = r.T - r.up; return r;
  }
  function raceAt(r, t, ground) {
    let q = Math.max(0, t - r.delay), turn = 0, s, V = r.v; const k = r.race;
    for (const l of r.loops) { if (q >= l.q + l.t) q -= l.t; else { if (q > l.q) { turn = (q - l.q) / l.t * Math.PI * 2; q = l.q; } break; } }
    if (q < r.ta) { s = r.pull * q * q / 2; V = r.pull * q; } else if (q < k.t1) s = r.xa + (q - r.ta) * r.v; else if (q < k.t2) { const u = q - k.t1; s = k.end + r.v * u - 3 * u * u; V = r.v - 6 * u; } else if (q < k.t3) { s = k.end + k.brake + (q - k.t2) * k.slow; V = k.slow; } else { const u = Math.min(q - k.t3, k.slow / r.stopA); s = r.S + k.slow * u - r.stopA * u * u / 2; V = k.slow - r.stopA * u; }
    const x = r.x0 + r.d * s, y = height(r, s, x, ground), y2 = height(r, s + 6, x + r.d * 6, ground), R = 42, th = s < LIFT || s > r.S ? 0 : clamp(Math.atan2(y2 - y, 6) * .8 + .03, -.35, .4);
    return { x: x + r.d * R * Math.sin(turn), y: y + R * (1 - Math.cos(turn)), th: th + turn, dir: r.d, v: V, up: t < r.T, left: Math.max(0, r.S - s), ground: s < LIFT || s >= r.S };
  }
  function at(r, t, ground) {
    if (r.race) return raceAt(r, t, ground);
    let q = t - r.delay, s, V; if (q < 0) q = 0;
    if (q < r.ta) { s = PULL * q * q / 2; V = PULL * q; } else { s = r.xa + (q - r.ta) * r.v; V = r.v; }
    if (s > r.S) { const k = clamp(q - r.ta - (r.S - r.xa) / r.v, 0, r.v / r.stopA); s = r.S + r.v * k - r.stopA * k * k / 2; V = r.v - r.stopA * k; }
    const x = r.x0 + r.d * s, y = height(r, s, x, ground), s2 = s + 4, y2 = height(r, s2, x + r.d * 4, ground);
    return { x, y, th: s < LIFT || s > r.S ? 0 : clamp(Math.atan2(y2 - y, 4) * .8 + .03, -.35, .4), dir: r.d, v: V, up: t < r.T, left: Math.max(0, r.S - s), ground: s < LIFT || s >= r.S };
  }
  function height(r, s, x, ground) {
    if (s < LIFT) return r.a.e; if (s >= r.S) return r.z.e;
    let y = r.level; if (r.rings) { const l = r.rings; let i = 0; while (i < l.length && l[i].s < s) i++; if (i === 0) y = l[0].y; else if (i === l.length) y = l[i - 1].y; else { const a = l[i - 1], b = l[i], k = (s - a.s) / (b.s - a.s); y = a.y + (b.y - a.y) * k * k * (3 - 2 * k); } }
    y = Math.min(y, r.a.e + (s - LIFT) * (r.climb || CLIMB)); const down = r.z.e + (r.S - s) * GLIDE;
    if (s > 420 && r.S - s > 420) y = Math.max(y, Math.max(ground(x) + 26, ground(x + r.d * 90) + 20) - 40 * clamp(1 - Math.min(s - 420, r.S - s - 420) / 250, 0, 1)); // over the hills, whatever the plan says
    return Math.min(y, Math.max(down, r.S - s > 420 ? ground(x) + 26 : 0));
  }
  const api = { route, at, racer, marks, MISS, SKIP, NAMES, SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickBots = api;
})(typeof window !== 'undefined' ? window : globalThis);
