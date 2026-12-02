/* @load map.js engine.js bots.js */
(function (G) {
  const E = G.ET, B = G.ETBots;
  G.GAME_API = {
    id: 'end-of-track', engine: 'ET', hidden: true,
    newGame: seed => E.newGame({ seed, len: 'short', gid: 'g' + seed, players: [0, 1, 2, 3].map(i => ({ name: 'B' + i, bot: true })) }),
    actor: st => E.actor(st),
    botAction: (st, pid) => B.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
