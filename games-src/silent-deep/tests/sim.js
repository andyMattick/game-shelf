// All-bot games across every mode: every order is checked against the rules, every game must end, and the balance is
// reported by line-up and by the sub's objective. Bots get only their side's view (SD.viewFor), never the world.
// Usage: node tests/sim.js [games=600] [--quiet]
const SD = require('../engine.js');
const N = +process.argv[2] || 600, QUIET = process.argv.includes('--quiet');
const LINEUPS = [
  { key: 'hunt 1v1', mode: 'hunt', sides: ['sub', 'alien'] },
  { key: 'hunt 1v2', mode: 'hunt', sides: ['sub', 'alien', 'alien'] },
  { key: 'hunt 1v3', mode: 'hunt', sides: ['sub', 'alien', 'alien', 'alien'] },
  { key: 'coop 2v1', mode: 'coop', sides: ['sub', 'sub', 'alien'] },
  { key: 'coop 2v2', mode: 'coop', sides: ['sub', 'sub', 'alien', 'alien'] },
  { key: 'duel 2v1', mode: 'duel', sides: ['sub', 'sub', 'alien'] },
  { key: 'duel 2v2', mode: 'duel', sides: ['sub', 'sub', 'alien', 'alien'] }
];
const OBJS = ['card', 'card', 'harbour', 'raid'];
function play(seed, L, obj) {
  let st = SD.newGame({ seed, mode: L.mode, obj, players: L.sides.map((side, i) => ({ name: side + i, side, bot: true })) });
  const pers = SD.personasOf(st);
  const stats = { pings: 0, salvos: 0, charges: 0, hits: 0, probes: 0, readings: 0, rams: 0, ramHits: 0, monAttacks: 0, struck: 0, buoysLost: 0, surprise: 0 };
  let guard = 0;
  while (st.phase === 'plan' && guard++ < 200) {
    for (const pid of SD.waitingFor(st)) {
      const view = SD.viewFor(st, pid);
      const o = SD.botOrders(view, pid, pers);
      const e1 = SD.checkOrders(view, pid, o), e2 = SD.checkOrders(st, pid, o);
      if (e1 || e2) throw new Error(`turn ${st.turn} p${pid}: illegal bot orders (${e1 || e2}) ${JSON.stringify(o)}`);
      st = SD.apply(st, pid, o);
    }
    const A = st.ahist[st.ahist.length - 1];
    if (A) { stats.pings += A.pings.length; stats.salvos += A.salvos.filter(s => s.kind === 'salvo').length; stats.charges += A.salvos.filter(s => s.kind === 'charge').length; stats.hits += A.salvos.filter(s => s.result === 'hit').length; stats.probes += A.drops.length; stats.readings += A.readings.length; stats.struck += A.struck.length; stats.buoysLost += A.buoysLost.length; }
    for (const s of st.subs) { const h = st.shist[s.owner][st.shist[s.owner].length - 1]; if (h && h.turn === st.turn - (st.phase === 'over' ? 0 : 1)) { if (h.ram) { stats.rams++; if (h.ram.hit) stats.ramHits++; } if (h.surprise) stats.surprise++; stats.monAttacks += h.hits.filter(x => x.cause === 'squid' || x.cause === 'serpent').length; } }
    check(st);
  }
  if (st.phase !== 'over') throw new Error('game did not finish');
  return { st, stats };
}
// invariants that must hold after every turn
function check(st) {
  for (const s of st.subs) { if (s.hull < 0 || s.hull > 3) throw new Error('hull out of range'); if (s.charge < 0 || s.charge > 6) throw new Error('charge out of range'); if (s.alive && SD.terr(st, s) === 'R') throw new Error('sub inside rocks'); if (s.x < 1 || s.y < 1 || s.x > 88 || s.y > 88) throw new Error('sub off the map'); }
  for (const sh of st.ships) { if (sh.alive && (SD.terr(st, sh) === 'R' || SD.isHarbourSq(st, SD.sqOf(sh).c, SD.sqOf(sh).r))) throw new Error('ship on rocks/harbour'); }
  for (const m of st.monsters) if (m.alive && SD.terr(st, m) === 'R') throw new Error('monster in rocks');
  if (st.phase === 'over') return;
  const av = SD.alienView(st), txt = JSON.stringify(av);
  if (/"subs"|squid|serpent|jelly|Nautilus|Nereid|"card":|"persona"|"track"|"me":/.test(txt)) throw new Error('the aliens\' view leaks hidden data: ' + txt.match(/"subs"|squid|serpent|jelly|Nautilus|Nereid|"card":|"persona"|"track"|"me":/)[0]);
}
const res = {}, byCard = {}, byPersona = {}; let errors = 0, games = 0, turns = 0;
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const L = LINEUPS[g % LINEUPS.length], obj = OBJS[Math.floor(g / LINEUPS.length) % OBJS.length];
  const key = L.key;
  const r = res[key] || (res[key] = { games: 0, sub: 0, alien: 0, turns: 0, subsSunk: 0, timeout: 0, s: {} });
  try {
    const { st, stats } = play(g * 7919 + 13, L, obj);
    games++; r.games++; r[st.winner]++; r.turns += st.turn; turns += st.turn;
    r.subsSunk += st.subs.filter(s => !s.alive).length; if (st.reason.includes('last turn')) r.timeout++;
    for (const k in stats) r.s[k] = (r.s[k] || 0) + stats[k];
    if (L.mode === 'hunt') {
      const c = SD.CARDS[st.subs[0].card].kind, kk = obj + ':' + c; const b = byCard[kk] || (byCard[kk] = { n: 0, w: 0 }); b.n++; if (st.winner === 'sub') b.w++;
      for (const p of st.players) { const pp = byPersona[p.persona] || (byPersona[p.persona] = { n: 0, w: 0 }); pp.n++; if ((st.winner === 'sub') === (p.side === 'sub')) pp.w++; }
    }
  } catch (e) { errors++; if (errors < 6) console.log('game', g, key, obj, e.message); }
}
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0) + '%';
for (const [k, r] of Object.entries(res)) {
  const s = r.s, g = r.games || 1;
  console.log(`${k.padEnd(9)} games ${String(r.games).padStart(4)} | sub side wins ${pct(r.sub, r.games).padStart(4)} | turns ${(r.turns / g).toFixed(1)} | subs sunk/game ${(r.subsSunk / g).toFixed(2)} | timeouts ${pct(r.timeout, r.games)}` +
    (QUIET ? '' : ` | salvos ${(s.salvos / g).toFixed(1)} charges ${(s.charges / g).toFixed(1)} hits ${(s.hits / g).toFixed(1)} pings ${(s.pings / g).toFixed(1)} probes ${(s.probes / g).toFixed(1)} rams ${(s.rams / g).toFixed(1)} (${pct(s.ramHits, s.rams)}) struck ${(s.struck / g).toFixed(1)} buoys lost ${(s.buoysLost / g).toFixed(1)} monster bites ${(s.monAttacks / g).toFixed(2)} surprise ${(s.surprise / g).toFixed(2)} readings/turn ${(s.readings / Math.max(1, r.turns)).toFixed(1)}`));
}
console.log('The Hunt by objective (setting:card): ' + Object.entries(byCard).sort().map(([k, b]) => `${k} ${pct(b.w, b.n)} of ${b.n}`).join(' | '));
console.log('The Hunt by bot personality (its side won): ' + Object.entries(byPersona).sort().map(([k, b]) => `${k} ${pct(b.w, b.n)} of ${b.n}`).join(' | '));
console.log(`games ${games} | rule errors ${errors} | avg turns ${(turns / Math.max(1, games)).toFixed(1)} | ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = errors ? 1 : 0;
