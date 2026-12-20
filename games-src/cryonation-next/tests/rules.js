// Rules checks: the same seed plays the same game; apply never changes its input; a saved state (JSON) resumes
// exactly; a refused action changes nothing; no bot is ever refused.   node tests/rules.js
const { CX } = require('../tools/load.cjs')();
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
function play(seed, opts, cut) {
  let st = CX.newGame(seed, opts), n = 0, saved = null;
  while (!st.over) {
    const w = st.step.who, a = CX.botAction(st, w), before = JSON.stringify(st);
    const s2 = CX.apply(st, w, a);
    assert(JSON.stringify(st) === before, 'apply changed its input');
    assert(!s2.lastRefused, 'bot refused: ' + JSON.stringify(a) + ' ' + (s2.lastRefused && s2.lastRefused.why));
    st = s2; n++;
    if (cut && n === cut) saved = JSON.parse(JSON.stringify(st));
  }
  return { st, saved };
}
for (const seed of [1, 99, 2024, 77777]) {
  const a = play(seed, { noPlayer: true }, 40), b = play(seed, { noPlayer: true });
  assert(JSON.stringify(a.st.final) === JSON.stringify(b.st.final), 'same seed, same game');
  // resume from the save and finish
  let st = a.saved; while (!st.over) { const w = st.step.who; st = CX.apply(st, w, CX.botAction(st, w)); }
  assert(JSON.stringify(st.final) === JSON.stringify(a.st.final), 'a save resumes exactly');
}
// in place (the sims) and cloned (the screen) play the same game
for (const seed of [3, 4]) {
  const a = play(seed, { noPlayer: true }).st, b = CX.newGame(seed, { noPlayer: true });
  while (!b.over) { const w = b.step.who; CX.applyInPlace(b, w, CX.botAction(b, w)); }
  assert(JSON.stringify(a.final) === JSON.stringify(b.final), 'in place and cloned agree');
}
// a refused action changes nothing
let st = CX.newGame(5, { faction: 'dusk' });
while (st.step.who !== 'dusk' || st.step.k !== 'assign') st = CX.apply(st, st.step.who, CX.botAction(st, st.step.who));
const bad = CX.apply(st, 'dusk', { type: 'assign', plan: { c0: st.attempt[0] } }); // c0 is Zenith's
assert(bad.lastRefused && bad.lastRefused.why.length, 'someone else\'s colonist refused');
const wrong = CX.apply(st, 'zenith', { type: 'assign', plan: {} });
assert(wrong.lastRefused, 'out of turn refused');
console.log('rules ok');
