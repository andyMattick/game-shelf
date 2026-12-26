// Regression (red first): four new pure breeds, with egg colours that matter at market.
// Andy, Dec 21, 2026: "more breeds would be great... I think we only have 3 right now."
// The rules this test holds the game to:
//   1. Leghorn (the top layer of the pure breeds, white eggs, flighty), Easter Egger (blue eggs), Marans (dark
//      chocolate eggs) and Orpington (big, calm, often broody, a good mother) are pure breeds with an egg colour.
//   2. Every pair of breeds has a chick (crossOf is total and symmetric); an Easter Egger with a brown-egg breed makes an
//      Olive Egger (olive eggs); every breed and cross has hatching, sale and show values; the market breeds have stock.
//   3. Egg colour: hens lay eggs of their breed's colour. A dozen blue, olive or chocolate eggs sells for the eating
//      price plus a premium; a rainbow dozen (3 eggs each of 4 colours) for more; after 2 colour dozens a season, the
//      eating price. A rainbow needs 4 colours.
//   4. Orpingtons: calm (a bossy hen doesn't cost her a heart), often broody, a good mother (eggs under her hatch on a
//      2+). Leghorns are flighty: they get out of runs without netting.
//   5. Art: each new breed is drawn differently from the others and from a Red (bird and chick).
//   6. All-bot games run with the new breeds: no errors, and bots buy and keep new-breed birds and sell colour eggs.
//   7. On screen: the market shows colour eggs with their sum (eating price + premium = price), and a bird card names
//      her egg colour.
// node tests/regress-new-breeds.js [url]
const load = require('./load');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { CM, Bot } = load();
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.message || e)); } };
const NEW = ['leghorn', 'eeg', 'marans', 'orpington'];

function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
// eggs now wait in the nest boxes until someone collects them (Dec 2026): farm 0 collects every coop by hand, none cracked
function gather(st) { for (const k of CM.nestKeys(st.farms[0])) if (!st.over && CM.actor(st) === 0) st = CM.apply(st, 0, { t: 'collect', k, how: 'game', lost: [] }); return st; }
function night(st, skip) {
  const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 2000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.next = null; F.dens = []; F.cash = Math.max(F.cash, 200); st = CM.apply(st, 0, { t: 'end', skip: skip ? skip(CM.bills(st, F)) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return gather(toMe(st));
}
const A = CM.key(1, 2);
function grown(st, F, nm, b, s, o) { st.nid++; const x = Object.assign({ id: st.nid, nm, b, s, a: 4, h: A, c: 3, q: ['early'], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 }, o || {}); F.birds.push(x); return x; }
function farm(seed, birds) {
  const st = toMe(CM.newGame(seed, { farms: 2, years: 3 })), F = st.farms[0];
  F.cash = 300; F.feed = 8; F.birds = []; F.lot[CM.key(0, 5)] = { k: 'shed', lock: 0 };
  for (const [nm, b, s, o] of birds) grown(st, F, nm, b, s, o);
  return st;
}

// 1 and 2: the breeds and their tables
tryIt('the breeds', () => {
  for (const k of NEW) {
    const B = CM.BREED[k];
    if (!B) { fail(`no ${k} breed`); continue; }
    if (B.cross) fail(`${k} should be a pure breed`);
    if (!B.egg) fail(`${B.n} has no egg colour`);
  }
  const egg = k => CM.BREED[k] && CM.BREED[k].egg;
  if (egg('leghorn') !== 'white') fail(`Leghorn eggs are ${egg('leghorn')}, expected white`);
  if (egg('eeg') !== 'blue') fail(`Easter Egger eggs are ${egg('eeg')}, expected blue`);
  if (egg('marans') !== 'choc') fail(`Marans eggs are ${egg('marans')}, expected choc (dark chocolate)`);
  if (CM.BREED.leghorn && !NEW.concat(['red', 'barred', 'silkie']).every(k => !CM.BREED[k] || CM.BREED[k].lay <= CM.BREED.leghorn.lay)) fail('the Leghorn is not the top layer of the pure breeds');
  const all = CM.ALL_BREEDS.filter(k => CM.BREED[k] && !CM.BREED[k].duck);
  for (const k of NEW) if (all.indexOf(k) < 0) fail(`${k} is not in ALL_BREEDS`);
  let bad = [];
  for (const a of all) for (const b of all) {
    const x = CM.crossOf(a, b), y = CM.crossOf(b, a);
    if (!CM.BREED[x]) bad.push(`${a}×${b}→${x}`); else if (x !== y) bad.push(`${a}×${b} is ${x} one way, ${y} the other`);
  }
  if (bad.length) fail(`crossOf is not total and symmetric: ${bad.slice(0, 5).join('; ')}`); else ok(`crossOf gives a breed for all ${all.length * all.length} pairs, either way round`);
  for (const k of NEW) if (CM.crossOf(k, k) !== k) fail(`two ${k}s don't breed true`);
  const ol = CM.crossOf('eeg', 'marans');
  if (!CM.BREED[ol] || CM.BREED[ol].egg !== 'olive') fail(`Easter Egger × Marans hatches ${ol}, expected an Olive Egger (olive eggs)`); else ok(`Easter Egger × Marans → ${CM.BREED[ol].n} (olive eggs); × Red → ${CM.BREED[CM.crossOf('eeg', 'red')].n}`);
  const miss = [];
  for (const k of all) {
    for (const t of ['hen', 'rooster', 'young']) if (!(CM.SELL[t][k] > 0)) miss.push(`SELL.${t}.${k}`);
    if (k !== 'mix' && !(CM.HATCH_P[k] > 0)) miss.push(`HATCH_P.${k}`);
    if (!(CM.BREED[k].lay > 0) || CM.BREED[k].show == null) miss.push(`BREED.${k} lay/show`);
  }
  for (const k of CM.BREEDS) for (const it in CM.STOCK) if (!Array.isArray(CM.STOCK[it][k]) || !(CM.BUY[it][k] > 0)) miss.push(`STOCK/BUY.${it}.${k}`);
  if (miss.length) fail('missing values: ' + miss.slice(0, 8).join(', ')); else ok('every breed has sale, hatching and show values; every market breed has stock and prices');
  if (!['leghorn', 'orpington', 'eeg'].every(k => CM.BREEDS.indexOf(k) >= 0)) fail(`the market doesn't sell Leghorns, Orpingtons and Easter Eggers: ${CM.BREEDS}`);
});

// 3. egg colour at market
tryIt('colour eggs', () => {
  let st = farm(1200, [['Bluebell', 'eeg', 'h'], ['Robin', 'eeg', 'h'], ['Cocoa', 'marans', 'h'], ['Snow', 'leghorn', 'h']]);
  st = night(st);
  const F = st.farms[0], c = (F.eggs && F.eggs.c) || {};
  if (!(c.blue > 0)) fail(`two Easter Eggers laid no blue eggs: ${JSON.stringify(F.eggs)}`); else ok(`Easter Eggers laid ${c.blue} blue eggs, the Marans ${c.choc || 0} chocolate, the Leghorn ${c.white || 0} white`);
  if (!(c.choc > 0)) fail('the Marans laid no chocolate eggs');
  if (!(c.white > 0)) fail('the Leghorn laid no white eggs');
  // a sale, by hand: 24 of each colour
  let s0 = CM.apply(st, 0, { t: 'go' });
  const G = s0.farms[0];
  G.eggs = { p: 24, f: [], c: { blue: 24, choc: 24, olive: 24, white: 24 } };
  const cash = s => s.farms[0].cash;
  const eat = cash(CM.apply(s0, 0, { t: 'sellEggs', dz: 1 })) - cash(s0);
  const sell = (s, kind) => { const why = CM.check(s, 0, { t: 'sellColour', kind, dz: 1 }); if (why) { fail(`can't sell a dozen ${kind}: ${why}`); return [s, 0]; } const n = CM.apply(s, 0, { t: 'sellColour', kind, dz: 1 }); return [n, cash(n) - cash(s)]; };
  let s = s0, blue, choc, rb, third;
  [s, blue] = sell(s, 'blue');
  if (!(blue > eat)) fail(`a dozen blue eggs paid $${blue}, eating eggs $${eat}`); else ok(`a dozen blue eggs $${blue} (eating $${eat} + $${blue - eat})`);
  if (CM.COLOUR_P && blue !== eat + CM.COLOUR_P.blue) fail(`a dozen blue paid $${blue}, not the eating price $${eat} + the premium $${CM.COLOUR_P.blue}`);
  [s, rb] = sell(s, 'rainbow');
  if (!(rb > blue)) fail(`a rainbow dozen paid $${rb}, a blue dozen $${blue}: the rainbow should pay more`); else ok(`a rainbow dozen $${rb}`);
  const left = s.farms[0].eggs;
  if (left && left.c && (24 * 4 + 24) - (left.p + Object.values(left.c).reduce((x, y) => x + y, 0)) !== 24) fail('the sales did not take exactly 24 eggs');
  [s, third] = sell(s, 'choc');
  if (third !== eat) fail(`a third colour dozen in one season paid $${third}, expected the eating price $${eat}`); else ok(`the third colour dozen in a season pays the eating price ($${third})`);
  // a rainbow needs four colours
  const s3 = CM.apply(st, 0, { t: 'go' }); s3.farms[0].eggs = { p: 0, f: [], c: { blue: 12, choc: 12, white: 12 } };
  if (!CM.check(s3, 0, { t: 'sellColour', kind: 'rainbow', dz: 1 })) fail('a rainbow dozen sold with only 3 colours'); else ok('a rainbow dozen needs 4 colours');
});

// 4. Orpingtons and Leghorns
tryIt('Orpington and Leghorn', () => {
  // calm: a bossy hen doesn't cost her a heart
  let st = farm(1300, [['Boss', 'red', 'h', { q: ['bossy'], c: 0 }], ['Bunty', 'orpington', 'h', { c: 3 }], ['Rhoda', 'red', 'h', { c: 3 }]]);
  st = night(st);
  const by = nm => st.farms[0].birds.find(b => b.nm === nm);
  if (by('Bunty').c < 3) fail(`a bossy hen cost Bunty the Orpington a heart (${by('Bunty').c})`); else ok(`a bossy hen cost Rhoda (Red) a heart (${by('Rhoda').c}), not Bunty the Orpington (${by('Bunty').c})`);
  // a good mother: her eggs hatch more often; and she goes broody more often
  let tried = { orpington: 0, red: 0 }, got = { orpington: 0, red: 0 }, broody = { orpington: 0, red: 0 };
  for (const mum of ['orpington', 'red']) for (let seed = 1400; seed < 1440; seed++) {
    let s = farm(seed, [['Mum', mum, 'h'], ['Other', 'red', 'h'], ['Rex', 'red', 'r']]);
    const F = s.farms[0], m = F.birds[0], r = F.birds[2];
    m.br = 1; m.sit = 0;
    F.eggs = { p: 0, f: [{ dam: m.id, damNm: 'Mum', damB: mum, sire: r.id, sireNm: 'Rex', sireB: 'red', n: 6, ck: A, g: ['', '', '', ''] }], c: {} };
    s = CM.apply(s, 0, { t: 'sit', id: m.id, n: 6 });
    const n0 = s.evN; s = night(s);
    const e = s.ev.find(x => x.n > n0 && x.f === 0 && x.k === 'hatch');
    tried[mum] += 6; got[mum] += e ? e.n : 0;
    // broody: count spring nights she goes broody in a 2-hen coop
    let b = farm(seed + 100, [['Mum', mum, 'h'], ['Other', 'red', 'h']]);
    b.t = 0; const n1 = b.evN; b = night(b);
    if (b.ev.some(x => x.n > n1 && x.f === 0 && x.k === 'broody' && /Mum/.test(x.txt))) broody[mum]++;
  }
  const rate = k => got[k] / Math.max(1, tried[k]);
  if (!(rate('orpington') > rate('red') + 0.08)) fail(`eggs under an Orpington hatched ${(100 * rate('orpington')).toFixed(0)}%, under a Red ${(100 * rate('red')).toFixed(0)}%: a good mother should hatch more`);
  else ok(`eggs hatched under an Orpington ${(100 * rate('orpington')).toFixed(0)}%, under a Red ${(100 * rate('red')).toFixed(0)}%`);
  if (!(broody.orpington > broody.red)) fail(`Orpingtons went broody ${broody.orpington} times in 40 springs, Reds ${broody.red}`); else ok(`Orpingtons went broody ${broody.orpington} of 40 springs, Reds ${broody.red}`);
  // flighty Leghorns
  let esc = 0;
  for (let seed = 1500; seed < 1520; seed++) {
    let s = farm(seed, [['Flit', 'leghorn', 'h', { q: ['early'] }], ['Dart', 'leghorn', 'h', { q: ['early'] }], ['Zip', 'leghorn', 'h', { q: ['early'] }]]);
    for (let k = 0; k < 3; k++) s = night(s);
    for (const b of s.farms[0].birds) esc += b.log.filter(l => /escaped/.test(l[1])).length;
  }
  if (!esc) fail('Leghorns (no Escape artist quirk) never got out of a run without netting'); else ok(`flighty Leghorns got out of runs ${esc} times`);
});

// 5. the art
tryIt('the art', () => {
  const ctx = vm.createContext({ console, CM });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'draw.js'), 'utf8'), ctx);
  const D = ctx.Draw, lk = { col: 0, comb: 0, mark: 0 };
  const svg = (b, s) => D.lookBird({ b, s, lk, c: 2, q: [] }, 0, 0, 1);
  const seen = {};
  for (const k of ['red'].concat(NEW)) for (const s of ['h', 'r', 'c']) { const x = svg(k, s); const key = s + x; if (seen[key]) fail(`a ${k} ${s === 'c' ? 'chick' : s === 'r' ? 'rooster' : 'hen'} is drawn the same as a ${seen[key]}`); seen[key] = k; }
  if (!fails.some(f => /drawn the same/.test(f))) ok('every new breed is drawn differently from the others and from a Red, as hen, rooster and chick');
  if (D.egg && CM.BREED.eeg && D.egg(18, 'blue') === D.egg(18, 'brown')) fail('a blue egg is drawn the same as a brown one');
});

// 6. bots
tryIt('bots', () => {
  let newBirds = 0, colourSales = 0, err = 0;
  for (let g = 0; g < 24; g++) {
    let st = CM.newGame(4100 + g, { allBots: true, farms: 2 + (g % 3), years: 3 }), n = 0;
    while (!st.over && n++ < 30000) {
      const p = CM.actor(st), a = Bot.act(st, p), why = CM.check(st, p, a);
      if (why) { err++; if (err < 3) fail(`bot illegal move: ${why} ${JSON.stringify(a)}`); break; }
      if (a.t === 'sellColour') colourSales++;
      st = CM.apply(st, p, a);
    }
    for (const F of st.farms) newBirds += F.birds.filter(b => NEW.indexOf(b.b) >= 0 || b.b === 'olive').length;
  }
  if (!newBirds) fail('bots never kept a new-breed bird'); else ok(`bots had ${newBirds} new-breed birds at the end of 24 games`);
  if (!colourSales) fail('bots never sold colour eggs'); else ok(`bots sold colour eggs ${colourSales} times`);
});

// 7. the screen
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
    const id = await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0];
      const eeg = F.birds.find(b => b.s === 'h'); eeg.b = 'eeg';
      F.eggs.c = { blue: 14, choc: 13, white: 12, olive: 3 }; F.eggs.p = (F.eggs.p || 0) + 12;
      CM_UI.U.queue.length = 0; CM_UI.render(); return eeg.id;
    });
    await pg.evaluate(id => { const el = document.createElement('button'); el.dataset.a = 'bird'; el.dataset.id = id; document.body.appendChild(el); el.click(); el.remove(); }, id);
    await pg.waitForTimeout(120);
    const card = await pg.evaluate(() => document.getElementById('sheet').innerText);
    if (!/blue/i.test(card)) fail(`${tag}: an Easter Egger's card doesn't say her eggs are blue`); else ok(`${tag}: an Easter Egger's card names her blue eggs`);
    await pg.evaluate(() => { const c = document.querySelector('#sheet [data-a="close"]'); if (c) c.click(); });
    await pg.evaluate(() => CM_UI.act({ t: 'go' }));
    await pg.evaluate(() => { CM_UI.U.tab = 'market'; CM_UI.render(); });
    await pg.evaluate(() => document.querySelectorAll('#main details.fold:not([open]) > summary').forEach(s => s.click())); await pg.waitForTimeout(80);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    const txt = await pg.evaluate(() => document.getElementById('main').innerText.replace(/\s+/g, ' '));
    const m = txt.match(/\$(\d+) \+ \$(\d+) = \$(\d+)/);
    if (!m || +m[1] + +m[2] !== +m[3]) fail(`${tag}: the market doesn't show colour eggs as a sum (eating price + premium = price): "${txt.slice(0, 200)}"`); else ok(`${tag}: the market shows "${m[0]}"`);
    if (!/rainbow/i.test(txt)) fail(`${tag}: the market doesn't offer a rainbow dozen`);
    const btn = await pg.$('#main [data-a="sellColour"]');
    if (!btn) fail(`${tag}: no button to sell colour eggs`);
    else { const c0 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash); await btn.click(); await pg.waitForTimeout(120); const c1 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash); if (!(c1 > c0)) fail(`${tag}: tapping a colour-egg sale paid nothing`); else ok(`${tag}: sold a colour dozen for $${c1 - c0}`); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-new-breeds: ${fails.length} failed` : 'regress-new-breeds: all passed');
  process.exit(fails.length ? 1 : 0);
})();
