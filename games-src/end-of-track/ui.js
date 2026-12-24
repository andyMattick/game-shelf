/* End of Track: setup, online rooms, the dock (Build, Supplies, Crews, Money, Towns, Nations, Shares), the info cards
 * for every hex, town, city, nation and rival, the town deck, auctions, bots and their pacing, pause/save, results.
 * Every rule is in engine.js: this file asks ET.check() what can be done and sends the choice to ET.apply(). */
(function () {
  'use strict';
  const ET = window.ET, Bots = window.ETBots, Snd = window.ETSound, Net = window.GameNet, Saves = window.GameSave, Help = window.ETHelp;
  const GAME_ID = 'end-of-track', MAP = ET.MAP;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const money = v => (v < 0 ? '-$' + (-v) : '$' + v) + 'k';
  const LINE_KEYS = ['E1', 'E2', 'W1', 'W2'];
  const GOOD_ICO = { rails: '🛤️', ties: '🪵', spikes: '📌', timber: '🌲', powder: '🧨', coal: '⚫', water: '💧', food: '🥩' };
  const TABS = [['build', '🛤️', 'Build'], ['supply', '📦', 'Supplies'], ['crew', '👷', 'Crews'], ['money', '💰', 'Money'], ['towns', '🏘️', 'Towns'], ['nations', '🏕️', 'Nations'], ['shares', '📈', 'Shares']];

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { mode: null, game: null, room: null, doc: null, tab: 'build', sel: null, acting: false, botT: null, overShown: false, reported: false, paused: false, pauseShown: false, setup: null, viewer: null, cardShownFor: null, auctionShown: null, orderQty: {}, routeKey: null, route: [] };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Superintendent').slice(0, 16);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const segPick = (box, opts, key, def, after) => { const render = () => { box.innerHTML = ''; for (const [k, n] of opts) { const b = el('button', 'btn small', n); b.setAttribute('aria-pressed', String(store.get(key, def)) === String(k)); b.onclick = () => { store.set(key, k); render(); after && after(k); }; box.appendChild(b); } }; render(); return render; };
  const renderLines = () => {
    const n = store.get('et:count', 4), box = $('#linePick'); box.innerHTML = ''; let mine = store.get('et:line', 'E1'); if (n === 2 && mine[0] === 'W') { mine = 'E1'; store.set('et:line', mine); }
    for (const k of LINE_KEYS.slice(0, n)) { const L = ET.LINES[k], b = el('button', 'lineBtn', `<b>${L.name}</b><small>${L.dir === 'E' ? 'west from ' : 'east from '}${L.from}</small>`); b.style.setProperty('--c', L.color); b.setAttribute('aria-pressed', mine === k); b.onclick = () => { store.set('et:line', k); renderLines(); }; box.appendChild(b); }
    $('#setupNote').textContent = n === 2 ? 'Two lines race west from the Missouri. The first to reach the Pacific (Sacramento, Stockton or the bay) wins the race: $30k from the government, and its shares pay their price plus $8k. The richest player wins the game.' : 'Two lines build west from the Missouri, two build east from California. The first east and west lines to meet drive the golden spike: $30k each from the government, and their shares pay their price plus $8k; the other two lines\' shares are worthless. The richest player wins.';
  };
  segPick($('#countPick'), [[2, '2 railroads'], [4, '4 railroads']], 'et:count', 4, renderLines);
  segPick($('#lenPick'), [['short', 'Short'], ['standard', 'Standard'], ['long', 'Long']], 'et:len', 'standard');
  renderLines();
  const BOT_NAMES = ['Mr. Ames', 'Mr. Hopkins', 'Mr. Crocker', 'Mr. Dodge', 'Mrs. Pell', 'Mr. Strobridge', 'Mr. Casement', 'Miss Hartley', 'Mr. Reed', 'Mr. Judah', 'Mr. Montague', 'Mrs. Lowe'];
  const botName = taken => { const pool = BOT_NAMES.filter(n => !taken.includes(n)); return pool[Math.floor(Math.random() * pool.length)] || 'A director'; };
  $('#startBots').onclick = () => {
    const n = store.get('et:count', 4), mine = store.get('et:line', 'E1'), taken = [];
    const players = LINE_KEYS.slice(0, n).map(k => { if (k === mine) return { name: myName(), bot: false }; const nm = botName(taken); taken.push(nm); return { name: nm, bot: true }; });
    startLocal({ players, len: store.get('et:len', 'standard') });
  };
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();

  // ---- saved games and rooms (save.js) ----
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase !== 'play') return []; const a = ET.actor(st); const p = st.players[a]; return p && !p.bot && p.cid ? [p.cid] : []; };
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
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, options: { n: store.get('et:count', 4), len: store.get('et:len', 'standard') }, seats: [{ cid: ME, name: myName(), bot: false, line: 'E1' }] }); });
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
      const ok = await room.edit(d => { const n = (d.options && d.options.n) || 4; if (d.status !== 'lobby' || d.seats.length >= n) return false; if (d.seats.some(s => s.cid === ME)) return; const free = LINE_KEYS.slice(0, n).find(k => !d.seats.some(s => s.line === k)); d.seats.push({ cid: ME, name: myName(), bot: false, line: free }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game = ET.view(d.game, -1); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(1000); onDoc(room.doc); }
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
    const n = (d.options && d.options.n) || 4, lines = LINE_KEYS.slice(0, n), taken = d.seats.map(s => s.name);
    const players = lines.map(k => { const s = d.seats.find(q => q.line === k); if (s) return { name: s.name, bot: false, cid: s.cid }; const nm = botName(taken); taken.push(nm); return { name: nm, bot: true }; });
    d.status = 'play'; d.game = ET.newGame({ players, len: (d.options && d.options.len) || 'standard' });
  });
  let renderCountOnline = null, renderLenOnline = null;
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const host = doc.host === ME, n = (doc.options && doc.options.n) || 4;
    const opt = (k, v) => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.options = Object.assign({}, d.options, { [k]: v }); if (k === 'n') { for (const s of d.seats) if (!LINE_KEYS.slice(0, v).includes(s.line)) s.line = LINE_KEYS.slice(0, v).find(q => !d.seats.some(x => x.line === q)) || 'E1'; d.seats = d.seats.slice(0, v); } });
    const seg = (box, opts, cur, key) => { box.innerHTML = ''; for (const [k, nm] of opts) { const b = el('button', 'btn small', nm); b.setAttribute('aria-pressed', String(cur) === String(k)); b.disabled = !host; b.onclick = () => opt(key, k); box.appendChild(b); } };
    seg($('#countOnline'), [[2, '2 railroads'], [4, '4 railroads']], n, 'n'); seg($('#lenOnline'), [['short', 'Short'], ['standard', 'Standard'], ['long', 'Long']], (doc.options && doc.options.len) || 'standard', 'len');
    const box = $('#lobbySeats'); box.innerHTML = '';
    for (const k of LINE_KEYS.slice(0, n)) {
      const L = ET.LINES[k], s = doc.seats.find(q => q.line === k);
      const r = el('div', 'seat', `<span class="ic">${s ? '🎩' : '🤖'}</span><div class="nm">${s ? esc(s.name) : 'A bot director'}<small>${L.name} · ${L.dir === 'E' ? 'west from' : 'east from'} ${L.from}${s && s.cid === doc.host ? ' · host' : ''}${s && s.cid === ME ? ' · you' : ''}${s ? '' : ' · secret personality'}</small></div>${!s ? '<button class="btn small" data-take>Take this line</button>' : ''}`);
      r.style.setProperty('--c', L.color);
      const tk = r.querySelector('[data-take]'); if (tk) tk.onclick = () => S.room.edit(d => { if (d.status !== 'lobby') return false; const me = d.seats.find(q => q.cid === ME); if (!me || d.seats.some(q => q.line === k)) return false; me.line = k; });
      box.appendChild(r);
    }
    $('#startOnline').classList.toggle('hidden', !host);
    $('#lobbyNote').textContent = host ? 'Empty lines are run by bots with secret personalities. Wait for friends, then start.' : 'Waiting for the host to start.';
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
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online: ' + doc.game.players.find(p => p.cid === ME).lname, detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && !!S.doc.paused);
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to work.'); scheduleBot(); refresh(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by, text: 'Nobody can move until someone presses Resume. You can leave and come back later: the game waits in the room, under Continue on the start screen.', resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); }, quit: () => { S.pauseShown = false; leaveGame(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `${ET.SEASONS[ET.season(st)]} ${ET.year(st)} · round ${st.round} of ${st.opts.rounds}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved on this device. Leave now and pick it up later from Continue on the start screen.', resume: () => { S.paused = false; refresh(); scheduleBot(); }, quit: () => { S.paused = false; leaveGame(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const me = st.players[S.viewer]; Saves.saveLocal({ v: 1, game: st, setup: S.setup }, { label: `${me ? me.lname : 'Your line'} vs ${st.players.length - 1} bots`, detail: saveDetail(st) });
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; Saves.closePause();
    S.mode = 'local'; S.overShown = false; S.reported = false; S.paused = false; S.pauseShown = false; S.sel = null; S.setup = p.setup || null; S.cardShownFor = null;
    if (R) R.setState(null);
    S.game = p.game; showGame(); onState(); toast('Welcome back. The railhead is just as you left it.');
  }
  function leaveGame() {
    clearTimeout(S.botT); Saves.closePause(); closeOverlay();
    if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); }
    if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.paused = false;
    S.game = null; if (R) R.setState(null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render();
  }

  // ---- the title: sunset over the plains, telegraph poles, a train crossing a trestle ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now();
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const t = (now - t0) / 1000, hz = h * 0.66;
      const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#2a1a2e'); sky.addColorStop(0.45, '#8a3c3a'); sky.addColorStop(0.8, '#e0874a'); sky.addColorStop(1, '#f6c76a'); c.fillStyle = sky; c.fillRect(0, 0, w, hz);
      c.fillStyle = 'rgba(255,230,160,.9)'; c.beginPath(); c.arc(w * 0.7, hz - 8, Math.min(w, h) * 0.07, 0, Math.PI * 2); c.fill();
      // mountains
      c.fillStyle = '#5a3a4a'; c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= w; x += 20) c.lineTo(x, hz - 40 - Math.abs(Math.sin(x * 0.011) * 70) - Math.sin(x * 0.037) * 18); c.lineTo(w, hz); c.fill();
      c.fillStyle = '#3c2632'; c.beginPath(); c.moveTo(0, hz); for (let x = 0; x <= w; x += 16) c.lineTo(x, hz - 12 - Math.abs(Math.sin(x * 0.02 + 2) * 30)); c.lineTo(w, hz); c.fill();
      const g = c.createLinearGradient(0, hz, 0, h); g.addColorStop(0, '#6a4426'); g.addColorStop(1, '#24170e'); c.fillStyle = g; c.fillRect(0, hz, w, h - hz);
      // the trestle and the train
      const ty = hz + h * 0.08; c.strokeStyle = '#1e130c'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, ty); c.lineTo(w, ty); c.stroke();
      for (let x = (-(t * 30) % 40); x < w; x += 40) { c.beginPath(); c.moveTo(x, ty); c.lineTo(x - 14, h); c.moveTo(x, ty); c.lineTo(x + 14, h); c.stroke(); }
      const tx = ((t * 60) % (w + 400)) - 200, s = Math.min(w, h) / 700;
      c.fillStyle = '#140c08'; c.fillRect(tx, ty - 26 * s, 60 * s, 22 * s); c.fillRect(tx + 40 * s, ty - 40 * s, 22 * s, 16 * s); c.fillRect(tx + 8 * s, ty - 38 * s, 8 * s, 14 * s);
      for (let k = 1; k <= 4; k++) c.fillRect(tx - k * 50 * s, ty - 22 * s, 44 * s, 18 * s);
      for (let k = 0; k < 6; k++) { const a = (t * 2 + k * 0.6) % 4; c.fillStyle = `rgba(230,220,210,${0.35 - a * 0.08})`; c.beginPath(); c.arc(tx + 12 * s - a * 30 * s, ty - 40 * s - a * 18 * s, (6 + a * 6) * s, 0, Math.PI * 2); c.fill(); }
      // telegraph poles
      c.strokeStyle = '#1e130c'; c.lineWidth = 2; for (let x = 30; x < w; x += 120) { c.beginPath(); c.moveTo(x, hz + 4); c.lineTo(x, hz - 52); c.moveTo(x - 10, hz - 46); c.lineTo(x + 10, hz - 46); c.stroke(); }
      c.beginPath(); for (let x = 30; x < w - 120; x += 120) { c.moveTo(x, hz - 46); c.quadraticCurveTo(x + 60, hz - 38, x + 120, hz - 46); } c.stroke();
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
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.mode = 'local'; S.overShown = false; S.reported = false; S.paused = false; S.pauseShown = false; S.setup = setup; S.sel = null; S.cardShownFor = null;
    if (R) R.setState(null);
    S.game = ET.newGame({ players: setup.players, len: setup.len }); showGame(); onState(); saveLocal();
  }
  const fastBots = () => !!store.get('et:fastBots', false);
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) R = window.ETRender.create($('#cv'), {
      safe: () => { const st = $('#stage').getBoundingClientRect(), o = { l: 0, t: 0, r: 0, b: 0 }; const vc = $('#viewCtl'); if (vc && vc.offsetWidth) { const r = vc.getBoundingClientRect(); if (r.width > r.height * 1.4) o.b = st.bottom - r.top + 4; else o.r = st.right - r.left + 4; } const cb = $('#capBar').getBoundingClientRect(); o.t = Math.max(o.t, cb.bottom - st.top + 2); return o; },
      blocked: () => { const st = $('#stage').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('#viewCtl button, #capText.on, #seqSkip, #side.open, #card')) { if (!e.offsetWidth || e.classList.contains('hidden')) continue; const r = e.getBoundingClientRect(); out.push({ x0: r.left - st.left, x1: r.right - st.left, y0: r.top - st.top, y1: r.bottom - st.top }); } return out; },
      headline: (text, color, sub) => banner(text, sub, color), caption: t => setCaption(t),
      onTap, hover: onHover, inspect: h => onTap(h, null, null, true, true), tapWhileBusy: () => !myTurn(),
      idle: () => { if (S.skipping && (myTurn() || !S.game || S.game.phase !== 'play')) S.skipping = false; refresh(); scheduleBot(); maybeOver(); maybeSheets(); }, sound: k => Snd[k] && Snd[k](), paused: () => pausedNow(), fastBots, isMine: pid => !!S.game && pid != null && mine(pid),
      seq: info => { if (window.__etSeqLog2) window.__etSeqLog2.push(Object.assign({ at: performance.now() }, info)); if (S.skipping && info && info.busy) setTimeout(() => R && R.skip(true), 0); $('#seqSkip').classList.toggle('hidden', !(info && info.busy) || myTurn()); },
      turn: e => { if (mine(e.pid)) { const q = S.game.players[e.pid]; R.focusTurn([q.job ? q.job.hex : q.head].concat(myRoute().slice(0, 4))); banner('Your turn', `${ET.SEASONS[ET.season(S.game)]} ${ET.year(S.game)} · round ${S.game.round} of ${S.game.opts.rounds}`, S.game.players[e.pid].color); Snd.turn(); } },
      payday: () => paydayToast(), over: () => maybeOver(), auctionDone: e => auctionToast(e)
    });
    else R.resize();
    $('#viewCtl').classList.toggle('hidden', !R.is3D);
    layout(); renderTabs();
  }
  function layout() {
    const w = innerWidth, h = innerHeight, side = (w / h >= 1.15 && w >= 900) || (h <= 520 && w > h);
    const g = $('#game'), was = g.classList.contains('side'); g.classList.toggle('side', side);
    if (R && was !== side) R.resize();
  }
  addEventListener('resize', () => { if (!$('#game').classList.contains('hidden')) layout(); });
  const logOpen = open => { const sd = $('#side'), on = open == null ? !sd.classList.contains('open') : open; sd.classList.toggle('open', on); if (on) { renderLog(); const lg = $('#log'); lg.scrollTop = lg.scrollHeight; } };
  $('#logBtn').onclick = () => logOpen(); $('#logX').onclick = () => logOpen(false); $('#ticker').onclick = () => logOpen(true);
  function showTitle() { clearTimeout(S.botT); closeOverlay(); hideCard(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); }
  $('#zoomIn').onclick = () => R.zoom(1.35); $('#zoomOut').onclick = () => R.zoom(1 / 1.35);
  $('#rotL').onclick = () => R.rotate(-Math.PI / 4); $('#rotR').onclick = () => R.rotate(Math.PI / 4);
  $('#tiltBtn').onclick = () => R.tilt(); $('#homeBtn').onclick = () => R.home();
  $('#headBtn').onclick = () => { const st = S.game, p = st && st.players[S.viewer]; if (p) R.flyTo(p.job ? p.job.hex : p.head, 5); };
  let showNations = store.get('et:nations', true);
  const syncNat = () => $('#natBtn').setAttribute('aria-pressed', showNations);
  syncNat(); $('#natBtn').onclick = () => { showNations = !showNations; store.set('et:nations', showNations); syncNat(); pushUI(); };
  $('#menuBtn').onclick = () => menu();
  $('#seqSkip').onclick = () => { S.skipping = true; R && R.skip(true); }; // skips every beat until it's your move again

  const mine = pid => { const p = S.game.players[pid]; if (!p) return false; return S.mode === 'local' ? !p.bot : !Watch.on && p.cid === ME; };
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  function viewerPid() { const st = S.game; if (!st) return null; if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; } const h = st.players.find(p => !p.bot); return h ? h.id : 0; }
  const actorPid = () => (S.game ? ET.actor(S.game) : -1);
  const myTurn = () => { const a = actorPid(); return a >= 0 && !!S.game && mine(a); };
  const canAct = () => !!S.game && S.game.phase === 'play' && myTurn() && !S.acting && R && !R.busy() && !pausedNow();
  const me = () => (S.game && S.viewer != null ? S.game.players[S.viewer] : null);

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    const a = ET.actor(st); if (a < 0 || !st.players[a].bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.botWait()) return scheduleBot(); const act = Bots.botAction(st, a); if (act) commit(a, act, true); }, (S.skipping ? 40 : S.mode === 'local' ? 220 : 450) * (window.ET_TEST_SPEED || 1));
  }
  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return false; const st = S.game; if (!st) return false;
    if (pausedNow()) { if (!isBot) toast('The game is paused.'); return false; }
    const err = ET.check(st, pid, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return false; }
    if (!isBot) Snd.click();
    if (S.mode === 'local') { S.game = ET.apply(st, pid, act); saveLocal(); onState(); return true; }
    S.acting = !isBot; const v = st.v, gid = st.gid; let ok = false;
    try {
      ok = await S.room.edit(d => { if (d.paused || !d.game || d.game.gid !== gid || d.game.v !== v || ET.check(d.game, pid, act)) return false; d.game = ET.apply(d.game, pid, act); });
      if (!ok && !isBot) toast("That didn't go through. Try again.");
    } finally { S.acting = false; refresh(); }
    return ok;
  }
  function onState() {
    const st = S.game; S.viewer = viewerPid();
    if (S.sel != null && st.phase !== 'play') S.sel = null;
    R.setState(ET.view(st, S.viewer), S.viewer, uiFor());
    if (R.invalidateTrains) R.invalidateTrains();
    refresh(); scheduleBot(); maybeOver(); maybeSheets(); maybeTour();
    if (st.phase === 'over' && S.mode === 'local') Saves.clearLocal();
    if (st.phase === 'over' && S.tour) endTour();
  }
  const suggestOn = () => !!store.get('et:suggest', false);
  const coachOn = () => !Watch.on && store.get('et:coach', true) !== false;
  // this seat's view of the game (cached per version): the route options, the advice and the cards read only this
  function myView() { const st = S.game; if (!st || S.viewer == null) return null; const c = S._vv; if (c && c.v === st.v && c.gid === st.gid && c.pid === S.viewer) return c.view; const view = ET.view(st, S.viewer); S._vv = { v: st.v, gid: st.gid, pid: S.viewer, view }; return view; }
  function myOptions() { const v = myView(); if (!v || v.phase !== 'play' || v.players[S.viewer].out) return null; try { return ET.routeOptions(v, S.viewer); } catch (e) { console.warn(e); return null; } }
  const planLeft = () => { const v = myView(); return v ? Help.planLeft(v, S.viewer) : []; };
  const GRADE_COL = ['#4fd1b0', '#c6e65a', '#f5b843', '#ef7d3a', '#d6453d'];
  // what the map should light up: your committed route (or the suggestion, if you turned it on); the route choices
  function myRoute() {
    const st = S.game, v = S.viewer; if (!st || v == null || st.players[v].out) return [];
    const left = planLeft(), job = st.players[v].job && st.players[v].job.hex;
    if (left.length) return job != null && left[0] !== job && ET.NBR[job].includes(left[0]) ? [job].concat(left) : left;
    const p = st.players[v], key = [st.gid, st.round, p.trackN, p.job ? p.job.hex : -1, st.players.map(q => q.trackN).join('.'), st.nations.map(N => (N.treaty[v] ? 1 : 0) + (N.passage[v] ? 2 : 0)).join('')].join(':');
    if (key !== S.routeKey) { S.routeKey = key; try { S.route = Bots.route(ET.view(st, v), v, Bots.PARAMS('engineer')) || []; } catch (e) { S.route = []; } }
    return S.route;
  }
  const routeFrom = (st, pid, h0) => { const p = st.players[pid]; if (p.job && (p.job.hex === h0 || ET.NBR[p.job.hex].includes(h0))) return p.job.hex === h0 ? null : p.job.hex; const j = ET.NBR[h0].find(x => st.track[x] === pid + 1); return j == null ? null : j; };
  function uiFor() {
    const st = S.game, v = S.viewer, u = { nations: showNations, sel: S.sel, lit: null, litCol: '#ffd86a', routes: null, feats: null, grade: null };
    if (st && v != null && st.phase === 'play' && !st.players[v].out) {
      const p = st.players[v], vw = myView(), left = planLeft(), routes = [], tint = new Map(); u.job = p.job ? p.job.hex : null;
      const shade = hs => { for (const h of hs) if (!tint.has(h)) tint.set(h, GRADE_COL[ET.gradeOf(h)]); };
      if (left.length) { routes.push({ id: 'plan', label: '★ Your route', col: '#ffd86a', hexes: left.slice(0, 16), from: routeFrom(st, v, left[0]), chosen: true }); shade(left.slice(0, 16)); }
      else if (suggestOn() && (S.tab === 'build' || S.tab === 'supply' || S.tab === 'crew')) { u.lit = myRoute().slice(0, 8); u.litCol = '#fff1c4'; }
      if (S.tab === 'build' && (!left.length || S.showRoutes)) { const ro = myOptions(); if (ro) for (const o of ro.opts) { routes.push({ id: o.id, label: o.id, col: o.col, hexes: o.hexes, from: routeFrom(st, v, o.hexes[0]), chosen: S.cmp === o.id, dim: !!S.cmp && S.cmp !== o.id }); shade(o.hexes); } }
      u.routes = routes.length ? routes : null; u.grade = tint.size ? [...tint] : null; u.feats = featsNear(vw, v, routes);
    }
    return u;
  }
  // the features worth an icon on the map: near your railhead or your route choices, with what your scouts found
  function featsNear(vw, pid, routes) {
    const p = vw.players[pid], c = p.job ? p.job.hex : p.head, near = new Set(); for (const r of routes) for (const h of r.hexes) for (const j of ET.within(h, 2)) near.add(j);
    const out = [], ok = h => ET.dist(h, c) <= 9 || near.has(h);
    for (const h of ET.FEAT_HEXES) if (ok(h) && !(ET.FEAT[h] === 'shore' && !near.has(h))) out.push({ h, ico: ET.FEATS[ET.FEAT[h]].ico });
    for (const k in vw.hidden || {}) { const h = +k; if (ok(h) && !vw.track[h]) out.push({ h, ico: ET.FEATS[vw.hidden[k]].ico, hidden: true }); }
    ET.CONTRACTS.forEach((C, k) => { if (vw.contracts && vw.contracts[k].owner < 0 && ok(C.hex) && !ET.FEAT[C.hex]) out.push({ h: C.hex, ico: '📜' }); });
    for (const h of near) if (ET.TOWN_SITE.has(h) && !vw.track[h] && !ET.FEAT[h] && ET.CITY_AT[h] == null && routes.some(r => r.hexes.includes(h))) out.push({ h, ico: '🏠' });
    return out.slice(0, 60);
  }
  function pushUI() { if (R) R.setUI(uiFor()); }

  // ---------- the HUD ----------
  function refresh() {
    const st = S.game; if (!st) return; const p = me();
    $('#seasonLbl').textContent = `${ET.SEASONS[ET.season(st)]} ${ET.year(st)}`; $('#roundTxt').textContent = `${st.round}/${st.opts.rounds}`;
    if (p) {
      const d = ET.dues(st, p.id), F = p.out ? null : ET.forecast(myView(), p.id), inc = F ? F.now.inc : 0, bonds = F ? F.now.bonds : 0, short = F ? F.now.left : 0;
      $('#cashTxt').textContent = money(p.cash); $('#cashTxt').className = p.cash < d.total * 0.3 ? 'warn' : '';
      $('#payTxt').textContent = money(d.total); $('#payTxt').className = short < 0 ? 'warn' : 'ok';
      $('#statPay').title = `Payday after this round: ${money(F ? F.now.need : d.total)} due; you have ${money(p.cash)} cash, about ${money(inc)} income${bonds ? ` and ${money(bonds)} bonds` : ''} coming.${short < 0 ? ` ${money(-short)} short: see the Money tab.` : ''}`;
      $('#moraleTxt').textContent = p.morale; $('#moraleTxt').className = p.morale < 35 ? 'warn' : p.morale >= 65 ? 'ok' : '';
      $('#shareTxt').textContent = money(ET.sharePrice(st, p.id));
    }
    const wb = $('#whoBar'); wb.innerHTML = ''; const act = ET.actor(st);
    for (const q of st.players) { const c = el('button', 'chip' + (q.id === act && st.phase === 'play' ? ' turn' : '') + (q.out ? ' out' : ''), `${esc(q.short)}<span class="cn"> ${q.trackN}</span>`); c.style.setProperty('--c', q.color); c.title = `${q.lname} (${q.name}): ${q.trackN} hexes`; c.onclick = () => { showCard(lineCard(q.id), null, null, true); R.flyTo(q.head, 4); }; wb.appendChild(c); }
    const lg = st.log.filter(l => l.priv == null || l.priv === S.viewer); const last = lg[lg.length - 1]; $('#ticker').textContent = last ? last.text : '';
    if ($('#side').classList.contains('open')) renderLog();
    renderDock();
  }
  function renderLog() { const st = S.game; if (!st) return; const lg = $('#log'); lg.innerHTML = ''; let r = -1; for (const l of st.log) { if (l.priv != null && l.priv !== S.viewer) continue; if (l.r !== r) { r = l.r; lg.appendChild(el('div', 'big', `${ET.SEASONS[(r - 1) % 4]} ${1864 + Math.floor((r - 1) / 4)}`)); } lg.appendChild(el('div', l.priv != null ? 'priv' : l.big ? 'big' : '', esc(l.text))); } }
  function setCaption(t) { const c = $('#capText'); if (t) { c.textContent = t; c.classList.add('on'); } else c.classList.remove('on'); }
  function renderTabs() {
    const box = $('#dtabs'); box.innerHTML = '';
    for (const [k, ico, nm] of TABS) { const b = el('button', '', `<span>${ico}</span>${nm}`); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', S.tab === k); b.dataset.tab = k; b.onclick = () => { S.tab = k; renderTabs(); renderDock(); pushUI(); }; box.appendChild(b); }
  }
  function tabDots() {
    const st = S.game, p = me(); if (!st || !p) return {};
    const short = p.out ? 0 : ET.forecast(myView(), p.id).now.left, o = {};
    if (short < 0) o.money = 1;
    const r = myRoute(); if (r[0] != null) { const R2 = ET.reqAt(myView(), r[0], ET.season(st), p.id); if (R2 && !p.job) for (const g in R2.stock) if (p.stock[g] < R2.stock[g]) o.supply = 1; const n = ET.H_N[r[0]]; if (n && !(ET.H_F[r[0]] & 1)) { const N = st.nations[n - 1]; if (!N.treaty[p.id] && !N.passage[p.id]) o.nations = 1; } }
    return o;
  }
  function renderDock() {
    const st = S.game; if (!st) return; const p = me(), hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    const dots = tabDots(); document.querySelectorAll('#dtabs button').forEach(b => { const d = b.querySelector('.dot'); if (dots[b.dataset.tab] && !d) b.appendChild(el('i', 'dot')); else if (!dots[b.dataset.tab] && d) d.remove(); });
    if (!p) { hint.textContent = 'Watching.'; return; }
    if (p.out) { hint.innerHTML = '<b>Your line is bankrupt.</b> You can watch the rest of the race.'; return; }
    const a = actorPid(), myT = myTurn();
    if (st.phase === 'over') hint.innerHTML = '<b>The race is over.</b>';
    else if (!myT) hint.innerHTML = a >= 0 ? `<span style="color:${st.players[a].color}">■</span> ${esc(st.players[a].lname)} is working${st.players[a].bot ? '' : ' (a person)'}. You can look around the map.` : 'Payday...';
    else if (st.turn.step === 'card') hint.innerHTML = '<b>Town night:</b> answer the card from the tent town.';
    else if (st.turn.step === 'auction') hint.innerHTML = '<b>Auction:</b> place your sealed bids.';
    else { const w = st.turn.wp; hint.innerHTML = `<b>Your turn.</b> Crews left: grading ${w.G}, laying ${w.L}, bridges ${w.B}, blasting ${w.X} · survey ${st.turn.sp}. ${S.tab === 'build' ? 'Tap a lit hex.' : ''}`; }
    ({ build: buildTab, supply: supplyTab, crew: crewTab, money: moneyTab, towns: townsTab, nations: nationsTab, shares: sharesTab })[S.tab](panel, st, p);
    if (myT && st.turn.step === 'act' && st.phase === 'play') { const e = el('div', 'acts endbar'); e.appendChild(el('span', 'grow')); const b = btn('End turn ▸', 'go', () => commit(p.id, { t: 'end' })); b.id = 'endTurn'; e.appendChild(b); panel.appendChild(e); }
    renderCoach(); tourHi();
  }
  // ---------- the "what to do next" line ----------
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, p = me(); if (!box) return;
    if (!coachOn() || !st || !p || p.out || st.phase !== 'play') { box.classList.add('hidden'); return; }
    let a = null; try { a = Help.advice(myView(), p.id)[0]; } catch (e) { console.warn(e); }
    if (!a) { box.classList.add('hidden'); return; }
    box.innerHTML = `<button class="go2" title="${esc(a.text)}"><span>💡 ${esc(a.text)}</span></button><button class="x" aria-label="Turn advice off" title="Turn the advice line off">✕</button>`;
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => { if (a.tab && S.tab !== a.tab) { S.tab = a.tab; renderTabs(); renderDock(); pushUI(); } if (a.hex != null) { S.sel = a.hex; pushUI(); R.flyTo(a.hex, 5); } };
    box.querySelector('.x').onclick = () => { store.set('et:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); };
  }
  // ---------- the guided first game: coach cards on the real board ----------
  function maybeTour() {
    const st = S.game; if (!st || S.tour || S.tourAsked === st.gid || st.phase !== 'play' || store.get('et:tour', '') === 'done') return;
    if (!myTurn() || st.turn.step !== 'act' || pausedNow()) return;
    S.tourAsked = st.gid; setTimeout(() => { if (S.game && !S.tour && myTurn()) startTour(); }, 1200 * (window.ET_TEST_SPEED || 1));
  }
  function startTour() { if (Watch.on) return; if (!S.game) return; S.tour = { i: 0 }; renderTour(); }
  function endTour(msg) { S.tour = null; store.set('et:tour', 'done'); const c = $('#coach'); c.classList.add('hidden'); c.innerHTML = ''; tourHi(); if (msg) toast(msg); }
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach'), st = S.game, p = me();
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${t.i === T.length - 1 ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    if (step.tab && S.tab !== step.tab) { S.tab = step.tab; renderTabs(); renderDock(); pushUI(); }
    if (step.fly === 'head' && p && R) R.flyTo(p.job ? p.job.hex : p.head, 5);
    if (step.id === 'routes' && R && st) { const ro = myOptions(); if (ro && ro.opts.length) R.focusTurn(ro.opts.flatMap(o => o.hexes)); }
    box.querySelector('[data-skip]').onclick = () => endTour('Tour skipped. Replay it from the ☰ menu or How to play.');
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (t.i >= T.length - 1) endTour('Tour done. The 💡 line keeps suggesting moves.'); else { t.i++; renderTour(); } };
    tourHi();
  }
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = Help.TOUR[t.i]; if (!step.target) return;
    const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0); if (!e) return; e.classList.add('coachHi');
    if (t.shown !== t.i) { t.shown = t.i; try { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (err) { /* old browsers */ } }
  }
  function btn(t, cls, fn, title, dis) { const b = el('button', 'btn ' + (cls || ''), t); b.onclick = fn; if (title) b.title = title; if (dis) b.disabled = true; return b; }
  const can = a => { const st = S.game, p = me(); return !!(st && p && canAct() && !ET.check(st, p.id, a)); };
  const act = a => { const p = me(); if (p) commit(p.id, a); };
  const why = a => { const st = S.game, p = me(); if (!st || !p) return ''; if (!myTurn()) return 'Not your turn.'; return ET.check(st, p.id, a) || ''; };

  // ---- Build: the job, your route, the route choices, the hexes ready to build ----
  const hexLabel = h => `${esc(ET.TERRAIN_NAME[ET.tkey(h)])}${ET.H_R[h] ? ' · ' + ET.RIVER_NAME[ET.H_R[h]] : ''}${ET.PASS[h] ? '<br><small>' + esc(ET.PASS[h]) + '</small>' : ''}`;
  function hexRow(st, p, h, k, first) {
    const vw = myView(), R2 = ET.reqAt(vw, h, ET.season(st), p.id); if (!R2) return null; const tr = el('tr'); const sv = ET.surveyedBy(st, p.id, h), pm = ET.permit(st, p.id, h), cb = ET.costBreak(vw, p.id, h);
    const hid = ET.hiddenAt(vw, h, p.id), f = ET.FEAT[h], gr = ET.gradeOf(h);
    const stock = Object.keys(R2.stock).filter(g => R2.stock[g]).map(g => `<span style="${p.stock[g] < R2.stock[g] ? 'color:#a8382c;font-weight:800' : ''}">${GOOD_ICO[g]}${R2.stock[g]}</span>`).join(' ');
    tr.innerHTML = `<td><i class="gdot" style="background:${GRADE_COL[gr]}"></i>${hexLabel(h)}${f ? ` ${ET.FEATS[f].ico}` : ''}${hid ? ` ${ET.FEATS[hid].ico}` : ''}${!pm.ok ? '<br><small style="color:#a8382c">' + esc(ET.NAT[pm.nat].name) + ' land</small>' : ''}</td><td class="n">${cb ? money(cb.total) : ''}<br><small class="mut">bond ${money(ET.bondOf(st, h))}</small></td><td>${stock}</td>`;
    const td = el('td');
    if (first && !p.job) { if (!sv) td.appendChild(btn('Survey', 'tiny', () => act({ t: 'survey', hex: h }), null, !can({ t: 'survey', hex: h }))); else { const a = { t: 'build', hex: h }; if (can(a)) td.appendChild(btn('Build', 'tiny brass', () => act(a))); else { const a2 = Object.assign({ buy: true }, a); if (can(a2)) td.appendChild(btn('Rush+build', 'tiny brass', () => act(a2), 'Buy the missing stock at the rush price and start')); else td.appendChild(btn('Why?', 'tiny', () => toast(why(a)))); } } }
    else if (!sv) td.appendChild(btn('Survey', 'tiny', () => act({ t: 'survey', hex: h }), null, !can({ t: 'survey', hex: h })));
    td.appendChild(btn('👁', 'tiny', () => { S.sel = h; pushUI(); R.flyTo(h, 6); showCard(hexCard(h), null, null, true); }));
    tr.appendChild(td); return tr;
  }
  const hexTable = () => { const t = el('table', 'tbl'); t.innerHTML = '<tr><th>Hex</th><th class="n">Cost</th><th>Stock</th><th></th></tr>'; return t; };
  function buildTab(panel, st, p) {
    const w = st.turn.wp;
    const bars = el('div', 'bars', `<div>Grading<b>${myTurn() ? w.G : '-'}</b>${gangsN(p.crew.g)}</div><div>Laying<b>${myTurn() ? w.L : '-'}</b>${gangsN(p.crew.l)}</div><div>Bridges<b>${myTurn() ? w.B : '-'}</b>${gangsN(p.crew.b)}</div><div>Blasting<b>${myTurn() ? w.X : '-'}</b>${gangsN(p.crew.x)}</div>`);
    panel.appendChild(bars);
    if (p.job) { const J = p.job; panel.appendChild(el('div', 'box', `<h5>Working ${esc(ET.describeHex(J.hex))}</h5>Still to do: ${['G', 'B', 'X', 'L'].filter(k => J.need[k]).map(k => `${{ G: 'grading', B: 'bridge work', X: 'blasting', L: 'laying' }[k]} ${J.need[k]}`).join(', ') || 'nothing'}${ET.season(st) === 3 && ET.highCountry(J.hex) ? '<br><small>Winter: high-country work goes at half pace.</small>' : ''}`)); const r = el('div', 'acts'); r.appendChild(btn('Work it ▸', 'brass', () => act({ t: 'build', hex: J.hex }), null, !can({ t: 'build', hex: J.hex }))); r.appendChild(btn('Show', 'small', () => R.flyTo(J.hex, 6))); panel.appendChild(r); }
    const left = planLeft(), ro = myOptions();
    // your committed route
    if (left.length) {
      const box = el('div', 'box plan'); box.id = 'planBox'; box.innerHTML = `<h5>★ Your route: ${esc(p.plan.name)}</h5><div class="mut">${left.length} hex${left.length === 1 ? '' : 'es'} to go on it · only you know it (your stakes are public)</div>`;
      const tbl = hexTable(); const rt = myRoute(); rt.slice(0, 5).forEach((h, k) => { const tr = hexRow(st, p, h, k, k === 0); if (tr) tbl.appendChild(tr); }); box.appendChild(tbl);
      const r = el('div', 'acts'); r.appendChild(btn(S.showRoutes ? 'Hide the other routes' : 'Change route…', 'small', () => { S.showRoutes = !S.showRoutes; S.cmp = null; renderDock(); pushUI(); })); r.appendChild(btn('Show on the map', 'small', () => R.focusTurn(left.slice(0, 12)))); box.appendChild(r);
      panel.appendChild(box);
    }
    // the choices
    if (!left.length || S.showRoutes) {
      const box = el('div', 'box'); box.id = 'routeBox';
      if (!ro || !ro.opts.length) box.innerHTML = `<h5>Route choices</h5><div class="mut">${st.opts.n === 2 ? 'No way west found.' : 'No line to meet.'}</div>`;
      else {
        box.innerHTML = `<h5>Route choices toward ${esc(ro.toward)}</h5><div class="mut" style="margin-bottom:2px">The next ${ro.opts[0].len} hexes, ${ro.opts.length} ways. Costs are at today's prices with your crews; unscouted hexes may hide surprises.</div><div class="glegend">Grade on the map: ${ET.GRADE_NAME.map((g, i) => `<span><i class="gdot" style="background:${GRADE_COL[i]}"></i>${g}</span>`).join('')}</div>`;
        for (const o of ro.opts) {
          const d = el('div', 'ropt' + (S.cmp === o.id ? ' on' : '')); d.style.setProperty('--c', o.col);
          const unsc = o.unscouted ? `<span class="pill" title="hexes your scouts and surveyors have not seen">🔭 ${o.unscouted} unscouted</span>` : '<span class="pill ok">scouted</span>';
          d.innerHTML = `<div class="rh"><b class="rl">${o.id}</b><span class="rn">${esc(o.name)}</span>${(o.tags || []).map(t => `<span class="pill tag">${esc(t)}</span>`).join('')}</div><div class="rs">${esc(Help.routeLine(o))}</div>${o.hazards.length ? `<div class="rz">⚠ ${esc(o.hazards.slice(0, 3).join(' · '))}</div>` : ''}<div class="rz mut">${unsc} Bonds ${money(o.bond)} · then about ${o.goLen - o.len} hexes, ${money(o.toGo)} to ${esc(ro.toward)}</div>`;
          const r = el('div', 'acts');
          r.appendChild(btn('👁 Show', 'tiny', () => { S.cmp = S.cmp === o.id ? null : o.id; renderDock(); pushUI(); if (S.cmp) R.focusTurn(o.hexes); }));
          const first = o.hexes.findIndex(h => !(myView().scouted[p.id] || []).includes(h)), sc = { t: 'scout', hex: o.hexes[Math.min(o.hexes.length - 1, Math.max(0, first) + 2)] };
          if (o.unscouted) r.appendChild(btn(`🔭 Scout (${ET.SCOUT_SP} pts)`, 'tiny', () => act(sc), `Your survey party maps ${ET.SCOUT_R} hexes round it: quicksand, gold, easy grades, washouts. Secret. ${st.turn.sp} survey points left.`, !can(sc)));
          const pa = { t: 'plan', hexes: o.hexes, name: `Route ${o.id}, ${o.name}`, stake: 12 };
          r.appendChild(btn('Choose ✓', 'tiny brass', () => { S.showRoutes = false; S.cmp = null; act(pa); }, 'Commit to this route (secret) and stake its first hexes with the survey points you have left (stakes are public)', !can(pa)));
          d.appendChild(r); box.appendChild(d);
        }
        const r = el('div', 'acts'); r.appendChild(btn('Compare all ▸', 'small', () => compareSheet())); r.appendChild(el('span', 'grow'));
        r.appendChild(btn(`💡 Suggestion: ${suggestOn() ? 'on' : 'off'}`, 'small', () => { store.set('et:suggest', !suggestOn()); renderDock(); pushUI(); }, 'Light up the line the Engineer would take, as advice. It never picks for you.'));
        box.appendChild(r);
      }
      panel.appendChild(box);
    }
    // anything surveyed and ready beside your track (off your route too)
    const ready = ET.frontier(st, p.id).filter(h => ET.surveyedBy(st, p.id, h) && !(left.length && myRoute().slice(0, 5).includes(h)));
    if (!p.job && ready.length) { const box = el('div', 'box', '<h5>Surveyed and ready to build</h5>'); const tbl = hexTable(); ready.slice(0, 4).forEach(h => { const tr = hexRow(st, p, h, 0, true); if (tr) tbl.appendChild(tr); }); box.appendChild(tbl); panel.appendChild(box); }
    panel.appendChild(el('div', 'mut', 'Tap any hex on the map for what it takes and what it holds, to survey it, build on it, buy it in secret or found a town.'));
  }
  // every route side by side
  function compareSheet() {
    const ro = myOptions(), st = S.game, p = me(); if (!ro || !p) return;
    const O = ro.opts, row = (lbl, f) => `<tr><th>${lbl}</th>${O.map(o => `<td>${f(o)}</td>`).join('')}</tr>`;
    const res = o => o.feats.filter(f => ['coal', 'timber', 'spring', 'mormon', 'quarry', 'hot', 'fort', 'post'].includes(f.code)).map(f => `${ET.FEATS[f.code].ico} ${esc(f.name)}`).concat(o.sites.map(k => `${ET.FACIL[MAP.sites[k].kind].ico} ${esc(MAP.sites[k].name)}`)).concat((o.hidden || []).filter(x => x.kind === 'gold' || x.kind === 'easy').map(x => `${ET.FEATS[x.kind].ico} ${ET.FEATS[x.kind].name}`)).join('<br>') || '-';
    const inc = o => o.cities.map(k => `🚉 ${esc(MAP.cities[k].name)} +${money(MAP.cities[k].traffic)}`).concat(o.contracts.map(k => `📜 ${esc(ET.CONTRACTS[k].name)} ${money(ET.CONTRACTS[k].pay)}/round`)).concat(o.feats.filter(f => f.code === 'butte').map(f => `🗿 ${esc(f.name)} +$1k`)).join('<br>') || '-';
    const o2 = overlay(`<div class="sheet" style="width:min(1180px,100%)"><h2>Compare the routes</h2><p>The next stretch toward ${esc(ro.toward)}, at today's prices and with your crews. Hexes your scouts have not seen may hide quicksand, washouts, easy grades or gold.</p><div style="overflow:auto"><table class="tbl cmp"><tr><th></th>${O.map(o => `<th style="color:${o.col}"><b class="rl" style="--c:${o.col}">${o.id}</b> ${esc(o.name)}</th>`).join('')}</tr>
      ${row('Hexes', o => `${o.len}`)}${row('Cost now', o => `<b>${money(o.cost)}</b>`)}${row('Time', o => `~${o.rounds} round${o.rounds === 1 ? '' : 's'}`)}${row('Bridges · tunnels · cuts', o => `${o.bridges} · ${o.tunnels} · ${o.cuts}`)}${row('High country', o => o.hc ? `${o.hc} hex${o.hc === 1 ? '' : 'es'}` : '-')}
      ${row('Nations', o => o.nations.map(n => `${esc(n.name)} (${n.n}, ${n.how === 'treaty' ? 'treaty' : n.how === 'passage' ? `paying ${money(n.fee)}` : n.how === 'deal' ? `about ${money(n.fee)} passage` : 'angry: force only'})`).join('<br>') || 'none')}
      ${row('Resources', res)}${row('Income on the way', inc)}${row('Town sites', o => o.townSites || '-')}${row('Hazards', o => o.hazards.map(esc).join('<br>') || '-')}
      ${row('Bonds earned', o => money(o.bond))}${row('Unscouted', o => `${o.unscouted} of ${o.len}`)}${row('Then to the goal', o => `about ${o.goLen - o.len} hexes, ${money(o.toGo)}`)}${row('', o => (o.tags || []).map(t => `<span class="pill tag">${esc(t)}</span>`).join(' '))}
      </table></div><div class="ends" id="cmpBtns"><button class="btn" data-close>Close</button></div></div>`);
    const box = o2.querySelector('#cmpBtns');
    for (const o of O) { const pa = { t: 'plan', hexes: o.hexes, name: `Route ${o.id}, ${o.name}`, stake: 12 }; const b = btn(`Choose ${o.id}`, 'brass small', () => { closeOverlay(o2); S.showRoutes = false; S.cmp = null; act(pa); }, null, !can(pa)); box.insertBefore(b, box.firstChild); }
  }
  function routeCard(id) {
    const ro = myOptions(), p = me(); if (id === 'plan') { const left = planLeft(); return el('div', '', `<button class="x" data-x aria-label="Close">✕</button><div class="kind">Your route · secret</div><h4>${esc(p && p.plan ? p.plan.name : '')}</h4><div>${left.length} hexes to go on it.</div><div class="mut">Change it from the Build tab.</div>`); }
    const o = ro && ro.opts.find(x => x.id === id); if (!o) return null;
    return el('div', '', `<button class="x" data-x aria-label="Close">✕</button><div class="kind" style="color:${o.col}">Route ${o.id}</div><h4>${esc(o.name)}</h4><div>${esc(Help.routeLine(o))}</div>${o.hazards.length ? `<div class="why">⚠ ${esc(o.hazards.join(' · '))}</div>` : ''}<div class="mut">Bonds ${money(o.bond)} · then about ${money(o.toGo)} to ${esc(ro.toward)}. Choose it in the Build tab.</div>`);
  }
  // ---- Supplies ----
  const gangsN = n => `${n} gang${n === 1 ? '' : 's'}`;
  function supplyTab(panel, st, p) {
    const route = myRoute(), need = {}; for (const g of ET.GOODS) need[g] = 0;
    for (const h of route.slice(0, 3)) { const R2 = ET.req(h, ET.season(st)); if (R2) for (const g in R2.stock) need[g] += R2.stock[g]; }
    const fuel = ET.fuelNeed(st, p.id); need.coal += fuel.coal; need.water += fuel.water; need.food += ET.foodNeed(p);
    const q = S.orderQty;
    const tbl = el('table', 'tbl'); tbl.innerHTML = '<tr><th>Goods</th><th class="n">Have</th><th class="n">Coming</th><th class="n">Need</th><th class="n">Price</th><th>Order</th></tr>';
    for (const g of ET.GOODS) {
      const tr = el('tr'); tr.innerHTML = `<td>${GOOD_ICO[g]} ${g}</td><td class="n">${p.stock[g]}</td><td class="n">${p.orders[g] || ''}</td><td class="n">${need[g] || ''}</td><td class="n">$${ET.price(st, p.id, g, false)}</td>`;
      const td = el('td'), s2 = el('span', 'step'); const minus = el('button', '', '−'), num = el('b', '', String(q[g] || 0)), plus = el('button', '', '+');
      minus.onclick = () => { q[g] = Math.max(0, (q[g] || 0) - 1); renderDock(); }; plus.onclick = () => { q[g] = (q[g] || 0) + 1; renderDock(); };
      s2.append(minus, num, plus); td.appendChild(s2); tr.appendChild(td); tbl.appendChild(tr);
    }
    panel.appendChild(tbl);
    const goods = {}; for (const g of ET.GOODS) if (q[g]) goods[g] = q[g];
    const c = ET.orderCost(st, p.id, goods, false), cr = ET.orderCost(st, p.id, goods, true), any = Object.keys(goods).length;
    const r = el('div', 'acts');
    r.appendChild(btn('Fill for 3 hexes', 'small', () => { for (const g of ET.GOODS) q[g] = Math.max(0, need[g] - p.stock[g] - (p.orders[g] || 0)); renderDock(); }, 'Order what the next three hexes of the suggested route, the supply trains and the camp need'));
    r.appendChild(btn('Clear', 'small', () => { S.orderQty = {}; renderDock(); }));
    r.appendChild(el('span', 'grow'));
    r.appendChild(btn(`Order ${money(c)}`, 'brass small', () => { act({ t: 'order', goods }); S.orderQty = {}; }, 'Arrives at the start of your next turn', !any || !can({ t: 'order', goods })));
    r.appendChild(btn(`Rush ${money(cr)}`, 'small', () => { act({ t: 'order', goods, rush: true }); S.orderQty = {}; }, 'Half again the price: arrives now', !any || !can({ t: 'order', goods, rush: true })));
    panel.appendChild(r);
    // surplus beyond what the next three hexes, the trains and the camp need sells back at half the base price
    const extra = {}; for (const g of ET.GOODS) { const x = p.stock[g] - need[g]; if (x > 0) extra[g] = x; }
    const sv = ET.sellValue(st, p.id, extra);
    if (sv > 0) { const r2 = el('div', 'acts'); r2.appendChild(el('span', 'mut', `Surplus: ${ET.fmtGoods(extra)}`)); r2.appendChild(el('span', 'grow')); r2.appendChild(btn(`Sell surplus ${money(sv)}`, 'small', () => act({ t: 'sellGoods', goods: extra }), 'The yards buy back what you will not need soon at half the base price', !can({ t: 'sellGoods', goods: extra }))); panel.appendChild(r2); }
    panel.appendChild(el('div', 'mut', `Orders arrive at the start of your next turn. Haul adds $${ET.haulExtra(st, p)}k a load (every 16 hexes from your terminal or nearest depot). Supply trains burn ${fuel.coal} coal and ${fuel.water} water a turn; short of either and half the delivery is late. The camp eats ${ET.foodNeed(p)} food at payday.`));
    // facilities
    const own = st.sites.map((s, k) => [s, k]).filter(([s]) => s.owner === p.id && s.built);
    if (own.length) panel.appendChild(el('div', 'box', '<h5>Your mills and mines</h5>' + own.map(([s, k]) => { const S2 = MAP.sites[k], F = ET.FACIL[S2.kind]; return `${F.ico} ${F.name} at ${esc(S2.name)}: ${Object.keys(F.out).map(g => F.out[g] + ' ' + g).join(', ')} a round${ET.linkedSite(st, p.id, k) ? '' : ' <b style="color:#a8382c">(not linked: lay track to it)</b>'}${s.idle ? ' (idle: upkeep unpaid)' : ''}`; }).join('<br>')));
  }
  // ---- Crews ----
  function crewTab(panel, st, p) {
    const tbl = el('table', 'tbl'); tbl.innerHTML = '<tr><th>Gang</th><th class="n">Yours</th><th class="n">Hiring hall</th><th class="n">Wage</th><th></th></tr>';
    for (const k of ET.GANGS) {
      const G = ET.GANG[k], tr = el('tr'); const org = ET.ORIGINS[k][(st.round + k.charCodeAt(0)) % ET.ORIGINS[k].length];
      tr.innerHTML = `<td>${G.ico} ${G.name}<br><small class="mut">${esc(G.does)}</small></td><td class="n"><b>${p.crew[k]}</b></td><td class="n">${st.pool[k]}<br><small class="mut">${org}</small></td><td class="n">$${ET.wageOf(p, k)}</td>`;
      const td = el('td'); td.appendChild(btn('−', 'tiny', () => act({ t: 'fire', crew: { [k]: 1 } }), 'Lay off one gang (morale -2)', !can({ t: 'fire', crew: { [k]: 1 } }))); td.appendChild(btn('+', 'tiny brass', () => act({ t: 'hire', crew: { [k]: 1 } }), `Hire one: $${ET.wageOf(p, k)}k up front`, !can({ t: 'hire', crew: { [k]: 1 } })));
      tr.appendChild(td); tbl.appendChild(tr);
    }
    panel.appendChild(tbl);
    const pay = el('div', 'box', '<h5>Pay and the camp</h5>'); const seg = el('div', 'seg');
    ET.PAY.forEach((P2, l) => { const b = btn(`${P2.name}<br><small>${P2.f}% · morale ${P2.mood > 0 ? '+' : ''}${P2.mood}</small>`, 'small', () => act({ t: 'pay', level: l }), null, l !== p.pay && !can({ t: 'pay', level: l })); b.setAttribute('aria-pressed', p.pay === l); seg.appendChild(b); });
    pay.appendChild(seg);
    const m = el('div', '', `<p style="margin:6px 0 4px">Morale <b>${p.morale}</b> (${p.morale >= 75 ? 'crews work 20% faster' : p.morale >= 50 ? 'steady' : p.morale >= 30 ? 'slow: 20% less work' : 'half pace, men desert'}). Cooks feed ${p.crew.c * 8} of your ${ET.gangCount(p)} gangs${p.crew.c * 8 >= ET.gangCount(p) ? ' well (+3 a round)' : ''}. ${p.hungry ? `<b style="color:#a8382c">The camp went ${p.hungry}% hungry.</b>` : ''}</p>`);
    pay.appendChild(m);
    const r = el('div', 'acts'); r.appendChild(btn(p.doctor ? `${p.doctorName}: dismiss` : `Hire ${p.doctorName} ($2k a round)`, 'small', () => act({ t: 'doctor', on: !p.doctor }), 'Stops camp cholera, morale +3 a round, and can visit a nation once a turn', !can({ t: 'doctor', on: !p.doctor }))); pay.appendChild(r);
    panel.appendChild(pay);
  }
  // ---- Money: the next paydays, where the money comes from and goes, and every way to raise it now ----
  const OUT_NAME = { wages: 'Wages', interest: 'Interest', upkeep: 'Mill and mine upkeep', annuity: 'Treaty annuities', cavalry: 'Cavalry', food: 'Food bought by the commissary', events: 'Floods and repairs' };
  const IN_NAME = { traffic: '🚉 City traffic', towns: '🏘️ Towns', contracts: '📜 Contracts', gold: '💰 Gold strikes', sights: '🗿 Excursions', aid: '🏛️ California aid', bonds: '🏛️ Bonds' };
  function moneyTab(panel, st, p) {
    const vw = myView(), F = ET.forecast(vw, p.id), d = F.now.dues;
    const box = el('div', 'box money'); box.id = 'moneyBox';
    const ok1 = F.now.left >= 0, ok2 = F.next.left >= 0;
    box.innerHTML = `<div class="${ok1 ? 'okbox' : 'warnbox'}">Payday at the end of this round: you need <b>${money(F.now.need)}</b>, you'll have <b>${money(F.now.have)}</b>. ${ok1 ? `${money(F.now.left)} to spare.` : `<b>${money(-F.now.left)} short</b>: raise it below, or crews walk off (two missed paydays: bankrupt).`}${F.now.inspect ? ` Calling the inspector adds ${money(F.now.inspect)}.` : ''}</div>
      <div class="${ok2 ? 'mut' : 'warnbox'}" style="margin-top:4px">The payday after: you'll need about ${money(F.next.need)} and have about ${money(F.next.have)} if nothing changes${ok2 ? '.' : ` (<b>${money(-F.next.left)} short</b>)`} · credit left: ${F.credit} loan${F.credit === 1 ? '' : 's'}</div>`;
    const inc = ET.incomeBreak(vw, p.id), cols = el('div', 'cols2');
    const tin = el('table', 'tbl'); tin.innerHTML = `<tr><th>Coming in at payday</th><th class="n"></th></tr>` + inc.map(b => `<tr><td>${b.ico} ${esc(b.label)}</td><td class="n">+${money(b.v)}</td></tr>`).join('') + (F.now.bonds ? `<tr><td>🏛️ Bonds (inspector coming)</td><td class="n">+${money(F.now.bonds)}</td></tr>` : '') + (!inc.length && !F.now.bonds ? '<tr><td class="mut">Nothing yet: link cities, sign contracts, build towns, call the inspector.</td><td></td></tr>' : '') + `<tr class="tot"><td>Total</td><td class="n">+${money(F.now.inc + F.now.bonds)}</td></tr>`;
    const tout = el('table', 'tbl'); tout.innerHTML = `<tr><th>Going out</th><th class="n"></th></tr><tr><td>👷 Wages (${ET.PAY[p.pay].name}${p.doctor ? ', the doctor' : ''})</td><td class="n">-${money(d.wages)}</td></tr>${d.interest ? `<tr><td>🏦 Interest (${p.loans} loans)</td><td class="n">-${money(d.interest)}</td></tr>` : ''}${d.upkeep ? `<tr><td>🏭 Upkeep</td><td class="n">-${money(d.upkeep)}</td></tr>` : ''}${d.annuity ? `<tr><td>🤝 Annuities</td><td class="n">-${money(d.annuity)}</td></tr>` : ''}${d.cavalry ? `<tr><td>🐎 Cavalry</td><td class="n">-${money(d.cavalry)}</td></tr>` : ''}${F.now.food ? `<tr><td>🥩 Food to buy</td><td class="n">-${money(F.now.food)}</td></tr>` : ''}<tr class="tot"><td>Total</td><td class="n">-${money(F.now.need)}</td></tr>`;
    cols.append(tin, tout); box.appendChild(cols);
    if (p.lastPay) { const L = p.lastPay, ins = Object.keys(L.inc).filter(k => L.inc[k]), outs = Object.keys(L.out).filter(k => L.out[k] && k !== 'paid'); box.appendChild(el('div', 'mut', `Last payday: ${ins.length ? ins.map(k => `${IN_NAME[k] || k} +${money(L.inc[k])}`).join(', ') : 'no income'}; ${outs.length ? outs.map(k => `${(OUT_NAME[k] || k).toLowerCase()} -${money(L.out[k])}`).join(', ') : 'nothing paid'}.`)); }
    panel.appendChild(box);
    // ways to raise money
    const wb = el('div', 'box'); wb.id = 'waysBox'; wb.appendChild(el('h5', '', 'Ways to raise money now'));
    const ways = ET.moneyWays(vw, p.id);
    for (const w of ways) {
      const ok = can(w.a), b = btn(`<span class="wi">${w.ico}</span><span class="wl">${esc(w.label)}<small>${esc(w.cost)}</small></span><b class="wg">+${money(w.gain)}<small>${esc(w.when)}</small></b>`, 'way', () => w.k === 'skim' ? confirmSheet('Skim from the contract?', `+$4k now. Each skim adds to the scandal risk: at payday a scandal breaks with chance ${((p.scandalSeen || p.scandal || 0) + 1) * 8}% (fine, shares fall, morale drops, the next inspection pays half). Only you know.`, 'Skim it', () => act(w.a)) : act(w.a), ok ? '' : why(w.a), !ok);
      wb.appendChild(b);
    }
    const r = el('div', 'acts'); r.appendChild(btn('Repay a $10k loan', 'small', () => act({ t: 'repay' }), 'Less interest at every payday', !can({ t: 'repay' }))); r.appendChild(el('span', 'grow mut', 'Every payday the bonds, contracts, towns and traffic come in; what you build now earns later.')); wb.appendChild(r);
    panel.appendChild(wb);
    // contracts in hand
    const mineC = ET.contractsOf(vw, p.id); if (mineC.length) panel.appendChild(el('div', 'box', '<h5>Your contracts</h5>' + mineC.map(([c, k]) => `${ET.CONTRACT_KIND[ET.CONTRACTS[k].kind].ico} ${esc(ET.CONTRACTS[k].name)}: ${money(ET.CONTRACTS[k].pay)} a round${c.left < 90 ? `, ${c.left} more` : ', for good'}`).join('<br>')));
    const land = st.land[p.id] || [];
    const lb = el('div', 'box', `<h5>Your land, bought quietly (${land.length})</h5>`);
    if (!land.length) lb.appendChild(el('div', 'mut', 'None. Tap any hex ahead of the track to buy it before the stakes go in: it is worth 2x when track runs next to it, 3x with track on it, 6x with a town. Land nobody builds to is worth half.'));
    for (const L of land.slice(0, 30)) { const v = ET.landValue(st, L.hex, L.paid), row = el('div', 'acts'); row.appendChild(el('span', 'grow', `${esc(ET.TERRAIN_NAME[ET.tkey(L.hex)])} ${ET.PASS[L.hex] ? '(' + esc(ET.PASS[L.hex]) + ')' : ''}: paid ${money(L.paid)}, worth <b>${money(v)}</b>`)); row.appendChild(btn('👁', 'tiny', () => { S.sel = L.hex; pushUI(); R.flyTo(L.hex, 6); })); row.appendChild(btn('Sell', 'tiny', () => act({ t: 'sellLand', hex: L.hex }), null, !can({ t: 'sellLand', hex: L.hex }))); lb.appendChild(row); }
    panel.appendChild(lb);
  }
  // ---- Towns and facilities ----
  function townsTab(panel, st, p) {
    const towns = ET.myTowns(st, p.id);
    if (!towns.length) panel.appendChild(el('div', 'mut', 'No towns yet. Tap a hex of your own track (flat ground, 3+ hexes from another town) to found one for $6k. A town sells plots while the railhead is within 6 hexes; after that it needs a depot, or two investments, or it empties out.'));
    for (const t of towns) {
      const k = st.towns.indexOf(t), inc = ET.townIncome(st, t), boom = ET.dist(t.hex, p.head) <= 6;
      const box = el('div', 'box', `<h5>${t.hub ? '★ ' : ''}${esc(t.name)} · level ${t.level}${t.hub ? ' · HUB' : ''}</h5><div>${money(inc)} a round · ${boom ? 'booming (railhead near)' : t.inv.depot || t.hub || ET.INV_KEYS.filter(x => t.inv[x]).length >= 2 ? 'holding on' : '<b style="color:#a8382c">emptying out</b>'} · worth ${money(ET.townValue(t))}</div>`);
      const r = el('div', 'acts'); for (const kind of ET.INV_KEYS) { const I = ET.INVEST[kind]; if (t.inv[kind]) { r.appendChild(el('span', 'pill', `${I.ico} ${I.name}`)); continue; } r.appendChild(btn(`${I.ico} ${I.name} $${I.cost}k`, 'tiny', () => act({ t: 'invest', town: k, kind }), I.text, !can({ t: 'invest', town: k, kind }))); }
      r.appendChild(btn(`🏡 Sell lots +${money(ET.lotValue(st, t))}`, 'tiny', () => act({ t: 'lots', town: k }), 'Auction town lots now: the town does not grow at this payday', !can({ t: 'lots', town: k })));
      r.appendChild(btn('👁', 'tiny', () => R.flyTo(t.hex, 6))); box.appendChild(r); panel.appendChild(box);
    }
    const sites = MAP.sites.map((s, k) => [s, k]).filter(([s, k]) => ET.siteVisible(st, p.id, k) && st.sites[k].owner < 0).map(([s, k]) => [s, k, ET.dist(s.hex, p.head)]).sort((a, b) => a[2] - b[2]).slice(0, 6);
    const fb = el('div', 'box', '<h5>Mills, mines and camps you could build or buy</h5>');
    for (const [s, k, dd] of sites) { const F = ET.FACIL[s.kind], c = st.sites[k].built ? s.sale : F.build, row = el('div', 'acts'); row.appendChild(el('span', 'grow', `${F.ico} ${esc(s.name)}: ${F.name}, ${Object.keys(F.out).map(g => F.out[g] + ' ' + g).join(' + ')} a round, upkeep $${F.upkeep}k · ${dd} hex${dd === 1 ? "" : "es"} away${ET.linkedSite(st, p.id, k) ? ' · linked' : ''}${s.hidden ? ' · <b>your secret find</b>' : ''}`)); row.appendChild(btn('👁', 'tiny', () => { S.sel = s.hex; pushUI(); R.flyTo(s.hex, 6); })); row.appendChild(btn(`${st.sites[k].built ? 'Buy' : 'Build'} $${c}k`, 'tiny brass', () => act({ t: 'facility', site: k }), null, !can({ t: 'facility', site: k }))); fb.appendChild(row); }
    panel.appendChild(fb);
  }
  // ---- Nations ----
  function nationsTab(panel, st, p) {
    const r0 = el('div', 'acts'); r0.appendChild(el('span', 'grow', 'The nations are not played by anyone: they answer how each line treats them.')); r0.appendChild(btn(p.cavalry ? 'Send the cavalry home' : 'Call the cavalry ($4k a round)', 'small', () => act({ t: 'cavalry', on: !p.cavalry }), 'Raid odds against you halve, but every nation whose land your track touches loses 1 mood a round', !can({ t: 'cavalry', on: !p.cavalry }))); panel.appendChild(r0);
    const order = ET.NAT.map((n, k) => [k, Math.min(...ET.NAT_HEX[k].map(h => ET.dist(h, p.head)))]).sort((a, b) => a[1] - b[1]);
    for (const [k, dd] of order) {
      const nn = ET.NAT[k], N = st.nations[k], m = N.mood[p.id], status = N.treaty[p.id] ? 'treaty' : N.passage[p.id] ? 'paying passage' : 'no agreement';
      const box = el('div', 'box', `<h5 style="color:${nn.col}">${esc(nn.name)} · ${dd} hex${dd === 1 ? "" : "es"} away</h5><div><small>${esc(nn.goal)} Leaders: ${esc(nn.leader)}.</small></div><div>Influence <b>${N.inf}</b> · mood toward you <span class="mood ${m < 0 ? 'neg' : m > 0 ? 'pos' : ''}">${m > 0 ? '+' : ''}${m}</span>${m <= -4 ? ' (they will raid)' : ''} · ${status}</div>`);
      const r = el('div', 'acts');
      r.appendChild(btn(`Treaty: $${3 * N.inf}k + $${Math.ceil(N.inf / 2)}k a round`, 'tiny brass', () => act({ t: 'treaty', nat: k }), 'Right of way across all their land except sacred places. Needs mood 0 or better.', !can({ t: 'treaty', nat: k })));
      r.appendChild(btn(`Pay passage $${1 + Math.floor(N.inf / 3)}k a hex`, 'tiny', () => act({ t: 'passage', nat: k }), 'Pay as you build on their land. Needs mood -3 or better.', !can({ t: 'passage', nat: k })));
      r.appendChild(btn('Trade: 3 food + $2k', 'tiny', () => act({ t: 'trade', nat: k }), 'Mood +2 and their influence +1', !can({ t: 'trade', nat: k })));
      if (p.doctor) r.appendChild(btn('Doctor\'s visit', 'tiny', () => act({ t: 'visit', nat: k }), 'Mood +1, once a turn, within 3 hexes', !can({ t: 'visit', nat: k })));
      r.appendChild(btn('👁', 'tiny', () => R.flyTo(ET.NAT_HEX[k][Math.floor(ET.NAT_HEX[k].length / 2)], 2.5)));
      box.appendChild(r); panel.appendChild(box);
    }
  }
  // ---- Shares and the standings ----
  function sharesTab(panel, st, p) {
    const fav = Bots.favourites(ET.view(st, p.id));
    const t = el('table', 'tbl'); t.innerHTML = `<tr><th>Line</th><th class="n">Price</th><th class="n">Market</th><th class="n">Yours</th><th class="n">Track</th><th></th></tr>`;
    for (const q of st.players) {
      const tr = el('tr', q.id === p.id ? 'me' : ''); tr.innerHTML = `<td><span style="color:${q.color}">■</span> ${esc(q.short)}${q.out ? ' (bankrupt)' : fav.includes(q.id) ? ' <small title="closest to connecting">★</small>' : ''}<br><small class="mut">${esc(q.name)}</small></td><td class="n">${money(ET.sharePrice(st, q.id))}</td><td class="n">${st.market[q.id]}</td><td class="n">${p.sh[q.id]}</td><td class="n">${q.trackN}</td>`;
      const td = el('td'); td.appendChild(btn('Buy', 'tiny brass', () => act({ t: 'buyShare', line: q.id }), null, !can({ t: 'buyShare', line: q.id }))); td.appendChild(btn('Sell', 'tiny', () => act({ t: 'sellShare', line: q.id }), '90% of the price', !can({ t: 'sellShare', line: q.id }))); tr.appendChild(td); t.appendChild(tr);
    }
    panel.appendChild(t);
    panel.appendChild(el('div', 'mut', st.opts.n === 2 ? 'The first line to reach the Pacific pays its shares their price plus $8k; the other line\'s shares are worth nothing. ★ marks the line closest now.' : 'The first east and west lines to meet pay their shares their price plus $8k; the other two lines\' shares are worth nothing. ★ marks the pair closest to meeting now. Selling your own shares raises cash but gives that upside away.'));
    const w = el('table', 'tbl'); w.innerHTML = '<tr><th>Wealth now</th><th class="n">Cash</th><th class="n">Debt</th><th class="n">Towns</th><th class="n">Shares</th><th class="n">Total</th></tr>';
    for (const q of st.players) { const W = ET.wealth(ET.view(st, p.id), q.id); w.innerHTML += `<tr class="${q.id === p.id ? 'me' : ''}"><td>${esc(q.short)}</td><td class="n">${money(q.cash)}</td><td class="n">${money(q.loans * 10)}</td><td class="n">${money(W.towns)}</td><td class="n">${money(W.shares)}</td><td class="n"><b>${q.id === p.id ? money(W.total) : '~' + money(W.total - W.land)}</b></td></tr>`; }
    panel.appendChild(w); panel.appendChild(el('div', 'mut', 'Rivals\' land is secret, so their totals leave it out.'));
  }

  // ---------- info cards: hexes, towns, cities, nations, rival lines ----------
  let cardPinned = false;
  function hexCard(h) {
    const st = S.game, p = me(), vw = myView(), k = ET.tkey(h), R2 = vw && p ? ET.reqAt(vw, h, ET.season(st), p.id) : ET.req(h, ET.season(st)), n = ET.H_N[h], sacred = ET.H_F[h] & 1, own = st.track[h] - 1;
    const city = ET.CITY_AT[h], ti = ET.townAt(st, h), site = ET.SITE_AT[h];
    let s = `<button class="x" data-x aria-label="Close">✕</button><div class="kind">${esc(ET.TERRAIN_NAME[k])}${ET.H_R[h] ? ' · ' + esc(ET.riverName(h) || ET.RIVER_NAME[ET.H_R[h]]) : ''}${ET.H_W[h] ? ' · woods' : ''}</div><h4>${city != null ? esc(MAP.cities[city].name) : ti >= 0 ? esc(st.towns[ti].name) : ET.PASS[h] ? esc(ET.PASS[h]) : esc(ET.TERRAIN_NAME[k])}</h4>`;
    s += `<div class="mut">${ET.H_E[h]} m high${ET.highCountry(h) ? ' · high country (half pace in winter)' : ''}</div>`;
    // what the land is: grade, ground, water, region, and what it holds
    if (ET.passable(h)) {
      const gr = ET.gradeOf(h), rg = ET.regionOf(h), hid = vw && p ? ET.hiddenAt(vw, h, p.id) : null, f = ET.FEAT[h], ci = ET.CONTRACT_AT[h];
      const water = ET.H_R[h] ? `${esc(ET.riverName(h) || ET.RIVER_NAME[ET.H_R[h]])} (${ET.RIVER_NAME[ET.H_R[h]]})` : f === 'shore' ? esc(ET.FEAT_NAME[h]) : ET.desert(h) ? 'none: haul it in' : 'creeks';
      s += `<div class="land"><span><i class="gdot" style="background:${GRADE_COL[gr]}"></i>Grade <b>${ET.GRADE_NAME[gr]}</b></span><span>Ground <b>${esc(ET.TERRAIN_NAME[k].toLowerCase())}${ET.H_W[h] ? ', wooded' : ''}</b></span><span>Water <b>${water}</b></span></div>`;
      if (rg) s += `<div class="mut" title="${esc(rg.text)}">Region: <b>${esc(rg.name)}</b>. ${esc(rg.text.split('.')[0])}.</div>`;
      if (f) s += `<div class="feat">${ET.FEATS[f].ico} <b>${esc(ET.FEAT_NAME[h])}</b>: ${esc(ET.FEATS[f].text)}.</div>`;
      if (hid) s += `<div class="feat hid">${ET.FEATS[hid].ico} <b>${ET.FEATS[hid].name}</b> (your scouts found it${st.pub && st.pub.includes(h) ? '; now known to all' : ', only you know'}): ${esc(ET.FEATS[hid].text)}.</div>`;
      else if (p && vw && !(vw.scouted[p.id] || []).includes(h) && !st.track[h]) s += `<div class="mut">🔭 Not scouted: quicksand, washouts, easy grades or gold may hide here.</div>`;
      if (ci != null) { const C = ET.CONTRACTS[ci], c = st.contracts && st.contracts[ci]; s += `<div class="feat">📜 <b>${esc(C.name)}</b>: ${ET.CONTRACT_KIND[C.kind].name}, ${money(C.pay)} a round${C.rounds < 90 ? ' for ' + C.rounds + ' rounds' : ' for good'} to the first line that reaches it (${money(C.fee)} to sign)${c && c.owner >= 0 ? `. <b>Signed by ${esc(st.players[c.owner].short)}.</b>` : '.'}</div>`; }
      if (ET.TOWN_SITE.has(h) && ET.CITY_AT[h] == null && ET.townAt(st, h) < 0) { const tn = MAP.townNames.find(t => t[1] === h); s += `<div class="mut">🏠 Historical town site${tn ? ` (${esc(tn[0])})` : ''}: a town founded here starts at level 2.</div>`; }
    }
    if (ti >= 0) { const t = st.towns[ti], o = st.players[t.owner]; s += `<div style="margin-top:4px"><b>${t.dead ? 'Ghost town' : t.hub ? 'Hub town' : 'Town'}</b> of the ${esc(o ? o.lname : '')} · Level ${t.level} · ${money(ET.townIncome(st, t))} a round</div><div class="req">${ET.INV_KEYS.filter(x => t.inv[x]).map(x => `<span>${ET.INVEST[x].ico} ${ET.INVEST[x].name}</span>`).join('') || '<span class="mut">no buildings yet</span>'}</div>`; }
    if (R2 && !st.track[h]) {
      s += `<div class="req">${['G', 'L', 'B', 'X'].filter(q => R2[q]).map(q => `<span>${{ G: 'grade', L: 'lay', B: 'bridge', X: 'blast' }[q]} ${R2[q]}</span>`).join('')}${Object.keys(R2.stock).filter(g => R2.stock[g]).map(g => `<span class="${p && p.stock[g] < R2.stock[g] ? 'miss' : ''}">${GOOD_ICO[g]} ${R2.stock[g]} ${g}</span>`).join('')}</div>`;
      const cb = p && vw ? ET.costBreak(vw, p.id, h) : null;
      if (cb) { const WN = { G: 'grading', B: 'bridge work', X: 'blasting', L: 'laying' }; s += `<table class="cost">${cb.work.map(x => `<tr><td>${WN[x.k]} ${x.n} pts</td><td class="n">$${+x.d.toFixed(1)}k</td></tr>`).join('')}${cb.kit.map(x => `<tr><td>${GOOD_ICO[x.g]} ${x.n} ${x.g} × $${x.pr}k</td><td class="n">$${x.d}k</td></tr>`).join('')}${cb.nat.fee ? `<tr><td>passage to the ${esc(cb.nat.name)}</td><td class="n">$${cb.nat.fee}k</td></tr>` : ''}<tr class="tot"><td>To build, about</td><td class="n">$${cb.total}k</td></tr><tr class="bond"><td>Bond after inspection</td><td class="n">+$${cb.bond}k</td></tr></table>`; }
      s += `<div class="mut">${R2.parts.length ? esc(R2.parts.join(', ')) + '. ' : ''}${R2.notes.length ? esc(R2.notes.join('; ')) + '.' : ''}</div>`;
    } else if (R2) s += `<div class="mut">Bond $${ET.bondOf(S.game, h)}k a hex.</div>`;
    else s += `<div class="mut">Track can't go here.</div>`;
    if (n) { const N = st.nations[n - 1], nn = ET.NAT[n - 1]; s += `<div class="${sacred ? 'why' : ''}" style="margin-top:5px"><b style="color:${nn.col}">${esc(nn.name)} land</b>${sacred ? ': sacred. No treaty covers it.' : ''}${p ? ` · mood toward you ${N.mood[p.id] > 0 ? '+' : ''}${N.mood[p.id]} · ${N.treaty[p.id] ? 'you have a treaty' : N.passage[p.id] ? `you pay $${1 + Math.floor(N.inf / 3)}k a hex` : 'no agreement'}` : ''}</div>`; }
    if (own >= 0) s += `<div>Track of the <b style="color:${st.players[own].color}">${esc(st.players[own].lname)}</b></div>`;
    const stakes = st.players.filter(q => st.survey[q.id].includes(h) && !st.track[h]); if (stakes.length) s += `<div>Survey stakes: ${stakes.map(q => `<b style="color:${q.color}">${esc(q.short)}</b>`).join(', ')}</div>`;
    if (city != null) { const c = MAP.cities[city], linked = st.players.filter(q => ET.touchesOwn(st, q.id, c.hex)); s += `<div class="good">A city: traffic worth $${c.traffic}k a round to every line that reaches it${linked.length ? ' (now: ' + linked.map(q => esc(q.short)).join(', ') + ')' : ''}.</div>`; }
    if (site != null && ET.siteVisible(st, p ? p.id : null, site)) { const S2 = MAP.sites[site], F = ET.FACIL[S2.kind], o = st.sites[site].owner; s += `<div style="margin-top:4px">${F.ico} <b>${esc(S2.name)}</b>: ${F.name} site (${Object.keys(F.out).map(g => F.out[g] + ' ' + g).join(' + ')} a round)${st.sites[site].built ? o >= 0 ? `, owned by ${esc(st.players[o].short)}` : `, built, for sale at $${S2.sale}k` : ''}${S2.hidden ? ' · <b>your secret find</b>' : ''}</div>`; }
    if (p) { const L = (st.land[p.id] || []).find(q => q.hex === h); if (L) s += `<div class="good">Your land: paid ${money(L.paid)}, worth ${money(ET.landValue(st, h, L.paid))}.</div>`; else if (ET.passable(h) && !ET.trackNear(st, h)) s += `<div class="mut">Land here: ${money(ET.landPrice(st, h))} (secret purchase)</div>`; }
    s += '<div class="acts" data-acts></div>';
    const box = el('div', '', s);
    const acts = box.querySelector('[data-acts]');
    if (p && myTurn() && S.game.turn.step === 'act') {
      const add = (label, a, cls, title) => { const ok = can(a); if (!ok && !cls) return; acts.appendChild(btn(label, 'small ' + (cls || ''), () => { act(a); hideCard(); }, title || (ok ? '' : why(a)), !ok)); };
      if (p.job && p.job.hex === h) add('Work this hex', { t: 'build', hex: h }, 'brass');
      else if (!p.job && !st.track[h] && ET.NBR[h].some(j => st.track[j] === p.id + 1)) {
        const a = { t: 'build', hex: h }; const e = ET.check(st, p.id, a);
        if (!e) add('Lay track here', a, 'brass');
        else { const a2 = { t: 'build', hex: h, buy: true }; if (can(a2)) add(`Rush the stock and build ($${ET.orderCost(st, p.id, ET.missingFor(st, p.id, R2), true)}k)`, a2, 'brass'); const pm = ET.permit(st, p.id, h); if (!pm.ok) { const a3 = { t: 'build', hex: h, force: true }; if (can(a3) || can(Object.assign({ buy: true }, a3))) acts.appendChild(btn('Force it through', 'small', () => confirmSheet('Force the track through?', `The ${ET.NAT[pm.nat].name} have not agreed. Their mood toward you falls ${pm.sacred ? 'by 6, and every nation\'s by 2' : 'by 2'}, and raids will follow.`, 'Force it', () => { act(can(a3) ? a3 : Object.assign({ buy: true }, a3)); hideCard(); }))); } if (!can(a2)) acts.appendChild(el('div', 'why', esc(e))); }
      }
      if (can({ t: 'survey', hex: h })) add(`Survey (${ET.highCountry(h) ? 2 : 1} of ${st.turn.sp})`, { t: 'survey', hex: h });
      if (can({ t: 'town', hex: h })) add('Found a town ($6k)', { t: 'town', hex: h }, 'brass');
      if (can({ t: 'buyLand', hex: h })) add(`Buy the land quietly (${money(ET.landPrice(st, h))})`, { t: 'buyLand', hex: h }, '', 'Secret: only you see it. Worth more when track arrives.');
      const L = (st.land[p.id] || []).find(q => q.hex === h); if (L) add(`Sell the land (${money(ET.landValue(st, h, L.paid))})`, { t: 'sellLand', hex: h });
      if (site != null && can({ t: 'facility', site })) add(`${st.sites[site].built ? 'Buy' : 'Build'} the ${ET.FACIL[MAP.sites[site].kind].name} ($${st.sites[site].built ? MAP.sites[site].sale : ET.FACIL[MAP.sites[site].kind].build}k)`, { t: 'facility', site }, 'brass');
    }
    return box;
  }
  function townCard(k) {
    const st = S.game, t = st.towns[k], o = st.players[t.owner], p = me();
    return el('div', '', `<button class="x" data-x aria-label="Close">✕</button><div class="kind">${t.dead ? 'Ghost town' : t.hub ? 'Hub town' : 'Town'} of the ${esc(o ? o.lname : '')}</div><h4>${esc(t.name)}</h4><div>Level ${t.level} · ${money(ET.townIncome(st, t))} a round · worth ${money(ET.townValue(t))}</div><div class="req">${ET.INV_KEYS.map(x => `<span class="${t.inv[x] ? '' : 'miss'}" style="${t.inv[x] ? '' : 'opacity:.45'}">${ET.INVEST[x].ico} ${ET.INVEST[x].name}</span>`).join('')}</div><div class="mut">${t.dead ? 'Abandoned.' : ET.dist(t.hex, o.head) <= 6 ? 'Booming: the railhead is near.' : t.inv.depot || t.hub || ET.INV_KEYS.filter(x => t.inv[x]).length >= 2 ? 'Holding on since the railhead left.' : 'Emptying out since the railhead left.'} Hub at level 4 with 3 investments.</div>${p && t.owner === p.id ? '<div class="mut">Invest from the Towns tab.</div>' : ''}`);
  }
  function nationCard(k) {
    const st = S.game, nn = ET.NAT[k], N = st.nations[k], p = me();
    return el('div', '', `<button class="x" data-x aria-label="Close">✕</button><div class="kind">A nation · not played by anyone</div><h4 style="color:${nn.col}">${esc(nn.name)}</h4><div>${esc(nn.goal)}</div><div class="mut">Leaders: ${esc(nn.leader)}</div><div style="margin-top:5px">Influence <b>${N.inf}</b> of 10 · ${ET.NAT_HEX[k].length} hexes of homeland</div><table class="tbl">${st.players.map(q => `<tr><td><span style="color:${q.color}">■</span> ${esc(q.short)}</td><td class="n mood ${N.mood[q.id] < 0 ? 'neg' : N.mood[q.id] > 0 ? 'pos' : ''}">${N.mood[q.id] > 0 ? '+' : ''}${N.mood[q.id]}</td><td>${N.treaty[q.id] ? 'treaty' : N.passage[q.id] ? 'passage' : ''}</td></tr>`).join('')}</table><div class="mut">At mood -4 or worse they raid a line that reaches their land.${p ? ' Deal with them from the Nations tab.' : ''}</div>`);
  }
  function lineCard(pid) {
    const st = S.game, q = st.players[pid], d = ET.dues(st, pid), stakes = st.survey[pid].filter(h => !st.track[h]).length;
    const recent = st.log.filter(l => l.priv == null && l.text.startsWith(q.short)).slice(-5).map(l => `<li>${esc(l.text)}</li>`).join('');
    return el('div', '', `<button class="x" data-x aria-label="Close">✕</button><div class="kind">${q.dir === 'E' ? 'Building west from' : 'Building east from'} ${esc(q.from)}${q.out ? ' · BANKRUPT' : ''}</div><h4 style="color:${q.color}">${esc(q.lname)}</h4><div class="mut">${esc(q.name)}${q.bot ? ' (a bot: personality secret until the end)' : ''}</div><div class="req"><span>🛤️ ${q.trackN} hexes</span><span>💰 ${money(q.cash)}</span><span>🏦 ${q.loans} loan${q.loans === 1 ? "" : "s"}</span><span>👷 ${ET.gangCount(q)} gangs</span><span>🙂 morale ${q.morale}</span><span>📈 ${money(ET.sharePrice(st, pid))}</span><span>🏘️ ${ET.myTowns(st, pid).length} town${ET.myTowns(st, pid).length === 1 ? "" : "s"}</span><span>🧭 ${stakes} stakes ahead</span></div><div class="mut">Payday dues about ${money(d.total)}.</div>${recent ? `<h5 style="margin:6px 0 2px">Lately</h5><ul style="margin:0;padding-left:18px">${recent}</ul>` : ''}`);
  }
  function cityCard(k) { return hexCard(MAP.cities[k].hex); }
  function showCard(node, sx, sy, pin) {
    const c = $('#card'); c.innerHTML = ''; c.appendChild(node); c.classList.remove('hidden'); cardPinned = !!pin;
    const x = c.querySelector('[data-x]'); if (x) x.onclick = () => hideCard();
    const st = $('#stage').getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight;
    let left, top; if (sx == null || innerWidth < 600) { left = (st.width - w) / 2; top = Math.max(50, st.height - h - 60); } else { left = sx + 18; top = sy - h / 2; if (left + w > st.width - 60) left = sx - w - 18; }
    c.style.left = Math.max(6, Math.min(st.width - w - 6, left)) + 'px'; c.style.top = Math.max(46, Math.min(st.height - h - 6, top)) + 'px';
  }
  function hideCard() { $('#card').classList.add('hidden'); cardPinned = false; if (S.sel != null) { S.sel = null; pushUI(); } }
  function cardFor(hit) {
    if (!hit || !S.game) return null;
    if (hit.kind === 'route') return routeCard(hit.id); if (hit.kind === 'town') return townCard(hit.id); if (hit.kind === 'nation') return nationCard(hit.id); if (hit.kind === 'line') return lineCard(hit.id); if (hit.kind === 'city') return cityCard(hit.id);
    if (hit.hex != null) return hexCard(hit.hex); return null;
  }
  function onHover(hit, sx, sy) { if (cardPinned) return; if (!hit) { if (!$('#card').classList.contains('hidden')) $('#card').classList.add('hidden'); return; } const n = cardFor(hit); if (n) showCard(n, sx, sy, false); }
  function onTap(hit, sx, sy, touch, longPress) {
    if (!S.game) return; if (!hit) { hideCard(); return; }
    const h = hit.hex != null ? hit.hex : hit.kind === 'city' ? MAP.cities[hit.id].hex : null;
    if (hit.kind === 'route' && hit.id !== 'plan') { S.cmp = S.cmp === hit.id ? null : hit.id; if (S.tab !== 'build') { S.tab = 'build'; renderTabs(); } renderDock(); pushUI(); }
    else if (h != null && hit.kind !== 'line' && hit.kind !== 'nation') { S.sel = h; pushUI(); }
    const n = cardFor(hit); if (n) showCard(n, sx, sy, true);
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#stage') && !e.target.closest('#overlayRoot')) { if (!$('#card').classList.contains('hidden')) hideCard(); } }, true);

  // ---------- the town deck, auctions, payday ----------
  function maybeSheets() {
    const st = S.game; if (!st || st.phase !== 'play' || !R || R.busy() || pausedNow()) return;
    const a = ET.actor(st); if (a < 0 || !mine(a)) return;
    if (st.turn.step === 'card' && st.card && S.cardShownFor !== st.gid + ':' + st.v) { S.cardShownFor = st.gid + ':' + st.v; townCardSheet(); }
    if (st.turn.step === 'auction' && S.auctionShown !== st.gid + ':' + st.v) { S.auctionShown = st.gid + ':' + st.v; auctionSheet(); }
  }
  function townCardSheet() {
    document.querySelectorAll('#overlayRoot .overlay').forEach(o2 => { if (o2.querySelector('#copts')) o2.remove(); }); // never two card sheets
    const st = S.game, p = me(), C = ET.CARDS[st.card.k], opts = ET.cardOpts(st, p.id);
    const o = overlay(`<div class="sheet"><div class="tcard"><div class="ico">${C.ico}</div><h2>${esc(C.name)}</h2><p style="margin:0">${esc(C.text)}</p></div><div class="wide" id="copts"></div><p class="note" style="margin-top:8px">Town night at the end of track: the tent town follows the railhead.</p></div>`, true);
    const box = o.querySelector('#copts');
    opts.forEach((op, k) => { const b = el('button', '', `${esc(op.label)}<small>${esc(op.sub || '')}</small>`); b.disabled = !op.ok; b.onclick = async () => { closeOverlay(o); await commit(p.id, { t: 'card', opt: k }); }; box.appendChild(b); });
    Snd.card();
  }
  function auctionSheet() {
    const st = S.game, p = me(), A = st.auction; const bids = {};
    const o = overlay(`<div class="sheet"><h2>Sealed-bid auction</h2><p>A bankrupt line's assets are for sale. Bid in secret: the highest bid at or over the minimum wins each lot. You have ${money(p.cash)}.</p><table class="tbl" id="lots"></table><div class="ends"><button class="btn" id="noBid">Pass</button><button class="btn go" id="sendBid">Send sealed bids</button></div></div>`, true);
    const t = o.querySelector('#lots'); t.innerHTML = '<tr><th>Lot</th><th class="n">Value</th><th class="n">Min</th><th>Your bid</th></tr>';
    A.lots.forEach((L, k) => { const tr = el('tr'); tr.innerHTML = `<td>${esc(L.name)}</td><td class="n">${money(L.value)}</td><td class="n">${money(L.min)}</td>`; const td = el('td'), inp = el('input', 'field'); inp.type = 'number'; inp.min = 0; inp.step = 1; inp.value = ''; inp.style.width = '90px'; inp.style.padding = '6px'; inp.oninput = () => { const v = Math.max(0, Math.floor(+inp.value || 0)); if (v) bids[k] = v; else delete bids[k]; }; td.appendChild(inp); tr.appendChild(td); t.appendChild(tr); });
    o.querySelector('#noBid').onclick = () => { closeOverlay(o); commit(p.id, { t: 'bid', bids: {} }); };
    o.querySelector('#sendBid').onclick = async () => { const e = ET.check(S.game, p.id, { t: 'bid', bids }); if (e) { toast(e); return; } closeOverlay(o); commit(p.id, { t: 'bid', bids }); };
  }
  function auctionToast(e) { const st = S.game; for (const r of e.res || []) toast(r.pid == null ? `No bid for ${r.name}.` : `${st.players[r.pid].short} wins ${r.name} for ${money(r.v)}.`); }
  function paydayToast() { const st = S.game, p = me(); if (!st || !p || p.out) return; toast(`Payday: ${p.short} has ${money(p.cash)} after wages${p.lastIncome ? `; income ${money(p.lastIncome)}` : ''}. Morale ${p.morale}.`); }

  // ---------- banners, sheets, toasts ----------
  function banner(text, sub, color) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.borderColor = color || 'var(--brass)'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3600); }
  function menu() {
    const on = S.mode === 'online', live = S.game && S.game.phase !== 'over';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: <b>${fastBots() ? 'on' : 'off'}</b> <small>${fastBots() ? 'the others move quickly' : 'see each pick, target and the work'}</small></button><button id="mCoach">💡 Advice line: <b>${coachOn() ? 'on' : 'off'}</b> <small>a hint in the dock about what to do next</small></button><button id="mSuggest">Suggested route: <b>${suggestOn() ? 'on' : 'off'}</b> <small>light up the line the Engineer would take (advice only)</small></button>${live ? '<button id="mTour">▶ Guided tour <small>ten short steps on the real board</small></button>' : ''}${live ? `<button id="mPause">⏸ Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button>` : ''}<button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('et:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on.' : "Fast bots off: you'll see each pick, target and the work."); };
    o.querySelector('#mCoach').onclick = () => { store.set('et:coach', !coachOn()); closeOverlay(o); renderCoach(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    o.querySelector('#mSuggest').onclick = () => { store.set('et:suggest', !suggestOn()); closeOverlay(o); renderDock(); pushUI(); toast(suggestOn() ? 'Suggested route on: a pale line shows the Engineer\'s way. It never picks for you.' : 'Suggested route off.'); };
    const mt = o.querySelector('#mTour'); if (mt) mt.onclick = () => { closeOverlay(o); startTour(); };
    if (live) { o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); }; o.querySelector('#mLeave').onclick = () => { closeOverlay(o); toast(on ? 'Rejoin from Continue on the start screen.' : 'Saved. Pick it up from Continue.'); leaveGame(); }; }
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this game for good?' : 'End this game?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) Saves.forgetRoom(S.room.code); else Saves.clearLocal(); S.game = null; leaveGame(); }); };
  }
  function maybeOver() {
    const st = S.game; if (!st || st.phase !== 'over' || S.overShown) return;
    if (R && R.busy()) return;
    S.overShown = true; setTimeout(gameOver, 600 * (window.ET_TEST_SPEED || 1));
  }
  function gameOver() {
    const st = S.game; if (!st) return; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const v = S.viewer, win = st.winLines || [], iWin = v != null && st.winner === v;
    const head = st.why === 'spike' ? 'The golden spike' : st.why === 'pacific' ? 'The Pacific!' : st.why === 'deadline' ? "Congress's deadline" : st.why === 'bankrupt' ? 'Bankrupt' : 'The race ends';
    const lines = win.length ? win.map(l => `<b style="color:${st.players[l].color}">${esc(st.players[l].lname)}</b>`).join(' and ') : 'no line';
    const rows = st.final.map((f, i) => { const q = st.players[f.pid]; return `<tr class="${f.pid === v ? 'me' : ''}"><td>${i + 1}. <span style="color:${q.color}">■</span> ${esc(q.name)}<br><small class="mut">${esc(q.lname)}${q.out ? ' · bankrupt' : win.includes(q.id) ? ' · winning line' : ''}</small></td><td class="n">${money(f.cash)}</td><td class="n">${money(f.land + f.grant)}</td><td class="n">${money(f.towns + f.facil)}</td><td class="n">${money(f.shares)}</td><td class="n">${f.debt + f.bonds ? '-' + money(f.debt + f.bonds) : money(0)}</td><td class="n"><b>${money(f.total)}</b></td></tr>`; }).join('');
    const who = st.players.filter(q => q.bot && q.persona).map(q => `<li><b style="color:${q.color}">${esc(q.name)}</b> (${esc(q.short)}) was <b>${ET.PERSONAS[q.persona].name}</b>: ${esc(ET.PERSONAS[q.persona].blurb)}</li>`).join('');
    const lands = st.players.map(q => { const L = st.land[q.id] || []; if (!L.length) return ''; let v2 = 0, paid = 0; for (const x of L) { v2 += ET.landValue(st, x.hex, x.paid, true); paid += x.paid; } return `<li><b style="color:${q.color}">${esc(q.short)}</b> held ${L.length} parcel${L.length === 1 ? '' : 's'} bought for ${money(paid)}, worth ${money(v2)} at the end.</li>`; }).join('');
    const o = overlay(`<div class="sheet" style="width:min(720px,100%)"><div class="big2" style="color:#7a2a14;text-align:center">${esc(head)}</div><p style="text-align:center">${st.why === 'spike' ? `${lines} meet: $30k each from the government, and their shares pay their price plus $8k. The other lines' shares are worthless.` : st.why === 'pacific' ? `${lines} reaches the Pacific: $30k from the government, and its shares pay their price plus $8k.` : st.why === 'derelict' ? `${lines} joins the bankrupt line's abandoned track and takes the whole route.` : st.why === 'deadline' ? `Nobody connected in time. Congress names ${lines} the winning ${win.length > 1 ? 'pair' : 'line'}.` : st.why === 'bankrupt' ? `${lines} has the race to itself.` : ''} ${iWin ? '<b>You are the richest: you win.</b>' : `<b>${esc(st.players[st.winner].name)}</b> ends the richest.`}</p>
      <div style="overflow:auto"><table class="tbl endtbl"><tr><th>Wealth</th><th class="n">Cash</th><th class="n">Land</th><th class="n">Towns</th><th class="n">Shares</th><th class="n">Debts</th><th class="n">Total</th></tr>${rows}</table></div>
      ${lands ? `<h3>The secret land, revealed</h3><ul>${lands}</ul>` : ''}
      ${who ? `<h3>Who you fought</h3><ul>${who}</ul>` : ''}
      <div class="ends" style="justify-content:center" id="overBtns"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ''), t); b.onclick = fn; box.appendChild(b); };
    add('See the map', () => closeOverlay(o));
    if (S.mode === 'local') { add('Play again', () => { closeOverlay(); const s = S.setup || { players: st.players.map(p => ({ name: p.name, bot: p.bot })), len: st.opts.len }; startLocal(Object.assign({}, s, { players: s.players.map(p => Object.assign({}, p, { persona: null })) }), true); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; leaveGame(); }); }
    else { if (isHost()) add('New game with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; }); }, true); add('Leave room', () => { closeOverlay(); if (S.room) Saves.forgetRoom(S.room.code); S.game = null; leaveGame(); }); }
    if (iWin) Snd.win(); else Snd.lose();
    report(st);
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const firstHuman = st.players.find(p => !p.bot), place = {}; st.final.forEach((f, i) => { place[f.pid] = i + 1; });
    const players = st.players.map(p => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (!p.bot && firstHuman && p.id === firstHuman.id ? ME : null), bot: p.bot, local: mine(p.id), place: place[p.id], won: p.id === st.winner, score: st.final.find(f => f.pid === p.id).total }));
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : 'bots', rounds: st.round, players };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function rules() {
    const live = S.game && S.game.phase === 'play' && me();
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      <p>It is 1864. Congress pays railroads by the mile to cross the West. You run one railroad: lay track hex by hex across plains, rivers, badlands, the Rockies, the Great Basin and the Sierra, and race the others. You will always be short of money.</p>
      ${live ? '<div class="ends" style="justify-content:flex-start;margin:0 0 8px"><button class="btn small brass" id="rTour">▶ Take the guided tour</button></div>' : ''}
      <h3>1. Your railhead and line</h3><p>Your line runs from its terminal (Omaha, Kansas City, Sacramento or Stockton) to <b>end of track</b>, the railhead with its work train and camp. 🚂 brings the camera there. Your turn: deliveries arrive, you answer a <b>town card</b> from the tent town, then do anything in any order, and <b>End turn</b>.</p>
      <h3>2. Supplies</h3><p>Every hex takes a track kit (2 rails, 2 ties, 1 spikes) plus what the land needs: timber for bridges and trestles, powder for cuts and tunnels, water in the desert. <b>Order</b> for next turn, or <b>rush</b> it now at half again the price. The further from your terminal or a depot town, the dearer the haul. Supply trains burn coal and water.</p>
      <h3>3. Workers and morale</h3><p>Graders, layers, bridge gangs and blasters each do 2 points of work a round, times the morale rate (75+ is 20% faster, under 50 slower, under 30 they desert). Cooks, surveyors and guards help. Pay, food, a doctor and churches keep morale up; one shared hiring hall serves every line.</p>
      <h3>4. Surveying and choosing a route</h3><p>The Build tab shows <b>2 to 4 route choices</b> (lettered lines A to D on the map) for the next stretch: cheap and long, short and steep, past a city, round a nation, by a spring or a coal seam. Each shows its hexes, cost, time with your crews, bridges and tunnels, nations, resources, income on the way, hazards and what is left to the goal; <b>Compare all</b> lays them side by side. 🔭 <b>Scout</b> one (${ET.SCOUT_SP} survey points) to map ${ET.SCOUT_R} hexes round it and find what the maps don't show: quicksand, washout channels, easy grades, a gold strike. <b>Choose</b> one to commit (secret) and stake its first hexes. You must survey a hex before you build it, and stakes are public, so rivals guess your route from them and buy land ahead; stake a decoy to fool them. The <b>suggested route</b> (☰) is only advice: it is off unless you turn it on.</p>
      <h3>5. Laying track, and the land</h3><p>Tap <b>Build</b> on a surveyed hex next to your track. Hover or tap any hex for its card: <b>grade</b> (flat, rolling, broken, hills, mountain: more grading each step up), <b>ground</b>, <b>water</b> (creek, river, lake shore: rivers need bridges), what it holds, and the <b>cost breakdown</b> against the <b>bond</b> it earns. The regions build differently: <b>the Plains</b> are fast and cheap but timber costs more and the plains nations raid; <b>the Rockies</b> are slow and costly but have coal and big bonds; <b>the Great Basin</b> has easy grades and no water; <b>the Sierra</b> means tunnels and deep snow, with timber at hand. Features near your track help: ⚫ coal seams, 🌲 timber stands, 💧 springs and 🐝 Mormon farms add supplies every turn; ♨️ hot springs and ⛪ missions lift morale; 🏰 forts deter raids; 🏪 trading posts let you trade without food; 🧱 quarries save bridge timber; 🗿 landmarks bring excursion traffic. In winter the high country works at half pace and blizzards can snow it in; spring floods can take out river bridges.</p>
      <h3>6. Payday</h3><p>After everyone's turn: income comes in, then interest, wages, upkeep, annuities and the cavalry go out. <b>Miss a payday and a third of your crews walk off; miss two in a row and you are bankrupt</b>: your assets are auctioned and your shares are worthless. A line stuck at its credit limit, broke, that lays no track for 6 paydays is foreclosed (you are warned a payday ahead). The Money tab tells you whether you will make this payday and the next.</p>
      <h3>7. Making money</h3><p><b>Bonds:</b> call the inspector and Congress pays a bond for every new hex at payday ($17k on the plains, $23k in hills, $31k in the mountains, $39k a tunnel; a graded mountain hex pays two thirds in advance). <b>Traffic</b> from every city your track reaches. <b>Contracts</b> 📜: the first line to reach a mine, cattle pens, a tie camp or a city can sign for ore, cattle, timber, mail or passengers that pay every round. <b>Gold strikes</b> found by your scouts pay boomtown traffic. <b>Towns</b> sell plots while the railhead is near; <b>town lots</b> can be auctioned for cash (the town skips growing). <b>Land</b> bought ahead is worth 2x beside the track, 3x under it, 6x under a town. <b>Grant land</b> (2 sections a hex), <b>surplus stock</b>, <b>loans</b>, <b>shares</b> and <b>skimming</b> raise cash now, each at a price. West lines get California aid in the first half.</p>
      <h3>8. Towns and hubs</h3><p>Found towns on your track (flat ground, 3+ hexes apart; a historical town site starts at level 2). They boom while your railhead is within 6 hexes, then empty out unless you invest: church, doctor, water tower, fort, depot, newspaper. Level 4 with 3 investments makes a <b>hub</b>: +$4k a round, share price +2, more credit. Fire, disease, drought and raids knock towns down.</p>
      <h3>9. The nations</h3><p>Lakota, Cheyenne, Arapaho, Kiowa, Pawnee, Shoshone, Ute, Goshute, Paiute and Washoe each hold their homeland. <b>Deal before you build</b> on their land: a treaty, pay for passage, or trade. You can force it, but their mood falls and they will raid your railhead, camps, towns and supply trains. Sacred places are covered by no treaty.</p>
      <h3>10. The race and winning</h3><p><b>Four railroads:</b> the first east and west lines to meet drive the golden spike: $30k each from the government and their shares pay their price plus $8k; the other lines' shares are worth nothing. <b>Two railroads:</b> the first to reach the Pacific wins the race. Either way the <b>richest player</b> wins: cash, land, towns, mills, grant land and every share you hold, less $10k a loan.</p>
      <h3>Help on screen</h3><p>The <b>💡 line</b> in the dock suggests a next move (turn it off in ☰). The <b>guided tour</b> walks through all this on the real board (☰ or the button above). Every other line's move plays step by step: tap the map to skip a step, <b>Skip ▸▸</b> for the rest, or turn on <b>Fast bots</b> in ☰.</p>
      <h3>Camera</h3><p>Drag to turn the map, pinch or scroll to zoom, two fingers or right-drag to pan. 🚂 goes to your railhead, 🗺️ shows everything, 🏕️ shows or hides the nations' lands. Hover or tap anything for its card.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(o); startTour(); };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = [...document.querySelectorAll('#overlayRoot .overlay')].pop(); if (o && !o.querySelector('#copts') && !o.querySelector('#lots')) closeOverlay(o); else hideCard(); } });
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  window.__et = { S, ET, Bots, Help, commit, refresh, onState, pause, ME, get R() { return R; }, hexCard, showCard, hideCard, myRoute, myOptions, myView, startTour, endTour, compareSheet, renderDock, renderTabs, pushUI };
})();
