// Regression (red first): contracts, other ways to make money.
// Andy, Dec 21, 2026: "It might be cool to have other ways to make money if you meet certain benchmarks? Like school
// trips, corn maze, movie filming, etc? Maybe put out the contracts at the start of the year and award to farm that
// meets the requirements the best?" And: "Not more words, just better info."
// The rules this test holds the game to:
//   1. Each Spring a contract board goes up (st.ctr): 3 contracts (4 with 4 farms) drawn from CM.CONTRACTS (7 or more),
//      the same board for every farm. Each has plain requirements measured from the farm (need, or max for "none
//      lost"), a deadline season, a prize and a smaller fee for a farm that meets the minimum. Year 1's board has no
//      Summer deadline (a new farmer gets a season to learn first). Later years can.
//   2. { t: 'sign', k } signs a farm up, free, at most CM.SIGN_MAX (2) a year, never twice, never after the judging.
//      Only signed farms are scored.
//   3. CM.ctrScore(st, F, c) gives each requirement's value, its points and whether it is met; points add up; met means
//      every minimum is met. CM.ctrSeen(st, viewer, F, c) is what the viewer can see: a rival's hidden values (hearts)
//      are null.
//   4. At the deadline, before the night: the signed farm with the most points among those meeting every minimum wins
//      the prize; every other signed farm that met it gets the fee; the rest get nothing. The result keeps every signed
//      farm's values and points, and an event says who won and by how much, in numbers.
//   5. A signed, unmet contract due this season or next is on the to-do list (id ct:<k>).
//   6. Bots sign by style (showman, guard and grower favour different contracts) and meet what they sign more often
//      than not.
//   7. An old save with no board plays on to the end; the next Spring has a board.
//   8. On screen (phone and desktop): the Board tab has the board (a card a contract: chips, every farm's numbers, a
//      Sign button) with short words, a lot button to it, the to-do line, the judged result with each farm's points
//      and the winner's, no sideways scroll, 40px taps. In a first game the board waits until Summer of year 1, when a
//      guide note points to it.
// node tests/regress-contracts.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8921/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/contracts';
try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { /* */ }
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const words = s => (String(s).match(/[A-Za-z0-9$'’]+/g) || []).length;
const botStep = st => { const p = CM.actor(st); return CM.apply(st, p, Bot.act(st, p)); };
function until(st, cond, max) { let n = 0; while (!st.over && n++ < (max || 9000) && !cond(st)) st = botStep(st); return st; }
const expectPts = (c, vals) => { const C = CM.CONTRACTS[c.k]; return C.req.reduce((s, r, i) => s + (r.max != null ? (vals[i] <= r.max ? r.pts : 0) : Math.min(vals[i], r.cap) * r.per), 0); };

// ---------- 1. the board ----------
tryIt('the board', () => {
  if (!CM.CONTRACTS) { fail('CM.CONTRACTS is missing: no contracts'); return; }
  const K = Object.keys(CM.CONTRACTS);
  if (K.length < 7) fail(`only ${K.length} contracts in the pool`);
  for (const k of K) {
    const C = CM.CONTRACTS[k];
    if (!C.n || !C.i || !(C.due >= 1 && C.due <= 3) || !(C.prize > C.fee && C.fee > 0) || !(C.req && C.req.length)) fail(`${k}: needs a name, icon, deadline season, prize > fee > 0 and requirements: ${JSON.stringify(C)}`);
    for (const r of C.req || []) if (!r.n || (r.need == null && r.max == null)) fail(`${k}: requirement without a name or a minimum: ${JSON.stringify(r)}`);
  }
  ok(`pool: ${K.map(k => `${CM.CONTRACTS[k].i} ${CM.CONTRACTS[k].n} (${CM.SEASONS[CM.CONTRACTS[k].due]}, $${CM.CONTRACTS[k].prize}/$${CM.CONTRACTS[k].fee})`).join(', ')}`);
  let summerY1 = 0, summerLater = 0, sizes = {};
  for (let g = 0; g < 40; g++) {
    const nF = 2 + (g % 3), st = CM.newGame(8100 + g, { farms: nF, years: 3 });
    const B = st.ctr;
    if (!B || !B.cs) { fail(`game ${g}: no board in Spring of year 1`); return; }
    const want = nF === 4 ? 4 : 3;
    if (B.cs.length !== want) fail(`game ${g}: ${B.cs.length} contracts with ${nF} farms (want ${want})`);
    if (new Set(B.cs.map(c => c.k)).size !== B.cs.length) fail(`game ${g}: a contract twice on one board`);
    sizes[nF] = B.cs.length;
    for (const c of B.cs) { if (c.due % 4 === 1) summerY1++; if (c.due < 0 || c.due >= 4) fail(`game ${g}: ${c.k} due at t=${c.due} in year 1`); }
    if (g < 10) { let s2 = until(st, s => s.t >= 4); if (s2.ctr && s2.ctr.y === 2) { for (const c of s2.ctr.cs) if (c.due % 4 === 1) summerLater++; } else fail(`game ${g}: no new board in Spring of year 2 (${JSON.stringify(s2.ctr && s2.ctr.y)})`); }
  }
  if (summerY1) fail(`${summerY1} Summer deadlines on year 1 boards`); else ok(`year 1 boards: no Summer deadline; sizes by farms ${JSON.stringify(sizes)}`);
  if (!summerLater) fail('no Summer deadline on any year 2 board'); else ok(`year 2 boards have Summer deadlines (${summerLater} in 10 games)`);
});

// ---------- 2. signing ----------
tryIt('signing', () => {
  let st = CM.newGame(8200, { farms: 3, years: 2 });
  if (CM.actor(st) !== 0) { fail('farm 0 does not move first in Spring'); return; }
  const ks = st.ctr.cs.map(c => c.k);
  if (CM.SIGN_MAX !== 2) fail(`CM.SIGN_MAX should be 2 (it is ${CM.SIGN_MAX})`);
  if (CM.check(st, 0, { t: 'sign', k: ks[0] })) { fail('signing up is refused: ' + CM.check(st, 0, { t: 'sign', k: ks[0] })); return; }
  const cash = st.farms[0].cash;
  st = CM.apply(st, 0, { t: 'sign', k: ks[0] });
  if (st.farms[0].cash !== cash) fail('signing up cost money');
  if (st.ctr.cs[0].sign.indexOf(0) < 0) fail('signing up did not put the farm on the contract');
  if (!CM.check(st, 0, { t: 'sign', k: ks[0] })) fail('a farm can sign the same contract twice');
  if (!CM.check(st, 0, { t: 'sign', k: 'nope' })) fail('a farm can sign a contract not on the board');
  st = CM.apply(st, 0, { t: 'sign', k: ks[1] });
  const third = CM.check(st, 0, { t: 'sign', k: ks[2] });
  if (!third) fail('a farm can sign 3 contracts in a year'); else ok(`a third signing is refused: "${third}"`);
});

// ---------- 3 and 4. scoring and judging ----------
tryIt('scoring and judging', () => {
  let judged = 0, checkedRows = 0, prizes = 0, fees = 0, hiddenOk = 0, hiddenBad = 0;
  for (let g = 0; g < 24; g++) {
    let st = CM.newGame(8300 + g, { farms: 2 + (g % 3), years: 2, allBots: true });
    let n = 0;
    while (!st.over && n++ < 12000) {
      const B = st.ctr, due = B && B.cs.filter(c => c.due === st.t && !c.res);
      // just before the night of a deadline: what each farm scores now is what the judge sees
      if (due && due.length && st.turn === st.order.length - 1 && Bot.act(st, CM.actor(st)).t === 'end') {
        const pre = {}, cash = st.farms.map(F => (F.books.contracts || 0));
        for (const c of due) pre[c.k] = st.farms.map(F => CM.ctrScore(st, F, c));
        for (const c of due) for (const F of st.farms) {
          const sc = pre[c.k][F.id];
          if (expectPts(c, sc.vals) !== sc.pts) fail(`${c.k}: ${F.name}'s points ${sc.pts} don't add up from ${JSON.stringify(sc.vals)}`);
          const seen = CM.ctrSeen(st, (F.id + 1) % st.farms.length, F, c);
          CM.CONTRACTS[c.k].req.forEach((r, i) => { if (r.hid) { if (seen.vals[i] === null) hiddenOk++; else hiddenBad++; } else if (seen.vals[i] !== sc.vals[i]) fail(`${c.k}: a rival sees ${seen.vals[i]} for ${r.n}, really ${sc.vals[i]}`); });
        }
        const t0 = st.t;
        while (!st.over && st.t === t0) st = botStep(st);
        for (const c0 of due) {
          const c = (st.ctrPast || []).find(x => x.k === c0.k && x.due === c0.due) || (st.ctr && st.ctr.cs.find(x => x.k === c0.k && x.due === c0.due));
          if (!c || !c.res) { fail(`${c0.k} due t=${c0.due} was not judged`); continue; }
          judged++;
          const R = c.res, C = CM.CONTRACTS[c.k];
          if (R.rows.length !== c0.sign.length) fail(`${c.k}: ${R.rows.length} rows for ${c0.sign.length} signed farms`);
          for (const r of R.rows) {
            const sc = pre[c.k][r.f];
            if (r.pts !== sc.pts || JSON.stringify(r.vals) !== JSON.stringify(sc.vals) || r.met !== sc.met) fail(`${c.k}: ${st.farms[r.f].name}'s result ${JSON.stringify(r)} isn't what it scored before the night ${JSON.stringify(sc)}`);
            checkedRows++;
          }
          const met = R.rows.filter(r => r.met), best = met.length ? Math.max(...met.map(r => r.pts)) : null;
          const winners = met.filter(r => r.pts === best).map(r => r.f).sort();
          if (JSON.stringify((R.win || []).slice().sort()) !== JSON.stringify(winners)) fail(`${c.k}: winners ${JSON.stringify(R.win)}, want ${JSON.stringify(winners)} (${JSON.stringify(R.rows)})`);
          for (const r of R.rows) {
            const want = R.win.indexOf(r.f) >= 0 ? Math.floor(C.prize / R.win.length) : r.met ? C.fee : 0;
            if (r.pay !== want) fail(`${c.k}: ${st.farms[r.f].name} paid ${r.pay}, want ${want}`);
            if (R.win.indexOf(r.f) >= 0) prizes++; else if (r.met) fees++;
          }
          const e = st.ev.find(x => x.k === 'contract' && x.ck === c.k && x.t === c0.due);
          if (!e) fail(`${c.k}: no event for the judging`);
          else if (R.win.length && !(/\d/.test(e.txt) && e.txt.indexOf(st.farms[R.win[0]].name) >= 0)) fail(`${c.k}: the event doesn't name the winner with numbers: "${e.txt}"`);
        }
        const paid = st.farms.map((F, i) => (F.books.contracts || 0) - cash[i]);
        const want = st.farms.map(F => 0);
        for (const c0 of due) { const c = (st.ctrPast || []).concat(st.ctr ? st.ctr.cs : []).find(x => x.k === c0.k && x.due === c0.due); if (c && c.res) for (const r of c.res.rows) want[r.f] += r.pay; }
        if (JSON.stringify(paid) !== JSON.stringify(want)) fail(`money paid ${JSON.stringify(paid)} isn't the results' ${JSON.stringify(want)}`);
        continue;
      }
      st = botStep(st);
    }
    if (!st.over) fail(`game ${g} stalled at t=${st.t}`);
  }
  if (!judged) fail('no contract was judged in 24 games');
  else ok(`${judged} contracts judged, ${checkedRows} farm rows checked; ${prizes} prizes and ${fees} fees paid`);
  if (hiddenBad) fail(`${hiddenBad} hidden values shown to a rival`); else if (hiddenOk) ok(`hidden values (hearts) are null for a rival (${hiddenOk} checks)`);
  if (!prizes) fail('nobody ever won a contract');
});

// ---------- 5. the to-do list ----------
tryIt('the to-do list', () => {
  let st = CM.newGame(8400, { farms: 3, years: 3 });
  const c = st.ctr.cs.slice().sort((a, b) => a.due - b.due)[0];
  st = CM.apply(st, 0, { t: 'sign', k: c.k });
  st = until(st, s => s.t === c.due - 1 && CM.actor(s) === 0 || s.t >= c.due);
  const sc = CM.ctrScore(st, st.farms[0], st.ctr.cs.find(x => x.k === c.k));
  const r = CM.reminders(st, st.farms[0]).find(x => x.id === 'ct:' + c.k);
  if (!sc.met && !r) fail(`signed ${c.k}, not met, due next season: no to-do line`);
  else if (r) ok(`to-do: "${r.txt}" (${words(r.txt)} words)`);
  if (r && words(r.txt) > 14) fail(`the contract to-do line is long: ${words(r.txt)} words`);
});

// ---------- 6. bots sign by style, and go for it ----------
tryIt('bots', () => {
  const by = { showman: {}, guard: {}, grower: {} }, met = { yes: 0, all: 0 };
  for (let g = 0; g < 45; g++) {
    let st = CM.newGame(8500 + g, { farms: 4, years: 3, allBots: true });
    const seen = {};
    let n = 0;
    while (!st.over && n++ < 12000) {
      st = botStep(st);
      for (const c of (st.ctr ? st.ctr.cs : []).concat(st.ctrPast || [])) {
        for (const f of c.sign) { const id = c.k + c.due + ':' + f; if (seen[id]) continue; seen[id] = 1; const sty = st.farms[f].style; by[sty][c.k] = (by[sty][c.k] || 0) + 1; }
        if (c.res && !seen['r' + c.k + c.due]) { seen['r' + c.k + c.due] = 1; for (const r of c.res.rows) { met.all++; if (r.met) met.yes++; } }
      }
    }
  }
  const top = sty => Object.keys(by[sty]).sort((a, b) => by[sty][b] - by[sty][a]).slice(0, 2);
  ok(`bots sign: ${Object.keys(by).map(s => `${s} ${JSON.stringify(by[s])}`).join('; ')}`);
  const tops = Object.keys(by).map(top);
  if (!tops.every(t => t.length)) fail('a style never signs a contract');
  else if (JSON.stringify(tops[0]) === JSON.stringify(tops[1]) && JSON.stringify(tops[1]) === JSON.stringify(tops[2])) fail(`every style favours the same contracts: ${JSON.stringify(tops)}`);
  if (!met.all) fail('no bot result'); else if (met.yes / met.all < 0.5) fail(`bots meet only ${met.yes} of ${met.all} contracts they sign`); else ok(`bots meet ${met.yes} of ${met.all} contracts they sign`);
});

// ---------- 7. an old save ----------
tryIt('old saves', () => {
  let st = until(CM.newGame(8600, { farms: 3, years: 2, allBots: true }), s => s.t === 1);
  st = JSON.parse(JSON.stringify(st)); delete st.ctr; delete st.ctrPast;
  for (const F of st.farms) { delete F.es; delete F.cx; }
  let n = 0; while (!st.over && n++ < 9000) st = botStep(st);
  if (!st.over) fail('an old save without a board stalls');
  else ok('an old save without a board plays to the end');
  let s2 = JSON.parse(JSON.stringify(until(CM.newGame(8601, { farms: 3, years: 2, allBots: true }), s => s.t === 2))); delete s2.ctr; delete s2.ctrPast;
  s2 = until(s2, s => s.t >= 4);
  if (!s2.ctr || s2.ctr.y !== 2) fail('an old save gets no board the next Spring'); else ok('an old save gets a board the next Spring');
});

// ---------- 8. on screen ----------
async function setUp(pg, fn, arg) { await pg.evaluate(fn, arg); await pg.waitForTimeout(150); }
(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); finish(); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try {
      await pw.newFarm(pg, URL);
      // the lot: a button to the board
      const lotBtn = await pg.$('#main [data-a="tab"][data-tab="board"].ctrbtn, #main .ctrbtn');
      if (!lotBtn) fail(`${tag}: no contracts button beside the lot`); else ok(`${tag}: lot button: "${(await lotBtn.innerText()).replace(/\s+/g, ' ')}"`);
      await pg.click('#nav [data-tab="board"]'); await pg.waitForTimeout(150);
      const cards = await pg.$$('.ctrboard .ctr');
      const nC = await pg.evaluate(() => CM_UI.S.st.ctr ? CM_UI.S.st.ctr.cs.length : 0);
      if (!cards.length || cards.length !== nC) fail(`${tag}: the Board tab shows ${cards.length} contract cards (board has ${nC})`);
      else {
        const info = await pg.$$eval('.ctrboard .ctr', xs => xs.map(x => ({ txt: x.innerText, farms: x.querySelectorAll('.ctrrow').length, chips: x.querySelectorAll('.ctrreq').length, sign: !!x.querySelector('[data-a="ctrSign"]') })));
        const nF = await pg.evaluate(() => CM_UI.S.st.farms.length);
        for (const c of info) {
          if (c.farms !== nF) fail(`${tag}: a contract card lists ${c.farms} farms, not ${nF}`);
          if (!c.chips) fail(`${tag}: a contract card has no requirement chips`);
          if (!c.sign) fail(`${tag}: a contract card has no Sign button`);
          if (words(c.txt) > 60) fail(`${tag}: a contract card has ${words(c.txt)} words (keep it under 60): ${c.txt.replace(/\s+/g, ' ').slice(0, 160)}`);
        }
        ok(`${tag}: ${info.length} cards, words ${info.map(c => words(c.txt)).join('/')}`);
        await pg.screenshot({ path: `${SHOTS}/board-${tag}.png`, fullPage: false });
        const L = await pw.layout(pg, '.ctrboard');
        if (L.over) fail(`${tag}: the board scrolls sideways`);
        if (L.small.length) fail(`${tag}: small taps on the board: ${L.small.slice(0, 4).join(' | ')}`);
        // sign the soonest one
        await pw.press(pg, '.ctrboard .ctr [data-a="ctrSign"]', mobile);
        const signed = await pg.evaluate(() => CM_UI.S.st.ctr.cs.filter(c => c.sign.indexOf(0) >= 0).map(c => c.k));
        if (signed.length !== 1) fail(`${tag}: tapping Sign signed ${signed.length}`); else ok(`${tag}: signed ${signed[0]}`);
        const k = signed[0];
        const mark = await pg.$(`.ctrboard .ctr[data-k="${k}"] .ctrrow.me.signed`);
        if (!mark) fail(`${tag}: the board doesn't show your farm signed`);
        // on to the night before its deadline: the to-do line, then the judging
        await setUp(pg, k => {
          let st = CM_UI.S.st; const c = st.ctr.cs.find(x => x.k === k); let n = 0;
          while (!st.over && n++ < 9000 && !(st.t === c.due && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
          CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render();
        }, k);
        await pg.click('.todohead'); await pg.waitForTimeout(100);
        const td = await pg.$$eval('.todolist .tdi', xs => xs.map(x => x.dataset.id + ' ' + x.innerText));
        const mine = td.find(x => x.indexOf('ct:' + k) === 0);
        const sc = await pg.evaluate(k => { const st = CM_UI.S.st; return CM.ctrScore(st, st.farms[0], st.ctr.cs.find(c => c.k === k)); }, k);
        if (!sc.met && !mine) fail(`${tag}: signed ${k}, unmet, due tonight: not on the to-do list (${td.join(' | ')})`); else ok(`${tag}: to-do: ${mine || '(met already)'}`);
        await pg.screenshot({ path: `${SHOTS}/todo-${tag}.png` });
        await pg.click('#nav [data-tab="board"]'); await pg.waitForTimeout(150);
        await pg.screenshot({ path: `${SHOTS}/board-due-${tag}.png` });
        // end the season and let the night play: the morning shows the result
        await setUp(pg, () => { CM_UI.U.tab = 'lot'; CM_UI.render(); });
        await pw.press(pg, '[data-a="end"]', mobile);
        if (await pg.$('#sheet [data-a="payEnd"]:not([disabled])')) await pw.press(pg, '#sheet [data-a="payEnd"]', mobile);
        else await setUp(pg, () => { CM_UI.closeSheet(); const s = CM_UI.S.st; CM_UI.act({ t: 'end', skip: CM.bills(s, s.farms[0]).map(x => x.id) }); });
        let morning = '';
        for (let i = 0; i < 200; i++) {
          const big = await pg.$('#big:not([hidden])');
          if (big) { const t = await pw.text(pg, '#big'); if (/contract|📋/i.test(t) && /\$\d/.test(t)) { morning = t; await pg.screenshot({ path: `${SHOTS}/result-morning-${tag}.png` }); } const nx = await pg.$('#big:not([hidden]) [data-a="next"]'); if (nx) await nx.click().catch(() => {}); }
          const mineNow = await pg.evaluate(() => CM_UI.S && !CM_UI.S.st.over && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating && CM_UI.S.st.t);
          if (mineNow && !(await pg.$('#big:not([hidden])'))) break;
          await pg.evaluate(() => CM_UI.skipAll()); await pg.waitForTimeout(60);
        }
        if (!morning) { await pg.click('[data-a="morning"]').catch(() => {}); await pg.waitForTimeout(150); morning = await pw.text(pg, '#sheet'); await pg.screenshot({ path: `${SHOTS}/result-morning-${tag}.png` }); }
        if (!/📋|contract/i.test(morning) || !/\d+ pts|\d+ points/.test(morning)) fail(`${tag}: the morning after doesn't show the contract result in points: ${morning.replace(/\s+/g, ' ').slice(0, 300)}`);
        else ok(`${tag}: morning: ${morning.replace(/\s+/g, ' ').match(/📋[^]*?(?=\n|$)/) || morning.slice(0, 120)}`);
        if (await pg.$('#sheet:not([hidden]) [data-a="close"]')) await pg.click('#sheet [data-a="close"]');
        await pg.click('#nav [data-tab="board"]'); await pg.waitForTimeout(150);
        const res = await pg.$(`.ctrdone[data-k="${k}"]`);
        if (!res) fail(`${tag}: the Board tab has no result for ${k}`);
        else {
          const t = await res.innerText();
          const rows = await res.$$('.ctrrow');
          if (!/\d/.test(t) || rows.length < 1) fail(`${tag}: the result has no numbers or rows: ${t}`);
          else ok(`${tag}: result: ${t.replace(/\s+/g, ' ').slice(0, 160)}`);
          await res.scrollIntoViewIfNeeded(); await pg.screenshot({ path: `${SHOTS}/result-${tag}.png` });
        }
      }
      // a first game: no board in Spring of year 1; a note by Summer points to it
      await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); }); await pg.reload();
      await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(300);
      for (let i = 0; i < 100 && !(await pg.$('#coach:not([hidden])')); i++) { if (await pg.$('#big:not([hidden]) [data-a="next"]')) await pg.click('#big [data-a="next"]'); await pg.waitForTimeout(60); }
      if (await pg.$('#coach [data-a="tourEnd"]')) await pg.click('#coach [data-a="tourEnd"]');
      await pg.waitForTimeout(100);
      if (await pg.$('#main .ctrbtn')) fail(`${tag}: first game: the contracts button shows in Spring of year 1`);
      await setUp(pg, () => { let st = CM_UI.S.st, n = 0; while (!st.over && n++ < 8000 && !(st.t >= 1 && CM.actor(st) === 0)) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); }
        // 2026-12-25: the bot that played my Spring signed up, which a first-game player cannot do in Spring (the board waits
        // for Summer); the note is not shown to a farm that has signed its two, so its signatures come off here
        for (const c of st.ctr.cs) c.sign = c.sign.filter(f => f !== 0);
        CM_UI.S.st = st; CM_UI.S.seen = st.evN; CM_UI.U.queue = []; CM_UI.U.tab = 'lot'; CM_UI.render(); });
      const notes = [];
      for (let i = 0; i < 10; i++) { const n = await pg.$$eval('.gnote', xs => xs.filter(x => x.offsetParent).map(x => x.innerText.trim())); if (!n.length) break; notes.push(n[0]); if (/contract/i.test(n[0])) await pg.screenshot({ path: `${SHOTS}/first-note-${tag}.png` }); const b = await pg.$('.gnote [data-a="guideOk"]'); if (!b) break; await b.click(); await pg.waitForTimeout(80); }
      if (!notes.some(x => /contract/i.test(x))) fail(`${tag}: first game: no note about contracts by Summer of year 1: ${JSON.stringify(notes.map(x => x.slice(0, 40)))}`); else ok(`${tag}: first game: Summer note: ${notes.find(x => /contract/i.test(x))}`);
      if (!(await pg.$('#main .ctrbtn'))) fail(`${tag}: first game: the contracts button is still held back in Summer`);
    } catch (e) { fail(`${tag}: crashed: ${(e.message || e).toString().split('\n')[0]}`); }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  }
  await br.close();
  finish();
})().catch(e => { fail('crashed ' + e); finish(); });
function finish() { console.log(fails.length ? `${fails.length} failed` : 'all ok'); process.exit(fails.length ? 1 : 0); }
