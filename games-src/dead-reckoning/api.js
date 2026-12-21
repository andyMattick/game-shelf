/* @load src/data.js src/core.js src/loop.js src/threats.js src/crew.js src/deaths.js src/events.js src/goals.js src/settle.js src/map.js src/layers.js src/api.js src/bots.js */
// The standard engine API (pipeline/UNITY.md) for Dead Reckoning, at the top of the folder where the pipeline looks.
// It is a thin wrapper over the game's own src/api.js (DRAPI), which the page uses. Plain script: no window, document,
// require or timers. The page does not load this file.
//
// One player. The state is the game's own save: { v, setup, picks } (the run's setup, including its seed, and every
// choice made). The engine rebuilds the run from it, so a state replays exactly, and a JSON save carries on exactly.
// An action is { i }: the index of a choice on the scene now on screen.
//
// The test player (src/bots.js, style "careful") decides only from what a person sees: the scene (text, choices,
// odds, place cards with their fog), the supply bar and the band's health. Its own coin flips come from a hash of the
// screen, never from the game's dice (S.rng).
(function (g) {
  const quiet = { render() {}, save() {}, onEnd() {} };
  let inEngine = null;                       // the state the engine holds now, as JSON text
  function enter(st) {
    const k = JSON.stringify(st);
    if (k !== inEngine) { G.ui = quiet; DRAPI.load(st); inEngine = k; }
  }
  function out() { const st = JSON.parse(DRAPI.save()); inEngine = JSON.stringify(st); return st; }
  function screenRand(sc, n) {
    let h = 0x811c9dc5;
    const s = n + '|' + sc.head + '|' + sc.text + '|' + sc.choices.map(c => c.t).join('|');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    let x = h & 0x7fffffff;
    return () => { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  }
  g.GAME_API = {
    id: 'dead-reckoning', engine: 'DRAPI', hidden: true,
    newGame(seed, o) { G.ui = quiet; DRAPI.newGame({ seed: seed | 0, len: (o && o.len) || 'standard', name: 'Survivor' }); return out(); },
    actor: () => 0,
    botAction(st, pid, style) {
      enter(st);
      const sc = DRAPI.scene(); if (!sc) return null;
      const sup = DRAPI.supplies();
      sup.hurt = DRAPI.band().some(b => b.hp < (b.you ? 50 : 40));
      const c = botPick(style || 'careful', sc, sup, screenRand(sc, st.picks.length));
      return c ? { i: c.i } : null;
    },
    apply(st, pid, a) { enter(st); DRAPI.apply(a.i); return out(); },
    isOver(st) { enter(st); return DRAPI.isOver(); },
    result(st) { enter(st); return DRAPI.result(); },
    // what the player may see
    view(st) { enter(st); return { scene: DRAPI.scene(), supplies: DRAPI.supplies(), band: DRAPI.band() }; }
  };
})(globalThis);
