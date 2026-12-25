// Taps land on the right stop from every camera angle (real clicks through the overlay; the ground ray too).
//   NODE_PATH=$(npm root -g) node tests/pick-test.js        SHOTS=<dir> saves a picture of each size there.
// At five camera angles, on a computer and on a phone (side by side):
//   1. a real click on a stop, where the stop is drawn at that moment, lands on that stop (12 stops spread over the
//      view; one may be a stop that a lit neighbour's badge covers: lit stops are preferred, by design);
//   2. the board keeps its size while it is tapped (a tap must not move the map under the next one);
//   3. the ground ray (what a tap falls back on away from the hit areas), at every stop in view: it never names
//      another stop, and it meets the land under the stop for most of them. The rest are named in the line: land in
//      front of the stop (hidden, or a crest grazing its foot: the ray still names this stop), or a stop on the far lip
//      of a crest that the ray flies over (it names nothing: the tap itself lands through the hit area, check 1).
const { chromium } = require('playwright');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, arg, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() - t0 > (ms || 20000)) return false; await sleep(100); } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// the view is set and at least two frames have been drawn with it (the hit areas are made when a frame is drawn)
const view = (p, v) => p.evaluate(async ([y, pi, dd]) => { const D = __jj.R._debug; D.setView(y, pi, dd); for (let i = 0; i < 2; i++) { const t0 = D.t(); await new Promise(done => { const w = () => (D.t() !== t0 ? done() : requestAnimationFrame(w)); requestAnimationFrame(w); }); D.setView(y, pi, dd); } }, v);
const stage = p => p.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, fit: __jj.R._debug.cam().fit }; });
async function run(browser, W, H, tag) {
  const p = await browser.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // camera picking only: the guided tour (its card sits over the board) and the advice line (a row under it) are off
  await p.goto(require('./serve.js').url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: 'done', l: 'done' })); localStorage.setItem('jj:coach', 'false'); }); await p.reload();
  await p.click('#startBots');
  ok(await waitFor(p, () => { const J = window.__jj, g = J.S.game; return !!g && g.phase === 'play' && J.canAct() && !J.R.busy() && !document.querySelector('#overlayRoot .overlay'); }, null, 60000), `${tag}: my first move`);
  // taps only report, nothing moves. The dock is drawn again for the stopped game now (it is shorter, so the board
  // grows), not at the first tap: the stops must not move between taps. Then the board has its size: two looks alike
  await p.evaluate(() => { __jj.S.paused = true; __jj.refresh(); });
  let box = await stage(p); for (let i = 0; i < 100; i++) { await view(p, [0, 0.98, 1]); const b2 = await stage(p); const same = b2.w === box.w && b2.h === box.h && b2.fit === box.fit; box = b2; if (same) break; }
  const angles = [[0, 0.98, 1], [0.9, 0.75, 0.6], [-1.6, 1.2, 0.5], [2.6, 0.6, 0.45], [Math.PI, 1.35, 0.7]];
  for (const v of angles) {
    const [yaw, pitch] = v, at = `${tag} yaw ${yaw.toFixed(1)} pitch ${pitch.toFixed(2)}`;
    await view(p, v);
    // every stop in view: where the ground ray through it meets the land, and which stop the ray would name (the
    // game's own rule: the nearest stop within 0.6 of that point)
    const cands = await p.evaluate(b => { const D = __jj.R._debug, M = __jj.JJ.MAP, P = id => { const s = M.stops[id - 1]; return [s.x / 10 - M.W / 20, s.y / 10 - M.H / 20]; }, out = [];
      for (let id = 1; id <= 200; id++) { const q = D.stopXY(id); if (!(q && q[0] > 30 && q[1] > 30 && q[0] < b.w - 30 && q[1] < b.h - 30)) continue;
        const g = D.pick(q[0], q[1]), [X, Z] = P(id); let fb = null, bd = 0.6; if (g) for (let j = 1; j <= 200; j++) { const [x2, z2] = P(j), dd = Math.hypot(x2 - g[0], z2 - g[2]); if (dd < bd) { bd = dd; fb = j; } }
        out.push({ id, d: g ? Math.hypot(g[0] - X, g[2] - Z) : 9, fb, occ: D.occluded(id) }); }
      return out; }, box);
    const sample = cands.filter((_, i) => i % Math.max(1, Math.floor(cands.length / 12)) === 0).slice(0, 12);
    let good = 0; const missed = [];
    for (const { id } of sample) {
      // the stop where it is drawn now, in this view
      const q = await p.evaluate(([v, id]) => { window.__jjLastTap = 'none'; __jj.R._debug.setView(v[0], v[1], v[2]); const r = document.querySelector('#stage').getBoundingClientRect(), xy = __jj.R._debug.stopXY(id); return xy && [r.left + xy[0], r.top + xy[1]]; }, [v, id]);
      if (!q) { missed.push(`${id}: not in view`); continue; }
      await p.mouse.click(q[0], q[1]); await waitFor(p, () => window.__jjLastTap !== 'none', null, 5000);
      const h = await p.evaluate(() => window.__jjLastTap);
      // a tap exactly on a stop may land on a rider standing there: that rider's stop counts
      if (h && h !== 'none' && h.stop === id) good++; else missed.push(`${id}: ${h === 'none' ? 'no tap came through' : h ? 'stop ' + h.stop : 'nothing'}`);
    }
    ok(good >= sample.length - 1 && sample.length >= 6, `${at}: ${good}/${sample.length} taps on the right stop${missed.length ? ' (' + missed.join(', ') + ')' : ''}`);
    const b2 = await stage(p);
    ok(b2.w === box.w && b2.h === box.h && b2.fit === box.fit, `${at}: the board kept its size while it was tapped (${Math.round(b2.w)}x${Math.round(b2.h)}, was ${Math.round(box.w)}x${Math.round(box.h)})`); box = b2;
    const wrong = cands.filter(c => !c.occ && c.fb != null && c.fb !== c.id), under = cands.filter(c => c.d < 0.25), hid = cands.filter(c => c.d >= 0.25 && c.occ), beside = cands.filter(c => c.d >= 0.25 && !c.occ && c.fb === c.id), over = cands.filter(c => c.d >= 0.25 && !c.occ && c.fb == null);
    ok(!wrong.length, `${at}: the ground ray never names another stop (${cands.length} stops in view${wrong.length ? '; wrong: ' + wrong.map(c => `${c.id} gives ${c.fb}`).join(', ') : ''})`);
    ok(cands.length >= 6 && under.length >= cands.length * 2 / 3, `${at}: the ground ray meets the land under the stop: ${under.length} of ${cands.length} (behind land ${hid.length}, a crest at its foot ${beside.length}, over a crest ${over.length})`);
  }
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `after-angle-${tag}.jpg`), quality: 80 });
  ok(errs.length === 0, tag + ': no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' || ') : ''));
  await p.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  await Promise.all([[1280, 800, 'desktop'], [390, 844, 'phone']].map(([W, H, tag]) => run(browser, W, H, tag).catch(e => { fails++; console.log(`FAIL ${tag}: stopped: ${e.stack || e}`); })));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
