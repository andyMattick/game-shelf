// node tests/rules-dec.js: Andy's Dec 2026 asks, checked on the engine.
// - every general has a name, the names never repeat in a game, and they don't change as the game goes on;
// - troops can be bought several at a time (n), never more than the treasury pays for; other items stay one at a time;
// - while the player on turn is buying, the others may muster, but only muster, and not when it is the move step.
const LR = require('../engine.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const G = (n, seed) => LR.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'Caesar ' + i, bot: i > 0 })), options: { years: 5 }, seed });

for (const n of [2, 3, 4, 5, 6]) {
  const st = G(n, 7), names = st.leaders.filter(l => l.kind === 'general').map(l => LR.genName(st, l));
  ok(names.every(x => x && x !== 'General' && !/^General [IV\d]/.test(x)), `${n} players: every general has a name`);
  ok(new Set(names).size === names.length, `${n} players: no two generals share a name (${names.length})`);
  ok(LR.genName(st, st.leaders.find(l => l.kind === 'caesar')) === 'Caesar', `${n} players: Caesar stays Caesar`);
}
{ // names stay put through a whole bot game, even when generals are captured
  let st = G(4, 21); const before = st.leaders.map(l => LR.genName(st, l));
  for (let k = 0; k < 4000 && st.phase === 'play'; k++) { const a = LR.botAction ? LR.botAction(st, st.turn) : null; if (!a) break; st = LR.apply(st, st.turn, a); }
  ok(st.leaders.every((l, i) => LR.genName(st, l) === before[i]), 'names never change during a game');
}

// ---- buying several at a time ----
function toBuy(seed) { let st = G(3, seed); st = JSON.parse(JSON.stringify(st)); st.step = 'buy'; st.players[st.turn].gold = 100; return st; }
{
  const st = toBuy(5), pid = st.turn, home = st.players[pid].home, each = LR.price(st, 'i'), have = LR.units(st, home, pid).i;
  ok(LR.check(st, pid, { t: 'buy', item: 'i', n: 4 }) === null, 'buying 4 infantry is allowed');
  const s2 = LR.apply(st, pid, { t: 'buy', item: 'i', n: 4 });
  ok(LR.units(s2, home, pid).i === have + 4, 'four infantry arrive at home');
  ok(s2.players[pid].gold === 100 - each * 4, 'the treasury pays for all four');
  const too = Math.floor(100 / each) + 1;
  ok(LR.check(st, pid, { t: 'buy', item: 'i', n: too }) !== null, `buying ${too} (more than 100 talents pays for) is refused`);
  ok(LR.check(st, pid, { t: 'buy', item: 'c', n: 0 }) !== null && LR.check(st, pid, { t: 'buy', item: 'c', n: 2.5 }) !== null && LR.check(st, pid, { t: 'buy', item: 'c', n: 51 }) !== null, 'odd counts are refused');
  ok(LR.check(st, pid, { t: 'buy', item: 'fort', at: home, n: 2 }) !== null, 'walls and cities are still one at a time');
  ok(LR.check(st, pid, { t: 'buy', item: 'k' }) === null, 'a plain buy (no n) still works');
}

// ---- mustering early ----
{
  const st = toBuy(9), turn = st.turn, other = st.order.find(p => p !== turn), home = st.players[other].home;
  const gens = LR.leadersAt(st, home, other).filter(l => l.kind === 'general'), tot = LR.units(st, home, other);
  const armies = {}; LR.leadersAt(st, home, other).forEach(l => { armies[l.id] = { i: 0, c: 0, k: 0 }; }); armies[gens[0].id] = { i: Math.min(tot.i, 4), c: 0, k: 0 };
  const act = { t: 'muster', at: home, armies };
  ok(LR.check(st, other, act) === null, 'while someone buys, another player may muster');
  const s2 = LR.apply(st, other, act);
  ok(s2.leaders[gens[0].id].u.i === Math.min(tot.i, 4), 'the muster sticks');
  ok(s2.turn === turn && s2.step === 'buy', 'it does not change whose turn it is');
  ok(LR.check(st, other, { t: 'buy', item: 'i' }) !== null, 'but they may not buy out of turn');
  ok(LR.check(st, other, { t: 'endTurn' }) !== null, 'or end the turn');
  const mv = JSON.parse(JSON.stringify(st)); mv.step = 'move';
  ok(LR.check(mv, other, act) !== null, 'and not while the player on turn is still marching');
}

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
