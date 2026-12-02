/* Sky Aces: setup, online rooms, turn controls, dogfight choices, bots and the score pad report. */
(function () {
  'use strict';
  const SA = window.SA, Snd = window.SASound, Net = window.GameNet, RND = window.SARender;
  const GAME_ID = 'sky-aces';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const SQ = SA.SQUADRONS, SIDE_COL = ['#2f7fd0', '#c8392f'], SIDE_LIGHT = ['#9cc8f2', '#f2a49c'];
  const sideIcon = (side, px) => RND.planeIcon(SQ[side * 2].color, px || 72, side === 0 ? -Math.PI / 4 : -Math.PI * 3 / 4);

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, viewer: null, sel: null, die: null, pick: null, acting: false, botT: null, lastTurnKey: null, fightKey: null, overShown: false, reported: false, shownDice: null, fastBots: !!store.get('sa:fastBots', false), seqText: '', skipTurn: null };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Pilot').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  let mySide = store.get('sa:side', 0) === 1 ? 1 : 0, size = 2;
  function renderSides() {
    const box = $('#sidePick'); box.innerHTML = '';
    [0, 1].forEach(s => {
      const b = el('button', 'side', `<img alt="" src="${sideIcon(s, 112)}"><b>${SA.SIDES[s].name}</b><small>${SQ[s * 2].name} and ${SQ[s * 2 + 1].name}</small>`);
      b.style.setProperty('--c', SIDE_COL[s]); b.setAttribute('aria-pressed', mySide === s);
      b.onclick = () => { mySide = s; store.set('sa:side', s); renderSides(); };
      box.appendChild(b);
    });
  }
  renderSides();
  document.querySelectorAll('#sizePick button').forEach(b => b.onclick = () => { size = +b.dataset.n; document.querySelectorAll('#sizePick button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const botName = sqIds => (sqIds.length > 1 ? SA.SIDES[SQ[sqIds[0]].side].name : SQ[sqIds[0]].name) + ' (bot)';
  $('#startBots').onclick = () => {
    let seats;
    if (size === 2) seats = mySide === 0 ? [{ name: myName() }, { name: botName([2, 3]), bot: true }] : [{ name: botName([0, 1]), bot: true }, { name: myName() }];
    else { const me = { name: myName() }, wing = { bot: true }; const foes = [{ bot: true }, { bot: true }]; seats = mySide === 0 ? [me, wing, ...foes] : [...foes, me, wing]; seats.forEach((s, i) => { if (s.bot) s.name = botName(SA.SEAT_SQ[4][i]); }); }
    startLocal(seats);
  };

  // one device: 2 to 4 pilots, sides follow the seat order
  let seats = [{ name: myName(), bot: false }, { name: 'Pilot 2', bot: false }];
  const seatSide = (n, i) => (SA.SEAT_SIDES[Math.max(2, n)] || [0, 0, 1, 1])[i] ?? 1;
  const seatSqs = (n, i) => n >= 2 ? SA.SEAT_SQ[n][i] : [0, 1];
  function seatTag(n, i) { const s = seatSide(n, i), q = seatSqs(n, i); return `${SA.SIDES[s].name}: ${q.map(k => SQ[k].name).join(' + ')}`; }
  function renderSeats() {
    const box = $('#passSeats'); box.innerHTML = '';
    seats.forEach((s, i) => {
      const side = seatSide(seats.length, i);
      const r = el('div', 'seat', `<img alt="" src="${sideIcon(side, 76)}"><div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Pilot name"><div class="tag">${esc(seatTag(seats.length, i))}</div></div><button class="btn small ghost" data-t>${s.bot ? 'Bot' : 'Person'}</button>${seats.length > 2 ? '<button class="btn small ghost" data-x aria-label="Remove">✕</button>' : ''}`);
      r.style.setProperty('--c', SIDE_COL[side]);
      r.querySelector('input').oninput = e => (s.name = e.target.value);
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; renderSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { seats.splice(i, 1); renderSeats(); };
      box.appendChild(r);
    });
    $('#passAdd').disabled = seats.length >= 4;
  }
  $('#passAdd').onclick = () => { seats.push({ name: 'Pilot ' + (seats.length + 1), bot: false }); renderSeats(); };
  $('#startPass').onclick = () => { if (seats.every(s => s.bot)) return toast('At least one pilot needs to be a person.'); startLocal(seats.map((s, i) => ({ name: s.name.trim() || 'Pilot ' + (i + 1), bot: s.bot }))); };
  renderSeats();

  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();

  // ---- online rooms ----
  // pause, save and come back (save.js): the Continue card replaces the old single "Rejoin room" button
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; const i = st.step === 'fight' && st.fight ? st.fight.waiting : st.turn, p = st.players[i]; return p && !p.bot ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, seats: [{ cid: ME, name: myName(), bot: false }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That battle has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 4) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already flying.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('sa:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 4 || d.status !== 'lobby') return false; const k = d.seats.length; d.seats.push({ cid: 'bot-' + k + '-' + Math.random().toString(36).slice(2, 5), name: 'Bot ' + (k + 1), bot: true }); });
  $('#swapSides').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; const s = d.seats; d.seats = s.length === 2 ? [s[1], s[0]] : s.length === 3 ? [s[1], s[2], s[0]] : s.length === 4 ? [s[2], s[3], s[0], s[1]] : s; });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('sa:lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.game = SA.newGame({ players: d.seats.map((s, i) => ({ name: s.bot ? botName(SA.SEAT_SQ[d.seats.length][i]) : s.name, bot: s.bot, cid: s.cid })) }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const n = doc.seats.length;
    doc.seats.forEach((s, i) => {
      const side = seatSide(n, i);
      const r = el('div', 'seat', `<img alt="" src="${sideIcon(side, 76)}"><div class="nm">${esc(s.name)}<div class="tag">${esc(n >= 2 ? seatTag(n, i) : SA.SIDES[0].name)}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</div></div>${s.bot && doc.host === ME ? '<button class="btn small ghost" data-x aria-label="Remove bot">✕</button>' : ''}`);
      r.style.setProperty('--c', SIDE_COL[side]);
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    for (let i = n; i < 4; i++) box.appendChild(el('div', 'seat', '<div class="nm" style="color:#8a7a56;padding:8px 0">Open seat</div>'));
    const host = doc.host === ME;
    ['startOnline', 'addBot', 'swapSides'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#lobbyWait').classList.toggle('hidden', host); $('#startOnline').disabled = n < 2;
  }
  function onDoc(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That battle has already started.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online battle', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // ---- pause, save and come back ----
  const saveDetail = st => `round ${st.round} of ${SA.MAX_ROUNDS} · targets bombed ${st.bombed ? st.bombed.join('–') : '0–0'}`;
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && S.doc.paused);
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (R && R.freeze) R.freeze(false); if (doc.game.phase !== 'over') toast('Back in the air.'); refresh(); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); closeFight(); if (R && R.freeze) R.freeze(true); refresh();
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can fly until someone presses Resume. Leave for now and rejoin later from Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; clearTimeout(S.botT); if (R && R.freeze) R.freeze(false); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.game = null; showTitle(); }, quitLabel: 'Leave for now' });
  }
  function pause() {
    if (!S.game || S.game.phase !== 'play') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); closeFight(); if (R && R.freeze) R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your battle is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; if (R && R.freeze) R.freeze(false); refresh(); scheduleBot(); },
      quit: () => { S.paused = false; if (R && R.freeze) R.freeze(false); S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const bots = st.players.filter(p => p.bot).length, humans = st.players.length - bots;
    Saves.saveLocal({ v: 1, game: st }, { label: humans > 1 ? 'One-device battle' + (bots ? ' with ' + (bots === 1 ? 'a bot' : bots + ' bots') : '') : 'Battle vs ' + (bots === 1 ? 'a bot' : bots + ' bots'), detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game || !p.game.planes) { Saves.clearLocal(); cont.render(); return toast('That saved game could not be read.'); }
    Snd.unlock(); clearTimeout(S.botT); closeOverlay(); Saves.closePause();
    if (S.room) { S.room.stop(); S.room = null; }
    Object.assign(S, { mode: 'local', doc: null, paused: false, pauseShown: false, overShown: false, reported: false, shownDice: null, lastTurnKey: null, sel: null, die: null, pick: null, acting: false, viewer: null });
    if (R) { if (R.freeze) R.freeze(false); R.setState(null); } // a fresh start for the renderer: it shows where things are, it doesn't replay old moves
    S.game = p.game; showGame(); onState();
  }

  // ---- title sky: planes circling over the clouds ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'); let t0 = performance.now();
    const planes = [0, 1, 2, 3].map(i => ({ col: SQ[i].color, r: 0.18 + i * 0.07, sp: (i % 2 ? -1 : 1) * (0.18 + i * 0.03), ph: i * 1.7 }));
    const puff = document.createElement('canvas'); puff.width = puff.height = 64; { const g = puff.getContext('2d'), gr = g.createRadialGradient(32, 28, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,252,.75)'); gr.addColorStop(0.55, 'rgba(250,250,245,.45)'); gr.addColorStop(1, 'rgba(240,240,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fb2cc'); g.addColorStop(0.55, '#d9c9a0'); g.addColorStop(1, '#8c8a5a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const t = (now - t0) / 1000;
      for (let i = 0; i < 7; i++) { const x = ((i * 210 + t * (8 + i * 3)) % (w + 300)) - 150, y = h * (0.12 + (i % 4) * 0.17), k = 0.8 + (i % 3) * 0.25; for (const [dx, dy, r] of [[0, 6, 40], [42, -10, 52], [92, 4, 40], [50, 14, 46], [-30, 14, 28], [124, 14, 26]]) c.drawImage(puff, x + dx * k - r * k, y + dy * k - r * k, r * 2 * k, r * 2 * k); }
      for (const p of planes) {
        const a = t * p.sp + p.ph, R = Math.min(w, h) * p.r * 1.6, x = w / 2 + Math.cos(a) * R * 1.3, y = h * 0.55 + Math.sin(a) * R * 0.6;
        const head = a + (p.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
        c.save(); c.translate(x + 26, y + 38); c.rotate(head); c.globalAlpha = 0.55; RND.drawShadow(c, { scale: 1.1 }); c.restore();
        c.save(); c.translate(x, y); c.rotate(head); RND.drawPlane(c, p.col, { scale: 1.1, prop: t * 40 }); c.restore();
      }
      titleRAF = requestAnimationFrame(fr);
    }
    cancelAnimationFrame(titleRAF); titleRAF = requestAnimationFrame(fr);
  }
  const stopTitle = () => cancelAnimationFrame(titleRAF);
  startTitle();

  // ================= GAME =================
  let R = null;
  function startLocal(players, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new battle?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(players, true));
    Snd.unlock(); clearTimeout(S.botT); S.paused = false; S.doc = null; S.mode = 'local'; S.room = null; S.overShown = false; S.reported = false; S.shownDice = null; S.game = SA.newGame({ players }); saveLocal(); showGame(); onState(); }
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) { R = RND.Renderer($('#cv'), { onTap, idle: () => { S.seqText = ''; refresh(); scheduleBot(); }, dice: diceAnim, useDie, card: playedCard, sound: k => !(R && R.skipping && R.skipping()) && Snd[k] && Snd[k](), follow: id => R.follow(id), over: () => {}, view: turnArrows,
      // bots and other players get the full step-by-step showing; your own moves (already known) don't. With several
      // people on one device everyone watches every move.
      mine: pid => !(S.mode === 'local' && S.game.players.filter(p => !p.bot).length > 1) && mine(pid), fastBots: () => S.fastBots,
      seq: info => { S.seqText = info.text || ''; if (Array.isArray(window.__saSeqLog)) window.__saSeqLog.push(Object.assign({ t: Math.round(performance.now()) }, info)); const c = document.getElementById('seqCap'); if (c) c.textContent = S.seqText; } }); $('#camBtns').classList.toggle('on3d', !!R.rotate); }
    else R.resize();
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); Saves.closePause(); S.pauseShown = false; $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); cont.render(); }
  $('#zoomIn').onclick = () => R.zoom(1.3); $('#zoomOut').onclick = () => R.zoom(1 / 1.3);
  // the 3D board turns and tilts; the dock's facing arrows turn with it
  $('#camLeft').onclick = () => R.rotate && R.rotate(Math.PI / 4); $('#camRight').onclick = () => R.rotate && R.rotate(-Math.PI / 4);
  $('#camTilt').onclick = () => R.tilt && R.tilt(); $('#camFit').onclick = () => R.fit && R.fit();
  function turnArrows() { if (!R || !R.faceAngle) return; document.querySelectorAll('#tools .btn.face .ar').forEach(a => { a.style.transform = `rotate(${(R.faceAngle(+a.dataset.face) + Math.PI / 2).toFixed(3)}rad)`; }); }
  $('#menuBtn').onclick = () => menu();
  $('#keyBtn').onclick = () => mapKey();
  $('#pauseBtn').onclick = () => pause();

  const mine = pid => pid != null && (S.mode === 'local' ? !S.game.players[pid].bot : S.game.players[pid].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  const actor = st => st.phase !== 'play' ? null : st.step === 'fight' && st.fight ? st.fight.waiting : st.turn;
  function viewer() {
    const st = S.game;
    if (S.mode === 'online') return st.players.findIndex(p => p.cid === ME);
    const a = actor(st); if (a != null && !st.players[a].bot) return a;
    if (S.viewer != null && st.players[S.viewer] && !st.players[S.viewer].bot) return S.viewer;
    return st.players.find(p => !p.bot).id;
  }
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && actor(st) === S.viewer && mine(S.viewer) && !S.acting && !R.busy() && !pausedNow(); };
  const myPlane = (st, p) => st.players[S.viewer] && st.players[S.viewer].sq.includes(p.sq);

  function onState() {
    const st = S.game; S.viewer = viewer();
    const tk = st.round + ':' + st.turn;
    if (tk !== S.lastTurnKey) { S.lastTurnKey = tk; S.sel = null; S.die = null; S.pick = null; if (R) R.release(); if (st.phase === 'play') banner(st.players[st.turn]); }
    if (st.step !== 'move') S.pick = null;
    refresh();
    scheduleBot();
  }

  const turnTok = st => st.gid + ':' + st.round + ':' + st.turn;
  // what the dock and the map show; runs again whenever animations finish
  function refresh() {
    const st = S.game; if (!st) return;
    S.viewer = viewer();
    const can = canAct();
    const ui = { movable: null, sel: null, dests: null, pick: null };
    if (can && st.step === 'move') {
      const movable = st.toMove.slice();
      if (!movable.includes(S.sel)) S.sel = movable[0] != null ? movable[0] : null;
      const free = st.dice.map((_, i) => i).filter(i => !st.used[i]);
      if (S.die == null || st.used[S.die]) S.die = free.slice().sort((a, b) => st.dice[b] - st.dice[a])[0];
      ui.movable = movable.length > 1 ? movable : null; ui.sel = S.sel;
      if (S.sel != null && S.die != null) {
        const p = st.planes[S.sel];
        const foe = 1 - SA.sideOf(p), ammo = SA.bursts(p).length > 0;
        ui.dests = SA.destinations(st, p, st.dice[S.die]).map(o => Object.assign({}, o, { attack: !o.land && attackAt(st, p, o, o.face), bomb: !o.land && ammo && st.targets.some(t => t.side === foe && t.seen && !t.dead && t.x === o.x && t.y === o.y) }));
        S.dests = ui.dests;
        if (S.pick) { const m = ui.dests.find(d => d.x === S.pick.x && d.y === S.pick.y && d.land === S.pick.land && d.face === S.pick.face); S.pick = m || null; }
        if (S.pick) ui.pick = Object.assign({}, S.pick, { attackLabel: S.pick.attack ? { head: 'Head-on attack', tail: 'Tail attack', side: 'Side attack' }[S.pick.attack] : S.pick.bomb ? 'Bombing run' : '', arrows: S.pick.land ? null : siblings(S.pick).map(o => ({ face: o.face, turn: o.turn, attack: o.attack, sel: o.face === S.pick.face })) });
      }
    }
    R.setState(st, S.viewer, ui);
    if (S.skipTurn && S.skipTurn === turnTok(st) && R.busy() && R.skip) R.skip(true); // Skip was pressed: the rest of this turn plays through
    aim(st, ui);
    renderHUD(can);
    if (can && st.step === 'fight') fightSheet();
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 400); }
  }
  // where the camera rests (only matters when zoomed in, like on a phone held upright)
  function aim(st, ui) {
    if (R.busy()) return;
    const C = RND.CELL, at = p => [p.x * C + C / 2, p.y * C + C / 2];
    // choosing a move: fit the plane and every square it can reach on screen
    if (ui && ui.dests && ui.dests.length && S.sel != null) {
      // with a square picked, frame it and the ring of facing arrows round it (so edge arrows stay on screen)
      const ring = q => { const [x, y] = at(q); return [[x - C * 1.4, y - C * 1.4], [x + C * 1.4, y + C * 1.4]]; };
      const pts = S.pick ? [at(st.planes[S.sel])].concat(ring(S.pick)) : [at(st.planes[S.sel])].concat(ui.dests.map(at));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      return R.frameBox({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    }
    R.frameBox(null);
    let pts;
    if (S.pick) pts = [at(st.planes[S.sel]), at(S.pick)];
    else if (st.step === 'fight' && st.fight) pts = [st.fight.a, st.fight.d].filter(i => i != null).map(i => at(st.planes[i]));
    else if (S.sel != null && canAct()) pts = [at(st.planes[S.sel])];
    else { const a = actor(st); pts = a == null ? [] : st.planes.filter(p => p.state === 'air' && st.players[a].sq.includes(p.sq)).map(at); }
    if (!pts.length) return;
    R.focus(pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length);
  }
  // would facing f from destination o start a dogfight? returns the angle
  function attackAt(st, p, o, f) {
    const [dx, dy] = SA.DIRS[f], t = SA.planeAt(st, o.x + dx, o.y + dy, p.id);
    return t && t.state === 'air' && SA.sideOf(t) !== SA.sideOf(p) ? SA.angle({ face: f }, t) : null;
  }

  function renderHUD(can) {
    const st = S.game;
    $('#roundNo').textContent = `${st.round}/${SA.MAX_ROUNDS}`;
    [0, 1].forEach(side => {
      const box = $('#team' + side); box.innerHTML = '';
      box.style.setProperty('--c', SIDE_COL[side]); box.style.setProperty('--c2', SIDE_LIGHT[side]);
      box.appendChild(el('h3', '', `${SA.SIDES[side].name} <small>${st.kills[side]} down</small>`));
      // their targets: your own always, the enemy's as you find them
      const mySide = S.viewer != null && st.players[S.viewer] ? st.players[S.viewer].side : null;
      const tg = el('div', 'tgts');
      st.targets.filter(t => t.side === side).forEach(t => { const known = t.side === mySide || t.seen || t.dead; const i = el('span', 'tg' + (t.dead ? ' dead' : known ? '' : ' unk'), known ? (t.kind === 'bridge' ? '🌉' : '🏭') : '?'); i.title = t.dead ? `${t.kind} destroyed` : known ? `${t.kind} at ${SA.sqName(t.x, t.y)}` : 'hidden target: fly near it to find it'; tg.appendChild(i); });
      box.appendChild(tg);
      const sqs = el('div', 'sqs');
      SQ.filter(s => s.side === side).forEach(s => {
        const owner = st.players[st.sq[s.id].owner];
        const chip = el('div', 'sq' + (owner.id === st.turn && st.phase === 'play' ? ' turn' : ''), `<span class="who">${esc(owner.name)}</span>`);
        st.planes.filter(p => p.sq === s.id).forEach(p => { const i = el('i', p.state); i.style.backgroundImage = `url(${RND.planeIcon(s.color, 44, p.state === 'air' ? -Math.PI / 2 : -Math.PI / 2)})`; i.title = `${s.name}: ${p.state === 'air' ? 'flying' : p.state === 'ground' ? 'on the airfield' : 'shot down'}${p.kills ? `, ${SA.rank(p)}` : ''}`; chip.appendChild(i); });
        sqs.appendChild(chip);
      });
      box.appendChild(sqs);
    });
    // dice
    const box = $('#dice'); box.innerHTML = ''; box.classList.toggle('many', !!(st.dice && st.dice.length > 3) || !!(S.shownDice && S.shownDice.dice.length > 3));
    if (can && st.step === 'move') st.dice.forEach((v, i) => { const b = dieEl('button', v, (st.used[i] ? 'used' : '') + (S.die === i && !st.used[i] ? ' sel' : '')); b.onclick = () => { if (st.used[i]) return; S.die = i; S.pick = null; refresh(); }; box.appendChild(b); });
    else if (S.shownDice) S.shownDice.dice.forEach((v, i) => box.appendChild(dieEl('div', v, S.shownDice.used[i] ? 'used' : '')));
    // hint, buttons
    const cur = st.players[st.turn], mb = $('#mainBtn'), hint = $('#hint'), tools = $('#tools'); tools.innerHTML = '';
    mb.classList.remove('hidden');
    if (st.phase === 'over') { hint.innerHTML = st.winnerSide != null ? `<b>${SA.SIDES[st.winnerSide].name}</b> win the war.` : 'The battle ends even.'; mb.textContent = 'Menu'; mb.disabled = false; mb.onclick = () => gameOver(); }
    else if (!can) {
      const a = actor(st), who = st.players[a];
      hint.innerHTML = R.busy() ? `<span id="seqCap">${esc(S.seqText || '')}</span>` : st.step === 'fight' ? `<b>${esc(who.name)}</b> is deciding the dogfight.` : who.bot ? `<b>${esc(who.name)}</b> is flying.` : `Waiting for <b>${esc(who.name)}</b>.`;
      mb.textContent = st.step === 'start' ? 'Roll' : 'Fly'; mb.disabled = true;
      // while another player's moves play out: Skip (a tap on the map skips one step)
      if (R.busy() && R.watching && R.watching()) { const b = el('button', 'btn small skip', 'Skip ▸▸'); b.title = 'Skip the rest of this turn (or tap the map to skip one step)'; b.onclick = () => { S.skipTurn = turnTok(S.game); R.skip(true); }; tools.appendChild(b); }
    } else if (st.step === 'start') {
      const launch = SA.canLaunch(st, S.viewer);
      const up = st.planes.filter(p => p.state === 'air' && myPlane(st, p)).length;
      hint.innerHTML = launch.length ? (up ? `${up} up. Send up more, or <b>roll</b>: one die for each plane in the air.` : 'Your planes are on the ground. <b>Take off</b> (as many as you like), then roll.') : '<b>Roll</b>: one die for each of your planes in the air.';
      launch.forEach(s => { const b = el('button', 'btn small', `Take off: ${SQ[s].name}`); b.style.boxShadow = `inset 0 -3px 0 ${SQ[s].color}`; b.onclick = () => { const p = st.planes.find(q => q.sq === s && q.state === 'ground'); commit(S.viewer, { t: 'launch', p: p.id }); }; tools.appendChild(b); });
      mb.textContent = 'Roll'; mb.disabled = false; mb.onclick = () => { if (!up && launch.length) confirmSheet('Stay on the ground?', 'None of your planes are flying, so rolling ends your turn.', 'Roll anyway', () => commit(S.viewer, { t: 'roll' })); else commit(S.viewer, { t: 'roll' }); };
    } else if (st.step === 'move') {
      const p = S.sel != null ? st.planes[S.sel] : null, v = S.die != null ? st.dice[S.die] : '';
      if (!p) hint.innerHTML = 'Tap one of your planes.';
      else if (S.pick && S.pick.land) hint.innerHTML = 'Landing.';
      else if (S.pick) hint.innerHTML = `Which way should your <b>${SQ[p.sq].name}</b> plane face? Tap an arrow. Flying straight on is free; turning at the end costs 1 move a quarter turn (so it stops short).`;
      else { const vals = new Set(st.dice.filter((_, i) => !st.used[i])); hint.innerHTML = `${st.toMove.length > 1 ? 'Tap a plane to switch. ' : ''}Fly your <b>${SQ[p.sq].name}</b> exactly <b>${v}</b>${vals.size > 1 ? ' (or tap another die)' : ''}: tap a square.`; }
      mb.classList.add('hidden');
      if (S.pick) {
        const b = el('button', 'btn small ghost', 'Back'); b.onclick = () => { S.pick = null; refresh(); }; tools.appendChild(b);
        // big buttons for each way to face, same as the arrows on the map
        const order = [0, 1, 2, 3].map(f => siblings(S.pick).find(o => o.face === f)).filter(Boolean);
        for (const o of order) {
          const a = o.attack ? { head: 'Head-on!', tail: 'Tail!', side: 'Side!' }[o.attack] : o.bomb ? 'Bomb' : '';
          const fb = el('button', 'btn face' + (o.attack ? ' red' : ''), `<span class="ar" data-face="${o.face}">${R.faceAngle ? '↑' : ['↑', '→', '↓', '←'][o.face]}</span><small>${o.turn ? `turn · ${o.turn} move${o.turn > 1 ? 's' : ''}` : 'straight'}${a ? ' · ' + a : ''}</small>`);
          fb.setAttribute('aria-label', `Face ${SA.FACE_NAME[o.face]}${o.turn ? `, turning costs ${o.turn}` : ''}${a ? ', ' + a : ''}`);
          fb.onclick = () => flyTo(o);
          tools.appendChild(fb);
        }
        turnArrows();
      }
    } else { hint.innerHTML = 'Dogfight!'; mb.classList.add('hidden'); }
    // cards in hand: the selected plane, or your first flying plane
    const hand = $('#hand'); hand.innerHTML = '';
    const showP = (S.sel != null && myPlane(st, st.planes[S.sel]) && st.planes[S.sel].state === 'air') ? st.planes[S.sel] : st.planes.find(p => p.state === 'air' && myPlane(st, p) && mine(S.viewer));
    if (showP && st.phase === 'play') {
      hand.appendChild(el('span', 'lbl', `${SQ[showP.sq].name}${SA.rank(showP) ? ' · ' + SA.rank(showP) : ''} cards`));
      showP.hand.slice().sort().forEach(c => hand.appendChild(cardEl(c)));
      if (!showP.hand.length) hand.appendChild(el('span', 'lbl', 'none left: land to rearm'));
    }
    // log
    const lg = $('#log'); if (R.busy() && R.watching && R.watching() && lg.childElementCount) return; // another pilot's flight is still playing out: its log line waits
    lg.innerHTML = '';
    st.log.slice().reverse().slice(0, 50).forEach(l => { const d = el('div', l.big ? 'big' : '', esc(l.t)); if (l.who != null && st.players[l.who]) d.style.setProperty('--c', SIDE_COL[st.players[l.who].side]); lg.appendChild(d); });
  }

  function onTap(hits) {
    Snd.unlock();
    const st = S.game; if (!st) return;
    if (R.busy() && R.watching && R.watching()) R.skip(false); // a tap on the map skips the step on screen
    const plane = hits.find(h => h.kind === 'plane');
    if (!canAct() || st.step !== 'move') { if (plane) describe(plane.data); return; }
    const arrow = hits.find(h => h.kind === 'arrow');
    if (arrow && S.pick) { const o = siblings(S.pick).find(x => x.face === arrow.data.face); if (o) return flyTo(o); }
    const dest = hits.find(h => h.kind === 'dest');
    if (dest) {
      // tapping the picked square again tries the next way in
      if (S.pick && dest.data.x === S.pick.x && dest.data.y === S.pick.y && !!dest.data.land === !!S.pick.land) { if (siblings(S.pick).length > 1) cycle(); return; }
      const opts = siblings(dest.data);
      const m = opts.slice().sort((a, b) => (a.risk >= 100) - (b.risk >= 100) || !!b.attack - !!a.attack || !!b.bomb - !!a.bomb || a.risk - b.risk || faceScore(b) - faceScore(a))[0];
      if (m.risk >= 100) return confirmSheet('Fly into known flak?', 'That gun has already shown it shoots straight. Your plane will be shot down.', 'Fly anyway', () => pickDest(m));
      return pickDest(m);
    }
    if (plane) { const p = plane.data; if (st.toMove.includes(p.id)) { S.sel = p.id; S.pick = null; refresh(); return; } describe(p); return; }
    if (S.pick) { S.pick = null; refresh(); }
  }
  // all the ways into the same square (each ends facing a different way)
  function flyTo(o) { const act = { t: 'fly', p: S.sel, d: S.die, path: o.path }; if (o.turn) act.face = o.face; S.pick = null; commit(S.viewer, act); }
  function siblings(m) { return (S.dests || []).filter(o => o.x === m.x && o.y === m.y && !!o.land === !!m.land); }
  function cycle() { const all = siblings(S.pick), i = all.findIndex(o => o.face === S.pick.face); S.pick = all[(i + 1) % all.length]; Snd.card && Snd.card(); refresh(); }
  // with no fight to pick, face toward the enemy by default
  function faceScore(o) { const st = S.game, p = st.planes[S.sel]; const foes = st.planes.filter(q => q.state === 'air' && SA.sideOf(q) !== SA.sideOf(p)); const [dx, dy] = SA.DIRS[o.face]; if (!foes.length) return dx * (SA.sideOf(p) === 0 ? 1 : -1); const n = foes.sort((a, b) => Math.abs(a.x - o.x) + Math.abs(a.y - o.y) - Math.abs(b.x - o.x) - Math.abs(b.y - o.y))[0]; return (n.x - o.x) * dx + (n.y - o.y) * dy; }
  function pickDest(m) {
    if (m.land) return commit(S.viewer, { t: 'fly', p: S.sel, d: S.die, path: m.path });
    S.pick = m; refresh();
    if (m.risk && !m.landingWarned) toast('The route passes an enemy flak gun nobody has seen fire yet. It may hit.');
  }
  function describe(p) {
    const st = S.game, s = SQ[p.sq], owner = st.players[st.sq[p.sq].owner];
    toast(`${owner.name}'s ${s.name}${SA.rank(p) ? ' (' + SA.rank(p) + ')' : ''}: ${p.state === 'air' ? `flying, facing ${SA.FACE_NAME[p.face]}, ${p.hand.length} cards` : p.state === 'ground' ? 'on the airfield' : 'shot down'}.`);
  }

  async function commit(pid, act) {
    if (S.acting) return; const st = S.game;
    if (pausedNow()) return toast('The game is paused.');
    if (!SA.isLegal(st, pid, act)) return toast("That move isn't possible right now.");
    S.pick = null; closeFight();
    if (S.mode === 'local') { S.game = SA.apply(st, pid, act); saveLocal(); return onState(); }
    S.acting = true; const base = st.v, gid = st.gid; const next = SA.apply(st, pid, act);
    try { const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.v !== base || d.game.gid !== gid) return false; d.game = next; }); if (!ok) toast(S.doc && S.doc.paused ? 'The game is paused.' : 'The wind shifted. Try that again.'); }
    finally { S.acting = false; refresh(); }
  }
  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play' || pausedNow()) return;
    const a = actor(st); if (a == null || !st.players[a].bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 7000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); const act = SA.botAction(st, a); if (act) commit(a, act); }, st.step === 'start' ? 650 : st.step === 'fight' ? 700 : 500);
  }

  // ---------- dogfight choices ----------
  let fightOpen = null;
  function closeFight() { if (fightOpen) { closeOverlay(fightOpen); fightOpen = null; } }
  function fightSheet() {
    const st = S.game, f = st.fight; if (!f) return;
    const key = st.v + ':' + f.step; if (fightOpen && S.fightKey === key) return; closeFight(); S.fightKey = key;
    const a = st.planes[f.a], d = f.d != null ? st.planes[f.d] : null;
    const L = SA.legal(st, S.viewer);
    const them = p => `${st.players[st.sq[p.sq].owner].name}'s ${SQ[p.sq].name}`;
    let title, text;
    if (f.step === 'strafe') { title = 'Strafing run'; text = 'You ended beside a parked enemy plane. Spend your lowest Burst to destroy it. Planes on the ground can\'t fight back.'; }
    else if (f.step === 'head') { title = 'Head-on pass!'; text = `${them(st.planes[f.a])} fires a Burst ${f.bid} straight at you. Fire back: match it and both miss, beat it and they go down.`; }
    else if (f.kind === 'side') { title = 'Side shot!'; text = `You have ${them(d)} side-on. Any Burst hits, unless they play a Roll Out. Low cards are fine here: save the big ones for head-on passes.`; }
    else if (f.kind === 'tail') { title = 'On their tail!'; text = `You're behind ${them(d)}. Any Burst hits, unless they play a Loop: then they swing round onto your tail.`; }
    else { title = 'Head-on!'; text = `You and ${them(d)} are nose to nose. You must fire your highest Burst. They can match it (both miss) or beat it (you go down).`; }
    const o = overlay(`<div class="sheet fightSheet"><h2>${title}</h2><p>${esc(text)}</p><div class="opts"></div><div class="wide"></div><div class="ends"></div></div>`, true);
    o.classList.add('fight');
    const opts = o.querySelector('.opts'), wide = o.querySelector('.wide'), ends = o.querySelector('.ends');
    for (const act of L) {
      if (act.t === 'burst') { const b = el('button', 'opt'); b.appendChild(cardEl('B' + act.v)); b.appendChild(el('span', '', f.step === 'head' ? (act.v === f.bid ? 'Match' : 'Beat it') : 'Fire')); b.onclick = () => commit(S.viewer, act); opts.appendChild(b); }
      else if (act.t === 'strafe') { const t = st.planes[act.target]; const b = el('button', '', `Strafe ${esc(them(t))}<small>Parked at ${SA.sqName(t.x, t.y)}. Uses a Burst ${Math.min(...SA.bursts(a))}.</small>`); b.style.setProperty('--c', SQ[t.sq].color); b.onclick = () => commit(S.viewer, act); wide.appendChild(b); }
      else if (act.t === 'hold') { const b = el('button', 'btn ghost', 'Hold fire'); b.onclick = () => commit(S.viewer, act); ends.appendChild(b); }
    }
    fightOpen = o;
  }

  // ---------- pieces ----------
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dieEl(tag, v, cls) { const d = el(tag, 'die' + (cls ? ' ' + cls : '')); for (let i = 0; i < 9; i++) d.appendChild(el('i', PIPS[v].includes(i) ? 'on' : '')); d.setAttribute('aria-label', 'Die showing ' + v + (cls && cls.includes('used') ? ', used' : '')); return d; }
  const ROLL_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20c2-9 14-12 20-6" fill="none" stroke="#24566b" stroke-width="3.5" stroke-linecap="round"/><path d="M22 9l4 6-7 1" fill="none" stroke="#24566b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 25c5 2 12 1 16-3" fill="none" stroke="#24566b" stroke-width="2" stroke-dasharray="2 3"/></svg>';
  const LOOP_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 24h9c8 0 12-5 12-10S21 5 16 5s-8 4-8 9c0 6 6 10 14 10h6" fill="none" stroke="#5b2a72" stroke-width="3.2" stroke-linecap="round"/><path d="M24 20l4 4-4 4" fill="none" stroke="#5b2a72" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function cardEl(c) {
    const k = c[0], d = el('div', 'card ' + k);
    d.innerHTML = k === 'B' ? `<b>${c.slice(1)}</b><small>Burst</small>` : k === 'R' ? `${ROLL_SVG}<small>Roll Out</small>` : `${LOOP_SVG}<small>Loop</small>`;
    d.setAttribute('aria-label', SA.cardName(c)); return d;
  }
  function diceAnim(f) {
    Snd.dice();
    const st = S.game, p = st.players[f.pid];
    S.shownDice = { pid: f.pid, dice: f.dice.slice(), used: f.dice.map(() => false) };
    const tray = $('#rollTray'); tray.innerHTML = ''; tray.style.setProperty('--c', SIDE_COL[p.side]);
    tray.appendChild(el('span', '', `${mine(p.id) && S.mode !== 'local' ? 'You' : esc(p.name)} rolled`));
    f.dice.forEach((v, i) => { const d = dieEl('div', v); d.style.animationDelay = (i * 0.1) + 's'; tray.appendChild(d); });
    tray.classList.remove('show'); void tray.offsetWidth; tray.classList.add('show');
    refresh();
  }
  function useDie(pid, i) { if (S.shownDice && S.shownDice.pid === pid && i != null) { S.shownDice.used[i] = true; refresh(); } }
  function playedCard(planeId, card, verb) {
    const st = S.game, p = st.planes[planeId], s = SQ[p.sq];
    Snd.card();
    const n = el('div', 'playcard', `<span>${esc(s.name)}<br><small style="font-weight:700;color:var(--muted)">${esc(verb)}</small></span>`);
    n.style.setProperty('--c', s.color); n.prepend(cardEl(card));
    const box = $('#played'); box.appendChild(n); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 2600);
  }
  function banner(p) {
    const b = $('#banner'); b.textContent = `${p.name}'s turn`; b.style.setProperty('--c', SIDE_COL[p.side]);
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    if (mine(p.id) && S.mode !== 'local') Snd.turn();
  }

  // ---------- endings ----------
  function gameOver() {
    const st = S.game; clearTimeout(S.botT); closeFight();
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const side = st.winnerSide;
    const meWon = side != null && st.players.some(p => p.side === side && mine(p.id)) && (S.mode === 'online' || st.players.filter(p => !p.bot).length === 1);
    const aces = st.planes.filter(p => p.kills).sort((a, b) => b.kills - a.kills).slice(0, 4).map(p => `<li>${esc(st.players[st.sq[p.sq].owner].name)}'s ${SQ[p.sq].name}: ${p.kills} ${p.kills === 1 ? 'victory' : 'victories'}${p.kills >= 2 ? ' (Double Ace)' : ' (Ace)'}</li>`).join('');
    if (meWon) Snd.win();
    const o = overlay(`<div class="sheet" style="text-align:center">${side != null ? `<img alt="" src="${sideIcon(side, 160)}" style="width:110px;height:110px"><h2>${meWon ? 'Victory!' : esc(SA.SIDES[side].name) + ' win'}</h2>` : '<h2>Even skies</h2>'}<p>${esc(st.log[st.log.length - 1].t)}</p>${aces ? `<ul style="text-align:left;margin:0 0 12px">${aces}</ul>` : ''}<div class="row" id="overBtns" style="justify-content:center"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ' ghost'), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Fly again', () => { closeOverlay(); startLocal(st.players.map(p => ({ name: p.name, bot: p.bot }))); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; showTitle(); }); }
    else { if (isHost()) add('New battle in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map((p, i) => ({ cid: p.cid || 'bot-' + i, name: p.name, bot: p.bot })); }); }, true); else add('Waiting for the host', () => {}); add('Leave room', () => { closeOverlay(); Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; S.game = null; store.set('sa:lastRoom', null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }); }
    report(st);
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const vic = p => st.planes.filter(q => p.sq.includes(q.sq)).reduce((s, q) => s + q.kills, 0);
    const order = st.players.slice().sort((a, b) => (b.side === st.winnerSide) - (a.side === st.winnerSide) || vic(b) - vic(a));
    const firstHuman = st.players.find(q => !q.bot);
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : st.players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: order.map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (p.id === firstHuman.id ? ME : null)), bot: p.bot, local: mine(p.id), place: i + 1, won: st.winnerSide != null && p.side === st.winnerSide, score: vic(p) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function menu() {
    const on = S.mode === 'online', live = S.game && S.game.phase === 'play';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mKey">🗝️ Map key<small>What everything on the map is</small></button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${S.fastBots}">Fast bots: ${S.fastBots ? 'on' : 'off'}</button>${live ? '<button id="mPause">Pause</button>' : ''}<button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${on ? 'Leave for good' : 'End this battle'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); mapKey(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { S.fastBots = !S.fastBots; store.set('sa:fastBots', S.fastBots); closeOverlay(o); toast(S.fastBots ? 'Fast bots on: other pilots\' flights play quickly, without the extra beats.' : 'Fast bots off: you see which plane each pilot picks and its route, then the flight.'); };
    const mp = o.querySelector('#mPause'); if (mp) mp.onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (!on) { saveLocal(); Saves.flush(); if (live) toast('Saved. Pick it up from Continue.'); } else toast('Rejoin from Continue on the start screen.'); clearTimeout(S.botT); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.paused = false; S.game = null; showTitle(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this battle for good?' : 'End this battle?', on ? 'It comes off your Continue list. The others can keep flying.' : 'Your saved battle is thrown away.', on ? 'Leave' : 'End it', () => { clearTimeout(S.botT); if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; } else Saves.clearLocal(); S.doc = null; S.paused = false; S.game = null; showTitle(); }); };
  }
  function rules() {
    overlay(`<div class="sheet rules"><h2>How to play</h2>
      <p>Two sides, four squadrons, three biplanes each. <b>Bomb all three enemy targets</b> (two factories and a bridge) to win. Shooting down their planes clears the way. After ${SA.MAX_ROUNDS} rounds the side with more bombed targets and victories wins.</p>
      <h3>Find the targets</h3><ul>
        <li>Each side's targets are hidden somewhere in its own half. Enemy ground you haven't seen is hazy. Fly a plane next to a target (diagonals count) and it's spotted for good.</li>
        <li>End a flight right over a spotted enemy target with a Burst card and you drop your bombs: it's destroyed. Keep a card for it!</li>
      </ul>
      <h3>Your turn</h3><ul>
        <li><b>Take off</b> sends a plane up with 4 cards. Send up as many as you like.</li>
        <li><b>Roll</b>: one die for each of your planes in the air (at least two). Each plane uses one die and flies exactly that many squares: no diagonals, no doubling straight back, never through another plane.</li>
        <li>A plane ends facing the way it was flying. Or it can stop short and turn on the spot: a quarter turn costs 1 of its moves, a U-turn 2. Tap a square, then tap one of the big arrows (or the buttons below) for the way it should face. You can only attack what's in front of you.</li>
      </ul>
      <h3>Dogfights</h3><p>End next to an enemy plane and facing it, and you attack. The angle depends on which way it faces:</p>
      <div class="angles"><div><b>Side</b>Any Burst hits, unless they play a <b>Roll Out</b>.</div><div><b>Tail</b>Any Burst hits, unless they play a <b>Loop</b> and swing onto your tail.</div><div><b>Head-on</b>You fire your highest Burst. They match it (both miss) or beat it (you go down).</div></div>
      <h3>Airfields and flak</h3><ul>
        <li>Each airfield has four flak guns. Two shoot true, two are duds, and only the owners know which until one fires. Fly over an enemy gun and it fires.</li>
        <li>End beside a parked enemy plane to strafe it with a Burst. It can't fight back.</li>
        <li>Out of cards? Land on an empty square of your own airfield to rearm (you can stop short of your roll to land). You must have fought, or crossed No Man's Land, first.</li>
      </ul>
      <h3>Watching the others</h3><p>Every bot or other pilot's flight is shown one at a time: first the plane they picked (a gold ring), then its route and where it ends up (a dashed line and a ghost plane), then the flight. Tap the map to skip a step, or <b>Skip</b> for the rest of that turn. Want it quicker? Turn on <b>Fast bots</b> in the menu (remembered on this device).</p>
      <h3>Aces</h3><p>One victory makes a plane an <b>Ace</b> (6 cards next time it takes off). Two make a <b>Double Ace</b> (8 cards).</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }

  // the map key: a picture and a few words for each thing the map draws, matching this map (3D or flat) and this side
  function mapKey() {
    const st = S.game, v = st ? viewer() : null, o = { flat: !(R && R.rotate), side: st && v != null && st.players[v] ? st.players[v].side : null };
    const sh = overlay(`<div class="sheet keySheet" role="dialog" aria-modal="true" aria-labelledby="keyT"><div class="keyHead"><div><h2 id="keyT">Map key</h2><p>What everything on the map is.</p></div><button class="x" data-close aria-label="Close the map key">✕</button></div>${window.SAKey.html(o)}<div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    window.SAKey.paint(sh, o);
  }

  // ---------- sheets ----------
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); const f = o.querySelector('button'); if (f) f.focus({ preventScroll: true }); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; if (!o || o === fightOpen) fightOpen = null; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3200); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = [...document.querySelectorAll('#overlayRoot .overlay')].pop(); if (o && o !== fightOpen) closeOverlay(o); else if (S.pick) { S.pick = null; refresh(); } } });
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  window.__sa = { S, ME, get R() { return R; }, commit, refresh, onTap, pause, resumeLocal };
})();
