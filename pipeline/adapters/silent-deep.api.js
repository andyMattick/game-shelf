/* @load engine.js */
// Simultaneous orders. Bots see only their side's view (SD.viewFor); their personas come from the full state.
(function (G) {
  const E = G.SD;
  G.GAME_API = {
    id: 'silent-deep', engine: 'SD', hidden: true,
    newGame: seed => E.newGame({ seed, mode: 'hunt', obj: 'card', players: [{ name: 'sub0', side: 'sub', bot: true }, { name: 'alien1', side: 'alien', bot: true }, { name: 'alien2', side: 'alien', bot: true }] }),
    actor: st => E.waitingFor(st)[0],
    botAction: (st, pid) => E.botOrders(E.viewFor(st, pid), pid, E.personasOf(st)),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'plan',
    result: st => ({ winner: st.winner, reason: st.reason })
  };
})(globalThis);
