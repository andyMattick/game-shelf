// Makes cover.jpg (480x640) from the game itself. NODE_PATH=$(npm root -g) node tests/cover.js
const { chromium } = require('playwright');
const sharp = require('sharp');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 })).newPage();
  await page.goto('http://localhost:8800/midnight-manor/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(600);
  await page.evaluate(() => {
    const { MM, resumeLocal } = __mm;
    const good = s => s.phase === 'play' && s.rooms.filter(r => r.f === 1).length >= 6 && s.chests.some(c => c.state === 'room' && s.rooms[c.room].f === 1 && s.players.filter(p => p.room === c.room).length >= 1);
    let st;
    for (let seed = 31337; seed < 31437; seed++) { st = MM.newGame({ seed, players: [{ name: 'Biscuit', pet: 'dog' }, { name: 'Mittens', pet: 'cat', bot: true }, { name: 'Clover', pet: 'bunny', bot: true }, { name: 'Ember', pet: 'fox', bot: true }] }); let n = 0; while (n++ < 8000 && st.phase === 'play' && !good(st)) st = MM.apply(st, st.turn, MM.botAction(st, st.turn)); if (good(st)) break; }
    resumeLocal({ v: 1, game: st, viewer: 0 }); __mm.S.paused = true;
    const c = st.chests.find(c => c.state === 'room' && st.rooms[c.room].f === 1), r = st.rooms[c.room];
    __mm.R.setFloor(1); const cam = __mm.R._debug.cam; cam.follow = false; Object.assign(cam.t, { tx: r.x + 0.5, tz: r.y + 0.42, yaw: 0.5, pitch: 0.9, dist: 2.2 }); cam.userZoomed = true;
    for (const id of ['topbar', 'dock', 'floors', 'camBtns', 'ticker', 'turnBanner', 'toasts', 'side']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    document.getElementById('game').style.gridTemplateRows = 'minmax(0,1fr)'; setTimeout(() => __mm.R.resize(), 50);
    const t = document.createElement('div'); t.innerHTML = '<div style="font:700 50px Cinzel Decorative,Cinzel,Georgia,serif;line-height:.95;background:linear-gradient(180deg,#fff7d6 10%,#f0c766 45%,#a8761e 80%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 rgba(40,20,0,.7)) drop-shadow(0 0 24px rgba(255,200,100,.4))">Midnight<br>Manor</div>';
    Object.assign(t.style, { position: 'fixed', left: 0, right: 0, top: '22px', textAlign: 'center', zIndex: 50, pointerEvents: 'none' }); document.body.appendChild(t);
    const g = document.createElement('div'); Object.assign(g.style, { position: 'fixed', inset: 0, zIndex: 49, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(8,6,20,.92) 0, rgba(8,6,20,.6) 130px, rgba(8,6,20,0) 210px, rgba(8,6,20,0) 520px, rgba(8,6,20,.85) 640px)' }); document.body.appendChild(g);
    const b = document.createElement('div'); b.textContent = 'Build the house. Find the gold. Get out.';
    Object.assign(b.style, { position: 'fixed', left: 0, right: 0, bottom: '22px', textAlign: 'center', zIndex: 50, font: '800 17px Nunito, system-ui, sans-serif', color: '#f4ead3', textShadow: '0 2px 10px #000, 0 0 2px #000' }); document.body.appendChild(b);
  });
  await sleep(6000);
  await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay,.toast,#passCover').forEach(o => o.remove()));
  await sleep(1500);
  const png = await page.screenshot();
  await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(__dirname + '/../cover.jpg');
  console.log('cover.jpg written');
  await browser.close();
})();
