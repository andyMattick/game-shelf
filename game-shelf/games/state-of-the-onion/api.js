/* @load engine.js bots.js */
/* The standard engine API (pipeline/UNITY.md): the same rules a Unity port, the tests and the pipeline checks run. */
globalThis.GAME_API = {
  id: 'state-of-the-onion',
  engine: 'ONION',
  hidden: true, // each candidate's hand, and their face-down plays until everyone has locked in
  newGame(seed) { return globalThis.ONION.newGame({ seed }); },
  actor(st) { return globalThis.ONION.actor(st); },
  botAction(st, pid) { return globalThis.ONION_BOTS.botAction(st, pid); },
  apply(st, pid, a) { return globalThis.ONION.apply(st, pid, a); },
  isOver(st) { return globalThis.ONION.isOver(st); },
  result(st) { return st.results; },
  view(st, pid) { return globalThis.ONION.view(st, pid); }
};
