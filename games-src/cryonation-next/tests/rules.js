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
// step 3: a faction that exposes, shares and brings people home brings on the Reckoning; it reveals every loyalty,
// shuts the AI down and sets an ending; finds and meetings refuse anything but their own choices
{
  let found = 0, meets = 0, reck = 0, ends = {};
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    let st = CX.newGame(seed, { faction: 'verdant' });
    while (!st.over) {
      const w = st.step.who, k = st.step.k; let a = CX.botAction(st, w);
      if (w === 'verdant') { const p = { order: 'expose', find: 'share', meet: 'home' }[k]; if (p) a = { type: k, choice: p }; }
      if (k === 'find' || k === 'meet') { const r = CX.apply(st, w, { type: k, choice: 'nonsense' }); assert(r.lastRefused && JSON.stringify(r.step) === JSON.stringify(st.step), 'a bad ' + k + ' choice is refused'); k === 'find' ? found++ : meets++; }
      const before = st.reckoned; st = CX.apply(st, w, a); assert(!st.lastRefused, 'seeker refused');
      if (!before && st.reckoned) {
        reck++;
        assert(Object.values(st.col).every(c => c.state === 'dead' || c.state === 'lost' || (c.lk && c.loyal === c.fac)), 'the Reckoning reveals every loyalty');
        assert(['peace', 'uprising', 'toolate'].indexOf(st.ending) >= 0 && st.ending === CX.endingFor(st.reckoned), 'the ending follows the round');
      }
      if (st.reckoned && st.step && st.step.k === 'order') assert(false, 'no orders once the AI is shut down');
    }
    ends[st.ending] = 1;
    assert(st.ending && (st.ending !== 'ruin' || st.winner === 'zenith' || st.winner === null), 'an ending is set');
    assert(JSON.stringify(st.final.map(x => x.score)) === JSON.stringify(st.final.map(x => CX.finalScore(st, x.fac))), 'final scores follow the ending');
  }
  assert(found && meets && reck, `finds ${found}, meetings ${meets}, reckonings ${reck}`);
}
console.log('rules ok');
