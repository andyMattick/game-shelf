// Andy's Dec 19 rules on a phone, portrait (390x664) and landscape (844x390), touch: the screenshots the lead reviews.
//   NODE_PATH=/opt/npm-tools/node_modules node tests/d19-shots.js [outdir] [portrait|landscape]
// A trap springs (the robber's card and the posse's paper), a trap that catches part of a crew, a small-crew robbery,
// the reports, the rank ladder at the end, the ride confirm, the lit labels and the rival gang's caption.
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = require('./serve.js').url, OUT = (process.argv[2] || '/home/claude/shots/jesse-traps') + '/', ONLY = process.argv[3];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errs = [], notes = [];
  for (const [W, H, tag] of [[390, 664, 'portrait'], [844, 390, 'landscape']]) {
    if (ONLY && ONLY !== tag) continue;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const clear = () => p.evaluate(() => { const o = { bubbles: true, pointerType: 'touch', clientX: 1, clientY: 1 }; document.body.dispatchEvent(new PointerEvent('pointerdown', o)); document.body.dispatchEvent(new PointerEvent('pointerup', o)); const t = document.querySelector('#tipBox'); if (t) t.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); });
    const shot = async (name, keep) => { if (!keep) { await clear(); await sleep(700); } await sleep(400); await p.screenshot({ path: OUT + `${name}-${tag}.jpg`, quality: 82 }); console.log(tag, name); };
    const idle = () => p.waitForFunction(() => { const g = __jj.S.game; return g && g.phase === 'play' && !__jj.R.busy() && __jj.canAct(); }, null, { timeout: 120000, polling: 200 });
    const quiet = () => p.evaluate(() => { __jj.endTour(); const g0 = __jj.S.game; if (g0) localStorage.setItem('jj:tricks', JSON.stringify({ gid: g0.gid, list: ['back', 'fresh', 'river', 'bank', 'hideout', 'band', 'job', 'stash', 'ticket', 'last', 'together', 'safe', 'end'] })); document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); document.querySelectorAll('.trickNote').forEach(o => o.remove()); localStorage.setItem('jj:coach', 'false'); });
    const fresh = async () => { await p.goto(URL); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:tour', JSON.stringify({ j: true, l: true, g: true, gl: true })); localStorage.setItem('jj:wanted:c', 'true'); localStorage.setItem('jj:wanted:g', 'true'); window.JJ_TEST_SPEED = 0.3; }); await p.reload(); await sleep(400); };
    const sheet = (re, ms) => p.waitForFunction(r => [...document.querySelectorAll('#overlayRoot .sheet')].some(s => new RegExp(r).test(s.textContent)), re, { timeout: ms || 40000, polling: 200 }).then(() => true).catch(() => false);
    const closeSheets = () => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));

    if (process.env.SEC !== 'rival') { // SEC=rival: only the rival-gang caption
    if (process.env.SEC !== 'gang') { // SEC=gang: only Gang v Gang and the rival caption
    // ---------------- classic: Jesse ----------------
    await fresh(); await p.click('#startBots'); await idle(); await quiet(); await clear(); await p.evaluate(() => __jj.refresh());
    // the ride confirm: tap the lit stop with the most ways in
    const to = await p.evaluate(() => { const L = __jj.JJ.jesseLegs(__jj.JJ.jview(__jj.full())); const m = new Map(); for (const x of L) m.set(x.to, (m.get(x.to) || 0) + 1); return [...m.entries()].sort((a, c) => c[1] - a[1])[0][0]; });
    await p.evaluate(t => __jj.onTap({ stop: t }), to); await sleep(900); await shot('ride-confirm', true);
    notes.push(tag + ' confirm: ' + await p.evaluate(() => { const c = document.querySelector('#choiceBox'), d = document.querySelector('#dock'); if (!c || !d) return 'no box'; const a = c.getBoundingClientRect(), e = d.getBoundingClientRect(); return a.top >= e.top - 1 ? 'top visible' : `top cut by ${Math.round(e.top - a.top)} px`; }));
    await p.evaluate(() => { __jj.S.choice = null; __jj.refresh(); });
    // many lit stops by Huntsville and Moberly (a double ride lights more): the labels
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos), mob = JJ.MAP.stops.find(s => s.name === 'Moberly').id;
      for (let i = 1; i < g.pieces.length; i++) if (JJ.D[g.pieces[i].pos][mob] <= 2) g.pieces[i].pos = JJ.MAP.stops.find(s => JJ.D[s.id][mob] > 4 && !occ.includes(s.id)).id;
      g.secret.pos = JJ.ADJ.h[mob].find(x => !occ.includes(x)) || mob; g.secret.mount = true; __jj.S.plan = null; __jj.refresh(); __jj.R.focusTurn(g.secret.pos); });
    await sleep(1500); await shot('labels-lit');
    await p.tap('#freshBtn').catch(() => {}); await sleep(900); await shot('labels-lit-double');
    await p.tap('#freshBtn').catch(() => {}); await sleep(300);
    // a robbery that springs a trap, and he shoots his way out (the robber's card, with the paper)
    // a fresh game: Jesse starts (sealed, so his log still checks out at the end) on a start stop next to the bank
    const robAt = async (catchIt, n) => p.evaluate(([c, n0]) => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos), S0 = JJ.MAP.starts.jesse;
      const bank = JJ.BANKS.find(x => !g.banks[x] && !occ.includes(x) && S0.some(y => JJ.ADJ.h[x].includes(y) && !occ.includes(y)));
      const from = S0.find(y => JJ.ADJ.h[bank].includes(y) && !occ.includes(y)); g.secret.pos = from; const P0 = g.secret.path[0]; P0.pos = from; g.commits[0] = JJ.seal(from, P0.salt); g.secret.mount = true; g.secret.needClothes = false;
      g.lsec.at = {}; if (n0) { g.lsec.at[bank] = n0; g.cops.n = Math.max(g.cops.n, n0); }
      for (let i = 0; i < 400; i++) { g.lsec.salt = 's' + i; const r = JJ.copRoll(g.lsec, g.slot, bank); if (n0 ? (r >= JJ.caughtFrom(n0)) === c : r < 6) break; }
      window.__bank = bank; __jj.S.plan = null; __jj.refresh(); __jj.R.focusTurn(from); return JJ.STOP[bank].name; }, [catchIt, n]);
    const doRob = async () => { await sleep(700); await p.evaluate(() => __jj.onTap({ stop: window.__bank })); await sleep(600); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#panel button')].find(x => /rob the bank/.test(x.textContent)); if (b2) b2.scrollIntoView({ block: 'nearest' }); }); await shot('rob-button', true); await p.evaluate(() => { const b2 = [...document.querySelectorAll('#panel button')].find(x => /rob the bank/.test(x.textContent)); b2.click(); }); };
    notes.push(tag + ' trap bank (escape): ' + await robAt(false, 1)); await doRob();
    if (await sheet('sprang a trap')) await shot('trap-springs-robber', true); else notes.push(tag + ' no trap card');
    // his status right after the card (waiting for his next turn could let the posse catch him first, as on Dec 19)
    await closeSheets(); await sleep(900);
    await p.evaluate(() => { const b2 = document.querySelector('#jStatus'); if (b2) b2.scrollIntoView(); }); await shot('jesse-status-officers-used-up');
    if (await p.evaluate(() => __jj.S.game.phase === 'over')) notes.push(tag + ' game over before the status shot');
    await idle().catch(() => {}); await quiet();
    // the end: a famous getaway, the rank ladder (carry 5 bags into a hideout)
    await fresh(); await p.click('#startBots'); await idle(); await quiet(); await clear();
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos); g.loot = 5; g.secret.spent = 0; g.secret.bribes = [];
      for (const h of JJ.HIDEOUTS) { const f = JJ.MAP.starts.jesse.find(y => !occ.includes(y) && JJ.H2[y].has(h)); if (f && !occ.includes(h)) { g.secret.pos = f; const P0 = g.secret.path[0]; P0.pos = f; g.commits[0] = JJ.seal(f, P0.salt); window.__hide = h; break; } }
      g.secret.mount = true; __jj.S.plan = null; __jj.refresh(); });
    await sleep(600); await p.evaluate(() => { const L = __jj.JJ.jesseLegs(__jj.JJ.jview(__jj.full())).find(x => x.to === window.__hide && x.tk === 'h') || __jj.JJ.jesseLegs(__jj.JJ.jview(__jj.full())).find(x => x.to === window.__hide); __jj.commit(0, { t: 'ride', legs: [{ to: L.to, tk: L.tk, mode: L.mode, via: L.via }] }); });
    if (await sheet('Legend of the border|famous getaway', 60000)) { await sleep(800); await shot('rank-ladder-end', true); } else notes.push(tag + ' no end sheet');
    // caught by a trap: the Caught screen
    await fresh(); await p.click('#startBots'); await idle(); await quiet(); await clear();
    notes.push(tag + ' trap bank (caught): ' + await robAt(true, 2)); await doRob();
    if (await sheet('Officers sprang a trap', 60000)) { await sleep(800); await shot('caught-by-trap-end', true); } else notes.push(tag + ' no caught sheet');
    // Look at the map: the caption says how it ended, the dock says what to look at (never the same line twice)
    if (await p.evaluate(() => __jj.S.game.phase === 'over')) { await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overSheet button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); }); await sleep(1200);
      const two = await p.evaluate(() => ({ cap: document.querySelector('#capText').textContent.trim(), hint: document.querySelector('#hint').textContent.trim() })); if (two.cap === two.hint) notes.push(tag + ' FAIL: the end line is said twice'); await shot('end-map-said-once');
      await p.tap('#overAgain').catch(() => notes.push(tag + ' FAIL: no See the result again button')); await sleep(900); if (!(await p.evaluate(() => !!document.querySelector('#overSheet')))) notes.push(tag + ' FAIL: the result did not open again'); }

    // ---------------- classic: the posse sees the paper ----------------
    await fresh(); await p.tap('#sidePick [data-s=l]'); await p.tap('#startBots'); await idle(); await quiet(); await clear();
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, occ = g.pieces.slice(1).map(x => x.pos);
      const bank = JJ.BANKS.find(x => !g.banks[x] && !occ.includes(x) && JJ.ADJ.h[x].some(y => !occ.includes(y)));
      g.secret.pos = JJ.ADJ.h[bank].find(y => !occ.includes(y)); g.secret.mount = true; g.lsec.at = { [bank]: 1 }; g.cops.n = 1; g.cops.log = [{ slot: 1, piece: 1 }];
      for (let i = 0; i < 400; i++) { g.lsec.salt = 'p' + i; const r = JJ.copRoll(g.lsec, g.slot, bank); if (r < 5) break; }
      g.turn = 0; const L = JJ.jesseLegs(JJ.jview(g)).find(x => x.to === bank); __jj.commit(0, { t: 'ride', legs: [{ to: bank, tk: L.tk, mode: L.mode, via: L.via, rob: true }] }, true); });
    if (await sheet('BORDER GAZETTE', 60000)) { await sleep(600); await shot('trap-paper-posse', true); } else notes.push(tag + ' no posse paper');
    await closeSheets(); await idle().catch(() => {}); await quiet();
    await p.tap('#logBtn').catch(() => {}); await sleep(800); await shot('trap-in-reports-posse', true); await closeSheets();

    }
    // ---------------- Gang v Gang ----------------
    const gangRob = async (crew, nOff, catchIt, name) => {
      const r = await p.evaluate(([cr, n0, c]) => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos);
        const job = g.jobs.find(j => !j.robbed && j.crew === cr && !occ.includes(j.stop) && JJ.ADJ.h[j.stop].some(y => !occ.includes(y))); if (!job) return null;
        const from = JJ.ADJ.h[job.stop].find(y => !occ.includes(y)), far = JJ.MAP.stops.filter(s => !occ.includes(s.id)).sort((a, c) => JJ.D[c.id][job.stop] - JJ.D[a.id][job.stop])[0].id;
        for (let r0 = 0; r0 < sec.pos.length; r0++) { if (sec.moved) sec.moved[r0] = false; sec.pos[r0] = r0 < cr ? from : far; if (sec.nc) sec.nc[r0] = false; if (sec.mt) sec.mt[r0] = true; }
        g.lsec.at = {}; if (n0) { g.lsec.at[job.stop] = n0; g.cops.n = Math.max(g.cops.n || 0, n0); }
        for (let i = 0; i < 400; i++) { g.lsec.salt = 'g' + i; const r = JJ.copRoll(g.lsec, g.slot, job.stop); if (n0 ? (r >= JJ.caughtFrom(n0)) === c : r < 6) break; }
        window.__job = job.stop; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.refresh(); __jj.R.focusTurn(from); return JJ.STOP[job.stop].name; }, [crew, nOff, catchIt]);
      if (!r) { notes.push(tag + ' no job for ' + name); return false; }
      await sleep(800); await p.evaluate(() => __jj.onTap({ stop: window.__job })); await sleep(600);
      const ok = await p.evaluate(() => { const r2 = document.querySelector('#choiceBox [data-rob]'); if (r2) { r2.scrollIntoView({ block: 'nearest' }); return true; } return false; });
      if (!ok) { notes.push(tag + ' no rob button for ' + name); return false; }
      await shot(name + '-button', true); await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').click());
      if (await sheet('bags? taken|were posted', 60000)) { await sleep(700); await shot(name, true); } else notes.push(tag + ' no job card for ' + name);
      await closeSheets(); return true;
    };
    await fresh(); await p.tap('#modePick [data-g=gang]').catch(() => {}); await sleep(200); await p.tap('#startBots'); await idle(); await quiet(); await clear();
    await gangRob(1, 0, false, 'small-crew-robbery');
    await fresh(); await p.tap('#modePick [data-g=gang]').catch(() => {}); await sleep(200); await p.tap('#startBots'); await idle(); await quiet(); await clear();
    await gangRob(2, 2, true, 'trap-partial-capture');
    // the posse's Border Gazette at the end of that round (the gang bots ride the rest; we play the posse after)
    // ---- the posse's side of a gang trap ----
    await fresh(); await p.tap('#modePick [data-g=gang]').catch(() => {}); await sleep(200); await p.tap('#sidePick [data-s=l]'); await p.tap('#startBots'); await idle(); await quiet(); await clear();
    await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos);
      const job = g.jobs.find(j => !j.robbed && j.crew === 2 && !occ.includes(j.stop) && JJ.ADJ.h[j.stop].some(y => !occ.includes(y)));
      const from = JJ.ADJ.h[job.stop].find(y => !occ.includes(y)), far = JJ.MAP.stops.filter(s => !occ.includes(s.id)).sort((a, c) => JJ.D[c.id][job.stop] - JJ.D[a.id][job.stop])[0].id;
      for (let r0 = 0; r0 < sec.pos.length; r0++) { sec.moved[r0] = false; sec.pos[r0] = r0 < 2 ? from : far; sec.nc[r0] = false; }
      g.lsec.at = { [job.stop]: 1 }; g.cops.n = 1; for (let i = 0; i < 400; i++) { g.lsec.salt = 'q' + i; if (JJ.copRoll(g.lsec, g.slot, job.stop) >= 5) break; }
      g.turn = 0; const L = JG.groupLegs(g, sec, [0, 1]).find(x => x.to === job.stop); window.__pjob = job.stop;
      __jj.commit(0, { t: 'ride', who: [0, 1], legs: [{ to: job.stop, tk: L.tk, mode: L.mode, via: L.via, rob: true }] }, true); });
    if (await sheet('BORDER GAZETTE', 120000)) { await sleep(600); await shot('trap-gazette-posse-gang', true); } else notes.push(tag + ' no gang gazette');
    await closeSheets();

    }
    // ---------------- rival gangs: the rival rides, in secret (said once) ----------------
    await fresh(); await p.tap('#modePick [data-g=gang]').catch(() => {}); await sleep(200); await p.tap('#rivalPick [data-r=rivals]').catch(() => {}); await sleep(200); await p.tap('#startBots');
    await idle().catch(() => {}); await quiet(); await clear();
    // ride every rider of ours with the gang bot, then watch the rival half
    for (let k = 0; k < 8; k++) { const done = await p.evaluate(async () => { const g = __jj.S.game; if (!g || g.turn !== 0 || !__jj.canAct()) return true; const F = __jj.full(), act = window.JJG.botAction(F, 0); await __jj.commit(0, act); return false; }); if (done) break; await sleep(500); await p.waitForFunction(() => !__jj.R.busy(), null, { timeout: 30000 }).catch(() => {}); }
    if (await p.waitForFunction(() => { const g = __jj.S.game; if (g && g.turn === 0 && !__jj.canAct()) { clearTimeout(__jj.S.botT); return true; } return false; }, null, { timeout: 60000, polling: 20 }).then(() => sleep(2500)).then(() => p.evaluate(() => __jj.refresh())).then(() => sleep(500)).then(() => p.evaluate(() => /rival gang/.test(document.querySelector('#capText').textContent))).catch(() => false)) {
      await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove())); await shot('rival-caption-once', true);
      notes.push(tag + ' rival: caption "' + await p.evaluate(() => document.querySelector('#capText').textContent) + '" dock "' + await p.evaluate(() => document.querySelector('#hint').textContent.slice(0, 120)) + '"');
    } else notes.push(tag + ' never saw the rival caption');
    await ctx.close();
  }
  console.log(notes.join('\n')); console.log('page errors', errs); await b.close();
})();
