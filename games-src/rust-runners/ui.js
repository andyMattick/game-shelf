/* Rust Runners — lobby, turn controls, dice, sheets, bots and online rooms. */
(function () {
  'use strict';
  const RR = window.RR, A = window.RRArt, Snd = window.MMSound, Net = window.GameNet, Help = window.RRHelp;
  const GAME_ID = 'rust-runners';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PETS = Object.keys(RR.TEAMS);
  const color = pet => RR.TEAMS[pet].color;
  const petCache = {};
  function petImg(pet, px) { const k = pet + px; if (petCache[k]) return petCache[k]; const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.translate(px / 2, px / 2 + px * 0.05); A.drawPet(c, pet, 0, 0, px * 0.33, color(pet), {}); return (petCache[k] = cv.toDataURL()); }
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dieEl(tag, v, cls) { const d = el(tag, 'die' + (cls ? ' ' + cls : '')); for (let i = 0; i < 9; i++) d.appendChild(el('i', PIPS[v].includes(i) ? 'on' : '')); d.setAttribute('aria-label', 'Die showing ' + v); return d; }
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };

  // Fast bots (menu): skip the step-by-step replay of everyone's picks. Off by default, remembered on this device.
  const fastBots = () => !!store.get('rr:fastBots', false);
  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { shown: null, mode: null, game: null, room: null, doc: null, viewer: null, sel: null, die: null, pick: null, droneMode: false, droneTgt: null, acting: false, botT: null, lastTurnKey: null, bannerDue: false, overShown: false, reported: false };
  const prof = Object.assign({ name: '', pet: 'dog' }, store.get('arcade:profile', {}));
  if (!RR.TEAMS[prof.pet]) prof.pet = 'dog';
  const saveProf = () => store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name, pet: prof.pet }));
  const myName = () => (prof.name || RR.TEAMS[prof.pet].name).slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= LOBBY =================
  function renderPets(taken) {
    const box = $('#petPick'); box.innerHTML = '';
    for (const k of PETS) {
      const b = el('button', 'pet' + (prof.pet === k ? ' on' : '') + (taken && taken.includes(k) && prof.pet !== k ? ' taken' : ''), `<img alt="" src="${petImg(k, 108)}">${RR.TEAMS[k].name}`);
      b.style.setProperty('--c', color(k)); b.setAttribute('aria-pressed', prof.pet === k);
      b.onclick = () => { prof.pet = k; saveProf(); renderPets(taken); $('#myName').placeholder = RR.TEAMS[k].name; if (S.room && S.doc && S.doc.status === 'lobby') updateSeat(); };
      box.appendChild(b);
    }
  }
  $('#myName').value = prof.name; $('#myName').placeholder = RR.TEAMS[prof.pet].name;
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); saveProf(); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') updateSeat(); });
  renderPets();
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  let botN = 2;
  const setBots = n => { botN = Math.max(1, Math.min(3, n)); $('#botN').textContent = botN; };
  $('#botMinus').onclick = () => setBots(botN - 1); $('#botPlus').onclick = () => setBots(botN + 1);
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, room codes only work between tabs in this browser.' : 'Online rooms are <b>ready</b>.';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };

  $('#startBots').onclick = () => { const order = [prof.pet, ...PETS.filter(k => k !== prof.pet)]; startLocal([{ name: myName(), pet: prof.pet }].concat(Array.from({ length: botN }, (_, i) => ({ pet: order[i + 1], bot: true, name: RR.TEAMS[order[i + 1]].name + ' (bot)' })))); };

  let seats = null;
  function renderSeats() {
    if (!seats) { const o = [prof.pet, ...PETS.filter(k => k !== prof.pet)]; seats = [{ name: myName(), pet: o[0], bot: false }, { name: RR.TEAMS[o[1]].name, pet: o[1], bot: false }]; }
    const box = $('#passSeats'); box.innerHTML = '';
    seats.forEach((s, i) => {
      const r = el('div', 'seat', `<button class="btn ghost" style="padding:0" aria-label="Change face"><img src="${petImg(s.pet, 80)}" alt=""></button><div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Driver name"></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>${seats.length > 2 ? '<button class="btn small ghost" data-x aria-label="Remove">✕</button>' : ''}`);
      r.style.setProperty('--c', color(s.pet));
      r.querySelector('input').oninput = e => (s.name = e.target.value);
      r.querySelector('button').onclick = () => { const used = seats.map(q => q.pet); const nx = PETS.find((k, j) => j > PETS.indexOf(s.pet) && !used.includes(k)) || PETS.find(k => !used.includes(k)); if (nx) { s.pet = nx; renderSeats(); } };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; renderSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { seats.splice(i, 1); renderSeats(); };
      box.appendChild(r);
    });
    $('#passAdd').disabled = seats.length >= 4;
  }
  $('#passAdd').onclick = () => { const used = seats.map(q => q.pet); const p = PETS.find(k => !used.includes(k)); seats.push({ name: RR.TEAMS[p].name, pet: p, bot: false }); renderSeats(); };
  $('#startPass').onclick = () => { if (seats.every(s => s.bot)) return toast('At least one driver needs to be a person.'); startLocal(seats.map(s => ({ name: s.name.trim() || RR.TEAMS[s.pet].name, pet: s.pet, bot: s.bot }))); };
  renderSeats();

  // ---- online rooms (shared kit) ----
  // Continue: a saved game on this device, or an online race you're seated in (replaces the old Rejoin button)
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; return RR.waitingFor(st).map(i => st.players[i]).filter(p => p && !p.bot).map(p => p.cid); };
  const cont = Saves.mountContinue($('#setup'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a race at home'; $('#joinCode').value = 'HOME'; }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), pet: prof.pet, bot: false }] }); });
      if (ok) return enterRoom(room);
      room.stop(); if (adapter.petWorld) return joinRoom('HOME');
    }
    toast('Could not reach the server. Try again in a moment.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });
  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc);
    const doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That race has already started. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 4) return false; if (d.seats.some(s => s.cid === ME)) return; const used = d.seats.map(s => s.pet); d.seats.push({ cid: ME, name: myName(), pet: used.includes(prof.pet) ? PETS.find(k => !used.includes(k)) : prof.pet, bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already racing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game = Help.view(d.game, -1); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { resetExplain(); if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; S.paused = false; S.pauseShown = false; S.game = null; room.start(1000); onDoc(room.doc); }
  const updateSeat = () => S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); if (!d.seats.some(q => q !== s && q.pet === prof.pet)) s.pet = prof.pet; });
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; const used = d.seats.map(s => s.pet); const pet = PETS.find(k => !used.includes(k)); d.seats.push({ cid: 'bot-' + pet, name: RR.TEAMS[pet].name + ' (bot)', pet, bot: true }); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); renderPets();
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.game = RR.newGame({ players: d.seats.map(s => ({ name: s.name, pet: s.pet, bot: s.bot, cid: s.cid })) }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    doc.seats.forEach(s => { const r = el('div', 'seat', `<img src="${petImg(s.pet, 80)}" alt=""><div class="nm">${esc(s.name)}</div><span class="tag">${s.cid === doc.host ? 'Host' : ''}${s.cid === ME ? (s.cid === doc.host ? ', you' : 'You') : ''}</span>${s.bot && doc.host === ME ? '<button class="btn small ghost" data-x aria-label="Remove bot">✕</button>' : ''}`); r.style.setProperty('--c', color(s.pet)); const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); }); box.appendChild(r); });
    for (let i = doc.seats.length; i < 4; i++) box.appendChild(el('div', 'seat', '<div class="nm" style="color:var(--muted);padding:9px 0">Open seat</div>'));
    const host = doc.host === ME;
    $('#startOnline').classList.toggle('hidden', !host); $('#addBot').classList.toggle('hidden', !host); $('#lobbyWait').classList.toggle('hidden', host); $('#startOnline').disabled = doc.seats.length < 2;
    renderPets(doc.seats.filter(s => s.cid !== ME).map(s => s.pet));
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { if (S.room) S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That race has already started. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online race', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // An online pause is part of the room: every screen shows it and nobody picks until someone resumes.
  const roomPaused = () => S.mode === 'online' && !!(S.doc && S.doc.paused);
  const isPaused = () => S.paused || roomPaused();
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to the race.'); refresh(); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); closeOverlay();
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the race' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can pick until someone presses Resume. You can leave and come back later: the race waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; S.mode = null; showTitle(); cont.render(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `${st.players.length} drivers · round ${st.round}, turn ${st.sub} of ${RR.TURNS}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); closeOverlay(); saveLocal(); Saves.flush();
    // one device, several people: hide the picker's dice and pick behind the sheet; a curtain comes back on resume
    if (multiHuman() && S.viewer != null) { S.viewer = null; S.sel = null; S.die = null; S.pick = null; S.droneMode = false; S.droneTgt = null; R.setState(st, null, null); renderHUD(false); }
    Saves.pauseSheet({ title: 'Paused', text: 'Your race is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; refresh(); scheduleBot(); },
      quit: () => { S.paused = false; S.game = null; showTitle(); cont.render(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    // the game holds every driver's locked-in pick; nothing on screen shows them until the reveal, and a resumed
    // one-device race always starts behind the hand-over curtain
    Saves.saveLocal({ v: 1, game: st }, { label: multiHuman() ? 'One-device race' : 'Race vs ' + (st.players.length - 1 === 1 ? 'a bot' : (st.players.length - 1) + ' bots'), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !p.game.players) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; }
    clearTimeout(S.botT); closeOverlay(); Saves.closePause();
    Object.assign(S, { mode: 'local', doc: null, paused: false, pauseShown: false, overShown: false, reported: false, lastTurnKey: null, viewer: null, sel: null, die: null, pick: null, droneMode: false, droneTgt: null, acting: false });
    resetExplain(); S.game = p.game; showGame(); if (R.forget) R.forget(); onState(); toast('Welcome back. Your race is just as you left it.');
  }

  // ================= GAME =================
  // Everyone plans at once: pick a die, a rig that hasn't driven this round, and where it goes, then Ready.
  // Picks stay hidden until everyone is in; then all rigs drive together.
  let R = null;
  const humans = st => st.players.filter(p => !p.bot);
  const multiHuman = () => S.mode === 'local' && humans(S.game).length > 1;
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new race?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(players, true));
    Snd.unlock(); resetExplain(); S.shown = null; S.paused = false; S.pauseShown = false; S.doc = null; Saves.closePause(); S.mode = 'local'; S.room = null; S.overShown = false; S.reported = false; S.viewer = null; S.lastTurnKey = null; S.game = RR.newGame({ players }); fillBots(); showGame(); onState(); }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) {
      const hooks = { onTap, idle: () => { refresh(); scheduleBot(); }, reveal: revealAnim, ram: ramSheet, toast, sound: k => Snd[k] && Snd[k](), win: () => {},
        stepwise: () => !fastBots(), isMine: pid => S.viewer != null && pid === S.viewer && mine(pid), seq: showSeq, hover: onHover, look: onLook };
      // the 3D highway, or the flat 2D one if WebGL isn't there (or ?view=2d)
      const want3D = window.RRRender3D && RRRender3D.supported() && !/[?&]view=2d/.test(location.search);
      if (want3D) { try { R = RRRender3D.Renderer($('#cv'), hooks); } catch (e) { console.warn('3D view failed, using 2D', e); R = null; } }
      if (!R) R = window.RRRender.Renderer($('#cv'), hooks);
      document.querySelectorAll('.cam3d').forEach(b => b.classList.toggle('hidden', !R.is3D));
    }
    else R.resize();
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); $('#curtain').classList.add('hidden'); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); cont.render(); }

  const mine = pid => pid != null && S.game.players[pid] && (S.mode === 'local' ? !S.game.players[pid].bot : !Watch.on && S.game.players[pid].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const curtainUp = () => !$('#curtain').classList.contains('hidden');
  const canPlan = () => { const st = S.game; return st && st.phase === 'plan' && S.viewer != null && mine(S.viewer) && RR.waitingFor(st).includes(S.viewer) && !S.acting && !R.busy() && !curtainUp() && !isPaused(); };

  // bots lock in as soon as a turn starts, while a person is still thinking (one device)
  function fillBots() {
    if (S.mode !== 'local') return;
    let st = S.game;
    for (let n = 0; n < 4 && st.phase === 'plan'; n++) {
      const w = RR.waitingFor(st); if (!w.some(pid => !st.players[pid].bot)) break; // only bots left: let the screen pace them
      const bots = w.filter(pid => st.players[pid].bot); if (!bots.length) break;
      const turn = st.turn;
      for (const pid of bots) if (st.turn === turn) st = RR.apply(st, pid, RR.botOrders(st, pid));
    }
    S.game = st;
  }
  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'plan' || isPaused()) return; // bots never pick while paused
    const bots = RR.waitingFor(st).filter(pid => st.players[pid].bot); if (!bots.length) return;
    if (S.mode === 'local') { if (RR.waitingFor(st).some(pid => !st.players[pid].bot)) return fillBots(), onState(); }
    else { let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 7000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; } if (!driver) return; }
    S.botT = setTimeout(() => { if (S.game !== st || isPaused()) return; if (R.busy()) return scheduleBot(); commit(bots[0], RR.botOrders(st, bots[0]), true); }, S.mode === 'local' ? 350 : 500);
  }

  function onState() {
    const st = S.game;
    if (S.mode === 'online') S.viewer = st.players.findIndex(p => p.cid === ME);
    else if (!multiHuman()) S.viewer = humans(st)[0].id;
    const tk = st.gid + ':' + st.turn;
    if (tk !== S.lastTurnKey) {
      S.lastTurnKey = tk; S.sel = null; S.die = null; S.pick = null; S.droneMode = false; S.droneTgt = null; if (S.card) hideCard();
      if (st.phase === 'plan' && !multiHuman()) S.bannerDue = true;
      if (R && R.ease) R.ease(); // a new turn: the camera comes back to your rigs (unless you're dragging it)
    }
    if (multiHuman() && st.phase === 'over') S.viewer = humans(st)[0].id;
    trackFlows(st);
    R.setState(st, S.viewer, null);
    saveLocal();
    refresh();
    scheduleBot();
  }
  // one device, several people: a curtain so nobody sees the others' picks
  function curtainCheck() {
    const st = S.game; if (!multiHuman() || st.phase !== 'plan' || R.busy() || curtainUp()) return false;
    const need = RR.waitingFor(st).filter(pid => !st.players[pid].bot);
    if (!need.length || (S.viewer != null && need.includes(S.viewer))) return false;
    const pid = need[0], p = st.players[pid];
    S.viewer = null;
    $('#curtainName').textContent = p.name; $('#curtainName').style.color = color(p.pet);
    $('#curtainText').textContent = `Round ${st.round}, turn ${st.sub} of ${RR.TURNS}. Pass the device to ${p.name}. Everyone else, look away while they pick!`;
    $('#curtain').classList.remove('hidden');
    $('#curtainBtn').onclick = () => { $('#curtain').classList.add('hidden'); Snd.unlock(); S.viewer = pid; S.sel = null; S.die = null; S.pick = null; S.droneMode = false; S.droneTgt = null; S.bannerDue = true; refresh(); R.ease && R.ease(); };
    return true;
  }

  // marks + HUD; called again whenever animations finish
  function refresh() {
    const st = S.game; if (!st) return;
    viewMemo.st = null; // the help reads a fresh view of this seat each time the screen is drawn
    if (curtainCheck()) { R.setState(st, null, null); renderHUD(false); renderCoach(false); renderAway(false); hideCard(); tourHi(); return; }
    if (S.bannerDue && !R.busy() && st.phase === 'plan') { S.bannerDue = false; banner(); }
    const can = canPlan();
    let marks = null, pickHL = null;
    if (can) {
      const hand = st.hands[S.viewer];
      if (S.die == null) S.die = [0, 1, 2].sort((a, b) => hand.dice[b] - hand.dice[a])[0];
      const movable = st.cars.filter(c => c.pid === S.viewer && c.state === 'run' && !c.moved && RR.moveOptions(st, c.id, S.die).length);
      if (S.sel == null || !movable.some(c => c.id === S.sel)) S.sel = movable.length ? movable.slice().sort((a, b) => a.row - b.row)[0].id : null;
      if (S.sel != null && !S.droneMode) {
        const car = st.cars[S.sel];
        marks = RR.moveOptions(st, S.sel, S.die).map(o => { const foe = RR.carsAt(st, o.row, o.col).filter(x => x.state === 'run' && x.pid !== S.viewer); return { row: o.row, col: o.col, bonus: o.bonus, crashes: o.crashes, path: o.path, ram: foe.length ? RR.winChance(car.size, foe[0].size) : 0 }; });
      }
      if (S.pick && S.pick.car != null) pickHL = S.pick;
    }
    R.setState(st, S.viewer, { marks, sel: can ? S.sel : null, drone: can && S.droneMode, pick: pickHL, droneTgt: can ? S.droneTgt : null, planning: can });
    renderHUD(can);
    if (!R.busy()) playFlows();
    renderCoach(can); renderAway(can); maybeTour(); tourHi();
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 500); }
  }

  function renderHUD(can) {
    const st = S.game;
    const wait = RR.waitingFor(st);
    const db = $('#drivers'); db.innerHTML = '';
    st.players.forEach(p => {
      const rigs = st.cars.filter(c => c.pid === p.id).map(c => `<i class="${c.state === 'wreck' ? 'w' : c.state === 'gone' ? 'g' : c.moved ? 'm' : ''}" title="${RR.RIG_NAMES[c.size]}${c.moved && c.state === 'run' ? ', drove this round' : ''}"></i>`).join('');
      const ready = st.phase === 'plan' && !p.out && !wait.includes(p.id);
      const d = el('div', 'drv' + (p.id === S.viewer && st.phase === 'plan' ? ' turn' : '') + (p.out ? ' out' : ''), `<img alt="" src="${petImg(p.pet, 60)}"><span>${esc(p.name)}</span><span class="rigs">${rigs}</span>${p.droneLeg < st.leg ? '<span class="dr" title="Drone ready">🛸</span>' : ''}${st.phase === 'plan' && !p.out ? `<span class="rd ${ready ? 'on' : ''}" title="${ready ? 'Ready' : 'Picking'}">${ready ? '✓' : '…'}</span>` : ''}`);
      d.style.setProperty('--c', color(p.pet)); db.appendChild(d);
    });
    // dice: your three for this turn
    const box = $('#dice'); box.innerHTML = '';
    const hand = S.viewer != null && mine(S.viewer) && !curtainUp() ? st.hands[S.viewer] : null;
    const myOrder = hand ? st.orders[S.viewer] : null;
    if (hand && st.phase === 'plan') {
      const pair = RR.pairDice(st, S.viewer);
      const chosen = myOrder ? myOrder.die : S.pick && S.pick.repair != null ? null : S.die;
      hand.dice.forEach((v, i) => {
        const inPair = (myOrder ? myOrder.repair != null : S.pick && S.pick.repair != null) && pair && pair.includes(i);
        const usable = can && st.cars.some(c => c.pid === S.viewer && c.state === 'run' && !c.moved && RR.moveOptions(st, c.id, i).length);
        const b = dieEl(can ? 'button' : 'div', v, (chosen === i || inPair ? 'sel' : '') + (myOrder && chosen !== i && !inPair ? ' used' : '') + (can && !usable ? ' blocked' : ''));
        if (can) b.onclick = () => { S.die = i; S.droneMode = false; if (S.pick && (S.pick.die !== i || S.pick.repair != null)) S.pick = null; refresh(); if (!usable) dieWhy(i); };
        box.appendChild(b);
      });
      if (hand.road) { const b = dieEl('div', hand.road, 'road'); b.title = 'Road die: added for a rig that starts on the road and stays on it (⚡ spaces)'; box.appendChild(b); }
    }
    // hint + main button
    const mb = $('#mainBtn'), hint = $('#hint');
    const where = `<small class="when">Round ${st.round} · turn ${st.sub} of ${RR.TURNS}</small>`;
    const names = ids => ids.map(id => `<b>${esc(st.players[id].name)}</b>`).join(', ');
    mb.classList.remove('done');
    if (st.phase === 'over') { hint.innerHTML = st.winner != null ? `<b>${esc(st.players[st.winner].name)}</b> wins the race.` : 'The race is over.'; mb.textContent = 'Menu'; mb.disabled = false; mb.onclick = () => gameOver(); }
    else if (curtainUp()) { hint.innerHTML = ''; mb.textContent = 'Ready'; mb.disabled = true; }
    else if (can) {
      const dv = hand.dice[S.die];
      if (S.droneMode) hint.innerHTML = '<b>Tap a rival rig</b> for the drone. It strikes before anyone drives and stuns the rig: no wreck, but it loses a drive.';
      else if (S.pick && S.pick.repair != null) hint.innerHTML = `Fixing your <b>${RR.RIG_NAMES[st.cars[S.pick.repair].size]}</b> with your pair. Tap <b>Ready</b>.`;
      else if (S.pick && S.pick.car != null) { const c = st.cars[S.pick.car]; hint.innerHTML = `Your <b>${RR.RIG_NAMES[c.size]}</b> drives ${S.pick.len}${S.pick.bonus ? ' ⚡' : ''}${S.pick.crashes ? ' (through a wreck!)' : ''}${S.pick.ram ? ` and rams if they're still there (${Math.round(S.pick.ram * 100)}%)` : ''}. Tap <b>Ready</b> to lock it in.`; }
      else if (S.sel == null) hint.innerHTML = RR.movable(st, S.viewer).length ? `No rig can use a <b>${dv}</b>. Try another die.` : 'None of your rigs can drive this turn.';
      else hint.innerHTML = `Pick where your <b>${RR.RIG_NAMES[st.cars[S.sel].size]}</b> goes with the <b>${dv}</b><span class="more">, or tap another die or rig. Each rig drives once a round</span>.`;
      hint.innerHTML = where + hint.innerHTML;
      mb.textContent = 'Ready'; mb.disabled = false;
      mb.onclick = () => {
        const act = Object.assign({ t: 'order' }, S.pick && S.pick.repair != null ? { repair: S.pick.repair } : S.pick && S.pick.car != null ? { car: S.pick.car, die: S.pick.die, row: S.pick.row, col: S.pick.col, bonus: S.pick.bonus } : { pass: true }, S.droneTgt != null ? { drone: S.droneTgt } : {});
        if (act.pass) confirmSheet('Sit this turn out?', RR.movable(st, S.viewer).length ? 'You haven\'t picked a move. Your rigs stay where they are this turn.' : 'None of your rigs can drive with these dice.', 'Lock in', () => commit(S.viewer, act));
        else commit(S.viewer, act);
      };
    } else if (myOrder) {
      hint.innerHTML = where + (myOrder.auto ? 'None of your rigs can drive this turn. ' : '') + (wait.length ? `${myOrder.auto ? '' : 'Locked in. '}Waiting for ${names(wait)}…` : 'Everyone is in!');
      mb.textContent = 'Ready ✓'; mb.disabled = true; mb.classList.add('done');
    } else {
      hint.innerHTML = R.busy() ? '' : where + (wait.length ? `Waiting for ${names(wait)}.` : '');
      mb.textContent = 'Ready'; mb.disabled = true;
    }
    // storm warning for your own rigs
    if (st.phase === 'plan' && S.viewer != null && mine(S.viewer) && !R.busy() && !curtainUp()) {
      const fc = RR.stormForecast(st, 2);
      const risky = st.cars.filter(c => c.pid === S.viewer && c.state !== 'gone' && fc.roundsLeft(c.row)).sort((a, b) => a.row - b.row);
      if (risky.length) {
        const c = risky[0], k = fc.roundsLeft(c.row), name = RR.RIG_NAMES[c.size] + (c.state === 'wreck' ? ' (wrecked)' : '');
        const when = fc.thisTurn(c.row) || (k === 1 && fc.lastInRound) ? 'at the end of this turn' : k === 1 ? `at the end of this round (${fc.turnsLeftInRound} turns)` : 'at the end of next round';
        const why = fc.pull > st.storm ? ' The leader is far ahead, so the storm is catching up fast.' : '';
        const moved = c.state === 'run' && c.moved ? ' It already drove this round.' : '';
        hint.innerHTML = `<span class="stormWarn">⚡ Storm: your <b>${name}</b> is swallowed ${when} unless it gets ahead of the stripes.${moved}${risky.length > 1 ? ` (${risky.length} of your rigs are in danger.)` : ''}${why}</span><br>` + hint.innerHTML;
      }
    }
    // tools
    const tools = $('#tools'); tools.innerHTML = '';
    if (can) {
      const dts = RR.droneTargets(st, S.viewer);
      if (dts.length) {
        if (S.droneTgt != null) { const k = st.cars[S.droneTgt]; const b = el('button', 'btn small tq', `🛸 ${esc(st.players[k.pid].name)}'s ${RR.RIG_NAMES[k.size]} ✕`); b.dataset.drone = 1; b.title = 'Call off the drone'; b.onclick = () => { S.droneTgt = null; refresh(); }; tools.appendChild(b); }
        else { const b = el('button', 'btn small tq', S.droneMode ? 'Cancel drone' : 'Add the drone'); b.dataset.drone = 1; b.onclick = () => { S.droneMode = !S.droneMode; refresh(); }; tools.appendChild(b); }
      } else if (st.cars.some(c => c.pid === S.viewer && c.state === 'run')) {
        const b = el('button', 'btn small blocked', '🛸 Drone'); b.dataset.drone = 1; b.setAttribute('aria-disabled', 'true'); b.title = 'Why can\'t I send the drone?';
        b.onclick = () => toastChk('Can\'t send the drone yet', Help.droneChecklist(myView(), S.viewer)); tools.appendChild(b);
      }
      const reps = RR.repairable(st, S.viewer);
      if (!reps.length && st.cars.some(c => c.pid === S.viewer && c.state === 'wreck')) {
        const b = el('button', 'btn small blocked', '🔧 Fix a rig'); b.dataset.fix = 1; b.setAttribute('aria-disabled', 'true'); b.title = 'Why can\'t I fix it?';
        b.onclick = () => toastChk('Can\'t fix a rig this turn', Help.fixChecklist(myView(), S.viewer)); tools.appendChild(b);
      }
      { const b = el('button', 'btn small', '⚖ Compare'); b.dataset.cmp = 1; b.title = 'Every rig with every die, side by side'; b.onclick = () => compareSheet(); tools.appendChild(b); }
      if (reps.length) { const pair = RR.pairDice(st, S.viewer); const b = el('button', 'btn small' + (S.pick && S.pick.repair != null ? ' on' : ''), `Fix a rig with your pair of ${hand.dice[pair[0]]}s`); b.dataset.fix = 1; b.onclick = () => { const set = id => { S.pick = { repair: id }; S.droneMode = false; refresh(); }; if (reps.length === 1) set(reps[0]); else pickSheet('Fix which rig?', 'Uses your turn: the fixed rig can drive next round.', reps.map(id => ({ label: RR.RIG_NAMES[st.cars[id].size], c: color(st.players[S.viewer].pet), fn: () => set(id) }))); }; tools.appendChild(b); }
      if (S.pick) { const b = el('button', 'btn small ghost', 'Clear pick'); b.onclick = () => { S.pick = null; refresh(); }; tools.appendChild(b); }
    }
    renderRigs(can);
    // log (desktop)
    const lg = $('#log'); lg.innerHTML = '';
    st.log.slice().reverse().slice(0, 40).forEach(l => { const d = el('div', '', esc(l.t)); if (l.who != null && st.players[l.who]) d.style.setProperty('--c', color(st.players[l.who].pet)); lg.appendChild(d); });
  }

  // ---------- my rigs: a strip at the side of the board; tap one to fly the camera there (and pick it if it can drive) ----------
  function rigsOwner() { const st = S.game; if (!st || curtainUp()) return null; if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; } return S.viewer; }
  function renderRigs(can) {
    const box = $('#myRigs'), st = S.game, pid = rigsOwner();
    if (pid == null || !st.players[pid]) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.classList.remove('hidden'); box.innerHTML = '';
    const P = st.players[pid]; box.style.setProperty('--c', color(P.pet));
    const plan = st.phase === 'plan';
    st.cars.filter(c => c.pid === pid).sort((a, b) => a.size - b.size).forEach(c => {
      const [cls, icon, word] = c.state === 'gone' ? ['g', '🌩️', 'gone'] : c.state === 'wreck' ? ['w', '💥', 'wrecked'] : !plan ? ['', '', ''] : c.stun && c.moved ? ['m', '💫', 'stunned'] : c.moved ? ['m', '✓', 'moved'] : ['r', '•', 'waiting'];
      if (S.rowShown[c.id] == null) S.rowShown[c.id] = c.row;
      const shownRow = Math.max(0, Math.round(S.rowShown[c.id]));
      const b = el('button', 'rig ' + cls + (can && S.sel === c.id ? ' on' : '') + (S.rowUp[c.id] ? ' up' : ''), `<img alt="" src="${petImg(P.pet, 56)}"><b class="sz">${c.size}</b><span class="tx"><b>${RR.RIG_NAMES[c.size]}</b><small>Row <span data-row="${c.id}">${shownRow}</span>${word ? ' · ' + (icon === '•' ? '' : icon + ' ') + word : ''}</small></span><span class="ph"><i>${icon}</i><span data-row="${c.id}">${shownRow}</span></span>`);
      b.dataset.car = c.id;
      b.setAttribute('aria-label', `${RR.RIG_NAMES[c.size]}, row ${Math.max(0, c.row)}${word ? ', ' + word : ''}. Show it.`);
      b.onclick = () => rigTap(c.id);
      box.appendChild(b);
    });
    if (!R.busy()) tickRows();
  }
  function rigTap(id) {
    Snd.unlock(); const st = S.game, c = st && st.cars[id]; if (!c || !R) return;
    if (canPlan() && c.pid === S.viewer && c.state === 'run' && !c.moved) {
      const d = RR.moveOptions(st, id, S.die).length ? S.die : [0, 1, 2].find(i => RR.moveOptions(st, id, i).length);
      if (d != null) { if (S.pick && S.pick.car !== id) S.pick = null; S.die = d; S.sel = id; S.droneMode = false; R.ease && R.ease(); refresh(); return; } // the planning camera frames it and where it can go
    }
    if (R.focusCar) R.focusCar(id);
  }
  // the step-by-step reveal, shown in the dash where your own dice usually are
  function showSeq(info) {
    const bar = $('#seqBar'), st = S.game;
    if (window.__rrSeqLog) window.__rrSeqLog.push(info ? { stage: info.stage, pid: info.pick ? info.pick.pid : info.move.pid, turn: st && st.turn } : null); // tests read this
    if (!info || !st) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    const p = info.pick, pid = p ? p.pid : info.move.pid, P = st.players[pid]; if (!P) return;
    const you = S.viewer != null && pid === S.viewer && mine(pid), who = you ? 'You' : esc(P.name.replace(' (bot)', '')) + (P.bot ? ' <small>(bot)</small>' : '');
    const rigOf = id => RR.RIG_NAMES[st.cars[id].size];
    let what = '';
    if (info.stage === 'pass') what = p.auto ? 'can\'t drive this turn' : 'waits this turn';
    else if (info.stage === 'dice') what = p.kind === 'repair' ? 'uses a pair…' : 'picks a die…';
    else if (p && p.kind === 'repair') what = `fixes the <b>${rigOf(p.car)}</b> 🔧`;
    else if (info.stage === 'pick') what = `<b>${rigOf(p.car)}</b> → ${p.path ? p.path.length : p.die + (p.road || 0)} rows${p.road ? ' ⚡' : ''}`;
    else { const m = info.move; what = `<b>${rigOf(m.car)}</b> drives${m.path.length ? ' ' + m.path.length : ''}${m.bonus ? ' ⚡' : ''}`; }
    if (p && p.drone != null && info.stage !== 'dice' && info.stage !== 'drive' && st.cars[p.drone]) { const k = st.cars[p.drone], yours = k.pid === S.viewer && mine(k.pid); what += ` <span class="dr">+ 🛸 ${yours ? 'your' : esc(st.players[k.pid].name.replace(' (bot)', '')) + '\'s'} ${rigOf(k.id)}</span>`; }
    bar.innerHTML = `<div class="who"><img alt="" src="${petImg(P.pet, 64)}"><div><div class="nm">${who}</div><div class="what">${what}</div></div></div><div class="dice"></div><div class="ctl"><small>${info.stage === 'drive' ? 'Driving' : 'Pick'} ${info.i + 1} of ${info.n}</small><button class="btn small" id="seqSkip" title="Skip the rest of the replay (or tap the road to skip one step)">Skip ▸▸</button></div>`;
    bar.style.setProperty('--c', color(P.pet));
    const dbox = bar.querySelector('.dice');
    if (p && p.dice) {
      const use = p.kind === 'move' ? [p.dieIdx] : p.kind === 'repair' && p.pair ? p.pair : [];
      p.dice.forEach((v, i) => dbox.appendChild(dieEl('div', v, use.includes(i) ? 'sel' : 'used')));
      if (p.road) { dbox.appendChild(el('span', 'plus', '+')); dbox.appendChild(dieEl('div', p.road, 'road sel')); }
    }
    bar.querySelector('#seqSkip').onclick = () => R && R.skip && R.skip(true);
    bar.classList.remove('hidden');
  }

  function onTap(hits) {
    Snd.unlock();
    const st = S.game; if (!st) return;
    // a tap on a rig shows its card; a tap on empty road closes it
    const info = () => { const c = hits.find(h => h.kind === 'car'); if (c) showCard(c.data.id, S.ptr[0], S.ptr[1], true); else hideCard(); };
    if (!hits.length) hideCard();
    if (!canPlan()) return info();
    for (const h of hits) {
      if (h.kind === 'mark') { const m = h.data; hideCard(); S.pick = { car: S.sel, die: S.die, row: m.row, col: m.col, bonus: m.bonus, path: m.path, crashes: m.crashes, ram: m.ram, len: m.path.length }; Snd.step && Snd.step(); if (m.crashes) toast(`Crash roll: you need 4+ for each wreck (${m.crashes}), or this rig is wrecked.`); refresh(); return; }
      if (h.kind === 'car') {
        const c = h.data;
        if (S.droneMode) { if (c.pid !== S.viewer && c.state === 'run') { S.droneTgt = c.id; S.droneMode = false; toast(`Drone set: stuns it on a ${c.size} or higher (${Math.round((7 - c.size) / 6 * 100)}%). It strikes before anyone drives.`); refresh(); } else toastChk('The drone can\'t go there', Help.droneChecklist(myView(), S.viewer, c.id)); return; }
        if (c.pid === S.viewer && c.state === 'run') { const chk = Help.driveChecklist(myView(), S.viewer, c.id, S.die); if (!chk.ok) { showCard(c.id, S.ptr[0], S.ptr[1], true); return toastChk(`Your ${RR.RIG_NAMES[c.size]} can't drive with the ${st.hands[S.viewer].dice[S.die]}`, chk); } hideCard(); S.sel = c.id; if (S.pick && S.pick.car !== c.id) S.pick = null; refresh(); return; }
        if (c.pid === S.viewer && c.state === 'wreck') { showCard(c.id, S.ptr[0], S.ptr[1], true); const chk = Help.fixChecklist(myView(), S.viewer, c.id); return chk.ok ? toast('Two of your dice match: tap the Fix button to repair it.') : toastChk(`Your ${RR.RIG_NAMES[c.size]} is wrecked`, chk); }
        return info();
      }
    }
  }

  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (isPaused()) { if (!isBot) toast('The race is paused.'); return; }
    const err = RR.checkOrders(st, pid, act); if (err) { if (!isBot) toast(err); return; }
    if (!isBot) { Snd.key && Snd.key(); S.away = null; hideCard(); }
    if (S.mode === 'local') {
      S.game = RR.apply(st, pid, act);
      if (S.game.turn !== st.turn || S.game.phase !== 'plan') fillBots();
      if (multiHuman()) S.viewer = null; // next person behind the curtain
      return onState(); // onState saves the game
    }
    // online: orders are independent, so add them to whatever the latest game is
    S.acting = !isBot; const gid = st.gid, turn = st.turn;
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || d.game.turn !== turn || RR.checkOrders(d.game, pid, act)) return false; d.game = RR.apply(d.game, pid, act); });
      if (!ok && !isBot) toast(S.doc && S.doc.paused ? 'The race is paused.' : 'Could not send your pick. Try again.');
    } finally { S.acting = false; refresh(); }
  }

  // ================= the game explains itself (help.js) =================
  // Everything here reads one seat's view (Help.view): never a rival's dice or secret pick.
  Object.assign(S, { tour: null, tourAsked: null, card: null, ptr: [120, 120], rowShown: {}, rowUp: {}, rowAnim: null, flowPrev: null, flowSeq: 0, pendingFlows: [], flowLog: [], away: null, awayClosed: false });
  function resetExplain() {
    if (S.rowAnim) cancelAnimationFrame(S.rowAnim);
    Object.assign(S, { card: null, rowShown: {}, rowUp: {}, rowAnim: null, flowPrev: null, flowSeq: 0, pendingFlows: [], away: null, awayClosed: false });
    if (S.tour) { S.tour = null; $('#coach').classList.add('hidden'); }
    hideCard();
  }
  // the seat the help speaks to: the driver picking now, or your own seat
  const mePid = () => (S.viewer != null && S.game && mine(S.viewer) && !curtainUp() ? S.viewer : rigsOwner());
  let viewMemo = { st: null, pid: null, v: null };
  function myView() { const st = S.game, pid = mePid(); const q = pid == null ? -1 : pid; if (viewMemo.st !== st || viewMemo.pid !== q) viewMemo = { st, pid: q, v: Help.view(st, q) }; return viewMemo.v; }
  $('#stage').addEventListener('pointerdown', e => { const r = $('#stage').getBoundingClientRect(); S.ptr = [e.clientX - r.left, e.clientY - r.top]; }, true);

  // ---- resource flows: every gain and loss of a turn is a beat once the rigs have driven ----
  // whose flows to tell: online your seat, vs bots the person; one device with several people tells no one's ("your")
  const flowPid = st => (S.mode === 'online' ? st.players.findIndex(p => p.cid === ME) : multiHuman() ? -1 : humans(st)[0].id);
  function trackFlows(st) {
    const seq = st.fx ? st.fx.seq || 0 : 0, fp = flowPid(st);
    if (S.flowPrev && S.flowPrev.gid === st.gid && seq > S.flowSeq) {
      const nv = Help.view(st, fp);
      S.pendingFlows.push(...Help.flows(S.flowPrev.v, nv, fp));
      const L = Help.away(S.flowPrev.v, nv, fp);
      if (L.length || S.pendingFlows.length) S.nextAway = { lines: L, turn: st.turn };
    }
    S.flowSeq = seq; S.flowPrev = { gid: st.gid, v: Help.view(st, fp) };
  }
  const FLOW_RANK = { swallowed: 9, crash: 8, 'ram-lost': 8, 'shot-at': 7, stunned: 7, 'ram-won': 6, shot: 5, drone: 5, fix: 5, recharge: 4, drive: 3, 'crash-ok': 2, storm: 1 };
  function playFlows() {
    if (!S.pendingFlows.length && !S.nextAway) return;
    const F = S.pendingFlows; S.pendingFlows = [];
    for (const f of F) { S.flowLog.push(f); if (S.flowLog.length > 80) S.flowLog.shift(); }
    // the three that matter most to you pop up; the rest wait in "What just happened" and the log
    F.filter(f => f.mine || f.kind === 'swallowed').sort((a, b) => (FLOW_RANK[b.kind] || 0) - (FLOW_RANK[a.kind] || 0)).slice(0, 3).forEach((f, i) => setTimeout(() => toast(f.text, 'flow'), i * 450));
    if (S.nextAway) { const mineL = F.filter(f => f.mine || f.kind === 'storm' || f.kind === 'swallowed').map(f => f.text); S.away = { lines: mineL.concat(S.nextAway.lines), turn: S.nextAway.turn }; S.awayClosed = false; S.nextAway = null; }
  }
  // the strip's row counters wait for the drive, then tick to the new row with a pulse
  function tickRows() {
    const st = S.game; if (!st || S.rowAnim) return;
    const todo = st.cars.filter(c => S.rowShown[c.id] != null && S.rowShown[c.id] !== c.row); if (!todo.length) return;
    const from = {}; todo.forEach(c => { from[c.id] = S.rowShown[c.id]; if (c.row > from[c.id]) S.rowUp[c.id] = true; });
    document.querySelectorAll('#myRigs .rig').forEach(b => { if (S.rowUp[b.dataset.car]) b.classList.add('up'); });
    const t0 = performance.now(), dur = 700;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      for (const c of todo) { S.rowShown[c.id] = k >= 1 ? c.row : from[c.id] + (c.row - from[c.id]) * k; document.querySelectorAll(`#myRigs [data-row="${c.id}"]`).forEach(e => { e.textContent = Math.max(0, Math.round(S.rowShown[c.id])); }); }
      if (k < 1) S.rowAnim = requestAnimationFrame(step); else { S.rowAnim = null; setTimeout(() => { S.rowUp = {}; document.querySelectorAll('#myRigs .rig.up').forEach(b => b.classList.remove('up')); }, 900); }
    };
    S.rowAnim = requestAnimationFrame(step);
    setTimeout(() => { if (S.rowAnim) { cancelAnimationFrame(S.rowAnim); S.rowAnim = null; for (const c of todo) S.rowShown[c.id] = c.row; renderRigs(canPlan()); } }, dur + 400); // a background tab pauses frames
  }
  // on a wide screen the coach card and "What just happened" sit over the road log, so the board stays clear
  const wide = () => window.matchMedia && matchMedia('(min-width: 980px)').matches;
  function placeAside(box) { const host = wide() ? $('#side') : $('#stage'); if (box.parentElement !== host) host.appendChild(box); }
  function renderAway(can) {
    const box = $('#away'), st = S.game; placeAside(box);
    if (!st || !S.away || S.awayClosed || S.tour || R.busy() || curtainUp() || st.phase !== 'plan' || !can) { box.classList.add('hidden'); return; }
    const L = S.away.lines, show = L.slice(0, 5);
    box.innerHTML = `<h5>What just happened <button aria-label="Close">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}${L.length > show.length ? `<p style="color:var(--muted)">and ${L.length - show.length} more in the road log</p>` : ''}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(can); };
    box.classList.remove('hidden');
  }

  // ---- the 💡 line ----
  const coachOn = () => !Watch.on && store.get('rr:coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, pid = S.viewer;
    const show = coachOn() && st && st.phase === 'plan' && pid != null && mine(pid) && !curtainUp() && !R.busy() && !isPaused();
    const a = show ? Help.advice(myView(), pid)[0] : null;
    $('#dock').classList.toggle('coached', !!a); // on a phone the hint drops its general reminder while the 💡 line shows
    if (!a) { box.classList.add('hidden'); box.dataset.text = ''; return; }
    if (box.dataset.text !== a.text || box.classList.contains('hidden')) {
      box.innerHTML = `<button class="go2"><span>💡 ${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
      box.dataset.text = a.text;
      box.querySelector('.go2').onclick = () => { const sp = box.querySelector('.go2 span'); if (sp && sp.scrollHeight > sp.clientHeight + 2) toast('💡 ' + a.text); adviceGo(a); }; // a phone shows 2 lines: the whole tip pops up too
      box.querySelector('.x').onclick = () => { store.set('rr:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
    }
    box.dataset.k = a.k; box.classList.remove('hidden');
  }
  // tapping the line picks that rig and die (or the fix, or aims the drone) and flies the camera there
  function adviceGo(a) {
    const st = S.game; if (!st) return; Snd.unlock();
    const can = canPlan();
    if (a.k === 'fix' && can && RR.repairable(st, S.viewer).includes(a.car)) { S.pick = { repair: a.car }; S.droneMode = false; R.focusCar && R.focusCar(a.car); refresh(); toast('Fix picked. Tap Ready to lock it in.'); return; }
    if (a.k === 'drone' && can && a.target != null) { S.droneMode = true; R.focusCar && R.focusCar(a.target); refresh(); const r = $('#stage').getBoundingClientRect(); setTimeout(() => showCard(a.target, r.width / 2, r.height * 0.3, true), 350); return; }
    if (a.car != null && a.die != null && can) { S.sel = a.car; S.die = a.die; S.pick = null; S.droneMode = false; R.ease && R.ease(); refresh(); toast(`${RR.RIG_NAMES[st.cars[a.car].size]} and the ${st.hands[S.viewer].dice[a.die]} picked: tap a glowing space.`); return; }
    const id = a.target != null ? a.target : a.car;
    if (id != null) { R.focusCar && R.focusCar(id); const r = $('#stage').getBoundingClientRect(); setTimeout(() => showCard(id, r.width / 2, r.height * 0.3, true), 350); return; }
    toast(a.text);
  }

  // ---- checklists: a blocked action says what it still needs ----
  function toastChk(title, c) {
    const box = $('#toasts'), n = el('div', 'toast chk', `<b>${esc(title)}</b>${c.items.map(i => `<span class="${i.ok ? 'y' : 'n'}">${esc(i.text)}</span>`).join('')}`);
    box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); Snd.bad && Snd.bad();
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 6500);
    return n;
  }
  function dieWhy(i) {
    const st = S.game, v = myView(), dv = st.hands[S.viewer].dice[i];
    const items = st.cars.filter(c => c.pid === S.viewer && c.state !== 'gone').sort((a, b) => a.size - b.size).map(c => { const k = Help.driveChecklist(v, S.viewer, c.id, i); return { ok: k.ok, text: `${k.ok ? '✓' : '✗'} ${RR.RIG_NAMES[c.size]}: ${k.ok ? 'can drive with it' : k.first.replace(/^✗ /, '')}` }; });
    toastChk(`No rig can use the ${dv}`, { items });
  }

  // ---- real choices: every rig with every die, side by side ----
  function compareSheet() {
    const st = S.game; if (!canPlan()) return;
    const v = myView(), rows = Help.choices(v, S.viewer), h = st.hands[S.viewer];
    const head = `<tr><th></th>${h.dice.map(d => `<th>The ${d}</th>`).join('')}</tr>`;
    const body = rows.map(r => `<tr><th class="r">${esc(r.name)}<small>row ${Math.max(0, r.row)}</small></th>${r.cells.map(c => `<td><button data-car="${r.car}" data-die="${c.die}" class="${c.ok ? '' : 'no'}${S.sel === r.car && S.die === c.die ? ' on' : ''}">${esc(c.ok ? c.text : '✗ ' + c.text)}</button></td>`).join('')}</tr>`).join('');
    const o = overlay(`<div class="plate sheet" style="width:min(660px,calc(100% - 16px))"><h2>Compare your choices</h2><p>Every rig with every die: the furthest it gets and what it risks.${h.road ? ` The road die (${h.road}) adds on for a rig that starts on the road and stays on it ⚡.` : ''} Tap one to pick it, then tap where it goes.</p><table class="cmp">${head}${body}</table><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-close>Close</button></div></div>`);
    o.querySelectorAll('.cmp td button').forEach(b => b.onclick = () => {
      const car = +b.dataset.car, die = +b.dataset.die, cell = rows.find(r => r.car === car).cells[die]; if (!cell.ok) return;
      closeOverlay(o); S.sel = car; S.die = die; S.pick = null; S.droneMode = false; R.ease && R.ease(); refresh();
    });
  }

  // ---- cards: hover (mouse), tap, or long press any rig ----
  function showCard(id, x, y, pinned) {
    const st = S.game; if (!st || !st.cars[id]) return; const pid = mePid(), q = pid == null ? -1 : pid;
    const c = Help.card(q === mePid() || q === -1 ? myView() : Help.view(st, q), q, id); if (!c) return hideCard();
    const box = $('#card'), car = st.cars[id];
    box.style.setProperty('--c', color(st.players[car.pid].pet));
    box.innerHTML = `<h4>${esc(c.title)}</h4>${c.lines.map(l => `<p class="${/^This turn:|^Its drone|^Could |^Can drive|^Already|^Stunned/.test(l) ? 'i' : /⚠/.test(l) ? 'danger' : ''}">${esc(l)}</p>`).join('')}`;
    box.classList.remove('hidden'); box.dataset.car = id; S.card = { id, pinned: !!pinned };
    const sr = $('#stage').getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight;
    let left = x + 16, top = y + 16;
    if (left + w > sr.width - 6) left = x - w - 16; if (left < 6) left = Math.max(6, (sr.width - w) / 2);
    if (top + hh > sr.height - 6) top = y - hh - 16; if (top < 6) top = 6;
    box.style.left = left + 'px'; box.style.top = top + 'px';
  }
  function hideCard() { const b = $('#card'); if (b) { b.classList.add('hidden'); b.dataset.car = ''; } S.card = null; }
  function onHover(hits, x, y) { if (S.card && S.card.pinned) return; const c = hits.find(h => h.kind === 'car'); if (c) showCard(c.data.id, x, y, false); else hideCard(); }
  function onLook(hits, x, y) { const c = hits.find(h => h.kind === 'car'); if (c) showCard(c.data.id, x, y, true); else hideCard(); }

  // ---- the guided first race: coach cards on the real board ----
  const tourList = () => Help.TOUR;
  function maybeTour() {
    const st = S.game; if (!st || S.tour || store.get('rr:tour', '') === 'done' || S.tourAsked === st.gid || !canPlan() || $('#overlayRoot').children.length) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && canPlan()) { if ($('#overlayRoot').children.length) { S.tourAsked = null; return; } startTour(); } }, 700); // a sheet you opened stays open: the tour waits for it
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; closeOverlay(); hideCard(); S.tour = { i: 0 }; renderTour(); }
  function endTour(msg) { S.tour = null; store.set('rr:tour', 'done'); const c = $('#coach'); c.classList.add('hidden'); c.innerHTML = ''; tourHi(); if (msg) toast(msg); refresh(); }
  function renderTour() {
    const T = tourList(), t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach'), last = t.i === T.length - 1;
    box.innerHTML = `<p><span class="tt">${esc(step.title)}</span>${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="btn small ghost sk" data-skip>Skip tour</button><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂ Back</button><button class="btn small go" data-next>${last ? 'Done ✓' : 'Next ▸'}</button></div>`;
    placeAside(box); box.dataset.step = step.id; box.classList.remove('hidden', 'low');
    // "Try it now": the step moves on by itself once you pick where a rig goes
    t.armed = step.wait === 'act' && canPlan() && !S.pick;
    box.querySelector('[data-skip]').onclick = () => endTour('Tour skipped. Replay it from the ☰ menu or How to play.');
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (last) endTour('Tour done. The 💡 line keeps suggesting moves.'); else { t.i++; renderTour(); } };
    if (step.fly === 'storm' && R && R.focusRow && S.game) R.focusRow(Math.max(0, S.game.storm + 3));
    else if (step.fly === 'rigs' && R) { if (R.snap) R.snap(); else R.recenter(); }
    renderAway(canPlan()); tourHi();
  }
  // the step's target glows; the card moves to the other end of the board if it would cover its own target
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const T = tourList(), step = T[t.i]; if (!step) return;
    // while the rigs drive (the reveal) the card steps aside, so the road can be watched and tapped; it comes back after
    $('#coach').classList.toggle('hidden', !!(R && R.busy()) || curtainUp());
    if (step.wait === 'act' && t.armed && S.pick) { t.armed = false; if (t.i < T.length - 1) { t.i++; return renderTour(); } }
    if (!step.target) return; const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0); if (!e) return; e.classList.add('coachHi');
    const box = $('#coach'), r = e.getBoundingClientRect();
    box.classList.remove('low'); const a = box.getBoundingClientRect();
    if (a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom) box.classList.add('low');
  }

  // ---------- sheets and animations ----------
  function revealAnim(f) {
    Snd.dice && Snd.dice();
    const st = S.game;
    const tray = $('#rollTray'); tray.innerHTML = '';
    tray.style.setProperty('--c', '#f2e6cf');
    tray.appendChild(el('div', 't', 'Everyone drives!'));
    const grid = el('div', 'picks');
    for (const p of f.picks) {
      const P = st.players[p.pid], who = p.pid === S.viewer && mine(p.pid) ? 'You' : esc(P.name.replace(' (bot)', ''));
      const row = el('div', 'pk', `<img alt="" src="${petImg(P.pet, 56)}"><span class="nm">${who}</span>`);
      row.style.setProperty('--c', color(P.pet));
      if (p.kind === 'move') { row.appendChild(dieEl('div', p.die)); if (p.road) { row.appendChild(el('span', 'plus', '+')); row.appendChild(dieEl('div', p.road, 'road')); } row.appendChild(el('span', 'what', RR.RIG_NAMES[st.cars[p.car].size])); }
      else if (p.kind === 'repair') row.appendChild(el('span', 'what', '🔧 Fix'));
      else row.appendChild(el('span', 'what', p.auto ? 'Stuck' : 'Waits'));
      if (p.drone != null) row.appendChild(el('span', 'what', '🛸'));
      grid.appendChild(row);
    }
    tray.appendChild(grid);
    tray.classList.remove('show'); void tray.offsetWidth; tray.classList.add('show');
    grid.querySelectorAll('.die').forEach((d, i) => { d.style.animationDelay = (i * 0.07) + 's'; d.classList.add('tumble'); });
  }
  function ramSheet(f) {
    const st = S.game;
    const dice = f.rolls.map(x => { const c = st.cars[x.car], P = st.players[c.pid]; return `<div style="--c:${color(P.pet)}"><div class="die${x.car === f.winner ? '' : ' lost'}">${x.total}</div>${esc(P.name.replace(' (bot)', ''))}<small>${x.roll} + ${c.size}${x.stay ? ', was there' : ''}</small></div>`; }).join('');
    const W = st.players[st.cars[f.winner].pid];
    const o = overlay(`<div class="plate sheet" style="text-align:center"><h2>Ram!</h2><div class="ramDice">${dice}</div>${f.rerolls && f.rerolls.length ? '<p>Tie! They rolled again.</p>' : ''}<div class="big">${esc(W.name.replace(' (bot)', ''))} ${f.rolls.find(x => x.car === f.winner).stay ? 'holds the road' : 'wins'}</div></div>`, true);
    setTimeout(() => closeOverlay(o), 1500);
  }
  function gameOver() {
    const st = S.game; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const w = st.winner != null ? st.players[st.winner] : null;
    const iWon = w && mine(w.id) && (S.mode === 'online' || humans(st).length === 1);
    const o = overlay(`<div class="plate sheet" style="text-align:center">${w ? `<img src="${petImg(w.pet, 200)}" alt="" style="width:110px;height:110px"><h2 style="font-size:32px">${iWon ? 'You made it to Haven' : esc(w.name) + ' wins'}</h2><p>${esc(st.log[st.log.length - 1].t.replace(/^\S+\s/, '').replace(/ [^.!]*wins!$/, '').replace(/^.*standing!$/, 'The last driver with a rig still running.'))}</p>` : '<h2>Race over</h2>'}<div class="choices" id="overBtns"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ''), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Race again', () => { closeOverlay(); startLocal(st.players.map(p => ({ name: p.name, pet: p.pet, bot: p.bot }))); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); }
    else { if (isHost()) add('New race with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map(p => ({ cid: p.cid || 'bot-' + p.pet, name: p.name, pet: p.pet, bot: p.bot })); }); }, true); else add('Waiting for the host', () => {}); add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; showTitle(); cont.render(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }); }
    report(st);
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const order = st.players.map(p => ({ p, best: Math.max(-1, ...st.cars.filter(c => c.pid === p.id && c.state !== 'gone').map(c => c.row)) })).sort((a, b) => (b.p.id === st.winner) - (a.p.id === st.winner) || b.best - a.best);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humans(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: order.map((o, i) => ({ name: o.p.name, cid: S.mode === 'online' ? (o.p.bot ? null : o.p.cid) : (o.p.bot ? null : (o.p.id === humans(st)[0].id ? ME : null)), bot: o.p.bot, local: mine(o.p.id), place: i + 1, won: o.p.id === st.winner, score: Math.max(0, o.best) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  function banner() { const st = S.game, b = $('#banner'); const p = S.viewer != null ? st.players[S.viewer] : null; b.textContent = st.sub === 1 ? `Round ${st.round}: everyone drives` : `Turn ${st.sub} of ${RR.TURNS}`; b.style.setProperty('--c', p ? color(p.pet) : '#e8742a'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); if (S.mode !== 'local') Snd.turn(); }
  function overlay(html, noBackdrop) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!noBackdrop && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function pickSheet(title, text, opts) {
    const o = overlay(`<div class="plate sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="choices"></div><div class="row" style="margin-top:12px;justify-content:flex-end"><button class="btn ghost" data-close>Cancel</button></div></div>`);
    const box = o.querySelector('.choices');
    opts.forEach(op => { const b = el('button', 'choice', `<span>${esc(op.label)}${op.sub ? `<small>${esc(op.sub)}</small>` : ''}</span>`); if (op.c) b.style.setProperty('--c', op.c); b.onclick = () => { closeOverlay(o); op.fn(); }; box.appendChild(b); });
    return o;
  }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="plate sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn ghost" data-close style="flex:1">Not now</button><button class="btn go" id="yes" style="flex:1">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, cls === 'flow' ? 5000 : 3000); }

  const RULES = `<div class="plate sheet rules"><h2>How to play</h2>
    <p>Get any one of your three rigs to Haven first, or be the last driver with a rig still running. A storm chases the pack and swallows anything it reaches.</p>
    <h3>Everyone drives at once</h3><ul>
      <li>Each turn, every driver rolls three dice. In secret, pick <b>one</b> die and <b>one</b> rig, and tap where it goes. A rig drives exactly that many rows forward, straight or angling one lane at a time.</li>
      <li>Tap <b>Ready</b>. Picks stay hidden until everyone is ready. Then each driver's pick is shown in turn (their dice, the rig and where it's going), and the rigs drive one after another. Tap the road to skip a step, or <b>Skip</b> for the rest. Want it quicker? Turn on <b>Fast bots</b> in the menu.</li>
      <li>A round is three turns, and each rig drives once a round (a ✓ marks rigs that already drove). Choose which rig gets the big die!</li>
      <li>If a rig starts on the road, it can add the dark road die, as long as it stays on the road the whole way (marked ⚡).</li>
      <li>You plan on the board as it stands: you can't drive through a running rig. Driving into a wreck or rusty hulk needs a crash roll of 4 or more, or your rig is wrecked too. A space holds two rigs at most.</li></ul>
    <h3>Rams, shots and drones</h3><ul>
      <li><b>Ram:</b> when rival rigs end on the same space, each rolls a die and adds its size (Buggy 4, Pickup 5, Big Rig 6). The highest wins and the others are wrecked. Ties go to a rig that was already there; rigs that rolled in together roll again.</li>
      <li><b>Shoot:</b> a rig that stops right behind a rival fires at it. Roll higher than its size to wreck it.</li>
      <li><b>Drone:</b> once per stretch of highway, add the drone to your pick. It strikes before anyone drives: roll the rig's size or higher to <b>stun</b> it. A stunned rig isn't wrecked, but it loses its drive this round (or next round, if it already drove). 💫 marks a stunned rig.</li>
      <li><b>Fix:</b> if two of your dice match, you can spend your turn fixing a wrecked rig instead of driving.</li></ul>
    <h3>Finding your rigs</h3><ul><li>Your three rigs sit at the side of the board with their row and whether they've moved this round (✓ moved, waiting, 💥 wrecked). Tap one to fly the camera to it; if it can drive, it's picked too.</li><li>🎯 brings the camera back to your rigs. It also comes back by itself when your turn starts. Drag to turn the view, pinch or +/− to zoom.</li></ul>
    <h3>The storm</h3><ul><li>It creeps forward at the end of every round and never falls more than ${RR.STORM_GAP} rows behind the lead rig. The map strip on the right shows where everyone is.</li><li>Striped bands show the rows it will swallow: red by the end of this round, orange next round, yellow the round after. A ⚡ badge on a rig counts the rounds it has left.</li></ul>
    <h3>Help on screen</h3><ul><li>The <b>guided tour</b> shows you around in your first race.</li><li>The <b>💡 line</b> under the road suggests a good next move, with the numbers. Tap it to pick that rig and die. ✕ turns it off; the ☰ menu turns it back on.</li><li><b>Hover or tap any rig</b> (or press and hold) for its card: its size, its row, the storm, and for a rival what it can do this turn. A bot's card says how often it drives that rig, worked out over every roll it could have. It never sees anyone's real dice.</li><li><b>⚖ Compare</b> puts every rig with every die side by side. A grey button or die tells you why when you tap it.</li><li>After each turn, a note shows what you gained or lost, the row counters tick up, and <b>What just happened</b> sums up everyone's picks.</li></ul>
    <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn small" id="rTour">Replay the guided tour</button><button class="btn go" data-close>Got it</button></div></div>`;
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-open=rules]')) return;
    const o = overlay(RULES);
    o.querySelector('#rTour').onclick = () => { closeOverlay(o); if (S.game && !$('#game').classList.contains('hidden')) startTour(); else { store.set('rr:tour', ''); toast('The tour starts in your next race.'); } };
  });
  $('#menuBtn').onclick = () => {
    const o = overlay(`<div class="plate sheet"><h2>Menu</h2><div class="choices"><button class="choice" id="mS">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button>${S.room ? `<button class="choice">Room code: <b style="margin-left:6px">${S.room.code}</b></button>` : ''}<button class="choice" id="mC">Follow the action</button>${S.game && S.game.phase !== 'over' ? '<button class="choice" id="mTour">Replay the guided tour</button>' : ''}<button class="choice" id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: <b style="margin-left:6px">${coachOn() ? 'on' : 'off'}</b></button><button class="choice" id="mF" aria-pressed="${fastBots()}">Fast bots: <b style="margin-left:6px">${fastBots() ? 'on' : 'off'}</b><small style="margin-left:8px;color:var(--muted)">${fastBots() ? 'everyone\'s picks show at once' : 'picks and drives show one by one'}</small></button>${S.game && S.game.phase !== 'over' ? `<button class="choice" id="mP">Pause</button><button class="choice" id="mL">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button class="choice" id="mE">${S.mode === 'online' ? 'Leave for good' : 'End this game'}</button>` : '<button class="choice" id="mL">Leave the race</button>'}${location.pathname.includes('/games/') ? '<a class="choice" href="../../index.html" style="text-decoration:none">Back to the arcade</a>' : ''}</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mS').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mC').onclick = () => { R.recenter(); closeOverlay(o); };
    const mT = o.querySelector('#mTour'); if (mT) mT.onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mCoach').onclick = () => { store.set('rr:coach', !coachOn()); closeOverlay(o); refresh(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mF').onclick = () => { store.set('rr:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: everyone\'s picks show at once.' : 'Fast bots off: you\'ll see each pick, then each rig drives in turn.'); };
    const quitNow = () => { clearTimeout(S.botT); if (S.room) S.room.stop(); S.room = null; S.doc = null; S.game = null; S.paused = false; S.pauseShown = false; Saves.closePause(); showTitle(); cont.render(); };
    const mP = o.querySelector('#mP'); if (mP) mP.onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mL').onclick = () => { closeOverlay(o); if (S.mode === 'local' && S.game && S.game.phase !== 'over') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } else if (S.room && S.game && S.game.phase !== 'over') toast('Rejoin from Continue on the start screen.'); quitNow(); };
    const mE = o.querySelector('#mE'); if (mE) mE.onclick = () => { closeOverlay(o); confirmSheet(S.mode === 'online' ? 'Leave this race for good?' : 'End this race?', S.mode === 'online' ? 'It comes off your Continue list. The others can keep racing.' : 'Your saved race is thrown away.', S.mode === 'online' ? 'Leave' : 'End it', () => { if (S.room) Saves.forgetRoom(S.room.code); else Saves.clearLocal(); quitNow(); }); };
  };
  $('#snapBtn').onclick = () => { if (!R) return; if (R.snap) R.snap(); else R.recenter(); };
  $('#zIn').onclick = () => R && R.zoom(1.25); $('#zOut').onclick = () => R && R.zoom(0.8);
  $('#rotL').onclick = () => R && R.rotate && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate && R.rotate(-Math.PI / 4);
  $('#viewBtn').onclick = () => { if (!R || !R.setAngle) return; const a = (R.angle + 1) % 3; R.setAngle(a); toast(['Low view: down on the road with the rigs.', 'Chase view. Drag to turn the highway.', 'High view: the road from above.'][a]); };
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeOverlay(); });

  // ================= TITLE SCENE: sunset highway, storm behind =================
  let raf = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'); const t0 = performance.now();
    const loop = () => {
      const t = (performance.now() - t0) / 1000, dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hz = h * 0.46;
      c.fillStyle = A.lg(c, 0, 0, 0, hz, ['#2b2a5a', '#7a3a5a', '#e8742a', '#ffc47a']); c.fillRect(0, 0, w, hz);
      c.fillStyle = A.rg(c, w * 0.5, hz, 10, w * 0.4, ['rgba(255,230,160,.9)', 'rgba(255,170,90,0)']); c.fillRect(0, 0, w, hz);
      c.fillStyle = '#ffd890'; c.beginPath(); c.arc(w * 0.5, hz + 6, Math.min(w, h) * 0.09, Math.PI, 0); c.fill();
      // mesas
      c.fillStyle = '#7a3a2a'; c.beginPath(); c.moveTo(0, hz); c.lineTo(0, hz - 50); c.lineTo(w * 0.08, hz - 54); c.lineTo(w * 0.12, hz - 92); c.lineTo(w * 0.26, hz - 92); c.lineTo(w * 0.3, hz - 40); c.lineTo(w * 0.36, hz); c.fill();
      c.beginPath(); c.moveTo(w * 0.62, hz); c.lineTo(w * 0.7, hz - 64); c.lineTo(w * 0.82, hz - 64); c.lineTo(w * 0.86, hz - 30); c.lineTo(w, hz - 36); c.lineTo(w, hz); c.fill();
      // ground + road to the horizon
      c.fillStyle = A.lg(c, 0, hz, 0, h, ['#c98d4e', '#d9a465', '#b9783e']); c.fillRect(0, hz, w, h - hz);
      c.fillStyle = '#2e2a2b'; c.beginPath(); c.moveTo(w * 0.49, hz); c.lineTo(w * 0.51, hz); c.lineTo(w * 0.85, h); c.lineTo(w * 0.15, h); c.fill();
      c.fillStyle = '#ffd45a'; for (let i = 0; i < 14; i++) { const z = ((i / 14) + t * 0.35) % 1, y = hz + (h - hz) * z * z, len = 6 + 40 * z * z, wd = 1 + 7 * z; c.fillRect(w * 0.5 - wd / 2, y, wd, len); }
      // storm wall rolling in from the bottom left
      const sy = h - 70 - Math.sin(t * 0.6) * 10;
      c.fillStyle = 'rgba(40,38,80,.92)'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 24) c.lineTo(x, sy + Math.sin(x / 50 + t * 2) * 14 + Math.sin(x / 17 - t * 3) * 6); c.lineTo(w, h); c.fill();
      if ((t % 4.2) < 0.12) { c.fillStyle = 'rgba(220,225,255,.25)'; c.fillRect(0, 0, w, h); }
      // a rig racing up the road
      c.save(); c.translate(w * 0.5 + Math.sin(t * 1.3) * w * 0.06, h - 150 + Math.sin(t * 2) * 4); c.scale(1.6, 1.6); A.drawRig(c, 5, '#ff5a4e', prof.pet, {}); c.restore();
      raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(raf); loop();
  }
  function stopTitle() { cancelAnimationFrame(raf); }
  startTitle();
  window.__rr = { S, RR, Help, commit, ME, get R() { return R; }, startLocal, refresh: () => refresh(), onState: () => onState(), startTour, endTour, showCard, hideCard, myView, onTap: h => onTap(h), canPlan: () => canPlan() };
})();
