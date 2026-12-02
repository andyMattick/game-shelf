/* @load engine.js bots.js */
(function (G) {
  const E = G.BL, B = G.BLBots, dp = Object.keys(E.DEF_PERSONAS), hp = Object.keys(E.HIVE_PERSONAS);
  G.GAME_API = {
    id: 'breach-line', engine: 'BL', hidden: true,
    newGame: seed => E.newGame({ seed, diff: 'normal', players: [
      { name: 'D0', side: 'def', bot: true, persona: dp[seed % dp.length] }, { name: 'D1', side: 'def', bot: true, persona: dp[(seed + 1) % dp.length] },
      { name: 'Hive', side: 'hive', bot: true, persona: hp[seed % hp.length] }] }),
    actor: st => E.actor(st),
    botAction: (st, pid) => B.botAction(st, pid),
    apply: (st, pid, a) => E.apply(st, pid, a),
    isOver: st => st.phase !== 'play',
    result: st => ({ winner: st.winner })
  };
})(globalThis);
