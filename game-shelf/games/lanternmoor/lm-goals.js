/* Lanternmoor (Dec 18, 2026): your goal for this game, and the Side quests page. From the arcade suggestion box:
   - #11 "Offer a choice of main objectives at new-game start (only one active per playthrough)": a new game asks once
     which goal this playthrough is for. The choice is kept in the save (S.goal) and can't change until a new game:
       ★ The Great Lantern  the main quest through the five realms (the default, and what older saves keep)
       👑 Free the Five Realms  Justin's original Neon Asphalt goal: fill every realm's gold bar
       🐉 Dragon Slayer  beat the five dragons (each realm's dragon opens after 2 quests there)
     The quest line, the arrow and the Quest log follow the chosen goal; the other two stay open as things to do, and the
     game is won (the shelf's score pad hears it) when the goal is met.
   - #11 "Add a place to view current side quests": ☰ → Side quests lists the quest you are on, the passers-by and cart
     drivers waiting for you, the teal bells, the shops with work and each group's next job, with Show me on every row.
   The rules stay in progress.js (NAP); this file only reads the save. */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS } = TC, hyp = Math.hypot, ui = G.ui;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
const GOLD = '#f0c040', TEAL = '#4cc4b4', RED = '#e0784a';
const zname = (x, y) => { const L = G.city && G.city.districts, z = G.zoneAt ? G.zoneAt(x, y) : -1; return L && L[z] ? L[z].n : 'town'; };

const GOALS = {
  lantern: { icon: '★', n: 'The Great Lantern', col: GOLD, pick: 'The main quest through all five realms: five people in each, then its dragon. Light the Lantern to win.' },
  crowns: { icon: '👑', n: 'Free the Five Realms', col: '#7fbf5a', pick: 'Justin\'s original goal: earn gold with quests and jobs until all five realms are free.' },
  dragons: { icon: '🐉', n: 'Dragon Slayer', col: RED, pick: 'Beat all five dragons. A realm\'s dragon opens after any 2 quests there.' }
};
G.GOALS = GOALS;
const goal = () => (G.S && GOALS[G.S.goal] ? G.S.goal : 'lantern');
G.goal = goal;
const dragonsBeaten = S => D.CITIES.filter(C => S.heists && S.heists[C.id]).length;
/* where you stand on your goal: one line for the Quest log, the ☰ tile and the end card */
G.goalInfo = () => { const S = G.S; if (!S) return null; const k = goal(), g = GOALS[k];
  if (k === 'lantern') { const mm = NAP.main(S); return { k, icon: g.icon, n: g.n, col: g.col, line: 'Main quest ' + mm.done + ' of ' + mm.total + ' steps · chapter ' + (S.city + 1) + ' is ' + D.CITIES[S.city].n, done: mm.complete }; }
  if (k === 'crowns') return { k, icon: g.icon, n: g.n, col: g.col, line: S.cleared.length + ' of 5 realms free · ' + D.CITIES[S.city].n + ': ' + fmt(S.pts[S.city]) + ' / ' + fmt(D.CITIES[S.city].target) + ' gold', done: S.cleared.length >= 5 };
  const n = dragonsBeaten(S); return { k, icon: g.icon, n: g.n, col: g.col, line: n + ' of 5 dragons beaten' + (S.heists[D.CITIES[S.city].id] ? '' : ' · ' + D.DRAGONS[D.CITIES[S.city].dragon].n + ' is here'), done: n >= 5 }; };

/* ---------- choosing at the start of a new game ---------- */
let asking = 0;
const chooser = () => { asking = 1; ui.dismissable = 0;
  const card = k => { const g = GOALS[k]; return `<button class="tile gl-pick" data-g="${k}" style="border-color:${g.col}"><span class="t" style="color:${g.col}">${g.icon} ${esc(g.n)}</span><span class="d">${esc(g.pick)}</span></button>`; };
  ui.open(`<h2>Choose your quest</h2><p class="sub">One goal for this whole game. You can still do everything else; this is how you win. To try another goal, start a new game.</p><div class="grid gl-grid">${Object.keys(GOALS).map(card).join('')}</div>`);
  $('mcard').querySelectorAll('[data-g]').forEach(b => b.onclick = e => { e.stopPropagation(); G.audio && G.audio(); const k = b.dataset.g; G.S.goal = k; asking = 0; ui.close();
    G.msg(GOALS[k].icon + ' Your goal: ' + GOALS[k].n + '. The top line always shows the next step.', GOALS[k].col, 5); if (G.set && G.set.autosave) G.save(true); }); };
G.chooseGoal = chooser;
/* asked before anything else opens (the tour and the tutorial wait until it is closed) */
const _up = G.update; G.update = dt => { const S = G.S;
  if (!asking && G.mode === 'play' && S && !S.goal && !ui.isOpen()) { if (G.two || S.done > 0 || S.mis && Object.keys(S.mis).length) S.goal = 'lantern'; /* old saves and split screen keep the Lantern */ else chooser(); }
  _up(dt); checkWin(); };

/* ---------- the next goal: the arrow and the quest line follow the chosen goal ---------- */
const workNear = p => { const L = G.jobGivers ? G.jobGivers(p) : []; return L[0] || null; };
const _ng = G.nextGoal; G.nextGoal = p => {
  p = p || G.P[0]; const S = G.S, k = goal(); if (k === 'lantern' || !S || !p || !G.M) return _ng(p);
  const C = D.CITIES[S.city], left = C.target - S.pts[S.city];
  const roadTo = ci => { const gt = (G.nearestGate && G.nearestGate(p)) || G.hwy; return gt ? { x: gt.x, y: gt.y, col: GOALS[k].col, main: 1, head: 'GOAL', label: 'The King\'s Road', txt: GOALS[k].icon + ' Ride the King\'s Road to ' + D.CITIES[ci].n + ': stop at a road gate', travel: ci } : null; };
  const work = why => { const J = workNear(p); return J ? { x: J.x, y: J.y, col: J.col, head: 'GOAL', label: J.label, txt: why + '. Nearest work: ' + String(J.label).replace(/^[^A-Za-z★]+\s/, ''), job: 1 } : null; };
  if (k === 'crowns') {
    if (!S.cleared.includes(S.city)) return work('👑 Free ' + C.n + ': ' + fmt(left) + ' gold to go') || _ng(p);
    const nx = S.unlocked.find(i => !S.cleared.includes(i)); if (nx != null) return roadTo(nx) || _ng(p);
    return _ng(p); }
  /* dragons */
  if (!S.heists[C.id]) { const dr = D.DRAGONS[C.dragon];
    if (NAP.heistReady(S)) { const h = G.placeOf && G.placeOf('garage'); if (h) return { x: h.out.x, y: h.out.y - 14, col: RED, main: 1, head: 'GOAL', label: '🐉 ' + dr.n, txt: '🐉 ' + dr.n + ' is waiting: the Grand Quest Map in your hideout' }; }
    const need = Math.max(0, NAP.heistNeed - (S.doneCity[S.city] || 0)), n = _ng(p);
    if (n) return Object.assign({}, n, { head: 'GOAL', txt: '🐉 Do ' + need + ' more quest' + (need === 1 ? '' : 's') + ' here to find ' + dr.n + '. Next: ' + String(n.txt).replace(/^★ /, '') }); return null; }
  const nx = S.unlocked.find(i => !S.heists[D.CITIES[i].id]); if (nx != null && nx !== S.city) return roadTo(nx) || _ng(p);
  return work('🐉 Earn ' + fmt(Math.max(0, left)) + ' gold to free ' + C.n + ' and open the next realm\'s dragon') || _ng(p);
};

/* ---------- winning: once, when the goal is met ---------- */
const checkWin = () => { const S = G.S; if (!S || S.won || G.mode !== 'play' || ui.isOpen() || G.mission || G.bigT) return; const gi = G.goalInfo(); if (!gi || !gi.done) return;
  S.won = gi.k; if (gi.k !== 'lantern' && G.postResult) G.postResult(true);
  if (gi.k === 'lantern') return; /* the Lantern's own ending card (shelf.js) already plays */
  G.sfx && G.sfx.good && G.sfx.good(); ui.dismissable = 1;
  ui.open(`<div style="text-align:center"><div style="font-size:54px">${gi.icon}</div><h2>${esc(gi.n)}: done!</h2><p>${gi.k === 'crowns' ? 'All five realms are free. Their banners fly from Thornwick to Frosthollow.' : 'Five dragons beaten. Bards in every realm will sing about this for a hundred years.'}</p><p class="sub">You won this game. Keep riding: every realm still has jobs, races and leaps.</p></div><div class="row"><button class="b p" id="ok">Keep riding</button></div>`);
  $('ok').onclick = e => { e.stopPropagation(); ui.close(); }; if (G.set && G.set.autosave) G.save(true); };

/* ---------- ☰ → Side quests ---------- */
const row = (icon, title, sub, btn, col) => `<div class="ql-it"${col ? ` style="border-left-color:${col}"` : ''}><span class="ql-ic">${icon}</span><span class="ql-tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${btn || ''}</div>`;
ui.sidequests = back => {
  const S = G.S, p = G.P[0], C = D.CITIES[S.city], targets = [];
  const show = (o, label, col) => { targets.push({ o, label, col }); return `<button class="b p ql-go" data-show="${targets.length - 1}">Show me</button>`; };
  const dist = o => p ? M5(hyp(o.x - p.x, o.y - p.y)) + ' m' : '';
  let h = `<h2>🗒 Side quests</h2><p class="sub">Paid work in ${esc(C.n)}, nearest first. Side quests never change the main quest.</p>`;
  const m = G.mission;
  if (m && m.step && (m.g === 'side' || m.g === 'shop' || m.g === 'fac')) h += `<div class="actv ql-now"><div class="lbl">NOW · ${m.g === 'fac' ? 'GROUP JOB' : 'SIDE QUEST'}</div><b style="font-size:17px">${esc(m.def.title)}</b><p style="margin:6px 0">▶ ${esc(G.keysToTouch ? G.keysToTouch(m.step.txt) : m.step.txt)}</p><div class="ql-row"><button class="b p" id="sqGo">Show me</button></div></div>`;
  const all = G.jobGivers ? G.jobGivers(p) : [];
  const sec = (t, L, empty) => { h += `<h3 class="ql-h">${t} <small>${L.length}</small></h3>` + (L.length ? L.join('') : `<p class="sub">${empty}</p>`); };
  sec('People waiting for you', all.filter(o => o.kind === 'wave').map(o => row(o.icon || '👋', esc(String(o.label).replace(/^\S+\s/, '')), esc((o.desc || '') + ' · ' + dist(o)), show(o, o.label, TEAL), TEAL)), 'Nobody right now. Passers-by and cart drivers wave you over now and then (a teal "!").');
  sec('Teal bells', all.filter(o => o.kind === 'side').map(o => row('🔔', 'Side job bell', esc(zname(o.x, o.y) + ' · ' + dist(o)), show(o, 'Side job bell', TEAL), TEAL)), 'No teal bell is ringing right now.');
  sec('Shops with work', all.filter(o => o.kind === 'shop').map(o => row(o.icon || '🔨', esc(String(o.label).replace(/^\S+\s/, '')), esc((o.desc || '') + ' · ' + dist(o)), show(o, o.label, TEAL), TEAL)), 'No shop has work right now.');
  const grp = all.filter(o => o.kind === 'group').map(o => { const f = D.FACTIONS[o.g], j = NAP.nextJob(S, o.g), pb = NAP.payBonus(NAP.std(S, o.g));
    return row(f.crest, esc(f.n) + ' <em class="ql-rk">' + esc(G.rankOf ? G.rankOf(o.g) : '') + '</em>', esc((j ? NAP.resolveJob(j, S.city).title : 'No work right now') + (pb ? ' · +' + Math.round(pb * 100) + '% pay' : '') + ' · ' + dist(o)), show(o, o.label, f.col), f.col); });
  sec('Group jobs', grp, 'No group has a post here.');
  h += `<div class="row ql-foot">${back ? '<button class="b" id="sqBk">◀ Back</button>' : ''}<button class="b" id="sqStd">👑 Standing</button><button class="b p" id="sqCl">Close</button></div>`;
  ui.dismissable = 1; ui.open(h);
  const card = $('mcard'), on = (sel, fn) => card.querySelectorAll(sel).forEach(el => el.onclick = e => { e.stopPropagation(); G.audio && G.audio(); fn(el); });
  on('[data-show]', el => { const t = targets[+el.dataset.show]; if (t) G.showMe(t.o, t.label, t.col); });
  on('#sqGo', () => { G.pin = null; ui.close(); }); on('#sqBk', () => ui.drawer()); on('#sqCl', () => ui.close()); on('#sqStd', () => ui.standing && ui.standing(1));
};
/* ☰: Side quests right after the Quest log, and your goal on the Quest log tile */
const _dr = ui.drawer; ui.drawer = page => { _dr(page); if (page) return; const gr = $('mcard') && $('mcard').querySelector('.grid'); if (!gr) return;
  const n = (G.jobGivers ? G.jobGivers(G.P[0]) : []).filter(o => o.kind !== 'group').length;
  const b = document.createElement('button'); b.className = 'tile'; b.style.borderColor = TEAL;
  b.innerHTML = `<span class="t">🗒 Side quests</span><span class="d">${n ? n + ' open: people waiting, teal bells, shops' : 'Teal bells, shops, passers-by, group jobs'}</span><span class="k" style="color:${TEAL}">Paid work, with Show me</span>`;
  b.onclick = e => { e.stopPropagation(); G.audio && G.audio(); ui.sidequests(1); };
  const ql = gr.querySelector('.ql-tile'); if (ql && ql.nextSibling) gr.insertBefore(b, ql.nextSibling); else gr.appendChild(b);
  const gi = G.goalInfo(); if (ql && gi) { const k = ql.querySelector('.k'); if (k) k.textContent = gi.icon + ' Goal: ' + gi.n; } };
const css = document.createElement('style');
css.textContent = `.gl-grid{grid-template-columns:1fr!important;gap:10px!important}.gl-pick{min-height:0!important;padding:14px 16px!important;border-width:2px!important}.gl-pick .t{font-size:18px!important}.gl-pick .d{font-size:14px!important;line-height:1.4!important}
@media (min-width:700px){.gl-grid{grid-template-columns:1fr 1fr 1fr!important}}`;
document.head.appendChild(css);
})();
