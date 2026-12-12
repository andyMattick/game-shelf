/* ---------------------------------------------------------------------------
 * shelf.js: Castle Siege on Andy's Game Shelf (game-shelf/GAME-CONTRACT.md). Loads after the game files and before
 * the boot script, so it wraps CastleSiege2's methods the same way the game's own polish layers do (nothing in the
 * game files is edited). Talks to the kit only through window.GameSave (save.js).
 *   - no online play: GameSave.whoMoves says nobody is ever waited on
 *   - the game keeps its own save (localStorage "castleSiege.save": coins, upgrades, campaign, designs and the battle
 *     in progress, autosaved every 10 s). The shelf's Continue card (on the menu and the shelf's front page) only
 *     holds a label for that battle (arcade:save:cs), so storage is not doubled
 *   - the Continue card replaces the menu's own "Resume battle" button; its ✕ throws the saved battle away
 *   - starting a new battle asks first when it would replace a saved one
 *   - leaving the tab saves and pauses the battle; coming back shows the kit's pause sheet (Resume / Save and quit)
 *   - ?resume=1 continues straight away; a finished campaign or 2-player battle posts an arcade:result
 *   - on the shelf (/games/ in the path) the menu shows a plain link back to the shelf
 *   - the menu (the game's title screen) credits its maker, Justin Mattick
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const GS = root.GameSave, doc = root.document;
  if (!GS || !root.CastleSiege2 || !doc) return;
  const GP = root.CastleSiege2.prototype;
  const onShelf = /\/games\//.test((root.location && root.location.pathname) || '');
  const data = () => (typeof S !== 'undefined' && S && S.cs2) || {};
  const store = () => { try { if (typeof save === 'function') save(); } catch (e) { /* storage blocked */ } };
  const fmt = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');

  GS.whoMoves = () => []; // one device, no online rooms: nobody to alert

  // ---- the Continue card's words for the game's saved battle
  function label(r) {
    const st = r.snap.st, who = r.kind === 'pnp' ? '2 players' : r.kind === 'sandbox' ? 'Sandbox' : r.me === 'atk' ? 'Attacking' : 'Defending';
    return { label: st.cs.name, detail: who + ' · ' + fmt(st.t) + ' played' };
  }
  const saved = () => { const r = data().resume; return r && r.snap && r.snap.st && r.snap.st.v === 2 ? r : null; };
  function syncMarker() { const r = saved(); if (r) GS.saveLocal({ slot: 'resume' }, label(r)); else if (GS.loadLocal()) GS.clearLocal(); }

  // every autosave of a battle (every 10 s, Menu, leaving) refreshes the marker
  const saveResume = GP.saveResume;
  GP.saveResume = function () { const out = saveResume.apply(this, arguments); try { if (this.kind !== 'tut') syncMarker(); } catch (e) { /* the card is a nicety */ } return out; };

  // ---- a battle is real time: also save it every 10 s of the wall clock while it is on screen (save.js autosave). The
  // game's own 10 s beat counts game time, which runs slow when a phone draws few frames; this one doesn't. saveResume
  // writes the game's own save and refreshes the card, so there is nothing more for the kit to save (null)
  GS.autosave(() => {
    const g = typeof activeGame !== 'undefined' ? activeGame : null;
    if (g && g.ph === 'battle' && g.sim && g.kind !== 'tut' && !g.paused) { try { g.saveResume(); } catch (e) { /* storage blocked */ } }
    return null;
  }, null, 10000);

  // ---- starting a new battle over a saved one asks first
  const startBattle = GP.startBattle;
  GP.startBattle = function (o) {
    const r = saved();
    if (r && !root.confirm('Start a new battle? Your saved battle at ' + r.snap.st.cs.name + ' will be lost.')) return this.menu();
    if (r) { data().resume = null; store(); GS.clearLocal(); }
    return startBattle.apply(this, arguments);
  };

  // ---- menu: the Continue card, the link back to the shelf, ?resume=1
  (function css() {
    const st = doc.createElement('style');
    st.textContent = '#csShelfCont .gs-cont{margin:6px 0;background:#2a1f17;border:2px solid #d9a441}#csShelfCont .btn{min-height:44px;min-width:44px}' +
      '#csShelfCont .btn.go{background:#2fae5a;border-color:#2fae5a;color:#fff}.cs-shelf-back{display:inline-flex;align-items:center;min-height:44px;margin-top:8px;color:#ffe08a;font-weight:700}';
    doc.head.appendChild(st);
  })();
  let resumeAsked = GS.wantsResume();
  const menu = GP.menu;
  GP.menu = function () {
    const out = menu.apply(this, arguments);
    try {
      const ctl = doc.getElementById('qgCtl'); if (!ctl || this.ph !== 'menu') return out;
      syncMarker(); GS.flush();
      const own = doc.getElementById('csRes'), head = ctl.querySelector('.phase');
      // Castle Siege is Justin Mattick's game (Andy, Dec 10 2026): the menu is its title screen, so the credit goes here
      if (head && !doc.getElementById('csBy')) { const by = doc.createElement('p'); by.id = 'csBy'; by.className = 'cs2hint'; by.style.cssText = 'margin:0 0 4px;opacity:.85'; by.textContent = 'A game by Justin Mattick'; head.after(by); }
      const slot = doc.createElement('div'); slot.id = 'csShelfCont';
      const after = doc.getElementById('csBy') || head;
      if (after && after.nextSibling) ctl.insertBefore(slot, after.nextSibling); else ctl.insertBefore(slot, ctl.firstChild);
      const card = GS.mountContinue(slot, { local: () => this.resume() });
      const box = doc.getElementById('gsContinue');
      if (own && box && !box.hidden) own.closest('.cs2row').hidden = true; // one Continue, not two
      // the card's ✕ throws the saved battle away (after the kit's own "Throw away this saved game?")
      if (box) box.addEventListener('click', () => setTimeout(() => { if (!GS.loadLocal() && saved()) { data().resume = null; store(); this.menu(); } }, 0));
      if (onShelf) { const a = doc.createElement('a'); a.href = '../../index.html'; a.className = 'cs-shelf-back'; a.textContent = '← Back to the Game Shelf'; ctl.appendChild(a); }
      if (card) card.render();
      if (resumeAsked) { resumeAsked = false; if (saved()) setTimeout(() => { if (this.ph === 'menu') this.resume(); }, 0); }
    } catch (e) { console.warn('shelf menu', e); }
    return out;
  };

  // ---- results for the score pad (campaign and 2-player battles; not the sandbox or the tutorials)
  function profile() { try { return JSON.parse(root.localStorage.getItem('arcade:profile') || 'null') || {}; } catch (e) { return {}; } }
  function cid() { try { return root.localStorage.getItem('arcade:cid') || ''; } catch (e) { return ''; } }
  const result = GP.result;
  GP.result = function (f) {
    const out = result.apply(this, arguments);
    try {
      GS.clearLocal();
      const st = this.sim && this.sim.st; if (!st || !f || (this.kind !== 'camp' && this.kind !== 'pnp')) return out;
      const atkWon = f.w === 'atk', k = st.stats.kills, me = this.me;
      const side = (s, person, bot) => ({ name: person, cid: bot ? '' : cid(), bot, local: !bot, place: (s === 'atk') === atkWon ? 1 : 2, won: (s === 'atk') === atkWon, score: k[s] });
      const players = this.kind === 'camp'
        ? [side(me, profile().name || 'You', false), side(me === 'atk' ? 'def' : 'atk', me === 'atk' ? st.cs.name + ' defenders' : 'The attackers', true)]
        : [side('atk', 'Attackers', false), side('def', 'Defenders', false)];
      const detail = { type: 'arcade:result', v: 1, game: 'castle-siege', matchId: 'local-' + st.castle + '-' + String(st.sessionId).slice(2, 12),
        mode: this.kind === 'camp' ? 'bots' : 'pass', rounds: Math.max(1, Math.round(st.t / 60)), players };
      try { if (root.parent && root.parent !== root) root.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
      try { root.dispatchEvent(new root.CustomEvent('arcade:result', { detail })); } catch (e) { /* old browser */ }
    } catch (e) { console.warn('shelf result', e); }
    return out;
  };

  // ---- a phone held upright: a friendly hint to turn it sideways (the game still plays in portrait). It sits above
  // the page, not over it, so it never covers a button; "Got it" hides it for good, and CSS hides it in landscape
  (function rotateHint() {
    const KEY = 'castleSiege.rotateHint';
    try { if (root.localStorage.getItem(KEY) === 'off') return; } catch (e) { /* storage blocked: show it */ }
    const st = doc.createElement('style');
    st.textContent = '#csRotate{display:none}' +
      '@media (orientation:portrait) and (max-width:600px) and (pointer:coarse){#csRotate{display:flex;align-items:center;gap:10px;margin:0 0 8px;' +
      'padding:6px 6px 6px 12px;background:#2a1f17;border:2px solid #d9a441;border-radius:10px;color:#f3ecdf;font:500 14px/1.3 Lexend,system-ui,sans-serif}}' +
      '#csRotate svg{flex:none;color:#ffe08a}#csRotate p{margin:0;flex:1}#csRotate b{color:#ffe08a}' +
      '#csRotate button{flex:none;min-height:44px;min-width:44px;padding:0 14px;border-radius:8px;border:2px solid #d9a441;background:#d9a441;color:#140f0c;font-weight:700}';
    doc.head.appendChild(st);
    const box = doc.createElement('div'); box.id = 'csRotate'; box.setAttribute('role', 'note');
    box.innerHTML = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect x="10" y="3" width="12" height="20" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<rect x="4" y="18" width="22" height="11" rx="2.5" fill="currentColor" opacity=".35"/><path d="M26 8a8 8 0 0 1 2 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M29.5 12.5l-1.6 2.9-2.7-1.9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<p><b>Tip:</b> turn your phone sideways for the best view of the battle.</p><button type="button">Got it</button>';
    box.querySelector('button').onclick = () => { box.remove(); try { root.localStorage.setItem(KEY, 'off'); } catch (e) { /* storage blocked */ } };
    const put = () => { const panel = doc.getElementById('panel'), pin = doc.getElementById('pin'); if (panel && pin) panel.insertBefore(box, pin); };
    if (doc.getElementById('panel')) put(); else doc.addEventListener('DOMContentLoaded', put);
  })();

  // ---- leaving the tab saves and pauses a battle; coming back shows the pause sheet
  let held = false;
  doc.addEventListener('visibilitychange', () => {
    const g = typeof activeGame !== 'undefined' ? activeGame : null;
    if (!g || g.ph !== 'battle' || !g.sim || g.kind === 'tut') return;
    if (doc.hidden) { try { g.saveResume(); GS.flush(); } catch (e) { /* storage blocked */ } if (!g.paused) { g.paused = true; held = true; } return; }
    if (!held || GS.isPausedOpen()) return;
    held = false;
    GS.pauseSheet({
      title: 'Paused', text: 'Your battle at ' + g.sim.st.cs.name + ' waited for you (' + fmt(g.sim.st.t) + ' played).',
      resume: () => { g.paused = false; if (g.panel) g.panel(); },
      quit: () => { g.paused = false; g.toMenu(); },
      quitLabel: 'Save and quit'
    });
  });
  root.addEventListener('pagehide', () => { const g = typeof activeGame !== 'undefined' ? activeGame : null; try { if (g && g.ph === 'battle') g.saveResume(); GS.flush(); } catch (e) { /* storage blocked */ } });
})(window);
