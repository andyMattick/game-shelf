// Regression (red first). Andy, Dec 21, 2026: "teach the bots to hatch ducklings and buy rare eggs".
// Before this, in all-bot games the rival farms almost never set duck eggs in an incubator, almost never bought the
// travelling trader's boxes of rare hatching eggs, and seldom bought at chick days. Motherly hens can now raise chicks
// without a brooder, and the bots should use them too.
// The rules this test holds the bots to, counted over seeded all-bot games (2 to 4 farms, 3 years, every farm a bot):
//   1. No illegal moves and no stalls.
//   2. Ducklings: bots that keep a drake hatch ducklings in an incubator. At least one duckling hatch in 1 game of 4.
//   3. Rare eggs: when the travelling trader comes and a farm has somewhere to set his eggs (an incubator with room
//      for a box, or a broody hen with an empty nest), it buys a box at least 1 time in 3, and the eggs are set that
//      night (a broody hen or the incubator), not left to spoil, at least 3 boxes in 4.
//      (Corrected after the red run: the first version counted every farm at the trader, with or without an incubator,
//      but the rule asked for is "buy when they have incubator space or a broody hen". Most farms have neither, so the
//      count is now per farm that could set the eggs, and the bar was raised from 1 in 5 to 1 in 3.)
//   4. Chick days: when chick days come, a farm buys sexed pullet chicks at least 1 time in 4 (per farm per season).
//   5. Motherly hens: bots put chicks under a Motherly hen (bought, moved from the brooder) in at least 1 game of 10.
//   6. Each style plays it its own way: every style (grower, guard, showman) buys at least one rare box or chick-day
//      box somewhere in the run.
// node tests/regress-bots-new-stuff.js [games=300]
const load = require('./load');
const { CM, Bot } = load();
const N = +process.argv[2] || 300;
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);

const C = { games: 0, illegal: 0, stalled: 0, gamesWithDuckling: 0, ducklings: 0, traderSeats: 0, boxChances: 0, boxes: 0, boxesSet: 0, chickdaySeats: 0, chickdayBuys: 0, chickdayChicks: 0,
  mothered: 0, gamesMothered: 0, style: {} };
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const farms = 2 + (g % 3);
  let st = CM.newGame(1000 + g, { allBots: true, years: 3, farms }), n = 0;
  const seen = {}, seats = {};
  let ducklings = 0, mothered = 0;
  while (!st.over && n++ < 30000) {
    const p = CM.actor(st), a = Bot.act(st, p), why = CM.check(st, p, a);
    if (why) { C.illegal++; if (C.illegal <= 3) console.log(`illegal bot move in game ${g}: ${why} ${JSON.stringify(a)}`); break; }
    const F = st.farms[p], S = st.market.stall, sty = F.style;
    const Y = C.style[sty] || (C.style[sty] = { boxes: 0, chickday: 0, mothered: 0, ducklings: 0 });
    // a farm's chance at the stall: one per farm per season, counted when it drives to market
    if (a.t === 'go' && S) { const k = st.t + ':' + p; if (!seats[k]) { seats[k] = 1; if (S.k === 'trader') { C.traderSeats++; if (F.birds.some(b => b.br && !b.sit) || CM.tilesOf(F, 'incubator').some(k => CM.INC_MAX - (F.lot[k].inc || 0) >= CM.STALL_P.box)) C.boxChances++; } if (S.k === 'chickday' && st.t % 4 <= 1) C.chickdaySeats++; } }
    if (a.t === 'stall' && a.what === 'eggs') { C.boxes++; Y.boxes++; }
    if (a.t === 'stall' && a.what === 'chick') { C.chickdayBuys++; C.chickdayChicks += a.n; Y.chickday++; }
    if (a.t === 'mother') { mothered += a.ids.length; Y.mothered += a.ids.length; }
    if ((a.t === 'buy' && a.item === 'chick' && a.to != null) || (a.t === 'stall' && a.what === 'chick' && a.to != null)) { mothered += a.n; Y.mothered += a.n; }
    st = CM.apply(st, p, a);
    // eggs from the trader's lot set to hatch the same day (they spoil overnight otherwise)
    if ((a.t === 'sit' || a.t === 'inc') && a.lot && /^trader\|/.test(a.lot)) C.boxesSet += a.n / CM.STALL_P.box;
    for (const G of st.farms) for (const b of G.birds) if (!seen[b.id]) { seen[b.id] = 1; if (CM.isDuck(b) && b.s === 'c' && b.fam) { ducklings++; const Z = C.style[G.style] || (C.style[G.style] = { boxes: 0, chickday: 0, mothered: 0, ducklings: 0 }); Z.ducklings++; } }
  }
  if (!st.over) C.stalled++;
  C.games++; C.ducklings += ducklings; if (ducklings) C.gamesWithDuckling++;
  C.mothered += mothered; if (mothered) C.gamesMothered++;
}
const sec = ((Date.now() - t0) / 1000).toFixed(0);
console.log(`${C.games} all-bot games (${sec}s): duckling hatches ${C.ducklings} (in ${C.gamesWithDuckling} games); rare-egg boxes bought ${C.boxes} in ${C.traderSeats} farm-seasons at the trader (${C.boxChances} with an incubator with room or an empty broody nest), ${C.boxesSet.toFixed(1)} boxes' worth set to hatch; chick days: ${C.chickdayBuys} buys (${C.chickdayChicks} chicks) in ${C.chickdaySeats} farm-seasons; chicks put under a Motherly hen ${C.mothered} (in ${C.gamesMothered} games)`);
for (const k of Object.keys(C.style).sort()) { const Y = C.style[k]; console.log(`  ${k.padEnd(8)} rare boxes ${Y.boxes}, chick-day buys ${Y.chickday}, ducklings ${Y.ducklings}, chicks to mothers ${Y.mothered}`); }

if (C.illegal) fail(`${C.illegal} illegal bot moves`); else ok('no illegal bot moves');
if (C.stalled) fail(`${C.stalled} games stalled`); else ok('no stalled games');
if (C.gamesWithDuckling * 4 < C.games) fail(`ducklings hatched in only ${C.gamesWithDuckling} of ${C.games} games (want 1 in 4)`); else ok(`ducklings hatched in ${C.gamesWithDuckling} of ${C.games} games`);
if (C.boxes * 3 < C.boxChances) fail(`rare-egg boxes: ${C.boxes} bought in ${C.boxChances} farm-seasons at the trader with somewhere to set them (want 1 in 3)`); else ok(`rare-egg boxes: ${C.boxes} bought in ${C.boxChances} trader farm-seasons with somewhere to set them`);
if (C.boxes && C.boxesSet * 4 < C.boxes * 3) fail(`only ${C.boxesSet.toFixed(1)} of ${C.boxes} rare boxes were set to hatch (want 3 in 4)`); else if (C.boxes) ok(`${C.boxesSet.toFixed(1)} of ${C.boxes} rare boxes were set to hatch`);
if (C.chickdayBuys * 4 < C.chickdaySeats) fail(`chick days: ${C.chickdayBuys} buys in ${C.chickdaySeats} farm-seasons (want 1 in 4)`); else ok(`chick days: ${C.chickdayBuys} buys in ${C.chickdaySeats} farm-seasons`);
if (C.gamesMothered * 10 < C.games) fail(`bots put chicks under a Motherly hen in only ${C.gamesMothered} of ${C.games} games (want 1 in 10)`); else ok(`bots used Motherly hens in ${C.gamesMothered} of ${C.games} games`);
for (const k of ['grower', 'guard', 'showman']) { const Y = C.style[k] || { boxes: 0, chickday: 0 }; if (!(Y.boxes + Y.chickday)) fail(`the ${k} never bought a rare box or chick-day chicks`); }
console.log(fails.length ? `regress-bots-new-stuff: ${fails.length} failed` : 'regress-bots-new-stuff: all passed');
process.exit(fails.length ? 1 : 0);
