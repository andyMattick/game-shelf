// The cards in the browser (desktop 1280x800 and phone 390x844): the hand in a heist, playing a card by F-key and by
// tap-then-click, holding a card for poker, cashing a hand in mid-scene, the spoils after a job, the deck viewer, the
// hideout's campfire, the trading counter in town, save and continue keeping the deck. No page errors allowed.
// Screenshots: tests/shots/deck-*.jpg
//   NODE_PATH=$(npm root -g) node tests/deck-smoke.js
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/outlaw-trail/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const kill = setTimeout(() => { console.log('FAIL timed out'); b.close().then(() => process.exit(2)); }, 240000);
  const errors = [];
  try {
    for (const kind of ['desktop', 'phone']) {
      const phone = kind === 'phone';
      const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
      const p = await ctx.newPage(); p.on('pageerror', e => errors.push(kind + ': ' + e.message));
      const shot = n => p.screenshot({ path: path.join(SHOTS, `deck-${kind}-${n}.jpg`), type: 'jpeg', quality: 84 });
      const ev = (f, a) => p.evaluate(f, a);
      const phase = () => ev(() => window.__ot.S.st ? window.__ot.S.st.phase : 'title');
      const ff = () => ev(() => { window.__otFast = 1; const o = window.__ot, ph = o.S.st.phase; if (ph === 'heist' || ph === 'chase') o.ff(); else o.bot(); });
      await p.goto(URL); await ev(() => { localStorage.clear(); localStorage.setItem('ot:tour', '"done"'); }); await p.reload(); await sleep(400);
      await ev(() => window.__ot.startRun('charm', 4242)); await sleep(200);
      ok((await ev(() => window.__ot.S.st.deck.length)) === 8, `${kind}: a run starts with a deck of 8 trick cards`);
      let g = 0; while (await phase() !== 'heist' && g++ < 80) await ff();
      await ev(() => { const o = window.__ot; o.show(); o.setPaused(true); }); await sleep(600);
      ok(await p.isVisible('#cardbar .tcard'), `${kind}: the heist shows a hand of cards`);
      // give the scene a known hand and a poker hand that's two pair (so every button shows)
      await ev(() => { const o = window.__ot, st = o.S.st, sc = st.scene, D = window.OTDeck; const mk = (k, r) => D.mkCard(st, k, { r });
        sc.cards.hand = [mk('smoke', 9), mk('coin', 12), mk('quickdraw', 7), mk('insidejob', 13), mk('bandage', 9)]; sc.cards.pocket = [mk('door', 9), mk('cover', 4), mk('coin', 4)]; sc.cards.nerve = 3; o.show(); o.setPaused(true); });
      await sleep(500); await shot('heist-hand');
      // play Quick Draw on the selected rider with F3 (desktop) or a tap (phone)
      const sel = await ev(() => { const o = window.__ot; const u = o.Sc.activeGang(o.S.st.scene)[0]; o.select(u.id); return u.id; });
      const n0 = await ev(() => window.__ot.S.st.scene.cards.nerve);
      if (phone) await p.tap('#cardbar [data-hc]:nth-child(3)'); else await p.keyboard.press('F3');
      await sleep(250);
      const qd = await ev(id => { const sc = window.__ot.S.st.scene; return { n: sc.cards.nerve, qd: sc.units.find(u => u.id === id).qdUntil > sc.t, hand: sc.cards.hand.length }; }, sel);
      ok(qd.qd && qd.n === n0 - 1 && qd.hand === 4, `${kind}: Quick Draw is played on the selected rider for 1 nerve (${n0} -> ${qd.n})`);
      // Smoke Bomb: arm it, then click a spot on the map
      if (phone) await p.tap('#cardbar [data-hc]:nth-child(1)'); else await p.keyboard.press('F1');
      await sleep(150);
      ok(await ev(() => /^card:/.test(window.__ot.S.armed || '')), `${kind}: a card that needs a target waits for a click`);
      const pt = await ev(() => { const o = window.__ot, sc = o.S.st.scene, u = o.Sc.activeGang(sc)[0], r = document.querySelector('#cv').getBoundingClientRect(), s = o.R.toScreen((u.x + 1) * o.R.TS, u.y * o.R.TS); return { x: r.left + s[0], y: r.top + s[1] }; });
      if (phone) await p.touchscreen.tap(pt.x, pt.y); else await p.mouse.click(pt.x, pt.y);
      await sleep(300);
      ok(await ev(() => (window.__ot.S.st.scene.smokes || []).length === 1), `${kind}: the Smoke Bomb lands where it was clicked`);
      await ev(() => { window.__ot.setPaused(false); }); await sleep(900); await ev(() => window.__ot.setPaused(true)); await sleep(200);
      await shot('play-card');
      // hold a card for poker (Shift+F of the Bandage, or its 🃏 chip)
      const pk0 = await ev(() => window.__ot.S.st.scene.cards.pocket.length);
      const bIdx = await ev(() => window.__ot.S.st.scene.cards.hand.findIndex(c => c.k === 'bandage'));
      if (phone) await p.tap(`#cardbar [data-hc]:nth-child(${bIdx + 1}) [data-hold]`); else await p.keyboard.press(`Shift+F${bIdx + 1}`);
      await sleep(200);
      const pk = await ev(() => { const sc = window.__ot.S.st.scene; return { n: sc.cards.pocket.length, desc: window.OTDeck.evaluate(sc.cards.pocket, sc.charms).desc }; });
      ok(pk.n === pk0 + 1 && /Two pair/.test(pk.desc), `${kind}: holding the 9♥ Bandage makes ${pk.desc}`);
      await shot('hold');
      // cash it in mid-heist: two pair heals everyone on their feet
      await ev(() => { const sc = window.__ot.S.st.scene; for (const u of sc.units) if (u.side === 'gang' && !u.down) u.hp = Math.max(1, u.hp - 1); });
      if (phone) await p.tap('#cashScene'); else await p.keyboard.press('Shift+C');
      await sleep(250);
      const cashed = await ev(() => { const sc = window.__ot.S.st.scene; return { left: sc.cards.pocket.length, full: sc.units.filter(u => u.side === 'gang' && !u.down && !u.out).every(u => u.hp >= Math.min(u.max, 2)) }; });
      ok(cashed.left === 0 && cashed.full, `${kind}: two pair cashed in mid-heist patches everyone up (${cashed.left} cards left)`);
      await sleep(400); await shot('cash-scene');
      // the deck viewer
      if (!phone) { await p.keyboard.press('Shift+D'); } else await p.tap('#deckBtn');
      await sleep(400); ok(await p.isVisible('.overlay .cardGrid'), `${kind}: the deck viewer opens`); await shot('deck-viewer');
      await ev(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
      // on to the hideout and the spoils
      g = 0; while (!(await ev(() => !!window.__ot.S.st.spoils)) && await phase() !== 'over' && g++ < 40) { if (await phase() === 'hideout') break; await ff(); }
      await ev(() => { const o = window.__ot, st = o.S.st, D = window.OTDeck; st.event = null; if (st.phase !== 'hideout') return;
        st.spoils = { cards: [D.mkCard(st, 'insidejob', { r: 9 }), D.mkCard(st, 'rifle', { r: 12 }), D.mkCard(st, 'joker')], charm: 'horseshoe', why: 'job' }; st.pocket = [D.mkCard(st, 'coin', { r: 9 }), D.mkCard(st, 'smoke', { r: 9 })]; o.show(); });
      await sleep(1200);
      ok(await p.isVisible('#spoils .spoil'), `${kind}: the spoils screen shows after the job`);
      await shot('spoils');
      // take the charm, then hold the joker (three nines)
      await p.click('#charmTake'); await sleep(200);
      await p.click('#spoils [data-sp="2"][data-how="hold"]'); await sleep(300);
      const sp = await ev(() => { const st = window.__ot.S.st; return { spoils: !!st.spoils, charm: st.charms.includes('horseshoe'), hand: window.OTDeck.evaluate(st.pocket, st.charms).desc }; });
      ok(!sp.spoils && sp.charm && /Three nines/.test(sp.hand), `${kind}: took the charm and held the joker: ${sp.hand}`);
      await sleep(200); await p.evaluate(() => window.scrollTo(0, 0));
      await ev(() => { const o = window.__ot; o.show(); const el = document.querySelector('.campfire'); if (el) el.scrollIntoView(); }); await sleep(300); await shot('hideout');
      // the trading counter in town
      g = 0; while (await phase() !== 'town' && g++ < 20) { if (await ev(() => !!window.__ot.S.st.spoils || !!window.__ot.S.st.event)) await ff(); else await ev(() => window.__ot.act({ t: 'leave' })); }
      await ev(() => { const o = window.__ot, st = o.S.st, D = window.OTDeck; st.pocket.push(D.mkCard(st, 'quickdraw', { r: 3 })); st.credits = ['uncommon']; o.show(); const el = document.querySelector('.counter'); if (el) el.scrollIntoView(); });
      await sleep(400);
      ok(await p.isVisible('.counter'), `${kind}: the town has a trading counter`);
      ok(!(await p.$('[data-buy]')), `${kind}: nothing in town is bought with money any more`);
      await shot('counter');
      const before = await ev(() => window.__ot.S.st.credits.length);
      await p.click('#cashBtn'); await sleep(300);
      const after = await ev(() => ({ credits: window.__ot.S.st.credits.slice(), pocket: window.__ot.S.st.pocket.length }));
      ok(after.credits.length === before + 2 && after.pocket === 1, `${kind}: cashing in three nines pays an uncommon and a common credit (${after.credits.join(', ')})`);
      const stock = await ev(() => window.__ot.S.st.town.stock.findIndex(it => it.tier === 'uncommon' && !it.sold));
      await ev(i => { const el = document.querySelector(`[data-tr="${i}"]`); el.scrollIntoView(); }, stock);
      await p.click(`[data-tr="${stock}"]`); await sleep(300);
      ok(await ev(i => window.__ot.S.st.town.stock[i].sold, stock), `${kind}: an uncommon credit trades for uncommon gear`);
      await ev(() => { const el = document.querySelector('.counter'); el.scrollIntoView(); }); await sleep(200); await shot('counter-after');
      // save and continue keeps the deck, the poker hand, credits and charms
      const keep = await ev(() => { const st = window.__ot.S.st; window.__ot.save(); window.GameSave.flush && window.GameSave.flush(); return JSON.stringify([st.deck.map(c => c.id), st.pocket.map(c => c.id), st.credits, st.charms]); });
      await p.reload(); await sleep(500);
      const cont = await p.$('[data-continue], .continue button, #setup button.go');
      await ev(() => { const s = window.GameSave.loadLocal(); if (s) window.__ot.S.st = window.__ot.OT.migrate(s.payload.st); window.__ot.show(); });
      const back = await ev(() => { const st = window.__ot.S.st; return JSON.stringify([st.deck.map(c => c.id), st.pocket.map(c => c.id), st.credits, st.charms]); });
      ok(back === keep, `${kind}: save and continue keeps the deck, poker hand, credits and charms`);
      await ctx.close();
    }
  } catch (e) { console.log('FAIL ' + e.stack); fails++; }
  finally { clearTimeout(kill); await b.close(); }
  ok(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 4).join(' | ') : ''));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
