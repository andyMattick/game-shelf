/* @load engine.js */
(function (G) {
  const E = G.PB;
  G.GAME_API = {
    id: 'pebbles', engine: 'PB', hidden: true,
    newGame: seed => E.newGame({ seed, players: [{ bot: true }, { bot: true }] }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase === 'over',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
