/* Lanternmoor: standing with ten groups, and jobs from every group.
   Built on Justin's gang respect (S.respect, G.respect): it is now kept per group (the Crown and the Watch, the
   townsfolk, the thieves' guild, and the six monster kinds) instead of per gang, so a choice in one realm follows you.
   - posts: each group in this realm has a banner post in its colour (map, minimap, big map). Walk up, press E / tap ✋.
   - jobs: data.js FJOBS, resolved for this realm by NAP.resolveJob. The card shows who goes up and who goes down.
   - after a quest: one short note in the message area ("🪓 Orc warbands: Friendly ↑ · 👑 the Watch ↓").
   - perks and penalties by rank (data.js PERKS): who attacks you, allies, war parties and night raids, shop prices,
     how fast notoriety fades, bounty riders, pickpockets, mounts at the posts, and extra gold.
   - the Standing page (☰ → Standing). The rules themselves are pure functions in progress.js (NAP). */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS, VT } = TC, hyp = Math.hypot, ui = G.ui;
const F = D.FACTIONS, $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const R = Math.random;
const kindOf = g => (D.GANGS[g] ? D.GANGS[g].kind : g);
G.std = g => NAP.std(G.S, kindOf(g));
G.rankOf = g => NAP.rank(G.std(g));
const perk = g => (D.PERKS[g] || {})[G.rankOf(g)] || '';
const night = () => { const h = G.tod != null ? G.tod : (G.S && G.S.tod) || 12; return h >= 20 || h < 5; };

/* ---------- the original respect calls now land on the group (a gang id becomes its kind) ---------- */
G.respect = (g, d) => NAP.respect(G.S, kindOf(g), d);
/* monsters hostile at Hostile and below (farther at Hated); at Friendly and up, members leave you alone */
G.clanHostile = (a, d) => { if (!a.gang) return false; const v = G.std(a.gang); return v <= -30 && d < (v <= -60 ? 420 : 300); };
G.clanFriend = a => a.gang && G.std(a.gang) >= 10;

/* ---------- posts ---------- */
const spotNear = (x, y) => { const f = G.free(x, y, 'foot'); return { x: f.x, y: f.y }; };
const placePosts = () => {
  const S = G.S, C = D.CITIES[S.city], L = [];
  for (const g of D.groupsIn(S.city)) {
    let o = null;
    if (g === 'crown') { const pl = G.placeOf && G.placeOf('police'); if (pl) o = { x: pl.out.x + 46, y: pl.out.y + 10 }; }
    else if (g === 'folk') { const pl = G.placeOf && G.placeOf('pizza'); if (pl) o = { x: pl.out.x - 46, y: pl.out.y + 10 }; }
    else if (g === 'thieves') { const pl = G.placeOf && (G.placeOf('tow') || G.placeOf('paint')); if (pl) o = { x: pl.out.x + 50, y: pl.out.y - 8 }; }
    else { const gid = C.gangs.find(k => D.GANGS[k].kind === g); if (gid) { const q = G.quad(gid); o = { x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2 }; } }
    if (!o) o = { x: G.P[0].x + 200 * (L.length + 1), y: G.P[0].y };
    let s = spotNear(o.x, o.y);
    for (let k = 0; k < 8 && L.some(q => hyp(q.x - s.x, q.y - s.y) < 90); k++) s = spotNear(o.x + 60 * (k + 1), o.y + 30 * k);
    L.push({ g, x: s.x, y: s.y });
  }
  /* Stage 1 (Andy: "you'd find these quests in taverns and halls scattered around the faction's territory"): two more
     places per group, a hall or tavern door in its own part of the realm (data.js HALLS). The post stays the first */
  try { addHalls(L); } catch (e) { }
  G.posts = L; G.postMounts = 0;
};
/* a building door inside rect r, clear of the other places: the front (south side) of a shop, house or hall */
const used = b => b.castle || b.cathedral || b.crypt || b.manor || b.sign || b.kind === 'special' || b.hall;
const doorIn = (r, L) => {
  const M = G.M; let best = null, bs = -1;
  for (const b of M.bld) {
    if (used(b) || b.cx < r.x0 + 60 || b.cx > r.x1 - 60 || b.cy < r.y0 + 60 || b.cy > r.y1 - 60) continue;
    const d0 = { x: b.cx, y: b.y + b.h + 16 }, f = G.free(d0.x, d0.y, 'foot'); if (hyp(f.x - d0.x, f.y - d0.y) > 30) continue;
    const near = Math.min(1e4, ...L.map(q => hyp(q.x - f.x, q.y - f.y)), ...(G.places || []).map(q => hyp(q.door.x - f.x, q.door.y - f.y) * 1.6));
    const sc = Math.min(near, 900) + (b.kind === 'shop' ? 120 : 0) + (b.cx * 7 + b.cy * 3) % 40;
    if (near > 150 && sc > bs) { bs = sc; best = { b, x: f.x, y: f.y }; }
  }
  return best;
};
const zoneR = z => { const q = G.zoneRect(z); return { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }; };
const zoneOfP = o => G.zoneAt(o.x, o.y);
const addHalls = L => {
  const S = G.S, C = D.CITIES[S.city], W = TC.W, dz = C.districts || [];
  for (const g of D.groupsIn(S.city)) {
    let rects = [];
    if (g === 'crown') { const c = G.M.castle, gt = G.gate(); rects = [c ? zoneR(G.zoneAt(c.cx, c.cy)) : zoneR(1), zoneR(G.zoneAt(gt.x, gt.y + 300))]; }
    else if (g === 'folk') { const t = G.placeOf('pizza'), fz = dz.findIndex(d => d && d.farm); rects = [t ? zoneR(zoneOfP(t.door)) : zoneR(5), zoneR(fz >= 0 ? fz : 3)]; }
    else if (g === 'thieves') { const a = G.placeOf('paint'), b = G.placeOf('tow') || G.placeOf('depot'); rects = [a ? zoneR(zoneOfP(a.door)) : zoneR(2), b ? zoneR(zoneOfP(b.door)) : zoneR(4)]; }
    else { const gids = C.gangs.filter(k => D.GANGS[k].kind === g); const q = G.quad(gids[0]); const mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2;
      rects = [{ x0: q.x0, y0: q.y0, x1: q.x1, y1: my }, { x0: q.x0, y0: my, x1: q.x1, y1: q.y1 }];
      if (gids[1]) { const q2 = G.quad(gids[1]); rects[1] = q2; } }
    (D.HALLS[g] || []).forEach((name, i) => {
      const r = rects[i % rects.length] || { x0: 0, y0: 0, x1: W, y1: W };
      let d = doorIn(r, L); if (!d) d = doorIn({ x0: 0, y0: 0, x1: W, y1: W }, L); if (!d) return;
      d.b.hall = 1; L.push({ g, x: d.x, y: d.y, hall: 1, name, b: d.b });
    });
  }
};
const _ec = G.enterCity; G.enterCity = (...a) => { _ec(...a); try { placePosts(); } catch (e) { G.posts = []; } G.raidT = 60; };
const nearPost = p => (G.posts || []).find(q => hyp(q.x - p.x, q.y - p.y) < 38);

/* ---------- each group's gear: arms at Friendly, a mount at Trusted (data.js GEAR), sold at its post and halls ---------- */
const GR = D.GEAR || {};
const gearName = it => it.w ? ((D.WEAP[it.w] || {}).ic || '') + ' ' + (D.WEAP[it.w] || {}).n : ((VT[it.t] || {}).emo || '🐎') + ' ' + it.n;
const gearOpen = (g, lvl) => G.std(g) >= (lvl === 'trusted' ? 30 : 10);
const gearLine = g => { const r = GR[g]; if (!r) return ''; return 'Gear: ' + ['friendly', 'trusted'].map(l => (gearOpen(g, l) ? '🔓 ' : '🔒 ') + gearName(r[l]).trim() + ' (' + (l === 'trusted' ? 'Trusted' : 'Friendly') + ')').join(' · ') + '.'; };
G.gearLine = gearLine;
const gearHtml = g => { const r = GR[g]; if (!r) return '';
  return `<div class="stand gearbox"><small>${F[g].crest} THEIR GEAR · YOU ARE ${esc(G.rankOf(g).toUpperCase())}</small>` + ['friendly', 'trusted'].map(l => { const it = r[l], on = gearOpen(g, l);
    return `<div class="gear${on ? '' : ' off'}"><span>${on ? '🔓' : '🔒'} ${esc(gearName(it))}</span>${on ? `<button class="b p" data-gear="${g}:${l}">Buy · ${it.price.toLocaleString()}</button>` : `<em>opens at ${l === 'trusted' ? 'Trusted' : 'Friendly'}</em>`}</div>`; }).join('') + (G.crewRow ? G.crewRow(g) : '') + '</div>'; };
G.buyGear = (g, l, at) => { const it = (GR[g] || {})[l], S = G.S, p = G.P[0]; if (!it || !gearOpen(g, l)) return false;
  if (it.w) return G.buyW(p, it.w, it.price);
  if (S.pts[S.city] < it.price) { G.msg('Not enough gold (' + it.price.toLocaleString() + ')', '#e0533d', 2); G.sfx.bad(); return false; }
  S.pts[S.city] -= it.price; const o = at || p, f = G.free(o.x + 44, o.y + 26, 'car'); const v = G.mkVeh(it.t, f.x, f.y, 0, { ai: 'park', col: it.col, owned: 1 }); v.gear = g;
  G.sfx.coin(); G.msg(it.n + ' is yours. It waits right by the door. Ride it into your hideout to keep it', '#7fbf5a', 4); if (G.set.autosave) G.save(true); return v; };
const bindGear = at => { document.querySelectorAll('#mcard [data-gear]').forEach(b => b.onclick = e => { e.stopPropagation(); G.audio(); const [g, l] = b.dataset.gear.split(':'); if (G.buyGear(g, l, at)) { b.textContent = '✓ Bought'; b.disabled = true; } });
  document.querySelectorAll('#mcard [data-crew]').forEach(b => b.onclick = e => { e.stopPropagation(); G.audio(); if (G.hireCrew && G.hireCrew(b.dataset.crew)) { b.textContent = '✓ Hired'; b.disabled = true; } }); };
G.bindGear = bindGear; G.gearHtml = gearHtml;

/* ---------- the job card ---------- */
const chip = (g, d) => { const f = F[g]; if (!f) return ''; return `<span class="stc ${d > 0 ? 'up' : 'dn'}" style="--c:${f.col}">${d > 0 ? '+' : '−'} ${f.crest} ${esc(f.n)}</span>`; };
G.standHtml = def => {
  if (!def || !def.giver && !def.fac) return '';
  const L = def.fac ? NAP.effects(def.fac, def.target, 15, 12) : NAP.effects(def.giver, def.target, 10, 10, true);
  return `<div class="stand"><small>STANDING</small><div>${L.map(([g, d]) => chip(g, d)).join('')}</div></div>`;
};
const css = document.createElement('style');
css.textContent = `.stand{margin:10px 0 2px}.stand small{display:block;font-size:11px;letter-spacing:.08em;color:var(--dim);font-weight:800;margin-bottom:4px}
.stc{display:inline-flex;align-items:center;gap:4px;margin:0 6px 6px 0;padding:4px 9px;border-radius:999px;font-size:13px;font-weight:700;border:1.5px solid var(--c);background:rgba(0,0,0,.25)}
.stc.up{color:#bfe8a0}.stc.dn{color:#f3a08e}
.strow{display:grid;grid-template-columns:34px 1fr;gap:4px 10px;align-items:center;padding:9px 4px;border-bottom:1px solid var(--line)}
.strow .cr{font-size:24px;text-align:center;grid-row:span 4}.strow .nm{display:flex;justify-content:space-between;gap:8px;font-weight:700}
.strow .nm b{white-space:nowrap}.strow .bar{position:relative;height:8px;border-radius:4px;background:#2a2118}.strow .bar i{position:absolute;top:0;bottom:0;border-radius:4px}
.strow .bar u{position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:#8a7a60}.strow .pk{font-size:12.5px;color:var(--dim)}
.gearbox .gear{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-top:1px solid var(--line);font-size:14px;font-weight:700}.gearbox .gear .b{padding:6px 12px;font-size:13px;min-height:0}
.gearbox .gear.off{color:var(--dim);font-weight:600}.gearbox .gear em{font-size:12px;font-style:normal;white-space:nowrap}.strow .gr{font-size:12px;color:#c9b98a}
.strow .cr small{display:block;font-size:9.5px;font-weight:800;letter-spacing:.06em;color:var(--acc);margin-top:-2px}
body.touch .keyhint{display:none}
/* the card's buttons stay in reach when the card scrolls (phones, landscape) */
#mcard>.row:last-child,#mcard>div>.row:last-child{position:sticky;bottom:-20px;margin:14px -20px -20px;padding:12px 20px;background:linear-gradient(180deg,rgba(30,22,14,.0),rgba(30,22,14,.97) 30%);z-index:2}`;
if (G.touchUI) document.body.classList.add('touch');
/* phones: card text says tap ✋ instead of press E */
const _open = ui.open; ui.open = (...a) => { const r = _open(...a); if (!G.touchUI) return r; const card = $("mcard"); if (!card) return r;
  /* every keyboard letter becomes its touch control (G.keysToTouch); the controls list on the help page keeps its keys */
  const K1 = { E: '✋', F: '★', J: '📜', H: '🐴', M: '🗺', I: '🎒', Tab: '🎒', Space: '⚔️' };
  const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (n.parentElement && n.parentElement.closest('[data-keys]')) continue; const t = n.nodeValue, pe = n.parentElement && n.parentElement.tagName;
    const u = (pe === 'B' || pe === 'KBD') && K1[t.trim()] ? K1[t.trim()] : G.keysToTouch(t); if (u !== t) n.nodeValue = u; } return r; };
document.head.appendChild(css);

const openPost = (p, post) => {
  const g = post.g, f = F[g], S = G.S;
  if (G.mission) { G.msg('Finish the current quest first', '#aaa', 1.5); return; }
  const job = NAP.nextJob(S, g);
  if (!job) { G.msg(f.n + ' have no work right now', '#aaa', 2); return; }
  const def = NAP.resolveJob(job, S.city);
  def.camp = def.steps.reduce((a, s) => a || s.camp, null);
  const rk = G.rankOf(g), pb = NAP.payBonus(NAP.std(S, g)); def.payStd = NAP.std(S, g);
  ui.brief({ def, icon: f.crest, kicker: (job.best ? 'BEST JOB · ' : '') + (def.type || 'JOB').toUpperCase(), title: def.title, from: f.who + ' · ' + (post.hall ? post.name : f.n), col: f.col, text: def.intro, pts: Math.round(def.pts * (1 + pb)), step: 'you are ' + rk + (pb ? ' (+' + Math.round(pb * 100) + '% pay)' : '') },
    () => { NAP.tookJob(S, g); G.startMission(def, 'fac'); }, () => { NAP.tookJob(S, g); });
  /* their gear, under the job */
  const card = $('mcard'), st = card && card.querySelector('.stand'); if (st) { st.insertAdjacentHTML('afterend', gearHtml(g)); bindGear(post); }
};
const _tu = G.tryUse; G.tryUse = p => { if (!p.veh && !p.room && G.mode === 'play') { const q = nearPost(p); if (q) { openPost(p, q); return; } } return _tu(p); };
G.openPost = g => { const q = (G.posts || []).find(o => o.g === g); if (q) openPost(G.P[0], q); };

/* the prompt by a post */
const _hud = ui.hud; ui.hud = () => { _hud(); const p = G.P[0], pr = $('prompt'); if (!p || !pr || p.veh || G.mission || G.mode !== 'play') return; const q = nearPost(p); if (!q) return;
  const t = (G.touchUI ? '<b>✋</b> ' : '<b>E</b> ') + 'jobs and gear' + (q.hall ? ': ' + esc(q.name) : ' from ' + esc(F[q.g].short)); pr._t = t; pr.style.display = 'block'; pr.innerHTML = t; };

/* ---------- after a quest: one short note ---------- */
const _cm = G.completeMission; G.completeMission = () => {
  const S = G.S, m = G.mission; G._qb = m && (m.g !== 'side' && m.g !== 'tutorial'); G._fb = m && m.g === 'fac' && m.def.fac ? NAP.payBonus(m.def.payStd != null ? m.def.payStd : NAP.std(S, m.def.fac)) : 0; _cm(); G._qb = 0; G._fb = 0;
  const L = (S.lastShift || []).filter(c => F[c.g]); S.lastShift = [];
  if (!L.length) return;
  const changed = L.filter(c => c.from !== c.to), show = (changed.length ? changed : L).slice(0, 3);
  const txt = show.map(c => `${F[c.g].crest} ${F[c.g].n}${c.from !== c.to ? ': ' + c.to : ''} ${c.d > 0 ? '↑' : '↓'}`).join(' · ');
  G.msg(txt, changed.some(c => c.d > 0) || !changed.length && L[0].d > 0 ? '#bfe8a0' : '#f3a08e', 4);
  if (!S.stdHelp) { S.stdHelp = 1; G.msg('Jobs make friends and enemies. ☰ → Standing shows where you stand.', '#f6e7b8', 5); }
};
/* +10% gold for each Champion clan (and a Champion thieves' guild) */
const _aw = G.award; G.award = (p, at, label) => _aw(G._qb ? p * (1 + NAP.goldBonus(G.S) + (G._fb || 0)) : p, at, label);

/* ---------- perks and penalties ---------- */
G.heatFade = () => { let k = 1; if (G.std('crown') >= 10) k *= 2; if (G.std('thieves') >= 10) k *= 1.25; return k; };
const _ah = G.addHeat; G.addHeat = h => {
  if (h > 0) { const c = G.std('crown'); if (c >= 30) h *= .5; if (c <= -30 && G.heat < 1) h = Math.max(h, 1.02 - G.heat); }
  _ah(h);
};
G.priceMul = () => NAP.priceMul(G.S);
const _bw = G.buyW; if (_bw) G.buyW = (p, k, price, o) => { if (G.priceMul() == null) { G.msg('🧺 The shopkeeper won\'t serve you. (Townsfolk: Hated)', '#e0533d', 2.5); G.sfx.bad(); return false; } return _bw(p, k, price, o); };

/* allies: Trusted clans' members near you join your fights */
const foes = () => G.actors.filter(a => !a.dead && (a.role === 'target' || a.role === 'ambush' || a.role === 'rampage' || a.beast || a.aggro && !G.clanFriend(a)));
let allyT = 0, raidT = 60, crimeT = 120;
const stepPerks = dt => {
  const S = G.S, p = G.P[0]; if (!S || !p || G.mode !== 'play' || p.room) return;
  allyT -= dt;
  if (allyT <= 0) { allyT = .25; const F0 = foes().filter(e => hyp(e.x - p.x, e.y - p.y) < 420);
    if (F0.length) for (const q of G.crit.concat(G.actors)) {
      if (!q.gang || q.dead || q.role === 'target' || q.role === 'ambush' || q.fight || G.std(q.gang) < 30 || hyp(q.x - p.x, q.y - p.y) > 320) continue;
      let e = null, ed = 1e9; for (const o of F0) { if (o.gang && kindOf(o.gang) === kindOf(q.gang)) continue; const d = hyp(o.x - q.x, o.y - q.y); if (d < ed) { ed = d; e = o; } }
      if (!e || ed > 260) continue;
      const a = Math.atan2(e.y - q.y, e.x - q.x); q.ang = a;
      if (ed > 34) { const s = Math.min(ed - 30, 30); const nx = q.x + Math.cos(a) * s, ny = q.y + Math.sin(a) * s; if (!G.solid(nx, ny, 'foot')) { q.x = nx; q.y = ny; } q.step = (q.step || 0) + 1.2; }
      else if ((q.acd = (q.acd || 0) - .25) <= 0) { q.acd = 1; G.hurtActor(e, 16, 'ally', a); G.text(q, q.allyT ? 'Bonk!' : 'With you!', '#bfe8a0'); q.allyT = 1; }
    } }
  /* war parties / night raids / bounty riders / pickpockets: never during a quest */
  if (G.mission) return;
  raidT -= dt; crimeT -= dt;
  if (raidT <= 0) { raidT = 100 + R() * 40;
    const C = D.CITIES[S.city];
    const hated = C.gangs.filter(g => G.std(g) <= -60 && (!F[kindOf(g)].night && kindOf(g) !== 'wolf' || night()));
    if (hated.length) { const g = hated[(R() * hated.length) | 0], k = kindOf(g);
      for (let i = 0; i < 3; i++) { const an = R() * 7, d = 300 + R() * 80; const a = G.mkActor('ambush', p.x + Math.cos(an) * d, p.y + Math.sin(an) * d, { gang: g, aggro: 1, wpn: i % 2 ? 'smg' : 'pistol' }); a.raid = 1; }
      G.msg(`${F[k].crest} ${k === 'vampire' ? 'A night raid' : k === 'wolf' ? 'The pack is hunting you' : 'A war party is hunting you'}! (${F[k].n}: Hated)`, '#e0533d', 3.5); }
    if (G.std('crown') <= -60 && G.heat < 1) { G.addHeat(1.2); G.msg('👑 Bounty riders are looking for you! (The Watch: Hated)', '#e0533d', 3); } }
  if (crimeT <= 0) { crimeT = 150 + R() * 60; const t = G.std('thieves');
    if (t <= -60 && G.heat < 1) { G.addHeat(1); G.msg('🗝️ The thieves tipped off the Watch about you!', '#e0533d', 3); }
    else if (t <= -30) { const lost = Math.min(300, Math.round(S.pts[S.city] * .05)); if (lost > 0) { S.pts[S.city] -= lost; G.msg('🗝️ A pickpocket lifted ' + lost + ' gold! (Thieves: Hostile)', '#e0533d', 3); } } }
  /* mounts that wait at a post */
  if (G.posts && !G.postMounts) { G.postMounts = 1;
    const give = (g, t, col) => { const q = G.posts.find(o => o.g === g); if (!q) return; const f = G.free(q.x + 40, q.y + 30, 'car'); G.mkVeh(t, f.x, f.y, 0, { ai: 'park', col }); };
    if (G.std('crown') >= 60) give('crown', 'super', '#f0f0f0');
    if (G.std('thieves') >= 30) give('thieves', 'sports', '#1c1a24'); }
};
const _up = G.update; G.update = dt => { _up(dt); stepPerks(dt); };

/* ---------- drawing: posts in the world, on the minimap and on the big map ---------- */
/* a hall or tavern: a hanging sign in the group's colour on an arm by the door, and a lit doorstep */
const drawHall = (c, q, t) => {
  const f = F[q.g], sw = Math.sin(t * 1.7 + q.y) * .12;
  if (!G.mission) { const k = (t * .8 + q.y * .001) % 1; c.save(); c.strokeStyle = f.col; c.globalAlpha = (1 - k) * .7; c.lineWidth = 2.5; c.beginPath(); c.arc(q.x, q.y, 12 + k * 24, 0, 7); c.stroke(); c.restore(); }
  c.save(); c.translate(q.x, q.y);
  c.fillStyle = 'rgba(255,210,120,.35)'; c.beginPath(); c.ellipse(0, -2, 16, 7, 0, 0, 7); c.fill();
  c.translate(18, 0); c.scale(1.3, 1.3);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(3, 4, 8, 4, 0, 0, 7); c.fill();
  c.fillStyle = '#5a3a1e'; c.strokeStyle = '#2a1a0c'; c.lineWidth = 1.2; c.fillRect(-1.8, -30, 3.6, 32); c.strokeRect(-1.8, -30, 3.6, 32); c.fillRect(-1.8, -30, 16, 3); c.strokeRect(-1.8, -30, 16, 3);
  c.save(); c.translate(9, -27); c.rotate(sw); c.strokeStyle = '#2a1a0c'; c.beginPath(); c.moveTo(-4, 0); c.lineTo(-4, 4); c.moveTo(4, 0); c.lineTo(4, 4); c.stroke();
  c.fillStyle = f.col; c.beginPath(); c.roundRect(-9, 4, 18, 15, 3); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-8, 5, 16, 3);
  c.font = '10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.crest, 0, 12); c.restore(); c.restore();
};
const drawPost = (c, q, t) => {
  if (q.hall) return drawHall(c, q, t);
  const f = F[q.g], sw = Math.sin(t * 2 + q.x) * .08;
  if (!G.mission) { const k = (t * .8 + q.x * .001) % 1; c.save(); c.strokeStyle = f.col; c.globalAlpha = (1 - k) * .8; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, 14 + k * 30, 0, 7); c.stroke(); c.restore(); }
  c.save(); c.translate(q.x, q.y); c.scale(1.5, 1.5);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(5, 5, 12, 6, 0, 0, 7); c.fill();
  c.fillStyle = '#5a3a1e'; c.strokeStyle = '#2a1a0c'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(-2.5, -30, 5, 34, 2); c.fill(); c.stroke();
  c.save(); c.translate(2, -28); c.rotate(sw); c.fillStyle = f.col; c.beginPath(); c.moveTo(0, 0); c.lineTo(22, 0); c.lineTo(22, 18); c.lineTo(11, 23); c.lineTo(0, 18); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, 0, 22, 4); c.font = '12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.crest, 11, 10); c.restore();
  c.fillStyle = '#d8b040'; c.beginPath(); c.arc(0, -31, 3, 0, 7); c.fill(); c.restore();
};
const _pr = G.drawProps; G.drawProps = (c, vis, t) => { _pr && _pr(c, vis, t); const p = G.P[0]; for (const q of G.posts || []) { if (!vis(q)) continue; drawPost(c, q, t);
  if (p && !G.mission && hyp(q.x - p.x, q.y - p.y) < 220) G.label(F[q.g].crest + ' ' + (q.hall ? q.name.toUpperCase() : F[q.g].n.toUpperCase()) + ' · JOBS', q.x, q.y - (q.hall ? 54 : 62), F[q.g].col, 'rgba(10,10,14,.88)', 10); } };
const _mx = G.miniExtra; G.miniExtra = (c, dot, t, sc, p) => { _mx && _mx(c, dot, t, sc, p); p = p || G.P[0]; if (!p) return; const k = sc / 2;
  for (const q of G.posts || []) { if (q.hall) continue; c.save(); c.translate(q.x / TS * 2, q.y / TS * 2); c.rotate(-p.cam.rot); c.scale(1 / k, 1 / k); c.fillStyle = F[q.g].col; c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.stroke(); c.font = '8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(F[q.g].crest, 0, 1); c.restore(); } };
const _mi = G.mapIcons; G.mapIcons = () => { const L = _mi(); for (const q of G.posts || []) L.push({ cat: 'story', x: q.x, y: q.y, ic: F[q.g].crest, label: (q.hall ? q.name + ' (' + F[q.g].short + ')' : F[q.g].n) + ' · jobs', desc: 'You are ' + G.rankOf(q.g) + '. ' + perk(q.g) + '. ' + gearLine(q.g) + ' Walk up, press E (or tap ✋).', col: F[q.g].col, imp: q.hall ? 0 : 1 }); return L; };

/* ---------- the Standing page ----------
   Dec 18, 2026 (suggestion #10): every group shows its reward ladder, so you can see what gets better as standing rises:
   Friendly, Trusted and Champion, each with its perk, the extra pay on that group's jobs (NAP.payBonus), its gear and crew,
   ticked when reached or with the points still to go. */
const LADDER = [[10, 'Friendly'], [30, 'Trusted'], [60, 'Champion']];
const ladder = (g, v) => '<div class="lad">' + LADDER.map(([lo, rk]) => { const ok = v >= lo, gear = GR[g] ? (rk === 'Friendly' ? gearName(GR[g].friendly) : rk === 'Trusted' ? gearName(GR[g].trusted) : '') : '';
  const bits = [(D.PERKS[g] || {})[rk] || '', 'jobs pay +' + Math.round(NAP.payBonus(lo) * 100) + '%', gear ? String(gear).trim() + ' for sale' : '', rk === 'Trusted' && D.CREW && D.CREW[g] ? 'a companion to hire' : ''].filter(Boolean);
  return `<div class="${ok ? 'on' : ''}"><i>${ok ? '✓' : '🔒'}</i><b>${rk}</b><span>${esc(bits.join(' · '))}${ok ? '' : ` <em>(${lo - v} to go)</em>`}</span></div>`; }).join('') + '</div>';
/* at a glance: every group, its rank and a small bar, in one block at the top; tap one for its ladder */
const summary = (S, here) => '<div class="stsum">' + Object.keys(F).sort((a, b) => here.includes(b) - here.includes(a)).map(g => { const v = NAP.std(S, g), col = v < -9 ? '#e0533d' : v > 9 ? '#7fbf5a' : '#b8a890';
  return `<a href="#st-${g}" class="${here.includes(g) ? 'here' : ''}"><span>${F[g].crest}</span><b>${esc(String(F[g].short || F[g].n).replace(/^the /i, '').replace(/^\w/, c => c.toUpperCase()))}</b><i style="color:${col}">${NAP.rank(v)}</i><u><s style="left:${v < 0 ? 50 + v / 2 : 50}%;width:${Math.abs(v) / 2}%;background:${col}"></s></u></a>`; }).join('') + '</div>';
const ladCss = document.createElement('style'); ladCss.textContent = `.strow .lad{grid-column:2;display:grid;gap:3px;margin-top:4px}.strow .lad div{display:grid;grid-template-columns:18px 74px 1fr;gap:6px;font-size:12.5px;line-height:1.3;color:var(--dim);align-items:start}.strow .lad div.on{color:#bfe8a0}.strow .lad b{font-weight:800}.strow .lad em{font-style:normal;color:#c9b98a}.strow .lad i{font-style:normal;text-align:center}.strow .cr{grid-row:span 6!important;align-self:start}
.stsum{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:4px 0 10px}.stsum a{display:grid;grid-template-columns:28px 1fr;grid-template-rows:auto auto 6px;gap:2px 6px;align-items:center;padding:7px 9px;border-radius:10px;background:rgba(0,0,0,.25);border:1px solid #4a3a26;color:var(--ink);text-decoration:none;min-height:44px;box-sizing:border-box}
.stsum a.here{border-color:rgba(240,192,64,.55)}.stsum span{font-size:20px;grid-row:span 3}.stsum b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stsum i{font-style:normal;font-size:12px;font-weight:800}.stsum u{grid-column:2;position:relative;height:5px;border-radius:3px;background:#2a2118}.stsum s{position:absolute;top:0;bottom:0;border-radius:3px}
@media (min-width:700px){.stsum{grid-template-columns:repeat(5,1fr)}}`; document.head.appendChild(ladCss);
ui.standing = back => {
  const S = G.S, here = D.groupsIn(S.city);
  const rows = Object.keys(F).sort((a, b) => here.includes(b) - here.includes(a)).map(g => { const f = F[g], v = NAP.std(S, g), rk = NAP.rank(v), col = v < -9 ? '#e0533d' : v > 9 ? '#7fbf5a' : '#b8a890';
    return `<div class="strow" id="st-${g}"><div class="cr">${f.crest}${here.includes(g) ? '<small>HERE</small>' : ''}</div><div class="nm"><span>${esc(f.n)}</span><b style="color:${col}">${rk}</b></div>
      <div class="bar"><u></u><i style="left:${v < 0 ? 50 + v / 2 : 50}%;width:${Math.abs(v) / 2}%;background:${col}"></i></div><div class="pk">Now: ${esc((D.PERKS[g] || {})[rk] || '')}</div>${ladder(g, v)}</div>`; }).join('');
  ui.dismissable = 1;
  ui.open(`<h2>Standing</h2><p class="sub">Every job raises the group that gives it and lowers its rivals. The higher you stand, the better they treat you: each rank below opens more. Story quests and the dragons stay open whatever your standing.</p>${summary(S, here)}<div>${rows}</div>
    <p class="sub" style="margin-top:10px">Rivals: ${D.RIVALS.map(([a, b]) => F[a].crest + ' vs ' + F[b].crest).join(' · ')}</p><div class="row">${back ? '<button class="b" id="bk">◀ Back</button>' : ''}<button class="b p" id="cl">Close</button></div>`);
  const b1 = $('bk'); if (b1) b1.onclick = () => ui.drawer(); $('cl').onclick = () => ui.close();
};
})();
