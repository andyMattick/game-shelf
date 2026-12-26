/* Neoterica menus: main menu (Continue, New Game, Load, Settings, How to Play), profiles, saves, campaign map, end screen.
   All confirmations are tap-twice buttons; no browser dialogs. */
var Menu = (function () {
  var M = {}, D = DATA, $ = U.$, T = U.tipAttr;
  function show(html, cls) { var m = $('menu'); m.innerHTML = '<div class="mbox ' + (cls || '') + '">' + html + '</div>'; m.classList.remove('hidden'); U.hideTip(); return m.firstChild; }
  M.hide = function () { $('menu').classList.add('hidden'); $('menu').innerHTML = ''; U.hideTip(); };
  M.isOpen = function () { return !$('menu').classList.contains('hidden'); };
  function when(t) { if (!t) return ''; var d = new Date(t); return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function runsHtml(prog) {
    var r = prog.runs || []; if (!r.length) return '<p class="muted small">No finished endless runs yet.</p>';
    return '<table class="mkt">' + r.map(function (x, i) { return '<tr><td>' + ['🥇', '🥈', '🥉', '4.', '5.'][i] + ' <b>' + x.score.toLocaleString('en-US') + '</b></td><td>' + x.cycles + ' gens</td><td>' + (D.DIFF[x.diff] ? D.DIFF[x.diff].name : '') + '</td><td>' + ({ sealed: '🛡️ sealed', broke: '🏚️ broke', extinct: '🕯️ extinct' }[x.reason] || x.reason) + '</td></tr>'; }).join('') + '</table>';
  }
  M.runsHtml = runsHtml;
  function metaLine(m) { return '<span' + T('Mode') + '>' + (m.mode === 'campaign' ? '🗺️ ' : '♾️ ') + U.esc(m.hab) + '</span> · <span' + T('Generation') + '>Gen ' + m.cycle + '</span> · <span' + T('Cash') + '>💰 ' + U.money(m.cash) + '</span> · <span' + T('Neoterics alive') + '>👥 ' + m.pop + '</span> · <span' + T('Shield') + '>🛡️ ' + m.shield + '%</span>' + (m.over ? ' · <b>ended</b>' : ''); }

  /* ---------- main menu ---------- */
  M.main = function () {
    var p = Store.cur(), auto = Store.loadAuto(), inGame = !!Game.G && !Game.G.over, prog = Store.prog();
    var cont = inGame ? '<button class="btn primary" id="mm-cont">▶ Continue<small>Back to your tank (Gen ' + Game.G.cycle + ')</small></button>'
      : auto && !auto.over ? '<button class="btn primary" id="mm-cont">▶ Continue<small>' + metaLine(Store.meta(auto)) + '</small></button>'
      : '<button class="btn" id="mm-cont" disabled>▶ Continue<small>No game in progress yet</small></button>';
    var h = '<div class="title"><h1>NEOTERICA</h1><div class="tag">Grow a tiny, fast-living people. Tell them what is coming. Sell what they invent. Hope they never stop needing you.</div>' +
      '<button class="profchip" id="mm-prof"' + T('Switch, create or delete player profiles. Each profile has its own saves, progress and settings.') + '>' + p.av + ' ' + U.esc(p.name) + ' ▾</button></div>' +
      '<div class="menulist">' + cont +
      '<button class="btn" id="mm-new">✨ New Game<small>Endless tank or the campaign</small></button>' +
      '<button class="btn" id="mm-load">📂 Load<small>Autosave and your save slots</small></button>' +
      (inGame ? '<button class="btn" id="mm-save">💾 Save Game<small>Make a named save of this tank</small></button><button class="btn" id="mm-quit">⏏️ Save and quit<small>Saved; Continue brings you back</small></button><button class="btn" id="mm-retire">🚪 ' + (Game.G.kind === 'tank' ? 'Go dormant (end this game)' : 'Retire (end this game)') + '<small>Close the lab now: an ending follows from how you played (tap twice)</small></button>' : '') +
      '<button class="btn" id="mm-set">⚙️ Settings<small>Sound, speed, text size, tutorial</small></button>' +
      '<button class="btn" id="mm-how">❓ How to Play<small>The rules on ' + DATA.HOW.length + ' cards</small></button></div>' + (window.SHELF && SHELF.onShelf ? '<p style="text-align:center;margin:10px 0 0"><a id="shelfBack" href="../../index.html" style="color:#f2b83a;font-weight:800">← Back to the Game Shelf</a></p>' : '') +
      '<div style="text-align:center;margin-top:10px"><button class="btn small" id="mm-runs"' + T('Your top 5 endless runs on this profile') + '>🏆 Best runs</button> <button class="btn small" id="mm-miles"' + T('Lifetime milestones for this profile') + '>🏅 Milestones</button> <button class="btn small" id="mm-book"' + T('Every ending you have found, and riddles for the rest') + '>📕 Endings Book (' + Object.keys(prog.endings || {}).length + ' / ' + Endings.ALL.length + ')</button></div>' +
      '<p class="small muted" style="text-align:center;margin-top:12px">Endless best: <b style="color:#fff">' + (prog.best || 0).toLocaleString('en-US') + '</b>' + (prog.bestCycle ? ' (gen ' + prog.bestCycle + ')' : '') + ' · Campaign stars: <b style="color:#f2b83a">' + Object.keys(prog.stars).reduce(function (a, k) { return a + prog.stars[k]; }, 0) + ' / ' + D.HABITATS.length * 3 + '</b></p>';
    var box = show(h);
    var c = box.querySelector('#mm-cont'); c.onclick = function () { SFX.unlock(); SFX.click(); if (inGame) { M.hide(); Game.resume(); } else if (auto) { M.hide(); Game.start(auto); } };
    box.querySelector('#mm-new').onclick = function () { SFX.unlock(); SFX.click(); M.newGame(); };
    box.querySelector('#mm-load').onclick = function () { SFX.unlock(); SFX.click(); M.load(); };
    var sv = box.querySelector('#mm-save'); if (sv) sv.onclick = function () { SFX.click(); M.save(); };
    var qt = box.querySelector('#mm-quit'); if (qt) qt.onclick = function () { SFX.click(); Store.autosave(Game.G); Game.leave(); U.toast('💾 Saved. Continue brings you back.', 'good'); M.main(); };
    var rt = box.querySelector('#mm-retire'); if (rt) U.armed(rt, '🚪 Tap again to end this game', function () { var G = Game.G; M.hide(); Game.resume(); if ((G.kind === 'tank' ? Tank : Sim).retire(G)) { Game.changed(); Game.finish(); } });
    box.querySelector('#mm-set').onclick = function () { SFX.unlock(); SFX.click(); M.settings(); };
    box.querySelector('#mm-how').onclick = function () { SFX.unlock(); SFX.click(); M.how(M.main); };
    box.querySelector('#mm-miles').onclick = function () { SFX.click(); var pr = Store.prog(), mi = pr.miles || {}, L = pr.life || {}; var b3 = show('<h2>🏅 Milestones</h2><p class="small">' + Store.cur().av + ' ' + U.esc(Store.cur().name) + ' · best Legacy ' + (pr.bestLegacy || 0).toLocaleString('en-US') + (L.bestGrade ? ' (' + L.bestGrade + ')' : '') + ' · games ' + (L.games || 0) + '</p>' + Endings.MILESTONES.map(function (m) { return '<div class="perk"><span class="ic">' + (mi[m[0]] ? m[1] : '⬜') + '</span><div><b>' + m[2] + '</b>' + (mi[m[0]] ? ' <span class="muted">· ' + new Date(mi[m[0]]).toLocaleDateString() + '</span>' : '') + '</div></div>'; }).join('') + '<div class="btns"><button class="btn" id="mi-x">Back</button></div>'); b3.querySelector('#mi-x').onclick = function () { SFX.click(); M.main(); }; };
    box.querySelector('#mm-book').onclick = function () { SFX.click(); LabUI.book(M.main); };
    box.querySelector('#mm-runs').onclick = function () { SFX.click(); var b2 = show('<h2>🏆 Best endless runs</h2><p class="small">' + Store.cur().av + ' ' + U.esc(Store.cur().name) + '</p>' + runsHtml(Store.prog()) + '<div class="btns"><button class="btn" id="rn-x">Back</button></div>'); b2.querySelector('#rn-x').onclick = function () { SFX.click(); M.main(); }; };
    box.querySelector('#mm-prof').onclick = function () { SFX.unlock(); SFX.click(); M.profiles(); };
    Game.pauseHud(true);
  };

  /* ---------- profiles ---------- */
  M.profiles = function () {
    var d = Store.data(), av = Store.AV[0];
    var h = '<h2>👤 Player profiles</h2><p>Each profile keeps its own saves, campaign stars, best score and settings.</p>';
    d.list.forEach(function (p) {
      var cur = p.id === d.cur;
      h += '<div class="slot"><div><b>' + p.av + ' ' + U.esc(p.name) + '</b>' + (cur ? ' <span class="muted small">(playing now)</span>' : '') + '</div><div class="sb">' + (cur ? '' : '<button class="btn small blue" data-sw="' + p.id + '">Switch</button>') + (d.list.length > 1 ? '<button class="btn small" data-del="' + p.id + '"' + T('Delete this profile and all its saves (tap twice)') + '>🗑️</button>' : '') + '</div></div>';
    });
    h += '<h3 class="sec">Rename this profile</h3><div class="row"><input type="text" id="pf-ren" maxlength="20" value="' + U.esc(Store.cur().name) + '"' + T('Your name. On the Game Shelf it is also your shelf name.') + '><button class="btn blue" id="pf-rn">✏️ Rename</button></div><h3 class="sec">New profile</h3><div class="row"><input type="text" id="pf-name" maxlength="20" placeholder="Name"><button class="btn good" id="pf-add">＋ Create</button></div><div class="avs" id="pf-avs">' + Store.AV.map(function (a, i) { return '<button data-av="' + a + '"' + (i === 0 ? ' class="on"' : '') + T('Pick an icon') + '>' + a + '</button>'; }).join('') + '</div><div class="btns"><button class="btn" id="pf-x">Back</button></div>';
    var box = show(h);
    box.querySelectorAll('[data-av]').forEach(function (b) { b.onclick = function () { av = b.getAttribute('data-av'); box.querySelectorAll('[data-av]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    box.querySelector('#pf-add').onclick = function () { Game.leave(); Store.create(box.querySelector('#pf-name').value, av); Game.applySettings(); SFX.good(); U.toast('Profile created', 'good'); M.main(); };
    box.querySelectorAll('[data-sw]').forEach(function (b) { b.onclick = function () { Game.leave(); Store.switchTo(b.getAttribute('data-sw')); Game.applySettings(); SFX.click(); U.toast('Switched to ' + U.esc(Store.cur().name), 'good'); M.main(); }; });
    box.querySelectorAll('[data-del]').forEach(function (b) { U.armed(b, 'Delete?', function () { var id = b.getAttribute('data-del'); if (id === Store.data().cur) Game.leave(); Store.remove(id); Game.applySettings(); M.profiles(); }); });
    box.querySelector('#pf-rn').onclick = function () { if (Store.rename(Store.cur().id, box.querySelector('#pf-ren').value)) { SFX.good(); U.toast('Renamed to ' + U.esc(Store.cur().name), 'good'); M.profiles(); } };
    box.querySelector('#pf-x').onclick = function () { SFX.click(); M.main(); };
  };

  /* ---------- new game ---------- */
  M.amb = [];
  function ambHtml() {
    return '<div class="habinfo" style="margin-top:10px"><b style="font-size:17px">⭐ Ambitions (optional)</b><p class="small">Pick up to 3 personal goals for your next game. Each one you meet earns a star on the end screen.</p><div class="row">' + Endings.AMBITIONS.map(function (a) { return '<button class="chip' + (M.amb.indexOf(a.id) >= 0 ? ' on' : '') + '" data-amb="' + a.id + '"' + T('<b>' + a.name + '</b>' + (a.mode === 'tank' ? ' (The Tank)' : ' (as the Maker)') + ': ' + a.tip) + '>' + a.icon + ' ' + a.name + (a.mode === 'tank' ? ' 🐜' : '') + '</button>'; }).join('') + '</div></div>';
  }
  function withAmb(G) { G.ambitions = M.amb.filter(function (id) { var a = Endings.ambition(id); return a && (a.mode === 'tank') === (G.kind === 'tank'); }); return G; }
  M.withAmb = withAmb;
  M.newGame = function () {
    var s = Store.settings(), diff = s.diff || 'standard';
    var h = '<h2>✨ New Game</h2>' + (Game.G && !Game.G.over ? '<p class="small">Your current tank stays in the autosave until you start a new one. Make a named save first if you want to keep it.</p>' : '') +
      '<div class="habinfo"><b style="font-size:17px">♾️ Endless: the Open Tank</b><p>One habitat, as long as you can last. Bills climb, the Neoterics grow cleverer, and sooner or later they try to seal you out. Play for a high score.</p><div class="row">' +
      Object.keys(D.DIFF).map(function (k) { var dd = D.DIFF[k]; return '<button class="chip' + (k === diff ? ' on' : '') + '" data-diff="' + k + '"' + T(dd.tip + ' Start cash ' + U.money(dd.cash) + '.') + '>' + dd.icon + ' ' + dd.name + '<small>start ' + U.money(dd.cash) + '</small></button>'; }).join('') +
      '</div><div class="btns"><button class="btn primary" id="ng-end">Start Endless ▶</button></div></div>' +
      '<div class="habinfo" style="margin-top:10px"><b style="font-size:17px">🐜 The Tank: play the Neoterics</b><p>Switch sides. The computer is the Maker: mysterious, and sometimes a liar. Read its tape, assign your people, and finish a secret Shield before suspicion fills.</p><div class="btns"><button class="btn" id="ng-tank-end"' + T('Endless: tank after tank, each Maker sharper than the last') + '>Endless tanks ▶</button><button class="btn blue" id="ng-tank-camp"' + T('Four tanks, four Makers') + '>Tank campaign ▶</button></div></div>' +
      '<div class="habinfo" style="margin-top:10px"><b style="font-size:17px">🗺️ Campaign</b><p>Seven harder habitats on a branching map, each with its own goal, quirks and bonus stars.</p><div class="btns"><button class="btn blue" id="ng-camp">Open the map ▶</button></div></div>' +
      ambHtml() + '<div class="btns"><button class="btn" id="ng-x">Back</button></div>';
    var box = show(h);
    box.querySelectorAll('[data-amb]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-amb'), i = M.amb.indexOf(id); if (i >= 0) M.amb.splice(i, 1); else if (M.amb.length < 3) M.amb.push(id); else { U.toast('Pick at most 3 Ambitions', 'bad'); return; } SFX.click(); b.classList.toggle('on', M.amb.indexOf(id) >= 0); }; });
    box.querySelectorAll('[data-diff]').forEach(function (b) { b.onclick = function () { diff = b.getAttribute('data-diff'); s.diff = diff; Store.saveSettings(s); box.querySelectorAll('[data-diff]').forEach(function (x) { x.classList.toggle('on', x === b); }); SFX.click(); }; });
    box.querySelector('#ng-end').onclick = function () { SFX.good(); M.hide(); Game.start(Sim.newGame('endless', diff, null)); };
    box.querySelector('#ng-camp').onclick = function () { SFX.click(); M.campaign(); };
    var startNew = function (btn, fn) { var auto = Store.loadAuto(); if (auto && !auto.over) { U.armed(btn, '⚠️ Tap again: replace your saved game', fn); } else btn.onclick = fn; };
    startNew(box.querySelector('#ng-tank-end'), function () { SFX.good(); M.hide(); Game.start(withAmb(Tank.newGame('endless', diff, 't1'))); });
    box.querySelector('#ng-tank-camp').onclick = function () { SFX.click(); M.tankMap(); };
    var endBtn = box.querySelector('#ng-end'); endBtn.onclick = null; startNew(endBtn, function () { SFX.good(); M.hide(); Game.start(withAmb(Sim.newGame('endless', diff, null))); });
    box.querySelector('#ng-x').onclick = function () { SFX.click(); M.main(); };
  };
  M.campaign = function (selId) {
    var prog = Store.prog(), sel = selId || D.HABITATS.filter(function (h) { return Store.habUnlocked(h.id) && !prog.stars[h.id]; })[0] || D.HABITATS[0];
    if (typeof sel === 'string') sel = D.HABITATS.filter(function (h) { return h.id === sel; })[0];
    var lines = '';
    D.HABITATS.forEach(function (h) { h.next.forEach(function (n) { var t = D.HABITATS.filter(function (x) { return x.id === n; })[0]; lines += '<line x1="' + h.x + '%" y1="' + h.y + '%" x2="' + t.x + '%" y2="' + t.y + '%" stroke="' + (prog.stars[h.id] ? '#f2b83a' : '#3a4a52') + '" stroke-width="3" stroke-dasharray="' + (prog.stars[h.id] ? '0' : '6 5') + '"/>'; }); });
    var nodes = D.HABITATS.map(function (h, i) {
      var un = Store.habUnlocked(h.id), st = prog.stars[h.id] || 0;
      return '<button class="cnode' + (un ? '' : ' locked') + (st ? ' done' : '') + (h.id === sel.id ? ' sel' : '') + '" style="left:' + h.x + '%;top:' + h.y + '%" data-hab="' + h.id + '"' + T('<b>' + h.name + '</b><br>' + h.goalText + (un ? '' : '<br>🔒 Finish a habitat that leads here to unlock.')) + '><div class="orb">' + (un ? (i + 1) : '🔒') + '</div><div class="lbl">' + U.esc(h.name) + '</div><div class="st">' + (st ? '★'.repeat(st) : '') + '</div></button>';
    }).join('');
    var un = Store.habUnlocked(sel.id), st = prog.stars[sel.id] || 0;
    var h = '<h2>🗺️ Campaign</h2><p class="small">Pick your route: each fork offers two different habitats. Finishing either one opens the next.</p><div class="cmap"><svg>' + lines + '</svg>' + nodes + '</div>' +
      '<div class="habinfo"><b style="font-size:17px">' + U.esc(sel.name) + '</b> ' + (st ? '<span class="stars">' + '★'.repeat(st) + '</span>' : '') + '<p>' + U.esc(sel.intro) + '</p><p><b style="color:#ffe7b0">🎯 Goal:</b> ' + U.esc(sel.goalText) + '<br><b style="color:#ffe7b0">⭐ Bonus stars:</b> ' + sel.stars.map(U.esc).join(' · ') + '</p></div>' +
      '<div class="btns"><button class="btn" id="cm-x">Back</button><button class="btn primary" id="cm-go"' + (un ? '' : ' disabled') + '>' + (un ? 'Start “' + U.esc(sel.name) + '” ▶' : '🔒 Locked') + '</button></div>';
    var box = show(h, 'wide');
    box.querySelectorAll('[data-hab]').forEach(function (b) { b.onclick = function () { SFX.click(); M.campaign(b.getAttribute('data-hab')); }; });
    box.querySelector('#cm-x').onclick = function () { SFX.click(); M.newGame(); };
    var cmgo = box.querySelector('#cm-go'), cmfn = function () { if (!un) return; SFX.good(); M.hide(); Game.start(withAmb(Sim.newGame('campaign', 'standard', sel.id))); };
    var au = Store.loadAuto(); if (un && au && !au.over) U.armed(cmgo, '⚠️ Tap again: replace your saved game', cmfn); else cmgo.onclick = cmfn;
  };

  M.tankMap = function (selId) {
    var prog = Store.prog(), st = prog.tstars || {}, tanks = Tank.TANKS, sel = tanks.filter(function (t) { return t.id === selId; })[0] || tanks.filter(function (t, i) { return !st[t.id] && (i === 0 || st[tanks[i - 1].id]); })[0] || tanks[0];
    var unlocked = function (i) { return i === 0 || !!st[tanks[i - 1].id]; };
    var h = '<h2>🐜 Tank campaign</h2><p class="small">Four tanks, four Makers. Seal one to unlock the next.</p><div class="row">' + tanks.map(function (t, i) { var un = unlocked(i); return '<button class="chip' + (t.id === sel.id ? ' on' : '') + '" data-tk="' + t.id + '"' + (un ? '' : ' disabled') + T(t.intro) + '>' + (un ? (i + 1) : '🔒') + '. ' + U.esc(t.name) + ' ' + (st[t.id] ? '★'.repeat(st[t.id]) : '') + '</button>'; }).join('') + '</div>' +
      '<div class="habinfo" style="margin-top:10px"><b style="font-size:17px">' + U.esc(sel.name) + '</b><p>' + U.esc(sel.intro) + '</p><p class="small">The Maker tells the truth about <b>' + Math.round(sel.maker.honest * 100) + '%</b> of the time, runs drills about <b>' + Math.round(sel.maker.test * 100) + '%</b>, and looks in about <b>' + Math.round(sel.maker.watch * 100) + '%</b> of cycles. Shield: <b>' + sel.shieldCost + '</b> work. Reset after generation <b>' + sel.limit + '</b>.</p></div>' +
      '<div class="btns"><button class="btn" id="tk-x">Back</button><button class="btn primary" id="tk-go">Start “' + U.esc(sel.name) + '” ▶</button></div>';
    var box = show(h, 'wide');
    box.querySelectorAll('[data-tk]').forEach(function (b) { b.onclick = function () { SFX.click(); M.tankMap(b.getAttribute('data-tk')); }; });
    box.querySelector('#tk-x').onclick = function () { SFX.click(); M.newGame(); };
    var go = box.querySelector('#tk-go'), fn = function () { SFX.good(); M.hide(); Game.start(M.withAmb(Tank.newGame('campaign', 'standard', sel.id))); };
    var auto = Store.loadAuto(); if (auto && !auto.over) U.armed(go, '⚠️ Tap again: replace your saved game', fn); else go.onclick = fn;
  };
  /* ---------- load / save ---------- */
  M.load = function () {
    var auto = Store.loadAuto(), list = Store.slots();
    var h = '<h2>📂 Load</h2><p class="small">Profile: ' + Store.cur().av + ' <b>' + U.esc(Store.cur().name) + '</b></p>';
    if (auto) h += '<div class="slot"><div><b>🔄 Autosave</b><div class="sm">' + metaLine(Store.meta(auto)) + ' · ' + when(auto.at) + '</div></div><div class="sb"><button class="btn small primary" id="ld-auto">Load</button><button class="btn small" id="ld-dauto"' + T('Delete the autosave (tap twice)') + '>🗑️</button></div></div>';
    list.forEach(function (s, i) { h += '<div class="slot"><div><b>💾 ' + U.esc(s.name) + '</b><div class="sm">' + metaLine(s) + ' · ' + when(s.at) + '</div></div><div class="sb"><button class="btn small primary" data-ld="' + i + '">Load</button><button class="btn small" data-dl="' + i + '"' + T('Delete this save (tap twice)') + '>🗑️</button></div></div>'; });
    if (!auto && !list.length) h += '<p class="muted">No saves yet for this profile. Start a New Game: it autosaves as you play.</p>';
    h += '<div class="btns"><button class="btn" id="ld-x">Back</button></div>';
    var box = show(h);
    var la = box.querySelector('#ld-auto'); if (la) la.onclick = function () { SFX.click(); var g = Store.loadAuto(); if (g) { M.hide(); Game.start(g); } };
    var da = box.querySelector('#ld-dauto'); if (da) U.armed(da, 'Delete?', function () { Store.clearAuto(); if (Game.G) Game.leave(); M.load(); });
    box.querySelectorAll('[data-ld]').forEach(function (b) { b.onclick = function () { SFX.click(); var g = Store.loadSlot(+b.getAttribute('data-ld')); if (!g) { U.toast('That save could not be loaded.', 'bad'); return; } M.hide(); Game.start(g); }; });
    box.querySelectorAll('[data-dl]').forEach(function (b) { U.armed(b, 'Delete?', function () { Store.delSlot(+b.getAttribute('data-dl')); M.load(); }); });
    box.querySelector('#ld-x').onclick = function () { SFX.click(); M.main(); };
  };
  M.save = function () {
    var G = Game.G, list = Store.slots(); if (!G) return;
    var h = '<h2>💾 Save Game</h2><p class="small">The game also autosaves after every action. Named saves let you keep several tanks or go back later.</p><div class="row"><input type="text" id="sv-name" maxlength="28" value="' + U.esc((Sim.hab(G) ? Sim.hab(G).name : 'Open Tank') + ', gen ' + G.cycle) + '"><button class="btn good" id="sv-new">＋ New save</button></div><div style="margin-top:10px">';
    list.forEach(function (s, i) { h += '<div class="slot"><div><b>💾 ' + U.esc(s.name) + '</b><div class="sm">' + metaLine(s) + ' · ' + when(s.at) + '</div></div><div class="sb"><button class="btn small" data-ov="' + i + '"' + T('Overwrite this save with your current tank (tap twice)') + '>Overwrite</button><button class="btn small" data-dl="' + i + '"' + T('Delete (tap twice)') + '>🗑️</button></div></div>'; });
    h += '</div><div class="btns"><button class="btn" id="sv-x">Back</button></div>';
    var box = show(h);
    box.querySelector('#sv-new').onclick = function () { if (Store.saveSlot(G, box.querySelector('#sv-name').value)) { SFX.good(); U.toast('💾 Saved', 'good'); M.save(); } else U.toast('Could not save here (storage full or blocked).', 'bad'); };
    box.querySelectorAll('[data-ov]').forEach(function (b) { U.armed(b, 'Overwrite?', function () { var i = +b.getAttribute('data-ov'); Store.saveSlot(G, list[i].name, i); SFX.good(); U.toast('💾 Saved over “' + U.esc(list[i].name) + '”', 'good'); M.save(); }); });
    box.querySelectorAll('[data-dl]').forEach(function (b) { U.armed(b, 'Delete?', function () { Store.delSlot(+b.getAttribute('data-dl')); M.save(); }); });
    box.querySelector('#sv-x').onclick = function () { SFX.click(); M.main(); };
  };

  /* ---------- settings ---------- */
  M.settings = function () {
    var s = Store.settings();
    var row = function (id, label, on, tip) { return '<label class="setrow"' + T(tip) + '><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '></label>'; };
    var h = '<h2>⚙️ Settings</h2><p class="small">Saved for ' + Store.cur().av + ' <b>' + U.esc(Store.cur().name) + '</b>.</p>' +
      row('st-snd', '🔊 Sound', s.sound, 'Sound effects on or off') + row('st-fast', '⏩ Fast cycles', s.fast, 'Shorter animations at the end of each cycle') + row('st-quick', '🐇 Quick cycle', s.quick, 'No camera moves during the cycle, very short animations, and a short report (tap Details to see everything)') +
      row('st-big', '🔠 Bigger text', s.big, 'Larger panel text') + row('st-low', '📱 Lower graphics', s.low, 'Half resolution and fewer particles: smoother on older phones') + row('st-cmp', '🧭 Fate Compass', s.compass !== false, 'Show the endings you are trending toward. Turn off for pure surprise.') + row('st-perf', '🖐️ Perform crises by hand', s.perform !== false, 'When a crisis comes due, work the bench machine yourself (turn, crank, pull, squeeze). Off = it runs automatically.') + row('st-tut', '🧑‍🏫 Tutorial in my next game', s.tutorial, 'Show the step-by-step coach next time you start a game') +
      '<div class="setrow"><span>💬 Intro cards</span><button class="btn small" id="st-seen"' + T('Show the one-time explanation cards again (tap twice)') + '>Show again</button></div>' +
      '<div class="btns"><button class="btn primary" id="st-ok">Done</button></div>';
    var box = show(h);
    var save = function () { Store.saveSettings(s); Game.applySettings(); };
    box.querySelector('#st-snd').onchange = function (e) { s.sound = e.target.checked; save(); SFX.click(); };
    box.querySelector('#st-fast').onchange = function (e) { s.fast = e.target.checked; save(); };
    box.querySelector('#st-quick').onchange = function (e) { s.quick = e.target.checked; save(); };
    box.querySelector('#st-perf').onchange = function (e) { s.perform = e.target.checked; save(); };
    box.querySelector('#st-cmp').onchange = function (e) { s.compass = e.target.checked; save(); };
    box.querySelector('#st-low').onchange = function (e) { s.low = e.target.checked; save(); };
    box.querySelector('#st-big').onchange = function (e) { s.big = e.target.checked; save(); };
    box.querySelector('#st-tut').onchange = function (e) { s.tutorial = e.target.checked; save(); };
    U.armed(box.querySelector('#st-seen'), 'Reset?', function () { Store.resetSeen(); U.toast('Intro cards will show again', 'good'); });
    box.querySelector('#st-ok').onclick = function () { SFX.click(); M.main(); };
  };

  /* ---------- how to play ---------- */
  M.how = function (back, after, tank) {
    var cards = tank && D.HOW_TANK ? D.HOW_TANK : D.HOW;
    var h = '<h2>❓ How to Play' + (tank ? ': The Tank' : '') + ' ' + Help.q('words') + '</h2><div class="howgrid">' + cards.map(function (c, i) { return '<div class="howcard"><div class="n">' + (i + 1) + '</div><div class="pic">' + c[0] + '</div><h4>' + c[1] + '</h4><p>' + c[2] + '</p></div>'; }).join('') + '</div>' +
      '<p class="small" style="margin-top:12px"><b style="color:#fff">Controls:</b> drag the tank to turn it, wheel or pinch to zoom, tap a district to target it. Hover or long-press any icon for details. On a phone held upright, the ⤢ Flip button turns the game sideways.</p>' +
      '<div class="btns"><button class="btn primary" id="hw-ok">' + (after ? 'Start playing ▶' : 'Back') + '</button></div>';
    var box = show(h, 'wide');
    box.querySelector('#hw-ok').onclick = function () { SFX.click(); if (after) { M.hide(); after(); } else (back || M.main)(); };
  };

  /* ---------- end screen ---------- */
  M.end = function (G) {
    var o = G.over, tank = G.kind === 'tank', h = tank ? null : Sim.hab(G), prog = Store.prog(), extra = '', en = Endings.byId(o.ending) || { icon: '🏁', title: o.title, scene: o.text, tape: '', chron: '' };
    if (tank) extra = '<p style="font-size:16px;color:#fff">Score: <b>' + Tank.score(G).toLocaleString('en-US') + '</b> · Tanks sealed: <b>' + G.sealed + '</b></p>';
    else if (G.mode === 'endless') { var sc = Sim.score(G), best = sc > (prog.best || 0); extra = '<p style="font-size:18px;color:#fff">Score: <b>' + sc.toLocaleString('en-US') + '</b>' + (best ? ' <span style="color:#f2b83a">New best!</span>' : ' (best ' + (prog.best || 0).toLocaleString('en-US') + ')') + '</p>'; }
    if (o.win && o.stars) extra += '<p style="font-size:30px;text-align:center" class="stars">' + '★'.repeat(o.stars) + '<span style="color:#56606a">' + '★'.repeat(Math.max(0, 3 - o.stars)) + '</span></p>';
    if (o.win && h) extra += '<p class="small">' + h.stars.map(function (x, i) { return (Sim.STARS[h.id][i](G) ? '✅ ' : '⬜ ') + U.esc(x); }).join('<br>') + '</p>';
    var nexts = o.win && h ? h.next : [];
    var rk = Endings.RANKS[en.rank || 'triumph'], lg = o.legacy || Endings.legacy(G), met = o.ambMet || Endings.ambitionsMet(G), amb = G.ambitions || [];
    var rankLine = '<div class="rankline" style="color:' + rk[2] + '">' + rk[0] + ' ' + rk[1] + ': ' + U.esc(en.title) + '. Legacy ' + lg.grade + '.' + (amb.length ? ' ' + '⭐'.repeat(met.length) + ' (' + met.length + '/' + amb.length + ' Ambitions)' : '') + '</div>';
    var rs = Endings.reasons(G, en); rankLine += '<div class="rankwhy small"><b>Why ' + rk[1] + '?</b> ' + U.esc(rs.why.charAt(0).toUpperCase() + rs.why.slice(1)) + '.<br>' + rs.list.map(function (x) { return '• ' + U.esc(x); }).join('<br>') + '</div>';
    var ambList = amb.length ? '<p class="small">' + amb.map(function (id) { var a = Endings.ambition(id); return (met.indexOf(id) >= 0 ? '⭐ ' : '⬜ ') + a.icon + ' ' + U.esc(a.name); }).join('<br>') + '</p>' : '';
    var html = '<div class="endart">' + en.icon + '</div>' + rankLine + '<h2 style="text-align:center">' + U.esc(en.title) + '</h2>' + (o.newEnding ? '<p style="text-align:center;color:#f2b83a;font-weight:800">📕 New ending for your Endings Book!</p>' : '') + '<p style="text-align:center">' + U.esc(en.scene) + '</p>' + (en.tape ? '<div class="tapebox" style="text-align:center">' + U.esc(en.tape) + '</div>' : '') + (en.chron ? '<p class="small muted" style="text-align:center">The chronicle’s last line: ' + U.esc(en.chron) + '</p>' : '') + extra +
      '<p class="small" style="text-align:center">Legacy score <b>' + lg.score.toLocaleString('en-US') + '</b> (grade <b>' + lg.grade + '</b>): population, inventions, lives saved and lost, trust, generations, ' + (tank ? 'tanks sealed' : 'money') + ' and heroes.</p>' + ambList +
      ((o.newMiles || []).length ? '<p class="small" style="color:#f2b83a">🏅 New milestones: ' + o.newMiles.map(U.esc).join(', ') + '</p>' : '') +
      '<p class="small">Generations: <b>' + (G.cycle - 1) + '</b>' + (tank ? '' : ' · Earned: <b>' + U.money(G.earned) + '</b>') + ' · Inventions: <b>' + G.stats.inventions + '</b> · Neoterics lost: <b>' + (tank ? G.stats.lost : G.lost) + '</b></p>' +
      '<p class="small" style="font-style:italic">🗣️ ' + U.esc(G.speaker) + ': “' + U.esc(o.win && o.good !== false ? 'You pushed us hard, Maker, and we grew. Remember us.' : o.reason === 'retire' ? 'You are leaving us, Maker? Then we will light our own lamps.' : o.reason === 'sealed' ? 'We no longer need you, Maker.' : o.reason === 'extinct' ? '…' : 'The lights are going out. Who will watch over us now?') + '”</p>' +
      ((G.heroes || []).length ? '<p class="small"><b style="color:#fff">Heroes of the chronicle:</b> ' + G.heroes.slice(0, 4).map(function (x) { return U.esc(x.n) + ' (gen ' + x.c + ')'; }).join(', ') + '</p>' : '') +
      (G.mode === 'endless' && !tank ? '<h3 class="sec">🏆 Best runs</h3>' + runsHtml(Store.prog()) : '') +
      (o.reason === 'sealed' ? '<p class="small">Tip: high Trust shrinks the Shield. Return a blueprint, drop supplies, warn them truthfully, or keep a 🔩 Building invention.</p>' : '') +
      '<div class="btns"><button class="btn" id="en-hist">🗂️ History</button><button class="btn" id="en-book">📕 Endings Book</button><button class="btn" id="en-menu">Main menu</button>' + (nexts.length ? '<button class="btn blue" id="en-map">🗺️ Next habitat</button>' : '') + '<button class="btn primary" id="en-again">↻ Play again</button></div>';
    var box = show(html);
    box.querySelector('#en-menu').onclick = function () { SFX.click(); M.main(); };
    box.querySelector('#en-hist').onclick = function () { SFX.click(); LabUI.history(G); };
    box.querySelector('#en-book').onclick = function () { SFX.click(); LabUI.book(function () { M.end(G); }); };
    var mp = box.querySelector('#en-map'); if (mp) mp.onclick = function () { SFX.click(); M.campaign(nexts[0]); };
    box.querySelector('#en-again').onclick = function () { SFX.good(); M.hide(); Game.start(tank ? Tank.newGame(G.mode, G.diff, G.tank) : Sim.newGame(G.mode, G.diff, G.hab)); };
  };
  return M;
})();
