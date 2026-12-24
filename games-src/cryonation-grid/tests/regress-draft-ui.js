// Regression (Andy's design, 2026-12-21): the draft and the World Tower on screen, at 1280x800 and 390x844. Plays seeded
// games as the player by clicking (helpers.move) and checks:
//   1. the draft step shows your hand as cards (.dcard): 4 on the first pass, then 3 and 2; each card's top is its colour
//      (data-job) with the job icon, the location and its reward chips, and no head count; it says who gets the rest of
//      your hand (.passto)
//   2. tapping a card plays it: the hand shrinks by one and the next pass comes
//   3. the tower (#tower) is on screen at every step, with a stack for each of the four colours (.tw[data-job]) and a
//      forecast of the response it is heading toward (.twf, naming a card)
//   4. rivals' played cards show once a pass ends (#tower .tc with a seat), never before
//   5. after a round, the mood line says what HALCYON will do after the Volcano (v20: was the fear card in play; that
//      deck is gone. The tower's draw is checked in tests/regress-tower-bag.js)
//   6. the seat forecast marks which seats are a vote and which go by rule (data-how), with everyone home (Andy:
//      "the colonists/people who return vote for the next czar/president (sometimes it's not a vote...)")
//   7. words on screen in the draft step: at most 60% of the old Send-your-people step (tests/words-baseline.json,
//      assign), as for every other step; screenshots of the draft, the tower and the response
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-draft-ui.js [shots dir]
const H = require('./helpers'), fs = require('fs'), path = require('path');
const OUT = process.argv[2] || '/tmp/cg-shots/draft'; fs.mkdirSync(OUT, { recursive: true });
const BASE = JSON.parse(fs.readFileSync(path.join(__dirname, 'words-baseline.json'), 'utf8')), CAP = 0.6, ROUNDS = 3;
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const WORDS = () => {
  const vw = innerWidth, vh = innerHeight, modalOn = document.getElementById('modal').classList.contains('on');
  const root = modalOn ? document.getElementById('mbox') : document.getElementById('app');
  const vis = (el, r) => { for (let a = el; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; if (/(auto|scroll|hidden)/.test(cs.overflow + cs.overflowX + cs.overflowY)) { const b = a.getBoundingClientRect(); if (r.bottom <= b.top + 1 || r.top >= b.bottom - 1 || r.right <= b.left + 1 || r.left >= b.right - 1) return false; } } return true; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n = 0;
  while (w.nextNode()) {
    const t = w.currentNode, s = t.textContent; if (!/[A-Za-z0-9]/.test(s)) continue;
    const rg = document.createRange(); rg.selectNodeContents(t);
    const rs = [...rg.getClientRects()].filter(r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw);
    if (!rs.length || !vis(t.parentElement, rs[0])) continue;
    n += s.split(/\s+/).filter(x => /[A-Za-z0-9]/.test(x)).length;
  }
  return n;
};
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };

async function play(b, w, h, seed, tag) {
  const mobile = w < 500, R = { hands: [], played: 0, tower: [0, []], early: [], mood: [], words: [], shots: 0, passto: 0 };
  const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
  await pg.click('#tNew'); await pg.waitForTimeout(600);
  let lastR = 0, seen = {};
  for (let i = 0; i < 6000; i++) {
    const I = await H.info(pg); if (!I || I.over || I.r > ROUNDS) break;
    if (I.r !== lastR && I.r > 1 && !I.modal) {
      // a new round: how the colony leans, and what HALCYON does about it
      const m = await pg.evaluate(() => ({ txt: (document.getElementById('mood') || {}).textContent || '' }));
      R.mood.push(m); lastR = I.r;
      if (R.shots < 3) { await pg.screenshot({ path: `${OUT}/${tag}-r${I.r}-response.png` }); R.shots++; }
    }
    if (!I.modal && !I.busy && I.r >= 1) {
      // the tower is on screen at every step
      const t = await pg.evaluate(() => { const el = document.getElementById('tower'); if (!el) return { on: false }; const r = el.getBoundingClientRect(); const st = window.__cg.st; return { on: r.width > 20 && r.height > 10 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden', stacks: [...el.querySelectorAll('.tw[data-job]')].map(x => x.dataset.job), fc: (el.querySelector('.twf') || {}).textContent || '', tcs: [...el.querySelectorAll('.tc[data-s]')].length, revealed: (st.tower || []).length, pend: st.draft && st.draft.pend ? Object.keys(st.draft.pend).filter(k => st.draft.pend[k]).length : 0 }; });
      R.tower[0]++; if (!t.on || (t.stacks || []).length !== 4 || !(t.fc || '').trim()) R.tower[1].push(`r${I.r} ${I.k}: ${JSON.stringify(t).slice(0, 90)}`);
      R.maxTcs = Math.max(R.maxTcs || 0, t.on ? t.tcs || 0 : 0);
      if (t.on && t.tcs > t.revealed) R.early.push(`r${I.r}: ${t.tcs} cards shown, ${t.revealed} revealed`);
    }
    if (I.k === 'commit' && I.who === I.me && !I.busy && !I.modal && R.vote == null) {
      if (mobile) { await pg.tap('#tabs [data-t="seats"]').catch(() => {}); await pg.waitForTimeout(200); }
      R.vote = await pg.evaluate(() => { const el = document.getElementById('forecast'); if (!el || !el.getClientRects().length) return null; const rows = [...el.querySelectorAll('[data-how]')].map(x => x.dataset.how); return { rule: rows.filter(h => h === 'rule').length, pres: rows.filter(h => h === 'vote' || h === 'held').length }; });
      if (R.shots < 8) { await pg.screenshot({ path: `${OUT}/${tag}-assign-vote.png` }); R.shots++; }
      if (mobile) { await pg.tap('#tabs [data-t="do"]').catch(() => {}); await pg.waitForTimeout(150); }
    }
    if (I.k === 'draft' && I.who === I.me && !I.busy && !I.modal) {
      const key = I.r + ':' + await pg.evaluate(() => window.__cg.st.step.pass);
      if (!seen[key]) {
        seen[key] = 1; await pg.waitForTimeout(250);
        if (mobile && !(await pg.$('#tabs [data-t="do"].on'))) await pg.tap('#tabs [data-t="do"]').catch(() => {});
        const bk = await pg.$('[data-a="dback"]'); if (bk) { if (mobile) await bk.tap().catch(() => {}); else await bk.click().catch(() => {}); await pg.waitForTimeout(150); } // (helpers.move may have picked a card up already: put it back)
        // (v20: the hand is drawn once and left alone, or a redraw under a finger loses the tap)
        { const c0 = await pg.$('#pbody .dcard'); await pg.evaluate(() => { window.__cg.render ? window.__cg.render() : 0; }); if (c0 && !(await c0.evaluate(e => e.isConnected))) R.redrawn = (R.redrawn || 0) + 1; }
        const hand = await pg.evaluate(() => { const st = window.__cg.st; return { n: st.draft.hands[st.player].length, cards: [...document.querySelectorAll('#pbody .dcard')].map(c => ({ job: c.dataset.job, icon: !!c.querySelector('.ji'), loc: (c.querySelector('.loc') || {}).textContent || '', crew: !!c.querySelector('.crew'), chips: !!c.querySelector('.chip') })), passto: (document.querySelector('#pbody .passto') || {}).textContent || '' }; });
        R.hands.push(hand); if (hand.passto.trim()) R.passto++;
        R.words.push(await pg.evaluate(WORDS));
        if (R.shots < 6) { await pg.screenshot({ path: `${OUT}/${tag}-draft-${key.replace(':', '-')}.png` }); R.shots++; }
        const before = hand.n;
        const el = await pg.$('#pbody .dcard.opt, #pbody .dcard .end.opt'); if (el) // (a mixed card, Dec 22, is played by one of its two ends)
          { if (mobile) await el.tap().catch(() => {}); else await el.click().catch(() => {}); await pg.waitForTimeout(120); const go = await pg.$('[data-a="dgo"]'); if (go) { if (mobile) await go.tap().catch(() => {}); else await go.click().catch(() => {}); } } // (then you say who goes)
        await pg.waitForTimeout(150);
        const after = await pg.evaluate(() => { const st = window.__cg.st; return st.draft && st.draft.hands ? (st.draft.pend && st.draft.pend[st.player] ? st.draft.hands[st.player].length - 1 : st.draft.hands[st.player].length) : -1; });
        if (after === before - 1 || after < before) R.played++;
        continue;
      }
    }
    await H.move(pg, mobile); await pg.waitForTimeout(40);
  }
  await pg.screenshot({ path: `${OUT}/${tag}-end.png` });
  await pg.close();
  return { R, errs };
}

(async () => {
  const b = await H.launch(); const errs = [];
  const runs = [[1280, 800, 61, 'desk'], [390, 844, 62, 'phone']];
  for (const [w, h, seed, tag] of runs) {
    const { R, errs: e } = await play(b, w, h, seed, tag); errs.push(...e);
    const hs = R.hands;
    ok(hs.length >= 6, `${tag}: draft steps seen (${hs.length})`);
    ok(hs.length && hs.every(x => x.cards.length === x.n && x.n >= 2 && x.n <= 4) && hs.some(x => x.n === 4) && hs.some(x => x.n === 2), `${tag}: the hand shows as cards, 4 then 3 then 2 (${hs.map(x => x.cards.length).join(',')})`);
    ok(!R.redrawn, `${tag}: drawing the screen again leaves your cards alone (${R.redrawn || 0} redrawn)`);
    const badCard = [].concat(...hs.map(x => x.cards)).filter(c => ['miner', 'engineer', 'farmer', 'soldier'].indexOf(c.job) < 0 || !c.icon || !c.loc.trim() || c.crew || !c.chips);
    ok(hs.length && !badCard.length, `${tag}: each card shows its colour, job icon, location and chips, and no head count (${badCard.length} bare${badCard.length ? ': ' + JSON.stringify(badCard[0]) : ''})`);
    ok(R.passto >= hs.length - 1 && hs.length, `${tag}: the draft says who gets the rest of your hand (${R.passto}/${hs.length})`);
    ok(R.played >= hs.length - 1 && hs.length, `${tag}: tapping a card plays it (${R.played}/${hs.length})`);
    ok(R.tower[0] > 10 && !R.tower[1].length, `${tag}: the tower is on screen with 4 colour stacks and a forecast at every step (${R.tower[0]} looks${R.tower[1].length ? '; missing: ' + R.tower[1].slice(0, 2).join(' | ') : ''})`);
    ok(R.maxTcs >= 8 && !R.early.length, `${tag}: played cards show in the tower (up to ${R.maxTcs || 0}), rivals' only once the pass ends (${R.early.slice(0, 2).join('; ')})`);
    // (v20: the fear deck is gone; #mood now says what HALCYON does after the Volcano)
    ok(R.mood.length >= 1 && R.mood.every(m => /HALCYON (helps|bites)/.test(m.txt)), `${tag}: the mood line says what HALCYON will do (${JSON.stringify(R.mood.slice(0, 2)).slice(0, 160)})`);
    ok(R.vote && R.vote.rule === 4 /* v20: one Supply Czar, was 5 seats by rule */ && R.vote.pres === 1, `${tag}: the seat forecast marks the vote and the seats by rule (${JSON.stringify(R.vote)})`);
    // a phone's cards now say in words what their colour pays you (Andy, 2026-12-22): its cap is the old step's own count
    const pc = tag === 'phone' ? 1 : 0.65 /* v20: each card says which jobs suit it; was CAP, 60% */, cap = Math.floor(pc * BASE[tag].assign), md = median(R.words);
    ok(R.words.length && md <= cap, `${tag}: the draft step shows ${md} words, at most ${cap} (${Math.round(pc * 100)}% of the old assign step's ${BASE[tag].assign})`);
  }
  await b.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
