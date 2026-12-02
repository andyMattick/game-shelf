/* @load engine.js bots.js */
(function (G) {
  const E = G.LF, B = G.LFBots;
  G.GAME_API = {
    id: 'last-fleet', engine: 'LF', hidden: true,
    newGame: seed => E.newGame({ seed, len: 'short', players: [0, 1, 2].map(i => ({ name: 'B' + i, bot: true })) }),
    actor: st => E.actor(st),
    botAction: (st, pid) => B.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
