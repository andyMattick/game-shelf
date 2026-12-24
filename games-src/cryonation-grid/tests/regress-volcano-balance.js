// Regression (Andy, 2026-12-22, the Volcano update): bots play for the new win, and no leader or side runs away with
// it. Over 300 seeded all-bot games (fewer with a number, for a quick look):
//   1. each colony leader wins 18-32% of the games
//   2. each side of the seesaw is chosen for a secret goal 35-65% of the time (was: which side was pleased; nobody is asked that now)
//   3. both goal sides are picked (each at least 20% of the picks)
//   4. the colour that pays nothing (last) is each of the four colours in some games (each at least 8%)
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-balance.js [games]
const { CG, D, SEATS, JOBS, play, checker, fn } = require('./volcano-lib');
const { ok, done } = checker();
const N = +(process.argv.find(a => /^\d+$/.test(a)) || 300);
const win = {}, sides = { ai: 0, planet: 0 }, last = {}; let err = null;
// the games are shared out over 4 processes (same seeds, same sums): node tests/regress-volcano-balance.js [games] --part=k
const PART = process.argv.find(a => /^--part=/.test(a)), K = PART ? +PART.slice(7) : 0;
const run = () => { for (let g = K + 1; g <= N && !err; g += 4) {
  try {
    const st = play(g * 7919 + 13, { before(st, who, a) { if (st.step.k === 'side' && a.side) sides[a.side]++; } });
    const L = st.P[st.winner].lead; win[L] = (win[L] || 0) + 1;
    if (fn('control')) for (const j of CG.control(st).noPay || []) last[j] = (last[j] || 0) + 1;
  } catch (e) { err = String(e.message || e).slice(0, 200); }
} };
if (PART) { run(); console.log(JSON.stringify({ win, sides, last, err })); process.exit(0); }
(async () => {
const { execFile } = require('child_process');
for (const r of await Promise.all([0, 1, 2, 3].map(k => new Promise((res, rej) => execFile(process.execPath, [__filename, String(N), '--part=' + k], (e, out) => (e ? rej(e) : res(JSON.parse(out.trim().split('\n').pop())))))))) {
  err = err || r.err; for (const [a, b] of [[win, r.win], [sides, r.sides], [last, r.last]]) for (const x of Object.keys(b)) a[x] = (a[x] || 0) + b[x];
}
const pc = (n, d) => Math.round(100 * n / Math.max(1, d));
ok(!err, 'the games play through' + (err ? ': ' + err : ''));
const ws = Object.keys(D.leaders).map(k => [k, pc(win[k] || 0, N)]);
ok(ws.every(([, p]) => p >= 18 && p <= 32), `each leader wins 18-32% (${ws.map(x => x.join(' ')).join(', ')})`);
const pt = sides.planet + sides.ai;
ok(pt > 0 && pc(sides.planet, pt) >= 35 && pc(sides.planet, pt) <= 65, `each side is somebody's goal 35-65% of the time (our own way ${pc(sides.planet, pt)}%, AI ${pc(sides.ai, pt)}% of ${pt})`);
const sd = sides.ai + sides.planet;
ok(sd > 0 && pc(sides.ai, sd) >= 20 && pc(sides.planet, sd) >= 20, `both goal sides are picked (AI ${pc(sides.ai, sd)}%, planet ${pc(sides.planet, sd)}%)`);
ok(JOBS.every(j => pc(last[j] || 0, N) >= 8), `the last colour is spread across all four (${JOBS.map(j => j + ' ' + pc(last[j] || 0, N) + '%').join(', ')})`);
done();
})();
