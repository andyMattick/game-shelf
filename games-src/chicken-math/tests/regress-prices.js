// Regression (red first): prices that move with supply and demand, with charts.
// Andy, Dec 21, 2026: "i'd like to work on some marketplace logic so the prices aren't always the same...supply and
// demand...with graphs"; "I'm not sure where all the $ values come from".
// The rules this test holds the game to:
//   1. The state keeps a price history (st.px.hist): one entry a season (the last 8 at least kept), each with eggs,
//      colour eggs, duck eggs, feed, hens, roosters, chicks and ducks.
//   2. Eggs: when the farms sell far more dozens than the town wants, the egg price next season is lower than that
//      season's usual price; when they sell few, higher. Bounded: never below $3, never more than $2 off.
//   3. Birds: when farms list many of a kind and buy few, that kind's price falls; bird values (CM.birdValue(b, st))
//      follow. Bounded: 70% to 140% of the usual.
//   4. Each change has a one-line reason with the numbers ("Roosters fell $1: farms listed 9, bought 3"), and when a
//      rival's selling moved a price the news names the farm.
//   5. Feed follows how many birds the farms feed; CM.bagPrice(st) is what the market charges.
//   6. On screen at market: a price board with a line chart for each price (svg), today's price and an arrow against
//      last season, the reason; a tap opens a bigger chart. No overflow at 390px. The egg price shown is the one charged.
// node tests/regress-prices.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8827/games-src/chicken-math/index.html';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const KEYS = ['egg', 'colour', 'duckegg', 'feed', 'hen', 'roo', 'chick', 'duck'];
// all bots play one season; `fix` runs just before the night, to set what the farms sold and listed
function season(st, fix) {
  const t0 = st.t; let n = 0, fixed = false;
  while (st.t === t0 && !st.over && n++ < 4000) {
    const pid = CM.actor(st);
    // the rooster listings below stay unwarned through the season too, or a bot processes them after one warning and
    // whether any rooster is left to list rests on which farms happened to hatch cockerels (seed luck)
    for (const b of st.farms[pid].birds) if (b.fs && b.ask === 99) delete b.lw;
    let a = Bot.act(st, pid);
    // fix() changes the farms just before the last farm ends the season. That farm chose which bills to pay before
    // the change, so it is asked again after it (2026-12-26: a rival that keeps only tonight's bills in the tin was
    // handed 20 more birds to feed after it had answered, and the engine rightly refused its unpaid bills)
    if (a.t === 'end' && st.turn === st.order.length - 1 && fix && !fixed) { fix(st); fixed = true; a = Bot.act(st, pid); }
    st = CM.apply(st, pid, a);
  }
  return st;
}

tryIt('history', () => {
  let st = CM.newGame(61, { farms: 4, years: 3, allBots: true });
  if (!st.px || !Array.isArray(st.px.hist)) { fail('no price history (st.px.hist)'); return; }
  for (let i = 0; i < 10 && !st.over; i++) st = season(st);
  const h = st.px.hist;
  if (h.length < 8) fail(`after 10 seasons the history keeps ${h.length} seasons`);
  const miss = KEYS.filter(k => h.some(e => typeof e[k] !== 'number'));
  if (miss.length) fail(`history entries lack ${miss.join(', ')}`); else ok(`history: ${h.length} seasons of ${KEYS.join(', ')}`);
  const last = h[h.length - 1];
  if (last.egg !== CM.eggPrice(st)) fail(`the history's egg price today ($${last.egg}) isn't the price charged ($${CM.eggPrice(st)})`);
  if (!CM.bagPrice || last.feed !== CM.bagPrice(st)) fail(`the history's feed price ($${last.feed}) isn't what the market charges (${CM.bagPrice ? '$' + CM.bagPrice(st) : 'no CM.bagPrice'})`);
});

tryIt('eggs', () => {
  const run = sold => {
    let st = CM.newGame(62, { farms: 4, years: 3, allBots: true });
    for (let i = 0; i < 6; i++) st = season(st, s => { s.market.sold = Math.round(s.market.demand * sold); if (s.market.byFarm) s.market.byFarm = { 1: s.market.sold }; });
    return st;
  };
  const glut = run(2.5), short = run(0.1);
  const base = st => CM.EGG_P[st.t % 4];
  if (!(CM.eggPrice(glut) < base(glut))) fail(`after seasons of farms selling 2.5× what the town wants, eggs are $${CM.eggPrice(glut)} (usual $${base(glut)})`); else ok(`a glut: eggs $${CM.eggPrice(glut)} against the usual $${base(glut)}`);
  if (!(CM.eggPrice(short) > base(short))) fail(`after seasons of few eggs sold, eggs are $${CM.eggPrice(short)} (usual $${base(short)})`); else ok(`few eggs: $${CM.eggPrice(short)} against the usual $${base(short)}`);
  if (CM.eggPrice(glut) < 3 || base(glut) - CM.eggPrice(glut) > 2 || CM.eggPrice(short) - base(short) > 2) fail('the egg price went past its bounds');
  const why = glut.px && glut.px.why && glut.px.why.egg;
  if (!why || !/\d+ dozen/.test(why)) fail(`no reason for the egg price with the numbers: ${why}`); else ok(`reason: ${why}`);
  const news = glut.ev.filter(e => e.k === 'prices').map(e => e.txt).join(' ');
  if (news.indexOf(glut.farms[1].name) < 0) fail(`the news doesn't name ${glut.farms[1].name}, whose eggs flooded the market: ${news.slice(0, 200)}`); else ok('the news names the farm that sold the eggs');
});

tryIt('birds', () => {
  let st = CM.newGame(63, { farms: 4, years: 3, allBots: true });
  const roo = () => st.farms[0].birds.find(b => b.s === 'r');
  // the same rooster, as he was, valued before and after (bots now process a warned listing, so he may not be there)
  const r0 = JSON.parse(JSON.stringify(roo())), v0 = CM.birdValue(r0, st);
  // every farm lists every grown rooster, at a price nobody pays
  for (let i = 0; i < 4; i++) st = season(st, s => { for (const F of s.farms) for (const b of F.birds) if (b.s === 'r' && b.a >= 2) { b.fs = 1; b.ask = 99; b.lt = b.lt == null ? s.t : b.lt; delete b.lw; } });
  const v1 = CM.birdValue(r0, st), m = st.px && st.px.m;
  if (!(v1 < v0)) fail(`roosters listed everywhere and never bought: his value went $${v0} → $${v1}`); else ok(`roosters listed and unsold: $${v0} → $${v1}`);
  if (m && (m.roo < 70 || m.roo > 140)) fail(`rooster prices at ${m.roo}% of the usual`);
  const why = st.px && st.px.why && st.px.why.roo;
  if (!why || !/listed \d+.*bought \d+/.test(why)) fail(`no reason for the rooster price: ${why}`); else ok(`reason: ${why}`);
  const w = CM.worthParts(st.farms[0], st);
  if (w.birds !== st.farms[0].birds.reduce((s, b) => s + CM.birdValue(b, st), 0)) fail('worth doesn\'t use today\'s bird prices');
});

tryIt('feed', () => {
  if (!CM.bagPrice) { fail('no CM.bagPrice(st)'); return; }
  let st = CM.newGame(64, { farms: 4, years: 3, allBots: true });
  for (let i = 0; i < 4; i++) st = season(st, s => { for (const F of s.farms) for (let k = 0; k < 20; k++) F.birds.push(Object.assign({}, F.birds[0], { id: 9000 + F.id * 100 + k + i * 20 })); });
  if (!(CM.bagPrice(st) > CM.BAG_P)) fail(`with 25+ birds a farm, feed is $${CM.bagPrice(st)} (usual $${CM.BAG_P})`); else ok(`many birds to feed: feed $${CM.bagPrice(st)} against $${CM.BAG_P}; ${st.px.why.feed}`);
  if (CM.bagPrice(st) > CM.BAG_P + 2) fail('feed went past its bound');
});

(async () => {
  const br = await pw.launch(); if (!br) { fail('Playwright not found'); return end(); }
  const shots = process.env.SHOTS || '/tmp/claude-0/s/118322035987/scratchpad/shots/farmhands';
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    await pw.newFarm(pg, URL);
    for (let i = 0; i < 2; i++) { await pg.evaluate(() => CM_UI.act({ t: 'end', skip: [] })); await pw.toMyTurn(pg); }
    await pw.press(pg, '[data-a="tab"][data-tab="market"]', mobile);
    await pw.press(pg, '#main [data-a="go"]', mobile);
    await pw.unfoldAll(pg);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    const board = await pg.$('#main .priceboard');
    if (!board) { fail(`${tag}: no price board at market`); }
    else {
      await board.scrollIntoViewIfNeeded();
      await pg.screenshot({ path: `${shots}/prices-${tag}-board.png` });
      const rows = await pg.$$eval('#main .priceboard .prow', els => els.map(e => ({ k: e.dataset.k, svg: !!e.querySelector('svg polyline, svg path'), txt: e.innerText })));
      if (rows.length < 6) fail(`${tag}: the price board has ${rows.length} rows`);
      const noChart = rows.filter(r => !r.svg).map(r => r.k);
      if (noChart.length) fail(`${tag}: no chart for ${noChart.join(', ')}`);
      if (rows.some(r => !/[▲▼–]/.test(r.txt))) fail(`${tag}: a row with no arrow against last season`);
      const egg = rows.find(r => r.k === 'egg'), want = await pg.evaluate(() => CM.eggPrice(CM_UI.S.st));
      if (!egg || egg.txt.indexOf('$' + want) < 0) fail(`${tag}: the board's egg price isn't the $${want} charged: ${egg && egg.txt}`);
      else ok(`${tag}: ${rows.length} prices with charts and arrows; eggs $${want}`);
      // a tap opens the bigger chart
      if (!(await pw.press(pg, '#main .priceboard .prow[data-k="hen"] summary', mobile))) fail(`${tag}: can't tap the hens row`);
      const big = await pg.$('#main .priceboard .prow[data-k="hen"][open] svg.big');
      if (!big) fail(`${tag}: tapping a row doesn't open a bigger chart`); else ok(`${tag}: a tap opens the bigger chart`);
      await pg.screenshot({ path: `${shots}/prices-${tag}-open.png` });
      const lay = await pw.layout(pg, '#main .priceboard');
      if (lay.over) fail(`${tag}: the price board overflows sideways`);
      if (lay.small.length) fail(`${tag}: small tap targets on the board: ${JSON.stringify(lay.small.slice(0, 4))}`);
    }
    // sell and buy rows show today's price and an arrow
    const sellTxt = await pw.text(pg, '#main');
    if (!/[▲▼–]/.test(sellTxt.split('Sell eggs')[1] || '')) fail(`${tag}: the egg sale doesn't show an arrow against last season`);
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
  end();
})();
function end() { console.log(fails.length ? `\nregress-prices: ${fails.length} failed` : '\nregress-prices: all passed'); process.exit(fails.length ? 1 : 0); }
