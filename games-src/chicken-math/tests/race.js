// Is it a race? Whole games with a scripted person in seat 0 (not a bot, playing last, as on the screen) against the
// rival farms of bots.js. Two people:
//   good  tests/good-player.js: the stand-in for the first-time player who won $555 to $262 (eggs by hand, fair
//         games, coops and runs early, the best layers)
//   new   a beginner in a first game: taps "Collect all" (1 egg in 10 cracks), does what the top line says about
//         tonight's animal when the money is there, visits three birds, cleans a grubby coop, adds a run when a coop
//         is crowded, signs the first contract on the board, scores 1 of 2 in each fair game, makes room for two
//         more hens when there is $20 to spare (a run; a second coop with $60 to spare) and buys two hens a trip
//         with $15 to spare, never hatches (the game's own advice for a first game)
// What it prints for each: how often the person wins, how far ahead of the best rival the person is at the dawn of
// the last season, how many rivals end under a new farm's worth ($141) or lower than they were a year before the end.
//   node tests/race.js [good|new] [years=2] [farms=4] [games=200] [seed=7000] [K as JSON, good only]
//   LANES=3 (default) splits the games over that many processes; GAME=<folder> plays another copy of the game
//   node tests/race.js targets [games=200]      the table: Short and Standard, 2 and 3 rivals, both people
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const dir = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..');

function games(who, years, farms, N, seed0, Kover) {
  const ctx = vm.createContext({ console });
  for (const f of ['engine.js', 'bots.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'good-player.js'), 'utf8'), ctx, { filename: 'good-player.js' });
  const CM = ctx.CM, Bot = ctx.CMBot, Good = ctx.CMGood;
  if (Kover) Object.assign(Good.K, Kover);
  const W = (st, F) => CM.worthParts(F, st).total;
  const out = { n: 0, win: 0, me: [], mePre: [], best: [], gapPre: [], riv: [], under: 0, slid: 0, rivals: 0, books: {}, rbooks: {}, style: {} };
  for (let g = 0; g < N; g++) {
    let st = CM.newGame(seed0 + g, { years, farms, name: 'Me', meLast: true }), n = 0, pre = null, yearAgo = null;
    while (!st.over && n++ < 60000) {
      const p = CM.actor(st);
      if (pre === null && st.t === st.end - 1) { pre = W(st, st.farms[0]) - Math.max(...st.farms.slice(1).map(F => W(st, F))); out.mePre.push(W(st, st.farms[0])); }
      if (yearAgo === null && st.t === st.end - 4) yearAgo = st.farms.map(F => W(st, F));
      const a = p !== 0 ? Bot.act(st, p) : who === 'good' ? Good.play(st, 0) : beginner(CM, Bot, st);
      const why = CM.check(st, p, a); if (why) throw new Error(`seat ${p} chose an illegal action: ${why} ${JSON.stringify(a)}`);
      st = CM.apply(st, p, a);
    }
    if (!st.over) throw new Error('a game did not end: seed ' + (seed0 + g));
    out.n++; out.me.push(W(st, st.farms[0])); out.gapPre.push(pre); if (st.final[0].f === 0) out.win++;
    const rs = st.farms.slice(1).map(F => W(st, F)); out.best.push(Math.max(...rs));
    for (const F of st.farms.slice(1)) {
      const w = W(st, F); out.riv.push(w); out.rivals++; if (w < 141) out.under++; if (yearAgo && w < yearAgo[F.id]) out.slid++;
      const S = out.style[F.style] = out.style[F.style] || { n: 0, w: 0, first: 0 }; S.n++; S.w += w; if (st.final[0].f === F.id) S.first++;
      for (const k in F.books) out.rbooks[k] = (out.rbooks[k] || 0) + F.books[k];
    }
    for (const k in st.farms[0].books) out.books[k] = (out.books[k] || 0) + st.farms[0].books[k];
  }
  return out;
}

// the beginner's next action (see the top of this file)
function beginner(CM, Bot, st) {
  const F = st.farms[0], ok = a => CM.check(st, 0, a) === null;
  const bills = () => CM.billTotal(st, F, []);
  if (F.trip) {
    for (const k of CM.hatchKinds(F)) if (k.price > CM.eggPrice(st) && F.hdz < CM.HATCH_DZ) { const a = { t: 'sellHatch', kind: k.kind, dz: 1 }; if (ok(a)) return a; }
    const dz = Math.floor(CM.eggTotal(F) / 12); if (dz > 0 && ok({ t: 'sellEggs', dz })) return { t: 'sellEggs', dz };
    const need = Math.max(0, CM.feedNeed(F, st.t) + 1 - F.feed);
    for (let n = need; n > 0; n--) { const a = { t: 'buy', item: 'feed', n }; if (ok(a)) return a; }
    const T = F.trip, got = T.bought.filter(x => /hen/.test(x)).length;
    if (!got && st.end - st.t > 2 && CM.freeRoom(F) >= 2) for (const br of ['red', 'barred', 'leghorn']) for (const n of [2, 1]) { const a = { t: 'buy', item: 'hen', breed: br, n }; if (F.cash - n * CM.buyPrice(st, 'hen', br) >= bills() + 15 + CM.bagPrice(st) && ok(a)) return a; }
    return { t: 'back' };
  }
  if (CM.nestN(F)) return { t: 'collect', how: 'all' };
  if (CM.isFair(st.t)) { const g = CM.FAIRG_KEYS.find(x => !F.fg || F.fg[x] == null); if (g) return { t: 'fairgame', g, pts: 1 }; }
  // the top line: tonight's animal, the fix it names, when there is $10 left after it
  const spend = c => F.cash - c >= 10, n = F.next, P = n && CM.PRED[n.type];
  if (P && P.ground && n.edge) for (let l = 0; l < CM.laneCount(F, n.edge); l++) { const a = Bot.laneFix(F, n.type, n.edge, l, 'grower', spend); if (a && ok(a)) return a; }
  if (P && !P.ground) for (const H of CM.homes(F)) if (H.birds.length) for (const rk of H.runs) if (!F.lot[rk].net && spend(CM.UP.net.p)) { const a = { t: 'up', k: 'net', at: rk }; if (ok(a)) return a; }
  if (st.ctr && CM.signedN(st, F) < 1) for (const c of st.ctr.cs) { const a = { t: 'sign', k: c.k }; if (!c.res && c.due > st.t && ok(a)) return a; }
  for (const H of CM.homes(F)) if (!H.pond && H.birds.length && CM.cleanOf(F, H.key).lvl <= 2.5) { const a = { t: 'clean', k: H.key, how: 'self', score: 0.6 }; if (ok(a)) return a; }
  for (const b of F.birds) if (F.pets < CM.PETS && b.pt !== st.t) { const a = { t: 'pet', id: b.id }; if (ok(a)) return a; }
  for (const H of CM.homes(F)) if (H.crowded && F.cash >= bills() + CM.BUILD.run.p) for (const k of [H.key].concat(H.runs)) for (const nb of CM.near(k)) { const a = { t: 'build', k: 'run', at: nb, own: H.key }; if (ok(a)) return a; }
  for (const b of F.birds) if (b.br && !b.sit && ok({ t: 'unbrood', id: b.id })) return { t: 'unbrood', id: b.id };
  // room for two more hens: a run with $20 to spare, a second coop with $60 to spare (never in the last half year)
  if (st.end - st.t > 2 && !F.tripped && CM.freeRoom(F) < 2) {
    if (F.cash >= bills() + CM.BUILD.run.p + 20) for (const H of CM.homes(F)) if (!H.pond && H.runs.length < CM.MAX_RUNS) for (const k of [H.key].concat(H.runs)) for (const nb of CM.near(k)) { const a = { t: 'build', k: 'run', at: nb, own: H.key }; if (ok(a)) return a; }
    if (F.cash >= bills() + CM.BUILD.coop.p + 60) for (let r = 1; r < F.H - 1; r++) for (let c = 0; c < CM.W; c++) { const a = { t: 'build', k: 'coop', at: CM.key(r, c) }; if (!CM.near(CM.key(r, c)).some(k => F.lot[k]) && ok(a)) return a; }
  }
  if (!F.tripped) return { t: 'go' };
  const skip = []; while (CM.billTotal(st, F, skip) > F.cash) { const x = CM.bills(st, F).filter(x => skip.indexOf(x.id) < 0).pop(); if (!x) break; skip.push(x.id); }
  return { t: 'end', skip };
}

function merge(parts) {
  const o = parts[0];
  for (const p of parts.slice(1)) {
    for (const k of ['me', 'mePre', 'best', 'gapPre', 'riv']) o[k].push(...p[k]);
    for (const k of ['n', 'win', 'under', 'slid', 'rivals']) o[k] += p[k];
    for (const b of ['books', 'rbooks']) for (const k in p[b]) o[b][k] = (o[b][k] || 0) + p[b][k];
    for (const s in p.style) { const S = o.style[s] = o.style[s] || { n: 0, w: 0, first: 0 }; S.n += p.style[s].n; S.w += p.style[s].w; S.first += p.style[s].first; }
  }
  return o;
}
// N games over LANES processes (each lane its own seeds)
function race(who, years, farms, N, seed0, Kover) {
  const lanes = Math.max(1, Math.min(+process.env.LANES || 3, N)), per = Math.ceil(N / lanes);
  return Promise.all(Array.from({ length: lanes }, (x, i) => new Promise((res, rej) => {
    const n = Math.min(per, N - i * per); if (n <= 0) return res(null);
    cp.execFile(process.execPath, [__filename, 'lane', who, years, farms, n, seed0 + i * per, JSON.stringify(Kover || null)], { maxBuffer: 1 << 26, env: process.env }, (e, so, se) => e ? rej(new Error(se || e.message)) : res(JSON.parse(so)));
  }))).then(parts => merge(parts.filter(Boolean)));
}
const avg = a => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0;
const pctl = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)];
const sum = o => ({ n: o.n, win: Math.round(100 * o.win / o.n), me: avg(o.me), mePre: avg(o.mePre), best: avg(o.best), rivals: avg(o.riv), ahead: avg(o.gapPre), far: Math.round(100 * o.gapPre.filter(x => x > 100).length / o.n),
  under: +(100 * o.under / o.rivals).toFixed(1), slid: +(100 * o.slid / o.rivals).toFixed(1) });
function line(who, years, farms, o) {
  const s = sum(o);
  return `${who === 'good' ? 'good player' : 'beginner   '} ${years === 2 ? 'Short   ' : years === 3 ? 'Standard' : years + ' years '} ${farms - 1} rivals, ${s.n} games: wins ${s.win} in 100; ends $${s.me} (rivals: best $${s.best}, all $${s.rivals}); ` +
    `at the dawn of the last season $${Math.abs(s.ahead)} ${s.ahead >= 0 ? 'ahead of' : 'behind'} the best rival (over $100 ahead in ${s.far} of 100); rivals under $141 at the end: ${s.under} in 100; lower than a year before: ${s.slid} in 100`;
}
module.exports = { race, games, sum, line, avg, pctl };

if (require.main === module) (async () => {
  const A = process.argv.slice(2);
  if (A[0] === 'lane') { console.log(JSON.stringify(games(A[1], +A[2], +A[3], +A[4], +A[5], JSON.parse(A[6] || 'null')))); return; }
  if (A[0] === 'targets') {
    const N = +A[1] || 200;
    for (const years of [2, 3]) for (const farms of [3, 4]) for (const who of ['good', 'new']) console.log(line(who, years, farms, await race(who, years, farms, N, 7000)));
    return;
  }
  const who = A[0] || 'good', years = +A[1] || 2, farms = +A[2] || 4, N = +A[3] || 200, seed0 = +A[4] || 7000, K = A[5] ? JSON.parse(A[5]) : null;
  const o = await race(who, years, farms, N, seed0, K), r = (q, d) => Object.keys(q).sort().map(k => `${k} ${Math.round(q[k] / d)}`).join(', ');
  console.log(line(who, years, farms, o) + (K ? ' ' + JSON.stringify(K) : ''));
  console.log(`  the person's worth: 10th ${pctl(o.me, 0.1)}, middle ${pctl(o.me, 0.5)}, 90th ${pctl(o.me, 0.9)}; $555 or more in ${Math.round(100 * o.me.filter(x => x >= 555).length / o.n)} of 100 games`);
  console.log(`  the person's books a game: ${r(o.books, o.n)}`);
  console.log(`  a rival's books a game:    ${r(o.rbooks, o.rivals)}`);
  console.log('  rivals by style: ' + Object.keys(o.style).sort().map(k => `${k} ends $${Math.round(o.style[k].w / o.style[k].n)}, wins ${Math.round(100 * o.style[k].first / o.style[k].n)} in 100`).join('; '));
})().catch(e => { console.error(e.stack || e); process.exit(1); });
