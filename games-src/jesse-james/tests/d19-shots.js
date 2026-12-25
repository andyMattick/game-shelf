// Andy's Dec 19 rules on a phone, portrait (390x664) and landscape (844x390), touch: the screens the lead reviewed,
// as they are in today's game (Gang v Gang, rival gangs, as setup offers it).
//   NODE_PATH=$(npm root -g) node tests/d19-shots.js [portrait|landscape]
// The ride confirm, the lit labels (and with a double ride), a small-crew robbery, a trap that catches part of a crew
// (the robbers' card names who was caught and who got away), the end (the map says how it ended once, and the result
// opens again), the posse's paper and reports on a sprung trap, and the rival gang riding in secret (said once).
// SHOTS=<dir> saves <name>-<portrait|landscape>.jpg there, on the 3D board; without it nothing is written and the run
// only checks that each screen is reached (flat map). SEC=gangs|posse|rival runs one part.
// No longer in the game, so no longer pictured (the classic chase is hidden and Jesse alone can't be played):
//   jesse-status-officers-used-up, rank-ladder-end, caught-by-trap-end, trap-springs-robber (Jesse's own card; the
//   gangs' card is trap-partial-capture), trap-paper-posse and trap-in-reports-posse of the classic chase (the Gang v
//   Gang ones are kept).
const { chromium } = require('playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const kit = require('./play-kit.js');
const ONLY = process.argv[2], SEC = process.env.SEC;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; return c; };
const errs = [];
async function run(W, H, tag) {
  const b = await kit.launch(chromium);
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
    const snap = kit.shooter(p, ''), shot = async name => { if (kit.SHOTS) await sleep(900); /* the camera comes to rest */ await snap(`${name}-${tag}`); };
    const fresh = async (side, seat) => { await kit.start(p, { side, speed: 0.3, fast: true, touch: true, gl: !!kit.SHOTS, store: { 'jj:wanted:g': 'true', 'jj:coach': 'false' } }); if (seat) await kit.seat(p, seat); return ok(await kit.myTurn(p), `${tag}: ${seat ? 'Jesse\'s gang against a bot rival' : side === 'l' ? 'the posse' : 'both gangs'}: my move`); };
    const sheet = (re, ms) => p.waitForFunction(r => [...document.querySelectorAll('#overlayRoot .sheet')].some(s => new RegExp(r).test(s.textContent)), re, { timeout: (ms || 30000) * kit.SLOW, polling: 100 }).then(() => true).catch(() => false);
    const sheetText = () => p.evaluate(() => [...document.querySelectorAll('#overlayRoot .sheet')].map(s => s.textContent.replace(/\s+/g, ' ')).join(' ## '));
    const closeSheets = () => p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(x => x.click()));

    if (!SEC || SEC === 'gangs') {
      // ---------------- both gangs ----------------
      await fresh('j');
      // the ride confirm: tap the lit stop with the most ways in
      const to = await p.evaluate(() => (__jj.uiNow().dests || []).slice().sort((a, c) => c.legs.length - a.legs.length)[0].to);
      await p.evaluate(t => __jj.onTap({ stop: t }), to);
      ok(await p.waitForSelector('#choiceBox', { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: a tap on a lit stop asks how to go (the ride confirm)`);
      await p.waitForFunction(() => { const c = document.querySelector('#choiceBox'), d = document.querySelector('#dock'); return !!c && !!d && c.getBoundingClientRect().top >= d.getBoundingClientRect().top - 1; }, null, { timeout: 3000 * kit.SLOW }).catch(() => {});
      const cut = await p.evaluate(() => { const c = document.querySelector('#choiceBox'), d = document.querySelector('#dock'); if (!c || !d) return 'no box'; const a = c.getBoundingClientRect(), e = d.getBoundingClientRect(); return a.top >= e.top - 1 ? '' : `top cut by ${Math.round(e.top - a.top)} px`; });
      ok(!cut, `${tag}: the confirm's first line shows in the dock ${cut}`); await shot('ride-confirm');
      await p.evaluate(() => { __jj.S.choice = null; __jj.refresh(); });
      // many lit stops by Huntsville and Moberly (a double ride lights more): the labels
      const lit0 = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos), mob = JJ.MAP.stops.find(s => s.name === 'Moberly').id, who = __jj.gsel().who;
        for (let i = 1; i < g.pieces.length; i++) if (JJ.D[g.pieces[i].pos][mob] <= 2) g.pieces[i].pos = JJ.MAP.stops.find(s => JJ.D[s.id][mob] > 4 && !g.pieces.some(q => q.pos === s.id)).id;
        const at = JJ.ADJ.h[mob].find(x => !occ.includes(x)) || mob; for (const r of who) { sec.pos[r] = at; sec.mt[r] = true; } __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.vCache = null; __jj.refresh(); __jj.R.focusTurn(at); return (__jj.uiNow().dests || []).length; });
      ok(lit0 >= 4, `${tag}: by Moberly ${lit0} stops are lit`); await shot('labels-lit');
      await p.tap('#freshBtn');
      const lit1 = await p.evaluate(() => ({ note: !!document.querySelector('.note.dbl'), n: (__jj.uiNow().dests || []).length }));
      ok(lit1.note && lit1.n >= 1, `${tag}: Double ride says what it is, with its first rides lit (${lit1.n})`); await shot('labels-lit-double');
      await p.tap('#freshBtn');
      // a robbery: the band is put beside a job of that crew; officers wait there or not; the die is known beforehand
      const gangRob = async (crew, nOff, catchIt, name) => {
        const r = await p.evaluate(([cr, n0, c]) => { const g = __jj.S.game, JJ = __jj.JJ, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos), mine = window.JJG.RIVALS[__jj.S.vGang || 0].riders;
          const job = g.jobs.find(j => window.JJG.jobOpen(g, j.stop) && j.crew === cr && !occ.includes(j.stop) && JJ.ADJ.h[j.stop].some(y => !occ.includes(y))); if (!job) return null;
          const from = JJ.ADJ.h[job.stop].find(y => !occ.includes(y)), far = JJ.MAP.stops.filter(s => !occ.includes(s.id)).sort((a, c2) => JJ.D[c2.id][job.stop] - JJ.D[a.id][job.stop])[0].id;
          mine.forEach((r0, k) => { sec.moved[r0] = false; sec.pos[r0] = k < cr ? from : far; sec.nc[r0] = false; sec.mt[r0] = true; });
          g.lsec.at = {}; if (n0) { g.lsec.at[job.stop] = n0; g.cops.n = Math.max(g.cops.n || 0, n0); }
          for (let i = 0; i < 400; i++) { g.lsec.salt = 'g' + i; const roll = JJ.copRoll(g.lsec, g.slot, job.stop); if (n0 ? (roll >= JJ.caughtFrom(n0)) === c : roll < 6) break; }
          window.__job = job.stop; __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.S.vCache = null; __jj.refresh(); __jj.R.focusTurn(from); return JJ.STOP[job.stop].name; }, [crew, nOff, catchIt]);
        if (!ok(!!r, `${tag}: ${name}: an open job for a crew of ${crew} (${r})`)) return false;
        await p.evaluate(() => { const s = __jj.S.game.secret.pos[window.JJG.RIVALS[__jj.S.vGang || 0].riders[0]]; if (!__jj.gsel() || __jj.gsel().at !== s) __jj.onTap({ stop: s }); }); // the band beside the job
        await p.evaluate(() => __jj.onTap({ stop: window.__job }));
        const has = await p.waitForSelector('#choiceBox [data-rob]', { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false);
        if (!ok(has, `${tag}: ${name}: the job comes first in the confirm`)) return false;
        await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').scrollIntoView({ block: 'nearest' })); await shot(name + '-button'); await p.evaluate(() => document.querySelector('#choiceBox [data-rob]').click());
        const got = await p.waitForSelector('#overlayRoot .jobSheet', { timeout: 30000 * kit.SLOW }).then(() => true).catch(() => false); const t = got ? await sheetText() : '';
        ok(got, `${tag}: ${name}: the robbers' card: ${t.slice(0, 150)}`); if (got) await shot(name);
        return t;
      };
      const small = await gangRob(1, 0, false, 'small-crew-robbery');
      ok(small && /No officers were waiting here, so nobody could be caught/.test(small), `${tag}: a one-rider job with no officers: nobody can be caught, and the card says so`);
      await closeSheets();
      if (await fresh('j')) {
        const trap = await gangRob(2, 2, true, 'trap-partial-capture');
        ok(trap && /Officers sprang a trap!/.test(trap) && /jailed here/.test(trap) && /In the paper for everyone/.test(trap), `${tag}: a trap on a crew of two: the card names the one caught, and what the paper will say`);
        ok(trap && (trap.match(/jailed here/g) || []).length === 1, `${tag}: one of the two is caught, never both`);
        await closeSheets();
      }
      // the end: the caption says how it ended, the dock says what to look at (never the same line twice), and the result opens again
      await p.evaluate(() => { window.JJ_TEST_SPEED = 0.05; }); await kit.auto(p, true);
      if (ok(await p.waitForSelector('#overlayRoot .sheet .tierBadge', { timeout: 120000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the chase ends on the result sheet`)) {
        await shot('end-sheet');
        await p.evaluate(() => { const b2 = [...document.querySelectorAll('#overlayRoot .sheet button')].find(x => /Look at the map/.test(x.textContent)); if (b2) b2.click(); });
        ok(await p.waitForSelector('#overAgain', { timeout: 20000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: Look at the map leaves a "See the result again" button`);
        const two = await p.evaluate(() => ({ cap: document.querySelector('#capText').textContent.trim(), hint: document.querySelector('#hint').textContent.trim() }));
        ok(!!two.cap && !!two.hint && two.cap !== two.hint, `${tag}: the end is said once (caption "${two.cap.slice(0, 50)}", dock "${two.hint.slice(0, 50)}")`); await shot('end-map-said-once');
        await p.tap('#overAgain').catch(() => {}); ok(await p.waitForSelector('#overlayRoot .sheet .tierBadge', { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false), `${tag}: the result opens again`);
      }
    }
    if (!SEC || SEC === 'posse') {
      // ---------------- the posse's side of a gang trap ----------------
      if (await fresh('l')) {
        const staged = await p.evaluate(() => { const g = __jj.S.game, JJ = __jj.JJ, JG = window.JJG, sec = g.secret, occ = g.pieces.slice(1).map(x => x.pos);
          const job = g.jobs.find(j => JG.jobOpen(g, j.stop) && j.crew === 2 && !occ.includes(j.stop) && JJ.ADJ.h[j.stop].some(y => !occ.includes(y))); if (!job) return 'no open job for two';
          const from = JJ.ADJ.h[job.stop].find(y => !occ.includes(y)), far = JJ.MAP.stops.filter(s => !occ.includes(s.id)).sort((a, c) => JJ.D[c.id][job.stop] - JJ.D[a.id][job.stop])[0].id;
          for (const r0 of [0, 1, 2]) { sec.moved[r0] = false; sec.pos[r0] = r0 < 2 ? from : far; sec.nc[r0] = false; sec.mt[r0] = true; }
          g.lsec.at = { [job.stop]: 1 }; g.cops.n = 1; for (let i = 0; i < 400; i++) { g.lsec.salt = 'q' + i; if (JJ.copRoll(g.lsec, g.slot, job.stop) >= 5) break; }
          g.turn = 0; const L = JG.groupLegs(g, sec, [0, 1]).find(x => x.to === job.stop); if (!L) return 'no ride to the job';
          __jj.commit(0, { t: 'ride', who: [0, 1], legs: [{ to: job.stop, tk: L.tk, mode: L.mode, via: L.via, rob: true }] }, true); return ''; });
        ok(!staged, `${tag}: a bot crew of two rides into an officer ${staged}`);
        const gz = await sheet('BORDER GAZETTE', 90000), t = gz ? await sheetText() : '';
        ok(gz && /officers sprang a trap at /i.test(t) && /a trap springs only once/.test(t), `${tag}: the posse's Border Gazette has the trap, and says it is used up: ${(t.match(/officers sprang a trap at .{0,150}/i) || [t.slice(0, 140)])[0]}`); if (gz) await shot('trap-gazette-posse-gang');
        await closeSheets(); await kit.myTurn(p);
        await p.tap('#logBtn'); const rep = await p.waitForFunction(() => /sprang a trap/.test((document.querySelector('#sideLog') || document.querySelector('#overlayRoot') || document.body).textContent), null, { timeout: 5000 * kit.SLOW }).then(() => true).catch(() => false);
        ok(rep, `${tag}: and it is in the posse's reports`); await shot('trap-in-reports-posse');
      }
    }
    if (!SEC || SEC === 'rival') {
      // ---------------- rival gangs: the rival rides, in secret (said once) ----------------
      // (vs bots a player rides both gangs, so nobody rides in secret there: a bot rival is seated through the test hook)
      if (await fresh('j', { gm: 'gang', rivals: true, players: [{ name: 'Rosa', side: 'j', bot: false }, { name: 'The Younger gang', side: 'j', bot: true }, { name: 'Posse bot 1', side: 'l', bot: true }, { name: 'Posse bot 2', side: 'l', bot: true }], short: false, label: 'test' })) {
        // ride every band of ours with the bot's choice, and stop the clock the moment the rival's turn stands
        await p.evaluate(() => { window.__cap = null; const t = setInterval(() => { const g = __jj.S.game; if (g.phase !== 'play') return clearInterval(t); if (g.turn === 0 && !__jj.canAct() && !__jj.S.acting && !__jj.R.busy() && /rival gang/.test(document.querySelector('#capText').textContent)) { clearTimeout(__jj.S.botT); window.__cap = { cap: document.querySelector('#capText').textContent, hint: document.querySelector('#hint').textContent }; clearInterval(t); } }, 10); });
        for (let k = 0; k < 8; k++) { await p.waitForFunction(() => !__jj.S.acting && !__jj.R.busy(), null, { timeout: 30000 * kit.SLOW }).catch(() => {}); /* my last order has played */ if (!await p.evaluate(() => __jj.S.game.turn === 0 && __jj.canAct()) || !await kit.myTurn(p, 20000)) break; await kit.moveMine(p); }
        const c = await p.waitForFunction(() => window.__cap, null, { timeout: 30000 * kit.SLOW }).then(h => h.jsonValue()).catch(() => null);
        ok(!!c, `${tag}: while the rival gang rides, the caption says so: "${c ? c.cap : ''}"` + (c ? '' : ' ' + JSON.stringify(await p.evaluate(() => { const g = __jj.S.game; return { phase: g.phase, round: g.slot, turn: g.turn, can: __jj.canAct(), busy: __jj.R.busy(), cap: document.querySelector('#capText').textContent, moved: __jj.full().secret.moved }; }))));
        ok(!!c && !/rival gang/.test(c.hint), `${tag}: and the dock doesn't say it a second time: "${c ? c.hint.slice(0, 100) : ''}"`); if (c) await shot('rival-caption-once');
      }
    }
  } finally { await b.close(); }
}
(async () => {
  await Promise.all([[390, 664, 'portrait'], [844, 390, 'landscape']].filter(a => !ONLY || ONLY === a[2]).map(a => run(...a).catch(e => { fails++; console.log(`FAIL ${a[2]}: stopped: ${e.stack || e}`); })));
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
