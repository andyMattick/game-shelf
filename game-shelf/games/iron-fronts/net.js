/* Shared multiplayer kit: one room document per game, synced through whichever storage is available.
 *  - Supabase (hosted): set window.GAME_CONFIG = { supabaseUrl, supabaseAnonKey } in config.js; run supabase/schema.sql once.
 *  - Pet World Game Room: when framed inside Pet World, uses window.parent.__petWorldStorage (no setup).
 *  - Claude/other hosts exposing window.storage: same get/set shape as Pet World.
 *  - This browser only: tabs on one device share localStorage (good for testing).
 * A room doc looks like { code, rev, host, open, seats:[{cid,name,pet,bot}], status:'lobby'|'play', game }.
 * open: true lists the room under "Open games" while it waits for players (Net.listRooms).
 * Writes are compare-and-set on doc.rev so two writers can't silently overwrite each other. */
(function (root) {
  'use strict';
  const PREFIX = (root.GAME_CONFIG && root.GAME_CONFIG.prefix) || 'mm';

  // perTab: tabs in one browser count as different players (used by the "this browser only" mode)
  function clientId(perTab) {
    try { const box = perTab ? sessionStorage : localStorage; const k = perTab ? PREFIX + ':cid' : 'arcade:cid'; let id = box.getItem(k); if (!id) { id = Math.random().toString(36).slice(2, 10); box.setItem(k, id); } return id; }
    catch (e) { root.__cid = root.__cid || Math.random().toString(36).slice(2, 10); return root.__cid; }
  }

  // ---- adapters: get(key) -> object|null, put(key, obj, expectRev) -> bool ----
  function kvAdapter(store, label) { // Pet World / window.storage style: get(key, shared) -> {value}, set(key, value, shared)
    return {
      label, kind: 'kv',
      async get(k) { try { const r = await store.get(k, true); const v = r && (r.value != null ? r.value : r); return v ? (typeof v === 'string' ? JSON.parse(v) : v) : null; } catch (e) { return null; } },
      async put(k, obj, expect) {
        const cur = await this.get(k);
        if ((cur ? cur.rev : 0) !== expect) return false;
        await store.set(k, JSON.stringify(obj), true);
        const back = await this.get(k);
        return !!back && back.rev === obj.rev && back.writer === obj.writer;
      }
    };
  }
  function supabaseAdapter(url, anon) {
    const h = { apikey: anon, 'Content-Type': 'application/json' }; if (!/^sb_/.test(anon)) h.Authorization = 'Bearer ' + anon; // new sb_publishable keys go in apikey only
    const rpc = async (fn, body) => { const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(body) }); if (!r.ok) throw new Error('Server error ' + r.status); return r.json(); };
    return {
      label: 'Online', kind: 'supabase',
      async get(k) { return await rpc('arcade_room_get', { p_key: k }); },
      async put(k, obj, expect) { return !!(await rpc('arcade_room_put', { p_key: k, p_doc: obj, p_expect: expect })); },
      async list(prefix) { return await rpc('arcade_room_list', { p_prefix: prefix || null }); }
    };
  }
  function localAdapter() {
    return {
      label: 'This browser only', kind: 'local',
      async get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
      async put(k, obj, expect) { const cur = await this.get(k); if ((cur ? cur.rev : 0) !== expect) return false; try { localStorage.setItem(k, JSON.stringify(obj)); return true; } catch (e) { return false; } },
      async list(prefix) {
        const out = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i); if (!/^[a-z0-9]{1,12}-room-[A-Z0-9]{4,8}$/.test(k) || (prefix && !k.startsWith(prefix + '-room-'))) continue;
          let d = null; try { d = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
          if (!d || d.status !== 'lobby' || !d.open || Date.now() - (d.at || 0) > LIST_FRESH) continue;
          out.push({ key: k, host: d.host, seats: (d.seats || []).map(s => ({ name: s.name, bot: !!s.bot })), at: new Date(d.at).toISOString() });
        }
        return out;
      }
    };
  }

  function detect() {
    try { if (root.parent !== root && root.parent.__petWorldStorage) return Object.assign(kvAdapter(root.parent.__petWorldStorage, 'Pet World'), { petWorld: true }); } catch (e) { /* cross-origin parent */ }
    const cfg = root.GAME_CONFIG || {};
    if (cfg.supabaseUrl && cfg.supabaseAnonKey) return supabaseAdapter(cfg.supabaseUrl, cfg.supabaseAnonKey);
    if (root.storage && root.storage.get && root.storage.set) return kvAdapter(root.storage, 'Online');
    return localAdapter();
  }

  // ---- open games list ----
  const LIST_FRESH = 15 * 60e3;   // a waiting room drops off the list after 15 quiet minutes
  const PULSE = 90e3;             // the host's screen keeps its open room fresh while it waits
  function wantPublic() { try { return localStorage.getItem('arcade:publicRooms') !== '0'; } catch (e) { return true; } }
  function setPublic(on) { try { localStorage.setItem('arcade:publicRooms', on ? '1' : '0'); } catch (e) { /* storage blocked */ } }
  /* Rooms waiting for players: [{ prefix, code, hostName, seats:[{name,bot}], at }], newest first.
   * prefix: one game's rooms, or null for every game. Returns null when this kind of storage can't list rooms. */
  async function listRooms(adapter, prefix) {
    if (!adapter.list) return null;
    let rows; try { rows = await adapter.list(prefix); } catch (e) { return null; }
    return (rows || []).map(r => {
      const m = /^([a-z0-9]{1,12})-room-([A-Z0-9]{4,8})$/.exec(r.key || ''); if (!m) return null;
      const seats = Array.isArray(r.seats) ? r.seats : [];
      const people = seats.filter(s => !s.bot);
      return { prefix: m[1], code: m[2], hostName: (people[0] || seats[0] || { name: 'Someone' }).name, seats, at: Date.parse(r.at) || Date.now() };
    }).filter(Boolean).sort((a, b) => b.at - a.at);
  }

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

  /* Room: keeps a local copy of the doc, polls for changes, and applies edits with retry.
   * onChange(doc, prevDoc) is called whenever a newer doc arrives (or we write one). */
  function Room(adapter, code, onChange) {
    const key = PREFIX + '-room-' + code;
    const me = clientId(adapter.kind === 'local');
    let doc = null, timer = null, stopped = false, busy = false;
    const self = {
      code, me, get doc() { return doc; },
      async refresh() {
        if (busy) return doc;
        let d = null; try { d = await adapter.get(key); } catch (e) { self.offline = true; return doc; }
        self.offline = false;
        // a newer doc, or the same rev written by someone else (two writes raced and theirs is the one stored: ours was
        // lost, so take theirs; the lost action is simply made again)
        if (d && (!doc || d.rev > doc.rev || (d.rev === doc.rev && d.writer && d.writer !== doc.writer))) { const prev = doc; doc = d; onChange && onChange(doc, prev); }
        return doc;
      },
      // edit(fn): fn(draft) mutates a copy; returns false to cancel. Retries on conflicts.
      async edit(fn) {
        busy = true;
        try {
          for (let i = 0; i < 6; i++) {
            let cur = null; try { cur = await adapter.get(key); } catch (e) { cur = doc; }
            const draft = cur ? JSON.parse(JSON.stringify(cur)) : { code, rev: 0, seats: [], status: 'lobby', game: null, host: me, created: Date.now() };
            const expect = draft.rev || 0;
            const isNew = expect === 0;
            if (fn(draft) === false) { if (cur && (!doc || cur.rev > doc.rev)) { const prev = doc; doc = cur; onChange && onChange(doc, prev); } return false; }
            if (isNew && draft.open == null) draft.open = !adapter.petWorld && wantPublic();
            draft.rev = expect + 1; draft.writer = me + ':' + Math.random().toString(36).slice(2, 6); draft.at = Date.now();
            let ok = false; try { ok = await adapter.put(key, draft, expect); } catch (e) { ok = false; }
            if (ok) { const prev = doc; doc = draft; onChange && onChange(doc, prev); return true; }
            await new Promise(r => setTimeout(r, 120 + Math.random() * 250));
          }
          return false;
        } finally { busy = false; }
      },
      start(ms) {
        const tick = async () => {
          if (stopped) return;
          await self.refresh();
          if (doc && doc.status === 'lobby' && doc.open && doc.host === me && Date.now() - (doc.at || 0) > PULSE) await self.edit(d => (d.status === 'lobby' && d.host === me ? undefined : false));
          timer = setTimeout(tick, document.hidden ? ms * 3 : ms);
        };
        tick();
      },
      stop() { stopped = true; clearTimeout(timer); }
    };
    return self;
  }

  root.GameNet = { detect, Room, newCode, clientId, CODE_CHARS, listRooms, wantPublic, setPublic };
})(typeof window !== 'undefined' ? window : globalThis);
