// cover.jpg (480x640) from the game in play: a close, low view of Jesse near a town at sunset, the posse closing in.
//   NODE_PATH=$(npm root -g) node tests/cover.js
const { chromium } = require('playwright'); const sharp = require('sharp'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:8800/jesse-james/index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#lawPick [data-n="5"]'); await p.click('#startBots'); await sleep(800);
  // a hand-picked moment: Jesse just outside Liberty, three lawmen near, a train on the line
  await p.evaluate(() => {
    const S = __jj.S, g = __jj.JJ.clone(S.game); g.secret.pos = 76; g.pieces[1].pos = 74; g.pieces[2].pos = 75; g.pieces[3].pos = 55; g.pieces[4].pos = 88; g.pieces[5].pos = 77;
    S.game = g; S.paused = true; __jj.refresh();
    document.querySelector('#game').style.gridTemplateAreas = '"stage"'; document.querySelector('#game').style.gridTemplateColumns = '1fr'; document.querySelector('#game').style.gridTemplateRows = '1fr';
    for (const id of ['#hud', '#camBar', '#capBar', '#side']) document.querySelector(id).style.display = 'none';
    __jj.R.resize();
  });
  await sleep(500);
  await p.evaluate(() => { const R = __jj.R; R._debug.setView(-0.5, 0.62, 0.16); R.flyTo(76, 4.2); R.tilt(-0.1); });
  await sleep(6000);
  const png = path.join(__dirname, 'shots', 'cover-raw.png'); await p.screenshot({ path: png });
  await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(path.join(__dirname, '..', 'cover.jpg'));
  console.log('cover.jpg written'); await b.close();
})();
