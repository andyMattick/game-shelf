// NODE_PATH=$(npm root -g) node tests/scenes.js [tag] [desk|phone]: the graphics review's weather and trouble pictures:
// a railhead in winter with the cavalry called in, the whole map in winter, a blizzard on a railhead (frozen mid-beat)
// and a raid on a town, into tests/shots/<tag>-<desk|phone>-*.jpg.
const H = require('./helpers.js');
const path = __dirname + '/shots/';
const TAG = process.argv[2] || 'dev', size = process.argv[3] === 'phone' ? H.PHONE : H.DESK, K = process.argv[3] === 'phone' ? 'phone' : 'desk';
(async () => { const b = await H.launch(); const errs = []; try { const ctx = await b.newContext(size), p = await ctx.newPage(); H.watch(p, errs, 's');
  await p.addInitScript(() => { window.ET_TEST_SPEED = 0.3; });
  await H.start(p, 4, 'E1', 'standard'); await H.sleep(1200);
  await H.ffwd(p, 'ET.season(st) === 3 && st.round >= 8 && ET.actor(st) === 0 && st.turn.step === "act"');
  await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
  // winter in the high country: a west line in the Sierra, with the cavalry called in on CB&P
  await p.evaluate(() => { const L = window.__et, st = L.S.game; st.players[0].cavalry = true; L.R.setState(null); L.onState(); });
  await H.idle(p);
  await p.evaluate(() => { const L = window.__et, st = L.S.game; L.R._debug.viewHex(st.players[0].head, 0.03, 0.5, 0.6); }); await H.sleep(3000);
  await p.screenshot({ path: path + `${TAG}-${K}-winter-cavalry.jpg`, type: 'jpeg', quality: 80 });
  await p.evaluate(() => { const L = window.__et; L.R.home(); }); await H.sleep(3500);
  await p.screenshot({ path: path + `${TAG}-${K}-winter-home.jpg`, type: 'jpeg', quality: 80 });
  // a blizzard beat on S&S's railhead, frozen mid-way
  await p.evaluate(() => { const L = window.__et, st = L.S.game, q = st.players[2]; window.ET_TEST_SPEED = 3; st.fx.seq++; st.fxq.push({ seq: st.fx.seq, kind: 'blizzard', pid: 2, hex: q.head, snow: true }); L.R.setState(st, L.S.viewer); });
  await H.waitFor(p, () => window.__et.R._debug.cur() === 'weather', null, 20000); await H.sleep(2200); await p.evaluate(() => window.__et.R._debug.freeze(true)); await H.sleep(600);
  await p.screenshot({ path: path + `${TAG}-${K}-blizzard.jpg`, type: 'jpeg', quality: 80 });
  await p.evaluate(() => window.__et.R._debug.freeze(false)); await H.idle(p);
  // a raid on a town
  await p.evaluate(() => { const L = window.__et, st = L.S.game, t = st.towns.find(q => !q.dead) ; window.ET_TEST_SPEED = 3; st.fx.seq++; st.fxq.push({ seq: st.fx.seq, kind: 'raid', pid: t.owner, nat: 0, target: 'town', town: st.towns.indexOf(t), hex: t.hex }); L.R.setState(st, L.S.viewer); });
  await H.waitFor(p, () => window.__et.R._debug.cur() === 'raid', null, 20000); await H.sleep(2500); await p.evaluate(() => window.__et.R._debug.freeze(true)); await H.sleep(600);
  await p.screenshot({ path: path + `${TAG}-${K}-raid.jpg`, type: 'jpeg', quality: 80 });
 } finally { await b.close(); } console.log(errs.length ? errs.join('\n') : 'scenes ok'); })();
