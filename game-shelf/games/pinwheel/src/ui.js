/* ---------------------------------------------------------------------------
 * ui.js — interface behaviour layer (UI lane). Loads AFTER game.js and talks to it only through
 * window.__pinwheel (hooks added for this file) plus ordinary DOM events, so it never edits game rules.
 *
 *  - icon set (SVG masks injected as CSS), canvas auto-resize to the stage, UI scale, FPS cap, HiDPI option
 *  - build panel: item pictograms, hotkeys (Shift+1..9, [ and ] switch category), search (/), cancel-tool
 *    banner, drag-to-place lines, undo with full refund (Ctrl+Z)
 *  - keyboard: modal focus trap + Esc/Backspace to go back, arrow-key menu navigation, WASD camera (opt-in),
 *    mouse edge-pan (opt-in; default on in the Steam build)
 *  - gamepad (Gamepad API): left stick = cursor, right stick/d-pad = camera, A/B/X/Y, bumpers = tabs, triggers = zoom,
 *    with on-screen button prompts; the same pad drives every menu with spatial focus
 *  - settings modal wiring for rows marked data-ui-setting / data-audio-setting
 * Exported as window.PinUI. Everything feature-detects, so the headless smoke test (tiny DOM stub) can load it too.
 * Unity port: replaced by the engine's input-system / UI Toolkit navigation.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const doc = root.document || { getElementById: () => null, createElement: () => ({ style: {}, classList: {} }), body: null };
  const P = () => root.__pinwheel;
  const $ = (id) => doc.getElementById(id);
  const has = (o, k) => o && typeof o[k] === 'function';
  const store = { get(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

  // ------------------------------------------------------------------ icons
  // 24x24 pictograms; drawn black and used as CSS masks so they take the text colour (currentColor).
  const S2 = ' fill="none" stroke-width="2.4"', S3 = ' fill="none" stroke-width="3"';
  const ICONS = {
    pinwheel: '<path d="M12 12V2.5c4.8 0 7.6 3.2 6.4 7.6z"/><path d="M12 12V2.5c4.8 0 7.6 3.2 6.4 7.6z" transform="rotate(120 12 12)"/><path d="M12 12V2.5c4.8 0 7.6 3.2 6.4 7.6z" transform="rotate(240 12 12)"/><circle cx="12" cy="12" r="2.3"/>',
    cash: '<circle cx="12" cy="12" r="9.5"' + S2 + '/><path d="M12 6.2v11.6M15.2 9.4c-.6-1-1.7-1.6-3.2-1.6-1.8 0-3.1.8-3.1 2.2 0 3.1 6.3 1.5 6.3 4.5 0 1.4-1.4 2.2-3.2 2.2-1.5 0-2.6-.6-3.3-1.7"' + S2.replace('2.4', '2') + '/>',
    sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"' + S2 + '/>',
    moon: '<path d="M15.2 2.8a9.2 9.2 0 1 0 6 14.6 7.4 7.4 0 0 1-6-14.6z"/><circle cx="18.6" cy="5.4" r="1.1"/>', // cosmic bowling (Dec 12 2026)
    guests: '<circle cx="8.5" cy="8" r="3.4"/><circle cx="16.8" cy="9" r="2.8"/><path d="M2.5 20.5c0-4.2 2.8-6.8 6-6.8s6 2.6 6 6.8zM15.2 14.3c3.3-.4 6.3 1.3 6.3 6.2h-5.1c0-2.2-.4-4.2-1.2-6.2z"/>',
    heart: '<path d="M12 21C5 15.6 2.4 12.2 2.4 8.5A4.9 4.9 0 0 1 12 6.5a4.9 4.9 0 0 1 9.6 2c0 3.7-2.6 7.1-9.6 12.5z"/>',
    star: '<path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.4-6 3.4 1.3-6.7-5-4.7 6.8-.8z" stroke-width="1.2"/>',
    pause: '<rect x="5" y="4" width="5" height="16" rx="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.6"/>',
    play1: '<path d="M7 4.6v14.8l12-7.4z" stroke-width="1.6"/>',
    play2: '<path d="M3 5v14l9-7zM12 5v14l9-7z" stroke-width="1.6"/>',
    play3: '<path d="M1.5 6v12l7-6zM8.5 6v12l7-6zM15.5 6v12l7-6z" stroke-width="1.4"/>',
    clipboard: '<rect x="4.5" y="4" width="15" height="17.5" rx="2.6"' + S2 + '/><rect x="8.3" y="1.8" width="7.4" height="4.4" rx="1.6"/><path d="M8 11h8M8 15.2h8"' + S2.replace('2.4', '2') + '/>',
    chart: '<rect x="3.5" y="12" width="4.6" height="8.6" rx="1.2"/><rect x="9.7" y="5.5" width="4.6" height="15.1" rx="1.2"/><rect x="15.9" y="9.5" width="4.6" height="11.1" rx="1.2"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"' + S3 + '/>',
    plus: '<path d="M12 4.5v15M4.5 12h15" stroke-width="3.4" fill="none"/>',
    minus: '<path d="M4.5 12h15" stroke-width="3.4" fill="none"/>',
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"' + S3 + '/>',
    search: '<circle cx="10.5" cy="10.5" r="6.4"' + S2 + '/><path d="M15.6 15.6L21 21"' + S3 + '/>',
    undo: '<path d="M8 5.5L3.5 10 8 14.5M4 10h10a4.6 4.6 0 0 1 0 9.2H9.5"' + S3 + '/>',
    close: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"' + S3 + '/>',
    pointer: '<path d="M5 3l14 7.6-6.2 1.8L10.4 19.2z"/>',
    skate: '<path d="M5 4h6v8.5h6.5a3 3 0 0 1 3 3V17H5z"/><circle cx="7.5" cy="20" r="1.9"/><circle cx="17.5" cy="20" r="1.9"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10.5" rx="2.6"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"' + S2 + '/>',
    fun: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.6 7.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm4.6-.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM11 11.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>',
    cup: '<path d="M5 7h14l-1.6 13.6a1.6 1.6 0 0 1-1.6 1.4H8.2a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M4 7h16M13.5 2.5L15 7"' + S2 + '/>',
    leaf: '<path d="M20.5 3.5C9.5 3.5 4 9 4 14.5c0 1.8.5 3 1.3 4C6.2 13 10 9.6 16 8.5c-5 2-8.4 5.6-9.4 11.3 1.5.8 3 1.2 4.6 1.2 5.6 0 9.3-5.2 9.3-17.5z"/>',
    person: '<circle cx="12" cy="7.5" r="4.3"/><path d="M4 21c0-5 3.6-8.2 8-8.2s8 3.2 8 8.2z"/>',
    gear: '<path fill-rule="evenodd" d="M10.2 2h3.6l.6 2.7 1.6.7 2.3-1.5 2.5 2.5-1.5 2.3.7 1.6 2.7.6v3.6l-2.7.6-.7 1.6 1.5 2.3-2.5 2.5-2.3-1.5-1.6.7-.6 2.7h-3.6l-.6-2.7-1.6-.7-2.3 1.5-2.5-2.5 1.5-2.3-.7-1.6L2 13.8v-3.6l2.7-.6.7-1.6-1.5-2.3 2.5-2.5 2.3 1.5 1.6-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>',
    // item pictograms
    lane: '<path d="M7.2 21.5L9 8h6l1.8 13.5z"/><circle cx="12" cy="3.7" r="1.7"/><circle cx="8.9" cy="4.7" r="1.5"/><circle cx="15.1" cy="4.7" r="1.5"/><circle cx="12" cy="17" r="2.1" fill="#000" opacity=".0"/>',
    arcade: '<path fill-rule="evenodd" d="M6 21.5V5a2.4 2.4 0 0 1 2.4-2.4h7.2A2.4 2.4 0 0 1 18 5v16.5zM8.6 5.4v5.4h6.8V5.4zM10.4 15.2a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0z"/>',
    pinball: '<circle cx="12" cy="7.5" r="4.4"/><path d="M4 21l6.2-4.2v-2.3L4 17.4zM20 21l-6.2-4.2v-2.3l6.2 2.9z"/>',
    airhockey: '<rect x="2.6" y="5.8" width="18.8" height="12.4" rx="3.4"' + S2 + '/><circle cx="12" cy="12" r="2.4"/><path d="M12 6v12" stroke-width="1.6" fill="none"/>',
    bumper: '<path d="M2.8 15.4l2-5.6a3.2 3.2 0 0 1 3-2.1h8.4a3.2 3.2 0 0 1 3 2.1l2 5.6v3.4H2.8z"/><circle cx="7.4" cy="19.4" r="2.2"/><circle cx="16.6" cy="19.4" r="2.2"/>',
    claw: '<path d="M12 2.5v7M5.8 12.2c0-1.8 2.8-2.8 6.2-2.8s6.2 1 6.2 2.8M6 12.4l1.6 5.4M18 12.4l-1.6 5.4M12 9.5v8.4"' + S2 + '/>',
    minigolf: '<path d="M8.5 21V3l9.5 4.8-9.5 4.6z"/><ellipse cx="8.5" cy="21" rx="6" ry="1.4"/>',
    laser: '<circle cx="12" cy="12" r="6.8"' + S2 + '/><circle cx="12" cy="12" r="1.8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"' + S2 + '/>',
    photobooth: '<path fill-rule="evenodd" d="M3.4 8a2.2 2.2 0 0 1 2.2-2.2H8L9.6 3.6h4.8L16 5.8h2.4A2.2 2.2 0 0 1 20.6 8v10a2.2 2.2 0 0 1-2.2 2.2H5.6A2.2 2.2 0 0 1 3.4 18zM12 9a3.6 3.6 0 1 0 0 7.2A3.6 3.6 0 0 0 12 9z"/>',
    ballpit: '<circle cx="7.8" cy="15.6" r="4.6"/><circle cx="16.4" cy="15.6" r="4.6"/><circle cx="12" cy="8.2" r="4.6"/>',
    vr: '<path fill-rule="evenodd" d="M6.5 6.5h11A4.5 4.5 0 0 1 22 11v2.6a3.4 3.4 0 0 1-3.4 3.4h-1.2a3 3 0 0 1-2.4-1.2L14 14.6h-4l-1 1.2A3 3 0 0 1 6.6 17H5.4A3.4 3.4 0 0 1 2 13.6V11a4.5 4.5 0 0 1 4.5-4.5zM7.3 10.4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zm9.4 0a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z"/>',
    snack: '<path d="M3 12.4a9 6.4 0 0 1 18 0z"/><rect x="3" y="14" width="18" height="2.6" rx="1.3"/><path d="M4.5 18.4h15a0 0 0 0 1 0 0 3 3 0 0 1-3 2.6H7.5a3 3 0 0 1-3-2.6z"/>',
    pizza: '<path fill-rule="evenodd" d="M12 22L2.8 6.6a15 15 0 0 1 18.4 0zM9.2 8.6a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm5 2.2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>',
    restroom: '<circle cx="7.6" cy="4.8" r="2.5"/><path d="M4.4 8.6h6.4v7H9.4v5.6H6v-5.6H4.4z"/><circle cx="16.4" cy="4.8" r="2.5"/><path d="M16.4 8.6l4 9h-8z"/>',
    gift: '<rect x="3.6" y="9.4" width="16.8" height="11.6" rx="1.6"/><rect x="2.6" y="6" width="18.8" height="4.2" rx="1.6"/><path d="M12 6v15M12 6c-1-3.4-5-3.4-5-1.2 0 1.4 3 1.2 5 1.2zm0 0c1-3.4 5-3.4 5-1.2 0 1.4-3 1.2-5 1.2z" stroke-width="1.6" fill="none"/>',
    trophy: '<path d="M7 3h10v6.4a5 5 0 0 1-10 0z"/><path d="M7 5H3.4c0 4.2 1.6 5.8 4.2 6.2M17 5h3.6c0 4.2-1.6 5.8-4.2 6.2"' + S2.replace('2.4', '2') + '/><path d="M10.8 14.4h2.4v4h-2.4zM7.6 21h8.8l-1.2-3H8.8z"/>',
    shoe: '<path d="M2.6 17.2V11l5.4-2.2 3 3.2h5.6a5 5 0 0 1 5 5v1.6H2.6z"/><path d="M2.6 19.4h18.8" stroke-width="1.8" fill="none"/>',
    drop: '<path d="M12 2.8c3.2 4.2 5.4 7 5.4 10a5.4 5.4 0 0 1-10.8 0c0-3 2.2-5.8 5.4-10z"/>',
    rack: '<circle cx="6.6" cy="8" r="3"/><circle cx="17.4" cy="8" r="3"/><circle cx="12" cy="15" r="3"/><path d="M2.6 20.2h18.8"' + S2.replace('2.4', '2') + '/>',
    party: '<path d="M3 21l5.8-14.6 8.8 8.8z"/><path d="M13 4v.1M19 8v.1M20 14v.1M16 2.8c1 1.4 1 2.6 0 4M18.4 11c1.6-.6 2.8-.4 3.8.6"' + S2 + '/>',
    bench: '<path d="M3 11.2h18v3H3zM5 14.2v6M19 14.2v6M4 6.6h16v3.2H4z"/>',
    bin: '<path d="M6 7.4h12l-1.1 13.8H7.1zM3.6 5.2h16.8M9 5V2.8h6V5"/>',
    scoreboard: '<rect x="2.6" y="4.6" width="18.8" height="12.2" rx="2.2"/><path d="M8 21l1.6-4.2M16 21l-1.6-4.2"' + S2 + '/>',
    fountain: '<path d="M12 2.6c3.2 4.2 5.4 7 5.4 10a5.4 5.4 0 0 1-10.8 0c0-3 2.2-5.8 5.4-10z"/><path d="M3 21h18"' + S3 + '/>',
    neon: '<path d="M12 2.4a6.2 6.2 0 0 0-3.6 11.2V17h7.2v-3.4A6.2 6.2 0 0 0 12 2.4zM9.4 19.6h5.2M10.4 22h3.2"' + S2 + '/>',
    ballreturn: '<path d="M3 15.2h18v3.4H3z"/><circle cx="12" cy="9.6" r="4.2"/>',
    lanetable: '<ellipse cx="12" cy="11" rx="7.5" ry="4.2"/><path d="M11 14h2v6h-2z"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="18" r="2"/>',
    soda: '<path d="M6.6 7.6h10.8l-1.2 13.6H7.8z"/><path d="M12.6 2.6l1.6 5"' + S2 + '/>',
    lounge: '<path d="M4 4h16l-8 9z"/><path d="M12 13v7M8 21h8"' + S2 + '/>', // a cocktail glass (Dec 10 2026)
  };
  const KIND_ICON = { attraction: 'fun', snack: 'snack', decor: 'leaf', shop: 'gift', restroom: 'restroom', party: 'party', prize: 'trophy' };
  const TYPE_ICON = { escape: 'lock', rink: 'skate', shoes: 'shoe', sanitizer: 'drop', ballrack: 'rack', giftshop: 'gift', proshop: 'rack', prizecounter: 'trophy', photobooth: 'photobooth', pizza: 'pizza', soda: 'soda', snack: 'snack', plant: 'leaf', ballreturn: 'ballreturn', lanetable: 'lanetable' };
  const CAT_COLOR = { attractions: '#7b2cbf', amenities: '#e07a1f', decor: '#2f9e6a' };
  function svgUri(inner) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#000" stroke="#000" stroke-linecap="round" stroke-linejoin="round" stroke-width="0.6">' + inner + '</svg>'); }
  function injectIcons() {
    try {
      let css = ''; for (const k of Object.keys(ICONS)) css += `[data-ic="${k}"]{--ic:url("${svgUri(ICONS[k])}")}\n`;
      const st = doc.createElement('style'); st.id = 'ui-icons'; st.textContent = css; if (doc.head && doc.head.appendChild) doc.head.appendChild(st);
    } catch (e) { /* stub DOM */ }
  }
  const iconFor = (type, d) => TYPE_ICON[type] || (ICONS[type] ? type : KIND_ICON[d && d.kind] || 'fun');

  // ------------------------------------------------------------------ settings helpers
  const settings = () => (P() && P().settings) || {};
  const saveSettings = () => { try { root.Platform.saveSettings(settings()); } catch (e) { /* ignore */ } };
  const setting = (k) => { const s = settings(); if (s[k] !== undefined) return s[k]; return k === 'edgePan' ? !!(root.Platform && root.Platform.isSteam) : k === 'uiScale' ? 1 : (k === 'fpsCap' ? 0 : false); };
  let fpsCap = 0, hiDpi = false;
  function applyScale() {
    const s = Math.max(0.8, Math.min(1.5, +setting('uiScale') || 1)), big = !!(doc.body && doc.body.classList && doc.body.classList.contains && doc.body.classList.contains('bigtext'));
    const auto = Math.max(1, Math.min(1.75, Math.min((root.innerWidth || 1600) / 1600, (root.innerHeight || 900) / 900))); // big monitors get a bigger UI automatically
    try { doc.documentElement.style.setProperty('--fs', (16 * s * auto * (big ? 1.14 : 1)).toFixed(2) + 'px'); } catch (e) { /* ignore */ }
    fitCanvas(true);
  }
  function applySetting(k) {
    if (k === 'uiScale') applyScale();
    else if (k === 'fpsCap') fpsCap = +setting('fpsCap') || 0;
    else if (k === 'hiDpi') { hiDpi = !!setting('hiDpi'); fitCanvas(true); }
  }

  // ------------------------------------------------------------------ canvas fills the stage
  let lastW = 0, lastH = 0;
  function fitCanvas(force) {
    const st = $('stage'); if (!st || !has(st, 'getBoundingClientRect') || !P() || !P().resizeView) return;
    const r = st.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = hiDpi ? Math.min(2, root.devicePixelRatio || 1) : 1, w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (!force && w === lastW && h === lastH) return; lastW = w; lastH = h;
    P().resizeView(w, h);
  }

  // ------------------------------------------------------------------ FPS cap (wraps requestAnimationFrame for the game loop)
  (function wrapRaf() {
    if (!root.requestAnimationFrame || root.__rafWrapped) return; root.__rafWrapped = true;
    const raf0 = root.requestAnimationFrame.bind(root); let lastRun = 0;
    root.requestAnimationFrame = function (cb) {
      return raf0(function wrap(t) { if (fpsCap && t - lastRun < 1000 / fpsCap - 1.5) { raf0(wrap); return; } lastRun = t; cb(t); });
    };
    root.__raf0 = raf0;
  })();

  // ------------------------------------------------------------------ pure helpers (unit-tested)
  // Nearest focusable in a direction, scored by distance along the axis plus a penalty for drifting sideways.
  function spatialNext(rects, from, dir) {
    const f = rects[from]; if (!f) return rects.length ? 0 : -1;
    const fc = { x: f.left + f.width / 2, y: f.top + f.height / 2 }; let best = -1, bs = Infinity;
    rects.forEach((r, i) => {
      if (i === from) return; const c = { x: r.left + r.width / 2, y: r.top + r.height / 2 }, dx = c.x - fc.x, dy = c.y - fc.y;
      let along, off;
      if (dir === 'up') { along = -dy; off = Math.abs(dx); } else if (dir === 'down') { along = dy; off = Math.abs(dx); } else if (dir === 'left') { along = -dx; off = Math.abs(dy); } else { along = dx; off = Math.abs(dy); }
      if (along <= 1) return; const sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; }
    });
    return best;
  }
  function matchItem(text, q) { q = (q || '').trim().toLowerCase(); if (!q) return true; const t = (text || '').toLowerCase(); return q.split(/\s+/).every(w => t.includes(w)); }
  function stickCurve(v, dead) { dead = dead === undefined ? 0.18 : dead; const a = Math.abs(v); if (a < dead) return 0; const n = (a - dead) / (1 - dead); return Math.sign(v) * n * n; }
  function bresenham(x0, y0, x1, y1, max) { const out = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, n = 0; for (;;) { if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } out.push([x0, y0]); if (++n >= (max || 60)) break; } return out; }

  // ------------------------------------------------------------------ focus handling: modals, title, credits
  const isShown = (el) => el && !(el.classList && el.classList.contains && el.classList.contains('hidden'));
  function activeRoot() {
    const m = $('modal'), c = $('credits'), t = $('title');
    if (isShown(c)) return c; if (isShown(m)) return $('modalcard'); if (isShown(t)) return t; return null;
  }
  function focusables(rt) {
    if (!rt || !has(rt, 'querySelectorAll')) return [];
    return Array.from(rt.querySelectorAll('button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), summary, [tabindex="0"]')).filter(e => e.offsetParent !== null || e === doc.activeElement);
  }
  let lastOutside = null;
  if (root.addEventListener) root.addEventListener('focusin', (e) => { const rt = activeRoot(); if (!rt || !e.target || !has(rt, 'contains') || !rt.contains(e.target)) lastOutside = e.target; });
  function focusFirst(rt) {
    const list = focusables(rt); if (!list.length) return;
    const pref = list.find(e => e.id === 'm-res' || e.classList.contains('big') && e.id !== 'm-quit') || list[0]; pref.focus();
  }
  // Esc / Backspace / pad B inside a modal: press whichever button means "back" or "close".
  const BACK_IDS = ['m-ok', 'm-res', 'm-back', 'm-close', 'm-cancel', 'credits-ok'];
  function goBack() {
    const rt = activeRoot(); if (!rt) return false;
    if (rt.id === 'title') return false;
    for (const id of BACK_IDS) { const b = has(rt, 'querySelector') ? rt.querySelector('#' + id) : null; if (b && !b.disabled) { if (has(b, 'click') && b.offsetParent !== undefined) b.click(); else if (b.onclick) b.onclick(); else return false; return true; } }
    return false;
  }
  function step(rt, dir) { // sequential focus move (keyboard arrows in menus)
    const list = focusables(rt); if (!list.length) return; let i = list.indexOf(doc.activeElement);
    i = i < 0 ? 0 : (i + dir + list.length) % list.length; list[i].focus();
  }
  function spatialMove(rt, dir) {
    const list = focusables(rt); if (!list.length) return; let i = list.indexOf(doc.activeElement); if (i < 0) { list[0].focus(); return; }
    const rects = list.map(e => e.getBoundingClientRect()), n = spatialNext(rects, i, dir);
    if (n >= 0) { list[n].focus(); if (has(list[n], 'scrollIntoView')) list[n].scrollIntoView({ block: 'nearest' }); }
  }
  function tabsStep(rt, dir) { // LB/RB (and Q/E) cycle tab rows such as the Data screen's tabs
    const tabs = has(rt, 'querySelectorAll') ? Array.from(rt.querySelectorAll('.dtabs button, [role=tab]')) : []; if (tabs.length < 2) return false;
    let i = tabs.findIndex(b => b.classList.contains('on')); i = i < 0 ? 0 : (i + dir + tabs.length) % tabs.length; tabs[i].click();
    const again = Array.from(rt.querySelectorAll('.dtabs button, [role=tab]')); const nb = again[i]; if (nb) nb.focus(); return true;
  }

  // ------------------------------------------------------------------ build panel
  const undoStack = []; let lastSim = null, lastMaxId = 0;
  function trackPlacements() {
    const S = P() && P().sim; if (!S) { undoStack.length = 0; lastSim = null; return; }
    if (S !== lastSim) { lastSim = S; undoStack.length = 0; lastMaxId = S.objects.reduce((m, o) => Math.max(m, o.id), 0); return; }
    for (const o of S.objects) if (o.id > lastMaxId) { lastMaxId = o.id; undoStack.push(o.id); if (undoStack.length > 30) undoStack.shift(); }
  }
  function undoLast() {
    const p = P(), S = p && p.sim; if (!S) return false;
    trackPlacements();
    while (undoStack.length) {
      const id = undoStack.pop(), o = S.objects.find(q => q.id === id); if (!o) continue;
      if (o.uses > 0 || (o.users && o.users.length)) { continue; }
      const paid = o.paid || p.Sim.DEFS[o.type].cost, name = p.Sim.DEFS[o.type].name;
      if (p.Sim.sell(S, id)) { S.cash += paid - Math.floor(paid * 0.5); if (p.sfx) p.sfx('ui'); if (p.toast) p.toast('Undone: ' + name + ' (refunded ' + p.money(paid) + ')'); updateUndoBtn(); return true; }
    }
    if (p.toast) p.toast('Nothing to undo.'); updateUndoBtn(); return false;
  }
  function updateUndoBtn() {
    const b = $('btn-undo'); if (!b) return; const S = P() && P().sim, has1 = !!S && undoStack.some(id => S.objects.some(o => o.id === id && !(o.uses > 0)));
    if (b.disabled !== !has1) b.disabled = !has1;
  }
  function visibleItems() { const body = $('tabbody'); return body && has(body, 'querySelectorAll') ? Array.from(body.querySelectorAll('.item')).filter(b => !(b.classList && b.classList.contains('nomatch'))) : []; }
  function numberHotkeys() { visibleItems().forEach((b, i) => { const k = b.querySelector && b.querySelector('kbd'); if (k) k.textContent = i < 9 ? String(i + 1) : ''; if (k && i >= 9) k.style.display = 'none'; else if (k) k.style.display = ''; }); }
  function decorateItems() {
    const body = $('tabbody'), p = P(); if (!body || !p || !has(body, 'querySelectorAll')) return;
    const DEFS = p.Sim && p.Sim.DEFS;
    body.querySelectorAll('.item').forEach((b) => {
      if (b._deco) return; b._deco = true; const type = b.dataset.type, d = DEFS && DEFS[type]; if (!d) return;
      const tok = doc.createElement('span'); tok.className = 'tok'; tok.style.setProperty('--tc', d.color && d.color !== '#1a0f2e' ? d.color : (CAT_COLOR[d.cat] || '#7b2cbf'));
      tok.innerHTML = `<i class="ic" data-ic="${iconFor(type, d)}"></i><kbd></kbd>`; if (has(b, 'insertBefore')) b.insertBefore(tok, b.firstChild);
      b.title = d.name + ' - ' + d.blurb + ' (Shift+number to pick quickly)';
    });
    applySearch(); numberHotkeys();
  }
  function applySearch() {
    const q = ($('bsearch') && $('bsearch').value) || '', body = $('tabbody'); if (!body || !has(body, 'querySelectorAll')) return;
    let shown = 0, total = 0;
    body.querySelectorAll('.item').forEach(b => { total++; const ok = matchItem(b.textContent, q); b.classList.toggle('nomatch', !ok); if (ok) shown++; });
    const old = body.querySelector && body.querySelector('.emptyres'); if (old && has(old, 'remove')) old.remove();
    if (total && !shown) { const m = doc.createElement('p'); m.className = 'muted emptyres'; m.textContent = 'Nothing here matches "' + q + '". Try another category.'; body.appendChild(m); }
    numberHotkeys();
  }
  function afford() {
    const p = P(), S = p && p.sim, body = $('tabbody'); if (!S || !body || !has(body, 'querySelectorAll')) return;
    body.querySelectorAll('.item').forEach(b => { const t = b.dataset.type; if (!t) return; let cant = false; try { cant = S.cash < p.Sim.costOf(S, t); } catch (e) { /* ignore */ } b.classList.toggle('cant', cant); });
  }
  function pickItem(n) { const it = visibleItems()[n]; if (!it || !P()) return false; if (has(it, 'onclick') || it.onclick) { it.onclick(); return true; } return false; }
  const TABS = ['attractions', 'amenities', 'decor', 'staff'];
  function cycleTab(dir) { const p = P(); if (!p) return; const i = TABS.indexOf(p.tab); const t = TABS[(Math.max(0, i) + dir + TABS.length) % TABS.length]; const b = $('tabs') && $('tabs').querySelector('[data-tab="' + t + '"]'); if (b && has(b, 'onclick') || b && b.onclick) b.onclick(); else p.setTab(t); }
  function nextItem(dir) { const items = visibleItems().filter(b => !(b.classList.contains('locked'))); if (!items.length) return; const p = P(); let i = items.findIndex(b => b.dataset.type === p.tool); i = i < 0 ? (dir > 0 ? 0 : items.length - 1) : (i + dir + items.length) % items.length; items[i].onclick(); }
  let lastBanner = '';
  function refreshBanner() {
    const p = P(), tb = $('toolbanner'), cv = $('view'); if (!tb || !p) return;
    const S = p.sim, t = p.moving ? (S && S.objects.find(o => o.id === p.moving)) : null, type = p.moving ? (t && t.type) : p.tool, d = type && p.Sim.DEFS[type];
    let txt = '';
    if (d && p.mode === 'play') {
      txt = p.moving ? 'Moving ' + d.name + ' (free). Click to drop it.' : 'Placing ' + d.name + ' for ' + p.money(p.Sim.costOf(S, type)) + '. Click or drag to place more.';
      if (p.ghostOk && !p.ghostOk.ok && p.ghostOk.reason) txt += '  Blocked: ' + p.ghostOk.reason;
    }
    if (txt !== lastBanner) { lastBanner = txt; tb.classList.toggle('hidden', !txt); const span = tb.querySelector && tb.querySelector('.tb-txt'); if (span) span.textContent = txt; }
    if (cv && cv.classList) cv.classList.toggle('tool', !!d);
  }

  // ------------------------------------------------------------------ drag-to-place lines
  const drag = { down: false, tx: -999, ty: -999, synth: false };
  function tileAt(cx, cy) {
    const p = P(), cv = $('view'); if (!p || !cv) return null; const r = cv.getBoundingClientRect(), z = p.cam.z;
    if (p.view3d) { const V = p.View3D(), q = V && V.pick(cx, cy); return q ? { x: Math.floor(q.px / 32), y: Math.floor(q.py / 32) } : null; }
    return { x: Math.floor(((cx - r.left) / r.width * cv.width / z + p.cam.x) / 32), y: Math.floor(((cy - r.top) / r.height * cv.height / z + p.cam.y) / 32) };
  }
  function clientOfTile(tx, ty) { const p = P(), cv = $('view'), r = cv.getBoundingClientRect(), z = p.cam.z; if (p.view3d) { const V = p.View3D(), q = V.project((tx + 0.5) * 32, (ty + 0.5) * 32, 0, cv.width, cv.height); return { x: r.left + q.x / cv.width * r.width, y: r.top + q.y / cv.height * r.height }; } return { x: r.left + ((tx + 0.5) * 32 - p.cam.x) * z / cv.width * r.width, y: r.top + ((ty + 0.5) * 32 - p.cam.y) * z / cv.height * r.height }; }
  function fire(type, x, y, extra) { const cv = $('view'); if (!cv || !root.MouseEvent) return; drag.synth = true; try { cv.dispatchEvent(new root.MouseEvent(type, Object.assign({ clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }, extra || {}))); } finally { drag.synth = false; } }
  function dragTo(cx, cy) {
    const p = P(); if (!p || !p.tool || p.moving || !drag.down) return; const t = tileAt(cx, cy); if (!t || (t.x === drag.tx && t.y === drag.ty)) return;
    const path = drag.tx === -999 ? [] : bresenham(drag.tx, drag.ty, t.x, t.y, 40); drag.tx = t.x; drag.ty = t.y;
    for (const [x, y] of path) { const c = clientOfTile(x, y); fire('mousemove', c.x, c.y); if (p.ghostOk && p.ghostOk.ok) fire('mousedown', c.x, c.y); }
    const c = clientOfTile(t.x, t.y); fire('mousemove', c.x, c.y);
  }
  function wireStageEvents() {
    const cv = $('view'); if (!cv || !has(cv, 'addEventListener')) return;
    cv.addEventListener('mousedown', (e) => { if (drag.synth || e.button !== 0) return; drag.down = true; const t = tileAt(e.clientX, e.clientY); if (t) { drag.tx = t.x; drag.ty = t.y; } padMode(false); });
    cv.addEventListener('mousemove', (e) => { if (drag.synth) return; if (drag.down && (e.buttons & 1)) dragTo(e.clientX, e.clientY); });
    root.addEventListener('mouseup', () => { drag.down = false; drag.tx = drag.ty = -999; });
  }

  // ------------------------------------------------------------------ camera: WASD, edge-pan, gamepad
  const held = new Set(); let edgeT = 0; const mpos = { x: -1, y: -1, valid: false };
  const panning = () => { const p = P(); return p && p.mode === 'play' && !p.modalOpen; };
  function panCam(dx, dy) { const p = P(); if (!p) return; p.cam.x += dx; p.cam.y += dy; p.clampCam(); }
  const typing = (t) => t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
  function onKeyDown(e) {
    const p = P(); if (!p) return; padMode(false);
    const k = e.key, lk = typeof k === 'string' && k.length === 1 ? k.toLowerCase() : k, rt = activeRoot();
    if (rt) { // ---- menus and modals
      if (e.target && (e.target.id === 'modalcard' || true)) {
        if (k === 'Tab') { const list = focusables(rt); if (list.length) { const i = list.indexOf(doc.activeElement); const n = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i < 0 || i === list.length - 1 ? 0 : i + 1); if (e.preventDefault) e.preventDefault(); list[n].focus(); } return; }
        if (typing(e.target) && e.target.type !== 'range') { return; }
        if (k === 'Escape' || (k === 'Backspace' && rt.id !== 'title')) { if (rt.id !== 'title') { if (isRebinding(rt)) return; if (goBack() && e.preventDefault) { e.preventDefault(); e.stopPropagation(); } } return; }
        if (k === 'ArrowDown' || k === 'ArrowUp') { if (e.target.tagName === 'SELECT' || e.target.type === 'range') { if (e.preventDefault) e.preventDefault(); } if (e.preventDefault) e.preventDefault(); step(rt, k === 'ArrowDown' ? 1 : -1); return; }
        if ((k === 'q' || k === 'e') && p.modalOpen && tabsStep(rt, k === 'q' ? -1 : 1)) return;
      }
      return;
    }
    if (p.mode !== 'play') return;
    if (typing(e.target)) { if (k === 'Escape' && e.target.id === 'bsearch') { e.target.value = ''; applySearch(); e.target.blur(); if (e.stopPropagation) e.stopPropagation(); } return; }
    if (e.ctrlKey || e.metaKey) { if (lk === 'z') { if (e.preventDefault) e.preventDefault(); undoLast(); } return; }
    if (e.altKey) return;
    if (k === '/' ) { const s = $('bsearch'); if (s) { if (e.preventDefault) e.preventDefault(); s.focus(); } return; }
    if (k === '[' || k === ']') { cycleTab(k === ']' ? 1 : -1); return; }
    const m = /^Digit([1-9])$/.exec(e.code || '');
    if (e.shiftKey && m) { if (e.preventDefault) e.preventDefault(); pickItem(+m[1] - 1); return; }
    if (setting('wasd') && (lk === 'w' || lk === 'a' || lk === 's' || lk === 'd') && !e.shiftKey) {
      const bound = Object.keys(settings().keys || {}).filter(a => settings().keys[a] === lk);
      if (lk === 'd' || !bound.length) { held.add(lk); if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
    }
  }
  const isRebinding = (rt) => !!(rt && has(rt, 'querySelector') && rt.querySelector('[data-rebind]') && Array.from(rt.querySelectorAll('[data-rebind]')).some(b => /Press a key/.test(b.textContent)));
  if (root.addEventListener) {
    root.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('keyup', (e) => { if (typeof e.key === 'string') held.delete(e.key.toLowerCase()); });
    root.addEventListener('blur', () => held.clear());
    root.addEventListener('mousemove', (e) => { if (e.isTrusted === false) return; mpos.x = e.clientX; mpos.y = e.clientY; mpos.valid = true; if (padUsing && (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0)) > 1) padMode(false); });
    root.addEventListener('mousedown', () => padMode(false), true);
    root.addEventListener('resize', () => { applyScale(); });
  }
  if (doc.addEventListener) doc.addEventListener('mouseleave', () => { mpos.valid = false; });

  function edgePan(dt) {
    if (!setting('edgePan') || !panning() || !mpos.valid) { edgeT = 0; return; }
    const st = $('stage'), cv = $('view'); if (!st || !cv) return; const r = st.getBoundingClientRect(), Z = 14;
    if (mpos.x < r.left || mpos.x > r.right || mpos.y < r.top || mpos.y > r.bottom) { edgeT = 0; return; }
    if (doc.elementFromPoint && doc.elementFromPoint(mpos.x, mpos.y) !== cv) { edgeT = 0; return; }
    let vx = 0, vy = 0; if (mpos.x < r.left + Z && mpos.x - r.left >= 0) vx = -1; if (mpos.x > r.right - Z) vx = 1; if (mpos.y < r.top + Z) vy = -1; if (mpos.y > r.bottom - Z) vy = 1;
    if (!vx && !vy) { edgeT = 0; return; }
    edgeT += dt; if (edgeT < 0.25) return; const p = P(); panCam(vx * 620 * dt / p.cam.z, vy * 620 * dt / p.cam.z);
  }
  function keyPan(dt) {
    if (!held.size || !panning()) return; const p = P(), v = 700 * dt / p.cam.z;
    panCam(((held.has('d') ? 1 : 0) - (held.has('a') ? 1 : 0)) * v, ((held.has('s') ? 1 : 0) - (held.has('w') ? 1 : 0)) * v);
  }

  // ------------------------------------------------------------------ gamepad
  let padUsing = false, padPrev = {}, padRep = {}, padCursor = { x: -1, y: -1, init: false }, padA = false, padLast = '';
  const PROMPTS = {
    play: [['a', 'A', 'Place / select'], ['b', 'B', 'Cancel'], ['x', 'X', 'Next item'], ['y', 'Y', 'Data'], ['sh', 'LB RB', 'Category'], ['sh', 'LT RT', 'Zoom'], ['sh', 'Start', 'Menu']],
    menu: [['a', 'A', 'Select'], ['b', 'B', 'Back'], ['sh', 'LB RB', 'Tabs'], ['sh', 'Left/Right', 'Adjust']],
  };
  function padMode(on) {
    if (padUsing === on) return; padUsing = on;
    const pc = $('padcursor'), pr = $('prompts'); if (!on) { if (pc) pc.classList.add('hidden'); if (pr) pr.classList.add('hidden'); padLast = ''; }
    const th = $('t-hint'); if (th) th.textContent = on ? 'D-pad to move, A to pick' : 'Arrow keys or d-pad to move, Enter or A to pick';
  }
  function showPrompts(kind) {
    const pr = $('prompts'); if (!pr) return; if (padLast === kind) return; padLast = kind;
    pr.innerHTML = PROMPTS[kind].map(([c, k, t]) => `<span><span class="pb ${c}">${k}</span>${t}</span>`).join(''); pr.classList.toggle('hidden', kind === 'title');
  }
  function setCursor(x, y) {
    const st = $('stage'), pc = $('padcursor'); if (!st || !pc) return; const r = st.getBoundingClientRect();
    padCursor.x = Math.max(r.left + 2, Math.min(r.right - 2, x)); padCursor.y = Math.max(r.top + 2, Math.min(r.bottom - 2, y));
    pc.style.left = (padCursor.x - r.left) + 'px'; pc.style.top = (padCursor.y - r.top) + 'px'; pc.classList.remove('hidden');
    fire('mousemove', padCursor.x, padCursor.y);
  }
  function getPad() { try { const l = root.navigator && root.navigator.getGamepads ? root.navigator.getGamepads() : []; for (const g of l) if (g && g.connected) return g; } catch (e) { /* ignore */ } return null; }
  function repeating(name, down, dt, first, every) { // returns true on press and on auto-repeat while held
    if (!down) { padRep[name] = 0; return false; } const t = padRep[name]; if (!t) { padRep[name] = 0.0001; return true; }
    padRep[name] = t + dt; if (padRep[name] > first) { padRep[name] -= every; return true; } return false;
  }
  function pollPad(dt) {
    const g = getPad(); if (!g) { if (padUsing) padMode(false); return; }
    const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), ax = (i) => g.axes[i] || 0;
    const now = {}; for (let i = 0; i < 16; i++) now[i] = b(i);
    const edge = (i) => now[i] && !padPrev[i];
    const moved = Math.abs(ax(0)) > 0.4 || Math.abs(ax(1)) > 0.4 || Math.abs(ax(2)) > 0.4 || Math.abs(ax(3)) > 0.4;
    if (!padUsing && (moved || Object.keys(now).some(k => edge(+k)))) padMode(true);
    const p = P(); if (!p) { padPrev = now; return; }
    const rt = activeRoot();
    if (padUsing) {
      if (rt) {
        showPrompts(rt.id === 'title' ? 'title' : 'menu');
        const f = doc.activeElement, isRange = f && f.type === 'range', isSel = f && f.tagName === 'SELECT';
        const dirs = { up: now[12] || ax(1) < -0.55, down: now[13] || ax(1) > 0.55, left: now[14] || ax(0) < -0.55, right: now[15] || ax(0) > 0.55 };
        for (const d of ['up', 'down', 'left', 'right']) {
          if (!repeating('d' + d, dirs[d], dt, 0.38, 0.11)) continue;
          if ((d === 'left' || d === 'right') && (isRange || isSel)) { adjustField(f, d === 'right' ? 1 : -1); continue; }
          spatialMove(rt, d);
        }
        if (edge(0)) { const t = doc.activeElement; if (t && t !== doc.body && rt.contains(t)) { if (t.type === 'range') { /* nothing */ } else t.click(); } else focusFirst(rt); }
        if (edge(1) && rt.id !== 'title') goBack();
        if (edge(4)) tabsStep(rt, -1); if (edge(5)) tabsStep(rt, 1);
      } else if (p.mode === 'play') playPad(g, now, edge, dt, ax);
    }
    padPrev = now;
  }
  function adjustField(f, dir) {
    if (f.type === 'range') { const st = +f.step || Math.max(1, ((+f.max || 100) - (+f.min || 0)) / 20); f.value = String(Math.max(+f.min || 0, Math.min(+f.max || 100, +f.value + dir * st))); f.dispatchEvent(new root.Event('input', { bubbles: true })); f.dispatchEvent(new root.Event('change', { bubbles: true })); }
    else if (f.tagName === 'SELECT') { const n = Math.max(0, Math.min(f.options.length - 1, f.selectedIndex + dir)); if (n !== f.selectedIndex && !f.options[n].disabled) { f.selectedIndex = n; f.dispatchEvent(new root.Event('change', { bubbles: true })); } }
  }
  function playPad(g, now, edge, dt, ax) {
    const p = P(), st = $('stage'); if (!st) return; const r = st.getBoundingClientRect();
    showPrompts('play');
    if (!padCursor.init) { padCursor.init = true; setCursor(r.left + r.width / 2, r.top + r.height / 2); }
    // left stick: cursor
    const lx = stickCurve(ax(0)), ly = stickCurve(ax(1));
    if (lx || ly) { const sp = 820 * dt; setCursor(padCursor.x + lx * sp, padCursor.y + ly * sp); if (padA && p.tool) dragTo(padCursor.x, padCursor.y); }
    else if ($('padcursor').classList.contains('hidden')) setCursor(padCursor.x, padCursor.y);
    // right stick + d-pad: camera
    const rx = stickCurve(ax(2)), ry = stickCurve(ax(3)), dx = (now[15] ? 1 : 0) - (now[14] ? 1 : 0), dy = (now[13] ? 1 : 0) - (now[12] ? 1 : 0), v = 760 * dt / p.cam.z;
    if (rx || ry || dx || dy) panCam((rx + dx) * v, (ry + dy) * v);
    // cursor pushing against the edge also scrolls
    if (lx || ly) { const m = 36, z = p.cam.z; let ex = 0, ey = 0; if (padCursor.x < r.left + m) ex = -1; if (padCursor.x > r.right - m) ex = 1; if (padCursor.y < r.top + m) ey = -1; if (padCursor.y > r.bottom - m) ey = 1; if (ex || ey) panCam(ex * 520 * dt / z, ey * 520 * dt / z); }
    // triggers: zoom (analog buttons 6/7)
    const lt = g.buttons[6] ? g.buttons[6].value : 0, rtv = g.buttons[7] ? g.buttons[7].value : 0;
    if (lt > 0.3 || rtv > 0.3) { const f = Math.pow(1.9, ((rtv > 0.3 ? 1 : 0) - (lt > 0.3 ? 1 : 0)) * dt); const cv = $('view'); const rr = cv.getBoundingClientRect(); const px = (padCursor.x - rr.left) / rr.width * cv.width, py = (padCursor.y - rr.top) / rr.height * cv.height; const c = p.cam; const wx = c.x + px / c.z, wy = c.y + py / c.z; c.z *= f; p.clampCam(); c.x = wx - px / c.z; c.y = wy - py / c.z; p.clampCam(); }
    // buttons
    if (edge(0)) { padA = true; fire('mousemove', padCursor.x, padCursor.y); const t = tileAt(padCursor.x, padCursor.y); if (t) { drag.tx = t.x; drag.ty = t.y; } drag.down = true; fire('mousedown', padCursor.x, padCursor.y); }
    if (!now[0] && padA) { padA = false; drag.down = false; drag.tx = drag.ty = -999; }
    if (edge(1)) { if (p.moving || p.tool) p.cancelTool(); else if (p.sel) p.sel = null; else p.pauseMenu(); }
    if (edge(2)) nextItem(1);
    if (edge(3)) { const bd = $('btn-data'); if (bd) bd.click(); }
    if (edge(4)) cycleTab(-1); if (edge(5)) cycleTab(1);
    if (edge(9)) p.pauseMenu();
    if (edge(8)) p.setSpeed(p.speed === 0 ? 1 : 0);
    if (edge(10)) undoLast();
    if (edge(11)) p.fitView();
  }

  // ------------------------------------------------------------------ settings modal wiring + other DOM observers
  function bindSettings(card) {
    if (!card || !has(card, 'querySelectorAll')) return;
    card.querySelectorAll('[data-ui-setting]').forEach((el) => {
      if (el._uiBound) return; el._uiBound = true; const key = el.dataset.uiSetting, kind = el.dataset.kind, cur = setting(key);
      if (kind === 'bool') el.checked = !!cur; else if (kind === 'number') el.value = String(cur); else if (cur !== undefined && cur !== false) el.value = String(cur);
      const apply = () => { const v = kind === 'bool' ? el.checked : kind === 'number' ? +el.value : el.value; settings()[key] = v; saveSettings(); applySetting(key); showVal(card, key, v, el); };
      el.addEventListener(el.type === 'range' ? 'input' : 'change', apply);
      if (el.type === 'range') el.addEventListener('change', () => { if (P() && P().sfx) P().sfx('ui'); });
    });
    card.querySelectorAll('[data-audio-setting]').forEach((el) => {
      if (el._uiBound) return; el._uiBound = true; const key = el.dataset.audioSetting;
      el.addEventListener('input', () => { settings()[key] = +el.value; saveSettings(); showVal(card, key, +el.value, el); });
      el.addEventListener('change', () => { if (P() && P().sfx) P().sfx('ui'); });
    });
  }
  function showVal(card, key, v, el) { const lab = card.querySelector('[data-val-for="' + key + '"]'); if (lab) lab.textContent = lab.dataset.fmt === 'pct' ? Math.round(v * 100) + '%' : String(v); }

  function wireTitle() {
    const cr = $('t-credits'), ok = $('credits-ok'), c = $('credits');
    if (cr) cr.onclick = () => { if (P() && P().sfx) P().sfx('ui'); if (c) c.classList.remove('hidden'); if (ok) ok.focus(); };
    if (ok) ok.onclick = () => { if (P() && P().sfx) P().sfx('ui'); if (c) c.classList.add('hidden'); if (cr) cr.focus(); };
  }
  function onTitleShown() { setTimeout(() => { if (!isShown($('title')) || isShown($('modal'))) return; const cont = $('t-continue'), nw = $('t-new'); const pick = cont && cont.style && cont.style.display !== 'none' && cont.offsetParent !== null ? cont : nw; if (pick && has(pick, 'focus')) pick.focus(); }, 120); }

  let lastModalShown = false;
  function observe() {
    if (typeof root.MutationObserver !== 'function') return;
    const mo = (target, opts, fn) => { if (target && has(target, 'getBoundingClientRect')) new root.MutationObserver(fn).observe(target, opts); };
    mo($('modalcard'), { childList: true }, () => { bindSettings($('modalcard')); const rt = activeRoot(); if (rt && rt.id === 'modalcard' && padUsing) { /* focus already set by game */ } });
    mo($('modal'), { attributes: true, attributeFilter: ['class'] }, () => {
      const shown = isShown($('modal'));
      if (shown && !lastModalShown) { const rt = $('modalcard'); const res = rt.querySelector('#m-res'); const list = focusables(rt); const pick = res || list[0]; if (pick) pick.focus(); rt.scrollTop = 0; }
      if (!shown && lastModalShown && lastOutside && has(lastOutside, 'focus') && doc.contains && doc.contains(lastOutside) && !isShown($('title')) ) lastOutside.focus();
      lastModalShown = shown;
    });
    mo($('title'), { attributes: true, attributeFilter: ['class'] }, () => { if (isShown($('title'))) onTitleShown(); });
    mo($('tabbody'), { childList: true }, decorateItems);
    if (doc.body) new root.MutationObserver(() => applyScale()).observe(doc.body, { attributes: true, attributeFilter: ['class'] });
    if (typeof root.ResizeObserver === 'function' && $('stage')) new root.ResizeObserver(() => fitCanvas()).observe($('stage'));
  }

  // body classes the stylesheet keys off: on-title (full-screen scene, no HUD), tooling (banner replaces the hint), padmode (prompts bar is up)
  function syncBody() {
    const b = doc.body, p = P(); if (!b || !b.classList || !p) return;
    b.classList.toggle('on-title', p.mode !== 'play'); b.classList.toggle('padmode', !!padUsing);
    b.classList.toggle('tooling', !!(p.tool || p.moving) && p.mode === 'play');
    if (lastMode !== p.mode) { lastMode = p.mode; fitCanvas(true); }
  }
  let lastMode = null;

  // ------------------------------------------------------------------ compact layout (phones): dock, drawers, touch
  // The floor gets the screen. #left (build) and #right (goals + inspector) are drawers opened from a two-button dock;
  // picking a build item closes the build drawer so the next tap lands on the floor, and selecting something on the
  // floor opens the inspector. One finger drags the view, two fingers pinch to zoom. CSS decides when it is compact.
  const compact = () => !!(root.matchMedia && root.matchMedia('(max-width: 760px), (max-height: 520px), (orientation: portrait) and (max-width: 1100px)').matches);
  let dockEl = null, lastSel = null, lastTool = null;
  function setDock(which) {
    const b = doc.body; if (!b || !b.classList) return;
    b.classList.toggle('dock-left', which === 'left'); b.classList.toggle('dock-right', which === 'right');
    if (dockEl) dockEl.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x.dataset.dock === which); x.setAttribute('aria-expanded', x.dataset.dock === which ? 'true' : 'false'); });
  }
  const dockOpen = () => { const b = doc.body; return b && b.classList ? (b.classList.contains('dock-left') ? 'left' : b.classList.contains('dock-right') ? 'right' : '') : ''; };
  function setupDock() {
    if (!doc.body || !has(doc, 'createElement') || $('dock')) return;
    dockEl = doc.createElement('nav'); dockEl.id = 'dock'; dockEl.setAttribute('aria-label', 'Panels');
    dockEl.innerHTML = '<button type="button" data-dock="left" data-ic="fun" aria-controls="left" aria-expanded="false">Build</button><button type="button" data-dock="right" data-ic="star" aria-controls="right" aria-expanded="false">Goals</button>';
    if (has(doc.body, 'appendChild')) doc.body.appendChild(dockEl);
    dockEl.querySelectorAll('button').forEach(x => { x.onclick = () => { const w = x.dataset.dock; setDock(dockOpen() === w ? '' : w); if (P() && P().sfx) P().sfx('ui'); }; });
  }
  function dockTick() {
    const p = P(); if (!p || !dockEl) return;
    if (!compact() || p.mode !== 'play') { if (dockOpen()) setDock(''); return; }
    if (p.tool && p.tool !== lastTool && dockOpen() === 'left') setDock(''); // picked something to build: show the floor
    lastTool = p.tool;
    const sel = p.sel ? p.sel.kind + p.sel.id : null;
    if (sel && sel !== lastSel && !p.tool && !p.moving && p.sel.kind !== 'staff' && !(root.FunZoneUI && root.FunZoneUI.ownsSel(p.sel))) setDock('right'); // a worker (and a Fun zone attraction) has his own card over the floor (Dec 9 2026)
    lastSel = sel;
  }
  function wireTouch() {
    const cv = $('view'); if (!cv || !has(cv, 'addEventListener')) return;
    if (cv.style) cv.style.touchAction = 'none';
    // Dec 8 2026 (Andy: "sometimes the controls go a little crazy and I can't get the game centered"). Two causes fixed
    // here: (1) lifting one finger of a pinch carried on as a one-finger drag measured from where the OTHER finger
    // started, so the view jumped; now the gesture starts again from the fingers still down whenever their number
    // changes. (2) The pinch zoomed between 0.35x and 3x but the camera only allows its own limits, so past them the
    // point under the fingers slid away; now the zoom is held to the camera's limits before the view is anchored.
    let t0 = null;
    const pts = (e) => Array.from(e.touches || []).map(q => ({ x: q.clientX, y: q.clientY }));
    const anchor = (e, moved) => { const p = P(), a = pts(e); t0 = a.length ? { a, n: a.length, cx: p.cam.x, cy: p.cam.y, z: p.cam.z, moved: !!moved, d: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 } : null; };
    cv.addEventListener('touchstart', (e) => {
      const p = P(); if (!p || p.mode !== 'play') return;
      if (dockOpen() && compact()) setDock('');
      if (p.stopGlide) p.stopGlide();
      anchor(e, t0 && t0.moved);
    }, { passive: true });
    cv.addEventListener('touchmove', (e) => {
      const p = P(); if (!p || !t0 || p.mode !== 'play') return;
      const a = pts(e), r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
      if (a.length !== t0.n) { anchor(e, true); return; } // a finger landed or lifted: carry on from here, no jump
      if (a.length >= 2 && t0.d) {
        const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2 - r.left, my = (a[0].y + a[1].y) / 2 - r.top;
        const lo = p.zmin || 0.35, hi = p.zmax || 3, z = Math.max(lo, Math.min(hi, t0.z * d / Math.max(1, t0.d))), wx = t0.cx + (t0.a[0].x + t0.a[1].x - 2 * r.left) / 2 * k / t0.z, wy = t0.cy + (t0.a[0].y + t0.a[1].y - 2 * r.top) / 2 * k / t0.z;
        p.cam.z = z; p.cam.x = wx - mx * k / z; p.cam.y = wy - my * k / z; t0.moved = true; // the point between the fingers stays under them (and the pinch also pans)
      } else if (a.length === 1 && !p.tool && !p.moving) {
        const dx = a[0].x - t0.a[0].x, dy = a[0].y - t0.a[0].y;
        if (Math.abs(dx) + Math.abs(dy) > 10) t0.moved = true;
        if (t0.moved) { p.cam.x = t0.cx - dx * k / p.cam.z; p.cam.y = t0.cy - dy * k / p.cam.z; }
      }
      if (t0.moved) { if (e.cancelable) e.preventDefault(); if (p.clampCam) p.clampCam(); } // a drag is not a tap
    }, { passive: false });
    const lift = (e) => { if (e.touches && e.touches.length) anchor(e, true); else t0 = null; };
    cv.addEventListener('touchend', lift, { passive: true }); cv.addEventListener('touchcancel', lift, { passive: true });
  }

  // ------------------------------------------------------------------ main UI loop
  let lastT = 0, slow = 0;
  function loop(t) {
    const dt = Math.min(0.1, (t - (lastT || t)) / 1000); lastT = t;
    try {
      syncBody(); pollPad(dt); keyPan(dt); edgePan(dt); dockTick();
      slow -= dt; if (slow <= 0) { slow = 0.15; trackPlacements(); updateUndoBtn(); refreshBanner(); afford(); const gs = $('goalsum'), S = P() && P().sim; if (gs && S) gs.textContent = S.stars + '/5 stars'; }
    } catch (e) { if (root.console && !loop.warned) { loop.warned = true; console.warn('ui loop', e); } }
    schedule();
  }
  function schedule() { const h = setTimeout(() => loop(performance.now()), 16); if (h && h.unref) h.unref(); } // own timer: never competes with the game's requestAnimationFrame loop

  function init() {
    injectIcons();
    fpsCap = +setting('fpsCap') || 0; hiDpi = !!setting('hiDpi'); applyScale();
    const s = $('bsearch'); if (s && has(s, 'addEventListener')) s.addEventListener('input', applySearch);
    const undo = $('btn-undo'); if (undo) undo.onclick = () => undoLast();
    const tc = $('tb-cancel'); if (tc) tc.onclick = () => { if (P()) P().cancelTool(); };
    const gb = $('goalsbox'), gt = $('goalstoggle');
    if (gb && gt && has(gt, 'addEventListener')) {
      const setOpen = (o) => { gb.classList.toggle('collapsed', !o); gt.setAttribute('aria-expanded', o ? 'true' : 'false'); store.set('pinwheel_goals_open', o ? '1' : '0'); };
      if (store.get('pinwheel_goals_open') === '0') { gb.classList.add('collapsed'); gt.setAttribute('aria-expanded', 'false'); }
      gt.addEventListener('click', () => setOpen(gb.classList.contains('collapsed')));
    }
    wireTitle(); wireStageEvents(); observe(); decorateItems(); setupDock(); wireTouch(); fitCanvas(true);
    if (isShown($('title'))) onTitleShown();
    schedule();
  }
  try { init(); } catch (e) { if (root.console) console.warn('ui init', e); }

  root.PinUI = { ICONS, spatialNext, matchItem, stickCurve, bresenham, undoLast, pickItem, cycleTab, applySearch, goBack, fitCanvas, bindSettings, tileAt, get undoCount() { return undoStack.length; }, trackPlacements, focusables, decorateItems, activeRoot, onKeyDown };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PinUI;
})(typeof window !== 'undefined' ? window : globalThis);
