// NODE_PATH=$(npm root -g) node tests/make-cover.js: cover.jpg (480x640) from a real in-game render: a battle station
// with its escorts over a system where a hive mother's world glows, the title set on top.
const H = require('./helpers.js');
const sharp = require('sharp');
const path = require('path');
(async () => {
  const b = await H.launch(), ctx = await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; H.watch(p, errs, 'cover');
  try {
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.2; });
    await H.start(p, 4, 'standard', { 'lf:fastBots': true }); await H.myTurn(p, 120000);
    await H.ffwd(p, 'st.round >= 4 && LF.actor(st) === 0 && st.turn.step === "act"'); await H.idle(p);
    const tgt = await p.evaluate(() => {
      const L = window.__lf, st = JSON.parse(JSON.stringify(L.S.game)), s = st.stations[st.turn.sid], sys = s.sys === 0 ? 1 : s.sys; s.sys = sys;
      const ps = L.LF.planetsIn(st, sys).filter(L.LF.isGround); const hv = ps[0]; Object.assign(st.pl[hv.id], { bugs: 10, hive: 12 }); if (!st.players[0].known.includes(hv.id)) st.players[0].known.push(hv.id);
      if (ps[1]) { Object.assign(st.pl[ps[1].id], { holder: 0, trp: 2, min: 2, bugs: 0, hive: 0, base: { owner: 0, def: { gun: 1, shd: 0, sil: 0, mine: 1, plat: 1 } } }); if (!st.players[0].known.includes(ps[1].id)) st.players[0].known.push(ps[1].id); }
      s.ships.des = 2; s.ships.car = 1; s.ships.gun = 3;
      L.S.game = st; L.R.setState(null); L.onState(); return { sys, sid: s.id, hv: hv.id };
    });
    await p.addStyleTag({ content: '.top,.dock,#viewCtl,#capBar,#toasts,#banner,#card,#icard,#seqSkip,.ov3d{display:none!important}#game{grid-template-rows:1fr!important;grid-template-columns:1fr!important}#stage{grid-row:1!important;grid-column:1!important}' });
    await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__lf.R.resize(); });
    await p.evaluate(t => { const R = window.__lf.R; R.setUI({}); R.setUI = () => {}; const P = R._debug.stationP(t.sid), M = R._debug.map(), S = M.systems[t.sys]; const ys = Math.atan2(S.x - P[0], S.z - P[2]); R._debug.view(ys + 0.75, 0.32, 2.7, P[0] - Math.sin(ys) * 0.25, P[2] - Math.cos(ys) * 0.25); }, tgt);
    await H.sleep(5000);
    const raw = path.join(__dirname, 'shots', 'cover-raw.png'); await p.screenshot({ path: raw });
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02040c" stop-opacity=".85"/><stop offset=".3" stop-color="#02040c" stop-opacity="0"/><stop offset=".75" stop-color="#02040c" stop-opacity="0"/><stop offset="1" stop-color="#02040c" stop-opacity=".9"/></linearGradient></defs><rect width="480" height="640" fill="url(#g)"/>
      <text x="240" y="92" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="bold" font-size="60" letter-spacing="3" fill="#ffffff" stroke="#0a2c48" stroke-width="2">LAST <tspan fill="#ffcf6a">FLEET</tspan></text>
      <text x="240" y="128" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="700" font-size="15" letter-spacing="4" fill="#a8ecff">RUN THE RELAY · CLEAR THE SWARM</text>
      <text x="240" y="604" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-weight="700" font-size="15" letter-spacing="2" fill="#e9f1ff">2 to 5 fleets · battle stations · bugs · bases</text></svg>`);
    await sharp(raw).resize(480, 640).composite([{ input: svg, top: 0, left: 0 }]).jpeg({ quality: 86 }).toFile(path.join(__dirname, '..', 'cover.jpg'));
    console.log('cover.jpg written');
  } finally { await b.close(); }
  console.log(errs.length ? errs.slice(0, 5).join('\n') : 'no page errors');
})();
