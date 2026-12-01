/* Outlaw Trail: the collection (FTL's ships). Named gangs and named lawmen (content.js OUTLAWS, LAWMEN), unlocked by
 * achievements in runs on each side, kept in localStorage beside the save (key ot:collection) so they last across runs.
 * checkRun(st) reads a gang's run (solo, or the gang's device in 1-v-1); checkMarshal(pub) reads the room document's
 * public face (solo Marshal, or the Marshal's device in 1-v-1). Both return what was newly unlocked. No DOM.
 * window.OTCollection in the browser, module.exports in Node (Collection.make(store) for tests). */
(function (root) {
  'use strict';
  const C = root.OTContent || require('./content.js');
  const KEY = 'ot:collection';
  // achievement id -> did this run earn it?
  const RUN = {
    founders: st => st.phase === 'over' && st.result && st.result.why !== 'wiped' && st.crew.filter(o => o.founder && o.status === 'ok').length >= 3,
    sweettalk: st => st.jobs.some(j => j.keyed),
    citybank: st => st.jobs.some(j => j.type === 'citybank' && !j.alarm && j.take > 0),
    shookoff: st => (st.stats.cleanAmbush || 0) > 0,
    train: st => st.jobs.some(j => j.type === 'train' && j.take > 0),
    quietcoach: st => st.jobs.some(j => j.type === 'stage' && j.take > 0 && !j.shots),
    demolock: st => st.jobs.some(j => j.demoLock),
    retire: st => !!(st.result && st.result.won)
  };
  const LAW = {
    m_win: p => !!(p.result && !p.result.won),
    m_ambush: p => (p.sights || []).some(s => s.why === 'ambush'),
    m_three: p => (p.faces || []).filter(f => f.status === 'dead' || f.status === 'jailed').length >= 3,
    m_nolost: p => !!(p.result && !p.result.won && p.kills && p.kills.law === 0 && (p.jobs || []).every(j => !(j.lawDead || []).length)),
    m_quick: p => !!(p.result && p.result.why === 'wiped' && p.day <= 16),
    m_trap: p => (p.jobs || []).some(j => j.trap),
    m_loud: p => !!(p.result && !p.result.won && p.notor >= 60)
  };
  function make(store) {
    const load = () => { const d = store.get(KEY) || {}; d.out = d.out || {}; d.law = d.law || {}; return d; };
    const self = {
      KEY, RUN, LAW,
      data: load,
      has(side, id) { if (side === 'out' ? !C.OUTLAWS[id] || !C.OUTLAWS[id].unlock : !C.LAWMEN[id] || !C.LAWMEN[id].unlock) return true; return !!load()[side][id]; },
      unlocked(side) { return (side === 'out' ? C.OUTLAW_IDS : C.LAWMAN_IDS).filter(id => self.has(side, id)); },
      unlock(side, id) { const d = load(); if (d[side][id]) return false; d[side][id] = Date.now(); store.set(KEY, d); return true; },
      lock(side, id) { const d = load(); delete d[side][id]; store.set(KEY, d); },
      // returns [{ side, id, name, why }] newly unlocked
      check(side, src) {
        const T = side === 'out' ? C.OUTLAWS : C.LAWMEN, A = side === 'out' ? RUN : LAW, out = [];
        for (const id in T) { const U = T[id].unlock; if (!U || self.has(side, id)) continue; let ok = false; try { ok = !!A[U.id](src); } catch (e) { ok = false; } if (ok && self.unlock(side, id)) out.push({ side, id, name: T[id].name, why: U.text }); }
        return out;
      },
      checkRun(st) { return st ? self.check('out', st) : []; },
      checkMarshal(pub) { return pub ? self.check('law', pub) : []; }
    };
    return self;
  }
  const local = { get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } } };
  const api = typeof localStorage !== 'undefined' ? Object.assign(make(local), { make }) : { make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OTCollection = api;
})(typeof window !== 'undefined' ? window : globalThis);
