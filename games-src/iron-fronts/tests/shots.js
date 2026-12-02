// NODE_PATH=$(npm root -g) node tests/shots.js [theater] [desktop|phone]: screenshots for tests/shots/.
// Mid-game, battle and game-over positions are played out by the bots in node, then loaded through the game's own
// "Continue" path (?resume=1), so every picture is a real game state on the real UI.
const { launch, watch, sleep, URL } = require('./helpers.js');
const E = require('../engine.js'), Bots = require('../bots.js');
const TH = process.argv[2] || 'eastern', DEV = process.argv[3] || 'desktop';
const VIEW = DEV === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const OUT = `${__dirname}/shots/${process.env.SHOT_PREFIX || ""}${TH}-${DEV}`;
function play(stop, seed) {
  let st = E.newGame({ theater: TH, seed: seed || 77, players: [{ name: 'You' }, { name: 'Gen. Volkov', bot: true }], options: { length: 'short' } });
  for (let i = 0; i < 20000 && st.phase === 'play'; i++) { if (stop(st)) return st; const pw = E.actor(st); st = E.apply(st, pw, Bots.botAction(st, pw)); }
  return st;
}
const save = st => ({ payload: { v: 1, game: st, lastPlayers: [{ name: 'You' }, { name: 'Gen. Volkov', bot: true }] }, info: { label: 'War vs a bot' }, at: Date.now() });
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: VIEW, deviceScaleFactor: DEV === 'phone' ? 2 : 1 }); watch(p, errs, DEV);
  const load = async st => { await p.goto(URL); await p.evaluate(([s, th]) => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('arcade:save:if', JSON.stringify(s)); }, [save(st), TH]); await p.goto(URL + '?resume=1'); await sleep(3500); };
  // 1. the title
  await p.goto(URL); await p.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); }, TH); await p.reload(); await sleep(1200);
  await p.screenshot({ path: `${OUT}-1-title.jpg`, quality: 85 });
  // 2. the start: the buy screen
  await p.click('#startBots'); await sleep(3500);
  await p.screenshot({ path: `${OUT}-2-start.jpg`, quality: 85 });
  // 3. mid-game: round 3, your combat move, a big stack selected
  const mid = play(st => st.round >= 3 && st.turn === 0 && st.step === 'combat');
  await load(mid);
  const sel = await p.evaluate(() => { const I = window.__if, st = I.S.game, E = I.E, N = E.nodes(st); let best = -1, n = 0; for (let x = 0; x < N.length; x++) { const c = E.unitsAt(st, x).filter(u => u.pw === st.turn && E.mvLeft(u) > 0 && u.k !== 'aa').length; if (c > n && N[x].adj.some(y => E.isEnemy(st, st.own[y], st.turn))) { n = c; best = x; } } I.onTap(best, 300, 300); I.R.focusNode(best, 2.6); return best; });
  await sleep(3000);
  await p.screenshot({ path: `${OUT}-3-midgame.jpg`, quality: 85 });
  // 4. a battle: your attack, dice on the table
  const bat = play(st => st.round >= 2 && st.turn === 0 && st.step === 'battle' && st.battle && st.battle.stage === 'start' && E.sideUnits(st, st.battle, 'D').length >= 3, 91);
  await load(bat);
  await p.click('#panel .btn.war'); await sleep(2600);
  await p.screenshot({ path: `${OUT}-4-battle.jpg`, quality: 85 });
  // 5. choosing casualties
  await p.evaluate(() => { const I = window.__if, st = I.S.game; I.commit(0, { t: 'pref', seat: 0, choose: true }); });
  await sleep(600);
  for (let i = 0; i < 6; i++) { const need = await p.evaluate(() => window.__if.S.game.battle && window.__if.S.game.battle.stage === 'need'); if (need) break; const w = await p.$('#panel .btn.war'); if (!w) break; await w.click(); await sleep(2600); }
  await p.screenshot({ path: `${OUT}-5-casualties.jpg`, quality: 85 });
  // 6. the end
  const end = play(() => false, 33);
  await load(end); await sleep(2500);
  await p.screenshot({ path: `${OUT}-6-results.jpg`, quality: 85 });
  console.log(DEV, TH, errs.length ? errs.slice(0, 6).join('\n') : 'no page errors');
  await b.close();
})();
