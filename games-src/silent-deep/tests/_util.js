// Shared bits for the browser tests. Run them with NODE_PATH=$(npm root -g) node tests/<name>.js
// (static server on http://localhost:8800 serving /home/claude).
const { chromium } = require('playwright');
const URL = process.env.SD_URL || 'http://localhost:8800/silent-deep/index.html';
async function launch() { return chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); }
// a page that records page errors (font and favicon load failures are expected: the network is off)
async function page(ctxOrBrowser, vp, speed) {
  const p = await ctxOrBrowser.newPage(vp ? { viewport: vp } : undefined);
  p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_TUNNEL|ERR_NAME|fonts\.g/.test(m.text())) p.errs.push('console: ' + m.text()); });
  if (speed != null) await p.addInitScript(s => { window.SD_TEST_SPEED = s; }, speed);
  return p;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(p, fn, arg, ms, what) { const t0 = Date.now(); for (;;) { const v = await p.evaluate(fn, arg); if (v) return v; if (Date.now() - t0 > (ms || 30000)) throw new Error('timed out: ' + (what || fn.toString().slice(0, 80))); await wait(150); } }
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log('  ok  ' + msg); } else { fail++; console.log('  FAIL ' + msg); } };
const done = name => { console.log(`${name}: ${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0; };
// the game is waiting for this screen's orders (replay finished, no sheet up)
const canPlan = p => p.evaluate(() => !!(window.__sdTest && __sdTest.canPlan()));
async function playTurns(p, n, ms) { for (let i = 0; i < n; i++) { await until(p, () => (__sd.view && __sd.view.phase === 'over') || (__sdTest.canPlan()), null, ms || 60000, 'my turn'); if (await p.evaluate(() => __sd.view.phase === 'over')) return 'over'; await p.evaluate(() => __sdTest.playBot()); await wait(200); } return 'ok'; }
module.exports = { launch, page, wait, until, ok, done, URL, canPlan, playTurns };
