// Regression (Andy, 2026-12-22, the Volcano update): the screen shows the new round. "Not more words, just better
// info." Andy: "the seesaw is what is affected with cards played, buildings, missions, etc, NOT at the end of the
// round. at that points, its locked in, cubes drawn, choices made". Playing as a person, at 1280x800 and 390x844:
//   1. the draft hand: each card shows its place, its colour cube, its push (AI or planet; a card with no push shows no push chip) and its extra
//      (.dcard .push and .dcard .fx)
//   2. the send screen lists each place's pooled extras, danger, push total and who hands them out (.pool per place)
//   3. after the build the bar shows it is locked (#doubt.locked) and the draw is shown; when it is the player's
//      choice, the please choice offers both sides with what each costs ([data-a="please"] for planet and ai)
//   4. the control tally is on screen: per colour cubes in, out, left, control per leader, and which colour is last
//      (#ctl with a row per colour, data-job)
//   5. your secret goal shows to you only (#goal names your goal; no rival's goal name appears anywhere)
//   6. the end screen has a line-by-line sum per leader (.endsum, one per leader, its lines adding to the total)
//   7. no page errors; on the phone nothing is cut off sideways
// Screenshots go to the shots dir.  node tests/regress-volcano-ui.js [shots dir]
const H = require('./helpers'), fs = require('fs');
const OUT = process.argv[2] || '/tmp/cg-shots/volcano-ui'; fs.mkdirSync(OUT, { recursive: true });
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

async function run(b, w, h, seed) {
  const mobile = w < 500, tag = `${w}x${h}`;
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=' + seed);
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); });
  await pg.reload(); await pg.waitForTimeout(500);
  await pg.click('#tNew'); await pg.waitForTimeout(600);
  const seen = {};
  const shot = async n => { if (!seen['shot' + n]) { seen['shot' + n] = 1; await pg.screenshot({ path: `${OUT}/${n}-${tag}.png` }); } };
  for (const until = Date.now() + 20 * 60e3; Date.now() < until;) { // a whole 10-round game, however many steps
    const I = await H.info(pg); if (!I) break;
    if (I.over) { // the end screen comes after the last beats and sheets
      for (let k = 0; k < 300 && !(await pg.$('.endsum')); k++) { await H.move(pg, mobile); await pg.waitForTimeout(100); }
      break;
    }
    if (!seen.hand && !I.modal && I.who === I.me && I.k === 'draft' && await pg.$('.dcard')) {
      seen.hand = await pg.evaluate(() => [...document.querySelectorAll('.dcard')].map(c => ({ push: !!c.querySelector('.push') === !!((window.CG_DATA.cards.find(x => c.textContent.indexOf(x.name) >= 0) || {}).push), fx: ((c.querySelector('.fx') || {}).textContent || '').trim(), cube: !!c.querySelector('.cube, [data-job]') })));
      await shot('1-draft-hand');
    }
    if (!seen.send && !I.modal && I.who === I.me && I.k === 'assign' && await pg.$('.pool')) {
      seen.send = await pg.evaluate(() => [...document.querySelectorAll('.pool')].map(p => p.textContent.trim()));
      await shot('2-send-pools');
    }
    if (!seen.lock && await pg.$('#doubt.locked')) { seen.lock = 1; await shot('3-locked'); }
    if (!seen.please && !I.modal && I.who === I.me && I.k === 'please' && await pg.$('#pbody [data-a="please"]')) {
      seen.please = await pg.evaluate(() => [...document.querySelectorAll('[data-a="please"]')].map(e => e.dataset.v));
      await shot('3-please');
    }
    if (!seen.ctl && I.r >= 2 && await pg.$('#ctl [data-job]')) {
      seen.ctl = await pg.evaluate(() => ({ rows: document.querySelectorAll('#ctl .cr[data-job]').length, pts: (() => { const st = window.__cg.st, C = window.CG.control(st, window.__cg.me()), f = document.querySelector('#ctl .kf'); if (!f) return null; const sum = s => Object.values(C.pay[s]).reduce((x, y) => x + y, 0) + (s === window.__cg.me() ? window.CG.goalProgress(st, s).pts : 0), me = window.__cg.me(), o = window.CG.SEATS.slice().sort((x, y) => (y === me) - (x === me)); return [...f.querySelectorAll('.kc')].map(e => +e.textContent).join() === o.map(sum).join(); })(), last: !!document.querySelector('#ctl .last'), txt: document.getElementById('ctl').textContent }));
      await shot('4-control');
    }
    if (!seen.goal && I.r >= 2 && mobile && !I.modal && !(await pg.$('#goal'))) { const t = await pg.$('#tabs [data-t="colony"]'); if (t) { await t.tap({ timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(250); } } // a phone keeps it under You
    if (!seen.goal && I.r >= 2 && await pg.$('#goal')) {
      seen.goal = await pg.evaluate(() => { const U = window.__cg, st = U.st, me = U.me ? U.me() : st.player, X = window.CG_DATA; const body = document.body.innerText;
        const mine = X.goals[st.P[me].goal].name, rivals = Object.keys(st.P).filter(s => s !== me).map(s => X.goals[st.P[s].goal].name).filter(n => n !== mine);
        // a goal is named as "<Name> goal" or "goal: <Name>" (the names are everyday words: Metal, Power, Land...)
        const rest = body.replace(document.getElementById('goal').innerText, ''), leak = rivals.filter(n => new RegExp('\\b' + n + ' goal\\b|goal:? ' + n + '\\b|goal is ' + n + '\\b').test(rest));
        return { mine: (document.getElementById('goal').textContent || '').indexOf(mine) >= 0, leak }; });
      await shot('5-goal');
    }
    await H.move(pg, mobile);
  }
  const end = await pg.evaluate(() => [...document.querySelectorAll('.endsum')].map(e => ({ lines: [...e.querySelectorAll('[data-n]')].reduce((a, x) => a + +x.dataset.n, 0), total: +e.dataset.total })));
  await pg.screenshot({ path: `${OUT}/6-end-${tag}.png`, fullPage: true });
  const hs = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await pg.context().close();
  return { seen, end, errs, hs };
}
(async () => {
  const b = await H.launch();
  for (const [w, h, seed] of [[1280, 800, 30], [390, 844, 27]]) { // seeds where the player often holds a chooser's seat
    const R = await run(b, w, h, seed), t = `${w}x${h}`, S = R.seen;
    ok(S.hand && S.hand.length && S.hand.every(c => c.push && c.fx && c.cube), `${t}: each card shows its cube, push and extra`);
    ok(S.ctl && (/^390/.test(t) ? S.ctl.pts === null : S.ctl.pts === true), `${t}: the tally's points are the Volcano points each leader would score now`);
    ok(S.send && S.send.length && S.send.every(x => x.length > 3), `${t}: the send screen lists each place's pooled extras (${(S.send || []).slice(0, 2).join(' | ')})`);
    ok(S.lock, `${t}: the bar shows it is locked after the build`);
    ok(S.please ? S.please.indexOf('planet') >= 0 && S.please.indexOf('ai') >= 0 : true, `${t}: the please choice offers both sides (${S.please ? S.please.join(', ') : 'never my choice in this game'})`);
    ok(S.ctl && S.ctl.rows === 4 && S.ctl.last, `${t}: the control tally shows the 4 colours and which is last`);
    ok(S.goal && S.goal.mine && !S.goal.leak.length, `${t}: your goal shows, no rival's (${S.goal ? S.goal.leak.join(', ') : 'none'})`);
    ok(R.end.length === 4 && R.end.every(e => e.lines === e.total), `${t}: the end screen sums each leader line by line (${JSON.stringify(R.end)})`);
    ok(!R.hs, `${t}: no sideways scroll`);
    ok(!R.errs.length, `${t}: no page errors ${R.errs.slice(0, 2).join(' | ')}`);
  }
  await b.close();
  console.log(fails.length ? `FAIL: ${fails.length} check(s)` : 'ok'); process.exit(fails.length ? 1 : 0);
})();
