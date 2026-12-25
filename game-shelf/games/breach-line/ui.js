/* Breach Line: setup, online rooms, the dock (cards, mechs, raids, the Hive's hand), bots, pause/save, results.
 * Every rule is in engine.js: this file only asks BL.legal() what can be done and sends the choice to BL.apply(). */
(function () {
  'use strict';
  const BL = window.BL, Help = window.BLHelp, Bots = window.BLBots, Snd = window.BLSound, Net = window.GameNet, Saves = window.GameSave;
  const GAME_ID = 'breach-line';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const SECT_HEX = ['#e8483a', '#46c46a', '#3f8cff'];
  const MECH_EMO = ['🟧', '⬜', '🟪'];
  const GEAR_ICO = { sword: '🗡️', pods: '🚀', shield: '🛡️', cable: '🪝', cryo: '❄️', drones: '🛸', core: '🔆', thrust: '🔥', plate: '🧱' };
  const CARD_ICO = { hit: ['', '💣', '⚡', '🎯'], wing: '✈️', flak: '🎆', rebuild: '🧱', foam: '🫧', lance: '☄️', freeze: '❄️', repel: '↩️', sonar: '📡', resupply: '📦', charge: '🤜', grapple: '🪝', plasma: '🔆', jets: '🚀', tow: '⛓️', dock: '🔧' };
  const BUG_ICO = { crawler: '🐜', dart: '🦟', spitter: '🦂', blister: '🫧', tumbler: '🐚', razor: '🦔', shell: '🪲' };
  const EV_ICO = { tremor: '🌊', surge0: '🌊', surge1: '🌊', surge2: '🌊', molt: '🧬', harden: '🛡️', frenzy: '⚡', quake: '🌋', burst: '🥚' };
  const DEF_ICO = { claw: '🦀', brood: '🥚', harden: '🛡️', seal: '🕳️' };
  const BOT_NAMES = ['Gull', 'Pike', 'Marlin', 'Tern', 'Skipper', 'Breaker', 'Harbor-2', 'Cormorant', 'Lighthouse', 'Ballast'];

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, sel: null, selMech: null, missiles: null, raidPart: null, raidCard: null, discardMode: false, retal: false, acting: false, botT: null, overShown: false, reported: false, lastTurnKey: null, paused: false, pauseShown: false, setup: null, viewer: null, seq: null, sheet: null };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Captain').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); defSeats[0].name = myName(); renderDefSeats(); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['def', 'hive', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const DIFFS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
  function diffPick(box, key, label) {
    const render = () => { box.innerHTML = ''; for (const [k, n] of DIFFS) { const b = el('button', 'btn small', n); b.setAttribute('aria-pressed', store.get(key, 'normal') === k); b.onclick = () => { store.set(key, k); render(); if (box.id === 'diffOnline' && S.room) S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.options = Object.assign({}, d.options, { diff: k }); }); }; box.appendChild(b); } };
    render(); return render;
  }
  diffPick($('#diffDef'), 'bl:diff'); diffPick($('#diffHive'), 'bl:diffHive'); const renderDiffOnline = diffPick($('#diffOnline'), 'bl:diffOnline');
  let defSeats = store.get('bl:defSeats', null) || [{ name: myName(), bot: false }];
  defSeats[0] = { name: myName(), bot: false };
  function renderDefSeats() {
    const box = $('#defSeats'); box.innerHTML = '';
    defSeats.forEach((s, i) => {
      const r = el('div', 'seat', `<span class="ic">${i === 0 ? '🧑‍✈️' : s.bot ? '🤖' : '🧑'}</span><div class="nm">${i === 0 ? esc(myName()) + '<small>you</small>' : `<input value="${esc(s.name)}" maxlength="14" aria-label="Defender name"><small>${s.bot ? 'bot · secret personality' : 'person on this device'}</small>`}</div>${i ? `<button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button><button class="btn small" data-x aria-label="Remove">✕</button>` : ''}`);
      r.style.setProperty('--c', '#59e0ff');
      const inp = r.querySelector('input'); if (inp) inp.oninput = e => { s.name = e.target.value; store.set('bl:defSeats', defSeats); };
      const tg = r.querySelector('[data-t]'); if (tg) tg.onclick = () => { s.bot = !s.bot; s.name = s.bot ? botName(defSeats.map(q => q.name)) : 'Player ' + (i + 1); store.set('bl:defSeats', defSeats); renderDefSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { defSeats.splice(i, 1); store.set('bl:defSeats', defSeats); renderDefSeats(); };
      box.appendChild(r);
    });
    $('#defAdd').disabled = defSeats.length >= 4;
  }
  const botName = taken => { const pool = BOT_NAMES.filter(n => !taken.includes(n)); return pool[Math.floor(Math.random() * pool.length)] || 'Bot'; };
  $('#defAdd').onclick = () => { defSeats.push({ name: botName(defSeats.map(q => q.name)), bot: true }); store.set('bl:defSeats', defSeats); renderDefSeats(); };
  renderDefSeats();
  let hiveN = store.get('bl:hiveN', 2);
  function renderHiveCount() { const box = $('#hiveCount'); box.innerHTML = ''; for (let n = 1; n <= 4; n++) { const b = el('button', 'btn small', String(n)); b.setAttribute('aria-pressed', n === hiveN); b.onclick = () => { hiveN = n; store.set('bl:hiveN', n); renderHiveCount(); }; box.appendChild(b); } }
  renderHiveCount();
  $('#startDef').onclick = () => startLocal({ kind: 'def', diff: store.get('bl:diff', 'normal'), players: defSeats.map((s, i) => ({ name: i === 0 ? myName() : (s.name || 'Player ' + (i + 1)).trim(), side: 'def', bot: !!s.bot })).concat([{ name: 'The Hive', side: 'hive', bot: true }]) });
  $('#startHive').onclick = () => { const names = []; const ps = []; for (let i = 0; i < hiveN; i++) { const n = botName(names); names.push(n); ps.push({ name: n, side: 'def', bot: true }); } ps.push({ name: myName(), side: 'hive', bot: false }); startLocal({ kind: 'hive', diff: store.get('bl:diffHive', 'normal'), players: ps }); };
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();

  // ---- saved games and rooms (save.js) ----
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase !== 'play') return []; const a = BL.actor(st); const p = st.players[a]; return p && !p.bot && p.cid ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }

  // ---- online rooms ----
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, options: { diff: store.get('bl:diffOnline', 'normal') }, seats: [{ cid: ME, name: myName(), bot: false, side: 'def' }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That game has already begun. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 5) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false, side: 'def' }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game = BL.view(d.game, -1); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 5 || d.status !== 'lobby' || d.seats.filter(s => s.side === 'def').length >= 4) return false; d.seats.push({ cid: 'bot-' + d.seats.length + '-' + Math.random().toString(36).slice(2, 5), name: botName(d.seats.map(q => q.name)), bot: true, side: 'def' }); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false;
    const defs = d.seats.filter(s => s.side === 'def'); if (!defs.length || defs.length > 4) return false;
    const hive = d.seats.find(s => s.side === 'hive');
    d.status = 'play';
    d.game = BL.newGame({ diff: (d.options && d.options.diff) || 'normal', players: defs.map(s => ({ name: s.name, side: 'def', bot: s.bot, cid: s.cid })).concat([hive ? { name: hive.name, side: 'hive', bot: false, cid: hive.cid } : { name: 'The Hive', side: 'hive', bot: true }]) });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    const hiveTaken = doc.seats.some(s => s.side === 'hive');
    doc.seats.forEach(s => {
      const hv = s.side === 'hive';
      const r = el('div', 'seat', `<span class="ic">${hv ? '🪲' : s.bot ? '🤖' : '🧑‍✈️'}</span><div class="nm">${esc(s.name)}<small>${hv ? 'THE HIVE' : 'defender'}${s.bot ? ' · bot' : ''}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${!s.bot && (host || s.cid === ME) && (hv || !hiveTaken) ? `<button class="btn small ${hv ? '' : 'hive'}" data-side>${hv ? 'Defend' : 'Be the Hive'}</button>` : ''}${s.bot && host ? '<button class="btn small" data-x aria-label="Remove bot">✕</button>' : ''}`);
      r.style.setProperty('--c', hv ? '#ff4fc8' : '#59e0ff');
      const sd = r.querySelector('[data-side]'); if (sd) sd.onclick = () => S.room.edit(d => { if (d.status !== 'lobby') return false; const q = d.seats.find(x => x.cid === s.cid); if (!q) return false; if (q.side === 'def' && d.seats.some(x => x.side === 'hive')) return false; q.side = q.side === 'hive' ? 'def' : 'hive'; });
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    if (!hiveTaken) box.appendChild(el('div', 'seat', '<span class="ic">🤖</span><div class="nm">The Hive<small>a bot with a secret personality (or tap Be the Hive)</small></div>')).style.setProperty('--c', '#ff4fc8');
    ['startOnline', 'addBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#startOnline').disabled = !doc.seats.some(s => s.side === 'def');
    $('#diffOnline').style.pointerEvents = host ? '' : 'none'; $('#diffOnline').style.opacity = host ? 1 : 0.6;
    if (doc.options && doc.options.diff) { store.set('bl:diffOnline', doc.options.diff); renderDiffOnline(); }
    $('#lobbyNote').textContent = host ? '1 to 4 defenders, one Hive (a bot unless someone takes it). Add bots or wait for friends, then start.' : 'Waiting for the host to start.';
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That game has already begun. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (!S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; onState(); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online: ' + (doc.game.players.find(p => p.cid === ME).side === 'hive' ? 'the Hive' : 'defending'), detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && !!S.doc.paused);
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to the wall.'); scheduleBot(); refresh(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the game waits in the room, under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; leaveGame(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `${st.raids} raid${st.raids === 1 ? '' : 's'} · ${st.cities.filter(Boolean).length} cities standing · turn ${st.turn.n}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; refresh(); scheduleBot(); },
      quit: () => { S.paused = false; leaveGame(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const hiveHuman = st.players.some(p => p.side === 'hive' && !p.bot), nd = BL.defenders(st).length;
    Saves.saveLocal({ v: 1, game: st, setup: S.setup }, { label: hiveHuman ? `The Hive vs ${nd} bot${nd > 1 ? 's' : ''}` : `Defending vs the Hive (${st.opts.diff})`, detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; Saves.closePause();
    S.mode = 'local'; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.paused = false; S.pauseShown = false; clearSel(); S.setup = p.setup || null;
    if (R) R.setState(null);
    S.game = p.game; showGame(); onState(); toast('Welcome back. The wall is just as you left it.');
  }
  function leaveGame() {
    clearTimeout(S.botT); Saves.closePause(); closeOverlay();
    if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); }
    if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.paused = false;
    S.game = null; if (R) R.setState(null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render();
  }

  // ---- the title: a night harbour, the rift glowing out at sea, a mech and a giant bug in silhouette ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now();
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const t = (now - t0) / 1000, hz = h * 0.58;
      const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#02050c'); sky.addColorStop(0.7, '#0b1430'); sky.addColorStop(1, '#2a1650'); c.fillStyle = sky; c.fillRect(0, 0, w, hz);
      for (let i = 0; i < 60; i++) { const x = (i * 97.3) % w, y = (i * 53.7) % (hz * 0.7); c.fillStyle = `rgba(200,220,255,${0.25 + 0.25 * Math.sin(t * 2 + i)})`; c.fillRect(x, y, 1.5, 1.5); }
      const sea = c.createLinearGradient(0, hz, 0, h); sea.addColorStop(0, '#1a0f3a'); sea.addColorStop(0.25, '#071428'); sea.addColorStop(1, '#02060e'); c.fillStyle = sea; c.fillRect(0, hz, w, h - hz);
      // the rift: a glowing eye on the horizon
      const rx = w * 0.5, ry = hz + 6, pulse = 0.75 + 0.25 * Math.sin(t * 1.7);
      let g = c.createRadialGradient(rx, ry, 0, rx, ry, w * 0.45); g.addColorStop(0, `rgba(190,120,255,${0.65 * pulse})`); g.addColorStop(0.2, `rgba(120,60,220,${0.3 * pulse})`); g.addColorStop(1, 'rgba(40,10,80,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = `rgba(160,255,240,${0.8 * pulse})`; c.beginPath(); c.ellipse(rx, ry, w * 0.09, 5, 0, 0, Math.PI * 2); c.fill();
      // searchlights from the wall
      for (const [x0, ph] of [[w * 0.12, 0], [w * 0.88, 2]]) { const a = -Math.PI / 2 + Math.sin(t * 0.4 + ph) * 0.6; c.save(); c.globalCompositeOperation = 'lighter'; const L = h; const gg = c.createLinearGradient(x0, h * 0.8, x0 + Math.cos(a) * L, h * 0.8 + Math.sin(a) * L); gg.addColorStop(0, 'rgba(160,220,255,.22)'); gg.addColorStop(1, 'rgba(160,220,255,0)'); c.fillStyle = gg; c.beginPath(); c.moveTo(x0, h * 0.8); c.lineTo(x0 + Math.cos(a - 0.08) * L, h * 0.8 + Math.sin(a - 0.08) * L); c.lineTo(x0 + Math.cos(a + 0.08) * L, h * 0.8 + Math.sin(a + 0.08) * L); c.fill(); c.restore(); }
      // a giant bug wading out of the rift (left) and a mech (right)
      const bx = w * 0.3 + Math.sin(t * 0.3) * 10, by = hz + h * 0.1, s = Math.min(w, h) / 600;
      c.fillStyle = '#0a0612'; c.beginPath(); c.ellipse(bx, by, 90 * s, 40 * s, -0.1, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(bx + 80 * s, by - 18 * s, 34 * s, 24 * s, 0.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#0a0612'; c.lineWidth = 7 * s; for (let i = 0; i < 4; i++) { const lx = bx - 50 * s + i * 32 * s; c.beginPath(); c.moveTo(lx, by); c.lineTo(lx - 20 * s, by - 40 * s - Math.sin(t * 3 + i) * 6 * s); c.lineTo(lx - 34 * s, by + 40 * s); c.stroke(); }
      for (let i = 0; i < 5; i++) { c.fillStyle = '#0a0612'; c.beginPath(); c.moveTo(bx - 60 * s + i * 26 * s, by - 34 * s); c.lineTo(bx - 52 * s + i * 26 * s, by - 74 * s); c.lineTo(bx - 44 * s + i * 26 * s, by - 34 * s); c.fill(); }
      c.fillStyle = '#ff5ad8'; c.beginPath(); c.arc(bx + 100 * s, by - 22 * s, 4 * s, 0, 7); c.arc(bx + 90 * s, by - 26 * s, 3 * s, 0, 7); c.fill();
      const mx = w * 0.72, my = hz + h * 0.14; c.fillStyle = '#0c0a10';
      c.fillRect(mx - 30 * s, my - 140 * s, 60 * s, 70 * s); c.fillRect(mx - 14 * s, my - 165 * s, 28 * s, 26 * s); c.fillRect(mx - 52 * s, my - 140 * s, 22 * s, 18 * s); c.fillRect(mx + 30 * s, my - 140 * s, 22 * s, 18 * s);
      c.fillRect(mx - 50 * s, my - 122 * s, 16 * s, 60 * s); c.fillRect(mx + 34 * s, my - 122 * s, 16 * s, 60 * s); c.fillRect(mx - 26 * s, my - 70 * s, 20 * s, 80 * s); c.fillRect(mx + 6 * s, my - 70 * s, 20 * s, 80 * s);
      c.fillStyle = '#ff8a2a'; c.fillRect(mx - 30 * s, my - 120 * s, 60 * s, 5 * s); c.fillStyle = '#7ff0ff'; c.fillRect(mx - 10 * s, my - 156 * s, 20 * s, 5 * s);
      // waves
      c.strokeStyle = 'rgba(120,170,255,.18)'; c.lineWidth = 1.5; for (let k = 0; k < 9; k++) { const y = hz + 14 + k * k * 6; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 40 + t * 1.4 + k) * (1 + k * 0.4)); c.stroke(); }
      c.fillStyle = '#0c1220'; c.fillRect(0, h * 0.86, w, h * 0.14); c.fillStyle = '#ffd690'; for (let i = 0; i < 40; i++) { if (Math.sin(i * 7.3 + Math.floor(t / 3)) > 0.4) c.fillRect((i * 37) % w, h * 0.88 + (i % 3) * 8, 3, 3); }
      titleRAF = requestAnimationFrame(fr);
    }
    cancelAnimationFrame(titleRAF); titleRAF = requestAnimationFrame(fr);
  }
  const stopTitle = () => cancelAnimationFrame(titleRAF);
  startTitle();

  // ================= GAME =================
  let R = null;
  function startLocal(setup, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new game?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(setup, true));
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.mode = 'local'; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.paused = false; S.pauseShown = false; S.setup = setup; clearSel();
    S.game = BL.newGame({ players: setup.players, diff: setup.diff }); showGame(); onState(); saveLocal();
  }
  const fastBots = () => !!store.get('bl:fastBots', false);
  const makeBoard = h => (window.BLRender3D && window.BLRender3D.Renderer($('#cv'), h)) || window.BLRender2D.Renderer($('#cv'), h);
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) R = makeBoard({
      // the overlays on the stage (mech chips, the camera rail): the renderer keeps the board out from under them
      safe: () => { const st = $('#stage').getBoundingClientRect(), o = { l: 0, t: 0, r: 0, b: 0 }; for (const e of [$('#mechBox'), $('#viewCtl')]) { if (!e || e.classList.contains('hidden') || !e.offsetWidth || !$('#stage').contains(e)) continue; const r = e.getBoundingClientRect(); if (r.width > r.height * 1.4) { if (r.top + r.height / 2 < st.top + st.height / 2) o.t = Math.max(o.t, r.bottom - st.top + 4); else o.b = Math.max(o.b, st.bottom - r.top + 4); } else if (r.left + r.width / 2 < st.left + st.width / 2) o.l = Math.max(o.l, r.right - st.left + 4); else o.r = Math.max(o.r, st.right - r.left + 4); } return o; },
      headline: (text, color, sub) => banner(text, sub, color),
      // DOM overlays on the stage: the board's name plates keep clear of them
      blocked: () => { const st = $('#stage').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#stage #mechBox .mchip, #viewCtl button, #warn span, #side.open')) { if (!e.offsetWidth) continue; const r = e.getBoundingClientRect(); out.push({ x0: r.left - st.left, x1: r.right - st.left, y0: r.top - st.top, y1: r.bottom - st.top }); } return out; },
      onTap, hover: onHover, inspect: onInspect, canAct: () => canAct(), idle: () => { refresh(); scheduleBot(); maybeOver(); }, sound: k => Snd[k] && Snd[k](), paused: () => pausedNow(), fastBots, isMine: pid => !!S.game && pid != null && mine(pid),
      note: f => flowBeat(f), flow: f => flowBeat(f),
      seq: info => { S.seq = info; if (window.__blSeqLog) window.__blSeqLog.push(Object.assign({ at: performance.now() }, info || { stage: null })); refreshHint(); }, turn: f => turnBanner(f), over: () => maybeOver(),
      flare: f => { banner('⚠ Boss coming', `${f.bosses.map(b => BL.BOSS[b].name).join(' and ')} next Hive turn. ${BL.smallUp(S.game).length} bugs up = +${f.power} power.`, '#ff4fc8'); },
      bossUp: f => { banner(BL.BOSS[f.bug].name, BL.BOSS[f.bug].power + (f.power ? ` +${f.power} power.` : ''), '#ff4fc8'); },
      evolved: f => banner('The Hive evolves', BL.EVO[f.evo].name + ': ' + BL.EVO[f.evo].text, '#ff4fc8'),
      lost: () => { if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); location.href = location.pathname + '?resume=1'; } else if (S.room) location.href = location.pathname + '?room=' + S.room.code + '&join=1'; else location.reload(); }
    });
    else R.resize();
    $('#viewCtl').classList.toggle('hidden', !R.is3D);
    layout();
  }
  // the column layout (dock at the right) for wide screens and phones on their side; the mech strip goes with the dock
  function layout() {
    const w = innerWidth, h = innerHeight, side = (w / h >= 1.2 && w >= 900) || (h <= 500 && w > h);
    const g = $('#game'), mb = $('#mechBox'), was = g.classList.contains('side');
    g.classList.toggle('side', side);
    if (side && mb.parentNode !== $('#dock')) $('#dock').insertBefore(mb, $('#dock').firstChild);
    if (!side && mb.parentNode !== $('#stage')) $('#stage').insertBefore(mb, $('#warn'));
    if (R && was !== side) R.resize();
  }
  addEventListener('resize', () => { if (!$('#game').classList.contains('hidden')) layout(); });
  // the harbour radio: a drawer over the board, and a one-line ticker in the top strip
  const radio = open => { const sd = $('#side'), on = open == null ? !sd.classList.contains('open') : open; sd.classList.toggle('open', on); $('#radioBtn').setAttribute('aria-pressed', on); if (on) { const lg = $('#log'); lg.scrollTop = lg.scrollHeight; } };
  $('#radioBtn').onclick = () => radio(); $('#radioX').onclick = () => radio(false); $('#ticker').onclick = () => radio(true);
  // intent markers on the board (on by default) and the follow-the-action camera
  let showIntents = store.get('bl:intents', true);
  const syncIntentBtn = () => $('#intentBtn').setAttribute('aria-pressed', showIntents);
  syncIntentBtn();
  $('#intentBtn').onclick = () => { showIntents = !showIntents; store.set('bl:intents', showIntents); syncIntentBtn(); pushIntents(); toast(showIntents ? 'Showing what each bug does next turn.' : 'Intent markers off.'); };
  function pushIntents() { if (R && R.setIntents) R.setIntents(showIntents ? intents() : null); }
  // the hottest spot right now: a boss, then a wall or city about to be hit, then a mech about to be hurt
  function hotSpot() {
    const st = S.game, I = intents(); if (!st) return null;
    const b = BL.bossesUp(st)[0]; if (b) return { mon: b.id };
    if (I) { for (const m of st.mons) { const it = I.mons[m.id]; if (it && it.mark && (it.mark.kind === 'city' || it.mark.kind === 'wall')) return { mon: m.id }; } for (const m of st.mons) { const it = I.mons[m.id]; if (it && it.harm) return { mon: m.id }; } }
    const t = BL.threatAt(st); let best = 0; for (let k = 1; k < 6; k++) if (t[k] > t[best]) best = k; return t[best] > 0 ? { sector: best } : null;
  }
  $('#followBtn').onclick = () => { if (!R || !R.follow) return; const on = !R.follow(); const f = R.follow(on, hotSpot()); $('#followBtn').setAttribute('aria-pressed', !!f); };
  function showTitle() { clearTimeout(S.botT); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); }
  $('#zoomIn').onclick = () => R.zoom(1.3); $('#zoomOut').onclick = () => R.zoom(1 / 1.3);
  $('#rotL').onclick = () => R.rotate && R.rotate(-Math.PI / 4); $('#rotR').onclick = () => R.rotate && R.rotate(Math.PI / 4);
  $('#tiltBtn').onclick = () => { if (R.tilt) R.tilt(); };
  $('#homeBtn').onclick = () => { if (R.follow) R.follow(false); $('#followBtn').setAttribute('aria-pressed', false); R.overview && R.overview(); };
  $('#menuBtn').onclick = () => menu();

  const mine = pid => { const p = S.game.players[pid]; if (!p) return false; return S.mode === 'local' ? !p.bot : !Watch.on && p.cid === ME; };
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  function viewerPid() {
    const st = S.game; if (!st) return null;
    if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; }
    const a = BL.actor(st); if (a >= 0 && !st.players[a].bot) return a;
    if (S.viewer != null && !st.players[S.viewer].bot) return S.viewer;
    return st.players.find(p => !p.bot).id;
  }
  const actorPid = () => S.game ? BL.actor(S.game) : -1;
  const myTurn = () => { const a = actorPid(); return a >= 0 && mine(a); };
  const canAct = () => !!S.game && S.game.phase === 'play' && myTurn() && !S.acting && R && !R.busy() && !pausedNow();
  const legalNow = () => { const a = actorPid(); return a >= 0 ? BL.legal(S.game, a) : []; };

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    const a = BL.actor(st); if (a < 0 || !st.players[a].bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); const act = Bots.botAction(st, a); if (act) commit(a, act, true); }, (S.mode === 'local' ? 260 : 480) * (window.BL_TEST_SPEED || 1));
  }
  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game; if (!st) return;
    if (pausedNow()) { if (!isBot) toast('The game is paused.'); return; }
    const err = BL.check(st, pid, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (!isBot) Snd.click();
    if (S.mode === 'local') { S.game = BL.apply(st, pid, act); saveLocal(); return onState(); }
    S.acting = !isBot; const v = st.v, gid = st.gid;
    try {
      const ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || d.game.v !== v || BL.check(d.game, pid, act)) return false; d.game = BL.apply(d.game, pid, act); });
      if (!ok && !isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }
  function onState() {
    const st = S.game;
    S.viewer = viewerPid();
    const tk = st.gid + ':' + st.v;
    if (S.lastTurnKey && S.lastTurnKey.split(':')[0] === st.gid) { /* keep a selection only while it's still legal */ }
    S.lastTurnKey = tk;
    trackAway(st);
    pruneSel();
    R.setState(BL.view(st, S.viewer), S.viewer, uiFor());
    refresh(); scheduleBot(); maybeOver();
    if (st.phase === 'over') { if (S.mode === 'local') Saves.clearLocal(); }
  }
  function clearSel() { S.sel = null; S.selMech = null; S.missiles = null; S.raidCard = null; S.discardMode = false; S.retal = false; S.pendingTarget = null; }
  function pruneSel() {
    const st = S.game; if (!st) return;
    const a = actorPid(); if (a < 0 || !mine(a)) { clearSel(); return; }
    const L = BL.legal(st, a);
    if (S.sel && S.sel.kind === 'card' && !L.some(x => (x.t === 'play' || x.t === 'shot') && sameCard(x.card, S.sel.card))) S.sel = null;
    if (S.sel && S.sel.kind === 'hcard' && !L.some(x => (x.t === 'spawn' || x.t === 'event') && sameH(x.card, S.sel.card))) S.sel = null;
    if (S.sel && S.sel.kind === 'mech' && !L.some(x => x.t === 'pilot' && x.mech === S.sel.id)) S.sel = null;
    if (S.raidCard != null && !(st.hands[a] || []).includes(S.raidCard)) S.raidCard = null;
    if (st.turn.step !== 'raid') { S.raidCard = null; S.raidPart = null; }
    if (st.turn.step !== 'act') S.discardMode = false;
  }
  const sameCard = (a, b) => { const c = BL.DCARDS[a], d = BL.DCARDS[b]; return !!c && !!d && c.k === d.k && (c.ring || 0) === (d.ring || 0) && c.col === d.col; };
  const sameH = (a, b) => { const st = S.game, c = st.hc[a], d = st.hc[b]; return !!c && !!d && c.k === d.k && c.bug === d.bug && c.ev === d.ev; };

  // ---------- what the board highlights ----------
  function selOpts() {
    const L = legalNow(); if (!S.sel) return [];
    if (S.sel.kind === 'card') return L.filter(x => x.t === 'play' && sameCard(x.card, S.sel.card) && (S.selMech == null || x.mech == null || x.mech === S.selMech));
    if (S.sel.kind === 'hcard') return L.filter(x => (x.t === 'spawn' || x.t === 'event') && sameH(x.card, S.sel.card));
    if (S.sel.kind === 'mech') return L.filter(x => x.t === 'pilot' && x.mech === S.sel.id);
    return [];
  }
  function uiFor() {
    const st = S.game, ui = {}; if (!canAct() && !myTurn()) return ui;
    const L = legalNow(), step = st.turn.step;
    if (step === 'raid') { ui.parts = [...new Set(L.filter(x => x.t === 'shot').map(x => x.part))]; ui.selPart = S.raidPart; return ui; }
    if (L.some(x => x.t === 'boss') || S.retal) { ui.sectors = [0, 1, 2, 3, 4, 5]; return ui; }
    const O = selOpts();
    if (S.sel && S.sel.kind === 'mech') {
      ui.selMech = S.sel.id;
      if (S.missiles) ui.mons = [...new Set(O.filter(x => x.kind === 'missiles').flatMap(x => x.mons))];
      else { ui.spaces = O.filter(x => x.kind === 'move').map(x => x.to); ui.mons = O.filter(x => x.kind === 'brawl').map(x => x.mon); }
      return ui;
    }
    if (S.sel && S.sel.kind === 'card') {
      const needMech = O.some(x => x.mech != null), mechs = [...new Set(O.map(x => x.mech).filter(x => x != null))];
      if (needMech && S.selMech == null && mechs.length > 1 && !O.some(x => x.mon != null || x.to)) { ui.mechs = mechs; return ui; }
      if (needMech && S.selMech == null && mechs.length > 1) ui.mechs = mechs;
      if (S.selMech != null) ui.selMech = S.selMech;
      ui.mons = [...new Set(O.filter(x => x.mon != null).map(x => x.mon))];
      ui.spaces = O.filter(x => x.to).map(x => x.to);
      const secs = [...new Set(O.filter(x => x.sector != null).map(x => x.sector))];
      if (secs.length) ui.walls = secs;
      if (O.length && O.every(x => x.mech != null && x.mon == null && !x.to && x.sector == null)) ui.mechs = mechs;
      return ui;
    }
    if (S.sel && S.sel.kind === 'hcard') {
      ui.sectors = [...new Set(O.filter(x => x.t === 'spawn' || (x.t === 'event' && x.sector != null && BL.EVENTS[st.hc[x.card].ev].sector)).map(x => x.sector))];
      ui.mons = [...new Set(O.filter(x => x.mon != null).map(x => x.mon))];
      const w = O.filter(x => x.t === 'event' && x.sector != null && BL.EVENTS[st.hc[x.card].ev].wall).map(x => x.sector); if (w.length) { ui.walls = w; ui.sectors = []; }
      return ui;
    }
    if (st.turn.side === 'def' && step === 'act') ui.mechs = [...new Set(L.filter(x => x.t === 'pilot').map(x => x.mech))];
    return ui;
  }
  const pushUI = () => { if (R && S.game) R.setState(BL.view(S.game, S.viewer), S.viewer, uiFor()); };

  // ---------- taps on the board ----------
  // a tap that doesn't act on anything shows what was tapped (a wall is a space near its marker)
  const info = h => { if (!h) return; const q = h.kind === 'space' && h.wall != null ? { kind: 'wall', id: h.wall } : h; if (['mon', 'mech', 'city', 'wall'].includes(q.kind)) showCard(q, h.sx, h.sy, true); };
  function onTap(h) {
    const had = cardKey; hideCard();
    const st = S.game; if (!st || !h) return;
    if (!canAct()) { if (!had || !had.startsWith(h.kind + ':' + h.id + ':')) info(h); return; }
    const L = legalNow(), step = st.turn.step, a = actorPid();
    if (step === 'raid') { if (h.kind === 'part' && L.some(x => x.part === h.id)) { S.raidPart = h.id; if (S.raidCard != null && !L.some(x => x.part === h.id && x.card === S.raidCard)) S.raidCard = null; pushUI(); refresh(); } return; }
    const sec = h.kind === 'space' ? h.s : h.kind === 'city' ? h.id : h.kind === 'mon' ? (st.mons.find(m => m.id === h.id) || {}).s : h.kind === 'mech' && st.mechs[h.id] && !st.mechs[h.id].diving ? st.mechs[h.id].s : null;
    // the Hive: a boss comes up, a retaliation, or a selected card
    const bossO = L.filter(x => x.t === 'boss'); if (bossO.length) { if (sec != null) commit(a, { t: 'boss', sector: sec }); return; }
    if (S.retal) { if (sec != null) { S.retal = false; commit(a, { t: 'retaliate', sector: sec }); } return; }
    if (S.sel && S.sel.kind === 'hcard') {
      const O = selOpts();
      if (h.kind === 'mon') { const x = O.find(y => y.mon === h.id); if (x) { commit(a, x); clearSel(); return; } }
      if (sec != null) { const ring = h.kind === 'space' ? h.r : 0; const x = O.find(y => y.sector === sec && (y.ring || 0) === ring) || O.find(y => y.sector === sec); if (x) { commit(a, x); clearSel(); return; } }
      return info(h);
    }
    // a defender: missiles, a mech, or a card
    if (S.sel && S.sel.kind === 'mech' && S.missiles) {
      if (h.kind === 'mon') { const i = S.missiles.indexOf(h.id); if (i >= 0) S.missiles.splice(i, 1); else if (S.missiles.length < 2 && selOpts().some(x => x.kind === 'missiles' && x.mons.includes(h.id))) S.missiles.push(h.id); pushUI(); refresh(); }
      return;
    }
    if (S.sel && S.sel.kind === 'mech') {
      const O = selOpts();
      if (h.kind === 'mon') { const x = O.find(y => y.kind === 'brawl' && y.mon === h.id); if (x) { commit(a, x); clearSel(); return; } }
      if (h.kind === 'mech' && h.id !== S.sel.id) { S.sel = { kind: 'mech', id: h.id }; pushUI(); refresh(); return; }
      if (h.kind === 'space' || h.kind === 'mon') { const q = h.kind === 'space' ? h : st.mons.find(m => m.id === h.id); const x = O.find(y => y.kind === 'move' && y.to.s === q.s && y.to.r === q.r); if (x) { commit(a, x); clearSel(); return; } }
      clearSel(); pushUI(); refresh(); return;
    }
    if (S.sel && S.sel.kind === 'card') {
      const O = selOpts();
      if (h.kind === 'mech' && O.some(x => x.mech === h.id)) {
        S.selMech = h.id; const O2 = selOpts();
        if (O2.length === 1 && O2[0].mon == null && !O2[0].to && O2[0].sector == null) { commit(a, O2[0]); clearSel(); return; }
        pushUI(); refresh(); return;
      }
      let cand = [];
      if (h.kind === 'mon') cand = O.filter(x => x.mon === h.id);
      if (!cand.length && (h.kind === 'space' || h.kind === 'mon')) { const q = h.kind === 'space' ? h : st.mons.find(m => m.id === h.id); cand = O.filter(x => x.to && x.to.s === q.s && x.to.r === q.r); if (!cand.length && h.kind === 'space') { const ms = st.mons.filter(m => m.s === h.s && m.r === h.r && O.some(x => x.mon === m.id)); if (ms.length === 1) cand = O.filter(x => x.mon === ms[0].id); } }
      if (!cand.length && sec != null) cand = O.filter(x => x.sector === sec && x.mon == null);
      const mechs = [...new Set(cand.map(x => x.mech).filter(x => x != null))];
      if (cand.length === 1) { commit(a, cand[0]); clearSel(); return; }
      if (cand.length > 1 && mechs.length > 1) { S.pendingTarget = cand; refresh(); return; }
      if (cand.length > 1) { commit(a, cand[0]); clearSel(); return; }
      return info(h);
    }
    if (h.kind === 'mech' && L.some(x => x.t === 'pilot' && x.mech === h.id)) { S.sel = { kind: 'mech', id: h.id }; S.missiles = null; pushUI(); refresh(); return; }
    if (!had || !had.startsWith(h.kind + ':' + h.id + ':')) info(h); // a second tap on the same piece closes its card
  }

  // ---------- what every bug will do next (Into the Breach style intents) ----------
  // The engine's own Hive move, run on a copy of what the defenders can see. The bugs' moves at the start of a Hive turn
  // never depend on a hidden card (the Hive's hand, its deck and its secret raid defence are blanked out of the copy),
  // so this is exactly what happens when the Hive turn starts, unless the defenders change it first (kill, freeze, block,
  // rebuild) or a Hive card moves a bug later in that turn. Recomputed after every move.
  let intentCache = { key: null, val: null };
  function intents() {
    const st = S.game; if (!st) return null;
    const key = st.gid + ':' + st.v + ':' + JSON.stringify([st.mons, st.mechs, st.walls, st.fort, st.cities, st.hive.evo, st.raid ? 1 : 0]); if (intentCache.key === key) return intentCache.val;
    let val = null; try { val = computeIntents(st); } catch (e) { val = null; }
    intentCache = { key, val }; return val;
  }
  const mechNm = id => BL.MECHS[id].name;
  const bugNm = m => m.boss ? BL.BOSS[m.kind].short : BL.BUG[m.kind].name;
  const placeNm = (s, r) => `${BL.COLS[BL.colOf(s)]} ${BL.RING[r]}`;
  // the moves themselves are worked out in help.js (shared with the 💡 advice line and the tests)
  function computeIntents(st) { return Help.intents(BL.view(st, BL.defenders(st)[0].id)); }
  const curNm = id => { const st = S.game, m = st && st.mons.find(x => x.id === id); return m ? bugNm(m) : ''; };
  // what can reach a bug right now (the defenders' cards and mechs), in plain words
  function reachText(st, m) {
    const col = BL.COLS[BL.colOf(m.s)];
    if (m.boss && BL.escorted(st, m)) return 'Shielded by its escorts: cards can\'t target it. A mech in its space can still brawl or grapple it.';
    if (m.r === 0) return 'In the Deep: no hit card reaches it (only Orbital Lance). A mech can wade in and brawl it.';
    const hn = ['', 'Depth Charge', 'Railgun', 'Shore Battery'][m.r];
    return m.r === 4 ? `On the Coast: any ${col} hit card or ${col} Strike Wing hits it.` : `Hit it with a ${col} ${hn} or a ${col} Strike Wing (or a mech).`;
  }
  const BUG_ABIL = {
    crawler: 'The basic swarm: walks a ring a turn.',
    dart: 'Flyer: moves 2 rings a turn, flies over walls without breaking them (straight at the city), and mechs can\'t block it.',
    spitter: 'Shooter: spits acid at a mech 1 space away instead of moving; from the Shelf it spits its sector\'s wall down.',
    blister: 'Bomber: explodes on any mech within 1 space (2 damage to every mech there); at a wall it blows the wall and itself up; killed by a brawl it bursts on the brawler for 1.',
    tumbler: 'Rolls 2 rings a turn. Curled up, the first card hit each turn only flips it open; mechs and Grapple crack it.',
    razor: 'A spiked brute.',
    shell: 'Armoured beetle: hits back when a mech brawls it and survives.'
  };
  const BUG_TYPE = { crawler: 'small bug · swarm', dart: 'small bug · flyer', spitter: 'small bug · shooter', blister: 'small bug · bomber', tumbler: 'small bug · roller', razor: 'small bug · brute', shell: 'small bug · armoured' };

  // ---------- the info card (hover a piece with the mouse; tap or long-press on touch) ----------
  function cardFor(h) {
    const st = S.game; if (!st || !h) return '';
    const I = intents();
    const intentBox = (lines, calm) => lines && lines.length ? `<div class="intent${calm ? ' calm' : ''}"><b>Next Hive turn:</b> ${lines.map(esc).join('. ')}.</div>` : '';
    if (h.kind === 'mon') {
      const m = st.mons.find(x => x.id === h.id); if (!m) return '';
      const d = BL.def(m), it = I && I.mons[m.id], n = h.n || 1;
      const where = `${placeNm(m.s, m.r)} · ${BL.CITY[m.s]} sector`;
      if (m.boss) {
        const B = BL.BOSS[m.kind], pw = m.power ? `<div style="color:#ffb27a"><b>+${m.power} power</b> (from the swarm when it rose): +${m.power} health${m.power >= 2 ? ', +1 claw' : ''}${m.power >= 3 ? ', plated: hit cards deal at most 1' : ''}.</div>` : '';
        const esc2 = st.mons.filter(o => !o.boss && o.s === m.s && o.r === m.r).length;
        return `<h4>${esc(B.name)}</h4><div class="kind">Boss${B.fly ? ' · flyer' : ''}</div><div class="row2"><span>Health <b>${m.hp}/${m.max}</b></span><span>Claw <b>${m.claw}</b></span>${m.frozen ? '<span>❄ frozen</span>' : ''}</div><div class="mut">${where}${esc2 ? ` · ${esc2} escort${esc2 > 1 ? 's' : ''} with it` : ''}</div>${pw}<div style="margin-top:4px">${esc(B.power)}</div><div class="mut" style="margin-top:4px">${esc(reachText(st, m))}</div>${intentBox(it && it.lines, it && !it.harm)}`;
      }
      const title = n > 1 ? `${d.name} swarm ×${n}` : d.name;
      const hp = n > 1 ? `<span><b>${n}</b> bugs here, ${m.max} health each</span>` : `<span>Health <b>${m.hp}/${m.max}</b></span>`;
      const st2 = [m.frozen ? '❄ frozen (skips its next move)' : '', m.kind === 'tumbler' && m.curled ? '🛡 curled: cards can\'t hurt it until one flips it open' : m.kind === 'tumbler' ? 'flipped open: cards hurt it now' : ''].filter(Boolean);
      return `<h4>${esc(title)}</h4><div class="kind">${BUG_TYPE[m.kind] || 'small bug'}</div><div class="row2">${hp}<span>Claw <b>${m.claw}</b></span></div><div class="mut">${where}</div>${st2.length ? `<div style="margin-top:3px;color:#bfe8ff">${st2.join('<br>')}</div>` : ''}<div style="margin-top:4px">${esc(BUG_ABIL[m.kind])}</div><div class="mut" style="margin-top:4px">${esc(reachText(st, m))}</div>${intentBox(it && it.lines, it && !it.harm)}`;
    }
    if (h.kind === 'mech') {
      const mc = st.mechs[h.id], D = BL.MECHS[h.id], nx = BL.XP_AT[mc.level], used = st.used && st.used['m' + mc.id];
      const state = mc.diving ? 'diving in the cavern' : mc.down ? 'disabled: back at 2 armour (dock crews, Dock Repair)' : st.turn.side === 'def' && st.turn.step === 'act' ? (used ? 'order used this turn' : 'ready for an order') : '';
      const can = [`step ${BL.stepOf(mc)} space${BL.stepOf(mc) > 1 ? 's' : ''}`, `brawl for ${BL.punch(mc)}${mc.gear.includes('cable') ? ' (reach 1)' : ''}`].concat(mc.gear.includes('pods') ? ['fire missiles (2 bugs within 2)'] : []).concat(BL.canDive(st, mc) ? ['<b>dive into the rift</b>'] : []);
      const thr = I && I.mechs[mc.id], dv = st.breach > 0 && !mc.down && !mc.diving && S.viewer != null && st.players[S.viewer].side === 'def' ? Help.diveChecklist(BL.view(st, S.viewer), S.viewer, mc.id) : null;
      const dvHtml = dv ? `<div class="chk"><b>Dive:</b> ${dv.items.filter(i => i.key !== 'turn').map(i => `<span class="${i.ok ? 'ok' : 'no'}">${esc(i.text)}</span>`).join('')}</div>` : '';
      return `<h4 style="color:${D.color}">${D.name} ${'★'.repeat(mc.level)}</h4><div class="kind">Mech · level ${mc.level}</div>${(() => { const ms = Help.mechStatus(BL.view(st, S.viewer != null ? S.viewer : 0), mc.id, I); return `<div class="stl ${ms.level}">${esc(ms.text)}</div>`; })()}<div class="row2"><span>Armour <b>${mc.armor}/${BL.maxArmor(mc)}</b></span><span>XP <b>${mc.xp}${nx ? '/' + nx : ''}</b></span></div><div class="mut">${mc.diving ? 'Below, in the hive cavern' : `${placeNm(mc.s, mc.r)} · ${BL.CITY[mc.s]} sector`}${state ? ' · ' + state : ''}</div><div style="margin-top:4px">${esc(D.blurb)}</div>${mc.down || mc.diving ? '' : `<div class="mut" style="margin-top:3px">Its order: ${can.join(', ')}. Standing in a bug's space blocks it.</div>`}${dvHtml}${mc.gear.length ? `<div style="margin-top:4px">${mc.gear.map(g => `${GEAR_ICO[g]} <b>${BL.GEAR[g].name}</b>: ${esc(BL.GEAR[g].text)}`).join('<br>')}</div>` : ''}${thr && thr.length ? `<div class="intent"><b>Next Hive turn:</b> ${thr.map(x => esc(x.text)).join('. ')}.</div>` : mc.down || mc.diving ? '' : '<div class="intent calm">No bug can hurt it next Hive turn.</div>'}`;
    }
    if (h.kind === 'city' || h.kind === 'wall') {
      const s = h.id, wall = h.kind === 'wall';
      const sea = st.mons.filter(m => m.s === s && m.r <= 3).sort((a, b) => b.r - a.r), coast = st.mons.filter(m => m.r === 4);
      const thr = I && (wall ? I.walls[s] : I.cities[s]);
      const next = thr && thr.length ? `<div class="intent"><b>Next Hive turn:</b> ${thr.map(x => esc(x.text)).join('. ')}.</div>` : `<div class="intent calm">Nothing hits ${wall ? 'this wall' : BL.CITY[s]} next Hive turn.</div>`;
      const coming = sea.length ? `<div class="mut" style="margin-top:4px">In this sector: ${sea.slice(0, 5).map(m => `${esc(bugNm(m))} (${BL.RING[m.r]})`).join(', ')}${sea.length > 5 ? ` and ${sea.length - 5} more` : ''}.</div>` : '<div class="mut" style="margin-top:4px">No bugs in this sector right now.</div>';
      const ss = Help.sectorStatus(st, s, I);
      if (wall) return `<h4>${BL.CITY[s]} sea wall</h4><div class="kind">Sea wall · ${BL.COLS[BL.colOf(s)]} sector</div><div class="stl ${ss.wall.level}">${esc(ss.wall.text)}</div><div>${st.walls[s] ? (st.fort[s] ? '<b>Up and foamed</b>: the next hit is absorbed' : '<b>Standing</b>: a bug that reaches it knocks it down') : '<b style="color:#ff8a7a">Down</b>: bugs walk through to the city (Seawall Crew or Tow Wall rebuilds it)'}</div>${coming}${next}`;
      const ch = st.cities[s];
      return `<h4>${BL.CITY[s]}</h4><div class="kind">City · ${BL.COLS[BL.colOf(s)]} sector</div><div class="stl ${ss.city.level}">${esc(ss.city.text)}</div><div>${ch >= 2 ? '<b>Standing</b>: falls on its second hit' : ch === 1 ? '<b style="color:#ffc07a">Hit once</b>: half its lights are out; one more hit and it falls' : '<b style="color:#ff8a7a">Fallen</b>'} · wall ${st.walls[s] ? (st.fort[s] ? 'foamed' : 'up') : '<b style="color:#ff8a7a">down</b>'}</div>${coast.length ? `<div class="mut" style="margin-top:4px">On the coast: ${coast.map(m => `${esc(bugNm(m))} at ${BL.CITY[m.s]}`).join(', ')}.</div>` : ''}${ch ? '<div class="mut">A mech at its dock repairs 1 a turn.</div>' : ''}${coming}${next}`;
    }
    return '';
  }
  let cardSticky = false, cardKey = null;
  function showCard(h, sx, sy, sticky) {
    const c = $('#card'), html = cardFor(h); if (!html) { c.classList.add('hidden'); cardKey = null; return; }
    const key = h.kind + ':' + h.id + ':' + (h.n || 1);
    if (!sticky && cardSticky && cardKey === key) return; // a tapped card stays until a tap elsewhere
    c.innerHTML = html; c.classList.remove('hidden'); cardSticky = !!sticky; cardKey = key; c.dataset.k = key;
    const stg = $('#stage').getBoundingClientRect(), w = c.offsetWidth, hh = c.offsetHeight;
    let x = sx + 18, y = sy + 14; if (x + w > stg.width - 8) x = sx - w - 18; if (x < 8) x = Math.min(8, stg.width - w - 8); if (y + hh > stg.height - 8) y = Math.max(8, stg.height - hh - 8);
    // keep clear of the piece itself on small screens: put the card in the half of the stage away from the tap
    if (stg.width < 560) { x = Math.max(6, (stg.width - w) / 2); y = sy > stg.height / 2 ? Math.max(6, sy - hh - 40) : Math.min(stg.height - hh - 6, sy + 40); }
    c.style.left = x + 'px'; c.style.top = y + 'px';
    clearTimeout(S.cardT);
  }
  function hideCard() { $('#card').classList.add('hidden'); cardSticky = false; cardKey = null; }
  function onHover(h, sx, sy) { if (!h || h.kind === 'part' || (h.kind === 'space' && h.wall == null)) { if (!cardSticky) hideCard(); return; } showCard(h.kind === 'space' ? { kind: 'wall', id: h.wall } : h, sx, sy, false); }
  // touch: a long press shows a piece's card without acting on it
  function onInspect(h, sx, sy) { if (!h) return; if (h.kind === 'space' && h.wall != null) h = Object.assign({}, h, { kind: 'wall', id: h.wall }); if (['mon', 'mech', 'city', 'wall'].includes(h.kind)) showCard(h, sx, sy, true); else hideCard(); }

  // ---------- the HUD ----------
  function refresh() {
    const st = S.game; if (!st) return;
    const H = st.hive, Mo = st.mother;
    $('#tide').textContent = 'CAT ' + H.cat; $('#tideLbl').textContent = 'Bosses down ' + st.stats.bossKills;
    $('#cityRow').innerHTML = st.cities.map((h, s) => `<i class="h${Math.min(2, h)}" style="--c:${SECT_HEX[BL.colOf(s)]}" title="${BL.CITY[s]}"></i>`).join('');
    const tot = 3 * (BL.MOTHER.plates + BL.MOTHER.claw) + BL.MOTHER.heart + BL.MOTHER.core;
    const left = Mo.phase === 1 ? Mo.wp.reduce((a, w) => a + w.plates + w.hp, 0) + BL.MOTHER.heart + BL.MOTHER.core : Mo.phase === 2 ? Mo.heart + BL.MOTHER.core : Mo.phase === 3 ? Mo.core : 0;
    $('#motherBar').style.width = (100 * left / tot) + '%';
    $('#motherHp').textContent = ['', 'Phase 1: claws', 'Phase 2: heart', 'Phase 3: core', 'Dead'][Mo.phase];
    const vw = S.viewer != null ? st.players[S.viewer] : null;
    $('#hiveInfo').textContent = `hand ${H.hand.length} · deck ${H.deck.length}`;
    // whose turn
    const who = $('#whoBar'); who.innerHTML = ''; const a = actorPid();
    for (const p of st.players) { const c = el('div', 'chip' + (p.side === 'hive' ? ' hiveC' : '') + (p.id === a || (st.turn.pid === p.id && st.phase === 'play') ? ' turn' : ''), `${p.side === 'hive' ? '🪲' : p.bot ? '🤖' : '🧑‍✈️'}<span>${esc(p.name)}${mine(p.id) ? ' (you)' : ''}</span>`); who.appendChild(c); }
    // mech chips
    const mb = $('#mechBox'); mb.innerHTML = '';
    for (const mc of st.mechs) {
      const D = BL.MECHS[mc.id], mx = BL.maxArmor(mc), used = st.used && st.used['m' + mc.id], xp = shownXp(mc), lv = BL.XP_AT.filter(x => xp >= x).length, nx = BL.XP_AT[lv], x0 = lv ? BL.XP_AT[lv - 1] : 0;
      const stt = mc.diving ? 'DIVING' : mc.down ? 'DOWN' : st.turn.side === 'def' && st.turn.step === 'act' ? (used ? 'USED' : 'READY') : '';
      const b = el('button', 'mchip' + (mc.down ? ' down' : '') + (S.sel && S.sel.kind === 'mech' && S.sel.id === mc.id ? ' sel' : ''), `<b>${D.name.toUpperCase()} ${'★'.repeat(mc.level)}</b><div class="ab"><div class="bar ${mc.armor / mx < 0.35 ? 'low' : ''}"><i style="width:${100 * mc.armor / mx}%"></i></div><small>${mc.armor}/${mx}</small></div><div class="xpb" title="XP ${xp}${nx ? '/' + nx : ''}"><i style="width:${nx ? Math.round(100 * (xp - x0) / (nx - x0)) : 100}%"></i></div><div class="gear">${stt ? `<span class="st ${stt === 'READY' ? 'rdy' : ''}">${stt}</span> ` : ''}${mc.gear.map(g => GEAR_ICO[g]).join('') || `<span class="xp">XP ${xp}${nx ? '/' + nx : ''}</span>`}</div>`);
      b.setAttribute('aria-label', `${D.name}: armour ${mc.armor} of ${mx}, XP ${xp}${nx ? ' of ' + nx : ''}${stt ? ', ' + stt.toLowerCase() : ''}`);
      b.style.setProperty('--c', D.color);
      b.onclick = () => { if (canAct() && st.turn.side === 'def' && st.turn.step === 'act' && !S.sel && legalNow().some(x => x.t === 'pilot' && x.mech === mc.id)) { S.sel = { kind: 'mech', id: mc.id }; pushUI(); refresh(); if (!mc.diving) R.focusMech && R.focusMech(mc.id); } else if (canAct() && S.sel && S.sel.kind === 'card') onTap({ kind: 'mech', id: mc.id }); else { const r = b.getBoundingClientRect(), sr = $('#stage').getBoundingClientRect(); showCard({ kind: 'mech', id: mc.id }, r.right - sr.left, r.top - sr.top, true); } };
      mb.appendChild(b);
    }
    // warnings
    const wn = $('#warn'); wn.innerHTML = '';
    if (H.incoming.length) { const c = st.hc[H.incoming[0].id]; const n = BL.smallUp(st).length; wn.appendChild(el('span', '', `⚠ ${c.k === 'twin' ? 'Twin bosses' : 'Boss'} coming: ${n} bugs up = +${BL.bossPower(st)} power`)); }
    for (const b of BL.bossesUp(st)) wn.appendChild(el('span', '', `👹 ${esc(BL.BOSS[b.kind].short)} ${b.hp}/${b.max}${b.power ? ' +' + b.power : ''}`));
    if (st.breach > 0 && !st.raid) wn.appendChild(el('span', 'ok', `🌀 Rift open: ${st.breach} dive${st.breach > 1 ? 's' : ''} ready`));
    if (H.ret > 0 && vw && vw.side === 'hive') wn.appendChild(el('span', '', `🔥 Retaliation ×${H.ret}`));
    if (st.sonar) wn.appendChild(el('span', 'ok', '📡 Sonar Lock: next hit kills'));
    if (H.evo.length) wn.appendChild(el('span', 'evo', '🧬 ' + H.evo.map(e => BL.EVO[e].name).join(', ')));
    $('#stage').classList.toggle('cavern', !!(R && R.cavern && R.cavern()));
    // the log
    const lg = $('#log'); lg.innerHTML = st.log.slice(-60).map(l => ({ t: l.t, c: l.big ? 'big' : '', at: l.at })).concat((S.flowLog || []).map(l => ({ t: l.t, c: 'flow', at: l.at }))).sort((x, y) => x.at - y.at).slice(-90).map(l => `<div class="${l.c}">${esc(l.t)}</div>`).join(''); lg.scrollTop = lg.scrollHeight;
    const last = st.log[st.log.length - 1], tk = $('#ticker'); tk.textContent = last ? '📻 ' + last.t : ''; tk.classList.toggle('big', !!(last && last.big)); tk.title = last ? last.t : '';
    pushIntents();
    if (!$('#card').classList.contains('hidden') && cardKey) { const [k, id, n] = cardKey.split(':'); const c = $('#card'); const html = cardFor({ kind: k, id: +id, n: +n }); if (html) c.innerHTML = html; else hideCard(); }
    renderDock();
  }
  function refreshHint() { if (!S.game) return; renderDock(); }
  function seqText() {
    const i = S.seq; if (!i) return null; const st = S.game;
    if (i.stage === 'pick') { const p = st.players[i.pid]; const who = p ? esc(p.name) : 'The Hive'; return i.hcard != null ? `<span class="hv">${who} plays <b>${esc(i.text)}</b>…</span>` : `${who} picks <b>${esc(i.text)}</b>…`; }
    if (i.stage === 'aim') return 'The path is marked…';
    if (i.stage === 'advance') return i.why === 'turn' ? '<span class="hv">The bugs move…</span>' : '<span class="hv">The tide surges…</span>';
    if (i.stage === 'hit') return i.what === 'wall' ? '<span class="hv">A wall is breached!</span>' : '<span class="hv">A city is hit!</span>';
    if (i.stage === 'dive') return 'The diver plunges into the rift…';
    if (i.stage === 'rdef') return `<span class="hv">Nhal-Varu answers with <b>${esc(BL.DEFENCES[i.def].name)}</b>.</span>`;
    if (i.stage === 'breach') return 'A boss is down: the rift lies open. A mech in the Deep or Trench can dive.';
    return null;
  }
  function btn(t, cls, fn, title) { const b = el('button', 'btn ' + (cls || ''), t); b.onclick = fn; if (title) b.title = title; return b; }
  function renderDock() { renderDock0(); renderAway(); renderCoach(); maybeTour(); tourHi(); }
  function renderDock0() {
    const st = S.game, hint = $('#hint'), panel = $('#panel'); if (!st) return; panel.innerHTML = '';
    const dock = $('#dock'); const vw = S.viewer != null ? st.players[S.viewer] : null; dock.classList.toggle('hiveDock', !!(vw && vw.side === 'hive'));
    if (st.phase === 'over') { hint.innerHTML = st.winner === 'def' ? '<b>The rift is sealed.</b>' : '<b>The coast has fallen.</b>'; return; }
    const a = actorPid(), p = st.players[a], busy = R && R.busy();
    if (busy && (!myTurn() || S.seq)) {
      hint.innerHTML = seqText() || (p && !mine(a) ? `${esc(p.name)} is moving…` : 'Watching…');
      const sk = btn('Skip ▸▸', 'small', () => R.skip(true), 'Skip the rest (or tap the board to skip one step)'); sk.id = 'seqSkip';
      const row = el('div', 'acts'); row.appendChild(sk); panel.appendChild(row);
      return;
    }
    if (!myTurn()) {
      hint.innerHTML = p ? (p.side === 'hive' ? `<span class="hv">The Hive${p.bot ? '' : ' (' + esc(p.name) + ')'} is moving…</span>` : `<b>${esc(p.name)}</b>${p.bot ? '' : ' (another player)'} is taking a turn…`) : '';
      if (st.turn.step === 'offer' && st.offer && mine(st.offer.from)) hint.innerHTML = `Waiting for ${esc(st.players[st.offer.to].name)} to answer your trade…`;
      return;
    }
    const step = st.turn.step;
    if (step === 'offer') return offerPanel(hint, panel);
    if (st.turn.side === 'def') {
      if (step === 'level') return levelPanel(hint, panel);
      if (step === 'raid') return raidPanel(hint, panel);
      if (step === 'raidGo') return greedPanel(hint, panel);
      return defPanel(hint, panel);
    }
    if (step === 'evolve') return evolvePanel(hint, panel);
    if (step === 'raidHive') return defencePanel(hint, panel);
    return hivePanel(hint, panel);
  }
  function cardEl(id, opts) {
    const c = BL.DCARDS[id], col = c.col != null ? SECT_HEX[c.col] : c.mech ? '#c86414' : '#2f6c8c';
    const ico = c.k === 'hit' ? CARD_ICO.hit[c.ring] : CARD_ICO[c.k];
    const tag = c.k === 'hit' ? BL.RING[c.ring].toUpperCase() : c.mech ? 'MECH' : c.k === 'wing' ? 'ANY RING' : 'SPECIAL';
    const b = el('button', 'card' + (opts && opts.dead ? ' dead' : ''), `<div class="band"><span>${tag}</span><span>${c.col != null ? BL.COLS[c.col][0] : ''}</span></div><div class="ico">${ico}</div><div class="nm">${esc(c.name.replace(/^(Red|Green|Blue) /, ''))}</div><div class="tx">${esc(BL.cardText(id))}</div>`);
    b.style.setProperty('--cc', col); b.setAttribute('aria-label', c.name + ': ' + BL.cardText(id));
    return b;
  }
  function defPanel(hint, panel) {
    const st = S.game, a = actorPid(), L = legalNow(), hand = st.hands[a] || [];
    const playable = new Set(L.filter(x => x.t === 'play').map(x => x.card));
    const isPlayable = id => [...playable].some(q => sameCard(q, id));
    // hint
    const O = selOpts();
    if (S.discardMode) hint.innerHTML = 'Tap a card to <b>discard</b> it and draw a new one.';
    else if (S.pendingTarget) hint.innerHTML = 'Which mech does it?';
    else if (S.sel && S.sel.kind === 'card') {
      const c = BL.DCARDS[S.sel.card], mechs = [...new Set(O.map(x => x.mech).filter(x => x != null))];
      if (O.length === 1 && O[0].mon == null && !O[0].to && O[0].sector == null && O[0].col == null && O[0].mech == null) hint.innerHTML = `<b>${esc(c.name)}</b>: ${esc(BL.cardText(S.sel.card))}`;
      else if (c.mech && S.selMech == null && mechs.length > 1) hint.innerHTML = `<b>${esc(c.name)}</b>: pick a mech (tap it on the board or a mech card), then its target.`;
      else if (O.some(x => x.col != null)) hint.innerHTML = `<b>${esc(c.name)}</b>: pick a colour.`;
      else hint.innerHTML = `<b>${esc(c.name)}</b>: tap a ${O.some(x => x.mon != null) ? 'glowing bug' : O.some(x => x.to) ? 'lit space' : 'wall marker'}.`;
    } else if (S.sel && S.sel.kind === 'mech') {
      const D = BL.MECHS[S.sel.id];
      hint.innerHTML = S.missiles ? `<b>${D.name}</b>: tap up to 2 bugs, then Fire.` : `<b>${D.name}</b>: tap a lit space to move${O.some(x => x.kind === 'brawl') ? ', or a glowing bug to brawl it' : ''}.`;
    } else hint.innerHTML = `<b>Your turn.</b> Play cards, then give each mech an order (tap a mech). ${st.breach > 0 ? 'A mech in the Deep or Trench can <b>dive</b>.' : ''}`;
    // hand
    const row = el('div', 'hand');
    for (const id of hand) {
      const b = cardEl(id, { dead: !isPlayable(id) && !S.discardMode }); if (!isPlayable(id) && !S.discardMode) { const c = Help.cardChecklist(BL.view(st, a), a, id); if (c.first) b.title = c.first; }
      b.setAttribute('aria-pressed', !!(S.sel && S.sel.kind === 'card' && S.sel.card === id));
      b.onclick = () => {
        if (!canAct()) return;
        if (S.discardMode) { S.discardMode = false; commit(a, { t: 'discard', card: id }); return; }
        if (S.sel && S.sel.kind === 'card' && S.sel.card === id) { clearSel(); pushUI(); refresh(); return; }
        if (!isPlayable(id)) { toastChk(`${BL.DCARDS[id].name}: nothing to use it on yet`, Help.cardChecklist(BL.view(st, a), a, id)); return; }
        clearSel(); S.sel = { kind: 'card', card: id };
        const O2 = selOpts(); const mechs = [...new Set(O2.map(x => x.mech).filter(x => x != null))]; if (mechs.length === 1) S.selMech = mechs[0];
        pushUI(); refresh();
      };
      row.appendChild(b);
    }
    if (!hand.length) row.appendChild(el('div', 'note', 'No cards in hand.'));
    panel.appendChild(row);
    // context buttons
    const acts = el('div', 'acts');
    if (S.pendingTarget) { for (const m of [...new Set(S.pendingTarget.map(x => x.mech))]) acts.appendChild(btn(BL.MECHS[m].name, 'small', () => { const x = S.pendingTarget.find(y => y.mech === m); S.pendingTarget = null; commit(a, x); clearSel(); })); acts.appendChild(btn('Cancel', 'small', () => { S.pendingTarget = null; refresh(); })); panel.appendChild(acts); return; }
    if (S.sel && S.sel.kind === 'card') {
      if (O.length === 1 && O[0].mon == null && !O[0].to && O[0].sector == null && O[0].col == null && O[0].mech == null) acts.appendChild(btn('Play ' + BL.DCARDS[S.sel.card].name, 'go', () => { commit(a, O[0]); clearSel(); }));
      if (O.some(x => x.col != null)) for (const x of O) acts.appendChild(btn(BL.COLS[x.col], 'small', () => { commit(a, x); clearSel(); })).style.boxShadow = `inset 0 0 0 2px ${SECT_HEX[x.col]}`;
      const mechs = [...new Set(O.map(x => x.mech).filter(x => x != null))];
      if (mechs.length > 1 && S.selMech == null) for (const m of mechs) acts.appendChild(btn(BL.MECHS[m].name, 'small', () => { S.selMech = m; const O2 = selOpts(); if (O2.length === 1 && O2[0].mon == null && !O2[0].to && O2[0].sector == null) { commit(a, O2[0]); clearSel(); return; } pushUI(); refresh(); }));
      acts.appendChild(btn('Cancel', 'small', () => { clearSel(); pushUI(); refresh(); }));
    } else if (S.sel && S.sel.kind === 'mech') {
      const id = S.sel.id;
      const dive = O.find(x => x.kind === 'dive'); let dchk = null;
      if (!dive) { dchk = Help.diveChecklist(BL.view(st, a), a, id); const db = btn('🌀 Dive', 'haz', () => toastChk(`${BL.MECHS[id].name} can't dive yet`, dchk)); db.setAttribute('aria-disabled', 'true'); db.title = dchk.first || ''; acts.appendChild(db); }
      if (dive) acts.appendChild(btn('🌀 Dive into the rift!', 'haz', () => confirmSheet('Dive into the rift?', `${BL.MECHS[id].name} leaves the surface for a raid on the Hive Mother. Each round it strikes (add a card if you like), she answers, and the way out closes. Come back up before it's trapped.`, 'Dive!', () => { commit(a, dive); clearSel(); })));
      if (O.some(x => x.kind === 'missiles')) { if (S.missiles) { acts.appendChild(btn(`🚀 Fire (${S.missiles.length})`, 'go', () => { const x = O.find(y => y.kind === 'missiles' && y.mons.length === S.missiles.length && y.mons.every(q => S.missiles.includes(q))); if (x) { commit(a, x); clearSel(); } else toast('Pick 1 or 2 bugs in range.'); })); } else acts.appendChild(btn('🚀 Missiles', 'small', () => { S.missiles = []; pushUI(); refresh(); })); }
      acts.appendChild(btn('Done', 'small', () => { clearSel(); pushUI(); refresh(); }));
      panel.appendChild(acts);
      if (dchk && st.breach > 0) panel.appendChild(chkEl(dchk, 'Dive: '));
      return;
    } else {
      const disc = !st.used.discard && hand.length;
      const db = acts.appendChild(btn('Discard & draw', 'small', () => { if (!disc) { toast(st.used.discard ? 'Discard & draw: once a turn, and you have used it.' : 'No cards in hand to discard.'); return; } S.discardMode = !S.discardMode; refresh(); })); if (!disc) db.setAttribute('aria-disabled', 'true');
      if (BL.defenders(st).length > 1) { const tb = acts.appendChild(btn('Trade', 'small', () => { if (st.used.trade) { toast('Trade: once a turn, and you have used it.'); return; } tradeSheet(); })); if (st.used.trade) tb.setAttribute('aria-disabled', 'true'); }
      acts.appendChild(el('span', 'grow'));
      const ready = st.mechs.filter(mc => BL.working(mc) && !st.used['m' + mc.id]).length;
      acts.appendChild(btn(ready ? `End turn (${ready} mech${ready > 1 ? 's' : ''} idle)` : 'End turn', 'go', () => { clearSel(); commit(a, { t: 'end' }); }));
    }
    panel.appendChild(acts);
  }
  function levelPanel(hint, panel) {
    const st = S.game, L = st.pendingLevel[0], a = actorPid(), mc = st.mechs[L.mech], D = BL.MECHS[L.mech];
    hint.innerHTML = `<b>${D.name} reaches level ${L.level}!</b> Pick its new gear.`;
    const ch = el('div', 'choice');
    for (const g of L.offer) { const b = el('button', '', `${GEAR_ICO[g]} ${esc(BL.GEAR[g].name)}<small>${esc(BL.GEAR[g].text)}</small>`); b.onclick = () => commit(a, { t: 'gear', mech: mc.id, gear: g }); ch.appendChild(b); }
    panel.appendChild(ch);
  }
  function raidPanel(hint, panel) {
    const st = S.game, a = actorPid(), L = legalNow(), R0 = st.raid, mc = st.mechs[R0.mech], D = BL.MECHS[mc.id];
    const parts = [...new Set(L.filter(x => x.t === 'shot').map(x => x.part))];
    if (!S.raidPart || !parts.includes(S.raidPart)) S.raidPart = parts[0];
    const partName = p => p === 'guard' ? `Brood guards (${st.mother.guards})` : p === 'heart' ? `Brood heart (${st.mother.heart})` : p === 'core' ? `Core (${st.mother.core})` : `${BL.COLS[+p[2]]} claw (${st.mother.wp[+p[2]].plates ? '▣ ' : ''}${st.mother.wp[+p[2]].hp})`;
    hint.innerHTML = `<b>Raid round ${R0.round}/${BL.RAID_MAX}</b> · ${D.name} armour ${mc.armor}/${BL.maxArmor(mc)} · way out ${'▮'.repeat(Math.max(0, 4 - R0.way))}${'▯'.repeat(Math.min(4, R0.way))}${R0.way >= 4 ? ' <b style="color:#ff8a7a">closing!</b>' : ''}<br>She has chosen her defence in secret. Pick a target, add a card if you like, and strike.`;
    const ch = el('div', 'choice hive');
    for (const p of parts) { const b = el('button', '', esc(partName(p)) + `<small>${p.startsWith('wp') ? 'plates first, then health' : p === 'guard' ? 'kill them to reach the heart' : 'strike home'}</small>`); b.setAttribute('aria-pressed', S.raidPart === p); if (p.startsWith('wp')) b.style.boxShadow = `inset 0 0 0 ${S.raidPart === p ? 3 : 1}px ${SECT_HEX[+p[2]]}`; b.onclick = () => { S.raidPart = p; S.raidCard = null; pushUI(); refresh(); }; ch.appendChild(b); }
    panel.appendChild(ch);
    const okCards = L.filter(x => x.t === 'shot' && x.part === S.raidPart && x.card != null).map(x => x.card);
    const hand = (st.hands[a] || []).filter(id => okCards.some(q => sameCard(q, id)));
    if (hand.length) {
      panel.appendChild(el('div', 'note', 'Add a card to the shot (optional):'));
      const row = el('div', 'hand');
      for (const id of hand) { const b = cardEl(id); b.setAttribute('aria-pressed', S.raidCard === id); b.onclick = () => { S.raidCard = S.raidCard === id ? null : id; refresh(); }; row.appendChild(b); }
      panel.appendChild(row);
    }
    const acts = el('div', 'acts');
    const strike = BL.punch(mc) + 1;
    acts.appendChild(btn(S.raidCard != null ? `⚔️ Strike + ${BL.DCARDS[S.raidCard].name}` : `⚔️ Strike (${strike})`, 'haz', () => { const act = { t: 'shot', part: S.raidPart }; if (S.raidCard != null) act.card = S.raidCard; S.raidCard = null; commit(a, act); }));
    acts.appendChild(el('span', 'grow'));
    acts.appendChild(btn('⬆ Shoot back up now', 'small', () => commit(a, { t: 'rise' })));
    panel.appendChild(acts);
  }
  function greedPanel(hint, panel) {
    const st = S.game, a = actorPid(), R0 = st.raid, mc = st.mechs[R0.mech], fury = st.mother.phase >= 3 ? 1 : 0;
    const exitDmg = R0.way + 1 >= 4 ? (R0.way + 1 - 3) * 2 : 0;
    hint.innerHTML = `<b>Greed or go?</b> ${BL.MECHS[mc.id].name} has ${mc.armor} armour. The way out is at ${R0.way}: coming up at 4 or more costs 2 armour a point over 3. Her claw hits for ${2 + fury}.`;
    const g = Help.greedOptions(BL.view(st, a)), ch = el('div', 'choice');
    const stay = el('button', '', `⚔️ One more shot${exitDmg ? ` (way out → ${R0.way + 1})` : ''}<small>${esc(g.stayText)}</small>`); stay.onclick = () => commit(a, { t: 'stay' });
    const go = el('button', 'alt', `⬆ Shoot back up<small>${esc(g.goText)}</small>`); go.onclick = () => commit(a, { t: 'rise' });
    ch.appendChild(stay); ch.appendChild(go); panel.appendChild(ch);
  }
  function offerPanel(hint, panel) {
    const st = S.game, O = st.offer, a = actorPid();
    hint.innerHTML = `<b>${esc(st.players[O.from].name)}</b> offers <b>${esc(BL.DCARDS[O.give].name)}</b> for your <b>${esc(BL.DCARDS[O.take].name)}</b>.`;
    const row = el('div', 'hand'); row.appendChild(cardEl(O.give)); row.appendChild(el('div', 'note', '⇄')); row.appendChild(cardEl(O.take)); panel.appendChild(row);
    const acts = el('div', 'acts'); acts.appendChild(btn('Trade', 'go', () => commit(a, { t: 'reply', yes: true }))); acts.appendChild(btn('No thanks', '', () => commit(a, { t: 'reply', yes: false }))); panel.appendChild(acts);
  }
  function tradeSheet() {
    const st = S.game, a = actorPid(); let give = null, take = null, to = null;
    const o = overlay('<div class="sheet"><h2>Trade one card</h2><p>Swap one of yours for one of a teammate\'s. Bots always say yes.</p><div id="trBody"></div><div class="ends"><button class="btn" data-close>Cancel</button><button class="btn go" id="trGo" disabled>Propose</button></div></div>');
    const body = o.querySelector('#trBody');
    const render = () => {
      body.innerHTML = '';
      for (const q of BL.defenders(st)) {
        if (q.id === a) continue;
        body.appendChild(el('h3', '', esc(q.name) + (q.bot ? ' (bot)' : '')));
        const row = el('div', 'hand'); for (const id of st.hands[q.id]) { const b = cardEl(id); b.setAttribute('aria-pressed', take === id); b.onclick = () => { take = id; to = q.id; render(); }; row.appendChild(b); } body.appendChild(row);
      }
      body.appendChild(el('h3', '', 'You give'));
      const row = el('div', 'hand'); for (const id of st.hands[a]) { const b = cardEl(id); b.setAttribute('aria-pressed', give === id); b.onclick = () => { give = id; render(); }; row.appendChild(b); } body.appendChild(row);
      o.querySelector('#trGo').disabled = give == null || take == null;
    };
    render();
    o.querySelector('#trGo').onclick = () => { closeOverlay(o); commit(a, { t: 'trade', to, give, take }); };
  }
  // ---- the Hive's dock ----
  function hcardEl(id) {
    const st = S.game, c = st.hc[id]; let ico, nm, tx, pips = '';
    if (c.k === 'bug') { const B = BL.BUG[c.bug]; ico = BUG_ICO[c.bug]; nm = B.name; pips = '♥'.repeat(B.hp); tx = { crawler: 'Basic swarm.', dart: 'Flies over walls.', spitter: 'Shoots walls and mechs.', blister: 'Explodes on mechs and walls.', tumbler: 'Rolls 2. Curls up.', razor: 'A brute.', shell: 'Armoured. Hits back.' }[c.bug]; }
    else { const E = BL.EVENTS[c.ev]; ico = EV_ICO[c.ev]; nm = E.name; tx = E.text; }
    const b = el('button', 'card hc', `<div class="band"><span>${c.k === 'bug' ? 'BUG' : 'EVENT'}</span></div><div class="pips">${pips}</div><div class="ico">${ico}</div><div class="nm">${esc(nm)}</div><div class="tx">${esc(tx)}</div>`);
    b.style.setProperty('--cc', c.k === 'bug' ? '#8a2a78' : '#5a2aa0');
    return b;
  }
  function hivePanel(hint, panel) {
    const st = S.game, a = actorPid(), L = legalNow(), H = st.hive, q = BL.quota(st) + H.extra;
    const bossO = L.filter(x => x.t === 'boss');
    if (bossO.length) { const c = st.hc[H.incoming[0].id]; hint.innerHTML = `<span class="hv"><b>${c.k === 'twin' ? 'Twin Brood: ' + BL.BOSS[c.boss].name + ' and ' + BL.BOSS[c.boss2].name : BL.BOSS[c.boss].name}</b> rises! Tap a sector for it to come up in (${BL.smallUp(st).length} bugs up = +${BL.bossPower(st)} power).</span>`; return; }
    if (S.retal) hint.innerHTML = '<span class="hv"><b>Retaliation:</b> tap a sector: three crawlers erupt in its Deep.</span>';
    else if (S.sel && S.sel.kind === 'hcard') { const c = st.hc[S.sel.card]; hint.innerHTML = `<span class="hv"><b>${esc(c.k === 'bug' ? BL.BUG[c.bug].name : BL.EVENTS[c.ev].name)}</b>: ${c.k === 'bug' ? 'tap a sector (it comes up in the Deep; at most 2 a sector)' : BL.EVENTS[c.ev].mon ? 'tap a bug' : BL.EVENTS[c.ev].wall ? 'tap a wall' : BL.EVENTS[c.ev].sector ? 'tap a sector' : 'play it'}.</span>`; }
    else hint.innerHTML = H.played >= q || !H.hand.length ? `<span class="hv"><b>Quota played.</b> End the Hive's turn${H.ret ? ', or retaliate first' : ''}.${H.incoming.length ? ' Your boss rises next turn.' : ''}</span>` : `<span class="hv"><b>The Hive's turn.</b> Play ${q - H.played} more card${q - H.played === 1 ? '' : 's'} (${H.played}/${q}): tap one, then a sector.${H.incoming.length ? ' Your boss rises next turn.' : ''}</span>`;
    const playable = new Set(L.filter(x => x.t === 'spawn' || x.t === 'event').map(x => x.card));
    const row = el('div', 'hand');
    for (const id of H.hand) {
      const ok = [...playable].some(z => sameH(z, id)); const b = hcardEl(id); if (!ok) b.classList.add('dead');
      b.setAttribute('aria-pressed', !!(S.sel && S.sel.kind === 'hcard' && S.sel.card === id));
      b.onclick = () => { if (!canAct() || !ok) return; if (S.sel && S.sel.card === id) { clearSel(); pushUI(); refresh(); return; } clearSel(); S.sel = { kind: 'hcard', card: id }; const O = selOpts(); if (O.length === 1 && O[0].t === 'event' && O[0].mon == null && O[0].sector == null) { /* no target: a Play button appears */ } pushUI(); refresh(); };
      row.appendChild(b);
    }
    panel.appendChild(row);
    const acts = el('div', 'acts');
    const O = selOpts(); if (S.sel && O.length === 1 && O[0].t === 'event' && O[0].mon == null && O[0].sector == null) acts.appendChild(btn('Play ' + BL.EVENTS[st.hc[S.sel.card].ev].name, 'hive', () => { commit(a, O[0]); clearSel(); }));
    if (S.sel || S.retal) acts.appendChild(btn('Cancel', 'small', () => { clearSel(); pushUI(); refresh(); }));
    if (L.some(x => x.t === 'retaliate') && !S.retal) acts.appendChild(btn(`🔥 Retaliate (${H.ret})`, 'small hive', () => { clearSel(); S.retal = true; pushUI(); refresh(); }));
    acts.appendChild(el('span', 'grow'));
    const end = btn('End the Hive turn', 'hive', () => { clearSel(); commit(a, { t: 'hiveEnd' }); }); end.disabled = !L.some(x => x.t === 'hiveEnd'); acts.appendChild(end);
    panel.appendChild(acts);
  }
  function evolvePanel(hint, panel) {
    const st = S.game, a = actorPid();
    hint.innerHTML = '<span class="hv"><b>The Hive evolves.</b> Pick one.</span>';
    const ch = el('div', 'choice hive'); for (const e of st.hive.offer) { const b = el('button', '', `🧬 ${esc(BL.EVO[e].name)}<small>${esc(BL.EVO[e].text)}</small>`); b.onclick = () => commit(a, { t: 'evolve', evo: e }); ch.appendChild(b); } panel.appendChild(ch);
  }
  function defencePanel(hint, panel) {
    const st = S.game, a = actorPid(), R0 = st.raid, mc = st.mechs[R0.mech], fury = st.mother.phase >= 3;
    hint.innerHTML = `<span class="hv"><b>${BL.MECHS[mc.id].name} is in your cavern!</b> Round ${R0.round}, its armour ${mc.armor}, way out ${R0.way}. Choose how Nhal-Varu answers its next shot (it can't see your choice).${fury ? ' She is furious: every defence +1.' : ''}</span>`;
    const ch = el('div', 'choice hive'); for (const d of Object.keys(BL.DEFENCES)) { const b = el('button', '', `${DEF_ICO[d]} ${BL.DEFENCES[d].name}<small>${esc(BL.DEFENCES[d].text)}</small>`); b.onclick = () => commit(a, { t: 'defend', d }); ch.appendChild(b); } panel.appendChild(ch);
  }


  // ---------- the game explains itself (help.js does the thinking; these put it on screen) ----------
  // a checklist as a row of ✓ / ✗ items
  function chkEl(c, lead) { return el('div', 'chk', (lead ? `<b>${esc(lead)}</b>` : '') + c.items.map(i => `<span class="${i.ok ? 'ok' : 'no'}">${esc(i.text)}</span>`).join('')); }
  // a blocked action explains itself: the ✗ items in a toast
  function toastChk(title, c) { toast(title + '\n' + c.items.filter(i => !i.ok).map(i => i.text).join('\n'), 'chkT'); Snd.bad && Snd.bad(); }
  // a mech chip's XP holds still until its XP beat plays, then ticks
  function shownXp(mc) { S.hudXp = S.hudXp || {}; if (!(R && R.busy()) || S.hudXp[mc.id] == null) S.hudXp[mc.id] = mc.xp; return Math.min(S.hudXp[mc.id], mc.xp); }
  // every gain, as its beat plays: words over the piece (the renderer), a toast with the numbers, the counter, the radio
  function flowBeat(f) {
    const st = S.game; if (!st) return; let text = null;
    if (f.kind === 'xp') {
      S.hudXp = S.hudXp || {}; S.hudXp[f.mech] = f.xp;
      const lv = BL.XP_AT.filter(x => f.xp >= x).length, nx = BL.XP_AT[lv];
      text = `+${f.n} XP for ${BL.MECHS[f.mech].name} (${f.xp}${nx ? ` of ${nx} to level ${lv + 1}` : ', top level'})`;
    } else if (f.kind === 'repair' && f.n > 0) {
      const mc = st.mechs[f.mech], vm = R && R._debug && R._debug.vis && R._debug.vis() ? R._debug.vis().mechs[f.mech] : mc, at = mc.r === 4 && st.cities[mc.s];
      text = `+${f.n} armour for ${BL.MECHS[f.mech].name}${f.how === 'card' ? ' (Dock Repair)' : at ? ` at the ${BL.CITY[mc.s]} dock` : ' (repair drones)'} (${Math.min(vm.armor, BL.maxArmor(mc))}/${BL.maxArmor(mc)})`;
    } else if (f.kind === 'breach') text = `🌀 The rift is open: ${f.n} dive${f.n > 1 ? 's' : ''} ready. A mech in the Deep or Trench can dive.`;
    else if (f.kind === 'draw' && S.viewer === f.pid && mine(f.pid)) text = `+${f.n} card${f.n > 1 ? 's' : ''} drawn`;
    if (!text) return;
    S.flowLog = S.flowLog || []; S.flowLog.push({ t: text, at: st.v, kind: f.kind, mech: f.mech }); if (S.flowLog.length > 80) S.flowLog.shift();
    toast(text, 'flow');
    if (f.mech != null && f.kind !== 'draw') { refresh(); const c = $('#mechBox').children[f.mech]; if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
  }
  // the others' turns, gathered for "While you were away" at the start of yours
  function trackAway(st) {
    if (S.awayGid !== st.gid) { S.awayGid = st.gid; S.awaySeq = st.fx.seq; S.awayBuf = []; S.away = null; S.flowLog = []; S.hudXp = {}; return; }
    const vp = S.viewer; if (vp == null) return;
    const v = BL.view(st, vp), fresh = v.fxq.filter(f => f.seq > S.awaySeq); S.awaySeq = st.fx.seq;
    for (const f of fresh) {
      if (f.kind === 'turn' && f.side === 'def' && mine(f.pid)) { const lines = Help.away(S.awayBuf, v, f.pid); S.away = lines.length ? { lines, pid: f.pid } : null; S.awayClosed = false; S.awayBuf = []; }
      else if (f.kind === 'endTurn' && mine(f.pid)) { S.away = null; S.awayBuf = []; }
      else S.awayBuf.push(f);
    }
    if (S.awayBuf.length > 400) S.awayBuf.splice(0, S.awayBuf.length - 400);
  }
  function renderAway() {
    const box = $('#away'), st = S.game;
    if (!st || st.phase !== 'play' || !S.away || S.awayClosed || actorPid() !== S.away.pid || !myTurn() || (R && R.busy())) { box.classList.add('hidden'); return; }
    const L = S.away.lines, show = L.slice(0, 4);
    box.innerHTML = `<h5>While you were away <button aria-label="Close the summary">✕</button></h5>${show.map(l => `<p>${esc(l)}</p>`).join('')}${L.length > show.length ? `<p class="more">and ${L.length - show.length} more in the 📻 radio</p>` : ''}`;
    box.querySelector('button').onclick = () => { S.awayClosed = true; renderAway(); };
    box.classList.remove('hidden');
  }
  // the 💡 line: the most useful next move, from what this seat can see
  const coachOn = () => !Watch.on && store.get('bl:coach', true) !== false;
  let adviceCache = { key: null, val: [] };
  function adviceNow() {
    const st = S.game, p = S.viewer; if (!st || p == null) return [];
    const key = st.gid + ':' + st.v + ':' + p + ':' + JSON.stringify([st.mons, st.mechs, st.hands, st.walls, st.fort, st.cities, st.breach, st.used, st.turn, st.hive.incoming, st.raid, st.mother]); if (adviceCache.key !== key) { let val = []; try { val = Help.advice(BL.view(st, p), p); } catch (e) { val = []; } adviceCache = { key, val }; }
    return adviceCache.val;
  }
  function renderCoach() {
    const box = $('#coachLine'), st = S.game;
    if (!coachOn() || !st || st.phase !== 'play' || !myTurn() || (R && R.busy())) { box.classList.add('hidden'); return; }
    const a = adviceNow()[0]; if (!a) { box.classList.add('hidden'); return; }
    box.innerHTML = `<button class="go2">💡 <span>${esc(a.text)}</span></button><button class="x" aria-label="Turn the advice line off" title="Turn the advice line off">✕</button>`;
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => adviceGo(a);
    box.querySelector('.x').onclick = () => { store.set('bl:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
  }
  // tap the 💡 line: the camera goes there and the piece's card opens (or the mech is picked for its order)
  function adviceGo(a) {
    const st = S.game; if (!st) return;
    const sr = $('#stage').getBoundingClientRect(), at = h => showCard(h, sr.width * 0.5, sr.height * 0.22, true);
    if (a.mon != null) { const m = st.mons.find(x => x.id === a.mon); if (m && R.focusSpace) R.focusSpace(m.s, m.r); if (m) at({ kind: 'mon', id: m.id }); }
    else if (a.mech != null) {
      if (R.focusMech) R.focusMech(a.mech);
      if (canAct() && st.turn.step === 'act' && !S.sel && legalNow().some(x => x.t === 'pilot' && x.mech === a.mech)) { S.sel = { kind: 'mech', id: a.mech }; pushUI(); refresh(); } else at({ kind: 'mech', id: a.mech });
    } else if (a.sector != null) { if (R.focusSpace) R.focusSpace(a.sector, 3); at({ kind: 'wall', id: a.sector }); }
    else if (a.part && st.turn.step === 'raid') { S.raidPart = a.part; S.raidCard = a.card != null ? a.card : null; pushUI(); refresh(); }
    else if (a.k === 'discard' && canAct()) { S.discardMode = true; refresh(); }
    else if (R.overview) R.overview();
  }
  // ---------- the guided first game: coach cards on the real board ----------
  // It starts by itself in the player's first game (bl:tour). Under browser automation it stays off unless a test asks
  // for it (sets bl:tour to ""), so the older tests play on as before.
  const tourDone = () => store.get('bl:tour', navigator.webdriver ? 'done' : '') === 'done';
  function maybeTour() {
    const st = S.game; if (!st || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || tourDone()) return;
    if (!myTurn() || st.turn.side !== 'def' || st.turn.step !== 'act' || (R && R.busy())) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && myTurn()) startTour(); }, 1200 * (window.BL_TEST_SPEED || 1));
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; hideCard(); S.tour = { i: 0 }; renderTour(); }
  function endTour() { S.tour = null; store.set('bl:tour', 'done'); const box = $('#coach'); box.classList.add('hidden'); box.innerHTML = ''; tourHi(); }
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach');
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    // "Try it now" moves on by itself when you play a card or give an order while it shows
    t.armSeq = step.wait && S.game ? S.game.fx.seq : null; t.shown = null;
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) { endTour(); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; renderTour(); } };
    tourHi();
  }
  // the step's target glows (the dock re-renders often, so this runs after every render); the card keeps off it
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = Help.TOUR[t.i], st = S.game;
    if (step.wait === 'act' && st && t.armSeq != null && st.fxq.some(f => f.seq > t.armSeq && ['card', 'order', 'mmove'].includes(f.kind) && (f.pid != null ? mine(f.pid) : myTurn()))) { t.i++; return renderTour(); }
    const box = $('#coach'), e = step.target ? [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0) || [...document.querySelectorAll(step.target.split(' .card')[0])].find(x => x.offsetWidth > 0) : null;
    if (e) e.classList.add('coachHi');
    // place the card at the top of the board, or at the bottom when that would cover the target
    box.style.top = ''; box.style.bottom = '';
    if (e) {
      const ov = () => { const a = box.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; };
      if (ov()) { const vc = $('#viewCtl'), sr = $('#stage').getBoundingClientRect(), r = vc && vc.offsetWidth ? vc.getBoundingClientRect() : null; box.style.top = 'auto'; box.style.bottom = (r && r.width > r.height ? sr.bottom - r.top + 6 : 8) + 'px'; if (ov()) { box.style.bottom = ''; box.style.top = Math.max(8, e.getBoundingClientRect().bottom - sr.top + 8) + 'px'; } }
      if (t.shown !== t.i) { t.shown = t.i; const dock = $('#dock'); if (dock.contains(e)) try { e.scrollIntoView({ block: 'nearest' }); } catch (err) { /* old browsers */ } }
    }
  }

  // ---------- banners, sheets, toasts ----------
  function banner(text, sub, color) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.borderColor = color || 'var(--cyan)'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function turnBanner(f) {
    const st = S.game; if (!st) return; const p = st.players[f.pid]; if (!p) return;
    if (mine(f.pid)) { if (p.side === 'hive') banner('The Hive stirs', 'Choose what crawls out, and where.', '#ff4fc8'); else banner(BL.defenders(st).filter(q => !q.bot).length > 1 && S.mode === 'local' ? `${p.name}'s turn` : 'Your turn', 'Cards, then mech orders.', '#59e0ff'); Snd.turn(); }
  }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3400); }
  function menu() {
    const on = S.mode === 'online', live = S.game && S.game.phase !== 'over';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: <b>${fastBots() ? 'on' : 'off'}</b> <small>${fastBots() ? 'others move quickly' : 'see each pick, target and move'}</small></button><button id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: <b>${coachOn() ? 'on' : 'off'}</b> <small>a hint under the board about what to do next</small></button>${live ? `<button id="mTour">▶ Guided tour <small>${Help.TOUR.length} short steps on the real board</small></button>` : ''}${live ? `<button id="mPause">⏸ Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button>` : ''}<button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mCoach').onclick = () => { store.set('bl:coach', !coachOn()); closeOverlay(o); renderDock(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    if (live) o.querySelector('#mTour').onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mFast').onclick = () => { store.set('bl:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on.' : 'Fast bots off: you\'ll see each pick, target and move.'); };
    if (live) { o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); }; o.querySelector('#mLeave').onclick = () => { closeOverlay(o); toast(on ? 'Rejoin from Continue on the start screen.' : 'Saved. Pick it up from Continue.'); leaveGame(); }; }
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this game for good?' : 'End this game?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) Saves.forgetRoom(S.room.code); else Saves.clearLocal(); S.game = null; leaveGame(); }); };
  }
  function maybeOver() {
    const st = S.game; if (!st || st.phase !== 'over' || S.overShown) return;
    if (R && R.busy()) return;
    S.overShown = true; setTimeout(gameOver, 500 * (window.BL_TEST_SPEED || 1));
  }
  function gameOver() {
    const st = S.game; if (!st) return; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const defWon = st.winner === 'def', vwp = S.viewer != null ? st.players[S.viewer] : null, iWon = vwp && ((vwp.side === 'def') === defWon);
    const H = st.players.find(p => p.side === 'hive');
    const who = [];
    if (H.bot && BL.HIVE_PERSONAS[H.persona]) who.push(`<li><b style="color:#ff9ad6">The Hive</b> was <b>${BL.HIVE_PERSONAS[H.persona].name}</b>: ${esc(BL.HIVE_PERSONAS[H.persona].blurb)}</li>`);
    const db = BL.defenders(st).filter(p => p.bot && BL.DEF_PERSONAS[p.persona]);
    const whoDef = db.map(p => `<li><b style="color:#9ff0ff">${esc(p.name)}</b> was <b>${BL.DEF_PERSONAS[p.persona].name}</b>: ${esc(BL.DEF_PERSONAS[p.persona].blurb)}</li>`);
    const youHive = vwp && vwp.side === 'hive';
    const mechRows = st.mechs.map(mc => `<tr><td style="color:${BL.MECHS[mc.id].color};font-weight:800">${BL.MECHS[mc.id].name} ${'★'.repeat(mc.level)}</td><td>${mc.kills} kills · ${mc.raids} raids</td><td>${mc.gear.map(g => GEAR_ICO[g] + ' ' + BL.GEAR[g].name).join(', ') || '-'}</td></tr>`).join('');
    const o = overlay(`<div class="sheet ${defWon ? '' : 'hiveS'}" style="text-align:center"><div class="big2" style="color:${defWon ? '#9ff0ff' : '#ff9ad6'}">${defWon ? 'RIFT SEALED' : 'THE COAST HAS FALLEN'}</div><p>${defWon ? 'Nhal-Varu is dead and the rift closes over her cavern.' : 'The last city goes dark. The Hive owns the coast.'} ${iWon ? '<b>You win.</b>' : ''}</p>
      <div class="statGrid"><div><b>${st.raids}</b><small>raids</small></div><div><b>${st.stats.bossKills}</b><small>bosses down</small></div><div><b>${st.cities.filter(Boolean).length}/6</b><small>cities standing</small></div><div><b>${st.stats.motherDmg}</b><small>damage to the Mother</small></div><div><b>${st.turn.n}</b><small>defender turns</small></div><div><b>${st.hive.evo.length}</b><small>Hive evolutions</small></div></div>
      <table style="text-align:left">${mechRows}</table>
      ${who.length ? `<h3>${youHive ? 'Who you were' : 'Who you fought'}</h3><ul style="text-align:left">${who.join('')}</ul>` : ''}
      ${whoDef.length ? `<h3>${youHive ? 'Who you fought' : 'Who fought beside you'}</h3><ul style="text-align:left">${whoDef.join('')}</ul>` : ''}
      <div class="ends" style="justify-content:center" id="overBtns"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ''), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Play again', () => { closeOverlay(); const s = S.setup || { players: st.players.map(p => ({ name: p.name, side: p.side, bot: p.bot })), diff: st.opts.diff }; startLocal(Object.assign({}, s, { players: s.players.map(p => Object.assign({}, p, { persona: null })) }), true); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; leaveGame(); }); }
    else { if (isHost()) add('New game with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; d.seats = st.players.filter(p => !p.bot || p.side === 'def').map(p => ({ cid: p.cid || 'bot-' + p.id, name: p.name, bot: p.bot, side: p.side })); }); }, true); else add('Waiting for the host', () => {}); add('Leave room', () => { closeOverlay(); if (S.room) Saves.forgetRoom(S.room.code); S.game = null; leaveGame(); }); }
    if (iWon) Snd.win(); else Snd.lose();
    report(st);
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const defWon = st.winner === 'def';
    const firstHuman = st.players.find(p => !p.bot);
    const players = st.players.map(p => { const won = (p.side === 'def') === defWon; return { name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (!p.bot && firstHuman && p.id === firstHuman.id ? ME : null), bot: p.bot, local: mine(p.id), place: won ? 1 : 2, won, score: p.side === 'hive' ? st.stats.cityLost * 10 + st.stats.wallLost : p.kills }; });
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : st.players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: st.turn.n, players };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function rules() {
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      <p>Giant bugs crawl <b>out</b> of a glowing rift in the middle of the sea, ring by ring: the <b>Deep</b>, the <b>Trench</b>, the <b>Shelf</b>, the <b>Shallows</b>, then the sea wall and the six cities on the <b>Coast</b>. Hold the wall with cards and three giant mechs, beat the bosses, and dive into the rift to kill the Hive Mother. Lose every city and the coast is gone.</p>
      <h3>Your turn (a defender)</h3><ol>
        <li><b>Cards.</b> Each hit card has a colour and a ring: a <b>Red Railgun</b> hits a red bug in the Shelf (or on the red coast). Strike Wings hit any ring of their colour for 2. Mech cards (Charge, Grapple, Plasma Blast, Jump Jets, Tow Wall, Dock Repair) tell a mech what to do. You may discard 1 card and draw 1, and trade 1 card with a teammate.</li>
        <li><b>Mechs.</b> Each mech gets one order a turn: tap it, then a lit space to step there, or a bug in its space to brawl. <b>Anvil</b> hits hardest, <b>Kestrel</b> is fast, <b>Lantern</b> has the big plasma gun. A mech standing in a bug's space <b>blocks</b> it: the bug claws the mech instead of moving. At 0 armour a mech is towed to a dock to repair.</li>
        <li><b>End turn.</b> The Hive moves every bug a ring outward, then plays its cards.</li></ol>
      <h3>The bugs</h3><p>Crawlers swarm; <b>Dartwings</b> fly over walls; <b>Spitters</b> shoot walls and mechs from range; <b>Blisters</b> explode on mechs and walls; <b>Tumblers</b> roll fast and curl up (a card only flips them open; mechs crack them); Razorbacks and Ironshells are the brutes. From the Shallows a bug smashes the wall; with no wall it hits the city (a city falls on its second hit).</p>
      <h3>Bosses</h3><p>Once a tide the rift flares: <b>a boss is coming</b>. It rises on the Hive's next turn with an escort, and it's stronger for every 4 small bugs on the board, so clear them first. While a boss is up the small bugs guard it instead of attacking the cities, and while they share its space cards can't reach it: mechs can. Beat a boss and <b>the rift lies open</b>.</p>
      <h3>Raids</h3><p>With the rift open, a mech in the Deep or Trench can <b>dive</b> (its order for the turn). In the hive cavern, each round she picks a defence in secret (Claw, Brood, Harden or Seal), your mech strikes a claw, a guard, her heart or her core (add a card to the shot if you like), then <b>greed or go</b>: one more shot, or shoot back up before the way out closes. Her damage stays between raids. She has three phases: three coloured claws (break their plates first), her brood heart behind its guards, then her burning core. Kill the core and the rift seals.</p>
      <h3>Experience and gear</h3><p>Mechs earn XP for damage, kills and raids. At each level pick one of three new toys (chain sword, missile pods, energy shield, cryo cannon…) and the mech wears it.</p>
      <h3>The Hive</h3><p>Play as the Hive (or watch the bot): each turn play your quota of cards, choosing where each bug comes up. You also choose the Mother's defences during raids, spend <b>retaliation</b> tokens (one per raid) on a sudden swarm, and evolve as your bugs die.</p>
      <h3>Help on screen</h3><p>The <b>💡 line</b> under the board suggests a useful next move with the numbers ("The Razorback in the red Shallows smashes the Port Halden wall next turn: your Red Shore Battery hits it"); tap it to look there, or turn it off in the ☰ menu. <b>While you were away</b> sums up what the others did. Hover or tap any bug, mech, wall or city for its card and <b>Next Hive turn:</b>. A dim card or a grey button says why when you tap it (the Dive button lists ✓ and ✗: the rift open, the Deep or Trench, 2 armour, no bug in its space). Every gain pops up where it happens: <b>+2 XP</b> over a mech (its chip's gold bar fills), <b>+1 armour</b> at a dock, and the 📻 radio keeps them.</p>${S.game && S.game.phase === 'play' ? '<div class="ends" style="justify-content:flex-start;margin-top:0"><button class="btn" id="rTour">▶ Take the guided tour</button></div>' : ''}
      <h3>Watching others</h3><p>Every bot or other player's move plays step by step: what they picked, its target, then the hit. Tap the board to skip a step, <b>Skip ▸▸</b> for the rest, or turn on <b>Fast bots</b> in the menu.</p>
      <h3>Camera</h3><p>Drag to turn the board, pinch or scroll to zoom, two fingers or right-drag to pan; 🎯 resets the view.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(o); startTour(); };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = [...document.querySelectorAll('#overlayRoot .overlay')].pop(); if (o) closeOverlay(o); else if (S.sel || S.discardMode || S.retal) { clearSel(); pushUI(); refresh(); } } });
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  // a tap anywhere off the board closes a piece's card
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#stage')) hideCard(); }, true);
  window.__bl = { S, BL, Help, Bots, commit, refresh, onTap, onState, pause, ME, intents, cardFor, showCard, hideCard, startTour, endTour, renderDock, adviceNow, get R() { return R; } };
})();
