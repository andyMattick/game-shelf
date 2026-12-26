// Regression (red first): the market's bird list, in tabs.
// Andy, Dec 21, 2026: "birds list is terrible ... organize it into categories and tabs with a picture on top that
// matches what's in there".
// The rules this test holds the market's "Birds" card to, on a 390px phone and a 1280x800 desktop:
//   1. Tabs by kind ([data-a="btab"]): Hens (pullets and laying hens), Roosters, Chicks, Ducks. Each tab shows how
//      many birds of that kind are in stock. The tab you pick stays picked when you buy and while you are at market.
//   2. A picture on top of each tab (.bpic svg), different for each tab, drawn with the game's own birds. It shows the
//      breeds in stock in that tab (data-breeds), and no breed that isn't.
//   3. Rows grouped by breed (.bgroup[data-breed]), one group per breed. Each row has its portrait, name, price,
//      stock and +1/+3 buttons on one line; the buttons are at least 40px tall. A breed's description shows once in
//      its group, not on every row.
//   4. No text in the Birds card has a lowercase letter right after a colon (the rooster rows read "Red chicks: a
//      great layer ... plain at the fair.").
//   5. "Room at home for N grown birds and M chicks" is still at the top, and right.
//   6. The Chicks tab holds the "Bought chicks go to" choice (brooder or a Motherly hen); other tabs don't.
//   7. No sideways scrolling; buying from a tab works.
// node tests/regress-market-birds.js [url] [screenshot dir]
const URL = process.argv[2] || 'http://localhost:8817/games-src/chicken-math/index.html';
const SHOTS = process.argv[3] || '';
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const TABS = ['hens', 'roosters', 'chicks', 'ducks'];

async function screen() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { fail('Playwright not found (set NODE_PATH=$(npm root -g)); the screen was not checked'); return; }
  const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
    const tag = mobile ? 'phone' : 'desktop';
    const pg = await (await br.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile })).newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL); break; }
    await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.toured', 'true'); });
    await pg.reload(); await pg.waitForTimeout(200);
    await pg.click('[data-a="setup"]'); await pg.click('[data-a="begin"]'); await pg.waitForTimeout(200);
    for (let i = 0; i < 60 && await pg.$('#big:not([hidden])'); i++) { await pg.click('#big [data-a="next"]').catch(() => {}); await pg.waitForTimeout(60); }
    // at market with money, a brooder, a Motherly hen with room, and every kind of bird in stock
    const room = await pg.evaluate(() => {
      const st = CM_UI.S.st, F = st.farms[0];
      F.cash = 400; F.lot['0,0'] = { k: 'brooder', lock: 0 };
      F.birds.splice(0, 3);
      st.nid++; F.birds.push({ id: st.nid, nm: 'Clover', b: 'orpington', s: 'h', a: 4, h: '1,2', c: 3, q: ['broody'], lk: { col: 1, comb: 1, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'came to the farm']], eg: 0, rb: [], pt: -9 });
      const M = st.market;
      for (const it of ['pullet', 'hen', 'rooster', 'chick']) for (const b of CM.BREEDS) if (CM.BUY[it][b] != null && M.stock[it][b] != null) M.stock[it][b] = Math.max(M.stock[it][b], it === 'chick' ? 6 : 2);
      M.stock.pullet.duck = 0;   // no young ducks today: the Ducks tab shows what is there
      CM_UI.U.queue.length = 0; CM_UI.act({ t: 'go' }); CM_UI.U.tab = 'market'; CM_UI.render();
      return { grown: CM.freeRoom(F), chicks: CM.brooderRoom(F) };
    });
    await pg.waitForTimeout(150);
    await pg.evaluate(() => document.querySelectorAll('#main details.fold:not([open]) > summary').forEach(s => s.click())); await pg.waitForTimeout(80);   // 2026-12-25: the market's sections are folded shut; open them as a tap on each heading does
    const card = () => pg.evaluate(() => { const h = [...document.querySelectorAll('#main section.card h3')].find(x => /Birds/.test(x.textContent)); return h ? h.closest('section').innerText : ''; });
    let text = await card();
    if (!text) { fail(`${tag}: no Birds card at market`); await pg.close(); continue; }
    // 5. the room line
    const rl = text.match(/Room at home for (\d+) grown birds? and (\d+) chicks?/);
    if (!rl) fail(`${tag}: no "Room at home for N grown birds and M chicks" line`);
    else if (+rl[1] !== room.grown || +rl[2] !== room.chicks) fail(`${tag}: the room line says ${rl[1]} and ${rl[2]}, the farm has ${room.grown} and ${room.chicks}`);
    else ok(`${tag}: "${rl[0]}"`);
    // 4. no lowercase after a colon (the first tab shown; each tab again below)
    { const bad = text.match(/[^\s:]+: [a-z][^.]*/g); if (bad) fail(`${tag}: lowercase after a colon: "${bad.slice(0, 2).join('" | "')}"`); }
    // 1. tabs, with counts
    const tabs = await pg.evaluate(() => [...document.querySelectorAll('[data-a="btab"]')].map(b => ({ k: b.dataset.btab, t: b.innerText.replace(/\s+/g, ' ').trim(), on: b.getAttribute('aria-selected') === 'true', h: b.getBoundingClientRect().height })));
    const want = await pg.evaluate(() => { const S = CM_UI.S.st.market.stock, sum = (its, duck) => its.reduce((n, it) => n + CM.BREEDS.filter(b => (b === 'duck') === duck).reduce((m, b) => m + (S[it][b] || 0), 0), 0); return { hens: sum(['pullet', 'hen'], false), roosters: sum(['rooster'], false), chicks: sum(['chick'], false), ducks: sum(['pullet', 'hen', 'rooster', 'chick'], true) }; });
    for (const k of TABS) {
      const t = tabs.find(x => x.k === k);
      if (!t) { fail(`${tag}: no "${k}" tab ([data-a="btab"][data-btab="${k}"])`); continue; }
      if (!new RegExp('\\b' + want[k] + '\\b').test(t.t)) fail(`${tag}: the ${k} tab says "${t.t}", ${want[k]} in stock`);
      if (t.h < 40) fail(`${tag}: the ${k} tab is ${Math.round(t.h)}px tall (want 40+)`);
    }
    if (tabs.length >= 4) ok(`${tag}: tabs: ${tabs.map(t => t.t).join(' | ')}`);
    if (tabs.filter(t => t.on).length !== 1) fail(`${tag}: ${tabs.filter(t => t.on).length} tabs are selected (want 1)`);
    const pics = {};
    for (const k of TABS) {
      const b = await pg.$(`[data-a="btab"][data-btab="${k}"]`); if (!b) continue;
      await b.click(); await pg.waitForTimeout(120);
      const on = await pg.evaluate(k => { const b = document.querySelector(`[data-a="btab"][data-btab="${k}"]`); return b && b.getAttribute('aria-selected') === 'true'; }, k);
      if (!on) fail(`${tag}: tapping the ${k} tab didn't select it`);
      const info = await pg.evaluate(k => {
        const sec = document.querySelector('[data-a="btab"]').closest('section');
        const pic = sec.querySelector('.bpic'), svg = pic && pic.querySelector('svg');
        const S = CM_UI.S.st.market.stock, its = { hens: ['pullet', 'hen'], roosters: ['rooster'], chicks: ['chick'], ducks: ['pullet', 'hen', 'rooster', 'chick'] }[k];
        const stocked = CM.BREEDS.filter(b => (k === 'ducks') === (b === 'duck') && its.some(it => S[it][b] > 0));
        const groups = [...sec.querySelectorAll('.bgroup')].map(g => g.dataset.breed);
        const rows = [...sec.querySelectorAll('.buyrow')].map(r => {
          const nm = r.querySelector('b'), bs = [...r.querySelectorAll('[data-a="buy"]')], R = nm && nm.getBoundingClientRect();
          return { g: !!r.closest('.bgroup'), nm: nm ? nm.innerText : '', btns: bs.map(x => { const B = x.getBoundingClientRect(); return { h: B.height, mid: B.top + B.height / 2 }; }), top: R ? R.top : 0, bot: R ? R.bottom : 0, port: !!r.querySelector('svg.portrait') };
        });
        const descs = stocked.map(b => ({ b, n: sec.innerText.split(CM.BREED[b].d.split('.')[0]).length - 1 }));
        return { pic: !!svg, html: svg ? svg.outerHTML.length + ':' + svg.innerHTML.slice(0, 4000) : '', breeds: pic ? (pic.dataset.breeds || '') : '', stocked, groups, rows, descs, chooser: !!sec.querySelector('[data-a="chickTo"]'), over: document.documentElement.scrollWidth - window.innerWidth };
      }, k);
      // 2. a picture that matches
      if (!info.pic) fail(`${tag}: the ${k} tab has no picture on top (.bpic svg)`);
      else {
        pics[k] = info.html;
        const drawn = info.breeds.split(/[ ,]+/).filter(Boolean);
        if (!drawn.length) fail(`${tag}: the ${k} picture doesn't say which breeds it shows (data-breeds)`);
        const extra = drawn.filter(b => info.stocked.indexOf(b) < 0);
        if (extra.length) fail(`${tag}: the ${k} picture shows ${extra.join(', ')}, not in stock in that tab`);
        if (drawn.length && !extra.length) ok(`${tag}: ${k} picture shows ${drawn.join(', ')}`);
      }
      // 3. grouped rows
      const seen = {};
      for (const g of info.groups) { if (seen[g]) fail(`${tag}: ${k}: ${g} has two groups`); seen[g] = 1; }
      const missing = info.stocked.filter(b => !seen[b]);
      if (missing.length) fail(`${tag}: ${k}: no group for ${missing.join(', ')} (.bgroup[data-breed])`);
      if (!info.rows.length) fail(`${tag}: ${k}: no rows`);
      for (const r of info.rows) {
        if (!r.g) { fail(`${tag}: ${k}: the row "${r.nm}" is not in a breed group`); break; }
        if (!r.port) { fail(`${tag}: ${k}: the row "${r.nm}" has no portrait`); break; }
        if (r.btns.length < 2) { fail(`${tag}: ${k}: the row "${r.nm}" has ${r.btns.length} buy buttons`); break; }
        if (r.btns.some(b => b.mid < r.top - 4 || b.mid > r.bot + 22)) { fail(`${tag}: ${k}: the buy buttons for "${r.nm}" aren't on the same line as its name`); break; }
        if (r.btns.some(b => b.h < 40)) { fail(`${tag}: ${k}: the buy buttons for "${r.nm}" are ${Math.round(Math.min(...r.btns.map(b => b.h)))}px tall (want 40+)`); break; }
      }
      for (const d of info.descs) if (d.n > 1) fail(`${tag}: ${k}: the ${d.b} description shows ${d.n} times (want once)`);
      if (info.rows.length && !fails.some(f => f.startsWith(`${tag}: ${k}:`))) ok(`${tag}: ${k}: ${info.groups.length} breed groups, ${info.rows.length} rows, buttons on the name's line`);
      // 6. the brooder-or-Motherly-hen choice lives in the Chicks tab
      if (k === 'chicks' && !info.chooser) fail(`${tag}: the Chicks tab has no "Bought chicks go to" choice`);
      if (k !== 'chicks' && info.chooser) fail(`${tag}: the ${k} tab shows the chick choice`);
      // 7. no sideways scroll
      if (info.over > 0) fail(`${tag}: ${k}: the page scrolls sideways by ${info.over}px`);
      // 4. no lowercase after a colon
      text = await card();
      const bad = text.match(/[^\s:]+: [a-z][^.]*/g);
      if (bad) fail(`${tag}: ${k}: lowercase after a colon: "${bad.slice(0, 2).join('" | "')}"`);
      if (SHOTS) { await pg.evaluate(() => { const s = document.querySelector('[data-a="btab"]'); if (s) s.closest('section').scrollIntoView(); }); await pg.screenshot({ path: `${SHOTS}/market-${k}-${tag}.png` }); }
    }
    const ks = Object.keys(pics);
    if (ks.length === 4 && new Set(ks.map(k => pics[k])).size < 4) fail(`${tag}: two tabs have the same picture`);
    // 1, 7: buy from the Roosters tab; the tab stays picked
    const rb = await pg.$('[data-a="btab"][data-btab="roosters"]');
    if (rb) {
      await rb.click(); await pg.waitForTimeout(100);
      const c0 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash);
      const b = await pg.$('[data-a="buy"][data-item="rooster"][data-n="1"]:not([disabled])');
      if (!b) fail(`${tag}: no rooster to buy in the Roosters tab`);
      else {
        await b.click(); await pg.waitForTimeout(150);
        await pg.evaluate(() => { const c = document.querySelector('#sheet:not([hidden]) [data-a="close"]'); if (c) c.click(); CM_UI.render(); });
        const c1 = await pg.evaluate(() => CM_UI.S.st.farms[0].cash);
        if (c1 >= c0) fail(`${tag}: buying a rooster spent nothing`); else ok(`${tag}: bought a rooster from the Roosters tab ($${c0 - c1})`);
        const still = await pg.evaluate(() => { const b = document.querySelector('[data-a="btab"][aria-selected="true"]'); return b && b.dataset.btab; });
        if (still !== 'roosters') fail(`${tag}: after buying, the ${still} tab is showing (want roosters)`); else ok(`${tag}: the Roosters tab stays picked after buying`);
      }
    }
    if (errs.length) fail(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
    await pg.close();
  }
  await br.close();
}
(async () => {
  await screen();
  console.log(fails.length ? `regress-market-birds: ${fails.length} failed` : 'regress-market-birds: all passed');
  process.exit(fails.length ? 1 : 0);
})();
