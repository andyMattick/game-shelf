// Regression (Andy, 2026-12-22): "make sure we can play with 2,3,4 humans as well". Online rooms only (no pass and
// play): 2, 3 or 4 people in a room, bots in the empty seats, one person exactly as before.
// Engine (always run):
//   1. solo is unchanged: the same seed plays the same game (tests/fixtures/solo-fingerprint.json, with bots answering every seat;
//      re-recorded for the Volcano update, whose rules change every game)
//   2. a list of human seats: CG.newGame(seed, { humans: [...], names: {...} }) gives every person their own opening
//      line-up (an 'open' step each) and placement, names them, and gives no bot leader to a human seat; with 4 people
//      there are no bots; CG.humans(st) lists them, and an old save (st.player only) reads as [st.player]
//   3. every person gets every choice a lone person gets: across seeded games with 2 people, each human seat is asked
//      to wake, place, draft, assign, build and pick their goal's side (the Volcano update: 'side'), and at least one
//      extra to hand out ('give') or tower choice ('hit') comes to a person
//   4. a person who leaves hands their seat to a bot (CG.toBot): it gets a bot leader, is no longer a person, and the
//      game plays on to the end
// Browser (skip with --engine), on the local adapter only (localStorage between tabs; never the live service):
//   5. full online games to the end with 2, 3 and 4 people, each in their own tab: one creates a room, the others join
//      by code, the host starts; bots fill the empty seats; every tab sees the same end
//   6. no peeking: no tab ever has another person's hand (data-card), opening line-up or hidden play in its page, nor
//      (the Volcano update) another person's secret goal or chosen side (#goal shows only your own; a rival's goal
//      name shows only to a leader who peeked at it with Tap the Line)
//   7. waiting on: while it is another person's turn, a tab says who the game is waiting on (#waitOn names them), and
//      its own panel offers no choices
//   8. a mid-game refresh: a tab reloaded in round 2 rejoins its own seat and plays on
//   9. a person who leaves mid-game: their seat goes to a bot (the others are told) and the game does not stall
//  10. animations and modals on one screen do not hold up another person's turn (a tab left with an unanswered modal
//      does not stop the others or the bots)
//  11. phone sizes (390x844, 360x740): the Online setup and the lobby fit the width, with Create, Join and Start
//      reachable; screenshots
// Do not loosen the checks to make a change pass.  node tests/regress-online.js [--engine] [shots dir]
const { CG, D } = require('../tools/load.cjs')();
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const OUT = process.argv.slice(2).find(a => !/^--/.test(a)) || '/tmp/cg-shots/online';
const SEATS = CG.SEATS;
const fn = k => typeof CG[k] === 'function';

// 1. solo unchanged
{
  const want = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'solo-fingerprint.json'), 'utf8')), bad = [];
  for (const seed of Object.keys(want)) {
    const st = CG.newGame(+seed, {}); let n = 0;
    while (!st.over) { const w = st.step.who; CG.applyInPlace(st, w, CG.botAction(st, w)); if (++n > 30000) throw new Error('runaway'); }
    const h = crypto.createHash('sha1').update(JSON.stringify({ log: st.log.map(l => l.text), fin: CG.standings(st), P: st.P })).digest('hex');
    if (h !== want[seed]) bad.push(seed);
  }
  ok(!bad.length, `one person plays exactly as before (${Object.keys(want).length} seeds; ${bad.length ? 'changed: ' + bad.join(', ') : 'same'})`);
}

// 2. the human seat list
{
  const bad = [];
  if (!fn('humans') || !fn('toBot')) bad.push('CG.humans and CG.toBot exist');
  else {
    for (const hs of [['s0', 's2'], ['s0', 's1', 's3'], SEATS.slice()]) {
      const names = {}; hs.forEach((s, i) => names[s] = 'Person ' + (i + 1));
      const st = CG.newGame(77, { humans: hs, names });
      if (JSON.stringify(CG.humans(st)) !== JSON.stringify(hs)) bad.push(`${hs}: humans() = ${CG.humans(st)}`);
      for (const s of SEATS) {
        const human = hs.indexOf(s) >= 0;
        if (human && st.P[s].lead) bad.push(`${hs}: ${s} is a person with a bot leader`);
        if (!human && !st.P[s].lead) bad.push(`${hs}: ${s} is a bot without a leader`);
        if (human && st.P[s].name !== names[s]) bad.push(`${hs}: ${s} named ${st.P[s].name}`);
        if (human !== st.todo.concat(st.step ? ['open:' + st.step.who] : []).some(t => t === 'open:' + s) && !(st.step && st.step.k === 'open' && st.step.who === s)) bad.push(`${hs}: ${s} ${human ? 'gets no' : 'gets an'} opening line-up`);
      }
      if (hs.length === 4 && SEATS.some(s => st.P[s].lead)) bad.push('4 people: a bot seat');
    }
    const old = CG.newGame(5, {}); delete old.humans;
    if (JSON.stringify(CG.humans(old)) !== '["s0"]') bad.push(`an old save reads as ${JSON.stringify(CG.humans(old))}`);
    const none = CG.newGame(5, { noPlayer: true }); if (CG.humans(none).length) bad.push('noPlayer has people');
  }
  ok(!bad.length, `a list of human seats: each person has a name, a line-up and no bot leader; old saves read as one person (${bad.slice(0, 4).join(' | ')})`);
}

// 3. every person gets every choice; 4. leaving hands the seat to a bot
{
  const asked = {}, bad = []; let leftOk = 0;
  if (fn('humans') && fn('toBot')) for (let g = 1; g <= 24; g++) { // (24 games, was 12, and 6 before: one Mission Czar announces for everybody now, so each seat is asked less often)
    const hs = g % 2 ? ['s1', 's3'] : ['s0', 's2'];
    const st = CG.newGame(g * 911 + 5, { humans: hs, names: { [hs[0]]: 'Ann', [hs[1]]: 'Bo' } }); let n = 0, left = false;
    try {
      while (!st.over) {
        const w = st.step.who;
        if (hs.indexOf(w) >= 0 && CG.humans(st).indexOf(w) >= 0) { const k = st.step.k === 'wake' && st.step.open ? 'open' : st.step.k; (asked[k] = asked[k] || new Set()).add(w); } // the opening line-up is a 'wake' step with open set
        if (g >= 5 && !left && st.round === 4) { CG.toBot(st, hs[1]); left = true; if (CG.humans(st).indexOf(hs[1]) >= 0 || !st.P[hs[1]].lead) bad.push(`g${g}: ${hs[1]} still a person after leaving`); }
        CG.applyInPlace(st, w, CG.botAction(st, w));
        if (st.lastRefused) throw new Error('refused: ' + st.lastRefused.why);
        if (++n > 30000) throw new Error('runaway');
      }
      if (left) leftOk++;
    } catch (e) { bad.push(`g${g}: ${String(e.message || e).slice(0, 100)}`); }
  }
  const each = k => asked[k] && asked[k].size >= 4;
  const need = ['open', 'place', 'draft', 'market', 'build', 'side'];
  ok(fn('humans') && need.every(each) && (each('give') || each('hit')) && each('supply') && each('announce') && each('commit') && !bad.length, `every person gets every choice (${need.concat(['give', 'hit', 'supply', 'announce', 'commit', 'reply']).map(k => k + ' ' + (asked[k] ? asked[k].size : 0)).join(', ')}${bad.length ? '; ' + bad.slice(0, 3).join(' | ') : ''})`);
  ok(leftOk === 20, `a person who leaves hands their seat to a bot and the game plays to the end (${leftOk}/20)`);
}

// ---------- the browser ----------
async function browser() {
  const H = require('./helpers'); fs.mkdirSync(OUT, { recursive: true });
  const b = await H.launch(); const errs = [];
  const ctxOpts = (w, h) => ({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
  // 11. phone sizes: setup and lobby
  for (const [w, h] of [[390, 844], [360, 740]]) {
    const ctx = await b.newContext(ctxOpts(w, h)), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
    let r = null;
    if (await pg.$('#tOnline')) {
      await pg.tap('#tOnline'); await pg.waitForTimeout(300);
      const fit = () => pg.evaluate(() => { const vw = innerWidth, bad = []; for (const el of document.querySelectorAll('#online *')) { const r = el.getBoundingClientRect(); if (el.offsetParent && r.width && (r.right > vw + 1 || r.left < -1)) bad.push(el.id || el.className || el.tagName); } const on = id => { const e = document.getElementById(id); if (!e || !e.offsetParent) return false; const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }; return { bad: bad.slice(0, 4), create: on('createRoom'), join: on('joinRoom'), start: on('startOnline') }; });
      const setup = await fit(); await pg.screenshot({ path: `${OUT}/setup-${w}.png` });
      await pg.fill('#onName', 'Pat'); await pg.tap('#createRoom'); await pg.waitForTimeout(800);
      const lobby = await fit(); await pg.screenshot({ path: `${OUT}/lobby-${w}.png` });
      r = { setup, lobby };
    }
    ok(r && !r.setup.bad.length && r.setup.create && r.setup.join && !r.lobby.bad.length && r.lobby.start, `${w}x${h}: the Online setup and lobby fit the width, Create, Join and Start reachable (${JSON.stringify(r)})`);
    await ctx.close();
  }
  // 5-10. online games
  const ONE = process.argv.find(a => /^--people=/.test(a)); // --people=3: that game only
  for (const n of ONE ? [+ONE.slice(9)] : [2, 3, 4]) {
    const ctx = await b.newContext(ctxOpts(1280, 800)), pages = [];
    for (let i = 0; i < n; i++) { const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(`tab ${i + 1}: ${e.message}`)); pages.push(pg); }
    const R = { started: false, seats: [], peek: [], wait: [0, []], refresh: null, left: null, stall: null, over: [], shots: 0, ownOpts: [] };
    try {
      await pages[0].goto(H.URL); await pages[0].evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); });
      let code = null;
      if (await pages[0].reload().then(() => pages[0].$('#tOnline'))) {
        await pages[0].click('#tOnline'); await pages[0].fill('#onName', 'Host'); await pages[0].click('#createRoom'); await pages[0].waitForTimeout(600);
        code = await pages[0].evaluate(() => (document.getElementById('lobbyCode') || {}).textContent);
        for (let i = 1; i < n; i++) { const pg = pages[i]; await pg.goto(H.URL); await pg.click('#tOnline'); await pg.fill('#onName', 'Guest' + i); await pg.fill('#joinCode', code); await pg.click('#joinRoom'); await pg.waitForTimeout(700); }
        await pages[0].bringToFront(); await pages[0].waitForTimeout(1200); await pages[0].click('#startOnline'); await pages[0].waitForTimeout(1500);
        R.started = (await Promise.all(pages.map(p => H.info(p)))).every(I => I && I.r >= 0);
      }
      if (R.started) {
        const t0 = Date.now(), hushAt = []; R.hush = 0; let lastMove = Date.now(), lastSig = '';
        const leaver = n === 3 ? 2 : -1, refresher = n === 2 ? 1 : -1, sleeper = n === 4 ? 3 : -1;
        while (Date.now() - t0 < 25 * 60e3) {
          const I = await Promise.all(pages.map(p => p.isClosed() ? null : H.info(p)));
          if (I.filter(Boolean).every(x => x.over)) break;
          const sig = JSON.stringify(I.map(x => x && [x.r, x.k, x.who])); if (sig !== lastSig) { lastSig = sig; lastMove = Date.now(); }
          if (Date.now() - lastMove > 90e3) { R.stall = `no move for 90 s at ${sig}`; break; }
          for (let i = 0; i < n; i++) {
            const pg = pages[i], x = I[i]; if (!x || pg.isClosed()) continue;
            // 6. no peeking, every look
            const pk = await pg.evaluate(() => { const U = window.__cg, st = U.st, me = U.me(); if (!st) return []; const out = [];
              const mine = st.draft && st.draft.hands ? (st.draft.hands[me] || []).map(c => c.id) : [];
              for (const el of document.querySelectorAll('[data-card]')) if (mine.indexOf(el.dataset.card) < 0) out.push('card ' + el.dataset.card);
              for (const s of Object.keys(st.P)) if (s !== me && st.P[s].lineup && st.P[s].lineup.open) for (const id of st.P[s].lineup.ids || []) if (document.querySelector(`[data-cid="${id}"]`)) out.push('line-up ' + id);
              if (st.draft && st.draft.pend) for (const s of Object.keys(st.draft.pend)) { const c = st.draft.pend[s]; if (c && s !== me && document.querySelector(`[data-card="${c.id}"]`)) out.push('hidden play ' + c.id); }
              const X = window.CG_DATA, P = st.P[me] || {}, txt = st.over ? '' : document.body.innerText;
              if (X.goals) for (const s of Object.keys(st.P)) { const g = X.goals[st.P[s].goal]; if (s === me || !g || st.P[s].goal === P.goal || (P.peek || []).indexOf(s) >= 0) continue; if (new RegExp('\\b' + g.name + ' goal\\b').test(txt)) out.push('goal of ' + s); }
              for (const el of document.querySelectorAll('[data-goal], [data-side]')) if (el.dataset.s && el.dataset.s !== me && !st.over) out.push('goal or side of ' + el.dataset.s);
              return out; });
            if (pk.length) R.peek.push(`tab ${i + 1}: ${pk.slice(0, 2).join(', ')}`);
            // 7. waiting on another person
            if (x.who && x.who !== x.me && !x.modal) {
              // (read in one go: the state can move on between two reads)
              const w = await pg.evaluate(() => { const U = window.__cg, st = U.st; if (!st || !st.step || st.step.who === U.me() || U.modal) return { hum: false }; const who = st.step.who; const hum = window.CG.humans(st).indexOf(who) >= 0; const el = document.getElementById('waitOn'); return { hum, hush: U.hush ? document.getElementById('now').innerText : '', txt: el && el.offsetParent ? el.textContent : '', name: st.P[who].name, opts: document.querySelectorAll('#pbody .opt:not([disabled]), #pbody .dcard').length }; });
              // (while an election is counted a name here would give the winner away: the screen says it is counting, and not for long)
              if (w.hush) { hushAt[i] = hushAt[i] || Date.now(); const s = Math.round((Date.now() - hushAt[i]) / 1000); R.hush++; if (!/votes are being counted/i.test(w.hush) || w.opts || s > 20) R.wait[1].push(`tab ${i + 1}: counting for ${s} s, "${w.hush.slice(0, 60)}", ${w.opts} choices`); } else hushAt[i] = 0;
              if (w.hum && !w.hush) { R.wait[0]++; if (w.txt.indexOf(w.name) < 0 || w.opts) R.wait[1].push(`tab ${i + 1}: "${w.txt}" for ${w.name}, ${w.opts} choices`); }
            }
          }
          // 8. a refresh in round 2
          if (refresher >= 0 && !R.refresh && I[refresher] && I[refresher].r === 2) {
            const pg = pages[refresher], before = I[refresher].me; await pg.bringToFront(); await pg.reload(); await pg.waitForTimeout(2500);
            const a = await H.info(pg); R.refresh = { before, after: a && a.me, r: a && a.r };
          }
          // 9. a person leaves in round 2
          if (leaver >= 0 && !R.left && I[leaver] && I[leaver].r === 2) {
            const pg = pages[leaver], seat = I[leaver].me;
            await pg.bringToFront(); await pg.evaluate(() => window.__cg.leaveGame && window.__cg.leaveGame()); await pg.waitForTimeout(1500); await pg.close();
            const st = await pages[0].evaluate(() => { const st = window.__cg.st; return { humans: window.CG.humans(st), lead: st.P }; });
            await pages[0].waitForTimeout(1500);
            const told = await pages[0].evaluate(() => document.body.textContent);
            R.left = { seat, humans: st.humans, bot: !!st.lead[seat].lead, told: /left the colony|hands their seat|a bot takes/i.test(told) };
          }
          // 10. a tab that never answers its modals (from round 2): the others must not wait on it unless it is its turn
          for (let i = 0; i < n; i++) {
            const pg = pages[i], x = I[i]; if (!x || pg.isClosed()) continue;
            if (i === sleeper && x.r >= 2 && x.modal && x.who !== x.me) continue;
            await pg.bringToFront(); // (Chrome slows the frames of a tab that is not in front: as a person would, look at it to play)
            await H.move(pg, false);
          }
          if (R.shots < 2 && I[0] && I[0].r >= 2 && I[1] && I[1].k === 'draft') { await pages[0].screenshot({ path: `${OUT}/online-${n}-tab1.png` }); await pages[1].screenshot({ path: `${OUT}/online-${n}-tab2.png` }); R.shots += 2; }
          await pages[0].waitForTimeout(60);
        }
        R.over = await Promise.all(pages.filter(p => !p.isClosed()).map(p => p.evaluate(() => { const st = window.__cg.st; return st && st.over ? (st.winner + ':' + st.round) : null; })));
      }
    } catch (e) { errs.push(`${n} people: ${String(e.message || e).slice(0, 160)}`); }
    ok(R.started, `${n} people: one tab creates a room, ${n - 1} join by code, the host starts`);
    ok(R.over.length && R.over.every(x => x && x === R.over[0]) && !R.stall, `${n} people: the game plays to the end and every tab sees the same end (${JSON.stringify(R.over)}${R.stall ? '; ' + R.stall : ''})`);
    ok(R.started && !R.peek.length, `${n} people: no tab ever shows another person's hand, line-up or hidden play (${R.peek.slice(0, 3).join(' | ')})`);
    ok(R.wait[0] >= 5 && !R.wait[1].length, `${n} people: while another person decides, the screen names them and offers no choices (${R.wait[0]} looks, ${R.hush} while votes were counted; ${R.wait[1].slice(0, 2).join(' | ')})`);
    if (n === 2) ok(R.refresh && R.refresh.after === R.refresh.before && R.refresh.r >= 2, `a tab refreshed mid-game rejoins its own seat (${JSON.stringify(R.refresh)})`);
    if (n === 3) ok(R.left && R.left.humans.indexOf(R.left.seat) < 0 && R.left.bot && R.left.told, `a person who leaves mid-game: a bot takes the seat and the others are told (${JSON.stringify(R.left)})`);
    if (n === 4) ok(!R.stall && R.over.length === 4, `a screen left with an open modal does not hold up the other people or the bots (${R.stall || 'no stall'})`);
    await ctx.close();
  }
  await b.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
}
(async () => {
  if (!process.argv.includes('--engine')) await browser();
  if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
