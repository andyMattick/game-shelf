// Bot pacing and the camera: the step-by-step reveal, skipping, Fast bots, the "my rigs" strip, snap back,
// (These play as a returning player: the guided first-race tour is marked done. tests/ux.js covers the tour.)
// phone and desktop layout, and two tabs online seeing the same sequence.
//   NODE_PATH=$(npm root -g) node tests/seq-test.js [shots-tag]
const { chromium } = require('playwright');
const path = require('path');
const URL = 'http://localhost:8800/rust-runners/index.html';
const TAG = process.argv[2] || 'after';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const pageErrors = (p, list, tag) => p.on('pageerror', e => list.push(tag + ': ' + e.message));
const humanPick = p => p.evaluate(() => { const r = window.__rr, st = r.S.game; const v = r.S.viewer; if (st.phase !== 'plan' || v == null || !r.RR.waitingFor(st).includes(v)) return false; r.commit(v, r.RR.botOrders(st, v)); return true; });
const waitMyTurn = (p, ms = 120000) => p.waitForFunction(() => { const r = window.__rr, st = r.S.game; return !r.R.busy() && st.phase === 'plan' && r.RR.waitingFor(st).includes(r.S.viewer); }, null, { timeout: ms, polling: 150 }).catch(() => {});
const waitIdle = (p, ms = 90000) => p.waitForFunction(() => !window.__rr.R.busy(), null, { timeout: ms, polling: 100 }).catch(() => {});
// watch the animation queue: the kinds of step it plays, in order
async function watchKinds(p, ms = 90000) {
  const kinds = []; const t0 = Date.now(); let quiet = 0;
  while (Date.now() - t0 < ms) {
    const [k, busy] = await p.evaluate(() => [window.__rr.R.debugKind(), window.__rr.R.busy()]);
    if (k && kinds[kinds.length - 1] !== k) kinds.push(k);
    if (!busy) { if (++quiet > 3 && kinds.length) break; } else quiet = 0;
    await sleep(40);
  }
  return kinds;
}
// the reveal log: dice -> pick for each driver in order, then drives in order
function checkOrder(log, n) {
  const steps = log.filter(Boolean);
  const picks = steps.filter(s => s.stage !== 'drive'), drives = steps.filter(s => s.stage === 'drive');
  let good = picks.length > 0;
  const pids = [];
  for (let i = 0; i < picks.length; i++) {
    const s = picks[i];
    if (s.stage === 'dice') { if (!picks[i + 1] || picks[i + 1].stage !== 'pick' || picks[i + 1].pid !== s.pid) good = false; pids.push(s.pid); }
    else if (s.stage === 'pass') pids.push(s.pid);
  }
  for (let i = 1; i < pids.length; i++) if (pids[i] <= pids[i - 1]) good = false; // one driver after another, in seat order
  if (pids.length !== n) good = false;
  const lastPick = steps.findIndex(s => s.stage === 'drive');
  if (lastPick >= 0 && steps.slice(lastPick).some(s => s.stage !== 'drive')) good = false; // every drive after every pick
  for (let i = 1; i < drives.length; i++) if (drives[i].pid <= drives[i - 1].pid) good = false;
  return { good, pids, drives: drives.map(d => d.pid) };
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ARGS });
  const errors = [];

  for (const kind of ['desktop', 'phone']) {
    const phone = kind === 'phone';
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); pageErrors(p, errors, kind);
    const shot = name => p.screenshot({ path: path.join(SHOTS, `${TAG}-${kind}-${name}.jpg`), type: 'jpeg', quality: 80 });
    await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await p.reload();
    await p.evaluate(() => window.__rr.startLocal([{ name: 'You', pet: 'dog' }, { name: 'Mittens (bot)', pet: 'cat', bot: true }, { name: 'Clover (bot)', pet: 'bunny', bot: true }], true));
    await sleep(2500); await waitIdle(p);

    // ---- the strip
    const strip = await p.evaluate(() => [...document.querySelectorAll('#myRigs .rig')].map(b => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, y: r.top, r: r.right, b: r.bottom, t: b.innerText.replace(/\s+/g, ' ') }; }));
    ok(strip.length === 3, `${kind}: the strip shows my 3 rigs`);
    ok(strip.every(s => s.w >= 40 && s.h >= 40), `${kind}: rig buttons are at least 40px (${strip.map(s => Math.round(s.w) + 'x' + Math.round(s.h)).join(', ')})`);
    ok(strip.every(s => /waiting|•/.test(s.t)), `${kind}: every rig starts as waiting`);
    const btns = await p.evaluate(() => ['#snapBtn', '#zIn', '#zOut', '#mainBtn'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [q, Math.round(r.width), Math.round(r.height)]; }));
    ok(btns.every(([, w, h]) => w >= 40 && h >= 40), `${kind}: snap, zoom and Ready are at least 40px ${JSON.stringify(btns)}`);
    // nothing covers the road: no asphalt square in view, and no rig, sits under the strip or the snap button
    const cover = await p.evaluate(() => {
      const r = window.__rr, st = r.S.game, D = r.R._debug, cv = document.querySelector('#cv').getBoundingClientRect();
      const boxes = [...document.querySelectorAll('#myRigs .rig, #zoomBtns button')].map(b => b.getBoundingClientRect()).filter(b => b.width);
      const under = (x, y) => boxes.some(b => x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2);
      let road = 0, rigs = 0, seen = 0;
      const lo = Math.max(0, Math.min(...st.cars.map(c => c.row)) - 2);
      for (let row = lo; row < Math.min(st.track.length, lo + 40); row++) for (let col = 0; col < 7; col++) if (st.track[row][col] === 'R') {
        const q = D.project([col - 3, 0, -row]); if (!q) continue; const x = cv.left + q[0], y = cv.top + q[1]; if (y < cv.top || y > cv.bottom || x < cv.left || x > cv.right) continue; seen++; if (under(x, y)) road++; }
      for (const c of st.cars) { const s = D.shown[c.id], q = D.project([s.x, 0.25, s.z]); if (q && under(cv.left + q[0], cv.top + q[1])) rigs++; }
      const dock = document.querySelector('#dice').getBoundingClientRect(), mb = document.querySelector('#mainBtn').getBoundingClientRect(), mr = document.querySelector('#myRigs').getBoundingClientRect();
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return { road, rigs, seen, dice: hit(mr, dock), ready: hit(mr, mb) };
    });
    ok(cover.seen > 10 && cover.road === 0 && cover.rigs === 0 && !cover.dice && !cover.ready, `${kind}: the strip and buttons cover no road square (${cover.road} of ${cover.seen}), no rig (${cover.rigs}), not the dice or Ready`);
    await shot('strip');

    // ---- tap a rig in the strip: it's picked and the camera frames it
    const pickRes = await p.evaluate(async () => {
      const r = window.__rr, st = r.S.game; const btns = [...document.querySelectorAll('#myRigs .rig')];
      const mineIds = st.cars.filter(c => c.pid === r.S.viewer).sort((a, b) => a.size - b.size).map(c => c.id);
      const i = mineIds.findIndex(id => id !== r.S.sel && [0, 1, 2].some(d => r.RR.moveOptions(st, id, d).length)); if (i < 0) return null;
      btns[i].click(); return { want: mineIds[i], got: r.S.sel };
    });
    ok(pickRes && pickRes.want === pickRes.got, `${kind}: tapping a rig in the strip picks it (${JSON.stringify(pickRes)})`);

    // ---- the bot sequence: dice -> pick for each driver in turn, then one rig at a time
    await p.evaluate(() => { window.__rrSeqLog = []; });
    await waitMyTurn(p); await humanPick(p);
    let shotsTaken = new Set();
    const kinds = []; { const t0 = Date.now(); let quiet = 0;
      while (Date.now() - t0 < 90000) {
        const [k, busy, mineBot] = await p.evaluate(() => { const L = window.__rrSeqLog.filter(Boolean), last = L[L.length - 1]; return [window.__rr.R.debugKind(), window.__rr.R.busy(), last && last.pid !== window.__rr.S.viewer]; });
        if (k && kinds[kinds.length - 1] !== k) kinds.push(k);
        if (mineBot && (k === 'seqDice' || k === 'seqPick' || k === 'seqDrive') && !shotsTaken.has(k)) { shotsTaken.add(k); await shot('botseq-' + k.slice(3).toLowerCase()); }
        if (!busy) { if (++quiet > 3) break; } else quiet = 0;
        await sleep(40);
      } }
    const log = await p.evaluate(() => window.__rrSeqLog);
    const ord = checkOrder(log, 3);
    ok(kinds[0] === 'seqDice' && kinds.includes('seqPick') && kinds.includes('seqDrive') && !kinds.includes('reveal') && !kinds.includes('moves'), `${kind}: steps play as dice > pick > drive (${kinds.join(' > ')})`);
    ok(ord.good, `${kind}: picks one driver after another (${ord.pids}), then rigs drive one at a time (${ord.drives})`);
    ok(log[log.length - 1] === null && await p.isHidden('#seqBar'), `${kind}: the reveal bar closes when the sequence ends`);
    // durations come from the code: dice 0.8 s, pick 1.0 s (yours 0.6x), each drive 0.8-1.4 s
    // ---- the strip updates: the rig that drove shows as moved
    const moved = await p.evaluate(() => { const r = window.__rr, st = r.S.game; const mineCars = st.cars.filter(c => c.pid === r.S.viewer).sort((a, b) => a.size - b.size); const txt = [...document.querySelectorAll('#myRigs .rig')].map(b => b.innerText); return mineCars.map((c, i) => [c.moved, c.state === 'wreck' && c.moved ? /wrecked/.test(txt[i]) : /moved|stunned|✓|💫/.test(txt[i])]); /* a rig that drove and was then rammed or shot shows as wrecked */ });
    ok(moved.every(([m, t]) => m === t) && moved.some(([m]) => m), `${kind}: the strip shows which rig has moved this round ${JSON.stringify(moved)}`);
    ok(await p.evaluate(() => window.__rr.R._debug.cam.user <= 0), `${kind}: the camera eased back to my rigs after the turn`);
    await shot('after-turn');

    // ---- skip: a tap on the road skips one step; the Skip button skips the rest
    await waitMyTurn(p); await humanPick(p);
    await p.waitForFunction(() => window.__rr.R.debugKind() === 'seqDice', null, { timeout: 30000, polling: 30 }).catch(() => {});
    await shot('botseq-bar');
    const before = await p.evaluate(() => window.__rrSeqLog.filter(Boolean).length);
    const cvBox = await p.evaluate(() => { const b = document.querySelector('#cv').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.35 }; });
    await p.mouse.click(cvBox.x, cvBox.y); await sleep(250);
    const after = await p.evaluate(() => window.__rrSeqLog.filter(Boolean).length);
    ok(after > before, `${kind}: a tap on the road skips to the next step (${before} -> ${after} steps shown)`);
    const t0 = Date.now(); await p.click('#seqSkip');
    await waitIdle(p); const took = (Date.now() - t0) / 1000;
    const seqAfterSkip = await p.evaluate(() => window.__rrSeqLog.filter(Boolean).length);
    ok(took < 15, `${kind}: Skip finishes the rest quickly (${took.toFixed(1)} s on this slow software GPU, ${seqAfterSkip} steps total)`);

    // ---- fly to a rig that can't drive; snap back
    await waitIdle(p);
    const fly = await p.evaluate(async () => { const r = window.__rr, st = r.S.game, D = r.R._debug; const mineCars = st.cars.filter(c => c.pid === r.S.viewer).sort((a, b) => a.size - b.size); const i = mineCars.findIndex(c => c.moved || c.state !== 'run'); const j = i >= 0 ? i : 0; const sel0 = r.S.sel; document.querySelectorAll('#myRigs .rig')[j].click(); return { id: mineCars[j].id, z: D.shown[mineCars[j].id].z, tz: D.cam.ty.tz, user: D.cam.user, moved: i >= 0, selSame: r.S.sel === sel0 || !(i >= 0) }; });
    ok(fly.user > 0 && Math.abs(fly.tz - fly.z) < 2.5, `${kind}: tapping a rig flies the camera to it (rig z ${fly.z.toFixed(1)}, camera ${fly.tz.toFixed(1)})`);
    await sleep(1500); await shot('fly-to-rig');
    await p.evaluate(() => { const c = window.__rr.R._debug.cam; c.ty.yaw = 0.9; c.user = 20; c.ty.tz -= 8; });
    await sleep(600); await p.click('#snapBtn'); await sleep(200);
    const snap = await p.evaluate(() => { const c = window.__rr.R._debug.cam; return { user: c.user, yaw: c.ty.yaw }; });
    ok(snap.user === 0 && snap.yaw === 0, `${kind}: 🎯 snaps back to the chase view on my rigs ${JSON.stringify(snap)}`);
    await sleep(1500); await shot('snapped');

    // ---- Fast bots: the menu toggle, remembered on the device
    await waitMyTurn(p);
    await p.click('#menuBtn'); await p.click('#mF');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rr:fastBots')) === true), `${kind}: Fast bots turns on and is remembered`);
    await humanPick(p);
    const fk = await watchKinds(p);
    ok(fk.includes('reveal') && !fk.some(k => /^seq/.test(k)), `${kind}: with Fast bots everyone shows at once (${fk.join(' > ')})`);
    await p.click('#menuBtn'); await p.click('#mF');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('rr:fastBots')) === false), `${kind}: Fast bots turns off again`);
    // the rules mention the new controls
    await p.click('#topbar [data-open=rules]');
    ok(await p.evaluate(() => /Fast bots/.test(document.querySelector('.rules').innerText) && /🎯/.test(document.querySelector('.rules').innerText)), `${kind}: How to play explains the replay, Fast bots and 🎯`);
    await p.keyboard.press('Escape');
    await ctx.close();
  }

  // ---- the 2D fallback plays the same steps
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); pageErrors(p, errors, '2d');
    await p.goto(URL + '?view=2d'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); });
    await p.evaluate(() => { window.__rrSeqLog = []; window.__rr.startLocal([{ name: 'You', pet: 'dog' }, { name: 'B (bot)', pet: 'cat', bot: true }], true); }); await sleep(1200);
    await humanPick(p); const k = await watchKinds(p); const ord = checkOrder(await p.evaluate(() => window.__rrSeqLog), 2);
    ok(k.includes('seqDice') && k.includes('seqDrive') && ord.good, `2D fallback: the same step-by-step sequence (${k.join(' > ')})`);
    await p.click('#snapBtn'); ok(await p.evaluate(() => document.querySelectorAll('#myRigs .rig').length === 3), '2D fallback: strip and snap button work');
    await ctx.close(); }

  // ---- online: two tabs, the same sequence on both screens
  { const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 } });
    const A = await ctx.newPage(), B = await ctx.newPage(); pageErrors(A, errors, 'A'); pageErrors(B, errors, 'B');
    await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('rr:tour', '"done"'); }); await A.reload();
    await A.click('.tabs [data-mode=online]'); await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)');
    const code = (await A.textContent('#lobbyCode')).trim();
    await B.goto(URL); await B.click('.tabs [data-mode=online]'); await B.fill('#joinCode', code); await B.click('#joinRoom');
    await A.bringToFront(); await A.waitForFunction(() => document.querySelectorAll('#lobbySeats .seat img').length >= 2, null, { timeout: 20000 });
    await A.click('#addBot'); await sleep(1500); await A.click('#startOnline');
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => window.__rr.S.game && !document.querySelector('#game').classList.contains('hidden'), null, { timeout: 20000 }); await P.evaluate(() => { window.__rrSeqLog = []; }); }
    await sleep(1500);
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => { const r = window.__rr, st = r.S.game; return r.RR.waitingFor(st).includes(r.S.viewer); }, null, { timeout: 20000 }).catch(() => {}); await humanPick(P); await sleep(1200); }
    // background tabs pause requestAnimationFrame: bring each to the front until its sequence has played
    const logs = [];
    for (const P of [A, B]) { await P.bringToFront(); await P.waitForFunction(() => (window.__rrSeqLog || []).filter(Boolean).some(s => s.stage === 'drive') && !window.__rr.R.busy(), null, { timeout: 120000, polling: 200 }).catch(() => {}); logs.push(await P.evaluate(() => window.__rrSeqLog.filter(Boolean).map(s => s.stage + ':' + s.pid).join(' '))); }
    console.log('   A: ' + logs[0] + '\n   B: ' + logs[1]);
    ok(logs[0].length > 0 && logs[0] === logs[1] && checkOrder(logs[0].split(' ').map(x => ({ stage: x.split(':')[0], pid: +x.split(':')[1] })), 3).good, 'online: both screens show the same pick-by-pick sequence');
    const strips = []; for (const P of [A, B]) strips.push(await P.evaluate(() => { const r = window.__rr, st = r.S.game, me = st.players.findIndex(q => q.cid === r.ME); return document.querySelectorAll('#myRigs .rig').length === 3 && r.S.viewer === me; }));
    ok(strips.every(Boolean), 'online: each screen\'s strip shows its own player\'s rigs');
    await A.bringToFront(); await A.screenshot({ path: path.join(SHOTS, `${TAG}-online-A.jpg`), type: 'jpeg', quality: 78 });
    await ctx.close(); }

  ok(!errors.length, 'no page errors ' + errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
