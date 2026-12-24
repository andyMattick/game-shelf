/* Stick Pilot online: rooms, the shared sky and the screens between flights. The rules are in net-rules.js.
 * The room holds the days, the picks and the results. While flying, each pilot writes their own small track beside
 * the room about once a second (nobody else writes it, so writes never collide) and reads everybody else's.
 * Your own company lives on your device and in S, exactly as in the solo game. */
(function () {
  'use strict';
  const K = window.StickKit, N = window.StickNet, Net = window.GameNet, GS = window.GameSave; if (!K || !N || !Net) return;
  const adapter = Net.detect(), ME = Net.clientId(adapter.kind === 'local'), $ = i => document.getElementById(i), money = K.money, STRIPS = K.STRIPS;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const TICK = 900, PATIENCE = 60e3, DAYS = { taxi: [[4, 'Short'], [6, 'Normal'], [9, 'Long']], race: [[3, '3 races'], [5, '5 races'], [7, '7 races']] };
  let watching = false, follow = null, room = null, doc = null, st = null, shown = '', seen = {}, opts = { mode: 'taxi', days: 6, world: 0 }, busy = false, reading = false;
  const g = () => doc && doc.game, mine = () => N.who(g(), ME), list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]), nameOf = c => (c === ME ? 'you' : N.who(g(), c).name);
  function toast(t) { const o = $('ntoast'); if (o) o.remove(); const n = document.createElement('div'); n.id = 'ntoast'; n.setAttribute('role', 'status'); n.textContent = t; $('view').appendChild(n); setTimeout(() => n.remove(), 3200); }

  // ---------- a day's fares, weather and race course (the same for everybody) ----------
  const FIELDS = [0, 1, 2, 3, 4], WXS = ['breezy', 'windy', 'breezy', 'fog', 'windy', 'ice', 'night', 'storm'];
  const B = window.StickBots, WORLDS = K.WORLDS;
  // build something in the day's world, then put the map back to the one on screen
  const inWorld = (w, fn) => { const was = K.WORLD; K.world(w); try { return fn(); } finally { K.world(was); } };
  const dayWorld = (g, day) => (g.world === 'mix' ? [1, 0, 2, 3][(day - 1 + g.days) % 4] : +g.world || 0);
  const busy3 = g => g.kind === 'taxi' && !['ice', 'storm'].includes(g.today.wx) && g.players.filter(p => !p.gone).length > 2;
  const make = {
    taxi(day, n, g) { const w = dayWorld(g, day); return inWorld(w, () => Object.assign({ world: w }, make.fares(day, n, w))); },
    race(day, g) { const w = dayWorld(g, day); return inWorld(w, () => Object.assign({ world: w }, make.course())); },
    botPick(g, p) { const l = g.today.jobs; if (!l) return { job: 0 }; const ok = l.map((j, i) => i).filter(i => !K.FARE[l[i].type].comfort); return { job: K.pick(ok) }; },
    // how a bot's flight goes: the same times its plane is drawn at, a chance of missing rings, a chance of a crash
    botFly(g, p) {
      return inWorld(g.today.world, () => {
        const T = g.today, k = B.SKILLS[p.skill] || B.SKILLS.normal, to = g.kind === 'race' ? T.to : T.jobs[p.ready.job].to;
        if (g.kind === 'race') {
          const f = p.fly = Object.assign(B.racer(p.skill, T.rings, T.wind * T.rings[0].d), { to, level: 0, back: 10 * (p.lane % 3 + 1) }), r = botRoute(g, p), m = B.marks(r, f, T.rings), end = r.rings[r.rings.length - 1].t; if (Math.random() < k.rc) f.crash = Math.round(r.T * K.rand(.4, .97));
          const race = f.crash && f.crash < end ? 0 : m[m.length - 1].t; return { kind: f.crash ? 'crash' : 'landed', home: f.crash ? 0 : Math.round(r.T * 100) / 100, sum: 0, race, hit: f.errs.filter((e, i) => Math.abs(e) < T.rings[i].r).length, loops: f.turns.filter(Boolean).length, want: T.rings.filter(h => h.loop).length };
        }
        const f = { to, v: k.v + K.rand(-2, 2), delay: K.rand(1.5, 4), level: K.level(T.field, to, p.lane).y, crash: 0 };
        p.fly = f; const r = botRoute(g, p); if (Math.random() < k.crash) f.crash = Math.round(r.T * K.rand(.55, .97));
        const j = T.jobs[p.ready.job], pay = Math.round(j.base * (1 + Math.min(1, p.won) * .1) / 5) * 5, air = Math.round(r.air * 10) / 10;
        if (f.crash) return { kind: 'crash', sum: -450, paid: false, air, to };
        return { kind: 'landed', sum: Math.round(pay * (1 + (Math.random() < k.tip ? .4 : 0)) - K.rand(30, 80)), paid: true, pay, air, to };
      });
    },
    fares(day, n, w) {
      const field = K.pick(FIELDS), wx = day === 1 ? 'breezy' : K.pick(w === 3 ? WXS.filter(x => x !== 'ice') : WXS), routes = FIELDS.filter(j => j !== field && Math.abs(j - field) <= 2), kinds = ['drop'].concat(['nervous', 'hurry', 'heavy', 'shady', 'thrill', 'boss', 'star'].sort(() => Math.random() - .5)), jobs = [];
      for (let i = 0; i < Math.max(4, n + 2); i++) {
        const type = kinds[i % kinds.length], to = routes[i % routes.length], d = Math.abs(STRIPS[to].x - STRIPS[field].x);
        jobs.push({ who: K.name(), type, to, wx, con: null, friends: Math.floor(K.rand(3)), base: (70 + d * .035) * K.WX[wx].pay * (K.FARE[type].pay || 1) * WORLDS[w].more, limit: Math.round(d / 38 + 40) });
      }
      return { field, wx, wind: K.weather(wx, field, routes[0]).wind, jobs, alien: day > 1 && Math.random() < (wx === 'night' || w === 3 ? .5 : .25) ? K.rand(.25, .5) : 0 };
    },
    course() {
      const field = K.pick(FIELDS), to = K.pick(FIELDS.filter(j => Math.abs(j - field) === 2)), wx = K.pick(['breezy', 'windy', 'night']), w = K.weather(wx, field, to);
      return { field, to, wx, wind: w.wind, rings: K.raceRings(field, to, w) };
    }
  };
  // where a bot is, worked out from the room alone, so everybody sees it in the same place
  const routes = new Map();
  function botRoute(g, p) { const T = g.today, f = p.fly; return B.route({ a: STRIPS[T.field], z: STRIPS[f.to], level: f.level, v: f.v, delay: f.delay, rings: f.errs && T.rings, errs: f.errs, turns: f.turns, back: f.back }); }
  function botNow(p, t) {
    const k = p.cid + g().day; let r = routes.get(k); if (!r) routes.set(k, r = { p, day: g().day, bot: true, k: g().kind === 'race' ? 7 : [0, 1, 2, 5][p.cid.length % 4], route: botRoute(g(), p) }); if (r.route.race && !r.marks) r.marks = B.marks(r.route, p.fly, g().today.rings);
    const o = B.at(r.route, t, K.ground), c = p.fly.crash; r.gone = c && t > c; Object.assign(r, { p, px: o.x, py: o.y + ((near.get(p.cid + g().day) || {}).lift || 0), th: o.th, dir: o.dir, left: o.left, still: !o.up, up: !r.gone, sp: (r.marks || []).filter(m => m.at <= t).map(m => m.t), w: 'up' }); return r;
  }
  // the same customer pays each pilot by their own plane and name
  const mult = () => (.75 + K.S.rep * .1) * (1 + K.comfy() * .05) * (K.S.cert ? 1.1 : 1);
  const jobs = () => g().today.jobs.map(j => { const party = Math.min(j.friends, K.P().seats - 1); return Object.assign({}, j, { party: j.type === 'drop' ? 0 : party, busy: busy3(g()) && j.type !== 'drop' ? g().players.filter(p => !p.gone).length - 1 : 0, pay: Math.round(j.base * mult() * (1 + party * .5) / 5) * 5 }); });
  const worth = () => Math.round(K.S.cash + K.P().c / 2);
  function sky(from, to) { const T = g().today, w = K.weather(T.wx, from, to); w.wind = T.wind; w.cells.forEach((c, i) => { c.x = STRIPS[from].x + (STRIPS[to].x - STRIPS[from].x) * (i ? .68 : .38); c.r = 320; c.v = T.wind * .3; }); return w; }

  // ---------- what the game itself asks while online ----------
  const NET = {
    save() { if (st && doc) { st.S = K.S; set(key(), st); } },
    jobs, slip(f) { for (const r of rivals()) { const d = (r.px - f.x) * f.dir; if (r.up && d > 12 && d < 95 && Math.abs(r.py - f.y) < 9) return (f.slip = f.t, true); } return false; },
    col: () => mine() && mine().color, alien: () => g().today.alien || 0,
    pick(i) { const w = worth(); push(d => N.ready(d.game, ME, i < 0 ? { sit: true } : { job: i }, w, make)); },
    bar() { const p = $('panel').firstElementChild; if (p) p.insertAdjacentHTML('afterbegin', '<div class="netbar" id="netbar"></div>'); bar(); },
    landed(r) { reading = true; const w = worth(); NET.save(); track('down'); push(d => N.landed(d.game, ME, r, w)); },
    raced(f, o) {
      const done = f.sp.length === f.stage.length, r = { kind: o.kind, race: done ? f.sp[f.sp.length - 1] : 0, home: o.kind === 'landed' ? Math.round(f.t * 100) / 100 : 0, hit: f.hit, loops: f.loopsOk, want: f.stage.filter(h => h.loop).length, sum: 0 }, w = worth();
      if (o.dead) { K.bury(K.S.pilot, o.cause, 'Air race'); K.S.pilot = K.name(); K.S.pflights = 0; } K.keepSplits(f); NET.save(); track('down');
      push(d => N.landed(d.game, ME, r, w)); shown = 'wait'; waitScreen(`<p>${done ? `Over the line in ${r.race.toFixed(1)} seconds. ` : 'You never crossed the line. '}${f.hit} of ${f.stage.length} checkpoints, ${r.loops} of ${r.want} loops.${f.pen ? ` <span class="neg">${f.pen} seconds were added for what you missed.</span>` : ''}</p>${o.kind === 'crash' ? `<p>${esc(K.S.pilot)} ${o.dead ? 'has taken over: the last pilot ' : ''}${esc(o.cause)}. No landing, no prize.</p>` : done && !r.home ? '<p>That was a field, not a runway. No prize.</p>' : ''}${K.legText(f)}`);
    },
    // the clocks of everybody still in the race, up to the last checkpoint they have passed
    racers: () => rivals().filter(r => r.sp && !r.gone && !(r.p.res && !r.p.bot && !r.p.res.race)).map(r => ({ n: r.p.name, sp: r.sp })),
    view() { reading = false; shown = ''; K.F = null; sync(); },
    draw(f, k, t) {
      const c = K.cx(), dt = Math.min(.1, t - (NET.t0 || t)), edge = { l: [], r: [] }; NET.t0 = t; let n = 0;
      for (const r of rivals()) {
        n++; if (!r.up) continue; if (!r.bot) place(r, f.t, dt); const a = K.X(r.px), b = K.Y(r.py), W = K.W();
        c.font = '18px "Patrick Hand",cursive'; c.fillStyle = f.wx.night ? '#fff' : K.INK;
        if (a > -40 && a < W + 40) {
          K.plane(a, b, k, { dc: r.dir, th: r.th, rpm: 1, t, kind: r.k, col: r.p.color }); c.textAlign = 'center'; c.fillText(r.p.name, a, b - 4.6 * k - (f.onG ? n * 18 : 0));
          if (r.u) K.drawUfo({ x: r.u[0], y: r.u[1], v: 0, g: 0, bye: 0 }, t);
        } else { const L = a < 0; c.textAlign = L ? 'left' : 'right'; const col = L ? edge.l : edge.r; let y = Math.max(262, Math.min(b, 350)); while (col.some(q => Math.abs(q - y) < 21)) y += 7; col.push(y); K.dot(L ? 12 : W - 12, y - 6, 6, r.p.color, 2); c.fillText(`${r.p.name} ${Math.round(Math.abs(r.px - f.x) * 3.281 / 50) * 50} ft`, L ? 24 : W - 24, y); }
      }
    },
    // the others are really there: fly into one and you both know it
    meet(dt) {
      for (const r of rivals()) {
        const f = K.F, o = r.meet = near.get(r.p.cid + g().day) || {}; near.set(r.p.cid + g().day, o); if (!r.up || r.px == null || r.still) continue;
        const was = o.lift || 0, b = { x: r.px, y: r.py - (r.bot ? was : 0), dir: r.dir }, dx = (r.px - f.x) * f.dir;
        if (!o.warn && o.clear && !f.onG && dx > 30 && dx < (r.dir === f.dir ? 130 : 600) && Math.abs(r.py - f.y) < 9) { o.warn = 1; K.say('You', r.dir === f.dir ? `Careful, that is ${r.p.name} right in front!` : `${r.p.name} is coming straight at us!`, 1); }
        if (K.meet(o, b, r.p.name, dt, r.bot)) return;
      }
    },
    map(dot) { for (const r of rivals()) if (r.up && r.px != null) dot(r.px, r.py, r.p.color); }
  };

  // ---------- the shared sky: my track out, theirs in ----------
  const near = new Map(), tracks = new Map(); let out = null, outRev = 0, lastSample = -1;
  const tkey = i => (window.GAME_CONFIG && window.GAME_CONFIG.prefix || 'sp') + '-room-' + room.code + 'ABCDEF'[i], idx = c => g().players.findIndex(p => p.cid === c);
  const rivals = () => { if (!g() || g().phase !== 'fly') return []; const t = watching ? lookT() : K.F ? K.F.t : (Date.now() - (seen[g().v] || Date.now())) / 1000 - 4; return g().players.filter(p => p.cid !== ME && !p.gone).map(p => (p.bot ? (p.fly && !p.ready.sit ? botNow(p, t) : null) : tracks.get(p.cid))).filter(r => r && r.day === g().day); };
  function sample() { // four times a second while in the air
    const f = K.F; if (!f || !f.job || !room || f.over) return; const n = Math.floor(f.t * 4); if (n === lastSample || f.hold > 0) return; lastSample = n;
    const r = v => Math.round(v * 10) / 10; if (!out || out.day !== g().day) out = { day: g().day, s: [] };
    out.k = f.kind; out.s.push([Math.round(f.t * 100) / 100, r(f.x), r(f.y), Math.round(f.th * 100) / 100, f.dir, r(f.vf * f.dc || 0), Math.round(f.om * 100) / 100, r(f.vy)]); if (out.s.length > 9) out.s.shift();
    out.u = f.ufo && !f.ufo.bye ? [r(f.ufo.x), r(f.ufo.y)] : 0; out.h = f.hit; out.sp = f.sp; out.left = Math.round(Math.abs(STRIPS[f.target].x - f.x)); out.w = f.jumped ? 'alone' : 'up';
  }
  async function track(w) {
    if (!out || !room || doc.code === 'BOTS' || out.day !== g().day) return; if (w) out.w = w; const k = tkey(idx(ME)), code = room.code;
    const sendIt = () => adapter.put(k, Object.assign({ rev: outRev + 1, writer: ME, at: Date.now() }, out), outRev);
    try { if (await sendIt()) outRev++; else { const d = await adapter.get(k); outRev = d ? d.rev || 0 : 0; if (room && room.code === code && await sendIt()) outRev++; } } catch (e) { /* next second */ }
  }
  function place(r, T, dt) { // where they are now: between two samples, or carried on for up to 2.5 seconds past the last
    const s = r.s, n = s.length; let a = s[n - 1], x, y, th = a[3]; const b = s[Math.max(0, n - 3)], vy = a[0] > b[0] ? (a[2] - b[2]) / (a[0] - b[0]) : 0;
    if (T >= a[0]) { const q = Math.min(2.5, T - a[0]); x = a[1] + a[5] * q; y = a[2] + vy * q * .7;
      const w = a[6] || 0; if (Math.abs(w) > .5) { const V = Math.hypot(a[5], a[7]), h = Math.atan2(a[7], a[5] * a[4]), u = Math.min(q, 4.5 / Math.abs(w)); x = a[1] + a[4] * V / w * (Math.sin(h + w * u) - Math.sin(h)); y = Math.max(K.ground(x) + 8, a[2] - V / w * (Math.cos(h + w * u) - Math.cos(h))); th = a[3] + w * u; } } // halfway round a loop: carry on round
    else { let i = n - 1; while (i > 0 && s[i - 1][0] > T) i--; const c = s[Math.max(0, i - 1)], d = s[i], q = d[0] > c[0] ? Math.max(0, Math.min(1, (T - c[0]) / (d[0] - c[0]))) : 0; x = c[1] + (d[1] - c[1]) * q; y = c[2] + (d[2] - c[2]) * q; th = c[3] + (Math.abs(d[3] - c[3]) > 3 ? 0 : d[3] - c[3]) * q; }
    if (r.fresh && r.px != null) { r.ox = r.px - x; r.oy = r.py - y; if (Math.abs(r.ox) > 400) r.ox = r.oy = 0; } r.fresh = false; const e = Math.exp(-2.5 * dt); r.ox = (r.ox || 0) * e; r.oy = (r.oy || 0) * e; r.px = x + r.ox; r.py = y + r.oy; r.th = th; r.dir = a[4];
  }
  async function readTracks() {
    if (!g() || g().phase !== 'fly') return; const day = g().day, me = room; if (doc.code === 'BOTS') { if (shown === 'wait') status(); return; } // nobody to ask
    await Promise.all(g().players.map(async (p, i) => {
      if (p.cid === ME || p.bot || p.gone || p.res) { const t = tracks.get(p.cid); if (t) t.up = false; return; } let d = null; try { d = await adapter.get(tkey(i)); } catch (e) { return; }
      if (room !== me || !d || d.day !== day || !d.s || !d.s.length) return; const o = tracks.get(p.cid), r = o && o.day === day ? o : { day }; if (r.rev === d.rev) return;
      Object.assign(r, { rev: d.rev, p, s: d.s, k: d.k || 0, u: d.u, w: d.w, h: d.h, sp: d.sp, left: d.left, up: d.w !== 'down', fresh: true, got: Date.now() }); tracks.set(p.cid, r);
    }));
    if (shown === 'wait') status();
  }
  let beat = null, tick = 0; const loop = () => { clearInterval(beat); beat = setInterval(() => { if (!room) return clearInterval(beat); sample(); if (++tick % 8 === 0 && g() && g().phase === 'fly') { if (K.F && K.F.job) track(); readTracks(); } if (tick % 8 === 0) clocks(); }, TICK / 8); };

  // ---------- screens ----------
  const key = () => 'sp:net:' + doc.code + ':' + ME;
  async function push(fn) { if (!room || busy) return; busy = true; const ok = await room.edit(d => (d.status === 'play' && d.game && fn(d) !== false ? undefined : false)); busy = false; if (!ok && room && room.offline) toast('Can\'t reach the room. Trying again.'); if (room && !ok) { const w = await room.refresh(); if (w) onDoc(w); } return ok; }
  const swatch = p => `<i class="swatch" style="background:${p.color}"></i>`;
  function bar() {
    const b = $('netbar'), G = g(); if (!b || !G) return; const l = N.standings(G), rdy = G.players.filter(p => p.ready && !p.gone && !p.bot), solo = G.players.filter(p => !p.bot && !p.gone).length < 2;
    b.innerHTML = `<b>Day ${G.day} of ${G.days}, ${esc(WORLDS[G.today.world || 0].n)}. Everybody is at ${esc(STRIPS[G.today.field].n)}. ${esc(K.WX[G.today.wx].t)}.</b><br>${l.map((p, i) => `<span class="nw">${swatch(p)}${esc(p.name)} ${money(p.cid === ME ? worth() : p.worth)}</span>`).join(' ')}<br>${solo ? '' : rdy.length ? `Ready: ${esc(list(rdy.map(p => p.name)))}.` : 'Nobody is ready yet.'} If two pilots take the same customer, only the first to land keeps the fare.${N.isRace(G, G.day + 1) && G.day < G.days ? ' Tomorrow is an air race.' : ''}`;
  }
  const late = () => Date.now() - (seen[g().v] || Date.now()) > PATIENCE;
  function waitScreen(top) {
    const G = g(); K.backdrop(G.today.field, G.today.wx);
    K.show(`<h2>${G.phase === 'hangar' ? 'You are ready' : 'Waiting for the others'}</h2>${top || ''}<div id="nstat"></div><p class="row"><button id="nback" ${G.phase === 'hangar' ? '' : 'hidden'}>Change my mind</button><button id="non" hidden>Go on without them</button><button id="nleave">Leave for now</button></p>`, 'mid');
    K.on('nback', () => push(d => N.unready(d.game, ME))); K.on('non', () => push(d => N.goOn(d.game, make))); K.on('nleave', leave); status();
  }
  function status() {
    const b = $('nstat'), G = g(); if (!b || !G) return; const wait = N.waitingOn(G);
    b.innerHTML = G.players.filter(p => !p.gone).map(p => { const r = p.bot && G.phase === 'fly' && !p.ready.sit ? botNow(p, (Date.now() - (seen[G.v] || Date.now())) / 1000 - 4) : tracks.get(p.cid), w = !wait.includes(p.cid) && !(r && r.bot && r.up && !r.still); let s = G.phase === 'fly' ? (w ? 'Down' : r && r.day === G.day && r.up ? `In the air, ${(r.left / 1609).toFixed(1)} miles to go${r.w === 'alone' ? '. Their passenger jumped' : G.kind === 'race' ? `, ${(r.sp || []).length} checkpoints` : ''}` : 'In the air') : w ? 'Ready' : G.phase === 'hangar' ? 'Still choosing' : 'Reading the results'; return `<div class="line"><span>${swatch(p)}${esc(p.name)}</span><b>${s}</b></div>`; }).join('');
    const o = $('non'); if (o) o.hidden = !(late() && wait.length && !wait.includes(ME));
  }
  function clocks() { if (shown === 'wait' || shown === 'results') { const o = $('non'); if (o) { const w = N.waitingOn(g()); o.hidden = !(late() && w.length && !w.includes(ME)); } } }
  function fly() {
    const G = g(), T = G.today, me = mine(); out = null; lastSample = -1; tracks.clear(); routes.clear(); shown = 'fly';
    if (G.kind === 'race') { K.begin({ from: T.field, to: T.to, wx: sky(T.field, T.to), race: T.rings, job: { who: 'Race control', type: 'race', to: T.to, wx: T.wx, pay: 0, party: 0, limit: 999 } }); return; }
    const j = jobs()[me.ready.job]; K.begin({ from: T.field, to: j.to, wx: sky(T.field, j.to), job: j, level: busy3(G) && j.type !== 'drop' ? K.level(T.field, j.to, me.lane) : null });
  }
  function raceCard() {
    const G = g(), T = G.today; K.world(T.world || 0); K.backdrop(T.field, T.wx);
    const n = G.players.filter(p => !p.gone).length, loops = T.rings.filter(h => h.loop).length;
    K.show(`<div class="netbar" id="netbar"></div><h2>Air race: ${esc(STRIPS[T.field].n)} to ${esc(STRIPS[T.to].n)}</h2><p>${T.rings.length} checkpoints and ${loops} loop${loops > 1 ? 's' : ''}, everybody at once. ${T.world ? esc(WORLDS[T.world].n) + '. ' : ''}You all fly the same trick plane, so your own stays in the hangar and nothing you break costs you.</p>${N.PRIZE.slice(0, Math.max(1, n - 1)).map((v, i) => `<div class="line"><span>${['Fastest over the line', 'Second', 'Third', 'Fourth', 'Fifth'][i]}</span><b class="pos">${money(v)}</b></div>`).join('')}<p><b>Land it, or you get nothing.</b> Missed checkpoint: ${B.MISS} seconds added. Skipped loop: ${B.SKIP}.</p><p><b>To loop:</b> full power, then hold Nose up until you are all the way round.</p><p><b>Slipstream:</b> tuck in right behind another plane and you go faster. Touch it and you crash.</p><p class="row"><button class="go" id="b1">Ready to race</button><button id="b2">Sit out</button></p>`, 'mid');
    K.on('b1', () => NET.pick(0)); K.on('b2', () => NET.pick(-1)); const b = $('netbar'); b.innerHTML = `<b>${G.mode === 'race' ? 'Race' : 'Day'} ${G.day} of ${G.days}. ${esc(K.WX[T.wx].t)}.</b> ${N.standings(G).map(p => `<span class="nw">${swatch(p)}${esc(p.name)} ${money(p.worth)}</span>`).join(' ')}`;
  }
  const HOW = { sat: 'Stayed on the ground.', late: 'Did not come back in time.', abducted: 'Abducted. The plane is still up there.', crash: 'Crashed.', field: 'Landed in a field.', landed: 'Landed.' };
  function rows(G) {
    const v = p => (p.res.sum || 0) + p.adj;
    return G.players.filter(p => !p.gone || p.res.kind !== 'sat').sort((a, b) => v(b) - v(a)).map(p => {
      const r = p.res, j = G.kind === 'taxi' && p.ready && p.ready.job >= 0 ? G.today.jobs[p.ready.job] : null;
      const what = G.kind === 'race' && r.want != null ? `${r.hit} of ${G.today.rings.length} checkpoints, ${r.loops} of ${r.want} loops. ${r.kind === 'crash' ? 'Crashed.' : r.home ? 'Landed.' : 'Never found a runway.'}` : (j ? `${esc(j.who)} to ${esc(STRIPS[j.to].n)}. ` : '') + (r.jumped ? 'The passenger jumped out. ' : '') + (HOW[r.kind] || '');
      return `<div class="fix"><div><b>${swatch(p)}${esc(p.name)}${G.dayWinner === p.cid ? ' won the ' + (G.kind === 'race' ? 'race' : 'day') : ''}</b><br>${what}${(G.lines[p.cid] || []).map(l => `<br>${esc(l[0])}${l[1] ? `: <b class="${l[1] < 0 ? 'neg' : 'pos'}">${money(l[1])}</b>` : ''}`).join('')}</div><h3 class="${v(p) < 0 ? 'neg' : 'pos'}">${money(v(p))}</h3></div>`;
    }).join('');
  }
  const table = G => N.standings(G).map((p, i) => `<div class="line"><span>${i + 1}. ${swatch(p)}${esc(p.name)}${p.cid === ME ? ' (you)' : ''}${p.gone ? ', left' : ''}</span><b>${money(p.worth)}</b></div>`).join('');
  function results() {
    const G = g(), last = G.day >= G.days; K.backdrop(G.today.field, G.today.wx);
    K.show(`<h2>${G.kind === 'race' ? 'Race results' : 'Day ' + G.day + ': how everybody did'}</h2>${rows(G)}<h3 class="sec">Companies</h3><p>Cash plus half the price of the plane.</p>${table(G)}<p class="row"><button class="go" id="b1">${last ? 'Final standings' : G.mode === 'race' ? 'Next race' : 'Next day'}</button><button id="non" hidden>Go on without them</button><button id="nleave">Leave for now</button></p><p id="nwait" role="status"></p>`, 'mid');
    K.on('b1', () => { $('b1').disabled = true; push(d => N.next(d.game, ME, make)); }); K.on('non', () => push(d => N.goOn(d.game, make))); K.on('nleave', leave);
  }
  function waitLine() { const b = $('nwait'), G = g(); if (!b || G.phase !== 'results') return; const w = N.waitingOn(G).filter(c => c !== ME); if (mine().next) { $('b1').disabled = true; b.textContent = w.length ? `Waiting for ${list(w.map(nameOf))}.` : ''; } }
  function over() {
    const G = g(), l = N.standings(G), i = l.findIndex(p => p.cid === ME); GS.forgetRoom(doc.code); K.backdrop(1);
    K.show(`<h1>${i === 0 ? 'You win' : esc(l[0].name) + ' wins'}</h1><p>${G.days} ${G.mode === 'race' ? 'races' : 'days'}. The company worth the most takes it.</p>${table(G)}<p class="row"><button class="go" id="b1">${doc.host === ME ? 'Play again in this room' : 'Back to the start'}</button><button id="b2">Leave the room</button></p>`, 'mid');
    K.on('b1', () => { if (doc.host !== ME) return leave(); room.edit(d => { if (d.host !== ME || !d.game || d.game.phase !== 'over') return false; const stay = d.game.players.filter(p => !p.gone); d.status = 'lobby'; d.game = null; d.seats = stay.map(p => ({ cid: p.cid, name: p.name, bot: !!p.bot, skill: p.skill })); }); }); K.on('b2', leave);
    if (st.told !== G.v) {
      st.told = G.v; NET.save(); const detail = { type: 'arcade:result', v: 1, game: 'stick-pilot', matchId: doc.code + '-' + doc.gid, mode: G.players.filter(p => !p.bot).length > 1 ? 'online' : 'bots', rounds: G.days, players: l.map((p, n) => ({ name: p.name, cid: p.bot ? '' : p.cid, bot: !!p.bot, local: p.cid === ME, place: n + 1, won: n === 0, score: p.worth })) };
      try { if (parent !== window) parent.postMessage(detail, '*'); } catch (e) { /* no shelf */ } window.dispatchEvent(new CustomEvent('arcade:result', { detail }));
    }
  }

  // ---------- keeping the screen in step with the room ----------
  function sync() {
    const G = g(), me = mine(); if (!G || !me || !st) return; seen[G.v] = seen[G.v] || Date.now();
    if (st.adj !== (me.adjAll || 0)) { K.S.cash += (me.adjAll || 0) - st.adj; st.adj = me.adjAll || 0; NET.save(); }
    if (st.day !== G.day && G.phase !== 'over') { st.day = G.day; K.S.world = G.today.world || 0; K.S.at = G.today.field; NET.save(); shown = ''; }
    if (G.phase === 'over') { if (shown !== 'over') { shown = 'over'; K.F = null; over(); } return; }
    if (doc.code !== 'BOTS') GS.rememberRoom(doc.code, { label: G.mode === 'race' ? 'Air races' : 'Air taxi, ' + G.players.length + ' pilots', detail: `${G.mode === 'race' ? 'race' : 'day'} ${G.day} of ${G.days}` });
    if (G.phase === 'hangar') { if (me.ready) { if (shown !== 'wait') { shown = 'wait'; waitScreen(); } else status(); } else if (shown !== 'pick') { shown = 'pick'; K.F = null; G.kind === 'race' ? raceCard() : K.hangar(); } else if (G.kind === 'taxi') bar(); return; }
    if (G.phase === 'fly') { if (reading) return; if (!me.res) { if (shown !== 'fly') fly(); } else if (shown !== 'fly' && shown !== 'wait') { shown = 'wait'; waitScreen(); } else if (shown === 'wait') status(); return; }
    // results: somebody still reading their own bill keeps it until they press on. Too slow to land? The day is over anyway
    if (reading) return; if (shown !== 'results') { if (shown === 'fly' && me.res.kind === 'late') toast('The others went on without you today.'); shown = 'results'; K.F = null; results(); } waitLine();
  }
  function onDoc(d) {
    if (!d || !room || d.code !== room.code) return; doc = d;
    if (d.status === 'closed') { toast('The room was closed.'); return leave(); }
    if (watching) return watch();
    if (d.status === 'lobby') { if (st) { st = null; K.F = null; K.net = null; } if (!d.seats.some(s => s.cid === ME)) return leave(); return lobby(); }
    if (d.status !== 'play' || !d.game) return; if (!N.who(d.game, ME) || N.who(d.game, ME).gone) { toast('That game started without you.'); return leave(); }
    if (!st) enterGame(); sync();
  }
  function enterGame() {
    $('online').hidden = true; const old = get(key(), null); shown = ''; reading = false; seen = {};
    if (old && old.gid === doc.gid && old.S) st = old; else { const S = K.fresh(3, { storm: 1, night: 1 }); Object.assign(S, { cash: 1500, level: 3, open: 1 }); st = { gid: doc.gid, S, day: 0, adj: 0 }; }
    K.S = st.S; K.net = NET; NET.save(); loop();
  }

  // ---------- rooms ----------
  const profile = () => get('arcade:profile', {}) || {}, myName = () => { const n = $('netName').value.trim().slice(0, 14) || 'Pilot'; if (n !== profile().name) set('arcade:profile', Object.assign(profile(), { name: n })); return n; };
  const btns = (id, l, on, pick) => { $(id).innerHTML = l.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(on) ? 'on' : ''}" aria-pressed="${String(v) === String(on)}">${t}</button>`).join(''); $(id).querySelectorAll('button').forEach(b => { b.onclick = () => pick(b.dataset.v); }); };
  const PLACES = WORLDS.map((w, i) => [i, w.n]).concat([['mix', 'A new one every day']]);
  function choose() { btns('netWorld', PLACES, opts.world, w => { opts.world = w === 'mix' ? w : +w; choose(); }); btns('netMode', [['taxi', 'Air taxi, with an air race every third day'], ['race', 'Air races only']], opts.mode, m => { opts = { mode: m, days: DAYS[m][1][0], world: opts.world }; choose(); }); btns('netDays', DAYS[opts.mode].map(([d, t]) => [d, opts.mode === 'race' ? t : `${t}, ${d} days`]), opts.days, d => { opts.days = +d; choose(); }); }
  function open() { $('panel').hidden = true; $('online').hidden = false; $('onlineStart').hidden = false; $('lobby').hidden = true; $('netName').value = profile().name || ''; $('netFirst').hidden = K.licensed() > 2; const o = old(); $('botOn').hidden = !o; if (o) $('botOn').textContent = `Carry on, ${o.game.mode === 'race' ? 'race' : 'day'} ${o.game.day} of ${o.game.days}`; choose(); }
  async function enter(r, look) { if (look) await r.refresh(); if (room && room !== r) room.stop(); room = r; doc = null; st = null; outRev = 0; out = null; tracks.clear(); if ($('online').hidden) open(); r.start(TICK); onDoc(r.doc); }
  // against bots only: the same game, but the room is kept on this device, so it needs no server and no friends
  const HERE = { label: 'This device', kind: 'here', async get(k) { return get('sp:bots:' + k, null); }, async put(k, o, rev) { const c = get('sp:bots:' + k, null); if ((c ? c.rev : 0) !== rev) return false; set('sp:bots:' + k, o); return true; } };
  const old = () => { const d = get('sp:bots:' + (window.GAME_CONFIG && window.GAME_CONFIG.prefix || 'sp') + '-room-BOTS', null), p = d && d.status === 'play' && d.game && d.game.phase !== 'over' && N.who(d.game, ME); return p ? d : null; };
  const addBot = d => { const used = d.seats.map(s => s.name), sk = K.pick(Object.keys(B.SKILLS)); if (d.seats.length > 5) return false; d.seats.push({ cid: 'bot-' + Math.random().toString(36).slice(2, 7), name: K.pick(B.NAMES.filter(n => !used.includes(n))), bot: true, skill: sk }); };
  $('botGame').onclick = async () => {
    const r = Net.Room(HERE, 'BOTS', onDoc);
    if (await r.edit(d => { Object.keys(d).forEach(k => { if (k !== 'rev') delete d[k]; }); Object.assign(d, { code: 'BOTS', host: ME, status: 'lobby', game: null, open: false, opts, seats: [{ cid: ME, name: myName(), bot: false }] }); for (let i = 0; i < 3; i++) addBot(d); })) return enter(r);
    r.stop(); toast('This browser is not letting the game save.');
  };
  $('botOn').onclick = () => enter(Net.Room(HERE, 'BOTS', onDoc), true);
  $('createRoom').onclick = async () => {
    for (let i = 0; i < 5; i++) {
      const code = adapter.petWorld ? 'HOME' : Net.newCode(), r = Net.Room(adapter, code, onDoc);
      const ok = await r.edit(d => { if (d.rev > 0 && !(adapter.petWorld && d.status !== 'play')) return false; Object.assign(d, { code, host: ME, status: 'lobby', game: null, opts, seats: [{ cid: ME, name: myName(), bot: false }] }); });
      if (ok) return enter(r); r.stop();
    }
    toast('Couldn\'t reach the server. Check your connection and try again.');
  };
  async function join(code, look) {
    code = String(code || '').trim().toUpperCase(); if ($('online').hidden) open(); if (!/^[A-Z0-9]{4,5}$/.test(code) || code === 'BOTS') return toast('Type the 5-letter room code.');
    const r = Net.Room(adapter, code, onDoc), d = await r.refresh(); if (!d) { r.stop(); return toast(r.offline ? 'Couldn\'t reach the server.' : 'There\'s no room with code ' + code + '.'); }
    if (d.status === 'closed') { r.stop(); GS.forgetRoom(code); return toast('That room is closed.'); }
    if (d.front) { r.stop(); $('online').hidden = true; $('panel').hidden = false; return window.StickFrontNet && StickFrontNet.join(code, look); } // a biplane battle
    if (look) { watching = true; follow = null; st = null; shown = ''; tracks.clear(); return enter(r); }
    if (d.status === 'play') { const p = d.game && N.who(d.game, ME); if (p && !p.gone) return enter(r); r.stop(); return toast('That game has already started. Press Watch to look on.'); }
    if (!d.seats.some(s => s.cid === ME)) { const ok = await r.edit(x => { if (x.status !== 'lobby' || x.seats.length >= 6) return false; if (!x.seats.some(s => s.cid === ME)) x.seats.push({ cid: ME, name: myName(), bot: false }); }); if (!ok) { r.stop(); return toast('That room is full or already playing.'); } }
    enter(r);
  }
  $('joinRoom').onclick = () => join($('joinCode').value); $('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinRoom').click(); }); $('netBack').onclick = () => leave(); $('watchRoom').onclick = () => join($('joinCode').value, true);
  function lobby() {
    if ($('online').hidden) open(); $('onlineStart').hidden = true; const b = $('lobby'), host = doc.host === ME, o = doc.opts || opts; b.hidden = false;
    const alone = doc.code === 'BOTS';
    b.innerHTML = `<h2>${alone ? 'You against the bots' : 'Room ' + esc(doc.code)}</h2><p>${esc((PLACES.find(p => String(p[0]) === String(o.world || 0)) || PLACES[0])[1])}. ${o.mode === 'race' ? `${o.days} air races.` : `${o.days} days of air taxi, with an air race every third day.`}${alone ? '' : ' Send the others this code, or the link.'}</p>${doc.seats.map((s, i) => `<div class="line"><span><i class="swatch" style="background:${N.COLORS[i]}"></i>${esc(s.name)}${s.cid === ME ? ' (you)' : ''}</span><b>${s.bot ? (host ? `<button data-skill="${s.cid}" title="Change how good this bot is">${B.SKILLS[s.skill].t}</button> <button data-out="${s.cid}">Remove</button>` : `Bot, ${B.SKILLS[s.skill].t.toLowerCase()}`) : s.cid === doc.host ? 'Host' : ''}</b></div>`).join('')}<p class="row">${host && doc.seats.length < 6 ? '<button id="lbot">Add a bot</button>' : ''}${alone ? '' : '<button id="lcopy">Copy link</button>'}${host ? `<button class="go" id="lgo" ${doc.seats.length < 2 ? 'disabled' : ''}>${doc.seats.length < 2 ? 'Waiting for a second pilot' : `Start with ${doc.seats.length} pilots`}</button>` : ''}</p>${host ? '' : '<p>The host starts the game.</p>'}`;
    b.querySelectorAll('[data-out]').forEach(e => { e.onclick = () => room.edit(d => { d.seats = d.seats.filter(s => s.cid !== e.dataset.out); }); });
    b.querySelectorAll('[data-skill]').forEach(e => { e.onclick = () => room.edit(d => { const s = d.seats.find(q => q.cid === e.dataset.skill), k = Object.keys(B.SKILLS); if (s) s.skill = k[(k.indexOf(s.skill) + 1) % k.length]; }); });
    if ($('lbot')) $('lbot').onclick = () => room.edit(d => (d.status === 'lobby' ? addBot(d) : false));
    if ($('lcopy')) $('lcopy').onclick = async () => { const u = location.origin + location.pathname + '?room=' + doc.code + '&join=1'; try { await navigator.clipboard.writeText(u); toast('Link copied.'); } catch (e) { toast(u); } };
    if ($('lgo')) $('lgo').onclick = () => room.edit(d => { if (d.status !== 'lobby' || d.host !== ME || d.seats.length < 2) return false; d.status = 'play'; d.open = false; d.gid = Math.random().toString(36).slice(2, 8); d.game = N.newGame({ seats: d.seats, mode: d.opts.mode, days: d.opts.days, world: d.opts.world || 0 }, make); });
  }
  // ---------- watching: you are nobody's rival, you fly nothing, and the camera goes along with one of them ----------
  function lookT() { let T = null; for (const r of tracks.values()) if (r.s && r.day === g().day && r.up) T = Math.max(T || 0, r.s[r.s.length - 1][0] + (Date.now() - (r.got || Date.now())) / 1000); return T != null ? T : (Date.now() - (seen[g().v] || Date.now())) / 1000 - 4; }
  function watch() {
    const G = g(); $('online').hidden = true; if (!G || doc.status === 'lobby') { if (shown !== 'w-lobby') { shown = 'w-lobby'; K.ax = null; K.backdrop(1); K.show(`<h2>Watching room ${esc(doc.code)}</h2><p>They have not started yet. The game shows here when they do.</p><p id="wwho"></p><p class="row"><button id="wstop">Stop watching</button></p>`, 'mid'); K.on('wstop', leave); } $('wwho').textContent = 'In the room: ' + list(doc.seats.map(s => s.name)) + '.'; return; }
    seen[G.v] = seen[G.v] || Date.now(); if (!beat || !watch.on) { watch.on = 1; loop(); } const k = G.phase + G.day; if (shown === 'w' + k) { if (G.phase !== 'fly') status(); return; } shown = 'w' + k; NET.t0 = 0; K.ax = null; K.F = null; K.world(G.today.world || 0); K.backdrop(G.today.field, G.today.wx, G.today.world || 0); const o = $('wbar'); if (o) o.remove();
    if (G.phase === 'fly') { tracks.clear(); routes.clear(); K.net = NET; $('panel').hidden = true; $('panel').innerHTML = ''; const b = document.createElement('div'); b.id = 'wbar'; b.style.cssText = 'position:absolute;left:8px;right:8px;bottom:10px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap'; b.innerHTML = '<span id="wtext" style="background:var(--ink);color:#fff;border-radius:10px;padding:8px 12px"></span><button id="wnext">Next plane</button><button id="wstop">Stop watching</button>'; $('view').appendChild(b); $('wnext').onclick = () => { const l = rivals().filter(r => r.up), i = l.findIndex(r => r.p.cid === follow); follow = l.length ? l[(i + 1) % l.length].p.cid : null; }; $('wstop').onclick = leave; K.cam.s = 0; const f = Object.assign({}, K.demo, { demo: 0, look: 1, onG: false, wx: K.demo.wx, t: 0, ev: [], hoops: G.kind === 'race' ? T0(G) : [], pops: [], chutes: [], n: 1 }); K.ax = { sound: () => null, frame(dt) { lookAt(f, dt); } }; return; }
    K.net = null; K.show(`<h2>${G.phase === 'over' ? esc(N.standings(G)[0].name) + ' wins' : G.phase === 'results' ? `${G.kind === 'race' ? 'Race' : 'Day'} ${G.day}: how everybody did` : `${G.kind === 'race' ? 'Race' : 'Day'} ${G.day} of ${G.days}: getting ready`}</h2><p>You are watching room ${esc(doc.code)}.</p>${G.phase === 'results' ? rows(G) : ''}<div id="nstat"></div><h3 class="sec">Companies</h3>${table(G)}<p class="row"><button id="wstop">Stop watching</button></p>`, 'mid'); K.on('wstop', leave); if (G.phase !== 'over') status(); }
  const T0 = G => (G.today.rings || []).map(h => Object.assign({}, h, { ok: 0 }));
  function lookAt(f, dt) {
    const l = rivals(), up = l.filter(r => r.up && (r.bot || r.s)); let r = up.find(q => q.p.cid === follow); if (!r) { r = up.find(q => !q.bot) || up[0]; follow = r ? r.p.cid : null; } f.t = lookT(); if (r) { if (r.px == null) place(r, f.t, 0); const u = r.px - (f.lx == null ? r.px : f.lx); if (Math.abs(u) > 600) K.cam.s = 0; f.x = f.lx = r.px; f.y = r.py; f.dir = r.dir || 1; f.kind = r.k || 0; f.onG = false; }
    const t = $('wtext'), s = r ? `Watching ${r.p.name}` : 'Nobody is in the air'; if (t && t.textContent !== s) t.textContent = s; K.draw(f, dt); }
  async function leave() {
    const o = $('wbar'); if (o) o.remove(); if (watching) { watching = false; watch.on = 0; K.ax = null; const r = room; room = null; doc = null; shown = ''; clearInterval(beat); beat = null; tracks.clear(); if (r) r.stop(); K.net = null; return K.home(); }
    const r = room, d = doc; room = null; doc = null; const was = st; st = null; clearInterval(beat); if (was) { K.F = null; } K.net = null; K.home(); shown = '';
    if (r) { r.stop(); if (d && d.status === 'lobby') await r.edit(x => { if (x.status !== 'lobby' || !x.seats.some(s => s.cid === ME)) return false; x.seats = x.seats.filter(s => s.cid !== ME); if (x.host === ME) { const h = x.seats.find(s => !s.bot); if (h) x.host = h.cid; else x.status = 'closed'; } }); }
  }
  GS.whoMoves = d => (d.code !== 'BOTS' && d.game && d.game.players ? N.waitingOn(d.game) : []);
  window.StickOnline = { rivals, open, join, leave, make, get doc() { return doc; }, get tracks() { return tracks; }, get shown() { return shown; }, me: ME };
})();
