// Gang v Gang balance: node tests/gang-luck-sim.js <game dir> [games] [seed]  (NOLUCK=1 turns the job luck off, SHORT=1 the short chase)
const dir = process.argv[2], N = +process.argv[3] || 100, seed0 = +process.argv[4] || 1;
const JG = require(dir + '/gang.js');
let res = { n: 0, gang: 0, tiers: {}, score: 0, loot: 0, away: 0, bad: 0, err: 0, jailed: 0, freed: 0, prison: 0, luck: {}, robs: 0 };
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  try {
    let st = JG.newGame({ players: [{ name: 'G', bot: true, side: 'j' }, { name: 'L', bot: true, side: 'l' }], short: !!process.env.SHORT, seed: seed0 * 1000 + g, secretSeed: seed0 * 7777 + g, opts: process.env.NOLUCK ? { luck: false } : undefined });
    let k = 0;
    while (st.phase === 'play' && k++ < 5000) {
      const pi = st.turn; const a = JG.botAction(st, pi); const e = JG.check(st, pi, a); if (e) { console.log('illegal', e, JSON.stringify(a)); res.err++; break; }
      st = JG.apply(st, pi, a);
    }
    for (const L of st.log) for (const x of L.robs) { res.robs++; if (x.luck) res.luck[x.luck] = (res.luck[x.luck] || 0) + 1; }
    for (const L of st.log) { if (L.jailed) res.jailed += L.jailed.length; if (L.brk) for (const b of L.brk) if (b.ok) res.freed += b.freed.length; }
    res.wit = (res.wit||0) + (st.witness||[]).filter(w=>w.reports.length).length; res.witAll=(res.witAll||0)+(st.witness||[]).length; res.trackR=(res.trackR||0)+st.log.reduce((a,L)=>a+L.rides.filter(x=>x.who!=null).length,0); res.prison += (st.captures || []).filter(c => c.how === "prison").length; for (const L of st.log) if (L.released) res.released = (res.released||0) + L.released.length;
    const v = JG.verify(st); if (!v.ok) { res.bad++; if (res.bad < 4) console.log('verify', v.why); }
    res.n++; if (st.winner === 'gang') res.gang++; res.tiers[st.result.tier] = (res.tiers[st.result.tier] || 0) + 1; res.score += st.result.score; res.loot += st.result.loot; res.away += st.result.away.length;
  } catch (e) { res.err++; if (res.err < 4) console.log(e.stack.split('\n').slice(0, 4).join(' | ')); }
}
res.score = +(res.score / res.n).toFixed(1); res.loot = +(res.loot / res.n).toFixed(1); res.away = +(res.away / res.n).toFixed(2); res.gangPct = Math.round(100 * res.gang / res.n); res.secs = (Date.now() - t0) / 1000;
console.log(JSON.stringify(res));
