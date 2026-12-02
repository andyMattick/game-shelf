/* @load map.js engine.js */
(function (G) {
  const E = G.RC;
  G.GAME_API = {
    id: 'rebels-redcoats', engine: 'RC', hidden: true,
    newGame: seed => E.newGame({ seed, players: [{ name: 'P', bot: true }, { name: 'B', bot: true }] }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
