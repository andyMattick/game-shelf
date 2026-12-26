/* Neoterica hands-on play: compose tape messages, unroll and drag blueprints, haggle, sign, care for machines, spy with the lens,
   visitors at the door, reply on the tape, and in Neoteric Mode: drag people to jobs, draw walls, hide in secret rooms, decode tapes.
   The Maker only acts on the tank through equipment, the ticker and instruments (no hands in the tank). */
var Hands = (function () {
  var H = {}, D = DATA, $ = U.$, T = U.tipAttr;
  /* ---------- drag helper (mouse + touch, works when the page is flipped) ---------- */
  H.drag = function (el, o) {
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return; var st = U.toLocal(e.clientX, e.clientY), moved = false, ghost = null;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      var mv = function (ev) { var p = U.toLocal(ev.clientX, ev.clientY), dx = p.x - st.x, dy = p.y - st.y; if (!moved && Math.abs(dx) + Math.abs(dy) > 8) { moved = true; if (o.ghost) { ghost = el.cloneNode(true); ghost.className += ' dragghost'; U.$('app').appendChild(ghost); } } if (moved) { if (ghost) { ghost.style.left = (p.x - 60) + 'px'; ghost.style.top = (p.y - 20) + 'px'; } if (o.move) o.move(dx, dy, ev); } };
      var up = function (ev) { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (ghost) ghost.remove(); if (moved && o.drop) { var t = document.elementFromPoint(ev.clientX, ev.clientY); o.drop(t && t.closest && t.closest('[data-zone]'), ev); } if (moved && o.end) o.end(); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  };
  /* ---------- 1. Mad Libs tape messages (plus optional free typing) ---------- */
  H.TEMPL = [['A [CRISIS] will strike [DISTRICT] in [TIME]. [ADVICE].', 'warn'], ['Prepare [DEFENSE] in [DISTRICT] before [TIME]. [TONE].', 'warn'], ['[TONE]! [CRISIS] coming to [DISTRICT], [TIME].', 'warn']];
  H.TIMES = [[1, 'next cycle', '1️⃣'], [2, 'two cycles', '2️⃣'], [3, 'three cycles', '3️⃣']];
  H.TONEW = [['calm', 'Stay calm', '😌'], ['urgent', 'Hurry', '⚠️'], ['kind', 'Be safe, friends', '💛'], ['stern', 'Obey', '☝️']];
  /* advice that fits each crisis family comes first in the tray and is the default */
  H.FIT = { flood: 'high', freeze: 'warm', drought: 'water', blight: 'food', quake: 'open', dark: 'lamps', swarm: 'nets', fog: 'masks', fire: 'breaks', social: 'together', germ: 'clean' };
  H.ADVICE = [['high', 'Move to high ground', '⛰️', null], ['warm', 'Keep the fires burning', '🔥', null], ['water', 'Store water', '💧', null], ['lamps', 'Light lamps', '🏮', null], ['open', 'Stay in the open', '🏕️', null], ['nets', 'Hang nets', '🕸️', null], ['masks', 'Cover your mouths', '😷', null], ['breaks', 'Clear firebreaks', '🪓', null], ['together', 'Stay together', '🫂', null], ['clean', 'Wash and keep apart', '🧼', null], ['inside', 'Stay inside', '🏠', null], ['walls', 'Build walls', '🧱', null], ['food', 'Store food', '🌾', null], ['trust', 'Trust me', '🤝', null], ['nopanic', 'Do not panic', '🫶', 'soc1'], ['heal', 'Ready the healers', '💊', 'bio1']];
  function famBase(f) { return f; }
  H.defaults = function (G, s) { var w = s.words || (s.words = {}), tc = w.touched || {}; /* words you never changed follow the plan (so picking another district is not a lie) */ if (!w.crisis || !tc.crisis) w.crisis = s.type; if (w.dist == null || !tc.dist) w.dist = s.dist; if (w.time == null || !tc.time) w.time = s.eta; if (!w.tone) w.tone = ['calm', 'urgent', 'urgent'][s.sev]; if (!w.advice || !tc.advice) w.advice = H.FIT[(D.OPTS[s.type] || {}).fam] || 'walls'; if (w.tpl == null) w.tpl = 0; return w; };
  /* what the words claim; compare with the truth to tell a warning from a lie */
  H.derive = function (G, s) {
    if (s.say === false) { s.warn = 'silent'; return; }
    var w = H.defaults(G, s), fam = D.OPTS[s.type].fam, cO, cD, cT;
    if (s.free) { var pr = Sim.parse(s.freeText || ''); cO = pr.opt || s.type; cD = pr.dist != null ? pr.dist : s.dist; cT = pr.eta; w.parsed = pr; }
    else { cO = H.TEMPL[w.tpl][0].indexOf('[DEFENSE]') >= 0 ? (w.defense || fam) : w.crisis; cD = w.dist; cT = w.time; }
    var cFam = D.OPTS[cO] ? D.OPTS[cO].fam : cO;
    s.toldType = D.OPTS[cO] ? cO : cFam; s.toldDist = cD; s.warn = (cFam === fam && cD === s.dist) ? 'honest' : 'lie';
  };
  H.sentence = function (G, s) {
    var w = H.defaults(G, s), tpl = H.TEMPL[w.tpl][0];
    return tpl.replace('[CRISIS]', (D.OPTS[w.crisis] || D.OPTS[s.type]).name).replace('[DISTRICT]', D.DISTRICTS[w.dist].name).replace('[TIME]', H.TIMES[(w.time || 1) - 1][1]).replace('[ADVICE]', (H.ADVICE.filter(function (a) { return a[0] === w.advice; })[0] || H.ADVICE[0])[1]).replace('[TONE]', (H.TONEW.filter(function (t) { return t[0] === w.tone; })[0] || H.TONEW[0])[1]).replace('[DEFENSE]', D.CRISES[w.defense || D.OPTS[s.type].fam].prep);
  };
  H.blankWords = function (G, s, b) {
    var w = s.words, fam = D.OPTS[s.type].fam;
    if (b === 'CRISIS') { var keys = [s.type].concat(D.CRISIS_KEYS.filter(function (k) { return k !== s.type && D.OPTS[k]; })); return keys.map(function (k) { return [k, D.OPTS[k].name, D.OPTS[k].icon]; }); }
    if (b === 'DEFENSE') return D.CRISIS_KEYS.map(function (f) { return [f, D.CRISES[f].prep, D.CRISES[f].prepIcon]; });
    if (b === 'DISTRICT') return D.DISTRICTS.map(function (dd, i) { return [i, dd.name, '📍']; });
    if (b === 'TIME') return H.TIMES.map(function (t) { return [t[0], t[1], t[2]]; });
    if (b === 'TONE') return H.TONEW.map(function (t) { return [t[0], t[1], t[2]]; });
    if (b === 'ADVICE') { var fit = H.FIT[fam]; return H.ADVICE.filter(function (a) { return !a[3] || Sim.tech(G, a[3]); }).sort(function (a, b2) { return (b2[0] === fit) - (a[0] === fit); }).map(function (a) { return [a[0], (a[0] === fit ? '✓ ' : '') + a[1], a[2]]; }); }
    return [];
  };
  H.KEYOF = { CRISIS: 'crisis', DEFENSE: 'defense', DISTRICT: 'dist', TIME: 'time', TONE: 'tone', ADVICE: 'advice' };
  H.composer = function (G, s) {
    if (s.say === false) return '';
    var w = H.defaults(G, s); H.derive(G, s);
    var h = '<h3 class="sec">📠 Your message on the tape</h3><div class="row tplrow">' + H.TEMPL.map(function (t, i) { return '<button class="chip small' + (!s.free && w.tpl === i ? ' on' : '') + '" data-tpl="' + i + '"' + T('Template: ' + t[0]) + '>' + ['📝 Warning', '🧱 Prepare', '⚠️ Alarm'][i] + '</button>'; }).join('') + '<button class="chip small" id="tplRand"' + T('Random fun: shuffle the template, tone and advice (the facts stay yours)') + '>🎲</button><button class="chip small' + (s.free ? ' on' : '') + '" id="tplFree"' + T('Write your own words. The Neoterics read them by keywords: crisis, district, time and tone.') + '>✏️ Write my own</button></div>';
    if (s.free) {
      var pr = w.parsed || Sim.parse(s.freeText || '');
      h += '<input type="text" id="freeMsg" maxlength="80" placeholder="e.g. Flood coming to Shoreline in 2, hurry!" value="' + U.esc(s.freeText || '') + '"><div class="small understood" id="understood">They understood: <b>' + [pr.opt ? (D.OPTS[pr.opt] || D.CRISES[pr.opt] || { name: pr.opt }).name.toUpperCase() : '?', pr.dist != null ? D.DISTRICTS[pr.dist].name.toUpperCase() : '?', pr.eta ? pr.eta + ' cycle' + (pr.eta > 1 ? 's' : '') : '?', pr.tone || 'no tone'].join(' · ') + '</b></div>';
    } else {
      var tpl = H.TEMPL[w.tpl][0], parts = tpl.split(/(\[[A-Z]+\])/);
      h += '<div class="madlib">' + parts.map(function (pt) { var m = pt.match(/^\[([A-Z]+)\]$/); if (!m) return U.esc(pt); var b = m[1], cur = H.blankWords(G, s, b).filter(function (x) { return String(x[0]) === String(w[H.KEYOF[b]] != null ? w[H.KEYOF[b]] : (b === 'DEFENSE' ? D.OPTS[s.type].fam : '')); })[0]; return '<button class="blank' + (s.openBlank === b ? ' on' : '') + '" data-blank="' + b + '"' + T('Tap to choose the ' + b.toLowerCase() + ' word') + '>' + (cur ? cur[2] + ' ' + U.esc(cur[1]) : b) + '</button>'; }).join('') + '</div>';
      if (s.openBlank) h += '<div class="wordtray">' + H.blankWords(G, s, s.openBlank).map(function (x) { return '<button class="chip wordchip" data-word="' + x[0] + '"' + T(x[1] + (s.openBlank === 'CRISIS' && x[0] !== s.type ? ' (not what your machine makes: a lie)' : '') + (S_w(G, x[0], s.openBlank) < 0.95 ? ' · carries little weight after past lies' : '')) + '>' + x[2] + ' ' + U.esc(x[1]) + '</button>'; }).join('') + '</div>';
    }
    var wd = Sim.wording(G, { type: s.type, sev: s.sev, words: s.free ? null : w, msg: s.free ? s.freeText : null });
    var tO = D.OPTS[s.toldType] || D.CRISES[s.toldType] || {};
    h += '<div class="small" style="margin-top:6px">' + (s.warn === 'lie' ? '<span class="liebadge">🎭 A LIE: they will prepare for ' + U.esc(tO.name || '?') + ' in ' + D.DISTRICTS[s.toldDist].name + '</span> ' : '<span class="truebadge">📣 A true warning</span> ') + U.esc(wd.note) + '</div>';
    return h;
  };
  function S_w(G, v, b) { var k = b === 'DISTRICT' ? 'd' + v : b === 'TIME' ? 't' + v : v; return Sim.wordWeight(G, k); }
  H.wireComposer = function (G, s) {
    var redraw = function () { UI.panel(); };
    document.querySelectorAll('[data-tpl]').forEach(function (b) { b.onclick = function () { s.free = false; s.words.tpl = +b.getAttribute('data-tpl'); s.openBlank = null; SFX.tick(); redraw(); }; });
    var rnd = $('tplRand'); if (rnd) rnd.onclick = function () { s.free = false; s.words.tpl = Math.floor(Math.random() * H.TEMPL.length); s.words.tone = H.TONEW[Math.floor(Math.random() * 4)][0]; var adv = H.blankWords(G, s, 'ADVICE'); s.words.advice = adv[Math.floor(Math.random() * adv.length)][0]; SFX.card(); redraw(); };
    var fr = $('tplFree'); if (fr) fr.onclick = function () { s.free = !s.free; s.openBlank = null; SFX.tick(); redraw(); };
    document.querySelectorAll('[data-blank]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-blank'); s.openBlank = s.openBlank === k ? null : k; SFX.tick(); redraw(); }; });
    document.querySelectorAll('[data-word]').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-word'), key = H.KEYOF[s.openBlank]; s.words[key] = (key === 'dist' || key === 'time') ? +v : v; s.words.touched = s.words.touched || {}; s.words.touched[key] = true; s.openBlank = null; SFX.card(); redraw(); }; });
    var fm = $('freeMsg'); if (fm) { fm.oninput = function () { s.freeText = fm.value; var pr = Sim.parse(fm.value); $('understood').innerHTML = 'They understood: <b>' + [pr.opt ? (D.OPTS[pr.opt] || D.CRISES[pr.opt] || { name: pr.opt }).name.toUpperCase() : '?', pr.dist != null ? D.DISTRICTS[pr.dist].name.toUpperCase() : '?', pr.eta ? pr.eta + ' cycle' + (pr.eta > 1 ? 's' : '') : '?', pr.tone || 'no tone'].join(' · ') + '</b>'; }; fm.onchange = redraw; }
  };
  H.message = function (G, s) { if (s.say === false) return { msg: '', words: null }; return s.free ? { msg: s.freeText || '', words: null } : { msg: H.sentence(G, s), words: s.words }; };
  /* ---------- 2. blueprints: unroll by dragging, then drag to Sell / Keep / Give back ---------- */
  H.trayZones = function (tank) { return '<div class="zones">' + (tank ? '<div class="zone" data-zone="hand">🤲 Hand over</div><div class="zone" data-zone="hide">🕳️ Secret room</div>' : '<div class="zone" data-zone="sell">💰 Sell</div><div class="zone" data-zone="keep">🧪 Keep</div><div class="zone" data-zone="give">🤲 Give back</div>') + '</div>'; };
  H.rolled = function (bp) { return '<div class="bp rolled" data-roll="' + bp.id + '"' + T('A rolled blueprint. Drag it sideways to unroll it.') + '><div class="top"><span class="ic">📜</span><div><div class="nm">A rolled blueprint</div><div class="meta">Drag sideways to unroll ⟷</div></div></div></div>'; };
  H.wireTray = function (G, tank) {
    document.querySelectorAll('[data-roll]').forEach(function (el) { H.drag(el, { move: function (dx) { el.style.transform = 'scaleX(' + Math.min(1.15, 1 + Math.abs(dx) / 400) + ')'; }, end: function () { var id = +el.getAttribute('data-roll'); var bp = G.tray.filter(function (b) { return b.id === id; })[0]; if (bp) { bp.unrolled = true; SFX.card(); UI.panel(); } } }); });
    document.querySelectorAll('[data-dragbp]').forEach(function (el) { H.drag(el, { ghost: true, drop: function (z) { if (!z) return; var id = +el.getAttribute('data-dragbp'), k = z.getAttribute('data-zone'); if (k === 'sell') H.haggle(G, id); else if (k === 'keep') Game.keep(id); else if (k === 'give') Game.give(id); else if (k === 'hand') { var r = Tank.hand(G, id); if (r) { SFX.cash(); Game.changed(); Game.typeLastTape(); } } else if (k === 'hide') { if (Tank.hide(G, id)) { SFX.good(); U.toast('🕳️ Hidden in a secret room', ''); Game.changed(); } } } }); });
  };
  /* ---------- 7. haggle with the buyer ---------- */
  H.haggle = function (G, id) {
    var bp = G.tray.filter(function (b) { return b.id === id; })[0]; if (!bp) return;
    if (Sim.salesBlocked(G)) { U.toast(Sim.salesBlocked(G), 'bad', 2600); return; }
    var buyers = Out.buyersFor(G, bp); if (!buyers.length) { Game.sell(id); return; }
    bp.refused = bp.refused && typeof bp.refused === 'object' ? bp.refused : {};
    var cur = buyers.filter(function (x) { return bp.refused[x.b.id] !== G.cycle; })[0] || buyers[0], ratio = 1;
    var accept = function (r) { var b = cur.b, rel = G.brel[b.id] || 50; return U.clamp(2.2 - 1.3 * r + (b.patience - 0.5) * 0.6 + (rel - 50) / 250, 0.05, 0.98); };
    var faceOf = function (p) { return p > 0.8 ? '😊' : p > 0.55 ? '🙂' : p > 0.35 ? '😐' : p > 0.15 ? '😠' : '😤'; };
    var chips = function () { return buyers.map(function (x) { var off = bp.refused[x.b.id] === G.cycle; return '<button class="chip buyerchip' + (x === cur ? ' on' : '') + '" data-buyer="' + x.b.id + '"' + (off ? ' disabled' : '') + T('<b>' + U.esc(x.b.name) + '</b> (' + x.b.role + '): “' + U.esc(x.b.say) + '”<br>' + (x.wants ? 'Wants this kind of invention.' : 'Not really what they want: lower offer.') + (off ? '<br><b>They walked out this cycle.</b>' : '')) + '>' + x.b.icon + ' ' + U.money(x.v) + (x.wants ? ' ✓' : '') + '</button>'; }).join(''); };
    var box = UI.modal('<h2>🤝 Sell: ' + U.esc(bp.name) + ' ' + Help.q('haggle') + '</h2><div class="small">Pick a buyer, then drag the price. Push too hard and they walk out.</div><div class="row" id="hgB">' + chips() + '</div><div class="row small" id="hgT"></div><div class="buyer"><span class="bface" id="hgF">🙂</span><div class="bubble" id="hgSay">“What are you asking?”</div></div><div class="small" id="hgL"></div><input type="range" id="hgR" min="70" max="150" value="100" step="5" style="width:100%"' + T('Drag to set your price') + '><div class="row" style="justify-content:space-between"><b id="hgP"></b><span class="small" id="hgC"></span></div><div class="btns"><button class="btn" id="hgQ"' + T('Sell now at their offer') + '>Take their offer</button><button class="btn primary" id="hgO">Make the offer</button><button class="btn" id="hgX">Cancel</button></div>');
    var upd = function () {
      ratio = +box.querySelector('#hgR').value / 100; var p = accept(ratio), off = bp.refused[cur.b.id] === G.cycle;
      var xc = Out.cross(G, cur.b, bp); box.querySelector('#hgT').innerHTML = 'Who\'s buying: ' + OutUI.intentTag(G, cur.b) + ' · ' + OutUI.riskTag(bp) + ' · ' + OutUI.relBar(G, cur.b) + (xc.clue ? '<div class="xclue">🤔 ' + U.esc(xc.clue) + '</div>' : '');
      box.querySelector('#hgL').innerHTML = U.esc(cur.b.name) + ' offers <b>' + U.money(cur.v) + '</b>.';
      box.querySelector('#hgF').textContent = off ? '😤' : cur.b.icon + faceOf(p); box.querySelector('#hgP').textContent = U.money(cur.v * ratio);
      box.querySelector('#hgC').textContent = 'They’ll likely accept: ' + Math.round(p * 100) + '%';
      box.querySelector('#hgSay').textContent = off ? '“We are done here.”' : p > 0.8 ? '“A fair price.”' : p > 0.5 ? '“Hmm. Maybe.”' : p > 0.25 ? '“That is steep.”' : '“You must be joking.”';
      box.querySelector('#hgO').disabled = off; box.querySelector('#hgQ').disabled = off; box.querySelector('#hgQ').textContent = 'Take their offer (' + U.money(cur.v) + ')';
    };
    var wireChips = function () { box.querySelectorAll('[data-buyer]').forEach(function (b) { b.onclick = function () { cur = buyers.filter(function (x) { return x.b.id === b.getAttribute('data-buyer'); })[0]; SFX.tick(); box.querySelector('#hgB').innerHTML = chips(); wireChips(); upd(); }; }); };
    wireChips();
    box.querySelector('#hgR').oninput = function () { SFX.tick(); upd(); }; upd();
    box.querySelector('#hgX').onclick = function () { box._close(); };
    box.querySelector('#hgQ').onclick = function () { box._close(); Game.sell(id, cur.b.id); };
    box.querySelector('#hgO').onclick = function () { var p = accept(ratio); if (U.rng(G) < p) { box._close(); var r = Sim.sellAt(G, id, cur.v * ratio, cur.b.id, ratio); if (r && r.v != null) { Coach.tradedOnce = true; /* a haggled sale counts for the tutorial too */ if (r.crossed) { SFX.bad(); U.toast('💸 ' + r.crossed, 'bad', 3200); } else { SFX.cash(); U.toast('🤝 Deal with ' + cur.b.name + '! ' + U.money(r.v), 'cash'); } Game.changed(); } } else { bp.refused[cur.b.id] = G.cycle; G.brel[cur.b.id] = Math.max(0, (G.brel[cur.b.id] || 50) - 6); SFX.bad(); box.querySelector('#hgB').innerHTML = chips(); wireChips(); upd(); box.querySelector('#hgSay').textContent = '“No deal.” They walk out.'; Game.changed(); } };
  };
  /* ---------- 7b. sign a contract by drawing a signature ---------- */
  H.sign = function (title, done) {
    var box = UI.modal('<h2>✍️ ' + U.esc(title) + '</h2><p class="small">Sign on the line to accept.</p><canvas id="sigPad" width="320" height="120" class="sigpad"></canvas><div class="btns"><button class="btn" id="sgX">Cancel</button></div>'), c = box.querySelector('#sigPad'), x = c.getContext('2d'), len = 0, last = null;
    x.strokeStyle = '#1d160e'; x.lineWidth = 3; x.lineCap = 'round'; x.fillStyle = '#f6ecd2'; x.fillRect(0, 0, 320, 120); x.beginPath(); x.moveTo(20, 95); x.lineTo(300, 95); x.strokeStyle = '#b9ad8c'; x.stroke(); x.strokeStyle = '#1d160e';
    var pt = function (e) { var r = c.getBoundingClientRect(); return document.body.classList.contains('flipped') ? { x: (e.clientY - r.top) * 320 / r.height, y: (r.right - e.clientX) * 120 / r.width } : { x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 120 / r.height }; };
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', function (e) { last = pt(e); c.setPointerCapture && c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', function (e) { if (!last) return; var p = pt(e); x.beginPath(); x.moveTo(last.x, last.y); x.lineTo(p.x, p.y); x.stroke(); len += Math.hypot(p.x - last.x, p.y - last.y); last = p; if (len > 160) { last = null; SFX.good(); setTimeout(function () { box._close(); done(); }, 250); len = -1e9; } });
    c.addEventListener('pointerup', function () { last = null; });
    box.querySelector('#sgX').onclick = function () { box._close(); };
  };
  /* ---------- 3. machine care: plug in, oil, refill, repair mini-game ---------- */
  H.careHtml = function (G, k) {
    var e = G.equip[k], h = '', O = D.OPTS[k];
    if (e.plugged === false) h += '<div class="care"><span class="plug" data-plug="' + k + '"' + T('Drag the plug to the socket to power this machine.') + '>🔌</span> <span class="muted small">→ drag to</span> <span class="socket" data-zone="socket">⚡</span></div>';
    if ((e.wear || 0) >= 2) h += '<button class="btn small" data-oil="' + k + '"' + T('Hold to oil it. Worn machines break more often (wear ' + e.wear + ').') + '>🛢️ Hold to oil (wear ' + e.wear + ')</button>';
    if (O && O.fam === 'germ' && e.fill != null) h += '<button class="btn small" data-refill="' + k + '"' + (e.fill >= 3 || G.cash < Sim.REFILL ? ' disabled' : '') + T('Refill the cultures: ' + U.money(Sim.REFILL) + '. Doses left: ' + e.fill + '/3.') + '>🧫 Refill (' + e.fill + '/3) ' + U.money(Sim.REFILL) + '</button>';
    return h;
  };
  H.wireCare = function (G) {
    document.querySelectorAll('[data-plug]').forEach(function (el) { H.drag(el, { ghost: true, drop: function (z) { if (z && z.getAttribute('data-zone') === 'socket') { Sim.plug(G, el.getAttribute('data-plug')); SFX.good(); U.toast('🔌 Powered up', 'good'); Game.changed(); } } }); });
    document.querySelectorAll('[data-oil]').forEach(function (b) { var t = null, k = b.getAttribute('data-oil'); b.addEventListener('pointerdown', function () { b.classList.add('arm'); t = setTimeout(function () { Sim.oil(G, k); SFX.good(); U.toast('🛢️ Oiled', 'good'); Game.changed(); }, 900); }); var stop = function () { clearTimeout(t); b.classList.remove('arm'); }; b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); });
    document.querySelectorAll('[data-refill]').forEach(function (b) { b.onclick = function () { if (Sim.refill(G, b.getAttribute('data-refill'))) { SFX.good(); Game.changed(); } }; });
  };
  H.repairGame = function (G, k, done) {
    var order = [1, 2, 3].sort(function () { return Math.random() - 0.5; }), next = 1, t0 = 0;
    var box = UI.modal('<h2>🔧 Repair the ' + U.esc(D.EQUIP[k].name) + '</h2><p class="small">Tighten the bolts in order: 1, 2, 3, within 6 seconds of the first tap. Costs ' + U.money(Sim.repairCost(k, G)) + '.</p><div class="bolts">' + order.map(function (n) { return '<button class="bolt" data-bolt="' + n + '">' + n + '</button>'; }).join('') + '</div><div class="btns"><button class="btn" id="rpX">Cancel</button></div>');
    box.querySelectorAll('[data-bolt]').forEach(function (b) { b.onclick = function () { var n = +b.getAttribute('data-bolt'); if (!t0) t0 = Date.now(); if (Date.now() - t0 > 6000) { U.toast('Too slow: try again', 'bad'); box._close(); return; } if (n === next) { b.classList.add('done'); SFX.tick(); next++; if (next > 3) { box._close(); done(); } } else { SFX.bad(); U.toast('Wrong bolt: start again', 'bad'); next = 1; t0 = 0; box.querySelectorAll('.bolt').forEach(function (x) { x.classList.remove('done'); }); } }; });
    box.querySelector('#rpX').onclick = function () { box._close(); };
  };
  /* ---------- 5. the spy lens ---------- */
  H.lensOn = false;
  H.toggleLens = function () {
    var G = Game.G, el = $('lens'); if (!G) return; H.lensOn = !H.lensOn; el.classList.toggle('hidden', !H.lensOn); $('btn-lens').classList.toggle('on', H.lensOn);
    if (!H.lensOn && World.lensView) World.lensView(false);
    if (H.lensOn) { var lv = G.kind === 'tank' ? Tank.seerLevel(G) : (Sim.tech(G, 'sur1') ? 1 : 0) + (Sim.tech(G, 'sur2') ? 1 : 0) + (Sim.tech(G, 'sur3') ? 1 : 0) + (Sim.has(G, 'instruments') ? 1 : 0); H.lensLv = lv; el.style.width = el.style.height = (170 + 30 * lv) + 'px'; U.toast('🔍 Drag the lens over the tank to spy', '', 2000); }
  };
  H.lensMove = function (x, y) {
    if (!H.lensOn) return; var G = Game.G, el = $('lens'), p = U.toLocal(x, y), sz = parseFloat(el.style.width) || 140; el.style.left = (p.x - sz / 2) + 'px'; el.style.top = (p.y - sz / 2) + 'px';
    if (World.lensView) World.lensView(true, x, y, sz / 1.42);
    var info = World.peek(x, y, sz / 2), txt = '';
    if (!info) { el.innerHTML = ''; return; }
    if (info.dig && G.kind !== 'tank' && G.shield >= 4) { var r = Sim.catchDiggers(G); txt = r ? '⛏️ <b>Caught the Shield diggers!</b>' : '⛏️ Digging marks.'; if (r) { SFX.caught(); Game.changed(); } }
    else if (info.district != null) {
      var d = info.district, clear = H.lensLv >= 1, l = Lin.init(G), bits = [];
      var built = D.CRISIS_KEYS.filter(function (k) { return G.prep[d][k] >= 0.15; }).map(function (k) { return D.CRISES[k].prepIcon + (clear ? ' ' + Math.round(G.prep[d][k] * 100) + '%' : ''); });
      if (built.length) bits.push('Their notes: ' + built.join(' '));
      if (G.kind !== 'tank') { G.queue.forEach(function (q) { var dd = q.warn === 'lie' ? q.toldDist : q.dist; if (dd === d && q.warn !== 'silent') bits.push('“The Maker says ' + (D.OPTS[q.toldOpt] || D.OPTS[q.opt] || D.CRISES[q.type]).name.toLowerCase() + ' in ' + q.eta + '”'); }); if (Sim.radical(G) >= 25 && d === 5) bits.push('🗣️ Radicals: “' + (clear ? 'The wall rises at the ridge.' : '…the wall…') + '”'); }
      if (l.beliefs[0] && clear) bits.push('Believes: “' + U.esc(l.beliefs[0]) + '”');
      txt = '<b>' + D.DISTRICTS[d].name + '</b><br>' + (bits.join('<br>') || 'Quiet streets.');
    }
    el.innerHTML = '<div class="lenstxt">' + txt + '</div>';
  };
  /* ---------- 6. visitors at the lab door ---------- */
  H.VISITORS = { inspector: '🕵️', neighbor: '👵', spy: '🥷', reporter: '🧑‍💼', collector: '🧐', offer: '💼', contract: '🧔', colleague: '🧑‍🔬', student: '🧑‍🎓', ministry: '📨', benefactor: '🎩', rival_patent: '⚖️', auction: '🔨', fishermen: '🎣' };
  H.visitorHtml = function (ev) { var v = H.VISITORS[ev.id]; if (!v) return ''; return '<div class="door"><div class="doorframe"><span class="visitor">' + v + '</span></div><div class="bubble">“' + U.esc(ev.text) + '”</div></div>'; };
  /* ---------- 8. reply on the tape ---------- */
  H.replyHtml = function (G) { if (G.kind === 'tank' || G.replied === G.cycle) return ''; var last = (G.tape || []).slice(-1)[0]; if (!last || last.from !== 'neo') return ''; return '<div class="replybox"><b>📠 Reply on the tape:</b> <button class="chip small" data-reply="sorry">🙏 Apologize</button><button class="chip small" data-reply="thanks">💐 Thank them</button><button class="chip small" data-reply="stern">☝️ Be stern</button><input type="text" id="replyTxt" maxlength="60" placeholder="or type a reply…"><button class="chip small" data-reply="typed">Send</button></div>'; };
  H.wireReply = function (G, root) {
    (root || document).querySelectorAll('[data-reply]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-reply'), txt = null; if (k === 'typed') { txt = ((root || document).querySelector('#replyTxt') || {}).value || ''; var lo = txt.toLowerCase(); k = /sorry|forgive|apolog/.test(lo) ? 'sorry' : /thank|grateful|well done|proud/.test(lo) ? 'thanks' : /obey|must|or else|warn/.test(lo) ? 'stern' : 'thanks'; } var fx = Sim.reply(G, k, txt); if (fx != null) { SFX.click(); U.toast('📠 Reply sent. ' + fx, '', 2000); Game.typeLastTape(); var rb = b.closest('.replybox'); if (rb) rb.innerHTML = '📠 Sent.'; Game.changed(); } }; });
  };
  /* ---------- 9. Neoteric Mode: drag people between jobs; decode the tape ---------- */
  H.jobBoard = function (G) {
    return '<div class="jobboard">' + Tank.JOBS.map(function (k) { var J = Tank.JOB[k], n = Math.round(G.jobs[k] / 10); return '<div class="jobbox" data-zone="job-' + k + '"' + T(J.tip + ' Drag a person token here (each is 10% of your people).') + '><div class="jbh">' + J.icon + ' ' + J.name + ' <b>' + G.jobs[k] + '%</b></div><div class="tokens">' + Array(n + 1).join('x').split('').map(function () { return '<span class="tok" data-tok="' + k + '">🧍</span>'; }).join('') + '</div></div>'; }).join('') + '</div>';
  };
  H.wireJobBoard = function (G) {
    document.querySelectorAll('[data-tok]').forEach(function (el) { H.drag(el, { ghost: true, drop: function (z) { if (!z) return; var from = el.getAttribute('data-tok'), to = (z.getAttribute('data-zone') || '').replace('job-', ''); if (!Tank.JOB[to] || to === from) return; G.jobs[from] -= 10; G.jobs[to] += 10; SFX.tick(); Game.changed(); } }); });
  };
  H.decodeHtml = function (e) {
    if (!e) return '…'; var t = Tape.printed(e), sm = Tape.smudgeAt(e), ink = {};
    var mark = function (word) { var i = t.indexOf(word.toUpperCase()); if (i >= 0) for (var k = i; k < i + word.length; k++) ink[k] = 1; };
    D.OPT_KEYS.forEach(function (k) { mark(D.OPTS[k].name); }); D.DISTRICTS.forEach(function (dd) { mark(dd.name); }); ['MILD', 'HARSH', 'BRUTAL', ' 1', ' 2', ' 3'].forEach(mark);
    return t.split('').map(function (ch, i) { return '<span class="tch' + (i === sm ? ' smudge' : '') + (ink[i] ? ' ink' : '') + '" data-tch="' + i + '">' + (ch === ' ' ? '&nbsp;' : U.esc(ch)) + '</span>'; }).join('');
  };
  /* Neoteric Mode: Mad Libs messages to the Maker (once a cycle) */
  H.TANKT = [['We [AGREE] because [REASON].', 'agree'], ['Please send [GIFT].', 'ask'], ['We have built [DEFENSE] in [DISTRICT].', 'report']];
  H.TW = { AGREE: [['agree', 'agree', '👍'], ['refuse', 'refuse', '✋']], REASON: [['love', 'we love you', '💛'], ['fear', 'we are afraid', '😨'], ['need', 'we need food', '🌾'], ['proud', 'we are proud', '🦁']], GIFT: [['food', 'food', '🍞'], ['light', 'more light', '💡'], ['thread', 'thread and metal', '🧵']] };
  /* free typing for Neoteric Mode: keywords turn into a Mad Libs message */
  H.tparse = function (text) {
    var t = String(text || '').toLowerCase(), st = { tpl: null }, pr = Sim.parse(t);
    if (/built|made|finished|ready|have (built|made)/.test(t)) { st.tpl = 2; var fam = pr.opt ? (D.OPTS[pr.opt] ? D.OPTS[pr.opt].fam : pr.opt) : null; D.CRISIS_KEYS.forEach(function (f) { if (!fam && t.indexOf(D.CRISES[f].prep.toLowerCase().split(' ')[0]) >= 0) fam = f; }); st.DEFENSE = fam; st.DISTRICT = pr.dist; }
    else if (/send|please|give|need/.test(t) && /food|bread|grain|light|lamp|thread|metal|wire/.test(t)) { st.tpl = 1; st.GIFT = /food|bread|grain/.test(t) ? 'food' : /light|lamp/.test(t) ? 'light' : 'thread'; }
    else if (/agree|yes|refuse|no\b|never|obey|will not|won't/.test(t)) { st.tpl = 0; st.AGREE = /refuse|no\b|never|will not|won't/.test(t) ? 'refuse' : 'agree'; st.REASON = /love|thank/.test(t) ? 'love' : /afraid|fear|scared/.test(t) ? 'fear' : /hungry|food|starv/.test(t) ? 'need' : /proud|strong/.test(t) ? 'proud' : null; }
    return st;
  };
  H.tUnderstood = function (st) {
    if (st.tpl == null) return 'The Maker will understand: <b>? (try: agree, refuse, send food, we built ...)</b>';
    var bits = st.tpl === 0 ? [st.AGREE.toUpperCase(), st.REASON ? st.REASON.toUpperCase() : '? reason'] : st.tpl === 1 ? ['PLEASE SEND', st.GIFT.toUpperCase()] : ['WE BUILT', st.DEFENSE ? D.CRISES[st.DEFENSE].prep.toUpperCase() : '?', st.DISTRICT != null ? D.DISTRICTS[st.DISTRICT].name.toUpperCase() : '?'];
    return 'The Maker will understand: <b>' + bits.join(' · ') + '</b>';
  };
  H.tankMsgHtml = function (G) {
    if (G.sentAt === G.cycle) return '<div class="small muted">📠 You already sent the Maker a message this generation.</div>';
    var st = H.tst = H.tst || { tpl: 0, AGREE: 'agree', REASON: 'love', GIFT: 'food', DEFENSE: 'flood', DISTRICT: 0 }, tpl = H.TANKT[st.tpl][0];
    return '<h3 class="sec">📠 Message the Maker</h3><div class="row">' + H.TANKT.map(function (t, i) { return '<button class="chip small' + (!st.free && st.tpl === i ? ' on' : '') + '" data-ttpl="' + i + '">' + ['🤝 Answer', '🙏 Ask', '🗒️ Report'][i] + '</button>'; }).join('') + '<button class="chip small' + (st.free ? ' on' : '') + '" id="tFree"' + T('Write your own words. The Maker reads them by keywords (agree, refuse, send food, we built ...).') + '>✏️ Write my own</button></div>' + (st.free ? '<input type="text" id="tFreeMsg" maxlength="80" placeholder="e.g. We built flood walls in Mossgrove" value="' + U.esc(st.freeText || '') + '"><div class="small understood" id="tUnd">' + H.tUnderstood(H.tparse(st.freeText)) + '</div><button class="btn small blue" id="tSend"' + T('Send it on the tape (once a generation). Unclear words make the Maker a little suspicious.') + '>📠 Send</button>' : '<div class="madlib">' + tpl.split(/(\[[A-Z]+\])/).map(function (pt) { var m = pt.match(/^\[([A-Z]+)\]$/); if (!m) return U.esc(pt); var b = m[1], list = b === 'DEFENSE' ? D.CRISIS_KEYS.map(function (f) { return [f, D.CRISES[f].prep, D.CRISES[f].prepIcon]; }) : b === 'DISTRICT' ? D.DISTRICTS.map(function (dd, i) { return [i, dd.name, '📍']; }) : H.TW[b], cur = list.filter(function (x) { return String(x[0]) === String(st[b]); })[0] || list[0]; return '<button class="blank" data-tblank="' + b + '">' + cur[2] + ' ' + U.esc(cur[1]) + '</button>'; }).join('') + '</div>' + (st.open ? '<div class="wordtray">' + (st.open === 'DEFENSE' ? D.CRISIS_KEYS.map(function (f) { return [f, D.CRISES[f].prep, D.CRISES[f].prepIcon]; }) : st.open === 'DISTRICT' ? D.DISTRICTS.map(function (dd, i) { return [i, dd.name, '📍']; }) : H.TW[st.open]).map(function (x) { return '<button class="chip wordchip" data-tword="' + x[0] + '">' + x[2] + ' ' + U.esc(x[1]) + '</button>'; }).join('') + '</div>' : '') + '<button class="btn small blue" id="tSend"' + T('Send it on the tape (once a generation).') + '>📠 Send</button>');
  };
  H.wireTankMsg = function (G) {
    var st = H.tst; if (!st) return;
    document.querySelectorAll('[data-ttpl]').forEach(function (b) { b.onclick = function () { st.tpl = +b.getAttribute('data-ttpl'); st.open = null; UI.panel(); }; });
    document.querySelectorAll('[data-tblank]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-tblank'); st.open = st.open === k ? null : k; UI.panel(); }; });
    document.querySelectorAll('[data-tword]').forEach(function (b) { b.onclick = function () { var v = b.getAttribute('data-tword'); st[st.open] = st.open === 'DISTRICT' ? +v : v; st.open = null; SFX.tick(); UI.panel(); }; });
    var tf = $('tFree'); if (tf) tf.onclick = function () { st.free = !st.free; st.open = null; UI.panel(); };
    var tm = $('tFreeMsg'); if (tm) tm.oninput = function () { st.freeText = tm.value; $('tUnd').innerHTML = H.tUnderstood(H.tparse(tm.value)); };
    var sd = $('tSend'); if (sd) sd.onclick = function () {
      var r;
      if (st.free) { var p = H.tparse(st.freeText); if (p.tpl == null) { r = Tank.sendMsg(G, 'unclear', { text: st.freeText }); } else { var m = { AGREE: p.AGREE || 'agree', REASON: p.REASON || 'love', GIFT: p.GIFT || 'food', DEFENSE: p.DEFENSE || 'flood', DISTRICT: p.DISTRICT != null ? p.DISTRICT : 0, vague: (p.tpl === 0 && !p.REASON) || (p.tpl === 2 && (!p.DEFENSE || p.DISTRICT == null)) }; r = Tank.sendMsg(G, H.TANKT[p.tpl][1], m); } }
      else r = Tank.sendMsg(G, H.TANKT[st.tpl][1], st);
      if (r) { SFX.click(); U.toast('📠 Sent. ' + r, '', 2600); Game.changed(); } };
  };
  H.wireDecode = function (G, e) { if (!e) return; document.querySelectorAll('[data-tch]').forEach(function (s) { s.onclick = function () { var r = Tank.decode(G, e.mid, +s.getAttribute('data-tch')); if (!r) return; if (r.tries) U.toast('Your seers are done with this tape.', ''); else if (r.found) { SFX.good(); U.toast('🔮 An odd mark! The seers flag this tape.', 'good', 2400); Game.changed(); } else { SFX.tick(); s.classList.add('nope'); } }; }); };
  return H;
})();
