/* Chasing Jesse James: the title and setup, turns and taps, the hand-over curtain, online rooms (Jesse's secret stays
 * on his own device), pause/save/continue, "your turn" alerts and results for the Game Shelf. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const JJ = window.JJ, Net = window.GameNet, Saves = window.GameSave, Snd = window.JJSound, STOP = JJ.STOP, GAME_ID = 'jesse-james';
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local');
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
  const MODE_COL = { w: '#efe3c4', h: '#d9b35c', s: '#3f9a58', t: '#d43c30', b: '#22252b', r: '#4a9ad8' };
  const MODE_WORD = { w: 'On foot', h: 'Horse', s: 'Stagecoach', t: 'Train', b: 'Back trail', r: 'Riverboat' };
  const MODE_LTR = { w: 'F', h: 'H', s: 'S', t: 'T', b: '?', r: 'R' };
  const DIR_ARROW = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
  const fastBots = () => !!store.get('jj:fast', false);
  const S = { mode: null, game: null, room: null, doc: null, sel: null, plan: null, choice: null, curtainOK: null, botT: null, paused: false, overShown: false, reported: false, setup: null, mySeqs: new Set(), hover: null, pauseShown: false, acting: false };
  window.__jj = { S, JJ, get R() { return R; }, commit: (...a) => commit(...a), refresh: () => refresh(), view: () => viewSide(), full: () => full() };

  // ---------- profile ----------
  const profile = store.get('arcade:profile', {}) || {};
  $('#myName').value = profile.name || '';
  const myName = () => ($('#myName').value.trim() || 'Stranger').slice(0, 16);
  $('#myName').addEventListener('change', () => { const p = store.get('arcade:profile', {}) || {}; p.name = myName(); store.set('arcade:profile', p); });
  if (location.pathname.includes('/games/')) $('#arcadeLink').classList.remove('hidden');
  $('#netLabel').textContent = adapter.kind === 'local' ? 'Online rooms work between tabs of this browser until the shelf\'s online play is set up.' : 'Rooms: ' + adapter.label + '.';

  // ---------- title options ----------
  const opt = { mode: 'bots', k: 4, short: false, side: 'j', posse: 'one', pass: null };
  const seg = (sel, attr, fn) => $(sel).querySelectorAll('button').forEach(b => b.onclick = () => { $(sel).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset[attr]); Snd.tap(); });
  seg('#lawPick', 'n', v => { opt.k = +v; buildPass(); lenNote(); });
  seg('#lenPick', 'l', v => { opt.short = v === 'short'; lenNote(); });
  seg('#sidePick', 's', v => { opt.side = v; $('#posseHowRow').classList.toggle('hidden', v !== 'l'); });
  seg('#posseHow', 'p', v => { opt.posse = v; });
  function lenNote() { const d = JJ.defaults(opt.k, opt.short); $('#lenNote').textContent = `${d.rounds} rounds, about ${opt.short ? '15 to 25' : '30 to 45'} minutes. Jesse shows himself in rounds ${d.reveal.join(', ')}.`; }
  lenNote();
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); opt.mode = b.dataset.mode;
    for (const m of ['bots', 'pass', 'online']) $('#sub-' + m).classList.toggle('hidden', m !== opt.mode);
    if (opt.mode === 'pass') buildPass();
  });
  function buildPass() {
    const box = $('#passSeats'); const old = opt.pass || []; opt.pass = [];
    const rows = [{ label: 'Jesse James', color: '#1d1d22', side: 'j' }].concat(JJ.LAWMEN.slice(0, opt.k).map(l => ({ label: l.name, color: l.color, side: 'l' })));
    box.innerHTML = '';
    rows.forEach((r, i) => {
      const prev = old[i] || { bot: i === 0 ? false : i > 1, name: i === 0 ? myName() : i === 1 ? 'Partner' : '' };
      const s = { bot: prev.bot, name: prev.name }; opt.pass.push(s);
      const row = el('div', 'seat', `<span class="dot" style="background:${r.color}"></span><div class="nm">${esc(r.label)}<small>${r.side === 'j' ? 'the outlaw' : 'the posse'}</small></div><input class="field" maxlength="14" placeholder="Name" style="width:110px" value="${esc(s.name)}"><div class="seg"><button aria-pressed="${!s.bot}">Person</button><button aria-pressed="${s.bot}">Bot</button></div>`);
      const inp = row.querySelector('input'), [bp, bb] = row.querySelectorAll('.seg button');
      const sync = () => { inp.classList.toggle('hidden', s.bot); bp.setAttribute('aria-pressed', !s.bot); bb.setAttribute('aria-pressed', s.bot); };
      bp.onclick = () => { s.bot = false; sync(); }; bb.onclick = () => { s.bot = true; sync(); }; inp.oninput = () => { s.name = inp.value; };
      sync(); box.appendChild(row);
    });
  }
  $('#soundToggle').onclick = () => { Snd.toggle(); sndLabel(); };
  const sndLabel = () => { $('#soundToggle').textContent = Snd.on ? 'Sound on' : 'Sound off'; };
  sndLabel();
  $('#rulesBtn').onclick = () => rules();

  // ---------- starting a game ----------
  function botName(li) { return JJ.LAWMEN[li - 1].name; }
  $('#startBots').onclick = () => {
    const k = opt.k, players = [], assign = [];
    if (opt.side === 'j') { players.push({ name: myName(), side: 'j', bot: false }); for (let i = 1; i <= k; i++) { players.push({ name: botName(i), side: 'l', bot: true }); assign.push(i); } }
    else if (opt.posse === 'all') { players.push({ name: 'Jesse James', side: 'j', bot: true }, { name: myName(), side: 'l', bot: false }); for (let i = 1; i <= k; i++) assign.push(1); }
    else { players.push({ name: 'Jesse James', side: 'j', bot: true }, { name: myName(), side: 'l', bot: false }); assign.push(1); for (let i = 2; i <= k; i++) { players.push({ name: botName(i), side: 'l', bot: true }); assign.push(players.length - 1); } }
    startLocal({ players, lawmen: k, short: opt.short, lawAssign: assign, label: opt.side === 'j' ? `Jesse vs ${k} bot lawmen` : opt.posse === 'all' ? `Posse of ${k} vs bot Jesse` : `Lawman with ${k - 1} bot partners` });
  };
  $('#startPass').onclick = () => {
    const k = opt.k, P = opt.pass, players = [{ name: P[0].bot ? 'Jesse James' : (P[0].name || 'Jesse'), side: 'j', bot: P[0].bot }], assign = [];
    for (let i = 1; i <= k; i++) { players.push({ name: P[i].bot ? botName(i) : (P[i].name || 'Rider ' + i), side: 'l', bot: P[i].bot }); assign.push(i); }
    if (players.every(p => p.bot)) return toast('Make at least one rider a person.');
    startLocal({ players, lawmen: k, short: opt.short, lawAssign: assign, label: 'One-device chase' });
  };
  function startLocal(setup, sure) {
    if (!sure && Saves.loadLocal()) return confirmSheet('Start a new chase?', 'You have a saved game on this device. A new one replaces it.', 'Start new', () => startLocal(setup, true));
    Snd.unlock(); clearTimeout(S.botT);
    const g = JJ.newGame({ players: setup.players, lawmen: setup.lawmen, short: setup.short, lawAssign: setup.lawAssign });
    Object.assign(S, { mode: 'local', room: null, doc: null, game: g, sel: null, plan: null, choice: null, curtainOK: null, paused: false, overShown: false, reported: false, setup, mySeqs: new Set() });
    showGame(); saveLocal(); onState(true);
  }
  function resumeLocal(p) {
    if (!p || !p.game) return;
    Snd.unlock(); clearTimeout(S.botT);
    Object.assign(S, { mode: 'local', room: null, doc: null, game: p.game, setup: p.setup, sel: null, plan: null, choice: null, curtainOK: null, paused: false, overShown: false, reported: false, mySeqs: new Set() });
    showGame(); onState(true);
  }
  function saveLocal() {
    if (S.mode !== 'local' || !S.game) return;
    if (S.game.phase === 'over') return Saves.clearLocal();
    Saves.saveLocal({ v: 1, game: S.game, setup: S.setup }, { label: S.setup.label, detail: `round ${Math.min(S.game.slot, S.game.opts.rounds)} of ${S.game.opts.rounds}` });
  }

  // ---------- who is who ----------
  const st = () => S.game;
  const playerOf = pi => st().players.find(p => p.pieces.includes(pi));
  const jessePlayer = () => playerOf(0);
  const humanHere = p => p && !p.bot && (S.mode !== 'online' || p.cid === ME);
  const localPieces = () => { const g = st(); if (!g) return []; const out = []; g.pieces.forEach((_, i) => { if (humanHere(playerOf(i))) out.push(i); }); return out; };
  const needCurtain = () => S.mode === 'local' && !jessePlayer().bot && st().players.some(p => p.side === 'l' && !p.bot);
  function wantSide() { const g = st(); if (!g) return null; if (g.phase === 'over') return 'j'; return g.turn === 0 || g.phase === 'hide' || g.phase === 'judge' ? 'j' : 'l'; }
  function viewSide() {
    const g = st(); if (!g) return null;
    if (S.mode === 'online') { const me = g.players.find(p => !p.bot && p.cid === ME); return me && me.side === 'j' ? 'j' : 'l'; }
    if (jessePlayer().bot) return 'l';
    if (!g.players.some(p => p.side === 'l' && !p.bot)) return 'j';
    const w = wantSide(); return g.phase === 'over' ? 'j' : S.curtainOK === w ? w : null;
  }
  // the state this screen may draw: the posse never gets the secret
  function full() {
    const g = st(); if (!g) return null;
    if (S.mode !== 'online') return g;
    const sec = loadSecret(g); return sec ? Object.assign(JJ.clone(g), { secret: sec }) : null;
  }
  function shownState(side) { if (side === 'j') return full() || JJ.strip(st()); return JJ.strip(st()); }
  const isPaused = () => S.paused || !!(S.mode === 'online' && S.doc && S.doc.paused);
  function canAct() {
    const g = st(); if (!g || g.phase !== 'play' || isPaused() || (R && R.busy())) return false;
    if (!localPieces().includes(g.turn)) return false;
    const side = viewSide(); return side === (g.turn === 0 ? 'j' : 'l');
  }

  // ---------- the online secret (only on Jesse's device) ----------
  const secKey = () => 'jj:sec:' + (S.room ? S.room.code : 'x');
  // a few versions are kept; the right one is the version whose last seal matches the room's (so a write that failed,
  // or one that went through without us hearing back, never loses or confuses his trail)
  function loadSecret(pub) {
    const v = store.get(secKey(), null); if (!v || !pub || v.gid !== pub.gid || !Array.isArray(v.list)) return null;
    const n = pub.commits.length;
    return v.list.find(sec => sec.path.length === n && JJ.seal(sec.path[n - 1].pos, sec.path[n - 1].salt) === pub.commits[n - 1]) || null;
  }
  function saveSecret(gid, sec) { const v = store.get(secKey(), null); const list = (v && v.gid === gid && Array.isArray(v.list) ? v.list : []).filter(x => x.path.length !== sec.path.length || JSON.stringify(x) === JSON.stringify(sec)); list.unshift(sec); store.set(secKey(), { gid, list: list.slice(0, 6) }); }
  const holdsSecret = g => g && S.mode === 'online' && (() => { const jp = g.players.find(p => p.side === 'j'); return jp.bot ? S.doc && S.doc.host === ME : jp.cid === ME; })();

  // ---------- the game screen ----------
  let R = null;
  function showGame() {
    $('#title').classList.add('hidden'); $('#game').classList.remove('hidden');
    if (!R) {
      R = JJRender.create($('#cv'), {
        onTap, hover: h => { const s2 = h && h.stop || null; if (s2 !== S.hover) { S.hover = s2; refresh(true); } },
        caption: text => { capText(text); }, seq: () => {},
        idle: () => { refresh(); scheduleBot(); }, isMine: e => S.mySeqs.has(e.seq) && ((e.kind === 'jesse') === (viewSide() === 'j')), fast: fastBots,
        logFlash: slot => { const c = document.querySelector(`#tlog .lc[data-slot="${slot}"]`); if (c) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); c.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } },
        poster: e => poster(e), sound: k => (k === 'rob' ? Snd.rob() : k === 'show' ? Snd.show() : k === 'caught' ? Snd.caught() : null),
        tapWhileBusy: () => R && R.watching()
      });
    }
    setTimeout(() => R.resize(), 30);
  }
  function showTitle() {
    clearTimeout(S.botT); Saves.closePause(); closeOverlay();
    $('#game').classList.add('hidden'); $('#title').classList.remove('hidden');
    if (R) R.setState(null);
    if (!S.room) { $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); }
    cont.render();
  }
  $('#camHome').onclick = () => R.home(); $('#camL').onclick = () => R.rotate(0.5); $('#camR').onclick = () => R.rotate(-0.5);
  $('#camT').onclick = () => R.tilt(R._debug.cam().pitch > 1.1 ? -0.45 : 0.3); $('#camIn').onclick = () => R.zoom(1.35); $('#camOut').onclick = () => R.zoom(1 / 1.35);
  $('#skipBtn').onclick = () => { S.skipRest = true; R.skip(true); }; // the rest, until it's your turn again
  $('#menuBtn').onclick = () => menu(); $('#pauseBtn').onclick = () => pause();
  let lastCap = null; function capText(t) { lastCap = t; $('#capText').textContent = t || defaultCap(); }
  setInterval(() => { const on = !!(R && st() && R.busy() && R.watching() && !isPaused()); const b = $('#skipBtn'); if (b.classList.contains('hidden') === on) b.classList.toggle('hidden', !on); }, 200);
  function defaultCap() {
    const g = st(); if (!g) return ''; if (g.phase === 'over') return g.reason;
    if (isPaused()) return 'Paused.';
    if (g.phase === 'hide') return 'Jesse is picking his hideaway…';
    const pi = g.turn, who = pi === 0 ? 'Jesse James' : g.pieces[pi].name;
    if (canAct()) return pi === 0 ? 'Your move, Jesse. Tap a lit stop.' : `Your move: ${who}. Tap a lit stop.`;
    return pi === 0 ? 'Jesse is choosing his trail…' : `${who} is riding…`;
  }

  // ---------- reacting to a new state ----------
  let lastTurnKey = null;
  function onState(fresh) {
    const g = st(); if (!g) return;
    S.plan = S.plan && S.plan.key === turnKey() ? S.plan : null; S.choice = null;
    if (S.mode === 'local' && needCurtain() && g.phase !== 'over' && S.curtainOK !== wantSide()) curtain();
    refresh(false, fresh);
    const tk = turnKey(); if (tk !== lastTurnKey) { lastTurnKey = tk; if (canAct()) { Snd.turn(); if (g.turn > 0) S.sel = g.turn; const F = full(); R.focusTurn(g.turn === 0 ? F && F.secret && F.secret.pos : g.pieces[g.turn].pos); }
      // your turn comes while the others' moves are still playing: the board frames your stop once they've played
      else if (g.phase === 'play' && R.busy() && localPieces().includes(g.turn) && viewSide() === (g.turn === 0 ? 'j' : 'l')) { const F = full(); R.focusTurn(g.turn === 0 ? F && F.secret && F.secret.pos : g.pieces[g.turn].pos); } }
    scheduleBot();
  }
  const turnKey = () => { const g = st(); return g ? g.gid + ':' + g.slot + ':' + g.turn + ':' + g.phase : ''; };
  function refresh(light, noReplay) {
    const g = st(); if (!g || !R) return;
    const side = viewSide();
    R.setState(side ? shownState(side) : JJ.strip(g), { side }, Object.assign(uiFor(side), noReplay ? { noReplay: true } : {}));
    if (S.skipRest) { if (canAct() || g.phase === 'over' || !side) S.skipRest = false; else if (R.busy()) R.skip(true); }
    if (light) return;
    renderHUD(); renderRiders(); renderDock(); renderNews(); capText(lastCap && R.busy() ? lastCap : null);
    if (g.phase === 'over' && !S.overShown && !R.busy()) { S.overShown = true; setTimeout(gameOver, 700); }
  }
  function uiFor(side) {
    const g = st(), ui = { hover: S.hover, mine: localPieces().filter(i => (side === 'j') === (i === 0)) };
    const pub = JJ.strip(g);
    if (side !== 'j' && g.phase === 'play') { ui.cloud = JJ.possible(pub); if (ui.cloud.size > 150) ui.cloud = null; }
    const ls = g.sightings[g.sightings.length - 1]; if (ls && side !== 'j') { ui.lastSeen = ls.stop; ui.lastSeenText = `${ls.why === 'rob' ? 'Robbed' : 'Seen'} in round ${ls.slot}`; if (ls.why === 'show') ui.poster = ls.stop; }
    if (canAct()) {
      if (g.turn === 0) { const o = jesseOptions(); ui.dests = o.dests; ui.sel = 0; }
      else { ui.dests = lawDests(g.turn); ui.sel = g.turn; }
      if (S.choice) { ui.target = S.choice.to; const m = S.choice.modes[0]; const f = S.choice.from || (g.turn === 0 ? (full() || { secret: {} }).secret.pos : g.pieces[g.turn].pos); ui.path = JJRender.legPath(m.mode || m.tk, f, S.choice.to, m.via); ui.pathMode = m.tk === 'b' ? 'b' : (m.mode || m.tk); }
    } else if (S.sel != null) ui.sel = S.sel;
    return ui;
  }
  // lawman: where can he ride, grouped by stop (walking beats a one-trail horse ride)
  function lawDests(pi) {
    const by = new Map(); for (const L of JJ.lawLegs(st(), pi)) { if (!by.has(L.to)) by.set(L.to, []); by.get(L.to).push(L); }
    const out = []; for (const [to, Ls] of by) { let ms = Ls; if (ms.some(x => x.tk === 'w')) ms = ms.filter(x => x.tk !== 'h'); ms.sort((a, b) => 'wsht'.indexOf(a.tk) - 'wsht'.indexOf(b.tk)); out.push({ to, modes: ms.map(x => x.tk), legs: ms }); }
    return out;
  }
  // Jesse: his options this leg, given the plan (back trail? fresh horses, first leg done?)
  function jesseOptions() {
    const F = full(); if (!F) return { dests: [], plan: { back: false, fresh: false, legs: [] }, s0: null };
    const plan = S.plan || (S.plan = { key: turnKey(), back: false, fresh: false, legs: [] });
    let s0 = F; for (const L of plan.legs) s0 = JJ.dryLeg(s0, L);
    const legs = JJ.jesseLegs(s0).filter(L => plan.back ? L.tk === 'b' : L.tk !== 'b');
    const by = new Map(); for (const L of legs) { if (!by.has(L.to)) by.set(L.to, []); by.get(L.to).push(L); }
    const dests = []; for (const [to, Ls] of by) { Ls.sort((a, b) => 'whstr'.indexOf(a.mode) - 'whstr'.indexOf(b.mode)); dests.push({ to, modes: Ls.map(x => x.mode), legs: Ls }); }
    return { dests, s0, plan };
  }

  // ---------- taps ----------
  function onTap(h) {
    window.__jjLastTap = h;
    const g = st(); if (!g || !h) return;
    if (h.piece != null && h.piece > 0 && !(canAct() && h.stop && (g.turn === 0 ? jesseOptions().dests : lawDests(g.turn)).some(d => d.to === h.stop))) { S.sel = h.piece; R.flyTo(g.pieces[h.piece].pos, 2.4); refresh(); return; }
    if (!canAct()) { if (h.stop) toast(stopInfo(h.stop)); return; }
    const stop = h.stop; if (!stop) return;
    if (g.turn === 0) {
      const o = jesseOptions(), d = o.dests.find(x => x.to === stop);
      if (!d) { toast(stopInfo(stop)); return; }
      S.choice = { to: stop, modes: d.legs, from: o.s0.secret.pos }; Snd.tap();
      if (d.legs.length === 1 && !(STOP[stop].bank && !g.banks[stop])) return pickJesse(d.legs[0], false);
      refresh(); return;
    }
    const d = lawDests(g.turn).find(x => x.to === stop);
    if (!d) { toast(stopInfo(stop)); return; }
    Snd.tap();
    if (d.legs.length === 1) return commit(g.turn, { t: 'ride', to: stop, tk: d.legs[0].tk, via: d.legs[0].via });
    S.choice = { to: stop, modes: d.legs }; refresh();
  }
  function stopInfo(id) { const s = STOP[id], g = st(); const what = [s.town ? 'town' : null, s.rail ? 'train station' : null, s.stage ? 'stage station' : null, s.bank ? (g.banks[id] ? 'bank (robbed)' : `bank (${s.bank} bag${s.bank > 1 ? 's' : ''})`) : null, s.store ? 'general store' : null, s.stables ? 'stables' : null, s.landing ? 'riverboat landing' : null, s.hideout ? 'hideout' : null].filter(Boolean); return `${id}: ${s.name}${what.length ? ' (' + what.join(', ') + ')' : ''}`; }
  function pickJesse(L, rob) {
    const plan = S.plan, leg = { to: L.to, tk: L.tk, mode: L.mode, via: L.via, rob: !!rob };
    if (plan.fresh && plan.legs.length === 0) { plan.legs.push(leg); S.choice = null; Snd.hoof(); refresh(); return; }
    const legs = plan.legs.concat([leg]); S.plan = null; S.choice = null;
    commit(0, { t: 'ride', legs });
  }

  // ---------- acting ----------
  function noteMine(before, after, pi) { for (const e of after.fx.ev) if (e.seq > before && ((pi === 0 && (e.kind === 'jesse')) || (pi > 0 && e.piece === pi && (e.kind === 'law' || e.kind === 'stay')))) S.mySeqs.add(e.seq); }
  async function commit(pi, act, isBot) {
    const g = st(); if (!g || g.phase !== 'play') return;
    if (isPaused()) { if (!isBot) toast('The game is paused.'); return; }
    if (S.mode === 'local') {
      const err = JJ.check(g, pi, act); if (err) { if (!isBot) { toast(err); Snd.bad(); } return; }
      const n = JJ.apply(g, pi, act); if (!isBot) noteMine(g.fx.seq, n, pi);
      S.game = n; soundFor(pi, act); saveLocal(); onState(); return;
    }
    // online
    if (S.acting && !isBot) return; S.acting = !isBot; const gid = g.gid, seq0 = g.fx.seq; let newSec = null, after = null;
    try {
      const ok = await S.room.edit(d => {
        if (d.paused || !d.game || d.game.gid !== gid || d.game.fx.seq !== seq0 || d.game.phase !== 'play') return false;
        if (pi === 0) { const sec = loadSecret(d.game); if (!sec) return false; const F = Object.assign(JJ.clone(d.game), { secret: sec }); if (JJ.check(F, 0, act)) return false; const n = JJ.apply(F, 0, act); newSec = n.secret; saveSecret(gid, newSec); d.game = JJ.strip(n); }
        else { if (JJ.check(d.game, pi, act)) return false; d.game = JJ.apply(d.game, pi, act); }
        after = d.game;
      });
      if (ok) { if (newSec) saveSecret(gid, newSec); if (!isBot) noteMine(seq0, after, pi); soundFor(pi, act); }
      else if (!isBot) toast('That didn\'t go through. Try again.');
    } finally { S.acting = false; refresh(); }
  }
  function soundFor(pi, act) { const tk = pi === 0 ? act.legs[act.legs.length - 1].mode : act.tk; if (tk === 't') Snd.whistle(); else if (tk === 's') Snd.coach(); else if (tk) Snd.hoof(); }
  function scheduleBot() {
    clearTimeout(S.botT); const g = st(); if (!g || g.phase === 'over' || isPaused()) return;
    if (S.mode === 'online') return onlineDuties();
    const p = playerOf(g.turn); if (!p || !p.bot || g.phase !== 'play') return;
    S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return scheduleBot(); const a = JJ.botAction(g, g.turn); if (a) commit(g.turn, a, true); }, S.skipRest ? 30 : fastBots() ? 200 : 450);
  }
  // online: Jesse's device hides him, referees and plays a bot Jesse; the host plays the bot lawmen
  async function onlineDuties() {
    clearTimeout(S.botT); const g = st(); if (!g || !S.room || isPaused() || g.phase === 'over') return;
    if (holdsSecret(g)) {
      if (g.phase === 'hide') { let sec = null; const ok = await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.phase !== 'hide') return false; const F = JJ.hide(d.game, Math.floor(Math.random() * 1e9)); sec = F.secret; saveSecret(g.gid, sec); d.game = JJ.strip(F); }); if (ok && sec) saveSecret(g.gid, sec); return; }
      const F = full(); if (!F) { if (!S.warnedSec) { S.warnedSec = true; toast('Jesse\'s secret trail is on another device. This game can only go on there.'); } return; }
      const r = JJ.referee(F);
      if (r) { let sec2 = null; const ok = await S.room.edit(d => { if (!d.game || d.game.gid !== g.gid || d.game.fx.seq !== g.fx.seq) return false; const s = loadSecret(d.game); const rr2 = s && JJ.referee(Object.assign(JJ.clone(d.game), { secret: s })); if (!rr2) return false; sec2 = rr2.secret; saveSecret(g.gid, sec2); d.game = JJ.strip(rr2); }); if (ok && sec2) saveSecret(g.gid, sec2); return; }
      if (g.turn === 0 && g.phase === 'play' && jessePlayer().bot) { S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); const F2 = full(); if (F2) commit(0, JJ.botAction(F2, 0), true); }, fastBots() ? 250 : 600); return; }
    }
    if (S.doc && S.doc.host === ME && g.phase === 'play' && g.turn > 0 && playerOf(g.turn).bot) {
      S.botT = setTimeout(() => { if (st() !== g || isPaused()) return; if (R && R.busy()) return onlineDuties(); commit(g.turn, JJ.botAction(JJ.strip(g), g.turn), true); }, fastBots() ? 250 : 550);
    }
  }

  // ---------- HUD, riders, dock ----------
  function renderHUD() {
    const g = st(), rounds = g.opts.rounds, slot = Math.min(g.slot, rounds);
    const nextRev = g.opts.reveal.find(r => r >= g.slot);
    $('#roundBox').innerHTML = `Round ${slot}<small>of ${rounds}${nextRev ? ` · seen in ${nextRev}` : ''}</small>`;
    const box = $('#tlog'); box.innerHTML = '';
    for (let s = 1; s <= rounds; s++) {
      const e = g.log[s - 1], c = el('div', 'lc' + (g.opts.reveal.includes(s) ? ' rev' : '') + (s === g.slot && g.phase === 'play' ? ' now' : ''));
      c.dataset.slot = s; c.title = e ? `Round ${s}: ${JJ.describeEntry(e)}` : `Round ${s}${g.opts.reveal.includes(s) ? ' (he shows himself)' : ''}`;
      c.innerHTML = `<b>${s}</b>` + (e ? `<i style="background:${MODE_COL[e.tk]};${e.tk === 'b' ? 'color:#fff' : ''}"></i>` + (e.dir != null ? `<span class="dir">${DIR_ARROW[e.dir]}</span>` : '') + (e.shown || e.rob ? '<span class="seen"></span>' : '') : '');
      box.appendChild(c);
    }
    const cur = box.querySelector('.now'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  const tkHTML = T => ['h', 's', 't'].map(k => `<span class="tk"><i style="background:${MODE_COL[k]}"></i>${T[k]}</span>`).join('');
  function renderRiders() {
    const g = st(), box = $('#riders'); box.innerHTML = ''; const side = viewSide();
    const mine = localPieces();
    g.pieces.forEach((p, i) => {
      if (i === 0 && side !== 'j' && g.phase !== 'over') { // the posse sees what is public about him
        const b = el('button', 'rc' + (g.turn === 0 ? ' turn' : ''), `<span class="sw" style="background:#1d1d22">J</span><span class="nm">Jesse${g.recog ? ' <small style="color:#a8382c">Recognized in round ' + g.recog + '</small>' : '<small>not yet seen</small>'}<small>loot ${g.loot}/${g.opts.lootGoal} · back ${p.tickets.b} · fresh ${p.tickets.f}</small></span>`);
        b.onclick = () => { const ls = g.sightings[g.sightings.length - 1]; if (ls) R.flyTo(ls.stop, 2.4); else toast('Nobody has seen him yet.'); };
        box.appendChild(b); return;
      }
      const moved = i > 0 && p.moved === g.slot && g.turn !== i, isTurn = g.turn === i && g.phase === 'play';
      const col = i === 0 ? '#1d1d22' : p.color, who = playerOf(i);
      const sub = i === 0 ? `loot ${g.loot}/${g.opts.lootGoal} · back ${p.tickets.b} · fresh ${p.tickets.f}` : tkHTML(p.tickets);
      const b = el('button', 'rc' + (isTurn ? ' turn' : '') + (moved ? ' done' : ''), `<span class="sw" style="background:${col}">${moved ? '✓' : (i === 0 ? 'J' : i)}</span><span class="nm">${esc(i === 0 ? 'Jesse James' : p.short)}${mine.includes(i) && who && who.name ? ` <small>${esc(who.bot ? 'bot' : who.name)}${isTurn ? ' · your move' : ''}</small>` : `<small>${who && who.bot ? 'bot' : esc(who ? who.name : '')}</small>`}<small>${sub}</small></span>`);
      b.onclick = () => { S.sel = i; const pos = i === 0 ? (full() && full().secret ? full().secret.pos : null) : p.pos; if (pos) R.flyTo(pos, 2.4); refresh(); };
      box.appendChild(b);
    });
  }
  function renderDock() {
    const g = st(), hint = $('#hint'), panel = $('#panel'); panel.innerHTML = '';
    const side = viewSide();
    if (g.phase === 'over') { hint.innerHTML = esc(g.reason); return; }
    if (side === 'j' && full()) { panel.appendChild(jesseStatus()); }
    if (!canAct()) { hint.innerHTML = esc(defaultCap()) + (side === 'l' && g.recog ? `<small>He was recognized in round ${g.recog}: until he gets new clothes he can't take the train or stagecoach, and until he steals a horse every horse ride shows a direction. The posse isn't told when he does.</small>` : ''); return; }
    if (g.turn === 0) {
      const o = jesseOptions(), plan = o.plan, T = g.pieces[0].tickets;
      hint.innerHTML = plan.fresh && plan.legs.length ? `Fresh horses: pick your second ride from ${plan.legs[0].to}.` : `Your move. Tap a lit stop.<small>${g.opts.reveal.includes(g.slot + plan.legs.length) ? '<b>This round you show yourself.</b> ' : ''}Lit stops show the colour of the travel.</small>`;
      const row = el('div', 'opts');
      const tg = (label, on, dis, fn) => { const b = el('button', 'opt', label); b.setAttribute('aria-pressed', on); b.disabled = dis; b.onclick = fn; row.appendChild(b); };
      tg(`<span class="sw" style="background:#22252b"></span>Back trail (${T.b})`, plan.back, T.b <= 0 && !plan.back, () => { plan.back = !plan.back; S.choice = null; refresh(); });
      tg(`Fresh horses (${T.f})`, plan.fresh, (T.f <= 0 || g.slot + 1 > g.opts.rounds || plan.legs.length > 0) && !plan.fresh, () => { if (plan.legs.length) { plan.legs = []; } plan.fresh = !plan.fresh; S.choice = null; refresh(); });
      if (plan.legs.length) tg('Undo first ride', false, false, () => { plan.legs = []; S.choice = null; refresh(); });
      panel.appendChild(row);
      if (S.choice) {
        const c = el('div', 'opts'), bank = STOP[S.choice.to].bank && !g.banks[S.choice.to] && !plan.legs.some(l => l.to === S.choice.to);
        c.appendChild(el('div', '', `<b>To ${S.choice.to}, ${esc(STOP[S.choice.to].name)}:</b>`)).style.flexBasis = '100%';
        for (const L of S.choice.modes) {
          const word = (L.tk === 'b' ? 'Back trail: ' : '') + MODE_WORD[L.mode] + (L.mode === 'h' && L.via ? ' (2 trails)' : '');
          const b = el('button', 'opt', `<span class="sw" style="background:${MODE_COL[L.tk === 'b' ? 'b' : L.mode]}"></span>${esc(word)}`); b.onclick = () => pickJesse(L, false); c.appendChild(b);
          if (bank) { const b2 = el('button', 'opt', `💰 ${esc(word)} and rob the bank (+${STOP[S.choice.to].bank})`); b2.style.background = '#f6e3b0'; b2.onclick = () => pickJesse(L, true); c.appendChild(b2); }
        }
        if (bank) c.appendChild(el('div', 'note', 'Robbing a bank adds to your loot, but the telegraph tells the posse where it happened, you are recognized again, every lawman gets a free ticket of each kind, and your next two rides show their direction (except a back trail).')).style.flexBasis = '100%';
        panel.appendChild(c);
      }
      return;
    }
    const p = g.pieces[g.turn];
    hint.innerHTML = `Your move: ${esc(p.name)}.<small>Tap a lit stop. On foot is free; horse, stagecoach and train use a ticket (spent tickets go to Jesse).</small>`;
    if (S.choice) {
      const c = el('div', 'opts'); c.appendChild(el('div', '', `<b>To ${S.choice.to}, ${esc(STOP[S.choice.to].name)}:</b>`)).style.flexBasis = '100%';
      for (const L of S.choice.modes) { const b = el('button', 'opt', `<span class="sw" style="background:${MODE_COL[L.tk]}"></span>${MODE_WORD[L.tk]}${L.tk === 'w' ? ' (free)' : ` (${p.tickets[L.tk]} left)`}`); b.onclick = () => { S.choice = null; commit(g.turn, { t: 'ride', to: L.to, tk: L.tk, via: L.via }); }; c.appendChild(b); }
      panel.appendChild(c);
    }
  }
  function jesseStatus() {
    const F = full(), sec = F.secret, g = st(), T = g.pieces[0].tickets, box = el('div', 'status');
    box.innerHTML = `<span class="chip">💰 ${g.loot}/${g.opts.lootGoal} bags</span>` +
      `<span class="chip ${sec.needClothes ? 'bad' : 'good'}" title="${sec.needClothes ? 'Wanted posters: no train or stagecoach until you get new clothes at a general store' : 'Nobody knows your clothes'}">🧥 <span class="${sec.needClothes ? 'x' : ''}">clothes</span>${sec.needClothes ? ': find a store' : ''}</span>` +
      `<span class="chip ${sec.needHorse ? 'bad' : 'good'}" title="${sec.needHorse ? 'The posse knows your horse: each horse ride shows a direction until you steal one at stables' : 'Nobody knows your horse'}">🐎 <span class="${sec.needHorse ? 'x' : ''}">horse</span>${sec.needHorse ? ': find stables' : ''}</span>` +
      `<span class="chip">${tkHTML(T)}</span>` + (g.loot >= g.opts.lootGoal ? '<span class="chip good">Ride to a hideout to escape!</span>' : '');
    return box;
  }
  function renderNews() {
    const g = st(), box = $('#news'); const lines = [];
    for (const s of g.sightings) lines.push(s.why === 'rob' ? `Round ${s.slot}: the bank at ${esc(STOP[s.stop].name)} was robbed.` : `Round ${s.slot}: Jesse seen at ${esc(STOP[s.stop].name)} (${s.stop}).`);
    if (g.phase === 'over') lines.push(esc(g.reason));
    box.innerHTML = lines.length ? lines.reverse().map(l => `<div>${l}</div>`).join('') : '<div>No news yet. The first show-yourself round is round ' + g.opts.reveal[0] + '.</div>';
  }

  // ---------- the curtain (one device, Jesse and the posse both people) ----------
  function curtain() {
    if (document.querySelector('.overlay.curtain')) return;
    const w = wantSide(), jp = jessePlayer();
    const who = w === 'j' ? (jp.name || 'Jesse') : st().players.filter(p => p.side === 'l' && !p.bot).map(p => p.name).join(', ');
    const o = overlay(`<div class="sheet"><h2>${w === 'j' ? 'Jesse\'s turn' : 'The posse\'s turn'}</h2><p>Pass the device to <b>${esc(who)}</b>.${w === 'j' ? ' Posse, look away!' : ''}</p><div class="ends" style="justify-content:center"><button class="btn go" id="cOK">${w === 'j' ? 'I\'m Jesse: show me' : 'We\'re the posse: show us'}</button></div></div>`, true);
    o.classList.add('curtain');
    o.querySelector('#cOK').onclick = () => { S.curtainOK = w; closeOverlay(o); Snd.turn(); refresh(); R.home(); scheduleBot(); };
  }

  // ---------- wanted poster ----------
  function poster(e) {
    const p = el('div', 'poster', `<h4>WANTED</h4><div class="face"><svg viewBox="0 0 90 96" width="90" height="96"><rect width="90" height="96" fill="#7a5a3e"/><path d="M18 40 h54 v6 h-54z M30 18 h30 v24 h-30z" fill="#1d1418"/><circle cx="45" cy="56" r="17" fill="#d8b08a"/><path d="M28 62 q17 18 34 0 v14 h-34z" fill="#8a1f1f"/><path d="M14 96 q31 -26 62 0z" fill="#1d1418"/></svg></div><p>JESSE JAMES</p><small>Seen at ${esc(STOP[e.shown].name)} (stop ${e.shown}), round ${e.slot}</small>`);
    document.body.appendChild(p); requestAnimationFrame(() => p.classList.add('on'));
    setTimeout(() => { p.classList.remove('on'); setTimeout(() => p.remove(), 500); }, 1900 * (window.JJ_TEST_SPEED || 1));
  }

  // ---------- pause, save, menu ----------
  const Saves_ = Saves;
  Saves.whoMoves = d => { const g = d.game; if (!g || g.phase === 'over') return []; const pi = g.phase === 'hide' || g.phase === 'judge' ? 0 : g.turn; const p = g.players.find(q => q.pieces.includes(pi)); return p && !p.bot && p.cid ? [p.cid] : []; };
  const cont = Saves.mountContinue(document.querySelector('#title .case'), { local: s => resumeLocal(s.payload), room: code => { document.querySelector('.tabs [data-mode=online]').click(); joinRoom(code); } });
  if (Saves.wantsResume() && Saves.loadLocal()) setTimeout(() => resumeLocal(Saves.loadLocal().payload), 0);
  function pause() {
    const g = st(); if (!g || g.phase === 'over') return;
    if (S.mode === 'online') { S.room.edit(d => { if (d.status !== 'play' || d.paused || !d.game || d.game.phase === 'over') return false; d.paused = { by: myName(), cid: ME, at: Date.now() }; }); return; }
    S.paused = true; clearTimeout(S.botT); R.freeze(true); saveLocal(); Saves.flush();
    Saves.pauseSheet({ title: 'Paused', text: 'Your chase is saved on this device. Leave now and pick it up later from Continue on the start screen.', resume: () => { S.paused = false; R.freeze(false); scheduleBot(); refresh(); }, quit: () => { S.paused = false; R.freeze(false); S.game = null; showTitle(); }, quitLabel: 'Save and quit' });
  }
  function onlinePause(doc) {
    if (!doc.paused || !doc.game || doc.game.phase === 'over') { if (S.pauseShown) { S.pauseShown = false; Saves.closePause(); R && R.freeze(false); if (doc.game && doc.game.phase !== 'over') toast('Back to the chase.'); scheduleBot(); } return; }
    if (S.pauseShown && Saves.isPausedOpen()) return;
    S.pauseShown = true; clearTimeout(S.botT); R && R.freeze(true);
    Saves.pauseSheet({ title: doc.paused.cid === ME ? 'You paused the chase' : 'Paused by ' + doc.paused.by, text: 'Nobody can ride until someone presses Resume. You can leave and come back later: the chase waits in the room, and it shows under Continue on the start screen.',
      resume: () => { S.room && S.room.edit(d => { if (!d.paused) return false; d.paused = null; }); },
      quit: () => { S.pauseShown = false; R && R.freeze(false); const room = S.room; if (room) room.stop(); S.room = null; S.game = null; S.doc = null; S.mode = null; showTitle(); }, quitLabel: 'Leave for now' });
  }
  function menu() {
    const on = S.mode === 'online';
    const o = overlay(`<div class="sheet"><h2>Menu</h2><div class="wide"><button id="mRules">How to play</button><button id="mSound">${Snd.on ? 'Turn sound off' : 'Turn sound on'}</button><button id="mFast" aria-pressed="${fastBots()}">Fast bots: ${fastBots() ? 'on' : 'off'}</button><button id="mPause">Pause</button><button id="mLeave">${on ? 'Leave for now' : 'Save and quit'}</button><button id="mEnd">${on ? 'Leave for good' : 'End this game'}</button></div><div class="ends"><button class="btn ghost" data-close>Back</button></div></div>`);
    o.querySelector('#mRules').onclick = () => { closeOverlay(o); rules(); };
    o.querySelector('#mSound').onclick = () => { Snd.toggle(); sndLabel(); closeOverlay(o); };
    o.querySelector('#mFast').onclick = () => { store.set('jj:fast', !fastBots()); closeOverlay(o); toast(fastBots() ? 'Fast bots on: other riders\' moves play quicker.' : 'Fast bots off: you\'ll see each rider picked, the route, then the ride.'); };
    o.querySelector('#mPause').onclick = () => { closeOverlay(o); pause(); };
    o.querySelector('#mLeave').onclick = () => { closeOverlay(o); if (S.mode === 'local') { saveLocal(); Saves.flush(); toast('Saved. Pick it up from Continue.'); } clearTimeout(S.botT); if (S.room) { S.room.stop(); S.room = null; } S.game = null; S.mode = null; showTitle(); };
    o.querySelector('#mEnd').onclick = () => { closeOverlay(o); confirmSheet(on ? 'Leave this chase for good?' : 'End this chase?', on ? 'It comes off your Continue list. The others can keep playing.' : 'Your saved game is thrown away.', on ? 'Leave' : 'End it', () => { if (S.room) { Saves.forgetRoom(S.room.code); S.room.stop(); S.room = null; } else Saves.clearLocal(); S.game = null; S.mode = null; showTitle(); }); };
  }

  // ---------- the end ----------
  function gameOver() {
    const g = st(); if (!g) return; report(g);
    if (S.mode === 'local') Saves.clearLocal(); else if (S.room) Saves.forgetRoom(S.room.code);
    const v = JJ.verify(g), mineSides = new Set(localPieces().map(i => (i === 0 ? 'j' : 'l')));
    const won = mineSides.has(g.winner === 'jesse' ? 'j' : 'l'), oneSide = mineSides.size === 1;
    const title = oneSide ? (won ? (g.winner === 'jesse' ? 'You got away!' : 'You caught him!') : (g.winner === 'jesse' ? 'He got away' : 'Caught!')) : g.winner === 'jesse' ? 'Jesse got away!' : 'The posse wins!';
    if (oneSide) (won ? Snd.win : Snd.lose)(); else Snd.win();
    const bots = g.players.filter(p => p.bot && JJ.PERSONAS[p.persona]);
    const path = g.reveal ? g.reveal.path.map(p => p.pos).join(' → ') : '';
    const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(g.reason)}</p><p>Loot: <b>${g.loot}</b> bag${g.loot === 1 ? '' : 's'}. ${v.ok ? 'His sealed travel log was opened and checked: every ride was honest. ✓' : 'His sealed travel log did not check out (' + esc(v.why) + ').'}</p><details><summary>His whole trail</summary><p style="font-size:13px">${esc(path)}</p></details>${bots.length ? `<h3>Who you rode with and against</h3><ul>${bots.map(p => `<li><b>${esc(p.side === 'j' ? 'Jesse James' : p.name)}</b> was the <b>${JJ.PERSONAS[p.persona].name}</b>: ${esc(JJ.PERSONAS[p.persona].blurb)}</li>`).join('')}</ul>` : ''}<div class="ends" id="goEnds"></div></div>`);
    const ends = o.querySelector('#goEnds'), add = (t, fn, go) => { const b = el('button', 'btn ' + (go ? 'go' : 'ghost'), esc(t)); b.onclick = fn; ends.appendChild(b); };
    add('Look at the map', () => closeOverlay(o));
    if (S.mode === 'local') { add('Back to the start', () => { closeOverlay(); S.game = null; S.mode = null; showTitle(); }); add('Ride again', () => { closeOverlay(); startLocal(S.setup, true); }, true); }
    else {
      if (S.doc && S.doc.host === ME) add('New chase in this room', () => { closeOverlay(); S.room.edit(d => { d.status = 'lobby'; d.game = null; d.paused = null; }); }, true);
      add('Leave room', () => { closeOverlay(); S.room.stop(); S.room = null; S.game = null; S.mode = null; showTitle(); });
    }
  }
  function report(g) {
    if (S.reported) return; S.reported = true;
    const order = g.players.slice().sort((a, b) => ((b.side === 'j') === (g.winner === 'jesse')) - ((a.side === 'j') === (g.winner === 'jesse')));
    const detail = { type: 'arcade:result', v: 1, game: GAME_ID, matchId: (S.room ? S.room.code : 'local') + '-' + g.seed, mode: S.mode === 'online' ? 'online' : g.players.filter(p => !p.bot).length > 1 ? 'pass' : 'bots', rounds: Math.min(g.slot, g.opts.rounds),
      players: order.map(p => { const won = (p.side === 'j') === (g.winner === 'jesse'); const loc = humanHere(p); return { name: p.name, cid: p.bot ? null : (S.mode === 'online' ? p.cid : (loc ? ME : null)), bot: p.bot, local: loc, place: won ? 1 : 2, won, score: p.side === 'j' ? g.loot : (won ? 1 : 0) }; }) };
    try { if (window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
  }

  // ---------- online rooms ----------
  const qs = new URLSearchParams(location.search).get('room');
  if (qs) { document.querySelector('.tabs [data-mode=online]').click(); $('#joinCode').value = qs.toUpperCase(); }
  $('#createRoom').onclick = async () => {
    Snd.unlock();
    for (let i = 0; i < 5; i++) {
      const code = Net.newCode(), room = Net.Room(adapter, code, onDoc);
      const ok = await room.edit(d => { if (d.rev > 0) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, jesse: ME, seats: [{ cid: ME, name: myName(), bot: false }] }); });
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
    if (doc.status === 'play') { if (doc.game && doc.game.players.some(p => p.cid === ME)) return enterRoom(room); room.stop(); return toast('That chase has already started.'); }
    if (!doc.seats.some(s => s.cid === ME)) {
      const ok = await room.edit(d => { if (d.status !== 'lobby' || d.seats.length >= 6) return false; if (d.seats.some(s => s.cid === ME)) return; d.seats.push({ cid: ME, name: myName(), bot: false }); });
      if (!ok) { room.stop(); return toast('That room is full or already riding.'); }
    }
    enterRoom(room);
  }
  function enterRoom(room) { if (S.room && S.room !== room) S.room.stop(); S.room = room; S.doc = null; S.mode = 'online'; room.start(900); onDoc(room.doc); }
  $('#leaveRoom').onclick = () => leaveRoom();
  async function leaveRoom() {
    const room = S.room; if (!room) return;
    await room.edit(d => { if (d.status !== 'lobby') return false; d.seats = d.seats.filter(s => s.cid !== ME); if (d.jesse === ME) d.jesse = 'bot'; if (d.host === ME) { const h = d.seats.find(s => !s.bot); if (h) d.host = h.cid; else d.status = 'closed'; } });
    room.stop(); S.room = null; S.doc = null; S.mode = null;
    $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden');
  }
  $('#copyLink').onclick = async () => { const url = location.origin + location.pathname + '?room=' + S.room.code; try { await navigator.clipboard.writeText(url); toast('Invite link copied.'); } catch (e) { toast(url); } };
  $('#jesseBot').onclick = () => S.room.edit(d => { if (d.status !== 'lobby' || d.host !== ME) return false; d.jesse = 'bot'; });
  $('#startOnline').onclick = () => S.room.edit(d => {
    if (d.status !== 'lobby' || d.host !== ME) return false;
    const people = d.seats.filter(s => !s.bot), jSeat = people.find(s => s.cid === d.jesse);
    const posse = people.filter(s => s !== jSeat); const k = Math.min(5, Math.max(opt.k, posse.length, 2));
    if (posse.length > 5) return false;
    const players = [jSeat ? { name: jSeat.name, cid: jSeat.cid, side: 'j', bot: false } : { name: 'Jesse James', side: 'j', bot: true }], assign = [];
    posse.forEach(s => { players.push({ name: s.name, cid: s.cid, side: 'l', bot: false }); assign.push(players.length - 1); });
    for (let i = assign.length + 1; i <= k; i++) { players.push({ name: botName(i), side: 'l', bot: true }); assign.push(players.length - 1); }
    d.status = 'play'; d.paused = null; d.game = JJ.newGame({ players, lawmen: k, short: opt.short, lawAssign: assign, secretless: true });
  });
  function renderLobby(doc) {
    $('#onlineStart').classList.add('hidden'); $('#lobby').classList.remove('hidden'); $('#lobbyCode').textContent = doc.code;
    const box = $('#lobbySeats'); box.innerHTML = ''; const host = doc.host === ME;
    doc.seats.forEach(s => {
      const isJ = doc.jesse === s.cid;
      const r = el('div', 'seat', `<span class="dot" style="background:${isJ ? '#1d1d22' : '#d9b35c'}"></span><div class="nm">${esc(s.name)}<small>${isJ ? 'rides as Jesse James' : 'rides with the posse'}${s.cid === doc.host ? ' · host' : ''}${s.cid === ME ? ' · you' : ''}</small></div>${host && !isJ ? '<button class="btn small ghost">Make Jesse</button>' : ''}`);
      const b = r.querySelector('button'); if (b) b.onclick = () => S.room.edit(d => { if (d.host !== ME) return false; d.jesse = s.cid; });
      box.appendChild(r);
    });
    if (doc.jesse === 'bot') box.appendChild(el('div', 'seat', '<span class="dot" style="background:#1d1d22"></span><div class="nm">Jesse James<small>a bot (the host\'s device keeps his secret)</small></div>'));
    const posse = doc.seats.filter(s => s.cid !== doc.jesse).length, k = Math.min(5, Math.max(opt.k, posse, 2));
    ['startOnline', 'jesseBot'].forEach(id => $('#' + id).classList.toggle('hidden', !host));
    $('#lobbyWait').textContent = host ? `${k} lawmen ride (${Math.max(0, k - posse)} of them bots), ${opt.short ? 'short' : 'full'} chase. Change the number and length above.` : 'Waiting for the host to start the chase.';
    $('#startOnline').disabled = posse > 5;
  }
  function onDoc(doc) { try { onDocInner(doc); } catch (e) { console.error(e); } }
  function onDocInner(doc) {
    if (!doc || !S.room || doc.code !== S.room.code) return; S.doc = doc;
    if (doc.status === 'closed') { toast('The room was closed.'); return leaveRoom(); }
    if (doc.status === 'lobby') { if (!$('#game').classList.contains('hidden')) { S.game = null; showTitle(); document.querySelector('.tabs [data-mode=online]').click(); } if (!doc.seats.some(s => s.cid === ME)) { S.room.stop(); S.room = null; $('#lobby').classList.add('hidden'); $('#onlineStart').classList.remove('hidden'); return; } return renderLobby(doc); }
    if (doc.status === 'play' && doc.game) {
      if (!doc.game.players.some(p => p.cid === ME)) { toast('That chase has already started.'); S.room.stop(); S.room = null; return; }
      if ($('#game').classList.contains('hidden')) showGame();
      const fresh = !S.game || S.game.gid !== doc.game.gid;
      if (fresh) { S.overShown = false; S.reported = false; S.plan = null; S.choice = null; S.mySeqs = new Set(); }
      if (fresh || doc.game.fx.seq !== S.game.fx.seq || doc.game.phase !== S.game.phase) { S.game = doc.game; onState(fresh); }
      if (doc.game.phase !== 'over') Saves.rememberRoom(doc.code, { label: 'Online chase', detail: `round ${Math.min(doc.game.slot, doc.game.opts.rounds)} of ${doc.game.opts.rounds}` }); else Saves.forgetRoom(doc.code);
      onlinePause(doc);
    }
  }

  // ---------- rules ----------
  function rules() {
    overlay(`<div class="sheet"><h2>How to play</h2>
      <p><b>Jesse James</b> hides somewhere on the border country of the 1870s. The <b>posse</b> (2 to 5 lawmen) rides out to catch him. The posse can see each other; nobody sees Jesse, except on certain rounds.</p>
      <h3>Each round</h3><ul><li>Jesse rides first, in secret. The posse sees only <b>how</b> he travelled (his travel log at the top), never where.</li><li>Then each lawman rides once.</li><li>In the rounds marked gold on the log, Jesse must <b>show himself</b>: a wanted poster goes up where he is.</li></ul>
      <h3>Four ways to travel</h3><div class="legend"><span><i style="background:${MODE_COL.w}"></i>On foot: free, one trail</span><span><i style="background:${MODE_COL.h}"></i>Horse: a ticket, up to two trails</span><span><i style="background:${MODE_COL.s}"></i>Stagecoach: a ticket, stage road between stage stations</span><span><i style="background:${MODE_COL.t}"></i>Train: a ticket, long rides between stations</span></div>
      <p>A stop's ring shows what leaves from it: red for a train station, green for a stage station. Lawmen have a few tickets of each kind; the tickets they spend go to Jesse. Two lawmen can't share a stop.</p>
      <h3>Jesse's tricks</h3><ul><li><b>Back trail</b>: hides which kind of travel he used. It's also the only way onto the <b>riverboat</b> on the Missouri.</li><li><b>Fresh horses</b>: two rides in one turn (they fill two rounds of his log).</li><li><b>Banks</b> ($): end a ride in a bank town and rob it for 1 or 2 bags of loot. The telegraph tells the posse which bank, and the bank posts a <b>reward</b>: every lawman gets a free horse, stagecoach and train ticket, and Jesse's <b>next two rides show their direction</b> (any ride but a back trail). A bank can be robbed once.</li><li><b>Hideouts</b> (dark huts): with ${JJ.defaults(4, false).lootGoal} bags of loot, ride into a hideout and he escapes at once.</li></ul>
      <h3>Recognized!</h3><p>Every time he's seen (showing himself or robbing a bank) Jesse is <b>recognized</b> and must shake it off with two errands, done by ending a ride at the right stop:</p><ul><li><b>New clothes</b> at a general store (purple 🧥): until then, wanted posters at the stations mean <b>no train or stagecoach</b>.</li><li><b>A stolen horse</b> at stables (brown 🐎): until then, the posse knows his horse, so every horse ride shows a rough <b>direction</b> in the log (like "rode north-west").</li></ul><p>The posse isn't told when he does his errands.</p>
      <h3>Winning</h3><ul><li><b>The posse</b> wins by riding onto Jesse's stop, or by boxing him in so he can't move.</li><li><b>Jesse</b> wins by staying free to the end of the last round, or by escaping to a hideout with enough loot.</li></ul>
      <h3>Fair play</h3><p>Jesse's stop never goes to the posse's screens. Online it stays on his own device; each ride is sealed with a code, and at the end every screen opens the seals and checks his whole trail.</p>
      <h3>The board</h3><p>Drag to turn and tilt, pinch or scroll to zoom, two fingers or right-drag to slide. 🎯 brings the whole map back. Tap a rider in the strip to fly to it. Other riders' moves play step by step: who rides, the route, then the ride. Tap the map or <b>Skip</b> to hurry it; <b>Fast bots</b> is in the menu.</p>
      <div class="ends"><button class="btn go" data-close>Got it</button></div></div>`);
  }

  // ---------- small things ----------
  function overlay(html, required) { const o = el('div', 'overlay', html); o.addEventListener('click', e => { if (e.target.closest('[data-close]') || (!required && e.target === o)) closeOverlay(o); }); $('#overlayRoot').appendChild(o); return o; }
  function closeOverlay(o) { if (o) o.remove(); else $('#overlayRoot').innerHTML = ''; }
  function confirmSheet(title, text, yes, fn) { const o = overlay(`<div class="sheet"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="ends"><button class="btn ghost" data-close>Not now</button><button class="btn go" id="yes">${esc(yes)}</button></div></div>`); o.querySelector('#yes').onclick = () => { closeOverlay(o); fn(); }; }
  function toast(t) { const box = $('#game').classList.contains('hidden') ? null : $('#toasts'); const n = el('div', 'toast', esc(t)); if (box) { box.appendChild(n); while (box.children.length > 3) box.firstChild.remove(); } else { Object.assign(n.style, { position: 'fixed', left: '16px', bottom: '20px', zIndex: 50 }); document.body.appendChild(n); } setTimeout(() => { n.style.transition = 'opacity .4s'; n.style.opacity = 0; setTimeout(() => n.remove(), 400); }, 3200); }
  void Saves_;
})();
