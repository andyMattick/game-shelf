// Bots are always watchable (Andy's rule, Nov 29, 2026): every other rider's move shows pick -> route -> ride, one
// after another, about a second a beat on the board's own clock; your own moves skip the beats; Skip, a tap and
// Fast bots speed it up; a pause freezes it; the posse sees the gangs' travel-log beat.
// Today's game (Gang v Gang, rival gangs, as setup offers it): I ride both gangs and the five bot lawmen are watched;
// then I ride the posse and the bot gangs' round is watched.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js
// The two sizes run side by side on the flat map (GL=1: the 3D board). SHOTS=<dir> saves after-pacing-route-<size>.jpg
// and after-posse-turn-desktop.jpg there.
const { chromium } = require('playwright');
const kit = require('./play-kit.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const myTurn = kit.myTurn;
// all of my orders for this round (both gangs: each band is an order), each given when the one before has played
async function rideMine(p) { for (let k = 0; k < 14; k++) { if (!await p.evaluate(() => { const g = __jj.S.game; return g.phase === 'play' && g.turn === 0; })) return true; if (!await myTurn(p, 30000)) return false; if (!await p.evaluate(() => __jj.S.game.turn === 0)) return true; await kit.moveMine(p); await p.waitForFunction(() => !__jj.S.acting, null, { timeout: 30000 }); } return false; }
// the board's steps as they play, noted inside the page on every change (the page's own clock, so nothing is missed
// between two looks from outside): { kind, gt (board clock), turn }
const watchSteps = p => p.evaluate(() => { window.__steps = []; let was = ''; clearInterval(window.__stepT); window.__stepT = setInterval(() => { const R = __jj.R, k = R._debug.step().kind || ''; if (k !== was) { was = k; if (k) window.__steps.push({ kind: k, gt: R._debug.t(), turn: __jj.S.game.turn }); } }, 8); });
function beats(L) { const by = new Map(); for (const x of L) { if (!by.has(x.seq)) by.set(x.seq, []); by.get(x.seq).push(x); } return [...by.values()].map(xs => ({ seq: xs[0].seq, kind: xs[0].kind, stages: xs.map(x => x.stage).join('>'), t: Object.fromEntries(xs.map(x => [x.stage, x.gt])) })); }
// my own robbery card opens while my ride plays back and lies over the board and Skip: a player closes it first
const shut = p => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click()));
const roundDone = (p, ms) => p.waitForFunction(() => { const g = __jj.S.game; return g.phase !== 'play' || (g.turn === 0 && !__jj.R.busy()); }, null, { timeout: ms, polling: 100 }).then(() => true).catch(() => false);
const errs = [];
async function size(W, H, tag) {
  const browser = await kit.launch(chromium);
  try {
    const p = await browser.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const shot = kit.shooter(p, '');
    await kit.start(p, { side: 'j' });
    ok(await myTurn(p), `${tag}: my first move`);
    await p.evaluate(() => { window.__jjSeqLog = []; }); await watchSteps(p);
    ok(await rideMine(p), `${tag}: both my gangs gave their orders`);
    let seen = false; const t0 = Date.now();
    while (Date.now() - t0 < 90000) { const k = await p.evaluate(() => __jj.R._debug.step().kind); if (k === 'route' && !seen) { seen = true; await shot(`after-pacing-route-${tag}`); } if (await p.evaluate(() => { const g = __jj.S.game; return g.phase !== 'play' || (g.turn === 0 && !__jj.R.busy()); })) break; await sleep(120); }
    const B = beats(await p.evaluate(() => window.__jjSeqLog)), steps = await p.evaluate(() => window.__steps);
    const law = B.filter(b => b.kind === 'law'), stay = B.filter(b => b.kind === 'stay');
    // my own orders: every step the board played before the first lawman got ready
    const first = law.length ? law[0].t.select : Infinity, mine = steps.filter(s => s.gt < first).map(s => s.kind);
    ok(mine.includes('move') && !mine.includes('pick') && !mine.includes('route'), `${tag}: my own rides skip the beats (${mine.join(', ')})`);
    ok(law.length >= 2 && law.length + stay.length === 5 && law.every(b => b.stages === 'select>target>move'), `${tag}: each of the 5 lawmen shows pick > route > ride (${law.map(b => b.stages).join(', ')}${stay.length ? '; ' + stay.length + ' could not ride and waited' : ''})`);
    const gaps = law.map(b => [b.t.target - b.t.select, b.t.move - b.t.target]);
    ok(gaps.every(([a, b]) => a >= 0.75 && a <= 1.3 && b >= 0.75 && b <= 1.3), `${tag}: beats about a second each on the board clock (${gaps.map(g => g.map(x => x.toFixed(2)).join('/')).join(' ')})`);
    ok(law.every((b, i) => i === 0 || b.t.select >= law[i - 1].t.move), `${tag}: one rider after another`);
    ok(seen, `${tag}: the route beat was seen on the board`);
    if (tag === 'desktop') {
      // Skip: the rest of the sequence at once
      ok(await rideMine(p), 'my second round of orders'); await p.waitForFunction(() => __jj.R.watching(), null, { timeout: 60000 });
      await shut(p); await p.waitForSelector('#skipBtn:not(.hidden)', { timeout: 30000 }); await p.click('#skipBtn');
      const s0 = Date.now(); await roundDone(p, 60000); ok(Date.now() - s0 < 10000, 'Skip plays the rest of the round at once (' + (Date.now() - s0) + ' ms)');
      // a tap skips one step
      ok(await rideMine(p), 'my third round of orders'); await p.waitForFunction(() => __jj.R._debug.step().kind === 'pick', null, { timeout: 60000, polling: 30 });
      await shut(p); const q0 = await p.evaluate(() => __jj.R._debug.step().q); await p.mouse.click(400, 400); await sleep(400);
      const st1 = await p.evaluate(() => __jj.R._debug.step()); ok(st1.kind !== 'pick' && st1.q <= q0, 'a tap on the board skips one step (' + st1.kind + ')');
      // pause freezes it
      const busy = await p.waitForFunction(() => __jj.R.busy() && __jj.R.watching(), null, { timeout: 60000, polling: 30 }).then(() => true).catch(() => false);
      ok(busy, 'the lawmen are still riding when the pause comes');
      if (busy) { await p.click('#pauseBtn'); const a = await p.evaluate(() => [__jj.R._debug.t(), __jj.S.game.fx.seq]); await sleep(1500); const b = await p.evaluate(() => [__jj.R._debug.t(), __jj.S.game.fx.seq]); ok(a[0] === b[0] && a[1] === b[1], 'a pause freezes the sequence'); await p.click('#gsResume'); }
      await p.waitForSelector('#skipBtn:not(.hidden)', { timeout: 30000 }).then(() => p.click('#skipBtn')).catch(() => {}); // the rest of this round is not what is measured
      // Fast bots
      await roundDone(p, 60000); await p.evaluate(() => localStorage.setItem('jj:fast', 'true'));
      await p.evaluate(() => { window.__jjSeqLog = []; }); ok(await rideMine(p), 'my fourth round of orders');
      await roundDone(p, 90000);
      const F = beats(await p.evaluate(() => window.__jjSeqLog)).filter(b => b.kind === 'law');
      const fg = F.map(b => b.t.target - b.t.select); ok(F.length >= 2 && F.every(b => b.stages === 'select>target>move') && fg.every(x => x < 0.6), 'Fast bots: same beats, shorter (' + fg.map(x => x.toFixed(2)).join(' ') + ')');
    }
  } finally { await browser.close(); }
}
(async () => {
  await Promise.all([[1280, 800, 'desktop'], [390, 844, 'phone']].map(a => size(...a).catch(e => { fails++; console.log(`FAIL ${a[2]}: stopped: ${e.stack || e}`); })));
  // the posse's screen: the gangs' rides show as a travel-log beat
  const browser = await kit.launch(chromium);
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push('posse: ' + e.message));
    await p.addInitScript(() => { window.__jjSeqLog = []; });
    await kit.start(p, { side: 'l', fast: true });
    ok(await myTurn(p), 'posse: my first move');
    const B = beats(await p.evaluate(() => window.__jjSeqLog)).filter(b => b.kind === 'gang');
    ok(B.length >= 1 && B.every(b => /^log/.test(b.stages)), 'posse: the gangs\' rides show as a travel-log beat (' + B.map(b => b.stages).join(', ') + ')');
    ok(await p.evaluate(() => __jj.R._debug.disp().slice(100, 106).every(x => x == null)), 'posse: and no gang rider is drawn');
    await kit.shooter(p, '')('after-posse-turn-desktop');
  } catch (e) { fails++; console.log('FAIL posse: stopped: ' + (e.stack || e)); } finally { await browser.close(); }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
