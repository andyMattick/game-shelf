// node tests/nopeek.js [games]: the bots never peek. Over real all-bot races (2 to 4 drivers), at many planning moments,
// everything a driver can't see is shuffled: the rivals' dice, the rivals' locked-in picks (who is Ready stays, what
// they picked changes), the dice still to come (st.seed) and the game id. The bot's order must not change.
// It also checks the bot only reads the state (it never advances the game's dice), and that a log of orders replays
// the race exactly.
const RR = require('../engine.js');
const GAMES = +process.argv[2] || 120;
const clone = o => JSON.parse(JSON.stringify(o));
const J = JSON.stringify;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('FAIL ' + m); } };

function shuffleHidden(st, me, k) {
  const s = clone(st);
  s.seed = (s.seed ^ 0x5bd1e995 ^ Math.imul(k + 1, 7919)) | 0;
  s.gid = (s.gid ^ 0x2545f491 ^ k) | 0;
  for (const p in s.hands) if (+p !== me) { const h = s.hands[p]; h.dice = h.dice.map((d, i) => 1 + ((d + k + i * 2) % 6)); if (h.road != null) h.road = 1 + ((h.road + k) % 6); }
  for (const p in s.orders) if (+p !== me) s.orders[p] = (k % 2) ? { pass: true } : { car: (k * 7) % s.cars.length, die: k % 3, row: 1 + (k % 50), col: k % 7, bonus: false, path: [] };
  return s;
}

let checks = 0, same = 0, pure = 0, impure = 0, replays = 0, replayBad = 0; const bad = [];
for (let g = 0; g < GAMES; g++) {
  const n = 2 + (g % 3), init = RR.newGame({ seed: 7001 + g * 31, players: Array.from({ length: n }, () => ({ bot: true })) });
  let st = init, steps = 0; const log = [];
  while (st.phase === 'plan' && steps++ < 5000) {
    const w = RR.waitingFor(st), pid = w[steps % w.length];
    const before = J(st), a = RR.botOrders(st, pid);
    if (J(st) === before) pure++; else impure++;
    if (steps % 2 === 0) {
      for (let k = 1; k <= 2; k++) {
        checks++;
        const b = RR.botOrders(shuffleHidden(st, pid, steps + k + g), pid);
        if (J(a) === J(b)) same++; else if (bad.length < 3) bad.push(`game ${g} step ${steps} seat ${pid}: ${J(a)} vs ${J(b)}`);
      }
    }
    log.push([pid, clone(a)]);
    st = RR.apply(st, pid, a);
  }
  if (g % 4 === 0) { replays++; let r = init; for (const [p, a] of log) r = RR.apply(r, p, clone(a)); if (J(r) !== J(st)) replayBad++; }
}
ok(checks > 2000 && same === checks, `bots never peek: ${same}/${checks} orders unchanged with the rivals' dice and picks, the dice to come and the game id shuffled${bad.length ? ': ' + bad.join(' | ') : ''}`);
ok(impure === 0 && pure > 1000, `the bot only reads the state: ${pure} calls left it unchanged, ${impure} changed it (st.seed must stay the game's own dice)`);
ok(replays > 10 && replayBad === 0, `a log of orders replays the race exactly (${replays - replayBad}/${replays} races)`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
