// node tests/nopeek.js [games]: the bots never peek. Over real all-bot wars, at many moments, everything the side to
// move can't see is shuffled: the other side's secret bot personality, the dice still to come (st.seed) and the order
// of the skirmish deck. The bot's move must not change. (Its own personality and its own noise, st.botSeed, are its own
// to know.) It also checks the bot only reads the state, and that a log of moves replays the war exactly.
const RC = require('../map.js') && require('../engine.js');
const GAMES = +process.argv[2] || 120;
const clone = o => JSON.parse(JSON.stringify(o));
const J = JSON.stringify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('FAIL ' + m); } };

function shuffleHidden(st, side, k) {
  const s = clone(st);
  s.seed = (s.seed ^ 0x5bd1e995 ^ Math.imul(k + 1, 7919)) | 0;
  s.deck = s.deck.slice().reverse().concat(['battle', 'quiet']);
  const P = RC.PERSONA_KEYS; s.players.forEach((p, i) => { if (i !== side && p.bot) p.persona = P[(P.indexOf(p.persona) + 1 + k) % P.length]; });
  return s;
}

let checks = 0, same = 0, pure = 0, impure = 0, replays = 0, replayBad = 0; const bad = [];
for (let g = 0; g < GAMES; g++) {
  const init = RC.newGame({ seed: 3001 + g * 17, players: [{ name: 'P', bot: true }, { name: 'B', bot: true }] });
  let st = init, steps = 0; const log = [];
  while (st.phase === 'play' && steps++ < 3000) {
    const side = st.turn, before = J(st), a = RC.botAction(st, side);
    if (J(st) === before) pure++; else impure++;
    if (steps % 2 === 0) for (let k = 1; k <= 2; k++) {
      checks++;
      const b = RC.botAction(shuffleHidden(st, side, steps + k + g), side);
      if (J(a) === J(b)) same++; else if (bad.length < 3) bad.push(`war ${g} move ${steps} side ${side}: ${J(a)} vs ${J(b)}`);
    }
    log.push([side, clone(a)]);
    st = RC.apply(st, side, a);
  }
  if (g % 4 === 0) { replays++; let r = init; for (const [p, a] of log) r = RC.apply(r, p, clone(a)); if (J(r) !== J(st)) replayBad++; }
}
ok(checks > 3000 && same === checks, `bots never peek: ${same}/${checks} moves unchanged with the other side's personality, the dice to come and the deck shuffled${bad.length ? ': ' + bad.join(' | ') : ''}`);
ok(impure === 0 && pure > 3000, `the bot only reads the state: ${pure} calls left it unchanged, ${impure} changed it`);
ok(replays > 10 && replayBad === 0, `a log of moves replays the war exactly (${replays - replayBad}/${replays} wars)`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
