// Regression (Andy, 2026-12-21, "In cryo: ... just focus on letting people know when things happen and what they did to
// trigger it"). The rule: every time something happens to the player, the screen says what happened and what caused it,
// at the moment it happens. Plays seeded games as the player at 1280x800 by clicking (helpers.move), records every
// state change (by wrapping CG.apply, which the screen calls for the player and the bots) and every piece of text that
// appears on screen (a MutationObserver), and checks, for the player (s0):
//   1. standing: every track change in a step shows on screen within 30 s, with the track's name and its reason
//      (the event's `why`); the end screen explains "Your score" line by line (the colours' cubes and your
//      secret goal; the Volcano update removed the endings) and the final number.
//   2. Czars: every seat change involving the player comes with a `czar` event that has a reason, and the screen shows
//      the seat's name and that reason.
//   3. new people: each wake-up is shown with its count ("2 colonists woke"); a round with none says "No colonists woke".
//   4. materials: the stash's metal is on screen ([data-stash="metal"]) and equals the state whenever the screen
//      settles on the player's turn; every stash change (metal, rare, artifacts, goods, food, oxygen, energy,
//      blueprints) comes with `stash` events whose amounts add up to the change, and each reason shows on screen.
//   5. replacing: at a build step the side panel has a scrap control for your buildings ([data-a="bmenu"]), and
//      Replace through the screen leaves the old building gone, the new one in its spot, and metal right
//      (before + half the old cost − the new cost).
//   6. placement: with a building picked, the ghost on the grid (#ghost) names the corner (NW/NE/SW/SE) and its
//      Aether (Æ); beside a Vault it says it is shielded; beside a Relay it names the Relay.
// Seeds are fixed. Do not loosen the checks or change the seeds to make a change pass.  node tests/regress-tell-why.js
// Needs Playwright and a static server (CG_URL, as the other browser tests).
const H = require('./helpers');
const fails = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

// record the screen's text over time, and every state change
async function instrument(pg) {
  await pg.evaluate(() => {
    const W = window; W.__seen = []; W.__applies = []; W.__stashBad = [];
    const vis = n => { const el = n.nodeType === 1 ? n : n.parentElement; return !!(el && el.isConnected && el.getClientRects().length); };
    // a long block (a whole panel redrawn) is recorded piece by piece, so each line in it counts on its own
    const rec = (n, d = 0) => { if (!n) return; const t = (n.textContent || '').replace(/\s+/g, ' ').trim(); if (t.length > 700 && d < 5 && n.children) { for (const c of n.children) rec(c, d + 1); return; } if (t.length >= 3 && t.length <= 700 && vis(n)) W.__seen.push({ t: performance.now(), x: t }); };
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') rec(m.target.parentElement); else { rec(m.target); for (const a of m.addedNodes) rec(a); } } })
      .observe(document.body, { subtree: true, childList: true, characterData: true });
    const snap = st => { const p = st.P.s0; return { tr: Object.assign({}, p.tr), stash: Object.assign({}, p.stash), bps: p.bps, cz: Object.assign({}, st.cz), round: st.round, over: st.over }; };
    const orig = W.CG.apply;
    W.CG.apply = function (st, who, a) {
      const n = orig.apply(this, arguments);
      if (!n.lastRefused) W.__applies.push({ t: performance.now(), b: snap(st), a: snap(n), ev: JSON.parse(JSON.stringify(n.ev || [])) });
      return n;
    };
  });
}
const settled = I => I && I.who === I.me && !I.busy && !I.modal && !I.over;
async function checkStashShown(pg) {
  return pg.evaluate(() => { const el = document.querySelector('[data-stash="metal"]'); const v = window.__cg.st.P.s0.stash.metal; if (!el || !el.getClientRects().length) return 'no visible [data-stash="metal"]'; const n = parseInt((el.textContent.match(/-?\d+/) || [])[0], 10); return n === v ? null : `shows ${el.textContent.trim()} but the stash holds ${v}`; });
}

(async () => {
  const b = await H.launch(); const errs = [];
  // ---------- A: a whole game as the player ----------
  {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=21'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); }); await pg.reload();
    await instrument(pg);
    await pg.click('#tNew');
    const stashBad = []; let lastKey = '';
    for (let i = 0; i < 12000; i++) {
      const I = await H.move(pg, false);
      if (!I || I.over) break;
      if (settled(I)) { const key = I.r + I.k; const st2 = await H.info(pg); if (settled(st2) && key !== lastKey) { lastKey = key; const bad = await checkStashShown(pg); if (bad) stashBad.push(`r${I.r} ${I.k}: ${bad}`); } }
      await pg.waitForTimeout(30);
    }
    await pg.waitForTimeout(2500);
    for (let i = 0; i < 30 && !(await pg.$('#mbox .bars')); i++) { await H.move(pg, false); await pg.waitForTimeout(200); }
    await pg.waitForTimeout(800);
    const endTxt = await pg.innerText('#mbox').catch(() => '');
    const R = await pg.evaluate(() => {
      const W = window, X = W.CG_DATA, st = W.__cg.st;
      const seen = W.__seen.map(s => ({ t: s.t, x: s.x.toLowerCase() }));
      const shown = (t0, needs) => seen.some(s => s.t >= t0 - 50 && s.t <= t0 + 30000 && needs.every(n => s.x.indexOf(String(n).toLowerCase()) >= 0));
      const shownRe = (t0, re) => seen.some(s => s.t >= t0 - 50 && s.t <= t0 + 30000 && re.test(s.x));
      const out = { track: [0, []], czar: [0, []], wake: [0, []], stash: [0, []], stashSum: [], applies: W.__applies.length };
      const RESW = { metal: 'metal', rare: 'rare', art: 'artifact', goods: 'goods', food: 'food', o2: 'water', energy: 'energy', bps: 'blueprint' };
      for (const A of W.__applies) {
        const me = A.ev.filter(e => e.s === 's0');
        for (const e of me.filter(e => e.t === 'track')) { out.track[0]++; if (!shown(A.t, [X.tracks[e.k].name, e.why])) out.track[1].push(`r${A.a.round} ${e.n > 0 ? '+' : ''}${e.n} ${X.tracks[e.k].name}: ${e.why}`); }
        for (const cz of X.CZ) {
          const was = A.b.cz[cz] || null, now = A.a.cz[cz] || null;
          if (was === now || (was !== 's0' && now !== 's0')) continue;
          out.czar[0]++;
          // every change of this seat in this step that involves you must have a reason on screen
          const es = A.ev.filter(x => x.t === 'czar' && x.cz === cz && (x.s === 's0' || x.from === 's0' || x.s === now));
          if (!es.length || es.some(x => !x.why)) { out.czar[1].push(`r${A.a.round} ${X.czars[cz].name}: ${was} -> ${now}, no czar event with a reason`); continue; }
          for (const e of es) if (!shown(A.t, [X.czars[cz].name, e.why])) { const late = seen.find(s => s.t >= A.t - 50 && s.x.indexOf(e.why.toLowerCase()) >= 0); out.czar[1].push(`r${A.a.round} ${X.czars[cz].name} (${e.how}, ${e.from || '-'} -> ${e.s || '-'}): "${e.why}" not on screen${late ? ` (it showed ${Math.round((late.t - A.t) / 1000)}s later as "${late.x.slice(0, 160)}")` : ''}`); }
        }
        const k = me.filter(e => e.t === 'wake').length;
        if (k) { out.wake[0]++; if (!shownRe(A.t, new RegExp('\\b' + k + ' colonists? woke'))) out.wake[1].push(`r${A.a.round}: ${k} woke, not shown with the count`); }
        else if (me.some(e => e.t === 'wakes' && !e.n) && !A.a.over) { /* your wake-up came and nobody was there (a round can open with others waking first) */ out.wake[0]++; if (!shownRe(A.t, /no colonists woke/)) out.wake[1].push(`r${A.a.round}: none woke, and the screen did not say so`); }
        const keys = ['metal', 'rare', 'art', 'goods', 'food', 'o2', 'energy', 'bps'];
        for (const r of keys) {
          const d = (r === 'bps' ? A.a.bps - A.b.bps : A.a.stash[r] - A.b.stash[r]);
          const evs = me.filter(e => e.t === 'stash' && e.k === r), sum = evs.reduce((a, e) => a + e.n, 0);
          if (d !== sum) out.stashSum.push(`r${A.a.round} ${r} changed by ${d}, stash events add up to ${sum}`);
          for (const e of evs) { out.stash[0]++; if (!e.why || !shown(A.t, [RESW[r], e.why])) out.stash[1].push(`r${A.a.round} ${e.n > 0 ? '+' : ''}${e.n} ${r}: ${e.why || '(no reason)'}`); }
        }
      }
      const fin = st.final ? st.final.find(x => x.s === 's0') : null;
      return Object.assign(out, { over: st.over, final: fin && fin.score, base: fin && window.CG.goalProgress(st, 's0').pts });
    });
    console.log(`game A: ${R.applies} steps, over ${R.over}`);
    const rep = (name, [n, bad]) => { ok(n > 0 && !bad.length, `${name}: ${n - bad.length} of ${n} shown with their reason${bad.length ? '; missing e.g. ' + bad.slice(0, 4).join(' | ') : ''}`); };
    rep('standing changes', R.track);
    rep('Czar seat changes involving you', R.czar);
    rep('wake-ups (and rounds with none)', R.wake);
    rep('stash changes', R.stash);
    ok(!R.stashSum.length, `every stash change has reasons that add up${R.stashSum.length ? ' (' + R.stashSum.length + ' do not, e.g. ' + R.stashSum.slice(0, 3).join(' | ') + ')' : ''}`);
    ok(!stashBad.length, `your stash metal is on screen and right at every turn${stashBad.length ? ': ' + stashBad.slice(0, 3).join(' | ') : ''}`);
    const et = (endTxt || '').replace(/\s+/g, ' ');
    ok(R.over && /your score/i.test(et) && R.final != null && new RegExp('\\b' + R.final + '\\b').test(et.slice(et.search(/your score/i))) && /secret goal/i.test(et) && /cubes/i.test(et) && new RegExp('\\b' + R.base + '\\b').test(et),
      `the end screen explains your score (colour lines and the secret goal, goal ${R.base}, final ${R.final}): ${et.slice(Math.max(0, et.search(/your score/i)), Math.max(0, et.search(/your score/i)) + 140) || et.slice(0, 120)}`);
  }
  // ---------- B: scrap, replace and the placement ghost ----------
  {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(H.URL + '?seed=22'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('cg:speed', '4'); localStorage.setItem('cg:fast', 'on'); localStorage.setItem('cg:toured', '1'); }); await pg.reload();
    await pg.click('#tNew');
    const toBuild = async () => { for (let i = 0; i < 4000; i++) { const I = await H.info(pg); if (settled(I) && I.k === 'build' && I.r >= 2) { const p = await pg.evaluate(() => window.__cg.st.P.s0.plots); if (!p) return true; } await H.move(pg, false); await pg.waitForTimeout(30); } return false; };
    ok(await toBuild(), 'reached a build step in round 2 or later');
    await pg.evaluate(() => { const U = window.__cg; U.st.P.s0.stash.metal = 30; U.bsel = null; U.render(); });
    await pg.waitForTimeout(300);
    // 5. scrap control in the build step, then Replace
    const menus = await pg.$$('#pbody [data-a="bmenu"]');
    ok(menus.length > 0, `the build step shows a scrap control for your buildings (${menus.length})`);
    let replaced = null;
    for (let i = 0; i < menus.length && !replaced; i++) {
      const ms = await pg.$$('#pbody [data-a="bmenu"]'); if (!ms[i]) break;
      const iid = await ms[i].getAttribute('data-iid');
      await ms[i].click(); await pg.waitForTimeout(250);
      const scrapTxt = await pg.textContent('#mbox [data-mb="scrap"]').catch(() => '');
      if (i === 0) ok(/scrap/i.test(scrapTxt) && /\+\s*\d+\s*metal/i.test(scrapTxt), `its sheet offers Scrap with the metal back: "${(scrapTxt || '').trim()}"`);
      const rep = await pg.$('#mbox [data-mb="replace"]:not([disabled])');
      if (!rep) { await pg.click('#mbox [data-mb="ok"]').catch(() => {}); await pg.waitForTimeout(200); continue; }
      await rep.click(); await pg.waitForTimeout(250);
      const opts = await pg.$$('#mbox [data-mb^="rep:"]');
      if (!opts.length) { await pg.click('#mbox [data-mb]').catch(() => {}); await pg.waitForTimeout(200); continue; }
      const bid = (await opts[0].getAttribute('data-mb')).slice(4);
      const pre = await pg.evaluate(([iid, bid]) => { const st = window.__cg.st, b = st.B[iid]; return { old: b.id, x: b.x, y: b.y, w: b.w, h: b.h, metal: st.P.s0.stash.metal, back: Math.floor(window.CG_DATA.buildings[b.id].cost / 2), cost: window.CG.costOf(Object.assign({}, st, { B: Object.fromEntries(Object.entries(st.B).filter(([k]) => k !== iid)) }), 's0', bid) }; }, [iid, bid]);
      await opts[0].click(); await pg.waitForTimeout(300);
      const cell = await pg.$('.cell.can');
      if (!cell) { ok(false, 'after choosing Replace, the grid lights where the new building can go'); break; }
      const bx = await cell.boundingBox(); await pg.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(600);
      const post = await pg.evaluate(([iid, bid, pre]) => { const st = window.__cg.st; const nb = Object.values(st.B).filter(b => b.owner === 's0' && b.id === bid && !(b.x + b.w <= pre.x || pre.x + pre.w <= b.x || b.y + b.h <= pre.y || pre.y + pre.h <= b.y)); return { gone: !st.B[iid], placed: nb.length > 0, metal: st.P.s0.stash.metal }; }, [iid, bid, pre]);
      replaced = { pre, post, bid };
      ok(post.gone && post.placed && post.metal === pre.metal + pre.back - pre.cost, `Replace ${pre.old} with ${bid}: old gone ${post.gone}, new in its spot ${post.placed}, metal ${pre.metal} + ${pre.back} − ${pre.cost} = ${post.metal}`);
    }
    if (!replaced) ok(false, 'Replace works from the build step (no building offered a replacement)');
    // 6. the ghost names the corner and the neighbours' effects
    await pg.evaluate(() => { const U = window.__cg; U.bsel = null; U.render(); });
    const setup = await pg.evaluate(() => {
      const U = window.__cg, st = U.st, CG = window.CG, N = 6, p = st.P.s0;
      const free = i => p.open[i] && !CG.occupant(st, 's0', i % N, Math.floor(i / N));
      const out = [];
      for (const kind of ['vault', 'relay']) {
        for (let i = 0; i < 36; i++) {
          if (!free(i) || out.some(o => o.cells.indexOf(i) >= 0)) continue; const x = i % N, y = Math.floor(i / N);
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([u, v]) => u >= 0 && v >= 0 && u < N && v < N && free(v * N + u));
          if (!nb.length) continue;
          const iid = 'bt' + kind; st.B[iid] = { iid, id: kind, owner: 's0', x, y, w: 1, h: 1, crew: [], dark: 0, half: 0, built: st.round };
          out.push({ kind, iid, cells: nb.map(([u, v]) => v * N + u) }); break;
        }
      }
      U.render(); return out;
    });
    const can = await pg.$$('.tb.can');
    ok(can.length > 0, 'a building can be picked to preview');
    for (const S of setup) {
      let txt = '';
      found: for (const cell of S.cells) for (const c of can) {
        await pg.evaluate(() => { window.__cg.bsel = null; window.__cg.render(); });
        const cs = await pg.$$('.tb.can'); const el = cs[can.indexOf(c)]; if (!el) continue; await el.click(); await pg.waitForTimeout(150);
        const g = await pg.$(`.cell[data-cell="${cell}"]`); if (!g) continue;
        const bx = await g.boundingBox(); await pg.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(150);
        const gh = await pg.$('#ghost:not(.bad)'); if (!gh) continue;
        txt = (await gh.textContent()).replace(/\s+/g, ' '); break found;
      }
      const corner = /\b(NW|NE|SW|SE)\b/.test(txt) && /Æ\s*\d/.test(txt);
      const nbOk = S.kind === 'vault' ? /shield|Vault keeps/i.test(txt) : /relay/i.test(txt);
      ok(corner && nbOk, `ghost beside a ${S.kind} names the corner and the ${S.kind}'s effect: "${txt.slice(0, 140)}"`);
    }
  }
  await b.close();
  console.log('page errors:', errs.length, errs.slice(0, 3));
  if (errs.length) fails.push('page errors');
  if (fails.length) { console.log(`FAIL: ${fails.length} check(s) failed: the screen does not yet tell the player what happened and why`); process.exit(1); }
  console.log('ok');
})();
