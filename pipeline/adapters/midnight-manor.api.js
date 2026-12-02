/* @load engine.js */
(function (G) {
  const E = G.MM;
  G.GAME_API = {
    id: 'midnight-manor', engine: 'MM', hidden: true,
    newGame: seed => E.newGame({ seed, players: ['dog', 'cat', 'bunny'].map(pet => ({ bot: true, pet })) }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
