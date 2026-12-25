// NODE_PATH=$(npm root -g) node tests/regress-fresh-phone.js [section ...]   (a phone held upright, 390x844)
// Reported Dec 25, 2026 by a player who had never seen the game (one whole 3-year war on a phone) and by a judge who
// saw only pictures. Each section is one thing they were stopped or misled by; with no section named, all run in turn.
//   tour     L4: no tour offered itself; the first screen was a rival's turn with about 20 buttons
//   ransom   L1 (blocked): Accept on a ransom did nothing on three turns: no talents, no message, the offer came back
//   pins     L2 (blocked): a tap on a city's gold + fell through to the ground behind it (roads and walls)
//   words    L15 "Yr 4/3" on the end screen, "0 rounds left ... counting this one" in the last round,
//            "Sandstorm in 1 provinces"; L18 prices doubled without a word
//   card     L5: an old battle result stayed in the panel for turns and hid the rivals' moves
//   confirm  L7: a mis-tapped march went at once; nothing asked first, nothing took it back
//   layout   the arrow pad and six round buttons lie on the map; the shop is sliced with no sign of more; the rival
//            tag floats with no word of what it is; the top bar overflows once "Prices x2" shows; labels of 8.5 px;
//            the wait panel is a wall of buttons while a rival moves
//   battle   the "Hide" tab covers the count of your own legion; the result headline is dark blue on brown and cut;
//            Retreat is grey with no reason
// The bands (set by the reports): Accept pays exactly the talents on the card and says so; every + picks its own city;
// no control lies on the map of a phone until asked for; a tap target is 44 px; nothing in the top bar is cut.
// The page is served by tests/serve.js on a port of its own (LR_URL names a server already running). Pictures are
// written only when asked: SHOTS=dir.
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const URL = require('./serve.js').url;
const ALL = ['tour', 'ransom', 'pins', 'words', 'card', 'confirm', 'layout', 'battle'];
const WHICH = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const SHOTS = process.env.SHOTS || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL: ') + m); if (c) pass++; else fail++; return !!c; };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  // a war against three rivals on a phone; fresh: nothing stored at all (a first visit)
  async function open(o) {
    o = Object.assign({ fresh: false, arena: false, bots: 3 }, o || {});
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/fonts|supabase|ERR_|Failed to load/i.test(m.text())) errs.push(m.text()); });
    await p.goto(URL);
    await p.evaluate(o2 => { localStorage.clear(); if (!o2.fresh) localStorage.setItem('lr:tour', '"done"'); localStorage.setItem('lr:bots', String(o2.bots)); localStorage.setItem('lr:opts3', JSON.stringify({ weather: true, years: 3, arena: o2.arena, olympics: false })); }, o);
    await p.reload(); await sleep(800);
    p.shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); } };
    p.done = () => ctx.close();
    return p;
  }
  const start = async p => { await p.click('#startBots'); await p.waitForFunction(() => window.__lr && window.__lr.S.game && window.__lr.S.viewer != null); await sleep(1500); };
  const idle = async (p, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 60000)) { if (!(await p.evaluate(() => window.__lr.R.busy()))) return true; await p.evaluate(() => window.__lr.R.skip && window.__lr.R.skip(false)); await sleep(250); } return false; };
  // play the war forward with the bots' own moves (mine too) to the first state `want` accepts, and show it
  const stage = (p, want, arg) => p.evaluate(([src, a]) => {
    const L = window.__lr, LR = L.LR, me = L.S.viewer, f = new Function('st', 's2', 'act', 'me', 'LR', 'arg', 'return (' + src + ')(st, s2, act, me, LR, arg)'); let st = L.S.game;
    for (let k = 0; k < 60000 && st.phase === 'play'; k++) {
      const pid = st.opts.simul || st.oly ? null : st.turn; if (pid == null) return null;
      const act = LR.botAction(st, pid); if (!act) return null; const s2 = LR.apply(st, pid, act);
      const r = f(st, s2, act, me, LR, a); if (r) { const use = r === 'after' ? s2 : st; L.S.offerOpen = false; L.S.game = use; L.onState(); return { round: use.round, turn: use.turn, step: use.step, me }; }
      st = s2;
    }
    return null;
  }, [want.toString(), arg]);
  const stageBox = p => p.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; }, sel);

  const SECT = {
    // ---- L4: a first war offers its tour, and says whose turn it is and where home is ----
    async tour() {
      const p = await open({ fresh: true }); await start(p); await sleep(1500);
      await p.shot('1-first-screen');
      const o = await p.evaluate(() => { const e = document.querySelector('#tourOffer'), L = window.__lr; if (!e || !e.getBoundingClientRect().width) return null; const P = L.LR.P, home = L.S.game.players[L.S.viewer].home; return { text: e.innerText, home: P[home].name.split(/ \(| \+ /)[0], btns: [...e.querySelectorAll('button')].map(x => ({ t: x.textContent, h: x.getBoundingClientRect().height })) }; });
      if (ok(!!o, 'a first war offers the tour by itself (a card on the first screen)')) {
        ok(o.btns.length === 2 && o.btns.every(x => x.h >= 44), `the offer has two buttons of 44 px or more: one to see the tour, one to play (${JSON.stringify(o.btns)})`);
        ok(o.text.includes(o.home), `the offer names your home, ${o.home}: "${o.text.replace(/\s+/g, ' ').slice(0, 140)}"`);
        ok(!(await vis(p, '#coach')), 'the tour itself has not started: it is offered, not forced');
        const t0 = await p.evaluate(() => { const st = window.__lr.S.game; return st.turn + ':' + st.step + ':' + st.log.length; }); await sleep(2500);
        ok(t0 === await p.evaluate(() => { const st = window.__lr.S.game; return st.turn + ':' + st.step + ':' + st.log.length; }), 'the rivals wait while the offer is on the screen');
        await p.tap('#tourOffer [data-tour="yes"]'); await sleep(700);
        ok(await vis(p, '#coach') && !(await vis(p, '#tourOffer')), 'a tap on it starts the tour and the offer goes away');
      }
      await p.done();
      // a second war on the same device does not ask again
      const q = await open({ fresh: false }); await start(q); await sleep(1200);
      ok(!(await vis(q, '#tourOffer')), 'a device that has seen the tour (or said no) is not asked again');
      await q.done();
    },
    // ---- L1: Accept on a ransom pays what the card says, and says so ----
    async ransom() {
      let p = null, got = null;
      for (let war = 0; war < 8 && !got; war++) {
        if (p) await p.done(); p = await open(); await start(p);
        // the state just before a rival offers me a ransom for a general I hold
        got = await stage(p, (st, s2, act, me) => s2.offers.some(o => o.kind === 'ransom' && o.to === me) && !st.offers.some(o => o.kind === 'ransom' && o.to === me));
      }
      if (!ok(!!got, `a rival is about to offer a ransom for a general I hold (round ${got && got.round})`)) { if (p) await p.done(); return; }
      // the envoys' card: wait for it as a player would (hurrying the rivals' marches along)
      let card = null; const t0 = Date.now();
      while (Date.now() - t0 < 240000) {
        const s = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, y = document.querySelector('#overlayRoot #yes'); const o = st.offers.find(x => x.to === me); return { yes: !!y, o: o || null, gold: st.players[me].gold, from: o ? st.players[o.from].gold : 0, busy: L.R.busy(), turn: st.turn, me, step: st.step, phase: st.phase, text: y ? y.closest('.sheet').innerText : '' }; });
        if (s.yes && s.o && s.o.kind === 'ransom') { card = s; break; }
        if (s.yes) { await p.tap('#overlayRoot #no'); await sleep(400); continue; } // another offer first (peace): answer no
        if (s.phase !== 'play') break;
        if (s.turn === s.me && !s.busy && !s.o) break; // my turn came and the offer is gone
        if (s.turn === s.me && !s.busy) { await p.evaluate(() => { const L = window.__lr; L.refresh(); }); }
        if (s.busy) await p.evaluate(() => window.__lr.R.skip && window.__lr.R.skip(false));
        await sleep(300);
      }
      if (ok(!!card, 'the envoys\' card with Accept comes up while the offer stands')) {
        const n = card.o.gold; await p.shot('6a-ransom-offer');
        ok(new RegExp(`\\b${n} talents`).test(card.text), `the card names the ransom: ${n} talents`);
        await p.tap('#overlayRoot #yes'); await sleep(900);
        const a = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer; return { gold: st.players[me].gold, left: st.offers.filter(x => x.to === me && x.kind === 'ransom').length, toasts: [...document.querySelectorAll('#toasts .toast')].map(x => x.innerText).join(' | '), log: st.log.slice(-3).map(l => l.t).join(' | ') }; });
        ok(a.gold === card.gold + n, `Accept pays the talents on the card: ${card.gold} + ${n} = ${card.gold + n} (now ${a.gold}; the chronicle says: ${a.log.slice(0, 160)})`);
        ok(new RegExp(`\\+${n} talents`).test(a.toasts), `a message on the map says what happened: "+${n} talents ..." (shown: "${a.toasts.slice(0, 160)}")`);
        ok(a.left === 0, 'the offer is answered: it does not come back');
        await p.shot('6-ransom-accepted');
      }
      await p.done();
    },
    // ---- L2: the gold + on a city picks that city ----
    async pins() {
      const p = await open(); await start(p);
      // my buy step with two neighbouring cities of mine and no road between them
      const got = await stage(p, (st, s2, act, me, LR) => { if (st.turn !== me || st.step !== 'buy') return false; const P = LR.P; let n = 0; for (const a of P) if (st.own[a.id] === me && st.city[a.id]) for (const q of a.adj) if (q > a.id && LR.isLegal(st, me, { t: 'road', a: a.id, b: q })) n++; return n >= 1 && st.round >= 4; });
      if (!ok(!!got, `my buy step with a free road to pave (round ${got && got.round})`)) return p.done();
      await idle(p);
      for (const item of ['road', 'fort']) {
        await p.evaluate(it => { const L = window.__lr, st = L.S.game, me = L.S.viewer; st.players[me].gold = Math.max(st.players[me].gold, 400); L.S.buy = it; L.S.roadFrom = null; L.hideCard(); L.R._debug.view(0.2, 1.0, 0.55, undefined, undefined); L.refresh(); }, item);
        // look at each marked city in turn, so its + is on the screen and clear of everything
        const marks = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer; return L.LR.P.filter(q => st.own[q.id] === me && st.city[q.id]).map(q => q.id); });
        let seen = 0, right = 0; const wrong = [];
        for (const id of marks.slice(0, 5)) {
          await p.evaluate(i => { const L = window.__lr, c = L.R._debug.provPt(i); L.R._debug.view(0.2, 1.0, 0.5, c[0], c[2]); L.R._debug.snap(); }, id); await sleep(900);
          const r = await p.evaluate(i => { const L = window.__lr, pin = L.R._debug.pins().find(x => x.id === i); if (!pin) return null; const h = L.R._debug.hit(pin.x, pin.y); return { pin, h }; }, id);
          if (!r) continue; seen++;
          if (r.h && r.h.kind === 'prov' && r.h.id === id) right++; else wrong.push(`${id}->${r.h ? r.h.kind + ' ' + r.h.id : 'nothing'}`);
        }
        ok(seen >= 1 && right === seen, `${item === 'road' ? 'roads' : 'walls'}: a tap on the middle of each gold + picks its own city (${right} of ${seen}${wrong.length ? '; wrong: ' + wrong.join(', ') : ''})`);
      }
      // one real tap of a finger, for a road: the + of a city that can start one
      await p.evaluate(() => { const L = window.__lr; L.S.buy = 'road'; L.S.roadFrom = null; L.refresh(); });
      const a = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, LR = L.LR; for (const x of LR.P) if (st.own[x.id] === me && st.city[x.id]) for (const q of x.adj) if (LR.isLegal(st, me, { t: 'road', a: x.id, b: q })) { const c = L.R._debug.provPt(x.id); L.R._debug.view(0.2, 1.0, 0.5, c[0], c[2]); L.R._debug.snap(); return { a: x.id, b: q }; } return null; });
      await sleep(1200);
      const sb = await stageBox(p), pin = await p.evaluate(i => window.__lr.R._debug.pins().find(x => x.id === i), a.a);
      if (ok(!!pin, 'the + of a city that can start a road is on the screen')) {
        await p.shot('3b-road-pins');
        await p.touchscreen.tap(sb.x + pin.x, sb.y + pin.y); await sleep(700);
        const s = await p.evaluate(() => ({ from: window.__lr.S.roadFrom, toast: [...document.querySelectorAll('#toasts .toast')].map(x => x.innerText).join(' | ') }));
        ok(s.from === a.a, `a finger on that + starts the road there (picked: ${s.from}, wanted: ${a.a}${s.toast ? '; the screen said: ' + s.toast.slice(0, 80) : ''})`);
      }
      await p.done();
    },
    // ---- L15, L18: the words on the screen add up ----
    async words() {
      const p = await open(); await start(p);
      // the last round of the war, my buy step
      let got = await stage(p, (st, s2, act, me) => st.turn === me && st.step === 'buy' && st.round === st.opts.roundLimit);
      if (ok(!!got, 'my turn in the last round of the war')) {
        await idle(p);
        await p.evaluate(() => { const L = window.__lr, st = L.S.game; st.weather = st.weather || { season: 0, land: {}, sea: {} }; st.weather.land = { [st.players[L.S.viewer].home]: 'sand' }; L.refresh(); });
        const wx = await p.evaluate(() => document.querySelector('#wxBox').innerText.replace(/\s+/g, ' '));
        ok(/Sandstorm in 1 province\b(?!s)/.test(wx), `one province under a sandstorm is "1 province" (shown: "${wx}")`);
        await p.tap('#vpBox'); await sleep(500);
        const sheet = await p.evaluate(() => { const e = document.querySelector('#overlayRoot .sheet'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
        ok(!/\b0 rounds/.test(sheet) && /last round/i.test(sheet), `in the last round the scoreboard says it is the last round, not "0 rounds left" (shown: "${sheet.slice(0, 150)}")`);
        ok(/still to (be had|score)|points to be had/i.test(sheet), 'the scoreboard says where points are still to be had');
        await p.evaluate(() => { const o = document.querySelector('#overlayRoot [data-close]'); if (o) o.click(); }); await sleep(300);
        const hint = await p.evaluate(() => (document.querySelector('#coachLine').innerText + ' ' + document.querySelector('#hint').innerText).replace(/\s+/g, ' '));
        ok(!/undefined|NaN/.test(hint) && !/\b0 rounds/.test(hint), 'the hint and advice hold no "undefined" and no "0 rounds"');
      }
      // prices double: a word on the map when it happens
      got = await p.evaluate(() => { const L = window.__lr, st = L.S.game; st.inflation = (st.inflation || 1) * 2; L.onState(); return st.inflation; });
      await sleep(600);
      const t2 = await p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(x => x.innerText).join(' | '));
      ok(/Prices/.test(t2) && /infantry \d+/i.test(t2), `when prices double a message says so, with the new price of infantry (shown: "${t2.slice(0, 120)}")`);
      // the end of the war
      got = await stage(p, (st, s2) => (s2.phase === 'over' ? 'after' : false));
      if (ok(!!got, 'the war is played to its end')) {
        await sleep(2200);
        const yr = await p.evaluate(() => document.querySelector('#seasonLbl').textContent), m = /(\d+)\s*\/\s*(\d+)/.exec(yr);
        ok(!m || +m[1] <= +m[2], `the year on the end screen is not past the war's last year (shown: "${yr}")`);
        const tab = await p.evaluate(() => { const t = document.querySelector('#overlayRoot .ptab'); if (!t) return null; const w = t.closest('.ptWrap').getBoundingClientRect(); return { cut: [...t.querySelectorAll('tr:first-child th span')].filter(s => s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > w.right + 1).map(s => s.textContent), n: t.querySelectorAll('tr:first-child th').length - 1 }; });
        ok(tab && tab.cut.length === 0, `the final table shows every Caesar's name whole (${tab ? tab.n : 0} columns; cut: ${tab ? tab.cut.join(', ') : 'no table'})`);
        await p.shot('7-end');
      }
      await p.done();
    },
    // ---- L5: a finished battle leaves the panel when it is over ----
    async card() {
      const p = await open(); await start(p);
      const got = await stage(p, (st, s2, act, me) => st.turn === me && st.step === 'move' && st.round >= 2);
      if (!ok(!!got, 'my march step')) return p.done();
      await idle(p);
      // a battle was shown (what the board tells the page when one is played), and now the board is at rest
      await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, foe = st.players.find(q => q.id !== me).id; L.S.bv = { at: st.players[me].home, att: foe, def: me, shots: null, left: null, winner: foe, rn: 99 }; L.refresh(); });
      // my turn goes by; then the next rival marches
      await p.evaluate(() => { const L = window.__lr, LR = L.LR, me = L.S.viewer; let st = L.S.game; for (let k = 0; k < 400 && st.turn === me && st.phase === 'play' && st.step !== 'battle'; k++) st = LR.apply(st, me, st.step === 'move' ? { t: 'endMove' } : { t: 'endTurn' }); L.S.game = st; L.onState(); });
      let stale = 0, looks = 0, text = ''; const t0 = Date.now();
      while (Date.now() - t0 < 14000) {
        const s = await p.evaluate(() => { const L = window.__lr; return { busy: L.R.busy(), old: !!(L.S.bv && L.S.bv.rn >= 99), mine: L.S.game.turn === L.S.viewer, hint: document.querySelector('#hint').innerText }; });
        if (s.mine) break; if (s.busy) { looks++; if (s.old) { stale++; text = s.hint; } } await sleep(200);
      }
      ok(looks > 0 && stale === 0, `while the next rival marches the panel shows his move, not the old battle (${stale} of ${looks} looks showed the old battle${text ? ': "' + text.replace(/\s+/g, ' ').slice(0, 90) + '"' : ''})`);
      await p.shot('5-rival-turn');
      await p.done();
    },
    // ---- L7: a march asks first and can be taken back ----
    async confirm() {
      const p = await open(); await start(p);
      const got = await stage(p, (st, s2, act, me) => st.turn === me && st.step === 'move' && st.round >= 2 && act.t === 'move');
      if (!ok(!!got, 'my march step with a legion that can go somewhere')) return p.done();
      await idle(p);
      const from = await p.evaluate(() => { const L = window.__lr, LR = L.LR, st = L.S.game, me = L.S.viewer; const a = LR.botAction(st, me); const l = st.leaders[a.leader]; L.onTap({ kind: 'prov', id: l.loc, pid: me }); return { loc: l.loc, sel: L.S.sel, leader: L.S.leader }; });
      await sleep(500);
      const rows = await p.$$('#panel .mopts button[data-to]');
      if (!ok(rows.length > 0, 'a tap on my camp lists where its legion can go')) return p.done();
      const to = +(await rows[0].getAttribute('data-to')), ldr = await p.evaluate(() => window.__lr.S.leader);
      const moved = () => p.evaluate(i => { const l = window.__lr.S.game.leaders[i]; return { loc: l.loc, moved: !!l.moved, step: window.__lr.S.game.step }; }, ldr);
      await rows[0].tap(); await sleep(500);
      let m = await moved();
      ok(m.loc === from.loc && !m.moved && m.step === 'move', `a tap on a row does not march yet (the leader is still in his camp: ${JSON.stringify(m)})`);
      const bar = await p.evaluate(() => { const g = document.querySelector('#armGo'), k = document.querySelector('#armBack'); return g && k ? { go: g.textContent, gh: g.getBoundingClientRect().height, bh: k.getBoundingClientRect().height, inView: g.getBoundingClientRect().bottom <= innerHeight && g.getBoundingClientRect().top >= 0 } : null; });
      if (ok(!!bar, 'the panel then asks: a March button and a Back button')) {
        ok(bar.gh >= 44 && bar.bh >= 44 && bar.inView, `both are 44 px or more and on the screen (${JSON.stringify(bar)})`);
        await p.shot('2b-march-asks');
        await p.tap('#armBack'); await sleep(400); m = await moved();
        ok(!m.moved && !(await vis(p, '#armGo')), 'Back takes it back: nothing has moved, nothing was rolled');
        await (await p.$(`#panel .mopts button[data-to="${to}"]`)).tap(); await sleep(400);
        await p.tap('#armGo'); await sleep(900); m = await moved();
        ok(m.moved || m.loc === to || m.step === 'battle', `March then sends the legion (${JSON.stringify(m)})`);
      }
      await p.done();
    },
    // ---- the phone's layout: nothing lies on the map until asked for, and nothing is cut ----
    async layout() {
      const p = await open(); await start(p);
      // a rival's turn first: what the panel offers while you only watch
      await sleep(600);
      const wait = await p.evaluate(() => { const L = window.__lr; if (L.S.game.turn === L.S.viewer) return null; const st = document.querySelector('#stage').getBoundingClientRect(); return { btns: [...document.querySelectorAll('#panel button')].filter(x => x.getBoundingClientRect().width > 0).map(x => x.textContent.trim().slice(0, 24)), stage: Math.round(st.height) }; });
      if (wait) ok(wait.btns.length <= 3 && wait.stage >= 500, `while a rival moves the panel is one short row and the map has the room (${wait.btns.length} buttons: ${wait.btns.join(' / ')}; map ${wait.stage} px high)`);
      let got = await stage(p, (st, s2, act, me) => st.turn === me && st.step === 'move' && st.round >= 2);
      if (!ok(!!got, 'my march step')) return p.done();
      await idle(p); await sleep(600);
      await p.shot('2-normal-turn');
      const ctl = await p.evaluate(() => { const on = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }; const st = document.querySelector('#stage').getBoundingClientRect(); const shown = [...document.querySelectorAll('#panPad button, #viewCtl button')].filter(on); const area = shown.reduce((s, e) => { const r = e.getBoundingClientRect(); return s + r.width * r.height; }, 0); const fold = document.querySelector('#mapCtlBtn'); return { n: shown.length, pct: Math.round(100 * area / (st.width * st.height)), fold: fold && on(fold) ? Math.round(Math.min(fold.getBoundingClientRect().width, fold.getBoundingClientRect().height)) : 0, stage: Math.round(st.height) }; });
      ok(ctl.n === 0 && ctl.fold >= 44, `no arrow pad and no column of buttons lies on the map: one fold-out button of 44 px or more (${ctl.n} buttons on the map, ${ctl.pct}% of it; fold-out button: ${ctl.fold} px)`);
      if (ctl.fold) {
        await p.tap('#mapCtlBtn'); await sleep(400);
        const open2 = await p.evaluate(() => [...document.querySelectorAll('#panPad button, #viewCtl button')].filter(e => e.getBoundingClientRect().width > 0).map(e => Math.round(e.getBoundingClientRect().width)));
        ok(open2.length >= 8 && open2.every(w => w >= 44), `a tap on it brings the arrows and the camera buttons back, each 44 px or more (${open2.join(',')})`);
        const c0 = await p.evaluate(() => { const L = window.__lr; return L.R._debug.project(L.R._debug.provPt(L.S.game.players[L.S.viewer].home)); });
        await p.tap('#panPad [data-pan="1,0"]'); await sleep(1500);
        const c1 = await p.evaluate(() => { const L = window.__lr; return L.R._debug.project(L.R._debug.provPt(L.S.game.players[L.S.viewer].home)); });
        ok(c0 && c1 && Math.abs(c1[0] - c0[0]) > 8, `the ◀ arrow still moves the map (${c0 && Math.round(c0[0])} -> ${c1 && Math.round(c1[0])})`);
        await p.tap('#mapCtlBtn'); await sleep(300);
        ok((await p.evaluate(() => [...document.querySelectorAll('#panPad button, #viewCtl button')].filter(e => e.getBoundingClientRect().width > 0).length)) === 0, 'a second tap folds them away again');
      }
      // the top bar: labels a thumb's length away can read, nothing cut, every Caesar named, also once prices doubled
      await p.evaluate(() => { const L = window.__lr; L.S.game.inflation = 2; L.refresh(); }); await sleep(300);
      const top = await p.evaluate(() => { const on = e => e.getBoundingClientRect().width > 0; const t = document.querySelector('.top'); const kids = [...t.querySelectorAll('.stat, .vpChip, #who .chip, .ic button')].filter(on); const cut = kids.filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 0.5 || r.left < -0.5; }).map(e => e.id || e.className); const small = [...t.querySelectorAll('.stat small, .vpChip small, #seasonLbl')].filter(on).map(e => parseFloat(getComputedStyle(e).fontSize)); const chips = [...t.querySelectorAll('#who .chip')].map(c => { const s = [...c.querySelectorAll('span')].find(x => on(x) && x.innerText.trim()); return s ? s.innerText.trim() : ''; }); const who = document.querySelector('#who'); return { cut, minFont: Math.min(...small), chips, whoCut: who.scrollWidth > who.clientWidth + 1, h: Math.round(t.getBoundingClientRect().height) }; });
      ok(top.cut.length === 0 && !top.whoCut, `with "Prices ×2" nothing in the top bar is cut or pushed off (${top.cut.join(', ') || 'none'}${top.whoCut ? '; the Caesars\' strip is cut' : ''}; bar ${top.h} px high)`);
      ok(top.chips.length === 4 && top.chips.every(Boolean), `every Caesar in the top bar has a name beside his standard (${JSON.stringify(top.chips)})`);
      ok(top.minFont >= 10, `the smallest label in the top bar is 10 px or more (${top.minFont})`);
      // the rival tag: on the edge, and it says what it is
      await p.evaluate(() => { const L = window.__lr, c = L.R._debug.provPt(L.S.game.players[L.S.viewer].home); L.hideCard(); L.R._debug.view(0.2, 1.0, 0.3, c[0], c[2]); L.R._debug.snap(); }); await sleep(1500);
      const tag = await p.evaluate(() => { const L = window.__lr, r = L.R._debug.rival(); return r ? { x0: Math.round(r.x - r.w / 2), y0: Math.round(r.y - r.h / 2), w: Math.round(r.w), text: r.text || '' } : null; });
      if (tag) { ok(/^Nearest rival/.test(tag.text), `the rival tag says what it is: "Nearest rival: …" (it says: "${tag.text}")`); ok(tag.x0 <= 10 && tag.y0 <= 16, `it is pinned to the corner of the map, not floating over names (left ${tag.x0}, top ${tag.y0})`); await p.shot('2c-rival-tag'); }
      else ok(false, 'the rival tag shows when the nearest rival is off the screen');
      // the shop: when there is more below, the panel says so
      got = await stage(p, (st, s2, act, me) => st.turn === me && st.step === 'buy' && st.round >= 2);
      if (ok(!!got, 'my buy step')) {
        await idle(p); await sleep(600);
        await p.shot('3-shop');
        const shop = await p.evaluate(() => { const pn = document.querySelector('#panel'), m = document.querySelector('#panelMore'); const st = document.querySelector('#stage').getBoundingClientRect(); return { more: pn.scrollHeight > pn.clientHeight + 8, sign: !!m && m.getBoundingClientRect().height > 0 ? m.innerText : '', stage: Math.round(st.height), tiles: document.querySelectorAll('#panel .shop .tile').length }; });
        ok(!shop.more || /more/i.test(shop.sign), `when the shop runs on below the fold a sign says so (more below: ${shop.more}; sign: "${shop.sign}"; ${shop.tiles} tiles; map ${shop.stage} px)`);
        if (shop.sign) { await p.tap('#panelMore'); await sleep(600); ok(await p.evaluate(() => document.querySelector('#panel').scrollTop > 20), 'a tap on the sign scrolls the shop on'); await p.evaluate(() => { const pn = document.querySelector('#panel'); pn.scrollTop = pn.scrollHeight; }); await sleep(400); ok(!(await vis(p, '#panelMore')), 'at the bottom of the shop the sign is gone'); }
        // paving: the road button stays on after a road, and the camera stays where it is
        const rd = await p.evaluate(() => { const L = window.__lr, st = L.S.game, me = L.S.viewer, LR = L.LR; for (const x of LR.P) if (st.own[x.id] === me && st.city[x.id]) for (const q of x.adj) if (LR.isLegal(st, me, { t: 'road', a: x.id, b: q })) return { a: x.id, b: q }; return null; });
        if (rd) {
          await p.evaluate(r => { const L = window.__lr; L.S.buy = 'road'; L.S.roadFrom = null; L.refresh(); L.onTap({ kind: 'prov', id: r.a }); }, rd); await sleep(300);
          const c0 = await p.evaluate(r => { const L = window.__lr; return L.R._debug.project(L.R._debug.provPt(r.a)); }, rd);
          await p.evaluate(r => window.__lr.onTap({ kind: 'prov', id: r.b }), rd); await sleep(2600);
          const c1 = await p.evaluate(r => { const L = window.__lr; return { q: L.R._debug.project(L.R._debug.provPt(r.a)), buy: L.S.buy, more: L.LR.P.some(x => L.S.game.own[x.id] === L.S.viewer && x.adj.some(q => L.LR.isLegal(L.S.game, L.S.viewer, { t: 'road', a: x.id, b: q }))) }; }, rd);
          ok(c0 && c1.q && Math.hypot(c1.q[0] - c0[0], c1.q[1] - c0[1]) < 6, `after a road is paved the map stays where it was (moved ${c0 && c1.q ? Math.round(Math.hypot(c1.q[0] - c0[0], c1.q[1] - c0[1])) : '?'} px)`);
          ok(!c1.more || c1.buy === 'road', 'while more free roads can be paved, the Road button stays on for the next one');
        }
      }
      await p.done();
    },
    // ---- a battle on the phone: your own legion's label is whole, the result can be read ----
    async battle() {
      let p = null, staged = null;
      const info = () => p.evaluate(() => { const L = window.__lr, A = L.R._arena() && L.R._arena().debug(); return { on: L.R.arena(), busy: L.R.busy(), cap: A && A.cap ? A.cap.text : '', col: A && A.cap ? A.cap.color : '', step: L.S.game.step, win: !!(A && A.cap && A.cap.win) }; });
      for (let war = 0; war < 6 && !staged; war++) {
        if (p) await p.done(); p = await open({ arena: true }); await start(p);
        staged = await p.evaluate(() => { const L = window.__lr, LR = L.LR; let st = L.S.game; const me = L.S.viewer; let best = null;
          for (let k = 0; k < 30000 && st.phase === 'play'; k++) { const a = LR.botAction(st, st.turn); const s2 = LR.apply(st, st.turn, a); if (st.turn === me && s2.step === 'battle' && st.step !== 'battle' && s2.battle && !s2.battle.sea) { const na = LR.count(LR.units(s2, s2.battle.at, s2.battle.att)), nd = LR.count(LR.units(s2, s2.battle.at, s2.battle.def)); if (!best || Math.min(na, nd) > best.m) best = { m: Math.min(na, nd), st, a }; if (best.m >= 3) break; } st = s2; }
          if (!best || best.m < 2) return null; L.S.offerOpen = true; L.S.game = best.st; L.onState(); setTimeout(() => L.commit(best.st.turn, best.a), 600); return { round: best.st.round }; });
      }
      if (!ok(!!staged, 'a land battle of mine is staged')) { if (p) await p.done(); return; }
      for (let i = 0; i < 200; i++) { const s = await info(); if (s.on) break; if (s.busy) await p.evaluate(() => window.__lr.R.skip(false)); await sleep(300); }
      if (!ok((await info()).on, 'the battle scene opens')) return p.done();
      for (let i = 0; i < 100 && (await info()).busy; i++) { await p.evaluate(() => window.__lr.R.skip(false)); await sleep(300); }
      await sleep(2500);
      await p.shot('4-battle');
      const g = await p.evaluate(() => { const L = window.__lr, A = L.R._arena().debug(), sb = document.querySelector('#stage').getBoundingClientRect(), t = document.querySelector('#dockMin').getBoundingClientRect(); const R = (A.plateRects || []).map(r => ({ x0: r[0] + sb.left, y0: r[1] + sb.top, x1: r[0] + r[2] + sb.left, y1: r[1] + r[3] + sb.top, who: r[4] })); const hit = R.filter(r => t.width > 0 && r.x0 < t.right && r.x1 > t.left && r.y0 < t.bottom && r.y1 > t.top).map(r => r.who); const rb = [...document.querySelectorAll('#panel button')].find(x => /Retreat/.test(x.textContent)); return { n: R.length, hit, retreat: rb ? rb.textContent.trim() : '', off: rb ? rb.classList.contains('off') || rb.disabled : false }; });
      ok(g.n === 2 && g.hit.length === 0, `the Hide tab covers neither legion's label (${g.n} labels; covered: ${g.hit.join(', ') || 'none'})`);
      if (g.off) ok(/after/i.test(g.retreat), `a grey Retreat says when it can be used (it says: "${g.retreat}")`);
      // fight it out; the headline of the result is light on dark and whole
      await p.evaluate(() => { const b = [...document.querySelectorAll('#panel button')].find(x => /Fight to the end/.test(x.textContent)); if (b) b.click(); });
      let res = null; const t0 = Date.now();
      while (Date.now() - t0 < 120000) { const s = await info(); if (s.win) { res = s; await p.evaluate(() => { window.__lr.S.paused = true; }); await sleep(1500); break; } if (!s.on && !s.busy) break; if (s.busy) await p.evaluate(() => window.__lr.R.skip(false)); await sleep(250); }
      if (ok(!!res, 'the battle ends with a headline')) {
        const lum = c => { const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return -1; const n = parseInt(m[1], 16), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
        const L1 = lum(res.col), bg = lum('#34200a'), ratio = L1 < 0 ? 0 : (Math.max(L1, bg) + 0.05) / (Math.min(L1, bg) + 0.05);
        ok(ratio >= 4.5, `the result headline stands out from its plate: contrast ${ratio.toFixed(1)} to 1, 4.5 wanted ("${res.cap}", ${res.col})`);
        const cut = await p.evaluate(() => { const A = window.__lr.R._arena().debug(); return A.cap ? A.cap.cut : undefined; });
        ok(cut === false, `the headline is shown whole, on two lines if it must (${cut === undefined ? 'not measured' : cut ? 'cut with …' : 'whole'})`);
        await p.shot('4b-battle-result');
      }
      await p.evaluate(() => { window.__lr.S.paused = false; });
      await p.done();
    },
  };
  for (const s of WHICH) { if (!SECT[s]) { console.log('no such section: ' + s); fail++; continue; } console.log('--- ' + s + ' ---'); try { await SECT[s](); } catch (e) { ok(false, `${s}: the check itself broke: ${String(e && e.message || e).split('\n')[0]}`); } }
  ok(errs.length === 0, `no page errors (${errs.slice(0, 3).join(' | ') || 'none'})`);
  await b.close();
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
