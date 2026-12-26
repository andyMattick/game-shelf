/* Neoterica utilities: safe storage, seeded RNG, DOM helpers, tooltips (hover + long-press), tap-twice confirm, toasts. */
var U = (function () {
  var U = {};
  U.$ = function (id) { return document.getElementById(id); };
  U.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  U.money = function (n) { n = Math.round(n); return (n < 0 ? '−₵' : '₵') + Math.abs(n).toLocaleString('en-US'); };
  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.pct = function (v) { return Math.round(v) + '%'; };

  /* ---- storage: every call wrapped in try/catch; a memory fallback keeps the game running without storage ---- */
  var mem = {};
  U.store = {
    ok: (function () { try { var k = '__neo_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
    get: function (k) { var raw = null; try { raw = localStorage.getItem(k); } catch (e) { raw = null; } if (raw == null && mem[k] != null) raw = mem[k]; if (raw == null) return null; try { return JSON.parse(raw); } catch (e) { return null; } },
    set: function (k, v) { var s; try { s = JSON.stringify(v); } catch (e) { return false; } mem[k] = s; for (var i = 0; i < 2; i++) { try { localStorage.setItem(k, s); return true; } catch (e) { /* retry once */ } } return false; },
    del: function (k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { } }
  };

  /* ---- seeded RNG (mulberry32). State lives in the save so reloading cannot re-roll outcomes. ---- */
  U.rng = function (G) { var t = (G.seed = (G.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  U.pick = function (G, arr) { return arr[Math.floor(U.rng(G) * arr.length)]; };
  U.newSeed = function () { return (Math.floor(Math.random() * 2147483647) ^ (Date.now() & 0x7fffffff)) | 0; };

  /* ---- toasts (short notices; anything important also goes to the cycle log) ---- */
  U.toast = function (msg, kind, ms) {
    var box = U.$('toasts'); if (!box) return;
    var d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.innerHTML = msg; box.appendChild(d);
    setTimeout(function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 400); }, ms || 2400);
  };

  /* ---- tap-twice confirm: first tap arms the button, second tap acts. No browser dialogs. ---- */
  U.armed = function (btn, label, fn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (btn._armed) { btn._armed = false; clearTimeout(btn._t); btn.style.minHeight = btn.style.minWidth = ''; fn(); return; }
      /* keep the button its full size while armed, so the second tap lands on it and not on the button below (Sherlock: shrinking confirm target) */
      btn.style.minHeight = btn.offsetHeight + 'px'; btn.style.minWidth = btn.offsetWidth + 'px';
      btn._armed = true; btn._old = btn.innerHTML; btn.innerHTML = label; btn.classList.add('arm');
      if (window.SFX) SFX.tick();
      btn._t = setTimeout(function () { btn._armed = false; btn.innerHTML = btn._old; btn.classList.remove('arm'); btn.style.minHeight = btn.style.minWidth = ''; }, 3200);
    });
  };

  /* ---- tooltips: any element with data-tip. Hover on mouse; long-press (or tap on .tipbtn icons) on touch. ---- */
  U.tipAttr = function (t) { return ' data-tip="' + U.esc(t) + '"'; };
  var tipEl = null, pressT = null, tipOwner = null;
  function showTip(target, x, y) {
    var t = target.getAttribute('data-tip'); if (!t) return;
    tipEl = tipEl || U.$('tip'); if (!tipEl) return;
    tipEl.innerHTML = t; tipEl.style.display = 'block'; tipOwner = target;
    var r = target.getBoundingClientRect(), root = U.$('app').getBoundingClientRect();
    var flipped = document.body.classList.contains('flipped');
    var tw = tipEl.offsetWidth, th = tipEl.offsetHeight, W = flipped ? root.height : root.width, H = flipped ? root.width : root.height;
    var lx, ly;
    if (x != null) { var p = U.toLocal(x, y); lx = p.x; ly = p.y; }
    else { var c = U.toLocal(r.left + r.width / 2, r.top + r.height / 2); lx = c.x; ly = c.y; }
    var left = U.clamp(lx - tw / 2, 6, W - tw - 6), top = ly - th - 18; if (top < 6) top = ly + 22;
    tipEl.style.left = left + 'px'; tipEl.style.top = U.clamp(top, 6, H - th - 6) + 'px';
  }
  U.hideTip = function () { if (tipEl) tipEl.style.display = 'none'; tipOwner = null; };
  U.showTipAt = function (html, x, y) { tipEl = tipEl || U.$('tip'); var fake = document.createElement('span'); fake.setAttribute('data-tip', html); showTip(fake, x, y); };
  /* convert a page point to app-local coordinates (handles the Flip rotation) */
  U.toLocal = function (x, y) {
    var app = U.$('app'), r = app.getBoundingClientRect();
    if (document.body.classList.contains('flipped')) { return { x: y - r.top, y: r.right - x }; }
    return { x: x - r.left, y: y - r.top };
  };
  U.initTips = function () {
    document.addEventListener('mouseover', function (e) { if (e.pointerType === 'touch') return; var t = e.target.closest && e.target.closest('[data-tip]'); if (t && t !== tipOwner && !U.touching) showTip(t); else if (!t && tipOwner && tipOwner.isConnected) U.hideTip(); });
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return; U.touching = true;
      var t = e.target.closest && e.target.closest('[data-tip]'); clearTimeout(pressT);
      if (!t) { U.hideTip(); return; }
      if (t.classList.contains('tipbtn')) { showTip(t); return; }
      pressT = setTimeout(function () { showTip(t); t._tipShown = true; }, 420);
    }, true);
    document.addEventListener('pointerup', function () { clearTimeout(pressT); }, true);
    document.addEventListener('pointercancel', function () { clearTimeout(pressT); }, true);
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); if (t && t._tipShown) { t._tipShown = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('#app')) e.preventDefault(); });
    document.addEventListener('scroll', U.hideTip, true);
  };
  return U;
})();
