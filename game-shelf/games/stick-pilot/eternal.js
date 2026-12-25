/* Eternal flight: one plane, no runways, one number. You start in the air and the flight goes on until you touch the ground.
 * Fuel only comes from tankers. The engine and the wings wear out, and only the people you pick up with the hook can mend them, so a long
 * flight has to come down low again and again. Weather, night, geese, rings, planes coming at you, faults and a saucer come in between, and
 * they come closer together the farther you get. Everybody flies the same plane over the same country (land(x) below). The one shared
 * record is kept by far.js. ui.js flies the plane and calls in here (ET) for everything that is special about this mode. */
(function () {
  'use strict';
  const K = window.StickKit, Far = window.StickFar, Guide = window.StickGuide; if (!K || !Far) return;
  const { cl, mix, sm, gauss, FT, ICE, rand: R, pick, STRIPS, WX, INK, say, line, shape, stick, dot, X, Y, high, ground, burst } = K, $ = i => document.getElementById(i), MI = 1609;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), miles = m => `${m.toFixed(1)} mile${m.toFixed(1) === '1.0' ? '' : 's'}`;
  const HOOK = 9, CATCH = 5; // the hook hangs 9 metres under the wheels, and grabs a loop up to 5 metres above or below its tip

  // ---------- the country: hills, now and then a ridge, now and then a lake. It gets rougher the farther you go ----------
  const world = { n: 'Nowhere', more: 1, ditch: 'put it in the water', dead: 'That was the water, Stick Seven.', wet: 'Stick Seven, that is water. Can you swim?', swim: '', strips: [{ n: 'The last runway', x: 0, len: 700, e: 40, m: 70, w: 480 }],
    land(x) {
      const far = sm(x / 32000), ridge = Math.max(0, Math.sin(x / 1500 + 4)) ** 6, lake = Math.max(0, Math.sin(x / 2600 + 2.4)) ** 5;
      return Math.max(0, 46 + (18 + 8 * far) * Math.sin(x / 410 + 1) + 12 * Math.sin(x / 173 + 2) + (5 + 3 * far) * Math.sin(x / 71) + (22 + 108 * far) * ridge - 110 * lake);
    } };

  // ---------- who waits at the poles, and what they can do for you ----------
  const RIDERS = {
    mech: { sign: 'ENGINE', who: ['Wrench Wendy', 'Oily Pete', 'Sprocket'], give: '+35 engine', c: '#ff8a1f', hi: 'I can hear that engine from here. Move over!' },
    carp: { sign: 'WINGS', who: ['Hammer Hal', 'Nails', 'Glue Gertie'], give: '+35 wings', c: '#2f6fd0', hi: 'Who has been flying this? Give me the hammer.' },
    gran: { sign: 'LUCK', who: ['Granny Twigg', 'Aunt Clover'], give: 'Lucky: the next hit does nothing', c: '#2ea05a', hi: 'Hold my four-leaf clover, dear. Eyes on the road.' },
    bros: { sign: 'BROS', who: ['Three bros'], give: '+18 engine, +18 wings', c: '#8e4ec6', n: 3, hi: 'BRO! BRO! WE ARE ON A HOOK, BRO!' } };
  const WXN = { breezy: 'Clear and breezy', windy: 'Strong gusts', fog: 'Fog', ice: 'Icing clouds', storm: 'Thunderstorm' }, TINT = { breezy: '#bfe9f7', windy: '#a9cfd6', fog: '#c9d0d3', ice: '#e6f1f8', storm: '#7e8f9b' };
  const WARN = { breezy: 'It clears up ahead. Enjoy it.', windy: 'Strong gusts ahead. Give the ground some room.', fog: 'Fog ahead. You will not see the hills. Watch the map.', ice: 'Icing clouds ahead. Stay under 670 feet or the wings freeze.', storm: 'Thunderstorm ahead. The dark cells push you down. Go in high, with power on.' };

  const E = () => K.F.en, pop = (s, x, y) => K.F.pops.push({ x: x == null ? K.F.x : x, y: y == null ? K.F.y + 12 : y, t: 0, s });
  /* a stretch of weather. Night comes round every eleven miles, on top of whatever the weather is */
  function stretch(k, x, last) {
    const mi = x / MI, len = R(2.1, 3.3) * MI, night = mi % 11 > 5.5; if (k === 'ice' && high(x + len / 2, -len / 2, len / 2) > 105) k = 'windy';
    const b = WX[k], w = { ...b, k: night ? 'night' : k, sort: k, night: night ? 1 : 0, wind: b.wind * (Math.random() < .5 ? -1 : 1) * R(.6, 1), turb: b.turb * (1 + Math.min(.35, mi * .012)), cells: [] };
    if (k === 'storm') for (let i = 0; i < (mi > 14 ? 3 : 2); i++) w.cells.push({ x: x + len * (.22 + i * .27), r: R(260, 340), v: 0 });
    return { x, to: x + len, w, last };
  }
  const nextWx = s => { const all = s.x < 2 * MI ? ['windy', 'fog'] : ['breezy', 'windy', 'fog', 'ice', 'storm', 'storm']; return stretch(pick(all.filter(k => k !== s.w.sort)), s.to); };

  function setup(f) {
    Object.assign(f, { x: 900, y: ground(900) + 120, vf: 43, vy: 0, th: .04, thr: .55, rpm: .55, onG: false, flown: true, fuel: 100, wE: 90, wG: 90, wF: 90, end: 'none', gx: null });
    const now = stretch('breezy', 900); now.w.wind = Math.abs(now.w.wind) * .5; now.to = 900 + 2 * MI; f.wx = now.w;
    f.en = { x0: 900, mi: 0, now, next: nextWx(now), veil: 0, riders: [], home: 0, hooked: 0, sips: 0, ringsN: 0, dodged: 0, tankAt: 3, hookAt: .75, at: 1.5, pick: null, reel: null, foes: [], luck: 0, set: null, lastK: '', saucerAt: 9, fault: 0, best: Far.mine(), rec: Far.seen(), told: {}, cut: 0 };
    say('Mission command', `Stick Seven, there are no runways out there. Keep it in the air, and we will count the miles.`);
  }

  // ---------- hits ----------
  const lucky = what => { const e = E(); if (!e.luck) return false; e.luck = 0; pop('Lucky!'); burst(.3, .5, 3500); say('You', `Missed us! Granny's clover took ${what}.`, 1); return true; };
  function wings(n, why) { const f = K.F; f.wF -= n; f.shake = 2; burst(.35, .8, 900); pop(`-${n} wings`); say('You', why, 1); for (let i = 0; i < 10; i++) f.parts.push({ x: f.x, y: f.y + 2, vx: f.vf * .5 + R(-9, 9), vy: R(0, 10), l: R(1, 2.4), c: pick(['#e2382c', '#fff']), r: R(.3, .7), g: 9.8, w: R(-9, 9), a: R(6), sq: 1 }); }

  // ---------- things that come at you ----------
  const gap = mi => Math.max(.36, .85 - mi * .022) * R(.8, 1.2);
  function trouble(kind) {
    const f = K.F, e = E(), mi = e.mi, d = f.dir;
    if (kind === 'birds') { f.birds = { x: f.x + d * 950, y: f.y + R(-6, 10), v: -d * 9, s: R(9) }; const more = e.told.geese; e.told.geese = 1; return say('Mission command', more ? 'More geese, Stick Seven. Go over them or under them.' : 'Geese ahead, at your height. They will not move. You should.', 1); }
    if (kind === 'plane') { e.foes.push({ x: f.x + d * 1650, y: f.y + R(-4, 6), v: -42, d: -1, c: '#2f6fd0', k: 0 }); return say('Mission command', 'Plane coming straight at you, same height. Climb or dive, now!', 1); }
    if (kind === 'pack') { // two or three in a column with one gap in it: above, below, or between
      const n = mi > 16 ? 3 : 2, y0 = Math.max(f.y, high(f.x + 1200, -900, 900) + 65); for (let i = 0; i < n; i++) e.foes.push({ x: f.x + 1650 + i * 130, y: y0 + (i - (n - 1) / 2) * 34 + R(-3, 3), v: -44, d: -1, c: ['#2f6fd0', '#2ea05a', '#ff8a1f'][i], k: pick([0, 1, 2]) }); return say('Mission command', `${n === 2 ? 'Two' : 'Three'} planes coming at you, one above the other. Find the gap!`, 1); }
    if (kind === 'gusts') { f.squall = 12; return say('Mission command', 'Squall line passing over you. Hang on to it.', 1); }
    if (kind === 'engine') return K.quit('');
    if (kind === 'fault') { const p = pick(['cyl', 'plugs', 'prop', 'mount']); f.bug = { p }; K.breakIt(); f.hurt.pow = Math.max(f.hurt.pow, .78); e.fault = 1; e.hookAt = Math.min(e.hookAt, mi + .7); return; }
    if (kind === 'saucer') { e.saucerAt = mi + 9; return K.saucer(); }
    if (kind === 'rings') {
      const n = 4, step = 330, o = []; let y = cl(f.y, high(f.x + 700, -200, 200) + 60, f.wx.ice ? ICE - 40 : 300);
      for (let i = 0; i < n; i++) { const x = f.x + 700 + i * step; if (i) y += pick([-1, 1]) * R(12, 24); y = Math.max(y, high(x, -170, 170) + 45); if (f.wx.ice) y = Math.min(y, ICE - 25); o.push({ x, y, d: 1, r: 17, ok: 0, en: 1 }); }
      f.hoops = o; e.set = { n, hit: 0 }; say('Mission command', 'Rings ahead. Each one shakes a dent out of the wings. All four, and you get lucky.'); } }
  function schedule(agl) {
    const f = K.F, e = E(), mi = e.mi, T = f.tanker, busyPick = e.pick && !e.pick.done, clear = !f.birds && !e.foes.length && !f.hoops.length && !f.ufo;
    if (f.dir < 0) return;
    // the tanker comes first: nothing else feeds you
    if (!T && !busyPick && !f.ufo && !e.foes.length && mi >= e.tankAt && f.fuel < 92 && !f.wx.cells.some(c => Math.abs(c.x - f.x - 500) < c.r + 600)) { K.tanker(190); e.got0 = f.fuel; return say('Tanker', e.sips ? pick(['Tanker ahead, hose is out. Same as last time.', 'Thirsty again? Hose is out.']) : 'Stick Seven, tanker ahead, hose is out. Get level with the basket, then creep up until your nose is in it.'); }
    if (T && !T.bye) { if (mi > 12 && mi >= e.at) { e.at = mi + gap(mi) * 1.6; trouble('gusts'); } return; }
    // somebody waving on a pole. Never while a tanker is due: one thing at a time down there
    if (!busyPick && !T && mi >= e.hookAt && clear && e.tankAt - mi > .75) return place();
    if (busyPick && e.pick.x - f.x < 1500 && !(mi > 14)) return;
    if (mi < e.at || !clear || T || e.tankAt - mi < .25) return;
    const all = [['birds', 3], ['plane', 3], ['rings', busyPick ? 0 : 3], ['gusts', 1.5], ['engine', mi > 3 ? 1 : 0], ['fault', mi > 5 && !e.fault ? 1.2 : 0], ['pack', mi > 8 ? 3 : 0], ['saucer', mi > e.saucerAt ? 2 : 0]].filter(a => a[0] !== e.lastK && a[1] && !(busyPick && !/birds|gusts/.test(a[0])));
    let r = R(all.reduce((n, a) => n + a[1], 0)), k = all[0][0]; for (const a of all) if ((r -= a[1]) < 0) { k = a[0]; break; }
    e.lastK = k; e.at = mi + gap(mi); trouble(k);
  }

  // ---------- the hook ----------
  function place() { // on the flattest bit of ground a little way off. The loop is higher than any hill near it
    const f = K.F, e = E(); let x = 0, low = 1e9; for (let q = f.x + 1150; q < f.x + 1800; q += 50) { const h = high(q, -320, 260) - ground(q) * .5 + Math.max(0, high(q, 260, 1300) - ground(q) - 45); if (h < low) low = h, x = q; }
    const need = f.wE - f.wF, kind = e.fault || f.wE < 45 && need < 0 ? 'mech' : f.wF < 45 ? 'carp' : !e.hooked ? 'mech' : pick(['mech', 'carp', need < 0 ? 'mech' : 'carp', 'bros', e.luck ? 'mech' : 'gran']), q = RIDERS[kind];
    e.pick = { x, g: ground(x), y: Math.max(ground(x) + 19, high(x, -260, 260) + 5), kind, who: pick(q.who), s: R(9), n: q.n || 1 };
    say(e.pick.who, kind === 'bros' ? 'Bro! Down here, bro! Drop the hook!' : e.fault ? 'I heard the bang. I can mend that! Drop the hook!' : pick(['Hey! Down here! Drop the hook!', 'Taxi! TAXI! With the hook!']), 1);
    if (!e.told.hook) { e.told.hook = 1; say('You', `Fly low past the pole, so the hook catches the loop. ${e.pick.who} mends engines.`); } }
  function hook(dt) {
    const f = K.F, e = E(), p = e.pick; e.cut = mix(e.cut, p && !p.done && Math.abs(p.x - f.x) < 900 || e.reel ? 1 : 0, 1 - Math.exp(-dt * 2.5));
    if (e.reel) { const r = e.reel; r.t += dt / 2.2; if (r.t >= 1) { e.reel = null; board(r); } }
    if (!p) return; if (p.done) { if (p.x < f.x - 900) e.pick = null; return; }
    const was = p.was; p.was = f.x - p.x; if (was === undefined || was < 0 === p.was < 0) return;
    const up = f.y - HOOK - p.y; // the tip, above or below the loop
    if (Math.abs(up) <= CATCH) { p.done = 1; p.got = 1; e.hooked++; e.hookAt = e.mi + R(1.5, 2.2); e.reel = { t: 0, kind: p.kind, who: p.who, n: p.n }; f.vf -= 2.5; f.shake = 1.6; burst(.3, .8, 1600); pop('Hooked!', p.x, p.y + 14); return say(p.who, pick(['WAAAAAAAH!', 'IS THIS SAFE? THIS IS NOT SAFE!', 'I SAID TAXI!']), 1); }
    if (f.dir < 0) { p.was = undefined; return; }
    p.done = 1; e.hookAt = e.mi + (e.fault ? .7 : 1.1); const off = Math.round(Math.abs(up) * FT / 5) * 5;
    if (up < 0 && f.y < p.y + 1) { p.down = 1; return lucky('the pole') || wings(18, 'That was the pole! Too low!'); }
    say(p.who, up > 0 ? `${off} feet too high! Come back! ... They are not coming back.` : `${off} feet too low! You nearly had my hat!`, 1); }
  function board(r) {
    const f = K.F, e = E(), q = RIDERS[r.kind], up = (k, n) => { f[k] = Math.min(100, f[k] + n); };
    if (r.kind === 'mech') { up('wE', 35); if (e.fault) { f.hurt = { pow: 1, rough: 0, leak: 0, sag: 0, woozy: 0 }; f.bug = null; e.fault = 0; } } if (r.kind === 'carp') up('wF', 35); if (r.kind === 'bros') { up('wE', 18); up('wF', 18); } if (r.kind === 'gran') e.luck = 1;
    pop(q.give); say(r.who, q.hi, 1); f.mass += .03 * r.n; e.riders.push({ who: r.who, n: r.n, off: e.mi + R(2.5, 4) }); }
  // they ride a few miles and then jump, because there is nowhere to land. The plane is lighter without them
  function leave(agl) { const f = K.F, e = E(), i = e.riders.findIndex(r => e.mi > r.off); if (i < 0 || agl < 45 || f.tanker || e.reel) return; const r = e.riders.splice(i, 1)[0]; f.mass -= .03 * r.n; e.home += r.n; for (let j = 0; j < r.n; j++) f.chutes.push({ x: f.x - f.dir * (3 + j * 9), y: f.y - 2 - j * 5, vx: f.vf * f.dc * .5, t: -j * .3 }); say(r.who, r.n > 1 ? 'This is our stop, bro! BROOOO!' : pick(['This is me! Lovely flight!', 'My stop! No, do not slow down!', 'I can see my house! Bye!'])); }

  // ---------- every step ----------
  function step(dt, agl) {
    const f = K.F, e = E(), z = K.zoom(); e.mi = Math.max(e.mi, (f.x - e.x0) / MI);
    // weather: the next stretch starts behind a bank of cloud
    const d = Math.abs(f.x - e.next.x); e.veil = cl(1.25 - d / 75, 0, 1); if (!e.warned && e.next.x - f.x < 1100) { e.warned = 1; say('Mission command', (e.next.w.night && !f.wx.night ? 'It gets dark ahead. ' : f.wx.night && !e.next.w.night ? 'The sun is coming up. ' : '') + WARN[e.next.w.sort]); }
    if (f.x > e.next.x) { e.now = e.next; f.wx = e.now.w; e.next = nextWx(e.now); e.warned = 0; f.said.ice = 0; }
    // wear: slow and certain. This is why you need the hook
    if (f.eng === 'ok') f.wE = Math.max(5, f.wE - .05 * dt); f.wF -= .022 * dt; if (f.wF > 60) f.said.weak = 0;
    if (f.wF < 28 && !f.said.weak) { f.said.weak = 1; say('You', 'The wings are coming apart! We need a carpenter on the hook!', 1); }
    if (f.wF <= 5 && !f.rip) { f.rip = true; f.wF = 5; burst(.8, 1, 500); say('You', 'That was a wing.', 1); }
    if (f.birds && (f.birds.x - f.x) * f.dir < -120) { if (!f.birds.hit) e.dodged++; f.birds = null; }
    for (const t of e.foes) {
      t.x += t.v * dt; const dx = Math.abs(t.x - f.x), dy = Math.abs(t.y - f.y); if (t.clip || dx > Math.max(8, 6.2 * z)) continue;
      if (dy < Math.max(3.6, 2.2 * z)) return K.crash('met another plane head on', 40, 1);
      if (dy < Math.max(6.5, 3.6 * z)) { t.clip = 1; if (!lucky('the other plane')) { f.vy += Math.sign(f.y - t.y) * 3; wings(25, 'They took a piece of us with them!'); } } else if (dy < 14 && !t.near) { t.near = 1; pop('Close!'); burst(.25, .5, 500); } }
    e.foes = e.foes.filter(t => { const on = t.x > f.x - 300; if (!on && !t.clip) e.dodged++; return on; });
    for (const o of f.hoops) if (!o.ok && f.x > o.x) { o.ok = Math.abs(f.y + 1.5 - o.y) < o.r ? 1 : -1; if (o.ok > 0) { e.set.hit++; e.ringsN++; f.wF = Math.min(100, f.wF + 4); burst(.1, .4, 4000); pop('+4 wings', o.x, o.y + o.r + 5); } if (o === f.hoops[f.hoops.length - 1] && e.set.hit === e.set.n) { e.luck = 1; pop('All four! Lucky', o.x, o.y + o.r + 14); } }
    if (f.hoops.length && f.x > f.hoops[f.hoops.length - 1].x + 400) f.hoops = [];
    // the tanker has just gone: when is the next one?
    const T = f.tanker; if (T && T.bye && !T.count) { T.count = 1; const full = f.fuel > 60; if (T.got > 1) e.sips++; e.tankAt = e.mi + (full ? Math.min(5, 3.9 + e.mi * .05) : 1.7); if (!full) say('Mission command', 'You are not full. There is another tanker in a mile or two. Do not miss that one.'); }
    hook(dt); leave(agl); if (f.eng === 'dead' && f.fuel <= 0 && !e.told.dry) { e.told.dry = 1; } if (agl > 12) schedule(agl);
    // your best, and everybody's
    const r = e.rec; if (e.best && e.mi > e.best && !e.told.best) { e.told.best = 1; if (!(r && r.mi <= e.best + .05)) { pop('Your best yet!'); say('Mission command', 'That is farther than you have ever been, Stick Seven.'); } }
    if (r && e.mi > r.mi && !e.told.rec) { e.told.rec = 1; pop('NEW RECORD!'); burst(1, .7, 3000); say('Mission command', `Nobody has EVER been this far out! ${r.id === Far.me() ? 'You just beat yourself' : `You just passed ${r.n}`}, Stick Seven!`, 1); } }
  // wheels on the ground, softly: that still ends it
  const down = () => { const f = K.F; say('Mission command', 'You landed. Beautifully. That was the one thing you were not supposed to do.', 1); K.done({ kind: 'landed' }); f.overT = 0; };

  // ---------- what the line at the bottom says ----------
  const aim = f => { const e = f.en; return e.pick && !e.pick.done && e.pick.x - f.x < 1000 || f.hoops.some(o => !o.ok && o.x - f.x < 700); };
  function clue(f) { if (f.onG || f.eng === 'dead' || f.tanker && !f.tanker.bye) return null; const p = f.en.pick, dx = p && !p.done ? p.x - f.x : -1;
    if (dx > 0 && dx < 800) { for (let t = .5; t < 3; t += .5) if (ground(f.x + f.vf * t) + 4 > f.y + f.vy * t) return { k: 'hill', t: 'Too low! Full power', now: -1, u: 1 }; return null; } // you are meant to be low here
    return Guide.hill(f, STRIPS[0], ground); }
  function text(f, ft) {
    const e = f.en, p = e.pick, dx = p && !p.done ? p.x - f.x : -1; if (f.onG) return ''; if (e.reel) return `Pulling ${e.reel.who} in`;
    if (f.eng === 'dead' && f.fuel > 0) return f.armed ? 'Engine out: power UP to restart' : 'Engine out: power to ZERO, then up again';
    if (dx > 0) { const up = f.y - HOOK - p.y; return `${p.who}: ${ft(dx)} feet. ${Math.abs(up) < CATCH * .75 ? 'Hook is level, hold it' : `Hook ${ft(up)} feet too ${up > 0 ? 'high' : 'LOW'}`}`; }
    const i = f.hoops.findIndex(o => !o.ok); if (i >= 0 && f.hoops[i].x > f.x) { const v = f.hoops[i].y - f.y - 1.5; return `Ring ${i + 1} of ${f.hoops.length}: ${ft(v) < 20 ? 'level with you' : `${ft(v)} feet ${v > 0 ? 'above' : 'below'} you`}`; }
    if (f.fuel <= 0) return 'No fuel. Glide as far as you can'; if (f.dir < 0) return 'Wrong way. Turn round';
    return `Tanker in ${Math.max(.1, e.tankAt - e.mi).toFixed(1)} mi`; }

  // ---------- drawing ----------
  const flag = (f, mi, t, c, n) => { const wx = f.en.x0 + mi * MI, a = X(wx); if (!mi || a < -160 || a > K.W() + 160) return; const g = Y(ground(wx)), b = g - Math.max(120, 46 * K.cam.s), x = K.cx(); line([[a, g], [a, b]], 2, n ? '#fff' : INK); dot(a, b - 18, 20, c, 2.5); x.font = '20px "Gochi Hand",cursive'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#fff'; x.strokeText(t, a, b - 46); x.fillStyle = INK; x.fillText(t, a, b - 46); };
  function sign(p, a, y, s) { const x = K.cx(), q = RIDERS[p.kind]; x.font = `${Math.round(Math.max(17, s * .8))}px "Gochi Hand",cursive`; const w = x.measureText(q.sign).width + 14, h = Math.max(22, s); x.fillStyle = q.c; x.strokeStyle = INK; x.lineWidth = 2.5; x.beginPath(); x.roundRect(a - w / 2, y - h / 2, w, h, 6); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(q.sign, a, y + h * .27); }
  function draw(f, k, t) {
    const e = f.en, n = f.wx.night, s0 = K.cam.s, p = e.pick, x = K.cx();
    flag(f, e.best, 'Your best', '#ffd23f', n); if (e.rec) flag(f, e.rec.mi, `Record: ${e.rec.n}`, '#e2382c', n);
    if (p) { const a = X(p.x), g = Y(p.g), b = Y(p.y), s = Math.max(20, s0 * 4.6), o = Math.max(7, CATCH * s0 * .8);
      if (a > -90 && a < K.W() + 90) { const top = b + o + s * 1.02; if (p.down) line([[a, g], [a + s * 2, g - s * .5]], Math.max(4, s0)); else { line([[a, g], [a, top]], Math.max(4, s0), '#8a5a2b'); line([[a - s * .8, top], [a + s * .8, top]], Math.max(4, s0), '#8a5a2b'); sign(p, a, Math.max(top + 16, mix(top, g, .55)), s);
        if (!p.got) for (let i = 0; i < p.n; i++) stick(a + (i - (p.n - 1) / 2) * s * .55, top - 2, s, { wave: 2, t: t + i }); }
        if (!p.done) { x.setLineDash([4, 6]); line([[a - 60 * s0, b], [a - 14, b]], 2, n ? '#fff' : INK); x.setLineDash([]); x.strokeStyle = '#ffd23f'; x.lineWidth = Math.max(4, s0 * 1.1); x.beginPath(); x.ellipse(a, b, o * .5, o, 0, 0, 7); x.stroke(); x.strokeStyle = INK; x.lineWidth = 1.5; x.beginPath(); x.ellipse(a, b, o * .5 + 3, o + 3, 0, 0, 7); x.stroke(); } } }
    for (const o of e.foes) K.plane(X(o.x), Y(o.y), k, { dc: o.d, th: 0, rpm: 1, t, col: o.c, kind: o.k });
    if (!f.over) { // the giant hook: short and tucked under the plane, or all the way out
      const L = HOOK * mix(.45, 1, e.cut), a = X(f.x), b = Y(f.y), sway = -f.dc * (1.5 + Math.sin(t * 2.3) * .5) * s0, hx = a + sway, hy = b + L * s0, q = Math.max(15, 3.6 * s0) * mix(.75, 1, e.cut), r = e.reel, up = r ? sm(r.t) : 0, yy = mix(hy, b, up);
      line([[a, b - .8 * k], [mix(a, hx, .5), mix(b, yy, .55)], [hx, yy - q]], Math.max(2, s0 * .5)); x.strokeStyle = INK; x.lineWidth = Math.max(5, s0 * 1.3); x.lineCap = 'round'; for (const c of [INK, '#c5cfd8']) { x.strokeStyle = c; x.lineWidth = Math.max(5, s0 * 1.3) - (c === INK ? 0 : 3); x.beginPath(); x.moveTo(hx, yy - q); x.lineTo(hx, yy - q * .3); x.arc(hx + f.dc * q * .55, yy - q * .3, q * .55, f.dc > 0 ? Math.PI : 0, f.dc > 0 ? 0 : Math.PI, f.dc > 0); x.stroke(); } x.lineCap = 'butt';
      if (r) for (let i = 0; i < r.n; i++) stick(hx - i * 6, yy + (Math.max(17, s0 * 4.2) * (i * .9 + .9)) * (1 - up * .6), Math.max(17, s0 * 4.2) * (1 - up * .4), { wave: 1, t: t + i, a: Math.sin(t * 5) * .4 }); } }
  // over the fog and the dark: lights you can fly to, the bank of cloud, the row of numbers
  function top(f, k, t) {
    const e = f.en, W = K.W(), x = K.cx(), dim = f.wx.night || f.wx.fog, H = $('view').clientHeight;
    if (dim && !f.over) { const p = e.pick, glow = (a, b, c) => { if (a < 0 || a > W) return; x.globalAlpha = .35; dot(a, b, 13, c); x.globalAlpha = 1; dot(a, b, 4.5, c); }; if (p && !p.done) glow(X(p.x), Y(p.y), '#ffd23f'); if (f.tanker) { const b = K.basket(f.tanker); glow(X(b.x), Y(b.y), '#ffd23f'); glow(X(f.tanker.x), Y(f.tanker.y) - 8, '#fff'); } for (const o of e.foes) glow(X(o.x) - 12, Y(o.y) - 6, Math.floor(t * 4) % 2 ? '#ff6a58' : '#fff'); for (const o of f.hoops) if (!o.ok) glow(X(o.x), Y(o.y + o.r), '#ffd23f'); }
    if (e.veil > 0) { const c = e.next.w.night || f.wx.night ? '58,70,102' : '235,241,244'; x.fillStyle = `rgba(${c},${e.veil * .96})`; x.fillRect(-9, -9, W + 18, H + 18); }
  }
  function map(f) {
    const e = f.en, x = K.cx(), W = K.W(), w = W - 20, h = 50, x0 = 10, y0 = 8, a = f.x - 900, b = f.x + (W > 640 ? 7600 : 4600), mx = v => x0 + 8 + (cl(v, a, b) - a) / (b - a) * (w - 16), my = v => y0 + h - 5 - cl(v, 0, 480) * .082, on = v => v > a && v < b;
    x.save(); x.fillStyle = 'rgba(255,255,255,.94)'; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.roundRect(x0, y0, w, h, 10); x.fill(); x.stroke(); x.clip();
    for (const s of [e.now, e.next]) { const p = s === e.now ? x0 : mx(s.x), q = s === e.now ? mx(e.next.x) : x0 + w; x.fillStyle = s.w.night ? '#5b6b98' : TINT[s.w.sort]; x.fillRect(p, y0, q - p, h); for (const c of s.w.cells) if (on(c.x)) { x.fillStyle = 'rgba(40,54,68,.65)'; x.fillRect(mx(c.x - c.r), y0, mx(c.x + c.r) - mx(c.x - c.r), h); } if (s.w.ice) line([[p, my(ICE)], [q, my(ICE)]], 1.5, '#5d7688'); }
    x.beginPath(); x.moveTo(x0, y0 + h); for (let i = 0; i <= w; i += 3) x.lineTo(x0 + i, my(K.land(a + (i - 8) / (w - 16) * (b - a)))); x.lineTo(x0 + w, y0 + h); x.fillStyle = '#6fae60'; x.fill(); x.fillStyle = '#2f8fc4'; x.fillRect(x0, my(0) - 1, w, 9);
    if (on(e.next.x)) { const p = mx(e.next.x); line([[p, y0], [p, y0 + h]], 2, '#fff'); x.font = '15px "Patrick Hand",cursive'; x.textAlign = 'left'; const t = (e.next.w.night ? 'Night. ' : '') + WXN[e.next.w.sort]; if (p + 6 + x.measureText(t).width < x0 + w) { x.lineWidth = 3; x.strokeStyle = '#fff'; x.strokeText(t, p + 6, y0 + 15); x.fillStyle = INK; x.fillText(t, p + 6, y0 + 15); } }
    for (const [m, c] of [[e.best, '#ffd23f'], [e.rec && e.rec.mi, '#e2382c']]) if (m && on(e.x0 + m * MI)) { const p = mx(e.x0 + m * MI); line([[p, y0 + 6], [p, y0 + h]], 2); shape([[p, y0 + 6], [p + 11, y0 + 11], [p, y0 + 16]], c, 1.5); }
    for (const o of f.hoops) if (!o.ok) dot(mx(o.x), my(o.y), 2.6, '#e0a800', 1); if (f.tanker) dot(mx(f.tanker.x), my(f.tanker.y), 5, '#7b8894', 1.5); if (e.pick && !e.pick.done) dot(mx(e.pick.x), my(e.pick.y), 5, RIDERS[e.pick.kind].c, 1.5); for (const o of e.foes) dot(mx(o.x), my(o.y), 4, o.c, 1); if (f.birds && !f.birds.hit) dot(mx(f.birds.x), my(f.birds.y), 3, INK); if (f.ufo) dot(mx(f.ufo.x), my(f.ufo.y), 5, '#4cc24a', 1);
    const px = mx(f.x), py = my(f.y), d = f.dir; shape([[px + 8 * d, py], [px - 6 * d, py - 5], [px - 6 * d, py + 5]], '#ffd23f', 2); x.restore();
    // miles, the state of the plane, and the number to beat
    const y = y0 + h + 5, small = W < 640, r = e.rec, goal = e.told.rec ? 'NEW RECORD' : r ? `Record ${r.mi.toFixed(1)}${small ? '' : `, ${r.n}`}` : 'First flight counts'; x.fillStyle = 'rgba(255,255,255,.94)'; x.strokeStyle = INK; x.lineWidth = 2.5; x.beginPath(); x.roundRect(x0, y, w, 29, 9); x.fill(); x.stroke(); x.textAlign = 'left'; x.fillStyle = INK; x.font = '25px "Gochi Hand",cursive'; const big = `${e.mi.toFixed(1)} mi`; x.fillText(big, x0 + 9, y + 23); let q = x0 + 18 + Math.max(60, x.measureText(big).width); x.font = `${small ? 14 : 17}px "Patrick Hand",cursive`;
    const bar = (t, v, bw) => { x.fillStyle = INK; x.fillText(t, q, y + 19.5); q += x.measureText(t).width + 5; x.fillStyle = '#d5dde3'; x.fillRect(q, y + 9, bw, 11); x.fillStyle = v < 30 ? '#e2382c' : v < 60 ? '#ff8a1f' : '#2ea05a'; x.fillRect(q, y + 9, bw * cl(v, 0, 100) / 100, 11); x.lineWidth = 1.5; x.strokeRect(q, y + 9, bw, 11); q += bw + (small ? 8 : 16); }; bar('Engine', f.wE, small ? 34 : 70); bar('Wings', f.wF, small ? 34 : 70);
    if (e.luck) { for (const [i, j] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) dot(q + 6 + i, y + 14 + j, 4, '#2ea05a', 1); q += 18; if (!small) { x.fillStyle = INK; x.fillText('Lucky', q, y + 19.5); q += 46; } }
    if (!small && e.riders.length) { x.fillStyle = INK; x.fillText(`Aboard: ${e.riders.reduce((n, r) => n + r.n, 0)}`, q, y + 19.5); q += 80; }
    x.textAlign = 'right'; x.fillStyle = e.told.rec ? '#b3261e' : INK; if (x.measureText(goal).width < x0 + w - 9 - q) x.fillText(goal, x0 + w - 9, y + 19.5); }

  // ---------- the screens ----------
  const recLine = (r, state) => state === 'wait' ? 'Looking up the record...' : !r ? (state === 'off' ? 'The record board does not answer. Your best is safe on this device.' : 'Nobody has flown this yet. The first flight is the record.') : `<b>${esc(r.n)}</b>, ${miles(r.mi)}${r.id === Far.me() ? ' (you)' : ''}${state === 'off' ? '. The board does not answer, so this may be old' : ''}`;
  const board1 = after => { const put = (r, s) => { const d = $('farRec'); if (d) d.innerHTML = recLine(r, s); }; put(null, 'wait'); return Far.sync().then(a => { put(a.rec, a.ok ? '' : 'off'); if (after) after(a); }, () => put(Far.seen(), 'off')); };
  const go = () => { const n = $('farName'); if (n) Far.setName(n.value); K.begin({ en: 1, from: 0, to: 0, dir: 1, wx: { ...WX.breezy, k: 'breezy', cells: [] } }); };
  function open() {
    K.backdrop(1); const m = Far.mine(), li = (a, b) => `<li><b>${a}</b> ${b}</li>`, key = K.touch ? '' : '<p><b>Nose:</b> A up, D down (flying left they trade places). <b>Power:</b> W up, S down. P pauses.</p>';
    K.show(`<h2>Eternal flight</h2><p>No runways. Land or crash and you start over. How far can you get?</p><p><b>Farthest ever:</b> <span id="farRec"></span></p>${m ? `<p><b>Your farthest:</b> ${miles(m)}</p>` : ''}
<ul class="rules">${li('Fuel comes from tankers.', 'One turns up every few miles. Put your nose in the basket behind it. Your tank lasts about seven miles.')}${li('Repairs come on the hook.', 'The engine and wings wear out. Fly low past a pole and the hook grabs whoever is waving. The sign says what they do for you.')}${li('Everything else is trouble.', 'Storms, fog, ice, night, geese, planes coming at you. The map at the top shows what is ahead.')}</ul>
${K.licensed() < 3 ? '<p><b>Never flown?</b> Take the license test first. It teaches you in five minutes.</p>' : ''}${key}<p><label>Name on the record <input id="farName" maxlength="14" placeholder="Pilot"></label></p><p class="row"><button class="go" id="b1">Take me up</button><button id="b2">Back</button></p>`, 'mid');
    $('farName').value = Far.name(); K.on('b1', go); K.on('b2', () => { Far.setName($('farName').value); K.title(); }); board1(); }
  function finish(f, o) {
    const e = f.en, mi = Math.round(e.mi * 100) / 100, was = e.best, old = e.rec, isBest = Far.keep(mi), why = o.kind === 'left' ? 'You called it a day.' : o.kind === 'landed' ? 'You landed. The plane is fine. The flight is over.' : `Your pilot ${esc(o.cause)}.`;
    const tip = o.kind !== 'crash' ? '' : f.fuel <= 0 ? 'The tank was empty. When a tanker shows up, get level with the basket first, then add power a little at a time.' : f.rip ? 'The wings gave out. Look for poles with a WINGS sign, and fly through rings.' : f.eng === 'dead' ? 'The engine was out. Power to zero, then up again, and it may restart.' : /plane head on/.test(o.cause) ? 'Climbing is slow. If they are close, dive.' : '';
    const L = [['Picked up on the hook', e.hooked], ['Times refuelled in the air', e.sips], ['Rings', e.ringsN], ['Geese and planes dodged', e.dodged]];
    K.backdrop(1); K.show(`<h2>${isBest ? 'Your farthest yet' : 'Down again'}</h2><p class="big">${miles(mi)}</p><p>${why}${tip ? ` ${tip}` : ''}</p><p id="farBeat"></p><p><b>Farthest ever:</b> <span id="farRec"></span></p>${!isBest && was ? `<p><b>Your farthest:</b> ${miles(was)}</p>` : ''}${L.map(([t, v]) => `<div class="line"><span>${t}</span><b>${v}</b></div>`).join('')}<p class="row"><button class="go" id="b1">Fly again</button><button id="b2">Back to the start</button></p>`, 'mid');
    K.on('b1', go); K.on('b2', K.title);
    board1(a => { const d = $('farBeat'); if (!d) return; const r = a.rec; if (a.ok && r && isBest && r.id === Far.me() && r.mi === mi) d.innerHTML = `<b>That is the record${a.here ? ' on this device' : ', for everybody'}.</b>${old && old.id !== Far.me() ? ` You took it from ${esc(old.n)}.` : ''}`; else if (r && r.mi - mi >= .05) d.textContent = `${miles(r.mi - mi)} short of the record.`; }); }

  K.et = { world, setup, step, down, lucky, aim, clue, line: text, draw, top, map, open, finish };
  window.StickEternal = { world, RIDERS, HOOK, CATCH, stretch, trouble, place, open, go };
})();
