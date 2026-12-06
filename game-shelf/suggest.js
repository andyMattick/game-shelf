/* The suggestion box: players send an idea for a game or for the shelf, with no name and no sign-in.
 * It goes to Supabase (supabase/suggestions.sql); the owner's weekly reader collects them. Offline or before the
 * database is set up, an idea waits on this device and is sent next time. */
(function (root) {
  'use strict';
  const cfg = () => root.GAME_CONFIG || {};
  const online = () => !!(cfg().supabaseUrl && cfg().supabaseAnonKey);
  const QKEY = 'arcade:suggest-queue';
  const load = () => { try { return JSON.parse(localStorage.getItem(QKEY)) || []; } catch (e) { return []; } };
  const save = q => { try { localStorage.setItem(QKEY, JSON.stringify(q.slice(-20))); } catch (e) { /* blocked */ } };
  async function rpc(game, body) {
    const url = cfg().supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/arcade_suggest', k = cfg().supabaseAnonKey;
    const r = await fetch(url, { method: 'POST', headers: Object.assign({ apikey: k, 'Content-Type': 'application/json' }, /^sb_/.test(k) ? {} : { Authorization: 'Bearer ' + k }), body: JSON.stringify({ p_game: game, p_body: body }) });
    if (!r.ok) throw new Error('Suggestion box error ' + r.status);
    return r.json();
  }
  // sends now if it can; otherwise keeps it for later. Returns 'sent' or 'kept'.
  async function send(game, body) {
    game = String(game || 'shelf').slice(0, 40); body = String(body || '').trim().slice(0, 500);
    if (body.length < 3) throw new Error('Too short');
    if (online()) { try { await rpc(game, body); return 'sent'; } catch (e) { /* keep it */ } }
    const q = load(); q.push({ game, body, at: Date.now() }); save(q); return 'kept';
  }
  async function flush() {
    if (!online()) return; const q = load(); if (!q.length) return;
    const left = [];
    for (const s of q) { try { await rpc(s.game, s.body); } catch (e) { left.push(s); } }
    save(left);
  }
  root.Suggest = { send, flush, pending: () => load().length };
})(window);
