// Landing miners late in the game (Andy's playtest, Dec 2, 2026: "A player was struggling to put miners down on a planet he
// owned. I think it's easy when you go the first time, more difficult later in the game.").
//   node tests/miners.js                    the rules side (no browser): late-game states from real bot games and staged
//                                           states; every blocking reason has a message and a fix that LF.check accepts
//   NODE_PATH=$(npm root -g) node tests/miners.js desktop|phone|both
//                                           also the browser: late-game scenes played through the dock and the Land sheet;
//                                           screenshots tests/shots/miners-<size>-*.jpg
const LF = require('../engine.js'), Help = require('../help.js'), Bots = require('../bots.js');
const path = require('path');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } if (process.env.VERBOSE) console.log((c ? 'ok   ' : 'FAIL ') + m); };
const ground = (st, sys) => st.map.systems[sys].planets.filter(id => LF.isGround(st.map.planets[id]));
const V = st => LF.view(st, 0);

// ---------- 1. real late games: how often the station that is there has no miners, and the plan always has a fix ----------
{
  let cases = 0, early = 0, late = 0, noMinEarly = 0, noMinLate = 0, capLate = 0, fixed = 0, advised = 0, badFix = [];
  for (let g = 0; g < 8; g++) {
    let st = LF.newGame({ players: Array.from({ length: 4 }, (_, i) => ({ name: 'P' + i, bot: true })), len: 'standard', seed: 500 + g }), n = 0;
    while (st.phase === 'play' && n++ < 20000) {
      const a = LF.actor(st);
      if (a === 0 && st.turn.step === 'act' && st.turn.sid != null) {
        const s = st.stations[st.turn.sid], v = V(st), vs = v.stations[s.id], isLate = st.round >= 8;
        for (const id of ground(st, s.sys)) {
          const q = st.pl[id]; if (q.holder !== 0 || q.bugs > 0 || q.hive > 0 || q.base || q.min >= 2) continue;
          cases++; if (isLate) late++; else early++;
          if (!s.ships.min) { if (isLate) noMinLate++; else noMinEarly++; }
          if (isLate && LF.crew(st, 0, 'min') >= LF.CAPS.min) capLate++;
          const mp = Help.minerPlan(v, 0, id, vs);
          if (s.ships.min) { ok(mp.ok && !LF.check(st, 0, { t: 'drop', planet: id, ships: { min: Math.min(mp.want, s.ships.min) } }), 'miners aboard: the plan says land, and LF.check agrees'); continue; }
          if (mp.fixes.length) fixed++;
          for (const f of mp.fixes) {
            const e = f.k === 'pickhere' ? LF.check(st, 0, { t: 'lift', planet: f.pl, ships: { min: f.n } })
              : f.k === 'buy' ? LF.check(st, 0, { t: 'buy', ship: 'min', n: 1 })
              : f.k === 'station' ? (st.stations[f.sid].ships.min === f.n && st.stations[f.sid].pid === 0 ? null : 'wrong station')
              : f.k === 'full' ? (LF.crew(st, 0, 'min') >= LF.CAPS.min && LF.check(st, 0, { t: 'buy', ship: 'min', n: 1 }) ? null : 'not full')
              : null;
            if (e) badFix.push(`${f.k}: ${e}`);
          }
          const p = st.map.planets[id]; if (p.site || (p.rich || 0) >= 2) { if (Help.advice(v, 0).some(x => x.k === 'nominers' && x.target === id || x.k === 'nominers')) advised++; }
        }
      }
      st = LF.apply(st, a, Bots.botAction(st, a), { mut: true });
    }
  }
  const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);
  console.log(`late-game evidence (8 games, 4 fleets): seat 0 acting by a clear world it holds that wants miners: ${cases} times;` +
    ` no miners aboard ${pct(noMinEarly, early)}% before round 8, ${pct(noMinLate, late)}% from round 8; all 10 miners out ${pct(capLate, late)}% from round 8`);
  ok(noMinLate > 0 && pct(noMinLate, late) > pct(noMinEarly, early), 'late in the game the station that is there carries no miners more often than early (the playtest report)');
  ok(fixed === noMinEarly + noMinLate, `every "no miners aboard" case gets at least one fix (${fixed} of ${noMinEarly + noMinLate})`);
  ok(!badFix.length, `every fix is real: LF.check accepts the pick-up and the purchase, the named station carries them, the cap is real (${badFix.slice(0, 3).join('; ')})`);
  ok(advised > 0, `the advice line speaks up in those cases (${advised} times)`);
}

// ---------- 2. staged: each blocking reason, its message and its fix ----------
function stage(seed) {
  let st = LF.newGame({ players: Array.from({ length: 3 }, (_, i) => ({ name: 'P' + i, bot: i > 0 })), len: 'standard', seed: seed || 99 });
  // pick a ring system with 2+ ground worlds; make it empty and clear, put my acting station there
  const sys = st.map.systems.find(S => S.id !== 0 && ground(st, S.id).length >= 3).id, ids = ground(st, sys), s = st.stations[st.turn.sid];
  for (const id of ids) Object.assign(st.pl[id], { bugs: 0, hive: 0, holder: null, trp: 0, min: 0, pik: 0, sct: 0, ore: 0, base: null });
  for (const x of st.stations) if (x.sys === sys && x.pid !== 0) x.sys = st.map.systems.find(S => S.id !== 0 && S.id !== sys).id;
  s.sys = sys; st.turn.step = 'act'; s.fuel = 6; st.players[0].known.push(...ids); st.players[0].round = st.round = 10;
  const A = ids[0]; st.map.planets[A].site = true; st.map.planets[A].rich = 2; Object.assign(st.pl[A], { holder: 0, trp: 1 });
  return { st, sys, ids, A, s };
}
const plan = (st, A) => Help.minerPlan(V(st), 0, A, V(st).stations[st.turn.sid]);
// miners aboard: land 2 (the one-tap preset), and LF.check agrees
{ const { st, A, s } = stage(); s.ships.min = 2; const mp = plan(st, A);
  ok(mp.ok && mp.want === 2 && /land 2 on/.test(mp.text), `miners aboard: "${mp.text}"`);
  ok(!LF.check(st, 0, { t: 'drop', planet: A, ships: { min: 2 } }), 'and they land'); }
// none aboard, some on another world of mine here: pick them up now, then land
{ const { st, A, s, ids } = stage(); s.ships.min = 0; Object.assign(st.pl[ids[1]], { holder: 0, min: 2, trp: 1, bugs: 2 }); const mp = plan(st, A), f = mp.fixes[0];
  ok(!mp.ok && f && f.k === 'pickhere' && f.pl === ids[1] && f.n === 2 && /^Pick up 2 miners from .+ \(this system, not digging\), then land them here$/.test(f.text), `none aboard, 2 idle on ${st.map.planets[ids[1]].name}: "${f && f.text}"`);
  ok(/^.+ carries no miners\. Pick up 2 miners/.test(mp.text), `the plan's line: "${mp.text}"`);
  let t = LF.apply(st, 0, { t: 'lift', planet: ids[1], ships: { min: 2 } }); t = LF.apply(t, 0, { t: 'drop', planet: A, ships: { min: 2 } }); ok(t.pl[A].min === 2, 'pick up, then land: the world has its 2 miners');
  const ad = Help.advice(V(st), 0).find(x => x.k === 'nominers'); ok(ad && ad.fix === 'pickhere' && ad.target === A && ad.text.length <= 110 && /has no miners: pick 2 up from/.test(ad.text), `the advice line: "${ad && ad.text}"`); }
// miners that are digging here are offered last, with what moving them costs
{ const { st, A, s, ids } = stage(); s.ships.min = 0; Object.assign(st.pl[ids[1]], { holder: 0, min: 2, trp: 1 }); st.map.planets[ids[1]].rich = 3; const mp = plan(st, A), f = mp.fixes[mp.fixes.length - 1];
  ok(mp.fixes[0].k !== 'pickhere' && f.k === 'pickhere' && /digging \+6 there\), then land them here$/.test(f.text), `digging miners here: offered last ("${f.text}")`); }
// none aboard, a yard here (my base on another world), room under the cap: buy one here
{ const { st, A, s, ids } = stage(); s.ships.min = 0; Object.assign(st.pl[ids[1]], { holder: 0, trp: 1, base: { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 }, born: 1 } }); st.players[0].credits = 20;
  const mp = plan(st, A), f = mp.fixes.find(x => x.k === 'buy');
  ok(f && mp.fixes[0].k === 'buy' && /^Buy a miner here at your base on .+ \(4 ₵ each, you have 20 ₵\)$/.test(f.text), `a yard here: "${f && f.text}"`);
  ok(!LF.check(st, 0, { t: 'buy', ship: 'min', n: 1 }), 'and the shipyard sells one');
  const ad = Help.advice(V(st), 0).find(x => x.k === 'nominers'); ok(ad && ad.fix === 'buy' && /buy one here \(4 ₵\)/.test(ad.text), `the advice line: "${ad && ad.text}"`); }
// none aboard, all 10 out: the cap, and where to pick some up; the shipyard's refusal says how to fix it
{ const { st, A, s, ids } = stage(); s.ships.min = 0; Object.assign(st.pl[ids[1]], { holder: 0, trp: 1, base: { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 }, born: 1 } }); st.players[0].credits = 20;
  for (const x of st.stations) if (x.pid === 0) x.ships.min = 0; const far = st.map.planets.find(p => LF.isGround(p) && p.sys !== s.sys && st.pl[p.id].holder == null);
  Object.assign(st.pl[far.id], { holder: 0, min: LF.CAPS.min, trp: 1, bugs: 3 }); st.players[0].known.push(far.id);
  const mp = plan(st, A), f = mp.fixes.find(x => x.k === 'full');
  ok(mp.full && mp.total === 10 && f && f.pl === far.id && new RegExp(`^All 10 of your miners are out \\(10/10\\): you can't buy more\\. Pick some up from ${far.name}, where they aren't digging,`).test(f.text), `all 10 out: "${f && f.text}"`);
  ok(/mining crews/.test(LF.check(st, 0, { t: 'buy', ship: 'min', n: 1 }) || ''), 'the engine refuses the purchase');
  const y = Help.shipyard(V(st), 0, V(st).stations[s.id]); ok(/^You have 10 of 10 already: pick some up from a world/.test(y.ships.find(x => x.k === 'min').err), `the shipyard's reason has the fix: "${y.ships.find(x => x.k === 'min').err}"`);
  const G = Help.minerGroups(V(st), 0); ok(G.length === 1 && G[0].kind === 'world' && G[0].n === 10 && G[0].idle, `"where are my miners": ${G.map(g => g.text).join(' | ')}`); }
// none aboard, no yard here, another of my stations carries some: name it and when it moves
{ const { st, A, s } = stage(); s.ships.min = 0; const P = st.players[0], rel = P.relay.filter(id => id !== s.id);
  for (const id of P.relay) st.stations[id].ships.min = 0; const nx = st.stations[P.relay[P.next % P.relay.length]]; nx.ships.min = 3;
  const mp = plan(st, A), f = mp.fixes.find(x => x.k === 'station');
  ok(f && f.sid === nx.id && f.n === 3 && new RegExp(`^${nx.name} carries 3 miners and moves next turn`).test(f.text), `another station has them: "${f && f.text}"`);
  ok(Help.turnsUntil(V(st), 0, nx.id) === 1 && Help.turnsUntil(V(st), 0, s.id) === 0, 'turnsUntil: the acting station is 0, the next one 1');
  const later = st.stations[P.relay[(P.next + 1) % P.relay.length]]; ok(Help.turnsUntil(V(st), 0, later.id) === 2, 'and the one after it 2');
  const y = mp.fixes.find(x => x.k === 'yard'); ok(y && /^Buy miners at .+, \d+ jumps? away, or at one of your bases \(4 ₵ each\)$/.test(y.text), `and where to buy: "${y && y.text}"`);
  void rel; }
// worlds miners can't go on say why
{ const { st, A, s } = stage(); s.ships.min = 0; st.pl[A].bugs = 3; let mp = plan(st, A); ok(mp.block && /no bugs: .+ has 3 bugs\. Land troopers/.test(mp.block), `bugs: "${mp.block}"`);
  st.pl[A].bugs = 0; st.pl[A].holder = 1; mp = plan(st, A); ok(mp.block && /only troopers can land there/.test(mp.block), `a rival's world: "${mp.block}"`); }
// the advice for "no miners" reads only the seat's view
{ const { st, A, s, ids } = stage(); s.ships.min = 0; Object.assign(st.pl[ids[1]], { holder: 0, min: 2, trp: 1 }); const h2 = JSON.parse(JSON.stringify(st));
  for (const q of h2.pl) if (!h2.players[0].known.includes(q.id)) q.bugs = (q.bugs + 5) % 11; h2.deck.reverse(); for (const x of h2.stations) if (x.pid !== 0) { x.cargo += 3; x.ships.min += 2; }
  ok(JSON.stringify(Help.advice(V(st), 0)) === JSON.stringify(Help.advice(V(h2), 0)), 'the miners advice ignores what the seat cannot see'); void A; }

console.log(`rules side: ${pass} passed, ${fail} failed`);

// ---------- 3. the browser ----------
const which = process.argv[2];
if (!which) process.exit(fail ? 1 : 0);
const H = require('./helpers.js');
const SHOT = n => path.join(__dirname, 'shots', `miners-${n}.jpg`);
let bfail = 0; const bok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bfail++; };
const stageP = (p, src, arg) => p.evaluate(([src, arg]) => { const L = window.__lf, f = new Function('st', 'LF', 'arg', src); const r = f(L.S.game, L.LF, arg); L.R.setState(null); L.onState(); return r; }, [src, arg]);
const small = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth > 0 && !e.closest('.hidden')).map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; }).filter(r => r.h < 43.5 || r.w < 43.5), sel);
const inView = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; }, sel);
// the late-game scene: round 8+, my station acting in a ring system with three clear worlds: A (mine, a site, troopers, no
// miners), B and C empty; the rest of the scene is set per check. Crews stay within the caps.
const SCENE = `
  const P = st.players[0], s = st.stations[st.turn.sid], G = id => LF.isGround(st.map.planets[id]);
  const sys = st.map.systems.filter(S => S.id !== 0 && S.planets.filter(G).length >= 3).sort((a, b) => (a.id === s.sys ? -1 : 0) - (b.id === s.sys ? -1 : 0))[0].id, ids = st.map.systems[sys].planets.filter(G);
  for (const id of ids) Object.assign(st.pl[id], { bugs: 0, hive: 0, holder: null, trp: 0, min: 0, pik: 0, sct: 0, ore: 0, base: null });
  for (const x of st.stations) if (x.alive && x.sys === sys && x.pid !== 0) x.sys = st.map.systems.find(S => S.id !== 0 && S.id !== sys).id;
  s.sys = sys; st.turn.step = 'act'; s.fuel = 6; P.known.push(...ids); P.credits = arg.credits == null ? 20 : arg.credits;
  const A = ids[0]; st.map.planets[A].site = true; st.map.planets[A].rich = 2; Object.assign(st.pl[A], { holder: 0, trp: 1 });
  for (const x of st.stations) if (x.pid === 0) x.ships.min = 0;
  s.ships.min = arg.aboard || 0; s.ships.trp = Math.max(1, s.ships.trp); s.ships.pik = Math.max(1, s.ships.pik); s.ships.sct = Math.max(1, s.ships.sct);
  if (arg.pickhere) Object.assign(st.pl[ids[1]], { holder: 0, min: 2, trp: 1, bugs: 2 });
  if (arg.base) Object.assign(st.pl[ids[1]], { holder: 0, trp: 1, base: { owner: 0, def: { gun: 0, shd: 0, sil: 0, mine: 0, plat: 0 }, born: 1 } });
  if (arg.station) { const nx = st.stations[P.relay[P.next % P.relay.length]]; nx.ships.min = 3; }
  if (arg.full) { const far = st.map.planets.find(p => G(p.id) && p.sys !== sys && st.pl[p.id].holder !== 0 && !st.pl[p.id].base); for (const q of st.pl) if (q.holder === 0 && q.id !== A) q.min = 0; Object.assign(st.pl[far.id], { holder: 0, min: LF.CAPS.min, trp: 1, bugs: 3, hive: 0 }); P.known.push(far.id); }
  else { let left = LF.crew(st, 0, 'min') - (LF.CAPS.min - 2); for (const q of st.pl) if (q.holder === 0 && q.min && left > 0 && !ids.includes(q.id)) { const k = Math.min(q.min, left); q.min -= k; left -= k; } }
  return { A, name: st.map.planets[A].name, sys, sid: s.id, sname: s.name, nx: st.stations[P.relay[P.next % P.relay.length]].name, B: ids[1], bname: st.map.planets[ids[1]].name };`;
async function browser(kind) {
  const opt = kind === 'phone' ? H.PHONE : H.DESK, b = await H.launch(), errs = [];
  try {
    const ctx = await b.newContext(opt), p = await ctx.newPage(); H.watch(p, errs, kind);
    await p.addInitScript(() => { window.LF_TEST_SPEED = 0.5; });
    await H.start(p, 4, 'standard', { 'lf:fastBots': true });
    bok(await H.myTurn(p, 120000), `${kind}: my turn`);
    // a real late game: every seat (mine too) plays as a bot to round 8, then I take over at my act step
    bok(await H.ffwd(p, 'st.round >= 8 && LF.actor(st) === 0 && st.turn.step === "act"'), `${kind}: fast-forwarded a real game to round 8+`);
    await H.idle(p);
    const round = await p.evaluate(() => window.__lf.S.game.round); bok(round >= 8, `${kind}: round ${round}`);
    const tab = async () => { await p.evaluate(() => { window.__lf.S.tab = 'worlds'; window.__lf.renderDock(); }); await H.sleep(150); };
    const close = () => p.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.__lf.hideCard(); });

    // ---- A. miners aboard: Land is easy to find and "Land 2 miners" is one tap ----
    let sc = await stageP(p, SCENE, { aboard: 3 }); await H.idle(p); await tab();
    const row = `#panel .prow[data-pl="${sc.A}"]`;
    bok(await inView(p, `${row} .btn.go`), `${kind}: the ⬇ Land button on ${sc.name} is on screen (after scrolling the list to it)`);
    bok(await p.evaluate(() => /3 miners<\/b> aboard/.test(document.querySelector('#panel .minersRow').innerHTML)), `${kind}: the Worlds tab says "3 miners aboard"`);
    await p.click(`${row} .btn.go`); await H.sleep(250);
    const pre = await p.evaluate(() => { const b = document.querySelector('.landSheet [data-preset=miners]'); return b && b.textContent; });
    bok(pre === '⛏ Land 2 miners', `${kind}: the Land sheet leads with "${pre}" (the world already has troopers)`);
    bok(await p.evaluate(() => [...document.querySelectorAll('.landSheet .ctr')].map(r => r.dataset.k).join() === 'trp,min,pik,sct'), `${kind}: the sheet has a +/− row for each type: troopers, miners, pickets, scouts`);
    bok(await p.evaluate(() => document.querySelector('.landSheet .ctr[data-k=min] output').textContent === '2'), `${kind}: the miners counter starts at 2`);
    bok(await inView(p, '.landSheet #dgo') && await inView(p, '.landSheet [data-preset=miners]'), `${kind}: the preset and the Land button fit on screen`);
    const s1 = await small(p, '.landSheet button'); bok(!s1.length, `${kind}: Land sheet buttons are 44 px or more ${JSON.stringify(s1)}`);
    await p.evaluate(() => document.querySelector('.landSheet [data-preset=miners]').scrollIntoView({ block: 'nearest' }));
    await p.screenshot({ path: SHOT(`${kind}-1-land-sheet`), type: 'jpeg', quality: 80 });
    await p.click('.landSheet [data-preset=miners]'); await H.idle(p);
    bok(await p.evaluate(A => window.__lf.S.game.pl[A].min === 2, sc.A), `${kind}: one tap landed 2 miners on ${sc.name}`);
    await close();

    // ---- B. none aboard, two on another world here: say so, pick them up, land them ----
    sc = await stageP(p, SCENE, { aboard: 0, pickhere: true }); await H.idle(p); await tab();
    const adv = await p.evaluate(() => { const c = document.getElementById('coachLine'); return { k: c.dataset.k, t: c.textContent }; });
    bok(adv.k === 'nominers' && /has no miners: pick 2 up from/.test(adv.t), `${kind}: the advice line: "${adv.t.replace('✕', '').trim()}"`);
    bok(await p.evaluate(() => /No miners<\/b> aboard/.test(document.querySelector('#panel .minersRow').innerHTML)), `${kind}: the Worlds tab says "No miners aboard"`);
    bok(await inView(p, `${row} .btn.go`), `${kind}: ⬇ Land still shows with no miners aboard`);
    await p.screenshot({ path: SHOT(`${kind}-2-no-miners-dock`), type: 'jpeg', quality: 80 });
    await p.click(`${row} .btn.go`); await H.sleep(250);
    const nm = await p.evaluate(() => { const b = document.querySelector('.landSheet .nomin'); return b && { t: b.textContent, fixes: [...b.querySelectorAll('.fix')].map(f => f.dataset.fix) }; });
    bok(nm && /carries no miners\./.test(nm.t) && nm.fixes[0] === 'pickhere', `${kind}: the Land sheet says the station carries no miners and offers: ${nm && nm.fixes.join(', ')}`);
    bok(await p.evaluate(() => document.querySelector('.landSheet .ctr[data-k=min]').classList.contains('none') && /none aboard/.test(document.querySelector('.landSheet .ctr[data-k=min]').textContent)), `${kind}: the miners row shows "none aboard" instead of vanishing`);
    const s2 = await small(p, '.landSheet .nomin button'); bok(!s2.length, `${kind}: the fixes' buttons are 44 px or more ${JSON.stringify(s2)}`);
    await p.screenshot({ path: SHOT(`${kind}-3-no-miners-sheet`), type: 'jpeg', quality: 80 });
    await p.click('.landSheet .fix[data-fix=pickhere] .btn'); await H.sleep(250);
    bok(await p.evaluate(() => { const o = document.querySelectorAll('.ctr[data-k=min] output'); return o.length === 1 && o[0].textContent === '2' && document.querySelector('.ctr[data-k=trp] output').textContent === '0'; }), `${kind}: the pick-up sheet opens with just the 2 miners chosen`);
    await p.click('#lgo'); await H.sleep(300);
    bok(await H.waitFor(p, () => !!document.querySelector('.landSheet [data-preset=miners]'), null, 15000), `${kind}: after the pick-up, the Land sheet for ${sc.name} opens again with "Land 2 miners"`);
    await p.click('.landSheet [data-preset=miners]'); await H.idle(p);
    bok(await p.evaluate(A => window.__lf.S.game.pl[A].min === 2, sc.A), `${kind}: the 2 miners moved over and landed`);
    await close();

    // ---- C. none aboard, my base here: buy one, then land it ----
    sc = await stageP(p, SCENE, { aboard: 0, base: true, credits: 20 }); await H.idle(p); await tab();
    await p.click(`${row} .btn.go`); await H.sleep(250);
    bok(await p.evaluate(() => document.querySelector('.landSheet .fix')?.dataset.fix === 'buy'), `${kind}: with a shipyard here the first fix is "buy one here"`);
    await p.click('.landSheet .fix[data-fix=buy] .btn');
    bok(await H.waitFor(p, () => !!document.querySelector('.landSheet [data-preset=miners]'), null, 15000), `${kind}: after buying, the Land sheet opens again with the miner ready`);
    const pre2 = await p.evaluate(() => document.querySelector('.landSheet [data-preset=miners]').textContent); await p.click('.landSheet [data-preset=miners]'); await H.idle(p);
    bok(await p.evaluate(A => window.__lf.S.game.pl[A].min === 1 && window.__lf.S.game.players[0].credits === 16, sc.A), `${kind}: bought for 4 ₵ and landed ("${pre2}")`);
    await close();

    // ---- D. all 10 out: the cap, where they are, and the shipyard says how to fix it ----
    sc = await stageP(p, SCENE, { aboard: 0, base: true, full: true }); await H.idle(p); await tab();
    bok(await p.evaluate(() => /10\/10/.test(document.querySelector('#panel .minersRow').textContent) && !!document.querySelector('#panel .minersRow b.full')), `${kind}: the Worlds tab shows Miners 10/10`);
    await p.click(`${row} .btn.go`); await H.sleep(250);
    const full = await p.evaluate(() => document.querySelector('.landSheet .fix[data-fix=full]')?.textContent || '');
    bok(/^All 10 of your miners are out \(10\/10\): you can't buy more\. Pick some up from .+, where they aren't digging,/.test(full), `${kind}: "${full.replace('Show it', '')}"`);
    await p.screenshot({ path: SHOT(`${kind}-4-all-out`), type: 'jpeg', quality: 80 });
    await p.click('.landSheet [data-where]'); await H.sleep(250);
    const ws = await p.evaluate(() => [...document.querySelectorAll('.minersSheet #mg button')].map(b => b.textContent));
    bok(ws.length === 1 && /10 miners/.test(ws[0]) && /not digging/.test(ws[0]), `${kind}: "Where are my miners?" lists them: ${ws.join(' | ')}`);
    const s3 = await small(p, '.minersSheet button'); bok(!s3.length, `${kind}: its buttons are 44 px or more`);
    await p.screenshot({ path: SHOT(`${kind}-5-where-are-my-miners`), type: 'jpeg', quality: 80 });
    await p.click('.minersSheet #mg button'); await H.sleep(300);
    bok(await p.evaluate(() => !document.getElementById('card').classList.contains('hidden') && !document.querySelector('.minersSheet')), `${kind}: tapping a group flies there and shows its card`);
    await close(); await p.evaluate(() => { window.__lf.S.tab = 'yard'; window.__lf.renderDock(); }); await H.sleep(150);
    const yr = await p.evaluate(() => document.querySelector('.yr [data-buy=min]')?.closest('.yr').textContent || '');
    bok(/You have 10 of 10 already: pick some up from a world to move them/.test(yr), `${kind}: the shipyard's miner row says why and what to do`);
    await close();

    // ---- E. none aboard, no yard here, my next station carries 3 ----
    sc = await stageP(p, SCENE, { aboard: 0, station: true }); await H.idle(p); await tab();
    const adv2 = await p.evaluate(() => document.getElementById('coachLine').textContent);
    bok(new RegExp(`has no miners: ${sc.nx} has 3 and moves next turn`).test(adv2), `${kind}: the advice line: "${adv2.replace('✕', '').trim()}"`);
    await p.click(`${row} .btn.go`); await H.sleep(250);
    const st2 = await p.evaluate(() => document.querySelector('.landSheet .fix[data-fix=station]')?.textContent || '');
    bok(await p.evaluate(() => { const L = window.__lf; return L.LF.crew(L.S.game, 0, 'min') <= L.LF.CAPS.min && !/full/.test(document.querySelector('.landSheet .nomin').innerHTML); }), `${kind}: the scene keeps the crews within the cap`);
    bok(new RegExp(`^${sc.nx} carries 3 miners and moves next turn`).test(st2), `${kind}: the Land sheet names the station: "${st2.replace('Show it', '')}"`);
    await p.screenshot({ path: SHOT(`${kind}-6-other-station`), type: 'jpeg', quality: 80 });
    await close();

    // ---- F. the advice line's tap opens the Land sheet with the miners ready ----
    sc = await stageP(p, SCENE, { aboard: 2 }); await p.evaluate(A => { window.__lf.S.game.pl[A].trp = 0; window.__lf.S.game.pl[A].holder = null; }, sc.A); await p.evaluate(() => { window.__lf.R.setState(null); window.__lf.onState(); }); await H.idle(p); await tab();
    const k = await p.evaluate(() => document.getElementById('coachLine').dataset.k);
    bok(k === 'land', `${kind}: the advice line suggests landing miners (${k})`);
    await p.click('#coachLine .go2'); await H.sleep(250);
    const pre3 = await p.evaluate(() => document.querySelector('.landSheet [data-preset=miners]')?.textContent);
    bok(pre3 === '⛏ Land 2 miners + 1 trooper company', `${kind}: tapping it opens the Land sheet: "${pre3}"`);
    await close();
    bok(!errs.length, `${kind}: no page errors ${errs.slice(0, 3).join(' | ')}`);
  } finally { await b.close(); }
}
(async () => {
  const kinds = which === 'both' ? ['desktop', 'phone'] : [which];
  for (const k of kinds) await browser(k);
  console.log(`browser: ${bfail ? bfail + ' failed' : 'all passed'}`); process.exit(fail || bfail ? 1 : 0);
})();
