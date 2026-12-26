// node tests/regress-tell-me.js [games=10] [shots dir]: Chicken Math explains itself (tell.js; pipeline/briefs/14).
// Reported 2026-12-25 by a first-time player: "A five-year-old asking why? would be answered well at the predator card,
// the fair score and the grain. At the contracts, the dirt, hatching and process there is no answer on the screen", and
// for a hen at market: "she is worth about $4 the moment she is mine ... Nowhere said". Checked over whole bot games:
//  1. ladder   every Why? ladder ends at how you win, in 5 steps or fewer, repeats no line and no question, every step
//              has a question of its own (never the bare "Why?"), and no sentence is over 15 words;
//  2. effect   what a choice says it does to your cash and worth is what the engine then does;
//  3. bird     "counts $v of the $p in your worth" is what buying her does to your worth, to the dollar;
//  4. contract each must's tick is the engine's own, and "you have them all" is the engine's "met";
//  5. recap    a neighbour's line on the morning card is checked against the engine's events (builds, market money, losses);
//  6. no leak  change everything the seat cannot see (the rivals' hearts and styles, the dice to come): no word changes;
//  7. phone    on a phone (393x672) each kind of choice has its question on screen, uncut and tappable, the answers
//              come one tap at a time, and the last one is how you win. Plain facts (cash, eggs, feed, the season) have none.
// These cannot tell whether a ladder makes sense: print them (PRINT=1) and read them aloud.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.env.GAME ? path.resolve(process.env.GAME) : path.join(__dirname, '..');
const N = +process.argv[2] || 10, SHOTS = process.argv[3], count = {}, seen = new Set(); let fails = 0;
const ok = (k, c, m) => { count[k] = (count[k] || 0) + 1; if (!c) { fails++; if (fails < 25) console.log('FAIL:', k + ':', m); } };
if (!fs.existsSync(path.join(dir, 'tell.js'))) { console.log('FAIL: ladder: there is no tell.js: no choice says why'); console.log('1 FAILED'); process.exit(1); }
const ctx = vm.createContext({ console });
for (const f of ['engine.js', 'bots.js', 'tell.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { CM, CMBot: Bot, CMTell: T } = ctx;
const words = s => s.split(/\s+/).filter(w => /[A-Za-z0-9$]/.test(w)).length, sentences = t => t.split(/(?<=[.!?])\s+/);
const text = t => { if (seen.has(t)) return; seen.add(t); ok('words', typeof t === 'string' && t && !/undefined|NaN|\[object|\$-/.test(t), 'bad text: ' + t); for (const s of sentences(t)) ok('words', words(s) <= 15, `${words(s)} words: ${s}`); };
// every topic, with something real from this state to ask about
function topics(st) {
  const F = st.farms[0], out = [], hen = F.birds.find(b => b.s === 'h') || F.birds[0];
  for (const k of ['win', 'worth', 'place', 'cash', 'eggs', 'feed', 'birds', 'pet', 'hearts', 'pred', 'room', 'fair', 'hatch']) out.push([k, null]);
  for (const b of F.birds.slice(0, 6)) out.push(['sell', b.id], ['nobody', b.id], ['keep', b.id]);
  for (const r of CM.forSale(st, 0)) if (r.src === 'trader') { const x = T.buy(st, 0, r.it, r.br, r.p); out.push(['buy', x], ['payback', x]); }
  for (const k of CM.BUILD_KEYS) out.push(['build', { k, n: CM.BUILD[k].n, p: CM.BUILD[k].p }]);
  for (const k in CM.UP) out.push(['build', { k, n: CM.UP[k].n, p: CM.UP[k].p }], ['pred', k]);
  if (st.ctr) for (const c of st.ctr.cs) if (!c.res) out.push(['contract', c.k], ['ctrpay', c.k]);
  for (const H of CM.homes(F)) if (!H.pond && F.lot[H.key] && F.lot[H.key].k === 'coop') out.push(['clean', H.key]);
  for (const G of st.farms) if (G.id) out.push(['rival', G.id]);   // version 16: "What is this farm up to?" on the Rivals tab
  void hen; return out;
}
const used = new Set();
function ladders(st) {
  const win = T.chain(st, 0, 'win')[0];
  for (const [k, arg] of topics(st)) {
    used.add(k);
    const Q = T.steps(st, 0, k, arg), c = Q.map(x => x.t), tag = `${k}: ${c.join(' / ')}`;
    ok('ladder', c[c.length - 1] === win, `does not end at the win: ${tag}`); ok('ladder', new Set(c).size === c.length, `repeats a line: ${tag}`);
    ok('ladder', Q.every(x => /^[^?]{3,48}\?$/.test(x.q || '') && x.q !== 'Why?') && new Set(Q.map(x => x.q)).size === Q.length, `a step has no question of its own: ${JSON.stringify(Q.map(x => x.q))}`);
    ok('ladder', c.length <= 5, `${c.length} steps: ${tag}`); c.forEach(text); Q.forEach(x => text(x.q));
    if (process.env.PRINT && !seen.has('P' + k)) { seen.add('P' + k); console.log(`[${k}]`); for (const x of Q) console.log(`   ${x.q}\n      ${x.t}`); }
  }
}
// everything the seat could be told right now, as one string
function allWords(st) {
  const out = [T.place(st, 0)];
  for (const [k, arg] of topics(st)) out.push(T.chain(st, 0, k, arg));
  for (const r of CM.forSale(st, 0)) if (r.src === 'trader') out.push(T.buyWords(T.buy(st, 0, r.it, r.br, r.p)));
  if (st.ctr) for (const c of st.ctr.cs) if (!c.res) { const x = T.contract(st, 0, c); out.push(x.line, x.you); }
  for (const F of st.farms) if (F.id) out.push(T.neighbour(st, F, st.t, 90));
  for (const F of st.farms) if (F.id) out.push((T.race(st, F, 0) || {}).txt || '');   // version 16: the race line reads nothing hidden either
  return JSON.stringify(out);
}
function scramble(st) {
  const s = JSON.parse(JSON.stringify(st)); s.rng = (s.rng ^ 0x5bd1e995) | 0;
  for (const F of s.farms) if (F.id) { F.style = F.style === 'grower' ? 'guard' : 'grower'; for (const b of F.birds) b.c = (b.c + 2) % (CM.HEARTS + 1); }
  return s;
}
for (let g = 0; g < N; g++) {
  let st = CM.newGame(5200 + g, { years: 2, farms: 3 + g % 2 }), k = 0, lastT = -1;
  while (!st.over && k++ < 4000) {
    const p = CM.actor(st), a = Bot.act(st, p);
    if (p === 0) {
      const F = st.farms[0];
      if (st.t !== lastT || F.trip && !st._m) {
        lastT = st.t; ladders(st);
        ok('leak', allWords(st) === allWords(scramble(st)), `game ${g}, season ${st.t}: the words change with what the seat cannot see`);
        // a neighbour's line against the engine's events
        for (const G of st.farms) if (G.id) {
          const line = T.neighbour(st, G, st.t, 200), ev = st.ev.filter(e => e.f === G.id); text(line);
          const trip = (ev.find(e => e.t === st.t && e.k === 'back') || {}).trip, sold = (line.match(/sold \$(\d+)/) || [])[1], spent = (line.match(/spent \$(\d+)/) || [])[1];
          ok('recap', (sold ? +sold : 0) === ((trip && trip.cashIn) || 0) && (spent ? +spent : 0) === ((trip && trip.cashOut) || 0), `game ${g}: "${line}" against the trip ${JSON.stringify(trip && { in: trip.cashIn, out: trip.cashOut })}`);
          const lost = ev.filter(e => e.t === st.t - 1 && e.k === 'pred' && e.res === 'ate').reduce((n, e) => n + (e.who || []).length, 0), said = +(line.match(/Lost (\d+)/) || [0, 0])[1];
          ok('recap', said === lost, `game ${g}: "${line}" but ${lost} were taken last night`);
          const built = ev.filter(e => e.t === st.t && e.k === 'build' && e.what && ['repair', 'reset', 'clear', 'tractor'].indexOf(e.what) < 0).length, m = line.match(/Built ([^.]*)/);
          const n = m ? m[1].split(/, | \+/).reduce((s, x) => s + (/^(\d+)/.test(x) ? +RegExp.$1 : 1), 0) : 0;
          ok('recap', n === built, `game ${g}: "${line}" but ${built} things were built`);
        }
        // the contracts' ticks
        if (st.ctr) for (const c of st.ctr.cs) if (!c.res) { const x = T.contract(st, 0, c), sc = CM.ctrScore(st, F, c); ok('contract', x.met === sc.met && x.musts.every((m, i) => m.ok === sc.parts[i].ok && m.have === sc.vals[i]) && /them all/.test(x.you) === sc.met, `${c.k}: ${x.you} against ${JSON.stringify(sc)}`); text(x.line); text(x.you); }
      }
      // what a bird at market says it counts
      if (F.trip) for (const r of CM.forSale(st, 0)) if (r.src === 'trader' && r.br !== 'duck') {
        const act = { t: 'buy', item: r.it, breed: r.br, n: 1 }; if (CM.check(st, 0, act)) continue;
        const x = T.buy(st, 0, r.it, r.br, r.p), w0 = CM.worth(st, F), ns = CM.apply(st, 0, act), w1 = CM.worth(ns, ns.farms[0]);
        ok('bird', w1 - w0 === x.v - x.p, `a ${r.br} ${r.it}: said "counts $${x.v} of the $${x.p}", worth went ${w0} → ${w1}`); text(T.buyWords(x));
      }
      // what the choice says it does
      const e = T.effect(st, 0, a), ns = CM.apply(st, 0, a);
      if (e && !ns.over && ns.t === st.t) ok('effect', e.cash[1] === ns.farms[0].cash && e.worth[1] === CM.worth(ns, ns.farms[0]), `${JSON.stringify(a)}: said cash ${e.cash[1]}, worth ${e.worth[1]}`);
      if (e) text(T.effectWords(st, 0, a));
      st = ns; continue;
    }
    st = CM.apply(st, p, a);
  }
}
ok('ladder', T.TOPICS.every(k => used.has(k)), `a topic is not tested: ${T.TOPICS.filter(k => !used.has(k)).join(', ')}`);
console.log(Object.keys(count).map(k => `${k} ${count[k]}`).join(', '), `· ${seen.size} different lines`);

// ---- 7. on a phone
(async () => {
  let pw; try { pw = require('./pw'); } catch (e) { pw = null; }
  const br = pw && await pw.launch();
  if (!br) { console.log('(no browser: the phone part was not run)'); done(); return; }
  const srv = await require('./serve').serve(), errs = [];
  try {
    const pg = await pw.page(br, 393, 672, true, errs); await pw.newFarm(pg, srv.url);
    // climb a ladder from the question on screen: every answer one tap, the last one the win
    const climb = async (what, sel) => {
      const t = await pw.thumb(pg, sel);
      if (!t.ok) { ok('phone', false, `${what}: its question (${sel}) is ${t.v.there ? 'not on screen, cut off or covered' : 'not there'}`); return; }
      ok('phone', t.v.h >= 40 && /\?$/.test(t.v.text) && !/^❓?\s*Why\?$/.test(t.v.text), `${what}: the question is "${t.v.text}", ${t.v.h} px`);
      let n = 0, lastA = '';
      for (; n < 6; n++) {
        const card = await pw.seen(pg, '#why .whycard'), a = await pg.$$eval('#why .whya', e => e.map(x => x.textContent));
        if (!card.there) break;
        ok('phone', a.length === n + 1, `${what}: ${a.length} answers after ${n + 1} taps`); lastA = a[a.length - 1] || '';
        const nx = await pw.seen(pg, '#why [data-a="whyNext"]');
        if (!nx.there) break;
        ok('phone', nx.on && nx.h >= 44 && /\?$/.test(nx.text) && nx.text !== 'Why?', `${what}: the next question "${nx.text}" is not on screen or too small`);
        await pg.tap('#why [data-a="whyNext"]'); await pg.waitForTimeout(80);
      }
      const win = await pg.evaluate(() => CMTell.chain(CM_UI.S.st, 0, 'win')[0]);
      ok('phone', lastA.indexOf(win) >= 0 && n <= 4, `${what}: the last answer after ${n + 1} is "${lastA}"`);
      if (SHOTS) await pg.screenshot({ path: `${SHOTS}/why-${what.replace(/\W+/g, '-')}.png` });
      const got = await pw.seen(pg, '#why [data-a="whyClose"].go'); ok('phone', got.on, `${what}: "Got it" is not on screen`);
      await pg.evaluate(() => document.querySelector('#why [data-a="whyClose"]').click()); await pg.waitForTimeout(60);
    };
    ok('phone', !(await pg.$('#top .stat:not(.place) [data-a="why"], #top .season [data-a="why"]')), 'a plain fact in the header (cash, eggs, feed, the season) has a Why?');
    await pg.tap('#top [data-a="standing"]'); await pg.waitForTimeout(120); await climb('your place', '#sheet [data-a="why"][data-topic="place"]'); await pg.evaluate(() => CM_UI.closeSheet());
    const free = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; for (let r = 1; r < F.H - 1; r++) for (let c = 1; c < CM.W - 1; c++) if (!F.lot[r + ',' + c]) return r + ',' + c; });
    await pg.evaluate(k => CM_UI.tileSheet(k), free); await pg.waitForTimeout(120);
    const tl = await pg.$$eval('#sheet .opt:not([disabled]) .tell', e => e.map(x => x.textContent));
    ok('phone', tl.length >= 3 && tl.every(t => /Cash \$\d+ → \$\d+\. Worth \$\d+ → \$\d+\./.test(t)), `building: ${tl.length} options say what they do to cash and worth: ${tl.slice(0, 2).join(' | ')}`);
    await climb('a building', '#sheet [data-a="why"][data-topic="build"]'); await pg.evaluate(() => CM_UI.closeSheet());
    const coop = await pg.evaluate(() => CM.homes(CM_UI.S.st.farms[0])[0].key);
    await pg.evaluate(k => CM_UI.tileSheet(k), coop); await pg.waitForTimeout(120); await climb('cleaning', '#sheet [data-a="why"][data-topic="clean"]'); await pg.evaluate(() => CM_UI.closeSheet());
    const hen = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.s === 'h').id);
    await pg.evaluate(id => document.querySelector(`[data-a="bird"][data-id="${id}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), hen); await pg.waitForTimeout(150);
    await climb('selling a bird', '#sheet [data-a="why"][data-topic="sell"]'); await climb('time with a bird', '#sheet [data-a="why"][data-topic="hearts"]'); await pg.evaluate(() => CM_UI.closeSheet());
    await pg.tap('#nav [data-tab="fair"]'); await pg.waitForTimeout(100); await climb('the fair', '#main [data-a="why"][data-topic="fair"]');
    await pg.tap('#nav [data-tab="flock"]'); await pg.waitForTimeout(100); await climb('hatching', '#main [data-a="why"][data-topic="hatch"]');
    // contracts go up in Spring; a first game holds the board back a season, so this farm is not a first game (pw.newFarm)
    await pg.tap('#nav [data-tab="board"]'); await pg.waitForTimeout(100);
    const cl = await pg.$$eval('#main .ctr .ctrline', e => e.map(x => x.textContent));
    ok('phone', cl.length >= 3 && cl.every(t => /^Have all by \w+ night:$/.test(t)), `contracts: ${cl.length} say what they want in a sentence: ${cl[0] || ''}`);
    const must = await pg.$$eval('#main .ctr .ctrmust span', e => e.map(x => x.textContent));
    ok('phone', must.length >= 3 && must.every(t => /^[✓✗] \S+ \w/.test(t)) && must.some(t => /\(you: \d+\)|to fix\)/.test(t)), `contracts: each must says what you have: ${must[0] || ''}`);
    await climb('a contract', '#main [data-a="why"][data-topic="contract"]');
    await pg.tap('#nav [data-tab="market"]'); await pg.waitForTimeout(100); await pg.tap('[data-a="go"]'); await pg.waitForTimeout(150);
    await climb('selling eggs', '#main [data-a="why"][data-topic="eggs"]');
    await pg.evaluate(() => { const d = document.querySelector('#main details[data-fold="buyb"]'); d.open = true; }); await pg.waitForTimeout(80);
    const bt = await pg.$$eval('#main .buytell .tell', e => e.map(x => x.textContent));
    ok('phone', bt.length >= 2 && bt.every(t => /Counts \$\d+ of the \$\d+ in your worth today\./.test(t)), `birds for sale: ${bt.length} say what they count: ${bt[0] || ''}`);
    await climb('buying a bird', '#main .buytell [data-a="why"][data-topic="buy"]');
    ok('phone', !errs.length, 'page errors: ' + errs.join('; '));
  } finally { await br.close(); srv.close(); }
  done();
})();
function done() { console.log(Object.keys(count).map(k => `${k} ${count[k]}`).join(', ')); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); }
