/* @load data.js cn-core.js cn-angel.js cn-worms.js cn-overbuild.js cn-actions.js cn-narrative.js cn-view.js cn-bots.js */
// CryoNation's engine API: the one surface a Unity, Godot or C# port talks to (pipeline/UNITY.md, HANDOFF-STEAM.md).
// State and actions are plain JSON. Time is an action ({ type: 'tick' }), so every input goes through apply.
(function (G) {
  const CN = G.CN;
  G.GAME_API = {
    id: 'cryonation', engine: 'CN', hidden: true,
    newGame: (seed, opts) => CN.newGame(seed, opts),
    actor: st => (st.player || 'world'),
    botAction: (st, seat) => CN.botAction(st, seat),
    apply: (st, seat, a) => CN.apply(st, seat, a),
    isOver: st => !!st.over,
    result: st => ({ cycles: st.t, stats: st.stats, sovereigns: st.stats.sovereigns, derived: st.stats.derived }),
    view: (st, seat) => CN.view(st, seat),
    can: (st, a) => CN.can(st, a),
    angelLog: st => CN.angel.exportLog(st),
    content: () => G.CN_DATA
  };
})(globalThis);
