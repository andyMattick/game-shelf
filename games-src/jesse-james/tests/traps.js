// Andy's Dec 19 rules, checked directly (node tests/traps.js):
// 1. a trap springs once: a robbery where officers wait springs it, the officers are used up, it never goes off again;
// 2. a sprung trap is in the paper (the classic telegraph and reports, Gang v Gang's Border Gazette and reports) for everyone;
// 3. a trap catches only part of a crew: one robber an officer, never all of a crew of two; a lone robber is caught;
// and: with no officers nobody is caught (a plain 6 drives them off with nothing); most jobs need 1-2 riders.
'use strict';
const JJ = require('../engine.js'), H = require('../help.js'), G = require('../gang.js'), GH = require('../gang-help.js');
let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL', m); } };

// ---- the rule helpers ----
ok(JJ.dieResult(0, 6) === 'off' && JJ.dieResult(0, 5) === 'clean', 'no officers: a 6 drives them off, nothing catches');
ok(JJ.dieResult(1, 5) === 'caught' && JJ.dieResult(1, 4) === 'clean' && JJ.dieResult(3, 3) === 'caught', 'officers widen the catch');
ok(JJ.trapCatch(1, 1) === 1 && JJ.trapCatch(3, 1) === 1, 'a lone robber is caught');
ok(JJ.trapCatch(1, 2) === 1 && JJ.trapCatch(2, 2) === 1 && JJ.trapCatch(3, 2) === 1, 'never a whole crew of two');
ok(JJ.trapCatch(2, 3) === 2 && JJ.trapCatch(3, 3) === 2, 'a crew of three: one an officer, one gets away');

// ---- classic: find a seed where a robbery meets officers, both outcomes ----
function classicGame(seed) {
  const players = [{ name: 'J', side: 'j' }, { name: 'L', side: 'l' }];
  const st = JJ.newGame({ players, lawmen: 3, seed, secretSeed: seed + 5 });
  return st;
}
// put Jesse one ride from a bank and the officers in it, then rob it
function classicTrap(seed, nOff) {
  let st = classicGame(seed);
  const bank = JJ.BANKS.find(b => !st.pieces.slice(1).some(p => p.pos === b) && JJ.ADJ.h[b].some(x => !st.pieces.slice(1).some(p => p.pos === x)));
  const from = JJ.ADJ.h[bank].find(x => !st.pieces.slice(1).some(p => p.pos === x));
  st.secret.pos = from; st.slot = 5; st.lsec.at = { [bank]: nOff }; st.cops = { n: nOff, round: 0, log: [] };
  const roll = JJ.copRoll(st.lsec, st.slot, bank);
  const L = JJ.jesseLegs(st).find(x => x.to === bank && x.tk === 'h') || JJ.jesseLegs(st).find(x => x.to === bank);
  return { st: JJ.apply(st, 0, { t: 'ride', legs: [{ to: bank, tk: L.tk, mode: L.mode, via: L.via, rob: true }] }), roll, bank };
}
const seen = { caught: 0, escaped: 0, off: 0, clean: 0 };
for (let seed = 1; seed < 400 && (seen.caught < 2 || seen.escaped < 2); seed++) {
  const { st, roll, bank } = classicTrap(seed, 1);
  ok(!st.lsec.at[bank], 'classic: the sprung trap\'s officers are used up');
  ok(st.cops.sprung && st.cops.sprung.length === 1 && st.cops.sprung[0].at === bank && st.cops.sprung[0].n === 1, 'classic: the trap is on the public record once');
  ok(JJ.copsWaiting(st) === 0, 'classic: no officers left waiting');
  const v = H.view(JJ.strip(st), 'l'), news = H.newsItems(v).map(x => x.text).join('\n');
  ok(new RegExp('Officers sprang a trap at the bank in \\[\\[s:' + bank + '\\]\\]').test(news), 'classic: the paper (reports) tells the posse about the trap');
  const vj = H.view(st, 'j'); ok(/Officers sprang a trap/.test(H.newsItems(vj).map(x => x.text).join('\n')), 'classic: Jesse\'s reports tell it too');
  if (roll >= 5) { seen.caught++; ok(st.phase === 'over' && st.how === 'ambush' && /Officers sprang a trap/.test(st.reason), 'classic: caught on 5-6 by one officer'); }
  else {
    seen.escaped++; ok(st.phase === 'play' && st.loot === JJ.bankBags(bank), 'classic: he shot his way out with the loot');
    // the bank is robbed, so the trap can never go off again, and no officer can be hidden there
    ok(JJ.copWhy(st, 1, bank, x => !!JJ.STOP[x].bank && !st.banks[x]) != null, 'classic: no officer in a robbed bank');
  }
}
ok(seen.caught >= 1 && seen.escaped >= 1, 'classic: both outcomes of a sprung trap were seen');
for (let seed = 1; seed < 200; seed++) {
  const { st, roll, bank } = classicTrap(seed, 0);
  ok(st.phase === 'play', 'classic: nobody is caught without officers');
  if (roll === 6) { seen.off++; ok(st.loot === 0 && st.log[st.log.length - 1].roll.off, 'classic: a plain 6 drives him off with nothing'); }
  else { seen.clean++; ok(st.loot === JJ.bankBags(bank), 'classic: a clean robbery pays the bank'); }
  ok(!(st.cops.sprung || []).length, 'classic: no trap sprang where no officers waited');
}
ok(seen.off >= 1 && seen.clean >= 1, 'classic: both plain outcomes seen');

// ---- Gang v Gang: a trap catches only part of the crew, springs once, and is in the Gazette ----
function gangGame(seed) {
  const players = [{ name: 'G', side: 'j', bot: true }, { name: 'L', side: 'l', bot: true }];
  return G.newGame({ players, seed, secretSeed: seed + 3 });
}
const crews = {}; for (let seed = 1; seed < 60; seed++) for (const j of gangGame(seed).jobs) crews[j.crew] = (crews[j.crew] || 0) + 1;
// Andy's Dec 20 jobs (they replace the Dec 19 "1-2 riders"): banks and trains need a crew of 3, stagecoaches 2, and the
// quick-cash jobs (store tills, saloons, ranch payrolls) 1; every job's crew is its kind's (G.JOBS)
let crewOk = true; for (let seed = 1; seed < 60; seed++) for (const j of gangGame(seed).jobs) if (j.crew !== G.JOBS[j.kind].crew) crewOk = false;
ok(crewOk && Object.keys(crews).every(c => c === '1' || c === '2' || c === '3'), 'every job needs its kind\'s crew (bank and train 3, stagecoach 2, quick cash 1): ' + JSON.stringify(crews));
ok(G.JOBS.bank.crew === 3 && G.JOBS.train.crew === 3 && G.JOBS.coach.crew === 2 && ['store', 'saloon', 'ranch'].every(k => G.JOBS[k].crew === 1), 'Dec 20 crews: bank 3, train 3, stagecoach 2, quick cash 1');
ok(crews[1] > crews[2] && crews[1] > crews[3], 'most jobs need one rider (quick cash)');

let partial = 0, sprung = 0, gaz = 0;
for (let seed = 1; seed < 400 && (partial < 3 || sprung < 3); seed++) {
  let st = gangGame(seed);
  const job = st.jobs.find(j => j.crew === 2); if (!job) continue;
  const sec = st.secret, band = [0, 1];
  // two riders one trail from the job, the rest far off; officers waiting there
  const from = JJ.ADJ.h[job.stop].find(x => !st.pieces.slice(1).some(p => p.pos === x) && x !== job.stop); if (!from) continue;
  for (let r = 0; r < sec.pos.length; r++) { sec.pos[r] = r < 2 ? from : sec.pos[r]; }
  const nOff = 1 + (seed % 3); st.lsec.at = { [job.stop]: nOff }; st.cops = { n: nOff, round: 0, log: [] };
  const legs = G.groupLegs(st, sec, band).filter(L => L.to === job.stop); if (!legs.length) continue;
  const L = legs[0], act = { t: 'ride', who: band, legs: [{ to: job.stop, tk: L.tk, mode: L.mode, via: L.via, rob: true }] };
  if (G.check(st, 0, act)) continue;
  st = G.apply(st, 0, act);
  // ride the rest of the gang's round (bots), so the round is published
  for (let guard = 0; guard < 40 && st.turn === 0 && st.phase === 'play'; guard++) { const a = G.botAction(st, 0); if (G.check(st, 0, a)) break; st = G.apply(st, 0, a); }
  const e = st.log.find(x => (x.robs || []).some(y => y.stop === job.stop)); if (!e) continue;
  const x = e.robs.find(y => y.stop === job.stop);
  sprung++;
  ok(x.cops === nOff, 'gang: the robbery met the officers');
  ok(!st.lsec.at[job.stop], 'gang: the sprung trap\'s officers are used up');
  ok((st.cops.sprung || []).filter(q => q.at === job.stop).length === 1, 'gang: the trap is on the record once');
  ok(job.stop !== undefined && G.jobAt(st, job.stop).robbed, 'gang: the job is robbed, so the trap can never go off again');
  if (x.luck === 'trap') { partial++; ok(x.jailed >= 1 && x.jailed < 2, `gang: a trap of ${nOff} caught ${x.jailed} of a crew of 2 (never both)`); }
  else ok(!x.jailed, 'gang: nobody jailed when the die missed');
  // the Gazette (everyone on the posse's side) and the reports on every side say it
  const pv = GH.view(G.strip(st), 'l'), items = GH.gazette(Object.assign({ robs: e.robs }, e), pv);
  if (items.some(it => /^OFFICERS SPRANG A TRAP AT THE /.test(it.head || ''))) gaz++;
  ok(/Officers sprang a trap/.test(GH.newsItems(pv).map(q => q.text).join('\n')), 'gang: the posse\'s reports carry the trap');
  ok(/Officers sprang a trap/.test(GH.newsItems(GH.view(st, 'j')).map(q => q.text).join('\n')), 'gang: the gang\'s reports carry the trap');
}
ok(partial >= 1, 'gang: a trap caught part of a crew at least once');
ok(sprung >= 3 && gaz === sprung, `gang: every sprung trap is in the Gazette (${gaz} of ${sprung})`);
ok(/at least one robber always gets away/.test(JJ.DIE_RULE) && /only hidden officers catch/i.test(JJ.dieRule(true).replace("posse's hidden", 'hidden')) || /only the posse's hidden officers catch/.test(JJ.DIE_RULE), 'the rule text says it');
// partial capture in words: the robber's own card names who was caught and who got away; the paper (public) names nobody
ok(GH.trapBody({ cops: 1, jailed: 1, crew: 2, bags: 3 }, { caught: 'Frank', free: 'Jesse' }).startsWith('1 hidden officer was waiting. Frank was caught, and Jesse got away with his share.'), 'gang: the robber\'s card names the caught and the free');
ok(/One robber was caught, and one got away with his share/.test(GH.trapBody({ cops: 2, jailed: 1, crew: 2, bags: 3 })) && !/Frank|Jesse/.test(GH.trapBody({ cops: 2, jailed: 1, crew: 2, bags: 3 })), 'gang: the paper\'s trap line names nobody');
ok(/a trap springs only once/.test(GH.trapBody({ cops: 1, jailed: 0, crew: 1, bags: 2 })), 'gang: the paper says a trap springs once');
ok(/Frank was caught, and Jesse got away empty-handed\./.test(GH.trapBody({ cops: 1, jailed: 1, crew: 2, bags: 0 }, { caught: 'Frank', free: 'Jesse' })), 'gang: a robber who got away with no bags got away empty-handed');
console.log(`traps: ${checks} checks, ${fails} failures (classic: caught ${seen.caught}, escaped ${seen.escaped}, driven off ${seen.off}; gang: ${sprung} traps sprung, ${partial} caught part of a crew)`);
process.exit(fails ? 1 : 0);
