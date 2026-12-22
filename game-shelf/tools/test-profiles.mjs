// Profiles on one device: each keeps its own saves in every game, and the first one's storage never changes.
// Serves game-shelf/ itself, with online play switched off (nothing leaves this computer).
//   NODE_PATH=$(npm root -g) node game-shelf/tools/test-profiles.mjs [shelf|games|game-id ...]     ONLY=0/3 for a third of the games
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const SHELF = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]); let f = path.join(SHELF, u); if (u.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e || !f.startsWith(SHELF)) { res.writeHead(404); return res.end(); }
    if (u === '/config.js') b = String(b).replace(/supabaseUrl: '[^']*'/, "supabaseUrl: ''").replace(/supabaseAnonKey: '[^']*'/, "supabaseAnonKey: ''");
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(b); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${srv.address().port}/`;
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t); };
const browser = await chromium.launch(), PHONE = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true };
const local = r => (r.request().url().startsWith(at) ? r.continue() : r.abort());
// what is really in the browser's storage, whatever the page's localStorage shows
const really = p => p.evaluate(() => { const f = document.createElement('iframe'); f.src = 'about:blank'; document.body.appendChild(f); const s = f.contentWindow.localStorage, o = {}; for (let i = 0; i < s.length; i++) o[s.key(i)] = s.getItem(s.key(i)); f.remove(); return o; });
// tap something that switches profiles, and wait for the new page to be up
const swap = async (p, tap) => { await p.evaluate(() => { window.__old = 1; }); await tap(); await p.waitForFunction(() => !window.__old && document.readyState === 'complete' && document.querySelector('#meName').textContent, null, { timeout: 15000 }); };
const save = (n, label) => JSON.stringify({ v: 1, at: Date.now(), info: { label }, payload: { n } });

if (!args.length || args.includes('shelf')) {
  const ctx = await browser.newContext(PHONE); await ctx.route('**/*', local);
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(at); await p.evaluate(s => { localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Ann', pet: 'dog' })); localStorage.setItem('arcade:save:jj', s); localStorage.setItem('arcade:cid', 'annscid1'); localStorage.setItem('jj:set', '1'); }, save(1, 'Ann game'));
  await p.reload(); const before = await really(p);
  ok(!(await p.$('.overlay')), 'one profile: nobody is asked who is playing');
  await p.click('#me'); ok(await p.$('#pAdd'), 'the You sheet offers Add a profile');
  if (await p.$('#pAdd')) {
    await p.click('#pAdd'); await p.fill('#pName', 'Ben'); await swap(p, () => p.click('#pGo'));
    ok(await p.textContent('#meName') === 'Ben', 'adding a profile switches to it');
    ok(await p.$eval('#resume', e => e.hidden), "the new profile doesn't see the first one's saved games");
    ok(!(await p.$('.overlay')), 'after switching nobody is asked again');
    await p.evaluate(s => { localStorage.setItem('arcade:save:if', s); localStorage['if:tip'] = 'seen'; }, save(2, 'Ben game'));
    ok(await p.evaluate(() => localStorage.getItem('jj:set') === null && localStorage['if:tip'] === 'seen' && 'if:tip' in localStorage && Object.keys(localStorage).includes('if:tip') && localStorage.length === Object.keys(localStorage).length), 'the storage a profile sees behaves like the real one, with only its own keys');
    const now = await really(p); ok(Object.keys(before).every(k => now[k] === before[k]), "the first profile's keys are untouched"); ok(now['arcade:save:if'] === undefined, "the new profile's save is not among the first one's");
    ok(await p.evaluate(() => GameAccount.myCid()) !== 'annscid1', 'each profile has its own player id for online seats');
    // closing and opening the shelf again
    const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message)); await q.goto(at);
    ok(/Who's playing/.test(await q.textContent('#overlayRoot')), 'opening the shelf with two profiles asks who is playing');
    if (process.env.SHOTS) await q.waitForTimeout(500), await q.screenshot({ path: process.env.SHOTS + '/who.png' });
    const row = n => `.overlay [data-use]:has-text("${n}")`;
    await swap(q, () => q.click(row('Ann')));
    ok(await q.textContent('#meName') === 'Ann' && /Ann game/.test(await q.textContent('#resumeNotes')) && !/Ben game/.test(await q.textContent('#resumeNotes')), 'picking Ann brings back only Ann\'s games');
    // the page still open as Ben stays Ben
    ok(await p.evaluate(() => { localStorage.setItem('x', 'ben'); return ArcadeProfiles.id !== 'main'; }) && await q.evaluate(() => localStorage.getItem('x')) === null, 'a page open as Ben keeps saving as Ben after another tab switches');
    // an alert for a room Ben sits in
    await p.evaluate(() => localStorage.setItem('arcade:rooms:jj', JSON.stringify([{ code: 'ABCD', at: Date.now(), info: {} }])));
    await q.goto(at + '?play=jesse-james&room=ABCD&join=1'); await q.waitForFunction(() => document.querySelector('#meName').textContent === 'Ben' && document.querySelector('#frame iframe'), null, { timeout: 8000 }).catch(() => {});
    ok(await q.textContent('#meName') === 'Ben' && !!(await q.$('#frame iframe')), "a link to Ben's room opens as Ben");
    await q.evaluate(() => { ArcadeProfiles.use('main'); }); await q.goto('about:blank'); await q.goto(at);
    ok(/^Ann$/.test(await q.textContent('#meName')), 'back to Ann');
    await q.evaluate(() => document.querySelectorAll('.overlay').forEach(x => x.remove())); await q.click('#me');
    if (process.env.SHOTS) await q.waitForTimeout(500), await q.screenshot({ path: process.env.SHOTS + '/you.png' });
    ok((await q.$$('[data-del]')).length === 1, "only the other profile can be deleted, not the one in use or the first");
    ok(await q.evaluate(() => { const id = ArcadeProfiles.list()[1].id; return ArcadeProfiles.remove('main') === false && ArcadeProfiles.list().length === 2 && !!id; }), 'the first profile can\'t be deleted');
    await q.click('[data-del]'); ok(/saved game/.test(await q.textContent('#peopleBox')) && await q.evaluate(() => ArcadeProfiles.list().length) === 2, 'deleting asks first and says what goes'); if (process.env.SHOTS) await q.waitForTimeout(500), await q.screenshot({ path: process.env.SHOTS + '/del.png' });
    await q.click('#pGone'); const left = await really(q);
    ok(!Object.keys(left).some(k => k.startsWith('p~')) && left['arcade:save:jj'] === before['arcade:save:jj'], "deleting removes that profile's keys and nothing else");
    ok(await q.evaluate(() => { let a = 0; while (ArcadeProfiles.add('N' + a)) a++; return ArcadeProfiles.list().length === ArcadeProfiles.max; }), 'stops at the most profiles allowed');
    // two profiles can't sign in to one account
    ok(await q.evaluate(async () => { const id = ArcadeProfiles.list()[1].id; localStorage.setItem('p~' + id + '~arcade:auth', JSON.stringify({ email: 'a@example.com' })); try { await GameAccount.signInPassword('A@example.com', 'xxxxxx'); return false; } catch (e) { return /already uses that account/.test(e.message); } }), 'two profiles can\'t share one sign-in');
  }
  ok(!errs.length, 'no page errors on the shelf ' + errs.join(' | ')); await ctx.close();
}

// every game: opened as a second profile (inside the shelf and on its own), nothing it stores lands in the first one's keys
globalThis.window = {}; (0, eval)(fs.readFileSync(path.join(SHELF, 'games.js'), 'utf8')); const all = window.ARCADE_GAMES.filter(g => !g.soon).map(g => g.id);
const [part, of] = (process.env.ONLY || '0/1').split('/').map(Number);
const ids = (args.filter(a => all.includes(a)).length ? args.filter(a => all.includes(a)) : args.length && !args.includes('games') ? [] : all).filter((x, i) => i % of === part);
for (const id of ids) {
  const ctx = await browser.newContext(PHONE); await ctx.route('**/*', local);
  await ctx.addInitScript(() => { const P = Storage.prototype, s = P.setItem; window.__raw = []; P.setItem = function (k, v) { let l = false; try { l = this !== sessionStorage; } catch (e) { /* ignore */ } if (l) (window.top.__raw || window.__raw).push(String(k)); return s.call(this, k, v); }; });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto(at + 'tools/'); // an empty page on the same site
    await p.evaluate(s => { localStorage.setItem('arcade:people', '["benben"]'); localStorage.setItem('arcade:who', 'benben'); localStorage.setItem('p~benben~arcade:profile', '{"name":"Ben","pet":"fox"}'); localStorage.setItem('arcade:profile', '{"name":"Ann","pet":"dog"}'); }, 0);
    await p.goto(at + '#' + id); await p.waitForSelector('#frame iframe', { timeout: 15000 });
    const fr = await (await p.$('#frame iframe')).contentFrame(); await fr.waitForLoadState('load'); await p.waitForTimeout(1200);
    const start = fr.locator('#startBots:visible,#startDef:visible,button:visible:has-text("Start"),button:visible:has-text("New game"),button:visible:has-text("Play")').first();
    let began = false; try { await start.click({ timeout: 2500 }); began = true; } catch (e) { /* its own start screen */ } await p.waitForTimeout(1500);
    const sees = await fr.evaluate(() => ({ id: window.ArcadeProfiles && ArcadeProfiles.id, name: JSON.parse(localStorage.getItem('arcade:profile') || '{}').name }));
    const raw = [...new Set(await p.evaluate(() => window.__raw))], stray = raw.filter(k => !/^p~benben~/.test(k) && !/^arcade:(results|publicRooms|people|who)$/.test(k));
    await p.goto(at + 'games/' + id + '/index.html'); await p.waitForTimeout(600); const own = await p.evaluate(() => window.ArcadeProfiles && ArcadeProfiles.id);
    ok(sees.id === 'benben' && sees.name === 'Ben' && own === 'benben' && !stray.length && !errs.length, `${id}: plays as Ben, ${raw.length} keys all Ben's${began ? '' : ' (start screen only)'}${stray.length ? ', STRAY ' + stray : ''}${errs.length ? ', errors ' + errs.slice(0, 2).join(' | ') : ''}`);
  } catch (e) { ok(false, id + ': ' + e.message.split('\n')[0]); }
  await ctx.close();
}
await browser.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
