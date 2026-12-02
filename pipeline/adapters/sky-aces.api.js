/* @load engine.js */
// In a dogfight the seat the fight is waiting on acts, otherwise the seat whose turn it is.
(function (G) {
  const E = G.SA;
  G.GAME_API = {
    id: 'sky-aces', engine: 'SA', hidden: true,
    newGame: seed => E.newGame({ seed, players: [0, 1].map(i => ({ name: 'Bot ' + i, bot: true })) }),
    actor: st => (st.step === 'fight' ? st.fight.waiting : st.turn),
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
