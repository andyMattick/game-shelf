// Regression (Andy, 2026-12-22: "let's make the cards look more like cards.... and maybe make another 24 that are mixed
// colors?"). Rules first, then the hand on screen. Holds:
//   1. 24 mixed cards beside the 24 of one colour: each joins two places of different colours, one card for every such
//      pair, so each place is on 6 of them; 8 push to the AI, 8 to the planet, 8 neither; every one has an extra and words
//   2. playing one end sends you to that place and drops that colour's cube, and only that; a place that is not on the
//      card is refused; bots play both ends
//   3. each end has its own chips, with its own cube
//   4. on screen (phone and desktop) a card has a picture, a frame in its colours and a name; a mixed card has two ends
//      to tap, each naming its place and cube; nothing on a card is cut off; tapping an end plays that end
// node tests/regress-mixed-cards.js [--engine]
const { CG, D, SEATS, checker } = require('./volcano-lib');
const { ok, done } = checker();
const mixed = D.cards.filter(c => c.loc2), jobAt = l => D.locs[l].job, L = Object.keys(D.locs);
{
  const pairs = mixed.map(c => [c.loc, c.loc2].sort().join('+')), want = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (jobAt(L[i]) !== jobAt(L[j])) want.push([L[i], L[j]].sort().join('+'));
  ok(mixed.length === 24 && D.cards.length === 48, `24 mixed cards of ${D.cards.length} (${mixed.length})`);
  ok(pairs.slice().sort().join() === want.sort().join(), `one for each pair of places of different colours (${new Set(pairs).size} of ${want.length})`);
  const n = p => mixed.filter(c => (c.push || null) === p).length;
  ok(n('ai') === 8 && n('planet') === 8 && n(null) === 8, `pushes are even (${n('ai')} AI, ${n('planet')} planet, ${n(null)} neither)`);
  ok(new Set(D.cards.map(c => c.id)).size === 48 && new Set(D.cards.map(c => c.name)).size === 48 && mixed.every(c => c.text && Object.keys(c.fx).length), 'every card has its own name, an extra and words for it');
}
{
  const bad = [], ends = { first: 0, second: 0 }; let tried = 0, chips = 0;
  for (let g = 1; g <= 8; g++) {
    let st = CG.newGame(g * 911 + 3, { noPlayer: true }), n = 0;
    while (!st.over && ++n < 6000 && st.round <= 6) {
      const w = st.step.who;
      if (st.step.k === 'draft') {
        for (const h of st.draft.hands[w]) {
          const c = D.cards.find(x => x.id === h.id); if (!c.loc2) continue;
          for (const loc of [c.loc, c.loc2]) {
            const r = CG.apply(st, w, { type: 'draft', card: c.id, loc }), p = r.draft.pend[w] || (r.tower.find(t => t.id === c.id)); tried++;
            if (!p || p.loc !== loc || p.job !== jobAt(loc)) bad.push(`${c.name} at ${loc}: ${JSON.stringify(p)}`);
            const o = CG.chips(st, w).find(o => o.a && o.a.card === c.id && o.a.loc === loc), t = o && o.chips.filter(x => x.t === 'tower'); chips++;
            if (!t || t.length !== 1 || t[0].k !== jobAt(loc)) bad.push(`${c.name} at ${loc}: chips say ${JSON.stringify(t)}`);
          }
          const no = L.find(l => l !== c.loc && l !== c.loc2), r = CG.apply(st, w, { type: 'draft', card: c.id, loc: no });
          if (!r.lastRefused || r.step.who !== w) bad.push(`${c.name} played at ${no}, not on the card`);
        }
      }
      const a = CG.botAction(st, w), t0 = (st.bag || []).length;
      if (a.type === 'draft') { const c = D.cards.find(x => x.id === a.card); if (c.loc2) ends[a.loc === c.loc2 ? 'second' : 'first']++; }
      CG.applyInPlace(st, w, a);
      const rv = st.ev.find(e => e.t === 'reveal');
      if (rv) { const nb = st.bag.slice(t0, t0 + rv.plays.length); if (nb.map(b => b.job).join() !== rv.plays.map(p => jobAt(p.loc)).join()) bad.push(`r${st.round}: cubes ${nb.map(b => b.job)} for ${rv.plays.map(p => p.loc)}`); }
    }
  }
  ok(tried > 200 && !bad.length, `an end sends you to its place and drops one cube of its colour (${tried} tried, ${chips} chip lists; ${bad.slice(0, 3).join(' | ')})`);
  ok(ends.first > 30 && ends.second > 30, `bots play both ends (${ends.first} / ${ends.second})`);
}
if (process.argv.indexOf('--engine') >= 0) done();
else (async () => {
  const H = require('./helpers'), b = await H.launch();
  for (const [w, h] of [[393, 672], [360, 740], [1280, 800]]) {
    const m = w < 500, pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload(); await pg.click('#tNew');
    let hands = 0, mix = 0, played = 0; const bad = [];
    for (let i = 0; i < 4000 && (hands < 6 || played < 2); i++) {
      const I = await H.info(pg); if (!I || I.over) break;
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'draft' && await pg.$('#pbody .dcard')) {
        await pg.waitForTimeout(200); hands++;
        const r = await pg.evaluate(() => {
          const out = { bad: [], mix: 0, end: null };
          for (const c of document.querySelectorAll('.dcard')) {
            const cd = window.CG_DATA.cards.find(x => x.id === c.dataset.card), b = c.getBoundingClientRect(), art = c.querySelector('svg.art');
            if (!art || art.getBoundingClientRect().height < 12) out.bad.push(cd.name + ': no picture');
            if (c.textContent.indexOf(cd.name) < 0) out.bad.push(cd.name + ': no name');
            for (const p of c.querySelectorAll('.chip, .loc, .cubet, .cn')) { const q = p.getBoundingClientRect(); if (q.left < b.left - 1 || q.right > b.right + 1 || q.top < b.top - 1 || q.bottom > b.bottom + 1 || p.scrollWidth > p.clientWidth + 1 && getComputedStyle(p).display !== 'inline') out.bad.push(`${cd.name}: "${p.textContent}" cut off`); }
            const e = [...c.querySelectorAll('.end[data-loc]')];
            if (!!cd.loc2 !== (e.length === 2)) out.bad.push(`${cd.name}: ${e.length} ends`);
            if (cd.loc2) { out.mix++; for (const x of e) { const l = window.CG_DATA.locs[x.dataset.loc]; if (x.textContent.indexOf(l.name) < 0 || !x.querySelector(`.cube[data-job="${l.job}"]`)) out.bad.push(`${cd.name}: an end without its place or cube`); if (x.getBoundingClientRect().height < 40) out.bad.push(`${cd.name}: an end too small to tap`); } out.end = { card: cd.id, loc: cd.loc2 }; }
          }
          return out;
        });
        bad.push(...r.bad); mix += r.mix;
        if (r.end) {
          const el = `.end[data-card="${r.end.card}"][data-loc="${r.end.loc}"]`; if (m) await pg.tap(el); else await pg.click(el); // (by name: the cards can be drawn again between finding one and tapping it)
          const go = await pg.waitForSelector('[data-a="dgo"]', { timeout: 2000 }).catch(() => null); if (go) { if (m) await go.tap(); else await go.click(); } // (Scientists update) then you say who goes
          let got = null; for (let k = 0; k < 40 && !got; k++) { got = await pg.evaluate(id => { const st = window.__cg.st, me = window.__cg.me(), t = (st.draft.pend[me] && st.draft.pend[me].id === id && st.draft.pend[me]) || (st.tower || []).find(t => t.id === id && t.s === me); return t && t.loc; }, r.end.card); await pg.waitForTimeout(50); }
          played++; if (got !== r.end.loc) bad.push(`${r.end.card}: tapped ${r.end.loc}, played ${got}`);
          continue;
        }
      }
      await H.move(pg, m); await pg.waitForTimeout(40);
    }
    ok(hands >= 6 && mix >= 3 && played >= 2 && !bad.length, `${w}x${h}: cards look like cards, and a mixed card plays the end you tap (${hands} hands, ${mix} mixed, ${played} played; ${[...new Set(bad)].slice(0, 4).join(' | ')})`);
    ok(!errs.length, `${w}x${h}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await pg.close();
  }
  await b.close(); done();
})();
