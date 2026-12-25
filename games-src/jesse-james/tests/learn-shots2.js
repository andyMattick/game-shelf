// The rest of the first-player findings of Dec 18 after the fixes, as they stand in today's game (Gang v Gang, rival
// gangs, as setup offers it), on a phone with touch: F13 (what the caption says while the others ride: no partner is
// named when there is none), F16 (the gangs' robbery card explains the crew, the split and what follows), F17 (that
// card's button shows on a phone held sideways), F20 (the result names the bots' personalities).
//   NODE_PATH=$(npm root -g) node tests/learn-shots2.js
// SHOTS=<dir> saves F<nn>-*.jpg there, on the 3D board; without it nothing is written and the run only checks that
// each screen is reached and still shows what the finding asked for (flat map).
// Changed with the game: F13 and F16 were found in the one-gang game, which setup no longer offers; they are looked at
// where a player meets them now, riding both rival gangs. F20's end screen was the classic chase's; it is the Gang v
// Gang result now.
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const kit = require('./play-kit.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; return c; };
const errs = [];
async function phone(W, H, tag, body) {
  const b = await kit.launch(chromium);
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const snap = kit.shooter(p, '');
    await body({ p, H, shot: async name => { if (kit.SHOTS) await sleep(700); await snap(name); }, start: async side => { await kit.start(p, { side, speed: 0.3, fast: true, touch: true, gl: !!kit.SHOTS }); return ok(await kit.myTurn(p), `${tag}: ${side === 'l' ? 'the posse' : 'both gangs'}: my move`); } }, tag);
  } finally { await b.close(); }
}
// ---- both gangs, landscape: a robbery by the whole band, then the others ride ----
const gangs = async ({ p, H, shot, start }, tag) => {
  if (!await start('j')) return;
  const job = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, s = g.secret, occ = g.pieces.slice(1).map(x => x.pos), mine = JG.RIVALS[__jj.S.vGang || 0].riders;
    const j = g.jobs.find(x => JG.jobOpen(g, x.stop) && x.crew === 3 && !occ.includes(x.stop) && JJ.ADJ.h[x.stop].some(y => !occ.includes(y))); if (!j) return null; const from = JJ.ADJ.h[j.stop].find(y => !occ.includes(y));
    for (const r of mine) { s.moved[r] = false; s.pos[r] = from; s.nc[r] = false; s.mt[r] = true; } g.lsec.at = {}; for (let i = 0; i < 300; i++) { g.lsec.salt = 's' + i; if (JJ.copRoll(g.lsec, g.slot, j.stop) < 6) break; }
    window.__job = j.stop; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.S.vCache = null; __jj.refresh(); return JJ.STOP[j.stop].name; });
  if (ok(!!job, `${tag}: a job for a crew of three within one ride (${job})`)) {
    await p.evaluate(() => __jj.onTap({ stop: window.__job }));
    if (ok(await p.waitForSelector('#choiceBox [data-rob]', { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the job comes first in the confirm`)) {
      await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').click());
      const got = await p.waitForSelector('#overlayRoot .jobSheet', { state: 'visible', timeout: 30000 * kit.SLOW }).then(() => true).catch(() => false);
      const c = got ? await p.evaluate(() => { const s = document.querySelector('#overlayRoot .jobSheet'), b2 = s.querySelector('[data-close]').getBoundingClientRect(); return { t: s.textContent.replace(/\s+/g, ' '), rows: s.querySelectorAll('ul li').length, top: Math.round(b2.top), bottom: Math.round(b2.bottom) }; }) : { t: '' };
      ok(got && c.rows === 3 && /Jesse, Frank and Jim hit /.test(c.t) && /taken/.test(c.t) && /expected/.test(c.t) && /recognized/.test(c.t) && /tracked/.test(c.t), `${tag}: F16: the robbery card names the crew, each one's share and what follows (recognized, tracked): ${c.t.slice(0, 120)}`);
      ok(got && c.top >= 0 && c.bottom <= H + 1, `${tag}: F17: its Ride on button shows on a phone held sideways (${c.top}–${c.bottom} of ${H})`); await shot('F16-F17-gang-robbery-card-landscape');
      await p.evaluate(() => { const s = document.querySelector('#overlayRoot .jobSheet'); if (s) s.scrollTop = s.scrollHeight; }); await shot('F16-gang-robbery-card-crew-and-tracked');
    }
  }
  // while the others ride: the caption names no partner (there is none)
  await p.evaluate(() => { window.__capSeen = null; const t = setInterval(() => { const g = __jj.S.game; if (g.phase !== 'play') return clearInterval(t); if (g.turn > 0 && !__jj.canAct() && __jj.R.busy() && __jj.R.watching()) { const c = document.querySelector('#capText').textContent; if (c) { window.__capSeen = c; __jj.R.freeze(true); clearInterval(t); } } }, 10); });
  await kit.auto(p, false);
  const cap = await p.waitForFunction(() => window.__capSeen, null, { timeout: 60000 * kit.SLOW }).then(h => h.jsonValue()).catch(() => null);
  ok(!!cap && !/partner/i.test(cap), `${tag}: F13: while the posse rides, the caption names no partner: "${cap || ''}"`); await shot('F13-gang-caption-no-partner');
  await p.evaluate(() => __jj.R.freeze(false));
};
// ---- the posse, portrait: played to the end by the posse's own bot moves ----
const posse = async ({ p, shot, start }, tag) => {
  if (!await start('l')) return;
  await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; }); await kit.auto(p, true);
  if (!ok(await p.waitForSelector('#overlayRoot .sheet .tierBadge', { timeout: 150000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the chase ends on the result sheet`)) return;
  await shot('F20-posse-end-screen');
  const end = await p.evaluate(() => { const s = [...document.querySelectorAll('#overlayRoot .sheet')].find(x => x.querySelector('.tierBadge')); s.scrollTop = s.scrollHeight; const h = [...s.querySelectorAll('h3')].find(x => /Who you rode with and against/.test(x.textContent)), li = h ? [...h.nextElementSibling.querySelectorAll('li')].map(x => x.textContent) : []; return { li, bots: __jj.S.game.gang.filter(x => x.persona).length }; });
  ok(end.li.length > 0 && end.li.length === end.bots && end.li.every(t => / was .+: .{10,}/.test(t)), `${tag}: F20: the result says who you rode against: each bot rider's personality in a line (${end.li.length}): ${(end.li[0] || '').slice(0, 110)}`); await shot('F20-posse-end-screen-personalities');
};
(async () => {
  await Promise.all([phone(844, 390, 'landscape', gangs), phone(390, 664, 'portrait', posse)].map(x => x.catch(e => { fails++; console.log(`FAIL stopped: ${e.stack || e}`); })));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
