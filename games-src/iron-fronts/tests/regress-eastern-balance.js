// node tests/regress-eastern-balance.js [game-dir]: regression test for the Eastern-front balance report (Dec 20, 2026:
// "Iron Fronts, Eastern front: the Axis won 62% of 200 new wars, mostly thanks to the Anvil commander").
// Plays a fixed set of 600 seeded all-bot Eastern wars, exactly as tests/sim.js does (same seeds formula, same mixed
// options, take turns): the report's seeds (sim.js offset 1000, 200 wars) and 400 more (offset 7000). It checks
//   1. the Axis wins 40-55% of them;
//   2. the Anvil wins no more than 10 points above the Axis average of the other Eastern commanders.
// game-dir defaults to the live shelf copy (game-shelf/games/iron-fronts), which is what players get; pass
// games-src/iron-fronts (or any copy) to test another. Runs in up to 4 worker processes (about 5 minutes).
// Exit code 1 if either check fails.
const path = require('path'), os = require('os'), { fork } = require('child_process');
const SEEDS = [[1000, 200], [7000, 400]];
const AXIS_LO = 40, AXIS_HI = 55, ANVIL_MARGIN = 10;

if (process.env.IF_REGRESS_WORKER) {
  const dir = process.env.IF_REGRESS_WORKER, E = require(path.join(dir, 'engine.js')), Bots = require(path.join(dir, 'bots.js'));
  process.on('message', ({ from, to }) => {
    const out = [];
    for (let g = from; g < to; g++) {
      const options = { length: g % 5 === 3 ? 'finish' : 'short', bombing: g % 4 !== 1, aid: g % 7 !== 2 };
      let st = E.newGame({ theater: 'eastern', seed: g * 7919 + 13, players: [{ name: 'Bot0', bot: true }, { name: 'Bot1', bot: true }], options });
      let k = 0;
      while (st.phase === 'play' && k++ < 60000) { const pw = E.actor(st), a = Bots.botAction(st, pw); if (!a) break; st = E.apply(st, pw, a); }
      const axis = st.players.find(p => p.team === 'axis');
      out.push({ g, over: st.phase === 'over', winner: st.winner, axisPersona: axis && axis.persona });
    }
    process.send(out); process.exit(0);
  });
} else {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '../../../game-shelf/games/iron-fronts'));
  const jobs = []; for (const [off, n] of SEEDS) for (let g = off; g < off + n; g += 25) jobs.push({ from: g, to: Math.min(off + n, g + 25) });
  const results = []; const t0 = Date.now();
  const worker = () => new Promise(res => {
    const next = () => {
      const job = jobs.shift(); if (!job) return res();
      const w = fork(__filename, [], { env: Object.assign({}, process.env, { IF_REGRESS_WORKER: dir }) });
      w.on('message', r => results.push(...r)); w.on('exit', next); w.send(job);
    };
    next();
  });
  Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, worker)).then(() => {
    let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
    const n = results.length, unfinished = results.filter(r => !r.over).length, axis = results.filter(r => r.winner === 'axis').length;
    const by = {}; for (const r of results) { const b = by[r.axisPersona] || (by[r.axisPersona] = [0, 0]); b[1]++; if (r.winner === 'axis') b[0]++; }
    const pc = (w, g) => 100 * w / Math.max(1, g);
    console.log(`${path.relative(process.cwd(), dir) || '.'}: ${n} Eastern wars in ${((Date.now() - t0) / 1000).toFixed(0)}s | Axis ${axis} (${pc(axis, n).toFixed(1)}%) | ` +
      Object.entries(by).sort().map(([k, [w, g]]) => `${k} ${w}/${g} (${pc(w, g).toFixed(1)}%)`).join(', '));
    ok(n === 600 && unfinished === 0, `all 600 wars played to the end (${n} played, ${unfinished} unfinished)`);
    const ax = pc(axis, n);
    ok(ax >= AXIS_LO && ax <= AXIS_HI, `the Axis wins ${AXIS_LO}-${AXIS_HI}% (${ax.toFixed(1)}%)`);
    const anv = by.anvil || [0, 0], rest = Object.entries(by).filter(([k]) => k !== 'anvil').reduce((s, [, [w, g]]) => [s[0] + w, s[1] + g], [0, 0]);
    const a = pc(anv[0], anv[1]), o = pc(rest[0], rest[1]);
    ok(anv[1] > 0 && a <= o + ANVIL_MARGIN, `the Anvil wins no more than ${ANVIL_MARGIN} points above the other Axis commanders (Anvil ${a.toFixed(1)}%, others ${o.toFixed(1)}%, gap ${(a - o).toFixed(1)})`);
    console.log(fails ? fails + ' failed' : 'all passed');
    process.exit(fails ? 1 : 0);
  });
}
