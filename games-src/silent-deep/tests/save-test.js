// Pause, save and continue: (a) vs bots: pause holds everything, Save and quit, reload, Continue, the same game, play
// to the end, the save is cleared; ?resume=1 continues straight away; (b) one device: the curtain comes back.
const { launch, page, wait, until, ok, done, URL, playTurns } = require('./_util');
(async () => {
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  let p = await page(ctx, null, 0.12);
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#cmdPick [data-n="2"]'); await p.click('#startBots');
  await until(p, () => !!document.querySelector('.cards button'), null, 15000, 'card'); await p.click('.cards button');
  await playTurns(p, 2);
  await until(p, () => __sdTest.canPlan(), null, 60000, 'turn 3');
  // replay a turn, then pause in the middle of it
  await p.evaluate(() => { window.SD_TEST_SPEED = 3; __sdTest.playBot(); });
  await until(p, () => __sdTest.R().busy(), null, 10000, 'replaying');
  await p.click('#pauseBtn');
  ok(await p.isVisible('#gsPause'), 'the pause sheet shows');
  const before = await p.evaluate(() => ({ g: JSON.stringify(__sd.game), q: __sdTest.R()._debug.queue().length, started: __sdTest.R()._debug.started().length }));
  await wait(2500);
  const after = await p.evaluate(() => ({ g: JSON.stringify(__sd.game), q: __sdTest.R()._debug.queue().length, started: __sdTest.R()._debug.started().length }));
  ok(before.g === after.g, 'nothing moves while paused');
  ok(before.started === after.started && before.q === after.q, 'the replay holds still while paused');
  const saved = await p.evaluate(() => { const s = GameSave.loadLocal(); return s && { turn: s.payload.game.turn, sub: s.payload.game.subs[0], info: s.info }; });
  ok(saved && saved.turn === 4, 'the game is saved (turn ' + (saved && saved.turn) + ')');
  await p.click('#gsQuit');
  ok(await p.isVisible('#title h1'), 'Save and quit goes to the start screen');
  await p.reload();
  ok(await p.isVisible('#gsContinue .go'), 'the Continue card shows after a reload');
  await p.evaluate(() => { window.SD_TEST_SPEED = 0.12; });
  await p.click('#gsContinue .go');
  await until(p, () => !!__sd.game, null, 10000, 'resumed');
  const res = await p.evaluate(() => ({ turn: __sd.game.turn, sub: __sd.game.subs[0] }));
  ok(res.turn === saved.turn && res.sub.x === saved.sub.x && res.sub.y === saved.sub.y && res.sub.hull === saved.sub.hull && res.sub.card === saved.sub.card, 'the same game comes back (turn, position, hull, card)');
  // ?resume=1
  await p.goto(URL + '?resume=1');
  await until(p, () => !!(window.__sd && __sd.game), null, 10000, '?resume=1');
  ok(await p.evaluate(t => __sd.game.turn === t, saved.turn), '?resume=1 continues straight away');
  // play on to the end
  const r = await playTurns(p, 20, 90000);
  await until(p, () => __sd.view.phase === 'over' && !!document.querySelector('.sheet h2'), null, 90000, 'game over');
  ok(true, 'the game plays on to a finish: ' + await p.evaluate(() => document.querySelector('.sheet h2').textContent));
  ok(await p.evaluate(() => !GameSave.loadLocal()), 'the save is cleared at the end');
  ok(await p.evaluate(() => document.querySelector('.sheet').textContent.includes('secret objective')), 'the end sheet reveals the secret objective');
  ok(!p.errs.length, 'no page errors (vs bots) ' + p.errs.slice(0, 2).join(' | '));
  // (b) one device: a person on each side
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('.tabs [data-tab=pass]');
  await p.click('#startPass');
  await until(p, () => !!document.querySelector('.curtain'), null, 10000, 'curtain');
  ok(await p.evaluate(() => document.querySelector('.curtain h2').textContent.includes('Pass to')), 'the curtain goes up before the sub\'s turn');
  await p.click('#curGo'); await until(p, () => !!document.querySelector('.cards button'), null, 10000, 'card'); await p.click('.cards button');
  await until(p, () => __sdTest.canPlan(), null, 20000, 'sub plans'); await p.evaluate(() => __sdTest.playBot());
  await until(p, () => !!document.querySelector('.curtain'), null, 10000, 'curtain 2');
  ok(await p.evaluate(() => !__sdTest.R()._debug.vis()), 'behind the curtain nothing of the sea is drawn');
  await p.reload();
  await p.click('#gsContinue .go');
  await until(p, () => !!document.querySelector('.curtain'), null, 10000, 'curtain after resume');
  ok(await p.evaluate(() => /Pass to/.test(document.querySelector('.curtain h2').textContent) && __sd.game.players[1].side === 'alien'), 'resuming a one-device game puts the curtain back up for the fleet');
  await p.click('#curGo'); await until(p, () => __sdTest.canPlan(), null, 20000, 'fleet plans');
  ok(await p.evaluate(() => __sd.view.side === 'alien' && !JSON.stringify(__sd.view).includes('"me"')), 'the fleet\'s screen holds only the fleet\'s view');
  ok(!p.errs.length, 'no page errors (one device) ' + p.errs.slice(0, 2).join(' | '));
  await b.close(); done('save');
})().catch(e => { console.error(e); process.exit(1); });
