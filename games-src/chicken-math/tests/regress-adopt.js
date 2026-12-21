// Regression (red first, brief 13). Andy, Dec 21, 2026: "let broody hens adopt incubator chicks". Before this, a broody
// hen with no eggs under her sat on nothing, and every incubator chick went to the brooder.
// The rules this test holds the game to (hand-built state, fixed seed):
//   1. When the incubator hatches on a night a hen is broody with an empty nest, she adopts up to 6 of the chicks:
//      they live in her coop with her (c.h = her coop, c.m = her), and she is their foster mother (fam.fo).
//   2. She only takes as many as her coop has room for (two chicks take one bird's place); the rest go to the brooder.
//   3. A hen already sitting on her own clutch adopts none.
//   4. The player is told: the broody news says she can adopt incubator chicks, and the hatch news names who
//      adopted which chicks.
// node tests/regress-adopt.js   (exits 1 with FAIL: lines)
const load = require('./load');
const { CM, Bot } = load();
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
// eggs now wait in the nest boxes until someone collects them (Dec 2026): farm 0 collects every coop by hand, none cracked
function gather(st) { for (const k of CM.nestKeys(st.farms[0])) if (!st.over && CM.actor(st) === 0) st = CM.apply(st, 0, { t: 'collect', k, how: 'game', lost: [] }); return st; }
function night(st) {
  const t0 = st.t; let n = 0;
  for (const F of st.farms) { F.next = null; F.dens = []; }
  while (st.t === t0 && !st.over && n++ < 2000) { const pid = CM.actor(st); if (pid === 0) st.farms[0].next = null, st.farms[0].dens = []; st = CM.apply(st, pid, pid === 0 ? { t: 'end', skip: [] } : Bot.act(st, pid)); }
  while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  return gather(st);
}
function setup(nHens) {
  let st = CM.newGame(4242, { farms: 2, years: 3 });
  while (CM.actor(st) !== 0) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  const F = st.farms[0], A = CM.key(1, 2);
  F.cash = 500; F.feed = 2; F.birds = [];
  const bird = (nm, b, s) => { st.nid++; const x = { id: st.nid, nm, b, s, a: 3, h: A, c: 2, q: ['showoff'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [], eg: 0, rb: [], pt: -9 }; F.birds.push(x); return x; };
  for (let i = 0; i < nHens; i++) bird('Hen' + i, 'red', 'h');
  bird('Rex', 'barred', 'r');
  F.eggs = { p: 0, f: [] };
  st = night(st); // the hens lay fertile eggs
  const G = st.farms[0];
  G.lot[CM.key(0, 0)] = { k: 'brooder', lock: 0 }; G.lot[CM.key(0, 1)] = { k: 'incubator', inc: 0 };
  return st;
}
const named = (F, nm) => F.birds.find(b => b.nm === nm);
function fill(st) { // 10 eggs in the incubator, from whatever lots there are
  for (const l of CM.eggLots(st.farms[0])) { const inc = st.farms[0].lot[CM.key(0, 1)]; const room = 10 - (inc.inc || 0); if (room <= 0) break; st = CM.apply(st, 0, { t: 'inc', at: CM.key(0, 1), n: Math.min(room, l.n), lot: l.key }); }
  return st;
}
// news since a point: by position in st.ev (a hatch event's own n field is its chick count, not its sequence number)
const newsSince = (st, i0) => st.ev.slice(i0).filter(e => e.f === 0).map(e => e.txt || '').join(' | ');

try {
  // 1, 2 and 4: one broody hen with an empty nest, a coop with room
  let st = setup(4);
  st = fill(st);
  let F = st.farms[0];
  const bea = named(F, 'Hen0'); bea.br = 1; bea.sit = 0;
  const A = bea.h, i0 = st.ev.length;
  st = night(st);
  F = st.farms[0];
  const chicks = F.birds.filter(b => b.s === 'c');
  const adopted = chicks.filter(c => c.m === bea.id);
  if (!chicks.length) fail('no incubator chicks hatched; the test setup needs another seed');
  else if (!adopted.length) fail(`Hen0 was broody with an empty nest, but none of the ${chicks.length} incubator chicks went to her (all in the brooder)`);
  else {
    if (adopted.length > 6) fail(`Hen0 adopted ${adopted.length} chicks, more than 6`);
    if (adopted.some(c => c.h !== A)) fail('adopted chicks are not in her coop');
    // Hen0 laid some of these eggs herself: those chicks have her as mother; the rest as foster mother
    if (adopted.some(c => !c.fam || (c.fam.mo !== 'Hen0' && c.fam.fo !== 'Hen0'))) fail('adopted chicks do not record Hen0 as their mother or foster mother');
    const H = CM.homeOf(F, A);
    if (H && H.crowded) fail(`adopting crowded coop A (${H.units} birds in room for ${H.room})`);
    const rest = chicks.length - adopted.length, inBrooder = chicks.filter(c => c.h === CM.key(0, 0)).length;
    if (rest !== inBrooder) fail(`${rest} chicks not adopted, but ${inBrooder} in the brooder`);
    ok(`Hen0 adopted ${adopted.length} of ${chicks.length} incubator chicks; ${inBrooder} went to the brooder`);
  }
  const news = newsSince(st, i0);
  if (!/adopt/i.test(news)) fail('the hatch news does not say who adopted the chicks: ' + news.slice(0, 300));
  else ok('the news tells the player about the adoption');

  // 2: a full coop: no room, no adoption beyond the room there is
  st = setup(9);
  st = fill(st);
  F = st.farms[0];
  const H0 = CM.homeOf(F, F.birds[0].h), room = Math.max(0, Math.floor(2 * H0.free));
  const hen = F.birds[0]; hen.br = 1; hen.sit = 0;
  st = night(st); F = st.farms[0];
  const got = F.birds.filter(b => b.s === 'c' && b.m === hen.id).length;
  if (got > room) fail(`a coop with room for ${room} chicks took ${got}`);
  else ok(`a coop with room for ${room} chicks took ${got}`);

  // 3: a hen sitting on her own clutch adopts none
  st = setup(4);
  F = st.farms[0];
  const sitter = named(F, 'Hen0'); sitter.br = 1; sitter.sit = 0;
  const lots = CM.eggLots(F);
  st = CM.apply(st, 0, { t: 'sit', id: sitter.id, n: 2, lot: lots[0].key });
  st = fill(st);
  st = night(st); F = st.farms[0];
  const theirs = F.birds.filter(b => b.s === 'c' && b.m === sitter.id && b.fam && b.fam.fo === 'Hen0' && b.fam.mo !== 'Hen0');
  const own = F.birds.filter(b => b.s === 'c' && b.m === sitter.id);
  if (own.length > 2) fail(`Hen0 sat on 2 eggs but has ${own.length} chicks: she adopted incubator chicks too`);
  else ok(`a sitting hen keeps only her own clutch (${own.length} chicks)`);

  // 4: the broody news mentions adopting
  let seen = false;
  for (let g = 1; g <= 30 && !seen; g++) {
    let s2 = CM.newGame(900 + g, { farms: 2, years: 3 }); let n = 0;
    while (!s2.over && n++ < 6000) { const p = CM.actor(s2); s2 = CM.apply(s2, p, Bot.act(s2, p)); const hit = s2.ev.find(e => e.k === 'broody' && e.f === 0); if (hit) { const t = hit.txt || ''; if (/adopt|incubator/i.test(t)) ok('broody news: ' + t); else fail('broody news does not mention adopting incubator chicks: ' + t); seen = true; break; } }
  }
  if (!seen) fail('no broody hen in 30 games: cannot check the broody news');
} catch (e) { fail('crashed: ' + e.message.split('\n')[0]); }
if (fails.length) { console.log(`regress-adopt: ${fails.length} failed`); process.exit(1); }
console.log('regress-adopt: all passed');
