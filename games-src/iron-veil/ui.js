/* Iron Veil: setup screens, placing your army, turns, the curtain for one device, online rooms, bots and the score pad. */
(function () {
  'use strict';
  const IV = window.IV, Snd = window.IVSound, Net = window.GameNet, RND = window.IVRender;
  const GAME_ID = 'iron-veil';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const blockImg = (colIdx, rank, known, w) => { const c = RND.face(RND.COLORS[colIdx], rank, known); return c.toDataURL ? c.toDataURL() : ''; };
  const imgCache = new Map();
  const faceURL = (col, rank, known) => { const k = col.name + rank + known; if (!imgCache.has(k)) imgCache.set(k, RND.face(col, rank, known).toDataURL()); return imgCache.get(k); };
  const colOf = (st, pid) => RND.colorOf(st, pid);
  // Fast bots (menu): rivals' moves still show what they picked and where, just quicker. Off by default, remembered here.
  const fastBots = () => !!store.get('iv:fastBots', false);

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, draft: null, tray: null, acting: false, botT: null, lastTurnKey: null, overShown: false, reported: false, curtainOK: null, hover: -1, lastPlayers: null };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Commander').slice(0, 16);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  let R = null;

  // ================= TITLE =================
  $('#mastBlocks').innerHTML = [[0, 10, true], [2, -1, false], [1, 11, true], [3, -1, false], [0, 0, true]].map(([c, r, k]) => `<img alt="" src="${faceURL(RND.COLORS[c], r, k)}">`).join('');
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const opt = store.get('iv:opts', { n: 2, teams: false, quick: false, movingBombs: false, powers: false, fade: false });
  const optBoxes = { teams: '#optTeams', quick: '#optQuick', movingBombs: '#optBombs', powers: '#optPowers', fade: '#optFade' };
  for (const [k, sel] of Object.entries(optBoxes)) { $(sel).checked = !!opt[k]; $(sel).onchange = e => { opt[k] = e.target.checked; store.set('iv:opts', opt); renderRivals(); renderSeats(); }; }
  function renderSize() {
    document.querySelectorAll('#sizePick button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.n === opt.n));
    $('#optTeamsBox').classList.toggle('off', opt.n !== 4);
  }
  document.querySelectorAll('#sizePick button').forEach(b => b.onclick = () => { opt.n = +b.dataset.n; store.set('iv:opts', opt); while (seats.length < opt.n) seats.push({ name: 'Commander ' + (seats.length + 1), bot: false }); seats.length = opt.n; renderSize(); renderRivals(); renderSeats(); });
  const gameOpts = () => ({ quick: !!opt.quick, movingBombs: !!opt.movingBombs, powers: !!opt.powers, fade: !!opt.fade, teams: opt.n === 4 && !!opt.teams });
  const fakeSt = n => ({ players: Array.from({ length: n }, (_, i) => ({ id: i })) });
  const seatTag = (n, i, teams) => `${RND.colorOf(fakeSt(n), i).name}${n === 4 ? ' · ' + ['south', 'west', 'north', 'east'][i] : ''}${teams && n === 4 ? (i % 2 ? ' · team 2' : ' · team 1') : ''}`;
  // bots get a random commander's name and a secret personality (revealed when the battle ends)
  const BOT_NAMES = ['Thorne', 'Kestrel', 'Morrow', 'Ashby', 'Crane', 'Draven', 'Locke', 'Rourke', 'Vance', 'Hale', 'Sterling', 'Wolfe', 'Corvin', 'Marsh', 'Blackwood', 'Ives'];
  const botNames = (k, taken) => { const pool = BOT_NAMES.filter(n => !taken.some(t => t.endsWith(n))); const out = []; while (out.length < k) { const i = Math.floor(Math.random() * pool.length); out.push('Gen. ' + pool.splice(i, 1)[0]); } return out; };
  function renderRivals() {
    const box = $('#rivals'); box.innerHTML = '';
    for (let i = 1; i < opt.n; i++) {
      const col = RND.colorOf(fakeSt(opt.n), i);
      const r = el('div', 'seat', `<img alt="" src="${faceURL(col, -1, false)}"><div class="nm">${opt.n === 4 && opt.teams && i === 2 ? 'Your partner' : 'Rival ' + (opt.n === 2 ? '' : i)}<small>A bot with a secret personality. You'll find out who it was when the battle ends.</small></div>`);
      r.style.setProperty('--c', col.main);
      box.appendChild(r);
    }
  }
  $('#startBots').onclick = () => { const players = [{ name: myName() }]; botNames(opt.n - 1, [myName()]).forEach(name => players.push({ name, bot: true })); startLocal(players); };
  let seats = [{ name: myName(), bot: false }, { name: 'Commander 2', bot: false }];
  function renderSeats() {
    const box = $('#passSeats'); box.innerHTML = '';
    seats.forEach((s, i) => {
      const col = RND.colorOf(fakeSt(seats.length), i);
      const r = el('div', 'seat', `<img alt="" src="${faceURL(col, -1, false)}"><div class="nm"><input value="${esc(s.name)}" maxlength="16" aria-label="Name"><small>${esc(seatTag(seats.length, i, opt.teams))}</small></div><button class="btn small ghost">${s.bot ? 'Bot' : 'Person'}</button>`);
      r.style.setProperty('--c', col.main);
      r.querySelector('input').oninput = e => (s.name = e.target.value);
      r.querySelector('button').onclick = () => { s.bot = !s.bot; renderSeats(); };
      box.appendChild(r);
    });
  }
  $('#startPass').onclick = () => { if (seats.every(s => s.bot)) return toast('At least one commander needs to be a person.'); startLocal(seats.map((s, i) => ({ name: s.name.trim() || 'Commander ' + (i + 1), bot: s.bot }))); };
  renderSize(); renderRivals(); renderSeats();
  $('#netLabel').innerHTML = adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();
  $('#keyBtnTitle').onclick = () => pieceKey();

  // ---- online rooms ----
  // ---- saved games and rooms to come back to (save.js) ----
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase === 'setup') return st.players.filter(p => !p.bot && !st.ready[p.id]).map(p => p.cid); const p = st.players[st.turn]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), bot: false }] }); });
      if (ok) return enterRoom(room);
      room.stop();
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That battle has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 4) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already fighting.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('iv:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; const k = d.seats.length; d.seats.push({ cid: 'bot-' + k + '-' + Math.random().toString(36).slice(2, 5), name: botNames(1, d.seats.map(x => x.name))[0], bot: true }); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('iv:lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME || (d.seats.length !== 2 && d.seats.length !== 4)) return false;
    d.status = 'play'; d.game = IV.newGame({ players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid })), options: gameOpts() });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const n = doc.seats.length, nn = n <= 2 ? 2 : 4;
    doc.seats.forEach((s, i) => {
      const col = RND.colorOf(fakeSt(nn), i);
      const r = el('div', 'seat', `<img alt="" src="${faceURL(col, -1, false)}"><div class="nm">${esc(s.name)}<small>${esc(seatTag(nn, i, opt.teams))}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${s.bot && doc.host === ME ? '<button class="btn small ghost" aria-label="Remove bot">✕</button>' : ''}`);
      r.style.setProperty('--c', col.main);
      const x = r.querySelector('button'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    const host = doc.host === ME;
    ['startOnline', 'addBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#lobbyWait').classList.toggle('hidden', host && (n === 2 || n === 4));
    $('#lobbyWait').textContent = host ? 'A battle needs 2 or 4 commanders. Add a bot to fill a seat.' : 'Waiting for the host to start. The host\'s battle options are used.';
    $('#startOnline').disabled = n !== 2 && n !== 4;
  }
  function onDoc(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That battle has already started.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { const fresh = !S.game || doc.game.gid !== S.game.gid; if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; S.draft = null; } S.game = doc.game; onState(); if (fresh) autoZoom(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online battle', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to battle.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the battle' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the battle waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; showTitle(); cont.render(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `${st.players.length} armies · ` + (st.phase === 'setup' ? 'setting up' : 'move ' + (st.ply + 1));
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your battle is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; scheduleBot(); refresh(); },
      quit: () => { S.paused = false; S.game = null; showTitle(); cont.render(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    Saves.saveLocal({ v: 1, game: st, lastPlayers: S.lastPlayers }, { label: humansHere(st).length > 1 ? 'One-device battle' : 'Battle vs ' + (st.players.length - 1 === 1 ? 'a bot' : (st.players.length - 1) + ' bots'), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; }
    S.mode = 'local'; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.draft = null; S.curtainOK = null; S.paused = false; S.lastPlayers = p.lastPlayers;
    S.game = p.game; S.hist = [S.game]; S.seenSeq = {}; showGame(); onState(); autoZoom(); toast('Welcome back. Your battle is just as you left it.');
  }

  // ================= GAME =================
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new battle?', 'You have a saved battle on this device. A new one replaces it.', 'Start new', () => startLocal(players, true));
    Snd.unlock(); S.paused = false; S.mode = 'local'; S.room = null; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.draft = null; S.curtainOK = null; S.lastPlayers = players;
    S.game = IV.newGame({ players, options: gameOpts() });
    // bots set up at once
    for (const p of S.game.players) if (p.bot) S.game = IV.apply(S.game, p.id, IV.botAction(S.game, p.id));
    S.hist = [S.game]; S.seenSeq = {};
    showGame(); onState(); autoZoom();
  }
  // the home view: facing your own side (on a phone in a 4-army battle, zoomed in on your corner of the cross)
  function homeView() { if (!R || !S.game) return; if (innerWidth < 700 && S.game.players.length === 4) R.focusHome(1.75); else R.resetView(); }
  function autoZoom() { if (!R || !S.game) return; const w = innerWidth; if (w < 700) setTimeout(homeView, 50); else homeView(); }
  // on your turn, ease back home if the camera wandered far, but never while a finger or the mouse is on the field
  function homeIfAway() { if (R && R.away && R.away() && !(R.handsOn && R.handsOn())) homeView(); }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden');
    if (!R) R = RND.Renderer($('#cv'), { onTap, hover: onHover, dragStart, dragOver, drop, idle: () => { refresh(); maybeCurtain(); scheduleBot(); }, sound: k => Snd[k] && Snd[k](), turn: onTurnFx, fight: () => { renderSide(); renderHUD(); }, out: e => { const p = S.game.players[e.pid]; banner(`${p.name} is out`, e.why); }, over: () => refresh(), fast: fastBots,
      // watchable moves: your own move skips the "picked / going there" beats; the pause holds them; the dock follows them
      isMine: pid => pid === shownViewer() && mine(pid), held: () => !!(S.paused || (S.mode === 'online' && S.doc && S.doc.paused)), seq: info => { S.seqInfo = info; if (S.game) renderDock(); } });
    else R.resize();
    $('#camBar').classList.toggle('flat', !R.rotate);
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); }
  $('#menuBtn').onclick = () => menu();
  $('#resetBtn').onclick = () => homeView();
  $('#zoomIn').onclick = () => R && R.zoom(1.3); $('#zoomOut').onclick = () => R && R.zoom(1 / 1.3);
  $('#viewBtn').onclick = () => { if (!R) return; const a = (R.angle + 1) % 3; R.setAngle(a); toast(['Low view: close and dramatic.', 'Raised view.', 'Top-down view: see the whole field.'][a]); };
  $('#rotL').onclick = () => R && R.rotate && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate && R.rotate(-Math.PI / 4);
  $('#keyBtn').onclick = () => pieceKey();
  $('#reportBtn').onclick = () => $('#side').classList.toggle('open');

  const mine = pid => pid != null && S.game.players[pid] && (S.mode === 'local' ? !S.game.players[pid].bot : S.game.players[pid].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const humansHere = st => st.players.filter(p => mine(p.id));
  function viewerPid() {
    const st = S.game;
    if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME);
    if (st.phase === 'setup') { const h = st.players.find(p => !p.bot && !st.ready[p.id] && !p.out); if (h) return h.id; }
    if (st.phase === 'play' && !st.players[st.turn].bot) return st.turn;
    if (S.viewer != null && st.players[S.viewer] && !st.players[S.viewer].bot) return S.viewer;
    return st.players.find(p => !p.bot).id;
  }
  // with more than one person on this device, nobody sees a hand that isn't theirs: a curtain goes up between them
  const needCurtain = () => S.mode === 'local' && humansHere(S.game).length > 1 && S.game.phase !== 'over';
  const shownViewer = () => (needCurtain() && S.curtainOK !== S.viewer ? null : S.viewer);
  const setupMine = st => st.phase === 'setup' && mine(S.viewer) && !st.ready[S.viewer] && shownViewer() === S.viewer;
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && st.turn === S.viewer && mine(S.viewer) && shownViewer() === S.viewer && !S.acting && !(R && R.busy()); };

  function onState() {
    const st = S.game, prevViewer = S.viewer;
    S.viewer = viewerPid();
    if (S.viewer !== prevViewer) { S.sel = null; S.draft = null; S.tray = null; }
    const tk = st.gid + ':' + st.phase + ':' + st.turn + ':' + st.ply;
    if (tk !== S.lastTurnKey) { S.lastTurnKey = tk; S.sel = null; }
    if (setupMineRaw(st) && !S.draft) S.draft = new Map();
    refresh();
    maybeCurtain();
    scheduleBot();
  }
  function maybeCurtain() { const st = S.game; if (st && needCurtain() && S.curtainOK !== S.viewer && (st.phase === 'setup' ? !st.ready[S.viewer] : true) && !(R && R.busy())) curtain(); }
  const setupMineRaw = st => st.phase === 'setup' && mine(S.viewer) && !st.ready[S.viewer];
  function curtain() {
    if (document.querySelector('.overlay.curtain')) return;
    const st = S.game, p = st.players[S.viewer], col = colOf(st, S.viewer);
    const o = overlay(`<div class="sheet"><img alt="" src="${faceURL(col, -1, false)}"><h2>Pass to ${esc(p.name)}</h2><p>${st.phase === 'setup' ? 'Time to hide your army. Everyone else, look away.' : 'Your move. Everyone else, look away.'}</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">I'm ${esc(p.name)}: show me</button></div></div>`, true);
    o.classList.add('curtain');
    o.querySelector('#cOK').onclick = () => { S.curtainOK = S.viewer; closeOverlay(o); Snd.turn(); const from = S.seenSeq && S.seenSeq[S.viewer]; refresh(); homeView(); catchUp(from); };
  }
  // a hand-over: the next player watches every move made since their last turn, step by step, before they move
  function catchUp(from) {
    const st = S.game, h = S.hist || []; if (from == null || !R || !R.replay || st.phase !== 'play' || from >= (st.fx.seq || 0)) return;
    const i = h.findIndex(s => s.gid === st.gid && (s.fx.seq || 0) === from); if (i < 0) return;
    if (R.replay(h.slice(i).concat(h[h.length - 1] === st ? [] : [st]))) refresh();
  }
  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase === 'over') return;
    if (!isHost()) { if (!(S.doc && Date.now() - (S.doc.at || 0) > 7000 && st.players.find(q => !q.bot && q.cid) && st.players.find(q => !q.bot && q.cid).cid === ME)) return; }
    if (S.paused || (S.mode === 'online' && S.doc && S.doc.paused)) return;
    let who = null;
    if (st.phase === 'setup') who = st.players.find(p => p.bot && !st.ready[p.id]);
    else if (st.players[st.turn].bot) who = st.players[st.turn];
    if (!who) return;
    S.botT = setTimeout(() => { if (S.game !== st || S.paused || (S.mode === 'online' && S.doc && S.doc.paused)) return; if (R && R.busy()) return scheduleBot(); const a = IV.botAction(st, who.id); if (a) commit(who.id, a, true); }, st.phase === 'setup' ? 150 : 520);
  }
  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (S.paused || (S.mode === 'online' && S.doc && S.doc.paused)) { if (!isBot) toast('The battle is paused.'); return; }
    const err = IV.check(st, pid, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (S.mode === 'local') { S.game = IV.apply(st, pid, act); if (S.hist) { S.hist.push(S.game); if (S.hist.length > 60) S.hist.shift(); } saveLocal(); return onState(); }
    S.acting = !isBot; const gid = st.gid;
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || IV.check(d.game, pid, act)) return false; d.game = IV.apply(d.game, pid, act); });
      if (!ok && !isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }

  // ---------- what the field shows ----------
  function uiFor(st) {
    const ui = { hover: S.hover >= 0 ? S.hover : null };
    const f = IV.field(st);
    if (setupMine(st) && S.draft) { ui.draft = [...S.draft.entries()]; ui.home = IV.homeCells(f, S.viewer); if (S.sel != null) ui.sel = S.sel; return ui; }
    const lm = [...(st.fxq || [])].reverse().find(e => e.kind === 'move' || e.kind === 'battle'); if (lm) ui.lastMove = [lm.from, lm.to];
    if (canAct() && S.sel != null) {
      const id = st.board[S.sel];
      if (id >= 0) { ui.sel = S.sel; ui.dests = [...IV.moves(st, id).keys()].map(to => ({ to, attack: st.board[to] >= 0 })); }
    }
    return ui;
  }
  function refresh() {
    const st = S.game; if (!st || !R) return;
    R.setState(st, shownViewer(), uiFor(st));
    const sv = shownViewer(); if (sv != null && S.seenSeq && !R.busy()) S.seenSeq[sv] = st.fx.seq || 0; // what this player has watched
    renderHUD(); renderDock(); renderSide();
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 900); }
  }
  function renderHUD() {
    const st = S.game, box = $('#chips'); box.innerHTML = '';
    st.players.forEach(p => {
      const col = colOf(st, p.id), n = shownGame().pieces.filter(q => q.alive && q.o === p.id).length;
      const c = el('div', 'chip' + (st.phase === 'play' && st.turn === p.id ? ' turn' : '') + (p.out ? ' out' : ''), `<img alt="" src="${faceURL(col, -1, false)}">${esc(p.name)}${mine(p.id) && S.mode === 'online' ? ' (you)' : ''} <small>${st.phase === 'setup' ? (st.ready[p.id] ? '✓ ready' : 'hiding…') : n + ' left'}${st.opts.teams ? ' · T' + (p.id % 2 + 1) : ''}</small>`);
      c.style.setProperty('--c', col.main); box.appendChild(c);
    });
  }
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };
  const row = items => { const r = el('div', 'acts'); items.forEach(x => r.appendChild(x)); return r; };
  function renderDock() {
    const st = S.game, hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    if (st.phase === 'over') { hint.innerHTML = `<b>${st.winners.length ? esc(st.winners.map(i => st.players[i].name).join(' and ')) + ' win' + (st.winners.length > 1 ? '' : 's') : 'A draw'}.</b> ${esc(st.reason)} Every rank is shown now.`; panel.appendChild(row([el('span', 'grow'), btn('Results', 'go small', gameOver)])); return; }
    if (st.phase === 'setup') {
      if (!setupMine(st)) { hint.innerHTML = needCurtain() && S.curtainOK !== S.viewer ? 'Pass the device.' : 'Waiting for every army to finish hiding…'; return; }
      return setupDock(st, hint, panel);
    }
    const me = st.players[S.viewer];
    if (R && R.watching && R.watching()) { // a rival's move is playing out, step by step
      const q = S.seqInfo, who = q && st.players[q.pid] ? esc(st.players[q.pid].name) : 'A rival';
      hint.innerHTML = `<b>${who}</b> ${!q ? 'is moving…' : q.stage === 'select' ? 'picks a piece.' : q.stage === 'target' ? (q.attack ? 'attacks the red square!' : 'moves to the gold square.') : q.attack ? 'attacks!' : 'moves.'} <small>Tap the field to skip.</small>`;
      panel.appendChild(row([el('span', 'grow'), btn('Skip ▸▸', 'ghost small', () => { R.skip(true); })]));
      return;
    }
    if (canAct()) {
      if (S.sel != null && st.board[S.sel] >= 0) { const p = st.pieces[st.board[S.sel]], ms = IV.moves(st, p.id); hint.innerHTML = `<b>${IV.NAME[p.r]}</b>${pwText(p)}. ${ROLE[p.r]} ${ms.size ? 'Tap a gold dot to move, or a red ring to attack.' : 'It has nowhere to go.'}`; }
      else hint.innerHTML = `<b>Your move.</b> Tap one of your pieces, then where it goes${st.opts.movingBombs ? ' (bombs crawl one square)' : ''}. Scouts run any distance in a straight line.`;
      panel.appendChild(row([btn('Surrender', 'ghost small', () => confirmSheet('Surrender?', 'Your army leaves the field.', 'Surrender', () => commit(S.viewer, { t: 'resign' }))), el('span', 'grow')]));
    } else if (me && me.out) hint.innerHTML = 'Your army is out. Watch how it ends.';
    else hint.innerHTML = st.turn === S.viewer && mine(S.viewer) ? '<b>Your move…</b>' : `${esc(st.players[st.turn].name)} is moving…`;
  }
  const pwText = p => { const k = Object.keys(p.pw || {}).find(x => p.pw[x]); return k && S.game.opts.powers ? ` with ${IV.POWERS[k].icon} <b>${IV.POWERS[k].name}</b> (${IV.POWERS[k].text})` : ''; };
  // while a move plays out, the report, dispatches and piece counts show the field as it stands on screen (no spoilers)
  const shownGame = () => (R && R.busy() && R.shown && R.shown()) || S.game;
  function renderSide() {
    const st = shownGame(); if (!st) return;
    const v = shownViewer(), box = $('#report'); let h = '';
    const army = IV.armyOf(st), order = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 11, 0];
    for (const p of st.players) {
      if (v != null && IV.allied(st, p.id, v) && st.phase !== 'over') continue;
      const dead = {}; st.pieces.forEach(q => { if (q.o === p.id && !q.alive) dead[q.r] = (dead[q.r] || 0) + 1; });
      const col = colOf(st, p.id);
      h += `<div class="who" style="color:${col.light}">${esc(p.name)}${p.out ? ' (out)' : ''}: still on the field</div><div class="ranks">${order.filter(r => army[r]).map(r => { const n = p.out ? 0 : army[r] - (dead[r] || 0); return `<span class="${n ? '' : 'gone'}" title="${IV.NAME[r]}"><img alt="${IV.NAME[r]}" src="${faceURL(col, r, true)}">${n}</span>`; }).join('')}</div>`;
    }
    if (st.phase === 'setup') h = '<div class="who">Armies are hiding.</div>';
    box.innerHTML = h;
    $('#log').innerHTML = st.log.slice().reverse().map(l => `<div class="${l.big ? 'big' : ''}" style="--c:${l.who != null ? colOf(st, l.who).main : '#777'}">${esc(l.t)}</div>`).join('');
  }

  // ---------- placing your army ----------
  function needLeft(st) { const n = Object.assign({}, IV.armyOf(st)); for (const r of S.draft.values()) n[r]--; return n; }
  function setupDock(st, hint, panel) {
    const n = needLeft(st), left = Object.values(n).reduce((a, b) => a + b, 0), col = colOf(st, S.viewer);
    hint.innerHTML = left ? `<b>Hide your army</b> in the lit rows. Pick a piece below and tap a square, or place the ones you care about and <b>Fill the rest</b>. ${left} to go.` : '<b>Ready?</b> Tap two of your pieces to swap them, or drag one. Then lock it in.';
    const tray = el('div', 'tray');
    for (const r of [0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]) {
      if (!IV.armyOf(st)[r]) continue;
      const b = el('button', '', `<img alt="" src="${faceURL(col, r, true)}"><b>×${n[r]}</b>`); b.title = IV.NAME[r];
      b.setAttribute('aria-pressed', S.tray === r); b.disabled = !n[r];
      b.onclick = () => { S.tray = S.tray === r ? null : r; S.sel = null; Snd.pick(); refresh(); if (S.tray != null) toast(`${IV.NAME[r]}: ${ROLE[r]}`); };
      tray.appendChild(b);
    }
    panel.appendChild(tray);
    const fill = style => { const fixed = style ? [] : [...S.draft.entries()]; const cells = IV.makeSetup(st, S.viewer, style || 'balanced', fixed, Math.random); S.draft = new Map(cells); S.tray = null; S.sel = null; Snd.place(); refresh(); };
    panel.appendChild(row([
      btn('Fill the rest', 'small', () => fill(null), !left),
      btn('Presets ▾', 'ghost small', presets),
      btn('Clear', 'ghost small', () => { S.draft = new Map(); S.sel = null; refresh(); }, !S.draft.size),
      el('span', 'grow'),
      btn('Lock it in', 'go', () => { const cells = [...S.draft.entries()]; store.set('iv:last:' + st.players.length + (st.opts.quick ? 'q' : ''), toRel(st, cells)); commit(S.viewer, { t: 'setup', cells }); S.tray = null; S.sel = null; }, left > 0)
    ]));
    function presets() {
      const saved = store.get('iv:last:' + st.players.length + (st.opts.quick ? 'q' : ''), null);
      const o = overlay(`<div class="sheet"><h2>Presets</h2><div class="wide">
        <button data-s="fortress">🏰 Fortress<small>Flag in the back row, walled in by bombs. Big pieces stay home.</small></button>
        <button data-s="blitz">⚔️ Blitz<small>Marshal and General up front. Fewer bombs around the flag.</small></button>
        <button data-s="trick">🎭 Trickster<small>The flag often sits one row up, where nobody looks.</small></button>
        <button data-s="balanced">🎲 Balanced<small>A sound, random layout.</small></button>
        ${saved ? '<button data-s="last">↩️ My last setup<small>The army you locked in last time.</small></button>' : ''}</div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
      o.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { closeOverlay(o); if (b.dataset.s === 'last') { S.draft = new Map(fromRel(st, saved)); refresh(); } else fill(b.dataset.s); });
    }
  }
  // a setup saved by depth and position along the home rows, so it fits any seat
  function toRel(st, cells) { const f = IV.field(st), home = IV.homeCells(f, S.viewer), key = homeOrder(f, S.viewer); return cells.map(([i, r]) => [key.indexOf(i), r]); }
  function fromRel(st, rel) { const key = homeOrder(IV.field(st), S.viewer); return rel.filter(([k]) => key[k] != null).map(([k, r]) => [key[k], r]); }
  function homeOrder(f, pid) {
    // home cells sorted as the player sees them: back row first, left to right
    const cells = IV.homeCells(f, pid), dep = f.depth[pid];
    const lat = i => { const r = Math.floor(i / f.W), c = i % f.W; return [c, f.W - 1 - c, r, f.H - 1 - r][f.n === 2 ? (pid === 0 ? 0 : 1) : [0, 3, 1, 2][pid]]; };
    // 2 players: player 1 sees the field turned around
    return cells.sort((a, b) => dep(a) - dep(b) || (f.n === 2 ? (pid === 0 ? lat(a) - lat(b) : (b % f.W) - (a % f.W)) : lat(a) - lat(b)));
  }
  function setupTap(st, c) {
    const f = IV.field(st);
    if (c < 0 || !IV.isHome(f, S.viewer, c)) { S.sel = null; S.tray = null; return refresh(); }
    if (S.tray != null) {
      const n = needLeft(st); if (!n[S.tray]) { S.tray = null; return refresh(); }
      S.draft.set(c, S.tray); Snd.place();
      if (!needLeft(st)[S.tray]) S.tray = null;
      return refresh();
    }
    if (S.sel != null) {
      if (S.sel === c) { S.draft.delete(c); S.sel = null; Snd.pick(); return refresh(); } // tap again: back to the tray
      const a = S.draft.get(S.sel), b = S.draft.get(c);
      S.draft.set(c, a); if (b != null) S.draft.set(S.sel, b); else S.draft.delete(S.sel);
      S.sel = null; Snd.place(); return refresh();
    }
    if (S.draft.has(c)) { S.sel = c; Snd.pick(); return refresh(); }
  }

  // ---------- taps and drags on the field ----------
  function onTap(c) {
    Snd.unlock();
    const st = S.game; if (!st) return;
    if (setupMine(st)) return setupTap(st, c);
    if (!canAct()) return describe(c);
    if (S.sel != null && c >= 0 && c !== S.sel) {
      const id = st.board[S.sel];
      if (id >= 0 && IV.moves(st, id).has(c)) { const from = S.sel; S.sel = null; return commit(S.viewer, { t: 'move', from, to: c }); }
    }
    if (c >= 0 && st.board[c] >= 0 && st.pieces[st.board[c]].o === S.viewer) {
      const p = st.pieces[st.board[c]];
      if (S.sel === c) { S.sel = null; return refresh(); }
      if (!IV.mobile(st, p.r)) { toast(p.r === IV.FLAG ? 'Your flag never moves. Guard it.' : 'Bombs stay put (turn on crawling bombs for that).'); return; }
      S.sel = c; Snd.pick(); return refresh();
    }
    S.sel = null; refresh(); describe(c);
  }
  function describe(c) {
    const st = S.game; if (c < 0 || !st) return;
    const id = st.board[c]; if (id < 0) return;
    const p = st.pieces[id], v = shownViewer(), who = st.players[p.o].name;
    if (IV.knows(st, v, p)) { const ml = IV.memoryLeft(st, p); toast(`${who}'s ${IV.NAME[p.r]}${pwText(p).replace(/<[^>]+>/g, '')}${!IV.allied(st, p.o, v) && ml < 9 && st.phase === 'play' ? ` (you'll forget it in ${ml} turn${ml === 1 ? '' : 's'})` : ''}.`); }
    else toast(`${who}: an unknown piece${p.moved ? '. It has moved, so it isn\'t a bomb' + (st.opts.movingBombs ? '' : '') + ' or the flag' : ' that hasn\'t moved yet'}.`);
  }
  function onHover(c) { S.hover = c; if (R && S.game) R.setState(S.game, shownViewer(), uiFor(S.game)); }
  let dragFrom = null;
  function dragStart(c) {
    const st = S.game; if (!st) return false;
    if (setupMine(st)) { if (!S.draft.has(c)) return false; S.sel = c; S.tray = null; dragFrom = c; refresh(); return true; }
    if (!canAct() || st.board[c] < 0 || st.pieces[st.board[c]].o !== S.viewer || !IV.mobile(st, st.pieces[st.board[c]].r)) return false;
    S.sel = c; dragFrom = c; refresh(); return true;
  }
  function dragOver(c) { onHover(c); }
  function drop(c) {
    const st = S.game; S.hover = -1; if (dragFrom == null) return;
    const from = dragFrom; dragFrom = null;
    if (c < 0 || c === from) return refresh();
    if (setupMine(st)) return setupTap(st, c);
    onTap(c);
  }

  function onTurnFx(e) {
    const st = S.game; if (!st) return;
    if (e.kind === 'start') banner('Battle!', `${st.players[e.pid].name} moves first.`);
    else if (mine(e.pid) && (S.mode === 'online' || humansHere(st).length === 1)) { banner('Your move', ''); Snd.turn(); }
    if (e.kind === 'turn' && e.pid === S.viewer && mine(e.pid) && shownViewer() === e.pid) { homeIfAway(); if (R.skipOff) R.skipOff(); } // Skip ▸▸ lasts until your turn
  }

  // ---------- sheets ----------
  function banner(text, sub) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn red" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3400); }
  function menu() {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mKey">Piece key</button><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}</button><button id="mPause">Pause</button><button id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this battle'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); pieceKey(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mFast').onclick = () => { store.set('iv:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: rivals\' moves play quicker.' : 'Fast bots off: you\'ll see each piece picked, where it goes, then the move.'); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } else toast('Rejoin from Continue on the start screen.'); clearTimeout(S.botT); if (S.room) { S.room.stop(); S.room = null; } S.game = null; showTitle(); cont.render(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(S.mode === 'online' ? 'Leave this battle for good?' : 'End this battle?', S.mode === 'online' ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved battle is thrown away.', S.mode === 'online' ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; } else Saves.clearLocal(); S.game = null; showTitle(); cont.render(); }); };
  }
  function gameOver() {
    const st = S.game; if (!st) return; report(st);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const won = st.winners.some(i => mine(i)), anyMine = st.players.some(p => mine(p.id));
    const title = !st.winners.length ? 'A draw' : anyMine && S.mode !== 'local' || humansHere(st).length === 1 ? (won ? 'Victory!' : 'Defeat') : `${st.winners.map(i => st.players[i].name).join(' and ')} win${st.winners.length > 1 ? '' : 's'}!`;
    if (won) Snd.win();
    const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(st.reason)}</p><p>Every rank is revealed on the field now. ${st.ply} moves.</p>${st.players.some(p => p.bot) ? `<h3>Who you fought</h3><ul>${st.players.filter(p => p.bot && IV.PERSONAS[p.persona]).map(p => `<li><b>${esc(p.name)}</b> was the <b>${IV.PERSONAS[p.persona].name}</b>: ${esc(IV.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => ends.appendChild(btn(t, go ? 'go' : 'ghost', fn));
    add('Look at the field', () => closeOverlay(o));
    if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); cont.render(); }); add('Rematch', () => { closeOverlay(); startLocal((S.lastPlayers || st.players).map(p => ({ name: p.name, bot: p.bot })), true); }, true); }
    else {
      if (isHost()) add('New battle in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map((p, i) => ({ cid: p.cid || 'bot-' + i, name: p.name, bot: p.bot })); }); }, true);
      add('Leave room', () => { closeOverlay(); S.room.stop(); S.room = null; S.game = null; store.set('iv:lastRoom', null); showTitle(); cont.render(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); });
    }
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const order = st.players.slice().sort((a, b) => st.winners.includes(b.id) - st.winners.includes(a.id) || b.kills - a.kills);
    const firstHuman = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humansHere(st).length > 1 ? 'pass' : 'bots', rounds: Math.ceil(st.ply / st.players.length),
      players: order.map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (firstHuman && p.id === firstHuman.id ? ME : null)), bot: p.bot, local: mine(p.id), place: st.winners.includes(p.id) ? 1 : i + 1, won: st.winners.includes(p.id), score: p.kills })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  // the key: every piece, how many each army has, and what it does
  const ROLE = {
    10: 'The strongest piece. Beats everything but bombs, and falls to the Spy if the Spy attacks first.',
    9: 'Second strongest. Only the Marshal beats it.', 8: 'Beats 7 and below.', 7: 'Beats 6 and below.', 6: 'Beats 5 and below.', 5: 'Beats 4 and below.', 4: 'Beats 3 and below.',
    3: 'Defuses bombs. Beats the Scout and the Spy.', 2: 'Runs any distance in a straight line. Cheap, so use it to find out what enemy pieces are.',
    1: 'Weakest in a fight, but beats the Marshal when the Spy attacks.', 11: 'Never moves (unless crawling bombs are on). Destroys any attacker except a Miner.', 0: 'Never moves. Lose it and your army is out.'
  };
  function pieceKey() {
    const st = S.game, n = st ? st.players.length : opt.n, quick = st ? st.opts.quick : opt.quick;
    const army = quick ? IV.QUICK : n === 4 ? IV.ARMY4 : IV.ARMY2, col = st && S.viewer != null ? colOf(st, S.viewer) : RND.COLORS[0];
    const rows = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 11, 0].filter(r => army[r]).map(r => `<div class="keyRow"><img alt="" src="${faceURL(col, r, true)}"><div><b>${IV.NAME[r]}${r >= 1 && r <= 10 ? ' (' + r + ')' : ''}</b> <small>×${army[r]}</small><span>${ROLE[r]}</span></div></div>`).join('');
    const marks = `<h3>Marks on the field</h3><ul><li><img alt="" src="${faceURL(RND.COLORS[2], -1, false)}" style="width:22px;vertical-align:middle"> The veil: an enemy rank you don't know.</li><li>👣 It has moved, so it isn't a bomb or the flag.</li><li>👁 A rank that was revealed in a fight. On your own pieces, it means the enemy knows it.</li>${st && st.opts.fade ? '<li>⏳ Turns until a revealed rank is forgotten.</li>' : ''}<li>Gold dots: where your piece can go. ⚔ Red rings: an attack.</li>${st && st.opts.powers ? '<li>🏃 ⛏️ 🗡️ 💥 ⭐ A power the piece is carrying (see How to play).</li>' : ''}</ul>`;
    overlay(`<div class="sheet"><h2>Piece key</h2><p>Higher numbers beat lower ones. Equal ranks both fall.</p><div class="keyGrid">${rows}</div>${marks}<div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  function rules() {
    overlay(`<div class="sheet"><h2>How to play</h2>
      <p>Every army hides its ranks. You see your own; theirs show only the veil. <b>Capture an enemy flag</b> to knock that army out. The last army (or team) standing wins. An army with nothing left that can move is out too.</p>
      <h3>Setting up</h3><ul><li>Hide your army in your home rows. Place the pieces you care about, then <b>Fill the rest</b>, or pick a preset.</li><li>The flag and bombs never move (unless crawling bombs are on).</li></ul>
      <h3>Moving</h3><ul><li>One piece a turn, one square up, down, left or right. No diagonals, and nobody enters the lakes.</li><li><b>Scouts (2)</b> run any distance in a straight line over empty squares, and can strike at the end of the run.</li><li>Two-square rule: a piece can't shuttle between the same two squares more than three times in a row.</li></ul>
      <h3>Watching the others</h3><ul><li>Every rival's move shows step by step: the piece it picked rises, its path and target are marked (red ⚔ for an attack), then it moves and any fight plays out. On one device, the next player sees everything since their last turn after the curtain.</li><li>Tap the field to skip one move, or <b>Skip ▸▸</b> for the rest. Want it quicker? Turn on <b>Fast bots</b> in the menu.</li></ul>
      <h3>Fights</h3><ul><li>Move onto an enemy to attack. Both ranks are revealed and the higher rank wins; equal ranks both fall.</li><li><b>Bombs</b> destroy any attacker except a <b>Miner (3)</b>, who defuses them.</li><li>The <b>Spy (1)</b> beats the <b>Marshal (10)</b>, but only when the Spy attacks.</li><li>👣 marks an unknown enemy that has moved (so it isn't a bomb or the flag). 👁 marks a rank you've seen.</li></ul>
      <h3>Options</h3><ul><li><b>4 armies</b>: a plus-shaped field, 28 pieces each. <b>2 vs 2</b>: partners sit opposite, see each other's ranks and never fight.</li><li><b>Quick battle</b>: 8 pieces each.</li><li><b>Crawling bombs</b>: bombs creep one square; one that walks into an enemy blows up both (a Miner defuses it instead).</li><li><b>Powers</b>: a piece that wins a fight absorbs the beaten piece's power for one use. A new power replaces the old one. 🏃 Dash (beat a Scout): one long run. ⛏️ Defuse (beat a Miner): clear one bomb. 🗡️ Assassin (beat the Spy): beat the Marshal once. 💥 Blast (clear a bomb): the next time it loses, it takes the winner with it. ⭐ Veteran (beat a ranked soldier): +1 rank in its next fight.</li><li><b>Short memory</b>: a revealed rank shows for 3 turns (⏳ counts down), then it's veiled again, for bots too.</li></ul>
      <h3>Fair bots</h3><p>Bots only see what you would: they're handed the field with every rank they haven't seen erased. The game's tests swap the hidden ranks around and check the bot's move doesn't change.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  window.__iv = { S, IV, commit, refresh, onTap, get R() { return R; } };
})();
