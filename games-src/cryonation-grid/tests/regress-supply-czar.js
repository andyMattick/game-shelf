// Regression (Andy, 2026-12-24): "let's just make 1 czar for food/water. they lose the job if either one is lost. the
// supply guy should be able to specifically say WHICH missions he is sending food to. the mission czar can override, but
// if the mission fails because of that, it should be clear that it is his fault, not the food czar (and I believe the
// mission czar should lose his position if a majority of the missions fail?). food czar just loses if at the end, the
// colony went negative."
// Holds, over seeded all-bot games and set-up cases. Do not loosen.  node tests/regress-supply-czar.js
const { CG, D, SEATS, play, checker } = require('./volcano-lib.js');
const { ok, done } = checker(), clone = o => JSON.parse(JSON.stringify(o));
ok(D.CZ.indexOf('supply') >= 0 && D.CZ.indexOf('food') < 0 && D.CZ.indexOf('resource') < 0 && D.czars.supply, 'one Supply Czar, no Food or Water Czar');
const bad = { ask: [], burn: [], keep: [], pot: [], report: [], lose: [], hold: [] }; let asked = 0, shorts = 0, lost = 0, reports = 0, failed = 0, went = 0, faults = {}, hungryTrips = 0;
for (let g = 1; g <= 40; g++) {
  let cz = null, rep = null;
  play(g * 4099 + 7, { after(st, prev, who, a) {
    if (a.type === 'supply') { asked++; if (!Array.isArray(prev.step.mids) || !a.give || typeof a.give !== 'object') bad.ask.push(g); }
    for (const e of st.ev) {
      if (e.t === 'muster') { const n = e.list.reduce((x, t) => x + t.got, 0); if (prev.pot.food - n < 0) bad.pot.push(g); }
      if (e.t === 'burn') { cz = st.cz.supply || (prev.cz.supply); rep = e.short; if (e.short.food || e.short.o2) shorts++; }
      if (e.t === 'tripreport') {
        reports++; went += e.rows.length; failed += e.rows.filter(r => !r.ok).length;
        for (const r of e.rows) { if (r.hungry) hungryTrips++; if (!r.ok) { faults[r.fault] = (faults[r.fault] || 0) + 1; if (!r.fault) bad.report.push(g); } if (r.ok && r.fault) bad.report.push(g); }
        const his = e.rows.filter(r => !r.halcyon), maj = his.filter(r => !r.ok).length * 2 > his.length; // HALCYON's own trip doesn't count
        if (!!e.lost !== (maj && !!prev.cz.pitboss)) bad.report.push(`${g} r${st.round} ${JSON.stringify(e)}`);
        if (e.lost && !st.crisis.pitboss && !st.ev.some(x => x.t === 'czar' && x.cz === 'pitboss' && x.how === 'crisis')) bad.lose.push(g);
      }
      if (e.t === 'czar' && e.how === 'crisis') {
        if (e.cz === 'supply') { lost++; if (!rep || !(rep.food || rep.o2)) bad.lose.push(`${g} supply lost with no shortage`); }
        if (e.cz === 'pitboss' && !/trips? failed/.test(e.why)) bad.lose.push(`${g} ${e.why}`);
      }
      if (e.t === 'round') rep = null;
    }
  } });
}
ok(asked > 200 && !bad.ask.length, `the Supply Czar is asked place by place (${asked} times)`);
ok(!bad.pot.length, 'the trips never take more than the pot has');
ok(reports > 300 && !bad.report.length, `every round reports its trips, each failed one with a reason, and the Mission Czar loses the seat only when most trips fail (${reports} reports, ${went} trips, ${failed} failed: ${JSON.stringify(faults)}) ${bad.report.slice(0, 2)}`);
ok(!bad.lose.length, `the seats fall for the right reason (${lost} Supply Czars, ${shorts} shortages) ${bad.lose.slice(0, 3)}`);

// set-up cases: a round up to the Supply Czar's choice
function at(k, seed) { const st = CG.newGame(seed, { noPlayer: true }); while (!st.over && !(st.step.k === k && (k !== 'announce' || st.cz.pitboss) && (k !== 'supply' || (st.cz.supply && st.cz.pitboss && st.step.mids.length >= 3)))) CG.applyInPlace(st, st.step.who, CG.botAction(st, st.step.who)); return st; }
const go = (st, a) => { CG.applyInPlace(st, st.step.who, a); if (st.lastRefused) throw new Error(st.lastRefused.why); return st.ev.slice(); };
const until = (st, t, o) => { let l = []; for (let i = 0; i < 400 && !st.over; i++) { const a = (o && o[st.step.k] && o[st.step.k](st)) || CG.botAction(st, st.step.who); const e = go(st, a); l = l.concat(e); if (e.some(x => x.t === t)) return l; } return l; };
{ // an empty pot: the choice is still made and shown
  const st = at('supply', 77); const s2 = at('draft', 78); s2.pot.food = 0; while (s2.step.k === 'draft') CG.applyInPlace(s2, s2.step.who, CG.botAction(s2, s2.step.who));
  ok(s2.step.k === 'supply', 'with no food at all the Supply Czar is still asked, and the answer is shown');
  const r = CG.apply(st, st.step.who, { type: 'supply', give: { [st.step.mids[0]]: 999 } }); ok(!!r.lastRefused, 'cannot send more than the pot holds');
  const g1 = { [st.step.mids[0]]: 2, [st.step.mids[1]]: 0 }; const e = go(st, { type: 'supply', give: g1 }); const p = e.find(x => x.t === 'pledged');
  ok(p && p.give[st.step.mids[0]] === 2, 'everybody sees which place gets what');
}
{ // the override: the Mission Czar moves the supplies, the trip goes hungry and fails only for that: their fault
  let mission = 0, supply = 0, tries = 0;
  for (let g = 1; g < 80 && (!mission || !supply); g++) {
    const st = at('supply', g * 31 + 5), mids = st.step.mids.slice(); if (st.pot.food < 4 || st.pot.o2 < 4) continue; tries++;
    const a = clone(st); go(a, { type: 'supply', give: { [mids[0]]: 2, [mids[1]]: 2 } });
    if (a.step.k === 'announce') { const l = until(a, 'tripreport', { announce: s => ({ type: 'announce', mids: [mids[0], mids[1]], give: { [mids[1]]: 4 } }), commit: s => { const c = clone(s); c.step.give = { [mids[0]]: 2, [mids[1]]: 2 }; return CG.botAction(c, c.step.who); } }), t = l.find(x => x.t === 'tripreport'), r = t && t.rows.find(x => x.mid === mids[0]); if (r && !r.ok && r.fault === 'mission') { mission++; if (r.who !== a.cz.pitboss && !t.lost) bad.hold.push(g); } if (r && r.fault === 'supply') bad.hold.push('blamed the Supply Czar for an override ' + g); }
    const b = clone(st); go(b, { type: 'supply', give: {} });
    if (b.step.k === 'announce') { const l = until(b, 'tripreport'), t = l.find(x => x.t === 'tripreport'); if (t && t.rows.some(x => x.fault === 'mission')) bad.hold.push('blamed the Mission Czar for an empty hand ' + g); if (t && t.rows.some(x => x.fault === 'supply')) supply++; }
  }
  ok(mission > 0 && supply > 0 && !bad.hold.length, `moved supplies that sink a trip: the Mission Czar's fault (${mission}); none sent from a pot that had some: the Supply Czar's (${supply}); ${tries} tries ${bad.hold.slice(0, 2)}`);
}
{ // food and water are one seat: either running out costs it
  for (const k of ['food', 'o2']) {
    let hit = null;
    for (let g = 1; g < 60 && !hit; g++) {
      const st = at('build', g * 13 + 2); let l = [];
      for (let i = 0; i < 60 && !l.some(x => x.t === 'burn'); i++) { Object.assign(st.pot, { food: 60, o2: 60, energy: 60, [k]: 0 }); l = go(st, CG.botAction(st, st.step.who)); }
      const h = st.cz.supply; if (!h) continue; l = l.concat(l.some(x => x.t === 'round') ? [] : until(st, 'round'));
      hit = l.find(x => x.t === 'czar' && x.cz === 'supply' && x.how === 'crisis' && x.from === h);
    }
    ok(!!hit, `running out of ${k === 'o2' ? 'water' : 'food'} costs the Supply Czar the seat`);
  }
}
done();
