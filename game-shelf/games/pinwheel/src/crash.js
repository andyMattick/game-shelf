/* ---------------------------------------------------------------------------
 * crash.js — global error boundary. Loaded FIRST so it catches everything, including boot errors.
 *   - window 'error' + 'unhandledrejection' + Crash.report(err, where) (used by the game loop's try/catch)
 *   - logs to a local crash log through Platform.logCrash (Electron: <userData>/crash.log; web: localStorage ring)
 *   - shows ONE friendly "Something went wrong" modal (pauses the sim, offers Save & reload / Keep playing)
 *   - never throws itself, never depends on game.js UI (own DOM, own inline styles)
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const seen = {};            // message -> count (de-dupe: a render error can fire 60x a second)
  let shown = false, total = 0, lastShown = -1e9;
  const MAX_LOG = 20;
  const now = () => (typeof Date !== 'undefined' ? Date.now() : 0);

  function describe(err, where) {
    let msg = 'Unknown error', stack = '';
    try {
      if (err && typeof err === 'object') { msg = String(err.message || err.reason || err); stack = String(err.stack || ''); }
      else if (err !== undefined) msg = String(err);
    } catch (e) { /* hostile toString */ }
    return { msg: msg.slice(0, 300), stack: stack.slice(0, 2500), where: where || '' };
  }
  function state() { // tiny context for the log; never throws
    try {
      const P = root.__pinwheel, s = P && P.sim;
      return s ? 'day ' + s.day + ' cash ' + Math.floor(s.cash) + ' guests ' + s.guests.length + ' objects ' + s.objects.length + ' scenario ' + (s.scenario || '-') : 'no sim';
    } catch (e) { return 'state unavailable'; }
  }
  function log(d) {
    const line = new Date(now()).toISOString() + ' [' + (d.where || 'error') + '] ' + d.msg + ' | ' + state() + (d.stack ? '\n' + d.stack : '');
    try { if (root.Platform && root.Platform.logCrash) root.Platform.logCrash(line); else fallbackLog(line); } catch (e) { try { fallbackLog(line); } catch (e2) { /* nothing left to try */ } }
    try { if (root.console && root.console.error) root.console.error('[crash]', d.msg); } catch (e) { /* ignore */ }
  }
  function fallbackLog(line) {
    const k = 'pinwheel_crashlog_v1'; let a = [];
    try { a = JSON.parse(root.localStorage.getItem(k) || '[]'); if (!Array.isArray(a)) a = []; } catch (e) { a = []; }
    a.push(line.slice(0, 4000)); while (a.length > MAX_LOG) a.shift();
    try { root.localStorage.setItem(k, JSON.stringify(a)); } catch (e) { /* quota/disabled: drop it */ }
  }

  // Save a rescue copy only if the state still round-trips (never overwrite a good autosave with garbage).
  async function rescueSave() {
    const P = root.__pinwheel; if (!P || !P.sim || !root.Sim || !root.Platform) return false;
    const s = P.sim; if (!Number.isFinite(s.cash)) return false;
    const json = root.Sim.serialize(s); root.Sim.deserialize(json);
    return !!(await root.Platform.saveGame(json, 'auto'));
  }

  function show(d) {
    const doc = root.document; if (!doc || !doc.createElement || !doc.body || !doc.body.appendChild) return;
    shown = true; lastShown = now();
    try { if (root.__pinwheel && root.__pinwheel.setSpeed && root.__pinwheel.mode === 'play') root.__pinwheel.setSpeed(0); } catch (e) { /* ignore */ }
    const wrap = doc.createElement('div'); wrap.id = 'crash-modal'; wrap.setAttribute && wrap.setAttribute('role', 'alertdialog');
    const st = (el, css) => { if (el.style) el.style.cssText = css; return el; };
    st(wrap, 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(20,16,36,.82);font-family:system-ui,sans-serif');
    const card = st(doc.createElement('div'), 'max-width:460px;margin:16px;padding:22px 24px;border-radius:18px;background:#2b2547;color:#fff7e8;box-shadow:0 8px 0 #14102a;text-align:center');
    const h = st(doc.createElement('h2'), 'margin:0 0 8px;font-size:24px'); h.textContent = 'Oops! Something went wrong';
    const p = st(doc.createElement('p'), 'margin:0 0 14px;line-height:1.45'); p.textContent = 'A gremlin got into the machinery. Your fun center is paused and safe. You can save a rescue copy and restart the game, or try to keep playing.';
    const small = st(doc.createElement('p'), 'margin:0 0 14px;font-size:12px;opacity:.7;word-break:break-word'); small.textContent = d.msg + ' (details saved to the crash log)';
    const status = st(doc.createElement('p'), 'margin:0 0 10px;font-size:13px;min-height:1em'); status.textContent = '';
    const mk = (label, css, fn) => { const b = st(doc.createElement('button'), 'font:inherit;font-weight:700;margin:4px;padding:10px 16px;border:0;border-radius:12px;cursor:pointer;' + css); b.textContent = label; b.onclick = fn; return b; };
    const close = () => { shown = false; try { wrap.remove && wrap.remove(); } catch (e) { /* ignore */ } };
    const bSave = mk('Save & reload', 'background:#ffd23f;color:#2b2547', async () => {
      status.textContent = 'Saving...';
      let ok = false; try { ok = await rescueSave(); } catch (e) { ok = false; }
      status.textContent = ok ? 'Saved. Reloading...' : 'Could not save (the game state looks damaged). Reloading anyway...';
      setTimeout(() => { try { root.location.reload(); } catch (e) { /* ignore */ } }, ok ? 300 : 1500);
    });
    const bKeep = mk('Keep playing', 'background:#4a4170;color:#fff7e8', close);
    [h, p, small, status, bSave, bKeep].forEach(e => card.appendChild(e)); wrap.appendChild(card); doc.body.appendChild(wrap);
    try { bSave.focus(); } catch (e) { /* ignore */ }
  }

  // The one entry point. Safe to call from anywhere, any number of times.
  function report(err, where) {
    try {
      const d = describe(err, where); total++;
      const key = d.msg; seen[key] = (seen[key] || 0) + 1;
      if (seen[key] <= 3) log(d); // first few occurrences only: do not flood the log
      if (!shown && now() - lastShown > 15000) show(d);
    } catch (e) { /* the boundary must never throw */ }
  }

  const Crash = { report, describe, get count() { return total; }, get shown() { return shown; }, _reset() { for (const k of Object.keys(seen)) delete seen[k]; shown = false; total = 0; lastShown = -1e9; } };
  root.Crash = Crash;
  if (root.addEventListener) {
    root.addEventListener('error', (e) => { if (e && e.target && e.target !== root && e.target.tagName) { report('Failed to load ' + (e.target.src || e.target.href || e.target.tagName), 'resource'); return; } report(e && (e.error || e.message), 'window.onerror'); });
    root.addEventListener('unhandledrejection', (e) => report(e && e.reason, 'unhandledrejection'));
  }
})(typeof window !== 'undefined' ? window : globalThis);
