// Regression (Andy, 2026-12-22): "I look at cards that have events, but I don't get a clear tie in to my resources or
// standing in the game if I choose a card over another? If I choose to affect 1 player over another?" "a more let me tell
// you what's happening mentality" "I want it to feel like I'm explaining the game to a 5 year old who can't stop asking
// why, why, why until I understand it myself (turn off tutorial)".
// Engine (every topic, whole bot games):
//   1. every Why? ladder ends at how you win in 5 steps or fewer, in short sentences, with no blanks (undefined, NaN),
//      and every step has its own question (Andy, Dec 22: "does why always make sense?"). Plain facts have no Why?
//   2. what a bite is said to cost a leader is what it does cost them
//   3. nothing told gives away what a rival hides (their secret goal)
// Screen (393x672 and 375x505 phones, 1280x800), playing by tapping:
//   4. your move opens with what is happening, and a Why? whose taps end at how you win
//   5. every option says in a sentence what it does; "who gets bitten" names that leader's loss and their points
//   6. a round starts with what happened to you and what comes next; the top bar shows your place
//   7. no tutorial pops up in a first game; the Why? sheet fits the screen
// Do not loosen the checks to make a change pass.   node tests/regress-tell-me.js [--engine]
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const { API, CG, D: X } = require('../tools/load.cjs')();
const END = /most points after round \d+ wins/, JUNK = /undefined|NaN|null|\[object/;
function engine() {
  if (!CG.tell) return ok(false, 'the game can explain itself (CG.tell)');
  const T = CG.tell, FACT = /^You have .* (more|less)$|^You have \d+ (more|fewer) (person|people)|^Nothing changes$/, bad = { ask: [], end: [], junk: [], long: [], bite: [], leak: [], cause: [] }; let chains = 0, bites = 0, recaps = 0, leaks = 0;
  const put = (k, s) => { if (bad[k].indexOf(s) < 0 && bad[k].length < 5) bad[k].push(s); };
  const chk = (st, me, w, from, fact) => { if (!w) { if (!FACT.test(fact || '')) put('end', `no Why? on ${from}: ${fact}`); return; } const Q = T.ladder(st, me, w[0], w[1]), c = Q.map(x => x.t); chains++; if (FACT.test(fact || '')) put('ask', 'a Why? on a plain fact: ' + fact); if (Q.length > 5 || !Q.every(x => /^[^?]{3,60}\?$/.test(x.q || '') && x.q !== 'Why?') || new Set(Q.map(x => x.q)).size < Q.length) put('ask', `${from} ${w}: ${Q.map(x => x.q).join(' / ')}`); if (!END.test(c[c.length - 1] || '')) put('end', from + ' ' + w); for (const t of c) { if (JUNK.test(t)) put('junk', t); for (const s of t.split(/[.!:] /)) if (s.split(/\s+/).length > 24) put('long', s); } };
  for (let seed = 1; seed <= 8; seed++) {
    let st = CG.newGame(seed, {}), was = null, r = 0;
    for (let i = 0; i < 4000 && !st.over; i++) {
      const sp = st.step; if (!sp) break; const me = sp.who;
      if (i % 40 === 0) for (const t of T.topics) for (const a of t === 'control' || t === 'cube' ? X.JOBS : t === 'standing' || t === 'parts' ? Object.keys(X.tracks) : t === 'novote' ? CG.awake(st, me).slice(0, 3).map(c => c.id) : t === 'extra' ? X.CZ : [undefined]) chk(st, me, [t, a], 'topic');
      const sy = T.story(st, me); if (sy) { chk(st, me, sy.why, 'story ' + sp.k); if (JUNK.test(sy.t)) put('junk', sy.t); } else if (sp.k !== 'pitboss') put('end', 'no story for ' + sp.k);
      if (/^(please|hit|give|draft|law|order|find|meet|hurt|punish|aim|rep|grant|approve)$/.test(sp.k)) for (const o of CG.chips(st, me)) for (const c of o.chips) { const l = T.chip(st, me, c); if (l) { chk(st, me, l.why, 'chip ' + c.t, l.t); if (JUNK.test(l.t)) put('junk', l.t); } }
      if (sp.k === 'draft') for (const c of st.draft.hands[me]) for (const l of T.cardLines(st, me, c.id, [])) { chk(st, me, l.why, 'card', l.t); if (JUNK.test(l.t)) put('junk', l.t); }
      if (sp.k === 'please') for (const sd of ['ai', 'planet']) for (const l of T.bite(st, me, sp, sd)) { chk(st, me, l.why, 'bite', l.t); if (JUNK.test(l.t)) put('junk', l.t); }
      if (sp.k === 'punish') for (const p of ['low', 'high']) { const ls = T.blame(st, me, sp, p); if (!ls.length && !CG.chips(st, me).find(o => o.key === p).chips.some(c => c.t === 'hurt' || c.t === 'dark')) put('end', 'nothing said about the blame'); for (const l of ls) { chk(st, me, l.why, 'blame', l.t); if (JUNK.test(l.t)) put('junk', l.t); } }
      if (sp.k === 'hit') for (const to of sp.opts) {
        const ls = T.hit(st, me, sp, to), pv = CG.preview(st, me, { type: 'hit', to }), txt = ls.map(l => l.t).join(' | '); bites++;
        for (const l of ls) { chk(st, me, l.why, 'hit', l.t); if (JUNK.test(l.t)) put('junk', l.t); }
        for (const s of to.split('.')) {   // the food, oxygen, power and metal it says they lose is what leaves their stash; the same for people hurt
          const nm = st.P[s].name.split(' ').pop(), own = ls.filter(l => l.t.indexOf(nm + ' ') === 0).map(l => l.t).join(' ');
          for (const e of pv.ev) if (e.t === 'hitfx' && e.s === s && e.n > 0 && ['food', 'o2', 'energy', 'metal'].indexOf(e.what) >= 0) { const d = pv.ev.filter(x => x.t === 'stash' && x.s === s && x.k === e.what).reduce((a, x) => a - x.n, 0); if (own.indexOf(`loses ${d} `) < 0 && own.indexOf(` ${d} `) < 0) put('bite', `${txt} (really ${e.what} ${d})`); }
          const h = pv.ev.filter(x => (x.t === 'hurt' || x.t === 'dead') && x.s === s).length; if (h && own.indexOf(`gets ${h} `) < 0) put('bite', `${txt} (really ${h} hurt)`);
        }
      }
      // hidden things: change a rival's goal; what I am told must not change
      if (i % 25 === 0) {
        const tell = s => JSON.stringify([T.story(s, me), T.table(s, me).l, T.chain(s, me, 'win'), sp.k === 'draft' ? s.draft.hands[me].map(c => T.card(s, me, c.id)) : 0, T.recap(s, me, was || T.snap(s, me))]);
        const c = JSON.parse(JSON.stringify(st)), o = CG.SEATS.find(s => s !== me), a = tell(st);
        c.P[o].goal = Object.keys(X.goals).find(g => g !== c.P[o].goal); c.P[o].side = c.P[o].side === 'ai' ? 'planet' : 'ai'; leaks++;
        if (tell(c) !== a) put('leak', `seed ${seed} round ${st.round} ${sp.k}`);
      }
      if (st.round !== r) { r = st.round; if (was) { const R = T.recap(st, st.player, was); recaps++; if (JUNK.test(JSON.stringify(R))) put('junk', JSON.stringify(R).slice(0, 120)); for (const l of R.happened.concat(R.next)) chk(st, st.player, l.why, 'recap', l.t); for (const l of R.happened) { const m = /pays you (\d+) now, was (\d+): (.*)/.exec(l.t); if (m && (+m[1] > +m[2] ? /smallest now|came out|not in the top/ : /went in|any more|dropped/).test(m[3])) put('cause', l.t); } } was = T.snap(st, st.player); }
      st = CG.apply(st, me, CG.botAction(st, me));
    }
  }
  ok(chains > 5000 && !bad.end.length, `${chains} Why? ladders all end at how you win${bad.end.length ? ': not ' + bad.end.join(' | ') : ''}`);
  ok(!bad.ask.length, `every step has its own question, 5 at most, and plain facts have none ${bad.ask.join(' | ')}`);
  ok(!bad.junk.length, `no blanks in what is told ${bad.junk.join(' | ')}`);
  ok(!bad.long.length, `sentences are short (24 words at most) ${bad.long.join(' | ')}`);
  ok(bites > 50 && !bad.bite.length, `${bites} bites: the loss told is the loss that lands ${bad.bite.join(' || ')}`);
  ok(leaks > 100 && !bad.leak.length, `${leaks} checks: a rival's secret goal never shows in what you are told ${bad.leak.join(' | ')}`);
  ok(recaps > 40 && !bad.cause.length, `${recaps} round recaps, each rise or fall with a cause that fits ${bad.cause.join(' | ')}`);
}
async function play(b, w, h, seed) {
  const H = require('./helpers'), m = w < 500, t = `${w}x${h}`, errs = [], bad = { story: [], opt: [], hit: [], fit: [], tut: [] }, n = { story: 0, opt: 0, hit: 0, recap: 0, ladder: 0 }, seen = {};
  const put = (k, s) => { if (bad[k].indexOf(s) < 0) bad[k].push(s); };
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew');
  let place = ''; const t0 = Date.now();
  while (Date.now() - t0 < 150e3 && !(n.recap >= 2 && n.opt > 20 && n.story > 10)) {   // two whole rounds
    const I = await H.info(pg); if (!I || I.over) break;
    const L = await pg.evaluate(() => {
      const U = window.__cg, st = U.st, mine = st.step && st.step.who === U.me(), T = window.CG.tell, q = s => document.querySelector(s), box = q('#mbox');
      return { k: mine && !U.modal && !/^…$/.test(q('#pbody').textContent.trim()) ? st.step.k : null, step: U.modal ? 'modal' : '', head: U.modal ? (box.querySelector('h2') || {}).textContent : '',
        recap: U.modal && /^Round \d+ of/.test((box.querySelector('h2') || {}).textContent || '') ? { t: box.textContent, why: box.querySelectorAll('.whyb').length } : null,
        story: q('#nowGoal').textContent, why: !!q('#nowGoal .whyb'), tut: !!q('#coach:not([hidden])') || !!q('#pbody .guide') || /How it works/.test(U.modal ? box.textContent : ''), ph: q('#phT').textContent,
        opts: [...document.querySelectorAll('#pbody .opt:not(.dcard):not(.end):not([data-a="pickb"]):not([data-a="withdraw"])')].map(o => ({ t: o.textContent.replace(/\s+/g, ' ').trim(), says: [...o.querySelectorAll('.tl')].some(x => x.textContent.trim().split(/\s+/).length >= 2) })),
        cards: [...document.querySelectorAll('#pbody .dcard:not(.mix), #pbody .dcard .end')].map(c => (c.querySelector('.cubet') || {}).textContent || '') };
    });
    if (L.tut) put('tut', 'round ' + I.r); if (/\b(1st|2nd|3rd|4th)\b/.test(L.ph)) place = L.ph;
    if (L.recap && !seen['r' + I.r]) { seen['r' + I.r] = 1; if (/points/.test(L.recap.t) && L.recap.why >= 1) n.recap++; }
    if (L.k) {
      n.story++; if (L.story.trim().split(/\s+/).length < 4 || !L.why) put('story', L.k);
      if (!/^(build|place|commit|supply|announce|market|answer|wake|sabotage|recommend|pitboss)$/.test(L.k)) for (const o of L.opts) { n.opt++; if (!o.says) put('opt', `${L.k}: ${o.t.slice(0, 40)}`); }
      if (L.k === 'draft') { n.opt += L.cards.length; if (L.cards.some(c => c.split(/\s+/).length < 3)) put('opt', 'a card says nothing about your points'); }
      if (L.k === 'hit') for (const o of L.opts) { n.hit++; if (!/loses|gets|has|keeps|must|pays/.test(o.t) || !/\d+ (to|each)/.test(o.t)) put('hit', o.t.slice(0, 80)); }
      if (!seen[L.k]) {   // ask why, why, why
        seen[L.k] = 1;
        const r = await pg.evaluate(() => { const b = document.querySelector('#nowGoal .whyb'); if (!b) return null; b.click(); let i = 0, last = ''; const W = document.getElementById('why'); while (W.querySelector('.why2') && i++ < 12) W.querySelector('.why2').click(); const x = W.querySelector('.whybox').getBoundingClientRect(); last = [...W.querySelectorAll('p')].pop().textContent; const fit = x.top >= 0 && x.bottom <= innerHeight + 1 && x.left >= 0 && x.right <= innerWidth + 1; W.querySelector('[data-a="whyx"]').click(); return { last, fit, shut: W.hidden }; });
        if (r) { n.ladder++; if (!END.test(r.last)) put('story', L.k + ' ends at: ' + r.last); if (!r.fit || !r.shut) put('fit', L.k); }
      }
    }
    await H.move(pg, m); await pg.waitForTimeout(30);
  }
  await pg.close();
  ok(n.story > 10 && n.ladder >= 5 && !bad.story.length, `${t}: your move opens with what is happening, and Why? leads to how you win (${n.ladder} kinds of move)${bad.story.length ? ': not at ' + bad.story.slice(0, 6).join(', ') : ''}`);
  ok(n.opt > 20 && !bad.opt.length, `${t}: every option says what it does (${n.opt})${bad.opt.length ? ': not ' + bad.opt.slice(0, 5).join(' | ') : ''}`);
  ok(!bad.hit.length, `${t}: each leader you could pick shows their loss and their points (${n.hit}) ${bad.hit.slice(0, 3).join(' | ')}`);
  ok(n.recap >= 2, `${t}: rounds start with what happened to you (${n.recap})`);
  ok(!!place, `${t}: your place is on screen (${place})`); ok(!bad.tut.length, `${t}: no tutorial pops up ${bad.tut.join(', ')}`);
  ok(n.ladder && !bad.fit.length, `${t}: the Why? sheet fits and closes ${bad.fit.join(', ')}`); ok(!errs.length, `${t}: no page errors ${errs.slice(0, 2).join(' | ')}`);
}
(async () => {
  engine();
  if (!process.argv.includes('--engine')) { const b = await require('./helpers').launch(); await Promise.all([[393, 672, 62], [375, 505, 27], [1280, 800, 43]].map(a => play(b, ...a))); await b.close(); }
  console.log(fails.length ? `FAIL: ${fails.length} check(s)` : 'ok'); process.exit(fails.length ? 1 : 0);
})();
