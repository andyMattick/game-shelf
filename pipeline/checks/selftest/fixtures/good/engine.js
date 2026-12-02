/* Pebbles: the smallest game that meets the pipeline's engine standard (UNITY.md). Take 1 to 3 pebbles; whoever takes
 * the last one wins. The pile size comes from the seeded generator kept in the state. Pure: no DOM, no Math.random. */
(function (root) {
  'use strict';
  function rnd(st) { st.rng = (Math.imul(st.rng, 1103515245) + 12345) | 0; return ((st.rng >>> 8) & 0xffff) / 65536; }
  function newGame(o) {
    const st = { v: 0, seed: o.seed | 0, rng: o.seed | 0, phase: 'play', turn: 0, pile: 0, winner: null, log: [],
      players: o.players.map((p, i) => ({ id: i, name: p.name || 'P' + i, bot: !!p.bot, persona: p.persona || 'calm' })) };
    st.pile = 15 + Math.floor(rnd(st) * 10);
    return st;
  }
  function check(st, pid, a) {
    if (st.phase !== 'play') return 'The game is over.';
    if (pid !== st.turn) return 'Not your turn.';
    if (!a || a.t !== 'take' || ![1, 2, 3].includes(a.n) || a.n > st.pile) return 'Take 1 to 3 pebbles.';
    return null;
  }
  function apply(state, pid, a) {
    const e = check(state, pid, a); if (e) throw new Error(e);
    const st = JSON.parse(JSON.stringify(state)); st.v++;
    st.pile -= a.n; st.log.push({ pid, n: a.n, roll: Math.floor(rnd(st) * 6) + 1 });
    if (st.pile === 0) { st.phase = 'over'; st.winner = pid; } else st.turn = (st.turn + 1) % st.players.length;
    return st;
  }
  // the bot reads the state and never changes it (its own coin comes from a hash of the version, not the game's dice)
  function botAction(st, pid) {
    const best = st.pile % 4; if (best) return { t: 'take', n: best };
    return { t: 'take', n: 1 + ((st.v * 2654435761) >>> 0) % Math.min(3, st.pile) };
  }
  const PB = { newGame, check, apply, botAction };
  if (typeof module !== 'undefined' && module.exports) module.exports = PB; else root.PB = PB;
})(typeof window !== 'undefined' ? window : globalThis);
