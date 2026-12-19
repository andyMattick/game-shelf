// Bots are always watchable (Andy's rule, Nov 29, 2026): every other rider's move shows pick -> route -> ride, one
// after another, about a second a beat on the board's own clock; your own moves skip the beats; Skip, a tap and
// Fast bots speed it up; a pause freezes it; the posse sees Jesse's travel-log beat.
//   NODE_PATH=$(npm root -g) node tests/pacing-test.js
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const URL = require('./serve.js').url;
const myTurn = (p, ms = 300000) => p.waitForFunction(() => { const g = __jj.S.game; if (g.phase !== 'play' || __jj.R.busy()) return false; const pl = g.players.find(q => q.pieces.includes(g.turn)); return !pl.bot; }, null, { timeout: ms, polling: 200 });
// my own ride can rob a bank (Dec 19: robberies are common now): its card is closed with its own button before we tap Skip
const closeCards = p => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(b => b.click()));
const moveMine = p => p.evaluate(() => { const g = __jj.S.game; __jj.commit(g.turn, __jj.JJ.botAction(g, g.turn)); });
function beats(L) { const by = new Map(); for (const x of L) { if (!by.has(x.seq)) by.set(x.seq, []); by.get(x.seq).push(x); } return [...by.values()].map(xs => ({ seq: xs[0].seq, kind: xs[0].kind, stages: xs.map(x => x.stage).join('>'), t: Object.fromEntries(xs.map(x => [x.stage, x.gt])) })); }
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const errs = [];
  for (const [W, H, tag] of [[1280, 800, 'desktop'], [390, 844, 'phone']]) {
    const p = await browser.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.click('#lawPick [data-n="2"]'); await p.click('#startBots'); await sleep(500);
    await myTurn(p); await p.evaluate(() => { window.__jjSeqLog = []; }); await moveMine(p);
    let shot = false; const t0 = Date.now();
    while (Date.now() - t0 < 120000) { const k = await p.evaluate(() => __jj.R._debug.step().kind); if (k === 'route' && !shot) { await p.screenshot({ path: `${__dirname}/shots/after-pacing-route-${tag}.jpg`, quality: 80 }); shot = true; } if (await p.evaluate(() => { const g = __jj.S.game; return g.turn === 0 && !__jj.R.busy(); })) break; await sleep(150); }
    const B = beats(await p.evaluate(() => window.__jjSeqLog));
    const mine = B.filter(b => b.kind === 'jesse'), law = B.filter(b => b.kind === 'law');
    ok(mine.length >= 1 && mine.every(b => b.stages === 'move' || b.stages === 'move>rob'), `${tag}: my own ride skips the beats (${mine.map(b => b.stages).join(', ')})`);
    ok(law.length >= 2 && law.every(b => b.stages === 'select>target>move'), `${tag}: each lawman shows pick > route > ride (${law.map(b => b.stages).join(', ')})`);
    const gaps = law.map(b => [b.t.target - b.t.select, b.t.move - b.t.target]);
    ok(gaps.every(([a, b]) => a >= 0.75 && a <= 1.3 && b >= 0.75 && b <= 1.3), `${tag}: beats about a second each on the board clock (${gaps.map(g => g.map(x => x.toFixed(2)).join('/')).join(' ')})`);
    ok(law.every((b, i) => i === 0 || b.t.select >= law[i - 1].t.move), `${tag}: one rider after another`);
    ok(shot, `${tag}: the route beat was caught on camera`);
    if (tag === 'desktop') {
      // Skip: the rest of the sequence at once
      await moveMine(p); await p.waitForFunction(() => __jj.R.watching(), null, { timeout: 60000 });
      await p.waitForSelector('#skipBtn:not(.hidden)', { timeout: 30000 }); await closeCards(p); await p.click('#skipBtn');
      const s0 = Date.now(); await myTurn(p, 60000); ok(Date.now() - s0 < 10000, 'Skip plays the rest of the round at once (' + (Date.now() - s0) + ' ms)');
      // a tap skips one step
      await myTurn(p); await moveMine(p); await p.waitForFunction(() => __jj.R._debug.step().kind === 'pick', null, { timeout: 60000 });
      await closeCards(p); const q0 = await p.evaluate(() => __jj.R._debug.step().q); await p.mouse.click(400, 400); await sleep(400);
      const st1 = await p.evaluate(() => __jj.R._debug.step()); ok(st1.kind !== 'pick' && st1.q <= q0, 'a tap on the board skips one step (' + st1.kind + ')');
      // pause freezes it
      await p.waitForFunction(() => __jj.R.busy(), null, { timeout: 60000 }).catch(() => {});
      if (await p.evaluate(() => __jj.R.busy())) { await p.click('#pauseBtn'); const a = await p.evaluate(() => __jj.R._debug.t()); await sleep(1500); const b = await p.evaluate(() => __jj.R._debug.t()); ok(a === b, 'a pause freezes the sequence'); await p.click('#gsResume'); }
      // Fast bots
      await p.evaluate(() => localStorage.setItem('jj:fast', 'true'));
      await myTurn(p); await p.evaluate(() => { window.__jjSeqLog = []; }); await moveMine(p);
      await p.waitForFunction(() => { const g = __jj.S.game; return g.turn === 0 && !__jj.R.busy(); }, null, { timeout: 120000 });
      const F = beats(await p.evaluate(() => window.__jjSeqLog)).filter(b => b.kind === 'law');
      const fg = F.map(b => b.t.target - b.t.select); ok(F.length && F.every(b => b.stages === 'select>target>move') && fg.every(x => x < 0.6), 'Fast bots: same beats, shorter (' + fg.map(x => x.toFixed(2)).join(' ') + ')');
    }
    await p.close();
  }
  // the posse's screen: Jesse's ride shows as a travel-log beat
  {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); }); await p.reload();
    await p.evaluate(() => { window.__jjSeqLog = []; });
    await p.click('#lawPick [data-n="2"]'); await p.click('#sidePick [data-s=l]'); await p.click('#startBots');
    await myTurn(p); await sleep(300);
    const B = beats(await p.evaluate(() => window.__jjSeqLog)).filter(b => b.kind === 'jesse');
    ok(B.length >= 1 && B.every(b => /^log/.test(b.stages)), 'posse: Jesse\'s ride shows as a travel-log beat (' + B.map(b => b.stages).join(', ') + ')');
    await p.screenshot({ path: `${__dirname}/shots/after-posse-turn-desktop.jpg`, quality: 80 });
    await p.close();
  }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
