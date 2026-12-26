// node tests/regress-round-three.js [shots dir]: what a first-time player (a whole Short game on a phone, then two
// seasons on a computer) and a third look at the pictures found on 2026-12-26, in their words. It serves the game
// itself (GAME=<folder> checks another copy).
//   A danger  "Tonight's predator is hidden in a busy season ... chips say Cold snap and Feed, the to-do bar says
//             Collect eggs, the hint says Feed"; "The first turn no longer says how to stop the animal"; "Make one
//             line at the top always say the most dangerous thing tonight and what to do about it"
//   B eggs    "Driving to market broke 14 of my eggs and nobody told me ... the eggs wait in the nests, or it asks me"
//   C snake   "The snake alarm was red when it could eat nothing ... put eats eggs and chicks only at the top of its card"
//   D last    "I never heard whether I won my last contract"; "The game gives me chores after the game has ended"
//   E old     "four buttons, none with what it does to my worth ... up for sale when the market said the other farms
//             want no birds ... The to-do kept telling me to decide about her after I had"
//   F fair    "Names and numbers print over each other on the Fair tab"; "I won a tie and don't know why"
//   G wide    "On the computer the to-do is squeezed into a strip"; "the story runs down a strip two or three words
//             wide beside Skip the night"; the side panel "cut through the middle of a line with an empty band beneath"
//   H small   "The farm is too small to tap well on the small phone later on ... about 230 wide"
//   I words   "eggs held at $6 a dozen (farms sold 31 dozen, the town usually buys about 12)"; "say on the market
//             page, before the trip: Room for 0 birds"; "on the buy button: +1 bag tonight"; "Hover" on a phone
//   J todo    "egg collecting is one line per coop, broody hens one each, plus Almost: milestones that look like jobs
//             ... must do tonight first"
'use strict';
const pw = require('./pw'), { serve } = require('./serve'), { CM, Bot } = require('./load')();
const SHOTS = process.argv[2]; let fails = 0, n = 0;
const ok = (k, c, m) => { n++; if (!c) { fails++; console.log('FAIL:', k + ':', m); } else if (process.env.VERBOSE) console.log('ok:', k + ':', m); };
const shot = (pg, name) => SHOTS ? pg.screenshot({ path: `${SHOTS}/${name}.png` }) : null;
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------------ the rules' own words (no browser)
(function words() {
  // C: a snake with no eggs and no chicks to take has no way in that is "open"
  let st = CM.newGame(5, {}); const F = st.farms[0];
  F.next = { type: 'snake', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; F.eggs = { p: 0, f: [], c: {} }; F.nest = {};
  for (const b of F.birds) { b.sit = 0; b.br = 0; }
  const th = () => CM.threats(st, F).find(x => x.k === 'snake'), open = () => CM.wayIn(st, F, th()).filter(m => m.res === 'open').length;
  ok('snake', open() === 0 && !CM.reminders(st, F).some(r => /^pred:snake/.test(r.id)), `no eggs and no chicks: ${open()} ways in are open; to-do: ${CM.reminders(st, F).filter(r => /^pred/.test(r.id)).map(r => r.txt).join(' / ') || 'none'}`);
  F.eggs.p = 12;
  ok('snake', open() > 0 && CM.reminders(st, F).some(r => /^pred:snake/.test(r.id)), `with 12 eggs in the basket ${open()} ways in are open again`);
  // and the night agrees with the picture: no eggs, no chicks, nothing taken
  F.eggs.p = 0; F.next.lane = null;
  { let s2 = JSON.parse(JSON.stringify(st)); const birds = s2.farms[0].birds.length; s2 = CM.apply(s2, 0, { t: 'end', skip: [] }); let g = 0; while (!s2.over && CM.actor(s2) !== 0 && g++ < 5000) { const p = CM.actor(s2); s2 = CM.apply(s2, p, Bot.act(s2, p)); }
    const e = s2.ev.filter(x => x.k === 'pred' && x.f === 0 && x.pred === 'snake').pop();
    ok('snake', e && e.res === 'nothing' && s2.farms[0].birds.length === birds, `the night: ${e ? e.txt : 'no snake came'}`); }

  // J: one line for all the eggs, one for all the broody hens; tonight's dangers and the feed before them
  st = CM.newGame(7, {}); const G = st.farms[0], A = CM.homes(G)[0].key;
  st = CM.apply(st, 0, { t: 'build', k: 'coop', at: Object.keys(Array.from({ length: 36 })).map(i => CM.key ? CM.key(Math.floor(i / 6), i % 6) : null).find(k => k && !st.farms[0].lot[k] && !CM.check(st, 0, { t: 'build', k: 'coop', at: k })) });
  const H = st.farms[0], hs = CM.homes(H), hens = H.birds.filter(b => b.s === 'h');
  ok('todo', hs.length === 2, `a second coop was built for the check (${hs.length} coops)`);
  H.nest = {}; hs.forEach((h, i) => { H.nest[h.key] = [{ id: hens[i].id, nm: hens[i].nm, b: hens[i].b, n: 30 + i }]; });
  hens[0].br = 1; hens[1].br = 1; hens[0].sit = 0; hens[1].sit = 0; H.feed = 0;
  H.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 };
  const R = CM.reminders(st, H), eg = R.filter(r => /^Collect eggs/.test(r.txt)), br = R.filter(r => /broody/.test(r.txt));
  ok('todo', eg.length === 1 && /2 coops, 61\)/.test(eg[0].txt), `${eg.length} egg line(s) for 2 coops: ${eg.map(r => r.txt).join(' / ')}`);
  ok('todo', br.length === 1 && br[0].txt.indexOf(hens[0].nm) >= 0 && br[0].txt.indexOf(hens[1].nm) >= 0, `${br.length} broody line(s) for 2 broody hens: ${br.map(r => r.txt).join(' / ')}`);
  const at = re => R.findIndex(r => re.test(r.id));
  ok('todo', at(/^pred:/) === 0 && at(/^feed$/) === 1 && at(/^eggs:/) === 2, `the order starts ${R.slice(0, 4).map(r => r.id).join(', ')} (the animal, the feed, the eggs)`);
  // E: a hen who has stopped laying is asked about until the player decides; for sale is a decision
  const old = hens[2]; old.a = CM.OLD + 1; old.pet = 0; old.fs = 0;
  ok('old', CM.reminders(st, H).some(r => r.id === 'old:' + old.id), `the to-do asks about ${old.nm}, who stopped laying`);
  const s3 = CM.apply(st, 0, { t: 'mark', ids: [old.id], on: true });
  ok('old', !CM.reminders(s3, s3.farms[0]).some(r => r.id === 'old:' + old.id), `once she is up for sale the to-do stops asking: ${CM.reminders(s3, s3.farms[0]).filter(r => /^old/.test(r.id)).map(r => r.txt).join(' / ') || 'no line'}`);

  // I (L5): a morning line that says the egg price held says why it held
  let held = [], seen = 0;
  for (let g = 0; g < 40 && held.length < 3; g++) {
    let s = CM.newGame(900 + g, { allBots: true, years: 2, farms: 4 }), k = 0;
    while (!s.over && k++ < 30000) { const p = CM.actor(s); s = CM.apply(s, p, Bot.act(s, p)); }
    for (const e of s.ev) if (e.k === 'prices') { seen++; const m = /eggs held at[^;]*/.exec(e.txt); if (m) held.push(m[0]); }
  }
  ok('price', held.length > 0, `${seen} price lines read, ${held.length} say the egg price held`);
  ok('price', held.every(t => /usually \$\d+ (dearer|cheaper), but/.test(t)), `a held price says what pushed each way: "${held[0] || ''}"`);
})();

// ------------------------------------------------------------------ the screen
const sizeOf = pg => pg.evaluate(() => {
  const q = s => document.querySelector(s), r = e => e.getBoundingClientRect();
  const svg = q('.lotbox svg'), b = r(svg), vb = svg.viewBox.baseVal, F = CM_UI.S.st.farms[0], st = CM_UI.S.st;
  // tonight's animal with the most ways in open
  let worst = '', most = 0; for (const th of CM.threats(st, F)) { const P = CM.PRED[th.k]; if (th.when !== 'tonight' || !P || !P.ground || th.edge == null) continue; const o = CM.wayIn(st, F, th).filter(m => m.res === 'open' && !m.guard).length; if (o > most) { most = o; worst = P.n; } }
  const line = q('#sub .advice'), sp = line && line.querySelector('span'), lr = line && r(line), first = q('#sub').firstElementChild;
  const chip = q('#sub .chips .tchip'), bar = q('#sub .todohead .tt b'), note = q('#sub .gnote');
  const vis = e => !!e && e.offsetParent !== null && r(e).height > 0;
  return { worst, most, w: Math.round(Math.min(b.width, b.height * vb.width / vb.height)),
    line: vis(line) ? line.innerText.trim() : '', lineFirst: !!line && first === line, lineOn: !!lr && lr.top >= 0 && lr.bottom <= innerHeight && lr.left >= 0 && lr.right <= innerWidth + 1,
    lineCut: !!sp && (sp.scrollHeight > sp.clientHeight + 1 || sp.scrollWidth > sp.clientWidth + 1),
    chip: chip ? chip.innerText.replace(/\s+/g, ' ').trim() : '', bar: vis(bar) ? bar.innerText.trim() : '', barCut: vis(bar) && (bar.scrollHeight > bar.clientHeight + 1 || bar.scrollWidth > bar.clientWidth + 1),
    barW: vis(bar) ? Math.round(r(q('#sub .todohead')).width) : 0, subW: Math.round(r(q('#sub')).width), note: vis(note) ? note.innerText.trim().slice(0, 40) : '', scroll: q('#main').scrollHeight > q('#main').clientHeight + 1 };
});
const FIX = /\b(lock|fence|trap|netting|night watch|kennel)\b/i;
const firstGame = async (pg, url) => {
  await pg.goto(url); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload(); await pg.waitForTimeout(200);
  await pg.click('[data-a="setup"]'); await pg.waitForTimeout(150); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(300); await pw.toMyTurn(pg); await pg.waitForTimeout(300);
};
// the busiest turn the third look saw: Winter, the back strip bought, three coops with eggs in the nest boxes, a
// possum with ways in open from the east hedge, a cold snap and the feed short
const BUSY = (st, F, CM) => {
  st.t = 3; F.cash = 400; F.feed = 0;
  const free = () => { for (let r = 0; r < F.H; r++) for (let c = 0; c < CM.W; c++) { const k = r + ',' + c; if (!F.lot[k] && !CM.check(st, 0, { t: 'build', k: 'coop', at: k })) return k; } };
  let s = st; for (let i = 0; i < 2; i++) { const k = free(); if (k) { s = CM.apply(s, 0, { t: 'build', k: 'coop', at: k }); Object.assign(st, s); F = st.farms[0]; } }
  if (!F.strip) { F.strip = true; F.H += CM.STRIP_ROWS || 2; }
  const hens = F.birds.filter(b => b.s === 'h'); F.nest = {};
  CM.homes(F).forEach((H, i) => { const h = hens[i % hens.length]; F.nest[H.key] = [{ id: h.id, nm: h.nm, b: h.b, n: 30 + i }]; });
  hens.slice(0, 3).forEach(b => { b.br = 1; b.sit = 0; });
  F.stats.eggs = 99; if (F.ms) delete F.ms.eggs100;
  F.next = { type: 'possum', edge: 'hedge', roll: 3, col: 2, lo: 2, hi: 3 }; F.cash = 60;
};

(async () => {
  const br = await pw.launch(), srv = await serve(), errs = [];
  try {
    for (const [w, h, mobile] of [[393, 672, true], [390, 844, true], [1280, 800, false]]) {
      const t = `${w}x${h}`, pg = await pw.page(br, w, h, mobile, errs), tap = s => mobile ? pg.tap(s) : pg.click(s);
      // ---------------- A: the first turn of a first game, the fox the game starts with
      await firstGame(pg, srv.url);
      await pw.stage(pg, (st, F) => { F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; }); await pg.waitForTimeout(250);
      let a = await sizeOf(pg); await shot(pg, `first-${t}`);
      ok('danger', !!a.worst, `${t}, first turn: an animal comes tonight with ways in open (${a.worst || 'none'}, ${a.most})`);
      ok('danger', a.lineFirst && a.line.indexOf(a.worst + ' tonight') >= 0 && FIX.test(a.line), `${t}, first turn: the top line names ${a.worst} and how to stop it: "${a.line}"${a.note ? ` (a tip shows: "${a.note}")` : ''}`);
      ok('danger', a.lineOn && !a.lineCut, `${t}, first turn: that line is on the screen and whole (cut: ${a.lineCut})`);
      // ---------------- A, H, J: the busiest turn
      for (let i = 0; i < 8 && await pg.$('.gnote [data-a="guideOk"]'); i++) { await tap('.gnote [data-a="guideOk"]'); await pg.waitForTimeout(120); }
      await pw.stage(pg, BUSY); await pg.waitForTimeout(250);
      for (let i = 0; i < 8 && await pg.$('.gnote [data-a="guideOk"]'); i++) { await tap('.gnote [data-a="guideOk"]'); await pg.waitForTimeout(120); }   // Winter's tips, read
      a = await sizeOf(pg); await shot(pg, `busy-${t}`);
      ok('danger', a.worst === 'Possum' && a.lineFirst && a.line.indexOf('Possum tonight') >= 0 && FIX.test(a.line), `${t}, busy turn: the top line names the possum and what to do: "${a.line}"`);
      ok('danger', a.lineOn && !a.lineCut, `${t}, busy turn: that line is on the screen and whole`);
      ok('danger', /Possum/.test(a.chip), `${t}, busy turn: the first chip is the possum's: "${a.chip}"`);
      ok('danger', !/Possum tonight/.test(a.bar) && !a.barCut, `${t}, busy turn: the to-do bar goes on to the next job, whole: "${a.bar}"${a.barCut ? ' (cut short)' : ''}`);
      if (mobile) ok('small', a.w >= 297, `${t}, busy turn: the farm is ${a.w} px wide (at least 297)${a.scroll ? ', and the page scrolls to the rest of it' : ''}`);
      else ok('wide', a.barW >= a.subW - 30, `${t}: the to-do box is ${a.barW} px wide in a column of ${a.subW}`);
      // the open list: the animal first, one egg line, one broody line, the milestone apart
      const bar = () => pg.evaluate(() => document.querySelector('.todohead').click());   // (a click from the page: the old game hid the bar under a tip here)
      await bar(); await pg.waitForTimeout(150); await shot(pg, `todo-${t}`);
      const L = await pg.evaluate(() => { const li = document.querySelector('.todolist'); return { rows: [...li.querySelectorAll('.tdi:not(.quick)')].map(e => ({ id: e.dataset.id, t: e.innerText.replace(/\s+/g, ' ').trim(), ms: e.classList.contains('ms') })), sep: !!li.querySelector('.tdsep'), kids: [...li.children].map(e => e.classList.contains('tdsep') ? 'SEP' : e.dataset.id || 'quick') }; });
      const jobs = L.rows.filter(r => !r.ms), eggs = jobs.filter(r => /^. ?Collect eggs/.test(r.t)), brd = jobs.filter(r => /broody/.test(r.t));
      ok('todo', jobs.length && /^pred:possum/.test(jobs[0].id), `${t}: the open list starts with "${jobs[0] && jobs[0].t}"`);
      ok('todo', eggs.length === 1 && /3 coops/.test(eggs[0].t), `${t}: ${eggs.length} egg line(s) for three coops: ${eggs.map(r => r.t).join(' / ')}`);
      ok('todo', brd.length === 1, `${t}: ${brd.length} broody line(s) for three broody hens: ${brd.map(r => r.t).join(' / ').slice(0, 120)}`);
      const msAt = L.kids.findIndex(k => /^ms:/.test(k)), sepAt = L.kids.indexOf('SEP'), lastJob = L.kids.map((k, i) => (!/^ms:|SEP|quick/.test(k) ? i : -1)).reduce((x, y) => Math.max(x, y), -1);
      ok('todo', msAt >= 0 && sepAt >= 0 && sepAt < msAt && lastJob < sepAt && !/Almost/.test(L.rows.find(r => r.ms).t), `${t}: the milestone stands apart from the jobs, under its own heading: ${L.kids.join(', ')}`);
      await bar(); await pg.waitForTimeout(100);

      // ---------------- C: a snake with nothing to eat
      await pw.stage(pg, (st, F) => { st.t = 1; F.next = { type: 'snake', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; F.eggs = { p: 0, f: [], c: {} }; F.nest = {}; F.feed = 9; for (const b of F.birds) { b.br = 0; b.sit = 0; } }); await pg.waitForTimeout(200);
      const sn = await pg.evaluate(() => ({ badge: [...document.querySelectorAll('.lotbox .track')].map(e => e.textContent.trim()).join(' | '), red: document.querySelectorAll('.lotbox [data-lane-mark="open"]').length, line: (document.querySelector('#sub .advice') || {}).innerText || '' }));
      ok('snake', sn.red === 0 && !/OPEN/.test(sn.badge) && !/Snake/.test(sn.line), `${t}: no eggs, no chicks: ${sn.red} red marks, badge "${sn.badge}", top line "${flat(sn.line).slice(0, 60)}"`);
      await pg.evaluate(() => [...document.querySelectorAll('#sub .tchip')].find(e => /Snake/.test(e.textContent)).click()); await pg.waitForTimeout(200); await shot(pg, `snake-${t}`);
      const card = flat(await pw.text(pg, '#sheet'));
      ok('snake', /eggs and chicks only/.test(card) && card.indexOf('eggs and chicks only') < card.indexOf('What stops it'), `${t}: its card says what it eats before anything else: "${card.slice(0, 150)}"`);
      await pg.evaluate(() => CM_UI.closeSheet());

      if (h === 844 || !mobile) {
        // ---------------- B: driving off with eggs in the nest boxes
        await pw.stage(pg, (st, F, CM) => { st.t = 1; F.tripped = false; F.trip = null; const k = CM.homes(F)[0].key, hn = F.birds.find(b => b.s === 'h'); F.nest = {}; F.nest[k] = [{ id: hn.id, nm: hn.nm, b: hn.b, n: 60 }]; F.eggs = { p: 24, f: [], c: {} }; }); await pg.waitForTimeout(150);
        await tap('#nav [data-tab="market"]'); await pg.waitForTimeout(200);
        const e0 = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { eggs: CM.eggTotal(F), nest: CM.nestN(F), crack: CM.crackPreview(F, CM.nestN(F), CM.COLLECT.all) }; });
        await tap('[data-a="go"]'); await pg.waitForTimeout(250); await shot(pg, `drive-${t}`);
        const e1 = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0], sh = document.querySelector('#sheet'); return { eggs: CM.eggTotal(F), nest: CM.nestN(F), trip: !!F.trip, sheet: sh && !sh.hidden ? sh.innerText.replace(/\s+/g, ' ') : '', btns: sh && !sh.hidden ? [...sh.querySelectorAll('button:not(.x)')].map(b => b.innerText.replace(/\s+/g, ' ').trim()) : [] }; });
        ok('eggs', e0.crack > 0 && !e1.trip && e1.nest === e0.nest && e1.eggs === e0.eggs, `${t}: "Drive to market" with ${e0.nest} eggs in the nests (${e0.crack} would crack): nothing is lost before the player answers (nest ${e1.nest}, on the road: ${e1.trip})`);
        ok('eggs', new RegExp(`\\b${e0.nest} eggs`).test(e1.sheet) && new RegExp(`\\b${e0.crack} (of them )?crack`).test(e1.sheet) && e1.btns.some(b => /by hand/i.test(b)) && e1.btns.some(b => /crack/.test(b)), `${t}: it asks, with the numbers and both ways: "${e1.sheet.slice(0, 170)}" [${e1.btns.join(' | ')}]`);
        if (e1.sheet) {
          await pg.evaluate(() => [...document.querySelectorAll('#sheet button')].find(b => /crack/.test(b.textContent)).click()); await pg.waitForTimeout(250);
          const e2 = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; return { eggs: CM.eggTotal(F), trip: !!F.trip }; });
          ok('eggs', e2.trip && e2.eggs === e0.eggs + e0.nest - e0.crack, `${t}: "Drive now" drives, and ${e0.crack} crack as it said (${e0.eggs} + ${e0.nest} became ${e2.eggs})`);
        } else await tap('[data-a="go"]').catch(() => {});
        // ---------------- I: +1 bag on the buy row (at the market, the feed bought to the bag)
        const bag = await pg.evaluate(() => {
          const st = CM_UI.S.st, F = st.farms[0]; F.cash = 300;
          const home = () => CM.apply(st, 0, { t: 'back' }).farms[0];
          // fill the store to exactly what tonight needs, then find a bird whose buying takes one bag more
          // (a bag feeds several birds: hens go, one at a time, until the flock stands at the edge of a bag)
          const read = () => { F.feed = CM.feedNeed(home(), st.t); F.trip.bags = 0; CM_UI.render();
          document.querySelectorAll('#main details.fold:not([open]) > summary').forEach(s => s.click());
          return [...document.querySelectorAll('#main .buyrow')].map(r => { const b = r.querySelector('button[data-a="buyBird"], button[data-a="buy"][data-n="1"]'); if (!b || b.disabled) return null; const d = b.dataset, a = d.a === 'buyBird' ? { t: 'buyBird', from: isNaN(+d.from) ? d.from : +d.from, id: +d.id } : { t: 'buy', item: d.item, breed: d.breed, n: 1 }; if (d.to) a.to = +d.to; if (CM.check(st, 0, a)) return null; const after = CM.apply(CM.apply(st, 0, a), 0, { t: 'back' }).farms[0]; return { more: CM.feedNeed(after, st.t) - F.feed, says: (r.querySelector('.bagmore') || {}).innerText || '', nm: r.innerText.replace(/\s+/g, ' ').slice(0, 30) }; }).filter(Boolean); };
          let rows = read(); for (let g = 0; g < 8 && !rows.some(r => r.more > 0); g++) { const h = F.birds.filter(b => b.s === 'h' && !b.br); if (h.length < 3) break; F.birds.splice(F.birds.indexOf(h[h.length - 1]), 1); rows = read(); }
          return { rows: rows.length, need: rows.filter(r => r.more > 0), quiet: rows.filter(r => r.more <= 0 && r.says) };
        });
        ok('words', bag.need.length > 0, `${t}: ${bag.rows} birds can be bought; ${bag.need.length} of them take a bag more than the store holds`);
        ok('words', bag.need.every(r => /\+\d+ bags? of feed tonight/.test(r.says)) && !bag.quiet.length, `${t}: each of those rows says so before the buy: "${(bag.need[0] || {}).says || ''}" (${bag.need.filter(r => !r.says).length} silent, ${bag.quiet.length} said without cause)`);
        await shot(pg, `bag-${t}`);
        if (mobile) { const hint = flat(await pw.text(pg, '#main .card.birds .hint')), hov = await pg.evaluate(() => matchMedia('(hover: hover)').matches); ok('words', hov || !/hover/i.test(hint), `${t}: on a phone (no pointer to hover with) the birds' card says: "${hint.slice(-60)}"`); }
        await pg.evaluate(() => { CM_UI.act({ t: 'back' }); CM_UI.U.tab = 'lot'; CM_UI.render(); }); await pg.waitForTimeout(200);
        // the bills name every egg that goes bad tonight
        await pw.stage(pg, (st, F) => { F.tripped = true; F.nest = {}; F.eggs = { p: 7, f: [], c: {} }; }); await tap('[data-a="end"]'); await pg.waitForTimeout(200);
        const bills = flat(await pw.text(pg, '#sheet'));
        ok('eggs', /\b7 eggs\b[^.]*go bad tonight/.test(bills), `${t}: 7 eggs left after the trip: the bills say "${(bills.match(/[^.]*go bad[^.]*\./) || ['nothing about them'])[0].trim()}"`);
        await pg.evaluate(() => CM_UI.closeSheet());
        // ---------------- I (L12): no room for a bird, said beside the Drive button
        await pw.stage(pg, (st, F, CM) => { st.t = 2; F.tripped = false; F.trip = null; let g = 0; while (CM.freeRoom(F) > 0 && g++ < 60) { st.nid++; const h = F.birds.find(b => b.s === 'h'), H = CM.homes(F).find(x => x.units < x.room); F.birds.push(Object.assign(JSON.parse(JSON.stringify(h)), { id: st.nid, nm: 'Extra' + g, h: H.key })); } });
        await tap('#nav [data-tab="market"]'); await pg.waitForTimeout(200); await shot(pg, `noroom-${t}`);
        const mk = await pg.evaluate(() => { const go = document.querySelector('#main [data-a="go"]'), e = [...document.querySelectorAll('#main p, #main li')].find(x => /Room at home for 0 more bird/.test(x.innerText)); return { room: CM.freeRoom(CM_UI.S.st.farms[0]), txt: e ? e.innerText : '', gap: e && go ? Math.round(e.getBoundingClientRect().top - go.getBoundingClientRect().bottom) : 9999 }; });
        ok('words', mk.room === 0 && mk.gap < 40 && /build/i.test(mk.txt), `${t}: with room for ${mk.room} birds, the market page says so ${mk.gap} px under "Drive to market": "${mk.txt.slice(0, 110)}"`);
        await tap('#nav [data-tab="lot"]'); await pg.waitForTimeout(150);

        // ---------------- E: a hen who has stopped laying
        const oid = await pg.evaluate(() => { const st = CM_UI.S.st, F = st.farms[0]; for (const b of F.birds.filter(x => /^Extra/.test(x.nm))) F.birds.splice(F.birds.indexOf(b), 1); const b = F.birds.find(x => x.s === 'h'); b.a = CM.OLD + 1; b.pet = 0; b.fs = 0; b.br = 0; CM_UI.S.asked = []; CM_UI.render(); return b.id; });
        await pg.evaluate(id => { const s = document.createElement('span'); s.dataset.a = 'bird'; s.dataset.id = id; document.body.appendChild(s); s.click(); s.remove(); }, oid); await pg.waitForTimeout(250); await shot(pg, `oldhen-${t}`);
        const dl = await pg.evaluate(() => { const d = document.querySelector('#sheet .dilemma'); if (!d) return null; const out = []; let cur = null; for (const e of d.children) { if (e.tagName === 'BUTTON') { cur = { b: e.innerText.replace(/\s+/g, ' ').trim(), a: e.dataset.a, says: '' }; out.push(cur); } else if (cur && e.classList.contains('tell')) cur.says += e.innerText.trim(); } return out; });
        ok('old', dl && dl.length >= 4, `${t}: her card has ${dl ? dl.length : 0} choices`);
        for (const c of dl || []) ok('old', /cash/i.test(c.says) && /worth/i.test(c.says), `${t}: "${c.b.slice(0, 40)}" says what it does to cash and worth: "${c.says}"`);
        const mark = (dl || []).find(c => c.a === 'mark');
        ok('old', mark && /nobody is buying/i.test(mark.says), `${t}: the sale button says nobody is buying: "${mark ? mark.says : ''}"`);
        await pg.evaluate(() => document.querySelector('#sheet .dilemma [data-a="mark"]').click()); await pg.waitForTimeout(200);
        await pg.evaluate(() => CM_UI.closeSheet()); await pg.waitForTimeout(100);
        const after = await pg.evaluate(id => { const b = CM_UI.S.st.farms[0].birds.find(x => x.id === id); return { fs: !!b.fs, nm: b.nm, sub: document.querySelector('#sub').innerText, todo: CM_UI.S.todo.items.filter(x => !x.done).map(x => x.txt).join(' / ') }; }, oid);
        ok('old', after.fs && after.todo.indexOf(after.nm + ' has stopped laying') < 0 && after.sub.indexOf(after.nm + ' has stopped laying') < 0, `${t}: with ${after.nm} up for sale, nothing asks about her again: ${flat(after.sub).slice(0, 110)}`);

        // ---------------- F: the Fair tab (a phone), and the tie rule
        await pw.stage(pg, st => { st.t = 1; }); await tap('#nav [data-tab="fair"]'); await pg.waitForTimeout(250); await shot(pg, `fair-${t}`);
        const fr = await pg.evaluate(() => { const bad = [], rows = [...document.querySelectorAll('#main .rv')]; for (const row of rows) { const bs = [...row.querySelectorAll('b, small, em')].filter(e => e.getBoundingClientRect().width > 0).map(e => ({ t: e.innerText.trim(), r: e.getBoundingClientRect() })); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const p = bs[i].r, q = bs[j].r; if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) bad.push(bs[i].t + ' × ' + bs[j].t); } const rr = row.getBoundingClientRect(); for (const x of bs) if (x.r.right > rr.right + 1) bad.push(x.t + ' runs out of its row'); } return { rows: rows.length, bad }; });
        ok('fair', fr.rows > 0 && !fr.bad.length, `${t}: ${fr.rows} rivals' likely entries; words over other words: ${fr.bad.slice(0, 4).join('; ') || 'none'}`);
        const tie = await pg.evaluate(() => { const rows = [{ f: 0, nm: 'Twinkle', show: 7, roll: 4, eff: 4, mini: 2, score: 13 }, { f: 1, nm: 'Ruby', show: 6, roll: 5, eff: 5, mini: 2, score: 13 }, { f: 2, nm: 'Pip', show: 5, roll: 2, eff: 2, mini: 0, score: 7 }]; return [CMFair.placingWhy(null, { rows }, rows[0]), CMFair.placingWhy(null, { rows }, rows[1]), CMFair.placingWhy(null, { rows }, rows[2])]; });
        ok('fair', /tie/i.test(tie[0]) && /show score/i.test(tie[0]) && /tie/i.test(tie[1]) && !/tie/i.test(tie[2]), `${t}: a tie says how it was decided: "${tie[0]}" / "${tie[1]}"`);
        await tap('#nav [data-tab="lot"]'); await pg.waitForTimeout(150);
      }

      if (!mobile) {
        // a fence that a fox broke, on the one way still open: the line says to mend it, not to build another
        await pw.stage(pg, (st, F, CM) => { st.t = 2; F.dens = []; F.cash = 50; const top = F.H - 1; for (let c = 0; c < CM.W; c++) if (!F.lot[top + ',' + c]) F.lot[top + ',' + c] = c === 2 ? { k: 'fence', dm: 1 } : { k: 'fence' }; F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; }); await pg.waitForTimeout(200);
        const mend = await sizeOf(pg);
        ok('danger', mend.most > 0 && /Fox tonight/.test(mend.line) && /repair the fence/.test(mend.line) && !/put a fence/.test(mend.line), `${t}: ${mend.most} way(s) in open through a broken fence: "${mend.line}"`);
        // ---------------- G: the computer's side panel runs down to the End button
        const sd = await pg.evaluate(() => { const s = document.querySelector('.side').getBoundingClientRect(), m = document.querySelector('#main').getBoundingClientRect(); return { gap: Math.round(m.bottom - s.bottom), over: document.querySelector('.side').scrollHeight > document.querySelector('.side').clientHeight + 1 }; });
        ok('wide', !sd.over || sd.gap <= 24, `${t}: the side panel ${sd.over ? 'scrolls and' : 'fits and'} ends ${sd.gap} px above the bottom of its window`);
      }

      if (h === 844 || !mobile) {
        // ---------------- D: the last night of a Short game
        await pg.evaluate(() => { localStorage.setItem('cm.toured', 'true'); });
        await pg.goto(srv.url); await pg.evaluate(() => { localStorage.setItem('cm.fast', 'true'); }); await pg.reload(); await pg.waitForTimeout(150);
        await pg.click('[data-a="setup"]'); await pg.click('[data-a="opt"][data-k="years"][data-v="2"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(150); await pw.toMyTurn(pg);
        const due = await pg.evaluate(() => {
          let st = CM_UI.S.st, g = 0;
          while ((st.t < st.end - 1 || CM.actor(st) !== 0) && !st.over && g++ < 60000) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
          const F = st.farms[0], A = CM.homes(F)[0];
          // tonight would bring next season's chores: a dirty coop, a hen who stops laying, a lock a fox bends
          F.lot[A.key].cl = 0; F.lot[A.key].ct = -9; F.cash = 200;
          const hens = F.birds.filter(b => b.s === 'h'); if (hens[0]) { hens[0].a = CM.OLD - 1; hens[0].pet = 0; }
          for (const H of CM.homes(F)) { F.lot[H.key].lock = 1; F.lot[H.key].dm = 0; }
          F.next = { type: 'raccoon', edge: 'road', roll: 3, col: 2, lo: 2, hi: 3 };
          // every contract judged tonight has the player signed up
          // (a board with nothing judged in its last Winter: its first contract is judged again tonight)
          if (st.ctr && !st.ctr.cs.some(c => !c.res && c.due === st.end - 1)) { st.ctr.cs[0].res = null; st.ctr.cs[0].due = st.end - 1; }
          const due = st.ctr ? st.ctr.cs.filter(c => !c.res && c.due === st.end - 1) : []; for (const c of due) if (c.sign.indexOf(0) < 0) c.sign.push(0);
          CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.S.todo = null; CM_UI.U.queue.length = 0; CM_UI.U.tab = 'lot'; CM_UI.render();
          return { t: st.t, end: st.end, due: due.map(c => CM.CONTRACTS[c.k].n), mine: CM.actor(st) === 0 };
        });
        ok('last', due.mine && due.t === due.end - 1 && due.due.length > 0, `${t}: the last season (${due.t + 1} of ${due.end}), with ${due.due.length} contract(s) judged tonight: ${due.due.join(', ')}`);
        await pg.evaluate(() => { const s = CM_UI.S.st; CM_UI.act({ t: 'end', skip: [] }); });
        // watch the whole night, every strip and card, as a player who taps Next does
        const said = []; let over = '', btns = [];
        for (let i = 0; i < 400; i++) {
          const v = await pg.evaluate(() => { const nw = document.querySelector('#news'), big = document.querySelector('#big'), end = !!document.querySelector('#end:not([hidden]), .endscreen, #title .final'); return { news: nw && !nw.hidden ? nw.innerText.replace(/\s+/g, ' ').trim() : '', big: big && !big.hidden ? big.innerText.replace(/\s+/g, ' ').trim() : '', btns: big && !big.hidden ? [...big.querySelectorAll('button')].map(b => b.innerText.trim()) : [], over: CM_UI.S.st.over, q: CM_UI.U.queue.length, ended: !!document.querySelector('[data-a="again"], [data-a="title"]') && (!big || big.hidden) && (!nw || nw.hidden) }; });
          if (v.news && said.indexOf(v.news) < 0) said.push(v.news);
          if (v.big && said.indexOf(v.big) < 0) { said.push(v.big); if (/last season is over/i.test(v.big)) { over = v.big; btns = v.btns; await shot(pg, `over-${t}`); } }
          if (over && !v.big) break;
          if (v.big) { await pg.evaluate(() => { const b = document.querySelector('#big [data-a="next"]'); if (b) b.click(); }); await pg.waitForTimeout(80); continue; }
          if (v.news) { await pg.evaluate(() => { CM_UI.U.animating = false; }); await pg.evaluate(() => { const e = document.createElement('span'); e.dataset.a = 'next'; document.body.appendChild(e); e.click(); e.remove(); }); await pg.waitForTimeout(60); continue; }
          await pg.waitForTimeout(80);
        }
        const all = said.join(' ¶ ');
        ok('last', !!over, `${t}: the night ran to "The last season is over" (${said.length} messages)`);
        const NEXT = /repair it \(\$|Repair it \(\$|Reset the trap|Tap the coop|is dirty now|Keep her as a pet|Lower the price|next season|Skip to my turn/;
        ok('last', !NEXT.test(all), `${t}: nothing about a season that will not come: ${(all.match(new RegExp('[^.¶]*(' + NEXT.source + ')[^.¶]*', 'g')) || ['nothing']).slice(0, 3).join(' ¶ ')}`);
        ok('last', due.due.every(nm => over.indexOf(nm) >= 0) && /You\b/.test(over), `${t}: the last card names every contract judged tonight (${due.due.join(', ')}), with the player's result: "${over.slice(0, 200)}"`);
        ok('last', btns.length === 1 && /won|end|final/i.test(btns[0]), `${t}: one button on it: ${btns.join(' | ')}`);
      }
      if (!mobile) {
        // ---------------- G: the night's message on a computer: the words have the width, the button is under them
        await pw.newFarm(pg, srv.url);
        await pg.evaluate(() => { localStorage.setItem('cm.fast', 'false'); const s = CM_UI.S.st; CM_UI.act({ t: 'end', skip: [] }); });
        let nb = null; for (let i = 0; i < 60 && !nb; i++) { await pg.waitForTimeout(100); nb = await pg.evaluate(() => { const nw = document.querySelector('#news'); if (!nw || nw.hidden || !document.body.classList.contains('night')) return null; const sp = nw.querySelector('.nb'), b = nw.querySelector('button'); if (!sp || !b) return null; const a = sp.getBoundingClientRect(), c = b.getBoundingClientRect(); return { w: Math.round(a.width), under: c.top >= a.bottom - 2, txt: sp.innerText.slice(0, 50) }; }); }
        await shot(pg, `night-${t}`);
        ok('wide', nb && nb.w >= 240 && nb.under, `${t}: the night's message is ${nb ? nb.w : 0} px wide, with its button ${nb && nb.under ? 'under' : 'beside'} it: "${nb ? nb.txt : 'no message seen'}"`);
        await pg.evaluate(() => CM_UI.skipAll());
      }
      await pg.close();
    }
  } catch (e) { fails++; console.log('FAIL: the check itself stopped:', e.stack || e.message); } finally { await br.close(); srv.close(); }
  ok('errors', !errs.length, `page errors: ${errs.join(' | ') || 'none'}`);
  console.log(fails ? `regress-round-three: ${fails} of ${n} FAILED` : `regress-round-three: ${n} checks passed`);
  process.exit(fails ? 1 : 0);
})();
