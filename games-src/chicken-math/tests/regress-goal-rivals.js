// A first-time player's game on a phone, 2026-12-25 (findings L1, L6, L12, L18, and "far ahead and nothing said so"):
//   L1  "I did not know how to win": no sentence about winning on the start screen, the setup, the first card or the tour.
//   L6  "I could not follow the neighbours": up to eight actions in one sentence for a second, their farms never shown.
//   L12 "Nothing told me the last season was the last"; the market still sold things that pay "next season".
//   L18 "Skip ⏭" beside "Start the season": skip what?
//   and from year 2 the player was far ahead with nothing on the screen to say so.
// The rule each one became (red first, pipeline/briefs/13):
//   goal      a sentence with "win" on the start screen, the setup and the first season card; no tour starts by itself
//   place     your place and worth are in the header on every turn, 40 px or more, and open the standings
//   rivals    no rival line is on screen for less than 50 ms a letter; each rival has one line of 120 letters or fewer
//             on the morning card with its worth, and a tap on it shows that farm
//   last      the last season's card says it is the last, and nothing at the market says "next season" without saying
//             that there is none
//   skip      every Skip button says what it skips
// node tests/regress-goal-rivals.js [shots dir]
const pw = require('./pw'), { serve } = require('./serve');
const SHOTS = process.argv[2];
let fails = 0; const ok = (k, c, m) => { if (!c) { fails++; console.log(`FAIL: ${k}: ${m}`); } else console.log(`ok    ${k}`); };
(async () => {
  const srv = await serve(), br = await pw.launch(), errs = [];
  try {
    const pg = await pw.page(br, 390, 844, true, errs);
    const shot = async n => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}.png` }); };
    await pg.goto(srv.url); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('[data-a="setup"]');
    const WIN = /\bwins?\b/i;
    ok('goal on the start screen', WIN.test(await pw.text(pg, '#title')), 'no sentence with "win"'); await shot('start');
    await pg.tap('[data-a="setup"]'); await pg.waitForSelector('[data-a="begin"]');
    ok('goal on the setup', WIN.test(await pw.text(pg, '#title')), 'no sentence with "win"'); await shot('setup');
    await pg.tap('[data-a="opt"][data-k="years"][data-v="2"]'); await pg.tap('[data-a="begin"]'); await pg.waitForSelector('#big .bigcard');
    const card = await pw.text(pg, '#big');
    ok('goal on the first card', WIN.test(card) && /worth/i.test(card), `"${card.replace(/\s+/g, ' ').slice(0, 90)}…"`); await shot('first-card');
    const skips = async where => (await pg.$$eval('button', bs => bs.filter(b => b.offsetParent && /skip/i.test(b.textContent)).map(b => b.textContent.trim()))).filter(t => !/skip (the |to |this |tour)/i.test(t)).map(t => `${where}: "${t}"`);
    let bare = await skips('first card');
    await pg.tap('#big [data-a="next"]');
    await pg.waitForFunction(() => CM_UI.myTurn(), null, { timeout: 30000 });
    await pg.waitForTimeout(400);
    ok('no tour starts by itself', await pg.evaluate(() => document.getElementById('coach').hidden), 'the tour box is up over the lot on the first turn');
    const pl = await pw.seen(pg, '#top [data-a="standing"]');
    ok('place in the header', pl.there && pl.on && pl.h >= 40 && /(1st|2nd|3rd|4th)/.test(pl.text) && /\$\d/.test(pl.text), JSON.stringify(pl)); await shot('turn');
    if (pl.there) { await pg.tap('#top [data-a="standing"]'); await pg.waitForTimeout(150); }
    const rows = await pg.$$eval('#sheet .standrow', r => r.map(x => x.textContent));
    ok('standings sheet', rows.length === 4 && rows.every(t => /\$\d/.test(t)) && WIN.test(await pw.text(pg, '#sheet')), `${rows.length} rows`); await shot('standings');
    await pg.evaluate(() => CM_UI.closeSheet());
    // end the season at the default pacing and watch every line about a rival
    await pg.evaluate(() => {
      window.__lines = []; let cur = null;
      const names = CM_UI.S.st.farms.slice(1).map(F => F.name);
      const look = () => { const n = document.getElementById('news'), txt = n.hidden ? '' : n.textContent.replace('Skip ⏭', '').trim(), now = performance.now();
        if (cur && cur.txt !== txt) { cur.ms = now - cur.t; cur = null; }
        if (!cur && txt && names.some(x => txt.indexOf(x) >= 0)) { cur = { txt, t: now }; window.__lines.push(cur); } };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      CM_UI.act({ t: 'end', skip: [] });
    });
    // tap past the cards the way a reader would, until Summer's morning card is up
    const t0 = Date.now(); let morning = '';
    while (Date.now() - t0 < 90000) {
      const big = await pg.evaluate(() => { const b = document.getElementById('big'); return b.hidden ? '' : b.innerText; });
      if (/Summer/.test(big.split('\n').slice(0, 3).join(' ')) && await pg.$('#big [data-a="next"]')) { morning = big; break; }
      bare = bare.concat(await skips('after the season'));
      if (big && await pg.$('#big [data-a="next"]')) await pg.tap('#big [data-a="next"]').catch(() => {});
      await pg.waitForTimeout(250);
    }
    ok('the Summer card came', !!morning, 'no morning card within 90 s');
    bare = bare.concat(await skips('the morning card'));
    const lines = await pg.evaluate(() => window.__lines.map(l => ({ n: l.txt.length, ms: Math.round(l.ms || 0), txt: l.txt.slice(0, 70) })));
    const fast = lines.filter(l => l.ms && l.ms < l.n * 50);
    ok('rival lines can be read', !fast.length, `${fast.length} of ${lines.length} lines about a rival were up for less than 50 ms a letter, e.g. ${fast[0] ? `${fast[0].n} letters for ${fast[0].ms} ms: "${fast[0].txt}…"` : ''}`);
    await pg.waitForTimeout(500);   // the card grows as it opens: measure it once it is still
    const nb = await pg.$$eval('#big .nbrow', r => r.map(x => ({ t: x.textContent.replace(/\s+/g, ' ').trim(), h: x.getBoundingClientRect().height })));
    ok('one line a rival on the morning card', nb.length === 3 && nb.every(x => x.t.length <= 120 && /\$\d+/.test(x.t) && x.h >= 40), JSON.stringify(nb).slice(0, 300));
    ok('my place on the morning card', /(1st|2nd|3rd|4th)/.test(await pw.text(pg, '#big .standline')), 'no line with my place'); await shot('rivals-morning');
    if (nb.length) { await pg.tap('#big .nbrow'); await pg.waitForTimeout(200); }
    ok('a tap shows the rival farm', !!(await pg.$('#sheet .minilot svg')), 'no picture of the farm'); await shot('rival-farm');
    await pg.evaluate(() => CM_UI.closeSheet());
    ok('every Skip says what it skips', !bare.length, [...new Set(bare)].join('; '));
    // the last season: bots play every farm up to Winter of year 2, then the card and the market
    await pg.evaluate(() => { localStorage.setItem('cm.fast', 'true'); let st = CM_UI.S.st; for (let i = 0; i < 20000 && !(st.t === st.end - 1 && CM.actor(st) === 0); i++) { const p = CM.actor(st); st = CM.apply(st, p, CMBot.act(st, p)); } CM_UI.S.st = st; CM_UI.U.queue.length = 0; CM_UI.S.seen = st.evN; CM_UI.showBig({ k: 'season', big: true, t: st.t, txt: 'Winter, year 2' }); });
    const last = await pw.text(pg, '#big');
    ok('the last card says it is the last', /last season/i.test(last) && /tonight/i.test(last), `"${last.replace(/\s+/g, ' ').slice(0, 100)}…"`); await shot('last-card');
    await pg.tap('#big [data-a="next"]'); await pg.waitForFunction(() => CM_UI.myTurn(), null, { timeout: 30000 });
    await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; F.cash = Math.max(F.cash, 60); if (!F.trip) CM_UI.act({ t: 'go' }); CM_UI.U.tab = 'market'; CM_UI.render(); });
    const late = await pg.evaluate(() => [...document.querySelectorAll('#main p, #main small, #main li, #main button')].map(e => e.textContent.replace(/\s+/g, ' ')).filter(t => /next season|by next|within \d seasons/i.test(t) && !/last season|no next season|too late/i.test(t)).map(t => t.slice(0, 80)));
    ok('nothing at the last market pays "next season"', !late.length, `${late.length}: ${late.slice(0, 3).join(' | ')}`);
    ok('the last market says a bird bought today costs worth', /last season/i.test(await pw.text(pg, '#main .lastnote')), 'no word of it'); await shot('last-market');
    ok('no page errors', !errs.length, errs.join('; '));
  } finally { await br.close(); srv.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
