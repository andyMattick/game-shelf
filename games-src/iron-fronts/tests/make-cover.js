// NODE_PATH=$(npm root -g) node tests/make-cover.js: draws cover.jpg (480x640) from tests/cover.html, an in-game shot
const { launch, sleep, waitFor } = require('./helpers.js');
const sharp = require('sharp');
(async () => {
  const b = await launch(), p = await b.newPage({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 });
  const th = process.argv[2] || 'eastern';
  await p.goto('http://localhost:8800/iron-fronts/tests/cover.html?shot&th=' + th);
  const ok = await waitFor(p, () => window.coverReady === true, null, 240000);
  await sleep(800);
  const png = await p.screenshot({ type: 'png' });
  await sharp(png).resize(480, 640).jpeg({ quality: 86 }).toFile(__dirname + '/../cover.jpg');
  console.log(ok ? 'cover.jpg written' : 'cover written (timed out waiting for the volley)');
  await b.close();
})();
