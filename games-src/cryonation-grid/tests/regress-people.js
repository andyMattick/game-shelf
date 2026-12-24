// Reported Dec 22, 2026: "make it more obvious what people I have to send? Make it more of a drag and drop? And their
// affiliations?" and "when we wake them up, all I should see is strength. I shouldn't know what their political
// affiliation is until they wake up." Holds:
//   engine: 1. nothing a sleeper's card, chips or words say changes when their faction does (without Personnel files)
//           2. the picks a bot or the game suggests don't change either   3. once awake, their leader knows their faction
//   browser (phones and desktop): 4. a wake card shows the job and strength, and no faction name, icon or colour
//           5. who woke is told with their faction, in a sheet that waits for you
//           6. while sending, every free person is in one tray on screen, with name, job, strength and faction by name
//           7. a person can be dragged to a building, to a mission, from one to another, and back out
// node tests/regress-people.js [--engine]
const { CG, D: X } = require('../tools/load.cjs')();
const TR = Object.keys(X.tracks), bad = []; const say = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL: ') + t); if (!ok) bad.push(t); };
const clone = o => JSON.parse(JSON.stringify(o)), Tl = CG.tell;
{
  let n = 0, leak = [], pk = [], kn = 0, unk = 0;
  for (let g = 0; g < 24; g++) {
    let st = CG.newGame(900 + g * 7, {}), guard = 0;
    while (!st.over && guard++ < 900 && st.round < 7) {
      const sp = st.step; if (!sp) break; const s = sp.who;
      if (sp.k === 'wake' && !st.reckoned && !(st.P[s].perks || []).includes('reader')) {
        const t = clone(st); for (const id of sp.opts) for (const c of [t.cands && t.cands[id], t.col[id]]) if (c) { c.loyal = TR[(TR.indexOf(c.loyal) + 1) % 4]; c.guess = TR[(TR.indexOf(c.guess) + 2) % 4]; }
        const words = q => JSON.stringify([CG.chips(q, s).filter(o => sp.opts.indexOf(o.key) >= 0), sp.opts.map(id => Tl.cand(q, s, id)), sp.opts.map(id => CG.knows ? CG.knows(q, CG.cand(q, id), s) : 'no')]);
        n++; if (words(st) !== words(t)) leak.push(`g${g} r${st.round}`);
        const p = q => JSON.stringify(CG.autoPicks(q, s, sp.opts, sp.n, 'dusk')); if (p(st) !== p(t)) pk.push(`g${g} r${st.round}`);
      }
      if (sp.k === 'commit') for (const c of CG.awake(st, s)) { kn++; if (!CG.knows || !CG.knows(st, c, s)) unk++; }
      const a = CG.botAction(st, s); st = CG.apply(st, s, a); if (st.lastRefused) break;
    }
  }
  say(n > 100 && !leak.length, `a sleeper's card says nothing about their faction (${n} wake-ups, ${leak.length} leak: ${leak.slice(0, 3)})`);
  say(!pk.length, `suggested and bot picks don't read a sleeper's faction (${pk.length} do)`);
  say(kn > 500 && !unk, `a leader knows the faction of everyone awake (${kn} looks, ${unk} unknown)`);
}
if (process.argv.includes('--engine')) process.exit(bad.length ? 1 : 0);
const H = require('./helpers.js'), OUT = process.env.SHOTS || '/tmp';
const names = TR.map(k => X.tracks[k].name).join('|'), icons = TR.map(k => X.tracks[k].icon).join('');
(async () => {
  const b = await H.launch();
  try {
    for (const [w, h] of [[393, 672], [375, 505], [390, 844], [1280, 800]]) {
      const m = w < 700, ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m }), pg = await ctx.newPage(), errs = [], cdp = await ctx.newCDPSession(pg), t = `${w}x${h}`; pg.on('pageerror', e => errs.push(e.message));
      await pg.goto(H.URL + '?seed=5'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); }); await pg.reload(); await pg.click('#tNew'); await pg.waitForTimeout(400);
      const mid = async sel => pg.evaluate(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, d = document.elementFromPoint(x, y); return d && (d === e || e.contains(d)) ? { x, y } : null; }, sel);
      const drag = async (from, to, shot) => { // a finger on phones, a mouse on a computer
        const a = await mid(from), z = await mid(to); if (!a || !z) return `can't reach ${!a ? from : to}`;
        const go = async f => { for (let i = 1; i <= 8; i++) { await f(a.x + (z.x - a.x) * i / 8, a.y + (z.y - a.y) * i / 8); await pg.waitForTimeout(16); } };
        const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        if (m) { await T('touchStart', a.x, a.y); await go((x, y) => T('touchMove', x, y)); } else { await pg.mouse.move(a.x, a.y); await pg.mouse.down(); await go((x, y) => pg.mouse.move(x, y)); }
        if (shot) await pg.screenshot({ path: `${OUT}/people-${w}-drag.png` });
        if (m) await T('touchEnd'); else await pg.mouse.up(); await pg.waitForTimeout(450); return '';
      };
      let wk = 0, wkBad = [], told = 0, tray = 0, trayBad = [], dr = null, shots = {}; const t0 = Date.now();
      while (Date.now() - t0 < 100000) {
        const I = await H.info(pg); if (!I || I.over || I.r > 3 || (dr && told && wk > 4)) break;
        const r = await pg.evaluate(([names, icons]) => {
          const q = [...document.querySelectorAll('.wcard:not(.fixed)')].filter(e => e.getClientRects().length), rx = new RegExp(names + '|loyal|maybe|seems|green|brown|blue|\\bred\\b', 'i');
          const why = q.map(e => { const s = e.outerHTML; if (rx.test(s.replace(/style="[^"]*"/g, ''))) return 'names a side'; if ([...e.textContent].some(c => icons.includes(c))) return 'side icon'; if (!/strength/i.test(e.textContent)) return 'no strength'; if (e.scrollWidth > e.clientWidth + 1) return 'cut'; return ''; }).filter(Boolean);
          if (window.CG.perk(window.__cg.st, window.__cg.me(), 'reader')) why.length = 0; // (the Personnel files gift lets you read sleepers)
          const rv = [...document.querySelectorAll('#mbox .woke')].filter(e => e.getClientRects().length); return { n: q.length, why, cols: window.CG.perk(window.__cg.st, window.__cg.me(), 'reader') ? 0 : new Set(q.filter(e => !e.classList.contains('on')).map(e => getComputedStyle(e).boxShadow)).size, rv: rv.length, rvok: rv.every(e => new RegExp(names).test(e.textContent)) };
        }, [names, icons]);
        if (r.n) { wk++; if (r.why.length || r.cols > 1) wkBad.push(`r${I.r} ${r.why[0] || 'colours differ'}`); if (!shots.w || (!shots.w2 && I.r >= 1 && !I.modal)) { shots[shots.w ? 'w2' : 'w'] = 1; await pg.screenshot({ path: `${OUT}/people-${w}-wake${I.r}.png` }); } }
        if (r.rv && r.rvok) { if (!told) { await pg.waitForTimeout(300); await pg.screenshot({ path: `${OUT}/people-${w}-told.png` }); } told++; }
        if (I.k === 'commit' && I.who === I.me && !I.modal && !I.busy && !dr) {
          await pg.waitForTimeout(200);
          const v = await pg.evaluate(([names]) => { const CG = window.CG, st = window.__cg.st, me = I => I; const T = document.querySelector('.tray'); if (!T) return { bad: ['no tray'] }; const R = T.getBoundingClientRect(), bad = []; const s = st.step.who, free = CG.awake(st, s).filter(c => CG.canWork(st, c) && !(st.step.forced || {})[c.id]);
            if (R.top < 0 || R.bottom > innerHeight + 1) bad.push(`tray off screen (${Math.round(R.top)}-${Math.round(R.bottom)})`);
            for (const c of free) { const e = T.querySelector(`[data-cid="${c.id}"]`); if (!e) { bad.push('missing ' + c.name); continue; } const x = e.textContent; if (!x.includes(c.name.split(' ')[0]) || !x.includes(window.CG_DATA.specs[c.spec].name) || !x.includes(window.CG_DATA.tracks[c.loyal].name) || !/[●○]/.test(x)) bad.push('card says too little: ' + x); for (const p of e.querySelectorAll('b,span')) if (p.scrollWidth > p.clientWidth + 1 && getComputedStyle(p).display !== 'inline') bad.push('cut: ' + p.textContent); }
            const seen = [...T.querySelectorAll('.cc')].filter(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }).length; if (seen < Math.min(4, free.length)) bad.push(`only ${seen} on screen`);
            const go = document.querySelector('[data-a="sendplan"]').getBoundingClientRect(); if (go.bottom > innerHeight + 1) bad.push('Send is off screen'); return { bad, n: free.length }; }, [names]);
          tray++; trayBad = v.bad; await pg.screenshot({ path: `${OUT}/people-${w}-send.png` });
          const plan = () => pg.evaluate(() => Object.assign({}, window.__cg.plan)); dr = [];
          await pg.click('[data-a="clearplan"]').catch(() => {}); await pg.waitForTimeout(150);
          const S = await pg.evaluate(() => { const st = window.__cg.st, CG = window.CG, s = st.step.who, b = CG.blds(st, s).filter(b => !CG.isDark(st, b)), c = [...document.querySelectorAll('.tray .cc:not(.off)')].map(e => e.dataset.cid); return { b: b.map(x => x.iid), c, m: [...document.querySelectorAll('[data-a="train"]:not(.full)')].map(e => e.dataset.spec) }; });
          const [c1, c2] = S.c, B = i => `.bt[data-iid="${S.b[i]}"]`, C = c => `.tray .cc[data-cid="${c}"]`, M = `[data-a="train"][data-spec="${S.m[0]}"]`; const chk = async (what, e, c, want) => { const p = (await plan())[c]; if (e || (want === 'rest' ? p && p !== 'rest' : p !== want)) dr.push(`${what}: ${e || p}`); };
          await chk('to a building', await drag(C(c1), B(0), 1), c1, 'b:' + S.b[0]);
          if (S.b.length > 1) await chk('building to building', await drag(`${B(0)} i[data-cid="${c1}"]`, B(1)), c1, 'b:' + S.b[1]);
          if (S.m.length) { const e = await drag(C(c2), M), p = (await plan())[c2]; if (e || !new RegExp('^t:[^:]+:' + S.m[0] + '$').test(p || '')) dr.push(`to a lesson: ${e || p}`); }
          await chk('back out', await drag(`${B(S.b.length > 1 ? 1 : 0)} i[data-cid="${c1}"]`, '.tray'), c1, 'rest');
          if (!S.m.length) dr = null;
        }
        await H.move(pg, m); await pg.waitForTimeout(30);
      }
      say(wk >= 2 && !wkBad.length, `${t}: a sleeping person shows job and strength, never their side (${wk} looks, ${wkBad.length} wrong: ${[...new Set(wkBad)].slice(0, 2).join(' | ')})`);
      say(told > 0, `${t}: who woke, and whose side they are on, waits for you (${told})`);
      say(tray > 0 && !trayBad.length, `${t}: everyone you can send is in a tray you can see (${[...new Set(trayBad)].slice(0, 3).join(' | ')})`);
      say(dr && !dr.length, `${t}: people drag to buildings, lessons and back (${(dr || ['not reached']).join(' | ')})`); say(!errs.length, `${t}: no page errors ${errs.slice(0, 1)}`);
      await ctx.close();
    }
  } finally { await b.close(); }
  process.exit(bad.length ? 1 : 0);
})();
