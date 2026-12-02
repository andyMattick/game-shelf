/* Outlaw Trail — the bots: the Marshal (spreads his men across the targets, reacts to spotted scouts), the minds of
 * guards, townsfolk, lawmen and posse riders inside the real-time scenes, and a gang autoplayer used by the sims
 * (and by the "let the bot play" test hooks). Deterministic: all chance goes through the run's rng.
 * window.OTBots in the browser, module.exports in Node. */
(function (root) {
  'use strict';
  const C = root.OTContent || require('./content.js');
  const E = () => root.OT || require('./engine.js');
  const S = () => root.OTScene || require('./scene.js');
  const D = () => root.OTDeck || require('./deck.js');
  const TPS = 20;
  const T = Math.floor;
  const NOCARDS = typeof process !== 'undefined' && process.env && process.env.OT_NOCARDS === '1'; // sims: the economy without card play

  // ================= the Marshal =================
  function marshalSpread(st, targets) {
    const m = st.marshal, men = E().menList(st), R = () => E().rand(st);
    const w = targets.map(t => (1 + t.loot / 2000 + (m.habits[t.type] || 0) * 0.6) * C.SIZES[t.size || 'medium'].law);
    for (const k of men) {
      const tot = w.reduce((a, b) => a + b, 0); let r = R() * tot, i = 0;
      while (r > w[i] && i < w.length - 1) { r -= w[i]; i++; }
      targets[i].men.push(k);
      w[i] *= 0.8; // spread out a little
    }
    const cut = Math.floor(st.goodwill / 2); // townsfolk who won't inform
    for (const t of targets) {
      for (let c = 0; c < cut && t.men.length; c++) t.men.pop();
      splitMen(t);
    }
  }
  function splitMen(t) { const n = Math.ceil(t.men.length / 2); t.posted = t.men.slice(0, n); t.waves = t.men.slice(n); }
  function marshalReact(st, t) {
    const f = st.marshal.force, k = (f.pink && E().rand(st) < 0.5) ? 'pink' : 'deputy';
    t.men.push(k); splitMen(t); return k;
  }

  // ================= minds inside the scenes =================
  function face4(st) { return [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(E().rand(st) * 4)]; }
  function edgeTile(sc, u) {
    let best = null, bd = 1e9;
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) {
      if (!(x === 0 || y === 0 || x === sc.w - 1 || y === sc.h - 1)) continue;
      if (!S().walk(sc, x, y)) continue;
      const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }
  function npcThink(st, sc, u) {
    const Sc = S(), R = () => E().rand(st);
    if (u.st === 'flee') {
      if (sc.mode === 'chase') { if (!u.path) Sc.goTo(sc, u, 0, Math.max(1, Math.min(sc.h - 2, T(u.y)))); if (u.x < 1) { u.st = 'gone'; u.active = false; } return; }
      const atEdge = u.x < 1 || u.y < 1 || u.x > sc.w - 1 || u.y > sc.h - 1;
      if (atEdge) { u.st = 'gone'; u.active = false; return; }
      if (!u.path) { const e = edgeTile(sc, u); if (e) Sc.goTo(sc, u, e[0], e[1]); if (!u.path && e) { u.st = 'hide'; } }
      return;
    }
    if (u.st === 'hide' || u.st === 'talk') return;
    if (u.side === 'civ') {
      if (u.st !== 'calm') return;
      if (u.k === 'teller') { if (R() < 0.12) u.face = R() < 0.6 ? Math.PI / 2 : face4(st); return; }
      if (!u.path && R() < 0.15) {
        const hx = u.home[0], hy = u.home[1];
        for (let k = 0; k < 6; k++) { const x = hx + T(R() * 5) - 2, y = hy + T(R() * 5) - 2; const c = Sc.tile(sc, x, y); if ((c === '.' || c === '_') && Sc.walk(sc, x, y)) { Sc.goTo(sc, u, x, y); break; } }
      } else if (!u.path && R() < 0.2) u.face = face4(st);
      return;
    }
    // ---- law ----
    if (u.st === 'calm') {
      if (u.mHold) { u.path = null; if (R() < 0.15) u.face = face4(st); if (u.watch >= 1.0 && u.watchU) { const w = Sc.byId(sc, u.watchU); if (w) { u.st = 'look'; u.look = { x: T(w.x), y: T(w.y), until: sc.t + 6 * TPS }; Sc.say(sc, u, 'Hey! You there!'); } } return; }
      if (u.watch >= 1.0 && u.watchU) { const w = Sc.byId(sc, u.watchU); if (w) { u.st = 'look'; u.look = { x: T(w.x), y: T(w.y), until: sc.t + 6 * TPS }; u.path = null; Sc.say(sc, u, 'Hey! You there!'); return; } }
      if (u.route) {
        if (u.path) return;
        if (u.wait > 0) { u.wait -= 0.5; if (R() < 0.5) u.face += (R() < 0.5 ? -1 : 1) * 0.7; return; }
        const p = u.route[u.ri];
        if (T(u.x) === p[0] && T(u.y) === p[1]) { u.wait = 1.5 + R() * 1.5; u.ri = (u.ri + 1) % u.route.length; return; }
        Sc.goTo(sc, u, p[0], p[1]); return;
      }
      if (u.home && (T(u.x) !== u.home[0] || T(u.y) !== u.home[1]) && !u.path) { Sc.goTo(sc, u, u.home[0], u.home[1]); return; }
      if (!u.path && R() < 0.12) u.face = face4(st);
      return;
    }
    if (u.st === 'look') {
      const L = u.look;
      if (sc.t > L.until) { u.st = 'calm'; u.watch = 0; u.path = null; if (u.home && !u.route) Sc.goTo(sc, u, u.home[0], u.home[1]); return; }
      if (Math.hypot(u.x - L.x - 0.5, u.y - L.y - 0.5) > 1.6) { if (!u.path) { const b = Sc.besideTile(sc, u, L.x, L.y, 1); if (b) Sc.goTo(sc, u, b[0], b[1]); else u.look.until = 0; } }
      else { u.path = null; u.face += 1.3; }
      return;
    }
    if (u.fixed) { u.path = null; return; }
    if (u.st === 'alert') return sc.mode === 'chase' ? riderThink(st, sc, u) : fightThink(st, sc, u);
  }
  function nearestGang(sc, u, allowDown) {
    let best = null, bd = 1e9;
    for (const g of sc.units) if (g.side === 'gang' && !g.out && !g.dead && (allowDown || !g.down)) { const d = Math.hypot(g.x - u.x, g.y - u.y); if (d < bd) { bd = d; best = g; } }
    return best;
  }
  // a lawman on foot: find a spot with a line of fire and cover, then fight from it
  function fightThink(st, sc, u) {
    const Sc = S(), tgt = nearestGang(sc, u, false) || nearestGang(sc, u, true); if (!tgt) { u.path = null; return; }
    // 1-v-1: the Marshal's orders: hold where you are, or make for the horses / the money and fight from there
    if (u.mHold || u.pinUntil > sc.t) { u.path = null; return; } // held by the Marshal, or pinned down by covering fire
    if (u.mGoal && !u.mGoalDone) {
      const goal = u.mGoal === 'horses' ? nearestTile(sc, u, c => c === 'E') : nearestLoot(sc, u);
      if (goal && Math.hypot(goal[0] + 0.5 - u.x, goal[1] + 0.5 - u.y) > 2.2) { if (!u.path || (u.ai = (u.ai || 0) + 1) % 4 === 0) { const b = Sc.besideTile(sc, u, goal[0], goal[1], 2); if (b) Sc.goTo(sc, u, b[0], b[1]); else u.mGoalDone = true; } return; }
      if (goal) { u.mHold = true; u.path = null; return; }
      u.mGoalDone = true;
    }
    const here = { x: u.x, y: u.y };
    const dHere = Math.hypot(tgt.x - u.x, tgt.y - u.y);
    const goodHere = dHere <= u.range && Sc.seeLine(sc, u, tgt) && Sc.coverOf(sc, here, tgt) >= 25;
    u.ai = (u.ai || 0) + 1;
    if (goodHere && !u.path) return;
    if (u.path && u.ai % 4) return;
    let best = null, bs = -1e9;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = T(u.x) + dx, y = T(u.y) + dy; if (!Sc.walk(sc, x, y)) continue;
      if (sc.units.some(o => o !== u && o.active && T(o.x) === x && T(o.y) === y)) continue;
      const p = { x: x + 0.5, y: y + 0.5 };
      const d = Math.hypot(tgt.x - p.x, tgt.y - p.y);
      let s = (d <= u.range && Sc.seeLine(sc, p, tgt) ? 50 : 0) + Sc.coverOf(sc, p, tgt) - Math.abs(d - (u.mAdv ? 2 : 4.5)) * 3 - Math.hypot(dx, dy) * 2;
      if (s > bs) { bs = s; best = [x, y]; }
    }
    if (best) Sc.goTo(sc, u, best[0], best[1]);
  }
  function nearestTile(sc, u, f) { let best = null, bd = 1e9; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (f(S().tile(sc, x, y))) { const d = Math.hypot(x - u.x, y - u.y); if (d < bd) { bd = d; best = [x, y]; } } return best; }
  function nearestLoot(sc, u) { let best = null, bd = 1e9; for (const L of sc.loot) if (L.bags > 0) { const d = Math.hypot(L.x - u.x, L.y - u.y); if (d < bd) { bd = d; best = [L.x, L.y]; } } return best; }
  // a posse rider: close to shooting range behind the nearest outlaw and keep pace
  // (1-v-1, "split": every other rider goes for the outlaw on the far flank, top or bottom)
  function riderThink(st, sc, u) {
    const Sc = S();
    let tgt = nearestGang(sc, u, false) || nearestGang(sc, u, true); if (!tgt) { u.path = null; return; }
    if (sc.mPosse === 'split') { const g = sc.units.filter(x => x.side === 'gang' && !x.out && !x.dead && !x.down); if (g.length) { const odd = parseInt(u.id.slice(1), 10) % 2; tgt = g.slice().sort((a, b) => odd ? b.y - a.y : a.y - b.y)[0]; } }
    const d = Math.hypot(tgt.x - u.x, tgt.y - u.y);
    let gx = T(tgt.x - (d > 6 ? 1 : 3)), gy = T(tgt.y);
    gx = Math.max(0, Math.min(sc.w - 2, gx));
    if (!u.mounted) { fightThink(st, sc, u); return; }
    const b = Sc.walk(sc, gx, gy) ? [gx, gy] : Sc.besideTile(sc, u, gx, gy, 2);
    if (b) { const p = Sc.path(sc, T(u.x), T(u.y), b[0], b[1], 3000); u.path = p && p.length ? p : null; }
  }

  // heist: a wave of the Marshal's men rides in after the alarm
  function wave(st, sc) {
    const Sc = S(), R = () => E().rand(st);
    let kinds;
    if (sc.waveI < sc.waves.length) { kinds = sc.waves.slice(sc.waveI, sc.waveI + 2); sc.waveI += kinds.length; sc.nextWave = sc.t + 10 * TPS; }
    else if (sc.extra < 6) { kinds = ['deputy']; sc.extra++; sc.nextWave = sc.t + 14 * TPS; }
    else { sc.nextWave = 1e12; return; }
    const ents = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'e') ents.push([x, y]);
    const spawned = [], mw = sc.mWave; sc.mWave = null; // 1-v-1: the Marshal picked the door (and what they go for)
    for (const k of kinds) {
      const [x, y] = (mw && ents[mw.ent]) || ents[T(R() * ents.length)] || [0, 0];
      const u = Sc.npcUnit(sc, k, x, y, 0, { st: 'alert', aware: true, think: T(R() * 10) });
      if (mw && mw.aim !== 'fight') u.mGoal = mw.aim;
      spawned.push(u);
    }
    Sc.say(sc, null, `More law riding in: ${kinds.map(k => C.NPCS[k].name.toLowerCase()).join(' and ')}.`);
    Sc.fx(sc, { k: 'wave', ids: spawned.map(u => u.id) });
    // a Sniper covers the door: a free shot at the first man of every wave (Overwatch: at every man)
    for (const u of spawned) coverExits(st, sc, u);
  }
  function coverExits(st, sc, u) {
    const Sc = S(); if (!u) return;
    for (const g of sc.units) if (g.side === 'gang' && g.k === 'sniper' && !g.out && !g.dead && !g.down && !g.busy) {
      if (Math.hypot(g.x - u.x, g.y - u.y) <= g.range + (sc.mode === 'chase' ? 3 : 0) && Sc.seeLine(sc, g, u)) { Sc.say(sc, g, sc.mode === 'chase' ? 'I see him.' : 'I\'ve got the door covered.'); Sc.shoot(st, sc, g, u, true); return; }
    }
  }

  // chase: who's in the posse and when they ride in
  function posseFor(st, sc, opt) {
    const men = E().menList(st), heat = st.heat;
    let n, kinds = [], first, every;
    if (st.vs) { // 1-v-1: the men he kept back, half the waves that never rode in, and the local sheriff if that's nobody
      const left = st.job.waveLeft || [];
      kinds = opt.ambush ? men.slice() : (st.vs.reserve || []).concat(left.slice(0, Math.ceil(left.length / 2)));
      if (!kinds.length) kinds = ['deputy'];
      n = 0; first = opt.ambush ? 0.5 : opt.alarm ? 2 + 0.6 * (st.job.lead || 0) : 10; every = opt.ambush ? 4 : opt.alarm ? 5 : 6;
      if (st.vs.telegraph && !opt.ambush) { first = Math.max(0.5, first - 3); st.vs.telegraph = false; }
      if (!opt.ambush) { const t = st.job.target; if (t && t.trail) first += 3; }
      const M = st.vs.mods || {}; if (M.posseSooner) first = Math.max(0.5, first - M.posseSooner); if (M.posseExtra) kinds = kinds.concat(Array(M.posseExtra).fill('deputy'));
    }
    else if (opt.ambush) { n = 3 + T(heat / 20); first = 0.5; every = 4; }
    else if (opt.alarm) { const left = (st.job.waveLeft || []); kinds = left.slice(0, Math.ceil(left.length / 2)); n = 1 + T(heat / 30); first = 2 + 0.6 * (st.job.lead || 0); every = 5; } // half the waves that never rode in join the posse
    else { n = 1 + T(heat / 30); first = 10; every = 6; }
    if (!opt.ambush && !st.vs) { n = Math.max(1, Math.round(n * C.SIZES[sc.size || 'medium'].posse)); const t = st.job.target; if (t && t.trail) first += 3; }
    if (sc.units.some(u => u.side === 'gang' && S().up(u, 'sc_trail'))) first += 4;
    if (st.quirk === 'poet' && !opt.ambush) first += 2; // the posse stops to read Black Bart's poem
    if (!opt.ambush && st.job && st.job.cut) first += st.job.cut; // Cut the Telegraph (a card)
    if ((st.charms || []).includes('tinstar')) first += 2;
    for (let i = 0; i < n; i++) kinds.push(men[i % men.length] || 'deputy');
    kinds = kinds.slice(0, opt.ambush ? 8 : st.vs ? 9 : 7);
    const q = [];
    kinds.forEach((k, i) => q.push({ k, at: T((first + (i < 2 ? 0 : (Math.floor(i / 2)) * every)) * TPS) }));
    if (st.marshal.hunter && st.marshal.hunter.alive) q.push({ k: 'named', at: T((first + every) * TPS), name: st.marshal.hunter.name });
    sc.queue = q; sc.posseN = q.length;
  }
  function posseTick(st, sc) {
    const Sc = S(), R = () => E().rand(st);
    for (const q of sc.queue) {
      if (q.done || sc.t < q.at) continue;
      q.done = true;
      const live = sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead);
      if (!live.length) continue;
      const rear = Math.min(...live.map(u => u.x));
      let x = Math.max(0, T(rear - (sc.ambush ? 8 : 12))), y = 1 + T(R() * (sc.h - 2));
      for (let k = 0; k < sc.h && !Sc.walk(sc, x, y); k++) y = (y + 1) % sc.h;
      if (!Sc.walk(sc, x, y)) { const b = Sc.besideTile(sc, { x, y }, x, y, 3); if (!b) continue; [x, y] = b; }
      const u = Sc.npcUnit(sc, q.k, x, y, 0, { st: 'alert', aware: true, mounted: true, think: T(R() * 10) });
      if (q.name) { u.name = q.name; }
      Sc.say(sc, u, q.k === 'named' ? `${q.name} rides with the posse.` : 'There they are! After them!');
      Sc.fx(sc, { k: 'wave', ids: [u.id] });
      coverExits(st, sc, u);
    }
  }

  // ================= the gang autoplayer (sims and test hooks) =================
  // style: 'clean' (sneak, talk, knock out, never shoot first), 'loud' (dynamite, kick doors, shoot guards), 'smart' (clean, fights when it must)
  function botAct(st, style) {
    const PS = st.persona && C.PERSONAS[st.persona];
    style = style || st.style || (PS && PS.style) || 'smart';
    if (st.event) return botEvent(st);
    if (st.spoils) return botSpoils(st, style);
    if (st.phase !== 'heist' && st.phase !== 'chase') {
      const o = E().alive(st).find(x => x.offer && x.offer.length);
      if (o) return { t: 'upgrade', who: o.id, id: bestUpgrade(o, style) };
    }
    switch (st.phase) {
      case 'travel': return botTravel(st);
      case 'plan': return botPlan(st, (PS && PS.plan) || style);
      case 'heist': botHeist(st, style); return { t: 'step', n: 10 };
      case 'chase': botChase(st, style); return { t: 'step', n: 10 };
      case 'hideout': { const c = botHideoutCards(st, style); if (c) return c; const r = E().alive(st).find(o => (o.unpaid || 0) >= E().patience(o) - 1 && o.unpaid > 0 && !(st.hideout.retained || []).includes(o.id)); if (r && st.cash >= 400) return { t: 'retain', who: r.id }; }
        return (st.heat > (PS ? PS.lowHeat : 45) && st.hideout.days < 3 && st.front < E().here(st).col - (style === 'loud' ? 1.3 : 1.6)) ? { t: 'laylow' } : { t: 'leave' };
      case 'town': return botTown(st, style);
    }
    return null;
  }
  // how much the bot likes each upgrade (higher first); loud play likes the loud ones
  const UP_PREF = { hd_soft: 9, hd_master: 8, hd_quick: 5, d_shaped: 9, d_powder: 8, d_big: 6, d_slide: 5, s_over: 8, s_take: 7, s_spot: 6, s_pin: 6,
    c_second: 9, c_field: 8, c_tonic: 6, c_steady: 6, sc_ghost: 7, sc_extra: 5, sc_trail: 7, br_slow: 7, br_plan2: 5, br_inside: 8, bk_grit: 8, bk_mule: 6, bk_quiet: 5,
    tk_fence: 8, tk_charm: 7, tk_crowd: 6, wr_fast: 7, wr_sure: 5, wr_lose: 8, safecrack: 7.5, marksman: 6, medic: 6, mule: 4, silver: 6.5, horseman: 5, thick: 6.5 };
  function bestUpgrade(o, style) {
    const sc = id => (UP_PREF[id] || 3) + (style === 'loud' && /^(d_big|s_over|marksman|thick|bk_grit|c_second)$/.test(id) ? 3 : 0);
    return o.offer.slice().sort((a, b) => sc(b) - sc(a))[0];
  }
  function botEvent(st) {
    if (st.event.result) return { t: 'choose', i: 0 };
    const ev = E().eventDef(st);
    if (ev.id === 'quit') { // keep good riders if it's cheap enough; a talker tries first
      const o = st.crew.find(x => x.id === st.event.who), a = E().alive(st);
      if (E().canChoose(st, ev.choices[2])) return { t: 'choose', i: 2 };
      const keep = E().keepCost(o), valuable = o.level >= 2 || a.length <= 3;
      if (valuable && E().canChoose(st, ev.choices[1]) && keep < 0.15 * st.cash + 300) return { t: 'choose', i: 1 };
      return { t: 'choose', i: 0 };
    }
    if (ev.id === 'unpaid') { // talk them round if we can; pay a good rider to stay if it's cheap; let the rest go
      const o = st.crew.find(x => x.id === st.event.who), a = E().alive(st);
      if (E().canChoose(st, ev.choices[2])) return { t: 'choose', i: 2 };
      if ((o.level >= 2 || a.length <= 3) && E().canChoose(st, ev.choices[1]) && E().stipend(o) < 0.12 * st.cash + 200) return { t: 'choose', i: 1 };
      return { t: 'choose', i: 0 };
    }
    let best = 0, bs = -1e9;
    ev.choices.forEach((ch, i) => {
      if (!E().canChoose(st, ch)) return;
      const p = E().choiceChance(st, ch), val = fx => (fx.cash || 0) / 100 - (fx.heat || 0) / 4 - (fx.hurt || 0) * 3 - (fx.front || 0) * 6 + (fx.heal || 0) * 2 + (fx.recruit && E().alive(st).length < 5 ? 6 : 0) + (fx.goodwill || 0) * 2 - (fx.lose || 0) * 8 + (fx.item ? 2 : 0) - (fx.notor || 0) / 3;
      const s = p * val(ch.win.fx || {}) + (1 - p) * (ch.lose ? val(ch.lose.fx || {}) : val(ch.win.fx || {}));
      if (s > bs) { bs = s; best = i; }
    });
    return { t: 'choose', i: best };
  }
  // the autoplayer's own random stream for its route choice: a hash of what the gang can see (the jump, where it is and
  // the roads on), never the run's generator, so the bot only reads the run and doesn't lean on the rolls to come
  function botRand(st, opts) {
    let h = 0x811c9dc5; const mix = n => { h ^= n & 0xffff; h = Math.imul(h, 0x01000193); h ^= n >>> 16; h = Math.imul(h, 0x01000193); };
    mix(st.jumps | 0); mix(st.at | 0); for (const n of opts) { mix(n.id | 0); const w = String(n.name || ''); for (let i = 0; i < w.length; i++) mix(w.charCodeAt(i)); }
    let s = h | 0;
    return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function botTravel(st) {
    const opts = E().nextNodes(st); if (!opts.length) return null;
    const R = botRand(st, opts);
    const weak = E().alive(st).reduce((a, o) => a + o.hp, 0) < 5;
    let best = opts[0], bs = -1e9;
    const ghost = st.persona && C.PERSONAS[st.persona] && C.PERSONAS[st.persona].ghost, band = E().bandOf(E().here(st));
    for (const n of opts) { const s = (n.type === 'border' ? 100 : 0) + (C.NODES[n.type].jobs && !weak ? 3 : 0) + (n.type === 'water' || n.type === 'ranch' ? 1 : 0) + (ghost && E().bandOf(n) !== band ? 1.5 : 0) + R(); if (s > bs) { bs = s; best = n; } }
    return { t: 'go', node: best.id };
  }
  // ---- planning ----
  const shareOf = (map, c) => { const tiles = C.MAPS[map].tiles.join(''); let tot = 0, mine = 0; for (const ch of tiles) if (C.LOOT[ch]) { tot += C.LOOT[ch].share; if (ch === c) mine += C.LOOT[ch].share; } return tot ? mine / tot : 0; };
  // how much of a target the bot expects to keep, given its catch and the crew going
  function catchFactor(st, t, ids) {
    if (!t.reqKnown) return 0.88;
    if (!t.req) return 1;
    const by = E().beats(st, t.req, ids);
    if (by) return (t.req === 'timelock' || t.req === 'ironcar') && by.role !== 'demo' ? 1 - 0.5 * shareOf(t.map, 'S') : 1;
    switch (t.req) {
      case 'timelock': case 'ironcar': return 1 - shareOf(t.map, 'S');
      case 'clerkkey': return 1 - shareOf(t.map, 'B');
      case 'rifleman': return 0.7;
      case 'longride': return 0.75;
    }
    return 1;
  }
  const KEEP = { store: [0.95, 0.02], cards: [0.9, 0.03], stage: [0.6, 0.15], payroll: [0.45, 0.3], bank: [0.55, 0.25], citybank: [0.35, 0.3], train: [0.45, 0.25], river: [0.45, 0.3] };
  const KEEP_LOUD = { store: [0.8, 0.15], cards: [0.8, 0.1], stage: [0.85, 0.1], payroll: [0.6, 0.2], bank: [0.4, 0.4], citybank: [0.25, 0.5], train: [0.2, 0.8], river: [0.2, 0.8] };
  const ready = o => o.hp >= Math.min(2, o.maxHp);
  // the crew for a target: whoever beats its catch first, then crackers, then the healthiest
  function crewFor(st, t) {
    const all = E().alive(st).filter(ready);
    if (all.length < t.crewMin) return null;
    const n = Math.min(t.crewMax, all.length);
    const need = [];
    if (t.reqKnown && t.req) { const b = E().beats(st, t.req, all.map(o => o.id)); if (b) need.push(b); }
    const val = o => o.hp / o.maxHp + o.level * 0.15 + (o.role === 'hands' || E().hasUp(o, 'safecrack') || E().gearN(o, 'picks') ? 0.6 : 0) + (o.role === 'talker' ? 0.3 : 0) + (o.role === 'demo' && E().gearN(o, 'dynamite') ? 0.3 : 0) + (o.role === 'doc' ? 0.25 : 0) + (o.role === 'scout' ? -0.1 : 0);
    const rest = all.filter(o => !need.includes(o)).sort((a, b) => val(b) - val(a));
    return need.concat(rest).slice(0, n).map(o => o.id);
  }
  function botPlan(st, style) {
    const P = st.plan, crew = E().alive(st);
    const feasible = P.targets.filter(t => crewFor(st, t));
    const prior = t => (C.JOBS[t.type].loot[0] + C.JOBS[t.type].loot[1]) / 2;
    if (P.looks > 0 && feasible.length) {
      const scout = crew.slice().sort((a, b) => E().spotChance(st, a) - E().spotChance(st, b))[0];
      const looked = P.looked || [];
      const pool = looked.length >= E().SCOUT_CAP ? P.targets.filter(t => looked.includes(t.i)) : feasible;
      // first looks at the two best-looking feasible targets, then deeper looks where something is still unknown
      let t = looked.length < E().SCOUT_CAP ? feasible.filter(t => !t.looks).sort((a, b) => prior(b) - prior(a))[0] : null;
      if (!t) t = pool.filter(t => !t.exact || !t.reqKnown).sort((a, b) => prior(b) - prior(a))[0];
      if (!t && P.looks > 0 && style !== 'loud') t = pool.filter(t => !t.trail && feasible.includes(t)).sort((a, b) => prior(b) - prior(a))[0];
      if (t) return { t: 'look', target: t.i, by: scout.id };
    }
    const hp = crew.reduce((a, o) => a + o.hp, 0);
    if (hp < 4 || !feasible.length) return { t: 'skip' };
    let best = null, bs = -1e9, bestCrew = null;
    for (const t of feasible) {
      const ids = crewFor(st, t);
      const e = t.est || { loot: [prior(t) * 0.8, prior(t) * 1.2], law: [1, 3] };
      const loot = (e.loot[0] + e.loot[1]) / 2 * catchFactor(st, t, ids), law = (e.law[0] + e.law[1]) / 2;
      // what the bot has learned it really gets out of each kind of job (share of the money, riders lost), from the sims
      const X = (style === 'loud' ? KEEP_LOUD : KEEP)[t.type] || [0.5, 0.2];
      const weak = ids.map(id => st.crew.find(o => o.id === id)).filter(o => o.hp < o.maxHp).length;
      const PS = st.persona && C.PERSONAS[st.persona];
      if (PS && t.est && law > PS.skipLaw) continue; // a careful gang won't walk into a job it saw was guarded
      const s = loot * X[0] * (PS && t.size === 'big' ? PS.bigBias : 1) / (1 + law * 0.25) - X[1] * ((style === 'loud' ? 800 : 450) + 150 * weak) - (st.heat > 70 ? 300 * (C.SIZES[t.size].heat - 0.5) : 0);
      if (s > bs) { bs = s; best = t; bestCrew = ids; }
    }
    if (!best) return { t: 'skip' };
    return { t: 'rob', target: best.i, crew: bestCrew };
  }
  function botTown(st, style) {
    const T_ = st.town, a = E().alive(st), c = st.cash;
    const tr = botTrade(st, style); if (tr) return tr;
    const need = st.goal - c;
    const spare = c - Math.max(0, Math.min(1500, need));
    const bought = k => T_.bought.filter(x => x === k).length;
    const free = o => o.gear.length < E().slots(o);
    // gear from the stash first
    for (let i = 0; i < st.stash.length; i++) { const o = a.find(free); if (o) return { t: 'equip', who: o.id, i }; }
    if (T_.recruits.length) {
      const r = T_.recruits.slice().map((o, i) => [o, i]).sort((x, y) => x[0].cost - y[0].cost)[0];
      if (a.length < 3 && c >= r[0].cost + 150) return { t: 'recruit', i: r[1] };
      if (a.length < 4 && spare >= r[0].cost + 400) return { t: 'recruit', i: r[1] };
      if (a.length < 5 && spare >= r[0].cost + 1400 && style !== 'clean') return { t: 'recruit', i: r[1] };
      if (a.length < 5 && spare >= r[0].cost + 500 && st.persona === 'greedy') return { t: 'recruit', i: r[1] };
    }
    return { t: 'leave' };
  }

  // --- in the heist ---
  function botHeist(st, style) {
    const Sc = S(), sc = st.scene;
    botCards(st, style);
    const gang = sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead && !u.down);
    const downed = sc.units.filter(u => u.side === 'gang' && u.down && !u.dead);
    const exits = []; for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'E') exits.push([x, y]);
    const ride = u => { if (u.ord && u.ord.kind === 'ride') return; let best = null, bd = 1e9; for (const [x, y] of exits) { const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = [x, y]; } } if (best) Sc.order(st, { who: u.id, t: 'act', kind: 'ride', x: best[0], y: best[1] }); };
    const lawUp = sc.units.filter(n => Sc.hostile(n));
    const waveNear = sc.alarm && sc.t > sc.nextWave - 4 * TPS;
    const totalLeft = sc.loot.reduce((a, l) => a + l.bags, 0);
    // who could see the loot being worked: any calm witness whose cone covers a loot spot
    const witnesses = [], claimed = new Set();
    if (!sc.alarm) {
      const spots = []; for (const L of sc.loot) if (L.bags > 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Sc.walk(sc, L.x + dx, L.y + dy)) spots.push({ x: L.x + dx + 0.5, y: L.y + dy + 0.5 });
      for (const n of sc.units) {
        if (n.side === 'gang' || !n.active) continue;
        const looking = n.st === 'calm' || n.st === 'look' || (n.st === 'talk' && n.distUntil - sc.t < 2 * TPS);
        if (!looking) continue;
        if (n.side === 'law' || spots.some(p => Sc.canSee(sc, n, p)) || gang.some(g => Sc.canSee(sc, n, g) && Sc.suspicious(sc, g))) witnesses.push(n);
      }
      witnesses.sort((a, b) => (a.side === 'law' ? 0 : 1) - (b.side === 'law' ? 0 : 1));
      for (const g of gang) if (g.ord && g.ord.tid && (g.ord.kind === 'talk' || g.ord.kind === 'knock')) claimed.add(g.ord.tid);
    }
    for (const u of gang) {
      if (u.busy || (u.ord && u.ord.kind === 'ride')) continue;
      // help a downed friend if close
      const d0 = downed.find(d => Math.hypot(d.x - u.x, d.y - u.y) < 7);
      if (d0 && !(u.ord && u.ord.kind === 'patch')) { Sc.order(st, { who: u.id, t: 'act', kind: 'patch', tid: d0.id, x: T(d0.x), y: T(d0.y) }); continue; }
      const lootLeft = sc.loot.some(l => l.bags > 0 && (l.open || gang.some(g => g.busy && g.busy.x === l.x && g.busy.y === l.y) || sc.bombs.some(bb => !bb.done)));
      const mustRide = u.bags >= u.carry || (sc.alarm && ((u.bags > 0 && (style !== 'loud' || !lootLeft)) || style === 'clean' || waveNear || (style === 'smart' && sc.t - sc.alarmT >= 8 * TPS) || (style === 'loud' && sc.t - sc.alarmT >= 14 * TPS))) || (sc.alarm && sc.t - sc.alarmT > 25 * TPS) || totalLeft === 0 || (sc.t > 150 * TPS);
      if (mustRide && !(u.ord && u.ord.t === 'act' && u.ord.kind === 'grab' && sc.alarm && style !== 'clean' && sc.t - sc.alarmT < 8 * TPS)) { ride(u); continue; }
      if (u.ord && u.ord.t === 'act' && u.ord.kind !== 'ride') continue;
      if (sc.alarm && u.k === 'brains' && !sc.planUsed) Sc.order(st, { who: u.id, t: 'plan' });
      // a strongbox with a key: the sweet-talker goes to the clerk
      if (!sc.alarm && (u.k === 'talker' || Sc.up(u, 'silver'))) {
        const box = sc.loot.find(L => L.lock === 'key' && !L.open), clerk = box && sc.units.find(n => n.k === 'teller' && n.active && (n.st === 'calm' || n.st === 'look' || n.st === 'talk'));
        if (clerk && !(u.ord && u.ord.tid === clerk.id)) { claimed.add(clerk.id); Sc.order(st, { who: u.id, t: 'act', kind: 'talk', tid: clerk.id, x: T(clerk.x), y: T(clerk.y) }); continue; }
      }
      // Takedown: a sniper drops a law witness from range instead of walking up to him
      if (!sc.alarm && style !== 'clean' && u.k === 'sniper' && (u.takes || 0) < (Sc.up(u, 's_take') ? 3 : 1)) {
        const g = witnesses.find(n => n.side === 'law' && !claimed.has(n.id) && Math.hypot(n.x - u.x, n.y - u.y) <= u.range && Sc.seeLine(sc, u, n));
        if (g) { claimed.add(g.id); Sc.order(st, { who: u.id, t: 'shoot', tid: g.id }); continue; }
      }
      if (sc.alarm && style !== 'clean' && throwAtCrowd(st, sc, u)) continue;
      // smart: a few seconds after the alarm, grab what's open and close by before the first wave
      if (sc.alarm && style !== 'clean' && sc.t - sc.alarmT < (style === 'loud' ? 14 : 8) * TPS && u.bags < u.carry) {
        const L = sc.loot.find(l => l.open && l.bags > 0 && Math.hypot(l.x - u.x, l.y - u.y) < 3.5);
        if (L) { Sc.order(st, { who: u.id, t: 'act', kind: 'grab', x: L.x, y: L.y }); continue; }
      }
      // loud: shoot the guards first, blow the safe
      if (style === 'loud' && !sc.alarm) {
        const g = lawUp.find(n => Math.hypot(n.x - u.x, n.y - u.y) <= u.range && Sc.seeLine(sc, u, n));
        if (g && u.k === 'bulk' && Math.hypot(g.x - u.x, g.y - u.y) < 3 && g.st !== 'alert') { Sc.order(st, { who: u.id, t: 'act', kind: 'knock', tid: g.id, x: T(g.x), y: T(g.y) }); continue; }
      }
      // clean and smart: first deal with everyone who could see us work (talk them round or knock them out)
      if (!sc.alarm) {
        const w = witnesses.filter(n => !claimed.has(n.id) && reachable(sc, u, T(n.x), T(n.y))).sort((a, b) => (a.side === 'law' ? 0 : 6) + Math.hypot(a.x - u.x, a.y - u.y) - (b.side === 'law' ? 0 : 6) - Math.hypot(b.x - u.x, b.y - u.y))[0];
        if (w) {
          claimed.add(w.id);
          const talk = (u.k === 'talker' || (Sc.up(u, 'silver') && w.side === 'civ')) && (w.side === 'civ' || w.st === 'talk');
          Sc.order(st, { who: u.id, t: 'act', kind: talk ? 'talk' : 'knock', tid: w.id, x: T(w.x), y: T(w.y) }); continue;
        }
      }
      // loot: open first, then the closed ones (the best cracker cracks)
      const open = sc.loot.filter(l => l.open && l.bags > 0).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
      let did = false;
      for (const L of open) { if (reachable(sc, u, L.x, L.y)) { Sc.order(st, { who: u.id, t: 'act', kind: 'grab', x: L.x, y: L.y }); did = true; break; } }
      if (did) continue;
      const closed = sc.loot.filter(l => !l.open && !(l.lock === 'key' && gang.some(g => g.k === 'talker' || Sc.up(g, 'silver')) && !sc.alarm)).sort((a, b) => b.bags - a.bags);
      const crackers = gang.filter(g => !g.busy || g === u).sort((a, b) => Sc.crackRate(st, b) - Sc.crackRate(st, a));
      const blaster = gang.filter(g => Sc.dynN(st, g) > 0).sort((a, b) => (b.k === 'demo') - (a.k === 'demo'))[0];
      for (const L of closed) {
        const busyOn = gang.some(g => g !== u && g.busy && g.busy.x === L.x && g.busy.y === L.y) || gang.some(g => g !== u && g.ord && g.ord.t === 'act' && g.ord.x === L.x && g.ord.y === L.y && (g.ord.kind === 'crack' || g.ord.kind === 'blast'));
        if (busyOn) continue;
        if (!reachable(sc, u, L.x, L.y)) {
          const door = doorFor(sc, u); if (!door) continue;
          const iron = Sc.isIron(sc, door[0], door[1]);
          const kind = iron ? (Sc.dynN(st, u) ? 'blast' : null) : Sc.canPick(st, u) && style !== 'loud' ? 'pick' : (style === 'loud' && Sc.dynN(st, u) > 1) ? 'blast' : u.k === 'bulk' || style === 'loud' || !gang.some(g => Sc.canPick(st, g)) ? 'force' : null;
          if (kind) { Sc.order(st, { who: u.id, t: 'act', kind, x: door[0], y: door[1] }); did = true; break; }
          continue;
        }
        const muffled = u.k === 'demo' && Sc.up(u, 'd_shaped');
        const mustBlast = !!L.lock; // a time lock (or a key box nobody can talk open) only opens to powder
        const boomOk = u === blaster && (mustBlast || (L.need > 2 && (style === 'loud' || (muffled && sc.susp < 70) || (style === 'smart' && u.k === 'demo' && sc.susp < 35 && Sc.crackRate(st, crackers[0]) < 1.0))));
        if (mustBlast && !boomOk) continue;
        if (boomOk && (!sc.alarm || style !== 'clean') && (style !== 'clean' || muffled || mustBlast)) { Sc.order(st, { who: u.id, t: 'act', kind: 'blast', x: L.x, y: L.y }); did = true; break; }
        if (mustBlast) continue;
        if (u === crackers[0] || L.need <= 2) { Sc.order(st, { who: u.id, t: 'act', kind: 'crack', x: L.x, y: L.y }); did = true; break; }
      }
      if (did) continue;
      if (u.bags > 0 && !closed.length) ride(u);
    }
  }
  function reachable(sc, u, x, y) { const Sc = S(); const b = Sc.besideTile(sc, u, x, y, 1); if (!b) return false; if (T(u.x) === b[0] && T(u.y) === b[1]) return true; return !!Sc.path(sc, T(u.x), T(u.y), b[0], b[1], 1500); }
  function doorFor(sc, u) {
    const Sc = S(); let best = null, bd = 1e9;
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) if (Sc.tile(sc, x, y) === 'L' && reachable(sc, u, x, y)) { const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = [x, y]; } }
    return best;
  }

  function throwAtCrowd(st, sc, u) {
    const Sc = S(); if (!(Sc.dynN(st, u) > 0) || u.busy || (u.k !== 'demo' && sc.mode === 'heist')) return false;
    const law = sc.units.filter(n => Sc.hostile(n) && n.st === 'alert');
    for (const n of law) {
      const near = law.filter(m => Math.hypot(m.x - n.x, m.y - n.y) < 1.8).length;
      const d = Math.hypot(n.x - u.x, n.y - u.y);
      if ((near >= 2 || (sc.mode === 'chase' && Sc.up(u, 'd_slide') && n.x < u.x - 2)) && d <= (u.k === 'demo' ? 6 : 4) && d > 2.5 && Sc.los(sc, T(u.x), T(u.y), T(n.x), T(n.y))) { Sc.order(st, { who: u.id, t: 'throw', x: T(n.x), y: T(n.y) }); return true; }
    }
    return false;
  }
  // --- in the getaway ---
  function botChase(st, style) {
    const Sc = S(), sc = st.scene;
    botCards(st, style);
    const gang = sc.units.filter(u => u.side === 'gang' && !u.out && !u.dead && !u.down);
    const posse = sc.units.filter(n => Sc.hostile(n));
    const downed = sc.units.filter(u => u.side === 'gang' && u.down && !u.dead);
    for (const u of gang) {
      if (u.busy || (u.ord && u.ord.t === 'act')) continue;
      const d0 = downed.find(d => Math.hypot(d.x - u.x, d.y - u.y) < 4);
      if (d0 && !posse.some(p => Math.hypot(p.x - d0.x, p.y - d0.y) < 3)) { Sc.order(st, { who: u.id, t: 'act', kind: 'patch', tid: d0.id, x: T(d0.x), y: T(d0.y) }); continue; }
      if (style !== 'clean' && throwAtCrowd(st, sc, u)) continue;
      const close = posse.filter(p => Math.hypot(p.x - u.x, p.y - u.y) < 5).length;
      const free = u.k === 'bulk' ? 4 : 2;
      if (close >= 2 && u.bags > free && style !== 'loud') Sc.order(st, { who: u.id, t: 'drop' });
    }
  }


  // ================= the cards: playing, holding, the spoils, the trading counter =================
  // how much the bot likes a trick in its deck (loud play likes the shooting ones)
  const CARD_VAL = { smoke: 6, coin: 4, bandage: 4, quickdraw: 5, cover: 5, door: 6, grease: 4, rally: 4, lasso: 5, fastcount: 7, secondwind: 7, bribe: 6, badge: 6, diversion: 5, telegraph: 7,
    stampede: 7, handsup: 6, siesta: 7, horses: 6, ace: 6, bundle: 6, insidejob: 9, backtrail: 8 };
  const LOUD_VAL = { quickdraw: 7, cover: 7, bundle: 8, handsup: 7, rally: 6, coin: 2, badge: 3, siesta: 3, bribe: 3, diversion: 2 };
  const cardVal = (k, style) => (style === 'loud' && LOUD_VAL[k] != null ? LOUD_VAL[k] : CARD_VAL[k] != null ? CARD_VAL[k] : 7);
  // what a held poker hand is worth to the bot: the hand it makes, and a little for a flush or straight draw
  const TV = [0.3, 1, 2, 3, 4.5, 5, 6.5, 8, 10, 12];
  function pot(P, charms) {
    if (!P.length) return 0;
    const ev = D().evaluate(P, charms); let v = TV[Math.max(0, ev.rank)] + 0.12 * P.length;
    if (P.length < 5) { const cnt = {}; for (const c of P) if (c.s) cnt[c.s] = (cnt[c.s] || 0) + 1; const m = Math.max(0, ...Object.values(cnt)) + P.filter(c => c.k === 'joker').length; if (m >= 3) v += 0.5 * (m - 2); }
    return v;
  }
  const holdGain = (st, P, c) => pot(P.concat([c]), st.charms) - pot(P, st.charms);
  // gear the gang is short of (for the spoils and the counter)
  function gearNeed(st, k, style) {
    const a = E().alive(st), G = x => E().gearAll(st, x), role = r => a.some(o => o.role === r);
    switch (k) {
      case 'dynamite': return G('dynamite') + G('nitro') < 2 ? 7 : G('dynamite') < 4 ? 3 : 1;
      case 'nitro': return 8;
      case 'medkit': return role('doc') ? 1.5 : G('medkit') ? 2.5 : 6;
      case 'rifle': return role('sniper') || G('rifle') ? 2 : 6.5;
      case 'picks': return role('hands') || a.some(o => E().hasUp(o, 'safecrack')) || G('picks') ? 1.5 : style === 'loud' ? 3 : 6;
      case 'horse': return 5 - Math.min(3, G('horse'));
      case 'bandages': return G('bandages') < 2 ? 3.5 : 1;
      case 'colt': return 9; case 'vest': return 9; case 'thorough': return 8;
      case 'disguise': return style === 'loud' ? 0.5 : 2; case 'rope': return G('rope') ? 0.5 : style === 'loud' ? 0.5 : 2; case 'lantern': return G('lantern') ? 0.5 : 1.5;
    }
    return 1;
  }
  const freeRider = (st, k) => { const a = E().alive(st).filter(o => o.gear.length < E().slots(o)); if (!a.length) return null; if (k === 'rifle' || k === 'colt') return a.sort((x, y) => E().stat(y, 'aim') - E().stat(x, 'aim'))[0].id; if (k === 'dynamite' || k === 'nitro') return (a.find(o => o.role === 'demo') || a[0]).id; if (k === 'picks') return (a.find(o => o.role !== 'hands') || a[0]).id; return a.sort((x, y) => x.gear.length - y.gear.length)[0].id; };
  function botSpoils(st, style) {
    const P = st.spoils;
    if (P.charm) return { t: 'charm', take: true };
    if (!P.cards.length) return { t: 'spoil', skip: true };
    let best = null, bv = 1.2; // under this, skip: a thin deck is a strong deck
    const big = st.deck.length > 12 ? (st.deck.length - 12) * 0.6 : 0;
    P.cards.forEach((c, i) => {
      const kind = D().kindOf(c), room = st.pocket.length < 5;
      if (room) { const g = holdGain(st, st.pocket, c) * 1.3 + (kind === 'joker' ? 3 : 0); if (g > bv) { bv = g; best = { t: 'spoil', i, how: 'hold' }; } }
      if (kind === 'trick') { const v = cardVal(c.k, style) / 2 - big - 0.5; if (v > bv) { bv = v; best = { t: 'spoil', i, how: 'deck' }; } }
      if (kind === 'gear') { const v = gearNeed(st, c.k, style); if (v > bv) { bv = v; best = { t: 'spoil', i, how: 'equip', who: freeRider(st, c.k) }; } }
    });
    return best || { t: 'spoil', skip: true };
  }
  function botHideoutCards(st, style) {
    const H = st.hideout; if (!st.deck.length) return null;
    const worst = st.deck.slice().sort((a, b) => cardVal(a.k, style) - cardVal(b.k, style) + (a.up ? 2 : 0) - (b.up ? 2 : 0))[0];
    if (!H.burnt && st.deck.length > 9 && cardVal(worst.k, style) <= 4) return { t: 'burn', cid: worst.id };
    if (H.practice > 0) { const b = st.deck.filter(c => !c.up).sort((a, b) => cardVal(b.k, style) - cardVal(a.k, style))[0]; if (b) return { t: 'practise', cid: b.id }; }
    return null;
  }
  // the trading counter: cash the poker hand in when it's worth it, then spend the credits on what the gang needs most
  function botTrade(st, style) {
    const T_ = st.town, P = st.pocket;
    if (P.length) {
      const ev = D().evaluate(P, st.charms);
      // patient: hold a pair or two pair toward something bigger, unless the hand is full or the heat needs a bribe now
      if (ev.rank >= 4 || (ev.rank >= 3 && !drawy(P)) || (ev.rank >= 1 && P.length >= 5) || (ev.rank >= 1 && st.heat >= 80 && !st.credits.length)) return { t: 'cashin' };
      if (ev.rank === 0 && P.length >= 5) { const low = P.slice().sort((a, b) => a.r - b.r)[0]; return { t: 'cashin', ids: [low.id] }; }
    }
    if (!st.credits.length) return null;
    const opts = [], a = E().alive(st);
    T_.stock.forEach((it, i) => { if (it.sold) return; if (it.charm) opts.push({ v: 9, tier: 'charm', a: { t: 'trade', i } }); else { const who = freeRider(st, it.k); opts.push({ v: gearNeed(st, it.k, style) + (C.TIERS.indexOf(it.tier) * 0.3), tier: it.tier, a: { t: 'trade', i, who } }); } });
    const hurt = a.filter(o => o.hp < o.maxHp).sort((x, y) => (x.hp - x.maxHp) - (y.hp - y.maxHp))[0];
    if (hurt) opts.push({ v: 2 + (hurt.maxHp - hurt.hp) * 1.5, tier: 'basic', a: { t: 'trade', svc: 'doctor', who: hurt.id } });
    if (st.heat > 40) opts.push({ v: (st.heat - 25) / 8, tier: 'common', a: { t: 'trade', svc: 'bribe' } });
    const up = st.deck.filter(c => !c.up).sort((x, y) => cardVal(y.k, style) - cardVal(x.k, style))[0]; if (up) opts.push({ v: 3 + cardVal(up.k, style) / 4, tier: 'uncommon', a: { t: 'trade', svc: 'upgrade', cid: up.id } });
    const worst = st.deck.slice().sort((x, y) => cardVal(x.k, style) - cardVal(y.k, style))[0]; if (worst && st.deck.length > 8) opts.push({ v: 2 + (st.deck.length - 8) * 0.4, tier: 'common', a: { t: 'trade', svc: 'remove', cid: worst.id } });
    // spend the best credit on the best thing it can buy (the engine keeps change: spend a rare on an uncommon, keep an uncommon)
    const can = opts.filter(o => D().creditFor(st, o.tier) >= 0 && o.v >= 1.5 && !(o.a.who === null && C.GEAR[(T_.stock[o.a.i] || {}).k] && false)).sort((x, y) => y.v - x.v || C.TIERS.indexOf(y.tier) - C.TIERS.indexOf(x.tier));
    return can.length ? can[0].a : null;
  }
  const drawy = P => { if (P.length >= 5) return false; const cnt = {}; for (const c of P) if (c.s) cnt[c.s] = (cnt[c.s] || 0) + 1; return Math.max(0, ...Object.values(cnt)) >= 3; };
  // in a heist or getaway: play what helps now, hold what builds the poker hand, cash in when it saves the job
  function botCards(st, style) {
    const Sc = S(), sc = st.scene, K = sc && sc.cards; if (!K || NOCARDS) return;
    const gang = Sc.activeGang(sc), law = sc.units.filter(n => Sc.hostile(n)), alert = law.filter(n => n.st === 'alert');
    const downed = sc.units.filter(u => u.side === 'gang' && u.down && !u.dead && !u.out);
    const play = (c, o) => Sc.order(st, Object.assign({ t: 'card', cid: c.id }, o || {}));
    // cash in the poker hand when it saves the day
    if (K.pocket.length >= 2) {
      const ev = D().evaluate(K.pocket, sc.charms), r = ev ? ev.rank : -1;
      const near3 = gang.some(g => alert.filter(n => Math.hypot(n.x - g.x, n.y - g.y) < 7).length >= 3);
      if ((downed.length && (r === 6 || (r === 5 && ev.suit === 'H') || r >= 7)) || (sc.mode === 'heist' && sc.alarm && r >= 7 && sc.loot.some(l => l.bags > 0)) || (near3 && r >= 5 && (ev.suit === 'C' || ev.suit === 'S' || r >= 6))) { Sc.order(st, { t: 'cash' }); return; }
    }
    const tick = sc.t, near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (const c of K.hand.slice()) {
      if (D().whyNot(st, sc, c)) continue;
      const k = c.k, v = D().vals(c);
      let o = null;
      if (k === 'bandage') { const u = gang.filter(g => g.hp < g.max && (g.hp <= 1 || sc.alarm)).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (u) o = { tid: u.id }; }
      else if (k === 'secondwind') { if (downed.length) o = {}; }
      else if (k === 'smoke') {
        if (sc.mode === 'heist' && !sc.alarm) { if (sc.susp > 55) { const w = sc.units.find(n => n.seeing && n.watchU); const u = w && Sc.byId(sc, w.watchU); if (u) o = { x: T(u.x), y: T(u.y) }; } }
        else { const u = gang.find(g => alert.filter(n => near(n, g) < 6 && Sc.seeLine(sc, n, g)).length >= 2); if (u && !(sc.smokes || []).some(s => s.until > tick && near(s, u) < s.r)) o = { x: T(u.x), y: T(u.y) }; }
      }
      else if (k === 'coin') { const n = law.find(n => n.st === 'calm' && n.seeing); if (n) { const g = gang[0]; if (g) { const dx = n.x - g.x, dy = n.y - g.y, d = Math.hypot(dx, dy) || 1; for (let s = 4; s >= 2; s--) { const x = T(n.x + dx / d * s), y = T(n.y + dy / d * s); if (Sc.walk(sc, x, y)) { o = { x, y }; break; } } } } }
      else if (k === 'quickdraw') { if (sc.alarm || sc.mode === 'chase') { const u = gang.filter(g => !(g.qdUntil > tick) && alert.some(n => near(n, g) <= g.range && Sc.seeLine(sc, g, n))).sort((a, b) => b.aim - a.aim)[0]; if (u) o = { tid: u.id }; } }
      else if (k === 'cover' || k === 'rally') { const grp = alert.filter(n => !(n.pinUntil > tick) && gang.some(g => near(n, g) < 8)); if (grp.length >= 2 && (k === 'cover' || !(sc.rallyUntil > tick))) { const cx = grp.reduce((a, n) => a + n.x, 0) / grp.length, cy = grp.reduce((a, n) => a + n.y, 0) / grp.length; o = { x: T(cx), y: T(cy) }; } }
      else if (k === 'door' || k === 'telegraph' || k === 'sig_blackbart') { if (sc.mode === 'heist' ? (sc.alarm && (tick - sc.alarmT < 3 * TPS || sc.nextWave - tick < 3 * TPS) && sc.loot.some(l => l.bags > 0)) || (!sc.alarm && sc.susp > 80) : sc.queue.some(q => !q.done && q.at - tick < 4 * TPS)) o = {}; if (k === 'sig_blackbart' && sc.mode === 'heist' && !sc.alarm && sc.susp > 45) o = {}; }
      else if (k === 'grease') { const L = sc.loot.find(l => !l.open && !gang.some(g => reachable(sc, g, l.x, l.y))); if (L && gang[0]) { const dr = doorFor(sc, gang[0]); if (dr && Sc.tile(sc, dr[0], dr[1]) === 'L' && !Sc.isIron(sc, dr[0], dr[1])) o = { x: dr[0], y: dr[1] }; } }
      else if (k === 'lasso') { const n = law.filter(n => n.mounted && gang.some(g => near(n, g) <= v.r)).sort((a, b) => Math.min(...gang.map(g => near(a, g))) - Math.min(...gang.map(g => near(b, g))))[0]; if (n) o = { tid: n.id }; }
      else if (k === 'fastcount' || k === 'sig_james') { if (!(sc.fastUntil > tick) && gang.some(g => g.busy && g.busy.kind === 'crack' && (() => { const L = sc.loot.find(l => l.x === g.busy.x && l.y === g.busy.y); return L && L.need - L.work > 2.5; })())) o = {}; if (k === 'sig_james' && sc.alarm && tick - sc.alarmT < 2 * TPS) o = {}; }
      else if (k === 'bribe') { const n = law.find(n => (n.st === 'calm' || n.st === 'look') && n.seeing); if (n) o = { tid: n.id }; }
      else if (k === 'badge') { if (sc.susp > 25) { const u = gang.find(g => !(g.badgeUntil > tick) && (g.busy || g.bags) && sc.units.some(n => n.seeing && n.watchU === g.id)); if (u) o = { tid: u.id }; } }
      else if (k === 'diversion' || k === 'sig_belle') { const ws = sc.units.filter(n => n.side !== 'gang' && n.seeing && (n.st === 'calm' || n.st === 'look')); if (sc.susp > (k === 'sig_belle' ? 25 : 45) && ws.length >= (k === 'sig_belle' ? 1 : 2)) o = { x: T(ws[0].x), y: T(ws[0].y) }; }
      else if (k === 'stampede' || k === 'backtrail' || k === 'sig_wildbunch') { const rear = gang.length ? Math.min(...gang.map(g => g.x)) : 0; if (law.filter(n => n.mounted && n.x > rear - 12 && n.x < rear + 3).length >= 2) o = {}; }
      else if (k === 'handsup') { const n = alert.find(n => gang.some(g => near(n, g) <= 5 && Sc.seeLine(sc, g, n))); if (n) o = { tid: n.id }; }
      else if (k === 'siesta' || k === 'sig_dalton' || k === 'sig_murrieta') { if (sc.susp > 50 && !(sc.siestaUntil > tick) && !(sc.badgeAllUntil > tick)) o = {}; }
      else if (k === 'horses' || k === 'sig_sambass') { if (!(sc.spurUntil > tick) && (law.some(n => n.mounted && gang.some(g => near(n, g) < 8)) || gang.some(g => g.mounted && g.horse0 && g.horse < g.horse0))) o = {}; }
      else if (k === 'ace') { if (K.hand.length <= 4) o = {}; }
      else if (k === 'bundle') { if (sc.alarm || sc.mode === 'chase' || style === 'loud') for (const n of alert) { if (alert.filter(m => near(m, n) < 1.8).length >= 2 && gang.every(g => near(g, n) > 3) && gang.some(g => near(g, n) <= v.r)) { o = { x: T(n.x), y: T(n.y) }; break; } } }
      else if (k === 'insidejob' || k === 'sig_reno') { const L = sc.loot.filter(l => !l.open && (l.lock || (l.need >= 6 && l.work < l.need * 0.5))).sort((a, b) => (b.lock ? 1 : 0) - (a.lock ? 1 : 0) || b.need - a.need)[0]; if (L) o = { x: L.x, y: L.y }; }
      if (o && play(c, o)) return; // one card a think: let it land before the next
    }
    // hold what builds the poker hand (a card it won't play here anyway costs nothing to keep)
    if (K.pocket.length < 5 && st.deck.length - K.gone.length > 6) for (const c of K.hand) { const g = holdGain(st, K.pocket, c), cv = cardVal(c.k, style); if (g >= 0.75 || (g >= 0.3 && cv <= 4.5) || (K.pocket.length <= 1 && c.r >= 11 && cv <= 5)) { Sc.order(st, { t: 'keep', cid: c.id }); return; } }
  }

  // run a whole run with the autoplayer; returns the final state (sims)
  function playRun(st, style, maxSteps) {
    let n = 0; maxSteps = maxSteps || 200000;
    while (st.phase !== 'over' && n++ < maxSteps) { const a = botAct(st, style); if (!a) throw new Error('bot stuck in ' + st.phase); E().apply(st, a); }
    return st;
  }

  const Bots = { botCards, botSpoils, botTrade, holdGain, cardVal, marshalSpread, marshalReact, npcThink, wave, posseFor, posseTick, botAct, botHeist, botChase, playRun, splitMen };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bots; else root.OTBots = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
