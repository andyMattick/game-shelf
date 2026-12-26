/* Neoterica: the outside world on screen. Market Board, Watching meters, buyers in the haggle, cleanup of leaks,
   raid scramble, bug sweep, and report lines. Rules are in js/outside.js. */
var OutUI = (function () {
  var X = {}, D = DATA, $ = U.$, T = U.tipAttr;
  var STAGE_COL = ['#7be07b', '#f2d03a', '#f2a23a', '#ff6b5b', '#c9302c'];
  function bar(v, col) { return '<span class="bar"><i style="width:' + U.clamp(v, 0, 100) + '%;background:' + col + '"></i></span>'; }
  function spark(h) {
    if (!h || h.length < 2) return '<svg class="spark" viewBox="0 0 60 18"></svg>';
    var mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), sp = Math.max(1, mx - mn);
    var pts = h.map(function (v, i) { return (i * 60 / (h.length - 1)).toFixed(1) + ',' + (16 - (v - mn) / sp * 14).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 60 18" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="#f6ecd2" stroke-width="1.8"/></svg>';
  }
  X.arrow = function (t) { return t > 0 ? '<span class="up">⬆</span>' : t < 0 ? '<span class="down">⬇</span>' : '<span class="muted">➖</span>'; };
  X.riskTag = function (bp) { var r = D.RISK[Out.risk(bp)]; return '<span class="tag"' + T('<b>Risk: ' + r[1] + '.</b> ' + r[2]) + '>' + r[0] + ' ' + r[1] + '</span>'; };
  X.intentTag = function (G, b) { var it = Out.intentShown(G, b); if (it === 'unknown') return '<span class="tag"' + T('<b>Who\'s buying: unknown.</b> Not everyone uses inventions for good. Better instruments, reputation and Surveillance or Crowd Studies tech reveal more.') + '>❔ Unknown</span>'; var x = D.INTENT[it]; return '<span class="tag"' + T('<b>Who\'s buying: ' + x[1] + '.</b> ' + x[2]) + '>' + x[0] + ' ' + x[1] + '</span>'; };
  X.freshBar = function (G, bp) { var f = Out.fresh(G, bp); return '<span class="fresh"' + T('<b>Freshness ' + Math.round(f * 100) + '%.</b> Blueprints go out of date. After 3 cycles in the drawer they lose value every cycle.') + '>🕒 ' + bar(f * 100, f > 0.8 ? '#7be07b' : f > 0.55 ? '#f2d03a' : '#ff6b5b') + '</span>'; };
  X.relBar = function (G, b) { var r = G.brel[b.id]; return '<span' + T('<b>How ' + U.esc(b.name) + ' feels about you: ' + r + '/100.</b> Fair deals raise it; pushing hard or walking out lowers it. Higher means better offers.') + '>' + (r >= 65 ? '💛' : r >= 40 ? '🤍' : '💢') + ' ' + bar(r, r >= 65 ? '#7be07b' : r >= 40 ? '#f2d03a' : '#ff6b5b') + '</span>'; };

  /* ---------- HUD chip ---------- */
  X.hudChip = function (G) {
    if (!G.watch) return '';
    var k = Out.top(G), v = G.watch[k], st = Out.stage(v), S = D.WATCH_STAGES[st];
    return '<button class="stat watchchip' + (st >= 2 ? ' bad' : '') + '" id="btn-watch"' + T('<b>👀 How closely they\'re watching you.</b> Highest: ' + D.AGENCIES[k].name + ' at ' + v + ' (' + S[2] + '). Tap for all six agencies.') + '>👀 ' + (window.innerWidth <= 420 ? '' : S[1] + ' ') + v + '</button>';
  };
  /* ---------- the Watching panel ---------- */
  X.watchPanel = function () {
    var G = Game.G; if (!G || !G.watch) return;
    var h = '<h2>👀 How closely they\'re watching you ' + Help.q('watching') + '</h2><p class="small">Each agency has a meter from 0 to 100. It rises when your lab draws attention and cools down with careful play. Every change shows its reason.</p>';
    h += '<div class="stages">' + D.WATCH_STAGES.map(function (s, i) { return '<span class="tag" style="border-color:' + STAGE_COL[i] + '"' + T('<b>' + s[2] + ' (' + s[0] + (i < 4 ? '–' + (D.WATCH_STAGES[i + 1][0] - 1) : '') + ').</b> ' + s[3]) + '>' + s[1] + ' ' + s[2] + '</span>'; }).join('') + '</div>';
    D.AG_KEYS.forEach(function (k) {
      var A = D.AGENCIES[k], v = G.watch[k], st = Out.stage(v), S = D.WATCH_STAGES[st], last = G.wlog.filter(function (l) { return l.ag === k; }).slice(-2).reverse();
      var bc = Out.bribeCost(G, k), br = Math.round(Out.bribeRisk(G, k) * 100);
      h += '<div class="agency"><div class="aghead"><span class="ic"' + T('<b>' + A.name + '.</b> ' + A.cares + '<br><b>At 100:</b> ' + A.act) + '>' + A.icon + '</span><b>' + A.name + '</b> <span class="tag" style="border-color:' + STAGE_COL[st] + '">' + S[1] + ' ' + S[2] + '</span></div>' +
        '<div class="row">' + bar(v, STAGE_COL[st]) + ' <b>' + v + '</b>/100</div><div class="small">' + U.esc(A.cares) + '</div>' +
        (last.length ? '<div class="small muted">' + last.map(function (l) { return U.esc(Out.line(l)); }).join('<br>') + '</div>' : '') +
        (k === 'secret' ? '' : '<div class="row"><button class="btn small blue" data-paper="' + k + '"' + (G.cash < Out.PAPER || !Out.paperLeft(G) ? ' disabled' : '') + T('File paperwork: costs <b>' + U.money(Out.PAPER) + '</b>, −6 👀. ' + (Out.paperLeft(G) ? 'One filing per cycle.' : 'Already filed this cycle.') + (G.outFlags.demand && G.outFlags.demand.ag === k ? ' <b>This meets their deadline.</b>' : '')) + '>📝 Paperwork ' + U.money(Out.PAPER) + '</button>' +
        (v >= 25 ? '<button class="btn small warnc" data-bribe="' + k + '"' + (G.cash < bc ? ' disabled' : '') + T('Bribe: costs <b>' + U.money(bc) + '</b>. Usually −22 👀, but <b>' + br + '%</b> chance it is caught: +28 👀 and your reputation drops. Each bribe makes the next one riskier.') + '>🤫 Bribe ' + U.money(bc) + ' (' + br + '% risk)</button>' : '') + '</div>') + '</div>';
    });
    h += '<p class="small">Other ways to calm them: a lab permit (events), soundproofing (Lab › Money), patents (Bureau), honest testimony, clean inspections, selling medicine to the hospital, and simply a quiet cycle.</p><div class="btns"><button class="btn primary" id="wpX">Close</button></div>';
    var box = UI.modal(h, 'wide');
    box.querySelector('#wpX').onclick = function () { box._close(); };
    box.querySelectorAll('[data-paper]').forEach(function (b) { b.onclick = function () { var n = Out.paperwork(G, b.getAttribute('data-paper')); if (n != null) { SFX.click(); U.toast('📝 Paperwork filed: ' + n + ' 👀', 'good'); Game.changed(); box._close(); X.watchPanel(); } }; });
    box.querySelectorAll('[data-bribe]').forEach(function (b) { U.armed(b, 'Tap again to pay', function () { var r = Out.bribe(G, b.getAttribute('data-bribe')); if (r) { if (r.caught) { SFX.bad(); U.toast('🚨 The bribe was caught!', 'bad', 2600); } else { SFX.cash(); U.toast('🤫 They look away… for now.', '', 2200); } Game.changed(); box._close(); X.watchPanel(); } }); });
  };
  /* ---------- the Market Board (full view) ---------- */
  X.board = function () {
    var G = Game.G; if (!G || G.kind === 'tank') return; Out.init(G);
    var s = Out.season(G), best = Out.bestDeal(G);
    var h = '<div class="chalk"><h2>📋 Market Board ' + Help.q('market') + ' <span class="small">· ' + s.icon + ' ' + s.name + ' (next: ' + Out.nextSeason(G).icon + ' ' + Out.nextSeason(G).name + ')</span></h2><div class="small">Prices below are for a Tier 2 blueprint. Lower tiers get less, higher tiers more.</div>';
    if (best) h += '<div class="bestdeal"' + T('The best offer for anything in your drawer right now, compared with its usual value.') + '>⭐ <b>Best deal right now:</b> ' + U.esc(best.b.name) + ' pays <b>' + U.money(best.v) + '</b> for your ' + U.esc(best.bp.name) + '.</div>';
    h += '<div class="boardgrid"><div class="rows">';
    D.CAT_KEYS.forEach(function (c) {
      var t = Out.trend(G, c), p = Out.listFor(G, c, 2);
      h += '<div class="mrow"' + T('<b>' + D.CATS[c].name + '</b>: price for a Tier 2 blueprint. The little graph shows the last 8 cycles.') + '><span class="ic">' + D.CATS[c].icon + '</span>' + Help.q('cat:' + c) + '<b class="mp">' + U.money(p) + '</b>' + X.arrow(t) + spark(G.mhist[c]) + '<div class="kid">' + U.esc(Out.kidLine(G, c)) + '</div></div>';
    });
    h += '</div><div class="side"><h3 class="sec">📌 News</h3><div class="clips">' + (G.news.length ? G.news.slice(-7).reverse().map(function (n) { return '<div class="clip ' + n.kind + '"><span>' + n.icon + '</span> ' + U.esc(n.text) + ' <span class="muted small">gen ' + n.c + '</span></div>'; }).join('') : '<div class="muted small">No news yet.</div>') + '</div>';
    h += '<h3 class="sec">🧑‍💼 Buyers in town ' + Help.q('buyers') + '</h3>' + (G.here || []).map(function (id) { var b = D.BUYER_BY[id]; return '<div class="buyerrow"><span class="ic"' + T('<b>' + U.esc(b.name) + '</b>, ' + b.role + '. “' + U.esc(b.say) + '”<br>Wants: ' + (b.wants[0] === 'any' ? 'anything' : b.wants.map(function (w) { return D.CATS[w].icon + ' ' + D.CATS[w].name; }).join(', ')) + (b.minTier ? ' (Tier ' + b.minTier + '+)' : '') + (b.maxTier ? ' (up to Tier ' + b.maxTier + ')' : '') + '. Pays ' + (b.pay >= 1.2 ? 'very well' : b.pay >= 1 ? 'fairly' : 'little') + '; ' + (b.patience >= 0.6 ? 'patient' : b.patience >= 0.45 ? 'a fair haggler' : 'walks out fast') + '.') + '>' + b.icon + '</span><div><b>' + U.esc(b.name) + '</b> <span class="small muted">' + b.role + '</span><br>' + (b.wants[0] === 'any' ? '✨ any' : b.wants.map(function (w) { return D.CATS[w].icon; }).join(' ')) + ' ' + X.intentTag(G, b) + ' ' + X.relBar(G, b) + '</div></div>'; }).join('') + '<div class="small muted">Not everyone uses inventions for good. What buyers do with them shows up in the news a few cycles later.</div>';
    h += '</div></div>';
    h += '<h3 class="sec">🗄️ Your drawer</h3>' + (G.tray.length ? G.tray.map(function (bp) { var ss = Out.shouldSell(G, bp), top = Out.buyersFor(G, bp)[0]; return '<div class="drawrow"><span class="ic">' + D.CATS[bp.cat].icon + '</span><div><b>' + (bp.unrolled ? U.esc(bp.name) : 'A rolled blueprint') + '</b> · Tier ' + bp.tier + ' ' + X.riskTag(bp) + ' ' + X.freshBar(G, bp) + '<br><span class="small">' + (top ? 'Best offer: <b>' + U.money(top.v) + '</b> from ' + U.esc(top.b.name) : '') + ' · <span class="hint ' + ss[0] + '"' + T('<b>Should I sell?</b> ' + ss[1]) + '>💡 ' + (ss[0] === 'sell' ? 'Sell' : 'Hold') + ': ' + U.esc(ss[1]) + '</span></span></div>' + (bp.unrolled ? '<button class="btn small warnc" data-bsell="' + bp.id + '">💰 Sell…</button>' : '') + '</div>'; }).join('') : '<div class="muted small">Your drawer is empty.</div>');
    if (G.afterLog.length) h += '<h3 class="sec">📰 What became of your inventions</h3><div class="small">' + G.afterLog.slice(-4).reverse().map(function (a) { return a.icon + ' ' + U.esc(a.text) + ' <span class="muted">(sold gen ' + a.sold + ' to ' + U.esc(a.buyer) + ')</span>'; }).join('<br>') + '</div>';
    h += '</div><div class="btns"><button class="btn primary" id="mbX">Close</button></div>';
    var box = UI.modal(h, 'wide board');
    box.querySelector('#mbX').onclick = function () { box._close(); };
    box.querySelectorAll('[data-bsell]').forEach(function (b) { b.onclick = function () { box._close(); Hands.haggle(G, +b.getAttribute('data-bsell')); }; });
  };
  /* ---------- report lines ---------- */
  X.reportLines = function (G, rep, line) {
    (rep.after || []).forEach(function (a) { line(a.out === 'good' ? 'good' : a.out === 'meh' ? 'info' : 'bad', a.icon, '<b>What became of your ' + U.esc(a.name) + ':</b> ' + U.esc(a.text)); });
    (rep.letters || []).forEach(function (t) { line(/⛔|🚨|fine|confiscat|seal|freez|shut/i.test(t) ? 'bad' : 'info', '✉️', U.esc(t)); });
    var w = (rep.wnew || []).filter(function (l) { return Math.abs(l.n) >= 3; });
    if (w.length) line(w.some(function (l) { return l.n > 0; }) ? 'bad' : 'good', '👀', w.slice(0, 5).map(function (l) { return U.esc(Out.line(l)); }).join('<br>'));
    (G.leaks || []).forEach(function (l) { var L = D.LEAKS[l.kind]; line('bad', L.icon, '<b>' + L.name + '!</b> ' + L.fix + ' before anyone notices (or +' + L.n + ' 👀 ' + D.AGENCIES[L.ag].short + ').'); });
  };
  /* after the report: cleanups, then the raid */
  X.after = function (G, rep) {
    (G.leaks || []).slice().forEach(function (l) { UI.enqueue(function () { X.cleanup(G, l); }); });
    if (G.raid) UI.enqueue(function () { X.raid(G); });
    if (G.leaks && G.leaks.length) World.leaks && World.leaks(G.leaks.map(function (l) { return l.kind; }));
  };
  /* ---------- cleanup mini-games (touch and mouse) ---------- */
  X.cleanup = function (G, lk) {
    var L = D.LEAKS[lk.kind], secs = 8 + (Sim.tech(G, 'con1') ? 1 : 0), done = false, t0 = Date.now();
    var art = { mop: '<div class="cl-scene cl-tiles"><div class="cl-door">🚪</div><div class="cl-steps">👣 👣 👣</div><div class="cl-puddle" id="clT"><span class="cl-shine"></span></div><div class="cl-mop" id="clMop">🧹</div><div class="small cl-say">Rub back and forth over the water to mop it.</div></div>',
      window: '<div class="cl-scene"><div class="cl-window"><div class="cl-sash" id="clT">🪟</div><div class="cl-smoke">💨💨</div></div><div class="small">Drag the window up to open it.</div></div>',
      blinds: '<div class="cl-scene"><div class="cl-window night">✨<div class="cl-blind" id="clB"></div></div><div class="cl-cord" id="clT">🔽</div><div class="small">Drag the cord down to draw the blinds.</div></div>',
      mouse: '<div class="cl-scene cl-floor" id="clF"><button class="cl-mouse" id="clT">🐭</button><div class="small">Tap the mouse to trap it.</div></div>' }[L.act];
    var box = UI.modal('<h2>' + L.icon + ' ' + L.name + '!</h2><p class="small">' + L.fix + ' before anyone notices. If you miss it: <b>+' + L.n + ' 👀 ' + D.AGENCIES[L.ag].name + '</b>.</p>' + art + '<div class="timer"><i id="clBar"></i></div><div class="btns"><button class="btn" id="clX"' + T('Leave it: somebody will probably notice.') + '>Leave it</button></div>', 'small');
    World.paused = true; /* the 3D view waits behind the cleanup, so the mini-game stays smooth on slow phones */
    var tEl = box.querySelector('#clT'), barEl = box.querySelector('#clBar'), prog = 0;
    var finish = function (ok) { if (done) return; done = true; clearInterval(iv); World.paused = false; var r = Out.cleanup(G, lk.id, ok); if (ok) { SFX.good(); U.toast(L.icon + ' Cleaned up. Nobody noticed.', 'good'); } else { SFX.bad(); U.toast(L.icon + ' Somebody noticed: +' + (r ? r.n : L.n) + ' 👀 ' + D.AGENCIES[L.ag].short, 'bad', 2600); } World.leaks && World.leaks((G.leaks || []).map(function (l) { return l.kind; })); Game.changed(); box._close(); };
    var iv = setInterval(function () { var f = 1 - (Date.now() - t0) / (secs * 1000); barEl.style.width = Math.max(0, f * 100) + '%'; if (f <= 0) finish(false); }, 100);
    box.querySelector('#clX').onclick = function () { finish(false); };
    var scene = box.querySelector('.cl-scene'), suds = 0;
    var bubble = function (p) { if (!scene || suds > 40) return; suds++; var bx = document.createElement('span'); bx.className = 'cl-sud'; var r = scene.getBoundingClientRect(), q = U.toLocal(r.left, r.top); bx.style.left = (p.x - q.x - 8 + (Math.random() - 0.5) * 30) + 'px'; bx.style.top = (p.y - q.y - 8 + (Math.random() - 0.5) * 20) + 'px'; scene.appendChild(bx); setTimeout(function () { bx.remove(); suds--; }, 1400); };
    var setP = function (v) { prog = U.clamp(v, 0, 1); if (L.act === 'mop') { tEl.style.opacity = String(1 - prog * 0.92); tEl.style.transform = 'scale(' + (1 - prog * 0.35) + ')'; var st = box.querySelector('.cl-steps'); if (st) st.style.opacity = String(1 - prog); if (prog >= 1) { var say = box.querySelector('.cl-say'); if (say) say.innerHTML = '✨ <b>Spotless!</b> ✨'; scene.classList.add('cl-clean'); } } if (L.act === 'window') tEl.style.transform = 'translateY(' + (-prog * 40) + 'px)'; if (L.act === 'blinds') box.querySelector('#clB').style.height = (prog * 100) + '%'; if (prog >= 1) { if (L.act === 'mop') { SFX.good(); setTimeout(function () { finish(true); }, 700); prog = 1.01; } else finish(true); } };
    if (L.act === 'mouse') {
      var floor = box.querySelector('#clF'), hop = setInterval(function () { if (done) { clearInterval(hop); return; } tEl.style.left = (8 + Math.random() * 70) + '%'; tEl.style.top = (10 + Math.random() * 50) + '%'; }, 750);
      tEl.onclick = function () { clearInterval(hop); finish(true); };
      return;
    }
    var last = null, dist = 0; tEl.style.touchAction = 'none';
    tEl.addEventListener('pointerdown', function (e) { last = U.toLocal(e.clientX, e.clientY); tEl.setPointerCapture && tEl.setPointerCapture(e.pointerId); e.preventDefault(); });
    tEl.addEventListener('pointermove', function (e) { if (!last) return; var p = U.toLocal(e.clientX, e.clientY);
      if (L.act === 'mop') { dist += Math.hypot(p.x - last.x, p.y - last.y); var mp = box.querySelector('#clMop'), r0 = scene.getBoundingClientRect(), q0 = U.toLocal(r0.left, r0.top); if (mp) { mp.style.left = (p.x - q0.x - 20) + 'px'; mp.style.top = (p.y - q0.y - 34) + 'px'; mp.style.transform = 'rotate(' + ((p.x - last.x) > 0 ? 20 : -20) + 'deg)'; } if (Math.random() < 0.5) bubble(p); if (Math.random() < 0.15) SFX.tick(); setP(dist / 700); }
      else if (L.act === 'window') { dist += last.y - p.y; setP(dist / 60); }
      else { dist += p.y - last.y; setP(dist / 70); }
      last = p; });
    tEl.addEventListener('pointerup', function () { last = null; });
  };
  /* ---------- the raid: hide things before the door opens ---------- */
  X.raid = function (G) {
    var r = G.raid; if (!r) return; var A = D.AGENCIES[r.ag], secs = 5 + (r.warned ? 2 : 0), hidden = {}, done = false, t0 = Date.now();
    var h = '<h2>🚨 ' + A.name + ' at the door!</h2><p class="small">' + (r.warned ? 'A friendly neighbor warned you: 2 extra seconds. ' : '') + 'Drag things into the drawer (or tap them) before the door opens.</p><div class="raid"><div class="raiditems">' +
      Out.RAID_ITEMS.map(function (it) { return '<button class="raiditem" data-ri="' + it[0] + '"' + T('<b>' + it[2] + '.</b> If they find it: ' + it[3]) + '>' + it[1] + '<span>' + it[2] + '</span></button>'; }).join('') + '</div><div class="zone drawer" data-zone="drawer">🗄️ Drawer</div></div><div class="timer"><i id="rdBar"></i></div><div class="doorbar">🚪 <span id="rdTxt">The door handle turns…</span></div>';
    var box = UI.modal(h, 'small'); World.paused = true;
    var bar = box.querySelector('#rdBar');
    var finish = function () { if (done) return; done = true; clearInterval(iv); World.paused = false; var res = Out.raidResult(G, hidden); SFX[res && res.missed ? 'bad' : 'good'](); box._close(); World.agents && World.agents(true); setTimeout(function () { World.agents && World.agents(false); }, 4000);
      var bx = UI.modal('<h2>🚪 The raid</h2><p>' + (res.missed ? 'They found ' + res.missed + ' thing' + (res.missed > 1 ? 's' : '') + '.' : 'They found nothing!') + '</p><p class="small">' + res.notes.map(U.esc).join('<br>') + '</p><div class="btns"><button class="btn primary" id="rdOk">OK</button></div>', 'small'); bx.querySelector('#rdOk').onclick = function () { bx._close(); }; Game.changed(); };
    var hide = function (el) { var k = el.getAttribute('data-ri'); if (hidden[k]) return; hidden[k] = 1; el.classList.add('hidden-ok'); el.disabled = true; SFX.tick(); if (Object.keys(hidden).length >= Out.RAID_ITEMS.length) { box.querySelector('#rdTxt').textContent = 'All hidden!'; setTimeout(finish, 400); } };
    box.querySelectorAll('[data-ri]').forEach(function (el) { el.onclick = function () { hide(el); }; Hands.drag(el, { ghost: true, drop: function (z) { if (z && z.getAttribute('data-zone') === 'drawer') hide(el); } }); });
    var iv = setInterval(function () { var f = 1 - (Date.now() - t0) / (secs * 1000); bar.style.width = Math.max(0, f * 100) + '%'; if (f <= 0) { box.querySelector('#rdTxt').textContent = 'The door opens!'; finish(); } }, 100);
  };
  /* ---------- sweep for bugs (Lab › Bench) ---------- */
  var SPOTS = [['💡', 'the lamp'], ['🗄️', 'the drawer'], ['☎️', 'the telephone'], ['📚', 'the shelf'], ['🪑', 'under the bench'], ['🕰️', 'the clock'], ['🪴', 'the plant'], ['📠', 'the ticker'], ['☕', 'the coffee cup']];
  X.sweepHtml = function (G) {
    if (!G.watch) return '';
    var left = Out.sweepsLeft(G), lv = Out.revealLv(G);
    return '<h3 class="sec">🔦 Sweep for bugs</h3><div class="small">Spies can leave listening bugs. Each bug adds <b>+2 👀</b> to its agency every cycle until you find it. ' + left + ' search' + (left === 1 ? '' : 'es') + ' left this cycle.' + (lv >= 2 ? ' Your instruments count <b>' + G.bugs.length + '</b> bug' + (G.bugs.length === 1 ? '' : 's') + '.' : G.bugs.length ? ' You hear a faint hum somewhere…' : '') + '</div><div class="spots">' + SPOTS.map(function (s, i) { return '<button class="spot" data-spot="' + i + '"' + (left ? '' : ' disabled') + T('Search ' + s[1]) + '>' + s[0] + '</button>'; }).join('') + '</div>';
  };
  X.wireSweep = function (G) { document.querySelectorAll('[data-spot]').forEach(function (b) { b.onclick = function () { var r = Out.sweep(G, +b.getAttribute('data-spot')); if (!r || r.none) return; if (r.found) { SFX.good(); U.toast('🐞 Found a bug (' + D.AGENCIES[r.ag].short + ')! Crushed it.', 'good', 2400); } else { SFX.tick(); U.toast('Nothing there.', ''); } Game.changed(); }; }); };
  /* visitor art for the new door scenes */
  if (window.Hands) { var V = Hands.VISITORS; V.v_salesman = '🧳'; V.v_census = '📋'; V.v_plumber = '🧑‍🔧'; V.v_nurse = '🧑‍⚕️'; V.v_writer = '✒️'; V.v_accountant = '🧮'; V.w_neighbor = '👵'; V.w_kids = '🧒'; V.w_mail = '📮'; V.a_health_insp = '🩺'; V.a_env_sample = '🧪'; V.a_osr_dinner = '🕶️'; V.a_committee = '🗝️'; }
  return X;
})();
