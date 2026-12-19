/* @load data.js cn-core.js cn-angel.js cn-worms.js cn-overbuild.js cn-actions.js cn-narrative.js cn-view.js cn-bots.js cn-colony.js cn-colony-bots.js */
// CryoNation's engine API: the one surface a Unity, Godot or C# port talks to (pipeline/UNITY.md, HANDOFF-STEAM.md).
// Since Dec 19, 2026 the game is the Colony (cn-colony.js): four factions on a frozen planet, with the Dec 18 stack
// simulation running underneath as st.world. State and actions are plain JSON; every input goes through apply.
// The stack-only slice is still reachable as GAME_API.stack (and stack.html).
(function (G) {
  const CN = G.CN, C = CN.colony;
  G.GAME_API = {
    id: 'cryonation', engine: 'CN', hidden: true,
    newGame: (seed, opts) => C.newGame(seed, opts),
    actor: st => (st.step && st.step.who) || null,
    botAction: (st, seat) => C.botAction(st, seat),
    apply: (st, seat, a) => C.apply(st, seat, a),
    isOver: st => !!st.over,
    result: st => C.result(st),
    view: (st, seat) => C.view(st, seat),
    choices: st => C.choices(st),
    can: (st, seat, a) => a && a.type === 'send' ? C.canSend(st, seat, a) : { ok: C.choices(st).some(c => JSON.stringify(c) === JSON.stringify(a)), why: [] },
    content: () => G.CN_DATA,
    stack: {
      newGame: (seed, opts) => CN.newGame(seed, opts), apply: (st, seat, a) => CN.apply(st, seat, a), botAction: (st, seat) => CN.botAction(st, seat),
      view: (st, seat) => CN.view(st, seat), can: (st, a) => CN.can(st, a), angelLog: st => CN.angel.exportLog(st)
    }
  };
})(globalThis);
