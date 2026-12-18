// NODE_PATH=$(npm root -g) node tests/gang-look.js [w h] [side j|l]: a quick look at Gang v Gang (screenshots in /tmp/jjg)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const W = +process.argv[2] || 1280, H = +process.argv[3] || 800, SIDE = process.argv[4] || 'j';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const srv = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; const fp = path.join(ROOT, f); fs.readFile(fp, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/index.html?sp=${process.env.SP || 0.3}`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const phone = W < 900;
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | '))); p.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify('done')); }); await p.reload();
  await p.click('#modePick [data-g=gang]'); if (SIDE === 'l') await p.click('#sidePick [data-s=l]');
  await p.screenshot({ path: `/tmp/jjg/title-${W}.png` });
  await p.evaluate(() => { window.JJ_TEST_SPEED = +(new URLSearchParams(location.search).get('sp') || 0.3); localStorage.setItem('jj:fast', 'true'); });
  await p.click('#startBots'); await sleep(5000);
  await p.screenshot({ path: `/tmp/jjg/start-${SIDE}-${W}.png` });
  const N = +process.env.STEPS || 30; for (let k = 0; k < N; k++) {
    const info = await p.evaluate(() => { const S = __jj.S, g = S.game; return { turn: g.turn, slot: g.slot, phase: g.phase, can: !!document.querySelector('.ropts button:not(.more)') }; });
    if (info.phase === 'over') break;
    await p.evaluate(() => { const c = document.querySelector('#panel button[data-rob]') || document.querySelector('#panel .opts:not(.tricks) .opt.two:not(.off)'); if (c) return c.click(); const b = document.querySelector('.ropts button:not(.more)'); if (b) b.click(); });
    await sleep(+process.env.GAP || 700);
    if (k === 4) await p.screenshot({ path: `/tmp/jjg/mid-${SIDE}-${W}.png` });
  }
  await p.screenshot({ path: `/tmp/jjg/later-${SIDE}-${W}.png` });
  if (process.env.END) { for (let k = 0; k < 400; k++) { const ph = await p.evaluate(() => { const g = __jj.S.game; if (g.phase === 'over') return 'over'; const c = document.querySelector('#panel button[data-rob]') || document.querySelector('#panel .opts:not(.tricks) .opt.two:not(.off)'); if (c) c.click(); else { const b = document.querySelector('.ropts button:not(.more)'); if (b) b.click(); } if (__jj.R.busy()) __jj.R.skip(true); return g.slot; }); if (ph === 'over') break; await sleep(250); } await sleep(4000); await p.screenshot({ path: `/tmp/jjg/end-${SIDE}-${W}.png` }); await p.click('#overlayRoot .btn.ghost').catch(() => {}); await sleep(2500); await p.screenshot({ path: `/tmp/jjg/endmap-${SIDE}-${W}.png` }); }
  console.log(JSON.stringify(await p.evaluate(() => ({ err: __jj.R._debug.err(), turn: __jj.S.game.turn, slot: __jj.S.game.slot }))));
  console.log('errors', errs.slice(0, 8));
  await b.close(); srv.close();
})();
