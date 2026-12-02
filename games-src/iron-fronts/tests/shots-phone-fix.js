// NODE_PATH=$(npm root -g) node tests/shots-phone-fix.js <before|after> [portrait|landscape|desktop] [eastern|pacific]
// Screenshots for the phone layout fix: weather over a crowded front (home fit and close), the attacker's orders with
// decoys, and the defender's telegram with its intel pins. Saved as tests/shots/phone-fix-<tag>-<device>-<theater>-*.jpg
const { chromium } = require('playwright');
const { watch, sleep, URL } = require('./helpers.js');
const E = require('../engine.js'), Bots = require('../bots.js');
const TAG = process.argv[2] || 'before';
const DEVS = process.argv[3] ? [process.argv[3]] : ['portrait', 'landscape', 'desktop'];
const THS = process.argv[4] ? [process.argv[4]] : ['eastern', 'pacific'];
const VIEWS = { portrait: { width: 390, height: 844 }, landscape: { width: 844, height: 390 }, desktop: { width: 1280, height: 800 } };
const humans = th => th === 'pacific' ? [{ name: 'You' }, { name: 'Adm. Halloran', bot: true }] : [{ name: 'You' }, { name: 'Gen. Volkov', bot: true }];
function play(th, stop, seed, me) {
  const pl = humans(th); if (me === 1) pl.reverse();
  let st = E.newGame({ theater: th, seed, players: pl, options: { length: 'short' } });
  for (let i = 0; i < 30000 && st.phase === 'play'; i++) { if (stop(st)) return st; const pw = E.actor(st); st = E.apply(st, pw, Bots.botAction(st, pw)); }
  return st;
}
const save = st => ({ payload: { v: 1, game: st, lastPlayers: st.players.map(q => ({ name: q.name, bot: q.bot })) }, info: { label: 'War vs a bot' }, at: Date.now() });
// the weather region with the most units in it
function busyWx(st, th) {
  const R = E.board(th).wxRegions; let best = null, bn = -1;
  for (const k in R) { const set = new Set(R[k]); const n = st.u.filter(u => set.has(u.at)).length; if (n > bn) { bn = n; best = k; } }
  return best;
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  for (const DEV of DEVS) for (const th of THS) {
    const phone = DEV !== 'desktop';
    const ctx = await b.newContext({ viewport: VIEWS[DEV], deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
    const p = await ctx.newPage(); watch(p, errs, `${DEV}-${th}`);
    const OUT = n => `${__dirname}/shots/phone-fix-${TAG}-${DEV}-${th}-${n}.jpg`;
    const load = async st => { await p.goto(URL); await p.evaluate(([s, th2]) => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th2)); localStorage.setItem('arcade:save:if', JSON.stringify(s)); }, [save(st), th]); await p.goto(URL + '?resume=1'); await sleep(5000); };
    // 1. weather over the busiest front, mid-game, at the home fit and up close
    let w = play(th, s => s.round === 4 && s.turn === 0 && s.step === 'buy', th === 'pacific' ? 7 : 33);
    const reg = busyWx(w, th), kind = th === 'pacific' ? 'storm' : 'snow';
    w.wx = [{ id: 'test-' + kind, name: kind === 'snow' ? 'Deep snow' : 'Typhoon', kind, region: reg, nodes: E.board(th).wxRegions[reg].slice() }];
    await load(w); await p.evaluate(() => window.__if.R.overview()); await sleep(3000);
    await p.screenshot({ path: OUT('1-weather-home'), quality: 85 });
    await p.evaluate(n => window.__if.R.focusNode(n[Math.floor(n.length / 2)], 2.4), w.wx[0].nodes); await sleep(3500);
    await p.screenshot({ path: OUT('2-weather-close'), quality: 85 });
    // 2. orders with decoys: you are the attacker
    let st = play(th, s => s.round === 2 && s.turn === 0 && s.step === 'orders', th === 'pacific' ? 12 : 21);
    const plan = Bots.makePlan(E.fog(st, 0), 0);
    for (const o of plan.orders) { const a = { t: 'order', from: o.from, to: o.to, u: o.u }; if (E.isLegal(st, 0, a)) st = E.apply(st, 0, a); }
    let nd = 0; for (const d of plan.decoys) { const a = Object.assign({ t: 'decoy' }, d); if (E.isLegal(st, 0, a)) { st = E.apply(st, 0, a); nd++; } }
    if (!nd) { // make sure there is a decoy to look at
      const NN = E.board(th).N.length; for (let x = 0; x < NN && !nd; x++) for (let y = 0; y < NN && !nd; y++) { const a = { t: 'decoy', from: x, to: y, size: 'M', kind: 'inf' }; if (E.isLegal(st, 0, a)) { st = E.apply(st, 0, a); nd++; } }
    }
    await load(st); await p.evaluate(() => window.__if.R.overview()); await sleep(3000);
    await p.screenshot({ path: OUT('3-orders'), quality: 85 });
    // 3. the defender's telegram and its intel on the map
    const r = play(th, s => s.step === 'react' && s.round >= 2 && s.sig.reactor !== 0, th === 'pacific' ? 12 : 21, 1);
    await load(r); await sleep(1500);
    await p.screenshot({ path: OUT('4-telegram'), quality: 85 });
    // close the telegram (if a button does it) and look at the intel on the map
    await p.evaluate(() => { const b2 = [...document.querySelectorAll('.tele button, #tele button')].find(q => /map|read|close|ok|react/i.test(q.textContent)); if (b2) b2.click(); });
    await sleep(2500); await p.screenshot({ path: OUT('5-intel'), quality: 85 });
    await ctx.close();
  }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors');
  await b.close();
})();
