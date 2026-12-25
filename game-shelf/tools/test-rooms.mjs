// Closing online rooms from the shelf. Serves game-shelf/ itself with a pretend room server on this computer: nothing goes online.
//   NODE_PATH=$(npm root -g) node game-shelf/tools/test-rooms.mjs     SHOTS=dir for pictures
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const SHELF = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rooms = {}, HOUR = 36e5;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
let busyOnce = null;
const waiting = () => Object.entries(rooms).filter(([, d]) => d.status === 'lobby' && d.open);
const rpc = {
  arcade_room_get: b => rooms[b.p_key] || null,
  arcade_room_list: () => waiting().map(([key, d]) => ({ key, host: null, seats: d.seats.map(s => ({ name: s.name, bot: !!s.bot })), at: new Date(d.at).toISOString() })),
  arcade_room_put: b => {
    const d = rooms[b.p_key];
    if (busyOnce === b.p_key) { busyOnce = null; d.rev++; }
    if ((d ? d.rev : 0) !== b.p_expect) return false;
    rooms[b.p_key] = b.p_doc; return true;
  }
};
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), m = /\/rest\/v1\/rpc\/(\w+)$/.exec(u);
  if (m) {
    let s = ''; req.on('data', c => { s += c; });
    req.on('end', () => { const f = rpc[m[1]]; res.writeHead(f ? 200 : 404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(f ? f(JSON.parse(s)) : [])); });
    return;
  }
  let f = path.join(SHELF, u); if (u.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => {
    if (e || !f.startsWith(SHELF)) { res.writeHead(404); return res.end(); }
    if (/config\.js$/.test(u)) b = String(b).replace(/supabaseUrl: '[^']*'/, "supabaseUrl: '" + at + "'").replace(/supabaseAnonKey: '[^']*'/, "supabaseAnonKey: 'sb_test'");
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(b);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const at = 'http://127.0.0.1:' + srv.address().port + '/';
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t); };
const seat = (cid, name, bot) => ({ cid, name, bot });
const room = (host, seats, ago, o) => ({ rev: 5, host, seats, status: 'play', at: Date.now() - ago, waitOn: ['me'], game: { players: seats }, ...o });
const me = seat('me', 'Ann'), ben = seat('ben', 'Ben'), cy = seat('cy', 'Cy'), bot = seat('bot-1', 'Bolt', true);
const PRE = {}; globalThis.window = {}; (0, eval)(fs.readFileSync(path.join(SHELF, 'games.js'), 'utf8'));
window.ARCADE_GAMES.filter(g => !g.soon).slice(0, 5).forEach((g, i) => { PRE['abcde'[i]] = g.prefix; }); // five different games
const K = { A: PRE.a + ':AAAAA', B: PRE.b + ':BBBBB', C: PRE.c + ':CCCCC', D: PRE.d + ':DDDDD', E: PRE.e + ':EEEEE' }, key = id => id.replace(':', '-room-');
rooms[key(K.A)] = room('me', [me, ben, cy], HOUR);
rooms[key(K.B)] = room('ben', [ben, me], HOUR);
rooms[key(K.C)] = room('ben', [ben, me], 30 * HOUR);
rooms[key(K.D)] = room('me', [me, bot], HOUR);
rooms[key(K.E)] = room('me', [me, bot], HOUR);
const mineL = PRE.a + '-room-LLLLL', benL = PRE.a + '-room-MMMMM';
rooms[mineL] = room('me', [me], 1000, { status: 'lobby', open: true, game: null });
rooms[benL] = room('ben', [ben], 1000, { status: 'lobby', open: true, game: null });

const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
await ctx.route('**/*', r => (r.request().url().startsWith(at) ? r.continue() : r.abort()));
const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
const shot = async n => { if (process.env.SHOTS) { await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); } };
await p.goto(at);
await p.evaluate(ids => { localStorage.setItem('arcade:cid', 'me'); for (const id of ids) { const [k, code] = id.split(':'); localStorage.setItem('arcade:rooms:' + k, JSON.stringify([{ code, info: { label: 'Online game' }, at: Date.now() }])); } }, Object.values(K));
await p.reload(); await p.waitForTimeout(1500);
if (!await p.$('#manageRooms')) { console.log('FAIL there is no way to close a room'); process.exit(1); }
const R = id => '[data-room="' + id + '"]', text = id => p.textContent(R(id)), closed = k => rooms[k].status === 'closed', gone = id => p.waitForSelector(R(id), { state: 'detached' });

ok(await p.textContent('#manageRooms') === 'Your 5 online rooms', 'the shelf counts your online rooms');
await p.evaluate(() => document.querySelector('#resume').scrollIntoView()); await shot('1-list');
await p.click('#manageRooms'); await p.waitForSelector('#rmList [data-room]'); await shot('2-rooms');
ok(/With Ben and Cy/.test(await text(K.A)) && /Only you and bots/.test(await text(K.D)), 'each room says who is in it');
ok(!await p.$(R(K.B) + ' [data-shut]') && /Only the host/.test(await text(K.B)), "somebody else's busy room can't be closed, and says why");
ok(!!await p.$(R(K.C) + ' [data-shut]'), 'after a day with no moves anyone in it can close it');
await p.click(R(K.A) + ' [data-shut]'); ok(/ends for Ben and Cy too/.test(await text(K.A)) && !closed(key(K.A)), 'closing asks first and says who it ends for'); await shot('3-ask');
await p.click(R(K.A) + ' [data-no]'); ok(!closed(key(K.A)) && !!await p.$(R(K.A) + ' [data-shut]'), 'keep it: nothing happens');
busyOnce = key(K.A); await p.click(R(K.A) + ' [data-shut]'); await p.click(R(K.A) + ' [data-yes]'); await gone(K.A);
ok(closed(key(K.A)) && !rooms[key(K.A)].waitOn.length && rooms[key(K.A)].rev === 7, 'closed for everyone, even when somebody moved at that moment, and nobody is waited on');
await p.click(R(K.B) + ' [data-off]'); ok(/Ben will still wait/.test(await text(K.B)), 'taking it off your list says Ben still waits');
await p.click(R(K.B) + ' [data-yes]'); await gone(K.B); ok(rooms[key(K.B)].status === 'play', 'and leaves the room open');
rooms[key(K.C)].at = Date.now(); await p.click(R(K.C) + ' [data-shut]'); await p.click(R(K.C) + ' [data-yes]'); await p.waitForTimeout(500);
ok(!closed(key(K.C)), 'if the others have just started playing again it stays open');
await p.click('#rmAll'); await p.click('[data-yes]'); await gone(K.D);
ok(closed(key(K.D)) && closed(key(K.E)) && !closed(key(K.C)), 'close all closes just the ones you may close');
await p.click('[data-close]'); await p.reload(); await p.waitForTimeout(1500);
const t = await p.textContent('#resumeNotes'); ok(/CCCCC/.test(t) && !/AAAAA|BBBBB|DDDDD|EEEEE/.test(t), 'they stay gone after reopening the shelf');
await p.waitForSelector('#notes .x').catch(() => {});
ok((await p.$$('#notes .x')).length === 1 && (await p.$$('#notes .note')).length === 2, 'on Open games, only your own waiting room can be closed');
await p.evaluate(() => document.querySelector('#cork').scrollIntoView()); await shot('4-open');
await p.click('#notes .x'); await p.waitForTimeout(500); ok(closed(mineL) && !closed(benL), 'and it closes');
// the others hear about it while they play
await p.evaluate(() => { const g = window.ARCADE_GAMES[0]; location.hash = g.id; }); await p.reload(); await p.waitForSelector('#frame'); await p.waitForTimeout(1000);
rooms[key(K.C)].status = 'closed'; await p.waitForSelector('.toast:has-text("CCCCC")', { timeout: 20000 }).catch(() => {});
ok(!!await p.$('.toast:has-text("CCCCC")'), 'a player inside a game is told when their room is closed');
ok(!errs.length, 'no page errors ' + errs.join(' | '));
await browser.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
