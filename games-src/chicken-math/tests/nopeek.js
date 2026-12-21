// Bots never peek: at many states of all-bot games, change what a farm can't know (the dice still to come, the
// other farms' hidden styles, and which way in from its side tonight's predator will really take, within the half its
// tracks showed if the farm looked) and check
// its bot picks the same move.
// node tests/nopeek.js [games=60]
const load = require('./load');
const { CM, Bot } = load();
const N = +process.argv[2] || 60;
const STY = ['grower', 'guard', 'showman'];
function scramble(st, pid, k) {
  const s2 = JSON.parse(JSON.stringify(st));
  for (const F of s2.farms) if (F.next && F.next.edge && F.next.lane != null) {
    const n = CM.laneCount(F, F.next.edge), [lo, hi] = F.next.clue || [0, n - 1];
    F.next.lane = lo + ((F.next.lane - lo + k) % (hi - lo + 1));
  }
  for (const F of s2.farms) if (F.id !== pid) F.style = STY[(STY.indexOf(F.style) + k) % 3];
  s2.rng = (s2.rng ^ (0x5bd1e995 * k)) | 0;
  return s2;
}
let probes = 0, peeks = 0;
for (let g = 0; g < N; g++) {
  let st = CM.newGame(7000 + g, { allBots: true, farms: 2 + (g % 3), years: 2 });
  let n = 0;
  while (!st.over && n < 5000) {
    const pid = CM.actor(st), a = Bot.act(st, pid);
    if (n % 5 === 0) for (const k of [1, 2]) {
      const b = Bot.act(scramble(st, pid, k), pid); probes++;
      if (JSON.stringify(a) !== JSON.stringify(b)) { peeks++; if (peeks <= 3) console.log('PEEK at game', g, 'step', n, JSON.stringify(a), 'vs', JSON.stringify(b)); }
    }
    st = CM.apply(st, pid, a); n++;
  }
}
console.log(`${probes} probes, ${peeks} peeks`);
process.exit(peeks ? 1 : 0);
