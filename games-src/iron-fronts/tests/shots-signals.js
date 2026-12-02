// NODE_PATH=$(npm root -g) node tests/shots-signals.js [desktop|phone]: screenshots of Signals, event cards and weather
// in tests/shots/ (signals-<device>-*.jpg). Positions are played by the bots in node and loaded with ?resume=1.
const { launch, watch, sleep, URL } = require('./helpers.js');
const E = require('../engine.js'), Bots = require('../bots.js');
const DEV = process.argv[2] || 'desktop', VIEW = DEV === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const OUT = n => `${__dirname}/shots/signals-${DEV}-${n}.jpg`;
const humans = th => th === 'pacific' ? [{ name: 'You' }, { name: 'Adm. Halloran', bot: true }] : [{ name: 'You' }, { name: 'Gen. Volkov', bot: true }];
function play(th, stop, seed, me) {
  const pl = humans(th); if (me === 1) pl.reverse();
  let st = E.newGame({ theater: th, seed, players: pl, options: { length: 'short' } });
  for (let i = 0; i < 30000 && st.phase === 'play'; i++) { if (stop(st)) return st; const pw = E.actor(st); st = E.apply(st, pw, Bots.botAction(st, pw)); }
  return st;
}
const save = (st, pl) => ({ payload: { v: 1, game: st, lastPlayers: pl }, info: { label: 'War vs a bot' }, at: Date.now() });
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: VIEW, deviceScaleFactor: DEV === 'phone' ? 2 : 1 }); watch(p, errs, DEV);
  const load = async (st, th) => { await p.goto(URL); await p.evaluate(([s, th2]) => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th2)); localStorage.setItem('arcade:save:if', JSON.stringify(s)); }, [save(st, st.players.map(q => ({ name: q.name, bot: q.bot }))), th]); await p.goto(URL + '?resume=1'); await sleep(4000); };
  // 1. orders: round 2, Germany (you) has written its orders with a decoy
  let st = play('eastern', s => s.round === 2 && s.turn === 0 && s.step === 'orders', 21);
  const plan = Bots.makePlan(E.fog(st, 0), 0);
  for (const o of plan.orders) { const a = { t: 'order', from: o.from, to: o.to, u: o.u }; if (E.isLegal(st, 0, a)) st = E.apply(st, 0, a); }
  for (const d of plan.decoys) { const a = Object.assign({ t: 'decoy' }, d); if (E.isLegal(st, 0, a)) st = E.apply(st, 0, a); }
  await load(st, 'eastern'); await p.evaluate(() => window.__if.R.overview()); await sleep(2500);
  await p.screenshot({ path: OUT('orders'), quality: 85 });
  // 2. the event card
  await p.evaluate(() => window.__if.showEventCard('winter41', 'view')); await sleep(1500);
  await p.screenshot({ path: OUT('card'), quality: 85 });
  await p.evaluate(() => document.getElementById('evpop') && document.getElementById('evpop').remove());
  // 3. the situation sheet
  await p.evaluate(() => window.__if.situation()); await sleep(800); await p.screenshot({ path: OUT('situation'), quality: 85 });
  // 4. snow over the centre (winter), seen up close
  let w = play('eastern', s => s.round === 3 && s.turn === 0 && s.step === 'buy', 33);
  w.wx = [{ id: 'snow-centre', name: 'Deep snow', kind: 'snow', region: 'the centre', nodes: E.board('eastern').wxRegions['the centre'].slice() }];
  await load(w, 'eastern'); await p.evaluate(() => { const I = window.__if; I.R.focusNode(I.E.idOf(I.S.game, 'Moscow'), 2.2); }); await sleep(3500);
  await p.screenshot({ path: OUT('snow'), quality: 85 });
  // 5. a typhoon in the Pacific
  let t = play('pacific', s => s.round === 3 && s.turn === 0 && s.step === 'buy', 7);
  t.wx = [{ id: 'typhoon-phil', name: 'Typhoon', kind: 'storm', region: 'the Philippine Sea', nodes: E.board('pacific').wxRegions['the Philippine Sea'].slice() }];
  await load(t, 'pacific'); await p.evaluate(() => { const I = window.__if; I.R.focusNode(I.E.idOf(I.S.game, 'Philippine Sea'), 2.4); }); await sleep(3500);
  await p.screenshot({ path: OUT('typhoon'), quality: 85 });
  // 6. the Pacific telegram: you are the Allies, Japan's orders intercepted
  const r = play('pacific', s => s.step === 'react' && s.round === 2 && s.sig.reactor !== 0, 12, 1);
  await load(r, 'pacific'); await sleep(3000);
  await p.screenshot({ path: OUT('telegram-pacific'), quality: 85 });
  console.log(DEV, errs.length ? errs.slice(0, 6).join('\n') : 'no page errors');
  await b.close();
})();
