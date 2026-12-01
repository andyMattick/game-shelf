/* Loaded by each game in games/<id>/. When a game is opened on its own (an invite link, say) instead of inside the
 * shelf, this saves its result to the score pad. Inside the shelf, the shelf saves it, so this does nothing. */
(function () {
  'use strict';
  if (window.parent !== window) return;
  var s = document.createElement('script');
  s.src = '../../leaderboard.js';
  s.onload = function () {
    window.addEventListener('arcade:result', function (e) { if (window.ArcadeBoard) window.ArcadeBoard.record(e.detail); });
  };
  document.head.appendChild(s);
})();
