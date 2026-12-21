// Regression (red first). Andy, Dec 21, 2026: "it's kind of dumb we always start with the same names for the
// birds... let's do better there too".
// Before this, a bird's name was picked from a fixed pool by its id and farm, with no part of the game's seed, so every
// game gave the starting flock the same hens and the same rooster, in the same order.
// The rules this test holds the game to:
//   1. Over 20 seeds, the starting flocks' names differ: at least 15 different sets on your farm, and no one name
//      in every game.
//   2. One seed always gives the same names (saves and replays stay stable).
//   3. Names never repeat on a farm over a long game, graves included.
//   4. Roosters get rooster names, hens hen names, ducks duck names; the pools are wide (hens about 150, roosters
//      about 60, chicks, ducks and drakes about 40 each) and keep every old name.
// node tests/regress-names.js
const load = require('./load');
const { CM, Bot } = load();
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);

// 1 + 2: starting flocks over 20 seeds
const sets = {}, count = {};
for (let s = 1; s <= 20; s++) {
  const seed = s * 7919 + 13;
  const a = CM.newGame(seed, { years: 3, farms: 4 }), b = CM.newGame(seed, { years: 3, farms: 4 });
  const names = a.farms[0].birds.map(x => x.nm), again = b.farms[0].birds.map(x => x.nm);
  if (names.join('|') !== again.join('|')) fail(`seed ${seed} gave different names twice: ${names.join(', ')} / ${again.join(', ')}`);
  sets[names.slice().sort().join('|')] = 1;
  for (const n of new Set(names)) count[n] = (count[n] || 0) + 1;
}
const nSets = Object.keys(sets).length;
if (nSets < 15) fail(`only ${nSets} different starting flocks over 20 seeds`); else ok(`${nSets} different starting flocks over 20 seeds`);
const always = Object.keys(count).filter(n => count[n] === 20);
if (always.length) fail(`in every game: ${always.join(', ')}`); else ok(`no name is in every game (most common: ${Math.max(...Object.values(count))} of 20)`);
ok('each seed gives the same names twice');

// 3: no repeats on a farm over long games, graves included
for (const seed of [11, 222, 3333]) {
  let st = CM.newGame(seed, { years: 5, farms: 4, allBots: true }), n = 0;
  while (!st.over && n++ < 40000) st = CM.apply(st, CM.actor(st), Bot.act(st, CM.actor(st)));
  for (const F of st.farms) {
    const all = F.birds.map(b => b.nm).concat((F.graves || []).map(g => g.nm));
    const seen = {}, dup = [];
    for (const x of all) { if (seen[x]) dup.push(x); seen[x] = 1; }
    if (dup.length) fail(`seed ${seed}, ${F.name}: names repeat: ${[...new Set(dup)].slice(0, 6).join(', ')}`);
  }
  ok(`seed ${seed}: 5 years, ${st.farms.reduce((x, F) => x + F.birds.length + (F.graves || []).length, 0)} birds named, checked for repeats`);
}

// 4: pools, and the right pool for each bird
const P = CM.NAME_POOLS;
if (!P) fail('the name pools are not exported (CM.NAME_POOLS)');
else {
  const want = { hen: 140, roo: 55, chick: 38, duck: 38, drake: 38 };
  for (const k of Object.keys(want)) if (!P[k] || P[k].length < want[k]) fail(`${k} names: ${P[k] ? P[k].length : 0}, want at least ${want[k]}`);
  const old = { hen: ['Buttercup', 'Winnie', 'Henrietta'], roo: ['Rusty', 'Bruno', 'Dash'], chick: ['Peep', 'Ziggy'], duck: ['Puddles', 'Willa'], drake: ['Ferdinand', 'Barnaby'] };
  for (const k of Object.keys(old)) for (const n of old[k]) if (P[k] && P[k].indexOf(n) < 0) fail(`${n} dropped from the ${k} names`);
  for (let s = 1; s <= 20; s++) {
    const st = CM.newGame(s * 31, { years: 3, farms: 4 });
    for (const F of st.farms) for (const b of F.birds) {
      const pool = b.s === 'r' ? P.roo : P.hen;
      if (pool && pool.indexOf(b.nm) < 0) fail(`seed ${s * 31}: ${b.nm} (${b.s === 'r' ? 'rooster' : 'hen'}) is not from the ${b.s === 'r' ? 'rooster' : 'hen'} names`);
    }
  }
  ok('every starting bird has a name from its own pool');
}
console.log(fails.length ? `\n${fails.length} failed` : '\nall passed');
process.exit(fails.length ? 1 : 0);
