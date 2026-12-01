/* Silent Deep: setup, planning orders for the Nautilus and the fleet, the hand-over curtain, the online referee
 * (sealed and encrypted orders: the room never holds the sub's position), pause/save/continue, results and the reveal. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SD = window.SD, Net = window.GameNet, Saves = window.GameSave, Snd = window.SDSound, GAME_ID = 'silent-deep';
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local');
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } } };
  const fastBots = () => !!store.get('sd:fast', false);
  const S = { mode: null, game: null, setup: null, viewer: null, view: null, plan: null, planKey: null, tool: 'course', sel: null, paused: false, overShown: false, reported: false, seen: {}, room: null, doc: null, acting: false, lastKey: null, remoteViews: {}, pendingA: {}, refBusy: false, verify: null };
  window.__sd = S;
  const profile = store.get('arcade:profile', {}) || {};
  $('#myName').value = profile.name || '';
  const myName = () => ($('#myName').value.trim() || 'Captain').slice(0, 16);
  $('#myName').addEventListener('change', () => { const p = store.get('arcade:profile', {}) || {}; p.name = myName(); store.set('arcade:profile', p); if (S.room && S.doc && S.doc.status === 'lobby') S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.name = myName(); }); });
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');

  // ---------- options ----------
  const opt = { tab: 'bots', mode: 'hunt', obj: 'card', side: 'sub', cmd: 1, joinSide: 'sub', seats: null };
  const seg = (sel, attr, fn) => $(sel).querySelectorAll('button').forEach(b => b.onclick = () => { $(sel).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); fn(b.dataset[attr]); Snd.sel(); });
  seg('#modePick', 'm', v => { opt.mode = v; notes(); buildPass(); syncLobbySetup(); });
  seg('#objPick', 'o', v => { opt.obj = v; notes(); syncLobbySetup(); });
  seg('#sidePick', 's', v => { opt.side = v; notes(); });
  seg('#cmdPick', 'n', v => { opt.cmd = +v; });
  seg('#joinSide', 's', v => { opt.joinSide = v; });
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b ? 'true' : 'false')); opt.tab = b.dataset.tab; for (const t of ['bots', 'pass', 'online']) $('#tab-' + t).classList.toggle('hidden', t !== opt.tab); Snd.sel(); });
  function notes() {
    const m = { hunt: 'One Nautilus against the fleet.', coop: 'Two Nautilus-class boats work together: either one completing its objective wins for both.', duel: 'Two rival boats race for their own objectives; the fleet hunts them both.' }[opt.mode];
    const o = { card: 'The sub picks one secret card: a harbour, the sunken city, or a raid. The fleet must work out which.', harbour: 'The sub picks one of three secret harbours and must dock there.', raid: 'The sub must score 8 points: hit ships, cut buoy cables, destroy probes.' }[opt.obj];
    $('#modeNote').textContent = `${m} ${o} 16 turns, about 20 to 30 minutes.`;
    $('#cmdLbl').textContent = opt.side === 'sub' ? 'Alien commanders (bots)' : 'Alien commanders (you and bots)';
  }
  notes();
  const sndLabel = () => { $('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off'; };
  sndLabel(); $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  $('#rulesBtn').onclick = rules;
  // one device: seats
  function buildPass() {
    const subs = opt.mode === 'hunt' ? 1 : 2;
    if (!opt.seats || opt.seats.filter(s => s.side === 'sub').length !== subs) opt.seats = [{ name: myName(), side: 'sub', bot: false }].concat(subs > 1 ? [{ name: 'Player 2', side: 'sub', bot: true }] : []).concat([{ name: 'Player ' + (subs + 1), side: 'alien', bot: false }]);
    const box = $('#passSeats'); box.innerHTML = '';
    opt.seats.forEach((s, i) => {
      const r = el('div', 'seat', `<span class="dot" style="background:${s.side === 'sub' ? '#c9a24a' : '#46e8ff'}">${s.side === 'sub' ? '⚓' : '◆'}</span><input class="field" maxlength="16" value="${esc(s.name)}" aria-label="Name"><div class="seg"><button data-v="p" aria-pressed="${!s.bot}">Person</button><button data-v="b" aria-pressed="${s.bot}">Bot</button></div>${s.side === 'alien' && opt.seats.filter(q => q.side === 'alien').length > 1 ? '<button class="btn ghost small" aria-label="Remove">✕</button>' : ''}`);
      r.querySelector('input').onchange = e => { s.name = e.target.value.slice(0, 16); };
      r.querySelectorAll('.seg button').forEach(b => b.onclick = () => { s.bot = b.dataset.v === 'b'; buildPass(); });
      const x = r.querySelector('.btn'); if (x) x.onclick = () => { opt.seats.splice(i, 1); buildPass(); };
      box.appendChild(r);
    });
    $('#addSeat').disabled = opt.seats.filter(s => s.side === 'alien').length >= (opt.mode === 'hunt' ? 3 : 2);
  }
  $('#addSeat').onclick = () => { opt.seats.push({ name: 'Player ' + (opt.seats.length + 1), side: 'alien', bot: true }); buildPass(); };
  buildPass();

  // ---------- starting a game on this device ----------
  $('#startBots').onclick = () => {
    const players = [], subs = opt.mode === 'hunt' ? 1 : 2;
    if (opt.side === 'sub') { players.push({ name: myName(), side: 'sub', bot: false }); if (subs > 1) players.push({ name: opt.mode === 'coop' ? 'First Mate' : 'Rival Captain', side: 'sub', bot: true }); for (let i = 0; i < Math.min(opt.cmd, subs > 1 ? 2 : 3); i++) players.push({ name: ['Admiral Vey', 'Marshal Oru', 'Warden Ksa'][i], side: 'alien', bot: true }); }
    else { for (let i = 0; i < subs; i++) players.push({ name: i ? 'Captain Aronnax' : 'Captain Nemo', side: 'sub', bot: true }); players.push({ name: myName(), side: 'alien', bot: false }); for (let i = 1; i < Math.min(opt.cmd, subs > 1 ? 2 : 3); i++) players.push({ name: ['Admiral Vey', 'Marshal Oru'][i - 1], side: 'alien', bot: true }); }
    startLocal({ players, mode: opt.mode, obj: opt.obj });
  };
  $('#startPass').onclick = () => startLocal({ players: opt.seats.map(s => ({ name: s.name || 'Player', side: s.side, bot: s.bot })), mode: opt.mode, obj: opt.obj });
  function startLocal(setup, sure) {
    Snd.unlock();
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new game?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(setup, true));
    if (!setup.players.some(p => !p.bot)) return toast('At least one person has to play.');
    S.mode = 'local'; S.room = null; S.doc = null; S.setup = setup; S.overShown = false; S.reported = false; S.seen = {}; S.viewer = null; S.plan = null; S.lastKey = null; S.verify = null;
    S.game = SD.newGame({ players: setup.players, mode: setup.mode, obj: setup.obj });
    showGame(); saveLocal(); advance();
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    S.mode = 'local'; S.room = null; S.doc = null; S.setup = p.setup; S.game = p.game; S.seen = p.seen || {}; S.overShown = false; S.reported = false; S.viewer = null; S.plan = null; S.lastKey = null;
    showGame(); advance(true);
  }
  function saveLocal() {
    const g = S.game; if (!g || S.mode !== 'local') return;
    if (g.phase === 'over') { Saves.clearLocal(); return; }
    const humans = g.players.filter(p => !p.bot), sides = new Set(humans.map(p => p.side));
    Saves.saveLocal({ v: 1, game: g, setup: S.setup, seen: S.seen }, { label: humans.length > 1 ? 'One-device game' : sides.has('sub') ? 'The Nautilus vs bots' : 'The fleet vs bots', detail: `turn ${g.turn} of ${g.opts.turns}` });
  }

  // ---------- whose screen is it ----------
  const st = () => S.game;
  const viewKey = pid => { const p = S.mode === 'online' ? onlinePlayers()[pid] : st().players[pid]; return p && p.side === 'sub' ? 'sub' + pid : 'alien'; };
  const localHumans = () => st().players.filter(p => !p.bot).map(p => p.id);
  const isMinePid = pid => { if (S.mode === 'online') { const p = onlinePlayers()[pid]; return !!p && !p.bot && p.cid === ME; } const p = st() && st().players[pid]; return !!p && !p.bot; };
  const isPaused = () => S.paused || !!(S.mode === 'online' && S.doc && S.doc.paused);
  const multiView = () => S.mode === 'local' && new Set(localHumans().map(viewKey)).size > 1;

  // ---------- the local turn loop: bots order at once (you watch them when the turn plays), people plan ----------
  function advance(resumed) {
    let g = st(); if (!g) return;
    // the bots give their orders the moment a turn starts (you watch them when the turn plays out)
    const pers = SD.personasOf(g);
    for (let guard = 0; guard < 4 && g.phase === 'plan'; guard++) {
      const bots = SD.waitingFor(g).filter(pid => g.players[pid].bot); if (!bots.length) break;
      const turn = g.turn; for (const pid of bots) { g = SD.apply(g, pid, SD.botOrders(SD.viewFor(g, pid), pid, pers)); if (g.phase !== 'plan' || g.turn !== turn) break; }
    }
    S.game = g; saveLocal();
    if (g.phase === 'over') { const v = S.viewer != null ? S.viewer : localHumans()[0]; showFor(v); return; }
    const who = SD.waitingFor(g).find(pid => !g.players[pid].bot);
    if (who == null) return;
    if (multiView() && viewKey(who) !== S.lastKey) return curtain(who);
    showFor(who);
  }
  function showFor(pid) {
    const g = st(); S.viewer = pid; const key = viewKey(pid); S.lastKey = key;
    const v = SD.viewFor(g, pid); S.view = v;
    const lastT = v.last ? v.last.turn : 0, replay = (S.seen[key] || 0) < lastT;
    if (!S.plan || S.planKey !== key + ':' + v.turn) newPlan(v, key);
    document.body.classList.toggle('alien', v.side === 'alien');
    $('#camPort').classList.toggle('hidden', v.side !== 'sub');
    if (R) R.setView(v, uiState(), { replayLast: replay && S.lastShownKey !== key });
    S.lastShownKey = key; S.seen[key] = lastT;
    refresh();
    if (g.phase === 'over') whenIdle(gameOver);
    else if (v.side === 'sub' && v.turn === 1 && !v.me.card && !S.plan.card && v.opts.obj !== 'raid') whenIdle(pickCard);
  }
  function whenIdle(fn) { const tick = () => { if (R && R.busy()) return setTimeout(tick, 250); fn(); }; tick(); }
  async function commit() {
    const v = S.view, pid = S.viewer; if (!v || pid == null || isPaused()) { if (isPaused()) toast('The game is paused.'); return; }
    const o = orders(); const err = SD.checkOrders(v, pid, o);
    if (err) { toast(err); Snd.bad(); return; }
    Snd.ready();
    if (S.mode === 'online') return commitOnline(pid, o);
    let g = st(); try { g = SD.apply(g, pid, o); } catch (e) { toast(e.message); return; }
    S.game = g; S.plan = null; saveLocal(); advance();
  }

  // ---------- planning ----------
  function newPlan(v, key) {
    S.planKey = key + ':' + v.turn; S.tool = 'course'; S.sel = null;
    if (v.side === 'sub') { const me = v.me; S.plan = { t: 'sub', drive: 'cruise', depth: me.depth, legs: [], act: null }; if (v.turn === 1 && v.opts.obj === 'raid') S.plan.card = 'raid'; }
    else { S.plan = { t: 'alien', ships: {} }; for (const s of SD.shipsOf(v, S.viewer)) S.plan.ships[s.id] = { to: { x: s.x, y: s.y }, act: null }; const mine = SD.shipsOf(v, S.viewer); S.sel = mine.length ? mine[0].id : null; }
  }
  function orders() {
    const p = S.plan; if (!p) return null;
    if (p.t === 'sub') { const o = { t: 'sub', drive: p.drive, depth: p.depth, legs: p.drive === 'stop' || (p.act && p.act.k === 'ram') ? [] : p.legs.map(q => ({ x: q.x, y: q.y })), act: p.act ? Object.assign({}, p.act) : null }; if (p.card) o.card = p.card; return o; }
    const o = { t: 'alien', ships: {} }; for (const id in p.ships) o.ships[id] = { to: Object.assign({}, p.ships[id].to), act: p.ships[id].act ? Object.assign({}, p.ships[id].act) : null }; return o;
  }
  const canPlan = () => { const v = S.view; if (!v || v.phase !== 'plan' || isPaused() || $('#overlayRoot').querySelector('.curtain')) return false; if (R && R.busy()) return false; if (!isMinePid(S.viewer)) return false; if (S.mode === 'online') return !myOrdersIn(); return SD.waitingFor(st()).includes(S.viewer); };
  function rangeOf(v) { const me = v.me, p = S.plan; return SD.subRange(me, p.drive, p.depth); }
  // a point inside the reach, along the line from a to b
  function clampTo(a, b, len) { const d = SD.dist(a, b); if (d <= len) return { x: Math.round(b.x), y: Math.round(b.y) }; const k = len / d; return { x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) }; }
  const clampMap = p => ({ x: Math.max(1, Math.min(88, p.x)), y: Math.max(1, Math.min(88, p.y)) });
  function onTap(h) {
    if (!h || !canPlan()) { if (S.view && S.view.phase === 'plan' && R && R.busy()) R.skip(false); return; }
    const v = S.view, p = S.plan;
    if (v.side === 'sub') {
      const me = v.me;
      if (S.tool === 'ram') { const ok = h.kind === 'ship' ? v.ships.some(s => s.id === h.id && s.exact) : h.kind === 'mon' || h.kind === 'probe' || h.kind === 'rival'; if (!ok) return toast('Tap a ship, a monster or a probe you can see.'); p.act = { k: 'ram', what: h.kind === 'ship' ? 'ship' : h.kind === 'mon' ? 'mon' : h.kind === 'rival' ? 'sub' : 'probe', id: h.id }; p.drive = 'flank'; if (p.act.what === 'ship') p.depth = 'shallow'; S.tool = 'course'; Snd.sel(); return refresh(); }
      if (S.tool === 'cut') {
        if (h.kind !== 'buoy') return toast('Tap a buoy to cut its cable.');
        const b = me.buoys.find(q => q.id === h.id && q.alive); if (!b) return;
        p.depth = 'shallow'; if (p.drive === 'stop') p.drive = 'cruise';
        const range = rangeOf(v), aim = { x: b.x + (me.x > b.x ? 3 : -3), y: b.y + (me.y > b.y ? 2 : -2) }, e = clampTo(me, aim, range);
        if (SD.dist(e, b) > SD.CUT_R) return toast('That buoy is out of reach this turn.');
        if (!SD.lineClear(v, me, e, false)) return toast('Rocks in the way.');
        p.legs = [e]; p.act = { k: 'cut', buoy: b.id }; S.tool = 'course'; Snd.sel(); return refresh();
      }
      if (h.kind === 'me') { p.legs = []; Snd.sel(); return refresh(); }
      if (!h.pt) return;
      if (p.act && p.act.k === 'ram') p.act = null;
      if (p.drive === 'stop') p.drive = 'cruise';
      const range = rangeOf(v), used = SD.pathLen(me, p.legs.slice(0, 1));
      const tp = clampMap(h.pt);
      let legs;
      if (p.legs.length >= 1 && SD.dist(tp, p.legs[0]) > 2.5 && SD.dist(tp, me) > 2.5 && range - used >= 4) legs = [p.legs[0], clampTo(p.legs[0], tp, range - used)];
      else legs = [clampTo(me, tp, range)];
      let a = me; for (const q of legs) { if (!SD.lineClear(v, a, q, false)) { toast('Rocks in the way.'); Snd.bad(); return; } a = q; }
      p.legs = legs; Snd.sel(); return refresh();
    }
    // the fleet
    if (h.kind === 'ship') { const s = v.ships.find(x => x.id === h.id); if (s && s.owner === S.viewer && s.alive) { S.sel = s.id; S.tool = 'move'; Snd.sel(); return refresh(); } }
    const s = v.ships.find(x => x.id === S.sel); if (!s) return;
    const q = p.ships[s.id];
    if (S.tool === 'target') {
      if (!h.pt) return; const sq = SD.sqOf(h.pt); const name = SD.sqName(sq);
      if (q.act && q.act.k === 'charge' && SD.dist(q.to, SD.sqCentre(sq.c, sq.r)) > SD.CHARGE_R) return toast('A deep charge reaches 25 from where the hunter ends.');
      q.act = Object.assign({}, q.act, { sq: name }); S.tool = 'move'; Snd.sel(); return refresh();
    }
    if (S.tool === 'tow') { if (h.kind !== 'buoy') return toast('Tap a buoy within 10 of the hunter.'); const b = v.buoys.find(x => x.id === h.id); if (!b || SD.dist(b, s) > 10) return toast('That buoy is too far to tow.'); q.act = { k: 'tow', buoy: b.id }; S.tool = 'move'; return refresh(); }
    if (!h.pt) return;
    const sp = s.kind === 'spire' ? 8 : 20, e = clampTo(s, clampMap(h.pt), sp);
    if (!SD.lineClear(v, s, e, true)) { toast('Rocks or a harbour\'s cliffs in the way.'); Snd.bad(); return; }
    q.to = e; if (q.act && q.act.k === 'charge' && q.act.sq) { const c = SD.parseSq(q.act.sq); if (SD.dist(e, SD.sqCentre(c.c, c.r)) > SD.CHARGE_R) q.act.sq = null; }
    Snd.sel(); refresh();
  }
  // what the renderer draws for the plan
  function uiState() {
    const v = S.view, p = S.plan; if (!v || !p || !canPlan()) return { plan: null, selShip: S.sel };
    const out = { range: [], lines: [], squares: [], tags: [], hear: [] };
    if (p.t === 'sub') {
      const me = v.me, y = p.depth === 'shallow' ? -0.36 : -0.92, range = rangeOf(v);
      if (range > 0) out.range.push({ x: me.x, gy: me.y, r: range, y, col: '#f2c66a' });
      if (p.legs.length && !(p.act && p.act.k === 'ram')) out.lines.push({ pts: [me].concat(p.legs), y, col: '#f2c66a', dash: true, end: true });
      if (p.act && p.act.k === 'ram') { const t = targetPos(v, p.act); if (t) { out.lines.push({ pts: [me, t], y: -0.2, col: '#ff7a5a', dash: true, end: true }); out.tags.push({ x: t.x, y: t.y, text: 'RAM!', col: '#ff9a7a' }); } }
      if (p.act && p.act.k === 'cut') { const b = me.buoys.find(q => q.id === p.act.buoy); if (b) out.tags.push({ x: b.x, y: b.y, text: 'cut cable', col: '#f2c66a' }); }
      if (p.act && p.act.k === 'decoy') { const d = SD.CVEC[p.act.dir]; out.lines.push({ pts: [me, { x: me.x + d[0] * 30, y: me.y + d[1] * 30 }], y: -0.92, col: '#c9a24a', dash: true }); }
      // which known buoys would hear this course (a guess from what the sub knows)
      const lvl = SD.rippleLevel(v, me, p.drive, p.depth, p.legs, p.act);
      if (lvl > 0) { const pts = [me].concat(p.legs), mid = pts.length > 1 ? { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 } : me; for (const b of me.buoys) if (b.alive && SD.dist(b, mid) <= SD.HEAR[lvl]) out.hear.push({ x: b.x, y: b.y, r: 4 }); }
      return { plan: out, selShip: null };
    }
    for (const id in p.ships) {
      const s = v.ships.find(x => x.id === +id); if (!s) continue; const q = p.ships[id], sel = +id === S.sel;
      if (sel) out.range.push({ x: s.x, gy: s.y, r: s.kind === 'spire' ? 8 : 20, y: 0.02, col: '#46e8ff' });
      if (q.to.x !== s.x || q.to.y !== s.y) out.lines.push({ pts: [s, q.to], y: 0.03, col: sel ? '#bff8ff' : '#46a8c0', dash: true, end: sel });
      if (q.act && q.act.sq) { const c = SD.parseSq(q.act.sq); out.squares.push({ c: c.c, r: c.r, col: q.act.k === 'charge' ? '#ffb04a' : '#ff5a7a' }); const cc = SD.sqCentre(c.c, c.r); out.tags.push({ x: cc.x, y: cc.y, text: q.act.sq + '!', col: q.act.k === 'charge' ? '#ffc070' : '#ff8aa0' }); }
      if (q.act && q.act.k === 'ping') out.range.push({ x: q.to.x, gy: q.to.y, r: SD.PING_R.shallow, y: 0.02, col: '#ff4f9a' });
      if (sel && q.act && q.act.k === 'charge') out.range.push({ x: q.to.x, gy: q.to.y, r: SD.CHARGE_R, y: 0.02, col: '#ffb04a' });
    }
    return { plan: out, selShip: S.sel };
  }
  function targetPos(v, a) { if (a.what === 'ship') return v.ships.find(s => s.id === a.id); if (a.what === 'mon' || a.what === 'probe') return v.contacts.find(c => c.what === a.what && c.id === a.id); if (a.what === 'sub') return v.contacts.find(c => c.what === 'sub' && c.id === a.id); return null; }

  // ---------- the dock ----------
  function refresh() {
    if (!S.view) return;
    const v = S.view;
    renderHUD(v); renderDock(v); renderLog(v); capText();
    if (R) R.setView(v, uiState());
  }
  function renderHUD(v) {
    $('#turnBox').innerHTML = v.phase === 'over' ? 'Game over<small>' + esc(v.opts.mode === 'hunt' ? 'The Hunt' : 'Two Subs') + '</small>' : `Turn ${v.turn}<small>of ${v.opts.turns}</small>`;
    const W = v.weather, F = v.forecast, wx = w => w.kind === 'storm' ? `⛈ storm ${SD.COLS[w.band[0]]}–${SD.COLS[w.band[1]]}` : w.kind === 'fog' ? '🌫 fog' : '☀ clear';
    const chips = [`<span class="hchip">${wx(W)}</span>`, `<span class="hchip" title="Forecast">next: ${wx(F)}</span>`, `<span class="hchip" title="The current">≋ ${v.current.dir > 0 ? 'east' : 'west'}, rows ${v.current.r0 + 1}–${v.current.r0 + 2}</span>`];
    const pl = S.mode === 'online' ? onlinePlayers() : v.players;
    const waiting = S.mode === 'online' ? onlineWaiting() : st() ? SD.waitingFor(st()) : [];
    for (const p of pl) chips.push(`<span class="hchip ${waiting.includes(p.id) ? 'wait' : 'on'}" title="${esc(p.name)}">${p.side === 'sub' ? '⚓' : '◆'} ${esc(p.name)}${p.bot ? ' 🤖' : ''}${v.phase === 'plan' && !waiting.includes(p.id) ? ' ✓' : ''}</span>`);
    $('#hudMid').innerHTML = chips.join('');
  }
  function renderDock(v) {
    const d = $('#dock'), can = canPlan();
    if (v.side === 'sub') return subDock(d, v, can);
    return alienDock(d, v, can);
  }
  const bar = (n, max, on, off) => on.repeat(Math.max(0, n)) + off.repeat(Math.max(0, max - n));
  function subDock(d, v, can) {
    const me = v.me, p = S.plan || {};
    const card = me.card || p.card;
    const cardTxt = card ? SD.cardName(v, card) : 'Not chosen yet';
    const prog = card && SD.CARDS[card] ? (SD.CARDS[card].kind === 'harbour' ? `Docked ${me.dock} of 2 turns` : SD.CARDS[card].kind === 'city' ? `Explored ${me.explore} of 2 turns` : `${me.score} of 8 points`) : '';
    const lvl = can ? SD.rippleLevel(v, me, p.drive, p.depth, p.legs || [], p.act) : null;
    const opts = (name, items, cur, fn) => `<span class="lbl">${name}</span><div class="opts">${items.map(([k, t, dis, sm]) => `<button class="opt" data-${fn}="${k}" aria-pressed="${cur === k}" ${dis || !can ? 'disabled' : ''}>${t}${sm ? `<small>${sm}</small>` : ''}</button>`).join('')}</div>`;
    let ctl = '';
    if (me.alive && v.phase === 'plan') {
      const ram = p.act && p.act.k === 'ram';
      ctl += opts('Speed', [['stop', 'Stop', ram, '+1⚡'], ['silent', 'Silent', ram || me.charge < 1, '8 · −1⚡'], ['cruise', 'Cruise', ram, '15'], ['flank', 'Flank', p.depth === 'deep' && !ram, '22']], p.drive, 'drive');
      ctl += opts('Depth', [['shallow', 'Shallow', ram && p.act.what === 'ship'], ['deep', 'Deep', ram && p.act.what === 'ship']], p.depth, 'depth');
      const ak = p.act ? p.act.k : 'none';
      ctl += opts('Action', [['none', 'None'], ['ram', 'Ram'], ['cut', 'Cut cable'], ['flare', 'Flare', me.charge < 1, '1⚡'], ['shock', 'Shock', me.charge < 2, '2⚡'], ['decoy', 'Decoy', me.decoys < 1, `×${me.decoys}`]], S.tool === 'ram' ? 'ram' : S.tool === 'cut' ? 'cut' : ak, 'act');
      if (p.act && p.act.k === 'decoy') ctl += `<span class="lbl">Decoy swims</span><div class="opts">${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((n, i) => `<button class="opt" data-dir="${i}" aria-pressed="${p.act.dir === i}" ${can ? '' : 'disabled'}>${n}</button>`).join('')}</div>`;
    }
    const hint = !me.alive ? 'The Nautilus is lost.' : v.phase === 'over' ? 'The game is over.' : !can ? (myOrdersIn() ? 'Orders sealed. Waiting for the others…' : R && R.busy() ? 'Listening… (tap or Skip to hurry)' : 'Waiting…') : S.tool === 'ram' ? 'Tap the ship, monster or probe to ram. The Nautilus charges at flank speed to where it ends up.' : S.tool === 'cut' ? 'Tap a buoy within reach to cut its cable.' : p.drive === 'stop' ? 'All stop: silent, and the batteries recharge.' : (p.legs || []).length ? `Course plotted (${Math.round(SD.pathLen(me, p.legs))} of ${rangeOf(v)}). Tap again past the end for a second leg.` : `Tap the sea to plot a course (up to ${rangeOf(v)}).`;
    d.innerHTML = `<div class="gauges"><canvas id="scope" width="300" height="300" aria-label="Sonar scope"></canvas><div class="gcol">
      <div class="gauge"><b>Hull</b><span style="color:#ff8a7a">${bar(me.hull, 3, '♥', '♡')}</span></div>
      <div class="gauge"><b>Battery</b><span style="color:#ffe08a">${bar(me.charge, 6, '▮', '▯')}</span></div>
      <div class="gauge"><b>Depth · wake</b><span>${me.depth === 'deep' ? 'Deep' : 'Shallow'}${lvl != null ? ` · ${['none', 'faint', 'moderate', 'strong'][lvl]}` : ''}</span></div></div></div>
      <div class="card"><b>${esc(card ? 'Secret objective' : 'Objective')}</b><small>${esc(cardTxt)}${prog ? ' · ' + esc(prog) : ''}</small></div>
      <div id="hint">${esc(hint)}${can && lvl ? `<small>${lvl >= 3 ? 'A strong wake: buoys hear it from 19 away.' : lvl === 2 ? 'A moderate wake: buoys within 13 will hear it.' : 'A faint wake: only buoys within 7 hear it.'}</small>` : ''}</div>
      <div class="ctl">${ctl}</div>
      ${me.alive && v.phase === 'plan' ? `<button class="btn go" id="readyBtn" ${can ? '' : 'disabled'}>Orders ready</button>` : ''}`;
    d.querySelectorAll('[data-drive]').forEach(b => b.onclick = () => { const p2 = S.plan; p2.drive = b.dataset.drive; if (p2.drive === 'stop') p2.legs = []; if (p2.act && p2.act.k === 'ram') p2.act = null; fixLegs(v); Snd.sel(); refresh(); });
    d.querySelectorAll('[data-depth]').forEach(b => b.onclick = () => { const p2 = S.plan; p2.depth = b.dataset.depth; if (p2.depth === 'deep' && p2.drive === 'flank') p2.drive = 'cruise'; fixLegs(v); Snd.sel(); refresh(); });
    d.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const p2 = S.plan, k = b.dataset.act; S.tool = 'course'; if (k === 'none') p2.act = null; else if (k === 'ram') { S.tool = 'ram'; toast('Tap what to ram.'); } else if (k === 'cut') { S.tool = 'cut'; toast('Tap a buoy.'); } else if (k === 'decoy') p2.act = { k: 'decoy', dir: 0 }; else p2.act = { k }; Snd.sel(); refresh(); });
    d.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { S.plan.act.dir = +b.dataset.dir; refresh(); });
    const rb = $('#readyBtn'); if (rb) rb.onclick = commit;
    drawScope(v);
  }
  function fixLegs(v) { const p = S.plan, me = v.me, range = rangeOf(v); if (!p.legs.length) return; const a = clampTo(me, p.legs[0], range); const legs = [a]; if (p.legs[1]) { const left = range - SD.dist(me, a); if (left >= 2) legs.push(clampTo(a, p.legs[1], left)); } p.legs = legs; }
  function alienDock(d, v, can) {
    const p = S.plan || { ships: {} }, mine = v.ships.filter(s => s.alive && s.owner === S.viewer), others = v.ships.filter(s => s.alive && s.owner !== S.viewer);
    const actName = a => !a ? 'no action' : a.k === 'salvo' ? `salvo ${a.sq || '?'}` : a.k === 'charge' ? `deep charge ${a.sq || '?'}` : a.k === 'ping' ? 'ping' : a.k === 'probe' ? 'drop a probe' : a.k === 'tow' ? 'tow a buoy' : a.k === 'lay' ? 'lay a buoy' : 'shield dome';
    let html = `<span class="lbl" style="margin-top:0">Your ships</span><div class="ships">${mine.map(s => { const q = p.ships[s.id] || {}; const moved = q.to && (q.to.x !== s.x || q.to.y !== s.y); return `<button class="shipc" data-ship="${s.id}" aria-pressed="${S.sel === s.id}"><b>${esc(s.name)} ${bar(s.hull, s.max, '▮', '▯')}</b><small>${moved ? 'moves · ' : ''}${esc(actName(q.act))}</small></button>`; }).join('')}${others.map(s => `<div class="shipc theirs"><b>${esc(s.name)} ${bar(s.hull, s.max, '▮', '▯')}</b><small>${esc((v.players[s.owner] || {}).name || '')}'s</small></div>`).join('')}</div>`;
    const s = v.ships.find(x => x.id === S.sel);
    if (s && can) {
      const q = p.ships[s.id] || {}, a = q.act, hunter = s.kind === 'hunter';
      const items = [['none', 'Hold fire'], ['salvo', 'Salvo']].concat(hunter ? [['charge', 'Deep charge'], ['ping', 'Ping', s.pingAt > v.turn, s.pingAt > v.turn ? `in ${s.pingAt - v.turn}` : ''], ['tow', 'Tow buoy']] : [['shield', 'Shield'], ['lay', 'Lay buoy', v.spareBuoys < 1, `×${v.spareBuoys}`]]).concat([['probe', 'Probe', v.probeStock < 1, `×${v.probeStock}`]]);
      html += `<span class="lbl">${esc(s.name)}: one action</span><div class="opts">${items.map(([k, t, dis, sm]) => `<button class="opt" data-act="${k}" aria-pressed="${(a ? a.k : 'none') === k}" ${dis ? 'disabled' : ''}>${t}${sm ? `<small>${sm}</small>` : ''}</button>`).join('')}</div>`;
    }
    const hint = v.phase === 'over' ? 'The game is over.' : !mine.length ? 'You have no ships left.' : !can ? (myOrdersIn() ? (S.mode === 'online' && S.pendingA[S.viewer] ? 'Orders ready. Waiting for the submarine to seal its orders…' : 'Orders in. Waiting for the others…') : R && R.busy() ? 'Receiving… (tap or Skip to hurry)' : 'Waiting…') : S.tool === 'target' ? 'Tap a square on the grid to aim.' : S.tool === 'tow' ? 'Tap a buoy within 10 of this hunter.' : s ? `Tap the sea to move ${s.name} (up to ${s.kind === 'spire' ? 8 : 20}), or pick its action.` : 'Pick a ship.';
    html += `<div id="hint">${esc(hint)}</div>`;
    if (mine.length && v.phase === 'plan') html += `<button class="btn go" id="readyBtn" ${can ? '' : 'disabled'}>Orders ready</button>`;
    d.innerHTML = html;
    d.querySelectorAll('[data-ship]').forEach(b => b.onclick = () => { S.sel = +b.dataset.ship; S.tool = 'move'; Snd.sel(); refresh(); });
    d.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const s2 = v.ships.find(x => x.id === S.sel); if (!s2) return; const q = S.plan.ships[s2.id], k = b.dataset.act; S.tool = 'move';
      if (k === 'none') q.act = null; else if (k === 'salvo' || k === 'charge') { q.act = { k, sq: q.act && q.act.sq && (q.act.k === k) ? q.act.sq : null }; S.tool = 'target'; } else if (k === 'tow') { q.act = null; S.tool = 'tow'; } else q.act = { k };
      Snd.sel(); refresh();
    });
    const rb = $('#readyBtn'); if (rb) rb.onclick = () => { const o = orders(); for (const id in o.ships) if (o.ships[id].act && (o.ships[id].act.k === 'salvo' || o.ships[id].act.k === 'charge') && !o.ships[id].act.sq) { toast('Pick a square for every salvo.'); return; } commit(); };
  }
  function renderLog(v) {
    const L = $('#sideLog'), h = v.last;
    if (!h) { L.innerHTML = v.side === 'sub' ? '<h3>The log</h3><p>All quiet. The fleet is up there somewhere, listening.</p>' : '<h3>The buoys</h3><p>Nothing yet. The sea is quiet.</p>'; return; }
    if (v.side === 'alien') {
      const col = m => m >= 3 ? '#ff6ad8' : m === 2 ? '#ffc24a' : '#7af4ff';
      L.innerHTML = `<h3>Turn ${h.turn}: the buoys report</h3>${h.readings.length ? h.readings.map(r => `<div class="reading"><i style="background:${col(r.mag)}"></i><span>${esc(SD.readingText(v, r))}</span></div>`).join('') : '<p>Silence.</p>'}${h.probeReports.map(r => `<p>Probe: a contact near ${SD.sqName(SD.sqOf(r.at))}${r.head != null ? ', heading ' + SD.COMPASS[r.head] : ''}.</p>`).join('')}${h.pings.map(pg => `<p>Ping from ${esc(v.ships[pg.ship].name)}: ${pg.contacts.length ? pg.contacts.map(c => `${SD.sqName(SD.sqOf(c))} (${c.depth})`).join(', ') : 'nothing'}.</p>`).join('')}${h.salvos.map(s => `<p class="${s.result === 'hit' ? 'hot' : ''}">${s.kind === 'charge' ? 'Deep charge' : 'Salvo'} ${SD.sqName(s.sq)}: ${s.cliff ? 'burst on the cliffs' : s.result.toUpperCase()}.</p>`).join('')}${h.struck.map(s => `<p class="hot">${esc(v.ships[s.ship].name)} ${s.shielded ? 'shrugged off a blow on the shield dome' : s.sunk ? 'was sunk from below' : 'was struck from below'}.</p>`).join('')}${h.buoysLost.length ? `<p class="hot">Lost contact with ${h.buoysLost.length} buoy${h.buoysLost.length > 1 ? 's' : ''}.</p>` : ''}${h.sightings.map(s => `<p class="hot">A dark shape sighted at ${SD.sqName(SD.sqOf(s))}.</p>`).join('')}${h.glows.map(g => `<p>A glow under the water near ${SD.sqName(SD.sqOf(g))}.</p>`).join('')}`;
    } else {
      const ev = [];
      if (h.ram) ev.push(h.ram.hit ? (h.ram.bounced ? 'Our ram struck a shield and bounced.' : 'The ram struck home!') : 'Our ram missed.');
      if (h.cut) ev.push(h.cut.ok ? 'We cut a buoy\'s cable.' : 'No cable in reach.');
      for (const sh of h.shadowers) ev.push(sh.what === 'probe' ? (sh.snagged ? 'A shadowing probe snagged and destroyed.' : 'A probe was shadowing us.') : sh.what === 'mon' ? `A ${sh.kind === 'squid' ? 'giant squid' : sh.kind === 'serpent' ? 'sea serpent' : 'jellyfish swarm'} was following us.` : 'Another boat behind us.');
      for (const pg of h.pings) ev.push(`<span class="${pg.found ? 'hot' : ''}">Ping from ${SD.sqName(SD.sqOf(pg))}${pg.found ? ': it found us.' : '.'}</span>`);
      if (h.splashes.length) ev.push(`Explosions at ${h.splashes.map(s => SD.sqName(s)).join(', ')}.`);
      for (const x of h.hits) ev.push(`<span class="hot">Hit by ${x.cause === 'salvo' ? 'a salvo' : x.cause === 'charge' ? 'a deep charge' : x.cause === 'dome' ? 'the shield dome' : x.cause === 'ram' ? 'the other boat' : 'the ' + x.cause}!</span>`);
      for (const e of h.events) if (e.k === 'stung') ev.push('Jellyfish stung us: −1⚡.'); else if (e.k === 'shocked') ev.push('The electrified hull threw the beast off.');
      for (const s of h.seen) if (s.what === 'mon') ev.push(`In the lamps: a ${s.kind === 'squid' ? 'giant squid' : s.kind === 'serpent' ? 'sea serpent' : 'jellyfish swarm'}.`);
      L.innerHTML = `<h3>Turn ${h.turn}: the log</h3>${ev.length ? ev.map(e => `<p>${e.startsWith('<') ? e : esc(e)}</p>`).join('') : '<p>Nothing heard. The deep keeps its secrets.</p>'}`;
    }
  }
  function capText() {
    const v = S.view; if (!v) return; let t;
    if (v.phase === 'over') t = v.reason || 'Game over.';
    else if (R && R.busy()) t = S.capBeat || 'Watching what happened…';
    else if (!canPlan()) t = myOrdersIn() ? 'Orders in. Waiting for the others.' : 'Waiting.';
    else if (v.side === 'sub') t = `Turn ${v.turn}: plot the Nautilus's course, depth and one action, then Orders ready.`;
    else t = `Turn ${v.turn}: move each ship and give it one action. Salvos land at the end of everyone's moves.`;
    $('#capText').textContent = t;
    $('#skipBtn').classList.toggle('hidden', !(R && R.busy()));
  }
  // the sonar scope: our ears, drawn on brass
  function drawScope(v) {
    const c = $('#scope'); if (!c) return; const x = c.getContext('2d'), W = c.width, R0 = W / 2 - 6, me = v.me, K = R0 / 40;
    x.clearRect(0, 0, W, W); x.save(); x.translate(W / 2, W / 2);
    const g = x.createRadialGradient(0, 0, 10, 0, 0, R0); g.addColorStop(0, '#0a3a26'); g.addColorStop(1, '#021a10'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(120,255,170,.25)'; x.lineWidth = 1.5; for (const r of [10, 20, 30, 40]) { x.beginPath(); x.arc(0, 0, r * K, 0, Math.PI * 2); x.stroke(); }
    x.beginPath(); x.moveTo(-R0, 0); x.lineTo(R0, 0); x.moveTo(0, -R0); x.lineTo(0, R0); x.stroke();
    x.fillStyle = 'rgba(150,255,190,.7)'; x.font = 'bold 20px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', 0, -R0 + 14);
    const dot = (dx, dy, col, r, label) => { const px = dx * K, py = dy * K, L = Math.hypot(px, py); const k = L > R0 - 8 ? (R0 - 8) / L : 1; x.fillStyle = col; x.beginPath(); x.arc(px * k, py * k, r, 0, Math.PI * 2); x.fill(); if (label) { x.font = 'bold 16px sans-serif'; x.fillText(label, px * k, py * k - r - 9); } };
    for (const s of v.ships) { if (s.exact) dot(s.x - me.x, s.y - me.y, '#7af4ff', s.kind === 'spire' ? 9 : 7, s.kind === 'spire' ? 'Spire' : ''); else { const d = SD.CVEC[s.bearing]; x.strokeStyle = '#7af4ff'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, R0 - 4, Math.atan2(d[1], d[0]) - 0.12, Math.atan2(d[1], d[0]) + 0.12); x.stroke(); } }
    for (const n of v.contacts) { if (n.what === 'noise') { const d = SD.CVEC[n.bearing]; x.strokeStyle = n.band === 'near' ? '#ff9a6a' : '#e0b070'; x.lineWidth = n.band === 'near' ? 10 : 6; x.beginPath(); x.arc(0, 0, n.band === 'near' ? R0 * 0.55 : R0 - 4, Math.atan2(d[1], d[0]) - 0.18, Math.atan2(d[1], d[0]) + 0.18); x.stroke(); } else if (n.exact) dot(n.x - me.x, n.y - me.y, n.what === 'mon' ? '#ff8a6a' : n.what === 'probe' ? '#ff6ad8' : '#f2c66a', 6); }
    for (const a of v.ally) if (a.alive) dot(a.x - me.x, a.y - me.y, '#f2c66a', 6);
    const h = v.last; if (h) for (const pg of h.pings) dot(pg.x - me.x, pg.y - me.y, pg.found ? '#ff4f6a' : '#ff9ac0', 5);
    x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(0, 0, 6, 0, Math.PI * 2); x.fill();
    const sweep = (performance.now() / 1000 * 1.4) % (Math.PI * 2); const sg = x.createLinearGradient(0, 0, Math.cos(sweep) * R0, Math.sin(sweep) * R0); sg.addColorStop(0, 'rgba(120,255,170,.0)'); sg.addColorStop(1, 'rgba(120,255,170,.55)'); x.strokeStyle = sg; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(sweep) * R0, Math.sin(sweep) * R0); x.stroke();
    x.restore();
  }
  setInterval(() => { if (S.view && S.view.side === 'sub' && !$('#game').classList.contains('hidden') && !document.hidden) drawScope(S.view); }, 120);

  // ---------- the renderer ----------
  let R = null;
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden'); closeOverlay();
    if (!R) {
      R = window.SDRender3D && SDRender3D.Renderer($('#cv'), {
        onTap, canAct: () => canPlan(), isMine: pid => isMinePid(pid), paused: () => isPaused(), fastBots,
        planeY: () => S.view && S.view.side === 'sub' && S.plan ? (S.plan.depth === 'shallow' ? -0.36 : -0.92) : 0,
        sound: k => Snd.play(k),
        headline: (txt, col, sub) => banner(txt, col, sub),
        seq: o => { S.capBeat = o ? ({ turn: 'A new turn plays out…', pick: 'Watch: who acts…', aim: 'Watch: where it goes…', move: 'Moving…', ping: 'A ping!', salvo: 'A salvo!', readings: 'The buoys report…', struck: 'Struck from below!', ram: 'The ram!', hit: 'Hit!', splash: 'Explosions in the water…', shadow: 'Caught in the lamps!' }[o.stage] || 'Watching…') : null; capText(); },
        idle: () => { capText(); renderDock(S.view); if (R) R.setView(S.view, uiState()); },
        safe: () => ({ l: 0, t: 0, r: 0, b: 0 })
      });
      if (!R) { toast('This device has no WebGL, so the 3D sea can\'t be drawn.'); }
      $('#camHome').onclick = () => { R && R.overview(); $('#camPort').setAttribute('aria-pressed', 'false'); };
      $('#camL').onclick = () => R && R.rotate(-0.5); $('#camR').onclick = () => R && R.rotate(0.5); $('#camT').onclick = () => R && R.tilt();
      $('#camIn').onclick = () => R && R.zoom(1.3); $('#camOut').onclick = () => R && R.zoom(1 / 1.3);
      $('#camPort').onclick = () => { if (!R) return; const on = R.porthole(); $('#camPort').setAttribute('aria-pressed', on ? 'true' : 'false'); Snd.creak(); };
      $('#skipBtn').onclick = () => R && R.skip(true);
      $('#pauseBtn').onclick = pause; $('#menuBtn').onclick = menu;
    }
  }
  function showTitle() { closeOverlay(); $('#game').classList.add('hidden'); $('#title').classList.remove('hidden'); document.body.classList.remove('alien'); if (R) R.setView(null); S.view = null; if (Saves_cont) Saves_cont.render(); }
  let bannerT = null;
  function banner(txt, col, sub) { const b = $('#banner'); b.querySelector('b').textContent = txt; b.querySelector('b').style.color = col || '#fff'; b.querySelector('small').textContent = sub || ''; b.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), 1600); }

  // ---------- secret card, curtain ----------
  function pickCard() {
    const v = S.view; if (!v || v.side !== 'sub' || v.me.card || (S.plan && S.plan.card) || document.querySelector('[data-card]') || myOrdersIn()) return;
    const o = overlay(`<div class="sheet"><h2>Your secret objective</h2><p>Only you will know it. The fleet sees the same list and has to work out which one you chose.</p><div class="cards">${v.cards.map(c => { const k = SD.CARDS[c]; return `<button data-card="${c}"><b>${esc(SD.cardName(v, c))}</b><small>${k.kind === 'harbour' ? 'End two turns in a row shallow in that harbour square. A hit tears the moorings.' : k.kind === 'city' ? 'End two turns deep in the city square, stopped or silent.' : 'Score 8: a hull point off a ship 1, a hunter sunk +2, the Spire sunk +3, a cut cable 1, a probe 1.'}</small></button>`; }).join('')}</div></div>`, true);
    o.querySelectorAll('[data-card]').forEach(b => b.onclick = () => { S.plan.card = b.dataset.card; closeOverlay(o); Snd.ready(); refresh(); });
  }
  function curtain(pid) {
    const p = st().players[pid];
    const o = overlay(`<div class="sheet"><h2>Pass to ${esc(p.name)}</h2><p>${p.side === 'sub' ? 'The Nautilus\'s captain only. Everyone on the fleet, look away!' : 'The fleet\'s commanders only. Captain, look away!'}</p><div class="ends" style="justify-content:center"><button class="btn go" id="curGo">I'm ${esc(p.name)}</button></div></div>`, true);
    o.classList.add('curtain'); document.body.classList.toggle('alien', p.side === 'alien');
    if (R) R.setView(null);
    o.querySelector('#curGo').onclick = () => { closeOverlay(o); Snd.unlock(); showFor(pid); };
  }

  // ---------- pause, menu ----------
  let Saves_cont = null;
  Saves_cont = Saves.mountContinue($('#titleCase'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-tab=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  function pause() {
    const v = S.view; if (!v || v.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; if (R) R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your game is saved on this device. Leave now and pick it up later from Continue on the start screen.', resume: () => { S.paused = false; if (R) R.freeze(false); refresh(); }, quit: () => { S.paused = false; if (R) R.freeze(false); S.game = null; S.mode = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  function onlinePause(doc) {
    if (!doc.paused || !doc.game || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); R && R.freeze(false); if (doc.game && doc.game.phase !== 'over') toast('Back to the hunt.'); refresh(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; R && R.freeze(true);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the game' : 'Paused by ' + doc.paused.by, text: 'Nobody can give orders until someone presses Resume. You can leave and come back later: the game waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; R && R.freeze(false); const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; S.mode = null; showTitle(); }, quitLabel: 'Leave for now' });
  }
  function menu() {
    const on = S.mode === 'online';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast replays: ${fastBots() ? 'on' : 'off'}</button><button id="mPause">Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('sd:fast', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast replays on: each turn plays quicker.' : 'Fast replays off: every ship is picked, aimed, then moves.'); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } if (S.room) { S.room.stop(); S.room = null; } S.game = null; S.mode = null; showTitle(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this game for good?' : 'End this game?', on ? 'It comes off your Continue list.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; } else Saves.clearLocal(); S.game = null; S.mode = null; showTitle(); }); };
  }

  // ---------- the end: the reveal ----------
  function gameOver() {
    if (S.overShown) return; const v = S.view; if (!v || v.phase !== 'over') return; S.overShown = true;
    const rv = S.mode === 'online' ? (S.doc && S.doc.reveal && S.doc.reveal.final) : SD.reveal(st());
    if (S.mode === 'online' && !rv) { S.overShown = false; setTimeout(gameOver, 600); return; }
    const players = S.mode === 'online' ? onlinePlayers() : st().players;
    report(v, players, rv);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const mineSides = new Set(players.filter(p => isMinePid(p.id)).map(p => p.side));
    const iWon = players.some(p => isMinePid(p.id) && v.winners.includes(p.id));
    const title = mineSides.size === 1 ? (iWon ? (mineSides.has('sub') ? 'The Nautilus prevails!' : 'The fleet holds the sea!') : (mineSides.has('sub') ? 'The fleet wins' : 'The Nautilus got away')) : v.winner === 'sub' ? 'The Nautilus prevails!' : 'The fleet holds the sea!';
    (iWon || mineSides.size > 1 ? Snd.win : Snd.lose)();
    const pers = rv.personas.filter(p => p.bot && p.persona);
    const ver = S.mode === 'online' ? (S.verify ? (S.verify.ok ? '<p>✓ Every turn checked: the sealed orders were opened and the whole game replayed to the same readings you were shown.</p>' : `<p>⚠ The check did not pass (${esc(S.verify.why)}).</p>`) : '<p>Checking the sealed orders…</p>') : '';
    const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(v.reason)}</p>
      <h3>The secret objective${rv.subs.length > 1 ? 's' : ''}</h3><ul class="who">${rv.subs.map(s => `<li><b>${esc(s.name)}</b> (${esc((players[s.owner] || {}).name || '')}): ${esc(s.cardName)}${s.done ? ' ✓ completed' : s.alive ? '' : ' (sunk)'}${SD.CARDS[s.card] && SD.CARDS[s.card].kind === 'raid' ? ` · ${s.score} points` : ''}</li>`).join('')}</ul>
      <canvas class="track" id="trackMap" width="600" height="600" aria-label="Where everyone went"></canvas>
      <p style="font-size:13px">Gold: the Nautilus's track. Red: the giant squid. Green: the sea serpent. Violet: the jellyfish.</p>
      ${pers.length ? `<h3>Who you fought</h3><ul class="who">${pers.map(p => `<li><b>${esc(p.name)}</b> (${p.side === 'sub' ? 'a submarine' : 'the fleet'}) was the <b>${esc(SD.PERSONAS[p.persona].name)}</b>: ${esc(SD.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}${ver}<div class="ends" id="goEnds"></div></div>`);
    drawTrackMap(o.querySelector('#trackMap'), v, rv);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => { const b = el('button', 'btn ' + (go ? 'go' : 'ghost'), esc(t)); b.onclick = fn; ends.appendChild(b); };
    add('Look at the sea', () => closeOverlay(o));
    if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; S.mode = null; showTitle(); }); add('Dive again', () => { closeOverlay(); startLocal(S.setup, true); }, true); }
    else { if (S.doc && S.doc.host === ME) add('New game in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.start = null; d.t = null; d.subOut = null; d.reveal = null; d.log = null; d.paused = null; }); }, true); add('Leave room', () => { closeOverlay(); S.room.stop(); S.room = null; S.game = null; S.mode = null; showTitle(); }); }
  }
  function drawTrackMap(c, v, rv) {
    const x = c.getContext('2d'), W = c.width, K = W / 90;
    x.fillStyle = '#0a2230'; x.fillRect(0, 0, W, W);
    const col = { '.': null, R: '#5a5248', T: '#06121c', K: '#1e4a2a', W: '#4a3a2a', V: '#4a1e14', C: '#6a6a5a' };
    for (let i = 0; i < 81; i++) { const t = v.terr[i]; if (col[t]) { x.fillStyle = col[t]; x.fillRect((i % 9) * 10 * K, Math.floor(i / 9) * 10 * K, 10 * K, 10 * K); } }
    x.strokeStyle = 'rgba(120,220,240,.15)'; for (let i = 0; i <= 9; i++) { x.beginPath(); x.moveTo(i * 10 * K, 0); x.lineTo(i * 10 * K, W); x.moveTo(0, i * 10 * K); x.lineTo(W, i * 10 * K); x.stroke(); }
    x.fillStyle = 'rgba(160,240,255,.6)'; x.font = 'bold 16px sans-serif'; x.textAlign = 'center'; for (let i = 0; i < 9; i++) { x.fillText(SD.COLS[i], (i * 10 + 5) * K, 16); x.fillText(String(i + 1), 10, (i * 10 + 5) * K); }
    for (const h of v.harbours) { x.strokeStyle = '#9fe7a8'; x.lineWidth = 3; x.strokeRect(h.c * 10 * K + 2, h.r * 10 * K + 2, 10 * K - 4, 10 * K - 4); x.fillStyle = '#9fe7a8'; x.font = 'bold 15px sans-serif'; const tw = x.measureText(h.name).width / 2 + 4; x.fillText(h.name, Math.max(tw, Math.min(W - tw, (h.c * 10 + 5) * K)), h.r === 0 ? (h.r * 10 + 13) * K : (h.r * 10 + 12) * K); }
    const line = (pts, c2, w) => { if (pts.length < 2) return; x.strokeStyle = c2; x.lineWidth = w; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p.x * K, p.y * K) : x.moveTo(p.x * K, p.y * K)); x.stroke(); for (const p of pts) { x.fillStyle = c2; x.beginPath(); x.arc(p.x * K, p.y * K, w * 0.9, 0, Math.PI * 2); x.fill(); } };
    for (const m of rv.monsters) line(m.track, m.kind === 'squid' ? '#e0605a' : m.kind === 'serpent' ? '#5ac08a' : '#b08aff', 3);
    for (const s of rv.subs) { line(s.track, '#f2c66a', 5); const e = s.track[s.track.length - 1]; x.fillStyle = s.alive ? '#ffe08a' : '#ff5a4a'; x.beginPath(); x.arc(e.x * K, e.y * K, 9, 0, Math.PI * 2); x.fill(); }
  }
  function report(v, players, rv) {
    if (S.reported) return; S.reported = true;
    const won = p => v.winners.includes(p.id);
    const subScore = p => { const s = rv.subs.find(q => q.owner === p.id); return s ? (s.done ? 1 : 0) * 10 + s.score : (won(p) ? 1 : 0); };
    const order = players.slice().sort((a, b) => won(b) - won(a));
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + v.gid, mode: S.mode === 'online' ? 'online' : players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: v.hist.length,
      players: order.map(p => ({ name: p.name, cid: p.bot ? null : (S.mode === 'online' ? p.cid : ME), bot: p.bot, local: isMinePid(p.id), place: won(p) ? 1 : 2, won: won(p), score: subScore(p) })) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ======================================================================================================
  // ---------- online: the room holds the fleet's view; the referee's device keeps the sea ----------
  // ======================================================================================================
  const Crypt = (() => {
    const ok = !!(window.crypto && crypto.subtle && window.TextEncoder);
    const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16); };
    let mine = null; const shared = {};
    async function myKey() {
      if (mine) return mine; if (!ok) return (mine = { pub: null });
      const saved = store.get('sd:keypair', null);
      try { if (saved) { const priv = await crypto.subtle.importKey('jwk', saved.priv, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); return (mine = { pub: saved.pub, priv }); } } catch (e) { /* make a new one */ }
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
      const pub = await crypto.subtle.exportKey('jwk', kp.publicKey), priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
      store.set('sd:keypair', { pub, priv }); return (mine = { pub, priv: kp.privateKey });
    }
    async function keyWith(theirPub) {
      const k = JSON.stringify(theirPub); if (shared[k]) return shared[k];
      const me = await myKey(); const pk = await crypto.subtle.importKey('jwk', theirPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
      return (shared[k] = await crypto.subtle.deriveKey({ name: 'ECDH', public: pk }, me.priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
    }
    return {
      ok, myKey,
      async sha(s) { if (!ok) return fnv(s); const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); },
      async seal(theirPub, obj) { const txt = JSON.stringify(obj); if (!ok || !theirPub) return { plain: btoa(unescape(encodeURIComponent(txt))) }; const key = await keyWith(theirPub), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(txt)); return { iv: b64(iv), ct: b64(ct) }; },
      async open(theirPub, box) { if (!box) return null; if (box.plain) return JSON.parse(decodeURIComponent(escape(atob(box.plain)))); const key = await keyWith(theirPub); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)); return JSON.parse(new TextDecoder().decode(pt)); },
      salt() { return Array.from((window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(12)) : Array.from({ length: 12 }, () => Math.floor(Math.random() * 256))).map(x => x.toString(16).padStart(2, '0')).join(''); }
    };
  })();
  const secKey = () => 'sd:sec:' + (S.room ? S.room.code : 'x');
  // the referee stages the next sea before writing the room, and adopts it once the room shows that turn
  const loadSec = () => {
    const s = store.get(secKey(), null), g = S.doc && S.doc.game; if (!s || !g || s.gid !== g.gid) return null;
    if (s.next && s.next.st.turn === g.turn && s.next.st.phase === g.phase && s.next.st.ahist.length === g.hist.length) { s.st = s.next.st; s.log = (s.log || []).concat([s.next.log]); s.pending = {}; delete s.next; store.set(secKey(), s); }
    return s;
  };
  const saveSec = s => store.set(secKey(), s);
  const onlinePlayers = () => (S.doc && S.doc.start ? S.doc.start.players : []).map((p, i) => Object.assign({ id: i }, p));
  const amReferee = () => !!(S.doc && S.doc.start && S.doc.start.referee === ME);
  const myPids = () => onlinePlayers().filter(p => !p.bot && p.cid === ME).map(p => p.id);
  const turnT = () => (S.doc && S.doc.t) || {};
  function onlineWaiting() {
    const d = S.doc; if (!d || !d.t || !d.game || d.game.phase !== 'plan') return [];
    return (d.t.need || []).filter(pid => { const p = onlinePlayers()[pid]; return p.side === 'sub' ? !d.t.sealed[pid] : !(d.t.aorders[pid] || d.t.aready[pid]); });
  }
  function myOrdersIn() {
    if (S.mode !== 'online') return !!(st() && S.viewer != null && st().orders[S.viewer]);
    const d = S.doc, pid = S.viewer; if (!d || !d.t || pid == null) return false;
    const p = onlinePlayers()[pid]; return p && (p.side === 'sub' ? !!d.t.sealed[pid] : !!(d.t.aorders[pid] || d.t.aready[pid] || S.pendingA[pid]));
  }
  Saves.whoMoves = doc => { if (!doc || !doc.t || !doc.game || doc.game.phase !== 'plan' || !doc.start) return []; const pl = doc.start.players; return (doc.t.need || []).filter(pid => { const p = pl[pid]; if (!p || p.bot) return false; return p.side === 'sub' ? !doc.t.sealed[pid] : !(doc.t.aorders[pid] || doc.t.aready[pid]); }).map(pid => pl[pid].cid); };
  $('#netLabel').textContent = adapter.kind === 'local' ? 'Online rooms aren\'t set up on this site yet: rooms work between tabs of this browser.' : `Rooms: ${adapter.label}.`;
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-tab=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock(); const key = await Crypt.myKey();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, setup: { mode: opt.mode, obj: opt.obj }, keys: { [ME]: key.pub }, seats: [{ cid: ME, name: myName(), side: opt.joinSide, bot: false }] }); });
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
    const room = Net.Room(adapter, code, onDoc), key = await Crypt.myKey();
    const doc = await room.refresh();
    if (!doc) { room.stop(); return toast(room.offline ? 'Could not reach the server.' : `There's no room with code ${code}.`); }
    if (doc.status === 'play') { if (doc.start && doc.start.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That game has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 4) return false; d.keys = d.keys || {}; d.keys[ME] = key.pub; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), side: opt.joinSide, bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already playing.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; S.game = null; S.view = null; S.seen = {}; S.pendingA = {}; S.remoteViews = {}; room.start(900); onDoc(room.doc); }
  $('#leaveRoom').onclick = async () => {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  };
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#switchSide').onclick = () => S.room.edit(d => { const s = d.seats.find(q => q.cid === ME); if (!s || d.status !== 'lobby') return false; s.side = s.side === 'sub' ? 'alien' : 'sub'; });
  const botSeat = (d, side) => { const n = d.seats.filter(s => s.bot).length; d.seats.push({ cid: 'bot-' + Date.now().toString(36) + n, name: side === 'sub' ? ['Captain Nemo', 'Captain Aronnax'][d.seats.filter(s => s.side === 'sub').length % 2] : ['Admiral Vey', 'Marshal Oru', 'Warden Ksa'][d.seats.filter(s => s.side !== 'sub').length % 3], side, bot: true }); };
  $('#addBotSub').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length >= 4 || d.seats.filter(s => s.side === 'sub').length >= 2) return false; botSeat(d, 'sub'); });
  $('#addBotAlien').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length >= 4 || d.seats.filter(s => s.side !== 'sub').length >= 3) return false; botSeat(d, 'alien'); });
  function syncLobbySetup() { if (S.room && S.doc && S.doc.status === 'lobby' && S.doc.host === ME) S.room.edit(d => { if (d.status !== 'lobby') return false; d.setup = { mode: opt.mode, obj: opt.obj }; }); }
  function lineupError(seats, setup) {
    const subs = seats.filter(s => s.side === 'sub').length, al = seats.filter(s => s.side !== 'sub').length;
    if (subs < 1) return 'Someone (or a bot) has to be the Nautilus.'; if (al < 1) return 'Someone (or a bot) has to command the fleet.';
    if (setup.mode === 'hunt' && subs > 1) return 'The Hunt has one submarine. Pick Two Subs for two.';
    if (setup.mode !== 'hunt' && subs < 2) return 'Two Subs needs two submarines (add a bot sub).';
    if (subs > 1 && al > 2) return 'With two subs, at most 2 commanders.';
    return null;
  }
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false; const err = lineupError(d.seats, d.setup || opt); if (err) { toast(err); return false; }
    const seats = d.seats.filter(s => s.side === 'sub').concat(d.seats.filter(s => s.side !== 'sub'));
    const players = seats.map(s => ({ name: s.name, cid: s.bot ? null : s.cid, side: s.side, bot: !!s.bot }));
    const refSub = players.find(p => p.side === 'sub' && !p.bot);
    d.status = 'play'; d.paused = null; d.game = null; d.t = null; d.subOut = null; d.reveal = null; d.log = null;
    d.start = { players, opts: { mode: (d.setup || opt).mode, obj: (d.setup || opt).obj }, referee: refSub ? refSub.cid : d.host, at: Date.now() };
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    doc.seats.forEach(s => {
      const r = el('div', 'seat', `<span class="dot" style="background:${s.side === 'sub' ? '#c9a24a' : '#46e8ff'}">${s.side === 'sub' ? '⚓' : '◆'}</span><div class="nm">${esc(s.name)}${s.bot ? ' 🤖' : ''}<small>${s.side === 'sub' ? 'the Nautilus' : 'the fleet'}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${host && s.bot ? '<button class="btn ghost small" aria-label="Remove">✕</button>' : ''}`);
      const b = r.querySelector('button'); if (b) b.onclick = () => S.room.edit(d => { if (d.host !== ME) return false; d.seats = d.seats.filter(q => q.cid !== s.cid); });
      box.appendChild(r);
    });
    const setup = doc.setup || opt, err = lineupError(doc.seats, setup);
    ['startOnline', 'addBotSub', 'addBotAlien'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#lobbyWait').textContent = host ? (err || `${setup.mode === 'hunt' ? 'The Hunt' : setup.mode === 'coop' ? 'Two Subs: co-op' : 'Two Subs: duel'}, ${setup.obj === 'card' ? 'secret card' : setup.obj === 'harbour' ? 'secret harbour' : 'raid'}. Change the game above.`) : `Waiting for the host to start (${setup.mode === 'hunt' ? 'The Hunt' : 'Two Subs'}).`;
    $('#startOnline').disabled = !!err;
  }
  function onDoc(doc) { try { onDocInner(doc); } catch (e) { console.error(e); } }
  function onDocInner(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); $('#leaveRoom').click(); return; }
    if (doc.status === 'lobby') {
      if (!$('#game').classList.contains('hidden')) { S.game = null; S.view = null; showTitle(); document.querySelector('.tabs [data-tab=online]').click(); }
      if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; }
      if (!(doc.keys || {})[ME]) Crypt.myKey().then(k => S.room && S.room.edit(d => { d.keys = d.keys || {}; if (d.keys[ME]) return false; d.keys[ME] = k.pub; }));
      return renderLobby(doc);
    }
    if (doc.status === 'play' && doc.start) {
      if (!doc.start.players.some(p => p.cid === ME)) { toast('That game has already started.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      if (amReferee()) refereeDuties(doc);
      if (!doc.game) { $('#capText').textContent = amReferee() ? 'Sealing the sea…' : 'The referee\'s device is setting the sea…'; return; }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online: ' + (doc.start.opts.mode === 'hunt' ? 'The Hunt' : 'Two Subs'), detail: `turn ${doc.game.turn} of ${doc.game.opts.turns}` }); else Saves.forgetRoom(doc.code);
      postPendingAlien(doc);
      onlineShow(doc);
      onlinePause(doc);
      if (doc.game.phase === 'over' && doc.reveal && !S.verify) verifyGame(doc);
    }
  }
  // which of my seats is on screen, and its view
  async function onlineShow(doc) {
    const mine = myPids(); if (!mine.length) return;
    const g = doc.game;
    // prefer a seat that still has to order; otherwise the first
    const need = onlineWaiting(); let pid = mine.find(p => need.includes(p)); if (pid == null) pid = S.viewer != null && mine.includes(S.viewer) ? S.viewer : mine[0];
    const p = onlinePlayers()[pid]; let v;
    if (p.side === 'alien') v = g;
    else if (amReferee()) { const sec = loadSec(); if (!sec) { $('#capText').textContent = 'This device should hold the sea, but its copy is missing.'; return; } v = SD.subView(sec.st, pid); }
    else { const box = doc.subOut && doc.subOut[pid]; if (!box) return; const refPub = (doc.keys || {})[doc.start.referee]; const keyStr = box.ct || box.plain; if (S.remoteViews[pid] && S.remoteViews[pid].k === keyStr) v = S.remoteViews[pid].v; else { try { v = await Crypt.open(refPub, box); S.remoteViews[pid] = { k: keyStr, v }; } catch (e) { console.error(e); return; } } }
    if (!v) return;
    v = Object.assign({}, v, { players: onlinePlayers().map(q => ({ id: q.id, name: q.name, cid: q.cid, bot: q.bot, side: q.side })) });
    const key = viewKey(pid), changed = !S.view || S.viewer !== pid || S.view.turn !== v.turn || S.view.phase !== v.phase || (S.view.last && v.last && S.view.last.turn !== v.last.turn);
    S.viewer = pid; S.view = v;
    if (!S.plan || S.planKey !== key + ':' + v.turn) { newPlan(v, key); delete S.pendingA[pid]; }
    document.body.classList.toggle('alien', v.side === 'alien'); $('#camPort').classList.toggle('hidden', v.side !== 'sub');
    if (changed && R) { R.setView(v, uiState()); S.seen[key] = v.last ? v.last.turn : 0; }
    refresh();
    if (v.phase === 'over') whenIdle(gameOver);
    else if (v.side === 'sub' && v.turn === 1 && !v.me.card && !(S.plan && S.plan.card) && v.opts.obj !== 'raid' && !myOrdersIn()) whenIdle(pickCard);
  }
  // giving orders online
  async function commitOnline(pid, o) {
    const d = S.doc, p = onlinePlayers()[pid], turn = d.game.turn;
    if (S.acting) return; S.acting = true;
    try {
      if (p.side === 'sub') {
        const salt = Crypt.salt(), hash = await Crypt.sha(JSON.stringify(o) + salt);
        if (amReferee()) { const sec = loadSec(); if (!sec) return; sec.pending = sec.pending || {}; sec.pending[pid] = { turn, o, salt }; saveSec(sec); const ok = await S.room.edit(x => { if (x.paused || !x.t || x.t.turn !== turn || x.t.sealed[pid]) return false; x.t.sealed[pid] = hash; }); if (!ok) toast('That didn\'t go through. Try again.'); }
        else { const refPub = (d.keys || {})[d.start.referee]; const box = await Crypt.seal(refPub, { turn, o, salt }); const ok = await S.room.edit(x => { if (x.paused || !x.t || x.t.turn !== turn || x.t.sealed[pid]) return false; x.t.sealed[pid] = hash; x.t.inbox[pid] = box; }); if (!ok) toast('That didn\'t go through. Try again.'); }
      } else {
        S.pendingA[pid] = { turn, o };
        const ok = await S.room.edit(x => { if (x.paused || !x.t || x.t.turn !== turn) return false; x.t.aready[pid] = true; if (subsSealed(x)) { x.t.aorders[pid] = o; } });
        if (!ok) { delete S.pendingA[pid]; toast('That didn\'t go through. Try again.'); }
      }
    } finally { S.acting = false; refresh(); }
  }
  const subsSealed = x => (x.t.need || []).filter(pid => x.start.players[pid].side === 'sub').every(pid => x.t.sealed[pid]);
  // the fleet's orders wait on this device until every sub has sealed (nobody can react to anybody)
  function postPendingAlien(doc) {
    if (!doc.t || doc.paused) return;
    for (const pid of Object.keys(S.pendingA).map(Number)) {
      const q = S.pendingA[pid]; if (q.turn !== doc.t.turn) { delete S.pendingA[pid]; continue; }
      if (doc.t.aorders[pid] || !subsSealed(doc)) continue;
      S.room.edit(x => { if (x.paused || !x.t || x.t.turn !== q.turn || x.t.aorders[pid] || !subsSealed(x)) return false; x.t.aorders[pid] = q.o; });
    }
  }
  // ---- the referee: makes the sea, seals the bots' orders, resolves each turn, sends the subs their views ----
  async function refereeDuties(doc) {
    if (S.refBusy) { S.refAgain = true; return; } S.refBusy = true;
    try {
      if (!doc.game) { await refCreate(doc); S.refAgain = true; return; }
      if (doc.paused) return;
      const sec = loadSec(); if (!sec) return;
      let st0 = sec.st;
      if (st0.phase === 'over') { if (!doc.reveal) await refReveal(doc, sec); return; }
      const t = doc.t; if (!t || t.turn !== st0.turn) return;
      // seal the bot subs' orders at once
      const pers = SD.personasOf(st0);
      const botSubs = t.need.filter(pid => st0.players[pid].side === 'sub' && st0.players[pid].bot && !t.sealed[pid]);
      if (botSubs.length) {
        sec.pending = sec.pending || {}; const seals = {};
        for (const pid of botSubs) { const o = SD.botOrders(SD.subView(st0, pid), pid, pers), salt = Crypt.salt(); sec.pending[pid] = { turn: st0.turn, o, salt }; seals[pid] = await Crypt.sha(JSON.stringify(o) + salt); }
        saveSec(sec);
        await S.room.edit(x => { if (!x.t || x.t.turn !== st0.turn) return false; for (const pid in seals) if (!x.t.sealed[pid]) x.t.sealed[pid] = seals[pid]; });
        return;
      }
      // everything in?
      const subNeed = t.need.filter(pid => st0.players[pid].side === 'sub'), alNeed = t.need.filter(pid => st0.players[pid].side === 'alien' && !st0.players[pid].bot);
      if (!subNeed.every(pid => t.sealed[pid]) || !alNeed.every(pid => t.aorders[pid])) return;
      const subOrders = {};
      for (const pid of subNeed) {
        let q = sec.pending && sec.pending[pid] && sec.pending[pid].turn === st0.turn ? sec.pending[pid] : null;
        if (!q && t.inbox[pid]) { const p = st0.players[pid]; try { q = await Crypt.open((doc.keys || {})[p.cid], t.inbox[pid]); } catch (e) { console.error(e); return; } }
        if (!q) return;
        if (await Crypt.sha(JSON.stringify(q.o) + q.salt) !== t.sealed[pid]) { console.warn('seal mismatch for', pid); return; }
        subOrders[pid] = q;
      }
      // the fleet's bots, from the fleet's view
      const allA = {}; for (const pid of alNeed) allA[pid] = t.aorders[pid];
      const av = SD.alienView(st0);
      for (const pid of t.need.filter(pid => st0.players[pid].side === 'alien' && st0.players[pid].bot)) allA[pid] = SD.botOrders(av, pid, pers);
      let g = st0;
      try { for (const pid of t.need) { const o = st0.players[pid].side === 'sub' ? subOrders[pid].o : allA[pid]; if (SD.checkOrders(g, pid, o)) { console.warn('bad orders from', pid, SD.checkOrders(g, pid, o)); if (st0.players[pid].side === 'alien' && !st0.players[pid].bot) { await S.room.edit(x => { if (!x.t || x.t.turn !== st0.turn) return false; delete x.t.aorders[pid]; delete x.t.aready[pid]; }); } return; } g = SD.apply(g, pid, o); } }
      catch (e) { console.error(e); return; }
      const outs = await subOuts(doc, g);
      const turn = st0.turn, sealedNow = Object.assign({}, t.sealed);
      sec.next = { st: g, log: { turn, subs: subOrders } }; saveSec(sec);
      const ok = await S.room.edit(x => {
        if (x.paused || !x.t || x.t.turn !== turn || !x.game || x.game.turn !== turn) return false;
        x.game = SD.alienView(g); x.subOut = outs; x.t = newT(g);
        x.log = x.log || { seals: [], aorders: [] }; x.log.seals.push({ turn, seals: sealedNow }); x.log.aorders.push({ turn, orders: allA });
      });
      if (ok) loadSec();
    } finally { S.refBusy = false; if (S.refAgain) { S.refAgain = false; setTimeout(() => S.doc && amReferee() && refereeDuties(S.doc), 0); } }
  }
  const newT = g => ({ turn: g.turn, need: g.phase === 'plan' ? SD.waitingFor(g) : [], sealed: {}, aorders: {}, aready: {}, inbox: {} });
  async function subOuts(doc, g) {
    const out = {};
    for (const p of g.players) if (p.side === 'sub' && !p.bot && p.cid !== ME) out[p.id] = await Crypt.seal((doc.keys || {})[p.cid], SD.subView(g, p.id));
    return out;
  }
  async function refCreate(doc) {
    if (doc.game) return;
    const seed = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 2 ** 31)) | 0;
    const g = SD.newGame({ seed, players: doc.start.players, mode: doc.start.opts.mode, obj: doc.start.opts.obj });
    const seedHash = await Crypt.sha('seed:' + seed + ':' + g.gid);
    const outs = await subOuts(doc, g);
    const code = S.room.code;
    store.set('sd:sec:' + code, { gid: g.gid, st: g, seed, pending: {}, log: [] });
    await S.room.edit(x => { if (x.game || x.status !== 'play' || !x.start || x.start.at !== doc.start.at) return false; x.game = SD.alienView(g); x.seedHash = seedHash; x.t = newT(g); x.subOut = outs; x.log = { seals: [], aorders: [] }; });
  }
  async function refReveal(doc, sec) {
    const rv = SD.reveal(sec.st);
    await S.room.edit(x => { if (x.reveal || !x.game || x.game.phase !== 'over') return false; x.reveal = { seed: sec.seed, subs: sec.log, personas: rv.personas, final: rv }; });
  }
  // every screen checks the referee: the seed, every seal, and a full replay to the same readings
  async function verifyGame(doc) {
    S.verify = { ok: false, why: 'checking' };
    try {
      const rv = doc.reveal, players = doc.start.players.map((p, i) => Object.assign({}, p, { persona: (rv.personas[i] || {}).persona || null }));
      if (await Crypt.sha('seed:' + rv.seed + ':' + (rv.seed | 0)) !== doc.seedHash) throw new Error('the seed does not match its seal');
      let g = SD.newGame({ seed: rv.seed, players, mode: doc.start.opts.mode, obj: doc.start.opts.obj });
      for (let i = 0; i < rv.subs.length; i++) {
        const turn = rv.subs[i].turn, seals = (doc.log.seals.find(s => s.turn === turn) || {}).seals || {}, al = (doc.log.aorders.find(s => s.turn === turn) || {}).orders || {};
        for (const pid of SD.waitingFor(g)) {
          const p = g.players[pid]; let o;
          if (p.side === 'sub') { const q = rv.subs[i].subs[pid]; if (!q || await Crypt.sha(JSON.stringify(q.o) + q.salt) !== seals[pid]) throw new Error('a sealed order does not match (turn ' + turn + ')'); o = q.o; }
          else o = al[pid];
          if (SD.checkOrders(g, pid, o)) throw new Error('an illegal order (turn ' + turn + ')');
          g = SD.apply(g, pid, o);
        }
      }
      if (JSON.stringify(SD.alienView(g).hist) !== JSON.stringify(doc.game.hist)) throw new Error('the replay gives different readings');
      S.verify = { ok: true };
    } catch (e) { S.verify = { ok: false, why: e.message }; }
    if (S.overShown) { S.overShown = false; closeOverlay(); gameOver(); }
  }

  // ---------- how to play ----------
  function rules() {
    overlay(`<div class="sheet"><h2>How to play</h2>
      <p><b>1870.</b> An alien fleet has come down on the ocean and seeded it with listening buoys. Somewhere below, Captain Nemo's brass submarine is on a secret errand.</p>
      <h3>Everyone orders at once</h3><p>Each turn every player gives orders in secret and presses <b>Orders ready</b>. Then it all happens together: everyone moves, then the fleet's salvos land, then the buoys report. You watch the turn play out, then plan the next.</p>
      <h3>The Nautilus</h3><ul><li><b>Speed:</b> Stop (silent, +1 battery), Silent (8, costs 1 battery, a faint wake), Cruise (15), Flank (22, only shallow).</li><li><b>Depth:</b> Deep hides you under the thermal layer: your wake is one level fainter and salvos can't reach you. Only hunters' deep charges can. Changing depth costs 4 and makes noise.</li><li><b>Course:</b> tap the sea; tap again past the end for a second leg. Doubling back more than 120° is a <b>surprise turn</b>: the buoys read the wrong heading, and anything shadowing you is caught in the lamps (a probe close behind is snagged).</li><li><b>One action:</b> Ram (charge at a ship, monster or probe you can see), Cut a buoy's cable, Lamp flare (monsters flee, probes go blind, nearby ships' salvos go astray), Electrify the hull (monsters bounce off), or release a clockwork Decoy.</li><li><b>Your secret objective</b>: dock two turns in a row at your harbour (shallow), explore the sunken city for two turns (deep, stopped or silent), or raid for 8 points. A hit while docking tears the moorings.</li><li><b>You hear</b> ships within 35, monsters as bearings, every ping (and where it came from), every explosion, never who fired. The 🔭 viewport shows what's in your lamps.</li></ul>
      <h3>The fleet</h3><ul><li>Each ship moves (hunters 20, the Spire 8) and takes one action: a <b>salvo</b> on a square ("B7!"; hits what's shallow there), a <b>deep charge</b> (hunters, a square within 25), a <b>ping</b> (exact blips within 25, or 15 for deep ones, but the sub hears it), a <b>probe</b> (a seeker that follows ripples for 4 turns), <b>tow</b> or <b>lay</b> a buoy, or the Spire's <b>shield dome</b>.</li><li>You see the sea only through your buoys: each reading says which buoys heard something, how strong, and roughly which way it went. <b>Monsters make exactly the same ripples.</b> Was that the sub, or the squid?</li><li>You win by sinking the Nautilus or holding out for 16 turns.</li></ul>
      <h3>The deep</h3><p>A giant squid, a sea serpent and a jellyfish swarm roam the sea. They go for noise (pings, probes, explosions, loud wakes) and attack whatever is near. Storms blind the buoys; fog hides periscope sightings; a current drifts everything under water. Rocks block everyone; trenches muffle; kelp blurs; a wreck hides a stopped sub; vents rumble.</p>
      <h3>Camera</h3><p>Drag to turn, pinch or wheel to zoom, two fingers or right-drag to pan. 🎯 resets. ⟲ ⟳ ◢ + − in the rail. During a replay, tap to hurry a step or press Skip.</p>
      <div class="ends"><button class="btn ghost" data-close>Close</button></div></div>`);
  }
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Cancel</button><button class="btn go" id="cfYes">${esc(yes)}</button></div></div>`); o.querySelector('#cfYes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => n.remove(), 2600); } else { n.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:200'; document.body.appendChild(n); setTimeout(() => n.remove(), 2600); } }
  // test hooks: play the current seat with the bot's own logic, load a saved game
  function playBot() {
    const v = S.view, pid = S.viewer; if (!v || pid == null || !canPlan()) return false;
    const pl = S.mode === 'online' ? onlinePlayers() : st().players;
    const o = SD.botOrders(v, pid, { [pid]: pl[pid].side === 'sub' ? 'ghost' : 'bombardier' });
    if (o.t === 'sub') S.plan = { t: 'sub', drive: o.drive, depth: o.depth, legs: o.legs, act: o.act, card: o.card || (S.plan && S.plan.card) };
    else S.plan = { t: 'alien', ships: o.ships };
    closeOverlay(); commit(); return true;
  }
  window.__sdTest = { S, st, onTap, commit, orders, uiState: () => uiState(), R: () => R, refresh, curtain, playBot, canPlan: () => canPlan(), resumeLocal, startLocal, myOrdersIn: () => myOrdersIn() };
})();
