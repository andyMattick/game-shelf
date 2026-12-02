/* @load engine.js */
// Strata Strike (folder chopper-game).
(function (G) {
  const E = G.SS;
  G.GAME_API = {
    id: 'strata-strike', engine: 'SS', hidden: false,
    newGame: seed => E.newGame({ seed, players: [{ bot: true }, { bot: true }, { bot: true }] }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
