// node tests/regress-loose-ends.js [shots dir]: the smaller faults a first-time player and a picture judge reported on
// 2026-12-25, each with the words they used. It serves the game itself (GAME=<folder> checks another copy).
//  engine  survey  "predators stopped ... (fences, traps, ...)" must count a predator caught in a trap
//          price   "Eggs down to $7" when they had been $7
//          one     "need 1 seasons selling"
//  phone (390x844)
//   pack     "'Pack the crate' has no button"
//   header   "The fair result showed the next season's header, then the game went back"
//   night    "The night message box sits on top of the bottom of the farm"
//   card     "The season report ... runs off the bottom with no sign that there is more"
//   edge     "Put a fence or trap between the south road and what it would reach. The run stands on the road square
//            itself: there is no square between"; "warn when I build a run on an edge square"
//   dirt     "Tonight: about −1 (minus one what?)"
//   stale    "Time with the birds: 1 of 3 visits left, ticked, when I had none left"; "Beside coop A. on coop A
//            itself"; "Sign up buttons after I had signed my two"; "✓ Saved lies over the cash"
//   chips    "Cold snap was off the edge ... Its card says only: What stops it: pay for bedding in every coop"
//   clip     "Text clipped with … in the places that matter most"
//   toast    "The dark green pop-up message covers what is under it"
//   todo     "With the to-do list open the farm shrinks to a 90-pixel sliver and the list itself is cut"
//   wall     "The fox card has two long grey paragraphs under the part you need"
//   marks    "the entry marks ... sit on top of the edge label, so EAST HEDGE reads ST HED; the 3 OPEN badge text is
//            about 8 pixels high"
//   menu     "two buttons hold two columns of text side by side ... Sound: on is a narrow stub"
//   dot      "every egg has a red dot whose meaning is not shown"
//   slider   "The weight slider is the browser's stock blue"
//   setup    "The three length buttons wrap to Short · 2 / years / about 20 min"
//   start    "The start screen leaves the bottom half blank"
//   end      "New game is at the very bottom of 2.8 screens, and contracts is the only lower-case line"
//  computer (1280x800)
//   fit      "The farm does not fit in the window"
//   wide     "the market's text runs the full 1050-pixel width"; "badges float a long way from the tab names"
'use strict';
const pw = require('./pw'), { serve } = require('./serve'), load = require('./load');
const SHOTS = process.argv[2]; let fails = 0, n = 0;
const ok = (k, c, m) => { n++; if (!c) { fails++; console.log('FAIL:', k + ':', m); } else if (process.env.VERBOSE) console.log('ok:', k); };

// ---- the engine
{
  const { CM, Bot } = load();
  let st = CM.newGame(77, { years: 2, farms: 3 });
  const key = Object.keys(CM.CONTRACTS).find(k => CM.CONTRACTS[k].req.some(r => r.k === 'stopped')), i = CM.CONTRACTS[key].req.findIndex(r => r.k === 'stopped');
  const F = st.farms[0], c = { k: key, due: 3, sign: [0], base: { 0: { lost: F.stats.lost, cx: 0, stop: F.stats.stopped, caught: F.stats.caught } } }, v0 = CM.ctrScore(st, F, c).vals[i];
  F.stats.caught += 2; const v1 = CM.ctrScore(st, F, c).vals[i];
  ok('survey', /trap/.test(CM.CONTRACTS[key].req[i].n) && v1 - v0 === 2, `"${CM.CONTRACTS[key].req[i].n}": two predators caught in traps counted as ${v1 - v0}`);
  let bad = [], one = [];
  for (let g = 0; g < 12; g++) {
    let s = CM.newGame(900 + g, { years: 3, farms: 4 }), k = 0, t = -1, was = 0, seen = 0;
    while (!s.over && k++ < 6000) {
      if (s.t !== t) {
        t = s.t; const now = CM.eggPrice(s);
        for (const e of s.ev.slice(seen)) { const m = /eggs (up|down) to \$(\d+)/.exec(e.txt || ''); if (m && was && ((m[1] === 'down') !== (+m[2] < was) || +m[2] === was)) bad.push(`was $${was}: "${m[0]}"`); }
        seen = s.ev.length; was = now;
      }
      const p = CM.actor(s);
      if (p === 0) for (const r of CM.reminders(s, s.farms[0])) if (/\b1 (seasons|predators|chicks|dozens|birds|squares|hens)\b/.test(r.txt)) one.push(r.txt);
      s = CM.apply(s, p, Bot.act(s, p));
    }
  }
  ok('price', !bad.length, `${bad.length} price lines disagree with the price, e.g. ${bad[0]}`);
  const C2 = CM.ctrShort && Object.keys(CM.CONTRACTS).map(k => CM.CONTRACTS[k].req.filter(r => r.max == null).map(r => r.s)).flat();
  void C2; ok('one', !one.length, `${one.length} to-do lines, e.g. "${one[0]}"`);
}

const box = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, vis: !!(e.offsetParent || getComputedStyle(e).position === 'fixed') && r.width > 0 && !e.hidden }; }, sel);
const meet = (a, b) => !!a && !!b && a.vis !== false && b.vis !== false && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
// bots play every seat until it is my turn in season t
const jump = (pg, t) => pg.evaluate(t => { let st = CM_UI.S.st, n = 0; while (!st.over && n++ < 20000 && !(st.t >= t && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); } CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.closeSheet(); CM_UI.render(); return st.t; }, t);
const clipped = (pg, sel) => pg.$$eval(sel, es => es.filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.textContent.trim().slice(0, 50)));

(async () => {
  const br = await pw.launch(); if (!br) { console.log('(no browser)'); process.exit(fails ? 1 : 0); }
  const srv = await serve(), errs = [];
  const shot = async (pg, nm) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/loose-${nm}.png` }); };
  try {
    // ---------- the start and setup screens
    let pg = await pw.page(br, 390, 844, true, errs);
    await pg.goto(srv.url); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); }); await pg.reload(); await pg.waitForTimeout(200);
    const last = await pg.evaluate(() => { const k = [...document.querySelectorAll('#title .wrap > *')].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0); return k[k.length - 1].getBoundingClientRect().bottom / innerHeight; });
    ok('start', last >= 0.7, `the start screen's last line ends ${Math.round(last * 100)}% down the screen`); await shot(pg, 'start');
    await pg.tap('[data-a="setup"]'); await pg.waitForTimeout(120);
    const seg = await pg.$$eval('[data-k="years"]:not([data-v="0"])', es => es.map(e => ({ t: e.querySelector('b').textContent, bh: e.querySelector('b').getBoundingClientRect().height, sh: e.querySelector('small').getBoundingClientRect().height })));
    ok('setup', seg.length === 3 && seg.every(x => x.bh < 26 && x.sh < 20 && !/·/.test(x.t)), `length buttons: ${JSON.stringify(seg)}`); await shot(pg, 'setup');
    await pg.tap('[data-a="begin"]'); await pg.waitForTimeout(200); await pw.toMyTurn(pg);

    // ---------- a first turn
    ok('clip', !(await clipped(pg, '.todohead .tt b, .tchip span, .advice span')).length, `cut short on the lot: ${(await clipped(pg, '.todohead .tt b, .tchip span, .advice span')).join(' | ')}`);
    const coop = await pg.evaluate(() => CM.homes(CM_UI.S.st.farms[0])[0].key);
    await pg.evaluate(k => CM_UI.tileSheet(k), coop); await pg.waitForTimeout(120);
    const cs = await pw.text(pg, '#sheet');
    ok('dirt', /dirtier every night: about [\d.]+ of 5 tonight/.test(cs) && !/Tonight: about −/.test(cs), `the coop card: ${(cs.match(/[^.\n]*(onight|dirt)[^.\n]*\./) || ['no line about tonight'])[0]}`);
    ok('stale', !/^\s*Beside coop A/m.test(await pw.text(pg, '#sheet .hint')), `coop A's own card starts: ${(await pw.text(pg, '#sheet .hint')).slice(0, 40)}`);
    await pg.evaluate(() => CM_UI.closeSheet());
    // the to-do list, open
    const lot0 = await box(pg, '.lotbox svg'); await pg.tap('[data-a="todoOpen"]'); await pg.waitForTimeout(150);
    const lot1 = await box(pg, '.lotbox svg'), tl = await box(pg, '.todolist'), eb = await box(pg, '#endbar');
    ok('todo', Math.abs(lot1.h - lot0.h) < 3 && Math.abs(lot1.y - lot0.y) < 3 && tl.b <= eb.y + 1, `open, the lot went from ${Math.round(lot0.h)} px at ${Math.round(lot0.y)} to ${Math.round(lot1.h)} px at ${Math.round(lot1.y)}; the list ends at ${Math.round(tl.b)}, the button starts at ${Math.round(eb.y)}`); await shot(pg, 'todo');
    // all three visits made: the ticked line
    await pw.stage(pg, (st, F, CM) => { F.pets = CM.PETS; }); await pg.waitForTimeout(80);
    const tick = await pg.$$eval('.todolist .tdi.done', es => es.map(e => e.textContent));
    ok('stale', tick.some(t => /Time with the birds/.test(t)) && !tick.some(t => /\d of \d visits left/.test(t)), `ticked lines: ${tick.join(' | ') || 'none'}`);
    await pg.tap('[data-a="todoOpen"]'); await pw.stage(pg, (st, F) => { F.pets = 0; });
    // a pop-up message
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; for (let r = 2; r < F.H - 1; r++) for (let c = 1; c < CM.W - 1; c++) if (!F.lot[r + ',' + c] && !CM.check(CM_UI.S.st, 0, { t: 'build', k: 'fence', at: r + ',' + c })) return CM_UI.act({ t: 'build', k: 'fence', at: r + ',' + c }, true); }); await pg.waitForTimeout(250);
    const toast = await box(pg, '#toasts .toast'), top = await box(pg, '#top'), sub = await box(pg, '#sub');
    ok('toast', !!toast && !meet(toast, top) && !meet(toast, sub) && !meet(toast, eb), `the message is at ${toast && Math.round(toast.y)} to ${toast && Math.round(toast.b)}; the top block ends at ${Math.round(sub.b)}, the button starts at ${Math.round(eb.y)}`); await shot(pg, 'toast');
    const tk = await box(pg, '#gsTick');
    ok('stale', !tk || !meet(tk, top), `"Saved" is at ${tk && Math.round(tk.y)}, over the header (ends ${Math.round(top.b)})`);
    // the menu
    await pg.waitForTimeout(600); await pg.tap('[data-a="menu"]'); await pg.waitForTimeout(150);
    const menu = await pg.$$eval('#sheet .col > .btn, #sheet .col > a.btn, #sheet .col .sndrow > .btn', es => es.map(e => { const r = e.getBoundingClientRect(), s = e.querySelector('small'); return { t: e.textContent.trim().slice(0, 18), w: Math.round(r.width), beside: !!s && s.getBoundingClientRect().top < r.top + 16 }; }));
    ok('menu', menu.length > 6 && menu.every(m => Math.abs(m.w - menu[0].w) < 3 && !m.beside), `buttons: ${menu.filter(m => Math.abs(m.w - menu[0].w) >= 3 || m.beside).map(m => `${m.t} (${m.w} px${m.beside ? ', note beside the label' : ''})`).join('; ')}`); await shot(pg, 'menu');
    await pg.evaluate(() => CM_UI.closeSheet());
    ok('slider', await pg.evaluate(() => { const i = document.createElement('input'); i.type = 'range'; document.body.appendChild(i); const c = getComputedStyle(i).accentColor; i.remove(); return c !== 'auto'; }), 'a slider is the stock blue (accent-color: auto)');

    // ---------- a run on the road, and a dog from the road
    await pg.evaluate(() => {
      let st = CM_UI.S.st; const [r, c] = CM.rc(CM.homes(st.farms[0])[0].key);
      for (let rr = r - 1; rr >= 0; rr--) st = CM.apply(st, 0, { t: 'build', k: 'run', at: rr + ',' + c });
      st.farms[0].cash = 200; st.farms[0].next = { type: 'stray', edge: 'road', lane: c };
      for (let i = 0; i < 12; i++) { const F = st.farms[0], th = CM.threats(st, F).find(x => x.k === 'stray'), w = CM.wayIn(st, F, th).find(m => m.res === 'open' && !F.lot[CM.laneSteps(F, 'road', m.lane)[0].k]); if (!w) break; st = CM.apply(st, 0, { t: 'build', k: 'fence', at: CM.laneSteps(F, 'road', w.lane)[0].k }); }
      CM_UI.S.st = st; CM_UI.render();
    }); await pg.waitForTimeout(150);
    const adv = await pg.evaluate(() => { const e = document.querySelector('.advice span'); return e ? e.textContent : ''; });
    ok('edge', /Stray dog|dog/i.test(adv) && !/put a fence or trap between/i.test(adv) && /nothing fits between/.test(adv), `with the run on the road square, the advice is: ${adv}`); await shot(pg, 'edge');
    ok('clip', !(await clipped(pg, '.advice span')).length, `the advice is cut short: ${adv.slice(0, 60)}`);
    const free = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; for (let c = 0; c < CM.W; c++) if (!F.lot['0,' + c]) return '0,' + c; return null; });
    if (free) { await pg.evaluate(k => CM_UI.tileSheet(k), free); await pg.waitForTimeout(100); ok('edge', /no room for a fence/.test(await pw.text(pg, '#sheet .hint')), `an empty square on the road says: ${await pw.text(pg, '#sheet .hint')}`); await pg.evaluate(() => CM_UI.closeSheet()); }
    // marks on the west woods, and the label
    await pw.stage(pg, (st, F) => { F.next = { type: 'fox', edge: 'woods', lane: 1 }; }); await pg.waitForTimeout(100);
    const mk = await pg.evaluate(() => {
      const R = e => e.getBoundingClientRect(), hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const lab = [...document.querySelectorAll('.lotbox .edge.woods text')].map(R), marks = [...document.querySelectorAll('.lotbox .lane circle')].map(R), b = document.querySelector('.lotbox .track text');
      return { lab: lab.length, marks: marks.length, under: lab.filter(l => marks.some(m => hit(l, m))).length, badge: b ? Math.round(R(b).height * 10) / 10 : 0, font: b ? +b.getAttribute('font-size') : 0 };
    });
    ok('marks', mk.lab > 0 && mk.marks >= 4 && !mk.under && mk.font >= 12, `${mk.under} of ${mk.lab} parts of the WEST WOODS label lie under a mark; the badge text is size ${mk.font}`); await shot(pg, 'marks');
    await pg.tap('.chips .tchip.now'); await pg.waitForTimeout(150);
    const wall = await pg.evaluate(() => { const s = document.querySelector('#sheet .sheetin'); return { grey: [...s.querySelectorAll('p.hint')].filter(p => p.offsetParent && !p.closest('details:not([open])')).reduce((n, p) => n + p.textContent.length, 0), more: !!s.querySelector('details') }; });
    ok('wall', wall.grey < 200 && wall.more, `the fox card shows ${wall.grey} letters of grey small print${wall.more ? '' : ' and has nothing folded away'}`); await shot(pg, 'fox-card');
    await pg.evaluate(() => CM_UI.closeSheet());

    // ---------- two contracts signed
    await pg.evaluate(() => { let st = CM_UI.S.st; for (const c of st.ctr.cs) if (!CM.check(st, 0, { t: 'sign', k: c.k })) st = CM.apply(st, 0, { t: 'sign', k: c.k }); CM_UI.S.st = st; CM_UI.U.tab = 'board'; CM_UI.render(); }); await pg.waitForTimeout(120);
    const sg = await pg.$$eval('#main [data-a="ctrSign"]', es => es.map(e => e.textContent.trim()));
    ok('stale', sg.filter(t => /Signed/.test(t)).length === 2 && !sg.some(t => /Sign up/.test(t)), `after signing two, the buttons read: ${sg.join(' | ')}`);
    ok('clip', !(await clipped(pg, '#main .ctrrow .fn')).length, `names cut short on the board: ${(await clipped(pg, '#main .ctrrow .fn')).join(' | ')}`); await shot(pg, 'board');

    // ---------- Summer: the fair
    await jump(pg, 1);
    const dot = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; const H = CM.homes(F).find(h => CM.nestN(F, h.key) > 0 || true); Chores.eggs(H.key); return !!document.querySelector('#minigame .mgcard'); });
    if (dot) {
      const st0 = await pg.$('#minigame [data-a="mgStart"]'); if (st0) { await st0.tap(); await pg.waitForTimeout(200); }
      const g = await pg.evaluate(() => ({ dots: document.querySelectorAll('#minigame .nests .fm').length, key: !!document.querySelector('#minigame .dotkey'), hint: !!document.querySelector('#minigame .mghint') }));
      ok('dot', g.hint || !g.dots || g.key, `${g.dots} eggs carry a red dot and no line on the screen says what it is`); await shot(pg, 'eggs');
      await pg.evaluate(() => Chores.close()); await pg.waitForTimeout(700);
    }
    await pg.tap('#nav [data-tab="fair"]'); await pg.waitForTimeout(150);
    const pk = await pw.thumb(pg, '#main [data-a="pack"]'); await pg.waitForTimeout(150);
    ok('pack', pk.ok && await pg.evaluate(() => CM_UI.S.st.farms[0].entries.length > 0) && /Crate packed/.test(await pw.text(pg, '#main [data-a="pack"]')), pk.ok ? 'the button did not pack the crate' : 'the Fair tab has no "Pack the crate" button on screen'); await shot(pg, 'fair');
    // end Summer and watch the header, the night line and the cards
    await pg.tap('#nav [data-tab="lot"]'); await pw.stage(pg, (st, F) => { F.cash = 300; });   // the bills must not stop the season
    const went = await pg.evaluate(() => { localStorage.setItem('cm.fast', 'false'); return CM_UI.act({ t: 'end', skip: [] }); }); ok('header', went, 'Summer would not end');
    const t0 = Date.now(); let wrong = [], over = 0, cards = 0, offBtn = 0, fallCard = false;
    while (Date.now() - t0 < 100000) {
      const v = await pg.evaluate(() => { const b = document.getElementById('big'), n = document.getElementById('news'), l = document.querySelector('.lotbox svg'), R = e => e.getBoundingClientRect();
        const hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2;
        return { season: document.querySelector('#top .season b').textContent.trim(), big: b.hidden ? '' : b.innerText.slice(0, 200), over: !n.hidden && R(n).height > 0 && l && b.hidden ? R(n).bottom > R(l).top + 2 : false, mine: CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && b.hidden && n.hidden }; });
      if (process.env.VERBOSE) console.log(JSON.stringify(v));
      if (v.over) over++;
      const morning = /Fall/.test(v.big.split('\n').slice(0, 3).join(' ')) && /Year 1|morning|Fall,/i.test(v.big);
      if (v.big && !morning && v.season !== 'Summer') wrong.push(`${v.season} over "${v.big.split('\n')[0].slice(0, 40)}"`);
      if (!v.big && !v.mine && v.season !== 'Summer') wrong.push(`${v.season} during the night`);
      if (v.big) { const nx = await pw.seen(pg, '#big [data-a="next"]'); if (nx.there) { cards++; if (!nx.on) offBtn++; if (morning) { fallCard = true; await shot(pg, 'fall-card'); } await pg.tap('#big [data-a="next"]').catch(() => {}); } }
      if (v.mine || fallCard) break;
      await pg.waitForTimeout(200);
    }
    await pg.evaluate(() => localStorage.setItem('cm.fast', 'true'));
    ok('header', cards > 0 && !wrong.length, `${cards} cards; the header read: ${[...new Set(wrong)].slice(0, 3).join('; ')}`);
    ok('night', !over, `the night line was not in the strip above the lot in ${over} looks (a taller lot lies under it there)`);
    ok('card', cards > 0 && !offBtn, `on ${offBtn} of ${cards} cards the button to go on was off the screen`);
    await pw.toMyTurn(pg);

    // ---------- Winter: the cold snap
    await jump(pg, 3);
    const chips = await pg.$$eval('.chips .tchip', es => es.map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), in: r.left >= 0 && r.right <= innerWidth + 1 }; })), cb = await box(pg, '.chips');
    ok('chips', chips.some(c => /Cold snap/.test(c.t)) && chips.every(c => c.in) && cb.h <= 96, `${chips.filter(c => !c.in).length} of ${chips.length} warnings are off the edge; the row is ${Math.round(cb.h)} px tall: ${chips.map(c => c.t).join(' | ')}`); await shot(pg, 'winter');
    await pg.evaluate(() => [...document.querySelectorAll('.chips .tchip')].find(e => /Cold snap/.test(e.textContent)).click()); await pg.waitForTimeout(150);
    ok('chips', /die/.test(await pw.text(pg, '#sheet')) && /bills/.test(await pw.text(pg, '#sheet')), `the cold snap card: ${(await pw.text(pg, '#sheet')).replace(/\s+/g, ' ').slice(0, 160)}`);
    await pg.evaluate(() => CM_UI.closeSheet());

    // ---------- the end
    await pg.evaluate(() => { let st = CM_UI.S.st, n = 0; while (!st.over && n++ < 40000) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); } CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.skipAll(); }); await pg.waitForTimeout(400);
    const end = await pg.evaluate(() => { const bs = [...document.querySelectorAll('#title [data-a="setup"]')].map(e => e.getBoundingClientRect().top + document.querySelector('#title').scrollTop); const books = [...document.querySelectorAll('#title .card')].find(c => /Your books/.test(c.textContent)); return { n: bs.length, first: bs.length ? bs[0] / innerHeight : 99, low: books ? [...books.querySelectorAll('.fin span')].map(e => e.textContent).filter(t => /^[a-z]/.test(t)) : ['no books'] }; });
    ok('end', end.n >= 1 && end.first < 1.6 && !end.low.length, `the first "New game" is ${Math.round(end.first * 10) / 10} screens down; lower-case lines in the books: ${end.low.join(', ') || 'none'}`); await shot(pg, 'end');
    await pg.context().close();

    // ---------- on a computer
    pg = await pw.page(br, 1280, 800, false, errs); await pw.newFarm(pg, srv.url);
    const svg = await box(pg, '.lotbox svg'), main = await box(pg, '#main'), bar = await box(pg, '#endbar');
    ok('fit', svg.y >= main.y - 1 && svg.b <= bar.y + 1, `the lot runs from ${Math.round(svg.y)} to ${Math.round(svg.b)}; its window from ${Math.round(main.y)} to ${Math.round(bar.y)}`); await shot(pg, 'desktop');
    await pw.stage(pg, (st, F) => { F.next = { type: 'fox', edge: 'field', lane: 1 }; }); await pg.waitForTimeout(200);   // let the new picture settle
    const svg2 = await box(pg, '.lotbox svg'), main2 = await box(pg, '#main'); ok('fit', svg2.b <= bar.y + 1 && svg2.y >= main2.y - 1, `with a fox from the field the lot runs from ${Math.round(svg2.y)} to ${Math.round(svg2.b)}; its window from ${Math.round(main2.y)} to ${Math.round(bar.y)}`);
    const bd = await pg.$$eval('#nav .badge', es => es.map(e => { const b = e.getBoundingClientRect(), i = e.parentElement.querySelector('span').getBoundingClientRect(); return Math.round(b.left - i.right); }));
    ok('wide', bd.length > 0 && bd.every(d => d < 24), `a tab's badge is ${bd.join(', ')} px from its picture`);
    await pg.click('#nav [data-tab="market"]'); await pg.waitForTimeout(100); await pg.click('[data-a="go"]'); await pg.waitForTimeout(200);
    const wide = await pg.$$eval('#main p, #main small', es => Math.max(0, ...es.filter(e => e.offsetParent).map(e => e.getBoundingClientRect().width)));
    ok('wide', wide <= 720, `market text runs ${Math.round(wide)} px wide`); await shot(pg, 'desktop-market');
    ok('errors', !errs.length, errs.join('; '));
  } finally { await br.close(); srv.close(); }
  console.log(`${n} checks`); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL: the test broke:', e.message.split('\n')[0]); process.exit(1); });
