// The night is watchable: with Fast bots off, every bit of news of your own night is shown one at a time, about a
// second each (big moments longer), never all at once; Skip jumps to your turn; Fast bots shortens the beats.
// Since 2026-12-25 the rival farms' turns are not played one line at a time: they are one line a farm on the next
// morning's card (tests/regress-goal-rivals.js checks that, and tests/waiting.js counts the time saved).
// node tests/pacing-test.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.toured', 'true'); }); await pg.reload();
  await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]');
  // log every change of the news strip and the big card, with times
  await pg.evaluate(() => {
    window.__beats = []; let last = '';
    const look = () => { const n = document.getElementById('news'), g = document.getElementById('big'); const txt = !g.hidden ? 'BIG ' + g.textContent.trim().slice(0, 60) : !n.hidden ? n.textContent.trim().slice(0, 60) : ''; if (txt && txt !== last) { last = txt; window.__beats.push({ t: performance.now(), txt }); } };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  // the morning card waits for a tap (it names who was lost and who hatched); everything else plays on its own
  const waitTurn = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await pg.evaluate(() => CM_UI.S && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating && document.getElementById('big').hidden)) return true; const nx = await pg.$('#big:not([hidden]) [data-a="next"]'); if (nx) { await pg.waitForTimeout(400); await nx.click().catch(() => {}); } await pg.waitForTimeout(100); } return false; };
  let fail = 0;
  // 1. the opening news at normal speed
  if (!(await waitTurn(60000))) { console.log('never reached the player\'s turn'); fail++; }
  // 2. end the season and watch the evening at normal speed
  // 2026-12-26: this used to ask for 5 beats or more, which the rival farms' lines always supplied. They are gone
  // (a quiet night has two lines and two cards), so the count asked for is now the night's own: one beat for every
  // thing the game queued to show, a fox's visit among them, and still none of them rushed.
  const queued = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.next = { type: 'fox', edge: 'field', roll: 3, col: 2, lo: 2, hi: 3 }; window.__beats.length = 0; CM_UI.act({ t: 'end', skip: [] }); return CM_UI.U.queue.length + (CM_UI.U.animating || !document.getElementById('news').hidden ? 1 : 0); });
  if (!(await waitTurn(90000))) { console.log('never came back to the player'); fail++; }
  const beats = await pg.evaluate(() => window.__beats);
  const gaps = beats.slice(1).map((x, i) => Math.round(x.t - beats[i].t));
  const rivalBeats = beats.filter(x => !/^BIG/.test(x.txt) && !/is working/.test(x.txt)).length;
  const tooFast = gaps.filter(g => g < 250).length;
  console.log(`normal speed: ${beats.length} beats over ${Math.round((beats[beats.length - 1].t - beats[0].t) / 1000)} s; ${rivalBeats} news lines; median gap ${gaps.slice().sort((a, b) => a - b)[gaps.length >> 1]} ms; gaps under 250 ms: ${tooFast}`);
  for (const x of beats.slice(0, 8)) console.log('   ', x.txt);
  console.log(`queued for the night: ${queued}`);
  if (queued < 3 || beats.length < queued || tooFast > beats.length / 4) { console.log('FAIL: the night is not shown step by step'); fail++; }
  // 3. Skip: from the end of a season to the player's turn, fast
  // (the fair and morning cards wait for a tap, so tap past one if it is up, as a player would)
  await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await pg.waitForTimeout(300);
  const t0 = Date.now();
  for (let i = 0; i < 4; i++) { const nx = await pg.$('#big:not([hidden]) [data-a="next"]'); if (!nx) break; await nx.click().catch(() => {}); await pg.waitForTimeout(100); }
  await pg.click('#news [data-a="skip"], #big [data-a="skip"]', { timeout: 3000 }).catch(() => {});
  const back = await waitTurn(8000);
  console.log(`Skip: back to the player in ${Date.now() - t0} ms`); if (!back) { console.log('FAIL: Skip did not reach the player'); fail++; }
  // 4. Fast bots: shorter beats
  await pg.evaluate(() => { localStorage.setItem('cm.fast', 'true'); window.__beats.length = 0; CM_UI.act({ t: 'end', skip: [] }); });
  await waitTurn(60000);
  const fb = await pg.evaluate(() => window.__beats);
  const fg = fb.slice(1).map((x, i) => Math.round(x.t - fb[i].t)).sort((a, b) => a - b);
  console.log(`fast bots: ${fb.length} beats, median gap ${fg[fg.length >> 1]} ms`);
  await b.close();
  console.log('page errors:', errs.length);
  process.exit(fail || errs.length ? 1 : 0);
})();
