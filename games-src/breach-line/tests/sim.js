// node tests/sim.js [games] [diff] [seedOffset] [mode]
// All-bot games across player counts (1-4 defenders) and modes: every action is legal, every game ends, and
// the numbers we balance on: defender win rate (target 45-60% at Normal), raids per game, Mother kill rate,
// game length, bosses, cities lost. mode: 'coop' (defender bots stand in for people vs a Hive bot) or 'all'.
const BL = require('../engine.js');
const Bots = require('../bots.js');
const N = +process.argv[2] || 400, DIFF = process.argv[3] || 'normal', OFF = +process.argv[4] || 0;
let err = 0;
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, 'seed', st && st.seed, 'v', st && st.v); };
const by = {}; const tot = { n: 0, win: 0, raids: 0, rounds: 0, defTurns: 0, bosses: 0, cityLost: 0, mdmg: 0, raidRounds: 0, trapped: 0, lv: 0, evo: 0, phase: [0, 0, 0, 0, 0], acts: 0, why: {} };
const hp = Object.keys(BL.HIVE_PERSONAS), dp = Object.keys(BL.DEF_PERSONAS), perHive = {};
for (let g = OFF; g < OFF + N; g++) {
  const nd = 1 + (g % 4);
  const players = Array.from({ length: nd }, (_, i) => ({ name: 'D' + i, side: 'def', bot: true, persona: dp[(g + i) % dp.length] }));
  players.push({ name: 'Hive', side: 'hive', bot: true, persona: hp[(g * 3 + Math.floor(g / 4)) % hp.length] });
  let st = BL.newGame({ seed: g * 7919 + 13, players, diff: DIFF });
  let k = 0;
  try {
    while (st.phase === 'play' && k++ < 20000) {
      const who = BL.actor(st);
      const a = Bots.botAction(st, who);
      if (!a) throw new Error('no action at ' + st.turn.side + '/' + st.turn.step);
      const e = BL.check(st, who, a); if (e) throw new Error('illegal ' + JSON.stringify(a) + ' at ' + st.turn.step + ': ' + e);
      st = BL.apply(st, who, a); tot.acts++;
      // invariants
      for (const m of st.mons) { if (m.hp <= 0 || m.hp > m.max) throw new Error('bad bug hp ' + JSON.stringify(m)); if (m.r < 0 || m.r > 4 || m.s < 0 || m.s > 5) throw new Error('bug off board'); }
      for (const mc of st.mechs) { if (mc.armor < 0 || mc.armor > BL.maxArmor(mc)) throw new Error('bad armour ' + JSON.stringify(mc)); if (mc.down && !mc.diving && mc.r !== 4) throw new Error('disabled mech not at a dock'); }
      for (const p of BL.defenders(st)) if (st.hands[p.id].length > BL.handSize(st) + 4) throw new Error('hand too big');
      const cards = st.deck.length + st.discard.length + BL.defenders(st).reduce((t, p) => t + st.hands[p.id].length, 0);
      if (cards !== BL.DCARDS.length) throw new Error('defender cards lost: ' + cards);
      if (st._buf) throw new Error('fx buffer left in state');
      if (st.raid && !st.mechs[st.raid.mech].diving) throw new Error('raid without a diver');
      if (!st.raid && st.mechs.some(m => m.diving)) throw new Error('a mech diving with no raid');
    }
    if (st.phase !== 'over') throw new Error('did not finish in ' + k + ' actions');
    const key = nd + 'p';
    const b = by[key] || (by[key] = { n: 0, win: 0, raids: 0, turns: 0 });
    b.n++; b.win += st.winner === 'def' ? 1 : 0; b.raids += st.stats.raids; b.turns += st.turn.n;
    tot.n++; tot.win += st.winner === 'def' ? 1 : 0; tot.raids += st.stats.raids; tot.defTurns += st.turn.n; tot.bosses += st.stats.bossKills; tot.cityLost += st.stats.cityLost; tot.mdmg += st.stats.motherDmg; tot.raidRounds += st.stats.raidRounds;
    tot.trapped += st.raidLog.filter(r => r.trapped).length; tot.lv += st.mechs.reduce((t, m) => t + m.level, 0); tot.evo += st.hive.evo.length; tot.phase[Math.min(4, st.mother.phase)]++;
    tot.why[st.why] = (tot.why[st.why] || 0) + 1;
    const hpk = st.players.find(p => p.side === 'hive').persona; perHive[hpk] = perHive[hpk] || [0, 0]; perHive[hpk][0]++; if (st.winner === 'hive') perHive[hpk][1]++;
  } catch (e) { fail(e.message, st); }
}
const pc = (a, b) => (b ? (100 * a / b).toFixed(0) + '%' : '-');
console.log(`${N} games, ${DIFF}: defenders win ${pc(tot.win, tot.n)} | by defenders ${Object.keys(by).sort().map(k => `${k} ${pc(by[k].win, by[k].n)} (raids ${(by[k].raids / by[k].n).toFixed(1)}, turns ${(by[k].turns / by[k].n).toFixed(0)})`).join(', ')}`);
console.log(`raids/game ${(tot.raids / tot.n).toFixed(2)} (rounds/raid ${(tot.raidRounds / Math.max(1, tot.raids)).toFixed(2)}, trapped ${pc(tot.trapped, tot.raids)}) | Mother dmg/game ${(tot.mdmg / tot.n).toFixed(1)} | Mother killed ${pc(tot.phase[4], tot.n)} | final phase ${JSON.stringify(tot.phase)} | bosses killed/game ${(tot.bosses / tot.n).toFixed(1)} | cities lost/game ${(tot.cityLost / tot.n).toFixed(1)} | defender turns ${(tot.defTurns / tot.n).toFixed(0)} | mech levels/game ${(tot.lv / tot.n).toFixed(1)} | evolutions ${(tot.evo / tot.n).toFixed(1)} | ends ${JSON.stringify(tot.why)} | actions/game ${(tot.acts / tot.n).toFixed(0)} | errors ${err}`);
console.log('Hive wins by personality: ' + Object.keys(perHive).sort().map(k => `${k} ${pc(perHive[k][1], perHive[k][0])}`).join(', '));
process.exit(err ? 1 : 0);
