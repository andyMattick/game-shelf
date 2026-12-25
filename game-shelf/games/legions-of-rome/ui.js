/* Legions of Rome: setup, online rooms, the move / battle / buy tablet, bots and the score pad report. */
(function () {
  'use strict';
  const LR = window.LR, Snd = window.LRSound, Net = window.GameNet, RND = window.LRRender, ART = window.LRArt, Help = window.LRHelp;
  const P = LR.P, SEA = LR.SEA;
  const GAME_ID = 'legions-of-rome';
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const COLOR = i => LR.COLORS[i].hex;
  const icons = {}; const icon = (kind, color, size) => { const k = kind + color + (size || 60); return icons[k] || (icons[k] = RND.icon(kind, color, size || 60)); };
  const SEASON_ICON = ['🌱', '☀️', '🍂', '❄️'];

  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = { seq: null, mode: null, game: null, room: null, doc: null, viewer: null, sel: null, leader: null, take: null, galley: null, buy: null, roadFrom: null, retreating: false, acting: false, botT: null, overShown: false, reported: false, lastTurnKey: null, bv: null,
    // the game explains itself (help.js): the tour, the money counters' beats, "while you were away", the intents cache
    tour: null, seenSeq: 0, seenGid: null, away: null, hud: { gold: null, income: null }, hold: { gold: 0, income: 0 }, ticking: { gold: 0, income: 0 }, flowLog: [], vCache: null, iCache: null, intentShow: null };
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Marcus').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  $('#myName').addEventListener('change', () => { if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  // the rules options ("updates" to the classic rules)
  const OPTS = [
    ['weather', 'Weather', 'Seasons, storms at sea, snow and mud.'],
    ['bigBattles', 'Big battles', 'Every unit rolls each round. Faster fights.'],
    ['richStart', 'Rich start', `${LR.RICH.gold} talents and a bigger army to begin.`],
    ['noInflation', 'No inflation', 'Prices never double or triple.'],
    ['arena', 'Arena battles', 'Land battles move to a battlefield: every charge, volley and rout.'],
    ['simul', 'Simultaneous orders', 'Everyone buys and gives orders at the same time, in secret. Then all the armies move together.'],
    ['olympics', 'Olympics', 'Every 4 years (year 4, 8…) the war stops for the Games: send troops to compete for medals and prizes.'],
    ['resources', 'Resources', 'Dig wood and stone from mines. Workers carry it home, and it makes galleys, catapults, cities and walls cheaper.']
  ];
  // sieges: in normal turns too since Dec 5, 2026 (Andy: "I thought the sieges would replace that"). Only with
  // simultaneous orders: the timer on the last Caesar still deciding (DESIGN.md)
  const SIM_OPTS = [['sieges', 'Sieges', 'A defended city is attacked only by siege: the defenders fire first. Attackers can dig in and trap them.']];
  const TIMERS = [0, 30, 60, 90];
  // how the war ends (Andy, Nov 29): the last Caesar standing, or a war of N years scored in victory points.
  // It replaces the old "short war" (20 rounds) switch; a saved choice of that switch becomes a 5-year war.
  const WAR_YEARS = [0, 3, 5, 8];
  const opts = (() => { const o3 = store.get('lr:opts3', null); if (o3) return Object.assign({ weather: true, bigBattles: false, richStart: false, noInflation: false, years: 5, arena: true, simul: false, sieges: false, timer: 60, olympics: true }, o3); const o2 = store.get('lr:opts2', {}); const o = Object.assign({ weather: true, bigBattles: false, richStart: false, noInflation: false, arena: true, olympics: true }, o2); o.years = o2.roundLimit === 0 ? 0 : 5; delete o.roundLimit; return o; })();
  const saveOpts = () => store.set('lr:opts3', opts);
  function renderOpts() {
    const box = $('#optPick'); box.innerHTML = '';
    const war = el('div', 'warLen', `<span class="wl">How the war ends</span><div class="wlb">${WAR_YEARS.map(y => `<button class="btn small" data-y="${y}" aria-pressed="${opts.years === y}">${y ? y + ' years' : 'Last Caesar'}</button>`).join('')}</div><small>${opts.years ? `A war of ${opts.years} years (${opts.years * 4} rounds). Then the most <b>victory points</b> wins: land, cities, walls, roads, generals, home, triumphs. Capturing every rival Caesar still wins at once.` : 'Fight until only one Caesar is left (the classic rules).'}</small>`);
    war.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { opts.years = +b.dataset.y; saveOpts(); renderOpts(); });
    box.appendChild(war);
    for (const [k, name, sub] of OPTS.concat(SIM_OPTS)) {
      const b = el('button', 'opt', `<i></i><span>${name}<small>${sub}</small></span>`); b.setAttribute('aria-pressed', !!opts[k]); b.dataset.opt = k;
      b.onclick = () => { opts[k] = !opts[k]; saveOpts(); renderOpts(); };
      box.appendChild(b);
    }
    if (opts.simul) { // the countdown on the last Caesar still deciding (only with two or more people)
      const tm = el('div', 'warLen', `<span class="wl">Timer on the last one deciding</span><div class="wlb">${TIMERS.map(t => `<button class="btn small" data-tm="${t}" aria-pressed="${(opts.timer | 0) === t}">${t ? t + ' s' : 'Off'}</button>`).join('')}</div><small>Only when two or more people play. When it runs out, what they have is sent.</small>`);
      tm.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { opts.timer = +b.dataset.tm; saveOpts(); renderOpts(); });
      box.appendChild(tm);
    }
  }
  renderOpts();
  let nBots = store.get('lr:bots', 3);
  // Fast bots (menu): skip the step-by-step showing of other Caesars' marches. Off by default, remembered on this device.
  const fastBots = () => !!store.get('lr:fastBots', false);
  // Battle view (menu): the arena or the map. The game's "Arena battles" option sets it; each player can switch it on
  // their own device. With Fast bots on, battles between two other Caesars stay on the map (quick).
  const battleViewPref = () => store.get('lr:battleView', null);
  const arenaOn = () => { const st = S.game; if (!st || !window.LRArena) return false; const pref = battleViewPref(); return pref ? pref === 'arena' : st.opts.arena === true; };
  const arenaWanted = f => !!S.game && arenaOn() && !(f.sides && f.sides.length > 2) && !(fastBots() && !mine(f.att) && !mine(f.def));
  const PK = LR.PERSONA_KEYS;
  const shuffled = () => { const a = PK.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let rivals = shuffled();
  // bots get a neutral Roman name; their personality stays secret until the war ends
  const ROMAN = ['Marcellus', 'Valerius', 'Crassus', 'Pompeius', 'Antonius', 'Lepidus', 'Tiberius', 'Galba', 'Otho', 'Vitellius', 'Aurelius', 'Varus', 'Quintus', 'Decimus', 'Livia', 'Octavia', 'Flavia', 'Cornelia'];
  const romanNames = (k, taken) => { const pool = ROMAN.filter(n => !taken.some(t => String(t).includes(n))); const out = []; while (out.length < k && pool.length) out.push('Caesar ' + pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; };
  const botLabel = () => romanNames(1, [])[0];
  function renderCount() {
    const box = $('#botCount'); box.innerHTML = '';
    for (let n = 1; n <= 5; n++) { const b = el('button', 'btn small', String(n)); b.setAttribute('aria-pressed', n === nBots); b.onclick = () => { nBots = n; store.set('lr:bots', n); renderCount(); }; box.appendChild(b); }
    const list = $('#rivalList'); list.innerHTML = '';
    for (let i = 0; i < nBots; i++) list.appendChild(el('div', 'seat rival', `<div class="nm">Rival Caesar ${i + 1}<small>A secret personality, picked at random. You'll find out who it was when the war ends.</small></div>`));
  }
  renderCount();
  const BOT_NAMES = ['Severus', 'Aurelia', 'Decimus', 'Livia', 'Brutus', 'Octavia', 'Gaius', 'Flavia'];
  // every war draws its own map and starts (Dec 7, 2026): a seat keeps its colour (seat 1 purple, seat 2 crimson...)
  // and learns its home when the war begins
  const homesFor = n => Array.from({ length: n }, () => 'home drawn with the map');
  const seatColor = (n, i) => Math.min(i, 5);
  $('#startBots').onclick = () => { const players = [{ name: myName() }]; romanNames(nBots, [myName()]).forEach(name => players.push({ name, bot: true })); startLocal(shuffleSeats(players)); };
  // you don't always get the same home
  function shuffleSeats(list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // one device
  let seats = [{ name: myName(), bot: false }, { name: 'Player 2', bot: false }];
  function renderSeats() {
    const box = $('#passSeats'); box.innerHTML = '';
    seats.forEach((s, i) => {
      const col = seatColor(seats.length, i), home = homesFor(Math.max(2, seats.length))[i];
      const r = el('div', 'seat', `<img alt="" src="${icon('standard', col, 72)}"><div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Player name"><small>${esc(home || '')}</small></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>${seats.length > 2 ? '<button class="btn small" data-x aria-label="Remove">✕</button>' : ''}`);
      r.style.setProperty('--c', COLOR(col));
      r.querySelector('input').oninput = e => (s.name = e.target.value);
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; if (s.bot) { s.persona = null; s.name = romanNames(1, seats.map(q => q.name))[0]; } else { s.persona = null; s.name = 'Player ' + (i + 1); } renderSeats(); };
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => { seats.splice(i, 1); renderSeats(); };
      box.appendChild(r);
    });
    $('#passAdd').disabled = seats.length >= 6;
  }
  $('#passAdd').onclick = () => { seats.push({ name: 'Player ' + (seats.length + 1), bot: false }); renderSeats(); };
  $('#startPass').onclick = () => {
    if (seats.every(s => s.bot)) return toast('At least one Caesar needs to be a person.');
    startLocal(seats.map((s, i) => ({ name: s.name.trim() || 'Player ' + (i + 1), bot: s.bot, persona: s.persona })));
  };
  renderSeats();

  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();

  // ---- online rooms ----
  // ---- saved games and rooms to come back to (save.js): the Continue card replaces the old "Rejoin room" button ----
  const Saves = window.GameSave;
  // who an online game is waiting on, for "your turn" alerts (save.js writes it into the room as doc.waitOn)
  Saves.whoMoves = d => { const st = d.game; if (!st || st.phase === 'over') return []; if (st.phase !== 'play') return []; if (st.oly) return LR.olyDeciders(st).map(i => st.players[i]).filter(p => p && !p.bot && !p.out).map(p => p.cid); if (st.opts.simul) return LR.simDeciders(st).map(i => st.players[i]).filter(p => p && !p.bot && !p.out).map(p => p.cid); const who = [st.turn].concat((st.offers || []).map(o => o.to)); return who.map(i => st.players[i]).filter(p => p && !p.bot && !p.out).map(p => p.cid); };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  if (adapter.petWorld) { document.querySelector('.tabs [data-mode=online]').click(); $('#createRoom').textContent = 'Start a game at home'; $('#joinCode').value = 'HOME'; }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode();
      const room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, options: Object.assign({}, opts), seats: [{ cid: ME, name: myName(), bot: false }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already begun. Press Watch to see it.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 6) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  Watch.mount({ net: Net, adapter, me: ME, toast, name: myName, onDoc, enter: r => enterRoom(r), players: d => d.game && d.game.players,
    again: () => { S.game = null; onDoc(S.room.doc); },
    mask: d => { d.game = Help.view(d.game, -1); } }); // someone watching sees none of anybody's secrets
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; store.set('lr:lastRoom', { code: room.code, at: Date.now() }); room.start(1000); onDoc(room.doc); }
  $('#addBot').onclick = () => S.room.edit(d => { if (d.seats.length >= 6 || d.status !== 'lobby') return false; d.seats.push({ cid: 'bot-' + d.seats.length + '-' + Math.random().toString(36).slice(2, 5), name: romanNames(1, d.seats.map(q => q.name))[0], bot: true }); });
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; store.set('lr:lastRoom', null);
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#startOnline').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.options = Object.assign({}, opts); d.game = LR.newGame({ players: d.seats.map(s => ({ name: s.name, bot: s.bot, cid: s.cid, persona: s.persona })), options: d.options }); });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME, n = doc.seats.length;
    doc.seats.forEach((s, i) => {
      const col = seatColor(Math.max(2, n), i), home = homesFor(Math.max(2, n))[i];
      const r = el('div', 'seat', `<img alt="" src="${icon('standard', col, 72)}"><div class="nm">${esc(s.name)}<small>${esc(home)}${s.bot ? ' · secret personality' : ''}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${s.bot && host ? '<button class="btn small" data-x aria-label="Remove bot">✕</button>' : ''}`);
      r.style.setProperty('--c', COLOR(col));
      const x = r.querySelector('[data-x]'); if (x) x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    for (let i = n; i < 6; i++) box.appendChild(el('div', 'seat', '<div class="nm" style="color:var(--mut);padding:8px 0">Open seat</div>'));
    ['startOnline', 'addBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#startOnline').disabled = n < 2;
    $('#lobbyNote').textContent = host ? 'Add bots or wait for friends, then start. The rules below are yours to set.' : 'Waiting for the host to start the war.';
  }
  function onDoc(doc) {
    doc = Watch.look(doc);
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That war has already begun. Press Watch to see it.'); S.room.stop(); S.room = null; return; }
      if (LR.isOldSave(doc.game)) { toast(LR.OLD_SAVE); Saves.forgetRoom(doc.code); return leaveRoom(); } // a room from before every war had its own map
      if (needBabylon()) return withBoard(() => { if (S.doc && S.room) onDoc(S.doc); });
      // the war first, then the board: the board is built for the war's own map (Dec 7, 2026)
      const fresh = !S.game || doc.game.v !== S.game.v || doc.game.gid !== S.game.gid;
      if (fresh) { if (S.game && doc.game.gid !== S.game.gid) { S.overShown = false; S.reported = false; } S.game = doc.game; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (fresh) onState();
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online war', detail: saveDetail(doc.game) }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }
  // An online pause is part of the room: every screen shows it and nobody moves until someone resumes.
  const pausedNow = () => S.paused || (S.mode === 'online' && S.doc && !!S.doc.paused);
  function onlinePause(doc) {
    if (!doc.paused || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); if (doc.game.phase !== 'over') toast('Back to the war.'); scheduleBot(); refresh(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the war' : 'Paused by ' + doc.paused.by,
      text: 'Nobody can move until someone presses Resume. You can leave and come back later: the war waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; leaveGame(); }, quitLabel: 'Leave for now' });
  }
  const saveDetail = st => `${LR.SEASONS[st.weather ? st.weather.season : 0]}, year ${Math.floor((st.round - 1) / 4) + 1}${st.opts.years ? ' of ' + st.opts.years : ''} · round ${st.round}`;
  function pause() {
    const st = S.game; if (!st || st.phase === 'over') return;
    if (S.mode === 'online') { S.room && S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your war is saved on this device. Leave now and pick it up later from Continue on the start screen.',
      resume: () => { S.paused = false; refresh(); scheduleBot(); },
      quit: () => { S.paused = false; leaveGame(); }, quitLabel: 'Save and quit' });
  }
  $('#pauseBtn').onclick = () => pause();
  function saveLocal() {
    const st = S.game; if (S.mode !== 'local' || !st) return;
    if (st.phase === 'over') return Saves.clearLocal();
    const nb = st.players.filter(p => p.bot).length;
    Saves.saveLocal({ v: 1, game: st }, { label: humans(st).length > 1 ? 'One-device war' : 'War vs ' + (nb === 1 ? 'a bot' : nb + ' bots'), detail: saveDetail(st) });
  }
  // old saves (Andy, Dec 7, 2026): a war from before every war had its own map can't be continued; it is cleared with a message
  function resumeLocal(p) {
    if (!p || !p.game) return;
    if (LR.isOldSave(p.game)) { Saves.clearLocal(); cont.render(); return toast(LR.OLD_SAVE); }
    if (needBabylon()) return withBoard(() => resumeLocal(p));
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; Saves.closePause();
    S.mode = 'local'; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.paused = false; S.pauseShown = false; S.offerOpen = false; S.bv = null; S.retreating = false; S.viewer = null; clearSel();
    if (R) R.setState(null); // a clean board: nothing from before replays
    S.game = p.game; showGame(); onState(); toast('Welcome back, Caesar. Your war is just as you left it.');
  }
  // off the board and back to the start screen; the war stays saved (local) or on the Continue list (online)
  function leaveGame() {
    clearTimeout(S.botT); Saves.closePause();
    if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); }
    if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.paused = false; S.offerOpen = false;
    S.game = null; if (R) R.setState(null); showTitle(); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render();
  }

  // ---- title: a legion marching home at sunset ----
  let titleRAF = null;
  function startTitle() {
    const cv = $('#titleCanvas'), c = cv.getContext('2d'), t0 = performance.now();
    const cols = LR.COLORS.map(x => x.hex);
    function fr(now) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = (now - t0) / 1000;
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2a1638'); sky.addColorStop(0.45, '#b4502a'); sky.addColorStop(0.7, '#f0a650'); sky.addColorStop(0.71, '#5a3a22'); sky.addColorStop(1, '#1a0f0a');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,220,150,.9)'; c.beginPath(); c.arc(w * 0.72, h * 0.66, Math.min(w, h) * 0.09, 0, Math.PI * 2); c.fill();
      // hills and a temple on the skyline
      c.fillStyle = '#3d2618'; c.beginPath(); c.moveTo(0, h * 0.71); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * 0.69 - Math.sin(x / 140) * 18 - Math.sin(x / 57) * 6); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      const tx = w * 0.22, ty = h * 0.66; c.fillStyle = '#2a170e';
      c.fillRect(tx - 60, ty - 6, 120, 8); for (let i = 0; i < 7; i++) c.fillRect(tx - 54 + i * 18, ty - 52, 7, 46); c.fillRect(tx - 64, ty - 58, 128, 7); c.beginPath(); c.moveTo(tx - 66, ty - 58); c.lineTo(tx, ty - 84); c.lineTo(tx + 66, ty - 58); c.fill();
      // the legion on the march
      const gy = h * 0.86;
      for (let i = 0; i < 14; i++) {
        const kind = i % 7 === 0 ? 'standard' : i % 5 === 3 ? 'c' : i === 6 ? 'caesar' : 'i';
        const x = ((t * 34 + i * 92) % (w + 300)) - 150, col = cols[(i >> 2) % cols.length];
        const s = ART.sprite(kind, col, kind === 'standard' ? 'c' : ''), k = Math.min(1.6, h / 420) * (kind === 'caesar' ? 1.15 : 1);
        c.save(); c.translate(x, gy + Math.abs(Math.sin(t * 6 + i)) * -2); c.drawImage(s.cv, -s.ax * k, -s.ay * k, s.w * k, s.h * k); c.restore();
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
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(players, true));
    Snd.unlock(); if (S.room) { S.room.stop(); S.room = null; } S.doc = null; S.mode = 'local'; S.overShown = false; S.reported = false; S.lastTurnKey = null; S.paused = false; S.pauseShown = false; S.offerOpen = false; S.bv = null;
    if (needBabylon()) return withBoard(() => startLocal(players, true));
    S.game = LR.newGame({ players, options: Object.assign({}, opts) }); showGame(); onState(); saveLocal();
  }
  // The map (Menu > Map): 'babylon' draws the 3D board with Babylon.js (view3d.js, loaded when a game starts), 'classic'
  // with render3d.js's own WebGL 1, 'flat' the painted 2D board (render.js). Each one falls back to the next when it
  // can't start here (no WebGL 2, no WebGL at all), and Babylon is never loaded unless it is the one chosen.
  const MAP_DEFAULT = 'babylon';
  const MAP_NAMES = { babylon: 'Babylon 3D', classic: 'Classic 3D', flat: 'Flat' };
  const mapView = () => { const v = store.get('lr:mapView', MAP_DEFAULT); return MAP_NAMES[v] ? v : MAP_DEFAULT; };
  let babFailed = false, babWait = null;
  const freshCanvas = () => { const c = $('#cv'), n = c.cloneNode(false); c.replaceWith(n); };
  function makeBoard(h) {
    const v = mapView(), V3 = window.LRView3D, R3 = window.LRRender3D;
    if (v === 'babylon' && !babFailed && V3 && V3.ready() && R3) {
      const r = R3.Renderer($('#cv'), h, { view: V3 }); if (r) return r;
      babFailed = true; freshCanvas(); setTimeout(() => toast('The Babylon map could not start here (' + (V3.failed || 'no WebGL 2') + '). Using the classic 3D map.'), 400);
    }
    if (v !== 'flat' && R3) { const r = R3.Renderer($('#cv'), h); if (r) return r; freshCanvas(); }
    return RND.Renderer($('#cv'), h);
  }
  // Babylon (9 MB) loads only when a game first needs the board and the Babylon map is the one chosen
  const needBabylon = () => !R && mapView() === 'babylon' && !babFailed && !!window.LRView3D && !window.LRView3D.ready();
  function withBoard(fn) {
    if (!needBabylon()) return fn();
    if (babWait) { babWait.fn = fn; return; }
    const V3 = window.LRView3D;
    if (!V3.webgl2()) { babFailed = true; return fn(); }
    babWait = { fn }; toast('Loading the 3D map…');
    V3.load('babylon.js').then(ok => { const w = babWait; babWait = null; if (!ok) { babFailed = true; toast('The Babylon map did not load. Using the classic 3D map.'); } w.fn(); });
  }
  // a new map look needs a fresh board: come straight back into the same game (local games are saved after every
  // move; online rooms rejoin), the way a lost GL context does
  function reloadIntoGame() {
    if (S.mode === 'local' && S.game) { saveLocal(); Saves.flush(); location.href = location.pathname + '?resume=1'; }
    else if (S.room) location.href = location.pathname + '?room=' + S.room.code + '&join=1';
    else location.reload();
  }
  // the board is built for one map: a war on another map (a new war, another room) needs a fresh board, so come back
  // into it the way a new map look does (saved first)
  const mapKey = st => LR.LRMap.keyOf(st && st.map);
  function boardStale() { return !!(R && S.game && R.mapKey !== mapKey(S.game)); }
  function showGame() {
    if (S.game) LR.useMap(S.game);
    if (boardStale()) { if (S.mode === 'local') saveLocal(); return reloadIntoGame(); }
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); stopTitle();
    if (!R) R = makeBoard({ onTap, hover: onHover, dragStart, dragOver, drop, idle: () => { simHomeAfter(); refresh(); scheduleBot(); }, news: f => simNews(f), sound: k => Snd[k] && Snd[k](), battle: f => { S.bv = { at: f.at, sea: f.sea, att: f.att, def: f.def, shots: null, left: null, sides: f.sides, rule: f.rule }; if (f.rule) simBanner(f); refresh(); }, round: f => { S.bv = Object.assign(S.bv || {}, { at: f.at, sea: f.sea, att: f.att, def: f.def, shots: f.shots, left: f.left, rn: (S.bv && S.bv.rn || 0) + 1 }); Snd.dice(); renderHUD(); }, won: f => { S.bv = Object.assign(S.bv || {}, { winner: f.winner }); renderHUD(); }, weather: f => weatherBanner(f), treachery: f => { const st = S.game; banner('Treachery!', `${st.players[f.pid].name} breaks the peace with ${st.players[f.victim].name} and loses ${f.gold} talents.`, '#b8262e'); Snd.bad(); if (f.victim === S.viewer && mine(f.victim)) flow(`+${f.gold} talents: ${st.players[f.pid].name} broke your treaty`); else if (f.pid === S.viewer && mine(f.pid)) flow(`−${f.gold} talents to ${st.players[f.victim].name}: you broke the treaty`, 'loss'); }, treaty: f => { const st = S.game; if (f.yes) banner('🕊️ Peace', `${st.players[f.from].name} and ${st.players[f.to].name} sign a treaty.`); }, inflation: f => banner(`Inflation!`, `Every price is now ${f.level === 2 ? 'doubled' : 'tripled'}.`), turn: f => turnBanner(f), eliminated: f => { const st = S.game; if (st && f.by === S.viewer && mine(f.by)) flow(`🦅 Caesar ${st.players[f.pid].name} captured: their land, legions and treasury are yours (+100 talents)`); },
      tribute: f => tributeBeat(f), conquer: f => conquerBeat(f), sim: f => simBanner(f), look: h => { if (h && S.game) showCard(h, h.sx, h.sy, true); },
      fastBots, isMine: pid => !!S.game && mine(pid), arena: f => arenaWanted(f), arenaView: on => { $('#game').classList.toggle('arena', on); $('#homeBtn').textContent = on ? '🎯' : '⌂'; $('#homeBtn').title = on ? 'Reset the battle view' : 'Whole map / your empire'; renderHUD(); }, paused: () => pausedNow(), seq: showSeq, bought: boughtBanner, over: () => {}, lost: reloadIntoGame });
    else R.resize();
    if (R && R.mapKey == null) R.mapKey = LR.LRMap.build().key; // the map the board was drawn for
    if (!R.rotate) $('#viewCtl').classList.add('flat'); // the 2D board (no WebGL) can't turn
    const me = viewerPid(); if (me != null && S.game) { if (R.empire) R.empire(S.game.players[me].home); else R.focusProv(S.game.players[me].home); } // (Dec 12) start close on your own empire
  }
  function showTitle() { clearTimeout(S.botT); closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); startTitle(); }
  $('#zoomIn').onclick = () => R.zoom(1.3); $('#zoomOut').onclick = () => R.zoom(1 / 1.3);
  // the arrow pad moves the map; press and hold to keep it moving (Andy, Dec 2026)
  document.querySelectorAll('#panPad [data-pan]').forEach(b => {
    const [x, y] = b.dataset.pan.split(',').map(Number); let tm = null;
    const step = () => { if (R && R.pan) R.pan(x * 60, y * 60); };
    const stop = () => { clearInterval(tm); tm = null; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); step(); stop(); tm = setInterval(step, 90); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, stop));
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(); } });
  });
  $('#rotL').onclick = () => R.rotate && R.rotate(-Math.PI / 4); $('#rotR').onclick = () => R.rotate && R.rotate(Math.PI / 4);
  $('#tiltBtn').onclick = () => { if (!R.tilt) return; const p = R.tilt(); toast(p < 0.8 ? 'Low view: along the ground.' : p > 1.2 ? 'Map view: straight down.' : 'Raised view.'); };
  // ⌂: the whole map, and from there back to your empire (Dec 12: the start view is close on your empire)
  $('#homeBtn').onclick = () => { const st = S.game, me = S.viewer; if (R.empire && R.isOverview && R.isOverview() && !(R.arena && R.arena()) && st && me != null) R.empire(st.players[me].home); else if (R.overview) R.overview(); else R.zoom(0.5); };
  $('#menuBtn').onclick = () => menu();

  const humans = st => st.players.filter(p => !p.bot);
  const mine = pid => pid != null && S.game.players[pid] && (S.mode === 'local' ? !S.game.players[pid].bot : !Watch.on && S.game.players[pid].cid === ME);
  const isHost = () => S.mode === 'local' || (S.doc && S.doc.host === ME);
  // whose eyes the screen uses: yours online; on one device, whoever's turn it is (or the last person who played)
  function viewerPid() {
    const st = S.game; if (!st) return null;
    if (S.mode === 'online') { const i = st.players.findIndex(p => p.cid === ME); return i < 0 ? null : i; }
    if (st.oly) { const hs = humans(st).filter(p => !p.out); if (!hs.length) return S.viewer; const d = LR.olyDeciders(st).filter(q => !st.players[q].bot); if (d.length && !S.olyPlaying) return d[0]; return S.viewer != null && !st.players[S.viewer].bot ? S.viewer : hs[0].id; } // the Olympics: one device, the next person to choose
    if (st.opts.simul) { // one device: the first person still deciding (token order), else whoever looked last
      const hs = humans(st); if (hs.length === 1) return hs[0].id;
      const d = LR.simDeciders(st).filter(q => !st.players[q].bot); if (d.length) return LR.tokenOrder(st).find(q => d.includes(q));
      return S.viewer != null && !st.players[S.viewer].bot ? S.viewer : hs[0].id;
    }
    if (!st.players[st.turn].bot) return st.turn;
    return S.viewer != null ? S.viewer : humans(st)[0].id;
  }
  /* ---------- less waiting (Andy, Dec 4, 2026): what you can do while someone else is on turn ----------
   * Muster your camps (engine: check "early"), send peace envoys to a rival who is also waiting (check "envoyOut"), and
   * plan next turn's marches. Plans stay on this device (never in the shared state, so nobody else can see them) and are
   * sent as ordinary marches, one after another and each played out, when your turn comes (▶ March them). */
  const waitingMe = () => { const st = S.game, me = S.viewer; return !!(st && st.phase === 'play' && me != null && mine(me) && st.turn !== me && !st.players[me].out); };
  const canMusterEarly = () => waitingMe() && !S.acting;
  const canAct = () => { const st = S.game; return st && st.phase === 'play' && mine(st.turn) && !S.acting && R && !R.busy(); };
  // planned marches, per game and per seat on this device: [{ leader, from, to, u }]
  function plansOf(pid) {
    const st = S.game, me = pid == null ? S.viewer : pid; if (!st || me == null) return [];
    const box = store.get('lr:plans', null); if (!box || box.gid !== st.gid) return [];
    return (box.by[me] || []).filter(x => { const L = st.leaders[x.leader]; return L && L.alive && L.pid === me; });
  }
  function savePlans(list, pid) {
    const st = S.game, me = pid == null ? S.viewer : pid; if (!st || me == null) return;
    let box = store.get('lr:plans', null); if (!box || box.gid !== st.gid) box = { gid: st.gid, by: {} };
    box.by[me] = list; store.set('lr:plans', box);
  }

  function scheduleBot() {
    clearTimeout(S.botT); const st = S.game; if (!st || st.phase !== 'play') return;
    if (st.opts.simul || st.oly) return scheduleSim(st); // the Olympics: bots enter, ack and pick in turn order (LR.simNext)
    if (!st.players[st.turn].bot) return;
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid && !q.out) || st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); const a = LR.botAction(st, st.turn); if (a) commit(st.turn, a, true); }, S.mode === 'local' ? 220 : 450);
  }
  // simultaneous orders: bots act (hidden) one decision at a time, and the reveal moves on a beat at a time
  function scheduleSim(st) {
    let driver = isHost(); if (!driver && S.doc && Date.now() - (S.doc.at || 0) > 8000) { const h = st.players.find(q => !q.bot && q.cid && !q.out) || st.players.find(q => !q.bot && q.cid); driver = h && h.cid === ME; }
    if (!driver || pausedNow()) return;
    const nx = LR.simNext(st); if (!nx || !nx.a) return;
    S.botT = setTimeout(() => { if (S.game !== st || pausedNow()) return; if (R.busy()) return scheduleBot(); commit(nx.pid, nx.a, true); }, nx.a.t === 'step' ? (S.mode === 'local' ? 450 : 600) : (S.mode === 'local' ? 220 : 450));
  }

  function onState() {
    const st = S.game;
    if (st) LR.useMap(st);
    if (boardStale()) { if (S.mode === 'local') saveLocal(); return reloadIntoGame(); } // another map: a fresh board
    S.viewer = viewerPid();
    const tk = st.gid + ':' + st.round + ':' + st.turn + ':' + st.step + (st.sim ? ':' + S.viewer + ':' + (st.sim.wait ? st.sim.wait.kind + st.v : '') + ':' + !!st.sim.done[S.viewer] : '');
    if (tk !== S.lastTurnKey) { S.lastTurnKey = tk; clearSel(); if (st.step !== 'battle') S.retreating = false; if (!waitingMe()) { S.planning = false; S.plan = null; } }
    if (st.step === 'battle' && st.battle) S.bvLive = true;
    trackFlows(st);
    R.setState(st, S.viewer, uiFor(st));
    refresh();
    scheduleBot();
  }
  // ---------- the seat's view and the bots' intents (help.js), cached per state ----------
  const Tell = window.LRTell;
  function vw() { const st = S.game, k = st.gid + ':' + st.v + ':' + S.viewer + ':' + st.phase; if (!S.vCache || S.vCache.k !== k) S.vCache = { k, v: simProjOn(st) ? Help.view(sp(), S.viewer) : Help.view(st, S.viewer) }; return S.vCache.v; }
  // simultaneous orders: in your secret phases the screen reads the game as if it were your turn, your own secrets applied
  const simProjOn = st => !!(st && st.opts.simul && st.phase === 'play' && ['sbuy', 'sorders', 'sdiplo'].includes(st.step) && S.viewer != null && mine(S.viewer) && !st.sim.done[S.viewer]);
  function sp() { const st = S.game, k = st.gid + ':' + st.v + ':' + S.viewer; if (!S.pCache || S.pCache.k !== k) S.pCache = { k, s: LR.simProj(st, S.viewer, st.step === 'sbuy' ? 'buy' : 'move') }; return S.pCache.s; }
  const SIM = () => !!(S.game && S.game.opts.simul);
  const simCan = () => { const st = S.game; return !!(st && st.opts.simul && st.phase === 'play' && S.viewer != null && mine(S.viewer) && !st.players[S.viewer].out && !S.acting && R && !R.busy() && !S.coverOn); };
  function its() { const st = S.game, k = st.gid + ':' + st.v + ':' + S.viewer; if (!S.iCache || S.iCache.k !== k) { let list = []; try { list = Help.intents(vw(), S.viewer); } catch (e) { list = []; } S.iCache = { k, list }; } return S.iCache.list; }
  // ---------- resource flows: every gain and loss of yours is a beat where it happens ----------
  // The renderer plays the fx queue; the treasury and tribute counters hold still until the beat (coins at your home,
  // a banner over a province) plays, then a toast says it with numbers and the counter ticks.
  function trackFlows(st) {
    if (S.seenGid !== st.gid) { S.seenGid = st.gid; S.seenSeq = st.fx.seq || 0; S.away = null; S.hud = { gold: null, income: null }; S.hold = { gold: 0, income: 0 }; return; }
    const fresh = (st.fxq || []).filter(f => f.seq > S.seenSeq); S.seenSeq = st.fx.seq || S.seenSeq;
    const me = S.viewer, my = me != null && mine(me);
    for (const f of fresh) {
      olyFx(f, st); // the Olympics around the Games: countdown, truce, sieges lifted, results (everyone sees them)
      if (!my) continue;
      if (f.kind === 'tribute' && f.pid === me) S.hold.gold++;
      if (f.kind === 'conquer' && (f.pid === me || f.was === me)) S.hold.income++;
      if (f.kind === 'merc' && f.pid === me) flow(`−${f.cost} talents: the ${f.name} (${f.guerrilla ? 'guerrillas in ' : 'in '}${(P[f.at] || {}).name}) (treasury ${st.players[me].gold})`, 'spend');
      if (f.kind === 'merc' && f.pid !== me && st.own[f.at] === me) toast(`⚔️ Guerrillas! The ${f.name} rise in ${(P[f.at] || {}).name} for ${esc(st.players[f.pid].name)}.`);
      if (f.kind === 'buy' && f.pid === me) { const nb = f.n || 1, nm2 = { i: (nb > 1 ? nb + ' ' : '') + 'infantry', c: (nb > 1 ? nb + ' ' : '') + 'cavalry', k: nb > 1 ? nb + ' catapults' : 'a catapult', galley: 'a galley', city: 'a city in ' + (P[f.at] || {}).name, fort: (LR.resOn(st) ? (LR.deepOn(st) ? 'a palisade for ' : 'a wooden wall for ') : 'walls for ') + (P[f.at] || {}).name, fortR: 'a rampart for ' + (P[f.at] || {}).name, fortS: 'a stone wall for ' + (P[f.at] || {}).name, worker: nb > 1 ? nb + ' workers' : 'a worker', mine: 'a mine in ' + (P[f.at] || {}).name, gen: 'a general', hero: 'a hero' }[f.item] || f.item; flow(`−${f.cost != null ? f.cost : LR.price(st, f.item) * nb} talents${f.wood || f.stone ? ` and ${resAmt(f)}` : ''}: ${nm2} (treasury ${st.players[me].gold})`, 'spend'); }
      if (LR.resOn(st)) resFlow(f, st, me);
      if (!st.opts.simul) { // normal turns: banners for sieges, promotions and the table (simultaneous orders has simBanner)
        if (f.kind === 'battle' && f.relief) banner('🛡️ Relief attack: the besiegers fire first', `${P[f.at].name}: ${st.players[f.att].name}'s column attacks the besiegers; the city is sealed`, COLOR(st.players[f.att].color)); // reliefAttack (Dec 6, 2026)
        if (f.kind === 'dig') banner('⛏️ The city is sealed', `${P[f.at].name}: no troops can join the defenders; its mine stops`, COLOR(st.players[f.by[0]].color)); // sealedCity
        if (f.kind === 'battle' && f.siege && fresh.some(x => x.kind === 'rations' && x.at === f.at)) { const r = fresh.find(x => x.kind === 'rations' && x.at === f.at); banner('🍞 Short rations · the siege goes on', `${P[f.at].name}, siege turn ${r.turn}: ${r.dice} ${r.dice > 1 ? 'dice' : 'die'} (${r.rolls.join(', ')})${LR.count(r.lost) ? `, ${LR.desc(r.lost)} lost` : ', nobody lost'}`, COLOR(st.players[f.att].color)); } // rations (Dec 7, 2026): kept in the title
        else if (f.kind === 'battle' && f.siege) banner(f.rule === 'digIn' ? '🏰 The siege goes on' : '🏰 Siege! Defenders fire first', `${P[f.at].name}: then ${LR.wallsUp(st, f.at) ? 'the catapults at the walls' : 'the attackers'}`, COLOR(st.players[f.att].color));
        if (f.kind === 'promote') banner('⭐ Veterans: a new general', `${st.players[f.pid].name}: ${f.wins || LR.VET_WINS} victories; promoted in ${P[f.at].name}`, COLOR(st.players[f.pid].color)); // promotion by experience (Dec 6, 2026)
        if (f.kind === 'promoDecline') banner('⭐ Promotion declined', `${st.players[f.pid].name}: the count starts again`, COLOR(st.players[f.pid].color));
        if (f.kind === 'batter' && f.broke) banner(f.walls.length ? '🪨 A wall falls!' : '🪨 The walls are down!', `${P[f.at].name}: ${f.walls.length ? `${f.walls.length} left` : 'now the defenders can be stormed'}`, COLOR(st.players[f.by].color));
      }
      if (f.kind === 'table') { tableBanner(f); tableFlow(f, st, me); }
      dec7Banner(f, st, me); // Dec 7, 2026: short rations, desertion, levels and heroes, siege terms, ceasefires
      if (f.kind === 'victory' && f.pid === me && f.n < LR.VET_WINS) toast(`⭐ ${f.n}/${LR.VET_WINS} victories. At your ${LR.VET_WINS}th you may promote a soldier who won that turn.`);
      if (f.kind === 'promoOffer' && f.pid === me && f.skip) toast(`⭐ ${LR.VET_WINS} victories, but no promotion: ${esc(f.skip)}. The count starts again.`, null, 6000);
      if (f.kind === 'promoOffer' && f.pid !== me && !f.skip) banner('⭐ A promotion is offered', `${st.players[f.pid].name}: ${f.wins || LR.VET_WINS} victories`, COLOR(st.players[f.pid].color));
      if (f.kind === 'road' && f.pid === me) flow(`🛣️ Free road: ${P[f.a].name} to ${P[f.b].name}`, 'spend');
    }
    trackAway(fresh, st);
  }
  // the Olympics around the Games (Andy, Dec 7, 2026, later): the countdown (chronicle and a toast), the truce and the
  // sieges it lifts (banners), and the results (a banner; the results sheet opens from olyAuto)
  function olyFx(f, st) {
    const nm2 = q => st.players[q] ? st.players[q].name : '';
    if (f.kind === 'olyCountdown') toast(`🏟️ The Olympics in ${f.n} round${f.n > 1 ? 's' : ''}! Prizes: ${f.kinds.map(k => esc(LR.olyKindText(st, k))).join('; ')}.`, null, 6000);
    else if (f.kind === 'olyTruce' && f.start) banner('🕊️ Olympic truce', `No attacks, no sieges, no marches into another Caesar's land until the end of round ${f.until}`);
    else if (f.kind === 'olyTruce' && f.end) toast('🕊️ The Olympic truce is over.');
    else if (f.kind === 'olyLift') banner('🕊️ Olympic truce: the sieges are lifted', f.list.map(r => `${P[r.at].name}${r.by.length ? ': ' + r.by.map(b => `${nm2(b.pid)} ${b.to >= 0 ? 'marches out to ' + P[b.to].name : 'camps under the truce'}`).join(', ') : ''}`).join('; '));
    else if (f.kind === 'olyResults') banner(`🏟️ Results of the Games of year ${f.year}`, f.top.length ? f.top.map(r => `${r.tie ? '=' : ''}${ordinal(r.place)} ${nm2(r.pid)} (${r.pts})`).join(', ') : 'No medals this time');
  }
  // Dec 7, 2026: the banners for short rations, desertion, a general's level, a hero, siege terms and a ceasefire
  function dec7Banner(f, st, me) {
    const nm2 = q => st.players[q] ? st.players[q].name : '', col = q => (st.players[q] ? COLOR(st.players[q].color) : undefined), pn = p => (P[p] || {}).name;
    if (f.kind === 'rations') banner('🍞 Short rations', `${pn(f.at)}, siege turn ${f.turn}: the defenders roll ${f.dice} ${f.dice > 1 ? 'dice' : 'die'} (${f.rolls.join(', ')})${LR.count(f.lost) ? `: ${LR.desc(f.lost)} lost` : ': nobody lost'}`, col(f.owner));
    else if (f.kind === 'desert') banner('🚶 Desertion', `${nm2(f.pid)}'s army in ${pn(f.at)}, ${f.turns} turns far from its cities: ${f.rolls.join(', ')}${LR.count(f.lost) ? `: ${LR.desc(f.lost)} slip away` : ': nobody leaves'}`, col(f.pid));
    else if (f.kind === 'levelUp' && f.hero) banner('🦸 Hero!', `${nm2(f.pid)}: General ${LR.genName(st, st.leaders[f.leader])} ${f.bought ? 'takes the field' : f.award ? 'is won' : 'has won 10 battles'}: ${LR.stars(5)}`, col(f.pid));
    else if (f.kind === 'levelUp' && f.lv >= 3) banner(`⭐ Level ${f.lv}`, `${nm2(f.pid)}: General ${LR.genName(st, st.leaders[f.leader])} ${LR.stars(f.lv)}${f.lv === 3 ? ': +1 on the first roll' : ': one reroll a battle'}`, col(f.pid));
    else if (f.kind === 'levelUp' && f.pid === me && mine(me)) toast(`⭐ General ${esc(LR.genName(st, st.leaders[f.leader]))} reaches level ${f.lv} ${LR.stars(f.lv)}.`);
    else if (f.kind === 'genMerge' && f.pid === me && mine(me)) toast(`⭐ ${f.list.length > 2 ? f.list.length + ' generals' : 'Two generals'} joined one army in ${esc(pn(f.at))}: each keeps his own level (${f.list.map(x => `${esc(LR.genName(st, st.leaders[x.id]))} ${LR.stars(x.lv)}`).join(', ')}).`, null, 5000); // genKeep (Andy, Dec 7)
    else if (f.kind === 'captured' && f.hero) banner('🦸 A hero is taken', `${nm2(st.leaders[f.leader] ? st.leaders[f.leader].pid : -1)}: General ${LR.genName(st, st.leaders[f.leader])}${f.alone ? ', beaten alone' : ''} in ${pn(f.at)}, held by ${nm2(f.by)}: ransom him in 🤝 Deals`, col(f.by));
    else if (f.kind === 'terms') banner(f.yes ? '🏳️ Siege terms accepted' : '🏳️ Siege terms refused', `${pn(f.at)}: ${nm2(f.to)} ${f.yes ? 'lifts the siege; the besiegers march out' : f.failed ? 'took them, but ' + f.failed : 'refuses ' + nm2(f.from) + "'s terms; the siege goes on"}`, col(f.from));
    else if (f.kind === 'cease') banner(f.why === 'terms' ? '🏳️ Siege terms accepted · 🤝 Ceasefire' : '🤝 Ceasefire', `${f.pids.map(nm2).join(', ')}: no attacks until the end of round ${f.until}`, col(f.pids[0]));
    else if (f.kind === 'ceaseEnd') toast(`🤝 The ceasefire between ${esc(nm2(f.a))} and ${esc(nm2(f.b))} ends.`);
  }
  // ---------- resources (an option): flows, icons, the workers sheet, craftsmen, captives ----------
  const resAmt = u => [u && u.wood && u.wood + ' wood', u && u.stone && u.stone + ' stone'].filter(Boolean).join(' and ') || 'nothing';
  function resFlow(f, st, me) {
    const at = x => (P[x] || {}).name, store = () => `(store ${st.players[me].wood} wood, ${st.players[me].stone} stone)`;
    if (f.kind === 'mines' && f.pid === me) { const sum = k => f.list.filter(x => x.res === k).reduce((a, x) => a + x.n, 0), un = f.hauls.filter(h => h.un).reduce((a, h) => ({ wood: a.wood + h.un.wood, stone: a.stone + h.un.stone }), { wood: 0, stone: 0 }); if (f.list.length) flow(`⛏️ Your mines dig ${resAmt({ wood: sum('wood'), stone: sum('stone') })}${f.list.some(x => x.stock) ? '' : ': it piles up at the mines until a hauler brings it home'}${un.wood + un.stone ? `. Haulers unload ${resAmt(un)} ${store()}` : ''}`); }
    if ((f.kind === 'haul' || f.kind === 'job') && f.pid === me && f.un) flow(`📦 +${resAmt(f.un)} unloaded in ${at(f.to != null ? f.to : f.at)} ${store()}`);
    if (f.kind === 'hauls') { for (const h of f.list) { if (h.pid === me && h.un) flow(`📦 +${resAmt(h.un)} unloaded in ${at(h.at)} ${store()}`); if (h.pid === me && h.hit) flow(`🏹 Your hauler was cut down in ${at(h.hit.at)}: his cargo lies there`, 'loss'); } }
    if (f.kind === 'lootIn' && f.pid === me) flow(`📦 Loot unloaded in ${at(f.at)}: +${resAmt(f.un)} ${store()}`);
    if (f.kind === 'resCapture' && f.by === me) flow(`⛓️ ${at(f.at)}: ${[f.caught && f.caught + ' workers caught', f.fled && f.fled + ' fled', f.pile && (f.pile.wood || f.pile.stone) && resAmt(f.pile) + ' on the pile: workers set to 🧺 haul carry 10 each'].filter(Boolean).join(', ')}`);
    if (f.kind === 'cityShare' && f.by === me) flow(`📦 +${resAmt(f)} from ${st.players[f.from].name}'s store, with the city of ${at(f.at)} (1 of their ${f.cities}) ${store()}`);
    if (f.kind === 'cityShare' && f.from === me) flow(`📦 −${resAmt(f)}: ${st.players[f.by].name} took ${at(f.at)}, 1 of your ${f.cities} cities, and its share of your store ${store()}`, 'loss');
    if (f.kind === 'survey' && f.pid === me) flow(f.found ? `🧭 Your surveyor found ${f.res} in ${at(f.at)}${f.roll ? ` (rolled ${f.roll}, needed ${f.need} or less)` : ''}: open a mine there` : `🧭 Your surveyor found nothing in ${at(f.at)} (rolled ${f.roll}, needed ${f.need} or less). Next time: ${f.next} in ${LR.SURVEY.of}`, f.found ? 'gain' : 'loss');
    if (f.kind === 'mines' && f.pid === me && !f.list.length && Object.keys(st.res.mines).some(k => st.own[k] === me)) flow('⛏️ Your mines dug nothing: a mine needs workers set to ⛏ mine', 'loss');
    if (f.kind === 'captives' && f.by === me && f.recruited) flow(`🤝 ${f.recruited} workers join you (−${f.cost} talents)`, 'spend');
    if (f.kind === 'craft' && f.pid === me) flow(`🛠️ ${f.name} the ${LR.CRAFT[f.type].name.toLowerCase()} joins you in ${at(f.at)} (−${f.cost} talents)`, 'spend');
  }
  const RIMG = {}; const resImg = (kind, cls) => { if (!RIMG[kind]) { const c = document.createElement('canvas'); c.width = c.height = 40; ART.resIcon(c.getContext('2d'), kind, 20, 20, 36); RIMG[kind] = c.toDataURL(); } return `<img class="${cls || 'ri'}" alt="${kind}" src="${RIMG[kind]}">`; };
  const resOnG = () => !!(S.game && LR.resOn(S.game));
  // the wood and stone a purchase spends: all that lowers the price, unless "keep my wood and stone" is on
  function withRes(st, pid, a) {
    if (!LR.resOn(st) || !LR.RES_ITEMS[a.item] || S.resKeep) return a;
    const u = LR.resBest(st, pid, a.item, a.n || 1, a.at); if (u.wood) a.wood = u.wood; if (u.stone) a.stone = u.stone; return a;
  }
  const handLabel = (st, h) => h.kind === 'craft' ? `${esc(h.name)} <small>${esc(LR.CRAFT[h.type].name)} · ${esc(LR.SKILLS[LR.CRAFT[h.type].skill].name)}</small>` : 'Worker';
  // can I give this worker orders now? normal game: my turn (move: anything; buy: jobs); simultaneous: my secret buy or orders
  function handMode(st, me) {
    if (!LR.resOn(st) || me == null || !mine(me) || st.phase !== 'play') return null;
    if (st.opts.simul) return simCan() && !st.sim.done[me] && (st.step === 'sbuy' || st.step === 'sorders') ? (st.step === 'sorders' ? 'order' : 'job') : null;
    return canAct() && st.turn === me ? (st.step === 'move' ? 'move' : st.step === 'buy' ? 'job' : null) : null;
  }
  // ---------- workers: clear orders (Andy, Dec 12, 2026: "I had two workers in my home city, but I don't know how to give
  // them orders to go to a mine") ----------
  // A worker walks one province a turn (two for a mule) over your own or unclaimed land with no enemy in it; the rules
  // are unchanged. These helpers only work out where he could go and send the same job, wmove and order actions as before.
  const myHandsAt = (s, p) => LR.resOn(s) && S.viewer != null ? s.res.hands.filter(x => x.alive && x.capt == null && x.pid === S.viewer && x.loc === p) : [];
  const fitsMineUI = (h, kind) => h.kind !== 'craft' || LR.CRAFT[h.type].res === 'either' || LR.CRAFT[h.type].res === kind;
  // the shortest walk (in provinces) from a worker to every place he may walk through
  function handPaths(s, x) {
    const ok = q => (s.own[q] === x.pid || s.own[q] === -1) && !LR.presentPids(s, q).some(y => y !== x.pid), out = new Map([[x.loc, []]]);
    let fr = [x.loc]; while (fr.length) { const nx = []; for (const p of fr) for (const q of P[p].adj) { if (out.has(q) || !ok(q)) continue; out.set(q, out.get(p).concat([q])); nx.push(q); } fr = nx; }
    return out;
  }
  // the places that give a worker something to do: a mine of his trade with a free slot, a pile to fetch, a city to unload at
  function handGoals(s, x) {
    const R2 = s.res, me = x.pid, paths = handPaths(s, x), reach = x.moved ? new Map() : LR.haulReach(s, x.id), cargo = x.cargo.wood + x.cargo.stone, goals = [];
    const turns = path => { if (!path.length) return 0; const step = LR.skillOf(x) === 'mule' ? 2 : 1; return Math.ceil(path.length / step); };
    for (const k of Object.keys(R2.mines)) { const p = +k; if (s.own[p] !== me || !paths.has(p) || !fitsMineUI(x, R2.land[p])) continue; const ms = LR.miners(s, p); if (ms.length >= LR.MINE_SLOTS && !ms.some(m => m.id === x.id)) continue; goals.push({ kind: 'mine', p, job: 'mine', path: paths.get(p), turns: turns(paths.get(p)), res: R2.land[p], here: p === x.loc }); }
    if (cargo) for (const p of P.map(q => q.id)) { if (!s.city[p] || s.own[p] !== me || !paths.has(p)) continue; goals.push({ kind: 'city', p, job: 'haul', path: paths.get(p), turns: turns(paths.get(p)), here: p === x.loc }); }
    else for (const k of Object.keys(R2.pile)) { const p = +k; if (!paths.has(p) || (s.own[p] !== me)) continue; goals.push({ kind: 'pile', p, job: 'haul', path: paths.get(p), turns: turns(paths.get(p)), here: p === x.loc }); }
    goals.sort((a, b) => a.turns - b.turns || a.p - b.p);
    // the step he takes this turn: the furthest place on the way that he can reach now
    for (const g of goals) { g.next = null; for (let i = g.path.length - 1; i >= 0; i--) if (reach.has(g.path[i])) { g.next = g.path[i]; break; } }
    return goals;
  }
  // idle: alive, mine, free to act this turn, with no order yet, and not working a mine, not carrying, not on a pile
  function idleHands(s, me) {
    if (!s || !LR.resOn(s) || me == null) return [];
    const ord = s.opts && s.opts.simul && S.game.sim ? ((S.game.sim.priv[me] || {}).orders || []).filter(o => o.hand != null).map(o => o.hand) : [];
    return s.res.hands.filter(h => h.alive && h.capt == null && h.pid === me && !h.moved && !ord.includes(h.id) && !(h.job === 'mine' && LR.miners(s, h.loc).some(m => m.id === h.id)) && !(h.job === 'haul' && (h.cargo.wood + h.cargo.stone || s.res.pile[h.loc])));
  }
  const handGoalText = g => g.kind === 'mine' ? `⛏ ${g.here ? 'Work the' : 'Go to the'} ${g.res} mine${g.here ? ' here' : ` in ${P[g.p].name}`}` : g.kind === 'city' ? `🧺 ${g.here ? 'Unload here' : `Carry it to ${P[g.p].name}`}` : `🧺 ${g.here ? 'Pick up the pile here' : `Fetch the pile in ${P[g.p].name}`}`;
  const handTurnText = g => g.here ? 'now' : g.turns <= 1 ? 'this turn' : `${g.turns} turns`;
  // send a worker toward a goal: his job first (public at once, like a muster), then this turn's step
  async function handGo(hid, g) {
    const st = S.game, me = S.viewer, mode = handMode(st, me); if (!mode) return;
    const s = st.opts.simul ? sp() : st, x = s.res.hands[hid];
    if (x.job !== g.job) await commit(me, { t: 'job', hand: hid, job: g.job });
    S.wGoal = S.wGoal || {}; S.wGoal[hid] = g.p;
    if (!g.here && g.next != null && (mode === 'move' || mode === 'order')) await commit(me, mode === 'order' ? { t: 'order', hand: hid, to: g.next } : { t: 'wmove', hand: hid, to: g.next });
    S.hand = null; clearSel(); if (S.game) refresh();
    if (R && g.p != null) R.focusProv(g.path.length > 1 ? g.path[Math.floor((g.path.length - 1) / 2)] : g.p); // the middle of his walk
    toast(g.here ? (g.kind === 'mine' ? '⛏ He works the mine.' : '🧺 He hauls from here.') : g.next == null ? `He sets off for ${P[g.p].name} when he can move (your march or orders step).` : g.turns <= 1 ? `👷 On his way to ${P[g.p].name}.` : `👷 On his way to ${P[g.p].name}: ${g.turns} turns. Tap him again next turn to keep him walking.`, null, 4500);
  }
  function workersSheet(focus) {
    const st = S.game, me = S.viewer; if (!st || !LR.resOn(st) || me == null) return;
    const s = st.opts.simul && simProjOn(st) ? sp() : st, R = s.res, mode = handMode(st, me), pl = st.players[me];
    const mineList = Object.keys(R.mines).map(Number).filter(p => s.own[p] === me);
    const hs = R.hands.filter(h => h.alive && h.capt == null && h.pid === me);
    const locs = [...new Set(mineList.concat(hs.map(h => h.loc)))].sort((a, b) => (b === focus) - (a === focus) || (R.mines[b] ? 1 : 0) - (R.mines[a] ? 1 : 0) || a - b);
    const ordered = st.opts.simul ? ((st.sim.priv[me] || {}).orders || []).filter(o => o.hand != null) : [], goalsOf = {}, idleIds = idleHands(s, me).map(x => x.id);
    let h = `<div class="sheet workSheet"><h2>⛏️ Mines and workers</h2><p class="mut">Store: ${resImg('wood')} <b>${pl.wood}</b> wood, ${resImg('stone')} <b>${pl.stone}</b> stone. A mine digs 1 for each worker in it (up to 3) <b>every other round</b> (the even rounds: next in round ${LR.nextDig(s)}), and nothing with no workers. What it digs piles up at the mine; a <b>hauler</b> carries up to 10 to one of your cities, and then you can spend it.${mode ? '' : ' <b>You can give your workers orders on your own turn.</b>'}</p>`;
    if (!locs.length) h += `<p>You have no mines or workers yet. Take wood or stone land (the log and stone icons on the map), open a mine there when you buy (20 talents), and hire workers (5 talents each).</p>`;
    for (const p of locs) {
      const kind = R.land[p], pile = R.pile[p], ms = LR.miners(s, p), here = hs.filter(x => x.loc === p);
      h += `<div class="wkGroup"><h4>${kind ? resImg(kind) : ''}${esc(P[p].name)}${R.mines[p] && s.own[p] === me ? ` <small>⛏ ${kind} mine: ${ms.length}/${LR.MINE_SLOTS} working, digs ${LR.mineYield(s, p)} every other round${LR.besieged(s, p) ? ' (besieged: nothing)' : ''}</small>` : kind ? ` <small>${kind} land, no mine yet</small>` : ''}${s.city[p] && s.own[p] === me ? ' <small>🏛️ a city: haulers unload here</small>' : ''}</h4>`;
      if (pile) h += `<div class="wkRow">📦 Pile: <b>${resAmt(pile)}</b> (a hauler on this land picks it up)</div>`;
      for (const x of here) {
        const cargo = x.cargo.wood + x.cargo.stone, inMine = ms.some(m => m.id === x.id), ord = ordered.find(o => o.hand === x.id);
        const jobBtns = mode ? `<button class="btn small" data-job="mine" data-h="${x.id}" aria-pressed="${x.job === 'mine'}">⛏ Mine</button><button class="btn small" data-job="haul" data-h="${x.id}" aria-pressed="${x.job === 'haul'}">🧺 Haul</button>` : `<span class="mut">${x.job === 'mine' ? '⛏ mining' : '🧺 hauling'}</span>`;
        const mv = (mode === 'move' || mode === 'order') && !x.moved && !ord && LR.haulReach(s, x.id).size ? `<button class="btn small go" data-mv="${x.id}">Move ▸</button>` : ord ? `<span class="mut">→ ${esc(P[ord.to].name)} <button class="btn small" data-unord="${x.id}">✕</button></span>` : x.moved && mode === 'move' ? '<span class="mut">moved</span>' : '';
        // (Dec 12) the clear orders first: the nearest mine of his trade, a pile to fetch, a city to unload at
        const gl = ord ? [] : handGoals(s, x).filter(g => !(g.here && g.kind === 'mine' && inMine && x.job === 'mine')).slice(0, 2); goalsOf[x.id] = gl;
        const goalBtns = gl.map((g, gi) => { const can = mode && (g.here || g.next != null || mode === 'job'); return `<button class="btn small${gi ? '' : ' go'} goalBtn" data-goal="${x.id}:${gi}" ${can ? '' : 'disabled'} title="${esc(g.path.map(q => P[q].name).join(' → ') || 'here')}">${handGoalText(g)} <small>(${handTurnText(g)})</small></button>`; }).join('');
        const svWhy = LR.skillOf(x) === 'surveyor' ? LR.canSurvey(s, me, x.id) : 'no';
        const sv = mode && LR.skillOf(x) === 'surveyor' ? (!svWhy ? `<button class="btn small" data-survey="${x.id}" title="A roll of the dice: ${LR.surveyChance(x)} in ${LR.SURVEY.of} to find wood or stone here. Each miss adds 1 in ${LR.SURVEY.of}; a find puts it back to ${LR.SURVEY.start} in ${LR.SURVEY.of}.${x.surveyed ? '' : ' Surveying gives up his +1 at a mine.'}">🧭 Survey here (${LR.surveyChance(x)} in ${LR.SURVEY.of})</button>` : `<small class="mut">🧭 ${esc(svWhy)} Chance ${LR.surveyChance(x)} in ${LR.SURVEY.of}.</small>`) : '';
        h += `<div class="wkRow"><span class="nm">${handLabel(s, x)}${x.job === 'mine' ? (inMine ? ' <small>working the mine</small>' : ` <small>${R.mines[p] && s.own[p] === me ? 'the mine is full or not his trade' : 'no mine here: walk him to one'}</small>`) : cargo ? ` <small>🧺 carries ${resAmt(x.cargo)} (of ${LR.haulCap(x)})</small>` : ` <small>🧺 empty (carries up to ${LR.haulCap(x)})</small>`}${idleIds.includes(x.id) ? ' <b class="idleTag">idle</b>' : ''}</span>${goalBtns}${jobBtns}${mv}${sv}</div>`;
      }
      h += '</div>';
    }
    const loot = st.leaders.filter(l => l.alive && l.pid === me && l.loot && l.loot.wood + l.loot.stone);
    if (loot.length) h += `<div class="wkGroup"><h4>💰 Loot with your legions (from before the rule changed)</h4>${loot.map(l => `<div class="wkRow">${esc(leaderName(l))} in ${esc(P[l.loc].name)}: ${resAmt(l.loot)} <small class="mut">(unloads at one of your cities)</small></div>`).join('')}</div>`;
    h += `<div class="ends"><button class="btn" data-close>Close</button></div></div>`;
    const o = overlay(h);
    o.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => { const [hid, gi] = b.dataset.goal.split(':').map(Number), g = goalsOf[hid][gi]; closeOverlay(o); handGo(hid, g); });
    o.querySelectorAll('[data-job]').forEach(b => b.onclick = () => { const a = { t: 'job', hand: +b.dataset.h, job: b.dataset.job }; closeOverlay(o); commit(me, a).then(() => { if (S.game) workersSheet(p0(+b.dataset.h)); }); });
    o.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { closeOverlay(o); clearSel(); S.hand = +b.dataset.mv; const x = s.res.hands[S.hand]; R0().focusProv(x.loc); toast('Tap a ringed province: where he goes.'); refresh(); });
    o.querySelectorAll('[data-unord]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'unorder', hand: +b.dataset.unord }); });
    o.querySelectorAll('[data-survey]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'survey', hand: +b.dataset.survey }); });
  }
  const p0 = hid => { const st = S.game; return st && st.res && st.res.hands[hid] ? st.res.hands[hid].loc : null; };
  const R0 = () => R;
  // the craftsmen for hire this round: name, trade and skill; hire (normal game) or a sealed bid (simultaneous orders)
  function craftSheet() {
    const st = S.game, me = S.viewer; if (!st || me == null || !LR.resOn(st)) return;
    const simB = st.opts.simul, my = simB ? (st.sim.priv[me] || {}) : null, cb = (my && my.cbids) || {}, amt = {};
    const list = LR.craftMarket(st);
    const rows = list.map(c => {
      const T = LR.CRAFT[c.type], min = LR.craftMin(st, c), err = simB ? null : LR.check(st, me, { t: 'craft', id: c.id }); amt[c.id] = cb[c.id] || min;
      const trade = T.res === 'either' ? `${resImg('wood')}${resImg('stone')} works either mine` : `${resImg(T.res)} works ${T.res} mines`;
      return `<div class="craftRow"><div class="who"><b>${esc(c.name)}</b>, ${esc(T.name.toLowerCase())}<span class="sk">${trade} · ${esc(LR.SKILLS[T.skill].name)}</span><small class="mut">${simB ? `Lowest bid: ${min} T.${cb[c.id] ? ` Your bid: <b>${cb[c.id]} T</b>.` : ''}` : `${min} talents.`}</small>${err && !simB ? `<br><small class="bad">${esc(err)}</small>` : ''}</div>${simB ? `<span class="stepper"><button class="btn small" data-dn="${c.id}">−</button><b id="cb-${c.id}">${amt[c.id]}</b> T<button class="btn small" data-up="${c.id}">+</button></span><button class="btn small go" data-cbid="${c.id}">${cb[c.id] ? 'Change bid' : 'Bid'}</button>${cb[c.id] ? `<button class="btn small" data-nocbid="${c.id}">Take back</button>` : ''}` : `<button class="btn small go" data-hire="${c.id}" ${err ? 'disabled' : ''}>Hire, ${min} T</button>`}</div>`;
    }).join('') || '<p class="mut">Every craftsman has been hired this round. New ones come next round.</p>';
    const o = overlay(`<div class="sheet mercSheet"><h2>🛠️ Craftsmen</h2><p class="mut">A few skilled people are offered each round, the same for everyone. ${simB ? 'Bid in secret: the best bid wins and pays it (ties: nearest the 🦅 token); the others pay nothing.' : 'Hire one on your buy step; he joins at your home.'} A craftsman works only mines of his own trade; any of them can haul. ${whyB(['worker'], 1)}</p>${rows}<div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    const bump = (id, d) => { const c = list.find(x => x.id === id), min = LR.craftMin(st, c); amt[id] = Math.max(min, amt[id] + d); o.querySelector('#cb-' + id).textContent = amt[id]; };
    o.querySelectorAll('[data-up]').forEach(b => b.onclick = () => bump(b.dataset.up, 2));
    o.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => bump(b.dataset.dn, -2));
    o.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'craft', id: b.dataset.hire }); });
    o.querySelectorAll('[data-cbid]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'cbid', id: b.dataset.cbid, gold: amt[b.dataset.cbid] }); });
    o.querySelectorAll('[data-nocbid]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'cbid', id: b.dataset.nocbid, gold: 0 }); });
  }
  // kill or recruit (normal game: on your turn, as soon as the workers are caught)
  function checkCaptives() {
    const st = S.game, me = S.viewer; if (!st || !LR.resOn(st) || st.opts.simul || me == null || !mine(me) || S.captOpen || !canAct() || st.turn !== me) return;
    const list = LR.captivesOf(st, me); if (!list.length) return;
    const n = list.reduce((a, c) => a + c.ids.length, 0), cost = LR.recruitCost(st), crafts = list.flatMap(c => c.ids).map(i => st.res.hands[i]).filter(h => h.kind === 'craft');
    S.captOpen = true;
    const ov = overlay(`<div class="sheet" style="text-align:center"><h2>⛓️ Workers caught</h2><p>You caught <b>${n}</b> worker${n > 1 ? 's' : ''} in ${list.map(c => esc(P[c.at].name)).join(' and ')}${crafts.length ? ` (with ${crafts.map(h => esc(h.name) + ' the ' + esc(LR.CRAFT[h.type].name.toLowerCase())).join(', ')})` : ''}. Pay <b>${cost} talents each</b> to bring them in, or kill them for free. You have ${st.players[me].gold} talents.</p>${tellRow('Workers caught', Tell.sim(vw(), me, { kind: 'captive', cost: cost * n }))}<div class="ends" style="justify-content:center"><button class="btn war" id="kill">Kill them (free)</button><button class="btn go" id="rec">Recruit (${cost * n} T)</button></div></div>`, true);
    ov.querySelector('#rec').onclick = () => { closeOverlay(ov); S.captOpen = false; commit(me, { t: 'captives', recruit: true }); };
    ov.querySelector('#kill').onclick = () => { closeOverlay(ov); S.captOpen = false; commit(me, { t: 'captives', recruit: false }); };
  }
  function flow(text, kind) { S.flowLog.push({ kind: kind || 'gain', text, at: Date.now() }); if (S.flowLog.length > 40) S.flowLog.shift(); toast(text, 'flow', 5000); }
  function tributeBeat(f) {
    const st = S.game; if (!st || f.pid !== S.viewer || !mine(f.pid)) return;
    S.hold.gold = Math.max(0, S.hold.gold - 1);
    const tl = Help.tributeLine(vw(), f.pid), to = st.players[f.pid].gold;
    flow(`+${f.amount} talents tribute from ${tl.prov} province${tl.prov === 1 ? '' : 's'}${tl.cities ? ` and ${tl.cities} cit${tl.cities === 1 ? 'y' : 'ies'}` : ''} (treasury ${to})`);
    tick('gold', to);
  }
  function conquerBeat(f) {
    const st = S.game, me = S.viewer; if (!st || me == null || !mine(me) || (f.pid !== me && f.was !== me)) return;
    S.hold.income = Math.max(0, S.hold.income - 1);
    const val = P[f.at].value + (st.city[f.at] ? LR.CITY_TRIB : 0), cur = S.hud.income == null ? st.players[me].income : S.hud.income;
    if (f.pid === me) { flow(`🏴 ${P[f.at].name} is yours: tribute +${val} a turn`); tick('income', cur + val); }
    else { flow(`🏳 ${st.players[f.pid].name} took ${P[f.at].name}: tribute −${val} a turn`, 'loss'); tick('income', Math.max(0, cur - val)); }
  }
  // the counters: they hold while a beat of yours is still to play, then tick to the new number
  function setStat(field, val) {
    const hold = S.hold[field] > 0 && R && R.busy(); if (!hold) S.hold[field] = 0;
    if (hold || S.ticking[field]) return;
    if (S.hud[field] != null && S.hud[field] !== val) return tick(field, val);
    S.hud[field] = val; statOut(field, val);
  }
  const statOut = (field, n) => { if (field === 'gold') $('#gold').innerHTML = `<span class="coin">T</span>${n}`; else $('#income').textContent = `+${n}`; };
  function tick(field, to) {
    const box = field === 'gold' ? $('#goldStat') : $('#incomeStat'), from = S.hud[field] == null ? to : S.hud[field]; S.hud[field] = to;
    if (from === to) { statOut(field, to); return; }
    S.ticking[field]++; const t0 = performance.now(), dur = 900; (S.tickLog = S.tickLog || []).push({ field, from, to }); if (S.tickLog.length > 20) S.tickLog.shift();
    box.classList.remove('bump', 'bumpDown'); void box.offsetWidth; box.classList.add(to > from ? 'bump' : 'bumpDown');
    const fr = now => { const k = Math.min(1, (now - t0) / dur); statOut(field, Math.round(from + (to - from) * k)); if (k < 1) requestAnimationFrame(fr); else { S.ticking[field]--; setTimeout(() => box.classList.remove('bump', 'bumpDown'), 700); if (S.game) renderHUD(); } };
    requestAnimationFrame(fr);
  }
  // ---------- since your last turn: your points and place, what changed them, and what may come (tell.js recap) ----------
  // Each person on this screen has a mark: how everyone stood at the start of their last turn. It is kept with the save.
  function trackAway(fresh, st) {
    if (!S.evLog || S.evLog.gid !== st.gid) S.evLog = { gid: st.gid, list: (st.fxq || []).slice() };
    const last = S.evLog.list.length ? S.evLog.list[S.evLog.list.length - 1].seq : -1; S.evLog.list.push(...fresh.filter(f => f.seq > last)); if (S.evLog.list.length > 900) S.evLog.list.splice(0, 300);
    if (!S.marks || S.marks.gid !== st.gid) { S.marks = store.get('lr:marks', null); if (!S.marks || S.marks.gid !== st.gid) S.marks = { gid: st.gid, by: {} }; }
    for (const p of st.players) if (!p.bot && !p.out && !S.marks.by[p.id]) S.marks.by[p.id] = { m: Tell.mark(st, p.id), seq: st.fx.seq, at: !st.opts.simul && st.turn === p.id ? st.round : st.opts.simul ? st.round : 0 };
  }
  function recapNow() {
    const st = S.game, me = S.viewer, k = S.marks && S.marks.gid === st.gid && S.marks.by[me]; if (!k || k.at === st.round || st.oly) return;
    const start = st.opts.simul ? simProjOn(st) && simCan() : canAct() && st.turn === me && st.step === 'move'; if (!start) return;
    const r = Tell.recap(vw(), me, k.m, S.evLog.list.filter(f => f.seq > k.seq), its());
    S.away = r && (k.at || r.up || r.lines.length || r.next.length) ? { r, first: !k.at, me, round: st.round } : null; S.marks.by[me] = { m: Tell.mark(st, me), seq: st.fx.seq, at: st.round }; store.set('lr:marks', S.marks);
  }
  function renderAway() {
    const box = $('#away'), st = S.game; if (st && st.phase === 'play' && S.viewer != null && mine(S.viewer)) recapNow();
    const A = S.away; if (!A || !st || A.me !== S.viewer || A.round !== st.round || S.sel != null || st.oly || (!st.opts.simul && movedCount()) || !(st.opts.simul ? simCan() : canAct() && st.turn === S.viewer && st.step === 'move')) { box.classList.add('hidden'); return; }
    const L = A.r.lines, N = A.r.next, all = L.concat(N), n = N.length ? 2 : 3;
    box.innerHTML = `<h5><span>${A.first ? 'Before your first turn' : 'Since your last turn'}<b class="${A.r.up > 0 ? 'good' : A.r.up < 0 ? 'bad' : ''}">${esc(A.r.head)}</b></span><button class="whyb" id="awayWhy">Why?</button><button class="x" aria-label="Close the summary" title="Close">✕</button></h5>${L.slice(0, n).map(l => `<p>${esc(l.t)}</p>`).join('')}${N.slice(0, 1).map(l => `<p class="next">Now: ${esc(l.t)}</p>`).join('')}`;
    box.classList.remove('hidden');
    box.querySelector('#awayWhy').onclick = () => (all.length ? tellSheet(A.r.head, all) : whySheet('place'));
    box.querySelector('.x').onclick = () => { S.away = null; renderAway(); renderCoach(); };
  }
  function clearSel() { S.sel = null; S.leader = null; S.take = null; S.galley = null; S.buy = null; S.roadFrom = null; S.hand = null; }

  // what the board should highlight right now
  function uiFor(st) {
    if (st.opts.simul) return simUi(st);
    const ui = { hover: S.hover };
    if (S.intentShow && S.intentShow.length) ui.intents = S.intentShow; // a bot camp's likely next moves, as arrows
    if (st.battle) ui.battleAt = st.battle.sea ? null : st.battle.at;
    // your planned marches, as numbered dashed arrows (only on your own screen); while planning, where a legion can go
    if (waitingMe() || (st.turn === S.viewer && mine(S.viewer) && st.step === 'move')) { const pl = planArrows(st); if (pl.length) ui.plans = pl; }
    if (S.planning && S.plan && waitingMe()) {
      const me = S.viewer; ui.sel = S.plan.p;
      ui.dests = [...LR.planReach(st, S.plan.leader, S.plan.take).entries()].map(([to, r]) => ({ to, mode: r.mode, attack: LR.enemyHere(st, to, me) || (st.own[to] !== me && st.own[to] !== -1), breach: LR.breachOf(st, me, { t: 'move', to }) != null }));
    }
    if (st.sieges && st.sieges.length) ui.sieges = st.sieges.map(x => x.at); // dug-in sieges in normal turns: the ring on the city
    handUi(st, ui);
    if (!canAct()) return ui;
    if (S.hand != null && LR.resOn(st) && st.res.hands[S.hand]) { ui.sel = st.res.hands[S.hand].loc; ui.marks = [...LR.haulReach(st, S.hand).keys()]; return ui; } // a worker picked: where he can go
    if (st.step === 'move') {
      if (S.sel != null && S.leader != null) {
        ui.sel = S.sel;
        ui.dests = [...LR.reach(st, S.leader, S.take).entries()].map(([to, r]) => ({ to, mode: r.mode, attack: LR.enemyHere(st, to, st.turn) || (st.own[to] !== st.turn && st.own[to] !== -1), breach: LR.breachOf(st, st.turn, { t: 'move', to }) != null }));
      } else if (S.galley != null) ui.seaMarks = [...LR.sailReach(st, S.galley).keys()];
    } else if (st.step === 'battle' && S.retreating) ui.marks = LR.retreatTo(st);
    else if (st.step === 'buy') {
      const pid = st.turn;
      if (S.buy === 'city') ui.marks = P.filter(p => LR.isLegal(st, pid, { t: 'buy', item: 'city', at: p.id })).map(p => p.id);
      if (S.buy === 'fort' || S.buy === 'fortS' || S.buy === 'fortR') ui.marks = P.filter(p => LR.isLegal(st, pid, { t: 'buy', item: S.buy, at: p.id })).map(p => p.id);
      if (S.buy === 'road') ui.marks = S.roadFrom == null ? P.filter(p => st.own[p.id] === pid && st.city[p.id] && p.adj.some(q => LR.isLegal(st, pid, { t: 'road', a: p.id, b: q }))).map(p => p.id) : P[S.roadFrom].adj.filter(q => LR.isLegal(st, pid, { t: 'road', a: S.roadFrom, b: q }));
      if (S.buy === 'road' && S.roadFrom != null) ui.sel = S.roadFrom;
      if (S.buy === 'galley') ui.seaMarks = galleySeas(st, pid).filter(z => LR.isLegal(st, pid, { t: 'buy', item: 'galley', at: z }));
      if (S.buy === 'mine') ui.marks = P.filter(p => LR.isLegal(st, pid, { t: 'buy', item: 'mine', at: p.id })).map(p => p.id);
    }
    return ui;
  }
  function refresh() {
    const st = S.game; if (!st || !R) return;
    S.viewer = viewerPid();
    R.setState(st, S.viewer, uiFor(st));
    renderHUD();
    if (st.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 900); }
    if (!R.busy()) { checkOffers(); checkCaptives(); }
    coverCheck();
    olyAuto(); // the Olympics: the sheet the moment calls for
    if (S.sendQ && canAct()) sendNextPlan();
  }

  // ---------- victory points (a war of N years): the live scoreboard, its sheet and the final table ----------
  const V = LR.VP, VP_ICON = { prov: '🗺️', city: '🏛️', fort: '🧱', road: '🛣️', gen: '🎖️', pris: '⛓️', home: '🏠', caesar: '🦅', win: '🏆', galley: '⛵', gold: '🪙', oath: '🗡️' };
  const VP_TEXT = { prov: `<b>1</b> for every ${6 / V.prov} talents of tribute a province pays (so ${9 * V.prov / 6} for a rich 9; a merged province pays the sum)`, city: `<b>${V.city}</b> a city`, fort: `<b>${V.fort}</b> a walled city`, road: `<b>${V.road}</b> a road (both ends still yours)`, gen: `<b>${V.gen}</b> a general still alive`, pris: `<b>${V.pris}</b> a general you hold prisoner`, home: `<b>${V.home}</b> if you hold your own capital`, caesar: `<b>${V.caesar}</b> for each rival Caesar you captured`, win: `<b>${V.win}</b> for every battle won (a triumph), attacking or defending`, galley: `<b>${V.galley}</b> a galley`, gold: `<b>1</b> for every ${V.gold} talents left in the treasury`, oath: `<b>${V.oath}</b> if you end the war an oathbreaker` };
  const VP_KEYS = Object.keys(VP_TEXT);
  function vpHelpHTML() { return `<div class="vpHelp">${VP_KEYS.map(k => `<div><span>${VP_ICON[k]}</span><b class="vk">${LR.VP_NAME[k]}</b> ${VP_TEXT[k]}</div>`).join('')}</div><p class="mut" style="margin:6px 0 0">Ties go to the bigger empire (land by tribute), then the treasury, then generals, then the Caesar later in the turn order. Capturing every rival Caesar still wins the war at once.</p>`; }
  const shortName = p => esc(String(p.name).replace(/^Caesar\s+/, ''));
  // categories down the side, Caesars across: fits a phone with six players
  function pointsTable(st, rows, winner) {
    const cols = rows.map(r => st.players[r.pid]);
    let h = `<div class="ptWrap"><table class="ptab${cols.length <= 4 ? ' few' : ''}"><tr><th></th>${cols.map(p => `<th style="--c:${COLOR(p.color)}"${p.id === winner ? ' class="win"' : ''}><img alt="" src="${icon('standard', p.color, 40)}"><span>${shortName(p)}</span></th>`).join('')}</tr>`;
    for (const k of VP_KEYS) { if (!rows.some(r => r.pts[k])) continue; h += `<tr><td title="${esc(LR.VP_NAME[k])}">${VP_ICON[k]} <span class="cn">${LR.VP_NAME[k]}</span></td>${rows.map(r => `<td${r.pid === winner ? ' class="win"' : ''}>${r.out ? '' : r.pts[k] || '·'}</td>`).join('')}</tr>`; }
    h += `<tr class="tot"><td>Total</td>${rows.map(r => `<td${r.pid === winner ? ' class="win"' : ''}>${r.out ? 'out' : r.pts.total}</td>`).join('')}</tr></table></div>`;
    return h;
  }
  const ordinal = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  function renderPoints(st, v) {
    const box = $('#vpBox'), side = $('#standings'), on = !!st.opts.years;
    side.classList.toggle('hidden', !on); box.classList.toggle('hidden', !on && !v); if (!on && !v) return;
    if (!on) { const t = Tell.tab(st, v.id), a = t.my; $('#vp').innerHTML = a ? `${ordinal(a.place)}<i>of ${t.of}</i>` : 'out'; box.querySelector('small').textContent = 'Place'; box.title = 'Your place by what your land pays: tap for why'; box.setAttribute('aria-label', 'Your place'); return; }
    box.querySelector('small').innerHTML = '🏆<span class="vpl"> Points</span>';
    const rows = LR.standings(st), mine = v ? rows.findIndex(r => r.pid === v.id) : -1;
    $('#vp').innerHTML = mine >= 0 ? `${rows[mine].pts.total}<i>${ordinal(mine + 1)}</i>` : rows[0].pts.total;
    box.title = 'Victory points: tap for the scoreboard';
    side.innerHTML = `<h3>Standings <small>${LR.roundsLeft(st)} round${LR.roundsLeft(st) === 1 ? '' : 's'} left</small></h3>` + rows.map((r, i) => { const p = st.players[r.pid]; return `<div class="srow${r.out ? ' out' : ''}" style="--c:${COLOR(p.color)}"><b>${i + 1}</b><img alt="" src="${icon('standard', p.color, 32)}"><span>${esc(p.name)}</span><em>${r.out ? 'out' : r.pts.total}</em></div>`; }).join('');
  }
  function scoreSheet() {
    const st = S.game; if (!st) return; if (!st.opts.years) return whySheet('place');
    const rows = LR.standings(st), left = LR.roundsLeft(st);
    overlay(`<div class="sheet"><h2>🏆 Victory points</h2><p>${st.phase === 'over' ? 'The war is over.' : `The war ends after round ${st.opts.roundLimit} (year ${st.opts.years}): <b>${left} round${left === 1 ? '' : 's'} left</b>, counting this one.`} The most points wins. They're counted live, so play toward them.</p>${S.viewer != null && !st.players[S.viewer].out ? effList([{ t: Tell.now(vw(), S.viewer), why: ['place'] }]) : ''}${pointsTable(st, rows, rows[0].pid)}<h3>How points are scored</h3>${vpHelpHTML()}<div class="ends"><button class="btn go" data-close>Back to the war</button></div></div>`);
  }
  $('#vpBox').onclick = () => scoreSheet();
  $('#resStat').onclick = () => workersSheet();
  $('#vetStat').onclick = () => { const st = S.game; if (!st || S.viewer == null) return; toast(`⭐ ${LR.vetCount(st, S.viewer)} of ${LR.VET_WINS} victories. You count every land battle you win, with any army. At your ${LR.VET_WINS}th you may promote one soldier who won that turn to a general, free (or decline); the count then starts again.`, null, 6000); };
  $('#incomeStat').onclick = () => { const st = S.game; if (!st || S.viewer == null) return; const tl = Help.tributeLine(vw(), S.viewer); toast(`${tl.text}. Collected after your battles, while you hold your home.`); };

  // ---------- the tablet (dock) ----------
  function renderHUD() {
    const st = S.game; if (!st) return;
    $('#game').classList.toggle('simul', !!st.opts.simul);
    $('#game').classList.toggle('res', LR.resOn(st)); // resources on: the dock's small buttons are 44 px too
    const v = S.viewer != null ? st.players[S.viewer] : null;
    const season = st.weather ? st.weather.season : 0;
    $('#season').textContent = SEASON_ICON[season];
    const yr = Math.floor((st.round - 1) / 4) + 1, Y = st.opts.years;
    $('#seasonLbl').textContent = innerWidth < 640 ? `Yr ${yr}${Y ? '/' + Y : ''}` : `${LR.SEASONS[season]} · Year ${yr}${Y ? ' of ' + Y : ''}${Y ? ` · ${LR.roundsLeft(st)} round${LR.roundsLeft(st) === 1 ? '' : 's'} left` : ''}`;
    renderPoints(st, v);
    if (S.hudViewer !== S.viewer) { S.hudViewer = S.viewer; S.hud = { gold: null, income: null }; S.hold = { gold: 0, income: 0 }; }
    setStat('gold', v ? v.gold : 0); setStat('income', v ? v.income : 0);
    if (v) $('#incomeStat').title = Help.tributeLine(vw(), v.id).text + '. Tap for more.';
    { const vl = v ? `⭐ ${Math.min(LR.VET_WINS, LR.vetCount(st, v.id) + (/promote/.test(Help.vetLine(st, v.id)) ? LR.VET_WINS : 0))}/${LR.VET_WINS}` : '', due = !!v && /promote/.test(Help.vetLine(st, v.id)); $('#vetStat').classList.toggle('hidden', !v); $('#vetStat').classList.toggle('due', due); $('#vetStat').title = v ? Help.vetLine(st, v.id) + ' victories. Tap for the rule.' : ''; if ($('#vetv').textContent !== vl) $('#vetv').textContent = vl; } // promotion by experience: "⭐ n/5 victories" in the top bar
    { const on = LR.resOn(st) && !!v; $('#resStat').classList.toggle('hidden', !on); if (on) { const k = v.wood + ':' + v.stone; if ($('#resStat').dataset.k !== k) { $('#resStat').dataset.k = k; $('#resv').innerHTML = `${resImg('wood')}${v.wood} ${resImg('stone')}${v.stone}`; $('#resStat').title = `Your store: ${v.wood} wood and ${v.stone} stone. Tap for your mines and workers.`; } } }
    $('#infl').textContent = st.opts.noInflation ? 'fixed' : `×${st.inflation}`;
    $('#inflBox').classList.toggle('calm', st.opts.noInflation || st.inflation === 1);
    const who = $('#who'), whoX = who.scrollLeft; who.innerHTML = ''; // (Dec 12) the chips keep their scroll when a rival acts
    st.players.forEach(p => {
      const peace = v && p.id !== v.id && LR.atPeace(st, v.id, p.id), oath = LR.oathbreaker(st, p.id);
      const c = el('button', 'chip' + (p.id === st.turn && st.phase === 'play' && !st.opts.simul ? ' turn' : '') + (p.out ? ' out' : ''), `<img alt="" src="${icon('standard', p.color, 48)}"><span>${esc(p.name)}</span><small>+${p.income}${peace ? ' 🕊️' : ''}${oath ? ' 🗡️' : ''} <span class="vetN" title="Victories toward a promotion (5: promote a soldier who won)">${esc(Help.vetLine(st, p.id))}</span></small>${st.sim && st.sim.token === p.id && st.phase === 'play' ? '<b class="tok" title="First-player token: goes first when things happen in order">🦅</b>' : ''}${st.sim && st.phase === 'play' && !p.out && LR.SIM_SECRET.includes(st.step) ? (st.sim.done[p.id] ? '<b class="dn" title="Done">✓</b>' : '<b class="dn thinking" title="Still deciding">…</b>') : ''}`);
      c.style.setProperty('--c', COLOR(p.color));
      c.title = `${p.name}: ${P[p.home].name}, ${p.income} talents a turn, ${p.gold} in the treasury${peace ? '. At peace with you.' : ''}${oath ? '. Oathbreaker!' : ''}`;
      c.onclick = () => diplomacy(p.id);
      who.appendChild(c);
    });
    // weather pills
    const wx = $('#wxBox'); wx.innerHTML = '';
    if (st.weather && st.opts.weather) {
      const W = st.weather, n = k => Object.values(W.land).filter(x => x === k).length, storms = Object.keys(W.sea).length;
      if (storms) wx.appendChild(el('span', '', `⛈️ ${storms} stormy sea${storms > 1 ? 's' : ''}: no sailing`));
      if (n('snow')) wx.appendChild(el('span', '', `❄️ Snow in ${n('snow')} provinces`));
      if (n('mud')) wx.appendChild(el('span', '', `🌧️ Mud in ${n('mud')} provinces`));
      if (n('sand')) wx.appendChild(el('span', '', `🌪️ Sandstorm in ${n('sand')} provinces`));
    }
    if (st.opts.weather) { const k = el('span', 'wxKeyBtn', `${SEASON_ICON[st.weather ? st.weather.season : 0]} Weather key ❓`); wx.appendChild(k); }
    for (const sp of wx.children) { sp.style.pointerEvents = 'auto'; sp.style.cursor = 'pointer'; sp.onclick = e => { e.stopPropagation(); unitKey(true); }; }
    // while a camp is being dragged the dock keeps its size, so the board doesn't move under the finger
    if (S.dragging) return;
    who.scrollLeft = whoX;
    // (Dec 12) the dock is rebuilt whenever anyone acts (a bot's secret buy too): it keeps its scroll within the same step,
    // so the shop or your orders don't jump back to the top under your thumb each time a rival decides something
    const hint = $('#hint'), panel = $('#panel'), pKey = st.step + ':' + st.round + ':' + S.viewer + ':' + (S.sel != null) + ':' + (S.hand != null), pY = S.panelKey === pKey ? panel.scrollTop : 0; S.panelKey = pKey; panel.innerHTML = '';
    requestAnimationFrame(() => { if (S.panelKey === pKey && pY && panel.scrollTop !== pY) panel.scrollTop = pY; });
    const cur = st.players[st.turn], can = canAct();
    if (st.phase === 'over') { hint.innerHTML = st.winner != null ? `<b>${esc(st.players[st.winner].name)}</b> rules Rome.` : 'The war is over.'; const b = el('button', 'btn go', 'Menu'); b.onclick = () => gameOver(); panel.appendChild(row([b])); }
    else if (st.oly) olyPanel(st, hint, panel); // the Olympics: everything else waits
    else if (st.opts.simul) simPanel(st, hint, panel);
    else if (!can && S.planning && waitingMe() && !(R.arena && R.arena())) planPanel(st, hint, panel);
    else if (st.step === 'battle' || (S.bv && R.busy())) { battlePanel(st, can); if (!can) { const w = waitRow(); if (w) panel.appendChild(w); } }
    else if (!can && S.seq && R.busy()) seqPanel(st, hint, panel);
    else if (!can) { hint.innerHTML = R.busy() ? '' : `${cur.bot ? '' : 'Waiting for '}<b>${esc(cur.name)}</b>${cur.bot ? ' is ' + (st.step === 'buy' ? 'spending the treasury.' : 'marching.') : '.'}` + (waitingMe() ? ' <b>You can act now</b>, before your turn: plan your marches, muster your camps or send envoys.' : ''); const w = waitRow(); if (w) panel.appendChild(w); }
    else if (st.step === 'move') movePanel(st);
    else if (st.step === 'buy') buyPanel(st);
    if (!st.oly) { const tr = tableRow(st); if (tr && (S.sel == null || tr.querySelector('#promoteBtn'))) { if (tr.querySelector('#promoteBtn')) panel.insertBefore(tr, panel.firstChild); else panel.appendChild(tr); } } // a promotion offer goes on top: it ends with the turn
    if (R.busy() && st.phase === 'play' && !mine(st.turn) && !fastBots() && !panel.querySelector('#seqSkip')) { const w = panel.querySelector('.waitActs'); if (w) w.appendChild(skipBtn()); else panel.appendChild(row([skipBtn()])); }
    // the chronicle (wide screens)
    const lg = $('#log'); lg.innerHTML = '';
    st.log.slice().reverse().slice(0, 60).forEach(l => { const d = el('div', l.big ? 'big' : '', esc(l.t)); if (l.who != null && st.players[l.who]) d.style.setProperty('--c', COLOR(st.players[l.who].color)); lg.appendChild(d); });
    renderAway(); renderCoach(); tourHi();
  }
  // ---------- the 💡 advice line: the most useful next move, and why, from what your seat can see ----------
  const coachOn = () => !Watch.on && store.get('lr:coach', true) !== false;
  function renderCoach() {
    const box = $('#coachLine'), st = S.game, me = S.viewer;
    if (!coachOn() || !st || me == null || !mine(me) || st.phase !== 'play' || (R && R.arena && R.arena()) || S.sel != null || !$('#away').classList.contains('hidden')) { box.classList.add('hidden'); return; } // a legion picked, or the recap: those speak instead
    let a = null; try { a = Help.advice(vw(), me, { intents: its() })[0]; } catch (e) { a = null; }
    if (!a || a.k === 'buy' || a.k === 'choose' || (a.k === 'battle' && canAct())) { box.classList.add('hidden'); return; } // the battle and the shop say it themselves
    if (box.dataset.text !== a.text) {
      box.innerHTML = `<button class="go2" title="Show me">💡 <span>${esc(Help.boardNames(a.text))}</span></button>${whyB(Tell.adviceWhy(vw(), me, a)).replace('class="whyb"', 'class="whyb" data-off="1"')}`;
      box.dataset.text = a.text;
    }
    box.dataset.k = a.k; box.classList.remove('hidden');
    box.querySelector('.go2').onclick = () => adviceGo(a);
  }
  // tap the line: open the right sheet, start the right purchase, or fly to the place it means
  function adviceGo(a) {
    const st = S.game; if (!st) return; const can = canAct();
    if (a.tab === 'oly') { S.olyKey = null; return olyOpen(true); } // the Olympics
    if (a.tab === 'diplomacy') return diplomacy();
    if (a.tab === 'table') return tableSheet();
    if (a.tab === 'promote') { const b = document.querySelector('#promoteBtn'); if (b) { if (a.prov != null) R.focusProv(a.prov); b.scrollIntoView({ block: 'center' }); b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } return; }
    if (a.tab === 'gen' && can && st.step === 'buy') { const b = document.querySelector('#panel .shop [data-item="gen"]'); if (b) { b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } return; }
    if (a.tab === 'score') return scoreSheet();
    if (a.tab === 'plan') return waitingMe() ? startPlanning() : undefined;
    if (a.tab === 'workers') { if (a.prov != null) R.focusProv(a.prov); return workersSheet(a.prov); }
    if (a.tab === 'captives') { S.captOpen = false; return checkCaptives(); }
    if ((a.tab === 'worker' || a.tab === 'mine') && (canAct() || simCan())) { const b = document.querySelector(`#panel .shop [data-item="${a.tab}"]`); if (b) { b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } if (a.tab === 'mine') { S.buy = 'mine'; if (a.prov != null) R.focusProv(a.prov); refresh(); } return; }
    if (a.tab === 'muster' && can && a.prov != null) { R.focusProv(a.prov); return musterSheet(a.prov); }
    if (a.tab === 'end') { const b = document.querySelector('#panel .btn.war, #panel .btn.go'); if (b) { b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } return; }
    if (can && st.step === 'buy' && a.tab) {
      if (a.tab === 'i' || a.tab === 'c' || a.tab === 'k') { const b = document.querySelector(`#panel .shop [data-item="${a.tab}"]`); if (b) { b.classList.add('flashHi'); setTimeout(() => b.classList.remove('flashHi'), 1600); } if (a.prov != null) R.focusProv(a.prov); return; }
      S.buy = a.tab; S.roadFrom = a.tab === 'road' && a.prov != null ? a.prov : null; if (a.prov != null) R.focusProv(a.prov); return refresh();
    }
    if (can && st.step === 'move' && (a.k === 'attack' || a.k === 'take') && a.prov != null) { selectProvince(st, a.prov); R.focusProv(a.target != null ? a.target : a.prov); return; }
    if (a.prov != null) { R.focusProv(a.prov); setTimeout(() => { if (!S.game) return; const xy = R.proj ? R.proj(P[a.prov].x, P[a.prov].y) : null; if (xy && xy[0] > -1e3) showCard({ kind: 'prov', id: a.prov }, xy[0], xy[1], true); }, 700); }
  }
  const row = (items, cls) => { const r = el('div', cls || 'acts'); items.forEach(x => r.appendChild(x)); return r; };
  const btn = (text, cls, fn, disabled) => { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = fn; if (disabled) b.disabled = true; return b; };

  // the words for one march, worked out once per state of the game
  function tellMarch(pid, lid, u, o) {
    const st = S.game, k = [st.gid, st.v, pid].join(':'), id = [lid, u.i, u.c, u.k, o.to].join(':'); if (!S.mCache || S.mCache.k !== k) S.mCache = { k, m: {} };
    if (!(id in S.mCache.m)) { try { S.mCache.m[id] = Tell.march(vw(), pid, lid, u, o); } catch (e) { S.mCache.m[id] = null; } } return S.mCache.m[id];
  }
  // the same words for a march planned while you wait: told as if your turn began now, on top of the marches planned
  // before it (`before`: how many of them; the one being changed doesn't count). { v, opts, tell(o) }, or null
  function aheadOf(lid, u, before) {
    const st = S.game, me = S.viewer, all = plansOf(), list = (before == null ? all : all.slice(0, before)).filter(x => x.leader !== lid);
    const k = [st.gid, st.v, me, JSON.stringify(list)].join(':'); if (!S.aCache || S.aCache.at !== st.gid + ':' + st.v) S.aCache = { at: st.gid + ':' + st.v, v: {}, m: {} };
    const C = S.aCache; if (!(k in C.v)) { try { C.v[k] = Tell.ahead(vw(), me, list); } catch (e) { C.v[k] = null; } }
    const v = C.v[k]; if (!v) return null;
    const id = o => k + '|' + [lid, u.i, u.c, u.k, o.to].join(':');
    return { v, opts: Help.marchOptions(v, me, lid, u), tell: o => { const i = id(o); if (!(i in C.m)) { try { C.m[i] = Tell.march(v, me, lid, u, o); } catch (e) { C.m[i] = null; } } return C.m[i]; } };
  }
  // where a legion can go, one row each: what it is, what it does to you, and its Why?
  function marchBox(opts, tell, pick, verb) {
    const box = el('div', 'mopts');
    for (const o of opts) {
      const m = tell(o), b = el('button', o.kind, m ? `${esc(m.head)}<small>${esc(m.eff)}</small>` : esc(o.text)); b.dataset.to = o.to;
      const go = b.onclick = () => pick(o);
      b.onpointerenter = () => { S.hover = o.to; R.setState(S.game, S.viewer, uiFor(S.game)); };
      b.onpointerleave = () => { S.hover = null; R.setState(S.game, S.viewer, uiFor(S.game)); };
      const w = el('div', 'mopt'); w.appendChild(b); if (m) { const y = el('button', 'whyb', 'Why?'); y.onclick = () => { Snd.click(); tellSheet(m.head, m.lines, verb, go); }; w.appendChild(y); } box.appendChild(w);
    }
    return box;
  }
  // your planned marches: who goes where, what it does to you as things stand now, Why?, and ✕ to drop it
  function planBox(st) {
    const box = el('div', 'planList told');
    plansOf().forEach((x, i) => {
      const Lx = st.leaders[x.leader], A = aheadOf(x.leader, x.u, i), o = A && A.opts.find(q => q.to === x.to), m = o && A.tell(o), ok = A ? !!o : LR.planReach(st, x.leader, x.u).has(x.to);
      const d = el('div', 'planItem' + (ok ? '' : ' stale'), `<b>${i + 1}</b><span>${esc(leaderName(Lx))}${LR.count(x.u) ? ` (${LR.count(x.u)})` : ''} → ${esc(P[x.to].name)}${ok ? m && m.eff ? `<small>${esc(m.eff)}</small>` : '' : '<small>out of reach now</small>'}</span>`);
      if (m) { const y = el('button', 'whyb', 'Why?'); y.onclick = () => { Snd.click(); tellSheet(m.head, m.lines); }; d.appendChild(y); }
      const xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Drop this plan'); xb.onclick = () => dropPlan(x.leader); d.appendChild(xb); box.appendChild(d);
    });
    return box;
  }
  /* who still has something to do on the march: a leader who can go somewhere with troops (his own, or the free ones in
   * his camp, counted once), or a hero, who fights alone. A general with no troops isn't idle: he has nobody to lead */
  function idleLegions(st, pid) {
    const pools = new Set();
    return st.leaders.filter(l => {
      if (!l.alive || l.pid !== pid || l.moved) return false;
      const u = legionTake(st, l), own = l.u && LR.count(l.u); if (!LR.count(u) && !LR.isHero(l)) return false;
      if (LR.count(u) && !own && pools.has(l.loc)) return false;
      if (!LR.reach(st, l.id, u).size) return false;
      if (!own && LR.count(u)) pools.add(l.loc); return true;
    });
  }
  function movePanel(st) {
    const pid = st.turn, hint = $('#hint'), panel = $('#panel'), simP = !!st.simProj;
    const march = q => (simP ? simOrderTo(st, q) : tryMarch(S.game, q));
    const doneBtn = () => (simP ? btn('✓ Done', 'go', () => simDone()) : btn('Done marching', 'war', endMove));
    if (S.sel != null && S.leader != null) {
      const p = S.sel, L = st.leaders[S.leader], f = LR.fresh(st, p, pid);
      const dests = LR.reach(st, S.leader, S.take);
      const war = [...dests.keys()].filter(q => LR.enemyHere(st, q, pid) || (st.own[q] !== pid && st.own[q] !== -1)).length;
      hint.innerHTML = `${L.kind === 'caesar' ? '<b>You, Caesar,</b>' : `<b>General ${esc(LR.genName(st, L))}</b>`} in ${esc(Tell.short(p))}${LR.count(S.take) ? ` ${L.kind === 'caesar' ? 'lead' : 'leads'} <b>${LR.desc(S.take)}</b>` : ` ${L.kind === 'caesar' ? 'ride' : 'rides'} alone`}. Where to?${L.kind === 'caesar' ? ' If you are caught, you lose.' : war ? ' Red means war.' : ''}`;
      // leaders here
      const ls = LR.leadersAt(st, p, pid); const lr = el('div', 'leaders');
      ls.forEach((l, i) => { const b = el('button', '', `<img alt="" src="${icon(l.kind, st.players[pid].color, 60)}">${l.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(st, l)}${l.moved ? ' ✓' : ''}`); b.setAttribute('aria-pressed', l.id === S.leader); b.disabled = l.moved; b.onclick = () => { S.leader = l.id; S.take = legionTake(st, l); refresh(); }; lr.appendChild(b); });
      // his legion, and a way to change it
      const ar = el('div', 'steppers');
      ar.appendChild(el('div', 'legionNote', `${['i', 'c', 'k'].filter(k => S.take[k]).map(k => `<img alt="" src="${icon(k, st.players[pid].color, 44)}">${S.take[k]}`).join(' ') || 'No troops'} · ${LR.count(S.take)}/${LR.LEGION} in this legion${LR.regiment(S.take) ? ' · <b>regiment bonus +1</b>' : ''}`));
      { const ab = btn('⚙ Army', 'small', () => musterSheet(p)); ab.id = 'armyBtn'; ab.title = 'Change who marches with whom (muster)'; ar.appendChild(ab); }
      // the real choices, side by side: where this legion can go and what each gives or risks (tap one to march)
      const opts = Help.marchOptions(vw(), pid, S.leader, S.take).slice(0, 8);
      if (opts.length) {
        const box = marchBox(opts, o => tellMarch(pid, S.leader, S.take, o), o => { if (!march(o.to)) whyToast(`March to ${P[o.to].name}`, Help.marchChecklist(vw(), pid, { leader: S.leader, i: S.take.i, c: S.take.c, k: S.take.k, to: o.to })); }, 'March');
        panel.appendChild(box);
      }
      if (ls.length > 1) panel.appendChild(lr); panel.appendChild(ar);
      const left = LR.canLeave(st, p, pid, S.leader, S.take), stay = LR.count(LR.units(st, p, pid)) - LR.count(S.take);
      if (!left) hint.innerHTML += ` <b>${stay} troop${stay > 1 ? 's stay' : ' stays'} behind with no leader and can't march.</b>${whyB(['unled'], 1)}`;
      panel.appendChild(row([btn('Back', 'small', () => { clearSel(); refresh(); }), el('span', 'grow'), doneBtn()]));
      return;
    }
    if (S.galley != null) {
      hint.innerHTML = 'Your <b>galley</b> can sail up to two seas. Tap a ringed sea. (Storms close a sea.)';
      panel.appendChild(row([btn('Back', 'small', () => { clearSel(); refresh(); }), el('span', 'grow'), doneBtn()]));
      return;
    }
    if (S.hand != null && LR.resOn(st) && st.res.hands[S.hand]) { // a worker picked: tap where he goes
      const x = st.res.hands[S.hand];
      hint.innerHTML = `<b>${x.kind === 'craft' ? esc(x.name) : 'A worker'}</b> in ${esc(P[x.loc].name)}${x.cargo.wood + x.cargo.stone ? ` carrying ${resAmt(x.cargo)}` : ''}: tap a ringed province (your own or unclaimed land, no enemies). At one of your cities he unloads; on land you hold he picks up the pile.`;
      panel.appendChild(row([btn('Back', 'small', () => { S.hand = null; refresh(); }), btn('⛏ Workers', 'small', () => workersSheet(x.loc)), el('span', 'grow'), doneBtn()]));
      return;
    }
    const ready = idleLegions(st, pid);
    const gal = st.galleys.filter(g => g.alive && g.pid === pid && !g.moved).length;
    hint.innerHTML = `${whyB(['place'], 1)}<b>March.</b> ${esc(Tell.now(vw(), pid))} Tap a camp${gal ? ' or your galley' : ''}, then where it goes.`;
    // marches planned while you waited: one tap sends them, one after another, each checked and played out
    const plans = simP ? [] : plansOf();
    if (simP) { hint.innerHTML = `${whyB(['place'], 1)}<b>Orders, in secret.</b> ${esc(Tell.now(vw(), pid))} Tap a camp${gal ? ' or your galley' : ''}, then where it goes. Everyone marches at once.`; simOrderList(st, panel); }
    if (S.sendQ) hint.innerHTML = `<b>Your planned marches</b> go out one by one (${S.sendQ.length} to go).`;
    else if (plans.length) {
      hint.innerHTML = `📜 <b>You planned ${plans.length} march${plans.length === 1 ? '' : 'es'}</b> while you waited (the dashed arrows). March them now, or change any first.`;
      const gb = btn(`▶ March them (${plans.length})`, 'go', () => sendPlans()); gb.id = 'sendPlans';
      panel.appendChild(row([gb, btn('Clear plans', 'small', () => { savePlans([]); refresh(); })])); panel.appendChild(planBox(st));
    }
    // (Dec 12) one button walks through everything still to do: legions that can march, then idle workers
    const idleW = idleHands(st, pid), todo = ready.map(l => ({ p: l.loc, leader: l.id })).concat(idleW.map(x => ({ p: x.loc, hand: x.id })));
    const jump = btn(`Next idle unit (${todo.length})`, 'small', () => { if (!todo.length) return; const k = (S.idleI | 0) % todo.length, t = todo[k] || todo[0]; S.idleI = k + 1; R.focusProv(t.p); if (t.hand != null) { clearSel(); refresh(); workersSheet(t.p); } else { S.leader = t.leader; selectProvince(st, t.p); } }, !todo.length); jump.id = 'nextIdle';
    const wk = LR.resOn(st) ? [(() => { const b = btn(idleW.length ? `👷 ${idleW.length} idle worker${idleW.length > 1 ? 's' : ''}: assign` : '⛏ Workers', 'small' + (idleW.length ? ' idleW' : ''), () => workersSheet(idleW.length ? idleW[0].loc : undefined)); b.id = 'workersBtn'; return b; })()] : [];
    panel.appendChild(row(simP ? [jump].concat(wk, [el('span', 'grow'), doneBtn()]) : [jump, btn('🕊️ Diplomacy', 'small', () => diplomacy())].concat(wk, [el('span', 'grow'), btn('Done marching', 'war', endMove)])));
  }
  function endMove() {
    const st = S.game;
    const idle = idleLegions(st, st.turn).some(l => l.kind === 'general' && P[l.loc].adj.some(q => st.own[q] !== st.turn));
    const go = () => { clearSel(); commit(st.turn, { t: 'endMove' }); };
    if (idle && !S.warnedIdle) { S.warnedIdle = true; confirmSheet('Finish marching?', 'Some legions on your borders haven\'t moved yet. Battles start next, then tribute and buying.', 'Finish', go); } else go();
  }
  // the legion a leader marches with: his own army, or (if nobody here has one yet) the free troops, as before
  function legionTake(st, L) {
    if (L.u && LR.count(L.u)) return { i: L.u.i, c: L.u.c, k: L.u.k };
    const here = LR.leadersAt(st, L.loc, L.pid);
    if (here.some(l => !l.moved && l.u && LR.count(l.u))) return { i: 0, c: 0, k: 0 };
    if (L.kind === 'caesar' && here.some(l => l.kind === 'general' && !l.moved)) return { i: 0, c: 0, k: 0 };
    const f = LR.fresh(st, L.loc, L.pid), pl = LR.pool(st, L.loc, L.pid);
    return LR.capLegion({ i: Math.min(f.i, pl.i), c: Math.min(f.c, pl.c), k: Math.min(f.k, pl.k) });
  }
  function pickLeader(st, p, pid) {
    const ls = LR.leadersAt(st, p, pid).filter(l => !l.moved); if (!ls.length) return null;
    const cur = ls.find(l => l.id === S.leader); if (cur) return cur;
    return ls.find(l => l.kind === 'general' && LR.count(l.u || {})) || ls.find(l => LR.count(l.u || {})) || ls.find(l => l.kind === 'general') || ls[0];
  }
  function selectProvince(st, p) {
    const pid = st.turn, ls = LR.leadersAt(st, p, pid).filter(l => !l.moved);
    if (!ls.length) return false;
    const L = pickLeader(st, p, pid);
    S.sel = p; S.leader = L.id; S.take = legionTake(st, L); S.galley = null;
    Snd.click(); refresh(); return true;
  }

  function tellBattle() { const st = S.game, k = st.gid + ':' + st.v; if (!S.bCache || S.bCache.k !== k) { let t = null; try { t = Tell.battle(vw(), S.viewer); } catch (e) { t = null; } S.bCache = { k, t }; } return S.bCache.t; }
  function battlePanel(st, can) {
    const hint = $('#hint'), panel = $('#panel'), b = st.battle, bv = S.bv || (b ? { at: b.at, sea: b.sea, att: b.att, def: b.def } : null);
    if (!bv) { hint.innerHTML = ''; return; }
    const where = bv.sea ? SEA[bv.at].name : P[bv.at].name;
    const A = st.players[bv.att], D = st.players[bv.def];
    const sg = !!(st.battle && st.battle.siege && !bv.sea && st.battle.at === bv.at);
    const wallsNow = sg && LR.wallsUp(st, bv.at), blind = wallsNow && !LR.siegeCats(st, st.battle); // deeper sieges (Dec 6, 2026)
    hint.innerHTML = sg ? `🏰 <b>Siege of ${where}</b>${bv.winner != null ? `: ${esc(st.players[bv.winner].name)} wins!` : wallsNow ? `: ${esc(Help.wallLine(st, bv.at))} Each exchange the defenders fire, then ${blind ? '<b>no catapults: the walls hold</b> (dig in to starve the city, or retreat)' : `your catapults roll one die at the outer wall (${LR.batterNeed(LR.wallLayers(st, bv.at).slice(-1)[0].m, LR.siegeCats(st, st.battle), LR.resOn(st) && st.res.hands.some(h => h.alive && h.pid === st.battle.att && h.loc === bv.at && /engineer|sapper/.test(LR.skillOf(h) || '')) ? 1 : 0)}+ breaks it); your other troops can\'t reach the defenders until every wall is down`}.` : `: the defenders fire first, then the attackers.${st.battle.old ? ' The siege goes on; troops that just arrived don\'t shoot yet.' : ''}`}` : st.battle && st.battle.relief && st.battle.at === bv.at ? `🛡️ <b>Relief attack at ${where}</b>${bv.winner != null ? `: ${esc(st.players[bv.winner].name)} wins!` : ': the city is sealed, so only the relief column fights. The besiegers fire first each exchange.'}` : `⚔️ <b>Battle ${bv.sea ? 'at sea in ' : 'for '}${where}</b>${bv.winner != null ? `: ${esc(st.players[bv.winner].name)} wins!` : ''}`;
    const side = (who, pl) => {
      const left = bv.left ? bv.left[who] : (bv.sea ? { g: LR.galleysAt(st, bv.at, pl.id).length } : st.battle && st.battle.relief && who === 'att' ? LR.reliefOf(st, bv.at, pl.id) : LR.units(st, bv.at, pl.id)); // reliefAttack: only the column
      const div = el('div', 'side'); div.style.setProperty('--c', COLOR(pl.color));
      div.appendChild(el('h4', '', esc(pl.name.replace(' (bot)', '')) + (who === 'att' ? ' attacks' : ' defends')));
      const u = el('div', 'u');
      if (bv.sea) u.innerHTML = `<span>⛵ ${left.g || 0}</span>`;
      else for (const k of ['i', 'c', 'k']) if (left[k]) u.appendChild(el('span', '', `<img alt="" src="${icon(k, pl.color, 50)}">${left[k]}`));
      if (!u.children.length && !bv.sea) u.innerHTML = '<span>none left</span>';
      div.appendChild(u);
      const dice = el('div', 'dice');
      if (bv.shots) for (const s of bv.shots.filter(x => x.who === who)) { const d = el('div', 'die roll' + (s.hit ? ' hit' : '') + (s.roll === 0 ? ' auto' : ''), s.roll === 0 ? '✓' : String(s.roll)); d.title = `Needs ${s.need}+ to hit ${({ i: 'infantry', c: 'cavalry', k: 'a catapult', g: 'a galley' })[s.kind]}`; dice.appendChild(d); }
      div.appendChild(dice);
      if (!bv.sea && st.battle) { const adv = LR.advantage(st, st.battle)[who], uu = LR.units(st, bv.at, pl.id); if (adv) div.appendChild(el('small', '', `+${adv} advantage (${[uu.k && 'catapults', LR.regiment(uu) && 'regiment bonus', who === 'def' && LR.wallDef(st, bv.at) && (st.fort[bv.at] > 1 ? 'stone walls +2' : LR.resOn(st) ? 'wooden walls' : 'walls'), LR.unled(st, bv.at, (who === 'att' ? st.players[bv.def] : st.players[bv.att]).id) && 'enemy has no leader'].filter(Boolean).join(', ') || 'oathbreaker'})`)); else if (LR.regiment(uu)) div.appendChild(el('small', '', 'Regiment bonus +1 (cancelled out)')); }
      if (!bv.sea && st.weather && st.weather.land[bv.at] === 'snow' && who === 'att') div.appendChild(el('small', '', '❄️ attacking in snow: −1'));
      return div;
    };
    const box = el('div', 'battle'); box.appendChild(side('att', A)); box.appendChild(el('div', 'mid', 'vs')); box.appendChild(side('def', D));
    panel.appendChild(box);
    if (sg && LR.deepOn(st)) panel.appendChild(wallBar(st, bv.at)); // deeper sieges: the walls still standing, outermost last
    if (can && st.battle && st.battle.att === st.turn) {
      const tb = tellBattle(); if (tb) { panel.insertAdjacentHTML('afterbegin', tellRow('This battle', tb.lines)); if (tb.short) panel.firstElementChild.querySelector('span').textContent = tb.short; }
      if (S.retreating && R.arena && R.arena()) { hint.innerHTML += ' Fall back to:'; panel.appendChild(row(LR.retreatTo(st).map(q => btn('↩ ' + P[q].name, '', () => { S.retreating = false; commit(st.turn, { t: 'retreat', to: q }); })).concat([btn('Cancel', 'small', () => { S.retreating = false; refresh(); })]))); return; }
      if (S.retreating) { hint.innerHTML += ' Tap a highlighted province to fall back.'; panel.appendChild(row([btn('Cancel', 'small', () => { S.retreating = false; refresh(); })])); return; }
      const to = LR.retreatTo(st), rchk = Help.retreatChecklist(vw(), st.turn);
      const rb = btn('Retreat', 'small' + (rchk.ok ? '' : ' off'), () => { if (!rchk.ok) { Snd.bad(); return whyToast('Retreat', rchk); } if (to.length === 1) commit(st.turn, { t: 'retreat', to: to[0] }); else { S.retreating = true; refresh(); } });
      if (!rchk.ok) { rb.setAttribute('aria-disabled', 'true'); rb.title = rchk.first.slice(2); }
      if (st.battle.siege) { // sieges in normal turns: one exchange, then storm, dig in or retreat
        const dg = btn('⛏️ Dig in', 'go' + (st.battle.fired ? '' : ' off'), () => { if (!st.battle.fired) { Snd.bad(); return toast('Fight at least one exchange first.'); } commit(st.turn, { t: 'dig' }); }); dg.id = 'digBtn'; dg.title = 'Stop the assault and stay: the city is trapped and the siege goes on in your next turn'; if (!st.battle.fired) dg.setAttribute('aria-disabled', 'true');
        rb.title = rchk.ok ? 'Leave the siege: the defenders get one parting roll' : rb.title;
        const sb = btn('⚔ Storm it', 'war' + (blind ? ' off' : ''), () => { if (blind) { Snd.bad(); return toast('No catapults: you can\'t storm while a wall stands. Fight an exchange, dig in to starve the city, or retreat.'); } commit(st.turn, { t: 'fight', all: true }); }); sb.id = 'stormBtn';
        if (blind) { sb.setAttribute('aria-disabled', 'true'); sb.title = 'Only catapults break walls'; } else if (wallsNow) sb.title = 'Exchanges to the end: the catapults break the walls, then everyone fights';
        const r = row([btn('Fight an exchange', '', () => commit(st.turn, { t: 'fight', all: false })), sb, dg, el('span', 'grow'), rb]); r.classList.add('choiceRow', 'siegeRow'); panel.appendChild(r);
      } else
      panel.appendChild(row([btn('Fight a round', '', () => commit(st.turn, { t: 'fight', all: false })), btn('Fight to the end', 'war', () => commit(st.turn, { t: 'fight', all: true })), el('span', 'grow'), rb]));
    } else if (!R.busy() && st.step !== 'battle') S.bv = null;
  }

  // deeper sieges (Dec 6, 2026): a city's walls as chips, innermost first, each with the catapult hits it can still take
  function wallBar(st, p) {
    const ls = LR.wallLayers(st, p), d = el('div', 'wallBar');
    d.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0;font-size:14px';
    d.appendChild(el('b', '', ls.length ? `🧱 Walls of ${esc(P[p].name)}:` : `🧱 ${esc(P[p].name)}: every wall is down`));
    ls.forEach((l, i) => { const c = el('span', 'wallChip', `${l.m === 'stone' ? '🪨' : l.m === 'ramp' ? '🧱' : '🪵'} ${LR.WALL_NAME[l.m] || 'wall'} (${LR.batterNeed(l.m, 1, 0)}+)${i === ls.length - 1 ? ' ⬅ outer' : ''}`); c.style.cssText = `padding:4px 8px;border-radius:8px;border:2px solid ${l.m === 'stone' ? '#8a8f98' : '#a0702e'};background:${l.d ? '#f6dcc4' : '#f4efe6'};color:#2b2116;font-weight:600;min-height:28px;display:inline-flex;align-items:center`; d.appendChild(c); });
    d.title = 'One catapult hit breaks a wall. The catapults roll one die an exchange: a palisade 4+, a rampart or a plain wall 5+, a stone wall 6 (less 1 for each catapult beyond the first and for a sapper or engineer, never below 2). While one stands, only catapults can hurt the city.';
    // the catapults' last rolls at these walls in this battle (4+ a hit), as dice
    const fq = st.fxq || [], b0 = fq.filter(f => f.kind === 'battle' && f.at === p && !f.sea).pop(), bt = fq.filter(f => f.kind === 'batter' && f.at === p && (!b0 || f.seq > b0.seq)).pop();
    if (bt) { const dz = el('span', 'dice'); dz.style.cssText = 'display:inline-flex;gap:4px;align-items:center;margin-left:6px'; dz.appendChild(el('small', '', '🪨 the catapults\' die')); for (const x of bt.shots) { const e = el('div', 'die roll' + (x.hit ? ' hit' : ''), String(x.roll)); e.title = `Needs ${x.need}+ to hit the wall`; dz.appendChild(e); } d.appendChild(dz); }
    return d;
  }
  // Andy (Nov 29): "a key on the units": what each thing in the shop does, as a one-line tag on its button and a full key
  const UNIT_TAG = { hero: 'level 5, alone as 2 infantry', gen: 'leads a legion', i: 'cheap, sturdy', c: 'fast, tough', k: '+1 to hit', galley: 'carries a legion', city: `+${LR.CITY_TRIB} tribute`, fort: '+1 defending', fortR: 'wood and stone', fortS: '+2 defending', road: 'fast travel', worker: 'mines or hauls', mine: 'digs wood or stone' };
  function unitKey(weatherFirst) {
    const st = S.game, me = st && st.players[st.turn], col = me ? me.color : LR.COLORS[1].hex;
    const pr = k => { try { return st ? LR.price(st, k) + ' T' : ''; } catch (e) { return ''; } };
    const row2 = (key, kind, name, what) => `<div class="keyRow"><img alt="" src="${icon(kind, col, 60)}"><div><b>${name}</b> <span class="kp">${key === 'road' ? 'free' : pr(key)}</span><br>${what}</div></div>`;
    overlay(`<div class="sheet"><h2>Key: units and weather</h2>
      <h3>Troops (they march only with a Caesar or general, up to 7 in a legion)</h3>
      ${row2('i', 'i', 'Infantry', 'The cheap backbone of a legion. Moves 1 province. Enemies hit it on a <b>4+</b>, so it dies first. Buy lots to soak up hits.')}
      ${row2('c', 'c', 'Cavalry', 'Harder to hit: enemies need a <b>5+</b>. A legion of only cavalry moves <b>2</b> provinces, great for grabbing empty land and raids.')}
      ${row2('k', 'k', 'Catapult', 'Every catapult gives <b>+1 to all your rolls</b> in a battle. Hardest to hit (<b>6+</b>), but slow (moves 1) and pricey. One or two makes a big difference.')}
      <div class="keyNote"><b>Combined arms:</b> a legion with infantry, cavalry <i>and</i> a catapult gets the <b>regiment bonus</b>, another +1 to every roll. Bonuses on both sides cancel out; only the difference counts.</div>
      <h3>Ships and buildings</h3>
      ${row2('galley', 'galleyIcon', 'Galley', 'Launched next to any city of yours (home first). Ferries a whole legion across up to 2 seas to any coast. Galleys fight other galleys (hit on a <b>3+</b>), and storms close a sea.')}
      ${row2('city', 'city', 'City', `Founded in a province you hold. Pays <b>+${LR.CITY_TRIB} tribute</b> every turn, so it pays for itself in ${Math.ceil((st ? LR.price(st, 'city') : 32) / LR.CITY_TRIB)} turns. Cities can be joined by roads.`)}
      ${st && LR.deepOn(st) ? row2('fort', 'fort', 'Walls (Sieges on)', `Up to <b>${LR.WALL_MAX} walls</b> around a city of yours, each bought as one more layer, in any mix. ${LR.resOn(st) ? 'A <b>palisade</b> (2 wood) is hit on <b>4+</b>, a <b>rampart</b> (1 wood, 1 stone) on <b>5+</b>, a <b>stone wall</b> (2 stone) on a <b>6</b>.' : 'A wall is hit on <b>5+</b>.'} One hit breaks a wall. While a wall stands, attackers can only batter it with catapults (<b>one die</b> an exchange for all of them; each catapult beyond the first, and a sapper or engineer, takes 1 off, never below 2) and the defenders shoot every exchange. No repairs; no building walls in a city under siege. Troops inside your own walls don\'t need a leader.`) : row2('fort', 'fort', 'Walls', 'Walls a city of yours. Its defenders get <b>+1</b> in battle, and troops inside your own walls don\'t need a leader to fight at full strength.')}
      ${row2('road', 'roadIcon', 'Road', 'Free. Joins two neighbouring cities of yours. A legion in a city can march any distance along your roads in one move.')}
      ${st && LR.resOn(st) ? `<h3 id="resKey">Resources</h3>
      <div class="keyRow">${resImg('wood', 'kic')}<div><b>Wood land</b> <span class="kp">a log on the map</span><br>Open a <b>mine</b> here (${LR.price(st, 'mine')} T) to dig wood. Each wood takes ${10 * (st.opts.noInflation ? 1 : st.inflation)} off a galley or a city.</div></div>
      <div class="keyRow">${resImg('stone', 'kic')}<div><b>Stone land</b> <span class="kp">a stone block</span><br>A mine here digs stone. Each stone takes ${15 * (st.opts.noInflation ? 1 : st.inflation)} off a catapult, ${10 * (st.opts.noInflation ? 1 : st.inflation)} off a city.</div></div>
      <div class="keyRow"><span class="kic">⛏</span><div><b>Mine and its pile</b> <span class="kp">⛏ 12 👷 3</span><br>A mine digs 1 per worker (3 at most) every other round, in the even rounds. The number is the pile waiting there; 👷 the workers.</div></div>
      <div class="keyRow"><span class="kic">👷</span><div><b>Worker</b> <span class="kp">${LR.price(st, 'worker')} T</span><br>Needs no general and never fights. Set him to ⛏ mine or 🧺 haul: a hauler carries 10 to one of your cities. Taken with his land, he can be recruited or killed.</div></div>
      <div class="keyRow"><span class="kic">🛠️</span><div><b>Craftsmen</b> <span class="kp">from 12 T</span><br>People with a skill, a few each round: counts as 2, doubles a mine, carries 25, fights, finds stone, and more.</div></div>` : ''}
      ${weatherKeyHTML()}
      <h3 id="vpKey">Victory points${st && !st.opts.years ? ' (this war is to the last Caesar)' : ''}</h3><p>In a war of N years the most points at the end wins:</p>${vpHelpHTML()}
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    if (weatherFirst) { const h = document.querySelector('#overlayRoot .overlay:last-child #wxKey'); if (h) h.scrollIntoView({ block: 'start' }); }
  }
  // Andy (Nov 29): "and a key for weather effects"
  function weatherKeyHTML() {
    const st = S.game, on = !st || st.opts.weather;
    const w = (ic, name, when, what) => `<div class="keyRow"><span class="kic">${ic}</span><div><b>${name}</b> <span class="kp">${when}</span><br>${what}</div></div>`;
    return `<h3 id="wxKey">Weather${on ? '' : ' (switched off in this game)'}</h3><p>Every round is a season: 🌱 spring, ☀️ summer, 🍂 autumn, ❄️ winter. The weather changes each round, and the pills at the top right of the map show what's out there now. Tap a province or sea to see its weather.</p>
      ${w('⛈️', 'Storm', 'at sea, any season (most in winter)', '<b>No sailing</b> into, out of or through that sea this season. Galleys there stay put, so a legion can be stuck on the wrong shore.')}
      ${w('❄️', 'Snow', 'winter, mountains and the north', 'A march <b>stops</b> when it enters, and a march that starts there goes only <b>1</b> province. Attackers fighting in snow roll at <b>−1</b>.')}
      ${w('🌧️', 'Mud', 'spring and autumn, anywhere but the desert', 'A march <b>stops</b> when it enters, and a march that starts there goes only <b>1</b> province. Roads are no help.')}
      ${w('🌪️', 'Sandstorm', 'summer, in the desert (Egypt to Mesopotamia)', 'A march <b>stops</b> when it enters, and a march that starts there goes only <b>1</b> province.')}
      <div class="keyNote"><b>Tip:</b> winter is a bad time to attack over the Alps; summer is a bad time to cross the desert.</div>`;
  }
  // how many of one troop type a tap buys: the chosen ×1/×3/×5 (or Max), cut to what the treasury can pay for
  function buyCount(st, pid, key) {
    const each = LR.price(st, key), can = each > 0 ? Math.floor(st.players[pid].gold / each) : 1, want = S.buyQty === 'max' ? can : (S.buyQty || 1);
    return Math.max(1, Math.min(50, want, can));
  }
  // the mercenary market (Andy, Dec 2026): three bands a round; cheap if you hold their homeland, or guerrillas inside a rival's land
  function mercSheet() {
    const st = S.game, pid = st.turn, me = st.players[pid], mk = LR.mercMarket(st);
    const rows = mk.map(m => {
      const hp = LR.mercHome(m), cost = LR.mercPrice(st, pid, m), err = LR.check(st, pid, { t: 'merc', band: m.id });
      return `<div class="mercRow"><div><b>${esc(m.name)}</b> <span class="mut">from ${esc(hp.name)}</span><br>${LR.desc(m.u)}${tellRow(m.name, Tell.merc(vw(), pid, m, cost))}${err ? `<br><small class="bad">${esc(err)}</small>` : ''}</div><button class="btn small go" data-merc="${m.id}" ${err ? 'disabled' : ''}>Hire, ${cost} T</button></div>`;
    }).join('') || '<p class="mut">Every band has been hired this round. New ones come next round.</p>';
    const o = overlay(`<div class="sheet mercSheet"><h2>⚔️ Mercenaries</h2><p class="mut">Treasury ${me.gold} talents. Three bands are for hire each round, the same for everyone; a band hired is gone until the next round. Mercenaries have no general: send one to lead them.</p>${rows}<div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    o.querySelectorAll('[data-merc]').forEach(b => b.onclick = () => { closeOverlay(o); commit(pid, { t: 'merc', band: b.dataset.merc }); });
  }
  // the leader new troops join (S.buyTo), if that leader is still at home with room; otherwise the camp
  function buyTo(st, pid) {
    if (S.buyTo == null) return null; const L = st.leaders[S.buyTo];
    return L && L.alive && L.pid === pid && L.loc === buyAt(st, pid) && LR.count(L.u || {}) < LR.LEGION ? L.id : null;
  }
  // the seas a galley may be launched into: next to home or any city of yours that can take new troops (buyAnyCity)
  const galleySeas = (st, pid) => [...new Set([st.players[pid].home].concat(LR.recruitCities(st, pid)).flatMap(p => P[p].seas))];
  // buyAnyCity (Andy, Dec 7, 2026): the city new troops muster in (S.buyAt), if it can still take them; otherwise home
  function buyAt(st, pid) { const h = st.players[pid].home; return S.buyAt != null && S.buyAt !== h && LR.recruitCities(st, pid).includes(S.buyAt) ? S.buyAt : h; }
  function buyPanel(st) {
    const pid = st.turn, me = st.players[pid], hint = $('#hint'), panel = $('#panel'), simP = !!st.simProj, RO0 = LR.resOn(st);
    if (!S.buy) hint.innerHTML = `${whyB(['place'], 1)}<b>Spend your treasury</b>: ${me.gold} talents${st.opts.years ? ` (${Math.floor(me.gold / LR.VP.gold)} point${Math.floor(me.gold / LR.VP.gold) === 1 ? '' : 's'} if you keep them)` : ''}. ${esc(Tell.now(vw(), pid))}${st.inflation > 1 && !st.opts.noInflation ? ` Prices are ×${st.inflation}.` : ''}`;
    else if ((S.buy === 'fort' || S.buy === 'fortS' || S.buy === 'fortR') && LR.deepOn(st)) hint.innerHTML = `Tap one of your cities to build ${S.buy === 'fortS' ? 'a stone wall (catapults need a 6 to break it)' : S.buy === 'fortR' ? 'a rampart (catapults need 5+ to break it)' : LR.resOn(st) ? 'a palisade (catapults need 4+ to break it)' : 'a wall (catapults need 5+ to break it)'} around it: one more layer, up to ${LR.WALL_MAX}. Not in a city under siege.`; // deeper sieges
    else hint.innerHTML = { mine: 'Tap a ringed wood or stone province of yours to open a mine.', fortS: 'Tap one of your cities to build a stone wall (+2 in its defence). It can go over a wooden wall.', city: 'Tap one of your provinces to found a city: +' + LR.CITY_TRIB + ' talents a turn.', fort: RO0 ? 'Tap one of your cities to build a wooden wall (+1 in its defence).' : 'Tap one of your cities to wall it (+1 in its defence).', road: S.roadFrom == null ? 'Roads are free. Tap one of your cities to start a road.' : 'Tap a neighbouring city of yours to join them.', galley: 'Tap a ringed sea to launch the galley.' }[S.buy];
    const shop = el('div', 'shop');
    const RO = LR.resOn(st), useR = RO && !S.resKeep ? { wood: 99, stone: 99 } : { wood: 0, stone: 0 };
    const item = (key, name, kind) => {
      const ru = RO && key !== 'road' ? LR.resUse(st, pid, { item: key, wood: useR.wood, stone: useR.stone }) : null; // resources: the live price after the wood and stone you have
      const cost = key === 'road' ? 0 : ru ? ru.cost : LR.price(st, key), full = RO && LR.RES_ITEMS[key] ? LR.price(st, key) : cost;
      // the checklist (help.js) says why a button is blocked; it agrees with LR.check (tests/explain.js)
      const troop = key === 'i' || key === 'c' || key === 'k', bat = troop && buyAt(st, pid) !== me.home ? buyAt(st, pid) : undefined; // buyAnyCity
      const chk = key === 'road' ? Help.roadChecklist(vw(), pid) : Help.buyChecklist(vw(), pid, key, bat, RO ? useR : undefined), ok = chk.ok;
      const deepW = (key === 'fort' || key === 'fortS' || key === 'fortR') && LR.deepOn(st); // deeper sieges: walls are layers, up to 3
      const short = !ok ? ({ cap: `${LR.GEN_CAP} is the most`, gold: `needs ${cost} T`, home: 'home lost', site: deepW ? `${LR.WALL_MAX} walls everywhere` : key === 'city' ? 'no free site' : key === 'mine' ? 'no wood or stone land' : key === 'fortS' ? 'every city has one' : 'no unwalled city', siege: 'under siege', sea: 'sea blocked', pair: 'needs 2 cities', muster: 'enemy at home', step: 'not now', turn: 'not now', play: 'war over' })[chk.missing[0]] || 'not now' : ru && (ru.wood || ru.stone) ? `with ${ru.wood ? ru.wood + ' ' + resImg('wood') : ''}${ru.stone ? ru.stone + ' ' + resImg('stone') : ''}` : RO && LR.RES_ITEMS[key] ? `×2 without ${key === 'galley' || key === 'fort' ? 'wood' : key === 'k' || key === 'fortS' ? 'stone' : 'wood and stone'}` : deepW ? `hit on ${LR.batterNeed(key === 'fortS' ? 'stone' : key === 'fortR' ? 'ramp' : RO ? 'wood' : 'wall', 1, 0)}+, +1 layer` : UNIT_TAG[key];
      const ptxt = full !== cost ? `<s>${full}</s>${cost} T` : (key === 'i' || key === 'c' || key === 'k' || key === 'worker') && ok && buyCount(st, pid, key) > 1 ? buyCount(st, pid, key) + ' for ' + cost * buyCount(st, pid, key) + ' T' : cost ? cost + ' T' : 'free';
      // what it does to you (tell.js); a tile you are only too poor for says it too, with the price it needs
      const n0 = troop || key === 'worker' ? buyCount(st, pid, key) : 1, tl = Tell.buy(vw(), pid, key, { n: n0, at: bat, wood: useR.wood, stone: useR.stone }), poor = !ok && chk.missing.length === 1 && chk.missing[0] === 'gold';
      const b = el('button', ok ? '' : 'off', `${kind.startsWith('<') ? kind : `<img alt="" src="${icon(kind, me.color, 60)}">`}${name}<span class="t">${(ok || poor) && tl.short ? esc(tl.short) : short}</span><span class="p">${poor ? `needs ${cost} T` : ptxt}</span>`);
      if (full !== cost) b.title = `${name}: ${full} talents without resources, ${cost} with ${resAmt(ru)}`;
      b.dataset.item = key; b.setAttribute('aria-pressed', S.buy === key); if (!ok) b.setAttribute('aria-disabled', 'true');
      b.onclick = () => {
        if (!ok) { Snd.bad(); return whyToast(`${name}`, chk); }
        Snd.click();
        if (key === 'i' || key === 'c' || key === 'k' || key === 'worker') { const n = buyCount(st, pid, key), a = { t: 'buy', item: key }; if (n > 1) a.n = n; const to = key === 'worker' ? null : buyTo(st, pid); if (to != null) a.to = to; if (bat != null) a.at = bat; return commit(pid, withRes(st, pid, a)); }
        if (key === 'gen' || key === 'hero') return commit(pid, { t: 'buy', item: key });
        if (key === 'galley') { const zs = galleySeas(st, pid).filter(z => LR.isLegal(st, pid, withRes(st, pid, { t: 'buy', item: 'galley', at: z }))); if (zs.length === 1) return commit(pid, withRes(st, pid, { t: 'buy', item: 'galley', at: zs[0] })); }
        if (key === 'mine') { const one = P.filter(p => LR.isLegal(st, pid, { t: 'buy', item: 'mine', at: p.id })); if (one.length === 1) return commit(pid, { t: 'buy', item: 'mine', at: one[0].id }); }
        S.buy = S.buy === key ? null : key; S.roadFrom = null; refresh();
      };
      const w = el('div', 'tile'), y = el('button', 'whyb', 'Why?'); y.setAttribute('aria-label', `Why buy: ${name}`); y.onclick = () => { Snd.click(); tellSheet(name.replace(/^\W+/, ''), (ok || poor ? tl.lines : [{ t: (chk.first || 'Not now').replace(/^✗\s*/, ''), why: tl.lines[tl.lines.length - 1].why, bad: true }, { t: Tell.about(vw(), pid, key), why: tl.lines[0].why }]), 'Buy', ok ? () => b.onclick() : null); };
      w.appendChild(b); w.appendChild(y); shop.appendChild(w);
    };
    const after = []; // where new troops go: under the tiles, so the choices come first
    { // how many troops one tap buys (Andy, Dec 2026: "we need to be able to buy more than 1 at a time"); Max = all you can afford
      const qr = el('div', 'buyQty', '<span>Buy</span>');
      for (const q of [1, 3, 5, 'max']) { const b = el('button', '', q === 'max' ? 'Max' : '×' + q); b.setAttribute('aria-pressed', String((S.buyQty || 1) === q)); b.onclick = () => { Snd.click(); S.buyQty = q; refresh(); }; qr.appendChild(b); }
      const tip = el('span', 'buyQtyNote', (S.buyQty || 1) === 1 ? 'at a time' : (S.buyQty === 'max' ? 'as many as you can afford' : 'at a time (fewer if short of talents)')); qr.appendChild(tip);
      shop.appendChild(qr);
      // buyAnyCity (Andy, Dec 7, 2026): which city new troops muster in (home first); 44 px buttons that wrap on a phone
      const cities = LR.recruitCities(st, pid);
      if (cities.length > 1) {
        const cr = el('div', 'buyQty buyAt', '<span>Muster in</span>'), cur = buyAt(st, pid);
        for (const p of cities) { const b = el('button', '', `${p === me.home ? '🏠 ' : '🏛️ '}${esc(P[p].name)}`); b.dataset.at = p; b.setAttribute('aria-pressed', String(cur === p)); b.onclick = () => { Snd.click(); S.buyAt = p; S.buyTo = null; refresh(); }; cr.appendChild(b); }
        after.push(cr);
      }
      // where new troops go: the camp (muster them later), or straight into a leader's legion in that city
      const home = buyAt(st, pid), ls = LR.leadersAt(st, home, pid).sort((a, b) => (a.kind === 'caesar') - (b.kind === 'caesar') || a.id - b.id);
      if (ls.length) {
        const tr = el('div', 'buyQty buyTo', '<span>New troops join</span>'), cur = buyTo(st, pid);
        const pick = el('select', ''); pick.setAttribute('aria-label', 'Where new troops go');
        pick.innerHTML = `<option value="">the camp (muster later)</option>` + ls.map(l => { const c = LR.count(l.u || {}); return `<option value="${l.id}" ${c >= LR.LEGION ? 'disabled' : ''}>${l.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(st, l)} (${c}/${LR.LEGION}${c >= LR.LEGION ? ', full' : ''})</option>`; }).join('');
        pick.value = cur == null ? '' : String(cur);
        pick.onchange = () => { S.buyTo = pick.value === '' ? null : +pick.value; Snd.click(); refresh(); };
        tr.appendChild(pick); after.push(tr);
      }
    }
    item('i', 'Infantry', 'i'); item('c', 'Cavalry', 'c'); item('k', 'Catapult', 'k'); item('gen', 'General', 'general'); item('hero', '🦸 Hero', 'general'); // heroBuy (Dec 7, 2026): a level 5 general, twice the price
    { const mk = LR.mercMarket(st), b = el('button', mk.length ? '' : 'off', `<span style="font-size:30px;line-height:1">⚔️</span>Mercenaries<span class="t">${mk.length} band${mk.length === 1 ? '' : 's'} for hire</span><span class="p">see the market</span>`);
      b.dataset.item = 'merc'; if (simP) b.querySelector('.p').textContent = 'sealed bids'; b.onclick = () => { Snd.click(); if (simP) simBidSheet(); else mercSheet(); }; shop.appendChild(b); } item('galley', 'Galley', 'galleyIcon');
    item('city', 'City', 'city');
    if (RO) { item('fort', LR.deepOn(st) ? 'Palisade' : 'Wooden wall', `<span style="font-size:30px;line-height:1.3">🪵</span>`); if (LR.deepOn(st)) item('fortR', 'Rampart', `<span style="font-size:30px;line-height:1.3">🧱</span>`); item('fortS', 'Stone wall', 'fort'); } // Andy, Dec 5, 2026: "You can build wooden or stone walls"; Dec 6: the rampart (wood and stone), with Sieges on
    else item('fort', 'Walls', 'fort');
    item('road', 'Road', 'roadIcon');
    if (RO) { // resources: workers, mines, craftsmen, and whether to spend your wood and stone
      item('worker', 'Worker', `<span style="font-size:30px;line-height:1.3">👷</span>`); item('mine', 'Mine', `<span style="font-size:30px;line-height:1.3">⛏️</span>`);
      const mk = LR.craftMarket(st), cb = el('button', mk.length ? '' : 'off', `<span style="font-size:30px;line-height:1.3">🛠️</span>Craftsmen<span class="t">${mk.length} for hire</span><span class="p">${simP ? 'sealed bids' : 'see who'}</span>`);
      cb.dataset.item = 'craft'; cb.id = 'craftBtn'; cb.onclick = () => { Snd.click(); craftSheet(); }; shop.appendChild(cb);
      const kp = el('label', 'resKeep', `<input type="checkbox" ${S.resKeep ? 'checked' : ''}> Keep my wood and stone (pay in talents only) <span class="mut">· store ${resImg('wood')}${st.players[pid].wood} ${resImg('stone')}${st.players[pid].stone}</span>`);
      kp.querySelector('input').onchange = e => { S.resKeep = e.target.checked; Snd.click(); refresh(); }; shop.appendChild(kp);
    }
    after.forEach(x => shop.appendChild(x));
    // ⭐ Promote left the shop (Andy, Dec 5, 2026: promotions come only from battles you win): see tableRow()
    panel.appendChild(shop);
    if (simP) simBuyList(st, panel);
    panel.appendChild(row([S.buy ? btn('Cancel', 'small', () => { S.buy = null; S.roadFrom = null; refresh(); }) : simP ? btn('↶ Undo last', 'small', () => commit(pid, { t: 'unbuy' }), !(S.game.sim.priv[pid] || {}).buys || !S.game.sim.priv[pid].buys.length) : btn('🕊️ Diplomacy', 'small', () => diplomacy()), btn('❓ Key', 'small', () => unitKey())].concat(RO ? [(() => { const iw = idleHands(st, pid), b = btn(iw.length ? `👷 ${iw.length} idle: assign` : '⛏ Workers', 'small' + (iw.length ? ' idleW' : ''), () => workersSheet(iw.length ? iw[0].loc : undefined)); b.id = 'workersBtn'; return b; })()] : []).concat([el('span', 'grow'), simP ? btn('✓ Done', 'go', () => simDone()) : btn('End turn', 'go', () => { clearSel(); commit(pid, { t: 'endTurn' }); })])));
  }

  function onTap(h) {
    Snd.unlock();
    // planning while you wait: a tap picks one of your camps, or where its legion marches next turn (not a skip)
    if (S.planning && waitingMe() && h && (h.kind === 'prov' || h.kind === 'sign') && !(R.arena && R.arena())) {
      if (cardSticky) hideCard();
      const st = S.game, me = S.viewer;
      if (S.plan && h.id !== S.plan.p && LR.planReach(st, S.plan.leader, S.plan.take).has(h.id)) return addPlan(h.id);
      if (LR.leadersAt(st, h.id, me).length) return selectPlanCamp(h.id);
      if (S.plan && h.id === S.plan.p) { S.plan = null; return refresh(); }
      if (S.plan) { Snd.bad(); return toast(`${leaderName(st.leaders[S.plan.leader])} can't reach ${P[h.id].name} from where he stands now.`); }
      return describe(h);
    }
    if (h && h.kind === 'rival') { if (cardSticky) hideCard(); R.focusProv(h.id); return; } // the edge chip: fly to the nearest rival (Dec 12)
    if (SIM() && !(S.seq && R && R.busy())) return simTap(h);
    if (S.seq && R && R.busy() && R.skip) { R.skip(false); return; } // a tap on the map skips one step of someone else's move
    // a tap while a card is open closes it (and does nothing else, unless you are mid-order: a legion picked, a purchase)
    if (cardSticky) { hideCard(); if (!canAct() || (S.sel == null && S.galley == null && !S.buy && !S.retreating)) return; }
    const st = S.game; if (!st || !h) return;
    if (h.kind === 'hand') return workersSheet(h.id); // your workers' chip on the map: their orders (Dec 12)
    if (h.kind === 'sign' && h.pid != null && h.pid === S.viewer && mine(h.pid)) return musterSheet(h.id);
    if (h.kind === 'sign') h = Object.assign({}, h, { kind: 'prov' });
    if (!canAct() && h.kind === 'prov' && canMusterEarly() && LR.leadersAt(st, h.id, S.viewer).length) return musterSheet(h.id);
    if (!canAct()) return describe(h);
    const pid = st.turn;
    if (S.hand != null && LR.resOn(st) && h.kind === 'prov') { const a = { t: 'wmove', hand: S.hand, to: h.id }, e = LR.check(st, pid, a); if (!e) { S.hand = null; return commit(pid, a); } if (h.id === (st.res.hands[S.hand] || {}).loc) { S.hand = null; return refresh(); } Snd.bad(); return toast(e); }
    if (st.step === 'move') {
      if (h.kind === 'prov') {
        if (S.sel != null && S.leader != null && h.id !== S.sel && tryMarch(st, h.id)) return;
        // Andy, Dec 12, 2026: "When I click a general, the default should be to move, not change his army makeup." A tap on
        // your army picks its leader with his reachable provinces lit, so the next tap marches; ⚙ Army on his card musters
        if (h.pid === pid && h.id !== S.sel && selectProvince(st, h.id)) return;
        if (h.pid === pid && h.id !== S.sel) return musterSheet(h.id); // nobody here can march: the camp's sheet
        if (h.id === S.sel) { clearSel(); return refresh(); }
        if (selectProvince(st, h.id)) return;
        if (myHandsAt(st, h.id).length) { clearSel(); return workersSheet(h.id); } // your own land with your workers: their orders
        clearSel(); refresh(); return describe(h);
      }
      if (h.kind === 'sea') {
        if (S.galley != null && LR.sailReach(st, S.galley).has(h.id)) { const a = { t: 'sail', galley: S.galley, to: h.id }; const v2 = LR.breachOf(st, pid, a); const go = () => { clearSel(); commit(pid, a); }; return v2 == null ? go() : treacherySheet(v2, go); }
        const g = st.galleys.find(x => x.alive && x.pid === pid && !x.moved && x.sea === h.id);
        if (g) { clearSel(); S.galley = g.id; Snd.click(); return refresh(); }
        return describe(h);
      }
    }
    if (st.step === 'battle' && S.retreating && h.kind === 'prov' && LR.retreatTo(st).includes(h.id)) { S.retreating = false; return commit(pid, { t: 'retreat', to: h.id }); }
    if (st.step === 'buy' && S.buy) {
      if ((S.buy === 'city' || S.buy === 'fort' || S.buy === 'fortS' || S.buy === 'fortR' || S.buy === 'mine') && h.kind === 'prov') { const a = withRes(st, pid, { t: 'buy', item: S.buy, at: h.id }); if (LR.isLegal(st, pid, a)) { S.buy = null; return commit(pid, a); } return toast(LR.check(st, pid, a)); }
      if (S.buy === 'galley' && h.kind === 'sea') { const a = withRes(st, pid, { t: 'buy', item: 'galley', at: h.id }); if (LR.isLegal(st, pid, a)) { S.buy = null; return commit(pid, a); } return toast(LR.check(st, pid, a)); }
      if (S.buy === 'road' && h.kind === 'prov') {
        if (S.roadFrom == null) { if (st.own[h.id] === pid && st.city[h.id]) { S.roadFrom = h.id; return refresh(); } return toast('Start the road at one of your cities.'); }
        const a = { t: 'road', a: S.roadFrom, b: h.id }; if (LR.isLegal(st, pid, a)) { S.buy = null; S.roadFrom = null; return commit(pid, a); }
        return toast(LR.check(st, pid, a));
      }
    }
    describe(h);
  }
  // march the selected leader (and his legion) to province q; false if he can't get there
  function tryMarch(st, q) {
    const pid = st.turn, r = LR.reach(st, S.leader, S.take).get(q);
    if (!r) return false;
    const act = { t: 'move', leader: S.leader, i: S.take.i, c: S.take.c, k: S.take.k, to: q };
    const err = LR.check(st, pid, act); if (err) { toast(err); return true; }
    const foe = LR.presentPids(st, q).find(x => x !== pid);
    const go0 = () => { clearSel(); if (plansOf().some(x => x.leader === act.leader)) savePlans(plansOf().filter(x => x.leader !== act.leader)); commit(pid, act); };
    const victim = LR.breachOf(st, pid, act);
    const go = victim == null ? go0 : () => treacherySheet(victim, go0);
    if (st.leaders[S.leader].kind === 'caesar' && foe != null) confirmSheet('Send Caesar into battle?', 'If this battle is lost, your Caesar is captured and you are out of the war.', 'Into battle', go);
    else go();
    return true;
  }
  // ---------- drag a camp to march ----------
  function dragStart(h) {
    const st = S.game; if (!st || !canAct() || st.step !== 'move' || h.pid !== st.turn || S.acting) return null;
    const L = pickLeader(st, h.id, st.turn); if (!L) { toast('Every leader here has already marched.'); return null; }
    S.sel = h.id; S.leader = L.id; S.take = legionTake(st, L); S.galley = null; hideCard(); Snd.click(); S.dragging = true; refresh();
    return { kind: L.kind, color: st.players[st.turn].color, n: LR.count(S.take) };
  }
  function dragOver(h) { const st = S.game; if (!st) return; S.hover = h && h.kind === 'prov' ? h.id : null; R.setState(st, S.viewer, uiFor(st)); }
  function drop(h) {
    const st = S.game; S.hover = null; S.dragging = false;
    if (!st || !h || h.kind !== 'prov' || h.id === S.sel || S.leader == null) return refresh();
    if (!tryMarch(st, h.id)) { whyToast(`March to ${P[h.id].name}`, Help.marchChecklist(vw(), st.turn, { leader: S.leader, i: S.take.i, c: S.take.c, k: S.take.k, to: h.id })); Snd.bad(); refresh(); }
  }

  // ---------- the muster: who marches with whom ----------
  function musterSheet(p) {
    const st = S.game, pid = S.viewer; if (!st || pid == null || !mine(pid)) return;
    const simM = st.opts.simul && (st.step === 'sbuy' || st.step === 'sorders') && simCan() && !st.sim.done[pid];
    const early = !st.opts.simul && canMusterEarly() && pid === S.viewer, edit = (!st.opts.simul && canAct() && st.turn === pid && st.step === 'move') || early || simM;
    const ls = LR.leadersAt(st, p, pid).sort((a, b) => (a.kind === 'caesar') - (b.kind === 'caesar') || a.id - b.id);
    const tot = LR.units(st, p, pid), fr = LR.fresh(st, p, pid), col = st.players[pid].color;
    const d = {}; ls.forEach(l => (d[l.id] = { i: (l.u || {}).i | 0, c: (l.u || {}).c | 0, k: (l.u || {}).k | 0 }));
    const TYP = [['i', 'Infantry'], ['c', 'Cavalry'], ['k', 'Catapults']].filter(([k]) => tot[k] || ls.some(l => d[l.id][k]));
    const gname = l => l.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(st, l);
    const freeOf = () => { const f = { i: tot.i, c: tot.c, k: tot.k }; ls.forEach(l => ['i', 'c', 'k'].forEach(k => (f[k] -= d[l.id][k]))); return f; };
    const readyOf = k => ls.filter(l => !l.moved).reduce((s, l) => s + d[l.id][k], 0);
    const o = overlay(`<div class="sheet muster"><h2>🪧 Camp at ${esc(P[p].name)} ${whyB(['lead'], 1)}</h2><div id="mbody"></div><div class="ends" id="mends"></div></div>`);
    const body = o.querySelector('#mbody');
    function draw() {
      const f = freeOf(), nf = LR.count(f);
      let h = `<div class="mpool"><div class="mhead">Unattached troops <b>${nf}</b></div><div class="mu">${TYP.map(([k, nm]) => `<span><img alt="${nm}" title="${nm}" src="${icon(k, col, 44)}">${f[k]}</span>`).join('') || '<span class="mut">none</span>'}</div>`;
      h += `<div class="mut">${nf ? `They hold ${esc(P[p].name)} but can't march until a leader takes them${ls.length ? '' : ', and with no leader here they fight at −1'}.` : 'Every soldier here marches with a leader.'}</div></div>`;
      if (!ls.length) h += '<div class="mut">No leader in this camp. March a general here to lead them.</div>';
      for (const l of ls) {
        const u = d[l.id], n = LR.count(u), lock = !edit || l.moved;
        h += `<div class="mleader${l.moved ? ' done' : ''}"><div class="mhead"><img alt="" src="${icon(l.kind, col, 44)}">${gname(l)}${l.moved ? ' <small>✓ marched</small>' : ''}<span class="grow"></span><b class="${n >= LR.LEGION ? 'full' : ''}">${n}/${LR.LEGION}</b>${LR.regiment(u) ? ' <span class="bonusTag">⚔️ +1</span>' : ''}</div><div class="msteps">`;
        for (const [k, nm] of TYP) h += `<div class="ms"><img alt="${nm}" title="${nm}" src="${icon(k, col, 44)}"><button data-l="${l.id}" data-k="${k}" data-d="-1" aria-label="Fewer ${nm}" ${lock || !u[k] ? 'disabled' : ''}>−</button><b>${u[k]}</b><button data-l="${l.id}" data-k="${k}" data-d="1" aria-label="More ${nm}" ${lock || !f[k] || n >= LR.LEGION ? 'disabled' : ''}>+</button></div>`;
        h += `</div>${edit && !l.moved ? `<div class="mact"><button class="btn small" data-fill="${l.id}">Fill up</button>${simM ? (st.step === 'sorders' ? `<button class="btn small go" data-march="${l.id}">Orders ▸</button>` : '') : early ? `<button class="btn small go" data-plan="${l.id}">Plan march ▸</button>` : `<button class="btn small go" data-march="${l.id}">March ▸</button>`}</div>` : ''}</div>`;
      }
      body.innerHTML = h;
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.k) {
        const u = d[b.dataset.l], k = b.dataset.k, dd = +b.dataset.d;
        if (dd > 0) {
          if (readyOf(k) >= fr[k]) return toast('Those troops marched this turn; they can join a leader next turn.');
          if (LR.count(u) >= LR.LEGION) return toast(`A legion is at most ${LR.LEGION} units. Give the rest to another general.`);
        }
        u[k] = Math.max(0, u[k] + dd); Snd.click(); return draw();
      }
      if (b.dataset.fill) { const u = d[b.dataset.fill], f = freeOf(); for (const k of ['k', 'c', 'i']) while (f[k] > 0 && LR.count(u) < LR.LEGION && readyOf(k) < fr[k]) { u[k]++; f[k]--; } Snd.click(); return draw(); }
      if (b.dataset.plan) { const id = +b.dataset.plan; if (!(await save())) return; const s2 = S.game, L = s2.leaders[id]; closeOverlay(o); if (!waitingMe()) return refresh(); S.planning = true; S.plan = { p, leader: id, take: legionTake(s2, L) }; refresh(); R.focusProv(p); toast('Tap where he marches when your turn comes.'); return; }
      if (b.dataset.march) { const id = +b.dataset.march; if (!(await save())) return; const s2 = S.game.opts.simul ? sp() : S.game, L = s2.leaders[id]; closeOverlay(o); S.sel = p; S.leader = id; S.take = legionTake(s2, L); S.galley = null; refresh(); R.focusProv(p); toast('Tap or drag to where he marches.'); }
    });
    async function save() {
      const armies = {}; let changed = false;
      for (const l of ls) if (!l.moved) { const u0 = l.u || {}, u = d[l.id]; armies[l.id] = u; if ((u0.i | 0) !== u.i || (u0.c | 0) !== u.c || (u0.k | 0) !== u.k) changed = true; }
      if (!changed) return true;
      const act = { t: 'muster', at: p, armies }, err = LR.check(S.game, pid, act);
      if (err) { toast(err); return false; }
      await commit(pid, act); return true;
    }
    const ends = o.querySelector('#mends');
    if (edit && ls.some(l => !l.moved)) { ends.appendChild(btn('Cancel', '', () => closeOverlay(o))); ends.appendChild(btn('Save armies', 'go', async () => { if (await save()) { closeOverlay(o); refresh(); } })); }
    else ends.appendChild(btn('Close', '', () => closeOverlay(o)));
    draw();
  }
  function describe(h) {
    const st = S.game;
    if (h && h.sx != null) return showCard(h, h.sx, h.sy, true);
    if (h.kind === 'sea') { const z = SEA[h.id]; const g = {}; LR.galleysAt(st, h.id).forEach(x => (g[x.pid] = (g[x.pid] || 0) + 1)); const w = st.weather && st.weather.sea[h.id]; return toast(`${z.name}${w ? ' ⛈️ storm: no sailing this season' : ''}${Object.keys(g).length ? ': ' + Object.entries(g).map(([p, n]) => `${st.players[p].name} ${n} galle${n > 1 ? 'ys' : 'y'}`).join(', ') : ''}.`); }
    const p = P[h.id], o = st.own[h.id];
    const parts = [`${p.name} (${p.value} talents${st.city[h.id] ? ', a ' + (st.fort[h.id] ? 'walled ' : '') + 'city' : ''})`, o >= 0 ? `held by ${st.players[o].name}` : 'unclaimed'];
    for (const q of LR.presentPids(st, h.id)) { const u = LR.units(st, h.id, q), ls = LR.leadersAt(st, h.id, q); parts.push(`${st.players[q].name}: ${LR.desc(u)}${ls.length ? `, ${ls.some(l => l.kind === 'caesar') ? 'Caesar' : ''}${ls.filter(l => l.kind === 'general').length ? (ls.some(l => l.kind === 'caesar') ? ' and ' : '') + ls.filter(l => l.kind === 'general').length + ' general' + (ls.filter(l => l.kind === 'general').length > 1 ? 's' : '') : ''}` : ''}`); }
    const w = st.weather && st.weather.land[h.id]; if (w) parts.push(`${LR.WEATHER[w]}: marches into it stop there`);
    toast(parts.join('. ') + '.');
  }

  async function commit(pid, act, isBot) {
    if (S.acting && !isBot) return; const st = S.game; if (!st) return;
    if (st.opts.simul && act.t === 'propose') act = Object.assign({}, act, { t: 'offer' }); // simultaneous orders: envoys are written in the diplomacy round
    if (pausedNow()) { if (!isBot) toast('The war is paused.'); return; }
    const err = LR.check(st, pid, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
    if (S.mode === 'local') { S.game = LR.apply(st, pid, act); saveLocal(); return onState(); }
    S.acting = !isBot; const v = st.v, tv = LR.turnV(st), turn = st.turn, gid = st.gid, out = pid !== st.turn;
    let why = null;
    try {
      /* Compare-and-set (the room doc's rev, net.js) on the version this action was decided on. Now that waiting players
       * act during others' turns (less waiting, Dec 4, 2026), two kinds of newer room are still safe to build on:
       * - only waiting players acted since (the turn's own version, LR.turnV, is the same): their actions can't change
       *   what the player on turn can do, so the move or the bot's move still stands;
       * - this action is itself a waiting player's (early muster, envoys): it only touches the sender's own things,
       *   so it goes in if LR.check still allows it on the newest state.
       * Anything else lost the race: say so, and let them look again. */
      const ok = await S.room.edit(d => {
        if (d.paused || !d.game || d.game.gid !== gid) { why = d.paused ? 'paused' : 'race'; return false; }
        const g = d.game;
        if (g.oly || LR.OLY_ACTS.includes(act.t)) { const e = LR.check(g, pid, act); if (e) { why = e; return false; } d.game = LR.apply(g, pid, act); return; } // the Olympics: each seat's own action goes in on the newest room if it is still legal there
        if (g.opts.simul) { // each seat's own secret actions build on the newest room if they are still legal there; the reveal's beats don't
          if (act.t === 'step' && g.v !== v) { why = 'race'; return false; }
          const e = LR.check(g, pid, act); if (e) { why = e; return false; }
          d.game = LR.apply(g, pid, act); if (act.t === 'timeout' || !LR.simDeciders(d.game).length) d.deadline = null; return;
        }
        // an open offer to the table (post, withdraw, accept) is anyone's at any time: it goes in if it is still legal
        // on the newest room; the first acceptance written wins, and the other is told who took it
        const same = g.v === v || (LR.turnV(g) === tv && g.turn === turn), waitOk = (out && g.turn !== pid) || LR.TABLE_ACTS.includes(act.t);
        if (!same && !waitOk) { why = 'race'; return false; }
        const e = LR.check(g, pid, act); if (e) { why = e; return false; }
        d.game = LR.apply(g, pid, act);
      });
      if (!ok && !isBot && act.t === 'take' && why && /gone/.test(why)) toast('📣 Someone took that offer first (or it was withdrawn). Look at the table and try again.', null, 5000);
      else if (!ok && !isBot) toast(why && why !== 'race' && why !== 'paused' ? `That didn't go through: ${why} The board changed while you were choosing; look again and retry.` : why === 'paused' ? 'The war is paused.' : 'Someone else moved first. Look at the board and try again.', null, 5000);
    } finally { S.acting = false; refresh(); }
  }

  // ---------- the card: what is in a province or sea ----------
  function cardFor(h) {
    const st = S.game; if (!st || !h) return '';
    if (h.kind === 'sign') h = Object.assign({}, h, { kind: 'prov' });
    const me = S.viewer, nm = pid => pid === me && mine(pid) ? 'You' : esc(st.players[pid].name);
    if (h.kind === 'sea') {
      const z = SEA[h.id], g = {}; LR.galleysAt(st, h.id).forEach(x => (g[x.pid] = (g[x.pid] || 0) + 1));
      const storm = st.weather && st.weather.sea[h.id];
      const sails = its().filter(i => i.kind === 'sail' && i.from === h.id);
      return `<h4>${esc(z.name)}</h4>${storm ? '<div class="wx">⛈️ Storm: no sailing in or through it this season</div>' : ''}${Object.keys(g).length ? Object.entries(g).map(([p, n]) => `<div class="who" style="--c:${COLOR(st.players[p].color)}">${nm(+p)}: ${n} galle${n > 1 ? 'ys' : 'y'}</div>`).join('') : '<div class="mut">Open water.</div>'}${sails.length ? `<div class="intent"><b>Next turn (likely):</b> ${sails.map(i => `${esc(st.players[i.pid].name)} ${esc(Help.intentText(vw(), i, me))}`).join('; ')}</div>` : ''}`;
    }
    const p = P[h.id], o = st.own[h.id], w = st.weather && st.weather.land[h.id];
    let html = `<h4>${esc(p.name)} <span class="v">${p.value}</span></h4>`;
    html += `<div class="mut">${o >= 0 ? `Held by <b style="color:${COLOR(st.players[o].color)}">${nm(o)}</b>` : 'Unclaimed'}${st.city[h.id] ? ` · ${st.fort[h.id] ? (LR.deepOn(st) ? `walled city (${LR.wallLayers(st, h.id).length} wall${LR.wallLayers(st, h.id).length > 1 ? 's' : ''})` : 'walled city (+1 defending)') : `city (+${LR.CITY_TRIB} tribute)`}` : ''}${p.home ? ' · a capital' : ''}</div>`;
    if (w) html += `<div class="wx">${{ snow: '❄️ Snow: marches stop here; attackers −1', mud: '🌧️ Mud: marches stop here', sand: '🌪️ Sandstorm: marches stop here' }[w]}</div>`;
    if (st.city[h.id] && LR.deepOn(st)) html += `<div class="status">${esc(Help.wallLine(st, h.id))}</div>`; // deeper sieges: each wall and the hits it can still take
    if (o === me && mine(me)) html += `<div class="status">${esc(Help.provStatus(vw(), me, h.id))}</div>`;
    if (LR.resOn(st)) { // resources: the land, its mine, the pile and the workers here
      const R = st.res, kind = R.land[h.id], pl = R.pile[h.id], hs = R.hands.filter(x => x.alive && x.loc === h.id);
      if (kind) html += `<div class="status">${resImg(kind)} ${kind} land${R.mines[h.id] ? ` · ⛏ a mine: ${LR.miners(st, h.id).length}/${LR.MINE_SLOTS} working, ${LR.mineYield(st, h.id)} every other round (next: round ${LR.nextDig(st)})` : ' · no mine yet'}</div>`;
      if (pl) html += `<div class="mut">📦 Pile: ${resAmt(pl)}</div>`;
      for (const q of [...new Set(hs.map(x => x.pid))]) { const mineH = hs.filter(x => x.pid === q), cargo = mineH.reduce((a, x) => ({ wood: a.wood + x.cargo.wood, stone: a.stone + x.cargo.stone }), { wood: 0, stone: 0 }); html += `<div class="mut" style="color:${COLOR(st.players[q].color)}">👷 ${nm(q)}: ${mineH.filter(x => x.capt == null).length} worker${mineH.length > 1 ? 's' : ''}${mineH.some(x => x.capt != null) ? ` (${mineH.filter(x => x.capt != null).length} caught)` : ''}${cargo.wood + cargo.stone ? `, 🧺 carrying ${resAmt(cargo)}` : ''}${mineH.some(x => x.kind === 'craft') ? ` · ${mineH.filter(x => x.kind === 'craft').map(x => esc(x.name) + ' the ' + esc(LR.CRAFT[x.type].name.toLowerCase())).join(', ')}` : ''}</div>`; }
      if (o === me && mine(me) && (kind || hs.some(x => x.pid === me))) html += `<div class="mut">Tap ⛏ Workers (or Wood · Stone at the top) to give them orders.</div>`;
    }
    { const rl = Help.rationsLine(st, h.id); if (rl) html += `<div class="status ${LR.rationDice(st, LR.siegeOf(st, h.id)) ? 'danger' : 'warn'}">${esc(rl)}</div>`; } // rations (Dec 7, 2026)
    const pids = LR.presentPids(st, h.id);
    { const cs = (st.cease || []).filter(c => c.until >= st.round && pids.includes(c.a) && pids.includes(c.b)); if (cs.length) html += `<div class="bonus">🤝 Ceasefire here: ${cs.map(c => `${esc(st.players[c.a].name)} and ${esc(st.players[c.b].name)} until round ${c.until}`).join('; ')}</div>`; }
    if (!pids.length) html += '<div class="mut">No armies here.</div>';
    for (const q of pids) {
      const u = LR.units(st, h.id, q), ls = LR.leadersAt(st, h.id, q), n = LR.count(u);
      const caesar = ls.some(l => l.kind === 'caesar'), gens = ls.filter(l => l.kind === 'general');
      const lead = [caesar && 'Caesar', gens.length && `${gens.length} general${gens.length > 1 ? 's' : ''}`].filter(Boolean).join(' and ') || 'no leader';
      const legions = ls.length ? Math.min(ls.length, Math.ceil(n / LR.LEGION)) : 0;
      const spare = Math.max(0, n - ls.length * LR.LEGION);
      const moved = q === st.turn && st.step === 'move' ? ls.filter(l => l.moved).length : 0;
      html += `<div class="army" style="--c:${COLOR(st.players[q].color)}"><div class="who">${nm(q)}${q === me && mine(q) ? ' ★' : ''}</div>`;
      html += `<div class="units">${['i', 'c', 'k'].filter(k => u[k]).map(k => `<span><img alt="" src="${icon(k, st.players[q].color, 44)}">${u[k]} ${({ i: 'infantry', c: 'cavalry', k: u[k] > 1 ? 'catapults' : 'catapult' })[k]}</span>`).join('') || '<span>no troops</span>'}</div>`;
      html += `<div class="mut">Led by ${lead}${moved ? ` (${moved} already moved)` : ''}.${n ? ` ${legions ? `${legions} legion${legions > 1 ? 's' : ''} of up to ${LR.LEGION}` : 'No leader: these troops can\'t march'}${spare ? `; ${spare} more need another leader to march` : ''}.` : ''}</div>`;
      if (q === me && mine(q) && ls.length) { const pl = LR.pool(st, h.id, q); html += `<div class="legions">${ls.map(l => `<div><img alt="" src="${icon(l.kind, st.players[q].color, 36)}"><span>${l.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(st, l) + ` <span class="stars" title="${esc(Help.genLine(st, l))}">${LR.isHero(l) ? '🦸' : ''}${LR.stars(LR.lvOf(l))}</span>`}: ${LR.count(l.u || {}) ? LR.desc(l.u) : 'no troops'}${l.moved && q === st.turn ? ' ✓' : ''}</span></div>`).join('')}${LR.count(pl) ? `<div>🪧 Unattached: ${LR.desc(pl)}</div>` : ''}</div>`; }
      else if (gens.length) html += `<div class="legions">${gens.map(l => `<div>${LR.isHero(l) ? '🦸 ' : ''}General ${esc(LR.genName(st, l))} <span class="stars">${LR.stars(LR.lvOf(l))}</span></div>`).join('')}</div>`; // genLevels: every general's stars
      if (ls.some(l => LR.lvOf(l) >= 3)) html += `<div class="bonus">⭐ ${LR.bestLv(st, h.id, q) >= 4 ? 'Level 4+ general: +1 on the first roll and one reroll a battle' : 'Level 3 general: +1 on the army\'s first roll in a battle'}</div>`;
      { const al = Help.awayLine(st, h.id, q); if (al && n) html += `<div class="status ${LR.awayOf(st, h.id, q).turns >= LR.DESERT_AFTER ? 'danger' : 'warn'}">${esc(q === me && mine(q) ? al : al.replace(/your cities/, 'their cities'))}</div>`; } // desertCount
      if (n && LR.unled(st, h.id, q)) html += '<div class="warn">⚠️ No leader here: they fight at −1</div>';
      if (LR.regiment(u)) html += '<div class="bonus">⚔️ Regiment bonus +1: infantry, cavalry and catapults together</div>';
      if (u.k) html += `<div class="bonus">🪨 Catapults +${u.k}</div>`;
      if (q === me && mine(q)) { const cs = Help.campStatus(vw(), me, h.id); if (cs) html += `<div class="status ${cs.level}">${esc(cs.text)}</div>`; }
      // intents: a bot's likely next moves from here (the engine's own bot, run on what you can see)
      if (st.players[q].bot && st.phase === 'play') {
        const mv = its().filter(i => i.pid === q && i.kind === 'move' && i.from === h.id);
        html += `<div class="intent"><b>Next turn (likely):</b> ${mv.length ? mv.map(i => esc(Help.intentText(vw(), i, me))).join('; ') : (ls.length ? 'holds here' : 'stays: no leader to march them')}<span class="lk">What a careful Caesar would do from what you can see. Their secret personality may choose otherwise.</span></div>`;
      }
      html += '</div>';
    }
    return html;
  }
  // the arrows on the board for the card's bot camp (or sea)
  function intentsAt(h) {
    const st = S.game; if (!st || !h || st.phase !== 'play') return null;
    const id = h.kind === 'sign' ? h.id : h.id, list = its().filter(i => i.from === id && (h.kind === 'sea' ? i.kind === 'sail' : i.kind === 'move'));
    return list.length ? list : null;
  }
  let cardSticky = false;
  function showCard(h, sx, sy, sticky) {
    const c = $('#card'), html = cardFor(h);
    if (!html) { c.classList.add('hidden'); return; }
    c.innerHTML = html + (sticky ? '<div class="mut tapx">Tap anywhere to close.</div>' : ''); c.classList.remove('hidden'); cardSticky = !!sticky;
    const ia = intentsAt(h); if (JSON.stringify(ia) !== JSON.stringify(S.intentShow)) { S.intentShow = ia; if (R && S.game) R.setState(S.game, S.viewer, uiFor(S.game)); }
    const stage = $('#stage').getBoundingClientRect(), w = c.offsetWidth, hh = c.offsetHeight;
    let x = sx + 18, y = sy + 14;
    if (x + w > stage.width - 8) x = sx - w - 18; if (x < 8) x = 8;
    if (y + hh > stage.height - 8) y = Math.max(8, stage.height - hh - 8);
    c.style.left = x + 'px'; c.style.top = y + 'px';
  }
  function hideCard() { $('#card').classList.add('hidden'); cardSticky = false; if (S.intentShow) { S.intentShow = null; if (R && S.game) R.setState(S.game, S.viewer, uiFor(S.game)); } }
  function onHover(h, sx, sy) {
    if (!S.game) return;
    S.hover = h && (h.kind === 'prov' || h.kind === 'sign') ? h.id : null;
    if (R) R.setState(S.game, S.viewer, uiFor(S.game));
    if (!h) { if (!cardSticky) hideCard(); return; }
    showCard(h, sx, sy, false);
  }

  // ---------- diplomacy ----------
  function diplomacy(focus) {
    const st = S.game, me = S.viewer; if (st == null || me == null || st.phase !== 'play') return;
    const myTurn = (canAct() && st.turn === me && (st.step === 'move' || st.step === 'buy')) || (st.opts.simul && st.step === 'sdiplo' && simCan() && !st.sim.done[me]);
    const waitSend = waitingMe() && !S.acting; // envoys while you wait (engine: check "envoyOut"): peace to a rival who is also waiting
    const rows = st.players.filter(p => p.id !== me && !p.out).map(p => {
      const t = st.treaties.find(x => (x.a === me && x.b === p.id) || (x.b === me && x.a === p.id));
      const pend = st.offers.find(o => (o.from === me && o.to === p.id) || (o.to === me && o.from === p.id));
      const pendTxt = pend ? pend.kind === 'terms' ? (pend.from === me ? 'Your siege terms are waiting' : '🏳️ They offer siege terms!') : (pend.kind === 'ransom' ? (pend.from === me ? 'Your ransom offer is waiting' : 'They offer a ransom') : pend.kind === 'buygen' ? (pend.from === me ? 'Your offer for a general is waiting' : 'They want to buy a general') : (pend.from === me ? 'Envoys waiting for an answer' : 'They offer you peace!')) : '';
      const pris = LR.prisonersOf(st, p.id, me).length, held = LR.prisonersOf(st, me, p.id).length, cap = (pris ? `<br><small>⛓️ They hold ${pris} of your generals</small>` : '') + (held ? `<br><small>⛓️ You hold ${held} of theirs</small>` : '');
      const status = (t ? `🕊️ At peace until round ${t.until}` : pend ? pendTxt : LR.oathbreaker(st, p.id) ? '🗡️ Oathbreaker: tribute halved, everyone fights them at +1' : 'At war') + cap;
      const pc = Help.proposeChecklist(vw(), me, p.id, 1), canOffer = (myTurn || waitSend) && !t && !pend && pc.ok;
      const why = (myTurn || waitSend) && !t && !pend && !pc.ok ? `<small class="mut">${esc(pc.first.slice(2))}</small>` : '';
      const yes = canOffer ? tellRow(`Peace with ${p.name}`, Tell.peace(vw(), me, p.id, 1).concat(Tell.refuse(vw(), me, p.id)), 1) : pend && pend.to === me ? tellRow(`${p.name}'s offer`, Tell.deal(vw(), me, pend).concat(Tell.refuse(vw(), me, p.id))) : `<div class="tellRow"><span></span>${whyB(['peace', p.id])}</div>`;
      return `<div class="dipRow" style="--c:${COLOR(p.color)}${focus === p.id ? ';background:rgba(242,209,107,.1)' : ''}"><div class="dipHead"><b>${esc(p.name)}</b> <span>${esc(Tell.rival(vw(), me, p.id))}</span>${p.persona && st.phase === 'over' ? `<br><small style="color:var(--mut);font-weight:500">${esc(LR.PERSONAS[p.persona].blurb)}</small>` : ''}</div><div class="dipSt">${status}</div>${yes}<div class="dipBtns">${st.opts.simul && myTurn && (st.sim.priv[me] || { offers: [] }).offers.some(x => x.to === p.id) ? '<small class="mut">✉ offer written </small>' : ''}${canOffer ? `<button class="btn small" data-p="${p.id}" data-y="1">Offer 1 year</button> <button class="btn small" data-p="${p.id}" data-y="2">2 years</button>` : ''}${myTurn && !pend ? ` <button class="btn small" data-deal="${p.id}">🤝 Deals</button>` : ''}${canOffer || (myTurn && !pend) ? '' : pend && pend.to === me ? `<button class="btn small go" data-a="${p.id}" data-yes="1">Accept</button> <button class="btn small" data-a="${p.id}" data-yes="0">Refuse</button>` : why}</div></div>`;
    }).join('');
    const o = overlay(`<div class="sheet"><h2>Diplomacy</h2><p>Peace: neither of you may attack the other. <b>Break it and you lose all your talents.</b>${myTurn ? '' : waitSend ? ' <b>While you wait</b> you can offer peace to any Caesar who is not on turn; deals for generals wait for your own turn.' : ' You can send envoys on your own turn.'}</p>${rows}<div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    o.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'propose', to: +b.dataset.p, years: +b.dataset.y }); });
    o.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { closeOverlay(o); answerOffer(+b.dataset.a, b.dataset.yes === '1'); });
    o.querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { closeOverlay(o); dealSheet(+b.dataset.deal); });
  }
  // deals with one rival Caesar (Andy, Dec 2026: "negotiate for generals"): ransom your generals they hold, peace that
  // frees or asks back prisoners, and talents for one of their generals to change sides. One offer at a time per rival.
  function dealSheet(them) {
    const st = S.game, me = S.viewer; if (!st || me == null) return; const T = st.players[them], my = st.players[me];
    const gn = l => (LR.isHero(l) ? '🦸 ' : '') + 'General ' + LR.genName(st, l), val = LR.genValue(st);
    const mineHeld = LR.prisonersOf(st, them, me), theirsHeld = LR.prisonersOf(st, me, them);
    const theirGens = st.leaders.filter(l => l.alive && l.pid === them && l.kind === 'general');
    const stepper = (id, v) => `<span class="stepper"><button class="btn small" data-dn="${id}">−</button><b id="${id}">${v}</b> T<button class="btn small" data-up="${id}">+</button></span>`;
    const amt = {}; const start = (id, v) => { amt[id] = Math.max(1, Math.min(my.gold, v)); return amt[id]; };
    let h = `<div class="sheet dealSheet"><h2>Deals with <span style="color:${COLOR(T.color)}">${esc(T.name)}</span></h2><p class="mut">Treasury: ${my.gold} talents. A general is worth about <b>${val} T</b> to a Caesar now, more for each level (a 🦸 hero about twice). Their answer comes ${T.bot ? 'at once' : 'when they next look'}.</p>`;
    h += `<h3>⛓️ Your generals they hold</h3>` + (mineHeld.length ? mineHeld.map(l => `<div class="dealRow"><b>${gn(l)} <span class="stars">${LR.stars(LR.lvOf(l))}</span></b>${stepper('r' + l.id, start('r' + l.id, LR.genWorth(st, l)))}<button class="btn small go" data-ransom="${l.id}" ${my.gold < 1 ? 'disabled' : ''}>Offer ransom</button></div>`).join('') : '<p class="mut">None. A general caught alone or beaten in battle is taken prisoner.</p>');
    h += `<h3>🕊️ Peace, with prisoners</h3>`;
    if (theirsHeld.length || mineHeld.length) h += `<div class="dealTerms">${theirsHeld.map(l => `<label><input type="checkbox" data-free="${l.id}"> Free ${gn(l)} (theirs, held by you)</label>`).join('')}${mineHeld.map(l => `<label><input type="checkbox" data-back="${l.id}" checked> Ask ${gn(l)} back (yours, held by them)</label>`).join('')}</div>`;
    else h += '<p class="mut">No prisoners on either side.</p>';
    const pc = Help.proposeChecklist(vw(), me, them, 1);
    h += pc.ok ? `<div class="dealRow"><span>Peace for</span><button class="btn small" data-peace="1">1 year</button><button class="btn small" data-peace="2">2 years</button></div>` : `<p class="mut">${esc(pc.first.slice(2))}</p>`;
    // terms (Dec 7, 2026): a city of mine they besiege: offer talents, wood, stone, prisoners or a general to lift the siege
    const besieged = P.filter(p => st.own[p.id] === me && LR.siegeOf(st, p.id) && LR.siegeOf(st, p.id).by.includes(them));
    if (besieged.length) {
      const sp = besieged[0].id, RO1 = LR.resOn(st), num = (id, max) => `<select id="${id}" aria-label="${id === 'tw' ? 'Wood' : 'Stone'} to give">${Array.from({ length: Math.min(max | 0, 30) + 1 }, (_, i) => `<option>${i}</option>`).join('')}</select>`;
      h += `<h3>🏳️ Siege terms</h3><p class="mut">${esc(T.name)} besieges ${besieged.map(p => esc(p.name)).join(' and ')}${Help.rationsLine(st, sp) ? ` (${esc(Help.rationsLine(st, sp))})` : ''}. If they accept, the besiegers march out with no parting shot and you both keep a 🤝 ceasefire for ${LR.CEASE_ROUNDS} rounds. Worth about <b>${LR.termsWorth(st, sp)} T</b> to a Caesar now.</p>`;
      h += `<div class="dealTerms">${besieged.length > 1 ? `<label>City <select id="tAt">${besieged.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}<div class="dealRow"><span>🪙 Talents</span>${stepper('tg', start('tg', Math.min(my.gold, LR.termsWorth(st, sp))))}</div>${RO1 ? `<div class="dealRow"><span>${resImg('wood')} Wood ${num('tw', my.wood)}</span><span>${resImg('stone')} Stone ${num('ts', my.stone)}</span></div>` : ''}${theirsHeld.map(l => `<label><input type="checkbox" data-tfree="${l.id}"> Free ${gn(l)} (theirs, held by you)</label>`).join('')}<label>A general goes over to them <select id="tGen"><option value="">none</option>${st.leaders.filter(l => l.alive && l.pid === me && l.kind === 'general').map(l => `<option value="${l.id}">${gn(l)} ${LR.stars(LR.lvOf(l))}</option>`).join('')}</select></label></div><div class="dealRow"><button class="btn small go" data-terms="1">Offer the terms</button></div>`;
    }
    h += `<h3>🪙 Win over one of their generals</h3>`;
    if (LR.genCount(st, me) >= LR.GEN_CAP) h += `<p class="mut">You already have ${LR.GEN_CAP} generals.</p>`;
    else if (theirGens.length <= 1) h += '<p class="mut">They have only one general left.</p>';
    else h += `<div class="dealRow"><select id="buyG">${theirGens.map(l => `<option value="${l.id}">${gn(l)} (${LR.count(l.u || {})} troops stay behind)</option>`).join('')}</select>${stepper('bg', start('bg', Math.round(val * 1.5)))}<button class="btn small go" data-buyg="1" ${my.gold < 1 ? 'disabled' : ''}>Make the offer</button></div>`;
    const RO = LR.resOn(st), tr = { gw: 0, gs: 0, gg: 0, aw: 0, as: 0, ag: 0 }, TMAX = { gw: my.wood, gs: my.stone, gg: my.gold, aw: T.wood, as: T.stone, ag: T.gold };
    if (RO) { // resTrade: wood, stone and talents (both must still have them when it is answered)
      const tStep = (id, lbl) => `<span class="stepper"><button class="btn small" data-tdn="${id}" aria-label="Less ${lbl}">−</button><b id="t-${id}">0</b><button class="btn small" data-tup="${id}" aria-label="More ${lbl}">+</button></span>`;
      h += `<h3>⚖️ Trade goods</h3><div class="tradeGrid"><span></span><b>You give</b><b>You ask for</b><span>${resImg('wood')} Wood</span>${tStep('gw', 'wood to give')}${tStep('aw', 'wood to ask')}<span>${resImg('stone')} Stone</span>${tStep('gs', 'stone to give')}${tStep('as', 'stone to ask')}<span>🪙 Talents</span>${tStep('gg', 'talents to give')}${tStep('ag', 'talents to ask')}</div><p class="mut">You have ${my.wood} wood, ${my.stone} stone; they have ${T.wood} wood, ${T.stone} stone, ${T.gold} talents.</p><div class="dealRow"><button class="btn small go" data-trade="1">Offer the trade</button></div>`;
    }
    h += `<div class="ends"><button class="btn" data-close>Close</button></div></div>`;
    h = h.replace(/(<div class="dealRow"><(?:b|select)[^]*?<button class="btn small go" data-(ransom|buyg)="(\d+)"[^]*?<\/div>)/g, (m, x, k, id) => x + `<div data-eff="${k}" data-id="${id}"></div>`).replace(/(<button class="btn small go" data-(terms|trade)="1">[^]*?<\/div>)/g, (m, x, k) => x + `<div data-eff="${k}"></div>`).replace(/(<button class="btn small" data-peace="2">[^]*?<\/div>)/, x => x + '<div data-eff="peace"></div>');
    const o = overlay(h);
    // what each offer would do to you if they say yes, kept up to date with the numbers you pick
    const eff = () => o.querySelectorAll('[data-eff]').forEach(d => {
      const k = d.dataset.eff, base = { from: me, to: them, round: st.round }, val = q => (o.querySelector(q) ? +o.querySelector(q).value : 0), on = q => [...o.querySelectorAll(q)].filter(x => x.checked).map(x => +Object.values(x.dataset)[0]);
      const of = k === 'ransom' ? { kind: k, leader: +d.dataset.id, gold: amt['r' + d.dataset.id] } : k === 'buyg' ? { kind: 'buygen', leader: val('#buyG'), gold: amt.bg } : k === 'peace' ? { years: 1, free: on('[data-free]'), back: on('[data-back]') } : k === 'trade' ? { kind: k, give: { wood: tr.gw, stone: tr.gs, gold: tr.gg }, get: { wood: tr.aw, stone: tr.as, gold: tr.ag } }
        : { kind: 'terms', at: o.querySelector('#tAt') ? val('#tAt') : besieged[0].id, give: { gold: amt.tg || 0, wood: val('#tw'), stone: val('#ts') }, free: on('[data-tfree]'), leader: o.querySelector('#tGen').value === '' ? undefined : val('#tGen') };
      if (k === 'trade' && !Object.values(tr).some(Boolean)) { d.innerHTML = ''; return; }
      d.innerHTML = tellRow('If they say yes', Tell.deal(vw(), me, Object.assign(base, of)));
    });
    eff(); o.addEventListener('change', eff);
    if (RO) {
      const tb = (id, d) => { tr[id] = Math.max(0, Math.min(TMAX[id], tr[id] + d * (id.endsWith('g') ? 5 : 1))); o.querySelector('#t-' + id).textContent = tr[id]; eff(); };
      o.querySelectorAll('[data-tup]').forEach(b => b.onclick = () => { Snd.click(); tb(b.dataset.tup, 1); });
      o.querySelectorAll('[data-tdn]').forEach(b => b.onclick = () => { Snd.click(); tb(b.dataset.tdn, -1); });
      o.querySelector('[data-trade]').onclick = () => { const a = { t: 'propose', kind: 'trade', to: them, give: { wood: tr.gw, stone: tr.gs, gold: tr.gg }, get: { wood: tr.aw, stone: tr.as, gold: tr.ag } }; const e = st.opts.simul ? null : LR.check(st, me, a); if (e) { Snd.bad(); return toast(e); } closeOverlay(o); commit(me, a); };
    }
    const bump = (id, d) => { amt[id] = Math.max(1, Math.min(my.gold, amt[id] + d)); o.querySelector('#' + id).textContent = amt[id]; eff(); };
    o.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { Snd.click(); bump(b.dataset.up, 5); });
    o.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { Snd.click(); bump(b.dataset.dn, -5); });
    o.querySelectorAll('[data-ransom]').forEach(b => b.onclick = () => { const id = +b.dataset.ransom; closeOverlay(o); commit(me, { t: 'propose', kind: 'ransom', to: them, leader: id, gold: amt['r' + id] }); });
    o.querySelectorAll('[data-peace]').forEach(b => b.onclick = () => {
      const free = [...o.querySelectorAll('[data-free]')].filter(x => x.checked).map(x => +x.dataset.free), back = [...o.querySelectorAll('[data-back]')].filter(x => x.checked).map(x => +x.dataset.back);
      const a = { t: 'propose', to: them, years: +b.dataset.peace }; if (free.length) a.free = free; if (back.length) a.back = back; closeOverlay(o); commit(me, a); });
    const tb2 = o.querySelector('[data-terms]'); if (tb2) tb2.onclick = () => { // terms
      const at = o.querySelector('#tAt') ? +o.querySelector('#tAt').value : P.find(p => st.own[p.id] === me && LR.siegeOf(st, p.id) && LR.siegeOf(st, p.id).by.includes(them)).id;
      const a = { t: 'propose', kind: 'terms', to: them, at, give: { gold: amt.tg || 0, wood: o.querySelector('#tw') ? +o.querySelector('#tw').value : 0, stone: o.querySelector('#ts') ? +o.querySelector('#ts').value : 0 } };
      const free = [...o.querySelectorAll('[data-tfree]')].filter(x => x.checked).map(x => +x.dataset.tfree); if (free.length) a.free = free;
      const gv = o.querySelector('#tGen').value; if (gv !== '') a.leader = +gv;
      const e = st.opts.simul ? null : LR.check(st, me, a); if (e) { Snd.bad(); return toast(e); } closeOverlay(o); commit(me, a); };
    const bg = o.querySelector('[data-buyg]'); if (bg) bg.onclick = () => { const id = +o.querySelector('#buyG').value; closeOverlay(o); commit(me, { t: 'propose', kind: 'buygen', to: them, leader: id, gold: amt.bg }); };
  }
  // offers to you: online, any time; on one device, when it's your turn
  function checkOffers() {
    const st = S.game, me = S.viewer; if (!st || me == null || st.phase !== 'play' || S.offerOpen || R.busy()) return;
    if (S.mode === 'local' && st.turn !== me && humans(st).length > 1) return; // one device, several people: only on your own turn
    const o = st.offers.find(x => x.to === me && mine(me)); if (!o) return;
    const F = st.players[o.from];
    S.offerOpen = true;
    const ov = overlay(`<div class="sheet" style="text-align:center"><img src="${icon('standard', F.color, 120)}" alt="" style="width:84px;height:84px"><h2>Envoys from ${esc(F.name)}</h2><p>${o.kind === 'terms' ? `🏳️ ${esc(F.name)} offers terms to lift your siege of <b>${esc(P[o.at].name)}</b>: ${esc(LR.termsText(st, o))}. Accept and your besiegers march out (no parting shot), and the two of you keep a ceasefire for ${LR.CEASE_ROUNDS} rounds.` : o.kind === 'ransom' ? `${esc(F.name)} offers <b>${o.gold} talents</b> for General ${esc(LR.genName(st, st.leaders[o.leader]))}, your prisoner. Accept and he goes home to them; the talents are yours.` : o.kind === 'buygen' ? `${esc(F.name)} offers <b>${o.gold} talents</b> for your General ${esc(LR.genName(st, st.leaders[o.leader]))} to change sides. His troops stay with you.` : `${esc(F.name)} offers peace for ${o.years} year${o.years > 1 ? 's' : ''} (${o.years * 4} rounds)${(o.free || []).length ? `, and frees ${o.free.map(id => 'General ' + esc(LR.genName(st, st.leaders[id]))).join(' and ')}` : ''}${(o.back || []).length ? `, and asks you to free ${o.back.map(id => 'General ' + esc(LR.genName(st, st.leaders[id]))).join(' and ')}` : ''}.`}</p>${effList(Tell.deal(vw(), me, o).concat(Tell.refuse(vw(), me, o.from)))}<div class="ends" style="justify-content:center"><button class="btn" id="no">Refuse</button><button class="btn go" id="yes">${o.kind ? 'Accept' : 'Sign the treaty'}</button></div></div>`, true);
    ov.querySelector('#yes').onclick = () => { closeOverlay(ov); S.offerOpen = false; answerOffer(o.from, true); };
    ov.querySelector('#no').onclick = () => { closeOverlay(ov); S.offerOpen = false; answerOffer(o.from, false); };
  }
  async function answerOffer(from, yes) {
    const st = S.game, me = S.viewer, act = { t: 'answer', from, yes };
    if (LR.check(st, me, act)) return;
    if (pausedNow()) return toast('The war is paused.');
    if (S.mode === 'local') { S.game = LR.apply(st, me, act); saveLocal(); return onState(); }
    await S.room.edit(d => { if (d.paused || !d.game || LR.check(d.game, me, act)) return false; d.game = LR.apply(d.game, me, act); });
  }
  function treacherySheet(victim, go) {
    const st = S.game, V = st.players[victim], me = st.players[st.turn];
    const o = overlay(`<div class="sheet"><h2>Break the treaty?</h2><p>You are at peace with <b style="color:${COLOR(V.color)}">${esc(V.name)}</b>. If you strike now, for two years every enemy fights you at +1 and nobody will sign with you.</p>${effList(Tell.betray(vw(), st.turn, victim))}<div class="ends"><button class="btn" data-close>Keep the peace</button><button class="btn war" id="yes">Betray them</button></div></div>`);
    o.querySelector('#yes').onclick = () => { closeOverlay(o); go(); };
  }

  // ---------- what a choice does to you, and "Why?" (tell.js): one answer at a time, down to how you win ----------
  const whyB = (why, small) => `<button class="whyb${small ? ' in' : ''}" data-why="${esc(why[0])}" data-arg="${why[1] == null ? '' : why[1]}">Why?</button>`;
  // one compact line of effects with a Why? that opens them all, each with its own Why?
  function tellRow(title, lines, n) {
    lines = (lines || []).filter(Boolean); if (!lines.length) return '';
    S.tells = S.tells || {}; const id = S.tellId = (S.tellId | 0) + 1; S.tells[id] = { title, lines }; delete S.tells[id - 400]; // a row on screen always opens its own lines
    return `<div class="tellRow"><span>${lines.slice(0, n || 2).map(l => `<i class="${l.good ? 'good' : l.bad ? 'bad' : ''}">${esc(l.t)}</i>`).join(' ')}</span><button class="whyb" data-tell="${id}">Why?</button></div>`;
  }
  // every line is one big button: tap it to ask why
  const effList = lines => `<div class="effs">${(lines || []).map(l => !l.why ? `<div class="effL ${l.good ? 'good' : l.bad ? 'bad' : ''}"><span>${esc(l.t)}</span></div>` : `<button class="effL ${l.good ? 'good' : l.bad ? 'bad' : ''}" data-why="${esc(l.why[0])}" data-arg="${l.why[1] == null ? '' : l.why[1]}"><span>${esc(l.t)}</span><u>Why?</u></button>`).join('')}</div>`;
  function tellSheet(title, lines, go, fn) {
    const o = overlay(`<div class="sheet whySheet"><h2>${esc(title)}</h2>${effList(lines)}<div class="ends"><button class="btn" data-close>Back</button>${fn ? `<button class="btn go" id="tellGo">${esc(go)}</button>` : ''}</div></div>`);
    if (fn) o.querySelector('#tellGo').onclick = () => { closeOverlay(o); fn(); }; return o;
  }
  function whySheet(topic, arg, extra) {
    const v = vw(); if (S.viewer == null || !Tell.topics.includes(topic)) return;
    const list = Tell.steps(v, S.viewer, topic, arg), o = overlay(`<div class="sheet whySheet"><ol class="whys"></ol><div class="ends"></div></div>`); let n = 1; Snd.click();
    const draw = () => {
      o.querySelector('.whys').innerHTML = list.slice(0, n).map((x, i) => `<li class="${i === n - 1 ? 'now' : ''}"><b>${esc(x.q)}</b>${esc(x.t)}</li>`).join('');
      const e = o.querySelector('.ends'); e.innerHTML = ''; if (extra) e.appendChild(btn(extra[0], 'small', () => { closeOverlay(o); extra[1](); }));
      e.appendChild(btn(n < list.length ? 'Got it' : 'Back to the war', n < list.length ? '' : 'go', () => closeOverlay(o))); if (n < list.length) { const m = btn(esc(list[n].q), 'go', () => { Snd.click(); n++; draw(); }); m.id = 'whyMore'; e.appendChild(m); }
    }; draw();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-why],[data-tell]'); if (!b || !S.game) return; e.preventDefault(); e.stopPropagation();
    if (b.dataset.tell != null) { const t = (S.tells || {})[+b.dataset.tell]; if (t) { Snd.click(); tellSheet(t.title, t.lines); } return; }
    whySheet(b.dataset.why, b.dataset.arg === '' ? undefined : +b.dataset.arg, b.dataset.off ? ['Turn this line off', () => { store.set('lr:coach', false); renderCoach(); toast('Advice line off. Turn it back on in the ☰ menu.'); }] : null);
  }, true);

  // ---------- banners and sheets ----------
  // ---------- watching someone else's turn: what it picked, where it's going, then the march ----------
  const ITEM = { i: ['infantry', 'infantry'], c: ['cavalry', 'cavalry'], k: ['catapult', 'catapults'], galley: ['galley', 'galleys'], city: ['city', 'cities'], fort: ['set of walls', 'sets of walls'], fortR: ['rampart', 'ramparts'], fortS: ['stone wall', 'stone walls'], road: ['road', 'roads'], hero: ['hero', 'heroes'] };
  function boughtText(items) { const n = {}; items.forEach(x => (n[x.item] = (n[x.item] || 0) + 1)); return Object.keys(ITEM).filter(k => n[k]).map(k => `${n[k]} ${ITEM[k][n[k] > 1 ? 1 : 0]}`).join(', '); }
  const placeName = (kind, id) => kind === 'sail' ? SEA[id].name : P[id].name;
  function legionText(info) { const st = S.game, L = info.leader != null && st.leaders[info.leader]; const u = info.u ? LR.desc(info.u) : ''; return (L ? (L.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(st, L)) : 'a legion') + (u && u !== 'alone' ? ` with ${u}` : ''); }
  function showSeq(info) {
    S.seq = info; (window.__lrSeqLog = window.__lrSeqLog || []).push(info ? { stage: info.stage, pid: info.pid, kind: info.kind, from: info.from, to: info.to, at: Math.round(performance.now()) } : null);
    if (info && info.stage === 'buy') (S.seqBuys = S.seqBuys && S.seqBuys.pid === info.pid ? S.seqBuys : { pid: info.pid, items: [] }).items.push({ item: info.item });
    if (info && info.stage === 'summary') S.seqBuys = null;
    if (S.game && R) renderHUD();
  }
  function seqPanel(st, hint, panel) {
    const i = S.seq, p = st.players[i.pid], nm = `<b style="color:${COLOR(p.color)}">${esc(p.name)}</b>`;
    const what = i.kind === 'sail' ? 'a galley' : i.kind === 'haul' ? (st.res && st.res.hands[i.hand] && st.res.hands[i.hand].kind === 'craft' ? 'a craftsman' : 'a worker') : legionText(i);
    hint.innerHTML = i.stage === 'pick' ? `${nm} picks ${esc(what)} in <b>${esc(placeName(i.kind, i.from))}</b>.`
      : i.stage === 'aim' ? `${nm} ${i.kind === 'retreat' ? 'falls back' : i.kind === 'sail' ? 'sails' : 'marches'} ${esc(what)} from ${esc(placeName(i.kind, i.from))} to <b>${esc(placeName(i.kind, i.to))}</b>.`
      : i.stage === 'go' && i.kind === 'haul' ? `${nm} sends ${esc(what)} to <b>${esc(placeName(i.kind, i.to))}</b>…`
      : i.stage === 'go' ? `${nm} ${i.kind === 'retreat' ? 'falls back' : i.kind === 'sail' ? 'sails' : 'marches'} to <b>${esc(placeName(i.kind, i.to))}</b>…`
      : i.stage === 'buy' ? `${nm} is spending the treasury: <b>${esc(boughtText((S.seqBuys && S.seqBuys.items) || []))}</b>.`
      : i.stage === 'summary' ? `${nm} bought <b>${esc(boughtText(i.items))}</b>.` : `${nm} is moving.`;
    const w = waitRow(); if (w) { w.appendChild(skipBtn()); panel.appendChild(w); } else panel.appendChild(row([skipBtn()]));
  }
  // ---------- while you wait: plan marches, muster, envoys (engine: check "early" and "envoyOut"; LR.planReach) ----------
  // ---------- open offers to the table (Andy, Dec 5, 2026) and the promotion offer after a won battle ----------
  // one row under every panel, for a living seat on this screen: 📣 Offer to the table, and ⭐ Promote while an offer stands
  function tableRow(st) {
    const me = S.viewer; if (st.phase !== 'play' || me == null || !mine(me) || st.players[me].out || S.coverOn || (R.arena && R.arena())) return null;
    const r = el('div', 'acts tableActs'), n = (st.table || []).length, mineO = (st.table || []).some(o => o.from === me);
    const tb = btn(`📣 Offer to the table${n ? ` (${n})` : ''}`, 'small', () => tableSheet()); tb.id = 'tableBtn'; tb.title = 'Post one open offer for everyone, or accept one. Any time, on your turn or not.'; if (n && !mineO) tb.classList.add('glow'); r.appendChild(tb);
    // ⭐ promotion by experience (Dec 6, 2026): at your 5th victory, promote a soldier from an army that won this turn, or decline
    if ((st.promo || []).some(x => x.exp && x.pid === me)) {
      const op = LR.promoOptions(st, me);
      r.insertBefore(el('span', 'mut', `⭐ <b>Your ${LR.VET_WINS}th victory!</b> Promote a soldier who won this turn:`), r.firstChild);
      if (op.length) r.insertBefore(el('div', 'tellWide', tellRow('A new general', Tell.promote(vw(), me, op[op.length - 1]))), r.firstChild.nextSibling);
      op.forEach((p, i) => { const b = btn(`⭐ Promote in ${esc(P[p].name)}`, 'go small', () => commit(me, { t: 'promote', at: p })); if (i === op.length - 1) b.id = 'promoteBtn'; b.onmouseenter = () => R.focusProv && R.focusProv(p); r.insertBefore(b, tb); });
      const d = btn('Decline', 'small', () => commit(me, { t: 'promote', at: null })); d.id = 'declineBtn'; d.title = 'The count starts again at 0 either way'; r.insertBefore(d, tb);
    }
    return r;
  }
  function tableBanner(f) {
    const st = S.game; if (!st || f.kind !== 'table') return false;
    const col = pid => (st.players[pid] ? COLOR(st.players[pid].color) : null), nm2 = pid => st.players[pid].name;
    if (f.op === 'post') banner('📣 An offer to the table', `${nm2(f.from)}: ${f.text}`, col(f.from));
    else if (f.op === 'accept') banner(f.yes ? '📣 Taken from the table' : '📣 The table deal fell through', f.yes ? `${nm2(f.to)} takes ${nm2(f.from)}'s offer${f.asked ? ' (first in token order)' : ''}${f.later ? ': it takes effect later' : ''}` : f.why, col(f.to));
    else if (f.op === 'withdraw') banner('📣 Offer withdrawn', nm2(f.from), col(f.from));
    else if (f.op === 'lapse') banner('📣 The table is cleared', `${f.n} offer${f.n > 1 ? 's lapse' : ' lapses'} with the round`);
    return true;
  }
  function tableFlow(f, st, me) {
    if (f.op === 'accept' && (f.from === me || f.to === me)) flow(f.yes ? `📣 ${f.from === me ? st.players[f.to].name + ' took your table offer' : 'You took ' + st.players[f.from].name + '\'s table offer'}: ${f.text}${f.later ? ' (it takes effect later)' : ` (treasury ${st.players[me].gold})`}` : `📣 The table deal fell through: ${f.why}`, f.yes ? 'gain' : 'loss');
    if (f.op === 'accept' && f.asked && f.asked.includes(me) && f.to !== me) toast(`📣 ${esc(st.players[f.to].name)} was first in token order: ${esc(st.players[f.from].name)}'s offer went to them.`, null, 6000);
  }
  // the sheet: every open offer (accept, or why not), yours (withdraw), and the form to post one
  function tableSheet() {
    const st = S.game, me = S.viewer; if (!st || me == null || st.phase !== 'play') return;
    const T = st.table || [], my = T.find(o => o.from === me), RO = LR.resOn(st), mePl = st.players[me];
    const asked = (st.sim && st.sim.priv[me] && st.sim.priv[me].take) || [], secret = !!(st.sim && ['sbuy', 'sorders', 'sdiplo', 'sanswer'].includes(st.step));
    const rows = T.map(o => {
      const F = st.players[o.from], why = o.from === me ? null : LR.check(st, me, { t: 'take', from: o.from });
      const act = o.from === me ? `<button class="btn small" data-untable="1">Withdraw</button>` : asked.includes(o.from) ? '<small class="mut">✓ You asked for it</small>' : `<button class="btn small go${why ? ' off' : ''}" data-take="${o.from}" ${why ? 'aria-disabled="true"' : ''}>Accept</button>`;
      return `<div class="craftRow tableRowI"><div class="who"><b style="color:${COLOR(F.color)}">${esc(F.name)}</b>${o.from === me ? ' <small class="mut">(yours)</small>' : ''}<br>${esc(LR.tableText(st, o))}${why && o.from !== me && !asked.includes(o.from) ? `<br><small class="bad">${esc(why)}</small>` : ''}</div>${act}${o.from !== me && !why ? tellRow('If you accept', Tell.table(vw(), me, o)) : ''}</div>`;
    }).join('') || '<p class="mut">Nothing is on the table right now.</p>';
    const due = (st.tableDue || []).map(d => `<div class="mut">⏳ ${esc(st.players[d.to].name)} took ${esc(st.players[d.o.from].name)}'s offer (${esc(LR.tableText(st, d.o))}): ${st.sim ? 'with the next diplomacy round' : 'at the end of this turn'}</div>`).join('');
    const gens = st.leaders.filter(l => l.alive && l.pid === me && l.kind === 'general'), held = st.leaders.filter(l => !l.alive && l.pid === me && l.held != null && !st.players[l.held].out);
    const num = (id2, v, max) => `<span class="stepper"><button class="btn small" data-dec="${id2}">−</button><input id="${id2}" type="number" inputmode="numeric" min="0" max="${max}" value="${v}" style="width:64px;min-height:44px;text-align:center"><button class="btn small" data-inc="${id2}">+</button></span>`;
    const form = my ? `<p class="mut">You have an offer on the table. Withdraw it to post another (one at a time).</p>` : `
      <h3>Post an offer</h3>
      <div class="ansRow"><span>What kind?</span><select id="tbKind" style="min-height:44px;font:600 15px var(--body)">${RO ? '<option value="trade">A trade: talents, wood, stone</option>' : ''}<option value="peace">Peace</option>${gens.length > 1 ? '<option value="sellgen">One of my generals for sale</option>' : ''}${held.length ? '<option value="ransom">A ransom for my general</option>' : ''}</select></div>
      <div id="tbTrade" class="tradeGrid"><span></span><b>I give</b><b>I want</b>
        <span>Talents</span>${num('tgG', 0, mePl.gold)}${num('twG', 0, 999)}
        <span>Wood</span>${num('tgW', 0, mePl.wood | 0)}${num('twW', 0, 999)}
        <span>Stone</span>${num('tgS', 0, mePl.stone | 0)}${num('twS', 0, 999)}</div>
      <div id="tbPeace" class="ansRow"><span>Peace with whoever accepts first, for</span><select id="tbYears" style="min-height:44px"><option value="1">1 year</option><option value="2">2 years</option></select></div>
      <div id="tbGen" class="ansRow"><span>Which general?</span><select id="tbLeader" style="min-height:44px"></select><span>Talents</span>${num('tbGold', 40, 9999)}</div>
      <div class="ends"><button class="btn go" id="tbPost">📣 Post to the table</button></div>`;
    const o = overlay(`<div class="sheet tableSheet"><h2>📣 Offers to the table</h2><p class="mut">Anyone may post one open offer at any time, and anyone else may accept it: the first to accept gets it${st.sim ? ' (in a secret phase, acceptances are settled when everyone is done; ties go by the 🦅 token)' : ''}. Trades happen at once. Peace and generals take effect ${st.sim ? 'with the next diplomacy round' : 'at the end of the turn in progress'}. Offers lapse when the round ends.</p><h3>Table offers</h3>${rows}${due}${form}<div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    o.querySelectorAll('[data-take]').forEach(b => b.onclick = () => { const a = { t: 'take', from: +b.dataset.take }, e = LR.check(st, me, a); if (e) { Snd.bad(); return toast(e); } closeOverlay(o); commit(me, a); if (secret) toast('📣 You asked for it. It is settled when everyone is done; ties go by the 🦅 token.', null, 5000); });
    o.querySelectorAll('[data-untable]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'untable' }); });
    o.querySelectorAll('[data-inc],[data-dec]').forEach(b => b.onclick = () => { const i = o.querySelector('#' + (b.dataset.inc || b.dataset.dec)), stp = i.id === 'tgG' || i.id === 'twG' || i.id === 'tbGold' ? 5 : 1; i.value = Math.max(0, Math.min(+i.max || 9999, (+i.value || 0) + (b.dataset.inc ? stp : -stp))); });
    const kind = o.querySelector('#tbKind'); if (!kind) return;
    const show = () => { const k = kind.value; o.querySelector('#tbTrade').style.display = k === 'trade' ? '' : 'none'; o.querySelector('#tbPeace').style.display = k === 'peace' ? '' : 'none'; o.querySelector('#tbGen').style.display = k === 'sellgen' || k === 'ransom' ? '' : 'none'; o.querySelector('#tbLeader').innerHTML = (k === 'ransom' ? held : gens).map(l => `<option value="${l.id}">General ${esc(LR.genName(st, l))}${k === 'ransom' ? ' (held by ' + esc(st.players[l.held].name) + ')' : ' in ' + esc(P[l.loc].name)}</option>`).join(''); };
    kind.onchange = show; show();
    o.querySelector('#tbPost').onclick = () => {
      const k = kind.value, n = id2 => Math.max(0, Math.floor(+o.querySelector('#' + id2).value || 0));
      const a = k === 'trade' ? { t: 'table', kind: k, give: { gold: n('tgG'), wood: n('tgW'), stone: n('tgS') }, get: { gold: n('twG'), wood: n('twW'), stone: n('twS') } } : k === 'peace' ? { t: 'table', kind: k, years: +o.querySelector('#tbYears').value } : { t: 'table', kind: k, leader: +o.querySelector('#tbLeader').value, gold: n('tbGold') };
      const e = LR.check(st, me, a); if (e) { Snd.bad(); return toast(e); }
      closeOverlay(o); commit(me, a);
    };
  }
  function waitRow() {
    if (!waitingMe() || (R.arena && R.arena())) return null;
    const n = plansOf().length, r = el('div', 'acts waitActs');
    r.appendChild(el('span', 'waitLbl', 'While you wait:'));
    const pb = btn(`🗺️ Plan marches${n ? ` (${n})` : ''}`, 'small', () => startPlanning()); pb.id = 'planBtn'; pb.title = 'Pick where your legions march next turn; they march when your turn starts'; r.appendChild(pb);
    const mb = btn('⚙️ Muster', 'small', () => earlyMuster()); mb.id = 'earlyMuster'; mb.title = 'Arrange your camps now, before your turn'; r.appendChild(mb);
    const eb = btn('🕊️ Envoys', 'small', () => diplomacy()); eb.id = 'envoyBtn'; eb.title = 'Offer peace to a Caesar who is also waiting'; r.appendChild(eb);
    return r;
  }
  function earlyMuster() {
    const st = S.game, me = S.viewer; if (!st || me == null) return;
    const camps = P.filter(p => LR.leadersAt(st, p.id, me).length).map(p => p.id), home = st.players[me].home;
    const p = camps.includes(home) ? home : camps.sort((a, b) => LR.count(LR.units(st, b, me)) - LR.count(LR.units(st, a, me)))[0];
    if (p == null) return toast('No camp with a leader.');
    R.focusProv(p); musterSheet(p);
  }
  const leaderName = L => L.kind === 'caesar' ? 'Caesar' : 'General ' + LR.genName(S.game, L);
  // the next legion worth planning for: one with no plan yet that can go somewhere (generals first, then Caesar)
  function nextPlanLeader(skipId) {
    const st = S.game, me = S.viewer, planned = new Set(plansOf().map(x => x.leader));
    const ls = st.leaders.filter(l => l.alive && l.pid === me && l.id !== skipId && !planned.has(l.id) && (LR.isHero(l) || LR.count(legionTake(st, l))) && LR.planReach(st, l.id, legionTake(st, l)).size);
    return ls.sort((a, b) => (a.kind === 'caesar') - (b.kind === 'caesar') || LR.count(legionTake(st, b)) - LR.count(legionTake(st, a)))[0] || null;
  }
  function planFor(L) { S.plan = { p: L.loc, leader: L.id, take: legionTake(S.game, L) }; R.focusProv(L.loc); }
  function startPlanning() {
    if (!waitingMe()) return; hideCard(); closeOverlay();
    S.planning = true; S.plan = null; const L = nextPlanLeader(); if (L) planFor(L);
    Snd.click(); refresh();
  }
  function stopPlanning() { S.planning = false; S.plan = null; refresh(); }
  function selectPlanCamp(p) {
    const st = S.game, me = S.viewer, ls = LR.leadersAt(st, p, me); if (!ls.length) return false;
    const L = ls.find(l => l.id === (S.plan && S.plan.leader)) || ls.find(l => l.kind === 'general' && LR.count(l.u || {})) || ls.find(l => LR.count(l.u || {})) || ls.find(l => l.kind === 'general') || ls[0];
    S.plan = { p, leader: L.id, take: legionTake(st, L) }; Snd.click(); refresh(); return true;
  }
  function addPlan(to) {
    const st = S.game, me = S.viewer, pl = S.plan; if (!pl) return;
    const L = st.leaders[pl.leader], r = LR.planReach(st, pl.leader, pl.take).get(to); if (!L || !r) return;
    if (LR.breachOf(st, me, { t: 'move', to }) != null) { Snd.bad(); return toast('That march would break your treaty. Decide it on your own turn.'); }
    const go = () => {
      const list = plansOf().filter(x => x.leader !== pl.leader);
      list.push({ leader: pl.leader, from: pl.p, to, u: { i: pl.take.i, c: pl.take.c, k: pl.take.k } }); savePlans(list);
      toast(`Planned: ${leaderName(L)} to ${P[to].name}. He marches when your turn starts.`); Snd.click();
      const nx = nextPlanLeader(pl.leader); S.plan = null; if (nx) planFor(nx); refresh();
    };
    const foe = LR.presentPids(st, to).find(x => x !== me);
    if (L.kind === 'caesar' && foe != null) confirmSheet('Plan to send Caesar into battle?', 'If that battle is lost, your Caesar is captured and you are out of the war.', 'Plan it', go); else go();
  }
  function dropPlan(id) { savePlans(plansOf().filter(x => x.leader !== id)); Snd.click(); refresh(); }
  // the arrows: from where the leader stands now, along the way he could take now (dimmed if he can't get there now)
  function planArrows(st) {
    return plansOf().map((x, i) => { const L = st.leaders[x.leader], r = LR.planReach(st, x.leader, x.u).get(x.to); return { pid: L.pid, kind: 'move', from: L.loc, to: x.to, path: r ? r.path : [{ p: x.to }], n: i + 1, stale: !r, attack: LR.enemyHere(st, x.to, L.pid) || (st.own[x.to] !== L.pid && st.own[x.to] !== -1) }; });
  }
  function planPanel(st, hint, panel) {
    const me = S.viewer, list = plansOf(), cur = st.players[st.turn];
    const watching = S.seq && R.busy() ? (seqPanel(st, hint, el('div')), hint.innerHTML) : `<b style="color:${COLOR(cur.color)}">${esc(cur.name)}</b> is ${st.step === 'buy' ? 'spending the treasury' : st.step === 'battle' ? 'in battle' : 'marching'}.`;
    const pl = S.plan, L = pl && st.leaders[pl.leader];
    hint.innerHTML = watching + ' ' + (L ? `<b>Plan:</b> ${leaderName(L)} in ${esc(P[pl.p].name)}${LR.count(pl.take) ? ` leads ${esc(LR.desc(pl.take))}` : ' rides alone'}. Where next turn? (Others move first.)` : '<b>Plan your marches:</b> tap one of your camps, then where it goes. They march when your turn starts.');
    if (pl) {
      const lr = el('div', 'leaders');
      LR.leadersAt(st, pl.p, me).forEach(l => { const b = el('button', '', `<img alt="" src="${icon(l.kind, st.players[me].color, 60)}">${leaderName(l)}${list.some(x => x.leader === l.id) ? ' 📜' : ''}`); b.setAttribute('aria-pressed', l.id === pl.leader); b.onclick = () => { S.plan = { p: pl.p, leader: l.id, take: legionTake(st, l) }; refresh(); }; lr.appendChild(b); });
      panel.appendChild(lr);
    }
    if (pl) { // each place he could go, and what it would do to you (a march that breaks a treaty waits for your own turn)
      const A = aheadOf(pl.leader, pl.take), opts = A ? A.opts.filter(o => o.kind !== 'breach').slice(0, 8) : [];
      if (opts.length) panel.appendChild(marchBox(opts, A.tell, o => addPlan(o.to), 'Plan it'));
    }
    if (list.length) panel.appendChild(planBox(st));
    const nx = nextPlanLeader(pl && pl.leader);
    const r = row([btn(`Next legion${nx ? '' : ' (none left)'}`, 'small', () => { const n2 = nextPlanLeader(pl && pl.leader); if (n2) { planFor(n2); refresh(); } }, !nx), btn('⚙️ Muster', 'small', () => earlyMuster()), btn('🕊️ Envoys', 'small', () => diplomacy()), el('span', 'grow'), btn('Done planning', 'go small', () => stopPlanning())]);
    r.querySelectorAll('.btn')[2].id = 'envoyBtn';
    r.classList.add('waitActs'); panel.appendChild(r);
  }
  // your turn: send the planned marches, one after another; each is checked again and played out as usual
  function sendPlans() { S.sendQ = plansOf().slice(); S.sendLog = { sent: 0, skipped: [] }; savePlans([]); clearSel(); sendNextPlan(); }
  function sendNextPlan() {
    const st = S.game, me = S.viewer;
    if (!S.sendQ) return;
    const finish = () => { const L2 = S.sendLog; S.sendQ = null; S.sendLog = null; if (L2) toast(`${L2.sent} planned march${L2.sent === 1 ? '' : 'es'} sent.${L2.skipped.length ? ' Not sent: ' + L2.skipped.join('; ') + '.' : ''}`, null, L2.skipped.length ? 7000 : 3600); refresh(); };
    if (!st || st.turn !== me || st.step !== 'move' || !mine(me)) return finish();
    if (!canAct()) return;
    const x = S.sendQ.shift(); if (!x) return finish();
    const L = st.leaders[x.leader], nm = L ? leaderName(L) : 'A leader';
    const skip = why => { S.sendLog.skipped.push(`${nm} to ${P[x.to].name}: ${why}`); sendNextPlan(); };
    if (!L || !L.alive || L.pid !== me) return skip('he is no longer yours');
    if (L.moved) return skip('he already marched');
    let act = { t: 'move', leader: L.id, i: x.u.i, c: x.u.c, k: x.u.k, to: x.to };
    if (LR.check(st, me, act)) { const u2 = legionTake(st, L); act = { t: 'move', leader: L.id, i: u2.i, c: u2.c, k: u2.k, to: x.to }; } // his legion as it is now
    const err = LR.check(st, me, act); if (err) return skip(err.replace(/\.$/, '').toLowerCase());
    if (LR.breachOf(st, me, act) != null) return skip('it would break a treaty');
    S.sendLog.sent++; commit(me, act);
  }
  // ================= simultaneous orders (DESIGN.md): the panels, the choices, the cover screen and the timer =================
  const simNames = list => list.map(q => esc(S.game.players[q].name)).join(', ');
  function simStatus(st) {
    const d = LR.simDeciders(st), r = el('div', 'simStatus');
    for (const q of LR.tokenOrder(st)) { const p = st.players[q], dec = d.includes(q); r.appendChild(el('span', dec ? 'dec' : 'ok', `${dec ? '…' : '✓'} ${esc(p.name)}${st.sim.token === q ? ' 🦅' : ''}`)); }
    if (LR.timerOn(st) && d.length === 1 && !st.players[d[0]].bot) { const t = el('span', 'tmr'); t.id = 'simTimer'; t.textContent = S.tLeft != null ? `⏳ ${Math.ceil(S.tLeft / 1000)} s` : '⏳'; r.appendChild(t); }
    return r;
  }
  function simDone() { clearSel(); S.buy = null; const me = S.viewer; commit(me, { t: 'done' }); }
  function simPanel(st, hint, panel) {
    const me = S.viewer, Sm = st.sim, step = st.step, my = me != null && mine(me) && !st.players[me].out;
    const tag = `<span class="simTag">${Help.STEP_NAME[step] || ''}</span> `;
    if (step === 'sreveal') return revealPanel(st, hint, panel, tag, my);
    if (!my || Sm.done[me] || S.coverOn || R.busy()) {
      const w = LR.simDeciders(st).filter(q => q !== me);
      const alive = st.players.filter(p => !p.out).length, nDone = alive - LR.simDeciders(st).length;
      hint.innerHTML = tag + (S.coverOn ? '<b>Pass the device.</b> ' : R.busy() && st.step === 'sorders' && !Object.values(Sm.done).some(Boolean) ? '✓ <b>All in → placing what was bought…</b> ' : my && Sm.done[me] ? '✓ <b>You\'re done.</b> ' : '') + (w.length && !(R.busy() && st.step === 'sorders' && !Object.values(Sm.done).some(Boolean)) ? `<span class="waitOthers">⏳ <b>Waiting for other Caesars…</b> ${nDone} of ${alive} done</span>` : '');
      panel.appendChild(simStatus(st)); newsRow(st, panel); return;
    }
    if (step === 'sbuy') { buyPanel(sp()); hint.innerHTML = tag + hint.innerHTML; }
    else if (step === 'sorders') { movePanel(sp()); hint.innerHTML = tag + hint.innerHTML; }
    else if (step === 'sdiplo') diploPanel(st, hint, panel, tag);
    else if (step === 'sanswer') answerPanel(st, hint, panel, tag);
    panel.appendChild(simStatus(st)); newsRow(st, panel);
  }
  function simOrderList(s, panel) {
    const st = S.game, me = S.viewer, list = ((st.sim.priv[me] || {}).orders || []); if (!list.length) return;
    const box = el('div', 'planList');
    list.forEach((o, i) => {
      const what = o.hand != null ? `👷 ${esc(st.res.hands[o.hand].kind === 'craft' ? st.res.hands[o.hand].name : 'worker')} → ${esc(P[o.to].name)}` : o.leader != null ? `${esc(leaderName(st.leaders[o.leader]))}${LR.count(o.u) ? ` (${LR.count(o.u)})` : ''} → ${esc(P[o.to].name)}` : `⛵ galley → ${esc(SEA[o.to].name)}`;
      const d = el('div', 'planItem', `<b>${i + 1}</b> ${what}`), xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Drop this order');
      xb.onclick = () => commit(me, o.hand != null ? { t: 'unorder', hand: o.hand } : o.leader != null ? { t: 'unorder', leader: o.leader } : { t: 'unorder', galley: o.galley }); d.appendChild(xb); box.appendChild(d);
    });
    panel.appendChild(box);
  }
  function simBuyList(s, panel) {
    const st = S.game, me = S.viewer, my = st.sim.priv[me] || { buys: [], bids: {} };
    const items = my.buys.map(a => a.t === 'road' ? `a road ${P[a.a].name}–${P[a.b].name}` : `${a.n > 1 ? a.n + ' ' : ''}${({ i: 'infantry', c: 'cavalry', k: a.n > 1 ? 'catapults' : 'a catapult', gen: 'a general', galley: 'a galley', city: 'a city in ' + (P[a.at] || {}).name, fort: (LR.resOn(st) ? (LR.deepOn(st) ? 'a palisade for ' : 'a wooden wall for ') : 'walls for ') + (P[a.at] || {}).name, fortR: 'a rampart for ' + (P[a.at] || {}).name, fortS: 'a stone wall for ' + (P[a.at] || {}).name, worker: a.n > 1 ? 'workers' : 'a worker', mine: 'a mine in ' + (P[a.at] || {}).name })[a.item]}${a.wood || a.stone ? ` (with ${resAmt(a)})` : ''}`);
    const bids = Object.keys(my.bids).map(b => { const m = LR.MERCS.find(x => x.id === b); return `🔨 ${my.bids[b]} T bid for the ${m ? m.name : b}`; }).concat(Object.keys(my.cbids || {}).map(c => { const x = LR.craftMarket(st).find(y => y.id === c); return `🔨 ${my.cbids[c]} T bid for ${x ? x.name : 'a craftsman'}`; }));
    panel.appendChild(el('div', 'simList', items.length || bids.length ? `🤫 <b>Your secret list</b> (${s.players[me].gold} talents left): ${esc(items.concat(bids).join(', '))}` : '🤫 Nothing bought yet. Nobody sees what you buy until everyone is done.'));
  }
  // sealed bids for mercenaries: at least your own price; talents bid are held back while you buy
  function simBidSheet() {
    const st = S.game, me = S.viewer, my = st.sim.priv[me], s = sp(), amt = {};
    const rows = LR.mercMarket(st).map(m => {
      const hp = LR.mercHome(m), min = LR.mercPrice(st, me, m), cur = my.bids[m.id];
      amt[m.id] = cur || min;
      return `<div class="mercRow"><div><b>${esc(m.name)}</b> <span class="mut">from ${esc(hp.name)}</span><br>${LR.desc(m.u)}${tellRow(m.name, Tell.merc(vw(), me, m, min))}<small>Lowest bid for you: <b>${min} T</b>.${cur ? ` Your bid: <b>${cur} T</b>.` : ''}</small></div><span class="stepper"><button class="btn small" data-dn="${m.id}">−</button><b id="bid-${m.id}">${amt[m.id]}</b> T<button class="btn small" data-up="${m.id}">+</button></span><button class="btn small go" data-bid="${m.id}">${cur ? 'Change bid' : 'Bid'}</button>${cur ? `<button class="btn small" data-nobid="${m.id}">Take back</button>` : ''}</div>`;
    }).join('') || '<p class="mut">No bands for hire this round.</p>';
    const o = overlay(`<div class="sheet mercSheet"><h2>🔨 Sealed bids</h2><p class="mut">Bid in secret on any band. The best bid wins and pays it; ties go to the Caesar nearest the 🦅 token; the others pay nothing. Your bids are held back from your ${s.players[me].gold + Object.values(my.bids).reduce((a, b) => a + b, 0)} talents.</p>${rows}<div class="ends"><button class="btn" data-close>Close</button></div></div>`);
    const bump = (id, d) => { const m = LR.MERCS.find(x => x.id === id), min = LR.mercPrice(st, me, m); amt[id] = Math.max(min, amt[id] + d); o.querySelector('#bid-' + id).textContent = amt[id]; };
    o.querySelectorAll('[data-up]').forEach(b => b.onclick = () => bump(b.dataset.up, 5));
    o.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => bump(b.dataset.dn, -5));
    o.querySelectorAll('[data-bid]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'bid', band: b.dataset.bid, gold: amt[b.dataset.bid] }); });
    o.querySelectorAll('[data-nobid]').forEach(b => b.onclick = () => { closeOverlay(o); commit(me, { t: 'bid', band: b.dataset.nobid, gold: 0 }); });
  }
  function diploPanel(st, hint, panel, tag) {
    const me = S.viewer, my = st.sim.priv[me];
    hint.innerHTML = tag + '<b>Diplomacy, in secret.</b> Write offers to any rival: peace (with or without prisoners), a ransom, or talents for one of their generals. All offers are delivered at once; then everyone answers.';
    if (my.offers.length) { const box = el('div', 'planList'); my.offers.forEach(o => { const d = el('div', 'planItem', `✉ <b>${esc(st.players[o.to].name)}</b>: ${esc(LR.offerText(st, o))}`), xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Tear up this offer'); xb.onclick = () => commit(me, { t: 'unoffer', to: o.to, kind: o.kind }); d.appendChild(xb); box.appendChild(d); }); panel.appendChild(box); }
    const wb = btn('🕊️ Write an offer', '', () => diplomacy()); wb.id = 'writeOffer';
    panel.appendChild(row([wb, el('span', 'grow'), btn('✓ Done', 'go', () => simDone())]));
  }
  function answerPanel(st, hint, panel, tag) {
    const me = S.viewer, my = st.sim.priv[me], list = st.sim.offers.map((o, i) => ({ o, i })).filter(x => x.o.to === me);
    hint.innerHTML = tag + `<b>${list.length} offer${list.length === 1 ? '' : 's'} for you.</b> Agree or disagree with each, in secret (no counter-offers). Accepted deals take effect together, in 🦅 token order.`;
    const box = el('div', 'answers');
    for (const { o, i } of list) {
      const a = my.answers[i], r = el('div', 'ansRow', `<span><b style="color:${COLOR(st.players[o.from].color)}">${esc(st.players[o.from].name)}</b> ${esc(LR.offerText(st, o))}</span>`);
      const y = btn('Agree', 'small' + (a === true ? ' go' : ''), () => commit(me, { t: 'reply', i, yes: true })), n = btn('Disagree', 'small' + (a === false ? ' war' : ''), () => commit(me, { t: 'reply', i, yes: false }));
      y.setAttribute('aria-pressed', a === true); n.setAttribute('aria-pressed', a === false); r.appendChild(y); r.appendChild(n); r.insertAdjacentHTML('beforeend', tellRow(`${st.players[o.from].name}'s offer`, Tell.deal(vw(), me, o).concat(Tell.refuse(vw(), me, o.from)))); box.appendChild(r);
    }
    panel.appendChild(box);
    panel.appendChild(row([el('span', 'mut', 'Unanswered offers count as "disagree".'), el('span', 'grow'), btn('✓ Done', 'go', () => simDone())]));
  }
  function revealPanel(st, hint, panel, tag, my) {
    const me = S.viewer, w = st.sim.wait;
    if (S.bv && R.busy()) { battlePanel(st, false); const h = $('#hint'); if (S.bv.rule && RULE_TEXT[S.bv.rule]) h.innerHTML += ` <span class="ruleTag">${esc(RULE_TEXT[S.bv.rule](S.bv)[0])}</span>`; return; }
    if (w && my && w.who.includes(me) && !(st.sim.priv[me] || {}).choice) {
      if (R.busy()) { hint.innerHTML = tag + 'Watch…'; return; }
      return choicePanel(st, hint, panel, tag, w);
    }
    if (w) { hint.innerHTML = tag + `Waiting for <b>${simNames(LR.simDeciders(st))}</b> to choose…`; panel.appendChild(simStatus(st)); return; }
    hint.innerHTML = tag + `✓ <b>All orders in → resolving.</b> Every march moves at once, then the battles are fought one by one${st.sim.token != null ? `, starting nearest ${esc(st.players[st.sim.token].name)} 🦅` : ''}.`;
  }
  function choicePanel(st, hint, panel, tag, w) {
    const me = S.viewer, choose = c => { S.pickTo = null; commit(me, Object.assign({ t: 'choose' }, c)); };
    const acts = [];
    if (w.kind === 'pass') {
      const g = st.sim.groups[w.g];
      hint.innerHTML = tag + `🏹 <b>Ambush on the road!</b> ${esc(st.players[w.by].name)} struck your legion in ${esc(Tell.short(w.at))}. Stay and fight there (nobody rolls first), or pass through to ${esc(Tell.short(g.to))}?`;
      acts.push(btn(`⚔ Stay and fight in ${esc(Tell.short(w.at))}`, 'war', () => choose({ pass: false })), btn(`➜ Pass through to ${esc(Tell.short(g.to))}`, 'go', () => choose({ pass: true })));
      R.focusProv(w.at);
    } else if (w.kind === 'swap') {
      const t = w.task, o = t.A.pid === me ? t.B : t.A, opts = w.opts[me] || [];
      hint.innerHTML = tag + `⚔️ <b>Swap!</b> You met ${esc(st.players[o.pid].name)} on the road. Both choose in secret: fight on, or retreat. If both retreat, you switch places.${opts.length ? '' : ' <b>Nowhere to run: fight to the end!</b>'}`;
      acts.push(btn('⚔ Fight on', 'war', () => choose({ fight: true })));
      for (const q of opts) acts.push(btn(`↩ Retreat to ${esc(Tell.short(q))}`, '', () => choose({ fight: false, to: q })));
      if (opts.length) S.pickTo = { marks: opts, base: { fight: false } };
      R.focusProv(o.from);
    } else if (w.kind === 'swapgo') {
      hint.innerHTML = tag + `🏃 <b>${esc(st.players[w.R.pid].name)} ran</b>${w.rTo != null ? ` to ${esc(Tell.short(w.rTo))}` : ''}. Where does your army go?`;
      acts.push(btn(`➜ March on to ${esc(Tell.short(w.F.to))}`, 'go', () => choose({ to: w.F.to })), btn(`↩ Back to ${esc(Tell.short(w.F.from))}`, '', () => choose({ to: w.F.from })));
    } else if (w.kind === 'siege') {
      const spots = LR.retreatSpots(st, me, w.at);
      const wl = Help.wallLine(st, w.at), blind = LR.wallsUp(st, w.at) && !LR.simCats(st, w.at, me, w.old); // deeper sieges: only catapults break walls
      hint.innerHTML = tag + `🏰 <b>Siege of ${esc(Tell.short(w.at))}.</b> ${LR.wallsUp(st, w.at) ? `${esc(wl)} ` : ''}Storm it: fight to the end, and they fire first. Dig in: one exchange a round. Leave: they get one last shot.${blind ? ' <b>No catapults: you can\'t storm while a wall stands.</b>' : ''}${spots.length ? '' : ' <b>Nowhere to run.</b>'}`;
      const sb = btn('⚔ Storm it', 'war' + (blind ? ' off' : ''), () => { if (blind) { Snd.bad(); return toast('No catapults: you can\'t storm while a wall stands. Dig in to starve the city, or leave.'); } choose({ siege: 'storm' }); }); if (blind) sb.setAttribute('aria-disabled', 'true');
      acts.push(sb, btn('⛏️ Dig in', 'go', () => choose({ siege: 'dig' })));
      for (const q of spots.slice(0, 3)) acts.push(btn(`↩ Leave to ${esc(Tell.short(q))}`, '', () => choose({ siege: 'leave', to: q })));
      if (spots.length) S.pickTo = { marks: spots, base: { siege: 'leave' } };
      R.focusProv(w.at);
    }
    if (w.kind === 'promote') { // vetSecret (Dec 6, 2026): at your 5th victory, in secret, right after the battles
      const op = LR.promoOptions(st, me);
      hint.innerHTML = tag + `⭐ <b>Your ${LR.VET_WINS}th victory!</b> Promote one infantry from an army that won this round to a named general there, free, or decline. The count starts again either way. In secret; when time runs out he is promoted in ${op.length ? esc(P[op[op.length - 1]].name) : 'the army of your last win'}.`;
      op.forEach((p, i) => { const pb = btn(`⭐ Promote in ${esc(Tell.short(p))}`, 'go', () => choose({ promote: true, to: p })); if (i === op.length - 1) pb.id = 'promoteBtn'; acts.push(pb); });
      const d = btn('Decline', '', () => choose({ promote: false })); d.id = 'declineBtn'; acts.push(d);
      if (op.length) R.focusProv(op[op.length - 1]);
    }
    if (w.kind === 'captive') {
      const n = LR.captivesOf(st, me).reduce((a, c) => a + c.ids.length, 0), cost = LR.recruitCost(st);
      hint.innerHTML = tag + `⛓️ <b>You caught ${n} worker${n > 1 ? 's' : ''}</b> in ${LR.captivesOf(st, me).map(c => esc(P[c.at].name)).join(' and ')}. Recruit them (${cost} talents each, you have ${st.players[me].gold}) or kill them for free? Everyone chooses in secret.`;
      acts.push(btn(`🤝 Recruit (${cost * n} T)`, 'go', () => choose({ recruit: true })), btn('✕ Kill them (free)', 'war', () => choose({ recruit: false })));
    }
    const ask = w.kind === 'promote' ? { kind: w.kind, at: LR.promoOptions(st, me).slice(-1)[0] } : w.kind === 'captive' ? { kind: w.kind, cost: LR.captivesOf(st, me).reduce((a, c) => a + c.ids.length, 0) * LR.recruitCost(st) } : { kind: w.kind, at: w.at, to: w.kind === 'pass' ? st.sim.groups[w.g].to : w.kind === 'swapgo' ? w.F.to : null };
    if (w.kind !== 'promote' || ask.at != null) panel.insertAdjacentHTML('beforeend', tellRow('This choice', Tell.sim(vw(), me, ask)));
    const r = row(acts); r.classList.add('choiceRow'); panel.appendChild(r);
    panel.appendChild(simStatus(st));
  }
  // banners for the special rules (and the phases)
  const RULE_TEXT = {
    holdFirm: f => ['Holding firm', `${simNames(f.first || [])} roll${(f.first || []).length > 1 ? '' : 's'} first`],
    reinforce: f => ['Holding firm', `Only the troops already there roll first (${simNames(f.first || [])})`],
    clash: () => ['Clash!', 'Everyone rolls at the same time'],
    meet: () => ['Clash in open land', 'Everyone rolls at the same time'],
    melee: () => ['A battle of many', 'Every army aims at the owner first'],
    nofirst: () => ['No first roll', 'The marchers moved: everyone rolls at once'],
    siege: f => ['Siege! Defenders fire first', S.game && LR.wallsUp(S.game, f.at) ? 'Then the catapults at the walls' : 'Then the attackers'], // deeper sieges
    digIn: f => ['The siege goes on', S.game && LR.wallsUp(S.game, f.at) ? 'Defenders fire first; then the catapults at the walls' : 'Defenders fire first; new arrivals don\'t attack yet'],
    parting: f => ['Parting shot!', `${simNames([f.by])} strikes as ${simNames([f.pid])} leaves`],
    runaway: f => ['Run-away attack!', `${simNames([f.by])} strikes as ${simNames([f.pid])} runs`],
    breakout: () => ['Break-out! Parting shot', 'The besiegers fire as the defenders burst out'],
    leaveSiege: () => ['Leaving the siege', 'The defenders get a parting shot'],
    breakout: () => ['Break-out!', 'The besiegers fire as the defenders go'],
    reliefAttack: () => ['🛡️ Relief attack: the besiegers fire first', 'The city is sealed: only the relief column fights'],
    passThrough: f => ['Ambush on the road!', `${simNames([f.by])} strikes in ${P[f.at].name}`],
    swap: f => ['Swap: fight one round', `${simNames([f.a.pid])} and ${simNames([f.b.pid])} meet on the road`],
    digged: f => ['⛏️ The city is sealed', `${P[f.at].name}: no troops can join the defenders`],
    nowhere: f => ['Nowhere to run: fight to the end!', simNames([f.pid])]
  };
  const PHASE_BANNER = { sbuy: ['🛒 Buy, in secret', 'Everyone buys at once. Nothing shows until all are done.'], sorders: ['📜 Orders, in secret', 'Tap a camp, then where it marches.'], sdiplo: ['🕊️ Diplomacy first', 'Write offers in secret; they arrive together, before anyone buys.'], sanswer: ['🕊️ Answers', 'Agree or disagree, in secret.'], buyReveal: ['Purchases revealed', 'Everything bought is placed, in token order.'], captives: ['⛓️ Workers caught', 'Each captor chooses in secret: recruit or kill.'] };
  // ---------- simultaneous orders: what the others did, in words (Andy, Dec 12, 2026) ----------
  // Every effect is read as it plays; what another Caesar did becomes one short line ("Caesar Varus marches on Raetia").
  // When the beats are over the dock shows them one at a time (Next ▸, ✕ skips the rest). Nothing here changes the game.
  function simNews(f) {
    const st = S.game; if (!st || !st.opts.simul) return;
    const N = S.news || (S.news = { items: [], i: 0 }), nm = q => st.players[q] ? st.players[q].name : '', other = q => q != null && st.players[q] && !mine(q);
    if (f.kind === 'phase' && f.step === 'buyReveal') { S.news = { items: [], i: 0 }; return; }
    if (['orders', 'smove', 'battle', 'swap', 'parting', 'ambush', 'won', 'conquer'].includes(f.kind)) S.camAway = true; // the camera follows these
    if (f.kind === 'buy' && other(f.pid)) { let it = N.items.find(x => x.buy === f.pid); if (!it) N.items.push(it = { buy: f.pid, list: [], pid: f.pid }); for (let q = 0; q < (f.n || 1); q++) it.list.push({ item: f.item, at: f.at }); return; }
    if (f.kind === 'merc' && other(f.pid)) return N.items.push({ pid: f.pid, text: `${nm(f.pid)} ${f.guerrilla ? 'raises guerrillas in' : 'hires mercenaries in'} ${P[f.at].name}` });
    if (f.kind === 'orders') { for (const o of f.list) if (other(o.pid)) N.items.push({ pid: o.pid, text: o.leader == null ? `${nm(o.pid)}'s galley sails to ${SEA[o.to].name}` : `${nm(o.pid)} ${o.attack ? 'marches on' : 'moves to'} ${P[o.to].name}` }); return; }
    if (f.kind === 'won') return N.items.push({ pid: f.winner, text: `${nm(f.winner)} wins the battle ${f.sea ? 'at sea in ' + SEA[f.at].name : 'for ' + P[f.at].name}` });
    if (f.kind === 'conquer' && other(f.pid)) return N.items.push({ pid: f.pid, text: `${nm(f.pid)} takes ${P[f.at].name}${f.was >= 0 && st.players[f.was] ? ' from ' + nm(f.was) : ''}` });
    if (f.kind === 'eliminated') return N.items.push({ pid: f.by, text: `Caesar ${nm(f.pid)} is captured` });
  }
  const newsText = (st, it) => it.text || `${st.players[it.buy].name} bought ${boughtText(it.list)}`;
  function newsRow(st, panel) {
    const N = S.news; if (!N || N.i >= N.items.length || R.busy() || S.sel != null || S.hand != null || S.buy || S.galley != null) return; // not while you are giving an order
    const it = N.items[N.i], r = el('div', 'newsRow'), c = it.pid != null && st.players[it.pid] ? COLOR(st.players[it.pid].color) : 'var(--gold)';
    r.style.setProperty('--c', c);
    r.appendChild(el('span', 'newsTxt', `<small>📜 What the others did · ${N.i + 1} of ${N.items.length}</small>${esc(newsText(st, it))}`));
    const nx = btn(N.i + 1 < N.items.length ? 'Next ▸' : 'OK', 'small', () => { N.i++; renderHUD(); }); nx.id = 'newsNext';
    const sk = btn('✕', 'small', () => { N.i = N.items.length; renderHUD(); }); sk.id = 'newsSkip'; sk.setAttribute('aria-label', 'Skip the rest'); sk.title = 'Skip the rest';
    r.appendChild(nx); if (N.i + 1 < N.items.length) r.appendChild(sk);
    panel.insertBefore(r, panel.firstChild);
  }
  // after the marches and battles the camera comes back to your empire (unless you are moving the map yourself)
  function simHomeAfter() {
    const st = S.game; if (!st || !st.opts.simul || !S.camAway || R.busy() || st.phase !== 'play') return;
    if (!LR.SIM_SECRET.includes(st.step)) return; // still resolving (a choice to make, the next beat)
    S.camAway = false; const me = S.viewer; if (me != null && !st.players[me].out && R.goHome) R.goHome(st.players[me].home);
  }
  function simBanner(f) {
    const st = S.game; if (!st) return;
    const col = pid => (pid != null && st.players[pid] ? COLOR(st.players[pid].color) : null);
    if (f.kind === 'phase') { const b = PHASE_BANNER[f.step]; if (b) banner(b[0], b[1]); return; }
    if (f.kind === 'orders') { banner('📜 Orders revealed', `${f.list.length} march${f.list.length === 1 ? '' : 'es'}: they all move together`); return; }
    if (f.kind === 'token') { banner('🦅 First-player token', `${st.players[f.pid].name} goes first this round`, col(f.pid)); return; }
    if (f.kind === 'timeout') { banner('⏳ Time is up', `${st.players[f.pid].name}: what they had is sent`, col(f.pid)); return; }
    if (f.kind === 'promote') { banner('⭐ Veterans: a new general', `${st.players[f.pid].name}: ${f.wins || LR.VET_WINS} victories; promoted in ${P[f.at].name}`, col(f.pid)); return; }
    if (f.kind === 'promoDecline') { banner('⭐ Promotion declined', `${st.players[f.pid].name}: the count starts again`, col(f.pid)); return; }
    if (f.kind === 'batter') { if (f.broke) banner(f.walls.length ? '🪨 A wall falls!' : '🪨 The walls are down!', `${P[f.at].name}: ${f.walls.length ? `${f.walls.length} left` : 'now the defenders can be stormed'}`, col(f.by)); return; }
    if (f.kind === 'bids' && f.winner != null) { banner('🔨 Sealed bids', `${st.players[f.winner].name} wins the ${f.name}${f.bids.length > 1 ? ` (${f.bids.length} bids)` : ''}`, col(f.winner)); return; }
    if (f.kind === 'dig') { const t = RULE_TEXT.digged(f); banner(t[0], t[1], col(f.by[0])); return; }
    if (f.kind === 'nowhere') { const t = RULE_TEXT.nowhere(f); banner(t[0], t[1], '#b8262e'); return; }
    if (f.kind === 'swap' && f.round !== 1) return;
    const r = f.rule && RULE_TEXT[f.rule]; if (!r) return;
    const t = r(f); const ra = f.kind === 'battle' && (st.fxq || []).find(x => x.kind === 'rations' && x.at === f.at && x.seq < f.seq && f.seq - x.seq <= 3); // rations (Dec 7, 2026): kept in the title
    banner((ra ? '🍞 Short rations · ' : '') + t[0], ra ? `${P[f.at].name}, siege turn ${ra.turn}: ${ra.dice} ${ra.dice > 1 ? 'dice' : 'die'} (${ra.rolls.join(', ')})${LR.count(ra.lost) ? `, ${LR.desc(ra.lost)} lost` : ', nobody lost'}. ${t[1]}` : t[1], f.rule === 'holdFirm' || f.rule === 'reinforce' ? col((f.first || [])[0]) : col(f.by != null ? f.by : f.att));
  }
  // a tap in simultaneous mode: your own secret orders and purchases, or a mid-reveal choice
  function simTap(h) {
    if (cardSticky) hideCard();
    const st = S.game; if (!st || !h) return; const me = S.viewer;
    if (st.step === 'sreveal' && S.pickTo && h.kind === 'prov' && S.pickTo.marks.includes(h.id) && simCan()) { const pk = S.pickTo; S.pickTo = null; return commit(me, Object.assign({ t: 'choose' }, pk.base, { to: h.id })); }
    if (h.kind === 'hand' && me != null && mine(me)) return workersSheet(h.id); // your workers' chip: their orders (Dec 12)
    if (!simCan() || me == null || st.sim.done[me] || !['sbuy', 'sorders'].includes(st.step)) return describe(h);
    if (h.kind === 'sign' && h.pid === me) return musterSheet(h.id);
    if (h.kind === 'sign') h = Object.assign({}, h, { kind: 'prov' });
    const s = sp(), tryA = a => { const e = LR.check(st, me, a); if (!e) { S.buy = null; S.roadFrom = null; return commit(me, a); } Snd.bad(); return toast(e); };
    if (st.step === 'sbuy') {
      if (S.buy && (S.buy === 'city' || S.buy === 'fort' || S.buy === 'fortS' || S.buy === 'fortR' || S.buy === 'mine') && h.kind === 'prov') return tryA(withRes(s, me, { t: 'buy', item: S.buy, at: h.id }));
      if (S.buy === 'galley' && h.kind === 'sea') return tryA(withRes(s, me, { t: 'buy', item: 'galley', at: h.id }));
      if (S.buy === 'road' && h.kind === 'prov') { if (S.roadFrom == null) { if (s.own[h.id] === me && s.city[h.id]) { S.roadFrom = h.id; return refresh(); } return toast('Start the road at one of your cities.'); } return tryA({ t: 'road', a: S.roadFrom, b: h.id }); }
      if (h.kind === 'prov' && h.pid === me) return musterSheet(h.id);
      if (h.kind === 'prov' && myHandsAt(s, h.id).length) return workersSheet(h.id);
      return describe(h);
    }
    if (h.kind === 'prov' && S.hand != null && LR.resOn(st)) { const a = { t: 'order', hand: S.hand, to: h.id }; if (h.id === (s.res.hands[S.hand] || {}).loc) { S.hand = null; return refresh(); } S.hand = null; return tryA(a); }
    if (h.kind === 'prov') {
      if (S.sel != null && S.leader != null && h.id !== S.sel && simOrderTo(s, h.id)) return;
      if (h.pid === me && h.id !== S.sel && selectProvince(s, h.id)) return; // a tap on your army: Move ready (Dec 12)
      if (h.pid === me && h.id !== S.sel) return musterSheet(h.id);
      if (h.id === S.sel) { clearSel(); return refresh(); }
      if (selectProvince(s, h.id)) return;
      if (myHandsAt(s, h.id).length) { clearSel(); return workersSheet(h.id); }
      clearSel(); refresh(); return describe(h);
    }
    if (h.kind === 'sea') {
      if (S.galley != null && LR.sailReach(s, S.galley).has(h.id)) { const a = { t: 'order', galley: S.galley, to: h.id }; clearSel(); return tryA(a); }
      const g = s.galleys.find(x => x.alive && x.pid === me && !x.moved && x.sea === h.id);
      if (g) { clearSel(); S.galley = g.id; Snd.click(); return refresh(); }
    }
    describe(h);
  }
  function simOrderTo(s, q) {
    const me = S.viewer, r = LR.reach(s, S.leader, S.take).get(q); if (!r) return false;
    const act = { t: 'order', leader: S.leader, i: S.take.i, c: S.take.c, k: S.take.k, to: q }, e = LR.check(S.game, me, act);
    if (e) { toast(e); Snd.bad(); return true; }
    clearSel(); Snd.click(); commit(me, act); return true;
  }
  // your workers on the map: a chip per place (with "idle" when one has nothing to do), and the dashed walk to where each
  // one you sent is headed (Dec 12)
  function handUi(s, ui) {
    if (!LR.resOn(s) || S.viewer == null || !mine(S.viewer) || s.phase !== 'play') return;
    const me = S.viewer, idle = new Set(idleHands(s, me).map(x => x.loc)), by = {};
    for (const x of s.res.hands) if (x.alive && x.capt == null && x.pid === me) by[x.loc] = (by[x.loc] || 0) + 1;
    ui.hands = Object.keys(by).map(p => ({ p: +p, n: by[p], idle: idle.has(+p), pid: me }));
    if (S.wGoal) for (const hid of Object.keys(S.wGoal)) {
      const x = s.res.hands[hid]; if (!x || !x.alive || x.capt != null || x.loc === S.wGoal[hid]) { delete S.wGoal[hid]; continue; }
      const path = handPaths(s, x).get(S.wGoal[hid]); if (!path || !path.length) continue;
      (ui.plans = ui.plans || []).push({ pid: me, kind: 'move', from: x.loc, to: S.wGoal[hid], path: path.map(p => ({ p })), n: '👷' });
    }
  }
  function simUi(st) {
    const ui = { hover: S.hover }; if (S.intentShow && S.intentShow.length) ui.intents = S.intentShow;
    if (st.sim && (st.sim.sieges || []).length) ui.sieges = st.sim.sieges.map(x => x.at);
    const me = S.viewer; if (me == null || !mine(me) || st.phase !== 'play') return ui;
    const my = st.sim.priv[me] || {};
    if (st.step === 'sorders' && my.orders) { const pl = my.orders.map((o, i) => ({ o, i })).filter(({ o }) => o.leader != null || (o.hand != null && o.from != null)).map(({ o, i }) => ({ pid: me, kind: 'move', from: o.from, to: o.to, path: o.path, n: o.hand != null ? '👷' : i + 1, attack: o.leader != null && (LR.enemyHere(st, o.to, me) || (st.own[o.to] !== me && st.own[o.to] !== -1)) })); if (pl.length) ui.plans = pl; }
    handUi(simCan() && !st.sim.done[me] && LR.SIM_SECRET.includes(st.step) ? sp() : st, ui);
    if (S.pickTo && st.step === 'sreveal') ui.marks = S.pickTo.marks;
    if (!simCan() || st.sim.done[me]) return ui;
    const s = sp();
    if (st.step === 'sorders' && S.hand != null && LR.resOn(st) && s.res.hands[S.hand]) { ui.sel = s.res.hands[S.hand].loc; ui.marks = [...LR.haulReach(s, S.hand).keys()]; return ui; }
    if (st.step === 'sbuy' && S.buy === 'mine') ui.marks = P.filter(p => LR.isLegal(s, me, { t: 'buy', item: 'mine', at: p.id })).map(p => p.id);
    if (st.step === 'sorders') {
      if (S.sel != null && S.leader != null) { ui.sel = S.sel; ui.dests = [...LR.reach(s, S.leader, S.take).entries()].map(([to, r]) => ({ to, mode: r.mode, attack: LR.enemyHere(s, to, me) || (s.own[to] !== me && s.own[to] !== -1), breach: LR.breachOf(s, me, { t: 'move', to }) != null })); }
      else if (S.galley != null) ui.seaMarks = [...LR.sailReach(s, S.galley).keys()];
    }
    if (st.step === 'sbuy') {
      if (S.buy === 'city' || S.buy === 'fort' || S.buy === 'fortS' || S.buy === 'fortR') ui.marks = P.filter(p => LR.isLegal(s, me, { t: 'buy', item: S.buy, at: p.id })).map(p => p.id);
      if (S.buy === 'road') { ui.marks = S.roadFrom == null ? P.filter(p => s.own[p.id] === me && s.city[p.id] && p.adj.some(q => LR.isLegal(s, me, { t: 'road', a: p.id, b: q }))).map(p => p.id) : P[S.roadFrom].adj.filter(q => LR.isLegal(s, me, { t: 'road', a: S.roadFrom, b: q })); if (S.roadFrom != null) ui.sel = S.roadFrom; }
      if (S.buy === 'galley') ui.seaMarks = galleySeas(s, me).filter(z => LR.isLegal(s, me, { t: 'buy', item: 'galley', at: z }));
    }
    return ui;
  }
  // ---------- the Olympics (DESIGN.md "The Olympics"): entry, the events (olympics.js), the reveal, the medal table, the prizes ----------
  const OLY_TROOP = { i: 'infantry', c: 'cavalry', k: 'catapults', g: 'generals' }, OLY_ICON = { i: '🎯', c: '🐎', k: '🪨', g: '🏹' }, MEDAL = ['🥇', '🥈', '🥉'], OLY_SHOT = { i: 'throw', c: 'race', k: 'shot', g: 'round of 3 arrows' };
  const olyMe = st => { const me = S.viewer; return me != null && mine(me) && st.players[me] && !st.players[me].out ? me : null; };
  const olyEvName = ev => LR.OLY_EV[ev].name;
  const olyFmt = (ev, x) => ev === 'g' ? x.toFixed(2) + ' pts' : ev === 'k' ? x.toFixed(2) + ' m off' : x.toFixed(2) + (ev === 'c' ? ' s' : ' m'); // olyPrecision: to the hundredth
  const olyWaitNames = st => LR.olyDeciders(st).map(q => esc(st.players[q].name)).join(', ');
  function olyPanel(st, hint, panel) {
    const O = st.oly, me = olyMe(st), d = LR.olyDeciders(st);
    const what = { olyEnter: 'Everyone chooses, in secret, who to send to the Games', olyScore: 'The athletes compete', olyReveal: 'The scores are in', olyMedals: 'The medal table', olyPick: 'The winners pick their prizes' }[st.step] || '';
    hint.innerHTML = `🏟️ <b>The Olympic Games of year ${O.year}.</b> ${what}.${d.length && !(me != null && d.includes(me)) ? ` Waiting for <b>${olyWaitNames(st)}</b>…` : ''}`;
    const b = el('button', 'btn go', me != null && d.includes(me) ? '🏟️ Go to the Games' : '🏟️ The Games');
    b.id = 'olyOpenBtn'; b.onclick = () => { S.olyKey = null; olyOpen(true); };
    panel.appendChild(row([b]));
  }
  // called from refresh(): open the sheet the moment calls for, once per moment (one device: after the cover screen)
  function olyAuto() {
    const st = S.game;
    if (!st || !st.oly || st.phase !== 'play') { if (S.olyKey) { S.olyKey = null; if (window.LROly) LROly.close(); olyClose(); } if (st && st.olyLast && st.olyLast.round === st.round && S.olyDoneShown !== st.gid + ':' + st.round && st.phase === 'play') { S.olyDoneShown = st.gid + ':' + st.round; olyResultsSheet(); } return; }
    if (S.coverOn || (R && R.busy && R.busy())) return;
    const me = olyMe(st), O = st.oly, key = st.gid + ':' + st.round + ':' + st.step + ':' + me + ':' + O.pi + ':' + (me != null && O.done[me] ? 1 : 0);
    if (S.olyKey === key) return;
    const first = !S.olyKey || S.olyKey.split(':')[1] !== String(st.round);
    S.olyKey = key;
    if (first) { Snd.fanfare(); toast(`🏟️ The Olympic Games of year ${O.year}!`); }
    olyOpen(false);
  }
  function olyClose() { if (S.olyOv) { closeOverlay(S.olyOv); S.olyOv = null; } }
  function olySheet(html) { olyClose(); hideCard(); const o = overlay(`<div class="sheet olySheet"><canvas class="olyBanner" aria-hidden="true"></canvas>${html}</div>`, true); o.classList.add('oly'); S.olyOv = o; const c = o.querySelector('.olyBanner'); if (window.LROly && c) requestAnimationFrame(() => LROly.banner(c, `The Games of year ${S.game.oly ? S.game.oly.year : ''}`)); const x = o.querySelector('[data-olyhide]'); if (x) x.onclick = () => olyClose(); return o; }
  function olyOpen(user) {
    const st = S.game; if (!st || !st.oly) return;
    const me = olyMe(st);
    if (st.step === 'olyEnter') return me != null && !st.oly.done[me] ? olyEnterSheet(st, me) : olyWaitSheet(st, 'Everyone else is still choosing whom to send.');
    if (st.step === 'olyScore') { if (me != null && !st.oly.done[me]) return olyPlaySheet(st, me); return olyWaitSheet(st, 'The athletes are competing. Every score is shown at once when all are done.'); }
    if (st.step === 'olyReveal') return olyRevealSheet(st, me);
    if (st.step === 'olyMedals') return olyMedalsSheet(st, me);
    if (st.step === 'olyPick') return olyPickSheet(st, me);
    if (user) olyClose();
  }
  function olyWaitSheet(st, text) {
    const d = LR.olyDeciders(st);
    olySheet(`<h2>🏟️ The Olympic Games</h2><p>${text}</p>${d.length ? `<p class="mut">Waiting for <b>${olyWaitNames(st)}</b>…</p>` : ''}<div class="ends"><button class="btn" data-olyhide>Look at the map</button></div>`);
  }
  // olyEnter: what to send, from anywhere on the map (a line per province with troops), and which generals
  function olyEnterSheet(st, me) {
    const key = st.gid + ':' + st.round + ':' + me;
    if (!S.olyPick || S.olyPick.key !== key) S.olyPick = { key, from: {}, gens: [] };
    const pk = S.olyPick, provs = P.filter(p => LR.count(LR.units(st, p.id, me)) > 0).map(p => p.id).sort((a, b) => (b === st.players[me].home) - (a === st.players[me].home) || LR.count(LR.units(st, b, me)) - LR.count(LR.units(st, a, me)));
    const gens = st.leaders.filter(l => l.alive && l.pid === me && l.kind === 'general');
    const tot = { i: 0, c: 0, k: 0, g: pk.gens.length }; for (const p in pk.from) for (const t of ['i', 'c', 'k']) tot[t] += pk.from[p][t] || 0;
    // one throw per event (Andy, Dec 7, 2026): extra units of a type add +10% each to it, at most +30% (olyExtra)
    const X = n => Math.round(LR.olyExtra(n) * 100);
    // olyBack (Andy, Dec 7, later): everyone sent is gone for good, generals too; a general lifts his province's events by
    // his level (olyLevel); the troops he leaves behind join another general there or go back to the nearest city (olyLeft)
    const withGen = p => pk.gens.map(id => st.leaders[id]).filter(l => l && l.loc === p);
    const tag = p => { const f = pk.from[p] || {}; if (!((f.i | 0) + (f.c | 0) + (f.k | 0))) return ''; const g = withGen(p); return `<small class="olyLost">⚠️ won't come back</small>${g.length ? `<small class="olyBack">🎖️ with General ${g.map(l => esc(LR.genName(st, l))).join(' and ')}</small>` : ''}`; };
    const fromP = Object.keys(pk.from).map(p => ({ at: +p, i: pk.from[p].i | 0, c: pk.from[p].c | 0, k: pk.from[p].k | 0 }));
    const ent = { from: fromP, gens: pk.gens.slice() }, fee1 = LR.olyFeeOne(st), evN = LR.olyEvents(ent).length, fee = evN * fee1, poor = fee > st.players[me].gold;
    // each general sent: what his level adds, and whether he comes home
    const genLines = pk.gens.map(id => { const l = st.leaders[id], lv = LR.lvOf(l), f = pk.from[l.loc] || {}, evs = ['i', 'c', 'k'].filter(t => f[t] > 0).map(olyEvName).concat(['Archery']), withT = ['i', 'c', 'k'].some(t => f[t] > 0);
      void withT; return `General ${esc(LR.genName(st, l))}, level ${lv}${lv > 1 ? `: +${(lv - 1) * 5}% to ${evs.map(x => x.toLowerCase()).join(', ')}` : ''} <b class="olyLost">(gone for good)</b>`; }).join('<br>');
    const line = p => { const u = LR.units(st, p, me), f = pk.from[p] || {}; return `<div class="olyRow"><b>${esc(P[p].name)}${p === st.players[me].home ? ' 🏠' : ''}</b>${tag(p)}<div class="olySteps">${['i', 'c', 'k'].filter(t => u[t] > 0).map(t => `<span class="olyStep"><button class="btn small" data-p="${p}" data-t="${t}" data-d="-1" aria-label="One fewer ${OLY_TROOP[t]}" ${(f[t] | 0) ? '' : 'disabled'}>−</button><span><small>${OLY_TROOP[t]}</small> <b>${f[t] | 0}</b>/${u[t]}</span><button class="btn small" data-p="${p}" data-t="${t}" data-d="1" aria-label="One more ${OLY_TROOP[t]}" ${(f[t] | 0) < u[t] ? '' : 'disabled'}>+</button></span>`).join('')}</div></div>`; };
    const sum = ['i', 'c', 'k', 'g'].filter(t => tot[t]).map(t => `${OLY_ICON[t]} ${olyEvName(t)}: ${tot[t]} ${t === 'g' ? (tot[t] > 1 ? 'generals' : 'general') : t === 'k' ? (tot[t] > 1 ? 'catapults' : 'catapult') : OLY_TROOP[t]}: <b>one ${OLY_SHOT[t]}${X(tot[t]) ? `, +${X(tot[t])}%` : ''}</b>`).join('<br>');
    const inf = st.opts.noInflation ? 1 : st.inflation;
    const o = olySheet(`<h2>🏟️ Send athletes to the Games</h2>
      <p>Each kind of troop enters its own event: ${['i', 'c', 'k', 'g'].map(t => `${OLY_ICON[t]} ${OLY_TROOP[t]} the <b>${olyEvName(t).toLowerCase()}</b>`).join(', ')}. Each event is <b>one throw</b> (after a free practice). Each extra one of the same kind adds <b>+10%</b> to it, at most +30%: "3 catapults: one shot, +20%". Everyone enters in secret.</p>
      <p class="olyWarn">⚠️ <b>Everyone sent is gone for good, generals too.</b> Troops a general leaves behind join another general here, or go back to the nearest city. A general's level adds 5% a level to the scores of his province's events and his archery (a hero 20%).</p>
      <p class="olyFee">🪙 Entry fee: <b>${fee1} talents an event</b>, paid when the entries are revealed. You can't enter an event you can't pay for.</p>
      <p class="mut">Medals: 🥇 ${LR.OLY_GOLD[0] * inf} talents and 2 more of that troop, 🥈 ${LR.OLY_GOLD[1] * inf} and 1, 🥉 ${LR.OLY_GOLD[2] * inf} talents. The top 3 Caesars overall (🥇 3 points, 🥈 2, 🥉 1) pick prize bundles: a hero, a general, a city, troops, talents${LR.resOn(st) ? ', workers' : ''}.</p>
      <h3>Troops</h3>${provs.length ? provs.map(line).join('') : '<p class="mut">You have no troops on the map.</p>'}
      <h3>Generals (archery)</h3>${gens.length ? `<div class="olyGens">${gens.map(l => `<button class="btn small" data-g="${l.id}" aria-pressed="${pk.gens.includes(l.id)}">${LR.isHero(l) ? '🦸 ' : ''}${esc(LR.genName(st, l))} <small>${LR.stars(LR.lvOf(l))} · ${esc(P[l.loc].name)}</small></button>`).join('')}</div>` : '<p class="mut">No generals free.</p>'}
      <p class="olySum">${sum || 'Nobody chosen yet.'}${genLines ? '<br>' + genLines : ''}${evN ? `<br>🪙 Fees: ${evN} event${evN > 1 ? 's' : ''} × ${fee1} = <b>${fee} talents</b> (you have ${st.players[me].gold})${poor ? ' <b class="olyLost">not enough</b>' : ''}` : ''}</p><div class="olyTell">${tellRow('Sending them', Tell.games(st === S.game ? vw() : st, me, ent), 3)}</div>
      <div class="ends"><button class="btn" data-olyhide>Look at the map</button><button class="btn" id="olySkip">Skip the Games</button><button class="btn go" id="olySend" ${sum && !poor ? '' : 'disabled'}>Send them</button></div>`);
    o.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = +b.dataset.p, t = b.dataset.t, f = pk.from[p] || (pk.from[p] = { i: 0, c: 0, k: 0 }); f[t] = Math.max(0, Math.min(LR.units(st, p, me)[t], (f[t] | 0) + +b.dataset.d)); Snd.click(); olyEnterSheet(S.game, me); });
    o.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const id = +b.dataset.g; pk.gens = pk.gens.includes(id) ? pk.gens.filter(x => x !== id) : pk.gens.concat([id]); Snd.click(); olyEnterSheet(S.game, me); });
    o.querySelector('#olySkip').onclick = () => confirmSheet('Skip the Games?', 'You send nobody this time. You can still watch the scores and the medals.', 'Skip them', () => commit(me, { t: 'olyEnter', skip: true }));
    o.querySelector('#olySend').onclick = () => {
      const from = Object.keys(pk.from).map(p => ({ at: +p, i: pk.from[p].i | 0, c: pk.from[p].c | 0, k: pk.from[p].k | 0 })).filter(f => f.i + f.c + f.k > 0);
      const gn = pk.gens.map(id => LR.genName(st, st.leaders[id]));
      const lost = from.reduce((u, f) => ({ i: u.i + f.i, c: u.c + f.c, k: u.k + f.k }), { i: 0, c: 0, k: 0 });
      const what = [tot.i && `${tot.i} infantry`, tot.c && `${tot.c} cavalry`, tot.k && `${tot.k} catapult${tot.k > 1 ? 's' : ''}`, gn.length && (gn.length > 1 ? 'Generals ' : 'General ') + gn.join(' and ')].filter(Boolean).join(', ');
      // the bigger confirm when a general goes: he never comes back
      const title = gn.length ? `Send them? ${gn.length > 1 ? 'Generals ' + gn.join(' and ') : 'General ' + gn[0]} won't come back` : LR.count(lost) ? `Send them? ${LR.desc(lost)} won't come back` : 'Send them to the Games?';
      confirmSheet(title, `You send ${what}, for ${fee} talents in entry fees. Everyone sent is gone for good, generals too, win or lose.${gn.length ? ' Troops a general leaves behind join another general here, or go back to the nearest city.' : ''}`, 'Send them', () => commit(me, { t: 'olyEnter', from, gens: pk.gens.slice() }));
    };
  }
  // olyScore: play your events on the colosseum screen; one throw per event, sent as one secret action
  function olyPlaySheet(st, me) {
    const en = st.oly.entries[me], n = LR.olyCount(en), evs = LR.OLY_EVENTS.filter(e => n[e]).map(e => ({ ev: e, tries: LR.olyTries(n[e]), n: n[e], plus: Math.round(LR.olyExtra(n[e]) * 100), lv: Math.round(LR.olyBonus(st, en, e) * 100) }));
    const o = olySheet(`<h2>🏟️ Your athletes are ready</h2><p>${evs.map(e => `${OLY_ICON[e.ev]} <b>${olyEvName(e.ev)}</b>: one ${OLY_SHOT[e.ev]}${e.plus + e.lv ? `, +${e.plus + e.lv}%` : ''}`).join('<br>')}</p><p class="mut">Each event: a short how-to, a free practice that doesn't count, then your one throw. About half a minute each. Nobody sees your scores until everyone has played.</p><div class="ends"><button class="btn" data-olyhide>Not yet</button><button class="btn go" id="olyPlay">Into the arena!</button></div>`);
    o.querySelector('#olyPlay').onclick = () => { olyClose(); S.olyPlaying = true; LROly.run({ events: evs, name: st.players[me].name, color: COLOR(st.players[me].color), onDone: s => { S.olyPlaying = false; commit(me, { t: 'olyScore', s }); } }); };
  }
  function olyAck(t) { const st = S.game; const list = S.mode === 'local' ? LR.olyDeciders(st).filter(q => !st.players[q].bot) : [olyMe(st)].filter(q => q != null); for (const q of list) if (S.game.oly && S.game.step === t) commit(q, { t }); }
  function olyRevealSheet(st, me) {
    const O = st.oly;
    const evs = LR.OLY_EVENTS.filter(e => O.res[e].length).map(e => `<h3>${OLY_ICON[e]} ${olyEvName(e)}</h3><table class="olyRes">${O.res[e].map((r, i) => { const p = st.players[r.pid]; return `<tr${r.pid === me ? ' class="me"' : ''}><td>${r.m != null ? MEDAL[r.m] : ''}</td><td style="color:${COLOR(p.color)};font-weight:800">${esc(p.name)}${r.shared ? ' <small class="olyShared">shared</small>' : ''}${r.bonus ? ` <small class="olyBonus" title="${[r.extra && `+${r.extra}% extra athletes`, r.lv && `+${r.lv}% a general's level`].filter(Boolean).join(', ') || "a general's level"}">🎖️ +${r.bonus}%</small>` : ''}</td><td><b>${olyFmt(e, r.best)}</b></td><td class="mut">${r.tries.length > 1 ? r.tries.map(x => olyFmt(e, x)).join(' · ') : ''}</td></tr>`; }).join('')}</table>${O.res[e].length === 1 ? '<p class="mut">One athlete alone: gold.</p>' : ''}${O.res[e].some(r => r.shared) ? '<p class="mut">A tie shares the medal, and its prize.</p>' : ''}`).join('');
    const seen = me != null && O.done[me];
    const o = olySheet(`<h2>🏟️ The scores</h2>${evs || '<p>No events were held.</p>'}<div class="ends">${seen ? `<span class="mut">Waiting for ${olyWaitNames(st)}…</span>` : '<button class="btn go" id="olyOk">The medals!</button>'}</div>`);
    if (!seen) o.querySelector('#olyOk').onclick = () => olyAck('olyReveal');
    if (!S.olyCheer) { S.olyCheer = st.gid + ':' + st.round; Snd.cheer(); }
  }
  const bundleIcon = k => ({ hero: '🦸', general: '🎖️', workers: '⛏️', gold: '🪙', city: '🏛️', troops: '⚔️' })[k] || '🎁';
  function olyMedalsSheet(st, me) {
    const O = st.oly, seen = me != null && O.done[me];
    const medalsOf = r => (r.list || []).length ? r.list.map(x => `<span class="olyM${x.shared ? ' sh' : ''}" title="${esc(olyEvName(x.ev))}${x.shared ? ' (shared)' : ''}">${MEDAL[x.m]}${OLY_ICON[x.ev]}${x.shared ? '<small>shared</small>' : ''}</span>`).join(' ') : `${'🥇'.repeat(r.m[0])}${'🥈'.repeat(r.m[1])}${'🥉'.repeat(r.m[2])}`;
    const placeOf = (r, i) => r.place != null ? (r.place <= 3 ? (r.tie ? '=' : '') + ordinal(r.place) : '') : i < 3 ? ordinal(i + 1) : '';
    const rows = O.table.map((r, i) => { const p = st.players[r.pid]; return `<tr${r.pid === me ? ' class="me"' : ''}><td>${placeOf(r, i)}</td><td style="color:${COLOR(p.color)};font-weight:800">${esc(p.name)}</td><td>${medalsOf(r)}</td><td><b>${r.pts}</b></td></tr>`; }).join('');
    const o = olySheet(`<h2>🏛️ The medal table</h2>${rows ? `<table class="olyRes"><tr><th></th><th></th><th>Medals</th><th>Points</th></tr>${rows}</table>` : '<p>No medals this time.</p>'}${O.bundles.length ? `<h3>The prizes</h3><p class="mut">${O.pickers.length > 3 ? 'A tie at 3rd: these ' + O.pickers.length : 'The top ' + O.pickers.length} pick in order${O.table.some(r => r.tie && r.place <= 3) ? ' (tied Caesars in turn order)' : ''}: ${O.pickers.map((q, i) => { const r = O.table.find(x => x.pid === q); return `${r && r.place != null ? (r.tie ? '=' : '') + ordinal(r.place) : ordinal(i + 1)} ${esc(st.players[q].name)}`; }).join(', ')}.</p><div class="olyBundles">${O.bundles.map(b => `<div class="olyB">${bundleIcon(b.kind)} ${esc(LR.olyBundleText(st, b, null))}</div>`).join('')}</div>` : ''}<div class="ends">${seen ? `<span class="mut">Waiting for ${olyWaitNames(st)}…</span>` : `<button class="btn go" id="olyOk">${O.bundles.length ? 'On to the prizes' : 'Back to the war'}</button>`}</div>`);
    if (!seen) o.querySelector('#olyOk').onclick = () => olyAck('olyMedals');
  }
  function olyPickSheet(st, me) {
    const O = st.oly, q = O.pickers[O.pi], my = me === q || (S.mode === 'local' && !st.players[q].bot && mine(q)), who = st.players[q];
    const btns = O.bundles.map((b, i) => { const why = b.taken != null ? `taken by ${esc(st.players[b.taken].name)}` : LR.olyBundleBlock(st, q, b); return `<button class="btn${my && !why ? ' go' : ''} olyB" data-b="${i}" ${my && !why ? '' : 'disabled'}>${bundleIcon(b.kind)} ${esc(LR.olyBundleText(st, b, q))}${why ? `<small>${esc(why)}</small>` : ''}</button>${my && !why ? tellRow('This prize', Tell.prize(vw(), q, i)) : ''}`; }).join('');
    const none = my && O.bundles.every(b => b.taken != null || LR.olyBundleBlock(st, q, b));
    const o = olySheet(`<h2>🏛️ ${my ? `${esc(who.name)}, pick your prize` : `${esc(who.name)} picks a prize`}</h2><p>${(() => { const r = O.table.find(x => x.pid === q); return r && r.place != null ? (r.tie ? 'Joint ' : '') + ordinal(r.place) : ordinal(O.pi + 1); })()} place at the Games${O.picks.length ? '. ' + O.picks.map(x => `${esc(st.players[x.pid].name)} took ${esc(x.text)}`).join('; ') : ''}. New units appear at the winner's home.</p><div class="olyBundles">${btns}</div>${none ? '<div class="ends"><button class="btn go" id="olyNone">Take 50 talents instead</button></div>' : ''}<div class="ends"><button class="btn" data-olyhide>Look at the map</button></div>`);
    if (my) o.querySelectorAll('[data-b]').forEach(b => b.onclick = () => commit(q, { t: 'olyPick', b: +b.dataset.b }));
    const nb = o.querySelector('#olyNone'); if (nb) nb.onclick = () => commit(q, { t: 'olyPick', b: -1 });
  }
  // olyResults: when the Games end, every screen (one device or online) shows the results: medals per event, the overall top
  // 3, the prizes taken and who came home
  function olyResultsSheet() {
    const st = S.game, L = st && st.olyLast; if (!L) return;
    const sm = L.summary || { ev: [], top: [], picks: [], home: [] };
    const o = overlay(`<div class="sheet olySheet olyResults"><h2>🏟️ Results of the Games of year ${L.year}</h2>${sm.ev.length ? `<h3>Medals</h3><p>${sm.ev.map(x => esc(x)).join('<br>')}</p>` : '<p>No athletes came.</p>'}${sm.top.length ? `<h3>Overall</h3><p>${sm.top.map(esc).join('<br>')}</p>` : ''}${sm.picks.length ? `<h3>Prizes taken</h3><p>${sm.picks.map(esc).join('<br>')}</p>` : ''}${sm.home.length ? `<h3>Home again</h3><p>${sm.home.map(esc).join('<br>')}</p>` : ''}<div class="ends"><button class="btn go" data-close>Back to the war</button></div></div>`);
    o.classList.add('oly');
  }
  // the last Games, from the menu: the scores, medals and picks (public)
  function olyLastSheet() {
    const st = S.game, L = st && st.olyLast; if (!L) return;
    const evs = LR.OLY_EVENTS.filter(e => L.res && L.res[e] && L.res[e].length).map(e => `<tr><td>${OLY_ICON[e]} ${olyEvName(e)}</td><td>${L.medals[e].map((x, i) => typeof x === 'number' ? { pid: x, m: i } : x).map(x => `${MEDAL[x.m]} ${esc(st.players[x.pid].name)}${x.shared ? ' <small class="olyShared">shared</small>' : ''}`).join(', ') || '<span class="mut">no medal</span>'}</td></tr>`).join('');
    overlay(`<div class="sheet olySheet"><h2>🏟️ The Games of year ${L.year}</h2>${evs ? `<table class="olyRes">${evs}</table>` : '<p>No athletes came.</p>'}${(L.picks || []).length ? `<h3>Prizes</h3><p>${L.picks.map(x => `${esc(st.players[x.pid].name)}: ${esc(x.text)}`).join('<br>')}</p>` : ''}${L.summary && L.summary.home.length ? `<h3>Home again</h3><p>${L.summary.home.map(esc).join('<br>')}</p>` : ''}<div class="ends"><button class="btn go" data-close>Close</button></div></div>`);
  }
  function olyCover(st) {
    const me = S.viewer; if (me == null || st.players[me].bot || S.coverOn || S.olyPlaying) return;
    if (!(st.step === 'olyEnter' || st.step === 'olyScore') || !LR.olyDeciders(st).includes(me)) return;
    const key = 'oly:' + st.gid + ':' + st.round + ':' + st.step + ':' + me;
    if (S.coverKey === key) return;
    S.coverOn = true; clearSel(); hideCard(); olyClose(); if (window.LROly) LROly.close();
    const p = st.players[me], o = overlay(`<div class="sheet coverSheet" style="text-align:center"><img src="${icon('standard', p.color, 120)}" alt="" style="width:84px;height:84px"><h2>Pass to ${esc(p.name)}</h2><p>🏟️ ${st.step === 'olyEnter' ? 'Choosing athletes for the Games' : 'Playing the events'}, in secret: only <b>${esc(p.name)}</b> should look now.</p><div class="ends" style="justify-content:center"><button class="btn go" id="coverGo">I'm ${esc(p.name)}: show me</button></div></div>`, true);
    o.classList.add('cover');
    o.querySelector('#coverGo').onclick = () => { closeOverlay(o); S.coverOn = false; S.coverKey = key; S.olyKey = null; refresh(); };
  }
  // one device, two or more people: a cover screen before each secret phase, so nobody sees another's orders
  function coverCheck() {
    { const st = S.game; if (st && st.oly && S.mode === 'local' && humans(st).length >= 2 && st.phase === 'play') return olyCover(st); } // the Olympics: a cover before each person's secret entry and events
    const st = S.game; if (!st || !st.opts.simul || S.mode !== 'local' || humans(st).length < 2 || st.phase !== 'play') { S.coverOn = false; return; }
    const me = S.viewer, d = LR.simDeciders(st); if (me == null || !d.includes(me) || st.players[me].bot || S.coverOn) return;
    const key = st.gid + ':' + st.round + ':' + st.step + ':' + (st.sim.wait ? st.sim.wait.kind + ':' + st.v : '') + ':' + me;
    if (S.coverKey === key) return;
    S.coverOn = true; clearSel(); hideCard(); closeOverlay();
    const p = st.players[me], o = overlay(`<div class="sheet coverSheet" style="text-align:center"><img src="${icon('standard', p.color, 120)}" alt="" style="width:84px;height:84px"><h2>Pass to ${esc(p.name)}</h2><p>${esc(Help.STEP_NAME[st.step] || 'A choice')}, in secret: only <b>${esc(p.name)}</b> should look now.</p><div class="ends" style="justify-content:center"><button class="btn go" id="coverGo">I'm ${esc(p.name)}: show me</button></div></div>`, true);
    o.classList.add('cover');
    o.querySelector('#coverGo').onclick = () => { closeOverlay(o); S.coverOn = false; S.coverKey = key; refresh(); };
  }
  // the timer on the last Caesar still deciding (only with two or more people; DESIGN.md "The timer")
  function simTick() {
    const st = S.game, box = document.getElementById('simTimer');
    if (!st || !st.opts.simul || st.phase !== 'play' || !LR.timerOn(st) || pausedNow()) { S.tkey = null; S.tLeft = null; return; }
    const d = LR.simDeciders(st); if (d.length !== 1 || st.players[d[0]].bot) { S.tkey = null; S.tLeft = null; if (box) box.textContent = ''; return; }
    const q = d[0], key = st.gid + ':' + st.round + ':' + st.step + ':' + (st.sim.wait ? st.sim.wait.kind + st.sim.wait.who.join(',') : '') + ':' + q, ms = (st.opts.timer | 0) * 1000;
    if (S.tkey !== key) { S.tkey = key; S.tstart = Date.now(); S.tsent = false; }
    if (S.mode === 'online' && S.doc) {
      // the room keeps the deadline (its length and the revision that started it); each screen counts from when it saw it
      if ((!S.doc.deadline || S.doc.deadline.key !== key) && isHost() && !S.dlAsk) { S.dlAsk = true; S.room.edit(dd => { if (!dd.game || dd.game.v !== st.v) return false; dd.deadline = { key, ms, rev: (dd.rev || 0) + 1 }; }).finally(() => { S.dlAsk = false; }); }
      if (S.doc.deadline && S.doc.deadline.key === key && S.tdl !== key) { S.tdl = key; S.tstart = Date.now(); }
    }
    const left = Math.max(0, ms - (Date.now() - S.tstart)); S.tLeft = left;
    if (box) box.textContent = `⏳ ${st.players[q].name}: ${Math.ceil(left / 1000)} s`;
    if (left <= 0 && !S.tsent) {
      const mq = mine(q), late = Date.now() - S.tstart > ms + 2000;
      if (mq || (late && (isHost() || S.mode === 'local'))) { S.tsent = true; commit(mq ? q : (S.viewer != null ? S.viewer : q), { t: 'timeout', who: q }, true); }
    }
  }
  setInterval(simTick, 500);
  function skipBtn() { const b = btn('Skip ▸▸', 'small', () => { if (R && R.skip) R.skip(true); }); b.id = 'seqSkip'; b.title = 'Skip the rest of this turn\'s moves (or tap the map to skip one step)'; return b; }
  function boughtBanner(pid, items) { const st = S.game; if (!st || !st.players[pid]) return; banner(`${st.players[pid].name} bought`, boughtText(items), COLOR(st.players[pid].color)); }
  function banner(text, sub, color) { const b = $('#banner'); b.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.borderColor = color || 'var(--gold)'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function turnBanner(f) { const st = S.game, p = st.players[f.pid]; if (mine(f.pid) && (S.mode === 'online' || humans(st).length === 1)) { { const n = plansOf(f.pid).length; banner('Your turn, Caesar', n ? `${n} planned march${n === 1 ? '' : 'es'} ready: ▶ March them below.` : 'March, fight, collect tribute, then spend it.', COLOR(p.color)); } Snd.turn(); R.focusProv(p.home); } else if (!p.bot) { banner(`${p.name}'s turn`, 'Pass the device.', COLOR(p.color)); Snd.turn(); R.focusProv(p.home); } }
  function weatherBanner(f) { const st = S.game; if (!st.opts.weather) return; const yr = Math.floor((f.round - 1) / 4) + 1; const W = st.weather, storms = Object.keys(W.sea).length, snow = Object.values(W.land).filter(x => x === 'snow').length, mud = Object.values(W.land).filter(x => x === 'mud').length, sand = Object.values(W.land).filter(x => x === 'sand').length; const bits = [storms && `${storms} storm${storms > 1 ? 's' : ''} at sea`, snow && `snow in ${snow} provinces`, mud && `mud in ${mud}`, sand && 'sandstorms in the desert'].filter(Boolean); banner(`${SEASON_ICON[f.season]} ${LR.SEASONS[f.season]}, year ${yr}`, bits.length ? bits.join(', ') : 'Fair weather everywhere.'); if (storms) Snd.thunder(); }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  // a toast; cls 'flow' for a gain or loss of yours, html for a checklist; ms how long it stays
  function toast(t, cls, ms, html) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), html ? t : esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, ms || 3600); }
  // a blocked action explains itself: what is missing (✗) and what is already there (✓), with the numbers
  function whyToast(title, c) {
    const items = c.items.filter(i => !i.ok).concat(c.items.filter(i => i.ok && i.key !== 'play' && i.key !== 'turn'));
    toast(`<b>${esc(title)}: not yet</b>${items.map(i => `<span class="${i.ok ? 'yes' : 'no'}">${esc(i.text)}</span>`).join('')}`, 'why', 6500, true);
  }
  function menu() {
    const on = S.mode === 'online', live = S.game && S.game.phase !== 'over';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mKey">❓ Key: units and weather</button>${S.game && S.game.olyLast ? '<button id="mOly">🏟️ The last Olympic Games <small>medals and prizes</small></button>' : ''}<button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mCoach" aria-pressed="${coachOn()}">💡 Advice line: <b>${coachOn() ? 'on' : 'off'}</b> <small>a hint under the map: what to do next, and why</small></button>${live ? `<button id="mTour">▶ Guided tour <small>${Help.TOUR.length} short steps on the real board</small></button>` : ''}<button id="mMap">🗺️ Map: <b>${MAP_NAMES[mapView()]}</b> <small>${R && R.view3d === 'babylon' ? 'Babylon.js: real light and shadows' : R && R.is3D ? 'the classic 3D board' : 'the painted flat board'}${mapView() === 'babylon' && R && R.view3d !== 'babylon' ? ' (Babylon could not start here)' : ''}</small></button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: <b>${fastBots() ? 'on' : 'off'}</b> <small>${fastBots() ? 'other Caesars move quickly' : 'see each pick, path and march'}</small></button>${window.LRArena && R && R.is3D ? `<button id="mView">Battle view: <b>${arenaOn() ? 'arena' : 'map'}</b> <small>${arenaOn() ? 'land battles on a battlefield' : 'battles roll on the map'}</small></button>` : ''}${live ? `<button id="mPause">⏸ Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button>` : ''}<button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mKey').onclick = () => { closeOverlay(o); unitKey(); };
    { const b = o.querySelector('#mOly'); if (b) b.onclick = () => { closeOverlay(o); olyLastSheet(); }; }
    o.querySelector('#mCoach').onclick = () => { store.set('lr:coach', !coachOn()); closeOverlay(o); if (S.game) renderHUD(); toast(coachOn() ? 'Advice line on.' : 'Advice line off.'); };
    const mt = o.querySelector('#mTour'); if (mt) mt.onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    const mv = o.querySelector('#mView'); if (mv) mv.onclick = () => { const to = arenaOn() ? 'map' : 'arena'; store.set('lr:battleView', to); closeOverlay(o); if (to === 'map' && R.arenaOff) R.arenaOff(); toast(to === 'arena' ? 'Battle view: the arena. Land battles move to a battlefield.' : 'Battle view: the map. ' + (R.arena && R.arena() ? 'This battle stays in the arena; the next one rolls on the map.' : 'Battles roll on the map.')); };
    o.querySelector('#mMap').onclick = () => { const order = ['babylon', 'classic', 'flat'], to = order[(order.indexOf(mapView()) + 1) % order.length]; store.set('lr:mapView', to); closeOverlay(o); toast('Map: ' + MAP_NAMES[to] + '. Opening it…'); setTimeout(() => { if (S.game) reloadIntoGame(); }, 600); };
    o.querySelector('#mFast').onclick = () => { store.set('lr:fastBots', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: other Caesars move quickly.' : 'Fast bots off: you\'ll see each pick, its path, then the march.'); };
    if (live) {
      o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
      o.querySelector('#mLeave').onclick = () => { closeOverlay(o); toast(on ? 'Rejoin from Continue on the start screen.' : 'Saved. Pick it up from Continue.'); leaveGame(); };
    }
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this war for good?' : 'End this war?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved war is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) Saves.forgetRoom(S.room.code); else Saves.clearLocal(); S.game = null; leaveGame(); }); };
  }
  function gameOver() {
    const st = S.game; clearTimeout(S.botT);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const w = st.winner != null ? st.players[st.winner] : null;
    const iWon = w && mine(w.id) && (S.mode === 'online' || humans(st).length === 1);
    const ranked = st.opts.years ? LR.standings(st).map(r => st.players[r.pid]).sort((a, b) => (b.id === st.winner) - (a.id === st.winner)) : st.players.slice().sort((a, b) => (b.id === st.winner) - (a.id === st.winner) || (a.out - b.out) || b.income - a.income);
    const rows = ranked.map((p, i) => `<tr><td>${i + 1}</td><td style="color:${COLOR(p.color)};font-weight:800">${esc(p.name)}</td><td>${P[p.home].name}</td><td>${p.out ? 'captured' : p.income + ' a turn'}</td></tr>`).join('');
    const why = st.final ? finalWhy(st) : '';
    const table = st.final ? pointsTable(st, st.final.rows, st.winner) : st.opts.years && w ? `<p>${esc(w.name)} captured every rival Caesar before the ${st.opts.years} years ran out: an outright win.</p>${pointsTable(st, LR.standings(st), st.winner)}` : `<table>${rows}</table>`;
    const o = overlay(`<div class="sheet" style="text-align:center">${w ? `<img src="${icon('caesar', w.color, 160)}" alt="" style="width:120px;height:120px"><h2 style="font-size:34px">${iWon ? 'Hail, Caesar!' : esc(w.name) + ' rules Rome'}</h2><p>${esc(st.log[st.log.length - 1].t)}</p>${why}` : '<h2>The war is over</h2>'}${table}${st.players.some(p => p.bot && LR.PERSONAS[p.persona]) ? `<h3>Who you fought</h3><ul style="text-align:left">${st.players.filter(p => p.bot && LR.PERSONAS[p.persona]).map(p => `<li><b style="color:${COLOR(p.color)}">${esc(p.name)}</b> was <b>${LR.PERSONAS[p.persona].name} ${LR.PERSONAS[p.persona].title}</b>: ${esc(LR.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}<div class="ends" style="justify-content:center" id="overBtns"></div></div>`, true);
    const box = o.querySelector('#overBtns');
    const add = (t, fn, go) => { const b = el('button', 'btn' + (go ? ' go' : ''), t); b.onclick = fn; box.appendChild(b); };
    if (S.mode === 'local') { add('Another war', () => { closeOverlay(); startLocal(st.players.map(p => ({ name: p.name, bot: p.bot }))); }, true); add('Back to the start', () => { closeOverlay(); S.game = null; leaveGame(); }); }
    else { if (isHost()) add('New war with this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.seats = st.players.map(p => ({ cid: p.cid || 'bot-' + p.id, name: p.name, bot: p.bot })); }); }, true); else add('Waiting for the host', () => {}); add('Leave room', () => { closeOverlay(); if (S.room) Saves.forgetRoom(S.room.code); store.set('lr:lastRoom', null); S.game = null; leaveGame(); }); }
    if (iWon) Snd.win();
    report(st, ranked);
  }
  // who won the points war, and why: the categories where the winner beat the runner-up most
  function finalWhy(st) {
    const r = st.final.rows, a = r[0], b = r.find((x, i) => i > 0 && !x.out); if (!b) return '';
    const W = st.players[a.pid], B = st.players[b.pid];
    const lead = VP_KEYS.map(k => [k, a.pts[k] - b.pts[k]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 3);
    const tie = st.final.tie ? ` Level on ${a.pts.total} points: the tie went to ${({ land: 'the bigger empire', gold: 'the bigger treasury', generals: 'more generals', order: 'the Caesar later in the turn order' })[st.final.tie]}.` : '';
    return `<p class="why"><b style="color:${COLOR(W.color)}">${esc(W.name)}</b> ${a.pts.total} points, <b style="color:${COLOR(B.color)}">${esc(B.name)}</b> ${b.pts.total}.${lead.length ? ` Won on ${lead.map(([k, d]) => `${VP_ICON[k]} ${LR.VP_NAME[k].toLowerCase()} (+${d})`).join(', ')}.` : ''}${tie}</p>`;
  }
  function report(st, ranked) {
    if (S.reported) return; S.reported = true;
    const first = humans(st)[0];
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : humans(st).length > 1 ? 'pass' : 'bots', rounds: st.round,
      players: ranked.map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : p.cid) : (p.bot ? null : (first && p.id === first.id ? ME : null)), bot: p.bot, local: mine(p.id), place: i + 1, won: p.id === st.winner, score: st.opts.years ? LR.points(st, p.id).total : p.income })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }
  function rules() {
    const inGame = !!(S.game && S.game.phase === 'play' && !$('#game').classList.contains('hidden'));
    const o = overlay(`<div class="sheet"><h2>How to play</h2>
      ${inGame ? `<button class="btn go" id="rTour" style="width:100%;margin-bottom:10px">▶ Take the guided tour (${Help.TOUR.length} steps on the board)</button>` : '<p class="note">There is a short guided tour on the real board. Start it any time from the ☰ menu or here.</p>'}
      <p>You are a Caesar fighting for the empire, with ${LR.START_GENS} generals and a fortified home. <b>Capture every other Caesar</b> to win: take a rival's Caesar and everything they own becomes yours. Or play a <b>war of 3, 5 or 8 years</b> (picked on the start screen), won on victory points.</p>
      <h3>Your turn</h3><ol>
        <li><b>March.</b> Leaders lead legions: each Caesar or general leads one legion of up to 7 units. Troops can be left behind without a leader, but they can't march and they fight at −1 (unless they're in your own walled city). Infantry, cavalry and catapults only move with a Caesar or general. Each leader keeps his own army from turn to turn: tap a camp (or its 🪧 signpost of unattached troops) to muster, using + and − to move troops between the camp and each leader. Drag a camp onto a province to march its leader there. Infantry and catapults march 1 province, a cavalry-only legion or a lone leader 2. Along your own roads a legion goes any distance. With a galley in a sea next to it, a legion can sail up to two seas and land. Galleys also sail alone.</li>
        <li><b>Battle.</b> March into an enemy's army and you fight. Each round each side rolls a die at one enemy unit. You need 4+ to hit infantry, 5+ for cavalry, 6+ for a catapult (3+ for a galley). Every catapult is +1 to your rolls, so are the walls of a defending fortified city, and so is the <b>regiment bonus</b>: infantry, cavalry and catapults fighting together (the two sides' bonuses cancel out). The attacker may retreat after a round. When an army is wiped out, its leaders are captured.</li>
        <li><b>Conquer.</b> A legion left alone in a province takes it. Leaders alone can't take land.</li>
        <li><b>Tribute.</b> Collect the value of every province you hold, plus ${LR.CITY_TRIB} per city. Lose your home province and you collect and buy nothing until you win it back.</li>
        <li><b>Buy.</b> ${LR.resOn(S.game || { opts: {} }) ? 'Prices are in the shop' : ['i', 'c', 'k', 'galley', 'city', 'fort'].map((k, i) => ['Infantry', 'cavalry', 'catapults', 'galleys', 'cities', 'walls'][i] + ' ' + LR.price({ inflation: 1, opts: {} }, k)).join(', ')}; roads between your neighbouring cities are free. New troops muster at home or in <b>any city of yours</b> you pick in the shop (not one under siege or with enemy troops in it), and can join a general there at once; galleys launch next to any city of yours; generals appear at home. The <b>❓ Key</b> (in the shop and the ☰ menu) says what each one does.</li>
        <li><b>While you wait.</b> When someone else is on turn you can already get ready (the buttons under the map): <b>🗺️ Plan marches</b> (tap a camp, then where it goes; the dashed numbered arrows are yours alone, and when your turn starts <b>▶ March them</b> sends them one after another, each checked again), <b>⚙️ Muster</b> your camps, and <b>🕊️ Envoys</b>: offer peace to a Caesar who is also waiting. Nothing you do while you wait changes what the Caesar on turn can do.</li></ol>
      <p>${Help.PROMOTE_HOWTO}</p>
      ${Help.DEC7_HOWTO}
      ${Help.OLY_HOWTO}
      <p>${Help.TABLE_HOWTO}</p>
      ${Help.SIMUL_HOWTO}
      ${Help.RES_HOWTO}
      <h3>Inflation</h3><p>Once anyone's tribute reaches ${LR.INFL_AT[0]} talents, every price doubles from the next turn on; at ${LR.INFL_AT[1]}, it triples.</p>
      <h3>Weather</h3><p>Each round is a season. Storms close a sea to sailing. Snow, mud and sandstorms end a march on entering, and a march that starts in them goes only one province. Attackers fighting in snow roll at −1.</p>
      <h3>Treaties</h3><p>Send envoys (🕊️ Diplomacy, or tap a rival's name at the top) to offer peace for one or two years. While it lasts, neither of you may march into the other's land or armies or sail into their galleys. You <i>can</i> break it, but it costs your whole treasury, paid to the Caesar you betrayed, and two years as an oathbreaker: tribute halved, every enemy fights you at +1, and no more treaties.</p>
      <h3>Watching the others</h3><p>When a bot or another player moves, you see each step: the legion it picks lights up, its road to the target is marked, then it marches; battles roll round by round, and at the end of a buy phase a banner says what was bought. Tap the map to skip a step, or <b>Skip ▸▸</b> for the rest of the turn. Want it quicker? Turn on <b>Fast bots</b> in the menu (☰).</p>
      <h3>Rival Caesars</h3><p>Every bot secretly has one of eight personalities, picked at random, and you find out who was who when the war ends. Watch how they play to guess: Severus the Conqueror, Hadrian the Builder, Agrippa the Navigator, Cato the Just (keeps every oath, hunts oathbreakers), Brutus the Serpent (signs treaties to break them), Fabius the Wall, Sulla the Vulture (preys on the weakest) and Vercingetorix the Horselord (cavalry raids). Tap a name at the top to see who you're dealing with.</p>
      <h3>A war of N years: victory points</h3><p>Each year is four rounds (spring to winter). When the last round of the last year ends, the Caesar with the most victory points wins. Capturing every rival Caesar still wins at once. Points are counted live: the 🏆 at the top shows yours and your place (tap it for the scoreboard).</p>${vpHelpHTML()}
      <h3>Battles in the arena</h3><p>With <b>arena battles</b> on, a land battle moves to a battlefield that looks like the province: two armies in ranks, each block one unit, their generals and standards behind. Each round the big die rolls, then you see the strike (a cavalry charge, a volley of pila, a catapult stone) and the unit it hits breaks and runs. The plaques show each side's bonuses. Drag to turn the view, 🎯 to reset it, and your Fight and Retreat buttons are at the bottom. Prefer the map? Switch <b>Battle view</b> in the menu (☰).</p>
      <h3>The updates</h3><p>Pick these before you start: how the war ends (the last Caesar standing, or 3, 5 or 8 years on points), <b>weather</b>, <b>big battles</b> (every unit rolls), <b>rich start</b>, <b>no inflation</b>, <b>arena battles</b>, <b>simultaneous orders</b> (with <b>sieges</b> and a <b>timer</b>) and <b>resources</b> (wood and stone).</p>
      <h3>Help on the board</h3><ul>
        <li><b>The guided tour</b> walks you through your first turn on the real map. Replay it from the ☰ menu or the button above.</li>
        <li><b>The 💡 line</b> under the map says a good next move and why, with the numbers ("Attack Dalmatia: a general leads 7 against their 2"). Tap it to go there. Turn it off in the ☰ menu.</li>
        <li><b>Cards:</b> hover a province or camp (or tap it, or press and hold to look without acting) to see who holds it, the armies there and what your camp needs. A rival bot's camp says what it will <b>likely do next turn</b>, with arrows on the map: what a careful Caesar would do from what you can see. Their secret personality may choose otherwise.</li>
        <li><b>Where he can go:</b> when you pick a legion, its choices are listed side by side: what each does to your points and your place, and how often you would win.</li>
        <li><b>Why?</b> Every choice has a Why? button. Tap it again and again: it always ends at how you win.</li>
        <li><b>Greyed buttons explain themselves:</b> tap one to see what is missing ("✗ 18 of 32 talents").</li>
        <li><b>Your treasury and tribute</b> tick up when the coins land, with a note that says how much and from where. Tap Tribute for what each province pays. At the start of your turn, <b>Since your last turn</b> says how your points and place changed, and why.</li></ul>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
    const tb = o.querySelector('#rTour'); if (tb) tb.onclick = () => { closeOverlay(o); startTour(); };
  }
  // ---------- the guided first game: coach cards on the real board (help.js TOUR) ----------
  const movedCount = () => { const st = S.game; return st ? st.leaders.filter(l => l.pid === st.turn && l.moved).length : 0; };
  function startTour() { if (Watch.on) return; if (!S.game) return; hideCard(); S.tour = { i: 0 }; renderTour(); }
  function endTour() { S.tour = null; store.set('lr:tour', 'done'); clearInterval(S.spotT); $('#coach').classList.add('hidden'); $('#coach').innerHTML = ''; $('#coachSpot').classList.add('hidden'); tourHi(); }
  function renderTour() {
    const T = Help.TOUR, t = S.tour; if (!t) return; const step = T[t.i], box = $('#coach'), last = t.i === T.length - 1;
    box.innerHTML = `<p><b class="tt">${esc(step.title)}.</b> ${step.text.replace('<b>Try it now.</b>', '<b class="tryit">Try it now.</b>')}</p><div class="cb"><em>${t.i + 1}/${T.length}</em><button class="sk" data-skip>Skip tour</button><span class="dots">${T.map((_, i) => `<i class="${i === t.i ? 'on' : ''}"></i>`).join('')}</span><button class="btn small" data-back${t.i ? '' : ' disabled'} aria-label="Back">◂</button><button class="btn small go" data-next>${last ? 'Done ✓' : 'Next ▸'}</button></div>`;
    box.dataset.step = step.id; box.classList.remove('hidden');
    const st = S.game;
    // a step that waits for the game (your first march) moves on by itself only if you march while it is showing
    t.armed = step.wait === 'act' && canAct() && st.step === 'move'; t.mark = movedCount();
    if (step.fly === 'home' && st && S.viewer != null) R.focusProv(st.players[S.viewer].home);
    clearInterval(S.spotT); if (step.fly) S.spotT = setInterval(() => { placeSpot(); placeCoach(); }, 200);
    box.querySelector('[data-skip]').onclick = () => { endTour(); toast('Tour skipped. Replay it from the ☰ menu or How to play.'); };
    box.querySelector('[data-back]').onclick = () => { if (t.i > 0) { t.i--; renderTour(); } };
    box.querySelector('[data-next]').onclick = () => { if (last) { endTour(); toast('Tour done. The 💡 line keeps suggesting moves.'); } else { t.i++; renderTour(); } };
    tourHi();
  }
  // the camp the step is about: a ring on the board over your home
  function placeSpot() {
    const sp = $('#coachSpot'), t = S.tour, st = S.game; if (!t || !st || !Help.TOUR[t.i].fly || S.viewer == null || !R.proj) { sp.classList.add('hidden'); return; }
    const h = P[st.players[S.viewer].home], xy = R.proj(h.x, h.y); if (!xy || xy[0] < -1e3) { sp.classList.add('hidden'); return; }
    sp.style.left = Math.round(xy[0]) + 'px'; sp.style.top = Math.round(xy[1]) + 'px'; sp.classList.remove('hidden');
  }
  // the coach card sits at the top of the board, or at the bottom when that would cover its own target
  function placeCoach() {
    const box = $('#coach'); if (box.classList.contains('hidden')) return;
    const tgt = document.querySelector('.coachHi'); box.classList.remove('bottom'); if (!tgt) return;
    const a = tgt.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) box.classList.add('bottom');
  }
  // the step's target glows (the dock re-renders often, so this runs after every render)
  function tourHi() {
    document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    const t = S.tour; if (!t) return; const step = Help.TOUR[t.i];
    if (step.wait === 'act' && t.armed && S.game && movedCount() > t.mark) { t.armed = false; t.i++; return renderTour(); }
    placeSpot();
    const e = [...document.querySelectorAll(step.target)].find(x => x.offsetWidth > 0 && !x.classList.contains('hidden'));
    if (e) e.classList.add('coachHi');
    placeCoach();
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = [...document.querySelectorAll('#overlayRoot .overlay')].pop(); if (o) closeOverlay(o); else if (S.sel != null || S.galley != null || S.buy) { clearSel(); refresh(); } } });
  document.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  { // Hide / Show the bottom panel (Andy's dad, Dec 6, 2026): the map gets the room, the 💡 line stays, and the choice is remembered
    const dock = document.querySelector('.dock'), btn = document.getElementById('dockMin');
    const set = (min, save) => { dock.classList.toggle('min', min); btn.textContent = min ? '▴ Show' : '▾ Hide'; btn.setAttribute('aria-expanded', String(!min)); btn.setAttribute('aria-label', min ? 'Show the panel' : 'Hide the panel to see more of the map');
      if (save) try { localStorage.setItem('lr:dockMin', min ? '1' : '0'); } catch (e) {} setTimeout(() => window.dispatchEvent(new Event('resize')), 30); };
    if (dock && btn) { let m = false; try { m = localStorage.getItem('lr:dockMin') === '1'; } catch (e) {} set(m, false);
      btn.addEventListener('click', () => set(!dock.classList.contains('min'), true));
      document.getElementById('hint').addEventListener('click', () => { if (dock.classList.contains('min')) set(false, true); }); }
  }
  window.__lr = { S, LR, Help, commit, refresh, onTap, onState, pause, startTour, endTour, showCard, hideCard, cardFor, vw, its, renderHUD, rules, tableSheet, get R() { return R; } };
})();
