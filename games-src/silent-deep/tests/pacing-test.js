// Bots are always watchable (Andy's rule, Nov 29): every other commander's ship is picked, its course and target shown,
// then it moves, one ship after another, about a second a beat; your own ships just move. The buoys report one reading at
// a time. On the sub's screen every ship it hears gets a target beat then a move. Tap hurries a beat, Skip the rest,
// Fast replays (menu) shortens the beats.
const { launch, page, wait, until, ok, done, URL } = require('./_util');
const startedSince = (p, n) => p.evaluate(k => __sdTest.R()._debug.started().slice(k), n);
(async () => {
  const b = await launch();
  const p = await page(b, { width: 1280, height: 800 }, 1);
  await p.goto(URL); await p.evaluate(() => localStorage.clear()); await p.reload();
  // the fleet: you and a bot commander, against a bot sub
  await p.click('#sidePick [data-s=alien]'); await p.click('#cmdPick [data-n="2"]'); await p.click('#startBots');
  await until(p, () => __sdTest.canPlan(), null, 20000, 'plan');
  const info = await p.evaluate(() => ({ me: __sd.viewer, ships: __sd.view.ships.map(s => ({ id: s.id, owner: s.owner })) }));
  const botShips = info.ships.filter(s => s.owner !== info.me).map(s => s.id), myShips = info.ships.filter(s => s.owner === info.me).map(s => s.id);
  let n0 = (await startedSince(p, 0)).length;
  await p.evaluate(() => __sdTest.playBot());
  await until(p, () => __sdTest.R().busy(), null, 10000, 'replay starts');
  await until(p, () => !__sdTest.R().busy(), null, 120000, 'replay ends');
  let beats = await startedSince(p, n0);
  const tags = beats.map(x => x.tag);
  console.log('  beats: ' + tags.join(' '));
  for (const id of botShips) {
    const i = tags.indexOf('pick:' + id), j = tags.indexOf('aim:' + id), k = tags.indexOf('move:' + id), h = tags.indexOf('hold:' + id);
    ok(i >= 0, `bot ship ${id}: picked first`);
    if (k >= 0) ok(j === i + 1 && k === j + 1, `bot ship ${id}: pick → course/target → move, one after another`);
    else ok(h === i + 1 || j === i + 1, `bot ship ${id}: picked, then holds (or aims and holds)`);
    for (const t of ['pick:', 'aim:', 'move:']) { const x = beats.find(q => q.tag === t + id); if (x) ok(x.base >= 0.8 && x.base <= 1.2, `bot ship ${id} ${t.slice(0, -1)} beat lasts ${x.base}s`); }
  }
  for (const id of myShips) ok(!tags.includes('pick:' + id) && !tags.includes('aim:' + id), `your own ship ${id} just moves (no pick/aim beats)`);
  // beats really took their time (judge by the renderer's clock, the page is slow under software GL)
  const pk = beats.find(q => q.tag.startsWith('pick:')), nx = pk && beats[beats.indexOf(pk) + 1];
  ok(pk && nx && nx.t - pk.t >= 0.75, `a pick beat holds the screen ${(pk && nx ? nx.t - pk.t : 0).toFixed(2)}s`);
  const rd = beats.filter(q => q.tag === 'reading');
  ok(rd.length === (await p.evaluate(() => __sd.view.last.readings.length)), `the buoys report one reading at a time (${rd.length})`);
  ok(rd.every(q => q.base >= 0.5), 'each reading gets its own beat');
  // a tap hurries the current beat; Skip ends the rest
  await until(p, () => __sdTest.canPlan(), null, 30000, 'plan 2');
  n0 = (await startedSince(p, 0)).length;
  await p.evaluate(() => __sdTest.playBot());
  await until(p, () => __sdTest.R().busy() && __sdTest.R()._debug.started().length > 2, null, 10000, 'replay 2');
  const box = await (await p.$('#stage')).boundingBox();
  const s1 = await p.evaluate(() => { const st = __sdTest.R()._debug.started(); return st[st.length - 1]; });
  await p.mouse.click(box.x + 40, box.y + box.height - 40);
  await wait(300);
  const s2 = await p.evaluate(() => { const st = __sdTest.R()._debug.started(); return st[st.length - 1]; });
  ok(s2.at !== s1.at, 'a tap during the replay moves on to the next beat');
  ok(await p.isVisible('#skipBtn'), 'the Skip button shows during the replay');
  await p.click('#skipBtn');
  await until(p, () => !__sdTest.R().busy(), null, 8000, 'skip');
  ok(true, 'Skip plays the rest at once');
  // Fast replays: shorter beats
  await p.click('#menuBtn'); await p.click('#mFast');
  await until(p, () => __sdTest.canPlan(), null, 30000, 'plan 3');
  n0 = (await startedSince(p, 0)).length;
  await p.evaluate(() => __sdTest.playBot());
  await until(p, () => __sdTest.R().busy(), null, 10000, 'replay 3'); await until(p, () => !__sdTest.R().busy(), null, 90000, 'replay 3 ends');
  beats = await startedSince(p, n0);
  const fp = beats.find(q => q.tag.startsWith('pick:'));
  ok(fp && fp.dur < fp.base * 0.6, `Fast replays shortens the beats (${fp && fp.dur.toFixed(2)}s for a ${fp && fp.base}s beat)`);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sd:fast')) === true), 'Fast replays is remembered on the device');
  await p.click('#menuBtn'); await p.click('#mFast');
  // the sub's screen: heard ships get a target beat, then the move
  const q = await page(b, { width: 1280, height: 800 }, 1);
  await q.goto(URL); await q.click('#sidePick [data-s=sub]'); await q.click('#cmdPick [data-n="3"]'); await q.click('#startBots');
  await until(q, () => !!document.querySelector('.cards button'), null, 15000, 'card'); await q.click('.cards button');
  let heardSeen = false;
  for (let turn = 0; turn < 6 && !heardSeen; turn++) {
    await until(q, () => __sdTest.canPlan() || __sd.view.phase === 'over', null, 90000, 'sub plan'); if (await q.evaluate(() => __sd.view.phase === 'over')) break;
    const m0 = (await startedSince(q, 0)).length; await q.evaluate(() => __sdTest.playBot());
    await until(q, () => __sdTest.R().busy(), null, 10000, 'sub replay'); await until(q, () => !__sdTest.R().busy(), null, 120000, 'sub replay ends');
    const bt = (await startedSince(q, m0)).map(x => x.tag);
    const hs = bt.filter(x => x.startsWith('heard:'));
    if (hs.length) { heardSeen = true; ok(hs.every(hx => bt[bt.indexOf(hx) - 1] === 'heardaim:' + hx.split(':')[1]), `on the sub's screen each heard ship shows its course, then moves (${hs.length} ships)`); }
  }
  ok(heardSeen, 'the sub heard ships move within six turns');
  ok(!p.errs.length && !q.errs.length, 'no page errors ' + p.errs.concat(q.errs).slice(0, 2).join(' | '));
  await b.close(); done('pacing');
})().catch(e => { console.error(e); process.exit(1); });
