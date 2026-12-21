// Regression (red first, brief 13). Andy, Dec 21, 2026: "i clicked a broody hen, but don't see an option to assign
// eggs to her". The bird card only offered the nest when it was your turn and you were home, and said nothing
// otherwise. Holds the card to:
//   1. at home on your turn, a broody hen's card offers her fertile eggs;
//   2. on the market trip her card says she is broody and that you give her eggs once you drive home;
//   3. every broody hen's card says, in words, what you can do for her and when.
//   4. Andy, same night, with a screenshot of Dottie: her card showed a purple "Broody" tag, but that was her
//      quirk (goes broody twice as often), not her state; she was laying. A hen who is not broody must not show
//      "Broody" anywhere on her card, and a hen who is broody right now shows a "Broody now" status.
// node tests/regress-broody-picker.js [url]   (Playwright; serve the repo root on :8812)
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8812/games-src/chicken-math/index.html';
const fails = []; const fail = m => { fails.push(m); console.log('FAIL: ' + m); }; const ok = m => console.log('ok: ' + m);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  try { await pg.goto(URL); } catch (e) { fail('no page at ' + URL + ' (serve the repo root on that port)'); await b.close(); process.exit(1); }
  await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cm.fast', 'true'); localStorage.setItem('cm.tour', 'done'); });
  await pg.reload(); await pg.waitForTimeout(300);
  for (const s of ['[data-a="setup"]', '[data-a="begin"]']) { const el = await pg.$(s); if (el) { await el.click(); await pg.waitForTimeout(300); } }
  const mine = () => pg.evaluate(() => CM_UI.S && CM.actor(CM_UI.S.st) === 0 && !CM_UI.U.queue.length && !CM_UI.U.animating);
  for (let i = 0; i < 100 && !(await mine()); i++) { await pg.evaluate(() => CM_UI.skipAll && CM_UI.skipAll()); await pg.waitForTimeout(150); }
  for (const s of ['#big [data-a="next"]', '[data-a="tourEnd"]']) { const el = await pg.$(s + ':visible'); if (el) await el.click().catch(() => {}); }
  // make a grown hen broody, and make sure there are fertile eggs to give her
  const hid = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; const h = F.birds.find(x => x.s === 'h' && x.a >= 2); h.br = 1; h.sit = 0; CM_UI.render(); return { id: h.id, nm: h.nm, fert: CM.fertN(F) }; });
  if (!hid.fert) fail('setup: no fertile eggs on the first day');
  const card = async () => { await pg.evaluate(() => { const s = document.getElementById('sheet'); if (s && !s.hidden) s.querySelector('[data-a="close"]')?.click(); }); const el = pg.locator(`button[data-a="bird"][data-id="${hid.id}"]`).first(); if (await el.count()) await el.click({ force: true }).catch(() => {}); else await pg.evaluate(id => { const x = document.querySelector(`[data-a="bird"][data-id="${id}"]`); x && x.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, hid.id); await pg.waitForTimeout(250); return pg.evaluate(() => { const s = document.getElementById('sheet'); return s && !s.hidden ? s.innerText : ''; }); };
  let t = await card();
  if (!t) fail(`tapping ${hid.nm} opened no card`);
  else if (await pg.$('#sheet [data-a="sit"]')) ok(`at home: ${hid.nm}'s card offers fertile eggs`);
  else fail(`at home on my turn, ${hid.nm}'s card has no way to give her eggs: "${t.replace(/\s+/g, ' ').slice(0, 200)}"`);
  // 4. the quirk is not the state
  const q = await pg.evaluate(() => { const F = CM_UI.S.st.farms[0]; const h = F.birds.find(x => x.s === 'h' && x.a >= 2 && !x.br); h.q = ['broody']; CM_UI.render(); return { id: h.id, nm: h.nm }; });
  const keep = hid.id; hid.id = q.id; let qt = (await card()).replace(/\s+/g, ' '); hid.id = keep;
  if (/broody/i.test(qt)) fail(`${q.nm} is not broody but her card says "Broody" (her quirk): "${qt.slice(0, 200)}"`); else ok(`${q.nm} (not broody, motherly quirk): no "Broody" on her card`);
  let bt = (await card()).replace(/\s+/g, ' ');
  if (!/broody now/i.test(bt)) fail(`${hid.nm} is broody but her card has no "Broody now" status: "${bt.slice(0, 200)}"`); else ok(`${hid.nm}'s card shows "Broody now"`);
  // the market trip
  await pg.evaluate(() => CM_UI.act({ t: 'go' })); await pg.waitForTimeout(400);
  const away = await pg.evaluate(() => !!CM_UI.S.st.farms[0].trip);
  if (!away) fail('setup: could not drive to the market');
  t = await card();
  const tt = t.replace(/\s+/g, ' ');
  if (!/broody/i.test(tt) || !/(home|market)/i.test(tt)) fail(`on the market trip, ${hid.nm}'s card doesn't say she's broody and to give her eggs once home: "${tt.slice(0, 240)}"`);
  else ok(`on the market trip the card explains: "${(tt.match(/[^.]*broody[^.]*\./i) || [''])[0].trim()}"`);
  if (errs.length) fail('page errors: ' + errs.slice(0, 2).join(' | '));
  await b.close();
  if (fails.length) { console.log(`regress-broody-picker: ${fails.length} failed`); process.exit(1); }
  console.log('regress-broody-picker: all passed');
})();
