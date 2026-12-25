// node tests/explain.js [games]: the game explains itself (help.js), checked without a browser.
// - the tour: 6 to 10 steps, each with a title, short text and a target; one waits for a real march;
// - the advice line in staged states (take land, attack, a threat from a bot's intent, troops with no leader, buying
//   walls, roads, a city, the last year, a battle, someone else's turn), and it reads only the seat's view;
// - intents: the bots' likely next moves, from the engine's own bot on the seat's view; they never change the state;
// - every checklist (buy, road, march, envoys, retreat) agrees with LR.check over 50+ real bot games;
// - the resource flows: tribute and buying events carry the right numbers, the tribute line matches;
// - marchOptions (the choices side by side), the status lines and "while you were away".
const LR = require('../engine.js'), H = require('../help.js');
const GAMES = +(process.argv[2] || 54);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.env.V) console.log('ok   ' + m); } else { fail++; console.log('FAIL ' + m); } };
const clone = s => JSON.parse(JSON.stringify(s));
// every war draws its own map and its first Caesar from the seed: the staged scenes name seat 1 to go first (firstSeat, as
// a war staged by hand may), in fair weather, on the map of seed 11 (byName: the short names on its board)
const G = (n, seed, opts) => LR.newGame({ players: Array.from({ length: n || 3 }, (_, i) => ({ name: i ? ['Caesar Livia', 'Caesar Gaius', 'Caesar Tullia', 'Caesar Brutus', 'Caesar Junia'][i - 1] : 'Caesar Marcus', bot: i > 0 })), options: Object.assign({ years: 5, firstSeat: 0, weather: false }, opts || {}), seed: seed || 11 });
// a whole war as players get it: weather on, the first Caesar from the seed
const W = (n, seed, opts) => G(n, seed, Object.assign({ firstSeat: null, weather: true }, opts));
const V = (st, pid) => H.view(st, pid == null ? 0 : pid);
const P = LR.P, byName = n => P.find(p => p.short === n).id;
const texts = c => c.items.map(i => i.text);
// empty the board around a province: nobody's troops or leaders there or next door (the seat's own stay home)
function clearAround(st, p) { for (const q of [p].concat(P[p].adj)) { st.army[q] = {}; for (const l of st.leaders) if (l.loc === q && l.alive) l.loc = st.players[l.pid].home; } }
function put(st, p, pid, u, leaders) { st.army[p][pid] = Object.assign({ i: 0, c: 0, k: 0, ti: 0, tc: 0, tk: 0 }, u); let n = leaders || 0; for (const l of st.leaders) if (n && l.alive && l.pid === pid && l.kind === 'general' && l.loc === st.players[pid].home) { l.loc = p; l.u = { i: 0, c: 0, k: 0 }; n--; } }

// ---- the tour ----
const T = H.TOUR;
ok(T.length >= 6 && T.length <= 10, `the tour has ${T.length} steps (6 to 10)`);
ok(T.every(t => t.id && t.title && t.target && t.text.length > 60 && t.text.length < 420), 'each step has an id, a title, a target and a short text');
ok(T.filter(t => t.wait === 'act').length === 1 && /Try it now/.test(T.find(t => t.wait === 'act').text), 'one step says "Try it now" and waits for a real march');
ok(['empire', 'legions', 'muster', 'march', 'battle', 'tribute', 'buy', 'treaty', 'win'].join() === T.map(t => t.id).join(), `the steps, in the README's order: ${T.map(t => t.id).join(', ')}`);

// ---- the advice line, staged ----
{ // the first turn: take the free land next door
  const st = G(4, 11), v = V(st), a = H.advice(v, 0, { intents: H.intents(v, 0) });
  ok(a[0].k === 'take' && a[0].text === `Take ${P[a[0].target].name} (+${P[a[0].target].value} tribute): General Agrippa in ${P[a[0].prov].name} can march there with 4 troops` && P[a[0].prov].adj.includes(a[0].target) && st.own[a[0].target] === -1 && a[0].prov === st.players[0].home, `first turn: "${a[0].text}"`);
  ok(a[a.length - 1].k === 'end' && /^Done marching\? Then battles, tribute \(\+9\) and buying$/.test(a[a.length - 1].text), `the last line ends the march: "${a[a.length - 1].text}"`);
}
{ // a good attack: 7 against 2 next door
  const st = G(3, 11), home = st.players[0].home, t = P[home].adj.find(q => !P[home].seas || true);
  clearAround(st, home); put(st, home, 0, { i: 5, c: 1, k: 1 }); for (const l of st.leaders) if (l.pid === 0) { l.loc = home; l.u = { i: 0, c: 0, k: 0 }; }
  st.own[t] = 1; put(st, t, 1, { i: 2 }, 1);
  const a = H.advice(V(st), 0)[0];
  ok(a.k === 'attack' && a.text === `Attack ${P[t].name}: General Agrippa in ${P[home].name} leads 7 against ${st.players[1].name}'s 2` && a.prov === home && a.target === t, `a good attack: "${a.text}"`);
  // the choices side by side for that legion
  const L = st.leaders.find(l => l.pid === 0 && l.kind === 'general'), opts = H.marchOptions(V(st), 0, L.id, { i: 5, c: 1, k: 1 });
  ok(opts[0].kind === 'attack' && opts[0].to === t && opts[0].text === `⚔ ${P[t].name}: 7 against ${st.players[1].name}'s 2, good odds` && opts.some(o => o.kind === 'claim' && /unclaimed, \+\d+ tribute/.test(o.text)), `march options: ${opts.slice(0, 3).map(o => o.text).join(' / ')}`);
  // a strong defender behind walls: long odds, no attack advice
  st.city[t] = 1; st.fort[t] = 1; st.army[t][1].i = 6; st.army[t][1].k = 2;
  const o2 = H.marchOptions(V(st), 0, L.id, { i: 5, c: 1, k: 1 }).find(o => o.to === t);
  ok(o2 && o2.text === `⚔ ${P[t].name}: 7 against ${st.players[1].name}'s 8 behind walls, long odds` && !H.advice(V(st), 0).some(x => x.k === 'attack'), `long odds behind walls: "${o2 && o2.text}", no attack advice`);
}
{ // a bot's intent: it will attack your weak province next turn
  const st = G(3, 11), home = st.players[0].home, me = byName('Thracia'), bot = 1;
  clearAround(st, me); st.own[me] = 0; put(st, me, 0, { i: 1 }, 1);
  const nb = P[me].adj.find(q => q !== home && !P[home].adj.includes(q) && q !== me) ?? P[me].adj[0];
  st.own[nb] = bot; put(st, nb, bot, { i: 6, c: 1 }, 1);
  const before = JSON.stringify(st), v = V(st), its = H.intents(v, 0);
  ok(JSON.stringify(st) === before, 'computing intents changes nothing');
  const hit = its.find(i => i.pid === bot && i.to === me);
  ok(!!hit && hit.attack && hit.foe === 0 && H.intentText(v, hit, 0) === `⚔ attacks you in ${P[me].name}: 7 against 1`, `the bot's intent: "${hit && H.intentText(v, hit, 0)}"`);
  const a = H.advice(v, 0, { intents: its })[0];
  ok(a.k === 'threat' && a.text === `⚠ ${st.players[bot].name} will likely attack ${P[me].name} next turn: 7 against your 1. Bring troops` && a.prov === me, `the threat line: "${a.text}"`);
  // the bot's secret personality doesn't change what you are shown
  const st2 = clone(st); st2.players[bot].persona = st2.players[bot].persona === 'wall' ? 'conqueror' : 'wall'; st2.seed ^= 12345;
  ok(JSON.stringify(H.intents(V(st2), 0)) === JSON.stringify(its), 'intents read only the seat\'s view (another secret personality, the same intents)');
  // off turn, the line still warns you, then says who is moving
  st.turn = bot; st.oi = st.order.indexOf(bot); const a2 = H.advice(V(st), 0, { intents: H.intents(V(st), 0) });
  ok(a2[0].k === 'threat' && /Get ready$/.test(a2[0].text) && a2[a2.length - 1].k === 'wait', `someone else's turn: "${a2[0].text}" then "${a2[a2.length - 1].text}"`);
}
{ // troops with no leader, and the Caesar in danger
  const st = G(3, 11), p = byName('Thracia'); clearAround(st, p); st.own[p] = 0; put(st, p, 0, { i: 3 });
  const a = H.advice(V(st), 0).find(x => x.k === 'unled');
  ok(!!a && a.text === `3 troops in ${P[p].name} have no leader: they can't march and fight at −1. Send a general` && a.prov === p, `no leader: "${a && a.text}"`);
  ok(H.campStatus(V(st), 0, p).text === "⚠ 3 troops, no leader: they can't march and fight at −1", 'the camp says it too');
  const c = st.leaders.find(l => l.pid === 0 && l.kind === 'caesar'); c.loc = p; const nb = P[p].adj.find(q => q !== st.players[0].home); st.own[nb] = 2; put(st, nb, 2, { i: 6 }, 1);
  const b = H.advice(V(st), 0).find(x => x.k === 'caesar');
  ok(!!b && b.text === `Your Caesar in ${P[p].name} has 3 troops; ${st.players[2].name}'s 6 are next door. Keep him safe`, `Caesar in danger: "${b && b.text}"`);
  ok(/^⚠ your Caesar is here: .+'s 6 are next door, you have 3$/.test(H.campStatus(V(st), 0, p).text), `camp status: "${H.campStatus(V(st), 0, p).text}"`);
}
{ // buying: walls for a threatened city, a free road, a city, the last year
  const st = G(3, 11), home = st.players[0].home; st.step = 'buy'; st.players[0].gold = 200;
  const a1 = byName('Thracia'), a2 = byName('Illyricum'); st.own[a1] = 0; st.own[a2] = 0; st.city[a1] = 1; st.city[a2] = 1; st.own[byName('Achaea')] = 0;
  let a = H.advice(V(st), 0);
  ok(a.some(x => x.k === 'road' && [[a1, a2], [a2, a1]].some(([f, t]) => x.text === `Pave a free road from ${P[f].name} to ${P[t].name}: +1 point, and legions march any distance on your roads`)), `a free road: "${(a.find(x => x.k === 'road') || {}).text}"`);
  const nb = byName('Dacia'); st.own[nb] = 1; put(st, nb, 1, { i: 4 }, 1);
  a = H.advice(V(st), 0); const w = a.find(x => x.k === 'fort');
  ok(!!w && (w.prov === a1 || w.prov === a2) && w.text === `Wall ${P[w.prov].name} (24 talents): ${st.players[1].name}'s 4 are close. Walls give its defenders +1`, `walls: "${w && w.text}"`);
  const c = a.find(x => x.k === 'city'); ok(!!c && c.prov === byName('Achaea') && c.text === `Found a city in ${P[c.prov].name} (32 talents): +6 tribute a turn, paid back in 6 turns`, `a city: "${c && c.text}"`);
  st.round = st.opts.roundLimit - 1; a = H.advice(V(st), 0); ok(a.some(x => x.k === 'points' && /^Last year of the war/.test(x.text)), 'the last year: buy points');
  st.players[0].gold = 3; a = H.advice(V(st), 0); ok(a[a.length - 1].text === 'Done buying? End turn ▸ (you keep 3 talents)' && !a.some(x => x.k === 'city' || x.k === 'fort'), 'no money: only End turn');
  st.own[home] = 1; ok(H.advice(V(st), 0)[0].k === 'home', 'home lost: says so first');
}
{ // a battle of yours
  let st = G(3, 11); const home = st.players[0].home, t = P[home].adj[0];
  clearAround(st, home); put(st, home, 0, { i: 4, c: 1, k: 1 }, 2); st.own[t] = 1; put(st, t, 1, { i: 2 }, 1);
  const L = st.leaders.find(l => l.pid === 0 && l.loc === home && l.kind === 'general');
  st = LR.apply(st, 0, { t: 'move', leader: L.id, i: 4, c: 1, k: 1, to: t }); st = LR.apply(st, 0, { t: 'endMove' });
  const a = H.advice(V(st), 0)[0];
  ok(st.step === 'battle' && a.k === 'battle' && a.text.startsWith(`Battle for ${P[t].name}: your 6 against ${st.players[1].name}'s 2, you roll +`), `a battle: "${a.text}"`);
  const r = H.retreatChecklist(V(st), 0); ok(!r.ok && texts(r).includes('✗ fight at least one round first') && !!LR.check(st, 0, { t: 'retreat', to: home }), 'retreat before a round: the checklist says why, and LR.check agrees');
}
// a line's own words: every war names its merged provinces anew ("Gallia (Narbonensis + Aquitania)"), so each full name is
// counted at its length on the board ("Gallia")
const board = H.boardNames; // the same words the screen puts in the advice line (ui.js)
// the advice reads only the seat's view: shuffling the hidden parts changes nothing; and every line stays short
{ let same = 0, diff = 0, longest = '', nadv = 0;
  for (const seed of [8, 18, 28]) { let st = W(4, seed, { years: 2 }), k = 0;
    while (st.phase === 'play' && k++ < 900) {
      const pid = 0;
      if (k % 3 === 0) {
        const st2 = clone(st); const ks = LR.PERSONA_KEYS; st2.players.forEach((p, i) => { if (p.bot) p.persona = ks[(ks.indexOf(p.persona) + 3 + i) % ks.length]; }); st2.seed = (st2.seed * 7 + 13) | 0;
        st2.offers = st2.offers.concat([{ from: 1, to: 2, years: 1, round: st2.round }]);
        const v1 = V(st, pid), v2 = V(st2, pid);
        const t1 = JSON.stringify(H.advice(v1, pid, { intents: H.intents(v1, pid) })), t2 = JSON.stringify(H.advice(v2, pid, { intents: H.intents(v2, pid) }));
        if (t1 === t2) same++; else diff++;
        for (const x of JSON.parse(t1)) { nadv++; const t = board(x.text); if (t.length > longest.length) longest = t; }
      }
      st = LR.apply(st, st.turn, LR.botAction(st, st.turn));
    } }
  ok(diff === 0 && same > 100, `advice reads only the seat's view (${same} states, ${diff} changed by hidden information)`);
  ok(longest.length <= 130, `advice lines stay short, names as on the board (longest ${longest.length}: "${longest}")`);
}

// ---- checklists agree with LR.check over real games ----
{ const agree = { buy: 0, shop: 0, road: 0, march: 0, propose: 0, retreat: 0 }, bad = [];
  const cmp = (kind, c, err) => { if (c.ok === !err) agree[kind]++; else if (bad.length < 6) bad.push(`${kind}: check "${err}" vs ${texts(c).join(', ')}`); else bad.push(1); };
  const SHOP = { i: 'i', c: 'c', k: 'k', galley: 'galley', city: 'city', fort: 'fort' };
  let games = 0, states = 0;
  for (let g = 0; g < GAMES; g++) {
    let st = W(2 + (g % 4), 1000 + g * 7, { years: 1 + (g % 2), richStart: g % 3 === 0 }); games++; let k = 0;
    while (st.phase === 'play' && k++ < 700) {
      const pid = st.turn, v = V(st, pid); states++;
      if (st.step === 'buy') {
        for (const it in SHOP) {
          const any = it === 'galley' ? LR.SEA.some(z => !LR.check(st, pid, { t: 'buy', item: it, at: z.id })) : it === 'city' || it === 'fort' ? P.some(p => !LR.check(st, pid, { t: 'buy', item: it, at: p.id })) : !LR.check(st, pid, { t: 'buy', item: it });
          cmp('shop', H.buyChecklist(v, pid, it), any ? null : 'none');
        }
        for (const p of P) { cmp('buy', H.buyChecklist(v, pid, 'city', p.id), LR.check(st, pid, { t: 'buy', item: 'city', at: p.id })); cmp('buy', H.buyChecklist(v, pid, 'fort', p.id), LR.check(st, pid, { t: 'buy', item: 'fort', at: p.id })); }
        for (let z = 0; z < LR.SEA.length; z++) cmp('buy', H.buyChecklist(v, pid, 'galley', z), LR.check(st, pid, { t: 'buy', item: 'galley', at: z }));
        let anyRoad = false; for (const p of P) for (const q of p.adj) { const e = LR.check(st, pid, { t: 'road', a: p.id, b: q }); if (!e) anyRoad = true; if (st.own[p.id] === pid) cmp('road', H.roadChecklist(v, pid, p.id, q), e); }
        cmp('road', H.roadChecklist(v, pid), anyRoad ? null : 'none');
      }
      if (st.step === 'move') {
        for (const L of st.leaders.filter(l => l.pid === pid && l.alive)) {
          const u = H.legionOf(v, L), r = LR.reach(st, L.id, u), tos = [...r.keys()].concat([(L.loc + 5) % P.length, (L.loc + 17) % P.length, P[L.loc].adj[0]]);
          for (const to of tos) cmp('march', H.marchChecklist(v, pid, { leader: L.id, i: u.i, c: u.c, k: u.k, to }), LR.check(st, pid, { t: 'move', leader: L.id, i: u.i, c: u.c, k: u.k, to }));
          cmp('march', H.marchChecklist(v, pid, { leader: L.id, i: 9, c: 0, k: 0, to: P[L.loc].adj[0] }), LR.check(st, pid, { t: 'move', leader: L.id, i: 9, c: 0, k: 0, to: P[L.loc].adj[0] }));
        }
      }
      if (k % 2 === 0) for (const q of st.players) for (const y of [1, 2]) cmp('propose', H.proposeChecklist(v, pid, q.id, y), LR.check(st, pid, { t: 'propose', to: q.id, years: y }));
      if (st.step === 'battle') { const list = LR.retreatTo(st); cmp('retreat', H.retreatChecklist(v, pid), list.some(to => !LR.check(st, pid, { t: 'retreat', to })) ? null : 'none'); for (const p of P[st.battle && !st.battle.sea ? st.battle.at : 0].adj) cmp('retreat', H.retreatChecklist(v, pid, p), LR.check(st, pid, { t: 'retreat', to: p })); }
      // someone else asking: every checklist says it isn't their turn, as the rules do
      if (k % 5 === 0) { const o = (pid + 1) % st.players.length; cmp('buy', H.buyChecklist(V(st, o), o, 'i'), LR.check(st, o, { t: 'buy', item: 'i' })); }
      st = LR.apply(st, pid, LR.botAction(st, pid));
    }
  }
  const nb = bad.length; const tot = Object.values(agree).reduce((a, b) => a + b, 0);
  ok(nb === 0 && games >= 50 && agree.buy > 1000 && agree.shop > 300 && agree.march > 1000 && agree.road > 300 && agree.propose > 1000 && agree.retreat > 50, `every checklist agrees with LR.check over ${games} bot games, ${states} states (${Object.entries(agree).map(([k, n]) => `${k} ${n}`).join(', ')}; ${tot} checks)${nb ? '; DISAGREE: ' + bad.filter(x => x !== 1).join(' / ') + ` (${nb})` : ''}`);
}
// the checklists' numbers, staged
{ const st = G(3, 11), pid = 0; st.step = 'buy'; st.players[0].gold = 18;
  let c = H.buyChecklist(V(st), pid, 'city'); ok(texts(c).includes('✗ 18 of 32 talents') && c.missing[0] === 'gold', `not enough talents: ${texts(c).join(' | ')}`);
  c = H.buyChecklist(V(st), pid, 'fort'); ok(texts(c).includes('✗ no city of yours is without walls') && c.first === '✗ 18 of 24 talents', `walls: ${c.first}; ${texts(c).slice(-1)}`);
  st.own[st.players[0].home] = 1; c = H.buyChecklist(V(st), pid, 'i'); ok(c.first === `✗ ${P[st.players[0].home].name}, your home, is lost: win it back to buy`, `home lost: ${c.first}`);
  const s2 = G(3, 11), L = s2.leaders.find(l => l.pid === 0 && l.kind === 'general'), far = byName('Hispania');
  c = H.marchChecklist(V(s2), 0, { leader: L.id, i: 3, c: 0, k: 0, to: far }); ok(!c.ok && c.first === `✗ ${P[far].name} is out of reach: infantry and catapults march 1 province, roads and galleys go further`, `out of reach: ${c.first}`);
  c = H.marchChecklist(V(s2), 0, { leader: L.id, i: 8, c: 0, k: 0, to: P[L.loc].adj[0] }); ok(c.missing.join() === 'troops,legion' && texts(c).includes('✗ 8 of 7: one leader leads 7 at most'), `too many: ${c.missing.join()}`);
  s2.oath = { 0: 9 }; c = H.proposeChecklist(V(s2), 0, 1, 1); ok(c.first === '✗ nobody signs with an oathbreaker (until round 9)', `oathbreaker: ${c.first}`);
}

// ---- the resource flows: tribute and buying carry the right numbers ----
{ let trib = 0, buys = 0, bad = [];
  for (const seed of [5, 15, 25, 35]) { let st = W(4, seed, { years: 3 }), k = 0;
    while (st.phase === 'play' && k++ < 2000) {
      const pid = st.turn, a = LR.botAction(st, pid), g0 = st.players.map(p => p.gold), seq = st.fx.seq, nst = LR.apply(st, pid, a);
      const fresh = nst.fxq.filter(f => f.seq > seq), simple = !fresh.some(f => f.kind === 'eliminated' || f.kind === 'treachery' || (f.kind === 'conquer' && f.was >= 0 && st.players[f.was].home === f.at));
      for (const f of fresh) {
        if (f.kind === 'tribute') { const tl = H.tributeLine(V(nst, f.pid), f.pid); if (f.amount === tl.paid && (!simple || nst.players[f.pid].gold === g0[f.pid] + f.amount)) trib++; else bad.push(`tribute ${f.amount} vs line ${tl.paid}, gold ${g0[f.pid]}→${nst.players[f.pid].gold}`); }
        if (f.kind === 'buy') { if (nst.players[f.pid].gold === g0[f.pid] - LR.price(st, f.item)) buys++; else bad.push(`buy ${f.item}: ${g0[f.pid]}→${nst.players[f.pid].gold}`); }
      }
      st = nst;
    } }
  ok(!bad.length && trib > 100 && buys > 300, `tribute and buy events carry the right numbers (${trib} tributes match the tribute line and the treasury, ${buys} buys match the price)${bad.length ? ': ' + bad.slice(0, 3).join(' / ') : ''}`);
  const st = G(3, 11); ok(H.tributeLine(V(st), 0).text === '🪙 +18 a turn: 1 province 12 + 1 city 6', `the tribute line: "${H.tributeLine(V(st), 0).text}"`);
  st.oath = { 0: 9 }; ok(H.tributeLine(V(st), 0).text === '🪙 +9 a turn (halved: oathbreaker): 1 province 12 + 1 city 6', 'halved for an oathbreaker');
}

// ---- while you were away ----
{ const st = G(3, 11), v = V(st), th = byName('Thracia'), gen = st.leaders.find(l => l.pid === 0 && l.kind === 'general');
  const fxs = [{ kind: 'conquer', at: th, pid: 1, was: 0 }, { kind: 'won', sea: false, at: th, winner: 1, loser: 0 }, { kind: 'captured', leader: gen.id, by: 1, at: th }, { kind: 'treachery', pid: 2, victim: 0, gold: 40 }, { kind: 'inflation', level: 2 }, { kind: 'tribute', pid: 1, amount: 30 }];
  const L = H.away(fxs, v, 0);
  ok(L[0] === `🗡 ${st.players[2].name} broke your treaty: their 40 talents are yours` && L.includes(`🏳 ${st.players[1].name} took ${P[th].name} (−15 tribute)`) && L.includes(`⛓ ${st.players[1].name} captured one of your generals in ${P[th].name}`) && L.includes('📈 Inflation: every price is now ×2') && L.length === 5, `the summary: ${L.join(' / ')}`);
  ok(H.away([{ kind: 'tribute', pid: 1, amount: 30 }, { kind: 'move', pid: 1 }], v, 0).length === 0, 'a quiet turn says nothing');
}
// ---- the view hides the secrets ----
{ const st = G(4, 11), v = V(st); ok(v.players.every(p => p.persona == null) && v.seed === 0 && st.players.some(p => p.persona), 'the view hides the bots\' personalities and the dice');
  st.phase = 'over'; ok(V(st).players.some(p => p.persona), 'and shows them when the war is over'); }

{ const ui = require("fs").readFileSync(require("path").join(__dirname, "..", "ui.js"), "utf8"), m = ui.match(/city \(\+(\d+) tribute\)/); ok(!m && /city \(\+\$\{LR\.CITY_TRIB\} tribute\)/.test(ui), `the province card says what a city really pays (${LR.CITY_TRIB}), not a number typed in${m ? ": it says " + m[1] : ""}`); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
