/* Rebels & Redcoats: title, turns, the muster screen for stacking armies, skirmish cards, battles, online rooms, bots. */
(function () {
  'use strict';
  const RC = window.RC, MAP = RC.MAP, TW = MAP.TOWNS, Snd = window.RCSound, Net = window.GameNet, RND = window.RCRender;
  const GAME_ID = 'rebels-redcoats', SIDE = RC.SIDES, SIDE_COL = ['#2c56a8', '#c0262c'];
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* blocked */ } } };
  const FLAG = s => s === 0 ? '🇺🇸' : '🇬🇧';
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: 0, sel: null, acting: false, botT: null, overShown: false, reported: false, players: null, paused: false, pauseShown: false, flySeen: 0, flyAgain: [] };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'General').slice(0, 16);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  let R = null;
  // Fast bots (menu): skip the beats that show which army a bot picked and where it is going. Off by default, kept on this device.
  const fastBots = () => !!store.get('rc:fastBots', false);
  const turnKey = () => S.game ? S.game.gid + ':' + S.game.round + ':' + S.game.turn : '';
  const BOT = [['Gen. Putnam', 'Gen. Schuyler', 'Gen. Lincoln', 'Gen. Sullivan'], ['Gen. Gage', 'Lord Rawdon', 'Gen. Grey', 'Gen. Knyphausen']];
  const botName = s => BOT[s][Math.floor(Math.random() * BOT[s].length)];

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  let play = 'bots', mySide = store.get('rc:side', 0);
  const seats = [{ name: myName(), bot: false }, { name: 'General 2', bot: false }];
  function renderTitle() {
    document.querySelectorAll('#playPick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === play));
    $('#sidesBox').classList.toggle('hidden', play !== 'bots'); $('#passBox').classList.toggle('hidden', play !== 'pass');
    $('#localGo').classList.toggle('hidden', play === 'online'); $('#onlineBox').classList.toggle('hidden', play !== 'online');
    const sp = $('#sidePick'); sp.innerHTML = '';
    [0, 1].forEach(s => { const b = el('button', '', `<span style="font-size:34px">${FLAG(s)}</span><span><b>${SIDE[s]}</b><small>${s ? 'Four armies, the Royal Navy, and steady regulars. Capture Washington or hold the cities.' : 'Washington\'s army, militia everywhere, and France on the way. Capture all four British generals, or hold out.'}</small></span>`); b.style.setProperty('--c', SIDE_COL[s]); b.setAttribute('aria-pressed', mySide === s); b.onclick = () => { mySide = s; store.set('rc:side', s); renderTitle(); }; sp.appendChild(b); });
    const ps = $('#passSeats'); ps.innerHTML = '';
    seats.forEach((s, i) => { const r = el('div', 'seat', `<span style="font-size:24px">${FLAG(i)}</span><div class="nm"><input value="${esc(s.name)}" maxlength="16" aria-label="Name"><small>${SIDE[i]}</small></div><button class="btn small ghost">${s.bot ? 'Bot' : 'Person'}</button>`); r.style.setProperty('--c', SIDE_COL[i]); r.querySelector('input').oninput = e => (s.name = e.target.value); r.querySelector('button').onclick = () => { s.bot = !s.bot; renderTitle(); }; ps.appendChild(r); });
  }
  document.querySelectorAll('#playPick button').forEach(b => b.onclick = () => { play = b.dataset.p; renderTitle(); });
  renderTitle();
  $('#startBtn').onclick = () => startBtn();
  function startBtn(sure) {
    Snd.unlock(); let players;
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startBtn(true));
    if (play === 'bots') players = [0, 1].map(s => s === mySide ? { name: myName() } : { name: botName(s), bot: true });
    else { if (seats.every(s => s.bot)) return toast('At least one commander must be a person.'); players = seats.map((s, i) => ({ name: s.name.trim() || SIDE[i], bot: s.bot })); }
    S.mode = 'local'; S.room = null; startLocal(players);
  }
  $('#netLabel').innerHTML = adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); }; $('#rulesBtn').onclick = () => rules();

  // ================= ONLINE =================
  // ---- saved games and rooms to come back to (save.js); the Continue card replaces the old "Rejoin room" button ----
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const p = st.players[st.turn]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { play = 'online'; renderTitle(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room'); if (qs) { play = 'online'; renderTitle(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => { Snd.unlock(); for (let i = 0; i < 5; i++) { const code = Net.newCode(), room = Net.Room(adapter, code, onDoc); const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), bot: false }] }); }); if (ok) return enterRoom(room); room.stop(); } toast('Could not reach the server. Try again in a moment.'); };
  $('#joinRoom').onclick = () => joinRoom($('#joinCode').value.trim().toUpperCase());
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#joinRoom').click(); });
  async function joinRoom(code) {
    Snd.unlock(); if (!/^[A-Z0-9]{4,8}$/.test(code)) return toast('Type the 5-letter room code.');
    const room = Net.Room(adapter, code, onDoc), doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status !== 'lobby') { if (doc.seats.some(s => s.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) { const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 2) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); }); if (!ok) { room.stop(); return toast('That room is full.'); } }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('rc:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 2 || d.status !== 'lobby') return false; d.seats.push({ cid: 'bot-' + Math.random().toString(36).slice(2, 6), name: botName(d.seats.length), bot: true }); });
  $('#swapSides').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.seats.reverse(); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() { const room = S.room; if (!room) return; await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } }); room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('rc:lastRoom', null); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length !== 2) return false; d.status = 'play'; d.game = RC.newGame({ players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid })) }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = '';
    [0, 1].forEach(i => { const s = doc.seats[i]; const r = el('div', 'seat', `<span style="font-size:24px">${FLAG(i)}</span><div class="nm">${s ? esc(s.name) : '<span style="color:var(--mut)">Open seat</span>'}<small>${SIDE[i]}${s && s.cid === doc.host ? ' · host' : ''}${s && s.cid === ME ? ' · you' : ''}</small></div>${s && s.bot && doc.host === ME ? '<button class="btn small ghost">✕</button>' : ''}`); r.style.setProperty('--c', SIDE_COL[i]); const x = r.querySelector('button'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); }); box.appendChild(r); });
    const host = doc.host === ME; ['startOnline', 'addBot', 'swapSides'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#startOnline').disabled = doc.seats.length !== 2; $('#lobbyWait').textContent = host ? 'Two commanders: invite a friend or add a bot.' : 'Waiting for the host to start.';
  }
  function onDoc(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.game) { if (!doc.game.players.some(p => p.cid === ME)) { toast('That war has already started.'); S.room.stop(); S.room = null; return; } if ($('#game').classList.contains('hidden')) showGame(); const fresh = !S.game || doc.game.gid !== S.game.gid; if (fresh || doc.game.v !== S.game.v) { if (fresh) { S.overShown = false; S.reported = false; S.flySeen = doc.game.fx.seq || 0; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online war', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc); }
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  function onlinePause(doc) {
    if (R && R.hold) R.hold(!!doc.paused && doc.game.phase !== 'over');
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to the war.'); replayFlies(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); holdFlies();
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the war' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the war waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; S.flyAgain = []; const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }, quitLabel: 'Leave for now' });
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && S.doc.paused);
  const saveDetail = st => `${RC.when(st.round)}, season ${st.round} of ${st.opts.rounds}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); holdFlies(); if (R && R.hold) R.hold(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your war is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; if (R && R.hold) R.hold(false); refresh(); replayFlies(); },
      quit: () => { S.paused = false; S.flyAgain = []; S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  // flySeen: the last skirmish card or battle pop-up that was shown and closed. Ones after it come back on resume.
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    Saves.saveLocal({ v: 1, game: st, players: S.players, flySeen: S.flySeen }, { label: humans(st).length > 1 ? 'One-device war' : 'War vs a bot', detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } Saves.closePause(); closeOverlay(); clearFlies();
    S.mode = 'local'; S.doc = null; S.paused = false; S.pauseShown = false; S.overShown = false; S.reported = false; S.sel = null; S.flyAgain = [];
    S.players = p.players; S.game = p.game; S.flySeen = p.flySeen || 0;
    const missed = (p.game.fxq || []).filter(e => (e.kind === 'card' || e.kind === 'battle') && e.seq > S.flySeen).sort((a, b) => a.seq - b.seq);
    if (R) R.setState(Object.assign({}, p.game, { gid: -1 }), S.viewer, {}); // a fresh start for the renderer: nothing old replays
    showGame(); onState(); toast('Welcome back. Your war is just as you left it.');
    if (missed.length) replayFlies(missed);
  }

  // ================= GAME =================
  function startLocal(players) { S.players = players; S.paused = false; S.overShown = false; S.reported = false; S.sel = null; S.flySeen = 0; S.flyAgain = []; S.game = RC.newGame({ players }); saveLocal(); showGame(); onState(); intro(); }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden');
    if (!R) R = RND.Renderer($('#cv'), { onTap, hover: onHover, dragStart, dragOver, drop, idle: () => { refresh(); scheduleBot(); }, sound: k => Snd[k] && Snd[k](), card: e => showFly(e), battle: e => showFly(e), turn: e => turnBanner(e), season: e => banner(e.when, 'A new season'), over: () => refresh(),
      stepwise: () => !fastBots() && S.skipTurn !== turnKey(), isMine: side => mine(side), seq: seqCaption });
    else R.resize();
    if (R.hold) R.hold(false);
  }
  function showTitle() { clearTimeout(S.botT); Saves.closePause(); clearFlies(); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); renderTitle(); cont.render(); }
  $('#menuBtn').onclick = () => menu(); $('#sideBtn').onclick = () => $('#side').classList.toggle('open');
  $('#zoomIn').onclick = () => R && R.zoom(1.3); $('#zoomOut').onclick = () => R && R.zoom(1 / 1.3);
  $('#rotL').onclick = () => R && R.rotate(Math.PI / 4); $('#rotR').onclick = () => R && R.rotate(-Math.PI / 4);
  $('#viewBtn').onclick = () => { if (!R) return; const a = (R.angle + 1) % 3; R.setAngle(a); toast(['Low view. Drag to turn the map.', 'Raised view. Drag to turn the map.', 'Map view.'][a]); };
  const mine = side => side != null && S.game.players[side] && (S.mode === 'local' ? !S.game.players[side].bot : S.game.players[side].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const humans = st => st.players.filter(p => mine(p.id));
  function viewerSide() { const st = S.game; if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME); if (!st.players[st.turn].bot) return st.turn; return st.players.find(p => !p.bot).id; }
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && st.turn === S.viewer && mine(S.viewer) && !S.acting && !(R && R.busy()) && !document.querySelector('.cardFly,.battleFly'); };
  function onState() { const st = S.game; S.viewer = viewerSide(); if (S.sel != null) { const a = st.armies[S.sel]; if (!a || !a.alive || a.moved || a.side !== S.viewer) S.sel = null; } refresh(); scheduleBot(); }
  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play' || !st.players[st.turn].bot) return;
    if (!isHost()) { const h = st.players.find(q => !q.bot && q.cid); if (!(S.doc && Date.now() - (S.doc.at || 0) > 7000 && h && h.cid === ME)) return; }
    if (pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if ((R && R.busy()) || document.querySelector('.cardFly,.battleFly')) return scheduleBot(); const a = RC.botAction(st, st.turn); if (a) commit(st.turn, a, true); }, 500);
  }
  async function commit(side, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game;
    if (pausedNow()) { if (!isBot) toast('The war is paused.'); return; }
    const err = RC.check(st, side, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (S.mode === 'local') { S.game = RC.apply(st, side, act); saveLocal(); return onState(); }
    S.acting = !isBot; const gid = st.gid;
    try { const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || RC.check(d.game, side, act)) return false; d.game = RC.apply(d.game, side, act); }); if (!ok && !isBot) toast('That didn\'t go through. Try again.'); } finally { S.acting = false; refresh(); }
  }
  // ---------- a bot's move, step by step: which army, where it goes, what it mustered (the renderer's beats call this) ----------
  function seqCaption(info) {
    S.seqInfo = info || null;
    if (window.__rcSeqLog) window.__rcSeqLog.push(info ? { stage: info.stage, side: info.side, army: info.army, to: info.to, at: Date.now(), text: S.game ? seqText(info).replace(/<[^>]+>/g, '') : '' } : null);
    if (S.game) renderHUD();
  }
  function seqText(i) {
    const st = S.game, who = esc(st.players[i.side] ? st.players[i.side].name : SIDE[i.side]);
    if (i.stage === 'muster') return `<b>${who}</b> musters troops at ${esc(TW[i.at].name)}: ${i.gains.map(g => `${esc(RC.armyName(st.armies[g.army]))} ${RC.KINDS.filter(k => g.d[k]).map(k => `${g.d[k] > 0 ? '+' : '−'}${Math.abs(g.d[k])} ${RC.UNITS[k].name.toLowerCase()}`).join(', ')} (now ${g.n})`).join('; ')}.`;
    const a = st.armies[i.army], name = a ? esc(RC.armyName(a)) : 'an army', n = a ? RC.count(a.u) : 0;
    if (i.stage === 'select') return `<b>${who}</b> picks ${name}${n ? ` (${n} troops)` : ''}.`;
    return `<b>${who}</b>: ${name} ${i.sea ? 'sails' : 'marches'} to <b>${esc(TW[i.to].name)}</b>${i.attack ? ', where the enemy waits: battle!' : '.'}`;
  }
  function uiFor(st) {
    const ui = {};
    if (canAct() && S.sel != null) { const a = st.armies[S.sel]; if (a && a.alive) { ui.sel = a.id; if (st.moves > 0 && !a.moved) ui.targets = [...RC.marchTargets(st, a).keys()].map(to => ({ to, attack: RC.enemyAt(st, to, a.side) })).concat(RC.sailTargets(st, a).map(to => ({ to, sea: true, attack: RC.enemyAt(st, to, a.side) }))); } }
    return ui;
  }
  function refresh() { const st = S.game; if (!st || !R) return; R.setState(st, S.viewer, uiFor(st)); renderHUD(); if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 1000); } }
  const keysHeld = (st, s) => MAP.KEYS.filter(i => st.ctrl[i] === s).length;
  function renderHUD() {
    const st = S.game;
    $('#round').innerHTML = `<span class="bn">${RC.when(st.round)} · </span>${st.round}/${st.opts.rounds}`;
    // the score and the dispatches wait until the moves on the field have played, so they never give a result away early
    const playing = R && R.busy() && $('#log').childElementCount > 0;
    if (!playing) $('#scores').innerHTML = [0, 1].map(s => `<span class="sc${st.turn === s && st.phase === 'play' ? ' turn' : ''}" title="${SIDE[s]} hold ${keysHeld(st, s)} key cities">${FLAG(s)} ★${keysHeld(st, s)}</span>`).join('') + (st.quiet >= 6 ? `<span class="sc" style="color:#9a2a10" title="Turns without a fight: at ${RC.QUIET} the weaker side gives up">⏳${st.quiet}/${RC.QUIET}</span>` : '');
    const capB = RC.BRITISH4.filter(g => st.captured.includes(g)).length;
    $('#goals').innerHTML = `<li><b>British</b> win by capturing Washington, or by holding 4 of the 6 ★ cities when the war ends (${st.opts.rounds} seasons).</li><li><b>Patriots</b> win by capturing all four British generals (${capB}/4 so far), or by holding out.</li><li>${RC.QUIET} turns in a row without a fight and the weaker side gives up.</li><li>France: ${st.french.joined ? (st.french.arrive <= st.round ? 'at war with Britain; the French fleet holds the Chesapeake' : 'coming, season ' + st.french.arrive) : 'waiting for an American victory (or 1778)'}.</li>`;
    if (!playing) $('#log').innerHTML = st.log.slice().reverse().map(l => `<div class="${l.big ? 'big' : ''}" style="--c:${l.who != null ? SIDE_COL[l.who] : '#9a8a6a'}">${esc(l.t)}</div>`).join('');
    const hint = $('#hint'), panel = $('#panel'), seqNow = S.seqInfo && R && R.busy() && st.phase !== 'over', keepSkip = seqNow && panel.querySelector('.seqSkip');
    if (!keepSkip) panel.innerHTML = ''; // the Skip button stays put while the steps play, so a tap on it always lands
    if (st.phase === 'over') { hint.innerHTML = `<b>The ${SIDE[st.winner]} win.</b> ${esc(st.reason)}`; panel.appendChild(row([el('span', 'grow'), btn('Results', 'go small', gameOver)])); return; }
    if (seqNow) { hint.innerHTML = seqText(S.seqInfo); if (!keepSkip) panel.appendChild(row([el('span', 'grow'), btn('Skip ▸▸', 'ghost small seqSkip', () => { S.skipTurn = turnKey(); R.skip(true); })])); return; }
    if (!canAct()) { hint.innerHTML = st.players[st.turn].bot ? `<b>${esc(st.players[st.turn].name)}</b> is moving the ${SIDE[st.turn]}…` : mine(st.turn) ? '<b>Your move…</b>' : `Waiting for <b>${esc(st.players[st.turn].name)}</b>.`; return; }
    const moves = `<span class="orders">${Array.from({ length: RC.MOVES }, (_, k) => `<i class="${k >= st.moves ? 'used' : ''}"></i>`).join('')} ${st.moves} move${st.moves === 1 ? '' : 's'}</span>`;
    const a = S.sel != null ? st.armies[S.sel] : null;
    if (a && a.alive) {
      const here = RC.armiesAt(st, a.at, a.side), n = RC.count(a.u);
      hint.innerHTML = `<b>${esc(RC.armyName(a))}</b> at ${TW[a.at].name}: ${unitsText(a.u) || 'no troops'} (${n}/${RC.MAX_STACK}). ${a.moved ? 'It has moved this turn.' : 'Tap a gold ring to march' + (RC.sailTargets(st, a).length ? ', a blue ring to sail' : '') + '; red means battle. Ending next to the enemy draws a skirmish card.'}`;
      panel.appendChild(row([el('span', '', moves), here.length > 1 || here.some(x => !x.gen) ? btn('⚙️ Muster troops', 'small', () => musterSheet(a.at)) : el('span', ''), el('span', 'grow'), btn('Done', 'ghost small', () => { S.sel = null; refresh(); }), btn('End turn', 'red', endTurn)]));
    } else {
      hint.innerHTML = `<b>Your turn, ${SIDE[st.turn] === 'Patriots' ? 'General' : 'my lord'}.</b> Tap one of your armies (a general's stack) to march it. Garrisons hold towns; muster them into an army to move them.${st.turn === 1 ? ' The Royal Navy can carry an army between ports.' : ''}`;
      const ready = st.armies.filter(x => x.alive && x.side === st.turn && x.gen && !x.moved);
      panel.appendChild(row([el('span', '', moves), btn(`Next army (${ready.length})`, 'small', () => { const x = ready[0]; if (x) { S.sel = x.id; R.focus(x.at); refresh(); } }, !ready.length || !st.moves), el('span', 'grow'), btn('End turn', 'red', endTurn)]));
    }
  }
  const unitsText = u => RC.KINDS.filter(k => u[k]).map(k => `${u[k]} ${RC.UNITS[k].name.toLowerCase()}`).join(', ');
  const row = items => { const r = el('div', 'acts'); items.forEach(x => r.appendChild(x)); return r; };
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };
  function endTurn() { S.sel = null; commit(S.viewer, { t: 'end' }); }
  function turnBanner(e) { const st = S.game; if (!st || st.phase !== 'play') return; if (mine(e.side) && (S.mode === 'online' || humans(st).length === 1)) { banner('Your move', RC.when(e.round)); Snd.turn(); } else if (!st.players[e.side].bot) banner(`${st.players[e.side].name}'s move`, SIDE[e.side]); }

  // ---------- taps ----------
  function onTap(h, sx, sy) {
    Snd.unlock(); const st = S.game; if (!st || !h) return; hideCard();
    if (!canAct()) return describe(h, sx, sy);
    const sel = S.sel != null ? st.armies[S.sel] : null;
    const town = h.kind === 'town' ? h.id : h.kind === 'army' ? st.armies[h.id].at : null;
    if (sel && sel.alive && town != null && town !== sel.at) {
      const ui = uiFor(st), tg = (ui.targets || []).filter(g => g.to === town);
      if (tg.length) { const g = tg.find(x => !x.sea) || tg[0]; return commit(S.viewer, { t: g.sea ? 'sail' : 'move', army: sel.id, to: town }); }
    }
    if (h.kind === 'army') { const a = st.armies[h.id]; if (a.side === S.viewer) { if (!a.gen) { S.sel = null; refresh(); return musterSheet(a.at); } S.sel = S.sel === a.id ? null : a.id; Snd.pick(); return refresh(); } }
    if (h.kind === 'town' && RC.armiesAt(st, h.id, S.viewer).length) { const gens = RC.armiesAt(st, h.id, S.viewer).filter(a => a.gen && !a.moved); if (gens.length) { S.sel = gens[0].id; Snd.pick(); return refresh(); } return musterSheet(h.id); }
    S.sel = null; refresh(); describe(h, sx, sy);
  }
  let dragging = null;
  function dragStart(h) { const st = S.game; if (!canAct() || h.kind !== 'army') return false; const a = st.armies[h.id]; if (a.side !== S.viewer || !a.gen || a.moved) return false; S.sel = a.id; dragging = a.id; refresh(); return true; }
  function dragOver() { }
  function drop(h) { if (dragging == null) return; dragging = null; if (h) onTap(h); else refresh(); }
  function onHover(h, sx, sy) { if (h && sx != null) showCard(h, sx, sy); else hideCard(); }
  function cardHTML(h) {
    const st = S.game, i = h.kind === 'town' ? h.id : st.armies[h.id].at, tw = TW[i];
    let s = `<h4>${tw.key ? '★ ' : ''}${esc(tw.name)}</h4><div class="mut">${[st.ctrl[i] >= 0 ? 'held by the ' + SIDE[st.ctrl[i]] : 'unclaimed', tw.fort && 'a fort (defenders hit more easily)', tw.port && 'a port', tw.key && 'key city'].filter(Boolean).join(' · ')}</div>`;
    for (const a of st.armies.filter(x => x.alive && x.at === i)) s += `<div style="margin-top:5px;border-left:4px solid ${SIDE_COL[a.side]};padding-left:6px"><b>${esc(RC.armyName(a))}</b>: ${unitsText(a.u) || 'no troops'}</div>`;
    return s;
  }
  function showCard(h, sx, sy) { const card = $('#card'); card.innerHTML = cardHTML(h); card.classList.remove('hidden'); const st = $('#stage').getBoundingClientRect(), w = card.offsetWidth, hh = card.offsetHeight; let x = sx + 16, y = sy + 12; if (x + w > st.width - 8) x = sx - w - 16; if (y + hh > st.height - 8) y = st.height - hh - 8; card.style.left = Math.max(8, x) + 'px'; card.style.top = Math.max(8, y) + 'px'; }
  function hideCard() { $('#card').classList.add('hidden'); }
  function describe(h, sx, sy) { if (!h || sx == null) return; showCard(h, sx, sy); clearTimeout(describe.t); describe.t = setTimeout(hideCard, 3500); }

  // ---------- the muster: stacking armies ----------
  function musterSheet(at) {
    const st = S.game, side = S.viewer; if (!mine(side)) return;
    const edit = canAct() && st.turn === side;
    const here = RC.armiesAt(st, at, side), gens = here.filter(a => a.gen), tot = RC.unitsAt(st, at, side);
    const plan = {}; gens.forEach(a => (plan[a.id] = Object.assign({}, a.u)));
    const kinds = RC.KINDS.filter(k => tot[k]);
    const pool = () => { const p = Object.assign({}, tot); for (const id in plan) for (const k of kinds) p[k] -= plan[id][k] || 0; return p; };
    const o = overlay(`<div class="sheet mus"><h2>Muster at ${esc(TW[at].name)}</h2><p>Move troops between the town garrison and each general's army (up to ${RC.MAX_STACK}). Garrisons hold the town but can't march.</p><div id="mb"></div><div class="ends" id="me"></div></div>`);
    const body = o.querySelector('#mb');
    function draw() {
      const p = pool(); let h = `<div class="mrow"><b>Garrison</b>${kinds.map(k => `<span class="st"><span>${RC.UNITS[k].name}: ${p[k]}</span></span>`).join('')}</div>`;
      for (const a of gens) { const u = plan[a.id], n = RC.count(u); h += `<div class="mrow"><b>${RC.GENERALS[a.gen].name} <small>${n}/${RC.MAX_STACK}${a.moved ? ' · marched' : ''}</small></b>${kinds.map(k => `<span class="st"><button data-a="${a.id}" data-k="${k}" data-d="-1" ${!edit || !u[k] ? 'disabled' : ''}>−</button><span>${RC.UNITS[k].name} ${u[k] || 0}</span><button data-a="${a.id}" data-k="${k}" data-d="1" ${!edit || !p[k] || n >= RC.MAX_STACK || a.moved ? 'disabled' : ''}>+</button></span>`).join('')}</div>`; }
      if (!gens.length) h += '<p class="note">No general here. Bring an army to this town to march these troops.</p>';
      body.innerHTML = h;
    }
    body.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const u = plan[b.dataset.a], k = b.dataset.k; u[k] = Math.max(0, (u[k] || 0) + +b.dataset.d); if (!u[k]) delete u[k]; Snd.pick(); draw(); });
    const ends = o.querySelector('#me');
    if (edit && gens.length) { ends.appendChild(btn('Cancel', 'ghost', () => closeOverlay(o))); ends.appendChild(btn('Fill up', 'ghost', () => { for (const a of gens) { if (a.moved) continue; const p = pool(); for (const k of ['art', 'reg', 'cont', 'fr', 'hes', 'cav', 'mil', 'loy']) while ((p[k] || 0) > 0 && RC.count(plan[a.id]) < RC.MAX_STACK) { plan[a.id][k] = (plan[a.id][k] || 0) + 1; p[k]--; } } draw(); })); ends.appendChild(btn('Save', 'go', () => { closeOverlay(o); commit(side, { t: 'muster', at, armies: plan }); })); }
    else ends.appendChild(btn('Close', 'go', () => closeOverlay(o)));
    draw();
  }

  // ---------- cards and battles ----------
  // A pause takes the pop-ups off the screen (their timers stop) and puts them back on resume, in order.
  function showFly(e, then) {
    if (!S.game || (e.seq && e.seq <= S.flySeen)) return;
    if (pausedNow()) { S.flyAgain.push(e); return; }
    const n = e.kind === 'battle' ? showBattle(e) : showCardFly(e); n._e = e;
    const kill = () => { if (!n.isConnected) return; n.remove(); S.flySeen = Math.max(S.flySeen, e.seq || 0); saveLocal(); refresh(); if (then) then(); else scheduleBot(); };
    n.onclick = kill; setTimeout(kill, e.kind === 'battle' ? 3200 : 2200);
  }
  function holdFlies() { document.querySelectorAll('.cardFly,.battleFly').forEach(n => { if (n._e) S.flyAgain.push(n._e); n.remove(); }); }
  function clearFlies() { document.querySelectorAll('.cardFly,.battleFly').forEach(n => n.remove()); }
  function replayFlies(list) {
    list = (list || S.flyAgain).slice().sort((a, b) => (a.seq || 0) - (b.seq || 0)); S.flyAgain = [];
    const next = () => { if (pausedNow()) { S.flyAgain.push(...list); list = []; return; } const e = list.shift(); if (e) showFly(e, next); else { refresh(); scheduleBot(); } };
    next();
  }
  function showCardFly(e) {
    Snd.pick();
    const n = el('div', 'cardFly', `<div class="k">Skirmish near ${esc(TW[e.at].name)}</div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>`);
    document.body.appendChild(n); return n;
  }
  function showBattle(e) {
    const st = S.game, att = st.armies[e.att];
    const dice = (rs, hs) => `<span class="dice">${rs.map((r, i) => `<i class="${hs[i] ? 'h' : ''}">${r}</i>`).join('')}</span>`;
    const n = el('div', 'battleFly', `<h2>⚔️ Battle of ${esc(TW[e.at].name)}</h2>${e.rounds.map((r, i) => `<div class="rd"><b>Round ${i + 1}</b> ${FLAG(e.side)} ${dice(r.a, r.ah)} <b>${r.ha}</b> · ${FLAG(1 - e.side)} ${dice(r.d, r.dh)} <b>${r.hd}</b></div>`).join('')}<p><b>${e.result === 'attacker' ? `The ${SIDE[e.side]} win the field.` : `The ${SIDE[1 - e.side]} hold.`}</b> ${att && att.gen ? '' : ''}</p>`);
    document.body.appendChild(n); return n;
  }
  function intro() { overlay(`<div class="sheet"><h2>1775: The Revolution begins</h2><p>Howe holds Boston, Clinton New York, Burgoyne Quebec. Cornwallis will land in 1776. Washington gathers the Continental Army; Greene, Arnold and Gates lead the rest.</p><ul><li><b>Two moves a turn.</b> Tap a general's army, then a gold ring to march (cavalry-only stacks go two roads). The British can sail between ports (blue rings).</li><li><b>March into the enemy</b> to fight a battle with dice. <b>End next to them</b> and a skirmish card decides what happens.</li><li><b>Stack your armies:</b> tap a town to muster garrisons into a general's army, up to ${RC.MAX_STACK}.</li><li>Drag to turn the map, pinch or scroll to zoom.</li></ul><div class="ends"><button class="btn go" data-close>To war!</button></div></div>`); }
  function gameOver() {
    const st = S.game; if (!st) return; report(st); closeOverlay();
    const w = st.winner, iWon = mine(w), anyMine = st.players.some(p => mine(p.id));
    const title = anyMine && (S.mode === 'online' || humans(st).length === 1) ? (iWon ? 'Victory!' : 'Defeat') : `The ${SIDE[w]} win`;
    if (iWon) Snd.win();
    const reveal = st.players.some(p => p.bot) ? `<h3>Who you fought</h3><ul>${st.players.filter(p => p.bot).map(p => `<li><b>${esc(p.name)}</b> was <b>${RC.PERSONAS[p.persona].name}</b>: ${esc(RC.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : '';
    const o = overlay(`<div class="sheet"><div class="date">${RC.when(st.round)}</div><h2>${esc(title)}</h2><p>${esc(st.reason)}</p><p>Key cities: Patriots ${keysHeld(st, 0)}, British ${keysHeld(st, 1)}. Generals captured: ${st.captured.map(g => RC.GENERALS[g].name).join(', ') || 'none'}.</p>${reveal}<div class="ends" id="ge"></div></div>`, true);
    const ends = o.querySelector('#ge'), add = (t, fn, cls) => ends.appendChild(btn(t, cls || 'ghost', fn));
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { Saves.clearLocal(); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); add('Fight again', () => { closeOverlay(); startLocal(S.players.map(p => ({ name: p.name, bot: p.bot }))); }, 'go'); }
    else { if (isHost()) add('Back to the lobby', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; }); }, 'go'); add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; store.set('rc:lastRoom', null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }); }
  }
  function report(st) {
    if (S.reported) return; S.reported = true; const first = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humans(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: st.players.slice().sort((a, b) => (b.id === st.winner) - (a.id === st.winner)).map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (first && p.id === first.id ? ME : null)), bot: p.bot, local: mine(p.id), place: i + 1, won: st.winner === p.id, score: keysHeld(st, p.id) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function banner(text, sub) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn red" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3400); }
  function menu() {
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}<small>${fastBots() ? 'bots move without the step-by-step beats' : 'see which army each bot picks, then where it goes'}</small></button><button id="mPause">Pause</button><button id="mResign">Sue for peace</button><button id="mLeave">${S.mode === 'online' ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${S.mode === 'online' ? 'Leave for good' : 'End this war'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('rc:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: bots move without the step-by-step beats.' : 'Fast bots off: you\'ll see which army each bot picks, then where it goes.'); };
    o.querySelector('#mResign').onclick = () => { closeOverlay(o); if (mine(S.viewer)) commit(S.viewer, { t: 'resign' }); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); clearTimeout(S.botT); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } else toast('Rejoin from Continue on the start screen.'); if (S.room) { S.room.stop(); S.room = null; } S.game = null; showTitle(); if (S.mode === 'online') { $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); const on = S.mode === 'online'; confirmSheet(on ? 'Leave this war for good?' : 'End this war?', on ? 'It comes off your Continue list. You can still rejoin with the room code.' : 'Your saved war is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); } else Saves.clearLocal(); S.game = null; showTitle(); }); };
  }
  function rules() {
    overlay(`<div class="sheet"><h2>How to play</h2>
      <p>The whole War of Independence on one map, ${RC.ROUNDS} seasons from 1775. Armies are stacks of troops led by a general; garrisons hold towns.</p>
      <h3>Winning</h3><ul><li><b>British:</b> capture Washington, or hold 4 of the 6 ★ cities (Boston, Albany, New York, Philadelphia, Williamsburg, Charleston) when the war ends.</li><li><b>Patriots:</b> capture all four British generals (Howe, Clinton, Burgoyne, Cornwallis), or simply hold out.</li><li>${RC.QUIET} turns in a row with no skirmish or battle, and the side with fewer troops gives up.</li></ul>
      <h3>Your turn</h3><ul><li>Two moves. An army marches one road (two if it's all dragoons). The British can instead sail an army from a port to another port up to two sea zones away.</li><li>March into an enemy town: a <b>battle</b>. Each unit rolls a die: regulars, Continentals, Hessians, French and dragoons hit on 5–6, militia and loyalists on 6, cannon on 4–6 in the first round. Generals roll too (Washington rolls two). Forts help defenders. After up to three rounds, the side with fewer troops falls back.</li><li>End a move next to the enemy: draw a <b>skirmish card</b>: losses, a retreat, a quiet front, or a major battle.</li><li><b>Muster:</b> tap a town to move troops between its garrison and your generals' armies (up to ${RC.MAX_STACK} each).</li></ul>
      <h3>Reinforcements</h3><ul><li>British regiments land at a held port; loyalists rise in the south. Cornwallis arrives in 1776.</li><li>Continentals join Washington; militia rise in American towns. After a great American victory (or in 1778), France joins: Lafayette lands with French troops and their fleet closes the Chesapeake to the Royal Navy.</li></ul>
      <h3>Watching the other side</h3><ul><li>Each enemy move plays out step by step: the army it picked is ringed, then its road or sea lane is drawn (red if a battle waits), then it marches. A muster shows what joined which army. Skirmish cards and battles pop up with their dice.</li><li>Tap the map to skip a step, or <b>Skip</b> for the rest of that turn. Want it quicker? Turn on <b>Fast bots</b> in the menu.</li></ul>
      <p class="note">Bots have a secret personality, revealed when the war ends.</p><div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }
  window.__rc = { S, RC, commit, refresh, onTap, get R() { return R; } };
})();
