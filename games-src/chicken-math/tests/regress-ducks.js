// Regression (red first): ducks, the first animal that isn't a chicken.
// Andy, Dec 21, 2026: "I think we need to imagine new ways to expand it (maybe other animals...)".
// The rules this test holds the game to:
//   1. Ducks need a pond on the lot ($15, room for 4). The market sells laying ducks, drakes and ducklings; a duck
//      lives at the pond, never in a coop, and a chicken never at the pond.
//   2. Ducks lay duck eggs, which sell for more than eating eggs (plain without a drake, fertile with one).
//   3. Duck eggs hatch only in the incubator, and take 2 nights; a broody hen won't take them. Ducklings grow up and
//      move to the pond. No duck × chicken crosses.
//   4. Ducks are messy: each pond with ducks has a "clean water" bill; skip it and the pond turns to mud and its ducks
//      lose a heart.
//   5. Predators: foxes love ducks (a fox down the pond's column takes some); hawks and owls never take a duck (they
//      dive); snakes never take a grown duck.
//   6. A duck who dies gets a grave and a story like a hen; a drake is "he".
//   7. Bots build ponds and keep ducks, with no illegal moves.
//   8. On screen: ducks are drawn on the pond and open their cards there; a drake's card says drake and never
//      she/her/hen; a duck's card never he/him; a muddy pond is drawn.
// node tests/regress-ducks.js [url]
const load = require('./load');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
// eggs now wait in the nest boxes until someone collects them (Dec 2026): farm 0 collects every coop by hand, none cracked
function gather(st) { for (const k of CM.nestKeys(st.farms[0])) if (!st.over && CM.actor(st) === 0) st = CM.apply(st, 0, { t: 'collect', k, how: 'game', lost: [] }); return st; }
function night(st, skip, pred) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.dens = []; F.next = pred || null; F.cash = Math.max(F.cash, 200); st = CM.apply(st, 0, { t: 'end', skip: skip ? skip(CM.bills(st, F)) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return gather(toMe(st));
}
const A = CM.key(1, 2), POND = CM.key(3, 4), INC = CM.key(0, 1), BR = CM.key(0, 0);
function bird(st, F, nm, b, s, h, o) { st.nid++; const x = Object.assign({ id: st.nid, nm, b, s, a: 4, h, c: 3, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {}); F.birds.push(x); return x; }
// my farm with a pond (built by the rules), a shed of feed and money
function farm(seed, o) {
  o = o || {};
  let st = toMe(CM.newGame(seed, { farms: 2, years: 3 }));
  const F0 = st.farms[0]; F0.cash = 400; F0.feed = 8; F0.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
  if (o.pond !== false) {
    if (!CM.BUILD.pond) throw new Error('there is no pond (CM.BUILD.pond)');
    st = CM.apply(st, 0, { t: 'build', k: 'pond', at: POND });
  }
  if (o.inc) { st.farms[0].lot[INC] = { k: 'incubator', inc: 0 }; st.farms[0].lot[BR] = { k: 'brooder', lock: 0 }; }
  return st;
}

// 1. the pond and the market
tryIt('the pond', () => {
  if (!CM.BUILD.pond) { fail('there is no pond (CM.BUILD.pond)'); return; }
  if (!CM.BREED.duck || !CM.BREED.duck.duck) { fail('there is no duck (CM.BREED.duck with duck: true)'); return; }
  ok(`a pond costs $${CM.BUILD.pond.p}; ${CM.BREED.duck.full} ducks`);
  let s0 = CM.apply(farm(2000, { pond: false }), 0, { t: 'go' });
  if (!CM.check(s0, 0, { t: 'buy', item: 'hen', breed: 'duck', n: 1 })) fail('bought a duck with no pond'); else ok(`no pond: "${CM.check(s0, 0, { t: 'buy', item: 'hen', breed: 'duck', n: 1 })}"`);
  let st = CM.apply(farm(2000), 0, { t: 'go' });
  const why = CM.check(st, 0, { t: 'buy', item: 'hen', breed: 'duck', n: 2 });
  if (why) { fail('can\'t buy ducks with a pond: ' + why); return; }
  st = CM.apply(st, 0, { t: 'buy', item: 'hen', breed: 'duck', n: 2 });
  st = CM.apply(st, 0, { t: 'buy', item: 'rooster', breed: 'duck', n: 1 });
  const F = st.farms[0], ducks = F.birds.filter(b => b.b === 'duck');
  if (ducks.length !== 3) fail(`bought 2 ducks and a drake, have ${ducks.length}`);
  if (ducks.some(b => b.h !== POND)) fail(`ducks live at ${ducks.map(b => b.h)}, not at the pond ${POND}`); else ok(`${ducks.map(b => b.nm).join(', ')} live at the pond`);
  if (ducks.some(b => !b.nm)) fail('a duck has no name');
  if (CM.homeAt(F, POND) !== POND) fail('the pond is not a home for its ducks (CM.homeAt)');
  st = CM.apply(st, 0, { t: 'back' });
  const hen = st.farms[0].birds.find(b => b.b !== 'duck' && b.s === 'h'), duck = st.farms[0].birds.find(b => b.b === 'duck');
  if (!CM.check(st, 0, { t: 'move', ids: [hen.id], to: POND })) fail('a hen could be moved to the pond');
  if (!CM.check(st, 0, { t: 'move', ids: [duck.id], to: A })) fail('a duck could be moved into a coop'); else ok('ducks stay at the pond and hens in their coops');
  let s2 = CM.apply(farm(2001), 0, { t: 'go' }); s2 = CM.apply(s2, 0, { t: 'buy', item: 'hen', breed: 'duck', n: Math.min(3, s2.market.stock.hen.duck) });
  const roomLeft = CM.homeOf(s2.farms[0], POND).free;
  if (!CM.check(s2, 0, { t: 'buy', item: 'rooster', breed: 'duck', n: roomLeft + 1 })) fail('bought more ducks than the pond has room for'); else ok(`the pond holds ${CM.homeOf(s2.farms[0], POND).room}`);
});

// 2. duck eggs
tryIt('duck eggs', () => {
  let st = farm(2100); const F = st.farms[0];
  bird(st, F, 'Puddle', 'duck', 'h', POND); bird(st, F, 'Dabble', 'duck', 'h', POND);
  st = night(st);
  const c = st.farms[0].eggs.c || {};
  if (!(c.duck > 0)) fail(`two ducks laid no duck eggs: ${JSON.stringify(st.farms[0].eggs)}`); else ok(`two ducks laid ${c.duck} duck eggs`);
  st = CM.apply(st, 0, { t: 'go' });
  st.farms[0].eggs = { p: 12, f: [], c: { duck: 24 } };
  const eat = CM.apply(st, 0, { t: 'sellEggs', dz: 1 }).farms[0].cash - st.farms[0].cash;
  const why = CM.check(st, 0, { t: 'sellColour', kind: 'duck', dz: 1 });
  if (why) fail('can\'t sell duck eggs: ' + why);
  else { const got = CM.apply(st, 0, { t: 'sellColour', kind: 'duck', dz: 1 }).farms[0].cash - st.farms[0].cash; if (!(got > eat)) fail(`a dozen duck eggs paid $${got}, eating eggs $${eat}`); else ok(`a dozen duck eggs $${got} (eating eggs $${eat})`); }
  // with a drake they are fertile
  let s2 = farm(2101); const G = s2.farms[0];
  bird(s2, G, 'Puddle', 'duck', 'h', POND); bird(s2, G, 'Admiral', 'duck', 'r', POND);
  s2 = night(s2);
  const f = s2.farms[0].eggs.f.filter(x => x.damB === 'duck');
  if (!f.length || f.some(x => x.sireNm !== 'Admiral')) fail('a duck with a drake laid no fertile duck eggs fathered by him'); else ok(`with a drake: ${f.reduce((n, x) => n + x.n, 0)} fertile duck eggs, father Admiral`);
});

// 3. hatching
tryIt('hatching', () => {
  let st = farm(2200, { inc: true }); const F = st.farms[0];
  const d = bird(st, F, 'Puddle', 'duck', 'h', POND), dr = bird(st, F, 'Admiral', 'duck', 'r', POND);
  const hen = F.birds.find(b => b.b !== 'duck' && b.s === 'h'); hen.br = 1; hen.sit = 0;
  F.eggs = { p: 0, c: {}, f: [{ dam: d.id, damNm: 'Puddle', damB: 'duck', sire: dr.id, sireNm: 'Admiral', sireB: 'duck', n: 12, ck: POND, g: ['', '', '', ''] }] };
  const lot = CM.eggLots(F)[0].key;
  if (!CM.check(st, 0, { t: 'sit', id: hen.id, n: 6, lot })) fail(`${hen.nm} (a broody hen) was given duck eggs to sit on`); else ok(`a broody hen won't take duck eggs: "${CM.check(st, 0, { t: 'sit', id: hen.id, n: 6, lot })}"`);
  st = CM.apply(st, 0, { t: 'inc', at: INC, n: 10, lot });
  st = night(st);
  let ducklings = st.farms[0].birds.filter(b => b.b === 'duck' && b.s === 'c');
  if (ducklings.length) fail(`${ducklings.length} ducklings hatched after one night: duck eggs take two`);
  else if (!(st.farms[0].lot[INC].inc > 0)) fail('the duck eggs were gone from the incubator after one night');
  else ok(`after one night the ${st.farms[0].lot[INC].inc} duck eggs are still warming`);
  st = night(st);
  ducklings = st.farms[0].birds.filter(b => b.b === 'duck' && b.s === 'c');
  if (!ducklings.length) fail('no ducklings after two nights'); else ok(`after two nights: ${ducklings.map(b => b.nm).join(', ')} (ducklings of ${ducklings[0].fam && ducklings[0].fam.mo} and ${ducklings[0].fam && ducklings[0].fam.fa})`);
  if (ducklings.some(b => b.h !== BR)) fail('ducklings did not go to the brooder');
  st = night(st);
  const grown = st.farms[0].birds.filter(b => ducklings.some(x => x.id === b.id));
  if (!grown.length || grown.some(b => b.s === 'c' || b.h !== POND)) fail(`ducklings did not grow up and move to the pond: ${grown.map(b => b.nm + '@' + b.h + '/' + b.s).join(', ')}`); else ok(`${grown.length} ducklings grew up and moved to the pond`);
  const x = CM.crossOf('duck', 'red');
  if (x && CM.BREED[x] && !CM.BREED[x].duck) fail(`a duck and a Red make a ${x}: no duck × chicken crosses`); else ok('no duck × chicken crosses');
});

// 4. mess
tryIt('mess', () => {
  let st = farm(2300); const F = st.farms[0];
  bird(st, F, 'Puddle', 'duck', 'h', POND, { c: 3 }); bird(st, F, 'Dabble', 'duck', 'h', POND, { c: 3 });
  const bill = CM.bills(st, st.farms[0]).find(x => x.id.indexOf(POND) >= 0);
  if (!bill) { fail('no bill for the pond with ducks on it'); return; }
  ok(`the pond's bill: "${bill.n}" $${bill.cost}; skip it: ${bill.skip}`);
  st = night(st, bills => [bill.id]);
  const G = st.farms[0], ds = G.birds.filter(b => b.b === 'duck');
  if (!G.lot[POND].mud) fail('skipping the pond\'s water bill left no mud (lot tile .mud)'); else ok('the pond turned to mud');
  if (ds.some(b => b.c >= 3)) fail(`ducks on a muddy pond kept their hearts: ${ds.map(b => b.c)}`); else ok(`ducks on a muddy pond lost a heart (${ds.map(b => b.c)})`);
  st = night(st);
  if (st.farms[0].lot[POND].mud) fail('paying for clean water did not clear the mud');
});

// 5. predators
tryIt('predators', () => {
  let fox = 0, foxN = 0, sky = 0, snake = 0;
  for (let seed = 2400; seed < 2430; seed++) {
    let st = farm(seed); const F = st.farms[0];
    F.birds = F.birds.filter(b => false);
    for (let i = 0; i < 4; i++) bird(st, F, 'Duck' + 'abcd'[i], 'duck', 'h', POND);
    const m = CM.wouldMeet(F, 'fox', 'field', 4);
    if (seed === 2400) { if (!m || m.res !== 'open' || m.at !== POND) fail(`a fox down column 5 would meet ${JSON.stringify(m)}, expected the open pond`); else ok(`a fox down the pond's column would get into ${m.what}`); }
    const before = st.farms[0].birds.length;
    const s1 = night(st, null, { type: 'fox', edge: 'field', roll: 5, col: 4, lo: 4, hi: 5 });
    foxN++; fox += before - s1.farms[0].birds.length;
    const s2 = night(st, null, { type: seed % 2 ? 'hawk' : 'owl' }); sky += before - s2.farms[0].birds.length;
    const s3 = night(st, null, { type: 'snake', edge: 'field', roll: 5, col: 4, lo: 4, hi: 5 }); snake += before - s3.farms[0].birds.length;
  }
  if (!(fox / foxN >= 1)) fail(`foxes down the pond's column took ${fox} ducks in ${foxN} nights`); else ok(`foxes took ${fox} ducks in ${foxN} visits to the pond`);
  if (sky) fail(`hawks and owls took ${sky} ducks`); else ok('hawks and owls never took a duck');
  if (snake) fail(`snakes took ${snake} grown ducks`); else ok('snakes never took a grown duck');
});

// 6. graves
tryIt('graves', () => {
  let st = farm(2500); const F = st.farms[0]; F.birds = [];
  bird(st, F, 'Puddle', 'duck', 'h', POND, { log: [[0, 'came to the farm'], [1, 'laid her first duck egg']] });
  bird(st, F, 'Dabble', 'duck', 'h', POND);
  for (let k = 0; k < 6 && !st.farms[0].graves.length; k++) st = night(st, null, { type: 'fox', edge: 'field', roll: 5, col: 4, lo: 4, hi: 5 });
  const g = st.farms[0].graves.find(x => x.b === 'duck');
  if (!g) fail('a duck taken by a fox has no grave');
  else if (!g.log || !g.log.length || !/fox/.test(g.how)) fail(`a duck's grave has no story: ${JSON.stringify(g).slice(0, 200)}`); else ok(`${g.nm} the duck has a grave: ${g.how}`);
});

// 7. bots
tryIt('bots', () => {
  let ponds = 0, ducks = 0;
  for (let g = 0; g < 24; g++) {
    let st = CM.newGame(5200 + g, { allBots: true, farms: 2 + (g % 3), years: 3 }), n = 0;
    while (!st.over && n++ < 30000) {
      const p = CM.actor(st), a = Bot.act(st, p), why = CM.check(st, p, a);
      if (why) { fail(`bot illegal move: ${why} ${JSON.stringify(a)}`); break; }
      st = CM.apply(st, p, a);
    }
    for (const F of st.farms) { if (CM.tilesOf(F, 'pond').length) ponds++; ducks += F.birds.filter(b => b.b === 'duck').length; }
  }
  if (!ponds || !ducks) fail(`in 24 all-bot games bots built ${ponds} ponds and ended with ${ducks} ducks`); else ok(`bots built ${ponds} ponds and ended with ${ducks} ducks`);
});

// 8. the screen
async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found; the screen was not checked'); return; }
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const tag = mobile ? 'phone' : 'desktop';
    const pg = await (await br.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL); break; }
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(200);
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(60); }
    const ids = await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0];
      F.lot['3,4'] = { k: 'pond', mud: 1 };
      const add = (nm, s) => { st.nid++; F.birds.push({ id: st.nid, nm, b: 'duck', s, a: 4, h: '3,4', c: 3, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }); return st.nid; };
      const r = { duck: add('Puddle', 'h'), drake: add('Admiral', 's' === 's' ? 'r' : 'h') };
      CM_UI.U.queue.length = 0; CM_UI.render(); return r;
    });
    for (const [kind, id] of Object.entries(ids)) {
      const el = pg.locator(`#main svg [data-a="bird"][data-id="${id}"]`).first();
      if (!(await el.count())) { fail(`${tag}: the ${kind} is not drawn on the lot`); continue; }
      const inPond = await pg.evaluate(id => { const e = document.querySelector(`#main svg [data-a="bird"][data-id="${id}"]`), t = document.querySelector('#main svg [data-a="tile"][data-k="3,4"]'); const a = e.getBoundingClientRect(), b = t.getBoundingClientRect(); const cx = a.left + a.width / 2, cy = a.top + a.height / 2; return cx >= b.left && cx <= b.right && cy >= b.top - 8 && cy <= b.bottom + 8; }, id);
      if (!inPond) fail(`${tag}: the ${kind} is not drawn on the pond`);
      try { if (mobile) await el.tap({ timeout: 2000 }); else await el.click({ timeout: 2000 }); } catch (e) { fail(`${tag}: can't tap the ${kind} on the pond (${String(e.message).split('\n')[0]})`); continue; }
      await pg.waitForTimeout(150);
      const t = await pg.evaluate(() => { const s = document.getElementById('sheet'); return s.hidden ? '' : s.innerText.replace(/\s+/g, ' '); });
      if (!t) { fail(`${tag}: tapping the ${kind} opened nothing`); continue; }
      if (kind === 'drake') { if (!/drake/i.test(t) || /\b(she|her|hers|herself|hen)\b/i.test(t)) fail(`${tag}: the drake's card: "${t.slice(0, 220)}"`); else ok(`${tag}: the drake's card says drake, and he is "he"`); }
      else { if (!/duck/i.test(t) || /\b(he|him|his|himself)\b/i.test(t)) fail(`${tag}: the duck's card: "${t.slice(0, 220)}"`); else ok(`${tag}: the duck's card says duck, and she is "she"`); }
      await pg.evaluate(() => { const c = document.querySelector('#sheet [data-a="close"]'); if (c) c.click(); });
    }
    const mud = await pg.$('#main svg .pond.mud');
    if (!mud) fail(`${tag}: a muddy pond is not drawn as mud (.pond.mud)`); else ok(`${tag}: the muddy pond is drawn`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-ducks: ${fails.length} failed` : 'regress-ducks: all passed');
  process.exit(fails.length ? 1 : 0);
})();
