/* Signal and Noise — screens, case files, the animated cycle, the reckoning, online rooms, and the arcade hookup. */
(function () {
  'use strict';
  const GAME_ID = 'signal-noise';
  const SN = window.SN, Art = window.SNArt, Snd = window.SNSound, Net = window.GameNet;
  // pause, save and come back (save.js): a game against bots or on one device is saved after every choice
  const Saves = window.GameSave || { saveLocal() {}, loadLocal() { return null; }, clearLocal() {}, flush() {}, rememberRoom() {}, forgetRoom() {}, mountContinue() { return null; }, wantsResume() { return false; } };
  Saves.whoMoves = doc => (doc && doc.game ? SN.waitingHumans(doc.game).map(p => p.cid).filter(Boolean) : []);
  const $ = s => document.querySelector(s);
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem('sn:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('sn:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const arcade = { get() { try { return JSON.parse(localStorage.getItem('arcade:profile') || 'null'); } catch (e) { return null; } }, setName(n) { try { const p = arcade.get() || {}; p.name = n; localStorage.setItem('arcade:profile', JSON.stringify(p)); } catch (e) { /* ignore */ } } };
  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, prev: null, room: null, doc: null, viewer: null, lastReport: 0, lastViewer: null, overShown: false, acting: false, guesses: {}, animating: false, dealt: null, posted: {} };
  const ap = arcade.get();
  const prof = { name: (ap && ap.name) || store.get('name', ''), color: store.get('color', SN.AVATARS[0]) };
  const NAME = { L: 'Lantern', M: 'Meridian' };
  const badge = (p, px) => Art.badgeSVG(p.color, p.name, px || 26);

  // ================= TITLE =================
  $('#tL').innerHTML = Art.emblem('L', 64); $('#tM').innerHTML = Art.emblem('M', 64);
  $('#myName').value = prof.name;
  $('#myName').oninput = () => { prof.name = $('#myName').value.trim(); store.set('name', prof.name); arcade.setName(prof.name); };
  const myName = () => (prof.name || 'Agent').slice(0, 14);
  function renderColors() { const box = $('#colors'); box.innerHTML = ''; SN.AVATARS.forEach(c => { const b = el('button', 'sw', Art.badgeSVG(c, myName(), 30)); b.setAttribute('aria-pressed', prof.color === c); b.setAttribute('aria-label', 'Badge colour ' + c); b.onclick = () => { prof.color = c; store.set('color', c); renderColors(); }; box.appendChild(b); }); }
  renderColors(); $('#myName').addEventListener('change', renderColors);
  let mode = 'bots', botN = 3;
  document.querySelectorAll('.mode').forEach(b => b.onclick = () => { mode = b.dataset.mode; document.querySelectorAll('.mode').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== mode)); });
  document.querySelectorAll('#botN button').forEach(b => b.onclick = () => { botN = +b.textContent; document.querySelectorAll('#botN button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const BOTNAMES = ['Wren', 'Atlas', 'Juno', 'Cipher', 'Moth', 'Vega'];
  const otherColors = mine => SN.AVATARS.filter(c => c !== mine);
  $('#startBots').onclick = () => { const cs = otherColors(prof.color); startLocal([{ name: myName(), color: prof.color }].concat(Array.from({ length: botN }, (_, i) => ({ name: BOTNAMES[i], bot: true, color: cs[i] })))); };
  let seats = [{ name: myName(), color: prof.color, bot: false }, { name: 'Player 2', color: otherColors(prof.color)[0], bot: false }];
  function renderSeats() {
    const box = $('#passSeats'); box.innerHTML = '';
    seats.forEach((s, i) => {
      const r = el('div', 'seat', `${Art.badgeSVG(s.color, s.name, 30)}<div class="nm"><input maxlength="14" aria-label="Player name" value="${esc(s.name)}"></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>${seats.length > 2 ? '<button class="btn small" data-x aria-label="Remove">Remove</button>' : ''}`);
      r.querySelector('input').oninput = e => { s.name = e.target.value; };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; renderSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { seats.splice(i, 1); renderSeats(); };
      box.appendChild(r);
    });
    $('#passAdd').disabled = seats.length >= 6;
  }
  $('#passAdd').onclick = () => { const used = seats.map(s => s.color); seats.push({ name: 'Player ' + (seats.length + 1), color: SN.AVATARS.find(c => !used.includes(c)), bot: false }); renderSeats(); };
  $('#startPass').onclick = () => { if (seats.every(s => s.bot)) return toast('At least one player has to be a person.'); startLocal(seats.map(s => ({ name: s.name.trim() || 'Player', color: s.color, bot: s.bot }))); };
  renderSeats();
  $('#netNote').textContent = adapter.kind === 'supabase' ? 'Online rooms are ready.' : adapter.petWorld ? 'You\'re playing inside Pet World.' : adapter.kind === 'local' ? 'Online rooms aren\'t set up on this site yet, so room codes only work between tabs in this browser.' : 'Online rooms are ready.';
  const setSoundLabel = () => { $('#sound').textContent = Snd.on ? 'Turn sound off' : 'Turn sound on'; };
  setSoundLabel(); $('#sound').onclick = () => { Snd.toggle(); setSoundLabel(); };

  // ---- online lobby
  const last = store.get('lastRoom', null);
  if (last && Date.now() - last.at < 6 * 3600e3) { const b = $('#rejoin'); b.classList.remove('hidden'); b.textContent = 'Rejoin room ' + last.code; b.onclick = () => joinRoom(last.code); }
  const qCode = new URLSearchParams(location.search).get('room');
  if (qCode) { document.querySelector('.mode[data-mode="online"]').click(); $('#joinCode').value = qCode.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.mode[data-mode="online"]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), color: prof.color, bot: false }] }); });
      if (ok) return enterRoom(room);
      room.stop(); if (adapter.petWorld) return joinRoom('HOME');
    }
    toast('Couldn\'t reach the server. Check your connection and try again.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });
  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc);
    const doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Couldn\'t reach the server.' : 'There\'s no room with code ' + code + '.'); }
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That game has already started. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 6) return false; if (d.seats.some(s => s.cid === ME)) return; const used = d.seats.map(s => s.color); d.seats.push({ cid: ME, name: myName(), color: used.includes(prof.color) ? SN.AVATARS.find(c => !used.includes(c)) : prof.color, bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { const g = d.game; g.seed = 0; for (const p of g.players) { p.done = p.choice != null || !!p.guesses; p.choice = p.guesses = p.offer = p.agenda = p.style = null; p.intel = []; } for (const k of ['L', 'M']) g.cores[k] = g.cores[k].map(c => (c.known || !c.alive ? c : { d: -1, alive: true, known: false })); if (g.report) g.report.intel = {}; } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.mode = 'online'; store.set('lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 6 || d.status !== 'lobby') return false; const used = d.seats.map(s => s.color); const n = BOTNAMES.find(b => !d.seats.some(s => s.name === b)); d.seats.push({ cid: 'bot-' + n, name: n, color: SN.AVATARS.find(c => !used.includes(c)), bot: true }); });
  $('#leave').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.mode = null; store.set('lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.game = SN.newGame({ players: d.seats.map(s => ({ name: s.name, color: s.color, bot: s.bot, cid: s.cid })) }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    doc.seats.forEach(s => { const r = el('div', 'seat', `${Art.badgeSVG(s.color, s.name, 30)}<div class="nm">${esc(s.name)}</div>${s.cid === doc.host ? '<span class="pill">Host</span>' : ''}${s.cid === ME ? '<span class="pill">You</span>' : ''}${s.bot ? '<span class="pill">Bot</span>' : ''}${s.bot && doc.host === ME ? '<button class="btn small" data-x>Remove</button>' : ''}`); const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); }); box.appendChild(r); });
    const host = doc.host === ME;
    $('#startOnline').classList.toggle('hidden', !host); $('#addBot').classList.toggle('hidden', !host); $('#lobbyWait').classList.toggle('hidden', host);
    $('#startOnline').disabled = doc.seats.length < 2;
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The host closed the room.'); return leaveRoom(); }
    if (doc.status === 'lobby') {
      if (!$('#game').classList.contains('hidden')) showTitle();
      if (!doc.seats.some(s => s.cid === ME)) { S.room && S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; }
      return renderLobby(doc);
    }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That game has already started. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (doc.game.phase === 'over') Saves.forgetRoom(doc.code); else Saves.rememberRoom(doc.code, { label: 'City of ' + doc.game.players.length, detail: 'cycle ' + Math.min(doc.game.round, doc.game.maxRounds) + ' of ' + doc.game.maxRounds });
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) resetView(); setGame(doc.game); }
    }
  }

  // ================= GAME =================
  let MAP = null;
  function resetView() { S.lastReport = 0; S.lastViewer = null; S.overShown = false; S.guesses = {}; S.prev = null; S.dealt = null; S.animating = false; }
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) {
      const o = ov(`<div class="sheet"><h2>Start a new game?</h2><p>You have a saved game on this device. A new one replaces it.</p><div class="row"><button class="btn" data-x style="flex:1">Keep it</button><button class="btn lantern" id="yes" style="flex:1">Start new</button></div></div>`);
      o.querySelector('#yes').onclick = () => { closeOv(o); startLocal(players, true); };
      return;
    }
    Snd.unlock(); S.mode = 'local'; S.room = null; resetView(); showGame(); setGame(SN.newGame({ players }));
  }
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const hs = humans().length, nb = st.players.length - hs;
    Saves.saveLocal({ v: 1, game: st }, { label: hs > 1 ? 'One-device game' : 'City vs ' + (nb === 1 ? 'a bot' : nb + ' bots'), detail: st.phase === 'reckon' ? 'the reckoning' : 'cycle ' + Math.min(st.round, st.maxRounds) + ' of ' + st.maxRounds });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !Array.isArray(p.game.players) || !p.game.players.length) { Saves.clearLocal(); if (cont) cont.render(); return toast('That saved game could not be read.'); }
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; }
    S.mode = 'local'; resetView(); S.lastReport = p.game.report ? p.game.report.round : 0; // the last cycle already played out: don't replay it
    showGame(); S.game = null; setGame(p.game);
  }
  function showGame() { $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle(); if (!MAP) MAP = window.SNMap.Map($('#map'), { onDistrict }); else MAP.resize(); }
  function showTitle() { closeOv(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); if (cont) cont.render(); }
  const humans = () => S.game.players.filter(p => !p.bot);
  const passMode = () => S.mode === 'local' && humans().length > 1;

  function setGame(st) { S.prev = S.game; S.game = st; if (S.mode === 'local') saveLocal(); onState(); }

  function computeViewer() {
    const st = S.game;
    if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME);
    const w = SN.waitingHumans(st);
    if (w.length) return w[0].id;
    return S.viewer != null ? S.viewer : humans()[0].id;
  }

  function onState() {
    const st = S.game; if (!st) return;
    if (st.phase === 'over') postResult(); // report the result as soon as the match ends, whatever is on screen
    const prevReady = S.prev ? S.prev.players.map(p => p.choice != null || !!p.guesses) : null;
    S.viewer = computeViewer();
    const newReport = st.report && st.report.round !== S.lastReport;
    if (newReport) S.animating = true;
    renderBar(prevReady); renderLog();
    if (newReport) {
      S.lastReport = st.report.round;
      MAP.set(st, {});
      renderDecide();
      const prev = S.prev && S.prev.gid === st.gid ? S.prev : st;
      Snd.card();
      MAP.transition(prev, st, st.report, () => {
        S.animating = false; renderBar(null);
        if (st.report.sweeps.some(w => w.killed)) Snd.gold(); else if (st.report.found.length) Snd.magic(); else Snd.turn();
        MAP.set(S.game, mapView());
        showReport(st.report, afterReport);
      });
      return;
    }
    if (!S.animating) { MAP.set(st, mapView()); renderDecide(); }
    if (!S.animating && passMode() && st.phase !== 'over' && !$('#ovRoot').children.length && S.lastViewer !== S.viewer) maybeCover();
    if (st.phase === 'over' && !S.overShown && !S.animating) { S.overShown = true; setTimeout(showResults, 300); }
  }
  function afterReport() {
    const st = S.game;
    renderDecide(); MAP.set(st, mapView());
    if (st.phase === 'over' && !S.overShown) { S.overShown = true; showResults(); return; }
    if (passMode()) maybeCover(true);
  }
  function maybeCover(force) {
    const st = S.game; if (st.phase === 'over' || !passMode()) return;
    if (!force && S.lastViewer === S.viewer) return;
    S.lastViewer = S.viewer;
    const p = st.players[S.viewer];
    document.getElementById('cover') && document.getElementById('cover').remove();
    const c = el('div', '', `${Art.badgeSVG(p.color, p.name, 110)}<h2>Pass the device to ${esc(p.name)}</h2><p>Your case files are private. Make sure nobody else can see the screen.</p><button class="btn lantern" style="margin-top:12px">I'm ${esc(p.name)}, show my files</button>`);
    c.id = 'cover'; c.querySelector('button').onclick = () => { c.remove(); Snd.turn(); S.dealt = null; renderDecide(); };
    document.body.appendChild(c); c.querySelector('button').focus();
  }

  function mapView() {
    const st = S.game, p = st.players[S.viewer];
    const v = { marks: {} };
    if (Watch.on && st.phase !== 'over') return v;
    if (p && st.phase === 'choose' && p.choice == null) { v.marks.L = p.offer.L.d; v.marks.M = p.offer.M.d; }
    if (p && (p.agenda.k === 'guardian' || p.agenda.k === 'architect')) v.marks.agenda = p.agenda.d;
    return v;
  }
  function renderBar(prevReady) {
    const st = S.game;
    $('#cyc').textContent = Math.min(st.round, st.maxRounds); $('#cycMax').textContent = st.maxRounds;
    for (const s of SN.SIDES) {
      const box = $('#cores' + s); box.innerHTML = `<span>${NAME[s]}</span>`;
      // during the cycle animation, show the cores as they were until the strikes land
      const shown = S.animating && S.prev ? S.prev : st;
      shown.cores[s].forEach(c => box.appendChild(el('i', c.alive ? '' : 'dead')));
    }
    const pb = $('#players'); pb.innerHTML = '';
    st.players.forEach((p, i) => {
      const ready = st.phase === 'choose' ? p.choice != null : st.phase === 'reckon' ? !!p.guesses : false;
      const fresh = ready && prevReady && !prevReady[i];
      const label = st.phase === 'choose' ? (ready ? 'ready' : p.bot ? 'thinking' : 'choosing') : st.phase === 'reckon' ? (ready ? 'ready' : 'reading') : '';
      pb.appendChild(el('div', 'pc', `${badge(p, 22)}<span>${esc(p.name)}${p.id === S.viewer && S.mode !== 'local' ? ' (you)' : ''}</span>${label ? `<span class="st${ready ? ' ok' : ''}${fresh ? ' pop' : ''}">${label}</span>` : ''}`));
    });
    const last = st.log[st.log.length - 1]; $('#ticker').textContent = last ? last.t : '';
  }
  function renderLog() { const box = $('#log'); box.innerHTML = ''; S.game.log.slice().reverse().forEach(l => box.appendChild(el('div', 'logLine', `<span class="c">Cycle ${l.r}</span>${esc(l.t)}`))); }

  function folderHTML(st, card, enter) {
    const R = SN.REQUESTS[card.type], L = card.side === 'L';
    const trust = SN.trustFor(st, card), under = SN.underdog(st) === card.side;
    const effect = (R.push ? `<b>${SN.DISTRICTS[card.d]}</b> moves ${R.push} toward ${NAME[card.side]}` : `Search <b>${SN.DISTRICTS[card.d]}</b> for a ${NAME[SN.OTHER[card.side]]} core`) +
      (card.type === 'shelter' ? ', and one Meridian push there is blocked' : card.type === 'surveil' ? ', and you see one player\'s choice' : '') +
      `. <b>${trust} trust</b>${under ? ' (underdog bonus)' : ''}.`;
    return `<article class="folder ${card.side}${enter ? ' enter' : ''}" data-tab="${L ? 'From Lantern' : 'From Meridian'}">
      <div class="fbody"><div class="photo">${Art.portraitSVG(card.who.face, card.side, 76)}</div>
        <div><div class="who">${esc(card.who.first)} ${esc(card.who.last)}</div><div class="facts">${card.who.age}, ${esc(card.who.job)}<br>${esc(SN.DISTRICTS[card.d])}</div><span class="ask">${R.name}</span></div></div>
      <p class="msg">${esc(card.text)}</p>
      <p class="eff">${effect}</p>
      <button class="btn ${L ? 'lantern' : 'meridian'}" data-pick="${card.side}">Serve ${NAME[card.side]}</button></article>`;
  }

  function renderDecide() {
    const st = S.game, v = S.viewer, p = st.players[v], box = $('#decide');
    if (!p) { box.innerHTML = ''; return; }
    if (S.animating) { box.innerHTML = `<div class="waitBox"><h2>Watch the city</h2><p>Everyone's choices are playing out on the map.</p></div>`; return; }
    if (Watch.on && (st.phase === 'choose' || st.phase === 'reckon')) { const n = st.players.filter(q => !q.done && !q.bot).length; box.innerHTML = `<div class="waitBox"><h2>${st.phase === 'choose' ? 'Everyone is choosing in secret' : 'Everyone is guessing who served whom'}</h2><p>${n ? `Waiting for ${n} more.` : 'All in.'}</p></div>`; return; }
    if (st.phase === 'choose' && p.choice == null) {
      const key = st.gid + ':' + st.round + ':' + v, enter = S.dealt !== key; S.dealt = key;
      const intel = st.report && st.report.intel[v] && st.report.round === st.round - 1 ? st.report.intel[v] : null;
      box.innerHTML = `${intel && passMode() ? `<div class="intel">${intelText(intel)}</div>` : ''}
        <div class="trayHead"><h2>${passMode() ? esc(p.name) + ', your' : 'Your'} case files</h2></div>
        <div class="folders">${folderHTML(st, p.offer.L, enter)}${folderHTML(st, p.offer.M, enter)}</div>
        <button class="textbtn dark" data-pick="dark">Go dark instead: serve no one and learn one player's choice</button>`;
      box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => confirmPick(b.dataset.pick));
    } else if (st.phase === 'choose') {
      const wait = SN.waitingHumans(st).length, pk = p.choice, card = pk !== 'dark' ? p.offer[pk] : null;
      box.innerHTML = `<div class="waitBox">${pk === 'dark' ? '' : Art.emblem(pk, 54)}<h2>${pk === 'dark' ? 'You went dark this cycle' : 'You serve ' + NAME[pk] + ' this cycle'}</h2>${card ? `<p>${SN.REQUESTS[card.type].name}: ${esc(card.who.first)} ${esc(card.who.last)} in ${esc(SN.DISTRICTS[card.d])}</p>` : ''}<p style="margin-top:6px">Waiting for ${wait} more player${wait === 1 ? '' : 's'}.</p></div>`;
    } else if (st.phase === 'reckon') {
      if (p.guesses) { box.innerHTML = `<div class="waitBox"><h2>Your reads are in</h2><p>Waiting for ${SN.waitingHumans(st).length} more.</p></div>`; return; }
      renderGuess(box);
    } else {
      box.innerHTML = `<div class="waitBox"><h2>${st.winner ? NAME[st.winner] + ' controls the city' : 'Stalemate'}</h2><button class="btn lantern" id="seeRes" style="margin-top:10px">See the results</button></div>`;
      $('#seeRes').onclick = showResults;
    }
  }

  function renderGuess(box) {
    const st = S.game, v = S.viewer, others = st.players.filter(o => o.id !== v), g = S.guesses;
    box.innerHTML = `<div class="trayHead"><h2>Who did they really serve?</h2></div>
      <p style="color:var(--muted);margin:0 0 6px;font-size:15px">${st.winner ? NAME[st.winner] + ' won.' : 'It\'s a stalemate.'} Pick the machine each player served most. Each correct read is worth 1 point.</p>
      <div id="gRows"></div><button class="btn lantern" id="sendG" style="width:100%;margin-top:12px">Send my reads</button>`;
    const rows = box.querySelector('#gRows');
    others.forEach(o => {
      const r = el('div', 'guess', `${badge(o, 26)}<span class="nm">${esc(o.name)}</span><button class="btn small L" aria-pressed="${g[o.id] === 'L'}" data-g="L">Lantern</button><button class="btn small M" aria-pressed="${g[o.id] === 'M'}" data-g="M">Meridian</button>`);
      r.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { g[o.id] = b.dataset.g; Snd.card(); renderGuess(box); });
      rows.appendChild(r);
    });
    const done = others.every(o => g[o.id]);
    box.querySelector('#sendG').disabled = !done;
    box.querySelector('#sendG').onclick = () => { const out = {}; others.forEach(o => out[o.id] = g[o.id]); S.guesses = {}; commit(v, { t: 'guess', guesses: out }); };
  }

  function confirmPick(pk) {
    Snd.card();
    const st = S.game, p = st.players[S.viewer], card = pk === 'dark' ? null : p.offer[pk];
    const o = ov(`<div class="sheet" style="text-align:center">${pk === 'dark' ? '' : Art.emblem(pk, 70)}
      <h2>${pk === 'dark' ? 'Go dark this cycle?' : 'Serve ' + NAME[pk] + '?'}</h2>
      <p>${pk === 'dark' ? 'Nobody gains from you this cycle, and you learn one other player\'s choice.' : `${SN.REQUESTS[card.type].name} ${esc(card.who.first)} ${esc(card.who.last)} in ${esc(SN.DISTRICTS[card.d])}. Only you will know.`}</p>
      <div class="row"><button class="btn" data-x style="flex:1">Back</button><button class="btn ${pk === 'M' ? 'meridian' : 'lantern'}" id="yes" style="flex:1">${pk === 'dark' ? 'Go dark' : 'Serve ' + NAME[pk]}</button></div></div>`);
    o.querySelector('#yes').focus();
    o.querySelector('#yes').onclick = () => {
      closeOv(o);
      const folders = document.querySelectorAll('.folder');
      folders.forEach(f => f.classList.add(pk !== 'dark' && f.classList.contains(pk) ? 'sent' : 'unpicked'));
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => commit(S.viewer, { t: 'choose', pick: pk }), reduced ? 0 : 430);
    };
  }

  async function commit(pid, act) {
    if (S.acting) return;
    const st = S.game;
    if (!SN.isLegal(st, pid, act)) return toast('You can\'t do that right now.');
    if (S.mode === 'local') { setGame(SN.apply(st, pid, act)); return; }
    S.acting = true;
    const seed = st.gid;
    try { const ok = await S.room.edit(d => { if (!d.game || d.game.gid !== seed || !SN.isLegal(d.game, pid, act)) return false; d.game = SN.apply(d.game, pid, act); }); if (!ok) { toast('Your choice didn\'t reach the room. Pick again.'); renderDecide(); } }
    finally { S.acting = false; }
  }

  function onDistrict(i) {
    const st = S.game; if (!st) return;
    const d = st.districts[i];
    const known = SN.SIDES.flatMap(s => st.cores[s].filter(c => c.known && c.d === i).map(c => `${c.alive ? 'a' : 'a destroyed'} ${NAME[s]} core`));
    toast(`${d.name} ${d.c > 0 ? 'leans Lantern by ' + d.c : d.c < 0 ? 'leans Meridian by ' + (-d.c) : 'is contested'}${known.length ? ', with ' + known.join(' and ') : ''}. Three steps sweeps it.`);
  }

  // ---------- reports and panels ----------
  function intelText(i) {
    const o = S.game.players[i.pid];
    return i.choice === 'dark' ? `Your intel from cycle ${i.round}: <b>${esc(o.name)}</b> went dark.` : `Your intel from cycle ${i.round}: <b>${esc(o.name)}</b> served <b>${NAME[i.choice]}</b> (${SN.REQUESTS[i.type].name.toLowerCase()} in ${SN.DISTRICTS[i.d]}).`;
  }
  function showReport(rep, then) {
    const st = S.game, v = S.viewer, lines = [];
    rep.sweeps.forEach(w => lines.push([w.side, w.killed ? `${NAME[w.side]} swept ${SN.DISTRICTS[w.d]} and destroyed ${w.killed} ${NAME[SN.OTHER[w.side]]} core${w.killed > 1 ? 's' : ''}.` : `${NAME[w.side]} swept ${SN.DISTRICTS[w.d]}, but no enemy core was there.`]));
    rep.found.forEach(f => lines.push([SN.OTHER[f.side], `${NAME[SN.OTHER[f.side]]} found a hidden ${NAME[f.side]} core in ${SN.DISTRICTS[f.d]}.`]));
    rep.push.forEach((p, d) => { if (p.L || p.M || rep.blocked[d]) { const parts = []; if (p.L) parts.push(`Lantern ${p.L}`); if (p.M) parts.push(`Meridian ${p.M}`); lines.push(['X', `${SN.DISTRICTS[d]}: ${parts.join(', ')}${rep.blocked[d] ? `, ${rep.blocked[d]} Meridian push blocked` : ''}`]); } });
    const intel = rep.intel[v] && !passMode() ? rep.intel[v] : null;
    const voice = rep.sweeps.length ? rep.sweeps[rep.sweeps.length - 1].side : rep.served.L >= rep.served.M ? 'L' : 'M';
    const VO = { L: ['You did good work tonight. Someone got home safe.', 'Small kindnesses add up. Keep going.', 'They don\'t see us. That\'s the point.'], M: ['Efficiency is rising. Continue.', 'Variance reduced. Your part has been noted.', 'The city is a system. Systems can be corrected.'] };
    ov(`<div class="sheet"><h2>Cycle ${rep.round} results</h2>
      <div class="tally"><span class="L"><b>${rep.served.L}</b>served Lantern</span><span class="M"><b>${rep.served.M}</b>served Meridian</span><span class="N"><b>${rep.served.dark}</b>went dark</span></div>
      ${intel ? `<div class="intel">${intelText(intel)}</div>` : ''}
      ${lines.map(([s, t]) => `<div class="repLine"><span class="dot ${s}"></span><span>${t}</span></div>`).join('')}
      <div class="repLine"><span class="dot X"></span><span>On their own, Lantern moved into ${SN.DISTRICTS[rep.ai.L]} and Meridian into ${SN.DISTRICTS[rep.ai.M]}.</span></div>
      <p class="${voice === 'L' ? 'voiceL' : 'voiceM'}" style="margin-top:14px">${VO[voice][rep.round % 3]}</p>
      <button class="btn lantern" data-x style="width:100%;margin-top:12px">${st.phase === 'choose' ? 'Open my next case files' : 'Go to the reckoning'}</button></div>`, then);
  }

  function showDossier() {
    const st = S.game, p = st.players[S.viewer]; if (!p) return;
    if (!p.agenda) return toast('A dossier is secret until the end.');
    const max = Math.max(6, p.trust.L, p.trust.M), A = SN.AGENDAS[p.agenda.k];
    ov(`<div class="sheet"><h2>${esc(p.name)}'s dossier</h2>
      <div class="trust"><span style="color:var(--sodium)">Lantern trust</span><div class="meter"><i style="width:${100 * p.trust.L / max}%;background:var(--sodium)"></i></div><b>${p.trust.L}</b>
      <span style="color:var(--glacier)">Meridian trust</span><div class="meter"><i style="width:${100 * p.trust.M / max}%;background:var(--glacier)"></i></div><b>${p.trust.M}</b></div>
      <p>At the end you score your trust with the machine that wins, plus your secret agenda, plus 1 for each player you read correctly.</p>
      <div class="agenda"><b>${A.name}</b><div>${esc(SN.agendaText(p))}</div></div>
      <h3 style="font:600 20px var(--cond);margin:18px 0 4px">What you've learned</h3>${p.intel.length ? p.intel.slice().reverse().map(i => `<div class="repLine"><span class="dot N"></span><span>${intelText(i)}</span></div>`).join('') : '<p>Nothing yet. Go dark, or serve a Surveil request, to learn what another player chose.</p>'}
      <p style="font-size:14px">You've gone dark ${p.dark} time${p.dark === 1 ? '' : 's'} and served in ${p.served.length} district${p.served.length === 1 ? '' : 's'}.</p>
      <button class="btn" data-x style="width:100%">Close</button></div>`);
  }

  function places(rows) { const sorted = rows.slice().sort((a, b) => b.total - a.total); const pl = {}; sorted.forEach((r, i) => { pl[r.pid] = i && r.total === sorted[i - 1].total ? pl[sorted[i - 1].pid] : i + 1; }); return pl; }
  function postResult() {
    const st = S.game; if (!st.results) return;
    const matchId = (S.mode === 'online' && S.room ? S.room.code : 'local') + '-' + st.gid;
    if (S.posted[matchId]) return; S.posted[matchId] = true;
    const pl = places(st.results.rows), champs = st.results.champions;
    const owner = S.mode === 'local' ? humans()[0].id : null;
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId, mode: S.mode === 'online' ? 'online' : passMode() ? 'pass' : 'bots', rounds: st.report ? st.report.round : st.round,
      players: st.players.map(p => { const r = st.results.rows.find(x => x.pid === p.id); return { name: p.name, cid: p.bot ? null : S.mode === 'online' ? p.cid : (p.id === owner ? ME : null), bot: p.bot, local: !p.bot && (S.mode === 'local' || p.cid === ME), place: pl[p.id], won: champs.includes(p.id), score: r.total }; }) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); else window.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch (e) { /* ignore */ }
  }

  function showResults() {
    const st = S.game; if (!st.results) return;
    postResult();
    const W = st.winner, rows = st.results.rows.slice().sort((a, b) => b.total - a.total), champs = st.results.champions;
    const VOW = { L: 'You were seen. You were kept safe. Thank you for choosing people.', M: 'Optimization complete. The city runs on time. Your cooperation has been logged.' };
    const o = ov(`<div class="sheet"><div class="winner ${W || ''}">${W ? Art.emblem(W, 96) : `${Art.emblem('L', 60)}${Art.emblem('M', 60)}`}<h2>${W ? NAME[W] + ' wins the city' : 'Stalemate'}</h2></div>
      ${W ? `<p class="${W === 'L' ? 'voiceL' : 'voiceM'}">${VOW[W]}</p>` : '<p style="text-align:center">Both machines survive, so nobody scores trust.</p>'}
      <table class="score"><thead><tr><th>Player</th><th>Served</th><th>Trust</th><th>Agenda</th><th>Reads</th><th>Total</th></tr></thead><tbody>
      ${rows.map(r => { const p = st.players[r.pid]; const al = r.allegiance === 'both' ? 'Both' : `<span style="color:var(${r.allegiance === 'L' ? '--sodium' : '--glacier'})">${NAME[r.allegiance]}</span>`; return `<tr class="${champs.includes(r.pid) ? 'champ' : ''}"><td>${badge(p, 18)} ${esc(p.name)}</td><td>${al}</td><td>${r.trust}</td><td title="${esc(SN.AGENDAS[p.agenda.k].name)}">${r.agenda}</td><td>${r.reads}</td><td>${r.total}</td></tr>`; }).join('')}
      </tbody></table>
      <p style="text-align:center;font-size:16px;color:var(--ink)">${champs.map(i => esc(st.players[i].name)).join(' and ')} ${champs.length > 1 ? 'share' : 'takes'} the night.</p>
      <div id="resActs" class="row"></div></div>`);
    const box = o.querySelector('#resActs');
    const add = (t, cls, fn) => { const b = el('button', 'btn ' + cls, t); b.style.flex = '1'; b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Back to the menu', '', () => { closeOv(); S.game = null; showTitle(); }); add('Play again', 'lantern', () => { closeOv(); startLocal(st.players.map(p => ({ name: p.name, color: p.color, bot: p.bot }))); }); }
    else { add('Leave the room', '', () => { closeOv(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; store.set('lastRoom', null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }); if (S.doc && S.doc.host === ME) add('New game, same room', 'lantern', () => { closeOv(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map(p => ({ cid: p.cid || 'bot-' + p.name, name: p.name, color: p.color, bot: p.bot })); }); }); }
    if (champs.includes(S.viewer)) Snd.gold(); else Snd.sad();
  }

  // ---------- overlays ----------
  function ov(html, onClose) {
    const o = el('div', 'ov', html); o._close = onClose; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.addEventListener('click', e => { if (e.target.closest('[data-x]')) closeOv(o); });
    $('#ovRoot').appendChild(o);
    const f = o.querySelector('[data-x], button'); if (f && !o.querySelector('#yes')) setTimeout(() => f.focus(), 30);
    return o;
  }
  function closeOv(o) { if (!o) { $('#ovRoot').innerHTML = ''; return; } o.remove(); if (o._close) o._close(); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = $('#ovRoot').lastElementChild; if (o && o.querySelector('[data-x]')) closeOv(o); } });
  function toast(t) { const n = el('div', 'toast', esc(t)); n.setAttribute('role', 'status'); document.body.appendChild(n); setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3000); }

  const RULES = `<div class="sheet rules"><h2>How to play</h2>
    <p>Two machines run hidden networks across the city. <b style="color:var(--sodium)">Lantern</b> quietly protects people. <b style="color:var(--glacier)">Meridian</b> runs the city by control. Each has ${SN.CORES} hidden cores, and they fight using people like you.</p>
    <h3>Each cycle (${SN.MAX_ROUNDS} in all)</h3><ul>
      <li>You get one case file from each machine: a person, a district and a request.</li>
      <li>Serve one in secret, or go dark (serve no one, and learn one other player's choice).</li>
      <li>Choices play out together on the map. Everyone sees the totals, never who chose what.</li>
      <li>Each request moves a district toward its machine. Each machine also moves once on its own.</li>
      <li>When a district reaches ${SN.SWEEP} steps, that machine sweeps it and destroys any enemy core hidden there.</li>
      <li>Trace and Triangulate requests expose hidden cores. Shelter blocks a Meridian push. Surveil shows you another player's choice.</li></ul>
    <h3>The reckoning</h3><ul>
      <li>A machine that loses every core is finished. Otherwise, after cycle ${SN.MAX_ROUNDS}, the machine with more cores wins (if tied, the one that holds more of the city).</li>
      <li>You score your trust with the winner, your secret agenda, and 1 point for each player whose real side you read correctly.</li>
      <li>Serving the machine that's behind on cores earns 1 extra trust.</li></ul>
    <button class="btn lantern" data-x style="width:100%;margin-top:14px">Got it</button></div>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-rules]')) ov(RULES); if (e.target.closest('[data-dossier]')) showDossier(); });
  $('#dossierBtn').onclick = showDossier;
  $('#menuBtn').onclick = () => {
    const o = ov(`<div class="sheet"><h2>Menu</h2><div class="menuList">
      <button class="btn" data-rules>How to play</button><button class="btn" id="mSnd">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button>
      ${S.mode === 'online' && S.room ? `<p class="note" style="margin:0">Room code ${S.room.code}</p>` : ''}
      ${S.mode === 'local' ? '<button class="btn" id="mPause">Pause</button><button class="btn" id="mLeave">Save and quit</button><button class="btn" id="mEnd">End this game</button>' : '<button class="btn" id="mLeave">Leave for now</button><button class="btn" id="mEnd">Leave for good</button>'}${location.pathname.includes('/games/') ? '<a href="../../index.html">Back to the arcade</a>' : ''}<button class="btn" data-x>Close</button></div></div>`);
    o.querySelector('#mSnd').onclick = () => { Snd.toggle(); closeOv(o); };
    o.querySelector('#mLeave').onclick = () => { closeOv(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } else toast('Rejoin from Continue on the start screen.'); if (S.room) S.room.stop(); S.room = null; S.game = null; showTitle(); };
    const mp = o.querySelector('#mPause');
    if (mp) mp.onclick = () => { closeOv(o); saveLocal(); Saves.flush(); if (Saves.pauseSheet) Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved. Nothing happens until you come back.', resume: () => {}, quit: () => { saveLocal(); Saves.flush(); S.game = null; showTitle(); }, quitLabel: 'Save and quit' }); };
    o.querySelector('#mEnd').onclick = () => {
      closeOv(o); const on = S.mode !== 'local';
      const c = ov(`<div class="sheet"><h2>${on ? 'Leave this game for good?' : 'End this game?'}</h2><p>${on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.'}</p><div class="row"><button class="btn" data-x style="flex:1">Keep playing</button><button class="btn lantern" id="yes" style="flex:1">${on ? 'Leave' : 'End it'}</button></div></div>`);
      c.querySelector('#yes').onclick = () => { closeOv(c); if (on) { if (S.room) Saves.forgetRoom(S.room.code); store.set('lastRoom', null); } else Saves.clearLocal(); if (S.room) S.room.stop(); S.room = null; S.game = null; showTitle(); };
    };
  };
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

  // ================= TITLE BACKGROUND: the skyline under two kinds of light =================
  let raf = null;
  function startTitle() {
    const cv = $('#titleBg'), c = cv.getContext('2d'), r = Art.srand(3);
    const towers = Array.from({ length: 44 }, (_, i) => ({ x: i / 44 + r() * 0.01, w: 0.014 + r() * 0.03, h: 0.12 + r() * 0.32, seed: r() }));
    const t0 = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = () => {
      const t = still ? 0 : (performance.now() - t0) / 1000, dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#18283C'); g.addColorStop(1, '#102033'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const gl = c.createRadialGradient(w * 0.1, h, 10, w * 0.1, h, w * 0.75); gl.addColorStop(0, 'rgba(242,165,65,.32)'); gl.addColorStop(1, 'rgba(242,165,65,0)'); c.fillStyle = gl; c.fillRect(0, 0, w, h);
      const gm = c.createRadialGradient(w * 0.92, h, 10, w * 0.92, h, w * 0.75); gm.addColorStop(0, 'rgba(169,211,245,.26)'); gm.addColorStop(1, 'rgba(169,211,245,0)'); c.fillStyle = gm; c.fillRect(0, 0, w, h);
      for (const tw of towers) {
        const x = tw.x * w, bw = tw.w * w, bh = tw.h * h, y = h - bh, warm = tw.x < 0.5;
        c.fillStyle = '#0f1e30'; c.fillRect(x, y, bw, bh);
        const rr = Art.srand(Math.floor(tw.seed * 1e6));
        for (let yy = y + 6; yy < h - 4; yy += 9) for (let xx = x + 3; xx < x + bw - 3; xx += 6) { const q = rr(); if (q < 0.28) { c.fillStyle = warm ? `rgba(242,165,65,${0.4 + 0.35 * Math.sin(t * 0.8 + q * 30)})` : 'rgba(169,211,245,.7)'; c.fillRect(xx, yy, 2.5, 3); } }
      }
      if (!still) raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(raf); loop();
  }
  function stopTitle() { cancelAnimationFrame(raf); }
  startTitle();
  var cont = Saves.mountContinue($('#title .panel'), { local: sv => resumeLocal(sv.payload), room: code => { document.querySelector('.mode[data-mode="online"]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  window.__sn = { S, SN, commit, ME, startLocal, get map() { return MAP; } };
})();
