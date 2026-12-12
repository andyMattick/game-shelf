/* ---------------------------------------------------------------------------
 * shelf.js: Pinwheel on Andy's Game Shelf (game-shelf/GAME-CONTRACT.md). Loads last, after ui.js.
 * Talks to the game only through window.__pinwheel and to the kit through window.GameSave (save.js).
 *   - single-player: there is no online play, so GameSave.whoMoves says nobody is ever waited on
 *   - the shelf's "Continue" card (title screen and the shelf's front page) points at the game's own autosave
 *     (the save itself stays in pinwheel_save_v1; the card holds only a label, so storage is not doubled)
 *   - leaving the tab pauses the game; coming back shows the kit's pause sheet (Resume / Save and quit)
 *   - ?resume=1 continues straight away; a finished campaign map posts an arcade:result for the score pad
 *   - on the shelf (/games/ in the path) the title shows a plain link back to the shelf and Quit goes there
 * Storage keys: the game's own keys all start with pinwheel_ (saves, settings, campaign, progress), the kit's
 * marker is arcade:save:pw (with the kit's backups of that marker, arcade:savebak:pw:0..2). Nothing else is written. The Electron/Steam build loads this too; with no shelf around it
 * only adds the pause sheet and the Continue card.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const GS = root.GameSave, doc = root.document;
  if (!GS || !doc || !doc.getElementById) return;
  // the game shows its own "✓ Saved" (Settings can hide it) and its own warning when it can't save, so the kit's stay off
  GS.tick = false; GS.warn = false;
  const P = () => root.__pinwheel;
  const onShelf = /\/games\//.test((root.location && root.location.pathname) || '');
  const money = (n) => (n < 0 ? '-$' : '$') + String(Math.abs(Math.floor(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  GS.whoMoves = () => []; // one player, no online rooms: nobody to alert

  // ---- what the Continue card says about the autosave
  function label(s) {
    const sc = s.scenario && root.Sim && root.Sim.SCENARIOS[s.scenario];
    return { label: s.run && s.run.name ? s.run.name : sc ? sc.name : 'Your fun center', detail: 'Day ' + s.day + ' · ' + money(s.cash) + ' · ' + s.stars + '/5 stars' };
  }
  const mark = () => { try { const p = P(); if (p && p.sim && !p.sim.bankrupt) { GS.saveLocal({ slot: 'auto' }, label(p.sim)); GS.flush(); } } catch (e) { /* the card is a nicety */ } }; // written at once: the page may be going away
  // Every autosave (end of day, Save, Save & Main Menu) also refreshes the shelf's Continue marker.
  const Plat = root.Platform;
  if (Plat && Plat.saveGame && !Plat.__shelf) {
    const orig = Plat.saveGame.bind(Plat); Plat.__shelf = true;
    Plat.saveGame = async function (json, slot) {
      const ok = await orig(json, slot);
      if (ok) mark();
      return ok;
    };
    // the autosave (Dec 11 2026) is synchronous, and so is its marker
    if (Plat.autosave) { const auto = Plat.autosave.bind(Plat); Plat.autosave = function (json) { const r = auto(json); if (r && r.ok) mark(); return r; }; }
  }

  // ---- title screen: the kit's Continue card stays mounted (the shelf contract), but the game's own big button is the
  // one Continue (Dec 11 2026: "Continue: <map> · Day N · saved 2 min ago", first in the menu, from the autosave and its
  // backups). The card shows only if the game's button has nothing to show and the shelf still has a marker.
  const menu = doc.querySelector && doc.querySelector('#title .tmenu');
  let card = null;
  function syncContinue() {
    if (!card) return; card.render();
    const box = doc.getElementById('gsContinue'), btn = doc.getElementById('t-continue');
    if (btn && box && !btn.classList.contains('hidden') && btn.style.display !== 'none') box.hidden = true;
  }
  root.__pinwheelShelfSync = syncContinue;
  if (menu) {
    card = GS.mountContinue(menu, { local: () => { const p = P(); if (p && p.startContinue) p.startContinue('auto'); } });
    syncContinue();
    // the kit's ✕ clears only the marker; keep the button in step
    menu.addEventListener('click', () => setTimeout(syncContinue, 0));
  }

  // ---- back to the shelf
  if (onShelf) {
    const fine = doc.querySelector('#title .fine');
    if (fine) { const a = doc.createElement('a'); a.href = '../../index.html'; a.className = 'shelf-back'; a.textContent = '← Back to the Game Shelf'; fine.parentNode.insertBefore(a, fine); }
    const q = doc.getElementById('t-quit'); if (q) { q.textContent = 'Shelf'; q.title = 'Back to the Game Shelf'; q.onclick = () => { root.location.href = '../../index.html'; }; }
  }

  // ---- autosave whenever you leave (tab hidden, app switched, page closed) and every minute of play, so a phone that
  // drops the page never loses more than a minute (Andy, Dec 7 2026: "I left the game and when I came back, I couldn't continue").
  // Dec 11 2026: the game's own synchronous autosave does the writing (with its backups); this adds the minute beat.
  let lastQuick = 0;
  function quickSave(force) {
    const p = P(); if (!p || p.mode !== 'play' || !p.sim || p.sim.bankrupt) return;
    const now = Date.now(); if (!force && now - lastQuick < 60000) return; lastQuick = now;
    try { if (p.autosaveNow) p.autosaveNow(force ? 'leave' : 'minute'); else Plat.saveGame(root.Sim.serialize(p.sim), 'auto').catch(() => {}); } catch (e) { /* storage blocked */ }
  }
  root.addEventListener('pagehide', () => quickSave(true));
  root.setInterval(() => { if (!doc.hidden) quickSave(false); }, 15000);

  // ---- leaving the tab pauses; coming back shows the pause sheet
  let wasSpeed = 0, hiddenAt = 0;
  doc.addEventListener('visibilitychange', () => {
    const p = P(); if (!p || p.mode !== 'play') return;
    if (doc.hidden) { quickSave(true); if (p.speed > 0 && !p.modalOpen) { wasSpeed = p.speed; hiddenAt = Date.now(); p.setSpeed(0); } return; }
    if (!hiddenAt || GS.isPausedOpen()) return;
    hiddenAt = 0; syncContinue();
    GS.pauseSheet({
      title: 'Paused', text: 'Your fun center waited for you. Day ' + p.sim.day + ', ' + money(p.sim.cash) + ' in the till.',
      resume: () => { const q = P(); if (q && q.mode === 'play') q.setSpeed(wasSpeed || 1); },
      quit: async () => { const q = P(); if (!q || !q.sim) return; if (q.autosaveNow) q.autosaveNow('quit'); else await Plat.saveGame(root.Sim.serialize(q.sim), 'auto'); q.toTitle(); syncContinue(); },
      quitLabel: 'Save and quit'
    });
  });

  // ---- results for the score pad: a campaign map won or lost, or bankruptcy
  let posted = '';
  function profile() { try { return JSON.parse(root.localStorage.getItem('arcade:profile') || 'null') || {}; } catch (e) { return {}; } }
  function cid() { try { return root.localStorage.getItem('arcade:cid') || ''; } catch (e) { return ''; } }
  function checkEnd() {
    const p = P(), s = p && p.sim; if (!s || p.mode !== 'play') return;
    const over = s.scDone ? 'win' : s.scFailed ? 'fail' : s.bankrupt ? 'bankrupt' : ''; if (!over) return;
    const key = s.seed + ':' + (s.scenario || 'free') + ':' + over; if (posted === key) return; posted = key;
    const detail = { type: 'arcade:result', v: 1, game: 'pinwheel', matchId: 'local-' + (s.scenario || 'free') + '-' + s.seed, mode: 'bots', rounds: s.day,
      players: [{ name: profile().name || 'You', cid: cid(), bot: false, local: true, place: 1, won: over === 'win', score: Math.max(0, Math.floor(s.cash)) }] };
    try { if (root.parent && root.parent !== root) root.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    try { root.dispatchEvent(new root.CustomEvent('arcade:result', { detail })); } catch (e) { /* old browser */ }
    if (over !== 'win') GS.clearLocal(); // a lost map or a bankrupt center is not something to continue
  }
  root.setInterval && root.setInterval(checkEnd, 1000);

  // ---- ?resume=1 (the shelf's Continue buttons)
  if (GS.wantsResume() && GS.loadLocal()) root.setTimeout(() => { const p = P(); if (p && p.startContinue) p.startContinue('auto'); }, 300);
})(typeof window !== 'undefined' ? window : globalThis);
