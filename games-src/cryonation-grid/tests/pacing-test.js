// Bots are watchable: with Fast bots off, rival moves and news show one at a time (about a second each),
// never all at once; Skip ahead jumps to your turn; Fast bots shortens the beats. node tests/pacing-test.js
const H = require('./helpers');
(async () => {
  const b = await H.launch(); const errs = []; let fail = 0;
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=3'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:toured', '1'); localStorage.setItem('cg:speed', '1'); localStorage.setItem('cg:fast', 'off'); }); await pg.reload();
  await pg.click('#tNew');
  await pg.evaluate(() => { window.__beats = []; let last = ''; const look = () => { const t = document.getElementById('cap').textContent.trim(); if (t && t !== last) { last = t; window.__beats.push({ t: performance.now(), txt: t.slice(0, 70) }); } }; new MutationObserver(look).observe(document.getElementById('cap'), { subtree: true, childList: true, characterData: true }); });
  const myTurn = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const I = await H.info(pg); if (I.modal) await pg.click('#mbox [data-mb]', { timeout: 800 }).catch(() => {}); else if (I.who === I.me && !I.busy && I.k !== 'order') return I; else if (I.who === I.me && !I.busy) await H.move(pg, false); await pg.waitForTimeout(80); } return null; };
  const play = async () => { const t0 = Date.now(); let I = await H.info(pg); const r0 = I.r, k0 = I.k; while (Date.now() - t0 < 20000) { await H.move(pg, false); await pg.waitForTimeout(80); I = await H.info(pg); if (I.who !== I.me || I.k !== k0 || I.r !== r0) return; } };
  // normal speed: a few of the player's moves and everything the rivals do in between
  await myTurn(90000); await pg.evaluate(() => { window.__beats.length = 0; });
  const r0 = (await H.info(pg)).r, T0 = Date.now();
  while ((await H.info(pg)).r < r0 + 2 && Date.now() - T0 < 400000) { await play(); if (!(await myTurn(120000))) { console.log('FAIL: never came back to the player'); fail++; break; } }
  const beats = await pg.evaluate(() => window.__beats);
  const gaps = beats.slice(1).map((x, i) => Math.round(x.t - beats[i].t)).sort((a, b) => a - b);
  const tooFast = gaps.filter(g => g < 250).length;
  console.log(`normal speed: ${beats.length} lines over ${Math.round((beats[beats.length - 1].t - beats[0].t) / 1000)} s; median gap ${gaps[gaps.length >> 1]} ms; gaps under 250 ms: ${tooFast}`);
  for (const x of beats.slice(0, 6)) console.log('   ', x.txt);
  if (beats.length < 5 || tooFast > beats.length / 4) { console.log('FAIL: rival turns are not shown one at a time'); fail++; }
  // Skip ahead
  for (let i = 0; i < 30; i++) { await play(); await pg.waitForTimeout(300); const I = await H.info(pg); if (I.who !== I.me && await pg.$('[data-a="skip"]')) break; await myTurn(60000); }
  const hasSkip = await pg.waitForSelector('[data-a="skip"]', { timeout: 5000 }).catch(() => null); if (!hasSkip) { console.log('FAIL: no Skip ahead button while the rivals move'); fail++; }
  const t0 = Date.now(); await pg.click('[data-a="skip"]', { timeout: 1000 }).catch(() => {});
  const back = await myTurn(15000); console.log(`Skip ahead: back to the player in ${Date.now() - t0} ms`); if (!back) { console.log('FAIL: Skip did not reach the player'); fail++; }
  // Fast bots
  await pg.evaluate(() => { localStorage.setItem('cg:speed', '1'); window.__cg.speed = 1; window.__cg.fastBots = true; window.__beats.length = 0; });
  const r1 = (await H.info(pg)).r; for (let i = 0; i < 40 && (await H.info(pg)).r < r1 + 2; i++) { await play(); await myTurn(60000); }
  const fb = await pg.evaluate(() => window.__beats); const fg = fb.slice(1).map((x, i) => Math.round(x.t - fb[i].t)).sort((a, b) => a - b);
  console.log(`Fast bots: ${fb.length} lines, median gap ${fg[fg.length >> 1]} ms`);
  if (!(fg[fg.length >> 1] < gaps[gaps.length >> 1])) { console.log('FAIL: Fast bots did not speed things up'); fail++; }
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
