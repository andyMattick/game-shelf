// Regression (red first): the common chores take one tap for the group, not one tap a bird.
// Andy, Dec 21, 2026: "some of the interface is a little clunky, like having to click every chick at the training
// school". A sweep of the other chores that took a tap (or three) a bird:
//   1. Time with the birds: before, open each bird's card, tap "Spend time", close: 3 taps a bird, 9 a season. Now one
//      sheet ("Time with the birds") lists everyone with their hearts; "Pick for me" spends every visit left in one tap.
//   2. Feed at market: before, a tap on + for every bag past the first, then Buy. Now "Buy what tonight needs" is one tap.
//   3. Moving birds: before, open each bird's card and pick a coop. Now the flock list has "Select": tick birds, then
//      "Move to coop B" moves them all.
// node tests/regress-group-chores.js [url]
const pw = require('./pw');
const { CM } = require('./load')();
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);

(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); process.exit(1); }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    let taps = 0; const tap = async sel => { const r = await pw.press(pg, sel, mobile); if (r) taps++; return r; };
    // 1. time with the birds, all in one go
    taps = 0;
    if (!(await tap('[data-a="petsSheet"]'))) fail(`${tag}: no "Time with the birds" button`);
    else {
      await pg.screenshot({ path: `${shots}/chores-${tag}-pets.png` });
      if (!(await tap('#sheet [data-a="petBest"]'))) fail(`${tag}: no "Pick for me" in the time-with-birds sheet`);
      const used = await pg.evaluate(() => CM_UI.S.st.farms[0].pets);
      if (used !== CM.PETS) fail(`${tag}: after "Pick for me" ${used} of ${CM.PETS} visits were used`); else ok(`${tag}: all ${CM.PETS} visits in ${taps} taps (was ${3 * CM.PETS})`);
      if (taps > 2) fail(`${tag}: time with the birds took ${taps} taps`);
      await tap('#sheet [data-a="close"]');
    }
    // 3. move several birds at once from the flock list
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.cash = 200; F.lot['3,4'] = { k: 'coop', lock: 0, L: 'B', rb: 0 }; F.lot['3,5'] = { k: 'run', own: '3,4', net: 0 }; CM_UI.render(); });
    await pw.press(pg, '[data-a="tab"][data-tab="flock"]', mobile);
    taps = 0;
    if (!(await tap('#main [data-a="flockSel"]'))) fail(`${tag}: the flock list has no "Select" for several birds`);
    else {
      const ids = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.filter(b => b.s === 'h' && !b.br).slice(0, 3).map(b => b.id));
      for (const id of ids) await tap(`#main [data-a="pick"][data-id="${id}"]`);
      await pg.screenshot({ path: `${shots}/chores-${tag}-flocksel.png` });
      if (!(await tap('#main [data-a="moveSel"][data-to="3,4"]'))) fail(`${tag}: no "Move to coop B" for the picked birds`);
      const moved = await pg.evaluate(ids => ids.filter(id => CM_UI.S.st.farms[0].birds.find(b => b.id === id).h === '3,4').length, ids);
      if (moved !== 3) fail(`${tag}: ${moved} of 3 picked birds moved`); else ok(`${tag}: 3 birds moved in ${taps} taps (was 6)`);
    }
    // 2. feed: buy what tonight needs in one tap
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.feed = 0; F.lot['0,5'] = { k: 'shed', lock: 0 }; CM_UI.render(); });
    await pw.press(pg, '[data-a="tab"][data-tab="market"]', mobile); await pw.press(pg, '#main [data-a="go"]', mobile);
    await pw.unfoldAll(pg);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    taps = 0;
    if (!(await tap('#main [data-a="buyFeedNeed"]'))) fail(`${tag}: no "Buy what tonight needs" feed button`);
    else { const x = await pg.evaluate(() => { const s = CM_UI.S.st, F = s.farms[0]; return { feed: F.feed, need: CM.feedNeed(F, s.t) }; }); if (x.feed < x.need) fail(`${tag}: after one tap the farm has ${x.feed} of ${x.need} bags`); else ok(`${tag}: ${x.need} bags in 1 tap (was ${x.need})`); }
    await pg.screenshot({ path: `${shots}/chores-${tag}-feed.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
  console.log(fails.length ? `regress-group-chores: ${fails.length} failed` : 'regress-group-chores: all passed');
  process.exit(fails.length ? 1 : 0);
})();
