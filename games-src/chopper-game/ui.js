/* Strata Strike — screens, controls, turns, bots and online rooms. */
(function () {
  'use strict';
  const SS = window.SS, R0 = window.SSRender, Snd = window.GameSound, Net = window.GameNet;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem('ss:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ss:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const TEAMS = SS.TEAMS;
  const icon = (type, team, px) => R0.unitIcon(type, TEAMS[team == null ? 1 : team].color, px || 96);
  const ICON = { sub: '🌊', hover: '🚤', heli: '🚁', sat: '🛰️' };

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, filter: -1, lastFx: 0, busyUntil: 0, acting: false, botT: null, lastTurnKey: null, overShown: false };
  const arcadeProfile = (() => { try { return JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}; } catch (e) { return {}; } })();
  const profile = { name: arcadeProfile.name || store.get('name', ''), team: store.get('team', 1) };
  function saveProfile() { store.set('name', profile.name); try { const cur = JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}; cur.name = profile.name; localStorage.setItem('arcade:profile', JSON.stringify(cur)); } catch (e) { /* storage blocked */ } }
  const GAME_ID = 'strata-strike';
  // Fast bots (menu): rivals' orders still show the unit picked and its target, just quicker. Off by default, remembered.
  const fastBots = () => !!store.get('fastBots', false);

  // ---------- food chain legend ----------
  function chainHTML(team) {
    const t = team == null ? 1 : team;
    const step = (type, verb) => `<span><img src="${icon(type, t, 80)}" alt="">${SS.PLURAL[type]}</span><em>${verb}</em>`;
    return step('sat', 'zap') + step('heli', 'blast') + step('hover', 'sink') + step('sub', 'hit') + `<span><img src="${icon('sat', t, 80)}" alt="">Satellites</span>`;
  }
  $('#chainTitle').innerHTML = chainHTML(profile.team);
  $('#chainTitle').title = 'Each unit hunts the next one: Satellites zap Choppers, Choppers blast Hovercraft, Hovercraft depth-charge Subs, Subs fire missiles at Satellites.';

  // ================= TITLE =================
  function renderTeams(taken) {
    const box = $('#teamPick'); box.innerHTML = '';
    TEAMS.forEach((t, i) => {
      const b = el('button', 'team' + (profile.team === i ? ' on' : '') + (taken && taken.includes(i) && profile.team !== i ? ' taken' : ''), `<i style="background:${t.color};color:${t.color}"></i>${t.name.split(' ')[0]}`);
      b.onclick = () => { profile.team = i; store.set('team', i); renderTeams(taken); $('#chainTitle').innerHTML = chainHTML(i); if (S.room && S.doc && S.doc.status === 'lobby') updateMySeat(); };
      box.appendChild(b);
    });
  }
  $('#myName').value = profile.name;
  $('#myName').addEventListener('input', () => { profile.name = $('#myName').value.trim(); saveProfile(); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') updateMySeat(); });
  const myName = () => (profile.name || 'Commander').slice(0, 14);
  renderTeams();

  document.querySelectorAll('.mode').forEach(b => b.onclick = () => { document.querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  let botN = 1;
  document.querySelectorAll('#botCount button').forEach(b => b.onclick = () => { botN = +b.dataset.n; document.querySelectorAll('#botCount button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#netLabel').innerHTML = adapter.kind === 'supabase' ? 'Online rooms: <b>ready</b>' : adapter.petWorld ? 'Playing inside <b>Pet World</b>' : adapter.kind === 'local' ? 'Online rooms aren\'t set up on this site yet. Room codes work between tabs in <b>this browser only</b>.' : 'Online rooms: <b>ready</b>';
  $('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off';
  $('#soundToggle').onclick = () => { $('#soundToggle').textContent = Snd.toggle() ? 'Sound on' : 'Sound off'; };

  const freeTeams = (first) => [first, ...[0, 1, 2, 3].filter(t => t !== first)];
  $('#startBots').onclick = () => { const order = freeTeams(profile.team); startLocal([{ name: myName(), team: order[0] }].concat(Array.from({ length: botN }, (_, i) => ({ team: order[i + 1], bot: true, name: TEAMS[order[i + 1]].name })))); };

  let passSeats = null;
  function renderPass() {
    if (!passSeats) { const o = freeTeams(profile.team); passSeats = [{ name: myName(), team: o[0], bot: false }, { name: TEAMS[o[1]].name, team: o[1], bot: false }]; }
    const box = $('#passSeats'); box.innerHTML = '';
    passSeats.forEach((s, i) => {
      const row = el('div', 'seat', `<span class="dot" style="background:${TEAMS[s.team].color}"></span><div class="nm"><input value="${esc(s.name)}" maxlength="14"></div><button class="btn small ghost" data-t>${s.bot ? '🤖 Bot' : '👤 Human'}</button>${passSeats.length > 2 ? '<button class="btn small ghost" data-x>✕</button>' : ''}`);
      row.querySelector('input').oninput = e => { s.name = e.target.value; };
      row.querySelector('.dot').onclick = () => { const used = passSeats.map(q => q.team); const n = [1, 2, 3].map(k => (s.team + k) % 4).find(t => !used.includes(t)); if (n != null) { s.team = n; renderPass(); } };
      row.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; renderPass(); };
      const x = row.querySelector('[data-x]'); if (x) x.onclick = () => { passSeats.splice(i, 1); renderPass(); };
      box.appendChild(row);
    });
    $('#passAdd').disabled = passSeats.length >= 4;
  }
  $('#passAdd').onclick = () => { const used = passSeats.map(q => q.team); const t = [0, 1, 2, 3].find(k => !used.includes(k)); passSeats.push({ name: TEAMS[t].name, team: t, bot: false }); renderPass(); };
  $('#startPass').onclick = () => { if (passSeats.every(s => s.bot)) return toast('At least one fleet needs a person.'); startLocal(passSeats.map(s => ({ name: s.name.trim() || TEAMS[s.team].name, team: s.team, bot: s.bot }))); };
  renderPass();

  // ---- online
  // Continue: the saved game on this device and the online rooms you're seated in (replaces the old Rejoin button)
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const p = st.players[st.turn]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.mode[data-mode="online"]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const urlCode = new URLSearchParams(location.search).get('room');
  if (urlCode) { document.querySelector('.mode[data-mode="online"]').click(); $('#joinCode').value = urlCode.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.mode[data-mode="online"]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }

  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), team: profile.team, bot: false }], created: Date.now() }); });
      if (ok) return enterRoom(room);
      room.stop(); if (adapter.petWorld) return joinRoom('HOME');
    }
    toast('Could not reach the server. Try again in a moment.');
  };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  async function joinRoom(code) {
    Snd.unlock();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc);
    const doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : 'No room with code ' + code + '.'); }
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That battle has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => {
        if (d.status !== 'lobby') return false; if (d.seats.some(s => s.cid === ME)) return; if (d.seats.length >= 4) return false;
        const used = d.seats.map(s => s.team); let t = profile.team; if (used.includes(t)) t = [0, 1, 2, 3].find(k => !used.includes(k));
        d.seats.push({ cid: ME, name: myName(), team: t, bot: false });
      });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.mode = 'online'; S.paused = false; S.pauseShown = false; room.start(1000); onDoc(room.doc, null); }
  async function updateMySeat() { await S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); if (!d.seats.some(q => q !== s && q.team === profile.team)) s.team = profile.team; }); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; const used = d.seats.map(s => s.team); const t = [0, 1, 2, 3].find(k => !used.includes(k)); d.seats.push({ cid: 'bot-' + t, name: TEAMS[t].name, team: t, bot: true }); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); renderTeams();
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied!'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.game = SS.newGame({ players: d.seats.map(s => ({ name: s.name, team: s.team, bot: s.bot, cid: s.cid })) }); });

  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    doc.seats.forEach(s => {
      const row = el('div', 'seat', `<span class="dot" style="background:${TEAMS[s.team].color}"></span><div class="nm">${esc(s.name)}</div>${s.cid === doc.host ? '<span class="tag">👑 Host</span>' : ''}${s.cid === ME ? '<span class="tag" style="background:rgba(95,225,255,.25)">You</span>' : ''}${s.bot && doc.host === ME ? '<button class="btn small ghost" data-x>✕</button>' : ''}`);
      const x = row.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(row);
    });
    for (let i = doc.seats.length; i < 4; i++) box.appendChild(el('div', 'seat', '<span class="dot" style="border:2px dashed rgba(255,255,255,.25)"></span><div class="nm" style="color:var(--muted)">Open seat</div>'));
    const host = doc.host === ME;
    $('#startOnline').classList.toggle('hidden', !host); $('#addBot').classList.toggle('hidden', !host); $('#lobbyWait').classList.toggle('hidden', host);
    $('#startOnline').disabled = doc.seats.length < 2;
    renderTeams(doc.seats.filter(s => s.cid !== ME).map(s => s.team));
  }
  function onDoc(doc) {
    if (!doc) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); leaveRoom(); return; }
    if (doc.status === 'lobby') {
      if (!$('#game').classList.contains('hidden')) showTitle();
      if (!doc.seats.some(s => s.cid === ME)) { S.room && S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; }
      return renderLobby(doc);
    }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That battle has already started.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) { S.game = null; showGame(); S.lastFx = doc.game.fx.seq; } // (re)joining: don't replay old moves
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.lastFx = 0; S.overShown = false; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online battle', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }

  // ================= GAME =================
  let R = null;
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new battle?', 'You have a saved game on this device. A new one replaces it.', () => startLocal(players, true), 'Start new');
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.mode = 'local'; S.viewer = null; S.overShown = false; S.paused = false; S.game = SS.newGame({ players }); S.hist = [S.game]; S.seenSeq = Object.fromEntries(S.game.players.map(q => [q.id, S.game.fx.seq])); showGame(); saveLocal(); onState();
  }
  // ---------- pause, save and come back ----------
  const saveDetail = st => `round ${st.round} of ${SS.MAX_ROUNDS}`;
  const localLabel = st => { const h = st.players.filter(p => !p.bot).length, b = st.players.length - h; return h > 1 ? 'One-device battle' + (b ? ` + ${b} bot${b > 1 ? 's' : ''}` : '') : 'Battle vs ' + (b === 1 ? 'a bot' : b + ' bots'); };
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    Saves.saveLocal({ v: 1, game: st, viewer: S.viewer }, { label: localLabel(st), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !p.game.players) return;
    Snd.unlock(); closeOverlay(); if (S.room) { S.room.stop(); S.room = null; }
    S.mode = 'local'; S.overShown = false; S.paused = false; S.sel = null; S.inspect = null; S.lastTurnKey = null; S.viewer = null; S.acting = false;
    S.game = p.game; S.hist = [S.game]; S.seenSeq = {}; showGame(); onState();
    // pass and play: whoever's turn it is takes the device back behind the curtain
    const st = S.game; if (humans().length > 1 && st.phase === 'play' && !st.players[st.turn].bot) showPassCover(st.turn);
    toast('Welcome back. Your battle is just as you left it.');
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to battle.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the battle waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => leaveForNow(), quitLabel: 'Leave for now' });
  }
  const isPaused = () => !!(S.paused || (S.mode === 'online' && S.doc && S.doc.paused));
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your battle is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; scheduleBot(); refresh(); },
      quit: () => { S.paused = false; S.game = null; showTitle(); cont.render(); }, quitLabel: 'Save and quit' });
  }
  function leaveForNow() {
    S.pauseShown = false; Saves.closePause(); clearTimeout(S.botT);
    if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); }
    else toast('Rejoin from Continue on the start screen.');
    if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.game = null; S.paused = false; showTitle(); cont.render();
  }
  function endForGood() {
    clearTimeout(S.botT); Saves.closePause(); S.pauseShown = false;
    if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.doc = null; } else Saves.clearLocal();
    S.game = null; S.paused = false; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render();
  }
  $('#pauseBtn').onclick = () => pause();
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitleArt();
    if (!R) R = (window.SSRender3D && window.SSRender3D.supported() ? window.SSRender3D : R0).Renderer($('#cv'), { onTap, insetLeft: () => ($('#gauge') ? $('#gauge').offsetWidth : 0), onBoom: (big, kind) => kind === 'splash' ? Snd.splash() : Snd.boom(big), onSound: (k, delay) => setTimeout(() => { const f = { move: 'move', sat: 'laser', sub: 'missile', heli: 'rockets', hover: 'splash', ram: 'boom' }[k]; if (f && Snd[f]) Snd[f](); }, Math.max(0, delay * 1000)),
      // watchable moves: your own orders skip the beats; a pause holds them; the dock follows them
      isMine: owner => owner === S.viewer && mine(owner) && !document.getElementById('passCover'), held: isPaused, fast: fastBots,
      seq: info => { S.seqInfo = info; if (!S.game) return; if (!info) { seen(); refresh(); scheduleBot(); } else renderHUD(); } }); else R.resize();
    { let v = null; try { v = localStorage.getItem(viewKey()); } catch (e) { /* storage blocked */ } applyView(v || (R.is3D ? 'flat' : innerWidth >= 900 ? 'stack' : 'flat')); }
    document.querySelectorAll('.cam3d').forEach(b => b.classList.toggle('hidden', !R.rotate));
    S.lastFx = S.game ? S.game.fx.seq : 0; S.animEnd = 0; S.overShown = false; S.sel = null; S.posted = null; renderLayers();
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); Saves.closePause(); S.pauseShown = false; $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitleArt(); if (cont) cont.render(); }

  const humans = () => S.game.players.filter(p => !p.bot);
  const mine = pid => pid != null && pid >= 0 && (S.mode === 'local' ? !S.game.players[pid].bot : S.game.players[pid].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const myTurn = () => { const st = S.game; return st && st.phase === 'play' && st.turn === S.viewer && mine(st.turn) && !S.acting && !(R && R.watching && R.watching()); };
  // pass and play: what each person has watched, so after the hand-over they see every order they missed
  function seen() { const st = S.game, v = S.viewer; if (S.seenSeq && st && v != null && v >= 0 && !document.getElementById('passCover') && !(R && R.watching && R.watching())) S.seenSeq[v] = st.fx.seq; }
  function catchUp(pid) {
    const st = S.game, h = S.hist || [], from = S.seenSeq && S.seenSeq[pid]; if (from == null || !R || !R.snap || from >= st.fx.seq) return;
    const i = h.findIndex(q => q.gid === st.gid && q.fx.seq === from); if (i < 0) return;
    const list = []; let last = from; for (const q of h.slice(i + 1)) for (const f of q.fxHist || []) if (f.seq > last) { list.push(f); last = f.seq; }
    if (!list.length) return;
    R.snap(h[i]); S.animEnd = 0; S.calm = h[i]; refresh(); S.lastFx = Math.max(S.lastFx, last); handleFx(list); renderHUD();
  }

  function computeViewer() {
    const st = S.game;
    if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME);
    if (!st.players[st.turn].bot) return st.turn;
    if (S.viewer != null && !st.players[S.viewer].bot) return S.viewer;
    return humans()[0].id;
  }

  function selection() {
    const st = S.game; if (S.sel == null || !myTurn()) return null;
    const u = st.units[S.sel]; if (!u || !u.alive || u.acted || u.owner !== S.viewer) return null;
    const moves = SS.legal(st, S.viewer).filter(a => a.t === 'move' && a.u === u.id).map(a => ({ x: a.x, y: a.y, attack: SS.targetsAt(st, u.owner, u.type, a.x, a.y, true).length > 0 }));
    return { u: u.id, moves };
  }

  function onState() {
    const st = S.game; if (!st) return;
    const prevViewer = S.viewer; S.viewer = computeViewer();
    const turnKey = st.round + ':' + st.turn; const turnChanged = turnKey !== S.lastTurnKey; S.lastTurnKey = turnKey;
    if (turnChanged) S.sel = null;
    if (S.sel != null) { const u = st.units[S.sel]; if (!u || !u.alive || u.acted) S.sel = null; }
    if (S.mode === 'local' && humans().length > 1 && st.phase === 'play' && !st.players[st.turn].bot && turnChanged && prevViewer != null && prevViewer !== st.turn) showPassCover(st.turn);
    if (!(R.watching && R.watching())) S.calm = S.lastState || st; // what the board showed before this update
    R.setState(st, S.viewer, selection(), S.filter);
    handleFx(); seen(); S.lastState = st;
    renderHUD(); renderLayers();
    if (turnChanged && st.phase === 'play' && mine(st.turn) && st.turn === S.viewer) { Snd.turn(); if (R.skipOff) R.skipOff(); } // Skip ▸▸ lasts until your turn
    scheduleBot();
    if (st.phase === 'over' && !S.overShown) { S.overShown = true; const later = () => { if (R && R.busy && R.busy()) return setTimeout(later, 250); setTimeout(showGameOver, 500); }; later(); }
  }
  function refresh() { R.setState(S.game, S.viewer, selection(), S.filter); renderHUD(); renderLayers(); }

  async function commit(pid, act) {
    if (S.acting) return; const st = S.game;
    if (isPaused()) { if (!st.players[pid].bot) toast('The game is paused.'); return; }
    if (!SS.isLegal(st, pid, act)) return toast('That order isn\'t possible right now.');
    S.sel = null;
    if (S.mode === 'local') { S.game = SS.apply(st, pid, act); if (S.hist) { S.hist.push(S.game); if (S.hist.length > 80) S.hist.shift(); } saveLocal(); onState(); return; }
    S.acting = true; const base = st.v, seed = st.gid; const next = SS.apply(st, pid, act); let paused = false;
    try { const ok = await S.room.edit(d => { if (d.paused) { paused = true; return false; } if (!d.game || d.game.v !== base || d.game.gid !== seed) return false; d.game = next; }); if (!ok) toast(paused ? 'The game is paused.' : 'The battle moved on. Try again.'); }
    finally { S.acting = false; }
  }

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    if (!st.players[st.turn].bot || isPaused()) return;
    let driver = isHost();
    if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 7000) { const fh = st.players.find(q => !q.bot && q.cid); driver = fh && fh.cid === ME; }
    if (!driver) return;
    // one order at a time: wait until everything on the board has finished playing (on the board's own clock)
    if (R && R.busy && R.busy()) { S.botT = setTimeout(scheduleBot, 150); return; }
    S.botT = setTimeout(() => { if (S.game !== st || isPaused()) return; if (R && R.busy && R.busy()) return scheduleBot(); commit(st.turn, SS.botAction(st, st.turn)); }, 450 + Math.random() * 250);
  }

  // replay every event since the last one this screen showed, one after another
  // (times are on the board's own clock, R.now, so a pause or a Skip moves everything together)
  function handleFx(given) {
    const st = S.game; const hist = given || (st.fxHist || []).filter(f => f.seq > S.lastFx);
    if (!hist.length) return;
    const list = hist; // gaps (missed polls) still replay what we have
    if (!given) S.lastFx = list[list.length - 1].seq;
    const now = R.now; let at = Math.max(now, S.animEnd || 0);
    if (at - now > 20) at = now + 20; // never fall far behind (Skip catches up at once)
    for (const f of list) {
      const delay = at - now;
      const secs = R.play(f, delay);
      at = now + secs;
      if (f.kind === 'reinforce') setTimeout(() => toast(`Reinforcements: a new ${SS.NAME[f.type]} joins ${st.players[st.units[f.u].owner].name}.`), delay * 1000);
      const dh = (f.hits || []).find(h => h.destroyed); if (dh) setTimeout(() => toast(`${st.players[dh.pid].name}'s HQ is knocked out!`), secs * 1000 - 600);
    }
    S.animEnd = at; S.busyUntil = performance.now() + (at - now) * 1000;
  }

  // ---------- HUD ----------
  function renderLayers() {
    const box = $('#gauge'); box.innerHTML = '';
    const team = S.game && S.viewer != null && S.viewer >= 0 ? S.game.players[S.viewer].team : profile.team;
    const selL = S.sel != null && S.game && S.game.units[S.sel] ? SS.LAYER[S.game.units[S.sel].type] : -1;
    [[3, 'sat', 'Orbit'], [2, 'heli', 'Air'], [1, 'hover', 'Surface'], [0, 'sub', 'Deep']].forEach(([L, type, name]) => {
      const b = el('button', 'band' + (S.filter >= 0 && S.filter !== L ? ' dim' : '') + (selL === L ? ' mark' : ''), `<img src="${icon(type, team, 64)}" alt=""><b>${name}</b>`);
      b.dataset.l = L; b.setAttribute('aria-pressed', S.filter === L ? 'true' : 'false'); b.title = `Show only the ${name} layer`;
      b.onclick = () => { S.filter = S.filter === L ? -1 : L; renderLayers(); refresh(); };
      box.appendChild(b);
    });
    const all = el('button', S.filter < 0 ? 'on' : '', 'All layers'); all.id = 'gaugeAll'; all.onclick = () => { S.filter = -1; renderLayers(); refresh(); };
    box.appendChild(all);
  }

  function renderHUD() {
    const st = S.game, v = S.viewer;
    // while a rival's order plays out, the fleet chips and the log show the board as it stands on screen (no spoilers)
    const shown = R && R.watching && R.watching() && S.calm && S.calm.gid === st.gid ? S.calm : st;
    const fb = $('#fleets'); fb.innerHTML = '';
    st.players.forEach(p => {
      const sp = shown.players[p.id] || p, n = shown.units.filter(u => u.alive && u.owner === p.id).length; const col = TEAMS[p.team].color;
      const c = el('div', 'fchip' + (st.turn === p.id && st.phase === 'play' ? ' turn' : '') + (p.alive ? '' : ' out'));
      c.style.color = col;
      c.innerHTML = `<i style="background:${col}"></i><span style="color:var(--ink)">${esc(p.name)}${S.mode === 'online' && p.id === v ? ' (you)' : ''}${p.bot ? ' <span title="Bot">🤖</span>' : ''}</span><span class="stat" title="HQ shields">🏰 ${sp.alive ? sp.hq.hp : 0}</span><span class="stat" title="Units">⚓ ${n}</span>`;
      fb.appendChild(c);
    });
    { const t = fb.querySelector('.fchip.turn'); if (t && fb.scrollWidth > fb.clientWidth) fb.scrollLeft = Math.max(0, t.offsetLeft - fb.offsetLeft - 8); }
    const yours = myTurn();
    const pips = $('#pips'); pips.innerHTML = '';
    for (let i = 0; i < SS.ORDERS; i++) pips.appendChild(el('div', 'pip' + (i < st.orders && st.phase === 'play' ? ' on' : '')));
    pips.style.opacity = yours ? 1 : 0.35;
    const cur = st.players[st.turn];
    let hint;
    if (st.phase === 'over') hint = st.winner != null ? `<b>${esc(st.players[st.winner].name)}</b> wins!` : 'Time! It\'s a tie.';
    else if (R && R.watching && R.watching()) { const q = S.seqInfo, u = q && st.units[q.u], who = q ? esc(st.players[q.pid].name) : esc(cur.name); hint = !q || !u ? `<b>${who}</b> is moving…` : `<b>${who}</b> ${q.stage === 'select' ? `picks a ${SS.NAME[u.type]}.` : q.stage === 'target' ? (q.attack ? 'attacks the red square!' : q.kind === 'fire' ? 'fires!' : 'moves to the blue square.') : q.attack ? 'attacks!' : 'moves.'} <span style="opacity:.8">Tap the board to skip.</span>`; }
    else if (!yours) hint = cur.bot ? `<b>${esc(cur.name)}</b> is moving…` : `Waiting for <b>${esc(cur.name)}</b>…`;
    else if (S.sel != null) hint = `Tap a <b>blue square</b> to move or a <b>red square</b> to attack. <span style="opacity:.8">Round ${st.round}/${SS.MAX_ROUNDS}</span>`;
    else hint = `Your turn: <b>${st.orders} order${st.orders === 1 ? '' : 's'}</b>. Tap one of your units. <span style="opacity:.8">Round ${st.round}/${SS.MAX_ROUNDS}</span>`;
    $('#hint').innerHTML = hint;
    $('#endTurn').disabled = !yours;
    const sk = $('#skipBtn'); if (sk) sk.classList.toggle('hidden', !(R && R.watching && R.watching()));
    const sel = S.sel != null ? st.units[S.sel] : null;
    const canFire = yours && sel && SS.legal(st, v).some(a => a.t === 'fire' && a.u === sel.id);
    $('#fireBtn').classList.toggle('hidden', !canFire);
    renderUnitCard(sel || S.inspect);
    const ll = $('#logList'); ll.innerHTML = '';
    shown.log.slice().reverse().slice(0, 40).forEach(l => ll.appendChild(el('div', 'logLine', esc(l.t))));
    $('#ticker').textContent = shown.log.length ? shown.log[shown.log.length - 1].t : '';
    $('#sideChain').innerHTML = chainHTML(v != null && v >= 0 ? st.players[v].team : 1);
  }

  function renderUnitCard(u) {
    const box = $('#unitCard'); const st = S.game;
    if (!u || !u.alive) { box.innerHTML = `<div class="txt">Satellites zap Choppers, Choppers blast Hovercraft, Hovercraft sink Subs, and Subs hit Satellites. Stop on an enemy of your own type to ram it. Choppers and Hovercraft attack HQs.</div>`; return; }
    const P = st.players[u.owner]; const L = SS.LAYER[u.type];
    const hqNote = u.type === 'heli' ? ' Hits an HQ by flying over it.' : u.type === 'hover' ? ' Hits an HQ from the square next to it.' : '';
    const moveNote = { sub: 'water only', hover: 'water and beaches', heli: 'anywhere', sat: 'anywhere, wraps around the edges' }[u.type];
    box.innerHTML = `<img src="${icon(u.type, P.team, 96)}" alt=""><div class="txt"><b>${esc(P.name)}: ${SS.NAME[u.type]}</b>, ${SS.LAYERS[L]} layer<br>Moves ${SS.RANGE[u.type]} (${moveNote}). Hunts <b>${SS.PLURAL[SS.PREY[u.type]]}</b>. Hunted by <b>${SS.PLURAL[SS.HUNTER[u.type]]}</b>.${hqNote}${u.acted && u.owner === st.turn ? ' <i>Already moved.</i>' : ''}</div>`;
  }

  // ---------- taps ----------
  function onTap(p) {
    Snd.unlock();
    const st = S.game; if (!st) return;
    if (!myTurn()) { if (p.unit) { S.inspect = p.unit; renderHUD(); } else if (st.phase === 'play') toast(st.players[st.turn].bot ? `${st.players[st.turn].name} is moving.` : `It's ${st.players[st.turn].name}'s turn.`); return; }
    const selNow = selection();
    if (selNow && p.inside && selNow.moves.some(m => m.x === p.x && m.y === p.y) && !(p.unit && p.unit.owner === S.viewer && !p.unit.acted && p.unit.id !== selNow.u && !selNow.moves.some(m => m.x === p.unit.x && m.y === p.unit.y))) {
      commit(S.viewer, { t: 'move', u: selNow.u, x: p.x, y: p.y }); return;
    }
    if (p.unit && p.unit.owner === S.viewer) {
      if (p.unit.acted) { toast(`That ${SS.NAME[p.unit.type]} already moved this turn.`); S.inspect = p.unit; S.sel = null; refresh(); return; }
      S.sel = S.sel === p.unit.id ? null : p.unit.id; S.inspect = null; Snd.select(); refresh(); return;
    }
    if (p.unit) { S.inspect = p.unit; S.sel = null; refresh(); return; }
    if (S.sel != null) { S.sel = null; refresh(); }
  }
  $('#skipBtn').onclick = () => { if (R && R.skip) R.skip(true); };
  $('#fireBtn').onclick = () => { if (S.sel != null) commit(S.viewer, { t: 'fire', u: S.sel }); };
  $('#endTurn').onclick = () => { const st = S.game; if (!myTurn()) return; if (st.orders > 0) confirmSheet('End your turn?', `You still have ${st.orders} order${st.orders === 1 ? '' : 's'}.`, () => commit(S.viewer, { t: 'end' })); else commit(S.viewer, { t: 'end' }); };
  $('#zIn').onclick = () => R.zoom(1.25); $('#zOut').onclick = () => R.zoom(0.8); $('#fitBtn').onclick = () => R.reset();
  // flat board or four stacked tables (one per layer); remembered on this device
  // 3D: 'stack' spreads the four layers apart; 2D fallback: four stacked tables
  const viewKey = () => (R && R.is3D ? 'ss:view3d' : 'ss:view');
  function applyView(v) { if (!R) return; R.setView(v); try { localStorage.setItem(viewKey(), v); } catch (e) { /* storage blocked */ } const b = $('#viewBtn'); if (b) { b.setAttribute('aria-pressed', v === 'stack'); b.title = R.is3D ? (v === 'stack' ? 'Put the four layers back together' : 'Spread the four layers apart') : (v === 'stack' ? 'Show one board' : 'Show the four layers as stacked tables'); b.setAttribute('aria-label', b.title); } }
  $('#rotL').onclick = () => R && R.rotate && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate && R.rotate(-Math.PI / 4);
  $('#tiltBtn').onclick = () => { if (R && R.tilt) R.tilt(); };
  $('#viewBtn').onclick = () => applyView(R.view === 'stack' ? 'flat' : 'stack');

  function showGameOver() {
    const st = S.game; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const w = st.winner != null ? st.players[st.winner] : null;
    const iWon = w && mine(w.id) && (S.mode === 'online' || humans().length === 1);
    const col = w ? TEAMS[w.team].color : '#c9f6ff';
    const status = (p, i) => st.scores ? (st.scores[i] < 0 ? 'knocked out' : st.scores[i] + ' points') : p.alive ? `HQ standing · ${'🛡️'.repeat(Math.max(0, p.hq.hp))}` : 'knocked out';
    const scores = `<ul style="list-style:none;padding:0;margin:0 0 14px;text-align:left;display:inline-block">${st.players.map((p, i) => `<li style="margin:3px 0"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${TEAMS[p.team].color};margin-right:8px"></span><b>${esc(p.name)}</b>: ${status(p, i)}</li>`).join('')}</ul>`;
    const ov = overlay(`<div class="sheet" style="text-align:center">${w ? `<img src="${icon('heli', w.team, 200)}" style="width:110px;height:110px" alt=""><div class="win" style="color:${col}">${iWon ? 'Victory!' : esc(w.name) + ' wins!'}</div><p>${st.scores ? 'Most points when time ran out.' : 'The last HQ standing, from the sea floor to orbit.'}</p>` : '<div class="win">Tie!</div>'}${scores}<div class="choices" id="overActs"></div></div>`, true);
    const box = ov.querySelector('#overActs');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ' ghost'), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Play again', () => { closeOverlay(); startLocal(st.players.map(p => ({ name: p.name, team: p.team, bot: p.bot })), true); }, true); add('Back to menu', () => { closeOverlay(); S.game = null; showTitle(); }); }
    else {
      if (isHost()) add('New battle with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map(p => ({ cid: p.cid || ('bot-' + p.team), name: p.name, team: p.team, bot: p.bot })); }); }, true);
      else box.appendChild(el('p', '', 'The host can start a new battle.'));
      add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); });
    }
    if (iWon) Snd.turn();
    postResult(st);
  }

  function postResult(st) {
    const matchId = (S.mode === 'online' && S.room ? S.room.code : 'local') + '-' + (st.gid >>> 0);
    if (S.posted === matchId) return; S.posted = matchId;
    const n = st.players.length; const place = new Array(n);
    let order;
    if (st.scores) order = st.players.map(p => p.id).sort((a, b) => (st.scores[b] - st.scores[a]) || ((st.players[b].outAt || 1e9) - (st.players[a].outAt || 1e9)));
    else order = st.players.map(p => p.id).sort((a, b) => (st.players[a].alive ? 1e9 : st.players[a].outAt || 0) < (st.players[b].alive ? 1e9 : st.players[b].outAt || 0) ? 1 : -1);
    order.forEach((id, i) => { place[id] = i > 0 && st.scores && st.scores[id] === st.scores[order[i - 1]] ? place[order[i - 1]] : i + 1; });
    const local = p => !p.bot && (S.mode === 'local' || p.cid === ME);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId, mode: S.mode === 'online' ? 'online' : humans().length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: st.players.map(p => ({ name: p.name, cid: p.bot ? null : S.mode === 'online' ? p.cid : (p.id === (humans()[0] || {}).id ? ME : null), bot: p.bot, local: local(p), place: place[p.id], won: st.winner === p.id, score: st.scores && st.scores[p.id] >= 0 ? st.scores[p.id] : null })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); else window.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch (e) { /* ignore */ }
  }

  // ---------- overlays ----------
  function overlay(html, sticky) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!sticky && e.target === o)) o.remove(); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay() { $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, yesLabel) { const o = overlay(`<div class="sheet"><h2>${title}</h2><p>${text}</p><div class="row"><button class="btn ghost" data-close style="flex:1">Not now</button><button class="btn go" id="yes" style="flex:1">${yesLabel || 'Yes'}</button></div></div>`); o.querySelector('#yes').onclick = () => { o.remove(); yes(); }; }
  function toast(t) {
    const inGame = !$('#game').classList.contains('hidden'); const n = el('div', 'toast', esc(t));
    if (inGame) { const box = $('#toasts'); box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); }
    else { Object.assign(n.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 50 }); document.body.appendChild(n); }
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3000);
  }
  function showPassCover(pid) {
    const p = S.game.players[pid]; const col = TEAMS[p.team].color;
    const d = el('div', '', `<div><img src="${icon('heli', p.team, 260)}" style="width:130px;height:130px" alt=""><h2 style="font-family:var(--display);font-weight:400;color:${col};font-size:28px;margin:10px 0 4px">Pass to ${esc(p.name)}</h2><p style="color:var(--muted)">Hand over the device, then tap to take command.</p><button class="btn go">Ready!</button></div>`);
    d.id = 'passCover'; d.onclick = () => { d.remove(); catchUp(pid); }; document.body.appendChild(d);
  }

  const RULES = `<div class="sheet rules"><h2>How to play</h2>
    <p>Four layers share every square of the sea: <b>Deep</b> (submarines), <b>Surface</b> (hovercraft), <b>Air</b> (choppers) and <b>Orbit</b> (satellites). Each square holds one unit per layer, so up to four can stack. Knock out every enemy HQ to win.</p>
    <h3>Your turn: 3 orders</h3><ul>
      <li>Each order moves one unit (each unit once per turn), or <b>fires</b> a unit that's already sitting with its prey.</li>
      <li>Moves (any direction, diagonals too): Subs 2 through water only. Hovercraft 3 over water and beaches. Choppers 3, anywhere. Satellites 3, and they <b>wrap around the edges</b>, because they're in orbit.</li></ul>
    <h3>Who hunts whom</h3><ul>
      <li>🛰️ <b>Satellites</b> zap 🚁 Choppers.</li><li>🚁 <b>Choppers</b> blast 🚤 Hovercraft.</li><li>🚤 <b>Hovercraft</b> depth-charge 🌊 Subs.</li><li>🌊 <b>Subs</b> fire missiles up at 🛰️ Satellites.</li>
      <li>Stop on the square where your prey is (above or below you), and it's destroyed. Stop on an enemy of <b>your own type</b> to ram it.</li>
      <li>Red squares show where a move attacks.</li></ul>
    <h3>Watching the others</h3><ul>
      <li>Every rival order shows step by step: the unit it picked gets a ring, then its route and target are marked (red when it will hit something), then it moves or fires. On one device, the next commander sees every order they missed after the hand-over.</li>
      <li>Tap the board to skip one order, or <b>Skip ▸▸</b> for the rest. Want it quicker? Turn on <b>Fast bots</b> in the menu.</li></ul>
    <h3>HQs</h3><ul>
      <li>Every HQ has 3 shields. A <b>Chopper</b> flying over an enemy HQ, or a <b>Hovercraft</b> stopping next to one, knocks off a shield. Use Fire to hit it again next turn.</li>
      <li>When an HQ loses its last shield, that fleet is out.</li>
      <li>Every 4th round, a fleet that has lost units gets one back near its HQ.</li>
      <li>After round ${SS.MAX_ROUNDS}, points decide: 3 per HQ shield, 1 per unit, 1 per hit.</li></ul>
    <div class="foot"><button class="btn go" data-close>Got it</button></div></div>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-open="rules"]')) overlay(RULES); });
  $('#menuBtn').onclick = () => {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="choices"><button class="btn ghost" id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button>${S.mode === 'online' ? `<button class="btn ghost">Room code: <b style="letter-spacing:.2em">${S.room ? S.room.code : ''}</b></button>` : ''}<button class="btn ghost" id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}</button><button class="btn ghost" id="mPause">Pause</button><button class="btn ghost" id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button class="btn ghost" id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this game'}</button>${location.pathname.includes('/games/') ? '<a class="btn ghost" href="../../index.html" style="text-align:center;text-decoration:none">Back to the Arcade</a>' : ''}<button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); o.remove(); };
    o.querySelector('#mPause').onclick = () => { o.remove(); pause(); };
    o.querySelector('#mFast').onclick = () => { store.set('fastBots', !fastBots()); o.remove(); toast(fastBots() ? 'Fast bots on: rivals\' orders play quicker.' : 'Fast bots off: you\'ll see each unit picked, its target, then the order.'); };
    o.querySelector('#mLeave').onclick = () => { o.remove(); leaveForNow(); };
    o.querySelector('#mEnd').onclick = () => { o.remove(); confirmSheet(S.mode === 'online' ? 'Leave this battle for good?' : 'End this game?', S.mode === 'online' ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved battle is thrown away.', () => endForGood(), S.mode === 'online' ? 'Leave' : 'End it'); };
  };
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOverlay(); if (S.sel != null) { S.sel = null; refresh(); } } });

  // ================= TITLE ART =================
  let raf = null; const R0RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function startTitleArt() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'); const ART = R0.ART; const t0 = performance.now();
    const stars = Array.from({ length: 180 }, (_, i) => ({ x: Math.random(), y: Math.random() * 0.6, s: Math.random() * 1.5 + 0.2, p: Math.random() * 6 }));
    const loop = () => {
      const t = (performance.now() - t0) / 1000; const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hz = h * 0.68;
      let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#02030c'); g.addColorStop(0.55, '#0b1640'); g.addColorStop(1, '#1d4f86'); c.fillStyle = g; c.fillRect(0, 0, w, hz);
      for (const s of stars) { c.fillStyle = `rgba(230,240,255,${0.3 + 0.6 * Math.sin(t + s.p) ** 2})`; c.beginPath(); c.arc(s.x * w, s.y * hz, s.s, 0, 7); c.fill(); }
      // planet limb glow
      c.strokeStyle = 'rgba(120,210,255,.35)'; c.lineWidth = 3; c.beginPath(); c.ellipse(w / 2, hz + h * 0.9, w * 1.1, h * 0.95, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      // sea
      g = c.createLinearGradient(0, hz, 0, h); g.addColorStop(0, '#1a5f8f'); g.addColorStop(0.4, '#0b3558'); g.addColorStop(1, '#041528'); c.fillStyle = g; c.fillRect(0, hz, w, h - hz);
      for (let i = 0; i < 40; i++) { const y = hz + 6 + i * i * 0.35; c.strokeStyle = `rgba(160,230,255,${0.12 - i * 0.002})`; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 40 + t * 1.5 + i) * (1 + i * 0.08)); c.stroke(); }
      const sc = Math.max(1.6, Math.min(w, h) / 260);
      const unit = (type, x, y, s, face, team) => { c.save(); c.translate(x, y); c.scale(s * face, s); ART[type](c, TEAMS[team].color, t); c.restore(); };
      unit('sat', ((t * 0.04) % 1.2 - 0.1) * w, h * 0.16, sc * 1.1, 1, 1);
      unit('sat', (1 - ((t * 0.03 + 0.5) % 1.2) + 0.1) * w, h * 0.3, sc * 0.8, -1, 0);
      unit('heli', w * 0.22 + Math.sin(t * 0.5) * 30, h * 0.46 + Math.sin(t * 1.3) * 6, sc * 1.6, 1, 0);
      unit('heli', w * 0.8 + Math.sin(t * 0.4 + 2) * 30, h * 0.5 + Math.sin(t * 1.1) * 6, sc * 1.3, -1, 1);
      unit('hover', w * 0.62 + Math.sin(t * 0.3) * 40, hz + h * 0.08, sc * 1.6, -1, 2);
      c.save(); c.globalAlpha = 0.55; unit('sub', w * 0.3 + Math.sin(t * 0.25) * 50, hz + h * 0.2, sc * 1.8, 1, 3); c.restore();
      if (!R0RM) raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(raf); loop();
  }
  function stopTitleArt() { cancelAnimationFrame(raf); }
  startTitleArt();

  window.__ss = { S, SS, commit, ME, get R() { return R; }, startLocal, resumeLocal, refresh };
})();
