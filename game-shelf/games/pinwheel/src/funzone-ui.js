/* ---------------------------------------------------------------------------
 * funzone-ui.js: the Fun zone on screen (Dec 9 2026). Uses game.js's hooks (window.__pinwheel), Sim and FunZone.
 *   - a small card over the floor when you tap a laser room, mini golf, pool table, drive bays or the rink
 *   - the course designers (laser tag, mini golf): full screen, tap or drag to paint, a live score in plain words
 *   - Watch (a laser match on your course), Play a rack (8-ball), Play a round (putting), Hit a drive (swing meter)
 * Screens open as a full-screen modal, so the game pauses behind them, as with Beat the Owner.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const doc = root.document, P = () => root.__pinwheel, S = () => (P() && P().sim) || null, Sim = root.Sim, FZ = root.FunZone;
  const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const $ = (id) => doc.getElementById(id), sfx = (n) => { try { P().sfx(n); } catch (e) { /* no sound */ } }, say = (t) => { try { P().say(t); } catch (e) { /* */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DPR = () => Math.min(2, root.devicePixelRatio || 1);
  const reduce = () => !!(P() && P().settings && P().settings.reduceMotion);
  let cur = null;

  // ------------------------------------------------------------------ styles (injected once)
  let cssDone = false;
  function css() {
    if (cssDone || !doc.createElement) return; cssDone = true; const st = doc.createElement('style'); st.id = 'fz-css';
    st.textContent = `
#modal.fzfull{padding:0!important;align-items:stretch;justify-content:stretch}
#modalcard.fzfull button{display:inline-flex;align-items:center;justify-content:center;width:auto;margin:0;padding:4px 10px;font-size:14px;gap:4px}
#modalcard.fzfull .fz-pal button{justify-content:flex-start;width:100%}
#modalcard.fzfull h2{margin:0;font-size:18px;text-shadow:none;letter-spacing:0}
#modalcard.fzfull h3{margin:8px 0 4px;font-size:14px;color:var(--accent);text-transform:none;letter-spacing:0;border:0;padding:0}
#modalcard.fzfull .fz-over button{font-size:17px;padding:10px 18px;min-width:220px}
#modalcard.fzfull canvas:focus,#modalcard.fzfull canvas:focus-visible{outline:none;box-shadow:none}
#modalcard.fzfull{width:100vw;max-width:100vw;height:100vh;height:100dvh;max-height:none;border-radius:0;padding:0;border:0;display:flex;flex-direction:column;text-align:left;overflow:hidden;box-shadow:none}
.fz{display:flex;flex-direction:column;height:100%;width:100%;background:#14102a;color:#fff3de;font-size:14px}
.fz-top{display:flex;align-items:center;gap:8px;padding:5px 8px;background:#221a40;border-bottom:2px solid var(--accent);flex:none}
.fz-top h2{margin:0;font-size:18px;flex:1;color:var(--accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fz-top .fz-cash{font-weight:800;color:#b9ffd2;white-space:nowrap}
.fz button{min-height:44px;min-width:44px}
.fz-x{font-size:20px;padding:0 12px}
.fz-body{flex:1;display:flex;min-height:0}
.fz-pal{display:flex;flex-direction:column;gap:4px;padding:6px;overflow-y:auto;width:124px;background:#1b1534;flex:none}
.fz-pal button{display:flex;align-items:center;flex:none;gap:6px;font-size:13px;padding:3px 7px;text-align:left;line-height:1.1}
.fz-pal button .c{margin-left:auto;color:#b9ffd2;font-size:11px}
.fz-pal button.on{background:var(--accent);color:#231a00;border-color:var(--accent);font-weight:800}
.fz-pal button.on .c{color:#3a2a00}
.fz-stage{flex:1;position:relative;min-width:0;min-height:0}
.fz-stage canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;outline:none}
.fz-side{width:250px;padding:8px 10px;overflow-y:auto;background:#1b1534;font-size:13px;flex:none}
.fz-side h3{margin:4px 0;font-size:14px;color:var(--accent)}
.fz-score{display:flex;align-items:baseline;gap:8px}.fz-score b{font-size:30px}.fz-grade{font-weight:800;font-size:16px}
.fz-bar{height:10px;border-radius:5px;background:#3a2f66;overflow:hidden;margin:3px 0 6px}.fz-bar i{display:block;height:100%}
.fz-words{font-weight:700;line-height:1.35}
.fz-row{display:flex;justify-content:space-between;gap:6px;margin:2px 0}
.fz-bot{display:flex;gap:6px;padding:5px 8px;flex-wrap:wrap;background:#221a40;border-top:2px solid #3a2f66;flex:none;align-items:center}
.fz-bot .go,.fz .go{background:var(--accent2);font-weight:800;border-color:#ffd0b8}
.fz-bot .go{margin-left:auto}
.fz-msg{flex:1;min-width:120px;font-weight:700;color:#ffe9b8}
.fz-tabs{display:flex;gap:4px;flex-wrap:wrap}
.fz-tabs button.on{background:var(--accent);color:#231a00;font-weight:800}
.fz-over{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#14102acc;padding:14px;text-align:center}
.fz-over button{font-size:18px;padding:10px 18px;min-width:220px}
.fz-power{display:flex;align-items:center;gap:8px;flex:1;min-width:200px}
.fz-power input{flex:1;height:44px;accent-color:#ffb703}
#fzcard{position:absolute;left:0;right:0;margin:0 auto;width:fit-content;bottom:10px;z-index:12;background:#14102af2;border:2px solid var(--accent);border-radius:12px;padding:6px 10px;max-width:min(560px,calc(100% - 16px));box-shadow:0 4px 14px #0008;font-size:13px}
#fzcard.hidden{display:none}
#fzcard .t{font-weight:800;color:var(--accent);display:flex;gap:8px;align-items:center}
#fzcard .t span{flex:1}#fzcard .w{margin:2px 0 4px;color:#ffe9b8}
#fzcard .b{display:flex;gap:6px;flex-wrap:wrap}#fzcard button{min-height:44px;font-weight:700;width:auto;margin:0;padding:4px 10px}
@media (max-width:760px),(max-height:520px),(orientation:portrait) and (max-width:1100px){#fzcard{bottom:64px}}
@media (max-width:700px){#fzcard{font-size:12px;padding:5px 8px}#fzcard button{font-size:13px;padding:3px 8px}}
#fzcard .x{min-width:44px}
.fz-ins h4{margin:8px 0 2px}.fz-ins .btns button{min-height:40px}
@media (orientation:portrait),(max-width:700px){
 .fz-body{flex-direction:column}
 .fz-pal{flex-direction:row;width:auto;overflow-x:auto;overflow-y:hidden;order:2;padding:4px}
 .fz-pal button{flex:none} #modalcard.fzfull .fz-pal button{width:auto}
 .fz-side{width:auto;order:3;max-height:24vh;padding:4px 8px}
 .fz-stage{order:1}
 .fz-top h2{font-size:16px}
 .fz-side details:not([open]) > :not(summary){display:none}
}
@media (max-height:450px) and (orientation:landscape){
 .fz-top{padding:1px 8px}.fz-top h2{font-size:15px}
 .fz-side{width:205px;font-size:12px;padding:4px 8px}
 .fz-pal{width:112px;padding:3px}.fz-pal button{min-height:38px;font-size:12px}
 .fz-bot{padding:2px 6px}.fz-score b{font-size:22px}
 .fz button{min-height:40px}
}`;
    doc.head.appendChild(st);
  }

  // ------------------------------------------------------------------ what each thing offers (card, inspector, radial)
  const FZT = { laser: 1, minigolf: 1, pool: 1, drive: 1, rink: 1, theater: 1 };
  const isFz = (o) => !!(o && FZT[o.type]);
  function actions(s, o) {
    if (o.type === 'theater') { const I = Sim.cinemaInfo(s, o.id), up = Sim.upgradeInfo(s, o), L = [{ k: 'showtimes', label: '\u{1F3AC} Showtimes', main: 1 }, { k: 'restock', label: '\u{1F37F} Restock (' + I.snk + '/' + I.cap + ')', dis: I.snk >= I.cap, title: 'Buy ' + Sim.CINEMA.lot + ' servings of popcorn' }];
      if (up && up.next) L.push({ k: 'upgrade', label: '\u2B06 ' + up.next + ' ' + money(up.cost), dis: s.cash < up.cost }); return L; }
    const L = [], I = Sim.fzInfo(s, o.id); if (!I) return L;
    const up = I.up; const upB = up && up.next ? { k: 'upgrade', label: '⬆ ' + up.next + ' ' + money(up.cost), dis: s.cash < up.cost, title: 'Upgrade: ' + up.next } : null;
    if (o.type === 'laser') { L.push({ k: 'design', label: '\u{1F3AF} Design course', main: 1 }, { k: 'watch', label: '\u{1F440} Watch' + (o.users.length ? ' (' + o.users.length + ' playing)' : '') }); }
    if (o.type === 'minigolf') L.push({ k: 'design', label: '⛳ Design course', main: 1 }, { k: 'putt', label: '\u{1F3CC} Play a round' });
    if (o.type === 'pool') L.push({ k: 'pool', label: '\u{1F3B1} Play a rack', main: 1 });
    if (o.type === 'drive') L.push({ k: 'drive', label: '\u{1F3CC} Hit a drive', main: 1 });
    if (o.type === 'rink') {
      L.push({ k: 'couples', label: '\u{1F491} Couples Skate', dis: !I.couples.ok, title: I.couples.reason || 'Everyone pairs up: more fun, a little buzz' });
      L.push({ k: 'limbo', label: '\u{1F938} Limbo', dis: !I.limbo.ok, title: I.limbo.reason || 'How low can they go? More fun, a few more falls' });
      if (I.dj) for (const m of Object.keys(Sim.RINK.music)) L.push({ k: 'music', v: m, label: (I.dj.music === m ? '\u{1F3B5} ' : '') + Sim.RINK.music[m].name, on: I.dj.music === m });
    }
    if (upB) L.push(upB);
    return L;
  }
  function summary(s, o) { // one line under the title
    if (o.type === 'theater') { const I = Sim.cinemaInfo(s, o.id), nx = I.shows.find(x => x.state !== 'over'); return (nx ? 'Next: ' + nx.time + ' "' + nx.title + '" (' + nx.sold + '/' + nx.cap + ')' : 'No more shows today') + ' · popcorn ' + I.snk + '/' + I.cap + ' · ' + I.today.sold + ' tickets today'; }
    const I = Sim.fzInfo(s, o.id); if (!I) return '';
    if (I.score) return (o.type === 'laser' ? 'Course ' : 'Course (' + I.holes + ' holes, par ' + I.score.par + ') ') + I.score.q + '/100 ' + I.score.grade + ': ' + I.score.words.join(' · ') + (I.custom ? '' : ' (starter course)');
    if (o.type === 'pool') return I.up.name + ' · ' + (I.prized ? 'today\'s tip is won' : 'Win: $' + Sim.POOLT.tip + ' tip') + ' · Lose: they bowl a free game';
    if (o.type === 'drive') return I.board.length ? 'Longest today: ' + I.board[0].name + ', ' + I.board[0].yards + ' yd' : 'No drives yet today. ' + I.up.name + '.';
    if (o.type === 'rink') return 'Floor ' + I.floor + '%' + (I.dj ? ' · DJ: ' + Sim.RINK.music[I.dj.music].name : ' · no DJ Booth nearby') + (I.skates ? ' · rental skates' : '') + ' · ' + (I.guards ? (I.guard ? 'Rink Guard on' : 'Rink Guard off shift') : 'no Rink Guard') + (I.falls ? ' · ' + I.falls + ' falls today' : '') + (I.ev ? ' · ' + (I.ev === 'couples' ? 'COUPLES SKATE' : 'LIMBO') + ' now!' : '');
    return '';
  }
  function act(a) {
    const s = S(); if (!s) return; const id = a.id, o = s.objects.find(q => q.id === id); if (!o) return;
    const k = a.fz || a.k;
    if (k === 'design') return o.type === 'laser' || o.type === 'minigolf' ? designer(id) : null;
    if (k === 'watch') return watch(id);
    if (k === 'pool') return pool(id);
    if (k === 'putt') return putt(id);
    if (k === 'drive') return drive(id);
    if (k === 'showtimes') return showtimes(id);
    if (k === 'restock') { const r = Sim.theaterRestock(s, id); sfx(r.ok ? 'cash' : 'bad'); say(r.ok ? 'Popcorn restocked: ' + r.n + ' servings (' + money(r.cost) + ').' : r.reason); return refreshCard(true); }
    if (k === 'upgrade') { const r = Sim.upgrade(s, id); sfx(r.ok ? 'build' : 'bad'); say(r.ok ? 'Upgraded: ' + Sim.upgradeInfo(s, o).name + '.' : r.reason); return refreshCard(true); }
    if (k === 'couples' || k === 'limbo') { const r = Sim.rinkEvent(s, id, k); sfx(r.ok ? 'star' : 'bad'); if (!r.ok) say(r.reason); return refreshCard(true); }
    if (k === 'music') { const I = Sim.fzInfo(s, id); if (I && I.dj) { Sim.setMusic(s, I.dj.id, a.v); sfx('ui'); say('The DJ plays ' + Sim.RINK.music[a.v].name + '.'); } return refreshCard(true); }
  }
  const btnHTML = (b, i) => `<button data-fzb="${i}" ${b.dis ? 'disabled' : ''} ${b.title ? `title="${b.title.replace(/"/g, '&quot;')}"` : ''} class="${b.main ? 'go' : ''}${b.on ? ' on' : ''}" aria-pressed="${b.on ? 'true' : 'false'}">${b.label}</button>`;
  function inspectorHTML(s, o) { if (!isFz(o)) return ''; const L = actions(s, o); return `<div class="fz-ins"><h4>${o.type === 'laser' || o.type === 'minigolf' ? 'Course' : o.type === 'rink' ? 'The rink' : o.type === 'theater' ? 'The theater' : 'Play it yourself'}</h4><p class="muted" style="margin:0 0 4px">${summary(s, o)}</p><div class="btns">${L.map(btnHTML).join('')}</div></div>`; }
  function wire(el, s, o) { if (!isFz(o) || !el.querySelectorAll) return; const L = actions(s, o); el.querySelectorAll('.fz-ins [data-fzb]').forEach(b => { b.onclick = () => { const it = L[+b.dataset.fzb]; if (it && !it.dis) { sfx('ui'); act({ k: it.k, v: it.v, id: o.id }); } }; }); }
  function radialItems(s, o) { if (!isFz(o)) return []; return actions(s, o).filter(b => b.main || b.k === 'watch' || b.k === 'putt' || b.k === 'couples' || b.k === 'restock').map(b => ({ label: b.label, ok: !b.dis, go: () => act({ k: b.k, v: b.v, id: o.id }) })); }

  // ------------------------------------------------------------------ the card over the floor (every screen size)
  let cardEl = null, cardId = 0, cardSig = '';
  function tapped(s, o) { if (!isFz(o)) { hideCard(); return; } cardId = o.id; cardSig = ''; refreshCard(true); }
  function hideCard() { cardId = 0; if (cardEl) cardEl.classList.add('hidden'); }
  function refreshCard(force) {
    const s = S(), p = P(); if (!cardEl || !cardId) return; const o = s && s.objects.find(q => q.id === cardId);
    const sel = p && p.sel; if (!o || !sel || sel.kind !== 'obj' || sel.id !== cardId || p.modalOpen || p.mode !== 'play') { cardEl.classList.add('hidden'); if (!o || !sel || sel.id !== cardId) cardId = 0; return; }
    const L = actions(s, o), sig = JSON.stringify(L) + summary(s, o); if (!force && sig === cardSig && !cardEl.classList.contains('hidden')) return; cardSig = sig;
    cardEl.innerHTML = `<div class="t"><span>${Sim.objLabel(s, o)}</span><button class="x" data-fzx aria-label="Close">✕</button></div><div class="w">${summary(s, o)}</div><div class="b">${L.map(btnHTML).join('')}</div>`;
    cardEl.classList.remove('hidden');
    cardEl.querySelectorAll('[data-fzb]').forEach(b => { b.onclick = (e) => { e.stopPropagation(); const it = L[+b.dataset.fzb]; if (it && !it.dis) { sfx('ui'); act({ k: it.k, v: it.v, id: o.id }); } }; });
    const x = cardEl.querySelector('[data-fzx]'); if (x) x.onclick = (e) => { e.stopPropagation(); sfx('ui'); hideCard(); };
  }
  function ensureCard() { if (cardEl || !doc.createElement) return; css(); cardEl = doc.createElement('div'); cardEl.id = 'fzcard'; cardEl.className = 'hidden'; const st = $('stage'); if (st) st.appendChild(cardEl); ['mousedown', 'touchstart', 'pointerdown'].forEach(ev => cardEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true })); }

  // ------------------------------------------------------------------ full-screen screens
  function openScreen(title, inner, scr, after) {
    css(); const p = P(); if (!p || !p.openModal) return;
    const html = `<div class="fz" data-fzs="${scr.kind}"><div class="fz-top"><h2>${title}</h2><span class="fz-cash" data-cash></span><button class="fz-x" data-close aria-label="Close">✕</button></div>${inner}</div>`;
    p.openModal(html, (c) => {
      c.classList.add('fzfull'); const m = $('modal'); if (m) m.classList.add('fzfull');
      scr.el = c.querySelector('.fz'); scr.cv = c.querySelector('canvas'); cur = scr; hideCard();
      c.querySelector('[data-close]').onclick = () => { sfx('ui'); closeScreen(); };
      if (scr.cv) { scr.cv.tabIndex = 0; const pd = (e) => { if (scr.down) scr.down(e, pos(scr, e)); e.preventDefault(); }, pm = (e) => { if (scr.move) scr.move(e, pos(scr, e)); }, pu = (e) => { if (scr.up) scr.up(e, pos(scr, e)); };
        scr.cv.addEventListener('pointerdown', (e) => { try { scr.cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } pd(e); }); scr.cv.addEventListener('pointermove', pm); scr.cv.addEventListener('pointerup', pu); scr.cv.addEventListener('pointercancel', pu); }
      if (after) after(c); setTimeout(() => { if (scr.cv && scr.cv.focus) scr.cv.focus(); }, 0); cash();
    });
  }
  function closeScreen() { if (!cur) return; cur = null; const m = $('modal'); if (m) m.classList.remove('fzfull'); const p = P(); if (p) p.closeModal(); }
  function cash() { if (!cur || !cur.el) return; const e = cur.el.querySelector('[data-cash]'), s = S(); if (e && s) e.textContent = money(s.cash) + (cur.costText ? ' · ' + cur.costText : ''); }
  function pos(scr, e) { const r = scr.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function fit(cv) { const r = cv.getBoundingClientRect(), d = DPR(), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w: r.width, h: r.height }; }
  const scoreCol = (q) => q >= 80 ? '#62dba3' : q >= 65 ? '#a7e36b' : q >= 45 ? '#ffc23d' : '#ff6b7f';

  // ================================================================== the course designers
  const LZ_PAL = ['W', 'B', 'P', 'R', 'F', 'L', 'b', 'r', '.'], GF_PAL = ['W', '~', 's', 'R', 'M', 'B', 'T', 'C', '.'];
  const THEME_FLOOR = { space: ['#1a1f4d', '#232a63'], jungle: ['#1d3b22', '#25492b'], neon: ['#2a0f3d', '#341650'] };
  function designer(id) {
    const s = S(), o = s.objects.find(q => q.id === id); if (!o) return; const laser = o.type === 'laser';
    const base = JSON.parse(JSON.stringify(Sim.courseOf(o))), maxHoles = laser ? 0 : Sim.GOLF.holes[Math.min(2, o.lv | 0)];
    const scr = { kind: 'design', id, laser, draft: JSON.parse(JSON.stringify(base)), base, tool: 'W', hole: 0, undo: [], painting: false, maxHoles, msg: '' };
    const pal = laser ? LZ_PAL : GF_PAL, PC = laser ? Sim.LASER.pieces : Sim.GOLF.pieces;
    const palHTML = pal.map(k => `<button data-tool="${k}" title="${k === '.' ? 'Eraser' : PC[k].name}">${k === '.' ? '\u{1F9FD}' : PC[k].icon} ${k === '.' ? 'Eraser' : PC[k].name}${k !== '.' && PC[k].cost ? `<span class="c">$${PC[k].cost}</span>` : ''}</button>`).join('');
    const sz = laser ? Sim.LASER.sizes[Math.min(2, o.lv | 0)] : null;
    const title = laser ? 'Laser Tag: design the arena (' + sz[0] + 'x' + sz[1] + ', behind the door)' : 'Mini Golf: design the course';
    const bot = (laser ? `<div class="fz-tabs" data-themes>${Object.keys(Sim.LASER.themes).map(t => `<button data-theme="${t}">${Sim.LASER.themes[t].name}</button>`).join('')}</div>` : `<div class="fz-tabs" data-holes></div>`) +
      `<button data-undo>↶ Undo</button><button data-start>Starter</button><button data-idea>Try an idea</button><button data-clear>Clear</button><span class="fz-msg" data-msg></span><button class="go" data-save>Save</button>`;
    openScreen(title, `<div class="fz-body"><div class="fz-pal" data-pal>${palHTML}</div><div class="fz-stage"><canvas aria-label="Course grid: tap or drag to place the selected piece"></canvas></div><div class="fz-side" data-side></div></div><div class="fz-bot">${bot}</div>`, scr, (c) => {
      c.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { scr.tool = b.dataset.tool; sfx('ui'); paintUI(scr); });
      if (laser) c.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { push(scr); scr.draft.theme = b.dataset.theme; sfx('ui'); paintUI(scr); });
      c.querySelector('[data-undo]').onclick = () => { if (scr.undo.length) { scr.draft = scr.undo.pop(); sfx('ui'); paintUI(scr); } };
      c.querySelector('[data-start]').onclick = () => { push(scr); const d = laser ? Sim.laserDefault(o.lv) : Sim.golfDefault(o.lv); scr.draft = laser ? Object.assign(d, { theme: scr.draft.theme }) : d; scr.hole = 0; sfx('ui'); paintUI(scr); };
      c.querySelector('[data-idea]').onclick = () => { push(scr); scr.idea = (scr.idea || 0) + 1; scr.draft = laser ? (scr.idea % 2 ? Sim.laserTidy(o.lv) : Sim.laserPreset(o.lv)) : Sim.golfPreset(o.lv); scr.hole = 0; sfx('ui'); scr.msg = laser ? (scr.idea % 2 ? 'Idea: the starter, tidied up (cheap).' : 'Idea: a full arena (fog, black lights, ramps).') : 'Idea: a varied course.'; paintUI(scr); };
      c.querySelector('[data-clear]').onclick = () => { push(scr); if (laser) { const w = scr.draft.w, h = scr.draft.h, a = new Array(w * h).fill('.'); a[(h >> 1) * w + 1] = 'b'; a[(h >> 1) * w + w - 2] = 'r'; scr.draft.cells = a.join(''); } else { const H = scr.draft.holes[scr.hole]; H.cells = blankHole(); } sfx('ui'); paintUI(scr); };
      c.querySelector('[data-save]').onclick = () => { const r = Sim.setCourse(S(), id, scr.draft); if (!r.ok) { sfx('bad'); scr.msg = r.reason; paintUI(scr); return; } sfx('star'); closeScreen(); say((laser ? 'Laser course' : 'Mini golf course') + ' saved' + (r.cost > 0 ? ' (' + money(r.cost) + ')' : r.cost < 0 ? ' (+' + money(-r.cost) + ' back)' : '') + ': ' + r.score.q + '/100, ' + r.score.grade + '.'); };
      paintUI(scr);
    });
    scr.down = (e, p) => { scr.painting = true; push(scr); paintAt(scr, p); };
    scr.move = (e, p) => { if (scr.painting) paintAt(scr, p); };
    scr.up = () => { if (scr.painting) { scr.painting = false; paintUI(scr); } };
    scr.key = (e) => { if (e.key === 'z' && (e.ctrlKey || e.metaKey) && scr.undo.length) { scr.draft = scr.undo.pop(); paintUI(scr); return true; } return false; };
    scr.draw = () => drawDesign(scr);
  }
  const blankHole = () => { const a = new Array(Sim.GOLF.hw * Sim.GOLF.hh).fill('.'); for (let x = 0; x < Sim.GOLF.hw; x++) { a[x] = 'W'; a[(Sim.GOLF.hh - 1) * Sim.GOLF.hw + x] = 'W'; } for (let y = 0; y < Sim.GOLF.hh; y++) { a[y * Sim.GOLF.hw] = 'W'; a[y * Sim.GOLF.hw + Sim.GOLF.hw - 1] = 'W'; } a[3 * Sim.GOLF.hw + 2] = 'T'; a[3 * Sim.GOLF.hw + 9] = 'C'; return a.join(''); };
  function push(scr) { scr.undo.push(JSON.parse(JSON.stringify(scr.draft))); if (scr.undo.length > 60) scr.undo.shift(); }
  function gridOf(scr) { return scr.laser ? { w: scr.draft.w, h: scr.draft.h, cells: scr.draft.cells } : { w: Sim.GOLF.hw, h: Sim.GOLF.hh, cells: scr.draft.holes[scr.hole].cells }; }
  function layout(scr) { const g = gridOf(scr), r = scr.cv.getBoundingClientRect(), pad = 10, cs = Math.max(6, Math.floor(Math.min((r.width - pad * 2) / g.w, (r.height - pad * 2) / g.h))); return { cs, ox: Math.floor((r.width - cs * g.w) / 2), oy: Math.floor((r.height - cs * g.h) / 2), g }; }
  function paintAt(scr, p) {
    const L = layout(scr), x = Math.floor((p.x - L.ox) / L.cs), y = Math.floor((p.y - L.oy) / L.cs); if (x < 0 || y < 0 || x >= L.g.w || y >= L.g.h) return;
    const a = L.g.cells.split(''), i = y * L.g.w + x, t = scr.tool; if (a[i] === t) return;
    if (t === 'b' || t === 'r' || t === 'T' || t === 'C') { const j = a.indexOf(t); if (j >= 0) a[j] = '.'; }
    a[i] = t; const str = a.join(''); if (scr.laser) scr.draft.cells = str; else scr.draft.holes[scr.hole].cells = str;
    scr.msg = ''; paintUI(scr, true);
  }
  function paintUI(scr, light) { // the side panel, the costs, the buttons (light: skip what a drag does not change)
    if (!scr.el) return; const s = S(), o = s && s.objects.find(q => q.id === scr.id); if (!o) return;
    const sc = scr.laser ? Sim.laserScore(scr.draft) : Sim.golfScore(scr.draft), cost = Sim.courseCost(o.type, scr.base, scr.draft);
    scr.score = sc; scr.costText = cost > 0 ? 'changes ' + money(cost) : cost < 0 ? money(-cost) + ' back' : 'no cost';
    const mult = Sim.courseMult(o.type, sc.q, o.lv);
    const D = Sim.DEFS[o.type], side = scr.el.querySelector('[data-side]');
    let h = `<div class="fz-score"><b style="color:${scoreCol(sc.q)}">${sc.q}</b><span>/100</span><span class="fz-grade" style="color:${scoreCol(sc.q)}">${sc.grade}</span></div><div class="fz-bar"><i style="width:${sc.q}%;background:${scoreCol(sc.q)}"></i></div><div class="fz-words">${sc.words.join(' · ')}</div>`;
    h += `<details ${light || !scr.sideClosed ? 'open' : ''}><summary class="muted">What it means</summary><div class="fz-row"><span>Fun for guests</span><b>${mult >= 1 ? '+' : ''}${Math.round((mult - 1) * 100)}%</b></div><div class="fz-row"><span>Fair price</span><b>${money(D.price * mult)}</b></div><div class="fz-row"><span>Games last</span><b>${mult === 1 ? 'as now' : (mult > 1 ? '+' : '') + Math.round(0.2 * (mult - 1) * 100) + '%'}</b></div>`;
    if (scr.laser) h += `<h3>The arena</h3>${[['Cover', sc.cover], ['Flow (no dead ends)', sc.flow], ['No easy sniping', sc.sight], ['Atmosphere', sc.atmos], ['Bases even', sc.balance]].map(([k, v]) => `<div class="fz-row"><span>${k}</span><span>${v}</span></div><div class="fz-bar"><i style="width:${v}%;background:${scoreCol(v)}"></i></div>`).join('')}<div class="fz-row"><span>Ways between bases</span><b>${sc.routes || 0}</b></div>`;
    else h += `<h3>Holes</h3>${sc.holes.map((x, i) => `<div class="fz-row" style="${i === scr.hole ? 'color:#ffc23d;font-weight:800' : ''}"><span>Hole ${i + 1}</span><span>${x.ok ? 'par ' + x.par + ' · difficulty ' + x.diff : x.why}</span></div>`).join('')}<div class="fz-row"><span>Course par</span><b>${sc.par}</b></div>`;
    h += `<p class="muted" style="margin:6px 0 0">${scr.laser ? 'Tap or drag to place. Bases: one each. Players come in at the door (bottom middle). Red crosses are dead ends.' : 'Each hole needs a tee and a cup. Water costs a stroke; windmill sails block the gap half the time.'}</p></details>`;
    side.innerHTML = h; const det = side.querySelector('details'); if (det) det.ontoggle = () => { scr.sideClosed = !det.open; };
    scr.el.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === scr.tool));
    if (scr.laser) scr.el.querySelectorAll('[data-theme]').forEach(b => { b.classList.toggle('on', b.dataset.theme === (scr.draft.theme || 'neon')); b.title = 'Theme: ' + Sim.LASER.themes[b.dataset.theme].name + ' (' + money(Sim.LASER.themeCost) + ' to change)'; });
    else { const t = scr.el.querySelector('[data-holes]'); if (t && !light) { t.innerHTML = scr.draft.holes.map((x, i) => `<button data-hole="${i}" class="${i === scr.hole ? 'on' : ''}">Hole ${i + 1}</button>`).join('') + (scr.draft.holes.length < scr.maxHoles ? '<button data-addhole>+ Hole</button>' : '') + (scr.draft.holes.length > 1 ? '<button data-delhole>− Hole</button>' : '');
      t.querySelectorAll('[data-hole]').forEach(b => b.onclick = () => { scr.hole = +b.dataset.hole; sfx('ui'); paintUI(scr); });
      const ad = t.querySelector('[data-addhole]'); if (ad) ad.onclick = () => { push(scr); const more = Sim.golfDefault(2).holes[scr.draft.holes.length]; scr.draft.holes.push({ cells: more ? more.cells : blankHole() }); scr.hole = scr.draft.holes.length - 1; sfx('ui'); paintUI(scr); };
      const dl = t.querySelector('[data-delhole]'); if (dl) dl.onclick = () => { push(scr); scr.draft.holes.splice(scr.hole, 1); scr.hole = Math.max(0, scr.hole - 1); sfx('ui'); paintUI(scr); }; } }
    const sv = scr.el.querySelector('[data-save]'); if (sv) { sv.textContent = cost > 0 ? 'Save and build ' + money(cost) : cost < 0 ? 'Save (+' + money(-cost) + ' back)' : 'Save'; sv.disabled = cost > 0 && s.cash < cost; }
    const m = scr.el.querySelector('[data-msg]'); if (m) m.textContent = scr.msg || (cost > 0 && s.cash < cost ? 'Need ' + money(cost - s.cash) + ' more.' : '');
    const u = scr.el.querySelector('[data-undo]'); if (u) u.disabled = !scr.undo.length;
    cash();
  }
  function drawPiece(c, k, x, y, cs, laser, now, theme) {
    const m = cs / 2, cx = x + m, cy = y + m;
    if (laser) {
      if (k === 'W') { c.fillStyle = theme === 'jungle' ? '#5d6b3a' : theme === 'space' ? '#6b7393' : '#4b2a7a'; c.fillRect(x + 1, y + 1, cs - 2, cs - 2); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 1, y + 1, cs - 2, Math.max(2, cs * 0.18)); return; }
      if (k === 'B') { c.fillStyle = '#c1121f'; c.beginPath(); c.arc(cx - cs * 0.15, cy, cs * 0.26, 0, 7); c.fill(); c.fillStyle = '#ff9f1c'; c.beginPath(); c.arc(cx + cs * 0.17, cy + cs * 0.05, cs * 0.24, 0, 7); c.fill(); c.strokeStyle = '#0006'; c.lineWidth = 1; c.stroke(); return; }
      if (k === 'P') { const g = c.createRadialGradient(cx, cy, 1, cx, cy, cs * 0.7); g.addColorStop(0, 'rgba(120,255,230,.9)'); g.addColorStop(1, 'rgba(120,255,230,0)'); c.fillStyle = g; c.fillRect(x - cs * 0.2, y - cs * 0.2, cs * 1.4, cs * 1.4); c.fillStyle = '#7bffe6'; c.beginPath(); c.arc(cx, cy, cs * 0.28, 0, 7); c.fill(); return; }
      if (k === 'R') { c.fillStyle = '#8d6e63'; c.beginPath(); c.moveTo(x + 2, y + cs - 2); c.lineTo(x + cs - 2, y + cs - 2); c.lineTo(x + cs - 2, y + 2); c.closePath(); c.fill(); c.strokeStyle = '#ffe9b8'; c.lineWidth = 1; c.stroke(); return; }
      if (k === 'F') { c.fillStyle = '#495057'; c.fillRect(x + cs * 0.2, y + cs * 0.45, cs * 0.6, cs * 0.4); const t = reduce() ? 0 : now; for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(230,230,255,.35)'; c.beginPath(); c.arc(cx + Math.sin(t * 1.3 + i * 2) * cs * 0.25, y + cs * 0.3 - i * cs * 0.12, cs * (0.25 + i * 0.08), 0, 7); c.fill(); } return; }
      if (k === 'L') { const g = c.createRadialGradient(cx, cy, 1, cx, cy, cs * 1.2); g.addColorStop(0, 'rgba(180,90,255,.75)'); g.addColorStop(1, 'rgba(180,90,255,0)'); c.fillStyle = g; c.fillRect(x - cs * 0.6, y - cs * 0.6, cs * 2.2, cs * 2.2); c.fillStyle = '#d0a0ff'; c.fillRect(x + cs * 0.3, y + cs * 0.3, cs * 0.4, cs * 0.4); return; }
      if (k === 'b' || k === 'r') { const col = k === 'b' ? '#4ea8ff' : '#ff4d6d'; c.fillStyle = col + '55'; c.fillRect(x, y, cs, cs); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, cs * 0.08); c.beginPath(); c.moveTo(x + cs * 0.3, y + cs * 0.85); c.lineTo(x + cs * 0.3, y + cs * 0.15); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(x + cs * 0.32, y + cs * 0.15); c.lineTo(x + cs * 0.85, y + cs * 0.3); c.lineTo(x + cs * 0.32, y + cs * 0.48); c.fill(); return; }
      return;
    }
    if (k === 'W') { c.fillStyle = '#7a7a86'; c.fillRect(x, y, cs, cs); c.fillStyle = '#9a9aa8'; c.beginPath(); c.arc(cx - cs * 0.15, cy - cs * 0.1, cs * 0.25, 0, 7); c.fill(); return; }
    if (k === '~') { c.fillStyle = '#3a86c9'; c.fillRect(x, y, cs, cs); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + cs * 0.15, cy); c.quadraticCurveTo(x + cs * 0.35, cy - cs * 0.15, cx, cy); c.quadraticCurveTo(x + cs * 0.65, cy + cs * 0.15, x + cs * 0.85, cy); c.stroke(); return; }
    if (k === 's') { c.fillStyle = '#e9d29c'; c.fillRect(x, y, cs, cs); c.fillStyle = '#d1b57a'; for (let i = 0; i < 4; i++) c.fillRect(x + ((i * 37) % 10) / 10 * cs, y + ((i * 53) % 10) / 10 * cs, 2, 2); return; }
    if (k === 'R') { c.fillStyle = '#e07a3f'; c.beginPath(); c.moveTo(x + 3, y + cs - 3); c.lineTo(x + cs - 3, y + cs - 3); c.lineTo(x + cs - 3, y + 3); c.closePath(); c.fill(); return; }
    if (k === 'B') { c.fillStyle = '#3a86c9'; c.fillRect(x, y, cs, cs); c.fillStyle = '#9c6b3f'; for (let i = 0; i < 4; i++) c.fillRect(x + 1, y + i * cs / 4 + 1, cs - 2, cs / 4 - 2); return; }
    if (k === 'M') { c.fillStyle = '#f4f1de'; c.fillRect(x + cs * 0.2, y + cs * 0.2, cs * 0.6, cs * 0.6); const a = reduce() ? 0.4 : now * 2.8; c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = '#d94f4f'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillRect(-cs * 0.06, -cs * 0.62, cs * 0.12, cs * 0.5); } c.restore(); return; }
    if (k === 'T') { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(cx, cy, cs * 0.3, 0, 7); c.fill(); c.fillStyle = '#2f9e44'; c.font = `bold ${Math.round(cs * 0.4)}px sans-serif`; c.textAlign = 'center'; c.fillText('T', cx, cy + cs * 0.14); return; }
    if (k === 'C') { c.fillStyle = '#111'; c.beginPath(); c.arc(cx, cy, cs * 0.22, 0, 7); c.fill(); c.strokeStyle = '#eee'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - cs * 0.75); c.stroke(); c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(cx, cy - cs * 0.75); c.lineTo(cx + cs * 0.4, cy - cs * 0.6); c.lineTo(cx, cy - cs * 0.45); c.fill(); return; }
  }
  function drawDesign(scr) {
    const { c, w, h } = fit(scr.cv), L = layout(scr), g = L.g, cs = L.cs, now = performance.now() / 1000, th = scr.laser ? (scr.draft.theme || 'neon') : null;
    c.fillStyle = '#0e0b1f'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const X = L.ox + x * cs, Y = L.oy + y * cs; c.fillStyle = scr.laser ? THEME_FLOOR[th][(x + y) & 1] : ((x + y) & 1 ? '#3fa356' : '#46b05e'); c.fillRect(X, Y, cs, cs); }
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const k = g.cells[y * g.w + x]; if (k !== '.') drawPiece(c, k, L.ox + x * cs, L.oy + y * cs, cs, scr.laser, now, th); }
    c.strokeStyle = scr.laser ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= g.w; x++) { c.moveTo(L.ox + x * cs + 0.5, L.oy); c.lineTo(L.ox + x * cs + 0.5, L.oy + g.h * cs); } for (let y = 0; y <= g.h; y++) { c.moveTo(L.ox, L.oy + y * cs + 0.5); c.lineTo(L.ox + g.w * cs, L.oy + y * cs + 0.5); } c.stroke();
    if (scr.laser) {
      c.strokeStyle = th === 'neon' ? '#ff4fd8' : th === 'space' ? '#7bd8ff' : '#a7e36b'; c.lineWidth = 3; c.strokeRect(L.ox - 2, L.oy - 2, g.w * cs + 4, g.h * cs + 4);
      const dx = L.ox + (g.w >> 1) * cs, dy = L.oy + g.h * cs; c.fillStyle = '#ffd23f'; c.fillRect(dx, dy - 2, cs, 6); c.font = `bold ${Math.max(9, Math.min(14, Math.round(cs * 0.45)))}px sans-serif`; c.textAlign = 'center'; c.fillText('DOOR', dx + cs / 2, Math.min(h - 2, dy + cs * 0.75));
      if (scr.score && scr.score.deadCells) { c.strokeStyle = '#ff5d73'; c.lineWidth = 2; for (const i of scr.score.deadCells) { const X = L.ox + (i % g.w) * cs, Y = L.oy + ((i / g.w) | 0) * cs; c.beginPath(); c.moveTo(X + cs * 0.25, Y + cs * 0.25); c.lineTo(X + cs * 0.75, Y + cs * 0.75); c.moveTo(X + cs * 0.75, Y + cs * 0.25); c.lineTo(X + cs * 0.25, Y + cs * 0.75); c.stroke(); } }
    } else {
      const inf = scr.score && scr.score.holes[scr.hole]; c.font = `bold ${Math.max(11, Math.round(cs * 0.4))}px sans-serif`; c.textAlign = 'left'; c.fillStyle = '#fff3de';
      c.fillText('Hole ' + (scr.hole + 1) + (inf ? inf.ok ? ' · par ' + inf.par + ' · difficulty ' + inf.diff : ' · ' + inf.why : ''), L.ox, Math.max(12, L.oy - 4));
    }
  }

  // ================================================================== Watch: a laser match on your course
  function watch(id) {
    const s = S(), o = s.objects.find(q => q.id === id); if (!o) return; const course = Sim.courseOf(o), live = o.users.length;
    const scr = { kind: 'watch', id, M: FZ.Match.create(course, live >= 2 ? live : 6, (s.day * 7919 + id * 31 + Math.floor(s.time)) | 0), course, live, speed: 1 };
    openScreen('Laser Tag: watch the match', `<div class="fz-body"><div class="fz-stage"><canvas aria-label="The laser tag arena, live"></canvas></div></div><div class="fz-bot"><span class="fz-msg" data-msg>${live >= 2 ? live + ' guests are playing now.' : 'Nobody is playing right now: the staff play a practice match.'}</span><button data-sp>Speed 1x</button><button class="go" data-close2>Back to the floor</button></div>`, scr, (c) => {
      c.querySelector('[data-close2]').onclick = () => { sfx('ui'); closeScreen(); };
      const sp = c.querySelector('[data-sp]'); sp.onclick = () => { scr.speed = scr.speed === 1 ? 2 : scr.speed === 2 ? 4 : 1; sp.textContent = 'Speed ' + scr.speed + 'x'; sfx('ui'); };
    });
    scr.step = (dt) => { for (let i = 0; i < scr.speed; i++) FZ.Match.step(scr.M, Math.min(dt, 0.05)); };
    scr.draw = () => drawWatch(scr);
  }
  function drawWatch(scr) {
    const { c, w, h } = fit(scr.cv), M = scr.M, g = scr.course, top = 46, cs = Math.max(6, Math.floor(Math.min((w - 16) / g.w, (h - top - 10) / g.h))), ox = Math.floor((w - cs * g.w) / 2), oy = top + Math.floor((h - top - 10 - cs * g.h) / 2), now = performance.now() / 1000, th = g.theme || 'neon';
    c.fillStyle = '#07050f'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { c.fillStyle = THEME_FLOOR[th][(x + y) & 1]; c.fillRect(ox + x * cs, oy + y * cs, cs, cs); }
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const k = g.cells[y * g.w + x]; if (k !== '.') drawPiece(c, k, ox + x * cs, oy + y * cs, cs, true, now, th); }
    c.strokeStyle = th === 'neon' ? '#ff4fd8' : th === 'space' ? '#7bd8ff' : '#a7e36b'; c.lineWidth = 3; c.strokeRect(ox - 2, oy - 2, g.w * cs + 4, g.h * cs + 4);
    for (const b of M.beams) { const col = b.team ? '#ff4d6d' : '#4ea8ff'; c.strokeStyle = col; c.globalAlpha = 0.35; c.lineWidth = 5; c.beginPath(); c.moveTo(ox + b.x0 * cs, oy + b.y0 * cs); c.lineTo(ox + b.x1 * cs, oy + b.y1 * cs); c.stroke(); c.globalAlpha = 1; c.lineWidth = 1.6; c.stroke(); }
    for (const p of M.players) {
      const X = ox + p.x * cs, Y = oy + p.y * cs, col = p.team ? '#ff4d6d' : '#4ea8ff', r = cs * (p.duck ? 0.24 : 0.32);
      if (p.out > 0) { c.globalAlpha = (Math.floor(now * 8) % 2) ? 0.25 : 0.6; }
      c.fillStyle = '#0009'; c.beginPath(); c.ellipse(X, Y + r * 0.9, r, r * 0.4, 0, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.fillStyle = '#f3c09f'; c.beginPath(); c.arc(X + Math.cos(p.face) * r * 0.3, Y - r * 0.55, r * 0.42, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, cs * 0.07); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(p.face) * r * 1.3, Y + Math.sin(p.face) * r * 1.3); c.stroke();
      c.globalAlpha = 1;
    }
    for (const q of M.pops) { c.font = `bold ${Math.max(11, Math.round(cs * 0.5))}px sans-serif`; c.textAlign = 'center'; c.fillStyle = q.team ? '#ff9aa8' : '#9fd3ff'; c.fillText(q.text, ox + q.x * cs, oy + q.y * cs - cs * 0.6 - (1 - q.t) * 10); }
    // scoreboard
    c.fillStyle = '#221a40'; c.fillRect(0, 0, w, top - 6); c.textAlign = 'center'; c.font = 'bold 22px "Trebuchet MS", sans-serif';
    c.fillStyle = '#4ea8ff'; c.fillText('BLUE ' + M.score[0], w / 2 - 90, 29); c.fillStyle = '#ff4d6d'; c.fillText(M.score[1] + ' RED', w / 2 + 90, 29);
    c.fillStyle = '#ffe9b8'; c.font = 'bold 14px sans-serif'; const left = Math.max(0, FZ.Match.LZ.len - M.t); c.fillText(M.winner !== null ? (M.winner === 2 ? 'A draw!' : (M.winner ? 'RED' : 'BLUE') + ' WINS!') : Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), w / 2, 18);
    c.fillText('Match ' + M.round, w / 2, 36);
    if (M.winner !== null) { c.fillStyle = '#000a'; c.fillRect(0, h / 2 - 30, w, 60); c.fillStyle = M.winner === 1 ? '#ff4d6d' : M.winner === 0 ? '#4ea8ff' : '#ffe9b8'; c.font = 'bold 30px "Trebuchet MS", sans-serif'; c.fillText(M.winner === 2 ? 'A DRAW!' : (M.winner ? 'RED' : 'BLUE') + ' TEAM WINS!', w / 2, h / 2 + 10); }
  }

  // ================================================================== Play a rack (8-ball)
  function pool(id) {
    const s = S(), o = s.objects.find(q => q.id === id); if (!o) return; const prized = !!(s.fz && s.fz.day === s.day && s.fz.pool), opp = Sim.poolOpponent(s, id);
    const scr = { kind: 'pool', id, g: null, phase: 'pick', aim: 0, power: 0.7, ev: null, t: 0, lv: o.lv | 0, opp };
    const stakes = (prized ? 'Win: bragging rights (today\'s tip is won)' : 'Win: $' + Sim.POOLT.tip + ' tip') + ' · Lose: ' + (opp && opp.comped ? 'a rematch (their free game is already won)' : 'they bowl a free game');
    openScreen('Pool: play a rack of 8-ball', `<div class="fz-body"><div class="fz-stage"><canvas aria-label="Pool table: drag to aim from the cue ball"></canvas><div class="fz-over" data-pick><h3 style="margin:0;color:#ffc23d">Who do you want to play?</h3><button class="go" data-vs="guest" ${opp ? '' : 'disabled'}>\u{1F9D1} ${opp ? opp.name : 'No guest around'}${opp && opp.party > 1 ? ' (party of ' + opp.party + ')' : ''}</button><p style="margin:0;font-weight:800;color:#ffe9b8" data-stakes>${opp ? stakes : 'Nobody to play right now.'}</p><button data-vs="house">\u{1F3E0} The house (a sharper player; nothing to lose)</button><p class="muted" style="max-width:420px">Drag on the table to aim from the white ball, pick the power, then Shoot. Sink your group (solids or stripes), then the 8. Prize once a day.</p></div></div></div><div class="fz-bot"><span class="fz-msg" data-msg></span><div class="fz-power"><label for="fz-pw">Power</label><input id="fz-pw" type="range" min="5" max="100" value="70" data-pw><b data-pwv>70%</b></div><button class="go" data-shoot>Shoot (Space)</button></div>`, scr, (c) => {
      c.querySelectorAll('[data-vs]').forEach(b => b.onclick = () => { sfx('ui'); const S0 = S(); scr.g = FZ.Pool.newGame((S0.day * 101 + Math.floor(S0.time * 7) + id * 13) | 0, b.dataset.vs); scr.phase = 'aim'; scr.aim = 0; c.querySelector('[data-pick]').remove(); msg(scr, scr.g.msg); });
      const pw = c.querySelector('[data-pw]'); pw.oninput = () => { scr.power = +pw.value / 100; c.querySelector('[data-pwv]').textContent = pw.value + '%'; };
      c.querySelector('[data-shoot]').onclick = () => poolShoot(scr);
    });
    scr.down = (e, p) => { if (scr.phase === 'aim' && scr.g && scr.g.turn === 0) { scr.aiming = true; poolAim(scr, p); } };
    scr.move = (e, p) => { if (scr.aiming) poolAim(scr, p); else if (scr.phase === 'aim' && e.pointerType === 'mouse') poolAim(scr, p); };
    scr.up = () => { scr.aiming = false; };
    scr.key = (e) => { if (e.key === ' ' || e.key === 'Enter') { poolShoot(scr); return true; } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { scr.aim += (e.key === 'ArrowLeft' ? -1 : 1) * 0.02; return true; } return false; };
    scr.step = (dt) => poolStepUI(scr, dt);
    scr.draw = () => drawPool(scr);
  }
  function msg(scr, t) { const m = scr.el && scr.el.querySelector('[data-msg]'); if (m) m.textContent = t; }
  // the table fills the stage: lengthways on a wide screen, turned a quarter on a tall phone (rot)
  function tableRect(scr) { const r = scr.cv.getBoundingClientRect(), rot = r.height > r.width * 1.05, W = rot ? r.height : r.width, Hh = rot ? r.width : r.height, top = 24;
    const rail = Math.min(W, Hh * 2) * 0.04, tw = Math.min(W - rail * 2 - (rot ? 40 : 12), (Hh - rail * 2 - (rot ? 12 : 40)) * 2), th = tw / 2;
    return rot ? { rot, ox: (r.width - th) / 2, oy: top + (r.height - top - tw) / 2, w: tw, h: th, k: tw / 2, rail } : { rot, ox: (r.width - tw) / 2, oy: top + (r.height - top - th) / 2, w: tw, h: th, k: tw / 2, rail }; }
  function toTable(T, p) { if (!T.rot) return { x: (p.x - T.ox) / T.k, y: (p.y - T.oy) / T.k }; const dx = p.x - (T.ox + T.h), dy = p.y - T.oy; return { x: dy / T.k, y: -dx / T.k }; }
  function poolAim(scr, p) { const T = tableRect(scr), q = toTable(T, p), cue = scr.g.balls.find(b => b.id === 0); scr.aim = Math.atan2(q.y - cue.y, q.x - cue.x); }
  function poolShoot(scr) { if (!scr.g || scr.phase !== 'aim' || scr.g.turn !== 0 || scr.g.over) return; FZ.Pool.strike(scr.g.balls, scr.aim, scr.power); scr.ev = FZ.Pool.newEv(); scr.phase = 'roll'; sfx('ui'); }
  function poolStepUI(scr, dt) {
    const g = scr.g; if (!g) return;
    if (scr.phase === 'roll') { const n = clamp(Math.round(dt / FZ.Pool.P.dt), 1, 30); for (let i = 0; i < n && FZ.Pool.moving(g.balls); i++) FZ.Pool.step(g.balls, scr.ev);
      if (!FZ.Pool.moving(g.balls)) { if (scr.ev.pocketed.length) sfx('cash'); FZ.Pool.resolve(g, scr.ev); msg(scr, g.msg); if (g.over) poolOver(scr); else if (g.turn === 1) { scr.phase = 'ai'; scr.t = 0; } else scr.phase = 'aim'; } }
    else if (scr.phase === 'ai') { scr.t += dt; if (!scr.ai) { scr.ai = FZ.Pool.aiShot(g, g.vs === 'house' ? 'house' : 'guest'); scr.aim0 = scr.aim; }
      const k = clamp((scr.t - 0.3) / 0.7, 0, 1); scr.aim = scr.aim0 + angDiff(scr.ai.angle, scr.aim0) * k * k * (3 - 2 * k);
      if (scr.t > 1.3) { FZ.Pool.strike(g.balls, scr.ai.angle, scr.ai.power); scr.ai = null; scr.ev = FZ.Pool.newEv(); scr.phase = 'roll'; } }
  }
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  function poolOver(scr) {
    scr.phase = 'over'; const g = scr.g, won = g.winner === 0, r = Sim.poolPrize(S(), scr.id, won ? 'win' : 'lose', g.vs, g.vs === 'guest' && scr.opp ? scr.opp.id : 0); sfx(won ? 'star' : r && r.comp && r.comp.comped ? 'cheer' : 'bad');
    const st = scr.el.querySelector('.fz-stage'), d = doc.createElement('div'); d.className = 'fz-over'; d.innerHTML = `<h3 style="margin:0;font-size:26px;color:${won ? '#62dba3' : '#ffc23d'}">${won ? 'You win!' : 'They win this one.'}</h3><p>${g.msg}</p><p>${r && r.text ? r.text : ''}</p><button class="go" data-again>Rack again</button><button data-done>Back to the floor</button>`;
    st.appendChild(d); d.querySelector('[data-again]').onclick = () => { sfx('ui'); const vs = g.vs, S0 = S(); d.remove(); scr.g = FZ.Pool.newGame((S0.day * 101 + Math.floor(S0.time * 7) + scr.id * 13 + g.shots) | 0, vs); scr.phase = 'aim'; msg(scr, scr.g.msg); };
    d.querySelector('[data-done]').onclick = () => { sfx('ui'); closeScreen(); };
    if (won && r && r.prize) try { P().celebrate({ kind: 'pool', icon: '\u{1F3B1}', title: 'You won at pool!', line: r.prize === 'tip' ? '+$' + Sim.POOLT.tip + ' tip · rating +' + Sim.POOLT.rating : 'buzz up', x: 24, y: 20, guests: [], big: false }); } catch (e) { /* */ }
  }
  const FELT = ['#1b7a43', '#1f5fa8', '#8a1f2e'];
  function aimEnd(g, ang) { // where the aim line meets a ball or the cushion (and the ghost ball there)
    const cue = g.balls.find(b => b.id === 0), dx = Math.cos(ang), dy = Math.sin(ang), R = FZ.Pool.P.R; let best = 9, hit = null;
    for (const b of g.balls) { if (b.in || b.id === 0) continue; const fx = b.x - cue.x, fy = b.y - cue.y, t = fx * dx + fy * dy; if (t <= 0) continue; const d2 = fx * fx + fy * fy - t * t; if (d2 > 4 * R * R) continue; const tt = t - Math.sqrt(4 * R * R - d2); if (tt < best) { best = tt; hit = b; } }
    let wall = 9; if (dx > 0) wall = Math.min(wall, (2 - R - cue.x) / dx); if (dx < 0) wall = Math.min(wall, (R - cue.x) / dx); if (dy > 0) wall = Math.min(wall, (1 - R - cue.y) / dy); if (dy < 0) wall = Math.min(wall, (R - cue.y) / dy);
    const t = Math.min(best, wall); return { x: cue.x + dx * t, y: cue.y + dy * t, ball: best <= wall ? hit : null };
  }
  function drawBall(c, b, X, Y, r) {
    const col = FZ.Pool.BALL_COL[b.id]; c.fillStyle = '#0006'; c.beginPath(); c.arc(X + r * 0.15, Y + r * 0.2, r, 0, 7); c.fill();
    if (b.id > 8) { c.fillStyle = '#f8f4e8'; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); c.save(); c.beginPath(); c.arc(X, Y, r, 0, 7); c.clip(); c.fillStyle = col; c.fillRect(X - r, Y - r * 0.55, r * 2, r * 1.1); c.restore(); }
    else { c.fillStyle = col; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); }
    if (b.id) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, r * 0.45, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = `bold ${Math.max(7, Math.round(r * 0.75))}px sans-serif`; c.textAlign = 'center'; c.fillText(String(b.id), X, Y + r * 0.27); }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(X - r * 0.35, Y - r * 0.35, r * 0.22, 0, 7); c.fill();
  }
  function drawPool(scr) {
    const { c, w, h } = fit(scr.cv), TR = tableRect(scr), k = TR.k, rail = TR.rail, T = { x: 0, y: 0, w: TR.w, h: TR.h };
    c.fillStyle = '#120c1f'; c.fillRect(0, 0, w, h); c.save(); if (TR.rot) { c.translate(TR.ox + TR.h, TR.oy); c.rotate(Math.PI / 2); } else c.translate(TR.ox, TR.oy);
    c.fillStyle = '#6b3d1f'; c.beginPath(); c.roundRect ? c.roundRect(T.x - rail, T.y - rail, T.w + rail * 2, T.h + rail * 2, rail * 0.8) : c.rect(T.x - rail, T.y - rail, T.w + rail * 2, T.h + rail * 2); c.fill();
    c.fillStyle = FELT[scr.lv] || FELT[0]; c.fillRect(T.x, T.y, T.w, T.h);
    c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.arc(T.x + 0.5 * k, T.y + 0.5 * k, 3, 0, 7); c.fill(); c.fillRect(T.x + 0.5 * k, T.y, 1, T.h);
    for (const p of FZ.Pool.POCKETS) { c.fillStyle = '#050505'; c.beginPath(); c.arc(T.x + p.x * k, T.y + clamp(p.y, 0, 1) * k, p.r * k * 0.9, 0, 7); c.fill(); }
    for (const d of [0.25, 0.5, 0.75, 1.25, 1.5, 1.75]) { c.fillStyle = '#f2e3c6'; c.beginPath(); c.arc(T.x + d * k, T.y - rail / 2, 2, 0, 7); c.arc(T.x + d * k, T.y + T.h + rail / 2, 2, 0, 7); c.fill(); }
    const g = scr.g; if (!g) { c.restore(); return; } const R = FZ.Pool.P.R * k;
    for (const b of g.balls) if (!b.in) drawBall(c, b, T.x + b.x * k, T.y + b.y * k, R);
    const cue = g.balls.find(b => b.id === 0);
    if ((scr.phase === 'aim' && g.turn === 0) || scr.phase === 'ai') {
      const e = aimEnd(g, scr.aim), cx = T.x + cue.x * k, cy = T.y + cue.y * k;
      c.setLineDash([6, 5]); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(T.x + e.x * k, T.y + e.y * k); c.stroke(); c.setLineDash([]);
      if (e.ball) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(T.x + e.x * k, T.y + e.y * k, R, 0, 7); c.stroke(); const nx = e.ball.x - e.x, ny = e.ball.y - e.y, nl = Math.sqrt(nx * nx + ny * ny) || 1; c.strokeStyle = 'rgba(255,230,120,.8)'; c.beginPath(); c.moveTo(T.x + e.ball.x * k, T.y + e.ball.y * k); c.lineTo(T.x + (e.ball.x + nx / nl * 0.25) * k, T.y + (e.ball.y + ny / nl * 0.25) * k); c.stroke(); }
      const pw = scr.phase === 'ai' ? 0.5 : scr.power, back = R * 1.6 + pw * k * 0.12, L = k * 0.75, ax = Math.cos(scr.aim), ay = Math.sin(scr.aim);
      c.strokeStyle = '#d9b26b'; c.lineWidth = Math.max(3, R * 0.55); c.lineCap = 'round'; c.beginPath(); c.moveTo(cx - ax * back, cy - ay * back); c.lineTo(cx - ax * (back + L), cy - ay * (back + L)); c.stroke(); c.strokeStyle = '#3b2412'; c.beginPath(); c.moveTo(cx - ax * (back + L * 0.7), cy - ay * (back + L * 0.7)); c.lineTo(cx - ax * (back + L), cy - ay * (back + L)); c.stroke(); c.lineCap = 'butt';
    }
    c.restore();
    // who and which group (above the table), and the balls already down (along the bottom)
    c.font = 'bold 14px "Trebuchet MS", sans-serif'; c.textAlign = 'left'; c.fillStyle = g.turn === 0 ? '#ffc23d' : '#d3bfcd';
    c.fillText((g.turn === 0 ? '\u25B6 ' : '') + 'You' + (g.groups[0] ? ' (' + g.groups[0] + 's)' : ''), 8, 16);
    c.textAlign = 'right'; c.fillStyle = g.turn === 1 ? '#ffc23d' : '#d3bfcd'; c.fillText((g.turn === 1 ? '\u25B6 ' : '') + (g.vs === 'house' ? 'The house' : 'A guest') + (g.groups[1] ? ' (' + g.groups[1] + 's)' : ''), w - 8, 16);
    let i = 0; const r2 = Math.max(6, R * 0.8); for (const b of g.balls) if (b.in && b.id) { drawBall(c, b, 12 + i * (r2 * 2.4), h - r2 - 3, r2); i++; }
  }

  // ================================================================== Play a round (mini golf)
  function putt(id) {
    const s = S(), o = s.objects.find(q => q.id === id); if (!o) return; const course = Sim.courseOf(o), info = Sim.golfScore(course);
    if (!info.ok) { say('Fix the course first: ' + (info.bad[0] || 'a hole cannot be played') + '.'); return designer(id); }
    const scr = { kind: 'putt', id, course, info, hole: 0, card: [], st: FZ.Putt.create(course.holes[0].cells, info.holes[0].par), drag: null };
    openScreen('Mini Golf: play a round', `<div class="fz-body"><div class="fz-stage"><canvas aria-label="Mini golf hole: pull back from the ball and let go to putt"></canvas></div><div class="fz-side" data-card></div></div><div class="fz-bot"><span class="fz-msg" data-msg>Pull back from the ball (like a slingshot) and let go to putt.</span><button class="go" data-next disabled>Next hole</button></div>`, scr, (c) => {
      c.querySelector('[data-next]').onclick = () => puttNext(scr); puttCard(scr);
    });
    scr.down = (e, p) => { if (FZ.Putt.moving(scr.st) || scr.st.sunk) return; scr.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y }; };
    scr.move = (e, p) => { if (scr.drag) { scr.drag.x = p.x; scr.drag.y = p.y; } };
    scr.up = () => { const d = scr.drag; scr.drag = null; if (!d) return; const pw = puttPow(scr, d); if (pw.p < 0.04) return; FZ.Putt.hit(scr.st, pw.a, pw.p); sfx('ui'); msg(scr, 'Stroke ' + scr.st.strokes + '...'); };
    scr.step = (dt) => { const st = scr.st, was = st.sunk, n = clamp(Math.round(dt / FZ.Putt.G.dt), 1, 12); for (let i = 0; i < n && (FZ.Putt.moving(st) || i === 0); i++) FZ.Putt.step(st); if (st.msg && st.msg !== scr.lastMsg) { scr.lastMsg = st.msg; msg(scr, st.msg); if (/Splash/.test(st.msg)) sfx('bad'); } if (!was && st.sunk) puttSunk(scr); };
    scr.draw = () => drawPutt(scr);
  }
  function holeLayout(scr) { const r = scr.cv.getBoundingClientRect(), G = FZ.Putt.G, cs = Math.max(8, Math.floor(Math.min((r.width - 16) / G.w, (r.height - 30) / G.h))); return { cs, ox: Math.floor((r.width - cs * G.w) / 2), oy: 22 + Math.floor((r.height - 26 - cs * G.h) / 2) }; }
  function puttPow(scr, d) { const L = holeLayout(scr), dx = d.x0 - d.x, dy = d.y0 - d.y, len = Math.sqrt(dx * dx + dy * dy); return { a: Math.atan2(dy, dx), p: clamp(len / (L.cs * 5), 0, 1) }; }
  function puttSunk(scr) {
    const st = scr.st; scr.card[scr.hole] = st.strokes; sfx(st.strokes === 1 ? 'star' : 'cash'); puttCard(scr);
    const nx = scr.el.querySelector('[data-next]'), last = scr.hole >= scr.course.holes.length - 1;
    if (nx) { nx.disabled = false; nx.textContent = last ? 'Finish the round' : 'Next hole'; }
    if (st.strokes === 1) try { P().celebrate({ kind: 'golf', icon: '⛳', title: 'HOLE IN ONE!', line: 'Hole ' + (scr.hole + 1), x: 24, y: 20, guests: [], big: false }); } catch (e) { /* */ }
  }
  function puttNext(scr) {
    const last = scr.hole >= scr.course.holes.length - 1; sfx('ui');
    if (last) { const tot = scr.card.reduce((a, b) => a + (b || 0), 0), par = scr.info.par, d = tot - par; msg(scr, 'Round over: ' + tot + ' strokes, ' + (d === 0 ? 'level par!' : d < 0 ? (-d) + ' under par!' : d + ' over par.')); scr.done = true; const nx = scr.el.querySelector('[data-next]'); nx.textContent = 'Play again'; nx.onclick = () => { scr.hole = 0; scr.card = []; scr.done = false; scr.st = FZ.Putt.create(scr.course.holes[0].cells, scr.info.holes[0].par); nx.onclick = () => puttNext(scr); nx.disabled = true; nx.textContent = 'Next hole'; puttCard(scr); msg(scr, 'Hole 1. Pull back and let go.'); }; return; }
    scr.hole++; scr.st = FZ.Putt.create(scr.course.holes[scr.hole].cells, scr.info.holes[scr.hole].par); const nx = scr.el.querySelector('[data-next]'); nx.disabled = true; msg(scr, 'Hole ' + (scr.hole + 1) + ', par ' + scr.info.holes[scr.hole].par + '.'); puttCard(scr);
  }
  function puttCard(scr) { const e = scr.el && scr.el.querySelector('[data-card]'); if (!e) return; let tot = 0, par = 0;
    e.innerHTML = '<h3>Scorecard</h3>' + scr.info.holes.map((x, i) => { const v = scr.card[i]; if (v) { tot += v; par += x.par; } return `<div class="fz-row" style="${i === scr.hole ? 'color:#ffc23d;font-weight:800' : ''}"><span>Hole ${i + 1} (par ${x.par})</span><b>${v || (i === scr.hole ? '…' : '-')}</b></div>`; }).join('') + `<div class="fz-row"><span>Total</span><b>${tot}${par ? ' (' + (tot - par > 0 ? '+' : '') + (tot - par) + ')' : ''}</b></div>`; }
  function drawPutt(scr) {
    const { c, w, h } = fit(scr.cv), L = holeLayout(scr), st = scr.st, G = FZ.Putt.G, cs = L.cs, now = st.t;
    c.fillStyle = '#16301d'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const X = L.ox + x * cs, Y = L.oy + y * cs, k = st.cells[y * G.w + x]; c.fillStyle = (x + y) & 1 ? '#3fa356' : '#46b05e'; c.fillRect(X, Y, cs, cs); if (k !== '.' && k !== 'T') drawPiece(c, k, X, Y, cs, false, now, null); if (k === 'M' && !FZ.Putt.millOpen(st.t, y * G.w + x)) { c.fillStyle = 'rgba(217,79,79,.35)'; c.fillRect(X, Y, cs, cs); } }
    c.fillStyle = '#fff3de'; c.font = 'bold 15px "Trebuchet MS", sans-serif'; c.textAlign = 'left'; c.fillText('Hole ' + (scr.hole + 1) + ' of ' + scr.course.holes.length + '  ·  par ' + st.par + '  ·  stroke ' + st.strokes, L.ox, L.oy - 6);
    const b = st.ball, X = L.ox + b.x * cs, Y = L.oy + b.y * cs, r = G.r * cs;
    if (scr.drag && !FZ.Putt.moving(st)) { const p = puttPow(scr, scr.drag), len = p.p * cs * 4; c.strokeStyle = p.p > 0.85 ? '#ff6b7f' : p.p > 0.5 ? '#ffc23d' : '#62dba3'; c.lineWidth = 4; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(p.a) * len, Y + Math.sin(p.a) * len); c.stroke();
      c.fillStyle = c.strokeStyle; c.beginPath(); const ex = X + Math.cos(p.a) * len, ey = Y + Math.sin(p.a) * len; c.arc(ex, ey, 6, 0, 7); c.fill(); c.font = 'bold 12px sans-serif'; c.fillText(Math.round(p.p * 100) + '%', ex + 8, ey - 8); }
    if (!st.sunk || st.picked) { c.fillStyle = '#0005'; c.beginPath(); c.arc(X + 2, Y + 3, r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); }
    if (st.sunk && !st.picked) { c.font = 'bold 26px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.fillText(st.msg, w / 2, L.oy + G.h * cs / 2); }
  }

  // ================================================================== Hit a drive (long-drive bays)
  function drive(id) {
    const s = S(), o = s.objects.find(q => q.id === id); if (!o) return;
    const scr = { kind: 'drive', id, phase: 'ready', t: 0, power: 0, acc: 0, n: 0, wind: FZ.Drive.wind((s.day * 977 + id) | 0), res: null, fl: 0, trail: [] };
    openScreen('Long-Drive Bays: hit a drive', `<div class="fz-body"><div class="fz-stage"><canvas aria-label="The driving range and the swing meter: tap to lock power, tap again to lock accuracy"></canvas></div><div class="fz-side" data-board></div></div><div class="fz-bot"><span class="fz-msg" data-msg>Tap (or Space) to start the swing, tap to lock the power at the top, tap to lock the accuracy in the middle.</span><button class="go" data-swing>Swing!</button></div>`, scr, (c) => {
      c.querySelector('[data-swing]').onclick = () => driveTap(scr); driveBoard(scr);
    });
    scr.down = () => driveTap(scr);
    scr.key = (e) => { if (e.key === ' ' || e.key === 'Enter') { driveTap(scr); return true; } return false; };
    scr.step = (dt) => { if (scr.phase === 'power' || scr.phase === 'acc') scr.t += dt; if (scr.phase === 'flight') { scr.fl += dt / 2.2; if (scr.fl >= 1) { scr.fl = 1; driveLanded(scr); } } };
    scr.draw = () => drawDrive(scr);
  }
  function driveTap(scr) {
    if (scr.phase === 'ready' || scr.phase === 'done') { scr.phase = 'power'; scr.t = 0; scr.res = null; scr.trail = []; sfx('ui'); msg(scr, 'Lock the POWER near the top (tap).'); btn(scr, 'Lock power'); return; }
    if (scr.phase === 'power') { scr.power = FZ.Drive.powerAt(scr.t); scr.phase = 'acc'; scr.t = 0; sfx('ui'); msg(scr, 'Now lock the ACCURACY in the middle (tap).'); btn(scr, 'Lock accuracy'); return; }
    if (scr.phase === 'acc') { scr.acc = FZ.Drive.accuracyAt(scr.t); scr.res = FZ.Drive.result({ power: scr.power, accuracy: scr.acc, wind: scr.wind }); scr.phase = 'flight'; scr.fl = 0; sfx('strike'); btn(scr, '…'); }
  }
  function btn(scr, t) { const b = scr.el && scr.el.querySelector('[data-swing]'); if (b) b.textContent = t; }
  function driveLanded(scr) {
    scr.phase = 'done'; scr.n++; const r = scr.res, s = S(), rec = Sim.recordDrive(s, 'You', r.total, true, scr.id);
    msg(scr, r.label + ' ' + r.total + ' yards' + (r.fairway ? ', in the fairway.' : ', ' + Math.abs(r.offline) + ' yards ' + (r.offline < 0 ? 'left' : 'right') + '.') + (rec.lead ? ' Top of the board!' : rec.place ? ' #' + rec.place + ' today.' : ''));
    sfx(rec.lead ? 'star' : r.total >= 250 ? 'cash' : 'ui'); btn(scr, 'Hit another'); driveBoard(scr);
    scr.wind = FZ.Drive.wind((s.day * 977 + scr.id + scr.n * 31) | 0);
    if (rec.lead && r.total >= 280) try { P().celebrate({ kind: 'drive', icon: '\u{1F3CC}', title: 'Longest drive of the day!', line: r.total + ' yards', x: 24, y: 20, guests: [], big: false }); } catch (e) { /* */ }
  }
  function driveBoard(scr) { const e = scr.el && scr.el.querySelector('[data-board]'), s = S(); if (!e || !s) return; const B = Sim.driveBoard(s), best = s.drives && s.drives.best;
    e.innerHTML = '<h3>Longest drives today</h3>' + (B.length ? B.map((x, i) => `<div class="fz-row" style="${x.you ? 'color:#ffc23d;font-weight:800' : ''}"><span>${i + 1}. ${x.name}</span><b>${x.yards} yd</b></div>`).join('') : '<p class="muted">Nobody yet. Be the first!</p>') + (best ? `<p class="muted">Record: ${best.name}, ${best.yards} yd (day ${best.day})</p>` : '') + `<p class="muted">Wind: ${scr.wind.mph} mph ${windWord(scr.wind)}</p>`; }
  function windWord(wd) { const a = ((wd.deg % 360) + 360) % 360; return wd.mph < 2 ? '(calm)' : a < 45 || a >= 315 ? 'behind you' : a < 135 ? 'from the left' : a < 225 ? 'in your face' : 'from the right'; }
  function drawDrive(scr) {
    const { c, w, h } = fit(scr.cv), now = performance.now() / 1000, fx0 = w * 0.18, fw = w - fx0 - 20, ty = h - 40, yd = (y) => ty - (y / 360) * (h - 80);
    c.fillStyle = '#9fd3ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#4c9a52'; c.fillRect(fx0, 20, fw, h - 30);
    c.fillStyle = '#5cb565'; c.fillRect(fx0 + fw * 0.3, 20, fw * 0.4, h - 30);
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'left';
    for (const y of [100, 150, 200, 250, 300, 350]) { const Y = yd(y); c.beginPath(); c.moveTo(fx0, Y); c.lineTo(fx0 + fw, Y); c.stroke(); c.fillText(y + ' yd', fx0 + 4, Y - 3); }
    c.fillStyle = '#2b2d42'; c.fillRect(fx0 - 4, 16, fw + 8, 6); c.fillStyle = 'rgba(40,40,60,.25)'; for (let x = fx0; x < fx0 + fw; x += 8) c.fillRect(x, 20, 1, 30); // the net at the far end
    const cx = fx0 + fw / 2, ax = (o) => cx + o * (fw / 2) / 70;
    // the golfer at the tee
    c.fillStyle = '#d9b26b'; c.fillRect(cx - 30, ty + 4, 60, 18); c.fillStyle = '#3b82d6'; c.beginPath(); c.arc(cx - 14, ty + 2, 8, 0, 7); c.fill(); c.fillStyle = '#f3c09f'; c.beginPath(); c.arc(cx - 14, ty - 10, 6, 0, 7); c.fill();
    const swing = scr.phase === 'power' ? FZ.Drive.powerAt(scr.t) : scr.phase === 'acc' ? scr.power : scr.phase === 'flight' ? -0.6 : 0; c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 12, ty - 2); c.lineTo(cx - 12 + Math.cos(-1.2 - swing * 2.2) * 22, ty - 2 + Math.sin(-1.2 - swing * 2.2) * 22); c.stroke();
    // the ball
    if (scr.res && (scr.phase === 'flight' || scr.phase === 'done')) { const r = scr.res, f = scr.phase === 'flight' ? scr.fl : 1, e = 1 - Math.pow(1 - f, 2), y = r.total * e, off = r.offline * (e * e), bx = ax(off), by = yd(y) - Math.sin(Math.min(1, f * 1.1) * Math.PI) * 40 * (1 - f * 0.2);
      scr.trail.push({ x: bx, y: by }); if (scr.trail.length > 60) scr.trail.shift(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); scr.trail.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 4, 0, 7); c.fill(); c.fillStyle = '#000'; c.font = 'bold 16px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(Math.round(y) + ' yd', bx, by - 10);
      if (scr.phase === 'done') { c.fillStyle = '#14102acc'; c.fillRect(fx0 + 8, h - 112, fw - 16, 34); c.fillStyle = '#ffd23f'; c.font = 'bold 22px "Trebuchet MS", sans-serif'; c.fillText(r.label, fx0 + fw / 2, h - 88); } }
    else { c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, ty, 4, 0, 7); c.fill(); }
    // wind
    c.fillStyle = '#14102acc'; c.fillRect(w - 128, 28, 116, 40); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'left'; c.fillText('WIND ' + scr.wind.mph + ' mph', w - 120, 44);
    { const a = -Math.PI / 2 + scr.wind.deg * Math.PI / 180, X = w - 30, Y = 50; c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.moveTo(X - Math.cos(a) * 10, Y - Math.sin(a) * 10); c.lineTo(X + Math.cos(a) * 10, Y + Math.sin(a) * 10); c.stroke(); c.beginPath(); c.arc(X + Math.cos(a) * 10, Y + Math.sin(a) * 10, 3, 0, 7); c.fillStyle = '#ffd23f'; c.fill(); }
    // the swing meter (left): power fills up; then the accuracy needle swings across the middle
    const mx = 18, mw = fx0 - 36, my = 40, mh = h - 100; c.fillStyle = '#14102a'; c.fillRect(mx, my, mw, mh); c.fillStyle = '#2f9e44'; c.fillRect(mx + 3, my + mh * (1 - 0.95), mw - 6, mh * 0.07); c.fillStyle = '#c1121f'; c.fillRect(mx + 3, my, mw - 6, mh * 0.05);
    const pw = scr.phase === 'power' ? FZ.Drive.powerAt(scr.t) : scr.power; c.fillStyle = '#ffb703'; c.fillRect(mx + 6, my + mh * (1 - pw), mw - 12, mh * pw);
    c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('POWER', mx + mw / 2, my - 6);
    const ay = my + mh + 22, acc = scr.phase === 'acc' ? FZ.Drive.accuracyAt(scr.t) : scr.acc; c.fillStyle = '#14102a'; c.fillRect(mx - 6, ay - 10, mw + 12, 20); c.fillStyle = '#2f9e44'; c.fillRect(mx + mw / 2 - 5, ay - 10, 10, 20);
    if (scr.phase !== 'ready' && scr.phase !== 'power') { c.fillStyle = '#ffd23f'; c.fillRect(mx + mw / 2 + acc * (mw / 2 + 4) - 2, ay - 12, 4, 24); }
    c.fillStyle = '#fff'; c.fillText('AIM', mx + mw / 2, ay + 24);
  }

  // ================================================================== the movie theater: the showtime board
  const GENRE = { comedy: '\u{1F602}', action: '\u{1F4A5}', kids: '\u{1F9F8}', horror: '\u{1F47B}', romance: '\u{1F495}' };
  function showtimes(id) {
    const scr = { kind: 'showtimes', id };
    openScreen('Movie Theater: showtimes and films', `<div class="fz-body"><div class="fz-side fz-board" data-board style="flex:1;width:auto;max-height:none"></div></div><div class="fz-bot"><span class="fz-msg" data-msg></span><button class="go" data-close2>Back to the floor</button></div>`, scr, (c) => { c.querySelector('[data-close2]').onclick = () => { sfx('ui'); closeScreen(); }; boardDraw(scr); });
  }
  function boardDraw(scr) {
    const s = S(), el = scr.el && scr.el.querySelector('[data-board]'); if (!s || !el) return; const I = Sim.cinemaInfo(s, scr.id); if (!I) return;
    const hype = (h) => `<span class="fz-bar" style="width:80px;display:inline-block;vertical-align:middle;margin:0 4px"><i style="width:${h}%;background:${h >= 70 ? '#ff6a45' : h >= 40 ? '#ffc23d' : '#8d76a8'}"></i></span>`;
    const film = (f) => `${GENRE[f.genre] || ''} <b>${f.title}</b> <span class="muted">${f.genre}, for ${f.appeal}</span>`;
    let h = '<div style="display:flex;flex-wrap:wrap;gap:14px">';
    h += '<div style="flex:1;min-width:280px"><h3>Now showing</h3>';
    for (let k = 0; k < I.screens; k++) { const cur = I.showing[k], mine = I.mine[k] || '';
      h += `<div class="fz-row" style="flex-wrap:wrap"><span><b>${k === 2 ? 'Mega Screen' : 'Screen ' + (k + 1)}:</b> ${cur ? film(cur) : '<span class="muted">nothing (license a film)</span>'}</span></div><div class="fz-tabs" style="margin:2px 0 8px"><button data-scr="${k}:" class="${!mine ? 'on' : ''}">Auto</button>${I.lib.map(L => `<button data-scr="${k}:${L.id}" class="${mine === L.id ? 'on' : ''}" title="${L.blurb}">${L.title}</button>`).join('')}</div>`; }
    h += '<h3>Today\'s showtimes</h3>' + (I.shows.length ? I.shows.map(x => `<div class="fz-row" style="${x.state === 'over' ? 'opacity:.5' : x.state === 'playing' || x.state === 'boarding' ? 'color:#ffc23d;font-weight:800' : ''}"><span>${x.time} ${x.screen === 2 ? 'Mega' : 'Screen ' + (x.screen + 1)}${x.ev ? ' · ' + (x.ev === 'premiere' ? '⭐ PREMIERE' : 'KIDS\' MATINEE') : ''}</span><span>${x.title}</span><b>${x.sold >= x.cap ? 'SOLD OUT' : x.sold + '/' + x.cap}</b></div>`).join('') : '<p class="muted">No films yet: license one.</p>');
    h += `<h3>Events (once a day each)</h3><div class="fz-tabs">${I.events.map(e => `<button data-ev="${e.k}" ${e.st.ok ? '' : 'disabled'} title="${(e.st.reason || '').replace(/"/g, '&quot;')}" class="${I.ev[e.k] ? 'on' : ''}">${e.name}${I.ev[e.k] ? ' (on)' : ''}</button>`).join('')}</div><p class="muted" style="margin:2px 0">${I.events.filter(e => !e.st.ok && !I.ev[e.k]).map(e => e.name + ': ' + e.st.reason).join(' · ')}</p></div>`;
    h += '<div style="flex:1;min-width:280px"><h3>Your films</h3>' + (I.lib.length ? I.lib.map(L => `<div class="fz-row" style="flex-wrap:wrap"><span>${film(L)}${L.flop && L.found ? ' <b style="color:#ff6b7f">FLOP</b>' : ''}</span><span>hype${hype(L.hype)}${L.daysLeft} day${L.daysLeft > 1 ? 's' : ''} left</span></div><p class="muted" style="margin:0 0 4px">"${L.blurb}"</p>`).join('') : '<p class="muted">None.</p>');
    h += '<h3>The distributor is offering</h3>' + (I.offers.length ? I.offers.map(o => `<div class="fz-row" style="flex-wrap:wrap;align-items:center"><span>${film(o)}${o.hype >= 80 ? ' <b style="color:#ff6a45">BLOCKBUSTER</b>' : ''}</span><button data-lic="${o.id}" ${s.cash < o.cost ? 'disabled' : ''}>License ${money(o.cost)}</button></div><p class="muted" style="margin:0 0 4px">"${o.blurb}" · hype${hype(o.hype)} · runs ${o.days} days</p>`).join('') : '<p class="muted">New films in a day or two.</p>');
    h += `<h3>Popcorn stand</h3><div class="fz-row"><span>Popcorn</span><b>${I.snk}/${I.cap}</b></div><div class="fz-bar"><i style="width:${Math.round(I.snk / I.cap * 100)}%;background:${I.snk < Sim.CINEMA.restockAt ? '#ff6b7f' : '#62dba3'}"></i></div>
      <div class="fz-row" style="align-items:center"><span>Snack price</span><span><button data-pp="-1" aria-label="Lower the price">−</button> <b>${money(I.price)}</b> <button data-pp="1" aria-label="Raise the price">+</button></span></div>
      <div class="fz-tabs"><button data-restock ${I.snk >= I.cap ? 'disabled' : ''}>Restock ${Sim.CINEMA.lot} (${money(Sim.CINEMA.lot * Sim.CINEMA.unit)})</button><button data-butter ${I.butter ? 'disabled' : ''}>${I.butter ? 'Butter machine ✓' : 'Butter machine ' + money(Sim.CINEMA.butter)}</button></div>
      <p class="muted">Today: ${I.today.sold} tickets, ${I.today.snacks} popcorns${I.today.breaks ? ', ' + I.today.breaks + ' film breakdowns' : ''}. On now: ${I.staff.projectionist ? 'Projectionist ✓' : 'no Projectionist (films can stop)'}, ${I.staff.usher ? 'Usher ✓' : 'no Usher (room ' + (I.mess >= Sim.CINEMA.messy ? 'messy' : 'ok') + ')'}, ${I.staff.concession ? 'Concession Clerk ✓' : 'no Concession Clerk'}.</p></div></div>`;
    el.innerHTML = h; cash();
    const run = (r, okMsg) => { sfx(r.ok ? 'build' : 'bad'); msg(scr, r.ok ? okMsg : r.reason); boardDraw(scr); };
    el.querySelectorAll('[data-scr]').forEach(b => b.onclick = () => { const [k, f] = b.dataset.scr.split(':'); run(Sim.theaterSet(S(), scr.id, 'screen', { screen: +k, film: f || null }), f ? 'Screen ' + (+k + 1) + ' now plays ' + Sim.FILM[f].title + '.' : 'Screen ' + (+k + 1) + ' plays the most hyped film.'); });
    el.querySelectorAll('[data-lic]').forEach(b => b.onclick = () => run(Sim.licenseFilm(S(), b.dataset.lic), 'Licensed "' + Sim.FILM[b.dataset.lic].title + '". It plays from now.'));
    el.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => run(Sim.cinemaEvent(S(), scr.id, b.dataset.ev), Sim.CINEMA.events[b.dataset.ev] + ' is on!'));
    el.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => run(Sim.theaterSet(S(), scr.id, 'price', I.price + +b.dataset.pp), 'Snack price set.'));
    { const b = el.querySelector('[data-restock]'); if (b) b.onclick = () => { const r = Sim.theaterRestock(S(), scr.id); run(r, 'Restocked ' + (r.n || 0) + ' servings.'); }; }
    { const b = el.querySelector('[data-butter]'); if (b) b.onclick = () => run(Sim.theaterSet(S(), scr.id, 'butter'), 'Real butter! Popcorn sells better and the machine holds more.'); }
  }

  // ------------------------------------------------------------------ the frame, keys, events
  function frame(dt) {
    const p = P(); if (!p) return; ensureCard();
    if (cur) { if (!cur.el || !cur.el.isConnected || !p.modalOpen) { cur = null; const m = $('modal'); if (m && !p.modalOpen) m.classList.remove('fzfull'); } }
    if (cur) { try { if (cur.step) cur.step(dt); if (cur.draw && cur.cv) cur.draw(); } catch (e) { if (root.Crash) root.Crash.report(e, 'funzone'); else console.error(e); cur = null; } }
    else { const m = $('modal'); if (m && m.classList.contains('fzfull') && !(doc.querySelector && doc.querySelector('#modalcard .fz'))) { m.classList.remove('fzfull'); const mc = $('modalcard'); if (mc) mc.classList.remove('fzfull'); } }
    if (cardId) refreshCard(false);
  }
  if (root.addEventListener) root.addEventListener('keydown', (e) => { if (!cur || !cur.key) return; if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return; if (cur.key(e)) { e.preventDefault(); e.stopPropagation(); } });
  function onEvent(ev) {
    const p = P(); if (!p || ev.type !== 'fz') return; const ft = (t, col) => { try { p.floatText(ev.x, ev.y, t, col); } catch (e) { /* */ } };
    if (ev.k === 'fall') ft(ev.helped ? 'Oops! The guard helps them up' : 'A skater fell!', ev.helped ? '#9fd3ff' : '#ff9aa8');
    else if (ev.k === 'rink') ft(ev.ev === 'couples' ? '\u{1F491} Couples Skate!' : '\u{1F938} Limbo time!', '#ffd6ff');
    else if (ev.k === 'course') ft('Course: ' + ev.grade + ' (' + ev.q + ')', '#ffe08a');
    else if (ev.k === 'upgrade') ft('⬆ ' + ev.name, '#ffe08a');
    else if (ev.k === 'soldout') ft('SOLD OUT: ' + ev.title, '#ffd23f');
    else if (ev.k === 'comp') ft('\u{1F3B3} ' + (ev.name || 'They').split(' ')[0] + ' won a free game!', '#9fffc2');
    else if (ev.k === 'flop') ft('"' + ev.title + '" is a flop!', '#ff9aa8');
    else if (ev.k === 'cinema') ft('\u{1F3AC} ' + ev.name + '!', '#ffe08a');
  }
  const ownsSel = (sel) => { const s = S(); if (!s || !sel || sel.kind !== 'obj') return false; return isFz(s.objects.find(o => o.id === sel.id)); };
  const api = { ownsSel, inspectorHTML, wire, radialItems, tapped, hideCard, refreshCard, act, frame, onEvent, open: { designer, watch, pool, putt, drive, showtimes }, get cur() { return cur; }, closeScreen, actions, summary };
  root.FunZoneUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
