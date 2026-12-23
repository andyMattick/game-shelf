/* Stick Pilot's bot pilots. A bot's whole flight is worked out before it takes off, so every screen shows the same bot in
 * the same place at the same second and nothing about it has to be sent.
 * route({ a, z, level, v, delay, rings, errs }): a and z are strips, level = the height it cruises at, errs = how far off
 * the middle of each ring it flies. at(r, t, ground) = where it is t seconds into the flight. */
(function (root) {
  'use strict';
  const PULL = 3.2, LIFT = 190, CLIMB = .115, GLIDE = .1, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const NAMES = ['Wobbles', 'Captain Nod', 'Biscuit', 'Granny Prop', 'Left Turn Lou', 'Gravy', 'Mayday May', 'Tin Tim', 'Aunt Flo', 'Skids'];
  const SKILLS = { easy: { t: 'Learner', v: 38, miss: .45, crash: .16, tip: .1 }, normal: { t: 'Pilot', v: 43, miss: .22, crash: .08, tip: .3 }, hard: { t: 'Ace', v: 48, miss: .08, crash: .03, tip: .5 } };
  function route(o) {
    const d = Math.sign(o.z.x - o.a.x) || 1, x0 = o.a.x - d * (o.a.len / 2 - 35), S = Math.abs(o.z.x - d * o.z.len * .38 - x0), v = o.v || 43, ta = v / PULL, xa = v * ta / 2, stopA = o.z.deck ? 13 : 4.5;
    const r = { d, x0, S, v, ta, xa, stopA, a: o.a, z: o.z, e0: o.a.e0 || o.a.e, e1: o.z.e0 || o.z.e, level: o.level, delay: o.delay || 0, rings: null };
    r.T = r.delay + ta + (S - xa) / v + v / stopA; r.up = r.delay + Math.sqrt(2 * LIFT / PULL); r.air = r.T - r.up;
    if (o.rings && o.rings.length) r.rings = o.rings.map((h, i) => { const s = Math.abs(h.x - x0); return { s, y: h.y - 1.5 + (o.errs ? o.errs[i] || 0 : 0), t: Math.round((r.delay + ta + (s - xa) / v) * 100) / 100 }; });
    return r;
  }
  function at(r, t, ground) {
    let q = t - r.delay, s, V; if (q < 0) q = 0;
    if (q < r.ta) { s = PULL * q * q / 2; V = PULL * q; } else { s = r.xa + (q - r.ta) * r.v; V = r.v; }
    if (s > r.S) { const k = clamp(q - r.ta - (r.S - r.xa) / r.v, 0, r.v / r.stopA); s = r.S + r.v * k - r.stopA * k * k / 2; V = r.v - r.stopA * k; }
    const x = r.x0 + r.d * s, y = height(r, s, x, ground), s2 = s + 4, y2 = height(r, s2, x + r.d * 4, ground);
    return { x, y, th: s < LIFT || s > r.S ? 0 : clamp(Math.atan2(y2 - y, 4) * .8 + .03, -.35, .4), dir: r.d, v: V, up: t < r.T, left: Math.max(0, r.S - s), ground: s < LIFT || s >= r.S };
  }
  function height(r, s, x, ground) {
    if (s < LIFT) return r.a.e; if (s >= r.S) return r.z.e;
    let y = r.level; if (r.rings) { const l = r.rings; let i = 0; while (i < l.length && l[i].s < s) i++; if (i === 0) y = l[0].y; else if (i === l.length) y = l[i - 1].y; else { const a = l[i - 1], b = l[i], k = (s - a.s) / (b.s - a.s); y = a.y + (b.y - a.y) * k * k * (3 - 2 * k); } }
    y = Math.min(y, r.a.e + (s - LIFT) * CLIMB); const down = r.z.e + (r.S - s) * GLIDE;
    if (s > 420 && r.S - s > 420) y = Math.max(y, Math.max(ground(x) + 26, ground(x + r.d * 90) + 20) - 40 * clamp(1 - Math.min(s - 420, r.S - s - 420) / 250, 0, 1)); // over the hills, whatever the plan says
    return Math.min(y, Math.max(down, r.S - s > 420 ? ground(x) + 26 : 0));
  }
  const api = { route, at, NAMES, SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StickBots = api;
})(typeof window !== 'undefined' ? window : globalThis);
