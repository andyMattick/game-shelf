// node tests/regress-eastern-simul.js [game-dir] [first-seed] [wars]: the Eastern front in simultaneous rounds (the
// lobby's default). Germany used to need 5 of the 14 victory cities and start with 6, so it was winning before it moved.
//   1. at every target Germany has to end with more cities than it starts with, in short wars and to the finish;
//   2. a war saved before the change keeps the target it was begun with;
//   3. the Axis wins 40-60% of 160 seeded all-bot short wars at the standard target.
// game-dir defaults to the live shelf copy. 4 worker processes, about 3 minutes (part 3 only: pass two halves by seed).
const path = require('path'), { fork } = require('child_process');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../../../game-shelf/games/iron-fronts')), from = +process.argv[3] || 5000, N = +process.argv[4] || 160;
const E = require(path.join(dir, 'engine.js')), Bots = require(path.join(dir, 'bots.js'));
const start = (seed, options) => E.newGame({ theater: 'eastern', seed, players: [{ name: 'Bot0', bot: true }, { name: 'Bot1', bot: true }], options: Object.assign({ simul: true, length: 'short', rounds: 8 }, options) });
if (process.env.IF_W != null) {
  const out = [];
  for (let g = from + +process.env.IF_W; g < from + N; g += 4) {
    let st = start(g * 7919 + 13, { bombing: g % 4 !== 1, aid: g % 7 !== 2 }), k = 0;
    while (st.phase === 'play' && k++ < 60000) { const pw = E.actor(st), a = Bots.botAction(st, pw); if (!a) break; st = E.apply(st, pw, a); }
    out.push({ over: st.phase === 'over', axis: st.winner === 'axis' });
  }
  process.send(out, () => process.exit(0));
} else {
  let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
  for (const target of ['easier', 'standard', 'harder']) {
    const st = start(1, { target }), V = E.vic('eastern', st.opts), has = E.vcCount(st, 'axis');
    ok(V.axisShort > has && V.axisFinish > has && V.capAxis > has, `${target}: Germany starts with ${has} and needs ${V.axisShort} (short), ${V.axisFinish} (to the finish), ${V.capAxis} (on time)`);
  }
  const old = E.vic('eastern', { simul: true, length: 'short', rounds: 8, target: 'standard' });
  ok(old.axisShort === 5, `a war saved before the change still needs the 5 it was begun with (${old.axisShort})`);
  Promise.all([0, 1, 2, 3].map(w => new Promise(res => { const c = fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { IF_W: w }) }); let r = []; c.on('message', m => { r = m; }); c.on('exit', () => res(r)); }))).then(rs => {
    const all = rs.flat(), wins = all.filter(r => r.axis).length, pc = 100 * wins / Math.max(1, all.length);
    ok(all.length === N && all.every(r => r.over), `all ${N} wars played to the end`);
    ok(pc >= 40 && pc <= 60, `the Axis wins 40-60% (${wins} of ${all.length}, ${pc.toFixed(1)}%)`);
    console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
  });
}
