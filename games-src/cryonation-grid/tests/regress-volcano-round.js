// Regression (Andy, 2026-12-22, the Volcano update): the round's end. Andy: "the seesaw is what is affected with cards
// played, buildings, missions, etc, NOT at the end of the round. at that points, its locked in, cubes drawn, choices
// made". Over seeded all-bot games:
//   1. 10 rounds (was 12), and the game ends after round 10
//   2. the draft is as before: 4 dealt, play 1 and pass, three times, the last card thrown out and NOT in the Volcano:
//      12 cubes go in each round, and after 10 rounds (2 drawn a round) 100 are left
//   3. the seesaw locks before the draw (a 'lock' event with its value) and nothing moves it from the lock until the
//      next round starts
//   4. the chooser (two colours: the President; a double: that colour's Czar, else the President) is asked who to
//      PLEASE: the planet or the AI ('please' step with both)
//   5. exactly one effect a round: please the planet and the AI is angry (that pair's AI effect fires); please the
//      AI and the planet is angry (its Planet effect fires)
//   6. strength of the angry side: the further the locked bar leans toward the OTHER side, the harder: a lean of 0-1
//      mild, 2-4 x1.5 ('restless'), 5-6 x2 ('angry'). The bar runs 0 (the AI end) to 12 (the planet end)
//   7. then the same chooser picks who takes the hit ('hit' step)
//   8. a small gift from the happy side, to everyone: the planet clears 1 Aether on each grid (that has any); the AI
//      adds 1 to the shared pot's lowest supply (oxygen, food, energy or metal)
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
        if (st.step.k === 'please') {
          R.pleaseSeen++;
          const ch = lastDraw && CG.chooserOf(st, lastDraw.cubes[0], lastDraw.cubes[1]);
          if (!ch || ch.s !== st.step.who) R.pleaseBad.push(`r${st.round}: asked ${st.step.who}, rule says ${ch && ch.s}`);
          if (!st.step.opts || st.step.opts.indexOf('planet') < 0 || st.step.opts.indexOf('ai') < 0) R.pleaseBad.push(`r${st.round}: options ${JSON.stringify(st.step.opts)}`);
          pleased = { side: a.side, who: st.step.who };
        }
        if (st.step.k === 'hit' && pleased && st.step.who !== pleased.who) R.hitBad.push(`r${st.round}: ${st.step.who} picks the target, ${pleased.who} chose the side`);
        if (st.step.k === 'hit' && !pleased) R.hitBad.push(`r${st.round}: a target before the please choice`);
      },
      after(st, prev) {
        for (const e of st.ev) {
          if (e.t === 'round') { if (roundNow) R.perRound.push(inThisRound); inThisRound = 0; roundNow = e.r; locked = null; pleased = null; lastDraw = null; }
          if (e.t === 'reveal') inThisRound += e.plays.length;
          if (e.t === 'lock') { R.lockSeen++; locked = { r: e.r, doubt: e.doubt }; if (e.doubt !== st.doubt && !st.ev.some(x => x.t === 'round')) R.lockBad.push(`r${e.r}: lock says ${e.doubt}, bar ${st.doubt}`); }
          if (e.t === 'draw') { lastDraw = e; if (!locked) R.lockOrder.push(`r${e.r}: draw before the lock`); }
          if (e.t === 'tevent') {
            const cols = Object.keys(e.cols || {});
            const want = pleased ? (pleased.side === 'planet' ? 'ai' : 'planet') : null;
            if (cols.length !== 1 || (want && cols[0] !== want)) R.colBad.push(`r${st.round}: pleased ${pleased && pleased.side}, fired ${JSON.stringify(e.cols)}`);
            if (locked && want) {
              const lean = want === 'ai' ? locked.doubt - 6 : 6 - locked.doubt, exp = lean >= 5 ? 'angry' : lean >= 2 ? 'restless' : 'mild';
              if (e.cols[want] !== exp) R.strBad.push(`r${st.round}: bar ${locked.doubt}, ${want} angry: ${e.cols[want]}, want ${exp}`);
            }
          }
          if (e.t === 'gift') {
            R.gifts[e.side] = (R.gifts[e.side] || 0) + 1;
            const want = pleased && pleased.side;
            if (e.side !== want) R.giftBad.push(`r${st.round}: gift from ${e.side}, pleased ${want}`);
            if (e.side === 'planet') for (const s of SEATS) { const had = prev.zA[s].reduce((a, b) => a + b, 0) > 0, got = (e.cleared || {})[s] || 0; if (had && got !== 1) R.giftBad.push(`r${st.round}: ${s} had Aether, cleared ${got}`); }
            if (e.side === 'ai') { const ks = ['o2', 'food', 'energy', 'metal'], low = Math.min(...ks.map(k => prev.pot[k])); if (!e.k || prev.pot[e.k] !== low) R.giftBad.push(`r${st.round}: AI gift to ${e.k}, lowest was ${low}`); }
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
ok(R.pleaseSeen >= GAMES * 8 && !R.pleaseBad.length, `the chooser (President, or the double's Czar) picks who to please (${R.pleaseSeen} asked; ${R.pleaseBad.slice(0, 3).join(' | ')})`);
ok(R.pleaseSeen && !R.colBad.length, `exactly one effect: please the planet, the AI's fires; please the AI, the planet's (${R.colBad.slice(0, 3).join(' | ')})`);
ok(R.pleaseSeen && !R.strBad.length, `the angry side's strength follows the locked bar's lean toward the other side (${R.strBad.slice(0, 3).join(' | ')})`);
ok(R.pleaseSeen && !R.hitBad.length, `then the same chooser picks who takes it (${R.hitBad.slice(0, 3).join(' | ')})`);
ok(R.gifts.planet + R.gifts.ai >= R.pleaseSeen && !R.giftBad.length, `the happy side gives everyone a small gift (planet ${R.gifts.planet}, AI ${R.gifts.ai}; ${R.giftBad.slice(0, 3).join(' | ')})`);
done();
