/* ---------------------------------------------------------------------------
 * autoplay.js: a scripted, competent player for Pinwheel Fun Center. NO DOM.
 * Used by the campaign soak (tests/sim.js, tools/campaign-report.js), the pipeline's Unity check (api.js) and the
 * golden replays. It is not loaded by index.html.
 *
 *   AutoPlay.decide(s)    -> one action (a plain JSON object) for the state s, or { t: 'run', sec } to let time pass.
 *                            Reads only what the player can see on screen (it never reads the random generator, and
 *                            sponsor fine print only once a Lawyer is hired or the clause is revealed). It does not
 *                            change s apart from caches the sim rebuilds anyway (s._grid); callers that need the state
 *                            untouched give it a copy.
 *   AutoPlay.apply(s, a)  -> carries the action out through the normal Sim calls and returns { ok, reason }.
 *   AutoPlay.ACTIONS      -> the action kinds (the JSON schema of the engine API, see api.js).
 *
 * Unity port: decide() becomes a test-only AutoPlayer class; apply() is the same switch over Simulation methods.
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports && typeof require === 'function';
  const Sim = isNode ? require('./sim.js') : root.Sim;
  const { DEFS, STAFF_DEFS, PLOTS, MENU, MENU_IDS } = Sim;

  const ACTIONS = ['run', 'place', 'hire', 'plot', 'price', 'ball', 'shoe', 'menu', 'prize', 'auto', 'repair', 'train', 'raise', 'tourney', 'owner', 'book', 'sign', 'sell', 'restore', 'renew', 'promo', 'ask', 'policy', 'checkin'];
  const ATT = Object.keys(DEFS).filter(t => DEFS[t].kind === 'attraction');
  const count = (s, t) => Sim.count(s, t);
  const staffN = (s, t) => s.staff.filter(q => q.type === t).length;
  const sc = (s) => (s.scenario && Sim.SCENARIOS[s.scenario]) || null;

  // ---------------------------------------------------------------- what are we aiming at?
  // Every requirement the player is shown: the map's goals (if any) plus the next star's goals.
  function targets(s) {
    const out = {}, put = (id, v) => { out[id] = Math.max(out[id] || 0, v); };
    const m = sc(s); if (m) for (const r of m.reqs) put(r.id, r.target);
    const g = Sim.GOALS[s.stars]; if (g) for (const r of g.reqs) put(r.id, r.target);
    if (out.stars) { const g2 = Sim.GOALS[s.stars]; if (g2 && out.stars > s.stars) for (const r of g2.reqs) put(r.id, r.target); }
    return out;
  }
  const need = (s, T, id) => T[id] !== undefined && Sim.goalValue(s, id) < T[id];
  // Cash that must stay in the till: a few days of running costs, more when a map wants a cash pile.
  function reserve(s) {
    const c = dailyCost(s);
    return Math.max(300, c * 1.5) + 150 * s.stars;
  }
  const dailyCost = (s) => Sim.dailyCosts(s).total;
  // A cash goal turns the player thrifty: after the first third of the map (or once only money is missing),
  // growth stops and only upkeep and goal builds are bought.
  function savingUp(s, T) {
    if (!need(s, T, 'cash')) return false;
    const m = sc(s), lim = (m && m.dayLimit) || 40;
    const other = Object.keys(T).filter(id => id !== 'cash' && need(s, T, id));
    const onlyMoney = other.every(id => ['rating', 'served', 'regs', 'loyal', 'prizes', 'parties', 'profit', 'stars', 'tourneys', 'owner', 'cdone', 'cgreat', 'adpeak', 'adearned', 'skilled'].includes(id));
    return onlyMoney || s.day > lim * 0.4;
  }

  // ---------------------------------------------------------------- placement
  // Big attractions go toward the back wall, amenities toward the door, decor fills gaps. Leaves a one-tile aisle
  // around everything when it can, so later builds still fit.
  function findSpot(s, type) {
    const d = DEFS[type], p = PLOTS[s.plot], W = Sim.W, g = gridOf(s);
    const front = ['snack', 'pizza', 'soda', 'restroom', 'giftshop', 'prizecounter', 'shoes', 'sanitizer'].includes(type);
    const decor = d.kind === 'decor' && !['ballreturn', 'ballrack', 'shoes', 'sanitizer'].includes(type);
    const ys = []; for (let y = p.y0; y + d.h <= p.y1; y++) ys.push(y);
    if (front) ys.reverse();
    const xs = []; const cx = Math.floor((p.x0 + p.x1) / 2);
    for (let x = p.x0; x + d.w <= p.x1; x++) xs.push(x);
    const edge = (x) => Math.min(x - p.x0, p.x1 - (x + d.w));
    // amenities and decor hug the side walls (so they never wall off the middle); attractions fill from the centre of the back wall
    if (front || decor) xs.sort((a, b) => edge(a) - edge(b) || a - b);
    else xs.sort((a, b) => Math.abs(a + d.w / 2 - cx) - Math.abs(b + d.w / 2 - cx) || a - b);
    const free = (x, y, pad) => {
      for (let yy = y - pad; yy < y + d.h + pad; yy++) for (let xx = x - pad; xx < x + d.w + pad; xx++) {
        if (xx < p.x0 || yy < p.y0 || xx >= p.x1 || yy >= p.y1) { if (yy >= y && yy < y + d.h && xx >= x && xx < x + d.w) return false; continue; }
        if (g[yy * W + xx]) return false;
      }
      return true;
    };
    let tries = 0;
    const order = [];
    if (front || decor) { for (const x of xs) for (const y of ys) order.push([x, y]); }
    else for (const y of ys) for (const x of xs) order.push([x, y]);
    for (const pad of decor ? [0] : [1, 0]) {
      tries = 0;
      for (const [x, y] of order) {
        if (!free(x, y, pad)) continue;
        if (++tries > 400) break;
        if (Sim.canPlace(s, type, x, y).ok) return { x, y };
      }
    }
    return null;
  }
  function gridOf(s) { // a quick pre-filter only (objects, their front tiles, the doorway); canPlace has the final say
    const W = Sim.W, H = Sim.H, g = new Array(W * H).fill(0);
    for (const o of s.objects) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) g[y * W + x] = 1;
    // keep the tile in front of every non-decor object open
    for (const o of s.objects) if (DEFS[o.type].kind !== 'decor') { const a = Sim.accessOf(o); if (a.y < H) g[a.y * W + a.x] = 1; }
    for (let y = H - 2; y < H; y++) for (let x = Sim.ENTRANCE.x - 2; x < Sim.ENTRANCE.x + Sim.ENTRANCE.w + 2; x++) g[y * W + x] = 1;
    return g;
  }
  // does it fit anywhere right now? (memoised per layout: same objects and land give the same answer)
  const fitMemo = new Map();
  function fits(s, type) {
    const key = type + '|' + s.plot + '|' + s.objects.map(o => o.id + ':' + o.x + ',' + o.y).join(';');
    if (!fitMemo.has(key)) { if (fitMemo.size > 400) fitMemo.clear(); const c = s.cash; s.cash = Math.max(c, 1e7); try { fitMemo.set(key, !!findSpot(s, type)); } finally { s.cash = c; } }
    return fitMemo.get(key);
  }
  // the next new attraction type for an "attraction types" goal: the cheapest that fits, else more land
  function nextType(s) {
    const list = ATT.filter(x => Sim.isUnlocked(s, x) && !count(s, x)).sort((a, b) => Sim.costOf(s, a) - Sim.costOf(s, b));
    const t = list.find(x => fits(s, x)); if (t) return { type: t, cost: Sim.costOf(s, t) };
    const nx = PLOTS[s.plot + 1]; return list.length && nx ? { plot: true, cost: nx.cost } : null;
  }
  // a goal still needs a big attraction (lanes, bumper cars, laser tag): keep the floor and the till free for it
  function pendingBig(s, T) { return [['lanes', 'lane'], ['bumper', 'bumper'], ['laser', 'laser'], ['rink', 'rink'], ['escape', 'escape']].some(([id, t]) => need(s, T, id) && Sim.isUnlocked(s, t)); }
  function build(s, type, keep) {
    if (!Sim.isUnlocked(s, type) || s.cash < Sim.costOf(s, type) + (keep === undefined ? 300 : keep)) return null;
    const at = findSpot(s, type); return at ? { t: 'place', type, x: at.x, y: at.y } : null;
  }

  // ---------------------------------------------------------------- hiring
  function bestCand(s, type) {
    const list = (s.cands && s.cands[type]) || []; let bi = -1, bv = -1;
    list.forEach((c, i) => { const v = (c.skill + 0.5) / c.wage + (c.trait === 'steady' || c.trait === 'speedy' ? 0.01 : 0) - (c.trait === 'sloppy' ? 0.02 : 0); if (v > bv) { bv = v; bi = i; } });
    return bi;
  }
  function hire(s, type) {
    if (s.stars < STAFF_DEFS[type].unlock || staffN(s, type) >= 4) return null;
    const i = bestCand(s, type); if (i < 0) return null;
    if (s.cash < s.cands[type][i].wage * 4) return null;
    return { t: 'hire', type, idx: i };
  }

  // ---------------------------------------------------------------- the decision
  function decide(s) {
    if (s.bankrupt || s.scDone || s.scFailed) return { t: 'run', sec: 10 };
    const T = targets(s), cash = s.cash, res = reserve(s), saving = savingUp(s, T);
    const lanes = count(s, 'lane'), atts = s.objects.filter(o => DEFS[o.type].kind === 'attraction').length;
    const A = s.auto || {};

    // 1. switch on the automation a seasoned player uses from the start (Data > Auto)
    for (const k of ['balls', 'shoes', 'prizes']) if (A[k] && !A[k].on) return { t: 'auto', key: k };
    if (A.repair && !A.repair.on && s.stars >= 1) return { t: 'auto', key: 'repair' };

    // 2. first things first: a lane, then the basics guests ask for
    if (!lanes && !atts) { const b = build(s, 'lane', 0) || build(s, 'arcade', 0); if (b) return b; }
    // decline and chaos (Dec 7 2026): an attentive player reopens what closed, answers event requests, keeps the buzz up,
    // replaces worn-out equipment and stops the thieving
    for (const o of s.objects) if (o.closed && cash >= Sim.restoreCost(o) + 150) return { t: 'restore', id: o.id };
    for (const d of (s.decos || [])) if (d.ask && !d.ask.done && !d.ask.missed && cash >= d.ask.cost + 200) return { t: 'ask', id: d.id };
    if ((s.buzz || 0) < 58 && s.day >= 2) { for (const id of ['theme', 'promo']) if (Sim.promoStatus(s, id).ok && cash >= Sim.PROMOS[id].cost + res) return { t: 'promo', id }; }
    if ((s.lastTheft || 0) >= 2 && !(s.policy && s.policy.deposit)) return { t: 'policy', key: 'deposit', on: true };
    if ((s.lastTheft || 0) >= 2 && count(s, 'locker') < 1 && cash > res + 400) { const b = build(s, 'locker', res); if (b) return b; }
    if ((s.lastTheft || 0) >= 2 && count(s, 'camera') < 2 && cash > res + 300) { const b = build(s, 'camera', res); if (b) return b; }
    for (const o of s.objects) if (!o.closed && DEFS[o.type].kind === 'attraction' && (o.age || 0) >= 10 && Sim.maxCond(o) < 85 && cash >= Sim.renewCost(o) + res + 300) return { t: 'renew', id: o.id };
    for (const o of s.objects) if (o.broken && !o.closed && DEFS[o.type].kind !== 'decor' && !s.staff.some(q => q.type === 'handyman' && q.target === o.id) && cash >= 75) return { t: 'repair', id: o.id };
    for (const t of ['snack', 'pizza', 'soda']) if (count(s, t) && !MENU_IDS.some(id => s.menu[id] && MENU[id].at === t)) { const id = MENU_IDS.find(m => MENU[m].at === t); return { t: 'menu', id }; }
    const guests = s.guests.length;
    if (!count(s, 'restroom') && atts >= 1) { const b = build(s, 'restroom', 50); if (b) return b; }
    if (!count(s, 'snack') && atts >= 1) { const b = build(s, 'snack', 50); if (b) return b; }
    if (need(s, T, 'lanes') && lanes < 2) { const b = build(s, 'lane', 100); if (b) return b; }
    if (lanes && Sim.lanesCovered(s) < 1) { const b = build(s, 'ballreturn', 100); if (b) return b; }
    if (lanes) {
      const owned = Sim.ballsOwned(s), cap = Sim.ballCapacity(s);
      if (owned < Math.min(cap, lanes * 2 + 2) && cash > 250) { const w = [10, 12, 8, 14, 6, 16].find(x => (s.inv.balls[x] || 0) <= Math.min(...Sim.BALL_WEIGHTS.map(y => s.inv.balls[y] || 0))) || 12; return { t: 'ball', w, n: 1 }; }
      if (owned < lanes * 2 + 1 && owned >= cap && cash > res) { const b = build(s, 'ballrack', res); if (b) return b; }
      if (count(s, 'shoes')) {
        const capS = Sim.shoeCapacity(s) - Sim.shoesOwned(s);
        if (capS > 0 && cash > 400) for (const b of ['s10', 's8', 'y', 's12', 's6']) if (Sim.cleanShoes(s, b) < 2) return { t: 'shoe', b, n: 1 };
        let dirty = 0; for (const b of Sim.SHOE_BUCKETS) dirty += ((s.inv.dirty || {})[b.id] || 0);
        if (dirty >= 3 && Sim.cleanRate(s) <= 0) { const h = build(s, 'sanitizer', 100) || hire(s, 'shoecleaner'); if (h) return h; }
      }
    }
    if (!staffN(s, 'handyman') && (atts >= 6 || s.stats.breakdowns >= 5) && cash > res) { const h = hire(s, 'handyman'); if (h) return h; }
    if (!staffN(s, 'janitor') && (s.litter.length > 9 || atts >= 7) && cash > res) { const h = hire(s, 'janitor'); if (h) return h; }

    // prices: busy things can charge more (the inspector's slider); never past the point guests call it pricey
    const cheapDeal = s.ads && s.ads.active.some(d => d.main && d.main.id === 'cheap');
    if (!cheapDeal) for (const o of s.objects) {
      const d = DEFS[o.type]; if (!(d.price > 0) || d.kind === 'restroom') continue;
      const want = Math.round(d.price * (o.queue.length >= 2 ? 1.25 : 1.1)); // prices matter now (Dec 7 2026): past about 1.3x adults start to walk away
      if (o.price < want && (o.queue.length >= 2 || o.uses >= 3)) return { t: 'price', id: o.id, to: want };
    }

    // more floor first once the place is running (Dec 7 2026: a decent player expands early; plots are paced for it)
    { const p = PLOTS[s.plot + 1]; if (p && s.day >= 3 && lanes >= 2 && cash > p.cost + res) return { t: 'plot' }; }
    // 3. the map's and the next star's goals, one at a time
    const g = goalAction(s, T, res, saving); if (g) return g;

    // 4. keep the place running well as it grows
    if (!saving || cash > (T.cash || 0) + 3000) {
      const k = upkeep(s, T, res); if (k) return k;
      if (cash > res + 150) { const k2 = grow(s, T, res); if (k2) return k2; }
    }
    return { t: 'run', sec: 10 };
  }

  function upkeep(s, T, res) {
    const cash = s.cash, guests = s.guests.length, atts = s.objects.filter(o => DEFS[o.type].kind === 'attraction').length, cap = Sim.GUEST_CAP[s.plot];
    if (cash < res) return null;
    const rest = count(s, 'restroom'), food = count(s, 'snack') + count(s, 'pizza') * 1.5 + count(s, 'soda') * 0.5;
    const needy = s.guests.filter(q => q.bladder < 25).length, hungry = s.guests.filter(q => q.hunger < 30).length;
    if (((needy > 3 && rest < 1 + guests / 18) || rest < cap / 30) && rest < 6) { const b = build(s, 'restroom'); if (b) return b; }
    if (hungry > Math.max(4, guests * 0.25) && food < 1 + guests / 12 && food < 8) { const b = (Sim.isUnlocked(s, 'pizza') && count(s, 'pizza') < count(s, 'snack') ? build(s, 'pizza') : null) || build(s, 'snack') || (count(s, 'soda') < 2 ? build(s, 'soda') : null); if (b) return b; }
    if (staffN(s, 'handyman') < Math.min(4, Math.floor(atts / 6))) { const h = hire(s, 'handyman'); if (h) return h; }
    if (staffN(s, 'janitor') < Math.min(4, Math.ceil(guests / 28)) && s.litter.length > 10) { const h = hire(s, 'janitor'); if (h) return h; }
    if (s.stars >= 2 && !staffN(s, 'security') && guests > 30) { const h = hire(s, 'security'); if (h) return h; }
    if (pendingBig(s, T)) return null;
    if (cash > res + 300 && count(s, 'bin') < Math.min(8, 1 + Math.floor(atts / 3))) { const b = build(s, 'bin', res); if (b) return b; }
    if (cash > res + 400 && count(s, 'bench') < Math.min(8, Math.floor(atts / 3))) { const b = build(s, 'bench', res); if (b) return b; }
    if (cash > res + 400 && count(s, 'plant') < Math.min(8, Math.floor(atts / 3))) { const b = build(s, 'plant', res); if (b) return b; }
    if (Sim.isUnlocked(s, 'neon') && count(s, 'neon') < 3 && cash > res + 800) { const b = build(s, 'neon'); if (b) return b; }
    if (Sim.isUnlocked(s, 'fountain') && count(s, 'fountain') < 2 && cash > res + 1200) { const b = build(s, 'fountain'); if (b) return b; }
    if (count(s, 'lane') >= 2 && !count(s, 'shoes') && Sim.isUnlocked(s, 'shoes') && cash > res + 900) { const b = build(s, 'shoes'); if (b) return b; }
    if (count(s, 'shoes') && Sim.cleanRate(s) <= 0 && cash > res + 600) { const b = build(s, 'sanitizer') || hire(s, 'shoecleaner'); if (b) return b; }
    if (!staffN(s, 'mascot') && s.stars >= 1 && guests > 15 && cash > res + 600) { const h = hire(s, 'mascot'); if (h) return h; }
    // menu variety once the counters exist (each item costs a small daily fee)
    if (s.stars >= 1) for (const id of MENU_IDS) if (!s.menu[id] && Sim.servesItem(s, id) && cash > res + 400 && (need(s, T, 'menu') || ['pretzel', 'hotdog', 'slice', 'soda'].includes(id))) return { t: 'menu', id };
    // a prize counter pays for itself once there are ticket games
    if (Sim.isUnlocked(s, 'prizecounter') && !count(s, 'prizecounter') && ['arcade', 'pinball', 'airhockey', 'bumper', 'laser'].reduce((a, t) => a + count(s, t), 0) >= 3 && cash > res + 1200) { const b = build(s, 'prizecounter'); if (b) return b; }
    if (count(s, 'prizecounter') && Sim.prizeStockTotal(s) < 20 && cash > 500) { const id = Sim.PRIZE_IDS.find(p => ((s.prizes || {})[p] || { stock: 0 }).stock < 10); if (id) return { t: 'prize', id }; }
    return null;
  }

  // Which attraction to add next: the best earnings per dollar the build card shows (price x players / minutes),
  // a bonus for a new type (variety brings more guests), a cap per type, and never while saving for a goal build.
  const PER_TYPE = { arcade: 6, pinball: 3, airhockey: 3, claw: 2, photobooth: 2, lane: 8 };
  const value = (t) => DEFS[t].price * DEFS[t].cap / DEFS[t].dur * (t === 'lane' ? 1.4 : 1);
  function goalBuildCost(s, T) {
    const c = [];
    for (const [id, t] of [['lanes', 'lane'], ['bumper', 'bumper'], ['laser', 'laser'], ['restroom', 'restroom'], ['rink', 'rink'], ['escape', 'escape']]) if (need(s, T, id) && Sim.isUnlocked(s, t)) c.push(fits(s, t) || !PLOTS[s.plot + 1] ? Sim.costOf(s, t) : PLOTS[s.plot + 1].cost);
    if (need(s, T, 'plot') && PLOTS[s.plot + 1]) c.push(PLOTS[s.plot + 1].cost);
    if (need(s, T, 'attypes')) { const n = nextType(s); if (n) c.push(n.cost); }
    if (need(s, T, 'cash')) c.push(T.cash - Math.max(0, s.cash - Sim.costOf(s, 'arcade')));
    return c.length ? Math.max(...c) : 0;
  }
  function grow(s, T, res) {
    const cash = s.cash, p = PLOTS[s.plot + 1];
    const guests = s.guests.length, cap = Sim.GUEST_CAP[s.plot];
    if (p && (guests > cap * 0.6 || !fits(s, 'lane') || !anySpot(s) || s.day >= 3) && cash > p.cost + res + 300) return { t: 'plot' }; // a decent player grows the floor as soon as he can (Dec 7 2026)
    const goal = goalBuildCost(s, T);
    if (pendingBig(s, T)) return null;
    const list = ATT.filter(t => Sim.isUnlocked(s, t) && count(s, t) < (PER_TYPE[t] || 2 + s.plot))
      .map(t => ({ t, c: Sim.costOf(s, t), v: value(t) / Sim.costOf(s, t) * (count(s, t) ? 1 : 1.8) * (s.objects.some(o => o.type === t && o.queue.length >= 3) ? 1.5 : 1) }))
      .filter(x => cash >= x.c + res && (!goal || x.c <= Math.max(400, goal * 0.2)))
      .sort((a, b) => b.v - a.v);
    for (const x of list) { const b = build(s, x.t, res); if (b) return b; }
    return null;
  }
  function anySpot(s) { return !!findSpot(s, 'arcade'); }

  function goalAction(s, T, res, saving) {
    const cash = s.cash, spend = (c) => cash > c + res; // goal builds first, then save
    // things to build
    const buildFor = { lanes: 'lane', bumper: 'bumper', laser: 'laser', restroom: 'restroom', rink: 'rink', escape: 'escape' };
    for (const id of Object.keys(buildFor)) {
      if (!need(s, T, id) || !Sim.isUnlocked(s, buildFor[id])) continue;
      if (!fits(s, buildFor[id])) { const nx = PLOTS[s.plot + 1]; if (nx && cash > nx.cost + res) return { t: 'plot' }; continue; } // no room: more land first
      if (spend(Sim.costOf(s, buildFor[id]))) { const b = build(s, buildFor[id]); if (b) return b; }
    }
    if (need(s, T, 'attypes')) {
      const n = nextType(s);
      if (n && n.plot && cash > n.cost + res) return { t: 'plot' };
      if (n && n.type && spend(n.cost)) { const b = build(s, n.type); if (b) return b; }
    }
    if (need(s, T, 'plot')) { const nx = PLOTS[s.plot + 1]; if (nx && cash > nx.cost + res) return { t: 'plot' }; }
    if (need(s, T, 'menu')) {
      for (const t of ['snack', 'pizza', 'soda']) if (!count(s, t) && spend(Sim.costOf(s, t))) { const b = build(s, t); if (b) return b; }
      for (const id of MENU_IDS) if (!s.menu[id] && Sim.servesItem(s, id)) return { t: 'menu', id };
    }
    if (need(s, T, 'staff')) {
      for (const t of ['handyman', 'janitor', 'mascot', 'shoecleaner', 'security', 'ballrunner', 'booker', 'handyman', 'janitor']) if (staffN(s, t) < 2) { const h = hire(s, t); if (h && cash > res) return h; }
    }
    if (need(s, T, 'skilled')) {
      const st = s.staff.filter(q => q.skill < 3).sort((a, b) => b.skill - a.skill)[0];
      if (st && cash > Sim.trainCost(st) + res) return { t: 'train', id: st.id };
    }
    // keep staff from quitting (Staff Meeting has unhappy crews)
    const sad = s.staff.find(q => q.mood < 35 && q.wage < STAFF_DEFS[q.type].wage * 2.5);
    if (sad && cash > res) return { t: 'raise', id: sad.id };
    if (need(s, T, 'tourneys') || (T.rating && s.stats.tourneys < 8)) { const st = Sim.tourneyStatus(s); if (st.ok && cash > 200 + res * 0.5) return { t: 'tourney' }; }
    if (need(s, T, 'owner')) { const st = Sim.ownerStatus(s); if (st.ok && cash > 300) return { t: 'owner', eff: 0.78 }; }
    if (need(s, T, 'parties') && !count(s, 'party') && Sim.isUnlocked(s, 'party') && spend(Sim.costOf(s, 'party'))) { const b = build(s, 'party'); if (b) return b; }
    if (need(s, T, 'prizes')) {
      if (!count(s, 'prizecounter') && Sim.isUnlocked(s, 'prizecounter') && spend(Sim.costOf(s, 'prizecounter'))) { const b = build(s, 'prizecounter'); if (b) return b; }
      if (count(s, 'prizecounter')) for (const id of Sim.PRIZE_IDS) { const r = (s.prizes || {})[id] || { stock: 0 }; if (r.stock < 15 && cash > 300) return { t: 'prize', id }; }
      if (count(s, 'arcade') < 6 && spend(Sim.costOf(s, 'arcade'))) { const b = build(s, 'arcade'); if (b) return b; }
    }
    if (need(s, T, 'cdone') || need(s, T, 'cgreat')) { const c = contractAction(s, res); if (c) return c; }
    if (need(s, T, 'parties')) { const c = contractAction(s, res, 'birthday'); if (c) return c; }
    if (need(s, T, 'adpeak') || need(s, T, 'adearned')) { const a = sponsorAction(s, res); if (a) return a; }
    return null;
  }

  // ---------------------------------------------------------------- contracts: book only what we can host, then deliver
  function contractAction(s, res, only) {
    if (!Sim.contractsOpen(s)) return null;
    const C = Sim.ensureContracts ? (s.contracts || null) : null; if (!C) return null;
    // get what booked events still miss
    for (const c of C.booked) {
      if (c.phase === 'done') continue;
      const st = Sim.reqStatus(s, c); if (st.ready) continue;
      for (const q of st.reqs) {
        if (q.ok) continue; const r = q.r;
        if (r.k === 'ball' && Sim.ballCapacity(s) > Sim.ballsOwned(s) && s.cash > 300) return { t: 'ball', w: r.w, n: 1 };
        if (r.k === 'ball') { const b = build(s, 'ballrack'); if (b) return b; }
        if (r.k === 'shoe') { if (!count(s, 'shoes')) { const b = build(s, 'shoes'); if (b) return b; } else if (Sim.shoeCapacity(s) > Sim.shoesOwned(s) && s.cash > 300) return { t: 'shoe', b: r.b, n: 1 }; else { const b = build(s, 'shoes'); if (b) return b; } }
        if (r.k === 'menu') { if (Sim.servesItem(s, r.id)) return { t: 'menu', id: r.id }; const b = build(s, MENU[r.id].at); if (b) return b; }
        if (r.k === 'obj') { const b = build(s, r.type); if (b) return b; }
        if (r.k === 'staff') { const h = hire(s, r.type); if (h) return h; }
      }
    }
    const strict = !!(sc(s) && sc(s).maxFailed !== undefined); // a map that ends on failed bookings: only book what is ready today
    if (C.booked.filter(c => c.phase !== 'done').length >= (strict ? 2 : 3)) return null;
    // book the best-paying request whose attractions we already own
    const offers = (C.offers || []).filter(o => !only || o.type === only).sort((a, b) => b.pay - a.pay);
    // requests want rental shoes and racks of balls: a Shoe Rental counter and a Ball Rack make most of them possible
    for (const o of offers) for (const r of o.reqs) if (r.k === 'menu' && !Sim.servesItem(s, r.id) && Sim.isUnlocked(s, MENU[r.id].at)) { const b = build(s, MENU[r.id].at, res); if (b) return b; } // a soda machine for "Soda on the menu"
    const shoeGap = (o) => Sim.reqStatus(s, o).reqs.reduce((a, q) => a + (q.r.k === 'shoe' && !q.ok ? q.need - q.have : 0), 0);
    if (offers.some(o => o.reqs.some(r => r.k === 'shoe')) && (!count(s, 'shoes') || (count(s, 'shoes') < 3 && offers.some(o => shoeGap(o) > Sim.shoeCapacity(s) - Sim.shoesOwned(s))))) { const b = build(s, 'shoes', res); if (b) return b; }
    if (offers.some(o => Sim.reqStatus(s, o).reqs.reduce((a, q) => a + (q.r.k === 'ball' && !q.ok ? q.need - q.have : 0), 0) > Sim.ballCapacity(s) - Sim.ballsOwned(s))) { const b = build(s, 'ballrack', res); if (b) return b; }
    // nothing bookable and nothing booked: build what the best affordable request is missing (a party room, mini golf...)
    if (!C.booked.some(c => c.phase !== 'done') && !offers.some(o => Sim.reqStatus(s, o).reqs.every(q => q.r.k !== 'obj' || q.ok))) {
      for (const o of offers) {
        const miss = Sim.reqStatus(s, o).reqs.filter(q => q.r.k === 'obj' && !q.ok);
        if (!miss.every(q => Sim.isUnlocked(s, q.r.type))) continue;
        const cost = miss.reduce((a, q) => a + Sim.costOf(s, q.r.type) * (q.need - q.have), 0);
        if (cost + res < s.cash) { const b = build(s, miss[0].r.type); if (b) return b; }
      }
    }
    for (const o of offers) {
      const st = Sim.reqStatus(s, o); if (st.reqs.some(q => q.r.k === 'obj' && !q.ok)) continue;
      if (strict && !st.ready) { // only what can be made ready now: free rack and shoe space, and the cash to fill it
        let cost = 0, okk = true; const ballRoom = Sim.ballCapacity(s) - Sim.ballsOwned(s), shoeRoom = Sim.shoeCapacity(s) - Sim.shoesOwned(s); let bNeed = 0, sNeed = 0;
        for (const q of st.reqs) { if (q.ok) continue; const m = q.need - q.have; if (q.r.k === 'ball') { bNeed += m; cost += m * Sim.ballCost(q.r.w); } else if (q.r.k === 'shoe') { sNeed += m; cost += m * Sim.SHOE_PAIR_COST; } else if (q.r.k === 'menu') { if (!Sim.servesItem(s, q.r.id)) okk = false; } else okk = false; }
        if (!okk || bNeed > ballRoom || sNeed > shoeRoom || s.cash < cost + res) continue;
      }
      if (st.reqs.some(q => q.r.k === 'staff' && !q.ok)) continue;
      for (let d = s.day + 2; d <= s.day + 6; d++) for (let sl = 0; sl < Sim.CSLOTS.length; sl++) {
        if (C.booked.some(c => c.day === d && (c.slot === sl || c.phase !== 'done' && C.booked.filter(x => x.day === d).length >= 1))) continue;
        return { t: 'book', offer: o.id, day: d, slot: sl };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- sponsors: hire a Lawyer, then sign deals we can keep
  const EASY_CATCH = { closeearly: () => true, mascot: (s) => staffN(s, 'mascot') > 0, plants: (s, p) => count(s, 'plant') >= p.n, neon: (s, p) => count(s, 'neon') >= p.n, rating: (s, p) => s.rating >= p.min + 6, clean: (s) => staffN(s, 'janitor') >= 2, security: (s) => staffN(s, 'security') > 0, nosugar: (s) => !s.menu.candy && !s.menu.soda };
  const SAFE_FINE = { litter: (s) => staffN(s, 'janitor') >= 2, breakage: (s) => staffN(s, 'handyman') >= 2, rating: (s, p) => s.rating > p.min + 8, broke: (s, p) => s.cash > p.n * 3, exclusive: () => false, pigeon: (s) => staffN(s, 'mascot') > 0, queue: () => false, quit: (s) => s.staff.every(q => q.mood > 60), empty: () => false, review1: () => false, prize: (s) => !count(s, 'prizecounter') };
  function sponsorAction(s, res) {
    if (!Sim.adsOpen(s)) return null;
    if (s.stars >= STAFF_DEFS.lawyer.unlock && !staffN(s, 'lawyer')) { const h = hire(s, 'lawyer'); if (h) return h; }
    for (const id of ['mascot', 'janitor', 'handyman']) if (staffN(s, id) < (id === 'mascot' ? 1 : 2)) { const h = hire(s, id); if (h) return h; }
    if (count(s, 'plant') < 4) { const b = build(s, 'plant'); if (b) return b; }
    const A = s.ads; if (!A) return null;
    if (A.active.length >= Sim.adSlots(s)) return null;
    const lawyer = Sim.lawyerOn(s);
    for (const o of A.offers) {
      const C = o.main, ok = EASY_CATCH[C.id]; if (!ok || !ok(s, C.p || {})) continue;
      if (lawyer || o.renewal) { const f = SAFE_FINE[o.fine.id]; if (!f || !f(s, o.fine.p || {})) continue; } // fine print is only read when the player can see it
      return { t: 'sign', offer: o.id };
    }
    return null;
  }

  // ---------------------------------------------------------------- carrying actions out
  function apply(s, a) {
    if (!a || typeof a !== 'object') return { ok: false, reason: 'no action' };
    switch (a.t) {
      case 'run': { const sec = Math.max(0, Math.min(120, +a.sec || 0)); Sim.step(s, sec); return { ok: true }; }
      case 'place': return Sim.place(s, a.type, a.x, a.y);
      case 'sell': return { ok: Sim.sell(s, a.id) };
      case 'hire': return Sim.hire(s, a.type, a.idx);
      case 'plot': return Sim.buyPlot(s);
      case 'price': Sim.setPrice(s, a.id, a.to); return { ok: true };
      case 'ball': return Sim.buyStock(s, 'ball', a.w, a.n || 1);
      case 'shoe': return Sim.buyStock(s, 'shoe', a.b, a.n || 1);
      case 'menu': Sim.setMenu(s, a.id, a.on !== false); return { ok: true };
      case 'prize': return Sim.buyPrize(s, a.id, Sim.PRIZE_LOT);
      case 'auto': Sim.setAuto(s, a.key, { on: a.on !== false }); return { ok: true };
      case 'repair': return Sim.repairManual(s, a.id);
      case 'train': return Sim.trainStaff(s, a.id);
      case 'raise': return Sim.raiseStaff(s, a.id);
      case 'tourney': return Sim.startTournament(s);
      case 'owner': return Sim.playOwnerMatch(s, a.eff);
      case 'book': return Sim.bookContract(s, a.offer, a.day, a.slot);
      case 'sign': return Sim.signAd(s, a.offer);
      case 'restore': return Sim.restore(s, a.id);
      case 'renew': return Sim.renew(s, a.id);
      case 'promo': return Sim.runPromo(s, a.id);
      case 'ask': return Sim.answerAsk(s, a.id);
      case 'policy': return Sim.setPolicy(s, a.key, a.on !== false);
      case 'checkin': return Sim.checkIn(s, a.id, { lane: a.lane, away: !!a.away });
    }
    return { ok: false, reason: 'unknown action ' + a.t };
  }

  // Plays a scenario to the end (win, fail, bankrupt or maxDays). Returns a summary. onDay(s) runs each morning.
  function playScenario(seed, id, opts) {
    opts = opts || {};
    const s = Sim.newGame(seed, id), maxDays = opts.maxDays || ((sc(s) && sc(s).dayLimit) || 40) + 2;
    let actions = 0, fails = 0, lastDay = s.day;
    while (!s.bankrupt && !s.scDone && !s.scFailed && s.day <= maxDays && actions < 40000) {
      const a = decide(s); actions++;
      const r = apply(s, a); if (!r || r.ok === false) fails++;
      s.events.length = 0;
      if (a.t !== 'run' && (!r || r.ok === false)) { apply(s, { t: 'run', sec: 5 }); s.events.length = 0; } // never spin on a refused action
      if (s.day !== lastDay) { lastDay = s.day; if (opts.onDay) opts.onDay(s); }
    }
    const m = sc(s), unmet = m ? m.reqs.filter(r => Sim.goalValue(s, r.id) < r.target).map(r => r.id + ' ' + Sim.goalValue(s, r.id) + '/' + r.target) : [];
    return { id, seed, unmet, won: !!s.scDone, failed: !!s.scFailed, bankrupt: !!s.bankrupt, day: s.day, medal: s.scMedal || null, cash: Math.floor(s.cash), rating: Math.round(s.rating), stars: s.stars, served: s.served, actions, fails, state: s };
  }

  const api = { ACTIONS, decide, apply, targets, findSpot, playScenario, reserve, dailyCost };
  if (isNode) module.exports = api; else root.AutoPlay = api;
})(typeof window !== 'undefined' ? window : globalThis);
