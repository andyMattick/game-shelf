// The game explains itself: How to play, the tour (from the menu), the line that says what is happening, threat intents and cards,
// building and rival cards, and the checklist on a building you can't build yet. node tests/explain.js
const H = require('./helpers');
// close whatever sheet is open (and any queued behind it) before the next look
const clear = async pg => { for (let i = 0; i < 40; i++) { const m = await pg.evaluate(() => !!window.__cg.modal); if (!m) return; await pg.click('#mbox [data-mb]', { timeout: 500 }).catch(() => pg.evaluate(() => window.__cg.skipAll())); await pg.waitForTimeout(80); } };
(async () => {
  const b = await H.launch(); const errs = []; let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:fast', 'on'); }); await pg.reload();
  await pg.click('#tHow'); ok(await pg.$('#mbox h2:has-text("How to play")'), 'How to play opens from the title'); await clear(pg);
  await pg.click('#tNew'); await pg.waitForTimeout(300);
  await pg.click('#mbox [data-mb].go'); await pg.waitForTimeout(800);
  ok(!(await pg.$('#coach:not([hidden])')), 'no tour pops up in a first game (Andy, 2026-12-22: turn off the tutorial)');
  for (let i = 0; i < 600; i++) { const I = await H.info(pg); if (I.who === I.me && !I.busy && !I.modal) break; if (I.modal) await clear(pg); await pg.evaluate(() => window.__cg.skipAll()); await pg.waitForTimeout(50); }
  const adv = await pg.textContent('#nowGoal').catch(() => ''); ok(/Why\?/.test(adv) && adv.length > 20, 'what is happening, with a Why?: ' + adv.trim().slice(0, 80));
  for (let i = 0; i < 2000; i++) { const n = await pg.evaluate(() => window.__cg.st.threats.length); if (n) break; const I = await H.move(pg, false); if (I && I.r > 4) break; await pg.waitForTimeout(40); }
  const ints = await pg.evaluate(() => window.__cg.threatIntents(window.__cg.st)), ik = Object.keys(ints); ok(ik.length > 0, `threat intents listed (${ik.length}): ${ik.length ? ints[ik[0]].slice(0, 70) : ''}`);
  if (ik.length) { await clear(pg); await pg.evaluate(i => window.__cg.showCard('t', i), ik[0]); ok(await pg.$('#mbox .small, #mbox p'), 'a threat card says what it does and what stops it: ' + (await pg.textContent('#mbox')).trim().slice(0, 70)); await clear(pg); }
  await pg.evaluate(() => window.__cg.showCard('r', 's1')); ok(/lean|leans|wants/i.test(await pg.textContent('#mbox')), 'a rival card says what that leader leans towards'); await clear(pg);
  await pg.evaluate(() => window.__cg.showCard('b', 'mine')); ok((await pg.textContent('#mbox')).length > 40, 'a building card explains the building'); await clear(pg);
  const locked = await pg.evaluate(() => ['fcore', 'smelter', 'bioox', 'hub'].find(b => window.__cg.whyNot && (() => { try { return window.__cg.whyNot(b).some(x => !x[0]); } catch (e) { return false; } })()));
  if (locked) { await clear(pg); await pg.evaluate(b => window.__cg.showInfo(b), locked); await pg.waitForTimeout(200); const t = await pg.textContent('#mbox').catch(() => ''); ok(/✗|✓|need|Needs/i.test(t), 'a locked building lists what is missing: ' + t.trim().replace(/\s+/g, ' ').slice(0, 80)); await clear(pg); }
  else ok(false, 'found a locked building to check');
  await pg.click('#menuBtn'); ok(await pg.$('#mbox [data-mb="tour"]'), 'the menu still offers the tour'); await pg.click('#mbox [data-mb="tour"]'); await pg.waitForTimeout(200);
  let steps = 0; while (await pg.$('#coach:not([hidden])') && steps < 12) { await pg.click('#coach [data-a="tourNext"]'); steps++; await pg.waitForTimeout(60); }
  ok(steps >= 5, `the tour walks through the screen (${steps} steps)`);
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  process.exit(fail || errs.length ? 1 : 0);
})();
