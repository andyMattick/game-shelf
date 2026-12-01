const { chromium } = require('playwright'); const sharp = require('sharp');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 480, height: 640 }, deviceScaleFactor: 2 }); pg.on('pageerror', e => console.log('ERR', e));
  await pg.goto('http://localhost:8800/chopper-game/tests/cover.html');
  await pg.waitForFunction(() => window.coverReady, null, { timeout: 60000 });
  const buf = await pg.screenshot({ type: 'png' });
  await sharp(buf).resize(480, 640).jpeg({ quality: 88 }).toFile(__dirname + '/../cover.jpg');
  await b.close(); console.log('cover ok');
})();
