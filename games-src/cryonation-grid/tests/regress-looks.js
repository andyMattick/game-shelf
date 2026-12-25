// Regression (the picture judge, Dec 25, 2026; Andy plays on a phone held upright): "your own colony is off screen for most
// of the round", "the build step is worked through a strip", "Done is refused with only a small toast", "the result is
// given away while Count the votes is still up", "a dark stamp hides the tile". One check or more for each fault that can
// be measured, on 390x844 and 1280x800. The numbers are the judge's list: 8 (numbers on by default) and the opening page
// in 20 are Andy's own calls, so they are not checked here; the number of sheets before round 1 (10) is not either.
// Each screen is reached by the rules alone (the same moves on any version), then drawn, so old and new show the same game.
// 21 to 30 are what a second judge found in the pictures of those fixes, the same day (393x672 too, where it matters).
// Do not loosen the checks to make a change pass.  node tests/regress-looks.js     SHOTS=<dir> also saves pictures
const H = require('./helpers.js'), OUT = process.env.SHOTS;
const fails = [], ok = (n, c, m) => { console.log(`${c ? 'ok   ' : 'FAIL '}${n}. ${m}`); if (!c) fails.push(n); };
const FIND = ([k, r0, cond]) => {
  const CG = window.CG;
  for (let seed = 1; seed < 60; seed++) {
    let st = CG.newGame(seed, {}), i = 0;
    while (!st.over && st.step && i++ < 3000 && st.round < 9) {
      const sp = st.step;
      if (sp.who === st.player && sp.k === k && st.round >= r0 && (!cond || new Function('st', 'CG', 'return ' + cond)(st, CG))) { st.ev = []; window.__cg.start(st, { notes: [] }); return true; }
      st = CG.apply(st, sp.who, CG.botAction(st, sp.who));
    }
  }
  return false;
};
// small tools that run in the page
const TOOLS = () => {
  const q = s => typeof s === 'string' ? document.querySelector(s) : s, R = s => { const e = q(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; };
  const T = window.T_ = { q, R,
    on: s => { const r = R(s); return !!r && r.width > 0 && r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; },
    // on the screen and not under anything, nor scrolled out of its box
    seen: s => { const e = q(s), r = R(e); if (!r || !T.on(e)) return false; return [[.5, .15], [.5, .5], [.5, .85]].every(([a, b]) => { const d = document.elementFromPoint(r.x + r.width * a, r.y + r.height * b); return d && (d === e || e.contains(d) || d.contains(e)); }); },
    hit: (a, b) => { const x = R(a), y = R(b); return !!x && !!y && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1; },
    cut: e => e.scrollWidth > e.clientWidth + 1 || !T.on(e),
    // how far a finger can miss the middle and still hit it
    reach: s => { const e = q(s); if (!e) return 'missing'; e.scrollIntoView({ block: 'center' }); const r = R(e); if (!r) return 'hidden'; const x = r.x + r.width / 2, y = r.y + r.height / 2, h = (dx, dy) => { const d = document.elementFromPoint(x + dx, y + dy); return !!d && (d === e || e.contains(d)); }; let a = 0, b = 0; while (a < 40 && h(-a, 0)) a++; while (b < 40 && h(b, 0)) b++; let c = 0, d = 0; while (c < 40 && h(0, -c)) c++; while (d < 40 && h(0, d)) d++; return [a + b, c + d]; },
    fs: e => parseFloat(getComputedStyle(e).fontSize), vis: e => { for (let a = e; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .1) return false; } return !!e.getClientRects().length; },
    own: () => { const me = window.__cg.me(), g = R('#grid'), map = q('#mapView').classList.contains('on'); if (g && g.height > 150 && T.on('#grid') && !map) return 'grid'; const c = [...document.querySelectorAll(`canvas[data-mini="${me}"]`)].find(c => { const r = R(c); return r && r.width >= 40 && T.seen(c); }); return c ? 'drawing' : ''; } };
};
async function run(b, w, h) {
  const m = w < 700, t = `${w}x${h}`, errs = [], pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload(); await pg.evaluate(TOOLS);
  const wait = ms => pg.waitForTimeout(ms), say = (n, c, s) => ok(n, c, `${t}: ${s}`), ev = (f, a) => pg.evaluate(f, a);
  // (a grey button still answers a finger: force, as the browser tool waits for a grey one to light up)
  const tap = async s => { const e = await pg.$(s); if (!e) return false; try { if (m) await e.tap({ timeout: 2500, force: /donebuild/.test(s) }); else await e.click({ timeout: 2500, force: /donebuild/.test(s) }); } catch (x) { return false; } await wait(120); return true; };
  const at = async (n, k, r, cond) => { // draw a screen: your move at that step
    if (!await ev(FIND, [k, r || 1, cond || null])) throw new Error('no such screen: ' + n);
    for (let i = 0; i < 9 && await ev(() => !!window.__cg.modal); i++) { await tap('#mbox [data-mb]'); await wait(80); }
    await pg.waitForFunction(() => !window.__cg.busy() && !window.__cg.needRender, null, { timeout: 20000 }); await wait(250); await pic(n);
  };
  const pic = async n => { if (OUT) await pg.screenshot({ path: `${OUT}/looks-${n}-${t}.png` }); };
  const LAND = 'st.P[st.player].plots>0&&CG.openable(st,st.player).length&&CG.blds(st,st.player).length>2', NOLAND = '!CG.openable(st,st.player).length||!st.P[st.player].plots';

  // ---- 1. your own colony on every choice, 16. and no half-empty screens
  if (m) {
    const gone = [], first = [], thin = [];
    for (const [k, r] of [['wake', 2], ['nominate', 1], ['draft', 1], ['supply', 2], ['announce', 2], ['commit', 2], ['market', 2], ['claim', 1], ['find', 1], ['side', 1], ['grant', 1], ['law', 1], ['recommend', 1], ['hit', 2], ['build', 2], ['perk', 1]]) {
      await at('own-' + k, k, r); if (!await ev(() => T_.own())) gone.push(k);
      if (await ev(() => { const s = T_.R('#rivals'); return !!s && (T_.q('#rivals .rv') || { dataset: {} }).dataset.s !== window.__cg.me(); })) first.push(k);
      if (await ev(() => { let low = 0; const p = T_.R('#pbody'); for (const e of document.querySelectorAll('#right *')) { const r = T_.R(e); if (r && (e.tagName === 'CANVAS' || (!e.children.length && e.textContent.trim()))) low = Math.max(low, Math.min(p.bottom, r.bottom)); } return innerHeight - low > innerHeight * .28; })) thin.push(k);
    }
    say(1, !gone.length, `your own colony is on screen at every choice (not at: ${gone.join(' ') || 'none'})`);
    say(1, !first.length, `and first in the row of colonies (not at: ${first.join(' ') || 'none'})`);
    say(16, !thin.length, `no choice leaves the bottom of the screen empty (${thin.join(' ') || 'none'})`);
  }
  // ---- 2. the build step
  await at('build', 'build', 3, NOLAND);
  if (m) { const p = await ev(() => Math.round(100 * (innerHeight - T_.R('#right').top) / innerHeight)); say(2, p >= 42, `the build step gets ${p}% of the screen (at least 42%)`); }
  say(2, await ev(() => T_.seen('[data-a="donebuild"]')), 'the button that finishes is on screen without scrolling');
  { const n = await ev(() => { const e = T_.q('.tb.can'); return e && window.CG_DATA.buildings[e.dataset.b].name; }); await tap('.tb.can'); await wait(200); await pic('build-picked');
    const v = await ev(n => ({ now: T_.seen('#now') && T_.q('#now').innerText.includes(n), card: (() => { const r = T_.R('#prev'), p = (T_.q('#prev') || { closest: () => 0 }).closest('.pscroll') || T_.q('#pbody'), b = T_.R(p); return !!r && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) >= 100; })() }), n);
    say(2, v.now && v.card, `what you picked (${n}) is named beside "Build" (${v.now}) and its card is in view (${v.card})`);
    say(2, await ev(() => T_.seen('[data-a="unpick"]')), 'and so is the button that puts it back'); }
  if (m) { const s = await ev(() => { const o = []; for (const e of document.querySelectorAll('.tb .fl')) if (T_.vis(e)) o.push('dots'); for (const e of document.querySelectorAll('[data-a="bmenu"]')) if (!/[A-Za-z]{3}/.test(e.textContent)) o.push('scrap'); return [...new Set(o)]; }); say(15, !s.length, `nothing on the build list without a word (${s.join(', ') || 'none'})`); }
  // ---- 5. tiles
  if (m) {
    await at('tiles', 'build', 7, 'CG.blds(st,st.player).length>5');
    await ev(() => { const st = window.__cg.st, b = window.CG.blds(st, st.player).filter(b => b.w * b.h === 1)[0]; b.dark = st.round; window.__cg.render(); }); await pic('tiles-dark');
    const v = await ev(() => { const bad = []; for (const e of document.querySelectorAll('.bt')) { const r = T_.R(e), id = window.__cg.st.B[e.dataset.iid].id, wide = window.__cg.st.B[e.dataset.iid].w > 1;
      if (e.classList.contains('dark')) { const c = getComputedStyle(e, '::after'); if (c.content !== 'none' && parseFloat(c.width) > r.width * .42) bad.push('dark stamp ' + Math.round(parseFloat(c.width)) + ' of ' + Math.round(r.width)); }
      for (const s of e.querySelectorAll('.out>span')) if (T_.vis(s)) { const q = T_.R(s); if (q.bottom > r.bottom - 1 || q.right > r.right - 1 || T_.fs(s) < 11) bad.push(`${id} output ${T_.fs(s)}px, ${Math.round(q.bottom - r.bottom)} below`); }
      for (const s of e.querySelectorAll('.crew i')) if (T_.vis(s) && T_.fs(s) > 0 && T_.fs(s) < 10) { bad.push(`${id} badge letters ${T_.fs(s)}px`); break; }
      if (wide && !(T_.vis(e.querySelector('.nm')) && T_.fs(e.querySelector('.nm')) >= 10.5)) bad.push(id + ' has no name'); } return bad; });
    say(5, !v.length, `tiles can be read: ${v.length} wrong (${v.slice(0, 4).join(' | ')})`);
  }
  // ---- 3. new land first, 6. where messages go
  await at('land', 'build', 2, LAND);
  { const a = await ev(() => { const g = T_.q('#nowGoal').innerText, d = T_.q('[data-a="donebuild"]'); return { g, n: window.__cg.st.P[window.__cg.st.player].plots, off: d.disabled || d.getAttribute('aria-disabled') === 'true' }; });
    say(3, /striped plot/.test(a.g) && a.g.includes('Tap ' + a.n), `the line at the top says to open your new land ("${a.g.trim().slice(0, 60)}")`); say(3, a.off, 'and "Done" is grey until you have');
    await tap('[data-a="donebuild"]'); await wait(200); await pic('land-refused');
    const c = await ev(() => { const c = T_.q('#cap'); return { t: c.innerText, seen: T_.vis(c) && T_.on(c), over: T_.hit('#feed', '#grid') || T_.hit(c, '#grid') }; });
    say(3, c.seen && /land/.test(c.t) && /tap|striped/i.test(c.t), `tapping it anyway says what to do ("${c.t}")`); say(6, !c.over, 'a message does not cover the board'); }
  // ---- 17. your stash and the sentence say the same, and its numbers do not grow into each other
  await at('stash', 'build', 3, NOLAND);
  { const v = await ev(() => { const U = window.__cg, st = U.st, real = st.P[st.player].stash.metal; U.sshow = { metal: real + 2 }; U.sdelta = { metal: -2, goods: 1 }; U.render(); const s = T_.q('[data-stash="metal"]'), a = [...document.querySelectorAll('.gstash .pulse, #stash .pulse')].map(e => getComputedStyle(e).animationName); const r = { shown: +s.textContent, line: +(T_.q('#nowGoal').innerText.match(/You have (\d+)/) || [])[1], pop: a.includes('pop') }; U.sshow = null; U.sdelta = null; U.render(); return r; });
    say(17, v.shown === v.line, `the sentence and your stash agree while it changes (${v.line} and ${v.shown})`); say(17, !v.pop, 'a changing number does not swell over the one beside it'); }
  // ---- 4 and 10. the election
  await at('nominate', 'nominate', 1);
  if (m) await ev(() => { const st = window.__cg.st, l = Object.values(st.col).filter(c => c.owner === st.player && c.state === 'awake'); ['Roza', 'Robin', 'Rolf', 'Rory', 'Rowan', 'Romy'].forEach((n, i) => { if (l[i]) l[i].name = n; }); window.__cg.render(); });
  { const v = await ev(() => { const s = [...document.querySelectorAll('.runm svg text')].map(e => e.textContent).filter(x => /[a-z]/.test(x)), c = [...document.querySelectorAll('.runm svg circle')].filter(e => +e.getAttribute('r') === 9).map(e => [+e.getAttribute('cx'), +e.getAttribute('cy')]); let near = 99; c.forEach((a, i) => c.slice(i + 1).forEach(q => { near = Math.min(near, Math.hypot(a[0] - q[0], a[1] - q[1])); })); return { s, twice: new Set(s).size !== s.length, near }; });
    if (m) say(14, !v.twice, `no two people carry the same letters on the compass (${v.s.join(' ')})`); say(14, v.near >= 17, `and no two sit on top of each other (closest ${Math.round(v.near)}, they are 18 across)`); }
  const seats0 = await ev(() => (T_.q('#rivals') || {}).innerText + (T_.q('#forecast') || {}).innerText);
  await tap('[data-a="rungo"]'); await pg.waitForFunction(() => window.__cg.modal && /run for/.test(T_.q('#mbox').textContent), null, { timeout: 60000 });
  { const v = await ev(() => ['#nowPh', '#nowGoal', '#phT', '#pbody'].map(s => T_.vis(T_.q(s)) || s === '#phT' ? T_.q(s).innerText : '').join(' ')), s1 = await ev(() => (T_.q('#rivals') || {}).innerText + (T_.q('#forecast') || {}).innerText); await pic('before-count');
    say(4, !/law|is yours|won|wins/i.test(v), `behind "Count the votes" nothing says who won ("${v.replace(/\s+/g, ' ').trim().slice(0, 70)}")`); say(4, s1 === seats0, 'and no seat has moved'); }
  await tap('#mbox [data-mb]'); await pg.waitForFunction(() => /votes are in/.test(T_.q('#mbox').textContent)); await wait(300);
  { const v = await ev(() => { const l = window.__cg.st.vote.run.find(c => c.cid === window.__cg.st.vote.win).name; return [...document.querySelectorAll('#mbox h2,#mbox h3,#mbox p')].filter(e => T_.vis(e) && e.innerText.includes(l)).map(e => e.innerText.slice(0, 50)); }); await pic('count-starts'); say(4, !v.length, `while the votes are counted no line names the winner (${v.slice(0, 2).join(' | ') || 'none'})`); }
  await wait(4500); await pic('count-done');
  { const v = await ev(() => { const w = [...document.querySelectorAll('#mbox h2')].find(e => /President /.test(e.textContent)), l = T_.q('#mbox .runs .rg'), d = [...document.querySelectorAll('#mbox details')]; return { fs: T_.fs(w), top: Math.round(T_.R(w).top - T_.R('#mbox').top), over: T_.R(w).top < T_.R(l).top, map: d.some(x => !x.open && x.querySelector('svg.belmap')) }; });
    say(10, v.over && v.top < 130 && v.fs >= 24, `the winner leads the sheet, in large type (${v.top}px down, ${v.fs}px)`); say(10, v.map, 'and the maps and sums are folded away until you ask'); }
  // ---- 7. no button lies on top of what you read
  { const bad = []; for (const [k, a, r] of [['wake', 'wakego', 2], ['nominate', 'rungo', 1], ['market', 'mkdone', 2], ['build', 'donebuild', 3]]) { await at('button-' + k, k, r); for (const y of [0, 90]) { const n = await ev(([a, y]) => { const p = T_.q('#pbody'); for (const e of [p, ...p.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = y; const b = T_.q(`[data-a="${a}"]`), r = T_.R(b); if (r.top >= innerHeight) return 0; let n = 0; for (let i = .05; i < 1; i += .1) for (const j of [.2, .5, .8]) for (const e of document.elementsFromPoint(r.x + r.width * i, r.y + r.height * j)) if (p.contains(e) && !e.contains(b) && !b.contains(e)) n++; return n; }, [a, y]); if (n) { bad.push(k); break; } } } say(7, !bad.length, `the gold button never covers what is under it (${bad.join(' ') || 'none'})`); }
  // ---- 13, 9, 15. trade, cards and the header
  await at('market', 'market', 2);
  if (m) {
    const small = []; for (const s of ['.mkt [data-a="mkg"]:not([disabled])', '#nowPh [data-a="council"]', '#nowPh [data-a="roundinfo"]', '#nowGoal .whyb']) { const r = await ev(s => T_.reach(s), s); if (!Array.isArray(r) || r[0] < 44 || r[1] < 43) small.push(`${s.match(/data-a="(\w+)|\.(whyb)/).slice(1).join('')} ${r}`); }
    await at('supply', 'supply', 2, 'st.step.max>0'); { const r = await ev(() => T_.reach('.trip .st2 .btn:not([disabled])')); if (!Array.isArray(r) || r[0] < 44 || r[1] < 43) small.push('packs ' + r); }
    await at('draft', 'draft', 2, 'st.step.pass===2'); for (const s of ['.whyb.corner', '[data-a="dall"]']) { const r = await ev(s => T_.reach(s), s); if (!Array.isArray(r) || r[0] < 44 || r[1] < 43) small.push(`${s} ${r}`); }
    say(13, !small.length, `a finger finds every small button, 44 px each way (${small.join(' | ') || 'none'})`);
    const v = await ev(() => { const st = window.__cg.st, l = (st.draft.played[st.player] || []).slice(-1)[0], c = l && T_.q(`#ctl .cr[data-job="${l.job}"]`); return { tick: !!c && /✓/.test(c.innerText), move: /your move/.test(T_.q('#nowPh').innerText), ic: Math.min(...[...document.querySelectorAll('.dcard .suits')].map(e => T_.fs(e.querySelector('.sic') || e))) }; });
    say(18, v.tick, 'the Volcano strip ticks the colour you played last'); say(18, v.move, 'a card vote says "your move"'); say(18, v.ic >= 14 && v.ic < 99, `the best jobs on a card are ${v.ic}px (at least 14)`);
    const cut = []; for (const [k, r, cond] of [['market', 2, 'st.doubt<2'], ['market', 2, 'st.doubt>8'], ['market', 4], ['commit', 2, 'st.step.mids.length>2']]) { await at('cut-' + k, k, r, cond); cut.push(...await ev(() => [...document.querySelectorAll('#mood .mtx, #phT, #rndT, .mdrop>b, .mdrop .who>*, .mdrop .who, .tword span, #now .adv, #tower .aix, #tower .aeb')].filter(e => T_.vis(e) && e.textContent.trim() && T_.cut(e)).map(e => (e.id || e.className) + ': ' + e.textContent.trim().slice(0, 40)))); }
    say(9, !cut.length, `no line is cut off (${[...new Set(cut)].slice(0, 4).join(' | ') || 'none'})`);
    say(15, await ev(() => /[A-Za-z]{4}/.test(T_.q('#pbody .belbtn').innerText)), 'the beliefs button has a word on it');
    await ev(() => window.__cg.setNums(true)); await at('numbers', 'build', 4); const n = await ev(() => { const a = T_.q('#tower .aeb'), k = [...a.children].filter(T_.vis).map(e => T_.R(e)); return { gap: k[1].top >= k[0].bottom - 1 ? 99 : k[1].left - k[0].right, /* (one under the other is apart too) */ cut: T_.cut(a), ph: T_.q('#phT').innerText }; }); await ev(() => window.__cg.setNums(false));
    say(8, n.gap >= 3 && !n.cut && /★\d+ · /.test(n.ph), `with numbers on they stand apart (${Math.round(n.gap)}px, cut ${n.cut}, "${n.ph}")`);
  } else {
    const law = await ev(() => { const st = window.__cg.st, bad = []; for (const k in window.CG_DATA.laws) for (const l of window.CG_DATA.laws[k]) { st.law = { id: l.id, fac: k }; window.__cg.render(); const b = T_.q('#lawBox'), n = b.querySelector('b'); if (n.scrollWidth > n.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2) bad.push(l.name); } return bad; }); say(9, !law.length, `every law's name fits the top bar (${law.slice(0, 3).join(', ') || 'none cut'})`);
    await at('announce', 'announce', 2); say(11, await ev(() => T_.seen('[data-a="annauto"]') && T_.seen('[data-a="anngo"]')), 'the buttons for the trips are on screen without scrolling');
    { const v = await ev(() => { const el = T_.q('#left'), cr = T_.q('#crew'), H = e => { const c = getComputedStyle(e, '::after'); return c.content !== 'none' && c.display !== 'none' && +c.opacity > .5; }, sm = [...document.querySelectorAll('#tower *')].filter(e => T_.vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(T_.fs); return { l: el.scrollHeight <= el.clientHeight + 8 || H(el), c: cr.scrollWidth <= cr.clientWidth + 8 || H(cr), sm: Math.min(...sm) }; });
      say(12, v.l, 'the left column shows there is more below'); say(12, v.c, 'the crew row shows there are more people'); say(12, v.sm >= 13, `the Volcano's notes are ${v.sm}px (at least 13)`); }
    await at('draft', 'draft', 1); const c = await ev(() => { const l = [...document.querySelectorAll('.dcard')]; return [l.filter(e => T_.on(e) && T_.R(e).bottom <= T_.R('#pbody').bottom + 2).length, l.length]; }); say(11, c[0] === c[1], `every card in your hand is whole on screen (${c[0]} of ${c[1]})`);
  }
  // ---- 6 and 14. sending: messages, and who is on a trip; then the results on the map
  await at('commit', 'commit', 2, 'st.step.mids.length>1');
  if (m) await ev(() => { const st = window.__cg.st; Object.values(st.col).filter(c => c.owner === st.player && c.state === 'awake').forEach((c, i) => { c.name = 'Ju' + 'abcdefghijklmnopqrstuvwxyz'[i] + 'o'; }); window.__cg.render(); });
  await tap('[data-a="autoplan"]'); await tap('[data-a="autoplan"]'); await wait(250); await pic('suggest');
  { const v = await ev(() => { const c = [...document.querySelectorAll('#cap, #capOld>div')].filter(e => T_.vis(e) && e.innerText.trim()), x = c.map(e => e.innerText.trim()), w = [...document.querySelectorAll('.mdrop .w:not(.more)')].filter(T_.vis).map(e => e.innerText); return { twice: new Set(x).size !== x.length, n: x.length, over: c.some(e => T_.hit(e, '#grid')), who: w }; });
    say(6, v.n && !v.twice && !v.over, `asking twice shows one message, off the board (${v.n} shown, over the board ${v.over})`); if (m) say(14, v.who.length > 1 && new Set(v.who).size === v.who.length, `two people on the trips never look the same (${v.who.join(' ')})`); }
  await tap('[data-a="sendplan"]'); if (await ev(() => window.__cg.st.step.k === 'commit' && window.__cg.st.step.who === window.__cg.me())) await tap('[data-a="sendplan"]');
  for (let i = 0; i < 300 && !await ev(() => { const r = T_.q('.dicebox .res'); return !!r && r.textContent.trim(); }); i++) { if (await ev(() => !!window.__cg.modal)) await tap('#mbox [data-mb]'); await wait(100); }
  { await pic('dice'); const v = await ev(() => { const M = T_.R('#mapView'), tags = [...document.querySelectorAll('.mtag')], bad = []; if (T_.hit('.dicebox', '#viewBtn')) bad.push('the dice are under the Grid button'); for (const e of tags) { const r = T_.R(e); if (r.left < M.left - 1 || r.right > M.right + 1) bad.push(e.innerText + ' runs off the map'); if (T_.hit('.dicebox', e)) bad.push('the dice cover ' + e.innerText); if (T_.hit('#cap', e) && T_.vis(T_.q('#cap'))) bad.push('a message covers ' + e.innerText); } if (T_.vis(T_.q('#cap')) && T_.hit('.dicebox', '#cap')) bad.push('a message covers the dice'); return bad; });
    say(6, !v.length, `the results leave the map's names to read (${v.join(' | ') || 'nothing covered'})`); }
  if (m) { await at('waiting', 'draft', 2, 'st.step.pass===2'); await tap('.dcard.opt,.end.opt'); await wait(700); const v = await ev(() => ({ t: [T_.q('#pbody'), T_.q('#just')].map(e => e ? e.innerText : '').join(' ').replace(/\s+/g, ' ').trim(), busy: window.__cg.busy() })); await pic('after-a-vote'); say(16, v.t.length > 12, `after a vote the bottom says what happened ("${v.t.slice(0, 60)}")`); }
  await at('recommend', 'recommend', 1, 'st.step.opts.some(m=>CG.mdef(m).find)'); say(15, await ev(() => ![...document.querySelectorAll('.mcard .chip')].some(e => e.textContent.trim() === '?')), 'no chip is only a question mark');
  // ---- 19. the Volcano's table
  await at('volcano', 'market', 4); await tap('#tower .vn'); await wait(450); await ev(() => { T_.q('#mbox').scrollTop = 1e5; }); await wait(100); await pic('volcano');
  { const v = await ev(() => { const r = [...document.querySelectorAll('#mbox table.evt tr')].pop(); return { gap: Math.round(T_.R('#mbox [data-mb]').top - T_.R(r).bottom), fs: Math.min(...[...document.querySelectorAll('#mbox table.evt')].map(T_.fs)) }; }); say(19, v.gap >= 20 && v.fs >= 13, `the Volcano's tables end clear of "Close" (${v.gap}px) in ${v.fs}px type`); }
  await tap('#mbox [data-mb]');
  // ---- 20. the menu
  if (m) { await tap('#menuBtn'); await wait(450); await pic('menu'); const v = await ev(() => { const B = T_.R('#mbox'), rows = {}; for (const e of document.querySelectorAll('#mbox [data-mb]')) { const r = T_.R(e), y = Math.round(r.top / 8); (rows[y] = rows[y] || []).push(r); } return Object.values(rows).map(l => Math.round(Math.abs((Math.min(...l.map(r => r.left)) - B.left) - (B.right - Math.max(...l.map(r => r.right)))))); }); say(20, v.length && Math.max(...v) <= 4, `the menu's rows are centred (off by ${v.join(', ')}px)`); }
  // ==== the second judge ====
  // ---- 21. while the cards everybody played are shown there is nothing to press, and the screen says so
  await at('hold', 'draft', 2, 'st.step.pass===2'); await tap(m ? '.dcard.opt,.end.opt' : '.dcard.opt,.end.opt'); await wait(500); await pic('vote-wait');
  { const t0 = Date.now(), v = await ev(() => ({ busy: window.__cg.busy(), step: window.__cg.st.step.k, cards: document.querySelectorAll('.dcard').length, t: ['#nowPh', '#nowGoal', '#just'].map(q => T_.vis(T_.q(q)) ? T_.q(q).innerText : '').join(' ').replace(/\s+/g, ' ') }));
    say(21, v.busy && !v.cards && !/your move|Play a card|Why\? \.\.\.$/i.test(v.t.replace(/Your (next vote|move) comes/g, '')) && /voted|cards/i.test(v.t) && /next vote comes/.test(v.t), `after your vote it says what is going on, not "your move" ("${v.t.slice(0, 90)}")`);
    await pg.waitForFunction(() => document.querySelectorAll('.dcard').length > 0, null, { timeout: 30000 }).catch(() => {}); await wait(100); say(21, await ev(() => !!document.querySelector('.dcard') && /your move/.test(T_.q('#nowPh').innerText)), `and "your move" is back with the cards (${((Date.now() - t0 + 500) / 1000).toFixed(1)} s after the vote)`); }
  // ---- 22. the Volcano's strip, with and without numbers
  const strip = () => ev(() => { const T = T_.R('#tower'), bad = [], l = [...document.querySelectorAll('#tower .oc, #tower .vn, #tower .aeb *, #tower .odds .nu, #ctl .nu, #ctl .pl, #ctl .x')].filter(e => T_.vis(e) && !e.children.length && e.textContent.trim()).map(e => ({ e, r: T_.R(e), t: e.textContent.trim() })); if (!T) return ['no strip'];
    for (const a of l) { if (a.r.right > T.right - 1 || a.r.left < T.left || a.r.bottom > T.bottom) bad.push(`${a.t} sticks out`); for (let p = a.e.parentElement; p.id !== 'tower'; p = p.parentElement) { const q = p.getBoundingClientRect(); if (/hidden|clip/.test(getComputedStyle(p).overflow) && (a.r.right > q.right + 1 || a.r.bottom > q.bottom + 1)) { bad.push(`${a.t} is cut`); break; } } for (const b of l) if (a !== b && a.e.compareDocumentPosition(b.e) & 4 && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 3) bad.push(`${a.t} on ${b.t}`); }
    for (const o of document.querySelectorAll('#tower .odds')) if ([...o.querySelectorAll('.oc')].filter(T_.vis).length !== 2 || (document.body.classList.contains('nums') && !(T_.vis(o.querySelector('.nu')) && /%/.test(o.querySelector('.nu').textContent)))) bad.push('a pair without both colours and its chance'); if ([...document.querySelectorAll('#mood, #mood *')].some(e => T_.vis(e) && T_.cut(e))) bad.push('the mood is cut'); return [...new Set(bad)]; });
  for (const sz of m ? [[390, 844], [393, 672], [360, 740]] : [[1280, 800]]) { await pg.setViewportSize({ width: sz[0], height: sz[1] }); for (const n of [false, true]) { await ev(n => window.__cg.setNums(n), n); const bad = []; for (const [k, r] of [['build', 7], ['build', 3], ['market', 4]]) { await at(`strip-${sz[0]}-${k}${r}${n ? '-nums' : ''}`, k, r); bad.push(...await strip()); }
    say(22, !bad.length, `the Volcano strip can be read at ${sz.join('x')} with numbers ${n ? 'on' : 'off'} (${bad.slice(0, 5).join(' | ') || 'all clear'})`); } await ev(() => window.__cg.setNums(false)); }
  if (m) { await pg.setViewportSize({ width: w, height: h }); await at('strip-hold', 'draft', 2, 'st.step.pass===2'); await tap('.dcard.opt,.end.opt'); await wait(500); const bad = await strip(), l = await ev(() => T_.R('#mood').left); say(22, !bad.length && l < 12, `also while the cards are shown (${bad.slice(0, 4).join(' | ') || 'all clear'}, the mood starts at ${Math.round(l)}px)`); }
  // ---- 23. a job for whoever wakes, 24. everything the build step offers
  for (const sz of m ? [[390, 844], [393, 672]] : [[1280, 800]]) {
    const z = sz.join('x'); await pg.setViewportSize({ width: sz[0], height: sz[1] }); await at('jobs-' + z, 'wake', 2);
    const a = await ev(() => { const cands = [...document.querySelectorAll('.wcard.on')].map(e => e.querySelector('b').textContent), row = [...document.querySelectorAll('.wjob')].length && [...document.querySelectorAll('.wjob')].every(T_.seen), b = T_.q('[data-a="wjobs"]'); return { row, foot: !!b && T_.seen(b) && cands.every(n => b.innerText.includes(n)) && /job/i.test(b.innerText) }; });
    say(23, a.row || a.foot, `${z}: beside "Wake them" you see what they wake as, and that it can be changed`);
    if (!a.row) { await tap('[data-a="wjobs"]'); await wait(200); await pic('jobs-open-' + z); say(23, await ev(() => T_.seen('.wjob')), `${z}: and a tap there shows the jobs`); }
    await at('all-' + z, 'build', 5, 'st.P[st.player].goal==="metal"&&st.P[st.player].stash.goods>0&&st.P[st.player].stash.metal>0');
    const sign = () => ev(() => [T_.q('#pbody'), T_.q('.pscroll')].some(e => { const c = e && getComputedStyle(e, '::after'); return !!c && /more/.test(c.content) && c.display !== 'none' && parseFloat(getComputedStyle(e).paddingBottom) + parseFloat(c.bottom) <= 0; /* (nothing of the list shows under the sign) */ })), s0 = await sign(), got = {}, box = await ev(() => { const r = T_.R(T_.q('.pscroll') || '#pbody'); return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height }; }), cdp = await pg.context().newCDPSession(pg);
    for (let i = 0; i < 25; i++) { for (const k of ['withdraw', 'bmenu', 'feed', 'scrub', 'trade']) if (!got[k] && await ev(k => T_.seen(`#pbody [data-a="${k}"]`), k)) got[k] = 1; if (Object.keys(got).length === 5) break;
      if (m) { const T = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x, y }] }), y0 = box.y + box.h * .3; await T('touchStart', y0); for (let j = 1; j <= 10; j++) { await T('touchMove', y0 - box.h * .06 * j); await wait(16); } await T('touchEnd'); await wait(300); } else { await pg.mouse.move(box.x, box.y); await pg.mouse.wheel(0, box.h * .5); } await wait(120); }
    await pic('all-end-' + z); say(24, Object.keys(got).length === 5, `${z}: a finger reaches everything on the build list (${Object.keys(got).join(' ')})`); say(24, s0, `${z}: the list shows that it goes on`);
    await ev(() => { for (const e of [T_.q('#pbody'), T_.q('.pscroll')]) if (e) e.scrollTop = 1e5; }); await wait(150); say(24, s0 && !await sign(), `${z}: and stops saying so at its end`);
  }
  // ---- 25. titles, the saved note, messages
  await pg.setViewportSize({ width: w, height: h });
  { const cut = []; for (const [k, r] of [['nominate', 1], ['supply', 2], ['announce', 2], ['draft', 1], ['commit', 2], ['law', 1], ['build', 2], ['recommend', 1], ['reply', 1]]) { await at('title-' + k, k, r); if (await ev(() => T_.cut(T_.q('#nowPh>b')) || !T_.q('#nowPh>b').innerText.trim())) cut.push(k); } say(25, !cut.length, `every step's title is whole (${cut.join(' ') || 'none cut'})`); }
  { const v = await ev(() => { let e = document.getElementById('gsTick'); if (!e) { e = document.createElement('div'); e.id = 'gsTick'; e.textContent = '✓ Saved'; document.body.appendChild(e); } e.className = 'gs-tick on'; e.style.display = 'block'; const r = ['#rnd b', '#rnd small', '#pot', '#stash', '#seesaw'].filter(q => T_.hit(e, q)); e.className = 'gs-tick'; e.style.display = ''; return r; }); say(25, !v.length, `"Saved" covers nothing you read (${v.join(' ') || 'nothing'})`); }
  if (m) for (const [k, r, c, b] of [['build', 2, LAND, 'donebuild'], ['commit', 2, null, 'autoplan']]) { await at('say-' + k, k, r, c); await tap(`[data-a="${b}"]`); await wait(450); await pic('said-' + k); const v = await ev(() => ({ on: T_.vis(T_.q('#cap')), bare: T_.R('#feed').left > T_.R('#now').left + 1 || T_.R('#feed').right < T_.R('#now').right - 1, cut: T_.q('#cap').scrollHeight > T_.q('#cap').clientHeight + 1, over: ['#tabs', '#grid', '#pbody'].filter(q => T_.hit('#cap', q)) })); say(25, v.on && !v.cut && !v.bare && !v.over.length, `the message at ${k} is whole and covers no tab, plot or choice (${v.over.join(' ') || 'none'}, cut ${v.cut})`); }
  // ---- 26. what a plot costs
  for (const sz of m ? [[390, 844], [393, 672]] : [[1280, 800]]) { await pg.setViewportSize({ width: sz[0], height: sz[1] }); const bad = []; for (const at0 of ['first', 'last']) { await at('plot', 'build', 3, NOLAND); await tap('.tb.can'); await wait(150);
      const c = await ev(l => { const a = [...document.querySelectorAll('.cell.can')], x = e => T_.R(e).x, e = a.sort((p, q) => x(p) - x(q))[l === 'first' ? 0 : a.length - 1], r = T_.R(e); return [r.x + r.width / 2, r.y + r.height / 2]; }, at0); if (m) await pg.touchscreen.tap(...c); else await pg.mouse.move(...c); await wait(300); if (at0 === 'first') await pic('plot-' + sz.join('x'));
      const v = await ev(m => { const e = [...document.querySelectorAll('.glab2,.gnote')].filter(T_.vis)[0]; if (!e) return 'no note'; const r = T_.R(e); if (!T_.on(e) || r.left < 0) return 'runs off the screen'; if (!T_.seen(e)) { const M = T_.R('#mid'); if (r.left < M.left || r.right > M.right || r.top < M.top) return 'is cut'; if (m) return 'is under something'; } return m && T_.hit(e, '#grid') ? 'covers plots' : ''; }, m); if (v) bad.push(at0 + ' ' + v); } say(26, !bad.length, `${sz.join('x')}: what a plot costs can be read (${bad.join(' | ') || 'whole'})`); }
  await pg.setViewportSize({ width: w, height: h });
  // ---- 27. water, 28. who is free, 29. what the blamed one pays, 30. one name for one event
  { const v = await ev(() => { const o = []; for (const [k, e] of Object.entries(window.CG_DATA.events)) for (const p of [e.ai, e.planet]) if (/[◌○◯]/.test((p || {}).short || '')) o.push(k); return o; }); await at('water', 'market', 4); await tap('#tower .vn'); await wait(300); const t = await ev(() => T_.q('#mbox').innerText); await tap('#mbox [data-mb]'); say(27, !v.length && !/◌/.test(t) && /Pot −\d💧/.test(t), `the Volcano's table shows water as water (${(t.match(/Pot −\d+[^\s\d]/g) || []).join(' ')})`); }
  { const bad = []; for (const r of [2, 3, 5]) { await at('free', 'commit', r); const v = await ev(() => { const n = q => { const x = T_.q(q); return x ? +(x.innerText.match(/(\d+) free/) || [0, 0])[1] : null; }; return { btn: n('[data-a="sendplan"]'), head: n(innerWidth < 760 ? '#nowPh' : '#crewHead'), cards: [...document.querySelectorAll('.cc .job')].filter(e => T_.R(e) && /^free$/i.test(e.textContent.trim())).length, idle: [...document.querySelectorAll('.bt .crew i[data-cid]')].length, plan: Object.values(window.__cg.plan).filter(x => /^b:/.test(x)).length }; }); if (v.btn !== v.head || v.cards !== v.btn || v.idle !== v.plan) bad.push(`round ${r}: button ${v.btn}, strip ${v.head}, cards ${v.cards}, at work ${v.plan} drawn ${v.idle}`); } say(28, !bad.length, `everything counts the same people as free (${bad.join(' | ') || 'same'})`); }
  { await at('blame', 'punish', 1); const v = await ev(() => { const R = { food: 'food', o2: 'water', energy: 'power|energy' }[window.__cg.st.step.res]; return [...document.querySelectorAll('[data-a="punish"]')].map(e => [...e.querySelectorAll('.tl')].map(x => x.innerText.trim()).filter(x => new RegExp(`(pays?|loses?) \\d+ (${R})`).test(x))); }); say(29, v.length && v.every(l => l.length <= 1) && v.some(l => l.length), `what the blamed one pays is said once (${v.map(l => l.join(' + ').replace(/\s+/g, ' ') || 'nothing').join(' | ')})`); }
  { await at('event', 'hit', 2); const v = await ev(() => { const E = window.CG_DATA.events[window.__cg.st.step.key]; return { a: E.planet.name, b: E.name, same: T_.q('#nowGoal').innerText.includes(E.planet.name) && T_.q('#pbody h3').innerText.includes(E.planet.name), other: E.name !== E.planet.name && (T_.q('#nowGoal').innerText + T_.q('#pbody').innerText).includes(E.name) }; }); say(30, v.same && !v.other, `one event has one name (${v.a}${v.other ? ', also ' + v.b : ''})`); }
  say(0, !errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`); await pg.context().close();
}
(async () => {
  const b = await H.launch();
  try { for (const [w, h] of [[390, 844], [1280, 800]]) await run(b, w, h).catch(e => ok(0, false, `${w}x${h}: stopped: ${e.stack.split('\n').slice(0, 3).join(' ')}`)); } finally { await b.close(); }
  console.log(fails.length ? `FAIL: ${fails.length} check(s), faults ${[...new Set(fails)].join(', ')}` : 'ok'); process.exit(fails.length ? 1 : 0);
})();
