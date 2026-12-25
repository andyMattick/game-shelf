// Kill-and-reopen test for every game on the shelf (except Wanderdisc, and Legions of Rome and Iron Fronts while they are reworked), on a phone (390x664, touch).
// For each game:
//   1. start a local game (vs bots, or solo), play a few moves (the bots' own moves for your seat) or ~15 s of real time
//   2. kill the page with no unload event of any kind (pagehide, visibilitychange, beforeunload, unload and blur are
//      swallowed, the storage is snapshotted, the context is closed), the way a phone kills a tab
//   3. reopen in a new context with that storage: Continue shows, and Continue brings back the game as it was saved
//      (turn games: exactly the state at the kill; real-time games: within ~10 s of it)
//   4. damage the newest save: Continue still shows, the "your newest save was damaged" note shows, and Continue
//      restores the newest backup
// Run (it serves game-shelf/ itself):
//   NODE_PATH=$(npm root -g) node game-shelf/tools/test-autosave-all.mjs [game-id ...]
// Writes PASS/FAIL per game, and phone screenshots of the ✓ Saved pill and the storage warning to
// /tmp/autosave-shots (or $SHOTS) with --shots.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = path.dirname(fileURLToPath(import.meta.url)), SHELF = path.resolve(HERE, '..'), REPO = path.resolve(SHELF, '..');
const ADAPTERS = path.join(REPO, 'pipeline', 'adapters');
const OUT = process.env.SHOTS || '/tmp/autosave-shots';
const PHONE = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the games ----------
// ui: the game's test handle; state: in-page expression for the live game; saved: the same from a save's payload;
// adapter: pipeline/adapters/<name>.api.js (gives a legal move for your seat); start: how a player starts vs bots
const click = sel => async p => { await p.waitForSelector(sel, { state: 'attached', timeout: 20000 }); await p.evaluate(s => document.querySelector(s).click(), sel); };
const TURN = (id, prefix, ui, adapter, start, more) => Object.assign({ id, prefix, kind: 'turn', ui, adapter, start: start || click('#startBots'),
  state: `window.${ui}.S.game`, saved: 'p.game' }, more || {});
const GAMES = [
  TURN('breach-line', 'bl', '__bl', 'breach-line', click('#startDef')),
  TURN('end-of-track', 'et', '__et', 'end-of-track'),
  TURN('iron-veil', 'iv', '__iv', 'iron-veil'),
  TURN('jesse-james', 'jj', '__jj', 'jesse-james'),
  TURN('last-fleet', 'lf', '__lf', 'last-fleet'),
  TURN('last-stand', 'ls', '__ls', 'last-stand'),
  // State of the Onion: a React screen; its handle is window.__soo.game()
  { id: 'state-of-the-onion', prefix: 'so', kind: 'turn', start: async p => { await p.fill('#sooName', 'Tester'); await p.locator('button:has-text("Deal Hands")').first().tap(); }, state: '(g => g && Object.assign({}, g, { cardPlayStartedAt: 0 }))(window.__soo.game())', saved: 'Object.assign({}, p.game, { cardPlayStartedAt: 0 })', wait: 15000 }, // the turn clock restarts on Continue, by design
  // Legions of Rome and Iron Fronts are left out for now (Dec 12, 2026): they are being reworked; their autosave comes after
  TURN('midnight-manor', 'mm', '__mm', 'midnight-manor'),
  TURN('rebels-redcoats', 'rc', '__rc', 'rebels-redcoats', click('#startBtn')),
  TURN('rust-runners', 'rr', '__rr', 'rust-runners'),
  TURN('signal-noise', 'sn', '__sn', 'ai-game'),
  TURN('silent-deep', 'sd', '__sdTest', 'silent-deep', null, { state: 'window.__sd.game' }),
  TURN('sky-aces', 'sa', '__sa', 'sky-aces'),
  TURN('spirit-76', 'sv', '__sv', 'spirit-76', click('#startBtn')),
  TURN('strata-strike', 'ss', '__ss', 'chopper-game'),
  // Outlaw Trail: a run is turn by turn on the trail map and real time (saved every 3 s) inside heists and getaways
  { id: 'outlaw-trail', prefix: 'ot', kind: 'turn + real-time scenes', ui: '__ot', start: click('#startBtn'), state: 'window.__ot.S.st', saved: 'p.st', wait: 15000 },
  // real-time games
  { id: 'lanternmoor', prefix: 'lm', kind: 'real-time', start: lmStart, live: lmLive, savedOwn: lmSaved, play: lmPlay, afterContinue: lmAfter, wait: 15000 },
  { id: 'castle-siege', prefix: 'cs', kind: 'real-time', start: csStart, live: csLive, savedOwn: csSaved, afterContinue: csAfter, wait: 15000 },
  // Stick Pilot: saved after every flight and hangar choice (a flight in the air is not saved, by design). The
  // fare board is left out: an empty one is drawn afresh on opening the hangar
  { id: 'stick-pilot', prefix: 'sp', kind: 'turn', start: async p => { await p.evaluate(() => { StickPilot.state = { exam: 3, flights: 9, fares: 9, level: 3, cash: 3000 }; StickPilot.hangar(); }); await p.click('[data-tab=shop]'); await p.locator('[data-in]:not([disabled])').first().click(); }, state: 'Object.assign({}, window.StickPilot.state, { jobs: 0 })', saved: 'Object.assign({}, p.s, { jobs: 0 })', wait: 15000 },
  { id: 'pinwheel', prefix: 'pw', kind: 'real-time', cont: '#t-continue', init: pwInit, start: pwStart, live: pwLive, savedOwn: pwSaved, afterContinue: pwAfter, wait: 15000 }
];

// ----- Lanternmoor: ride around; the progress lives in its own slots (lanternmoor.save2), the card holds { slot }
async function lmStart(p) {
  await p.waitForFunction(() => window.G && G.mode === 'title' && document.getElementById('tN'), null, { timeout: 30000 });
  await p.evaluate(() => document.getElementById('tN').click()); await sleep(600);
  for (let i = 0; i < 6 && await p.evaluate(() => G.ui.isOpen()); i++) { await p.evaluate(() => G.ui.close()); await sleep(200); }
}
async function lmPlay(p) { await p.evaluate(() => { G.S.pts[G.S.city] = 4321 + Math.floor(Math.random() * 500); G.S.stats.kills = 7; }); } // gold earned while riding
function lmLive(p) { return p.evaluate(() => ({ mode: G.mode, gold: G.S && G.S.pts[G.S.city], kills: G.S && G.S.stats.kills })); }
function lmSaved(st) { const o = JSON.parse(st('lanternmoor.save2') || 'null'); const s = o && o.slots[o.last || 0]; return s && { gold: s.pts[s.city], kills: s.stats.kills, at: s.savedAt }; }
async function lmAfter(p) { await sleep(800); for (let i = 0; i < 6 && await p.evaluate(() => G.ui.isOpen()); i++) { await p.evaluate(() => G.ui.close()); await sleep(200); } return lmLive(p); }
// ----- Castle Siege: a Defend battle; its own save (castleSiege.save) autosaves the battle every 10 s
async function csStart(p) {
  await p.waitForFunction(() => typeof activeGame !== 'undefined' && activeGame && activeGame.ph === 'menu', null, { timeout: 60000 });
  const close = async () => { if (await p.locator('.cs2cards button:has-text("Close")').count()) await p.locator('.cs2cards button:has-text("Close")').first().tap(); };
  await close();
  for (const s of ['[data-m="def"]', '[data-c="1"]', '#csGo']) { await p.locator(s).first().tap(); await sleep(450); }
  await p.waitForFunction(() => activeGame.ph === 'build', null, { timeout: 30000 }); await sleep(800);
  await p.locator('#csFight').first().tap();
  await p.waitForFunction(() => activeGame.ph === 'battle', null, { timeout: 30000 });
}
function csLive(p) { return p.evaluate(() => ({ ph: activeGame.ph, t: activeGame.sim ? +activeGame.sim.st.t.toFixed(2) : null, castle: activeGame.sim && activeGame.sim.st.cs.name })); }
function csSaved(st) { const o = JSON.parse(st('castleSiege.save') || 'null'); const r = o && o.cs2 && o.cs2.resume; return r && { t: +r.snap.st.t.toFixed(2), castle: r.snap.st.cs.name }; }
async function csAfter(p) { await p.waitForFunction(() => typeof activeGame !== 'undefined' && activeGame && activeGame.ph === 'battle', null, { timeout: 30000 }); return csLive(p); }
// ----- Pinwheel: its own autosave and backups (src/platform.js); the card holds { slot: 'auto' }
function pwInit() { if (!sessionStorage.getItem('pw-test')) { sessionStorage.setItem('pw-test', '1'); localStorage.setItem('pinwheel_settings_v1', JSON.stringify({ muted: true, tutorialDone: true })); } }
async function pwCloseModals(p) { for (let i = 0; i < 8 && await p.evaluate(() => { const m = document.getElementById('modal'); return m && !m.classList.contains('hidden'); }); i++) { await p.evaluate(() => { const c = document.getElementById('modalcard'); const b = c.querySelector('#m-ok, #m-go, #m-close, button.big') || c.querySelector('button'); if (b) b.click(); }); await sleep(250); } }
async function pwStart(p) {
  await p.waitForSelector('#t-new', { timeout: 30000 }); await p.evaluate(() => document.getElementById('t-new').click()); await sleep(1500);
  await pwCloseModals(p);
  for (let i = 0; i < 20 && !(await p.evaluate(() => !!(window.__pinwheel && window.__pinwheel.sim))); i++) { await p.evaluate(() => { const b = document.querySelector('#modalcard button, .map-card button, [data-map] , .campaign button'); if (b) b.click(); }); await sleep(500); await pwCloseModals(p); }
}
function pwLive(p) { return p.evaluate(() => { const s = window.__pinwheel && window.__pinwheel.sim; return s ? { day: s.day, time: +s.time.toFixed(3), objects: s.objects.length } : null; }); }
function pwSaved(st) { const o = JSON.parse(st('pinwheel_save_v1') || 'null'); return o && { day: o.day, time: +(+o.time).toFixed(3), objects: (o.objects || []).length }; }
async function pwAfter(p) { await sleep(1500); await pwCloseModals(p); await p.waitForFunction(() => window.__pinwheel && window.__pinwheel.sim, null, { timeout: 20000 }); return pwLive(p); }

// ---------- a static server for game-shelf/ ----------
function serve(dir) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]); let f = path.join(dir, u);
    if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
    if (u.endsWith('/')) f = path.join(f, 'index.html');
    fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(b); });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// ---------- helpers ----------
const SWALLOW = () => { for (const [t, ev] of [[window, 'pagehide'], [document, 'visibilitychange'], [window, 'beforeunload'], [window, 'unload'], [window, 'blur']]) t.addEventListener(ev, e => e.stopImmediatePropagation(), true); };
async function kill(ctx, page) { await page.evaluate(SWALLOW); const snap = await ctx.storageState(); await ctx.close(); return snap; }
const storeOf = (snap, origin) => { const o = snap.origins.find(x => x.origin === origin); const m = new Map((o ? o.localStorage : []).map(x => [x.name, x.value])); return k => (m.has(k) ? m.get(k) : null); };
function editStore(snap, origin, fn) { const s = JSON.parse(JSON.stringify(snap)); const o = s.origins.find(x => x.origin === origin); fn(o.localStorage); return s; }
async function fpLive(page, g) { return page.evaluate(expr => { const g = eval(expr); return g ? JSON.stringify(g) : null; }, g.state); }
const fpSaved = (g, saveJson) => { const s = JSON.parse(saveJson); const p = s && s.payload; const v = p && new Function('p', 'return ' + g.saved)(p); return v ? JSON.stringify(v) : null; };
// a short, readable fingerprint of a game state, for the report
const brief = j => { if (!j) return 'none'; const g = JSON.parse(j); const k = ['v', 'seq', 'round', 'turn', 'phase', 'step', 'day', 'jobsDone', 'cash']; return k.filter(x => g[x] != null && typeof g[x] !== 'object').map(x => x + '=' + g[x]).join(' ') || ('len ' + j.length); };

async function newPage(browser, URL, snap, g, errs) {
  const ctx = await browser.newContext(Object.assign(snap ? { storageState: snap } : {}, PHONE));
  if (g.init) await ctx.addInitScript(g.init);
  await ctx.addInitScript(() => { try { localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Tester', pet: 'dog' })); } catch (e) { /* blocked */ } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await sleep(1500);
  return { ctx, page };
}
// your seat's move, chosen by the game's own bot, sent through the game's screen code so it saves like a tap would
async function botMovesForMe(page, g, n) {
  const src = fs.readFileSync(path.join(ADAPTERS, g.adapter + '.api.js'), 'utf8');
  await page.addScriptTag({ content: src });
  let made = 0;
  for (let i = 0; i < n; i++) {
    const r = await page.evaluate(({ ui, expr }) => {
      try {
        const A = window.GAME_API, U = window[ui], st = eval(expr); if (!A || !U || !st) return 'no api';
        const pid = A.actor(st); const pl = st.players && st.players[pid];
        if (pid == null || pid < 0 || !pl || pl.bot) return 'bot turn';
        const a = A.botAction(st, pid); if (!a) return 'no move';
        U.commit(pid, a); return 'moved';
      } catch (e) { return 'err ' + e.message; }
    }, { ui: g.ui, expr: g.state });
    if (r === 'moved') made++;
    await sleep(r === 'moved' ? 1200 : 2500);
  }
  return made;
}

// tap Continue and watch the game for 2 s: the restored game must match the save before the bots carry on from it
async function continueMatches(page, g, want) {
  return page.evaluate(({ expr, want }) => new Promise(res => {
    const read = () => { try { const x = eval(expr); return x ? JSON.stringify(x) : null; } catch (e) { return null; } };
    const seen = [];
    document.querySelector('#gsContinue .gs-row .go').click();
    const t0 = performance.now();
    (function poll() { const f = read(); if (f && seen[seen.length - 1] !== f) seen.push(f); if (f === want) return res({ ok: true, first: f }); if (performance.now() - t0 > 2000) { const d = (a, b, at) => { if (JSON.stringify(a) === JSON.stringify(b)) return null; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at + ': ' + JSON.stringify(a).slice(0, 60) + ' vs ' + JSON.stringify(b).slice(0, 60); for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const r = d(a[k], b[k], at + '.' + k); if (r) return r; } return at + ' (key order)'; }; return res({ ok: false, first: seen[0] || null, diff: seen[0] ? d(JSON.parse(seen[0]), JSON.parse(want), 'game') : 'no game' }); } setTimeout(poll, 10); })();
  }), { expr: g.state, want });
}

// ---------- one game ----------
async function testGame(browser, base, g) {
  const URL = `${base}/games/${g.id}/index.html`, origin = base, errs = [], res = { id: g.id, kind: g.kind, steps: [] };
  const step = (ok, msg) => { res.steps.push((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) res.fail = true; };
  let ctx, page;
  try {
    ({ ctx, page } = await newPage(browser, URL, null, g, errs));
    await g.start(page); await sleep(1500);
    if (g.ui) await page.evaluate(ui => { const U = window[ui]; try { if (U && U.endTour) U.endTour(); } catch (e) { /* no tour */ } }, g.ui);
    // play: a few of your moves (turn games), or ~15 s of real time
    if (g.adapter) { const n = await botMovesForMe(page, g, 4); res.moves = n; }
    if (g.play) await g.play(page);
    await sleep(g.wait || 4000);
    // kill with no unload events
    const before = g.live ? await g.live(page) : await fpLive(page, g);
    const killedAt = Date.now();
    const snap = await kill(ctx, page);
    const st = storeOf(snap, origin), main = st('arcade:save:' + g.prefix);
    step(!!(main && JSON.parse(main).payload), 'a save was there when the page died' + (main ? ' (' + Math.round(main.length / 1024) + ' KB, saved ' + ((killedAt - JSON.parse(main).at) / 1000).toFixed(1) + ' s before)' : ''));
    let savedFp;
    if (g.savedOwn) {
      const own = g.savedOwn(st); res.saved = own; res.live = before;
      if (g.id === 'lanternmoor') step(own && own.gold === before.gold && own.kills === before.kills && killedAt - own.at < 12500, `its own save has the gold earned while riding (${own && own.gold} of ${before.gold}), saved ${own ? ((killedAt - own.at) / 1000).toFixed(1) : '?'} s before the kill`);
      if (g.id === 'castle-siege') step(own && before.t - own.t <= 11 && own.castle === before.castle, `its own save has the battle at ${own && own.t} s of ${before.t} s played`);
      if (g.id === 'pinwheel') step(own && own.day === before.day && own.objects === before.objects, `its own save has day ${own && own.day}, ${own && own.objects} objects (live: day ${before.day})`);
    } else {
      savedFp = fpSaved(g, main);
      step(savedFp === before, `the save holds the game exactly as it was at the kill (${brief(savedFp)} | live ${brief(before)})`);
    }
    // reopen: Continue
    ({ ctx, page } = await newPage(browser, URL, snap, g, errs));
    // Pinwheel shows its own big Continue button (from its own autosave and backups) in place of the kit's card
    const CONT = g.cont || '#gsContinue .gs-row .go';
    const card = await page.waitForSelector(CONT, { state: 'visible', timeout: 20000 }).then(() => true, () => false);
    step(card, 'reopened: ' + (g.cont ? 'the game\'s own Continue button' : 'the Continue card') + ' shows');
    if (card) {
      if (!g.afterContinue) {
        const m = await continueMatches(page, g, savedFp);
        step(m.ok, `Continue restores the saved game exactly (${brief(m.first)})` + (m.diff ? ' first difference: ' + m.diff : ''));
      } else {
        await page.locator(CONT).first().tap(); await sleep(2500);
        const after = await g.afterContinue(page); res.after = after;
        if (g.id === 'lanternmoor') step(after.mode === 'play' && after.gold === res.saved.gold, `Continue: riding again with ${after.gold} gold`);
        if (g.id === 'castle-siege') step(after.ph === 'battle' && after.t >= res.saved.t - 0.01 && after.t - res.saved.t < 5 && after.castle === res.saved.castle, `Continue: back in the battle at ${after.castle}, ${after.t} s`);
        if (g.id === 'pinwheel') step(after && after.day === res.saved.day && after.objects === res.saved.objects, `Continue: day ${after && after.day}, ${after && after.objects} objects`);
      }
    }
    // the backup fallback: play on so a backup is rotated in, then damage the newest save
    let bak0 = await page.evaluate(p => localStorage.getItem('arcade:savebak:' + p + ':0'), g.prefix);
    if (!bak0 && g.kind === 'real-time') { await sleep(11000); bak0 = await page.evaluate(p => localStorage.getItem('arcade:savebak:' + p + ':0'), g.prefix); }
    if (!bak0) { // only one save so far (nothing moved since): save the same game again, which rotates the first one in
      await page.evaluate(p => { const s = JSON.parse(localStorage.getItem('arcade:save:' + p)); GameSave.saveLocal(s.payload, s.info); GameSave.flush(); }, g.prefix);
      bak0 = await page.evaluate(p => localStorage.getItem('arcade:savebak:' + p + ':0'), g.prefix);
      res.forcedBackup = true;
    }
    step(!!bak0, 'a backup sits beside the save' + (res.forcedBackup ? ' (after a second save)' : ''));
    const snap2 = await kill(ctx, page);
    const damaged = editStore(snap2, origin, ls => { const e = ls.find(x => x.name === 'arcade:save:' + g.prefix); if (e) e.value = e.value.slice(0, Math.floor(e.value.length / 2)); });
    ({ ctx, page } = await newPage(browser, URL, damaged, g, errs));
    const card2 = await page.waitForSelector(CONT, { state: 'visible', timeout: 20000 }).then(() => true, () => false);
    const noteTxt = await page.evaluate(() => { const n = document.querySelector('.gs-note'); return n ? n.textContent : ''; });
    // Castle Siege writes its card again from its own save (castleSiege.save) as soon as its menu opens, so a damaged
    // card is mended before anything reads it: no note, and nothing lost
    if (g.id === 'pinwheel') step(card2, 'damaged card: the game\'s own Continue (its own save and backups) still shows');
    else if (g.id === 'castle-siege') step(card2, 'damaged card: the game writes it again from its own save at once (no note needed)');
    else step(card2 && /newest save was damaged, so we loaded the one from/.test(noteTxt), 'damaged save: Continue still shows, with the note "' + noteTxt.replace('✕', '').trim() + '"');
    if (card2) {
      const b = JSON.parse(bak0);
      if (g.afterContinue) { await page.locator(CONT).first().tap(); await sleep(2500); const after = await g.afterContinue(page); step(!!after && (after.mode === 'play' || after.ph === 'battle' || after.day != null), 'Continue from the backup plays on'); }
      else { const want = JSON.stringify(new Function('p', 'return ' + g.saved)(b.payload)), m = await continueMatches(page, g, want); step(m.ok, `Continue restores the backup exactly (${brief(m.first)})` + (m.diff ? ' first difference: ' + m.diff : '')); }
    }
    await ctx.close(); ctx = null;
  } catch (e) { step(false, 'error: ' + e.message.split('\n')[0]); }
  if (ctx) await ctx.close().catch(() => {});
  const bad = errs.filter(e => !/ResizeObserver|AudioContext|play\(\) request/i.test(e));
  if (bad.length) res.steps.push('note page errors: ' + [...new Set(bad)].slice(0, 3).join(' | '));
  res.result = res.fail ? 'FAIL' : 'PASS';
  return res;
}

// ---------- screenshots of the tick and the warning ----------
async function shots(browser, base) {
  fs.mkdirSync(OUT, { recursive: true });
  const out = [];
  for (const id of ['iron-veil', 'signal-noise', 'lanternmoor']) {
    const g = GAMES.find(x => x.id === id), errs = [];
    const { ctx, page } = await newPage(browser, `${base}/games/${id}/index.html`, null, g, errs);
    await g.start(page); await sleep(2000);
    if (g.ui) await page.evaluate(ui => { try { window[ui].endTour(); } catch (e) { /* none */ } }, g.ui);
    // wait for the next write, then catch the pill while it is on
    await page.evaluate(p => { GameSave.saveLocal(JSON.parse(localStorage.getItem('arcade:save:' + p) || '{"payload":{"x":1}}').payload || { x: 1 }, {}); }, g.prefix);
    await sleep(9000);
    if (id === 'lanternmoor') await page.evaluate(() => { G.save(true); });
    else await page.evaluate(p => { const s = JSON.parse(localStorage.getItem('arcade:save:' + p)); GameSave.saveLocal(s.payload, s.info); GameSave.flush(); }, g.prefix);
    await sleep(250);
    const f = path.join(OUT, `tick-${id}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push(f);
    await ctx.close();
  }
  // storage that refuses every write (a private tab with no room)
  {
    const g = GAMES.find(x => x.id === 'iron-veil'), errs = [];
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(() => { const q = () => { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }; Storage.prototype.setItem = q; });
    const page = await ctx.newPage(); await page.goto(`${base}/games/iron-veil/index.html`); await sleep(1500);
    await g.start(page); await sleep(2500);
    try { await page.evaluate(() => window.__iv.endTour()); } catch (e) { /* none */ }
    // the first write after the start (setting up the army is not saved yet): tap Fill the rest, as a player would
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /fill the rest/i.test(x.textContent)); if (b) b.click(); GameSave.saveLocal({ x: 1 }, {}); GameSave.flush(); });
    await sleep(600);
    const n = await page.evaluate(() => document.querySelectorAll('.gs-note.warn').length);
    const f = path.join(OUT, 'warning-iron-veil.jpg'); await page.screenshot({ path: f, type: 'jpeg', quality: 80 }); out.push(f + ' (warnings: ' + n + ')');
    await ctx.close();
  }
  return out;
}

// ---------- run ----------
const args = process.argv.slice(2), wantShots = args.includes('--shots'), only = args.filter(a => !a.startsWith('--'));
const srv = await serve(SHELF), base = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const results = [];
try {
  for (const g of GAMES.filter(x => !only.length || only.includes(x.id))) {
    const t0 = Date.now(); const r = await testGame(browser, base, g); r.secs = Math.round((Date.now() - t0) / 1000);
    results.push(r);
    console.log(`${r.result}  ${g.id} (${g.kind}${r.moves != null ? ', ' + r.moves + ' moves' : ''}, ${r.secs} s)`); r.steps.forEach(s => console.log('      ' + s));
  }
  if (wantShots) (await shots(browser, base)).forEach(f => console.log('shot ' + f));
} finally { await browser.close(); srv.close(); }
console.log('\n' + results.map(r => `${r.result}  ${r.id}`).join('\n'));
console.log(`${results.filter(r => r.result === 'PASS').length} of ${results.length} games PASS`);
process.exit(results.some(r => r.result === 'FAIL') ? 1 : 0);
