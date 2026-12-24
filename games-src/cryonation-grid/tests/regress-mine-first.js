// Regression (Andy, 2026-12-21): "the point of playing the cards is to benefit MY people first, then the colony
// second...the AI v planet repercussions are a distant 3rd". (Andy, later: "i didn't ask you to mitigate the tower
// effects": the tower keeps its full weight; only the order on the cards and the guaranteed share are checked here.)
// Holds, over seeded all-bot games:
//   1. every successful mission pays each leader who sent people a guaranteed share into their own stash, before any
//      split: ceil(their crew / X.haul.per) of each thing the mission brings (twice under the Sealed stashes law), as stash events "crew's share of
//      <mission>"; the reward event says who sent how many (crew), the shares (own), the pot and the bonus
//   2. the share grows with crew size: leaders who sent 3 or 4 get more on average than those who sent 1 or 2
//   3. standing from a mission comes from your own crew: the colour's track moves by min(your crew, X.standing.sentMax)
//      (Volcano update; was min(crew, the mission's tr). Spec: "+1 per person you sent to a colour's place if it
//      succeeds, max 4")
//   4. the colony gets the rest of the haul in the pot: pot ≥ haul − shares, never below 0 (Volcano update: a full
//      success's bonus now goes to the pot too, since the award split is gone)
//   5. (Volcano update; was "a split moves only the bonus") handing out a card's extra never takes a crew's share: for
//      every give option, no leader's stash goes down
//   6. card chips in priority order: the card's own words first (its extra and its push; Volcano update), then yours
//      (your share, your standing, land, cleaning, a find), then the colony's (the pot), then the rest (the AI,
//      danger, who splits, seats, a change in the tower's answer), and the tower's cube last
// Browser (skip with --engine): at 1280x800 and 390x844 the draft cards show the card's words first, then your chips
// before the colony's; the cube is on the card itself (the coordinator, 2026-12-22: "keep the icon chips to what
// matters most (your share, danger, who splits); move the rest to tap/hover").
// Screenshots of both hands go to the shots dir.
// Seeds are fixed. Do not loosen the checks to make a change pass.  node tests/regress-mine-first.js [--engine] [shots dir]
const { CG, D } = require('../tools/load.cjs')();
const fs = require('fs');
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const OUT = process.argv.slice(2).find(a => !/^--/.test(a)) || '/tmp/cg-shots/mine-first';
const seedOf = g => g * 4099 + 7;
const RES = ['o2', 'food', 'energy', 'metal', 'goods', 'rare'];
const sum = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
const stashTot = (st, s) => RES.reduce((a, k) => a + (st.P[s].stash[k] || 0), 0);
const potTot = st => RES.reduce((a, k) => a + (st.pot[k] || 0), 0);

const per = D.haul && D.haul.per;
const bad1 = [], bad3 = [], bad4 = [], bad5 = [], bad6 = [], bySize = { small: [], big: [] };
let trChecked = 0, potChecked = 0, rewards = 0, awards = 0, opts = 0, chipCards = 0;
const rank = c => c.t === 'fx' || c.t === 'push' || c.t === 'sends' || c.t === 'research' ? -1 : c.t === 'tower' ? 3 : (c.t === 'res' && c.pot) ? 1 : (c.t === 'res' || c.t === 'tr' || c.t === 'land' || c.t === 'clean' || c.t === 'find') ? 0 : 2;
for (let g = 1; g <= 40; g++) {
  let st = CG.newGame(seedOf(g), { noPlayer: true }), n = 0, lastR = 0;
  try {
    while (!st.over) {
      const who = st.step.who, a = CG.botAction(st, who);
      if (st.step.k === 'draft' && g <= 10) for (const o of CG.chips(st, who)) {
        chipCards++; const r = o.chips.map(rank);
        for (let i = 1; i < r.length; i++) if (r[i] < r[i - 1]) { bad6.push(`g${g}: ${o.chips.map(c => c.t + (c.pot ? '(pot)' : '')).join(' ')}`); break; }
        if (!o.chips.length || o.chips[o.chips.length - 1].t !== 'tower') bad6.push(`g${g}: tower not last: ${o.chips.map(c => c.t).join(' ')}`);
      }
      if (st.step.k === 'give') {
        awards++;
        for (const o of st.step.opts) {
          opts++;
          const n2 = CG.apply(st, who, { type: 'give', to: o });
          if (n2.lastRefused) { bad5.push(`g${g}: give to ${o} refused`); continue; }
          const gi = n2.ev.findIndex(x => x.t === 'give'), mine = n2.ev.slice(0, gi + 1);
          for (const x of mine) if (x.t === 'stash' && RES.indexOf(x.k) >= 0 && x.n < 0) bad5.push(`g${g} give ${o}: ${x.s}'s stash went down by ${-x.n} (${x.why})`);
        }
      }
      const n1 = CG.apply(st, who, a); if (n1.lastRefused) throw new Error('bot refused: ' + n1.lastRefused.why);
      const evs = n1.ev || [];
      for (const e of evs) {
        if (e.t === 'reward') {
          rewards++;
          const m = CG.mdef(e.mid);
          if (!e.crew || !e.own) { bad1.push(`g${g} ${e.mid}: reward event has no crew or own`); continue; }
          const owed = {};
          for (const s of Object.keys(e.crew)) {
            const c = e.crew[s];
            for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) {
              const w = Math.max(1, Math.ceil(e.str[s] / per) + (k === 'metal' ? CG.seam(st) : 0)) * /* v20: rich first seams, thin last ones */ (st.law && st.law.id === 'sealed' ? 2 : 1); owed[k] = (owed[k] || 0) + w;
              const got = (e.own[s] || {})[k] || 0;
              if (got !== w) bad1.push(`g${g} ${e.mid} ${s} (${c} sent): ${got} ${k}, owed ${w}`);
              const paid = evs.filter(x => x.t === 'stash' && x.s === s && x.k === k && /crew's share of/.test(x.why || '')).reduce((a2, x) => a2 + x.n, 0);
              if (paid < w) bad1.push(`g${g} ${e.mid} ${s}: ${paid} ${k} paid into the stash, owed ${w}`);
            }
            (c >= 4 ? bySize.big : bySize.small).push(sum(e.own[s]));
            if (m.job) {
              const fac = D.jobs[m.job].fac, want = Math.min(c, D.standing.sentMax);
              trChecked++; const tr = evs.filter(x => x.t === 'track' && x.s === s && x.k === fac && x.mid === e.mid).reduce((a2, x) => a2 + x.n, 0);
              if (tr !== want) bad3.push(`g${g} ${e.mid} ${s} (${c} sent): ${fac} ${tr}, expected ${want}`);
            }
          }
          for (const k of Object.keys(m.rew)) if (m.rew[k] > 0 && k !== 'goods' && k !== 'rare') { potChecked++; const wp = Math.max(k === 'metal' ? 1 : 0, /* v20 */ m.rew[k] - (owed[k] || 0)); const got = (e.pot || {})[k] || 0; if (got !== wp) bad4.push(`g${g} ${e.mid}: pot ${k} ${got}, expected at least ${wp} and the bonus ${(e.bonus || {})[k] || 0}`); }
        }
      }
      st = n1;
      if (++n > 30000) throw new Error('runaway');
    }
  } catch (e) { bad1.push(`g${g}: ${String(e.message || e).slice(0, 120)}`); }
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
ok(per > 0 && rewards > 100 && !bad1.length, `each leader's crew gets its guaranteed share, ceil(strength / ${per}) of each thing, into their stash (${rewards} rewards; ${bad1.length} wrong${bad1.length ? ': ' + bad1.slice(0, 3).join(' | ') : ''})`);
ok(bySize.big.length > 20 && avg(bySize.big) > avg(bySize.small), `the share grows with the crew (1-3 sent: ${avg(bySize.small).toFixed(2)} on average, 4 or more sent: ${avg(bySize.big).toFixed(2)}; ${bySize.big.length} big crews)`);
ok(trChecked > 100 && !bad3.length, `standing comes from your own crew: min(crew, ${D.standing.sentMax}) on the place's colour (${trChecked} checked, ${bad3.length} wrong${bad3.length ? ': ' + bad3.slice(0, 3).join(' | ') : ''})`);
ok(potChecked > 100 && !bad4.length, `the colony gets the rest in the pot (${potChecked} checked, ${bad4.length} wrong${bad4.length ? ': ' + bad4.slice(0, 3).join(' | ') : ''})`);
ok(awards >= 15 && !bad5.length, `handing out an extra never takes a crew's share (${awards} give steps, ${opts} options tried; ${bad5.length} wrong${bad5.length ? ': ' + bad5.slice(0, 3).join(' | ') : ''})`);
ok(chipCards > 200 && !bad6.length, `card chips run yours, then the colony's, then the rest, the tower last (${chipCards} cards; ${bad6.length} out of order${bad6.length ? ': ' + bad6.slice(0, 2).join(' | ') : ''})`);

async function browser() {
  const H = require('./helpers'); fs.mkdirSync(OUT, { recursive: true });
  const b = await H.launch(); const errs = [];
  for (const [w, h, seed, tag] of [[1280, 800, 71, 'desk'], [390, 844, 72, 'phone']]) {
    const mobile = w < 500;
    const pg = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=' + seed); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:guide', 'done'); }); await pg.reload();
    await pg.click('#tNew'); await pg.waitForTimeout(600);
    let r = null;
    for (let i = 0; i < 3000 && !r; i++) {
      const I = await H.info(pg); if (!I || I.over) break;
      if (!I.modal && !I.busy && I.who === I.me && I.k === 'draft' && (await pg.$('.dcard'))) {
        await pg.waitForTimeout(300);
        r = await pg.evaluate(() => {
          const out = { cards: 0, bad: [] };
          for (const c of document.querySelectorAll('.dcard')) {
            out.cards++;
            // a mixed card (Dec 22) has two ends: each reads as a card of its own after the shared words
            for (const part of c.querySelector('.end') ? [...c.querySelectorAll('.end')] : [c]) {
            const ch = (part === c ? [] : [...c.querySelectorAll('.does .chip')]).concat([...part.querySelectorAll('.chip')]), cls = ch.map(x => x.closest('.does') ? -1 /* the shared part is the card's own words, research too */ : x.classList.contains('tw') ? 3 : x.classList.contains('pot') ? 1 : x.classList.contains('mine') ? 0 : 2);
            for (let i = 1; i < cls.length; i++) if (cls[i] < cls[i - 1]) { out.bad.push(cls.join('')); break; }
            if (cls[0] !== -1 || cls.indexOf(0) < 0) out.bad.push('the card\'s words, then yours: ' + cls.join(''));
            if (!c.querySelector('.takes')) out.bad.push('does not say which jobs it takes');
            if (!part.querySelector('.cube[data-job]')) out.bad.push('no cube on the card');
            }
          }
          return out;
        });
        await pg.screenshot({ path: `${OUT}/${tag}-hand.png` });
        break;
      }
      await H.move(pg, mobile); await pg.waitForTimeout(40);
    }
    ok(r && r.cards >= 2 && !r.bad.length, `${tag}: each card's chips run its words → yours → colony → …, its cube on the card (${r ? r.cards + ' cards; ' + r.bad.slice(0, 3).join(' | ') : 'no hand found'})`);
    await pg.close();
  }
  await b.close();
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
}
(async () => {
  if (!process.argv.includes('--engine')) await browser();
  if (fails.length) { console.error(`FAIL: ${fails.length} check(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
