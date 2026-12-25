// What a first-time player and a picture judge found on Dec 25, 2026, as checks (a phone held upright unless said).
//   NODE_PATH=$(npm root -g) node tests/fresh-test.js        SHOTS=<dir> saves fresh-*.jpg there (3D board).
// Both gangs against the bot posse, the short chase, as the first-time player rode it. One browser, one page at a time.
//   A. a normal phone turn: the board has the room, "👉 Now" and the first ride show without scrolling, the rides come
//      before the band, the tricks, bribes and Share money (those two fold to one row), my three rider cards fit;
//   B. the way out: a band with fares is shown a ride that gets closer (the 💡 line names the way ride by ride, a ride
//      in Best rides is marked, its card counts down), counted with what the band can ride;
//   C. a catch has its own card, and is told in the round it happened in; one count of rounds left;
//   D. while the posse rides, no line names a lawman the caption is not on;
//   E. the reports banner on a phone is one line and counts only reports that say something.
const { chromium } = require('playwright'); const kit = require('./play-kit.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; return c; };
const W = 390, H = 844;
(async () => {
  const b = await kit.launch(chromium), errs = [];
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    const shot = kit.shooter(p, 'fresh-'), has = (sel, ms) => p.waitForSelector(sel, { state: 'visible', timeout: (ms || 5000) * kit.SLOW }).then(() => true).catch(() => false);
    const fresh = () => p.evaluate(() => { __jj.S.gsel = null; __jj.S.gplan = null; __jj.S.choice = null; __jj.S.vCache = null; __jj.refresh(); });
    let startBtn = null;
    await kit.start(p, { side: 'j', short: true, speed: 0.3, fast: true, touch: true, gl: !!kit.SHOTS, title: async () => { startBtn = await p.evaluate(() => { const r = document.querySelector('#startBots').getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight }; }); await shot('0-start'); } });
    ok(startBtn && startBtn.bottom <= startBtn.vh, `G: the start screen shows "Ride out" without scrolling (its foot at ${startBtn && startBtn.bottom} of ${startBtn && startBtn.vh} px)`);
    ok(await kit.myTurn(p), 'phone: both gangs: my first move');

    // ---- A. a normal phone turn ----
    const A = await p.evaluate(() => { const q = s => document.querySelector(s), r = e => e && e.getBoundingClientRect(), dock = r(q('#dock')), now = r(q('#hint .now')), ride = r(q('#rideList button[data-to]')), stage = r(q('#stage'));
      const inView = x => !!x && x.top >= dock.top - 1 && x.bottom <= Math.min(dock.bottom, innerHeight) + 1;
      const kids = [...q('#panel').children].map(e => e.id || e.className.split(' ')[0]);
      const own = [...document.querySelectorAll('#riders .rc')].slice(0, 3).map(e => { const x = r(e), t = [...e.querySelectorAll('.nm .n1, .nm small')]; return { right: Math.round(x.right), cut: t.some(y => y.scrollWidth > y.clientWidth + 1 || y.scrollHeight > y.clientHeight + 1), text: e.textContent.trim() }; });
      const vis = e => e.offsetWidth > 0 && e.offsetHeight > 0;
      return { stage: Math.round(stage.height), now: inView(now), ride: inView(ride), gap: now && ride ? Math.round(ride.top - now.bottom) : null, kids, own,
        give: q('#giveBox') ? [...q('#giveBox').querySelectorAll('button.give')].filter(vis).length : -1, bribe: q('#bribeBox') ? [...q('#bribeBox').querySelectorAll('button.opt')].filter(vis).length : -1 }; });
    await shot('A-normal-turn');
    ok(A.stage >= 380, `A: the board is ${A.stage} px of ${H} tall on my move (was about 335; the judge asked for about half the screen)`);
    ok(A.now && A.ride, `A: "👉 Now" (${A.now ? 'in view' : 'NOT in view'}) and the first ride in Best rides (${A.ride ? 'in view' : 'NOT in view'}) show without scrolling`);
    ok(A.gap != null && A.gap >= 0 && A.gap <= 60, `A: the first ride is ${A.gap} px under the "Now" line (the band, tricks, bribes and Share money come after: ${A.kids.join(', ')})`);
    ok(A.kids.indexOf('rideList') >= 0 && A.kids.indexOf('rideList') < A.kids.indexOf('bandBox'), 'A: Best rides stands before the band box');
    ok(A.give === 0 && (A.bribe <= 0), `A: Share money (${A.give} buttons open) and bribes (${A.bribe}) are folded to one row each`);
    if (await has('#giveBox .foldBtn', 2000)) { await p.evaluate(() => document.querySelector('#giveBox .foldBtn').click()); ok(await p.waitForFunction(() => document.querySelectorAll('#giveBox button.give').length === 6, null, { timeout: 5000 }).then(() => true).catch(() => false), 'A: a tap on its row opens the six Share money buttons'); await p.evaluate(() => document.querySelector('#giveBox .foldBtn').click()); }
    else ok(false, 'A: Share money has a row that opens it');
    ok(A.own.length === 3 && A.own.every(x => x.right <= W && !x.cut), `A: my three rider cards fit the screen, nothing cut: ${A.own.map(x => `"${x.text.replace(/\s+/g, ' ')}"${x.cut ? ' (cut)' : ''} to ${x.right}`).join(' | ')}`);

    // ---- B. the way out ----
    // Jesse's gang holds fares (each of the four ways out in turn), rides horses, has no tickets; at every stop tried the lawmen are far
    const B = await p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG, H2 = window.JJGHelp, T = window.JJTell, sec = g.secret, who = [0, 1, 2], out = { tried: 0, noHint: [], noMark: [], noDown: [], sample: null };
      for (const r of who) { sec.dest[r] = 'sf'; sec.mt[r] = true; sec.nc[r] = false; sec.nh[r] = false; sec.tk[r] = { h: 0, s: 0, t: 0, b: 0, f: 0 }; sec.carry[r] = 50; }
      g.slot = g.opts.rounds - 3; // four rounds left: getting out is the business now (with many left the hint still says rob first)
      const law = () => g.pieces.slice(1).map(q => q.pos), seat = { side: 'j', mine: who };
      for (const dk of G.DESTS) for (const s of J.JJ.MAP.stops) { for (const r of who) sec.dest[r] = dk; if (G.EXIT_OF[s.id] || Math.min(...law().map(l => J.JJ.D[l][s.id])) < 4) continue; const dEx = Math.min(...G.EXITS[dk].stops.map(x => J.JJ.D[s.id][x])); if (dEx < 2 || dEx > 6) continue;
        for (const r of who) sec.pos[r] = s.id; J.S.vCache = null; const v = J.hv(); out.tried++;
        const adv = H2.advice(v, 'j', { riders: who, who })[0], list = H2.rideOptions(v, who, {}), legs = G.groupLegs(g, sec, who).filter(L => L.tk !== 'b');
        if (!adv || !/way out/i.test(adv.text) || !legs.some(L => L.to === adv.to)) out.noHint.push(s.name + ': ' + (adv ? adv.text : 'no hint'));
        const m = list.find(x => x.way); if (!m || list[0] !== m) out.noMark.push(s.name);
        const best = legs.map(L => ({ L, t: (T.ride(v, seat, who, { to: L.to, tk: L.tk }).find(l => l.k === 'step') || {}).t || '' })), down = best.filter(x => /(\d+) moves? away → (\d+)/.test(x.t) && +RegExp.$2 < +RegExp.$1);
        const stashOnWay = m && !best.some(x => x.L.to === m.to && x.t) && G.safeOpen(v, sec, m.to); // the way's first ride ends in a safehouse: its card is about the stash, not the count
        if (!down.length && !stashOnWay) out.noDown.push(s.name + ': ' + best.map(x => x.L.to + x.L.tk + ' ' + x.t.replace(/^.*?: /, '')).join(' / '));
        else if (!out.sample && down.length) out.sample = { at: s.id, dk, name: s.name, hint: adv && adv.text, line: down[0].t }; }
      if (out.sample) { for (const r of who) { sec.pos[r] = out.sample.at; sec.dest[r] = out.sample.dk; } }
      return out; });
    ok(B.tried >= 8 && !B.noHint.length, `B: at ${B.tried} stops 2 to 6 moves from the exit, the 💡 line names the way out and its first ride is lit${B.noHint.length ? `: not at ${B.noHint.length}, e.g. ${B.noHint[0]}` : ''}`);
    ok(B.tried >= 8 && !B.noMark.length, `B: Best rides marks the ride that starts the way out, first in the list${B.noMark.length ? `: not at ${B.noMark.length}, e.g. ${B.noMark.slice(0, 3).join(', ')}` : ''}`);
    ok(B.tried >= 8 && !B.noDown.length, `B: some ride's card counts the exit down ("N moves away → N-1"; or the way's first ride is into a safehouse, whose card is about the stash)${B.noDown.length ? `: none at ${B.noDown.length}, e.g. ${B.noDown[0]}` : `, e.g. at ${B.sample && B.sample.name}: "${B.sample && B.sample.line}"`}`);
    await fresh();
    const B2 = await p.evaluate(() => ({ line: (document.querySelector('#coachLine .go2') || {}).textContent || '', first: (document.querySelector('#rideList button[data-to]') || {}).textContent || '', way: !!document.querySelector('#rideList button[data-to].way') }));
    ok(/way out/i.test(B2.line) && B2.way && /way out/.test(B2.first), `B: on the screen: the hint "${B2.line.slice(0, 90)}…", the first ride "${B2.first.slice(0, 70)}…"`); await shot('B-way-out');
    // a band that can't make it says so plainly: on foot, far from the exit, two rounds left
    const B3 = await p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG, sec = g.secret, who = [0, 1, 2]; for (const r of who) sec.dest[r] = 'sf'; const far = J.JJ.MAP.stops.map(s => s.id).filter(id => Math.min(...G.EXITS.sf.stops.map(x => J.JJ.DW[id][x])) >= 6 && Math.min(...g.pieces.slice(1).map(q => J.JJ.D[q.pos][id])) >= 4)[0];
      for (const r of who) { sec.pos[r] = far; sec.mt[r] = false; } g.slot = g.opts.rounds - 1; J.S.vCache = null; const t = window.JJGHelp.advice(J.hv(), 'j', { riders: who, who })[0].text; g.slot = 1; for (const r of who) sec.mt[r] = true; J.S.vCache = null; return t; });
    ok(/too far/i.test(B3) && /\d+ moves/.test(B3), `B: too far to make it: the hint says so, with the numbers: "${B3.slice(0, 150)}"`);


    // ---- F. the smaller findings, each on the screen or in the words the screen is built from ----
    const soft = (pr, dflt) => pr.catch(e => { console.log('     (the page stopped here: ' + e.message.split('\n')[0].slice(0, 140) + ')'); return dflt; }); // a check that can't run on the old game fails, it doesn't end the run
    const setBand = o => p.evaluate(o2 => { const J = __jj, g = J.S.game, sec = g.secret; for (const r of [0, 1, 2]) { sec.dest[r] = null; sec.mt[r] = o2.mt !== false; sec.nc[r] = false; sec.nh[r] = false; sec.carry[r] = o2.carry || 0; sec.tk[r] = { h: 0, s: 0, t: 0, b: 0, f: o2.f || 0 }; if (o2.at != null) sec.pos[r] = o2.at; } g.slot = 1; J.S.gsel = null; J.S.gplan = null; J.S.choice = null; J.S.vCache = null; J.refresh(); }, o || {});
    // L8, L16: looking for work: the hint's job has no lawman on it and its ride is lit; a ride says which job it nears
    await setBand({});
    const F8 = await soft(p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG, H2 = window.JJGHelp, sec = g.secret, who = [0, 1, 2], keep = g.pieces[1].pos, out = { found: 0, stillNamed: [], notLit: [], near: 0, lists: 0 };
      for (const s of J.JJ.MAP.stops) { if (out.found >= 8) break; g.pieces[1].pos = keep; if (g.pieces.slice(1).some(q => q.pos === s.id)) continue; for (const r of who) sec.pos[r] = s.id; J.S.vCache = null; let v = J.hv();
        const a = H2.advice(v, 'j', { riders: who, who }).find(x => x.k === 'job'); if (!a) continue; const j = g.jobs.find(q => a.text.includes(H2.jobName(q))); if (!j) continue; out.found++;
        const list = H2.rideOptions(v, who, {}); out.lists++; if (list.some(x => /→ .*(more|there)/.test(x.text))) out.near++;
        if (!G.groupLegs(g, sec, who).some(L => L.to === a.to)) out.notLit.push(s.name + ' → ' + J.JJ.MAP.stops[a.to].name);
        g.pieces[1].pos = j.stop; J.S.vCache = null; v = J.hv(); const b2 = H2.advice(v, 'j', { riders: who, who }).find(x => x.k === 'job'); if (b2 && b2.text.includes(H2.jobName(j))) out.stillNamed.push(b2.text.slice(0, 80)); }
      g.pieces[1].pos = keep; J.S.vCache = null; return out; }), { found: 0, stillNamed: [], notLit: [], near: 0, lists: 0 });
    await p.evaluate(() => { __jj.S.vCache = null; });
    ok(F8.found >= 3 && !F8.stillNamed.length, `F (L8): with a lawman put on the job the hint named, the hint names another (${F8.found} places tried)${F8.stillNamed.length ? `: still named at ${F8.stillNamed.length}, e.g. "${F8.stillNamed[0]}"` : ''}`);
    ok(F8.found >= 3 && !F8.notLit.length, `F (L8): the hint's tap goes to a lit stop, the first ride of the way to the job${F8.notLit.length ? `: not at ${F8.notLit.length}, e.g. ${F8.notLit[0]}` : ''}`);
    ok(F8.lists >= 3 && F8.near === F8.lists, `F (L16): with no job one ride away, a ride in the list says which job it brings nearer (${F8.near} of ${F8.lists} lists)`);
    // L9: horse first, and the walk says what it is for
    await setBand({ at: await p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG; return J.JJ.MAP.stops.map(s => s.id).find(id => !G.jobAt(g, id) && Math.min(...g.pieces.slice(1).map(q => J.JJ.D[q.pos][id])) >= 4 && J.JJ.ADJ.h[id].some(t => !G.jobAt(g, t) && !G.EXIT_OF[t])); }) });
    await p.evaluate(() => { const J = __jj, G = window.JJG, g = J.S.game, d = J.uiNow().dests.find(q => q.modes.includes('h') && q.modes.includes('w') && !G.jobAt(g, q.to)); if (d) J.onTap({ stop: d.to }); });
    const F9 = await has('#choiceBox', 4000) ? await p.evaluate(() => [...document.querySelectorAll('#choiceBox .opt.two:not(#choiceCancel)')].map(e => e.textContent.replace(/\s+/g, ' ').trim())) : [];
    ok(F9.length >= 2 && /^Horse/i.test(F9[0]) && F9.some(t => /^On foot/i.test(t) && /only to hide a horse/.test(t)), `F (L9): a stop both a horse and a walk reach: Horse is the first button, and On foot says what it is for: ${F9.map(t => `"${t.slice(0, 60)}"`).join(' | ')}`); await shot('F-horse-first');
    // L13: a bribe paid this round stays said until the band rides
    await p.evaluate(() => { const J = __jj, g = J.S.game, sec = g.secret; J.S.choice = null; sec.bribes = sec.bribes || []; sec.bribes.push({ slot: g.slot, at: sec.pos[0], kind: 'lie', who: [0, 1, 2], cost: 100, turn: 4 }); J.S.vCache = null; J.refresh(); });
    const F13 = await p.evaluate(() => { const e = document.querySelector('#panel .note.paid'); const t = e ? e.textContent : ''; const b = __jj.S.game.secret.bribes; b.pop(); __jj.S.vCache = null; __jj.refresh(); return t; });
    ok(/false story/i.test(F13) && /\$100/.test(F13), `F (L13): a false story paid this round: a line in the dock says so: "${F13.slice(0, 90)}"`);
    // L20: every ride within reach and a double ride that ends clear: the hint names both rides, and its tap turns Double ride on
    // (the lawmen are stood one trail from each stop the band can ride to, so every single ride lands within reach)
    const F20 = await soft(p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG, H2 = window.JJGHelp, sec = g.secret, who = [0, 1, 2], A = J.JJ.ADJ.h, keep = g.pieces.map(q => q.pos); window.__lawKeep = keep; for (const r of who) sec.tk[r].f = 2;
      const far = J.JJ.MAP.stops.map(x => x.id);
      for (const s of J.JJ.MAP.stops) { if (G.jobAt(g, s.id) || G.EXIT_OF[s.id]) continue; for (const r of who) sec.pos[r] = s.id;
        const away = far.filter(x => J.JJ.D[x][s.id] >= 7).slice(0, 5); if (away.length < 5) continue; away.forEach((x, k) => { g.pieces[k + 1].pos = x; }); J.S.vCache = null;
        const ds = [...new Set(G.groupLegs(g, sec, who).filter(L => L.tk !== 'b').map(L => L.to))]; if (!ds.length) continue;
        const D1 = J.JJ.D, cand = far.filter(c => c !== s.id && !ds.includes(c) && ds.some(d => D1[c][d] === 1)), spots = []; let left = ds.slice();
        while (left.length && spots.length < 5) { let best = null, bn = 0; for (const c of cand) { if (spots.includes(c)) continue; const n = left.filter(d => D1[c][d] === 1).length; if (n > bn) { bn = n; best = c; } } if (!best) break; spots.push(best); left = left.filter(d => D1[best][d] !== 1); }
        if (left.length) continue; while (spots.length < 5) spots.push(away[spots.length]);
        spots.forEach((c, k) => { g.pieces[k + 1].pos = c; }); J.S.vCache = null; const a = H2.advice(J.hv(), 'j', { riders: who, who })[0];
        if (a && a.k === 'risk' && /Double ride/.test(a.text)) { J.S.gsel = null; J.S.gplan = null; J.refresh(); return a.text; } }
      keep.forEach((x, k) => { g.pieces[k].pos = x; }); J.S.vCache = null; return ''; }), '');
    ok(/Double ride: .+ to .+, then .+ to .+/.test(F20), `F (L20): the Double ride hint names both rides: "${F20.slice(0, 150)}"`);
    if (F20 && await has('#coachLine .go2', 3000)) { await p.evaluate(() => document.querySelector('#coachLine .go2').click()); ok(await p.waitForFunction(() => { const b = document.querySelector('#freshBtn'); return b && b.getAttribute('aria-pressed') === 'true'; }, null, { timeout: 4000 }).then(() => true).catch(() => false), 'F (L20): a tap on that hint turns Double ride on'); }
    else ok(false, 'F (L20): a tap on that hint turns Double ride on (no such hint on the screen)');
    await p.evaluate(() => { const g = __jj.S.game; (window.__lawKeep || []).forEach((x, k) => { g.pieces[k].pos = x; }); __jj.S.gplan = null; __jj.S.vCache = null; __jj.refresh(); });
    // L11: the ride list's stash figure counts the horses being bought
    const F11 = await soft(p.evaluate(() => { const J = __jj, g = J.S.game, G = window.JJG, H2 = window.JJGHelp, sec = g.secret, who = [0, 1, 2]; const safe = G.openSafes(g, sec)[0], at = J.JJ.ADJ.h[safe].find(t => !g.pieces.slice(1).some(q => q.pos === t));
      for (const r of who) { sec.pos[r] = at; sec.mt[r] = false; sec.carry[r] = 500; sec.tk[r].f = 0; } J.S.vCache = null; const v = J.hv(), num = L => { const x = L.find(q => q.to === safe); return x ? +((x.text.match(/stash \$([\d,]+)/) || [])[1] || '').replace(/,/g, '') : null; };
      return { a: num(H2.rideOptions(v, who, {})), b: num(H2.rideOptions(v, who, { buy: true })), horse: G.MONEY.horse, safe, at }; }), {});
    ok(F11.a != null && F11.b === F11.a - 3 * F11.horse, `F (L11): three riders buying horses ($${F11.horse} each): the list's safehouse line goes from "stash $${F11.a}" to "stash $${F11.b}", as the ride's card counts it`);
    // L2: fares bought at the safehouse: a line names the exit and the stop
    await p.evaluate(() => { const J = __jj, g = J.S.game, sec = g.secret; for (const r of [0, 1, 2]) sec.mt[r] = true; J.S.gsel = null; J.S.gplan = null; J.S.vCache = null; J.refresh(); });
    await p.evaluate(sf => __jj.onTap({ stop: sf }), F11.safe);
    if (await has('#choiceBox', 4000)) await p.evaluate(() => { const c = document.querySelector('#choiceBox .opt.two:not(#choiceCancel):not([data-rob]):not([data-brk]):not(.off)'); if (c) c.click(); });
    const F2 = await p.waitForFunction(() => { const t = ((__jj.S.flowLog || []).map(x => x.text).join(' | ') + ' | ' + document.querySelector('#toasts').textContent); const m = t.match(/The way out to [^|]*/); return m ? m[0] : (__jj.S.game.secret.dest[0] && !__jj.R.busy() && window.__f2 && Date.now() - window.__f2 > 3000 ? 'none' : (window.__f2 = window.__f2 || Date.now(), false)); }, null, { timeout: 20000 * kit.SLOW, polling: 100 }).then(h => h.jsonValue()).catch(() => 'no fares bought');
    ok(/The way out to .+ is the track at /.test(F2), `F (L2): fares bought: a line names the exit's stop: "${String(F2).slice(0, 120)}"`);
    await kit.myTurn(p, 60000);
    // LOOKS 12: the help sheet is short first
    await p.evaluate(() => __jj.helpSheet());
    const F12 = await has('.helpSheet', 4000) ? await p.evaluate(() => { const rows = [...document.querySelectorAll('.helpSheet .hrow')], vis = rows.map(r => [...r.querySelectorAll(r.tagName === 'DETAILS' ? 'summary > span:not(.why)' : ':scope > span:not(.why)')].map(e => e.textContent).join(' ')); const o = { rows: rows.length, folded: document.querySelectorAll('.helpSheet details.hrow').length, longest: Math.max(...vis.map(t => t.length)) }; document.querySelector('.helpSheet [data-close]').click(); return o; }) : { rows: 0 };
    ok(F12.rows > 5 && F12.folded > 3 && F12.longest <= 130, `F (pictures 12): the help sheet shows a line a button (longest ${F12.longest} letters) with the rest behind a tap (${F12.folded} of ${F12.rows} fold)`);
    // LOOKS 6: a note does not lie on the choices: hover Share money's row, the note stands on the map
    await setBand({ carry: 200 });
    if (await has('#giveBox', 3000)) { await p.hover('#giveBox .bh, #giveBox > div:first-child').catch(() => {}); await p.hover('#giveBox').catch(() => {}); }
    const F6 = await p.waitForFunction(() => !document.getElementById('tipBox').classList.contains('hidden'), null, { timeout: 4000 }).then(() => p.evaluate(() => { const t = document.getElementById('tipBox').getBoundingClientRect(), s = document.getElementById('side').getBoundingClientRect(); return { over: Math.round(Math.max(0, Math.min(t.bottom, s.bottom) - Math.max(t.top, s.top))), h: Math.round(t.height) }; })).catch(() => null);
    ok(F6 && F6.over <= 2, `F (pictures 6): a note for something in the side panel stands on the map, not on the choices (${F6 ? F6.over + ' px of it over the panel' : 'no note came up'})`); await p.mouse.move(5, 5);
    await setBand({});

    // ---- C. a catch: its own card, the round it happened in; one count of rounds left ----
    const C0 = await p.evaluate(() => { const g = __jj.S.game, G = window.JJG, H2 = window.JJGHelp; return { paper: H2.gazetteTally(H2.view(g, 'l')).left, hint: G.roundsLeft(g), slot: g.slot, rounds: g.opts.rounds }; });
    ok(C0.paper === C0.hint, `C: the newspaper and the hint count the same rounds left (paper ${C0.paper}, hint ${C0.hint}, round ${C0.slot} of ${C0.rounds})`);
    // Hale caught Jim in the posse's part of last round: the rules file it under the next number
    await p.evaluate(() => { const J = __jj, g = J.S.game, sec = g.secret; g.slot = 3; const G0 = g.gang[2]; G0.out = 'caught'; G0.caughtSlot = 3; G0.rode = 2; G0.caughtAt = 40; sec.carry[2] = 0; g.captures.push({ slot: 3, at: 40, who: [2], names: [G0.name], bags: 125, by: 3, how: 'caught', jesseAt: sec.pos[0] }); J.S.vCache = null; J.refresh(); });
    const card = await has('#overlayRoot .capSheet', 4000) ? await p.evaluate(() => document.querySelector('#overlayRoot .capSheet').textContent.replace(/\s+/g, ' ')) : '';
    ok(/Caught!/.test(card) && /Jim/.test(card) && /\$125 lost/.test(card) && /round 2/.test(card), `C: a rider caught since my last move: a card of its own when my move comes: "${card.slice(0, 130)}"`); await shot('C-caught-card');
    await p.evaluate(() => { const c = document.querySelector('#overlayRoot .capSheet [data-close]'); if (c) c.click(); });
    await p.waitForFunction(() => !document.querySelector('#overlayRoot .capSheet'), null, { timeout: 5000 }).catch(() => {});
    const C2 = await p.evaluate(() => { const H2 = window.JJGHelp, g = __jj.S.game, v = __jj.hv(); const chip = [...document.querySelectorAll('#riders .rc')].map(e => e.textContent).find(t => /Jim/.test(t)) || ''; const rep = H2.newsItems(H2.view(g, 'l')).map(x => x.text).find(t => /caught Jim/.test(t.replace(/\[\[l:\d+\]\]/, 'X'))) || ''; return { chip: chip.replace(/\s+/g, ' '), rep, again: !!document.querySelector('#overlayRoot .capSheet') }; });
    ok(/caught \(round 2\)/.test(C2.chip) && /^Round 2:/.test(C2.rep), `C: the chip and Reports give the round it happened in: "${C2.chip.trim()}" / "${C2.rep.slice(0, 40)}…"`);
    ok(!C2.again, 'C: the card shows once');

    // ---- E. the reports banner (before the posse rides: it hides while the board is busy) ----
    await p.evaluate(() => { const J = __jj, g = J.S.game; document.querySelectorAll('#overlayRoot .overlay [data-close]').forEach(x => x.click()); J.S.ribSeen = window.JJGHelp.newsItems(J.hv()).filter(x => x.cat !== 'end').length; g.witness.push({ slot: g.slot, piece: 1, at: 20, reports: [] }, { slot: g.slot, piece: 2, at: 21, reports: [] }); J.S.vCache = null; J.refresh(); });
    await sleep(300);
    const E1 = await p.evaluate(() => !document.querySelector('#repRibbon').classList.contains('hidden'));
    ok(!E1, 'E: two lawmen asked around and nobody saw riders: no banner over the map (the 📜 badge still counts them)');
    await p.evaluate(() => { const J = __jj, g = J.S.game; g.witness.push({ slot: g.slot, piece: 3, at: 22, reports: [{ n: 3, dir: 1, ago: 0 }] }); J.S.vCache = null; J.refresh(); });
    const E2 = await has('#repRibbon', 4000) ? await p.evaluate(() => { const r = document.querySelector('#repRibbon'), x = r.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(); return { h: Math.round(x.height), stage: Math.round(s.height), text: r.textContent.replace(/\s+/g, ' ') }; }) : { h: 999, text: 'no banner' };
    ok(E2.h <= 56 && /New report/.test(E2.text) && !/3 new/.test(E2.text), `E: a report that says something: a one-line banner, ${E2.h} px of the board's ${E2.stage} (was about 95), counting it alone: "${E2.text.slice(0, 70)}"`); await shot('E-banner');
    // (second picture judge) a message shown while the banner is up stands below it, not under it
    const E3 = await p.evaluate(() => { const box = document.querySelector('#toasts'), t = document.createElement('div'); t.className = 'toast flow'; t.textContent = 'Witnesses: 3 riders rode out north-west this round'; box.prepend(t); /* first: another message above it would hide the fault */ const a = document.querySelector('#repRibbon').getBoundingClientRect(), b = t.getBoundingClientRect(); t.remove(); return { foot: Math.round(a.bottom), top: Math.round(b.top) }; });
    ok(E3.top >= E3.foot, `E: a message stands below the reports banner (its top at ${E3.top}, the banner's foot at ${E3.foot})`);

    // ---- D. the posse rides: no line names a lawman the caption is not on ----
    // a new chase at the game's own pace for the others (not Fast bots), so each lawman's ride is on screen a while
    await kit.start(p, { side: 'j', short: true, speed: 0.3, touch: true });
    ok(await kit.myTurn(p), 'D: a new chase, my move');
    let bad = [], seen = 0; const names = await p.evaluate(() => __jj.S.game.pieces.slice(1).map(q => [q.name, q.short]));
    for (let k = 0; k < 4 && await kit.myTurn(p, 60000); k++) { await kit.moveMine(p); // both gangs' bands ride, then the posse
      for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => { const g = __jj.S.game; return { turn: g.turn, can: __jj.canAct(), busy: __jj.R.busy(), cap: document.querySelector('#capText').textContent, hint: document.querySelector('#hint').textContent, over: g.phase !== 'play' }; });
        if (s.over || (s.can && !s.busy)) break; if (s.busy && s.turn !== 0 || /rides|gets ready/.test(s.cap)) { seen++; for (const [n, sh] of names) if (s.hint.includes(n) && !s.cap.includes(sh)) bad.push(`caption "${s.cap}" / dock "${s.hint.slice(0, 50)}"`); } await sleep(60); } }
    ok(seen > 5 && !bad.length, `D: while the posse rode (${seen} looks), the dock named no lawman the caption was not on${bad.length ? `: ${bad.length} times, e.g. ${bad[0]}` : ''}`);

    // L24: Skip is there for the whole of the bots' turn (it came only once a ride was playing)
    if (await kit.myTurn(p, 60000)) { await kit.moveMine(p); let hid = 0, looks = 0, t1 = Date.now();
      for (let i = 0; i < 600; i++) { await p.evaluate(() => document.querySelectorAll('#overlayRoot .overlay:not(.curtain) [data-close]').forEach(b => b.click())); /* a player closes his own robbery card; left open, nothing was watched */ const s = await p.evaluate(() => { const g = __jj.S.game; return { bot: g.phase === 'play' && g.turn > 0 && !document.querySelector('#overlayRoot .overlay') /* a card of mine still open covers the board: Skip is not wanted under it */, mine: __jj.canAct() && !__jj.R.busy(), skip: !document.querySelector('#skipBtn').classList.contains('hidden') }; }); const dt = Date.now() - t1; t1 = Date.now(); if (s.mine) { if (looks) break; await kit.moveMine(p); t1 = Date.now(); continue; } if (s.bot) { looks++; if (!s.skip) hid += dt; } await sleep(25); }
      ok(looks > 20 && hid <= 1200, `F (L24): through the posse's turn Skip was missing for ${hid} ms in all (${looks} looks; before, it went away before each lawman's ride)`); }
    // L14: I rode the gangs and the law won: the sheet says so. The last round is played out by the rules
    await p.evaluate(() => { localStorage.setItem('jj:fast', 'true'); const g = __jj.S.game; g.slot = g.opts.rounds; __jj.S.vCache = null; __jj.refresh(); });
    for (let i = 0; i < 40; i++) { const st = await p.evaluate(() => { const b = document.querySelector('#skipBtn'); if (b && !b.classList.contains('hidden')) b.click(); return __jj.S.game.phase; }); if (st !== 'play') break; if (await kit.myTurn(p, 20000)) await kit.moveMine(p); }
    const F14 = await has('#overlayRoot .tierBadge', 20000) ? await p.evaluate(() => { const s = document.querySelector('#overlayRoot .sheet'); return { badge: s.querySelector('.tierBadge').textContent, h2: s.querySelector('h2').textContent, p: s.querySelector('p').textContent, won: __jj.S.game.winner, chips: [...document.querySelectorAll('#riders .rc')].map(e => e.textContent).join(' ') }; }) : { badge: 'no end sheet' };
    if (F14.won === 'gang') ok(true, `F (L14): the gangs won this one, so the law's wording did not come up ("${F14.badge}")`);
    else ok(/you rode the gangs/.test(F14.badge) && /caught/i.test(F14.h2) && /stash/.test(F14.p) && !/Stranger/.test(F14.chips), `F (L14): the law won and I rode the gangs: "${F14.badge}" / "${F14.h2}" / "${(F14.p || '').slice(0, 90)}"; no "· Stranger" on the cards`);
    await shot('F-end');
    ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + (e.stack || e)); process.exit(1); });
