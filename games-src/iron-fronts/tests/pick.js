// node tests/pick.js [theater] [w] [h]: taps land on the right place from several camera angles (ray-picked 3D board).
// For each camera (overview, turned on its side, low and turned, close in) it projects points of every territory and
// sea zone to the screen and asks the renderer what a tap there hits: three cells inside each place (away from the
// stacks), and the foot of each stack. Then a few real mouse clicks check the info card names the right place.
const { launch, watch, sleep, URL } = require('./helpers.js');
const TH = process.argv[2] || 'eastern', VW = +process.argv[3] || 1280, VH = +process.argv[4] || 800;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await launch(), errs = [];
  const p = await b.newPage({ viewport: { width: VW, height: VH } }); watch(p, errs, 'page');
  await p.goto(URL); await p.evaluate(th => { localStorage.clear(); localStorage.setItem('if:tour', '"done"'); localStorage.setItem('if:th', JSON.stringify(th)); localStorage.setItem('if:side', '"axis"'); }, TH);
  await p.reload(); await p.click('#startBots'); await sleep(3000);
  const cams = [['overview', null], ['on its side', [-Math.PI / 2, 1.1, 1]], ['low and turned', [0.8, 0.6, 0.8]], ['from the far side', [2.6, 0.95, 1]], ['close in', [0.3, 0.9, 0.35]]];
  for (const [name, c] of cams) {
    await p.evaluate(c => { const R = window.__if.R; if (!c) R.overview(); else { const f = R._debug.fitFor(c[0], c[1]); R.cam.ty.dist = f.dist * c[2]; } R._debug.snapCam(); }, c);
    await sleep(2500);
    const r = await p.evaluate(() => {
      const R = window.__if.R, W = R._debug.world, MP = W.MP, N = W.N, vw = innerWidth, vh = document.getElementById('stage').clientHeight;
      let tried = 0, good = 0, stTried = 0, stGood = 0, onStacks = 0, hidden = 0; const bad = [];
      const stageTop = document.getElementById('stage').getBoundingClientRect().top;
      const inView = q => q && q[0] > 30 && q[0] < vw - 30 && q[1] > 30 && q[1] < vh - 30;
      // cells inside each place, as far from the place's stack as can be found
      const cells = N.map(() => []); for (let c = 0; c < MP.GW * MP.GH; c++) { const r = MP.rid[c]; if (r >= 0) cells[r].push(c); }
      for (let x = 0; x < N.length; x++) {
        const list = cells[x]; if (!list.length) continue;
        const s = R._debug.stand(x);
        const pick = list.filter((_, i) => i % Math.max(1, Math.floor(list.length / 40)) === 0).map(c => { const px = (c % MP.GW + 0.5) * MP.C, py = (((c / MP.GW) | 0) + 0.5) * MP.C, wx = W.ux(px), wz = W.uz(py); return { wx, wz, d: Math.hypot(wx - s[0], wz - s[2]), c }; })
          .filter(q => { const i = q.c % MP.GW, j = (q.c / MP.GW) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const k = (j + dj) * MP.GW + i + di; if (MP.rid[k] !== x) return false; } return true; })
          .sort((a, b) => b.d - a.d).slice(0, 3);
        for (const q of pick) {
          // the real ground point (the board has relief)
          const p2 = R._debug.project([q.wx, R._debug.ground(q.wx, q.wz), q.wz]); if (!inView(p2)) continue;
          // a tap on bare ground (not on a stack's badge or models): the ray must find this place
          // a point hidden behind relief (a mountain range nearer the camera) isn't under the finger: the tap is on the mountain
          const seen = R._debug.pick(p2[0], p2[1]); if (seen && Math.hypot(seen[0] - q.wx, seen[2] - q.wz) > 0.2) { hidden++; continue; }
          const h = R.onStack(p2[0], p2[1]); if (h.stack) { onStacks++; continue; }
          tried++; if (h.id === x) good++; else if (bad.length < 6) bad.push(`${N[x].name}->${h.id >= 0 ? N[h.id].name : h.id}`);
        }
      }
      // a tap on each stack's badge picks that stack's place
      for (const bd of R._debug.badges()) { if (!inView([bd.cx, bd.cy])) continue; stTried++; if (R.hitAt(bd.cx, bd.cy) === bd.id) stGood++; else if (bad.length < 8) bad.push(`badge ${N[bd.id].name}->${R.hitAt(bd.cx, bd.cy)}`); }
      return { tried, good, stTried, stGood, bad, onStacks, hidden };
    });
    ok(r.tried > 0 && r.good / r.tried >= 0.95, `${name}: ${r.good}/${r.tried} taps on bare ground hit the place under them (${r.onStacks} more landed on a stack, ${r.hidden} points hidden behind relief)${r.bad.length ? ' (missed: ' + r.bad.join(', ') + ')' : ''}`);
    ok(r.stTried > 0 && r.stGood === r.stTried, `${name}: ${r.stGood}/${r.stTried} taps on stack badges hit their place`);
  }
  // real clicks: the info card names the place under the pointer
  await p.evaluate(() => { window.__if.R.overview(); window.__if.R._debug.snapCam(); }); await sleep(2500);
  const targets = await p.evaluate(() => { const R = window.__if.R, N = R._debug.world.N, out = []; const st = document.getElementById('stage').getBoundingClientRect(); for (const x of [0, 3, 8, N.length - 3, N.length - 1, Math.floor(N.length / 2)]) { const q = R._debug.project(R._debug.stand(x)); if (q) out.push({ x, name: N[x].name, sx: q[0] + st.left, sy: q[1] + st.top }); } return out; });
  let clicks = 0;
  for (const t of targets) { await p.mouse.click(t.sx, t.sy); await sleep(900); const h = await p.evaluate(() => { const c = document.getElementById('card'); return c.classList.contains('hidden') ? null : c.querySelector('h4').textContent; }); if (h === t.name) clicks++; else console.log('  click on', t.name, 'showed', h); }
  ok(clicks >= targets.length - 1, `real clicks: ${clicks}/${targets.length} info cards named the place clicked`);
  console.log(errs.length ? errs.slice(0, 6).join('\n') : 'no page errors'); if (errs.length) fails++;
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
