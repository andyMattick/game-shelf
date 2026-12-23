// Regression (Andy, 2026-12-22, the Volcano update): 24 cards, and their extras pool per place. Andy: "the results
// are the aggregate of the cards that played. If I play vents AI and someone else plays vents planet, the results of a
// successful mission would be +2 oxygen, clear 2 Aether with the green czar determining who gets what...for now we'll
// go with 24 cards, but we will probably need more." And: "the point of playing teh cards is to benefit MY people
// first, then the colony second". Holds:
//   1. X.cards: 24 cards, one copy each, 3 per place (8 places, 2 per colour): one pushes toward the AI, one toward
//      the planet, one neither, with the names in the spec; each has an extra (fx) and words for it (text)
//      (Dec 22, later: 24 mixed cards joined them; tests/regress-mixed-cards.js checks those)
//   2. the deal uses the whole deck: 16 dealt each round (4 a leader), no id twice
//   3. a card's push applies when it is played, success or not: the bar moves 1 toward its side (a 'doubt' event
//      naming the card) when the plays are shown
//   4. CG.pool(st, loc): the place's played cards, push totals, danger (+1 Blast the Seam, -1 Shore It Up), Melt It
//      Slowly (nobody there hurt), Lucky Lantern (reroll the lowest die), the extras to hand out, and who hands them
//      out (the colour's Czar, else the President)
//   5. danger and protection apply to everyone there, before the roll: the mission's hazard (dg) includes them, and
//      nobody is hurt at a place with Melt It Slowly
//   6. on success every other extra is handed out: one 'give' step per extra for the colour's Czar (else the
//      President), whose options are the leaders who sent people, or 'keep'; the chosen gets it (Strip Everything:
//      +2 metal to the chosen's stash). On failure no extra is handed out
//   7. each crew's guaranteed base share is unchanged: ceil(crew / 2) of each thing the mission brings
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-cards.js
const { CG, D, SEATS, play, checker, fn } = require('./volcano-lib');
const { ok, done } = checker();
const SPEC = {
  caves: [['Blast the Seam', 'ai'], ['Melt It Slowly', 'planet'], ['Follow the Vein', null]],
  hole: [['Dig Deeper', 'ai'], ['Shore It Up', 'planet'], ['Lucky Lantern', null]],
  spire: [['Boost the Signal', 'ai'], ['Listen to the Planet', 'planet'], ['Tap the Line', null]],
  heliostat: [['Full Burn', 'ai'], ['Dim the Mirrors', 'planet'], ['Borrow the Light', null]],
  food: [['Forced Growth', 'ai'], ['Wild Seed', 'planet'], ['Family Meal', null]],
  vents: [['Cap the Vents', 'ai'], ['Let It Breathe', 'planet'], ['Steam Power', null]],
  wreck: [['Strip Everything', 'ai'], ['Bury the Dead', 'planet'], ['Smuggler\'s Crate', null]],
  training: [['March Them Out', 'ai'], ['Break Camp', 'planet'], ['Recruit', null]]
};
// 1. the cards
{
  const C = (D.cards || []).filter(c => !c.loc2), bad = []; // the mixed cards: tests/regress-mixed-cards.js
  if (C.length !== 24) bad.push(`${C.length} cards`);
  if (new Set(C.map(c => c.id)).size !== C.length) bad.push('an id twice');
  for (const loc of Object.keys(SPEC)) for (const [name, push] of SPEC[loc]) {
    const c = C.find(x => x.loc === loc && x.name === name);
    if (!c) { bad.push(`missing ${name} (${loc})`); continue; }
    if ((c.push || null) !== push) bad.push(`${name} pushes ${c.push}, want ${push}`);
    if (!c.fx || !Object.keys(c.fx).length || !c.text) bad.push(`${name} has no extra or no words`);
    if (!c.job || c.job !== D.locs[loc].job) bad.push(`${name}: colour ${c.job}`);
  }
  ok(!bad.length, `24 cards, 3 per place, the spec's names and pushes, each with an extra (${bad.slice(0, 4).join(' | ')})`);
}
// 2-7 over games
const R = { deals: 0, dealBad: [], push: 0, pushBad: [], pools: 0, poolBad: [], dg: 0, dgBad: [], melt: 0, meltBad: [], gives: 0, prize: 0, giveBad: [], noGiveFail: [], strip: 0, stripBad: [], share: 0, shareBad: [], err: [] };
for (let g = 1; g <= 6; g++) {
  try {
    let pools = {};
    play(g * 3301 + 7, {
      before(st, who, a) {
        if (st.step.k === 'give') { R.gives++; const s = st.step; if (s.who !== st.cz.president || s.opts.length < 2) R.giveBad.push(`r${st.round} ${s.loc}: ${s.who} asked, ${s.opts.length} tied`); st._tie = s.opts.slice(); }
      },
      after(st, prev, who, a) {
        // (Scientists update) the prize goes to whoever sent the most; only a tie is asked, and only the President
        for (const e of st.ev) if (e.t === 'give') {
          const M = CG.mdef(e.mid), miss = (prev.miss || {})[e.mid], sent = {}; for (const c of (miss || { crew: [] }).crew) { const o = prev.col[c] && prev.col[c].owner; if (o) sent[o] = (sent[o] || 0) + 1; }
          const mx = Math.max(...Object.values(sent)), top = Object.keys(sent).filter(x => sent[x] === mx); R.prize++;
          if (!e.s && (top.length !== 1 || top[0] !== e.to)) R.giveBad.push(`r${st.round} ${M.name}: to ${e.to}, sent ${JSON.stringify(sent)}`);
          if (e.s && (top.length < 2 || top.indexOf(e.to) < 0)) R.giveBad.push(`r${st.round} ${M.name}: a tie given to ${e.to}, sent ${JSON.stringify(sent)}`);
          if (e.cards.indexOf('strip') >= 0) { R.strip++; if (!st.ev.some(x => x.t === 'stash' && x.s === e.to && x.k === 'metal' && x.n === 2)) R.stripBad.push(`r${st.round}: Strip Everything to ${e.to}, no +2 metal`); }
        }
        for (const e of st.ev) {
          if (e.t === 'deal') {
            R.deals++; const all = SEATS.flatMap(s => st.draft.hands[s]);
            if (all.length !== 16 || new Set(all.map(c => c.id)).size !== 16 || all.some(c => !D.cards.find(x => x.id === c.cid || x.id === c.id))) R.dealBad.push(`r${st.round}: ${all.length} dealt`);
            pools = {};
          }
          if (e.t === 'reveal') {
            for (const t of e.plays) {
              const c = D.cards.find(x => x.id === t.cid || x.id === t.id); if (!c || !c.push) continue;
              R.push++;
              const d = st.ev.find(x => x.t === 'doubt' && x.card === c.id);
              const want = c.push === 'ai' ? -1 : 1;
              // (a push at the bar's end moves it 0, and says so: n 0, to the end)
              if (!d) R.pushBad.push(`r${st.round}: ${c.name} played, no push`);
              else if (Math.sign(d.n) !== want && !(d.n === 0 && d.to === (want < 0 ? 0 : D.doubt.max))) R.pushBad.push(`r${st.round}: ${c.name} pushed ${d.n}`);
            }
          }
          if (e.t === 'mission' && !e.empty) {
            const m = CG.mdef(e.mid), loc = m.loc ? m.loc : null;
            if (!loc) continue;
            const P = fn('pool') ? CG.pool(prev, loc) : null;
            if (!P) { R.poolBad.push('CG.pool missing'); continue; }
            R.pools++; pools[loc] = P;
            const ids = P.cards.map(c => c.id);
            const cardDg = ids.reduce((a, i) => a + (D.cards.find(c => c.id === i).fx.danger || 0), 0), wantDg = m.dg + (e.ok ? 0 : 1) + cardDg;
            R.dg++;
            if (e.dgBase == null || e.dgBase !== m.dg + cardDg) R.dgBad.push(`r${st.round} ${loc}: hazard base ${e.dgBase}, want ${m.dg}+cards (${ids})`);
            if (ids.indexOf('melt') >= 0) { R.melt++; if (st.ev.some(x => (x.t === 'hurt' || x.t === 'dead') && x.mid === e.mid)) R.meltBad.push(`r${st.round}: hurt at ${loc} under Melt It Slowly`); if (!P.safe) R.meltBad.push('pool.safe not set'); }
            if (!e.ok && st.todo.some(t => /^give:/.test(t) && t.indexOf(e.mid) >= 0)) R.noGiveFail.push(`r${st.round} ${loc}: extras on a failure`);
            const rw = st.ev.find(x => x.t === 'reward' && x.mid === e.mid);
            if (rw) { R.share++; for (const s of Object.keys(rw.crew)) for (const k of Object.keys(m.rew).filter(k => m.rew[k] > 0)) { const w = Math.ceil(rw.crew[s] / D.haul.per) * (CG.lawIs(prev, 'sealed') ? 2 : 1), got = (rw.own[s] || {})[k] || 0; if (got !== w) R.shareBad.push(`r${st.round} ${m.name}: ${s} crew ${rw.crew[s]} got ${got} ${k}, want ${w}`); } }
            st.lastMission = { seats: e.seats };
          }
        }

      }
    });
  } catch (e) { R.err.push(`g${g}: ${String(e.message || e).slice(0, 160)}`); }
}
ok(!R.err.length, 'the games play through' + (R.err.length ? ': ' + R.err.slice(0, 2).join(' | ') : ''));
ok(R.deals >= 50 && !R.dealBad.length, `each deal: 16 of the ${D.cards.length} cards, one copy each (${R.deals} deals; ${R.dealBad.slice(0, 2).join(' | ')})`);
ok(R.push >= 50 && !R.pushBad.length, `a card's push moves the bar 1 toward its side when it is played (${R.push} pushes; ${R.pushBad.slice(0, 3).join(' | ')})`);
ok(R.pools >= 50 && !R.poolBad.length, `CG.pool gives each place's played cards (${R.pools}; ${R.poolBad.slice(0, 2).join(' | ')})`);
ok(R.dg >= 50 && !R.dgBad.length, `danger cards apply to everyone there, before the roll (${R.dgBad.slice(0, 3).join(' | ')})`);
ok(!R.meltBad.length, `Melt It Slowly: nobody there is hurt (${R.melt} seen; ${R.meltBad.slice(0, 2).join(' | ')})`);
ok(R.prize >= 50 && R.gives >= 5 && !R.giveBad.length && !R.noGiveFail.length, `on success whoever sent the most gets every extra (Andy: "President determines where the rewards go if there is a tie"); none on a failure (${R.prize} prizes, ${R.gives} ties; ${R.giveBad.concat(R.noGiveFail).slice(0, 3).join(' | ')})`);
ok(!R.stripBad.length, `the chosen gets the extra (Strip Everything: +2 metal; ${R.strip} seen; ${R.stripBad.slice(0, 2).join(' | ')})`);
ok(R.share >= 30 && !R.shareBad.length, `each crew's base share is unchanged: ceil(crew / 2) of each thing (${R.shareBad.slice(0, 2).join(' | ')})`);
done();
