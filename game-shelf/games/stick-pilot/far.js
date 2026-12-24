/* Eternal flight's one record: the farthest anybody has flown, shared by everybody who plays here.
 * It is a tiny document kept beside the online rooms ("sp-room-FARTHEST"), so it needs no setup of its own: { far: { n, mi, id } }.
 * Your own best stays on this device. If the board was out of reach when you flew, your best is sent the next time it answers,
 * and a board that has been wiped gets the last record this device saw back. */
(function (root) {
  'use strict';
  const Net = root.GameNet, CODE = 'FARTHEST', MINE = 'sp:far', SEEN = 'sp:farthest';
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const me = () => { try { return Net.clientId(false); } catch (e) { return 'me'; } }, round = v => Math.round(v * 100) / 100;
  // a record from the board is somebody else's data: take only what a record looks like
  const clean = r => (r && typeof r === 'object' && Number.isFinite(+r.mi) && +r.mi > 0 && +r.mi < 5000 ? { n: String(r.n || 'Pilot').slice(0, 14), mi: round(+r.mi), id: String(r.id || '').slice(0, 24) } : null);
  const better = (a, b) => (!a ? b : !b ? a : b.mi > a.mi ? b : a);
  const name = () => String((get('arcade:profile', {}) || {}).name || '').slice(0, 14), setName = n => { n = String(n || '').trim().slice(0, 14); if (n && n !== name()) set('arcade:profile', Object.assign(get('arcade:profile', {}) || {}, { name: n })); };
  let adapter = null, busy = null;
  const key = () => ((root.GAME_CONFIG && root.GAME_CONFIG.prefix) || 'sp') + '-room-' + CODE;
  const mine = () => { const m = clean(get(MINE, null)); return m ? m.mi : 0; }, seen = () => clean(get(SEEN, null));
  // keep(mi): your flight, if it is your farthest
  const keep = mi => { mi = round(mi); if (!(mi > mine())) return false; set(MINE, { n: name() || 'Pilot', mi, id: me() }); return true; };
  async function talk() {
    adapter = adapter || Net.detect(); const own = clean(get(MINE, null)), best = better(seen(), own && Object.assign(own, { n: name() || own.n, id: me() }));
    for (let i = 0; i < 4; i++) {
      let doc; try { doc = await adapter.get(key()); } catch (e) { return { ok: false, rec: seen(), here: adapter.kind === 'local' }; }
      const top = clean(doc && doc.far);
      if (!best || (top && top.mi >= best.mi)) { if (top) set(SEEN, top); return { ok: true, rec: top, here: adapter.kind === 'local' }; }
      const next = { code: CODE, rev: ((doc && doc.rev) || 0) + 1, status: 'record', seats: [], far: best, writer: me() + ':' + Math.random().toString(36).slice(2, 6), at: Date.now() };
      let ok = false; try { ok = await adapter.put(key(), next, (doc && doc.rev) || 0); } catch (e) { return { ok: false, rec: seen(), here: false }; }
      if (ok) { set(SEEN, best); return { ok: true, rec: best, here: adapter.kind === 'local' }; }
      await new Promise(r => setTimeout(r, 120 + Math.random() * 250)); // somebody else wrote first: look again
    }
    return { ok: false, rec: seen(), here: false };
  }
  // one at a time, and always once more after a new flight
  const sync = () => (busy = (busy || Promise.resolve()).then(talk, talk));
  root.StickFar = { name, setName, mine, seen, keep, sync, me, clean };
})(window);
