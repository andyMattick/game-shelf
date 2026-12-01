// NODE_PATH=$(npm root -g) node tests/cover.js: draws cover.jpg (480x640) from a real in-game render: under the water,
// the brass Nautilus with its lamps lit, a giant squid closing in, the Spire's glossy hull and the hunters overhead.
const { launch, page, wait, until } = require('./_util');
const sharp = require('sharp');
(async () => {
  const b = await launch(), ctx = await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 });
  const p = await page(ctx, null, 0.05);
  await p.goto('http://localhost:8800/silent-deep/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.evaluate(() => {
    let st = SD.newGame({ seed: 48, players: [{ name: 'Nemo', side: 'sub' }, { name: 'Vey', side: 'alien', bot: true }, { name: 'Oru', side: 'alien', bot: true }] });
    st.weatherPlan = st.weatherPlan.map(() => ({ kind: 'clear', band: null })); st.weather = st.weatherPlan[1];
    const sp = st.ships[0], s = st.subs[0]; s.card = 'h0';
    st.terr = st.terr.map((t, i) => { const c = i % 9, r = Math.floor(i / 9); return Math.abs(c - Math.floor(sp.x / 10)) <= 2 && Math.abs(r - Math.floor(sp.y / 10)) <= 3 && (t === 'R' || t === 'K') ? '.' : t; });
    s.x = sp.x - 3; s.y = sp.y + 8; s.depth = 'deep'; s.track = [{ x: s.x - 8, y: s.y + 10, depth: 'deep', turn: 0 }, { x: s.x, y: s.y, depth: 'deep', turn: 1 }];
    st.ships[1].x = sp.x + 11; st.ships[1].y = sp.y + 4; st.ships[2].x = sp.x - 12; st.ships[2].y = sp.y + 2;
    const m = st.monsters[0]; m.x = s.x + 6; m.y = s.y - 7; m.depth = 'deep'; m.alive = true;
    st.monsters[1].x = 10; st.monsters[1].y = 80;
    __sdTest.resumeLocal({ v: 1, game: st, setup: { players: st.players, mode: 'hunt', obj: 'card' }, seen: { sub0: 0 } });
  });
  await until(p, () => !!(window.__sd && __sd.view), null, 20000, 'view');
  await p.evaluate(() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); });
  await p.addStyleTag({ content: '#hud,#camBar,#capBar,#side,#toasts,#banner,#overlayRoot{display:none!important}#game{display:block!important}#stage{position:fixed!important;inset:0!important}' });
  await p.evaluate(() => __sdTest.R().resize());
  await p.evaluate(() => { const me = __sd.view.me, R = __sdTest.R(); R._debug.clean(true); const f = Math.atan2(0.8, -1.0); R._debug.view(f - Math.PI / 2, -0.06, 0.19, (me.x - 45) / 10 + 0.3, (me.y - 45) / 10 - 0.35, -0.5); R._debug.snap(); });
  await wait(3000);
  await p.evaluate(() => __sdTest.R().freeze(true));
  await p.evaluate(() => {
    const g = document.createElement('div'); Object.assign(g.style, { position: 'fixed', left: 0, right: 0, top: 0, height: '230px', background: 'linear-gradient(180deg,rgba(2,8,14,.88),rgba(2,8,14,0))', zIndex: 98 });
    const d = document.createElement('div');
    d.innerHTML = '<div style="font:900 64px/0.95 Cinzel,Georgia,serif;letter-spacing:.08em;color:#f6dca0;text-shadow:0 3px 0 #4a3210,0 0 26px rgba(242,198,106,.45)">SILENT<br>DEEP</div><div style="margin-top:10px;font:700 13px Oxanium,system-ui,sans-serif;letter-spacing:.2em;color:#9af4ff;text-shadow:0 0 10px rgba(70,232,255,.6)">1870 · THE NAUTILUS · THE ALIEN FLEET</div>';
    Object.assign(d.style, { position: 'fixed', left: 0, right: 0, top: '22px', textAlign: 'center', zIndex: 99 });
    const f = document.createElement('div'); f.textContent = 'HIDE · HUNT · LISTEN'; Object.assign(f.style, { position: 'fixed', left: 0, right: 0, bottom: '16px', textAlign: 'center', font: '700 13px Georgia,serif', letterSpacing: '.3em', color: '#f2c66a', textShadow: '0 1px 4px #000', zIndex: 99 });
    const fb = document.createElement('div'); Object.assign(fb.style, { position: 'fixed', left: 0, right: 0, bottom: 0, height: '90px', background: 'linear-gradient(0deg,rgba(2,8,14,.8),rgba(2,8,14,0))', zIndex: 98 });
    document.body.append(g, d, fb, f);
  });
  await wait(300);
  const png = await p.screenshot({ type: 'png' });
  await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(__dirname + '/../cover.jpg');
  await sharp(png).resize(480, 640).png().toFile(__dirname + '/shots/cover.png');
  console.log(p.errs.length ? p.errs.join('\n') : 'cover.jpg written');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
