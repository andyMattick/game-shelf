/* @load data.js engine.js bots.js secrets.js ruins.js */
// CryoNation (next): the engine's one surface for a port or a test. State and actions are plain JSON.
(function (G) {
  const CX = G.CX;
  G.GAME_API = {
    id: 'cryonation-next', engine: 'CX', hidden: true,
    newGame: (seed, opts) => CX.newGame(seed, opts),
    actor: st => (st.step && st.step.who) || null,
    botAction: (st, seat) => CX.botAction(st, seat),
    apply: (st, seat, a) => CX.apply(st, seat, a),
    isOver: st => !!st.over,
    choices: st => CX.choices(st),
    content: () => G.CX_DATA
  };
})(globalThis);
