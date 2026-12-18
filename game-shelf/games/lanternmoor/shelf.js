/* Lanternmoor on Andy's Game Shelf (game-shelf/GAME-CONTRACT.md). Loads after the game, talks to it through window.G
 * and to the kit through window.GameSave (save.js).
 *  - played on one device: GameSave.whoMoves says nobody is ever waited on
 *  - every save (bed, Pause > Save, autosave after quests, and every 10 s while playing) also refreshes the shelf's Continue card; the save itself stays
 *    in the game's own slots (lanternmoor.save2), the card only holds which slot and a label
 *  - leaving the tab pauses the game and saves; coming back shows the kit's pause sheet (Resume / Save and quit)
 *  - ?resume=1 continues straight away; the last Grand Quest, or the last life lost, posts an arcade:result
 *  - on the shelf (/games/ in the path) the title shows a plain link back to the shelf */
(function (root) {
  'use strict';
  const GS = root.GameSave, G = root.G, doc = root.document;
  if (!GS || !G || !doc) return;
  const D = G.D, onShelf = /\/games\//.test(root.location.pathname || '');
  GS.whoMoves = () => [];
  const fmt = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const label = S => ({ label: 'Lanternmoor · ' + D.CITIES[S.city].n, detail: fmt(S.pts[S.city]) + ' gold · ' + S.cleared.length + '/5 realms freed · ' + S.done + (S.done === 1 ? ' quest' : ' quests') });
  /* every save refreshes the Continue card */
  const save0 = G.save;
  G.save = q => { const ok = save0(q); try { if (ok && G.S) GS.saveLocal({ slot: G.slot || 0 }, label(G.S)); } catch (e) { /* the card is a nicety */ } return ok; };
  /* title screen: the kit's Continue card */
  let card = null;
  const resume = sv => { const k = sv && sv.payload && sv.payload.slot; if (k != null) G.slot = k; G.ui.close && G.ui.isOpen() && G.ui.close(); const b = doc.getElementById('tC'); if (b) b.click(); };
  const mount = () => { const m = doc.getElementById('tMenu'); if (!m) return; card = GS.mountContinue(m.parentNode, { local: resume }); if (card) card.render(); };
  /* riding around is real time: save every 10 s while playing, and the moment the page hides (save.js autosave).
   * It writes the game's own slot (the same save as the bed or Pause > Save), so Continue picks up within ~10 s.
   * The Auto-save setting still turns it off. */
  GS.autosave(() => {
    if (G.mode !== 'play' || !G.S || !G.set || !G.set.autosave) return null;
    return save0(true) ? { slot: G.slot || 0 } : null;
  }, () => label(G.S), 10000);
  const title0 = G.ui.title; G.ui.title = () => { title0(); mount(); backLink(); };
  function backLink() { if (!onShelf || doc.getElementById('shelfBack')) return; const t = doc.querySelector('#title .credit'); if (!t) return; const a = doc.createElement('a'); a.id = 'shelfBack'; a.href = '../../index.html'; a.textContent = '← Back to the Game Shelf'; a.style.cssText = 'display:block;text-align:center;margin-top:10px;color:#f0c040;font-weight:800'; t.parentNode.insertBefore(a, t.nextSibling); }
  if (G.mode === 'title') { mount(); backLink(); }
  /* leaving the tab: save and pause; coming back: the pause sheet */
  let away = false;
  doc.addEventListener('visibilitychange', () => {
    if (G.mode !== 'play') return;
    if (doc.hidden) { away = true; try { G.save(true); } catch (e) { /* storage blocked */ } G.paused = true; return; }
    if (!away || GS.isPausedOpen && GS.isPausedOpen()) return; away = false;
    if (G.ui.isOpen()) return;
    GS.pauseSheet({ title: 'Paused', text: 'Your game was saved when you left.', resume: () => { G.paused = false; }, quit: () => { G.paused = false; G.ui.title(); }, quitLabel: 'Save and quit' });
  });
  root.addEventListener('pagehide', () => { if (G.mode === 'play') try { G.save(true); } catch (e) { /* ignore */ } });
  /* ?resume=1 */
  if (/[?&]resume=1/.test(root.location.search || '')) setTimeout(() => { const sv = GS.loadLocal(); if (sv) resume(sv); }, 300);
  /* results for the score pad: the campaign's end, or game over */
  const post = (won) => {
    const S = G.S, detail = { type: 'arcade:result', v: 1, game: 'lanternmoor', matchId: 'local-' + (S.started || 0), mode: 'bots', rounds: S.done,
      players: [{ name: (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'Hero', cid: localStorage.getItem('arcade:cid') || 'local', bot: false, local: true, place: 1, won: !!won, score: S.pts.reduce((a, b) => a + b, 0) }] };
    try { if (root.parent !== root) root.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    try { root.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch (e) { /* old browser */ }
  };
  const cm = G.completeMission;
  G.completeMission = () => { const m = G.mission, last = m && m.g === 'heist' && D.CITIES[G.S.city].id === 'snow' && (!G.S.goal || G.S.goal === 'lantern'); cm(); if (last) { post(true); setTimeout(() => G.ui.story && G.ui.story(D.HEISTS.snow.out + ' You have saved Lanternmoor. Keep riding: every realm still has jobs, races and leaps.'), 2600); } };
  G.postResult = post; /* lm-goals.js: the other goals post their own win */
  const go = G.gameOver; G.gameOver = () => { post(false); go(); };
  const ns = G.newSave; G.newSave = () => Object.assign(ns(), { started: Date.now() });
})(window);
