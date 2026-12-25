// Regression (red first): a barn cat, a farm dog and a chicken tractor.
// Andy, Dec 21, 2026: "I thought we had added cats, dogs, tractors, etc before but I didn't see it in my last game."
// (They were never built.)
// The rules this test holds the game to:
//   1. The travelling trader at market always has a barn cat and a farm dog pup (CM.ANIMALS): { t: 'animal', k }.
//      One of each a farm. Each has a name (F.cat, F.dog) and eats from the feed (feedNeed counts them). A dog
//      needs a kennel (BUILD.kennel) on the lot.
//   2. The cat keeps the rats down (fewer rats than the same coop without her). Underfed (a hungry night) she may
//      catch a chick, never more than one a night, and never when fed.
//   3. The dog sleeps in the kennel and guards the 8 squares around it: the first ground predator a night that would
//      get in there is chased off (res 'dog'): no bird lost and no defence damaged. Far from the kennel, he doesn't
//      help. A pup is untrained: he chases the hens (a heart lost, and the news says so) until trained: { t: 'train' }
//      spends a visit; 2 lessons and he is trained.
//   4. The chicken tractor (BUILD.tractor) is a movable home: room for 3, no runs, no lock. Moved once a season
//      ({ t: 'tractor', at, to }) to fresh grass: spotless, and its birds forage (eat less feed). It is flimsy: a
//      raccoon gets in, unless it sits beside a fence (the fence stops it, and is damaged).
//   5. Bots buy cats and dogs and build kennels and tractors, by their style, and never make an illegal move.
//   6. On screen: the cat, the dog in his kennel and the tractor are on the lot, and the cat and dog are in the flock.
// node tests/regress-pred-animals.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8881/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || require('path').join(require('os').tmpdir(), 'cm-shots-predators');
require('fs').mkdirSync(SHOTS, { recursive: true });
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e.message || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const clone = o => JSON.parse(JSON.stringify(o));
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, o) {
  o = o || {}; const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 4000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.cash = Math.max(F.cash, 200); if (!o.hungry) F.feed = Math.max(F.feed, 14); F.dens = []; F.next = null; if (o.before) o.before(st, F); st = CM.apply(st, 0, { t: 'end', skip: o.hungry ? CM.bills(st, F).filter(x => x.id === 'feed').map(x => x.id) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const A = CM.key(1, 2);
function chick(st, F, h, nm) { st.nid++; const b = { id: st.nid, nm, b: 'red', s: 'c', a: 0, h, c: 2, q: [], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'hatched']], eg: 0, rb: [], pt: -9 }; F.birds.push(b); return b; }
const predEv = (st, t0, k) => st.ev.filter(e => e.f === 0 && e.t === t0 && e.k === 'pred' && (!k || e.pred === k));

tryIt('buying a cat and a dog', () => {
  if (!CM.ANIMALS || !CM.ANIMALS.cat || !CM.ANIMALS.dog) { fail(`no CM.ANIMALS.cat / dog: ${JSON.stringify(CM.ANIMALS)}`); return; }
  if (!CM.BUILD.kennel || !CM.BUILD.tractor) fail(`no kennel or chicken tractor to build: ${CM.BUILD_KEYS}`);
  let st = toMe(CM.newGame(4801, { farms: 2, years: 3 }));
  st.farms[0].cash = 200;
  st = CM.apply(st, 0, { t: 'go' });
  const cash = st.farms[0].cash;
  const why = CM.check(st, 0, { t: 'animal', k: 'cat' });
  if (why) { fail(`buying a barn cat isn't allowed: ${why}`); return; }
  st = CM.apply(st, 0, { t: 'animal', k: 'cat' });
  const F = st.farms[0];
  if (!F.cat || typeof F.cat.nm !== 'string' || !F.cat.nm) fail(`the cat has no name: ${JSON.stringify(F.cat)}`); else ok(`bought ${F.cat.nm} the barn cat`);
  if (cash - F.cash !== CM.ANIMALS.cat.p) fail(`the cat cost $${cash - F.cash}, not $${CM.ANIMALS.cat.p}`);
  if (!CM.check(st, 0, { t: 'animal', k: 'cat' })) fail('a farm can buy two barn cats');
  const noKennel = CM.check(st, 0, { t: 'animal', k: 'dog' });
  if (!noKennel || !/kennel/i.test(noKennel)) fail(`a dog with no kennel should be refused, and say so: ${noKennel}`); else ok(`no kennel: "${noKennel}"`);
  const s2 = clone(st); s2.farms[0].lot[CM.key(3, 4)] = { k: 'kennel' };
  const w2 = CM.check(s2, 0, { t: 'animal', k: 'dog' });
  if (w2) fail(`a dog with a kennel isn't allowed: ${w2}`);
  else { const s3 = CM.apply(s2, 0, { t: 'animal', k: 'dog' }); const D = s3.farms[0].dog; if (!D || !D.nm || D.tr !== 0) fail(`the pup should have a name and no training: ${JSON.stringify(D)}`); else ok(`bought ${D.nm} the farm dog`); }
  // feed: a flock of exactly 6 birds eats a bag; the cat and dog tip it to 2
  const s4 = toMe(CM.newGame(4802, { farms: 2, years: 3 })), G = s4.farms[0];
  G.birds = G.birds.filter(b => b.s === 'h').slice(0, 6); delete G.cat; delete G.dog;
  const n0 = CM.feedNeed(G, s4.t); G.cat = { nm: 'Whiskers' }; const n1 = CM.feedNeed(G, s4.t);
  if (!(n1 > n0)) fail(`the cat eats no feed (${n0} → ${n1} bags)`); else ok(`the cat eats: ${n0} → ${n1} bags`);
});

tryIt('the barn cat', () => {
  const st = toMe(CM.newGame(4803, { farms: 2, years: 3 })), t0 = st.t;
  const set = cat => (s, F) => { F.lot[A].cl = 1; F.lot[A].rats = 3; F.nest = {}; if (cat) F.cat = { nm: 'Whiskers' }; else delete F.cat; };
  const withCat = night(clone(st), { before: set(true) }), without = night(clone(st), { before: set(false) });
  const r1 = withCat.farms[0].lot[A].rats || 0, r0 = without.farms[0].lot[A].rats || 0;
  if (!(r1 < r0)) fail(`the cat didn't keep the rats down (${r1} with her, ${r0} without)`); else ok(`the cat: ${r1} rats with her, ${r0} without`);
  const ce = predEv(withCat, t0, 'rat').find(e => e.res === 'cat');
  if (!ce || !/Whiskers/.test(ce.txt)) fail(`no news of the cat catching rats: ${ce && ce.txt}`); else ok(`news: "${ce.txt}"`);
  // hungry nights: she may catch a chick, never more than one a night; fed, never
  let caught = 0, fedCaught = 0, most = 0;
  for (let i = 0; i < 30; i++) {
    const s = clone(st); s.rng = (s.rng + i * 7919) | 0;
    const prep = (x, F) => { F.lot[A].cl = 4; F.lot[A].rats = 0; F.nest = {}; F.cat = { nm: 'Whiskers' }; for (let j = 0; j < 3; j++) chick(x, F, A, 'Mote' + j); };
    const a = night(s, { hungry: true, before: (x, F) => { prep(x, F); F.feed = 0; } });
    const c = a.farms[0].graves.filter(g => g.t === t0 && /Whiskers/.test(g.how)).length; caught += c; most = Math.max(most, c);
    const s2 = clone(st); s2.rng = (s2.rng + i * 7919) | 0;
    const b = night(s2, { before: prep });
    fedCaught += b.farms[0].graves.filter(g => g.t === t0 && /Whiskers/.test(g.how)).length;
  }
  if (!caught) fail('an underfed cat never caught a chick in 30 hungry nights'); else ok(`underfed: she caught ${caught} chicks in 30 hungry nights`);
  if (most > 1) fail(`she caught ${most} chicks in one night (at most 1)`);
  if (fedCaught) fail(`a fed cat caught ${fedCaught} chicks`); else ok('fed, she leaves the chicks alone');
});

tryIt('the farm dog', () => {
  const st = toMe(CM.newGame(4804, { farms: 2, years: 3 })), t0 = st.t;
  const near = night(clone(st), { before: (s, F) => { F.lot[A].lock = 0; F.lot[CM.key(2, 3)] = { k: 'kennel' }; F.dog = { nm: 'Rex', tr: 2 }; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const e = predEv(near, t0, 'raccoon')[0];
  if (!e || e.res !== 'dog' || e.kills) fail(`the dog by coop A didn't chase off the raccoon: ${e && e.res}, "${e && e.txt}"`); else ok(`dog: "${e.txt}"`);
  const far = night(clone(st), { before: (s, F) => { F.lot[A].lock = 0; F.lot[CM.key(5, 5)] = { k: 'kennel' }; F.dog = { nm: 'Rex', tr: 2 }; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const e2 = predEv(far, t0, 'raccoon')[0];
  if (!e2 || e2.res === 'dog') fail(`a dog in a far corner shouldn't guard coop A (${e2 && e2.res})`); else ok(`far away, he doesn't help: ${e2.res}`);
  const fenced = night(clone(st), { before: (s, F) => { F.lot[CM.key(1, 0)] = { k: 'fence' }; F.lot[CM.key(2, 3)] = { k: 'kennel' }; F.dog = { nm: 'Rex', tr: 2 }; F.next = { type: 'raccoon', edge: 'woods', lane: 1 }; } });
  const fe = predEv(fenced, t0, 'raccoon')[0];
  if (fe && fe.res === 'fence' && !CM.defence(fenced.farms[0], CM.key(1, 0)).broken) fail('the fence stopped it but took no damage');
  // an untrained pup chases the hens
  const pup = night(clone(st), { before: (s, F) => { F.lot[CM.key(2, 3)] = { k: 'kennel' }; F.dog = { nm: 'Rex', tr: 0 }; } });
  const ch = pup.ev.find(x => x.f === 0 && x.t === t0 && /Rex/.test(x.txt || '') && /chase/i.test(x.txt));
  if (!ch) fail('an untrained pup doesn\'t chase the hens'); else ok(`pup: "${ch.txt}"`);
  let s = clone(st); s.farms[0].lot[CM.key(2, 3)] = { k: 'kennel' }; s.farms[0].dog = { nm: 'Rex', tr: 0 }; s.farms[0].pets = 0;
  const w = CM.check(s, 0, { t: 'train' });
  if (w) { fail(`training the dog isn't allowed: ${w}`); return; }
  s = CM.apply(s, 0, { t: 'train' }); s = CM.apply(s, 0, { t: 'train' });
  if (s.farms[0].dog.tr !== 2 || s.farms[0].pets !== 2) fail(`two lessons should train him and spend 2 visits: ${JSON.stringify(s.farms[0].dog)}, pets ${s.farms[0].pets}`); else ok('two lessons, two visits: trained');
  if (!CM.check(s, 0, { t: 'train' })) fail('a trained dog can be trained again');
  const t1 = s.t, after = night(s);
  if (after.ev.some(x => x.f === 0 && x.t === t1 && /Rex/.test(x.txt || '') && /chase/i.test(x.txt))) fail('a trained dog still chases the hens'); else ok('trained, he leaves the hens alone');
});

tryIt('the chicken tractor', () => {
  let st = toMe(CM.newGame(4805, { farms: 2, years: 3 }));
  const T0 = CM.key(4, 4), T1 = CM.key(4, 1);
  st.farms[0].cash = 200;
  const w = CM.check(st, 0, { t: 'build', k: 'tractor', at: T0 });
  if (w) { fail(`building a chicken tractor isn't allowed: ${w}`); return; }
  st = CM.apply(st, 0, { t: 'build', k: 'tractor', at: T0 });
  let F = st.farms[0];
  const H = CM.homes(F).find(x => x.key === T0);
  if (!H || H.room !== 3 || H.runs.length) fail(`the tractor should be a home with room for 3 and no runs: ${JSON.stringify(H && { room: H.room, runs: H.runs })}`); else ok(`tractor ${H.letter}: room for 3`);
  if (!CM.check(st, 0, { t: 'up', k: 'lock', at: T0 })) fail('a chicken tractor can take a lock');
  if (!CM.check(st, 0, { t: 'build', k: 'run', at: CM.key(4, 5) })) fail('a run can be joined to a chicken tractor');
  const hens = F.birds.filter(b => b.s === 'h' && !b.br).slice(0, 3).map(b => b.id);
  st = CM.apply(st, 0, { t: 'move', ids: hens, to: T0 });
  F = st.farms[0]; F.lot[T0].cl = 2;
  const need0 = CM.feedNeed(F, st.t);
  const mw = CM.check(st, 0, { t: 'tractor', at: T0, to: T1 });
  if (mw) { fail(`moving the tractor isn't allowed: ${mw}`); return; }
  const s2 = CM.apply(st, 0, { t: 'tractor', at: T0, to: T1 }), G = s2.farms[0];
  if (!G.lot[T1] || G.lot[T0] || !hens.every(id => G.birds.find(b => b.id === id).h === T1)) fail('the tractor and its birds didn\'t move');
  else ok('moved to fresh grass, birds and all');
  if (CM.cleanOf(G, T1).lvl !== 5) fail(`fresh grass should leave it spotless (${CM.cleanOf(G, T1).lvl})`);
  if (s2.t % 4 !== 3 && !(CM.feedNeed(G, s2.t) <= need0)) fail(`its birds should eat less on fresh grass (${need0} → ${CM.feedNeed(G, s2.t)})`);
  if (!CM.check(s2, 0, { t: 'tractor', at: T1, to: T0 })) fail('the tractor can be moved twice in a season');
  // flimsy: a raccoon from the woods along its row gets in; beside a fence it is stopped (and the fence is damaged)
  const t0 = s2.t;
  const open = night(clone(s2), { before: (s, X) => { X.next = { type: 'raccoon', edge: 'woods', lane: 4 }; } });
  const e = predEv(open, t0, 'raccoon')[0];
  if (!e || e.res !== 'ate' || e.at !== T1) fail(`a raccoon should get into the flimsy tractor: ${e && e.res} at ${e && e.at}`); else ok(`flimsy: "${e.txt}"`);
  const shel = night(clone(s2), { before: (s, X) => { X.lot[CM.key(3, 1)] = { k: 'fence' }; X.next = { type: 'raccoon', edge: 'woods', lane: 4 }; } });
  const e2 = predEv(shel, t0, 'raccoon')[0];
  if (!e2 || e2.res !== 'fence' || !CM.defence(shel.farms[0], CM.key(3, 1)).broken) fail(`beside a fence the tractor should be safe and the fence damaged: ${e2 && e2.res}, "${e2 && e2.txt}"`); else ok(`beside a fence: "${e2.txt}"`);
});

tryIt('bots', () => {
  const by = {}; let illegal = 0, farms = 0;
  for (let g = 0; g < 24; g++) {
    let st = CM.newGame(4900 + g, { allBots: true, farms: 4, years: 3 }), n = 0;
    while (!st.over && n++ < 30000) { const p = CM.actor(st), a = Bot.act(st, p); if (CM.check(st, p, a)) { illegal++; if (illegal < 3) console.log('illegal', CM.check(st, p, a), JSON.stringify(a)); break; } st = CM.apply(st, p, a); }
    for (const F of st.farms) { farms++; const x = by[F.style] = by[F.style] || { n: 0, cat: 0, dog: 0, kennel: 0, tractor: 0 }; x.n++; if (F.cat) x.cat++; if (F.dog) x.dog++; if (CM.tilesOf(F, 'kennel').length) x.kennel++; if (Object.keys(F.lot).some(k => F.lot[k].tr)) x.tractor++; }
  }
  ok(`bots over 24 games: ${JSON.stringify(by)}`);
  if (illegal) fail(`bots made ${illegal} illegal moves`);
  const tot = k => Object.values(by).reduce((s, x) => s + x[k], 0);
  if (!tot('cat')) fail('no bot ever bought a barn cat'); if (!tot('dog')) fail('no bot ever bought a farm dog'); if (!tot('tractor')) fail('no bot ever built a chicken tractor');
  if (by.guard && by.grower && by.guard.dog / by.guard.n < by.grower.dog / by.grower.n) fail('the guard keeps a dog less often than the grower');
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found (NODE_PATH=$(npm root -g))'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start: ${e.message}`); continue; }
    const r = await pg.evaluate(() => {
      const F = CM_UI.S.st.farms[0];
      F.cat = { nm: 'Whiskers' }; F.lot['2,4'] = { k: 'kennel' }; F.dog = { nm: 'Rex', tr: 2 };
      F.lot['4,1'] = { k: 'coop', tr: 1, L: 'B', rb: 0, cl: 5, cy: F.yr, mv: CM_UI.S.st.t };
      const hens = F.birds.filter(b => b.s === 'h').slice(0, 2); for (const b of hens) b.h = '4,1';
      CM_UI.render();
      const q = s => !!document.querySelector('#main .lotsvg ' + s);
      return { cat: q('[data-a="animal"][data-k="cat"]'), dog: q('[data-a="animal"][data-k="dog"]'), tractor: q('[data-tractor]') };
    });
    if (!r.cat) fail(`${tag}: the cat isn't on the lot`); if (!r.dog) fail(`${tag}: the dog isn't on the lot`); if (!r.tractor) fail(`${tag}: the tractor isn't on the lot`);
    if (r.cat && r.dog && r.tractor) ok(`${tag}: cat, dog and tractor on the lot`);
    await pg.screenshot({ path: `${SHOTS}/animals-${tag}-lot.png` });
    await pw.press(pg, '[data-a="tab"][data-tab="flock"]', mobile);
    const fl = await pw.text(pg, '#main');
    if (!/Whiskers/.test(fl) || !/Rex/.test(fl)) fail(`${tag}: the flock tab doesn't list the cat and the dog`); else ok(`${tag}: the flock tab has Whiskers and Rex`);
    await pg.screenshot({ path: `${SHOTS}/animals-${tag}-flock.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.join(' | ')}`);
    await pg.close();
  }
  await br.close();
}

(async () => {
  if (!process.env.NOSCREEN) await screen().catch(e => fail('the browser check crashed: ' + e.message));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})();
