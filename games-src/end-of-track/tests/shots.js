// NODE_PATH=$(npm root -g) node tests/shots.js [desktop|phone|both] [prefix]: the key moments as screenshots in
// tests/shots/: the whole map, a river crossing with a bridge going in, the Sierra and a tunnel, a town with its
// buildings, a payday crisis, a nation's land and a negotiation, the stock/shares screen, the town card deck, the two
// lines connecting (the golden spike), and the end sheet with "Who you fought".
const H = require('./helpers.js');
const path = require('path');
const which = process.argv[2] || 'both', PRE = process.argv[3] || 'shot';
async function stage(p, src) { return p.evaluate(src => { const L = window.__et, f = new Function('st', 'ET', 'L', src); f(L.S.game, L.ET, L); L.R.setState(null); L.onState(); return true; }, src); }
const shot = (p, kind, n, name) => p.screenshot({ path: path.join(__dirname, 'shots', `${PRE}-${kind}-${String(n).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 82 });
const clear = p => p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__et.hideCard(); });
async function run(kind) {
  const phone = kind === 'phone', b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(phone ? H.PHONE : H.DESK), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(ph => { window.ET_TEST_SPEED = 0.25; window.phone = ph; }, phone); // page code below reads `phone`
    await H.start(p, 4, 'E1', 'standard'); await H.sleep(1500);
    await H.ffwd(p, 'st.round >= 13 && ET.actor(st) === 0 && st.turn.step === "card"');
    await H.sleep(1200);
    // the town card deck
    await H.waitFor(p, () => !!document.querySelector('#copts button'), null, 30000); await H.sleep(800);
    await shot(p, kind, 8, 'town-card');
    await p.click('#copts button:not([disabled])'); await H.idle(p); await clear(p);
    // 1. the whole map
    await p.evaluate(() => window.__et.R.home()); await H.sleep(4000); await shot(p, kind, 1, 'whole-map');
    // 2. a river crossing with a bridge going in: the next river hex on CB&P's way
    await stage(p, `const p = st.players[0]; let best = null; for (let i = 0; i < ET.NH; i++) { if (st.track[i] || ET.H_R[i] < 2 || !ET.passable(i) || ET.H_N[i] || ET.highCountry(i)) continue; const nb = ET.NBR[i].find(j => !st.track[j] && ET.passable(j) && !ET.H_R[j] && ET.tkey(j) !== 'mtn'); if (!nb) continue; const d = ET.dist(i, p.head); if (!best || d < best.d) best = { i, nb, d }; } window.__bridge = best;
      st.track[best.nb] = 1; st.trackLog.push([best.nb, 0, 'track', p.head]); p.head = best.nb; p.job = null; st.survey[0].push(best.i); for (const g in p.stock) p.stock[g] = 30; st.turn.step = 'act'; st.turn.pid = 0; st.turn.wp = { G: 20, L: 20, B: 20, X: 20 };`);
    await H.idle(p);
    const br = await p.evaluate(() => window.__bridge);
    await p.evaluate(b2 => window.__et.R._debug.viewHex(b2.i, phone ? 0.05 : 0.035, 0.7, 0.55), br); await H.sleep(2500);
    await p.evaluate(b2 => { window.ET_TEST_SPEED = 3; window.__et.commit(0, { t: 'build', hex: b2.i }); }, br);
    await H.waitFor(p, () => window.__et.R._debug.cur() === 'lay', null, 20000); await H.sleep(1300); await p.evaluate(() => window.__et.R._debug.freeze(true)); await H.sleep(900);
    await shot(p, kind, 2, 'bridge'); await p.evaluate(() => { window.__et.R._debug.freeze(false); window.ET_TEST_SPEED = 0.25; }); await H.idle(p);
    // 3. the Sierra and a tunnel: S&S's line through a peak near Donner
    await stage(p, `const p = st.players[2]; const don = ET.MAP.passes.find(q => q[1] === 'Donner Pass')[0]; let pk = null; for (let i = 0; i < ET.NH; i++) if (ET.tkey(i) === 'peaks' && ET.dist(i, don) <= 2 && !st.track[i] && (!pk || ET.dist(i, don) < ET.dist(pk, don))) pk = i; window.__tun = pk;
      const from = ET.NBR[pk].find(j => ET.passable(j) && !st.track[j] && ET.tkey(j) !== 'peaks'); st.track[from] = 3; st.trackLog.push([from, 2, 'track', p.head]); p.head = from; p.job = null; st.track[pk] = 3; st.trackLog.push([pk, 2, 'tunnel', from]); const after = ET.NBR[pk].find(j => j !== from && ET.passable(j) && !st.track[j] && ET.tkey(j) !== 'peaks'); if (after != null) { st.track[after] = 3; st.trackLog.push([after, 2, 'track', pk]); p.head = after; }`);
    await H.idle(p);
    const tun = await p.evaluate(() => window.__tun);
    await p.evaluate(h => window.__et.R._debug.viewHex(h, phone ? 0.055 : 0.04, -0.9, 0.5), tun); await H.sleep(3500);
    await shot(p, kind, 3, 'sierra-tunnel');
    // 4. a town with its buildings
    await stage(p, `const t = st.towns.find(q => q.owner === 0 && !q.dead) || st.towns.find(q => !q.dead); window.__town = t.hex; t.level = 5; t.inv = { church: true, doctor: true, tower: true, fort: true, depot: true, paper: true }; t.hub = true;`);
    await H.idle(p);
    const th = await p.evaluate(() => window.__town);
    await p.evaluate(h => window.__et.R._debug.viewHex(h, phone ? 0.035 : 0.025, 0.5, 0.55), th); await H.sleep(3500);
    await p.click('#dtabs button[data-tab=towns]'); await H.sleep(500);
    await shot(p, kind, 4, 'town');
    // 5. a payday crisis
    await stage(p, `const p = st.players[0]; p.cash = 4; p.loans = 6; p.crew.g += 6; p.crew.l += 4; p.uninsp = []; p.inspector = false; p.morale = 38;`);
    await H.idle(p); await p.click('#dtabs button[data-tab=money]'); await H.sleep(500);
    await p.evaluate(() => { const L = window.__et, q = L.S.game.players[0]; L.R.flyTo(q.head, 4); }); await H.sleep(2500);
    await p.evaluate(() => { const b2 = document.getElementById('banner'); b2.innerHTML = 'Payday is coming<small>Council Bluffs &amp; Pacific: wages due, the cash box nearly empty</small>'; b2.style.borderColor = '#a8382c'; b2.classList.remove('show'); void b2.offsetWidth; b2.classList.add('show'); }); await H.sleep(500);
    await shot(p, kind, 5, 'payday-crisis');
    // 6. a nation's land and a negotiation
    await stage(p, `const k = ET.NAT.findIndex(n => n.k === 'lakota'); st.nations[k].mood[0] = 1; st.players[0].cash = 60;`);
    await H.idle(p); await p.click('#dtabs button[data-tab=nations]'); await H.sleep(400);
    await p.evaluate(() => { const ET = window.__et.ET, k = ET.NAT.findIndex(n => n.k === 'lakota'), hs = ET.NAT_HEX[k]; window.__et.R._debug.viewHex(hs[Math.floor(hs.length * 0.45)], 0.16, 0.4, 0.7); }); await H.sleep(3500);
    await p.evaluate(() => { const ET = window.__et.ET, k = ET.NAT.findIndex(n => n.k === 'lakota'); const n = document.createElement('div'); window.__et.showCard((() => { const d = document.createElement('div'); return d; })(), null, null, true); }); await H.sleep(200);
    await p.evaluate(() => { const L = window.__et, k = L.ET.NAT.findIndex(n => n.k === 'lakota'); const hit = { kind: 'nation', id: k }; const c = document.getElementById('card'); c.classList.add('hidden'); });
    await p.evaluate(() => { const L = window.__et; const k = L.ET.NAT.findIndex(n => n.k === 'lakota'); const b2 = [...document.querySelectorAll('#panel .box')].find(x => /Lakota/.test(x.textContent)); if (b2) b2.scrollIntoView(); });
    await shot(p, kind, 6, 'nation-negotiation');
    // 7. the stock and shares screen
    await p.click('#dtabs button[data-tab=shares]'); await H.sleep(500); await p.evaluate(() => window.__et.R.home()); await H.sleep(2500);
    await shot(p, kind, 7, 'shares');
    await p.click('#dtabs button[data-tab=supply]'); await H.sleep(400); await shot(p, kind, 9, 'supplies');
    // 10. the two lines connecting: the golden spike
    await stage(p, `const e = st.players[0], w = st.players[2]; let best = null; for (let i = 0; i < ET.NH; i++) { if (st.track[i] || !ET.passable(i) || ET.H_N[i] || ET.H_R[i] || !ET.req(i, 0)) continue; const de = ET.dist(i, e.head), dw = ET.dist(i, w.head); if (!best || de + dw < best.s) best = { i, s: de + dw }; } const mid = best.i;
      const nbE = ET.NBR[mid].find(j => !st.track[j] && ET.passable(j)), nbW = ET.NBR[mid].find(j => j !== nbE && !st.track[j] && ET.passable(j) && !ET.NBR[j].includes(nbE));
      st.track[nbE] = 1; st.trackLog.push([nbE, 0, 'track', e.head]); e.head = nbE; st.track[nbW] = 3; st.trackLog.push([nbW, 2, 'track', w.head]); w.head = nbW; window.__mid = mid; e.job = null; st.survey[0].push(mid); for (const g in e.stock) e.stock[g] = 30; st.turn.step = 'act'; st.turn.pid = 0; st.turn.wp = { G: 20, L: 20, B: 20, X: 20 }; for (const N of st.nations) N.treaty[0] = true;`);
    await H.idle(p); await p.click('#dtabs button[data-tab=build]');
    const mid = await p.evaluate(() => window.__mid);
    await p.evaluate(h => window.__et.R._debug.viewHex(h, phone ? 0.05 : 0.035, 0.6, 0.55), mid); await H.sleep(2500);
    await p.evaluate(h => { window.ET_TEST_SPEED = 1; window.__et.commit(0, { t: 'build', hex: h }); }, mid);
    await H.waitFor(p, () => window.__et.R._debug.cur() === 'over', null, 30000); await H.sleep(1800);
    await shot(p, kind, 10, 'golden-spike');
    await H.waitFor(p, () => /Who you fought/.test(document.querySelector('#overlayRoot').textContent), null, 60000); await H.sleep(800);
    await shot(p, kind, 11, 'game-over');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 6).join('\n') : `${kind}: shots taken, no page errors`);
}
(async () => { if (which !== 'phone') await run('desktop'); if (which !== 'desktop') await run('phone'); })();
