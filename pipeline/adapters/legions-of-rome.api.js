/* @load map.js engine.js */
(function (G) {
  const E = G.LR;
  G.GAME_API = {
    id: 'legions-of-rome', engine: 'LR', hidden: true,
    newGame: seed => E.newGame({ seed, players: [0, 1, 2].map(i => ({ name: 'B' + i, bot: true })), options: {} }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
