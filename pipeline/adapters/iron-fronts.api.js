/* @load map.js theaters/eastern.js theaters/pacific.js engine.js bots.js */
(function (G) {
  const E = G.IFE, B = G.IFBots;
  G.GAME_API = {
    id: 'iron-fronts', engine: 'IFE', hidden: true,
    newGame: seed => E.newGame({ theater: 'eastern', seed, players: [{ name: 'Bot0', bot: true }, { name: 'Bot1', bot: true }], options: { length: 'short' } }),
    actor: st => E.actor(st),
    botAction: (st, pid) => B.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
