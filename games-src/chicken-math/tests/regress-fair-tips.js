// Regression (red first): how to do better at the county fair.
// Andy, Dec 21, 2026: "I'm not sure how I can get better at the fair... so maybe we get tips on that as well?"
// The rules this test holds the game to:
//   1. CM.showParts(b) breaks a bird's show score into its parts (breed, hearts, show stock, Show-off, the grooming
//      kit, Show strut), each { k, n, v }, and they add up to CM.showScore(b) for every bird.
//   2. The Fair tab, before the fair, shows each class's likely entry with that breakdown: one [data-part] chip a
//      part (data-v its value), the total ([data-total]) equal to the show score, and the judge's die range (1–6,
//      3–6 with Show manners). The Summer morning card ("County fair this Summer") shows the same compact breakdown.
//   3. Under each entry, "what would raise it": lines starting "+1", "+2"... (time with her, the grooming kit, a
//      better breed, chick school lessons, the fair games).
//   4. The rivals' likely entries, from what you can see (breed, show stock, past fair results), never from their
//      hidden hearts or style: changing those leaves the Fair tab exactly the same.
//   5. After judging, each of your placings says why, in numbers: "Pepper placed 2nd: 7 + roll 3 = 10; Maple Hollow's
//      Bea had 11" (the first place says who came next).
// node tests/regress-fair-tips.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8891/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/fair';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);

// 1. the parts add up, for every bird in a few bot games (with lessons, kits, stock and quirks among them)
if (typeof CM.showParts !== 'function') fail('CM.showParts is missing: a show score has no breakdown');
else {
  let n = 0, bad = 0, kinds = new Set();
  for (let g = 0; g < 6; g++) {
    let st = CM.newGame(4100 + g, { allBots: true, farms: 3, years: 2 }), k = 0;
    while (!st.over && k++ < 6000) {
      const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p));
      if (k % 40) continue;
      for (const F of st.farms) for (const b of F.birds) {
        if (Math.random() < 0.3) b.gk = 1;
        const parts = CM.showParts(b), sum = parts.reduce((s, x) => s + x.v, 0); n++;
        parts.forEach(x => kinds.add(x.k));
        if (sum !== CM.showScore(b) || parts.some(x => !x.n || typeof x.v !== 'number')) { bad++; if (bad < 3) fail(`${b.nm}: parts ${JSON.stringify(parts)} add to ${sum}, show score ${CM.showScore(b)}`); }
        delete b.gk;
      }
    }
  }
  if (!bad) ok(`${n} birds: the parts always add up to the show score (parts seen: ${[...kinds].join(', ')})`);
  for (const k of ['breed', 'hearts', 'kit']) if (!kinds.has(k)) fail(`no "${k}" part ever shown`);
}

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    // a game played by the bots up to the Summer of year 1 (the fair), on your turn
    const setup = await pg.evaluate(() => {
      let st = CM.newGame(5150, { farms: 3, years: 3, name: 'Sunny Side Farm' }), n = 0;
      while (!st.over && n++ < 6000 && !(st.t === 1 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
      const F = st.farms[0], hen = CM.entriesOf(F).hen;   // her likely entry: groomed, so her breakdown shows the kit
      if (hen) { hen.c = 3; hen.gk = 1; }
      CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'fair'; CM_UI.render();
      return { t: st.t, actor: CM.actor(st), hen: hen && hen.id };
    });
    if (setup.t !== 1 || setup.actor !== 0) { fail(`${tag}: couldn't reach the Summer fair on my turn (${JSON.stringify(setup)})`); continue; }
    await pg.waitForTimeout(150);
    // 2. the breakdown of each likely entry
    const tips = await pg.evaluate(() => [...document.querySelectorAll('#main .tips[data-c]')].map(t => ({
      c: t.dataset.c, id: +t.dataset.id, total: +((t.querySelector('[data-total]') || {}).dataset || {}).total,
      parts: [...t.querySelectorAll('[data-part]')].map(p => ({ k: p.dataset.part, v: +p.dataset.v })),
      die: (t.querySelector('.die') || {}).textContent || '', raise: [...t.querySelectorAll('.raise li')].map(l => l.textContent.trim()),
      rivals: [...t.querySelectorAll('.rv')].map(r => r.textContent.trim()) })));
    if (!tips.length) fail(`${tag}: the Fair tab has no breakdown of my likely entries (.tips[data-c])`);
    for (const t of tips) {
      const real = await pg.evaluate(id => { const b = CM_UI.S.st.farms[0].birds.find(x => x.id === id); return b ? CM.showScore(b) : null; }, t.id);
      const sum = t.parts.reduce((s, p) => s + p.v, 0);
      if (real == null) fail(`${tag}: ${t.c}: the breakdown names no bird of mine`);
      else if (sum !== real || t.total !== real) fail(`${tag}: ${t.c}: parts add to ${sum}, total says ${t.total}, show score ${real}`);
      else ok(`${tag}: ${t.c}: ${t.parts.map(p => `${p.k} ${p.v}`).join(' + ')} = ${real}, die ${t.die.trim()}`);
      if (!/[1-3]\s*[–-]\s*6/.test(t.die)) fail(`${tag}: ${t.c}: no die range ("1–6") beside the score`);
      // 3. what would raise it
      if (!t.raise.length || !t.raise.every(l => /^\+\d/.test(l))) fail(`${tag}: ${t.c}: no "what would raise it" lines starting +1, +2 (${JSON.stringify(t.raise)})`);
      else ok(`${tag}: ${t.c}: to raise it: ${t.raise.slice(0, 3).join(' | ')}`);
      if (!t.rivals.length) fail(`${tag}: ${t.c}: no rivals' likely entries to compare with`);
    }
    if (tips.length && !tips.some(t => t.parts.some(p => p.k === 'kit'))) fail(`${tag}: the groomed hen's kit +1 isn't in her breakdown`);
    if (tips.length) ok(`${tag}: rivals: ${tips[0].rivals.join(' | ').slice(0, 160)}`);
    await pg.screenshot({ path: `${SHOTS}/tips-${tag}.png` });
    // 4. nothing hidden: change the rivals' hearts and styles, and the tab is the same
    const same = await pg.evaluate(() => {
      const st = CM_UI.S.st, a = document.querySelector('#main').innerHTML;
      const keep = st.farms.map(F => ({ style: F.style, c: F.birds.map(b => b.c) }));
      st.farms.forEach((F, i) => { if (!i) return; F.style = F.style === 'showman' ? 'grower' : 'showman'; F.birds.forEach(b => { b.c = b.c >= 3 ? 0 : 5; }); });
      CM_UI.render(); const b = document.querySelector('#main').innerHTML;
      st.farms.forEach((F, i) => { F.style = keep[i].style; F.birds.forEach((x, j) => { x.c = keep[i].c[j]; }); }); CM_UI.render();
      return a === b;
    });
    if (!same) fail(`${tag}: the Fair tab changes when the rivals' hidden hearts or style change: it peeks`); else ok(`${tag}: the Fair tab shows nothing hidden of the rivals`);
    // 2b. the Summer morning card shows the compact breakdown
    const morn = await pg.evaluate(() => { const st = CM_UI.S.st, e = st.ev.slice().reverse().find(x => x.k === 'fairsoon'); return e ? JSON.stringify(e) : null; });
    if (!morn) fail(`${tag}: no "fair this Summer" morning news`);
    else {
      await pg.evaluate(e => { CM_UI.U.queue = [JSON.parse(e)]; CM_UI.U.tab = 'lot'; CM_UI.render(); }, morn);
      await pg.evaluate(() => { if (CM_UI.showBig) CM_UI.showBig(CM_UI.U.queue.shift()); });
      const card = await pg.evaluate(() => { const c = document.querySelector('#big:not([hidden]) .bigcard'); return c ? { tips: c.querySelectorAll('[data-total]').length, txt: c.innerText } : null; });
      if (!card || !card.tips) fail(`${tag}: the Summer morning card has no breakdown of my entries (${card ? card.txt.slice(0, 80) : 'no card'})`); else ok(`${tag}: the Summer morning card: ${card.tips} entries broken down`);
      await pg.evaluate(() => { const n = document.querySelector('#big [data-a="next"]'); if (n) n.click(); });
    }
    // 5. after judging: each placing says why
    await pg.evaluate(() => {
      let st = CM_UI.S.st, n = 0; const t0 = st.t;
      while (!st.over && st.t === t0 && n++ < 3000) { const p = CM.actor(st); st = CM.apply(st, p, p === 0 ? { t: 'end', skip: [] } : CMBot.act(st, p)); }
      CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'fair'; CM_UI.render();
    });
    await pg.waitForTimeout(150);
    const why = await pg.evaluate(() => [...document.querySelectorAll('#main .entrant.me .why')].map(e => e.textContent.trim()));
    const mineN = await pg.evaluate(() => document.querySelectorAll('#main .entrant.me').length);
    if (!mineN) fail(`${tag}: no entries of mine in the fair results`);
    else if (why.length < mineN) fail(`${tag}: ${mineN} of my entries in the results, ${why.length} say why they placed`);
    else {
      const good = why.filter(x => /placed (1st|2nd|3rd|4th)/.test(x) && /\d+ \+ roll \d+/.test(x) && /= \d+/.test(x) && /had \d+/.test(x));
      if (good.length < why.length) fail(`${tag}: a placing without its numbers ("Pepper placed 2nd: 7 + roll 3 = 10; Maple Hollow's Bea had 11"): ${why.join(' | ')}`);
      else ok(`${tag}: ${why.join(' | ')}`);
    }
    await pg.screenshot({ path: `${SHOTS}/placings-${tag}.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
}
screen().then(() => { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }, e => { console.log('FAIL: crashed', e); process.exit(1); });
