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

  const ACTIONS = ['run', 'place', 'hire', 'plot', 'price', 'ball', 'shoe', 'menu', 'prize', 'auto', 'repair', 'train', 'raise', 'tourney', 'owner', 'book', 'sign', 'sell', 'restore', 'renew', 'promo', 'ask', 'policy', 'checkin', 'coupon', 'report', 'prostock', 'break', 'shift', 'closepost', 'sendhome', 'cell', 'fillholes', 'copyrota', 'swaprota', 'plan', 'answer', 'callin', 'handle', 'tap', 'sitchoose', 'standing', 'movebook', 'assign', 'overtime', 'declinead', 'course', 'upgrade', 'rinkevent', 'music', 'earn', 'cosmic', 'cosmicstart', 'late', 'latecrew'];
  // (Dec 9 2026) the Pool Table and the Long-Drive Bays are optional fun for the player: the scripted player keeps to the
  // attractions the campaign was tuned on, so the campaign numbers do not move because a cheap new toy appeared
  const FZ_NEW = { pool: 1, drive: 1, theater: 1, lounge: 1 }; // (and the Movie Theater, Dec 9 2026; the Lounge, Dec 10 2026, has its own rule: earnAction)
  const ATT = Object.keys(DEFS).filter(t => DEFS[t].kind === 'attraction' && !FZ_NEW[t]);
  const count = (s, t) => Sim.count(s, t);
  const staffN = (s, t) => s.staff.filter(q => q.type === t).length;
  const sc = (s) => (s.scenario && Sim.SCENARIOS[s.scenario]) || null;

  // ---------------------------------------------------------------- what are we aiming at?
  // Every requirement the player is shown: the map's goals (if any) plus the next star's goals.
  function targets(s) {
    const out = {}, put = (id, v) => { out[id] = Math.max(out[id] || 0, v); };
    const m = sc(s); if (m) for (const r of m.reqs) put(r.id, r.target);
    // the next star's goals too (they grow the place), except a payroll target on a map that does not ask for stars
    // (Dec 7 2026: six staff for star 5 on Penny Pinchers, at 1.4x wages, cost the map its own goals)
    const optional = m && m.reqs.length && !m.reqs.some(r => r.id === 'stars');
    const books = mapBooks(s); // (Dec 9 2026) a map of bookings: its own requests are the plan, the next star waits
    const g = Sim.GOALS[s.stars]; if (g && !(optional && books)) for (const r of g.reqs) if (!(optional && r.id === 'staff')) put(r.id, r.target);
    if (out.stars) { const g2 = Sim.GOALS[s.stars]; if (g2 && out.stars > s.stars) for (const r of g2.reqs) put(r.id, r.target); }
    return out;
  }
  const need = (s, T, id) => T[id] !== undefined && Sim.goalValue(s, id) < T[id];
  // Cash that must stay in the till: a few days of running costs, more when a map wants a cash pile.
  function reserve(s) {
    const c = dailyCost(s);
    const L = s.sit && s.sit.loan, loan = L && L.left > 0 && L.due - s.day <= 1 ? L.pay : 0; // the loan payment due tonight or tomorrow (Dec 11 2026)
    return Math.max(300, c * 1.1) + 60 * s.stars + loan; // Dec 7 2026: was 1.5 days + 150 a star, which kept a thin alley from ever investing
  }
  const dailyCost = (s) => Sim.dailyCosts(s).total;
  // A cash goal turns the player thrifty: after the first third of the map (or once only money is missing),
  // growth stops and only upkeep and goal builds are bought.
  const mapBooks = (s) => { const m = sc(s); return !!(m && (m.chain || m.special || m.pool || (m.reqs.some(r => ['cdone', 'cgreat', 'ckinds'].includes(r.id)) && !m.reqs.some(r => r.id === 'cash')))); };
  function savingUp(s, T) {
    if (!need(s, T, 'cash')) return false;
    if (mapBooks(s) && !sc(s).reqs.some(r => r.id === 'cash' || r.id === 'stars')) return false;
    const m = sc(s), lim = (m && m.dayLimit) || 40;
    const other = Object.keys(T).filter(id => id !== 'cash' && need(s, T, id));
    const onlyMoney = other.every(id => ['rating', 'rdays', 'served', 'regs', 'loyal', 'prizes', 'parties', 'profit', 'stars', 'tourneys', 'owner', 'cdone', 'cgreat', 'adpeak', 'adearned', 'skilled', 'bracket', 'pkinds', 'ckinds', 'pstreak', 'special'].includes(id));
    return onlyMoney || s.day > lim * 0.4;
  }

  // Cash goal in reach only by saving? (net takings over the last 3 days, times the days left, against what is missing)
  function frugal(s, T) {
    if (!need(s, T, 'cash')) return false;
    if (mapBooks(s) && !sc(s).reqs.some(r => r.id === 'cash' || r.id === 'stars')) return false; // (Dec 9 2026) a map of bookings and no cash goal: the next star's cash pile is optional, its bookings are not
    const m = sc(s), left = Math.max(1, ((m && m.dayLimit) || 40) - s.day), h = (s.hist || []).slice(-3);
    const net = h.length ? h.reduce((a, x) => a + x.net, 0) / h.length : 0, gap = T.cash - s.cash;
    const mine = m ? m.reqs.map(r => r.id) : Object.keys(T); // the map's own goals; the next star's are optional on a map that does not ask for stars
    const other = mine.filter(id => id !== 'cash' && need(s, T, id) && !['rating', 'rdays', 'served', 'regs', 'loyal', 'prizes', 'parties', 'profit', 'stars', 'tourneys', 'owner', 'cdone', 'cgreat', 'adpeak', 'adearned', 'skilled', 'records', 'bracket', 'pkinds', 'ckinds', 'pstreak', 'special'].includes(id));
    if (other.length || (mine.includes('stars') && need(s, T, 'stars'))) return false; // a goal build (or a star) is still missing: get it first
    return net <= 0 ? s.day > ((m && m.dayLimit) || 40) * 0.5 : net * left < gap * 1.4;
  }
  // ---------------------------------------------------------------- placement
  // Big attractions go toward the back wall, amenities toward the door, decor fills gaps. Leaves a one-tile aisle
  // around everything when it can, so later builds still fit.
  function findSpot(s, type) {
    const d = DEFS[type], p = PLOTS[s.plot], W = Sim.W, g = gridOf(s);
    const front = ['snack', 'pizza', 'soda', 'restroom', 'giftshop', 'proshop', 'prizecounter', 'shoes', 'sanitizer'].includes(type);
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
    const nx = PLOTS[s.plot + 1]; return list.length && nx ? { plot: true, cost: Sim.plotCost(s, s.plot + 1) } : null;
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
  function hire(s, type, force) {
    if (s.stars < STAFF_DEFS[type].unlock || staffN(s, type) >= 4) return null;
    const i = bestCand(s, type); if (i < 0) return null;
    if (s.cash < s.cands[type][i].wage * 4) return null;
    // a new wage only when the till can carry it: yesterday's takings cover the running costs plus this wage, or there is
    // a good cushion (Dec 7 2026: two hires on a thin day sent the early alley into a broken, unpaid spiral)
    const w = s.cands[type][i].wage * ((s.mods && s.mods.wage) || 1), inc = s.lastReport ? s.lastReport.income : 0;
    if (!force && inc - dailyCost(s) - w < Math.max(80, inc * 0.3) && s.cash < reserve(s) + w * 10) return null;
    return { t: 'hire', type, idx: i, shift: shiftFor(s, type) };
  }
  // shifts (Dec 7 2026): a new hire takes the half of the day the job is thinnest on (mornings first)
  function shiftFor(s, type) {
    const mine = s.staff.filter(q => q.type === type), am = mine.filter(q => q.shift !== 'pm').length, pm = mine.filter(q => q.shift !== 'am').length;
    if (!mine.length && ['handyman', 'janitor', 'security', 'clerk'].includes(type)) return 'all'; // the first one works doubles until a second is hired (then mornings)
    if (mine.length === 1 && mine[0].shift === 'all') return 'pm';
    return pm < am ? 'pm' : 'am';
  }
  // Staff care (Dec 7 2026): replace whoever quit, calm the stressed (a raise once warned, a break at a quiet moment),
  // a Staff Room once there is a crew, and cover the other half of the day for the floor jobs that matter
  function staffCare(s, res, hold) {
    for (const v of (s.vacant || [])) { if (s.staff.filter(q => q.type === v.type).length >= 4) return { t: 'closepost', type: v.type };
      const h = hire(s, v.type, s.cash > res); if (h) return h; }
    for (const q of s.staff) if (q.shift === 'all' && !Sim.OFFICE[q.type] && s.staff.some(x => x !== q && x.type === q.type && x.shift !== 'all')) { const o = s.staff.find(x => x !== q && x.type === q.type && x.shift !== 'all'); return { t: 'shift', id: q.id, to: o.shift === 'pm' ? 'am' : 'pm' }; } // two now: split the day
    for (const q of s.staff) if (q.warned && q.wage < STAFF_DEFS[q.type].wage * 3 && s.cash > res + 100) return { t: 'raise', id: q.id };
    { const q = Sim.sendHomeHint(s); // a quiet spell: send the most stressed home early, if someone else covers the post, the shift is nearly over, or he is warned (Andy, Dec 7 2026)
      if (q) { const left = (q.shift === 'am' ? Sim.SHIFTS.am.to : 1) * Sim.DAY_LENGTH - s.dayTime;
        if ((Sim.dutyStaff(s, q.type).length > 1 || left < 30 || q.warned) && !(Sim.lateTonight && Sim.lateTonight(s) && Object.values(Sim.lateTonight(s).crew || {}).includes(q.id))) return { t: 'sendhome', id: q.id }; } } // never tonight's late crew (Dec 12 2026)
    for (const q of s.staff) if (!q.off && !Sim.OFFICE[q.type] && (q.stress || 0) >= 60 && (q.brkDue || 0) > 15) {
      if (q.type === 'clerk' && q.desk && Sim.deskLine(s, q.desk).length >= 2) continue; // not with a line at the desk
      return { t: 'tap', kind: 'staff', id: q.id, opt: 'break' };
    }
    if (s.staff.length >= 3 && !count(s, 'staffroom') && !hold) { const b = build(s, 'staffroom', res); if (b) return b; }
    for (const type of ['handyman', 'janitor', 'security']) {
      const mine = s.staff.filter(q => q.type === type); if (!mine.length || mine.length >= 4) continue;
      const am = mine.some(q => q.shift !== 'pm'), pm = mine.some(q => q.shift !== 'am');
      const net = s.lastReport ? s.lastReport.net : 0, w = mine[0].wage * ((s.mods && s.mods.wage) || 1);
      const offDay = mine.length === 1 && (mine[0].daysOff || []).length; // one worker: nobody on his days off either
      if ((!(am && pm) || offDay) && s.day >= 3 && s.objects.filter(o => DEFS[o.type].kind === 'attraction').length >= 4 && /* a two-lane alley does not need a second shift yet (Dec 7 2026) */ (net > w * 0.6 || s.cash > res + w * 8) && s.cash > res + 150 + w * 3) { const h = hire(s, type, true); if (h) return h; }
    }
    return null;
  }

  // ---------------------------------------------------------------- reading the floor (Dec 7 2026)
  // How full the place is: the share of open attractions in use or with a line (what the player sees at a glance).
  function busyShare(s) {
    let n = 0, b = 0;
    for (const o of s.objects) { if (DEFS[o.type].kind !== 'attraction' || o.closed || o.broken) continue; n++; if (o.users.length || o.queue.length || o.anim) b++; }
    return n ? b / n : 0;
  }
  // The Front Desk: check the next party in on Coach Spare's lane. Only when a person runs the desk (s.humanDesk, as in
  // the real game); with no human the sim's own desk does it.
  function deskAction(s) {
    if (!s.humanDesk) return null;
    // a clerk once there is a cushion or parties start walking out (until then the player checks in)
    if (Sim.clerkUnlocked(s) && !staffN(s, 'clerk') && (s.cash > reserve(s) + 2500 || ((s.lastReport && s.lastReport.deskLost) || 0) > 0)) { const h = hire(s, 'clerk'); if (h) return h; }
    let head = Sim.deskHead(s, false);
    if (!head) for (const o of s.objects) if (o.type === 'desk' && Sim.deskLine(s, o.id).length >= 3) { head = Sim.deskLine(s, o.id)[1] || null; if (head) break; } // the clerk is busy and the line is long: help out
    if (!head) return null;
    const inf = Sim.deskInfo(s, head);
    return { t: 'tap', kind: 'obj', id: head.desk, opt: { lane: inf.suggest || 0, entry: head.id } }; // the same tap on the desk a player makes
  }
  // A coupon day when the place is quiet and buzz is fading (more guests, budget ones), not while saving for a cash goal.
  function couponAction(s, T, saving) {
    if (s.day < 3 || (saving && !need(s, T, 'served')) || (s.buzz || 0) >= 50) return null;
    if (s.day % 4 !== 2 || (s.coupons || []).some(c => c.day > s.day)) return null; // at most one every four days (past coupon days drop off the list)
    if (s.rivalCoupon === s.day + 1) return null; // not against MegaBowl's own coupon day
    return { t: 'coupon', day: s.day + 1, pct: Sim.COUPON.pct };
  }
  // Marge's empire (Dec 7 2026): report her stand once it is a food truck or a shop; once she sells, open a Pro Shop,
  // keep it stocked and staffed and price it just under the usual to win her customers back
  function margeAction(s, res, hold) {
    const M = s.marge; if (!M || !M.stage) return null;
    if (M.stage >= 2 && !Sim.margeShut(s) && s.cash > res + Sim.EMPIRE.reportCost) return { t: 'report' };
    const ps = s.objects.find(o => o.type === 'proshop');
    if (!ps) { if (!hold && Sim.isUnlocked(s, 'proshop') && s.cash > Sim.costOf(s, 'proshop') + res + 300) { const b = build(s, 'proshop', res); if (b) return b; } return null; }
    if (!s.staff.some(q => q.type === 'clerk' || q.type === 'server')) { const h = hire(s, 'server', true); if (h) return h; }
    if (Sim.proS(s).stock < 6 && s.cash > res + Sim.PROSHOP.item * Sim.PROSHOP.lot) return { t: 'prostock', n: Sim.PROSHOP.lot };
    const want = Math.round(DEFS.proshop.price * 0.87); if (ps.price !== want) return { t: 'price', id: ps.id, to: want };
    return null;
  }
  const deskSpray = (s) => count(s, 'desk') * Sim.DESK.spray + 1e-9;
  // Staff where the trouble is: more handymen when things keep breaking, more janitors when the floor is a mess.
  function troubleStaff(s, res) {
    if (s.cash < res) return null;
    const broken = s.objects.filter(o => o.broken && !o.closed).length, atts = s.objects.filter(o => DEFS[o.type].kind === 'attraction').length;
    if (broken >= 2 && staffN(s, 'handyman') < Math.min(4, 2 * (1 + Math.floor(atts / 5)))) { const h = hire(s, 'handyman'); if (h) return h; }
    if (s.litter.length > 14 && staffN(s, 'janitor') < Math.min(4, staffN(s, 'janitor') ? 2 * Math.floor(s.guests.length / 40) : 1)) { const h = hire(s, 'janitor'); if (h) return h; }
    return null;
  }

  // ---------------------------------------------------------------- waiting guest problems and the calendar (Dec 7 2026)
  // A sensible owner: the choice that keeps guests happy when the till allows it, the free one otherwise; Security for a
  // suspicious guest when a guard is on, a straight question for Marge (she is always guilty), a watchful eye for a stranger.
  const PROB_PREF = { lostchild: ['search', 'announce'], manager: ['free', 'refund', 'firm'], dispute: ['comp', 'first'], spill: ['janitor', 'close'], cake: ['rush', 'extend'], suspicious: ['security', 'confront', 'watch'], stuck: ['fix', 'photo'], vip: ['clear', 'wait'] };
  // saving for a cash goal, the free or cheap choice that still deals with it (a good player watches the target)
  const PROB_THRIFT = { lostchild: ['search', 'announce'], manager: ['refund', 'firm'], dispute: ['first'], spill: ['janitor', 'close'], cake: ['extend', 'rush'], suspicious: ['security', 'confront', 'watch'], stuck: ['fix', 'photo'], vip: ['clear', 'wait'] };
  function problemAction(s, res, thrift) {
    const P = (s.problems || []).slice().sort((a, b) => a.due - b.due); if (!P.length) return null;
    for (const p of P) {
      const ch = Sim.probChoices(s, p).filter(c => c.ok), pref = (thrift ? PROB_THRIFT : PROB_PREF)[p.kind] || [];
      for (const k of pref) { const c = ch.find(x => x.k === k); if (!c) continue;
        if (c.cost && s.cash < res + c.cost && pref.indexOf(k) < pref.length - 1) continue; // short of money: the cheaper choice
        if (k === 'confront' && !p.v.marge) continue; // never accuse a stranger
        return { t: 'tap', kind: 'problem', id: p.id, opt: k }; } // a long-press pick at the problem (tap to fix, Dec 7 2026)
    }
    return null;
  }
  function calendarAction(s, res, saving) {
    // a sick call leaves a hole: call someone in (when the till allows the 1.5x pay)
    const opts = Sim.callInOptions(s), sickCall = opts.find(o => o.sick); if (sickCall && s.cash > res + sickCall.pay) return { t: 'callin', id: sickCall.id, half: sickCall.half };
    // nobody to fix things this half while they keep breaking: call a handyman in (cheaper than $75 call-outs); same for the desk with a line
    const now = s.dayTime / Sim.DAY_LENGTH >= Sim.SHIFTS.pm.from ? 1 : 0, worn = s.objects.filter(o => DEFS[o.type].kind === 'attraction' && !o.closed && (o.broken || o.cond < 35)).length;
    const hc = opts.find(o => o.type === 'handyman' && o.half === now); if (hc && worn >= 2 && s.cash > res + hc.pay) return { t: 'callin', id: hc.id, half: hc.half };
    const cc = opts.find(o => o.type === 'clerk' && o.half === now); if (cc && s.humanDesk && s.objects.some(o => o.type === 'desk' && Sim.deskLine(s, o.id).length >= 3) && s.cash > res + cc.pay) return { t: 'callin', id: cc.id, half: cc.half };
    // requests: yes when nobody else is left short (or the worker badly needs the day off), no otherwise
    for (const r of (s.requests || [])) { const st = s.staff.find(q => q.id === r.staff); if (!st) continue;
      const holes = Sim.requestHoles(s, r), stressed = (st.stress || 0) >= 40;
      // a day off: yes when nobody is left short, or when the worker is stressed (40+); a swap only without a hole; a double while calm
      // (Dec 9 2026) a double that runs past 40 h is overtime: yes only for someone who wants more than 40 h a week
      const yes = r.kind === 'double' ? (st.stress || 0) < 50 && Sim.halvesOf(st.rota) < 8 && (!Sim.requestOT(s, r) || Sim.ensureWant(st) > Sim.HOURS.otOver) : r.kind === 'dayoff' ? !holes || stressed : !holes;
      return { t: 'answer', id: r.id, yes }; }
    // holes in the week that the crew can cover without doubles or a 7th shift: fill them
    // (up to 6 shifts a week each and no doubles: a hole stresses everyone else, which costs more than the wage)
    const mx = saving ? 5 : 6;
    if (s.day >= 2 && Sim.calHoles(s).length && Sim.fillHoles(s, { max: mx, doubles: 0, dry: true }).filled) return { t: 'fillholes', max: mx, doubles: 0 };
    // (Dec 9 2026) a hole today or tomorrow that only overtime covers: ask someone calm, when the till can take 1.5x pay
    if (s.day >= 2 && !saving) for (const h of Sim.calHoles(s, 2)) { const o = Sim.otOffer(s, h.day, h.half, h.type), q = o && s.staff.find(x => x.id === o.id);
      if (o && q && (q.stress || 0) < 40 && !Sim.weekPlan(s, q).ot && s.cash > res + o.cost * 3) return { t: 'overtime', id: o.id, day: o.day, half: o.half }; }
    return null;
  }

  // ---------------------------------------------------------------- the decision
  function decide(s) {
    if (s.bankrupt || s.scDone || s.scFailed) return { t: 'run', sec: 10 };
    const T = targets(s), cash = s.cash, res = reserve(s), saving = savingUp(s, T);
    const lanes = count(s, 'lane'), atts = s.objects.filter(o => DEFS[o.type].kind === 'attraction').length;
    const A = s.auto || {};

    // 1. switch on the automation a seasoned player uses from the start (Data > Auto)
    for (const k of ['balls', 'shoes', 'prizes']) if (A[k] && !A[k].on) return { t: 'auto', key: k };
    // Auto Repair pays $75 a call-out: worth it with no handyman, a money pit once handymen do the same work for a wage
    const handy = staffN(s, 'handyman') > 0;
    if (A.repair && !A.repair.on && s.stars >= 1 && !handy) return { t: 'auto', key: 'repair' };
    if (A.repair && A.repair.on && handy) return { t: 'auto', key: 'repair', on: false };

    // 2. first things first: a lane, then the basics guests ask for
    if (!lanes && !atts) { const b = build(s, 'lane', 0) || build(s, 'arcade', 0); if (b) return b; }
    // decline and chaos (Dec 7 2026): an attentive player reopens what closed, answers event requests, keeps the buzz up,
    // replaces worn-out equipment and stops the thieving
    // the Front Desk (Dec 7 2026): with a person at the controls (as in the real game), check the next party in at once,
    // on Coach Spare's lane; once a Desk Clerk is hired, still jump in when the line backs up
    const dk = deskAction(s); if (dk) return dk;
    { const k = sitAction(s, res); if (k) return k; } // starting situations (Dec 11 2026)
    // the lane schedule (Dec 8 2026): a booked party due on a lane that broke goes to the next free lane at once
    for (const b of Sim.stuckBookings(s)) { const f = Sim.bookingFix(s, b); if (f && (f.lane !== b.lane || Math.abs(f.from - b.from) > 0.01)) return { t: 'movebook', id: b.id, lane: f.lane, from: f.from }; }
    // (Standing orders, Dec 7 2026: the scripted player answers every problem itself as soon as it can. Tried with orders
    // for lost children and spills it won 39-46 of 54 campaign runs against 50 without them, so it sets none; the
    // 'standing' action is there for replays and tests.)
    { const k = problemAction(s, res, savingUp(s, T)); if (k) return k; } // guests' problems wait for the player (Dec 7 2026)
    { const k = !s.staff.some(q => q.warned) && calendarAction(s, res, savingUp(s, T)); if (k) return k; } // requests, sick calls and holes in the week (Dec 7 2026); a warned worker's raise comes first
    { const k = staffCare(s, res, pendingBig(s, T) && cash < goalBuildCost(s, T) + res); if (k) return k; }
    for (const o of s.objects) if (o.closed && cash >= Sim.restoreCost(o) + 150) return { t: 'tap', kind: 'obj', id: o.id, opt: 'restore' };
    for (const d of (s.decos || [])) if (d.ask && !d.ask.done && !d.ask.missed && cash >= d.ask.cost + 200) return { t: 'ask', id: d.id };
    // assigned jobs (Dec 9 2026): what breaks near closing with no handyman on the floor goes on a handyman's list for his
    // next shift (he does it first thing, before his rounds) instead of a $75 call-out for the last minutes of the day
    const queued = (id) => s.staff.some(q => Sim.jobsOf(q).some(j => j.k === 'repair' && j.target === id));
    if (handy && s.dayTime >= Sim.DAY_LENGTH * 0.85 && !Sim.dutyStaff(s, 'handyman').length) for (const o of s.objects) if (o.broken && !o.closed && DEFS[o.type].kind !== 'decor' && !queued(o.id)) { const j = Sim.jobFor(s, { kind: 'obj', id: o.id }), c = j && Sim.jobCands(s, j)[0]; if (c) return { t: 'assign', staff: c.id, job: j }; }
    for (const o of s.objects) if (o.broken && !o.closed && DEFS[o.type].kind !== 'decor' && !s.staff.some(q => q.type === 'handyman' && q.target === o.id) && !queued(o.id) && cash >= Sim.repCost(o)) return { t: 'tap', kind: 'obj', id: o.id, opt: 'pay' };
    // no handyman on the floor right now (a break, off shift, a day off): fix worn attractions by hand before they break (Dec 7 2026)
    if (s.staff.some(q => q.type === 'handyman') && !Sim.dutyStaff(s, 'handyman').length && cash >= res + 300) for (const o of s.objects) if (!o.broken && !o.closed && DEFS[o.type].kind === 'attraction' && o.cond < 20 && Sim.maxCond(o) > o.cond + 20) return { t: 'tap', kind: 'obj', id: o.id, opt: 'pay' };
    { const k = troubleStaff(s, res); if (k) return k; } // a mess or a pile of breakdowns costs more than a wage, even while saving
    // saving for a cash goal: once the days left at today's takings only just cover what is missing, stop spending on
    // anything but repairs, reopening and the event asks above (a good player watches the target, not just the floor)
    if (frugal(s, T)) {
      const g = goalAction(s, T, res, true); if (g && ((g.t !== 'place' && g.t !== 'plot') || g.forMap)) return g; /* (Dec 9 2026) a build a map request needs still goes ahead */ // tournaments, bookings, Big Lou, training still go ahead
      if ((s.buzz || 0) < 45 && s.day >= 2) for (const id of ['promo', 'theme']) if ((id === 'promo' || (s.buzz || 0) < 25) && Sim.promoStatus(s, id).ok && cash >= Sim.PROMOS[id].cost + res) return { t: 'promo', id }; // the buzz still brings the takings
      if (lanes && Sim.ballsOwned(s) < lanes + 2 && cash > res) { const w = [10, 12, 8, 14].find(x => !(s.inv.balls[x] > 0)) || 12; return { t: 'ball', w, n: 1 }; }
      return { t: 'run', sec: 10 };
    }
    // saving up for a goal build (a bumper arena, laser tag...): small spending waits unless it is urgent
    const hold = pendingBig(s, T) && cash < goalBuildCost(s, T) + res;
    // keep the buzz up (it brings the guests): a Theme Night or Flyers when it sags, and a coupon day when the place has room
    if ((s.buzz || 0) < (hold ? 30 : 58) && s.day >= 2) { for (const id of ['theme', 'promo']) if (Sim.promoStatus(s, id).ok && cash >= Sim.PROMOS[id].cost + res) return { t: 'promo', id }; }
    const busy = busyShare(s);
    if (busy < 0.6 && s.guests.length < Sim.GUEST_CAP[s.plot] * 0.6) { const cp = couponAction(s, T, saving); if (cp) return cp; }
    // theft: a shoe deposit as soon as things go missing, then lockers, cameras and a guard
    if ((s.lastTheft || 0) >= 1 && !(s.policy && s.policy.deposit)) return { t: 'policy', key: 'deposit', on: true };
    if ((s.lastTheft || 0) >= 2 && count(s, 'locker') < 1 && cash > res + 400) { const b = build(s, 'locker', res); if (b) return b; }
    if ((s.lastTheft || 0) >= (hold ? 4 : 2) && count(s, 'camera') < 2 && cash > res + 300) { const b = build(s, 'camera', res); if (b) return b; }
    if (!hold && s.stars >= STAFF_DEFS.security.unlock && staffN(s, 'security') < 1 + (s.guests.length > 60 ? 2 : 0) && ((s.lastTheft || 0) >= 2 || s.guests.length > 40) && cash > res + 300) { const h = hire(s, 'security'); if (h) return h; }
    { const k = margeAction(s, res, hold); if (k) return k; }
    // worn-out equipment: replace it once repairs cannot get it near new (sooner when the till is full)
    for (const o of s.objects) if (!o.closed && DEFS[o.type].kind === 'attraction' && (Sim.maxCond(o) < (hold ? 60 : 70) || (Sim.maxCond(o) < 85 && !saving && !hold && cash > res + Sim.renewCost(o) * 4)) && cash >= Sim.renewCost(o) + res + 300) return { t: 'renew', id: o.id };
    for (const t of ['snack', 'pizza', 'soda']) if (count(s, t) && !MENU_IDS.some(id => s.menu[id] && MENU[id].at === t)) { const id = MENU_IDS.find(m => MENU[m].at === t); return { t: 'menu', id }; }
    const guests = s.guests.length;
    // the opening keeps about $250 back for repairs (Dec 7 2026: two broken lanes and no $75 for the fix is a dead alley)
    if (!count(s, 'restroom') && atts >= 1) { const b = build(s, 'restroom', 250); if (b) return b; }
    if (!count(s, 'snack') && atts >= 1) { const b = build(s, 'snack', 250); if (b) return b; }
    if (need(s, T, 'lanes') && lanes < 2) { const b = build(s, 'lane', 250); if (b) return b; }
    if (lanes && Sim.lanesCovered(s) < 1) { const b = build(s, 'ballreturn', 250); if (b) return b; }
    if (lanes) {
      const owned = Sim.ballsOwned(s), cap = Sim.ballCapacity(s);
      if (owned < Math.min(cap, lanes * 2 + 2) && cash > 400) { const w = [10, 12, 8, 14, 6, 16].find(x => (s.inv.balls[x] || 0) <= Math.min(...Sim.BALL_WEIGHTS.map(y => s.inv.balls[y] || 0))) || 12; return { t: 'ball', w, n: 1 }; }
      if (owned < lanes * 2 + 1 && owned >= cap && cash > res) { const b = build(s, 'ballrack', res); if (b) return b; }
      if (Sim.shoesOn(s)) { // shoes are kept at the Front Desk (Dec 7 2026)
        const capS = Sim.shoeCapacity(s) - Sim.shoesOwned(s);
        if (capS > 0 && cash > 400) for (const b of ['s10', 's8', 'y', 's12', 's6']) if (Sim.cleanShoes(s, b) < 2) return { t: 'shoe', b, n: 1 };
        let dirty = 0; for (const b of Sim.SHOE_BUCKETS) dirty += ((s.inv.dirty || {})[b.id] || 0);
        if (dirty >= 4 && Sim.cleanRate(s) <= deskSpray(s)) { const h = build(s, 'sanitizer', 100) || (staffN(s, 'shoecleaner') < 2 ? hire(s, 'shoecleaner') : null); if (h) return h; } // the desk's own spray falls behind
        if (capS <= 0 && lanes >= 3 && count(s, 'shoes') < Math.ceil(lanes / 3) && cash > res + 300) { const b = build(s, 'shoes', res); if (b) return b; } // full shelves: Shoe Racks
      }
    }
    if (!staffN(s, 'handyman') && (atts >= 6 || s.stats.breakdowns >= 5) && cash > res) { const h = hire(s, 'handyman'); if (h) return h; }
    if (!staffN(s, 'janitor') && (s.litter.length > 9 || atts >= 7) && cash > res) { const h = hire(s, 'janitor'); if (h) return h; }

    // prices (Dec 7 2026, prices matter): a game with a line, or a building near its guest limit, can charge near the
    // grown-ups' fair price (1.25x; adults balk past 1.3x); one standing idle goes back to the usual price, so kids and teens (fair at 1.05x and 1.15x) still
    // play and the Value chip brings more people in. Only moves a price that is clearly off, so it does not fiddle all day.
    const cheapDeal = s.ads && s.ads.active.some(d => d.main && d.main.id === 'cheap');
    if (!cheapDeal) {
      const kidsy = ((s.mods && s.mods.kids) || 0) >= 0.15, full = s.guests.length >= Sim.GUEST_CAP[s.plot] * 0.75; // a full building: more guests cannot get in anyway
      for (const o of s.objects) {
        const d = DEFS[o.type]; if (!(d.price > 0) || d.kind === 'restroom' || o.closed || o.type === 'proshop') continue; // the Pro Shop is priced against Marge (margeAction)
        const idle = !o.queue.length && !o.users.length && !o.anim, r = o.price / d.price;
        const r2 = d.kind === 'snack' ? (kidsy ? 1.15 : 1.25) : o.queue.length >= 2 ? // hungry guests do not haggle over a pretzel
          (kidsy ? 1.12 : 1.25) : full ? Math.max(r, kidsy ? 1.12 : 1.25) : idle && o.uses >= 3 ? 1 : r;
        const want = Math.max(1, Math.floor(d.price * Math.min(1.25, r2) + 0.25));
        if (Math.abs(o.price - want) >= Math.max(1, d.price * 0.09)) return { t: 'price', id: o.id, to: want };
      }
    }
    { const c = cosmicAction(s) || startAction(s) || lateAction(s, res); if (c) return c; } // the cosmic price, when it starts, late nights (Dec 12 2026)

    { const k = earnAction(s, T, res, hold, saving); if (k) return k; } // more ways to earn (Dec 10 2026)
    // more floor first once the place is running (Dec 7 2026: a decent player expands early; plots are paced for it)
    { const p = PLOTS[s.plot + 1]; if (p && s.day >= 3 && lanes >= 2 && cash > Sim.plotCost(s, s.plot + 1) + res) return { t: 'plot' }; }
    // 3. the map's and the next star's goals, one at a time
    const g = goalAction(s, T, res, saving); if (g) return g;

    // 4. keep the place running well as it grows
    if (!saving || cash > (T.cash || 0) + 3000) {
      const k = upkeep(s, T, res); if (k) return k;
      if (cash > res + 150) { const k2 = grow(s, T, res); if (k2) return k2; }
    }
    return { t: 'run', sec: 10 };
  }

  // More ways to earn (Dec 10 2026). The scripted player takes a new earner when its catch is one it can carry, as a
  // careful owner would: memberships once the rating is steady (they drift away when it sags), the Party Room after
  // hours once a janitor sweeps up the morning after, scoreboard ads only with rating to spare (every bowler likes the
  // game a little less), a Bowling Coach on a busy alley with beginners, and a Lounge (plus an evening Bartender) only
  // with a cushion and room on the floor, never while saving for a goal.
  function earnAction(s, T, res, hold, saving) {
    const cash = s.cash, lanes = count(s, 'lane'), rt = s.rating, want = T.rating || 0, inc = s.lastReport ? s.lastReport.income : 0;
    if (!Sim.earnOn(s, 'members') && Sim.earnStatus(s, 'members').ok && lanes >= 3 && rt >= Math.max(55, want - 2) && s.day >= 2) return { t: 'earn', key: 'members', on: true };
    const m = sc(s), partyMap = m && (m.reqs.some(r => ['pkinds', 'pstreak', 'parties', 'special', 'ckinds', 'cdone', 'cgreat', 'bracket'].includes(r.id)) || (m.mods && m.mods.offerBias)); // a map of bookings needs its evenings
    if (!Sim.earnOn(s, 'after') && !partyMap && Sim.earnStatus(s, 'after').ok && staffN(s, 'janitor')) return { t: 'earn', key: 'after', on: true };
    if (!Sim.earnOn(s, 'ads') && Sim.earnStatus(s, 'ads').ok && rt >= Math.max(60, want + 8)) return { t: 'earn', key: 'ads', on: true };
    if (Sim.earnOn(s, 'ads') && want && rt < want + 3) return { t: 'earn', key: 'ads', on: false }; // the rating goal comes first
    if (hold || saving) return null;
    const kids = s.guests.filter(g => g.kind === 'kid').length;
    if (!staffN(s, 'coach') && lanes >= 2 && kids >= 3 && inc > 500 && cash > res + 600) { const h = hire(s, 'coach'); if (h) return h; }
    if (!count(s, 'scoreboard') && Sim.isUnlocked(s, 'scoreboard') && lanes >= 2 && s.day >= 3 && rt >= Math.max(60, want + 8) && cash > Sim.costOf(s, 'scoreboard') + res + 400) { const b = build(s, 'scoreboard', res + 400); if (b) return b; } // for the ads
    if (!count(s, 'lounge') && Sim.isUnlocked(s, 'lounge') && lanes >= 4 && s.day >= 3 && inc > 900 && cash > Sim.costOf(s, 'lounge') + res + 1500) { const b = build(s, 'lounge', res + 1500); if (b) return b; }
    if (count(s, 'lounge') && !staffN(s, 'bartender') && cash > res + 300) { const h = hire(s, 'bartender', true); if (h) return Object.assign(h, { shift: 'pm' }); }
    return null;
  }

  function upkeep(s, T, res) {
    const cash = s.cash, guests = s.guests.length, atts = s.objects.filter(o => DEFS[o.type].kind === 'attraction').length, cap = Sim.GUEST_CAP[s.plot];
    if (cash < res) return null;
    const rest = count(s, 'restroom'), food = count(s, 'snack') + count(s, 'pizza') * 1.5 + count(s, 'soda') * 0.5;
    const needy = s.guests.filter(q => q.bladder < 25).length, hungry = s.guests.filter(q => q.hunger < 30).length;
    if (((needy > 3 && rest < 1 + guests / 18) || rest < cap / 30) && rest < 6) { const b = build(s, 'restroom'); if (b) return b; }
    if (hungry > Math.max(4, guests * 0.25) && food < 1 + guests / 12 && food < 8) { const b = (Sim.isUnlocked(s, 'pizza') && count(s, 'pizza') < count(s, 'snack') ? build(s, 'pizza') : null) || build(s, 'snack') || (count(s, 'soda') < 2 ? build(s, 'soda') : null); if (b) return b; }
    if (staffN(s, 'handyman') < Math.min(4, 2 * Math.ceil(atts / 8))) { const h = hire(s, 'handyman', atts >= 10); if (h) return h; } // shifts (Dec 7 2026): two half-shift handymen cover the day; a handyman ($45 a day) is cheaper than the $75 call-outs Auto Repair pays for a busy floor
    if (staffN(s, 'janitor') < Math.min(4, 2 * Math.ceil(guests / 40)) && s.litter.length > 10) { const h = hire(s, 'janitor'); if (h) return h; }
    if (s.stars >= 2 && !staffN(s, 'security') && guests > 30) { const h = hire(s, 'security'); if (h) return h; }
    if (pendingBig(s, T)) return null;
    if (cash > res + 300 && count(s, 'bin') < Math.min(8, 1 + Math.floor(atts / 3))) { const b = build(s, 'bin', res); if (b) return b; }
    if (cash > res + 400 && count(s, 'bench') < Math.min(8, Math.floor(atts / 3))) { const b = build(s, 'bench', res); if (b) return b; }
    if (cash > res + 400 && count(s, 'plant') < Math.min(8, Math.floor(atts / 3))) { const b = build(s, 'plant', res); if (b) return b; }
    if (Sim.isUnlocked(s, 'neon') && count(s, 'neon') < 3 && cash > res + 800) { const b = build(s, 'neon'); if (b) return b; }
    if (Sim.isUnlocked(s, 'fountain') && count(s, 'fountain') < 2 && cash > res + 1200) { const b = build(s, 'fountain'); if (b) return b; }
    if (Sim.shoesOn(s) && count(s, 'lane') >= 3 && Sim.cleanRate(s) <= deskSpray(s) && cash > res + 600) { const b = build(s, 'sanitizer') || (staffN(s, 'shoecleaner') < 2 ? hire(s, 'shoecleaner') : null); if (b) return b; }
    if (!staffN(s, 'mascot') && s.stars >= 1 && guests > 15 && cash > res + 600) { const h = hire(s, 'mascot'); if (h) return h; }
    // menu variety once the counters exist (each item costs a small daily fee)
    if (s.stars >= 1) for (const id of MENU_IDS) if (!s.menu[id] && Sim.servesItem(s, id) && cash > res + 400 && (need(s, T, 'menu') || ['pretzel', 'hotdog', 'slice', 'soda'].includes(id))) return { t: 'menu', id };
    // a prize counter pays for itself once there are ticket games
    if (Sim.isUnlocked(s, 'prizecounter') && !count(s, 'prizecounter') && ['arcade', 'pinball', 'airhockey', 'bumper', 'laser'].reduce((a, t) => a + count(s, t), 0) >= 3 && cash > res + 1200) { const b = build(s, 'prizecounter'); if (b) return b; }
    if (count(s, 'prizecounter') && Sim.prizeStockTotal(s) < 20 && cash > 500) { const id = Sim.PRIZE_IDS.find(p => ((s.prizes || {})[p] || { stock: 0 }).stock < 10); if (id) return { t: 'prize', id }; }
    // (Dec 9 2026) a laser arena or mini golf still on the starter course: once the till can spare it, the player opens the
    // designer and builds a decent course (the starter tidied up, about $400); the whole course goes in the action, so it replays
    // (mini golf stays on its starter course: its $745 preset cost Franchise Two a seed in the campaign soak)
    for (const o of s.objects) if (o.type === 'laser' && !o.course && s.day >= 2) {
      const course = Sim.laserTidy(o.lv), c = Sim.courseCost(o.type, Sim.courseOf(o), course);
      if (cash > res + c + 600) return { t: 'course', id: o.id, course };
    }
    return null;
  }

  // Which attraction to add next: the best earnings per dollar the build card shows (price x players / minutes),
  // a bonus for a new type (variety brings more guests), a cap per type, and never while saving for a goal build.
  const PER_TYPE = { arcade: 3, pinball: 2, airhockey: 2, claw: 1, photobooth: 1, lane: 8 }; // Dec 7 2026: each one costs upkeep, and guests are the limit long before cabinets are
  // a lane now holds one party for one game (Dec 7 2026): about 2.6 bowlers, and each extra bowler stretches the game
  const value = (t) => t === 'lane' ? DEFS.lane.price * 2.6 / (DEFS.lane.dur * 1.96 * 0.88) : DEFS[t].price * DEFS[t].cap / DEFS[t].dur;
  function goalBuildCost(s, T) {
    const c = [];
    for (const [id, t] of [['lanes', 'lane'], ['bumper', 'bumper'], ['laser', 'laser'], ['restroom', 'restroom'], ['rink', 'rink'], ['escape', 'escape']]) if (need(s, T, id) && Sim.isUnlocked(s, t)) c.push(fits(s, t) || !PLOTS[s.plot + 1] ? Sim.costOf(s, t) : PLOTS[s.plot + 1].cost);
    if (need(s, T, 'plot') && PLOTS[s.plot + 1]) c.push(Sim.plotCost(s, s.plot + 1));
    if (need(s, T, 'attypes')) { const n = nextType(s); if (n) c.push(n.cost); }
    if (need(s, T, 'cash')) c.push(T.cash - Math.max(0, s.cash - Sim.costOf(s, 'arcade')));
    return c.length ? Math.max(...c) : 0;
  }
  function grow(s, T, res) {
    const cash = s.cash, p = PLOTS[s.plot + 1];
    const guests = s.guests.length, cap = Sim.GUEST_CAP[s.plot];
    if (p && (guests > cap * 0.6 || !fits(s, 'lane') || !anySpot(s) || s.day >= 3) && cash > Sim.plotCost(s, s.plot + 1) + res + 300) return { t: 'plot' }; // a decent player grows the floor as soon as he can (Dec 7 2026)
    // a map that asks for more stars: keep a war chest for the next star's big build (Bumper Cars, Laser Tag) instead of
    // spending it all on cabinets the first morning
    const m = sc(s), chest = m && m.reqs.some(r => r.id === 'stars') && need(s, T, 'stars') && s.stars < 3 ? 1500 : 0;
    const goal = goalBuildCost(s, T), big = pendingBig(s, T), far = big && cash < goal * 0.6 && busyLanes(s); // far off and the lanes are full: another lane first
    // saving for a big goal build: while it is still far off, a good player first adds what earns (a full alley needs more
    // lanes); closer to it, only a cheap new kind of game now and then (variety brings guests)
    const list = ATT.filter(t => Sim.isUnlocked(s, t) && count(s, t) < (PER_TYPE[t] || 2 + s.plot) && (!big || far || (!count(s, t) && Sim.costOf(s, t) <= 450)))
      .map(t => ({ t, c: Sim.costOf(s, t), v: value(t) / Sim.costOf(s, t) * (count(s, t) ? 1 : 1.8) * (s.objects.some(o => o.type === t && o.queue.length >= 3) ? 1.5 : 1) * (t === 'lane' && busyLanes(s) ? 2.5 : 1) }))
      .filter(x => cash >= x.c + res + chest && (!goal || x.c <= Math.max(400, goal * (far ? 0.5 : 0.2))))
      .sort((a, b) => b.v - a.v);
    for (const x of list) { const b = build(s, x.t, res); if (b) return b; }
    return null;
  }
  // every lane in use: the alley turns parties away or makes them wait, so another lane earns at once
  function busyLanes(s) { const L = s.objects.filter(o => o.type === 'lane' && !o.closed && !o.broken); return L.length > 0 && L.every(o => o.anim || o.users.length || o.queue.length); }
  function anySpot(s) { return !!findSpot(s, 'arcade'); }

  function goalAction(s, T, res, saving) {
    const cash = s.cash, spend = (c) => cash > c + res; // goal builds first, then save
    // things to build
    const buildFor = { lanes: 'lane', bumper: 'bumper', laser: 'laser', restroom: 'restroom', rink: 'rink', escape: 'escape' };
    for (const id of Object.keys(buildFor)) {
      if (!need(s, T, id) || !Sim.isUnlocked(s, buildFor[id])) continue;
      if (!fits(s, buildFor[id])) { const nx = PLOTS[s.plot + 1]; if (nx && cash > Sim.plotCost(s, s.plot + 1) + res) return { t: 'plot' }; continue; } // no room: more land first
      if (spend(Sim.costOf(s, buildFor[id]))) { const b = build(s, buildFor[id]); if (b) return b; }
    }
    if (need(s, T, 'attypes')) {
      const n = nextType(s);
      if (n && n.plot && cash > n.cost + res) return { t: 'plot' };
      if (n && n.type && spend(n.cost)) { const b = build(s, n.type); if (b) return b; }
    }
    if (need(s, T, 'plot')) { const nx = PLOTS[s.plot + 1]; if (nx && cash > Sim.plotCost(s, s.plot + 1) + res) return { t: 'plot' }; }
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
    { const w = mapWants(s, T); if (w) { const c = contractAction(s, res, w); if (c) return c; } } // the map's own bookings (Dec 9 2026)
    if (need(s, T, 'parties')) { const c = contractAction(s, res, 'birthday'); if (c) return c; }
    if (need(s, T, 'adpeak') || need(s, T, 'adearned')) { const a = sponsorAction(s, res); if (a) return a; }
    return null;
  }

  // ---------------------------------------------------------------- contracts: book only what we can host, then deliver
  // (Dec 9 2026) the kinds of booking the map's goals still ask for: the next bracket round, the special, kinds of party not
  // yet delivered, any party for the streak, any kind not yet delivered
  function mapWants(s, T) {
    const m = sc(s); if (!m) return null; const C = s.contracts || {}, K = C.kinds || {}, w = new Set();
    if (need(s, T, 'bracket') && m.chain) w.add(m.chain[C.chainAt || 0]);
    if (need(s, T, 'special')) for (const p of m.special || []) if (!K[p.type]) w.add(p.type);
    if (need(s, T, 'pkinds')) for (const t of ['playdate', 'teen', 'birthday']) if (!K[t]) w.add(t);
    if (need(s, T, 'pstreak')) for (const t of Sim.CTYPE_IDS) if (Sim.CTYPES[t].party || t === 'playdate' || t === 'birthday') w.add(t);
    if (need(s, T, 'ckinds')) for (const t of Sim.CTYPE_IDS) if (!K[t]) w.add(t);
    return w.size ? Array.from(w) : null;
  }
  // what booked events still miss: balls, shoes, menu, the attraction, the worker (shared with League HQ's calendar)
  function prepBooked(s, list) {
    for (const c of list) {
      if (c.phase === 'done') continue;
      const st = Sim.reqStatus(s, c); if (st.ready) continue;
      for (const q of st.reqs) {
        if (q.ok) continue; const r = q.r;
        if (r.k === 'ball' && Sim.ballCapacity(s) > Sim.ballsOwned(s) && s.cash > 300) return { t: 'ball', w: r.w, n: 1 };
        if (r.k === 'ball') { const b = build(s, 'ballrack'); if (b) return b; }
        if (r.k === 'shoe') { if (Sim.shoeCapacity(s) > Sim.shoesOwned(s) && s.cash > 300) return { t: 'shoe', b: r.b, n: 1 }; else { const b = build(s, 'shoes'); if (b) return b; } }
        if (r.k === 'menu') { if (Sim.servesItem(s, r.id)) return { t: 'menu', id: r.id }; const b = build(s, MENU[r.id].at); if (b) return b; }
        if (r.k === 'obj') { const b = build(s, r.type); if (b) return b; }
        if (r.k === 'staff') { const h = hire(s, r.type); if (h) return h; }
      }
    }
    return null;
  }
  // starting situations (Dec 11 2026): what an attentive player does about each one
  function sitAction(s, res) {
    const S = s.sit; if (!S) return null;
    if (S.ask) return { t: 'sitchoose', id: S.ask, k: 'short' }; // a booking that is not ready: run it short-handed rather than pay the deposit back
    if (S.star && !S.star.ok && !S.star.gone && s.day >= 2) return { t: 'raise', id: S.star.id };
    if (S.hq && s.contracts) { const soon = s.contracts.booked.filter(c => c.sitHQ && c.phase === 'booked' && c.day - s.day <= 3); const k = prepBooked(s, soon); if (k) return k; }
    return null;
  }
  const bookGoal = (s) => { const m = sc(s); return !!(m && m.reqs.some(r => ['cdone', 'cgreat', 'ckinds'].includes(r.id))); };
  function contractAction(s, res, only) {
    const want = (t) => !only || (Array.isArray(only) ? only.includes(t) : t === only);
    if (!Sim.contractsOpen(s)) return null;
    const C = Sim.ensureContracts ? (s.contracts || null) : null; if (!C) return null;
    { const k = prepBooked(s, C.booked); if (k) return k; } // get what booked events still miss
    const strict = !!(sc(s) && sc(s).maxFailed !== undefined); // a map that ends on failed bookings: only book what is ready today
    // dirty and stolen shoes sink bookings (Dec 7 2026): keep a shoe cleaner going before taking more
    if (C.booked.some(c => c.phase !== 'done' && c.reqs.some(r => r.k === 'shoe')) && Sim.shoesOn(s) && Sim.cleanRate(s) <= deskSpray(s) + 0.03) { const h = build(s, 'sanitizer', 100) || hire(s, 'shoecleaner', true); if (h) return h; }
    const full = C.booked.filter(c => c.phase !== 'done').length >= (strict ? 1 : s.cash < 1500 ? 2 : 3); // (Dec 9 2026) two at a time on a thin till // a map that ends on failed bookings: one at a time (the map's own requests still go in)
    // book the best-paying request whose attractions we already own
    const K = C.kinds || {}, live = (t) => C.booked.some(c => c.type === t && c.phase !== 'done'), fresh = (o) => !K[o.type] && !live(o.type) ? 1 : 0;
    const offers = (C.offers || []).filter(o => want(o.type)).sort((a, b) => (b.map ? 1 : 0) - (a.map ? 1 : 0) || fresh(b) - fresh(a) || b.pay - a.pay); // the map's own bookings first, then a kind not delivered or booked yet
    const kindsWanted = Array.isArray(only) && sc(s) && sc(s).reqs.some(r => (r.id === 'pkinds' || r.id === 'ckinds') && Sim.goalValue(s, r.id) < r.target);
    const tryBook = () => {
    const needKinds = kindsWanted;
    for (const o of offers) {
      if (full && !o.map) continue;
      if (needKinds && !o.map && !fresh(o) && offers.some(x => fresh(x) && x !== o)) continue; // (Dec 9 2026) a kind still missing is on the board: get that one ready instead of a second of the same
      const st = Sim.reqStatus(s, o); if (st.reqs.some(q => (q.r.k === 'obj' || q.r.k === 'lzq' || q.r.k === 'golfpar' || q.r.k === 'film' || q.r.k === 'kidsfilm') && !q.ok)) continue; // (Dec 9 2026) a course score, a par or a film it cannot get ready: leave it
      if (!strict && !st.ready && (o.map || only)) { // (Dec 9 2026) a request the map asks for: only with the cash to get it ready (a counter for the menu, balls, shoes)
        let cost = 0; for (const q of st.reqs) { if (q.ok) continue; const m = q.need - q.have; if (q.r.k === 'ball') cost += m * Sim.ballCost(q.r.w); else if (q.r.k === 'shoe') cost += m * Sim.SHOE_PAIR_COST; else if (q.r.k === 'menu' && !Sim.servesItem(s, q.r.id)) cost += Sim.costOf(s, MENU[q.r.id].at); }
        if (s.cash < cost + Math.min(res, 400)) continue;
      }
      if (strict && !st.ready) { // only what can be made ready now: free rack and shoe space, and the cash to fill it
        let cost = 0, okk = true; const ballRoom = Sim.ballCapacity(s) - Sim.ballsOwned(s), shoeRoom = Sim.shoeCapacity(s) - Sim.shoesOwned(s); let bNeed = 0, sNeed = 0;
        for (const q of st.reqs) { if (q.ok) continue; const m = q.need - q.have; if (q.r.k === 'ball') { bNeed += m; cost += m * Sim.ballCost(q.r.w); } else if (q.r.k === 'shoe') { sNeed += m; cost += m * Sim.SHOE_PAIR_COST; } else if (q.r.k === 'menu') { if (!Sim.servesItem(s, q.r.id)) okk = false; } else okk = false; }
        if (!okk || bNeed > ballRoom || sNeed > shoeRoom || s.cash < cost + Math.min(res, 400)) continue;
      }
      if (st.reqs.some(q => q.r.k === 'staff' && !q.ok)) continue;
      // (Dec 9 2026) a map booking, or one the map's goals ask for, goes in tomorrow when it is ready now; the rest two days out.
      // Evening-only kinds take the evening; a request with a deadline is booked inside it.
      const Tt = Sim.CTYPES[o.type], soon = (o.map || only || bookGoal(s)) && st.ready ? 1 : 2, last = o.by ? Math.min(o.by, s.day + 6) : s.day + 6;
      for (let d = s.day + soon; d <= last; d++) for (let sl = 0; sl < Sim.CSLOTS.length; sl++) {
        if ((o.slots || Tt.slots) && !(o.slots || Tt.slots).includes(sl)) continue; // (Dec 10 2026) a request's own time of day
        if (Tt.days && !Tt.days.includes(Sim.dowOf(s, d))) continue; // weekends only (a Long-Drive Contest, Dec 9 2026)
        if (sl === Sim.EARN.after.slot && Sim.earnOn(s, 'after') && o.reqs.some(r => r.k === 'obj' && r.type === 'party')) continue; // the Party Room is rented out in the evening (Dec 10 2026)
        if (C.booked.some(c => c.day === d && (c.slot === sl || (!o.map && !mapBooks(s) && c.phase !== 'done' && C.booked.filter(x => x.day === d).length >= 1)))) continue;
        return { t: 'book', offer: o.id, day: d, slot: sl };
      }
    }
      return null;
    };
    { const b = tryBook(); if (b) return b; } // (Dec 9 2026) a request ready now is booked before any build for another one
    // (Dec 9 2026) a map booking: get what it asks for before booking it (the builds, the hires), as a player reads the request
    for (const o of offers) { if (!o.map && !(kindsWanted && fresh(o))) continue; // a map request, or a kind of booking the goals still miss
      for (const q of Sim.reqStatus(s, o).reqs) { if (q.ok) continue; const r = q.r;
        if (r.k === 'obj' && Sim.isUnlocked(s, r.type)) { if (!fits(s, r.type)) { const nx = PLOTS[s.plot + 1]; if (nx && s.cash > Sim.plotCost(s, s.plot + 1) + res) return { t: 'plot' }; continue; } const b = build(s, r.type, Math.min(res, 300)); if (b) return Object.assign(b, { forMap: true }); }
        if (r.k === 'staff') { const h = hire(s, r.type, true); if (h) return h; }
        if (r.k === 'menu' && !Sim.servesItem(s, r.id) && Sim.isUnlocked(s, MENU[r.id].at)) { const b = build(s, MENU[r.id].at, Math.min(res, 300)); if (b) return Object.assign(b, { forMap: true }); } } }
    // requests want rental shoes and racks of balls: Shoe Racks and a Ball Rack make most of them possible
    for (const o of offers) for (const r of o.reqs) if (r.k === 'menu' && !Sim.servesItem(s, r.id) && Sim.isUnlocked(s, MENU[r.id].at)) { const b = build(s, MENU[r.id].at, res); if (b) return b; } // a soda machine for "Soda on the menu"
    const shoeGap = (o) => Sim.reqStatus(s, o).reqs.reduce((a, q) => a + (q.r.k === 'shoe' && !q.ok ? q.need - q.have : 0), 0);
    if (offers.some(o => o.reqs.some(r => r.k === 'shoe')) && ((count(s, 'shoes') < 3 && offers.some(o => shoeGap(o) > Sim.shoeCapacity(s) - Sim.shoesOwned(s))))) { const b = build(s, 'shoes', res); if (b) return b; }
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
    return tryBook();
  }

  // ---------------------------------------------------------------- sponsors: hire a Lawyer, then sign deals we can keep
  const EASY_CATCH = { closeearly: () => true, mascot: (s) => staffN(s, 'mascot') > 0, plants: (s, p) => count(s, 'plant') >= p.n, neon: (s, p) => count(s, 'neon') >= p.n, rating: (s, p) => s.rating >= p.min + 6, clean: (s) => staffN(s, 'janitor') >= 2, security: (s) => staffN(s, 'security') > 0, nosugar: (s) => !s.menu.candy && !s.menu.soda, closedday: () => true }; // (Dec 9 2026) a closed day costs a day's takings, worth it for a sponsor
  const SAFE_FINE = { litter: (s) => staffN(s, 'janitor') >= 2, breakage: (s) => staffN(s, 'handyman') >= 2, rating: (s, p) => s.rating > p.min + 16, broke: (s, p) => s.cash > p.n * 3, exclusive: () => false, pigeon: (s) => staffN(s, 'mascot') > 0, queue: (s, p) => s.objects.every(o => !o.queue || o.queue.length <= (p.n || 8) / 3), quit: (s) => s.staff.every(q => q.mood > 60), empty: (s, p) => s.guests.length >= (p.n || 6) * 2, review1: () => false, prize: (s) => !count(s, 'prizecounter') };
  function sponsorAction(s, res) {
    if (!Sim.adsOpen(s)) return null;
    if (s.stars >= STAFF_DEFS.lawyer.unlock && !staffN(s, 'lawyer')) { const h = hire(s, 'lawyer'); if (h) return h; }
    for (const id of ['mascot', 'janitor', 'handyman']) if (staffN(s, id) < (id === 'mascot' ? 1 : 2)) { const h = hire(s, id); if (h) return h; }
    if (count(s, 'plant') < 4) { const b = build(s, 'plant'); if (b) return b; }
    const A = s.ads; if (!A) return null;
    if (A.active.length >= Sim.adSlots(s)) return null;
    const lawyer = Sim.lawyerOn(s);
    for (const o of A.offers) { // (Dec 9 2026) a catch that only needs some neon signs or plants: put them up first
      const C = o.main; if ((C.id === 'neon' || C.id === 'plants') && count(s, C.id === 'neon' ? 'neon' : 'plant') < ((C.p || {}).n || 0) && (!lawyer || (SAFE_FINE[o.fine.id] && SAFE_FINE[o.fine.id](s, o.fine.p || {})))) { const b = build(s, C.id === 'neon' ? 'neon' : 'plant'); if (b) return b; } }
    for (const o of A.offers) {
      const C = o.main, ok = EASY_CATCH[C.id]; if (!ok || !ok(s, C.p || {})) continue;
      if (lawyer || o.renewal) { const f = SAFE_FINE[o.fine.id]; if (!f || !f(s, o.fine.p || {})) continue; } // fine print is only read when the player can see it
      return { t: 'sign', offer: o.id };
    }
    // (Dec 9 2026) a full board of offers we will not take: turn one down so a new sponsor can call, as a player would
    if (A.offers.length >= 4) { const o = A.offers.find(x => !x.renewal); if (o) return { t: 'declinead', offer: o.id }; }
    return null;
  }

  // The cosmic price (Dec 12 2026): set once a day, before the lights go down, a little under what the night crowd thinks
  // is fair (Sim.cosmicFair grows with buzz and rating), lower on kid-heavy maps, and 50 cents lower after a night with
  // grumbles about it. Never moves it during cosmic bowling itself, so it does not fiddle.
  let fixCosmic = false; // tools only (tools/campaign-report.js --cosmic=X): the cosmic price and start stay where the tool set them, and no late nights
  function cosmicAction(s) {
    if (fixCosmic || !Sim.setCosmicPrice || Sim.isCosmic(s) || !s.objects.some(o => o.type === 'lane')) return null;
    const R = s.lastReport && s.lastReport.cosmic, kidsy = ((s.mods && s.mods.kids) || 0) >= 0.15;
    let want = Math.floor((Sim.cosmicFair(s) - 0.4 - (kidsy ? 0.5 : 0)) * 2) / 2;
    if (R && R.pricey >= 3 && R.price <= want) want = R.price - 0.5; // last night's crowd grumbled at that price
    want = Math.max(1, Math.min(Sim.COSMIC.max, want));
    return Math.abs(Sim.cosmicPrice(s) - want) >= 0.5 ? { t: 'cosmic', to: want } : null;
  }

  // When cosmic starts (Dec 12 2026): the earliest the families accept (Sim.darkOK, less the 15 minutes nobody minds),
  // never before 6:30 PM; 20 minutes later after a night of "too dark" grumbles, earlier after "too late" ones.
  function startAction(s) {
    if (fixCosmic || !Sim.setCosmicStart || Sim.isCosmic(s) || !s.objects.some(o => o.type === 'lane')) return null;
    const R = s.lastReport && s.lastReport.cosmic, S = Sim.START;
    let want = Math.ceil((Sim.darkOK(s) - S.tol) / S.step) * S.step; want = Math.max(S.adultOK, want);
    if (R && R.start !== undefined && R.dark >= 3 && R.start >= want) want = R.start + 20;
    want = Math.min(want, Math.floor((Sim.owlLate(s)) / S.step) * S.step); want = Math.max(S.min, Math.min(S.max, want));
    return Math.abs(Sim.cosmicStartMin(s) - want) >= S.step - 0.01 ? { t: 'cosmicstart', to: want } : null;
  }
  // Late nights (Dec 12 2026): a Midnight Bowl on Fridays and Saturdays (Bowl All Night on Saturdays from 2 stars) once the
  // place has a desk clerk, a janitor and (with Marge about) a guard, the cash to spare and a fair rating; then the crew.
  function lateAction(s, res) {
    if (fixCosmic || !Sim.bookLate) return null;
    for (const day of [s.day, s.day + 1]) { const st = Sim.lateStatus(s, day); if (st && st.holes && st.needs.some(n => !n.ok && s.staff.some(q => q.type === n.type && (q.stress || 0) <= Sim.LATE.noAbove))) return { t: 'latecrew', day }; } // ask the crew (only when someone can say yes)
    const need = Sim.lateNeeds(s), miss = need.find(t => !staffN(s, t));
    if (miss && s.day >= 10 && s.rating >= 50 && s.cash > 1500) { const h = hire(s, miss); if (h) return h; } // hire the post a late crew needs
    if (miss || s.rating < 50 || s.day < 5) return null;
    const d = s.day + 1, dow = Sim.dowOf(s, d); if (dow !== 4 && dow !== 5 || Sim.lateOf(s, d)) return null;
    const kind = dow === 5 && s.stars >= 2 ? 'allnight' : 'midnight';
    if (s.cash < Sim.LATE[kind].ad + 300 || need.some(t => !s.staff.some(q => q.type === t && (q.stress || 0) <= Sim.LATE.noAbove - 10))) return null; // a rested worker for every post
    return { t: 'late', day: d, kind };
  }

  // ---------------------------------------------------------------- carrying actions out
  function apply(s, a) {
    if (!a || typeof a !== 'object') return { ok: false, reason: 'no action' };
    switch (a.t) {
      case 'run': { const sec = Math.max(0, Math.min(120, +a.sec || 0)); Sim.step(s, sec); return { ok: true }; }
      case 'place': return Sim.place(s, a.type, a.x, a.y);
      case 'sell': return { ok: Sim.sell(s, a.id) };
      case 'hire': return Sim.hire(s, a.type, a.idx, a.shift);
      case 'break': return Sim.sendBreak(s, a.id);
      case 'sendhome': return Sim.sendHome(s, a.id);
      case 'shift': return Sim.setShift(s, a.id, a.to);
      case 'closepost': return Sim.closePost(s, a.type);
      case 'plot': return Sim.buyPlot(s);
      case 'price': Sim.setPrice(s, a.id, a.to); return { ok: true };
      case 'cosmic': return Sim.setCosmicPrice(s, a.to); // the cosmic price (Dec 12 2026)
      case 'cosmicstart': return Sim.setCosmicStart(s, a.to); // when cosmic starts (Dec 12 2026)
      case 'late': return Sim.bookLate(s, a.day, a.kind); // a late night (Dec 12 2026)
      case 'latecrew': return Sim.fillLate(s, a.day);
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
      case 'declinead': return Sim.declineAd(s, a.offer); // turn down a sponsor's offer (Dec 9 2026)
      case 'restore': return Sim.restore(s, a.id);
      case 'renew': return Sim.renew(s, a.id);
      case 'promo': return Sim.runPromo(s, a.id);
      case 'ask': return Sim.answerAsk(s, a.id);
      case 'policy': return Sim.setPolicy(s, a.key, a.on !== false);
      case 'checkin': return Sim.checkIn(s, a.id, { lane: a.lane, away: !!a.away });
      case 'coupon': return Sim.scheduleCoupon(s, a.day, a.pct);
      case 'report': return Sim.reportMarge(s);
      case 'cell': return Sim.setCell(s, a.id, a.day, a.half, a.on);
      case 'fillholes': return Object.assign({ ok: true }, Sim.fillHoles(s, { max: a.max, doubles: a.doubles }));
      case 'copyrota': return Sim.copyRota(s, a.from, a.to);
      case 'swaprota': return Sim.swapRota(s, a.a, a.b);
      case 'plan': return Sim.planWeek(s);
      case 'answer': return Sim.answerRequest(s, a.id, !!a.yes);
      case 'callin': return Sim.callIn(s, a.id, a.half);
      case 'handle': return Sim.handleProblem(s, a.id, a.k, 'player'); // (older replays)
      case 'tap': return Sim.tap(s, { kind: a.kind, id: a.id, x: a.x, y: a.y }, a.opt); // tap to fix, the player's own action (Dec 7 2026)
      case 'standing': return Sim.setStanding(s, a.kind, a.k, a.max);
      case 'prostock': return Sim.buyProStock(s, a.n || Sim.PROSHOP.lot);
      case 'movebook': return Sim.moveBooking(s, a.id, a.lane, a.from); // move a lane booking (Dec 8 2026)
      case 'assign': return Sim.assignJob(s, a.staff, a.job); // give a worker a job for his list (Dec 9 2026)
      case 'overtime': return Sim.askOvertime(s, a.id, { day: a.day, half: a.half }); // ask someone to work overtime (Dec 9 2026); he may say no
      // the Fun zone (Dec 9 2026): a course from the designer, an upgrade, a rink event, the DJ's music
      case 'course': return Sim.setCourse(s, a.id, a.course);
      case 'upgrade': return Sim.upgrade(s, a.id);
      case 'rinkevent': return Sim.rinkEvent(s, a.id, a.kind);
      case 'music': return Sim.setMusic(s, a.id, a.theme);
      case 'sitchoose': return Sim.sitChoose(s, a.id, a.k); // League HQ: a booking not ready on its day (Dec 11 2026)
      case 'earn': return Sim.setEarn(s, a.key, a.on !== false); // more ways to earn (Dec 10 2026): memberships, the Party Room after hours, scoreboard ads
    }
    return { ok: false, reason: 'unknown action ' + a.t };
  }

  // Plays a scenario to the end (win, fail, bankrupt or maxDays). Returns a summary. onDay(s) runs each morning.
  function playScenario(seed, id, opts) {
    opts = opts || {};
    const s = Sim.newGame(seed, id, opts.situation ? { situation: opts.situation } : undefined), maxDays = opts.maxDays || ((sc(s) && sc(s).dayLimit) || 40) + 2;
    if (opts.cosmic !== undefined && Sim.setCosmicPrice) Sim.setCosmicPrice(s, opts.cosmic); // a fixed cosmic price for the whole run (fixCosmic keeps it there)
    s.humanDesk = opts.humanDesk !== false; // as in the real game: a person runs the desk until a Desk Clerk does (Dec 7 2026)
    let actions = 0, fails = 0, lastDay = s.day, inc = 0, days = 0, cos = 0;
    while (!s.bankrupt && !s.scDone && !s.scFailed && s.day <= maxDays && actions < 40000) {
      const a = decide(s); actions++;
      const r = apply(s, a); if (!r || r.ok === false) fails++;
      s.events.length = 0;
      if (a.t !== 'run' && (!r || r.ok === false)) { apply(s, { t: 'run', sec: 5 }); s.events.length = 0; } // never spin on a refused action
      if (s.day !== lastDay) { lastDay = s.day; if (opts.onDay) opts.onDay(s); if (s.lastReport) { inc += s.lastReport.income; days++; cos += (s.lastReport.cosmic && s.lastReport.cosmic.take) || 0; } }
    }
    const m = sc(s), unmet = m ? m.reqs.filter(r => Sim.goalValue(s, r.id) < r.target).map(r => r.id + ' ' + Sim.goalValue(s, r.id) + '/' + r.target) : [];
    return { id, seed, unmet, won: !!s.scDone, failed: !!s.scFailed, bankrupt: !!s.bankrupt, day: s.day, medal: s.scMedal || null, cash: Math.floor(s.cash), rating: Math.round(s.rating), stars: s.stars, served: s.served, actions, fails, incDay: days ? Math.round(inc / days) : 0, servedDay: days ? Math.round(s.served / days * 10) / 10 : 0, cosmicDay: days ? Math.round(cos / days * 10) / 10 : 0, state: s };
  }

  const api = { ACTIONS, decide, apply, targets, findSpot, playScenario, reserve, dailyCost, fixCosmic(v) { fixCosmic = !!v; } };
  if (isNode) module.exports = api; else root.AutoPlay = api;
})(typeof window !== 'undefined' ? window : globalThis);
