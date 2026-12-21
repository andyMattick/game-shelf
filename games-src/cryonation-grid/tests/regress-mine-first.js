// Regression (Andy, 2026-12-21): "the point of playing the cards is to benefit MY people first, then the colony
// second...the AI v planet repercussions are a distant 3rd". Holds, over seeded all-bot games:
//   1. every successful mission pays each leader who sent people a guaranteed share into their own stash, before any
//      split: ceil(their crew / X.haul.per) of each thing the mission brings, as stash events "your crew's share of
//      <mission>"; the reward event says who sent how many (crew), the shares (own), the pot and the bonus
//   2. the share grows with crew size: leaders who sent 3 or 4 get more on average than those who sent 1 or 2
//   3. standing from a mission comes from your own crew: its track moves by min(your crew, the mission's tr)
//   4. the colony gets the rest of the haul in the pot: pot = haul − shares, never below 0
//   5. a Czar or President split only moves the bonus: for every award option, no crew leader's stash goes down, and
//      what moves into stashes and the pot adds up to the bonus exactly ("Keep it all" and "Favour one" can no longer
//      leave a crew with nothing)
//   6. card chips in priority order: yours first (your share, your standing, land, cleaning, a find), then the
//      colony's (the pot), then the rest (the AI, danger, who splits, seats, a change in the tower's answer), and the
//      tower's colour last
//   7. the tower is a distant third: resource units moved by the planet's answers and by the tower's cards in play
//      ('tower' and 'fear' events, field res: o2, food, energy, metal, goods, rare and Aether, counted both ways) are
//      at most 20% of what missions bring in (reward events: own + pot + bonus)
// Browser (skip with --engine): at 1280x800 and 390x844 the draft cards' chips run yours → colony → … → tower last,
// the tower chip is dimmed (opacity at most 0.7); on a desk the tower box comes after your own box (#meBox) and is
// shorter than the mood box. Screenshots of both hands go to the shots dir.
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
let trChecked = 0, potChecked = 0, rewards = 0, awards = 0, opts = 0, misIn = 0, towSwing = 0, rounds = 0, chipCards = 0, noRes = 0;
const rank = c => c.t === 'tower' ? 3 : (c.t === 'res' && c.pot) ? 1 : (c.t === 'res' || c.t === 'tr' || c.t === 'land' || c.t === 'clean' || c.t === 'find') ? 0 : 2;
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
      if (st.step.k === 'award') {
        awards++;
        const step = st.step, bonus = step.bonus;
        if (!bonus) bad5.push(`g${g}: an award step with no bonus field`);
        else for (const o of step.opts) {
          opts++;
          const b = { pot: potTot(st) }; for (const s of CG.SEATS) b[s] = stashTot(st, s);
          const n2 = CG.apply(st, who, Object.assign({ type: 'award', choice: o.id }, o.x ? { x: o.x } : {}));
          if (n2.lastRefused) { bad5.push(`g${g}: ${o.id} refused`); continue; }
          let moved = potTot(n2) - b.pot;
          for (const s of CG.SEATS) { const d = stashTot(n2, s) - b[s]; if (d < 0 && step.seats.indexOf(s) >= 0) bad5.push(`g${g} ${o.id}${o.x ? ' ' + o.x : ''}: ${s}'s stash went down by ${-d}`); moved += d; }
          const want = RES.reduce((x, k) => x + (bonus[k] || 0), 0);
          if (moved !== want) bad5.push(`g${g} ${o.id}${o.x ? ' ' + o.x : ''}: moved ${moved}, the bonus is ${want}`);
        }
      }
      const n1 = CG.apply(st, who, a); if (n1.lastRefused) throw new Error('bot refused: ' + n1.lastRefused.why);
      const evs = n1.ev || [];
      for (const e of evs) {
        if (e.t === 'reward') {
          rewards++;
          const m = CG.mdef(e.mid);
          if (!e.crew || !e.own) { bad1.push(`g${g} ${e.mid}: reward event has no crew or own`); continue; }
          misIn += sum(Object.values(e.own).map(sum)) + sum(e.pot) + sum(e.bonus);
          const owed = {};
          for (const s of Object.keys(e.crew)) {
            const c = e.crew[s];
            for (const k of Object.keys(m.rew)) if (m.rew[k] > 0) {
              const w = Math.ceil(c / per); owed[k] = (owed[k] || 0) + w;
              const got = (e.own[s] || {})[k] || 0;
              if (got !== w) bad1.push(`g${g} ${e.mid} ${s} (${c} sent): ${got} ${k}, owed ${w}`);
              const paid = evs.filter(x => x.t === 'stash' && x.s === s && x.k === k && /crew's share of/.test(x.why || '')).reduce((a2, x) => a2 + x.n, 0);
              if (paid < w) bad1.push(`g${g} ${e.mid} ${s}: ${paid} ${k} paid into the stash, owed ${w}`);
            }
            (c >= 3 ? bySize.big : bySize.small).push(sum(e.own[s]));
            if (m.tr && D.TR.indexOf(m.fac) >= 0) {
              trChecked++; const tr = evs.filter(x => x.t === 'track' && x.s === s && x.k === m.fac && x.why === m.name).reduce((a2, x) => a2 + x.n, 0);
              if (tr !== Math.min(c, m.tr)) bad3.push(`g${g} ${e.mid} ${s} (${c} sent): ${m.fac} ${tr}, expected ${Math.min(c, m.tr)}`);
            }
          }
          for (const k of Object.keys(m.rew)) if (m.rew[k] > 0 && k !== 'goods' && k !== 'rare') { potChecked++; const wp = Math.max(0, m.rew[k] - (owed[k] || 0)); if (((e.pot || {})[k] || 0) !== wp) bad4.push(`g${g} ${e.mid}: pot ${k} ${(e.pot || {})[k] || 0}, expected ${wp}`); }
        }
        if (e.t === 'tower' || e.t === 'fear') { if (e.res == null) noRes++; else towSwing += Math.abs(e.res); }
      }
      if (n1.round > lastR) { rounds++; lastR = n1.round; }
      st = n1;
      if (++n > 30000) throw new Error('runaway');
    }
  } catch (e) { bad1.push(`g${g}: ${String(e.message || e).slice(0, 120)}`); }
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
ok(per > 0 && rewards > 100 && !bad1.length, `each leader's crew gets its guaranteed share, ceil(crew / ${per}) of each thing, into their stash (${rewards} rewards; ${bad1.length} wrong${bad1.length ? ': ' + bad1.slice(0, 3).join(' | ') : ''})`);
ok(bySize.big.length > 20 && avg(bySize.big) > avg(bySize.small), `the share grows with the crew (1-2 sent: ${avg(bySize.small).toFixed(2)} on average, 3-4 sent: ${avg(bySize.big).toFixed(2)}; ${bySize.big.length} big crews)`);
ok(trChecked > 100 && !bad3.length, `standing comes from your own crew: min(crew, the mission's tr) (${trChecked} checked, ${bad3.length} wrong${bad3.length ? ': ' + bad3.slice(0, 3).join(' | ') : ''})`);
ok(potChecked > 100 && !bad4.length, `the colony gets the rest in the pot (${potChecked} checked, ${bad4.length} wrong${bad4.length ? ': ' + bad4.slice(0, 3).join(' | ') : ''})`);
ok(awards > 30 && !bad5.length, `a split moves only the bonus and never takes a crew's share (${awards} award steps, ${opts} options tried; ${bad5.length} wrong${bad5.length ? ': ' + bad5.slice(0, 3).join(' | ') : ''})`);
ok(chipCards > 200 && !bad6.length, `card chips run yours, then the colony's, then the rest, the tower last (${chipCards} cards; ${bad6.length} out of order${bad6.length ? ': ' + bad6.slice(0, 2).join(' | ') : ''})`);
ok(misIn > 0 && !noRes && towSwing <= 0.2 * misIn, `the tower is a distant third: it moves ${towSwing} units against ${misIn} from missions (${misIn ? (100 * towSwing / misIn).toFixed(1) : '-'}%, at most 20%) over ${rounds} rounds${noRes ? `; ${noRes} tower/fear events without res` : ''}`);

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
          const out = { cards: 0, bad: [], dimBad: [], order: null, smaller: null };
          for (const c of document.querySelectorAll('.dcard')) {
            out.cards++;
            const ch = [...c.querySelectorAll('.chip')], cls = ch.map(x => x.classList.contains('tw') ? 3 : x.classList.contains('pot') ? 1 : x.classList.contains('mine') ? 0 : 2);
            for (let i = 1; i < cls.length; i++) if (cls[i] < cls[i - 1]) { out.bad.push(cls.join('')); break; }
            if (cls[0] !== 0) out.bad.push('first chip is not yours: ' + cls.join(''));
            const last = ch[ch.length - 1], tw = c.querySelector('.chip.tw');
            if (!last || !last.classList.contains('tw')) out.bad.push('tower chip not last');
            if (!tw) out.dimBad.push('no tower chip'); else if (+getComputedStyle(tw).opacity > 0.7) out.dimBad.push(getComputedStyle(tw).opacity);
          }
          const tw = document.getElementById('tower'), me = document.getElementById('meBox'), mood = document.getElementById('mood');
          if (innerWidth > 760) { out.order = !!(me.compareDocumentPosition(tw) & Node.DOCUMENT_POSITION_FOLLOWING); out.smaller = tw.getBoundingClientRect().height < mood.getBoundingClientRect().height; }
          return out;
        });
        await pg.screenshot({ path: `${OUT}/${tag}-hand.png` });
        break;
      }
      await H.move(pg, mobile); await pg.waitForTimeout(40);
    }
    ok(r && r.cards >= 2 && !r.bad.length, `${tag}: each card's chips run yours → colony → … → tower last (${r ? r.cards + ' cards; ' + r.bad.slice(0, 3).join(' | ') : 'no hand found'})`);
    ok(r && r.cards >= 2 && !r.dimBad.length, `${tag}: the tower chip is dimmed (${r ? r.dimBad.slice(0, 3).join(', ') : ''})`);
    if (w > 760) ok(r && r.order && r.smaller, `${tag}: the tower box sits after your own box and is smaller than the mood box (${r ? 'after: ' + r.order + ', smaller: ' + r.smaller : ''})`);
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
