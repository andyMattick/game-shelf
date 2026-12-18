/* Frame Job: the bots. They only read the state, never change it, and never peek:
 *  - detective bots get FJ.strip(state) (no secret) and reason from the public "cloud" of squares the thief could be on;
 *  - the thief bot sees his own secret but not the true locks: only the doors and windows he has stood on (known[]).
 * Their randomness is their own stream (st.bs and st.v hashed), never the game's dice (st.rng).
 * Personalities are hidden and random (st.pers), shown at the end of a game. */
(function (root) {
  'use strict';
  const FJ = root.FJ || (typeof require === 'function' ? require('./engine.js') : null);
  const { R, D, X, Y, man, idx } = FJ;
  const THIEF_P = [
    { name: 'Cat Burglar', note: 'patient and careful: waits for a safe moment to cut', danger: 9, cutRisk: 0.01, smoke: 0.7, snip: 0.5, power: 0.15, dart: 0.6 },
    { name: 'Smash and Grab', note: 'bold: cuts first and runs later', danger: 4, cutRisk: 0.34, smoke: 0.3, snip: 0.2, power: 0.05, dart: 0.4 },
    { name: 'Saboteur', note: 'snips cameras and pulls the fuse', danger: 7, cutRisk: 0.17, smoke: 0.4, snip: 1, power: 0.8, dart: 0.5 },
    { name: 'Phantom', note: 'smoke and sleep darts before every job', danger: 7, cutRisk: 0.17, smoke: 1, snip: 0.4, power: 0.2, dart: 1 }
  ];
  const DET_P = [
    { name: 'Bloodhounds', note: 'chase every clue and send the dog everywhere', chase: 1.3, guard: 0.6, seal: 0.3 },
    { name: 'Curators', note: 'stay close to the pieces still on display', chase: 1.1, guard: 1, seal: 0.4 }, // Dec 18: retuned for quiet cuts
    { name: 'Gatekeepers', note: 'padlock the ways out early', chase: 0.9, guard: 0.8, seal: 1 },
    { name: 'Watchers', note: 'lean on the cameras and their eyes', chase: 1, guard: 1, seal: 0.5 }
  ];
  const rnd = (st, salt) => FJ.hash(st.bs, st.v, salt) / 4294967296;
  const pt = (i) => [X(i), Y(i)];
  const pDist = (st, from, who) => FJ.bfs(st, from, 40, who).dist;

  // ---------- the thief ----------
  // how likely the next detective could land on square i next turn, if they knew he was there
  function reachProb(st, i) {
    const k = st.di, d = st.dets[k];
    if (d.sleep > 0) return 0;
    if (!FJ.canStop(st, i, 'det')) return 0;
    const dist = pDist(st, idx(d.x, d.y), 'det')[i];
    return dist === undefined || dist > 6 ? 0 : (7 - dist) / 6;
  }
  function exitGoals(st) {
    const s = st.secret, out = [];
    st.exits.forEach((e, k) => {
      if (e.sealed) return;
      const kn = s.known[k];
      if (kn === false) out.push([e.i, 0]); else if (kn === null) out.push([e.i, 3]); else if (st.th.picks > 0) out.push([e.i, 1]);
    });
    return out;
  }
  function thiefBot(st) {
    const P = THIEF_P[st.pers.thief], s = st.secret, th = st.th;
    if (st.phase === 'enter') {
      let best = 0, bs = -1e9;
      D.EXITS.forEach((e, k) => {
        const i = FJ.EXIT_I[k], dist = pDist(st, i, 'thief');
        const art = Math.min(...st.art.map(a => dist[a.i] === undefined ? 99 : dist[a.i]));
        const det = Math.min(...st.dets.map(d => man(pt(i), [d.x, d.y])));
        const sc = -art * 1.5 + Math.min(det, 8) + rnd(st, 'enter' + k) * 4;
        if (sc > bs) { bs = sc; best = k; }
      });
      return { t: 'enter', exit: best, salt: FJ.hash(st.bs, 'salt') };
    }
    const pos = s.pos, left = FJ.thiefLeft(st), mv = s.lr === st.round ? s.mv : 0, ai = FJ.artAt(st, pos);
    const ok = a => !FJ.check(st, 0, a);
    if (ok({ t: 'escape' })) return { t: 'escape' };
    if (ok({ t: 'steal' })) return { t: 'steal' };
    if (th.bag.length >= R.need && ok({ t: 'pick' })) return { t: 'pick' };
    // power and cameras first (they are on the way)
    if (ok({ t: 'power' }) && rnd(st, 'pow') < P.power) return { t: 'power' };
    if (ok({ t: 'snip' }) && rnd(st, 'snip') < P.snip) return { t: 'snip' };
    const cutting = ai >= 0 && st.art[ai].st === 'cut';
    if (cutting) { // sitting on a piece: smoke and darts protect him
      const nd = st.dets[st.di];
      if (nd.sleep === 0 && reachProb(st, pos) > 0 && ok({ t: 'dart', d: st.di }) && rnd(st, 'dart') < P.dart) return { t: 'dart', d: st.di };
      if (FJ.seenByDets(st, pos).length && ok({ t: 'smoke' }) && rnd(st, 'smoke') < P.smoke) return { t: 'smoke' };
      return { t: 'end' };
    }
    // escaping: sprint if the way out is beyond this turn's steps
    if (th.bag.length >= R.need && mv === 0 && ok({ t: 'sprint' })) {
      const dist = pDist(st, pos, 'thief'), g = exitGoals(st).map(([i]) => dist[i] === undefined ? 99 : dist[i]);
      if (g.length && Math.min(...g) > left && Math.min(...g) <= left + R.sprintMoves) return { t: 'sprint' };
    }
    if (mv === 0 && left > 0) {
      const target = chooseSquare(st, P);
      if (target !== pos) return { t: 'move', to: target };
    }
    // standing on a piece still on display: cut it if the next detective is unlikely to land here
    if (ai >= 0 && st.art[ai].st === 'on' && th.bag.length < R.need) {
      const risk = reachProb(st, pos);
      const nd = st.dets[st.di];
      if (risk > P.cutRisk && nd.sleep === 0 && ok({ t: 'dart', d: st.di }) && rnd(st, 'dart2') < P.dart) return { t: 'dart', d: st.di };
      const late = st.round > st.opt.rounds - 8 - 3 * (R.need - th.bag.length);
      if (risk <= P.cutRisk || late || nd.sleep > 0) return { t: 'cut' };
    }
    if (FJ.seenByDets(st, pos).length && ok({ t: 'smoke' }) && rnd(st, 'sm2') < P.smoke * 0.5) return { t: 'smoke' };
    return { t: 'end' };
  }
  function chooseSquare(st, P) {
    const s = st.secret, pos = s.pos, left = FJ.thiefLeft(st), th = st.th;
    const opts = [pos].concat(FJ.reach(st, pos, left, 'thief'));
    // goals: pieces still on display (or the way out once he has three)
    let goals;
    if (th.bag.length >= R.need) goals = exitGoals(st);
    else goals = st.art.filter(a => a.st === 'on').map(a => [a.i, 0]);
    const gd = goals.map(([g, extra]) => [pDist(st, g, 'thief'), extra, g]);
    let best = pos, bs = -1e9;
    for (const i of opts) {
      let goal = 30;
      for (const [dist, extra, g] of gd) {
        if (dist[i] === undefined) continue;
        // a piece the next detective can easily reach is less attractive to cut
        const risk = th.bag.length < R.need ? reachProb(st, g) * 8 : 0;
        goal = Math.min(goal, dist[i] + extra + risk);
      }
      const seen = FJ.seenByDets(st, i).length ? 1 : 0;
      const danger = reachProb(st, i) * (seen ? 1 : 0.25);
      const cams = st.power ? 0 : st.cams.filter((c, n) => !s.cut.includes(n) && c.known !== 'cut' && FJ.camSees(st, n, i)).length;
      const sc = -goal * 2 - seen * (25 + P.danger * 2) - danger * P.danger - cams * 1.2 + rnd(st, 'sq' + i) * 0.8;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }

  // ---------- the detectives ----------
  function detBot(st, k) {
    const P = DET_P[st.pers.dets], d = st.dets[k], dt = st.dt, here = idx(d.x, d.y), cloud = st.cloud;
    const ok = a => !FJ.check(st, k + 1, a);
    if (d.sleep > 0) return { t: 'skip' };
    if (!dt.roll) return { t: 'roll' };
    if (dt.moved === 0 && dt.left > 0) {
      const to = chooseDetSquare(st, k, P);
      if (to !== here) return { t: 'move', to };
    }
    if (!dt.used.face && dt.face === 'eyes') return { t: 'eyes' };
    if (!dt.used.face && dt.face === 'cam') { const n = bestCam(st); return { t: 'cam', n: n < 0 ? 0 : n }; }
    if (!dt.used.face && dt.face === 'motion') return { t: 'motion' };
    if (!dt.used.sniff && !dt.used.uv) return cloud.filter(i => man(pt(i), [d.x, d.y]) <= R.uvRange).length * 2 > cloud.length ? { t: 'uv' } : { t: 'sniff' };
    // padlocks: when the thief is close to his three, or early for gatekeepers
    if (!dt.used.seal && st.seals > 0 && (st.th.bag.length >= 2 || rnd(st, 'seal') < P.seal * 0.5)) {
      for (const e of st.exits) if (ok({ t: 'seal', e: e.k })) return { t: 'seal', e: e.k };
    }
    return { t: 'end' };
  }
  function bestCam(st) {
    let best = -1, bc = 0;
    st.cams.forEach((c, n) => { if (c.known === 'cut') return; const cnt = st.cloud.filter(i => FJ.camSees(st, n, i)).length; if (cnt > bc) { bc = cnt; best = n; } });
    return best;
  }
  function chooseDetSquare(st, k, P) {
    const d = st.dets[k], here = idx(d.x, d.y), cloud = st.cloud, th = st.th;
    const opts = [here].concat(FJ.reach(st, here, st.dt.left, 'det'));
    const cut = st.art.filter(a => a.st === 'cut').map(a => a.i);
    // a piece being cut: the thief is standing on it right now
    for (const c of cut) if (opts.includes(c) && cloud.includes(c)) return c;
    if (cloud.length <= 3) { const hit = opts.filter(i => cloud.includes(i)); if (hit.length) return hit[Math.floor(rnd(st, 'hit') * hit.length)]; }
    const others = st.dets.filter((o, j) => j !== k).map(o => [o.x, o.y]);
    const onShow = st.art.filter(a => a.st === 'on').map(a => pt(a.i));
    const exits = st.exits.filter(e => !e.sealed).map(e => pt(e.i));
    let best = here, bs = -1e9;
    const sample = cloud.length > 40 ? cloud.filter((c, j) => j % Math.ceil(cloud.length / 40) === 0) : cloud;
    for (const i of opts) {
      const p = pt(i);
      const toCloud = sample.reduce((a, c) => a + man(p, pt(c)), 0) / Math.max(1, sample.length);
      const near = cloud.includes(i) ? 3 / cloud.length : 0;
      const guard = th.bag.length >= R.need || (th.bag.length >= 2 && P.seal > 0.7)
        ? Math.min(...exits.map(e => man(p, e)).concat([20]))
        : Math.min(...onShow.map(a => man(p, a)).concat([20]));
      const crowd = others.filter(o => man(p, o) <= 2).length;
      const sight = cloud.filter(c => FJ.los(st, i, c)).length / Math.max(1, cloud.length);
      const sc = -toCloud * P.chase - guard * 0.5 * P.guard + near * 40 - crowd * 1.5 + sight * 4 + rnd(st, 'd' + i) * 0.5;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }

  // the bot for any seat: the thief answers questions with his secret; detectives see only the stripped state
  function botAction(st, pid) {
    if (pid === 0) {
      if (st.ask) return { t: 'answer' };
      return thiefBot(st);
    }
    return detBot(FJ.strip(st), pid - 1);
  }
  const FJBots = { botAction, THIEF_P, DET_P, reachProb };
  if (typeof module !== 'undefined' && module.exports) module.exports = FJBots;
  root.FJBots = FJBots;
})(typeof window !== 'undefined' ? window : globalThis);
