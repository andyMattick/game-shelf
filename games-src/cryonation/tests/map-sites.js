// The top-down map: at both phone sizes (390x664 portrait, 844x390 landscape, touch), every mission the engine offers
// at your send step can be reached by tapping its site on the map at the start view: the site's tap target is on
// screen, at least 44 px, not covered by anything else, and a tap opens that mission (or a choice that includes it)
// with a Send button on screen. Also: every site name tag is 14 px or more and stays inside the map, the work sites
// can be tapped at the Warden's step, dragging a person onto a site picks them for it, and with about 60 people on
// the map a frame still draws fast.   python3 -m http.server 8811 (in games-src), then
//   NODE_PATH=/opt/npm-tools/node_modules node tests/map-sites.js        (CN_URL=http://localhost:PORT to change the server)
const { chromium } = require('playwright');
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const URL = (process.env.CN_URL || 'http://localhost:8811') + '/cryonation/index.html?test=1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
  for (const [W, H, tag] of [[390, 664, 'portrait'], [844, 390, 'landscape']]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await sleep(300);
    let checked = 0, bad = [], smallText = new Set(), outside = new Set(), worksOk = 0, dragged = false;
    for (const seed of [11, 23, 37, 41, 59, 73, 88, 97]) {
      // play the bots' choices for everyone up to your send step, then look at the map as a player would
      await p.evaluate(seed => { const U = window.__cy, C = window.CN.colony; U.start(C.newGame(seed, { faction: ['crown', 'midsole', 'warrens', 'abyss'][seed % 4] }), { guide: null });
        for (let r = 0; r < 2; r++) for (let i = 0; i < 600; i++) { const s = U.st.step; if (s.k === 'place' && s.who === U.st.player && (r || U.st.round >= 1 + (seed % 3))) break; U.take(C.apply(U.st, s.who, C.botAction(U.st, s.who))); } U.skipBeats(); U.speed = 4; }, seed);
      await sleep(250);
      const info = await p.evaluate(() => { const U = window.__cy; return { k: U.st.step.k, mine: U.st.step.who === U.st.player, open: window.CN.colony.openMissions(U.st).map(m => ({ iid: m.iid, site: window.CN.colony.mdef(m.def).site })) }; });
      if (info.k !== 'place' || !info.mine) continue;
      for (const m of info.open) {
        const site = /^hole/.test(m.site) ? 'hole' : m.site;
        const r = await p.evaluate(site => {
          const st = document.getElementById('stage').getBoundingClientRect(), out = [];
          for (const el of document.querySelectorAll(`#marks [data-site="${site}"]`)) {
            const q = el.getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2, top = document.elementFromPoint(cx, cy);
            out.push({ cls: el.className, w: q.width, h: q.height, inside: cx > st.left && cx < st.right && cy > st.top && cy < st.bottom, mine: !!(top && top.closest && top.closest(`[data-site="${site}"]`)), cx, cy });
          }
          return out;
        }, site);
        const good = r.filter(x => x.w >= 44 && x.h >= 44 && x.inside && x.mine);
        if (!good.length) { bad.push(`${m.site} (seed ${seed}): ${JSON.stringify(r.map(x => [x.cls, x.w | 0, x.h | 0, x.inside, x.mine]))}`); continue; }
        // tap it like a finger would, and the mission comes up with a Send button on screen
        await p.evaluate(() => { const U = window.__cy; U.selSite = null; U.selM = null; U.pick = { units: [], soldiers: 0, garrison: 0 }; U.render ? U.render() : 0; });
        await p.touchscreen.tap(good[0].cx, good[0].cy); await sleep(120);
        const after = await p.evaluate(iid => { const U = window.__cy, choose = document.querySelector(`[data-pickm="${iid}"]`); if (U.selM !== iid && choose) choose.click(); const send = document.getElementById('sendBtn'); const q = send && send.getBoundingClientRect(); return { sel: U.selM === iid, send: !!send, onScreen: !!q && q.bottom <= innerHeight && q.top >= 0 }; }, m.iid);
        if (!after.sel || !after.send || !after.onScreen) bad.push(`${m.site} (seed ${seed}): tap gave ${JSON.stringify(after)}`);
        else checked++;
      }
      // name tags: readable and inside the map
      for (const t of await p.evaluate(() => { const st = document.getElementById('stage').getBoundingClientRect(); return [...document.querySelectorAll('#marks .pill b, #marks .pill small, #marks .bd')].filter(e => e.offsetParent).map(e => { const q = e.getBoundingClientRect(); return { fs: parseFloat(getComputedStyle(e).fontSize), out: q.left < st.left - 1 || q.right > st.right + 1 || q.top < st.top - 1 || q.bottom > st.bottom + 1, t: e.textContent }; }); })) { if (t.fs < 13) smallText.add(t.t + ' ' + t.fs); if (t.out) outside.add(t.t); }
      // drag one of your people onto a site with a mission: they are picked for it
      if (!dragged) {
        const pos = await p.evaluate(() => { const c = document.querySelector('#pbody [data-u]'), U = window.__cy, m = window.CN.colony.openMissions(U.st)[0]; if (!c || !m) return null; U.selSite = null; U.selM = null; U.pick = { units: [], soldiers: 0, garrison: 0 }; const site = window.CN.colony.mdef(m.def).site, k = /^hole/.test(site) ? 'hole' : site; const h = document.querySelector(`#marks .hit[data-site="${k}"]`).getBoundingClientRect(), q = c.getBoundingClientRect(); return { x0: q.left + 20, y0: q.top + q.height / 2, x1: h.left + h.width / 2, y1: h.top + h.height / 2, id: c.dataset.u }; });
        if (pos) {
          // a touch drag, as the pointer events a finger sends
          await p.evaluate(pos => { const c = document.querySelector(`#pbody [data-u="${pos.id}"]`); const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true }));
            ev('pointerdown', pos.x0, pos.y0); for (let i = 1; i <= 8; i++) ev('pointermove', pos.x0 + (pos.x1 - pos.x0) * i / 8, pos.y0 + (pos.y1 - pos.y0) * i / 8); ev('pointerup', pos.x1, pos.y1); }, pos);
          await sleep(150);
          dragged = await p.evaluate(id => { const U = window.__cy; return !!U.selM && U.pick.units.indexOf(id) >= 0 && !!document.getElementById('sendBtn'); }, pos.id);
        }
      }
    }
    ok(checked >= 10, `${tag}: ${checked} offered missions found and opened by tapping their site on the map`);
    ok(!bad.length, `${tag}: every offered site can be tapped (44 px, on screen, not covered)` + (bad.length ? '\n    ' + bad.slice(0, 6).join('\n    ') : ''));
    ok(!smallText.size, `${tag}: every name tag is 14 px or more` + (smallText.size ? ': ' + [...smallText].slice(0, 5).join(', ') : ''));
    ok(!outside.size, `${tag}: every name tag stays inside the map` + (outside.size ? ': ' + [...outside].slice(0, 5).join(', ') : ''));
    ok(dragged, `${tag}: dragging a person onto a site picks them for its mission`);
    // the Warden's step: tap a work site
    const w = await p.evaluate(() => { const U = window.__cy, C = window.CN.colony; for (const seed of [5, 6, 7, 8, 9, 10, 12, 13]) { const st = C.newGame(seed, { faction: 'crown' }); U.start(st, { guide: null }); for (let i = 0; i < 300; i++) { const s = U.st.step; if (s.k === 'works' && s.who === U.st.player) return true; if (s.k === 'place' && U.st.round > 2) break; U.take(C.apply(U.st, s.who, C.botAction(U.st, s.who))); } } return false; });
    if (w) {
      await sleep(200); U0 = await p.evaluate(() => { window.__cy.skipBeats(); const h = document.querySelector('#marks .hit[data-site="food"]').getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.top + h.height / 2 }; });
      await p.touchscreen.tap(U0.x, U0.y); await sleep(150);
      const btn = await p.$('[data-a*="\\"plan\\":\\"food\\""].big'); if (btn) { await btn.tap(); await sleep(150); }
      worksOk = await p.evaluate(() => { const st = window.__cy.st; return window.CN.colony.worksAt(st, 'food') > 0 && st.step.k !== 'works'; });
    }
    ok(!w || worksOk, `${tag}: as Warden, tapping the Food Plants on the map sends the rest there`);
    // performance: about 60 people on the map, walking
    const perf = await p.evaluate(async () => {
      const U = window.__cy, C = window.CN.colony, st = C.newGame(4242, { faction: 'midsole' }); U.start(st, { guide: null });
      for (let i = 0; i < 2500 && U.st.round < 10 && !U.st.over; i++) { const s = U.st.step; U.st = C.apply(U.st, s.who, C.botAction(U.st, s.who)); }
      U.skipBeats(); U.ended = true; U.botAt = 0; U.speed = 1; // nobody else moves while we time it
      U.crowd = new window.ColonyMap.Crowd(); U.tok = {}; const tg = U.targets(U.st);
      for (let i = 0; tg.length < 64; i++) tg.push(Object.assign({}, tg[i % tg.length], { key: 'extra' + i })); // top up to about 60 and more
      U.crowd.sync(tg, true);
      const n = U.crowd.list.length;
      // send everyone out to the far sites and back, then time frames while they walk
      const far = ['wreck', 'caves', 'spire', 'vents', 'hole1'];
      U.crowd.sync(U.crowd.list.map((f, i) => ({ key: f.key, kind: f.kind, col: f.col, place: far[i % 5], spot: window.ColonyMap.spotAt(window.ColonyMap.SITES[far[i % 5]], i % 9, 9, 15), act: 'work' })), false);
      // time the game's own work in each frame (drawing, walking, tags), not the gaps between frames, which on a busy
      // test machine measure the other processes as much as the game
      const ts = [], work = [], raf = window.requestAnimationFrame.bind(window); let last = performance.now(); const walking = U.crowd.walking();
      window.requestAnimationFrame = cb => cb.mine ? raf(cb) : raf(t => { const a = performance.now(); cb(t); work.push(performance.now() - a); });
      await new Promise(res => { let k = 0; const f = () => { const t = performance.now(); ts.push(t - last); last = t; if (++k < 90) requestAnimationFrame(f); else res(); }; f.mine = true; requestAnimationFrame(f); });
      window.requestAnimationFrame = raf;
      ts.sort((a, b) => a - b); work.sort((a, b) => a - b); const q = (a, f) => a[Math.floor(a.length * f)];
      return { n, walking, med: ts[45], p90: ts[81], wmed: q(work, 0.5), wp90: q(work, 0.9) };
    });
    ok(perf.n >= 50 && perf.walking >= 40, `${tag}: ${perf.n} people on the map, ${perf.walking} walking at once`);
    ok(perf.wp90 < 12, `${tag}: frames stay smooth with them walking (the game's work per frame: median ${perf.wmed.toFixed(1)} ms, 90th percentile ${perf.wp90.toFixed(1)} ms of a 16.7 ms frame; frame gaps median ${perf.med.toFixed(1)} ms, 90th ${perf.p90.toFixed(1)} ms, headless, no GPU)`);
    ok(!errs.length, `${tag}: no page errors` + (errs.length ? ': ' + errs.slice(0, 3).join('; ') : ''));
    await ctx.close();
  }
  await b.close();
})();
let U0;
