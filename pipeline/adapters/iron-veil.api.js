/* @load engine.js */
// Setup is simultaneous (every army places its pieces); the first seat not ready sets up, then play is turn by turn.
(function (G) {
  const E = G.IV;
  G.GAME_API = {
    id: 'iron-veil', engine: 'IV', hidden: true,
    newGame: seed => E.newGame({ seed, players: [0, 1].map(i => ({ name: 'B' + i, bot: true, persona: E.PERSONA_KEYS[(seed + i) % 4] })), options: {} }),
    actor: st => st.phase === 'setup' ? st.players.findIndex((p, i) => !st.ready[i] && !p.out) : st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase === 'over',
    result: st => ({ winner: st.winner, reason: st.reason })
  };
})(globalThis);
