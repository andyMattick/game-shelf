// node tests/regress-looks-two.js [shots dir]: what a second judge of the pictures found on 2026-12-26, in their words.
// It serves the game itself (GAME=<folder> checks another copy).
//   toast   "Pop-up message covers the thing you need ... hides the To pay total completely ... lies over a nest box
//           during a timed job"; "The Milestone! message is seen on four or five pictures in a row"
//   setup   "Start button off the screen on the small phone"
//   fair    "a blue 1st and a red 2nd ribbon above No ribbons for you this year"
//   build   "Worth $141 -> $126. You go 1st -> 4th ... nothing said about what the coop earns later"
//   words   "1 back strip and 6 empty strip squares are never explained; What is this? only repeats them"
//   bill    "Clean-out crew, coop A $3 is ticked already, though the coop card offers the same job free"
//   farm    "The farm is squeezed on the first turn ... the farm was about 370 wide on the old first turn";
//           "only about 260 pixels of farm show, with the north field and south road cut off";
//           "The same danger three times: chip, to-do bar and four-line red hint"
//   labels  "3 OPEN, EAST HEDGE, WEST WOODS ... are too small to read comfortably"
//   wide    "Farm small on the computer ... about 395 wide in a 1100 wide page, with about 200 empty each side"
// ("A bad result dressed as a good one", the poor cleaning under a green title, is in tests/regress-chore-taps.js,
// which already plays a poor cleaning.)
'use strict';
const pw = require('./pw'), { serve } = require('./serve');
const SHOTS = process.argv[2]; let fails = 0, n = 0;
const ok = (k, c, m) => { n++; if (!c) { fails++; console.log('FAIL:', k + ':', m); } else if (process.env.VERBOSE) console.log('ok:', k + ':', m); };
const shot = (pg, name) => SHOTS ? pg.screenshot({ path: `${SHOTS}/${name}.png` }) : null;
const toasts = pg => pg.evaluate(() => [...document.querySelectorAll('#toasts .toast')].filter(t => !t.classList.contains('gone') && t.offsetParent !== null && t.getBoundingClientRect().height > 0).map(t => t.textContent.trim().slice(0, 40)));
// how the farm sits on the Lot: its picture, the room it has, and what is said above it
const farm = pg => pg.evaluate(() => {
  const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
  const svg = r('.lotbox svg'), main = r('#main'), bar = r('#endbar'), sub = r('#sub'), F = CM_UI.S.st.farms[0];
  const th = CM.threats(CM_UI.S.st, F).find(x => x.when === 'tonight' && CM.PRED[x.k]), name = th ? CM.PRED[th.k].n : '';
  const said = ['.todohead', '.advice', '.gnote'].map(s => { const e = document.querySelector('#sub ' + s); return e && e.offsetParent ? e.innerText : ''; }).join(' | ');
  const vb = document.querySelector('.lotbox svg').viewBox.baseVal, drawn = Math.min(svg.width, svg.height * vb.width / vb.height);   // the picture keeps its shape inside its box
  return { w: Math.round(drawn), top: Math.round(svg.top), bot: Math.round(svg.bottom), mainTop: Math.round(main.top), barTop: Math.round(bar.top), sub: Math.round(sub.height), name, chip: [...document.querySelectorAll('#sub .tchip.now')].some(e => e.offsetParent && e.getBoundingClientRect().height > 0), times: name ? said.split(name + ' tonight').length - 1 + said.split('tonight\'s ' + name.toLowerCase()).length - 1 : -1, said: said.replace(/\s+/g, ' ').slice(0, 260) };
});
const firstGame = async (pg, url) => {
  await pg.goto(url); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload(); await pg.waitForTimeout(200);
  await pg.tap('[data-a="setup"]'); await pg.waitForTimeout(150);
};

(async () => {
  const br = await pw.launch(), srv = await serve(), errs = [];
  try {
    // ---------------- the small phone: the setup page, then the first turn of a first game
    for (const [w, h] of [[393, 672], [390, 844]]) {
      const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs);
      await firstGame(pg, srv.url);
      if (h === 672) {
        const b = await pg.evaluate(() => { const r = document.querySelector('[data-a="begin"]').getBoundingClientRect(); return { top: Math.round(r.top), bot: Math.round(r.bottom), h: innerHeight, y: scrollY, goal: Math.round(document.querySelector('#title .goal').getBoundingClientRect().bottom) }; });
        ok('setup', b.goal <= b.top + 1, `${t}: the line on how you win ends at ${b.goal}, under the button that starts at ${b.top}`);
        ok('setup', b.bot <= b.h && b.top >= 0, `${t}: "Start farming" runs from ${b.top} to ${b.bot} on a screen ${b.h} high`); await shot(pg, 'setup-' + t);
      }
      await pg.tap('[data-a="begin"]'); await pg.waitForTimeout(300); await pw.toMyTurn(pg); await pg.waitForTimeout(300);
      // a ground predator tonight, with ways in open: the busiest top of the screen
      await pw.stage(pg, (st, F) => { F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; }); await pg.waitForTimeout(250);
      const a = await farm(pg); await shot(pg, 'first-turn-' + t);
      const want = h === 844 ? 370 : 300;   // the old game: 382 px at 390x844; 297 px, and cut off, at 393x672
      ok('farm', a.w >= want, `${t}, first turn: the farm is ${a.w} px wide (at least ${want}); the notices above it are ${a.sub} px high`);
      ok('farm', a.top >= a.mainTop - 1 && a.bot <= a.barTop + 1, `${t}, first turn: the farm runs from ${a.top} to ${a.bot}; its window from ${a.mainTop} to ${a.barTop}`);
      ok('farm', a.times <= 1 && (a.times === 1 || a.chip), `${t}, first turn: "${a.name} tonight" is said ${a.times} times above the farm${a.chip ? ', and its chip is there' : ', and no chip names it'}: ${a.said}`);
      // a normal turn: the first-game notes read
      for (let i = 0; i < 6 && await pg.$('.gnote [data-a="guideOk"]'); i++) { await pg.tap('.gnote [data-a="guideOk"]'); await pg.waitForTimeout(150); }
      await pg.evaluate(() => { localStorage.setItem('cm.toured', 'true'); if (window.CMGuide && CMGuide.off) CMGuide.off(); CM_UI.render(); }); await pg.waitForTimeout(200);
      const c = await farm(pg); await shot(pg, 'normal-turn-' + t);
      ok('farm', c.w >= want && c.top >= c.mainTop - 1 && c.bot <= c.barTop + 1, `${t}, a normal turn: the farm is ${c.w} px wide, from ${c.top} to ${c.bot}; its window from ${c.mainTop} to ${c.barTop}`);
      ok('farm', c.times <= 1 && (c.times === 1 || c.chip), `${t}, a normal turn: "${c.name} tonight" is said ${c.times} times above the farm: ${c.said}`);
      console.log(`size: ${t}: first turn farm ${a.w} px wide (${a.top} to ${a.bot}, window ${a.mainTop} to ${a.barTop}, notices ${a.sub} px); normal turn ${c.w} px wide (${c.top} to ${c.bot}, notices ${c.sub} px)`);
      if (h === 844) {
        // the words on the farm, as large as they are drawn
        const L = await pg.evaluate(() => { const svg = document.querySelector('.lotbox svg'), k = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
          return [...svg.querySelectorAll('text')].filter(x => /OPEN|HEDGE|WOODS|FIELD|ROAD/.test(x.textContent)).map(x => ({ t: x.textContent.trim(), px: Math.round(parseFloat(getComputedStyle(x).fontSize) * k * 10) / 10 })); });
        const small = L.filter(x => x.px < 11);
        ok('labels', L.length >= 4 && !small.length, `${t}: words on the farm under 11 px: ${small.map(x => `${x.t} ${x.px}`).join(', ') || 'none'} (of ${L.length})`);
      }
      await pg.context().close();
    }

    // ---------------- the phone: messages, the fair, the build menu, the bill, the contract's words
    {
      const pg = await pw.page(br, 390, 844, true, errs); await pw.newFarm(pg, srv.url);
      // a message made while a card is open waits for the card to close
      const id = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.s === 'h').id);
      await pg.tap(`#main svg [data-a="bird"][data-id="${id}"]`); await pg.waitForTimeout(250);
      await pg.tap('#sheet [data-a="pet"]'); let over = [];
      for (let i = 0; i < 5; i++) { await pg.waitForTimeout(120); const x = await toasts(pg); if (x.length) over = x; }
      const open1 = await pg.evaluate(() => !document.getElementById('sheet').hidden);
      ok('toast', open1 && !over.length, `with a bird's card open, a message lay over it: ${over.join(' | ') || (open1 ? 'none' : 'the card closed')}`); await shot(pg, 'toast-card');
      await pg.evaluate(() => CM_UI.closeSheet()); let after = [];
      for (let i = 0; i < 12 && !after.length; i++) { await pg.waitForTimeout(120); after = await toasts(pg); }
      ok('toast', after.length === 1, `the card closed, and its message came up: ${after.join(' | ') || 'nothing'}`);
      // a message already up goes when a card opens over it (the bills, with their total)
      await pg.evaluate(() => CM_UI.billsSheet()); await pg.waitForTimeout(450);
      const onBills = await toasts(pg);
      ok('toast', !onBills.length, `a message was up when the bills opened, and stayed over them: ${onBills.join(' | ') || 'none'}`); await shot(pg, 'toast-bills');
      await pg.evaluate(() => CM_UI.closeSheet()); await pg.waitForTimeout(300);
      // a job in progress
      const coop = await pg.evaluate(() => CM.homes(CM_UI.S.st.farms[0])[0].key);
      await pg.evaluate(k => { Chores.clean(k); CM_UI.act({ t: 'pet', id: CM_UI.S.st.farms[0].birds.filter(b => b.s === 'h')[1].id }); }, coop); let job = [];
      for (let i = 0; i < 5; i++) { await pg.waitForTimeout(120); const x = await toasts(pg); if (x.length) job = x; }
      const jobOpen = await pg.evaluate(() => { const m = document.getElementById('minigame'); return !!m && !m.hidden; });
      ok('toast', jobOpen && !job.length, `with the cleaning job open, a message lay over it: ${job.join(' | ') || (jobOpen ? 'none' : 'the job did not open')}`);
      await pg.evaluate(() => Chores.close()); await pg.waitForTimeout(900);
      // no message outstays 6 seconds (a milestone's is the longest)
      await pg.waitForTimeout(6000); const late = await toasts(pg);
      ok('toast', !late.length, `6 seconds on, still up: ${late.join(' | ') || 'none'}`);

      // the bill: the crew for a coop that is dirty but not due, which you can clean by hand for nothing
      await pw.stage(pg, (st, F, CM) => { const k = CM.homes(F)[0].key; F.lot[k].cl = 1; delete F.lot[k].ct; }); await pg.evaluate(() => { CM_UI.U.skipBills = []; CM_UI.billsSheet(); }); await pg.waitForTimeout(300);
      const crew = await pg.evaluate(() => { const b = [...document.querySelectorAll('#sheet .bill')].find(x => /Clean-out crew/.test(x.textContent)); return b ? { on: b.getAttribute('aria-pressed'), txt: b.innerText.replace(/\s+/g, ' ') } : null; });
      ok('bill', crew && crew.on === 'false' && /free/i.test(crew.txt), `the crew's bill for a coop you can clean yourself: ${crew ? `ticked ${crew.on}: ${crew.txt}` : 'not on the bills'}`); await shot(pg, 'bill');
      await pg.evaluate(() => CM_UI.closeSheet());
      await pw.stage(pg, (st, F, CM) => { const k = CM.homes(F)[0].key; F.lot[k].cl = 4; });

      // the build menu: what a thing brings later, beside what it costs today
      const free = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; for (let r = 2; r < F.H - 1; r++) for (let c = 1; c < CM.W - 1; c++) if (!F.lot[r + ',' + c]) return r + ',' + c; });
      await pg.evaluate(k => CM_UI.tileSheet(k), free); await pg.waitForTimeout(250);
      const opts = await pg.$$eval('#sheet .opt[data-a="build"]:not([disabled])', xs => xs.map(x => ({ k: x.dataset.k, tell: (x.querySelector('.tell') || {}).textContent || '' })));
      const noLater = opts.filter(o => !/Later: \S/.test(o.tell)), bare = opts.filter(o => /You go /.test(o.tell) && !/for now/.test(o.tell));
      ok('build', opts.length >= 6 && !noLater.length, `${noLater.length} of ${opts.length} things to build do not say what they bring later, e.g. ${noLater[0] ? `${noLater[0].k}: "${noLater[0].tell}"` : ''}`);
      ok('build', !bare.length, `${bare.length} say only where you drop to today, e.g. "${bare[0] ? bare[0].tell : ''}"`); await shot(pg, 'build');
      await pg.evaluate(() => CM_UI.closeSheet());

      // a contract's words: each must is explained, not said again
      const words = await pg.evaluate(() => { const st = CM_UI.S.st; st.ctr = st.ctr || { cs: [] };
        return Object.keys(CM.CONTRACTS).map(k => { if (!st.ctr.cs.some(c => c.k === k)) st.ctr.cs.push({ k, due: CM.CONTRACTS[k].due, sign: [], base: {} }); let t = ''; try { t = CMTell.chain(st, 0, 'contract', k)[0]; } catch (e) { t = 'error: ' + e.message; } return { k, t, musts: CM.CONTRACTS[k].req.length }; }); });
      const maze = words.find(x => x.k === 'maze'), thin = words.filter(x => /^error/.test(x.t) || /Have by/.test(x.t) || x.t.split(/[.!?] /).length < x.musts + 2);
      ok('words', maze && /rows/.test(maze.t) && /\$\d/.test(maze.t) && /nothing (built|on)/.test(maze.t), `the corn maze's "What is this?": ${maze ? maze.t : 'none'}`);
      ok('words', !thin.length, `${thin.length} of ${words.length} contracts only repeat their musts, e.g. ${thin[0] ? thin[0].k + ': ' + thin[0].t : ''}`);

      // the fair with nothing won: no ribbons drawn above "No ribbons for you"
      await pg.evaluate(() => { let st = CM_UI.S.st, n = 0; while (!st.over && n++ < 20000 && !(st.t >= 1 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); } st.farms[0].entries = []; st.farms[0].cash = 300; CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.closeSheet(); CM_UI.render(); CM_UI.act({ t: 'end', skip: [] }); });
      let fair = null;
      for (let i = 0; i < 200 && !fair; i++) {
        fair = await pg.evaluate(() => { const b = document.querySelector('#big:not([hidden]) .bigcard.fair'); return b ? { lead: (b.querySelector('.lead') || {}).textContent || '', drawn: b.querySelectorAll('.ribrow svg.ribbon').length, mine: CM_UI.S.st.farms[0].ribbons.filter(r => r.t === CM_UI.S.st.fairs[CM_UI.S.st.fairs.length - 1].t).length } : null; });
        if (!fair) { if (await pg.$('#big:not([hidden]) [data-a="next"]')) await pg.tap('#big [data-a="next"]').catch(() => {}); else await pg.evaluate(() => CM_UI.skipAll()); await pg.waitForTimeout(80); }
      }
      ok('fair', fair && fair.drawn === fair.mine, fair ? `${fair.drawn} ribbons drawn at the top for ${fair.mine} won: "${fair.lead.trim().slice(0, 80)}"` : 'no fair result came up'); await shot(pg, 'fair');
      await pg.context().close();
    }

    // ---------------- the computer: the farm uses the room it has
    {
      const pg = await pw.page(br, 1280, 800, false, errs); await pw.newFarm(pg, srv.url); await pg.waitForTimeout(200);
      const a = await farm(pg); await shot(pg, 'wide');
      ok('wide', a.w >= 520 && a.top >= a.mainTop - 1 && a.bot <= a.barTop + 1, `1280x800: the farm is ${a.w} px wide, from ${a.top} to ${a.bot}; its window from ${a.mainTop} to ${a.barTop}`);
      console.log(`size: 1280x800: farm ${a.w} px wide`);
      await pg.context().close();
    }
    ok('errors', !errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  } finally { await br.close(); srv.close(); }
  console.log(`${n} checks`); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
