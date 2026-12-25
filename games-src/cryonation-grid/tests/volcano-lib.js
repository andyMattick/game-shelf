// Shared by the Volcano update's engine tests: seeded all-bot games with a hook before and after every action.
const { CG, D } = require('../tools/load.cjs')();
const SEATS = CG.SEATS, JOBS = ['miner', 'engineer', 'farmer', 'soldier'];
const FAC = { miner: 'forge', engineer: 'zenith', farmer: 'verdant', soldier: 'dusk' };
// play(seed, { before(st, who, a), after(st, prev, who, a), opts, until(st) }) -> st
function play(seed, h) {
  h = h || {};
  const st = CG.newGame(seed, h.opts || { noPlayer: true }); let n = 0;
  while (!st.over && !(h.until && h.until(st))) {
    const who = st.step.who, a = CG.botAction(st, who);
    if (h.before) h.before(st, who, a);
    const prev = h.after ? JSON.parse(JSON.stringify(st)) : null;
    CG.applyInPlace(st, who, a);
    if (st.lastRefused) throw new Error(`seed ${seed}: bot refused ${JSON.stringify(a)}: ${st.lastRefused.why} at ${st.step && st.step.k}`);
    if (h.after) h.after(st, prev, who, a);
    if (++n > 30000) throw new Error('runaway ' + seed);
  }
  return st;
}
function checker() {
  const fails = [];
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
  const done = () => { if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); } console.log('ok'); };
  return { ok, fails, done };
}
const fn = k => typeof CG[k] === 'function';
module.exports = { CG, D, SEATS, JOBS, FAC, play, checker, fn };
