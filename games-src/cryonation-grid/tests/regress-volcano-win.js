// Regression (Andy, 2026-12-22, the Volcano update): winning. Andy: "can i verify that when we say faction control
// (let's say red has 55 cubes at the end of the game), we look through each player to see how many red citizens
// each player has at the end of the game? maybe bonus points for buildings run by red on my mat." Holds:
//   1. after round 10: the cubes left per colour; the 3 biggest colours pay, the smallest pays nothing (tied for
//      last: the one with more cubes drawn out is last; still tied, none of the tied pays)
//   2. control of a colour = 1 per living awake citizen of that faction + 1 per building on your board one of them
//      runs at the end; the top 3 split that colour's cubes 1/2, 1/3, 1/6 (ties: higher standing bar in that colour,
//      then share the places); no control, nothing. CG.control(st) gives it, and a recount from the state agrees
//   3. the secret goal: one card each at setup from the 6 (no two leaders the same), the side (AI or planet) chosen
//      secretly after round 3 (a 'side' step for each leader at the start of round 4, none before), paid in 3 steps
//      (3, 6, 10 points); CG.goalProgress(st, s)
//   4. the score = what the colours pay + the goal's points; the end screen's lines (CG.scoreParts) add up to it;
//      the winner has the top score
//   5. gone: the Reckoning, the truth deck, the four endings and the collaborator penalty (no 'reckoning' or 'truth'
//      event, no X.endings, X.truths or X.collaborator)
//   6. a save from before this update is retired, not crashed: CG.retired(oldState) is true; a new game is not
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-win.js
const { CG, D, SEATS, JOBS, FAC, play, checker, fn } = require('./volcano-lib');
const fs = require('fs'), path = require('path');
const { ok, done } = checker();
const W = [3, 2, 1];
function recount(st) {
  const left = {}, out = {};
  for (const j of JOBS) { left[j] = 0; out[j] = (st.cubesOut || {})[j] || 0; }
  for (const c of st.bag) left[c.job]++;
  const ord = JOBS.slice().sort((a, b) => left[b] - left[a]), low = left[ord[3]], tied = JOBS.filter(j => left[j] === low);
  let noPay = [];
  if (tied.length === 1) noPay = tied; else { const mo = Math.max(...tied.map(j => out[j])), t2 = tied.filter(j => out[j] === mo); noPay = t2.length === 1 ? t2 : tied; }
  const pay = {}; for (const s of SEATS) pay[s] = 0;
  for (const j of JOBS) {
    if (noPay.indexOf(j) >= 0) continue;
    const k = FAC[j], v = {};
    for (const s of SEATS) v[s] = CG.awake(st, s).filter(c => c.loyal === k).length + CG.blds(st, s).filter(b => b.crew.some(i => st.col[i] && st.col[i].state === 'awake' && st.col[i].loyal === k)).length;
    const l = SEATS.filter(s => v[s] > 0).sort((a, b) => v[b] - v[a] || st.P[b].tr[k] - st.P[a].tr[k]);
    let i = 0;
    while (i < l.length && i < 3) {
      const grp = l.filter(s => v[s] === v[l[i]] && st.P[s].tr[k] === st.P[l[i]].tr[k]);
      let w = 0; for (let q = i; q < Math.min(3, i + grp.length); q++) w += W[q];
      for (const s of grp) pay[s] += left[j] * w / 6 / grp.length;
      i += grp.length;
    }
  }
  return { left, noPay, pay };
}
const R = { games: 0, err: [], ctlBad: [], payBad: [], goalBad: [], sideBad: [], scoreBad: [], partsBad: [], gone: [], sides: { ai: 0, planet: 0 }, sideSteps: 0, early: [] };
for (let g = 1; g <= 8; g++) {
  try {
    const st = play(g * 1777 + 5, {
      before(st, who, a) {
        if (st.step.k === 'side') { R.sideSteps++; if (st.round !== 4) R.early.push(`side asked in round ${st.round}`); if (a.side) R.sides[a.side]++; }
        if (st.round <= 3 && SEATS.some(s => st.P[s].side)) R.early.push(`a side chosen in round ${st.round}`);
      },
      after(st) { for (const e of st.ev) if (e.t === 'reckoning' || e.t === 'truth' || e.t === 'harvest') R.gone.push(e.t); }
    });
    R.games++;
    // goals
    const goals = SEATS.map(s => st.P[s].goal);
    if (new Set(goals).size !== 4 || goals.some(x => !D.goals || !D.goals[x])) R.goalBad.push(`g${g}: goals ${goals}`);
    for (const s of SEATS) if (['ai', 'planet'].indexOf(st.P[s].side) < 0) R.sideBad.push(`g${g}: ${s} side ${st.P[s].side}`);
    if (!fn('control') || !fn('goalProgress') || !fn('scoreParts') || !fn('finalScore')) { R.ctlBad.push('CG.control / goalProgress missing'); continue; }
    const C = CG.control(st), rc = recount(st);
    for (const j of JOBS) if (C.left[j] !== rc.left[j]) R.ctlBad.push(`g${g}: ${j} left ${C.left[j]} vs ${rc.left[j]}`);
    if (JSON.stringify((C.noPay || []).slice().sort()) !== JSON.stringify(rc.noPay.slice().sort())) R.ctlBad.push(`g${g}: no pay ${C.noPay} vs ${rc.noPay}`);
    for (const s of SEATS) {
      const pays = JOBS.reduce((a, j) => a + ((C.pay[s] || {})[j] || 0), 0);
      if (Math.abs(pays - Math.round(rc.pay[s])) > JOBS.length) R.payBad.push(`g${g} ${s}: pays ${pays}, recount ${rc.pay[s].toFixed(2)}`);
      const gp = CG.goalProgress(st, s), steps = D.goals[st.P[s].goal][st.P[s].side].steps;
      const n = gp.n[st.P[s].side], want = n >= steps[2] ? 10 : n >= steps[1] ? 6 : n >= steps[0] ? 3 : 0;
      if (gp.pts !== want) R.goalBad.push(`g${g} ${s}: ${gp.n[st.P[s].side]} on ${st.P[s].goal}/${st.P[s].side} gives ${gp.pts}, want ${want}`);
      const sc = CG.finalScore(st, s);
      if (sc !== pays + gp.pts) R.scoreBad.push(`g${g} ${s}: score ${sc}, colours ${pays} + goal ${gp.pts}`);
      const parts = CG.scoreParts(st, s).reduce((a, x) => a + x.n, 0);
      if (parts !== sc) R.partsBad.push(`g${g} ${s}: lines ${parts}, score ${sc}`);
    }
    if (st.final[0].s !== st.winner || st.final[0].score < Math.max(...SEATS.map(s => CG.finalScore(st, s)))) R.scoreBad.push(`g${g}: winner ${st.winner}`);
  } catch (e) { R.err.push(`g${g}: ${String(e.message || e).slice(0, 160)}`); }
}
ok(!R.err.length, 'the games play through' + (R.err.length ? ': ' + R.err.slice(0, 2).join(' | ') : ''));
ok(R.games && !R.ctlBad.length, `control and the cubes left per colour; the smallest colour pays nothing (${R.ctlBad.slice(0, 3).join(' | ')})`);
ok(R.games && !R.payBad.length, `the top 3 split each paying colour 1/2, 1/3, 1/6 (${R.payBad.slice(0, 3).join(' | ')})`);
ok(R.games && !R.goalBad.length, `one secret goal each from the 6, paid 3 / 6 / 10 by its steps (${R.goalBad.slice(0, 3).join(' | ')})`);
ok(R.games && R.sideSteps >= 4 * R.games && !R.sideBad.length && !R.early.length, `the side is chosen after round 3, in round 4 (${R.sideSteps} side steps; ${R.sideBad.concat(R.early).slice(0, 3).join(' | ')})`);
ok(R.games && !R.scoreBad.length && !R.partsBad.length, `the score is colours + goal, the end lines add up, the top score wins (${R.scoreBad.concat(R.partsBad).slice(0, 3).join(' | ')})`);
ok(!R.gone.length && !D.endings && !D.truths && D.collaborator == null, `no Reckoning, truth deck, endings or collaborator penalty (${[...new Set(R.gone)].join(', ')}${D.endings ? ' X.endings' : ''}${D.truths ? ' X.truths' : ''})`);
// a tie-for-last unit check
if (fn('control')) {
  const st = CG.newGame(9, { noPlayer: true });
  st.bag = []; const put = (j, n) => { for (let i = 0; i < n; i++) st.bag.push({ id: 'x' + j + i, job: j }); };
  put('miner', 30); put('engineer', 25); put('farmer', 20); put('soldier', 20);
  st.cubesOut = { miner: 5, engineer: 5, farmer: 7, soldier: 3 };
  const C = CG.control(st);
  ok(JSON.stringify(C.noPay) === '["farmer"]', `tied for last: the one with more cubes drawn out pays nothing (${JSON.stringify(C.noPay)})`);
  st.cubesOut.soldier = 7; const C2 = CG.control(st);
  ok(JSON.stringify((C2.noPay || []).slice().sort()) === '["farmer","soldier"]', `still tied: neither pays (${JSON.stringify(C2.noPay)})`);
}
// old saves
{
  const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'old-r3-assign.json'), 'utf8')).payload.st;
  ok(fn('retired') && CG.retired(old) && !CG.retired(CG.newGame(3, {})), 'a save from before this update is retired; a new game is not');
}
done();
