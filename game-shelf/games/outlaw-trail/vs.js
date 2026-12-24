/* Outlaw Trail: 1-v-1 online in the browser. The lobby (a room code), the room document (arcade-kit net.js), the gang's
 * device (it runs the real game: ui.js, with its actions sent through vs-core.js) and the Marshal's screens (his map
 * and notebook, placing his men, the live view of a heist or getaway with his orders, the replay afterwards).
 * Load after ui.js. window.OTVsUI is what ui.js calls; window.__vs is for tests. */
(function () {
  'use strict';
  const OT = window.OT, Sc = window.OTScene, C = window.OTContent, Rn = window.OTRender, Art = window.OTArt, Snd = window.OTSound, Saves = window.GameSave, Net = window.GameNet, VS = window.OTVs, Bots = window.OTBots;
  const V = C.VS, TS = Rn.TS, $ = q => document.querySelector(q), esc = Rn.esc, money = n => '$' + Math.round(n || 0).toLocaleString();
  const O = () => window.__ot;
  const Watch = window.Watch, mem = {}; // somebody watching sits at a copy of the Marshal's table that never touches this device's saves
  const memStore = { get: k => mem[k] || null, set: (k, v) => { mem[k] = v; } };
  const store = { get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } } };
  const adapter = Net.detect();
  const U = { on: false, room: null, code: null, role: null, side: null, doc: null, gid: null, draft: null, liveT: 0, pauseLeft: V.pauseBudget, sceneSid: null, mKey: '', pushing: false, dirty: false, sheet: false,
    newsSeen: store.get('ot:vs:newsSeen') || 0, mR: null, mSel: null, armed: null, aim: 'fight', lastFrame: null, frameAt: 0, replay: null, cardsSeen: 0, lookN: 0, raf: 0 };
  const toast = t => O().toast(t);
  const myName = () => ($('#vsName') && $('#vsName').value.trim()) || store.get('ot:vsName') || 'Player';
  const game = () => U.doc && U.doc.game;
  const pr = (m, he, she) => (m && m.she ? she : he);
  const menN = f => Object.values(f || {}).reduce((a, b) => a + b, 0);
  const plural = (w, n) => n === 1 ? w : /y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's';
  const kinds = f => Object.entries(f || {}).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${plural(C.NPCS[k].name.toLowerCase(), n)}`).join(', ') || 'nobody';

  // ======================= the title: Solo or 1-v-1 =======================
  const setMode = vs => O().setMode(vs ? 'vs' : 'solo'); // the title's modes live in ui.js
  let wantRole = store.get('ot:vsRole') || 'gang';
  function roleButtons() { document.querySelectorAll('[data-role]').forEach(b => b.setAttribute('aria-pressed', b.dataset.role === wantRole)); }
  function bindTitle() {
    $('#vsName').value = store.get('ot:vsName') || '';
    $('#vsName').onchange = () => store.set('ot:vsName', $('#vsName').value.trim());
    document.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { wantRole = b.dataset.role; store.set('ot:vsRole', wantRole); roleButtons(); Snd.click(); });
    roleButtons();
    $('#vsCreate').onclick = () => { store.set('ot:vsName', myName()); joinRoom(Net.newCode(), { create: true, role: wantRole }); };
    $('#joinRoom').onclick = () => { const c = ($('#joinCode').value || '').trim().toUpperCase(); if (!/^[A-Z0-9]{4,8}$/.test(c)) return toast('Type the room code.'); store.set('ot:vsName', myName()); joinRoom(c, { role: wantRole }); };
    const q = new URLSearchParams(location.search); if (q.get('room')) { setMode(true); $('#joinCode').value = q.get('room').toUpperCase(); }
  }

  // ======================= the room =======================
  async function joinRoom(code, opt) {
    opt = opt || {};
    if (U.room) U.room.stop();
    U.code = code; U.mKey = ''; U.sheet = false;
    U.room = Net.Room(adapter, code, onDoc);
    const me = U.room.me, name = myName();
    const ok = await U.room.edit(d => {
      if (d.status === 'play') return d.seats.some(s => s.cid === me) ? false : false;
      d.seats = d.seats || [];
      if (d.seats.some(s => s.cid === me)) return false;
      if (d.seats.length >= 2) return false;
      const taken = d.seats.map(s => s.role), role = !taken.includes(opt.role) ? opt.role || 'gang' : taken.includes('gang') ? 'marshal' : 'gang';
      d.seats.push({ cid: me, name, role, gang: O().S.gang, char: O().S.char, mchar: O().S.mchar });
      if (opt.create || !d.host) d.host = me;
    });
    await U.room.refresh();
    const d = U.room.doc;
    if (!d || (!ok && !(d.seats || []).some(s => s.cid === me))) { toast(d ? 'That room is full. Press Watch to see the match.' : 'No room with that code.'); U.room.stop(); U.room = null; return; }
    U.room.start(400);
    onDoc(U.room.doc);
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !U.room) return;
    U.doc = doc;
    if (doc.status === 'lobby') return lobby(doc);
    if (doc.status === 'play' && doc.game) play(doc);
  }
  function lobby(doc) {
    const box = $('#vsLobby'), me = U.room.me, host = doc.host === me;
    const seat = r => doc.seats.find(s => s.role === r);
    const pickName = (r, s) => r === 'gang' ? (s.char && s.char !== 'nobodies' ? C.OUTLAWS[s.char].name : s.gang ? (OT.GANGS[s.gang] || { name: 'a random gang' }).name : '') : C.LAWMEN[s.mchar || 'county'].name;
    const row = r => { const s = seat(r); return `<div class="seat"><span class="ic">${r === 'gang' ? '🤠' : '⭐'}</span><div><b>${r === 'gang' ? 'The gang' : 'The Marshal'}</b><br><small>${s ? esc(s.name) + (s.cid === me ? ' (you)' : '') + ' · ' + esc(pickName(r, s)) : 'waiting for a player…'}</small></div></div>`; };
    box.innerHTML = `<div class="paper lobby"><div class="row"><h3>Room <span class="code">${esc(U.code)}</span></h3><span class="grow"></span><small>Send the code to the other player.</small></div>
      ${row('gang')}${row('marshal')}
      <div class="row">${host ? '<button class="btn small" id="vsSwap">Swap sides</button>' : ''}<button class="btn small" id="vsLeave">Leave the room</button><span class="grow"></span>${host ? `<button class="btn go" id="vsStart" ${doc.seats.length < 2 ? 'disabled' : ''}>Start the match</button>` : '<small>The host starts the match.</small>'}</div></div>`;
    const sw = $('#vsSwap'); if (sw) sw.onclick = () => U.room.edit(d => { if (d.status !== 'lobby') return false; for (const s of d.seats) s.role = s.role === 'gang' ? 'marshal' : 'gang'; });
    $('#vsLeave').onclick = () => { U.room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== me); if (d.host === me && d.seats[0]) d.host = d.seats[0].cid; }); U.room.stop(); U.room = null; box.innerHTML = ''; };
    const stb = $('#vsStart'); if (stb) stb.onclick = () => startMatch();
    if (!U.lobbyShown) { U.lobbyShown = true; box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    // the gang player's pick of gang follows them
    const mine = doc.seats.find(s => s.cid === me), S0 = O().S; if (mine && (mine.gang !== S0.gang || mine.char !== S0.char || mine.mchar !== S0.mchar)) U.room.edit(d => { const s = d.seats.find(x => x.cid === me); if (!s || d.status !== 'lobby') return false; s.gang = S0.gang; s.char = S0.char; s.mchar = S0.mchar; });
  }
  function startMatch() {
    U.room.edit(d => {
      if (d.status !== 'lobby' || d.seats.length < 2) return false;
      const g = d.seats.find(s => s.role === 'gang'), m = d.seats.find(s => s.role === 'marshal'); if (!g || !m) return false;
      d.status = 'play'; d.open = false; d.paused = null;
      d.game = VS.newGame({ gang: g.gang && g.gang !== 'random' ? g.gang : (g.gang === 'random' ? 'random' : 'quiet'), char: g.char, mchar: m.mchar, gangCid: g.cid, marshalCid: m.cid, gangName: g.name, marshalName: m.name });
    });
  }

  // ======================= playing =======================
  function play(doc) {
    const g = doc.game, me = U.room.me;
    const role = g.seats.gang === me ? 'gang' : g.seats.marshal === me ? 'marshal' : null;
    if (!role) { toast('This match is between two other players.'); return; }
    if (!U.on || U.gid !== g.gid) {
      U.on = true; U.gid = g.gid; U.role = role; U.mKey = ''; U.cardsSeen = 0; U.sceneSid = null;
      U.side = role === 'gang' ? VS.GangSide(store, g.gid) : VS.MarshalSide(Watch.on ? memStore : store, g.gid, g.mchar);
      $('#title').classList.add('hidden');
      if (!g.solo && !Watch.on && !store.get('ot:vs:met:' + g.gid)) { store.set('ot:vs:met:' + g.gid, 1); setTimeout(() => meet(g, role), 400); }
      if (role === 'gang') {
        if (!U.side.st) { if (g.pub) { notHere(); return; } U.side.start(g); }
        O().S.st = U.side.st; O().S.paused = !!U.side.st.scene; U.cardsSeen = U.side.st.vs.cards.length;
        if (U.side.st.scene) setTimeout(() => toast('Paused where you left off. Space (or ▶) to go.'), 300);
        push(); O().show();
      } else { if (window.__ot.stopLoop) window.__ot.stopLoop(); }
    }
    remember();
    pauseSheet(doc);
    if (doc.left && doc.left.cid !== me && !U.leftShown) { U.leftShown = true; O().overlay(`<h2>${esc(doc.left.name)} left the match</h2><p>They left for good. You can keep looking around, or go back to the title.</p><div class="row"><span class="grow"></span><button class="btn go" data-close id="lfOk">Back to the title</button></div>`).querySelector('#lfOk').onclick = () => leave(true); }
    if (U.role === 'gang') gangDoc(g); else marshalDoc(g);
  }
  // the start of a match: who you're up against (each side picked its own from what it has unlocked)
  function meet(g, role) {
    const X = C.OUTLAWS[g.char || 'nobodies'], M = C.LAWMEN[g.mchar || 'county'];
    const them = role === 'gang' ? `<div class="row"><div style="width:90px">${O().lawPf(g.mchar || 'county')}</div><div class="grow"><small>${esc(g.names.marshal)} plays the Marshal as</small><h2 style="margin:0">${esc(M.name)}</h2><p style="margin:4px 0">${esc(M.perks.join(' '))}</p><small><b>Quirk:</b> ${esc(M.quirk)}</small></div></div>`
      : `<div class="row"><div class="faces" style="display:flex;gap:4px;width:170px">${(O().charFaces(g.char) || []).map(f => `<div style="flex:1">${Art.portrait(f.look, { role: f.role, label: f.name })}</div>`).join('')}</div><div class="grow"><small>${esc(g.names.gang)} rides as</small><h2 style="margin:0">${esc(X.name)}</h2><p style="margin:4px 0">${esc(X.quirk.text)}</p></div></div>`;
    O().overlay(`${them}<div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn go" data-close>Let's go</button></div>`);
  }
  function notHere() {
    O().overlay(`<h2>Your run is on another device</h2><p>This match's gang lives on the screen that started it (the Marshal must never see your run, so it isn't in the room). Open the match on that device to carry on.</p><div class="row"><span class="grow"></span><button class="btn go" data-close>OK</button></div>`);
    U.on = false; U.room.stop(); U.room = null; O().title();
  }
  function remember() {
    const g = game(); if (!g || !g.pub || Watch.on) return;
    if (U.room && U.room.solo) return; // solo saves on its own clock (soloRun)
    if (g.pub.result) { Saves.forgetRoom(U.code); return; }
    Saves.rememberRoom(U.code, { label: `1-v-1 as ${U.role === 'gang' ? 'the gang' : 'the Marshal'}`, detail: `day ${g.pub.day} · ${g.pub.jobsDone} jobs · vs ${U.role === 'gang' ? g.names.marshal : g.names.gang}` });
  }
  // write the gang's public face (and the live view) into the room, one write at a time
  function push() {
    if (!U.room || U.role !== 'gang') return;
    if (U.pushing) { U.dirty = true; return; }
    U.pushing = true; U.dirty = false;
    U.room.edit(d => { if (!d.game || d.game.gid !== U.gid) return false; U.side.publish(d.game); const st = U.side.st; if (st.scene) U.side.live(d.game, O().S.paused || !!document.querySelector('.overlay'), U.pauseLeft); })
      .finally(() => { U.pushing = false; if (U.dirty) push(); });
  }

  // ---------- the gang's device ----------
  function gangDoc(g) {
    const st = U.side.st; if (!st) return;
    const before = st.phase, inScene = !!st.scene;
    const ch = U.side.sync(g);
    if (ch) {
      const f = (st.fx || []).find(f => f.k === 'look'); if (f && !f.seenByUi) { f.seenByUi = true; if (f.spotted) { Snd.shout(); toast('Spotted! The Marshal will hear of it.'); } else Snd.click(); }
      for (; U.cardsSeen < st.vs.cards.length; U.cardsSeen++) cardShown(st.vs.cards[U.cardsSeen]);
      push();
      if (!st.scene || !inScene || before !== st.phase) O().show();
    }
    if (!g.pub || g.pub.seen == null) push();
  }
  function cardShown(c) {
    const K = V.cards[c.id]; if (!K) return; Snd.paper && Snd.paper();
    if (O().S.st && O().S.st.scene) return toast(`The Marshal plays ${K.name}.`);
    O().overlay(`<div class="mcard big"><div class="mi">${K.icon}</div><div><small>${esc(game().names.marshal)} plays a card</small><h2>${esc(K.name)}</h2><p>${esc(K.text)}</p></div></div><div class="row"><span class="grow"></span><button class="btn go" data-close>Go on</button></div>`);
  }
  const waitText = a => ({ look: 'Your scout rides over for a look…', rob: 'Riding in…', skip: 'Riding on…', go: 'On the trail…' }[a.t] || '');
  function gangAct(a) {
    if (U.doc && U.doc.paused) { toast('The match is paused.'); return false; }
    let r; try { r = U.side.act(a, game()); } catch (e) { toast(e.message); return false; }
    if (r === 'wait') { const w = waitText(a); if (w) toast(w); U.lookN++; }
    push(); O().show();
    if (r === 'wait') setTimeout(() => U.room && U.room.refresh(), 150);
    return true;
  }
  function decorate(v) {
    const st = U.side.st, P = U.side.pending, g = game(), nm = esc(g.names.marshal), m = st.marshal;
    let b = '';
    if (st.phase === 'plan' && st.plan.vs && st.plan.vs.stage === 'placing') b = `⭐ <b>${nm}</b> (the Marshal) is placing ${pr(m, 'his', 'her')} men across these three jobs. Your scouts can go as soon as ${pr(m, 'he', 'she')}'s sealed ${pr(m, 'his', 'her')} orders.`;
    else if (P.look) b = '🔭 Your scout is riding over for a look. The Marshal\'s sealed note for that target is being opened (his screen can\'t tell which target).';
    else if (P.rob || P.skip) b = '🔓 The Marshal\'s sealed orders for all three jobs are being opened and checked…';
    else if (P.jump) b = '🐎 On the trail. The Marshal\'s sealed front is being opened…';
    else if (st.phase === 'plan') b = `Playing against <b>${nm}</b>, a person. ${pr(m, 'He', 'She')} placed ${pr(m, 'his', 'her')} men before you scouted and can't change them now.`;
    else if (st.phase === 'travel') b = `Playing against <b>${nm}</b>. ${pr(m, 'He', 'She')} doesn't know where you are unless you're seen (towns, robberies, spotted scouts, informers). ${pr(m, 'He', 'She')} pushes ${pr(m, 'his', 'her')} front harder along one trail (north, middle or south), in secret.`;
    const fair = g.pub && g.pub.fair && g.pub.fair.length ? `<div class="vsWarn">⚠ ${esc(g.pub.fair[g.pub.fair.length - 1])}</div>` : '';
    if (!b && !fair) return;
    const d = document.createElement('div'); d.className = 'vsBanner paper'; d.innerHTML = `<span class="pulseDot ${P.look || P.rob || P.skip || P.jump || (st.plan && st.plan.vs && st.plan.vs.stage === 'placing') ? 'on' : ''}"></span><div>${b}${fair}</div>`;
    const panel = v.querySelector('.panel'); if (panel) panel.insertBefore(d, panel.firstChild);
    if (P.look || P.rob || P.skip || P.jump || (st.plan && st.plan.vs && st.plan.vs.stage === 'placing')) v.querySelectorAll('[data-look],#robBtn,#skipBtn,.mapsvg .node.next').forEach(x => { x.setAttribute('disabled', ''); x.classList.add('waiting'); });
  }
  function frame(dt, paused) {
    const st = U.side.st; if (!st || !st.scene) return;
    if (st.scene.sid !== U.sceneSid) { U.sceneSid = st.scene.sid; if (st.scene.mode === 'heist' || st.scene.ambush) U.pauseLeft = V.pauseBudget; U.liveT = 1; }
    const frozen = (paused || !!document.querySelector('.overlay')) && !Saves.isPausedOpen();
    if (frozen) { U.pauseLeft -= dt; if (U.pauseLeft <= 0) { U.pauseLeft = 0; document.querySelectorAll('.overlay').forEach(o => o.remove()); O().setPaused(false); toast('Your pause time for this job is used up. The clock runs!'); } }
    U.liveT += dt; if (U.liveT >= 0.5 || frozen !== U.wasFrozen) { U.liveT = 0; U.wasFrozen = frozen; push(); }
  }
  function pauseOk(auto, silent) {
    if (U.pauseLeft <= 0.5) { if (!silent) toast('No pause time left this job.'); return false; }
    try { Sc.order(U.side.st, { t: 'm_bonus' }); } catch (e) { /* not in a scene */ }
    return true;
  }
  const topExtra = () => `<div class="meter"><small>Pause left (1-v-1)</small><b>${Math.ceil(Math.max(0, U.pauseLeft))} s</b></div>`;

  // ---------- menu, online pause, leaving ----------
  function menu() {
    if (U.room && U.room.solo) return soloMenu();
    if (Watch.on) return watchMenu();
    const o = O().overlay(`<h2>Menu</h2><p class="muted" style="margin-top:0">1-v-1 · room ${esc(U.code)} · you are ${U.role === 'gang' ? 'the gang' : 'the Marshal'}</p><div class="row" style="flex-direction:column;align-items:stretch">
      <button class="btn" id="vmS">${Snd.on ? 'Sound: on' : 'Sound: off'}</button>
      <button class="btn" id="vmH">How to play</button>
      ${U.role === 'gang' ? '<button class="btn" id="vmN">The Marshal\'s notebook</button>' : ''}
      <button class="btn" id="vmP">⏸ Pause the match (both screens)</button>
      <button class="btn" id="vmQ">Leave for now (come back from Continue)</button>
      <button class="btn" id="vmE">Leave for good</button>
      <button class="btn" data-close>Back</button></div>`);
    o.querySelector('#vmS').onclick = () => { Snd.toggle(); o.remove(); menu(); };
    o.querySelector('#vmH').onclick = () => { o.remove(); O().help(); };
    const n = o.querySelector('#vmN'); if (n) n.onclick = () => { o.remove(); O().notebook(); };
    o.querySelector('#vmP').onclick = () => { o.remove(); pauseMatch(); };
    o.querySelector('#vmQ').onclick = () => { o.remove(); leave(false); };
    o.querySelector('#vmE').onclick = () => { o.remove(); const c = O().overlay(`<h2>Leave for good?</h2><p>The match ends for you, and the other player is told.</p><div class="row"><span class="grow"></span><button class="btn" data-close>Stay</button><button class="btn go" id="lg">Leave for good</button></div>`); c.querySelector('#lg').onclick = () => { c.remove(); leave(true); }; };
  }
  function watchMenu() {
    const o = O().overlay(`<h2>Menu</h2><p class="muted" style="margin-top:0">You're watching ${esc(game().names.marshal)}, the Marshal.</p><div class="row" style="flex-direction:column;align-items:stretch"><button class="btn" id="wmS">${Snd.on ? 'Sound: on' : 'Sound: off'}</button><button class="btn" id="wmH">How to play</button><button class="btn" id="wmQ">Stop watching</button><button class="btn" data-close>Back</button></div>`);
    o.querySelector('#wmS').onclick = () => { Snd.toggle(); o.remove(); watchMenu(); };
    o.querySelector('#wmH').onclick = () => { o.remove(); O().help(); };
    o.querySelector('#wmQ').onclick = () => Watch.stop();
  }
  function soloMenu() {
    soloPause(true);
    const o = O().overlay(`<h2>Menu</h2><p class="muted" style="margin-top:0">Solo: you are ${esc(C.LAWMEN[game().mchar].name)}</p><div class="row" style="flex-direction:column;align-items:stretch">
      <button class="btn" id="smS">${Snd.on ? 'Sound: on' : 'Sound: off'}</button><button class="btn" id="smH">How to play</button><button class="btn" id="smC">The collection</button>
      <button class="btn" id="smQ">Save and quit to the title</button><button class="btn" id="smE">Give up (they get away)</button><button class="btn" data-close>Back</button></div>`);
    o.querySelector('#smS').onclick = () => { Snd.toggle(); o.remove(); soloMenu(); };
    o.querySelector('#smH').onclick = () => { o.remove(); O().help(); };
    o.querySelector('#smC').onclick = () => { o.remove(); O().collection('law'); };
    o.querySelector('#smQ').onclick = () => { o.remove(); leave(false); };
    o.querySelector('#smE').onclick = () => { o.remove(); const c = O().overlay(`<h2>Give up?</h2><p>The game is thrown away.</p><div class="row"><span class="grow"></span><button class="btn" data-close>No</button><button class="btn go" id="gy">Give up</button></div>`); c.querySelector('#gy').onclick = () => { c.remove(); Saves.clearLocal(); soloStop(); U.solo = null; U.on = false; U.room = null; stopM(); $('#mscene').classList.add('hidden'); O().title(); }; };
  }
  function pauseMatch() { U.room.edit(d => { if (!d.game || d.paused) return false; d.paused = { by: myName(), cid: U.room.me, at: Date.now() }; }); }
  function pauseSheet(doc) {
    if (doc.paused && !U.sheet) {
      U.sheet = true; const mine = doc.paused.cid === U.room.me;
      if (U.role === 'gang' && O().S.st && O().S.st.scene) O().S.paused = true;
      Saves.pauseSheet({ title: mine ? 'You paused the match' : `Paused by ${doc.paused.by}`, text: 'Nothing moves on either screen until someone presses Resume. You can leave and come back from Continue.', resume: () => { U.sheet = false; U.room.edit(d => { d.paused = null; }); }, quit: () => { U.sheet = false; leave(false); }, quitLabel: 'Leave for now' });
    } else if (!doc.paused && U.sheet) { U.sheet = false; Saves.closePause(); }
  }
  function leave(forGood) {
    if (U.room && U.room.solo) { soloSave(); Saves.flush(); soloStop(); U.solo = null; U.on = false; U.gid = null; U.room.stop(); U.room = null; stopM(); $('#mscene').classList.add('hidden'); O().S.st = null; O().title(); return; }
    if (Watch.on) return Watch.stop();
    if (U.role === 'gang' && U.side && U.side.st) U.side.save();
    if (forGood) { Saves.forgetRoom(U.code); if (U.room) U.room.edit(d => { d.left = { cid: U.room.me, name: myName(), role: U.role }; }); }
    else remember();
    setTimeout(() => { if (U.room) U.room.stop(); U.room = null; }, forGood ? 600 : 0);
    U.on = false; U.gid = null; U.leftShown = false; stopM();
    O().S.st = null; $('#mscene').classList.add('hidden'); O().title();
  }
  function rejoin(code) { O().S.st = null; setMode(true); joinRoom(code, {}); }

  // ======================= solo Marshal: you play the Marshal, a bot gang rides on this device =======================
  // The room document lives in memory (and in the save), the gang bot runs through vs-core.js's GangSide in its own
  // store, and the Marshal's screens are the 1-v-1 ones: they read only the document, so you see what the law sees.
  function LocalRoom(doc) {
    let t = 0, timer = 0;
    const self = { me: 'me', code: 'SOLO', doc, solo: true,
      async edit(fn) { const r = fn(self.doc); if (r === false) return false; self.doc.rev = (self.doc.rev || 0) + 1; self.kick(); return true; },
      async refresh() { onDoc(self.doc); return self.doc; },
      // tell the screens the document changed (at most every 60 ms)
      kick(now) { if (now) { clearTimeout(timer); timer = 0; t = performance.now(); onDoc(self.doc); return; } if (timer) return; const wait = Math.max(0, 60 - (performance.now() - t)); timer = setTimeout(() => { timer = 0; t = performance.now(); if (U.room === self) onDoc(self.doc); }, wait); },
      start() {}, stop() { clearTimeout(timer); } };
    return self;
  }
  function startSolo(o) {
    const go = () => {
      Snd.unlock(); Saves.clearLocal();
      const seed = o.seed != null ? o.seed : Math.floor(Math.random() * 2e9);
      const g = VS.newSolo({ seed, mchar: o.mchar, name: 'You' });
      const doc = { code: 'SOLO', rev: 1, status: 'play', seats: [{ cid: 'bot-gang', name: g.names.gang, role: 'gang', bot: true }, { cid: 'me', name: 'You', role: 'marshal' }], host: 'me', game: g, paused: null };
      const gang = VS.GangSide(store, g.gid); gang.start(g, { persona: o.persona || VS.soloPersona(seed ^ 0x5bd1) }); gang.publish(g);
      U.newsSeen = 0; store.set('ot:vs:newsSeen', 0);
      soloOpen(doc);
      setTimeout(() => soloIntro(g), 300);
    };
    if (Saves.loadLocal()) { const c = O().overlay(`<h2>Start a new game?</h2><p>Your saved game on this device will be thrown away.</p><div class="row"><span class="grow"></span><button class="btn" data-close>Keep it</button><button class="btn go" id="ny">Start new</button></div>`); c.querySelector('#ny').onclick = () => { c.remove(); go(); }; return; }
    go();
  }
  function soloIntro(g) {
    const X = C.OUTLAWS[g.char], M = C.LAWMEN[g.mchar];
    O().overlay(`<div class="row"><div style="width:84px">${O().lawPf(g.mchar)}</div><div class="grow"><small>You are</small><h2 style="margin:0">${esc(M.name)}</h2><small>${esc(M.title)}</small></div></div>
      <p>A gang is riding south for the Mexico border: <b>${esc(X.name)}</b>${X.riders ? ` (${esc(X.leader)})` : ''}. They need ${money(OT.GOAL)} by the time they get there. Stop them: every rider dead or in your jail, or broke at the border.</p>
      <p>You only know what the law knows: where they've been <b>seen</b>, what the papers say, what your men can see in a heist. Every town they ride into you hire men, place them across three jobs and seal your orders before their scouts look. When they rob, you watch through your men's eyes and give orders (Space pauses, here in solo).</p>
      <p class="muted">How this gang rides (careful, greedy, wild or ghostly) is something you'll have to work out. It's revealed at the end.</p>
      <div class="row"><span class="grow"></span><button class="btn go" data-close>Pin on the badge</button></div>`);
  }
  function soloOpen(doc) {
    if (U.room) U.room.stop();
    U.on = false; U.gid = null; U.mKey = ''; U.sheet = false; U.lastFrame = null; U.replay = null;
    U.room = LocalRoom(doc); U.code = 'SOLO'; U.doc = doc;
    U.solo = { gang: VS.GangSide(store, doc.game.gid), paused: false, acc: 0, beat: 0, saveT: 0, state: 'idle', raf: 0, last: performance.now() };
    O().S.st = null; O().stopLoop && O().stopLoop();
    onDoc(doc); soloRun(); soloSave();
  }
  function resumeSolo(doc) { if (!doc || !doc.game) return; Snd.unlock(); U.newsSeen = store.get('ot:vs:newsSeen') || 0; soloOpen(doc); setTimeout(() => toast(U.solo.gang.st && U.solo.gang.st.scene ? 'Paused where you left off. Space (or ▶) to go.' : 'Back on the trail.'), 300); if (U.solo.gang.st && U.solo.gang.st.scene) U.solo.paused = true; }
  function soloSave() {
    const S0 = U.solo, g = game(); if (!S0 || !g) return;
    S0.gang.save();
    if (g.pub && g.pub.result) { Saves.clearLocal(); return; }
    Saves.saveLocal({ v: 1, solom: U.room.doc }, { label: `Solo Marshal: ${C.LAWMEN[g.mchar].name}`, detail: g.pub ? `day ${g.pub.day} · ${g.pub.jobsDone} jobs · vs ${C.OUTLAWS[g.char].name}` : '' });
  }
  // the bot gang: in a heist or getaway it plays at real speed (20 ticks a second) unless you pause; between jobs it
  // takes a step every 0.35 s, and waits at each ride for you to end your day
  function soloRun() {
    const S0 = U.solo; if (!S0 || S0.raf) return;
    const loop = now => {
      if (U.solo !== S0) return; S0.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - S0.last) / 1000); S0.last = now;
      const g = game(); if (!g || !S0.gang.st) return;
      if ((U.doc && U.doc.paused) || U.replay || Saves.isPausedOpen()) return;
      const st = S0.gang.st;
      let r;
      if (st.scene) {
        const frozen = S0.paused || !!document.querySelector('.overlay');
        S0.acc += frozen ? 0 : dt; let n = 0; while (S0.acc >= Sc.DT && n < 6) { S0.acc -= Sc.DT; n++; }
        if (window.__otTurbo && !frozen) n = window.__otTurbo; // tests: run the bot gang fast
        r = VS.gangBotStep(S0.gang, g, { ticks: n, paused: frozen, gate: true });
        U.room.kick();
      } else {
        S0.acc = 0; S0.beat += dt; if ((S0.beat < 0.35 && !window.__otTurbo) || document.querySelector('.overlay')) return; S0.beat = 0;
        r = VS.gangBotStep(S0.gang, g, { gate: true });
        if (r !== S0.state || (r !== 'ready' && r !== 'wait' && r !== 'idle')) { S0.state = r; U.room.kick(true); }
      }
      S0.saveT += dt; if (S0.saveT > 2 || r === 'over') { S0.saveT = 0; soloSave(); }
    };
    S0.raf = requestAnimationFrame(loop);
  }
  function soloStop() { if (U.solo && U.solo.raf) cancelAnimationFrame(U.solo.raf); if (U.solo) U.solo.raf = 0; }
  function soloPause(p) { if (!U.solo) return; U.solo.paused = p == null ? !U.solo.paused : p; const g = game(); if (g && U.solo.gang.st && U.solo.gang.st.scene) { U.solo.gang.live(g, U.solo.paused, null); U.room.kick(true); } if (U.solo.paused) soloSave(); }
  function endDay() { U.room.edit(d => { const g = d.game; if (!g || !g.solo || !g.pub) return false; g.solo.rideOk = g.pub.jumpN; }); Snd.hooves && Snd.hooves(4); U.solo.beat = 1; U.mKey = ''; }

  // ======================= the Marshal's screens =======================
  function marshalDoc(g) {
    const fn = Watch.on ? null : U.side.duty(g);
    if (fn) U.room.edit(d => { if (!d.game || d.game.gid !== U.gid) return false; fn(d.game); });
    if (g.pub && !Watch.on) O().unlocked(window.OTCollection.checkMarshal(g.pub));
    const lv = g.live, scene = g.pub && g.pub.scene && lv && !U.replay;
    if (lv && (!U.lastFrame || lv.at !== U.lastFrame.at)) takeFrame(lv);
    if (scene) return showScene();
    if (U.replay) return;
    stopM(); $('#mscene').classList.add('hidden');
    const key = JSON.stringify([U.solo && U.solo.state, g.solo && g.solo.rideOk, g.pub && [g.pub.day, g.pub.round, g.pub.jobsDone, g.pub.sights.length, g.pub.result, g.pub.news && g.pub.news.headline, g.pub.notor, g.pub.heat, g.pub.cards.length], g.mar.force, g.mar.sharp, g.mar.round && [g.mar.round.n, !!g.mar.round.open], g.mar.verify, U.side.funds(), U.side.local.push, U.draft && JSON.stringify(U.draft), g.left]);
    if (key === U.mKey && !$('#run').classList.contains('hidden')) return;
    U.mKey = key; mShow();
  }
  function mHud() {
    const g = game(), pub = g.pub, M = g.mar, mm = pub.marshal;
    const taken = pub.jobs.reduce((a, j) => a + j.take, 0);
    $('#hud').innerHTML = `
      <div class="stat"><small>Your purse</small><b>${Watch.on ? '🔒' : money(U.side.funds())}</b></div>
      <div class="stat"><small>Your men (pool ${pub.pool})</small><b>${Watch.on ? '🔒' : menN(M.force) + (M.sharp ? ' + 🎯' : '') + ' / ' + pub.pool}</b></div>
      <div class="stat"><small>Their notoriety · reward</small><b>${pub.notor} · ${money(pub.reward)}</b></div>
      <div class="stat"><small>Heat</small><b>${pub.heat}</b><div class="bar heat"><i style="width:${pub.heat}%"></i></div></div>
      <div class="stat"><small>Jobs · day</small><b>${pub.jobsDone} · ${pub.day}</b></div>
      <div class="stat"><small>Taken (the papers)</small><b>${money(taken)}</b></div>
      <span class="grow"></span>
      <div class="marsh"><div class="pf">${Art.portrait(mm.look, { star: true, label: mm.name, bg: '#d9c3a0', bg2: '#8a6a4a' })}</div><span>You are ${esc(mm.name)}<br><small style="color:#d9b98a">vs ${esc(g.names.gang)}</small></span></div>
      <button class="btn small dark" id="menuBtn" aria-label="Menu">☰</button>`;
    $('#menuBtn').onclick = menu;
  }
  function mShow() {
    const g = game(), pub = g.pub; if (!pub) return;
    $('#title').classList.add('hidden'); $('#scene').classList.add('hidden'); $('#run').classList.remove('hidden');
    Snd.ambient(pub.result ? null : 'wind');
    mHud();
    const v = $('#view'), top = v.scrollTop, R = pub.round, M = g.mar;
    let h = '';
    if (pub.result) h = overHTML();
    else if (Watch.on) h = (R && R.stage !== 'done' ? watchRound(R, M.round && M.round.n === R.n) : '') + newsBlock() + mapHTML();
    else if (R && R.stage === 'placing' && !(M.round && M.round.n === R.n)) h = placeHTML();
    else h = (R && R.stage !== 'done' && M.round && M.round.n === R.n ? sealedHTML() : '') + soloBanner() + newsBlock() + mapHTML();
    v.innerHTML = `<div class="panel">${h}</div>`; v.scrollTop = top;
    bindM();
  }
  // watching: the round everybody can see, never where the men stand
  function watchRound(R, sealed) {
    const spotted = R.spotted || [];
    return `<div class="paper sheet vsSealed"><div class="row"><h2>${sealed ? '🔒' : '⭐'} ${esc(R.town)}: ${sealed ? 'orders sealed' : 'placing men'}</h2><span class="grow"></span><span class="pulseDot on"></span><small>${!sealed ? 'The gang waits' : R.rob != null ? 'They\'re riding in!' : 'They\'re scouting…'}</small></div>
      <div class="row">${R.targets.map((t, i) => `<div class="mini"><b>${C.JOBS[t.type].icon} ${esc(C.JOBS[t.type].name)}</b><small>${spotted.includes(i) ? 'A stranger was seen here' : `${money(C.JOBS[t.type].loot[0])}–${money(C.JOBS[t.type].loot[1])} usually`}</small></div>`).join('')}</div>
      <p class="muted" style="margin:6px 0 0">${sealed ? 'The gang\'s scouts can look at two of these three. Then they rob one, or ride on.' : 'The Marshal shares out the men over these three jobs before any scout looks. Guess right, and the gang rides into a trap.'}</p></div>`;
  }
  // solo: your turn on the map ends when you let them ride
  function soloBanner() {
    if (!(U.room && U.room.solo)) return '';
    const g = game(), pub = g.pub, ready = U.solo && U.solo.state === 'ready', sent = g.solo.rideOk >= pub.jumpN;
    const where = pub.phase === 'hideout' ? 'are lying low after the job' : pub.phase === 'town' ? 'are in town, spending' : pub.phase === 'plan' ? 'are looking over the jobs' : 'are somewhere on the trail';
    return `<div class="vsBanner paper"><span class="pulseDot ${ready ? 'on' : ''}"></span><div class="grow">${sent ? 'They\'re riding on…' : ready ? `<b>Your move.</b> Hire men, play a card, pick the trail to push your front along. Then end your day and they ride on.` : `Somewhere out there, they ${where}. You can hire and play cards now; they'll be ready to ride soon.`}</div><button class="btn go" id="mEndDay" ${sent ? 'disabled' : ''}>⏭ End my day: let them ride</button></div>`;
  }
  // ---- the newspaper and checks after a job ----
  function newsBlock() {
    const g = game(), pub = g.pub; if (!pub.news || pub.jobsDone <= U.newsSeen) return '';
    const j = pub.jobs[pub.jobs.length - 1], ver = (g.mar.verify || []).slice(-2);
    const faces = pub.faces.filter(f => f.status === 'free').slice(0, 4);
    return `<div class="row" style="align-items:flex-start;gap:18px"><div class="news grow"><div class="mast"><span>Vol. ${pub.jobsDone}</span><b>THE TERRITORY GAZETTE</b><span>Price 5¢</span></div>
      <h2>${esc(pub.news.headline)}</h2>
      <p>${j.take > 0 ? `Robbers made off with ${money(j.take)}` : 'The robbers got nothing'} at the ${esc(j.town)} ${esc((C.JOBS[j.type] || { name: 'job' }).name.toLowerCase())}.${j.alarm ? ' The alarm was raised.' : ' Nobody noticed until they were gone.'}${j.kills.guard + j.kills.law + j.kills.civ ? ` ${j.kills.guard + j.kills.law + j.kills.civ} dead.` : ''}${j.jailed ? ` ${j.jailed} of the gang ${j.jailed > 1 ? 'are' : 'is'} in your jail.` : ''}${j.lawDead.length ? ` You lost ${j.lawDead.length} ${j.lawDead.length > 1 ? 'men' : 'man'}.` : ''}</p>
      ${pub.news.lines.map(l => `<p>${esc(l)}</p>`).join('')}
      <div class="hires">${ver.length ? ver.map(x => `${x.ok ? '✓' : '✗'} The ${x.mode === 'heist' ? 'heist' : 'getaway'} was re-run on ${Watch.on ? 'the Marshal\'s' : 'your'} screen from its start and every order: ${x.ok ? 'it came out the same' : 'IT DID NOT MATCH'}.`).join(' ') : (Watch.on ? '' : 'Checking the job on your screen…')}</div>
      <div class="row" style="margin-top:8px">${(g.caps || []).length ? '<button class="btn small" id="mReplay">▶ Watch the job again (everything, from both sides)</button>' : ''}<span class="grow"></span><button class="btn small" id="mNewsOk">Put the paper down</button></div></div>
      <div class="poster"><div class="w">WANTED</div><div class="faces">${faces.map(o => `<div>${Art.portrait(o.look, { label: o.name, mask: true, bg: '#e3cc9c', bg2: '#b8935a' })}</div>`).join('')}</div><div>${esc(pub.gangName)}</div><div class="r">${money(pub.reward)}</div><small style="font-family:var(--body)">dead or alive</small></div></div>`;
  }
  // ---- the map, the notebook, hiring, the hand ----
  function mapHTML() {
    const g = game(), pub = g.pub, M = g.mar, L = U.side.local;
    const s = pub.sights, last = s[s.length - 1];
    const habits = Object.entries(pub.habits).sort((a, b) => b[1] - a[1]);
    const sightRows = s.slice().reverse().slice(0, 6).map(x => `<li><b>Day ${x.day}</b>: ${esc(pub.map.nodes[x.node].name)} <small>(${{ town: 'rode into town', ambush: 'your posse caught them', informer: 'an informer', rob: 'a robbery' }[x.why] || x.why})</small></li>`).join('');
    const ago = last ? pub.jumps - last.j : 0;
    const hireRow = k => { const H = k === 'sharp' ? V.sharp : V.hire[k], why = U.side.canHire(g, k), name = k === 'sharp' ? 'Sharpshooter' : C.NPCS[k].name;
      return `<div class="item"><b>${esc(name)} · ${money(H.cost)}</b><small>${esc(H.text)}${H.notor ? ` Needs notoriety ${H.notor}.` : ''}</small><div class="row"><small>${k === 'sharp' ? (M.sharp ? 'You have one.' : '') : `You have ${M.force[k] || 0}.`}</small><span class="grow"></span><button class="btn small" data-hire="${k}" ${why ? `disabled title="${esc(why)}"` : ''}>Hire</button></div>${why && !/You already/.test(why) ? `<small class="why">${esc(why)}</small>` : ''}</div>`; };
    const R = pub.round, rn = R ? R.n : 0, hand = U.side.hand(rn), mine = U.side.round(rn), played = mine ? mine.plays.length : 0;
    const cards = hand.map(id => { const K = V.cards[id], pubCard = K.kind === 'public';
      return `<div class="mcard ${pubCard ? '' : 'dim'}"><div class="mi">${K.icon}</div><div class="grow"><b>${esc(K.name)} · ${money(K.cost)}</b><small>${esc(K.text)}</small>${pubCard ? `<button class="btn small" data-play="${id}" ${played >= V.plays || U.side.funds() < K.cost ? 'disabled' : ''}>Play it now</button>` : '<small class="muted"><i>Played when you place your men (sealed: only their scouts can find it).</i></small>'}</div></div>`; }).join('');
    return `<div class="cols"><div class="paper mapbox"><div class="row" style="padding:4px 8px"><h2 style="font-size:24px;color:var(--leather)">Your map of the territory</h2><span class="grow"></span><small>${last ? `Last seen at <b>${esc(pub.map.nodes[last.node].name)}</b>, day ${last.day}${ago ? `, ${ago} ride${ago > 1 ? 's' : ''} ago` : ''}.` : 'Nobody has seen them yet.'}</small></div>
      <div id="mmap">${mapSVG(pub)}</div>
      <div class="row" style="padding:4px 8px"><small>🔎 where they were seen · dashed rings: where they could be by now · the red wash is your front. If it reaches the gang, your posse attacks.</small></div>
      ${Watch.on ? '<p class="muted" style="padding:0 8px">Their men, money and cards, and the trail they push the front along, stay hidden while you watch.</p></div>' : `<div class="row pushRow" style="padding:6px 8px"><b>Push your front hardest along:</b>${['north', 'middle', 'south', 'even'].map(b => `<button class="chip" data-push="${b}" aria-pressed="${L.push === b}">${{ north: '⬆ the north trail', middle: '➡ the middle', south: '⬇ the south trail', even: '≡ all evenly' }[b]}</button>`).join('')}<small>+${V.push} a day on that trail, −${V.pushOff} on the others. Sealed each ride: they only find out if it catches them.</small></div></div>`}
      <div class="paper sheet"><h2>Your notebook</h2>
        <p><b>Last seen:</b></p><ul class="notes">${sightRows || '<li>Nowhere yet.</li>'}</ul>
        <p><b>Their habits:</b> ${habits.length ? habits.map(([k, n]) => `${C.JOBS[k].name} ×${n}`).join(', ') : 'none yet'}.</p>
        <p><b>Blood on their hands:</b> ${pub.kills.guard} guards, ${pub.kills.law} lawmen, ${pub.kills.civ} townsfolk.</p>
        <p><b>Riders on the poster:</b> ${pub.faces.length ? pub.faces.map(f => `${esc(f.name)}${f.status !== 'free' ? ` (${f.status})` : ''}`).join(', ') : 'no faces yet'}. ${pub.riders} still riding.</p>
        ${pub.hunter ? `<p><b>The railroad's man:</b> ${esc(pub.hunter.name)} ${pub.hunter.alive ? 'rides with every posse' : '(dead)'}.</p>` : ''}
        ${Watch.on ? '' : `<p><b>Your men:</b> ${kinds(M.force)}${M.sharp ? ', and your sharpshooter' : ''}.</p>`}
        <p class="muted">They win by crossing into Mexico with ${money(pub.goal)}. You win if they're all dead or in jail, or reach the border short.</p></div></div>
      ${Watch.on ? '' : `<div class="cols"><div class="paper sheet"><h2>Hire men</h2><p class="muted" style="margin:0 0 8px">Your pool grows with their notoriety and heat (${pub.pool} men now). Men you hire stay until they're killed. Money comes in every time the gang rides into a town (${money(V.income(pub.notor, pub.heat))} at their notoriety now).</p><div class="shop">${['deputy', 'pink', 'hunter', 'cav', 'sharp'].map(hireRow).join('')}</div></div>
        <div class="paper sheet"><h2>Your hand</h2><p class="muted" style="margin:0 0 8px">${V.hand} cards a round, ${V.plays} plays at most (${played} played this round).</p>${cards || '<small>No cards yet: a new hand comes with every town they ride into.</small>'}</div></div>`}`;
  }
  // the territory as the Marshal knows it: all of it, but not where the gang is
  function mapSVG(pub) {
    const M = pub.map, W = 1300, H = 420, cx = c => 70 + c * (W - 140) / (M.cols - 1), cy = r => 70 + r * (H - 140) / 2;
    const s = pub.sights, last = s[s.length - 1];
    let maybe = new Set();
    if (last) { let cur = new Set([last.node]); for (let k = 0; k < pub.jumps - last.j; k++) { const nx = new Set(); for (const [a, b] of M.edges) if (cur.has(a)) nx.add(b); cur = nx; } if (pub.jumps - last.j > 0) maybe = cur; }
    const bandFront = b => Math.max(0, cx(Math.max(0, pub.front + (U.side.local.push === 'even' ? 0 : U.side.local.push === b ? V.push : -V.pushOff))));
    let out = `<svg viewBox="0 0 ${W} ${H}" class="mapsvg" role="img" aria-label="Your map of the territory">
      <defs><pattern id="mgrain" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#e8d2a6"/><circle cx="7" cy="9" r="1.3" fill="#c8a874"/><circle cx="27" cy="31" r="1" fill="#c8a874"/></pattern>
      <linearGradient id="mfront" x1="0" x2="1"><stop offset="0" stop-color="#7a2a1a" stop-opacity=".55"/><stop offset=".85" stop-color="#9a3a20" stop-opacity=".35"/><stop offset="1" stop-color="#c25a2a" stop-opacity="0"/></linearGradient></defs>
      <rect width="${W}" height="${H}" rx="18" fill="url(#mgrain)"/>
      <text x="${W - 60}" y="${H - 20}" font-size="16" fill="#8a5a2a" text-anchor="end" font-family="Rye, serif">MEXICO ▶</text><text x="20" y="${H - 20}" font-size="14" fill="#8a5a2a" font-family="Rye, serif">◀ Missouri</text>`;
    const bands = [['north', 0, H * 0.36], ['middle', H * 0.36, H * 0.64], ['south', H * 0.64, H]];
    if (pub.front > -1) for (const [b, y0, y1] of bands) { const fx = bandFront(b); out += `<rect x="0" y="${y0}" width="${fx}" height="${y1 - y0}" fill="url(#mfront)"/><path d="M${fx} ${y0} L${fx} ${y1}" stroke="#7a2a1a" stroke-width="3" stroke-dasharray="8 8" opacity=".75"/>`; }
    for (const [a, b] of M.edges) { const A = M.nodes[a], B = M.nodes[b]; out += `<path d="M${cx(A.col)} ${cy(A.row)} C ${cx(A.col) + 40} ${cy(A.row)}, ${cx(B.col) - 40} ${cy(B.row)}, ${cx(B.col)} ${cy(B.row)}" stroke="#8a6a44" stroke-width="2.5" stroke-dasharray="6 6" fill="none"/>`; }
    for (const n of M.nodes) {
      const N = C.NODES[n.type], x = cx(n.col), y = cy(n.row), job = !!N.jobs, seen = s.filter(z => z.node === n.id), isLast = last && last.node === n.id;
      out += `<g transform="translate(${x},${y})">${maybe.has(n.id) ? '<circle r="33" fill="rgba(200,48,30,.12)" stroke="#a0281a" stroke-width="2.5" stroke-dasharray="5 5" class="pulse"/>' : ''}${isLast ? '<circle r="36" fill="none" stroke="#a0281a" stroke-width="4"/>' : ''}
        <circle r="${job ? 24 : 19}" fill="${seen.length ? '#e9c9a0' : job ? '#f6e2b8' : '#efe0c0'}" stroke="#6b4a2e" stroke-width="2"/><text y="7" text-anchor="middle" font-size="${job ? 22 : 18}">${N.icon}</text>
        <text y="${job ? 44 : 38}" text-anchor="middle" font-size="13" fill="#3a2416" font-weight="700">${esc(n.name)}</text>
        ${seen.length ? `<text x="16" y="-16" font-size="15">🔎</text><text x="30" y="-20" font-size="12" fill="#7a2a1a" font-weight="700">d${seen[seen.length - 1].day}</text>` : ''}</g>`;
    }
    return out + '</svg>';
  }
  // ---- placing his men: three targets, inside or riding in, a sealed card ----
  function draftFor(R) {
    if (U.draft && U.draft.n === R.n) return U.draft;
    U.draft = { n: R.n, t: R.targets.map(() => ({ in: {}, out: {}, card: null })), deputize: false };
    return U.draft;
  }
  function avail(D) { const f = Object.assign({}, game().mar.force); if (D.deputize) f.deputy = (f.deputy || 0) + 2; for (const t of D.t) for (const k in f) f[k] -= (t.in[k] || 0) + (t.out[k] || 0); return f; }
  function placeHTML() {
    const g = game(), pub = g.pub, R = pub.round, D = draftFor(R), M = g.mar, left = avail(D), hand = U.side.hand(R.n);
    const tCards = hand.filter(id => V.cards[id].kind === 'target'), mine = U.side.round(R.n), playsLeft = V.plays - (mine ? mine.plays.length : 0) - D.t.filter(t => t.card).length - (D.deputize ? 1 : 0);
    const ks = ['deputy', 'pink', 'hunter', 'cav'].filter(k => (M.force[k] || 0) + (k === 'deputy' && D.deputize ? 2 : 0) > 0);
    const step = (i, side, k) => { const n = D.t[i][side][k] || 0; return `<span class="stp"><button class="btn small dark" data-st="${i}:${side}:${k}:-1" ${n ? '' : 'disabled'} aria-label="One fewer">−</button><b>${n}</b><button class="btn small dark" data-st="${i}:${side}:${k}:1" ${left[k] > 0 ? '' : 'disabled'} aria-label="One more">+</button></span>`; };
    const cards = R.targets.map((t, i) => { const J = C.JOBS[t.type], Z = C.SIZES[t.size], T = D.t[i];
      const okCards = tCards.filter(id => !V.cards[id].jobs || V.cards[id].jobs.includes(t.type));
      const nIn = Object.values(T.in).reduce((a, b) => a + b, 0), nOut = Object.values(T.out).reduce((a, b) => a + b, 0);
      return `<div class="paper tgt"><div class="row"><span class="ic">${J.icon}</span><div><h3>${esc(J.name)}</h3><small>${esc(R.town)} · ${esc(C.MAPS[t.map].name)}</small></div></div>
        <div class="row"><span class="tag size ${t.size}">${esc(Z.name)}</span><span class="tag">${J.crew[0]}–${J.crew[1]} riders</span><span class="tag">${money(J.loot[0])}–${money(J.loot[1])} usually</span></div>
        <small>${esc(J.blurb)}</small>
        <table class="place"><tr><th></th><th>Inside<br><small>posted guards</small></th><th>Riding in<br><small>waves after the alarm</small></th></tr>
        ${ks.map(k => `<tr><td>${esc(C.NPCS[k].name)}</td><td>${step(i, 'in', k)}</td><td>${step(i, 'out', k)}</td></tr>`).join('') || '<tr><td colspan="3"><small>No men to place.</small></td></tr>'}</table>
        <div class="row"><small>${nIn} inside, ${nOut} riding in</small><span class="grow"></span>${okCards.length || T.card ? `<select data-card="${i}" aria-label="A sealed card for this job"><option value="">no card</option>${okCards.concat(T.card && !okCards.includes(T.card) ? [T.card] : []).map(id => `<option value="${id}" ${T.card === id ? 'selected' : ''} ${T.card !== id && (playsLeft < 1 || D.t.some(x => x.card === id)) ? 'disabled' : ''}>${V.cards[id].icon} ${esc(V.cards[id].name)} (${money(V.cards[id].cost)})</option>`).join('')}</select>` : ''}</div>
        ${T.card ? `<div class="catch bad"><b>${V.cards[T.card].icon} ${esc(V.cards[T.card].name)}</b><small>${esc(V.cards[T.card].text)}</small></div>` : ''}</div>`; }).join('');
    const reserve = kinds(left);
    const cost = D.t.reduce((a, t) => a + (t.card ? V.cards[t.card].cost : 0), 0) + (D.deputize ? V.cards.deputize.cost : 0);
    return `<div class="paper sheet"><div class="row"><h2>They've ridden into ${esc(R.town)}</h2><span class="grow"></span><span class="tag">round ${R.n}</span></div>
      <p style="margin:6px 0">Three jobs here. Place your men <b>before their scouts look</b>: their scouts can look at two of the three. Men <b>inside</b> stand guard; men <b>riding in</b> come in waves after the alarm (you pick the door). Whoever you keep back rides with the posse in the getaway.</p>
      <div class="row"><small>The gang's habits: ${Object.entries(pub.habits).map(([k, n]) => `${C.JOBS[k].name} ×${n}`).join(', ') || 'none yet'}.</small><span class="grow"></span><button class="btn small" id="mAuto">Let my deputy decide</button></div></div>
      <div class="targets">${cards}</div>
      <div class="paper sheet"><div class="row"><div class="grow"><b>Kept back (rides with the posse):</b> ${esc(reserve)}${M.sharp ? '; your sharpshooter waits for a getaway' : ''}.</div>
        ${hand.includes('deputize') || D.deputize ? `<label class="chip" style="padding:6px 12px"><input type="checkbox" id="mDep" ${D.deputize ? 'checked' : ''} ${!D.deputize && playsLeft < 1 ? 'disabled' : ''}> ${V.cards.deputize.icon} Deputize townsfolk: +2 deputies this round (${money(V.cards.deputize.cost)})</label>` : ''}</div>
        <div class="row" style="margin-top:10px"><small>Cards: ${money(cost)} of your ${money(U.side.funds())}. Sealing locks your orders in: you can't change them once a scout has looked.</small><span class="grow"></span><button class="btn go" id="mSeal" ${cost > U.side.funds() ? 'disabled' : ''}>🔒 Seal my orders</button></div></div>`;
  }
  function sealedHTML() {
    const g = game(), R = g.pub.round, mine = U.side.round(R.n), place = mine && mine.place;
    const spotted = (R.spotted || []).map(i => C.JOBS[R.targets[i].type].name.toLowerCase());
    return `<div class="paper sheet vsSealed"><div class="row"><h2>🔒 Orders sealed in ${esc(R.town)}</h2><span class="grow"></span><span class="pulseDot on"></span><small>${R.rob != null ? 'They\'re riding in!' : 'They\'re scouting…'}</small></div>
      <div class="row">${place ? R.targets.map((t, i) => `<div class="mini"><b>${C.JOBS[t.type].icon} ${esc(C.JOBS[t.type].name)}</b><small>${place[i].men.filter(m => m.inside).length} inside · ${place[i].men.filter(m => !m.inside).length} riding in${place[i].card ? ' · ' + V.cards[place[i].card].icon : ''}</small></div>`).join('') : ''}</div>
      <p class="muted" style="margin:6px 0 0">You won't see where their scouts look (your screen answers them without knowing which job they took). You'll hear if one is spotted.${spotted.length ? `</p><p class="warn">A stranger was seen looking over the ${spotted.join(' and the ')}. You've wired a man there.` : ''}</p></div>`;
  }
  function overHTML() {
    const g = game(), pub = g.pub, r = pub.result;
    const youWin = !r.won;
    const t = youWin ? (r.why === 'wiped' ? 'You got them all' : 'Broke at the border') : 'They got away';
    const sub = r.won ? `${esc(pub.gangName)} crossed into Mexico with ${money(r.cash)}. Nobody ever caught them.` : r.why === 'broke' ? `They crossed with ${money(r.cash)}, short of the ${money(pub.goal)} they needed. You win.` : `Every one of ${esc(pub.gangName)} is dead or in your jail. You win.`;
    const ver = Object.values(U.side.local.verified || {}), bad = ver.filter(v => !v.ok).length;
    return `<div class="paper sheet"><h1 class="endTitle">${t}</h1><p style="text-align:center;font-size:19px">${sub}</p>
      <div class="row" style="justify-content:center"><span class="tag">${pub.jobsDone} jobs</span><span class="tag">notoriety ${pub.notor}</span><span class="tag">${pub.kills.law} lawmen killed</span>${Watch.on ? '' : `<span class="tag">${ver.length} scenes re-run on your screen: ${bad ? bad + ' did not match' : 'all matched ✓'}</span>`}${pub.fair.length ? `<span class="tag red">${pub.fair.length} seal problems</span>` : '<span class="tag green">every seal checked ✓</span>'}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn go" id="mBack">Back to the title</button></div></div>` + huntedHTML() + mapHTML();
  }
  // the end: who you were hunting, everything that was hidden (their personality in solo, the whole crew)
  function huntedHTML() {
    const g = game(), pub = g.pub, R = pub.reveal; if (!R) return '';
    const X = C.OUTLAWS[R.char || g.char || 'nobodies'], P = R.persona && C.PERSONAS[R.persona];
    const crew = R.crew.map(o => `<div class="oc ${o.status !== 'ok' ? 'gone' : ''}"><div class="pf">${Art.portrait(o.look, { role: o.role, label: o.name, mood: o.status === 'ok' ? 'grin' : 'hurt' })}</div><div><div class="nm">${esc(o.nick ? o.name + ' "' + o.nick + '"' : o.name)}</div><small>${C.ROLES[o.role].icon} ${esc(C.ROLES[o.role].name)} · level ${o.level}${o.founder ? ' · rode from the start' : ''}<br>${o.jobs} jobs · ${o.kills} of your men · <b>${{ ok: 'got away', dead: 'dead', jailed: 'in your jail', retired: 'retired with a share', left: 'walked out' }[o.status] || o.status}</b></small></div></div>`).join('');
    return `<div class="paper sheet"><h2>Who you hunted</h2><p style="margin:0"><b>${esc(X.name)}</b>${X.riders ? ' (' + esc(X.leader) + ')' : ''}: they finished with ${money(R.cash)} in the stash, ${money(R.taken)} taken in all.</p>
      ${P ? `<div class="persona"><span class="pi">${P.icon}</span><div><small>Their way of riding (hidden until now)</small><h3 style="font-size:24px">${esc(P.name)}</h3><p style="margin:2px 0 0">${esc(P.text)}</p></div></div>` : ''}
      <div class="hunted">${crew}</div></div>`;
  }
  function bindM() {
    const g = game();
    const ed = fn => U.room.edit(d => { if (!d.game || d.game.gid !== U.gid || d.paused) return false; return fn(d.game); });
    document.querySelectorAll('[data-hire]').forEach(b => b.onclick = async () => { const k = b.dataset.hire; let fn; try { fn = U.side.hire(game(), k); } catch (e) { return toast(e.message); } if (await ed(fn)) { U.side.paid(k); Snd.cash(); toast(`Hired: ${k === 'sharp' ? 'a sharpshooter' : 'a ' + C.NPCS[k].name.toLowerCase()}.`); U.mKey = ''; mShow(); } });
    document.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { let fn; try { fn = U.side.playPublic(game(), b.dataset.play); } catch (e) { return toast(e.message); } Snd.whistle(); ed(fn); toast(`You play ${V.cards[b.dataset.play].name}.`); U.mKey = ''; mShow(); });
    document.querySelectorAll('[data-push]').forEach(b => b.onclick = () => { U.side.setPush(b.dataset.push); const fn = U.side.resealPush(game()); if (fn) ed(fn); else toast('They\'re already riding: your new trail counts from their next ride.'); Snd.click(); U.mKey = ''; mShow(); });
    const R = g.pub.round;
    document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const [i, side, k, dn] = b.dataset.st.split(':'); const D = draftFor(R); const cur = D.t[+i][side][k] || 0; if (+dn > 0 && !(avail(D)[k] > 0)) return; D.t[+i][side][k] = Math.max(0, cur + +dn); Snd.click(); U.mKey = ''; mShow(); });
    document.querySelectorAll('[data-card]').forEach(s => s.onchange = () => { draftFor(R).t[+s.dataset.card].card = s.value || null; U.mKey = ''; mShow(); });
    const dep = $('#mDep'); if (dep) dep.onchange = () => { const D = draftFor(R); D.deputize = dep.checked; if (!dep.checked) { // take back the two extra deputies if they were placed
      let extra = 2; for (const t of D.t) for (const side of ['in', 'out']) while (extra > 0 && avail(D).deputy < 0 && t[side].deputy > 0) { t[side].deputy--; extra--; } } U.mKey = ''; mShow(); };
    const auto = $('#mAuto'); if (auto) auto.onclick = () => { const p = VS.botPlace(game(), U.side), D = draftFor(R); D.deputize = p.some(x => x.deputize); p.forEach((x, i) => { D.t[i] = { in: {}, out: {}, card: x.card }; for (const m of x.men) { const s = m.inside ? 'in' : 'out'; D.t[i][s][m.k] = (D.t[i][s][m.k] || 0) + 1; } }); Snd.click(); U.mKey = ''; mShow(); };
    const sb = $('#mSeal'); if (sb) sb.onclick = () => sealNow();
    const nk = $('#mNewsOk'); if (nk) nk.onclick = () => { U.newsSeen = game().pub.jobsDone; if (!Watch.on) store.set('ot:vs:newsSeen', U.newsSeen); U.mKey = ''; mShow(); };
    const rp = $('#mReplay'); if (rp) rp.onclick = () => startReplay();
    const bk = $('#mBack'); if (bk) bk.onclick = () => leave(false);
    const ed2 = $('#mEndDay'); if (ed2) ed2.onclick = () => { endDay(); toast('They ride on.'); };
  }
  function sealNow() {
    const g = game(), R = g.pub.round, D = draftFor(R);
    const place = D.t.map((t, i) => { const men = []; for (const side of ['in', 'out']) for (const k in t[side]) for (let j = 0; j < t[side][k]; j++) men.push({ k, inside: side === 'in' }); return { men, card: t.card, deputize: i === 0 && D.deputize ? true : undefined }; });
    let fn; try { fn = U.side.sealRound(g, place); } catch (e) { return toast(e.message); }
    Snd.lock && Snd.lock(); U.room.edit(d => { if (!d.game || d.game.gid !== U.gid) return false; return fn(d.game); }); toast('Sealed. Your men are in place.'); U.mKey = ''; U.draft = null;
  }

  // ---------- the live view of a heist or getaway ----------
  let fsc = null, fst = null;
  const frameMs = () => (U.room && U.room.solo ? 70 : 500); // solo frames come every 60 ms, online twice a second
  function takeFrame(lv) {
    if (!fsc || fsc.sid !== lv.sid) { const tk = $('#mTicker'); if (tk) tk.innerHTML = ''; U.lastLog = null; fsc = { sid: lv.sid, mode: lv.mode, kind: lv.kind, name: lv.name, w: lv.w, h: lv.h, tiles: lv.tiles, units: [], loot: [], drops: [], bombs: [], fx: [], iron: lv.iron, alarm: lv.alarm, combat: lv.combat }; fst = { phase: lv.mode, crew: [], scene: fsc, marshal: game().pub.marshal }; U.mSel = null; U.armed = null; U.lastFrame = null; }
    const prev = new Map(fsc.units.map(u => [u.id, u])), now = performance.now();
    const a = U.lastFrame ? Math.min(1, (now - U.frameAt) / frameMs()) : 1;
    fsc.units = lv.units.map(o => { const p = prev.get(o.id); const px = p ? p.px + (p.x - p.px) * a : o.x, py = p ? p.py + (p.y - p.py) * a : o.y;
      return Object.assign({}, o, { px, py, path: o.mv ? [[o.x, o.y]] : null, active: o.side === 'gang' ? true : !!o.active, st: o.st || (o.side === 'gang' ? 'ok' : 'calm'), busy: null, aware: !!o.aware }); });
    Object.assign(fsc, { smokes: lv.smokes || [], tiles: lv.tiles, loot: lv.loot, iron: lv.iron, alarm: lv.alarm, combat: lv.combat, susp: lv.susp, t: lv.t });
    fsc.fx = lv.fx; U.lastFrame = lv; U.frameAt = now;
    if (!$('#mscene').classList.contains('hidden')) mTop();
  }
  function showScene() {
    $('#run').classList.add('hidden'); $('#scene').classList.add('hidden'); $('#mscene').classList.remove('hidden');
    if (!U.mR) { U.mR = Rn.Scene($('#mcv'), { onFx: mFx, label: true, badges: 'law', insets: () => ({ top: $('#mTop').offsetHeight || 0, bottom: $('#mBottom').offsetHeight || 0 }) }); bindMScene(); }
    U.mR.resize(); if (fst) U.mR.setState(fst);
    mTop(); mBottom(); startM();
  }
  function startM() { if (U.raf) return; let last = performance.now(); const loop = now => { U.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; mLoop(dt); }; U.raf = requestAnimationFrame(loop); }
  function stopM() { if (U.raf) cancelAnimationFrame(U.raf); U.raf = 0; }
  function mLoop(dt) {
    if (U.replay) return replayLoop(dt);
    if (!fsc) return;
    const a = Math.min(1, (performance.now() - U.frameAt) / frameMs());
    // the getaway camera: between the gang (when your men can see them) and the front of your posse
    if (U.mR.cam.user <= 0 && fsc.mode === 'chase') { const at = u => u.px + (u.x - u.px) * a, law = fsc.units.filter(u => u.side === 'law' && u.active && !u.fixed), gang = fsc.units.filter(u => u.side === 'gang');
      const gx = gang.length ? gang.reduce((p, u) => p + at(u), 0) / gang.length : null, lx = law.length ? Math.max(...law.map(at)) : null;
      const x = gx != null && lx != null ? (gx + lx) / 2 + 1 : gx != null ? gx + 2 : lx != null ? lx + 6 : null;
      if (x != null) { const half = U.mR.cam.z ? (window.innerWidth / 2) / U.mR.cam.z : 0, tx = Math.max(half, Math.min(fsc.w * TS - half, x * TS)); U.mR.cam.x += (tx - U.mR.cam.x) * Math.min(1, dt * 3); } }
    U.mR.sel = new Set(U.mSel ? [U.mSel] : []); U.mR.frame(a, dt); overlayDraw(a);
  }
  function overlayDraw(a) {
    const cv = $('#mcv'), ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), R = U.mR, lv = U.lastFrame; if (!lv) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sp = (x, y) => R.toScreen(x * TS, y * TS);
    if (lv.mode === 'heist') for (const [i, e] of lv.ents.entries()) { const [x, y] = sp(e[0] + 0.5, e[1] + 0.5); const on = U.armed === 'wave'; ctx.fillStyle = on ? 'rgba(255,210,90,.95)' : 'rgba(255,210,90,.55)'; ctx.beginPath(); ctx.arc(x, y, on ? 16 : 11, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1a10'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⭐', x, y + 5); if (on) { ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 13px sans-serif'; ctx.fillText(e[2], x, y - 20); } void i; }
    if (U.mSel) { const u = fsc.units.find(x => x.id === U.mSel); if (u) { const [x, y] = sp(u.px + (u.x - u.px) * a, u.py + (u.y - u.py) * a); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(x, y + 4, 22 * R.cam.z + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]); } else U.mSel = null; }
    if (lv.mode === 'chase' && (U.armed === 'road' || U.armed === 'rifle')) { const [x0] = sp(lv.lead + V.roadAhead, 0), [x1] = sp(lv.w - 3, 0); ctx.fillStyle = 'rgba(255,210,90,.14)'; ctx.fillRect(x0, 0, Math.max(0, x1 - x0), cv.height); ctx.strokeStyle = 'rgba(255,210,90,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, cv.height); ctx.stroke(); }
    if (lv.mode === 'chase' && !fsc.units.some(u => u.side === 'gang')) { ctx.fillStyle = 'rgba(30,18,10,.7)'; ctx.fillRect(cv.clientWidth / 2 - 150, cv.clientHeight / 2 - 18, 300, 30); ctx.fillStyle = '#ffe0c0'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Dust on the trail ahead: they\'re out of sight', cv.clientWidth / 2, cv.clientHeight / 2 + 2); }
  }
  function mFx(f) {
    switch (f.k) {
      case 'shot': Snd.shot(false); if (f.hit) setTimeout(Snd.hit, 60); break;
      case 'boom': Snd.boom(); break; case 'alarm': Snd.bell(); break; case 'wave': Snd.hooves(6); break; case 'road': Snd.kick(); break;
      case 'say': mTick(f.text); break;
      case 'card': mTick(`The gang plays a trick: ${f.name}.`); break; // the Marshal sees a played card's effect, never their hand
      case 'cash': mTick(`The gang cashes in a poker hand: ${f.desc}!`); Snd.bell(); break;
    }
  }
  function mTick(text) { const t = $('#mTicker'); const d = document.createElement('div'); d.textContent = text; t.appendChild(d); while (t.children.length > 6) t.removeChild(t.firstChild); setTimeout(() => d.remove(), 9000); }
  function mTop() {
    const lv = U.lastFrame; if (!lv) return;
    const secs = Math.floor(lv.t / 20), clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const tok = Watch.on ? '' : `<div class="meter"><small>Your orders (one every ${V.tokens.every} s)</small><b class="tok">${Array.from({ length: V.tokens.max }, (_, i) => i < lv.tok ? '●' : '○').join(' ')}</b></div>`;
    let mid;
    if (lv.mode === 'heist') { const wave = lv.alarm ? Math.max(0, Math.ceil((lv.nextWave - lv.t) / 20)) : null;
      mid = lv.alarm ? `<span class="alarmTag">ALARM</span><div class="meter"><small>Next wave in · waves left</small><b>${wave > 900 ? '—' : wave + ' s'} · ${lv.waveLeft}</b></div>` : `<div class="meter"><small>How uneasy your men are</small><div class="bar"><i style="width:${lv.susp}%"></i></div></div>`; }
    else mid = `<div class="meter"><small>Posse · coming</small><b>${lv.units.filter(u => u.side === 'law' && u.active && u.st === 'alert').length} riding · ${lv.queued} more</b></div><div class="meter"><small>Orders to the posse</small><b>${esc(lv.posse)}</b></div>`;
    const solo = U.room && U.room.solo;
    const topHtml = `${solo ? `<button class="sbtn" id="mpBtn" aria-label="${U.solo.paused ? 'Resume' : 'Pause'}" title="Space">${U.solo.paused ? '▶' : '⏸'}</button>` : ''}<h3>⭐ ${esc(lv.name)}</h3><small style="color:#d9b98a">${clock}${lv.paused && !solo ? ' · the gang has paused' + (lv.pauseLeft != null ? ` (${lv.pauseLeft} s of pause left)` : '') : ''}</small>${mid}${tok}<span class="grow" style="flex:1"></span><button class="sbtn" id="mfBtn" aria-label="Snap the camera back">🎯</button><button class="sbtn" id="mmBtn" aria-label="Menu">☰</button>`;
    if (topHtml !== U.topHtml || !$('#mfBtn')) { U.topHtml = topHtml; $('#mTop').innerHTML = topHtml; } // only when it changed, so the buttons stay put
    $('#mfBtn').onclick = () => U.mR.fit(true); $('#mmBtn').onclick = menu; const mp = $('#mpBtn'); if (mp) mp.onclick = () => { soloPause(); mTop(); };
    const pb = $('#mPaused'); pb.classList.toggle('hidden', !lv.paused); pb.textContent = solo ? 'Paused: give your orders, Space to go' : Watch.on ? 'The gang has paused' : 'The gang has paused: your orders still go in';
    const log = (lv.mlog || []).slice(-1)[0]; if (log && log.t !== U.lastLog) { U.lastLog = log.t; mTick('⭐ ' + log.text); }
    mBottom();
  }
  function mBottom() {
    const lv = U.lastFrame; if (!lv) return;
    const b = (id, label, cls, dis) => `<button class="btn ${cls || 'dark'} ${U.armed === id ? 'armed' : ''}" data-m="${id}" ${dis ? 'disabled' : ''}>${label}</button>`;
    const sel = U.mSel && fsc && fsc.units.find(u => u.id === U.mSel);
    let h = '', hint = '';
    if (Watch.on) { $('#mActs').innerHTML = ''; $('#mHint').textContent = 'You see what the Marshal\'s men see. The gang can see more.'; return; }
    if (lv.mode === 'heist') {
      h += `<span class="lbl">Next wave goes for:</span>${['fight', 'horses', 'vault'].map(a => `<button class="chip ${U.aim === a ? 'on' : ''}" data-aim="${a}" aria-pressed="${U.aim === a}">${{ fight: '🔫 the gang', horses: '🐎 their horses', vault: '💰 the money' }[a]}</button>`).join('')}`;
      h += b('wave', '⭐ Send it by a door…', 'go', lv.tok < 1 || !lv.alarm || !lv.waveLeft);
      if (sel) h += `<span class="lbl">${esc(sel.name)}:</span>` + b('hold', '✋ Hold', '', lv.tok < 1) + b('advance', '⏩ Move in', '', lv.tok < 1 || sel.st !== 'alert') + b('look', '👁 Look over there…', '', lv.tok < 1 || sel.st === 'alert');
      hint = U.armed === 'wave' ? 'Tap a ⭐ door: the next wave comes in there.' : U.armed === 'look' ? 'Tap the floor where he should look.' : sel ? '' : lv.alarm ? 'Pick the door for the next wave, or tap one of your men to give him an order.' : 'You see what your men see. Tap one of your men to send him to look somewhere.';
    } else {
      h += b('road', '🪵 Roadblock ahead…', 'go', lv.tok < 1) + b('rifle', `🎯 Sharpshooter on the ridge…${lv.sharp ? '' : ' (none)'}`, '', lv.tok < 1 || !lv.sharp);
      h += `<span class="lbl">Posse:</span>${['close', 'split', 'steady'].map(m => `<button class="chip ${lv.posse === m ? 'on' : ''}" data-posse="${m}" aria-pressed="${lv.posse === m}">${{ close: '🏇 ride hard', split: '↕ split and flank', steady: '➡ steady' }[m]}</button>`).join('')}`;
      hint = U.armed === 'road' ? `Tap the trail at least ${V.roadAhead} squares ahead of their lead rider (the gold zone).` : U.armed === 'rifle' ? 'Tap the ridge ahead (the gold zone): top or bottom.' : 'Block the trail ahead of them, post your sharpshooter, or tell the posse how to ride.';
    }
    $('#mActs').innerHTML = h; $('#mHint').textContent = hint;
    $('#mActs').querySelectorAll('[data-m]').forEach(x => x.onclick = () => mButton(x.dataset.m));
    $('#mActs').querySelectorAll('[data-aim]').forEach(x => x.onclick = () => { U.aim = x.dataset.aim; Snd.click(); mBottom(); });
    $('#mActs').querySelectorAll('[data-posse]').forEach(x => x.onclick = () => { Snd.click(); sendOrder({ t: 'm_posse', mode: x.dataset.posse }); });
  }
  function mButton(id) {
    Snd.click();
    if (id === 'hold' || id === 'advance') { sendOrder({ t: 'm_unit', id: U.mSel, cmd: id }); return; }
    U.armed = U.armed === id ? null : id; mBottom();
  }
  function sendOrder(o) {
    const lv = U.lastFrame; if (!lv) return;
    if (o.t !== 'm_posse' && lv.tok < 1) return toast(`No orders left: you get one every ${V.tokens.every} s.`);
    const fn = U.side.order(game(), o);
    U.room.edit(d => { if (!d.game || d.paused || !d.game.live || d.game.live.sid !== lv.sid) return false; fn(d.game); }).then(okd => { if (okd) { Snd.whistle(); toast('Order sent.'); } else toast('That order didn\'t go through.'); });
    U.armed = null; mBottom();
  }
  function bindMScene() {
    const cv = $('#mcv'); let down = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.moved && Math.hypot(dx, dy) > 8) down.moved = true; if (down.moved) { U.mR.pan(dx - (down.lx || 0), dy - (down.ly || 0)); down.lx = dx; down.ly = dy; } });
    cv.addEventListener('pointerup', e => { const d = down; down = null; if (!d || d.moved || U.replay) return; const r = cv.getBoundingClientRect(); const [wx, wy] = U.mR.toWorld(e.clientX - r.left, e.clientY - r.top); mClick(wx, wy); });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); U.mR.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    window.addEventListener('resize', () => { if (U.mR && !$('#mscene').classList.contains('hidden')) { U.mR.resize(); U.mR.fit(); } });
    // keys: 1-9 pick your men (the numbers on their badges), Space pauses (solo), Esc cancels
    window.addEventListener('keydown', e => {
      if ($('#mscene').classList.contains('hidden') || document.querySelector('.overlay') || e.target.tagName === 'INPUT' || !U.lastFrame || U.replay) return;
      const dig = /^Digit([1-9])$/.exec(e.code || '');
      if (dig) { const men = fsc ? fsc.units.filter(u => u.side === 'law' && u.active && !u.fixed && !['out', 'dead', 'gone'].includes(u.st)) : []; const u = men[+dig[1] - 1]; if (u) { U.mSel = u.id; Snd.select(); mBottom(); } e.preventDefault(); return; }
      if (e.key === ' ' && U.room && U.room.solo) { e.preventDefault(); soloPause(); mTop(); return; }
      if (e.key === 'Escape') { U.armed = null; U.mSel = null; mBottom(); }
    });
  }
  function mClick(wx, wy) {
    const lv = U.lastFrame; if (!lv || Watch.on) return;
    if (U.armed === 'wave') { const e = lv.ents.map((e, i) => [Math.hypot(e[0] + 0.5 - wx, e[1] + 0.5 - wy), i]).sort((a, b) => a[0] - b[0])[0]; if (!e || e[0] > 2.5) return toast('Tap one of the ⭐ doors.'); return sendOrder({ t: 'm_wave', ent: e[1], aim: U.aim }); }
    if (U.armed === 'look') return sendOrder({ t: 'm_unit', id: U.mSel, cmd: 'look', x: Math.floor(wx), y: Math.floor(wy) });
    if (U.armed === 'road' || U.armed === 'rifle') { if (wx < lv.lead + V.roadAhead) return toast(`Farther ahead: at least ${V.roadAhead} squares past their lead rider.`); return sendOrder({ t: U.armed === 'road' ? 'm_road' : 'm_rifle', x: Math.floor(wx), y: Math.floor(wy) }); }
    const hit = U.mR.unitAt(wx, wy);
    if (hit && hit.side === 'law' && hit.active && !['out', 'dead'].includes(hit.st) && !hit.fixed) { U.mSel = hit.id; Snd.select(); mBottom(); return; }
    U.mSel = null; mBottom();
  }
  // ---------- the replay: the whole job again, everything shown (nothing in it is secret any more) ----------
  function startReplay() {
    const caps = (game().caps || []).slice(); if (!caps.length) return;
    U.replay = { caps, k: 0, acc: 0, st: null };
    nextReplay(); showScene();
    $('#mActs').innerHTML = '<button class="btn go" id="rpEnd">Close the replay</button><button class="btn dark" id="rpFast">Speed ×2</button>'; $('#mHint').textContent = 'The job as it really happened, from both sides.';
    $('#rpEnd').onclick = endReplay; $('#rpFast').onclick = () => { U.replay.fast = !U.replay.fast; $('#rpFast').textContent = U.replay.fast ? 'Speed ×4' : 'Speed ×2'; };
  }
  function nextReplay() { const R = U.replay, c = R.caps[R.k]; if (!c) return endReplay(); R.st = JSON.parse(JSON.stringify(c.cap)); R.st.scene.orders = []; R.orders = c.orders; R.i = 0; R.end = c.t; U.mR || showScene(); U.mR.setState(R.st); }
  function replayLoop(dt) {
    const R = U.replay, st = R.st, sc = st && st.scene; if (!sc) return;
    R.acc += dt * (R.fast ? 4 : 2);
    while (R.acc >= Sc.DT) { R.acc -= Sc.DT; while (R.i < R.orders.length && R.orders[R.i].t === sc.t) { Sc.order(st, R.orders[R.i].o); R.i++; } if (sc.over || sc.t >= R.end + 2) { R.k++; nextReplay(); return; } Sc.tick(st, sc); }
    U.mR.frame(Math.min(1, R.acc / Sc.DT), dt);
    $('#mTop').innerHTML = `<h3>▶ Replay: ${esc(sc.name)}</h3><small style="color:#d9b98a">${Math.floor(sc.t / 20)} s</small><span class="grow" style="flex:1"></span>`;
  }
  function endReplay() { U.replay = null; fsc = null; U.lastFrame = null; stopM(); $('#mscene').classList.add('hidden'); U.mKey = ''; const g = game(); if (g) { if (g.live) takeFrame(g.live); marshalDoc(g); } }

  // ======================= hooks =======================
  GameSave.whoMoves = d => VS.waitingOn(d && d.game);
  window.OTVsUI = { on: () => U.on && U.role === 'gang', act: gangAct, save: () => { U.side.save(); remember(); }, decorate, frame, pauseOk, topExtra, menu, rejoin, startSolo, resumeSolo, picked: () => { if (U.doc && U.doc.status === 'lobby') lobby(U.doc); } };
  bindTitle();
  Watch.mount({ net: Net, adapter, me: Net.clientId(adapter.kind === 'local'), toast, name: () => ($('#vsName').value.trim() || store.get('ot:vsName') || 'Someone'), onDoc,
    enter: r => { U.room = r; U.code = r.code; U.newsSeen = 0; r.start(400); onDoc(r.doc); }, players: d => (d.game ? [{ cid: d.game.seats.marshal, name: d.game.names.marshal }] : null), again: () => { U.mKey = ''; U.room.refresh(); }, over: d => !!(d.game && d.game.pub && d.game.pub.result),
    mask: d => { const g = d.game, M = g.mar; M.force = {}; M.sharp = 0; M.hires = []; M.orders = []; if (g.live) { g.live.tok = 0; g.live.sharp = 0; } }, sit: d => { d.game.seats.marshal = Net.clientId(adapter.kind === 'local'); } });
  // test hooks: a bot for either side, driving through the same paths as the screens
  const omem = {};
  window.__vs = {
    U, startSolo, soloPause, endDay, soloSave, refresh: () => U.room && U.room.refresh(), game, role: () => U.role,
    async gangBot(ticks) {
      const st = U.side && U.side.st; if (!st || U.role !== 'gang' || st.phase === 'over' || (U.doc && U.doc.paused)) return st && st.phase;
      if (U.side.waiting()) return 'wait';
      if (st.scene) { for (let k = 0; k < (ticks || 40) && st.scene; k += 10) { const a = Bots.botAct(st, 'smart'); OT.apply(st, a); } push(); if (!st.scene) O().show(); return st.phase; }
      const a = Bots.botAct(st, 'smart'); if (a.t === 'go') { const ok = gangAct(a); return ok ? 'go' : 'nogo'; }
      gangAct(a); return a.t;
    },
    async marshalBot() {
      const g = game(); if (!g || U.role !== 'marshal' || !g.pub || (U.doc && U.doc.paused)) return null;
      const R = g.pub.round, ed = fn => U.room.edit(d => { if (!d.game || d.paused) return false; return fn(d.game); });
      if (R && R.stage === 'placing' && !(g.mar.round && g.mar.round.n === R.n) && U.side.round(R.n)) {
        const h = VS.botHires(g, U.side)[0]; if (h) { if (await ed(U.side.hire(g, h))) U.side.paid(h); return 'hire'; }
        const p = VS.botPlace(g, U.side); const fn = U.side.sealRound(g, p); await ed(fn); return 'seal';
      }
      const want = VS.botPush(g); if (want !== U.side.local.push) { U.side.setPush(want); const fn = U.side.resealPush(g); if (fn) await ed(fn); return 'push'; }
      if (g.live) { const o = VS.botOrder(g.live, omem); if (o) { await ed(U.side.order(g, o)); return 'order'; } }
      return 'idle';
    }
  };
})();
