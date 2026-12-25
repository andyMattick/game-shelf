// Regression (Andy, 2026-12-22, the Volcano update): the round's end. Andy: "the seesaw is what is affected with cards
// played, buildings, missions, etc, NOT at the end of the round. at that points, its locked in, cubes drawn, choices
// made". Over seeded all-bot games:
//   1. 10 rounds (was 12), and the game ends after round 10
//   2. the draft is as before: 4 dealt, play 1 and pass, three times, the last card thrown out and NOT in the Volcano:
//      12 cubes go in each round, and after 10 rounds (2 drawn a round) 100 are left
//   3. the seesaw locks before the draw (a 'lock' event with its value) and nothing moves it from the lock until the
//      next round starts
//   4. (Scientists update; was: the chooser pleases the planet or the AI and the other bites, with a gift from the happy
//      side. Andy: "Let's remove the planet as an entity and just check the ether level for the 2 cubes drawn and apply
//      (president or czar) THEN the ai response to 2 cubes drawn.") Nobody is asked to please anybody. Each round: the
//      President picks who takes the Aether effect, then who takes HALCYON's answer (Andy, 2026-12-23: "Penalties
//      distributed by President. Or ai rewards"). Strengths are checked in tests/regress-tower-bag.js
//   5. leaning on HALCYON by X.lean.gift or more turns its answer into a reward for whoever the President picks
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-volcano-round.js
const { CG, D, SEATS, play, checker } = require('./volcano-lib');
const { ok, done } = checker();
const GAMES = 6, seedOf = g => g * 4099 + 11;

ok(D.game.rounds === 10, `10 rounds (X.game.rounds = ${D.game.rounds})`);
const R = { ends: [], perRound: [], bagEnd: [], lockBad: [], lockSeen: 0, lockOrder: [], pleaseBad: [], pleaseSeen: 0, colBad: [], strBad: [], hitBad: [], giftBad: [], gifts: { planet: 0, ai: 0 }, err: [] };
for (let g = 1; g <= GAMES; g++) {
  let locked = null, lastDraw = null, pleased = null, inThisRound = 0, roundNow = 0;
  try {
    const st = play(seedOf(g), {
      before(st, who, a) {
        if (st.step.k === 'please') R.pleaseBad.push(`r${st.round}: asked who to please`);
        if (st.step.k === 'hit' || st.step.k === 'reply') { R.pleaseSeen++; const ch = { s: st.cz.president }; if (ch.s !== st.step.who || !st.step.gift && st.step.opts.some(o => o.split('.').indexOf(st.step.who) >= 0)) R.hitBad.push(`r${st.round}: asked ${st.step.who}, rule says ${ch && ch.s}; ${st.step.opts}`); }
      },
      after(st, prev) {
        for (const e of st.ev) {
          if (e.t === 'round') { if (roundNow) R.perRound.push(inThisRound); inThisRound = 0; roundNow = e.r; locked = null; pleased = null; lastDraw = null; }
          if (e.t === 'reveal') inThisRound += e.plays.length;
          if (e.t === 'lock') { R.lockSeen++; locked = { r: e.r, doubt: e.doubt }; if (e.doubt !== st.doubt && !st.ev.some(x => x.t === 'round')) R.lockBad.push(`r${e.r}: lock says ${e.doubt}, bar ${st.doubt}`); }
          if (e.t === 'draw') { lastDraw = e; if (!locked) R.lockOrder.push(`r${e.r}: draw before the lock`); }
          if (e.t === 'tevent') { R.bites = (R.bites || 0) + 1; if (!lastDraw || e.key !== lastDraw.key) R.colBad.push(`r${st.round}: bit without its draw`); pleased = e; }
          if (e.t === 'answer2') {
            R.answers = (R.answers || 0) + 1; if (!pleased) R.colBad.push(`r${st.round}: HALCYON answers before the Aether bites`); pleased = null;
            if (e.gift) { R.gifts.ai++; if (e.n !== D.lean.reward || locked.doubt - D.doubt.max / 2 > -D.lean.gift) R.giftBad.push(`r${st.round}: a gift of ${e.n} at ${locked.doubt}`); }
          }
        }
        // nothing moves the bar between the lock and the next round
        if (locked && !st.ev.some(e => e.t === 'round' || e.t === 'lock') && prev.doubt !== st.doubt) R.lockBad.push(`r${st.round}: bar moved ${prev.doubt} -> ${st.doubt} after the lock (${st.ev.filter(e => e.t === 'doubt').map(e => e.why).join(', ')})`);
      }
    });
    if (roundNow) R.perRound.push(inThisRound);
    R.ends.push(st.round); R.bagEnd.push((st.bag || []).length);
  } catch (e) { R.err.push(`g${g}: ${String(e.message || e).slice(0, 160)}`); }
}
ok(!R.err.length, 'the games play through' + (R.err.length ? ': ' + R.err.slice(0, 2).join(' | ') : ''));
ok(R.ends.length === GAMES && R.ends.every(r => r === 10), `every game ends after round 10 (${R.ends.join(', ')})`);
ok(R.perRound.length >= GAMES * 10 && R.perRound.every(n => n === 12), `12 cubes go in each round (${[...new Set(R.perRound)].join(', ')})`);
ok(R.bagEnd.every(n => n === 100), `100 cubes are left after round 10 (${R.bagEnd.join(', ')})`);
ok(R.lockSeen >= GAMES * 10 && !R.lockBad.length && !R.lockOrder.length, `the bar locks before the draw and does not move until the next round (${R.lockSeen} locks; ${R.lockBad.concat(R.lockOrder).slice(0, 3).join(' | ')})`);
ok(R.pleaseSeen >= GAMES * 8 && !R.pleaseBad.length && !R.hitBad.length, `the President hands out both parts, never a bite to themselves, and nobody is asked who to please (${R.pleaseSeen} asked; ${R.pleaseBad.concat(R.hitBad).slice(0, 3).join(' | ')})`);
ok(R.bites === GAMES * 10 && R.answers === GAMES * 10 && !R.colBad.length, `every round: the Aether bites, then HALCYON answers (${R.bites} and ${R.answers}; ${R.colBad.slice(0, 3).join(' | ')})`);
ok(R.gifts.ai > 0 && !R.giftBad.length, `HALCYON gives a reward only when the colony leans on it (${R.gifts.ai} gifts; ${R.giftBad.slice(0, 3).join(' | ')})`);
done();
