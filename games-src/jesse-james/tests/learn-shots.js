// The first-player findings of Dec 18, after the fixes, as they stand in today's game (Gang v Gang, rival gangs, as
// setup offers it): one phone screen per finding (390x664 portrait or 844x390 landscape, touch), named by finding number.
//   NODE_PATH=$(npm root -g) node tests/learn-shots.js
// SHOTS=<dir> saves F<nn>-*.jpg there, on the 3D board; without it nothing is written and the run only checks that
// each screen is reached and still shows what the finding asked for (flat map). learn-shots2.js has F13, F16, F17, F20.
// Findings about screens no longer in the game (the classic chase is hidden and Jesse alone can't be played), so no
// longer pictured: F03 (the posse tour's map-marks step: the tour has none now), F05 (Jesse's on-foot chip and Steal a
// horse; the gangs' horses are in d18-shots.js), F07 (Jesse's Recognized card; the gangs' wanted note is in shots.js),
// F08 (the Caught screen), F19 (Jesse's labelled chips).
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const kit = require('./play-kit.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; return c; };
const errs = [];
async function phone(W, H, tag, body) {
  const b = await kit.launch(chromium);
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const snap = kit.shooter(p, ''), T = { p, W, H,
      shot: async name => { if (kit.SHOTS) await sleep(700); await snap(name); },
      start: async side => { await kit.start(p, { side, speed: 0.3, fast: true, touch: true, gl: !!kit.SHOTS }); return ok(await kit.myTurn(p), `${tag}: ${side === 'l' ? 'the posse' : 'both gangs'}: my move`); },
      has: (sel, ms) => p.waitForSelector(sel, { state: 'visible', timeout: (ms || 5000) * kit.SLOW }).then(() => true).catch(() => false),
      // the tour is in the ☰ menu (Dec 22); Next until the step wanted
      tour: async () => { await p.tap('#menuBtn'); await p.tap('#mTour'); return T.has('#coach'); },
      tourTo: async id => { for (let i = 0; i < 12; i++) { const s = await p.evaluate(() => document.querySelector('#coach').dataset.step); if (s === id) return true; if (!await p.$('#coach [data-next]')) return false; await p.tap('#coach [data-next]'); await p.waitForFunction(x => document.querySelector('#coach').dataset.step !== x, s, { timeout: 5000 * kit.SLOW }).catch(() => {}); } return false; },
      // the tour's card and its buttons are inside the screen
      card: () => p.evaluate(([w, h]) => { const c = document.querySelector('#coach'), r = c.getBoundingClientRect(), bs = [...c.querySelectorAll('button')].filter(x => x.offsetWidth > 0).map(x => x.getBoundingClientRect()); return { fits: r.top >= -1 && r.left >= -1 && r.bottom <= h + 1 && r.right <= w + 1 && bs.length > 0 && bs.every(q => q.top >= 0 && q.bottom <= h + 1), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }, [W, H]),
      quiet: () => p.evaluate(() => { __jj.endTour(); __jj.S.choice = null; __jj.S.gplan = null; document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(x => x.click()); __jj.refresh(); }) };
    await body(T, tag);
  } finally { await b.close(); }
}
const portrait = async (T, tag) => {
  const { p, H } = T;
  // ---- both gangs, portrait ----
  if (await T.start('j')) {
    ok(await T.tour(), `${tag}: the guided tour starts from ☰`);
    let c = await T.card(); ok(c.fits, `${tag}: F02: the tour's first card fits the screen, buttons and all (${c.top}–${c.bottom} of ${H})`); await T.shot('F02-tour-card-fits-1');
    ok(await T.tourTo('jobs') && (c = await T.card()).fits, `${tag}: F02: so does the jobs step (${c.top}–${c.bottom})`); await T.shot('F02-tour-card-fits-jobs');
    const dockTop = await p.evaluate(() => Math.round(document.querySelector('#dock').getBoundingClientRect().top));
    ok(await T.tourTo('try') && (c = await T.card()).fits && c.bottom <= dockTop + 1, `${tag}: F02: on "Try it now" the card sits above the dock, where the rides are (card ${c.top}–${c.bottom}, dock from ${dockTop})`); await T.shot('F02-tour-card-try-at-top');
    await T.quiet();
    const map = await p.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(), q = document.querySelector('#camBar').getBoundingClientRect(); return { w: Math.round(s.width), h: Math.round(s.height), beside: q.height > q.width && q.top < s.bottom && q.bottom > s.top && (q.left >= s.right - 1 || q.right <= s.left + 1) }; });
    ok(map.h > 0 && map.beside, `${tag}: F09: the camera buttons stand in a column beside the map, not in a row under it (map ${map.w}x${map.h})`); await T.shot('F09-portrait-map-bigger');
    // the dock's first line is "👉 Now:", and the 💡 line follows Double ride and Back trail
    const now = () => p.evaluate(() => document.querySelector('#hint').textContent.slice(0, 120)), line = () => p.evaluate(() => (document.querySelector('#coachLine .go2') || {}).textContent || '');
    ok(/^👉 Now: /.test(await now()), `${tag}: the dock's first line says what to tap: "${(await now()).slice(0, 70)}"`);
    const l0 = await line(); await p.tap('#freshBtn'); const l1 = await line();
    ok(await T.has('.note.dbl') && /^💡 /.test(l1), `${tag}: F18: Double ride on: it says what it is, and the 💡 line stays ("${l0.slice(0, 50)}" then "${l1.slice(0, 50)}")`); await T.shot('F18-double-ride-advice');
    // F01: after a first ride, only the rides a second step allows
    // (the first ride is taken by horse: what a second step may be then is the same in every chase)
    await p.evaluate(() => { const g = __jj.S.game; for (const r of __jj.gsel().who) g.secret.mt[r] = true; __jj.S.vCache = null; __jj.refresh(); const d = (__jj.uiNow().dests || []).find(x => x.legs.some(L => L.tk === 'h')); if (d) __jj.onTap({ stop: d.to }); }); await T.has('#choiceBox', 3000);
    const firstTk = await p.evaluate(() => { const c2 = [...document.querySelectorAll('#choiceBox .opt.two:not(#choiceCancel):not([data-rob]):not([data-brk]):not(.off)')].find(x => /Horse/.test(x.textContent)); if (c2) c2.click(); return __jj.S.gplan && __jj.S.gplan.legs[0] && __jj.S.gplan.legs[0].tk; });
    const sec = await p.evaluate(() => ({ legs: __jj.S.gplan.legs.length, lit: [...new Set((__jj.uiNow().dests || []).flatMap(d => d.legs.map(L => L.tk)))], list: [...document.querySelectorAll('#rideList button[data-to]')].map(x => x.firstChild.textContent), hint: document.querySelector('#hint').textContent.slice(0, 140) }));
    ok(firstTk === 'h' && sec.legs === 1 && sec.list.length > 0 && sec.lit.length > 0 && sec.lit.every(k => k === 'w') && sec.list.every(t => / on foot/.test(t)), `${tag}: F01: after a first ride by horse every second ride is on foot, lit stops and Best rides alike (${sec.lit.join(',')}; ${sec.list.length} listed): "${sec.hint.slice(0, 80)}"`); await T.shot('F01-double-ride-second-step');
    // and the other way round: every stop Double ride offers on foot as a first ride has a second ride to pick
    await p.evaluate(() => { const u = document.querySelector('#undoBtn'); if (u) u.click(); });
    const dead = []; let walks = 0;
    for (const to of await p.evaluate(() => (__jj.uiNow().dests || []).filter(d => d.legs.some(L => L.tk === 'w')).map(d => d.to))) {
      await p.evaluate(t => __jj.onTap({ stop: t }), to); if (!await T.has('#choiceBox', 3000)) continue;
      if (!await p.evaluate(() => { const c2 = [...document.querySelectorAll('#choiceBox .opt.two:not(#choiceCancel):not([data-rob]):not([data-brk]):not(.off)')].find(x => /foot/i.test(x.textContent)); if (c2) c2.click(); return !!c2 && __jj.S.gplan.legs.length === 1; })) { await p.evaluate(() => { __jj.S.choice = null; __jj.refresh(); }); continue; }
      walks++; const st = await p.evaluate(() => ({ lit: (__jj.uiNow().dests || []).length, list: document.querySelectorAll('#rideList button[data-to]').length, at: __jj.JJ.STOP[__jj.S.gplan.legs[0].to].name, from: __jj.JJ.STOP[__jj.gsel().at].name, hint: document.querySelector('#hint').textContent.slice(0, 110) }));
      if (!st.lit && !st.list) dead.push(`${st.from} → ${st.at}`);
      await p.evaluate(() => { const u = document.querySelector('#undoBtn'); if (u) u.click(); });
    }
    ok(walks > 0 && !dead.length, `${tag}: F01: every first ride on foot (${walks}) leaves a second ride to pick${dead.length ? `: not ${dead.join(', ')} (nothing lit, no ride listed, the dock still says "pick the second ride")` : ''}`);
    await T.quiet();
    await p.tap('#backBtn'); const l2 = await line(); ok(await p.evaluate(() => document.querySelector('#backBtn').getAttribute('aria-pressed') === 'true') && /^💡 /.test(l2), `${tag}: F18: Back trail on, the 💡 line stays: "${l2.slice(0, 70)}"`); await T.shot('F18-back-trail-advice-and-key'); await p.tap('#backBtn');
    // F10: on a touch screen a ride takes two taps, with a way back
    await p.tap('#rideList button[data-to]'); ok(await T.has('#choiceBox') && await T.has('#choiceCancel') && await p.evaluate(() => __jj.S.game.fx.seq === 1 || !__jj.S.acting), `${tag}: F10: a tap on a ride asks how to go, with ✕ Not this one`); await T.shot('F10-ride-confirm');
    await T.quiet();
    // F06: a robbery opens one card with the die
    const job = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, s = g.secret, occ = g.pieces.slice(1).map(x => x.pos), mine = JG.RIVALS[__jj.S.vGang || 0].riders;
      const j = g.jobs.find(x => JG.jobOpen(g, x.stop) && x.crew <= mine.length && !occ.includes(x.stop) && JJ.ADJ.h[x.stop].some(y => !occ.includes(y))); if (!j) return null; const from = JJ.ADJ.h[j.stop].find(y => !occ.includes(y));
      for (const r of mine) { s.moved[r] = false; s.pos[r] = from; s.nc[r] = false; s.mt[r] = true; } g.lsec.at = {}; for (let i = 0; i < 300; i++) { g.lsec.salt = 's' + i; if (JJ.copRoll(g.lsec, g.slot, j.stop) < 6) break; }
      window.__job = j.stop; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.S.vCache = null; __jj.refresh(); return JJ.STOP[j.stop].name; });
    if (ok(!!job, `${tag}: a job within one ride (${job})`)) {
      await p.evaluate(() => __jj.onTap({ stop: window.__job })); ok(await T.has('#choiceBox [data-rob]'), `${tag}: F06: the job comes first in the confirm`); await T.shot('F06-rob-choice');
      await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').click());
      const n = await T.has('#overlayRoot .jobSheet', 30000) ? await p.evaluate(() => ({ cards: document.querySelectorAll('#overlayRoot .overlay').length, t: document.querySelector('#overlayRoot .jobSheet').textContent.replace(/\s+/g, ' ') })) : { cards: 0, t: '' };
      ok(n.cards === 1 && /The die came up \d/.test(n.t) && /taken/.test(n.t) && /recognized/.test(n.t), `${tag}: F06: one card for the robbery, with the die, the take and what follows: ${n.t.slice(0, 110)}`); await T.shot('F06-robbery-card-with-die');
    }
    await T.quiet();
    // F04, F21: How to play
    await p.tap('#menuBtn'); await p.tap('#mRules'); const how = await T.has('#overlayRoot .sheet') ? await p.evaluate(() => document.querySelector('#overlayRoot .sheet').textContent) : '';
    ok(/Gang v Gang/.test(how) && /Help on the board/.test(how), `${tag}: F04, F21: How to play: the game played and the help on the board`);
    { const d = how.match(/.{0,50}\b(Nov|Dec)\.? \d.{0,30}/g) || []; ok(!d.length, `${tag}: F04: How to play has no dates in it${d.length ? ': "…' + d.join('…" "…').replace(/\s+/g, ' ') + '…"' : ''}`); } await T.shot('F04-F21-how-to-play');
  }
  // ---- the posse, portrait ----
  if (await T.start('l')) {
    ok(/^Round 1/.test(await p.evaluate(() => document.querySelector('#roundBox').textContent)), `${tag}: F12: "Round 1" on the posse's first turn`); await T.shot('F12-posse-round-1');
    ok(await T.tour() && await T.tourTo('riders') && (await T.card()).fits, `${tag}: F11: the posse tour's step on its lawmen fits the screen`); await T.shot('F11-posse-tour-lawmen');
    await T.quiet();
    const cop = await T.has('#copBtn') ? await p.evaluate(() => { const b2 = document.querySelector('#copBtn'); b2.scrollIntoView({ block: 'nearest' }); return b2.textContent; }) : '';
    ok(/Any open job · 1 stagecoach ticket · doesn't use your ride/.test(cop), `${tag}: F11: Hide an officer says what it takes: "${cop.slice(0, 90)}"`); await T.shot('F11-hide-officer-button');
    await p.tap('#copBtn'); const sh = await T.has('#overlayRoot .copSheet') ? await p.evaluate(() => document.querySelector('#overlayRoot .copSheet').textContent) : '';
    ok(/pays a stagecoach ticket, and it doesn't use his ride/.test(sh), `${tag}: F11: and its sheet says the same`); await T.shot('F11-hide-officer-sheet');
  }
};
const landscape = async (T, tag) => {
  const { p, H } = T;
  // ---- both gangs, landscape ----
  if (!await T.start('j')) return;
  ok(await T.tour() && await T.tourTo('band') && (await T.card()).fits, `${tag}: F14: the tour's step on bands fits a phone held sideways`); await T.shot('F14-gang-tour-bands'); await T.quiet();
  await p.evaluate(() => { const g = __jj.S.game, who = __jj.gsel().who; for (const r of who) g.secret.mt[r] = true; __jj.S.vCache = null; __jj.refresh(); const b2 = [...document.querySelectorAll('#rideList button[data-to]')].find(x => /by horse/.test(x.textContent)); if (b2) b2.click(); });
  const ways = await T.has('#choiceBox') ? await p.evaluate(() => [...document.querySelectorAll('#choiceBox .opt.two:not(#choiceCancel)')].map(x => x.textContent.replace(/\s+/g, ' '))) : [];
  ok(ways.some(t => /Horse.*Your horses · free/.test(t)), `${tag}: F14: the ride buttons say horses are free: ${ways.slice(0, 2).join(' | ').slice(0, 150)}`); await T.shot('F14-gang-ride-buttons-horses-free');
  await T.quiet();
  const line = await p.evaluate(() => { const l = document.querySelector('#coachLine'); return l && !l.classList.contains('hidden') ? (l.querySelector('.go2') || {}).textContent || '' : ''; });
  ok(/^💡 /.test(line), `${tag}: F15: the 💡 line shows on a phone held sideways: "${line.slice(0, 90)}"`); await T.shot('F15-gang-advice');
  // F17: a tall card keeps its button in view
  await p.tap('#menuBtn'); await p.tap('#mRules');
  const btn = await T.has('#overlayRoot .sheet [data-close]') ? await p.evaluate(() => { const r = document.querySelector('#overlayRoot .sheet [data-close]').getBoundingClientRect(), s = document.querySelector('#overlayRoot .sheet'); return { top: Math.round(r.top), bottom: Math.round(r.bottom), tall: s.scrollHeight > s.clientHeight }; }) : null;
  ok(btn && btn.tall && btn.top >= 0 && btn.bottom <= H + 1, `${tag}: F17: How to play is taller than the screen and its button stays in view (${btn && btn.top}–${btn && btn.bottom} of ${H})`); await T.shot('F17-landscape-tall-card-button-shows');
};
(async () => {
  await Promise.all([phone(390, 664, 'portrait', portrait), phone(844, 390, 'landscape', landscape)].map(x => x.catch(e => { fails++; console.log(`FAIL stopped: ${e.stack || e}`); })));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
