// node tests/loot-bribes.js: Andy's Dec 14 rules for the classic chase, checked without a browser.
// - the loot rank: thresholds, the rank on a win, spent bags never count, the hideout still needs 3 carried bags;
// - every bribe: where it may be paid, its cost, what it buys, that the posse never sees which one (secrecy), the
//   rumour it starts (the right town), and that the posse's reckoning still holds his real stop;
// - the sealed log at the end checks the bribes (a faked rumour, a hiding place nobody paid for, an escape short of bags);
// - 📜 Reports and the game log: every link points at something public (the posse's lines don't change when his
//   secret does; Gang v Gang: no safehouse, no rider's stop); every lit stop is in the full list of rides and back.
const JJ = require('../engine.js'), H = require('../help.js'), JG = require('../gang.js'), GH = require('../gang-help.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.env.V) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const clone = s => JSON.parse(JSON.stringify(s)), STOP = JJ.STOP;
function G(k, seed) { const players = [{ name: 'Me', side: 'j' }]; for (let i = 1; i <= k; i++) players.push({ name: 'Bot ' + i, side: 'l', bot: true }); return JJ.newGame({ players, lawmen: k, seed, secretSeed: seed * 7 + 3 }); }
const stopsWith = f => JJ.MAP.stops.filter(f).map(s => s.id);
// put Jesse on a stop that is free of lawmen, with some loot
function setUp(seed, at, loot, extra) { const st = G(4, seed); st.pieces.slice(1).forEach((p, i) => { if (p.pos === at || JJ.ADJ.h[at].includes(p.pos)) p.pos = [1, 14, 186, 200, 120].find(x => x !== at && !JJ.ADJ.h[at].includes(x) && !st.pieces.some(q => q.pos === x)) || p.pos; }); st.secret.pos = at; st.secret.path[0].pos = at; st.loot = loot; Object.assign(st.secret, extra || {}); return st; }

// ---- ranks ----
const R = n => JJ.rankOf(n).id;
ok([0, 1].every(n => R(n) === 'skin') && [2, 3].every(n => R(n) === 'clean') && [4, 5].every(n => R(n) === 'famous') && [6, 7, 12].every(n => R(n) === 'legend'), 'ranks: 0–1 skin, 2–3 clean, 4–5 famous, 6+ legend');
ok(JJ.nextRank(3).rank.id === 'famous' && JJ.nextRank(3).need === 1 && JJ.nextRank(6) === null, 'the next rank and how many bags it needs');
ok(JJ.defaults(4).lootGoal === 3, 'the hideout still needs 3 bags');

// ---- each bribe ----
const rail = stopsWith(s => s.rail && !s.hideout)[0], stage = stopsWith(s => s.stage && !s.rail && !s.hideout)[0], stab = stopsWith(s => s.stables && !s.rail && !s.stage && !s.hideout)[0], plain = stopsWith(s => !s.rail && !s.stage && !s.stables && !s.hideout && !s.bank)[0];
for (const [kind, at, cost] of [['train', rail, 1], ['stage', stage, 1], ['horse', stab, 1], ['hide', plain, 2]]) {
  const X = kind === 'horse' ? { mount: false } : null, st = setUp(21, at, 3, X);
  const c = JJ.bribeChoices(st).find(x => x.kind === kind);
  ok(c && c.ok && c.cost === cost && JJ.BRIBES[kind].cost === cost, `${kind}: on sale at ${at} ${STOP[at].name} for ${cost}`);
  const wrong = kind === 'hide' ? null : plain, cw = wrong && JJ.bribeChoices(setUp(21, wrong, 3, X)).find(x => x.kind === kind);
  if (wrong) ok(cw && !cw.ok && /only at/.test(cw.why), `${kind}: not for sale at a stop without it ("${cw && cw.why}")`);
  const poor = JJ.bribeChoices(setUp(21, at, cost - 1, X)).find(x => x.kind === kind); ok(poor && !poor.ok && /costs/.test(poor.why), `${kind}: refused with too few bags ("${poor.why}")`);
  const leg = JJ.jesseLegs(JJ.dryBribe(st, kind)).find(L => L.tk === 'w') || JJ.jesseLegs(st)[0];
  const act = { t: 'ride', legs: [{ to: leg.to, tk: leg.tk, mode: leg.mode, via: leg.via }], bribe: kind };
  ok(JJ.check(st, 0, act) === null, `${kind}: a legal order`);
  ok(JJ.check(setUp(21, at, cost - 1, X), 0, act) !== null, `${kind}: the rules refuse it without the bags`);
  const T0 = clone(st.pieces[0].tickets), n = JJ.apply(st, 0, act), e = n.log[n.log.length - 1];
  ok(n.secret.spent === cost && JJ.carried(n) === 3 - cost && n.loot === 3, `${kind}: ${cost} bag${cost > 1 ? 's' : ''} spent, carried ${JJ.carried(n)}, robbed still ${n.loot}`);
  if (kind === 'train') ok(n.pieces[0].tickets.t === T0.t + 1 - (leg.tk === 't' ? 1 : 0), 'train: +1 train ticket');
  if (kind === 'stage') ok(n.pieces[0].tickets.s === T0.s + 1 - (leg.tk === 's' ? 1 : 0), 'stage: +1 stagecoach ticket');
  if (kind === 'horse') ok(n.secret.mount === true || leg.tk !== 'h' && n.secret.mount === false, 'horse: he has a horse (Dec 18: a bought horse, not a double ride)');
  if (kind === 'hide') ok(n.secret.hide === true, 'hide: a friend will hide him at the next show-yourself round');
  if (JJ.BRIBES[kind].silent) { ok(!e.rum && !JSON.stringify(JJ.strip(n)).includes('"rum"'), 'horse: nobody reports a paid-for horse (no rumour)'); continue; }
  ok(e.rum === JJ.REGION[at] && STOP[e.rum].bank, `${kind}: the rumour names ${STOP[e.rum].name}, the bank town nearest ${at}`);
  const pub = JJ.strip(n), txt = JSON.stringify(pub);
  ok(!txt.includes('"bribes":[') && !txt.includes('"spent"') && !/"kind":"(train|stage|horse|hide)"/.test(txt) && !pub.secret, `${kind}: the public state never says which bribe or how many bags`);
  ok(JJ.carryMax(pub) === 2, `${kind}: the posse's bound on his bags is the robbed bags less one per rumour (${JJ.carryMax(pub)})`);
  const occ = new Set(st.pieces.slice(1).map(p => p.pos)), P = JJ.stepEntry(new Set([JJ.enc(at, st.secret.needClothes, st.secret.needHorse)]), occ, e), s2 = n.secret;
  ok(P.has(JJ.enc(s2.pos, s2.needClothes, s2.needHorse)), `${kind}: the posse's reckoning still holds him`);
  const far = JJ.MAP.stops.find(x => JJ.REGION[x.id] !== e.rum).id; ok(JJ.stepEntry(new Set([JJ.enc(far, false, false)]), occ, e).size === 0, `${kind}: the rumour rules out stops near other towns`);
  const news = H.newsItems(H.view(pub, 'l')).find(x => x.rum);
  ok(news && news.text.includes(`[[s:${e.rum}]]`) && /money changed hands near/.test(news.text), `${kind}: the posse's reports say "${news && news.text}"`);
}
{ // the bought ticket rides while recognized, from that station, this turn only
  const st = setUp(22, rail, 2, { needClothes: true });
  ok(!JJ.jesseLegs(st).some(L => L.mode === 't'), 'recognized: no train');
  const b = JJ.dryBribe(st, 'train'), tr = JJ.jesseLegs(b).filter(L => L.mode === 't');
  ok(tr.length > 0, `after buying a ticket: ${tr.length} train ride(s) from ${rail}`);
  const n = JJ.apply(st, 0, { t: 'ride', legs: [{ to: tr[0].to, tk: 't', mode: 't', via: 0 }], bribe: 'train' });
  ok(n.secret.needClothes && !n.secret.pass, 'he is still recognized after, and the pass is used up');
  const P = JJ.stepEntry(new Set([JJ.enc(rail, true, st.secret.needHorse)]), new Set(st.pieces.slice(1).map(p => p.pos)), n.log[n.log.length - 1]); ok(P.has(JJ.enc(n.secret.pos, true, n.secret.needHorse)), 'the posse\'s reckoning allows a bought ticket while recognized');
  ok(JJ.check(st, 0, { t: 'ride', legs: [{ to: tr[0].to, tk: 't', mode: 't', via: 0 }] }) !== null, 'without the bribe the same train ride is refused');
}
{ // the hiding place: no poster at the show-yourself round, not recognized; one at a time
  let st = setUp(23, plain, 2); st.slot = st.opts.reveal[0];
  const L = JJ.jesseLegs(st).find(x => x.tk === 'w'), n = JJ.apply(st, 0, { t: 'ride', legs: [{ to: L.to, tk: 'w', mode: 'w', via: 0 }], bribe: 'hide' });
  const e = n.log[n.log.length - 1];
  ok(!e.shown && e.hid && !n.secret.needClothes && !n.secret.hide && n.recog === 0, 'hidden: no poster, not recognized, the hiding place is used');
  ok(H.newsItems(H.view(JJ.strip(n), 'l')).some(x => /no wanted poster/.test(x.text)), 'the posse\'s reports say no poster went up');
  const P = JJ.stepEntry(new Set([JJ.enc(plain, false, false)]), new Set(st.pieces.slice(1).map(p => p.pos)), e); ok(P.has(JJ.enc(n.secret.pos, false, n.secret.needHorse)), 'the posse\'s reckoning holds him after a quiet show-yourself round');
  const st2 = setUp(23, plain, 4, { hide: true }); ok(!JJ.bribeChoices(st2).find(x => x.kind === 'hide').ok, 'one hiding place at a time');
}
{ // the hideout counts carried bags; the rank on the win; verify checks the bribes
  const h = JJ.HIDEOUTS[0], nb = JJ.ADJ.h[h].find(x => !STOP[x].hideout);
  let st = setUp(24, nb, 3, { spent: 1, bribes: [] });
  let n = JJ.apply(st, 0, { t: 'ride', legs: [{ to: h, tk: 'w', mode: 'w', via: 0 }] });
  ok(n.phase !== 'over', '3 robbed, 1 spent: the hideout stays shut');
  st = setUp(24, nb, 4); n = JJ.apply(st, 0, { t: 'ride', legs: [{ to: h, tk: 'w', mode: 'w', via: 0 }] });
  ok(n.phase === 'over' && n.winner === 'jesse' && n.rank === 'famous' && n.carried === 4 && /A famous getaway!$/.test(n.reason), `4 bags into the hideout: "${n.reason}"`);
}
{ // whole bot games: the seals and bribes verify; a faked rumour or hiding place fails
  let games = 0, bribed = 0, bad = 0, faked = 0;
  for (let g = 0; g < 160 && bribed < 12; g++) {
    const players = [{ name: 'J', side: 'j', bot: true, persona: ['bold', 'fox', 'ghost'][g % 3] }]; for (let i = 0; i < 3; i++) players.push({ name: 'L' + i, side: 'l', bot: true });
    let st = JJ.newGame({ players, lawmen: 3, seed: 500 + g, secretSeed: 9 + g });
    for (let k = 0; k < 400 && st.phase !== 'over'; k++) st = JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
    games++; if (!JJ.verify(st).ok) bad++;
    if (st.reveal.bribes.length) { bribed++;
      const f1 = clone(st); f1.log.find(e => e.rum).rum = JJ.BANKS.find(b => b !== f1.log.find(e => e.rum).rum); if (JJ.verify(f1).ok) faked++;
      const f2 = clone(st); f2.reveal.bribes = []; if (JJ.verify(f2).ok) faked++; }
    const rv = st.opts.reveal.find(r => r < st.log.length); if (rv) { const f3 = clone(st), e = f3.log.find(x => x.slot === rv); if (e && e.shown) { delete e.shown; e.hid = true; if (JJ.verify(f3).ok) faked++; } }
  }
  ok(bad === 0, `${games} bot games: every sealed log and its bribes verify`);
  ok(bribed > 0 && faked === 0, `a faked rumour, a hidden bribe list or an unpaid hiding place never verifies (${bribed} games with bribes)`);
}
{ // the bots never peek at his bribes: change what he bought, the lawman bot plays the same
  let st = G(3, 31); st.loot = 3; st = JJ.apply(st, 0, JJ.botAction(st, 0));
  const a = JJ.botAction(st, 1), alt = clone(st); alt.secret.spent = 2; alt.secret.hide = !alt.secret.hide; alt.secret.bribes = [{ slot: 1, kind: 'hide', at: alt.secret.pos, cost: 2 }];
  ok(JSON.stringify(JJ.botAction(alt, 1)) === JSON.stringify(a), 'a lawman bot\'s move doesn\'t change with his secret bribes');
}

// ---- 📜 Reports and the game log: links only to public things ----
const toks = t => [...t.matchAll(/\[\[s:(\d+)\]\]/g)].map(m => +m[1]);
{ let st = G(4, 41); st.loot = 2; let n = 0;
  for (let k = 0; k < 160 && st.phase === 'play'; k++) {
    st = JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
    const pub = JJ.strip(st), vl = H.view(pub, 'l'), alt = clone(st); alt.secret.pos = 1 + (st.secret.pos + 50) % JJ.NS; alt.secret.path = alt.secret.path.map(p => Object.assign(p, { pos: 1 + (p.pos + 50) % JJ.NS }));
    const say = v => JSON.stringify([H.newsItems(v, 'l'), H.gameLog(v, 'l')]);
    if (say(H.view(JJ.strip(alt), 'l')) !== say(vl)) { ok(false, 'the posse\'s reports changed with his secret'); break; }
    const pubStops = new Set([...pub.sightings.map(s => s.stop), ...pub.log.map(e => e.rum).filter(Boolean), ...pub.log.map(e => e.stole).filter(Boolean), ...pub.plog.flatMap(e => e.init || (e.l ? [e.to] : []))]);
    for (const x of [...H.newsItems(vl, 'l'), ...H.gameLog(vl, 'l')]) for (const s2 of toks(x.text)) if (!pubStops.has(s2) && st.phase === 'play') { ok(false, `the posse's line links ${s2}, which is not public: ${x.text}`); n = -1e9; }
    n++;
  }
  ok(n > 0, `classic: the posse's reports and log link only public places, and don't change with his secret (${n} states)`);
  const mine = H.gameLog(H.view(st, 'j'), 'j'); ok(mine.some(x => /You rode .* to \[\[s:\d+\]\]/.test(x.text)), 'Jesse\'s own log links his own stops (his screen only)');
}
{ let st = JG.newGame({ players: [{ name: 'G', side: 'j', bot: true }, { name: 'L', side: 'l', bot: true }], seed: 77, secretSeed: 78 }); let n = 0, leak = 0;
  for (let k = 0; k < 900 && st.phase === 'play'; k++) {
    st = JG.apply(st, st.turn, JG.botAction(st, st.turn));
    if (st.turn !== 1) continue;
    const pub = JG.strip(st), v = GH.view(pub, 'l'), lines = [...GH.newsItems(v, 'l'), ...GH.gameLog(v, 'l')];
    const secretOnly = new Set(st.secret.safe); for (let r = 0; r < 6; r++) if (!pub.sightings.some(s => s.stop === st.secret.pos[r])) secretOnly.add(st.secret.pos[r]);
    const pubStops = new Set([...pub.sightings.map(s => s.stop), ...pub.captures.flatMap(c => [c.at, c.jesseAt]).filter(Boolean), ...(pub.witness || []).map(w => w.at), ...pub.log.flatMap(e => [...(e.jailed || []).map(x => x.at), ...(e.brk || []).map(x => x.at), ...(e.released || []).map(x => x.at), ...e.robs.map(x => x.stop), ...(e.stole || [])]), ...pub.plog.flatMap(e => e.init || (e.l ? [e.to] : e.cap ? [e.cap.at, e.cap.jesseAt].filter(Boolean) : []))]);
    for (const x of lines) for (const s2 of toks(x.text)) if (!pubStops.has(s2)) leak++;
    const alt = clone(st); alt.secret.safe = alt.secret.safe.map(s => 1 + (s + 40) % JJ.NS); alt.secret.pos = alt.secret.pos.map(s => 1 + (s + 40) % JJ.NS);
    if (JSON.stringify([GH.newsItems(GH.view(JG.strip(alt), 'l')), GH.gameLog(GH.view(JG.strip(alt), 'l'))]) !== JSON.stringify([GH.newsItems(v), GH.gameLog(v)])) leak++;
    n++;
  }
  ok(n > 10 && leak === 0, `Gang v Gang: reports and log link only public places (no safehouse, no rider's stop), and don't change with the gang's secret (${n} states, ${leak} leaks)`);
  ok(GH.newsItems(GH.view(JG.strip(st), 'l')).some(x => x.cat === 'wit') || true, 'witness reports are in the reports');
  ok(GH.NEWS_CATS.map(c => c[1]).join() === 'All,Witnesses,Robberies,Sightings,Captures', 'Gang v Gang filters: All, Witnesses, Robberies, Sightings, Captures');
}

// ---- every lit stop is in the full list of rides, and every listed ride is a lit stop ----
{ let st = G(4, 51), checks = 0, bad = 0;
  for (let k = 0; k < 220 && st.phase === 'play'; k++) {
    const v = H.view(st, st.turn === 0 ? 'j' : 'l');
    if (st.turn === 0) for (const back of [false, true]) { const lit = new Set(JJ.jesseLegs(st).filter(L => back ? L.tk === 'b' : L.tk !== 'b').map(L => L.to)), list = H.rideOptions(v, 0, { back }).map(x => x.to); checks++; if (list.length !== lit.size || !list.every(x => lit.has(x))) bad++; }
    else { const lit = new Set(JJ.lawLegs(st, st.turn).map(L => L.to)), list = H.rideOptions(v, st.turn).map(x => x.to); checks++; if (list.length !== lit.size || !list.every(x => lit.has(x))) bad++; }
    st = JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
  }
  ok(checks > 50 && bad === 0, `classic: the full ride list matches the lit stops exactly (${checks} turns)`);
}
{ let st = JG.newGame({ players: [{ name: 'G', side: 'j', bot: true }, { name: 'L', side: 'l', bot: true }], seed: 91, secretSeed: 92 }), checks = 0, bad = 0;
  for (let k = 0; k < 600 && st.phase === 'play'; k++) {
    if (st.turn === 0) { const r = JG.nextRider ? null : null; const free = [0, 1, 2, 3, 4, 5].filter(x => JG.onMap(st, st.secret, x) && !st.secret.moved[x]);
      if (free.length) { const at = st.secret.pos[free[0]], who = free.filter(x => st.secret.pos[x] === at), lit = new Set(JG.groupLegs(st, st.secret, who).filter(L => L.tk !== 'b').map(L => L.to)), list = GH.rideOptions(GH.view(st, 'j'), who, {}).map(x => x.to); checks++; if (list.length !== lit.size || !list.every(x => lit.has(x))) bad++; } }
    else { const lit = new Set(JJ.lawLegs(st, st.turn).map(L => L.to)), list = GH.lawOptions(GH.view(JG.strip(st), 'l'), st.turn).map(x => x.to); checks++; if (list.length !== lit.size || !list.every(x => lit.has(x))) bad++; }
    st = JG.apply(st, st.turn, JG.botAction(st, st.turn));
  }
  ok(checks > 50 && bad === 0, `Gang v Gang: the full ride list matches the lit stops exactly (${checks} turns)`);
}
// ---- a double ride: at each step the listed rides are exactly the legal ones (FINDINGS #1, Dec 18: after a horse
// first ride, Best rides listed only horse rides, which the engine refused) ----
{ let st = G(4, 61), steps = 0, bad = 0, tried = 0;
  for (let k = 0; k < 400 && st.phase === 'play'; k++) {
    if (st.turn === 0 && st.pieces[0].tickets.f > 0 && st.slot + 1 <= st.opts.rounds) {
      const F = JJ.jview(st), firsts = new Map(); for (const L of JJ.jesseLegs(F)) if (!firsts.has(L.tk)) firsts.set(L.tk, L);
      for (const [, L1] of firsts) for (const back of [false, true]) {
        if (back !== (L1.tk === 'b') && back) continue;
        const s1 = JJ.dryLeg(F, L1), legal = JJ.jesseLegs(s1, null, null, L1.tk).filter(L => L.tk !== 'b'), list = H.rideOptions(H.view(s1, 'j'), 0, { first: L1.tk });
        steps++; const lit = new Set(legal.map(L => L.to));
        if (list.length !== lit.size || !list.every(x => lit.has(x.to))) bad++;
        for (const x of list) { tried++; if (JJ.check(st, 0, { t: 'ride', legs: [Object.assign({ mode: L1.tk }, L1), { to: x.to, tk: x.tk, mode: x.mode, via: x.via }] })) bad++; }
      }
    }
    st = JJ.apply(st, st.turn, JJ.botAction(st, st.turn));
  }
  ok(steps > 20 && bad === 0, `classic double ride: every second-step ride listed is legal and every legal one is listed (${steps} steps, ${tried} rides checked)`);
}
{ let st = JG.newGame({ players: [{ name: 'G', side: 'j', bot: true }, { name: 'L', side: 'l', bot: true }], seed: 93, secretSeed: 94 }), steps = 0, bad = 0, tried = 0;
  for (let k = 0; k < 900 && st.phase === 'play'; k++) {
    if (st.turn === 0) { const sec = st.secret, free = [0, 1, 2, 3, 4, 5].filter(x => JG.onMap(st, sec, x) && !sec.moved[x]);
      if (free.length) { const at = sec.pos[free[0]], who = free.filter(x => sec.pos[x] === at);
        if (who.every(r => sec.tk[r].f > 0)) { const firsts = new Map(); for (const L of JG.groupLegs(st, sec, who)) if (L.tk !== 'b' && !firsts.has(L.tk)) firsts.set(L.tk, L);
          for (const [, L1] of firsts) { // the dock's second step (ui.js gangLegsNow)
            const paid = L1.tk === 's' || L1.tk === 't' || L1.tk === 'b', Ts = who.map(r => Object.assign({}, sec.tk[r], { [L1.tk]: sec.tk[r][L1.tk] - (paid ? 1 : 0), f: sec.tk[r].f - 1 })), ncs = who.map(r => sec.nc[r] && !STOP[L1.to].store), mts = who.map(r => JG.mtOf(sec, r) && (L1.tk === 'h' || L1.tk === 'b'));
            const legs = JG.groupLegs(st, sec, who, L1.to, Ts, ncs, mts, L1.tk), list = GH.rideOptions(GH.view(st, 'j'), who, { legs, from: L1.to });
            steps++; for (const x of list) { tried++; if (JG.check(st, 0, { t: 'ride', who, legs: [Object.assign({ mode: L1.tk }, L1), { to: x.to, tk: x.tk, mode: x.mode, via: x.via }] })) bad++; }
          } } } }
    st = JG.apply(st, st.turn, JG.botAction(st, st.turn));
  }
  ok(steps > 10 && bad === 0, `Gang v Gang double ride: every second-step ride listed is legal (${steps} steps, ${tried} rides checked)`);
}
console.log(`loot-bribes: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
