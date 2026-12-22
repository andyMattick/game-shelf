// NODE_PATH=$(npm root -g) node tests/tell-phone.js: on a phone (393x672), each kind of choice says what it does to you.
// Against the static server on :8800 (LR_URL to change it). For each kind of choice, staged on a real first war:
// the effect has a number or a place in it, is on screen, not cut off, and its Why? is at least 44 px, on top, and answers
// one step at a time down to how you win. Also: your place is always on screen, and no tour starts by itself.
const { chromium } = require('playwright');
const path = require('path');
const URL = process.env.LR_URL || 'http://localhost:8800/legions-of-rome/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOT = n => path.join(process.env.SHOTS || path.join(__dirname, 'shots'), `tell-${n}.png`);
async function waitFor(p, fn, ms) { const t0 = Date.now(); for (;;) { if (await p.evaluate(fn)) return true; if (Date.now() - t0 > (ms || 60000)) return false; await sleep(150); } }
const mineNow = p => waitFor(p, () => { const L = window.__lr, st = L && L.S.game; return !!st && !L.R.busy() && !L.S.acting && !st.players[st.turn].bot; }, 90000);
const stage = (p, src) => p.evaluate(src => { const L = window.__lr, st = L.S.game; document.getElementById('overlayRoot').innerHTML = ''; L.S.offerOpen = false; L.S.sel = L.S.leader = null; const r = new Function('st', 'LR', 'me', 'L', src)(st, L.LR, L.S.viewer, L); st.v++; L.S.vCache = L.S.iCache = L.S.mCache = null; L.R.setState(null); L.onState(); return r; }, src);

// text: the element that says the effect; why: its Why? button (one of each, by index)
async function look(p, name, text, why, re) {
  await sleep(350);
  const r = await p.evaluate(([text, why]) => {
    const T = [...document.querySelectorAll(text)].filter(e => e.offsetWidth), W = [...document.querySelectorAll(why)].filter(e => e.offsetWidth); if (!T.length || !W.length) return { none: `${T.length} texts, ${W.length} whys` };
    const seen = T.filter(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === e || e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }).length;
    T[0].scrollIntoView({ block: 'center' }); const cut = [];
    for (const e of T) { const b = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth || b.left < -0.5 || b.right > innerWidth + 0.5) cut.push(e.textContent.slice(0, 40)); }
    const w = W[0]; w.scrollIntoView({ block: 'center' }); const b = w.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    const small = W.map(e => e.getBoundingClientRect()).filter(q => q.width < 43.5 || q.height < 43.5).length;
    return { txt: T.map(e => e.textContent.trim()), seen, cut, small, top: !!top && (top === w || w.contains(top)), x: b.left + b.width / 2, y: b.top + b.height / 2, chip: (() => { const c = document.querySelector('#vpBox').getBoundingClientRect(); return c.width > 0 && c.left >= 0 && c.right <= innerWidth; })() };
  }, [text, why]);
  await p.screenshot({ path: SHOT(name.replace(/\W+/g, '-')) });
  if (r.none) return ok(false, `${name}: missing (${r.none})`);
  ok(re.test(r.txt.join(' | ')), `${name}: says "${r.txt[0].slice(0, 110)}"`);
  ok(r.seen > 0 && !r.cut.length, `${name}: ${r.seen} of ${r.txt.length} on screen without scrolling, none cut off${r.cut.length ? ': ' + r.cut.join(' / ') : ''}`);
  ok(!r.small && r.top && r.chip, `${name}: Why? is at least 44 px and on top, your place is on screen${r.small ? ` (${r.small} small)` : ''}${r.top ? '' : ' (covered)'}${r.chip ? '' : ' (no place)'}`);
  await p.touchscreen.tap(r.x, r.y); await sleep(250);
  if (name === 'marching') { await p.screenshot({ path: SHOT('marching-why') }); }
  const end = await p.evaluate(() => { let l = [...document.querySelectorAll('.whySheet')].pop(); if (!l) return 'no sheet'; if (!l.querySelector('.whys')) { const e = l.querySelector('button.effL'); if (!e) return 'no lines'; e.click(); l = [...document.querySelectorAll('.whySheet')].pop(); } let n = 0; while (l.querySelector('#whyMore') && n++ < 12) l.querySelector('#whyMore').click(); return [...l.querySelectorAll('li')].map(x => x.textContent).join(' > '); });
  if (name === 'marching') await p.screenshot({ path: SHOT('marching-why-end') });
  ok(/ wins\.[^>]*$/.test(end), `${name}: Why? ends at how you win: ${end.slice(-150)}`);
  await p.evaluate(() => document.querySelectorAll('.whySheet').forEach(e => e.closest('.overlay').remove()));
}

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  try {
    const open = async o => {
      const p = await (await b.newContext({ viewport: { width: 393, height: 672 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true })).newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1]));
      await p.goto(URL); await p.evaluate(o => { localStorage.clear(); localStorage.setItem('arcade:profile', JSON.stringify({ name: 'Marcus' })); localStorage.setItem('lr:fastBots', 'true'); localStorage.setItem('lr:battleView', '"map"'); localStorage.setItem('lr:opts3', JSON.stringify(o)); }, o); await p.reload(); await sleep(400);
      await p.tap('#startBots'); return p;
    };
    const which = process.argv[2] || 'all';
    if (which !== 'simul') {
      const p = await open({ years: 5 }); ok(await mineNow(p), 'my first turn'); await sleep(2500);
      ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden')), 'no tour starts by itself');
      await look(p, 'your turn', '#hint', '#hint .whyb', /(You are \d\w\w|You lead|You have \d+ points, the same)/);
      await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, g = st.leaders.filter(l => l.pid === me && l.alive && l.kind === 'general').find(l => L.LR.count(l.u || {}) && L.LR.reach(st, l.id, l.u).size) || st.leaders.find(l => l.pid === me); L.onTap({ kind: 'prov', id: g.loc }); });
      await look(p, 'marching', '.mopts button[data-to]', '.mopts .whyb', /\+\d+ talents a turn · \d+ → \d+ points · /);
      await stage(p, `const h = st.players[me].home, q = LR.P[h].adj.find(x => st.own[x] !== me && !st.players.some(z => z.home === x)), f = st.players.find(z => z.id !== me).id, g = st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive); st.own[q] = f; st.army[q] = { [f]: { i: 2, c: 0, k: 0, ti: 0, tc: 0, tk: 0 } }; for (const l of st.leaders) if (l.loc === q) l.loc = st.players[l.pid].home; g.loc = h; g.moved = false; g.u = { i: 4, c: 1, k: 0 }; st.army[h][me] = { i: 5, c: 1, k: 0, ti: 0, tc: 0, tk: 0 }; L._q = q; st.treaties = [];`);
      await p.evaluate(() => { const L = window.__lr; L.onTap({ kind: 'prov', id: L.S.game.players[L.S.viewer].home }); });
      await look(p, 'attacking', '.mopts button.attack', '.mopt:has(.attack) .whyb', /you win .*(in 10|time).*win: \d+ → \d+ points/);
      await stage(p, `const f = st.own[L._q]; st.treaties = [{ a: me, b: f, until: st.round + 3 }]; for (const l of st.leaders) if (l.pid !== me && l.pid !== f && l.loc === L._q) l.loc = st.players[l.pid].home;`);
      await p.evaluate(() => { const L = window.__lr; L.onTap({ kind: 'prov', id: L.S.game.players[L.S.viewer].home }); const x = document.querySelector('.mopts button.breach'); if (x) x.click(); });
      await look(p, 'breaking a promise', '.sheet .effL span', '.sheet .effL', /gets all your \d+ talents/);
      await stage(p, `st.treaties = []; const f = st.own[L._q], g = st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive); st.army[L._q][me] = { i: 4, c: 1, k: 0, ti: 4, tc: 1, tk: 0 }; g.loc = L._q; g.moved = true; st.step = 'battle'; st.battles = []; st.battle = { sea: false, at: L._q, att: me, def: f, rounds: 0, fired: false };`);
      await look(p, 'a battle', '#panel .tellRow span', '#panel .tellRow .whyb', /You win .*Win: \d+ → \d+ points.*Lose, and/);
      await stage(p, `delete st.army[L._q][me]; st.battle = null; st.step = 'buy'; const g = st.leaders.find(l => l.pid === me && l.kind === 'general' && l.alive); g.loc = st.players[me].home; st.players[me].gold = 70;`);
      await look(p, 'the shop', '.shop .tile .t', '.shop .tile .whyb', /troops? more.*[+−]\d points?/);
      await p.evaluate(() => document.querySelector('.shop [data-item=merc]').click()); await look(p, 'hired troops', '.mercRow .tellRow span', '.mercRow .whyb', /\d+ troops (join|rise)/);
      await stage(p, ''); await p.evaluate(() => [...document.querySelectorAll('#panel .btn')].find(x => /Diplomacy/.test(x.textContent)).click());
      await look(p, 'peace', '.dipRow .tellRow span', '.dipRow .whyb', /until (round \d+|the war) ends/);
      await stage(p, `const f = st.own[L._q], g = st.leaders.filter(l => l.pid === f && l.kind === 'general')[0]; g.alive = false; g.held = me; const m = st.leaders.filter(l => l.pid === me && l.kind === 'general' && l.alive)[1]; m.alive = false; m.held = f; L._f = f;`);
      await p.evaluate(() => { [...document.querySelectorAll('#panel .btn')].find(x => /Diplomacy/.test(x.textContent)).click(); document.querySelector(`[data-deal="${window.__lr._f}"]`).click(); });
      await look(p, 'a ransom', '.dealSheet [data-eff] .tellRow span', '.dealSheet [data-eff] .whyb', /\+2 points for generals/);
      await stage(p, `st.offers = [{ from: L._f, to: me, years: 1, round: st.round }];`); await look(p, 'an offer of peace', '.sheet .effL span', '.sheet .effL', /can't (take|attack)/);
      await stage(p, `st.offers = []; st.table = [{ from: L._f, kind: 'peace', years: 1, round: st.round }];`); await p.evaluate(() => window.__lr.tableSheet()); await look(p, 'an open offer', '.tableRowI .tellRow span', '.tableRowI .whyb', /until (round \d+|the war) ends/);
      await stage(p, `st.table = []; const h = st.players[me].home; st.promo = [{ pid: me, wins: [h], exp: true }]; st.won = { [me]: [h] };`);
      if (await p.$('#promoteBtn')) await look(p, 'a promotion', '.tellWide .tellRow span', '.tellWide .whyb', /becomes a general/); else ok(false, 'a promotion: no button');
      await stage(p, `st.promo = []; st.oly = { year: 2, round: st.round, back: 'buy', done: {}, priv: {}, entries: null, res: null, medals: null, table: null, bundles: null, pickers: [], pi: 0, picks: [] }; for (const q of st.players) st.oly.priv[q.id] = { entry: null, s: null }; st.step = 'olyEnter'; for (const q of st.players) if (q.bot) st.oly.done[q.id] = true;`); await sleep(500);
      await p.evaluate(() => { document.querySelector('.olyGens [data-g]').click(); }); await look(p, 'the Games', '.olySheet .tellRow span', '.olySheet .tellRow .whyb', /will not come back.*You pay \d+ of your \d+ talents/);
      await stage(p, `st.step = 'olyPick'; st.oly.pickers = [me]; st.oly.table = [{ pid: me, pts: 3, m: [1, 0, 0], place: 1, list: [] }]; st.oly.bundles = [{ kind: 'general', u: { i: 0, c: 2, k: 0 } }, { kind: 'gold', gold: 100 }]; L.S.olyKey = null;`); await sleep(500);
      await look(p, 'a prize', '.olySheet .tellRow span', '.olySheet .tellRow .whyb', /\+2 points for generals/);
      // a whole round: the recap
      await stage(p, `delete st.oly; st.step = 'buy'; document.querySelectorAll('.overlay').forEach(o => o.remove());`); await p.evaluate(() => { const L = window.__lr; L.commit(L.S.game.turn, { t: 'endTurn' }); }); await sleep(600); ok(await mineNow(p), 'my next turn');
      await look(p, 'the recap', '#away h5 b', '#awayWhy', /\d+ points/);
    }
    if (which !== 'normal') {
      const p = await open({ years: 0, simul: true, sieges: true, timer: 0, olympics: false }); ok(await waitFor(p, () => { const L = window.__lr, st = L && L.S.game; return !!st && !L.R.busy() && ['sbuy', 'sorders', 'sdiplo'].includes(st.step) && !!document.querySelector('#panel .btn.go'); }, 90000), 'simultaneous orders, to the last Caesar'); await sleep(1500);
      const go = async s => { for (let i = 0; i < 40; i++) { if (await p.evaluate(s => window.__lr.S.game.step === s && !window.__lr.R.busy() && !!document.querySelector('#hint .whyb'), s)) { await sleep(1200); if (await p.evaluate(() => !!document.querySelector('#hint .whyb'))) return true; } await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer; if (['sbuy', 'sorders', 'sdiplo', 'sanswer'].includes(st.step) && !st.sim.done[me] && !L.R.busy() && !L.S.acting) L.commit(me, { t: 'done' }); }); await sleep(900); } return false; };
      ok(await go('sbuy'), 'the secret shop'); await look(p, 'the secret shop', '.shop .tile .t', '.shop .tile .whyb', /troops? more/);
      ok(await go('sorders'), 'secret orders'); await look(p, 'secret orders', '#hint', '#hint .whyb', /Your land pays \d+ a turn: \d\w\w of \d/);
      await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, g = st.leaders.filter(l => l.pid === me && l.alive && l.kind === 'general').find(l => L.LR.count(l.u || {})) || st.leaders.find(l => l.pid === me); L.onTap({ kind: 'prov', id: g.loc }); });
      await look(p, 'a secret march', '.mopts button[data-to]', '.mopts .whyb', /\+\d+ talents a turn · (still \d\w\w|\d\w\w → \d\w\w)/);
      await stage(p, `const h = st.players[me].home, q = LR.P[h].adj.find(x => st.own[x] !== me); st.step = 'sreveal'; st.sim.wait = { kind: 'siege', who: [me], at: q, old: false }; st.sim.priv[me].choice = null; st.army[q][me] = { i: 3, c: 0, k: 0, ti: 0, tc: 0, tk: 0 };`);
      await look(p, 'a siege', '#panel .tellRow span', '#panel .tellRow .whyb', /Win \w.*\+\d+ talents a turn/);
    }
  } catch (e) { ok(false, 'stopped: ' + e.message.slice(0, 300)); }
  ok(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
  await b.close(); console.log(fails ? `${fails} failed` : 'tell-phone passed'); process.exit(fails ? 1 : 0);
})();
