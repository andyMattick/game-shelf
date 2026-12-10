/* Last Stand: the screens. Title and setup, the online lobby (net.js, lobby.js, unchanged), the city maps in 2D (SVG)
 * and 3D (render3d.js), the overview of the three cities, the dock for every step (cards, place, plan), the reveal
 * played back beat by beat (moves, battles, the city changing, the fog lifting), the Field Guide, the pass-the-device
 * curtain, bots, saves and the end screen.
 *
 * Secrets on this device: each alien seat this device plays (a person here, or a bot this device runs) keeps its vault
 * in S.vaults. The vaults never go into the game state or the room. A one-device save keeps them scrambled next to the
 * game (this device runs those seats anyway); online, a remote alien player's vault reaches only them, sealed with a key
 * only their device can open (ECDH + AES-GCM, WebCrypto). */
(function () {
  'use strict';
  const E = window.LS, B = window.LSBots, H = window.LSHelp, A = window.LSArt, R = E.R(), Snd = window.LSSound, Net = window.GameNet, Saves = window.GameSave;
  const GAME_ID = 'last-stand', HUMAN = 0;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const adapter = Net.detect();
  const ME = Net.clientId(adapter.kind === 'local');
  const S = {
    mode: null, game: null, vaults: {}, drafts: {}, setup: null, room: null, doc: null, viewer: 0, city: 0, view: '2d', overview: false,
    sel: null, selIds: null, placeK: null, placePool: null, aMode: null, acting: false, botT: null, paused: false, fast: store.get('ls:fast', false),
    fxSeen: 0, fxq: [], playing: false, skip: false, beat: null, arrows: null, overShown: false, reported: false, curtainFor: null, curtainOK: null,
    picks: {}, guideCity: null, tour: null, hover: -1, lastRender: 0, R3: null, fogLift: {}, flash: {}
  };
  window.__ls = { S, E, B, R, H, get commit() { return commit; }, get act() { return actFor; }, get refresh() { return refresh; }, get auto() { return autoDraft; }, get seal() { return sealDraft; }, get guide() { return fieldGuide; }, get overview() { return overview; }, get play() { return play; }, load: loadWar };
  // tests and screenshots: open a given war (its state and the vaults this device would hold) as a one-device game
  function loadWar(st, vaults, viewer) { Snd.unlock(); S.paused = false; S.mode = 'bots'; S.game = E.migrate(st); S.vaults = vaults || {}; S.drafts = {}; S.room = null; S.doc = null; S.viewer = viewer || 0; S.game.seats.forEach((p, i) => { p.bot = i !== S.viewer; }); for (const k in S.vaults) S.vaults[k] = E.vaultSync(S.game, S.vaults[k]); S.city = S.viewer ? S.game.seats[S.viewer].c : 0; newGameReset(); showGame(); saveLocal(); pump(); }
  const prof = Object.assign({ name: '' }, store.get('arcade:profile', {}));
  const myName = () => (prof.name || 'Leader').slice(0, 14);
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ================= TITLE =================
  $('#myName').value = prof.name || '';
  $('#myName').addEventListener('input', e => { prof.name = e.target.value.trim(); store.set('arcade:profile', Object.assign(store.get('arcade:profile', {}), { name: prof.name })); });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); ['bots', 'pass', 'online'].forEach(m => $('#sub-' + m).classList.toggle('hidden', m !== b.dataset.mode)); });
  const setup = Object.assign({ side: 0, mode: 'hold', diff: 'medium' }, store.get('ls:setup', {}));
  const saveSetup = () => store.set('ls:setup', setup);
  function picks(box, items, cur, on) {
    box.innerHTML = '';
    for (const [k, name, sub] of items) { const b = el('button', 'pick', `<b>${esc(name)}</b><small>${esc(sub)}</small>`); b.setAttribute('aria-pressed', k === cur); b.onclick = () => on(k); box.appendChild(b); }
  }
  function renderTitle() {
    picks($('#sidePick'), [[0, 'The resistance', 'Hold three cities against three unknown alien races.'], [1, 'An alien race', 'Take one city for your race. You learn which race when the war starts.']], setup.side ? 1 : 0, k => { setup.side = k; saveSetup(); renderTitle(); });
    picks($('#modePick'), Object.keys(R.MODES).map(k => [k, R.MODES[k].name, R.MODES[k].line]), setup.mode, k => { setup.mode = k; saveSetup(); renderTitle(); });
    picks($('#diffPick'), [['easy', 'Easy', 'Fewer landings; a longer clock to hold.'], ['medium', 'Medium', 'The war as designed.'], ['hard', 'Hard', 'More landings each round.']], setup.diff, k => { setup.diff = k; saveSetup(); renderTitle(); });
  }
  renderTitle();
  // one device: four seats, each a person or a bot
  let passSeats = store.get('ls:pass', null) || [{ name: myName(), bot: false }, { name: 'Alien 1', bot: true }, { name: 'Alien 2', bot: true }, { name: 'Alien 3', bot: true }];
  function renderPass() {
    const box = $('#passSeats'); box.innerHTML = '';
    passSeats.forEach((s, i) => {
      const r = el('div', 'seat', `<div class="nm"><input value="${esc(s.name)}" maxlength="14" aria-label="Player name"><small>${i === 0 ? 'The resistance (all three cities)' : `Alien city ${i} (race dealt in secret)`}</small></div><button class="btn small" data-t>${s.bot ? 'Bot' : 'Person'}</button>`);
      r.style.setProperty('--c', i === 0 ? A.HUM : R.MARKS.sig[i].col);
      r.querySelector('input').oninput = e => { s.name = e.target.value; store.set('ls:pass', passSeats); };
      r.querySelector('[data-t]').onclick = () => { s.bot = !s.bot; store.set('ls:pass', passSeats); renderPass(); };
      box.appendChild(r);
    });
  }
  renderPass();
  const BOTN = ['Bot (patient)', 'Bot (hungry)', 'Bot (cold)'];
  $('#startBots').onclick = () => { const seats = [0, 1, 2, 3].map(i => i === (setup.side ? 1 : 0) ? { name: myName(), bot: false } : { name: i === 0 ? 'Resistance bot' : 'Alien bot ' + i, bot: true }); maybeNew(() => startLocal('bots', seats)); };
  $('#startPass').onclick = () => { if (passSeats.every(s => s.bot)) return toast('At least one seat needs to be a person.'); maybeNew(() => startLocal('pass', passSeats.map((s, i) => ({ name: (s.name || '').trim() || (i ? 'Alien ' + i : 'Resistance'), bot: s.bot })))); };
  function maybeNew(go) { if (Saves.loadLocal()) return confirmSheet('Start a new war?', 'You have a saved war on this device. A new one replaces it.', 'Start new', go); go(); }
  $('#netLabel').innerHTML = adapter.petWorld ? 'Playing inside <b>Pet World</b>.' : adapter.kind === 'local' ? 'Online rooms need setup on this site. Until then, rooms only work between tabs in this browser.' : '';
  const sndLabel = () => ($('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off');
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = () => rules();
  $('#achBtn').onclick = () => achievements();

  // the title backdrop: a city skyline at night under three strange lights
  (function titleArt() {
    const cv = $('#titleCanvas'), g = cv.getContext && cv.getContext('2d'); if (!g) return;
    let t0 = performance.now();
    const blds = Array.from({ length: 60 }, (_, i) => ({ x: i / 60, w: 0.012 + ((i * 37) % 11) / 600, h: 0.08 + ((i * 53) % 17) / 90 }));
    function fr(now) {
      if ($('#title').classList.contains('hidden')) return requestAnimationFrame(fr);
      const W = cv.width = innerWidth, Hh = cv.height = innerHeight, t = (now - t0) / 1000;
      const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, '#05070d'); sky.addColorStop(1, '#151b28'); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
      [['#e0913a', 0.22], ['#d9473b', 0.5], ['#8a6cff', 0.78]].forEach(([c, x], i) => { const y = Hh * (0.18 + 0.03 * Math.sin(t * 0.5 + i)), r = Math.min(W, Hh) * 0.035; const gr = g.createRadialGradient(W * x, y, 0, W * x, y, r * 5); gr.addColorStop(0, c); gr.addColorStop(1, 'transparent'); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(W * x - r * 5, y - r * 5, r * 10, r * 10); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.ellipse(W * x, y, r, r * 0.35, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = c; g.globalAlpha = 0.12 + 0.08 * Math.sin(t * 2 + i); g.beginPath(); g.moveTo(W * x - r * 0.8, y); g.lineTo(W * x - r * 3, Hh); g.lineTo(W * x + r * 3, Hh); g.lineTo(W * x + r * 0.8, y); g.fill(); g.globalAlpha = 1; });
      g.fillStyle = '#090c14'; for (const b of blds) g.fillRect(b.x * W, Hh * (1 - b.h), b.w * W, b.h * Hh);
      g.fillStyle = 'rgba(255,210,122,.5)'; for (const b of blds) for (let k = 0; k < 4; k++) if ((b.x * 997 + k * 13 + Math.floor(t / 3)) % 7 < 1.2) g.fillRect(b.x * W + 2 + k * 3, Hh * (1 - b.h) + 6 + k * 9, 2, 3);
      requestAnimationFrame(fr);
    }
    requestAnimationFrame(fr);
  })();

  // ================= starting, saving, coming back =================
  const randKey = () => { try { return Array.from(crypto.getRandomValues(new Uint32Array(4))).map(x => x.toString(36)).join(''); } catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); } };
  function startLocal(mode, seats) {
    Snd.unlock();
    const seed = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4e9)) | 0;
    const w = E.newWar({ seed, seats, mode: setup.mode, diff: setup.diff, dealKey: randKey() });
    S.mode = mode; S.game = w.st; S.vaults = w.vaults; S.drafts = {}; S.setup = { seats, mode: setup.mode, diff: setup.diff }; S.room = null; S.doc = null;
    S.viewer = seats.findIndex(s => !s.bot); if (S.viewer < 0) S.viewer = 0;
    S.city = S.viewer ? w.st.seats[S.viewer].c : 0;
    newGameReset();
    showGame(); saveLocal(); pump();
  }
  function newGameReset() { const cd = document.querySelector("#card"); if (cd) cd.classList.add("hidden"); S.hover = -1; S.wallFrom = null; S.flashE = {}; S.fxSeen = S.game.fxn || 0; S.fxq = []; S.playing = false; S.overShown = false; S.reported = false; S.sel = null; S.selIds = null; S.placeK = null; S.aMode = null; S.picks = store.get('ls:picks:' + S.game.gid, {}); S.curtainOK = null; S.fogLift = {}; S.arrows = null; }
  // scrambled (not encrypted): a one-device save holds the bots' secrets because this device runs those bots
  const scr = (txt, key) => { let o = ''; for (let i = 0; i < txt.length; i++) o += String.fromCharCode(txt.charCodeAt(i) ^ key.charCodeAt(i % key.length)); return o; };
  const seal = (obj, key) => btoa(unescape(encodeURIComponent(scr(JSON.stringify(obj), 'ls~' + key))));
  const unseal = (txt, key) => JSON.parse(scr(decodeURIComponent(escape(atob(txt))), 'ls~' + key));
  function saveLocal() {
    if (!S.game || S.mode === 'online') return;
    if (S.game.phase === 'over') { Saves.clearLocal(); return; }
    const st = S.game, me = st.seats[S.viewer];
    Saves.saveLocal({ v: R.CONTENT_VERSION, game: st, box: seal({ vaults: S.vaults, drafts: S.drafts }, st.gid), mode: S.mode, setup: S.setup, viewer: S.viewer, picks: S.picks }, { label: 'Last Stand', detail: `Round ${st.round} · ${me ? (me.side === 'human' ? 'resistance' : 'alien') : ''} · ${R.MODES[st.opts.mode].name}` });
  }
  function resumeLocal(p) {
    // saves of the old Last Stand (1999) can't carry over: say so, and start fresh
    if (!p || !p.game || !p.game.cities || p.game.game !== 'last-stand' || !p.box || (p.game.v || 0) < (R.MIN_LOAD || R.CONTENT_VERSION)) {
      Saves.clearLocal();
      return sheet(`<h2>A new war</h2><p>Your saved game is from the old version of Last Stand, which has been rebuilt from the ground up. It can't be carried over, so it has been put away.</p><p>Start a new war from the menu: three cities, three unknown alien races.</p><div class="ends"><button class="btn go" data-close>OK</button></div>`);
    }
    try {
      const box = unseal(p.box, p.game.gid);
      S.mode = p.mode || 'bots'; S.game = E.migrate(p.game); S.vaults = box.vaults || {}; S.drafts = box.drafts || {}; S.setup = p.setup; S.viewer = p.viewer || 0; S.room = null; S.doc = null;
      for (const s in S.vaults) S.vaults[s] = E.vaultSync(S.game, S.vaults[s]);
      S.city = S.viewer ? S.game.seats[S.viewer].c : 0;
      newGameReset(); if (p.picks) { S.picks = p.picks; savePicks(); } showGame(); pump();
    } catch (e) { Saves.clearLocal(); sheet(`<h2>Couldn't load that war</h2><p>The saved war couldn't be read, so it has been put away. Start a new one.</p><div class="ends"><button class="btn go" data-close>OK</button></div>`); }
  }
  // "your turn" alerts: the people a room waits on
  Saves.whoMoves = d => { const st = d && d.game; if (!st || st.phase !== 'play' || !st.wait) return []; const w = st.wait; if (w.kind !== 'place' && w.kind !== 'plan') return []; return w.who.filter(s => w.seal[s] == null).map(s => (d.seats || []).find(q => q.seat === s && !q.bot)).filter(Boolean).map(q => q.cid); };
  const cont = Saves.mountContinue(document.querySelector('#title .panel'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);

  // ================= ONLINE =================
  // keys for sealed boxes: an ECDH key pair kept on this device; the public half goes into the lobby seat
  async function myKeys() {
    let k = store.get('ls:ecdh', null);
    if (!k) { const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']); k = { pub: await crypto.subtle.exportKey('jwk', kp.publicKey), priv: await crypto.subtle.exportKey('jwk', kp.privateKey) }; store.set('ls:ecdh', k); }
    return k;
  }
  async function boxKey(privJwk, pubJwk) { const priv = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); const pub = await crypto.subtle.importKey('jwk', pubJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []); return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function sealBox(obj, theirPub) { const k = await myKeys(), key = await boxKey(k.priv, theirPub), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))); return { iv: b64(iv), ct: b64(ct), from: k.pub }; }
  async function openBox(box) { const k = await myKeys(), key = await boxKey(k.priv, box.from); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)); return JSON.parse(new TextDecoder().decode(pt)); }
  const cryptoOk = () => !!(window.crypto && crypto.subtle);
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    const pk = cryptoOk() ? (await myKeys()).pub : null;
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, cv: R.CONTENT_VERSION, opts: { mode: setup.mode, diff: setup.diff }, seats: [{ cid: ME, name: myName(), bot: false, seat: 0, pk }] }); });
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
    if (doc.status === 'play') { if ((doc.seats || []).some(s => s.cid === ME)) return enterRoom(room); room.stop(); return toast('That war has already begun.'); }
    const pk = cryptoOk() ? (await myKeys()).pub : null;
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby') return false; const free = [0, 1, 2, 3].find(i => !d.seats.some(q => q.seat === i)); if (free == null) return false; d.seats.push({ cid: ME, name: myName(), bot: false, seat: free, pk }); });
      if (!ok) { room.stop(); return toast('That room is full.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(1000); onDoc(room.doc); }
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    if (S.doc && S.doc.status === 'lobby') await room.edit(d => { d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; } });
    room.stop(); S.room = null; S.doc = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#leaveRoom').onclick = leaveRoom;
  $('#copyLink').onclick = () => { const u = location.href.split('?')[0] + '?room=' + (S.room && S.room.code); try { navigator.clipboard.writeText(u); toast('Invite link copied.'); } catch (e) { toast(u); } };
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden');
    $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    for (let i = 0; i < 4; i++) {
      const s = doc.seats.find(q => q.seat === i);
      const r = el('div', 'seat', `<div class="nm">${s ? esc(s.name) + (s.cid === ME ? ' (you)' : '') : '<i>Open seat</i>'}<small>${i === 0 ? 'The resistance' : 'Alien city ' + i}${s && s.bot ? ' · bot' : ''}${s && s.cid === doc.host ? ' · host' : ''}</small></div>`);
      r.style.setProperty('--c', i === 0 ? A.HUM : R.MARKS.sig[i].col);
      const mine = s && s.cid === ME;
      if (!s) { const b = el('button', 'btn small', 'Sit here'); b.onclick = () => S.room.edit(d => { const me = d.seats.find(q => q.cid === ME); if (!me || d.seats.some(q => q.seat === i)) return false; me.seat = i; }); r.appendChild(b); if (host) { const bb = el('button', 'btn small', '+ Bot'); bb.onclick = () => S.room.edit(d => { if (d.seats.some(q => q.seat === i)) return false; d.seats.push({ cid: 'bot' + i + Math.random().toString(36).slice(2, 5), name: i ? 'Alien bot ' + i : 'Resistance bot', bot: true, seat: i }); }); r.appendChild(bb); } }
      else if (s.bot && host) { const x = el('button', 'btn small', '✕'); x.setAttribute('aria-label', 'Remove bot'); x.onclick = () => S.room.edit(d => { d.seats = d.seats.filter(q => q.seat !== i); }); r.appendChild(x); }
      box.appendChild(r);
    }
    $('#startOnline').classList.toggle('hidden', !host);
    const people = doc.seats.filter(s => !s.bot).length;
    $('#lobbyNote').textContent = host ? (people < 2 ? 'Waiting for players. Empty seats become bots when you start.' : 'Ready. Empty seats become bots.') : 'Waiting for the host to start.';
  }
  $('#startOnline').onclick = async () => {
    const doc = S.doc; if (!doc || doc.host !== ME) return;
    const remoteAliens = doc.seats.filter(s => !s.bot && s.cid !== ME && s.seat > 0);
    if (remoteAliens.length && !cryptoOk()) return toast('Online alien players need a secure connection (https).');
    if (remoteAliens.some(s => !s.pk)) return toast('A player\'s device can\'t keep secrets (no secure connection). Ask them to rejoin over https.');
    const seats = [0, 1, 2, 3].map(i => { const s = doc.seats.find(q => q.seat === i); return s ? { name: s.name, bot: !!s.bot } : { name: i ? 'Alien bot ' + i : 'Resistance bot', bot: true }; });
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0;
    // (tests/online.js, on this machine only: it may ask for the races dealt, to check the Chorus's secrets online)
    const testDeal = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && Array.isArray(window.__lsTestDeal) ? { races: window.__lsTestDeal, fixedDeal: true } : {};
    const w = E.newWar(Object.assign({ seed, seats, mode: doc.opts.mode, diff: doc.opts.diff, dealKey: randKey() }, testDeal));
    // vaults: this device keeps its own alien seat's and the bots'; each remote alien player gets theirs sealed for them
    const keep = {}, boxes = {};
    for (let i = 1; i < 4; i++) { const s = doc.seats.find(q => q.seat === i); if (!s || s.bot || s.cid === ME) keep[i] = w.vaults[i]; else boxes[i] = await sealBox(w.vaults[i], s.pk); }
    store.set('ls:vault:' + w.st.gid + ':' + ME, seal(keep, w.st.gid));
    const ok = await S.room.edit(d => {
      if (d.status !== 'lobby') return false;
      for (let i = 0; i < 4; i++) if (!d.seats.some(q => q.seat === i)) d.seats.push({ cid: 'bot' + i + randKey().slice(0, 4), name: seats[i].name, bot: true, seat: i });
      d.status = 'play'; d.game = w.st; d.boxes = boxes; d.cv = R.CONTENT_VERSION; d.open = false;
    });
    if (!ok) toast('Could not start. Try again.');
  };
  async function loadVaults(doc) {
    const st = doc.game; let mine = {};
    try { const raw = store.get('ls:vault:' + st.gid + ':' + ME, null); if (raw) mine = unseal(raw, st.gid); } catch (e) { mine = {}; }
    const me = (doc.seats || []).find(s => s.cid === ME);
    if (me && me.seat > 0 && !mine[me.seat] && doc.boxes && doc.boxes[me.seat]) { try { mine[me.seat] = await openBox(doc.boxes[me.seat]); } catch (e) { toast('Could not open your sealed race. Rejoin from the device you joined with.'); } }
    for (const s in mine) mine[s] = E.vaultSync(st, mine[s]);
    S.vaults = mine; store.set('ls:vault:' + st.gid + ':' + ME, seal(mine, st.gid));
  }
  let vaultLoading = null;
  async function onDoc(doc) {
    if (!doc) return; const prev = S.doc; S.doc = doc;
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) showTitle(); renderLobby(doc); return; }
    if (doc.status !== 'play' || !doc.game) return;
    if (doc.game.v < R.CONTENT_VERSION) doc = Object.assign({}, doc, { game: E.migrate(doc.game) });   // a stage-1 room: carry on
    if ((doc.cv || 0) > R.CONTENT_VERSION) { toast('This room was made with a newer version of the game. Reload the page.'); return; }
    const fresh = !S.game || S.game.gid !== doc.game.gid;
    if (fresh) {
      if (vaultLoading) return; vaultLoading = loadVaults(doc); await vaultLoading; vaultLoading = null;
      const me = doc.seats.find(s => s.cid === ME); S.viewer = me ? me.seat : 0; S.game = doc.game; S.city = S.viewer ? S.game.seats[S.viewer].c : 0;
      newGameReset(); loadDrafts(); S.fxSeen = Math.max(0, (doc.game.fxn || 0) - 30); Saves.rememberRoom(doc.code, { label: 'Last Stand', detail: 'online' }); showGame();
    } else { S.game = doc.game; for (const s in S.vaults) S.vaults[s] = E.vaultSync(S.game, S.vaults[s]); store.set('ls:vault:' + S.game.gid + ':' + ME, seal(S.vaults, S.game.gid)); }
    if (doc.paused && !S.pauseShown) onlinePause(doc); else if (!doc.paused && S.pauseShown) { Saves.closePause(); S.pauseShown = false; }
    takeFx(); refresh(); pump();
  }
  // self-heal: if two writers ever left the room with a different document under the same revision (the "this browser
  // only" rooms can lose a write that way), take the room's copy so nobody waits forever on a seal that isn't there
  setInterval(async () => {
    if (S.mode !== 'online' || !S.room || !S.doc || S.doc.status !== 'play' || S.acting) return;
    let raw = null; try { raw = await adapter.get(((window.GAME_CONFIG && window.GAME_CONFIG.prefix) || 'sa') + '-room-' + S.room.code); } catch (e) { return; }
    if (raw && raw.rev === S.doc.rev && raw.writer !== S.doc.writer && raw.game) onDoc(raw);
  }, 3000);
  function onlinePause(doc) { S.pauseShown = true; Saves.pauseSheet({ title: 'Paused', text: `${esc((doc.seats.find(s => s.cid === doc.paused.by) || {}).name || 'Someone')} paused the war.`, resume: () => S.room.edit(d => { d.paused = null; }), quit: () => { showTitle(); }, quitLabel: 'To the title' }); }

  // ================= who controls what =================
  const seatIsBotHere = s => { const p = S.game.seats[s]; if (!p.bot) return false; if (S.mode !== 'online') return true; return S.doc && S.doc.host === ME; };
  const seatIsMine = s => { const p = S.game.seats[s]; if (p.bot) return false; if (S.mode !== 'online') return true; const me = S.doc && S.doc.seats.find(q => q.cid === ME); return !!me && me.seat === s; };
  const vaultOf = s => S.vaults[s] || null;
  function commitHere(s, a, pend) {
    if (pend && S.vaults[s]) S.vaults[s] = Object.assign({}, S.vaults[s], { pend });
    if (S.mode === 'online') {
      return S.room.edit(d => { if (!d.game || E.check(d.game, s, a)) return false; d.game = E.apply(d.game, s, a); }).then(ok => { if (!ok) return false; return true; });
    }
    const err = E.check(S.game, s, a); if (err) { toast(err, 'bad'); return Promise.resolve(false); }
    S.game = E.apply(S.game, s, a);
    for (const k in S.vaults) S.vaults[k] = E.vaultSync(S.game, S.vaults[k]);
    saveLocal(); takeFx(); refresh();
    return Promise.resolve(true);
  }
  async function commit(s, a, pend) {
    if (S.acting) return false; S.acting = true;
    try { return await commitHere(s, a, pend); } finally { S.acting = false; setTimeout(pump, 30); }
  }
  // what a seat on this device does now without a person deciding: bots act; a person's opening, answer and audit are
  // automatic (they follow from what was sealed, or from the vault)
  function actFor(s) {
    const st = S.game, w = st.wait; if (!w || !w.who.includes(s)) return null;
    if (seatIsBotHere(s)) return B.decide(st, s, vaultOf(s));
    if (!seatIsMine(s)) return null;
    if (w.kind === 'answer' || w.kind === 'audit') return vaultOf(s) ? B.decide(st, s, vaultOf(s)) : null;
    if (w.opening && w.open[s] == null) { const d = draftOf(s, w.kind); if (d && d.sealed) return { a: { t: 'open', plan: d.plan, salt: d.salt }, pend: d.pend || null }; }
    // sealed here but the plan is gone (another device, or storage cleared): take the seal back so it can be planned again
    if (!w.opening && w.seal[s] != null && !(draftOf(s, w.kind) || {}).sealed) return { a: { t: 'unseal' } };
    // sealed here but the seal never reached the room (a lost write): send the same seal again
    if (!w.opening && w.seal[s] == null) { const d = draftOf(s, w.kind); if (d && d.sealed && d.plan) return { a: { t: 'seal', h: E.simHash(d.plan, d.salt) } }; }
    return null;
  }
  function pump() {
    clearTimeout(S.botT);
    if (!S.game || S.paused || (S.doc && S.doc.paused) || S.acting) return;
    if (S.game.phase !== 'play') { if (!S.playing) gameOver(); return; }
    if (S.playing) { S.botT = setTimeout(pump, 200); return; }
    for (const s of E.actors(S.game)) {
      const d = actFor(s); if (!d) continue;
      const delay = seatIsBotHere(s) && (S.game.wait.kind === 'place' || S.game.wait.kind === 'plan') && !S.game.wait.opening ? (S.fast ? 60 : 380) : 40;
      S.botT = setTimeout(() => { if (S.acting || S.playing) return pump(); const d2 = actFor(s); if (d2) commit(s, d2.a, d2.pend); }, delay);
      return;
    }
    maybeCurtain();
  }
  // the pass-the-device curtain: a person's secret step on a shared device
  function maybeCurtain() {
    if (S.mode !== 'pass') return;
    const st = S.game, w = st.wait; if (!w || (w.kind !== 'place' && w.kind !== 'plan') || w.opening) return;
    const people = w.who.filter(s => seatIsMine(s) && w.seal[s] == null);
    if (!people.length) return;
    const key = st.round + ':' + w.kind + ':' + people[0];
    if (people.includes(S.viewer) && S.curtainOK === key) return;
    if (S.curtainFor === key) return; S.curtainFor = key;
    const s = people[0], p = st.seats[s];
    const o = overlay(`<div class="sheet"><h2>Pass the device</h2><p>To <b>${esc(p.name)}</b> (${s === HUMAN ? 'the resistance' : 'alien city ' + s}). ${w.kind === 'place' ? 'Placing' : 'Planning'} is secret: everyone else, look away.</p><div class="ends"><button class="btn go" id="cOk">I'm ${esc(p.name)}: show me</button></div></div>`, 'curtain');
    o.querySelector('#cOk').onclick = () => { closeOverlay(o); S.viewer = s; S.curtainOK = key; S.curtainFor = null; S.sel = null; if (s) S.city = st.seats[s].c; refresh(); };
  }

  // ================= drafts: a seat's plan before it is sealed =================
  const draftKey = (s, kind) => S.game.gid + ':' + S.game.round + ':' + kind + ':' + s;
  function draftOf(s, kind) { return S.drafts[draftKey(s, kind)] || null; }
  function newDraft(s, kind) {
    const k = draftKey(s, kind); if (S.drafts[k]) return S.drafts[k];
    for (const x in S.drafts) if (!x.startsWith(S.game.gid + ':' + S.game.round + ':')) delete S.drafts[x];
    const d = { kind, salt: randKey(), sealed: false };
    if (s === HUMAN) d.plan = kind === 'place' ? { place: [] } : { orders: [] };
    else d.ch = kind === 'place' ? { place: [], nodeAt: [] } : { moves: [] };
    S.drafts[k] = d; return d;
  }
  // build an alien draft's plan from its choices (the same builders as the bots)
  function alienBuild(s, d) {
    const V = vaultOf(s); if (!V) return null;
    const ch = Object.assign({}, d.ch);
    if (d.kind === 'place' && S.game.round > 1 && E.goalMet(S.game, s, R.races[V.race].motive.goal.type)) ch.claim = R.races[V.race].motive.goal.type;
    const out = d.kind === 'place' ? B.buildPlace(S.game, s, V, ch) : B.buildOrders(S.game, s, V, ch);
    return out;
  }
  async function sealDraft(s) {
    const st = S.game, w = st.wait, d = draftOf(s, w.kind); if (!d) return;
    let plan = d.plan, pend = null, salt = d.salt;
    if (s !== HUMAN) { const b = alienBuild(s, d); if (!b) return toast('Your race\'s secrets aren\'t on this device.', 'bad'); plan = b.plan; pend = b.pend; salt = b.salt; }
    const err = w.kind === 'place' ? E.placeError(st, s, plan) : E.planError(st, s, plan);
    if (err) { toast(err, 'bad'); Snd.bad(); return; }
    d.plan = plan; d.pend = pend; d.salt = salt; d.sealed = true; keepDrafts();
    const ok = await commit(s, { t: 'seal', h: E.simHash(plan, salt) });
    if (!ok) d.sealed = false; else { Snd.radio(); S.sel = null; S.placeK = null; S.aMode = null; }
    refresh();
  }
  // online, a sealed plan must survive a reload until it is opened: kept on this device, scrambled like the vaults
  function keepDrafts() { if (S.mode === 'online' && S.game) store.set('ls:drafts:' + S.game.gid + ':' + ME, seal(S.drafts, S.game.gid)); }
  function loadDrafts() { try { const raw = store.get('ls:drafts:' + S.game.gid + ':' + ME, null); if (raw) S.drafts = unseal(raw, S.game.gid); } catch (e) { S.drafts = {}; } }
  async function unsealDraft(s) { const d = draftOf(s, S.game.wait.kind); const ok = await commit(s, { t: 'unseal' }); if (ok && d) d.sealed = false; refresh(); }
  function autoDraft(s) {
    const st = S.game, kind = st.wait.kind, d = newDraft(s, kind);
    if (s === HUMAN) { d.plan = B.humanPlan(st, kind).plan; }
    else { toast('The bot\'s plan is filled in: change anything, then Done.'); const V = vaultOf(s); const pl = B.alienPlan(st, s, V, kind); d.ch = kind === 'place' ? fromPlacePlan(st, s, V, pl) : fromOrdersPlan(st, s, V, pl); }
    refresh();
  }
  // turn a built alien plan back into choices (for the Auto button)
  function fromPlacePlan(st, s, V, pl) {
    const ch = { place: [], nodeAt: [] }, p = pl.plan;
    for (const k of ['surge', 'disguise', 'pen', 'turn', 'spread', 'site', 'nest', 'wire', 'whisper', 'pod', 'walls']) if (p[k] != null) ch[k] = JSON.parse(JSON.stringify(p[k]));
    if (pl.pend && pl.pend.tap && pl.pend.tap.id != null) ch.tap = pl.pend.tap.id;
    if (pl.pend && pl.pend.nodes) ch.nodeAt = pl.pend.nodes.map(n => n.at);
    if (p.place) ch.place = p.place.map(q => q.slice());
    if (p.uh && pl.pend && pl.pend.units) { const old = new Set(V.units.map(q => q.vid)); const m = new Map(); for (const q of pl.pend.units) if (!old.has(q.vid)) m.set(q.k + ':' + q.at, [q.k, q.at, (m.has(q.k + ':' + q.at) ? m.get(q.k + ':' + q.at)[2] : 0) + 1]); ch.place = [...m.values()]; }
    return ch;
  }
  function fromOrdersPlan(st, s, V, pl) {
    const ch = { moves: [] }, p = pl.plan; if (p.combo) ch.combo = p.combo; if (p.spring) ch.spring = p.spring;
    if (p.orders) for (const o of p.orders) for (const id of o.ids) ch.moves.push({ id, to: o.to, act: o.act });
    if (p.uh && pl.pend) {
      for (const q of pl.pend.units) { const was = V.units.find(v => v.vid === q.vid); if (was && was.at !== q.at) ch.moves.push({ id: q.vid, to: q.at, act: 'move' }); }
      p.strikes.forEach((k, i) => { for (const sk in pl.pend.surf) if (sk.startsWith(`s${st.round}:${i}:`)) ch.moves.push({ id: pl.pend.surf[sk], to: k.to, act: k.act === 'claim' ? 'claim' : 'move' }); });
    }
    return ch;
  }

  // ================= the game screen =================
  function showGame() { $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); fitMap(); refresh(); maybeTour(); }
  function showTitle() { clearTimeout(S.botT); Saves.closePause(); closeOverlay(); if (S.room && S.mode === 'online') { S.room.stop(); S.room = null; } S.game = null; $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); cont.render(); }
  addEventListener('resize', () => { fitMap(); if (S.R3) S.R3.resize(); });
  if (window.ResizeObserver) new ResizeObserver(() => { fitMap(); if (S.R3) S.R3.resize(); }).observe($('#stage'));
  function fitMap() { const st = $('#stage').getBoundingClientRect(), m = $('#map'); const sz = Math.max(120, Math.min(st.width, st.height) - 4); m.style.width = sz + 'px'; m.style.height = sz + 'px'; }
  function refresh() {
    if (!S.game) return;
    renderTop(); renderMap(); renderDock(); renderLog(); fitMap();
    if (S.view === '3d' && S.R3) S.R3.set(S.game, S.city, viewInfo());
  }
  const cityName = c => E.CITY(S.game, c).name;
  function renderTop() {
    const st = S.game;
    $('#round').textContent = st.round; $('#clockLbl').textContent = innerWidth <= 640 ? 'R' + st.round + ' · clock' : 'Clock';
    const clk = $('#clock'), was = clk.textContent; clk.textContent = st.clock; if (was && was !== String(st.clock)) { const b = $('#clockBox'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    const box = $('#cityTabs'); box.innerHTML = '';
    st.cities.forEach((cs, c) => {
      const C = E.CITY(st, c), b = el('button', 'ctab ' + (cs.status !== 'fight' ? cs.status : ''), `${C.short}<small>${cs.status === 'fallen' ? 'fallen' : cs.status === 'freed' ? 'free' : 'grip ' + cs.grip}</small>${E.cutOff(st, c) && cs.status === 'fight' ? '<span class="cut" title="Cut off">✂</span>' : ''}${cs.dark && cs.status === 'fight' ? '<span class="cut" title="Dark">🌑</span>' : ''}${E.enraged(st, cs.seat) && cs.status === 'fight' ? '<span class="cut" title="Enraged">😠</span>' : ''}`);
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', !S.overview && S.city === c); b.setAttribute('aria-label', `${C.name}${cs.status !== 'fight' ? ' (' + cs.status + ')' : ''}${E.cutOff(st, c) ? ', cut off' : ''}${cs.dark ? ', dark' : ''}`);
      b.onclick = () => { S.city = c; S.overview = false; S.sel = null; hideCard(); closeOverlay(); refresh(); };
      box.appendChild(b);
    });
    const ov = el('button', 'ctab', '◎<small>all</small>'); ov.setAttribute('aria-label', 'Overview of the three cities'); ov.onclick = () => overview(); box.appendChild(ov);
    $('#viewBtn').textContent = S.view === '3d' ? '2D' : '3D';
  }

  // ---------- what the viewer may see ----------
  function viewInfo() {
    const st = S.game, c = S.city, C = E.CITY(st, c);
    const labels = C.spaces.map((p, x) => ({ t: esc(p.n + ' ' + p.name), sub: st.cities[c].sp[x].t !== 'ok' ? esc(terrainName(st, c, x)) : '' }));
    return { viewer: S.viewer, vault: S.viewer ? vaultOf(S.viewer) : null, labels };
  }
  // how the viewer sees seat s's units in city c: marks only, or its race once known
  function looks(st, c, s) {
    const seat = st.seats[s], sig = R.MARKS.sig.find(m => m.id === seat.mark.sig) || {}, out = { sig: seat.mark.sig, col: sig.col, mk: seat.mark, who: sig.who };
    let race = null;
    if (S.viewer === s && vaultOf(s)) race = vaultOf(s).race;
    else if (S.viewer > 0 && vaultOf(S.viewer)) race = (vaultOf(S.viewer).allies || {})[s] || null;
    else { const e = (st.guide[c] || {})[s]; if (e && e.id) race = e.id; }
    if (race) { const D = R.races[race]; out.race = race; out.raceCol = shade(D.color, 0.45); out.glow = D.glow || D.color; out.name = D.name; }
    out.disguised = st.disg[s] === st.round && !(S.viewer === s) && !race;
    return out;
  }
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
  function unitName(st, c, u) { if (u.o === HUMAN) return R.UNIT.human[u.k][u.n > 1 ? 'name' : 'one']; const L = looks(st, c, u.o); return L.race ? R.races[L.race].units[u.k][u.n > 1 ? 'name' : 'one'] : `${L.who} ${R.UNIT.alien[u.k].one}`; }

  // ---------- the 2D map ----------
  const P = (st, c, x) => E.CITY(st, c).spaces[x];
  const VB = [-4, -4, 108, 108], toPct = (v, i) => ((v - VB[i]) / VB[2]) * 100;
  function renderMap() {
    const st = S.game, c = S.city, C = E.CITY(st, c), cs = st.cities[c], ui = mapUI(st, c);
    const seat = cs.seat, hiddenRace = st.seats[seat].hidden && S.viewer !== seat;
    let svg = `<svg viewBox="${VB.join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(C.name)}">`;
    svg += `<defs><pattern id="rub" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#5a4a3a"/><circle cx="1" cy="1" r=".6" fill="#8a7458"/><circle cx="2.3" cy="2.2" r=".45" fill="#3a2e24"/></pattern><pattern id="shl" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#3a3d44"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#55585f" stroke-width=".7"/></pattern><pattern id="pen" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#4a3418"/><line x1="1" y1="0" x2="1" y2="2" stroke="#e0913a" stroke-width=".55"/></pattern><pattern id="nst" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#3d4a1c"/><circle cx="1" cy="1.1" r=".9" fill="#9bc23a" opacity=".75"/><circle cx="2.4" cy="2.4" r=".55" fill="#d9ff8a" opacity=".6"/></pattern><pattern id="sco" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><rect width="2.6" height="2.6" fill="#1c1714"/><circle cx="1.3" cy="1.3" r=".35" fill="#ff7a2a" opacity=".55"/></pattern><pattern id="wir" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#15303d"/><path d="M0 2 h1.5 v-1.5 h2.5 M2 4 v-1 h2" stroke="#5fd0ff" stroke-width=".35" fill="none"/><circle cx="1.5" cy="2" r=".35" fill="#e6f8ff"/></pattern><pattern id="stp" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="2.4" height="2.4" fill="#2e3a3c"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#3fb6a8" stroke-width=".5" opacity=".7"/></pattern><pattern id="pod" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#3a1430"/><circle cx="1.1" cy="1.2" r=".95" fill="#a8326e"/><circle cx="2.9" cy="1.5" r=".85" fill="#c2457f"/><circle cx="2" cy="3" r=".95" fill="#a8326e"/><circle cx=".8" cy=".9" r=".3" fill="#ffd6ea" opacity=".8"/><circle cx="2.6" cy="1.2" r=".25" fill="#ffd6ea" opacity=".8"/><circle cx="1.7" cy="2.7" r=".3" fill="#ffd6ea" opacity=".8"/></pattern><radialGradient id="fireg"><stop offset="0" stop-color="#ffd27a"/><stop offset=".6" stop-color="#ff6a2a"/><stop offset="1" stop-color="#7a1a0a"/></radialGradient><radialGradient id="fogg"><stop offset="0" stop-color="#1c1530" stop-opacity=".96"/><stop offset=".65" stop-color="#2a2140" stop-opacity=".75"/><stop offset="1" stop-color="#2a2140" stop-opacity="0"/></radialGradient></defs>`;
    svg += `<rect x="-4" y="-4" width="108" height="108" fill="${C.ground || '#55604a'}" opacity=".55"/>`;
    for (const poly of C.water || []) svg += `<polygon points="${poly.map(p => p.join(',')).join(' ')}" fill="#1a3a5a" opacity=".85"/>`;
    // districts
    C.districts.forEach((name, i) => { const sp = C.byDistrict[i].map(x => C.spaces[x]); if (!sp.length) return; const cx = sp.reduce((a, p) => a + p.x, 0) / sp.length, cy = sp.reduce((a, p) => a + p.y, 0) / sp.length; svg += `<text x="${cx}" y="${cy + 1}" font-size="11" text-anchor="middle" fill="#fff" opacity=".06" font-family="Saira Stencil One,sans-serif">${i + 1}</text>`; });
    // roads
    C.edges.forEach((e, i) => {
      const a = C.spaces[e.a], b = C.spaces[e.b], cut = cs.cut[i];
      const col = e.t === 'tunnel' ? '#8a6a4a' : e.t === 'ferry' ? '#6ab0e0' : '#c9c2b0', dash = e.t === 'tunnel' ? '1.4 1.2' : e.t === 'ferry' ? '.8 1' : '';
      svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${cut ? '#7a3a30' : col}" stroke-width="${e.t === 'road' ? 1.3 : 0.9}" stroke-dasharray="${cut ? '2 1.6' : dash}" opacity="${cut ? 0.7 : 0.8}"/>`;
      if (cut) { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; svg += `<g transform="translate(${mx} ${my})"><circle r="2" fill="#2a1a14" stroke="#d8433a" stroke-width=".5"/><path d="M-1 -1 L1 1 M1 -1 L-1 1" stroke="#d8433a" stroke-width=".5"/></g>`; }
    });
    // walls across roads (pale ridged stone, edged in its builder's colour); once a race has started walling the roads
    // into the tower and the gateways, the ones still open show as slots
    const ringOn = C.ring.some(i => (cs.wall || [])[i] != null);
    C.edges.forEach((e, i) => {
      const a = C.spaces[e.a], b = C.spaces[e.b], o = (cs.wall || [])[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, half = Math.max(1.2, Math.min(3.4, d / 2 - 6.4)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
      const x1 = mx - ux * half, y1 = my - uy * half, x2 = mx + ux * half, y2 = my + uy * half;
      if (o != null) { const L = looks(st, c, o), hot = S.flashE && S.flashE[c + ':' + i]; svg += `<g pointer-events="none" class="wall${hot ? ' fx-ring' : ''}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#0b111b" stroke-width="3.6" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e9dfc4" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1.5 .45"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${L.col || '#b9b0a2'}" stroke-width=".55"/>${hot ? `<circle cx="${mx}" cy="${my}" r="3.6" fill="none" stroke="#ffd27a" stroke-width=".7"/>` : ''}</g>`; }
      else if (ringOn && C.ring.includes(i) && !cs.cut[i]) svg += `<line x1="${mx - uy * 1.8}" y1="${my + ux * 1.8}" x2="${mx + uy * 1.8}" y2="${my - ux * 1.8}" stroke="#e9dfc4" stroke-width=".55" stroke-dasharray=".6 .5" opacity=".75" pointer-events="none"/>`;
    });
    // gateway arrows to the other cities
    for (const L of st.lines) { if (L.a !== c && L.b !== c) continue; const g = C.gw[L.t]; if (g == null) continue; const p = C.spaces[g], other = L.a === c ? L.b : L.a, dx = p.x > 50 ? 1 : -1, open = E.lineOpen(st, L, c); svg += `<g opacity=".85"><path d="M${p.x + dx * 6.5} ${p.y} l${dx * 4} 0" stroke="${L.blown ? '#d8433a' : open ? '#ffd27a' : '#8d9bb0'}" stroke-width="1" marker-end=""/><text x="${p.x + dx * 7}" y="${p.y - 2.2}" font-size="2.3" fill="${open ? '#ffd27a' : '#8d9bb0'}" text-anchor="${dx > 0 ? 'start' : 'end'}" font-family="Barlow Condensed,sans-serif">${L.blown ? '✕ ' : ''}${L.t === 'hwy' ? 'hwy' : 'rail'} to ${esc(E.CITY(st, other).short)}</text></g>`; }
    // spaces
    for (let x = 0; x < C.spaces.length; x++) {
      const p = C.spaces[x], sp = cs.sp[x], t = sp.t;
      const own = sp.own === HUMAN ? '#1d4f7a' : E.isAlien(sp.own) ? shade(looks(st, c, sp.own).col || '#888', 0.45) : '#2a3140';
      const ring = sp.own === HUMAN ? A.HUM : E.isAlien(sp.own) ? looks(st, c, sp.own).col : '#8d9bb0';
      const fill = t === 'rubble' ? 'url(#rub)' : t === 'shell' ? (sp.tc === 'stripped' ? 'url(#stp)' : 'url(#shl)') : t === 'pen' ? 'url(#pen)' : t === 'fire' ? 'url(#fireg)' : t === 'nest' ? 'url(#nst)' : t === 'scorched' ? 'url(#sco)' : t === 'wired' ? 'url(#wir)' : t === 'spire' ? shade('#3fb6a8', 0.4) : t === 'pod' ? 'url(#pod)' : own;
      const flash = S.flash[c + ':' + x];
      svg += `<g data-x="${x}" style="cursor:pointer" role="button" aria-label="${esc(p.n + ' ' + p.name)}">`;
      svg += `<circle cx="${p.x}" cy="${p.y}" r="6.6" fill="rgba(0,0,0,.001)"/>`;
      svg += `<circle cx="${p.x}" cy="${p.y}" r="5.6" fill="${fill}" stroke="${ring}" stroke-width="${sp.own != null ? 0.9 : 0.5}" ${t === 'fire' ? 'class="fx-fire"' : ''}/>`;
      if (t === 'growth') { const L = sp.go != null ? looks(st, c, sp.go) : {}; svg += `<g stroke="${L.col || '#8a6cff'}" stroke-width=".55" fill="none" opacity=".9"><path d="M${p.x - 4} ${p.y + 3} q2 -4 4 -1 q2 3 4 -2"/><path d="M${p.x - 3} ${p.y - 3} q3 2 6 0"/><circle cx="${p.x + 3}" cy="${p.y + 2}" r=".8"/></g>`; }
      if (t === 'caved') svg += `<path d="M${p.x - 3} ${p.y - 2} l2 2 l-1 2 l3 1" stroke="#0b111b" stroke-width=".8" fill="none"/>`;
      svg += `<g transform="translate(${p.x} ${p.y}) scale(.62)" color="#f4efe2" opacity="${t === 'rubble' || t === 'shell' ? 0.55 : 0.95}">${A.kindIcon(p.kind)}</g>`;
      svg += `<text x="${p.x - 5.6}" y="${p.y - 4.8}" font-size="2.8" font-weight="800" fill="#ffd27a" font-family="Barlow Condensed,sans-serif">${p.n}</text>`;
      svg += `<text x="${p.x}" y="${p.y + 8.6}" font-size="2.5" text-anchor="middle" fill="#e8eef6" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0b111b" stroke-width=".6">${esc(p.name)}${t !== 'ok' ? ' · ' + esc(terrainName(st, c, x)) : ''}</text>`;
      if (sp.civ) svg += `<text x="${p.x + 4.6}" y="${p.y + 5.4}" font-size="2.6" fill="#fff" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0b111b" stroke-width=".6">👥${sp.civ}</text>`;
      if (sp.pris) svg += `<text x="${p.x - 7.6}" y="${p.y + 5.4}" font-size="2.6" fill="#ffd08a" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0b111b" stroke-width=".6">⛓${sp.pris}</text>`;
      if (sp.bar) svg += `<text x="${p.x + 3.4}" y="${p.y - 3.6}" font-size="3">🚧</text>`;
      if (sp.rig) svg += `<text x="${p.x + 3.4}" y="${p.y - 3.6}" font-size="3">💣</text>`;
      if (p.kind === 'relay' && cs.tower === 'gone') svg += `<text x="${p.x - 2}" y="${p.y - 4}" font-size="3" fill="#d8433a">✕</text>`;
      if (flash) svg += `<circle cx="${p.x}" cy="${p.y}" r="6" fill="${flash.col}" class="${flash.cls}" opacity=".8"/>`;
      if (ui.hi[x]) svg += `<circle cx="${p.x}" cy="${p.y}" r="7.2" fill="none" stroke="${ui.hi[x]}" stroke-width=".9" stroke-dasharray="2 1.2" class="sel-ring"/>`;
      if (S.sel && S.sel.c === c && S.sel.at === x) svg += `<circle cx="${p.x}" cy="${p.y}" r="7.6" fill="none" stroke="#ffd27a" stroke-width="1.4"/>`;
      if (S.beat && S.beat.c === c && S.beat.at === x) svg += `<circle cx="${p.x}" cy="${p.y}" r="9" fill="none" stroke="#ff5a4a" stroke-width="1.2" class="fx-ring"/>`;
      svg += `</g>`;
    }
    // link nodes the viewer knows: found ones (everyone), and its own (an alien viewer)
    const sseat = st.seats[seat];
    for (const n of sseat.nk) { const p = C.spaces[n.at], L = looks(st, c, seat), dead = sseat.nd[n.i]; svg += `<g transform="translate(${p.x + 5} ${p.y - 5})" opacity="${dead ? 0.45 : 1}">${A.node(L.race || 'plain', dead ? '#777' : L.col)}${dead ? '<path d="M-3 -3 L3 3" stroke="#d8433a" stroke-width=".8"/>' : ''}</g>`; }
    if (S.viewer === seat && vaultOf(seat)) for (const [i, n] of vaultOf(seat).nodes.entries()) if (!sseat.nk.some(k => k.i === i)) { const p = C.spaces[n.at]; svg += `<g transform="translate(${p.x + 5} ${p.y - 5})" opacity="${sseat.nd[i] ? 0.4 : 0.95}">${A.node(vaultOf(seat).race, R.races[vaultOf(seat).race].glow)}<circle r="4.2" fill="none" stroke="#fff" stroke-width=".3" stroke-dasharray="1 1"/></g>`; }
    // stage 2: the Spire rising on its site, the haulers on the roads, the signal holding your gear, a dark city
    for (let s2 = 1; s2 < st.seats.length; s2++) { const o = st.seats[s2]; if (o.c !== c || o.site == null) continue; const p = C.spaces[o.site]; if (cs.sp[o.site].t !== 'spire') continue; svg += `<g transform="translate(${p.x} ${p.y - 0.6}) scale(.72)" pointer-events="none">${A.spire(E.spireStage(st, s2), '#9ff2e4')}</g>`; }
    const hn = {}; for (const h of st.hauls || []) if (h.c === c) { const p = C.spaces[h.at], i = hn[h.at] = (hn[h.at] || 0) + 1; svg += `<g transform="translate(${p.x - 5.4} ${p.y - 6.8 - (i - 1) * 3.2}) scale(.8)" pointer-events="none" class="haul">${A.hauler('#9ff2e4', h.n)}</g>`; }
    for (const u of st.u) if (u.hj && u.c === c) { const p = C.spaces[u.at], src = u.hj.src, q = typeof src === 'number' ? (st.u.find(v => v.id === src) || {}).at : src === 'tower' ? C.relay : typeof src === 'string' ? +src.slice(1) : null; if (q != null && C.spaces[q]) { const a2 = C.spaces[q]; svg += `<line x1="${a2.x}" y1="${a2.y}" x2="${p.x}" y2="${p.y}" stroke="${A.TELL}" stroke-width=".55" stroke-dasharray=".8 1" opacity=".8" pointer-events="none"/>`; } }
    // captives held on a countdown (the countdown is public pressure; who is inside shows only where you can see)
    { const by = {}, seeSet = hiddenRace ? new Set(E.revealSet(st, c)) : null; for (const k of st.caps || []) if (k.c === c) (by[k.at] = by[k.at] || []).push(k);
      // one badge a space: everyone held there, and the soonest countdown (the info card lists each group)
      for (const at in by) { const p = C.spaces[at], n = by[at].reduce((m, k) => m + k.n, 0), left = Math.min(...by[at].map(k => capLeft(st, k))), fog = seeSet && !seeSet.has(+at); svg += `<g transform="translate(${p.x} ${p.y - 9.4})" pointer-events="none" class="cap${left <= 1 ? ' last' : ''}"><rect x="-6.4" y="-2.5" width="12.8" height="3.7" rx="1.2" fill="${left <= 1 ? '#5a0f1c' : '#2a0f22'}" stroke="${left <= 1 ? '#ff5a4a' : '#ff9ccf'}" stroke-width=".4"/><text x="0" y=".35" font-size="2.6" text-anchor="middle" fill="#ffe0f0" font-weight="800" font-family="Barlow Condensed,sans-serif">${fog ? '' : `${n}👤 `}⏳${left}</text></g>`; } }
    // the city's alien race: enraged, and how far its walls around your tower and gateways have got
    { const rw = E.ringWalls(st, seat), foot = []; if (E.enraged(st, seat)) foot.push('😠 ENRAGED'); if (rw) foot.push(`🧱 WALLS UP: ${rw} / ${E.wallNeed(st, c)} NEEDED`);
      if (foot.length && cs.status === 'fight') svg += `<text x="50" y="102.6" font-size="3.2" text-anchor="middle" fill="${E.enraged(st, seat) ? '#ff8a7a' : '#e9dfc4'}" font-family="Barlow Condensed,sans-serif" font-weight="700" letter-spacing=".25" paint-order="stroke" stroke="#0b111b" stroke-width=".8" pointer-events="none">${foot.join('  ·  ')}</text>`; }
    if (cs.dark) svg += `<rect x="-4" y="-4" width="108" height="108" fill="#05070d" opacity=".38" pointer-events="none"/><text x="50" y="3" font-size="3.6" text-anchor="middle" fill="#c9d3df" font-family="Barlow Condensed,sans-serif" letter-spacing=".3">🌑 DARK: NO RADIO, NO SIGNAL</text>`;
    // traces: where the hidden ones struck this round
    for (const t of st.trace) if (t.c === c) { const p = C.spaces[t.at]; svg += `<circle cx="${p.x}" cy="${p.y}" r="7" fill="none" stroke="#c7b8ff" stroke-width=".7" class="trace"/>`; }
    // the reveal's arrows
    if (S.arrows && S.arrows.c === c) for (const m of S.arrows.list) { const a = C.spaces[m.from], b = C.spaces[m.to]; if (!a || !b) continue; const col = m.o === HUMAN ? '#4fb3ff' : m.o === -1 ? '#9ff2e4' : '#ff7a6a'; svg += `<line x1="${a.x}" y1="${a.y}" x2="${a.x + (b.x - a.x) * 0.8}" y2="${a.y + (b.y - a.y) * 0.8}" stroke="${col}" stroke-width=".9" opacity=".85" stroke-linecap="round"/><circle cx="${a.x + (b.x - a.x) * 0.8}" cy="${a.y + (b.y - a.y) * 0.8}" r="1" fill="${col}"/>`; }
    // the viewer's own planned orders
    for (const o of ui.orders) { const a = C.spaces[o.from], b = C.spaces[o.to]; if (!a || !b || o.from === o.to) continue; svg += `<line x1="${a.x}" y1="${a.y}" x2="${a.x + (b.x - a.x) * 0.82}" y2="${a.y + (b.y - a.y) * 0.82}" stroke="${o.col}" stroke-width="1.1" stroke-dasharray="1.6 .8" stroke-linecap="round"/><circle cx="${a.x + (b.x - a.x) * 0.82}" cy="${a.y + (b.y - a.y) * 0.82}" r="1.2" fill="${o.col}"/>`; }
    // fog over a hidden race's city (for anyone but that race): lifted over what is revealed
    if (hiddenRace && cs.status === 'fight') {
      const see = new Set(E.revealSet(st, c));
      for (let x = 0; x < C.spaces.length; x++) { if (see.has(x) && !S.fogLift[c + ':' + x]) continue; const p = C.spaces[x]; const lifting = S.fogLift[c + ':' + x]; svg += `<circle cx="${p.x}" cy="${p.y}" r="10" fill="url(#fogg)" class="fog${lifting === 2 ? ' lift' : ''}" pointer-events="none"/>`; }
    }
    svg += '</svg>';
    $('#svgBox').innerHTML = svg;
    $('#svgBox').querySelectorAll('[data-x]').forEach(g => {
      const x = +g.dataset.x;
      g.addEventListener('click', () => onTap(x));
      g.addEventListener('contextmenu', e => { e.preventDefault(); showCard(x); });
      let lp = null; g.addEventListener('touchstart', () => { lp = setTimeout(() => { lp = 'done'; showCard(x); }, 520); }, { passive: true }); g.addEventListener('touchend', e => { if (lp === 'done') e.preventDefault(); clearTimeout(lp); lp = null; });
      g.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches) showCard(x, true); }); g.addEventListener('mouseleave', () => { if (S.hover === x) hideCard(); });
    });
    renderTokens(st, c);
  }
  // rounds left before captives are shipped off (counting this one: 1 means at the end of this round)
  const capLeft = (st, k) => k.due + (E.knowledge(st, k.c, k.s).weak === 'pods' ? 1 : 0) - st.round + 1;
  function terrainName(st, c, x) {
    const sp = st.cities[c].sp[x];
    if (sp.t === 'growth' && sp.go != null) { const L = looks(st, c, sp.go); return L.race && R.races[L.race].growth ? R.TERRAIN_CAUSE[R.races[L.race].growth] || 'Alien growth' : 'Alien growth'; }
    if (sp.tc && R.TERRAIN_CAUSE[sp.tc] && sp.t !== 'fire') return R.TERRAIN_CAUSE[sp.tc];
    return R.TERRAIN[sp.t].name;
  }
  // unit counters, one per side and type on each space; keyed so a group slides when it moves
  function renderTokens(st, c) {
    const C = E.CITY(st, c), layer = $('#tokens'), keep = new Set();
    const groups = new Map();
    const add = (key, at, o, k, n, cls, look) => { const g = groups.get(key); if (g) { g.n += n; return; } groups.set(key, { key, at, o, k, n, cls, look }); };
    for (const u of st.u) { if (u.c !== c) continue; const key = `${u.o}:${u.k}:${u.at}:${u.vet ? 'v' : ''}${u.turned ? 't' : ''}${u.hj ? 'j' : ''}`; add(key, u.at, u.o, u.k, 1, (u.o === HUMAN && E.hiddenNow(st, u) ? 'hid' : '') + (u.sf ? ' sf' : '') + (u.hj ? ' hj' : ''), u); }
    // last seen: a hidden race's units where the fog lifted this round
    const seen = st.cities[c].seen; if (seen && seen.r === st.round && S.viewer !== seen.s) for (const at in seen.at) for (const v of seen.at[at]) add(`seen:${seen.s}:${v[0]}:${at}`, +at, seen.s, v[0], 1, 'seen');
    // the viewer's own hidden units (only on its own device)
    const sv = st.cities[c].seat; if (S.viewer === sv && vaultOf(sv) && st.seats[sv].hidden) for (const q of vaultOf(sv).units) add(`v:${q.k}:${q.at}`, q.at, sv, q.k, 1, 'vault');
    const typ = g => g.cls.includes('seen') ? 's' : g.cls.includes('vault') ? 'v' : g.cls.includes('hj') ? 'j' : '';
    const per = new Map();
    // beside the space: humans on the left, aliens on the right, stacked; the name stays readable underneath
    const sideN = new Map(); for (const g of groups.values()) { const k = g.at + (g.o === HUMAN ? 'h' : 'a'); sideN.set(k, (sideN.get(k) || 0) + 1); }
    for (const g of groups.values()) { const p = C.spaces[g.at], k = g.at + (g.o === HUMAN ? 'h' : 'a'); const i = per.get(k) || 0; per.set(k, i + 1); const n = sideN.get(k); g.x = p.x + (g.o === HUMAN ? -1 : 1) * (9.6 + (i >= 3 ? 7.5 : 0)); g.y = p.y + ((i % 3) - (Math.min(n, 3) - 1) / 2) * 7.2 - 0.6; }
    // stable keys: the same side and type moving from one space to another keeps its element
    const old = new Map([...layer.children].map(e => [e.dataset.k, e]));
    for (const g of groups.values()) {
      const sk = `${g.o}:${g.k}:${typ(g)}:${g.at}`;
      let e = old.get(sk);
      if (!e) {
        // find an element of the same kind that moved (left behind at another space)
        for (const [k2, e2] of old) { if (keep.has(k2)) continue; const [o2, kk2, t2] = k2.split(':'); if (o2 === String(g.o) && kk2 === g.k && t2 === typ(g) && !groups.has(k2) && ![...groups.values()].some(q => `${q.o}:${q.k}:${typ(q)}:${q.at}` === k2)) { e = e2; old.delete(k2); break; } }
        if (!e) { e = el('div', 'tok'); e.style.left = toPct(g.x, 0) + '%'; e.style.top = toPct(g.y, 1) + '%'; layer.appendChild(e); }
      } else old.delete(sk);
      e.dataset.k = sk; keep.add(sk);
      const L = g.o === HUMAN ? null : looks(st, c, g.o);
      e.className = 'tok ' + g.cls;
      e.style.setProperty('--c', g.o === HUMAN ? A.HUM : g.cls.includes('hj') ? A.TELL : L.col);
      const art = g.o === HUMAN ? A.human(g.k) : g.cls.includes('hj') ? A.hijacked(g.k) : A.alien(g.k, { sig: L.sig, mk: L.mk[g.k], col: L.col, race: L.race, raceCol: L.raceCol, glow: L.glow, disguised: L.disguised && !g.cls.includes('vault') });
      e.innerHTML = art + (g.n > 1 ? g.n : '') + (g.look && g.look.vet ? '★' : '') + (g.look && g.look.turned ? '↺' : '');
      e.title = (g.o === HUMAN ? R.UNIT.human[g.k][g.n > 1 ? 'name' : 'one'] : g.cls.includes('hj') ? `Your ${R.UNIT.human[g.k].one}, hijacked: it follows other orders` : (L.race ? R.races[L.race].units[g.k].name : `${L.who}: ${R.UNIT.alien[g.k].one}`)) + (g.cls.includes('hid') ? ' (hidden)' : '') + (g.cls.includes('seen') ? ' (seen this round)' : '');
      e.setAttribute('aria-label', e.title);
      requestAnimationFrame(() => { e.style.left = toPct(g.x, 0) + '%'; e.style.top = toPct(g.y, 1) + '%'; });
    }
    for (const [k, e] of old) { e.classList.add('dying'); setTimeout(() => e.remove(), 520); }
  }

  // ---------- the map's highlights for the step at hand ----------
  function mapUI(st, c) {
    const ui = { hi: {}, orders: [] }; const w = st.wait, me = S.viewer;
    if (!w || !w.who.includes(me) || w.seal[me] != null || w.opening || S.playing || !seatIsMine(me)) { return addOrders(st, c, ui); }
    if (w.kind === 'place') {
      if (me === HUMAN && S.placeK) { const pool = E.humanPools(st).find(p => p.i === S.placePool); if (pool && (pool.kind !== 'rally' || E.rallyOk(st, c)) && (pool.kind !== 'city' || pool.c === c)) for (const x of E.placeSpots(st, HUMAN, c, pool.kind)) ui.hi[x] = '#7dff9a'; }
      if (me > 0 && st.seats[me].c === c) { const d = draftOf(me, 'place'); if (S.aMode === 'node') E.CITY(st, c).spaces.forEach((p, x) => { if (st.cities[c].sp[x].own !== HUMAN && !E.humansAt(st, c, x).length) ui.hi[x] = '#c7b8ff'; }); else if (S.aMode === 'pen') E.CITY(st, c).spaces.forEach((p, x) => { if (p.kind === 'big' && st.cities[c].sp[x].own === me && st.cities[c].sp[x].t === 'ok') ui.hi[x] = '#e0913a'; }); else if (S.aMode === 'spread') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.spreadError(st, me, x)) ui.hi[x] = '#c7b8ff'; }); else if (S.aMode === 'site') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.siteError(st, me, x)) ui.hi[x] = '#9ff2e4'; }); else if (S.aMode === 'nest') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.nestError(st, me, x)) ui.hi[x] = '#d9ff8a'; }); else if (S.aMode === 'wire') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.wireError(st, me, x)) ui.hi[x] = '#5fd0ff'; }); else if (S.aMode === 'tap') E.CITY(st, c).spaces.forEach((p, x) => { if (E.humansAt(st, c, x).some(u => R.HIJACK.kinds.includes(u.k))) ui.hi[x] = E.hijackSource(st, me, c, x) != null ? '#e6f8ff' : '#6a7686'; }); else if (S.aMode === 'pod') E.CITY(st, c).spaces.forEach((p, x) => { if (!E.podError(st, me, x)) ui.hi[x] = '#ff9ccf'; }); else if (S.aMode === 'wall') { const C = E.CITY(st, c); if (S.wallFrom == null) C.edges.forEach((e, i) => { if (!E.wallError(st, me, i)) { ui.hi[e.a] = '#e9dfc4'; ui.hi[e.b] = '#e9dfc4'; } }); else { ui.hi[S.wallFrom] = '#ffd27a'; C.edges.forEach((e, i) => { if ((e.a === S.wallFrom || e.b === S.wallFrom) && !E.wallError(st, me, i)) ui.hi[e.a === S.wallFrom ? e.b : e.a] = '#e9dfc4'; }); } } else if (S.placeK) for (const x of E.placeSpots(st, me, c)) ui.hi[x] = '#7dff9a'; }
    }
    if (w.kind === 'plan' && S.sel && S.sel.c === c) {
      for (const x of reachFor(st, me, S.sel)) ui.hi[x] = isFoe(st, me, c, x) ? '#ff5a4a' : '#ffffff';
    }
    return addOrders(st, c, ui);
  }
  function addOrders(st, c, ui) {
    const me = S.viewer; if (!st.wait || st.wait.kind !== 'plan' || !seatIsMine(me)) return ui;
    const d = draftOf(me, 'plan'); if (!d) return ui;
    if (me === HUMAN) for (const o of d.plan.orders) { const u = st.u.find(q => q.id === o.ids[0]); if (u && u.c === c && o.to != null && typeof o.to === 'number' && o.act !== 'hwy') ui.orders.push({ from: u.at, to: o.to, col: '#4fb3ff' }); }
    else if (st.seats[me].c === c) for (const m of d.ch.moves) { const u = st.seats[me].hidden ? (vaultOf(me) || { units: [] }).units.find(q => q.vid === m.id) : st.u.find(q => q.id === m.id); if (u) ui.orders.push({ from: u.at, to: m.to, col: '#ff9a6a' }); }
    return ui;
  }
  const isFoe = (st, me, c, x) => me === HUMAN ? E.aliensAt(st, c, x).length > 0 || E.isAlien(st.cities[c].sp[x].own) : E.humansAt(st, c, x).length > 0;
  // the units in the selection (real units, or a hidden race's vault units as stand-ins)
  function selUnits(st, me, sel) {
    if (me > 0 && st.seats[me].hidden) { const V = vaultOf(me); return V ? V.units.filter(q => q.at === sel.at && (!S.selIds || S.selIds.includes(q.vid))).map(q => ({ id: q.vid, o: me, c: sel.c, at: q.at, k: q.k, hp: q.hp, vault: 1 })) : []; }
    return st.u.filter(u => u.o === me && u.c === sel.c && u.at === sel.at && (!S.selIds || S.selIds.includes(u.id)) && !planned(st, me, u.id));
  }
  function planned(st, me, id) { const d = draftOf(me, 'plan'); if (!d) return false; return me === HUMAN ? d.plan.orders.some(o => o.ids.includes(id)) : d.ch.moves.some(m => m.id === id); }
  function reachFor(st, me, sel) { const us = selUnits(st, me, sel); if (!us.length) return []; const C = E.CITY(st, sel.c), out = []; for (let x = 0; x < C.spaces.length; x++) if (x !== sel.at && us.every(u => E.pathFor(st, u, x))) out.push(x); return out; }

  // ---------- taps ----------
  function onTap(x) {
    const st = S.game, c = S.city, me = S.viewer, w = st.wait;
    hideCard();
    if (S.playing) { S.skip = true; return; }
    if (!w || !seatIsMine(me) || !w.who.includes(me) || w.seal[me] != null || w.opening) return showCard(x);
    if (w.kind === 'place') return me === HUMAN ? tapPlaceHuman(st, c, x) : tapPlaceAlien(st, me, c, x);
    if (w.kind === 'plan') return tapPlan(st, me, c, x);
    showCard(x);
  }
  function tapPlaceHuman(st, c, x) {
    if (!S.placeK) return showCard(x);
    const d = newDraft(HUMAN, 'place'), pool = E.humanPools(st).find(p => p.i === S.placePool); if (!pool) return;
    const used = d.plan.place.filter(q => q[4] === pool.i && q[0] === S.placeK).reduce((n, q) => n + q[3], 0);
    if (used >= (pool.u[S.placeK] || 0)) { S.placeK = null; return refresh(); }
    const q = d.plan.place.find(q => q[0] === S.placeK && q[1] === c && q[2] === x && q[4] === pool.i);
    const trial = JSON.parse(JSON.stringify(d.plan)); if (q) trial.place.find(t => t[0] === S.placeK && t[1] === c && t[2] === x && t[4] === pool.i)[3]++; else trial.place.push([S.placeK, c, x, 1, pool.i]);
    const err = E.placeError(st, HUMAN, trial); if (err) { toast(err, 'bad'); Snd.bad(); return; }
    d.plan = trial; Snd.place();
    if (used + 1 >= (pool.u[S.placeK] || 0)) S.placeK = null;
    refresh();
  }
  function tapPlaceAlien(st, me, c, x) {
    if (st.seats[me].c !== c) return showCard(x);
    const d = newDraft(me, 'place');
    if (S.aMode === 'node') { const i = d.ch.nodeAt.indexOf(x); if (i >= 0) d.ch.nodeAt.splice(i, 1); else if (d.ch.nodeAt.length < R.NET.max && st.cities[c].sp[x].own !== HUMAN && !E.humansAt(st, c, x).length) d.ch.nodeAt.push(x); else toast(`Up to ${R.NET.max} nodes, on spaces the humans don't hold.`); return refresh(); }
    if (S.aMode === 'pen') { const sp = st.cities[c].sp[x]; if (P(st, c, x).kind !== 'big' || sp.own !== me || sp.t !== 'ok') return toast('Wall in a big building you hold.', 'bad'); d.ch.pen = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'spread') { const e = E.spreadError(st, me, x); if (e) return toast(e, 'bad'); d.ch.spread = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'site') { const e = E.siteError(st, me, x); if (e) return toast(e, 'bad'); d.ch.site = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'nest') { const e = E.nestError(st, me, x); if (e) return toast(e, 'bad'); d.ch.nest = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'wire') { const e = E.wireError(st, me, x); if (e) return toast(e, 'bad'); d.ch.wire = x; S.aMode = null; return refresh(); }
    if (S.aMode === 'tap') { const g = E.humansAt(st, c, x).filter(u => R.HIJACK.kinds.includes(u.k)); if (!g.length) return toast('Tap a space with one of their Technicals or Scouts.', 'bad'); if (!E.signalOn(st, c)) return toast('The city is dark: no signal reaches anything.', 'bad'); d.ch.tap = g.sort((a, b) => (b.k === 'h') - (a.k === 'h') || a.id - b.id)[0].id; S.aMode = null; toast('A sleeper: their gear will listen to you. Spring it in a later round, while a shell or a wired block is next to it.'); return refresh(); }
    if (S.aMode === 'pod') { const e = E.podError(st, me, x); if (e) return toast(e, 'bad'); d.ch.pod = x; S.aMode = null; toast('A pod grows there this round: the people you take are held in your nearest pod.'); return refresh(); }
    if (S.aMode === 'wall') {
      // two taps: one end of the road, then the other
      const C = E.CITY(st, c), D = R.races[vaultOf(me).race], room = wallRoom(st, me, D); d.ch.walls = d.ch.walls || [];
      if (S.wallFrom == null || S.wallFrom === x) { if (S.wallFrom === x) { S.wallFrom = null; return refresh(); } if (!C.edges.some((e, i) => (e.a === x || e.b === x) && !E.wallError(st, me, i))) return toast('No road from there can be walled (you must hold the space or stand on it, with no humans there).', 'bad'); S.wallFrom = x; return refresh(); }
      const ei = C.edges.findIndex(e => (e.a === S.wallFrom && e.b === x) || (e.b === S.wallFrom && e.a === x)); S.wallFrom = null;
      if (ei < 0) { toast('Pick a space next to the first one: the wall goes across the road between them.', 'bad'); return refresh(); }
      const j = d.ch.walls.indexOf(ei); if (j >= 0) { d.ch.walls.splice(j, 1); return refresh(); }
      const e = E.wallError(st, me, ei); if (e) { toast(e, 'bad'); return refresh(); }
      if (d.ch.walls.length >= room) { toast(`Your race can build ${room} more wall${room === 1 ? '' : 's'} this round.`, 'bad'); return refresh(); }
      d.ch.walls.push(ei); Snd.build(); if (d.ch.walls.length >= room) S.aMode = null; return refresh();
    }
    if (!S.placeK) return showCard(x);
    if (!E.placeSpots(st, me, c).includes(x)) return toast('Land at a big building or a space you hold, where no humans are.', 'bad');
    const want = landWant(st, me, d), have = d.ch.place.filter(q => q[0] === S.placeK).reduce((n, q) => n + q[2], 0);
    if (have >= (want[S.placeK] || 0)) { S.placeK = null; return refresh(); }
    const q = d.ch.place.find(q => q[0] === S.placeK && q[1] === x); if (q) q[2]++; else d.ch.place.push([S.placeK, x, 1]);
    Snd.place(); if (have + 1 >= (want[S.placeK] || 0)) S.placeK = null; refresh();
  }
  // how many walls this race may still build this round (its own limits; the audit checks them)
  function wallRoom(st, me, D) { const WL = D.walls || R.WALL.race, built = (st.seats[me].wb || []).reduce((n, w) => n + w.n, 0); return Math.max(0, Math.min(WL.round, R.WALL.perRound, WL.war - built)); }
  function landWant(st, me, d) { const card = st.cards.land[me], w = Object.assign({ g: 0, h: 0, f: 0 }, card ? card.u : {}); w.g += d.ch.surge || 0; return w; }
  function tapPlan(st, me, c, x) {
    const mineHere = me === HUMAN ? E.humansAt(st, c, x).filter(u => !planned(st, me, u.id)) : st.seats[me].hidden ? ((vaultOf(me) || { units: [] }).units.filter(q => q.at === x && !planned(st, me, q.vid))) : E.aliensAt(st, c, x).filter(u => u.o === me && !planned(st, me, u.id));
    if (S.sel && S.sel.c === c && S.sel.at !== x) {
      const us = selUnits(st, me, S.sel);
      if (us.length && us.every(u => E.pathFor(st, u, x))) return addMove(st, me, us, x);
      // some of them can get there: those go, the rest stay picked (trucks and drones move differently from fighters)
      const can = us.filter(u => E.pathFor(st, u, x));
      if (can.length) { const left = us.filter(u => !can.includes(u)); toast(`${left.length} can't reach ${P(st, c, x).name} this round: they stay.`); return addMove(st, me, can, x); }
      if (!mineHere.length) { const u = us[0]; toast(u ? whyMove(st, u, x) : 'Pick your units first.', 'bad'); Snd.bad(); return; }
    }
    if (mineHere.length) { S.sel = { c, at: x }; S.selIds = null; Snd.pick(); return refresh(); }
    S.sel = null; showCard(x); refresh();
  }
  function whyMove(st, u, x) { const p = P(st, u.c, x); if (!E.T(st, u.c, x).enter) return `${p.name} is burning: nobody goes in this round.`; return `${E.UT(u).name} can't reach ${p.name} this round (too far, a cut road, or enemies in the way).`; }
  function addMove(st, me, us, to) {
    const c = S.sel.c;
    if (me === HUMAN) { const d = newDraft(HUMAN, 'plan'); const o = { ids: us.map(u => u.id), to, act: 'move' }; const e = E.orderError(st, HUMAN, o, new Set(d.plan.orders.flatMap(q => q.ids))); if (e) return toast(e, 'bad'); d.plan.orders.push(o); }
    else {
      const d = newDraft(me, 'plan'), D = R.races[vaultOf(me).race], p = P(st, c, to), sp = st.cities[c].sp[to];
      const hiddenHumans = E.humansAt(st, c, to).some(h => E.hiddenNow(st, h)) && !E.humansAt(st, c, to).some(h => !E.hiddenNow(st, h));
      let act = S.aAct || 'move';
      if (act === 'move') { if (hiddenHumans && D.acts.includes('search')) act = 'search'; else if (D.acts.includes('snatch') && p.kind === 'hood' && sp.civ) act = 'snatch'; else if (D.acts.includes('flatten') && ['strong', 'hood'].includes(p.kind) && sp.t === 'ok') act = 'flatten'; else if (D.acts.includes('strip') && st.seats[me].site != null && R.SALVAGE.kinds.includes(p.kind) && R.SALVAGE.from.includes(sp.t)) act = 'strip'; else if (st.seats[me].hidden && ['strong', 'relay'].includes(p.kind) && R.TERRAIN[sp.t].hold) act = 'claim'; }
      for (const u of us) d.ch.moves.push({ id: u.id, to, act });
    }
    S.sel = null; S.selIds = null; Snd.pick(); refresh();
  }

  // ---------- the dock ----------
  function renderDock() {
    const st = S.game, hint = $('#hint'), panel = $('#panel'), me = S.viewer, w = st.wait;
    panel.innerHTML = ''; renderAdvice();
    if (S.playing && S.beat && S.beat.html) { hint.innerHTML = S.beat.hint || ''; panel.innerHTML = S.beat.html; const sk = el('div', 'acts'); const b = el('button', 'btn small', 'Skip ⏭'); b.onclick = () => { S.skip = true; }; sk.appendChild(el('span', 'grow')); sk.appendChild(b); panel.appendChild(sk); return; }
    if (st.phase !== 'play') { hint.innerHTML = `<span class="step">War over</span> ${st.result ? esc(R.LEVELS[st.result.level].name) : ''}`; const b = el('button', 'btn go', 'See the result'); b.onclick = () => gameOver(true); panel.appendChild(b); return; }
    const kind = w.kind;
    cardsStrip(st, panel);
    if (!seatIsMine(me)) { hint.innerHTML = `<span class="step">${stepName(kind)}</span> ${waitLine(st)}`; return; }
    if (kind === 'answer') { hint.innerHTML = `<span class="step">Contact</span> The aliens answer what your troops walked into and looked at…`; return; }
    if (kind === 'audit') { hint.innerHTML = `<span class="step">The end</span> The aliens open their sealed races for the fair-play check…`; return; }
    if (!w.who.includes(me)) { hint.innerHTML = `<span class="step">${stepName(kind)}</span> Nothing to do for you this step. ${waitLine(st)}`; return; }
    if (w.seal[me] != null) {
      hint.innerHTML = `<span class="step">${stepName(kind)}</span> Sealed. ${waitLine(st)}`;
      if (!w.opening) { const a = el('div', 'acts'); const b = el('button', 'btn small ghost', 'Take back'); b.onclick = () => unsealDraft(me); a.appendChild(b); panel.appendChild(a); }
      return;
    }
    if (me === HUMAN) return kind === 'place' ? dockPlaceHuman(st, hint, panel) : dockPlanHuman(st, hint, panel);
    return kind === 'place' ? dockPlaceAlien(st, me, hint, panel) : dockPlanAlien(st, me, hint, panel);
  }
  const stepName = k => ({ place: 'Place', plan: 'Plan', answer: 'Contact', audit: 'The end' }[k] || k);
  function waitLine(st) { const w = st.wait; const left = w.who.filter(s => (w.kind === 'answer' || w.kind === 'audit') ? w.open[s] == null : w.opening ? w.open[s] == null : w.seal[s] == null); if (!left.length) return ''; return `<span class="waitline">Waiting for <b>${left.map(s => esc(st.seats[s].name)).join(', ')}</b>${w.opening ? ' to open' : ''}.</span>`; }
  function renderAdvice() {
    const box = $('#advice'), st = S.game, me = S.viewer;
    const a = seatIsMine(me) && st.wait && st.wait.who.includes(me) && st.wait.seal[me] == null && !S.playing ? H.advice(st, me, vaultOf(me)) : null;
    if (!a) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden'); box.innerHTML = '';
    const b = el('button', '', esc(a.text)); b.onclick = () => { if (a.guide != null) return fieldGuide(a.guide); if (a.c != null) { S.city = a.c; S.overview = false; refresh(); } if (a.at != null) showCard(a.at); };
    box.appendChild(b);
  }
  function cardsStrip(st, panel) {
    if (!st.cards) return;
    const strip = el('div', 'strip'); strip.setAttribute('aria-label', 'This round\'s cards');
    const card = (cls, html, more, c) => { const b = el('button', 'pcard ' + cls, html + `<span class="more">${more}</span>`); b.onclick = () => { if (c != null) { S.city = c; refresh(); } sheet(`<div class="pcard ${cls}" style="width:100%;font-size:15px">${html}<span>${more}</span></div><div class="ends"><button class="btn go" data-close>OK</button></div>`); }; strip.appendChild(b); };
    for (const g of st.cards.guer) { const where = g.c != null ? (g.at != null ? `${E.CITY(st, g.c).short} ${P(st, g.c, g.at).n} ${P(st, g.c, g.at).name}` : cityName(g.c)) : g.kind === 'rally' ? 'Any city whose tower you hold' : ''; const def = R.GUERRILLA.find(x => x.id === g.id) || {}; card('', `<span class="where">${esc(g.kind === 'rally' ? 'Rally' : g.kind === 'tactic' ? 'Tactic' : g.kind + ' card')}</span><b>${esc(g.name)}</b>${unitsText(g.u)}<span>${g.dice ? `🎲${g.dice[0]}·${g.dice[1]} → ` : ''}${esc(where)}</span>`, esc(def.line || ''), g.c); }
    for (const ev of st.cards.ev) if (ev) { const where = ev.at != null ? `${P(st, ev.c, ev.at).n} ${P(st, ev.c, ev.at).name}` : 'whole city'; card('ev ' + (ev.good === true ? 'good' : ev.good === false ? 'bad' : ''), `<span class="where">${esc(E.CITY(st, ev.c).short)} event</span><b>${esc(ev.name)}</b><span>${ev.dice ? '🎲' + ev.dice.join('·') + ' → ' : ''}${esc(where)}</span>`, esc((R.EVENTS.find(e => e.id === ev.id) || {}).line || ''), ev.c); }
    for (const s in st.cards.land) { const L = st.cards.land[s], c = st.seats[s].c; card('land', `<span class="where">${esc(E.CITY(st, c).short)}: aliens land</span><b>${esc(L.name)}</b>${unitsText(L.u, true)}`, L.disguise ? '🎭 with a disguise: no marks this round' : 'Landed in secret at their big buildings or ground they hold.', c); }
    panel.appendChild(strip);
  }
  function unitsText(u, alien) { const parts = []; for (const k of ['g', 'h', 'f']) if (u && u[k]) parts.push(`${u[k]} ${(alien ? R.UNIT.alien : R.UNIT.human)[k][u[k] > 1 ? 'name' : 'one'].toLowerCase()}`); return parts.length ? `<span>${parts.join(', ')}</span>` : ''; }
  function doneRow(panel, s, ok, extra) {
    const a = el('div', 'acts');
    const au = el('button', 'btn small', 'Auto'); au.title = 'Let the bot fill this in'; au.onclick = () => autoDraft(s); a.appendChild(au);
    if (extra) for (const b of extra) a.appendChild(b);
    a.appendChild(el('span', 'grow'));
    const d = el('button', 'btn go', 'Done'); d.onclick = () => sealDraft(s); if (!ok) d.setAttribute('aria-disabled', 'true'); a.appendChild(d);
    panel.appendChild(a);
  }
  function dockPlaceHuman(st, hint, panel) {
    const d = newDraft(HUMAN, 'place'), pools = E.humanPools(st);
    hint.innerHTML = `<span class="step">Place</span> ${pools.length ? 'Tap a unit, then a space you hold (green rings). Rally troops go to any city whose radio tower you hold.' : 'No troops to place this round. Pop-ups and events land by themselves.'}`;
    for (const pool of pools) {
      const row = el('div', 'pool', `<span class="nm">${esc(st.cards.guer[pool.i].name)}${pool.kind === 'city' ? ' · ' + esc(cityName(pool.c)) : ''}</span>`);
      for (const k of ['g', 'h', 'f']) { const n = pool.u[k] || 0; if (!n) continue; const used = d.plan.place.filter(q => q[4] === pool.i && q[0] === k).reduce((m, q) => m + q[3], 0); const b = el('button', 'uchip', A.human(k) + `${n - used}<small style="font-size:11px;opacity:.7">/${n}</small>`); b.setAttribute('aria-pressed', S.placeK === k && S.placePool === pool.i); b.setAttribute('aria-label', `${R.UNIT.human[k].name}: ${n - used} left`); b.disabled = used >= n; b.onclick = () => { S.placeK = S.placeK === k && S.placePool === pool.i ? null : k; S.placePool = pool.i; if (pool.kind === 'city') S.city = pool.c; refresh(); }; row.appendChild(b); }
      panel.appendChild(row);
    }
    if (d.plan.place.length) { const l = el('div', 'olist'); d.plan.place.forEach((q, i) => { const r = el('div', '', `<span>${q[3]} ${R.UNIT.human[q[0]][q[3] > 1 ? 'name' : 'one']} → ${esc(cityName(q[1]))}, ${esc(P(st, q[1], q[2]).n + ' ' + P(st, q[1], q[2]).name)}</span>`); const x = el('button', '', '✕'); x.setAttribute('aria-label', 'Undo'); x.onclick = () => { d.plan.place.splice(i, 1); refresh(); }; r.appendChild(x); l.appendChild(r); }); panel.appendChild(l); }
    doneRow(panel, HUMAN, true);
  }
  function dockPlanHuman(st, hint, panel) {
    const d = newDraft(HUMAN, 'plan'), c = S.city;
    hint.innerHTML = `<span class="step">Plan</span> ${S.sel ? 'Tap where they go (red rings: an attack), or give an order below.' : 'Tap your troops, then where they go. Everything is secret until all are done.'}`;
    if (S.sel) {
      const us = selUnits(st, HUMAN, S.sel), all = st.u.filter(u => u.o === HUMAN && u.c === S.sel.c && u.at === S.sel.at && !planned(st, HUMAN, u.id));
      const row = el('div', 'acts');
      for (const k of ['g', 'h', 'f']) { const of = all.filter(u => u.k === k); if (!of.length) continue; const on = us.filter(u => u.k === k).length; const b = el('button', 'uchip', A.human(k) + `${on}/${of.length}`); b.setAttribute('aria-pressed', on > 0); b.setAttribute('aria-label', `${R.UNIT.human[k].name}: ${on} of ${of.length} picked`); b.onclick = () => { const ids = new Set((S.selIds || all.map(u => u.id))); const cur = of.filter(u => ids.has(u.id)); if (cur.length === of.length) of.forEach(u => ids.delete(u.id)); else if (cur.length === 0) ids.add(of[0].id); else { const nx = of.find(u => !ids.has(u.id)); if (nx) ids.add(nx.id); } S.selIds = [...ids]; refresh(); }; row.appendChild(b); }
      panel.appendChild(row);
      const acts = el('div', 'acts');
      const order = (label, act, extra, title) => { const o = Object.assign({ ids: us.map(u => u.id), act }, extra || {}); const e = us.length ? E.orderError(st, HUMAN, o, new Set(d.plan.orders.flatMap(q => q.ids))) : 'Pick units first.'; const b = el('button', 'btn small', label); if (title) b.title = title; if (e) { b.setAttribute('aria-disabled', 'true'); b.onclick = () => { toast(e, 'bad'); Snd.bad(); }; } else b.onclick = () => { d.plan.orders.push(o); S.sel = null; S.selIds = null; Snd.pick(); refresh(); }; acts.appendChild(b); };
      order('Dig in', 'dig', null, 'Stay and defend one better this round');
      order('Barricade', 'barricade', null, 'Fighters: 3 rounds of better defence; aliens must stop here');
      order('Rig to blow', 'rig', null, 'Fighters: the space blows when aliens walk in');
      if (P(st, S.sel.c, S.sel.at).kind === 'under') order('Collapse', 'collapse', null, 'Fighters: bring the tunnels down');
      if (['relay', 'gate'].includes(P(st, S.sel.c, S.sel.at).kind)) order('Blow up', 'blow', null, 'Nobody uses it again');
      // a wall on a road from here: knock it down (2 fighters or a Technical; it may enrage them)
      { const Cw = E.CITY(st, S.sel.c); Cw.edges.forEach((e, i) => { if ((e.a !== S.sel.at && e.b !== S.sel.at) || !E.isAlien(st.cities[S.sel.c].wall[i])) return; const y = e.a === S.sel.at ? e.b : e.a; order(`🔨 Breach to ${P(st, S.sel.c, y).n}`, 'breach', { to: y }, `Knock down the wall on the road to ${P(st, S.sel.c, y).name}: 2 fighters or a Technical; the rubble may hurt one. It may enrage them.`); }); }
      for (const L of st.lines) { if (L.a !== S.sel.c && L.b !== S.sel.c) continue; if (E.CITY(st, S.sel.c).gw[L.t] !== S.sel.at) continue; const to = L.a === S.sel.c ? L.b : L.a; order(`${L.t === 'hwy' ? '🛣' : '🚆'} To ${E.CITY(st, to).short}`, 'hwy', { to }, 'Arrive next round'); }
      if (us.length === 1 && us[0].k === 'g') order('Summit', 'summit', null, 'Pool every connected city\'s Field Guide');
      const x = el('button', 'btn small ghost', 'Cancel'); x.onclick = () => { S.sel = null; S.selIds = null; refresh(); }; acts.appendChild(x);
      panel.appendChild(acts);
    }
    if (d.plan.orders.length || (d.plan.share || []).length) {
      const l = el('div', 'olist');
      d.plan.orders.forEach((o, i) => { const u = st.u.find(q => q.id === o.ids[0]); const what = `${o.ids.length} ${R.UNIT.human[u ? u.k : 'g'][o.ids.length > 1 ? 'name' : 'one'].toLowerCase()} at ${u ? P(st, u.c, u.at).n : '?'}`; const txt = o.act === 'move' ? `${what} → ${P(st, u.c, o.to).n} ${P(st, u.c, o.to).name}` : o.act === 'hwy' ? `${what} → ${cityName(o.to)} (next round)` : o.act === 'dark' ? `${E.CITY(st, u.c).name} ${st.cities[u.c].dark ? 'lights up again' : 'goes dark'}` : o.act === 'breach' ? `${what}: knock down the wall to ${P(st, u.c, o.to).n}` : `${what}: ${({ dig: 'dig in', barricade: 'barricade', rig: 'rig to blow', collapse: 'collapse the tunnels', blow: 'blow it up', summit: 'lead a summit' })[o.act]}`; const r = el('div', '', `<span>${esc(txt)}${u && u.c !== c ? ` <small>(${esc(E.CITY(st, u.c).short)})</small>` : ''}</span>`); const xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Remove order'); xb.onclick = () => { d.plan.orders.splice(i, 1); refresh(); }; r.appendChild(xb); l.appendChild(r); });
      (d.plan.share || []).forEach((k, i) => { const r = el('div', '', `<span>📡 Share intel about the ${esc(E.markWho(st, k.s))} in ${esc(cityName(k.c))}: ${Object.keys(k.picks).length} pick${Object.keys(k.picks).length > 1 ? 's' : ''} (troops there hold still)</span>`); const xb = el('button', '', '✕'); xb.setAttribute('aria-label', 'Cancel Share intel'); xb.onclick = () => { d.plan.share.splice(i, 1); if (!d.plan.share.length) delete d.plan.share; keepDrafts(); refresh(); }; r.appendChild(xb); l.appendChild(r); });
      panel.appendChild(l);
    }
    // the planner: verified traits flag bad matchups and plans that would feed their reward
    for (const wv of H.planWarnings(st, d.plan)) panel.appendChild(el('div', 'warnline' + (wv.bad ? ' bad' : ' good'), esc(wv.text)));
    { const s2 = st.cities[c].seat, ph = st.seats[s2].ph || []; if (st.cities[c].status === 'fight' && ph.length) { const h2 = ph[ph.length - 1]; panel.appendChild(el('div', 'waitline', `Their meter in ${esc(cityName(c))}: <b>${h2.p}%</b>${h2.d > 0 ? ' ▲' : h2.d < 0 ? ' ▼' : ''} · Field Guide ${E.knowledge(st, c, s2).count}/${E.knowledge(st, c, s2).total} verified`)); } }
    const gb = el('button', 'btn small', '📖 Field Guide'); gb.onclick = () => fieldGuide(S.city);
    // going dark: a city order (one unit carries the word)
    const extra = [gb];
    if (st.cities[c].status === 'fight') {
      const cs = st.cities[c], di = d.plan.orders.findIndex(o => o.act === 'dark' && (st.u.find(q => q.id === o.ids[0]) || {}).c === c);
      const db = el('button', 'btn small' + (di >= 0 ? ' go' : ''), di >= 0 ? (cs.dark ? '✓ Lighting up' : '✓ Going dark') : cs.dark ? '💡 Light up' : '🌑 Go dark');
      db.title = cs.dark ? 'Radios and the tower back on in this city (gear can be reached again)' : 'Cut every signal in this city: hijacked gear is freed and nothing can be hijacked, but no Rally and no sharing intel here';
      db.onclick = () => { if (di >= 0) { d.plan.orders.splice(di, 1); return refresh(); } const u = st.u.find(q => q.o === HUMAN && q.c === c && !planned(st, HUMAN, q.id)); if (!u) return toast('Keep one unit free in this city to carry the word.', 'bad'); d.plan.orders.push({ ids: [u.id], act: 'dark' }); Snd.radio(); refresh(); };
      extra.push(db);
    }
    doneRow(panel, HUMAN, true, extra);
  }
  function dockPlaceAlien(st, me, hint, panel) {
    const V = vaultOf(me); if (!V) { hint.innerHTML = 'Your race\'s secrets aren\'t on this device.'; return; }
    const D = R.races[V.race], d = newDraft(me, 'place'), c = st.seats[me].c, want = landWant(st, me, d);
    if (S.city !== c) S.city = c;
    hint.innerHTML = `<span class="step">Place</span> You are <b>${esc(D.name)}</b>${D.hidden ? ' (your units are hidden: only you see them)' : ''}. ${st.round === 1 ? 'Plant 1 to 3 link nodes in secret, then ' : ''}land your units at big buildings or spaces you hold.`;
    const row = el('div', 'pool', `<span class="nm">Landing</span>`);
    for (const k of ['g', 'h', 'f']) { const n = want[k] || 0; if (!n) continue; const used = d.ch.place.filter(q => q[0] === k).reduce((m, q) => m + q[2], 0); const L = looks(st, c, me); const b = el('button', 'uchip', A.alien(k, { sig: L.sig, mk: L.mk[k], col: L.col, race: L.race, raceCol: L.raceCol, glow: L.glow }) + `${n - used}`); b.setAttribute('aria-pressed', S.placeK === k); b.setAttribute('aria-label', `${D.units[k].name}: ${n - used} left`); b.disabled = used >= n; b.onclick = () => { S.placeK = S.placeK === k ? null : k; S.aMode = null; refresh(); }; row.appendChild(b); }
    panel.appendChild(row);
    const acts = el('div', 'acts');
    const mode = (label, m) => { const b = el('button', 'btn small', label); b.setAttribute('aria-pressed', S.aMode === m); b.onclick = () => { S.aMode = S.aMode === m ? null : m; S.wallFrom = null; S.placeK = null; refresh(); }; acts.appendChild(b); };
    if (st.round === 1) mode(`Nodes ${d.ch.nodeAt.length}/${R.NET.max}`, 'node');
    if (D.acts.includes('pen')) mode(d.ch.pen != null ? `Pen: ${P(st, c, d.ch.pen).n}` : 'Build a pen', 'pen');
    if (D.acts.includes('spread')) mode(d.ch.spread != null ? `Spread: ${P(st, c, d.ch.spread).n}` : 'Spread growth', 'spread');
    if (D.acts.includes('strip') && st.seats[me].site == null) mode(d.ch.site != null ? `Build site: ${P(st, c, d.ch.site).n}` : 'Lay the build site', 'site');
    if (D.acts.includes('nest')) mode(d.ch.nest != null ? `Nest: ${P(st, c, d.ch.nest).n}` : 'Grow a nest', 'nest');
    if (D.acts.includes('wire')) mode(d.ch.wire != null ? `Wire: ${P(st, c, d.ch.wire).n}` : 'Wire a block', 'wire');
    if (D.acts.includes('pod')) mode(d.ch.pod != null ? `Pod: ${P(st, c, d.ch.pod).n}` : `Grow a pod (${E.podsOf(st, me).length}/${R.POD.max})`, 'pod');
    { const room = wallRoom(st, me, D); if (room) mode(`🧱 Walls ${(d.ch.walls || []).length}/${room}${S.aMode === 'wall' && S.wallFrom != null ? ': tap the other end' : ''}`, 'wall'); }
    if (D.acts.includes('hijack') && st.taps) { const u = d.ch.tap != null ? st.u.find(q => q.id === d.ch.tap) : null; mode(u ? `Sleeper: ${R.UNIT.human[u.k].one} at ${P(st, c, u.at).n}` : 'Reach their gear', 'tap'); }
    if (D.acts.includes('listen') && st.heard[me] === st.round - 1) { const b = el('button', 'btn small', '🎧 Whisper'); b.setAttribute('aria-pressed', !!d.ch.whisper); b.title = 'You overheard their radio: plant one false sighting in their Field Guide'; b.onclick = () => { if (d.ch.whisper) delete d.ch.whisper; else { const k2 = E.knowledge(st, c, me), fs = st.seats[me].fields.filter(f => f !== 'marks' && f !== 'motive' && k2.ver[f] == null); if (fs.length) { const f = fs[0]; d.ch.whisper = { f, v: V.vals[f] }; } } refresh(); }; acts.appendChild(b); }
    if (D.acts.includes('turn')) { const t = st.cities[c].sp.map((s, x) => x).filter(x => st.cities[c].sp[x].po === me && st.cities[c].sp[x].pris >= 2); if (t.length) { const b = el('button', 'btn small', `Turn prisoners (${t.length})`); b.setAttribute('aria-pressed', !!(d.ch.turn && d.ch.turn.length)); b.onclick = () => { d.ch.turn = d.ch.turn && d.ch.turn.length ? [] : t; refresh(); }; acts.appendChild(b); } }
    const sMax = B.surgeNow(st, me, D); if (sMax) { const b = el('button', 'btn small', `Extra landings: ${d.ch.surge || 0}/${sMax}`); b.title = `Supplies left: ${B.supplyLeft(st, me, D)}`; b.onclick = () => { d.ch.surge = ((d.ch.surge || 0) + 1) % (sMax + 1); d.ch.place = []; refresh(); }; acts.appendChild(b); }
    if ((st.cards.land[me] || {}).disguise) { const b = el('button', 'btn small', '🎭 Disguise'); b.setAttribute('aria-pressed', !!d.ch.disguise); b.title = 'Your units show no marks this round'; b.onclick = () => { d.ch.disguise = !d.ch.disguise; refresh(); }; acts.appendChild(b); }
    panel.appendChild(acts);
    const k = E.knowledge(st, c, me); panel.appendChild(el('div', 'waitline', `The humans here have verified <b>${k.count} of your ${k.total}</b> traits${k.full ? ': you are fully known' : k.unlocked ? ': their counters work' : ''}. Your meter: <b>${E.progressOf(st, me, vaultOf(me).vals.motive)}%</b>.${(st.trig[me] || {})[vaultOf(me).vals.reward] ? ' ⭐ Your reward fired last round: you gain a bonus.' : ''}${V.vals.provoked && ((st.ptrig || {})[me] || {})[V.vals.provoked] ? ' 😠 You were provoked last round: you are enraged.' : E.enraged(st, me) ? ' 😠 Still enraged.' : ''}${D.motive.goal.type === 'enclose' ? ` 🧱 Walls around their tower and gateways: ${E.ringWalls(st, me)} / ${E.wallNeed(st, c)}.` : ''}${(st.caps || []).some(k => k.s === me) ? ` 🍇 Held: ${(st.caps || []).filter(k => k.s === me).reduce((n, k) => n + k.n, 0)}; shipped off: ${st.seats[me].shipped || 0} / ${E.goalN(st, 'shipped')}.` : ''}`));
    const placed = Object.keys(want).every(k2 => d.ch.place.filter(q => q[0] === k2).reduce((m, q) => m + q[2], 0) === (want[k2] || 0));
    doneRow(panel, me, placed && (st.round > 1 || d.ch.nodeAt.length >= 1));
  }
  function dockPlanAlien(st, me, hint, panel) {
    const V = vaultOf(me); if (!V) { hint.innerHTML = 'Your race\'s secrets aren\'t on this device.'; return; }
    const D = R.races[V.race], d = newDraft(me, 'plan'), c = st.seats[me].c;
    if (S.city !== c && !S.sel) S.city = c;
    hint.innerHTML = `<span class="step">Plan</span> ${S.sel ? 'Tap where they go. The order: ' + esc(S.aAct || 'move (or your race\'s act there)') + '.' : `Tap your units, then where they go. ${D.hidden ? 'Only strikes show: the rest move unseen.' : ''}`}`;
    const acts = el('div', 'acts');
    const pickAct = (label, a) => { const b = el('button', 'btn small', label); b.setAttribute('aria-pressed', (S.aAct || 'move') === a); b.onclick = () => { S.aAct = a; refresh(); }; acts.appendChild(b); };
    pickAct('Move / attack', 'move');
    for (const a of ['snatch', 'flatten', 'strip']) if (D.acts.includes(a)) pickAct(R.ACTS[a].name, a);
    if (D.acts.includes('search')) pickAct('Search', 'search');
    if (D.hidden) pickAct('Claim', 'claim');
    if (S.sel) {
      const us = selUnits(st, me, S.sel);
      const one = (label, act, to) => { const b = el('button', 'btn small', label); b.onclick = () => { for (const u of us) d.ch.moves.push({ id: u.id, to: to == null ? u.at : to, act }); S.sel = null; refresh(); }; acts.appendChild(b); };
      if (!D.hidden) { one('Dig in', 'dig'); if (['relay', 'gate'].includes(P(st, c, S.sel.at).kind)) one('Blow up', 'blow'); if (D.acts.includes('crater')) for (const y of E.adjAll(st, c, S.sel.at)) { const ei = E.CITY(st, c).edges.findIndex(e => e.t !== 'tunnel' && ((e.a === S.sel.at && e.b === y) || (e.b === S.sel.at && e.a === y))); if (ei >= 0 && !st.cities[c].cut[ei]) { const b = el('button', 'btn small', `Crater ${P(st, c, S.sel.at).n}-${P(st, c, y).n}`); b.onclick = () => { d.ch.moves.push({ id: us[0].id, to: y, act: 'crater' }); S.sel = null; refresh(); }; acts.appendChild(b); } } }
    }
    panel.appendChild(acts);
    // a combined attack through the alien network
    const combos = [];
    for (let b = 1; b < st.seats.length; b++) { if (b === me) continue; const pr = (V.allies || {})[b]; const def = pr && R.comboFor(V.race, pr); if (!def) continue; const cityOf = def.city === V.race ? me : b, cc = st.seats[cityOf].c; for (let x = 0; x < E.CITY(st, cc).spaces.length; x++) { const k = { id: def.id, b, cityOf, at: x }; if (!E.comboError(st, me, k)) { combos.push({ k, def, cc }); break; } } }
    if (combos.length) { const r = el('div', 'acts'); for (const q of combos) { const b = el('button', 'btn small', `🔗 ${q.def.name}${d.ch.combo && d.ch.combo.id === q.def.id ? ' ✓' : ''}`); b.title = q.def.line; b.onclick = () => { if (d.ch.combo && d.ch.combo.id === q.def.id) { delete d.ch.combo; return refresh(); } S.aMode = 'combo:' + q.def.id; S.city = q.cc; toast(`${q.def.name}: tap the target in ${cityName(q.cc)}.`); refresh(); }; r.appendChild(b); } panel.appendChild(r); }
    if (S.aMode && S.aMode.startsWith('combo:')) { const id = S.aMode.slice(6), q = combos.find(z => z.def.id === id); if (q) { const old = onTapOverride; onTapOverride = x => { const k = Object.assign({}, q.k, { at: x }); const e = E.comboError(st, me, k); if (e) return toast(e, 'bad'); d.ch.combo = k; S.aMode = null; onTapOverride = null; S.city = c; refresh(); }; } }
    // the machine mind: spring a sleeper (the gear turns now)
    if (D.acts.includes('hijack') && st.taps) {
      const ready = (V.taps || []).filter(t => t.id != null && t.r < st.round && !E.springError(st, me, [{ i: t.r - 1, id: t.id, salt: t.salt }]));
      if (ready.length) { const r = el('div', 'acts'); for (const t of ready) { const u = st.u.find(q => q.id === t.id), on = (d.ch.spring || []).some(q => q.id === t.id); const b = el('button', 'btn small' + (on ? ' go' : ''), `📶 ${on ? '✓ ' : ''}Spring: ${R.UNIT.human[u.k].one} at ${P(st, c, u.at).n}`); b.title = 'Their gear turns now and follows your orders until the signal is cut'; b.onclick = () => { d.ch.spring = (d.ch.spring || []).filter(q => q.id !== t.id); if (!on) d.ch.spring.push({ i: t.r - 1, id: t.id, salt: t.salt }); if (!d.ch.spring.length) delete d.ch.spring; refresh(); }; r.appendChild(b); } panel.appendChild(r); }
    }
    if (d.ch.moves.length) { const l = el('div', 'olist'); d.ch.moves.forEach((m, i) => { const u = D.hidden ? V.units.find(q => q.vid === m.id) : st.u.find(q => q.id === m.id); const r = el('div', '', `<span>${u ? D.units[u.k].one + ' at ' + P(st, c, u.at).n : '?'} → ${m.act === 'dig' ? 'dig in' : P(st, c, m.to).n + ' ' + m.act}</span>`); const xb = el('button', '', '✕'); xb.onclick = () => { d.ch.moves.splice(i, 1); refresh(); }; r.appendChild(xb); l.appendChild(r); }); panel.appendChild(l); }
    doneRow(panel, me, true);
  }
  let onTapOverride = null;
  const _onTap = onTap;
  onTap = function (x) { if (onTapOverride) return onTapOverride(x); return _onTap(x); };

  // ---------- the info card on a space ----------
  function showCard(x, hover) {
    const st = S.game, c = S.city, C = E.CITY(st, c), p = C.spaces[x], sp = st.cities[c].sp[x], card = $('#card'), s = st.cities[c].seat;
    S.hover = x;
    const L = looks(st, c, s), mean = L.race ? (R.races[L.race].meanings || {})[p.kind] : null;
    const units = E.unitsAt(st, c, x), lines = [];
    const byO = {}; for (const u of units) { const k = u.o + ':' + u.k; byO[k] = (byO[k] || 0) + 1; }
    for (const k in byO) { const [o, kk] = k.split(':'); lines.push(`${byO[k]} ${+o === HUMAN ? R.UNIT.human[kk][byO[k] > 1 ? 'name' : 'one'] : unitName(st, c, { o: +o, k: kk, n: byO[k] })}`); }
    const hid = units.filter(u => E.hiddenNow(st, u)).length;
    const own = sp.own === HUMAN ? 'Held by you' : E.isAlien(sp.own) ? `Held by ${E.alienName(st, c, sp.own)}` : R.TERRAIN[sp.t].hold ? 'Nobody holds it' : 'Nobody can hold it';
    const intents = H.intents(st, c).filter(q => q.at === x);
    let html = `<h4>${esc(p.n)} ${esc(p.name)}</h4><div class="mut">${esc(R.KIND_NAME[p.kind])}${mean ? ' · ' + esc(mean) : ''} · ${esc(C.districts[p.d - 1] || '')}</div>`;
    html += `<div class="st ${sp.own === HUMAN ? 'ok' : E.isAlien(sp.own) ? 'danger' : ''}">${own}</div>`;
    if (sp.t !== 'ok') html += `<div class="st warn">${esc(terrainName(st, c, x))}: ${esc(R.TERRAIN[sp.t].line)}</div>`;
    html += `<div class="mut">${esc(R.KIND_LINE[p.kind])}</div>`;
    if (lines.length) html += `<div class="st">${lines.map(esc).join(' · ')}${hid ? ` (${hid} hidden)` : ''}</div>`;
    if (sp.civ) html += `<div class="mut">👥 ${sp.civ} civilians</div>`; if (sp.pris) html += `<div class="st danger">⛓ ${sp.pris} prisoners</div>`;
    if (sp.bar) html += `<div class="mut">🚧 Barricade (${sp.bar} more rounds)</div>`; if (sp.rig) html += `<div class="mut">💣 Rigged to blow</div>`;
    if (sp.t === 'spire' && sp.go != null) { const o = st.seats[sp.go]; html += `<div class="st danger">🏗 The Spire: ${o.salv || 0} of ${E.goalN(st, 'spire')} salvage (stage ${E.spireStage(st, sp.go)} of 4). Stand here alone at the end of a round to tear ${R.SALVAGE.wreck} down.</div>`; }
    const hs = (st.hauls || []).filter(h => h.c === c && h.at === x); if (hs.length) html += `<div class="st warn">🚚 A salvage hauler (${hs.reduce((n, h) => n + h.n, 0)} load${hs.reduce((n, h) => n + h.n, 0) > 1 ? 's' : ''}) heading for their build site. Catch it here with no aliens around: the parts arm your fighters.</div>`;
    if (sp.t === 'nest') html += `<div class="st danger">A nest: it breeds one of them each round. Hold it alone at the end of a round to burn it.</div>`;
    { const caps = (st.caps || []).filter(k => k.c === c && k.at === x), fog = st.seats[s].hidden && S.viewer !== s && !E.revealSet(st, c).includes(x);
      if (sp.t === 'pod') html += `<div class="st danger">🍇 A cluster pod: ${caps.length ? 'people are held inside' : 'empty for now'}. Hold it alone at the end of a round to burst it open.</div>`;
      for (const k of caps) { const left = capLeft(st, k); html += `<div class="st danger">⏳ ${fog ? 'Captives' : `${k.n} ${k.n > 1 ? 'people' : 'person'}${k.f ? ` (${k.f} of your fighters)` : ''}`} held here: shipped off for good ${left <= 1 ? 'at the end of this round' : `in ${left} rounds`}. Win this space to get them out.</div>`; } }
    { const ws = C.edges.map((e, i) => i).filter(i => (C.edges[i].a === x || C.edges[i].b === x) && (st.cities[c].wall || [])[i] != null);
      if (ws.length) html += `<div class="st warn">🧱 Walled road${ws.length > 1 ? 's' : ''} to ${ws.map(i => esc(C.spaces[C.edges[i].a === x ? C.edges[i].b : C.edges[i].a].n)).join(', ')}: shut for everyone but their builders. Knock one down with 2 fighters or a Technical (🔨 Breach).</div>`;
      if (C.keys.includes(x) && E.ringWalls(st, s)) html += `<div class="mut">Walls around your tower and gateways in ${esc(C.name)}: ${E.ringWalls(st, s)} of ${E.wallNeed(st, c)}.</div>`; }
    if (E.enraged(st, s)) html += `<div class="st danger">😠 They are enraged in ${esc(C.name)}: they hit harder and land more until they calm down.</div>`;
    for (const u of units.filter(q => q.hj)) { const tl = R.TELLS.find(t => t.id === u.hj.tell) || R.TELLS[0]; html += `<div class="st danger">📶 Your ${esc(R.UNIT.human[u.k].one)} here is hijacked (${esc(tl.name.toLowerCase())}). Cut its signal: destroy the shell that holds it, cut the power, or go dark.</div>`; }
    if (st.cities[c].dark) html += `<div class="mut">🌑 This city has gone dark: no radio, no signal.</div>`;
    if (intents.length) html += `<div class="st danger">Likely target: ${esc(intents[0].why)}</div>`;
    const seen = st.cities[c].seen; if (seen && seen.r === st.round && seen.at[x] && seen.at[x].length) html += `<div class="st warn">Seen here this round: ${seen.at[x].length} hidden aliens</div>`;
    // a checklist: what your selected units can and can't do here
    if (S.sel && S.sel.c === c && S.viewer === HUMAN && st.wait && st.wait.kind === 'plan') { const us = selUnits(st, HUMAN, S.sel); if (us.length && S.sel.at !== x) { const chk = H.whyNot(st, HUMAN, { ids: us.map(u => u.id), to: x, act: 'move' }); html += `<div class="chk"><b>Checklist: move here</b>${chk.ok ? '<span class="yes">✓ They can get here this round.</span>' : chk.lines.map(l => `<span class="no">✗ ${esc(l)}</span>`).join('')}</div>`; } }
    card.innerHTML = html + (hover ? '' : '<button class="x" aria-label="Close">✕</button>');
    const xb = card.querySelector('.x'); if (xb) xb.onclick = hideCard;
    card.style.setProperty('--c', sp.own === HUMAN ? A.HUM : E.isAlien(sp.own) ? L.col : '#f2b33d');
    card.classList.remove('hidden');
    const stg = $('#stage').getBoundingClientRect(), mp = $('#map').getBoundingClientRect(), px = mp.left - stg.left + toPct(p.x, 0) / 100 * mp.width, py = mp.top - stg.top + toPct(p.y, 1) / 100 * mp.height;
    let lx = px + 24, ly = py - 30; if (lx + card.offsetWidth > stg.width - 6) lx = px - card.offsetWidth - 24; if (lx < 6) lx = 6; if (ly + card.offsetHeight > stg.height - 6) ly = stg.height - card.offsetHeight - 6; if (ly < 6) ly = 6;
    card.style.left = lx + 'px'; card.style.top = ly + 'px';
  }
  function hideCard() { $('#card').classList.add('hidden'); S.hover = -1; }

  // ---------- the radio log ----------
  function renderLog() {
    const box = $('#log'); if (!box || !box.offsetParent) return;
    const st = S.game; box.innerHTML = '';
    for (const l of st.log.slice(-90).reverse()) { const d = el('div', ['fall', 'freed', 'end', 'mission', 'guide'].includes(l.k) ? 'big' : '', `<b>R${l.r}</b> ${l.c != null ? esc(E.CITY(st, l.c).short) + ': ' : ''}${esc(l.t)}`); d.style.setProperty('--c', { battle: '#d8433a', mission: '#7dff9a', guide: '#e9d9a8', alien: '#c59cff', human: '#4fb3ff', fall: '#d8433a', freed: '#7dff9a', event: '#8fd3ff' }[l.k] || 'rgba(255,255,255,.15)'); box.appendChild(d); }
  }

  // ================= the reveal, played back beat by beat =================
  function takeFx() {
    const st = S.game; const list = (st.fxl || []).filter(f => f.n > S.fxSeen);
    if (!list.length) return; S.fxSeen = list[list.length - 1].n;
    S.fxq.push(...list);
    if (!S.playing) play();
  }
  const BEAT = { pod: 1, held: 1, shipOff: 1, podBurst: 1, podFree: 1, wall: 1, breach: 1, enraged: 1, calm: 1, site: 1, strip: 1, haul: 1, deliver: 1, ambushHaul: 1, wreck: 1, nest: 1, breed: 1, nestBurn: 1, wire: 1, flicker: 1, spring: 1, unhijack: 1, springFail: 1, dark: 1, battle: 1, terrain: 1, fog: 1, combo: 1, quiet: 1, intel: 1, unlocked: 1, tideTurns: 1, bonus: 1, prog: 1, popup: 1, fallen: 1, freed: 1, cutoff: 1, mission: 1, opening: 1, cards: 1, move: 1, identified: 1, nodeDown: 1, towerDown: 1, lineDown: 1, snatch: 1, strike: 1, surface: 1, warEnd: 1, captive: 1, node: 1, turned: 1, vanish: 1, blast: 1 };
  async function play() {
    S.playing = true; S.skip = false;
    try {
      while (S.fxq.length) {
        const f = S.fxq.shift(); if (!BEAT[f.k]) continue;
        await beat(f);
      }
    } catch (e) { console.error(e); }
    S.playing = false; S.beat = null; S.arrows = null; S.skip = false; refresh(); pump();
  }
  const T = ms => S.skip ? Promise.resolve() : sleep(S.fast ? ms * 0.35 : ms);
  const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
  function follow(c) { if (c != null && c !== S.city && !S.sel) { S.city = c; hideCard(); } }
  async function beat(f) {
    const st = S.game;
    if (f.k === 'cards') { banner(`Round ${f.round}`, 'New cards are face up', '#f2b33d'); Snd.turn(); return T(700); }
    if (f.k === 'opening') { if (f.step === 'plan') { banner('Reveal', 'Every order shows at once', '#f2b33d'); Snd.radio(); } return T(400); }
    if (f.k === 'move') {
      // gather this reveal's moves into arrows for each city
      const moves = [f]; while (S.fxq.length && S.fxq[0].k === 'move') moves.push(S.fxq.shift());
      const cs = [...new Set(moves.map(m => m.c))]; const c = cs.includes(S.city) ? S.city : cs[0]; follow(c);
      S.arrows = { c, list: moves.filter(m => m.c === c) }; refresh(); Snd.engine(); await T(1300); S.arrows = null; return;
    }
    if (f.k === 'battle') {
      follow(f.c); S.beat = { c: f.c, at: f.at };
      const L = looks(st, f.c, f.s), p = P(st, f.c, f.at);
      for (let i = 0; i < f.rounds.length; i++) {
        const r = f.rounds[i];
        const dice = (list, side) => (list || []).map(q => `<span class="die roll ${q.d >= q.need ? (side === 'h' ? 'hit' : 'ahit') : ''}" title="needs ${q.need}">${q.d}</span>`).join('');
        S.beat.hint = `<span class="step">Battle</span> ${esc(p.n + ' ' + p.name)}, ${esc(cityName(f.c))}${r.first ? ` · ${r.first === 'h' ? 'you strike first' : 'they strike first'}` : ''}`;
        S.beat.html = r.chase ? `<div class="battle"><div class="bs"><h4 style="--c:${A.HUM}">You fall back</h4></div><div class="mid">⚔</div><div class="bs"><h4 style="--c:${L.col}">They fire on you</h4><small>${r.chase} hit</small></div></div>`
          : `<div class="battle"><div class="bs" style="--c:${A.HUM}"><h4>Resistance</h4><div class="dice">${dice(r.h, 'h')}</div><small>${r.hn || 0} hit${r.hn === 1 ? '' : 's'}</small></div><div class="mid">⚔<small>round ${i + 1}</small></div><div class="bs" style="--c:${L.col}"><h4>${esc(L.name || L.who)}</h4><div class="dice">${dice(r.a, 'a')}</div><small>${r.an || 0} hit${r.an === 1 ? '' : 's'}</small></div></div>${r.fallBack ? '<p class="waitline">They stun and capture: the losing side falls back.</p>' : ''}`;
        refresh(); Snd.dice(); await T(380); if ((r.hn || 0) + (r.an || 0)) Snd.guns(); await T(900);
      }
      S.beat.html = `<div class="battle"><div class="bs" style="--c:${A.HUM}"><h4>Resistance</h4><small>lost ${f.hLoss}${f.captured ? ` (${f.captured} taken alive)` : ''}</small></div><div class="mid">${f.win === 'h' ? '✓' : f.win === 'a' ? '✗' : '='}</div><div class="bs" style="--c:${L.col}"><h4>${esc(L.name || L.who)}</h4><small>lost ${f.aLoss}</small></div></div>`;
      refresh(); if (f.win === 'h') Snd.capture(); else if (f.win === 'a') Snd.bad(); await T(800); S.beat = null; return;
    }
    if (f.k === 'terrain') {
      if (['spire', 'nest', 'wired', 'pod'].includes(f.to) || (f.to === 'shell' && (f.tc === 'stripped' || f.tc === 'burstPod'))) return;   // their own beats show these
      const cls = f.to === 'rubble' ? 'fx-dust' : f.to === 'fire' ? 'fx-fire' : f.to === 'growth' ? 'fx-grow' : 'fx-ring', col = f.to === 'fire' ? '#ff7a2a' : f.to === 'growth' ? '#8a6cff' : f.to === 'pen' ? '#e0913a' : f.to === 'scorched' ? '#5a3a2a' : '#b9a58a';
      if (f.c !== S.city && !S.fast) follow(f.c);
      S.flash[f.c + ':' + f.at] = { cls, col }; refresh(); if (f.to === 'rubble' || f.to === 'fire') Snd.boom(); else Snd.build();
      toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} is now ${(f.tc && R.TERRAIN_CAUSE[f.tc] && f.to !== 'fire' ? R.TERRAIN_CAUSE[f.tc] : R.TERRAIN[f.to].name).toLowerCase()}.`);
      await T(900); delete S.flash[f.c + ':' + f.at]; return;
    }
    if (f.k === 'fog') {
      follow(f.c); for (const x of f.spaces) S.fogLift[f.c + ':' + x] = 1; refresh(); await T(80);
      for (const x of f.spaces) S.fogLift[f.c + ':' + x] = 2; refresh(); banner('The fog lifts', `A signal node is down: you can see around ${P(st, f.c, f.at).name} for good`, '#c7b8ff'); Snd.laser();
      await T(1700); for (const x of f.spaces) delete S.fogLift[f.c + ':' + x]; return;
    }
    if (f.k === 'combo') { follow(f.c); S.beat = { c: f.c, at: f.at }; banner(`Combined attack: ${f.name}`, `${E.alienName(st, f.c, f.s)} and ${E.alienName(st, f.c, f.b)} strike together`, '#ff5a4a'); refresh(); Snd.alarm(); Snd.boom(); await T(1600); S.beat = null; return; }
    if (f.k === 'quiet') { banner('Gone quiet', f.text, '#c7b8ff'); Snd.radio(); return T(1800); }
    if (f.k === 'intel') { if (S.viewer === HUMAN || S.fast !== true) await intelBeat(f); else toast(f.ok ? `📡 The humans verified ${f.fields.length} traits about the ${E.markWho(st, f.s)}.` : `📡 The humans' intel was wrong (${f.wrong}).`, f.ok ? 'bad' : 'good'); return; }
    if (f.k === 'unlocked') { toast(`🗝 ${cityName(f.c)}: ${f.count} traits verified. Your counters work now.`, 'guide'); Snd.build(); return T(700); }
    if (f.k === 'tideTurns') { follow(f.c); banner('FULLY KNOWN: the tide turns', `${cityName(f.c)}: you strike first and hit ${E.alienName(st, f.c, f.s)} one better`, '#7dff9a'); Snd.win(); return T(2200); }
    if (f.k === 'bonus') { toast(`⭐ ${cityName(f.c)}: ${E.alienName(st, f.c, f.s)} gained a bonus (why? the Field Guide's "Rewarded by").`, 'bad'); return T(500); }
    if (f.k === 'prog' && f.d < 0) { toast(`▼ ${cityName(f.c)}: their meter falls to ${f.p}%.`, 'good'); return T(450); }
    if (f.k === 'identified') { toast(`📖 Field Guide: the ${E.markWho(st, f.s)} in ${cityName(f.c)} are ${R.races[f.race].name}.`, 'guide'); Snd.build(); return T(500); }
    if (f.k === 'popup') { follow(f.c); S.beat = { c: f.c, at: f.at }; if (f.dice) { S.beat.hint = '<span class="step">Pop-up</span> Rolling for the space…'; S.beat.html = `<div class="acts" style="justify-content:center"><span class="die big roll">${f.dice[0]}</span><span class="die big roll">${f.dice[1]}</span><span class="waitline">District <b>${f.dice[0]}</b>, letter <b>${'ABC'[f.dice[1] <= 2 ? 0 : f.dice[1] <= 4 ? 1 : 2]}</b> → <b>${esc(P(st, f.c, f.at).n + ' ' + P(st, f.c, f.at).name)}</b></span></div>`; Snd.dice(); } refresh(); await T(1300); S.beat = null; return; }
    if (f.k === 'fallen') { banner(`${cityName(f.c)} has fallen`, E.alienName(st, f.c, f.s) + ' took the city', '#d8433a'); Snd.lose(); return T(2000); }
    if (f.k === 'freed') { banner(`${cityName(f.c)} is free`, 'The aliens withdraw', '#7dff9a'); Snd.win(); return T(2000); }
    if (f.k === 'cutoff') { banner(`${cityName(f.c)} is cut off`, 'The clock moves 1 round further away', '#d8433a'); Snd.alarm(); return T(1400); }
    if (f.k === 'mission') { toast(`🎯 ${f.what}. Clock: round ${f.clock}.`, 'good'); Snd.flag(); return T(600); }
    if (f.k === 'nodeDown') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#c7b8ff' }; refresh(); Snd.boom(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'node') { toast(`📍 Link node found in ${cityName(f.c)}.`, 'guide'); return T(400); }
    if (f.k === 'towerDown' || f.k === 'lineDown') { Snd.boom(); return T(600); }
    if (f.k === 'snatch') { toast(`${cityName(f.c)}: ${f.num} civilians taken from ${P(st, f.c, f.at).name}.`, 'bad'); return T(500); }
    if (f.k === 'strike' || f.k === 'surface') { if (f.c === S.city) { S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#c7b8ff' }; refresh(); await T(500); delete S.flash[f.c + ':' + f.at]; } return; }
    if (f.k === 'captive') { toast('🧪 An alien is taken alive: a strong clue.', 'guide'); return T(500); }
    if (f.k === 'vanish') { toast(`${cityName(f.c)}: the aliens landed and vanished.`); return T(500); }
    if (f.k === 'blast') { S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); Snd.boom(); await T(700); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'site') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#9ff2e4' }; refresh(); toast(`${cityName(f.c)}: a build site is laid out at ${P(st, f.c, f.at).name}. Something tall is going up.`); Snd.build(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'strip') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#3fb6a8' }; refresh(); toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} is stripped to the bones. A hauler loads the parts.`, 'bad'); Snd.build(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'haul') { const moves = [f]; while (S.fxq.length && S.fxq[0].k === 'haul') moves.push(S.fxq.shift()); const c = moves.some(m => m.c === S.city) ? S.city : moves[0].c; follow(c); S.arrows = { c, list: moves.filter(m => m.c === c).map(m => ({ from: m.from, to: m.to, o: -1 })) }; refresh(); Snd.engine(); await T(900); S.arrows = null; return; }
    if (f.k === 'deliver') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#9ff2e4' }; refresh(); if (f.grew) banner('The Spire grows', `${cityName(f.c)}: stage ${f.stage} of 4`, '#3fb6a8'); else toast(`${cityName(f.c)}: salvage reaches the build site.`, 'bad'); Snd.build(); await T(f.grew ? 1500 : 700); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'ambushHaul') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); banner('Salvage run ambushed', `${cityName(f.c)}: ${f.vets ? `the parts arm ${f.vets} of your fighters` : 'the hauler is wrecked'}`, '#7dff9a'); Snd.boom(); await T(1300); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'wreck') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ffb347' }; refresh(); toast(`🏗 ${cityName(f.c)}: you tear ${f.num} salvage off their Spire.`, 'good'); Snd.boom(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'nest') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#9bc23a' }; refresh(); toast(`${cityName(f.c)}: ${P(st, f.c, f.at).name} is overgrown. A nest.`, 'bad'); Snd.build(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'breed') { if (f.c === S.city) { S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#d9ff8a' }; refresh(); await T(260); delete S.flash[f.c + ':' + f.at]; } return; }
    if (f.k === 'nestBurn') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-fire', col: '#ff7a2a' }; refresh(); banner(f.num > 1 ? `${f.num} nests burn` : 'A nest burns', `${cityName(f.c)}: scorched ground, never to nest again`, '#ff9a4a'); Snd.boom(); await T(1300); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'wire') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#5fd0ff' }; refresh(); toast(`${cityName(f.c)}: the lights at ${P(st, f.c, f.at).name} blink in a new, polite rhythm. A wired block.`, 'bad'); Snd.radio(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'flicker') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: A.TELL }; refresh(); const tl = R.TELLS.find(t => t.id === f.tell) || R.TELLS[0]; toast(`📻 ${cityName(f.c)}: ${tl.name.toLowerCase()} on your ${R.UNIT.human[f.uk].one} at ${P(st, f.c, f.at).n}.`, 'guide'); Snd.radio(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'spring') { follow(f.c); S.beat = { c: f.c, at: f.at }; S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: A.TELL }; refresh(); banner('Your gear turns', `${cityName(f.c)}: your ${R.UNIT.human[f.uk].one} at ${P(st, f.c, f.at).name} follows other orders now`, '#5fd0ff'); Snd.alarm(); await T(1600); S.beat = null; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'unhijack') { follow(f.c); toast(`🔌 ${cityName(f.c)}: the signal is cut. Your gear at ${P(st, f.c, f.at).name} answers you again.`, 'good'); Snd.flag(); return T(700); }
    if (f.k === 'springFail') { toast(`${cityName(f.c)}: a signal reached for your gear and found nothing to hold.`, 'good'); return T(500); }
    if (f.k === 'dark') { follow(f.c); refresh(); banner(f.on ? `${cityName(f.c)} goes dark` : `${cityName(f.c)} lights up`, f.on ? 'Every signal cut: no hijacks, but no Rally and no sharing intel' : 'Radios and the tower back on', f.on ? '#8d9bb0' : '#ffd27a'); Snd.radio(); return T(1300); }
    // stage 3: pods and captives, walls, rage
    if (f.k === 'pod') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-grow', col: '#ff9ccf' }; refresh(); toast(`${cityName(f.c)}: glossy pods swell out of ${P(st, f.c, f.at).name}. A cluster pod.`, 'bad'); Snd.build(); await T(800); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'held') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#ff9ccf' }; refresh(); toast(`🍇 ${cityName(f.c)}: ${f.num} sealed into ${P(st, f.c, f.at).name}. ${R.POD.timer} rounds to get them out.`, 'bad'); Snd.bad(); await T(900); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'shipOff') { follow(f.c); S.beat = { c: f.c, at: f.at }; S.flash[f.c + ':' + f.at] = { cls: 'fx-ring', col: '#a8326e' }; refresh(); banner(`${f.num} shipped off`, `${cityName(f.c)}: from ${P(st, f.c, f.at).name}, gone for good`, '#c2457f'); Snd.lose(); await T(1700); S.beat = null; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'podBurst') { follow(f.c); S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#ff9ccf' }; refresh(); banner(f.num ? 'Rescued in time' : 'Pod burst open', `${cityName(f.c)}: ${f.num ? `${f.num} freed from the pod at ${P(st, f.c, f.at).name}` : `the pod at ${P(st, f.c, f.at).name} is an empty husk`}`, '#7dff9a'); Snd.win(); await T(1500); delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'podFree') { if (f.how !== 'rescue') toast(`${cityName(f.c)}: ${f.num} captive${f.num > 1 ? 's' : ''} get away from the wreck of ${P(st, f.c, f.at).name}.`, 'good'); else if (!S.fxq.some(q => q.k === 'podBurst' && q.c === f.c && q.at === f.at)) { follow(f.c); banner('Rescued in time', `${cityName(f.c)}: ${f.num} freed at ${P(st, f.c, f.at).name}`, '#7dff9a'); Snd.win(); return T(1300); } return T(400); }
    if (f.k === 'wall') {
      // the walls that go up together, shown together
      const ws = [f]; while (S.fxq.length && S.fxq[0].k === 'wall') ws.push(S.fxq.shift());
      const c = ws.some(w => w.c === S.city) ? S.city : ws[0].c; follow(c); const mine = ws.filter(w => w.c === c), C = E.CITY(st, c);
      S.flashE = {}; for (const w of mine) S.flashE[c + ':' + w.e] = 1; refresh(); Snd.build();
      const ring = mine.filter(w => w.ring).length; toast(`🧱 ${cityName(c)}: ${mine.length > 1 ? `${mine.length} walls go up` : `a wall goes up across ${C.spaces[C.edges[mine[0].e].a].n}-${C.spaces[C.edges[mine[0].e].b].n}`}${ring ? ` (${ring > 1 ? ring + ' of them' : ''} into your tower or a gateway)` : ''}.`, ring ? 'bad' : '');
      await T(1000); S.flashE = {}; return;
    }
    if (f.k === 'breach') { follow(f.c); S.flashE = { [f.c + ':' + f.e]: 1 }; S.flash[f.c + ':' + f.at] = { cls: 'fx-dust', col: '#e9dfc4' }; refresh(); toast(`🔨 ${cityName(f.c)}: your crew knocks down the wall ${P(st, f.c, f.at).n}-${P(st, f.c, f.to).n}${f.num > 1 ? ` and ${f.num - 1} more` : ''}${f.lost ? '. The rubble takes one of them.' : '.'}`, 'good'); Snd.boom(); await T(900); S.flashE = {}; delete S.flash[f.c + ':' + f.at]; return; }
    if (f.k === 'enraged') { follow(f.c); refresh(); banner(`${cap1(E.alienName(st, f.c, f.s))} in ${cityName(f.c)} are ${f.more ? 'angrier still' : 'enraged'}!`, 'They hit harder and land more while it lasts. Why? The Field Guide\'s "Provoked by".', '#ff5a4a'); Snd.alarm(); return T(1900); }
    if (f.k === 'calm') { toast(`${cityName(f.c)}: ${E.alienName(st, f.c, f.s)} calm down.`, 'good'); return T(500); }
    if (f.k === 'warEnd') return T(300);
  }

  // ================= the Field Guide =================
  // A card per alien race in this city: its 10 traits (names shown from the start), each a big dropdown on a phone
  // and a compact grid on a wide screen. Clues strike values out; your picks are kept on this device; Share intel
  // sends them (all right: verified ✓ and locked; any wrong: you're told how many, and pay for it).
  const pickKey = (c, s) => c + ':' + s;
  function picksOf(c, s) { return S.picks[pickKey(c, s)] || (S.picks[pickKey(c, s)] = {}); }
  function savePicks() { if (S.game) store.set('ls:picks:' + S.game.gid, S.picks); }
  // the progress meter's history, as a strip (▲ rises, ▼ drops)
  function meterHTML(st, s) {
    const ph = st.seats[s].ph || []; if (!ph.length) return '';
    const last = ph[ph.length - 1].p;
    return `<div class="meter" aria-label="Their progress meter: ${last} percent"><div class="mbar"><i style="width:${last}%"></i><span>${last}%</span></div><div class="mhist">${ph.slice(-12).map(h => `<span class="${h.d > 0 ? 'up' : h.d < 0 ? 'down' : ''}" title="Round ${h.r}: ${h.p}%">${h.d > 0 ? '▲' : h.d < 0 ? '▼' : '·'}<small>R${h.r}</small></span>`).join('')}</div></div>`;
  }
  // the provoked meter's history: when it was enraged (the reason is a trait you work out)
  function rageHTML(st, s) {
    const rg = (st.seats[s].rg || []).slice(-12), on = E.enraged(st, s);
    return `<div class="rage ${on ? 'on' : ''}" aria-label="${on ? 'Enraged' : 'Calm'}"><b>${on ? `😠 Enraged (${st.seats[s].prov})` : '😐 Calm'}</b>${rg.map(h => `<span class="${h.n ? 'up' : ''}" title="Round ${h.r}${h.n ? ': provoked' : ''}">${h.n ? '😠' : '·'}<small>R${h.r}</small></span>`).join('')}</div>`;
  }
  function knowBar(k) {
    return `<div class="kbar" aria-label="${k.count} of ${k.total} traits verified">${Array.from({ length: k.total }, (x, i) => `<i class="${i < k.count ? 'on' : ''}${i === R.KNOW.counters - 1 ? ' five' : ''}"></i>`).join('')}<span>${k.count} / ${k.total} verified${k.full ? ' · FULLY KNOWN' : k.unlocked ? ' · counters work' : ` · counters at ${R.KNOW.counters}`}</span></div>`;
  }
  function fieldGuide(c0) {
    const st = S.game; S.guideCity = c0 == null ? S.city : c0;
    const o = overlay('<div class="guide" role="dialog" aria-label="Field Guide"></div>');
    const box = o.querySelector('.guide');
    const draw = () => {
      const st = S.game, c = S.guideCity, g = st.guide[c] || {}, me = S.viewer;
      let h = `<h2>📖 Field Guide <small>${esc(cityName(c))} cell · round ${st.round}</small></h2><div class="classif">EYES ONLY</div>`;
      h += `<div class="gtabs" role="tablist">${st.cities.map((x, k) => `<button role="tab" data-c="${k}" aria-selected="${k === c}">${esc(E.CITY(st, k).name)}${E.cutOff(st, k) && x.status === 'fight' ? ' ✂' : ''}</button>`).join('')}</div>`;
      // an alien seat: what the humans have verified about it, city by city, and its own values
      if (me > 0) {
        const V = vaultOf(me);
        h += `<p>You are <b>${esc(V ? R.races[V.race].name : 'an alien')}</b>. What the humans have verified about you:</p><ul>${st.cities.map((x, k) => { const kk = E.knowledge(st, k, me); return `<li>${esc(E.CITY(st, k).name)}: ${kk.count} of ${kk.total}${kk.full ? ' (fully known)' : kk.unlocked ? ' (their counters work)' : ''}</li>`; }).join('')}</ul>`;
        if (V && V.vals) h += `<div class="fields mine">${st.seats[me].fields.filter(f => f !== 'marks').map(f => `<div class="fld"><b>${esc(R.FIELDS[f].name)}</b><span class="val">${esc(H.valueName(f, V.vals[f]))}</span></div>`).join('')}</div>${meterHTML(st, me)}`;
      }
      const seat = st.cities[c].seat, species = Object.keys(g).map(Number).filter(s => g[s].seen);
      if (me === HUMAN && !species.length) h += `<p>No aliens sighted here yet. Their ${R.KNOW.active} traits show once you meet them: clues come from battles, their progress meter, bonuses, studied wrecks, captives, scouts and intel.</p>`;
      const d = draftOf(HUMAN, 'plan'), shares = (d && d.plan && d.plan.share) || [];
      const canShare = me === HUMAN && st.wait && st.wait.kind === 'plan' && st.wait.seal[HUMAN] == null && seatIsMine(HUMAN);
      if (me === HUMAN) for (const s of species) {
        const e = g[s], k = E.knowledge(st, c, s), L = looks(st, c, s), mk = st.seats[s].mark, pk = picksOf(c, s);
        const mname = (t, id) => (R.MARKS[t].find(m => m.id === id) || {}).name || id;
        h += `<div class="gsp"><div class="sil">${A.alien('g', { sig: L.sig, mk: mk.g, col: L.col })}</div><div><h3>The ${esc(L.who)}</h3><div class="marks">Signature: ${esc(mname('sig', mk.sig))}.</div>${knowBar(k)}${s === seat ? meterHTML(st, s) + rageHTML(st, s) : ''}</div></div>`;
        h += `<div class="fields">`;
        for (const f of st.seats[s].fields) {
          const F = R.FIELDS[f], ver = k.ver[f];
          if (f === 'marks') { const seenK = (e.mk || []); h += `<div class="fld ${ver ? 'ver' : ''}"><label>${esc(F.name)} ${ver ? '✓' : ''}</label><div class="sub">${['g', 'h', 'f'].map(t => seenK.includes(t) ? `${esc(mname(t, mk[t]))} (${t === 'g' ? 'ground' : t === 'h' ? 'heavy' : 'flyer'})` : '').filter(Boolean).join('; ') || 'Not seen yet'}${ver ? '' : ' · verified once two kinds are seen'}</div></div>`; continue; }
          const out = (e.fo || {})[f] || [], single = (e.fs || {})[f] || [], left = F.values.filter(v => !out.includes(v));
          if (ver != null) { h += `<div class="fld ver"><label>${esc(F.name)} ✓</label><div class="locked">${esc(H.valueName(f, ver))}</div>${k.unlocked ? `<div class="sub ctr">🗝 ${esc(F.counter)}</div>` : ''}</div>`; continue; }
          if (pk[f] != null && out.includes(pk[f])) delete pk[f];
          const opts = `<option value="">${left.length === 1 ? 'Only one left: pick it' : `? (${left.length} left)`}</option>` + F.values.map(v => `<option value="${esc(v)}" ${out.includes(v) ? 'disabled' : ''} ${pk[f] === v ? 'selected' : ''}>${out.includes(v) ? '✗ ' : ''}${esc(H.valueName(f, v))}${single.includes(v) && !out.includes(v) ? ' (single sighting)' : ''}</option>`).join('');
          h += `<div class="fld ${pk[f] ? 'picked' : ''}"><label for="fs-${s}-${f}">${esc(F.name)}</label><select id="fs-${s}-${f}" data-f="${f}" data-s="${s}">${opts}</select><div class="sub">${esc(H.fieldLine(f))}${out.length ? ` · ${out.length} struck out` : ''}</div></div>`;
        }
        h += `</div>`;
        // Share intel: needs 5 filled (verified plus your picks)
        const nPick = Object.keys(pk).filter(f => k.ver[f] == null).length, filled = k.count + nPick, on = shares.find(q => q.c === c && q.s === s);
        if (s === seat && !k.full) {
          h += `<div class="sharerow"><button class="btn ${on ? 'go' : ''}" data-share="${s}" ${canShare ? '' : 'aria-disabled="true"'}>${on ? '✓ Sharing intel this round (tap to cancel)' : `📡 Share intel (${filled}/${R.KNOW.share} filled)`}</button><span>${canShare ? `Takes ${esc(cityName(c))}'s round: your troops there hold still. All right: verified. Any wrong: you're told how many, and it costs you.` : 'You can share intel while planning.'}</span></div>`;
        }
        if (k.full && k.weak) h += `<p class="gfacts">Fully known: the tide turns here. Their weakness also opens up.</p>`;
        const tw = k.ver.team; if (tw) h += `<p class="gfacts">${esc(R.TEAMWORK[tw].name)}: ${esc(R.TEAMWORK[tw].line)}${['thrives', 'leans', 'leader'].includes(tw) ? ' Cut its link: it is weaker alone.' : tw === 'lone' ? ' Leave its link alone: it fights better cut off.' : ''}</p>`;
      }
      // tells: how your own gear looks once something else is listening through it
      if (me === HUMAN) { const fl = (st.flk || []).filter(f => f.c === c).slice(-4).reverse(); h += `<div class="tells"><b>📻 Tells on your own gear</b><span>If a mind reaches your Technicals or Scouts, they keep your colours but show a tell: ${R.TELLS.map(t => esc(t.name.toLowerCase())).join('; ')}. Going dark cuts every signal in a city.</span>${fl.length ? `<span>Seen here: ${fl.map(f => { const u = st.u.find(q => q.id === f.id); return `R${f.r} ${u ? esc(R.UNIT.human[u.k].one) : 'gear'}`; }).join(', ')}</span>` : ''}</div>`; }
      h += `<div class="ends" style="justify-content:space-between"><span style="font-size:12px">${me === HUMAN ? 'Struck-out values can\'t be picked. Cities whose tower you hold share what is verified by radio each round.' : ''}</span><button class="btn go" data-close>Close</button></div>`;
      box.innerHTML = h;
      box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { S.guideCity = +b.dataset.c; draw(); });
      box.querySelectorAll('select[data-f]').forEach(sel => sel.onchange = () => { const pk = picksOf(S.guideCity, +sel.dataset.s); if (sel.value) pk[sel.dataset.f] = sel.value; else delete pk[sel.dataset.f]; savePicks(); Snd.pick(); const dd = draftOf(HUMAN, 'plan'); if (dd && dd.plan && dd.plan.share) { const q = dd.plan.share.find(z => z.c === S.guideCity && z.s === +sel.dataset.s); if (q) q.picks = sharePicksNow(S.guideCity, +sel.dataset.s); } draw(); });
      box.querySelectorAll('[data-share]').forEach(b => b.onclick = () => toggleShare(S.guideCity, +b.dataset.share, draw));
      box.querySelector('[data-close]').onclick = () => closeOverlay(o);
    };
    draw();
  }
  function sharePicksNow(c, s) { const st = S.game, k = E.knowledge(st, c, s), pk = picksOf(c, s), out = {}; for (const f in pk) if (k.ver[f] == null && st.seats[s].fields.includes(f)) out[f] = pk[f]; return out; }
  function toggleShare(c, s, after) {
    const st = S.game; if (!(st.wait && st.wait.kind === 'plan' && st.wait.seal[HUMAN] == null && seatIsMine(HUMAN))) return toast('You can share intel while planning.', 'bad');
    const d = newDraft(HUMAN, 'plan'); d.plan.share = d.plan.share || [];
    const i = d.plan.share.findIndex(q => q.c === c);
    if (i >= 0) { d.plan.share.splice(i, 1); if (!d.plan.share.length) delete d.plan.share; Snd.pick(); keepDrafts(); after && after(); return refresh(); }
    const q = { c, s, picks: sharePicksNow(c, s) }, keep = d.plan.orders.filter(o => !o.ids.some(id => { const u = st.u.find(z => z.id === id); return u && u.c === c; }));
    const err = E.shareError(st, d.plan.share.concat([q]), keep); if (err) { toast(err, 'bad'); Snd.bad && Snd.bad(); if (!d.plan.share.length) delete d.plan.share; return; }
    if (keep.length !== d.plan.orders.length) toast(`Your orders in ${cityName(c)} are cleared: sharing takes the city's round.`);
    d.plan.orders = keep; d.plan.share.push(q); Snd.build(); keepDrafts(); after && after(); refresh();
  }
  // the Share intel moment: each field stamped ✓ in turn, or a red INTEL WRONG and its penalty
  async function intelBeat(f) {
    const st = S.game, names = (f.fields || []).map(q => R.FIELDS[q] ? R.FIELDS[q].name : q);
    const o = overlay(`<div class="guide intel" role="dialog" aria-label="Share intel"><h2>📡 Share intel <small>${esc(cityName(f.c))}</small></h2><ul class="ilist">${names.map(n => `<li>${esc(n)}<b></b></li>`).join('')}</ul></div>`);
    const lis = [...o.querySelectorAll('.ilist li')];
    for (const li of lis) { await T(S.fast ? 60 : 380); li.classList.add('chk'); li.querySelector('b').textContent = f.ok ? '✓' : '?'; Snd.pick(); }
    await T(S.fast ? 80 : 300);
    const box = o.querySelector('.guide'), sEl = el('div', 'stamp' + (f.ok ? ' ok' : ''), f.ok ? 'VERIFIED' : `INTEL WRONG: ${f.wrong}`); box.appendChild(sEl);
    if (!f.ok) { const pen = R.INTEL_PENALTY.find(p => p.id === f.pen); box.appendChild(el('p', 'penl', `${f.wrong} of your ${f.num} picks ${f.wrong > 1 ? 'are' : 'is'} wrong, not which. ${pen ? esc(pen.name + ': ' + pen.line) : ''}`)); Snd.bad(); }
    else { lis.forEach(li => li.classList.add('ok')); Snd.win(); }
    // a wrong share: forget those picks, so the player thinks again
    if (!f.ok) { const pk = picksOf(f.c, f.s); for (const q of f.fields || []) delete pk[q]; savePicks(); }
    await T(S.fast ? 300 : 1900); closeOverlay(o);
  }
  $('#guideBtn').onclick = () => fieldGuide(S.city);

  // ================= the overview: three cities, the human lines, the alien links as the viewer knows them =================
  function overview() {
    const st = S.game, me = S.viewer, V = vaultOf(me);
    const pos = [[70, 60], [290, 60], [180, 200]];
    let svg = `<svg viewBox="0 0 360 250" role="img" aria-label="The three cities and the links between them">`;
    // alien links: the human's view is a guess (dotted) until a city goes quiet; an alien sees its own network
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      if (!st.cities[a] || !st.cities[b]) continue;
      const sa = st.cities[a].seat, sb = st.cities[b].seat, broken = st.seats[sa].quiet || st.seats[sb].quiet;
      const [x1, y1] = pos[a], [x2, y2] = pos[b], alienView = me > 0 && (sa === me || sb === me);
      const mx = (x1 + x2) / 2 + (b === 2 ? (a === 0 ? -34 : 34) : 0), my = (y1 + y2) / 2 + (b === 2 ? 0 : 44);
      svg += `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#c59cff" stroke-width="${alienView && !broken ? 4 : 3}" stroke-dasharray="${broken ? '3 12' : alienView ? '' : '4 7'}" opacity="${broken ? 0.4 : 0.85}"/>`;
      svg += `<text x="${mx}" y="${my + (b === 2 ? 0 : 6)}" font-size="17" text-anchor="middle" fill="#c59cff" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0f1724" stroke-width="4">${broken ? '✕ broken' : alienView ? 'your link' : '? link'}</text>`;
    }
    for (const L of st.lines) {
      const [x1, y1] = pos[L.a], [x2, y2] = pos[L.b], open = E.lineOpen(st, L, L.a) || E.lineOpen(st, L, L.b);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${L.blown ? '#d8433a' : open ? '#ffd27a' : '#6a7686'}" stroke-width="${L.t === 'rail' ? 4 : 7}" stroke-dasharray="${L.blown ? '6 6' : L.t === 'rail' ? '12 5' : ''}"/>`;
      svg += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 9}" font-size="17" text-anchor="middle" fill="${open ? '#ffd27a' : '#c9d3df'}" font-family="Barlow Condensed,sans-serif" paint-order="stroke" stroke="#0f1724" stroke-width="4">${L.t === 'hwy' ? '🛣' : '🚆'} ${L.blown ? 'blown' : open ? 'open' : 'cut'}</text>`;
    }
    st.cities.forEach((cs, c) => {
      const [x, y] = pos[c], col = cs.status === 'fallen' ? '#d8433a' : cs.status === 'freed' ? '#7dff9a' : E.cutOff(st, c) ? '#ff9a6a' : '#ffd27a';
      svg += `<g data-c="${c}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="34" fill="#1b2738" stroke="${col}" stroke-width="3"/><text x="${x}" y="${y + 2}" font-size="22" font-weight="800" text-anchor="middle" fill="${col}" font-family="Barlow Condensed,sans-serif">${esc(E.CITY(st, c).short)}</text><text x="${x}" y="${y + 21}" font-size="14" text-anchor="middle" fill="#e8eef6" font-family="Barlow Condensed,sans-serif">${cs.status === 'fallen' ? 'fallen' : cs.status === 'freed' ? 'free' : E.cutOff(st, c) ? '✂ cut off' : 'holding'}</text></g>`;
    });
    svg += '</svg>';
    const cards = st.cities.map((cs, c) => {
      const s = cs.seat, seat = st.seats[s], k = E.knowledge(st, c, s), L = looks(st, c, s);
      const who = me === s && V ? R.races[V.race].name + ' (you)' : k.id || L.race ? R.races[k.id || L.race].name : 'The ' + L.who;
      const nodes = me === s && V ? `${V.nodes.length - seat.nd.filter(Boolean).length} of your ${V.nodes.length} nodes live` : `${seat.nk.length} link node${seat.nk.length === 1 ? '' : 's'} found, ${seat.nd.filter(Boolean).length} destroyed`;
      return `<div class="who" style="--c:${L.col}" data-c="${c}" role="button"><div style="flex:1"><b>${esc(cityName(c))}</b> · ${cs.status === 'fallen' ? '☠ fallen' : cs.status === 'freed' ? '🕊 free' : 'grip ' + cs.grip}<br><small>📡 Tower: ${E.towerHeld(st, c) ? 'yours' : cs.tower === 'gone' ? 'destroyed' : 'lost'} · Lines: ${E.isolated(st, c) ? 'cut (no troop moves)' : 'open'}${E.silent(st, c) && cs.status === 'fight' ? ' · no radio: no shared notes, no Rally' : ''}${cs.dark && cs.status === 'fight' ? ' · 🌑 dark' : ''}<br>${esc(who)} · ${esc(nodes)}${seat.quiet ? ' · gone quiet' : ''}${E.enraged(st, s) && cs.status === 'fight' ? ' · 😠 enraged' : ''}${(cs.wall || []).some(w => w != null) ? ` · 🧱 ${(cs.wall || []).filter(w => w != null).length} walls` : ''}${(st.caps || []).some(q => q.c === c) ? ` · 🍇 ${(st.caps || []).filter(q => q.c === c).reduce((n, q) => n + q.n, 0)} held` : ''} · Field Guide: ${k.count}/${k.total} verified${(seat.ph || []).length ? ` · meter ${seat.ph[seat.ph.length - 1].p}%` : ''}${me === HUMAN && k.ver.team ? (['thrives', 'leans', 'leader'].includes(k.ver.team) ? ' · cut this link: they\'re weaker alone' : k.ver.team === 'lone' ? ' · they fight better cut off' : '') : ''}</small></div></div>`;
    }).join('');
    const o = overlay(`<div class="sheet ovw"><h2>The three cities</h2>${svg}<div class="ovkey"><span>🛣 highway</span><span>🚆 rail</span><span style="color:#c59cff">┄ alien link: a guess until a city goes quiet</span></div>${cards}<div class="ends"><button class="btn go" data-close>Back</button></div></div>`);
    o.querySelectorAll('[data-c]').forEach(g => g.addEventListener('click', () => { S.city = +g.dataset.c; closeOverlay(o); refresh(); }));
  }
  // ================= the end =================
  function gameOver(force) {
    const st = S.game; if (!st || !st.result) return; if (S.overShown && !force) return; S.overShown = true;
    clearTimeout(S.botT); report(st);
    const res = st.result, Lv = R.LEVELS[res.level], human = S.viewer === HUMAN, won = human ? res.humansWin : !res.humansWin || st.cities[st.seats[S.viewer].c].status === 'fallen';
    const ach = store.get('ls:ach', {}); if (human || res.level === 'annihilation' || res.level === 'alien') { ach['lvl-' + res.level] = ach['lvl-' + res.level] || Date.now(); store.set('ls:ach', ach); }
    if (S.mode === 'online' && S.doc) Saves.forgetRoom(S.doc.code); else Saves.clearLocal();
    if (won) Snd.win(); else Snd.lose();
    const cityRow = (cs, c) => { const s = cs.seat, a = st.audit[s]; const race = a ? R.races[a.race].name : E.alienName(st, c, s); return `<tr><td><b>${esc(cityName(c))}</b></td><td>${cs.status === 'fallen' ? '☠ fallen' : cs.status === 'freed' ? '🕊 freed' : 'held'}</td><td>${esc(race)}</td><td>${a ? (a.ok ? '✓ fair play' : '⚠ ' + esc(a.problems.join('; '))) : '…'}</td></tr>`; };
    const before = st.cities.map((cs, c) => `<figure><figcaption>${esc(cityName(c))}: before</figcaption>${miniMap(st, c, true)}</figure><figure><figcaption>after</figcaption>${miniMap(st, c, false)}</figure>`).join('');
    const o = overlay(`<div class="sheet"><h2>${esc(Lv.name)}</h2><p>${esc(Lv.line)} ${res.humansWin ? 'The resistance wins the war.' : Lv.side === 'alien' ? 'The aliens win the war.' : 'Nobody wins outright.'} Round ${res.round}; ${st.missions} missions; ${st.cutoffs} cities cut off.</p>
      <table>${st.cities.map(cityRow).join('')}</table>
      <h3>Achievements</h3>${H.ACH.map(a => `<div class="ach ${ach[a.id] ? 'got' : 'no'}"><span>${ach[a.id] ? '🏅' : '🔒'}</span><div><b>${esc(a.name)}</b><br><small>${esc(a.line)}</small></div></div>`).join('')}
      <h3>The cities, before and after</h3><div class="endcity">${before}</div>
      <div class="ends"><button class="btn" id="eLog">Stay and look</button><button class="btn go" id="eNew">New war</button></div></div>`);
    o.querySelector('#eNew').onclick = () => { closeOverlay(o); showTitle(); };
    o.querySelector('#eLog').onclick = () => closeOverlay(o);
  }
  function miniMap(st, c, before) {
    const C = E.CITY(st, c), cs = st.cities[c];
    let s = `<svg viewBox="-4 -4 108 108" style="width:100%;height:auto;display:block">`;
    C.edges.forEach((e, i) => { const a = C.spaces[e.a], b = C.spaces[e.b], w = !before && (cs.wall || [])[i] != null; s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${w ? '#e9dfc4' : '#8d9bb0'}" stroke-width="${w ? 2.4 : 1}" opacity="${w ? 0.95 : 0.5}"/>`; });
    C.spaces.forEach((p, x) => { const t = before ? 'ok' : cs.sp[x].t; const col = { ok: '#3a5a7a', rubble: '#7a6450', fire: '#ff6a2a', shell: before || cs.sp[x].tc !== 'stripped' ? '#55585f' : '#2e5a56', pen: '#e0913a', growth: '#8a6cff', caved: '#222', spire: '#3fb6a8', nest: '#9bc23a', scorched: '#1c1714', wired: '#5fd0ff', pod: '#a8326e' }[t] || '#3a5a7a'; s += `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${col}"/>`; });
    return s + '</svg>';
  }
  function report(st) {
    if (S.reported) return; S.reported = true;
    const humanWon = st.result.humansWin;
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + st.gid, mode: S.mode === 'online' ? 'online' : S.mode === 'pass' ? 'pass' : 'bots', rounds: st.round,
      players: st.seats.map((p, i) => ({ name: p.name, cid: S.mode === 'online' ? (p.bot ? null : ((S.doc.seats.find(q => q.seat === i) || {}).cid || null)) : (p.bot ? null : (i === S.viewer ? ME : null)), bot: p.bot, local: seatIsMine(i), place: (i === HUMAN) === humanWon ? 1 : 2, won: (i === HUMAN) === humanWon })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ================= small UI parts =================
  function banner(title, sub, col) { const b = $('#banner'); b.innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.setProperty('--c', col || 'var(--amber)'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  function toast(t, cls) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast' + (cls ? ' ' + cls : ''), esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, window.LS_TOAST_MS || 3200); }
  function overlay(html, cls) { const o = el('div', 'overlay' + (cls ? ' ' + cls : ''), html); $('#overlayRoot').appendChild(o); o.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeOverlay(o)); if (!cls) o.addEventListener('click', e => { if (e.target === o) closeOverlay(o); }); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function sheet(html) { return overlay(`<div class="sheet">${html}</div>`); }
  function confirmSheet(title, text, yes, fn) { const c = sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn war" id="yes">${esc(yes)}</button></div>`); c.querySelector('#yes').onclick = () => { closeOverlay(c); fn(); }; }
  function rules() { const o = sheet(`<h2>How to play</h2>${H.rulesHTML()}<div class="ends"><button class="btn go" data-close>Got it</button></div>`); return o; }
  function achievements() { const ach = store.get('ls:ach', {}); sheet(`<h2>Achievements</h2><p>One for each way a war can end.</p>${H.ACH.map(a => `<div class="ach ${ach[a.id] ? 'got' : 'no'}"><span>${ach[a.id] ? '🏅' : '🔒'}</span><div><b>${esc(a.name)}</b><br><small>${esc(a.line)}</small></div></div>`).join('')}<div class="ends"><button class="btn go" data-close>Close</button></div>`); }
  function menu() {
    const o = sheet(`<h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mGuide">📖 Field Guide</button><button id="mOver">◎ The three cities</button><button id="mLog">📻 Radio log</button><button id="mFast">Fast bots: ${S.fast ? 'on' : 'off'}</button><button id="mSound">Sound: ${Snd.on ? 'on' : 'off'}</button><button id="mTour">Show the tour</button><button id="mQuit">Save and quit to title</button></div><div class="ends"><button class="btn go" data-close>Back</button></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mGuide').onclick = () => { closeOverlay(o); fieldGuide(S.city); };
    o.querySelector('#mOver').onclick = () => { closeOverlay(o); overview(); };
    o.querySelector('#mLog').onclick = () => { closeOverlay(o); const st = S.game; sheet(`<h2>Radio log</h2><div style="font-size:14px;line-height:1.4">${st.log.slice(-60).reverse().map(l => `<div style="padding:3px 0;border-bottom:1px solid rgba(255,255,255,.08)"><b>R${l.r}</b> ${l.c != null ? esc(E.CITY(st, l.c).short) + ': ' : ''}${esc(l.t)}</div>`).join('')}</div><div class="ends"><button class="btn go" data-close>Close</button></div>`); };
    o.querySelector('#mFast').onclick = () => { S.fast = !S.fast; store.set('ls:fast', S.fast); closeOverlay(o); menu(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); menu(); };
    o.querySelector('#mTour').onclick = () => { closeOverlay(o); startTour(); };
    o.querySelector('#mQuit').onclick = () => { closeOverlay(o); saveLocal(); Saves.flush(); showTitle(); };
  }
  $('#menuBtn').onclick = menu;
  $('#pauseBtn').onclick = pause;
  function pause() {
    if (S.mode === 'online') { if (S.room) S.room.edit(d => { d.paused = { by: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'The war waits. Your game is saved on this device.', resume: () => { S.paused = false; pump(); }, quit: () => { S.paused = false; showTitle(); }, quitLabel: 'Save and quit' });
  }
  $('#viewBtn').onclick = () => {
    if (S.view === '2d') { if (!window.LSRender3D) return toast('3D isn\'t available on this device.'); try { if (!S.R3) S.R3 = window.LSRender3D.Renderer($('#cv3d'), { tap: x => onTap(x) }); S.view = '3d'; $('#cv3d').classList.remove('hidden'); $('#mapWrap').classList.add('hidden'); S.R3.resize(); } catch (e) { S.R3 = null; return toast('3D isn\'t available on this device.'); } }
    else { S.view = '2d'; $('#cv3d').classList.add('hidden'); $('#mapWrap').classList.remove('hidden'); }
    refresh();
  };

  // ---------- the guided tour (the first war as the resistance) ----------
  function maybeTour() { if (S.viewer === HUMAN && !store.get('ls:tour', null) && S.game.round === 1) setTimeout(startTour, 600); }
  function startTour() { S.tour = { i: 0 }; renderTour(); }
  function renderTour() {
    const box = $('#coach'); document.querySelectorAll('.coachHi').forEach(e => e.classList.remove('coachHi'));
    if (!S.tour) { box.classList.add('hidden'); return; }
    const t = H.TOUR[S.tour.i]; box.classList.remove('hidden');
    box.innerHTML = `<p><b>${esc(t.t)}</b> (${S.tour.i + 1}/${H.TOUR.length})</p><p>${esc(t.x)}</p><div class="cb"><button class="btn small ghost" id="tSkip">Skip tour</button><span style="flex:1"></span><button class="btn small go" id="tNext">${S.tour.i + 1 < H.TOUR.length ? 'Next' : 'Done'}</button></div>`;
    const tg = document.querySelector(t.at); if (tg) tg.classList.add('coachHi');
    box.querySelector('#tSkip').onclick = () => { S.tour = null; store.set('ls:tour', 'done'); renderTour(); };
    box.querySelector('#tNext').onclick = () => { S.tour.i++; if (S.tour.i >= H.TOUR.length) { S.tour = null; store.set('ls:tour', 'done'); } renderTour(); };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (S.playing) S.skip = true; hideCard(); } });
})();
