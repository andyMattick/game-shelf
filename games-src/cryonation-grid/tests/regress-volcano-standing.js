// Regression (Andy, 2026-12-22, the Volcano update): the standing bars ("tell me how the standing bars are scored?
// change values?" ... "Use new values"). Standing is for Czars, votes and tie-breaks only, never points. Holds:
//   1. colours are factions, one colour language: Dusk red (Soldiers), Zenith blue (Energy), Verdant green (Food),
//      Forge brown (Mining): each track's colour is its job's colour
//   2. the only changes to standing after the start: +1 per person you sent to a colour's place if it succeeds (max
//      4); +1 a round to the colour that runs the most of your buildings; a new building adds its tier to its own
//      colour (energy blue, food and oxygen green, metal brown, everything else red); -1 in the colour of the
//      President's mission if you skip it; +1 for a fair split; +1 for a find kept or shared (or sold). Nothing else:
//      no idle, AI obey/defy, heavy, clean, poison, waste, made metal, defences or overmining
//   3. a successful mission: each sender gets min(people sent, 4) in that place's colour
//   4. a new building: its tier, in its line's colour
//   5. standing never scores: CG.finalScore does not move when a standing bar does
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-standing.js
const { CG, D, SEATS, JOBS, FAC, play, checker } = require('./volcano-lib');
const { ok, done } = checker();
const LINE = { energy: 'zenith', food: 'verdant', o2: 'verdant', metal: 'forge' };
{
  const bad = [];
  for (const j of JOBS) if ((D.tracks[FAC[j]].color || '').toLowerCase() !== (D.jobs[j].color || '').toLowerCase()) bad.push(`${D.tracks[FAC[j]].name} ${D.tracks[FAC[j]].color} vs ${D.jobs[j].name} ${D.jobs[j].color}`);
  ok(!bad.length, `each faction's colour is its job's colour (${bad.join(' | ')})`);
}
const OKWHY = [/^\+?1? ?.*'s crew|sent to|mission (paid|succeeded)/i, /runs the most of your buildings|runs most/i, /^built /, /skipped the President's mission/, /split .* fairly|fair split/i, /kept a find|shared a find|sold a find/, /^zealots (cheered|booed): /];
const R = { ev: 0, bad: [], mis: 0, misBad: [], bld: 0, bldBad: [], err: [] };
for (let g = 1; g <= 6; g++) {
  try {
    play(g * 2203 + 1, {
      after(st, prev) {
        if (!prev.round) return;
        for (const e of st.ev) if (e.t === 'track') { R.ev++; if (!OKWHY.some(rx => rx.test(e.why || ''))) R.bad.push(`${e.why} (${e.k} ${e.n})`); }
        for (const e of st.ev) if (e.t === 'mission' && e.ok && !e.empty) {
          const m = CG.mdef(e.mid), k = D.jobs[m.job] && D.jobs[m.job].fac; if (!k) continue;
          const rw = st.ev.find(x => x.t === 'reward' && x.mid === e.mid); if (!rw) continue;
          for (const s of Object.keys(rw.crew)) {
            R.mis++;
            const got = st.ev.filter(x => x.t === 'track' && x.s === s && x.k === k && x.mid === e.mid).reduce((a, x) => a + x.n, 0);
            if (got !== Math.min(4, rw.crew[s])) R.misBad.push(`r${st.round} ${m.name}: ${s} sent ${rw.crew[s]}, +${got} ${k}`);
          }
        }
        for (const e of st.ev) if (e.t === 'built' && prev.B && !prev.B[e.iid] && st.step && st.round > 0 && e.bid) {
          const d = D.buildings[e.bid]; if (!d || !st.P[e.s]) continue;
          if (prev.round === 0) continue;
          R.bld++;
          const k = LINE[d.line] || 'dusk';
          const got = st.ev.filter(x => x.t === 'track' && x.s === e.s && x.k === k && /^built /.test(x.why)).reduce((a, x) => a + x.n, 0);
          if (got !== d.tier) R.bldBad.push(`${d.short} (${d.line}): +${got} ${k}, want ${d.tier}`);
        }
      }
    });
  } catch (e) { R.err.push(`g${g}: ${String(e.message || e).slice(0, 160)}`); }
}
ok(!R.err.length, 'the games play through' + (R.err.length ? ': ' + R.err.slice(0, 2).join(' | ') : ''));
ok(R.ev > 100 && !R.bad.length, `standing changes only by the listed rules (${R.ev} changes; others: ${[...new Set(R.bad)].slice(0, 6).join(' | ')})`);
ok(R.mis > 30 && !R.misBad.length, `a successful mission: +1 per person sent, at most 4, in its colour (${R.misBad.slice(0, 3).join(' | ')})`);
ok(R.bld > 20 && !R.bldBad.length, `a new building adds its tier to its own colour (${R.bldBad.slice(0, 3).join(' | ')})`);
{
  const st = play(77, { until: st => st.over });
  const before = SEATS.map(s => CG.finalScore(st, s));
  for (const s of SEATS) for (const k of Object.keys(st.P[s].tr)) st.P[s].tr[k] += 5;
  const after = SEATS.map(s => CG.finalScore(st, s));
  ok(JSON.stringify(before) === JSON.stringify(after), `standing never scores (${before} vs ${after})`);
}
done();
