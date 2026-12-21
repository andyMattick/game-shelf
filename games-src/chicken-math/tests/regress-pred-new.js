// Regression (red first): rats, weasels and stray dogs.
// Andy, Dec 21, 2026: "I didn't notice any other predators besides the outside ones." "And let's add rats / etc."
// The rules this test holds the game to:
//   1. Rats (PRED.rat, inside: they never walk in from a side and fences never stop them) live in coops. A dirty coop
//      or eggs left in its nest boxes overnight draws them: a rat moves in each night it is drawn (up to 3, on the
//      coop tile: T.rats). A clean coop (4+) with nothing left out drives them down. They eat eggs left in the nest
//      boxes (the nestlost news counts them, through nestRaiders), a bag of feed a night when 2 or more live there
//      (unless the feed is locked away: a locked feed shed), and a chick a night when 3 live there. Rat traps in a
//      coop (UP.rtrap) catch one a night. A coop with rats is a threat and a to-do.
//   2. A weasel (PRED.weasel) walks in from a side like the others. It slips through gaps: a bent latch that would
//      stop a raccoon doesn't stop it (an intact lock does). It is deadly to chicks: it takes up to 3 chicks first.
//   3. A stray dog (PRED.stray) comes from the road. Locks hold. It digs under a plain fence now and then; a fence
//      with a dig guard (UP.wire) always holds.
//   4. Each has its own season weights; weasels and strays turn up at dawn in all-bot games, rats never as tonight's
//      visitor from a side. The graveyard says "taken by rats", "taken by a weasel", "taken by a stray dog".
//   5. In the browser: each has art (Draw.predator) and a sound cue (CMSound counts it).
// node tests/regress-pred-new.js [url]
const load = require('./load');
const { CM, Bot } = load();
const pw = require('./pw');
const URL = process.argv[2] || 'http://localhost:8881/games-src/chicken-math/index.html';
const SHOTS = process.env.SHOTS || require('path').join(require('os').tmpdir(), 'cm-shots-predators');
require('fs').mkdirSync(SHOTS, { recursive: true });
const fails = [];
const fail = m => { fails.push(m); console.log('FAIL: ' + m); };
const ok = m => console.log('ok: ' + m);
const tryIt = (name, f) => { try { f(); } catch (e) { fail(name + ' crashed: ' + (e.stack || e.message || e).toString().split('\n').slice(0, 3).join(' | ')); } };
const clone = o => JSON.parse(JSON.stringify(o));
function toMe(st) { let n = 0; while (!st.over && CM.actor(st) !== 0 && n++ < 4000) { const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); } return st; }
function night(st, o) {
  o = o || {}; const t0 = st.t; let n = 0;
  while (st.t === t0 && !st.over && n++ < 4000) {
    const pid = CM.actor(st);
    if (pid === 0) { const F = st.farms[0]; F.cash = Math.max(F.cash, 200); if (o.feed == null) F.feed = Math.max(F.feed, 14); F.dens = []; F.next = null; if (o.before) o.before(st, F); st = CM.apply(st, 0, { t: 'end', skip: o.skip ? o.skip(CM.bills(st, F)) : [] }); }
    else st = CM.apply(st, pid, Bot.act(st, pid));
  }
  return toMe(st);
}
const A = CM.key(1, 2);
function chick(st, F, h, nm, m) { st.nid++; const b = { id: st.nid, nm, b: 'red', s: 'c', a: 0, h, c: 2, q: [], lk: { col: 0, comb: 0, mark: 0 }, gs: 0, fam: null, log: [[st.t, 'hatched']], eg: 0, rb: [], pt: -9 }; if (m) b.m = m; F.birds.push(b); return b; }
// a dirty coop has a clean-out crew bill: skip it, or the crew cleans the coop before the night
const noCrew = bills => bills.filter(x => /^crew:/.test(x.id)).map(x => x.id);
const rats = st => (st.farms[0].lot[A].rats || 0);
const predEv = (st, t0, k) => st.ev.filter(e => e.f === 0 && e.t === t0 && e.k === 'pred' && (!k || e.pred === k));

tryIt('the new animals', () => {
  for (const k of ['rat', 'weasel', 'stray']) if (!CM.PRED[k]) fail(`no ${k} in CM.PRED`);
  if (!CM.PRED.rat || !CM.PRED.weasel || !CM.PRED.stray) return;
  if (!CM.PRED.rat.inside) fail('rats should be inside predators (PRED.rat.inside)');
  if (!CM.PRED.weasel.ground || !CM.PRED.stray.ground) fail('weasels and stray dogs walk in from a side');
  if (!(CM.PRED.stray.sides || []).includes('road')) fail(`the stray dog should come from the road: ${JSON.stringify(CM.PRED.stray.sides)}`);
  for (const k of ['weasel', 'stray']) { const w = CM.PRED[k].w || []; if (w.length !== 4 || !(w.reduce((a, b) => a + b, 0) > 0)) fail(`${k} has no season weights: ${JSON.stringify(w)}`); }
  if (!CM.UP.rtrap || !CM.UP.wire) fail(`no rat traps (UP.rtrap) or dig guard (UP.wire): ${Object.keys(CM.UP)}`);
  const seen = {};
  for (let g = 0; g < 30; g++) {
    let st = CM.newGame(4600 + g, { allBots: true, farms: 4, years: 2 }), lastT = -1, n = 0;
    while (!st.over && n++ < 20000) { if (st.t !== lastT) { lastT = st.t; for (const F of st.farms) if (F.next) seen[F.next.type] = (seen[F.next.type] || 0) + 1; } const p = CM.actor(st); st = CM.apply(st, p, Bot.act(st, p)); }
  }
  ok(`tonight's visitors over 30 games: ${JSON.stringify(seen)}`);
  if (!seen.weasel || !seen.stray) fail('weasels and stray dogs never come');
  if (seen.rat) fail('rats came in from a side as tonight\'s visitor');
});

tryIt('rats', () => {
  if (!CM.PRED.rat) return;
  let st = toMe(CM.newGame(4701, { farms: 2, years: 3 }));
  // a dirty coop draws them, whatever the fences
  const s1 = night(clone(st), { skip: noCrew, before: (s, F) => { F.lot[A].cl = 1; F.nest = {}; for (let c = 0; c < CM.W; c++) F.lot[CM.key(F.H - 1, c)] = F.lot[CM.key(F.H - 1, c)] || { k: 'fence' }; } });
  if (!(rats(s1) >= 1)) fail(`a dirty coop drew no rats (rats ${rats(s1)})`); else ok(`a dirty coop drew rats: ${rats(s1)}`);
  // a spotless coop with nothing left out draws none
  const s2 = night(clone(st), { before: (s, F) => { F.lot[A].cl = 5; F.nest = {}; } });
  if (rats(s2)) fail(`a clean coop with no eggs left out drew rats (${rats(s2)})`); else ok('a clean coop with nothing left out draws no rats');
  // eggs left in the nest boxes draw them
  const s3 = night(clone(st), { before: (s, F) => { F.lot[A].cl = 5; F.nest = { [A]: [{ id: F.birds[0].id, nm: F.birds[0].nm, b: 'red', n: 6 }] }; } });
  if (!(rats(s3) >= 1)) fail('eggs left in the nest boxes drew no rats'); else ok('eggs left in the nest boxes draw rats');
  // a clean coop drives them down
  const s4 = night(clone(st), { before: (s, F) => { F.lot[A].cl = 5; F.lot[A].rats = 2; F.nest = {}; } });
  if (!(rats(s4) < 2)) fail(`a clean coop didn't drive rats down (2 → ${rats(s4)})`); else ok(`a clean coop drives them down: 2 → ${rats(s4)}`);
  // three rats: eggs, feed and a chick; against the same night with none
  const setup = n => (s, F) => { F.lot[A].cl = 1; F.lot[A].rats = n; F.feed = 10; F.nest = { [A]: [{ id: F.birds[0].id, nm: F.birds[0].nm, b: 'red', n: 6 }] }; F.birds = F.birds.filter(b => b.s !== 'c'); for (let i = 0; i < 4; i++) chick(s, F, A, 'Pipkin' + i); };
  const base = clone(st), t0 = base.t;
  const with3 = night(clone(base), { feed: 1, before: setup(3) }), with0 = night(clone(base), { feed: 1, before: setup(0) });
  const nl = with3.ev.find(e => e.f === 0 && e.t === t0 && e.k === 'nestlost');
  if (!nl || !(nl.rats > 0) || !/rats/.test(nl.txt)) fail(`rats took no eggs from the nest boxes: ${nl && nl.txt}`); else ok(`eggs: "${nl.txt}"`);
  const f3 = with3.farms[0].feed, f0 = with0.farms[0].feed;
  if (!(f3 < f0)) fail(`3 rats ate no feed (${f3} vs ${f0} bags)`); else ok(`3 rats ate a bag: ${f3} vs ${f0}`);
  const c3 = with3.farms[0].birds.filter(b => /^Pipkin/.test(b.nm)).length, c0 = with0.farms[0].birds.filter(b => /^Pipkin/.test(b.nm)).length;
  if (!(c3 < c0)) fail(`3 rats took no chick (${c3} vs ${c0})`); else ok(`3 rats took a chick: ${c3} vs ${c0}`);
  const gr = with3.farms[0].graves.find(g => /^Pipkin/.test(g.nm));
  if (!gr || !/taken by rats/.test(gr.how)) fail(`the chick's headstone should say "taken by rats": ${gr && gr.how}`); else ok(`headstone: ${gr.nm} ${gr.how}`);
  const re = predEv(with3, t0, 'rat')[0];
  if (!re || re.at !== A || !/rats/i.test(re.txt)) fail(`no news of the rats in coop A: ${re && re.txt}`); else ok(`news: "${re.txt}"`);
  // locked feed: a locked feed shed keeps the rats off the feed
  const lockedFeed = night(clone(base), { feed: 1, before: (s, F) => { setup(3)(s, F); F.lot[CM.key(0, 5)] = { k: 'shed', lock: 1 }; } });
  const noRatsShed = night(clone(base), { feed: 1, before: (s, F) => { setup(0)(s, F); F.lot[CM.key(0, 5)] = { k: 'shed', lock: 1 }; } });
  if (lockedFeed.farms[0].feed !== noRatsShed.farms[0].feed) fail(`a locked feed shed didn't keep the rats off the feed (${lockedFeed.farms[0].feed} vs ${noRatsShed.farms[0].feed})`); else ok('locked feed: the rats get none');
  // rat traps in the coop
  const trapped = night(clone(base), { skip: noCrew, before: (s, F) => { F.lot[A].cl = 1; F.lot[A].rats = 1; F.lot[A].rtrap = 1; F.nest = {}; } });
  const untrapped = night(clone(base), { skip: noCrew, before: (s, F) => { F.lot[A].cl = 1; F.lot[A].rats = 1; F.nest = {}; } });
  if (!(rats(trapped) < rats(untrapped))) fail(`rat traps caught nothing (${rats(trapped)} vs ${rats(untrapped)})`); else ok(`rat traps: ${rats(trapped)} vs ${rats(untrapped)} rats`);
  if (CM.check(base, 0, { t: 'up', k: 'rtrap', at: A })) fail(`rat traps can't be put in a coop: ${CM.check(base, 0, { t: 'up', k: 'rtrap', at: A })}`);
  // a threat and a to-do
  const F = with3.farms[0];
  const th = CM.threats(with3, F).find(x => x.k === 'rat');
  if (!th || !/rats/i.test(th.txt) || !/coop A/.test(th.txt)) fail(`no threat for the rats in coop A: ${JSON.stringify(CM.threats(with3, F).map(x => x.txt))}`); else ok(`threat: "${th.txt}"`);
  const td = CM.reminders(with3, F).find(x => /^rats/.test(x.id));
  if (!td) fail('no to-do for the rats in coop A'); else ok(`to-do: "${td.txt}"`);
});

tryIt('weasels', () => {
  if (!CM.PRED.weasel) return;
  const st = toMe(CM.newGame(4702, { farms: 2, years: 3 })), t0 = st.t;
  const bent = (type) => night(clone(st), { before: (s, F) => { F.lot[A].lock = 1; F.lot[A].dm = 1; F.next = { type, edge: 'woods', lane: 1 }; } });
  const w = predEv(bent('weasel'), t0, 'weasel')[0], r = predEv(bent('raccoon'), t0, 'raccoon')[0];
  if (!r || r.res !== 'lock') fail(`a bent latch should still stop a raccoon (${r && r.res})`);
  if (!w || w.res !== 'ate') fail(`a weasel should slip through a bent latch (${w && w.res})`); else ok(`a weasel slips through a bent latch: "${w.txt}"`);
  const whole = night(clone(st), { before: (s, F) => { F.lot[A].lock = 1; F.lot[A].dm = 0; F.next = { type: 'weasel', edge: 'woods', lane: 1 }; } });
  const w2 = predEv(whole, t0, 'weasel')[0];
  if (!w2 || w2.res !== 'lock') fail(`an intact lock should stop a weasel (${w2 && w2.res})`); else ok('an intact lock stops a weasel');
  const s3 = night(clone(st), { before: (s, F) => { for (let i = 0; i < 4; i++) chick(s, F, A, 'Wisp' + i); F.lot[A].lock = 0; F.next = { type: 'weasel', edge: 'woods', lane: 1 }; } });
  const e3 = predEv(s3, t0, 'weasel')[0], gone = s3.farms[0].graves.filter(g => g.t === t0);
  if (!e3 || !(e3.kills >= 2) || gone.some(g => g.s !== 'c')) fail(`a weasel in an open coop should take chicks first (kills ${e3 && e3.kills}, ${gone.map(g => g.nm + ' ' + g.s).join(', ')})`); else ok(`chicks first: "${e3.txt}"`);
  if (!gone.length || !gone.every(g => /taken by a weasel/.test(g.how))) fail(`the headstones should say "taken by a weasel": ${gone.map(g => g.how).join(', ')}`);
});

tryIt('stray dogs', () => {
  if (!CM.PRED.stray) return;
  const st = toMe(CM.newGame(4703, { farms: 2, years: 3 })), t0 = st.t;
  const lockd = night(clone(st), { before: (s, F) => { F.lot[A].lock = 1; F.next = { type: 'stray', edge: 'road', lane: 2 }; } });
  const e1 = predEv(lockd, t0, 'stray')[0];
  // (2,2) is a run: the dog goes for the birds in the run on its way to the coop
  if (!e1) fail('no news of the stray dog'); else ok(`stray dog at a locked coop: ${e1.res}, "${e1.txt}"`);
  const k0 = CM.key(0, 2);
  let dug = 0, held = 0, wired = 0, n = 0;
  for (let i = 0; i < 24; i++) {
    const s = clone(st); s.rng = (s.rng + i * 7919) | 0;
    const a = night(s, { before: (x, F) => { F.lot[k0] = { k: 'fence' }; F.next = { type: 'stray', edge: 'road', lane: 2 }; } });
    const e = predEv(a, t0, 'stray')[0]; if (!e) continue; n++;
    if (e.res === 'fence') held++; else dug++;
    const s2 = clone(st); s2.rng = (s2.rng + i * 7919) | 0;
    const b = night(s2, { before: (x, F) => { F.lot[k0] = { k: 'fence', wire: 1 }; F.next = { type: 'stray', edge: 'road', lane: 2 }; } });
    const e2 = predEv(b, t0, 'stray')[0]; if (e2 && e2.res !== 'fence') wired++;
  }
  if (!dug || !held) fail(`a stray should dig under a plain fence now and then: ${dug} dug, ${held} held of ${n}`); else ok(`plain fence: ${dug} dug under, ${held} held`);
  if (wired) fail(`a stray got past a fence with a dig guard ${wired} times`); else ok('a fence with a dig guard always holds');
  const g = [];
  for (let i = 0; i < 12 && !g.length; i++) { const s = clone(st); s.rng = (s.rng + i * 104729) | 0; const a = night(s, { before: (x, F) => { F.lot[A].lock = 0; F.next = { type: 'stray', edge: 'woods', lane: 1 }; } }); g.push(...a.farms[0].graves.filter(z => z.t === t0)); }
  if (!g.length || !/taken by a stray dog/.test(g[0].how)) fail(`a stray's victim's headstone should say "taken by a stray dog": ${g.map(x => x.how).join(', ')}`); else ok(`headstone: ${g[0].nm} ${g[0].how}`);
});

async function screen() {
  const br = await pw.launch(); if (!br) { fail('Playwright not found (NODE_PATH=$(npm root -g))'); return; }
  for (const [w, h, mobile, tag] of pw.SIZES) {
    const errs = [], pg = await pw.page(br, w, h, mobile, errs);
    try { await pw.newFarm(pg, URL); } catch (e) { fail(`${tag}: the game didn't start: ${e.message}`); continue; }
    const r = await pg.evaluate(() => {
      const out = {};
      for (const k of ['rat', 'weasel', 'stray']) {
        const art = Draw.predator(k, 60); out[k + 'Art'] = /<(path|ellipse|circle)/.test(art);
        const before = (CMSound.count[k] || 0);
        CMSound.news({ k: 'pred', pred: k, f: 1, res: 'nothing', txt: '' });
        out[k + 'Cue'] = (CMSound.count[k] || 0) > before;
      }
      const F = CM_UI.S.st.farms[0]; F.lot['1,2'].rats = 2; F.lot['1,2'].cl = 1; CM_UI.render();
      out.ratsOnLot = !!document.querySelector('#main .lotsvg [data-rats]');
      return out;
    });
    for (const k of ['rat', 'weasel', 'stray']) { if (!r[k + 'Art']) fail(`${tag}: no art for the ${k}`); if (!r[k + 'Cue']) fail(`${tag}: no sound cue for the ${k}`); }
    if (!r.ratsOnLot) fail(`${tag}: the rats in coop A don't show on the lot`); else ok(`${tag}: rats show on the coop`);
    await pg.screenshot({ path: `${SHOTS}/new-${tag}-rats.png` });
    if (errs.length) fail(`${tag}: page errors: ${errs.join(' | ')}`);
    await pg.close();
  }
  await br.close();
}

(async () => {
  if (!process.env.NOSCREEN) await screen().catch(e => fail('the browser check crashed: ' + e.message));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})();
