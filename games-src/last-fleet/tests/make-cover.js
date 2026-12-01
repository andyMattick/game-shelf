// NODE_PATH=$(npm root -g) node tests/make-cover.js: cover.jpg (480x640) from a real in-game render: troopers landing on
// a hive mother's world (the surface battle arena), the title set on top.
const H = require('./helpers.js');
const sharp = require('sharp');
const path = require('path');
(async () => {
  const b = await H.launch(), ctx = await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; H.watch(p, errs, 'cover');
  try {
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.2; });
    await H.start(p, 4, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
    await H.ffwd(p, 'st.round >= 4 && LF.actor(st) === 0 && st.turn.step === "act"'); await H.idle(p);
    // a landing on a hive mother's world: drop pods down, troopers firing, the brood and the mother on the right
    await p.addStyleTag({ content: '.top,.dock,#viewCtl,#capBar,#toasts,#banner,#card,#icard,#seqSkip,#arenaSkip{display:none!important}#game{grid-template-rows:1fr!important;grid-template-columns:1fr!important}#stage{grid-row:1!important;grid-column:1!important}' });
    await p.evaluate(() => { window.LF_TEST_SPEED = undefined; document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__lf.R.resize(); }); await H.sleep(500);
    await p.evaluate(() => { const L = window.__lf, st = JSON.parse(JSON.stringify(L.S.game)), LF = L.LF, s = st.stations[st.turn.sid]; s.ships.trp = 7; s.ships.gun = 4; s.ships.car = 2;
      const hv = LF.planetsIn(st, s.sys).filter(LF.isGround)[0]; Object.assign(st.pl[hv.id], { bugs: 14, hive: 14, holder: null, trp: 0, min: 0, pik: 0, base: null }); if (!st.players[0].known.includes(hv.id)) st.players[0].known.push(hv.id); window.__hv = hv.id;
      L.S.game = st; L.R.setState(null); L.onState(); });
    await H.sleep(800);
    await p.evaluate(() => window.__lf.commit(0, { t: 'drop', planet: window.__hv, ships: { trp: 7 }, order: 'raid' }));
    await H.waitFor(p, () => window.__lf.R.arenaOn(), null, 30000);
    await p.evaluate(() => { const c = document.querySelector('.ov3d'); if (c) c.style.visibility = 'hidden'; });
    await H.sleep(5600);
    const raw = path.join(__dirname, 'shots', 'cover-raw.png'); await p.screenshot({ path: raw });
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02040c" stop-opacity=".8"/><stop offset=".28" stop-color="#02040c" stop-opacity="0"/><stop offset=".82" stop-color="#02040c" stop-opacity="0"/><stop offset="1" stop-color="#02040c" stop-opacity=".85"/></linearGradient></defs><rect width="480" height="640" fill="url(#g)"/>
      <text x="240" y="92" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="bold" font-size="60" letter-spacing="3" fill="#ffffff" stroke="#0a2c48" stroke-width="2">LAST <tspan fill="#ffcf6a">FLEET</tspan></text>
      <text x="240" y="128" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="700" font-size="15" letter-spacing="4" fill="#a8ecff">RUN THE RELAY · CLEAR THE SWARM</text>
      <text x="240" y="604" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="700" font-size="15" letter-spacing="2" fill="#e9f1ff">2 to 5 fleets · battle stations · bugs · bases</text></svg>`);
    await sharp(raw).resize(480, 640).composite([{ input: svg, top: 0, left: 0 }]).jpeg({ quality: 86 }).toFile(path.join(__dirname, '..', 'cover.jpg'));
    console.log('cover.jpg written');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 5).join('\n') : 'no page errors');
})();
