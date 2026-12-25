/* Save, pause and come back: shared by every Game Shelf game.
 * Load after config.js and net.js, before ui.js.
 *
 * Games against bots and pass-and-play games: the game calls GameSave.saveLocal(payload, info) after every move
 * (payload is whatever the game needs to rebuild itself, usually { game: S.game, ... }), and GameSave.clearLocal()
 * when the game ends or the player quits for good. One saved game per game type.
 *
 * Real-time games (a world you ride around, a live battle): call GameSave.autosave(getPayload, getInfo, ms) once.
 * Every ms (10 s by default) while the page is on screen, and again the moment it is hidden or closed, it saves
 * getPayload() with getInfo(payload). getPayload returns null (or nothing) when there is nothing to save, such as on
 * the title screen or after the game ends, so a cleared save is never brought back. It returns { stop() }; a second
 * call replaces the first. Still call saveLocal right after big moments (a quest done, a battle won).
 *
 * Saving is kept safe:
 *  - Backups: the last 3 saves per game sit beside the save (arcade:savebak:<prefix>:0..2, newest first; one is
 *    rotated in at most every 30 s, and backups give way first when storage is full). loadLocal() returns the newest
 *    save that reads and has a payload, falling back through the backups when the save is there but damaged; when it had to, a short note says so
 *    ("Your newest save was damaged, so we loaded the one from 2 min ago") and the good copy is put back as the save.
 *    A cleared save ({ payload: null } with a date) is never brought back from a backup; clearLocal clears them too.
 *  - Writes are flushed at once when the page is hidden (visibilitychange) or closed (pagehide).
 *  - A small "✓ Saved" pill shows top-centre for about 1.2 s after a write, at most once every 30 s. It never takes
 *    taps and moves down past any button under it. GameSave.tick = false turns it off in a game that shows its own;
 *    players turn it off for every game in the shelf's "You" sheet (localStorage arcade:savetick:off).
 *  - If the browser won't store anything (private tab, blocked or full storage), one warning per session says
 *    "Saving is off in this browser: use a normal (not private) tab" (and console.warn). GameSave.warn = false
 *    turns it off in a game that shows its own.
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
 * ({ payload: null } / { gone: true }) so signing in on another device doesn't bring it back. Backups are not
 * copied to the account. */
(function (root) {
  'use strict';
  const PREFIX = () => (root.GAME_CONFIG && root.GAME_CONFIG.prefix) || root.GAME_PREFIX || 'game';
  const WEEK = 7 * 864e5;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60e3)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

  const allRooms = () => { const now = Date.now(); return (get('arcade:rooms:' + PREFIX(), []) || []).filter(r => r && r.code && now - r.at < WEEK); };

  // ---- the local save and its backups ----
  const KEY = () => 'arcade:save:' + PREFIX();
  const BAK = i => 'arcade:savebak:' + PREFIX() + ':' + i;
  const RING = 3, ROTATE = 30e3;
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const rawSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  // 'ok' (a save with a payload), 'cleared' (the dated { payload: null } marker), 'none' (no key) or 'bad' (damaged)
  function readSave(k) {
    const r = raw(k); if (r == null) return { kind: 'none' };
    let v; try { v = JSON.parse(r); } catch (e) { return { kind: 'bad' }; }
    if (!v || typeof v !== 'object') return { kind: 'bad' };
    if (v.payload) return { kind: 'ok', save: Object.assign(v, { info: v.info || {} }), raw: r };
    if ('payload' in v && v.payload === null && v.at) return { kind: 'cleared' };
    return { kind: 'bad' };
  }
  function clearBackups(prefix) {
    const p = prefix || PREFIX();
    for (let i = 0; i < RING; i++) rawSet('arcade:savebak:' + p + ':' + i, null);
  }
  // every game's backups, for when storage is full: they give way before any real save does
  function dropAllBackups() {
    try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^arcade:savebak:/.test(k)) ks.push(k); } ks.forEach(k => rawSet(k, null)); } catch (e) { /* blocked */ }
  }
  // before the save is replaced: the save that is there now goes to the front of the ring (at most every 30 s)
  let rotAt = null;
  function rotate(now) {
    if (rotAt == null) { const h = readSave(BAK(0)); rotAt = h.kind === 'ok' ? h.save.bak || 0 : 0; }
    if (now - rotAt < ROTATE) return;
    const cur = readSave(KEY()); if (cur.kind !== 'ok') return;
    rotAt = now;
    let ok = true;
    for (let i = RING - 1; i > 0; i--) { const r = raw(BAK(i - 1)); if (r != null) ok = rawSet(BAK(i), r) && ok; }
    cur.save.bak = now;
    if (!ok || !rawSet(BAK(0), JSON.stringify(cur.save))) clearBackups(); // no room for backups: never let them get in the way
  }
  let lastSaveAt = 0, pending = null, timer = null, noted = false;
  function writeLocal() {
    timer = null; if (!pending) return;
    const now = Date.now(), data = JSON.stringify(pending); pending = null; lastSaveAt = now;
    try { rotate(now); } catch (e) { /* backups are a nicety */ }
    let ok = rawSet(KEY(), data);
    if (!ok) { clearBackups(); ok = rawSet(KEY(), data); }
    if (!ok) { dropAllBackups(); ok = rawSet(KEY(), data); }
    if (!ok) { console.warn('GameSave: could not save (storage full or blocked)'); warnOff(); return; }
    synced(); savedTick();
  }
  // signed in on the shelf: tell it to copy the change to the account (account.js)
  function synced() { try { const A = root.GameAccount || (root.parent !== root && root.parent.GameAccount); if (A && A.soon) A.soon(); } catch (e) { /* not on the shelf */ } }

  // ---- real-time games: save every few seconds while on screen, and when hidden ----
  let auto = null;
  function autoNow() {
    if (!auto) return false;
    let p = null; try { p = auto.get(); } catch (e) { console.warn('GameSave.autosave', e); }
    if (p == null) return false;
    let info = {}; try { info = (auto.info && auto.info(p)) || {}; } catch (e) { /* keep the save without a label */ }
    GameSave.saveLocal(p, info); return true;
  }
  const GameSave = {
    /* one saved local game per game type; writes are batched so a fast bot game doesn't hammer storage */
    saveLocal(payload, info) {
      pending = { payload, info: info || {}, at: Date.now() };
      if (!timer) timer = setTimeout(writeLocal, Date.now() - lastSaveAt > 1500 ? 0 : 400);
    },
    flush() { if (timer) { clearTimeout(timer); writeLocal(); } },
    loadLocal() {
      const m = readSave(KEY());
      if (m.kind === 'ok') return m.save;
      if (m.kind === 'cleared' || m.kind === 'none') return null; // no save (or one removed on purpose): backups never bring it back
      for (let i = 0; i < RING; i++) {
        const b = readSave(BAK(i)); if (b.kind !== 'ok') continue;
        rawSet(KEY(), b.raw); // put the good copy back as the save (the shelf's front page reads it too)
        if (!noted) { noted = true; const t = ago(b.save.at); note('Your newest save was damaged, so we loaded the one from ' + (t === 'just now' ? 'a moment ago' : t) + '.'); }
        return b.save;
      }
      return null;
    },
    clearLocal() {
      pending = null; if (timer) { clearTimeout(timer); timer = null; }
      clearBackups(); rotAt = 0;
      if (raw(KEY()) != null) { set(KEY(), { payload: null, at: Date.now() }); synced(); } // the dated marker, as before (a damaged save gets one too)
    },
    /* real-time games: call once; getPayload() returns null when there is nothing to save */
    autosave(getPayload, getInfo, ms) {
      if (auto) clearInterval(auto.t);
      auto = { get: getPayload, info: getInfo, t: setInterval(() => { if (typeof document === 'undefined' || !document.hidden) autoNow(); }, Math.max(1000, ms || 10e3)) };
      return { stop() { if (auto && auto.get === getPayload) { clearInterval(auto.t); auto = null; } }, now() { const r = autoNow(); GameSave.flush(); return r; } };
    },
    tick: true,
    warn: true,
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
.gs-btns .btn{width:100%;min-height:46px}
.gs-tick{display:none;position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);z-index:9500;transform:translate(-50%,-4px);pointer-events:none;
  padding:4px 11px;border-radius:999px;background:rgba(22,30,24,.82);color:#e8f6e6;font:600 13px/1.3 system-ui,-apple-system,'Segoe UI',sans-serif;
  letter-spacing:.01em;box-shadow:0 2px 8px rgba(0,0,0,.25);opacity:0;transition:opacity .2s,transform .2s;white-space:nowrap}
.gs-tick.on{opacity:1;transform:translate(-50%,0)}
.gs-note{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:9600;transform:translate(-50%,-8px);width:max-content;max-width:min(92vw,440px);
  display:flex;align-items:center;gap:6px;padding:4px 4px 4px 14px;border-radius:12px;background:#fff7e0;color:#2b2210;border:1px solid #e0c06a;
  font:500 15px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);opacity:0;transition:opacity .25s,transform .25s}
.gs-note.on{opacity:1;transform:translate(-50%,0)}
.gs-note.warn{background:#fde8e4;border-color:#d9735f;color:#3a120b}
.gs-note button{flex:none;min-width:44px;min-height:44px;border:0;background:none;color:inherit;font-size:18px;cursor:pointer}`;
    document.head.appendChild(css);
  }

  // ---- small notes on screen: the ✓ Saved pill, the fallback note, the storage warning ----
  const onScreen = () => typeof document !== 'undefined' && document.body && !document.hidden;
  const tickOff = () => GameSave.tick === false || raw('arcade:savetick:off') === '1';
  const TAPPABLE = 'button,a[href],input,select,textarea,label,summary,[role=button],[role=tab],[onclick]';
  // the first spot down from the top where it covers no button and, if there is one, no small piece of the screen
  // either (a label, a counter, a chip): only a big background such as the board or the map
  function placeClear(el) {
    const w = el.offsetWidth, h = el.offsetHeight, W = root.innerWidth || 0, H = root.innerHeight || 0, x0 = Math.round((W - w) / 2);
    const top0 = el.offsetTop; // the safe-area top the CSS gave it
    const big = e => { if (e === document.body || e === document.documentElement || /^(CANVAS|svg)$/i.test(e.tagName) || e.tagName === 'svg') return true; const r = e.getBoundingClientRect(); return r.width * r.height > 0.25 * W * H; };
    const busy = (y, strict) => {
      for (const fx of [0.08, 0.5, 0.92]) for (const fy of [0.15, 0.85]) {
        const hit = document.elementFromPoint(x0 + w * fx, y + h * fy);
        if (!hit || !hit.closest) continue;
        if (hit.closest(TAPPABLE) || (strict && !big(hit))) return true;
      }
      return false;
    };
    el.style.visibility = 'hidden';
    for (const strict of [true, false]) {
      for (let y = top0; y < Math.min(H * 0.45, top0 + 240); y += 8) {
        if (!busy(y, strict)) { el.style.top = y + 'px'; el.style.visibility = ''; return true; }
      }
    }
    el.style.visibility = ''; return false;
  }
  let tickAt = 0, tickT = null;
  function savedTick() {
    if (tickOff() || !onScreen()) return;
    const now = Date.now(); if (now - tickAt < 30000) return; tickAt = now;
    try {
      injectCss();
      let el = document.getElementById('gsTick');
      if (!el) { el = document.createElement('div'); el.id = 'gsTick'; el.className = 'gs-tick'; el.setAttribute('role', 'status'); el.textContent = '✓ Saved'; document.body.appendChild(el); }
      el.classList.remove('on'); el.style.top = '';
      el.style.display = 'block'; // measured where the CSS puts it (still see-through)
      if (!placeClear(el)) { el.style.display = ''; return; }
      void el.offsetWidth; el.classList.add('on');
      clearTimeout(tickT); tickT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { if (!el.classList.contains('on')) el.style.display = ''; }, 300); }, 1200);
    } catch (e) { /* the tick is a nicety: never let it stop the game */ }
  }
  // a short note that stays a few seconds, placed like the pill; its ✕ closes it
  function note(text, cls) {
    const show = () => {
      try {
        injectCss();
        const el = document.createElement('div'); el.className = 'gs-note' + (cls ? ' ' + cls : ''); el.setAttribute('role', 'status');
        el.innerHTML = '<span>' + esc(text) + '</span><button type="button" aria-label="Close">✕</button>';
        const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 300); };
        el.querySelector('button').onclick = close;
        document.body.appendChild(el); placeClear(el); // below the top bar's buttons when there is room
        void el.offsetWidth; el.classList.add('on');
        setTimeout(close, 7000);
      } catch (e) { /* not in a page */ }
    };
    if (typeof document === 'undefined') return;
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }
  let warned = false;
  function warnOff() {
    if (warned || GameSave.warn === false) return; warned = true;
    try { if (sessionStorage.getItem('arcade:savewarned')) return; sessionStorage.setItem('arcade:savewarned', '1'); } catch (e) { /* storage blocked: the page flag is enough */ }
    note('Saving is off in this browser: use a normal (not private) tab', 'warn');
  }

  // leaving the page: real-time games save now, and every waiting write goes to storage at once
  const onHide = () => { try { autoNow(); } catch (e) { /* ignore */ } GameSave.flush(); };
  root.addEventListener && root.addEventListener('pagehide', onHide);
  root.document && root.document.addEventListener && root.document.addEventListener('visibilitychange', () => { if (root.document.hidden) onHide(); });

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
