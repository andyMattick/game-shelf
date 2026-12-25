// The test pilot for eternal flight, run inside the page: window.eternalPilot({ skill, max }) flies one flight and says how it went.
// It sees what a player sees (the basket, the loop, rings, planes and geese ahead, hills) and presses the same keys, five times a second.
module.exports = function () {
  window.eternalPilot = function (o) {
    const G = StickPilot, k = G.keys, ET = StickEternal, HOOK = ET.HOOK, slop = o.skill === 'new' ? 3.2 : 1.1; let n = 0, err = 0, mode = '', last = null, polls = 0; const seen = {}, t0 = performance.now();
    G.manual(true); ET.go(); const f = G.flight, e = f.en, end = (o.max || 60) * 1609;
    while (!f.over && f.x < end && n < 120 * 3600) {
      if (n % (120 * 3) === 0) err = (Math.random() * 2 - 1) * slop;
      seen[f.wx.sort || 'breezy'] = 1; if (f.wx.night) seen.night = 1; if (f.birds) seen.birds = 1; if (e.foes.length) seen.plane = 1; if (e.foes.length > 1) seen.pack = 1; if (f.ufo) seen.saucer = 1; if (f.tanker) seen.tanker = 1; if (f.hoops.length) seen.rings = 1; if (f.squall > 0) seen.gusts = 1; if (e.fault) seen.fault = 1; if (e.pick) { seen[e.pick.kind] = 1; if (e.pick !== last) last = e.pick, polls++; } if (f.eng === 'dead') seen.engine = 1;
      if (o.stop && o.stop(f)) break;
      if (n % 24 === 0) {
        let hill = 0, soon = 0; for (let i = -40; i < 2200; i += 40) { const g = G.ground(f.x + i); if (i < 260) soon = Math.max(soon, g); hill = Math.max(hill, g - Math.max(0, i - 200) * .045); }
        let alt = Math.max(hill + 55, 130), V = 44, T = f.tanker, p = e.pick, dead = f.eng === 'dead', tight = 0; mode = 'cruise';
        if (f.wx.ice) alt = Math.min(alt, Math.max(hill + 25, 188)); if (f.wx.storm) alt = Math.max(alt, hill + 110);
        const ring = f.hoops.find(h => !h.ok && h.x > f.x); if (ring) alt = Math.max(hill + 12, ring.y - 1.5 + err), tight = 1, mode = 'ring';
        if (p && !p.done && p.x > f.x && p.x - f.x < 1000) { alt = Math.max(soon + (p.x - f.x < 340 ? 5 : 20), p.y + HOOK + err); tight = 1; mode = 'hook'; }
        if (T && !T.bye) { const b = { x: T.x - 30, y: T.y - 7 }, dx = b.x - f.x - 4; mode = 'tanker'; tight = 1; if (dx < -8 && Math.abs(b.y - f.y - 1.6) < 9) { alt = b.y - 14; V = 36; } else { alt = b.y - 1.6 + err * .4; V = 42 + Math.max(-4, Math.min(8, dx * .12)); } alt = Math.max(alt, soon + 15); }
        const T0 = [f.birds && !f.birds.hit && f.birds, ...e.foes].filter(q => q && q.x > f.x && q.x - f.x < (o.skill === 'new' ? 650 : 1000)); if (T0.length) { mode = 'dodge'; tight = 0; const ys = T0.map(q => q.y); let best = 1e9, to = alt; for (let y = soon + 25; y < 420; y += 4) if (ys.every(q => Math.abs(q - y) > 15.5) && Math.abs(y - f.y) < best) best = Math.abs(y - f.y), to = y; alt = to; }
        if (f.ufo && !f.ufo.bye) { mode = 'ufo'; V = 60; alt = soon + 45; }
        if (alt - f.y > 25 && mode !== 'tanker') V = 37; k.up = k.down = k.more = k.less = 0; const r = alt - f.y, want = Math.max(-6.5, Math.min(5, r * (tight ? .4 : .25))); let wt = .5 + (want - f.vy) * .16 + (V - f.V) * .035; if (f.V < 29) wt = 1; if (dead) wt = f.armed ? 1 : 0;
        if (f.thr < wt - .05) k.more = 1; else if (f.thr > wt + .05) k.less = 1;
        let a = .03 + (f.V - V) * .012 + (want - f.vy) * (tight ? .02 : .013); if (f.V < 29) a = Math.min(a, -.02); a = Math.max(-.24, Math.min(.24, a)); const d = a - f.th - f.om * .45; if (d > .02) k.up = 1; else if (d < -.02) k.down = 1;
      }
      G.step(1 / 120); n++;
    }
    k.up = k.down = k.more = k.less = 0;
    return { mi: e.mi, why: f.over ? f.over.taken ? 'saucer' : f.over.cause || f.over.kind : 'far enough', mode, wE: Math.round(f.wE), wF: Math.round(f.wF), fuel: Math.round(f.fuel), eng: f.eng, wx: f.wx.sort || 'breezy', night: !!f.wx.night, hooked: e.hooked, polls, sips: e.sips, rings: e.ringsN, home: e.home, seen, min: n / 7200, bad: [e.mi, f.fuel, f.wE, f.wF, f.x, f.y].some(v => !Number.isFinite(v)) };
  };
};
