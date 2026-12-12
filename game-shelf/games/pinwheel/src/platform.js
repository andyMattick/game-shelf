/* ---------------------------------------------------------------------------
 * platform.js — everything that differs between "browser tab" and "Steam build".
 * In the Electron build, preload.js exposes window.native (IPC to main.js, which
 * talks to Steamworks). In a plain browser, this falls back to localStorage /
 * the Fullscreen API and silently ignores Steam-only calls.
 * Unity port: this becomes IPlatformServices with a SteamPlatform (Steamworks.NET)
 * and a NullPlatform implementation.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const native = root.native || null;
  const KEY_SAVE = 'pinwheel_save_v1';        // the autosave slot keeps the original key so old saves still load
  const KEY_SET = 'pinwheel_settings_v1';
  const KEY_META = 'pinwheel_slotmeta_v1';
  const KEY_CAMPAIGN = 'pinwheel_campaign_v1';
  const SLOTS = ['1', '2', '3'];
  const KEPT = 'kept'; // where a campaign goes when New Game would replace it and slots 1 to 3 are full (Dec 11 2026)
  const slotKey = (slot) => (!slot || slot === 'auto') ? KEY_SAVE : 'pinwheel_save_slot_' + slot;
  const okSlot = (slot) => slot === 'auto' || slot === KEPT || SLOTS.indexOf(String(slot)) >= 0;
  // Autosave backups (Dec 11 2026, Andy: "we forget to save or it closes and we lose the whole campaign"): besides the
  // autosave itself (pinwheel_save_v1), a ring of 3 backups. Each save goes to the ring's current key; the ring moves on to
  // its next key once the current one has taken saves for BAK_GAP ms, so it holds the latest save plus two older ones, at
  // least BAK_GAP apart: a save that comes out
  // damaged (or was half written when the page died) falls back to the newest good one. meta.n numbers every autosave.
  const BAK = ['pinwheel_save_bak_0', 'pinwheel_save_bak_1', 'pinwheel_save_bak_2'], BAK_GAP = 30000;
  const isQuota = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  function put(key, str) { // one localStorage write; a full store drops the crash log and stale backups, then tries once more
    try { root.localStorage.setItem(key, str); return true; }
    catch (e) {
      if (!isQuota(e)) throw e;
      try { root.localStorage.removeItem('pinwheel_crashlog_v1'); } catch (e2) { /* ignore */ }
      for (const k of BAK) if (k !== key) { try { root.localStorage.removeItem(k); } catch (e2) { /* ignore */ } }
      root.localStorage.setItem(key, str); return true;
    }
  }
  // a save string that can be loaded: parses, is this version's game state, and its day and cash are real numbers
  function goodSave(str) {
    if (typeof str !== 'string' || str.length < 20 || str.length > 3e7) return false;
    try {
      const o = JSON.parse(str); if (!o || typeof o !== 'object' || !Number.isFinite(o.day) || o.day < 1 || !Number.isFinite(o.cash) || !Array.isArray(o.objects)) return false;
      if (root.Sim && root.Sim.deserialize) root.Sim.deserialize(str); // throws on a save it cannot read
      return true;
    } catch (e) { return false; }
  }
  const DEFAULT_KEYS = { pause: ' ', speed1: '1', speed2: '2', speed3: '3', data: 'd', move: 'm', repair: 'f', rotate: 'r', sell: 'Delete', fit: '0', zoomIn: '+', zoomOut: '-' };

  const Platform = {
    isSteam: !!(native && native.isSteam),
    version: (native && native.version) || 'web-dev',
    SLOTS, DEFAULT_KEYS,

    // ---- saves (Electron writes real files in userData so Steam Auto-Cloud can sync them)
    // slot: 'auto' (default, written at the end of every day) or '1'..'3' (manual)
    KEPT, bakGap: BAK_GAP, BAK_KEYS: BAK, SAVE_KEY: KEY_SAVE, META_KEY: KEY_META,
    async saveGame(json, slot) {
      slot = slot || 'auto'; Platform.lastError = '';
      if (typeof json !== 'string' || !json) { Platform.lastError = 'nothing to save'; return false; }
      if (!okSlot(slot)) { Platform.lastError = 'bad slot'; return false; }
      if (slot === 'auto' && !native) return Platform.autosave(json).ok; // the autosave keeps its backups too
      try {
        let ok;
        if (native) ok = await native.saveGame(json, slot);
        else {
          try { root.localStorage.setItem(slotKey(slot), json); }
          catch (qe) { // quota exceeded: drop the crash log + stale meta, then retry once
            try { root.localStorage.removeItem('pinwheel_crashlog_v1'); } catch (e2) { /* ignore */ }
            root.localStorage.setItem(slotKey(slot), json);
          }
          ok = true;
        }
        if (ok) Platform._meta(slot, Date.now()); else Platform.lastError = 'the save was refused';
        return !!ok;
      } catch (e) { console.warn('save failed', e); Platform.lastError = (e && e.name === 'QuotaExceededError') ? 'storage is full' : (e && e.name === 'SecurityError') ? 'storage is disabled' : 'storage error'; return false; }
    },
    async loadGame(slot) {
      slot = slot || 'auto';
      try {
        const v = native ? await native.loadGame(slot) : root.localStorage.getItem(slotKey(slot));
        if (slot === 'auto') { const r = Platform.loadAuto(v); return r ? r.json : null; } // the newest good autosave or backup
        return (typeof v === 'string' && v.length > 0 && v.length < 3e7) ? v : null; // wrong type / empty / absurdly huge => treated as "no save"
      }
      catch (e) { console.warn('load failed', e); if (slot === 'auto') { const r = Platform.loadAuto(null); return r ? r.json : null; } return null; }
    },

    // ---- autosave (Dec 11 2026). Synchronous on purpose: it runs from pagehide and visibilitychange, where an iPhone may
    // freeze the page the moment the handler returns. Writes the newest backup in the ring, then the autosave, then the
    // meta (when, and which save number). Manual slots are never touched: they stay the snapshots the player made.
    // Returns { ok, error, at, n }.
    autosave(json) {
      if (typeof json !== 'string' || !json) return { ok: false, error: 'nothing to save' };
      const now = Date.now(); let m = Platform._readMeta(), ring = false, main = false, err = '';
      const n = (m.n | 0) + 1; let k = (m.ring | 0) % BAK.length;
      if (m.ringAt && now - m.ringAt >= Platform.bakGap) { k = (k + 1) % BAK.length; m.ringAt = 0; } // the current backup key has had its turn: keep it, move on
      try { ring = put(BAK[k], json); } catch (e) { err = isQuota(e) ? 'storage is full' : 'storage is blocked'; }
      try { if (native && native.saveGame) native.saveGame(json, 'auto'); } catch (e) { /* the browser copy still stands */ }
      try { main = put(KEY_SAVE, json); } catch (e) { err = err || (isQuota(e) ? 'storage is full' : 'storage is blocked'); }
      if (ring) { m.ring = k; m['bak' + k] = now; m['bakn' + k] = n; if (!m.ringAt) m.ringAt = now; }
      if (main) { m.auto = now; m.n = n; }
      if (ring || main) { try { root.localStorage.setItem(KEY_META, JSON.stringify(m)); } catch (e) { /* the saves are written */ } }
      Platform.lastError = (ring || main) ? '' : err || 'storage error';
      return { ok: ring || main, error: Platform.lastError, at: now, n };
    },
    // the newest good autosave: the autosave itself (or the copy the native layer returned) and the 3 backups, newest
    // first by their save numbers; a damaged one is skipped. -> { json, from: 'auto' | 'backup', at } or null
    loadAuto(first) {
      const m = Platform._readMeta(), cand = [];
      const get = (key) => { try { return root.localStorage.getItem(key); } catch (e) { return null; } };
      cand.push({ json: typeof first === 'string' ? first : get(KEY_SAVE), n: (m.n | 0) + 0.5, at: m.auto || 0, from: 'auto' }); // ties go to the autosave
      BAK.forEach((key, i) => cand.push({ json: get(key), n: m['bakn' + i] | 0, at: m['bak' + i] || 0, from: 'backup' }));
      cand.sort((a, b) => b.n - a.n || b.at - a.at);
      for (const c of cand) if (c.json && goodSave(c.json)) { Platform.lastLoad = { from: c.from, at: c.at }; return c; }
      Platform.lastLoad = null; return null;
    },
    // copy a save into a slot (a campaign kept when New Game replaces the autosave). Synchronous on the browser.
    copySave(from, to) {
      if (!okSlot(to) || to === 'auto') return false;
      let json = null;
      if (from === 'auto') { const r = Platform.loadAuto(null); json = r && r.json; } else { try { json = root.localStorage.getItem(slotKey(from)); } catch (e) { json = null; } }
      if (!json) return false;
      try { if (native && native.saveGame) native.saveGame(json, to); put(slotKey(to), json); Platform._meta(to, Date.now()); return true; } catch (e) { Platform.lastError = isQuota(e) ? 'storage is full' : 'storage is blocked'; return false; }
    },
    hasSaveSync(slot) { try { const v = root.localStorage.getItem(slotKey(slot)); return typeof v === 'string' && v.length > 0; } catch (e) { return false; } },
    // the slot to keep a campaign in: the first empty one of 1 to 3, else the Kept slot
    freeSlot() { for (const id of SLOTS) { try { if (!root.localStorage.getItem(slotKey(id))) return id; } catch (e) { return null; } } return KEPT; },
    // when the autosave was written, and its save number
    autoMeta() { const m = Platform._readMeta(); return { at: m.auto || 0, n: m.n | 0 }; },
    // the slot that already holds exactly this save (null: none), so a campaign is not kept twice
    findCopy(json) { for (const id of SLOTS.concat(KEPT)) { try { if (json && root.localStorage.getItem(slotKey(id)) === json) return id; } catch (e) { return null; } } return null; },
    // can this browser save at all? (Safari private mode, blocked cookies and a full store all say no)
    storageOk() {
      try { const ls = root.localStorage; if (!ls) return false; const k = 'pinwheel_probe'; ls.setItem(k, '1'); const ok = ls.getItem(k) === '1'; if (ls.removeItem) ls.removeItem(k); return ok; } catch (e) { return false; }
    },
    // Local crash log (Electron: <userData>/crash.log via IPC; web: a small localStorage ring). Never throws.
    logCrash(line) {
      try { if (native && native.logCrash) { native.logCrash(String(line).slice(0, 8000)); return; } } catch (e) { /* fall through */ }
      try {
        const k = 'pinwheel_crashlog_v1'; let a = []; try { a = JSON.parse(root.localStorage.getItem(k) || '[]'); } catch (e) { a = []; } if (!Array.isArray(a)) a = [];
        a.push(String(line).slice(0, 4000)); while (a.length > 20) a.shift(); root.localStorage.setItem(k, JSON.stringify(a));
      } catch (e) { /* storage unavailable: drop it */ }
    },
    async hasSave(slot) { if (slot === 'auto' || !slot) { try { if (native) return !!(await Platform.loadGame('auto')); } catch (e) { return false; } return !!Platform.loadAuto(null); } return !!(await Platform.loadGame(slot)); },
    // A short summary of a slot for the Load/Save screen (null = empty).
    async slotInfo(slot) {
      const str = await Platform.loadGame(slot); if (!str) return null;
      try { const s = JSON.parse(str); return { slot, day: s.day, cash: Math.floor(s.cash), stars: s.stars, rating: Math.round(s.rating), scenario: s.scenario || null, over: !!(s.scDone || s.scFailed || s.bankrupt), savedAt: (slot === 'auto' && Platform.lastLoad ? Platform.lastLoad.at : Platform._readMeta()[slot]) || null }; }
      catch (e) { return { slot, bad: true, savedAt: null }; }
    },
    _readMeta() { try { return JSON.parse(root.localStorage.getItem(KEY_META) || '{}'); } catch (e) { return {}; } },
    _meta(slot, t) { try { const m = Platform._readMeta(); m[slot] = t; root.localStorage.setItem(KEY_META, JSON.stringify(m)); } catch (e) { /* ignore */ } },

    // ---- settings
    loadSettings() {
      const d = { volume: 70, musicVolume: 60, sfxVolume: 85, muted: false, thoughts: true, fullscreen: false, colorblind: false, bigText: false, reduceMotion: false, tutorialDone: false };
      let r; try { r = Object.assign(d, JSON.parse(root.localStorage.getItem(KEY_SET) || '{}')); } catch (e) { r = d; }
      if (!r || typeof r !== 'object') r = d;
      if (r.keys && typeof r.keys === 'object' && !r.keys.rotate && r.keys.repair === 'r') r.keys.repair = 'f'; // Dec 7 2026: R turns things now; Repair moved to F
      const keys = Object.assign({}, DEFAULT_KEYS, (r.keys && typeof r.keys === 'object') ? r.keys : {});
      for (const k of Object.keys(DEFAULT_KEYS)) if (typeof keys[k] !== 'string' || !keys[k] || keys[k].length > 12) keys[k] = DEFAULT_KEYS[k];
      r.keys = keys; if (typeof r.volume !== 'number' || !Number.isFinite(r.volume)) r.volume = 70; return r;
    },
    saveSettings(s) { try { root.localStorage.setItem(KEY_SET, JSON.stringify(s)); } catch (e) { /* ignore */ } },

    // ---- campaign progress: { medals: {id: gold|silver|bronze}, best: {id: day}, seen: {id: 1} (intro shown) }.
    // Electron can persist it natively (native.saveCampaign/loadCampaign); otherwise localStorage. Old settings.medals are merged in by the caller.
    loadCampaign() {
      const d = { medals: {}, best: {}, seen: {} }; let r = d;
      try {
        const raw = (native && native.loadCampaignSync) ? native.loadCampaignSync() : root.localStorage.getItem(KEY_CAMPAIGN);
        if (raw) { const o = typeof raw === 'string' ? JSON.parse(raw) : raw; r = Object.assign(d, o); }
      } catch (e) { r = d; }
      r.medals = r.medals || {}; r.best = r.best || {}; r.seen = r.seen || {}; return r;
    },
    saveCampaign(c) {
      try { if (native && native.saveCampaign) native.saveCampaign(JSON.stringify(c)); root.localStorage.setItem(KEY_CAMPAIGN, JSON.stringify(c)); } catch (e) { /* ignore */ }
    },

    // ---- meta-progress (franchise points, trophies, challenge leaderboard): small JSON blob that outlives any one save
    loadProgress() { try { return JSON.parse(root.localStorage.getItem('pinwheel_progress_v1') || 'null'); } catch (e) { return null; } },
    saveProgress(p) { try { root.localStorage.setItem('pinwheel_progress_v1', JSON.stringify(p)); return true; } catch (e) { return false; } },

    // ---- window
    setFullscreen(on) {
      if (native && native.setFullscreen) return native.setFullscreen(!!on);
      const d = root.document;
      if (on && d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {});
      else if (!on && d.fullscreenElement && d.exitFullscreen) d.exitFullscreen();
    },
    quit() { if (native && native.quit) native.quit(); else root.close(); },

    // ---- Steam
    unlockAchievement(id) { if (native && native.unlockAchievement) native.unlockAchievement(id); },
    setRichPresence(text) { if (native && native.setRichPresence) native.setRichPresence(text); },
  };
  root.Platform = Platform;
})(window);
