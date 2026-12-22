// NODE_PATH=$(npm root -g) node tests/regress-tell-me-ui.js [shots folder]: "what does this do to me, and why?" on a phone.
// 393x672, touch. For each kind of choice, taking turns and in simultaneous rounds: the words and the Why? are on
// screen (or a scroll of the panel away), uncut, not covered, 44 px or more, and a real tap opens them and ends at how
// you win. Nothing starts a tour by itself. The recap opens at your next buy. Serves the game folder on a free port.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = process.argv[2] || path.join(__dirname, 'shots'), only = process.argv[3];
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const fp = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(fp)] || 'application/octet-stream' }); fs.createReadStream(fp).pipe(r); }).listen(0, '127.0.0.1', () => res(s)); });
let p;
// jump to the first moment of a bot-played war where `pred(st, pw, E)` holds and it is this person's move
const jump = (o, pred) => p.evaluate(([o, src]) => {
  const I = window.__if, E = I.E, S = I.S, f = new Function('st', 'pw', 'E', 'return (' + src + ')');
  if (S.game && S.game.th !== (o.th || 'eastern')) { S.th = o.th || 'eastern'; I.startLocal([{ name: 'You' }, { name: 'Bot', bot: true }]); }
  for (let seed = o.seed || 11; seed < (o.seed || 11) + 6; seed++) {
    let st = E.newGame({ theater: o.th || 'eastern', seed, players: [{ name: 'You', bot: !!o.me, choose: !!o.choose }, { name: 'Bot', bot: !o.me }], options: { simul: !!o.simul, length: 'short' } });
    for (let i = 0; i < 4000 && st.phase === 'play'; i++) {
      const pw = E.actor(st);
      if (st.ctrl[pw] === (o.me || 0) && f(st, pw, E)) {
        window.IFBots.botAction0 = window.IFBots.botAction0 || window.IFBots.botAction; window.IFBots.botAction = () => null;   // (the other side waits while we look)
        S.game = st; S.viewer = null; S.lastTurnKey = null; S.drafts = {}; S.sel = null; S.selU = null; S.stg = null; S.simPw = null; S.rec = null; S.curtain = null; S.telSeen = st.gid; S.cardSeen = st.gid + ':' + st.round;
        document.getElementById('overlayRoot').innerHTML = ''; S.fxPlayed = st.fx.seq; if (I.R) I.R.setState(Object.assign({}, st, { gid: -1 }), [], {}); I.onState(); const t = document.querySelector('.tele'); if (t) t.remove(); return st.step + ' round ' + st.round;
      }
      st = E.apply(st, pw, (window.IFBots.botAction0 || window.IFBots.botAction)(st, pw));
    }
  }
  return null;
}, [o, pred]);
const shot = n => p.screenshot({ path: path.join(OUT, `why-${n}.jpg`), type: 'jpeg', quality: 75 });
// every element of `sel`, scrolled to if it is in the panel: big enough to tap, inside the screen, uncut, and on top
const look = (sel, tap) => p.evaluate(([sel, tap]) => {
  const out = []; for (const e of document.querySelectorAll(sel)) {
    if (!e.offsetWidth) continue; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), t = (e.textContent || '').trim().slice(0, 40), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), why = [];
    if (tap && (r.width < 43.5 || r.height < 43.5)) why.push(`small ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) why.push('off screen');
    if (!h || !(e.contains(h) || h.contains(e))) why.push('covered by ' + (h && (h.id || h.className)));
    for (const q of [e, ...e.querySelectorAll('*')]) { if (getComputedStyle(q).overflowX !== 'visible' && q.scrollWidth > q.clientWidth + 1) why.push('cut: ' + q.textContent.slice(0, 40)); if (q.getBoundingClientRect().right > r.right + 2 && !e.closest('.q')) why.push('spills'); }
    if (why.length) out.push(`${t} [${why}]`); }
  return { n: [...document.querySelectorAll(sel)].filter(e => e.offsetWidth).length, bad: out };
}, [sel, tap]);
// tap a Why? with a finger, keep asking to the end, close it
async function ask(sel, name) {
  const h = await p.$(sel); if (!h) return ok(false, `${name}: no Why?`); await h.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(120); await h.tap(); await sleep(150);
  if (!await p.$('.whybox')) return ok(false, `${name}: Why? opens nothing`);
  const first = await p.$('.whybox .tellRow .whyb'); let rows = null; if (first) { rows = await look('.whybox .tellRow, .whybox .whyb'); await first.tap(); await sleep(80); }
  let steps = 1; while (steps < 9) { const m = await p.$('.whybox [data-why]'); if (!m) break; await m.tap(); await sleep(60); steps++; }
  const s = await p.evaluate(() => { const I = window.__if, pw = I.myPw(), st = I.S.game, l = [...document.querySelectorAll('.whybox p > span')].map(q => q.textContent); return { l, end: !!st && l[l.length - 1] === I.Tell.win(I.E.fog(st, pw), pw) }; }), b = await look('.whybox p, .whybox .btn'), t = await look('.whybox .btn', true);
  const bad = b.bad.concat(t.bad, rows ? rows.bad : []); ok(s.end && s.l.length >= 1 && s.l.length <= 5 && !bad.length, `${name}: Why? takes ${s.l.length} steps to how you win${bad.length ? ' ' + bad.join(' | ') : ''}${s.end ? '' : ' ' + s.l.join(' > ')}`);
  await (await p.$('.whybox [data-close]')).tap(); await sleep(80);
}
async function kind(name, o, pred, extra) {
  if (only && !name.includes(only)) return;
  const at = await jump(o, pred); if (!at) return ok(false, `${name}: never came up`); await sleep(500);
  if (extra && extra.pre) { await p.evaluate(extra.pre); await sleep(300); }
  await shot(name.replace(/\W+/g, '-'));
  const over = await p.evaluate(() => { const h = document.getElementById('hint'); return h.scrollHeight > h.clientHeight + 1; }); ok(!over, `${name}: the step's line does not run over the next one`);
  const w = await look('#panel .whyb, #hint .whyb, #panel .inf, #panel .aopt, #placeBar', true), t = await look('#panel .tellRow, #hint, #placeBar'), all = w.bad.concat(t.bad);
  ok(w.n >= 2 && !all.length, `${name} (${at}): ${w.n} things to tap, all on screen, uncut, 44 px${all.length ? ': ' + all.slice(0, 5).join(' | ') : ''}`);
  if (extra && extra.has) { const x = await p.evaluate(() => document.querySelector('.dock').innerText); ok(extra.has.test(x), `${name}: says ${extra.has}${extra.has.test(x) ? '' : ': ' + x.slice(0, 300)}`); }
  await ask('#hint .hWhy', name + ', the step'); for (const s of (extra && extra.ask) || []) await ask(s, name + ', the choice');
}
const stack = `(() => { const I = window.__if, S = I.S, st = S.game, v = I.simView(), pw = I.myPw(); const c = Object.assign({}, v, { step: 'combat' }); for (let x = 0; x < I.E.board(st.th).NL; x++) { const u = {}; for (const q of I.E.unitsAt(v, x)) if (q.pw === pw && ['inf', 'art', 'tank'].includes(q.k) && !q.mvd) u[q.k] = (u[q.k] || 0) + 1; const o = I.E.tot(u) ? I.Help.attackOptions(c, pw, x, u) : []; if (o.some(q => q.vc)) { S.stg = null; I.onTap(x, 200, 200); return; } } })()`;
(async () => {
  const srv = await serve(), b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const c = await b.newContext({ viewport: { width: 393, height: 672 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); p = await c.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); await p.addInitScript(() => { window.IF_TEST_SPEED = 0.1; window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 300); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await sleep(800);
  // the start screen, and a first war with nothing starting by itself
  await p.evaluate(() => { const t = document.querySelector('#vicText .whyb'); if (t) t.scrollIntoView({ block: 'center' }); }); const tw = await look('#vicText .whyb', true); ok(tw.n === 1 && !tw.bad.length, 'the start screen has a Why? beside how you win ' + tw.bad); await shot('title');
  await (await p.$('#vicText .whyb')).tap(); await sleep(200); ok(await p.evaluate(() => document.querySelectorAll('.whybox p').length === 1), 'it opens'); await (await p.$('.whybox [data-close]')).tap();
  await p.evaluate(() => document.querySelector('#startBots').click()); await sleep(6000);
  ok(await p.evaluate(() => document.getElementById('coach').classList.contains('hidden') && !document.querySelector('.overlay')), 'a first war starts no tour and no lesson by itself');
  await kind('buy, rounds', { simul: 1 }, `st.step === 'sbuy'`, { ask: ['#panel .buy .inf', '#placeBar'], has: /Can reach ★/ });
  await kind('plan, rounds', { simul: 1 }, `st.step === 'splan' && st.sr.wait.kind === 'plan'`, { pre: stack, ask: ['#panel .aoW .whyb'], has: /cities go \d+ → \d+/ });
  await kind('revise, rounds', { simul: 1 }, `st.step === 'srevise' && st.sr.wait.kind === 'revise' && st.sr.intel.some(o => !E.friendly(st, o.pw, pw))`, { pre: `setTimeout(() => { const b = [...document.querySelectorAll('#cbShow button')].find(q => /map/i.test(q.textContent)); if (b) b.click(); const c = document.getElementById('cbShow'); if (c) c.click(); }, 200)`, ask: ['#panel .ck .whyb'], has: /Lose it|hidden|sea|already hold/ });
  await kind('reinforce, rounds', { simul: 1 }, `st.step === 'sreinf' && st.sr.wait.kind === 'reinf'`, {});
  await kind('battle, rounds', { simul: 1 }, `st.step === 'sbattle' && st.sr.wait && st.sr.wait.kind === 'decide' && !st.battle.clash`, { ask: ['#panel .tellRow .whyb'], has: /Pull back/ });
  await kind('buy, turns', {}, `st.step === 'buy' && st.round === 2`, { ask: ['#panel .buy .inf'], has: /Can reach ★/ });
  await kind('casualties, turns', { choose: 1 }, `st.battle && st.battle.stage === 'need' && st.ctrl[st.battle.need[0].side === 'A' ? st.battle.A : st.battle.D] === 0`, { ask: ['#panel .tellRow .whyb'], has: /You give up \$\d+/ });
  await kind('orders, turns', {}, `st.step === 'orders'`, { pre: `(() => { const I = window.__if, st = I.S.game, pw = I.myPw(); for (let x = 0; x < I.E.board(st.th).NL; x++) { const u = I.E.orderPool(st, pw, x); if (!I.E.tot(u) || !I.E.orderTargets(st, pw, x, u).some(y => I.E.nodes(st)[y].vc)) continue; I.onTap(x, 200, 200); if (document.querySelector('#panel .aopt')) return; } })()`, ask: ['#panel .aoW .whyb'], has: /cities go \d+ → \d+/ });
  await kind('react, turns', { me: 1 }, `st.step === 'react'`, { pre: `[...document.querySelectorAll('#panel button')].find(b => /dig in/i.test(b.textContent)).click()`, ask: ['#panel .aoW .whyb'], has: /May fall/ });
  await kind('attack, turns', {}, `st.step === 'combat'`, { pre: stack, ask: ['#panel .aoW .whyb'], has: /cities go \d+ → \d+/ });
  await kind('battle, turns', {}, `st.step === 'battle' && st.battle && st.battle.stage === 'decide'`, { ask: ['#panel .tellRow .whyb'] });
  await kind('move up, turns', {}, `st.step === 'noncombat'`, { pre: `(() => { const I = window.__if, st = I.S.game, pw = I.myPw(); for (let x = 0; x < I.E.board(st.th).NL; x++) { if (!I.E.unitsAt(st, x).some(u => u.pw === pw && u.k === 'inf' && !u.cm && I.E.mvLeft(u) > 0)) continue; I.onTap(x, 200, 200); if (document.querySelector('#panel .aopt')) return; } })()`, ask: ['#panel .aoW .whyb'] });
  await kind('place, turns', {}, `st.step === 'place'`, {});
  await kind('buy for the Allies, Pacific', { th: 'pacific', me: 1, simul: 1 }, `st.step === 'sbuy' && st.round === 2`, { ask: ['#placeBar'] });
  // the recap, over a real round: the engine plays, the screen tells
  if (!only || only === 'recap') {
    for (const simul of [1, 0]) {
      const o = { simul }; await jump(o, simul ? `st.step === 'sbuy' && st.round === 2` : `st.step === 'buy' && st.round === 2`); await sleep(400);
      await p.evaluate(() => { const I = window.__if, S = I.S, E = I.E, B = window.IFBots, st = S.game, me = st.ctrl[E.actor(st)]; S.rec = { [me]: { on: true, r: 2, fx: [], show: null } }; let s = st; const fx = []; let q = st.fx.seq; while (s.phase === 'play' && !(s.round === 3 && (s.step === 'sbuy' || (s.step === 'buy' && s.ctrl[s.turn] === me)))) { const pw = E.actor(s); s = E.apply(s, pw, B.botAction0(s, pw)); for (const f of s.fxq) if (f.seq > q) { fx.push(f); q = f.seq; } } S.rec[me] = { on: true, r: 3, fx: [], show: { round: 3, fx } }; S.game = s; S.fxPlayed = s.fx.seq; S.cardSeen = s.gid + ':3'; S.viewer = me; if (I.R) I.R.setState(Object.assign({}, s, { gid: -1 }), [], {}); I.onState(); });
      let up = false; for (let i = 0; i < 40 && !up; i++) { await sleep(300); up = await p.evaluate(() => { const e = document.querySelector('#evpop button.go'); if (e) e.click(); window.__if.onState(); return !!document.querySelector('.recap'); }); }
      ok(up, `the recap opens at your next buy (${simul ? 'rounds' : 'turns'})`); if (!up) continue; await shot('recap-' + (simul ? 'rounds' : 'turns'));
      const r = await look('.recap .tellRow, .recap h2, .recap .btn'), t = await look('.recap .whyb, .recap .btn', true); ok(r.n >= 6 && await p.evaluate(() => document.querySelector('.recap .btn.go').getBoundingClientRect().bottom <= innerHeight) && !r.bad.concat(t.bad).length, `the recap has ${r.n} parts, uncut, with Why? to tap ${r.bad.concat(t.bad).slice(0, 4).join(' | ')}`);
      console.log('     ' + (await p.evaluate(() => [...document.querySelectorAll('.recap .tellRow span')].map(q => q.textContent))).join(' / ')); const n = await p.$('.recap .tellRow .whyb'); await n.tap(); await sleep(150); ok(await p.evaluate(() => !!document.querySelector('.whybox p')), 'its Why? opens'); await (await p.$('.whybox [data-close]')).tap(); await (await p.$('.recap [data-close]')).tap(); await sleep(100); ok(!await p.$('.recap'), 'Go! closes it');
    }
  }
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | ')); await b.close(); srv.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(2); });
