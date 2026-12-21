// Regression (red first): chick school comes back, as a building on the lot.
// Andy, Dec 21, 2026: "most of my chicks come out as roosters. Do we still have the chick training facility?" A chick's
// sex was a coin flip when it grew up, with no way to know it sooner or to do anything with a cockerel but sell him grown.
// The rules this test holds the game to:
//   1. A Chick school ($20) is a building on the lot. With one, a chick can be vent-sexed ($1: you know now whether it
//      is a pullet or a cockerel), vaccinated ($1: it never falls ill) and given a lesson ($2: a pullet learns to
//      mother, the Motherly quirk; a cockerel learns to guard, the Guard quirk). No school: no lessons.
//   2. The odds stay honest: about half of sexed chicks are cockerels, and each grows up the sex it was sexed as.
//   3. Vaccinated birds never fall ill, even in a coop with no fresh bedding.
//   4. A guard rooster: foxes take 2 birds fewer from his coop (a plain rooster: 1 fewer), and he keeps the peace with
//      another rooster in his coop (no squabble).
//   5. Sex-link chicks show their sex at hatch, with no school.
//   6. A sexed chick sells at market: a pullet chick for more than an unsexed chick, a cockerel chick for something.
//   7. Bots use the school (all-bot games: some farm builds one and sexes chicks).
//   8. On screen (phone and desktop): a chick's card has the school's buttons; tapping "Vent-sex" says pullet or cockerel.
// node tests/regress-chick-school.js [url]   (part 8 needs Playwright and a static server on the repo root)
const load = require('./load');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
// one night: my farm pays what it is told to (skip: a function of the bills), the rivals play as bots; no predators at my farm
function night(st, skip, keepPred) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; if (!keepPred) { F.next = null; F.dens = []; } F.cash = Math.max(F.cash, 200); st = CM.apply(st, 0, { t: 'end', skip: skip ? skip(CM.bills(st, F)) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
let nid = 0;
function chick(st, F, at, o) { st.nid++; const b = Object.assign({ id: st.nid, nm: 'Chick' + (++nid), b: 'red', s: 'c', a: 0, h: at, c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {}); F.birds.push(b); return b; }
function grown(st, F, at, nm, s, o) { st.nid++; const b = Object.assign({ id: st.nid, nm, b: 'red', s, a: 4, h: at, c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {}); F.birds.push(b); return b; }
const A = CM.key(1, 2), BR = CM.key(0, 0), SCH = CM.key(0, 1);
// my farm: the starting coop, a brooder of 10 red chicks, cash, feed
function setup(seed, school) {
  let st = toMe(CM.newGame(seed, { farms: 2, years: 3 }));
  const F = st.farms[0];
  F.cash = 300; F.feed = 8; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
  F.lot[BR] = { k: 'brooder', lock: 0 };
  if (school) { const why = CM.check(st, 0, { t: 'build', k: 'school', at: SCH }); if (why) throw new Error('can\'t build a school: ' + why); st = CM.apply(st, 0, { t: 'build', k: 'school', at: SCH }); }
  const G = st.farms[0];
  for (let i = 0; i < 10; i++) chick(st, G, BR);
  return st;
}
const chicksOf = F => F.birds.filter(b => b.s === 'c');

// 1. the building and its three lessons
tryIt('the school', () => {
  if (!CM.BUILD.school) { fail('there is no Chick school building (CM.BUILD.school)'); return; }
  ok(`Chick school: $${CM.BUILD.school.p}`);
  let st = setup(311, false);
  const ids = chicksOf(st.farms[0]).map(b => b.id);
  const why = CM.check(st, 0, { t: 'school', what: 'sex', ids });
  if (!why) fail('a farm with no school could sex chicks'); else ok(`no school: "${why}"`);
  st = setup(311, true);
  const F0 = st.farms[0], cash0 = F0.cash;
  const s2 = CM.apply(st, 0, { t: 'school', what: 'sex', ids: chicksOf(F0).map(b => b.id) });
  const F = s2.farms[0], sexed = chicksOf(F).filter(b => b.sx === 'r' || b.sx === 'h');
  if (sexed.length !== 10) fail(`sexed 10 chicks, ${sexed.length} know their sex`); else ok(`10 chicks sexed: ${sexed.filter(b => b.sx === 'h').length} pullets, ${sexed.filter(b => b.sx === 'r').length} cockerels`);
  if (cash0 - F.cash !== 10) fail(`sexing 10 chicks cost $${cash0 - F.cash}, expected $10 ($1 a chick)`);
  const s3 = CM.apply(s2, 0, { t: 'school', what: 'vax', ids: chicksOf(F).map(b => b.id) });
  if (!chicksOf(s3.farms[0]).every(b => b.vx)) fail('vaccinated chicks are not marked vaccinated (b.vx)'); else ok('10 chicks vaccinated');
  if (s2.farms[0].cash - s3.farms[0].cash !== 10) fail(`vaccinating 10 chicks cost $${s2.farms[0].cash - s3.farms[0].cash}, expected $10`);
  const p = chicksOf(s3.farms[0]).find(b => b.sx === 'h'), c = chicksOf(s3.farms[0]).find(b => b.sx === 'r');
  let s4 = s3;
  if (p) { s4 = CM.apply(s4, 0, { t: 'school', what: 'train', ids: [p.id] }); const q = s4.farms[0].birds.find(b => b.id === p.id).q; if (q.indexOf('broody') < 0) fail(`a pullet's lesson didn't make her Motherly: ${q}`); else ok('a pullet chick learned to mother (Motherly)'); }
  if (c) { s4 = CM.apply(s4, 0, { t: 'school', what: 'train', ids: [c.id] }); const q = s4.farms[0].birds.find(b => b.id === c.id).q; if (q.indexOf('guard') < 0) fail(`a cockerel's lesson didn't make him a Guard: ${q}`); else ok('a cockerel chick learned to guard'); }
  if (!CM.QUIRKS.guard) fail('no Guard quirk');
  // an unsexed chick can't have a lesson (you don't know which)
  const st5 = setup(312, true), u = chicksOf(st5.farms[0])[0];
  if (!CM.check(st5, 0, { t: 'school', what: 'train', ids: [u.id] })) fail('a chick of unknown sex was given a lesson'); else ok('a chick must be sexed before its lesson');
  // 2. they grow up as sexed
  const s5 = night(night(s4));
  const back = s5.farms[0].birds.filter(b => sexed.some(x => x.id === b.id));
  const wrong = back.filter(b => b.s !== sexed.find(x => x.id === b.id).sx);
  if (!back.length) fail('none of the sexed chicks were found after they grew up');
  else if (wrong.length) fail(`${wrong.length} of ${back.length} sexed chicks grew up the other sex`); else ok(`all ${back.length} sexed chicks grew up the sex they were sexed as`);
});

// 2. honest odds
tryIt('the odds', () => {
  let r = 0, n = 0;
  for (let seed = 400; seed < 440; seed++) {
    let st = setup(seed, true);
    st = CM.apply(st, 0, { t: 'school', what: 'sex', ids: chicksOf(st.farms[0]).map(b => b.id) });
    for (const b of chicksOf(st.farms[0])) { n++; if (b.sx === 'r') r++; }
  }
  if (!n) { fail('no chicks sexed'); return; }
  const p = r / n;
  if (p < 0.42 || p > 0.58) fail(`${r} of ${n} sexed chicks were cockerels (${Math.round(100 * p)}%): the odds should stay about 50/50`); else ok(`${r} of ${n} sexed chicks were cockerels (${Math.round(100 * p)}%)`);
});

// 3. vaccinated birds never fall ill, even with no fresh bedding
tryIt('vaccination', () => {
  let ill = { vx: 0, plain: 0 };
  for (const vx of [true, false]) for (let seed = 500; seed < 506; seed++) {
    let st = toMe(CM.newGame(seed, { farms: 2, years: 4 }));
    const F = st.farms[0];
    F.cash = 300; F.feed = 8; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
    F.birds = [];
    for (let i = 0; i < 8; i++) grown(st, F, A, (vx ? 'Vax' : 'Pla') + 'abcdefgh'[i], 'h', vx ? { vx: 1 } : {});
    for (let k = 0; k < 8 && !st.over; k++) {
      st = night(st, bills => bills.filter(x => x.id.indexOf('bed:') === 0).map(x => x.id));
      for (const b of st.farms[0].birds) if (b.sick) { ill[vx ? 'vx' : 'plain']++; b.sick = 0; }
    }
  }
  if (!ill.plain) fail('setup: unvaccinated birds with no bedding never fell ill, so the test proves nothing');
  if (ill.vx) fail(`vaccinated birds fell ill ${ill.vx} times`); else ok(`vaccinated birds never fell ill (unvaccinated: ${ill.plain} times)`);
});

// 4. a guard rooster
tryIt('the guard rooster', () => {
  const kills = { guard: [], plain: [] };
  for (const guard of [true, false]) for (let seed = 600; seed < 660; seed++) {
    let st = toMe(CM.newGame(seed, { farms: 2, years: 3 }));
    const F = st.farms[0];
    F.cash = 300; F.feed = 8; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
    F.birds = []; F.dens = [];
    for (let i = 0; i < 4; i++) grown(st, F, A, 'Hen' + 'abcd'[i], 'h');
    grown(st, F, A, guard ? 'Warden' : 'Plain', 'r', { q: guard ? ['guard'] : ['early'] });
    // a fox from the field down column 3, straight at coop A (no fence or trap in the way)
    F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 };
    const t0 = st.t, n0 = st.evN; let n = 0;
    while (st.t === t0 && n++ < 2000) { const pid = CM.actor(st); st = CM.apply(st, pid, pid === 0 ? { t: 'end', skip: [] } : Bot.act(st, pid)); }
    const e = st.ev.find(x => x.n > n0 && x.f === 0 && x.k === 'pred' && x.pred === 'fox');
    if (e) kills[guard ? 'guard' : 'plain'].push(e.kills || 0);
  }
  const avg = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
  if (!kills.guard.length || !kills.plain.length) { fail('setup: the fox never came'); return; }
  const most = Math.max(...kills.guard);
  if (most > CM.FOX_TAKES[5] - 2) fail(`a fox took ${most} birds from a guard rooster's coop; at most ${CM.FOX_TAKES[5] - 2} (2 fewer than the fox's best night)`);
  if (!(avg(kills.guard) < avg(kills.plain))) fail(`foxes took ${avg(kills.guard).toFixed(2)} birds a visit from a guard's coop and ${avg(kills.plain).toFixed(2)} from a plain rooster's`);
  else ok(`foxes took ${avg(kills.guard).toFixed(2)} birds a visit from a guard's coop, ${avg(kills.plain).toFixed(2)} from a plain rooster's`);
  // he keeps the peace with another rooster
  let st = toMe(CM.newGame(700, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.birds = []; F.cash = 300; F.feed = 8;
  for (let i = 0; i < 3; i++) grown(st, F, A, 'Hen' + 'abc'[i], 'h');
  grown(st, F, A, 'Warden', 'r', { q: ['guard'] }); grown(st, F, A, 'Romeo', 'r');
  const n0 = st.evN; st = night(st);
  if (st.ev.some(x => x.n > n0 && x.f === 0 && x.k === 'squabble')) fail('a guard rooster squabbled with the other rooster in his coop'); else ok('a guard rooster keeps the peace with another rooster');
});

// 5. Sex-link chicks show their sex at hatch
tryIt('sex-link chicks', () => {
  let st = toMe(CM.newGame(800, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.birds = []; F.cash = 300; F.feed = 8;
  F.lot[BR] = { k: 'brooder', lock: 0 }; F.lot[CM.key(0, 1)] = { k: 'incubator', inc: 0 };
  const h = grown(st, F, A, 'Ruby', 'h'), r = grown(st, F, A, 'Bars', 'r', { b: 'barred' });
  F.eggs = { p: 0, f: [{ dam: h.id, damNm: 'Ruby', damB: 'red', sire: r.id, sireNm: 'Bars', sireB: 'barred', n: 10, ck: A, g: ['', '', '', ''] }] };
  st = CM.apply(st, 0, { t: 'inc', at: CM.key(0, 1), n: 10 });
  st = night(st);
  const ch = st.farms[0].birds.filter(b => b.s === 'c' && b.b === 'sexlink');
  if (!ch.length) fail('setup: no Sex-link chicks hatched');
  else if (ch.some(b => b.sx !== 'r' && b.sx !== 'h')) fail(`${ch.filter(b => !b.sx).length} of ${ch.length} Sex-link chicks don't show their sex at hatch`);
  else ok(`${ch.length} Sex-link chicks hatched knowing their sex (${ch.filter(b => b.sx === 'h').length} pullets by their colour)`);
});

// 6. sexed chicks at market
tryIt('selling chicks', () => {
  const st = setup(900, true), F = st.farms[0], [a, b, c] = chicksOf(F);
  a.sx = 'h'; b.sx = 'r';
  const v = x => CM.birdValue(x);
  if (!(v(a) > v(c))) fail(`a sexed pullet chick is worth $${v(a)}, an unsexed chick $${v(c)}: a known pullet should be worth more`); else ok(`pullet chick $${v(a)}, unsexed chick $${v(c)}, cockerel chick $${v(b)}`);
  if (!(v(b) >= 1)) fail('a cockerel chick is worth nothing');
  const s2 = CM.apply(st, 0, { t: 'go' });
  const why = CM.check(s2, 0, { t: 'sellBirds', ids: [b.id] });
  if (why) fail(`can't sell a cockerel chick at market: ${why}`);
  else { const s3 = CM.apply(s2, 0, { t: 'sellBirds', ids: [b.id] }); ok(`sold a cockerel chick young for $${s3.farms[0].cash - s2.farms[0].cash}`); }
});

// 7. bots use the school
tryIt('bots', () => {
  let schools = 0, sexed = 0, guards = 0;
  for (let g = 0; g < 24; g++) {
    let st = CM.newGame(3100 + g, { allBots: true, farms: 2 + (g % 3), years: 3 }), n = 0;
    while (!st.over && n++ < 30000) {
      const p = CM.actor(st), a = Bot.act(st, p);
      const why = CM.check(st, p, a); if (why) throw new Error('bot made an illegal move: ' + why + ' ' + JSON.stringify(a));
      if (a.t === 'school') { if (a.what === 'sex') sexed += a.ids.length; if (a.what === 'train') guards++; }
      st = CM.apply(st, p, a);
    }
    for (const F of st.farms) if (CM.tilesOf(F, 'school').length) schools++;
  }
  if (!schools || !sexed) fail(`in 24 all-bot games bots built ${schools} schools and sexed ${sexed} chicks`); else ok(`bots built ${schools} schools, sexed ${sexed} chicks, gave ${guards} lessons`);
});

// 8. the screen
async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found (set NODE_PATH=$(npm root -g)); the screen was not checked'); return; }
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
    const id = await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0];
      F.cash = 200; F.lot['0,0'] = { k: 'brooder', lock: 0 };
      if (CM.BUILD.school) F.lot['0,1'] = { k: 'school' };
      st.nid++; F.birds.push({ id: st.nid, nm: 'Sprout', b: 'red', s: 'c', a: 0, h: '0,0', c: 2, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 });
      CM_UI.U.queue.length = 0; CM_UI.render(); return st.nid;
    });
    await pg.locator(`#main svg [data-a="bird"][data-id="${id}"]`).first().click({ force: true });
    await pg.waitForTimeout(150);
    const btn = await pg.$('#sheet [data-a="school"][data-what="sex"]');
    if (!btn) fail(`${tag}: a chick's card has no "Vent-sex" button from the school`);
    else {
      await btn.click(); await pg.waitForTimeout(150);
      const t = await pg.evaluate(() => document.getElementById('sheet').innerText);
      if (!/pullet|cockerel/i.test(t)) fail(`${tag}: after sexing, the card doesn't say pullet or cockerel`); else ok(`${tag}: tapping Vent-sex shows "${(t.match(/[^\n]*(pullet|cockerel)[^\n]*/i) || [''])[0].trim().slice(0, 80)}"`);
      if (!(await pg.$('#sheet [data-a="school"][data-what="vax"]'))) fail(`${tag}: no Vaccinate button`);
    }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-chick-school: ${fails.length} failed` : 'regress-chick-school: all passed');
  process.exit(fails.length ? 1 : 0);
})();
