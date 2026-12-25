// Rival gangs online (Andy, Dec 18: "1 play the posse, 1 play gang 1, 1 play gang 2"), each gang with its own secret.
//   NODE_PATH=$(npm root -g) node tests/rival-online.js [three|bot|reload|all]
// three:  three devices (tabs with their own device ids on the kit's local room adapter): Ann rides Jesse's gang, Ben
//         the Younger gang, Cal the posse. Played to the result screen.
// bot:    Ann (Jesse's gang) and Cal (the posse); the Younger gang is a bot, its secret on Cal's device (never drawn).
// reload: as three, and Ben's device reloads mid-game and comes back from Continue.
// all (the default): reload and bot, side by side; reload makes every check of three on the way.
// Each device plays its own seat inside its page (the bot's choice, the beats skipped, the room read often), so a whole
// chase takes well under a minute; a chase that stops moving is reported as stuck instead of running on.
// At every step, on every device: the room never holds a secret in the clear (every write is checked); what passes
// between the gangs (d.gx) opens only on the Younger gang's device, and holds no stop, loot or ticket of Jesse's gang
// but what becomes public; each gang's screen never draws or names a rival rider, and its own copy of the state has every
// rival rider off the map with nothing on them; the posse's screen never draws a gang rider or a safehouse; only the
// token holder writes. At the end every device shows the result and the checked seals, on the same final state.
const { chromium } = require('playwright');
const kit = require('./online-kit.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URL = require('./serve.js').url + (process.env.SHOTS ? '' : '?flat=1'), which = process.argv[2] || 'all';
const NAMES = ['Ann', 'Ben', 'Cal'], LIMIT = +process.env.LIMIT || 300; // seconds a chase may take at most; one that stands still for 45 s is stuck before that
async function run(cfg, tag) {
  const browser = await kit.launch(chromium);
  const VW = (process.env.VIEW || '').split('x').map(Number); // VIEW=390x664: a phone with touch, for the lead's screenshots
  const ctx = await browser.newContext(VW[1] ? { viewport: { width: VW[0], height: VW[1] }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 720 } });
  await kit.ready(ctx);
  const who = cfg.bot ? [0, 2] : [0, 1, 2], tabs = [], errs = [];
  for (const i of who) { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(NAMES[i] + ': ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.__i = i; tabs.push(p); }
  const A = tabs[0], C = tabs[tabs.length - 1], B = cfg.bot ? null : tabs[1];
  await A.goto(URL); await A.evaluate(() => { localStorage.clear(); localStorage.setItem('jj:fast', 'true'); localStorage.setItem('jj:tour', JSON.stringify('done')); }); await A.reload();
  for (const p of tabs.slice(1)) await p.goto(URL);
  for (const p of tabs) { await p.bringToFront(); await p.fill('#myName', NAMES[p.__i]); await p.click('.tabs [data-mode=online]'); }
  await A.bringToFront(); /* (Dec 20) setup is rival gangs only: the other modes' buttons are hidden */ await A.evaluate(() => { document.querySelector('#modePick [data-g=gang]').click(); document.querySelector('#rivalPick [data-r=rivals]').click(); }); await A.click('#lenPick [data-l=short]');
  ok(await A.evaluate(() => document.querySelector('#rivalPick [data-r=rivals]').getAttribute('aria-pressed') === 'true'), `${tag}: the Online tab is rival gangs`);
  await A.click('#createRoom'); await A.waitForSelector('#lobbyCode:not(:empty)'); const code = await A.textContent('#lobbyCode');
  for (const p of tabs.slice(1)) { await p.bringToFront(); await p.fill('#joinCode', code); await p.click('#joinRoom'); await p.waitForSelector('#lobby:not(.hidden)'); await sleep(700); }
  const roomKey = 'jj-room-' + code, doc = () => A.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), roomKey);
  const mes = {}; for (const p of tabs) mes[p.__i] = await p.evaluate(() => __jj.S.room.me);
  if (cfg.bot) { // Cal joined as the Younger gang: the host moves him to the posse
    await A.bringToFront(); await sleep(900); await A.evaluate(() => { const b = [...document.querySelectorAll('#lobbySeats button')].find(x => /Cal → The posse/.test(x.textContent)); if (b) b.click(); }); await sleep(1200);
  }
  for (let q = 0; q < 12; q++) { const d = await doc(); if (Object.values(mes).every(m => d.keys && d.keys[m])) break; for (const p of tabs) { await p.bringToFront(); await sleep(400); } }
  const d1 = await doc(), want = cfg.bot ? { 0: 'j1', 2: 'l' } : { 0: 'j1', 1: 'j2', 2: 'l' };
  ok(d1.rivals && Object.entries(want).every(([i, s]) => d1.sides[mes[i]] === s), `${tag}: the lobby seats ${Object.keys(want).map(i => NAMES[i] + ' ' + d1.sides[mes[i]]).join(', ')}${cfg.bot ? ', the Younger gang a bot' : ''}`);
  await A.bringToFront(); await A.click('#startOnline');
  for (const p of tabs) { await p.bringToFront(); await p.waitForFunction(() => __jj.S.game && __jj.S.game.phase === 'play', null, { timeout: 90000 }).catch(() => {}); }
  ok(await A.evaluate(() => __jj.S.game.phase === 'play' && __jj.S.game.opts.split), `${tag}: both gangs hid on their own devices and the chase began`);
  let leaks = 0, peeks = 0, screenBad = 0, badWrites = 0, gxSeen = 0, gxBad = 0, checks = 0, namedLooks = 0; const seenW = new Set(), seenGx = new Set(), orders = {};
  // take what a page noted since the last time: every write of the room, every look at its own screen, its orders
  const collect = async p => {
    const x = await kit.take(p);
    orders[p.__i] = (orders[p.__i] || 0) + x.orders; checks += x.looks;
    for (const b of x.bad) { screenBad++; if (screenBad < 4) console.log('SCREEN', NAMES[p.__i], b); }
    for (const w of x.writes) {
      if (w.leak) { leaks++; if (leaks < 3) console.log('LEAK', w.leak); }
      for (const e of w.log) { const k = e.s + ':' + e.w + ':' + e.t; if (seenW.has(k)) continue; seenW.add(k); if (e.t && e.w !== e.t) badWrites++; }
      if (!w.gx || seenGx.has(w.gx.id)) continue; seenGx.add(w.gx.id); gxSeen++;
      // only the Younger gang's holder opens it; nobody else can
      for (const q of tabs) { const r = await q.evaluate(([m, dd]) => __jj.openFrom(m, dd).then(y => JSON.stringify(y)).catch(() => null), [w.gx, { keys: w.keys }]); if (mes[q.__i] === w.gx.to) { if (!r) gxBad++; else if (/"pos"|"carry"|"dest"|"stash"|"shownR"/.test(r)) { gxBad++; console.log('GX holds', r.slice(0, 200)); } } else if (r) { gxBad++; console.log('GX opened by the wrong device', NAMES[q.__i]); } }
    }
  };
  // the rival's true stops must never be named on a gang's screen (unless public, or also one of its own places)
  const truth = async () => { const T = {}; for (const p of tabs) { const t = await p.evaluate(() => { const g = __jj.S.game, F = __jj.full(); if (!F || !F.secret || !F.secret.mine) return null; return { k: F.secret.k, pos: F.secret.mine.filter(r => window.JJG.onMap(g, F.secret, r)).map(r => F.secret.pos[r]) }; }).catch(() => null); if (t) T[t.k] = t.pos; } return T; };
  const named = (p, stops) => p.evaluate(stops => { const g = __jj.S.game, F = __jj.full(); if (!F || !F.secret || !g || g.phase !== 'play') return []; const JJ = window.JJ;
    const pub = new Set([...g.sightings.map(s => s.stop), ...g.captures.map(c => c.at), ...g.captures.map(c => c.jesseAt).filter(x => x != null), ...g.jobs.map(j => j.stop), ...(g.closedSafe || []).map(c => c.at), ...g.pieces.slice(1).map(x => x.pos), ...g.log.flatMap(e => [...(e.stole || []), ...(e.jailed || []).map(x => x.at), ...(e.released || []).map(x => x.at), ...(e.brk || []).map(x => x.at)]), ...(g.witness || []).map(w => w.at), ...g.plog.flatMap(e => e.init || (e.l ? [e.to] : [])), ...Object.keys(window.JJG.EXIT_OF).map(Number)]); // exits are on the map for everyone
    const own = new Set(F.secret.safe || []); for (const r of F.secret.mine) { const a = F.secret.pos[r]; own.add(a); for (const k2 of ['h', 's', 't', 'r']) for (const y of (JJ.ADJ[k2][a] || [])) own.add(y); for (const y of JJ.H2[a].keys()) own.add(y); for (const y of JJ.BACK[a]) own.add(y);
      for (const kind of ['store', 'stables']) { let bst = null; for (const x of JJ.MAP.stops) if (x[kind] && x.id !== a && (!bst || JJ.DW[a][x.id] < bst.d)) bst = { id: x.id, d: JJ.DW[a][x.id] }; if (bst) own.add(bst.id); } } // the nearest store and stables its own help names
    const text = ['#riders', '#news', '#sideLog', '#panel', '#hint', '#capText', '#away', '#coachLine', '#place'].map(q => (document.querySelector(q) || {}).textContent || '').join(' | ');
    return stops.filter(s => !pub.has(s) && !own.has(s) && new RegExp('\\b' + JJ.STOP[s].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(text)).map(s => { const nm = JJ.STOP[s].name, i = text.indexOf(nm); return nm + ' «' + text.slice(Math.max(0, i - 70), i + nm.length + 20).replace(/\s+/g, ' ') + '»'; }); }, stops);
  async function pass() {
    for (const p of tabs) await collect(p);
    // rival stops named on a gang screen
    const T = await truth(); for (const p of tabs) { const k = await p.evaluate(() => { const F = __jj.full(); return F && F.secret && F.secret.mine ? F.secret.k : null; }).catch(() => null); if (k == null || !T[1 - k]) continue; const n = await named(p, T[1 - k]).catch(() => []); namedLooks++; if (n.length) { peeks++; if (peeks < 4) console.log('NAMED', NAMES[p.__i], n.join(', ')); } }
  }
  const over = () => A.evaluate(() => __jj.S.game && __jj.S.game.phase === 'over');
  const t0 = Date.now(), slot = () => A.evaluate(() => __jj.S.game.slot); let reloaded = false, shot = false;
  for (const p of tabs) await kit.play(p);
  const moves = kit.moving(A, LIMIT); while (await moves() && !(await over())) {
    await pass(); await sleep(120);
    if (process.env.SHOTS && !shot && await slot() >= +(process.env.SHOT_AT || 3)) { shot = true; // the three screens at the same moment (for the lead)
      for (const p of tabs) { await p.bringToFront(); await p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); __jj.refresh(); }); await sleep(600); await p.screenshot({ path: `${process.env.SHOTS}/online-${process.env.VIEW ? process.env.VIEW + "-" : ""}${tag}-${['gang1-jesse', 'gang2-youngers', 'posse'][p.__i]}.png` }); }
    }
    if (cfg.reload && !reloaded && await slot() >= 3) { reloaded = true;
      await B.bringToFront(); const slot0 = await B.evaluate(() => __jj.S.game.slot); await collect(B); await B.reload(); await sleep(800);
      const cont = await B.waitForSelector('#gsContinue .btn.go', { timeout: 15000 }).then(() => true).catch(() => false);
      ok(cont, `${tag}: Ben's device reloaded in round ${slot0} and the room is on its Continue list`);
      if (cont) { await B.click('#gsContinue .btn.go'); await B.waitForFunction(() => !document.querySelector('#game').classList.contains('hidden') && __jj.S.game, null, { timeout: 30000 }).catch(() => {}); }
      ok(await B.evaluate(() => !!(__jj.S.game && __jj.full() && __jj.full().secret.k === 1)).catch(() => false), `${tag}: Ben is back with the Younger gang's secret from his own device`);
      await kit.play(B);
    }
  }
  if (!(await over())) { const d = await doc(); console.log('STUCK', JSON.stringify({ wlog: (d.wlog || []).slice(-8), writer: d.writer, tok: d.tok, turn: d.game.turn, half: d.game.half, slot: d.game.slot, ph: d.game.phase, hid: d.game.hid, hc: d.game.hc })); for (const p of tabs) console.log('STUCK', NAMES[p.__i], JSON.stringify(await p.evaluate(() => ({ can: __jj.canAct(), full: !!__jj.full(), busy: __jj.R.busy(), drawErr: __jj.R._debug.err(), step: __jj.R._debug.step(), ev: __jj.S.game.fx.ev.slice(-3), me: __jj.me(), acting: __jj.S.acting, ws: __jj.S.wsStage, err: __jj.S.splitErr, turn: __jj.S.game.turn, seq: __jj.S.game.fx.seq, docTok: __jj.S.doc.tok, rev: __jj.S.doc.rev, roomRev: __jj.S.room.doc.rev, paused: __jj.S.paused || !!__jj.S.doc.paused, view: __jj.view(), loc: __jj.S.game.players.map(p => p.cid + ':' + p.side + ':' + p.pieces.join('')).join(' '), half: __jj.S.game.half, path: __jj.full() && __jj.full().secret.path.length, commits: __jj.S.game.commits.length, inbox: Object.keys(localStorage).filter(k => /jj:gx/.test(k)).map(k => localStorage.getItem(k).slice(0, 300)) })))); }
  ok(await over(), `${tag}: the chase reached its end in ${Math.round((Date.now() - t0) / 1000)} s (${await A.evaluate(() => __jj.S.game.reason)})`);
  for (const p of tabs) await collect(p);
  ok(!leaks && seenW.size > 20, `${tag}: the room never held a secret in the clear (${seenW.size} writes)`);
  ok(gxSeen > 3 && !gxBad, `${tag}: ${gxSeen} hand-overs between the gangs opened only on the Younger gang's device and held only what becomes public`);
  ok(!screenBad && checks > 50, `${tag}: no screen drew or held a rival rider, and the posse drew no rider or safehouse (${checks} looks)`);
  ok(!peeks && (cfg.bot || namedLooks > 10), `${tag}: no gang screen named a rival rider's stop (${namedLooks} looks)`);
  ok(!badWrites && seenW.size > 20, `${tag}: only the token holder wrote the game (${seenW.size} writes)`);
  for (const p of tabs) ok((orders[p.__i] || 0) > 0, `${tag}: ${NAMES[p.__i]} gave ${orders[p.__i] || 0} orders on their own device`);
  const finals = [];
  for (const p of tabs) {
    await p.bringToFront();
    const v = await p.waitForFunction(() => { if (__jj.R.busy()) __jj.R.skip(true); return !!document.querySelector('#overlayRoot .tierBadge'); }, null, { timeout: (await over()) ? 40000 : 1000, polling: 500 }).then(() => p.evaluate(() => document.querySelector('#overlayRoot .sheet').textContent)).catch(() => '');
    ok(/checked: every ride was honest/.test(v), `${tag}: ${NAMES[p.__i]} sees the result and the checked seals`);
    finals.push(await p.evaluate(() => { const g = JSON.parse(JSON.stringify(__jj.S.game)); delete g.secret; return JSON.stringify(g); }));
  }
  ok(finals.every(f => f === finals[0]), `${tag}: every device ends on the identical final state`);
  ok(!errs.length, `${tag}: no page errors ${errs.slice(0, 3).join(' | ')}`);
  await browser.close();
}
(async () => {
  const plan = { three: {}, bot: { bot: true }, reload: { reload: true } };
  const list = which === 'all' ? ['reload', 'bot'] : [which];
  await Promise.all(list.map(w => run(plan[w], w)));
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
