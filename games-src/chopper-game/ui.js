/* Strata Strike — screens, controls, turns, bots and online rooms. */
(function () {
  'use strict';
  const SS = window.SS, R0 = window.SSRender, Snd = window.GameSound, Net = window.GameNet, Help = window.SSHelp;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem('ss:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ss:' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const TEAMS = SS.TEAMS;
  const icon = (type, team, px) => R0.unitIcon(type, TEAMS[team == null ? 1 : team].color, px || 96);
  const ICON = { sub: '🌊', hover: '🚤', heli: '🚁', sat: '🛰️' };

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, filter: -1, lastFx: 0, busyUntil: 0, acting: false, botT: null, lastTurnKey: null, overShown: false,
    // the game explains itself: beats still to land (their counter changes), the bumped counters, the flow log, while-you-were-away buffers, the tour
    pend: [], bump: {}, flowLog: [], awayBuf: {}, awayLast: 0, awayGid: null, away: null, awayClosed: false, tour: null, tourAsked: null, look: null, hoverP: null, cache: {} };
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That battle has already started. Press Watch to see it.'); }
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
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game.seed = 0; } }); // someone watching sees none of anybody's secrets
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
    doc = Watch.look(doc);
    if (!doc) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); leaveRoom(); return; }
    if (doc.status === 'lobby') {
      if (!$('#game').classList.contains('hidden')) showTitle();
      if (!doc.seats.some(s => s.cid === ME)) { S.room && S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; }
      return renderLobby(doc);
    }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That battle has already started. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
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
      isMine: owner => owner === S.viewer && mine(owner) && !document.getElementById('passCover'), held: isPaused, fast: fastBots, onHover,
      seq: info => { S.seqInfo = info; if (!S.game) return; if (!info) { flushBeats(); seen(); refresh(); scheduleBot(); } else renderHUD(); } }); else R.resize();
    { let v = null; try { v = localStorage.getItem(viewKey()); } catch (e) { /* storage blocked */ } applyView(v || (R.is3D ? 'flat' : innerWidth >= 900 ? 'stack' : 'flat')); }
    document.querySelectorAll('.cam3d').forEach(b => b.classList.toggle('hidden', !R.rotate));
    S.lastFx = S.game ? S.game.fx.seq : 0; S.animEnd = 0; S.overShown = false; S.sel = null; S.posted = null; renderLayers();
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); Saves.closePause(); S.pauseShown = false; $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitleArt(); if (cont) cont.render(); }

  const humans = () => S.game.players.filter(p => !p.bot);
  const mine = pid => pid != null && pid >= 0 && (S.mode === 'local' ? !S.game.players[pid].bot : !Watch.on && S.game.players[pid].cid === ME);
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
    // your turn starts: sum up what the others did while you were away
    if (turnChanged && st.phase === 'play' && mine(st.turn) && st.turn === S.viewer) { const buf = S.awayBuf[st.turn] || []; S.awayBuf[st.turn] = []; const L = buf.length ? Help.away(buf, st, st.turn) : []; S.away = L.length ? { lines: L, round: st.round } : null; S.awayClosed = false; }
    renderHUD(); renderLayers(); maybeTour();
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
      trackAway(f);
      flowBeat(f, now + (f.kind === 'reinforce' ? delay + 0.3 : Math.max(delay, secs - 0.5))); // gains and losses: a toast with the numbers as the beat lands (board clock)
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
    // the counters change when each hit lands on the board, not before (beats still playing are held back)
    const cnt = shownCounts(), quietNow = !(R && R.busy && R.busy());
    st.players.forEach(p => {
      const n = cnt.n[p.id]; const col = TEAMS[p.team].color, bp = S.bump[p.id] && Date.now() - S.bump[p.id].at < 900 ? S.bump[p.id] : null;
      const c = el('div', 'fchip' + (st.turn === p.id && st.phase === 'play' ? ' turn' : '') + (cnt.out[p.id] ? ' out' : '') + (p.id === v ? ' me' : ''));
      c.style.color = col; if (quietNow) c.title = Help.fleetStatus(st, v != null && v >= 0 ? v : 0, p.id).text;
      c.innerHTML = `<i style="background:${col}"></i><span style="color:var(--ink)">${esc(p.name)}${S.mode === 'online' && p.id === v ? ' (you)' : ''}${p.bot ? ' <span title="Bot">🤖</span>' : ''}</span><span class="stat${bp && bp.hp ? ' bump' : ''}" title="HQ shields">🏰 ${cnt.hp[p.id]}</span><span class="stat${bp && bp.n ? ' bump' : ''}" title="Units">⚓ ${n}</span>`;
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
    // a picked unit always shows Fire; greyed when it has nothing to hit, and a tap says why
    const fb2 = $('#fireBtn'); fb2.classList.toggle('hidden', !(yours && sel && sel.owner === v && !sel.acted)); fb2.classList.toggle('off', !canFire); fb2.setAttribute('aria-disabled', canFire ? 'false' : 'true');
    showCard();
    renderCoach(); renderOpts(); renderAway(); tourHi();
    // the help waits for the board: once the orders on screen have played out, refresh it
    if (R && R.busy && R.busy() && !S.idleT) S.idleT = setTimeout(function idle() { if (!S.game) { S.idleT = null; return; } if (R.busy()) { S.idleT = setTimeout(idle, 200); return; } S.idleT = null; showCard(); renderCoach(); renderOpts(); renderAway(); tourHi(); }, 200);
    const ll = $('#logList'); ll.innerHTML = '';
    shown.log.slice().reverse().slice(0, 40).forEach(l => ll.appendChild(el('div', 'logLine', esc(l.t))));
    $('#ticker').textContent = shown.log.length ? shown.log[shown.log.length - 1].t : '';
    $('#sideChain').innerHTML = chainHTML(v != null && v >= 0 ? st.players[v].team : 1);
  }

  // ---------- cards: hover (mouse) or tap any unit, HQ or square ----------
  // what the card shows: the square or unit under the mouse, else the picked unit, else the one tapped
  function cardTarget() {
    const st = S.game; if (!st) return null;
    const h = S.hoverP; if (h) return h.unit ? { unit: st.units[h.unit.id] } : h.inside ? { x: h.x, y: h.y } : null;
    if (S.sel != null) return { unit: st.units[S.sel] };
    if (S.inspect) return { unit: st.units[S.inspect.id] };
    if (S.look) return { x: S.look.x, y: S.look.y };
    return null;
  }
  function showCard() {
    const box = $('#unitCard'), st = S.game; if (!st) return;
    const t = cardTarget(), u = t && t.unit && t.unit.alive ? t.unit : null, me = S.viewer != null && S.viewer >= 0 ? S.viewer : 0;
    const calm = !(R && R.busy && R.busy()); // no numbers from orders still playing out on the board
    let marks = [];
    if (u) {
      const P = st.players[u.owner]; const L = SS.LAYER[u.type];
      const hqNote = u.type === 'heli' ? ' Hits an HQ by flying over it.' : u.type === 'hover' ? ' Hits an HQ from the square next to it.' : '';
      const moveNote = { sub: 'water only', hover: 'water and beaches', heli: 'anywhere', sat: 'anywhere, wraps around the edges' }[u.type];
      let extra = '';
      if (calm) {
        const s1 = Help.unitStatus(vw(), me, u); if (s1.text) extra += `<span class="st ${s1.level}">${esc(s1.text)}</span>`;
        if (u.owner !== me) { const I = Help.intentsOf(myIntents(), u.id); marks = I.map(i => ({ from: i.from, to: i.to, type: i.type, hit: i.hits.length > 0 })); extra += I.length ? I.map(i => `<span class="intent">${esc(i.text)}</span>`).join('') : `<span class="intent">Next ${esc(P.name)} turn: it likely stays put.</span>`; }
      }
      box.innerHTML = `<img src="${icon(u.type, P.team, 96)}" alt=""><div class="txt"><b>${esc(P.name)}: ${SS.NAME[u.type]}</b>, ${SS.LAYERS[L]} layer at ${SS.sqName(u.x, u.y)}<br>Moves ${SS.RANGE[u.type]} (${moveNote}). Hunts <b>${SS.PLURAL[SS.PREY[u.type]]}</b>. Hunted by <b>${SS.PLURAL[SS.HUNTER[u.type]]}</b>.${hqNote}${extra}</div>`;
      box.dataset.card = 'unit';
    } else if (t && t.x != null && t.x >= 0) {
      const c = Help.squareCard(st, me, t.x, t.y), hq = SS.hqAt(st, t.x, t.y);
      box.innerHTML = `<div class="txt"><b>${esc(c.title)}</b>${hq && calm ? `<span class="st ${Help.hqStatus(st, me, hq.id).level}">${esc(Help.hqStatus(st, me, hq.id).text)}</span>` : ''}<span class="rows">${c.rows.map(r => `<span>${r.name}</span><span>${esc(r.text)}</span>`).join('')}</span></div>`;
      box.dataset.card = hq ? 'hq' : 'square';
    } else {
      const f = calm && S.viewer != null && S.viewer >= 0 ? Help.fleetStatus(st, me, me) : null;
      box.innerHTML = `<div class="txt">${f ? `<b>Your fleet:</b> ${esc(f.text)}<br>` : ''}Satellites zap Choppers, Choppers blast Hovercraft, Hovercraft sink Subs, and Subs hit Satellites. Stop on an enemy of your own type to ram it. Choppers and Hovercraft attack HQs. <span class="long">Hover or tap anything for its card.</span></div>`;
      box.dataset.card = 'fleet';
    }
    if (R && R.setMarks) R.setMarks(marks);
  }
  function onHover(p) { S.hoverP = p && (p.unit || p.inside) ? p : null; if (S.game) showCard(); }

  // ---------- taps ----------
  // look without acting (a long press, or any tap when it isn't your turn): a unit's card, an HQ's card, or a square's
  function lookAt(p) {
    S.hoverP = null;
    if (p.unit) { S.inspect = p.unit; S.look = null; }
    else if (p.inside) { S.inspect = null; S.look = { x: p.x, y: p.y }; }
    else { S.inspect = null; S.look = null; }
    renderHUD();
  }
  function onTap(p, long) {
    Snd.unlock();
    const st = S.game; if (!st) return;
    if (long) return lookAt(p);
    if (!myTurn()) { if (p.unit || (p.inside && SS.hqAt(st, p.x, p.y))) lookAt(p); else { S.inspect = null; S.look = null; renderHUD(); if (st.phase === 'play') toast(st.players[st.turn].bot ? `${st.players[st.turn].name} is moving.` : `It's ${st.players[st.turn].name}'s turn.`); } return; }
    const selNow = selection();
    if (selNow && p.inside && selNow.moves.some(m => m.x === p.x && m.y === p.y) && !(p.unit && p.unit.owner === S.viewer && !p.unit.acted && p.unit.id !== selNow.u && !selNow.moves.some(m => m.x === p.unit.x && m.y === p.unit.y))) {
      commit(S.viewer, { t: 'move', u: selNow.u, x: p.x, y: p.y }); return;
    }
    if (p.unit && p.unit.owner === S.viewer) {
      if (p.unit.acted) { toast(`That ${SS.NAME[p.unit.type]} already moved this turn.`); S.inspect = p.unit; S.sel = null; refresh(); return; }
      S.sel = S.sel === p.unit.id ? null : p.unit.id; S.inspect = null; Snd.select(); refresh(); return;
    }
    // a square the picked unit can't reach: say why, with the checklist
    if (selNow && p.inside) {
      const u = st.units[selNow.u], c = Help.checklist(vw(), S.viewer, { t: 'move', u: u.id, x: p.x, y: p.y });
      if (!c.ok) checkToast(`Can't move your ${SS.NAME[u.type]} to ${SS.sqName(p.x, p.y)}`, c);
      S.sel = null; S.inspect = p.unit || null; S.look = null; refresh(); return;
    }
    if (p.unit) { S.inspect = p.unit; S.look = null; S.sel = null; refresh(); return; }
    // an HQ shows its card; empty space closes the card
    if (p.inside && SS.hqAt(st, p.x, p.y)) { S.inspect = null; S.look = { x: p.x, y: p.y }; S.sel = null; refresh(); return; }
    S.inspect = null; S.look = null; if (S.sel != null) S.sel = null; refresh();
  }
  $('#skipBtn').onclick = () => { if (R && R.skip) R.skip(true); };
  $('#fireBtn').onclick = () => {
    if (S.sel == null) return; const a = { t: 'fire', u: S.sel };
    if ($('#fireBtn').classList.contains('off')) { const u = S.game.units[S.sel]; return checkToast(`Your ${SS.NAME[u.type]} can't fire`, Help.checklist(vw(), S.viewer, a)); }
    commit(S.viewer, a);
  };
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
  function toast(t, cls, html) {
    const inGame = !$('#game').classList.contains('hidden'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), html ? t : esc(t));
    if (inGame) { const box = $('#toasts'); box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); }
    else { Object.assign(n.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', zIndex: 50 }); document.body.appendChild(n); }
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, cls && /chk/.test(cls) ? 5000 : 3000);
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
    <h3>Help on screen</h3><ul>
      <li>Your first battle starts with a short <b>guided tour</b> on the real board. Replay it any time from the ☰ menu or here.</li>
      <li>The <b>💡 line</b> under the board suggests a good next order and says why, with numbers. Tap it to pick that unit. Turn it off with ✕ or from the menu.</li>
      <li>Pick a unit to see its <b>choices side by side</b>: what each attack hits, and whether your unit is safe after.</li>
      <li><b>Hover or tap</b> any unit for its card. A rival's card says what it will likely do <b>next turn</b>, with an arrow on the board. A long press looks without moving.</li>
      <li>A greyed button or a square you can't reach says <b>why</b>, with a ✓/✗ list.</li>
      <li>Every hit shows a note with the numbers, and the counters at the top change when it lands. When your turn comes back, a box sums up <b>what happened while you were away</b>.</li></ul>
    __TOUR__<div class="foot"><button class="btn go" data-close>Got it</button></div></div>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-open="rules"]')) openRules(); });
  function openRules() {
    const inGame = !$('#game').classList.contains('hidden') && S.game;
    const o = overlay(RULES.replace('__TOUR__', inGame ? '<div class="foot"><button class="btn ghost" id="rTour" style="width:100%">▶ Take the guided tour (' + Help.TOUR.length + ' steps on the board)</button></div>' : ''));
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(); startTour(); };
  }
  $('#menuBtn').onclick = () => {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="choices"><button class="btn ghost" id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button>${S.mode === 'online' ? `<button class="btn ghost">Room code: <b style="letter-spacing:.2em">${S.room ? S.room.code : ''}</b></button>` : ''}<button class="btn ghost" id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}</button><button class="btn ghost" id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: ${coachOn() ? 'on' : 'off'}</button><button class="btn ghost" id="mTour">▶ Guided tour (${Help.TOUR.length} short steps)</button><button class="btn ghost" id="mPause">Pause</button><button class="btn ghost" id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button class="btn ghost" id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this game'}</button>${location.pathname.includes('/games/') ? '<a class="btn ghost" href="../../index.html" style="text-align:center;text-decoration:none">Back to the Arcade</a>' : ''}<button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); o.remove(); };
    o.querySelector('#mPause').onclick = () => { o.remove(); pause(); };
    o.querySelector('#mCoach').onclick = () => { store.set('coach', !coachOn()); o.remove(); renderCoach(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mTour').onclick = () => { o.remove(); startTour(); };
    o.querySelector('#mFast').onclick = () => { store.set('fastBots', !fastBots()); o.remove(); toast(fastBots() ? 'Fast bots on: rivals\' orders play quicker.' : 'Fast bots off: you\'ll see each unit picked, its target, then the order.'); };
    o.querySelector('#mLeave').onclick = () => { o.remove(); leaveForNow(); };
    o.querySelector('#mEnd').onclick = () => { o.remove(); confirmSheet(S.mode === 'online' ? 'Leave this battle for good?' : 'End this game?', S.mode === 'online' ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved battle is thrown away.', () => endForGood(), S.mode === 'online' ? 'Leave' : 'End it'); };
  };
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOverlay(); if (S.sel != null) { S.sel = null; refresh(); } } });

  // ================= THE GAME EXPLAINS ITSELF =================
  // this seat's view (help.js), cached per state
  const seatNow = () => (S.viewer != null && S.viewer >= 0 ? S.viewer : 0);
  function vw() { const st = S.game, k = st.v + ':' + st.gid + ':' + seatNow(); if (S.cache.vk !== k) S.cache = { vk: k, v: Help.view(st, seatNow()) }; return S.cache.v; }
  function myIntents() { const v = vw(), c = S.cache; if (!c.intents) c.intents = Help.intents(v, seatNow()); return c.intents; }
  // a blocked order: the checklist, as a toast
  function checkToast(title, c) {
    const bad = c.items.filter(i => !i.ok), good = c.items.filter(i => i.ok).slice(-2);
    toast(`<b>${esc(title)}</b>${bad.concat(good).map(i => esc(i.text)).join('<br>')}`, 'chk', true);
  }
  // ---------- resource flows: each gain or loss lands with a toast, the counter ticks, the log keeps it ----------
  function shownCounts() {
    const st = S.game, hp = st.players.map(p => (p.alive ? p.hq.hp : 0)), n = st.players.map(p => st.units.filter(u => u.alive && u.owner === p.id).length), out = st.players.map(p => !p.alive);
    for (const b of S.pend) if (b.gid === st.gid) for (const d of b.D) { if (d.pid == null) continue; if (d.hp) hp[d.pid] -= d.hp; if (d.n) n[d.pid] -= d.n; if (d.out) out[d.pid] = false; }
    return { hp, n, out };
  }
  // at: when the beat lands, on the board's own clock (R.now), so a pause holds it and a slow screen waits for it
  function flowBeat(f, at) {
    const st = S.game; if (!st) return;
    const D = Help.deltas(f).map(d => Object.assign({}, d, { pid: d.pid != null ? d.pid : (st.units[d.uid] || {}).owner }));
    if (!D.length) return;
    S.pend.push({ f, D, gid: st.gid, at });
    if (!S.beatT) S.beatT = setInterval(() => { if (!R || !S.pend.length) { clearInterval(S.beatT); S.beatT = null; return; } for (const b of S.pend.slice()) if (R.now >= b.at) landBeat(b); }, 80);
  }
  function landBeat(b) {
    const i = S.pend.indexOf(b); if (i < 0) return; S.pend.splice(i, 1);
    const st = S.game; if (!st || st.gid !== b.gid) return;
    const L = Help.flow(b.f, st, seatNow(), shownCounts());
    for (const fl of L) { toast(fl.text, 'flow ' + fl.kind); S.flowLog.push({ seq: b.f.seq, kind: b.f.kind, key: fl.key, text: fl.text, at: Date.now() }); }
    if (S.flowLog.length > 60) S.flowLog.splice(0, S.flowLog.length - 60);
    for (const d of b.D) if (d.pid != null) S.bump[d.pid] = { hp: !!d.hp, n: !!d.n, at: Date.now() };
    renderHUD(); setTimeout(() => { if (S.game) renderHUD(); }, 950);
  }
  function flushBeats() { for (const b of S.pend.slice()) landBeat(b); }
  // ---------- while you were away ----------
  function trackAway(f) {
    const st = S.game; if (!st) return;
    if (S.awayGid !== st.gid) { S.awayGid = st.gid; S.awayLast = 0; S.awayBuf = {}; S.away = null; S.pend = []; }
    if (f.seq <= S.awayLast) return; S.awayLast = f.seq;
    const u = st.units[f.u]; if (!u) return;
    for (const p of st.players) if (p.id !== u.owner && mine(p.id)) (S.awayBuf[p.id] = S.awayBuf[p.id] || []).push(f);
  }
  function renderAway() {
    const box = $('#away'), st = S.game;
    if (!st || st.phase !== 'play' || !S.away || S.awayClosed || S.tour || !myTurn() || (R && R.busy())) { box.classList.add('hidden'); return; }
    const L = S.away.lines, show = L.slice(0, 4);
    box.innerHTML = `<h5>While you were away <button aria-label="Close">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(); };
    box.classList.remove('hidden');
  }
  // ---------- the 💡 line: the most useful next order, and why ----------
  const coachOn = () => !Watch.on && store.get('coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game;
    const v = S.viewer;
    // a picked unit shows its own choices instead (one clear thing to look at)
    if (!coachOn() || !st || st.phase !== 'play' || v == null || v < 0 || !mine(v) || document.getElementById('passCover') || (S.sel != null && myTurn())) { box.classList.add('hidden'); box.dataset.k = ''; return; }
    let a;
    if (R && R.watching && R.watching()) a = { k: 'watching', text: `Watching ${st.players[st.turn].name}'s turn. Tap the board to skip an order, or Skip ▸▸.` };
    else if (R && R.busy && R.busy()) a = null;
    else { vw(); const c = S.cache; if (!c.adv) c.adv = Help.advice(c.v, seatNow()); a = c.adv[0]; }
    if (!a) { if (!box.classList.contains('hidden') && box.dataset.k) return; box.classList.add('hidden'); return; }
    if (box.dataset.k === a.k && box.dataset.t === a.text && !box.classList.contains('hidden')) return;
    box.innerHTML = `<button class="go2"><span>💡 ${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
    box.dataset.k = a.k; box.dataset.t = a.text; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => adviceTap(a);
    box.querySelector('.x').onclick = () => { store.set('coach', false); box.dataset.k = ''; renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
  }
  // tapping the advice picks the unit it names (you still give the order) and eases the camera there
  function adviceTap(a) {
    const st = S.game; if (!st || a.u == null) return; const u = st.units[a.u]; if (!u || !u.alive) return;
    if (myTurn() && u.owner === S.viewer && !u.acted) { S.sel = u.id; S.inspect = null; S.look = null; Snd.select(); }
    else { S.inspect = u; S.look = null; }
    if (R.focus) R.focus(a.x != null ? a.x : u.x, a.y != null ? a.y : u.y);
    refresh();
  }
  // ---------- real choices: the picked unit's options, side by side ----------
  function renderOpts() {
    const box = $('#opts'), st = S.game;
    if (!st || S.sel == null || !myTurn()) { box.classList.add('hidden'); box.innerHTML = ''; box.dataset.k = ''; return; }
    const k = st.v + ':' + S.sel; if (box.dataset.k === k && !box.classList.contains('hidden')) return;
    const O = Help.options(vw(), S.viewer, S.sel);
    if (!O.length) { box.classList.add('hidden'); return; }
    box.innerHTML = ''; box.dataset.k = k; box.appendChild(el('span', 'cap', `Choices for your ${SS.NAME[st.units[S.sel].type]}`));
    for (const o of O) {
      const b = el('button', 'ch' + (o.kind === 'attack' ? ' atk' : ''), esc(o.text).replace(/^([^:]+):/, '<b>$1</b>:'));
      b.onclick = () => commit(S.viewer, o.a); box.appendChild(b);
    }
    box.classList.remove('hidden');
  }
  // ---------- the guided first game: coach cards on the real board ----------
  function maybeTour() {
    const st = S.game; if (!st || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || store.get('tour', '') === 'done') return;
    if (!myTurn() || document.querySelector('.overlay') || document.getElementById('passCover')) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && S.game.phase === 'play' && store.get('tour', '') !== 'done') startTour(); }, 900 * (window.SS_TEST_SPEED || 1));
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; S.tour = { i: 0 }; renderTour(); renderAway(); }
  function endTour() { S.tour = null; store.set('tour', 'done'); const b = $('#coach'); b.classList.add('hidden'); b.innerHTML = ''; tourHi(); }
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach');
    const waiting = step.wait && !myTurn();
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p>${waiting ? `<p class="wait">This step waits for your turn. Next ▸ goes on without it.</p>` : ''}<div class="cb"><button class="sk" data-skip>Skip tour</button><em>${t.i + 1}/${T.length}</em><span class="tdots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; t.armed = null; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) { endTour(); toast('Tour done. The 💡 line keeps suggesting orders.'); } else { t.i++; t.armed = null; renderTour(); } };
    t.wasWaiting = waiting; t.shown = null; tourHi();
  }
  // the step's target glows; the "Try it now" step goes on by itself once you give an order
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour, st = S.game; if (!t || !st) return; const step = Help.TOUR[t.i]; if (!step) return;
    if (step.wait === 'act') {
      if (!t.armed && myTurn()) t.armed = { gid: st.gid, v: st.v };
      else if (t.armed && t.armed.gid === st.gid && st.v > t.armed.v) { t.armed = null; if (t.i < Help.TOUR.length - 1) { t.i++; return renderTour(); } }
      if (t.wasWaiting !== (!myTurn())) return renderTour();
    }
    const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0 && !x.classList.contains('hidden')); if (!e) return; e.classList.add('coachHi');
    // the card never covers its own target, and covers as few of your units as it can: top or bottom of the board
    const box = $('#coach'), b = e.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(), me = S.viewer;
    const mineAt = R && R.unitScreen ? st.units.filter(u => u.alive && u.owner === me).map(u => R.unitScreen(u.id)).filter(Boolean).map(q => [sr.left + q[0], sr.top + q[1]]) : [];
    const cost = low => { box.classList.toggle('low', low); const a = box.getBoundingClientRect(); return (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom ? 100 : 0) + mineAt.filter(([x, y]) => x > a.left - 10 && x < a.right + 10 && y > a.top - 10 && y < a.bottom + 10).length; };
    const up = cost(false), down = cost(true); box.classList.toggle('low', down < up);
  }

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

  window.__ss = { S, SS, Help, commit, ME, get R() { return R; }, startLocal, resumeLocal, refresh, onTap, onHover, showCard, startTour, endTour, renderHUD, vw, shownCounts };
})();
