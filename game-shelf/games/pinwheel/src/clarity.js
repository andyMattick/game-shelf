/* ---------------------------------------------------------------------------
 * clarity.js: information design for Pinwheel Fun Center.
 * Pure, deterministic, DOM-free logic (so it is unit-testable and ports to Unity):
 *   - Advisor ("Coach Spare" tips): the single most valuable next action from sim state
 *   - Progressive disclosure: which Data tabs / features are visible yet, plus "new!" markers
 *   - Alert triage: grouping, severity icons, snooze, "what's on fire" counts, click-to-focus targets
 *   - Dashboard data for the Data summary tab, simplified end-of-day report, build tooltips,
 *     thought-bubble filtering
 * game.js only renders what this module returns. Per-save UI state lives in sim.clarity (JSON-safe).
 * ------------------------------------------------------------------------- */
(function (root) {
  'use strict';
  const Sim = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./sim.js') : root.Sim;
  const { DEFS } = Sim;
  const money = (n) => (n < 0 ? '-$' : '$') + String(Math.abs(Math.floor(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); // fixed format (no locale: same text on every machine and in Unity)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ per-save UI state (lazy, so old saves load)
  function ui(s) {
    if (!s.clarity) s.clarity = { dis: {}, snz: {}, cool: {}, seen: {}, known: null, restocked: false, did: 0 };
    return s.clarity;
  }
  const noteRestock = (s) => { ui(s).restocked = true; };

  // ------------------------------------------------------------------ helpers
  const lanesOf = (s) => s.objects.filter(o => o.type === 'lane');
  const whenShort = (w) => String(w || '').replace(/ \(.*\)$/, ''); // tomorrow morning (10 AM) -> tomorrow morning
  function nameOf(s, o) {
    const d = DEFS[o.type], same = s.objects.filter(q => q.type === o.type);
    return same.length > 1 ? (o.type === 'lane' ? 'Lane ' : d.name + ' #') + (same.indexOf(o) + 1) : d.name;
  }
  const focusOf = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
  const firstOf = (s, type) => s.objects.find(o => o.type === type);
  const dirtyN = (s, b) => (s.inv && s.inv.dirty && s.inv.dirty[b]) || 0;
  const hasStaff = (s, type) => s.staff.some(q => q.type === type);
  const shoeLabel = (b) => { const l = Sim.SHOE_BUCKETS.find(x => x.id === b).label; return l.charAt(0).toLowerCase() + l.slice(1); };
  function bestCandidate(s, type) { // best skill per dollar among the candidates on offer
    Sim.refreshCandidates(s); const list = (s.cands && s.cands[type]) || []; let bi = -1, bv = -1;
    list.forEach((c, i) => { const v = (c.skill + 0.5) / c.wage; if (v > bv) { bv = v; bi = i; } });
    return bi < 0 ? null : { idx: bi, c: list[bi] };
  }

  // ------------------------------------------------------------------ ADVISOR
  // Each candidate: { id, pri (0-100), icon, title, why, act, label, focus, safe }
  // act kinds: buy / ball / prize / repair / menu / hire / plot / auto / price (done in sim by perform())
  //            tool / data / staff (UI only: perform() returns { ui: ... } for game.js to handle)
  function candidates(s) {
    const out = [], add = (c) => out.push(Object.assign({ pri: 50, icon: '\u{1F4A1}', act: null, label: 'Do it', focus: null }, c));
    const lanes = lanesOf(s), cash = s.cash, D = s.data || { shoes: {}, balls: {}, snacks: {} };
    const unlockedStar = (type) => Sim.isUnlocked(s, type);
    // a daily wage is worth pushing when yesterday's profit covers it, or the till holds about ten days of it (playtest, Dec 2026)
    const lastNet = s.lastReport ? s.lastReport.net : 0, canPay = (w) => cash >= w * 10 || (lastNet >= w && cash >= w * 4);

    // --- starting situations (Dec 11 2026): the opening step that needs the player
    { const P = Sim.sitProgress(s);
      if (P && s.sit.star && !s.sit.star.ok && !s.sit.star.gone && s.day >= 2) { const q = s.staff.find(x => x.id === s.sit.star.id); if (q) add({ id: 'sit-rosa', pri: s.day >= s.sit.star.by ? 92 : 80, icon: '\u{1F31F}', title: 'Give Rosa a raise: she leaves after day ' + s.sit.star.by + ' otherwise', why: 'Rosa is your star desk clerk (skill 5). A raise is $5 a day.', act: { k: 'raise', id: q.id }, label: 'Give the raise', focus: { x: q.x, y: q.y } }); }
      if (P && P.ready) { const b = P.ready.find(x => !x.ready); if (b && b.day - s.day <= 2) { const m = b.missing[0], r = m && m.r;
        const act = !r ? null : r.k === 'ball' ? { k: 'data', tab: 'balls' } : r.k === 'shoe' ? { k: 'data', tab: 'shoes' } : r.k === 'menu' ? { k: 'data', tab: 'snacks' } : r.k === 'obj' ? { k: 'tool', type: r.type } : r.k === 'staff' ? { k: 'staff', type: r.type } : null;
        add({ id: 'sit-ready-' + b.id, pri: b.day <= s.day ? 93 : 84, icon: '\u{1F4C5}', title: 'Get ready for ' + b.title + ' (' + b.when + '): ' + b.missing.length + ' thing' + (b.missing.length > 1 ? 's' : '') + ' missing', why: 'Still missing: ' + b.missing.map(q => q.label + ' (' + q.have + '/' + q.need + ')').join(', ') + '. The last owner booked it; get it ready or choose to cancel or run it short-handed when they arrive.', act, label: 'Get what\'s missing' }); } }
      if (P && (P.id === 'rival' || (P.id === 'nightowl' && !Sim.sitShut(s))) && !P.goals.find(g => g.id === 'theme' || g.id === 'cosmic').done && Sim.promoStatus(s, 'theme').ok && s.cash >= Sim.PROMOS.theme.cost + 200) add({ id: 'sit-theme', pri: 66, icon: P.icon, title: P.id === 'rival' ? 'Answer MegaBowl with a Theme Night (' + money(Sim.PROMOS.theme.cost) + ')' : 'Run a Theme Night for the night owls (' + money(Sim.PROMOS.theme.cost) + ')', why: 'An opening goal: glow bowling lifts the buzz' + (P.id === 'rival' ? ' and wins some of the town back from MegaBowl.' : '.'), act: { k: 'promo', id: 'theme' }, label: 'Run it' });
    }

    if (!lanes.length) {
      add({ id: 'build-lane', pri: 100, icon: '\u{1F3B3}', title: 'Build your first Bowling Lane (' + money(Sim.costOf(s, 'lane')) + ')', why: 'No lane, no guests. Pick the lane in the Fun tab, drag it onto the floor, then press ✓ Buy.', act: { k: 'tool', type: 'lane' }, label: 'Pick it up' });
      return finish(out);
    }

    // --- the Front Desk (fix 5): parties waiting to check in, the first time, and the clerk
    {
      const desks = s.objects.filter(o => o.type === 'desk'), head = desks.length ? Sim.deskHead(s) : null;
      if (!desks.length) add({ id: 'build-desk', pri: 88, icon: '\u{1F6CE}', title: 'Build a Front Desk near the door (' + money(Sim.costOf(s, 'desk')) + ')', why: 'Every party checks in at the desk: you hand out shoes, give them a lane and take the money. Without one, guests wander to any lane.', act: { k: 'tool', type: 'desk' }, label: 'Pick it up' });
      else if (head && s.humanDesk) { const inf = Sim.deskInfo(s, head), left = Math.max(0, inf.patience - inf.waited);
        add({ id: 'desk-' + head.id, pri: left < 25 ? 96 : 89, icon: '\u{1F6CE}', title: 'A party of ' + inf.size + ' is waiting at the Front Desk' + (left < 25 ? ' (' + Math.round(left) + ' s before they walk out)' : ''), why: (s.stats.checkins || 0) < 3 ? 'Check them in: tap the desk (or here), pick the lane Coach suggests, then Check in. Shoes, lane and payment in one go. Parties that wait too long leave unhappy.' : 'Tap the desk to check them in. Lane ' + ((inf.lanes[0] || {}).n || '?') + ' is the best one now.', act: { k: 'desk', id: head.id }, label: 'Check in', focus: focusOf(desks.find(o => o.id === head.desk)) }); }
      if (desks.length && !hasStaff(s, 'clerk') && Sim.clerkUnlocked(s) && ((s.desk && s.desk.lost) || 0) + Sim.deskLine(s, desks[0].id).length >= 1) { const bc = bestCandidate(s, 'clerk'); if (bc) add({ id: 'hire-clerk', pri: canPay(bc.c.wage) ? 64 : 30, icon: '\u{1F6CE}', title: 'Tired of checking every party in? Hire a Desk Clerk (' + bc.c.name + ', ' + money(bc.c.wage) + '/day)', why: 'Until now you check every party in yourself with the check-in card. The clerk checks parties in by himself (about ' + Sim.DESK.clerk + ' s each, faster with skill) and picks sensible lanes. You can still take over a check-in by tapping the desk.', act: canPay(bc.c.wage) ? { k: 'hire', type: 'clerk', idx: bc.idx } : { k: 'staff' }, label: canPay(bc.c.wage) ? 'Hire' : 'Show me' }); }
    }

    // --- the lane schedule (Dec 8 2026): a booked party due on a lane that broke; parties sent home with no lane free
    for (const b of Sim.stuckBookings(s).slice(0, 2)) { const f = Sim.bookingFix(s, b), o = s.objects.find(q => q.id === b.lane), to = f && s.objects.find(q => q.id === f.lane);
      add({ id: 'lbook-' + b.id, pri: 95, icon: '\u{1F3B3}', title: (o ? nameOf(s, o) : 'Their lane') + ' is out of order and ' + b.name + ' are booked on it now' + (f ? ': move them to ' + nameOf(s, to) + (f.from > s.dayTime + 0.5 ? ' at ' + Sim.clockHM(f.from) : '') : ''), why: 'A party booked on a lane that broke stands and waits, then goes home. Move them to a free lane, or repair the lane.', act: f ? { k: 'movebook', id: b.id, lane: f.lane, from: f.from } : (o && s.cash >= 75 ? { k: 'repair', id: o.id } : null), label: f ? 'Move to ' + nameOf(s, to) : 'Repair $75', focus: o ? focusOf(o) : null }); }
    { const D = Sim.lbDay(s), gone = (D.declined || 0) + (D.full || 0); if (gone >= 3 && lanes.length < 12) { const c = Sim.costOf(s, 'lane');
      add({ id: 'lanes-full', pri: 45, icon: '\u{1F3B3}', title: gone + ' parties went home today: no lane was free when they wanted one. Another lane (' + money(c) + ') takes them', why: 'Every party books a lane for its game. When all lanes are booked, the desk offers the next free time; some take it, some go home. More lanes, or a faster game (Ball Returns), fit more parties in.', act: { k: 'tool', type: 'lane' }, label: 'Pick it up' }); } }
    { const M = s.marge, inNow = s.guests.find(g => (g.marge || g.crewOf) && g.delay <= 0 && !g.margeDone && !g.gone), guard = s.staff.some(q => q.type === 'security' && !q.off);
      if (inNow && !guard && s.stars >= (Sim.STAFF_DEFS.security.unlock || 0)) { const bc = bestCandidate(s, 'security'); add({ id: 'thief-now', pri: 82, icon: '\u{1F45C}', title: (inNow.marge ? 'Marge' : 'One of Marge\'s crew') + ' is in the building right now, and nobody is watching', why: 'She walks off with a ball on her way out unless a guard or the cameras see her. ' + (M && M.stage ? 'Her empire grows with every ball.' : ''), act: bc && cash >= bc.c.wage * 2 ? { k: 'hire', type: 'security', idx: bc.idx, shift: s.dayTime / Sim.DAY_LENGTH >= Sim.SHIFTS.pm.from ? 'pm' : 'am' } : null, label: 'Hire a guard', focus: { x: inNow.x, y: inNow.y } }); } }
    // --- guest problems that wait for you (Dec 7 2026): the most urgent first, louder once they get worse
    for (const p of (s.problems || [])) { const D = Sim.PROBLEMS[p.kind], left = Math.max(0, Math.round(p.due - s.time)), txt = (t) => String(t).replace(/\{(\w+)\}/g, (m, k) => (p.v[k] !== undefined ? p.v[k] : m));
      add({ id: 'prob-' + p.id, pri: p.worse ? 97 : 91, icon: D.icon, title: D.name + ': ' + txt(D.ask) + ' (' + Sim.realSecs(left) + ')', why: (p.worse ? txt(D.worse) + ' ' : '') + 'It waits for you and gets worse while it waits. If nobody deals with it: ' + txt(D.ignored), act: { k: 'problem', id: p.id }, label: 'Handle it', focus: { x: p.x, y: p.y } }); }
    // --- the weekly calendar (Dec 7 2026): sick calls, requests, the Scheduler
    { const sc = Sim.callInOptions(s).find(o => o.sick);
      if (sc) add({ id: 'callin-' + s.day + '-' + sc.half, pri: 86, icon: '\u{1F912}', title: 'Someone called in sick: call in ' + sc.name.split(' ')[0] + ' for the ' + (sc.half ? 'evening' : 'morning') + ' (' + money(sc.pay) + ')', why: 'A sick call leaves a surprise hole. A called-in worker gets ' + Sim.CAL.callPay + 'x pay and a little more stress. Or run short and cover the post yourself.', act: { k: 'callin', id: sc.id, half: sc.half }, label: 'Call in' });
      for (const r of (s.requests || []).slice(0, 2)) { const h = Sim.requestHoles(s, r);
        add({ id: 'req-' + r.id, pri: 69, icon: '\u{1F4C5}', title: r.name + ' asks: "' + r.text + '"', why: (h ? 'A yes leaves ' + h + ' hole' + (h > 1 ? 's' : '') + ' on the calendar unless you cover ' + (h > 1 ? 'them' : 'it') + '. ' : 'Nobody is left short if you say yes. ') + 'Yes lowers their stress a little; no raises it. Unanswered by day ' + r.until + ', it counts as a no.', act: h ? { k: 'cal' } : { k: 'answer', id: r.id, yes: true }, label: h ? 'Calendar' : 'Say yes' }); }
      const floor = s.staff.filter(q => !Sim.OFFICE[q.type]).length;
      if (s.day >= Sim.CAL.schedDay && floor >= 5 && !hasStaff(s, 'scheduler')) { const bc = bestCandidate(s, 'scheduler'); if (bc) add({ id: 'hire-scheduler', pri: 38, icon: '\u{1F4CB}', title: 'Tired of the calendar? Hire a Scheduler (' + money(bc.c.wage) + '/day)', why: 'The Scheduler plans the week every morning with the fewest doubles and says yes to requests that leave no hole. Short of staff, it leaves holes rather than overwork anyone. You can still change any cell.', act: canPay(bc.c.wage) ? { k: 'hire', type: 'scheduler', idx: bc.idx } : { k: 'staff' }, label: canPay(bc.c.wage) ? 'Hire' : 'Show me' }); } }

    // --- events ask something of you (fix 3)
    for (const d of (s.decos || [])) if (d.ask && !d.ask.done && !d.ask.missed) {
      const left = Math.max(0, Math.round(d.ask.due - s.time)), K = Sim.DECO_KINDS[d.kind] || {};
      add({ id: 'ask-' + d.id, pri: 90, icon: d.kind === 'birthday' ? '\u{1F382}' : d.kind === 'league' || d.kind === 'tournament' ? '\u{1F3C6}' : '\u{1F389}', title: (K.name || 'Event') + ': ' + d.ask.label + ' (' + money(d.ask.cost) + ', ' + Sim.realSecs(left) + ' left)', why: d.ask.tip, act: cash >= d.ask.cost ? { k: 'ask', id: d.id } : null, label: 'Do it ' + money(d.ask.cost), focus: focusOf(s.objects.find(o => o.id === d.lanes[0])) });
    }

    // --- decline and chaos (fix 6): closed attractions, stale buzz, theft, worn-out equipment
    // staff shifts, breaks, stress and quitting (Dec 7 2026): loud, with Show me
    { const away = s.staff.find(q => q.type === 'clerk' && q.off === 'break'), desk0 = s.objects.find(o => o.type === 'desk');
      if (away && desk0 && !Sim.dutyStaff(s, 'clerk').length) add({ id: 'clerk-break', pri: 87, icon: '\u2615', title: away.name + ' is on a break (' + Sim.realSecs(away.brk.left) + '): the desk is yours', why: 'Staff take meal, rest and restroom breaks. While the clerk is away nobody checks parties in, so tap the desk and do it yourself, or hire a second clerk.', act: { k: 'staff' }, label: 'Staff', focus: focusOf(desk0) });
      for (const v of (s.vacant || []).slice(0, 1)) { const bc = bestCandidate(s, v.type); add({ id: 'vacant-' + v.type, pri: 85, icon: '\u{1F6AA}', title: v.name + ' quit: hire a new ' + Sim.STAFF_DEFS[v.type].name, why: 'An empty post puts more on everyone else, and their stress climbs. Hire a replacement (pick the shift in the Staff tab), or close the post if you do not need it.', act: bc && canPay(bc.c.wage) ? { k: 'hire', type: v.type, idx: bc.idx } : { k: 'staff' }, label: bc && canPay(bc.c.wage) ? 'Hire ' + bc.c.name.split(' ')[0] : 'Staff' }); }
      const sq = s.staff.filter(q => q.warned).sort((a, b) => b.stress - a.stress)[0];
      if (sq) add({ id: 'stress-' + sq.id, pri: 84, icon: '\u{1F635}', title: sq.name + ' is stressed (' + Math.round(sq.stress) + ') and may quit', why: 'Long hours, a busy post, angry guests and covering for missing co-workers wear staff down. A raise (+$5 a day) helps at once; so do a break, a day off, a Staff Room and fewer holes.', act: { k: 'raise', id: sq.id }, label: 'Raise +$5', focus: { x: sq.x, y: sq.y } });
      // send someone home early when the alley is quiet and he is near the warning level (Andy, Dec 7 2026)
      const hq = Sim.sendHomeHint(s);
      if (hq) add({ id: 'sendhome-' + hq.id, pri: 83, icon: '\u{1F3E0}', title: 'It is quiet: send ' + hq.name.split(' ')[0] + ' the ' + Sim.STAFF_DEFS[hq.type].name + ' home early (stress ' + Math.round(hq.stress) + ')', why: 'A quiet spell is the time to let a stressed worker go. They are paid for the half-day, their stress drops more than a break, and the post is empty for the rest of their shift.', act: { k: 'sendhome', id: hq.id }, label: 'Send home', focus: { x: hq.x, y: hq.y } });
      const holes = Sim.staffHoles(s).filter(h => h.half !== 'am' || s.dayTime < 54), wk = Sim.calHoles(s); // the count is the calendar's own (Dec 8 2026: "it wasn't always clear on the schedule when they were")
      if (holes.length && wk.length && !(s.vacant || []).length) add({ id: 'holes', pri: 63, icon: '\u{1F552}', title: holes[0].text + ' · ' + wk.length + ' hole' + (wk.length > 1 ? 's' : '') + ' on the calendar this week (first: ' + Sim.holeText(s, wk[0]) + ')', holes: wk.length, why: 'Each worker has a shift (morning or evening) and 2 days off a week, so one person cannot cover the whole week. The calendar marks every hole in red: tap one to fill it from the crew, hire for that shift, or ask the Scheduler. Holes put stress on everyone else.', act: { k: 'cal', holes: true }, label: 'Show the holes' });
      if (s.staff.length >= 3 && !Sim.count(s, 'staffroom') && s.staff.some(q => (q.stress || 0) >= 45)) add({ id: 'staffroom', pri: 44, icon: '\u{1F6CB}', title: 'Build a Staff Room (' + money(Sim.costOf(s, 'staffroom')) + '): breaks there calm staff twice as fast', why: 'Stress builds a little slower for everyone with a Staff Room, and fewer people quit.', act: { k: 'tool', type: 'staffroom' }, label: 'Pick it up' }); }
    // jobs you gave a worker who quit, was let go or has no shift this week (Dec 9 2026): hand them to someone else
    for (const role of [...new Set((s.orphans || []).map(j => j.role))].slice(0, 2)) { const mine = s.orphans.filter(j => j.role === role), n = mine.length, c = Sim.jobCands(s, mine[0])[0], nm = (Sim.STAFF_DEFS[role] || { name: role }).name, bc = !c && bestCandidate(s, role), at = mine.map(j => Sim.jobAt(s, j)).find(Boolean);
      add({ id: 'orphans-' + role, pri: 85, icon: '\u{1F4CB}', title: mine[0].from.split(' ')[0] + ' ' + (mine[0].why || 'left') + ': ' + n + ' job' + (n > 1 ? 's' : '') + ' you gave ' + (n > 1 ? 'need' : 'needs') + ' a new ' + nm.toLowerCase() + (c ? ': hand ' + (n > 1 ? 'them' : 'it') + ' to ' + c.name.split(' ')[0] : ''), jobs: mine.map(j => Sim.jobText(s, j)),
        why: (n > 1 ? 'They are' : 'It is') + ' waiting: ' + mine.map(j => Sim.jobText(s, j)).join(', ') + '. ' + (c ? c.name + ' is ' + (c.now ? 'on now' : 'in ' + whenShort(c.when)) + '.' : 'Nobody else does that job yet: hire a ' + nm + '.'),
        act: c ? { k: 'reassign', role, staff: c.id } : bc && canPay(bc.c.wage) ? { k: 'hire', type: role, idx: bc.idx } : { k: 'staff' }, label: c ? 'Hand to ' + c.name.split(' ')[0] : bc && canPay(bc.c.wage) ? 'Hire a ' + nm : 'Staff', focus: at || null }); }
    for (const o of s.objects) if (o.closed) add({ id: 'restore-' + o.id, pri: 93, icon: '\u{1F6A7}', title: o.flood ? nameOf(s, o) + ' is flooded: reopen it (' + money(Sim.restoreCost(o)) + ', the insurance pays a share back)' : nameOf(s, o) + ' was left too long and is CLOSED: restore it (' + money(Sim.restoreCost(o)) + ')', why: o.flood ? 'The storm flooded it. Each machine you reopen drains some of the water and the insurer pays a share of the claim.' : 'Broken, wrecked or filthy for two days, it shut down. A repair will not do now: it needs restoring. Guests notice closed things.', act: cash >= Sim.restoreCost(o) ? { k: 'restore', id: o.id } : null, label: 'Restore ' + money(Sim.restoreCost(o)), focus: focusOf(o) });
    if ((s.buzz || 0) < 50 && s.day >= 2) { const id = Sim.promoStatus(s, 'theme').ok ? 'theme' : Sim.promoStatus(s, 'promo').ok ? 'promo' : null, P = id && Sim.PROMOS[id];
      add({ id: 'buzz', pri: s.buzz < 30 ? 86 : 66, icon: '\u{1F4E3}', title: 'Buzz is fading (' + Math.round(s.buzz) + '): fewer guests come to a stale place' + (P ? '. Run a ' + P.name + ' (' + money(P.cost) + ')' : ''), why: 'Buzz drops every day nothing new happens. New attractions, events, bookings, theme nights and promotions bring it back. At ' + Math.round(s.buzz) + ' buzz, arrivals are at ' + Math.round(Sim.buzzMult(s) * 100) + '%.', act: P && cash >= P.cost ? { k: 'promo', id } : null, label: P ? 'Run it ' + money(P.cost) : '' }); }
    if ((s.lastTheft || 0) >= 2 || ((s.stolen && s.stolen.today) || 0) >= 2) {
      const sec = hasStaff(s, 'security'), dep = s.policy && s.policy.deposit;
      const act = !dep ? { k: 'policy', key: 'deposit' } : !Sim.count(s, 'locker') ? { k: 'tool', type: 'locker' } : Sim.count(s, 'camera') < 2 ? { k: 'tool', type: 'camera' } : !sec ? { k: 'staff' } : null;
      add({ id: 'theft', pri: 78, icon: '\u{1F575}', title: 'Things are going missing: ' + ((s.stolen || {}).balls || 0) + ' balls, ' + ((s.stolen || {}).pins || 0) + ' pins and ' + ((s.stolen || {}).shoes || 0) + ' pairs of shoes so far', why: 'Theft grows with unhappy guests, a messy floor and nobody watching. Fixes: a shoe deposit, Ball Lockers, Security Cameras, a Security guard.', act, label: !dep ? 'Take a shoe deposit' : act && act.k === 'tool' ? 'Pick it up' : act ? 'Show me' : '' });
    }
    { const M = s.marge; if (M && M.stage && !(Sim.margeShut && Sim.margeShut(s))) { // Marge's empire (Dec 7 2026)
      const pro = Sim.count(s, 'proshop'), act = !pro && Sim.isUnlocked(s, 'proshop') ? { k: 'tool', type: 'proshop' } : null;
      add({ id: 'marge', pri: 60 + 6 * M.stage, icon: '\u{1F45C}', title: Sim.EMPIRE.names[M.stage] + ' is taking ' + Math.round(Sim.margeCut(s, 'shop') * 100) + '% of your shop and shoe takings', why: 'Marge sells your stolen balls outside the door. Report her (Data > Balls, ' + money(Sim.EMPIRE.reportCost) + ') to shut her down for a few days, catch her with Security and Cameras, or ' + (pro ? 'keep the Pro Shop stocked and fairly priced' : 'open a Pro Shop and undercut her') + '.', act, label: act ? 'Pick it up' : '' }); } }
    for (const o of s.objects) if (!o.closed && Sim.DEFS[o.type].kind === 'attraction' && (o.age || 0) >= 10 && Sim.maxCond(o) <= 85) { add({ id: 'renew-' + o.id, pri: 40, icon: '\u{1F504}', title: nameOf(s, o) + ' is ' + o.age + ' days old: repairs only reach ' + Sim.maxCond(o) + '%. Replace it (' + money(Sim.renewCost(o)) + ')', why: 'Old equipment wears faster and never comes back to full. Replacing it makes it new again, and guests like new.', act: cash >= Sim.renewCost(o) ? { k: 'renew', id: o.id } : null, label: 'Replace ' + money(Sim.renewCost(o)), focus: focusOf(o) }); break; }

    // --- the floor is getting full: more land (fix 2)
    { const nx = Sim.PLOTS[s.plot + 1]; if (nx) { const P = Sim.PLOTS[s.plot], area = (P.x1 - P.x0) * (P.y1 - P.y0); let used = 0; for (const o of s.objects) used += o.w * o.h;
        const full = used / area > 0.3 || s.guests.length > Sim.GUEST_CAP[s.plot] * 0.7;
        if (full) add({ id: 'expand', pri: cash >= nx.cost ? 70 : 38, icon: '\u{1F3D7}', title: (cash >= nx.cost ? 'The floor is filling up: buy more land (' + money(nx.cost) + ')' : 'The floor is filling up: save ' + money(nx.cost) + ' for more land (' + money(nx.cost - cash) + ' to go)'), why: 'More land means room for more lanes and attractions, and room for ' + (Sim.GUEST_CAP[s.plot + 1] - Sim.GUEST_CAP[s.plot]) + ' more guests at once. Tap the grey floor or the Expand sign on it.', act: cash >= nx.cost ? { k: 'plot' } : null, label: 'Buy land ' + money(nx.cost) }); } }

    // --- broken things nobody is fixing
    const handy = hasStaff(s, 'handyman');
    const queued = new Set(); for (const q of s.staff) for (const j of Sim.jobsOf(q)) if (j.k === 'repair') queued.add(j.target); // handed to someone already (Dec 9 2026)
    for (const o of s.objects) {
      if (!o.broken || DEFS[o.type].kind === 'decor' || o.repairing || queued.has(o.id)) continue;
      add({ id: 'repair-' + o.id, pri: (o.type === 'lane' ? 90 : 76) - (handy ? 30 : 0), icon: '\u{1F527}', title: nameOf(s, o) + ' is broken' + (handy ? ' and the Handyman has not got to it yet' : ' and nobody is repairing it'),
        why: (o.derelict ? 'The last owner boarded it up: it earns nothing until it is repaired. ' : 'Broken attractions earn nothing and annoy guests. ') + 'A repair costs ' + money(Sim.repCost(o)) + ' now' + (handy ? (o.derelict ? ', or the Handyman does it for free (a long job).' : '.') : '; a Handyman (Staff tab) would do it for you all day.'),
        act: cash >= Sim.repCost(o) ? { k: 'repair', id: o.id } : null, label: 'Repair ' + money(Sim.repCost(o)), focus: focusOf(o) });
    }
    if (!handy && (s.objects.some(o => o.broken) || s.stats.breakdowns >= 2)) {
      const bc = bestCandidate(s, 'handyman');
      // only push a daily wage when the till can carry about a week of it (a first-timer hired one at $136 and went red: playtest, Dec 2026)
      if (bc) add({ id: 'hire-handyman', pri: canPay(bc.c.wage) ? 72 : 40, icon: '\u{1F9F0}', title: 'Hire a Handyman (' + bc.c.name + ', ' + money(bc.c.wage) + '/day)', why: 'Things keep breaking (' + s.stats.breakdowns + ' so far). A Handyman repairs on his own so you never have to.' + (canPay(bc.c.wage) ? '' : ' Wait until a day makes ' + money(bc.c.wage) + ' profit or you have ' + money(bc.c.wage * 10) + '; until then, repair by hand ($75).'), act: canPay(bc.c.wage) ? { k: 'hire', type: 'handyman', idx: bc.idx } : { k: 'staff' }, label: canPay(bc.c.wage) ? 'Hire' : 'Show me' });
    }

    // --- shoes (Dec 7 2026: always needed; the Front Desk is the shoe counter and hands them out at check-in)
    if (Sim.shoesOn(s) && lanes.length && s.day <= 2 && !ui(s).shoesTold) add({ id: 'shoes-intro', pri: 58, icon: '\u{1F45F}', title: 'Bowlers need rental shoes: the Front Desk hands them out at check-in', why: 'The desk holds ' + Sim.SHOES_AT_DESK + ' pairs (you start with a few of each size) and sprays returned pairs clean, slowly. No clean pair in their size, no bowling. Buy sizes in Data > Shoes; Shoe Racks by the desk hold 16 more; a Sanitizer or a Shoe Cleaner keeps up with a crowd.', act: { k: 'data', tab: 'shoes' }, label: 'Show me' });
    if (Sim.shoesOn(s)) {
      const cap = Sim.shoeCapacity(s) - Sim.shoesOwned(s), cost = Sim.SHOE_PAIR_COST;
      let dirty = 0; for (const b of Sim.SHOE_BUCKETS) dirty += dirtyN(s, b.id);
      if (dirty >= 6 && Sim.cleanRate(s) <= Sim.count(s, 'desk') * Sim.DESK.spray + 1e-9) {
        const bc = unlockedStar('sanitizer') ? bestCandidate(s, 'shoecleaner') : null;
        add({ id: 'clean-shoes', pri: 84, icon: '\u{1F9FC}', title: dirty + ' rental pairs are dirty and the desk cannot spray them fast enough', why: 'Dirty shoes cannot be rented, so guests stall at the counter. A Shoe Cleaner (staff) or a Shoe Sanitizer (Amenities) fixes it for good.',
          act: bc && cash >= bc.c.wage * 3 ? { k: 'hire', type: 'shoecleaner', idx: bc.idx } : { k: 'tool', type: 'sanitizer' }, label: bc && cash >= bc.c.wage * 3 ? 'Hire cleaner' : 'Pick sanitizer', focus: focusOf(firstOf(s, 'shoes') || firstOf(s, 'desk')) }); // no Shoe Rack: the shoes are at the desk
      }
      let worst = null;
      for (const b of Sim.SHOE_BUCKETS) {
        const r = (D.shoes || {})[b.id] || { want: 0, miss: 0 };
        const cleaning = dirtyN(s, b.id) > 0 && Sim.cleanRate(s) > 0 && r.miss < 3; // a cleaned pair is about to come back: no need to buy
        if (Sim.cleanShoes(s, b.id) <= 0 && !cleaning && (r.miss > 0 || r.want > 0 || s.guests.length)) { if (!worst || r.miss > worst.r.miss) worst = { b, r }; }
      }
      if (worst) {
        const n = Math.min(4, cap, Math.floor((cash - 100) / cost));
        const f = focusOf(firstOf(s, 'shoes') || firstOf(s, 'desk'));
        if (cap <= 0) add({ id: 'shoes-full', pri: 80, icon: '\u{1F45F}', title: 'Guests cannot find ' + shoeLabel(worst.b.id) + ' shoes and the shelf is full: build Shoe Racks by the desk', why: 'The desk holds ' + Sim.SHOES_AT_DESK + ' pairs and each Shoe Racks 16 more, so you can stock more sizes.', act: { k: 'tool', type: 'shoes' }, label: 'Pick it up', focus: f });
        else if (n >= 1) add({ id: 'shoes-' + worst.b.id, pri: worst.r.miss > 0 ? 92 : 82, icon: '\u{1F45F}', title: "Guests can't find shoes in " + shoeLabel(worst.b.id) + ': buy ' + n + ' pair' + (n > 1 ? 's' : ''), why: 'Guests cannot bowl without clean shoes in their size (' + worst.r.miss + ' sent away so far). ' + n + ' pair' + (n > 1 ? 's cost ' : ' costs ') + money(n * cost) + '.', act: { k: 'buy', what: 'shoe', key: worst.b.id, n }, label: 'Buy ' + money(n * cost), focus: f });
      }
    }

    // --- balls
    {
      const owned = Sim.ballsOwned(s), inUse = s.guests.filter(q => q.state === 'using' && q.ballOut).length, free = owned - inUse;
      const room = Sim.ballCapacity(s) - owned;
      // one source of numbers with the Data screen (Sim.ballReport): recent misses, not lifetime ones (playtest Dec 7 2026)
      let wanted = null; for (const w of Sim.BALL_WEIGHTS) { const r = Sim.ballReport(s, w); if ((r.buy > 0 || r.full) && (!wanted || r.missed > wanted.r.missed)) wanted = { w, r }; }
      const ballCost = (w) => Sim.ballCost(w);
      if ((free <= 0 || owned < lanes.length || wanted) && room <= 0) add({ id: 'racks-full', pri: 78, icon: '\u{1F3B3}', title: 'Ball racks are full: build another Ball Rack', why: 'You need more balls (' + owned + ' for ' + lanes.length + ' lane' + (lanes.length > 1 ? 's' : '') + ') but each rack holds only 12.', act: { k: 'tool', type: 'ballrack' }, label: 'Pick it up', focus: focusOf(lanes[0]) });
      else if (free <= 0 || owned < lanes.length || wanted) {
        const w = wanted ? wanted.w : 12, c = ballCost(w), n = Math.max(1, Math.min(wanted ? wanted.r.buy || 2 : 2, room));
        if (cash >= c * n + 100) add({ id: 'balls-' + w, pri: free <= 0 ? 88 : 66, icon: '\u{1F3B3}', title: wanted ? 'Guests keep missing a ' + w + ' lb ball: buy ' + n : (free <= 0 ? 'No free bowling balls right now: buy ' + n : 'Only ' + owned + ' balls for ' + lanes.length + ' lanes: buy ' + n), why: (wanted ? ballLine(s, w) + ' ' : '') + 'A lane with no ball sits idle. ' + n + ' x ' + w + ' lb ball' + (n > 1 ? 's' : '') + ' costs ' + money(c * n) + '.', act: { k: 'ball', key: w, n }, label: 'Buy ' + money(c * n), focus: focusOf(lanes[0]) });
      }
    }

    // --- groups at the lanes: a Lane Table by the lane door, then a Server for table orders (Dec 2026)
    {
      const groups = lanes.filter(o => o.anim && o.anim.players && o.anim.players.length > 1);
      const tables = s.objects.filter(o => o.type === 'lanetable'), food = s.objects.some(o => Sim.DEFS[o.type].kind === 'snack'), server = s.staff.some(q => q.type === 'server');
      if (groups.length && !tables.length && cash >= Sim.costOf(s, 'lanetable') + 100) add({ id: 'lanetable', pri: 52, icon: '\u{1FA91}', title: 'Groups are bowling: add a Lane Table by a lane (' + money(Sim.costOf(s, 'lanetable')) + ')', why: 'Bowlers waiting their turn sit at it, just below the lane by its door. Comfier games; with a Server they order food there too.', act: { k: 'tool', type: 'lanetable' }, label: 'Pick table', focus: focusOf(groups[0]) });
      else if (tables.length && food && !server && s.stars >= ((Sim.STAFF_DEFS || {}).server || { unlock: 1 }).unlock) {
        const bc = bestCandidate(s, 'server');
        if (bc && canPay(bc.c.wage)) add({ id: 'hire-server', pri: 48, icon: '\u{1F37D}', title: 'Hire a Server (' + bc.c.name + ', ' + money(bc.c.wage) + '/day)', why: 'Bowlers at your Lane Tables would order food and drinks if someone brought them. A Server carries orders from the Snack Bar.', act: { k: 'hire', type: 'server', idx: bc.idx }, label: 'Hire', focus: focusOf(tables[0]) });
      }
    }

    // --- empty menus
    for (const t of ['snack', 'pizza', 'soda']) {
      const o = firstOf(s, t); if (!o || Sim.MENU_IDS.some(id => s.menu[id] && Sim.MENU[id].at === t)) continue;
      const item = Sim.MENU_IDS.filter(id => Sim.MENU[id].at === t && Sim.isUnlocked(s, Sim.MENU[id].at)).sort((a, b) => Sim.MENU[a].fee - Sim.MENU[b].fee)[0];
      if (item) add({ id: 'menu-' + t, pri: 86, icon: '\u{1F968}', title: 'The ' + DEFS[t].name + ' has nothing on the menu: stock ' + Sim.MENU[item].name, why: 'An empty counter makes hungry guests furious. ' + Sim.MENU[item].name + ' costs ' + money(Sim.MENU[item].fee) + '/day to keep on the menu.', act: { k: 'menu', id: item }, label: 'Stock it', focus: focusOf(o) });
    }

    // --- prizes
    if (Sim.count(s, 'prizecounter') && Sim.prizeStockTotal(s) === 0) {
      const id = Sim.PRIZE_IDS.slice().sort((a, b) => Sim.PRIZES[a].cost - Sim.PRIZES[b].cost)[0], P = Sim.PRIZES[id], c = P.cost * Sim.PRIZE_LOT;
      add({ id: 'prizes-empty', pri: 83, icon: '\u{1F381}', title: 'The Prize Counter is empty: buy ' + Sim.PRIZE_LOT + ' ' + P.name + 's', why: 'Guests are hoarding tickets they cannot spend. ' + Sim.PRIZE_LOT + ' ' + P.name + 's cost ' + money(c) + '.', act: cash >= c + 100 ? { k: 'prize', id } : { k: 'data', tab: 'prizes' }, label: cash >= c + 100 ? 'Buy ' + money(c) : 'Show me', focus: focusOf(firstOf(s, 'prizecounter')) });
    }

    // --- basic amenities guests are asking for
    const hungry = s.guests.filter(g => g.hunger < 28).length, needy = s.guests.filter(g => g.bladder < 22).length;
    if (hungry > 2 && !Sim.count(s, 'snack')) add({ id: 'need-snack', pri: 74, icon: '\u{1F968}', title: hungry + ' guests are hungry: build a Snack Bar (' + money(Sim.costOf(s, 'snack')) + ')', why: 'Hungry guests get grumpy and leave early. Snack income is also pure profit.', act: { k: 'tool', type: 'snack' }, label: 'Pick it up' });
    if (needy > 2 && !Sim.count(s, 'restroom')) add({ id: 'need-restroom', pri: 75, icon: '\u{1F6BB}', title: needy + ' guests need a restroom: build one (' + money(Sim.costOf(s, 'restroom')) + ')', why: 'Nobody has said it out loud, but everybody is thinking it.', act: { k: 'tool', type: 'restroom' }, label: 'Pick it up' });
    if (s.litter.length > 10 && !hasStaff(s, 'janitor')) { const bc = bestCandidate(s, 'janitor'); if (bc) add({ id: 'hire-janitor', pri: 68, icon: '\u{1F9F9}', title: 'Litter is piling up: hire a Janitor (' + money(bc.c.wage) + '/day)', why: 'Litter drags down guest mood and rating. ' + bc.c.name + ' (skill ' + bc.c.skill + ') is the best value on offer.', act: canPay(bc.c.wage) ? { k: 'hire', type: 'janitor', idx: bc.idx } : { k: 'staff' }, label: canPay(bc.c.wage) ? 'Hire' : 'Show me', focus: { x: s.litter[0].x, y: s.litter[0].y } }); }
    if (lanes.length && Sim.lanesCovered(s) < 1) add({ id: 'ball-return', pri: 62, icon: '\u{1F501}', title: 'Some lanes have no Ball Return or Ball Runner: build a Ball Return (' + money(Sim.costOf(s, 'ballreturn')) + ')', why: 'Without one, games run up to 45% slower. A Ball Return covers two lanes.', act: { k: 'tool', type: 'ballreturn' }, label: 'Pick it up', focus: focusOf(lanes[0]) });

    // --- contracts that will fail
    if (s.contracts && Sim.contractsOpen(s)) {
      const soon = Sim.contractsBooked(s).filter(c => (c.phase === 'booked' || c.phase === 'prep') && !Sim.reqStatus(s, c).ready).sort((a, b) => a.day - b.day)[0];
      if (soon) {
        const st = Sim.reqStatus(s, soon), q = st.reqs.find(x => !x.ok), r = q.r, days = soon.day - s.day;
        let act = { k: 'data', tab: 'contracts' }, label = 'Show me';
        if (r.k === 'shoe') { const n = Math.max(1, Math.min(r.n - q.have, Sim.shoeCapacity(s) - Sim.shoesOwned(s))); if (Sim.shoesOn(s) && cash >= n * Sim.SHOE_PAIR_COST + 100 && Sim.shoeCapacity(s) > Sim.shoesOwned(s)) { act = { k: 'buy', what: 'shoe', key: r.b, n }; label = 'Buy ' + money(n * Sim.SHOE_PAIR_COST); } }
        else if (r.k === 'ball') { const n = Math.max(1, Math.min(r.n - q.have, Sim.ballCapacity(s) - Sim.ballsOwned(s))); if (cash >= n * Sim.ballCost(r.w) + 100 && Sim.ballCapacity(s) > Sim.ballsOwned(s)) { act = { k: 'ball', key: r.w, n }; label = 'Buy ' + money(n * Sim.ballCost(r.w)); } }
        else if (r.k === 'menu') { act = { k: 'menu', id: r.id }; label = 'Stock it'; }
        else if (r.k === 'obj' && DEFS[r.type]) { act = { k: 'tool', type: r.type }; label = 'Pick it up'; }
        add({ id: 'contract-' + soon.id, pri: days <= 1 ? 87 : 58, icon: '\u{1F4DE}', title: 'The ' + Sim.CTYPES[soon.type].name + ' for ' + soon.client + (days <= 0 ? ' is today' : days === 1 ? ' is tomorrow' : ' is in ' + days + ' days') + ': missing ' + q.label, why: 'Miss a requirement and the booking fails, costing the deposit, a penalty and some reputation.', act, label });
      }
    }

    // --- crowd control: a long queue means the price can go up
    for (const o of s.objects) {
      const d = DEFS[o.type]; if (d.kind !== 'attraction' || o.broken || !(d.price > 0)) continue;
      // one click to a sensible price, not a dollar at a time (playtest, Dec 2026: fifteen "Raise $1" clicks in two days)
      const to = Math.round(d.price * 1.25);
      if (o.queue.length >= 4 && o.price < to) add({ id: 'price-' + o.id, pri: 32, icon: '\u{1F4B0}', title: nameOf(s, o) + ' has ' + o.queue.length + ' guests waiting: raise the price to ' + money(to), why: 'A queue means demand beats supply. A little over the usual price is fine; past about 1.3x adults (and sooner kids and teens) start walking away and calling it too expensive. Or build another one.', act: { k: 'price', id: o.id, to }, label: 'Raise to ' + money(to), focus: focusOf(o) });
    }

    // --- tired of restocking? automate it
    const u = ui(s);
    if (u.restocked && Sim.shoesOn(s) && s.auto && !s.auto.shoes.on && s.stars >= 1) add({ id: 'auto-shoes', pri: 36, icon: '\u{1F916}', title: 'Tired of restocking shoes? Turn on auto-restock', why: 'Auto rules buy a pair whenever a size runs low (and cash is over $400). You can switch them off in Data > Auto.', act: { k: 'auto', key: 'shoes' }, label: 'Turn on' });
    if (u.restocked && s.auto && !s.auto.balls.on && lanes.length >= 2 && s.stars >= 1) add({ id: 'auto-balls', pri: 35, icon: '\u{1F916}', title: 'Auto-restock bowling balls so lanes never go idle', why: 'Keeps at least one ball of each wanted weight. Only spends when cash is over $400.', act: { k: 'auto', key: 'balls' }, label: 'Turn on' });

    // --- quiet stretch: a new kind of fun brings more guests (the spawn rate grows with attraction types). Playtest, Dec 2026:
    //     a first-timer waited days with nothing to do while saving for star 2.
    {
      const have = new Set(s.objects.filter(o => DEFS[o.type].kind === 'attraction').map(o => o.type));
      const pickT = Object.keys(DEFS).filter(t => DEFS[t].kind === 'attraction' && !DEFS[t].noVariety && unlockedStar(t) && !have.has(t) && cash >= Sim.costOf(s, t) + 400).sort((a, b) => Sim.costOf(s, a) - Sim.costOf(s, b))[0];
      if (pickT && have.size < 4) add({ id: 'grow-' + pickT, pri: 34, icon: '\u{1F3A0}', title: 'Add ' + (/^[AEIOU]/.test(DEFS[pickT].name) ? 'an ' : 'a ') + DEFS[pickT].name + ' (' + money(Sim.costOf(s, pickT)) + '): a new kind of fun brings more guests', why: 'More kinds of attractions mean more guests walk in every day, and each one pays for itself. ' + DEFS[pickT].blurb, act: { k: 'tool', type: pickT }, label: 'Pick it up' });
    }

    // --- more ways to earn (Dec 10 2026): money has been thin for a few days and a money maker the player has not tried is open
    { const H = (s.hist || []).slice(-3), thin = H.length >= 2 && H.reduce((a, h) => a + h.net, 0) / H.length < 250;
      if (thin && cash < 1500) { const p = earnPick(s); if (p) add({ id: 'earn-' + p.id, pri: 33, icon: '\u{1F4B5}', title: p.title, why: p.why, act: p.act, label: p.label }); } }

    // --- coupon days (ours and MegaBowl's): get ready
    { const tm = (s.coupons || []).find(c => c.day === s.day + 1), td = Sim.couponToday(s);
      if (tm || td) { const clerk = hasStaff(s, 'clerk'), shoesLow = Sim.shoesOn(s) && Sim.SHOE_BUCKETS.some(b => Sim.cleanShoes(s, b.id) < 3);
        add({ id: 'coupon', pri: td ? 72 : 60, icon: '\u{1F39F}', title: (td ? 'Coupon day today' : 'Coupon day tomorrow') + ': ' + (!clerk && Sim.clerkUnlocked(s) ? 'get a Desk Clerk on the desk' : shoesLow ? 'stock up on shoes' : 'stock shoes and balls, check the lanes'), why: 'About ' + Math.round((Sim.COUPON.crowd - 1) * 100) + '% more guests come, mostly budget ones who spend less. Long desk lines make parties walk out; empty shoe shelves send bowlers home.', act: !clerk && Sim.clerkUnlocked(s) ? { k: 'staff' } : { k: 'data', tab: shoesLow ? 'shoes' : 'balls' }, label: 'Show me' }); }
      if (s.rivalCoupon === s.day || s.rivalCoupon === s.day + 1) add({ id: 'rivalcoupon', pri: 46, icon: '\u{1F574}', title: 'MegaBowl runs a coupon day ' + (s.rivalCoupon === s.day ? 'today' : 'tomorrow') + ': fewer guests', why: 'Answer it with a coupon day of your own, a Theme Night or flyers, or just keep the regulars happy.', act: Sim.promoStatus(s, 'promo').ok && cash >= Sim.PROMOS.promo.cost ? { k: 'promo', id: 'promo' } : null, label: 'Flyers ' + money(Sim.PROMOS.promo.cost) }); }

    // --- prices scaring people off (fix 8)
    { const v = Sim.valueRating(s), sk = s.stats.priceySkips || 0;
      if (v.level >= 140 || (v.level >= 120 && sk >= 5)) { const top = s.objects.filter(o => Sim.DEFS[o.type].price > 0 && Sim.DEFS[o.type].kind === 'attraction').sort((a, b) => b.price / Sim.DEFS[b.type].price - a.price / Sim.DEFS[a.type].price)[0];
        add({ id: 'prices', pri: v.level >= 170 ? 84 : 62, icon: '\u{1F4B8}', title: 'Prices are scaring guests off (value: ' + v.word + ', ' + v.level + '% of usual)' + (top ? ': lower the ' + nameOf(s, top) + ' to ' + money(Sim.DEFS[top.type].price) : ''), why: sk + ' times a guest walked away from something because of the price. High prices mean fewer guests (' + Math.round(v.mult * 100) + '% of arrivals), shorter visits and "Too expensive" reviews.', act: top ? { k: 'price', id: top.id, to: Sim.DEFS[top.type].price } : null, label: top ? 'Lower to ' + money(Sim.DEFS[top.type].price) : '', focus: focusOf(top) }); } }

    // --- the cosmic price (Dec 12 2026): last night's crowd was big and happy, raise it; it grumbled, lower it
    { const R = s.lastReport && s.lastReport.cosmic, p = Sim.cosmicPrice(s), fair = Math.floor(Sim.cosmicFair(s) * 2) / 2, nl = lanes.length;
      if (R && nl && !Sim.isCosmic(s)) {
        if (R.pricey >= 3 && p > 0) { const to = Math.max(0, Math.min(p - 0.5, fair - 0.5)); add({ id: 'cosmic-down', pri: 52, icon: '\u{1F319}', title: R.pricey + ' night guests said cosmic bowling was too pricey: make it ' + cosmicPlus(to) + ' a game', why: 'Right now the night crowd thinks about ' + cosmicPlus(fair) + ' extra is fair. Past that they grumble, fewer bowl, and fewer come at night.', act: { k: 'cosmic', to }, label: 'Make it ' + cosmicPlus(to), focus: focusOf(lanes[0]) }); }
        else if (R.pricey === 0 && R.games >= Math.max(4, nl * 2) && s.rating >= 55 && p + 0.5 <= fair) { const to = fair; add({ id: 'cosmic-up', pri: 31, icon: '\u{1F319}', title: 'Last night\'s cosmic crowd was big and happy (' + R.games + ' games): charge ' + cosmicPlus(to) + ' for cosmic bowling', why: 'Night bowlers pay a little more for the lights and music. With your buzz and rating they think about ' + cosmicPlus(fair) + ' extra is fair; past that they grumble and fewer come.', act: { k: 'cosmic', to }, label: 'Make it ' + cosmicPlus(to), focus: focusOf(lanes[0]) }); }
      } }

    // --- when cosmic starts (Dec 12 2026): last night's grumbles, with one tap to move it
    { const R = s.lastReport && s.lastReport.cosmic; if (R && R.start !== undefined && lanes.length && !Sim.isCosmic(s)) {
      if (R.dark >= 3) { const to = Math.min(Sim.START.max, Math.max(R.start + 20, R.darkOK - Sim.START.tol)); add({ id: 'cosmic-later', pri: 50, icon: '\u{1F319}', title: R.dark + ' guests said it got too dark too early: start cosmic at ' + Sim.clockHM((to - 600) / 6), why: 'Families with kids find it too dark before about ' + Sim.clockHM((R.darkOK - 600) / 6) + ' (later in summer, with more kids). They grumble, leave sooner, and fewer kids come in the evening.', act: { k: 'cosmicstart', to }, label: 'Start at ' + Sim.clockHM((to - 600) / 6), focus: focusOf(lanes[0]) }); }
      else if (R.late >= 3 || R.short >= 3) { const to = Math.max(Sim.START.min, Math.min(R.start - 30, R.owlLate)); add({ id: 'cosmic-earlier', pri: 50, icon: '\u{1F319}', title: (R.late + R.short) + ' night owls said cosmic starts too late: start it at ' + Sim.clockHM((to - 600) / 6), why: 'Teens and grown-ups who come for cosmic want it by about ' + Sim.clockHM((R.owlLate - 600) / 6) + ' (earlier with more buzz). Starting later, fewer come in the evening and the night is too short for a glow game.', act: { k: 'cosmicstart', to }, label: 'Start at ' + Sim.clockHM((to - 600) / 6), focus: focusOf(lanes[0]) }); } } }
    // --- late nights (Dec 12 2026): a booked night with nobody for a post
    for (const day of [s.day, s.day + 1]) { const st = Sim.lateStatus(s, day); if (!st || !st.holes) continue; const miss = st.needs.filter(n => !n.ok), can = miss.filter(n => s.staff.some(q => q.type === n.type && (q.stress || 0) <= Sim.LATE.noAbove)), none = miss.filter(n => n.none);
      add({ id: 'latecrew-' + day, pri: day === s.day ? 88 : 70, icon: st.icon, title: st.name + ' ' + (day === s.day ? 'tonight' : 'tomorrow') + ': nobody for the late ' + miss.map(n => n.role.toLowerCase()).join(' and ') + ' shift', why: 'After 10 PM only the late crew works. Each empty post makes every guest grumpier by the minute; angry guests ask for their money back and the floor is left a mess. ' + (none.length ? 'You have no ' + none.map(n => n.role.toLowerCase()).join(' or ') + ' at all: hire one. ' : '') + 'A late shift pays ' + Sim.LATE.pay + 'x the hourly wage (at least $' + Sim.LATE.minPay + ').',
        act: can.length ? { k: 'latecrew', day } : { k: 'staff' }, label: can.length ? 'Ask them to stay late' : 'Hire (Staff tab)' }); }

    // --- money trouble
    if (cash < 300) add({ id: 'low-cash', pri: 70, icon: '\u{1F4C9}', title: 'Cash is very low (' + money(cash) + '): hold off building and check ticket prices', why: 'Wages and upkeep come out at the end of every day. Raise prices a little on busy attractions, and do not buy anything you do not need.', act: null });

    // --- a juicy contract on the board needs a Fun zone attraction you have not built yet (Dec 9 2026)
    if (s.contracts && Sim.fzContractOk) for (const o of s.contracts.offers || []) { const T = Sim.CTYPES[o.type]; if (!T || !T.fz) continue;
      const miss = T.needs.filter(t => !Sim.count(s, t)); if (!miss.length || !miss.every(t => unlockedStar(t))) continue; const cost = miss.reduce((a, t) => a + Sim.costOf(s, t), 0);
      if (o.pay < 500) continue; add({ id: 'fz-ctr-' + o.type, pri: cash >= cost + 300 ? 34 : 16, icon: T.icon, title: 'Build ' + miss.map(t => 'a ' + DEFS[t].name).join(' and ') + ' (' + money(cost) + ') for the ' + money(o.pay) + ' ' + T.name, why: o.client + ' want it (Contracts). ' + T.name + ' needs ' + miss.map(t => DEFS[t].name).join(' and ') + '; the contract pays it back and the attraction keeps earning.', act: { k: 'tool', type: miss[0] }, label: 'Pick it up' }); break; }
    // --- the Fun zone (Dec 9 2026): a course with problems, skaters falling with nobody to help, a course still on the starter
    if (Sim.fzInfo) for (const o of s.objects) {
      if (o.type === 'laser' || o.type === 'minigolf') { const sc = Sim.courseScore(o), nm = o.type === 'laser' ? 'laser tag' : 'mini golf';
        if (o.course && sc.q < 50 && sc.bad.length) add({ id: 'fz-course-' + o.id, pri: 36, icon: o.type === 'laser' ? '\u{1F3AF}' : '\u26F3', title: 'Your ' + nm + ' course: ' + sc.bad[0].toLowerCase() + ' (' + sc.q + '/100)', why: sc.words.join(' · ') + '. A better course is more fun, fairly worth more and gets better reviews; a bad one gets complaints.', act: { k: 'fz', fz: 'design', id: o.id }, label: 'Design course' });
        else if (!o.course && s.day >= 2 && (o.uses || 0) >= 6) add({ id: 'fz-start-' + o.id, pri: 18, icon: o.type === 'laser' ? '\u{1F3AF}' : '\u26F3', title: 'Design your own ' + nm + ' course (the starter one scores ' + sc.q + '/100)', why: 'Tap the ' + DEFS[o.type].name + ', then Design course. ' + (o.type === 'laser' ? 'Cover, two ways between the bases, no dead ends, fog and black lights' : 'Water, sand, ramps, windmills and bridges, pars from 2 to 5') + ' make it more fun and worth a higher price.', act: { k: 'fz', fz: 'design', id: o.id }, label: 'Design course' });
      }
      if (o.type === 'theater' && Sim.cinemaInfo) { const I = Sim.cinemaInfo(s, o.id), so = I.today.soldout || [];
        if (so.length && I.screens < 3) { const sh = I.shows.find(x => x.key === so[so.length - 1]), up = Sim.upgradeInfo(s, o); if (sh && up && up.next) add({ id: 'fz-sold-' + o.id, pri: 38, icon: '\u{1F3AC}', title: 'Sold out the ' + sh.time + ' "' + sh.title + '": add ' + (I.screens === 1 ? 'a second screen' : 'the Mega Screen') + '? (' + money(up.cost) + ')', why: 'A sold-out show turns guests away at the door. Another screen plays a second film at the same time.', act: { k: 'fz', fz: 'upgrade', id: o.id }, label: 'Upgrade' }); }
        if (I.snk < Sim.CINEMA.restockAt && !I.staff.concession) add({ id: 'fz-pop-' + o.id, pri: I.snk ? 42 : 60, icon: '\u{1F37F}', title: I.snk ? 'The popcorn machine is nearly empty (' + I.snk + ' left)' : 'The popcorn machine is EMPTY: moviegoers are complaining', why: 'Popcorn is the theater\'s real money. Restock it, or hire a Concession Clerk to keep it full.', act: { k: 'fz', fz: 'restock', id: o.id }, label: 'Restock' });
        if (I.today.breaks && !s.staff.some(q => q.type === 'projectionist')) { const bc = bestCandidate(s, 'projectionist'); add({ id: 'fz-proj', pri: 44, icon: '\u{1F39E}', title: 'A film stopped mid-show: hire a Projectionist' + (bc ? ' (' + money(bc.c.wage) + '/day)' : ''), why: 'Without one, films break and the audience wants its money back.', act: bc ? { k: 'hire', type: 'projectionist', idx: bc.idx } : { k: 'staff' }, label: bc ? 'Hire' : 'Staff' }); }
        if (I.mess >= Sim.CINEMA.messy && !s.staff.some(q => q.type === 'usher')) { const bc = bestCandidate(s, 'usher'); add({ id: 'fz-usher', pri: 36, icon: '\u{1F9F9}', title: 'The theater is a mess between shows: hire an Usher', why: 'A messy room lowers moviegoers\' mood and the rating. An Usher sweeps it after every show.', act: bc ? { k: 'hire', type: 'usher', idx: bc.idx } : { k: 'staff' }, label: bc ? 'Hire' : 'Staff' }); }
        if (I.offers.length && !I.lib.some(L => L.daysLeft > 1) ) add({ id: 'fz-films-' + o.id, pri: 30, icon: '\u{1F39E}', title: 'Your films are ending: the distributor has ' + I.offers.length + ' new ones', why: 'License a new film in the theater\'s Showtimes board. Blockbusters cost more and draw crowds.', act: { k: 'fz', fz: 'showtimes', id: o.id }, label: 'Showtimes' });
      }
      if (o.type === 'rink' && s.fz && s.fz.day === s.day && s.fz.falls - s.fz.helped >= 3 && !s.staff.some(q => q.type === 'rinkguard') && Sim.isUnlocked(s, 'rink')) {
        const bc = bestCandidate(s, 'rinkguard'); add({ id: 'fz-guard', pri: 40, icon: '\u{1F6FC}', title: (s.fz.falls - s.fz.helped) + ' skaters fell today with nobody to help: hire a Rink Guard' + (bc ? ' (' + money(bc.c.wage) + '/day)' : ''), why: 'Fallers who are helped up laugh it off; the rest grumble and some write about it. A worn floor makes it worse: keep the rink resurfaced (the Handyman does it).', act: bc ? { k: 'hire', type: 'rinkguard', idx: bc.idx } : { k: 'staff' }, label: bc ? 'Hire' : 'Staff' });
      }
    }

    // --- next star
    const g = Sim.goalProgress(s).find(x => !x.done);
    if (g) {
      const unmet = g.reqs.filter(r => !r.met);
      for (const r of unmet) {  // every unmet requirement can yield a tip; actionable ones outrank the "keep going" ones
        const last = unmet.length === 1, tail = last ? ', which completes the goal for star ' + g.star : ', one step toward star ' + g.star;
        const buildable = { lanes: 'lane', bumper: 'bumper', laser: 'laser', restroom: 'restroom' }[r.id];
        if (buildable && unlockedStar(buildable)) {
          const c = Sim.costOf(s, buildable), nm = DEFS[buildable].name;
          add({ id: 'goal-' + r.id, pri: cash >= c + 150 ? 52 : 22, icon: '⭐', title: cash >= c + 150 ? 'You can afford the ' + nm + ' (' + money(c) + ')' + tail : 'Save up ' + money(c) + ' for the ' + nm + tail, why: 'Goal "' + r.label + '" is ' + r.value + '/' + r.target + '. Stars unlock new attractions, staff and land.', act: { k: 'tool', type: buildable }, label: 'Pick it up' });
        } else if (r.id === 'attypes') {
          const type = Object.keys(DEFS).filter(t => DEFS[t].kind === 'attraction' && !DEFS[t].noVariety && unlockedStar(t) && !Sim.count(s, t)).sort((a, b) => Sim.costOf(s, a) - Sim.costOf(s, b))[0];
          if (type) { const c = Sim.costOf(s, type); add({ id: 'goal-attypes', pri: cash >= c + 150 ? 50 : 21, icon: '⭐', title: (cash >= c + 150 ? 'You can afford a ' : 'Save up ' + money(c) + ' for a ') + DEFS[type].name + (cash >= c + 150 ? ' (' + money(c) + ')' : '') + ': a new kind of attraction' + tail, why: 'Goal "' + r.label + '" is ' + r.value + '/' + r.target + '. Variety also keeps guests from getting bored.', act: { k: 'tool', type }, label: 'Pick it up' }); }
        } else if (r.id === 'plot') {
          const nx = Sim.PLOTS[s.plot + 1]; if (nx) add({ id: 'goal-plot', pri: cash >= nx.cost + 300 ? 48 : 20, icon: '⭐', title: cash >= nx.cost + 300 ? 'You can afford more land (' + money(nx.cost) + ')' + tail : 'Save up ' + money(nx.cost) + ' for more land' + tail, why: 'Goal "' + r.label + '" is ' + r.value + '/' + r.target + '. More land means room for more attractions.', act: cash >= nx.cost + 300 ? { k: 'plot' } : null, label: 'Buy land ' + money(nx.cost) });
        } else if (r.id === 'staff') {
          const type = ['handyman', 'janitor', 'mascot', 'ballrunner'].find(t => !hasStaff(s, t)), bc = type && bestCandidate(s, type);
          if (bc) add({ id: 'goal-staff', pri: cash >= bc.c.wage * 4 ? 44 : 19, icon: '⭐', title: 'Hire a ' + Sim.STAFF_DEFS[type].name + ' (' + money(bc.c.wage) + '/day)' + tail, why: 'Goal "' + r.label + '" is ' + r.value + '/' + r.target + '. More staff also means fewer chores for you.', act: cash >= bc.c.wage * 4 ? { k: 'hire', type, idx: bc.idx } : { k: 'staff' }, label: cash >= bc.c.wage * 4 ? 'Hire' : 'Show me' });
        } else if (r.id === 'rating' || r.id === 'served' || r.id === 'cash') {
          add({ id: 'goal-' + r.id, pri: 12, icon: '⭐', title: r.label + ' is ' + Math.floor(r.value) + '/' + r.target + ' for star ' + g.star, why: r.id === 'rating' ? 'Rating rises when guests are fed, relaxed and not waiting. Fix the problems above, then add benches, plants and a Janitor.' : r.id === 'cash' ? 'Cash grows when attractions earn more than wages and upkeep. Watch the day report.' : 'Guests keep arriving as long as there is something fun to do. Keep the place running.', act: null });
        }
      }
    }
    return finish(out);

    function finish(list) {
      // never offer "Pick it up" for something the till cannot pay for: say how much is missing instead (playtest, Dec 2026)
      for (const c of list) if (c.act && c.act.k === 'tool' && DEFS[c.act.type] && s.cash < Sim.costOf(s, c.act.type)) {
        const cost = Sim.costOf(s, c.act.type); c.pri -= 30; c.act = null; c.label = ''; c.why += ' It costs ' + money(cost) + ': you need ' + money(cost - s.cash) + ' more.';
      }
      // Dec 8 2026 (Andy: "less DO THIS NOW and more HERE'S THE NEXT THING ON YOUR LIST and leave ON FIRE for things that
      // are costing me money now"): only what onFire() names is on fire; every other card is the next thing on your list.
      // Each card also says who on the staff could take it off your hands (hand), and can go on Your list (Plan it).
      const F = onFire(s), fire = new Set(F.map(f => f.cand));
      for (const c of list) { c.fire = fire.has(c.id); c.hand = handFor(s, c); if (c.fire) { c.pri = Math.max(c.pri, 96); c.fireText = F.find(f => f.cand === c.id).text; } else if (c.pri >= 96) c.pri = 94; }
      return list.sort((a, b) => b.pri - a.pri || (a.id < b.id ? -1 : 1));
    }
  }

  const FALLBACK = { id: 'all-good', pri: 0, icon: '\u{1F44D}', title: 'Nothing urgent. Enjoy the show!', why: 'No problems detected and no cheap wins right now. Watch the day report for ideas.', act: null, label: '', focus: null };

  // advise(s): visible candidates (dismissed / snoozed / just-done ones removed), best first.
  function advise(s) {
    const u = ui(s);
    return candidates(s).filter(c => (c.act || c.hand) && !(u.dis[c.id] >= s.day) && !(u.snz[c.id] > s.time) && !(u.cool[c.id] > s.time)); // a card always has something to do (Dec 8 2026): words only go to the ticker
  }
  // the one-line ticker (Dec 8 2026: "If it's purely information, make it a one-line ticker item, not a card")
  function ticker(s) { const u = ui(s); const c = candidates(s).find(x => !x.act && !x.hand && x.pri >= 12 && !(u.dis[x.id] >= s.day) && !(u.snz[x.id] > s.time)); return c ? { id: c.id, icon: c.icon, text: c.title } : null; }
  const best = (s) => advise(s)[0] || FALLBACK;
  const dismiss = (s, id) => { ui(s).dis[id] = s.day + 2; };       // hidden for 2 more days
  const snooze = (s, id, secs) => { ui(s).snz[id] = s.time + (secs || 60); };
  function unsnoozeAll(s) { const u = ui(s); u.dis = {}; u.snz = {}; u.cool = {}; }

  // perform(s, act): runs the sim-side action. Returns { ok, msg, ui? }. UI-only kinds just pass through.
  // the money maker to suggest when money is thin (Dec 10 2026): the cheapest one to try first
  function earnPick(s) {
    const E = Sim.EARN, st = (k) => Sim.earnStatus(s, k).ok && !Sim.earnOn(s, k), lanes = Sim.count(s, 'lane');
    if (st('ads') && s.rating >= 55) return { id: 'ads', title: 'Run ads on the scoreboard: local businesses pay ' + money(E.ads.perGame) + ' a bowler a game', why: 'Free to switch on, in the Scoreboard or Data > Money. The catch: every bowler likes the game a little less, so watch your rating.', act: { k: 'earn', key: 'ads' }, label: 'Switch on' };
    if (st('members') && lanes >= 2) return { id: 'members', title: 'Sell memberships at the Front Desk: dues every morning, busy day or not', why: 'Happy guests sign up on the way out and pay ' + money(E.members.dues) + ' a day. The catch: members bowl free when they come, and they drift away if the rating drops under ' + E.members.low + '.', act: { k: 'earn', key: 'members' }, label: 'Switch on' };
    if (st('after')) { const a = Sim.earnInfo(s).after; return { id: 'after', title: 'Rent the Party Room out after hours: ' + money(a.pay) + ' a night', why: 'The catch: no evening bookings can use the Party Room, the renters leave a mess for the morning, and now and then a breakage bill.', act: { k: 'earn', key: 'after' }, label: 'Switch on' }; }
    if (s.stars >= Sim.STAFF_DEFS.coach.unlock && lanes >= 2 && !s.staff.some(q => q.type === 'coach') && s.guests.some(g => g.kind === 'kid')) return { id: 'coach', title: 'Hire a Bowling Coach: ' + money(E.lesson.fee) + ' a lesson for beginners', why: 'Kids and new bowlers pay for a lesson while they bowl and score better for it. The catch: a wage, and one lesson at a time.', act: { k: 'staff' }, label: 'Staff tab' };
    if (Sim.isUnlocked(s, 'lounge') && !Sim.count(s, 'lounge') && s.cash >= Sim.costOf(s, 'lounge') + 300) return { id: 'lounge', title: 'Open a Lounge (' + money(Sim.costOf(s, 'lounge')) + '): drinks for grown-ups after 5 PM', why: 'It needs a Bartender on the evening shift. The catch: room on the floor, a little mess, and kids nearby find it loud.', act: { k: 'tool', type: 'lounge' }, label: 'Pick it up' };
    return null;
  }
  function perform(s, act) {
    if (!act) return { ok: false, msg: 'Nothing to do here.' };
    const res = (r, okMsg) => (r && r.ok) ? { ok: true, msg: okMsg } : { ok: false, msg: (r && r.reason) || 'That did not work.' };
    switch (act.k) {
      case 'tool': case 'data': case 'staff': case 'cal': case 'problem': case 'fz': return { ok: true, ui: act }; // fz: the Fun zone's designers and games (Dec 9 2026)
      case 'callin': return res(Sim.callIn(s, act.id, act.half), 'Called in: they are on their way.');
      case 'answer': return res(Sim.answerRequest(s, act.id, act.yes !== false), act.yes !== false ? 'Said yes.' : 'Said no.');
      case 'buy': { const r = Sim.buyStock(s, 'shoe', act.key, act.n || 1); if (r.ok) noteRestock(s); return res(r, 'Bought ' + (act.n || 1) + ' pair(s) of shoes.'); }
      case 'ball': { const r = Sim.buyStock(s, 'ball', act.key, act.n || 1); if (r.ok) noteRestock(s); return res(r, 'Bought ' + (act.n || 1) + ' x ' + act.key + ' lb ball(s).'); }
      case 'prize': { const r = Sim.buyPrize(s, act.id, Sim.PRIZE_LOT); if (r.ok) noteRestock(s); return res(r, 'Prize shelf restocked.'); }
      case 'repair': { const o = s.objects.find(q => q.id === act.id), c = Sim.repCost(o); return res(Sim.repairManual(s, act.id), 'Repaired for ' + money(c) + '.'); }
      case 'menu': Sim.setMenu(s, act.id, true); noteRestock(s); return { ok: true, msg: 'Added to the menu.' };
      case 'hire': return res(Sim.hire(s, act.type, act.idx, act.shift), 'Hired!');
      case 'raise': return res(Sim.raiseStaff(s, act.id), 'Raise given: stress is down.');
      case 'sendhome': return res(Sim.sendHome(s, act.id), 'Sent home early: stress is down.');
      case 'plot': return res(Sim.buyPlot(s), 'Land expanded!');
      case 'auto': Sim.setAuto(s, act.key, { on: true }); return { ok: true, msg: 'Auto-restock is on.' };
      case 'price': Sim.setPrice(s, act.id, act.to); return { ok: true, msg: 'Price raised.' };
      case 'desk': return { ok: true, ui: act };
      case 'restore': return res(Sim.restore(s, act.id), 'Open again!');
      case 'renew': return res(Sim.renew(s, act.id), 'Replaced: good as new.');
      case 'promo': return res(Sim.runPromo(s, act.id), 'Buzz is up!');
      case 'cosmic': return res(Sim.setCosmicPrice(s, act.to), 'Cosmic bowling is now ' + cosmicPlus(act.to) + ' a game.'); // the cosmic price (Dec 12 2026)
      case 'cosmicstart': { const r = Sim.setCosmicStart(s, act.to); return res(r, 'Cosmic bowling now starts at ' + Sim.cosmicAt(s) + '.'); }
      case 'latecrew': { const r = Sim.fillLate(s, act.day); return r.ok && !r.left.length ? { ok: true, msg: 'The late crew is set.' } : r.filled ? { ok: true, msg: 'Asked ' + r.filled + '. ' + r.reason + '.' } : { ok: false, msg: r.reason || 'Nobody can stay late.' }; }
      case 'late': return res(Sim.bookLate(s, act.day, act.kind), Sim.LATE[act.kind].name + ' booked for day ' + act.day + '.');
      case 'earn': return res(Sim.setEarn(s, act.key, act.on !== false), act.on === false ? 'Switched off.' : 'Switched on: see Data > Money for what it makes.'); // more ways to earn (Dec 10 2026)
      case 'ask': return res(Sim.answerAsk(s, act.id), 'Done: the guests noticed.');
      case 'policy': return res(Sim.setPolicy(s, act.key, true), 'Shoe deposit on: shoes come back now.');
      // Dec 8 2026: the lane schedule, hand-offs to staff, standing orders, the calendar's holes
      case 'movebook': { const r = Sim.moveBooking(s, act.id, act.lane, act.from), o = s.objects.find(q => q.id === act.lane); return res(r, 'Moved to ' + (o ? nameOf(s, o) : 'a free lane') + (r.ok && r.from > s.dayTime + 0.5 ? ' at ' + Sim.clockHM(r.from) : '') + '.'); }
      case 'send': { const r = Sim.tap(s, { kind: 'obj', id: act.id }, 'send'); return res(r, r.text || 'On the way.'); }
      case 'standing': { const r = Sim.setStanding(s, act.kind, act.choice); return res(r, 'Standing order set: ' + (PLURAL[act.kind] || 'these') + ' are handled the moment they start.'); }
      case 'plan': { const r = Sim.planWeek(s); return r.ok ? { ok: true, msg: 'The Scheduler planned the week' + (r.left ? ': ' + r.left + ' hole' + (r.left > 1 ? 's' : '') + ' left (nobody to fill them without overwork).' : '.') } : { ok: false, msg: r.reason }; }
      case 'break': return res(Sim.sendBreak(s, act.id), 'Sent on a break.');
      // Dec 9 2026: jobs you give a worker (his queue, ahead of his own rounds)
      case 'assign': { const r = Sim.assignJob(s, act.staff, act.job); return r.ok ? { ok: true, msg: r.text + '.', staff: r.staff } : { ok: false, msg: r.reason }; }
      case 'reassign': { const r = Sim.reassignJobs(s, act.staff, act.role); return r.ok ? { ok: true, msg: r.text + '.' } : { ok: false, msg: r.reason }; }
      case 'unassign': return res(Sim.unassignJob(s, act.staff, act.id), 'Taken off the list.');
      case 'fillholes': { const r = Sim.fillHoles(s), ot = r.ot ? ' Only overtime covers the rest: ask ' + r.ot.name.split(' ')[0] + ' on the calendar.' : ''; return r.filled ? { ok: true, msg: 'Filled ' + r.filled + ' hole' + (r.filled > 1 ? 's' : '') + (r.left ? '; ' + r.left + ' left' + (ot ? '.' + ot : ': hire someone for those.') : '.') } : { ok: false, msg: r.left ? (ot ? 'Nobody can take more shifts without overtime.' + ot : 'Nobody can take more shifts: hire someone.') : 'No holes this week.' }; }
      case 'fillhole': { const r = Sim.fillHole(s, act.day, act.half, act.type); return r.ok ? { ok: true, msg: r.name.split(' ')[0] + ' takes it.' } : { ok: false, msg: r.reason }; }
    }
    return { ok: false, msg: 'Unknown action.' };
  }

  // ------------------------------------------------------------------ ON FIRE: costing money right now (Andy, Dec 8 2026)
  // THE definition of "costing money right now" (everything else is "next on your list"):
  //   1. a broken lane with a party waiting for it (in its line, booked on it now, or sent to it by the desk)
  //   2. guests leaving: a party about to give up at the desk, or a guest problem that has got worse
  //   3. a fire (the fire alarm emptying the building)
  //   4. theft in progress: Marge or her crew inside with nobody watching, or a suspicious guest who really is a thief
  //   5. a staff walkout: a stressed worker about to walk out mid-shift
  // Each item names the card it lights up (cand) and where it is.
  function onFire(s) {
    const out = [], add = (id, kind, icon, text, cand, focus) => out.push({ id, kind, icon, text, cand, focus: focus || null });
    for (const o of s.objects) { if (o.type !== 'lane' || !(o.broken || o.closed)) continue;
      const booked = Sim.stuckBookings(s).find(b => b.lane === o.id), waiting = o.queue.length || s.guests.some(g => g.laneAssigned === o.id && g.checkin === 2 && !g.gone && !g.exiting && g.delay <= 0 && g.state !== 'using' && g.state !== 'leaving' && !(g.visits && g.visits.lane));
      if (booked) add('lane-' + o.id, 'lane', '\u{1F3B3}', nameOf(s, o) + ' is out of order and ' + booked.name + ' are booked on it now', 'lbook-' + booked.id, focusOf(o));
      else if (waiting) add('lane-' + o.id, 'lane', '\u{1F527}', nameOf(s, o) + ' is out of order with a party waiting for it', o.closed ? 'restore-' + o.id : 'repair-' + o.id, focusOf(o)); }
    const head = s.objects.some(o => o.type === 'desk') ? Sim.deskHead(s) : null;
    if (head && s.humanDesk) { const inf = Sim.deskInfo(s, head); if (inf.patience - inf.waited < inf.patience * 0.3) add('desk-' + head.id, 'leaving', '\u{1F6CE}', 'A party of ' + inf.size + ' is about to give up at the Front Desk', 'desk-' + head.id, null); }
    for (const p of (s.problems || [])) if (p.worse) add('prob-' + p.id, p.kind === 'suspicious' && p.v && p.v.guilty ? 'theft' : 'leaving', Sim.PROBLEMS[p.kind].icon, Sim.PROBLEMS[p.kind].name + ' has got worse', 'prob-' + p.id, { x: p.x, y: p.y });
    for (const p of (s.problems || [])) if (!p.worse && p.kind === 'suspicious' && p.v && p.v.guilty) add('prob-' + p.id, 'theft', '\u{1F575}', 'A thief is at the ball racks', 'prob-' + p.id, { x: p.x, y: p.y });
    if (s.alarmT !== undefined && s.time - s.alarmT < 4) add('alarm', 'fire', '\u{1F525}', 'The fire alarm is emptying the building', 'alarm', null);
    { const t = s.guests.find(g => (g.marge || g.crewOf) && g.delay <= 0 && !g.margeDone && !g.gone); if (t && !s.staff.some(q => q.type === 'security' && !q.off)) add('thief', 'theft', '\u{1F45C}', (t.marge ? 'Marge' : 'Her crew') + ' is inside with nobody watching', 'thief-now', { x: t.x, y: t.y }); }
    for (const q of s.staff) if (q.warned && !q.off && (q.stress || 0) >= 90) add('walkout-' + q.id, 'walkout', '\u{1F635}', q.name + ' is about to walk out', 'stress-' + q.id, { x: q.x, y: q.y });
    return out;
  }
  // who on the staff could take this card off your hands (Andy: "assign to one of the staff"): { label, act } or null
  function handFor(s, c) {
    const a = c.act || {}, id = c.id || '', onDuty = (t) => s.staff.filter(q => q.type === t && !q.off), bc = (t) => { const b = bestCandidate(s, t); return b && s.stars >= ((Sim.STAFF_DEFS[t] || {}).unlock || 0) && s.cash >= b.c.wage * 2 ? b : null; };
    const hire = (t, why) => { const b = bc(t); return b ? { label: 'Hire a ' + Sim.STAFF_DEFS[t].name + ' (' + money(b.c.wage) + '/day)' + (why ? ' ' + why : ''), act: { k: 'hire', type: t, idx: b.idx, shift: s.dayTime / Sim.DAY_LENGTH >= Sim.SHIFTS.pm.from ? 'pm' : 'am' } } : null; };
    // Dec 9 2026 (Andy: "make the things I assign go to that worker and that changes their priorities"): a repair goes to
    // a handyman's list (the best fit: on now, else the soonest shift), a guest problem to the worker on that post now
    if (a.k === 'repair' || /^repair-/.test(id)) { const oid = a.id || +id.split('-')[1], h = handTo(s, { kind: 'obj', id: oid }); if (h) return h; return s.staff.some(q => q.type === 'handyman') ? null : hire('handyman'); }
    if (/^prob-/.test(id)) { const p = (s.problems || []).find(q => 'prob-' + q.id === id); if (!p) return null; const h = handTo(s, { kind: 'problem', id: p.id }, true); if (h) return h; const ch = STAND_DEF[p.kind], D = Sim.PROBLEMS[p.kind]; return { label: 'Always: ' + ((D.choices.find(x => x.k === ch) || {}).label || ch), act: { k: 'standing', kind: p.kind, choice: ch } }; }
    if (/^desk-/.test(id) || /^lbook-/.test(id)) return !s.staff.some(q => q.type === 'clerk') && Sim.clerkUnlocked(s) ? hire('clerk', 'to run the desk and the lane bookings') : null;
    if (id === 'holes') return s.staff.some(q => q.type === 'scheduler') ? { label: 'Ask the Scheduler', act: { k: 'plan' } } : s.day >= Sim.CAL.schedDay ? hire('scheduler') : null;
    if (/^stress-/.test(id)) { const q = s.staff.find(x => 'stress-' + x.id === id); return q && !q.off ? { label: 'Send ' + q.name.split(' ')[0] + ' on a break', act: { k: 'break', id: q.id } } : null; }
    if (/^balls-/.test(id) && s.auto && s.auto.balls && !s.auto.balls.on) return { label: 'Auto-restock balls from now on', act: { k: 'auto', key: 'balls' } };
    if (/^shoes-/.test(id) && s.auto && s.auto.shoes && !s.auto.shoes.on && Sim.shoesOn(s)) return { label: 'Auto-restock shoes from now on', act: { k: 'auto', key: 'shoes' } };
    if (id === 'prizes-empty' && s.auto && s.auto.prizes && !s.auto.prizes.on) return { label: 'Auto-restock prizes from now on', act: { k: 'auto', key: 'prizes' } };
    if (id === 'clean-shoes' && a.k !== 'hire') return hire('shoecleaner');
    if (id === 'thief-now' && a.k !== 'hire') return hire('security');
    if (id === 'theft' && !s.staff.some(q => q.type === 'security')) return hire('security');
    if (id === 'alarm') return s.staff.some(q => q.type === 'security') ? null : hire('security', 'to calm the crowd next time');
    return null;
  }
  // hand a thing on the floor to a worker: { label, act: { k: 'assign', job, staff }, job, cands } or null. nowOnly: only
  // someone on the floor now (a guest problem will not wait for tomorrow)
  function handTo(s, t, nowOnly) {
    const j = Sim.jobFor(s, t); if (!j) return null; const cands = Sim.jobCands(s, j).filter(c => !nowOnly || c.now), c = cands[0]; if (!c) return null;
    const role = (Sim.STAFF_DEFS[c.type] || { name: c.type }).name.toLowerCase();
    return { label: 'Hand to ' + c.name.split(' ')[0] + ' (' + role + (c.now ? '' : ', ' + whenShort(c.when)) + ')', act: { k: 'assign', job: j, staff: c.id }, job: j, cands };
  }
  // where a card or an item on Your list is on the floor (Dec 9 2026: tapping it flies the camera there first):
  // { x, y, kind: 'obj' | 'problem' | 'staff' | 'job' | 'spot', id } or null (a hire, a standing order: nothing to fly to)
  function placeOf(s, t) {
    const a = (t && t.act) || {}, obj = (o) => (o ? { x: o.x + o.w / 2, y: o.y + o.h / 2, kind: 'obj', id: o.id } : null), byId = (id) => obj(s.objects.find(q => q.id === id)), first = (ty) => obj(s.objects.find(q => q.type === ty));
    switch (a.k) {
      case 'repair': case 'restore': case 'renew': case 'price': case 'send': return byId(a.id);
      case 'problem': { const p = (s.problems || []).find(q => q.id === a.id); return p ? { x: p.x, y: p.y, kind: 'problem', id: p.id } : null; }
      case 'desk': { const e = ((s.desk && s.desk.q) || []).find(x => x.id === a.id); return e ? byId(e.desk) : first('desk'); }
      case 'movebook': return byId(a.lane);
      case 'raise': case 'sendhome': case 'break': { const q = s.staff.find(x => x.id === a.id); return q && Sim.staffShown(q) ? { x: q.x, y: q.y, kind: 'staff', id: q.id } : null; }
      case 'assign': { const p = Sim.jobAt(s, a.job || {}); return p ? { x: p.x, y: p.y, kind: 'job' } : null; }
      case 'reassign': { const j = (s.orphans || []).find(x => !a.role || x.role === a.role), p = j && Sim.jobAt(s, j); return p ? { x: p.x, y: p.y, kind: 'job' } : null; }
      case 'ask': { const d = (s.decos || []).find(x => x.id === a.id); return d ? byId(d.lanes[0]) : null; }
      case 'menu': { const m = Sim.MENU[a.id]; return m ? first(m.at) : null; }
      case 'prize': return first('prizecounter');
      case 'buy': return first('shoes') || first('desk');
      case 'ball': return first('ballrack') || first('lane');
      case 'tool': return t.focus ? { x: t.focus.x, y: t.focus.y, kind: 'spot' } : null;
      case 'hire': case 'standing': case 'auto': case 'plot': case 'plan': case 'fillholes': case 'cal': case 'staff': case 'data': case 'policy': case 'promo': case 'callin': case 'answer': return null;
    }
    return t && t.focus ? { x: t.focus.x, y: t.focus.y, kind: 'spot' } : null;
  }
  // ------------------------------------------------------------------ YOUR LIST (Andy, Dec 8 2026: "Plan it" adds to a to-do list)
  // s.clarity.todo = [{ id, icon, title, act, label, day }]: what you planned; tap one to do it. Things that stopped
  // being true drop off by themselves (a lane already repaired, a problem already gone).
  const SITUATIONAL = { repair: 1, restore: 1, movebook: 1, desk: 1, problem: 1, callin: 1, answer: 1, ask: 1, raise: 1, sendhome: 1, send: 1, break: 1, assign: 1, reassign: 1 };
  const short = (t) => { t = String(t || ''); return t.length > 90 ? t.slice(0, 88) + '…' : t; };
  function todo(s) {
    const u = ui(s), L = u.todo || (u.todo = []), cs = L.length || s.orphans ? candidates(s) : [];
    // jobs whose worker quit (or was let go, or has no shift this week) put themselves on Your list (Dec 9 2026), first
    for (const c of cs) if (/^orphans-/.test(c.id) && !((u.nolist || {})[c.id] >= s.day)) { const t = L.find(x => x.id === c.id), it = { id: c.id, icon: c.icon, title: short(c.title), act: c.act, label: c.label || 'Do it', day: s.day, focus: c.focus || null, auto: 1 }; if (t) Object.assign(t, it); else L.unshift(it); }
    if (L.length) { const live = new Set(cs.map(c => c.id)); u.todo = L.filter(t => !(t.act && SITUATIONAL[t.act.k] && !live.has(t.id)) && !(t.auto && !live.has(t.id))); }
    return u.todo;
  }
  function planIt(s, c) {
    if (!c || !c.act) return { ok: false, msg: 'Nothing to plan there.' };
    const L = todo(s); ui(s).dis[c.id] = s.day; // the card makes room for the next thing on your list
    if (L.some(t => t.id === c.id)) return { ok: true, msg: 'Already on your list.' };
    L.push({ id: c.id, icon: c.icon || '\u{1F4DD}', title: short(c.title), act: c.act, label: c.label || 'Do it', day: s.day, focus: c.focus || null }); if (L.length > 12) L.shift();
    return { ok: true, msg: 'On your list.' };
  }
  function todoDo(s, id) {
    const L = todo(s), i = L.findIndex(t => t.id === id); if (i < 0) return { ok: false, msg: 'That is no longer on your list.' };
    const r = perform(s, L[i].act), j = L.findIndex(t => t.id === id); if (r.ok && j >= 0) L.splice(j, 1); return r;
  }
  function todoRemove(s, id) { const u = ui(s); u.todo = (u.todo || []).filter(t => t.id !== id); if (/^orphans-/.test(id)) (u.nolist = u.nolist || {})[id] = s.day; return { ok: true }; }
  // the Data screen's alert rows: "Fix it" does the fix where one tap can (buy, stock, restock, repair, hire), else it
  // opens the screen that has it ("Open Balls"). Andy: "a lot of the fix it ... buttons on the data screen ... don't do anything"
  function alertFix(s, a) {
    const id = a.id || '', cash = s.cash, lanes = lanesOf(s);
    if (/^balls-|^ballw-/.test(id)) { const w = /^ballw-(\d+)/.test(id) ? +id.split('-')[1] : 12, n = Math.max(1, Math.min(2, Sim.ballCapacity(s) - Sim.ballsOwned(s))), c = Sim.ballCost(w) * n; if (Sim.ballCapacity(s) > Sim.ballsOwned(s) && cash >= c) return { act: { k: 'ball', key: w, n }, label: 'Buy ' + n + ' × ' + w + ' lb ' + money(c) }; }
    if (id === 'racks-full' && Sim.isUnlocked(s, 'ballrack')) return { act: { k: 'tool', type: 'ballrack' }, label: 'Build a Ball Rack' };
    if (id === 'cover' && lanes.length) return { act: { k: 'tool', type: 'ballreturn' }, label: 'Build a Ball Return' };
    if (/^shoes-out-/.test(id)) { const b = id.slice(10), n = Math.min(2, Sim.shoeCapacity(s) - Sim.shoesOwned(s)); if (n > 0 && cash >= n * Sim.SHOE_PAIR_COST) return { act: { k: 'buy', what: 'shoe', key: b, n }, label: 'Buy ' + n + ' pair' + (n > 1 ? 's ' : ' ') + money(n * Sim.SHOE_PAIR_COST) }; return { act: { k: 'tool', type: 'shoes' }, label: 'Build Shoe Racks' }; }
    if (id === 'shoes-dirty') { const b = bestCandidate(s, 'shoecleaner'); if (b && s.stars >= ((Sim.STAFF_DEFS.shoecleaner || {}).unlock || 0) && cash >= b.c.wage * 2) return { act: { k: 'hire', type: 'shoecleaner', idx: b.idx }, label: 'Hire a Shoe Cleaner' }; return { act: { k: 'tool', type: 'sanitizer' }, label: 'Build a Sanitizer' }; }
    if (/^menu-/.test(id)) { const t = id.slice(5), item = Sim.MENU_IDS.filter(m => Sim.MENU[m].at === t).sort((x, y) => Sim.MENU[x].fee - Sim.MENU[y].fee)[0]; if (item) return { act: { k: 'menu', id: item }, label: 'Stock ' + Sim.MENU[item].name }; }
    if (/^prizes-none|^prize-/.test(id)) { const pid = /^prize-/.test(id) ? id.slice(6) : Sim.PRIZE_IDS.slice().sort((x, y) => Sim.PRIZES[x].cost - Sim.PRIZES[y].cost)[0], c = Sim.PRIZES[pid].cost * Sim.PRIZE_LOT; if (cash >= c) return { act: { k: 'prize', id: pid }, label: 'Buy ' + Sim.PRIZE_LOT + ' ' + Sim.PRIZES[pid].name + 's ' + money(c) }; }
    if (id === 'broken') { const o = s.objects.find(q => q.broken && DEFS[q.type].kind !== 'decor'); if (o) { const h = s.staff.find(q => q.type === 'handyman' && !q.off && !q.target); if (h) return { act: { k: 'send', id: o.id }, label: 'Send ' + h.name.split(' ')[0] }; if (cash >= 75) return { act: { k: 'repair', id: o.id }, label: 'Repair $75' }; } }
    if (id === 'litter') { const b = bestCandidate(s, 'janitor'); if (b && cash >= b.c.wage * 2) return { act: { k: 'hire', type: 'janitor', idx: b.idx }, label: 'Hire a Janitor' }; }
    if (a.tab) return { act: { k: 'data', tab: a.tab }, label: 'Open ' + ((DTABS.find(d => d[0] === a.tab) || [0, a.tab])[1]) };
    return null;
  }
  // run the advisor's best action (what the "Do it" button calls). Cooldown stops it repeating before the effect shows.
  function doIt(s, adv) {
    adv = adv || best(s); const r = perform(s, adv.act);
    if (r.ok && !r.ui) { const u = ui(s); u.cool[adv.id] = s.time + 25; u.did++; remember(s, adv.act); const w = whereOf(adv.act); if (w) r.msg += ' (Also in ' + w + '.)'; }
    return r;
  }

  // ------------------------------------------------------------------ "AGAIN" CHIPS
  // A tip disappears once you act on it, and Andy lost track of how to do the same thing again (Dec 2026 playtest:
  // "I lose options I just did, like buy more bowling balls, repair a lane"). The last few repeatable actions stay
  // as small "Again" buttons under the card, each with a note of where the same button lives.
  const REPEATABLE = { ball: 1, buy: 1, prize: 1, repair: 1 };
  function whereOf(act) {
    if (!act) return '';
    return act.k === 'ball' ? 'Data › Balls' : act.k === 'buy' ? 'Data › Shoes' : act.k === 'prize' ? 'Data › Prizes' : act.k === 'repair' ? 'the inspector: click it, then Repair' : '';
  }
  function againLabel(s, act) {
    if (act.k === 'ball') return 'Buy ' + (act.n || 1) + ' × ' + act.key + ' lb ball' + ((act.n || 1) > 1 ? 's' : '');
    if (act.k === 'buy') return 'Buy ' + (act.n || 1) + ' pair' + ((act.n || 1) > 1 ? 's' : '') + ' of shoes';
    if (act.k === 'prize') return 'Restock prizes';
    if (act.k === 'repair') { const o = s.objects.find(q => q.id === act.id); if (!o) return ''; const d = DEFS[o.type]; const same = s.objects.filter(q => q.type === o.type); return 'Repair ' + d.name + (same.length > 1 ? ' ' + (same.indexOf(o) + 1) : ''); }
    return '';
  }
  function remember(s, act) {
    if (!act || !REPEATABLE[act.k]) return;
    const u = ui(s), key = act.k + ':' + (act.key || act.id || '');
    u.recent = (u.recent || []).filter(x => x.key !== key);
    u.recent.unshift({ key, act: Object.assign({}, act) });
    u.recent = u.recent.slice(0, 3);
  }
  // recent(s): [{ i, label, where, ok }] for the chips; ok=false greys the chip out (nothing to fix, or it costs too much)
  function recent(s) {
    const u = ui(s);
    return (u.recent || []).map((x, i) => {
      const label = againLabel(s, x.act); if (!label) return null;
      let ok = true;
      if (x.act.k === 'repair') { const o = s.objects.find(q => q.id === x.act.id); ok = !!o && (o.broken || o.cond <= 95) && s.cash >= 75; }
      else if (x.act.k === 'ball' || x.act.k === 'buy') ok = s.cash >= 100;
      return { i, label, where: whereOf(x.act), ok };
    }).filter(Boolean);
  }
  function again(s, i) {
    const x = (ui(s).recent || [])[i]; if (!x) return { ok: false, msg: 'Nothing to repeat.' };
    const r = perform(s, x.act); if (r.ok) remember(s, x.act); return r;
  }

  // ------------------------------------------------------------------ PROGRESSIVE DISCLOSURE
  const DTABS = [
    ['summary', 'Summary', 'The big picture: money today, your top problems, your top wins and how guests feel.'],
    ['money', 'Money', 'Where your money comes from, and more ways to earn: memberships, lessons, the Lounge, after-hours rentals, scoreboard ads.'],
    ['snacks', 'Snacks', 'What guests want to eat, what sells, and what each item costs you per day.'],
    ['shoes', 'Shoes', 'Rental shoe stock by size. Guests cannot bowl without clean shoes that fit.'],
    ['balls', 'Balls', 'Bowling ball stock by weight. No free ball means an idle lane.'],
    ['contracts', 'Contracts', 'Bookings: parties, leagues and events that pay well if you are ready.'],
    ['ads', 'Sponsors', 'Advertisers who pay you daily, if you can live with their catch.'],
    ['prizes', 'Prizes', 'Prize shelf: guests trade tickets for prizes.'],
    ['gear', 'Gear', 'Ball returns and runners: how fast balls get back to lanes.'],
    ['league', 'League', 'Tournaments, Beat the Owner, and your trophy case.'],
    ['reviews', 'Reviews', 'What guests write about you on the way out.'],
    ['regulars', 'Regulars', 'The townspeople who keep coming back, and what they like.'],
    ['trends', 'Trends', 'Profit, rating and traffic over the days, plus where guests walk.'],
    ['auto', 'Auto', 'Let the game restock and reprice for you.'],
  ];
  function tabVisible(s, id) {
    const u = ui(s);
    switch (id) {
      case 'summary': return true;
      case 'money': return s.day >= 2 || s.stars >= 1; // after the first closing time (Dec 10 2026)
      case 'snacks': return Sim.count(s, 'snack') + Sim.count(s, 'pizza') + Sim.count(s, 'soda') > 0;
      case 'shoes': return Sim.shoesOn(s);
      case 'balls': return Sim.count(s, 'lane') > 0;
      case 'contracts': return Sim.contractsOpen(s);
      case 'ads': return Sim.adsOpen(s);
      case 'prizes': return Sim.count(s, 'prizecounter') > 0;
      case 'gear': return Sim.count(s, 'lane') >= 2 || Sim.count(s, 'ballreturn') > 0;
      case 'league': return Sim.count(s, 'lane') >= 3 || !!s.tourney || (s.trophies && s.trophies.length > 0) || !!(s.owner && (s.owner.wins + s.owner.losses) > 0);
      case 'reviews': return (s.reviews || []).length > 0;
      case 'regulars': return Object.keys(s.regs || {}).length > 0;
      case 'trends': return s.day > 5 || (s.hist || []).length >= 5;
      case 'auto': return u.restocked || (s.autolog || []).length > 0 || ['shoes', 'balls', 'price', 'repair', 'prizes'].some(k => s.auto && s.auto[k] && s.auto[k].on);
    }
    return true;
  }
  // visibleTabs(s, advanced): [{ id, label, tip, isNew }]
  function visibleTabs(s, advanced, current) {
    const u = ui(s);
    return DTABS.filter(([id]) => advanced || tabVisible(s, id) || id === current).map(([id, label, tip]) => ({ id, label, tip, isNew: tabVisible(s, id) && id !== 'summary' && !u.seen[id], locked: !tabVisible(s, id) }));
  }
  const markSeen = (s, id) => { ui(s).seen[id] = true; };
  // checkUnlocks(s): ids that became visible since the last call (first call just records the baseline)
  function checkUnlocks(s) {
    const u = ui(s), now = DTABS.map(d => d[0]).filter(id => tabVisible(s, id));
    if (!u.known) { u.known = now.slice(); for (const id of now) u.seen[id] = true; return []; }
    const fresh = now.filter(id => !u.known.includes(id)); if (fresh.length) u.known = now.slice();
    return fresh.map(id => ({ id, label: DTABS.find(d => d[0] === id)[1] }));
  }
  // Features outside the Data screen
  const showContractsButton = (s, advanced) => advanced || Sim.contractsOpen(s);

  // ------------------------------------------------------------------ ALERT TRIAGE
  const ICON = { bad: '⛔', warn: '⚠', info: 'ℹ' };      // shape differs per severity, so it is not colour-only
  const SEVWORD = { bad: 'On fire', warn: 'Heads-up', info: 'Note' };
  function groupOf(id) {
    if (/^(balls|ballw|racks|shoes|menu|prize)/.test(id)) return 'stock';
    if (/^(broken|litter|cover)/.test(id)) return 'care';
    if (id === 'cash') return 'money';
    return 'book';
  }
  const GROUPNAME = { stock: 'Stock', care: 'Upkeep', money: 'Money', book: 'Bookings' };
  // triage(s, alerts, opts): { rows, onFire, headsUp, snoozed, total, summary, more }
  // rows are grouped by category (worst first); opts.cap limits how many are returned (default 4)
  function triage(s, al, opts) {
    opts = opts || {}; const u = ui(s), cap = opts.cap || 4;
    const live = [], hidden = [];
    for (const a of al) ((u.snz['al-' + a.id] > s.time || u.dis['al-' + a.id] >= s.day) ? hidden : live).push(a);
    const groups = {};
    for (const a of live) { const g = groupOf(a.id); (groups[g] = groups[g] || []).push(a); }
    let rows = Object.keys(groups).map(g => {
      const list = groups[g].slice().sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1)), top = list[0];
      return { id: top.id, ids: list.map(x => x.id), group: g, groupName: GROUPNAME[g], level: top.level, icon: ICON[top.level] || ICON.info, sevWord: SEVWORD[top.level] || 'Note', text: top.text, tab: top.tab, focus: top.focus || null, n: list.length, more: list.length - 1 };
    });
    rows.sort((a, b) => (a.level === b.level ? b.n - a.n : a.level === 'bad' ? -1 : 1));
    const onFire = live.filter(a => a.level === 'bad').length, headsUp = live.length - onFire;
    const summary = live.length === 0 ? 'All calm' : (onFire ? onFire + ' on fire' : '') + (onFire && headsUp ? ', ' : '') + (headsUp ? headsUp + ' heads-up' : '');
    return { rows: rows.slice(0, cap), allRows: rows, hiddenRows: Math.max(0, rows.length - cap), onFire, headsUp, snoozed: hidden.length, total: live.length, summary };
  }
  const snoozeAlert = (s, id) => { ui(s).snz['al-' + id] = s.time + DAYSECS(s); };
  const DAYSECS = (s) => Math.max(5, Sim.DAY_LENGTH - s.dayTime);          // until tomorrow
  const dismissAlert = (s, id) => { ui(s).dis['al-' + id] = s.day; };         // hidden for the rest of today

  // ------------------------------------------------------------------ DASHBOARD (Data > Summary)
  function guestMood(s) {
    const gs = s.guests.filter(g => g.delay <= 0), n = gs.length, avg = (k) => n ? gs.reduce((a, g) => a + g[k], 0) / n : 0;
    const happy = gs.filter(g => g.mood > 60).length, ok = gs.filter(g => g.mood > 35 && g.mood <= 60).length, sad = n - happy - ok;
    return { n, happy, ok, sad, mood: avg('mood'), fun: avg('fun'), hunger: avg('hunger'), bladder: avg('bladder'),
      waiting: gs.filter(g => g.state === 'queue').length, hungry: gs.filter(g => g.hunger < 28).length, needy: gs.filter(g => g.bladder < 22).length };
  }
  // 'what are guests actually unhappy about': ranked causes with counts
  function complaints(s) {
    const g = guestMood(s), out = [];
    if (g.hungry) out.push({ label: 'Hungry', n: g.hungry, hint: Sim.count(s, 'snack') ? 'Add a Pizza Counter or check the snack menu.' : 'Build a Snack Bar.' });
    if (g.needy) out.push({ label: 'Need a restroom', n: g.needy, hint: 'Build or add a restroom.' });
    if (g.waiting) out.push({ label: 'Standing in line', n: g.waiting, hint: 'Raise prices or build more of the busy attraction.' });
    const broke = s.objects.filter(o => o.broken).length; if (broke) out.push({ label: 'Broken attractions', n: broke, hint: 'Repair them or hire a Handyman.' });
    if (s.litter.length > 8) out.push({ label: 'Litter on the floor', n: s.litter.length, hint: 'Hire a Janitor, add bins.' });
    return out.sort((a, b) => b.n - a.n);
  }
  function dayCash(s) { // cash flow today: what came in, what the day will cost, projected end-of-day net
    const { wages, upkeep } = Sim.dailyCosts(s);
    const so = s.stats.dayProfit, fixed = wages + upkeep, last = (s.hist || [])[(s.hist || []).length - 1];
    return { income: so, wages, upkeep, fixed, netSoFar: so - fixed, yesterday: last ? last.net : null, hist: (s.hist || []).map(h => h.net), frac: clamp(s.dayTime / Sim.DAY_LENGTH, 0, 1) };
  }
  function wins(s) { // top 3 things going right
    const out = [], top = s.objects.filter(o => DEFS[o.type].kind === 'attraction' && o.earned > 0).sort((a, b) => b.earned - a.earned).slice(0, 2);
    for (const o of top) out.push({ icon: '\u{1F4B5}', text: nameOf(s, o) + ' has earned ' + money(o.earned) + ' (' + o.uses + ' plays)' });
    const h = s.hist || []; if (h.length >= 2 && h[h.length - 1].net > h[h.length - 2].net) out.push({ icon: '\u{1F4C8}', text: 'Yesterday made ' + money(h[h.length - 1].net) + ', up from ' + money(h[h.length - 2].net) });
    if (s.rating >= 60) out.push({ icon: '⭐', text: 'Guest rating is a healthy ' + Math.round(s.rating) });
    const loyal = Object.keys(s.regs || {}).filter(id => s.regs[id].loyal).length; if (loyal) out.push({ icon: '\u{1F3C5}', text: loyal + ' loyal regular' + (loyal > 1 ? 's' : '') + ' love your place' });
    if (s.stats.bestScore >= 200) out.push({ icon: '\u{1F3B3}', text: 'Best game so far: ' + s.stats.bestScore + ' pins' });
    if (s.served >= 20) out.push({ icon: '\u{1F465}', text: s.served + ' guests served in total' });
    return out.slice(0, 3);
  }
  function problems(s, al) { // top 3 problems: alerts first, then complaints
    const rows = triage(s, al, { cap: 3 }).allRows, out = rows.map(r => ({ id: r.id, icon: r.icon, level: r.level, text: r.text + (r.more ? ' (+' + r.more + ' more)' : ''), tab: r.tab, focus: r.focus }));
    for (const c of complaints(s)) { if (out.length >= 3) break; out.push({ icon: ICON.warn, level: 'warn', text: c.label + ' (' + c.n + '). ' + c.hint, tab: null, focus: null }); }
    return out.slice(0, 3);
  }
  function summary(s, al) { return { cash: dayCash(s), problems: problems(s, al || Sim.alerts(s)), wins: wins(s), mood: guestMood(s), complaints: complaints(s), advice: best(s) }; }

  // ------------------------------------------------------------------ END-OF-DAY REPORT
  function dayHeadline(r) {
    if (r.net >= 400) return 'Cha-ching! A blockbuster day.';
    if (r.net >= 100) return 'A solid, profitable day.';
    if (r.net >= 0) return 'You scraped a small profit.';
    if (r.net > -150) return 'A slightly soggy day in the red.';
    return 'Ouch. Today cost you real money.';
  }
  // the cosmic price in words (Dec 12 2026): "+$1", "+$2.50", "no extra"
  function cosmicPlus(p) { p = +p || 0; return p <= 0 ? 'no extra' : '+$' + (p % 1 ? p.toFixed(2) : String(p)); }
  // one line for the Money tab and the lane card: what it is, what the night crowd thinks is fair
  function cosmicLine(s) {
    const p = Sim.cosmicPrice(s), fair = Math.floor(Sim.cosmicFair(s) * 2) / 2;
    return 'From ' + Sim.cosmicAt(s) + ' the lights go down and every lane game costs ' + (p > 0 ? cosmicPlus(p) + ' more' : 'the day price') + '. Night bowlers pay a little extra for it (more when buzz and rating are high, now about ' + cosmicPlus(fair) + '); past that they grumble and fewer come.';
  }
  // last night in one line, for the closing report: "🌙 Cosmic bowling: 9 games, $81 (+$2 a game brought $18)"
  function cosmicNight(c) {
    if (!c || !(c.games || c.late || c.dark)) return '';
    const said = [c.pricey ? c.pricey + ' said too pricey' : '', c.late ? c.late + ' said it starts too late' : '', c.short ? c.short + ' said it was too short' : '', c.dark ? c.dark + ' said too dark too early' : ''].filter(Boolean);
    return '\u{1F319} Cosmic bowling' + (c.start !== undefined ? ' from ' + Sim.clockHM((c.start - 600) / 6) : '') + ': ' + c.games + ' game' + (c.games > 1 ? 's' : '') + ', ' + money(c.take) + (c.extra > 0 ? ' (' + cosmicPlus(c.price) + ' a game brought ' + money(c.extra) + ')' : '') + (said.length ? ' · ' + said.join(', ') : '');
  }
  // a late night in one line, for the closing report: what it took after 10 PM, what it cost, who was missing
  function lateNight(L) {
    if (!L) return ''; const net = L.income - L.refunds - L.wages - L.ad;
    return L.icon + ' ' + L.name + ' (until ' + L.until + '): ' + money(L.income) + ' after 10 PM' + (L.door ? ' (door ' + money(L.door) + ')' : '') + ' · late crew ' + money(L.wages) + ' · posters ' + money(L.ad) + (L.refunds ? ' · refunds ' + money(L.refunds) : '') + ' = ' + (net >= 0 ? '+' : '') + money(net) + (L.short && L.short.length ? '. Short-handed: no ' + L.short.map(x => x.toLowerCase()).join(', ') : '') + (L.mess ? '. ' + L.mess + ' bits of litter left for the morning' : '') + '.';
  }
  function tomorrowTip(s, r) {
    const b = advise(s).find(c => c.pri >= 30);
    if (b) return b.title + '.';
    if (r && r.net < 0) return 'Raise ticket prices a little on busy attractions, or hold off on hiring.';
    if (r && r.rating < 60) return 'Rating is the engine: feed, seat and amuse your guests and it will climb.';
    return 'Check your goals on the right. A new attraction is the best way to grow.';
  }
  function dayReport(s, r) {
    const hh = s.hist || [], prev = hh.length >= 2 ? hh[hh.length - 2] : null; // hist already holds today's entry at report time; compare with the one before
    return { headline: dayHeadline(r), net: r.net, tip: tomorrowTip(s, r), keys: [
      { label: 'Profit', value: money(r.net), cls: r.net >= 0 ? 'pos' : 'neg', sub: prev ? 'yesterday ' + money(prev.net) : 'first day' },
      { label: 'Guest rating', value: String(r.rating), cls: r.rating >= 60 ? 'pos' : r.rating < 40 ? 'neg' : '', sub: prev ? (r.rating >= prev.rating ? 'up from ' : 'down from ') + prev.rating : 'out of 100' },
      { label: 'Cash in the bank', value: money(r.cash), cls: r.cash >= 0 ? '' : 'neg', sub: r.events ? r.events + ' chaos event' + (r.events > 1 ? 's' : '') : 'calm day' },
    ] };
  }

  // ------------------------------------------------------------------ BUILD TOOLTIPS
  const LIKES = { lounge: 'Grown-ups in the evening (kids and teens are kept out)', lane: 'Everyone, especially leagues and families', arcade: 'Kids and teens', pinball: 'Teens', airhockey: 'Teens and friends', bumper: 'Families and kids', claw: 'Kids (and gamblers)', minigolf: 'Families and couples', laser: 'Teens and grown-ups', photobooth: 'Groups, couples and teens', ballpit: 'Kids only', vr: 'Teens and adults who like gadgets', escape: 'Friends, couples and groups (too scary for little kids)', rink: 'Families and teens', pool: 'Teens and grown-ups (and you: tap it, Play a rack)', drive: 'Teens and grown-ups who like to swing big', djbooth: 'Skaters at a rink nearby', theater: 'Everyone, by film: kids\' films for families, horror for teens, romance for grown-ups', skaterental: 'Skaters at a rink nearby',
    snack: 'Hungry guests of all ages', pizza: 'Families (and anyone really hungry)', soda: 'Anyone a bit thirsty', restroom: 'Everyone, eventually', giftshop: 'Happy guests on their way out', proshop: 'Bowlers on their way out (and anyone Marge would sell to)', prizecounter: 'Anyone holding tickets', party: 'Birthday groups', shoes: 'Every bowler', sanitizer: 'Your shoe stock', ballreturn: 'Bowlers waiting for balls', ballrack: 'Your ball stock' };
  function buildTip(s, type) {
    const d = DEFS[type], lines = [d.name + ' (' + money(Sim.costOf(s, type)) + ')', d.blurb];
    lines.push('Who likes it: ' + (LIKES[type] || (d.kind === 'decor' ? 'Everybody, a little' : 'Most guests')));
    if (d.earn) lines.push('How it earns: ' + d.earn); // the new money makers (Dec 10 2026)
    else if (d.kind === 'attraction') lines.push('Earns: ' + money(d.price) + ' a play, ' + d.cap + ' at a time, about ' + d.dur + 's per play');
    lines.push('Upkeep: ' + money(d.kind === 'decor' ? Sim.UPKEEP.decor : Sim.UPKEEP.item) + '/day' + (d.kind !== 'decor' && d.wear ? ', wears down' + (d.wear >= 5 ? ' fast' : d.wear >= 3 ? '' : ' slowly') + ' (repair $75)' : ''));
    if (d.perk === 'shoes') lines.push('Then buy shoes by size in Data > Shoes');
    if (Sim.isUnlocked(s, type)) lines.push('Unlocked');
    else { lines.push('Locked: earn ' + d.unlock + ' star' + (d.unlock > 1 ? 's' : '') + '. Still to do:'); for (const c of starChecklist(s, d.unlock)) lines.push((c.ok ? '✓ ' : '✗ ') + c.text); }
    if (Sim.count(s, type) > 0 && d.kind !== 'decor') lines.push('Each one you own makes the next cost 10% more');
    return lines.join('\n');
  }
  function nextStarHint(s, n) { const g = Sim.goalProgress(s).find(x => x.star === n); if (!g || g.done) return ''; const r = g.reqs.filter(q => !q.met); return r.length ? r.length + ' goal' + (r.length > 1 ? 's' : '') + ' left' : ''; }

  // ------------------------------------------------------------------ THOUGHT BUBBLES
  const COMPACT = [[/hungry|food|pretzel|snack|pizza|starv/i, '\u{1F35F}'], [/restroom|bathroom|toilet|gotta go/i, '\u{1F6BB}'], [/shoe/i, '\u{1F45F}'], [/ball/i, '\u{1F3B3}'], [/slow|wait|line|queue/i, '⌛'], [/broke|order|reserved/i, '\u{1F527}'], [/shoo|get off|make it stop/i, '\u{1F623}'], [/party|la la|strike|great|fun|wow|yay/i, '\u{1F604}']];
  function compactBubble(text) { for (const [re, e] of COMPACT) if (re.test(text)) return e; return '\u{1F4AC}'; }
  const BAD_RE = /hungry|restroom|shoe|slow|broke|order|reserved|lost|shoo|get off|stop|ball|wait/i;
  // pickBubbles(guests, max, selId): ids of guests allowed to show a thought this frame.
  // Unhappy / selected / regular guests first; chatter from happy guests is dropped when the floor is busy.
  function pickBubbles(guests, max, selId) {
    const cand = [];
    for (const g of guests) {
      if (!g.thought || g.delay > 0) continue;
      let w = 0; if (g.id === selId) w = 1000; else { if (BAD_RE.test(g.thought)) w += 40; w += (100 - g.mood) / 4; if (g.regular || g.reg) w += 15; if (g.kind === 'vip') w += 10; }
      cand.push([w, g.id]);
    }
    cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    return new Set(cand.slice(0, max).map(c => c[1]));
  }

  // ------------------------------------------------------------------ HOVER CARDS and INTENTS
  // intents(s, g): what a guest is doing and what they will want next, from the same needs the sim uses to decide
  // (hunger, bladder, tickets, wallet, time left). The player can see all of it by clicking a guest; this says it in words.
  const KIND = { kid: 'Kid', teen: 'Teen', normal: 'Guest', league: 'League bowler', vip: 'VIP' };
  function objName(s, id) { const o = s.objects.find(q => q.id === id); return o ? nameOf(s, o) : 'something'; }
  function intents(s, g) {
    let now;
    if (g.delay > 0) now = 'Arriving';
    else if (g.state === 'using') now = 'Playing ' + objName(s, g.target);
    else if (g.state === 'queue') { const o = s.objects.find(q => q.id === g.target); now = 'In line for ' + objName(s, g.target) + (o ? ' (' + (o.queue.indexOf(g.id) + 1) + ' of ' + o.queue.length + ')' : ''); }
    else if (g.state === 'walk') now = 'Walking to ' + objName(s, g.target);
    else if (g.state === 'deskwait' || (g.checkin === 1 && g.state === 'walk')) now = 'Checking in at the Front Desk';
    else if (g.state === 'leaving') now = g.wallet < 3 ? 'Going home: out of money' : g.mood < 25 ? 'Going home unhappy' : 'Going home';
    else now = 'Deciding what to do';
    const next = [];
    if (g.state !== 'leaving') {
      if (g.bladder < 40) next.push({ k: 'restroom', text: 'needs a restroom' + (g.bladder < 22 ? ' now' : ' soon') });
      if (g.hunger < 45) next.push({ k: 'food', text: 'wants food' + (g.hunger < 28 ? ' now' : ' soon') });
      if (g.tickets >= 80) next.push({ k: 'prize', text: 'has ' + g.tickets + ' tickets for the Prize Counter' });
      if (g.wallet < 8) next.push({ k: 'money', text: 'almost out of money ($' + Math.max(0, Math.floor(g.wallet)) + ')' });
      if (g.age > g.stay * 0.8) next.push({ k: 'leave', text: 'will head home soon' });
      if (!next.length) next.push({ k: 'fun', text: 'looking for fun' });
    }
    return { now, next, line: 'Next: ' + (next.length ? next.map(n => n.text).join(', ') : 'nothing, on the way out') };
  }
  // hoverCard(s, hit): the small card under the mouse. hit = { kind: 'obj'|'guest'|'staff', id }.
  // the plain ball line both the Data screen and Coach Spare show
  function ballLine(s, w) {
    const r = Sim.ballReport(s, w);
    return w + ' lb: ' + r.owned + ' owned, ' + r.out + ' out on lanes' + (r.stolen ? ', ' + r.stolen + ' stolen so far' : '') + ', ' + r.wanted + ' wanted and ' + r.missed + ' missed (today and yesterday). ' + (r.buy ? 'Buy ' + r.buy + ' more.' : r.full ? 'Racks are full: build a Ball Rack.' : 'Enough for now.');
  }
  function hoverCard(s, hit) {
    if (!hit) return null;
    if (hit.kind === 'guest') {
      const g = s.guests.find(q => q.id === hit.id); if (!g) return null; const it = intents(s, g);
      const mood = g.mood > 60 ? 'happy' : g.mood > 35 ? 'okay' : 'unhappy';
      const mates = g.group ? s.guests.filter(q => q.group === g.group && !q.gone).length : 1, PK = { family: 'family', couple: 'couple', friends: 'friends' };
      const ln = g.laneAssigned ? ', lane ' + Sim.laneNo(s, s.objects.find(o => o.id === g.laneAssigned)) : '';
      const party = mates > 1 ? 'Party of ' + mates + (PK[g.groupKind] ? ' (' + PK[g.groupKind] + ')' : '') + ln : 'Bowling solo' + ln;
      return { title: (g.name || 'Guest') + ' · ' + (KIND[g.kind] || 'Guest'), lines: [party, it.now, it.line, 'Feeling ' + mood + ', $' + Math.max(0, Math.floor(g.wallet)) + ' left to spend'] };
    }
    if (hit.kind === 'staff') {
      const q = s.staff.find(x => x.id === hit.id); if (!q) return null; const T = Sim.STAFF_DEFS[q.type];
      const jb = q.job && Sim.jobsOf(q).find(j => j.id === q.job), doing = jb ? 'Doing the job you gave: ' + Sim.jobText(s, jb) : q.target ? (q.type === 'handyman' ? 'Fixing ' : 'Heading to ') + objName(s, q.target) : q.state === 'work' ? 'Working' : 'Looking for a job to do';
      const J = Sim.jobsOf(q), jl = J.length ? '\u{1F4CB} ' + J.length + ' job' + (J.length > 1 ? 's' : '') + ' you gave: ' + J.slice(0, 3).map(j => Sim.jobText(s, j)).join(', ') : null;
      return { title: q.name + ' · ' + T.name, lines: [doing].concat(jl ? [jl] : [], [T.blurb, 'Skill ' + q.skill + ' of 5, paid ' + money(q.wage) + ' a day']) };
    }
    const o = s.objects.find(x => x.id === hit.id); if (!o) return null; const d = DEFS[o.type], lines = [];
    if (o.closed) lines.push('CLOSED from neglect: restore it for ' + money(Sim.restoreCost(o)));
    else if (o.broken) lines.push('Out of order: a Handyman fixes it, or repair it for $75');
    if (o.type === 'desk') { const L = Sim.deskLine(s, o.id), ck = Sim.deskClerk(s, o.id); lines.push((L.length ? L.length + ' part' + (L.length > 1 ? 'ies' : 'y') + ' waiting' : 'Nobody waiting') + ' · ' + (ck ? ck.name + ' is on the desk' : 'You run this desk: tap it to check in')); }
    { const dc = Sim.decoOnLane(s, o.id); if (dc) lines.push((Sim.DECO_KINDS[dc.kind] || {}).name + (dc.client ? ' for ' + dc.client : '') + (dc.teams ? ' · Team Blue ' + dc.teams[0] + ', Team Red ' + dc.teams[1] : '')); }
    if (Sim.DEFS[o.type].kind === 'attraction') lines.push('Age ' + (o.age || 0) + ' days · appeal ' + Math.round(o.nov === undefined ? 100 : o.nov) + '%' + (o.pins ? ' · ' + o.pins + ' pins missing' : ''));
    if (d.kind === 'attraction' || d.kind === 'snack') {
      lines.push(money(o.price) + ' a ' + (d.kind === 'snack' ? 'snack' : 'play') + ' · ' + o.users.length + ' of ' + d.cap + ' busy' + (o.queue.length ? ', ' + o.queue.length + ' waiting' : ''));
      lines.push('Earned ' + money(o.earned) + ' so far' + (o.resv ? ' · reserved for a booking' : ''));
    } else lines.push(d.blurb);
    if (d.kind !== 'decor' && !o.broken && o.cond < 55) lines.push('Wearing out (' + Math.round(o.cond) + '%)');
    return { title: nameOf(s, o), lines };
  }

  // ------------------------------------------------------------------ CHECKLISTS for things that are still locked or blocked
  // Each returns [{ ok, text }], ✓ done / ✗ still to do, with the numbers. The UI shows them instead of a bare "Locked".
  function starChecklist(s, n) {
    const g = Sim.goalProgress(s).find(x => x.star === n); if (!g) return [];
    if (n > s.stars + 1) return [{ ok: false, text: 'Earn star ' + (n - 1) + ' first' }];
    return g.reqs.map(r => ({ ok: r.met, text: r.label + ' ' + Math.floor(r.value) + '/' + r.target }));
  }
  function tourneyChecklist(s) {
    const lanes = s.objects.filter(o => o.type === 'lane' && !o.broken && !o.resv).length, wait = Sim.TOURNEY.cooldown - (s.day - s.stats.lastTourney), run = s.tourney && s.tourney.state === 'running';
    return [{ ok: !run, text: 'No tournament running now' }, { ok: wait <= 0, text: wait > 0 ? 'Wait ' + wait + ' more day' + (wait > 1 ? 's' : '') : 'Rested since the last one' },
      { ok: lanes >= 3, text: '3 working lanes free (' + lanes + ')' }, { ok: s.cash >= Sim.TOURNEY.prize, text: money(Sim.TOURNEY.prize) + ' for the prize pool (' + money(s.cash) + ')' }];
  }
  function ownerChecklist(s) {
    const o = s.owner || { lastDay: -99 };
    return [{ ok: o.lastDay < s.day, text: 'Big Lou plays once a day' + (o.lastDay >= s.day ? ': come back tomorrow' : '') }, { ok: s.objects.some(q => q.type === 'lane' && !q.broken), text: 'A working lane' },
      { ok: s.cash >= Sim.OWNER.cost, text: money(Sim.OWNER.cost) + ' stake (' + money(s.cash) + ')' }];
  }
  function plotChecklist(s) {
    const nx = Sim.PLOTS[s.plot + 1]; if (!nx) return [{ ok: true, text: 'Fully expanded' }];
    return [{ ok: s.cash >= nx.cost, text: money(nx.cost) + ' for land size ' + (s.plot + 2) + ' (' + money(s.cash) + ')' }];
  }
  // A campaign map: what still opens it (from Sim.campaignState's item.checks)
  const mapChecklist = (item) => (item && item.checks) || [];
  const checklistText = (list) => list.map(c => (c.ok ? '✓ ' : '✗ ') + c.text).join('\n');

  // ------------------------------------------------------------------ THE DAY'S JOURNAL (the end-of-day report)
  // Andy, Dec 7 2026: "move the log book to the end of day report WITH suggestions on how to fix problems that weren't
  // fixed". During play nothing pops up; what happened is written down here (logEvent, from the sim's events; trackDay,
  // once a frame) and shown at closing time: the money, the rating, "Didn't get fixed today" (worst first, each with a
  // plain suggestion and, where it is quick, a one-tap fix: dayFix) and the day's log. Kept in s.clarity (UI only: the
  // scripted player and the golden replays never touch it).
  const STAND_DEF = { lostchild: 'announce', manager: 'free', dispute: 'comp', spill: 'janitor', cake: 'rush', suspicious: 'security', stuck: 'fix', vip: 'wait', talker: 'usher', phoneglow: 'usher', popspill: 'usher', darkkid: 'usher', filmstop: 'restart', addon: 'repair' };
  const PLURAL = { lostchild: 'lost children', manager: 'guests who want a manager', dispute: 'lane disputes', spill: 'spills', cake: 'parties running late', suspicious: 'suspicious guests', stuck: 'stuck kids and jammed dispensers', vip: 'VIP walk-ins', talker: 'talkers in the theater', phoneglow: 'glowing phones', popspill: 'popcorn spills', darkkid: 'lost kids in the dark', filmstop: 'films that stop', addon: 'party add-ons that were not ready' };
  const freshJr = (day, r0) => ({ day, rating0: r0, log: [], broken: {}, upset: {}, upsetN: 0, walk: 0, walkN: 0, thefts: 0, ignored: [], late: [], closed: [], quits: [], holes: [], probKind: {}, spills: 0 });
  function jr(s) { const u = ui(s); if (!u.jr) u.jr = freshJr(s.day, Math.round(s.rating)); return u.jr; }
  const LOG_CAT = { orphan: 'staff', theft: 'thefts', marge: 'marge', crew: 'marge', quit: 'staff', stress: 'staff', hole: 'staff', sick: 'staff', onbreak: 'staff', problem: 'problems', worse: 'problems', ignored: 'problems' };
  function note(s, cat, icon, text, x, y) { const J = jr(s); J.log.push({ t: Math.round(s.dayTime || 0), cat, icon, text: String(text || ''), x, y }); if (J.log.length > 200) J.log.shift(); }
  function logEvent(s, ev) {
    if (!ev || !s) return; const J = jr(s);
    switch (ev.type) {
      case 'trouble': {
        const cat = ev.who === 'marge' || ev.who === 'crew' ? 'marge' : LOG_CAT[ev.kind] || 'events';
        if (ev.kind === 'problem' && ev.pid) { const p = (s.problems || []).find(q => q.id === ev.pid); if (p) J.probKind[ev.pid] = p.kind; }
        if (ev.kind === 'ignored') J.ignored.push({ kind: J.probKind[ev.pid] || '', text: ev.text, x: ev.x, y: ev.y });
        if (ev.kind === 'walkout') { J.walk++; const m = /party of (\d+)/.exec(ev.text); J.walkN += m ? +m[1] : 1; }
        if (ev.kind === 'theft') J.thefts++;
        if (ev.kind === 'closed') J.closed.push({ text: ev.text, x: ev.x, y: ev.y });
        if (ev.kind === 'quit') J.quits.push(ev.text);
        if (ev.kind === 'hole') J.holes.push(ev.text);
        if (ev.kind === 'spill') J.spills++;
        if (ev.kind === 'worse') return; // the card got louder: one line for the problem is enough
        note(s, cat, ev.kind === 'theft' ? '\u{1F575}' : ev.kind === 'break' ? '\u{1F527}' : '⚠', ev.text, ev.x, ev.y); return; }
      case 'problem-done': if (ev.by === 'staff') J.late.push({ kind: ev.kind, text: ev.text }); note(s, 'problems', ev.by === 'order' ? '\u{1F4CB}' : ev.by === 'staff' ? '⏳' : '✔', (ev.by === 'order' ? 'Standing order: ' : ev.by === 'staff' ? 'Staff, late: ' : ev.by === 'job' ? 'The job you gave: ' : 'You: ') + ev.text); return;
      case 'toast': if (ev.order || /^Staff dealt with it/.test(ev.text || '')) return; note(s, 'events', '•', ev.text); return;
      case 'review': if (ev.stars === 5 || ev.stars === 1) note(s, 'events', ev.stars === 5 ? '★' : '☆', ev.name + ': ' + ev.text); return;
      case 'ach': note(s, 'events', '\u{1F3C6}', 'Achievement: ' + ev.name); return;
      case 'buzz': note(s, 'events', '\u{1F4E3}', 'Buzz +' + ev.n + ': ' + ev.why); return;
      case 'alert': note(s, 'events', '\u{1F4E2}', ev.text); return;
      case 'request': note(s, 'staff', '\u{1F4C5}', ev.text); return;
      case 'star': note(s, 'events', '⭐', 'Star ' + ev.n + ' earned: ' + ev.title + (ev.unlocks ? '. Unlocked: ' + ev.unlocks : '')); return;
      case 'tourney': note(s, 'events', '\u{1F3C6}', ev.champion + ' won the tournament (' + ev.total + ' pins, ' + money(ev.prize) + ' prize).'); return;
      case 'contract': note(s, 'events', '\u{1F4DE}', ev.stage === 'fail' ? 'Contract failed: ' + ev.title + ' for ' + ev.client + ' (' + money(ev.loss || 0) + ')' : ev.title + ' for ' + ev.client + ': ' + String(ev.grade || '').toUpperCase() + ', paid ' + money(ev.pay || 0)); return;
      case 'ad': if (ev.stage !== 'paid') note(s, 'events', ev.icon || '\u{1F4C4}', ev.name + ': ' + ({ signed: 'signed', cancel: 'cancelled', clause: 'fine print: ' + ev.text, voided: 'contract voided (' + ev.reason + ')', breach: 'unhappy (strike ' + ev.strikes + ')', terminated: 'pulled out', end: 'deal complete, ' + money(ev.paid || 0) }[ev.stage] || ev.stage)); return;
      case 'beat': if (ev.stage !== 'intro') (ev.lines || []).forEach(l => note(s, 'events', '\u{1F4AC}', ((Sim.SPEAKERS[l[0]] || {}).name || '') + ': ' + l[1])); return;
      case 'job': if (ev.stage !== 'assign') note(s, 'staff', ev.stage === 'done' ? '\u{1F4CB}' : '\u{1F5D1}', ev.text); return;
      case 'deco': if (ev.on) note(s, 'events', '\u{1F389}', 'The lanes are dressed for ' + (ev.kind === 'birthday' ? 'a birthday' : ev.kind === 'league' ? 'league night' : 'an event') + '.'); return;
    }
  }
  // once a frame with the sim time that passed: how long things stayed broken, who walked out unhappy
  function trackDay(s, dt) {
    if (!s || !(dt > 0)) return; const J = jr(s);
    for (const o of s.objects) if ((o.broken || o.closed) && DEFS[o.type].kind !== 'decor' && DEFS[o.type].kind !== 'desk') J.broken[o.id] = (J.broken[o.id] || 0) + dt;
    for (const g of s.guests) if (g.state === 'leaving' && g.mood < 35 && !J.upset[g.id]) { J.upset[g.id] = 1; J.upsetN++; }
  }
  const hours = (sec) => { const h = sec / (Sim.DAY_LENGTH / 12); return h >= 1.5 ? Math.round(h) + ' hours' : h >= 0.75 ? 'an hour' : Math.max(5, Math.round(h * 60 / 5) * 5) + ' minutes'; };
  const onFloor = (s, type) => s.staff.filter(q => q.type === type).length;
  // the "Didn't get fixed today" list, worst first: { sev, icon, text, tip, fix?: { k, label, ... }, plan?: an act to put on Your list }
  function unfixed(s) {
    const J = jr(s), out = [], add = (sev, icon, text, tip, fix, plan, job) => out.push({ sev, icon, text, tip, fix: fix || null, plan: plan || null, job: job || null }); // job (Dec 9 2026): what a worker can be given to do about it
    const tool = (type) => DEFS[type] && Sim.isUnlocked(s, type) ? { k: 'tool', type, label: 'Build ' + (/^[AEIOU]/.test(DEFS[type].name) ? 'an ' : 'a ') + DEFS[type].name + ' (' + money(Sim.costOf(s, type)) + ')' } : null;
    // the lane schedule (Dec 8 2026): parties that went home because no lane was free when they wanted one
    { const D = Sim.lbStats(s, J.day), n = (D.declined || 0) + (D.full || 0); if (n) add(30 + 8 * n, '\u{1F3B3}', n + ' part' + (n > 1 ? 'ies' : 'y') + ' went home: no lane was free when they wanted one.', (D.ahead ? D.ahead + ' others booked a later time and came back. ' : '') + 'Another lane fits more games in a day; Ball Returns make games quicker.', null, tool('lane')); }
    const hireFix = (type, shift) => { if (s.stars < (Sim.STAFF_DEFS[type] || {}).unlock) return null; const bc = bestCandidate(s, type); return bc ? { k: 'hire', type, idx: bc.idx, shift: shift || 'am', label: 'Hire ' + bc.c.name.split(' ')[0] + ' (' + Sim.STAFF_DEFS[type].name + ', ' + money(bc.c.wage) + '/day)' } : null; };
    // things that stayed broken or closed
    const brk = Object.keys(J.broken).map(id => ({ o: s.objects.find(q => q.id === +id), sec: J.broken[id] })).filter(x => x.o && x.sec >= Sim.DAY_LENGTH / 24).sort((a, b) => b.sec - a.sec);
    for (const { o, sec } of brk) {
      const nm = nameOf(s, o), hm = onFloor(s, 'handyman');
      if (o.closed) { add(70 + sec / 4, '\u{1F6A7}', nm + ' is closed: it was left broken too long.', 'Tap it to restore it (' + money(Sim.restoreCost(o)) + '). Broken things close after two days.', { k: 'restore', id: o.id, label: 'Restore it ' + money(Sim.restoreCost(o)) }); continue; }
      add(40 + sec / 3 + (o.broken ? 15 : 0), '\u{1F527}', nm + ' was broken for ' + hours(sec) + (o.broken ? ' and still is.' : '.'), hm ? (o.broken ? 'Give it to a handyman for his next shift: he does it first, before his own rounds. Or hire a second handyman for ' + (s.dayTime / Sim.DAY_LENGTH > 0.5 ? 'evenings' : 'mornings') + '.' : 'Tap a broken ' + (o.type === 'lane' ? 'lane' : 'machine') + ' to send the handyman, or hire a second handyman for ' + (s.dayTime / Sim.DAY_LENGTH > 0.5 ? 'evenings' : 'mornings') + '.') : 'Tap it to repair it ($75), or hire a Handyman who fixes things on his own.', hm ? hireFix('handyman', 'pm') : hireFix('handyman', 'am'), null, o.broken ? { k: 'repair', target: o.id } : null);
    }
    // broken at closing but only just (Dec 9 2026, Andy: "we end the night with 2 broken things, we give the handyman his order for the next time he's in")
    for (const o of s.objects) if (o.broken && !o.closed && DEFS[o.type].kind !== 'decor' && DEFS[o.type].kind !== 'desk' && !brk.some(b => b.o === o))
      add(55, '\u{1F527}', nameOf(s, o) + ' is broken.', onFloor(s, 'handyman') ? 'Give it to a handyman for his next shift: he does it first, before his own rounds.' : 'Tap it to repair it ($75), or hire a Handyman who fixes things on his own.', onFloor(s, 'handyman') ? null : hireFix('handyman', 'am'), null, { k: 'repair', target: o.id });
    // guest problems nobody handled, and the ones staff only got to late
    const ign = {}; for (const x of J.ignored) { const k = x.kind || 'other'; (ign[k] = ign[k] || []).push(x); }
    for (const k of Object.keys(ign)) { const n = ign[k].length, D = Sim.PROBLEMS[k], has = s.standing && s.standing[k];
      add(65 + 10 * n, D ? D.icon : '⏳', n > 1 ? n + ' ' + (PLURAL[k] || 'problems') + ' were never dealt with.' : ign[k][0].text.replace(/^\S+\s/, ''), D && !has ? 'Tap the flashing marker to deal with it, or set "Always do this" for ' + (PLURAL[k] || 'these') + ' so ' + (k === 'spill' ? 'the janitor goes on their own.' : 'it is handled on its own.') : 'Tap the flashing marker as soon as it shows.', D && !has ? { k: 'standing', kind: k, choice: STAND_DEF[k], label: 'Always: ' + (D.choices.find(c => c.k === STAND_DEF[k]) || {}).label } : null); }
    const late = {}; for (const x of J.late) late[x.kind] = (late[x.kind] || 0) + 1;
    for (const k of Object.keys(late)) { const D = Sim.PROBLEMS[k]; if (!D || (s.standing && s.standing[k])) continue;
      add(20 + 5 * late[k], D.icon, (late[k] > 1 ? late[k] + ' ' + PLURAL[k] : 'A ' + D.name.toLowerCase()) + ' waited until staff got to ' + (late[k] > 1 ? 'them' : 'it') + ' late (no good review).', 'Set "Always do this" so it is handled the moment it starts.', { k: 'standing', kind: k, choice: STAND_DEF[k], label: 'Always: ' + (D.choices.find(c => c.k === STAND_DEF[k]) || {}).label }); }
    // the desk
    if (J.walk) add(45 + 12 * J.walk, '\u{1F6AA}', J.walk + ' part' + (J.walk > 1 ? 'ies' : 'y') + ' (' + J.walkN + ' guests) gave up waiting at the Front Desk.', onFloor(s, 'clerk') ? 'Hire a second Desk Clerk for the busy half of the day, or tap the desk to check parties in yourself.' : 'Tap the Front Desk to check the next party in, or hire a Desk Clerk.', Sim.clerkUnlocked(s) ? hireFix('clerk', onFloor(s, 'clerk') ? 'pm' : 'am') : null);
    // staff
    for (const t of J.quits) add(70, '\u{1F6AA}', t.split('!')[0] + '.', 'Watch for ⚠ over a worker and tap them to send them on a break. A Staff Room and a day off each week help.', (s.vacant || []).length ? hireFix(s.vacant[0].type, 'am') : null);
    for (const q of s.staff.filter(x => x.warned)) add(50, '\u{1F635}', q.name + ' the ' + Sim.STAFF_DEFS[q.type].name + ' is stressed and may quit.', 'Tap ' + q.name.split(' ')[0] + ' on the floor to send them on a break, or give a raise.', { k: 'raise', id: q.id, label: 'Raise +$5 for ' + q.name.split(' ')[0] });
    const tomorrow = Sim.calHoles(s).filter(h => h.day === s.day + 1);
    if (J.holes.length || tomorrow.length) add(35 + 5 * tomorrow.length, '\u{1F552}', (J.holes.length ? J.holes[0].split('.')[0] + (J.holes.length > 1 ? ' (and ' + (J.holes.length - 1) + ' more)' : '') : tomorrow.length + ' shift' + (tomorrow.length > 1 ? 's' : '') + ' tomorrow with nobody on a post') + '.', 'Fill the holes on the weekly calendar (Staff tab), or hire for that shift.', { k: 'fillholes', label: 'Fill the holes' });
    // guests, theft, mess
    if (J.upsetN >= 3) { const c = complaints(s)[0]; add(10 + 3 * J.upsetN, '\u{1F620}', J.upsetN + ' guests left upset.', (c ? c.label + ' was the top complaint: ' + c.hint + ' ' : '') + 'Tap a guest with \u{1F620} over them for a free soda.', null, !Sim.count(s, 'snack') ? tool('snack') : !Sim.count(s, 'restroom') ? tool('restroom') : Sim.lanesCovered(s) < 1 ? tool('ballreturn') : tool('bench') || tool('plant')); }
    if (J.thefts >= 2) { const sec = onFloor(s, 'security'); add(15 + 6 * J.thefts, '\u{1F575}', J.thefts + ' things were stolen today.', sec ? 'Ball Lockers and Security Cameras (Amenities) catch more.' : 'Hire Security, or build Security Cameras and Ball Lockers (Amenities).', sec ? null : hireFix('security', 'pm'), sec ? (Sim.count(s, 'camera') < 2 ? tool('camera') : tool('locker')) : null); }
    if (s.litter.length > 10 || J.spills) { let spot = null, bn = 0; for (const l of s.litter) { const n = s.litter.filter(m => Math.abs(m.x - l.x) < 2.5 && Math.abs(m.y - l.y) < 2.5).length; if (n > bn) { bn = n; spot = l; } } // the worst patch: a job for the janitor (Dec 9 2026)
      add(15 + Math.min(30, s.litter.length), '\u{1F9F9}', 'The floor ended the day messy (' + s.litter.length + ' bits of litter' + (J.spills ? ', ' + J.spills + ' spill' + (J.spills > 1 ? 's' : '') : '') + ').', onFloor(s, 'janitor') ? 'Give the worst patch to the janitor for first thing, and add Trash Bins near the food.' : 'Tap litter to clean it ($10), or hire a Janitor.', onFloor(s, 'janitor') ? null : hireFix('janitor', 'am'), onFloor(s, 'janitor') ? tool('bin') : null, spot && onFloor(s, 'janitor') ? { k: 'clean', target: 0, x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 } : null); }
    return out.sort((a, b) => b.sev - a.sev);
  }
  // the report shown at closing time
  function dayJournal(s, r) {
    const J = jr(s), rating = Math.round(r ? r.rating : s.rating);
    return { day: s.day, net: r ? r.net : 0, income: r ? r.income : 0, rating, ratingChange: rating - J.rating0, headline: r ? dayHeadline(r) : '', unfixed: unfixed(s), log: J.log.slice() };
  }
  // ------------------------------------------------------------------ CLOSING TIME, SORTED (Andy, Dec 8 2026)
  // "the end of day reports are amazing, but its hard to read them or know what to do ... focus only on things I can do ...
  // organize the plans into do now (if you can), do tomorrow (to build a plan), or assign to one of the staff".
  // reportPlan(s, r) -> { wins, lanes, doNow, plan, assign }. Every item has at least one button; items with nothing to
  // do are left out (the whole log is still behind "See the whole day's log"). Each item: { id, icon, text, tip, acts:
  // [{ kind: 'do' | 'plan' | 'assign' | 'open', label, fix?, act?, todo? }] }
  const IMMEDIATE = { buy: 1, ball: 1, prize: 1, menu: 1, promo: 1, renew: 1, price: 1, auto: 1, plot: 1, restore: 1, raise: 1, policy: 1 };
  const firstLine = (t) => { t = String(t || ''); const m = /^[^.!?]*[.!?]/.exec(t); return m ? m[0] : t; };
  function reportPlan(s, r) {
    const J = jr(s), doNow = [], plan = [], assign = [], jobs = [], seen = new Set();
    const sig = (a) => a ? a.k + ':' + (a.type || a.id || a.key || '') : '';
    const todoAct = (id, icon, title, act, label) => ({ kind: 'plan', label: 'Plan it', todo: { id, icon, title, act, label } });
    unfixed(s).forEach((u, i) => {
      const id = 'u' + i + '-' + (u.fix ? sig(u.fix) : u.plan ? sig(u.plan) : u.icon), it = { id, icon: u.icon, text: u.text, tip: firstLine(u.tip), acts: [] }, f = u.fix;
      // Dec 9 2026: a job for a worker's next shift (the best fit first; "Someone else" lists the rest of that job)
      const jc = u.job && !Sim.jobDead(s, u.job) ? Sim.jobCands(s, u.job) : [];
      if (jc.length) { const nm = (c) => c.name.split(' ')[0] + ' (' + (c.now && s.dayTime >= 2 ? 'on now' : whenShort(c.when)) + ')', by = s.staff.find(q => Sim.jobsOf(q).some(j => j.k === u.job.k && (j.k === 'clean' ? Math.abs(j.x - u.job.x) < 2 && Math.abs(j.y - u.job.y) < 2 : j.target === u.job.target)));
        it.job = u.job; it.acts.push({ kind: 'assign', label: 'Assign to ' + nm(jc[0]), act: { k: 'assign', job: u.job, staff: jc[0].id } });
        if (jc.length > 1) it.acts.push({ kind: 'other', label: 'Someone else', others: jc.slice(1).map(c => ({ label: nm(c), act: { k: 'assign', job: u.job, staff: c.id } })) });
        if (f && f.k === 'hire') it.acts.push({ kind: 'assign', label: f.label, fix: f });
        if (by) it.done = 'On ' + by.name.split(' ')[0] + "'s list";
        it.tip = u.job.k === 'repair' ? 'They do it first thing on their next shift, before their own rounds.' : u.job.k === 'clean' ? 'The janitor sweeps that patch first thing on the next shift.' : it.tip;
        jobs.push(it); for (const a of it.acts) seen.add(sig(a.fix || a.act)); if (u.job.k === 'repair') seen.add('repair:' + u.job.target); return; } // (Coach's own "Repair $75" card for it is the same thing)
      if (f && (f.k === 'hire' || f.k === 'standing')) { it.acts.push({ kind: 'assign', label: f.label, fix: f }); it.acts.push(todoAct(id, u.icon, f.label, f, f.label)); assign.push(it); }
      else if (f && f.k === 'fillholes') { it.acts.push({ kind: 'do', label: 'Fill the holes', fix: f }); it.acts.push({ kind: 'open', label: 'Open the calendar', act: { k: 'cal', holes: true } }); if (s.staff.some(q => q.type === 'scheduler')) it.acts.push({ kind: 'assign', label: 'Ask the Scheduler', act: { k: 'plan' } }); plan.push(it); }
      else if (f && (f.k === 'restore' || f.k === 'raise')) { it.acts.push({ kind: 'do', label: f.label, fix: f }); it.acts.push(todoAct(id, u.icon, f.label, f, f.label)); doNow.push(it); }
      else if (u.plan) { const p = u.plan; it.acts.push({ kind: 'plan', label: 'Plan: ' + (p.label || 'do it tomorrow'), todo: { id, icon: u.icon, title: p.label || u.text, act: p, label: p.label } }); if (IMMEDIATE[p.k]) it.acts.unshift({ kind: 'do', label: p.label, act: p }); plan.push(it); }
      else return; // nothing to do about it: only in the log
      for (const a of it.acts) seen.add(sig(a.fix || a.act || (a.todo && a.todo.act)));
    });
    // Coach Spare's next steps the day's list did not cover (one tap each), at most three
    for (const c of advise(s)) {
      if (doNow.length + plan.length + assign.length >= 9) break; if (!c.act || c.pri < 40 || seen.has(sig(c.act)) || c.act.k === 'desk' || c.act.k === 'problem' || c.act.k === 'data') continue;
      seen.add(sig(c.act)); const it = { id: 'c-' + c.id, icon: c.icon, text: c.title, tip: firstLine(c.why), acts: [] }, t = todoAct('c-' + c.id, c.icon, c.title, c.act, c.label);
      if (c.act.k === 'hire') { it.acts.push({ kind: 'assign', label: c.label === 'Hire' ? 'Hire' : c.label, act: c.act }, t); assign.push(it); }
      else if (IMMEDIATE[c.act.k]) { it.acts.push({ kind: 'do', label: c.label || 'Do it', act: c.act }, t); doNow.push(it); }
      else { it.acts.push(Object.assign(t, { label: 'Plan: ' + (c.label || 'do it tomorrow') })); plan.push(it); }
      if (c.hand && c.hand.act.k !== c.act.k) it.acts.push({ kind: 'assign', label: c.hand.label, act: c.hand.act });
    }
    if (Sim.fzReport) for (const f of Sim.fzReport(s, J.day)) { // the Fun zone (Dec 9 2026)
      if (f.fix && f.fix.k === 'hire') { const bc = bestCandidate(s, f.fix.type); if (bc && !seen.has('hire:' + f.fix.type)) { seen.add('hire:' + f.fix.type); const a = { k: 'hire', type: f.fix.type, idx: bc.idx }; assign.push({ id: 'fz-h-' + f.fix.type, icon: f.icon, text: f.text, tip: 'With one on, films keep running.', acts: [{ kind: 'assign', label: 'Hire ' + bc.c.name.split(' ')[0] + ' (' + money(bc.c.wage) + '/day)', act: a }] }); } continue; }
      if (f.fix && f.fix.k === 'restock') { const a = { k: 'fz', fz: 'restock', id: f.fix.id }; doNow.push({ id: 'fz-r-' + f.fix.id, icon: f.icon, text: f.text, tip: 'Popcorn is the theater\'s real money. A Concession Clerk restocks it for you.', acts: [{ kind: 'do', label: 'Restock', act: a }] }); continue; }
      if (f.fix && !seen.has('fz:' + f.fix.id)) { seen.add('fz:' + f.fix.id); const a = { k: 'fz', fz: 'design', id: f.fix.id }; plan.push({ id: 'fz-' + f.fix.id, icon: f.icon, text: f.text, tip: 'A better course is more fun and earns more.', acts: [{ kind: 'do', label: 'Design course', act: a }, todoAct('fz-' + f.fix.id, f.icon, 'Fix the course: ' + f.text, a, 'Design course')] }); }
      else if (!f.fix && !(J.wins || []).some(w => w.text === f.text)) win(s, f.icon, f.text);
    }
    const D = Sim.lbStats(s, J.day), lanes = D.booked ? D.booked + ' part' + (D.booked > 1 ? 'ies' : 'y') + ' booked a lane' + (D.ahead ? ' (' + D.ahead + ' for later' + (D.phone ? ', ' + D.phone + ' by phone' : '') + ')' : '') + ((D.declined || 0) + (D.full || 0) ? '; ' + ((D.declined || 0) + (D.full || 0)) + ' went home with no lane free' : '') : '';
    return { wins: (J.wins || []).slice(), lanes, doNow, plan, assign: jobs.concat(assign), queues: Sim.jobQueues(s) };
  }
  // ------------------------------------------------------------------ CELEBRATIONS (Andy, Dec 8 2026: "the feeling of fulfilling
  // my first contract and tournament are exhilarating, let's highlight those celebrations more. a successful playdate or
  // birthday party should be a big deal"). celebrationFor(s, ev) -> { kind, icon, title, line, x, y, guests, big } or
  // null, and writes the win into the day's report ("Today's wins"). Firsts are remembered in s.clarity.firsts.
  const MILESTONES = [50, 100, 250, 500, 1000, 2500, 5000];
  function win(s, icon, text) { const J = jr(s); (J.wins = J.wins || []).push({ icon, text }); if (J.wins.length > 12) J.wins.shift(); }
  function celebrationFor(s, ev) {
    if (!s || !ev) return null; const F = ui(s).firsts || (ui(s).firsts = {}), desk = s.objects.find(o => o.type === 'desk'), at = desk ? { x: desk.x + desk.w / 2, y: desk.y } : { x: Sim.ENTRANCE.x, y: Sim.H - 4 };
    const out = (o) => { win(s, o.icon, o.title + (o.line ? ' (' + o.line + ')' : '')); return Object.assign({ x: at.x, y: at.y, guests: [], big: true }, o); };
    if (ev.type === 'contract' && ev.stage === 'result' && ev.grade !== 'poor') {
      const great = ev.grade === 'great', line = '+' + money(ev.pay) + (ev.rating ? ' · rating +' + ev.rating : ''), first = ev.first && !F.contract; if (ev.first) F.contract = 1;
      const pos = { x: ev.x === undefined ? at.x : ev.x, y: ev.y === undefined ? at.y : ev.y, guests: ev.guests || [] };
      if (ev.ctype === 'birthday') return out(Object.assign({ kind: 'birthday', icon: '\u{1F382}', title: (first ? 'First contract! ' : '') + 'Birthday party: ' + (great ? 'smash hit!' : 'a success!'), line }, pos));
      if (ev.ctype === 'playdate') return out(Object.assign({ kind: 'playdate', icon: '\u{1F9F8}', title: (first ? 'First contract! ' : '') + 'Playdate: ' + (great ? 'the kids loved it!' : 'a success!'), line }, pos));
      if (first) return out(Object.assign({ kind: 'contract', icon: '\u{1F91D}', title: 'First contract fulfilled! ' + ev.title + ' for ' + ev.client, line }, pos));
      win(s, '\u{1F4DE}', ev.title + ' for ' + ev.client + ': ' + (great ? 'great' : 'done') + ' (' + line + ')'); return null;
    }
    if (ev.type === 'sit' && ev.stage === 'goal') { const D = s.sit && Sim.SITUATIONS[s.sit.id]; return out({ kind: 'sit', icon: D ? D.icon : '\u2705', title: ev.text, line: ev.big ? '' : 'opening goal done', x: ev.x === undefined ? at.x : ev.x, y: ev.y === undefined ? at.y : ev.y, big: !!ev.big }); } // starting situations (Dec 11 2026)
    if (ev.type === 'tourney') { const first = !F.tourney; F.tourney = 1;
      return out({ kind: 'tourney', icon: '\u{1F3C6}', title: (first ? 'Your first tournament is complete!' : 'Tournament complete!') + ' ' + ev.champion + ' wins', line: ev.total + ' pins · buzz up', x: ev.x === undefined ? at.x : ev.x, y: ev.y === undefined ? at.y : ev.y, guests: ev.guests || [] }); }
    if (ev.type === 'star') return out({ kind: 'star', icon: '⭐', title: 'Star ' + ev.n + ' earned!', line: ev.unlocks ? 'unlocked: ' + ev.unlocks : '' });
    if (ev.type === 'ach') {
      if (ev.id === 'TURKEY') return out({ kind: 'turkey', icon: '\u{1F983}', title: 'First turkey! Three strikes in a row', line: '' });
      if (ev.id === 'PERFECT_GAME') return out({ kind: 'perfect', icon: '\u{1F4AF}', title: 'A perfect 300 game!', line: '' });
      if (ev.id === 'VIP_TREATMENT') return out({ kind: 'vip', icon: '\u{1F31F}', title: 'Your first VIP left glowing', line: '+$120 tip' });
      if (ev.id === 'FIRST_STRIKE') { win(s, '\u{1F3B3}', 'Your first strike'); return null; }
      return null;
    }
    if (ev.type === 'fz') { // the Fun zone (Dec 9 2026)
      const pos = { x: ev.x === undefined ? at.x : ev.x, y: ev.y === undefined ? at.y : ev.y, guests: [] };
      if (ev.k === 'course' && ev.q >= 65 && ev.q >= (ev.before || 0) + 10) return out(Object.assign({ kind: 'course', icon: ev.t === 'laser' ? '\u{1F3AF}' : '\u26F3', title: (ev.t === 'laser' ? 'New laser tag course: ' : 'New mini golf course: ') + ev.grade + '!', line: ev.q + '/100 · guests will love it', big: ev.q >= 80 }, pos));
      if (ev.k === 'pool') { win(s, '\u{1F3B1}', 'You won a rack of pool against ' + (ev.vs === 'guest' ? 'a guest' : 'the house')); return null; }
      if (ev.k === 'comp') { win(s, '\u{1F3B1}', (ev.name || 'A guest').split(' ')[0] + ' beat you at pool and won a free game of bowling'); return null; }
      if (ev.k === 'drive' && ev.lead) { win(s, '\u26F3', 'Your drive (' + ev.yards + ' yd) topped the board'); return null; }
      if (ev.k === 'rink') return out(Object.assign({ kind: 'rink', icon: ev.ev === 'couples' ? '\u{1F491}' : '\u{1F938}', title: ev.ev === 'couples' ? 'Couples Skate!' : 'Limbo contest on the rink!', line: 'buzz up', big: false }, pos));
      if (ev.k === 'upgrade') { win(s, '\u2B06', 'Upgraded: ' + ev.name); return null; }
      if (ev.k === 'soldout') return ev.ev === 'premiere' || !F.soldout ? (F.soldout = 1, out(Object.assign({ kind: 'cinema', icon: '\u{1F3AC}', title: (ev.ev === 'premiere' ? 'Sold-out premiere! ' : 'Sold out! ') + '"' + ev.title + '"', line: 'every seat taken', big: ev.ev === 'premiere' }, pos))) : (win(s, '\u{1F3AC}', 'Sold out: "' + ev.title + '"'), null);
      if (ev.k === 'cinema') { win(s, '\u{1F3AC}', ev.name); return null; }
      return null;
    }
    if (ev.type === 'review' && ev.stars === 5 && !F.five) { F.five = 1; return out({ kind: 'five', icon: '⭐', title: 'Your first 5-star guest!', line: ev.name ? ev.name.split(' ')[0] + ' loved it' : '' }); }
    return null;
  }
  // a new milestone of guests served (checked by the UI now and then): a celebration, once each
  function milestone(s) {
    const F = ui(s).firsts || (ui(s).firsts = {}), m = MILESTONES.filter(n => s.served >= n).pop(); if (!m || (F.served || 0) >= m) return null;
    const first = F.served === undefined; F.served = m; if (first && s.served > m * 1.5) return null; // an old save: start counting from here, quietly
    win(s, '\u{1F465}', m + ' guests served');
    return { kind: 'served', icon: '\u{1F465}', title: m + ' guests served!', line: 'and counting', x: Sim.ENTRANCE.x + 0.5, y: Sim.H - 4, guests: [], big: m >= 100 };
  }
  // closing time is over: start a fresh page (the rating the next day is judged from)
  function newDay(s) { ui(s).jr = freshJr(s.day, Math.round(s.rating)); }
  // the one-tap fixes in the report
  function dayFix(s, f) {
    if (!f) return { ok: false, msg: 'Nothing to do.' };
    let r;
    switch (f.k) {
      case 'hire': r = Sim.hire(s, f.type, f.idx, f.shift); return { ok: !!r.ok, msg: r.ok ? 'Hired a ' + Sim.STAFF_DEFS[f.type].name + '.' : r.reason || 'Could not hire.' };
      case 'standing': r = Sim.setStanding(s, f.kind, f.choice); return { ok: !!r.ok, msg: r.ok ? 'Standing order set: ' + PLURAL[f.kind] + ' are handled on their own (Settings lists it).' : r.reason };
      case 'restore': r = Sim.restore(s, f.id); return { ok: !!r.ok, msg: r.ok ? 'Restored.' : r.reason };
      case 'raise': r = Sim.raiseStaff(s, f.id); return { ok: !!r.ok, msg: r.ok ? 'Raise given.' : r.reason || 'Could not.' };
      case 'fillholes': r = Sim.fillHoles(s); return { ok: r.filled > 0, msg: (r.filled ? 'Filled ' + r.filled + ' hole' + (r.filled > 1 ? 's' : '') + (r.left ? '; ' + r.left + ' left' : '.') : 'Nobody can take more shifts without overtime') + (r.left || !r.filled ? (r.ot ? ': only overtime covers the rest. The calendar asks ' + r.ot.name.split(' ')[0] + ' if you want.' : ': hire someone for those.') : '') }; // never overtime without asking (Dec 9 2026)
    }
    return { ok: false, msg: 'Nothing to do.' };
  }

  const api = { ui, noteRestock, candidates, advise, best, dismiss, snooze, unsnoozeAll, perform, doIt, FALLBACK, remember, recent, again, earnPick,
    DTABS, tabVisible, visibleTabs, markSeen, checkUnlocks, showContractsButton,
    ICON, SEVWORD, triage, snoozeAlert, dismissAlert, groupOf,
    guestMood, complaints, dayCash, wins, problems, summary, dayHeadline, tomorrowTip, dayReport, cosmicPlus, cosmicLine, cosmicNight, lateNight, buildTip, compactBubble, pickBubbles, money,
    intents, hoverCard, ballLine, logEvent, trackDay, unfixed, dayJournal, newDay, dayFix, STAND_DEF, journal: jr, starChecklist, tourneyChecklist, ownerChecklist, plotChecklist, mapChecklist, checklistText,
    // Dec 8 2026: on fire vs next on your list, staff hand-offs, Your list, the Data screen's Fix it, the sorted closing report, celebrations
    onFire, handFor, ticker, todo, planIt, todoDo, todoRemove, alertFix, reportPlan, celebrationFor, milestone, MILESTONES,
    // Dec 9 2026: jobs handed to a worker, and where a card or list item is on the floor
    handTo, placeOf, whenShort };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Clarity = api;
})(typeof window !== 'undefined' ? window : globalThis);
