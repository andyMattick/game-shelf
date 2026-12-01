// NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|land|both|all]: the game explains itself, in the browser.
// Each scene is staged from a real game (a few fields set in the state, then the real UI path):
//   1. ore lifted: miners have dug on a clear world you hold; your station jumps in through the dock, crates rise, a toast
//      says "+N ore lifted from World (cargo N)", the CARGO counter ticks up, the log and the station card say it too;
//   2. ore sold: a laden station jumps into the Core: "+N ₵ sold at Meridian Yards", the credits tick up;
//   3. the shipyard: at the Core the 🛒 Shipyard tab glows and lists the ships, prices, what they do and the caps;
//      elsewhere it says "Ships are sold at the Core or your bases" and its buttons explain instead of buying;
//   4. the base checklist: a world's card and the 🏗 Base button list each requirement with ✓ / ✗ and the numbers;
//   5. the advice line (💡) and the map's mining tags; the advice line toggles off and on;
//   6. the guided tour runs through all 8 steps (Back, Next, Done) and can be re-opened from How to play.
// Screenshots: tests/shots/ux-<size>-*.jpg. Tap targets in the new UI are at least 44 px. No page errors.
const H = require('./helpers.js');
const path = require('path');
const which = process.argv[2] || 'both';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(__dirname, 'shots', `ux-${n}.jpg`);
// stage a scene: run fn(st, LF) on the live game state in the page, then resync the board
const stage = (p, src, arg) => p.evaluate(([src, arg]) => { const L = window.__lf, f = new Function('st', 'LF', 'arg', src); const r = f(L.S.game, L.LF, arg); L.R.setState(null); L.onState(); return r; }, [src, arg]);
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
async function run(kind) {
  const opt = kind === 'phone' ? H.PHONE : kind === 'land' ? H.LAND : H.DESK, b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(opt), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.7; });
    await H.start(p, 3, 'standard', { 'lf:fastBots': true, 'lf:tour': '' });
    ok(await H.myTurn(p, 120000), `${kind}: my turn`);
    // a first game: the tour starts by itself on the first turn, and Skip ends it for good
    ok(await H.waitFor(p, () => !document.getElementById('coach').classList.contains('hidden') && document.getElementById('coach').dataset.step === 'relay' && !!document.querySelector('#relay.coachHi'), null, 15000), `${kind}: the guided tour starts by itself in a first game, the relay highlighted`);
    await p.click('#coach [data-skip]'); await H.sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('lf:tour') === '"done"'), `${kind}: Skip tour ends it and it won't start again`);
    ok(await p.evaluate(() => window.__lf.S.game.players[0].credits === window.__lf.LF.START_CREDITS && window.__lf.LF.START_CREDITS === 25), `${kind}: fleets start with 25 ₵`);

    // ---- 1. ore lifted on arrival ----
    const sc = await stage(p, `
      const s = st.stations[st.turn.sid], o = LF.reach(st, s.sys).find(x => x.d === 1 && x.to !== 0 && !st.map.systems[x.to].port), T = st.map.systems[o.to];
      const w = T.planets.map(id => st.map.planets[id]).filter(LF.isGround).sort((a, b) => (b.site ? 1 : 0) - (a.site ? 1 : 0))[0];
      for (const id of T.planets) { const q = st.pl[id]; if (q.holder != null && q.holder !== 0) { q.holder = null; q.trp = q.min = q.pik = q.sct = 0; } }
      const q = st.pl[w.id]; Object.assign(q, { bugs: 0, hive: 0, holder: 0, min: 2, trp: 1, ore: 5, base: null }); w.site = true; w.rich = 2; st.players[0].known.push(w.id);
      for (const x of st.stations) if (x.pid === 0) x.cargo = 0;
      // the 2 miners and the trooper company come from another station, so the crews stay within the caps
      const other = st.stations.find(x => x.pid === 0 && x.id !== s.id && x.ships.min >= 2 && x.ships.trp >= 1); other.ships.min -= 2; other.ships.trp -= 1;
      return { to: o.to, sys: T.name, pl: w.id, name: w.name, sid: s.id };`);
    await H.idle(p);
    ok(await p.evaluate(() => document.getElementById('cargoTxt').textContent === '◆ 0'), `${kind}: cargo starts at 0`);
    await p.evaluate(to => window.__lf.R.flySys(to), sc.to);
    await p.click(`.jumps button:has-text("${sc.sys}")`);
    ok(await H.waitFor(p, () => window.__lf.S.oreLog.length > 0, null, 30000), `${kind}: the lift beat plays`);
    await H.sleep(250);
    const lift = await p.evaluate(() => ({ log: window.__lf.S.oreLog.map(x => x.text), toast: [...document.querySelectorAll('#toasts .toast.ore')].map(t => t.textContent), bump: document.getElementById('statCargo').className }));
    ok(lift.log[0] === `+5 ore lifted from ${sc.name} (cargo 5)`, `${kind}: the toast says "${lift.log[0]}"`);
    ok(lift.toast.some(t => t.includes('ore lifted')), `${kind}: the ore toast is on screen`);
    ok(/bump/.test(lift.bump), `${kind}: the CARGO counter pulses as it ticks up`);
    await p.screenshot({ path: SHOT(`${kind}-1-ore-lifted`), type: 'jpeg', quality: 80 });
    await H.idle(p); await H.sleep(900);
    ok(await p.evaluate(() => document.getElementById('cargoTxt').textContent === '◆ 5'), `${kind}: CARGO reads ◆ 5 after the beat`);
    ok(await p.evaluate(name => window.__lf.S.game.log.some(l => l.priv === 0 && l.text.includes('lifts 5 ore') && l.text.includes(name)), sc.name), `${kind}: the fleet log says the station lifted 5 ore from ${sc.name}`);
    ok(await p.evaluate(sid => { const L = window.__lf; L.showCard(L.stationCard(sid), null, null, true); const t = document.getElementById('card').textContent; L.hideCard(); return /LIFTED\+5 ore from/.test(t) && /CARGO◆ 5 ore/.test(t); }, sc.sid), `${kind}: the station card shows the cargo and the last lift`);
    ok(await p.evaluate(() => [...document.querySelectorAll('#panel .s.ore, #panel .prow')].length > 0), `${kind}: the dock renders after the lift`);

    // ---- 2. the base checklist on the world's card (now: 2 miners, held, clear, 0 stockpile + 5 cargo) ----
    await stage(p, `st.players[0].credits = 4;`);
    await H.idle(p);
    await p.evaluate(pl => { const L = window.__lf; L.R.flyPlanet(pl); L.showCard(L.planetCard(pl), null, null, true); }, sc.pl);
    await H.sleep(1600);
    const chk = await p.evaluate(() => [...document.querySelectorAll('#card .chk span')].map(s => s.textContent));
    ok(chk.includes('✓ no bugs') && chk.includes('✓ you hold it') && chk.includes('✓ 2 of 2 miners') && chk.includes('✗ 5 of 8 ore (cargo)') && chk.includes('✗ 4 of 6 ₵'), `${kind}: the card's checklist: ${chk.join(' | ')}`);
    ok(await p.evaluate(() => /MINING/.test(document.getElementById('card').textContent) && /\+4\/round/.test(document.getElementById('card').textContent)), `${kind}: the card says the world digs +4 a round`);
    const bb = await p.$('#card [data-base]');
    ok(!!bb && /missing/.test(await bb.textContent()), `${kind}: the card's 🏗 Base button says what is missing`);
    await p.screenshot({ path: SHOT(`${kind}-2-base-checklist`), type: 'jpeg', quality: 80 });
    // (aria-disabled: a person can still tap it and is told why; Playwright needs force for that)
    if (bb) { await bb.evaluate(e => e.scrollIntoView({ block: 'center' })); await bb.click({ force: true }); await H.sleep(200); ok(await p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].some(t => /✗ 5 of 8 ore/.test(t.textContent) && /✗ 4 of 6 ₵/.test(t.textContent))), `${kind}: tapping it lists the missing requirements`); }
    await p.evaluate(() => window.__lf.hideCard());
    // the dock's base button turns gold when every requirement is met, and builds the base
    await stage(p, `st.players[0].credits = 14; st.pl[arg].ore = 3;`, sc.pl);
    await H.idle(p);
    const ready = await p.evaluate(pl => { const b = document.querySelector(`#panel [data-base="${pl}"]`); return b && { gold: b.classList.contains('gold'), t: b.textContent }; }, sc.pl);
    ok(ready && ready.gold && /Build base/.test(ready.t), `${kind}: with everything met the dock button reads "${ready && ready.t}"`);
    ok(await p.evaluate(() => document.getElementById('coachLine').dataset.k === 'base'), `${kind}: the advice line says to build the base`);
    await p.screenshot({ path: SHOT(`${kind}-3-helper-line`), type: 'jpeg', quality: 80 });
    await p.click(`#panel [data-base="${sc.pl}"]`); await H.idle(p);
    ok(await p.evaluate(pl => !!window.__lf.S.game.pl[pl].base && window.__lf.S.game.pl[pl].base.owner === 0, sc.pl), `${kind}: the base is built from the dock`);

    // ---- 3. the shipyard here (your new base) ----
    await H.idle(p); await H.sleep(300);
    ok(await p.evaluate(() => !!document.querySelector('#dtabs button.open[data-tab=yard]') && !!document.querySelector('.yardBanner')), `${kind}: the Shipyard tab glows and the Worlds tab shows "🛒 Shipyard open"`);
    await p.click('#dtabs [data-tab=yard]'); await H.sleep(250);
    const yd = await p.evaluate(() => ({ head: document.querySelector('.yardHead').textContent, rows: document.querySelectorAll('.yr').length, buy: !!document.querySelector('.yr [data-buy=min].go') }));
    ok(/Shipyard · your base on/.test(yd.head) && /Troopers \d+\/10/.test(yd.head) && /Miners \d+\/10/.test(yd.head) && yd.rows === 8 && yd.buy, `${kind}: the shipyard lists 8 ships with the caps (${yd.head.slice(0, 90)})`);
    const before = await p.evaluate(() => window.__lf.S.game.stations[window.__lf.S.game.turn.sid].ships.min);
    await p.click('.yr [data-buy=min]'); await H.idle(p);
    ok(await p.evaluate(b => window.__lf.S.game.stations[window.__lf.S.game.turn.sid].ships.min === b + 1, before), `${kind}: a miner bought from the shipyard`);
    await p.click('#dtabs [data-tab=yard]').catch(() => {}); await H.sleep(200);
    await p.screenshot({ path: SHOT(`${kind}-4-shipyard`), type: 'jpeg', quality: 80 });
    const sm1 = await small(p, '#panel .btn, #dtabs button, #coachLine button, #away button');
    ok(!sm1.length, `${kind}: dock buttons are at least 44 px${sm1.length ? ' (' + JSON.stringify(sm1.slice(0, 4)) + ')' : ''}`);

    // ---- 4. ore sold at the Core ----
    await p.click('#endTurn'); ok(await H.myTurn(p, 300000), `${kind}: back to my turn`);
    const sc2 = await stage(p, `
      const s = st.stations[st.turn.sid]; s.sys = st.map.coreTo[0]; s.cargo = 7; s.fuel = 6; st.players[0].credits = 9; return { sid: s.id };`);
    await H.idle(p);
    const away = await p.evaluate(() => !document.getElementById('away').classList.contains('hidden') && document.getElementById('away').textContent);
    ok(away === false || /While you were away/.test(away), `${kind}: "While you were away" ${away ? 'shows: ' + away.slice(19, 120) : 'is quiet (nothing happened to you)'}`);
    const n0 = await p.evaluate(() => window.__lf.S.oreLog.length);
    await p.click('.jumps button:has-text("Meridian")');
    ok(await H.waitFor(p, n0 => window.__lf.S.oreLog.length > n0, n0, 30000), `${kind}: the sale beat plays`);
    await H.sleep(200);
    const sold = await p.evaluate(() => window.__lf.S.oreLog.slice(-1)[0].text);
    ok(sold === '+7 ₵ sold at Meridian Yards', `${kind}: the toast says "${sold}"`);
    await H.idle(p); await H.sleep(900);
    ok(await p.evaluate(() => document.getElementById('credTxt').textContent === '16 ₵' && document.getElementById('cargoTxt').textContent === '◆ 0'), `${kind}: credits tick to 16 ₵ and cargo to 0`);
    ok(await p.evaluate(() => window.__lf.S.game.log.some(l => l.priv === 0 && /sells 7 ore at Meridian Yards: \+7 ₵/.test(l.text))), `${kind}: the log says the sale`);
    ok(await p.evaluate(() => /Shipyard · Meridian Yards/.test((document.querySelector('.yardBanner') || {}).textContent || 'x') || !!document.querySelector('#dtabs button.open[data-tab=yard]')), `${kind}: the Core's shipyard is open`);

    // ---- 5. the shipyard elsewhere, the advice line, the mining tags ----
    await p.click('#endTurn'); ok(await H.myTurn(p, 300000), `${kind}: back to my turn again`);
    const sc3 = await stage(p, `
      const s = st.stations[st.turn.sid], o = LF.reach(st, s.sys).find(x => x.d === 1 && x.to !== 0 && !st.map.systems[x.to].port && !LF.myBaseIn(st, 0, x.to)), T = st.map.systems[o.to];
      const ws = T.planets.map(id => st.map.planets[id]).filter(LF.isGround);
      for (const id of T.planets) { const q = st.pl[id]; if (q.base && q.base.owner !== 0) q.base = null; if (q.holder != null && q.holder !== 0) { q.holder = null; q.trp = q.min = q.pik = q.sct = 0; } }
      const a = ws[0], c = ws[1] || null; Object.assign(st.pl[a.id], { bugs: 0, hive: 0, holder: null, min: 0, trp: 0, ore: 0, base: null }); a.site = true; a.rich = 3; st.players[0].known.push(a.id);
      if (c) { Object.assign(st.pl[c.id], { bugs: 3, hive: 0, holder: 0, min: 1, trp: 2, ore: 0, base: null }); c.site = true; st.players[0].known.push(c.id); }
      s.ships.min = Math.max(2, s.ships.min); s.ships.trp = Math.max(1, s.ships.trp); s.cargo = 0;
      return { to: o.to, sys: T.name, a: a.name, aId: a.id, c: c && c.name, cId: c && c.id };`);
    await H.idle(p);
    await p.click(`.jumps button:has-text("${sc3.sys}")`); await H.idle(p); await H.sleep(500);
    const line = await p.evaluate(() => document.querySelector('#coachLine .go2').textContent);
    ok(line.includes(`${sc3.a} is clear: land 2 miners`), `${kind}: the advice line: "${line}"`);
    await p.click('#dtabs [data-tab=yard]'); await H.sleep(200);
    const no = await p.evaluate(() => ({ head: document.querySelector('.yardHead').textContent, dis: document.querySelectorAll('.yr [aria-disabled=true]').length }));
    ok(/No shipyard here/.test(no.head) && /Core \(Meridian Yards\) or your own bases/.test(no.head) && no.dis === 8, `${kind}: elsewhere the Shipyard tab explains where ships are sold`);
    await p.$eval('.yr [data-buy=gun]', e => e.scrollIntoView({ block: 'center' })); await p.click('.yr [data-buy=gun]', { force: true }); await H.sleep(200);
    ok(await p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].some(t => t.textContent === 'Ships are sold at the Core or your bases')), `${kind}: tapping Buy there says "Ships are sold at the Core or your bases"`);
    await p.click('#dtabs [data-tab=worlds]'); await H.sleep(200);
    if (sc3.c) {
      const ws = await p.evaluate(id => (document.querySelector(`#panel .prow[data-pl="${id}"] .ws`) || {}).textContent, sc3.cId);
      ok(ws === '⛏ not digging: 3 bugs', `${kind}: the dock says why ${sc3.c} isn't digging: "${ws}"`);
      const chk2 = await p.evaluate(id => [...document.querySelectorAll(`#panel .prow[data-pl="${id}"] .chk span`)].map(s => s.textContent), sc3.cId);
      ok(chk2.includes('✗ 3 bugs left') && chk2.includes('✓ you hold it') && chk2.includes('✗ 1 of 2 miners'), `${kind}: the dock's checklist: ${chk2.join(' | ')}`);
    }
    // close up on the system: the mining tags on the map
    await p.evaluate(to => window.__lf.R.flySys(to), sc3.to); await H.sleep(2200);
    await p.screenshot({ path: SHOT(`${kind}-5-helper-line-and-tags`), type: 'jpeg', quality: 80 });
    // the advice line turns off and on
    await p.click('#coachLine .x'); await H.sleep(150);
    ok(await p.evaluate(() => document.getElementById('coachLine').classList.contains('hidden') && localStorage.getItem('lf:coach') === 'false'), `${kind}: ✕ turns the advice line off`);
    await p.click('#menuBtn'); await p.click('#mCoach'); await H.sleep(150);
    ok(await p.evaluate(() => !document.getElementById('coachLine').classList.contains('hidden')), `${kind}: the menu turns it back on`);

    // ---- 6. the guided tour: all the way through, then again from How to play ----
    await p.evaluate(() => window.__lf.startTour()); await H.sleep(300);
    const steps = [];
    for (let i = 0; i < 8; i++) {
      const st = await p.evaluate(() => ({ id: document.getElementById('coach').dataset.step, hi: document.querySelectorAll('.coachHi').length, vis: !document.getElementById('coach').classList.contains('hidden') }));
      steps.push(st.id + (st.hi ? '*' : ''));
      if (i === 0 || i === 4) await p.screenshot({ path: SHOT(`${kind}-6-tour-step-${i + 1}`), type: 'jpeg', quality: 80 });
      if (i === 2) { await p.click('#coach [data-back]'); await H.sleep(100); ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'jump'), `${kind}: tour Back works`); await p.click('#coach [data-next]'); await H.sleep(100); }
      await p.click('#coach [data-next]'); await H.sleep(150);
    }
    ok(steps.length === 8 && await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && localStorage.getItem('lf:tour') === '"done"'), `${kind}: the tour runs through 8 steps and closes (${steps.join(' ')}; * = a highlighted target)`);
    await p.click('#menuBtn'); await p.click('#mRules'); await H.sleep(200);
    ok(await p.evaluate(() => /Lift and sell/.test(document.querySelector('#overlayRoot').textContent) && /Build a base/.test(document.querySelector('#overlayRoot').textContent)), `${kind}: How to play explains lifting, selling and bases`);
    await p.click('#rTour'); await H.sleep(200);
    ok(await p.evaluate(() => document.getElementById('coach').dataset.step === 'relay' && !document.getElementById('coach').classList.contains('hidden')), `${kind}: How to play re-opens the tour`);
    const sm2 = await small(p, '#coach button');
    ok(!sm2.length, `${kind}: tour buttons are at least 44 px${sm2.length ? ' ' + JSON.stringify(sm2) : ''}`);
    await p.click('#coach [data-skip]'); await H.sleep(150);
    ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), `${kind}: Skip tour closes it`);
    // the bots carry on with the new UI in place
    await p.click('#endTurn'); ok(await H.myTurn(p, 300000), `${kind}: a full round with the new UI`);
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 8).join('\n') : `${kind}: no page errors`); if (errs.length) fails++;
}
(async () => { const list = which === 'both' ? ['desktop', 'phone'] : which === 'all' ? ['desktop', 'phone', 'land'] : [which]; for (const k of list) await run(k); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); })();
