/* @load scenarios.js engine.js */
// One battle (the campaign is a chain of battles: SV.newCampaign / SV.afterBattle).
(function (G) {
  const E = G.SV;
  G.GAME_API = {
    id: 'spirit-76', engine: 'SV', hidden: true,
    newGame: seed => E.newGame({ seed, battle: seed % E.SCENARIOS.length, players: [{ name: 'Pat', bot: true, persona: E.PERSONA_KEYS[seed % 4] }, { name: 'Brit', bot: true, persona: E.PERSONA_KEYS[(seed + 1) % 4] }] }),
    actor: st => st.turn,
    botAction: (st, pid) => E.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
