/* Neoterica on the Game Shelf (game-shelf/GAME-CONTRACT.md). Loads last; talks to the game through Game, Store, Menu
 * and to the shared kit through window.GameSave (save.js). Works the same when the game is opened on its own.
 *  - one player on one device: GameSave.whoMoves says nobody is ever waited on
 *  - every autosave also refreshes the shelf's Continue card (the save itself stays in the game's own slots)
 *  - the game's own Continue is used (the kit's card is not mounted); ?resume=1 continues straight away
 *  - ⏸ pauses (3D stops, game saved) with the kit's pause sheet: Resume or Save and quit; leaving the tab pauses too
 *  - when a game ends, one arcade:result is posted to the parent window and fired as a window event
 *  - the player's shelf name (arcade:profile) names the first profile, and renaming that profile writes it back */
(function (root) {
  'use strict';
  var GS = root.GameSave, doc = root.document;
  var onShelf = /\/games\//.test(root.location.pathname || '');
  root.SHELF = { onShelf: onShelf };
  if (GS) { GS.whoMoves = function () { return []; }; GS.warn = false; /* the game shows its own storage warning */ }
  /* the Continue card on the shelf: refreshed on every autosave, cleared when the game ends */
  var label = function (G) { var m = Store.meta(G); return { label: 'Neoterica · ' + m.hab, detail: 'Generation ' + m.cycle + (G.kind === 'tank' ? ' · ' + m.pop + ' Neoterics' : ' · ' + U.money(m.cash) + ' · ' + m.pop + ' Neoterics') }; };
  var auto0 = Store.autosave;
  Store.autosave = function (G) {
    var ok = auto0(G);
    try { if (GS && G) { if (G.over) GS.clearLocal(); else GS.saveLocal({ profile: Store.cur().id }, label(G)); } } catch (e) { /* the card is a nicety */ }
    return ok;
  };
  /* one result per finished game */
  var fin0 = Game.finish;
  Game.finish = function () {
    var r = fin0.apply(this, arguments), G = Game.G;
    try { if (G && G.over && !G.over.reported) { G.over.reported = true; report(G); Store.autosave(G); } } catch (e) { /* never break the end screen */ }
    return r;
  };
  function cid() { try { var c = localStorage.getItem('arcade:cid'); if (c) return c.replace(/^"|"$/g, ''); } catch (e) { } return 'local'; }
  function report(G) {
    var lg = G.over.legacy || Endings.legacy(G), p = Store.cur();
    var detail = { type: 'arcade:result', v: 1, game: 'neoterica', matchId: 'local-' + (G.seed0 != null ? G.seed0 : Date.now()), mode: 'bots', rounds: G.cycle - 1,
      players: [{ name: p.name, cid: cid(), bot: false, local: true, place: 1, won: !!G.over.win, score: lg.score }] };
    try { if (root.parent && root.parent !== root) root.parent.postMessage(detail, '*'); } catch (e) { }
    try { root.dispatchEvent(new CustomEvent('arcade:result', { detail: detail })); } catch (e) { }
    root.SHELF.last = detail;
  }
  /* pause */
  var sheet = null;
  function pause(why) {
    if (!Game.G || Game.G.over || sheet) return;
    Store.autosave(Game.G); World.paused = true;
    var done = function () { sheet = null; World.paused = false; };
    if (GS && GS.pauseSheet) sheet = GS.pauseSheet({ title: 'Paused', text: (why || 'Your tank is saved.') + ' Nothing happens in the tank while you are away.', resume: function () { done(); }, quit: function () { done(); Store.autosave(Game.G); Game.leave(); Menu.main(); }, quitLabel: 'Save and quit' });
    else { var b = UI.modal('<h2>⏸ Paused</h2><p>Your tank is saved.</p><div class="btns"><button class="btn" id="ps-q">Save and quit</button><button class="btn primary" id="ps-r">Resume</button></div>', 'small'); sheet = { close: function () { b._close(); } }; b.querySelector('#ps-r').onclick = function () { b._close(); done(); }; b.querySelector('#ps-q').onclick = function () { b._close(); done(); Game.leave(); Menu.main(); }; }
  }
  root.SHELF.pause = pause;
  var pb = doc.getElementById('btn-pause'); if (pb) pb.onclick = function () { SFX.click(); pause(); };
  var away = false;
  doc.addEventListener('visibilitychange', function () { if (!Game.G || Game.G.over) return; if (doc.hidden) { away = true; Store.autosave(Game.G); World.paused = true; return; } if (away) { away = false; pause('Welcome back.'); } });
  /* ?resume=1 continues the saved game straight away */
  var resume = function () { if (/[?&]resume=1/.test(root.location.search || '')) { var a = Store.loadAuto(); if (a && !a.over) { Menu.hide(); Game.start(a); } } };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { setTimeout(resume, 0); }); else setTimeout(resume, 0);
})(window);
