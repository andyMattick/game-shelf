/* Save, pause and come back: shared by every Game Shelf game.
 * Load after config.js and net.js, before ui.js.
 *
 * Games against bots and pass-and-play games: the game calls GameSave.saveLocal(payload, info) after every move
 * (payload is whatever the game needs to rebuild itself, usually { game: S.game, ... }), and GameSave.clearLocal()
 * when the game ends or the player quits for good. One saved game per game type.
 *
 * Online games: the room already lives on the server (rooms last a week after the last move). The game calls
 * GameSave.rememberRoom(code, info) when it enters a playing room and GameSave.forgetRoom(code) when the game
 * ends or the player leaves for good. Pausing an online game sets doc.paused = { by, at } with room.edit;
 * every screen in the room shows the pause sheet and nobody can move until someone presses Resume.
 *
 * GameSave.mountContinue(where, { local(save), room(code) }) puts a "Continue" card on the start screen.
 * GameSave.pauseSheet({ title, text, resume, quit, quitLabel }) shows the standard pause sheet; returns { close }.
 * The Game Shelf reads the same keys to show "Continue playing" on its front page:
 *   arcade:save:<prefix>   -> { payload, info: { label, detail }, at }
 *   arcade:rooms:<prefix>  -> [{ code, info: { label, detail }, at }]
 * Links: ?resume=1 continues the saved game straight away; ?room=CODE&join=1 rejoins a room (lobby.js).
 *
 * "Your turn" alerts: the game sets GameSave.whoMoves = doc => [cids of the people the game is waiting on]
 * (humans only; [] when nobody, e.g. between games). Every room write then stores doc.waitOn, which the shelf and
 * the server's turn-alert function read. A cleared save or a forgotten room is kept as a dated marker
 * ({ payload: null } / { gone: true }) so signing in on another device doesn't bring it back. */
(function (root) {
  'use strict';
  const PREFIX = () => (root.GAME_CONFIG && root.GAME_CONFIG.prefix) || root.GAME_PREFIX || 'game';
  const WEEK = 7 * 864e5;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60e3)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

  const allRooms = () => { const now = Date.now(); return (get('arcade:rooms:' + PREFIX(), []) || []).filter(r => r && r.code && now - r.at < WEEK); };
  let lastSaveAt = 0, pending = null, timer = null;
  function writeLocal() { timer = null; if (!pending) return; const ok = set('arcade:save:' + PREFIX(), pending); pending = null; lastSaveAt = Date.now(); if (!ok) console.warn('GameSave: could not save (storage full or blocked)'); synced(); }
  // signed in on the shelf: tell it to copy the change to the account (account.js)
  function synced() { try { const A = root.GameAccount || (root.parent !== root && root.parent.GameAccount); if (A && A.soon) A.soon(); } catch (e) { /* not on the shelf */ } }
  const GameSave = {
    /* one saved local game per game type; writes are batched so a fast bot game doesn't hammer storage */
    saveLocal(payload, info) {
      pending = { payload, info: info || {}, at: Date.now() };
      if (!timer) timer = setTimeout(writeLocal, Date.now() - lastSaveAt > 1500 ? 0 : 400);
    },
    flush() { if (timer) { clearTimeout(timer); writeLocal(); } },
    loadLocal() { const s = get('arcade:save:' + PREFIX(), null); return s && s.payload ? s : null; },
    clearLocal() { pending = null; if (timer) { clearTimeout(timer); timer = null; } if (get('arcade:save:' + PREFIX(), null)) { set('arcade:save:' + PREFIX(), { payload: null, at: Date.now() }); synced(); } },

    rooms() { return allRooms().filter(r => !r.gone); },
    rememberRoom(code, info) {
      const all = allRooms(), old = all.find(r => r.code === code);
      const entry = { code, info: info || {}, at: Date.now() };
      if (old && !old.gone && JSON.stringify(old.info) === JSON.stringify(entry.info) && entry.at - old.at < 60e3) return; // nothing new to keep
      set('arcade:rooms:' + PREFIX(), [entry].concat(all.filter(r => r.code !== code)).slice(0, 12)); synced();
    },
    forgetRoom(code) { const all = allRooms(); if (!all.some(r => r.code === code && !r.gone)) return; set('arcade:rooms:' + PREFIX(), all.map(r => (r.code === code ? { code, gone: true, at: Date.now() } : r))); synced(); },

    /* "Continue" card for the start screen. where: an element to put the card at the top of. */
    mountContinue(where, on) {
      if (!where) return null;
      injectCss();
      let box = document.getElementById('gsContinue');
      if (!box) { box = document.createElement('section'); box.id = 'gsContinue'; box.className = 'gs-cont'; box.setAttribute('aria-label', 'Continue a game'); where.insertBefore(box, where.firstChild); }
      const render = () => {
        const save = GameSave.loadLocal(), rooms = GameSave.rooms();
        box.hidden = !save && !rooms.length; box.innerHTML = '';
        if (box.hidden) return;
        box.innerHTML = '<b class="gs-h">Continue</b>';
        if (save) {
          const row = document.createElement('div'); row.className = 'gs-row';
          row.innerHTML = `<div class="gs-who"><b>${esc(save.info.label || 'Your saved game')}</b><small>${esc(save.info.detail ? save.info.detail + ' · ' : '')}saved ${ago(save.at)}</small></div>
            <button class="btn small go" type="button">Continue</button><button class="btn small ghost" type="button" aria-label="Throw away this saved game">✕</button>`;
          const [go, x] = row.querySelectorAll('button');
          go.onclick = () => on.local(save);
          x.onclick = () => { if (confirm('Throw away this saved game?')) { GameSave.clearLocal(); render(); } };
          box.appendChild(row);
        }
        for (const r of rooms) {
          const row = document.createElement('div'); row.className = 'gs-row';
          row.innerHTML = `<div class="gs-who"><b>${esc(r.info.label || 'Online game')} · ${esc(r.code)}</b><small>${esc(r.info.detail ? r.info.detail + ' · ' : '')}last played ${ago(r.at)}</small></div>
            <button class="btn small go" type="button">Rejoin</button><button class="btn small ghost" type="button" aria-label="Forget this room">✕</button>`;
          const [go, x] = row.querySelectorAll('button');
          go.onclick = () => on.room(r.code);
          x.onclick = () => { GameSave.forgetRoom(r.code); render(); };
          box.appendChild(row);
        }
      };
      render();
      return { render };
    },

    /* the pause sheet; resume/quit are callbacks (quit may be null) */
    pauseSheet(o) {
      injectCss();
      GameSave.closePause();
      const el = document.createElement('div'); el.className = 'gs-pause'; el.id = 'gsPause';
      el.innerHTML = `<div class="gs-sheet" role="dialog" aria-modal="true" aria-labelledby="gsPT"><div class="gs-icon" aria-hidden="true">⏸</div><h2 id="gsPT">${esc(o.title || 'Paused')}</h2><p>${esc(o.text || '')}</p>
        <div class="gs-btns">${o.resume ? '<button class="btn go" type="button" id="gsResume">Resume</button>' : ''}${o.quit ? `<button class="btn ghost" type="button" id="gsQuit">${esc(o.quitLabel || 'Save and quit')}</button>` : ''}</div></div>`;
      document.body.appendChild(el);
      const r = el.querySelector('#gsResume'), q = el.querySelector('#gsQuit');
      if (r) { r.onclick = () => { GameSave.closePause(); o.resume(); }; setTimeout(() => r.focus(), 30); }
      if (q) q.onclick = () => { GameSave.closePause(); o.quit(); };
      return { close: GameSave.closePause, el };
    },
    closePause() { const p = document.getElementById('gsPause'); if (p) p.remove(); },
    isPausedOpen() { return !!document.getElementById('gsPause'); },
    whoMoves: null,
    wantsResume() { try { return new URLSearchParams(location.search).get('resume') === '1'; } catch (e) { return false; } },
    ago
  };

  let cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    const css = document.createElement('style');
    css.textContent = `
.gs-cont{margin:0 0 14px;padding:12px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);text-align:left;display:flex;flex-direction:column;gap:8px}
.gs-cont[hidden]{display:none}
.gs-h{font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
.gs-row{display:flex;align-items:center;gap:8px}
.gs-row .gs-who{flex:1;min-width:0}
.gs-row .gs-who b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gs-row .gs-who small{display:block;font-size:12px;opacity:.7;line-height:1.3}
.gs-row .btn{flex:none}
.gs-pause{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:20px;background:rgba(6,10,18,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.gs-sheet{max-width:360px;width:100%;text-align:center;padding:24px 22px 20px;border-radius:18px;background:#1c2230;color:#f3efe4;box-shadow:0 20px 60px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.12)}
.gs-icon{font-size:40px;line-height:1;margin-bottom:6px}
.gs-sheet h2{margin:0 0 6px;font-size:24px}
.gs-sheet p{margin:0 0 16px;opacity:.8;line-height:1.4}
.gs-btns{display:flex;flex-direction:column;gap:8px}
.gs-btns .btn{width:100%;min-height:46px}`;
    document.head.appendChild(css);
  }

  root.addEventListener && root.addEventListener('pagehide', () => GameSave.flush());

  // ---- "your turn": every room write records who the game is waiting on (doc.waitOn) ----
  const uniq = a => [...new Set(a)];
  let baseTitle = null, flash = null;
  function turnTitle(on) {
    if (baseTitle == null) baseTitle = document.title;
    clearInterval(flash); flash = null;
    if (!on) { document.title = baseTitle; return; }
    let k = 0; flash = setInterval(() => { document.title = k++ % 2 ? baseTitle : '● Your turn'; }, 1200);
  }
  root.addEventListener && root.addEventListener('visibilitychange', () => { if (!document.hidden) turnTitle(false); });
  function wrapNet() {
    const Net = root.GameNet; if (!Net || Net.__gsWrapped) return; Net.__gsWrapped = true;
    const Orig = Net.Room;
    Net.Room = function (adapter, code, onChange) {
      const me = Net.clientId(adapter && adapter.kind === 'local');
      let wasMine = false;
      const room = Orig(adapter, code, (doc, prev) => {
        const mine = !!(doc && !doc.paused && Array.isArray(doc.waitOn) && doc.waitOn.includes(me));
        if (mine && !wasMine && document.hidden) turnTitle(true);
        wasMine = mine;
        return onChange && onChange(doc, prev);
      });
      const edit = room.edit;
      room.edit = fn => edit(d => {
        const r = fn(d);
        if (r !== false) {
          try { d.waitOn = d.status === 'play' && d.game && !d.paused && typeof GameSave.whoMoves === 'function' ? uniq(GameSave.whoMoves(d) || []).filter(c => typeof c === 'string' && c && !/^bot/.test(c)) : []; }
          catch (e) { d.waitOn = []; }
        }
        return r;
      });
      return room;
    };
  }
  wrapNet();
  root.GameSave = GameSave;
})(typeof window !== 'undefined' ? window : globalThis);
