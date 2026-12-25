/* Neoterica main: game lifecycle, actions, the animated end-of-cycle sequence, keyboard, flip, boot. */
var Game = (function () {
  var Gm = {}, D = DATA, $ = U.$;
  Gm.G = null;
  Gm.sim = Sim.mode; /* headless seeded sim mode for Monte: newGame/legalMoves/apply/isOver/score */
  /* waits inside the cycle show; Skip makes every remaining wait instant */
  function wait(ms) { if (Gm.skipping) return Promise.resolve(); return new Promise(function (r) { var st = Store.settings(), t = setTimeout(r, ms * (st.quick ? 0.25 : st.fast ? 0.4 : 1)); Gm._skipNow = function () { clearTimeout(t); r(); }; }); }
  Gm.skip = function () { World.tapeSkip(); if (Gm._skipPerform) Gm._skipPerform(); if (!UI.busy) return; Gm.skipping = true; if (Gm._skipNow) Gm._skipNow(); };
  function showPlay(on) { if (!on) U.$('compass').classList.add('hidden'); ['hud', 'panel', 'speaker', 'queue', 'camctl'].forEach(function (id) { $(id).classList.toggle('hidden', !on); }); World.resize(); setTimeout(World.resize, 60); }
  Gm.isTank = function () { return !!(Gm.G && Gm.G.kind === 'tank'); };
  Gm.world = function (G) { return G && G.kind === 'tank' ? TankUI.worldState(G) : G; };
  Gm.typeLastTape = function () { var G = Gm.G; if (!G || !G.tape || !G.tape.length) return; World.tape(G.tape[G.tape.length - 1]); World.gather('tape'); };
  Gm.pauseHud = function (p) { if (p) $('coach').classList.add('hidden'); else Coach.show(); };
  Gm.applySettings = function () {
    var s = Store.settings(); SFX.setMuted(!s.sound); World.fast = !!s.fast; if (World.lowGfx !== !!s.low && World.setQuality) World.setQuality(!!s.low); World.lowGfx = !!s.low; document.body.classList.toggle('bigtext', !!s.big);
    var mb = $('btn-mute'); if (mb) mb.textContent = s.sound ? '🔊' : '🔇';
  };
  Gm.start = function (G) {
    if (window.UI && UI.closeAll) UI.closeAll();
    Gm.G = G; UI.sel = { type: null, dist: null, sev: 1, eta: 2, warn: 'honest', toldType: null, toldDist: null }; UI.busy = false;
    TankUI.labelTabs(G.kind === 'tank'); UI.logView = 'log'; World.showGiant(G.kind === 'tank', false);
    showPlay(true); World.select(null); World.sync(Gm.world(G)); World.recenter(); UI.setTab('plan'); Store.autosave(G);
    Coach.step = -1; $('coach').classList.add('hidden');
    if (window.innerWidth <= 380 && window.innerHeight > window.innerWidth && !document.body.classList.contains('flipped')) (function tryFlip(n) { setTimeout(function () { if (Menu.isOpen() || UI.modalOpen()) { if (n < 60) tryFlip(n + 1); return; } UI.intro('flip'); }, 800); })(0); /* wait until How to Play and other cards are closed */
    if (G.over) { Menu.end(G); return; }
    if (G.kind === 'tank') { if (G.cycle === 1 && !Store.seen('tankhow')) { Store.markSeen('tankhow'); Menu.how(null, function () { Gm.typeLastTape(); }, true); } else Gm.typeLastTape(); return; }
    if (Store.settings().tutorial && G.cycle === 1) Menu.how(null, function () { Coach.start(); });
    else if (G.event) UI.eventModal(G);
  };
  Gm.resume = function () { if (!Gm.G) return; TankUI.labelTabs(Gm.isTank()); showPlay(true); UI.refresh(); World.sync(Gm.world(Gm.G)); Gm.pauseHud(false); };
  Gm.leave = function () { if (Gm.G) Store.autosave(Gm.G); Gm.G = null; showPlay(false); Coach.step = -1; $('coach').classList.add('hidden'); };
  Gm.changed = function () { if (!Gm.G) return; Store.autosave(Gm.G); UI.refresh(); World.sync(Gm.world(Gm.G)); };

  /* ---------- actions ---------- */
  Gm.schedule = function () {
    var G = Gm.G, s = UI.sel; if (!G || UI.busy) return;
    Hands.derive(G, s); var mm = Hands.message(G, s); var r = Sim.schedule(G, { type: s.type, dist: s.dist, sev: s.sev, eta: s.eta, warn: s.warn, toldType: s.toldType, toldDist: s.toldDist, sick: s.sick, msg: mm.msg, words: mm.words });
    if (!r.ok) { U.toast(r.why, 'bad'); SFX.bad(); return; }
    var q = r.q, C = D.CRISES[q.type];
    SFX.schedule();
    if (q.warn === 'honest') { SFX.warn(); World.pulseSpeaker(); World.sendWorkers(q.dist, q.type, 10); U.toast('📣 You warned them. Watch them get ready in ' + D.DISTRICTS[q.dist].name + '.', 'good', 2800); }
    else if (q.warn === 'lie') { SFX.warn(); World.pulseSpeaker(); World.sendWorkers(q.toldDist, q.toldType, 10); U.toast('🎭 They believe you. They are rushing to ' + D.DISTRICTS[q.toldDist].name + '.', '', 2800); }
    else U.toast('🤫 The rig is set. They suspect nothing.', '', 2400);
    s.type = null; s.toldType = null; s.toldDist = null; s.msg = null; s.words = null; s.freeText = ''; s.free = false; s.openBlank = null;
    Gm.changed(); if (q.warn !== 'silent') Gm.typeLastTape();
  };
  Gm.sell = function (id, buyerId) {
    var G = Gm.G, r = Sim.sell(G, id, buyerId); if (!r) return; Coach.tradedOnce = true;
    if (r.blocked) { SFX.bad(); U.toast(r.blocked, 'bad', 2600); return; }
    if (r.trojan) { SFX.bad(); U.toast('🪤 ' + U.esc(r.bp.name) + ' was a fake! ₵0', 'bad', 3000); }
    else if (r.crossed) { SFX.bad(); U.toast('💸 ' + U.esc(r.crossed), 'bad', 3200); }
    else { SFX.cash(); U.toast('💰 Sold ' + U.esc(r.bp.name) + (r.buyer ? ' to ' + U.esc(r.buyer.name) : '') + ' for ' + U.money(r.v), 'cash'); }
    Gm.changed();
  };
  Gm.keep = function (id) {
    var G = Gm.G, r = Sim.keep(G, id); if (!r) return; if (r.full) { U.toast('That perk is already at max level.', 'bad'); return; } Coach.tradedOnce = true;
    if (r.trojan) { SFX.bad(); U.toast('🪤 ' + U.esc(r.bp.name) + ' does nothing. A fake!', 'bad', 3000); }
    else { SFX.good(); U.toast('🧪 ' + U.esc(r.bp.name) + ' is on your lab shelf: ' + D.CATS[r.bp.cat].name + ' perk ' + G.perks[r.bp.cat], 'good', 2800); }
    Gm.changed();
  };
  Gm.parley = function (id) {
    var G = Gm.G, r = Sim.parley(G, id); if (!r) { U.toast(Sim.parleyWhy(G) || 'Parley failed.', 'bad'); return; }
    SFX.good(); World.pulseSpeaker(); U.toast('🗣️ Parley with ' + U.esc(G.speaker) + ': Shield −15, Trust +5 (' + U.money(r.cost) + ')', 'good', 3000); Gm.changed();
  };
  Gm.buy = function (id) { var G = Gm.G; if (Sim.buy(G, id)) { SFX.cash(); var u = D.UPGRADES.filter(function (x) { return x.id === id; })[0]; U.toast(u.icon + ' ' + u.name + ' installed (' + U.money(u.cost) + ')', 'good'); Gm.changed(); } };
  Gm.give = function (id) {
    var G = Gm.G, r = Sim.giveBack(G, id); if (!r) return; Coach.tradedOnce = true;
    SFX.good(); for (var d = 0; d < 6; d++) World.sparkle(d, [0.5, 1, 0.9]); World.pulseSpeaker();
    U.toast('🤲 Returned ' + U.esc(r.bp.name) + ': Trust +' + r.tr + ', Know-how +' + r.kn.toFixed(2), 'good', 2800);
    Gm.changed();
  };

  /* ---------- the end of a cycle, animated ---------- */
  Gm.endCycle = async function () {
    var G = Gm.G; if (!G || UI.busy || G.over) return;
    if (G.kind === 'tank') return Gm.endCycleTank();
    if (G.event) { UI.eventModal(G); return; }
    if (UI.modalOpen()) return;
    UI.busy = true; Gm.skipping = false; UI.sidePanel(false); UI.hud(); World.sheet(false); if (Hands.lensOn) Hands.toggleLens();
    var eb = $('btn-end'); eb.disabled = false; eb.textContent = 'Skip ⏭';
    /* crises you planned that come due now: perform them on the bench first */
    var due = G.queue.filter(function (q) { return q.eta <= 1 && !q.natural && !G.flags.hidePerform; });
    for (var pi = 0; pi < due.length; pi++) { due[pi].intensity = await Gm.perform(due[pi]); }
    World.select(null); eb.setAttribute('data-tip', 'Skip the rest of this cycle’s show'); eb.classList.remove('pulse');
    var rep = Sim.endCycle(G); if (!rep || rep.blocked) { UI.busy = false; return; }
    Store.autosave(G); /* saved before the show: reloading cannot undo a cycle */
    /* 1. they prepare */
    World.sync({ pop: rep.popBefore, prep: rep.prepSnap, shield: rep.shieldFrom, perks: G.perks, queue: rep.queueBefore, trust: rep.trustFrom }, { animate: true });
    var honest = false;
    rep.prep.forEach(function (p) { World.sendWorkers(p.d, p.h, 6 + Math.round(p.gain * 25)); if (!p.spied) honest = true; });
    if (rep.prep.length) { if (honest) { SFX.warn(); World.pulseSpeaker(); } U.toast(rep.prep.length > 1 ? '🏗️ They are preparing in ' + rep.prep.length + ' places' : '🏗️ They are building ' + D.CRISES[rep.prep[0].h].prep.toLowerCase() + ' in ' + D.DISTRICTS[rep.prep[0].d].name, '', 1800); await wait(2000); }
    else await wait(500);
    /* 2. crises strike */
    for (var i = 0; i < rep.impacts.length; i++) {
      var im = rep.impacts[i], C = D.CRISES[im.type];
      if (!Store.settings().quick) { World.focus(im.d, 0.5, 0.48); await wait(450); }
      SFX.crisis(im.type); World.crisisFx(im.type, im.d, 1, 2.2, im.sev); im.spill.forEach(function (n) { World.crisisFx(im.type, n, 0.45, 2.2, im.sev); });
      U.toast(C.icon + ' ' + D.SEV[im.sev].name + ' ' + C.name + ' hits ' + D.DISTRICTS[im.d].name + (im.dead ? ': ' + im.dead + ' lost' : ': no one lost'), im.dead > 3 ? 'bad' : '', 2200);
      await wait(1500);
      if (im.caught) { SFX.caught(); U.toast('🕵️ They saw through your lie!', 'bad', 2600); }
      if (im.bps.length) { var leap = im.bps.some(function (b) { return b.leap; }); leap ? SFX.leap() : SFX.invent(); World.sparkle(im.d, leap ? [1, 0.9, 0.2] : [0.6, 0.9, 1]); }
      await wait(700);
    }
    if (!Store.settings().quick) World.focus(null, 0.6);
    /* 3. the aftermath */
    UI.sidePanel(true);
    World.sync(G);
    if (rep.tape && rep.tape.length) { World.tape(rep.tape[rep.tape.length - 1]); World.gather('tape'); }
    if (rep.impacts.some(function (im) { return im.dead >= 4; })) setTimeout(function () { World.gather('funeral'); }, 1500);
    if (rep.auto && /festival|golden|sports/.test(rep.auto.id)) World.gather('festival');
    if (rep.newBp.length) { World.paperOut(); U.toast('📜 ' + rep.newBp.length + ' blueprint' + (rep.newBp.length > 1 ? 's' : '') + ' slid out of the hatch', 'cash', 2200); }
    if (rep.defy) { SFX.bad(); U.toast('⚠️ ' + U.esc(rep.defy.title) + '!', 'bad', 2400); }
    if (Math.floor(rep.shieldTo / 10) > Math.floor(rep.shieldFrom / 10)) SFX.seal();
    if (rep.cashTo < rep.cashFrom - rep.bills - 1 || rep.bills) SFX.tick();
    await wait(700);
    if (Gm.G !== G) return; /* the player started another game mid-cycle */
    UI.busy = false; Gm.skipping = false; UI.sidePanel(true); eb.textContent = 'End Cycle ▶'; eb.setAttribute('data-tip', 'End this cycle: they prepare, crises strike, blueprints arrive, bills are paid'); UI.refresh();
    UI.report(G, rep);
    OutUI.after(G, rep);
    if (rep.newBp.length) UI.intro('bp');
    if ((rep.letters || []).length || (rep.wnew || []).some(function (l) { return l.n >= 5; })) UI.intro('watch');
    if (G.leaks && G.leaks.length) UI.intro('leak');
    if (G.shield > 0) UI.intro('shield');
    if (rep.defy) UI.intro('defy');
    if (rep.impacts.some(function (im) { return im.caught; })) UI.intro('caught');
    if (G.overdue) UI.intro('overdue');
    if (G.event) { UI.intro('event'); UI.eventModal(G); }
    if (G.over) Gm.finish(G);
  };
  Gm.afterEvents = function () { };
  /* ---------- the Maker performs the crisis on the bench machine (hands-on, 2 to 5 seconds) ---------- */
  Gm.PERFORM = { flood: ['dial', 'Turn the valve', 'Drag around the dial to open the Flood Pump.'], freeze: ['lever', 'Pull the switch', 'Drag the switch down to start the Freezer Coil.'], drought: ['hold', 'Aim the lamp', 'Hold the button to bake the district.'], blight: ['squeeze', 'Squeeze the mister', 'Hold to squeeze spores over the crops.'], quake: ['crank', 'Crank the shaker', 'Drag around the crank three times.'], dark: ['lever', 'Pull the shutters lever', 'Drag the lever down.'], swarm: ['lever', 'Open the hatchery', 'Drag the gate down.'], fog: ['squeeze', 'Open the vent', 'Hold to vent the fog.'], fire: ['pump', 'Pump the bellows', 'Tap the bellows quickly, again and again.'], social: ['dial', 'Tune the speaker', 'Drag around the dial to tune in the rumour.'], germ: ['squeeze', 'Squeeze the cabinet mister', 'Hold to release the culture.'] };
  Gm.perform = function (q) {
    return new Promise(function (done) {
      var P = Gm.PERFORM[q.type] || Gm.PERFORM.flood, kind = World.KIND[q.type] || P[0], O = DATA.OPTS[q.opt] || DATA.OPTS[q.type], el = $('perform'), G = Gm.G;
      var auto = Store.settings().perform === false;
      var hints = { dial: 'Drag around the red valve wheel on the machine.', crank: 'Drag around the crank on the machine, three turns.', lever: 'Drag the red lever on the machine down toward you.', hold: 'Press and hold the red button on the machine.', squeeze: 'Press and hold the rubber bulb on the machine.', pump: 'Tap the bellows on the machine, again and again.' };
      World.focusProp(q.type, 0.6); World.select(q.dist);
      setTimeout(function () { World.clearView(q.type, true); }, 700);
      el.innerHTML = '<div class="pfbox pf3d"><div class="pfhd">' + (O ? O.micon + ' ' + O.machine : '') + ' → <b>' + U.esc(DATA.DISTRICTS[q.dist].name) + '</b></div><div class="pftitle">' + P[1] + '</div><div class="pfhint" id="pfhint">' + hints[kind] + '</div><div class="pfmeter"><div class="pfbar"><i id="pfbar"></i></div><div class="pfhow" id="pfhow">How hard: <b>0%</b></div></div><div class="pfmercy small">Stop partway for <b>mercy</b>: fewer losses, but a smaller invention chance. Full force: the most losses and the best invention odds.</div><button class="btn small" id="pfdone"' + U.tipAttr('Stop here: the crisis hits at this strength') + '>✋ Stop here</button><button class="btn small" id="pfskip"' + U.tipAttr('Let the machine run by itself at a middle setting (70%)') + '>Skip ⏭ (70%)</button></div>';
      var oldRing = $('pfring'); if (oldRing) oldRing.remove(); var ringEl = document.createElement('div'); ringEl.id = 'pfring'; ringEl.className = 'pfring hidden'; $('app').appendChild(ringEl); /* outside #perform: a transformed parent would shift a fixed element */
      el.classList.remove('hidden'); document.body.classList.add('performing');
      Gm._pfT = 0; var prog = 0, finished = false, need = kind === 'crank' ? 3 : 1, last = null, holding = false, bar = $('pfbar'), ring = $('pfring'), lastAct = performance.now(), press = false;
      var sab = !G || G.kind === 'tank' ? null : ((Gm.forceSabotage || window.Game && Game.forceSabotage) || (G.shield >= 25 && U.rng(G) < 0.35) ? { at: 0.35 + U.rng(G) * 0.3, taps: 0, on: false, done: false, t: 0 } : null), capped = 1;
      var set = function (v) { prog = Math.max(0, Math.min(need, v)); bar.style.width = Math.round(prog / need * 100) + '%'; var hw = $('pfhow'), pc = Math.round(Math.max(0.3, prog / need) * 100); if (hw) hw.innerHTML = 'How hard: <b>' + pc + '%</b> ' + (pc >= 95 ? '💥 full force' : pc >= 60 ? '⚖️ strong' : '🕊️ mercy'); World.propSpin(q.type, prog / need, press); if (sab && !sab.done && !sab.on && prog / need >= sab.at) startSab(); if (prog >= need && !(sab && sab.on)) finish(false); };
      var startSab = function () { sab.on = true; sab.t = performance.now(); World.sputter(q.type, true); SFX.bad(); $('pfhint').innerHTML = '⚠️ <b>It sputters!</b> The Neoterics jammed it. <b>Tap the machine 3 times</b> to steady it, quick!'; el.querySelector('.pfbox').classList.add('sput'); };
      var endSab = function (ok) { sab.on = false; sab.done = true; World.sputter(q.type, false); el.querySelector('.pfbox').classList.remove('sput'); if (ok) { SFX.good(); $('pfhint').textContent = 'Steadied! ' + hints[kind]; } else { SFX.bad(); capped = 0.7; if (G.equip && G.equip[q.opt]) G.equip[q.opt].wear = (G.equip[q.opt].wear || 0) + 1; $('pfhint').innerHTML = 'It coughed and lost power (70% at most, and it is more worn). ' + hints[kind]; G.stats.sputtered = (G.stats.sputtered || 0) + 1; } if (prog >= need) finish(false); };
      var finish = function (force) { if (finished) return; finished = true; World.clearView(q.type, false); World.performHandler = null; clearInterval(tick); document.body.classList.remove('performing'); var rg = $('pfring'); if (rg) rg.remove(); var v = force === 'mid' ? Math.min(capped, 0.7) : force ? 1 : Math.min(capped, Math.max(0.3, prog / need)); World.propSpin(q.type, 0, false); el.classList.add('hidden'); el.innerHTML = ''; SFX.crisis(q.type); U.toast(v >= 0.95 ? '💪 Full force' : v >= 0.6 ? '⚖️ ' + Math.round(v * 100) + '% force' : '🕊️ Mercy: ' + Math.round(v * 100) + '% force (fewer losses, smaller invention chance)', '', 2000); done(v); };
      $('pfskip').onclick = function () { SFX.click(); finish('mid'); };
      $('pfdone').onclick = function () { SFX.click(); finish(false); };
      Gm._skipPerform = function () { finish('mid'); }; /* Skip is a middle setting, not full force */
      var tick = null;
      if (auto || Gm.skipping) { var at = 0; tick = setInterval(function () { at += 0.08; set(Math.min(0.7, at) * need); if (at >= 0.75) finish('mid'); }, 40); return; }
      var near = function (p) { var h = World.handleScreen(q.type); if (!h) return { ok: true, h: { x: p.x, y: p.y } }; return { ok: Math.hypot(p.x - h.x, p.y - h.y) < 140, h: h }; };
      World.performHandler = function (ev, p) {
        if (finished) return; lastAct = performance.now();
        if (ev === 'down') {
          if (sab && sab.on) { sab.taps++; SFX.tick(); World.sputter(q.type, true); if (sab.taps >= 3) endSab(true); return; }
          var n = near(p); if (!n.ok) { $('pfhint').innerHTML = '👉 ' + hints[kind] + ' (it is glowing)'; return; }
          holding = true; press = true; last = kind === 'lever' ? p.y : Math.atan2(p.y - n.h.y, p.x - n.h.x);
          if (kind === 'pump') { set(prog + 0.16); SFX.tick(); } else World.propSpin(q.type, prog / need, true);
        } else if (ev === 'move') {
          if (!holding) return;
          if (kind === 'dial' || kind === 'crank') { var h = World.handleScreen(q.type) || p, a = Math.atan2(p.y - h.y, p.x - h.x), dA = a - last; if (dA > Math.PI) dA -= 2 * Math.PI; if (dA < -Math.PI) dA += 2 * Math.PI; last = a; set(prog + Math.abs(dA) / (2 * Math.PI)); if (Math.random() < 0.3) SFX.tick(); }
          else if (kind === 'lever') { if (p.y > last) set(prog + (p.y - last) / 120); last = p.y; }
        } else { holding = false; press = false; World.propSpin(q.type, prog / need, false); }
      };
      tick = setInterval(function () {
        if (finished) return;
        var h = World.handleScreen(q.type), c = $('stage').getBoundingClientRect();
        if (h && ring) { ring.classList.remove('hidden'); var fl = document.body.classList.contains('flipped'); ring.style.left = (fl ? c.right - h.y : c.left + h.x) + 'px'; ring.style.top = (fl ? c.top + h.x : c.top + h.y) + 'px'; }
        var nowT = performance.now(), dtT = Math.min(0.5, (nowT - (Gm._pfT || nowT)) / 1000); Gm._pfT = nowT; /* real time, so a slow device fills it just as fast */
        if ((kind === 'hold' || kind === 'squeeze') && holding && !(sab && sab.on)) { set(prog + 0.85 * dtT); if (Math.random() < 0.2) SFX.tick(); }
        if (kind === 'pump') set(Math.max(0, prog - 0.07 * dtT));
        if (sab && sab.on) { World.propSpin(q.type, prog / need, press); set(prog - 0.1 * dtT); if (performance.now() - sab.t > 5000) endSab(false); }
        if (performance.now() - lastAct > 4500) { $('pfhint').innerHTML = '👆 <b>Your turn:</b> ' + hints[kind] + ' (or Skip)'; el.querySelector('.pfbox').classList.add('nudge'); lastAct = performance.now(); }
      }, 40);
    });
  };
  /* The Tank: you are the Neoterics */
  Gm.endCycleTank = async function () {
    var G = Gm.G; if (UI.modalOpen()) return;
    if (G.event) { UI.eventModal(G); return; } /* a choice is waiting: answer it first */
    UI.busy = true; Gm.skipping = false; UI.sidePanel(false); World.tapeSkip();
    var eb = $('btn-end'); eb.textContent = 'Skip ⏭'; eb.classList.remove('pulse');
    var rep = Tank.endCycle(G); Store.autosave(G);
    World.sync({ pop: rep.popBefore, prep: G.prep, shield: Math.min(100, rep.shieldTo / Tank.shieldCost(G) * 100), perks: {}, trust: null, queue: [] }, { animate: true });
    rep.prep.forEach(function (p) { World.sendWorkers(p.d, p.h, 6 + Math.round(p.gain * 20)); });
    if (G.jobs.shield > 0) World.sendWorkers(5, 'fog', Math.round(G.jobs.shield / 6));
    await wait(1500);
    World.showGiant(true, rep.looked);
    if (rep.looked) { SFX.warn(); U.toast(rep.spotted ? '👁️ The Maker peered into the glass… and noticed something' : '👁️ The Maker peered into the glass', rep.spotted ? 'bad' : '', 2200); await wait(900); }
    for (var i = 0; i < rep.impacts.length; i++) {
      var im = rep.impacts[i];
      if (im.kind === 'test') { U.toast('🧪 Nothing came. It was a drill.', '', 2000); await wait(900); continue; }
      if (!Store.settings().quick) World.focus(im.real.dist, 0.5); World.hand(im.real.dist, 2.2); await wait(700); SFX.crisis(im.real.type); World.crisisFx(im.real.type, im.real.dist, 1, 2.2, im.sev);
      U.toast(D.CRISES[im.real.type].icon + ' ' + D.CRISES[im.real.type].name + ' hits ' + D.DISTRICTS[im.real.dist].name + (im.dead ? ': ' + im.dead + ' lost' : ''), im.dead > 3 ? 'bad' : '', 2200);
      if (im.kind === 'lie') { await wait(900); SFX.caught(); U.toast('🎭 The Maker lied!', 'bad', 2200); }
      await wait(1500);
    }
    if (!Store.settings().quick) World.focus(null, 0.6); World.sync(Gm.world(G)); UI.sidePanel(true);
    if (rep.newBp.length) { World.paperOut(); SFX.invent(); }
    if (rep.punished) { SFX.seal(); World.crisisFx('quake', rep.punished.d, 1, 2.4, 2); }
    await wait(600);
    if (Gm.G !== G) return;
    UI.busy = false; Gm.skipping = false; UI.sidePanel(true); eb.textContent = 'End Cycle ▶'; UI.refresh();
    TankUI.report(G, rep);
    if (G.event) { UI.intro('event'); UI.eventModal(G); }
    if (!G.over) UI.enqueue(function () { Gm.typeLastTape(); setTimeout(function () { if (!UI.modalOpen()) { } }, 0); });
    if (G.over) Gm.finish(G);
  };
  Gm.finish = function (g0) {
    var G = g0 || Gm.G, prog = Store.prog();
    if (!G || !G.over || G !== Gm.G) return; /* a new game was started while the last cycle was still playing */
    if (G.over && G.over.ending) {
      var lg = Endings.legacy(G), met = Endings.ambitionsMet(G), en0 = Endings.byId(G.over.ending);
      G.over.legacy = lg; G.over.ambMet = met;
      prog.endings = prog.endings || {}; var pe = prog.endings[G.over.ending];
      if (!pe) { pe = prog.endings[G.over.ending] = { at: Date.now(), gen: G.cycle - 1, best: 0 }; G.over.newEnding = true; }
      if (lg.score > (pe.best || 0)) { pe.best = lg.score; pe.grade = lg.grade; }
      var L = prog.life = prog.life || { ranks: {}, games: 0 }; L.games = (L.games || 0) + 1; L.found = Object.keys(prog.endings).length; L.ranks = L.ranks || {}; if (en0) L.ranks[en0.rank] = true;
      if (G.kind === 'tank') L.tankGens = (L.tankGens || 0) + G.cycle - 1; else L.makerGens = (L.makerGens || 0) + G.cycle - 1;
      var order = ['F', 'D', 'C−', 'C', 'C+', 'B−', 'B', 'B+', 'A−', 'A', 'A+', 'S']; if (!L.bestGrade || order.indexOf(lg.grade) > order.indexOf(L.bestGrade)) L.bestGrade = lg.grade;
      L.bestAmb = Math.max(L.bestAmb || 0, met.length); prog.bestLegacy = Math.max(prog.bestLegacy || 0, lg.score);
      prog.miles = prog.miles || {}; G.over.newMiles = [];
      Endings.MILESTONES.forEach(function (m) { if (!prog.miles[m[0]] && m[3](L)) { prog.miles[m[0]] = Date.now(); G.over.newMiles.push(m[1] + ' ' + m[2]); } });
      Store.saveProg(prog); prog = Store.prog(); Store.autosave(G);
    }
    if (G.kind === 'tank') {
      if (G.mode === 'endless') { var ts = Tank.score(G); prog.tbest = Math.max(prog.tbest || 0, ts); prog.truns = (prog.truns || []).concat([{ score: ts, cycles: G.cycle - 1, sealed: G.sealed, reason: G.over.reason, at: Date.now() }]).sort(function (a, b) { return b.score - a.score; }).slice(0, 5); }
      else if (G.over.win) { prog.tstars = prog.tstars || {}; prog.tstars[G.tank] = Math.max(prog.tstars[G.tank] || 0, G.over.stars || 1); }
      prog.games = (prog.games || 0) + 1; Store.saveProg(prog); Store.autosave(G);
      if (G.over.win) { World.sealFx(); SFX.good(); } else SFX.bad();
      UI.enqueue(function () { Menu.end(G); }); return;
    }
    if (G.mode === 'endless') { var sc = Sim.score(G); if (sc > (prog.best || 0)) { prog.best = sc; prog.bestCycle = G.cycle - 1; }
      prog.runs = (prog.runs || []).concat([{ score: sc, cycles: G.cycle - 1, diff: G.diff, reason: G.over.reason, at: Date.now(), speaker: G.speaker }]).sort(function (a, b) { return b.score - a.score; }).slice(0, 5); }
    else if (G.over.win) { prog.stars[G.hab] = Math.max(prog.stars[G.hab] || 0, G.over.stars); }
    prog.games = (prog.games || 0) + 1; Store.saveProg(prog); Store.autosave(G);
    if (G.over.reason === 'sealed') { World.sealFx(); SFX.seal(); } else if (G.over.win) SFX.good(); else SFX.bad();
    UI.enqueue(function () { Menu.end(G); });
  };

  /* ---------- boot ---------- */
  function boot() {
    U.initTips(); Gm.applySettings();
    var ok = false; try { ok = World.init($('stage')); } catch (e) { ok = false; }
    if (!ok) $('nogl').classList.remove('hidden');
    World.onPick = function (md, x, y, ptype) {
      if (!Gm.G || UI.busy) return;
      if (md.board) { if (Gm.G.kind !== 'tank') { SFX.click(); OutUI.board(); } else U.showTipAt('<b>The Maker’s chalkboard.</b> From in here the seers can only guess what it says.', x, y); return; }
      if (md.prop || md.grave) { if (md.prop) U.showTipAt('<b>' + D.CRISES[md.prop].name + ' machines</b><br>' + World.propInfo(md.prop, Gm.G), x, y); else U.showTipAt('<b>🪦 The graveyard</b><br>' + (Gm.G.kind === 'tank' ? Gm.G.stats.lost : Gm.G.lost) + ' rest here.', x, y); return; }
      if (Gm.isTank() && md.district != null) { var G0 = Gm.G, tg = G0.target || { type: D.CRISIS_KEYS[0] }; Tank.setTarget(G0, tg.type, md.district); World.select(md.district); SFX.click(); UI.setTab('plan'); if (ptype !== 'mouse') U.showTipAt(TankUI.districtTip(G0, md.district), x, y); Store.autosave(G0); return; }
      if (md.prop) { U.showTipAt('<b>' + D.CRISES[md.prop].name + ' machines</b><br>' + World.propInfo(md.prop, Gm.G) + '<br><i>Buy, upgrade and repair in the Lab › Bench.</i>', x, y); return; }
      if (md.grave) { var gl = Gm.G.lin || { stones: [] }; U.showTipAt('<b>🪦 The graveyard</b><br>' + (Gm.G.kind === 'tank' ? Gm.G.stats.lost : Gm.G.lost) + ' rest here.<br>' + gl.stones.slice(-4).map(function (x) { return U.esc(x.n) + ' (gen ' + x.c + ')'; }).join('<br>'), x, y); return; }
      if (md.jar) { U.showTipAt('<b>' + D.CATS[md.jar].name + ' perk, level ' + (Gm.G.perks[md.jar] || 0) + '</b><br>' + D.CATS[md.jar].perk, x, y); return; }
      var d = md.district; UI.sel.dist = d; World.select(d); SFX.click();
      if (UI.tab !== 'plan') UI.setTab('plan'); else UI.refresh();
      if (ptype !== 'mouse') U.showTipAt(UI.districtTip(d), x, y);
    };
    /* tapping up close: a Neoteric or a home */
    World.onNear = function (n, x, y) {
      var G = Gm.G; if (!G) return; var l = Lin.init(G), fams = Object.keys(l.families), D2 = DATA;
      var seedN = (n.agent != null ? n.agent : n.hut) + (G.seed0 || 1), fam = fams.length ? fams[seedN % fams.length] : null, given = D2.SYL[seedN % D2.SYL.length] + D2.SYL[(seedN * 7) % D2.SYL.length].toLowerCase();
      if (n.agent != null) U.showTipAt('<b>' + given + (fam ? ' of the ' + fam + ' line' : '') + '</b><br>' + D2.DISTRICTS[n.home].name + ' · ' + (n.job ? 'building defenses' : n.radical ? 'a radical' : ['a farmer', 'a weaver', 'a healer', 'a builder', 'a scholar', 'a child'][seedN % 6]) + (l.beliefs[0] ? '<br>Believes: “' + U.esc(l.beliefs[seedN % l.beliefs.length]) + '”' : ''), x, y);
      else U.showTipAt('<b>Home of the ' + (fam || given) + ' family</b><br>' + D2.DISTRICTS[n.home].name + (G.sickRecent && G.sickRecent[n.home] >= G.cycle - 1 ? '<br>🤒 The sick are resting here; healers come and go.' : ''), x, y);
      SFX.tick();
    };
    World.onDraw = function (d) { var G = Gm.G; if (G && G.kind === 'tank' && Tank.drawWall(G, d)) { SFX.good(); World.sendWorkers(d, G.target.type, 8); U.toast('✏️ Walls drawn in ' + DATA.DISTRICTS[d].name + ': defenses +8%', 'good'); Gm.changed(); } };
    World.onHover = function (md, x, y) { if (!md || !Gm.G) { U.hideTip(); return; } if (md.prop) U.showTipAt('<b>' + D.CRISES[md.prop].name + ' machines</b><br>' + World.propInfo(md.prop, Gm.G), x, y); else if (md.grave) U.showTipAt('<b>🪦 The graveyard</b>', x, y); else if (md.jar) U.showTipAt('<b>' + D.CATS[md.jar].name + ' perk, level ' + (Gm.G.perks[md.jar] || 0) + '</b><br>' + D.CATS[md.jar].perk, x, y); else U.showTipAt(Gm.isTank() ? TankUI.districtTip(Gm.G, md.district) : UI.districtTip(md.district), x, y); };
    document.querySelectorAll('.tab').forEach(function (b) { b.onclick = function () { SFX.click(); UI.setTab(b.getAttribute('data-tab')); }; });
    $('btn-end').onclick = function () { SFX.unlock(); if (UI.busy) Gm.skip(); else Gm.endCycle(); };
    var ts = function () { World.tapeSkip(); }; document.getElementById('stage').addEventListener('dblclick', ts);
    $('btn-lens').onclick = function () { SFX.click(); Hands.toggleLens(); };
    $('btn-hist').onclick = function () { SFX.click(); if (Gm.G) LabUI.history(Gm.G); };
    $('btn-hint').onclick = function () { SFX.click(); if (Gm.G) { var b = UI.modal('<h2>💡 Hint</h2><p>' + U.esc(UI.hintText(Gm.G)) + '</p><div class="btns"><button class="btn primary" id="hn-ok">Got it</button></div>', 'small'); b.querySelector('#hn-ok').onclick = function () { b._close(); }; } };
    $('btn-tape').onclick = function () { SFX.click(); if (Gm.G) TankUI.tapeLog(Gm.G); };
    $('btn-menu').onclick = function () { SFX.click(); if (Gm.G) Store.autosave(Gm.G); Menu.main(); };
    $('cam-in').onclick = function () { World.zoom(0.85); }; $('cam-out').onclick = function () { World.zoom(1.18); }; $('cam-home').onclick = function () { World.recenter(); };
    $('btn-mute').onclick = function () { var s = Store.settings(); s.sound = !s.sound; Store.saveSettings(s); Gm.applySettings(); SFX.unlock(); SFX.click(); };
    $('panel-handle').onclick = function () { SFX.click(); UI.sidePanel(); };
    $('btn-end2').onclick = function () { $('btn-end').click(); };
    /* the floating End Cycle copies the real one (it becomes Skip while a cycle plays) */
    (function () { var be = $('btn-end'), e2 = $('btn-end2'), sync = function () { e2.textContent = be.textContent; e2.disabled = be.disabled; e2.classList.toggle('pulse', be.classList.contains('pulse')); }; try { new MutationObserver(sync).observe(be, { childList: true, characterData: true, subtree: true, attributes: true }); } catch (e) { } })();
    $('btn-flip').onclick = function () { document.body.classList.toggle('flipped'); U.hideTip(); setTimeout(function () { World.resize(); UI.layout(); }, 60); };
    window.addEventListener('resize', function () { if (Gm.G) UI.layout(); });
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { if (!$('modal').classList.contains('hidden')) { var ok = $('modal').querySelector('#rp-ok, #in-ok, #hn-ok, #mbX, #wpX, #hgX, #tl-x, #hs-x, #tr-x, #rdOk, #rpX, #sgX'); if (ok) ok.click(); } else if (Menu.isOpen() && Gm.G && !Gm.G.over) { Menu.hide(); Gm.resume(); } else if (!Menu.isOpen()) Menu.main(); return; }
      if ((e.key === 'e' || e.key === 'E') && UI.busy && Gm.G) { Gm.skip(); return; }
      if (Menu.isOpen() || UI.modalOpen() || !Gm.G) return;
      if (e.shiftKey && /^Digit[1-6]$/.test(e.code)) { var dk = +e.code.slice(5) - 1; UI.sel.dist = dk; World.select(dk); UI.setTab('plan'); SFX.click(); return; }
      if (e.key === 'p' || e.key === 'P') { if (window.SHELF && SHELF.pause) SHELF.pause(); return; }
      if (e.key === 'h' || e.key === 'H') { $('btn-hint').click(); return; }
      if ((e.key === 'm' || e.key === 'M') && !Gm.isTank()) { OutUI.board(); return; }
      if ((e.key === 'b' || e.key === 'B') && !Gm.isTank()) { var bd = Out.bestDeal(Gm.G); if (bd) { bd.bp.unrolled = true; UI.setTab('tray'); Hands.haggle(Gm.G, bd.bp.id); } else U.toast('Nothing to sell yet.', ''); return; }
      if ((e.key === 'w' || e.key === 'W') && !Gm.isTank()) { OutUI.watchPanel(); return; }
      if ((e.key === 's' || e.key === 'S') && !Gm.isTank()) { var sb = $('schedule'); if (sb && !sb.disabled) sb.click(); return; }
      if (e.key === 'e' || e.key === 'E') { if (UI.busy) Gm.skip(); else Gm.endCycle(); }
      else if (/^[1-5]$/.test(e.key)) { var t = Gm.G.hand[+e.key - 1]; if (t && !Gm.G.scheduledThisCycle) { UI.sel.type = t; UI.setTab('plan'); SFX.card(); } }
    });
    var flush = function () { if (Gm.G) Store.autosave(Gm.G); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
    document.addEventListener('pointerdown', function () { SFX.unlock(); }, { once: true });
    $('loading').classList.add('hidden');
    Menu.main();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  return Gm;
})();
