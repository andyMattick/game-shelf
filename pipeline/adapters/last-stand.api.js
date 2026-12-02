/* @load map.js engine.js */
(function (G) {
  const E = G.LS;
  G.GAME_API = {
    id: 'last-stand', engine: 'LS', hidden: true,
    newGame: seed => E.newGame({ seed, players: [{ name: 'US', bot: true, persona: E.US_PERSONAS[seed % 3] }, { name: 'Inv0', bot: true, persona: E.INV_PERSONAS[seed % 4] }, { name: 'Inv1', bot: true, persona: E.INV_PERSONAS[(seed + 1) % 4] }], options: { hand: true, supply: true, turnLimit: 10 } }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
