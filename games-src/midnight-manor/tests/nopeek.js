// node tests/nopeek.js [games]: the bots never peek. Over real all-bot games (2 to 4 explorers), at many moments,
// everything the explorer to move can't see is shuffled: which chests hold gold and which keys open them (for every
// chest not yet opened), the other explorers' cards and clues (how many each holds stays), the order of the search
// deck, the clue deck and the room pile, and the dice still to come (st.seed). The bot's action must not change.
// It also checks the bot only reads the state, and that a log of actions replays the game exactly.
const MM = require('../engine.js');
const GAMES = +process.argv[2] || 150;
const clone = o => JSON.parse(JSON.stringify(o));
const J = JSON.stringify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('FAIL ' + m); } };
const rot = (a, k) => (a.length ? a.slice(k % a.length).concat(a.slice(0, k % a.length)) : a);

function shuffleHidden(st, me, k) {
  const s = clone(st);
  s.seed = (s.seed ^ 0x5bd1e995 ^ Math.imul(k + 1, 7919)) | 0;
  // the chests still closed: their gold and the keys that open them move round
  const closed = s.chests.filter(c => c.state !== 'opened');
  const gold = rot(closed.map(c => c.gold), k + 1), keys = rot(closed.map(c => c.keys), k + 2);
  closed.forEach((c, i) => { c.gold = gold[i]; c.keys = keys[i]; });
  // the other explorers' cards and clues: same counts, other cards
  const allHand = s.players.flatMap(p => p.hand).concat(s.searchDeck), allClue = s.players.flatMap(p => p.clues).concat(s.clueDeck);
  for (const p of s.players) if (p.id !== me) {
    p.hand = p.hand.map((_, i) => allHand[(i * 7 + k) % allHand.length] || 'o:candle');
    p.clues = p.clues.map((_, i) => allClue[(i * 5 + k) % allClue.length] || 'key1');
  }
  s.searchDeck = s.searchDeck.slice().reverse(); s.clueDeck = s.clueDeck.slice().reverse(); s.pile = rot(s.pile.slice().reverse(), k);
  return s;
}

let checks = 0, same = 0, pure = 0, impure = 0, replays = 0, replayBad = 0; const bad = [];
for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 3), pets = ['dog', 'cat', 'bunny', 'fox'];
  const init = MM.newGame({ seed: 9001 + g * 37, players: Array.from({ length: n }, (_, i) => ({ bot: true, pet: pets[i] })) });
  let st = init, steps = 0; const log = [];
  while (st.phase === 'play' && steps++ < 4000) {
    const pid = st.turn, before = J(st), a = MM.botAction(st, pid);
    if (J(st) === before) pure++; else impure++;
    if (!a) break;
    if (steps % 3 === 0) {
      checks++;
      const b = MM.botAction(shuffleHidden(st, pid, steps + g), pid);
      if (J(a) === J(b)) same++; else if (bad.length < 3) bad.push(`game ${g} step ${steps} explorer ${pid}: ${J(a)} vs ${J(b)}`);
    }
    log.push([pid, clone(a)]);
    st = MM.apply(st, pid, a);
  }
  if (g % 5 === 0) { replays++; let r = init; for (const [p, a] of log) r = MM.apply(r, p, clone(a)); if (J(r) !== J(st)) replayBad++; }
}
ok(checks > 3000 && same === checks, `bots never peek: ${same}/${checks} actions unchanged with the chests' gold and keys, the others' cards and clues, the decks, the room pile and the dice to come shuffled${bad.length ? ': ' + bad.join(' | ') : ''}`);
ok(impure === 0 && pure > 5000, `the bot only reads the state: ${pure} calls left it unchanged, ${impure} changed it`);
ok(replays > 10 && replayBad === 0, `a log of actions replays the game exactly (${replays - replayBad}/${replays} games)`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
