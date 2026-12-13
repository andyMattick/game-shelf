/* The score pad: saves match results and reads the leaderboard.
 * With Supabase settings it's shared by everyone who uses this site; without them it lives on this device. */
(function (root) {
  'use strict';
  const cfg = () => root.GAME_CONFIG || {};
  const online = () => !!(cfg().supabaseUrl && cfg().supabaseAnonKey);
  const LKEY = 'arcade:results';
  // one id per device for everyone's own scores, whatever id a game used for its rooms
  function deviceId() { try { let id = localStorage.getItem('arcade:cid'); if (!id) { id = Math.random().toString(36).slice(2, 10); localStorage.setItem('arcade:cid', id); } return id; } catch (e) { return null; } }
  const keyOf = p => (p.cid ? 'cid:' + p.cid : 'name:' + String(p.name || '').trim().toLowerCase());
  const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LKEY)) || []; } catch (e) { return []; } };
  const saveLocal = rows => { try { localStorage.setItem(LKEY, JSON.stringify(rows.slice(-3000))); } catch (e) { /* storage full or blocked */ } };
  async function rpc(fn, body) {
    const url = cfg().supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, k = cfg().supabaseAnonKey;
    const r = await fetch(url, { method: 'POST', headers: Object.assign({ apikey: k, 'Content-Type': 'application/json' }, /^sb_/.test(k) ? {} : { Authorization: 'Bearer ' + k }), body: JSON.stringify(body) });
    if (!r.ok) throw new Error('Score pad server error ' + r.status);
    return r.json();
  }

  // per-game totals for the shelf boxes: players, finished games, last played, games this week. Totals only, no names.
  let statsP = null;
  function stats() {
    if (!online()) return Promise.resolve({});
    if (!statsP) statsP = rpc('arcade_game_stats', {}).then(rows => { const o = {}; (rows || []).forEach(r => { o[r.game] = r; }); return o; }).catch(() => ({}));
    return statsP;
  }

  // only people who played on this device are written, so a match played on 3 phones is counted once per person
  function rowsFrom(d) {
    if (!d || d.type !== 'arcade:result' || !d.game || !Array.isArray(d.players)) return [];
    const dev = deviceId();
    return d.players.filter(p => p.local && !p.bot && p.name).map(p => (p.cid && dev ? Object.assign({}, p, { cid: dev }) : p)).map(p => ({
      match_id: String(d.matchId || Date.now()).slice(0, 80), game: String(d.game).slice(0, 40), player_key: keyOf(p).slice(0, 80),
      name: String(p.name).slice(0, 24), cid: p.cid || null, won: !!p.won, place: p.place || null,
      mode: ['bots', 'pass', 'online'].includes(d.mode) ? d.mode : 'bots', at: Date.now()
    }));
  }

  const Board = {
    get shared() { return online(); },
    async record(detail) {
      const rows = rowsFrom(detail); if (!rows.length) return 0;
      const local = loadLocal(); const seen = new Set(local.map(r => r.match_id + '|' + r.player_key));
      const fresh = rows.filter(r => !seen.has(r.match_id + '|' + r.player_key));
      if (fresh.length) saveLocal(local.concat(fresh));
      if (online()) { try { await rpc('arcade_report', { p_rows: rows }); } catch (e) { /* kept on this device */ } }
      return fresh.length;
    },
    // [{name, wins, played}] best first; game null = every game
    async top(game, includeBots, limit) {
      limit = limit || 10;
      if (online()) { try { return await rpc('arcade_top', { p_game: game || null, p_include_bots: !!includeBots, p_limit: limit }); } catch (e) { /* fall back to this device */ } }
      const by = new Map();
      for (const r of loadLocal()) {
        if (game && r.game !== game) continue;
        if (!includeBots && r.mode === 'bots') continue;
        const o = by.get(r.player_key) || { name: r.name, wins: 0, played: 0, last: 0 };
        o.played++; if (r.won) o.wins++; if (r.at >= o.last) { o.last = r.at; o.name = r.name; }
        by.set(r.player_key, o);
      }
      return [...by.values()].sort((a, b) => b.wins - a.wins || (b.wins / b.played) - (a.wins / a.played) || b.played - a.played).slice(0, limit);
    },
    stats
  };
  root.ArcadeBoard = Board;
})(window);
