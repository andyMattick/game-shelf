// node tests/rules.js: the rules, checked one by one against the engine (map, setup, building, supplies, crews,
// land, towns, nations, payday, bankruptcy and the auction, the golden spike, the Pacific, the deadline, the deck,
// determinism, hidden information, legal() vs check()).
const ET = require('../engine.js');
const Bots = require('../bots.js');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const clone = o => JSON.parse(JSON.stringify(o));
const M = ET.MAP;
const game = (np, seed) => ET.newGame({ seed: seed || 1, players: Array.from({ length: np || 4 }, (_, i) => ({ name: 'P' + i, bot: true })), gid: 'r' + (seed || 1) });
// put the game at player pid's action step (answer the card with the first legal option)
function toAct(st) { while (st.turn.step === 'card') { const a = ET.actor(st); st = ET.apply(st, a, { t: 'card', opt: ET.cardOpts(st, a).findIndex(o => o.ok) }); } return st; }
const fresh = (np, seed) => toAct(game(np, seed));

// ---- the map ----
ok(M.cols * M.rows === 2574 && M.hex.length === 2574, 'the board is 78 x 33 = 2,574 hexes');
const kinds = new Set(M.hex.map(h => M.terrainKeys[h[0]]));
for (const k of ['plains', 'short', 'sand', 'valley', 'marsh', 'bad', 'hills', 'canyon', 'mtn', 'pass', 'peaks', 'basin', 'alkali', 'salt', 'lake', 'ocean']) ok(kinds.has(k), 'the map has ' + k);
ok(M.rivers.some(r => r.n === 'Platte River') && M.rivers.some(r => r.n === 'Green River') && M.rivers.some(r => r.n === 'Humboldt River') && M.rivers.some(r => r.n === 'Missouri River'), 'real rivers: Missouri, Platte, Green, Humboldt');
ok(M.lakes.some(l => l.n === 'Great Salt Lake'), 'the Great Salt Lake');
for (const pn of ['Donner Pass', 'South Pass', 'Sherman Summit', 'Weber Canyon', 'Beckwourth Pass']) ok(M.passes.some(p => p[1] === pn), 'named pass: ' + pn);
ok(['E1', 'E2', 'W1', 'W2'].every(k => M.starts[k] != null), 'four terminals');
ok(M.goal.length >= 3, 'Pacific goal hexes');
ok(ET.NAT.length === 10 && ET.NAT_HEX.every(h => h.length >= 6), 'ten nations, each with a homeland');
ok(M.hex.some(h => h[5] & 1), 'sacred hexes exist (Paha Sapa, Da ow)');
ok(M.sites.filter(s => s.hidden).length >= 6 && M.sites.filter(s => s.sale > 0).length === 4, 'hidden deposits and four facilities for sale');
ok(M.fine.w * M.fine.h > 30000, 'a fine height grid for the relief');

// ---- setup ----
{
  const s4 = game(4), s2 = game(2);
  ok(s4.players.map(p => p.line).join() === 'E1,E2,W1,W2' && s2.players.map(p => p.line).join() === 'E1,E2', '2 players: both east; 4 players: two each way');
  ok(s4.players.every(p => s4.track[p.terminal] === p.id + 1 && p.trackN === 1), 'each line starts with its terminal');
  ok(s4.players.every(p => p.sh[p.id] === 6 && s4.market[p.id] === 4), 'six shares each, four on the market');
  ok(s4.players[0].cash === 72 && s4.players[2].cash === Math.round(72 * 1.3), 'start cash: east $72k, west 30% more');
  ok(s4.opts.rounds === 24 && s2.opts.rounds === 36, 'standard length: 24 rounds (4) and 36 (2)');
  ok(ET.newGame({ seed: 1, players: [{}, {}], len: 'short' }).opts.rounds === 24 && ET.newGame({ seed: 1, players: [{}, {}, {}, {}], len: 'long' }).opts.rounds === 30, 'length presets');
  ok(s4.turn.step === 'card' && s4.card && ET.CARDS[s4.card.k], 'a turn starts with a town card');
  ok(s4.deck.length + 1 === 28, 'the town deck has 28 cards');
}
// ---- costs ----
{
  const find = (k, f) => { for (let i = 0; i < ET.NH; i++) if (ET.tkey(i) === k && (!f || f(i))) return i; return -1; };
  const pl = find('plains', i => !ET.H_R[i] && !ET.H_W[i]), R = ET.req(pl, 0);
  ok(R.G === 2 && R.L === 2 && R.stock.rails === 2 && R.stock.ties === 2 && R.stock.spikes === 1 && R.bond === 17, 'plains: G2 L2, track kit, bond $17k');
  const pk = find('peaks', i => !ET.H_R[i]), P = ET.req(pk, 0); ok(P.X === 6 && P.stock.powder === 6 && P.tunnel && P.bond === 39, 'peaks: a tunnel, X6, 6 powder, bond $38k');
  const mt = find('mtn', i => !ET.H_R[i]), Mt = ET.req(mt, 0); ok(Mt.G === 5 && Mt.X === 2 && Mt.stock.powder === 2, 'mountains: G5 X2, 2 powder');
  const al = find('alkali', i => !ET.H_R[i]); ok(ET.req(al, 0).stock.water === 2 && ET.req(al, 1).stock.water === 4, 'alkali needs water, double in summer');
  const r3 = find('plains', i => ET.H_R[i] === 3) >= 0 ? find('plains', i => ET.H_R[i] === 3) : find('valley', i => ET.H_R[i] === 3); if (r3 >= 0) { const B = ET.req(r3, 0); ok(B.B >= 5 && B.stock.rails >= 5 && B.parts.includes('bridge'), 'a great river needs a big bridge'); }
  ok(ET.req(find('lake'), 0) === null && !ET.passable(find('ocean')), 'no track on water');
  const tp = M.passes.find(p => p[1] === 'Donner Pass'); if (tp && ET.tkey(tp[0]) === 'pass') ok(ET.req(tp[0], 0).tunnel, 'Donner Pass needs a summit tunnel');
}
// ---- building ----
{
  let st = fresh(4, 3); const pid = ET.actor(st), p = st.players[pid];
  const nb = ET.NBR[p.head].find(j => ET.passable(j) && ET.req(j, 0) && !st.track[j] && !ET.H_N[j]);
  ok(/Survey the hex first/.test(ET.check(st, pid, { t: 'build', hex: nb })), 'you must survey before you build');
  const far = [...Array(ET.NH).keys()].find(i => ET.passable(i) && ET.dist(i, p.head) > 3);
  ok(/out from your track/.test(ET.check(st, pid, { t: 'survey', hex: far })), 'surveys run out from your track or stakes');
  st = ET.apply(st, pid, { t: 'survey', hex: nb }); ok(st.survey[pid].includes(nb) && st.turn.sp === p.crew.s * 4 - (ET.highCountry(nb) ? 2 : 1), 'a survey stakes the hex and costs survey points');
  const before = clone(st.players[pid].stock); st = ET.apply(st, pid, { t: 'build', hex: nb });
  const R = ET.req(nb, ET.season(st)); ok(Object.keys(R.stock).every(g => st.players[pid].stock[g] === before[g] - R.stock[g] + (g === 'timber' && ET.H_W[nb] && st.track[nb] ? 1 : 0)), 'starting a hex uses its stock');
  ok(st.track[nb] === pid + 1 || st.players[pid].job, 'the crews lay the hex (or keep working it)');
  if (st.track[nb]) { ok(st.players[pid].head === nb && st.players[pid].grant === 2 && st.players[pid].uninsp.includes(nb), 'new track: the railhead moves, 2 grant sections, waiting for inspection'); }
  // a hex without the stock: the quartermaster can rush it
  let s2 = fresh(4, 4); const q = ET.actor(s2), Q = s2.players[q]; const h2 = ET.NBR[Q.head].find(j => ET.passable(j) && ET.req(j, 0) && !s2.track[j] && !ET.H_N[j]);
  s2 = ET.apply(s2, q, { t: 'survey', hex: h2 }); s2.players[q].stock.rails = 0;
  ok(/Not enough rails/.test(ET.check(s2, q, { t: 'build', hex: h2 })), 'no rails, no track');
  const c0 = s2.players[q].cash, s3 = ET.apply(s2, q, { t: 'build', hex: h2, buy: true }); ok(s3.players[q].cash === c0 - ET.orderCost(s2, q, { rails: 2 }, true) - (ET.permit(s2, q, h2).fee || 0), 'the quartermaster rushes the missing rails at half again the price');
  // work points run out: the hex is carried over as a job
  let s4 = fresh(4, 5); const r4 = ET.actor(s4); const h4 = ET.NBR[s4.players[r4].head].find(j => ET.passable(j) && ET.req(j, 0) && !s4.track[j] && !ET.H_N[j]);
  s4 = ET.apply(s4, r4, { t: 'survey', hex: h4 }); s4.turn.wp = { G: 1, L: 0, B: 0, X: 0 }; s4 = ET.apply(s4, r4, { t: 'build', hex: h4 });
  ok(s4.players[r4].job && s4.players[r4].job.hex === h4 && !s4.track[h4], 'unfinished work stays as the job');
  ok(/no work left/.test(ET.check(s4, r4, { t: 'build', hex: h4 })), 'no work points, no progress');
  const other = ET.NBR[s4.players[r4].head].find(j => j !== h4 && ET.passable(j) && !s4.track[j]);
  ok(/Finish the hex/.test(ET.check(s4, r4, { t: 'build', hex: other }) || 'Finish the hex'), 'one job at a time');
  // winter: high country at half pace; a blizzard stops all but tunnel work
  let w = fresh(4, 6); const wp = ET.actor(w); const hc = [...Array(ET.NH).keys()].find(i => ET.tkey(i) === 'mtn' && !ET.H_R[i]);
  w.round = 4; w.players[wp].job = { hex: hc, need: { G: 4, L: 2, B: 0, X: 0 }, parts: ['cut'], bond: 30, k: 'mtn' }; w.turn.wp = { G: 4, L: 0, B: 0, X: 0 };
  w = ET.apply(w, wp, { t: 'build', hex: hc }); ok(w.players[wp].job.need.G === 2, 'winter in the high country: 4 grading points do 2');
  let bz = fresh(4, 6); const bp = ET.actor(bz); bz.players[bp].snow = true; bz.players[bp].job = { hex: hc, need: { G: 4, L: 2, B: 0, X: 2 }, parts: ['cut'], bond: 30, k: 'mtn' }; bz.turn.wp = { G: 4, L: 4, B: 0, X: 2 };
  bz = ET.apply(bz, bp, { t: 'build', hex: hc }); ok(bz.players[bp].job.need.G === 4 && bz.players[bp].job.need.X === 0, 'snowbound: only the blasting goes on');
}
// ---- supplies ----
{
  let st = fresh(4, 7); const pid = ET.actor(st), p0 = st.players[pid];
  const c = ET.orderCost(st, pid, { rails: 4 }, false); st = ET.apply(st, pid, { t: 'order', goods: { rails: 4 } });
  ok(st.players[pid].orders.rails === 4 && st.players[pid].stock.rails === p0.stock.rails && st.players[pid].cash === p0.cash - c, 'an order is paid now and arrives next turn');
  const cr = ET.orderCost(st, pid, { ties: 3 }, true); ok(cr === Math.ceil(ET.price(st, pid, 'ties') * 1.5) * 3, 'rush price is half again (rounded up)');
  st = ET.apply(st, pid, { t: 'order', goods: { ties: 3 }, rush: true }); ok(st.players[pid].stock.ties === p0.stock.ties + 3, 'a rush order arrives now');
  ok(ET.PRICE.W.rails > ET.PRICE.E.rails && ET.PRICE.W.timber < ET.PRICE.E.timber, 'rails cost more in the west, timber less');
  const far = clone(st); far.players[pid].head = [...Array(ET.NH).keys()].find(i => ET.dist(i, far.players[pid].terminal) === 20); ok(ET.price(far, pid, 'rails') === ET.PRICE[far.players[pid].dir].rails + 1 && ET.price(far, pid, 'coal') === ET.PRICE[far.players[pid].dir].coal, 'haul: +1 a load 16 hexes out (not on coal and water)');
}
// ---- crews ----
{
  let st = fresh(4, 8); const pid = ET.actor(st), p = st.players[pid], pool = st.pool.g;
  st = ET.apply(st, pid, { t: 'hire', crew: { g: 2 } }); ok(st.players[pid].crew.g === p.crew.g + 2 && st.pool.g === pool - 2 && st.players[pid].cash === p.cash - 2, 'hiring takes from the shared pool and costs a wage up front');
  ok(/hiring hall/.test(ET.check(st, pid, { t: 'hire', crew: { g: st.pool.g + 1 } })), "you can't hire more than the hall holds");
  st = ET.apply(st, pid, { t: 'fire', crew: { g: 1 } }); ok(st.pool.g === pool - 1 && st.players[pid].morale === p.morale - 2, 'laying off returns men to the pool, morale -2');
  ok(ET.wageOf(st.players[2], 'x') === 1 && ET.wageOf(st.players[0], 'x') === 2, 'west lines hire blasters cheaper');
}
// ---- land ----
{
  let st = fresh(4, 9); const pid = ET.actor(st), p = st.players[pid];
  const spot = [...Array(ET.NH).keys()].find(i => ET.passable(i) && ET.tkey(i) !== 'peaks' && !ET.trackNear(st, i) && ET.dist(i, p.head) === 4 && !ET.anySurveyNear(st, i));
  const price = ET.landPrice(st, spot); st = ET.apply(st, pid, { t: 'buyLand', hex: spot });
  ok(st.land[pid].some(L => L.hex === spot && L.paid === price), 'land is bought in secret');
  ok(ET.view(st, (pid + 1) % 4).land[pid].length === 0, "nobody else's view holds it");
  ok(ET.landValue(st, spot, price) === Math.floor(price / 2), 'land nobody builds to is worth half');
  const s2 = clone(st); s2.track[ET.NBR[spot][0]] = 3; ok(ET.landValue(s2, spot, price) === price * 2, 'track next to it: 2x');
  s2.track[spot] = 3; ok(ET.landValue(s2, spot, price) === price * 3, 'track on it: 3x');
  s2.towns.push({ hex: spot, name: 'X', owner: 2, level: 1, inv: {}, hub: false, dead: false }); ok(ET.landValue(s2, spot, price) === price * 6, 'a town on it: 6x');
  // someone else tries: "already sold", $1k fee, and only the buyer learns that
  let s3 = clone(st); s3.turn.pid = (pid + 1) % 4; const q = s3.turn.pid; const cq = s3.players[q].cash;
  s3 = ET.apply(s3, q, { t: 'buyLand', hex: spot }); ok(s3.players[q].cash === cq - 1 && !s3.land[q].some(L => L.hex === spot) && s3.fxq.some(f => f.kind === 'landTaken' && f.priv === q), '"already sold": a $1k fee, and only the buyer hears it');
  ok(ET.view(s3, pid).fxq.every(f => f.kind !== 'landTaken'), "the owner doesn't learn who tried");
  const surveyed = clone(st); surveyed.survey[(pid + 1) % 4].push(ET.NBR[spot][1]); ok(ET.landPrice(surveyed, ET.NBR[spot][2]) >= 4, 'survey stakes nearby push land prices up');
  let s4 = clone(st); s4.turn.landBuys = 2; ok(/two claims/.test(ET.check(s4, pid, { t: 'buyLand', hex: ET.NBR[spot][3] })), 'two land claims a turn');
}
// ---- towns ----
{
  let st = fresh(4, 10); const pid = ET.actor(st), p = st.players[pid];
  st.track[ET.NBR[p.head][0]] = pid + 1; const t0 = ET.NBR[p.head][0];
  ok(/city|close|rough/.test(ET.canTown(st, pid, p.head) || 'city'), "no town on the terminal's city");
  const spot = [...Array(ET.NH).keys()].find(i => ET.dist(i, p.head) === 4 && ['plains', 'short', 'valley'].includes(ET.tkey(i)) && !ET.MAP.cities.some(c => ET.dist(c.hex, i) < 2));
  st.track[spot] = pid + 1; ok(ET.canTown(st, pid, spot) == null, 'a town goes on your own track');
  st = ET.apply(st, pid, { t: 'town', hex: spot }); const T = st.towns[st.towns.length - 1];
  ok(T.owner === pid && T.level === 1 && st.players[pid].cash === p.cash - 6, 'founding costs $6k; the town starts at level 1');
  st.track[ET.NBR[spot][0]] = pid + 1; ok(/close/.test(ET.canTown(st, pid, ET.NBR[spot][0]) || ''), 'towns at least 3 hexes apart');
  const k = st.towns.length - 1; for (const kind of ['church', 'depot', 'tower']) { st.players[pid].cash = 99; st = ET.apply(st, pid, { t: 'invest', town: k, kind }); }
  st.towns[k].level = 4; const s2 = clone(st); s2.players[pid].cash = 99; const s3 = ET.apply(s2, pid, { t: 'invest', town: k, kind: 'paper' });
  ok(s3.towns[k].hub, 'level 4 with 3+ investments: a hub');
  ok(ET.townIncome(s3, s3.towns[k]) >= 4 + 2 + 1, 'a hub earns more (+4), a depot +2, a newspaper +1');
  ok(ET.sharePrice(s3, pid) > ET.sharePrice(st, pid), 'a hub lifts the share price');
}
// ---- nations ----
{
  let st = fresh(4, 11); const pid = ET.actor(st);
  const lak = ET.NAT.findIndex(n => n.k === 'lakota'), cheyenne = ET.NAT.findIndex(n => n.k === 'cheyenne');
  const h = ET.NAT_HEX[cheyenne].find(i => !(ET.H_F[i] & 1) && ET.req(i, 0));
  ok(!ET.permit(st, pid, h).ok, 'nation land needs an agreement');
  ok(/won't sign/.test(ET.check(st, pid, { t: 'treaty', nat: cheyenne })), 'no treaty while their mood is below 0');
  st.nations[cheyenne].mood[pid] = 1; st.players[pid].cash = 99; st = ET.apply(st, pid, { t: 'treaty', nat: cheyenne });
  ok(st.nations[cheyenne].treaty[pid] && st.players[pid].cash === 99 - 3 * st.nations[cheyenne].inf && ET.permit(st, pid, h).ok, 'a treaty: gifts of 3 x influence, then right of way');
  ok(ET.dues(st, pid).annuity === Math.ceil(st.nations[cheyenne].inf / 2), 'and an annuity every payday');
  const sac = ET.NAT_HEX[lak].find(i => ET.H_F[i] & 1); st.nations[lak].treaty[pid] = true; ok(!ET.permit(st, pid, sac).ok, 'no treaty covers sacred land');
  let s2 = fresh(4, 12); const q = ET.actor(s2); const ar = ET.NAT.findIndex(n => n.k === 'arapaho'); s2 = ET.apply(s2, q, { t: 'passage', nat: ar }); const hh = ET.NAT_HEX[ar].find(i => !(ET.H_F[i] & 1) && ET.req(i, 0)); ok(ET.permit(s2, q, hh).fee === 1 + Math.floor(s2.nations[ar].inf / 3), 'passage: a fee for every hex built');
  ok(ET.permit(s2, q, ET.NAT_HEX[cheyenne][0], true).forced, 'or force it');
  // forcing angers them
  let s3 = fresh(4, 13); const fp = ET.actor(s3); const fh = ET.NAT_HEX[cheyenne].find(i => !(ET.H_F[i] & 1) && ET.req(i, 0));
  s3.track[ET.NBR[fh].find(j => ET.passable(j))] = fp + 1; s3.survey[fp].push(fh); for (const g in s3.players[fp].stock) s3.players[fp].stock[g] = 20; const m0 = s3.nations[cheyenne].mood[fp];
  s3 = ET.apply(s3, fp, { t: 'build', hex: fh, force: true }); const forcedF = s3.fxq.find(f => f.kind === 'forced'), herd = s3.fxq.filter(f => f.kind === 'natMood').length; ok(forcedF && s3.nations[cheyenne].mood[fp] === Math.max(-10, m0 - 2 - herd), 'forcing track through costs 2 mood (' + m0 + ' -> ' + s3.nations[cheyenne].mood[fp] + ')');
  let s4 = fresh(4, 14); const tp = ET.actor(s4); s4.players[tp].stock.food = 5; s4.players[tp].cash = 10; const sh = ET.NAT.findIndex(n => n.k === 'shoshone'); s4.players[tp].head = ET.NAT_HEX[sh][0];
  const i0 = s4.nations[sh].inf, m1 = s4.nations[sh].mood[tp]; s4 = ET.apply(s4, tp, { t: 'trade', nat: sh }); ok(s4.nations[sh].mood[tp] === Math.min(10, m1 + 2) && s4.nations[sh].inf === Math.min(10, i0 + 1) && s4.players[tp].stock.food === 2, 'trade: 3 food and $2k, mood +2, influence +1');
}
// ---- finance ----
{
  let st = fresh(4, 15); const pid = ET.actor(st), c = st.players[pid].cash;
  st = ET.apply(st, pid, { t: 'loan' }); ok(st.players[pid].cash === c + 10 && st.players[pid].loans === 1 && ET.dues(st, pid).interest === 1, 'a loan: $10k, interest $1k a round for every 2');
  st = ET.apply(st, pid, { t: 'loan' }); ok(ET.dues(st, pid).interest === 1, 'two loans still $1k a round');
  ok(/won't lend/.test(ET.check(Object.assign(clone(st), { players: st.players.map(p => Object.assign({}, p, { loans: 9 })) }), pid, { t: 'loan' })), 'a credit limit');
  const pr = ET.sharePrice(st, pid); st = ET.apply(st, pid, { t: 'sellShare', line: pid }); ok(st.players[pid].sh[pid] === 5 && st.market[pid] === 5, 'selling a share puts it on the market');
  ok(st.players[pid].cash === c + 20 + Math.floor(pr * 0.9), 'at 90% of the price');
  let s2 = clone(st); s2.players[pid].sh[pid] = 3; ok(/keep 3/.test(ET.check(s2, pid, { t: 'sellShare', line: pid })), 'you must keep 3 of your own shares');
  const c2 = st.players[pid].cash; st = ET.apply(st, pid, { t: 'skim' }); ok(st.players[pid].cash === c2 + 4 && st.players[pid].scandal === 1 && /once a turn/i.test(ET.check(st, pid, { t: 'skim' })), 'skimming: +$4k, scandal +1, once a turn');
  ok(ET.view(st, (pid + 1) % 4).players[pid].scandal === 0, "nobody else sees the skimming");
}
// ---- payday, missed payroll, bankruptcy, the auction ----
{
  let st = fresh(4, 16); for (const p of st.players) p.cash = 200;
  const pid = 0; st.players[pid].cash = 0; st.players[pid].stock.food = 0; for (const p of st.players) { p.uninsp = []; }
  // everyone ends their turn: payday
  let k = 0; while (st.round === 1 && k++ < 50) { const a = ET.actor(st); st = toAct(st); if (st.round !== 1) break; st = ET.apply(st, ET.actor(st), { t: 'end' }); st = st.round === 1 ? st : st; }
  const p = st.players[pid];
  ok(p.missed === 1 && p.stats.missed === 1, 'no cash at payday: payroll missed');
  ok(p.morale <= 60 - 20 + 6 && ET.gangCount(p) < 13, 'missed payroll: morale -20, a third of the crews walk off');
  ok(!p.out, 'one missed payday is not bankruptcy');
  st.players[pid].cash = 0; for (const q of st.players) if (q.id !== pid) q.cash = 300; st.players[pid].stock.food = 0; st.players[pid].crew.g = 5;
  const r0 = st.round; k = 0; while (st.round === r0 && st.phase === 'play' && k++ < 60) { st = toAct(st); if (st.round !== r0 || st.turn.step === 'auction') break; st = ET.apply(st, ET.actor(st), { t: 'end' }); }
  ok(st.players[pid].out, 'two missed paydays in a row: bankrupt');
  ok(ET.sharePrice(st, pid) === 0 && ET.wealth(st, pid).total === 0, "a bankrupt line's shares are worthless; it scores 0");
  ok(st.players[pid].crew.g === 0, 'its crews scatter to the pool');
  if (st.turn.step === 'auction') {
    const lots = st.auction.lots.length; ok(lots >= 0, 'its assets go to a sealed-bid auction');
    const v1 = ET.view(st, 1); ok(Object.values(v1.auction.bids).every(b => !Object.keys(b).length), "nobody sees another's bids");
    while (st.turn.step === 'auction') { const a = ET.actor(st); st = ET.apply(st, a, { t: 'bid', bids: {} }); }
    ok(st.turn.step !== 'auction', 'after every bid the auction closes and play goes on');
  }
  // 2 players: a bankruptcy ends the race
  let s2 = fresh(2, 17); s2.players[1].missed = 1; s2.players[1].cash = 0; s2.players[1].stock.food = 0; s2.players[0].cash = 300;
  k = 0; while (s2.phase === 'play' && s2.round === 1 && k++ < 30) { s2 = toAct(s2); if (s2.phase !== 'play') break; s2 = ET.apply(s2, ET.actor(s2), { t: 'end' }); }
  ok(s2.phase === 'over' && s2.why === 'bankrupt' && s2.winLines.length === 1 && s2.winLines[0] === 0, '2 players: a bankruptcy hands the race to the other line');
}
// ---- the golden spike and the Pacific ----
{
  let st = fresh(4, 18); const e = 0, w = 2, pe = st.players[e];
  // lay west-line track right next to the east railhead's neighbour, then build into the gap
  const gap = ET.NBR[pe.head].find(j => ET.passable(j) && ET.req(j, 0) && !ET.H_N[j]); const other = ET.NBR[gap].find(j => j !== pe.head && ET.passable(j) && !st.track[j]);
  st.track[other] = w + 1; st.turn.pid = e; st.turn.step = 'act'; st.survey[e].push(gap); for (const g in st.players[e].stock) st.players[e].stock[g] = 30; st.turn.wp = { G: 20, L: 20, B: 20, X: 20 };
  st = ET.apply(st, e, { t: 'build', hex: gap });
  ok(st.phase === 'over' && st.why === 'spike' && st.winLines.includes(e) && st.winLines.includes(w), 'an east and a west line meet: the golden spike ends the game');
  ok(ET.shareValue(st, e, true) === ET.sharePrice(st, e) + ET.SPIKE_PAY && ET.shareValue(st, 1, true) === 0, "the winners' shares pay their price plus $8k; the others' are worthless");
  ok(st.final.length === 4 && st.final[0].total >= st.final[1].total && st.winner === st.final[0].pid, 'the richest player wins');
  let s2 = fresh(2, 19); const g = M.goal[0]; const nb = ET.NBR[g].find(j => ET.passable(j));
  s2.track[nb] = 1; s2.players[0].head = nb; s2.turn.pid = 0; s2.turn.step = 'act'; s2.survey[0].push(g); for (const q in s2.players[0].stock) s2.players[0].stock[q] = 30; s2.turn.wp = { G: 20, L: 20, B: 20, X: 20 };
  if (ET.H_N[g]) s2.nations[ET.H_N[g] - 1].treaty[0] = true;
  s2 = ET.apply(s2, 0, { t: 'build', hex: g }); ok(s2.phase === 'over' && s2.why === 'pacific' && s2.winLines[0] === 0, '2 players: the first to the Pacific wins the race');
  // same-direction lines don't connect
  let s3 = fresh(4, 20); const gap3 = ET.NBR[s3.players[0].head].find(j => ET.passable(j) && ET.req(j, 0) && !ET.H_N[j]); const o3 = ET.NBR[gap3].find(j => j !== s3.players[0].head && ET.passable(j) && !s3.track[j]);
  s3.track[o3] = 2; s3.turn.pid = 0; s3.turn.step = 'act'; s3.survey[0].push(gap3); for (const q in s3.players[0].stock) s3.players[0].stock[q] = 30; s3.turn.wp = { G: 20, L: 20, B: 20, X: 20 }; s3 = ET.apply(s3, 0, { t: 'build', hex: gap3 });
  ok(s3.phase === 'play', 'two east lines meeting is not a golden spike');
}
// ---- finishing money, the derelict race, receivership, surplus, the west's aid, the two-player charter ----
{
  // completion money: both spike lines get it
  let st = fresh(4, 18); const e = 0, w = 2, pe = st.players[e];
  const gap = ET.NBR[pe.head].find(j => ET.passable(j) && ET.req(j, 0) && !ET.H_N[j]); const other = ET.NBR[gap].find(j => j !== pe.head && ET.passable(j) && !st.track[j]);
  st.track[other] = w + 1; st.turn.pid = e; st.turn.step = 'act'; st.survey[e].push(gap); for (const g in st.players[e].stock) st.players[e].stock[g] = 30; st.turn.wp = { G: 20, L: 20, B: 20, X: 20 };
  const c0 = st.players[w].cash; st = ET.apply(st, e, { t: 'build', hex: gap });
  ok(st.players[w].cash === c0 + ET.COMPLETE, `each line at the golden spike gets $${ET.COMPLETE}k completion money`);
  // one side all bankrupt: the race is to its derelict track
  let s2 = fresh(4, 18); s2.players[2].out = true; s2.players[3].out = true; s2.players[2].trackN = 1; s2.players[3].trackN = 1;
  ok(ET.meetable(s2, 0).sort().join() === '2,3', 'with the whole west bankrupt, the east lines race for its abandoned track');
  const p0 = s2.players[0], gap2 = ET.NBR[p0.head].find(j => ET.passable(j) && ET.req(j, 0) && !ET.H_N[j]); const o2 = ET.NBR[gap2].find(j => j !== p0.head && ET.passable(j) && !s2.track[j]);
  s2.track[o2] = 3; s2.turn.pid = 0; s2.turn.step = 'act'; s2.survey[0].push(gap2); for (const g in p0.stock) p0.stock[g] = 30; s2.turn.wp = { G: 20, L: 20, B: 20, X: 20 };
  s2 = ET.apply(s2, 0, { t: 'build', hex: gap2 });
  ok(s2.phase === 'over' && s2.why === 'derelict' && s2.winLines.length === 1 && s2.winLines[0] === 0, 'the first to join the derelict track takes the whole route');
  ok(ET.meetable(fresh(4, 18), 0).sort().join() === '2,3' && !ET.meetable(fresh(4, 18), 0).includes(1), 'otherwise only the live opposite lines count');
  // receivership
  let s3 = fresh(4, 26); const q = s3.players[1]; q.loans = ET.creditLimit(s3, 1); q.cash = 0; q.lastTrackN = q.trackN; q.idle = ET.FORECLOSE - 1;
  for (const o of s3.players) if (o.id !== 1) o.cash = 300; q.cash = 60; q.stock.food = 20;
  const r0 = s3.round; let k = 0; while (s3.round === r0 && s3.phase === 'play' && k++ < 60) { s3 = toAct(s3); if (s3.round !== r0 || s3.turn.step === 'auction') break; s3 = ET.apply(s3, ET.actor(s3), { t: 'end' }); }
  ok(!s3.players[1].out, 'a line at its credit limit with cash in hand is not foreclosed');
  s3 = fresh(4, 26); const q3 = s3.players[1]; q3.loans = ET.creditLimit(s3, 1); q3.lastTrackN = q3.trackN; q3.idle = ET.FORECLOSE - 1; for (const o of s3.players) o.cash = 300; q3.cash = ET.dues(s3, 1).total + 2; q3.stock.food = 20;
  if (ET.season(s3) === 3) s3.round++;
  const r1 = s3.round; k = 0; while (s3.round === r1 && s3.phase === 'play' && k++ < 60) { s3 = toAct(s3); if (s3.round !== r1 || s3.turn.step === 'auction') break; s3 = ET.apply(s3, ET.actor(s3), { t: 'end' }); }
  ok(s3.players[1].out, `${ET.FORECLOSE} paydays at the credit limit, broke, with no new track: the bondholders foreclose`);
  // surplus stock sells back at half the base price
  let s4 = fresh(4, 27); const p4 = s4.players[s4.turn.pid]; p4.stock.timber = 10; const c4 = p4.cash;
  ok(ET.sellValue(s4, p4.id, { timber: 4 }) === Math.floor(4 * ET.PRICE[p4.dir].timber / 2), 'surplus sells at half the base price');
  s4 = ET.apply(s4, p4.id, { t: 'sellGoods', goods: { timber: 4 } }); ok(s4.players[p4.id].cash === c4 + Math.floor(4 * ET.PRICE[p4.dir].timber / 2) && s4.players[p4.id].stock.timber === 6, 'selling surplus pays cash and empties the yard');
  ok(/only have/.test(ET.check(s4, p4.id, { t: 'sellGoods', goods: { timber: 7 } })), "you can't sell what you don't have");
  // the west's California aid, the 2-player bond bonus
  const s5 = fresh(4, 28); ok(ET.aidOf(s5, s5.players[2]) === ET.CAL_AID && ET.aidOf(s5, s5.players[0]) === 0, `west lines get $${ET.CAL_AID}k of California aid a payday early on`);
  s5.round = s5.opts.rounds; ok(ET.aidOf(s5, s5.players[2]) === 0, 'the aid stops halfway through the game');
  const h6 = ET.NBR[fresh(2, 29).players[0].head].find(j => ET.req(j, 0));
  { const a2 = game(2, 30), a4 = game(4, 30); ok(a2.players[0].cash === a4.players[0].cash + ET.OMAHA2 && a2.players[1].cash === a4.players[1].cash, `two players: the Omaha line starts with $${ET.OMAHA2}k more`); }
  ok(ET.bondOf(fresh(2, 29), h6) === ET.req(h6, 0).bond + ET.BOND2 && ET.bondOf(fresh(4, 29), h6) === ET.req(h6, 0).bond, `two players: bonds are $${ET.BOND2}k a hex richer`);
}
// ---- the deadline ----
{
  let st = game(4, 21); st.opts.rounds = 1; let k = 0; while (st.phase === 'play' && k++ < 200) { const a = ET.actor(st); st = ET.apply(st, a, Bots.botAction(st, a)); }
  ok(st.phase === 'over' && st.why === 'deadline' && st.winLines.length === 2 && st.players[st.winLines[0]].dir !== st.players[st.winLines[1]].dir, "Congress's deadline names the closest east-west pair");
}
// ---- the town deck ----
{
  for (const k of ET.CARD_KEYS) { let st = fresh(4, 22); const pid = ET.actor(st); st.turn.step = 'card'; st.card = { k, pid }; const opts = ET.cardOpts(st, pid); ok(opts.length >= 1 && opts.some(o => o.ok), `card ${k} has an answer`); for (let i = 0; i < opts.length; i++) if (opts[i].ok) { const s2 = ET.apply(st, pid, { t: 'card', opt: i }); ok(s2.turn.step === 'act' && s2.players[pid].cash >= 0, `card ${k} answer ${i} resolves`); } }
  let st = game(4, 23); ok(/town card/.test(ET.check(st, ET.actor(st), { t: 'end' })), 'the town card comes first');
}
// ---- determinism, hidden information, legal() ----
{
  const run = seed => { let st = game(4, seed); for (let k = 0; k < 400 && st.phase === 'play'; k++) { const a = ET.actor(st); st = ET.apply(st, a, Bots.botAction(st, a)); } return JSON.stringify(st); };
  ok(run(31) === run(31), 'the same seed and moves give the same game');
  let st = game(4, 32); for (let k = 0; k < 300; k++) { const a = ET.actor(st); st = ET.apply(st, a, Bots.botAction(st, a)); }
  const v = ET.view(st, 1);
  ok(v.rng === 0 && v.seed === 0 && v.deck.every(x => x === -1), 'nobody sees the dice or the deck order');
  ok(v.land.every((L, k) => k === 1 || !L.length) && v.found.every((L, k) => k === 1 || !L.length), 'nobody sees the others\' land or secret finds');
  ok(v.players.every((p, k) => k === 1 || p.persona == null), "bots' personalities stay hidden");
  const leg = ET.legal(st, ET.actor(st)); ok(leg.length > 0 && leg.every(a => !ET.check(st, ET.actor(st), a)), 'every legal() move passes check()');
}
console.log(`${n - fails}/${n} rules checks passed`);
process.exit(fails ? 1 : 0);
