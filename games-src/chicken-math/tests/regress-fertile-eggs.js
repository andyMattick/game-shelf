// Regression: fertile eggs, crosses and the real mother (red first, brief 13).
// Reported by Andy, Dec 21, 2026: "[fertile eggs] should be worth more, and if we are tracking family tree, a
// different rooster breed from hen breed would give a different fertilized egg." Before this fix every chick took
// its father's breed, a broody hen was recorded as the mother of eggs another hen laid, fertile eggs were a bare
// count, and they sold at the eating-egg price.
// The rules this test holds the game to (hand-built states, fixed seed, no predators):
//   1. Red hen x Barred rooster hatches a Sex-link; Silkie hen x Barred rooster a Barred Silkie cross; Barred x
//      Barred a Barred.
//   2. A broody hen sitting on eggs another hen laid: the chick's mother is the layer, the broody hen is its foster
//      mother (fam.fo), and the chick stays with the broody hen (c.m).
//   3. A dozen hatching eggs of a pure breed sells for more than a dozen eating eggs in the same season, and after
//      2 dozen a season the hatching price drops to the eating price.
//   4. Fertile eggs carry their sire and dam from laying (F.eggs.f is a list of batches with dam and sire).
// node tests/regress-fertile-eggs.js   (exits 1 with FAIL: lines)
const load = require('./load');
const { CM, Bot } = load();
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const clone = o => JSON.parse(JSON.stringify(o));

// play every farm's turn until the night has passed and it is farm 0's turn again: farm 0 just pays its bills, the rivals are bots
// eggs now wait in the nest boxes until someone collects them (Dec 2026): farm 0 collects every coop by hand, none cracked
function gather(st) { for (const k of CM.nestKeys(st.farms[0])) if (!st.over && CM.actor(st) === 0) st = CM.apply(st, 0, { t: 'collect', k, how: 'game', lost: [] }); return st; }
function night(st) {
  const t0 = st.t;
  for (const F of st.farms) { F.next = null; F.dens = []; }
  let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) st.farms[0].next = null, st.farms[0].dens = [];
    st = CM.apply(st, pid, pid === 0 ? { t: 'end', skip: [] } : Bot.act(st, pid));
  }
  while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  return gather(st);
}
const byName = (F, nm) => F.birds.find(b => b.nm === nm);

function setup() {
  let st = CM.newGame(4242, { farms: 2, years: 3 });
  while (CM.actor(st) !== 0) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  const F = st.farms[0], A = CM.key(1, 2);
  F.cash = 500; F.feed = 2;
  F.birds = [];
  const bird = (nm, b, s) => { st.nid++; const x = { id: st.nid, nm, b, s, a: 3, h: A, c: 2, q: ['showoff'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [], eg: 0, rb: [], pt: -9 }; F.birds.push(x); return x; };
  bird('Alice', 'red', 'h'); bird('Sue', 'silkie', 'h'); bird('Bonnie', 'barred', 'h');
  const bea = bird('Bea', 'barred', 'h'); bea.br = 1; bea.sit = 0;
  bird('Rex', 'barred', 'r');
  F.eggs = { p: 0, f: Array.isArray(F.eggs.f) ? [] : 0 };
  return st;
}

let st;
try {
  st = setup();
  st = night(st);                      // spring night: the hens lay
  let F = st.farms[0];
  const alice = byName(F, 'Alice'), sue = byName(F, 'Sue'), bonnie = byName(F, 'Bonnie'), bea = byName(F, 'Bea'), rex = byName(F, 'Rex');

  // 4. fertile eggs carry their sire and dam
  if (!Array.isArray(F.eggs.f)) fail(`fertile eggs are a bare count (${JSON.stringify(F.eggs.f)}), not batches that know their mother and father`);
  else {
    const a = F.eggs.f.find(x => x.dam === alice.id);
    if (!a) fail('no fertile eggs recorded with Alice (the Red hen) as their dam');
    else if (a.sire !== rex.id) fail(`Alice's eggs have sire ${a.sire}, expected Rex (${rex.id})`);
    else ok(`Alice's ${a.n} eggs remember dam Alice and sire Rex`);
    if (!F.eggs.f.find(x => x.dam === sue.id && x.sire === rex.id)) fail('no batch of Sue x Rex eggs');
    if (F.eggs.f.find(x => x.dam === bea.id)) fail('Bea is broody and should have laid nothing');
  }

  // 2 and 1: Bea (broody) sits on Alice's eggs; the incubator takes Sue's and Bonnie's
  // (without CM.eggLots, the old game, the hens still hatch whatever fertile eggs come first, to show who they turn out to be)
  const lots = typeof CM.eggLots === 'function' ? CM.eggLots(F) : null;
  if (!lots) fail('no CM.eggLots: the player cannot pick which eggs to hatch');
  const lotOf = nm => lots && lots.find(l => l.dams && l.dams.indexOf(nm) >= 0);
  bea.br = 1; bea.sit = 0;
  F.lot[CM.key(0, 0)] = { k: 'brooder', lock: 0 }; F.lot[CM.key(0, 1)] = { k: 'incubator', inc: 0 };
  const la = lotOf('Alice'), ls = lotOf('Sue'), lb = lotOf('Bonnie');
  if (lots && (!la || !ls || !lb)) fail('egg lots do not name the hens that laid them: ' + JSON.stringify(lots));
  st = CM.apply(st, 0, { t: 'sit', id: bea.id, n: 6, lot: la && la.key });
  st = CM.apply(st, 0, { t: 'inc', at: CM.key(0, 1), n: Math.min(5, ls ? ls.n : 5), lot: ls && ls.key });
  st = CM.apply(st, 0, { t: 'inc', at: CM.key(0, 1), n: 5, lot: lb && lb.key });
  st = night(st);
  F = st.farms[0];
  const kids = F.birds.filter(b => b.fam && b.fam.mo);
  const of = nm => kids.filter(b => b.fam.mo === nm);
  const bname = b => CM.BREED[b.b] ? CM.BREED[b.b].n : b.b;
  console.log('hatched: ' + (kids.map(k => `${k.nm} (${bname(k)}, mother ${k.fam.mo}, father ${k.fam.fa}${k.fam.fo ? ', raised by ' + k.fam.fo : ''})`).join('; ') || 'none'));
  const before = fails.length;
  if (!of('Alice').length) fail('no chick of Alice (the Red hen who laid the eggs) hatched under Bea');
  for (const c of of('Alice')) {
    if (bname(c) !== 'Sex-link') fail(`${c.nm} (Red hen Alice x Barred rooster Rex) is ${bname(c)}, expected Sex-link`);
    if (c.fam.fa !== 'Rex') fail(`${c.nm}'s father is ${c.fam.fa}, expected Rex`);
    if (c.fam.fo !== 'Bea') fail(`${c.nm}'s foster mother is ${c.fam.fo}, expected Bea`);
    if (c.m !== bea.id) fail(`${c.nm} does not stay with Bea, who hatched it`);
  }
  if (of('Bea').length) fail(`${of('Bea').map(c => c.nm).join(', ')} recorded as Bea's own chicks, but Bea laid no eggs (she was broody)`);
  if (fails.length === before) ok(`Alice x Rex under Bea: ${of('Alice').map(c => c.nm + ' (' + bname(c) + ', foster Bea)').join(', ')}`);
  const sc = of('Sue'), bc = of('Bonnie');
  if (!sc.length) fail('no chick of Sue (Silkie) hatched in the incubator');
  for (const c of sc) if (bname(c) !== 'Barred Silkie cross') fail(`${c.nm} (Silkie hen Sue x Barred rooster Rex) is ${bname(c)}, expected Barred Silkie cross`);
  if (!bc.length) fail('no chick of Bonnie (Barred) hatched in the incubator');
  for (const c of bc) if (c.b !== 'barred') fail(`${c.nm} (Barred x Barred) is ${bname(c)}, expected Barred`);
  if (sc.length && bc.length) ok(`incubator: ${sc.map(bname).join(', ')} from Sue; ${bc.map(bname).join(', ')} from Bonnie`);
} catch (e) { fail('crashed: ' + e.message); }

// 3. hatching eggs pay more than eating eggs, up to 2 dozen a season
try {
  let s0 = CM.newGame(99, { farms: 2, years: 3 });
  while (CM.actor(s0) !== 0) { const p = CM.actor(s0); s0 = CM.apply(s0, p, Bot.act(s0, p)); }
  s0 = CM.apply(s0, 0, { t: 'go' });
  const F = s0.farms[0], hen = F.birds.find(b => b.s === 'h' && b.b === 'red'), roo = F.birds.find(b => b.s === 'r' && b.b === 'red');
  // (the old game kept fertile eggs as a bare count: give it 48 of those so the eating-egg sale still runs)
  F.eggs = { p: 24, f: !Array.isArray(F.eggs.f) ? 48 : [{ dam: hen.id, damNm: hen.nm, damB: 'red', sire: roo.id, sireNm: roo.nm, sireB: 'red', n: 48, ck: CM.key(1, 2) }] };
  const cash = s => s.farms[0].cash;
  const eat = CM.apply(s0, 0, { t: 'sellEggs', dz: 1 }), eatP = cash(eat) - cash(s0);
  let s = s0; const got = [];
  for (let i = 0; i < 3; i++) { const n = CM.apply(s, 0, { t: 'sellHatch', kind: 'red', dz: 1 }); got.push(cash(n) - cash(s)); s = n; }
  if (!(got[0] > eatP)) fail(`a dozen Red hatching eggs paid $${got[0]}, a dozen eating eggs $${eatP}: hatching eggs should pay more`);
  else ok(`a dozen Red hatching eggs $${got[0]} vs eating eggs $${eatP}`);
  if (got[1] !== got[0]) fail(`the second dozen of hatching eggs paid $${got[1]}, expected the full hatching price $${got[0]}`);
  if (got[2] !== eatP) fail(`the third dozen of hatching eggs paid $${got[2]}, expected the eating price $${eatP}`);
  else ok(`third dozen in a season falls to the eating price ($${got[2]})`);
} catch (e) { fail('selling hatching eggs crashed: ' + e.message); }

console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
