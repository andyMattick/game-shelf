// taps land on the right province from every camera angle; a real click marches a legion from a rotated view
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 760 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8800/legions-of-rome/index.html'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:fastBots', 'true'); }); await p.reload(); // taps, not pacing: Fast bots keeps the bots' turns short await sleep(500);
  await p.click('#startBots', { noWaitAfter: true, timeout: 240000 }); await sleep(2500);
  await p.evaluate(() => { window.__lr.pause(); document.getElementById('gsPause').remove(); });
  let fails = 0;
  for (const [yaw, pitch, dk] of [[0, 0.98, 0.5], [1.2, 0.7, 0.35], [-2.2, 0.55, 0.3], [3.1, 1.38, 0.6], [0.7, 0.45, 0.25]]) {
    const r = await p.evaluate(async ([yaw, pitch, dk]) => {
      const L = window.__lr, R = L.R, D = R._debug, P = L.LR.P;
      let ok = 0, bad = 0, seen = 0, hitOk = 0, hitN = 0; const miss = [];
      for (let q = 0; q < P.length; q++) {
        const Pt = D.provPt(q); D.view(yaw, pitch, dk, Pt[0], Pt[2]); D.snap();
        // the anchor itself: ray-pick through its own screen point must hit the same province
        const sp = D.project([Pt[0], D.ground(Pt[0], Pt[2] + 0.35), Pt[2] + 0.35]); if (!sp || sp[0] < 0 || sp[1] < 0) continue; seen++;
        const g = D.pick(sp[0], sp[1]); const id = g ? window.LRMap.at(g[0] * 60 + window.LRMap.W / 2, g[2] * 60 + window.LRMap.H / 2) : -9;
        const want = window.LRMap.at(Pt[0] * 60 + window.LRMap.W / 2, (Pt[2] + 0.35) * 60 + window.LRMap.H / 2);
        if (id === want) ok++; else { bad++; miss.push(P[q].name + '→' + id); }
        const h = D.hit(sp[0], sp[1]); if (h && h.pid == null) { hitN++; if ((h.kind === 'sea' ? 100 + h.id : h.id) === want) hitOk++; }
      }
      return { ok, bad, seen, hitOk, hitN, miss: miss.slice(0, 4) };
    }, [yaw, pitch, dk]);
    console.log(`yaw ${yaw} pitch ${pitch}: ray-pick ${r.ok}/${r.seen} correct${r.bad ? ' MISSES ' + r.miss.join(', ') : ''}; ground taps ${r.hitOk}/${r.hitN}`);
    if (r.bad) fails++;
  }
  // a real click from a turned, low camera marches the selected legion
  await p.evaluate(() => { const L = window.__lr; L.S.paused = false; L.onState(); });
  for (let i = 0; i < 800; i++) { const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st.players[st.turn].bot && st.step === 'move' && !L.R.busy() && st.leaders.some(x => x.alive && x.pid === st.turn && !x.moved && L.LR.count(L.LR.fresh(st, x.loc, st.turn)))) return 'me'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return 0; }); if (r === 'me') break; await sleep(150); }
  const setup = await p.evaluate(() => {
    const L = window.__lr, st = L.S.game, l = st.leaders.find(x => x.alive && x.pid === st.turn && !x.moved && L.LR.count(L.LR.fresh(st, x.loc, st.turn)));
    L.onTap({ kind: 'prov', id: l.loc }); const dests = [...L.LR.reach(st, L.S.leader, L.S.take).keys()].filter(q => st.own[q] === -1 || st.own[q] === st.turn);
    const to = dests[0]; const Pt = L.R._debug.provPt(to); L.R._debug.view(2.4, 0.62, 0.22, Pt[0], Pt[2]); L.R._debug.snap();
    return { to, leader: L.S.leader, name: L.LR.P[to].name, v: st.v };
  });
  await sleep(600);
  const sp = await p.evaluate(to => { const D = window.__lr.R._debug; const Pt = D.provPt(to); for (const [dx, dz] of [[0, 0.45], [0.3, 0.3], [-0.35, 0.2], [0, -0.4]]) { const x = Pt[0] + dx, z = Pt[2] + dz; if (window.LRMap.at(x * 60 + window.LRMap.W / 2, z * 60 + window.LRMap.H / 2) !== to) continue; const s = D.project([x, D.ground(x, z), z]); const h = D.hit(s[0], s[1]); if (h && h.id === to && h.pid == null) return s; } return null; }, setup.to);
  if (sp) { const box = await p.$eval('#stage', e => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }); await p.mouse.click(box[0] + sp[0], box[1] + sp[1]); }
  await sleep(2500);
  const after = await p.evaluate(l => { const L = window.__lr; return { loc: L.S.game.leaders[l].loc, v: L.S.game.v }; }, setup.leader);
  const marched = after.loc === setup.to && after.v > setup.v;
  console.log(`${marched ? 'PASS' : 'FAIL'} a click from a turned low view (yaw 2.4, pitch 0.62) marched the legion to ${setup.name}`); if (!marched) fails++;
  // drag a camp onto a province to march it (from a turned view)
  for (let i = 0; i < 800; i++) { const r = await p.evaluate(() => { const L = window.__lr, st = L.S.game; if (!st.players[st.turn].bot && st.step === 'move' && !L.R.busy() && st.leaders.some(x => x.alive && x.pid === st.turn && !x.moved && L.LR.count(L.LR.fresh(st, x.loc, st.turn)))) return 'me'; if (!st.players[st.turn].bot && !L.R.busy() && !L.S.acting) L.commit(st.turn, L.LR.botAction(st, st.turn)); return 0; }); if (r === 'me') break; await sleep(150); }
  let dg = { retry: true }; for (let tr = 0; tr < 40 && dg.retry; tr++) { await sleep(250); dg = await p.evaluate(() => {
    const L = window.__lr, st = L.S.game, D = L.R._debug, l = st.leaders.find(x => x.alive && x.pid === st.turn && !x.moved && L.LR.count(L.LR.fresh(st, x.loc, st.turn)));
    const from = l.loc; L.S.sel = null; L.refresh();
    const pids = new Set(); for (const k in st.army[from]) { const a = st.army[from][k]; if (a.i + a.c + a.k > 0) pids.add(+k); } for (const x of st.leaders) if (x.alive && x.loc === from) pids.add(x.pid);
    const idx = [...pids].sort((a, b) => a - b).indexOf(st.turn);
    const fake = { kind: 'prov', id: from, pid: st.turn }; void fake;
    // where can the legion this camp would send go?
    L.S.sel = null; L.S.leader = null; L.onTap({ kind: 'prov', id: from }); if (L.S.leader == null) return { retry: true }; const dests = [...L.LR.reach(st, L.S.leader, L.S.take).keys()].filter(q => st.own[q] === -1 || st.own[q] === st.turn); const leader = L.S.leader; L.S.sel = null; L.S.leader = null; L.refresh();
    // the first place it may go that has a free spot of ground in view (another camp may cover the first one)
    const A = D.campPos(from, idx); let to, sa, sb = null; for (to of dests) { const B = D.provPt(to);
    D.view(-1.3, 0.8, 0.3, (A[0] + B[0]) / 2, (A[2] + B[2]) / 2); D.snap();
    sa = D.project(A); for (const [dx, dz] of [[0, 0.45], [0.3, 0.3], [-0.35, 0.2], [0, -0.4], [0.5, 0]]) { const x = B[0] + dx, z = B[2] + dz; if (window.LRMap.at(x * 60 + window.LRMap.W / 2, z * 60 + window.LRMap.H / 2) !== to) continue; const s2 = D.project([x, D.ground(x, z), z]); const h = D.hit(s2[0], s2[1]); if (h && h.id === to && h.pid == null) { sb = s2; break; } } if (sb) break; }
    return { sa, sb, to, leader, v: st.v, name: L.LR.P[to].name, h: D.hit(sa[0], sa[1] - 4), n0: st.leaders.filter(x => x.alive && x.pid === st.turn && x.loc === to).length, pid: st.turn };
  }); }
  await sleep(500);
  if (dg.sa && dg.sb) { const box = await p.$eval('#stage', e => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }); await p.mouse.move(box[0] + dg.sa[0], box[1] + dg.sa[1] - 4); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(box[0] + dg.sa[0] + (dg.sb[0] - dg.sa[0]) * k / 12, box[1] + dg.sa[1] - 4 + (dg.sb[1] - dg.sa[1] + 4) * k / 12); await sleep(60); } await p.mouse.up(); }
  await sleep(2500);
  const da = await p.evaluate(([to, pid]) => { const L = window.__lr; return { n: L.S.game.leaders.filter(x => x.alive && x.pid === pid && x.loc === to).length, v: L.S.game.v }; }, [dg.to, dg.pid]);
  const dragged = da.v > dg.v && da.n > dg.n0;
  console.log(`${dragged ? 'PASS' : 'FAIL'} dragging a camp (grabbed ${JSON.stringify(dg.h)}) onto ${dg.name} marched it`); if (!dragged) fails++;
  console.log(errs.length ? 'PAGE ERRORS ' + errs.join(' | ') : 'no page errors'); console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  await b.close(); process.exit(fails ? 1 : 0);
})();
