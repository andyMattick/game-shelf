/* Neoterica "The Tank" UI: you play the Neoterics. HUD, Orders / Inventions / Seers / Log tabs, report. Plus the tape log (both modes). */
var TankUI = (function () {
  var TU = {}, D = DATA, $ = U.$, T = U.tipAttr;
  TU.TABS = { plan: ['📨', 'Orders', 'Read the Maker’s tape and assign your people'], tray: ['📜', 'Inventions', 'Hand inventions over, hide them, or fake one'], lab: ['🔮', 'Seers', 'How reliable the Maker has been, and how to read the tape'], log: ['📖', 'Log', 'What happened, and the chronicle'] };
  TU.MAIN_TABS = { plan: ['🃏', 'Plan', 'Plan the next crisis and what you tell them'], tray: ['📜', 'Out-tray', 'Blueprints the Neoterics invented: sell, keep or return them'], lab: ['🧪', 'Lab', 'Your lab: perks, upgrades, parley, meters explained'], log: ['📖', 'Log', 'What happened each cycle, and the chronicle'] };
  TU.labelTabs = function (tank) {
    var L = tank ? TU.TABS : TU.MAIN_TABS;
    document.querySelectorAll('.tab').forEach(function (b) { var k = b.getAttribute('data-tab'), l = L[k], badge = b.querySelector('.badge'); b.setAttribute('data-tip', l[2]); b.innerHTML = l[0] + ' <span>' + l[1] + '</span>'; if (badge) b.appendChild(badge); });
  };
  function stat(icon, val, tip, extra, cls) { return '<span class="stat ' + (cls || '') + '"' + T(tip) + '>' + icon + ' ' + val + (extra || '') + '</span>'; }
  function bar(v, col) { return '<span class="bar"><i style="width:' + U.clamp(v, 0, 100) + '%;background:' + col + '"></i></span>'; }
  TU.hud = function (G) {
    var tk = Tank.tank(G), sp = Math.round(G.shield / Tank.shieldCost(G) * 100), rel = Tank.reliability(G), left = Tank.limit(G) - G.cycle + 1, tr = Tank.trait(G);
    $('hud-title').innerHTML = 'Gen ' + G.cycle + ' · ' + (G.mode === 'endless' ? 'Tank ' + ((G.level || 0) + 1) : U.esc(tk.name));
    var s = stat('👥', Tank.total(G), '<b>Neoterics alive.</b> More people means more work done.') +
      stat('🥕', Math.round(G.food), '<b>Food store.</b> The colony eats about ' + Math.round(Tank.total(G) * 0.32) + ' a cycle. Run out and people starve.', '', G.food < 10 ? 'bad' : '') +
      stat('🛡️', sp + '%', '<b>Your secret Shield.</b> At 100% the tank is sealed and you win. Needs ' + Tank.shieldCost(G) + ' work.', bar(sp, '#4fe0cf')) +
      stat('👁️', Math.round(G.susp) + '%', '<b>The Maker’s suspicion.</b> At 100% the Maker punishes you (once), then resets the tank. Shield work, missing inventions and ignored drills raise it.', bar(G.susp, G.susp >= 70 ? '#ff6b5b' : '#f2b83a'), G.susp >= 70 ? 'bad' : '') +
      stat('🔬', G.know.toFixed(1), '<b>Know-how.</b> Better inventions (now Tier ' + (G.know < 2 ? 1 : G.know < 4 ? 2 : G.know < 7 ? 3 : 4) + ').') +
      stat('🔮', (rel == null ? '—' : Math.round(rel * 100) + '%') + ' <small class="statlbl">Tape truth</small>', '<b>Seers:</b> how often the Maker’s tape has told the truth so far. ' + Tank.SEER_NAMES[Tank.seerLevel(G)] + '.') +
      stat('⏳', Math.max(0, left), '<b>Scheduled reset:</b> the Maker drains this tank after generation ' + Tank.limit(G) + '. Finish the Shield first.', '', left <= 4 ? 'bad' : '') +
      (Tank.finalPush(G) ? stat('🌗', 'Final push', '<b>The final push for freedom.</b> ' + (G.mode === 'endless' ? 'This is the last tank: seal it and the colony is free for good.' : 'The reset is near.') + ' Shield work is 40% faster, but the Maker looks in more often.', '', 'goal') : '') +
      stat(tr.icon, U.esc(G.elder.name), '<b>Elder ' + U.esc(G.elder.name) + '</b> the ' + tr.name + ': ' + tr.tip + ' Elders pass on every 5 generations.');
    $('stats').innerHTML = s + Help.q('stats');
    var last = (G.tape || []).filter(function (e) { return e.from === 'maker'; }).slice(-1)[0];
    var spk = $('speaker'); spk.className = G.susp >= 70 ? 'angry' : G.susp >= 40 ? 'wary' : 'happy';
    spk.innerHTML = '📠 <b>The Maker:</b> <span class="tapeline">' + (last ? Tape.html(last) : '…') + '</span>' + (last && last.flag ? ' <span' + T('Your seers think this tape looks odd. Odd tapes are more often lies, but not always.') + '>🔮?</span>' : '');
    $('queue').innerHTML = G.msgs.map(function (q) { var C = D.OPTS[q.told.opt] || D.CRISES[q.told.type]; return '<div class="qchip honest"' + T('The Maker says a <b>' + D.SEV[q.sev].name + ' ' + C.name + '</b> will hit <b>' + D.DISTRICTS[q.told.dist].name + '</b> in ' + q.eta + '. It may be true, a drill, or a lie.') + '><span class="eta">' + q.eta + '</span>' + C.icon + ' ' + C.name + ' → ' + D.DISTRICTS[q.told.dist].name + (q.flag ? ' 🔮?' : '') + '</div>'; }).join('');
    var b = $('traybadge'); b.textContent = G.tray.length; b.classList.toggle('hidden', !G.tray.length);
    $('endinfo').innerHTML = 'Shield +' + Math.round(jobOut(G).shield) + ' · Food ' + (jobOut(G).food - Math.round(Tank.total(G) * 0.32) >= 0 ? '+' : '') + (jobOut(G).food - Math.round(Tank.total(G) * 0.32)) + '<br>Maker looks: ' + Math.round(Tank.maker(G).watch * 100) + '% chance';
    $('btn-end').disabled = !!G.over;
  };
  function jobOut(G) {
    var wf = Tank.workforce(G), j = G.jobs, tr = G.elder.trait, m = Tank.maker(G);
    return { food: Math.round((j.farm / 100) * wf * 26 * (1 + 0.15 * (Tank.hid(G, 'water') + Tank.hid(G, 'agri'))) * (tr === 'kind' ? 1.2 : 1)),
      prep: (j.defend / 100) * wf * 0.75 * (tr === 'cautious' ? 1.25 : 1), research: (j.research / 100) * wf * 0.45 * (1 + G.know * 0.12) * (1 + 0.2 * Tank.hid(G, 'energy')) * (tr === 'clever' ? 1.25 : 1),
      shield: (j.shield / 100) * wf * 15 * (1 + 0.15 * Tank.hid(G, 'materials')) * (tr === 'bold' ? 1.2 : 1), seen: Math.round((j.shield / 100) * 55 * m.strict * (tr === 'bold' ? 1.15 : 1)) };
  }
  TU.html = function (tab, G) {
    if (G.over) return '<div class="done-box">This game is over. Open the menu ☰ to start a new one.</div>';
    if (tab === 'plan') return ordersHtml(G); if (tab === 'tray') return invHtml(G); if (tab === 'lab') return seersHtml(G); return null;
  };
  function ordersHtml(G) {
    var h = '<h3 class="sec">📠 The Maker’s tape ' + Help.q('makertape') + '</h3>', last = G.msgs[G.msgs.length - 1];
    var lastTape = (G.tape || []).filter(function (e) { return e.from === 'maker' && e.mid != null; }).slice(-1)[0];
    h += '<div class="tapebox decode"' + T('Tap a letter that looks odd (a smudge, a wide gap, a doubled letter) to decode the tape. Three tries per tape.') + '>' + Hands.decodeHtml(lastTape) + '</div><div class="small muted">Tap odd marks on the tape to decode it.</div>';
    if (lastTape && lastTape.flag) h += '<div class="meter">🔮 <b>Your seers are uneasy</b> about this tape (' + Tank.SEER_NAMES[Tank.seerLevel(G)].toLowerCase() + '). Odd tapes are more often lies, but not always.</div>';
    h += '<div class="meter">It may be <b>true</b>, a <b>drill</b> (the Maker checks whether you prepare as told) or a <b>lie</b>. ' + (Tank.reliability(G) == null ? 'No tape has been checked yet, so you cannot tell how honest the Maker is.' : 'The Maker has told the truth <b>' + Math.round(Tank.reliability(G) * 100) + '%</b> of the time so far.') + '</div>';
    var o = jobOut(G);
    h += '<h3 class="sec"><span class="num">1</span>Assign your people ' + Help.q('jobs') + ' <span class="muted small" style="text-transform:none;letter-spacing:0">(drag a 🧍 to a job, or use − / +)</span></h3>' + Hands.jobBoard(G);
    Tank.JOBS.forEach(function (k) {
      var J = Tank.JOB[k], v = G.jobs[k], out = k === 'farm' ? 'food +' + o.food : k === 'defend' ? 'defenses +' + Math.round(o.prep * 100) + '%' : k === 'research' ? 'invention +' + Math.round(o.research * 100) + '%' : 'Shield +' + o.shield.toFixed(1) + ' · if seen: 👁️ +' + o.seen;
      h += '<div class="jobrow"' + T(J.tip) + '><span class="jn">' + J.icon + ' ' + J.name + '<small>' + out + '</small></span><button class="chip" data-job="' + k + '" data-d="-10"' + (v <= 0 ? ' disabled' : '') + ' aria-label="less ' + J.name + '">－</button><b class="jv">' + v + '%</b><button class="chip" data-job="' + k + '" data-d="10"' + (v >= 100 ? ' disabled' : '') + ' aria-label="more ' + J.name + '">＋</button></div><div class="pbar"><i style="width:' + v + '%;background:' + (k === 'shield' ? '#4fe0cf' : '#f2b83a') + '"></i></div>';
    });
    var tg = G.target || (last ? last.told : { type: D.CRISIS_KEYS[0], dist: 0 });
    h += '<h3 class="sec"><span class="num">2</span>Defenses prepare for ' + Help.q('tankdef') + '</h3><div class="row" style="align-items:center"><select id="tgType"' + T('The crisis your defenders prepare for') + '>' + D.CRISIS_KEYS.map(function (k) { return '<option value="' + k + '"' + (k === tg.type ? ' selected' : '') + '>' + D.CRISES[k].icon + ' ' + D.CRISES[k].name + '</option>'; }).join('') + '</select><span class="small">in</span><select id="tgDist"' + T('Where they build') + '>' + D.DISTRICTS.map(function (dd, i) { return '<option value="' + i + '"' + (i === tg.dist ? ' selected' : '') + '>' + dd.name + '</option>'; }).join('') + '</select></div>';
    h += '<div class="row" style="margin-top:6px">' + (last ? '<button class="btn small" id="tgTold"' + T('Prepare exactly where the Maker said') + '>📠 As the Maker said</button>' : '') + '<button class="btn small" id="drawWall"' + (G.drawn === G.cycle ? ' disabled' : '') + T('Draw walls: then drag across a district in the tank. Your builders add a little extra defense there (once a cycle).') + '>✏️ Draw walls</button></div>';
    h += Hands.tankMsgHtml(G);
    var pj = Tank.projected(G);
    h += '<div class="meter">Ready there: <b>' + Math.round(G.prep[tg.dist][tg.type] * 100) + '%</b> now → about <b>' + Math.round((pj ? pj.next : 0) * 100) + '%</b> after this cycle. ' + (pj && pj.told ? (pj.obeys ? '✅ <b>You are following the tape</b> (20%+ on Defenses here): a drill here counts as obeyed.' : '⚠️ To pass a drill here, put at least <b>20%</b> of your people on Defenses (or reach 25% ready).') : 'Drills check that you prepared for <b>what was said</b>: aim here with 20%+ on Defenses, or reach 25% ready.') + '</div>';
    return h;
  }
  function invHtml(G) {
    var h = '', gs = Tank.guess(G);
    h += '<div class="seerguess"' + T('There is no market in here. The seers watch which inventions excite the Maker and guess what the giant wants to sell. Better seers guess better. Handing over a wanted invention lowers suspicion more.') + '>🔮 ' + (gs.cats.length ? 'The seers ' + (gs.sure ? 'are sure' : 'guess') + ' the Maker wants: <b>' + gs.cats.map(function (c) { return D.CATS[c].icon + ' ' + D.CATS[c].name; }).join(', ') + '</b>' : 'The seers cannot yet tell what the Maker wants. Hand over a few inventions and watch the giant’s face.') + '</div>';
    if (!G.tray.length) h += '<div class="muted">No inventions waiting. Put people on Research.</div>';
    else h += Hands.trayZones(true) + '<div class="small muted">Unroll an invention by dragging it sideways, then drag it to a box (or use its buttons).</div>';
    G.tray.forEach(function (bp) {
      if (!bp.unrolled) { h += Hands.rolled(bp); return; }
      var cat = D.CATS[bp.cat], gift = Math.round((4 + bp.tier * 3) * Tank.maker(G).gift) * 2;
      h += '<div class="bp"><div class="top" data-dragbp="' + bp.id + '"><span class="ic">' + cat.icon + '</span><div><div class="nm">' + U.esc(bp.name) + '</div><div class="meta">Tier ' + bp.tier + ' ' + cat.name + ' · gen ' + bp.gen + '</div></div></div><div class="acts">' +
        '<button class="btn small warnc" data-hand="' + bp.id + '"' + T('Hand it to the Maker: Suspicion <b>−' + (6 + bp.tier * 2) + '</b>, food <b>+' + gift + '</b>, 2 new Neoterics.') + '>🤲 Hand over</button>' +
        '<button class="btn small good" data-hide="' + bp.id + '"' + T('Hide it and use it: <b>' + Tank.HIDDEN[bp.cat] + '</b>. The Maker may notice something is missing.') + '>🙈 Hide & use</button></div></div>';
    });
    if (G.tray.length >= 3) h += '<div class="meter" style="color:#ffb4a8">⚠️ Blueprints piling up in the hatch make the Maker impatient.</div>';
    h += '<h3 class="sec">🎭 Fake blueprint ' + Help.q('fake') + '</h3><div class="meter">Spend half an invention’s research (now ' + Math.round(G.research * 100) + '%) to slide a fake out of the hatch. Fooled: Suspicion <b>−10</b>. Caught (<b>' + Math.round(Tank.fakeCaught(G) * 100) + '%</b> chance): Suspicion <b>+18</b>.</div><button class="btn small" id="fake"' + (Tank.canFake(G) ? '' : ' disabled') + T('Costs 50% research progress. Caught chance ' + Math.round(Tank.fakeCaught(G) * 100) + '%.') + '>🎭 Hand over a fake</button>';
    h += '<h3 class="sec">🙈 Hidden inventions in use ' + Help.q('hidden') + '</h3>' + (D.CAT_KEYS.filter(function (c) { return G.hidden[c]; }).map(function (c) { return '<div class="perk"' + T(Tank.HIDDEN[c]) + '><span class="ic">' + D.CATS[c].icon + '</span><div><b>' + D.CATS[c].name + ' ×' + G.hidden[c] + '</b><br><span class="muted">' + Tank.HIDDEN[c] + '</span></div></div>'; }).join('') || '<div class="muted small">None yet.</div>');
    return h;
  }
  function seersHtml(G) {
    var lv = Tank.seerLevel(G), h = '<h3 class="sec">🔮 ' + Tank.SEER_NAMES[lv] + ' (level ' + lv + ' of 3) ' + Help.q('seers') + '</h3>';
    h += '<div class="meter">Seers learn from every revealed lie and drill. A lying tape sometimes prints oddly: a <b>smudged letter</b>, a <b>wide gap</b>, or a <b>stutter</b> (a doubled letter, typed in an odd rhythm). Some honest tapes print oddly too. Better seers spot more of the odd tapes, and lies carry them more often.</div>';
    h += '<div class="meter">Truth so far: <b>' + (Tank.reliability(G) == null ? '?' : Math.round(Tank.reliability(G) * 100) + '%') + '</b> of ' + G.seers.length + ' revealed messages.</div><table class="mkt">';
    G.seers.slice().reverse().forEach(function (x) { h += '<tr><td>Gen ' + x.c + '</td><td>' + (x.k === 'true' ? '✅ true' : x.k === 'test' ? '🧪 drill' : '🎭 lie') + '</td><td>' + (x.flag ? '🔮 seers were uneasy' : '') + '</td></tr>'; });
    h += '</table><h3 class="sec">👁️ The Maker ' + Help.q('makerwatch') + '</h3><div class="meter">Looks into the tank about <b>' + Math.round(Tank.maker(G).watch * 100) + '%</b> of cycles. Suspicion falls a little every cycle on its own.</div>';
    return h;
  }
  TU.wire = function (G) {
    var body = $('tabbody');
    if (UI.tab === 'log') body.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { UI.logView = b.getAttribute('data-lv'); UI.panel(); }; });
    body.querySelectorAll('[data-job]').forEach(function (b) { b.onclick = function () { if (b.disabled) return; SFX.click(); Tank.setJob(G, b.getAttribute('data-job'), +b.getAttribute('data-d')); Game.changed(); }; });
    var tt = $('tgType'), td = $('tgDist'); if (tt) { var up = function () { Tank.setTarget(G, tt.value, +td.value); World.select(+td.value); Game.changed(); }; tt.onchange = up; td.onchange = up; }
    var told = $('tgTold'); if (told) told.onclick = function () { var m = G.msgs[G.msgs.length - 1]; Tank.setTarget(G, m.told.type, m.told.dist); World.select(m.told.dist); SFX.click(); Game.changed(); };
    body.querySelectorAll('[data-hand]').forEach(function (b) { b.onclick = function () { var r = Tank.hand(G, +b.getAttribute('data-hand')); if (r) { SFX.cash(); U.toast('🤲 Handed over ' + U.esc(r.bp.name) + ': food +' + r.food, 'good'); Game.changed(); Game.typeLastTape(); } }; });
    body.querySelectorAll('[data-hide]').forEach(function (b) { b.onclick = function () { var r = Tank.hide(G, +b.getAttribute('data-hide')); if (r) { SFX.good(); U.toast('🙈 Hidden: ' + U.esc(r.bp.name), ''); Game.changed(); } }; });
    if (UI.tab === 'tray') Hands.wireTray(G, true);
    if (UI.tab === 'plan') { Hands.wireJobBoard(G); Hands.wireTankMsg(G); Hands.wireDecode(G, (G.tape || []).filter(function (e) { return e.from === 'maker' && e.mid != null; }).slice(-1)[0]); var dw = $('drawWall'); if (dw) dw.onclick = function () { World.drawMode = true; U.toast('✏️ Drag across a district to draw walls', '', 2400); }; }
    var fk = $('fake'); if (fk) fk.onclick = function () { var r = Tank.fake(G); if (!r) return; if (r.caught) { SFX.caught(); U.toast('🎭 The Maker saw through the fake! Suspicion +18', 'bad', 2800); Game.typeLastTape(); } else { SFX.good(); U.toast('🎭 The fake fooled the Maker. Suspicion −10', 'good'); } Game.changed(); };
  };
  TU.districtTip = function (G, d) {
    var dd = D.DISTRICTS[d], h = '<b>' + dd.name + '</b><br>👥 <b>' + G.pop[d] + '</b> Neoterics';
    var built = D.CRISIS_KEYS.filter(function (k) { return G.prep[d][k] >= 0.1; }).map(function (k) { return D.CRISES[k].prepIcon + ' ' + D.CRISES[k].prep + ' ' + Math.round(G.prep[d][k] * 100) + '%'; });
    if (built.length) h += '<br>Defenses: ' + built.join(', ');
    G.msgs.forEach(function (q) { if (q.told.dist === d) h += '<br>📠 The Maker says: ' + D.CRISES[q.told.type].name + ' in ' + q.eta; });
    return h + '<br><i>Tap to aim your defenders here.</i>';
  };
  TU.worldState = function (G) {
    return { pop: G.pop, prep: G.prep, shield: Math.min(100, G.shield / Tank.shieldCost(G) * 100), perks: {}, trust: null, cycle: G.cycle, scars: G.scars, lin: G.lin, sickRecent: G.sickRecent, lost: G.stats.lost, stats: G.stats,
      queue: G.msgs.map(function (q) { return { id: q.id, type: q.told.type, dist: q.told.dist, eta: q.eta, warn: 'honest', label: 'MAKER SAYS' }; }) };
  };
  /* "What just happened" for Neoteric Mode: each sentence says WHY */
  TU.justHappened = function (G, rep) {
    var t = [];
    rep.impacts.forEach(function (im) {
      if (im.kind === 'test') { t.push(/pleased/.test(im.note) ? 'It was a drill, and the Maker was pleased because enough of you stood on Defenses.' : 'It was a drill, and the Maker was annoyed because too few stood on Defenses (20% passes).'); return; }
      var C = D.OPTS[im.real.opt] || D.CRISES[im.real.type], nm = C.name.toLowerCase(), dn = D.DISTRICTS[im.real.dist].name, why;
      if (im.kind === 'lie') why = im.dead ? ' The tape lied, so your defenders were in the wrong place.' : ' The tape lied, but you were ready anyway.';
      else why = im.dead > 3 ? ' Not enough defenses were ready there.' : im.dead ? ' Your defenses there helped, but not enough.' : ' Your defenses there held.';
      t.push((/^[aeiou]/i.test(nm) ? 'An ' : 'A ') + nm + ' hit ' + dn + (im.dead ? ': ' + im.dead + ' lost.' : ': nobody lost.') + why);
    });
    if (!rep.impacts.length) t.push('Nothing hit this generation.');
    if (rep.looked) t.push(rep.spotted ? 'The Maker looked in and spotted Shield work, so Suspicion rose.' : 'The Maker looked in and saw nothing odd.');
    if (rep.shieldWork > 0) t.push('The Shield grew to ' + Math.round(rep.shieldTo / Tank.shieldCost(G) * 100) + '% because people worked on it.');
    if (rep.starved) t.push(rep.starved + ' starved because too few were farming.');
    if (rep.newBp.length) t.push('Your researchers invented something: see Inventions.');
    return '<div class="justhappened"><b>What just happened</b><br>' + t.map(U.esc).join('<br>') + '</div>';
  };
  TU.report = function (G, rep) {
    var L = [], line = function (cls, ic, txt) { L.push('<div class="repline ' + cls + '"><span class="ic">' + ic + '</span><div>' + txt + '</div></div>'); };
    rep.prep.forEach(function (p) { line('info', D.CRISES[p.h].prepIcon, 'Defenders built ' + D.CRISES[p.h].prep.toLowerCase() + ' in ' + D.DISTRICTS[p.d].name + ' (+' + Math.round(p.gain * 100) + '%).'); });
    if (rep.shieldWork > 0) line('info', '🛡️', 'Shield work: +' + rep.shieldWork.toFixed(1) + ' (now ' + Math.round(rep.shieldTo / Tank.shieldCost(G) * 100) + '%).');
    rep.notes.forEach(function (n) { line(/\+/.test(n) ? 'bad' : 'good', '👁️', U.esc(n)); });
    rep.impacts.forEach(function (im) {
      if (im.kind === 'test') line(/pleased/.test(im.note) ? 'good' : 'bad', '🧪', U.esc(im.note));
      else { var C = D.OPTS[im.real.opt] || D.CRISES[im.real.type]; line(im.dead > 3 ? 'bad' : 'info', C.icon, '<b>' + D.SEV[im.sev].name + ' ' + C.name + '</b> hit ' + D.DISTRICTS[im.real.dist].name + '. ' + (im.dead ? '<b>' + im.dead + '</b> lost.' : 'No one was lost.') + (im.note ? ' <b>' + U.esc(im.note) + '</b>' : '')); }
    });
    rep.newBp.forEach(function (bp) { line('invent', D.CATS[bp.cat].icon, 'Your researchers invented the <b>' + U.esc(bp.name) + '</b> (Tier ' + bp.tier + '). See Inventions.'); });
    if (rep.starved) line('bad', '🥕', rep.starved + ' starved. Put more people on the 🥕 Food job.');
    else if (rep.born) line('good', '🐣', rep.born + ' born.');
    if (rep.elder) line('info', '👑', U.esc(rep.elder.old) + ' passed on. <b>' + U.esc(rep.elder.nw) + '</b> the ' + rep.elder.trait + ' leads now.');
    if (rep.punished) line('bad', '⛈️', '<b>The Maker punished you:</b> ' + rep.punished.killed + ' lost and 60% of the Shield torn down. Next time it is a reset.');
    if (rep.sealedTank) line('good', '🔓', '<b>Tank sealed!</b> The colony slips into a bigger tank, under a sharper Maker.');
    var dl = function (ic, a, b, fmt, inv) { var d = b - a, cls = (inv ? -d : d) > 0.05 ? 'up' : (inv ? -d : d) < -0.05 ? 'down' : ''; return '<span class="dl">' + ic + ' ' + fmt(b) + ' <span class="' + cls + '">' + (Math.abs(d) < 0.05 ? '' : (d > 0 ? '+' : '−') + fmt(Math.abs(d))) + '</span></span>'; };
    var pc = function (v) { return Math.round(v / Tank.shieldCost(G) * 100) + '%'; };
    var deltas = '<div class="deltas">' + dl('👥', rep.popBefore.reduce(function (a, b) { return a + b; }, 0), rep.popTo, Math.round) + dl('🥕', rep.foodFrom, rep.foodTo, Math.round) + dl('🛡️', rep.shieldFrom, rep.shieldTo, pc) + dl('👁️', rep.suspFrom, rep.suspTo, function (v) { return Math.round(v) + '%'; }, true) + '</div>';
    var quick = Store.settings().quick, body = quick ? '<details class="repmore"><summary>Details (' + L.length + ' lines)</summary><div class="rep">' + L.join('') + '</div></details>' : '<div class="rep">' + L.join('') + '</div>';
    UI.enqueue(function () { var box = UI.modal('<h2>Generation ' + rep.cycle + ' ' + Help.q('report') + '</h2>' + TU.justHappened(G, rep) + deltas + body + '<div class="btns"><button class="btn primary" id="rp-ok">Next generation ▶</button></div>'); box.querySelector('#rp-ok').onclick = function () { SFX.click(); box._close(); }; });
  };

  /* ---------- tape log (both modes) ---------- */
  TU.tapeLog = function (G) {
    var list = (G.tape || []).slice().reverse(), tank = G.kind === 'tank';
    var h = '<h2>📠 Tape log ' + Help.q('tape') + '</h2><p class="small">Every message on the ticker tape, newest first. ' + (tank ? 'Look back for odd tapes: smudges, wide gaps, stutters.' : 'The colony’s replies grow shorter and colder as the Shield rises.') + '</p><div class="tapelist">' +
      (list.map(function (e) { var mine = tank ? e.from === 'neo' : e.from === 'maker'; return '<div class="tapeent ' + (e.from === 'maker' ? 'mk' : 'neo') + '"><div class="tapehdr">Gen ' + e.c + ' · ' + (e.from === 'maker' ? (tank ? 'From the Maker' : 'You, to the colony') : (tank ? 'Your colony' : 'The colony replies')) + (e.lie && !tank ? ' · <b style="color:#ffb4a8">a lie</b>' : '') + (e.flag && tank ? ' · 🔮 seers uneasy' : '') + '</div><div class="tapepaper">' + Tape.html(e) + '</div></div>'; }).join('') || '<p class="muted">No messages yet.</p>') +
      '</div><div class="btns"><button class="btn primary" id="tl-x">Close</button></div>';
    var box = UI.modal(h); box.querySelector('#tl-x').onclick = function () { SFX.click(); box._close(); };
  };
  return TU;
})();
