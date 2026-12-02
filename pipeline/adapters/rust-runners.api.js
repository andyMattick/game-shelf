/* @load engine.js */
// Everyone plans at once: the first seat still to send orders acts.
(function (G) {
  const E = G.RR;
  G.GAME_API = {
    id: 'rust-runners', engine: 'RR', hidden: true,
    newGame: seed => E.newGame({ seed, players: [{ bot: true }, { bot: true }, { bot: true }] }),
    actor: st => E.waitingFor(st)[0],
    botAction: (st, pid) => E.botOrders(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'plan',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
