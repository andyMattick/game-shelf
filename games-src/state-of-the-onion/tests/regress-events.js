// Andy, 2026-12-22: "yes, make those three cards count" (Regional Spotlight, Landslide Watch, Media Frenzy: they said
// something and changed no votes). Plays bot games with each event forced on, against the same game without it.
const O = require('../engine.js'), B = require('../bots.js'), T = require('../tell.js'); let f = 0; const ok = (c, m) => { if (!c) f++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const E = (id) => O.clone(O.EVENTS.find((e) => e.id === id));
const toEnd = (g) => { while (O.stageOf(g) !== 'results' || (g.tokenTurnIdx || 0) < 5) { const w = O.waiting(g)[0]; g = O.apply(g, w, B.botAction(g, w)); } return g; };
const with_ = (g, ev) => { const h = O.clone(g); h.event = ev; h.states.forEach((s) => { delete s.lead; }); if (ev.type === 'tieLead') h.states.forEach((s) => { s.lead = ev.color; }); return h; };
let spot = 0, sB = 0, land = 0, lB = 0, tieN = 0, flip = 0, wrong = 0, frz = 0, frBad = 0, told = 0; const NONE = E('gag');
for (let i = 0; i < 80; i++) {
  let g = toEnd(O.newGame({ seed: 500 + i * 7, noMerge: true })); const base = with_(g, NONE);
  base.states.forEach((s) => {
    const r = O.resolveState(base, s); if (!r.overallWinnerId) return; const c = O.clone(base).players.find((p) => p.id === r.overallWinnerId).coalition;
    const two = (x) => { x.regionHistory = [{ round: 0, region: s.region, color: c, playerId: r.overallWinnerId, credit: 1 }]; return x; }; // already holds one State here
    const a = two(O.clone(base)), b = two(with_(g, Object.assign(E('spotlight'), { targetRegion: s.region }))); O._.commitRound(a); O._.commitRound(b); spot++;
    const ca = O.regionBreakdown(a)[s.region][c].count, cb = O.regionBreakdown(b)[s.region][c].count, na = (O.applyRegionBonuses(a).bonuses[c] || 0), nb = (O.applyRegionBonuses(b).bonuses[c] || 0); if (ca === 2 && cb === 3 && nb - na === 4) sB++;
  });
  const L = with_(g, E('landslide')), l2 = O.clone(L), n = L.states.map((s) => Object.keys(s.plays).length), mx = Math.max(...n); O._.commitRound(l2); land++;
  const extra = O.REGIONS.filter((r) => Object.values(O.regionBreakdown(l2)[r]).some((d) => d.count > 1)), si = extra.length === 1 ? L.states.findIndex((s) => s.region === extra[0]) : -1;
  if (extra.length === 1 && n[si] === mx && L.states.every((s, j) => n[j] < mx || s.weights.reduce((a, x) => a + x, 0) <= L.states[si].weights.reduce((a, x) => a + x, 0))) lB++;
  O.COLORS.forEach((c) => { const h = with_(g, Object.assign(E('frenzy'), { color: c })); h.states.forEach((s, j) => { const r0 = O.resolveState(base, base.states[j]), r = O.resolveState(h, s); r.issueResults.forEach((x, q) => { if (x.skipped) return; const best = x.contributions.length && Math.max(...x.contributions.map((y) => (x.mode === 'anti' ? -y.stance : x.mode === 'pro' ? y.stance : -Math.abs(y.stance - 5)))), t = x.contributions.filter((y) => (x.mode === 'anti' ? -y.stance : x.mode === 'pro' ? y.stance : -Math.abs(y.stance - 5)) === best); if (t.length > 1 && t.some((y) => y.tieColor === c)) { tieN++; if (x.winnerColor !== c) wrong++; else if (r0.issueResults[q].winnerColor !== c) flip++; } }); }); });
}
ok(spot > 200 && sB === spot, `Spotlight: a win counts as 2 toward the Region bonus (${sB} of ${spot})`);
ok(lB === land, `Landslide: the State with the most cards counts as 2, a tie goes to the State worth more (${lB} of ${land})`);
ok(tieN > 100 && !wrong && flip > 20, `Frenzy: one color wins every tie (${tieN} ties, ${wrong} wrong, ${flip} went to someone else without it)`);
// drawn in a real game: names a party still in the race, and the screen says so
for (let i = 0; i < 400; i++) { let g = O.newGame({ seed: 40 + i }); if (i % 2) { let k = 0; while (g.round < 3 && k++ < 200) { const w = O.waiting(g)[0]; g = O.apply(g, w, B.botAction(g, w)); } } const me = g.players[0].id, t = T.event(g, me); if (["doubleRegion", "landslide", "tieLead"].includes(g.event.type)) { told++; if (/doesn't change/.test(t)) frBad++; } if (g.event.id !== 'frenzy') continue; frz++; if (!g.event.color || !g.coalitions[g.event.color] || g.states.some((s) => s.lead !== g.event.color)) frBad++; }
ok(frz > 10 && told > 50 && !frBad, `drawn in games: ${told} seen, ${frz} Frenzies, ${frBad} wrong`);
// once the cards are up, the event line names who won the State that counts as 2
{ let n = 0, bad = 0; for (let i = 0; i < 40; i++) { const g = toEnd(O.newGame({ seed: 900 + i })); [['spotlight', { targetRegion: g.states[0].region }], ['landslide', {}]].forEach(([id, x]) => { const h = with_(g, Object.assign(E(id), x)), s = id === 'landslide' ? O.landslideState(h) : h.states[0], w = O.resolveState(h, s).overallWinnerId, me = h.players[0], t = T.event(h, me.id); n++; if (!t.includes(s.region) || !(w ? /counts as 2/ : /Nobody won/).test(t) || (w && h.players.find((p) => p.id === w).coalition === me.coalition) !== /Your party won/.test(t)) bad++; }); } ok(!bad, `the line says who won it (${n} checked, ${bad} wrong)`); }
// a game saved before this change, in the middle of an old Media Frenzy, still plays on
{ let g = O.newGame({ seed: 5 }); g.event = { id: 'frenzy', name: 'Media Frenzy', desc: 'x', type: 'none' }; g.states.forEach((s) => delete s.lead); let k = 0; T.event(g, g.players[0].id); while (!O.isOver(g) && k++ < 400) { const w = O.waiting(g)[0]; g = O.apply(g, w, B.botAction(g, w)); } ok(O.isOver(g), 'an old save finishes'); }
console.log(f ? `FAIL: ${f}` : 'ok'); process.exit(f ? 1 : 0);
