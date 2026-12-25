/* Midnight Manor — screens, controls, turns, animations and online rooms. */
(function () {
  'use strict';
  const MM = window.MM, Art = window.MMArt, Snd = window.MMSound, Net = window.GameNet, Help = window.MMHelp;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PET_KEYS = Object.keys(MM.PETS);
  const petImg = (pet, px) => Art.cardArt('pet', pet, px || 120);
  const store = { get(k, d) { try { const v = localStorage.getItem('mm:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('mm:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, lastFx: 0, busyUntil: 0, select: null, acting: false, botT: null, lastTurnKey: null, overShown: false, logSeen: 0,
    // the game explains itself (help.js): the tour, the resource beats and their counters, "while you were away", the open card
    tour: null, tourAsked: null, prevV: null, flowQ: [], flowLog: [], flowNext: 0, hud: null, awayBuf: [], away: null, cardFor: null, cardHover: false, lpAt: 0 };
  const GAME_ID = 'midnight-manor';
  const arcadeProf = (() => { try { return JSON.parse(localStorage.getItem('arcade:profile')) || {}; } catch (e) { return {}; } })();
  const profile = { name: arcadeProf.name || store.get('name', ''), pet: MM.PETS[arcadeProf.pet] ? arcadeProf.pet : store.get('pet', 'dog') };
  const saveProfile = () => { try { const cur = JSON.parse(localStorage.getItem('arcade:profile') || '{}'); localStorage.setItem('arcade:profile', JSON.stringify(Object.assign(cur, { name: profile.name, pet: profile.pet }))); } catch (e) { /* storage blocked */ } };

  // ================= TITLE =================
  function renderPetPick(taken) {
    const box = $('#petPick'); box.innerHTML = '';
    for (const k of PET_KEYS) {
      const b = el('button', 'pet' + (profile.pet === k ? ' on' : '') + (taken && taken.includes(k) && profile.pet !== k ? ' taken' : ''), `<img alt="" src="${petImg(k)}">${MM.PETS[k].name}`);
      b.onclick = () => { profile.pet = k; store.set('pet', k); saveProfile(); renderPetPick(taken); if (!$('#myName').value) $('#myName').placeholder = MM.PETS[k].name; if (S.room && S.doc && S.doc.status === 'lobby') updateMySeat(); };
      box.appendChild(b);
    }
  }
  $('#myName').value = profile.name; $('#myName').placeholder = MM.PETS[profile.pet].name;
  $('#myName').addEventListener('input', () => { profile.name = $('#myName').value.trim(); store.set('name', profile.name); saveProfile(); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') updateMySeat(); });
  const myName = () => (profile.name || MM.PETS[profile.pet].name).slice(0, 14);
  renderPetPick();

  let mode = 'bots';
  document.querySelectorAll('.mode').forEach(b => b.onclick = () => { mode = b.dataset.mode; document.querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== mode)); });
  let botN = 2;
  document.querySelectorAll('#botCount button').forEach(b => b.onclick = () => { botN = +b.dataset.n; document.querySelectorAll('#botCount button').forEach(x => x.classList.toggle('on', x === b)); });

  $('#netLabel').innerHTML = adapter.kind === 'supabase' ? 'Online rooms: <b>ready</b>' : adapter.petWorld ? 'Playing inside <b>Pet World</b>' : adapter.kind === 'local' ? 'Online rooms aren\'t set up on this site yet. Room codes work between tabs in <b>this browser only</b>.' : 'Online rooms: <b>ready</b>';
  $('#soundToggle').textContent = Snd.on ? '🔊 Sound on' : '🔈 Sound off';
  $('#soundToggle').onclick = () => { $('#soundToggle').textContent = Snd.toggle() ? '🔊 Sound on' : '🔈 Sound off'; };

  // ---- vs bots
  $('#startBots').onclick = () => {
    const pets = [profile.pet, ...PET_KEYS.filter(k => k !== profile.pet)];
    const players = [{ name: myName(), pet: profile.pet }].concat(Array.from({ length: botN }, (_, i) => ({ pet: pets[i + 1], bot: true, name: MM.PETS[pets[i + 1]].name + ' 🤖' })));
    startLocal(players);
  };

  // ---- pass and play
  let passSeats = null;
  function defaultPass() { const pets = [profile.pet, ...PET_KEYS.filter(k => k !== profile.pet)]; return [{ name: myName(), pet: pets[0], bot: false }, { name: MM.PETS[pets[1]].name, pet: pets[1], bot: false }]; }
  function renderPass() {
    if (!passSeats) passSeats = defaultPass();
    const box = $('#passSeats'); box.innerHTML = '';
    passSeats.forEach((s, i) => {
      const row = el('div', 'seat');
      row.innerHTML = `<img src="${petImg(s.pet, 80)}" alt=""><div class="nm"><input value="${esc(s.name)}" maxlength="14"></div><button class="btn small ghost" data-t>${s.bot ? '🤖 Bot' : '👤 Human'}</button>${passSeats.length > 2 ? '<button class="btn small ghost" data-x>✕</button>' : ''}`;
      row.querySelector('input').oninput = e => { s.name = e.target.value; };
      row.querySelector('img').onclick = () => { const used = passSeats.map(q => q.pet); const nxt = PET_KEYS.find((k, j) => j > PET_KEYS.indexOf(s.pet) && !used.includes(k)) || PET_KEYS.find(k => !used.includes(k)); if (nxt) { s.pet = nxt; renderPass(); } };
      row.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; renderPass(); };
      const x = row.querySelector('[data-x]'); if (x) x.onclick = () => { passSeats.splice(i, 1); renderPass(); };
      box.appendChild(row);
    });
    $('#passAdd').disabled = passSeats.length >= 4;
  }
  $('#passAdd').onclick = () => { const used = passSeats.map(q => q.pet); const p = PET_KEYS.find(k => !used.includes(k)); passSeats.push({ name: MM.PETS[p].name, pet: p, bot: false }); renderPass(); };
  $('#startPass').onclick = () => { if (passSeats.every(s => s.bot)) { toast('At least one explorer needs to be a person.'); return; } startLocal(passSeats.map(s => ({ name: s.name.trim() || MM.PETS[s.pet].name, pet: s.pet, bot: s.bot }))); };
  renderPass();

  // ---- online
  // Continue card (saved games on this device and online rooms you're seated in) replaces the old single "Rejoin room" button
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const p = st.players[st.turn]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue($('#setupPanel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.mode[data-mode="online"]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const urlCode = new URLSearchParams(location.search).get('room');
  if (urlCode) { mode = 'online'; document.querySelector('.mode[data-mode="online"]').click(); $('#joinCode').value = urlCode.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.mode[data-mode="online"]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }

  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; d.code = code; d.host = ME; d.status = 'lobby'; d.game = null; d.seats = [{ cid: ME, name: myName(), pet: profile.pet, bot: false }]; d.created = Date.now(); });
      if (ok) { enterRoom(room); return; }
      room.stop();
      if (adapter.petWorld) { joinRoom('HOME'); return; }
    }
    toast('Could not reach the server. Try again in a moment.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });

  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) { toast('Type the 5-letter room code.'); return; }
    const room = Net.Room(adapter, code, onDoc);
    const doc = await room.refresh();
    if (!doc) { room.stop(); toast(room.offline ? 'Could not reach the server.' : 'No room with code ' + code + '.'); return; }
    if (doc.status === 'play') {
      if (doc.game && doc.game.players.some(p => p.cid === ME)) { enterRoom(room); return; }
      room.stop(); toast('That game has already started. Press Watch to see it.'); return;
    }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => {
        if (d.status !== 'lobby') return false;
        if (d.seats.some(s => s.cid === ME)) return;
        if (d.seats.length >= 4) return false;
        const used = d.seats.map(s => s.pet); let pet = profile.pet; if (used.includes(pet)) pet = PET_KEYS.find(k => !used.includes(k));
        d.seats.push({ cid: ME, name: myName(), pet, bot: false });
      });
      if (!ok) { room.stop(); toast('That room is full or already playing.'); return; }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { const v = Help.view(d.game, -1); d.game.seed = 0; d.game.players.forEach((p, i) => { p.hand = v.players[i].hand; p.clues = v.players[i].clues; }); d.game.chests = d.game.chests.map(c => MM.publicChest(c)); d.game.pile = d.game.pile.map(() => null); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) {
    if (S.room && S.room !== room) S.room.stop();
    S.room = room; S.mode = 'online';
    store.set('lastRoom', { code: room.code, at: Date.now() });
    room.start(1000);
    onDoc(room.doc, null);
  }
  async function updateMySeat() { await S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; const used = d.seats.filter(q => q !== s).map(q => q.pet); s.name = myName(); if (!used.includes(profile.pet)) s.pet = profile.pet; }); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; const used = d.seats.map(s => s.pet); const pet = PET_KEYS.find(k => !used.includes(k)); d.seats.push({ cid: 'bot-' + pet, name: MM.PETS[pet].name + ' 🤖', pet, bot: true }); });
  $('#leaveRoom').onclick = async () => { await leaveRoom(); };
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('lastRoom', null); Saves.forgetRoom(room.code); cont.render();
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); renderPetPick();
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied!'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false;
    if (d.seats.length < 2) { toast('Add a bot or wait for a friend to join.'); return false; }
    d.status = 'play'; d.game = MM.newGame({ players: d.seats.map(s => ({ name: s.name, pet: s.pet, bot: s.bot, cid: s.cid })) });
  });

  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden');
    $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    doc.seats.forEach(s => {
      const row = el('div', 'seat', `<img src="${petImg(s.pet, 80)}" alt=""><div class="nm">${esc(s.name)}</div>${s.cid === doc.host ? '<span class="tag">👑 Host</span>' : ''}${s.cid === ME ? '<span class="tag" style="background:rgba(227,185,91,.25)">You</span>' : ''}${s.bot && doc.host === ME ? '<button class="btn small ghost" data-x>✕</button>' : ''}`);
      const x = row.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(row);
    });
    for (let i = doc.seats.length; i < 4; i++) box.appendChild(el('div', 'seat', '<div style="width:40px;height:40px;border-radius:50%;border:2px dashed rgba(255,255,255,.2)"></div><div class="nm" style="color:var(--muted)">Open seat</div>'));
    const host = doc.host === ME;
    $('#startOnline').classList.toggle('hidden', !host); $('#addBot').classList.toggle('hidden', !host); $('#lobbyWait').classList.toggle('hidden', host);
    $('#startOnline').disabled = doc.seats.length < 2;
    renderPetPick(doc.seats.filter(s => s.cid !== ME).map(s => s.pet));
  }

  function onDoc(doc, prev) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return;
    S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); leaveRoom(); return; }
    if (doc.status === 'lobby') {
      if (!$('#game').classList.contains('hidden')) showTitle();
      if (!doc.seats.some(s => s.cid === ME)) { toast('You left the room.'); S.room && S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; }
      renderLobby(doc); return;
    }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That game has already started. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) { showGame(); S.lastFx = doc.game.fx ? doc.game.fx.seq : 0; } // don't replay moves made before this screen came in
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.lastFx = 0; S.overShown = false; S.logSeen = 0; S.reported = false; resetHelp(); } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online game', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }

  // ================= PAUSE, SAVE AND COME BACK =================
  const isPaused = () => !!(S.paused || (S.mode === 'online' && S.doc && S.doc.paused));
  const saveDetail = st => `round ${st.round} of ${MM.MAX_ROUNDS} · ${st.rooms.length} rooms`;
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  function onlinePause(doc) {
    if (!doc.paused || !doc.game || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game && doc.game.phase !== 'over') toast('Back to the manor.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the game waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; S.mode = null; showTitle(); cont.render(); }, quitLabel: 'Leave for now' });
  }
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; scheduleBot(); },
      quit: () => { S.paused = false; S.game = null; S.mode = null; showTitle(); cont.render(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const hs = st.players.filter(p => !p.bot).length, nb = st.players.length - hs;
    Saves.saveLocal({ v: 1, game: st, viewer: S.viewer }, { label: hs > 1 ? 'One-device game' : 'Manor vs ' + (nb === 1 ? 'a bot' : nb + ' bots'), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !p.game.players) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; }
    closeOverlay(); const pc = document.getElementById('passCover'); if (pc) pc.remove();
    S.mode = 'local'; S.paused = false; S.pauseShown = false; S.overShown = false; S.reported = false; S.logSeen = 0; S.select = null; S.lastTurnKey = null; S.acting = false; resetHelp();
    S.game = p.game; S.viewer = p.viewer != null && p.game.players[p.viewer] && !p.game.players[p.viewer].bot ? p.viewer : null;
    S.lastFx = p.game.fx ? p.game.fx.seq : 0; // don't replay moves (and their pick/target beats) from before the save
    showGame(); logShown = -1; onState();
    const st = S.game;
    // pass and play: whoever's turn it is gets the hand-over curtain first, so nobody else sees their cards
    if (humans().length > 1 && st.phase === 'play' && !st.players[st.turn].bot) showPassCover(st.turn);
    toast('Welcome back. The manor is just as you left it.');
  }

  // ================= GAME =================
  let R = null;
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new game?', 'You have a saved game on this device. A new one replaces it.', () => startLocal(players, true));
    Snd.unlock(); S.paused = false;
    S.mode = 'local'; S.room = null; S.lastFx = 0; S.overShown = false; S.reported = false; S.logSeen = 0; S.viewer = null; resetHelp();
    S.game = MM.newGame({ players });
    showGame(); onState(); saveLocal();
  }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden');
    stopTitleArt();
    if (!R) {
      // the 3D mansion when WebGL is there (?flat=1 forces the 2D view), the 2D drawing otherwise
      const use3D = window.MMRender3D && window.MMRender3D.supported() && !/[?&]flat=1/.test(location.search);
      R = (use3D ? window.MMRender3D : window.MMRender).Renderer($('#cv'), { onTap, area: myArea, onFloor: renderFloors, focusPid: () => (S.viewer != null ? S.viewer : S.game.turn), paused: () => isPaused(), seq: showSeq });
    } else R.resize();
    R.gid = null; // the next onState starts the renderer fresh (new game, resumed game, rejoined room)
    camBtns3D();
    S.lastFx = S.game ? S.game.fx.seq : 0; S.overShown = false;
  }
  function showTitle() {
    clearTimeout(S.botT); closeOverlay();
    $('#game').classList.add('hidden'); $('#title').classList.remove('hidden');
    startTitleArt();
  }

  const humans = () => S.game.players.filter(p => !p.bot);
  const mine = pid => S.mode === 'local' ? !S.game.players[pid].bot : !Watch.on && S.game.players[pid].cid === ME;
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);

  function computeViewer() {
    const st = S.game;
    if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME);
    const cur = st.players[st.turn];
    if (!cur.bot) return st.turn;
    if (S.viewer != null && !st.players[S.viewer].bot) return S.viewer;
    return humans()[0].id;
  }

  function highlights(st, v) {
    if (st.phase !== 'play' || st.turn !== v || st.pending || (R && R.busy())) return null;
    const L = MM.legal(st, v);
    const h = { move: [], open: [], search: {}, exit: false, chest: [], pick: [] };
    for (const a of L) {
      if (a.t === 'move' || a.t === 'passage') h.move.push(a.to);
      if (a.t === 'open') h.open.push({ room: st.players[v].room, side: a.side });
      if (a.t === 'search') (h.search[st.players[v].room] = h.search[st.players[v].room] || []).includes(a.obj) || h.search[st.players[v].room].push(a.obj);
      if (a.t === 'exit') h.exit = true;
      if (a.t === 'clue' && a.chest != null) h.chest.push(a.chest);
      if (S.select && a.t === 'clue' && a.card === S.select.card && a.to != null) h.pick.push(a.to);
    }
    if (S.select) { h.move = []; h.open = []; h.search = {}; }
    return h;
  }

  // the camera's "my area" on my turn: my room and the rooms I can walk to (🎯 and the start of each turn frame them)
  function myArea(pid) {
    const st = S.game; if (!st || st.phase !== 'play' || pid !== S.viewer || st.turn !== pid || !mine(pid)) return null;
    const me = st.players[pid], L = MM.legal(st, pid);
    return { me: me.room === 'out' ? 0 : me.room, rooms: L.filter(a => a.t === 'move' || a.t === 'passage').map(a => a.to).filter(x => x !== 'out') };
  }

  function onState() {
    const st = S.game; if (!st) return;
    if (S.tapPick && S.tapPickV !== st.v) hideTapPick(); // the game moved on: the chooser's choices are stale
    if (R.gid !== st.gid) { if (R.gid !== undefined && R.reset) R.reset(); R.gid = st.gid; }
    const prevViewer = S.viewer;
    S.viewer = computeViewer();
    const turnKey = st.round + ':' + st.turn;
    const turnChanged = turnKey !== S.lastTurnKey; S.lastTurnKey = turnKey;
    if (turnChanged) S.select = null;
    // pass-and-play privacy screen
    const multiHuman = S.mode === 'local' && humans().length > 1;
    if (multiHuman && st.phase === 'play' && !st.players[st.turn].bot && turnChanged && prevViewer != null && prevViewer !== st.turn) { showPassCover(st.turn); }
    // play every effect this screen hasn't shown yet, in order. They queue on the pawns before the new positions,
    // so a door is tried before the explorer walks through it and a search happens before a trapdoor drops them.
    const fresh = (st.fxq || [st.fx]).filter(f => f && f.seq > S.lastFx);
    const followTurn = turnChanged || fresh.some(f => f.pid === st.turn);
    // someone else's action (a bot, or another screen online) first shows what it picked and where it's going (beatInfo)
    for (const f of fresh) {
      const w = !!(f.beat && watching(f.pid) && R.intent);
      if (w) R.intent(f.pid, beatInfo(st, f));
      if (f.kind === 'roll' && f.from != null) { if (w) handleFx(f, true); R.doorWalk(f.pid, f.from, f.side, f.open && !f.wall, f.pid === S.viewer && mine(f.pid) ? 1.9 : 1.5); if (!w) handleFx(f); }
      else handleFx(f, w);
    }
    noteFlows(st, fresh, turnChanged);
    R.setState(st, S.viewer, highlights(st, S.viewer));
    if (followTurn && R.follow) R.focus(st.turn);
    if (turnChanged && st.phase === 'play') S.bannerFor = st.players[st.turn];
    renderHUD();
    if (turnChanged && st.phase === 'play' && st.turn === S.viewer && mine(st.turn)) Snd.turn();
    if (st.pending && st.turn === S.viewer && mine(st.turn) && !document.querySelector('.pendingSheet')) setTimeout(() => showPending(), Math.max(0, S.busyUntil - performance.now()));
    scheduleBot();
    if (st.phase === 'over' && !S.overShown) { S.overShown = true; setTimeout(showGameOver, Math.max(400, S.busyUntil - performance.now() + 300)); }
  }

  async function commit(pid, act) {
    if (S.acting) return;
    const st = S.game;
    if (isPaused()) { if (!st.players[pid].bot) toast('The game is paused.'); return; }
    if (!MM.isLegal(st, pid, act)) { const w = mine(pid) && Help.whyNot(myView(), pid, act); if (w) chkToast(w); else toast('That move isn\'t possible right now.'); return; }
    S.select = null;
    if (mine(pid) && !st.players[pid].bot) { hideCard(); if (act.t !== 'end') S.away = null; tourActed(); }
    if (S.mode === 'local') { S.game = MM.apply(st, pid, act); saveLocal(); onState(); return; }
    S.acting = true;
    const base = st.v, seed = st.gid;
    const optimistic = MM.apply(st, pid, act);
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.v !== base || d.game.gid !== seed) return false; d.game = optimistic; });
      if (!ok) toast(S.doc && S.doc.paused ? 'The game is paused.' : 'The manor shifted. Try that again.');
    } finally { S.acting = false; }
  }

  function scheduleBot() {
    clearTimeout(S.botT);
    const st = S.game; if (!st || st.phase !== 'play' || isPaused()) return;
    const p = st.players[st.turn]; if (!p.bot) return;
    let driver = isHost();
    if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 7000) { const firstHuman = st.players.find(q => !q.bot && q.cid); driver = firstHuman && firstHuman.cid === ME; }
    if (!driver) return;
    const wait = Math.max(0, S.busyUntil - performance.now()) + (st.pending ? 500 : 900);
    S.botT = setTimeout(() => {
      if (S.game !== st || isPaused()) return; if (R && R.busy()) return scheduleBot();
      if (R && Math.random() < 0.45) R.say(st.turn, ['Hmm…', 'Let me think…', 'Which way…', 'Ooh, what\'s this?'][Math.floor(Math.random() * 4)], 1);
      S.botT = setTimeout(() => { if (S.game !== st || isPaused()) return; const a = MM.botAction(st, st.turn); if (a) commit(st.turn, a); }, 700 + Math.random() * 500);
    }, wait);
  }

  // ---------- HUD ----------
  function renderFloors() {
    const st = S.game; if (!st || !R) return;
    const box = $('#floors'); box.innerHTML = '';
    [2, 1, 0].forEach(f => {
      const who = st.players.filter(p => (p.room === 'out' ? 1 : st.rooms[p.room].f) === f);
      const n = st.rooms.filter(r => r.f === f).length;
      const b = el('button', 'fbtn' + (R.floor === f ? ' on' : ''), `<span class="fn">${['Cellar', 'Ground', 'Upper'][f]}</span><span class="fl"><span class="n">${n}<span class="rw"> room${n === 1 ? '' : 's'}</span></span></span><span class="dots">${who.map(p => `<i style="background:${MM.PETS[p.pet].color}"></i>`).join('')}</span>`);
      b.title = `${['Cellar', 'Ground floor', 'Upper floor'][f]}: ${n} room${n === 1 ? '' : 's'}${who.length ? ', ' + who.map(p => p.name).join(', ') : ''}`; b.setAttribute('aria-pressed', String(R.floor === f));
      b.onclick = () => { R.setFloor(f); renderFloors(); };
      box.appendChild(b);
    });
  }

  function renderHUD() {
    const st = S.game, v = S.viewer;
    renderFloors();
    // players
    const pb = $('#players'); pb.innerHTML = '';
    st.players.forEach(p => {
      const c = el('div', 'pchip' + (st.turn === p.id && st.phase === 'play' ? ' turn' : ''));
      const hud = p.id === v && S.hud ? S.hud : null; // your own counters wait for the beat that changes them
      if (p.id === v && mine(v)) c.classList.add('me');
      c.innerHTML = `<img src="${petImg(p.pet, 72)}" alt=""><div><div>${esc(p.name)}${p.id === v && S.mode !== 'local' ? ' (you)' : ''}</div><div class="meta"><span data-g="hand">🃏${hud ? hud.hand : p.hand.length}</span><span data-g="clues">🔑${hud ? hud.clues : p.clues.length}</span>${p.carrying != null ? `<span class="chest" data-g="chest">🧰#${p.carrying + 1}</span>` : ''}${p.room === 'out' ? '<span>🌕</span>' : ''}</div></div>`;
      c.onclick = () => { if (R) { R.focus(p.id, true); const r = c.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(); showCard({ kind: 'pawn', data: { pid: p.id } }, Math.max(8, r.left - sr.left), 4); } };
      pb.appendChild(c);
    });
    // pips
    const pips = $('#pips'); pips.innerHTML = '';
    const catchingUp = R && R.busy();
    const myTurn = st.phase === 'play' && st.turn === v && mine(v) && !catchingUp;
    const n = Math.max(MM.ACTIONS_PER_TURN, st.actions);
    for (let i = 0; i < n; i++) pips.appendChild(el('div', 'pip' + (i < st.actions && st.phase === 'play' ? ' on' : '')));
    pips.style.opacity = myTurn ? 1 : 0.4;
    // hint
    const cur = st.players[st.turn];
    let hint;
    if (st.phase === 'over') hint = st.winner != null ? `<b>${esc(st.players[st.winner].name)}</b> escaped with the treasure!` : 'Midnight struck. The treasure stays hidden.';
    else if (catchingUp && S.seq) hint = `<b style="color:${S.seq.color}">${esc(st.players[S.seq.pid].name.replace(' 🤖', ''))}</b> ${S.seq.text}.`;
    else if (catchingUp) hint = 'Watching the others…';
    else if (!myTurn) hint = cur.bot ? `<b>${esc(cur.name)}</b> is exploring…` : `Waiting for <b>${esc(cur.name)}</b>…`;
    else if (S.select) hint = `<b>Pick a room</b> for your secret passage (use the floor buttons to switch floors). <a href="#" id="cancelSel" style="color:var(--cyan)">Cancel</a>`;
    else {
      const me = st.players[v];
      if (me.room === 'out') hint = 'You\'re on the front steps. <b>Tap the Foyer</b> to go back inside.';
      else if (me.carrying != null) hint = me.room === 0 ? `<b>Tap the front door</b> to carry Chest ${me.carrying + 1} outside and open it!` : `You have <b>Chest ${me.carrying + 1}</b>! Carry it to the Foyer and out the front door.`;
      else if (MM.legal(st, v).some(a => a.t === 'clue' && a.chest != null)) hint = '<b>Tap the chest</b> to try one of your keys.';
      else hint = 'Tap a <b>glowing door</b> to explore, a <b>room</b> to walk in, or <b>furniture</b> you hold a card for to search.';
    }
    $('#hint').innerHTML = hint;
    $('#seqSkip').classList.toggle('hidden', !(catchingUp && st.phase === 'play' && (S.seq || watching(st.turn))));
    const cs = $('#cancelSel'); if (cs) cs.onclick = e => { e.preventDefault(); S.select = null; onState(); };
    const endOff = !myTurn || !!st.pending; $('#endTurn').classList.toggle('off', endOff); $('#endTurn').setAttribute('aria-disabled', String(endOff)); // greyed, but a tap says why
    $('#endTurn').classList.toggle('gold', myTurn && st.actions > 0 && !MM.legal(st, v).some(a => a.t !== 'end' && a.t !== 'rummage'));
    renderHand();
    // side: chests + log
    const cb = $('#chestsBox'); cb.innerHTML = '';
    st.chests.forEach(c => {
      const t = el('div', 'chestTile' + (c.state === 'deck' ? '' : c.state === 'opened' ? ' gone' : ' found'), `<img src="${Art.cardArt('chest', 'c', 80)}" alt="" style="${c.state === 'deck' ? 'filter:grayscale(1) brightness(.5)' : ''}">#${c.id + 1}`);
      t.title = c.state === 'deck' ? 'Not found yet' : c.state === 'opened' ? (c.gold ? 'Gold!' : 'Cobwebs') : (c.state === 'room' ? 'In the ' + MM.roomName(st, c.room) : c.state === 'carried' ? 'Carried by ' + st.players.find(p => p.carrying === c.id).name : 'Dropped in the ' + MM.roomName(st, c.room)) + (c.tried.length ? '. Tried keys: ' + c.tried.join(', ') : '');
      cb.appendChild(t);
    });
    syncLog(true);
    renderCoach(); renderAway(); tourHi(); maybeTour();
  }

  function cardFace(c, big) {
    const k = c.slice(0, 2);
    const cls = 'card' + (big ? ' bigCard' : '');
    if (k === 'o:') return `<div class="${cls}"><img src="${Art.cardArt('o', c.slice(2), big ? 236 : 128)}" alt=""><div class="nm">${MM.OBJECTS[c.slice(2)]}</div></div>`;
    if (k === 's:') { const em = { magnifier: '🔍', swap: '🔄', pounce: '🐾', pickpocket: '🧤', sprint: '⚡' }[c.slice(2)]; return `<div class="${cls} special"><div class="em">${em}</div><div class="nm">${MM.SPECIALS[c.slice(2)].name}</div></div>`; }
    if (c === '?') return `<div class="${cls}"><div class="em">🂠</div><div class="nm">Hidden</div></div>`; // somebody watching sees how many, not which
    const kind = MM.clueKind(c);
    if (kind === 'key') return `<div class="${cls} key"><img src="${Art.cardArt('key', 'k', big ? 236 : 128)}" alt="" style="opacity:.55"><div class="num">${MM.keyNum(c)}</div><div class="nm">Key #${MM.keyNum(c)}</div></div>`;
    if (kind === 'chest') return `<div class="${cls} key"><img src="${Art.cardArt('chest', 'c', big ? 236 : 128)}" alt=""><div class="nm">Treasure Chest!</div></div>`;
    const em = { cobweb: '🕸️', lantern: '🏮', swap: '🕳️', pounce: '🌬️', passage: '🚪', stealT: '🦹', pickAll: '🫳' }[kind];
    return `<div class="${cls} clue"><div class="em">${em}</div><div class="nm">${MM.CLUES[kind].name}</div></div>`;
  }

  function renderHand() {
    const st = S.game, v = S.viewer, p = st.players[v];
    const box = $('#hand'); box.innerHTML = '';
    if (!p) return;
    const L = st.turn === v && st.phase === 'play' && mine(v) ? MM.legal(st, v) : [];
    const ready = c => L.some(a => a.card === c && a.t !== 'rummage');
    const groups = (arr) => { const m = new Map(); arr.forEach(c => m.set(c, (m.get(c) || 0) + 1)); return [...m.entries()]; };
    if (p.clues.length) {
      box.appendChild(el('div', 'handLabel', 'Clues'));
      groups(p.clues).sort().forEach(([c, n]) => { const w = el('button', '', cardFace(c)); const card = w.firstChild; card.classList.toggle('ready', ready(c)); if (n > 1) card.appendChild(el('span', 'ct', '×' + n)); card.onclick = () => openCard(c); box.appendChild(card); });
    }
    box.appendChild(el('div', 'handLabel', 'Search'));
    groups(p.hand).sort((a, b) => a[0].localeCompare(b[0])).forEach(([c, n]) => { const w = el('div', '', cardFace(c)); const card = w.firstChild; card.classList.toggle('ready', ready(c)); if (n > 1) card.appendChild(el('span', 'ct', '×' + n)); card.onclick = () => openCard(c); box.appendChild(card); });
    if (!p.hand.length) box.appendChild(el('div', '', '<span style="color:var(--muted);font-size:13px;padding:10px">No search cards</span>'));
  }

  function actLabel(st, a) {
    const P = i => esc(st.players[i].name);
    switch (a.t) {
      case 'search': return ['🔎', `Search the ${MM.OBJECTS[a.obj]}`, 'Draw a clue card'];
      case 'play': return a.card === 's:swap' ? ['🔄', `Trade a Search card with ${P(a.target)}`, 'You each give a random card'] : a.card === 's:pounce' ? ['🐾', `Pounce on ${P(a.target)}`, 'They lose 1 action on their next turn'] : a.card === 's:pickpocket' ? ['🧤', `Steal a Search card from ${P(a.target)}`, ''] : ['⚡', 'Use it now', 'Costs 1 action, gives 2'];
      case 'clue': if (a.chest != null) return ['🔓', `Try it on Chest ${a.chest + 1}`, ''];
        if (a.target != null) return ['🦹', `Snatch Chest ${st.players[a.target].carrying + 1} from ${P(a.target)}`, 'You get the key and the chest'];
        if (a.to != null) return ['🕳️', 'Open a secret passage…', 'Then tap any room on the map'];
        return ['🫳', 'Take a clue card from everyone in this room', 'Not in the Foyer'];
      case 'rummage': return ['🎒', 'Trade it in', 'Discard it and draw a new Search card (1 action)'];
    }
    return ['•', a.t, ''];
  }

  function openCard(c) { if (c === '?') return;
    Snd.card();
    const st = S.game, v = S.viewer;
    const L = st.turn === v && st.phase === 'play' && mine(v) && !st.pending ? MM.legal(st, v).filter(a => a.card === c) : [];
    const kind = c.startsWith('o:') ? null : c.startsWith('s:') ? MM.SPECIALS[c.slice(2)] : MM.CLUES[MM.clueKind(c)];
    const on = c.startsWith('o:') ? MM.OBJECTS[c.slice(2)] : ''; let desc = c.startsWith('o:') ? `Play it in a room with ${/s$/.test(on) ? '' : /^[AEIOU]/.test(on) ? 'an ' : 'a '}${on} to search there.` : kind.text;
    const sheet = overlay(`<div class="sheet">${cardFace(c, true).replace('class="card', 'class="card flip')}<h2 style="text-align:center">${MM.cardName(c)}</h2><p style="text-align:center">${desc}</p><div class="choices" id="cardActs"></div><div class="foot"><button class="btn ghost" data-close>Close</button></div></div>`);
    const box = sheet.querySelector('#cardActs');
    const seen = new Set();
    for (const a of L) {
      if (a.t === 'clue' && a.to != null) { if (seen.has('passage')) continue; seen.add('passage'); }
      const [ic, t, s] = actLabel(st, a);
      const b = el('button', 'choice', `<span style="font-size:22px">${ic}</span><span>${t}${s ? `<small>${s}</small>` : ''}</span>`);
      b.onclick = () => { closeOverlay(); if (a.t === 'clue' && a.to != null) { S.select = { card: c }; onState(); toast('Tap any room for your passage.'); } else commit(v, a); };
      box.appendChild(b);
    }
    if (!L.length) box.appendChild(el('div', 'chkBox', cardWhyHTML(c)));
  }

  // ---------- watching the others: what they picked, then where they're going (Andy, Nov 29, 2026) ----------
  // Fast bots (menu): skip the pick and target beats. Off by default, remembered on this device.
  const fastBots = () => !!store.get('fastBots', false);
  const watching = pid => !fastBots() && S.game && S.game.players[pid] && !mine(pid);
  const SIDE_NAME = { N: 'back', E: 'right', S: 'front', W: 'left' };
  const CARD_EM = { magnifier: '🔍', swap: '🔄', pounce: '🐾', pickpocket: '🧤', sprint: '⚡' };
  function beatInfo(st, f) {
    const b = f.beat, p = st.players[f.pid], who = n => st.players[n] ? st.players[n].name.replace(' 🤖', '') : '', rn = n => MM.roomName(st, n);
    const i = { t: b.t, color: MM.PETS[p.pet].color, room: b.r, to: b.to };
    if (b.t === 'move') Object.assign(i, { room: b.to, glyph: '👣', say: `To the ${rn(b.to)}!`, text: `walks to the <b>${esc(rn(b.to))}</b>` });
    else if (b.t === 'enter') Object.assign(i, { room: 0, glyph: '🚪', say: 'Back inside!', text: 'goes back into the <b>Foyer</b>' });
    else if (b.t === 'exit') Object.assign(i, { exit: true, glyph: '🌕', say: 'Out the front door!', text: 'heads <b>out the front door</b>' });
    else if (b.t === 'passage') Object.assign(i, { room: b.to, glyph: '🕳️', say: 'Through the passage!', text: `takes the secret passage to the <b>${esc(rn(b.to))}</b>` });
    else if (b.t === 'open') Object.assign(i, { side: b.side, glyph: '🚪', say: `Let's try the ${SIDE_NAME[b.side] || ''} door`, text: `tries the <b>${SIDE_NAME[b.side] || ''} door</b> of the ${esc(rn(b.r))}` });
    else if (b.t === 'search') Object.assign(i, { obj: b.obj, glyph: '🔎', say: `I'll search the ${MM.OBJECTS[b.obj]}`, text: `searches the <b>${esc(MM.OBJECTS[b.obj])}</b>` });
    else if (b.t === 'play') { const k = (b.c || '').slice(2), nm = MM.SPECIALS[k] ? MM.SPECIALS[k].name : 'a card'; Object.assign(i, { target: b.target, glyph: CARD_EM[k] || '✨', say: `${nm}${b.target != null ? ' on ' + who(b.target) : ''}!`, text: `plays <b>${esc(nm)}</b>${b.target != null ? ' on <b>' + esc(who(b.target)) + '</b>' : ''}` }); }
    else if (b.t === 'clue') {
      if (b.c === 'key') Object.assign(i, { chest: b.chest, glyph: '🗝️', say: `A key for Chest ${b.chest + 1}?`, text: `tries a key on <b>Chest ${b.chest + 1}</b>` });
      else if (b.c === 'passage') Object.assign(i, { room: b.to, glyph: '🕳️', say: 'A secret passage!', text: `opens a secret passage to the <b>${esc(rn(b.to))}</b>` });
      else if (b.c === 'stealT') Object.assign(i, { target: b.target, glyph: '🦹', say: `Grab the loot from ${who(b.target)}!`, text: `grabs the loot from <b>${esc(who(b.target))}</b>` });
      else Object.assign(i, { glyph: '🫳', say: 'Butterfingers!', text: 'plays <b>Butterfingers</b>' });
    } else if (b.t === 'rummage') Object.assign(i, { glyph: '🎒', say: 'Rummaging…', text: 'swaps a Search card' });
    else if (b.t === 'resolve') Object.assign(i, { target: b.target, glyph: '💨', say: b.target != null ? `To ${who(b.target)}!` : 'Nobody here…', text: b.target != null ? `picks <b>${esc(who(b.target))}</b>` : 'has nobody to reach' });
    else Object.assign(i, { say: '', text: 'takes a turn' });
    return i;
  }
  function showSeq(info) {
    if (info || !S.seq) S.seq = info; // the dock keeps saying what they're doing until the board is still
    (window.__mmSeqLog = window.__mmSeqLog || []).push(info ? { stage: info.stage, pid: info.pid, t: info.t, room: info.room, to: info.to, side: info.side, obj: info.obj, target: info.target, at: Math.round(performance.now()) } : null);
    if (S.game && R) renderHUD();
  }
  $('#seqSkip').onclick = () => { if (R && R.skip) R.skip(true); };

  // ---------- taps on the mansion ----------
  // Dec 12, 2026 (Andy: "The rooms are often too small and difficult to click on what I want"). The renderer gives
  // every target near the finger, each with its distance from it (0 = on its drawing; a small zone around each target
  // makes it at least 44 x 44 px). resolveTap keeps only the things the current step can use, so a tap on a room you
  // can walk to walks there even if a chest, a pet or furniture is drawn on it. If the finger is on exactly one usable
  // thing, that's the one; if two usable things could be meant, a small chooser asks (never a silent guess); with
  // nothing usable there, the tap shows the card of what is there, with the reason it can't be used.
  // what a hit can do right now. Things drawn in another room (its furniture, chest, door, stairs, a pet standing
  // there) count as that room: when you can walk there, a tap on them walks there ("prefer rooms you can move to")
  const roomOfHit = (st, h) => h.kind === 'obj' || h.kind === 'door' || h.kind === 'room' || h.kind === 'passage' ? h.data.room : h.kind === 'stairs' ? h.data.from : h.kind === 'front' ? 0 : h.kind === 'chest' ? (st.chests[h.data.chest] || {}).room : h.kind === 'pawn' ? (st.players[h.data.pid] || {}).room : null;
  function tapActs(st, v, h, L) {
    const me = st.players[v];
    const moveTo = to => { if (to == null) return []; if (me.room === 'out' && to === 0) return L.filter(x => x.t === 'enter'); const a = L.find(x => x.t === 'move' && x.to === to) || L.find(x => x.t === 'passage' && x.to === to); return a ? [a] : []; };
    if (S.select) { const to = h.kind === 'room' || h.kind === 'passage' ? h.data.room : null; return to == null ? [] : L.filter(x => x.t === 'clue' && x.card === S.select.card && x.to === to); }
    const own = roomOfHit(st, h) === me.room;
    if (h.kind === 'door' && own) return L.filter(x => x.t === 'open' && x.side === h.data.side);
    if (h.kind === 'front') { const a = L.filter(x => x.t === 'exit'); return a.length ? a : own ? [] : moveTo(0); }
    if (h.kind === 'chest') { const a = L.filter(x => x.t === 'clue' && x.chest === h.data.chest); if (a.length || own) return a; }
    if (h.kind === 'obj' && own) { const a = L.find(x => x.t === 'search' && x.obj === h.data.obj && x.card === 'o:' + h.data.obj) || L.find(x => x.t === 'search' && x.obj === h.data.obj); return a ? [a] : []; }
    if (h.kind === 'stairs') { const a = moveTo(h.data.room); if (a.length || own) return a; }
    if (h.kind === 'pawn' && own) return [];
    return moveTo(roomOfHit(st, h));
  }
  const actKey = a => a.t === 'open' ? 'open:' + a.side : a.t === 'exit' ? 'exit' : a.t === 'clue' && a.chest != null ? 'chest:' + a.chest : a.t === 'search' ? 'search:' + a.obj : a.t === 'enter' ? 'move:0' : a.t === 'clue' && a.to != null ? 'pick:' + a.to : 'move:' + a.to;
  // the usable things near the finger, one per action (the nearest hit for each), and the drawn thing in my room the
  // finger is on that can't be used (its card says why)
  const onDrawn = hits => (hits || []).map(h => h.d == null ? Object.assign({}, h, { d: 0 }) : h); // a hit without a distance is on its drawing
  function tapCandidates(hits) {
    hits = onDrawn(hits); const st = S.game, v = S.viewer;
    const myTurn = st && st.phase === 'play' && st.turn === v && mine(v) && !st.pending;
    const L = myTurn ? MM.legal(st, v) : [], valid = [];
    for (const h of hits || []) {
      const acts = myTurn ? tapActs(st, v, h, L) : []; if (!acts.length) continue;
      const k = actKey(acts[0]), o = valid.find(x => x.k === k);
      if (o) { if (h.d < o.h.d || (h.d === o.h.d && h.top && !o.h.top)) o.h = h; } else valid.push({ k, h, act: acts[0], acts });
    }
    const me = st && st.players[v];
    const thing = me && (hits || []).find(h => h.d === 0 && h.kind !== 'room' && h.kind !== 'pawn' && roomOfHit(st, h) === me.room && !valid.some(x => x.h === h));
    return { valid, thing, myTurn };
  }
  function resolveTap(hits) {
    hits = onDrawn(hits); const st = S.game, v = S.viewer; if (!st || !hits.length) return null;
    const { valid, thing, myTurn } = tapCandidates(hits);
    const onCore = valid.filter(x => x.h.d === 0), topCore = onCore.filter(x => x.h.top);
    const pick = x => ({ act: x.act, acts: x.acts, h: x.h });
    if (topCore.length === 1) return pick(topCore[0]);               // a key, a stair sign or a 👣 drawn on top: what the finger is on
    if (onCore.length === 1) return pick(onCore[0]);                 // the finger is on exactly one usable thing
    if (onCore.length > 1) return { choose: onCore };               // on two at once: ask
    if (valid.length && !thing) return valid.length === 1 ? pick(valid[0]) : { choose: valid.sort((a, b) => a.h.d - b.h.d) }; // near misses: forgiving, or ask
    // nothing usable under the finger: look at what is there (the old order: doors, then stairs and chests, ...)
    const look = hits.filter(h => h.d === 0); const me = st.players[v];
    for (const h of look) {
      if ((h.kind === 'obj' && me.room !== h.data.room) || (h.kind === 'room' && h.data.room === me.room && look.some(x => x.kind !== 'room'))) continue;
      return { h, look: h.kind === 'pawn' || h.kind === 'room' && h.data.room === me.room || !myTurn };
    }
    return null;
  }
  // do what one resolved target does (the chooser's buttons come here too)
  function tapDo(h, acts, at) {
    const st = S.game, v = S.viewer, me = st.players[v], a = acts[0];
    if (S.select) { commit(v, a); return; }
    if (h.kind === 'front' && me.carrying == null) { confirmSheet('Step outside?', 'You don\'t have a chest. Going outside uses an action and you\'ll need another to come back in.', () => commit(v, a)); return; }
    if (h.kind === 'chest' && acts.length > 1) { chooseSheet(`Chest ${h.data.chest + 1}`, 'Which key will you try?', acts.map(x => ({ icon: '🔑', label: `Key #${MM.keyNum(x.card)}`, act: x }))); return; }
    if (h.kind === 'obj' && a.card === 's:magnifier') { confirmSheet(`Search the ${MM.OBJECTS[h.data.obj]}?`, 'This uses your Magnifying Glass.', () => commit(v, a)); return; }
    commit(v, a);
    if ((a.t === 'move' || a.t === 'passage') && st.rooms[a.to] && st.rooms[a.to].f !== R.floor && h.kind === 'stairs') R.setFloor(st.rooms[a.to].f);
  }
  function hideTapPick() { const p = $('#tapPick'); if (p) p.remove(); const r = $('#tapRing'); if (r) r.remove(); S.tapPick = null; }
  // two usable things under one finger: a small chooser by the finger, each choice named the way the ⚖ list names it
  function tapPick(c, at) {
    hideTapPick(); hideCard();
    const st = S.game, stage = $('#stage');
    if (c.length > 4) { R.zoomAt && R.zoomAt(at[0], at[1], 2); toast('Zoomed in so you can pick. Tap again.'); return; }
    const ring = el('div', ''); ring.id = 'tapRing'; ring.style.left = at[0] + 'px'; ring.style.top = at[1] + 'px'; stage.appendChild(ring);
    const box = el('div', ''); box.id = 'tapPick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Which one?');
    box.innerHTML = '<div class="pq">Which one did you mean?</div>';
    for (const x of c) {
      const a = x.act, rn = id => esc(MM.roomName(st, id)), fl = id => { const r = st.rooms[id], m = st.players[S.viewer].room; return r && st.rooms[m] && r.f !== st.rooms[m].f ? (r.f > st.rooms[m].f ? 'Up the stairs' : 'Down the stairs') : ''; };
      const [ic, t, sub] = a.t === 'clue' && a.chest != null ? ['🔓', `Try a key on Chest ${a.chest + 1}`, x.acts.length > 1 ? `${x.acts.length} keys to choose from` : ''] : a.t === 'exit' ? ['🌕', 'Go out the front door', st.players[S.viewer].carrying != null ? 'Open your chest outside' : ''] : a.t === 'enter' ? ['🚪', 'Go back into the Foyer', ''] : a.t === 'move' ? ['👣', `Walk to the ${rn(a.to)}`, fl(a.to)] : a.t === 'passage' ? ['🕳️', `Take the secret passage to the ${rn(a.to)}`, ''] : a.t === 'open' ? ['🚪', `Open the ${SIDE_NAME[a.side] || ''} door`, 'Roll the door die: 4 in 6 open'] : a.t === 'clue' && a.to != null ? ['🕳️', `Put your passage in the ${rn(a.to)}`, ''] : actLabel(st, a);
      const b = el('button', '', `<span class="ic">${ic}</span><span>${t}${sub ? `<small>${sub}</small>` : ''}</span>`); b.type = 'button';
      b.onclick = () => { hideTapPick(); tapDo(x.h, x.acts, at); };
      box.appendChild(b);
    }
    const cx = el('button', 'cx', 'Cancel'); cx.type = 'button'; cx.onclick = hideTapPick; box.appendChild(cx);
    stage.appendChild(box);
    const sr = stage.getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight;
    let left = at[0] + 24, top = at[1] - hh / 2;
    if (left + w > sr.width - 6) left = at[0] - w - 24; if (left < 6) left = Math.max(6, Math.min(sr.width - w - 6, at[0] - w / 2));
    if (left < at[0] + 24 && left + w > at[0] - 24) top = at[1] + 30 + hh > sr.height - 6 ? at[1] - hh - 30 : at[1] + 30; // centred under or over the finger, never on it
    top = Math.max(6, Math.min(sr.height - hh - 6, top));
    box.style.left = left + 'px'; box.style.top = top + 'px';
    S.tapPick = c.map(x => x.k); S.tapPickV = st.v;
    box.style.pointerEvents = 'none'; setTimeout(() => { box.style.pointerEvents = ''; }, 380); // the browser's own click after the tap must not land on a choice
    (window.__mmPicks = window.__mmPicks || []).push(S.tapPick);
  }
  // returns true when the tap did something (acted, asked, skipped): a second tap then is never a double-tap zoom
  function onTap(hits, e) {
    Snd.unlock();
    const st = S.game; if (!st) return false;
    if (S.tapPick) { hideTapPick(); return true; }
    if (S.lpAt && performance.now() - S.lpAt < 1200) { S.lpAt = 0; return true; } // a long press only looks
    const at = tapAt(e);
    if (R.busy() && R.skip && st.phase === 'play' && watching(st.turn) || (R.busy() && S.seq)) { R.skip(false); return true; } // a tap skips one step of someone else's turn
    const v = S.viewer;
    const myTurn = st.phase === 'play' && st.turn === v && mine(v) && !st.pending && !S.acting && !R.busy();
    if (!myTurn) {
      if (R.busy() && st.turn === v && mine(v)) { toast('Hang on, the others are still moving.'); return true; }
      // not your turn: a tap looks (the card of whatever is there), it never acts
      const h = onDrawn(hits).find(x => x.d === 0); if (h) showCard(h, at[0], at[1]); else hideCard();
      return false;
    }
    const r = resolveTap(hits);
    if (S.select && !(r && r.act)) { toast('Pick a different room (not the Foyer or the room you\'re in).'); return true; }
    if (!r) { hideCard(); return false; }
    if (r.choose) { tapPick(r.choose, at); return true; }
    if (r.act && S.select) { commit(v, r.act); return true; }
    if (r.act) { tapDo(r.h, r.acts, at); return true; }
    const h = r.h;
    if (r.look) { showCard(h, at[0], at[1]); return false; }
    // the card says why, with the checklist
    const act = h.kind === 'door' ? { t: 'open', side: h.data.side, room: h.data.room } : h.kind === 'front' ? { t: 'exit' } : h.kind === 'chest' ? { t: 'clue', chest: h.data.chest } : h.kind === 'obj' ? { t: 'search', obj: h.data.obj, room: h.data.room } : (h.kind === 'room' || h.kind === 'passage' || h.kind === 'stairs') ? { t: 'move', to: h.data.room } : null;
    const w = act && Help.whyNot(myView(), v, act); showCard(h, at[0], at[1], w || undefined);
    return true;
  }

  // ---------- effects ----------
  function handleFx(f, later) {
    const st = S.game;
    if (!f || !f.seq || f.seq <= S.lastFx) return;
    S.lastFx = f.seq;
    const actor = f.pid;
    // a watched action's dice, bubbles and pop-ups wait on the explorer's queue, after its pick and target beats
    const gid = st.gid, run = fn => (later && R.then && actor != null ? R.then(actor, () => { if (S.game && S.game.gid === gid) fn(); }) : fn()); // skipped if the game was left meanwhile
    const isMe = actor === S.viewer && mine(actor);
    const p = st.players[actor];
    const name = p ? p.name.replace(' 🤖', '') : '';
    const tgt = f.target != null ? st.players[f.target].name.replace(' 🤖', '') : '';
    switch (f.kind) {
      case 'move': Snd.step(); break;
      case 'roll': run(() => rollDice(f, isMe)); break;
      case 'clue': {
        const room = f.room != null ? f.room : p.room;
        const face = f.clue === 'chest' ? 'chest' : f.secret && !isMe ? 'secret' : f.clue; // you see your own card face-up; others see a card back
        R.search(actor, room, f.obj, face, () => {
          if (f.clue === 'chest') { Snd.found(); R.burst(room, 'spark'); R.say(actor, isMe ? 'A treasure chest!' : `${name} found Chest ${f.chest + 1}!`, 1.8); }
          else if (f.clue === 'cobweb') { Snd.cobweb(); R.burst(room, 'dust'); R.say(actor, 'Just cobwebs.', 1.4); }
          else if (f.secret) { Snd.magic(); R.burst(room, 'magic'); R.say(actor, isMe ? MM.cardName(f.clue) + '!' : 'Pocketed something…', 1.6); }
          else { Snd.magic(); R.burst(room, 'magic'); }
          if (isMe) showClue(f.clue);
        });
        break;
      }
      case 'claim': R.tryKey(actor, f.chest, f.room, true, () => { Snd.key(); R.burstAtPawn(actor, 'gold'); if (isMe) toast(`🔓 Chest ${f.chest + 1} is yours! Get it out the front door.`); }); break;
      case 'nokey': R.tryKey(actor, f.chest, f.room, false, () => { Snd.nope(); if (isMe) toast(`❌ Key #${f.key} doesn't fit Chest ${f.chest + 1}.`); }); break;
      case 'reveal': run(() => showReveal(f)); break;
      case 'stealT': run(() => { Snd.magic(); R.burstAtPawn(actor, 'magic'); R.say(actor, `Grabbed ${tgt}'s key!`, 1.8); R.say(f.target, 'Hey! My chest!', 1.8); }); break;
      case 'steal': run(() => { Snd.magic(); R.burstAtPawn(actor, 'magic'); R.say(actor, tgt ? `Sticky paws on ${tgt}!` : 'Butterfingers!', 1.6); if (f.target != null) R.say(f.target, 'Hey!', 1.4); }); break;
      case 'swap': run(() => { Snd.card(); R.burstAtPawn(actor, 'magic'); R.say(actor, `Trade you, ${tgt}!`, 1.6); R.say(f.target, 'Switcheroo!', 1.4); }); break;
      case 'pounce': run(() => { Snd.magic(); R.burstAtPawn(f.target, 'spark'); R.say(actor, 'Pounce!', 1.4); R.say(f.target, 'Eek! I\'m all jumpy.', 1.6); }); break;
      case 'fall': run(() => { Snd.magic(); R.say(actor, 'Whoaaa, a trapdoor!', 1.6); }); break;
      case 'blown': run(() => { Snd.cobweb(); R.say(actor, 'Brrr! Blown back to the Foyer!', 1.8); }); break;
      case 'passage': run(() => { Snd.magic(); R.burstAtPawn(actor, 'magic'); R.say(actor, 'A secret passage!', 1.6); }); break;
      case 'sprint': run(() => { Snd.magic(); R.burstAtPawn(actor, 'spark'); R.say(actor, 'Second wind!', 1.4); }); break;
      case 'pickup': run(() => { Snd.key(); R.say(actor, 'Got it back!', 1.4); }); break;
      case 'rummage': run(() => { Snd.card(); R.say(actor, 'Rummaging for a better card…', 1.4); }); break;
      case 'midnight': Snd.sad(); break;
    }
  }

  // what each log line says to this player (their own secret finds in full), shown only once the board has caught up
  const lineText = l => (l.me && l.who === S.viewer && mine(l.who) ? l.me : l.t);
  let logShown = -1;
  function syncLog(force) {
    const st = S.game; if (!st || !R) return;
    if (R.busy() && !force) return;
    const upto = R.busy() ? logShown : st.log.length;
    if (upto === logShown && !force) return;
    logShown = Math.max(0, upto);
    const lines = st.log.slice(0, logShown);
    const ll = $('#logList'); ll.innerHTML = '';
    lines.slice().reverse().slice(0, 40).forEach(l => ll.appendChild(el('div', 'logLine' + (l.who === S.viewer ? ' mine' : ''), esc(lineText(l)))));
    const lastLine = lines[lines.length - 1];
    const tk = $('#ticker'), txt = lastLine ? lineText(lastLine) : '';
    if (tk.textContent !== txt) { tk.textContent = txt; tk.classList.add('show'); clearTimeout(S.tickT); S.tickT = setTimeout(() => tk.classList.remove('show'), 3500); } // a line about the last move, then it fades so the house is clear
  }
  let wasBusy = false;
  setInterval(() => {
    syncLog(false);
    if (!S.game || !R) return;
    const b = R.busy();
    if (!b && S.bannerFor) { turnBanner(S.bannerFor); S.bannerFor = null; }
    if (!b && S.seq) S.seq = null;
    if (b !== wasBusy) { wasBusy = b; R.setHighlights(highlights(S.game, S.viewer)); renderHUD(); if (!b && R.follow && myArea(S.viewer)) R.focus(S.viewer); }
    pumpFlows(b);
  }, 250);

  function turnBanner(p) {
    const b = $('#turnBanner'); if (!b) return;
    b.innerHTML = `<img alt="" src="${petImg(p.pet, 72)}"><span>${p.id === S.viewer && mine(p.id) ? 'Your turn' : esc(p.name.replace(' 🤖', '')) + ' is exploring'}</span>`;
    b.style.setProperty('--c', MM.PETS[p.pet].color);
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  function rollDice(f, isMe) {
    Snd.dice();
    const ov = overlay(`<div class="sheet" style="text-align:center"><div class="diceWrap"><div class="die" id="die">
      <div class="face f1"><span><b>🗝️</b>OPEN</span></div><div class="face f2"><span><b>🗝️</b>OPEN</span></div><div class="face f3"><span><b>🗝️</b>OPEN</span></div>
      <div class="face f4"><span><b>🗝️</b>OPEN</span></div><div class="face f5 stuck"><span><b>🔒</b>STUCK</span></div><div class="face f6 stuck"><span><b>🔒</b>STUCK</span></div></div></div>
      <div class="result" id="dieRes">&nbsp;</div></div>`, true);
    if (!isMe) { ov.classList.add('peek'); ov.querySelector('.sheet').insertAdjacentHTML('afterbegin', `<div class="peekWho">${esc(S.game.players[f.pid].name.replace(' 🤖', ''))} tries a door</div>`); }
    const die = ov.querySelector('#die');
    const faces = { 0: [0, 0], 1: [0, 180], 2: [0, -90], 3: [0, 90], 4: [-90, 0], 5: [90, 0] };
    const [rx, ry] = faces[f.roll];
    requestAnimationFrame(() => { die.style.transform = `rotateX(${rx + 720}deg) rotateY(${ry + 1080}deg)`; });
    const total = isMe ? 1900 : 1300;
    S.busyUntil = performance.now() + total + 200;
    setTimeout(() => {
      const res = ov.querySelector('#dieRes');
      if (!f.open) { res.innerHTML = '🔒 Stuck!'; Snd.stuck(); }
      else if (f.wall) { res.innerHTML = '🧱 A brick wall!'; Snd.stuck(); }
      else { const t = MM.TILES[S.game.rooms[f.room] ? S.game.rooms[f.room].tile : 0]; res.innerHTML = `🗝️ The ${t.name}!`; Snd.creak(); }
    }, 1100);
    setTimeout(() => { closeOverlay(ov); if (f.open && f.room != null && S.game.rooms[f.room]) { R.burst(f.room, 'spark'); if (R.follow) R.focusRoom(f.room); } }, total);
  }

  function showClue(clue) {
    const kind = MM.clueKind(clue);
    const txt = kind === 'key' ? `Keep it. Try it on any chest you find. Each key opens certain chests.` : MM.CLUES[kind].text;
    const ov = overlay(`<div class="sheet" style="text-align:center" data-close>${cardFace(clue, true).replace('class="card', 'class="card flip')}<h2>${MM.cardName(clue)}</h2><p>${txt}</p><button class="btn gold" data-close>OK</button></div>`);
    setTimeout(() => closeOverlay(ov), 4000);
  }

  function showPending() {
    const st = S.game, v = S.viewer; if (!st.pending || st.turn !== v) return;
    const L = MM.legal(st, v);
    const title = st.pending.kind === 'swap' ? '🕳️ Trapdoor!' : '🌬️ A cold draft!';
    const text = st.pending.kind === 'swap' ? 'You fall through a trapdoor. Choose an explorer to swap places with.' : 'The draft carries you away. Choose an explorer to join.';
    const sh = chooseSheet(title, text, L.filter(a => a.target != null).map(a => { const o = st.players[a.target]; return { img: petImg(o.pet, 72), label: o.name, sub: 'in the ' + MM.roomName(st, o.room), act: a }; }), true);
    sh.classList.add('pendingSheet');
  }

  function showReveal(f) {
    const st = S.game, p = st.players[f.pid];
    S.busyUntil = performance.now() + 4200;
    const ov = overlay(`<div class="sheet" style="text-align:center"><h2>${esc(p.name)} opens Chest ${f.chest + 1}…</h2><div class="revealStage"><canvas width="520" height="400"></canvas></div><div class="result" id="revRes">&nbsp;</div></div>`, true);
    const cv = ov.querySelector('canvas'), c = cv.getContext('2d');
    const t0 = performance.now(); const parts = [];
    const loop = () => {
      const t = (performance.now() - t0) / 1000; if (!document.body.contains(cv)) return;
      c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 260, 200);
      const g = c.createRadialGradient(130, 120, 5, 130, 120, 140); g.addColorStop(0, f.gold && t > 1.2 ? 'rgba(255,210,110,.55)' : 'rgba(150,130,200,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 260, 200);
      const shake = t < 1.2 ? Math.sin(t * 40) * (t * 3) : 0;
      c.save(); c.translate(130 + shake, 130);
      if (t < 1.2) Art.drawChest(c, 0, 0, 120, { label: f.chest + 1 });
      else {
        // open chest: box + flipped lid
        c.save(); c.scale(3, 3);
        c.fillStyle = '#4a2a12'; Art.rr(c, -20, -6, 40, 20, 4); c.fill();
        c.fillStyle = Art.lg(c, 0, -6, 0, 14, ['#a8692c', '#6a3e18']); Art.rr(c, -19, -5, 38, 18, 3); c.fill();
        c.fillStyle = f.gold ? Art.rg(c, 0, -6, 1, 20, ['#fff6c0', '#f0c040', '#a8761e']) : 'rgba(200,200,215,.6)'; c.beginPath(); c.ellipse(0, -5, 18, 5, 0, 0, 7); c.fill();
        if (!f.gold) { c.strokeStyle = 'rgba(240,240,255,.7)'; c.lineWidth = 0.4; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, -5); c.lineTo(Math.cos(i) * 18, -5 + Math.sin(i) * 5); c.stroke(); } }
        c.save(); c.translate(0, -8); c.rotate(-Math.min(1, (t - 1.2) * 4) * 0.9); c.fillStyle = Art.lg(c, 0, -14, 0, 0, ['#c47e38', '#7e4a1c']); c.beginPath(); c.moveTo(-19, 0); c.lineTo(-19, -6); c.quadraticCurveTo(0, -18, 19, -6); c.lineTo(19, 0); c.fill(); c.restore();
        c.restore();
        if (parts.length < 120 && t < 2.4) for (let i = 0; i < 4; i++) parts.push({ x: 0, y: -20, vx: (Math.random() - 0.5) * 220, vy: -150 - Math.random() * 180, r: 2 + Math.random() * 4, gem: Math.random() < 0.2 ? ['#ff4d6d', '#4dd2ff', '#7dff9a'][i % 3] : null });
      }
      c.restore();
      for (const q of parts) { q.vy += 380 / 60; q.x += q.vx / 60; q.y += q.vy / 60; c.fillStyle = f.gold ? (q.gem || '#ffd24a') : 'rgba(210,210,225,.55)'; c.beginPath(); c.arc(130 + q.x, 130 + q.y, f.gold ? q.r : q.r * 2.5, 0, 7); c.fill(); if (f.gold && !q.gem) { c.fillStyle = '#fff7c0'; c.beginPath(); c.arc(130 + q.x - q.r * 0.3, 130 + q.y - q.r * 0.3, q.r * 0.35, 0, 7); c.fill(); } }
      if (t < 4.5) requestAnimationFrame(loop);
    };
    loop();
    setTimeout(() => { const r = ov.querySelector('#revRes'); if (!r) return; if (f.gold) { r.innerHTML = '✨ GOLD AND JEWELS! ✨'; Snd.gold(); } else { r.innerHTML = '🕸️ Only cobwebs and dust…'; Snd.sad(); } }, 1250);
    setTimeout(() => closeOverlay(ov), 3900);
  }

  function showGameOver() {
    const st = S.game; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const w = st.winner != null ? st.players[st.winner] : null;
    const iWon = w && mine(w.id) && (S.mode === 'online' || humans().length === 1);
    const ov = overlay(`<div class="sheet" style="text-align:center">${w ? `<img src="${petImg(w.pet, 260)}" style="width:130px;height:130px" alt=""><div class="win">${iWon ? 'You win!' : esc(w.name) + ' wins!'}</div><p>${esc(w.name)} escaped Midnight Manor with the gold and jewels after ${st.round} rounds.</p>` : `<div class="win">Midnight!</div><p>The clock struck twelve before anyone escaped with the treasure.</p>`}
      <div class="choices" id="overActs"></div></div>`, true);
    const box = ov.querySelector('#overActs');
    const add = (t, fn, gold) => { const b = el('button', 'btn' + (gold ? ' gold' : ' ghost'), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Play again', () => { closeOverlay(); startLocal(st.players.map(p => ({ name: p.name, pet: p.pet, bot: p.bot }))); }, true); add('Back to menu', () => { closeOverlay(); S.game = null; showTitle(); cont.render(); }); }
    else {
      if (isHost()) add('New game with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map(p => ({ cid: p.cid || ('bot-' + p.pet), name: p.name, pet: p.pet, bot: p.bot })); }); }, true);
      else add('Waiting for the host…', () => {});
      add('Leave room', async () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; store.set('lastRoom', null); showTitle(); cont.render(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); });
    }
    if (w) { confetti(); if (iWon) Snd.gold(); }
    if (!S.reported) {
      S.reported = true;
      const owner = S.mode === 'online' ? null : (humans()[0] || {}).id;
      const order = st.players.slice().sort((a, b) => (b.id === st.winner) - (a.id === st.winner) || (b.carrying != null) - (a.carrying != null) || b.clues.length - a.clues.length);
      const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humans().length > 1 ? 'pass' : 'bots', rounds: st.round,
        players: order.map((p, i) => ({ name: p.name, cid: p.bot ? null : S.mode === 'online' ? p.cid : (p.id === owner ? ME : null), bot: p.bot, local: mine(p.id), place: i + 1, won: p.id === st.winner, score: null })) };
      try { if (window.parent !== window) { window.parent.postMessage(detail, '*'); window.parent.postMessage({ type: 'midnight-manor:result', v: 1, winner: w ? w.name : null, youWon: !!iWon, vs: S.mode === 'online' ? 'live' : humans().length > 1 ? 'pass' : 'bot', rounds: st.round }, '*'); } } catch (e) { /* not framed */ }
      window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
    }
  }

  function confetti() {
    const cv = el('canvas'); Object.assign(cv.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 40 }); document.body.appendChild(cv);
    const c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
    const P = Array.from({ length: 160 }, () => ({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, r: Math.random() * 6.3, s: 4 + Math.random() * 6, col: ['#ffd24a', '#fff2b0', '#e3b95b', '#9b7bff', '#8fe3ff', '#ff6b7d'][Math.floor(Math.random() * 6)] }));
    let n = 0; const loop = () => { c.clearRect(0, 0, cv.width, cv.height); for (const p of P) { p.x += p.vx; p.y += p.vy; p.r += 0.1; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); } if (++n < 260) requestAnimationFrame(loop); else cv.remove(); }; loop();
  }

  // ---------- overlays ----------
  function overlay(html, noBackdropClose) {
    const o = el('div', 'overlay', html);
    o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!noBackdropClose && e.target === o)) closeOverlay(o); });
    $('#overlayRoot').appendChild(o); return o;
  }
  function closeOverlay(o) { if (o) { o.remove(); } else $('#overlayRoot').innerHTML = ''; }
  function chooseSheet(title, text, opts, required) {
    const o = overlay(`<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="choices"></div>${required ? '' : '<div class="foot"><button class="btn ghost" data-close>Cancel</button></div>'}</div>`, required);
    const box = o.querySelector('.choices');
    opts.forEach(op => { const b = el('button', 'choice', `${op.img ? `<img src="${op.img}" alt="">` : `<span style="font-size:22px">${op.icon || '•'}</span>`}<span>${esc(op.label)}${op.sub ? `<small>${esc(op.sub)}</small>` : ''}</span>`); b.onclick = () => { closeOverlay(o); commit(S.viewer, op.act); }; box.appendChild(b); });
    return o;
  }
  function confirmSheet(title, text, yes) {
    const o = overlay(`<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="row"><button class="btn ghost" data-close style="flex:1">Not now</button><button class="btn gold" id="yes" style="flex:1">Yes</button></div></div>`);
    o.querySelector('#yes').onclick = () => { closeOverlay(o); yes(); };
  }
  function toast(t, cls, html) {
    const box = $('#game').classList.contains('hidden') ? null : $('#toasts');
    const n = el('div', 'toast' + (cls ? ' ' + cls : ''), html ? t : esc(t));
    if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); }
    else { Object.assign(n.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 50 }); document.body.appendChild(n); }
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3200);
  }
  function showPassCover(pid) {
    const p = S.game.players[pid];
    const d = el('div', '', `<div class="inner"><img src="${petImg(p.pet, 280)}" alt=""><h2 style="font-family:var(--head);color:var(--gold2);font-size:28px;margin:10px 0 4px">Pass to ${esc(p.name)}</h2><p style="color:var(--muted)">Hand the device over, then tap to start your turn.</p><button class="btn gold">I'm ${esc(p.name)} — go!</button></div>`);
    d.id = 'passCover'; d.onclick = () => { d.remove(); Snd.turn(); };
    document.body.appendChild(d);
  }

  // ================= THE GAME EXPLAINS ITSELF (help.js) =================
  // Everything here reads this screen's own view (Help.view): your cards, and only what everyone can see of the others.
  function resetHelp() { S.prevV = null; S.flowQ = []; S.hud = null; S.awayBuf = []; S.away = null; S.tourAsked = null; if (S.tour) { S.tour = null; $('#coach').classList.add('hidden'); $('#coachSpot').classList.add('hidden'); } hideCard(); }
  let vCache = { key: null, v: null };
  function myView() {
    const st = S.game; if (!st || S.viewer == null) return null;
    const key = st.gid + ':' + st.v + ':' + S.viewer + ':' + st.players.map(p => p.hand.length + '/' + p.clues.length + '/' + p.room + '/' + p.carrying).join(',');
    if (vCache.key !== key) vCache = { key, v: Help.view(st, S.viewer) };
    return vCache.v;
  }
  const tapAt = e => { const r = $('#stage').getBoundingClientRect(); return e && e.clientX != null ? [e.clientX - r.left, e.clientY - r.top] : [r.width / 2, r.height / 3]; };
  // a blocked action: the first missing thing as a toast, the whole checklist on the card
  function chkToast(w, short) { toast(`<b>${esc(w.title)}:</b> ${(short ? w.items.filter(i => !i.ok) : w.items).map(i => `<span class="${i.ok ? 'y' : 'n'}">${esc(i.text)}</span>`).join(' ')}`, 'chk', true); }

  // ---------- the 💡 advice line ----------
  const coachOn = () => !Watch.on && store.get('coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, v = S.viewer;
    const show = coachOn() && st && st.phase === 'play' && v != null && mine(v) && st.turn === v && !(R && R.busy()) && !st.pending && !S.select; // picking a passage room: the hint line has Cancel
    const a = show ? Help.advice(myView(), v)[0] : null;
    // while my own move plays, the line stays where it is (greyed) so the house doesn't jump up and down under my finger
    const myBusy = !show && coachOn() && st && st.phase === 'play' && v != null && mine(v) && st.turn === v && !st.pending && !S.select && R && R.busy();
    box.classList.toggle('wait', !!myBusy);
    if (myBusy && box.dataset.k) return;
    if (!a) { box.classList.add('hidden'); box.innerHTML = ''; box.dataset.k = ''; S.adviceTop = null; $('#dock').classList.remove('coachOn'); return; }
    S.adviceTop = a;
    if (box.dataset.k !== a.text) {
      box.innerHTML = `<button class="go2" type="button">💡 ${esc(a.text)}</button><button class="cmp" type="button" aria-label="Your choices side by side" title="Your choices side by side">⚖</button><button class="x" type="button" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
      box.dataset.k = a.text;
      box.querySelector('.go2').onclick = () => goAdvice(S.adviceTop);
      box.querySelector('.cmp').onclick = () => choicesSheet();
      box.querySelector('.x').onclick = () => { store.set('coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
    }
    box.classList.remove('hidden');
    $('#dock').classList.add('coachOn');
  }
  // tap the line: fly to its place and open its card (or the card it names)
  function goAdvice(a) {
    if (!a || !S.game) return;
    const st = S.game, sr = $('#stage').getBoundingClientRect(), x = 8, y = S.tour ? Math.min(220, sr.height / 2) : 8;
    if (a.card && (st.players[S.viewer].hand.includes(a.card) || st.players[S.viewer].clues.includes(a.card))) { openCard(a.card); return; }
    if (a.chest != null) { const c = st.chests[a.chest]; if (c && c.room != null) R.focusRoom(c.room); showCard({ kind: 'chest', data: { chest: a.chest } }, x, y); return; }
    if (a.front) { R.focusRoom(0); showCard({ kind: 'front', data: {} }, x, y); return; }
    if (a.obj && a.room != null) { R.focusRoom(a.room); showCard({ kind: 'obj', data: { room: a.room, obj: a.obj } }, x, y); return; }
    if (a.room != null) { R.focusRoom(a.room); showCard({ kind: 'room', data: { room: a.room } }, x, y); return; }
    if (a.pid != null) { R.focus(a.pid, true); showCard({ kind: 'pawn', data: { pid: a.pid } }, x, y); return; }
    R.recenter();
  }
  // ⚖ every move you can make right now, side by side, with what it gives and what it costs
  function choicesSheet() {
    const L = Help.choices(myView(), S.viewer);
    const o = overlay(`<div class="sheet wide"><h2>Your choices</h2><p>${L.length ? `${S.game.actions} action${S.game.actions === 1 ? '' : 's'} left. Each costs 1. Pick one, or close this and tap the house.` : 'Nothing to choose right now.'}</p><div class="choiceGrid"></div><div class="foot"><button class="btn ghost" data-close>Close</button></div></div>`);
    const box = o.querySelector('.choiceGrid');
    for (const c of L) { const b = el('button', 'choice', `<span style="font-size:22px">${c.icon}</span><span>${esc(c.title)}<span class="g">＋ ${esc(c.gain)}</span><span class="c">－ ${esc(c.cost)}</span></span>`); b.onclick = () => { closeOverlay(o); commit(S.viewer, c.act); }; box.appendChild(b); }
  }

  // ---------- while you were away ----------
  // in the dock on a phone, at the top of the side column on a wide screen (the house keeps its room)
  function renderAway() {
    const st = S.game, show = S.away && st && st.phase === 'play' && st.turn === S.viewer && !(R && R.busy());
    for (const box of [$('#away'), $('#awaySide')]) {
      if (!show) { box.classList.add('hidden'); continue; }
      if (box.dataset.k !== S.away.join('|')) { box.dataset.k = S.away.join('|'); box.innerHTML = `<h5><span>While you were away</span><button type="button" aria-label="Close">✕</button></h5><ul>${S.away.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`; box.querySelector('button').onclick = () => { S.away = null; renderAway(); }; }
      box.classList.remove('hidden');
    }
  }

  // ---------- cards: hover (mouse), long press (touch), or a tap that can't act ----------
  function showCard(h, x, y, chk, hover) {
    const st = S.game; if (!st || !h) return;
    const v = myView() || Help.view(st, st.turn), c = Help.card(v, S.viewer, h);
    if (!c) { hideCard(); return; }
    const box = $('#card');
    box.innerHTML = `<h4>${esc(c.title)}</h4><div class="ck">${esc(c.kind || '')}</div>${(c.lines || []).map(l => `<p>${esc(l)}</p>`).join('')}${c.intent ? `<div class="intent"><b>Next turn:</b> ${c.intent.map(esc).join('<br>')}</div>` : ''}${chk ? `<div class="chk"><b>${esc(chk.title)}</b>${chk.items.map(i => `<div class="${i.ok ? 'y' : 'n'}">${esc(i.text)}</div>`).join('')}</div>` : ''}`;
    box.classList.remove('hidden');
    const sr = $('#stage').getBoundingClientRect(), w = box.offsetWidth, hh = box.offsetHeight;
    let left = x + 16, top = y + 16;
    if (left + w > sr.width - 6) left = x - w - 16; if (left < 6) left = Math.max(6, Math.min(sr.width - w - 6, x - w / 2));
    if (top + hh > sr.height - 6) top = y - hh - 16; if (top < 6) top = Math.max(6, sr.height - hh - 6);
    box.style.left = left + 'px'; box.style.top = top + 'px';
    S.cardFor = JSON.stringify(h); S.cardHover = !!hover; S.cardChk = !!chk;
  }
  function hideCard() { const b = $('#card'); if (b) { b.classList.add('hidden'); b.innerHTML = ''; } S.cardFor = null; S.cardHover = false; }
  (function cardInput() {
    const stage = $('#stage'); let lp = null, hov = null;
    const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const onBoard = e => e.target && (e.target.tagName === 'CANVAS');
    const pick = (x, y) => { const hs = R && R.hitAt ? R.hitAt(x, y) : []; return hs.length ? hs[0] : null; };
    stage.addEventListener('pointerdown', e => {
      if (!S.game || !onBoard(e) || e.pointerType === 'mouse') return;
      const [x, y] = pos(e); if (lp) clearTimeout(lp.t);
      lp = { x, y, t: setTimeout(() => { lp = null; const h = pick(x, y); if (h) { S.lpAt = performance.now(); showCard(h, x, y); } }, 480) };
    }, true);
    stage.addEventListener('pointermove', e => {
      if (!S.game) return; const [x, y] = pos(e);
      if (lp && Math.hypot(x - lp.x, y - lp.y) > 10) { clearTimeout(lp.t); lp = null; }
      if (e.pointerType !== 'mouse' || e.buttons !== 0 || !onBoard(e)) return;
      clearTimeout(hov);
      hov = setTimeout(() => { if (S.cardChk && !S.cardHover && S.cardFor) return; const h = pick(x, y); if (h) { if (!(S.cardHover && S.cardFor === JSON.stringify(h))) showCard(h, x, y, null, true); } else if (S.cardHover) hideCard(); }, 160);
    }, true);
    const end = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
    stage.addEventListener('pointerup', end, true); stage.addEventListener('pointercancel', end, true);
    stage.addEventListener('pointerleave', () => { clearTimeout(hov); if (S.cardHover) hideCard(); });
  })();
  // why a card in your hand can't be used right now: its checklist, and where it fits
  function cardWhyHTML(c) {
    const st = S.game, v = myView(), pid = S.viewer, me = st.players[pid];
    let w = null, extra = '';
    if (c.startsWith('o:')) {
      const o = c.slice(2), fits = v.rooms.filter(r => MM.TILES[r.tile].objects.includes(o)).map(r => ({ r, n: Help.steps(v, me.room, r.id, me.carrying != null) })).sort((a, b) => (a.n == null ? 99 : a.n) - (b.n == null ? 99 : b.n));
      w = Help.whyNot(v, pid, { t: 'search', obj: o, card: c, room: me.room === 'out' ? 0 : me.room });
      extra = fits.length ? `It fits: ${fits.slice(0, 3).map(f => `the ${MM.roomName(st, f.r.id)} (${f.n === 0 ? 'here' : f.n == null ? 'no way yet' : f.n + ' room' + (f.n === 1 ? '' : 's') + ' away'})`).join(', ')}.` : `No room built so far has ${/s$/.test(MM.OBJECTS[o]) ? '' : 'a '}${MM.OBJECTS[o]}. Open doors to find one, or trade it in.`;
    } else if (c.startsWith('s:')) {
      const k = c.slice(2), near = st.players.filter(p => p.id !== pid).sort((a, b) => (a.room === me.room ? 0 : 1) - (b.room === me.room ? 0 : 1))[0];
      w = Help.whyNot(v, pid, k === 'sprint' ? { t: 'play', card: c } : k === 'magnifier' ? { t: 'search', obj: (MM.TILES[(st.rooms[me.room] || st.rooms[0]).tile].objects[0]), card: c } : { t: 'play', card: c, target: near.id });
    } else {
      const kind = MM.clueKind(c);
      if (kind === 'key') { const ch = st.chests.find(x => x.state === 'room' && x.room === me.room) || st.chests.find(x => x.state === 'room') || st.chests[0]; w = Help.whyNot(v, pid, { t: 'clue', card: c, chest: ch.id }); }
      else if (kind === 'passage') w = Help.whyNot(v, pid, { t: 'clue', card: c, to: st.rooms.find(r => r.id !== 0 && r.id !== me.room) ? st.rooms.find(r => r.id !== 0 && r.id !== me.room).id : 1 });
      else if (kind === 'stealT') { const o = st.players.find(p => p.id !== pid && p.carrying != null) || st.players.find(p => p.id !== pid); w = Help.whyNot(v, pid, { t: 'clue', card: c, target: o.id }); }
      else w = Help.whyNot(v, pid, { t: 'clue', card: c });
    }
    return `<div class="chk">${w ? `<b>${esc(w.title)}</b>${w.items.map(i => `<div class="${i.ok ? 'y' : 'n'}">${esc(i.text)}</div>`).join('')}` : '<b>Not right now.</b>'}${extra ? `<p>${esc(extra)}</p>` : ''}</div>`;
  }

  // ---------- resource beats: every card, key and chest you gain or lose ----------
  function noteFlows(st, fresh, turnChanged) {
    const nv = S.viewer != null && mine(S.viewer) ? Help.view(st, S.viewer) : null;
    if (S.prevV && nv && S.prevV.gid === nv.gid && S.prevV.me === nv.me && fresh.length) {
      const fl = Help.flows(S.prevV, nv, fresh);
      for (const f of fl) S.flowLog.push(Object.assign({ at: Date.now(), seq: fresh[fresh.length - 1].seq }, f));
      const loud = fl.filter(f => !f.quiet);
      if (loud.length) { if (!S.hud) { const a = S.prevV.players[nv.me]; S.hud = { hand: a.hand.length, clues: a.clues.length }; } S.flowQ.push(...loud); }
    }
    for (const f of fresh) if ((f.pid != null && f.pid !== S.viewer) || f.kind === 'midnight') S.awayBuf.push(f);
    if (S.awayBuf.length > 80) S.awayBuf.splice(0, S.awayBuf.length - 80);
    if (turnChanged && nv && st.phase === 'play' && st.turn === S.viewer) { const L = Help.away(S.awayBuf, nv, S.viewer); S.awayBuf = []; S.away = L.length ? L : null; }
    S.prevV = nv;
  }
  function pumpFlows(busy) {
    if (busy || !S.game) return;
    const now = performance.now();
    if (now < S.flowNext || $('#overlayRoot .overlay:not(.peek)')) return; // after the card reveal closes
    if (S.flowQ.length) { showFlow(S.flowQ.shift()); S.flowNext = now + 1100; return; }
    if (S.hud) { S.hud = null; renderHUD(); }
  }
  function showFlow(f) {
    toast(f.text, 'flow');
    const g = f.gauge === 'clues' ? 'clues' : f.gauge === 'hand' ? 'hand' : null;
    if (S.hud && g && f.total != null) S.hud[g] = f.total;
    renderHUD();
    const chip = document.querySelector(`.pchip.me [data-g="${g || (f.gauge === 'chest' ? 'chest' : 'hand')}"]`) || document.querySelector('.pchip.me');
    if (chip) { chip.classList.remove('up', 'down'); void chip.offsetWidth; chip.classList.add(f.n < 0 ? 'down' : 'up'); }
    // something moves on the board: the gain rises from your explorer and flies to your counter
    const lab = f.kind === 'key' ? `${f.n > 0 ? '+1' : '−1'} 🔑` : f.kind === 'clue' ? `${f.n > 0 ? '+1' : '−1'} 🃏` : f.kind === 'hand' ? `${f.n > 0 ? '+' + f.n : f.n < 0 ? '−' + (-f.n) : '⇄'} 🃏` : f.kind === 'actions' ? (f.n > 0 ? '+2 ⚡' : '−1 ⚡') : f.kind === 'chest' || f.kind === 'found' ? '🧰' : '✨';
    const sr = $('#stage').getBoundingClientRect(), p = R && R.pawnScreen ? R.pawnScreen(S.viewer) : null;
    const x0 = sr.left + (p ? p.x : sr.width / 2), y0 = sr.top + (p ? p.y : sr.height / 2);
    const fl = el('div', 'floatFx', esc(lab)); fl.style.left = x0 + 'px'; fl.style.top = y0 + 'px'; document.body.appendChild(fl);
    const tr = chip ? chip.getBoundingClientRect() : { left: x0, top: y0 - 80 };
    requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.transform = `translate(${tr.left - x0}px, ${tr.top - y0}px) scale(.8)`; fl.style.opacity = '0.2'; }));
    setTimeout(() => fl.remove(), 1200);
    (window.__mmFlowShown = window.__mmFlowShown || []).push({ text: f.text, kind: f.kind, total: f.total, at: Math.round(performance.now()) });
  }

  // ---------- the guided first game: coach cards on the real house (Help.TOUR) ----------
  const tourDone = () => store.get('tour', '') === 'done';
  const canAct = () => { const st = S.game; return !!st && st.phase === 'play' && st.turn === S.viewer && mine(S.viewer) && !(R && R.busy()) && !isPaused(); };
  function maybeTour() {
    // only at the start of a game (your first or second round); later it waits in ☰ and How to play
    const st = S.game; if (!st || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || st.round > 2 || tourDone() || !canAct()) return;
    S.tourAsked = st.gid;
    setTimeout(() => { if (S.game && !S.tour && canAct() && !$('#overlayRoot').children.length && !document.getElementById('passCover')) startTour(); else S.tourAsked = null; }, 700);
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; hideCard(); S.tour = { i: 0 }; renderTour(); clearInterval(S.spotT); S.spotT = setInterval(placeSpot, 120); }
  function endTour() { S.tour = null; store.set('tour', 'done'); clearInterval(S.spotT); const c = $('#coach'); c.classList.add('hidden'); c.innerHTML = ''; $('#coachSpot').classList.add('hidden'); tourHi(); }
  const spotRoom = step => { if (!step || !step.spot || !S.game) return null; if (step.spot === 'foyer') return 0; const p = S.game.players[S.viewer]; return p && p.room !== 'out' ? p.room : 0; };
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return;
    const step = T[t.i], box = $('#coach'), last = t.i === T.length - 1;
    box.dataset.step = step.id;
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text.replace('<b>Try it now.</b>', '<b class="tryit">Try it now.</b>')}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" type="button" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" type="button" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" type="button" data-next>${last ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.classList.remove('hidden');
    box.querySelector('[data-skip]').onclick = () => endTour();
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (last) endTour(); else { t.i++; renderTour(); } };
    const room = spotRoom(step); if (room != null && R) R.focusRoom(room);
    placeSpot(); tourHi();
  }
  function placeSpot() {
    const sp = $('#coachSpot'), t = S.tour; if (!t || !S.game || !R) { sp.classList.add('hidden'); return; }
    const room = spotRoom(Help.TOUR[t.i]), xy = room != null && R.roomScreen ? R.roomScreen(room) : null;
    if (!xy) { sp.classList.add('hidden'); return; }
    sp.style.left = xy.x + 'px'; sp.style.top = xy.y + 'px'; sp.classList.remove('hidden'); placeCoach();
  }
  // the coach card sits at the top of the house, or at the bottom when that would cover its own target
  function placeCoach() {
    const box = $('#coach'); if (box.classList.contains('hidden')) return;
    const tgt = document.querySelector('.coachHi'); box.classList.remove('bottom'); if (!tgt) return;
    const over = () => { const a = box.getBoundingClientRect(), b = tgt.getBoundingClientRect(); return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); };
    const top = over(); if (top > 0) { box.classList.add('bottom'); if (over() > top) box.classList.remove('bottom'); }
  }
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = Help.TOUR[t.i];
    const e = step.target.split(',').map(q => [...document.querySelectorAll(q.trim())].find(x => x.offsetWidth > 0 && !x.classList.contains('hidden') && !x.closest('.hidden'))).find(Boolean);
    if (e) e.classList.add('coachHi');
    placeCoach();
  }
  // "Try it now": your first real action moves the tour on by itself
  function tourActed() { const t = S.tour; if (!t || Help.TOUR[t.i].wait !== 'act') return; t.i++; setTimeout(() => { if (S.tour === t) renderTour(); }, 400); }

  // rules
  const RULES = `<div class="sheet rules"><h2>How to play</h2>
    <p>Midnight Manor is a race. Explore a mansion that builds itself as you go, find the locked chests, open one with the right key, and be the first to carry the <b>gold and jewels</b> out the front door. Only 2 of the 7 chests hold treasure.</p>
    <h3>Your turn: 3 actions</h3><ul>
      <li><b>Open a door</b> in your room: roll the door die. On OPEN, a new room appears (it could lead upstairs or down to the cellar) and you step in. On STUCK, the door stays shut.</li>
      <li><b>Walk</b> through an open doorway or up/down stairs.</li>
      <li><b>Search furniture</b> by playing the matching Search card (a 🔍 Magnifying Glass searches anything). You draw a new Search card, then a clue card.</li>
      <li><b>Play a card</b>: Search specials, or clue cards you kept (keys, secret passages, steals).</li>
      <li><b>Trade in</b> a Search card for a new one.</li></ul>
    <h3>Clue cards</h3><ul>
      <li>🧰 <b>Treasure Chest</b>: a locked chest appears in your room.</li>
      <li>🔑 <b>Keys</b> (#1–10): each chest opens with 2 secret key numbers. Try a key on a chest in your room. If it fits, you carry the chest (one at a time) and keep the key with it. Wrong keys are marked on the chest for everyone.</li>
      <li>🚪 <b>Secret Passage</b>: link your room to any room. Anyone can use passages later, but not while carrying a chest.</li>
      <li><b>Cards that touch another explorer only work on someone in your room</b>: 🦹 Grab the Loot (take their chest and key), 🫳 Butterfingers (a clue card from each explorer in your room), 🧤 Sticky Paws (a Search card), 🔄 Switcheroo (trade a Search card), 🐾 Pounce (they lose an action next turn).</li>
      <li>🕳️ <b>Trapdoor</b> drops you into a random room. 🌬️ <b>Draft</b> blows you back to the Foyer. 🏮 <b>Lantern</b> draws 2 Search cards. 🕸️ <b>Cobwebs</b>: nothing.</li></ul>
    <h3>Winning</h3><ul>
      <li>Carry your chest to the <b>Foyer</b> and out the <b>front door</b>, then open it. Gold and jewels: you win! Cobwebs: you get your key back, so head back inside.</li>
      <li>The Foyer and the front steps are safe: nobody can steal chests or clues from you there.</li>
      <li>If no one escapes by round ${MM.MAX_ROUNDS}, midnight strikes and everyone loses.</li></ul>
    <h3>Help on screen</h3><ul><li><b>The guided tour</b> walks you through your first turn on the real house. Replay it from the ☰ menu or the button below.</li><li><b>The 💡 line</b> under the house says a good next move and why, with the numbers ("Try Key #3 on Chest 2 here: each chest opens with 2 of the 10 keys"). Tap it to see where. ⚖ puts every move you can make side by side, with what each gives and costs. ✕ turns the line off; the ☰ menu turns it back on.</li><li><b>Cards:</b> hover (or long-press on a phone) any room, door, furniture, chest or explorer for its card. A bot's card says what it will likely do next turn. Tap empty space to close it.</li><li><b>Why not?</b> Tap something you can't use yet, or a grey button, and a checklist says what's missing (✓ and ✗).</li><li><b>Your counters:</b> every card, key and chest you gain or lose shows as a note with the numbers, and your 🃏 and 🔑 counts tick. At the start of your turn, <b>While you were away</b> sums up the others' turns.</li></ul>
    <h3>Controls</h3><ul><li>When a bot (or another player online) takes an action, you see it step by step: a ring shows who is moving and a bubble says what they picked, a dotted line marks where they're going, then they go. Tap the house to skip a step, or <b>Skip ▸▸</b> for the rest. Want it quicker? Turn on <b>Fast bots</b> in the menu (☰).</li><li>On a phone, slide the house with one finger, pinch to zoom, and double-tap empty floor to zoom in there. With a mouse, drag to turn the house, right-drag to slide it, and scroll to zoom. ＋ － zoom, ⟲ ⟳ turn it, 📐 tilts it, and 🎯 fits your room and the rooms you can go to. The floor buttons show the other floors.</li><li>Tap glowing things to act: 👣 rooms you can walk to, keys on doors you can open, gold rings on furniture you can search. Things you can't use right now are dimmer; tap one to see why. If your tap could mean two things, a small list asks which.</li></ul>
    <div class="foot"><button class="btn gold" data-close>Got it</button></div></div>`;
  document.addEventListener('click', e => { const o = e.target.closest('[data-open="rules"]'); if (!o) return; const sh = overlay(RULES); if (S.game && S.game.phase === 'play' && !$('#game').classList.contains('hidden')) { const b = el('button', 'btn go', `▶ Take the guided tour (${Help.TOUR.length} steps on the house)`); b.id = 'rTour'; b.style.cssText = 'width:100%;margin-top:12px'; b.onclick = () => { closeOverlay(sh); startTour(); }; sh.querySelector('.rules').insertBefore(b, sh.querySelector('.rules .foot')); } });

  $('#endTurn').onclick = () => { const st = S.game; if ($('#endTurn').classList.contains('off')) { const w = st && Help.whyNot(myView(), S.viewer, { t: 'end' }); if (w) chkToast(w); else toast('Hang on, the others are still moving.'); return; } if (st && st.turn === S.viewer) { if (st.actions > 0) confirmSheet('End your turn?', `You still have ${st.actions} action${st.actions === 1 ? '' : 's'}.`, () => commit(S.viewer, { t: 'end' })); else commit(S.viewer, { t: 'end' }); } };
  $('#zIn').onclick = () => R.zoom(1.25); $('#zOut').onclick = () => R.zoom(0.8); $('#recenter').onclick = () => R.recenter();
  $('#rotL').onclick = () => R.rotate && R.rotate(-Math.PI / 4); $('#rotR').onclick = () => R.rotate && R.rotate(Math.PI / 4); $('#tiltBtn').onclick = () => R.tiltNext && R.tiltNext();
  const camBtns3D = () => { const on = !!(R && R.rotate); ['#rotL', '#rotR', '#tiltBtn'].forEach(q => $(q).classList.toggle('hidden', !on)); };
  $('#menuBtn').onclick = () => {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="choices">
      <button class="choice" id="mSound">${Snd.on ? '🔈 Turn sound off' : '🔊 Turn sound on'}</button>
      <button class="choice" id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: <b style="margin-left:6px">${coachOn() ? 'on' : 'off'}</b><small style="margin-left:8px;opacity:.75">a hint under the house: what to do next, and why</small></button>
      ${S.game && S.game.phase === 'play' ? `<button class="choice" id="mTour">▶ Guided tour<small style="margin-left:8px;opacity:.75">${Help.TOUR.length} short steps on the real house</small></button>` : ''}
      <button class="choice" id="mFast" aria-pressed="${fastBots()}">⏩ Fast bots: <b style="margin-left:6px">${fastBots() ? 'on' : 'off'}</b><small style="margin-left:8px;opacity:.75">${fastBots() ? 'the others move quickly' : 'see each pick, then the move'}</small></button>
      ${S.mode === 'online' ? `<button class="choice" id="mCode">🔗 Room code: <b style="margin-left:6px;letter-spacing:.2em">${S.room ? S.room.code : ''}</b></button>` : ''}
      <button class="choice" id="mPause">⏸ Pause</button>
      <button class="choice" id="mLeave">${S.mode === 'online' ? '🚪 Leave for now' : '💾 Save and quit'}</button>
      <button class="choice" id="mEnd">${S.mode === 'online' ? '✖ Leave for good' : '✖ End this game'}</button>${location.pathname.includes('/games/') ? '<a class="choice" href="../../index.html" style="text-decoration:none">🕹️ Back to the arcade</a>' : ''}</div><div class="foot"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); closeOverlay(o); };
    o.querySelector('#mCoach').onclick = () => { store.set('coach', !coachOn()); closeOverlay(o); if (S.game) renderHUD(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    const mt = o.querySelector('#mTour'); if (mt) mt.onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mFast').onclick = () => { store.set('fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: the others move quickly.' : 'Fast bots off: you\'ll see what each explorer picks, then the move.'); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } else toast('Rejoin from Continue on the start screen. Bots keep playing only while the host is here.'); clearTimeout(S.botT); if (S.room) S.room.stop(); S.game = null; S.room = null; S.doc = null; S.mode = null; S.pauseShown = false; Saves.closePause(); showTitle(); cont.render(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(S.mode === 'online' ? 'Leave this game for good?' : 'End this game?', S.mode === 'online' ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', () => { clearTimeout(S.botT); if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); } else Saves.clearLocal(); S.game = null; S.room = null; S.doc = null; S.mode = null; S.pauseShown = false; Saves.closePause(); showTitle(); cont.render(); }); };
  };
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeOverlay(); });

  // ================= TITLE ART =================
  let titleRAF = null;
  function startTitleArt() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d');
    const r = Art.srand(7);
    const stars = Array.from({ length: 160 }, () => ({ x: r(), y: r() * 0.7, s: r() * 1.4 + 0.3, p: r() * 6 }));
    const clouds = Array.from({ length: 6 }, (_, i) => ({ x: r(), y: 0.12 + r() * 0.3, w: 0.3 + r() * 0.3, v: 0.004 + r() * 0.006 }));
    const bats = Array.from({ length: 4 }, () => ({ x: r(), y: 0.2 + r() * 0.2, v: 0.03 + r() * 0.04, p: r() * 6 }));
    let windows = null;
    const t0 = performance.now();
    const loop = () => {
      const t = (performance.now() - t0) / 1000;
      const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = Art.lg(c, 0, 0, 0, h, ['#090820', '#1c1640', '#3a2550', '#120d24']); c.fillRect(0, 0, w, h);
      for (const s of stars) { c.fillStyle = `rgba(255,248,220,${0.35 + 0.45 * Math.sin(t * 1.5 + s.p)})`; c.beginPath(); c.arc(s.x * w, s.y * h, s.s, 0, 7); c.fill(); }
      const mx = w * 0.78, my = h * 0.18, mr = Math.min(w, h) * 0.07;
      c.fillStyle = Art.rg(c, mx, my, mr * 0.5, mr * 5, ['rgba(255,240,200,.35)', 'rgba(255,240,200,0)']); c.fillRect(0, 0, w, h);
      c.fillStyle = Art.rg(c, mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mr, ['#fffbe8', '#f4e2b0', '#d8c088']); c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
      c.fillStyle = 'rgba(200,180,130,.35)'; c.beginPath(); c.arc(mx + mr * 0.3, my + mr * 0.2, mr * 0.18, 0, 7); c.arc(mx - mr * 0.35, my - mr * 0.1, mr * 0.12, 0, 7); c.fill();
      for (const cl of clouds) { const x = ((cl.x + t * cl.v) % 1.6 - 0.3) * w; c.fillStyle = 'rgba(40,30,70,.55)'; c.beginPath(); c.ellipse(x, cl.y * h, cl.w * w * 0.5, 18, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,210,.06)'; c.beginPath(); c.ellipse(x, cl.y * h - 6, cl.w * w * 0.45, 10, 0, 0, 7); c.fill(); }
      // mansion silhouette
      const base = h * 0.98, cx = w * 0.5, s = Math.min(w / 900, h / 650) * 1.05;
      const P = (x, y) => [cx + x * s, base - y * s];
      c.fillStyle = '#07060f';
      const poly = pts => { c.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = P(x, y); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); c.fill(); };
      poly([[-380, 0], [-380, 190], [-300, 260], [-220, 190], [-220, 220], [-120, 220], [-120, 300], [-60, 360], [0, 420], [60, 360], [120, 300], [120, 220], [220, 220], [220, 190], [300, 260], [380, 190], [380, 0]]);
      poly([[-30, 400], [-30, 470], [0, 520], [30, 470], [30, 400]]);
      poly([[-330, 230], [-330, 290], [-310, 290], [-310, 230]]); poly([[250, 230], [250, 300], [272, 300], [272, 230]]);
      if (!windows) { windows = []; const wr = Art.srand(99); for (const [x0, x1, y0, y1] of [[-360, -240, 40, 170], [-200, -140, 40, 200], [-100, 100, 40, 280], [140, 200, 40, 200], [240, 360, 40, 170]]) for (let x = x0 + 10; x < x1 - 14; x += 34) for (let y = y0; y < y1 - 30; y += 58) if (wr() < 0.6) windows.push({ x, y, p: wr() * 9, lit: wr() < 0.55 }); }
      for (const wd of windows) { const [X, Y] = P(wd.x, wd.y + 40); const fl = wd.lit ? 0.65 + 0.3 * Math.sin(t * 2 + wd.p) * Math.sin(t * 7.3 + wd.p) : 0.08; c.fillStyle = `rgba(255,${190 + 30 * Math.sin(wd.p)},110,${fl})`; c.fillRect(X, Y, 16 * s, 26 * s); if (wd.lit) { c.fillStyle = `rgba(255,200,120,${fl * 0.15})`; c.beginPath(); c.arc(X + 8 * s, Y + 13 * s, 30 * s, 0, 7); c.fill(); } }
      const [dX, dY] = P(-22, 0); c.fillStyle = 'rgba(255,190,100,.85)'; c.fillRect(dX, dY - 70 * s, 44 * s, 70 * s);
      for (const b of bats) { const x = ((b.x + t * b.v) % 1.3 - 0.15) * w, y = b.y * h + Math.sin(t * 2 + b.p) * 20, fl = Math.sin(t * 14 + b.p) * 6; c.fillStyle = '#05040c'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 10, y - 6 - fl, x - 18, y + fl * 0.3); c.quadraticCurveTo(x - 9, y - 1, x, y + 3); c.quadraticCurveTo(x + 9, y - 1, x + 18, y + fl * 0.3); c.quadraticCurveTo(x + 10, y - 6 - fl, x, y); c.fill(); }
      for (let i = 0; i < 3; i++) { c.fillStyle = Art.lg(c, 0, h * 0.75, 0, h, ['rgba(120,110,170,0)', `rgba(120,110,170,${0.12 + i * 0.05})`]); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * (0.86 + i * 0.03) + Math.sin(x / 140 + t * (0.3 + i * 0.1) + i) * 14); c.lineTo(w, h); c.fill(); }
      titleRAF = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(titleRAF); loop();
  }
  function stopTitleArt() { cancelAnimationFrame(titleRAF); }
  startTitleArt();

  // test hook (used by the automated browser checks)
  window.__mm = { S, commit, MM, ME, get R() { return R; }, startLocal, resumeLocal, pause, Saves, Help, onTap, resolveTap, tapCandidates, myArea, showCard, hideCard, startTour, renderHUD, myView, onState };
})();
