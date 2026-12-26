// Less waiting (pipeline/briefs/11): how much of a game one seat spends watching the other farms.
// Whole games against bots (seat 0 is played by a bot too, as the person would be). From the engine's own events it
// counts what the screen makes the seat sit through, at the default pacing:
//   "one by one": the screen until 2026-12-25. Each rival farm in turn: 0.4 s of "is working", then a line a second
//                 for what it built, its market trip and what a predator took there (its builds in a row as one line).
//   "together":   the screen now. The rivals have played before the season's morning card comes up, and the card
//                 carries one line a farm. It waits for a tap, so nothing has to be sat through.
// The night on the seat's own lot is counted apart: it is the seat's own farm, and both screens show it the same.
// node tests/waiting.js [games=40] [years=2]
const load = require('./load'), { CM, Bot } = load();
const N = +process.argv[2] || 40, YEARS = +process.argv[3] || 2;
const RIVAL_SHOW = { back: 1, build: 1, pred: 1, hunger: 1, land: 1 }, MY_NIGHT = { nestlost: 1, dirty: 1, overdue: 1, unsold: 1, culled: 1, helper: 1, dig: 1, old: 1, boss: 1, squabble: 1, pred: 1, hunger: 1, spoil: 1, lay: 1, ill: 1, cold: 1, crowd: 1, sick: 1, escape: 1, hatch: 1, grow: 1, retire: 1, broody: 1 };
const out = {};
for (const farms of [3, 4]) {
  const R = out[farms] = { games: 0, turns: 0, others: 0, acts: 0, otherActs: 0, longActs: 0, rivalMs: 0, longMs: 0, nightMs: 0, lines: 0, chars: 0, seasons: 0, last: 0, n: 0 };
  for (let g = 0; g < N; g++) {
    let st = CM.newGame(7000 + g, { years: YEARS, farms }), run = 0, seen = 0, runMs = 0;
    while (!st.over) {
      const p = CM.actor(st), a = Bot.act(st, p), t0 = st.t, was = st.turn;
      st = CM.apply(st, p, a);
      R.acts++; if (p !== 0) { R.otherActs++; run++; } else { R.longActs = Math.max(R.longActs, run); run = 0; R.longMs = Math.max(R.longMs, runMs); runMs = 0; }
      if (a.t === 'end') { R.turns++; if (p !== 0) { R.others++; R.rivalMs += 400; runMs += 400; } }
      // what this action put on the screen
      const fresh = st.ev.filter(e => e.n > seen); seen = st.evN;
      let build = -1;
      for (const e of fresh) {
        if (e.f != null && e.f !== 0) {
          if (!RIVAL_SHOW[e.k] || e.quiet || (e.k === 'pred' && e.res !== 'ate')) continue;
          if (e.k === 'build' && build === e.f) { R.chars += e.txt.length; continue; }   // joins the line before
          build = e.k === 'build' ? e.f : -1;
          const ms = e.big ? 2600 : 1000; R.rivalMs += ms; runMs += ms; R.lines++; R.chars += e.txt.length;
        } else { build = -1; if (e.f === 0 && MY_NIGHT[e.k] && !(e.k === 'lay' && !e.eggs)) R.nightMs += e.k === 'pred' ? 1200 + 2200 : 1000; }
      }
      if (st.t !== t0) { R.seasons++; if (CM.actor(st) !== 0 && !st.over) R.n++; else if (!st.over) R.last++; }
      void was;
    }
    R.games++;
  }
}
for (const farms of [3, 4]) {
  const R = out[farms], s = x => (x / R.games / 1000).toFixed(0);
  console.log(`${farms - 1} rivals, ${YEARS} years, ${R.games} games:`);
  console.log(`  turns that are another farm's: ${R.others} of ${R.turns} (${Math.round(100 * R.others / R.turns)}%); actions: ${Math.round(100 * R.otherActs / R.acts)}% are another farm's`);
  console.log(`  one by one: ${s(R.rivalMs)} s a game watching rival farms (${(R.rivalMs / R.seasons / 1000).toFixed(1)} s a season), ${Math.round(R.lines / R.games)} lines of ${Math.round(R.chars / R.lines)} letters at a second each; longest wait ${R.longActs} actions, ${(R.longMs / 1000).toFixed(0)} s`);
  console.log(`  together:   0 s a game: the same farms, one line each on the morning card, which waits for a tap`);
  console.log(`  the night on your own lot (both): ${s(R.nightMs)} s a game`);
  console.log(`  seasons where the seat plays after every rival: ${R.last} of ${R.last + R.n}`);
}
