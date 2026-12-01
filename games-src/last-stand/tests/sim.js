// node tests/sim.js [games] [offset] [options-json]: all-bot wars. Rules hold, wars end, both sides can win, and bots never peek.
const LS = require('../engine.js');
const N = +process.argv[2] || 200, OFF = +process.argv[3] || 0, FORCE = JSON.parse(process.argv[4] || 'null');
const { tot, KINDS, STACK } = LS;
let err = 0, peekChecks = 0, peeks = 0, acts = 0, battles = 0, lasers = 0, supply = 0, cards = 0;
const wins = { us: 0, inv: 0 }, byPersona = {}, bySeats = {}, rounds = [], cityEnd = [];
const fail = (m, st) => { err++; if (err < 8) console.error('FAIL', m, '| game', st && st.gid, 'round', st && st.round, 'step', st && st.step); };
// swap around everything the bot may not know: the deck order, and (for an invader) the US hand
function shuffleHidden(st, pw, seed) {
  const s = JSON.parse(JSON.stringify(st)); let x = seed | 0 || 7;
  const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const sh = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } };
  const pool = s.deck.concat(pw === 0 ? [] : s.hand); sh(pool);
  if (pw === 0) s.deck = pool; else { s.hand = pool.slice(0, s.hand.length); s.deck = pool.slice(s.hand.length); }
  s.seed = (s.seed ^ 0x5bd1e995) | 0;                 // the dice to come are unknown too
  s.players.forEach((p, i) => { if (s.ctrl[pw] !== i && p.bot) p.persona = p.side === 'us' ? LS.US_PERSONAS[(i + seed) % 3] : LS.INV_PERSONAS[(i + seed) % 4]; });
  return s;
}
const t0 = Date.now();
for (let g = OFF; g < OFF + N; g++) {
  const nInv = 1 + (g % 3);
  const options = FORCE || { hand: g % 4 !== 1, supply: g % 5 !== 2, turnLimit: g % 9 === 4 ? 0 : 10, shortLasers: g % 6 === 3 };
  const players = [{ name: 'US', bot: true, persona: LS.US_PERSONAS[Math.floor(g / 3) % 3] }];
  for (let i = 0; i < nInv; i++) players.push({ name: 'Inv' + i, bot: true, persona: LS.INV_PERSONAS[(Math.floor(g / 9) + i) % 4] });
  let st = LS.newGame({ seed: g * 7919 + 13, players, options });
  let k = 0, seen = 0;
  try {
    while (st.phase === 'play' && k++ < 20000) {
      const pw = st.turn, a = LS.botAction(st, pw);
      if (!a) throw new Error('no action at ' + st.step);
      if (k % 23 === 5) { peekChecks++; const b = LS.botAction(shuffleHidden(st, pw, k + g), pw); if (JSON.stringify(a) !== JSON.stringify(b)) { peeks++; fail('bot peeked: ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b), st); } }
      const e = LS.check(st, pw, a); if (e) throw new Error('illegal ' + JSON.stringify(a) + ': ' + e);
      st = LS.apply(st, pw, a); acts++;
      for (const f of st.fxq) if (f.seq > seen) { seen = f.seq; if (f.kind === 'battle') battles++; if (f.kind === 'laser') lasers++; if (f.kind === 'supply') supply++; if (f.kind === 'card') cards++; }
      // invariants
      for (let x = 0; x < LS.N.length; x++) {
        const u = st.n[x];
        for (const q of KINDS) if (!(u[q] >= 0) || u[q] % 1) throw new Error('bad count at ' + LS.N[x].name);
        if (tot(u) > STACK) throw new Error('over the stack limit at ' + LS.N[x].name + ': ' + tot(u));
        if (LS.N[x].zone && st.own[x] !== LS.N[x].power) throw new Error('zone changed hands');
        if (st.laser[x] && st.own[x] !== 0) throw new Error('laser in enemy hands');
        if (st.n[x].p && st.own[x] !== 0) throw new Error('partisans with an invader');
      }
      if (st.partisans < 0 || KINDS.some(q => st.tray[q] < 0)) throw new Error('negative pool');
      // conservation: every invader unit is on the board, in reserve, in the wave, or lost
      for (const pw2 of LS.INV) {
        let on = 0; for (let x = 0; x < LS.N.length; x++) if (st.own[x] === pw2) on += tot(st.n[x]);
        const all = on + tot(st.reserve[pw2]) + (st.turn === pw2 && st.wave ? tot(st.wave) : 0) + st.lost[pw2];
        if (all !== 60) throw new Error(`invader ${pw2} has ${all} units, not 60`);
      }
      if (st.step !== 'reinforce' && st.hand.length > LS.HAND_MAX) throw new Error('hand too big');
    }
    if (st.phase !== 'over') throw new Error('did not finish');
    wins[st.winner]++; rounds.push(st.round); cityEnd.push(LS.invCities(st));
    for (const p of st.players) { const key = p.side + ':' + p.persona; byPersona[key] = byPersona[key] || [0, 0]; byPersona[key][1]++; if (p.side === st.winner) byPersona[key][0]++; }
    const sk = (nInv + 1) + 'p'; bySeats[sk] = bySeats[sk] || { us: 0, inv: 0 }; bySeats[sk][st.winner]++;
  } catch (e) { fail(e.message, st); }
}
rounds.sort((a, b) => a - b); cityEnd.sort((a, b) => a - b);
const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + '%';
console.log(`${N} wars in ${((Date.now() - t0) / 1000).toFixed(1)}s | US wins ${wins.us} (${pct(wins.us, N)}), invaders win ${wins.inv} (${pct(wins.inv, N)}) | by seats ${JSON.stringify(bySeats)}`);
console.log(`rounds median ${rounds[rounds.length >> 1]} | invader cities at the end: median ${cityEnd[cityEnd.length >> 1]}, max ${cityEnd[cityEnd.length - 1]} | per war: actions ${(acts / N).toFixed(0)}, battles ${(battles / N).toFixed(1)}, laser shots ${(lasers / N).toFixed(1)}, cards ${(cards / N).toFixed(1)}, supply cuts ${(supply / N).toFixed(1)}`);
console.log('wins by personality', JSON.stringify(Object.fromEntries(Object.entries(byPersona).map(([k, [w, n]]) => [k, `${w}/${n}`]))));
console.log(`peek checks ${peekChecks}, peeks ${peeks} | errors ${err}`);
process.exit(err ? 1 : 0);
