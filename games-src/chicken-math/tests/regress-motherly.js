// Regression (red first). Andy, Dec 21, 2026: "how do motherly hens work? are they different than broody? broody
// [hens] should be able to accept eggs to sit on and motherly hens should be able to take [chicks] and protect them?
// or instead of a brooder?"
// Before this, Motherly (the quirk key 'broody') only made a hen go broody more often: a born mother had no chicks of
// her own to raise unless she happened to go broody, and every bought chick needed a brooder.
// The rules this test holds the game to:
//   1. A grown, healthy Motherly hen (not a duck), broody or not, any season, takes up to 6 chicks under her wing in
//      her own coop: bought at market or chick days ({ to: her id }) with no brooder at home, or moved from the brooder
//      ({ t: 'mother', id: her, ids: [chicks] }). They live in her coop with her (c.h her coop, c.m her id).
//   2. Not for: a hen without the quirk, a sick hen, a duck, ducklings, a 7th chick, a coop without room (a chick
//      takes half a bird's place).
//   3. Her chicks start with one heart more than a chick in the brooder.
//   4. She guards them: a snake in her coop never gets her chicks (she drives it off, and the news says so by name);
//      a fox raid takes grown birds, never her chicks; the cold snap never takes them.
//   5. The cost: she lays half while she has chicks.
//   6. Grown up, her chicks stay in her coop if there is room, and move to a coop with room if there is not.
//   7. Incubator chicks with no brooder room go under a Motherly hen with room, not to a neighbour.
//   8. Broody is still broody: a broody Motherly hen with chicks can still sit on eggs.
//   9. The words: Motherly says she raises chicks with no brooder and guards them; Family man (a rooster) never says
//      laying, broody or she; the brooder says a Motherly hen can raise chicks instead.
//  10. On screen (phone and desktop): her card says "Mothering N chicks" and names them, and has a control to give her
//      chicks from the brooder; a brooder chick's card offers her; her chick's card names her; at market the chick
//      stock offers a choice between the brooder and her; help explains broody and Motherly. No page errors.
// node tests/regress-motherly.js [url] [screenshot dir]
const load = require('./load');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html';
const SHOTS = process.argv[3] || '';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e).toString().split('\n')[0]); } };

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, skip, pred) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.dens = []; F.next = pred || null; F.cash = Math.max(F.cash, 200); st = CM.apply(st, 0, { t: 'end', skip: skip ? skip(CM.bills(st, F)) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const A = CM.key(1, 2), B = CM.key(3, 0), BR = CM.key(0, 0), INC = CM.key(0, 1);
function bird(st, F, nm, b, s, h, o) { st.nid++; const x = Object.assign({ id: st.nid, nm, b, s, a: 4, h, c: 3, q: ['showoff'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {}); F.birds.push(x); return x; }
const chick = (st, F, nm, h, o) => bird(st, F, nm, 'red', 'c', h, Object.assign({ a: 0, c: 2 }, o || {}));
// my farm: coop A with its 3 runs (room 8), a feed shed, no brooder, plenty of money; Clover is Motherly
function farm(seed, o) {
  o = o || {};
  const st = toMe(CM.newGame(seed, { farms: 2, years: 3 }));
  const F = st.farms[0]; F.cash = 400; F.feed = 8; F.birds = []; F.eggs = { p: 0, f: [], c: {} };
  F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
  if (o.brooder) F.lot[BR] = { k: 'brooder', lock: 0 };
  const clover = bird(st, F, 'Clover', 'red', 'h', A, { q: ['broody'] });
  const daisy = bird(st, F, 'Daisy', 'red', 'h', A, { q: ['showoff'] });
  return { st, F, clover, daisy };
}
const mine = (st, nm) => st.farms[0].birds.find(b => b.nm === nm);

// 1. bought chicks under her wing, no brooder at home; and moved from the brooder
tryIt('bought chicks', () => {
  let { st, clover } = farm(7100);
  st = CM.apply(st, 0, { t: 'go' });
  const plain = CM.check(st, 0, { t: 'buy', item: 'chick', breed: 'red', n: 3 });
  if (!plain) fail('bought chicks with no brooder and no mother named');
  const a = { t: 'buy', item: 'chick', breed: 'red', n: 3, to: clover.id }, why = CM.check(st, 0, a);
  if (why) { fail(`can't buy chicks for Clover (Motherly, room in coop A, no brooder): ${why}`); return; }
  st = CM.apply(st, 0, a);
  const F = st.farms[0], ch = F.birds.filter(b => b.s === 'c');
  if (ch.length !== 3) fail(`bought 3 chicks for Clover, have ${ch.length}`);
  if (ch.some(c => c.h !== A || c.m !== clover.id)) fail(`Clover's bought chicks are not with her in coop A: ${ch.map(c => c.h + '/' + c.m)}`); else ok(`${ch.map(c => c.nm).join(', ')} came home under Clover's wing in coop A`);
  if (ch.some(c => c.c !== 3)) fail(`her chicks have ${ch.map(c => c.c)} hearts; a chick starts with 2, hers with 3`); else ok('her chicks start with 3 hearts (a brooder chick 2)');
  // chick days too
  st.market.stall = CM.makeStall(st, 'chickday'); st.market.stall.br = 'red';
  const s2 = CM.check(st, 0, { t: 'stall', what: 'chick', n: 2, to: clover.id });
  if (s2) fail(`can't buy chick-day chicks for Clover: ${s2}`); else ok('chick-day chicks can go to Clover too');
});
tryIt('from the brooder', () => {
  let { st, F, clover } = farm(7101, { brooder: true });
  const p = chick(st, F, 'Peep', BR), q = chick(st, F, 'Bean', BR), r = chick(st, F, 'Sprout', BR);
  const a = { t: 'mother', id: clover.id, ids: [p.id, q.id] }, why = CM.check(st, 0, a);
  if (why) { fail(`can't give Clover two brooder chicks: ${why}`); return; }
  st = CM.apply(st, 0, a);
  const G = st.farms[0];
  if (mine(st, 'Peep').h !== A || mine(st, 'Peep').m !== clover.id || mine(st, 'Bean').m !== clover.id) fail('Peep and Bean did not move under Clover');
  else ok('Peep and Bean moved from the brooder to Clover in coop A');
  if (mine(st, 'Sprout').h !== BR) fail('Sprout moved too');
  if (CM.birdsIn(G, BR).length !== 1) fail(`the brooder still has ${CM.birdsIn(G, BR).length} chicks`);
  if (mine(st, 'Peep').c !== 3) fail(`Peep has ${mine(st, 'Peep').c} hearts under Clover; want one more than in the brooder (3)`);
});

// 2. who can't
tryIt('who can not mother', () => {
  let { st, F, clover, daisy } = farm(7102, { brooder: true });
  const p = chick(st, F, 'Peep', BR);
  if (!CM.check(st, 0, { t: 'mother', id: daisy.id, ids: [p.id] })) fail('Daisy (not Motherly) took a chick');
  else ok(`not Motherly: "${CM.check(st, 0, { t: 'mother', id: daisy.id, ids: [p.id] })}"`);
  clover.sick = 1;
  if (!CM.check(st, 0, { t: 'mother', id: clover.id, ids: [p.id] })) fail('a sick hen took a chick'); else ok(`sick: "${CM.check(st, 0, { t: 'mother', id: clover.id, ids: [p.id] })}"`);
  clover.sick = 0;
  const young = bird(st, F, 'Tilly', 'red', 'h', A, { a: 1, q: ['broody'] });
  if (!CM.check(st, 0, { t: 'mother', id: young.id, ids: [p.id] })) fail('a pullet (1 season) took a chick');
  F.lot[CM.key(3, 4)] = { k: 'pond' };
  const duck = bird(st, F, 'Puddles', 'duck', 'h', CM.key(3, 4), { q: ['broody'] });
  if (!CM.check(st, 0, { t: 'mother', id: duck.id, ids: [p.id] })) fail('a duck took a chick'); else ok(`a duck: "${CM.check(st, 0, { t: 'mother', id: duck.id, ids: [p.id] })}"`);
  const dl = bird(st, F, 'Dabble', 'duck', 'c', BR, { a: 0 });
  if (!CM.check(st, 0, { t: 'mother', id: clover.id, ids: [dl.id] })) fail('Clover took a duckling'); else ok(`a duckling: "${CM.check(st, 0, { t: 'mother', id: clover.id, ids: [dl.id] })}"`);
  const grown = bird(st, F, 'Pip', 'red', 'h', BR, { a: 1 });
  if (!CM.check(st, 0, { t: 'mother', id: clover.id, ids: [grown.id] })) fail('Clover "mothered" a grown pullet');
  // six at most
  const six = []; for (let i = 0; i < 6; i++) six.push(chick(st, F, 'C' + i, A, { m: clover.id }).id);
  if (!CM.check(st, 0, { t: 'mother', id: clover.id, ids: [p.id] })) fail('Clover took a 7th chick'); else ok(`a 7th chick: "${CM.check(st, 0, { t: 'mother', id: clover.id, ids: [p.id] })}"`);
  // room: a coop with no runs (room 2) holding Clover and Daisy has no room for a chick
  let s2 = farm(7103, { brooder: true });
  const G = s2.F; for (const k of Object.keys(G.lot)) if (G.lot[k].k === 'run') delete G.lot[k];
  const pp = chick(s2.st, G, 'Peep', BR);
  if (!CM.check(s2.st, 0, { t: 'mother', id: s2.clover.id, ids: [pp.id] })) fail('Clover took a chick into a full coop (2 of 2)'); else ok(`full coop: "${CM.check(s2.st, 0, { t: 'mother', id: s2.clover.id, ids: [pp.id] })}"`);
  // a duckling bought "for" her
  let s3 = farm(7104); s3.st = CM.apply(s3.st, 0, { t: 'go' });
  if (s3.st.market.stock.chick.duck && !CM.check(s3.st, 0, { t: 'buy', item: 'chick', breed: 'duck', n: 1, to: s3.clover.id })) fail('bought a duckling for Clover');
});

// 4. she guards them
tryIt('snake', () => {
  let { st, F, clover } = farm(7105);
  const kids = [chick(st, F, 'Peep', A, { m: clover.id }), chick(st, F, 'Bean', A, { m: clover.id })];
  const i0 = st.ev.length;
  st = night(st, null, { type: 'snake', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 });
  const G = st.farms[0], lost = kids.filter(c => !G.birds.some(b => b.id === c.id));
  const news = st.ev.slice(i0).filter(e => e.f === 0 && e.k === 'pred').map(e => e.txt).join(' | ');
  if (!/snake/i.test(news)) fail('setup: the snake did not come: ' + news);
  else if (lost.length) fail(`the snake ate ${lost.map(c => c.nm).join(' and ')} under Clover's wing: ${news}`);
  else if (!/Clover/.test(news)) fail(`Clover's chicks lived, but the news doesn't say she drove the snake off: ${news}`);
  else ok('snake: ' + news);
});
tryIt('fox', () => {
  let { st, F, clover } = farm(7106);
  const kids = [chick(st, F, 'Peep', A, { m: clover.id }), chick(st, F, 'Bean', A, { m: clover.id })];
  bird(st, F, 'Hattie', 'red', 'h', A); bird(st, F, 'Nell', 'red', 'h', A);
  st = night(st, null, { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 });
  const G = st.farms[0], lost = kids.filter(c => !G.birds.some(b => b.id === c.id));
  if (lost.length) fail(`a fox took ${lost.map(c => c.nm).join(' and ')}, Clover's chicks`); else ok(`a fox raid: Clover's chicks all safe (${G.stats.lost} grown lost)`);
});
tryIt('cold snap', () => {
  let died = 0, tried = 0;
  for (let k = 0; k < 8; k++) {
    let { st, F, clover } = farm(7200 + k);
    while (st.t % 4 !== 3) st = night(st);
    const G = st.farms[0]; G.birds = G.birds.filter(b => b.s !== 'c');
    const c = G.birds.find(b => b.nm === 'Clover'); c.sick = 0; c.h = A; c.br = 0;
    for (let i = 0; i < 6; i++) { chick(st, G, 'K' + k + 'x' + i, A, { m: c.id }); tried++; }
    const i0 = st.ev.length;
    st = night(st, bills => bills.filter(x => x.id.indexOf('bed:') === 0).map(x => x.id));
    died += st.ev.slice(i0).filter(e => e.f === 0 && e.k === 'cold' && e.who && /^K\d/.test(e.who[0])).length;
  }
  if (died) fail(`the cold snap took ${died} of ${tried} chicks under a Motherly hen (no bedding)`); else ok(`the cold snap took none of ${tried} chicks under a Motherly hen (no bedding)`);
});

// 5. she lays half while she has chicks
tryIt('lays half', () => {
  const run = withKids => {
    let { st, F, clover } = farm(7300);
    if (withKids) { chick(st, F, 'Peep', A, { m: clover.id }); chick(st, F, 'Bean', A, { m: clover.id }); }
    st = night(st);
    return mine(st, 'Clover').eg;
  };
  const alone = run(false), mothering = run(true);
  if (!alone) fail('setup: Clover laid nothing');
  else if (Math.abs(mothering - Math.round(alone / 2)) > 1) fail(`Clover laid ${alone} without chicks and ${mothering} while mothering: want about half (${Math.round(alone / 2)})`);
  else ok(`Clover laid ${alone} alone, ${mothering} while mothering`);
});

// 6. growing up
tryIt('growing up', () => {
  let { st, F, clover } = farm(7400);
  chick(st, F, 'Peep', A, { m: clover.id });
  st = night(st);
  let p = mine(st, 'Peep');
  if (!p || p.s === 'c') fail('Peep did not grow up');
  else if (p.h !== A || p.m) fail(`grown-up Peep is at ${p.h} (m ${p.m}); want coop A, no mother`);
  else ok('Peep grew up and stays in coop A');
  // no room: coop A without runs (room 2) holds Clover and Daisy and two chicks; coop B has room
  const s2 = farm(7401), G = s2.F;
  for (const k of Object.keys(G.lot)) if (G.lot[k].k === 'run') delete G.lot[k];
  G.lot[B] = { k: 'coop', lock: 0, L: 'B', rb: 0 }; G.lot[CM.key(3, 1)] = { k: 'run', own: B, net: 0 };
  G.birds = G.birds.filter(b => b.nm !== 'Daisy');
  chick(s2.st, G, 'Peep', A, { m: s2.clover.id }); chick(s2.st, G, 'Bean', A, { m: s2.clover.id });
  let st2 = night(s2.st);
  const H = CM.homeOf(st2.farms[0], A), moved = ['Peep', 'Bean'].filter(n => mine(st2, n) && mine(st2, n).h === B);
  if (H.crowded) fail(`Clover's chicks grew up and crowded coop A (${H.units} of ${H.room}) with room in coop B`);
  else ok(`grown up with no room in coop A: ${moved.join(' and ') || 'nobody'} moved to coop B`);
});

// 7. incubator chicks with no brooder room go to her
tryIt('incubator', () => {
  let got = 0, gone = 0;
  for (let k = 0; k < 4 && !got; k++) {
    let { st, F, clover } = farm(7500 + k);
    const roo = bird(st, F, 'Rex', 'red', 'r', A);
    F.lot[INC] = { k: 'incubator', inc: 0 };
    F.eggs.f.push({ dam: clover.id, damNm: 'Clover', damB: 'red', sire: roo.id, sireNm: 'Rex', sireB: 'red', n: 6, ck: A, g: ['', '', '', ''] });
    st = CM.apply(st, 0, { t: 'inc', at: INC, n: 6 });
    const i0 = st.ev.length;
    st = night(st);
    const G = st.farms[0];
    got = G.birds.filter(b => b.s === 'c' && b.m === clover.id && b.h === A).length;
    gone = st.ev.slice(i0).filter(e => e.f === 0 && e.k === 'hatch' && /neighbour/.test(e.txt)).length;
  }
  if (!got) fail('with no brooder, incubator chicks did not go under Clover (Motherly, room in her coop)'); else ok(`no brooder: ${got} incubator chicks went under Clover`);
  if (gone) fail('incubator chicks went to a neighbour while Clover had room');
});

// 8. broody is still broody
tryIt('broody and Motherly', () => {
  let { st, F, clover } = farm(7600);
  const roo = bird(st, F, 'Rex', 'red', 'r', A);
  chick(st, F, 'Peep', A, { m: clover.id });
  clover.br = 1; clover.sit = 0;
  F.eggs.f.push({ dam: clover.id, damNm: 'Clover', damB: 'red', sire: roo.id, sireNm: 'Rex', sireB: 'red', n: 4, ck: A, g: ['', '', '', ''] });
  const why = CM.check(st, 0, { t: 'sit', id: clover.id, n: 3 });
  if (why) fail(`a broody Motherly hen with a chick can't sit on eggs: ${why}`); else ok('a broody Motherly hen with a chick still sits on eggs');
});

// 9. the words
tryIt('words', () => {
  const hen = { b: 'red', s: 'h' }, roo = { b: 'red', s: 'r' }, q = CM.quirkOf('broody', hen), r = CM.quirkOf('broody', roo);
  if (q.n !== 'Motherly') fail(`the quirk is called "${q.n}" on a hen`);
  if (!/brooder/i.test(q.d) || !/6 chicks/.test(q.d) || !/guard|protect/i.test(q.d) || !/broody|sit on eggs/i.test(q.d)) fail(`Motherly doesn't say what she does (raises 6 chicks, no brooder, guards them, sits on eggs more often): "${q.d}"`); else ok(`Motherly: "${q.d}"`);
  if (r.n !== 'Family man' || /\b(laid|lays|laying|broody|sitting on|sat on|she|her|hen)\b/i.test(r.d)) fail(`Family man: "${r.n}: ${r.d}"`); else ok(`Family man: "${r.d}"`);
  if (!/Motherly/.test(CM.BUILD.brooder.d)) fail(`the brooder doesn't mention Motherly hens: "${CM.BUILD.brooder.d}"`); else ok(`brooder: "${CM.BUILD.brooder.d}"`);
});

// 10. the screen
async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found (set NODE_PATH=$(npm root -g)); the screen was not checked'); return; }
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const tag = mobile ? 'phone' : 'desktop';
    const shot = async nm => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${tag}-${nm}.png` }); };
    const pg = await (await br.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL); break; }
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(200);
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(60); }
    const ids = await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0];
      F.cash = 200; F.lot['0,0'] = { k: 'brooder', lock: 0 };
      F.birds.splice(0, 3);   // three of the starting hens go, so coop A has room for Clover and her chicks
      const add = (nm, s, h, o) => { st.nid++; F.birds.push(Object.assign({ id: st.nid, nm, b: 'red', s, a: s === 'c' ? 0 : 4, h, c: 3, q: ['showoff'], lk: { col: 1, comb: 1, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {})); return st.nid; };
      const clover = add('Clover', 'h', '1,2', { q: ['broody'], b: 'orpington' });
      const r = { clover, sprout: add('Sprout', 'c', '1,2', { m: clover, c: 3 }), peep: add('Peep', 'c', '0,0', { c: 2 }), bean: add('Bean', 'c', '0,0', { c: 2 }) };
      CM_UI.U.queue.length = 0; CM_UI.render(); return r;
    });
    const sheet = () => pg.evaluate(() => { const s = document.getElementById('sheet'); return s.hidden ? '' : s.innerText.replace(/\s+/g, ' '); });
    const open = async id => { await pg.evaluate(() => { const c = document.querySelector('#sheet [data-a="close"]'); if (c) c.click(); }); const el = pg.locator(`#main svg [data-a="bird"][data-id="${id}"]`).first(); if (!(await el.count())) return false; await el.click({ force: true }); await pg.waitForTimeout(150); return true; };
    // her card
    if (!(await open(ids.clover))) { fail(`${tag}: Clover is not drawn on the lot`); continue; }
    let t = await sheet();
    if (!/Mothering 1 chick\b/.test(t)) fail(`${tag}: Clover's card has no "Mothering 1 chick" line: "${t.slice(0, 300)}"`); else ok(`${tag}: her card says "Mothering 1 chick"`);
    if (!/Sprout/.test(t)) fail(`${tag}: Clover's card doesn't name her chick Sprout`);
    await shot('mother-card');
    const give = await pg.$(`#sheet [data-a="mother"][data-id="${ids.clover}"]`);
    if (!give) fail(`${tag}: Clover's card has no control to give her brooder chicks ([data-a="mother"])`);
    else {
      await give.scrollIntoViewIfNeeded(); await shot('give-chicks');
      await give.click(); await pg.waitForTimeout(150);
      t = await sheet();
      if (!/Mothering [2-3] chicks/.test(t)) fail(`${tag}: after giving her brooder chicks her card says: "${(t.match(/Mothering[^.]*/) || [t.slice(0, 120)])[0]}"`); else ok(`${tag}: gave her brooder chicks: "${t.match(/Mothering \d chicks/)[0]}"`);
      await shot('mother-card-after');
    }
    // a brooder chick's card offers her (put Bean back in the brooder if she took him)
    await pg.evaluate(id => { const b = CM_UI.S.st.farms[0].birds.find(x => x.id === id); b.h = '0,0'; delete b.m; CM_UI.render(); }, ids.bean);
    if (!(await open(ids.bean))) fail(`${tag}: Bean is not drawn in the brooder`);
    else {
      t = await sheet();
      if (!(await pg.$(`#sheet [data-a="mother"][data-id="${ids.clover}"]`)) || !/Clover/.test(t)) fail(`${tag}: a brooder chick's card doesn't offer Clover: "${t.slice(0, 300)}"`); else ok(`${tag}: a brooder chick's card offers Clover`);
      const m = await pg.$(`#sheet [data-a="mother"][data-id="${ids.clover}"]`); if (m) await m.scrollIntoViewIfNeeded();
      await shot('brooder-chick-card');
    }
    // her chick's card names her
    if (await open(ids.sprout)) {
      t = await sheet();
      if (!/Clover/.test(t) || !/wing|mother/i.test(t)) fail(`${tag}: Sprout's card doesn't say Clover is mothering him: "${t.slice(0, 300)}"`); else ok(`${tag}: her chick's card: "${(t.match(/[^.]*Clover[^.]*/) || [''])[0].trim().slice(0, 90)}"`);
      await shot('chick-card');
    } else fail(`${tag}: Sprout is not drawn in coop A`);
    // at market: where do bought chicks go?
    await pg.evaluate(() => { const c = document.querySelector('#sheet [data-a="close"]'); if (c) c.click(); CM_UI.act({ t: 'go' }); CM_UI.U.tab = 'market'; CM_UI.render(); });
    await pg.waitForTimeout(150);
    await pg.evaluate(() => document.querySelectorAll('#main details.fold:not([open]) > summary').forEach(s => s.click())); await pg.waitForTimeout(80);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    // the market's birds are in tabs now: the chick choice and the chicks are under Chicks
    { const ct = await pg.$('[data-a="btab"][data-btab="chicks"]'); if (ct) { await ct.click(); await pg.waitForTimeout(120); } }
    const to = await pg.$(`[data-a="chickTo"][data-id="${ids.clover}"]`);
    if (!to) fail(`${tag}: at market there is no choice to raise bought chicks under Clover ([data-a="chickTo"])`);
    else {
      await to.scrollIntoViewIfNeeded(); await to.click(); await pg.waitForTimeout(150);
      const el = await pg.$('[data-a="chickTo"][data-id="' + ids.clover + '"]'); if (el) await el.scrollIntoViewIfNeeded();
      await shot('market-choice');
      const before = await pg.evaluate(id => CM_UI.S.st.farms[0].birds.filter(b => b.m === id).length, ids.clover);
      const buy = await pg.$('[data-a="buy"][data-item="chick"][data-n="1"]:not([disabled])');
      if (!buy) fail(`${tag}: no chick to buy at market`);
      else {
        await buy.click(); await pg.waitForTimeout(150);
        const after = await pg.evaluate(id => CM_UI.S.st.farms[0].birds.filter(b => b.m === id).length, ids.clover);
        if (after !== before + 1) fail(`${tag}: with Clover chosen, a bought chick did not go to her (${before} → ${after})`); else ok(`${tag}: bought a chick straight to Clover`);
      }
    }
    // help explains both
    await pg.evaluate(() => { CM_UI.act({ t: 'back' }); });
    await pg.evaluate(() => { const b = document.querySelector('[data-a="menu"]'); if (b) b.click(); }); await pg.waitForTimeout(100);
    await pg.evaluate(() => { const b = document.querySelector('#sheet [data-a="help"]'); if (b) b.click(); }); await pg.waitForTimeout(150);
    t = await sheet();
    if (!/Motherly/.test(t) || !/broody/i.test(t) || !/without a brooder|no brooder|instead of a brooder/i.test(t)) fail(`${tag}: help doesn't explain Motherly hens and broody hens: "${(t.match(/[^.]*Motherly[^.]*\./) || [t.slice(0, 160)])[0]}"`); else ok(`${tag}: help explains Motherly and broody`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-motherly: ${fails.length} failed` : 'regress-motherly: all passed');
  process.exit(fails.length ? 1 : 0);
})();
