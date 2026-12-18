// node tests/gang-explain.js: Gang v Gang's help without a browser (gang-help.js).
// Over all-bot games: the posse's advice, cards and options never change when the gang's secret changes (no peeking);
// the gang's checklists agree with JJG.check (a ride the checklist calls fine is legal, and a blocked one is refused);
// the rob checklist agrees with check for every job; advice is never empty on a side's own move; the last-rounds
// warning shows when 4 or fewer rounds are left; flows and texts never print undefined or NaN.
'use strict';
const JJ = require('../engine.js'), G = require('../gang.js'), H = require('../gang-help.js');
let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { fails++; if (fails < 15) console.log('FAIL ' + m); } };
const bad = t => /undefined|NaN|\[object/.test(t);
for (let g = 0; g < 24; g++) {
  const players = [{ name: 'G', bot: true, side: 'j' }, { name: 'L', bot: true, side: 'l' }];
  let st = G.newGame({ players, seed: 900 + g, secretSeed: 31 + g, short: g % 3 === 2 });
  let guard = 0;
  while (st.phase !== 'over' && guard++ < 600) {
    const vj = H.view(st, 'j'), vl = H.view(st, 'l');
    ok(!vl.secret, 'posse view holds the secret');
    // no peeking: shift every rider and flip their status; the posse's help must not change
    const alt = JJ.clone(st); alt.secret.pos = alt.secret.pos.map(p => 1 + ((p + 41) % JJ.NS)); alt.secret.nc = alt.secret.nc.map(x => !x); alt.secret.safe = [1, 2, 3];
    const va = H.view(alt, 'l');
    const say = v => JSON.stringify([H.advice(v, 'l', { mine: [1, 2, 3, 4, 5] }), st.turn > 0 ? H.lawOptions(v, st.turn).slice(0, 5) : null, [9, 20, 88, st.jobs[0].stop, 8].map(s => H.stopCard(v, s, 'l')), H.pieceCard(v, 0, 'l'), H.gangSummary(v)]);
    const a1 = say(vl), a2 = say(va); ok(a1 === a2, 'posse help changed with the secret, round ' + st.slot); ok(!bad(a1), 'posse text: ' + a1.slice(0, 200));
    if (st.turn > 0 && st.phase === 'play') { const adv = H.advice(vl, 'l', { mine: [1, 2, 3, 4, 5] }); ok(adv.length > 0, 'no posse advice'); }
    const dl = H.deadline(vl); ok(!!dl === (st.phase === 'play' && G.roundsLeft(st) <= 4), 'deadline warning');
    if (st.turn === 0 && st.phase === 'play') {
      const r0 = G.nextRider(st), sec = st.secret, who = G.freeRiders(st, sec).filter(r => !sec.moved[r] && sec.pos[r] === sec.pos[r0] && G.ownerOf(st, r) === G.ownerOf(st, r0));
      const adv = H.advice(vj, 'j', { who }); ok(adv.length > 0, 'no gang advice'); ok(!bad(JSON.stringify(adv)), 'gang advice text');
      // checklists against check: a sample of stops and kinds of travel
      for (const to of [1, 7, 33, 64, 99, 120, 150, 183, sec.pos[who[0]], ...JJ.ADJ.h[sec.pos[who[0]]].slice(0, 3)]) for (const tk of ['w', 'h', 's', 't', 'b']) {
        const mode = tk, c = H.rideChecklist(vj, who, { to, tk, mode }); // a back trail is its own kind of ride now (Dec 18)
        const e = G.check(st, 0, { t: 'ride', who, legs: [{ to, tk, mode }] });
        ok(c.ok === !e, `ride checklist ${tk} to ${to}: ${c.ok} vs check ${e} ${c.first || ''}`);
      }
      for (const j of st.jobs) { const L = G.groupLegs(st, sec, who).find(x => x.to === j.stop && x.tk !== 'b'); if (!L) continue; const c = H.robChecklist(vj, who, j.stop), e = G.check(st, 0, { t: 'ride', who, legs: [Object.assign({}, L, { rob: true })] }); ok(c.ok === !e, `rob checklist at ${j.stop}: ${c.ok} vs ${e}`); }
      for (const r of who) ok(!bad(H.riderStatus(vj, r).text), 'rider status');
      ok(!bad(JSON.stringify([H.trickTip(vj, who, 'back'), H.trickTip(vj, who, 'fresh'), H.trickNotes(vj, who), H.rideOptions(vj, who).slice(0, 4)])), 'tips text');
    }
    const a = G.botAction(st, st.turn), n = G.apply(st, st.turn, a);
    if (st.turn === 0) { const e = n.secret.gfx.ev[n.secret.gfx.ev.length - 1]; const t = H.orderFlow(e, H.view(n, 'j')); ok(!bad(JSON.stringify(t)), 'order flow: ' + JSON.stringify(t)); }
    for (const e of n.fx.ev.filter(x => x.seq > st.fx.seq)) {
      if (e.kind === 'gang') { const f = H.roundFlow(e, H.view(n, 'l'), 'l'); ok(f.text && !bad(f.text), 'round flow'); for (const x of e.robs) ok(!bad(H.robFlow(x, n)), 'rob flow'); }
      if (e.kind === 'caught') ok(!bad(H.caughtText(e, n)), 'caught text');
      if (e.kind === 'law') ok(!bad(JSON.stringify(H.lawFlow(e, n, 'l'))), 'law flow');
    }
    const aw = H.away(n.fx.ev.filter(x => x.seq > st.fx.seq), H.view(n, 'l'), 'l', []); ok(!bad(JSON.stringify(aw)), 'away text');
    st = n;
  }
  ok(st.phase === 'over', 'game finished'); ok(!bad(st.reason), 'result line ' + st.reason);
}
console.log(`gang-explain: ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
