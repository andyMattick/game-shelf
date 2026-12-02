/* @load content.js engine.js deck.js scene.js bots.js */
// A solo run: one player (the gang) against the bot Marshal; the autoplayer (OTBots.botAct, a test tool) stands in for
// the player. The run is real-time-with-pause in ticks, so actions include 'step'. OT.apply changes the state in place.
//
// Unity note (found by the unity check, Dec 1, 2026): in the heist and chase scenes, orders do NOT go through OT.apply:
// the UI and the autoplayer call OTScene.order(st, o) directly, and the autoplayer also draws from the run's generator.
// So an OT.apply log alone can't replay a run. This shim makes one action of both: it runs the autoplayer on a copy,
// records every OTScene.order it gives, and returns { t: 'turn', orders: [...], then: <action> }; apply gives the
// orders, then applies the action. The game's own api.js should do the same (or OT.apply should accept scene orders).
(function (G) {
  const E = G.OT, B = G.OTBots, Sc = G.OTScene;
  const clone = x => JSON.parse(JSON.stringify(x));
  G.GAME_API = {
    id: 'outlaw-trail', engine: 'OT', hidden: true,
    newGame: seed => E.newRun({ seed, gang: ['quiet', 'hard', 'charm', 'random'][seed % 4], style: 'smart' }),
    actor: st => 0,
    botAction: (st, pid) => {
      const c = clone(st), orders = [], real = Sc.order;
      Sc.order = function (s, o, internal) { if (s === c && !internal) orders.push(clone(o)); return real.apply(this, arguments); };
      let a; try { a = B.botAct(c, 'smart'); } finally { Sc.order = real; }
      return { t: 'turn', orders, then: a == null ? null : a };
    },
    apply: (st, pid, a) => {
      if (a && a.t === 'turn') { for (const o of a.orders) Sc.order(st, o); if (a.then) E.apply(st, a.then); return st; }
      E.apply(st, a); return st;
    },
    isOver: st => st.phase === 'over',
    result: st => ({ won: st.won, cash: st.cash })
  };
})(globalThis);
