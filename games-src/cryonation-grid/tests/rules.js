// Rules checks: same seed same game; apply never changes its input; a saved state (JSON) resumes exactly; in-place and
// copying play agree; refusals change nothing; no bot is ever refused; the Reckoning reveals everything.  node tests/rules.js
const { CG, D } = require('../tools/load.cjs')();
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
function play(seed, opts, cut) {
  let st = CG.newGame(seed, opts), n = 0, saved = null;
  while (!st.over) {
    const w = st.step.who, a = CG.botAction(st, w), before = JSON.stringify(st);
    const s2 = CG.apply(st, w, a);
    assert(JSON.stringify(st) === before, 'apply changed its input');
    assert(!s2.lastRefused, 'bot refused: ' + JSON.stringify(a) + ' ' + (s2.lastRefused && s2.lastRefused.why));
    st = s2; n++;
    if (cut && n === cut) saved = JSON.parse(JSON.stringify(st));
  }
  return { st, saved };
}
for (const seed of [1, 99, 2024, 77777]) {
  const a = play(seed, { noPlayer: true }, 60), b = play(seed, { noPlayer: true });
  assert(JSON.stringify(a.st.final) === JSON.stringify(b.st.final), 'same seed, same game');
  let st = a.saved; while (!st.over) { const w = st.step.who; st = CG.apply(st, w, CG.botAction(st, w)); }
  assert(JSON.stringify(st.final) === JSON.stringify(a.st.final), 'a save resumes exactly');
  assert(a.st.game === 'cryonation-grid', 'the save names its game');
}
for (const seed of [3, 4]) {
  const a = play(seed, { noPlayer: true }).st, b = CG.newGame(seed, { noPlayer: true });
  while (!b.over) { const w = b.step.who; CG.applyInPlace(b, w, CG.botAction(b, w)); }
  assert(JSON.stringify(a.final) === JSON.stringify(b.final), 'in place and copied agree');
}
// a player seat: the bots answer for it, and the game plays through
{ const r = play(5, {}); assert(r.st.over && r.st.player === 's0', 'a game with a player seat plays through'); }
// refusals change nothing
{
  let st = CG.newGame(6, {});
  while (!(st.step.who === 's0' && st.step.k === 'place')) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  const before = JSON.stringify(st.step);
  let r = CG.apply(st, 's0', { type: 'place', bid: 'extractor', x: 0, y: 0, rot: 0 });
  assert(r.lastRefused && /land/.test(r.lastRefused.why) && JSON.stringify(r.step) === before, 'cannot place on closed land');
  r = CG.apply(st, 's0', { type: 'place', bid: 'fusion', x: 1, y: 1, rot: 0 });
  assert(r.lastRefused, 'only the starting buildings at the start');
  r = CG.apply(st, 's1', { type: 'place', bid: 'extractor', x: 1, y: 1, rot: 0 });
  assert(r.lastRefused && /turn/.test(r.lastRefused.why), 'out of turn refused');
  st = CG.apply(st, 's0', { type: 'place', bid: 'extractor', x: 1, y: 1, rot: 0 });
  r = CG.apply(st, 's0', { type: 'place', bid: 'hydro', x: 1, y: 1, rot: 0 });
  assert(r.lastRefused && /built/.test(r.lastRefused.why), 'cannot build on a building');
  st = CG.apply(st, 's0', { type: 'place', bid: 'hydro', x: 2, y: 1, rot: 0 });
  while (!(st.step.who === 's0' && st.step.k === 'assign')) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  const other = Object.values(st.col).find(c => c.owner === 's1');
  r = CG.apply(st, 's0', { type: 'assign', plan: { [other.id]: 'rest' } });
  assert(r.lastRefused, 'cannot send someone else\'s colonist');
  const mine = Object.values(st.col).filter(c => c.owner === 's0'), ex = Object.values(st.B).find(b => b.owner === 's0' && b.id === 'extractor');
  r = CG.apply(st, 's0', { type: 'assign', plan: { [mine[0].id]: 'b:' + ex.iid, [mine[1].id]: 'b:' + ex.iid, [mine[2].id]: 'b:' + ex.iid } });
  assert(r.lastRefused && /places/.test(r.lastRefused.why), 'a building holds only its places');
  while (!(st.step.who === 's0' && st.step.k === 'build')) st = CG.apply(st, st.step.who, CG.botAction(st, st.step.who));
  r = CG.apply(st, 's0', { type: 'build', bid: 'fcore', x: 1, y: 1, rot: 0 });
  assert(r.lastRefused && /needs/.test(r.lastRefused.why), 'the tech tree holds Tier 3 back');
}
// the Reckoning: a colony pushed to full Doubt reveals every loyalty and sets the ending by the round
{
  let seen = 0;
  for (const seed of [11, 12, 13, 14, 15, 16, 17, 18]) {
    let st = CG.newGame(seed, { noPlayer: true });
    while (!st.over) {
      const w = st.step.who, k = st.step.k; let a = CG.botAction(st, w);
      if (k === 'order') a = { type: 'order', choice: st.fear && st.fear.id === 'quiet' ? 'defy' : 'expose' };
      if (k === 'find') a = { type: 'find', choice: 'share' };
      const was = st.reckoned; st = CG.apply(st, w, a); assert(!st.lastRefused, 'seeker refused ' + JSON.stringify(a) + (st.lastRefused && st.lastRefused.why));
      if (!was && st.reckoned) {
        seen++;
        assert(Object.values(st.col).every(c => c.lk), 'the Reckoning reveals every loyalty');
        const e = st.reckoned <= 4 ? 'peace' : st.reckoned <= 8 ? 'uprising' : 'toolate';
        assert(st.ending === e, 'the ending follows the round');
        assert(st.core && st.core.ai, 'the AI core changes hands');
      }
      if (st.reckoned && st.step && st.step.k === 'order') assert(false, 'no orders once the AI is shut down');
    }
    assert(JSON.stringify(st.final.map(x => x.score)) === JSON.stringify(st.final.map(x => CG.finalScore(st, x.s))), 'final scores follow the ending');
  }
  assert(seen >= 4, 'exposing and sharing brings on the Reckoning (' + seen + '/8)');
}
console.log('rules ok');
