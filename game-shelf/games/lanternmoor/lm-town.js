/* Lanternmoor Stage 1 (Dec 10, 2026): the town's shops and small paid jobs.
   Andy: "Side missions made available from the various stores and shops and vehicles and pedestrians that help you
   earn cash ... A variety of stores and shops your character can interact with to get side missions: apothecary,
   wagon painting (to shake off angry people), and whatever other buildings you'd find in towns."
   - two new shops with doors and signs: the bakery and the chandler. The stables and the wagon painter can now be
     walked into too (riding in still grooms or repaints)
   - walking into any shop opens its menu: what it sells, and its work (one or two small jobs, paid in gold, data.js SHOPS)
   - the wagon painter: ride a cart or horse in, pick new colours, pay a fee that grows with your notoriety, and the
     Watch loses you (notoriety back to 0)
   - passers-by and cart drivers sometimes wave you over with a quick job (a teal "!")
   Shop jobs run as side jobs (teal), so they pay like the side-job bells and never touch the story. */
(() => {
const G = window.G, D = G.D, TC = G.TC, { TS, VT } = TC, hyp = Math.hypot, ui = G.ui, R = Math.random;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n || 0).toLocaleString();
const M5 = d => Math.round(d / TS * 5);
const TEAL = '#4cc4b4';
const pick = a => a[(R() * a.length) | 0];
const SH = D.SHOPS;
const zn = o => { const L = G.city && G.city.districts, z = G.zoneAt ? G.zoneAt(o.x, o.y) : -1; return L && L[z] ? L[z].n : 'town'; };
const ICON = { bakery: '🥖', chandler: '🕯️', pizza: '🍲', hospital: '🌿', news: '⚒️', wash: '🐴', paint: '🎨' };

/* ---------- new shops on the map: a shop building with a sign, a door and a footprint, like the other places ---------- */
G.WALKIN.bakery = 'bakery'; G.WALKIN.chandler = 'chandler'; G.WALKIN.wash = 'stables'; G.WALKIN.paint = 'painter';
for (const k of ['bakery', 'chandler']) TC.SIGN[k] = SH[k].sign;
const pickShop = (M, near, avoid) => {
  let best = null, bd = 1e9; const dz = G.city && G.city.districts || [];
  for (const b of M.bld) {
    if (b.kind !== 'shop' || b.sign || b.castle || b.cathedral || b.crypt || b.manor || b.hall) continue;
    const z = TC.zoneOf(Math.floor(b.cx / TS), Math.floor(b.cy / TS)); if (dz[z] && (dz[z].castle || dz[z].stronghold)) continue;
    if (avoid.some(o => hyp(o.x - b.cx, o.y - (b.y + b.h)) < 260)) continue;
    const d = hyp(b.cx - near.x, b.cy - near.y); if (d < bd) { bd = d; best = b; }
  }
  return best;
};
const placeOf = (k, b) => ({ k, b, door: { x: b.cx, y: b.y + b.h }, foot: { x: b.cx - 24, y: b.y + b.h - 4, w: 48, h: 20 }, drive: { x: b.cx - 44, y: b.y + b.h - 6, w: 88, h: 34 }, out: { x: b.cx, y: b.y + b.h + 46 }, label: SH[k].sign[1] });
const _sp = G.setupPlaces; G.setupPlaces = () => { _sp(); const M = G.M; try {
  if (!M.lmShops) { M.lmShops = {}; const avoid = G.places.map(q => q.door), anchor = { bakery: 'pizza', chandler: 'hospital' };
    for (const k of ['bakery', 'chandler']) { const a = G.places.find(q => q.k === anchor[k]) || G.places[0]; const b = pickShop(M, a ? a.door : { x: TC.W / 2, y: TC.W / 2 }, avoid);
      if (b) { b.sign = SH[k].sign; M.lmShops[k] = b; avoid.push({ x: b.cx, y: b.y + b.h }); } } }
  for (const k in M.lmShops) G.places.push(placeOf(k, M.lmShops[k]));
} catch (e) { } };

/* ---------- small paid jobs: each shop's own, built fresh each time near where you are ---------- */
/* Dec 18, 2026 (#12): shop work is spread across town: every leg is twice as far as before, with timers to match */
const SPREAD = 2;
const road = (o, a, b) => { const r = G.nearestRoad(o.x, o.y, a * SPREAD, b * SPREAD); return { x: r.x, y: r.y }; };
const walk = (o, a, b) => { const s = G.walkSpot(o.x, o.y, a, b); return { x: s.x, y: s.y }; };
const clanHere = () => pick(G.gangsHere());
const JOB = {
  bread: o => { const a = road(o, 300, 600), b = road(a, 350, 650), c = road(b, 350, 650);
    return { title: 'Hot Bread Round', type: 'Courier', intro: 'Three warm loaves, three hungry doors. Ride fast: cold bread makes sad customers.', pts: 1600,
      steps: [{ k: 'go', to: a, veh: 1, t: 45, txt: 'Get a mount and drop bread at the first door' }, { k: 'go', to: b, veh: 1, t: 38, txt: 'Second door' }, { k: 'go', to: c, veh: 1, t: 38, txt: 'Third and last door' }] }; },
  flour: o => ({ title: 'The Flour Cart', type: 'Fetch', intro: 'The miller left my flour cart at the mill again. Fetch it before the rain does.', pts: 1500,
    steps: [{ k: 'steal', vt: 'van', txt: 'Find the marked flour cart' }, { k: 'deliver', to: 'bakery', txt: 'Bring it to the bakery' }] }),
  lamps: o => { const a = road(o, 250, 500), b = road(a, 300, 550), c = road(b, 300, 550);
    return { title: 'Light the Lanterns', type: 'Errand', intro: 'The lamplighter has a cold. Take my taper and light three street lanterns before dark.', pts: 1800,
      steps: [{ k: 'go', to: a, txt: 'Go to the first street lantern' }, { k: 'wait', t: 3, txt: 'Light it: stay beside it' }, { k: 'go', to: b, txt: 'Second street lantern' }, { k: 'wait', t: 3, txt: 'Light it: stay beside it' }, { k: 'go', to: c, txt: 'Last street lantern' }, { k: 'wait', t: 3, txt: 'Light it: stay beside it' }] }; },
  wax: o => ({ title: 'The Wax Thief', type: 'Chase', intro: 'A thief on a pony stole a whole sack of beeswax! Knock him off and bring it back.', pts: 2000,
    steps: [{ k: 'destroy', vt: 'moto', txt: 'Catch the wax thief (knock him off his pony)' }, { k: 'collect', n: 1, txt: 'Grab the sack of wax' }] }),
  barrels: o => { const a = road(o, 500, 900);
    return { title: 'Barrel Run', type: 'Courier', intro: 'The brewery has six barrels of cider for us. Fetch them before the regulars riot.', pts: 1700,
      steps: [{ k: 'go', to: a, veh: 1, txt: 'Get a mount and pick up the barrels at the brewery' }, { k: 'go', to: 'pizza', veh: 1, t: 70, txt: 'Ride the barrels back to the tavern' }] }; },
  brawl: o => { const g = clanHere();
    return { title: 'Rowdy Regulars', type: 'Brawl', intro: 'Three of the ' + D.GANGS[g].n + ' drank too much and are smashing up the lane. Throw them out.', pts: 1800, sideG: g,
      steps: [{ k: 'kill', n: 3, gang: g, txt: 'Knock down the rowdy ' + D.GANGS[g].n }] }; },
  herbs: o => { const a = walk(o, 350, 650), b = walk(a, 350, 650);
    return { title: 'Moonwort Gathering', type: 'Errand', intro: 'I need moonwort for my potions. It grows in two meadows. Pick it, bring it, don\'t eat it.', pts: 1500,
      steps: [{ k: 'go', to: a, txt: 'Pick moonwort in the first meadow' }, { k: 'go', to: b, txt: 'Pick moonwort in the second meadow' }, { k: 'go', to: 'hospital', txt: 'Bring it to the apothecary' }] }; },
  fever: o => { const a = road(o, 400, 800);
    return { title: 'Fever Run', type: 'Rescue', intro: 'The miller has a fever and can\'t walk. Fetch him on a mount and hurry back.', pts: 2000,
      steps: [{ k: 'go', to: a, veh: 1, txt: 'Get a mount and ride to the miller' }, { k: 'go', to: 'hospital', veh: 1, t: 55, txt: 'Rush him to the apothecary' }] }; },
  ore: o => ({ title: 'The Ore Wagon', type: 'Fetch', intro: 'My ore wagon is waiting by the road. Bring it here and I\'ll make swords for the whole Watch.', pts: 1800,
    steps: [{ k: 'steal', vt: 'truck', txt: 'Take the marked ore wagon' }, { k: 'deliver', to: 'news', txt: 'Bring it to the blacksmith' }] }),
  swords: o => ({ title: 'Swords for the Watch', type: 'Courier', intro: 'Twelve new swords for the Watch House. They pay on time, so you deliver on time.', pts: 1500,
    steps: [{ k: 'go', to: 'police', veh: 1, t: 60, txt: 'Get a mount and take the swords to the Watch House' }] }),
  runaway: o => ({ title: 'Runaway Horse', type: 'Fetch', intro: 'Buttercup jumped the fence again. She is somewhere near the road. Bring her home.', pts: 1400,
    steps: [{ k: 'steal', vt: 'car', txt: 'Catch the runaway horse (marked)' }, { k: 'deliver', to: 'wash', txt: 'Ride her back to the stables' }] }),
  exercise: o => { const a = road(o, 400, 700), b = road(a, 400, 700);
    return { title: 'Exercise the Courser', type: 'Race', intro: 'The duke\'s courser needs a hard gallop. Two markers, then back. Don\'t you dare scratch her.', pts: 2000,
      steps: [{ k: 'steal', vt: 'sports', txt: 'Climb on the marked courser' }, { k: 'go', to: a, veh: 1, t: 30, txt: 'Gallop to the first marker' }, { k: 'go', to: b, veh: 1, t: 30, txt: 'Second marker' }, { k: 'deliver', to: 'wash', txt: 'Walk her back to the stables' }] }; },
  signs: o => ({ title: 'Fresh Signs', type: 'Errand', intro: 'Two shops want their signs repainted. Take my brushes and make them shine.', pts: 1600,
    steps: [{ k: 'go', to: 'pizza', txt: 'Go to the tavern sign' }, { k: 'wait', t: 4, txt: 'Paint the sign: stay beside it' }, { k: 'go', to: 'hospital', txt: 'Go to the apothecary sign' }, { k: 'wait', t: 4, txt: 'Paint the sign: stay beside it' }] }),
  paintcart: o => { const g = clanHere();
    return { title: 'Paint Thieves', type: 'Smash and grab', intro: 'The ' + D.GANGS[g].n + ' stole my paint pots and loaded them on a cart. Stop it and grab the pots.', pts: 2200, sideG: g,
      steps: [{ k: 'destroy', vt: 'pickup', txt: 'Stop the thieves\' cart' }, { k: 'collect', n: 2, txt: 'Grab the paint pots' }, { k: 'lose', txt: 'Lose the Watch' }] }; }
};
G.SHOPJOB = JOB;
/* job titles without building the job (the minimap and the Quest log ask every frame) */
const JT = { bread: 'Hot Bread Round', flour: 'The Flour Cart', lamps: 'Light the Lanterns', wax: 'The Wax Thief', barrels: 'Barrel Run', brawl: 'Rowdy Regulars', herbs: 'Moonwort Gathering',
  fever: 'Fever Run', ore: 'The Ore Wagon', swords: 'Swords for the Watch', runaway: 'Runaway Horse', exercise: 'Exercise the Courser', signs: 'Fresh Signs', paintcart: 'Paint Thieves' };
const nextKind = k => { const S = G.S, L = SH[k].jobs; S.shopNext = S.shopNext || {}; return L[(S.shopNext[k] || 0) % L.length]; };
const shopJob = (k, at) => { const kind = nextKind(k), d = JOB[kind](at || G.P[0]); d.who = SH[k].who; d.shop = k; d.side = 1; d.kind = kind; d.pts = Math.round(d.pts * (1 + ((G.S.sideDone || 0) / 5 | 0) * .1) / 100) * 100; for (const st of d.steps || []) if (st.t && st.k === 'go') st.t = Math.round(st.t * 1.7); return d; };
G.shopJob = shopJob;
const offerShopJob = (k, p) => {
  if (G.mission) { G.msg('Finish the current quest first', '#aaa', 1.6); return; }
  const def = shopJob(k, p.room ? p.room.place.out : p);
  ui.brief({ def, icon: ICON[k] || '🔨', kicker: 'SHOP JOB · ' + (def.type || 'JOB').toUpperCase(), title: def.title, from: def.who + ' · ' + SH[k].n, col: TEAL, text: def.intro, pts: def.pts, step: 'paid in gold' },
    () => { const S = G.S; S.shopNext = S.shopNext || {}; S.shopNext[k] = (S.shopNext[k] || 0) + 1; if (p.room) G.exitRoom(p); G.startMission(def, 'side'); });
};
G.offerShopJob = offerShopJob;

/* ---------- inside: rooms for the new shops, and a work counter in the old ones ---------- */
const box = (x, y, w, h, col, o) => Object.assign({ x, y, w, h, col }, o || {});
const walls = r => r.solids.push(box(-20, -20, r.w + 40, 20), box(-20, r.h, r.door.x + 20, 20), box(r.door.x + r.door.w, r.h, r.w - r.door.x - r.door.w + 20, 20), box(-20, 0, 20, r.h), box(r.w, 0, 20, r.h));
const money = () => G.S.pts[G.S.city];
const buy = (name, cost, fn, need) => p => { const why = need && need(p); if (why) { G.msg(why, '#aaa', 2.5); return; } const c = Math.round(cost * (G.priceMul && G.priceMul() || 1)); if (G.priceMul && G.priceMul() == null) { G.msg('🧺 The shopkeeper won\'t serve you. (Townsfolk: Hated)', '#e0533d', 2.5); return; }
  if (money() < c) { G.msg('Not enough gold (' + c + ')', '#e0533d'); G.sfx.bad(); return; } G.S.pts[G.S.city] -= c; fn(p); G.sfx.coin(); G.msg(name + '  -' + c, '#7fbf5a'); };
const heal = n => p => { p.hp = Math.min(100, p.hp + n); };
const workSpot = (k, x, y) => ({ x, y, r: 36, work: 1, label: '📜 Ask for work', get sub() { return 'Paid job: ' + JT[nextKind(k)]; }, act: p => offerShopJob(k, p) });
const SHOPROOM = {
  bakery: { title: 'The Warm Loaf Bakery', floor: '#d8c4a0', items: [['🍯 Honey bun', '+15 health · 20 gold', 20, heal(15)], ['🥧 Meat pie', '+45 health · 80 gold', 80, heal(45)], ['🍞 Travel loaf', 'For your pack: +50 health later · 60 gold', 60, p => G.addItem && G.addItem('medkit', '🍞 Travel loaf')]] },
  chandler: { title: 'Wick & Wax Chandlery', floor: '#b8a48a', items: [['🛢️ Lamp oil', 'Fire Staff: +100 flame · 150 gold', 150, p => { p.w.flame += 100; }, p => (p.w.flame > 0 ? '' : 'Lamp oil is for a Fire Staff (the orcs sell one, the hooded peddler too)')],
    ['💣 Fizz bombs ×3', 'Black-powder bombs · 700 gold', 700, p => { p.w.grenade = (p.w.grenade || 0) + 3; }], ['🕯️ Beeswax candle', 'A cosy light. +10 health · 15 gold', 15, heal(10)]] },
  stables: { title: 'The Stables', floor: '#a88a5a', items: [['🐎 Rent a riding horse', 'It waits at the door · 120 gold', 120, p => { const pl = p.room.place, f = G.free(pl.out.x + 30, pl.out.y + 10, 'car'); G.mkVeh('car', f.x, f.y, Math.PI / 2, { ai: 'park', owned: 1 }); G.msg('Your horse waits at the stable door', '#7fbf5a', 2.5); }],
    ['🪮 Grooming', 'Ride a mount in through the door: rest it for 150 gold', 0, null]] },
  painter: { title: 'The Wagon Painter', floor: '#9a8e7e', items: [['🎨 New colours', 'Ride a cart or horse in through the door: new colours, and the Watch loses you', 0, null]] }
};
const JOBSHOP = { diner: 'pizza', hospital: 'hospital', guns: 'news', bakery: 'bakery', chandler: 'chandler', stables: 'wash', painter: 'paint' };
const _mk = G.mkRoom; G.mkRoom = (k, pl) => {
  const D2 = SHOPROOM[k]; let r;
  if (D2) { r = { k, place: pl, solids: [], spots: [], deco: [], w: 560, h: 380, floor: D2.floor, title: D2.title };
    r.solids.push(box(30, 40, 500, 34, k === 'stables' ? '#6b4f35' : '#7a5232', { name: 'counter' }), box(24, 170, 52, 140, '#5a4a3a', { name: 'shelf' }), box(484, 170, 52, 140, '#5a4a3a', { name: 'shelf' }));
    D2.items.forEach(([label, sub, cost, fn, need], i) => r.spots.push({ x: 140 + i * 140, y: 130, r: 36, label, sub, act: fn ? buy(label.replace(/^\S+ /, ''), cost, fn, need) : p => G.msg(sub, '#f6e7b8', 3) }));
    r.door = { x: 235, y: r.h - 14, w: 90, h: 14 }; walls(r); }
  else r = _mk(k, pl);
  const sk = JOBSHOP[k]; if (sk && SH[sk]) { const sp = k === 'diner' ? [300, 250] : k === 'guns' ? [500, 362] : k === 'hospital' ? [100, 290] : [150, 270]; r.spots.push(workSpot(sk, sp[0], sp[1])); }
  return r;
};
/* walking in opens the shop's menu: what it sells and its work (the room is still there to walk around) */
const shopMenu = p => {
  const r = p.room; if (!r || r.k === 'hideout' || r.noMenu) return;
  const spots = r.spots.filter(s => s.act), work = spots.filter(s => s.work || /★/.test(s.label)), rest = spots.filter(s => !work.includes(s));
  const tile = (s, i, cls) => `<button class="tile ${cls || ''}" data-sp="${i}"><span class="t">${esc(s.label)}</span><span class="d">${esc(G.keysToTouch(s.sub || ''))}</span></button>`;
  ui.dismissable = 1;
  ui.open(`<h2>${esc(r.title || 'Shop')}</h2><p class="sub">Gold: <b style="color:var(--acc)">${fmt(money())}</b></p>
    ${work.length ? `<div class="sub" style="font-weight:800;letter-spacing:.08em;margin-top:6px">WORK</div><div class="grid shopg">${work.map(s => tile(s, spots.indexOf(s), 'shop-work')).join('')}</div>` : ''}
    ${rest.length ? `<div class="sub" style="font-weight:800;letter-spacing:.08em;margin-top:10px">${r.k === 'station' ? 'TRAVEL' : r.k === 'police' ? 'THE DESK' : 'FOR SALE'}</div><div class="grid shopg">${rest.map(s => tile(s, spots.indexOf(s))).join('')}</div>` : ''}
    <div class="row"><button class="b" id="smLook">Walk around</button><button class="b p" id="smOut">Leave ▶</button></div>`);
  const card = $('mcard');
  card.querySelectorAll('[data-sp]').forEach(el => el.onclick = e => { e.stopPropagation(); G.audio(); const s = spots[+el.dataset.sp]; ui.close(); s.act(p); if (!ui.isOpen() && p.room === r && !s.work && !/★/.test(s.label) && !G.mission) setTimeout(() => { if (!ui.isOpen() && p.room === r) shopMenu(p); }, 60); });
  $('smLook').onclick = e => { e.stopPropagation(); ui.close(); };
  $('smOut').onclick = e => { e.stopPropagation(); ui.close(); if (p.room) G.exitRoom(p); };
};
G.shopMenu = shopMenu;
const _or = G.onRoom; G.onRoom = (p, k) => { _or && _or(p, k); if (p.id || G.two) return; setTimeout(() => { if (p.room && !ui.isOpen() && G.mode === 'play') shopMenu(p); }, 30); };
/* phones: the room title sits under the top bar, not behind it */
const _drm0 = G.drawRoom, _drm = (vp, p) => { const r = p.room, t = r && r.title; if (r && ui.isOpen()) r.title = ''; try { _drm0(vp, p); } finally { if (r) r.title = t; } };
/* the room's name sign is hidden while a menu card is open over it (it showed faintly through the card's title) */
/* the room's view on a phone: below the top bar, and on an upright phone just tall enough for the room, so it sits right
   under its title instead of floating in an empty band (lm-jail.js draws its guards with the same view) */
G.roomView = (vp, r) => { if (!(G.touchUI && !G.two)) return vp; const sh = Math.max(0, (G.hudB || 0) - 80), o = { x: vp.x, y: vp.y + sh, w: vp.w, h: vp.h - sh, p: vp.p };
  if (r && o.h > o.w) { const s = Math.min((o.w - 40) / r.w, 1.8); o.h = Math.min(o.h, r.h * s + 190 + 24); } return o; };
G.drawRoom = (vp, p) => { if (G.touchUI && !G.two) { const o = G.roomView(vp, p.room), y = vp.y, h = vp.h; vp.y = o.y; vp.h = o.h; try { _drm(vp, p); } finally { vp.y = y; vp.h = h; } } else _drm(vp, p); };

/* ---------- the wagon painter: pick colours, pay a fee that grows with notoriety, and the Watch loses you ---------- */
G.paintFee = () => { const s = Math.ceil(G.heat || 0); return s ? 300 + 250 * s : 150; };
const _di = G.driveIn; G.driveIn = (p, pl, k) => {
  if (k !== 'spray') return _di(p, pl, k);
  const v = p.veh, S = G.S; p.doorCD = 3; v.spd = 0; v.vx = v.vy = 0; if (p.id || G.two) return _di(p, pl, k);
  const fee = G.paintFee(), sh = Math.ceil(G.heat || 0), cart = G.isCart ? G.isCart(v) : false; let col = (D.PAINTS.filter(c => c !== v.col)[0]);
  const draw = () => {
    ui.dismissable = 1;
    ui.open(`<div style="border-left:6px solid #d9669b;padding-left:14px"><div class="sub" style="color:#d9669b;font-weight:800">🎨 THE WAGON PAINTER</div><h2>New colours for your ${esc(VT[v.t].n)}</h2>
      <p>"${cart ? 'A fresh coat on the cart' : 'New barding for the horse'} and nobody in the Watch will know you. Pick a colour."</p>
      <div class="bfacts"><div><small>NOTORIETY</small>${sh ? '🛡'.repeat(sh) + ' → <b style="color:#7fbf5a">gone</b>' : 'Nobody is after you'}</div><div><small>FEE</small><b style="color:var(--acc)">${fmt(fee)} gold</b> <span class="sub">(you have ${fmt(money())})</span></div></div>
      <div class="pswat">${D.PAINTS.map(c => `<span class="sw${c === col ? ' on' : ''}" data-c="${c}" style="background:${c}"></span>`).join('')}</div>
      ${money() < fee ? '<p style="color:var(--hot);font-weight:700">Not enough gold. Rosa doesn\'t paint on credit.</p>' : ''}</div>
      <div class="row"><button class="b p" id="pnOk" ${money() < fee ? 'disabled' : ''}>🎨 Paint it · ${fmt(fee)}</button><button class="b" id="pnNo">Not now</button></div>`);
    const card = $('mcard');
    card.querySelectorAll('[data-c]').forEach(el => el.onclick = e => { e.stopPropagation(); col = el.dataset.c; card.querySelectorAll('.pswat .sw').forEach(s => s.classList.toggle('on', s === el)); });
    $('pnNo').onclick = e => { e.stopPropagation(); ui.close(); G.msg('Ride out the way you came', '#aaa', 1.5); };
    $('pnOk').onclick = e => { e.stopPropagation(); if (money() < fee) return; S.pts[S.city] -= fee; ui.close(); p.cut = { k: 'spray', v, pl, t: 0, dur: 4.2, from: v.col, to: col, mist: [] }; v.spd = 0; v.vx = v.vy = 0; G.sfx.coin(); G.msg('Wagon Painter -' + fmt(fee), '#fff', 2); };
  };
  draw();
};
const css = document.createElement('style');
css.textContent = `.pswat{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}.pswat .sw{width:34px;height:34px;border-radius:50%;border:3px solid rgba(255,255,255,.25);cursor:pointer;display:inline-block}.pswat .sw.on{border-color:#fff;box-shadow:0 0 0 3px #d9669b}
.shopg .tile{min-height:0;padding:11px 14px;gap:3px}.shop-work{border-color:${TEAL}!important}.shop-work .t{color:${TEAL}}`;
document.head.appendChild(css);
/* wanted? one tip, the first time each chase gets serious */
let tipT = 0;
const _ah = G.addHeat; G.addHeat = h => { const was = G.heat; _ah(h); if (was < 2 && G.heat >= 2 && G.time - tipT > 120 && !(G.mission && G.mission.step && G.mission.step.k === 'lose')) { tipT = G.time; const pl = G.placeOf('paint'), p = G.P[0]; if (pl && p) G.msg('🎨 The Watch is after you. Ride into the Wagon Painter (' + M5(hyp(pl.out.x - p.x, pl.out.y - p.y)) + ' m) for new colours', '#d9669b', 4); } };

/* ---------- passers-by and cart drivers with a quick job (teal "!") ----------
   Dec 18, 2026 (suggestions #10, #11, #12): passers-by give only their own tasks (never the main quest); there are eight
   kinds and the same kind never comes twice in a row; the places are spread across town (was 40 to 160 m away, now about
   110 to 400 m); and a person who waved stays waiting where they were (☰ → Side quests lists them) until you help, wave
   them off, or leave the realm. */
let OF = [], ofT = 25, lastKinds = [];
const placeOut = k => { const pl = G.placeOf && G.placeOf(k); return pl ? { x: pl.out.x, y: pl.out.y } : null; };
const farRoad = (q, a, b) => G.nearestRoad(q.x, q.y, a, b);
const QUICK = {
  cat: q => { const a = G.walkSpot(q.x, q.y, 900, 1600); return { title: 'Whiskers Is Lost', type: 'Errand', intro: 'My cat Whiskers ran off chasing a goose, right across town. Please find her! She hates water and loves fish.', pts: 1100,
    steps: [{ k: 'go', to: { x: a.x, y: a.y }, txt: 'Find Whiskers (marked)' }, { k: 'go', to: { x: q.x, y: q.y }, txt: 'Bring Whiskers home' }] }; },
  letter: q => { const a = farRoad(q, 1800, 3000); return { title: 'A Very Urgent Letter', type: 'Courier', intro: 'This letter must reach my sweetheart on the far side of town before the noon bell. Hurry, but don\'t read it!', pts: 1300,
    steps: [{ k: 'go', to: { x: a.x, y: a.y }, veh: 1, t: 95, txt: 'Get a mount and deliver the letter' }] }; },
  goose: q => { const g = pick(G.gangsHere()); return { title: 'Goose Thieves', type: 'Brawl', intro: 'Two of the ' + D.GANGS[g].n + ' grabbed my prize goose! Get it back, kindly.', pts: 1200, sideG: g,
    steps: [{ k: 'kill', n: 2, gang: g, txt: 'Knock down the goose thieves' }, { k: 'collect', n: 1, txt: 'Grab the goose (in the sack)' }] }; },
  cart: q => ({ title: 'My Back Is Done In', type: 'Fetch', intro: 'I hurt my back loading this cart. Drive it to the horse market for me and keep the tip.', pts: 1000,
    steps: [{ k: 'steal', vt: q.cart.t, txt: 'Climb on the marked cart' }, { k: 'deliver', to: 'tow', txt: 'Drive it to the horse market' }] }),
  ring: q => { const a = G.walkSpot(q.x, q.y, 1300, 2300); return { title: 'Grandmother\'s Ring', type: 'Search', intro: 'I lost my grandmother\'s ring feeding the ducks on the far side of town. Could you look for it? I can\'t walk that far.', pts: 1200,
    steps: [{ k: 'go', to: { x: a.x, y: a.y }, txt: 'Search for the ring (marked)' }, { k: 'go', to: { x: q.x, y: q.y }, txt: 'Give the ring back' }] }; },
  medicine: q => { const ap = placeOut('hospital') || farRoad(q, 1200, 2000), h = G.walkSpot(ap.x, ap.y, 1200, 2200); return { title: 'Medicine for Gran', type: 'Errand', intro: 'Gran\'s cough is worse. Fetch her tonic from the apothecary and take it to her cottage. I\'ll pay what I have.', pts: 1300,
    steps: [{ k: 'go', to: { x: ap.x, y: ap.y }, txt: 'Fetch the tonic at the apothecary' }, { k: 'go', to: { x: h.x, y: h.y }, txt: 'Take it to Gran\'s cottage (marked)' }] }; },
  pig: q => { const a = farRoad(q, 1500, 2600); return { title: 'The Runaway Pig', type: 'Chase', intro: 'Duchess, my prize pig, bolted for the town gate! Ride after her and lead her back before the market closes.', pts: 1250,
    steps: [{ k: 'go', to: { x: a.x, y: a.y }, veh: 1, t: 80, txt: 'Ride after Duchess the pig' }, { k: 'go', to: { x: q.x, y: q.y }, txt: 'Lead Duchess home' }] }; },
  stew: q => { const tv = placeOut('pizza') || farRoad(q, 900, 1500), a = farRoad(tv, 1600, 2600); return { title: 'Hot Stew for the Night Watch', type: 'Courier', intro: 'My husband is on the night watch at the far gate with nothing to eat. Take him a pot of stew from the tavern while it\'s hot!', pts: 1300,
    steps: [{ k: 'go', to: { x: tv.x, y: tv.y }, txt: 'Pick up the stew at the tavern' }, { k: 'go', to: { x: a.x, y: a.y }, veh: 1, t: 80, txt: 'Ride the stew to the gate before it cools' }] }; }
};
const WALKERS = ['cat', 'letter', 'goose', 'ring', 'medicine', 'pig', 'stew'];
const TITLES = { cat: 'Whiskers Is Lost', letter: 'A Very Urgent Letter', goose: 'Goose Thieves', ring: 'Grandmother\'s Ring', medicine: 'Medicine for Gran', pig: 'The Runaway Pig', stew: 'Hot Stew for the Night Watch' };
/* never the same kind twice in a row, nor one that is already waiting (brief 12: variety) */
const nextQuick = (pool, r) => { r = r || R; const open = OF.map(o => o.kind), L = pool.filter(k => k !== lastKinds[0] && !open.includes(k)); const k = (L.length ? L : pool.filter(k => k !== lastKinds[0]))[(r() * (L.length || pool.length - 1)) | 0] || pool[0]; lastKinds.unshift(k); lastKinds.length = Math.min(lastKinds.length, 3); return k; };
G.quickKinds = (n, r) => { const save = lastKinds.slice(), out = []; lastKinds = []; for (let i = 0; i < n; i++) out.push(nextQuick(WALKERS.concat('cart'), r)); lastKinds = save; return out; };
const dropOffer = o => { if (o.q) { o.q.offer = 0; o.q.goto = null; o.q.spd = 30; } OF = OF.filter(x => x !== o); };
const civAt = o => { const q = G.mkCiv(o.x, o.y, { spd: 0 }); q.goto = { x: o.x, y: o.y }; q.pt = 999; q.offer = 1; return q; };
const stepOffers = dt => {
  const p = G.P[0]; if (!p || !G.M || G.mode !== 'play' || G.two) return;
  for (const o of OF.slice()) { o.age = (o.age || 0) + dt;
    if (o.cart && (o.cart.wreck || !G.vehs.includes(o.cart) || G.P.some(q => q.veh === o.cart) && !G.mission) || o.age > 600) { dropOffer(o); continue; }
    if (o.q && !G.crit.includes(o.q)) o.q = null; /* walked out of sight: they wait at their spot */
    if (!o.q && hyp(o.x - p.x, o.y - p.y) < 900) o.q = civAt(o);
    if (o.q) { o.q.x = o.x; o.q.y = o.y; o.q.ang = Math.atan2(p.y - o.y, p.x - o.x); } }
  if (G.mission || G.job || G.act || p.room) return;
  ofT -= dt; if (ofT > 0) return; ofT = 40 + R() * 20; if (OF.length >= 3) return;
  const want = nextQuick(OF.some(o => o.cart) ? WALKERS : WALKERS.concat('cart'));
  if (!spawnOffer(p, want) && want === 'cart') { lastKinds.shift(); spawnOffer(p, nextQuick(WALKERS)); }
};
/* someone waves you over: a cart driver by a parked cart, or a passer-by */
const spawnOffer = (p, want) => {
  if (want === 'cart') { const L = G.vehs.filter(v => v.ai === 'park' && !v.mark && !v.owned && !v.wreck && !v.mk && v.hp > (v.maxhp || 1) * .6 && ['van', 'truck', 'pickup'].includes(v.t) && hyp(v.x - p.x, v.y - p.y) > 180 && hyp(v.x - p.x, v.y - p.y) < 560);
    const v = L[0]; if (v) { const f = G.free(v.x + Math.cos(v.ang + 1.57) * 26, v.y + Math.sin(v.ang + 1.57) * 26, 'foot'); const o = { x: f.x, y: f.y, cart: v, kind: 'cart', label: '🫏 A cart driver: ' + QUICK.cart({ cart: v }).title }; o.q = civAt(o);
      OF.push(o); return o; } return null; }
  /* not on top of someone else who is waving */
  const busy = q => OF.some(o => hyp(o.x - q.x, o.y - q.y) < 160);
  let s = null; for (let k = 0; k < 6 && (!s || busy(s)); k++) s = G.walkSpot(p.x, p.y, 200, 420); if (!s || busy(s) || G.solid(s.x, s.y, 'foot')) return null;
  const kind = want === 'cart' ? 'cat' : want; const o = { x: s.x, y: s.y, kind, label: '👋 A passer-by: ' + TITLES[kind] }; o.q = civAt(o);
  OF.push(o); return o;
};
G.spawnOffer = k => spawnOffer(G.P[0], k);
G.takeOffer = o => takeOffer(o, G.P[0]);
const nearOffer = p => !p || p.veh || p.room ? null : OF.find(o => o.q && hyp(o.q.x - p.x, o.q.y - p.y) < 34);
const takeOffer = (o, p) => {
  if (G.mission) { G.msg('Finish the current quest first', '#aaa', 1.6); return; }
  const def = QUICK[o.kind](o.cart ? { x: o.x, y: o.y, cart: o.cart } : o); def.side = 1; def.who = o.cart ? 'A cart driver' : 'A passer-by';
  ui.brief({ def, icon: o.cart ? '🫏' : '👋', kicker: 'SIDE QUEST · ' + def.type.toUpperCase(), title: def.title, from: def.who + ' in ' + zn(o), col: TEAL, text: def.intro, pts: def.pts, step: 'paid in gold' }, () => {
    dropOffer(o); G.startMission(def, 'side');
    if (o.cart) { const m = G.mission; if (m && m.mv && m.mv !== o.cart) { const i = G.vehs.indexOf(m.mv); if (i >= 0) G.vehs.splice(i, 1); } if (m) { m.mv = o.cart; o.cart.mark = 1; m.at = { x: o.cart.x, y: o.cart.y }; } } });
};
const _tu = G.tryUse; G.tryUse = p => { if (!p.id && !p.veh && !p.room && G.mode === 'play') { const o = nearOffer(p); if (o) { takeOffer(o, p); return; } } return _tu(p); };
const _hud = ui.hud; ui.hud = () => { _hud(); const p = G.P[0], pr = $('prompt'); if (!p || !pr || p.veh || p.room || p.dead || G.mode !== 'play') return; const o = nearOffer(p); if (!o) return;
  const t = (G.touchUI ? '<b>✋</b> ' : '<b>E</b> ') + (o.cart ? 'talk to the cart driver (quick job)' : 'talk to the passer-by (quick job)'); pr._t = t; pr.innerHTML = t; pr.style.display = 'block'; };
const _up = G.update; G.update = dt => { _up(dt); stepOffers(dt); };
const _ec = G.enterCity; G.enterCity = (...a) => { OF = []; ofT = 25; _ec(...a); };
const bubble = (c, x, y, t) => { const b = Math.sin(t * 5 + x) * 2; c.save(); c.translate(x, y - 32 + b); c.fillStyle = 'rgba(16,11,6,.92)'; c.strokeStyle = TEAL; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-4, 7); c.lineTo(0, 13); c.lineTo(4, 7); c.fill(); c.fillStyle = TEAL; c.font = 'bold 13px Inter,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1); c.restore(); };
const _pr = G.drawProps; G.drawProps = (c, vis, t) => { _pr && _pr(c, vis, t); const p = G.P[0];
  for (const o of OF) { if (!o.q || !vis(o.q, 60)) continue; bubble(c, o.q.x, o.q.y, t); if (p && !G.mission && hyp(o.q.x - p.x, o.q.y - p.y) < 220) G.label((o.cart ? '🫏 CART DRIVER' : '👋 PASSER-BY') + ' · QUICK JOB', o.q.x, o.q.y - 54, TEAL, 'rgba(10,10,14,.88)', 10); }
  /* a little "work" board by every shop door that has jobs */
  if (G.mission || !G.places) return;
  for (const pl of G.places) { if (!SH[pl.k] || !vis(pl.door, 120)) continue; const x = pl.door.x + 30, y = pl.door.y + 18; c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2, 3, 9, 4, 0, 0, 7); c.fill(); c.fillStyle = '#5a3a1e'; c.fillRect(-1.5, -16, 3, 18);
    c.fillStyle = TEAL; c.strokeStyle = '#123'; c.lineWidth = 1; c.beginPath(); c.roundRect(-9, -24, 18, 12, 2); c.fill(); c.stroke(); c.fillStyle = '#062'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#05302a'; c.fillText('WORK', 0, -17.5); c.restore();
    if (p && hyp(pl.door.x - p.x, pl.door.y - p.y) < 200) G.label((ICON[pl.k] || '') + ' ' + SH[pl.k].n.toUpperCase() + ' · WALK IN', pl.door.x, pl.door.y + 50, TEAL, 'rgba(10,10,14,.88)', 10); } };
const _mi = G.mapIcons; G.mapIcons = () => { const L = _mi();
  for (const pl of G.places || []) if (SH[pl.k]) L.push({ cat: 'shops', x: pl.out.x, y: pl.out.y, ic: ICON[pl.k] || '🔨', label: SH[pl.k].n, desc: 'Walk in: shop and a paid job (' + JT[nextKind(pl.k)] + ').', imp: 1 });
  for (const o of OF) L.push({ cat: 'story', x: o.x, y: o.y, ic: o.cart ? '🫏' : '👋', label: o.label, desc: 'A quick paid job. Walk up and press E.', col: TEAL, imp: 1 });
  return L; };
/* job givers for the minimap and the Quest log: shops with work, passers-by and cart drivers */
G.sideGivers = p => { const L = [];
  for (const pl of G.places || []) if (SH[pl.k]) L.push({ x: pl.out.x, y: pl.out.y - 14, col: TEAL, icon: ICON[pl.k], label: (ICON[pl.k] || '') + ' ' + SH[pl.k].n, desc: JT[nextKind(pl.k)], kind: 'shop' });
  for (const o of OF) L.push({ x: o.x, y: o.y, col: TEAL, icon: o.cart ? '🫏' : '👋', label: o.label, desc: 'waiting in ' + zn(o), kind: 'wave' });
  return L; };
G.offers = () => OF;
})();
