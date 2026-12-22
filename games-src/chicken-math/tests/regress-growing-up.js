// Regression (red first). Andy, Dec 22, 2026: "early on I keep having over population issues ... Maybe keep them smaller
// longer? Theoretically, a chicken I hatch is going to take about 3 seasons to become a productive member of the flock".
//   1. a hatched bird takes a quarter of a place, then half, and a whole one only in the season she starts to lay
//   2. a new player who follows the advice is crowded in at most 1 game in 20, in every one of the first 6 seasons
//   3. on a phone: a young bird's card shows the three steps with the place each takes and when; her row in the Flock
//      tab names her stage; a home says how many places it will need, and when, before it happens
// node tests/regress-growing-up.js [url] [shots dir]
const load = require('./load'), pw = require('./pw'), play = require('./new-player');
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html', SHOTS = process.argv[3];
const { CM } = load(); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok: ' : 'FAIL: ') + m); if (!c) bad++; };
const one = b => { const st = CM.newGame(5, { farms: 2, years: 3 }), F = st.farms[0], H = CM.homes(F)[0]; const n0 = H.exact == null ? H.birds.length : H.exact; for (let i = 0; i < 4; i++) F.birds.push(Object.assign({}, H.birds[0], { id: 900 + i, h: H.key, br: 0 }, b)); const G = CM.homes(F)[0]; return (((G.exact == null ? G.units : G.exact) - n0) / 4); };
const P = [one({ s: 'c', a: 0 }), one({ s: 'h', a: 1 }), one({ s: 'h', a: 2 })];
ok(P[0] === 0.25 && P[1] === 0.5 && P[2] === 1, `places taken: chick ${P[0]}, pullet ${P[1]}, laying hen ${P[2]}`);
const r = play(40, 'advice'), worst = Math.max(...r.seasons.map(s => s.crowded));
ok(worst <= 5, `following the advice, crowded: ${r.seasons.map(s => s.crowded + '%').join(' ')} (seasons 1 to 6, 40 farms)`);
(async () => {
  const br = await pw.launch(), errs = [];
  for (const [w, h] of [[393, 672], [375, 505]]) {
    const t = `${w}x${h}`, pg = await pw.page(br, w, h, true, errs); await pw.newFarm(pg, URL);
    await pw.stage(pg, pw.FAMILY, { n: 5 });
    await pw.thumb(pg, '#nav [data-tab="flock"]');
    const main = await pw.text(pg, '#main');
    ok(/chick · ¼ place/.test(main), `${t}: a chick's row says her stage and the room she takes`);
    ok(/needed in (Summer|Fall)/.test(main) || /crowded · 12 once grown/.test(main), `${t}: the coop says what its young will need (${(main.match(/\d+ of 8[^\n]*/) || [''])[0]})`);
    const id = await pg.evaluate(() => CM_UI.S.st.farms[0].birds.find(b => b.nm === 'Pip').id);
    const tap = await pw.thumb(pg, `#main [data-a="bird"][data-id="${id}"]`); const g = await pw.seen(pg, '#sheet .grow');
    ok(tap.ok && g.on && /¼ place · now.*½ place · Summer.*1 place · Fall/.test(g.text), `${t}: her card shows the steps without scrolling: ${g.text || 'nothing'}`);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/growing-${t}.png` });
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 2).join(' | ')); await br.close();
  console.log(bad ? `${bad} failed` : 'regress-growing-up: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL: crashed ' + e.message.split('\n')[0]); process.exit(1); });
