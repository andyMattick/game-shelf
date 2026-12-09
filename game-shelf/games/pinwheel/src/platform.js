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
  const slotKey = (slot) => (!slot || slot === 'auto') ? KEY_SAVE : 'pinwheel_save_slot_' + slot;
  const DEFAULT_KEYS = { pause: ' ', speed1: '1', speed2: '2', speed3: '3', data: 'd', move: 'm', repair: 'f', rotate: 'r', sell: 'Delete', fit: '0', zoomIn: '+', zoomOut: '-' };

  const Platform = {
    isSteam: !!(native && native.isSteam),
    version: (native && native.version) || 'web-dev',
    SLOTS, DEFAULT_KEYS,

    // ---- saves (Electron writes real files in userData so Steam Auto-Cloud can sync them)
    // slot: 'auto' (default, written at the end of every day) or '1'..'3' (manual)
    async saveGame(json, slot) {
      slot = slot || 'auto'; Platform.lastError = '';
      if (typeof json !== 'string' || !json) { Platform.lastError = 'nothing to save'; return false; }
      if (slot !== 'auto' && SLOTS.indexOf(String(slot)) < 0) { Platform.lastError = 'bad slot'; return false; }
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
        return (typeof v === 'string' && v.length > 0 && v.length < 3e7) ? v : null; // wrong type / empty / absurdly huge => treated as "no save"
      }
      catch (e) { console.warn('load failed', e); return null; }
    },
    // Local crash log (Electron: <userData>/crash.log via IPC; web: a small localStorage ring). Never throws.
    logCrash(line) {
      try { if (native && native.logCrash) { native.logCrash(String(line).slice(0, 8000)); return; } } catch (e) { /* fall through */ }
      try {
        const k = 'pinwheel_crashlog_v1'; let a = []; try { a = JSON.parse(root.localStorage.getItem(k) || '[]'); } catch (e) { a = []; } if (!Array.isArray(a)) a = [];
        a.push(String(line).slice(0, 4000)); while (a.length > 20) a.shift(); root.localStorage.setItem(k, JSON.stringify(a));
      } catch (e) { /* storage unavailable: drop it */ }
    },
    async hasSave(slot) { return !!(await Platform.loadGame(slot)); },
    // A short summary of a slot for the Load/Save screen (null = empty).
    async slotInfo(slot) {
      const str = await Platform.loadGame(slot); if (!str) return null;
      try { const s = JSON.parse(str); return { slot, day: s.day, cash: Math.floor(s.cash), stars: s.stars, rating: Math.round(s.rating), scenario: s.scenario || null, savedAt: (Platform._readMeta()[slot] || null) }; }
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
