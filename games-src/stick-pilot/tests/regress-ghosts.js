// node tests/regress-ghosts.js [shot.png]: your best flight on a route comes back as a ghost to race. Needs Playwright.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), bad = [], ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad.push(m); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 } }), open = async () => { const p = await ctx.newPage(); p.on('pageerror', e => bad.push(e.message)); await p.goto('file://' + path.join(__dirname, '..', 'index.html')); await p.waitForTimeout(300); return p; };
  // carry the plane along the route at a set speed, half way read the race, then stop on the runway
  const fly = (p, speed, o = {}) => p.evaluate(({ speed, o }) => {
    const G = StickPilot, to = 1; G.manual(true); G.state = { exam: 3, flights: 1, fares: 9, level: 3, cash: 3000, at: 0, pilot: o.pilot || 'Peg Lines', jobs: [{ who: 'Ada Reed', type: 'nervous', to, wx: 'breezy', con: null, party: 0, pay: 200, limit: 999 }] }; G.hangar();
    const card = document.getElementById('panel').innerText; document.querySelector('[data-j="0"]').click(); const f = G.flight, end = G.STRIPS[to].x; f.ev = []; f.end = 'none'; f.bug = null; f.alien = 0; let half = null;
    while (f.x < end) { f.onG = false; f.flown = true; f.y = G.ground(f.x) + 60; f.vy = 0; f.th = .04; f.om = 0; f.vf = speed; f.fuel = 80; f.eng = 'ok'; f.nerve = 100; /* carried past the rings: this is about the ghost */ G.step(1 / 120); if (!half && f.x > end * .5) { half = 1; if (o.stop) return { card }; } }
    f.over = { kind: o.crash ? 'crash' : 'landed', cause: 'hit a cow', strip: o.strip ?? to }; f.maxSink = 2; G.finish(); return { card, t: f.air, rec: f.rec.length, bill: document.getElementById('panel').innerText, ms: G.state.ms.ghost };
  }, { speed, o });
  let p = await open(), r = await fly(p, 40); ok(!/ghost/.test(r.card) && /First time on this route: \d+ seconds/.test(r.bill), 'the first flight sets the time'); const t1 = Math.round(r.t);
  r = await fly(p, 36); ok(r.card.includes(`Peg Lines did this in ${t1} seconds`) && /Beat it for \$20/.test(r.card), 'next time the card offers the race and the prize'); ok(/Your ghost got here \d+\.\d seconds sooner/.test(r.bill) && !/You beat/.test(r.bill), 'slower: told by how much, nothing lost');
  r = await fly(p, 60, { strip: 2 }); ok(!/You beat/.test(r.bill), 'fast to the wrong runway does not count'); r = await fly(p, 60, { crash: 1 }); ok(!/You beat/.test(r.bill), 'nor does a crash');
  r = await fly(p, 50, { pilot: 'Gus Poole' }); ok(/You beat the ghost of Peg Lines by \d+\.\d seconds/.test(r.bill) && /\$20/.test(r.bill) && r.ms, 'faster: paid, and a milestone');
  await p.close(); p = await open(); r = await fly(p, 45); ok(/Gus Poole did this in/.test(r.card), 'the new best is kept after closing the game');
  await fly(p, 46, { stop: 1 }); await p.evaluate(() => StickPilot.manual(false)); await p.waitForTimeout(700); const g = await p.innerText('#goalt'); ok(/\ds behind your ghost/.test(g), 'in the air it says how far behind you are: ' + g); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await b.close(); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'PASS ghosts'); process.exit(bad.length ? 1 : 0);
})();
