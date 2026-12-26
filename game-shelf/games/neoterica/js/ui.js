/* Neoterica in-game UI: HUD, panel tabs (Plan / Out-tray / Lab / Log), forecast, report, events, intro cards, coach. */
var UI = (function () {
  var UI = {}, D = DATA, $ = U.$, T = U.tipAttr;
  UI.tab = 'plan';
  UI.sel = { type: null, dist: null, sev: 1, eta: 2, warn: 'honest', toldType: null, toldDist: null };
  UI.busy = false;

  /* ---------- modal queue: one dialog at a time ---------- */
  var mq = [], mOpen = false;
  UI.modal = function (html, cls, onClose) {
    var m = $('modal'); m.innerHTML = '<div class="mbox ' + (cls || '') + '">' + html + '</div>'; m.classList.remove('hidden'); mOpen = true;
    var box = m.firstChild; setTimeout(function () { if (!box.isConnected) return; var f = box.querySelector('.btn.primary:not([disabled])') || box.querySelector('button:not([disabled])'); if (f && document.activeElement && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) try { f.focus({ preventScroll: true }); } catch (e) { } }, 30); /* Enter answers by keyboard */
    box._close = function () { m.classList.add('hidden'); m.innerHTML = ''; mOpen = false; U.hideTip(); if (onClose) onClose(); setTimeout(nextModal, 30); };
    return box;
  };
  UI.enqueue = function (fn) { mq.push(fn); if (!mOpen) nextModal(); };
  function nextModal() { if (mOpen || !mq.length) return; var fn = mq.shift(); fn(); }
  /* the 💡 hint button: what to do next, in plain words */
  UI.hintText = function (G) {
    if (!G) return 'Start a game first.';
    if (G.kind === 'tank') {
      if (G.event) return 'Answer the event card first.';
      if (G.food < 20) return 'Food is low. Move more people to the 🥕 Food job (Orders tab), or the young ones will go hungry.';
      if (G.susp >= 60) return 'The Maker is very suspicious. Hand over an invention, put fewer people on the Shield, and send a kind message.';
      if (G.tray.length) return 'You have inventions. Hand one to the Maker (lowers suspicion) or hide it in a secret room (grows the Shield).';
      return 'Read the Maker\'s tape (Orders tab), decide if it is true, then set your people\'s jobs and press End Cycle.';
    }
    if (G.event) return 'An event is waiting. Read the choices: each shows what it costs and what it does.';
    if (G.leaks && G.leaks.length) return 'Something leaked out of the lab. Clean it up before anyone notices!';
    var hot = G.watch ? Out.top(G) : null;
    if (hot && G.watch[hot] >= 50) return D.AGENCIES[hot].name + ' is ' + D.WATCH_STAGES[Out.stage(G.watch[hot])][2].toLowerCase() + ' (' + G.watch[hot] + '). Tap 👀 and file paperwork, or have a quiet cycle.';
    if (G.overdue || G.cash < Sim.upkeep(G)) return 'Money is tight: the next bill is ' + U.money(Sim.upkeep(G)) + '. Sell a blueprint (Out-tray › Market Board shows the best deal) or skip a crisis this cycle.';
    if (G.shield >= 40) return 'Their Shield is at ' + Math.round(G.shield) + '%. Give a blueprint back, warn them honestly, or try a Parley (Lab) to calm them.';
    if (G.tray.length) { var bd = Out.bestDeal(G); return 'You have ' + G.tray.length + ' blueprint' + (G.tray.length > 1 ? 's' : '') + '. ' + (bd ? 'Best deal: ' + bd.b.name + ' pays ' + U.money(bd.v) + '. ' : '') + 'Sell for cash, Keep for a lab perk, or Return to make them cleverer.'; }
    if (!G.scheduledThisCycle) return 'Pick a crisis card (Plan tab), choose a district, and decide what to tell them. Warned Neoterics prepare and invent things you can sell.';
    return 'Your crisis is planned. Press End Cycle to see what happens.';
  };
  UI.closeAll = function () { mq = []; var m = $('modal'); m.classList.add('hidden'); m.innerHTML = ''; mOpen = false; };
  UI.modalOpen = function () { return mOpen || mq.length > 0; };

  /* ---------- HUD ---------- */
  function stat(icon, val, tip, extra, cls) { return '<span class="stat ' + (cls || '') + '"' + T(tip) + '>' + icon + ' ' + val + (extra || '') + '</span>'; }
  function bar(v, col) { return '<span class="bar"><i style="width:' + U.clamp(v, 0, 100) + '%;background:' + col + '"></i></span>'; }
  UI.hud = function () {
    var G = Game.G; if (!G) return;
    if (G.kind === 'tank') { TankUI.hud(G); UI.layout(); UI.compass(G); return; }
    var h = Sim.hab(G);
    $('hud-title').innerHTML = 'Gen ' + G.cycle + ' · ' + (h ? U.esc(h.name) : 'Open Tank');
    var up = Sim.upkeep(G), rate = Sim.shieldRate(G);
    var s = stat('💰', (window.innerWidth <= 420 && Math.abs(G.cash) >= 10000 ? '₵' + (G.cash / 1000).toFixed(1) + 'k' : U.money(G.cash)), '<b>Cash.</b> Pays for crises, supplies and the lab bills. Next bill: <b>' + U.money(up) + '</b>.' + (G.overdue ? ' <b>You are overdrawn!</b>' : ''), '', G.cash < up ? 'bad' : '') +
      stat('👥', Sim.totalPop(G), '<b>Neoterics alive.</b> More minds means faster preparation. Room for ' + Sim.cap(G) * 6 + '.') +
      stat('🤝', Math.round(G.trust), '<b>Trust</b> (0 to 100). High trust: they believe your warnings and prepare well. Low trust grows the Shield. Each new generation drifts back toward 50.', bar(G.trust, G.trust >= 60 ? '#7be07b' : G.trust >= 35 ? '#f2b83a' : '#ff6b5b'), G.trust < 35 ? 'bad' : '') +
      stat('🧠', G.know.toFixed(1), '<b>Know-how.</b> Cleverer Neoterics make better inventions (now <b>Tier ' + Sim.baseTier(G) + '</b>), but also build the Shield faster. Tier 2 at 2, Tier 3 at 4, Tier 4 at 7.') +
      stat('🛡️', U.pct(G.shield), '<b>Shield</b>: their secret project to seal you out. At <b>100%</b> you lose them. Changing ' + (rate >= 0 ? '+' : '') + rate.toFixed(1) + ' per cycle right now.', bar(G.shield, '#4fe0cf'), G.shield >= 50 ? 'bad' : '') +
      stat('🧾', U.money(up), '<b>Upkeep</b> due at the end of this cycle. It grows every cycle.', '', 'upkeep');
    if (G.shield >= 10 || Sim.radical(G) >= 20) s += stat('👍', Sim.loyal(G) + '% loyal · ✊ ' + Sim.radical(G) + '% radical', '<b>Factions.</b> Loyalists <b>' + Sim.loyal(G) + '%</b> (follow Trust; may tip you off about plots). Radicals <b>' + Sim.radical(G) + '%</b> (follow the Shield; they make it likelier the colony turns on you; shown red in the tank).', '', Sim.radical(G) >= 40 ? 'bad' : '');
    if (G.final) s += stat('🌗', 'Final Era: ' + G.final.left, '<b>The Final Era.</b> They have outgrown the tank. In ' + G.final.left + ' cycles a major ending comes, chosen by everything that has happened. Stakes are higher: the Shield moves faster and crises hit harder.', '', 'goal');
    var gp = Sim.goalProgress(G);
    if (gp) s += stat('🎯', (gp.short || gp.txt) + ' · ' + Math.max(0, gp.left) + ' left', '<b>Goal:</b> ' + U.esc(h.goalText) + '<br>Cycles left: ' + Math.max(0, gp.left), '', 'goal');
    s += OutUI.hudChip(G);
    $('stats').innerHTML = s + Help.q('stats');
    var wb = $('btn-watch'); if (wb) wb.onclick = function () { SFX.click(); OutUI.watchPanel(); };
    var md = Sim.mood(G); if (md !== G.saidMood) { var arr = D.SAY[md]; G.saidMood = md; G.said = arr[Math.floor(Math.random() * arr.length)].replace('{g}', G.cycle); }
    var sp = $('speaker'); sp.className = G.saidMood; sp.innerHTML = '🗣️ <b>' + U.esc(G.speaker) + ':</b> “' + U.esc(G.said) + '”';
    var qh = G.queue.map(function (q) {
      var C = { name: Sim.qName(q) + (q.sick ? ' (' + D.SICK[q.sick].name + ')' : ''), icon: Sim.qIcon(q) }, dn = D.DISTRICTS[q.dist].name, w = q.natural ? 'natural' : q.warn;
      var lbl = q.natural ? 'nature' : q.warn === 'honest' ? 'warned' : q.warn === 'silent' ? 'secret' : 'lie';
      var tip = '<b>' + D.SEV[q.sev].name + ' ' + C.name + '</b> hits <b>' + dn + '</b> in ' + q.eta + ' cycle' + (q.eta > 1 ? 's' : '') + '. ' +
        (q.natural ? 'A natural event.' : q.warn === 'honest' ? 'They know, and are preparing.' : q.warn === 'silent' ? 'They do not know.' : 'They think a ' + (D.OPTS[q.toldOpt] || D.CRISES[q.toldType]).name + ' is coming to ' + D.DISTRICTS[q.toldDist].name + '.');
      return '<div class="qchip ' + w + '"' + T(tip) + '><span class="eta">' + q.eta + '</span>' + C.icon + ' ' + C.name + ' → ' + dn + ' <span class="muted">(' + lbl + ')</span></div>';
    }).join('');
    $('queue').innerHTML = qh;
    UI.layout(); UI.compass(G);
    var n = G.tray.length, b = $('traybadge'); b.textContent = n; b.classList.toggle('hidden', !n);
    /* early-money nudge: cash under two bills and something to sell, so the Out-tray lights up */
    var tt = document.querySelector('[data-tab="tray"]'), poor = !!n && G.cash < 2 * up && UI.tab !== 'tray'; if (tt) { if (!tt.getAttribute('data-tip0')) tt.setAttribute('data-tip0', tt.getAttribute('data-tip') || ''); tt.classList.toggle('moneynudge', poor); tt.setAttribute('data-tip', poor ? 'Money is low (under two bills). Sell a blueprint here for cash.' : tt.getAttribute('data-tip0')); }
    $('endinfo').innerHTML = G.scheduledThisCycle ? '✅ Crisis planned. Bills: <b>' + U.money(up) + '</b>' : 'No crisis planned (a quiet cycle).<br>Bills: <b>' + U.money(up) + '</b>';
    $('btn-end').classList.toggle('pulse', G.scheduledThisCycle && !UI.busy);
    $('btn-end').disabled = !!G.over;
  };

  /* Fate Compass: the endings you are trending toward (unfound ones as riddles) */
  UI.compass = function (G) {
    var el = $('compass'); if (!el) return;
    if (Store.settings().compass === false || G.over || !$('hud') || $('hud').classList.contains('hidden')) { el.classList.add('hidden'); return; }
    var c = Endings.compass(G), got = Store.prog().endings || {};
    el.classList.remove('hidden');
    el.innerHTML = '<div class="cmphd"' + T('<b>Fate Compass.</b> The endings your game is drifting toward, with how close each looks. Early on it is foggy; Surveillance and Sociology research (or better seers) sharpen it. Turn it off in Settings for pure surprise.') + '>🧭 Fate <span class="muted">' + ['foggy', 'hazy', 'clear', 'sharp'][Math.min(3, Math.floor(c.acc))] + '</span> ' + Help.q('compass') + '</div>' +
      c.list.map(function (x) { var known = !!got[x.id]; return '<div class="cmprow tipbtn"' + T(known ? '<b>' + x.icon + ' ' + U.esc(x.title) + '</b> (found before). Closeness ' + Math.round(x.w * 100) + '%.' : '<b>??? </b>A riddle: ' + U.esc(x.riddle) + '<br>Closeness ' + Math.round(x.w * 100) + '%.') + '><span class="cmpic">' + (known ? x.icon : '❔') + '</span><span class="cmpt">' + (known ? U.esc(x.title) : '???') + '</span><span class="cmpbar"><i style="width:' + Math.round(x.w * 100) + '%"></i></span></div>'; }).join('');
  };
  /* keep the speaker bubble and crisis chips just under the HUD, whatever its height */
  UI.layout = function () {
    /* sideways phone: a one-row top bar and a slide-out side panel */
    var fl0 = document.body.classList.contains('flipped'), side = fl0 ? window.innerWidth <= 520 : (window.innerHeight <= 520 && window.innerWidth > window.innerHeight && window.innerWidth <= 1000);
    var wasSide = document.body.classList.contains('side');
    if (side !== wasSide) { document.body.classList.toggle('side', side); if (side) document.body.classList.add('panelopen'); setTimeout(function () { if (window.World && World.fitView) World.fitView(); }, 30); }
    var ph = $('panel-handle'), e2 = $('btn-end2'), pnv = $('panel'), inGame = pnv && !pnv.classList.contains('hidden');
    if (ph) { ph.classList.toggle('hidden', !(side && inGame)); ph.querySelector('.ph-ic').textContent = document.body.classList.contains('panelopen') ? '▶' : '◀'; ph.querySelector('.ph-tx').textContent = document.body.classList.contains('panelopen') ? 'Hide' : 'Plan'; }
    if (e2) { var be = $('btn-end'); e2.classList.toggle('hidden', !(side && inGame && !document.body.classList.contains('panelopen'))); if (be) { e2.disabled = be.disabled; e2.textContent = be.textContent; e2.classList.toggle('pulse', be.classList.contains('pulse')); } }
    var hh = $('hud').offsetHeight || 50, sp = $('speaker'), qu = $('queue');
    var bottomSpeaker = !document.body.classList.contains('flipped') && window.innerWidth <= 640;
    var cp = $('compass'); if (cp) cp.style.top = (hh + 6) + 'px';
    /* upright phones: the tutorial card sits at the top of the panel (in the flow), so it never covers the tank or the buttons it points at */
    var co = $('coach'), tb = $('tabbody'), pnl = $('panel'), inPanel = window.innerWidth <= 640 && !document.body.classList.contains('flipped');
    if (co && tb && pnl) { if (inPanel && co.parentNode !== pnl) { pnl.insertBefore(co, tb); co.classList.add('docked'); } else if (!inPanel && co.parentNode === pnl) { $('app').appendChild(co); co.classList.remove('docked'); } }
    /* the side panel starts under the HUD, however many rows the HUD wraps to (landscape phones) */
    var pn = $('panel'), sheet = window.innerWidth <= 640 && !document.body.classList.contains('flipped'), want = sheet ? '' : hh + 'px';
    if (pn && pn.style.top !== want) { pn.style.top = want; if (window.World && World.fitView) World.fitView(); }
    if (bottomSpeaker) { sp.style.top = ''; qu.style.top = (hh + 6) + 'px'; }
    else { sp.style.top = (hh + 6) + 'px'; qu.style.top = (hh + 12 + sp.offsetHeight) + 'px'; }
  };
  /* ---------- panel ---------- */
  UI.setTab = function (t) { UI.tab = t; if (document.body.classList.contains('side') && !document.body.classList.contains('panelopen')) UI.sidePanel(true); document.querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); }); UI.panel(); };
  UI.panel = function () {
    var G = Game.G; if (!G) return;
    var body = $('tabbody'), st = body.scrollTop;
    if (G.kind === 'tank') { var th = TankUI.html(UI.tab, G); body.innerHTML = th != null ? th : logHtml(G); body.scrollTop = st; TankUI.wire(G); wire(G); UI.hud(); return; }
    if (UI.tab === 'plan') body.innerHTML = planHtml(G); else if (UI.tab === 'tray') body.innerHTML = trayHtml(G); else if (UI.tab === 'lab') body.innerHTML = labHtml(G); else body.innerHTML = logHtml(G);
    body.scrollTop = st; wire(G); UI.hud(); Coach.check();
  };
  UI.refresh = function () { UI.panel(); };
  UI.sidePanel = function (open) { if (!document.body.classList.contains('side')) return; document.body.classList.toggle('panelopen', open == null ? !document.body.classList.contains('panelopen') : !!open); UI.layout(); setTimeout(function () { if (window.World && World.fitView) World.fitView(); }, 260); };

  function sevCost(G, t, s) { return Sim.crisisCost(G, t, s); }
  function planHtml(G) {
    var s = UI.sel, h = '';
    if (G.over) return '<div class="done-box">This game is over. Open the menu ☰ to start a new one.</div>';
    var why = Sim.canSchedule(G);
    if (G.scheduledThisCycle) {
      h += '<div class="done-box">✅ <b>Crisis planned for this cycle.</b><br>Press <b>End Cycle</b> to let time run. You can still drop supplies or manage blueprints.</div>';
      h += supplyHtml(G); return h;
    }
    if (why) { h += '<div class="done-box">' + U.esc(why) + '</div>' + supplyHtml(G); return h; }
    var gpc = Sim.goalProgress(G), hbc = Sim.hab(G); if (gpc && hbc && hbc.goal.type === 'hold') h += '<div class="goalcheck"><b>🎯 Goal checklist</b> (all at once, for ' + hbc.goal.need + ' cycles in a row)<br>' + gpc.txt.split(' · ').join('<br>') + '</div>';
    h += '<h3 class="sec"><span class="num">1</span>Pick a crisis card ' + Help.q('plan') + ' <span class="muted small" style="text-transform:none;letter-spacing:0">(or skip for a quiet cycle)</span></h3><div class="hand">';
    if (!G.hand.length) h += '<div class="muted small">You own no working machines. Buy or repair equipment in the 🧪 Lab.</div>';
    G.hand.forEach(function (t) {
      var O = D.OPTS[t], C = D.CRISES[O.fam], cat = D.CATS[O.teach] || D.CATS.chem, lv = Sim.eqLv(G, t), br = G.equip[t] && G.equip[t].broken, mx = Sim.maxSev(G, t);
      h += '<button class="ccard' + (s.type === t ? ' on' : '') + (br ? ' broken' : '') + '" data-card="' + t + '"' + T('<b>' + O.name + '</b> (' + O.machine + ', level ' + lv + ': ' + D.EQUIP_LV[lv] + '). ' + O.tip + '<br>Defense: ' + C.prep + '. Teaches ' + cat.name + '.<br>Operating fee: Mild <b>' + U.money(sevCost(G, t, 0)) + '</b>' + (mx >= 1 ? ', Harsh <b>' + U.money(sevCost(G, t, 1)) + '</b>' : '') + (mx >= 2 ? ', Brutal <b>' + U.money(sevCost(G, t, 2)) + '</b>' : '') + '.' + (br ? '<br><b>Broken:</b> repair it in the Lab.' : '')) + '>' + Help.q('crisis') + '<div class="ic">' + O.icon + '</div><div class="nm">' + O.name + '</div><div class="sub"><span class="cl">They build:</span> ' + C.prepIcon + ' ' + C.prep + '</div><div class="sub"><span class="cl">They invent:</span> ' + cat.icon + ' ' + cat.name + '</div><div class="cost">' + (br ? '🔧 Broken: repair in the 🧪 Lab' : (G.equip[t] && G.equip[t].plugged === false) ? '🔌 Not plugged in: plug it in at 🧪 Lab › Bench' : '<span class="cl">Costs:</span> ' + U.money(sevCost(G, t, 0)) + (mx > 0 ? '–' + U.money(sevCost(G, t, mx)) : '') + '<br><span class="cl">🔧 Level</span> ' + lv) + '</div></button>';
    });
    h += '</div><div class="row" style="margin-top:6px"><button class="btn small" id="reroll"' + T('Throw away this hand and draw new crisis cards. Costs <b>' + U.money(Sim.rerollCost) + '</b>.') + (G.cash < Sim.rerollCost ? ' disabled' : '') + '>🔄 New hand (' + U.money(Sim.rerollCost) + ')</button></div>';
    if (!s.type || !D.OPTS[s.type]) return h + supplyHtml(G);
    var O = D.OPTS[s.type], C = D.CRISES[O.fam], fam = O.fam;
    h += '<h3 class="sec"><span class="num">2</span>Where? <span class="muted small" style="text-transform:none;letter-spacing:0">(or tap the tank)</span></h3><div class="dgrid">';
    D.DISTRICTS.forEach(function (dd, i) {
      var p = G.prep[i][fam];
      h += '<button class="chip' + (s.dist === i ? ' on' : '') + '" data-dist="' + i + '"' + T('<b>' + dd.name + '</b>: ' + dd.tip + '<br>Neoterics here: <b>' + G.pop[i] + '</b>. ' + C.prep + ' already built: <b>' + Math.round(p * 100) + '%</b>.') + '>' + dd.name + '<small>👥 ' + G.pop[i] + ' · ' + C.prepIcon + ' ' + Math.round(p * 100) + '%</small><div class="pbar"><i style="width:' + Math.round(p * 100) + '%"></i></div></button>';
    });
    h += '</div>';
    if (s.dist == null) return h;
    h += '<h3 class="sec"><span class="num">3</span>How harsh?</h3><div class="row">';
    if (s.sev > Sim.maxSev(G, s.type)) s.sev = Math.max(0, Sim.maxSev(G, s.type));
    D.SEV.forEach(function (sv, i) { var c = sevCost(G, s.type, i), lock = i > Sim.maxSev(G, s.type); h += '<button class="chip' + (s.sev === i ? ' on' : '') + '" data-sev="' + i + '"' + T(lock ? 'Upgrade the ' + O.machine + ' in the Lab to run ' + sv.name + ' crises (' + U.money(Sim.upCost(G, s.type)) + ').' : sv.tip + ' Operating fee <b>' + U.money(c) + '</b>.') + (G.cash < c || lock ? ' disabled' : '') + '>' + (lock ? '🔒 ' : '') + sv.name + '<small>' + (lock ? 'upgrade' : U.money(c)) + '</small></button>'; });
    if (fam === 'germ') {
      if (!s.sick || !Sim.sickOK(G, s.sick)) s.sick = 'flu';
      h += '</div><h3 class="sec">🧫 Which sickness?</h3><div class="row">';
      D.SICK_KEYS.forEach(function (k) { var sk = D.SICK[k], ok = Sim.sickOK(G, k); h += '<button class="chip' + (s.sick === k ? ' on' : '') + '" data-sick="' + k + '"' + (ok ? '' : ' disabled') + T('<b>' + sk.name + '.</b> ' + sk.tip + '<br>Spread ' + Math.round(sk.spread * 100) + '% per road, lethality ' + Math.round(sk.lethal * 100) + '% (Mild, unprepared), best warned ' + sk.incub + '+ cycles ahead. Helps: ' + sk.helps + '. Teaches ' + sk.teach + '.' + (ok ? '' : '<br>🔒 Needs Germ Cabinet level ' + sk.lv + (sk.tech ? ' and ' + D.TECH_BY[sk.tech].name : '') + '.')) + '>' + (ok ? sk.icon : '🔒') + ' ' + sk.name + '</button>'; });
    }
    h += '</div><h3 class="sec"><span class="num">4</span>Hits in</h3><div class="row">';
    [1, 2, 3].forEach(function (e) { h += '<button class="chip' + (s.eta === e ? ' on' : '') + '" data-eta="' + e + '"' + T(e + ' cycle' + (e > 1 ? 's' : '') + ' from now. If you warn them, they get <b>' + e + '</b> cycle' + (e > 1 ? 's' : '') + ' to prepare. Brutal + 3 cycles of warning = a better planned invention.') + '>' + e + ' cycle' + (e > 1 ? 's' : '') + '<small>' + (e === 1 ? 'fast' : e === 2 ? 'steady' : 'most prep') + '</small></button>'; });
    if (s.say == null) s.say = true;
    h += '</div><h3 class="sec"><span class="num">5</span>What do you tell them?</h3><div class="msgs two">' +
      '<button class="chip honest' + (s.say !== false ? ' on' : '') + '" data-say="1"' + T('<b>Send a message on the tape.</b> Fill in the words. The truth makes them prepare where it will hit; picking “wrong” words makes it a lie (they prepare for the wrong thing).') + '>📠 Send a message<small>truth or lie: your words</small></button>' +
      '<button class="chip silent' + (s.say === false ? ' on' : '') + '" data-say="0"' + T('<b>Stay silent.</b> No warning. More losses and Trust drops, but desperate minds can make a <b>leap</b>, and surprises set back their cleverness.') + '>🤫 Stay silent<small>a surprise</small></button></div>';
    Hands.derive(G, s);
    h += Hands.composer(G, s);
    h += forecastHtml(G, s);
    var cost = sevCost(G, s.type, s.sev);
    h += '<button class="btn primary big schedbtn" id="schedule"' + (UI.cantPay(G, s) ? ' data-risky="1"' : '') + '' + (G.cash < cost ? ' disabled' : '') + T('Set the rig. Costs <b>' + U.money(cost) + '</b> now.') + '>' + (s.warn === 'honest' ? '📣 Send and schedule' : s.warn === 'silent' ? '🤫 Schedule in secret' : '🎭 Send the lie and schedule') + ' (' + U.money(cost) + ')</button>';
    return h;
  }
  /* honest numbers for the forecast, using the same formulas as the rules */
  UI.forecast = function (G, s) {
    var O = D.OPTS[s.type], fam = O.fam, C = D.CRISES[fam], sv = s.sev + 1, eff = Sim.belief(G), wf = U.clamp(Sim.totalPop(G) / 50, 0.3, 1);
    var tFam = s.toldType && D.OPTS[s.toldType] ? D.OPTS[s.toldType].fam : fam;
    var pReal = G.prep[s.dist][fam], plan = 0, tgtD = s.warn === 'lie' ? s.toldDist : s.dist, tgtH = s.warn === 'lie' ? tFam : fam, p = G.prep[tgtD][tgtH];
    for (var i = 0; i < s.eta; i++) { var g = 0.3 * eff * wf * (1 - p * 0.7); if (s.warn === 'silent') g = (G.flags.spy > 0 ? g * 0.4 : 0); p = Math.min(1, p + g); plan += g * 1.4; p = Math.max(0, p - 0.04); }
    var pAt = s.warn === 'honest' ? p : (s.warn === 'silent' && G.flags.spy > 0 ? p : Math.max(0, pReal - 0.04 * s.eta));
    var lm = (1 - 0.12 * (G.perks.medicine || 0)) * (G.flags.mutation > 0 ? 0.75 : 1);
    var SK = fam === 'germ' ? D.SICK[s.sick || 'flu'] : null, pW = pAt * O.prepW;
    var dead = SK ? Math.round(G.pop[s.dist] * SK.lethal * [1, 1.6, 2.4][s.sev] * (1 - 0.8 * pW) * lm * Lin.sickMul(G, s.sick || 'flu')) : Math.round(G.pop[s.dist] * 0.17 * sv * (1 - 0.8 * pW) * lm * O.loss);
    if (SK) D.NEAR[s.dist].slice(0, SK.roads).forEach(function (n) { dead += Math.round(G.pop[n] * SK.lethal * [1, 1.6, 2.4][s.sev] * 0.6 * SK.spread * (1 - 0.8 * G.prep[n].germ) * lm); });
    else if (sv === 3) D.NEAR[s.dist].slice(0, 2).forEach(function (n) { dead += Math.round(G.pop[n] * 0.17 * 3 * 0.4 * (1 - 0.8 * G.prep[n][fam]) * lm * O.loss); });
    var base = Sim.baseTier(G), out = { dead: dead, prepTo: pAt, cat: O.teach, builds: Math.round(pAt * 5) - Math.round(pReal * 5) };
    if (s.warn === 'honest') { out.chance = plan >= 0.5 ? 1 : 0.5 * [0.55, 1, 1][s.sev]; out.sure = plan >= 0.5; out.tier = Math.min(4, base + (s.eta >= 3 && sv >= 3 ? 1 : 0)); out.trust = '+' + Math.max(0, Math.round(5 - dead / Math.max(1, Sim.totalPop(G)) * 20)); }
    else { out.chance = Math.max(0.05, 0.36 + 0.2 * sv - 0.35 * pAt); out.tier = Math.min(4, base + (sv === 3 ? 1 : 0)); out.leap = sv === 3 ? 0.25 : 0.12; out.trust = '−' + Math.round(3 + dead / Math.max(1, Sim.totalPop(G)) * 45); }
    if (s.warn === 'lie') { out.toldCat = D.OPTS[s.toldType].teach; out.toldChance = plan >= 0.5 ? 1 : 0.3; out.caught = U.clamp(0.3 + G.know * 0.07, 0, 0.9); out.builds = Math.round(p * 5) - Math.round(G.prep[tgtD][tgtH] * 5); }
    return out;
  };
  function forecastHtml(G, s) {
    var f = UI.forecast(G, s), cat = D.CATS[f.cat] || D.CATS.chem, h = '<div class="forecast bpcard" id="forecast"><b>📘 Forecast: what will happen if you do this</b> ' + Help.q('forecast') + '<br><div class="lineitem">💰 It costs <b>' + U.money(Sim.crisisCost(G, s.type, s.sev)) + '</b> now (machine fee).</div>', fam = D.OPTS[s.type].fam, tfam = s.toldType && D.OPTS[s.toldType] ? D.OPTS[s.toldType].fam : fam;
    var tierTxt = function (t) { return 'Tier ' + t + ' ' + D.TIER_NAME[t] + ' (about ' + U.money(D.TIER_VALUE[t] * (G.market[f.cat] || 1)) + ')'; };
    if (s.warn === 'honest') {
      h += '<div class="lineitem">🏗️ They build about <b>' + Math.max(0, f.builds) + '</b> ' + D.CRISES[fam].prep.toLowerCase() + ' in ' + D.DISTRICTS[s.dist].name + ' (' + Math.round(f.prepTo * 100) + '% ready).</div>';
      h += '<div class="lineitem">💀 Expected losses: <b>about ' + f.dead + '</b>.</div>';
      h += '<div class="lineitem">' + cat.icon + ' Planned invention: ' + (f.sure ? '<b>guaranteed</b> (they will be well prepared): a ' : '<b>' + Math.round(f.chance * 100) + '%</b> chance of a ') + tierTxt(f.tier) + (f.sure ? '' : '. Give them more time (Hits in 2–3) to make it certain') + '.</div>';
      h += '<div class="lineitem">🤝 Trust about <b>' + f.trust + '</b>. 🧠 They grow cleverer while they prepare.</div>';
    } else {
      if (s.warn === 'lie') h += '<div class="lineitem">🏗️ They build about <b>' + Math.max(0, f.builds) + '</b> ' + D.CRISES[tfam].prep.toLowerCase() + ' in ' + D.DISTRICTS[s.toldDist].name + ', for nothing. Maybe a ' + (D.CATS[f.toldCat] || cat).icon + ' ' + (D.CATS[f.toldCat] || cat).name + ' invention (' + Math.round(f.toldChance * 100) + '%).</div>';
      h += '<div class="lineitem">💀 Expected losses: <b>about ' + f.dead + '</b>' + (s.sev === 2 ? ' (spills into neighbours)' : '') + '.</div>';
      h += '<div class="lineitem">' + cat.icon + ' Desperate invention: <b>' + Math.round(f.chance * 100) + '%</b> chance of a ' + tierTxt(f.tier) + ', with a <b>' + Math.round(f.leap * 100) + '%</b> chance to leap one tier higher.</div>';
      if (s.warn === 'silent') h += '<div class="lineitem">💥 If they survive the surprise (few losses): a <b>Know-how burst</b> and a ' + Math.round((0.08 + 0.04 * (s.sev + 1)) * 100) + '% chance of a <b>breakthrough</b> one tier higher.</div>';
      h += '<div class="lineitem">🤝 Trust about <b>' + f.trust + '</b>' + (s.warn === 'lie' ? '. 🕵️ <b>' + Math.round(f.caught * 100) + '%</b> chance they catch the lie (Trust −16, Shield +8).' : '.') + '</div>';
      if (G.flags.spy > 0) h += '<div class="lineitem">👁️ They are reading your notes: they will partly prepare anyway.</div>';
    }
    if (s.warn === 'honest' && Sim.complacency(G) < 1) h += '<div class="lineitem">😴 <b>Complacent:</b> you have warned them ' + G.warnStreak + ' times in a row, so they prepare ' + Math.round((1 - Sim.complacency(G)) * 100) + '% less. A secret crisis, a lie or a quiet cycle wakes them up.</div>';
    else if (s.warn === 'honest' && (G.warnStreak || 0) >= 2) h += '<div class="lineitem">😴 This is warning number ' + (G.warnStreak + 1) + ' in a row: from the next one they start to grow complacent.</div>';
    if (G.watch) { var deadly = s.sev >= 1 || f.dead >= 8, fam2 = D.OPTS[s.type].fam; if (fam2 === 'germ') h += '<div class="lineitem">👀 Using the Germ Cabinet: <b>+8 Health Board</b>' + (deadly ? ', and more if people get sick' : '') + '.</div>'; else if (deadly && ['flood', 'drought', 'fire', 'fog', 'quake', 'freeze'].indexOf(fam2) >= 0) h += '<div class="lineitem">👀 A deadly ' + D.CRISES[fam2].name.toLowerCase() + ' can raise the <b>Environmental Agency</b> (+' + (4 + 2 * s.sev) + ') and may leak out of the lab.</div>'; }
    if (Store.settings().perform !== false) h += '<div class="lineitem">🖐️ You work the machine by hand: the numbers above are <b>full force</b>. Stop partway for <b>mercy</b> (fewer losses, smaller invention chance); Skip runs it at 70%.</div>';
    var left = G.cash - Sim.crisisCost(G, s.type, s.sev), up = Sim.upkeep(G);
    if (left < up) h += '<div class="lineitem" style="color:#ffb4a8">⚠️ <b>Careful:</b> after this you will have ' + U.money(left) + ', less than the next bill (' + U.money(up) + '). Sell a blueprint first, or you will be overdrawn.</div>';
    return h + '</div>';
  }
  UI.cantPay = function (G, s) { return s.type && G.cash - Sim.crisisCost(G, s.type, s.sev) < Sim.upkeep(G); };
  function supplyHtml(G) {
    var d = UI.sel.dist != null ? UI.sel.dist : 0, can = !G.suppliedThisCycle && G.cash >= Sim.supplyCost;
    return '<h3 class="sec">📦 Supply drop ' + Help.q('supply') + '</h3><div class="row" style="align-items:center"><select id="supDist"' + T('Which district gets the supplies') + '>' + D.DISTRICTS.map(function (dd, i) { return '<option value="' + i + '"' + (i === d ? ' selected' : '') + '>' + dd.name + '</option>'; }).join('') + '</select><button class="btn small good" id="supply"' + (can ? '' : ' disabled') + T('Drop metal, thread and food into the tank. Costs <b>' + U.money(Sim.supplyCost) + '</b>. Trust +4, 3 new Neoterics, and it speeds up any preparation there. Once per cycle.') + '>📦 Drop supplies (' + U.money(Sim.supplyCost) + ')</button></div>' + (G.suppliedThisCycle ? '<div class="muted small">Already dropped supplies this cycle.</div>' : '');
  }
  function stars(n) { return '<span class="stars">' + '★'.repeat(n) + '<span style="color:#56606a">' + '★'.repeat(4 - n) + '</span></span>'; }
  function trayHtml(G) {
    var h = '', best = Out.bestDeal(G), blocked = Sim.salesBlocked(G);
    h += '<div class="row"><button class="btn blue" id="btn-board"' + T('Open the Market Board: prices, news, buyers in town and your drawer.') + '>📋 Market Board</button>' + (best ? '<span class="bestdeal small"' + T('The best offer for anything in your drawer right now.') + '>⭐ Best deal: <b>' + U.money(best.v) + '</b> for the ' + U.esc(best.bp.unrolled ? best.bp.name : 'rolled blueprint') + ' (' + best.b.icon + ' ' + U.esc(best.b.name) + ')</span>' : '') + '</div>';
    if (blocked) h += '<div class="warnbox">⛔ ' + U.esc(blocked) + '</div>';
    if (G.tray.length) h += Hands.trayZones(false) + '<div class="small muted">' + Help.q('tray') + ' Unroll a blueprint by dragging it sideways, then drag it to a box above (or use its buttons).</div>';
    if (!G.tray.length) h += '<div class="muted">No blueprints waiting. Crises push the Neoterics to invent; blueprints slide out of the hatch at the end of a cycle.</div>';
    G.tray.forEach(function (bp) {
      if (!bp.unrolled) { h += Hands.rolled(bp); return; }
      var cat = D.CATS[bp.cat], top = Out.buyersFor(G, bp)[0], v = top ? top.v : Sim.price(G, bp), lv = G.perks[bp.cat] || 0, tr = 4 + bp.tier * 2, kn = 0.25 + bp.tier * 0.25, ss = Out.shouldSell(G, bp);
      h += '<div class="bp' + (bp.leap ? ' leap' : '') + (best && best.bp === bp ? ' star' : '') + '"><div class="top" data-dragbp="' + bp.id + '"' + T('Drag me to Sell, Keep or Give back') + '><span class="ic"' + T('<b>' + cat.name + '</b> invention') + '>' + cat.icon + '</span><div><div class="nm">' + (best && best.bp === bp ? '⭐ ' : '') + U.esc(bp.name) + ' ' + Help.q('blueprint') + '</div><div class="meta">' + stars(bp.tier) + ' Tier ' + bp.tier + ' ' + D.TIER_NAME[bp.tier] + ' · ' + cat.name + ' · ' + (bp.from === 'gift' ? 'a gift' : bp.leap ? '🚀 a leap!' : bp.from) + ' · gen ' + bp.gen + '</div><div class="meta">' + OutUI.riskTag(bp) + ' ' + OutUI.freshBar(G, bp) + ' <span class="hint ' + ss[0] + '"' + T('<b>Should I sell?</b> ' + ss[1]) + '>💡 ' + (ss[0] === 'sell' ? 'Sell' : 'Hold') + '</span></div></div></div>' +
        '<div class="acts"><button class="btn small warnc" data-sell="' + bp.id + '"' + (blocked ? ' disabled' : '') + T('Sell it. Best offer now: <b>' + U.money(v) + '</b>' + (top ? ' from ' + U.esc(top.b.name) : '') + '. You pick the buyer and can haggle. Selling the same kind often lowers its price for a while.') + '>💰 Sell ~' + U.money(v) + '</button>' +
        '<button class="btn small blue" data-keep="' + bp.id + '"' + (lv >= 2 ? ' disabled' : '') + T(lv >= 2 ? 'Your lab already has this perk at max level (2).' : 'Keep it for your lab: <b>' + cat.perk + '</b>. Perk level ' + lv + ' → ' + (lv + 1) + '. Free.') + '>🧪 Keep (perk ' + (lv + 1) + ')</button>' +
        '<button class="btn small good" data-give="' + bp.id + '"' + T('Give it back to the colony: Trust <b>+' + tr + '</b>, Know-how <b>+' + kn.toFixed(2) + '</b>. Cleverer Neoterics invent better things, but think about the Shield.') + '>🤲 Return</button></div></div>';
    });
    h += '<h3 class="sec">📊 Prices (Tier 2) · ' + Out.season(G).icon + ' ' + Out.season(G).name + '</h3><table class="mkt">';
    D.CAT_KEYS.forEach(function (c) {
      h += '<tr' + T(U.esc(Out.kidLine(G, c))) + '><td>' + D.CATS[c].icon + ' ' + D.CATS[c].name + (G.boom[c] > 0 ? ' 🔥' : '') + (G.flags.contract && G.flags.contract.cat === c ? ' 📝×2' : '') + '</td><td class="r"><b>' + U.money(Out.listFor(G, c, 2)) + '</b> ' + OutUI.arrow(Out.trend(G, c)) + '</td></tr>';
    });
    return h + '</table>';
  }
  function labHtml(G) { return LabUI.html(G); }
  UI.colonyHtml = function (G) {
    var h = '<h3 class="sec">📈 Meters</h3>', rate = Sim.shieldRate(G);
    h += '<div class="meter">🤝 Belief in your warnings: <b>' + Math.round(Sim.belief(G) * 100) + '%</b> (from Trust' + (G.lies ? ', minus ' + G.lies + ' remembered lie' + (G.lies > 1 ? 's' : '') : '') + '). Higher = they prepare harder.</div>';
    h += '<div class="meter">🛡️ Shield change per cycle: <b>' + (rate >= 0 ? '+' : '') + rate.toFixed(1) + '</b>. It grows with Know-how and when Trust is under 45; it shrinks when Trust is high.</div>';
    h += '<div class="meter">🧠 Inventions are now <b>Tier ' + Sim.baseTier(G) + '</b>. Heavy losses cost them Know-how.</div>';
    h += '<div class="meter">🧾 Next bill <b>' + U.money(Sim.upkeep(G)) + '</b>. Overdrawn twice in a row = repossessed.' + (G.overdue ? ' <b style="color:#ff9a8a">Overdrawn now!</b>' : '') + '</div>';
    h += '<div class="meter">🏠 Room: <b>' + Sim.cap(G) + '</b> per district. Crowding (85%+) makes them grumble.</div>';
    var gp = Sim.goalProgress(G), hb = Sim.hab(G);
    if (gp) { h += '<h3 class="sec">🎯 Habitat goal</h3><div class="meter"><b>' + U.esc(hb.goalText) + '</b><br>Progress: ' + gp.txt + ' · ' + Math.max(0, gp.left) + ' cycles left</div><div class="meter">Bonus stars: ' + hb.stars.map(function (x, i) { return (Sim.STARS[hb.id][i](G) ? '✅ ' : '⬜ ') + U.esc(x); }).join('<br>') + '</div>'; }
    else h += '<div class="meter">🏆 Score so far: <b>' + Sim.score(G).toLocaleString('en-US') + '</b> (earnings + 10 per cycle + 5 per invention).</div>';
    h += '<div class="meter">⚖️ Loyalists <b>' + Sim.loyal(G) + '%</b> · Radicals <b>' + Sim.radical(G) + '%</b>. Radicals make it likelier the colony turns on you; loyalists sometimes warn you of plots.</div>';
    h += '<div class="meter">😴 Warnings in a row: <b>' + (G.warnStreak || 0) + '</b>' + (Sim.complacency(G) < 1 ? ' (complacent: prep −' + Math.round((1 - Sim.complacency(G)) * 100) + '%)' : '') + '. After 3 in a row they start to coast.</div>';
    var pw = Sim.parleyWhy(G);
    h += '<h3 class="sec">🗣️ Parley</h3><div class="meter">Meet the Speaker at the glass. Costs <b>' + U.money(Sim.parleyCost(G)) + '</b> and one blueprint as a token: <b>Shield −15, Trust +5</b>. Once every 5 cycles.</div>';
    if (pw) h += '<div class="muted small">' + U.esc(pw) + '</div>';
    else h += '<div class="row" style="align-items:center"><select id="parleyBp"' + T('The blueprint you hand over as a token') + '>' + G.tray.map(function (bp) { return '<option value="' + bp.id + '">' + D.CATS[bp.cat].icon + ' ' + U.esc(bp.name) + ' (T' + bp.tier + ')</option>'; }).join('') + '</select><button class="btn small good" id="parley"' + T('Parley: ' + U.money(Sim.parleyCost(G)) + ' and the chosen blueprint. Shield −15, Trust +5.') + '>🗣️ Parley (' + U.money(Sim.parleyCost(G)) + ')</button></div>';
    h += '<h3 class="sec">🧪 Lab perks <span class="muted small" style="text-transform:none;letter-spacing:0">(keep blueprints to fill the shelf)</span></h3>';
    D.CAT_KEYS.forEach(function (c) { var lv = G.perks[c] || 0, cat = D.CATS[c]; h += '<div class="perk"' + T(cat.perk) + '><span class="ic">' + cat.icon + '</span><div><b>' + cat.name + '</b> <span class="lv">' + (lv ? 'Level ' + lv : '—') + '</span><br><span class="muted">' + cat.perk + '</span></div></div>'; });
    return h + supplyHtml(G);
  };
  UI.logView = 'log';
  function logHtml(G) {
    var tabs = '<div class="row" style="margin-bottom:8px"><button class="chip' + (UI.logView === 'log' ? ' on' : '') + '" data-lv="log">📖 Log</button><button class="chip' + (UI.logView === 'chron' ? ' on' : '') + '" data-lv="chron"' + T('The colony’s own history: great events and named heroes, generation by generation') + '>📜 Chronicle</button><button class="chip' + (UI.logView === 'lin' ? ' on' : '') + '" data-lv="lin"' + T('What they believe, their legends, family lines and the graveyard') + '>💭 Beliefs & Legends</button></div>';
    if (UI.logView === 'lin') return tabs + LabUI.lineage(G);
    if (UI.logView === 'chron') {
      var hh = (G.heroes || []).slice(0, 8).map(function (x) { return '<div class="logrow good"><span class="c">Gen ' + x.c + '</span><b>' + U.esc(x.n) + '</b></div>'; }).join('');
      return tabs + (hh ? '<h3 class="sec">🏅 Heroes</h3>' + hh : '') + '<h3 class="sec">🗂️ The chronicle</h3>' + ((G.chron || []).map(function (l) { return '<div class="logrow invent"><span class="c">Gen ' + l.c + '</span>' + U.esc(l.t) + '</div>'; }).join('') || '<div class="muted">Nothing yet.</div>');
    }
    return tabs + logRows(G);
  }
  function logRows(G) { return G.log.map(function (l) { return '<div class="logrow ' + l.k + '"><span class="c">Gen ' + l.c + '</span>' + U.esc(l.t) + '</div>'; }).join('') || '<div class="muted">Nothing yet.</div>'; }

  function wire(G) {
    var body = $('tabbody'), s = UI.sel;
    var on = function (sel, fn) { body.querySelectorAll(sel).forEach(function (b) { b.addEventListener('click', function (e) { if (b.disabled) return; SFX.click(); fn(b, e); }); }); };
    on('[data-card]', function (b) { s.type = b.getAttribute('data-card'); if (s.toldType === s.type) s.toldType = null; SFX.card(); UI.panel(); if (s.dist != null) World.select(s.dist); });
    on('[data-dist]', function (b) { s.dist = +b.getAttribute('data-dist'); World.select(s.dist); UI.panel(); });
    on('[data-sev]', function (b) { s.sev = +b.getAttribute('data-sev'); UI.panel(); });
    on('[data-sick]', function (b) { s.sick = b.getAttribute('data-sick'); UI.panel(); });
    if (UI.tab === 'plan') Hands.wireComposer(G, s);
    if (UI.tab === 'tray' && G.kind !== 'tank') Hands.wireTray(G, false);
    on('[data-eta]', function (b) { s.eta = +b.getAttribute('data-eta'); UI.panel(); });
    on('[data-say]', function (b) { s.say = b.getAttribute('data-say') === '1'; UI.panel(); });
    var tt = $('toldType'); if (tt) tt.onchange = function () { s.toldType = tt.value; UI.panel(); };
    var td = $('toldDist'); if (td) td.onchange = function () { s.toldDist = +td.value; UI.panel(); };
    var sd = $('supDist'); if (sd) sd.onchange = function () { s.dist = +sd.value; World.select(s.dist); };
    var rr = $('reroll'); if (rr) rr.onclick = function () { if (Sim.reroll(G)) { s.type = null; SFX.card(); Game.changed(); } };
    var sp = $('supply'); if (sp) sp.onclick = function () { var d = +$('supDist').value; if (Sim.supply(G, d)) { SFX.good(); World.dropCrate(d); U.toast('📦 Supplies dropped into ' + D.DISTRICTS[d].name + ' (' + U.money(Sim.supplyCost) + ')', 'good'); Game.changed(); } };
    var sc = $('schedule'); if (sc) sc.onclick = function () { Game.schedule(); };
    on('[data-sell]', function (b) { Hands.haggle(G, +b.getAttribute('data-sell')); });
    var bb = $('btn-board'); if (bb) bb.onclick = function () { SFX.click(); OutUI.board(); };
    on('[data-keep]', function (b) { Game.keep(+b.getAttribute('data-keep')); });
    on('[data-give]', function (b) { Game.give(+b.getAttribute('data-give')); });
    if (UI.tab === 'log') on('[data-lv]', function (b) { UI.logView = b.getAttribute('data-lv'); UI.panel(); });
    if (UI.tab === 'lab' && G.kind !== 'tank') LabUI.wire(G);
    on('[data-buy]', function (b) { Game.buy(b.getAttribute('data-buy')); });
    var pl = $('parley'); if (pl) pl.onclick = function () { Game.parley(+$('parleyBp').value); };
    var sb = $('schedule'); if (sb && sb.getAttribute('data-risky')) { sb.onclick = null; U.armed(sb, '⚠️ Tap again: you will be overdrawn', function () { Game.schedule(); }); }
  }

  /* ---------- district hover popup (3D) ---------- */
  UI.districtTip = function (d) {
    var G = Game.G; if (!G) return ''; var dd = D.DISTRICTS[d], h = '<b>' + dd.name + '</b><br>' + dd.tip + '<br>👥 <b>' + G.pop[d] + '</b> / ' + Sim.cap(G) + ' Neoterics';
    var built = D.CRISIS_KEYS.filter(function (k) { return G.prep[d][k] >= 0.1; }).map(function (k) { return D.CRISES[k].prepIcon + ' ' + D.CRISES[k].prep + ' ' + Math.round(G.prep[d][k] * 100) + '%'; });
    if (built.length) h += '<br>Defenses: ' + built.join(', ');
    G.queue.forEach(function (q) { if (q.dist === d) h += '<br>⏳ ' + Sim.qIcon(q) + ' ' + Sim.qName(q) + ' in ' + q.eta + (q.warn === 'honest' ? ' (warned)' : q.warn === 'silent' ? ' (secret)' : ' (lie)'); if (q.warn === 'lie' && q.toldDist === d) h += '<br>🎭 They expect a ' + (D.OPTS[q.toldOpt] || D.CRISES[q.toldType]).name + ' here'; });
    return h + '<br><i>Tap to target this district.</i>';
  };

  /* ---------- end-of-cycle report ---------- */
  /* "What just happened": three plain sentences at the top of the report */
  UI.justHappened = function (G, rep) {
    var t = [];
    rep.impacts.forEach(function (im) { var nm = (D.OPTS[im.opt] || D.CRISES[im.type]).name; t.push((im.natural ? 'Nature sent ' + (/^[aeiou]/i.test(nm) ? 'an ' : 'a ') : 'Your ') + nm.toLowerCase() + ' hit ' + D.DISTRICTS[im.d].name + (im.dead ? ': ' + im.dead + ' died' : ': nobody died') + (im.warn === 'honest' && G.prep[im.d][im.type] > 0.3 ? (im.dead ? '. Being ready kept it from being worse.' : ', because they were ready.') : im.warn === 'lie' ? (im.caught ? ', and they caught your lie.' : ', and they believed your lie.') : im.warn === 'silent' ? ', with no warning.' : '.')); });
    if (!rep.impacts.length) t.push('No crisis hit this generation.');
    if (rep.newBp.length) t.push('They invented ' + rep.newBp.map(function (b) { return 'the ' + b.name; }).join(' and ') + ' (look in the Out-tray).');
    var dc = Math.round(rep.cashTo - rep.cashFrom); t.push('Your cash went ' + (dc >= 0 ? 'up ' : 'down ') + U.money(Math.abs(dc)) + ' (bills were ' + U.money(rep.bills) + ').');
    if (rep.defy) t.push('⚠️ They turned on you: ' + rep.defy.title + '.');
    if (G.leaks && G.leaks.length) t.push('Something leaked out of the lab: clean it up next!');
    return '<div class="justhappened"><b>What just happened</b><br>' + t.map(U.esc).join('<br>') + '</div>';
  };
  UI.report = function (G, rep, done) {
    var L = [];
    var line = function (cls, ic, txt) { L.push('<div class="repline ' + cls + '"><span class="ic">' + ic + '</span><div>' + txt + '</div></div>'); };
    var prepByKey = {}; rep.prep.forEach(function (p) { var k = p.d + p.h; prepByKey[k] = prepByKey[k] || { d: p.d, h: p.h, gain: 0, spied: p.spied }; prepByKey[k].gain += p.gain; });
    Object.keys(prepByKey).forEach(function (k) { var p = prepByKey[k], C = D.CRISES[p.h]; line('info', C.prepIcon, (p.spied ? 'Reading your notes, they quietly prepared ' : 'They worked on ') + '<b>' + C.prep.toLowerCase() + '</b> in ' + D.DISTRICTS[p.d].name + ' (+' + Math.round(p.gain * 100) + '% ready).'); });
    rep.impacts.forEach(function (im) {
      var C = { name: (D.OPTS[im.opt] || D.CRISES[im.type]).name + (im.sick ? ' (' + D.SICK[im.sick].name + ')' : ''), icon: (D.OPTS[im.opt] || D.CRISES[im.type]).icon };
      line(im.dead > 3 ? 'bad' : 'info', C.icon, '<b>' + (im.natural ? 'Nature: ' : '') + D.SEV[im.sev].name + ' ' + C.name + '</b> hit ' + D.DISTRICTS[im.d].name + (im.spill.length ? ' (and spilled next door)' : '') + '. ' + (im.dead ? '<b>' + im.dead + '</b> ' + (im.dead === 1 ? 'Neoteric' : 'Neoterics') + ' lost.' : 'No one was lost.') + (im.fled && im.fled.n ? ' ' + im.fled.n + ' fled to ' + D.DISTRICTS[im.fled.to].name + '.' : '') + (im.knowLost ? ' Their experts died too: Know-how −' + im.knowLost.toFixed(1) + '.' : ''));
      if (im.caught === true) line('bad', '🕵️', '<b>They caught your lie.</b> Trust −16, Shield +8. Your warnings are worth less now.');
      else if (im.caught === false) line('good', '🎭', 'Your lie held. They blame bad luck.');
    });
    if (rep.panic) line('bad', '😱', U.esc(rep.panic));
    rep.impacts.forEach(function (im) { if (im.loyalty) line('info', '🪧', '<b>Loyalty test</b> (a lie shows who still obeys you): ' + (im.loyalty.obey.length ? im.loyalty.obey.join(', ') + ' prepared as told.' : 'no district obeyed.') + (im.loyalty.defy.length ? ' ' + im.loyalty.defy.join(' and ') + ' ignored you: radicals live there.' : '') + ' (+1 lab note)'); if (im.setback) line('info', '🧠', 'Caught unprepared, their plans were upended: Know-how −' + im.setback.toFixed(2) + '.'); });
    if (rep.distract && rep.distract < 1 && rep.shieldFrom > 0) line('info', '🛡️', 'Busy preparing, fewer of them worked on the Shield this cycle (−' + Math.round((1 - rep.distract) * 100) + '%).');
    if (rep.brokePromise) line('bad', '💔', 'You broke your promise of a quiet cycle. Trust −15.');
    rep.newBp.forEach(function (bp) { line('invent', D.CATS[bp.cat].icon, 'New blueprint: <b>' + U.esc(bp.name) + '</b> (Tier ' + bp.tier + ' ' + D.CATS[bp.cat].name + (bp.leap ? ', <b>a LEAP!</b>' : '') + '). It is in your Out-tray.'); });
    if (rep.withheld) line('bad', '✊', 'On strike: ' + rep.withheld + ' blueprint(s) stayed inside the tank.');
    if (rep.defy) line('bad', '⚠️', '<b>They turned on you. ' + rep.defy.title + ':</b> ' + U.esc(rep.defy.text));
    if (rep.disarmed) { }
    if (rep.grown) line('good', '🐣', rep.grown + ' new Neoterics were born.');
    if (rep.crowded) line('bad', '🏚️', 'The tank is crowded: Trust −3. Thin them out, or keep a 🌾 Farming invention for more room.');
    line('info', '🧾', 'Lab bills paid: <b>' + U.money(rep.bills) + '</b>.' + (G.overdue ? ' <b>You are overdrawn.</b> Get back above ₵0 by next cycle.' : ''));
    if (rep.twist) line(rep.twist.behind ? 'good' : 'bad', '🔀', '<b>Twist: ' + U.esc(rep.twist.title) + '.</b> ' + U.esc(rep.twist.text));
    if (rep.auto) line('info', '📰', '<b>' + U.esc(rep.auto.title) + ':</b> ' + U.esc(rep.auto.text));
    OutUI.reportLines(G, rep, line);
    var dl = function (ic, a, b, fmt, inv) { var d = b - a, cls = (inv ? -d : d) > 0.05 ? 'up' : (inv ? -d : d) < -0.05 ? 'down' : ''; return '<span class="dl">' + ic + ' ' + fmt(b) + ' <span class="' + cls + '">' + (Math.abs(d) < 0.05 ? '' : (d > 0 ? '+' : '−') + fmt(Math.abs(d))) + '</span></span>'; };
    var deltas = '<div class="deltas">' + dl('💰', rep.cashFrom, rep.cashTo, U.money) + dl('👥', rep.popFrom, rep.popTo, function (v) { return Math.round(v); }) + dl('🤝', rep.trustFrom, rep.trustTo, function (v) { return Math.round(v); }) + dl('🧠', rep.knowFrom, rep.knowTo, function (v) { return v.toFixed(1); }) + dl('🛡️', rep.shieldFrom, rep.shieldTo, function (v) { return Math.round(v) + '%'; }, true) + '</div>';
    UI.enqueue(function () {
      var quick = Store.settings().quick, body = quick ? '<details class="repmore"><summary>Details (' + L.length + ' lines)</summary><div class="rep">' + L.join('') + '</div></details>' : '<div class="rep">' + L.join('') + '</div>';
      var box = UI.modal('<h2>Generation ' + rep.cycle + ' report ' + Help.q('report') + '</h2>' + UI.justHappened(G, rep) + deltas + body + Hands.replyHtml(G) + '<div class="btns">' + (rep.newBp.length ? '<button class="btn blue" id="rp-tray">📜 Open Out-tray</button>' : '') + '<button class="btn primary" id="rp-ok">Next generation ▶</button></div>', '', done);
      box.querySelector('#rp-ok').onclick = function () { SFX.click(); box._close(); };
      Hands.wireReply(G, box);
      var t = box.querySelector('#rp-tray'); if (t) t.onclick = function () { SFX.click(); UI.setTab('tray'); box._close(); };
    });
  };

  /* ---------- events with choices ---------- */
  UI.eventModal = function (G) {
    var ev = G.event; if (!ev) return;
    UI.enqueue(function () {
      var vis = Hands.visitorHtml(ev);
      var h = '<h2>' + (ev.icon || '📨') + ' ' + U.esc(ev.title) + '</h2>' + (vis || '<p>' + U.esc(ev.text) + '</p>') + '<div class="evchoice">' + ev.choices.map(function (c, i) {
        var poor = c.cost && G.cash < c.cost; return '<button class="btn ' + (i === 0 ? 'blue' : '') + '" data-ch="' + i + '"' + (poor ? ' disabled' : '') + '>' + U.esc(c.label) + (c.cost ? ' (' + U.money(c.cost) + ')' : '') + '<small>' + U.esc(c.tip || '') + (poor ? ' Not enough cash.' : '') + '</small></button>';
      }).join('') + '</div>';
      var box = UI.modal(h);
      box.querySelectorAll('[data-ch]').forEach(function (b) { b.onclick = function () {
        var ci = +b.getAttribute('data-ch'), chf = JSON.stringify((ev.choices[ci] || {}).fx || '');
        if (/contract/.test(chf) && !b._signed) { box._close(); Hands.sign(ev.title, function () { var r2 = Sim.answer(G, ci); Game.changed(); }); return; }
        if (/hidetank/.test(chf)) { World.sheet(true); U.toast('🧺 You throw a sheet over the tank', '', 2200); }
        var r = (G.kind === 'tank' ? Tank : Sim).answer(G, ci); if (r && r.why) { U.toast(r.why, 'bad'); return; } SFX.click(); box._close(); if (r && r.msg) U.toast('📨 ' + U.esc(r.msg), '', 5000); Game.changed(); Game.afterEvents(); }; });
    });
  };

  /* ---------- first-time intro cards for each new mechanic ---------- */
  UI.INTRO = {
    flip: ['⤢', 'A narrow screen', 'Tip: tap <b>⤢ Flip</b> (bottom right of the tank) to play sideways with a much bigger tank. Tap it again to go back.'],
    watch: ['👀', 'The world is watching', 'Six government agencies keep an eye on your lab. Each has a meter (👀, tap it at the top). Deadly crises, sickness, leaks, big sales and spies raise it; quiet cycles, paperwork and fair dealing lower it. At 100 they act, and that can end your game.'],
    leak: ['💧', 'Something leaked', 'Crises can leak out of the lab: water under the door, smoke, a strange glow, a sick mouse. Clean it up quickly with your hands before anyone notices. Containment tech makes leaks rarer.'],
    bp: ['📜', 'Your first blueprint', 'The Neoterics invented something. Open the <b>Out-tray</b>: <b>sell</b> it for cash, <b>keep</b> it as a lab perk (it appears on your shelf), or <b>return</b> it to make them happier and cleverer.'],
    shield: ['🛡️', 'They are building a Shield', 'The rings rising around the tank are their <b>Shield</b>. It grows with <b>Know-how</b> and when <b>Trust</b> is low. At <b>100%</b> they seal the tank for good. High Trust shrinks it. Keeping a <b>🔩 Building</b> invention knocks it back.'],
    defy: ['⚠️', 'They turned on you', 'When the Shield passes 25%, the Neoterics start acting against you: <b>sabotage</b>, <b>strikes</b>, jammed rigs, fake blueprints, and reading your notes. Win back their Trust to calm them.'],
    caught: ['🕵️', 'Caught in a lie', 'Lies are risky: the cleverer they are, the likelier they see through you. Each caught lie lowers how much they <b>believe</b> future warnings.'],
    event: ['📨', 'Events', 'Every few cycles something happens: visitors, offers, requests and surprises. Each choice shows its cost and effect before you pick.'],
    overdue: ['🧾', 'Overdrawn', 'Your cash went below zero after bills. Get back above <b>₵0</b> by the end of the next cycle, or the bank takes the lab. What earns money: <b>sell a blueprint</b> (Out-tray, ⭐ marks the best deal), and next cycle <b>warn them</b> of a crisis they can prepare for: a well-prepared, warned crisis always gives a blueprint. A quiet cycle saves the machine fee but earns nothing.']
  };
  UI.intro = function (id) {
    if (Store.seen(id)) return; Store.markSeen(id); var c = UI.INTRO[id];
    UI.enqueue(function () { var box = UI.modal('<div class="howcard" style="margin:6px"><div class="pic">' + c[0] + '</div><h4>' + c[1] + '</h4><p>' + c[2] + '</p></div><div class="btns"><button class="btn primary" id="in-ok">Got it</button></div>', 'small'); box.querySelector('#in-ok').onclick = function () { SFX.click(); box._close(); }; });
  };
  return UI;
})();

/* ---------- Coach: a short tutorial that moves on when the player actually does each step ---------- */
var Coach = (function () {
  var C = {}, $ = U.$;
  C.STEPS = [
    { t: 'Pick a <b>crisis card</b>. Its lines say what <b>they build</b>, what <b>they invent</b> and what it <b>costs</b>. Tap ❓ for more.', done: function () { return !!UI.sel.type; }, tab: 'plan' },
    { t: 'Pick a <b>district</b>: tap one in the tank, or a button in the panel.', done: function () { return UI.sel.dist != null; }, tab: 'plan' },
    { t: 'Keep <b>📠 Send a message</b> on and set <b>Hits in</b> to <b>3 cycles</b>. Read the <b>Forecast</b>: that is what your warning buys.', done: function () { return UI.sel.eta === 3 && UI.sel.warn === 'honest'; }, tab: 'plan' },
    { t: 'Press <b>📣 Send and schedule</b>. A marker appears over the district.', done: function () { return Game.G && Game.G.queue.length > 0; }, tab: 'plan' },
    { t: 'Press <b>End Cycle</b> and <b>watch them prepare</b>: gold workers rush to build defenses.', done: function () { return Game.G && Game.G.cycle > 1; } },
    { t: 'Open the <b>📜 Out-tray</b>. <b>Sell</b> your starter blueprint for cash (or keep it as a perk).', done: function () { return C.tradedOnce; }, tab: 'tray' },
    { t: 'That is the loop. Keep planning crises, warning them (or not), and paying the bills. Watch <b>🤝 Trust</b> and the <b>🛡️ Shield</b>.', done: function () { return false; }, last: true }
  ];
  C.step = -1; C.tradedOnce = false;
  C.start = function () { C.step = 0; C.tradedOnce = false; C.show(); };
  C.stop = function () { C.step = -1; $('coach').classList.add('hidden'); document.body.classList.remove('coaching'); var s = Store.settings(); s.tutorial = false; Store.saveSettings(s); clearGlow(); };
  function clearGlow() { document.querySelectorAll('.glow').forEach(function (e) { e.classList.remove('glow'); }); }
  C.show = function () {
    var el = $('coach'); if (C.step < 0 || !Game.G) { el.classList.add('hidden'); document.body.classList.remove('coaching'); return; }
    var s = C.STEPS[C.step]; el.classList.remove('hidden'); document.body.classList.add('coaching');
    el.innerHTML = '<div class="step">STEP ' + (C.step + 1) + ' OF ' + C.STEPS.length + '</div>' + s.t + '<div class="cbtns"><button id="co-skip">Skip tutorial</button>' + (s.last ? '<button id="co-done" style="font-weight:800">Done ✓</button>' : '<button id="co-next">Next ›</button>') + '</div>';
    $('co-skip').onclick = C.stop; var n = $('co-next'); if (n) n.onclick = function () { C.step++; C.show(); }; var d = $('co-done'); if (d) d.onclick = C.stop;
    clearGlow();
    if (C.step === 4) $('btn-end').classList.add('glow');
    if (C.step === 5) { var tb = document.querySelector('[data-tab="tray"]'); if (tb) tb.classList.add('glow'); }
  };
  C.check = function () { if (C.step < 0) return; var s = C.STEPS[C.step]; if (s && s.done()) { C.step++; if (C.step >= C.STEPS.length) { C.stop(); return; } SFX.tick(); C.show(); } };
  return C;
})();
