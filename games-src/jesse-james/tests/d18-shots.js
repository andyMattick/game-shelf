// Andy's Dec 18 rules on a phone, portrait (390x664) and landscape (844x390), touch: the screens the lead reviewed,
// as they are in today's game (Gang v Gang, rival gangs, as setup offers it).
//   NODE_PATH=$(npm root -g) node tests/d18-shots.js [portrait|landscape]
// Both gangs: the start, horses at stables (steal or buy) and sharing money, a back trail, a double ride and its second
// ride, the best rides and Show all, the ring key, a robbery where officers wait (the die), the result and the map.
// The posse: its map, hiding an officer (button, sheet, placed), a gang's back trail seen from the posse (nothing
// drawn, a black square in the log), the reports and the game log.
// SHOTS=<dir> saves <name>-<portrait|landscape>.jpg there, on the 3D board; without it nothing is written and the run
// only checks that each screen is reached (flat map). SEC=gangs|posse runs one part.
// No longer in the game, so no longer pictured (the classic chase is hidden and Jesse alone can't be played):
//   horse-on-foot, horse-buy-steal and horse-stolen-rides-lit as Jesse's own (the gangs' are horse-gang-steal-buy and
//   horse-gang-stolen), hidden-cops-roll as the caption's die (the gangs see the die on the robbery card: rob-card-die).
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const kit = require('./play-kit.js');
const ONLY = process.argv[2], SEC = process.env.SEC;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; return c; };
const errs = [];
async function run(W, H, tag) {
  const b = await kit.launch(chromium);
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const snap = kit.shooter(p, ''), shot = async name => { if (kit.SHOTS) await sleep(900); /* the camera comes to rest */ await snap(`${name}-${tag}`); };
    const fresh = async side => { await kit.start(p, { side, speed: 0.3, fast: true, touch: true, gl: !!kit.SHOTS, store: { 'jj:wanted:g': 'true', 'jj:coach': 'false' } }); return ok(await kit.myTurn(p), `${tag}: ${side === 'l' ? 'the posse' : 'both gangs'}: my move`); };
    const has = (sel, ms) => p.waitForSelector(sel, { state: 'attached', timeout: (ms || 5000) * kit.SLOW }).then(() => true).catch(() => false);
    const into = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'nearest' }); }, sel);
    const closeSheets = () => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(x => x.click()));

    if ((!SEC || SEC === 'gangs') && await fresh('j')) {
      await shot('start-tickets');
      // the band to move at stables, on foot, with money: steal or buy horses, share the money
      const st = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos), who = __jj.gsel().who, s = JJ.STABLES.find(x => !occ.includes(x) && JJ.STOP[x].town) || JJ.STABLES.find(x => !occ.includes(x));
        for (const r of who) { sec.pos[r] = s; sec.mt[r] = false; } sec.carry[who[0]] = 300; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.vCache = null; __jj.refresh(); __jj.R.focusTurn(s); return JJ.STOP[s].name; });
      ok(await has('#horseBox') && await p.evaluate(() => /Steal horses/.test(document.querySelector('#horseBox').textContent) && /Buy horses/.test(document.querySelector('#horseBox').textContent)), `${tag}: on foot at the stables of ${st}: Steal horses or Buy horses`); await into('#horseBox'); await shot('horse-gang-steal-buy');
      ok(await has('#giveBox'), `${tag}: a rider with money beside another: Share money`); await into('#giveBox'); await shot('gold-share');
      await p.evaluate(() => [...document.querySelectorAll('#horseBox .opt')].find(x => /Steal horses/.test(x.textContent)).click());
      const stolen = await p.evaluate(() => ({ on: /Stealing ✓/.test((document.querySelector('#horseBox') || {}).textContent || ''), horse: (__jj.uiNow().dests || []).some(d => d.legs.some(L => L.tk === 'h')) }));
      ok(stolen.on && stolen.horse, `${tag}: Steal horses: taken at once, and the horse rides are lit`); await shot('horse-gang-stolen');
      await p.evaluate(() => { const g = __jj.S.game, who = __jj.gsel().who; for (const r of who) g.secret.mt[r] = true; __jj.S.gplan = null; __jj.S.vCache = null; __jj.refresh(); });
      // back trails, the outlaws' own view
      await p.tap('#backBtn'); ok(await p.evaluate(() => document.querySelector('#backBtn').getAttribute('aria-pressed') === 'true' && (__jj.uiNow().dests || []).length > 0), `${tag}: Back trail: on, its stops lit`); await shot('back-trail-robber'); await p.tap('#backBtn');
      // double ride: what it is, then the second ride after a first
      await p.tap('#freshBtn'); ok(await has('.note.dbl'), `${tag}: Double ride says what it is`); await into('.note.dbl'); await shot('double-ride-choice');
      await p.evaluate(() => { const r = document.querySelector('#rideList button[data-to]'); if (r) r.click(); }); await has('#choiceBox', 3000);
      await p.evaluate(() => { const c = document.querySelector('#choiceBox .opt.two:not(#choiceCancel):not([data-rob]):not([data-brk]):not(.off)'); if (c) c.click(); });
      const second = await p.waitForFunction(() => __jj.S.gplan && __jj.S.gplan.legs.length === 1 && !!document.querySelector('#undoBtn'), null, { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false);
      ok(second, `${tag}: after the first ride the band rides again: Undo first ride shows (${(await p.evaluate(() => document.querySelector('#hint').textContent)).slice(0, 90)})`); await shot('double-ride-second');
      await p.evaluate(() => { __jj.S.gplan = null; __jj.S.choice = null; __jj.refresh(); });
      // best rides, show all, ring key
      const n0 = await p.evaluate(() => document.querySelectorAll('#rideList button[data-to]').length);
      if (ok(await has('#showAllBtn'), `${tag}: the best rides (${n0}) have a Show all`)) { await p.evaluate(() => document.querySelector('#showAllBtn').click()); const n1 = await p.evaluate(() => document.querySelectorAll('#rideList button[data-to]').length); ok(n1 > n0, `${tag}: Show all lists every ride (${n1})`); await into('#rideList'); await shot('best-rides-show-all'); }
      ok(await p.evaluate(() => { const k = document.querySelector('#ckey'); if (k) k.scrollIntoView(); return !!k && k.offsetWidth > 0; }), `${tag}: the ring key shows`); await shot('ring-key');
      // a robbery where an officer waits, and the die lets them get away
      const job = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos), mine = JG.RIVALS[__jj.S.vGang || 0].riders;
        const j = g.jobs.find(x => JG.jobOpen(g, x.stop) && x.crew <= mine.length && !occ.includes(x.stop) && JJ.ADJ.h[x.stop].some(y => !occ.includes(y))); if (!j) return null; const from = JJ.ADJ.h[j.stop].find(y => !occ.includes(y));
        for (const r of mine) { sec.moved[r] = false; sec.pos[r] = from; sec.nc[r] = false; sec.mt[r] = true; }
        g.lsec.at = { [j.stop]: 1 }; g.cops.n = Math.max(g.cops.n || 0, 1); for (let i = 0; i < 400; i++) { g.lsec.salt = 's' + i; if (JJ.copRoll(g.lsec, g.slot, j.stop) < JJ.caughtFrom(1)) break; }
        window.__job = j.stop; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.S.vCache = null; __jj.refresh(); __jj.R.focusTurn(from); return JJ.STOP[j.stop].name; });
      if (ok(!!job, `${tag}: a job within one ride, an officer hidden in it (${job})`)) {
        await p.evaluate(() => __jj.onTap({ stop: window.__job }));
        if (ok(await has('#choiceBox [data-rob]'), `${tag}: the job comes first in the confirm`)) {
          const warn = await p.evaluate(() => document.querySelector('#choiceBox').textContent.replace(/\s+/g, ' '));
          ok(/officer/i.test(warn), `${tag}: the confirm says officers are waiting somewhere: ${(warn.match(/[^.·]*officer[^.·]*/i) || [''])[0].trim().slice(0, 110)}`); await into('#choiceBox [data-rob]'); await shot('rob-with-die');
          await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').click());
          const card = await has('#overlayRoot .jobSheet', 30000) ? await p.evaluate(() => document.querySelector('#overlayRoot .jobSheet').textContent.replace(/\s+/g, ' ')) : '';
          ok(/The die came up \d/.test(card) && /hidden officer/.test(card), `${tag}: the robbery card shows the die and the officer who was waiting: ${(card.match(/🎲.{0,170}/u) || [card.slice(0, 120)])[0]}`); await shot('rob-card-die');
        }
      }
      await closeSheets();
      await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; }); await kit.auto(p, true);
      if (ok(await has('#overlayRoot .sheet .tierBadge', 120000), `${tag}: the chase ends on the result sheet`)) { await shot('end-sheet');
        await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot .sheet button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); });
        ok(await has('#overAgain', 20000), `${tag}: Look at the map shows the map`); await shot('end-map'); }
    }
    if ((!SEC || SEC === 'posse') && await fresh('l')) {
      await shot('named-spaces-map');
      // hide an officer: the button, the sheet, and one placed
      ok(await has('#copBtn'), `${tag}: the posse has Hide an officer`); await into('#copBtn'); await shot('hidden-cops-posse-button');
      await p.tap('#copBtn'); ok(await has('#overlayRoot .copSheet [data-cop]'), `${tag}: its sheet lists the open jobs`); await shot('hidden-cops-posse-sheet');
      const at = await p.evaluate(() => { const b2 = document.querySelector('#overlayRoot .copSheet [data-cop]'), s = +b2.dataset.cop; b2.click(); return s; });
      const placed = await p.waitForFunction(s => { const g = __jj.S.game; return g.cops && g.cops.n === 1 && g.lsec.at[s] === 1 && /Your officers: /.test((document.querySelector('#copBox') || {}).textContent || ''); }, at, { timeout: 10000 * kit.SLOW }).then(() => true).catch(() => false);
      ok(placed, `${tag}: an officer is hidden, and only the posse's dock says where: ${(await p.evaluate(() => (document.querySelector('#copBox .note') || {}).textContent || '')).slice(0, 80)}`);
      if (kit.SHOTS) await p.evaluate(s => __jj.R.flyTo(s, 1.6), at); await shot('hidden-cops-posse-placed');
      // a back trail on the posse's screen: a bot band takes one; nothing is drawn, only a black square in the log
      const slot = await p.evaluate(() => { const g = __jj.S.game, JG = window.JJG, sec = g.secret; for (const who of [[0, 1, 2], [3, 4, 5], [0], [3]]) { const w = who.filter(r => JG.onMap(g, sec, r) && sec.pos[r] === sec.pos[who[0]]), L = JG.groupLegs(g, sec, w).find(x => x.tk === 'b'); if (L) { window.__bt = { t: 'ride', who: w, legs: [{ to: L.to, tk: 'b', mode: L.mode, via: L.via }] }; return g.slot; } } return 0; });
      if (ok(slot > 0, `${tag}: a bot band has a back trail to take`)) {
        // my lawmen ride first; the gangs ride when the round turns, and the first order given is the back trail
        await p.evaluate(() => { const t = setInterval(() => { const g = __jj.S.game; if (g.phase !== 'play') return clearInterval(t); if (g.turn === 0 && !__jj.S.acting && window.__bt) { const a = window.__bt; window.__bt = null; clearTimeout(__jj.S.botT); clearInterval(t); __jj.commit(0, a, true); } }, 5); });
        await kit.auto(p, true);
        const seen = await p.waitForFunction(s => { const g = __jj.S.game, e = g.log[s - 1] || g.log[s]; return !!window.__btSeen || (window.__btSeen = g.log.some(x => x && x.rides.some(r => r.tk === 'b' || (r.two && r.two.tk === 'b')))); }, slot, { timeout: 60000 * kit.SLOW }).then(() => true).catch(() => false);
        await p.evaluate(() => { window.__hold = true; }); await kit.myTurn(p, 30000);
        ok(seen, `${tag}: the posse's travel log has the back trail's square`);
        ok(await p.evaluate(() => __jj.R._debug.disp().slice(100, 106).every(x => x == null)), `${tag}: and nothing of the gangs is drawn`); await shot('back-trail-posse-view');
      }
      await p.tap('#logBtn'); ok(await p.waitForFunction(() => [...document.querySelectorAll('.logTabs [data-lt=news]')].some(x => x.offsetWidth > 0), null, { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the reports open`); await shot('reports-log');
      // (the reports are a sheet on a phone held upright, the side panel on one held sideways: the tab that shows)
      const gl = await p.evaluate(() => { const b2 = [...document.querySelectorAll('.logTabs [data-lt=log]')].find(x => x.offsetWidth > 0); if (!b2) return false; b2.click(); const b3 = [...document.querySelectorAll('.logTabs [data-lt=log]')].find(x => x.offsetWidth > 0); return !!b3 && b3.getAttribute('aria-pressed') === 'true'; });
      ok(gl, `${tag}: and the game log beside them`); await shot('reports-game-log');
    }
  } finally { await b.close(); }
}
(async () => {
  await Promise.all([[390, 664, 'portrait'], [844, 390, 'landscape']].filter(a => !ONLY || ONLY === a[2]).map(a => run(...a).catch(e => { fails++; console.log(`FAIL ${a[2]}: stopped: ${e.stack || e}`); })));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
