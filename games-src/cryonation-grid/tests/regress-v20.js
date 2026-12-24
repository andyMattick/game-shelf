// Regression (Andy and family's play notes, 2026-12-24): the sums behind the screen, trading, private deals, greed at the
// ballot, and everybody choosing at the same time. Engine only. Do not loosen.  node tests/regress-v20.js
const { CG, D, SEATS, play, checker } = require('./volcano-lib.js');
const { ok, done } = checker(), clone = o => JSON.parse(JSON.stringify(o)), T4 = ['zenith', 'dusk', 'verdant', 'forge'];
const bad = { led: [], tr: [], night: [], wake: [], greed: [], swap: [] }; let burns = 0, swaps = 0, deals = 0, caught = 0, greeds = 0, elGreed = 0;
const things = st => D.market.things.map(k => SEATS.reduce((a, s) => a + CG.have(st, s, k), 0));
for (let g = 1; g <= 24; g++) play(g * 4099 + 7, {
  before(st, who, a) { if (a.type === 'offer') st._t = things(st).join(); },
  after(st, prev, who, a) {
    for (const k of ['food', 'o2', 'energy', 'metal', 'rare', 'art']) if (st.led.at[k] + st.led.l.filter(x => x.k === k).reduce((x, y) => x + y.n, 0) !== st.pot[k]) bad.led.push(`${g} r${st.round} ${k} after ${a.type}`);
    for (const s of SEATS) for (const k of T4) if (Object.values(st.P[s].trBy[k]).reduce((x, y) => x + y, 0) !== st.P[s].tr[k]) bad.tr.push(`${g} ${s} ${k}`);
    if (a.type === 'offer') { if (things(st).join() !== prev._t) bad.swap.push(g); }
    for (const e of st.ev) {
      if (e.t === 'swap') swaps++; if (e.t === 'dealt') deals++; if (e.t === 'caught') caught++; if (e.t === 'greed') greeds++;
      if (e.t === 'election') { if (Object.values(e.greed).some(Boolean)) elGreed++; if (SEATS.some(s => st.P[s].greed)) bad.greed.push(g); }
      if (e.t === 'burn') { burns++; const n = CG.tonight(prev); for (const k of ['food', 'o2', 'energy']) { const y = st.tally[k].rows.filter(r => ['eat', 'wake', 'power', 'pods', 'lines', 'order'].indexOf(r.g) >= 0).reduce((x, r) => x - r.n + r.miss, 0); if (prev.step.k === 'build' && a.type === 'done' && y !== n[k].all) bad.night.push(`${g} r${prev.round} ${k}: said ${n[k].all}, took ${y}`); } }
    }
    delete st._t;
  } });
ok(!bad.led.length, `the pot's lines always add up to what is in it (${bad.led.slice(0, 3)})`);
ok(!bad.tr.length, 'the parts of every standing number add up to it');
ok(burns > 200 && !bad.night.length, `"tonight" says exactly what the night then takes (${burns} nights) ${bad.night.slice(0, 3)}`);
ok(swaps > 20 && !bad.swap.length, `leaders trade, and nothing appears or disappears (${swaps} trades)`);
ok(deals > 10 && caught > 0 && caught < deals, `private deals happen, and some are found out (${caught} of ${deals})`);
ok(greeds > 10 && elGreed > 5 && !bad.greed.length, `greed counts at the next election and is then forgotten (${greeds} times, ${elGreed} elections)`);
{ // greed costs votes
  const st = CG.newGame(9, { noPlayer: true }); while (st.round < 2) CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who));
  const p = CG.ballot(st).pres, a = CG.ballot(st).votes[p]; st.P[p].greed = 4; ok(CG.ballot(st).votes[p] < a, 'a greedy leader gets fewer votes'); }
{ ok(!D.fear && !CG.czarOff, 'the fear deck is gone'); }
{ // everybody at once: two people act in either order, out of turn, and the game goes on the same way
  const drive = (seed, rev) => { const st = CG.newGame(seed, { humans: ['s0', 's2'] }); let n = 0, earlyN = 0, kinds = {};
    while (!st.over && st.round < 5) { let who = st.step.who; if (rev && CG.isHuman(st, who)) { const o = SEATS.slice().reverse().find(s => CG.isHuman(st, s) && s !== who && CG.stepFor(st, s)); if (o) { who = o; earlyN++; const x = CG.stepFor(st, o); kinds[x.k] = 1; } }
      const v = Object.assign({}, st, { step: CG.stepFor(st, who) }), a = CG.botAction(v, who); CG.applyInPlace(st, who, a); if (st.lastRefused) throw new Error(JSON.stringify(st.lastRefused)); if (++n > 9000) throw new Error('runaway'); }
    return { st, earlyN, kinds }; };
  const r = drive(21, 1); ok(r.earlyN > 40, `people act out of turn where the order doesn't matter (${r.earlyN} times: ${Object.keys(r.kinds)})`);
  ok(['wake', 'draft', 'commit', 'market', 'build'].every(k => r.kinds[k]), 'waking, cards, sending people, trading and building are all at the same time');
  const st = CG.newGame(5, { humans: ['s0', 's2'] }); while (st.step.k !== 'draft') CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who)); while (st.step.who !== 's0') CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who));
  const b = JSON.stringify(st); CG.stepFor(st, 's2'); ok(JSON.stringify(st) === b, 'looking for your choice changes nothing');
  const s1 = CG.apply(st, 's1', { type: 'draft', card: 'x' }); ok(!!s1.lastRefused && JSON.stringify(s1.todo) === JSON.stringify(st.todo), 'someone who has played already waits');
}
{ // an offer to a person is asked, and nothing moves until they say yes
  const st = CG.newGame(12, { humans: ['s0', 's2'] }); while (st.step.k !== 'market' || st.step.who !== 's0') CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who));
  st.P.s0.stash.metal = 5; st.P.s2.stash.goods = 3; const was = clone(st.P), o = { type: 'offer', to: 's2', give: { metal: 2 }, want: { goods: 1 } }, a = CG.apply(st, 's0', o);
  ok(a.step.k === 'answer' && a.step.who === 's2' && a.P.s0.stash.metal === 5, 'a person is asked first');
  const y = CG.apply(a, 's2', { type: 'answer', ok: true }), n = CG.apply(a, 's2', { type: 'answer', ok: false });
  ok(y.P.s0.stash.metal === 3 && y.P.s0.stash.goods === (was.s0.stash.goods || 0) + 1 && y.P.s2.stash.metal === was.s2.stash.metal + 2, 'yes: the things change hands');
  ok(JSON.stringify(n.P.s0.stash) === JSON.stringify(was.s0.stash) && JSON.stringify(n.P.s2.stash) === JSON.stringify(was.s2.stash), 'no: nothing moves');
  ok(!!CG.apply(st, 's0', { type: 'offer', to: 's2', give: { metal: 99 }, want: { goods: 1 } }).lastRefused, 'you can\'t offer what you don\'t have');
  let z = st; for (let i = 0; i < 2; i++) { z = CG.apply(z, 's0', o); if (z.step.k === 'answer') z = CG.apply(z, 's2', { type: 'answer', ok: false }); } ok(!!CG.apply(z, 's0', o).lastRefused, `${D.market.offers} offers a round`);
}
done();
