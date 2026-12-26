/* Neoterica: the world outside the lab (inventor mode).
   Market (seasons, supply and demand, news, buyers with memories, freshness), government agencies with Watching meters,
   undercover spies and bugs, leaks and cleanup, witnesses, and the afterlife of every invention you sell.
   Pure rules: no DOM. The UI is in js/outui.js. Data is in js/catalog/outside.js. */
var Out = (function () {
  var O = {}, D = DATA;
  function R(G) { return U.rng(G); }
  function log(G, t, k) { G.log.push({ c: G.cycle, t: t, k: k || 'info' }); if (G.log.length > 240) G.log.shift(); }
  O.init = function (G) {
    if (G.kind === 'tank') return G;
    if (!G.watch) { G.watch = {}; D.AG_KEYS.forEach(function (k) { G.watch[k] = 0; }); }
    G.wlog = G.wlog || []; G.wnew = G.wnew || []; G.brel = G.brel || {}; D.BUYERS.forEach(function (b) { if (G.brel[b.id] == null) G.brel[b.id] = 50; });
    G.here = G.here || null; G.news = G.news || []; G.mhist = G.mhist || {}; G.after = G.after || []; G.afterLog = G.afterLog || [];
    G.bugs = G.bugs || []; G.leaks = G.leaks || []; G.fame = G.fame || 0; G.sealedEq = G.sealedEq || {}; G.outFlags = G.outFlags || {};
    if (!G.here) O.refreshBuyers(G);
    return G;
  };
  /* ---------- Watching meters ---------- */
  O.stage = function (v) { return v >= 100 ? 4 : v >= 75 ? 3 : v >= 50 ? 2 : v >= 25 ? 1 : 0; };
  O.stageOf = function (G, ag) { return O.stage((G.watch || {})[ag] || 0); };
  O.top = function (G) { var best = null; D.AG_KEYS.forEach(function (k) { if (!best || G.watch[k] > G.watch[best]) best = k; }); return best; };
  O.bump = function (G, ag, n, why) {
    if (!G.watch || !D.AGENCIES[ag] || !n) return 0;
    if (n > 0) {
      if (ag === 'secret' && G.cycle < 12) n *= 0.5;
      if (S0().has(G, 'soundproof') && (ag === 'secret' || ag === 'health')) n *= 0.85;
      if (G.permitUntil >= G.cycle && (ag === 'health' || ag === 'env')) n *= 0.8;
    }
    n = Math.round(n); if (!n) return 0;
    var before = G.watch[ag]; G.watch[ag] = U.clamp(before + n, 0, 100); var d = G.watch[ag] - before; if (!d) return 0;
    var line = { c: G.cycle, ag: ag, n: d, why: why || '' }; G.wlog.push(line); if (G.wlog.length > 60) G.wlog.shift(); G.wnew.push(line);
    if (O.stage(G.watch[ag]) > O.stage(before)) log(G, D.AGENCIES[ag].icon + ' ' + D.AGENCIES[ag].name + ' is now “' + D.WATCH_STAGES[O.stage(G.watch[ag])][2] + '”.', 'bad');
    return d;
  };
  O.line = function (l) { return (l.n > 0 ? '+' : '−') + Math.abs(l.n) + ' 👀 ' + D.AGENCIES[l.ag].short + ': ' + l.why; };
  function S0() { return Sim; }
  function conLv(G) { return (Sim.tech(G, 'con1') ? 1 : 0) + (Sim.tech(G, 'con2') ? 1 : 0) + (Sim.tech(G, 'con3') ? 1 : 0); }
  function revealLv(G) { return (Sim.has(G, 'instruments') ? 1 : 0) + ((G.rep || 0) >= 2 ? 1 : 0) + (Sim.tech(G, 'sur1') ? 1 : 0) + (Sim.tech(G, 'soc2') ? 1 : 0) + (G.fame >= 30 ? 1 : 0); }
  O.revealLv = revealLv;

  /* ---------- the market ---------- */
  O.season = function (G) { return D.SEASONS[Math.floor((G.cycle - 1) / 3) % 4]; };
  O.nextSeason = function (G) { return D.SEASONS[(Math.floor((G.cycle - 1) / 3) + 1) % 4]; };
  O.seasonMul = function (G, c) { return 1 + (O.season(G).want[c] || 0); };
  O.fresh = function (G, bp) { var age = G.cycle - (bp.gen != null ? bp.gen : G.cycle); return U.clamp(1 - Math.max(0, age - 3) * 0.12, 0.35, 1); };
  O.risk = function (bp) { return Math.min(2, (D.RISK_BASE[bp.cat] || 0) + (bp.tier >= 3 ? 1 : 0)); };
  O.listFor = function (G, c, tier) { return Sim.price(G, { cat: c, tier: tier || 2, gen: G.cycle, id: -1 }); };
  O.wants = function (b, bp) { return (b.wants[0] === 'any' || b.wants.indexOf(bp.cat) >= 0) && (!b.minTier || bp.tier >= b.minTier) && (!b.maxTier || bp.tier <= b.maxTier); };
  O.offer = function (G, b, bp) {
    var v = Sim.price(G, bp) * b.pay * (O.wants(b, bp) ? 1.1 : 0.85) * (0.9 + 0.2 * (G.brel[b.id] || 50) / 100);
    if (b.agency === 'osr' && G.watch.osr >= 25) v *= 1.1; /* attention can pay */
    v *= 1 + U.clamp(G.fame, -50, 100) / (b.fame ? 250 : 400); /* reputation: the Guild cares most */
    return Math.round(v);
  };
  O.intentShown = function (G, b) { return revealLv(G) >= b.hide ? b.intent : 'unknown'; };
  O.buyersFor = function (G, bp) { return (G.here || []).map(function (id) { var b = D.BUYER_BY[id]; return { b: b, v: O.offer(G, b, bp), wants: O.wants(b, bp) }; }).sort(function (a, b) { return b.v - a.v; }); };
  O.bestDeal = function (G) {
    var best = null;
    G.tray.forEach(function (bp) { if (bp.trojan && bp.revealed) return; O.buyersFor(G, bp).forEach(function (x) { if (bp.refused && bp.refused[x.b.id] === G.cycle) return; var r = x.v / Math.max(1, D.TIER_VALUE[bp.tier]); if (!best || r > best.r) best = { bp: bp, b: x.b, v: x.v, r: r }; }); });
    return best;
  };
  O.trend = function (G, c) { var h = G.mhist[c] || []; if (h.length < 2) return 0; var d = h[h.length - 1] - h[h.length - 2]; return d > h[h.length - 2] * 0.04 ? 1 : d < -h[h.length - 2] * 0.04 ? -1 : 0; };
  /* "Should I sell?" in plain words */
  O.shouldSell = function (G, bp) {
    var f = O.fresh(G, bp), m = G.market[bp.cat] || 1, nx = O.nextSeason(G).want[bp.cat] || 0, cur = O.season(G).want[bp.cat] || 0, seeNext = (G.perks.chem || 0) > 0, up = seeNext ? G.marketNext[bp.cat] > m + 0.05 : nx > cur;
    if (G.flags.contract && G.flags.contract.cat === bp.cat) return ['sell', 'Sell now: a contract pays double for this.'];
    if (f < 0.7) return ['sell', 'Sell soon: it is getting out of date (freshness ' + Math.round(f * 100) + '%).'];
    if (up && f >= 0.85) return ['hold', seeNext ? 'Hold: your ⚗️ Chemicals perk shows this price rising next cycle.' : 'Maybe hold: ' + O.nextSeason(G).name.toLowerCase() + ' is coming and buyers will want it more. It stays fresh for ' + Math.max(0, 3 - (G.cycle - (bp.gen || G.cycle))) + ' more cycles.'];
    if (m < 0.8 && f >= 0.85) return ['hold', 'Prices are low right now. Holding may pay, but blueprints go stale.'];
    return ['sell', 'A fair time to sell.'];
  };
  O.kidLine = function (G, c) {
    var p = O.listFor(G, c, 2), s = O.season(G), why = s.why[c], t = O.trend(G, c), clip = (G.news || []).slice().reverse().filter(function (n) { return n.cat === c && n.c >= G.cycle - 2; })[0];
    var use = (D.CATS[c] ? D.CATS[c].name : c) + ' (' + D.CAT_USE[c] + ')'; /* one name per category: the same name the Out-tray and blueprints use */
    var reason = clip ? clip.plain : why ? (s.want[c] > 0 ? 'People want them because ' + why + '.' : 'Fewer buyers: ' + why + '.') : t > 0 ? 'Prices are climbing.' : t < 0 ? 'Prices are slipping.' : 'Prices are steady.';
    return use + ': a Tier 2 blueprint sells for ' + U.money(p) + '. ' + reason;
  };
  O.refreshBuyers = function (G) {
    var pool = D.BUYERS.filter(function (b) { return !(G.outFlags.banned && G.outFlags.banned[b.id] >= G.cycle); }), out = [];
    var w = function (b) { var x = 1 + (G.brel[b.id] - 50) / 100; if (b.agency === 'osr') x *= G.watch.osr >= 25 ? 1.6 : 0.6; if (b.id === 'velda' && !(G.tray.some(function (t) { return t.tier >= 3; }))) x *= 0.4; return Math.max(0.1, x); };
    for (var i = 0; i < 3 && pool.length; i++) { var tot = pool.reduce(function (a, b) { return a + w(b); }, 0), r = R(G) * tot, j = 0; for (; j < pool.length - 1; j++) { r -= w(pool[j]); if (r <= 0) break; } out.push(pool[j].id); pool.splice(j, 1); }
    G.here = out;
  };
  function clip(G, icon, text, plain, cat, kind) { G.news.push({ c: G.cycle, icon: icon, text: text, plain: plain || text, cat: cat || null, kind: kind || 'market' }); if (G.news.length > 14) G.news.shift(); }
  O.clip = clip;
  /* called at the market step of each cycle (after prices move) */
  O.market = function (G, prev) {
    O.init(G);
    D.CAT_KEYS.forEach(function (c) {
      var h = G.mhist[c] = G.mhist[c] || []; h.push(O.listFor(G, c, 2)); if (h.length > 8) h.shift();
      var d = (G.market[c] || 1) - (prev[c] || 1), use = D.CAT_USE[c];
      if (Math.abs(d) >= 0.14 && R(G) < 0.7) { var t = (d > 0 ? D.NEWS_UP : D.NEWS_DOWN)[Math.floor(R(G) * 3)].replace('{use}', use).replace('{cat}', D.CATS[c].icon); clip(G, d > 0 ? '📈' : '📉', t, d > 0 ? 'Prices rose: ' + t.split(':')[0].toLowerCase() + '.' : 'Prices fell: ' + t.split(':')[0].toLowerCase() + '.', c); }
      if ((G.sat[c] || 0) >= 1.6 && G.outFlags.satClip !== G.cycle) { G.outFlags.satClip = G.cycle; clip(G, '📉', 'Everyone’s selling ' + use + ' (you sold ' + Math.round(G.sat[c] + 0.4) + ' lately): ' + D.CATS[c].icon + ' ⬇', 'You sold a lot of these lately, so they are worth less.', c); }
    });
    if ((G.cycle - 1) % 3 === 0 && G.cycle > 1) { var s = O.season(G); Object.keys(s.want).forEach(function (c) { clip(G, s.icon, s.name + ': ' + D.CAT_USE[c] + ' ' + (s.want[c] > 0 ? '⬆' : '⬇'), (s.want[c] > 0 ? 'People want them because ' : 'Fewer buyers: ') + s.why[c] + '.', c, 'season'); }); }
    O.refreshBuyers(G);
  };
  /* a buyer who double-crosses you: fixed per blueprint and buyer (reloading cannot change it), with a clue beforehand */
  var CROSS_CLUES = ['They want the blueprint before they show the money.', 'Their cheque is from a bank you have never heard of.', 'They keep glancing at the door.', 'They ask whether anyone else has seen these plans.', 'Their story about what they will build keeps changing.'];
  var HERRINGS = ['They haggle hard, but politely.', 'They are in a hurry today.', 'They brought their own pen.'];
  function h01(G, a, b) { var h = ((G.seed0 || 1) ^ Math.imul(a + 0x9E3779B1, 0x85EBCA6B)) | 0; for (var i = 0; i < b.length; i++) h = Math.imul(h ^ b.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return ((h >>> 0) % 100000) / 100000; }
  O.cross = function (G, b, bp) {
    if (!b || !bp) return { cross: false, clue: null };
    var p = { good: 0, neutral: 0.07, shady: 0.28, dangerous: 0.18 }[b.intent] + Math.max(0, (50 - (G.brel[b.id] || 50)) / 250), u = h01(G, bp.id, b.id), cross = u < p, c2 = h01(G, bp.id + 7, b.id + 'c');
    return { cross: cross, clue: cross ? (c2 < 0.8 ? CROSS_CLUES[Math.floor(c2 * 6.24) % CROSS_CLUES.length] : null) : (c2 < 0.12 ? HERRINGS[Math.floor(c2 * 25) % HERRINGS.length] : null), how: h01(G, bp.id + 13, b.id) < 0.5 ? 'under' : 'leak' };
  };
  O.applyCross = function (G, b, bp, v) {
    var c = O.cross(G, b, bp); if (!c.cross) return { v: v, note: '' };
    G.stats.crossed = (G.stats.crossed || 0) + 1; G.brel[b.id] = Math.max(0, (G.brel[b.id] || 50) - 15);
    if (c.how === 'under') { var nv = Math.round(v * 0.5); log(G, '💸 ' + b.name + ' double-crossed you: they took the ' + bp.name + ' and paid only ' + U.money(nv) + '.', 'bad'); clip(G, '💸', b.name + ' short-changed an inventor', 'A buyer paid you only half.', bp.cat, 'after'); return { v: nv, note: 'Double-crossed! They paid only half.' }; }
    G.market[bp.cat] = Math.max(0.45, (G.market[bp.cat] || 1) * 0.7); O.bump(G, 'bureau', 6, 'your blueprint was leaked');
    log(G, '📰 ' + b.name + ' double-crossed you: they leaked the ' + bp.name + ' plans. ' + D.CATS[bp.cat].name + ' prices fell.', 'bad'); clip(G, '📉', 'Leaked plans: cheap ' + D.CAT_USE[bp.cat] + ' everywhere: ' + D.CATS[bp.cat].icon + ' ⬇', 'A buyer leaked your plans, so prices fell.', bp.cat);
    return { v: v, note: 'Double-crossed! They leaked the plans: prices fell.' };
  };
  /* a sale: who bought it, at what price, and what it will become */
  O.afterSale = function (G, bp, b, v, ratio) {
    O.init(G); b = b || D.BUYER_BY[(G.here || ['guild'])[0]] || D.BUYERS[5];
    var risk = O.risk(bp), rel = ratio > 1.15 ? -3 : ratio <= 1.0 ? 3 : 1; G.brel[b.id] = U.clamp(G.brel[b.id] + rel + (O.wants(b, bp) ? 2 : 0), 0, 100);
    G.after.push({ id: bp.id, name: bp.name, cat: bp.cat, tier: bp.tier, risk: risk, buyer: b.id, intent: b.intent, due: G.cycle + 2 + Math.floor(R(G) * 3), sold: G.cycle, v: v, patent: !!(G.patents && G.patents[bp.cat]) });
    G.stats.soldTo = G.stats.soldTo || {}; G.stats.soldTo[b.id] = (G.stats.soldTo[b.id] || 0) + 1;
    if (b.agency === 'osr') { G.stats.osrSales = (G.stats.osrSales || 0) + 1; O.bump(G, 'osr', -4, 'you sold to their buyer'); }
    if (b.agency === 'health' && bp.cat === 'medicine') O.bump(G, 'health', -5, 'you sold medicine to the hospital');
    if (v >= 250) O.bump(G, 'tax', 3 + Math.floor(v / 250), 'a big sale (' + U.money(v) + ')');
    if (risk >= 1 && !(G.patents && G.patents[bp.cat])) O.bump(G, 'bureau', risk * 2, 'an unregistered ' + (risk === 2 ? 'dangerous' : 'risky') + ' blueprint');
    return { buyer: b, risk: risk };
  };
  /* what became of it, a few cycles later */
  function settleAfter(G, rep) {
    G.after = G.after.filter(function (a) {
      if (a.due > G.cycle) return true;
      var p = { good: 0.04, neutral: 0.16, shady: 0.42, dangerous: 0.55 }[a.intent] + a.risk * ({ good: 0.03, neutral: 0.1, shady: 0.16, dangerous: 0.18 }[a.intent]);
      var b = D.BUYER_BY[a.buyer], roll = R(G), outc, pool, item;
      if (roll < p) outc = (a.risk === 2 && (a.intent === 'dangerous' || a.intent === 'shady') && R(G) < 0.6) ? 'dark' : 'bad';
      else outc = a.intent === 'good' || (a.intent === 'neutral' && R(G) < 0.45) ? 'good' : 'meh';
      pool = D.AFTER[outc]; item = pool[Math.floor(R(G) * pool.length)];
      var town = D.TOWNS[Math.floor(R(G) * D.TOWNS.length)], txt = item[1].replace('{item}', a.name).replace('{buyer}', b.name).replace('{town}', town);
      var rec = { c: G.cycle, sold: a.sold, name: a.name, buyer: b.name, out: outc, text: txt, icon: item[0] }; G.afterLog.push(rec); if (G.afterLog.length > 40) G.afterLog.shift();
      clip(G, item[0], txt, txt, a.cat, 'after'); rep.after.push(rec);
      if (outc === 'good') { G.stats.goodAfter = (G.stats.goodAfter || 0) + 1; G.fame = Math.min(100, G.fame + 6); D.AG_KEYS.forEach(function (k) { if (k !== 'secret') O.bump(G, k, -2, 'good news about your ' + a.name); }); G.brel[b.id] = Math.min(100, G.brel[b.id] + 3); }
      else if (outc === 'bad') { G.stats.badAfter = (G.stats.badAfter || 0) + 1; G.fame = Math.max(-50, G.fame - 8); var ag = item[2] === 'bureau' && a.patent ? 'tax' : item[2]; O.bump(G, ag, 14 + a.risk * 5, 'your ' + a.name + ' was misused'); G.brel[b.id] = Math.max(0, G.brel[b.id] - 4); }
      else if (outc === 'dark') { G.stats.darkAfter = (G.stats.darkAfter || 0) + 1; G.fame = Math.max(-50, G.fame - 15); O.bump(G, 'osr', 20, 'your ' + a.name + ' became a weapon'); O.bump(G, 'secret', 8, 'a weapon traced back to you'); if (G.stats.darkAfter >= 3 && !G.over) G.over = { win: false, reason: 'agency', ending: 'crisis_outside' }; }
      /* the colony may hear of it (through the glass, or a paper left near the tank) */
      if ((outc === 'bad' || outc === 'dark' || outc === 'good') && G.know >= 4 && R(G) < 0.25) hear(G, outc);
      return false;
    });
  }
  function hear(G, outc) {
    var l = Lin.init(G); l.outside = l.outside || [];
    if (outc === 'good') { G.trust = U.clamp(G.trust + 3, 0, 100); belief(G, 'Our gifts help the giants'); log(G, 'The colony learned that one of their inventions did good outside. Trust +3.', 'good'); }
    else { G.shield = Math.min(99, G.shield + 4); belief(G, 'The giants twist what we make'); log(G, 'The colony learned that one of their inventions was misused. Shield +4.', 'bad'); }
  }
  function belief(G, b) { var l = Lin.init(G); l.outside = l.outside || []; if (l.outside.indexOf(b) < 0) l.outside.push(b); if (l.outside.length > 3) l.outside.shift(); }
  O.belief = belief;

  /* ---------- crises leak, and the world notices ---------- */
  O.onSchedule = function (G, q) { if (q.type === 'germ') O.bump(G, 'health', 8, 'you used the Germ Cabinet'); };
  O.onImpact = function (G, imp) {
    O.init(G); if (imp.natural && imp.sev < 2) return;
    var deadly = imp.dead >= 8 || imp.sev >= 2;
    if (deadly && ['flood', 'drought', 'fire', 'fog', 'quake', 'freeze'].indexOf(imp.type) >= 0) O.bump(G, 'env', 4 + 2 * imp.sev, 'a deadly ' + D.CRISES[imp.type].name.toLowerCase() + ' in the tank');
    if (imp.sick || imp.type === 'germ') O.bump(G, 'health', 4 + imp.sev * 3, 'sickness in your lab');
    if (imp.caught) O.bump(G, 'secret', 2, 'the colony’s angry tape chatter');
    var kinds = Object.keys(D.LEAKS).filter(function (k) { return D.LEAKS[k].fams.indexOf(imp.type) >= 0; });
    if (!kinds.length || G.leaks.length >= 2) return;
    var k = kinds[0], cl = conLv(G), p = (0.22 + 0.14 * imp.sev) * (1 - 0.28 * cl); if (k === 'glow' && Sim.tech(G, 'con3')) p = 0;
    if (R(G) < p) G.leaks.push({ kind: k, c: G.cycle, id: G.nid++ });
  };
  /* the cleanup: ok = done in time; otherwise somebody notices */
  O.cleanup = function (G, id, ok) {
    var i = -1; G.leaks.forEach(function (l, j) { if (l.id === id) i = j; }); if (i < 0) return null; var lk = G.leaks.splice(i, 1)[0], L = D.LEAKS[lk.kind];
    if (ok) { log(G, L.icon + ' ' + L.name + ': cleaned up before anyone noticed.', 'good'); G.stats.cleaned = (G.stats.cleaned || 0) + 1; return { ok: true, L: L }; }
    var n = O.bump(G, L.ag, L.n, L.name.toLowerCase()); log(G, L.icon + ' ' + L.name + ' was noticed: +' + n + ' 👀 ' + D.AGENCIES[L.ag].short + '.', 'bad');
    G.outFlags.lastLeakAg = L.ag;
    if (!G.chain && R(G) < 0.45) { var w = ['w_neighbor', 'w_kids', 'w_mail'][Math.floor(R(G) * 3)]; G.chain = { id: w, at: G.cycle + 1 }; }
    return { ok: false, L: L, n: n };
  };
  /* ---------- spies at the door ---------- */
  var CLUES = {
    any: ['They ask how many rooms the house has, and which ones have locks.', 'Their shoes are far too expensive for the job.', 'They keep glancing at the covered tank.', 'They know your name before you say it.', 'Their story changes: first they came from the north, then the south.', 'A tiny glass lens peeks out of a coat button.', 'They write down the brand of your lock.', 'They ask what you sold last month, by name.'],
    salesman: ['They have no lamp to show you, only the box.', 'Their sample case is empty.'], census: ['Their clipboard has only your house on it.', 'They ask about your income, not your household.'],
    plumber: ['Their tools are brand new and spotless.', 'They head for the bench, not the sink.'], nurse: ['They never open their medical bag.', 'They ask about your “cabinet”, by name.'],
    writer: ['They take no notes about you, only about the tank.', 'Their questions are about the glass, not about inventing.'], accountant: ['They already have a copy of your sales.', 'They ask whether you keep cash in the lab.']
  };
  var HERRING = ['They seem a little nervous.', 'They sneeze at the dust.', 'They talk too much about the weather.', 'They admire your coffee cup.'];
  O.decorate = function (G, ev) {
    if (!ev || !ev.visit) return ev; O.init(G);
    var ag = ev.visit, pSpy = U.clamp(0.22 + (G.watch[ag] || 0) / 180, 0.2, 0.7), spy = R(G) < pSpy, diff = G.cycle >= 24 ? 2 : G.cycle >= 12 ? 1 : 0, ins = revealLv(G) >= 2 ? 1 : 0;
    var clues = [];
    if (spy) { var pool = (CLUES[ev.who] || []).concat(CLUES.any), n = U.clamp(2 - diff + ins, 1, 3); for (var i = 0; i < n && pool.length; i++) clues.push(pool.splice(Math.floor(R(G) * pool.length), 1)[0]); }
    else if (R(G) < 0.3) clues.push(HERRING[Math.floor(R(G) * HERRING.length)]);
    ev.spy = spy; ev.ag = ag; ev.clues = clues;
    if (clues.length) ev.text += ' ' + clues.join(' ');
    if (Sim.tech(G, 'sur3') || Sim.tech(G, 'soc3')) ev.text += spy ? ' (Your instinct: something is off.)' : ' (Your instinct: they seem genuine.)';
    return ev;
  };
  /* ---------- raids ---------- */
  O.RAID_ITEMS = [['tank', '🫙', 'Cover the tank', 'If they see the tank, the Committee hears about it.'], ['germ', '🧫', 'Lock the Germ Cabinet', 'Health Board finds the germs.'], ['bp', '📜', 'Hide unregistered blueprints', 'The Bureau takes them.'], ['cash', '💰', 'Hide the cash box', 'The Tax Office counts it.']];
  O.raidResult = function (G, hidden) {
    var r = G.raid; if (!r) return null; G.raid = null; hidden = hidden || {}; var missed = O.RAID_ITEMS.filter(function (it) { return !hidden[it[0]]; }), st = O.stageOf(G, r.ag), notes = [];
    var fine = 30 * missed.length * (st >= 3 ? 2 : 1); G.cash -= fine; if (fine) notes.push('Fined ' + U.money(fine) + '.');
    missed.forEach(function (it) {
      if (it[0] === 'tank') { O.bump(G, 'secret', 10, 'raiders saw the tank'); }
      if (it[0] === 'germ' && G.equip.germ) { G.sealedEq.germ = G.cycle + 3; notes.push('The Germ Cabinet is sealed for 3 cycles.'); O.bump(G, 'health', 4, 'they found the germs'); }
      if (it[0] === 'bp' && G.tray.length) { var bp = G.tray.pop(); notes.push('They took the ' + bp.name + '.'); }
      if (it[0] === 'cash' && G.cash > 100) { var n = Math.round(G.cash * 0.15); G.cash -= n; notes.push('They took ' + U.money(n) + ' “for checking”.'); }
    });
    O.bump(G, r.ag, missed.length <= 1 ? -18 : 4, missed.length <= 1 ? 'the raid found almost nothing' : 'the raid found things');
    var protectedTank = !missed.some(function (it) { return it[0] === 'tank'; });
    if (protectedTank) { G.trust = U.clamp(G.trust + 3, 0, 100); belief(G, 'The giant protects us from the grey ones'); notes.push('The colony saw you shield them: Trust +3.'); }
    else { G.shield = Math.min(99, G.shield + 3); belief(G, 'The giant has enemies'); notes.push('The colony saw the agents through the glass: Shield +3.'); }
    G.stats.raids = (G.stats.raids || 0) + 1;
    log(G, '🚨 Raid by the ' + D.AGENCIES[r.ag].name + ': ' + (missed.length ? notes.join(' ') : 'they found nothing.'), missed.length ? 'bad' : 'good');
    return { missed: missed.length, notes: notes };
  };
  /* ---------- things you can do about it ---------- */
  O.PAPER = 20;
  O.paperwork = function (G, ag) { if (G.cash < O.PAPER || (G.outFlags.paper || 0) >= G.cycle * 10 + 1 || ag === 'secret') return null; G.outFlags.paper = Math.max(G.outFlags.paper || 0, G.cycle * 10) + 1; G.cash -= O.PAPER; var n = O.bump(G, ag, -6, 'you filed your paperwork'); if (G.outFlags.demand && G.outFlags.demand.ag === ag) { G.outFlags.demand = null; log(G, 'Paperwork delivered on time.', 'good'); } return n; };
  O.paperLeft = function (G) { return Math.max(0, 1 - Math.max(0, (G.outFlags.paper || 0) - G.cycle * 10)); };
  O.bribeCost = function (G, ag) { return Math.round(30 + G.watch[ag] * 1.6); };
  O.bribeRisk = function (G, ag) { return U.clamp(0.15 + G.watch[ag] / 250 + (G.stats.bribes || 0) * 0.06, 0.15, 0.85); };
  O.bribe = function (G, ag) {
    var c = O.bribeCost(G, ag); if (G.cash < c || ag === 'secret') return null; G.cash -= c; G.stats.bribes = (G.stats.bribes || 0) + 1;
    if (R(G) < O.bribeRisk(G, ag)) { O.bump(G, ag, 28, 'a bribe was caught'); G.fame = Math.max(-50, G.fame - 8); log(G, 'The bribe was caught! +28 👀 ' + D.AGENCIES[ag].short + '.', 'bad'); return { caught: true }; }
    O.bump(G, ag, -22, 'someone was paid to look away'); log(G, 'Paid ' + U.money(c) + ': the ' + D.AGENCIES[ag].short + ' looks away (for now).', 'info'); return { caught: false };
  };
  O.SWEEP_SPOTS = 9;
  O.sweep = function (G, spot) {
    if ((G.outFlags.sweeps || 0) >= G.cycle * 10 + O.sweepsMax(G)) return { none: true };
    G.outFlags.sweeps = Math.max(G.outFlags.sweeps || 0, G.cycle * 10) + 1;
    var i = -1; G.bugs.forEach(function (b, j) { if (b.spot === spot) i = j; });
    if (i < 0) return { found: false };
    var b = G.bugs.splice(i, 1)[0]; log(G, '🔦 Found a listening bug (' + D.AGENCIES[b.ag].short + ') and crushed it.', 'good'); return { found: true, ag: b.ag };
  };
  O.sweepsMax = function (G) { return 3 + (Sim.tech(G, 'sur1') ? 1 : 0) + (Sim.tech(G, 'sur2') ? 1 : 0); };
  O.sweepsLeft = function (G) { return Math.max(0, O.sweepsMax(G) - Math.max(0, (G.outFlags.sweeps || 0) - G.cycle * 10)); };
  /* ---------- event mechanics (called from Ev.apply) ---------- */
  O.fx = function (G, f, tank, ev, notes) {
    var k = f[0]; if (tank) return false; O.init(G);
    if (k === 'watch') { var n = O.bump(G, f[1], f[2], f[3] || ''); if (n) notes.push((n > 0 ? '+' : '−') + Math.abs(n) + ' 👀 ' + D.AGENCIES[f[1]].short + '.'); return true; }
    if (k === 'watchAll') { D.AG_KEYS.forEach(function (a) { if (a !== 'secret') O.bump(G, a, f[1], f[2] || ''); }); notes.push('Every agency ' + (f[1] > 0 ? '+' : '−') + Math.abs(f[1]) + ' 👀.'); return true; }
    if (k === 'fame') { G.fame = U.clamp(G.fame + f[1], -50, 100); notes.push('Reputation ' + (f[1] > 0 ? 'up' : 'down') + '.'); return true; }
    if (k === 'flag') { G.outFlags[f[1]] = G.cycle; return true; }
    if (k === 'spy') {
      var ag = (ev && ev.ag) || 'osr', spy = ev && ev.spy, who = D.AGENCIES[ag].short;
      belief(G, 'Giants come to the Maker’s door');
      if (f[1] === 'out') { if (spy) { O.bump(G, ag, 3, 'you threw out their agent'); notes.push('They were a spy (' + who + '), and they left with nothing. +3 👀.'); G.stats.spiesCaught = (G.stats.spiesCaught || 0) + 1; } else { G.fame = Math.max(-50, G.fame - 3); notes.push('They were just an honest visitor. Reputation down a little.'); } }
      else if (f[1] === 'fake') { if (spy) { O.bump(G, ag, -10, 'their spy took home fake notes'); G.stats.fedFakes = (G.stats.fedFakes || 0) + 1; notes.push('A spy (' + who + ') went home with nonsense. −10 👀.'); } else { G.fame = Math.max(-50, G.fame - 1); notes.push('They were honest, and very confused.'); } }
      else { if (spy) { O.bump(G, ag, 15, 'a spy got a good look'); G.stats.spiesMissed = (G.stats.spiesMissed || 0) + 1; notes.push('That was a spy (' + who + '), and they saw a lot. +15 👀.'); if (R(G) < 0.6) { var spot = Math.floor(R(G) * O.SWEEP_SPOTS); G.bugs.push({ ag: ag, spot: spot, c: G.cycle }); notes.push('Something small was left behind…'); } } else { var gain = 20 + Math.floor(R(G) * 30); G.cash += gain; G.fame = Math.min(100, G.fame + 3); notes.push('An honest visitor. They leave a tip of ' + U.money(gain) + ' and say kind things about you.'); } }
      return true;
    }
    if (k === 'witness') {
      var ag2 = G.outFlags.lastLeakAg || 'env';
      if (f[1] === 'friend') { G.stats.friends = (G.stats.friends || 0) + 1; notes.push('Now they are a friend. They will warn you before raids.'); }
      else if (f[1] === 'bribe') { if (R(G) < 0.8) notes.push('They take the money and forget what they saw.'); else { O.bump(G, ag2, 12, 'a witness refused your money'); notes.push('They refuse, and report you. +12 👀.'); } }
      else { if (R(G) < 0.5) notes.push('They hurry off and say nothing.'); else { O.bump(G, ag2, 14, 'a scared witness reported you'); G.fame = Math.max(-50, G.fame - 3); notes.push('They report you, and gossip. +14 👀.'); } }
      return true;
    }
    if (k === 'inspect') {
      var dirty = f[1] === 'health' ? !!(G.used && (G.used.germ || G.lastGerm >= G.cycle - 4)) || (G.lastGerm >= G.cycle - 4) : (G.lastWet >= G.cycle - 3);
      if (dirty) { G.cash -= f[1] === 'health' ? 40 : 30; O.bump(G, f[1], -4, 'you cooperated (and paid a fine)'); notes.push('They found traces: fined ' + U.money(f[1] === 'health' ? 40 : 30) + '. −4 👀.'); }
      else { O.bump(G, f[1], f[1] === 'health' ? -12 : -10, 'a clean inspection'); notes.push('All clean.'); }
      return true;
    }
    if (k === 'newspaper') { var lastBad = G.afterLog.slice(-4).filter(function (a) { return a.out === 'bad' || a.out === 'dark'; }).length, lastGood = G.afterLog.slice(-4).filter(function (a) { return a.out === 'good'; }).length; if (lastBad > lastGood) { hear(G, 'bad'); notes.push('They read bad news about their inventions.'); } else if (lastGood) { hear(G, 'good'); notes.push('They read good news about their inventions.'); } else notes.push('Nothing in it about them.'); return true; }
    if (k === 'copycat') { var cc = ev && ev.cat ? ev.cat : U.pick(G, D.CAT_KEYS); if (G.patents && G.patents[cc]) { notes.push('Your patent stops them.'); O.bump(G, 'bureau', -3, 'your patent held up'); } else { G.market[cc] = Math.max(0.45, G.market[cc] * 0.65); clip(G, '📉', 'Cheap copies of ' + D.CAT_USE[cc] + ': ' + D.CATS[cc].icon + ' ⬇', 'A factory is selling cheap copies.', cc); } return true; }
    if (k === 'leakroll') { if (!Sim.tech(G, 'con2')) { O.bump(G, 'health', 6, 'a sick lab mouse got out'); notes.push('+6 👀 Health Board.'); } else notes.push('Your locked cabinets held it.'); return true; }
    if (k === 'freeze') { var fz = Math.min(Math.max(0, G.cash), ev ? ev.n : 50); G.cash -= fz; G.frozen = { n: (G.frozen ? G.frozen.n : 0) + fz, until: G.cycle + 2 }; notes.push(U.money(fz) + ' frozen for 2 cycles.'); return true; }
    return false;
  };
  /* ---------- each cycle: drift, bugs, pressure by stage, raids, action at 100 ---------- */
  O.endCycle = function (G, rep) {
    O.init(G); rep.after = []; rep.letters = []; G.wnew = [];
    /* leaks nobody cleaned */
    G.leaks.slice().forEach(function (l) { if (l.c < G.cycle) O.cleanup(G, l.id, false); });
    if (G.raid && G.raid.c < G.cycle) O.raidResult(G, {});
    if (G.frozen && G.frozen.until <= G.cycle) { G.cash += G.frozen.n; log(G, 'The Tax Office unfroze ' + U.money(G.frozen.n) + '.', 'good'); G.frozen = null; }
    Object.keys(G.sealedEq).forEach(function (k) { if (G.sealedEq[k] <= G.cycle) delete G.sealedEq[k]; });
    settleAfter(G, rep);
    /* careful play cools them down */
    D.AG_KEYS.forEach(function (k) { var cool = k === 'secret' ? 0.5 : 1.5; if (k === 'health' && !(G.lastGerm >= G.cycle - 2)) cool += 1; if (G.watch[k] >= 50) cool += 1; if (G.watch[k] > 0) { G.outFlags.cool = G.outFlags.cool || {}; G.outFlags.cool[k] = (G.outFlags.cool[k] || 0) + cool; var whole = Math.floor(G.outFlags.cool[k]); if (whole) { G.outFlags.cool[k] -= whole; O.bump(G, k, -whole, 'a quiet cycle'); } } });
    G.bugs.forEach(function (b) { O.bump(G, b.ag, 2, 'a hidden bug in your lab'); });
    if (G.earned > 2000 && G.cycle % 4 === 0) O.bump(G, 'tax', Math.min(6, Math.floor(G.earned / 2000)), 'your earnings keep growing');
    var others = D.AG_KEYS.reduce(function (a, k) { return k === 'secret' ? a : a + G.watch[k]; }, 0);
    if (G.cycle >= 12 && (others >= 170 || G.know >= 7 || D.AG_KEYS.some(function (k) { return k !== 'secret' && G.watch[k] >= 75; }))) O.bump(G, 'secret', 2, 'the tank is being noticed');
    /* a demand you did not meet */
    if (G.outFlags.demand && G.outFlags.demand.by < G.cycle) { var dm = G.outFlags.demand; G.outFlags.demand = null; G.cash -= 40; O.bump(G, dm.ag, 10, 'you missed their paperwork deadline'); rep.letters.push('✉️ You missed the ' + D.AGENCIES[dm.ag].short + '’s deadline: fined ₵40.'); }
    /* pressure by stage */
    var raided = false;
    D.AG_KEYS.forEach(function (k) {
      var st = O.stageOf(G, k), A = D.AGENCIES[k];
      if (st === 4) { act(G, k, rep); return; }
      if (st === 1 && R(G) < 0.18) {
        if (R(G) < 0.5 && k !== 'secret') { var fine = 15 + Math.floor(R(G) * 25); G.cash -= fine; rep.letters.push(A.icon + ' A letter from the ' + A.name + ': a small fine of ' + U.money(fine) + '.'); }
        else if (k === 'osr' || k === 'health' || k === 'bureau') { G.flags.contract = G.flags.contract || { cat: k === 'health' ? 'medicine' : k === 'osr' ? 'energy' : U.pick(G, D.CAT_KEYS), left: 4 }; rep.letters.push(A.icon + ' The ' + A.name + ' offers a contract: double pay for ' + D.CATS[G.flags.contract.cat].name + ' (4 cycles). Attention can pay!'); }
        else rep.letters.push(A.icon + ' The ' + A.name + ' sends a polite letter with questions.');
      } else if (st === 2 && R(G) < 0.25 && !G.outFlags.demand) {
        var roll = R(G);
        if (roll < 0.4 && k !== 'secret') { G.outFlags.demand = { ag: k, by: G.cycle + 2 }; rep.letters.push(A.icon + ' The ' + A.name + ' demands paperwork within 2 cycles (Watching panel › 📝, ' + U.money(O.PAPER) + '). Miss it: ₵40 fine.'); }
        else if (roll < 0.6 && k === 'health' && G.equip.germ) { G.sealedEq.germ = G.cycle + 2; rep.letters.push('🩺 The Health Board orders the Germ Cabinet sealed for 2 cycles.'); }
        else if (roll < 0.75 && k === 'tax' && G.cash > 80) { var fz = Math.round(G.cash * 0.2); G.cash -= fz; G.frozen = { n: (G.frozen ? G.frozen.n : 0) + fz, until: G.cycle + 2 }; rep.letters.push('🧾 The Tax Office freezes ' + U.money(fz) + ' for 2 cycles.'); }
        else if (roll < 0.9 && k === 'bureau' && G.tray.some(function (b) { return !(G.patents && G.patents[b.cat]); })) { var bi = G.tray.findIndex(function (b) { return !(G.patents && G.patents[b.cat]); }), lost = G.tray.splice(bi, 1)[0]; rep.letters.push('📑 The Bureau confiscates an unregistered blueprint: the ' + lost.name + '.'); }
        else if (k === 'env') { var eqs = Object.keys(G.equip).filter(function (x) { return !G.equip[x].broken; }); if (eqs.length) { var ek = eqs[Math.floor(R(G) * eqs.length)]; G.sealedEq[ek] = G.cycle + 2; rep.letters.push('🌿 The Environmental Agency orders the ' + D.EQUIP[ek].name + ' shut for 2 cycles.'); } }
        else rep.letters.push(A.icon + ' A surprise visit from the ' + A.name + '. They leave, frowning.');
      } else if (st === 3 && !raided && !G.raid && (G.outFlags.lastRaid || -9) < G.cycle - 3 && R(G) < 0.35) {
        raided = true; G.outFlags.lastRaid = G.cycle; G.raid = { ag: k, c: G.cycle, warned: (G.stats.friends || 0) > 0 }; rep.raid = k;
        rep.letters.push('🚨 The ' + A.name + ' is at the door! Hide things before it opens.');
      }
    });
    rep.wnew = G.wnew.slice();
  };
  function act(G, k, rep) {
    var A = D.AGENCIES[k];
    if (k === 'bureau') { var n = G.tray.length; G.tray = []; G.watch.bureau = 60; G.outFlags.noSales = G.cycle + 2; rep.letters.push('⛔ The Bureau of Inventions takes your whole out-tray (' + n + ' blueprints) and blocks sales for 2 cycles.'); log(G, 'The Bureau acted: out-tray seized, sales blocked for 2 cycles.', 'bad'); return; }
    if (k === 'tax') { var t = Math.round(Math.max(0, G.cash) * 0.4); G.cash -= t; G.debt = (G.debt || 0) + 100; G.watch.tax = 55; rep.letters.push('⛔ The Tax Office takes ' + U.money(t) + ' and adds ₵100 to your debt.'); log(G, 'The Tax Office acted: took ' + U.money(t) + ', debt +₵100.', 'bad'); return; }
    if (G.over) return;
    var end = k === 'health' ? 'board_sealed' : k === 'env' ? 'closed_pollution' : 'tank_seized';
    if (k === 'secret') end = G.trust >= 60 && G.fame >= 25 ? 'summit' : (G.outFlags.metCommittee || G.trust >= 45) ? 'committee_deal' : 'tank_seized';
    G.over = { win: end === 'summit', reason: 'agency', ending: end, agency: k };
    rep.letters.push('⛔ The ' + A.name + ' takes action.');
  }
  /* summary for the end of game and history */
  O.summary = function (G) { if (!G.watch) return null; return { watch: JSON.parse(JSON.stringify(G.watch)), good: G.stats.goodAfter || 0, bad: G.stats.badAfter || 0, dark: G.stats.darkAfter || 0, fame: G.fame }; };
  return O;
})();
