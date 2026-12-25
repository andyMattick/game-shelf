// node tests/regress-fresh-words.js (no browser): the words a first-time player was misled by, Dec 25, 2026.
// Reported by a player who had never seen the game (one whole 3-year war on a phone, lost 119 to 102):
//   L6  the advice line said "offers peace for undefined years" when the offer was a ransom;
//   L15 "0 rounds are left" during the last turn, "This is the last round" one round early, "11 rounds left" in round 1 of 12;
//   L3  nothing said that free roads were the biggest thing left to score (a rival scored +14 on them in his last turn),
//       while the advice pointed at walls and galleys whose shop tiles said they net zero;
//   L11 shop tiles read like penalties ("1 troop more, −1 point", "+2 points, but costs 2");
//   L13 the ransom card said a Caesar "can still attack you" while the two were at peace;
//   L14 two rows both headed "Break your peace with Marcellus", naming no land;
//   L17 one of the player's own generals had a rival Caesar's name.
// The bands (set by the report): no visible text holds "undefined"; the round count counts the round being played;
// in the last year the points advice names the free roads and how many, and never an item that nets no points;
// what the advice says roads are worth is what the engine scores for them.
const fs = require('fs'), path = require('path');
const LR = require('../engine.js'), H = require('../help.js'), T = require('../tell.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; if (process.env.V) console.log('ok   ' + m); } else { fail++; console.log('FAIL: ' + m); } };
const P = LR.P, V = (st, pid) => H.view(st, pid == null ? 0 : pid);
const G = (seed, opts) => LR.newGame({ players: ['Caesar Nova', 'Caesar Lepidus', 'Caesar Otho', 'Caesar Galba'].map((name, i) => ({ name, bot: i > 0 })), options: Object.assign({ years: 3, firstSeat: 0, weather: false }, opts || {}), seed: seed || 11 });
const texts = a => a.map(x => x.text).join(' | ');

// ---- L6: an offer waiting for your answer is named for what it is ----
{
  const st = G(), gen = st.leaders.find(l => l.pid === 1 && l.kind === 'general'); gen.alive = false; gen.held = 0;
  st.players[1].gold = 300;
  for (const [o, re, what] of [
    [{ from: 1, to: 0, kind: 'ransom', leader: gen.id, gold: 118, round: st.round }, /118 talents/, 'a ransom names its talents'],
    [{ from: 1, to: 0, kind: 'buygen', leader: st.leaders.find(l => l.pid === 0 && l.kind === 'general').id, gold: 90, round: st.round }, /90 talents/, 'an offer for a general names its talents'],
    [{ from: 1, to: 0, years: 1, round: st.round }, /peace for 1 year\b/, 'peace for one year'],
    [{ from: 1, to: 0, years: 2, round: st.round }, /peace for 2 years/, 'peace for two years']]) {
    st.offers = [o]; const a = H.advice(V(st), 0), line = a.find(x => x.k === 'offer');
    ok(!!line && !/undefined|NaN/.test(texts(a)), `${what}: no "undefined" in the advice ("${line && line.text}")`);
    ok(!!line && re.test(line.text), `${what}: "${line && line.text}"`);
    ok(!!line && (o.kind ? !/offers peace/.test(line.text) : true), `${what}: only a peace offer is called peace`);
  }
}

// ---- L15: the round count counts the round being played ----
{
  ok(typeof H.roundsNow === 'function', 'help.js tells the round count in one place (Help.roundsNow)');
  const rn = st => (H.roundsNow ? H.roundsNow(V(st)) : {});
  const st = G(); let r = rn(st);
  ok(r.round === 1 && r.of === 12 && r.left === 12, `round 1 of a 3-year war: round 1 of 12, 12 left counting this one (got ${JSON.stringify(r)})`);
  ok(/Round 1 of 12/.test(r.text || ''), `round 1 reads "Round 1 of 12" ("${r.text}")`);
  st.round = 12; r = rn(st);
  ok(r.left === 1 && /Round 12 of 12/.test(r.text || '') && /last/.test(r.text || ''), `round 12 reads "Round 12 of 12" and says it is the last ("${r.text}")`);
  // "Since your last turn" (tell.js recap): what it says is coming
  for (const [round, re, no] of [[9, /4 rounds are left/, null], [11, /2 rounds are left/, /last round/], [12, /This is the last round/, /rounds are left/]]) {
    const s = G(); s.round = round; const was = T.mark(V(s), 0), rc = T.recap(V(s), 0, was, [], []), next = (rc ? rc.next : []).map(x => x.t).join(' | ');
    ok(re.test(next) && !(no && no.test(next)) && !/\b0 rounds/.test(next), `round ${round} of 12, "Since your last turn" says: "${next}"`);
  }
}

// ---- L3: where points are still to be had, roads included ----
{
  ok(typeof H.worth === 'function', 'help.js lists what is worth points now (Help.worth)');
  const worth = (st) => (H.worth ? H.worth(V(st), 0) : []);
  // three cities in a row around home: two pairs of neighbouring cities without a road
  const st = G(), home = st.players[0].home; st.step = 'buy'; st.round = 12; st.players[0].gold = 100; st.inflation = 2;
  const hub = P[home].adj[0], near = [hub].concat(P[hub].adj.filter(q => q !== home && !st.players.some(pl => pl.home === q)).slice(0, 2)); for (const q of near) { st.own[q] = 0; st.city[q] = 1; st.army[q] = {}; }
  const pairs = []; for (const p of P) if (st.own[p.id] === 0 && st.city[p.id]) for (const q of p.adj) if (q > p.id && st.own[q] === 0 && st.city[q] && !LR.check(st, 0, { t: 'road', a: p.id, b: q })) pairs.push([p.id, q]);
  ok(pairs.length >= 2, `staged: ${pairs.length} free roads can be paved`);
  const w = worth(st), road = w.find(x => x.k === 'road');
  ok(!!road && road.n === pairs.length && road.pts === pairs.length * LR.VP.road && road.cost === 0, `worth: ${pairs.length} free roads, +${pairs.length * LR.VP.road} points, free (got ${JSON.stringify(road)})`);
  // what it says is what the engine scores
  const before = LR.points(st, 0).total, after = LR.points(LR.apply(JSON.parse(JSON.stringify(st)), 0, { t: 'road', a: pairs[0][0], b: pairs[0][1] }), 0).total;
  ok(after - before === LR.VP.road && !!road && road.pts / road.n === after - before, `a road paved scores +${after - before}, as the advice says`);
  // the advice in the last year: roads first, with how many and what they are worth; nothing that nets no points
  const a = H.advice(V(st), 0), pt = a.find(x => x.k === 'points');
  ok(!!pt && /^Last year of the war/.test(pt.text) && new RegExp(`${pairs.length} free roads`).test(pt.text) && new RegExp(`\\+${pairs.length * LR.VP.road} points`).test(pt.text), `the last year's points line names the roads: "${pt && pt.text}"`);
  ok(!!pt && a.filter(x => x.pri > 5)[0] === pt, `it is the first thing the 💡 line says in the shop (first: "${a[0] && a[0].text}")`);
  // walls here cost 48 talents of 100: +2 points for the wall, −2 for the talents. Net 0: not worth naming
  const fort = w.find(x => x.k === 'fort'), tile = T.buy(V(st), 0, 'fort');
  ok(!!fort && fort.net === 0, `worth: a wall nets 0 here (+${LR.VP.fort}, the 48 talents are worth 2) (got ${JSON.stringify(fort)})`);
  ok(!!pt && !/wall|galley/i.test(pt.text), `the points line names nothing that nets no points: "${pt && pt.text}"`);
  ok(/net 0 points/.test(tile.short || ''), `the walls tile says it nets nothing: "${tile.short}"`);
  // with nothing left that gains points, it says so (keep the talents) instead of pointing at the shop
  for (const [x, y] of pairs) st.roads.push({ a: x, b: y, pid: 0 });
  for (const p of P) if (st.own[p.id] === 0 && !st.city[p.id]) st.city[p.id] = 1;
  const a2b = H.advice(V(st), 0), pt2 = a2b.find(x => x.k === 'points'), w2 = worth(st).filter(x => x.net > 0);
  ok(!w2.length ? !!pt2 && /keep your talents/i.test(pt2.text) : true, `nothing nets points: "${pt2 && pt2.text}"`);
  // who still moves after you in the last round
  ok(typeof H.afterMe === 'function' && H.afterMe(V(st), 0).length === 3, 'in the last round the 3 rivals after seat 1 still move (Help.afterMe)');
  // earlier in the war a free road still says what it is worth
  const st3 = G(11, { years: 5 }); st3.step = 'buy'; for (const q of near) { st3.own[q] = 0; st3.city[q] = 1; st3.army[q] = {}; }
  const rd = H.advice(V(st3), 0).find(x => x.k === 'road');
  ok(!!rd && /\+1 point/.test(rd.text), `a free road says what it scores: "${rd && rd.text}"`);
}

// ---- L11: a shop tile never reads like a penalty ----
{
  const st = G(); st.step = 'buy'; st.players[0].gold = 30;
  for (const k of ['i', 'c', 'k', 'gen']) { const b = T.buy(V(st), 0, k); ok(!/, [−-]\d+ points?/.test(b.short || '') && !/but costs/.test(b.short || ''), `${k}: "${b.short}"`); }
  const i = T.buy(V(st), 0, 'i'); ok(/net −1 point/.test(i.short || ''), `infantry bought with 30 talents (25 are a point): "${i.short}" says net −1 point`);
}

// ---- L13: at peace, refusing an offer changes nothing ----
{
  const st = G(), home = st.players[0].home, q = P[home].adj[0]; st.own[q] = 1; st.army[q] = { 1: { i: 6, c: 0, k: 0, ti: 0, tc: 0, tk: 0 } };
  const war = T.refuse(V(st), 0, 1).t; ok(/can still attack you/.test(war), `at war: "${war}"`);
  st.treaties.push({ a: 0, b: 1, until: st.round + 3 }); const peace = T.refuse(V(st), 0, 1).t;
  ok(!/can still attack/.test(peace), `at peace: "${peace}"`);
}

// ---- L14: every row in "Where to?" has its own title and names its land ----
{
  const st = G(), home = st.players[0].home, hub = P[home].adj[0], [q1, q2] = P[hub].adj.filter(q => q !== home && !st.players.some(pl => pl.home === q));
  st.own[hub] = 0; st.army[hub] = { 0: { i: 3, c: 0, k: 0, ti: 0, tc: 0, tk: 0 } }; for (const q of [q1, q2]) { st.own[q] = 1; st.army[q] = { 1: { i: 2, c: 0, k: 0, ti: 0, tc: 0, tk: 0 } }; }
  st.treaties.push({ a: 0, b: 1, until: st.round + 3 });
  const L = st.leaders.find(l => l.pid === 0 && l.kind === 'general' && l.loc === home); L.loc = hub; L.u = { i: 3, c: 0, k: 0 }; const u = H.legionOf(V(st), L);
  const opts = H.marchOptions(V(st), 0, L.id, u), heads = opts.map(o => (T.march(V(st), 0, L.id, u, o) || {}).head);
  const br = opts.map((o, i) => [o, heads[i]]).filter(([o]) => o.kind === 'breach');
  ok(br.length >= 2, `staged: ${br.length} rows that break the peace`);
  ok(new Set(heads).size === heads.length, `no two rows share a title: ${JSON.stringify(heads)}`);
  ok(br.every(([o, h]) => h.includes(T.short(o.to))), 'a row that breaks the peace names its land');
}

// ---- L17: no general shares a name with a rival Caesar the game hands out ----
{
  const ui = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), m = /const ROMAN = \[([^\]]*)\]/.exec(ui), roman = m ? m[1].split(',').map(s => s.trim().replace(/'/g, '')) : [];
  const st = G(), gens = new Set(); for (const l of st.leaders) if (l.kind === 'general') gens.add(LR.genName(st, l));
  let s2 = st; for (let k = 0; k < 40; k++) { s2 = JSON.parse(JSON.stringify(s2)); s2.leaders.push({ id: s2.leaders.length, pid: 0, kind: 'general', loc: s2.players[0].home, alive: true, u: { i: 0, c: 0, k: 0 } }); gens.add(LR.genName(s2, s2.leaders[s2.leaders.length - 1])); }
  const clash = roman.filter(n => gens.has(n));
  ok(roman.length >= 10 && !clash.length, `rival Caesars' names never match a general's${clash.length ? ': ' + clash.join(', ') : ''}`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
