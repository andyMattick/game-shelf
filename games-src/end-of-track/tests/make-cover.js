// NODE_PATH=$(npm root -g) node tests/make-cover.js: cover.jpg (480x640) from a real in-game render: a railhead
// pushing through the Wasatch toward Echo Canyon at the end of the afternoon, the work train, the camp, the stakes,
// forests and snow on the Uintas, with the title set on top.
const H = require('./helpers.js');
const sharp = require('sharp');
(async () => {
  const b = await H.launch(), ctx = await b.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; H.watch(p, errs, 'cover');
  try {
    await p.addInitScript(() => { window.ET_TEST_SPEED = 0.2; });
    await H.start(p, 4, 'E1', 'standard'); await H.sleep(1500);
    await H.ffwd(p, 'st.round >= 10 && ET.actor(st) === 0 && st.turn.step === "act"');
    // stage CB&P's railhead coming down Weber Canyon toward Ogden, with track behind it
    await p.evaluate(() => {
      const L = window.__et, st = L.S.game, ET = L.ET, p0 = st.players[0];
      const og = ET.MAP.cities.find(c => c.name === 'Ogden').hex, web = ET.MAP.passes.find(q => q[1] === 'Weber Canyon')[0], echo = ET.MAP.passes.find(q => q[1] === 'Echo Canyon')[0];
      const path = []; let h = echo; const seen = new Set();
      for (let k = 0; k < 9; k++) { path.push(h); seen.add(h); const nb = ET.NBR[h].filter(j => !seen.has(j) && ET.passable(j)).sort((a, b) => ET.dist(a, web) - ET.dist(b, web))[0]; if (nb == null) break; h = nb; if (h === web) { path.push(h); break; } }
      const back = []; h = echo; for (let k = 0; k < 6; k++) { const nb = ET.NBR[h].filter(j => !seen.has(j) && ET.passable(j)).sort((a, b) => ET.dist(b, og) - ET.dist(a, og))[0]; if (nb == null) break; seen.add(nb); back.push(nb); h = nb; }
      const line = back.reverse().concat(path); let prev = -1;
      for (const x of line) { if (st.track[x] && st.track[x] !== 1) continue; st.track[x] = 1; st.trackLog.push([x, 0, ET.H_R[x] ? 'bridge' : 'track', prev]); prev = x; }
      p0.head = line[line.length - 1]; const nxt = ET.NBR[p0.head].filter(j => !st.track[j] && ET.passable(j)).sort((a, b) => ET.dist(a, og) - ET.dist(b, og))[0];
      p0.job = { hex: nxt, need: { G: 2, L: 2, B: 0, X: 1 }, parts: ['cut'], bond: 23, k: 'hills' };
      for (const j of ET.NBR[nxt]) if (!st.track[j]) st.survey[0].push(j);
      st.towns.push({ hex: line[2], name: 'Echo', owner: 0, level: 4, inv: { church: true, depot: true, tower: true }, hub: true, dead: false, born: 1 });
      st.land[0] = []; // no secret-land outline on the cover
      window.__coverHex = p0.head; L.R.setState(null); L.onState();
    });
    await H.idle(p);
    await p.addStyleTag({ content: '.top,.dock,#viewCtl,#capBar,#toasts,#banner,#card,.ov3d{display:none!important}#game{grid-template-rows:1fr!important;grid-template-columns:1fr!important}#stage{grid-row:1!important;grid-column:1!important}' });
    await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__et.R.resize(); });
    await p.evaluate(() => { const h = window.__coverHex; window.__et.R.setUI({ lit: null, bad: null, nations: false, goal: false, sel: null }); window.__et.R._debug.viewHex(h, 0.05, -2.3, 0.42); });
    await H.sleep(4500);
    await p.evaluate(() => {
      const d = document.createElement('div');
      d.innerHTML = '<div style="font:800 64px/0.92 Rye,\'Rockwell Extra Bold\',Rockwell,Bitter,\'Roboto Slab\',Georgia,serif;color:#f7e7c0;text-shadow:0 3px 0 #5a2a14,0 0 24px rgba(0,0,0,.7)">End of<br>Track</div><div style="margin-top:10px;font:800 14px \'Alegreya Sans\',\'Gill Sans\',\'Trebuchet MS\',sans-serif;letter-spacing:.24em;color:#e8c870;text-shadow:0 2px 4px #000">LAY THE RAILS · MEET THE PAYROLL</div>';
      Object.assign(d.style, { position: 'fixed', left: 0, right: 0, top: '26px', textAlign: 'center', zIndex: 99, pointerEvents: 'none' });
      const g = document.createElement('div'); Object.assign(g.style, { position: 'fixed', left: 0, right: 0, top: 0, height: '250px', background: 'linear-gradient(180deg,rgba(30,18,10,.85),rgba(30,18,10,0))', zIndex: 98 });
      const f = document.createElement('div'); f.textContent = '2 OR 4 RAILROADS · 1864-1869'; Object.assign(f.style, { position: 'fixed', left: 0, right: 0, bottom: '18px', textAlign: 'center', font: '800 13px Alegreya Sans,Trebuchet MS,sans-serif', letterSpacing: '.24em', color: '#f3e6c8', zIndex: 99, textShadow: '0 2px 6px #000' });
      const g2 = document.createElement('div'); Object.assign(g2.style, { position: 'fixed', left: 0, right: 0, bottom: 0, height: '90px', background: 'linear-gradient(0deg,rgba(30,18,10,.7),rgba(30,18,10,0))', zIndex: 98 });
      document.body.append(g, g2, d, f);
    });
    await H.sleep(500);
    const png = await p.screenshot({ type: 'png' });
    await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(__dirname + '/../cover.jpg');
    await p.screenshot({ path: __dirname + '/shots/cover-full.jpg', type: 'jpeg', quality: 85 });
  } finally { await b.close(); }
  console.log(errs.length ? errs.join('\n') : 'cover.jpg written');
})();
