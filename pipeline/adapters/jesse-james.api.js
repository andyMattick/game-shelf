/* @load map.js engine.js */
// The one-device game (Jesse's secret kept in the state). Online play splits it (JJ.hide / JJ.strip / JJ.referee).
(function (G) {
  const E = G.JJ;
  G.GAME_API = {
    id: 'jesse-james', engine: 'JJ', hidden: true,
    newGame: seed => E.newGame({ seed, lawmen: 3, secretSeed: seed + 1, players: [{ name: 'Jesse', bot: true, side: 'j', persona: 'fox' }, { name: 'L0', bot: true, side: 'l' }, { name: 'L1', bot: true, side: 'l' }, { name: 'L2', bot: true, side: 'l' }] }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase === 'over',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
