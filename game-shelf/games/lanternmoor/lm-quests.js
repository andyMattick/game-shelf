/* Lanternmoor Stage 1 (Dec 10, 2026): clear missions, and the main quest that runs through all five realms.
   Andy: "The missions should be more clear. Once I do something, I should see where the next things are." and
   "A main objective that travels through all five kingdoms, and in each city you have to do like 5 objectives".
   - the main quest, The Great Lantern (data.js MAIN, progress read by NAP.main): five objectives a realm, each posted
     on a notice board in its own district. The same objective is also handed out by the town crier, a passer-by who
     waves you over, the tavern keeper and the gold quest bell of its clan
   - after every step and every quest: one short "Done" card that already says what is next and how far, with the
     arrow and the minimap marker pointing at it in the same frame. Between quests the arrow points at the next main
     objective (or where to go for it), and the minimap shows the nearest one or two job givers, smaller, in their colours
   - ☰ → Quest log: the quest you are on and its steps, the main quest chapter, open jobs by group, side jobs and the
     realm's other story bells, each with a "Show me" button that sets the arrow
   - a small chapter tab under the quest line: "★ Realm 2 of 5 · Saltmere · 3 of 5"
   Dec 18, 2026 (suggestions #10 and #14, one root cause): the same main objective was handed out by five people at
   once (notice board, crier, tavern keeper, a waving passer-by, the clan's gold bell), so a passer-by's "quest" was
   the main quest again, and the gold bells looked like a second main quest. Now each main objective has ONE giver, a
   named person at a place (the clan's patron at its notice board, in its own district; Sir Orla at the Grand Quest Map
   for the dragon), and when you finish one the next comes from the next person and place. The crier and the tavern
   keeper only tell you where that person is; passers-by give only their own jobs (lm-town.js); a gold bell whose next
   quest belongs to the main quest sends you to its giver. The dragon is the main quest's last step in each realm. */
(() => {
const G = window.G, D = G.D, NAP = window.NAP, TC = G.TC, { TS, VT } = TC, hyp = Math.hypot, ui = G.ui;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
const GOLD = '#f0c040', TEAL = '#4cc4b4', GREEN = '#7fbf5a';
const CRIERS = ['Crier Hobbs', 'Crier Nell', 'Crier Bram', 'Crier Yusuf', 'Crier Sigrid'];
const zname = z => { const L = G.city && G.city.districts; return L && L[z] ? L[z].n : 'town'; };

/* ---------- the main quest: what, where, how far ---------- */
const defOf = (ci, o) => o.q === 'dragon' ? D.HEISTS[D.CITIES[ci].id] : (D.STORY[o.q[0]] || [])[o.q[1]];
G.mainDef = x => x && defOf(x.ci, x.o);
const chapterTag = (ci, k) => `Realm ${ci + 1} of 5 · ${D.CITIES[ci].n} · ${k + 1} of 5`;
G.chapterTag = chapterTag;
/* the objective to do here, or null */
G.mainHere = () => (G.S ? NAP.mainHere(G.S) : null);
/* is this quest (def, g) an objective of this realm's chapter? returns its index or -1 */
const mainIndex = (def, g) => { if (!G.S) return -1; const ch = D.MAIN.chapters[G.S.city]; if (!ch) return -1;
  return ch.obj.findIndex(o => o.q === 'dragon' ? g === 'heist' && def === D.HEISTS[D.CITIES[G.S.city].id] : o.q[0] === g && D.STORY[g][o.q[1]] === def); };
G.mainIndex = mainIndex;

/* where the current objective can be picked up (outdoors): its notice board, the crier, its clan's gold bell, and a
   passer-by if one is waving. Each: {x, y, kind, where} */
let MP = { boards: [], crier: null, wave: null };
G.mainSpots = () => MP;
const placeMain = () => {
  const S = G.S, ch = D.MAIN.chapters[S.city]; MP = { boards: [], crier: null, wave: null }; if (!ch || !G.M) return;
  const taken = [].concat((G.posts || []).map(q => ({ x: q.x, y: q.y })), (G.M.phones || []), (G.places || []).map(q => q.door));
  const okAt = (f, gap) => !G.solid(f.x, f.y, 'foot') && taken.every(o => hyp(o.x - f.x, o.y - f.y) > gap);
  const spotIn = z => { const r = G.zoneRect(z);
    for (const rad of [0, 120, 240, 380, 520]) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + z, x = r.cx + Math.cos(a) * rad, y = r.cy + Math.sin(a) * rad * .8;
      if (x < r.x0 + 40 || x > r.x1 - 40 || y < r.y0 + 40 || y > r.y1 - 40) continue; const road = G.nearestRoad(x, y, 0, 260); if (!road) continue;
      const f = G.free(road.x + 46, road.y + 46, 'foot'); if (G.zoneAt(f.x, f.y) === z && okAt(f, 70)) { taken.push(f); return f; } }
    const f = G.free(r.cx, r.cy, 'foot'); taken.push(f); return f; };
  ch.obj.forEach((o, k) => { const f = spotIn(o.z); MP.boards.push({ k, z: o.z, x: f.x, y: f.y }); });
  /* the crier: in the square by the tavern */
  const tv = G.placeOf && G.placeOf('pizza'); let c = null;
  if (tv) for (const [dx, dy] of [[110, 30], [-110, 30], [130, 70], [-130, 70], [0, 110]]) { const f = G.free(tv.out.x + dx, tv.out.y + dy, 'foot'); if (okAt(f, 60)) { c = f; break; } }
  if (!c) c = spotIn(5); taken.push(c); MP.crier = { x: c.x, y: c.y, name: CRIERS[S.city % CRIERS.length] };
};
const _ec = G.enterCity; G.enterCity = (...a) => { _ec(...a); try { placeMain(); } catch (e) { MP = { boards: [], crier: null, wave: null }; } G.pin = null; G.storyPending = null; };
if (G.M && G.S) try { placeMain(); } catch (e) {}

/* the one person who hands out a main objective, and where (#10/#14) */
const shortName = s => String(s || '').split(/,| of the | of /)[0].trim();
G.mainGiver = mo => { mo = mo || G.mainHere(); if (!mo) return null;
  if (mo.o.q === 'dragon') { const h = G.placeOf && G.placeOf('garage'); return h ? { x: h.out.x, y: h.out.y - 14, kind: 'hideout', name: 'Sir Orla', full: 'Sir Orla, at the Grand Quest Map in your hideout', where: 'the Grand Quest Map in your hideout' } : null; }
  const b = MP.boards.find(q => q.k === mo.k); if (!b) return null; const full = D.GANGS[mo.o.q[0]].patron;
  return { x: b.x, y: b.y, kind: 'board', name: shortName(full), full, where: shortName(full) + ' in ' + zname(b.z), z: b.z }; };
const bellOf = g => { if (!G.M) return null; const i = G.gangsHere().indexOf(g); if (i < 0 || !G.M.phones[i] || !G.ringing(i)) return null; return G.M.phones[i]; };
/* pickups for the current objective, nearest first */
G.mainPickups = p => {
  const mo = G.mainHere(); if (!mo || !G.M) return [];
  const gv = G.mainGiver(mo); return gv ? [gv] : [];
};

/* ---------- the next thing to do when no quest is running (never nothing) ---------- */
const jobGivers = p => {
  p = p || G.P[0]; const L = [];
  if (!G.M || !p) return L;
  for (const i in (G.teal || {})) { const q = G.M.phones[i]; if (q && G.tealRinging && G.tealRinging(+i)) L.push({ x: q.x, y: q.y, col: TEAL, label: 'Side job bell', kind: 'side' }); }
  const seen = {}; for (const q of (G.posts || []).slice().sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))) { if (seen[q.g]) continue; seen[q.g] = 1; const f = D.FACTIONS[q.g]; L.push({ x: q.x, y: q.y, col: f.col, label: f.crest + ' ' + (q.hall ? q.name : f.n) + ' · jobs', kind: 'group', g: q.g }); }
  if (G.sideGivers) for (const s of G.sideGivers(p)) L.push(s);
  L.forEach(o => { o.d = hyp(o.x - p.x, o.y - p.y); }); L.sort((a, b) => a.d - b.d);
  return L;
};
G.jobGivers = jobGivers;
const strip = t => String(t).replace(/^[^A-Za-z★]+\s/, '');
const SHORT = { board: w => 'see ' + w.name + ' in ' + zname(G.zoneAt(w.x, w.y)), hideout: () => 'see Sir Orla at the Grand Quest Map, in your hideout' };
G.nextGoal = p => {
  p = p || G.P[0]; const S = G.S; if (!S || !p || !G.M) return null;
  const mo = G.mainHere();
  if (mo) { const L = G.mainPickups(p), def = defOf(mo.ci, mo.o), w = L[0];
    if (w) return { x: w.x, y: w.y, col: GOLD, main: 1, k: mo.k, head: 'MAIN ' + (mo.k + 1) + '/5', label: '★ ' + def.title,
      txt: '★ ' + def.title + ': ' + SHORT[w.kind](w) }; }
  const mm = NAP.main(S), C = D.CITIES[S.city];
  if (!mm.complete) {
    const nx = mm.chapters.find(ch => !ch.complete);
    if (nx && nx.ci !== S.city && S.unlocked.includes(nx.ci) && G.hwy) { const gt = (G.nearestGate && G.nearestGate(p)) || G.hwy; return { x: gt.x, y: gt.y, col: GOLD, main: 1, k: nx.next.k, head: 'MAIN', label: 'The King\'s Road',
      txt: '★ Ride the King\'s Road to ' + D.CITIES[nx.ci].n + ' (chapter ' + (nx.ci + 1) + '): stop at a road gate', travel: nx.ci }; }
    if (nx && !S.unlocked.includes(nx.ci)) { const left = C.target - S.pts[S.city], J = jobGivers(p)[0];
      const why = left > 0 ? 'Earn ' + fmt(left) + ' more gold to free ' + C.n + ' and open ' + D.CITIES[nx.ci].n : 'Free a realm to open ' + D.CITIES[nx.ci].n;
      if (J) return { x: J.x, y: J.y, col: J.col, head: 'GOLD', label: J.label, txt: why + '. Nearest work: ' + strip(J.label), job: 1 };
      return { x: G.hwy.x, y: G.hwy.y, col: GOLD, head: 'GOLD', label: why, txt: why }; } }
  /* main quest done here: the realm's other story bells, then work */
  let b = null, bd = 1e9; G.M.phones.forEach((ph, i) => { if (i < 3 && G.ringing(i)) { const d = hyp(ph.x - p.x, ph.y - p.y); if (d < bd) { bd = d; b = ph; } } });
  if (b) return { x: b.x, y: b.y, col: GOLD, head: 'STORY', label: 'Story quest bell', txt: '🔔 A story quest bell is ringing in ' + zname(G.zoneAt(b.x, b.y)) };
  const J = jobGivers(p)[0], left = C.target - S.pts[S.city];
  if (J) return { x: J.x, y: J.y, col: J.col, head: left > 0 && !S.cleared.includes(S.city) ? 'GOLD' : 'NEXT', label: J.label, txt: (left > 0 && !S.cleared.includes(S.city) ? 'Earn ' + fmt(left) + ' more gold to free ' + C.n + '. Nearest work: ' : 'Work for gold: ') + strip(J.label), job: 1 };
  return null;
};

/* ---------- "Show me": a pinned arrow (from the Quest log), until you get there ---------- */
G.pin = null;
G.showMe = (o, label, col) => { G.pin = { x: o.x, y: o.y, label, col: col || '#7ec4e0' }; G.gps = null; ui.close(); G.msg('➜ Arrow: ' + label, '#7ec4e0', 2.2); };
const _gt = G.gpsTarget; G.gpsTarget = () => {
  const p = G.P && G.P[0], pn = G.pin;
  if (pn && p) { if (hyp(pn.x - p.x, pn.y - p.y) < 60) { G.pin = null; G.msg('You are there: ' + pn.label, '#7ec4e0', 2); } else return { x: pn.x, y: pn.y, label: pn.label, col: pn.col, pin: 1 }; }
  return _gt();
};
/* the target the arrow, the minimap and the big map show: the quest's, else the next goal (never nothing) */
G.navTarget = p => { p = p || G.P[0]; const g = G.gpsTarget(); if (g) return Object.assign({ hint: 0 }, g);
  const n = G.nextGoal(p); if (n) return { x: n.x, y: n.y, col: n.col, hint: n.main ? 0 : 1, idle: 1, label: n.label }; return null; };

/* ---------- the quest line when nothing is running: the next goal, with its distance ---------- */
const _oi = G.objInfo; G.objInfo = p => {
  p = p || G.P[0]; const pn = G.pin;
  if (pn && p) return { head: '➜ SHOW ME', txt: pn.label, g: pn, d: hyp(pn.x - p.x, pn.y - p.y), col: pn.col };
  const o = _oi(p); if (!o || !o.idle || G.mission || G.job || G.act) return o;
  const n = G.nextGoal(p); if (!n) return o;
  return { head: n.head, txt: n.txt, g: n, d: hyp(n.x - p.x, n.y - p.y), col: n.col, next: 1, advice: 1 };
};

/* ---------- the chapter tab under the quest line ---------- */
const _dob = G.drawObjective; G.drawObjective = (c, vp, x0, y0, w, h, p) => {
  _dob(c, vp, x0, y0, w, h, p);
  if (p.id || p.room || p.cut || G.mode !== 'play') return;
  const m = G.mission; let tag = null;
  if (m && m.mainK != null) tag = '★ MAIN · ' + chapterTag(G.S.city, m.mainK);
  else if (!m && !G.job && !G.act && !G.pin && (!G.goal || G.goal() === 'lantern')) { const mo = G.mainHere(); if (mo) tag = '★ ' + chapterTag(mo.ci, mo.k); }
  if (!tag) return;
  const o = G.objInfo(p); const bottom = (G.objB || 0) - (o && o.timer > 0 ? 26 : 0); if (!bottom) return;
  const pw = Math.min(w - 24, 660), px = x0 + w / 2 - pw / 2;
  c.save(); c.font = 'bold 11px Inter,sans-serif'; const tw = Math.min(pw - 24, c.measureText(tag).width + 18), tx = px + 14, ty = bottom - 3;
  c.fillStyle = '#2a1f0c'; c.beginPath(); c.roundRect(tx, ty, tw, 18, 9); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = GOLD; c.textAlign = 'left'; c.textBaseline = 'middle'; let t = tag; while (t.length > 6 && c.measureText(t).width > tw - 16) t = t.slice(0, -2); if (t !== tag) t += '…'; c.fillText(t, tx + 9, ty + 9.5); c.restore();
  if (!p.id) G.objB = G.stackB = Math.max(G.objB, ty + 20 + (o && o.timer > 0 ? 26 : 0));
};

/* ---------- the "Done" card: shown at once, says what is next and how far (the arrow already points there) ---------- */
const nextLine = () => {
  const p = G.P[0], m = G.mission;
  if (m && m.step) { const g = G.gpsTarget(); const d = g && p ? M5(hyp(g.x - p.x, g.y - p.y)) : null;
    return '▶ ' + (d != null && d > 0 ? d + ' m: ' : '') + G.keysToTouch(m.step.txt); }
  const n = G.nextGoal(p); if (!n) return '';
  return '▶ ' + M5(hyp(n.x - p.x, n.y - p.y)) + ' m: ' + n.txt.replace(/^★ /, '');
};
G.nextLine = nextLine;
G.doneCard = (title, col, pre) => {
  const card = { t: title, sub: '', col: col || GREEN, life: 3.4, age: 0, dc: () => nextLine() + (pre ? '  ·  ' + pre : ''), hold: 2.4 };
  card.sub = card.dc();
  const m = G.mission, nt = m && m.step ? m.step.txt : '';
  /* drop what this card replaces: old step banners, a banner or toast that only repeats the next step */
  G.bq = (G.bq || []).filter(b => !/^(STEP \d|QUEST COMPLETE|SIDE JOB DONE|TUTORIAL COMPLETE|✓)/.test(b.t) && b.sub !== nt);
  const cur = G.bigT; if (cur && !cur.dc && cur.age < .25 && cur.sub !== nt && !/^(STEP \d|QUEST COMPLETE|SIDE JOB DONE|TUTORIAL COMPLETE)/.test(cur.t)) G.bq.unshift(cur);
  G.bigT = card; G.msgs = (G.msgs || []).filter(x => x.t !== nt); G.mq = (G.mq || []).filter(x => x.t !== nt);
  return card;
};
const _up = G.update; G.update = dt => { _up(dt); const b = G.bigT; if (b && b.dc) { b.sub = b.dc(); if (b.age < b.hold) b.life = Math.max(b.life, b.hold - b.age + .35); } stepWave(dt); stepStory(); };
/* a step is done (called by the mission engine instead of the old "STEP n/N DONE" banner) */
G.stepDone = m => { G.doneCard('✓ STEP ' + m.si + ' OF ' + m.def.steps.length + ' DONE', GREEN); G.tone('triangle', 660, 0, .12, .05); G.tone('triangle', 990, .1, .18, .05); };

/* ---------- starting and finishing quests ---------- */
const _sm = G.startMission; G.startMission = (def, g) => { G.pin = null; G.storyPending = null; _sm(def, g); const m = G.mission; if (m) { const k = mainIndex(def, g); if (k >= 0) m.mainK = k; } if (MP.wave) dropWave(); };
const _ns = G.nextStep; G.nextStep = () => { const m = G.mission; if (m && m.si >= 0) G.pin = null; _ns(); };
const _fail = G.failMission; G.failMission = w => { G.pin = null; _fail(w); };
const _cm = G.completeMission; G.completeMission = () => {
  const m = G.mission; if (!m) return _cm();
  const S = G.S, ci = S.city, def = m.def, out = def.out, k = m.mainK != null ? m.mainK : mainIndex(def, m.g);
  if (out) def.out = '';
  try { _cm(); } finally { if (out) def.out = out; }
  if (G.mission) return; /* the tutorial or another hook started something */
  const b = [G.bigT].concat(G.bq || []).find(x => x && /QUEST COMPLETE|SIDE JOB DONE|TUTORIAL COMPLETE/.test(x.t));
  const gold = b && b.sub ? (b.sub.match(/\+[\d,.]+( gold)?/) || [''])[0].replace(/( gold)?$/, ' gold') : '';
  const ch = NAP.main(S).chapters[ci];
  let title = m.g === 'side' ? '✓ SIDE JOB DONE' : m.g === 'fac' ? '✓ JOB DONE' : m.g === 'tutorial' ? '✓ TUTORIAL DONE' : m.g === 'shop' ? '✓ JOB DONE' : '✓ QUEST DONE', col = m.g === 'side' || m.g === 'shop' ? TEAL : GREEN;
  if (k >= 0) { title = ch && ch.complete ? '★ CHAPTER ' + (ci + 1) + ' OF 5 DONE' : '★ MAIN QUEST ' + (k + 1) + ' OF 5 DONE'; col = GOLD; if (NAP.main(S).complete) title = '★ THE LANTERN BURNS AGAIN'; }
  G.doneCard(title, col, gold.trim());
  /* the story: a short card once the Done card has had its moment (never on top of it) */
  let txt = out || '';
  if (k >= 0) { const mm = NAP.main(S); if (mm.complete) txt = (txt ? txt + ' ' : '') + D.MAIN.end; else if (ch && ch.complete) txt = (txt ? txt + ' ' : '') + 'Chapter ' + (ci + 1) + ', "' + D.MAIN.chapters[ci].n + '", is done.'; }
  /* kept for the Quest log, and shown in a card once the Done card has had its moment (game time, never on top of it) */
  if (txt) { const L = S.story = S.story || []; L.unshift({ title: def.title, text: txt, city: D.CITIES[ci].n }); if (L.length > 30) L.length = 30; G.storyPending = { txt, at: G.time + 3.2 }; }
};
const stepStory = () => { const s = G.storyPending, p = G.P[0]; if (!s || G.time < s.at || G.mode !== 'play' || ui.isOpen() || !p || p.room || p.cut || p.dead || G.bigT && G.bigT.dc) return;
  G.storyPending = null; if (!G.mission) storyCard(s.txt); };
const storyCard = t => { ui.dismissable = 1; const n = G.nextGoal(G.P[0]);
  ui.open(`<h2>The story so far</h2><p>${esc(t)}</p>${n ? `<div class="actv" style="border-color:${n.col}"><div class="lbl" style="color:${n.col}">NEXT</div><p style="margin:4px 0">${esc(G.keysToTouch(n.txt))}</p></div>` : ''}<div class="row"><button class="b p" id="ok">Continue ▶</button><button class="b" id="lg">📜 Quest log</button></div>`);
  $('ok').onclick = e => { e.stopPropagation(); ui.close(); }; $('lg').onclick = e => { e.stopPropagation(); ui.questlog(); }; };
G.storyCard = storyCard;

/* ---------- handing out the main objective: board, crier, passer-by, tavern keeper, gold bell ---------- */
const FROM = { board: 'Notice board', crier: 'the town crier', wave: 'A passer-by', tavern: 'The tavern keeper', bell: 'Quest bell', hideout: 'Grand Quest Map' };
/* the crier, the tavern keeper and a clan's bell point you to the giver and pin the arrow there */
G.pointToGiver = (who, after) => { const mo = G.mainHere(), gv = G.mainGiver(mo); if (!mo || !gv) return false; const def = defOf(mo.ci, mo.o);
  G.pin = { x: gv.x, y: gv.y, label: '★ ' + def.title + ': ' + gv.name, col: GOLD }; G.gps = null; after && after();
  G.msg(who + ': "' + gv.full + ' is asking for you about ★ ' + def.title + '." The arrow points there.', GOLD, 4.5); return true; };
G.offerMain = (how, after) => {
  const mo = G.mainHere(), S = G.S;
  if (mo && how !== 'giver' && how !== 'hideout' && how !== 'board') return G.pointToGiver(how === 'crier' && MP.crier ? MP.crier.name : FROM[how] || 'Someone', after);
  if (G.mission) { G.msg('Finish the current quest first', '#aaa', 1.6); return true; }
  if (!mo) { const n = G.nextGoal(); G.msg(n ? n.txt : 'Nothing new here.', '#f6e7b8', 3); return true; }
  const def = defOf(mo.ci, mo.o); if (!def) return false;
  if (mo.o.q === 'dragon' && !NAP.heistReady(S)) { G.msg('Finish 2 quests in ' + D.CITIES[S.city].n + ' first', '#f08a24', 2.5); return true; }
  const gv = G.mainGiver(mo), g = mo.o.q === 'dragon' ? 'heist' : mo.o.q[0], who = gv ? gv.full + (mo.o.q === 'dragon' ? '' : ' · ' + zname(mo.o.z)) : FROM[how] || 'Someone';
  ui.brief({ def, icon: '★', kicker: 'MAIN QUEST · ' + D.CITIES[mo.ci].n.toUpperCase() + ' ' + (mo.k + 1) + ' OF 5', title: def.title, from: who, col: GOLD, text: mo.o.lead, pts: def.pts, step: 'Realm ' + (mo.ci + 1) + ' of 5' },
    () => { after && after(); G.startMission(def, g); });
  return true;
};
/* the clan's gold bell hands out the main objective as a main quest */
const _ans = G.answerPhone; G.answerPhone = (p, ph) => { const i = G.M.phones.indexOf(ph), mo = G.mainHere(), ch = D.MAIN.chapters[G.S.city];
  if (i >= 0 && i < 3 && mo && ch && !G.mission && G.ringing(i)) { const g = G.phoneGang(i), n = G.S.mis[g] || 0, ob = ch.obj.find(o => o.q !== 'dragon' && o.q[0] === g && o.q[1] === n);
    if (ob) { const t = (D.STORY[g] || [])[n]; if (mo.o === ob) return G.pointToGiver('The bell-ringer'); G.msg('🔔 "' + (t ? t.title : 'This quest') + '" is part of the ★ main quest, later on. First: ' + defOf(mo.ci, mo.o).title + ' (' + (G.mainGiver(mo) || {}).where + ').', '#f6e7b8', 5); return true; } }
  return _ans(p, ph); };
/* the Grand Quest Map in the hideout shows the chapter too */
const _hb = G.heistBoard; G.heistBoard = p => { const mo0 = G.mainHere(), goal = (G.S && G.S.goal) || 'lantern';
  if (goal === 'lantern' && mo0 && mo0.o.q !== 'dragon' && !G.mission) { const dr = D.DRAGONS[D.CITIES[G.S.city].dragon]; G.msg('🐉 ' + (dr ? dr.n : 'The dragon') + ' is the last step of the ★ main quest here (' + (mo0.k + 1) + ' of 5 now). First: ' + defOf(mo0.ci, mo0.o).title + ', from ' + (G.mainGiver(mo0) || {}).where + '.', '#f08a24', 5); return; }
  _hb(p); const card = $('mcard'), mo = G.mainHere(); if (ui.isOpen() && card && mo && mo.o.q === 'dragon') { const k = card.querySelector('.sub'); if (k) k.textContent = '★ MAIN QUEST · ' + D.CITIES[mo.ci].n.toUpperCase() + ' ' + (mo.k + 1) + ' OF 5 · Realm ' + (mo.ci + 1) + ' of 5'; } };
/* walking up: boards, the crier, the waving passer-by */
const nearMain = p => { if (!p || p.veh || p.room) return null;
  for (const b of MP.boards) if (hyp(b.x - p.x, b.y - p.y) < 36) return { kind: 'board', o: b };
  if (MP.crier && hyp(MP.crier.x - p.x, MP.crier.y - p.y) < 36) return { kind: 'crier', o: MP.crier };
  const w = MP.wave; if (w && w.q && hyp(w.q.x - p.x, w.q.y - p.y) < 36) return { kind: 'wave', o: w };
  return null; };
const useBoard = (n) => { const mo = G.mainHere();
  if (n.kind === 'board' && (!mo || mo.k !== n.o.k)) { const dn = mo ? null : 1, b = mo && MP.boards.find(q => q.k === mo.k);
    const ob = D.MAIN.chapters[G.S.city].obj[n.o.k], done = NAP.objDone(G.S, G.S.city, ob), t = defOf(G.S.city, ob).title;
    G.msg(done ? '✓ Notice: "' + t + '" (done). ' + (b ? 'The ★ notice is in ' + zname(b.z) + '.' : '') : '"' + t + '": later in the main quest. ' + (b ? 'The ★ notice is in ' + zname(b.z) + '.' : ''), '#f6e7b8', 3.5); return; }
  G.offerMain(n.kind === 'board' ? 'giver' : n.kind); };
const _tu = G.tryUse; G.tryUse = p => { if (!p.veh && !p.room && G.mode === 'play' && !p.id) { const n = nearMain(p); if (n) { useBoard(n); return; } } return _tu(p); };
const _hud = ui.hud; ui.hud = () => { _hud(); const p = G.P[0], pr = $('prompt'); if (!p || !pr || p.veh || p.room || p.dead || G.mode !== 'play') return; const n = nearMain(p); if (!n) return;
  const mo = G.mainHere(), live = mo && (n.kind !== 'board' || n.o.k === mo.k);
  const gv = live && n.kind === 'board' ? G.mainGiver(mo) : null;
  const t = (G.touchUI ? '<b>✋</b> ' : '<b>E</b> ') + (n.kind === 'board' ? (gv ? 'talk to ' + esc(gv.name) + ' (★ main quest)' : 'read the notice') : n.kind === 'crier' ? 'listen to the town crier' + (live ? ' (where to go)' : '') : 'talk to the passer-by');
  pr._t = t; pr.innerHTML = t; pr.style.display = 'block'; };

/* a passer-by waves you over when the main objective's other givers are far away */
let waveT = 8;
G.waveNow = () => { waveT = 0; };
const dropWave = () => { const w = MP.wave; MP.wave = null; if (w && w.q) { w.q.goto = null; w.q.spd = 30; w.q.mainWave = 0; } };
const stepWave = dt => {
  const p = G.P[0]; if (!p || !G.S || !G.M || G.mode !== 'play' || G.two) return;
  const w = MP.wave, mo = G.mainHere();
  if (w) { if (!mo || G.mission || !G.crit.includes(w.q) || hyp(w.q.x - p.x, w.q.y - p.y) > 1100 || w.k !== mo.k) dropWave(); else { w.q.x = w.x; w.q.y = w.y; w.q.ang = Math.atan2(p.y - w.y, p.x - w.x); } return; }
  if (!mo || G.mission || G.job || G.act || p.room || p.veh && hyp(p.veh.vx || 0, p.veh.vy || 0) > 260) return;
  return; /* Dec 18, 2026 (#10): passers-by give only their own jobs now (lm-town.js) */
  const L = G.mainPickups(p); if (L.length && hyp(L[0].x - p.x, L[0].y - p.y) < 520) return;
  const busy = q => G.offers && G.offers().some(o => hyp(o.x - q.x, o.y - q.y) < 160);
  let s = null; for (let k = 0; k < 6 && (!s || busy(s)); k++) s = G.walkSpot(p.x, p.y, 170, 320); if (!s || busy(s) || G.solid(s.x, s.y, 'foot')) return;
  const q = G.mkCiv(s.x, s.y, { spd: 0 }); q.goto = { x: s.x, y: s.y }; q.pt = 999; q.mainWave = 1;
  MP.wave = { q, x: s.x, y: s.y, k: mo.k };
  G.msg('👋 A passer-by is waving you over: ★ main quest', GOLD, 3.2);
};

/* ---------- drawing: notice boards, the crier, the waving passer-by ---------- */
const bubble = (c, x, y, col, t, txt) => { const b = Math.sin(t * 5) * 2; c.save(); c.translate(x, y - 34 + b); c.fillStyle = 'rgba(16,11,6,.92)'; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-4, 8); c.lineTo(0, 15); c.lineTo(4, 8); c.fill(); c.fillStyle = col; c.font = 'bold 14px Inter,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt || '!', 0, 1); c.restore(); };
const drawBoard = (c, b, t, live) => { c.save(); c.translate(b.x, b.y);
  if (live) { const k = (t * .9) % 1; c.strokeStyle = GOLD; c.globalAlpha = (1 - k) * .85; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 14 + k * 30, 0, 7); c.stroke(); c.globalAlpha = 1; }
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(4, 5, 16, 6, 0, 0, 7); c.fill();
  c.fillStyle = '#5a3a1e'; c.strokeStyle = '#2a1a0c'; c.lineWidth = 1.3; c.fillRect(-13, -22, 3, 25); c.fillRect(10, -22, 3, 25);
  c.fillStyle = '#8a5d34'; c.beginPath(); c.roundRect(-16, -30, 32, 20, 2); c.fill(); c.stroke(); c.fillStyle = '#6a4424'; c.beginPath(); c.moveTo(-19, -30); c.lineTo(0, -37); c.lineTo(19, -30); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#efe4c4'; c.fillRect(-12, -27, 10, 13); c.fillRect(1, -26, 11, 9); if (live) { c.fillStyle = GOLD; c.fillRect(1, -26, 11, 9); c.fillStyle = '#5a3a10'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.fillText('★', 6.5, -18.5); }
  c.restore(); if (live) bubble(c, b.x, b.y - 10, GOLD, t, '★'); };
const _pr = G.drawProps; G.drawProps = (c, vis, t) => { _pr && _pr(c, vis, t); if (!G.M || !G.S) return; const p = G.P[0], mo = G.mission ? null : G.mainHere();
  for (const b of MP.boards) { if (!vis(b, 80)) continue; const live = mo && mo.k === b.k; drawBoard(c, b, t, live);
    if (live) { const gx = b.x + 22, gy = b.y + 6, gv = G.mainGiver(mo); TC.drawPerson(c, gx, gy, Math.PI / 2 + Math.sin(t * 1.3) * .4, 0, { shirt: D.GANGS[mo.o.q[0]] ? '#5a3a6a' : '#3a5a8a', tabard: GOLD, hat: 'hood', skin: '#e8c4a0', sc: 1.12 }); bubble(c, gx, gy, GOLD, t, '★');
      if (p && gv && hyp(b.x - p.x, b.y - p.y) < 260) G.label('★ ' + gv.name.toUpperCase() + ' · MAIN QUEST', b.x, b.y - 66, GOLD, 'rgba(10,10,14,.9)', 10); } }
  const cr = MP.crier; if (cr && vis(cr, 80)) { const sw = Math.sin(t * 6) * .5; TC.drawPerson(c, cr.x, cr.y, Math.PI / 2, 0, { shirt: '#a8323a', tabard: '#d8b040', hat: 'cap', skin: '#e8c4a0', sc: 1.15 });
    c.save(); c.translate(cr.x + 10, cr.y - 6); c.rotate(sw); c.fillStyle = '#d8a83a'; c.strokeStyle = '#6a4a10'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, 5); c.quadraticCurveTo(-4, -3, 0, -3); c.quadraticCurveTo(4, -3, 4, 5); c.closePath(); c.fill(); c.stroke(); c.restore();
    if (mo && p && hyp(cr.x - p.x, cr.y - p.y) < 200) G.label('🔔 ' + cr.name.toUpperCase() + ' · TOWN NEWS', cr.x, cr.y - 50, '#f6e7b8', 'rgba(10,10,14,.9)', 10); }
  const w = MP.wave; if (w && w.q && vis(w.q, 60)) { const q = w.q; c.save(); c.translate(q.x, q.y); c.rotate(q.ang || 0); const up = Math.sin(t * 9) > 0; c.fillStyle = q.skin || '#e8c4a0'; c.beginPath(); c.arc(4, up ? -12 : -10, 3.2, 0, 7); c.fill(); c.restore();
    bubble(c, q.x, q.y, GOLD, t, '★'); if (p && hyp(q.x - p.x, q.y - p.y) < 260) G.label('👋 ★ MAIN QUEST', q.x, q.y - 58, GOLD, 'rgba(10,10,14,.9)', 10); }
};
/* map icons */
const _mi = G.mapIcons; G.mapIcons = () => { const L = _mi(); const mo = G.mainHere();
  for (const b of MP.boards) { const ob = D.MAIN.chapters[G.S.city].obj[b.k], live = mo && mo.k === b.k, done = NAP.objDone(G.S, G.S.city, ob);
    L.push({ cat: 'story', x: b.x, y: b.y, ic: live ? '★' : done ? '✓' : '📜', label: (live ? '★ Main quest: ' + (G.mainGiver(mo) || {}).name + ', ' : 'Notice board: ') + defOf(G.S.city, ob).title + ' (' + (b.k + 1) + ' of 5)', desc: live ? D.MAIN.chapters[G.S.city].obj[b.k].lead : done ? 'Done.' : 'Later in the main quest.', col: live ? GOLD : '#b8a890', imp: live ? 1 : 0 }); }
  if (MP.crier) L.push({ cat: 'story', x: MP.crier.x, y: MP.crier.y, ic: '🔔', label: MP.crier.name + ', the town crier', desc: mo ? 'Town news: tells you who gives the ★ main quest now and where.' : 'Town news.', col: '#b8a890', imp: 0 });
  return L; };

/* ---------- the minimap: the nearest one or two job givers between quests, smaller, in their own colours ---------- */
const _mx = G.miniExtra; G.miniExtra = (c, dot, t, sc, p) => { _mx && _mx(c, dot, t, sc, p); p = p || G.P[0]; if (!p || p.id || G.mission || G.job || G.act || G.pin) return; const k = sc / 2, nt = G.navTarget(p);
  for (const o of jobGivers(p).filter(o => !nt || hyp(o.x - nt.x, o.y - nt.y) > 20).slice(0, 2)) { const pu = (t * 1.2 + o.x * .001) % 1; c.save(); c.translate(o.x / TS * 2, o.y / TS * 2); c.scale(1 / k, 1 / k);
    c.globalAlpha = .8 - pu * .6; c.strokeStyle = o.col; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 3.5 + pu * 6, 0, 7); c.stroke(); c.globalAlpha = 1; c.fillStyle = o.col; c.strokeStyle = '#111'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 3.2, 0, 7); c.fill(); c.stroke(); c.restore(); } };

/* ---------- the tavern keeper hands out the main quest too ---------- */
const _mk = G.mkRoom; G.mkRoom = (k, pl) => { const r = _mk(k, pl);
  if (k === 'diner') r.spots.push({ x: 110, y: 250, r: 36, label: '🍺 Tavern keeper', get sub() { const mo = G.mainHere(), gv = G.mainGiver(mo); return mo && gv ? 'Who wants you: ' + gv.name : 'News and rumours'; }, act: p => { if (G.mainHere()) G.pointToGiver('Bess the tavern keeper', () => G.exitRoom(p)); else { const n = G.nextGoal(p); G.msg(n ? 'Bess: "' + n.txt.replace(/^★ /, '') + '"' : 'Bess: "Quiet night."', '#f6e7b8', 4); } } });
  return r; };

/* ---------- ☰ → Quest log ---------- */
const LOG = () => (G.S.log = G.S.log || []);
const row = (icon, title, sub, btn, col) => `<div class="ql-it"${col ? ` style="border-left-color:${col}"` : ''}><span class="ql-ic">${icon}</span><span class="ql-tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${btn || ''}</div>`;
const showBtn = (i) => `<button class="b p ql-go" data-show="${i}">Show me</button>`;
ui.questlog = () => {
  const S = G.S, p = G.P[0], C = D.CITIES[S.city], mm = NAP.main(S), here = mm.chapters[S.city], targets = [];
  const show = (o, label, col) => { targets.push({ o, label, col }); return showBtn(targets.length - 1); };
  const dist = o => p ? M5(hyp(o.x - p.x, o.y - p.y)) + ' m' : '';
  let h = '<h2>📜 Quest log</h2>';
  /* 1. what you are doing now */
  const m = G.mission;
  if (m && m.step) { const kick = m.mainK != null ? '★ MAIN QUEST · ' + chapterTag(S.city, m.mainK) : m.g === 'fac' ? 'GROUP JOB' : m.g === 'side' || m.g === 'shop' ? 'SIDE JOB' : m.g === 'heist' ? 'GRAND QUEST' : m.g === 'tutorial' ? 'TUTORIAL' : 'STORY QUEST';
    h += `<div class="actv ql-now"><div class="lbl">NOW · ${esc(kick)}</div><b style="font-size:18px">${esc(m.def.title)}</b><ol class="ql-steps">${m.def.steps.map((s, i) => `<li class="${i < m.si ? 'done' : i === m.si ? 'now' : ''}"><i>${i < m.si ? '✓' : i === m.si ? '▶' : '·'}</i>${esc(G.keysToTouch(s.txt))}</li>`).join('')}</ol><div class="ql-row"><button class="b p" id="qlGo">Show me</button><button class="b r" id="qlAb">Abandon</button></div></div>`; }
  else if (G.job || G.act) { const o = G.objInfo(); h += `<div class="actv ql-now"><div class="lbl">NOW</div><b>${esc(o.head)}</b><p style="margin:6px 0">${esc(G.keysToTouch(o.txt))}</p><div class="ql-row"><button class="b p" id="qlGo">Show me</button></div></div>`; }
  else { const n = G.nextGoal(p); h += `<div class="actv ql-now" style="border-color:${n ? n.col : '#7ec4e0'}"><div class="lbl" style="color:${n ? n.col : '#7ec4e0'}">NO QUEST RUNNING · NEXT</div><p style="margin:6px 0">${esc(n ? G.keysToTouch(n.txt) : 'Look for a ringing bell.')}</p>${n ? `<div class="ql-row">${show(n, n.label, n.col).replace('ql-go', '')}</div>` : ''}</div>`; }
  /* 2. the main quest. Dec 18 (#14): one short key so the ★ main quest, the dragon, the gold bells and side jobs never blur */
  const goal = G.goalInfo ? G.goalInfo() : null;
  if (goal) h += `<div class="ql-goal"><b>${esc(goal.icon)} Your goal: ${esc(goal.n)}</b><small>${esc(goal.line)}</small></div>`;
  h += `<details class="ql-key"><summary>Which quest is which?</summary><div><p><b style="color:${GOLD}">★ Main quest</b>: ${esc(D.MAIN.title)}, one story through all five realms. Five steps a realm, each from one person in a different district; the 5th is the realm's 🐉 dragon (the Grand Quest Map in your hideout). Finish a step and the next person is shown at once.</p><p><b style="color:${GOLD}">🔔 Gold bells</b>: clan stories. Optional extra quests from each realm's clans; good gold.</p><p><b style="color:${TEAL}">Teal</b>: side quests: teal bells, shop work, passers-by and cart drivers. ☰ → Side quests lists them.</p><p><b>Banners</b>: group jobs. They move your standing (☰ → Standing).</p></div></details>`;
  h += `<h3 class="ql-h">★ Main quest: ${esc(D.MAIN.title)} <small>${mm.done} of ${mm.total}</small></h3>`;
  if (here) { const ch = D.MAIN.chapters[S.city];
    h += `<div class="ql-ch"><div class="lbl">REALM ${S.city + 1} OF 5 · ${esc(C.n.toUpperCase())} · ${esc(ch.n)}</div>` + here.objs.map(x => { const def = defOf(S.city, x.o), cur = here.next && here.next.k === x.k && !m;
      let btn = '', sub = esc(zname(x.o.z));
      if (cur) { const L = G.mainPickups(p); if (L[0]) { sub = 'From ' + esc(L[0].where) + ' · ' + dist(L[0]); btn = show(L[0], '★ ' + def.title, GOLD); } }
      else if (!x.done && m && m.mainK === x.k) sub = 'You are on it now';
      else if (!x.done) { const gv = G.mainGiver(x); sub = 'Later: ' + esc(gv ? gv.where : zname(x.o.z)); }
      return row(x.done ? '✓' : cur || (m && m.mainK === x.k) ? '▶' : '○', (x.k + 1) + '. ' + esc(def.title), sub, btn, x.done ? '#7fbf5a' : cur ? GOLD : '#5a4a30'); }).join('') + '</div>'; }
  h += '<div class="ql-chs">' + mm.chapters.map(ch => `<span class="${ch.complete ? 'ok' : ch.ci === S.city ? 'cur' : ''}">${ch.complete ? '✓' : ch.open ? ch.n + '/5' : '🔒'} ${esc(D.CITIES[ch.ci].n)}</span>`).join('') + '</div>';
  /* 3. jobs by group */
  h += `<h3 class="ql-h">Jobs by group <small>${esc(C.n)}</small></h3>`;
  for (const g of D.groupsIn(S.city)) { const f = D.FACTIONS[g], j = NAP.nextJob(S, g), L = (G.posts || []).filter(q => q.g === g).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)), q = L[0];
    const title = j ? NAP.resolveJob(j, S.city).title : 'No work right now';
    h += row(f.crest, esc(f.n) + ' <em class="ql-rk">' + esc(G.rankOf(g)) + '</em>', esc(title) + (q ? ' · ' + esc(q.hall ? q.name : 'their post') + ' · ' + dist(q) + ' · ' + L.length + ' places' : ''), q ? show(q, f.crest + ' ' + (q.hall ? q.name : f.n), f.col) : '', f.col); }
  /* 4. side quests: their own page (Dec 18, #11) */
  const sides = jobGivers(p).filter(o => o.kind !== 'group');
  h += `<h3 class="ql-h">Side quests <small>${sides.length} open</small></h3>` + (sides.slice(0, 3).map(o => row(o.icon || '🔔', esc(o.label), esc((o.desc ? o.desc + ' · ' : '') + dist(o)), show(o, o.label, o.col), o.col)).join('') || '<p class="sub">None right now. Teal bells ring every so often; shops always have work.</p>') + `<div class="ql-row"><button class="b" id="qlSide">🗒 All side quests</button><button class="b" id="qlStd">👑 Standing</button></div>`;
  /* 5. the realm's other story quests */
  const tales = []; G.M.phones.forEach((ph, i) => { if (i >= 3) return; const g = G.phoneGang(i), n = S.mis[g] || 0, chn = G.chain(g); if (n >= chn.length) return; const isMain = here && here.next && here.next.o.q !== 'dragon' && here.next.o.q[0] === g && here.next.o.q[1] === n;
    tales.push(row(isMain ? '★' : '🔔', esc(chn[n].title) + (isMain ? ' <em class="ql-rk">main</em>' : ''), esc(D.GANGS[g].patron) + ' · ' + (G.ringing(i) ? dist(ph) : 'silent while you are busy'), G.ringing(i) ? show(ph, chn[n].title, GOLD) : '', GOLD)); });
  if (tales.length) h += `<h3 class="ql-h">Story bells <small>${esc(C.n)}</small></h3>` + tales.join('');
  /* 6. the story so far */
  const st = S.story || []; if (st.length) h += `<details class="ql-past"><summary>The story so far (${st.length})</summary>${st.slice(0, 12).map(e => `<div class="it"><span><b>${esc(e.title)}</b> <small class="sub">${esc(e.city)}</small><br><span class="sub">${esc(e.text)}</span></span></div>`).join('')}</details>`;
  /* 7. what you did */
  const lg = LOG(); if (lg.length) h += `<details class="ql-past"><summary>Done so far (${lg.length})</summary>${lg.slice(0, 12).map(e => `<div class="it"><span><b>${esc(e.title)}</b> <small class="sub">${esc(e.city)}</small><br><span class="${e.ok ? 'ok' : 'bad'}">${esc(e.res)}</span></span><span>${e.pts ? '+' + fmt(e.pts) : ''}</span></div>`).join('')}</details>`;
  h += '<div class="row ql-foot"><button class="b" id="qlBk">◀ Back</button><button class="b p" id="qlCl">Close</button></div>';
  ui.dismissable = 1; ui.open(h);
  const card = $('mcard'), on = (sel, fn) => card.querySelectorAll(sel).forEach(el => el.onclick = e => { e.stopPropagation(); G.audio(); fn(el); });
  on('[data-show]', el => { const t = targets[+el.dataset.show]; if (t) G.showMe(t.o, t.label, t.col); });
  on('#qlGo', () => { G.pin = null; ui.close(); });
  on('#qlAb', () => { ui.close(); if (G.mission) G.failMission('You abandoned the quest'); });
  on('#qlBk', () => ui.drawer()); on('#qlCl', () => ui.close()); on('#qlSide', () => ui.sidequests && ui.sidequests(1)); on('#qlStd', () => ui.standing && ui.standing(1));
};
ui.log = ui.questlog;
const css = document.createElement('style');
css.textContent = `.ql-h{font-family:Cinzel,Georgia,serif;font-size:16px;margin:16px 0 6px;color:var(--acc);display:flex;justify-content:space-between;align-items:baseline;gap:8px}.ql-h small{font:700 12px Inter,sans-serif;color:var(--dim)}
.ql-it{display:flex;align-items:center;gap:10px;padding:8px 10px;margin:0 0 6px;border-radius:10px;background:rgba(0,0,0,.22);border-left:4px solid #5a4a30}
.ql-ic{font-size:18px;width:22px;text-align:center;flex:none}.ql-tx{flex:1;min-width:0}.ql-tx b{display:block;font-size:14.5px}.ql-tx small{display:block;font-size:12px;color:var(--dim);margin-top:2px}
.ql-go{flex:none;padding:7px 11px!important;font-size:13px!important;min-height:0!important}.ql-rk{font-style:normal;font-size:11px;font-weight:800;color:var(--acc);margin-left:4px;text-transform:uppercase;letter-spacing:.04em}
.ql-ch .lbl{font-size:11px;font-weight:800;letter-spacing:.08em;color:var(--acc);margin:2px 0 6px}
.ql-chs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 2px}.ql-chs span{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(0,0,0,.25);color:var(--dim);border:1px solid #4a3a26}.ql-chs .ok{color:#bfe8a0;border-color:#5a7a40}.ql-chs .cur{color:var(--acc);border-color:var(--acc)}
.ql-steps{list-style:none;padding:0;margin:8px 0}.ql-steps li{padding:4px 0;color:var(--dim);display:flex;gap:8px}.ql-steps li i{font-style:normal;width:16px;flex:none;text-align:center}.ql-steps li.done{color:#9fca85;text-decoration:line-through;text-decoration-color:rgba(159,202,133,.5)}.ql-steps li.now{color:#fff;font-weight:700}.ql-steps li.now i{color:var(--acc)}
.ql-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.ql-goal{margin:0 0 8px;padding:8px 12px;border-radius:10px;background:rgba(240,192,64,.1);border:1px solid rgba(240,192,64,.5)}.ql-goal b{display:block;font-size:15px;color:var(--acc)}.ql-goal small{display:block;font-size:12.5px;color:var(--dim);margin-top:2px}
.ql-key{margin:0 0 4px}.ql-key summary{cursor:pointer;font-weight:700;color:#7ec4e0;padding:8px 0;min-height:28px}.ql-key p{margin:4px 0 6px;font-size:13.5px;line-height:1.4}.ql-past{margin-top:14px}.ql-past summary{cursor:pointer;font-weight:700;color:var(--dim);padding:6px 0}`;
document.head.appendChild(css);
/* ☰: the Quest log is the first tile */
const _dr = ui.drawer; ui.drawer = page => { _dr(page); if (page) return; const gr = $('mcard').querySelector('.grid'); if (!gr) return;
  const mm = NAP.main(G.S), mo = G.mainHere(), m = G.mission;
  const b = document.createElement('button'); b.className = 'tile ql-tile'; b.style.borderColor = GOLD;
  b.innerHTML = `<span class="t">📜 Quest log</span><span class="d">${esc(m ? 'Now: ' + m.def.title : mo ? '★ Next: ' + defOf(mo.ci, mo.o).title : 'Main quest ' + mm.done + '/' + mm.total)}</span><span class="k">${esc(mo ? chapterTag(mo.ci, mo.k) : 'Every quest, job and side job, with Show me')}</span>`;
  b.onclick = e => { e.stopPropagation(); G.audio(); ui.questlog(); }; gr.insertBefore(b, gr.firstChild);
  /* the old "Current quest / No quest running" tile: the Quest log says it now */
  for (const t of gr.querySelectorAll('.tile')) { const tt = t.querySelector('.t'); if (tt && /^(Current quest|No quest running)$/.test(tt.textContent)) t.remove(); } };
/* the How to play card about following the top line mentions the main quest and the Quest log */
})();
