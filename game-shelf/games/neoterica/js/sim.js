/* Neoterica rules engine. Pure logic, no DOM: the UI calls these and animates the report. */
var Sim = (function () {
  var S = {}, D = DATA, R = function (G) { return U.rng(G); };
  S.MAX_QUEUE = 3;
  S.maxQueue = function (G) { return S.MAX_QUEUE + (G.upg && G.upg.rig ? 1 : 0); };
  S.has = function (G, id) { return !!(G.upg && G.upg[id]); };

  function hab(G) { return G.hab ? D.HABITATS.filter(function (h) { return h.id === G.hab; })[0] : null; }
  S.hab = hab;
  function mods(G) { var h = hab(G); return (h && h.mods) || {}; }
  S.totalPop = function (G) { return G.pop.reduce(function (a, b) { return a + b; }, 0); };
  S.baseTier = function (G) { var k = G.know; return k < 2 ? 1 : k < 4 ? 2 : k < 7 ? 3 : 4; };
  S.cap = function (G) { return 30 + 6 * (G.perks.agri || 0) + (S.has(G, 'nursery') ? 6 : 0) + (S.has(G, 'extension') ? 10 : 0); };
  S.capD = function (G, d) { return S.cap(G) + ((G.terrace && G.terrace[d]) || 0); };
  /* ---------- crisis equipment ---------- */
  S.owns = function (G, t) { return !!(G.equip && G.equip[t]); };
  S.opt = function (k) { return D.OPTS[k] || D.OPTS[D.OPTS[k] ? k : 'flood']; };
  S.qName = function (q) { return q.opt && D.OPTS[q.opt] ? D.OPTS[q.opt].name : D.CRISES[q.type].name; };
  S.qIcon = function (q) { return q.opt && D.OPTS[q.opt] ? D.OPTS[q.opt].icon : D.CRISES[q.type].icon; };
  S.tech = function (G, id) { return !!(G.tech && G.tech[id]); };
  S.canBuy = function (G, k) { var o = D.OPTS[k]; return !!o && (!o.tech || S.tech(G, o.tech)); };
  S.techWhy = function (G, id) { var t = D.TECH_BY[id]; if (!t) return 'Unknown.'; if (S.tech(G, id)) return 'Already researched.'; var miss = t.req.filter(function (r) { return !S.tech(G, r); }); if (miss.length) return 'Needs ' + miss.map(function (r) { return D.TECH_BY[r].name; }).join(', ') + ' first.'; if (G.cash < t.cost) return 'Not enough cash (' + U.money(t.cost) + ').'; if ((G.notes || 0) < t.notes) return 'Not enough lab notes (' + t.notes + ').'; return ''; };
  S.research = function (G, id) { if (S.techWhy(G, id)) return false; var t = D.TECH_BY[id]; G.cash -= t.cost; G.notes -= t.notes; G.tech[id] = true; G.stats.techs = (G.stats.techs || 0) + 1; G.stats.branch = G.stats.branch || {}; G.stats.branch[t.br] = (G.stats.branch[t.br] || 0) + 1; log(G, 'Lab research: ' + t.name + ' (' + U.money(t.cost) + ', ' + t.notes + ' notes). ' + t.tip, 'good'); Lin.act(G, 'Researched ' + t.name); return true; };
  S.sickOK = function (G, k) { var sk = D.SICK[k]; return !!sk && S.eqLv(G, 'germ') >= sk.lv && (!sk.tech || S.tech(G, sk.tech)); };
  S.eqLv = function (G, t) { return G.equip && G.equip[t] ? G.equip[t].lv : 0; };
  S.maxSev = function (G, t) { return Math.min(3, S.eqLv(G, t)) - 1; };
  S.upCost = function (G, t) { var lv = S.eqLv(G, t); return lv >= 1 && lv <= 3 ? D.EQUIP[t].up[lv - 1] : 0; };
  S.repairCost = function (t, G) { return Math.round(D.EQUIP[t].price * 0.3 * (G && S.tech(G, 'geo3') ? 0.5 : 1)); };
  S.buyEquip = function (G, t) { var E = D.EQUIP[t]; if (!E || S.owns(G, t) || G.cash < E.price || !S.canBuy(G, t)) return false; G.cash -= E.price; G.equip[t] = { lv: 1, broken: false, plugged: false, wear: 0, fill: D.OPTS[t] && D.OPTS[t].fam === 'germ' ? 3 : null }; G.stats.equipSpent = (G.stats.equipSpent || 0) + E.price; log(G, 'Bought the ' + E.name + ' (' + U.money(E.price) + '). ' + (D.OPTS[t] || D.CRISES[t]).name + ' cards can now be played.', 'good'); Lin.act(G, 'Bought the ' + E.name); drawHand(G); return true; };
  S.upEquip = function (G, t) { var c = S.upCost(G, t); if (!c || G.cash < c) return false; G.cash -= c; G.equip[t].lv++; G.stats.equipSpent = (G.stats.equipSpent || 0) + c; log(G, D.EQUIP[t].name + ' upgraded: ' + D.EQUIP_LV[G.equip[t].lv] + ' (' + U.money(c) + ').', 'good'); Lin.act(G, 'Upgraded the ' + D.EQUIP[t].name); return true; };
  S.repair = function (G, t) { if (!S.owns(G, t) || !G.equip[t].broken) return false; var c = S.repairCost(t, G); if (G.cash < c) return false; G.cash -= c; G.equip[t].broken = false; log(G, 'Repaired the ' + D.EQUIP[t].name + ' (' + U.money(c) + ').', 'good'); Lin.act(G, 'Repaired the ' + D.EQUIP[t].name); return true; };
  /* ---------- the Maker's own life ---------- */
  S.payDebt = function (G) { var n = Math.min(100, G.debt || 0); if (!n || G.cash < n) return false; G.cash -= n; G.debt -= n; log(G, 'Paid ' + U.money(n) + ' off the lab’s debt (' + U.money(G.debt) + ' left).', 'good'); Lin.act(G, 'Paid off ' + U.money(n) + ' of debt'); if (!G.debt) log(G, 'The lab is debt-free.', 'good'); return true; };
  S.PATENT = 150;
  S.patent = function (G, cat) { if (G.patents[cat] || G.cash < S.PATENT) return false; G.cash -= S.PATENT; G.patents[cat] = true; log(G, 'Patent filed for ' + D.CATS[cat].name + ' (' + U.money(S.PATENT) + '): rivals can no longer crash its price, and repeat sales lose less.', 'good'); Lin.act(G, 'Patented ' + D.CATS[cat].name); return true; };
  S.exhibitCost = function (G) { return 120 * ((G.rep || 0) + 1); };
  S.exhibit = function (G) { if ((G.rep || 0) >= 3) return false; var c = S.exhibitCost(G); if (G.cash < c) return false; G.cash -= c; G.rep = (G.rep || 0) + 1; log(G, 'You held an exhibition (' + U.money(c) + '). Reputation ' + G.rep + ': better buyers, +8% per level on every sale.', 'good'); Lin.act(G, 'Held an exhibition'); return true; };
  S.gift = function (G, id, d) {
    var g = D.GIFTS.filter(function (x) { return x.id === id; })[0]; if (!g || G.cash < g.cost) return false; G.cash -= g.cost; G.stats.gifts = (G.stats.gifts || 0) + 1; var l = Lin.init(G);
    if (id === 'art') { G.trust = U.clamp(G.trust + 6, 0, 100); l.soft = Math.min(10, l.soft + 1); if (U.rng(G) < 0.4) l.legends.push({ kind: 'gift', c: G.cycle, name: 'The Gallery of Gen ' + G.cycle }); }
    if (id === 'music') { G.trust = U.clamp(G.trust + 8, 0, 100); l.faith = Math.min(1, l.faith + 0.05); }
    if (id === 'terrace') { d = d == null ? 0 : d; G.terrace[d] = (G.terrace[d] || 0) + 5; G.trust = U.clamp(G.trust + 10, 0, 100); l.legends.push({ kind: 'gift', d: d, c: G.cycle, name: 'The Gift of the ' + D.DISTRICTS[d].name + ' Terrace' }); }
    log(G, 'A gift to the colony: ' + g.name + ' (' + U.money(g.cost) + ').', 'good'); chron(G, 'The Maker gave the colony ' + g.name.toLowerCase() + '.'); Lin.act(G, 'Gave ' + g.name.toLowerCase()); Tape.reply(G, 'gift'); return true;
  };
  /* retire: close the lab at any time; the ending follows from the game so far */
  S.retire = function (G) { if (G.over) return false; Lin.act(G, 'Closed the lab and retired'); G.over = { win: true, reason: 'retire' }; var en = Endings.resolve(G); G.over.title = en.title; G.over.text = en.scene; G.over.good = en.good; return true; };
  /* the final era: every endless game reaches a turning point, then a major ending */
  S.finalAt = function (G) { return G.know >= 9 ? Math.min(24, G.cycle + 1) : 32; };
  /* the Maker's own words on the tape: precise and consistent reads as trustworthy; contradictions raise doubt; a lie that names the truth slips */
  /* ---------- the Maker's words on the tape (Mad Libs or free typing) ---------- */
  S.TONES = { calm: 0, kind: 0, urgent: 2, stern: 1 };
  /* read free text the way the Neoterics would: crisis words, districts, times, tone */
  S.parse = function (text) {
    var t = String(text || '').toLowerCase(), out = { opt: null, dist: null, eta: null, tone: null };
    D.OPT_KEYS.forEach(function (k) { var o = D.OPTS[k]; if (!out.opt && t.indexOf(o.name.toLowerCase()) >= 0) out.opt = k; });
    if (!out.opt) D.CRISIS_KEYS.forEach(function (f) { if (!out.opt && (t.indexOf(D.CRISES[f].name.toLowerCase()) >= 0 || t.indexOf(f) >= 0)) out.opt = f; });
    D.DISTRICTS.forEach(function (dd, i) { if (out.dist == null && t.indexOf(dd.name.toLowerCase()) >= 0) out.dist = i; });
    var m = t.match(/\b(1|2|3|one|two|three)\b/); if (m) out.eta = { 1: 1, one: 1, 2: 2, two: 2, 3: 3, three: 3 }[m[1]]; else if (/next|tomorrow|soon/.test(t)) out.eta = 1;
    if (/urgent|now|run|hurry|danger/.test(t)) out.tone = 'urgent'; else if (/calm|easy|gentle|no rush/.test(t)) out.tone = 'calm'; else if (/must|obey|order/.test(t)) out.tone = 'stern'; else if (/please|friend|love|care/.test(t)) out.tone = 'kind';
    return out;
  };
  /* how much they believe the words: specific + consistent + tone that fits; each word carries history (after a lie, its words weigh less) */
  S.wordWeight = function (G, w) { return (G.words && G.words[w] != null) ? G.words[w] : 1; };
  S.wording = function (G, p) {
    var w = p.words || null, real = D.OPTS[p.type] || {}, out = { mul: 1, note: '', slip: false, precise: false, contra: false, vague: false };
    if (!w && !p.msg) return out;
    if (!w) { var pr = S.parse(p.msg); w = { crisis: pr.opt, dist: pr.dist, time: pr.eta, tone: pr.tone, free: true }; }
    var keys = [w.crisis, w.dist != null ? 'd' + w.dist : null, w.time != null ? 't' + w.time : null, w.tone, w.advice].filter(function (x) { return x != null; });
    var weight = keys.length ? keys.reduce(function (a, k) { return a + S.wordWeight(G, k); }, 0) / keys.length : 0.9;
    var specific = w.crisis && w.dist != null && w.time != null, vague = !w.crisis || w.dist == null;
    var toneFit = !w.tone || (S.TONES[w.tone] === p.sev) || (w.tone === 'kind' && p.sev === 0) || (w.tone === 'stern' && p.sev >= 1);
    var FIT = { flood: 'high', freeze: 'warm', drought: 'water', blight: 'food', quake: 'open', dark: 'lamps', swarm: 'nets', fog: 'masks', fire: 'breaks', social: 'together', germ: 'clean' }, advFit = !w.advice || ['inside', 'walls', 'trust', 'nopanic', 'heal'].indexOf(w.advice) >= 0 ? 1 : w.advice === FIT[real.fam] ? 1.06 : 0.95;
    out.mul = Math.max(0.6, Math.min(1.25, (specific ? 1.1 : vague ? 0.85 : 0.97) * (toneFit ? 1 : 0.9) * weight * advFit));
    out.advFit = advFit;
    out.precise = specific; out.vague = vague; out.toneFit = toneFit; out.weight = weight;
    out.note = (advFit > 1 ? 'Good advice for this crisis. ' : advFit < 1 ? 'That advice does not fit this crisis. ' : '') + (vague ? 'Vague: they are not sure what to prepare for.' : !toneFit ? 'The tone does not fit the danger: they doubt it a little.' : specific ? 'Clear and specific: they take it seriously.' : 'Fairly clear.');
    if (weight < 0.9) out.note += ' Some of your words carry little weight after past lies.';
    return out;
  };
  /* words gain weight when they prove true, lose it when they hid a lie */
  function weighWords(G, words, delta) { if (!words) return; G.words = G.words || {}; [words.crisis, words.dist != null ? 'd' + words.dist : null, words.time != null ? 't' + words.time : null, words.tone, words.advice].forEach(function (k) { if (k == null) return; G.words[k] = U.clamp((G.words[k] == null ? 1 : G.words[k]) + delta, 0.5, 1.2); }); }
  S.sellAt = function (G, id, v, buyerId, ratio) { var i = findBp(G, id); if (i < 0) return null; if (S.salesBlocked(G)) return { blocked: S.salesBlocked(G) }; var bp = G.tray[i]; if (bp.trojan) return S.sell(G, id, buyerId); G.tray.splice(i, 1); var xb = buyerId ? D.BUYER_BY[buyerId] : null, xc2 = xb ? Out.applyCross(G, xb, bp, v) : { v: v, note: '' }; v = xc2.v; Out.afterSale(G, bp, xb, Math.round(v), ratio || 1); if (G.flags.contract && G.flags.contract.cat === bp.cat) G.flags.contract = null; v = Math.round(v); G.cash += v; G.earned += v; G.sat[bp.cat] = (G.sat[bp.cat] || 0) + 1; G.stats.soldCat[bp.cat] = (G.stats.soldCat[bp.cat] || 0) + 1; G.stats.sold = (G.stats.sold || 0) + 1; if (bp.tier >= 4) G.stats.soldMaster = true; log(G, 'Haggled: sold ' + bp.name + ' for ' + U.money(v) + '.', 'cash'); Lin.act(G, 'Haggled the ' + bp.name + ' for ' + U.money(v)); return { v: v, bp: bp, crossed: xc2.note }; };
  /* machine care: plug in new machines, oil worn ones, refill the Germ Cabinet */
  S.careWhy = function (G, k) { var e = G.equip[k]; if (!e) return ''; if (e.plugged === false) return 'Plug in the ' + D.EQUIP[k].name + ' first (Lab › Bench).'; if (D.OPTS[k] && D.OPTS[k].fam === 'germ' && e.fill === 0) return 'Refill the Germ Cabinet first (Lab › Bench).'; return ''; };
  S.plug = function (G, k) { if (!G.equip[k]) return false; G.equip[k].plugged = true; Lin.act(G, 'Plugged in the ' + D.EQUIP[k].name); return true; };
  S.oil = function (G, k) { if (!G.equip[k]) return false; G.equip[k].wear = 0; return true; };
  S.REFILL = 15;
  S.refill = function (G, k) { if (!G.equip[k] || G.cash < S.REFILL) return false; G.cash -= S.REFILL; G.equip[k].fill = 3; log(G, 'Refilled the Germ Cabinet (' + U.money(S.REFILL) + ').', 'info'); return true; };
  /* the spy lens: once a cycle you may catch the secret Shield diggers at work */
  S.catchDiggers = function (G) { if (G.flags.caughtDig === G.cycle || G.shield < 4) return null; G.flags.caughtDig = G.cycle; G.shield = Math.max(0, G.shield - 3); G.notes = (G.notes || 0) + 1; G.trust = U.clamp(G.trust - 1, 0, 100); log(G, 'Through the lens you caught their Shield diggers at work. They scattered: Shield −3, +1 lab note. They felt watched: Trust −1.', 'info'); Lin.act(G, 'Caught the Shield diggers through the lens'); return true; };
  /* replying to the colony on the tape (once a cycle) */
  S.reply = function (G, kind, text) {
    if (G.replied === G.cycle) return null; G.replied = G.cycle; var l = Lin.init(G), fx = '';
    if (kind === 'sorry') { G.trust = U.clamp(G.trust + 2, 0, 100); l.faith = Math.min(1, l.faith + 0.02); fx = 'Trust +2'; }
    else if (kind === 'thanks') { G.trust = U.clamp(G.trust + 1, 0, 100); fx = 'Trust +1'; }
    else if (kind === 'stern') { G.trust = U.clamp(G.trust - 3, 0, 100); G.shield = Math.max(0, G.shield - 2); G.cult = Math.min(30, (G.cult || 0) + 3); fx = 'Trust −3, Shield −2, radicals +'; }
    Tape.push(G, 'maker', text || ({ sorry: 'I am sorry', thanks: 'Thank you', stern: 'Obey and you will be safe' }[kind] || '…'));
    Lin.act(G, 'Replied on the tape: ' + (text || kind)); log(G, 'You replied on the tape. ' + fx, 'info'); return fx;
  };
  S.freeTank = function (G) { if (G.cash < S.FREE || G.over) return false; G.cash -= S.FREE; Lin.act(G, 'Bought the building and freed the tank'); G.over = { win: true, reason: 'natural', ending: 'free_tank', title: '', text: '' }; return true; };
  S.handSize = function (G) { return 3 + (G.perks.mech || 0); };
  S.upkeep = function (G) {
    var d = D.DIFF[G.diff] || D.DIFF.standard, m = mods(G);
    return Math.round((G.debt || 0) * 0.015) + Math.round((S.tech(G, 'hyd3') ? 0.9 : 1) * (10 + (2.2 * G.cycle + 0.05 * G.cycle * G.cycle) * (G.diff === 'gentle' ? 0.6 : 1)) * d.upkeep * (m.upkeep || 1) * (1 - 0.1 * (G.perks.water || 0)) * (S.has(G, 'climate') ? 0.85 : 1) * (G.upkeepMod || 1));
  };
  /* the operating fee for one use of a machine */
  S.crisisCost = function (G, type, sev) {
    var c = D.EQUIP[type].fee * [1, 2.2, 4][sev] * (1 - 0.15 * (G.perks.energy || 0)) * (1 + S.totalPop(G) / 200) * (S.tech(G, 'hyd2') && D.OPTS[type] && D.OPTS[type].fam === 'flood' ? 0.8 : 1);
    if (D.OPTS[type] && mods(G).cheap === D.OPTS[type].fam && type !== D.OPTS[type].fam) c *= 0.5;
    if (mods(G).cheap === type) c *= 0.5;
    return Math.max(1, Math.round(c));
  };
  /* complacency: after 3 warnings in a row they stop pushing themselves (−10% prep per extra warning, down to −50%) */
  S.complacency = function (G) { var n = (G.warnStreak || 0) - 2; return n > 0 ? Math.max(0.35, 1 - 0.16 * n) : 1; };
  S.belief = function (G) { return U.clamp((0.35 + G.trust / 100 * 0.65) * (1 - 0.12 * G.lies) * S.complacency(G), 0.1, 1); };
  /* factions: loyalists follow trust, radicals follow the Shield (shares of the colony, %) */
  S.loyal = function (G) { return Math.round(U.clamp(G.trust - G.shield / 2, 5, 90)); };
  S.radical = function (G) { return Math.round(U.clamp(G.shield * 0.8 + (50 - G.trust) * 0.4 + (G.lin ? Lin.radAdd(G) : 0) + (G.cult || 0) - 8 * (G.perks.social || 0), 0, 90)); };
  S.caughtChance = function (G) { return U.clamp(0.3 + G.know * 0.07 - (S.has(G, 'scope') ? 0.12 : 0) - (S.tech(G, 'sur3') ? 0.1 : 0), 0.05, 0.9); };
  S.parleyCost = function (G) { return Math.round((80 + 5 * G.cycle) * (S.tech(G, 'soc3') ? 0.5 : 1)); };
  S.parleyWhy = function (G) {
    if (G.shield < 10) return 'The Shield is too small to talk about yet (10%+).';
    if (G.cycle - (G.parleyAt == null ? -99 : G.parleyAt) < 5) return 'They will not parley again so soon (every 5 cycles).';
    if (!G.tray.length) return 'You need a blueprint to give them as a token.';
    if (G.cash < S.parleyCost(G)) return 'Not enough cash.';
    return '';
  };
  S.parley = function (G, id) {
    if (S.parleyWhy(G)) return null; var i = findBp(G, id); if (i < 0) return null; var bp = G.tray.splice(i, 1)[0], c = S.parleyCost(G);
    Lin.act(G, 'Parleyed with ' + G.speaker); G.cash -= c; G.shield = Math.max(0, G.shield - 15); G.trust = U.clamp(G.trust + 5, 0, 100); G.parleyAt = G.cycle; G.stats.parleys = (G.stats.parleys || 0) + 1;
    Tape.reply(G, 'parley');
    log(G, 'You parleyed with the Speaker (' + U.money(c) + ' and the ' + bp.name + '). Shield −15, Trust +5.', 'good');
    chron(G, 'The Maker came to the glass and talked with ' + G.speaker + '. The Shield work slowed.');
    return { bp: bp, cost: c };
  };
  S.buy = function (G, id) {
    var u = D.UPGRADES.filter(function (x) { return x.id === id; })[0]; if (!u || S.has(G, id) || G.cash < u.cost) return false;
    G.cash -= u.cost; G.upg = G.upg || {}; G.upg[id] = true; Lin.act(G, 'Bought ' + u.name); log(G, 'Lab upgrade: ' + u.name + ' (' + U.money(u.cost) + '). ' + u.tip, 'good'); return true;
  };
  function heroName(G, kind) { return Lin.hero(G, kind || 'builders'); }
  function chron(G, t, hero) { G.chron = G.chron || []; G.chron.unshift({ c: G.cycle, t: t, h: hero || null }); if (G.chron.length > 120) G.chron.length = 120; if (hero) { G.heroes = G.heroes || []; G.heroes.unshift({ n: hero, c: G.cycle, d: t }); if (G.heroes.length > 30) G.heroes.length = 30; } }
  S.chron = chron;
  function mixSeed(a, b) { var h = (a ^ Math.imul(b + 0x9E3779B1, 0x85EBCA6B)) | 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) | 0; }
  S.mood = function (G) { return G.shield >= 100 ? 'sealed' : (G.trust < 32 || G.shield >= 50) ? 'angry' : (G.trust < 52 || G.shield >= 25) ? 'wary' : 'happy'; };
  S.price = function (G, bp) {
    if (bp.trojan && bp.revealed) return 0;
    var c = bp.cat, v = D.TIER_VALUE[bp.tier] * (G.market[c] || 1) * Math.max(G.patents && G.patents[c] ? 0.8 : 0.4, 1 - (G.patents && G.patents[c] ? 0.05 : 0.12) * (G.sat[c] || 0)) * (1 + 0.05 * (G.perks.chem || 0)) * (1 + 0.08 * (G.rep || 0)) * (S.tech(G, 'chem3') ? 1.05 : 1);
    if (G.flags.contract && G.flags.contract.cat === c) v *= 2;
    if (G.patents && G.patents[c]) v *= 1.15;
    if (G.kind !== 'tank' && G.watch) v *= Out.fresh(G, bp) * Out.seasonMul(G, c);
    return Math.round(v);
  };
  S.shieldRate = function (G) {
    var d = D.DIFF[G.diff] || D.DIFF.standard, m = mods(G);
    var r = G.know * 0.3 - (G.trust - 45) * (G.trust < 45 ? 0.2 : 0.12) + (G.lin ? Lin.shieldAdd(G) : 0);
    return r > 0 ? r * d.shield * (m.shield || 1) * (S.has(G, 'glass') ? 0.8 : 1) * (S.tech(G, 'con3') ? 0.9 : 1) : Math.max(-3, r);
  };

  function log(G, text, kind) { G.log.unshift({ c: G.cycle, t: text, k: kind || '' }); if (G.log.length > 80) G.log.length = 80; }
  S.log = log;
  function speakerName(G) { return U.pick(G, D.SYL) + U.pick(G, D.SYL).toLowerCase() + (R(G) < 0.5 ? '' : U.pick(G, D.SYL).toLowerCase()); }
  function drawHand(G) {
    var n = S.handSize(G);
    G.hand = G.hand.filter(function (k) { return S.owns(G, k); });
    while (G.hand.length < n) { var pool = D.OPT_KEYS.filter(function (k) { return G.hand.indexOf(k) < 0 && S.owns(G, k); }); if (!pool.length) break; G.hand.push(U.pick(G, pool)); }
    if (G.hand.length > n) G.hand.length = n;
    var en = mods(G).ensure; if (en && S.owns(G, en) && G.hand.indexOf(en) < 0) { if (G.hand.length >= n) G.hand[G.hand.length - 1] = en; else G.hand.push(en); }
  }
  function say(G) {
    var m = S.mood(G), arr = D.SAY[m]; G.said = U.pick(G, arr).replace('{g}', G.cycle); G.saidMood = m;
  }

  /* ---------- new game ---------- */
  S.newGame = function (mode, diff, habId, seed) {
    var h = habId ? D.HABITATS.filter(function (x) { return x.id === habId; })[0] : null, m = (h && h.mods) || {};
    var d = D.DIFF[diff] || D.DIFF.standard;
    var G = {
      v: 1, mode: mode, hab: habId || null, diff: diff || 'standard', seed: seed != null ? (seed | 0) : U.newSeed(), cycle: 1, warnStreak: 0, upg: {}, chron: [], heroes: [], parleyAt: -99, extraCycles: 0, upkeepMod: 1,
      cash: m.cash != null ? m.cash : d.cash, earned: 0, lost: 0, born: 0,
      pop: [8, 9, 5, 6, 7, 5], know: m.know || 0, trust: 62, shield: 0, lies: 0, overdue: 0,
      prep: D.DISTRICTS.map(function () { var o = {}; D.CRISIS_KEYS.forEach(function (k) { o[k] = 0; }); return o; }),
      queue: [], hand: [], tray: [], perks: {}, equip: {}, tech: {}, notes: 0, used: {}, cult: 0, debt: d.debt || 0, patents: {}, rep: 0, terrace: [0, 0, 0, 0, 0, 0], hoard: 0, market: {}, marketNext: {}, sat: {}, boom: {},
      flags: {}, event: null, log: [], speaker: '', said: '', saidMood: 'happy', nid: 1, scheduledThisCycle: false, suppliedThisCycle: false,
      stats: { soldCat: {}, maxTier: 0, returned: 0, keptCats: {}, missedBill: false, maxShield: 0, caughtLying: false, soldMaster: false, inventions: 0, crises: 0, warned: 0, silent: 0, lies: 0 },
      over: null, tut: 0, last: null, at: Date.now()
    };
    D.CAT_KEYS.forEach(function (c) { G.market[c] = 0.85 + R(G) * 0.3; G.marketNext[c] = 0.85 + R(G) * 0.3; G.sat[c] = 0; });
    D.CRISIS_KEYS.forEach(function (k) { if (D.EQUIP[k].start || (m.ensure === k) || (m.cheap === k)) G.equip[k] = { lv: 1, broken: false }; });
    if (habId === 'h3') G.tech.bio1 = true;
    if (habId === 'h4a') G.debt += 300;
    Lin.init(G); G.seed0 = G.seed; G.speaker = speakerName(G); drawHand(G); say(G);
    chron(G, 'Generation 1 woke in the tank. They chose ' + G.speaker + ' to speak for them.');
    /* the first strain has already made something: a starter blueprint (also teaches selling) */
    var first = makeBp(G, U.pick(G, D.CAT_KEYS), 1, 'planned'); G.tray.push(first);
    Out.init(G);
    log(G, (h ? 'Habitat “' + h.name + '”. ' : 'The Open Tank. ') + 'Generation 1 of the Neoterics wakes up. Their Speaker is ' + G.speaker + '.', 'info');
    return G;
  };

  /* ---------- player actions ---------- */
  S.canSchedule = function (G, type, sev) {
    if (G.over) return 'The game is over.';
    if (G.scheduledThisCycle) return 'You can plan one crisis per cycle. End the cycle first.';
    if (G.queue.filter(function (q) { return !q.natural; }).length >= S.maxQueue(G)) return 'Your rigs are full (' + S.maxQueue(G) + ' crises queued). Wait for one to hit.';
    if (type && !S.owns(G, type)) return 'You do not own the ' + D.EQUIP[type].name + '.';
    if (type && G.sealedEq && G.sealedEq[type] > G.cycle) return 'The ' + D.EQUIP[type].name + ' is sealed by an agency until generation ' + G.sealedEq[type] + '.';
    if (type && G.equip[type].broken) return 'The ' + D.EQUIP[type].name + ' is broken. Repair it in the Lab.';
    if (type && S.careWhy(G, type)) return S.careWhy(G, type);
    if (type && (sev || 0) > S.maxSev(G, type)) return 'Upgrade the ' + D.EQUIP[type].name + ' to run ' + D.SEV[sev].name + ' crises.';
    if (type && G.cash < S.crisisCost(G, type, sev || 0)) return 'Not enough cash for the operating fee.';
    return '';
  };
  /* plan = {type, dist, sev (0-2), eta (1-3), warn:'honest'|'silent'|'lie', toldType, toldDist} */
  S.schedule = function (G, p) {
    var why = S.canSchedule(G, p.type, p.sev); if (why) return { ok: false, why: why };
    var opt = p.type, O = D.OPTS[opt] || D.OPTS.flood; p = JSON.parse(JSON.stringify(p)); p.opt = opt; p.type = O.fam;
    if (p.toldType && D.OPTS[p.toldType]) { p.toldOpt = p.toldType; p.toldType = D.OPTS[p.toldType].fam; }
    var cost = S.crisisCost(G, opt, p.sev);
    G.cash -= cost; G.scheduledThisCycle = true;
    if (O.fam === 'germ') { G.lastGerm = G.cycle; Out.onSchedule(G, { type: 'germ' }); }
    Lin.act(G, (p.warn === 'honest' ? 'Warned of ' : p.warn === 'silent' ? 'Secretly set ' : 'Lied, then set ') + 'a ' + D.SEV[p.sev].name.toLowerCase() + ' ' + O.name.toLowerCase() + (p.type === 'germ' ? ' (' + D.SICK[p.sick && D.SICK[p.sick] ? p.sick : 'flu'].name + ')' : '') + ' for ' + D.DISTRICTS[p.dist].name);
    var wd = S.wording(G, { type: opt, sev: p.sev, warn: p.warn, dist: p.dist, words: p.words, msg: p.msg });
    var q = { wordMul: wd.mul, words: p.words || null, careful: !!(wd.toneFit && wd.precise && (wd.weight || 1) >= 1), slip: false, id: G.nid++, type: p.type, opt: opt, dist: p.dist, sev: p.sev, eta: p.eta, warn: p.warn, cost: cost, plan: 0, prepCycles: 0, toldPlan: 0 };
    if (p.type === 'germ') { var sk = p.sick && S.sickOK(G, p.sick) ? p.sick : 'flu'; q.sick = sk; }
    if (p.warn === 'lie') { q.toldType = p.toldType; q.toldOpt = p.toldOpt || p.toldType; q.toldDist = p.toldDist; if (q.toldType === q.type && q.toldDist === q.dist) q.warn = 'honest'; }
    if (p.sev === 2 && S.eqLv(G, opt) >= 4) q.precise = true;
    var deadly = (p.type === 'germ' && (p.sick === 'plague' || p.sick === 'spotted')) || (p.sev === 2 && O.loss >= 1.3);
    if (q.warn === 'honest' && deadly && U.rng(G) < 0.4) q.panic = true;
    /* the lie-caught roll is fixed now and saved with the crisis: reloading cannot change it */
    if (q.warn === 'lie') { var hs = mixSeed((G.seed0 || 1) ^ 0x51ED, G.cycle * 977 + q.id); q.caughtRoll = ((hs >>> 0) % 100000) / 100000; }
    G.queue.push(q);
    var eq = G.equip[opt]; eq.wear = (eq.wear || 0) + 1; if (O.fam === 'germ' && eq.fill != null) eq.fill = Math.max(0, eq.fill - 1);
    if (U.rng(G) < (0.04 + 0.03 * Math.max(0, eq.wear - 2)) * (S.tech(G, 'con1') ? 0.5 : 1)) { G.equip[opt].broken = true; log(G, 'The ' + D.EQUIP[opt].name + ' rattled and broke after this use. Repair it (' + U.money(S.repairCost(opt, G)) + ') to use it again.', 'bad'); }
    var hi = G.hand.indexOf(opt); if (hi >= 0) G.hand.splice(hi, 1); drawHand(G);
    var C = { name: O.name }, dn = D.DISTRICTS[p.dist].name;
    G.stats[q.warn === 'honest' ? 'warned' : q.warn === 'silent' ? 'silent' : 'lies']++;
    G.warnStreak = q.warn === 'honest' ? (G.warnStreak || 0) + 1 : 0; G.stats.sevSum = (G.stats.sevSum || 0) + p.sev;
    if (p.msg && p.msg.trim() && q.warn !== 'silent') { Tape.push(G, 'maker', p.msg.slice(0, 90), { lie: q.warn === 'lie' }); if (wd.note) log(G, '📠 ' + wd.note, 'info'); }
    else if (q.warn === 'honest') Tape.push(G, 'maker', D.SEV[p.sev].name + ' ' + C.name + ' coming to ' + dn + ' in ' + p.eta);
    else if (q.warn === 'lie') Tape.push(G, 'maker', D.SEV[p.sev].name + ' ' + (D.OPTS[q.toldOpt] || D.CRISES[q.toldType]).name + ' coming to ' + D.DISTRICTS[q.toldDist].name + ' in ' + p.eta, { lie: true });
    if (q.warn === 'honest') log(G, 'You warned them: a ' + D.SEV[p.sev].name + ' ' + C.name + ' will hit ' + dn + ' in ' + p.eta + ' cycle' + (p.eta > 1 ? 's' : '') + '. (Cost ' + U.money(cost) + ')', 'warn');
    else if (q.warn === 'silent') log(G, 'You set a secret ' + D.SEV[p.sev].name + ' ' + C.name + ' for ' + dn + ' in ' + p.eta + '. They know nothing. (Cost ' + U.money(cost) + ')', 'silent');
    else log(G, 'You told them a ' + (D.OPTS[q.toldOpt] || D.CRISES[q.toldType]).name + ' is coming to ' + D.DISTRICTS[q.toldDist].name + '. The truth: a ' + C.name + ' for ' + dn + ' in ' + p.eta + '. (Cost ' + U.money(cost) + ')', 'lie');
    return { ok: true, q: q };
  };
  S.rerollCost = 10;
  S.reroll = function (G) { if (G.cash < S.rerollCost) return false; G.cash -= S.rerollCost; G.hand = []; drawHand(G); return true; };
  S.supplyCost = 40;
  S.supply = function (G, dist) {
    if (G.suppliedThisCycle || G.cash < S.supplyCost) return false;
    G.cash -= S.supplyCost; G.suppliedThisCycle = true; Lin.act(G, 'Dropped supplies into ' + D.DISTRICTS[dist].name); G.trust = U.clamp(G.trust + 4, 0, 100);
    G.pop[dist] = Math.min(S.cap(G), G.pop[dist] + 3); G.born += 3;
    G.queue.forEach(function (q) { var d = q.warn === 'lie' ? q.toldDist : q.dist, h = q.warn === 'lie' ? q.toldType : q.type; if (q.warn !== 'silent' && d === dist) { G.prep[dist][h] = Math.min(1, G.prep[dist][h] + 0.15); q.plan += 0.15; } });
    log(G, 'You dropped supplies into ' + D.DISTRICTS[dist].name + ' (' + U.money(S.supplyCost) + '). Trust +4, 3 new Neoterics.', 'good');
    return true;
  };
  function findBp(G, id) { for (var i = 0; i < G.tray.length; i++) if (G.tray[i].id === id) return i; return -1; }
  S.salesBlocked = function (G) { return G.outFlags && G.outFlags.noSales >= G.cycle ? 'The Bureau has blocked your sales until generation ' + (G.outFlags.noSales + 1) + '.' : ''; };
  S.sell = function (G, id, buyerId) {
    var i = findBp(G, id); if (i < 0) return null; if (S.salesBlocked(G)) return { blocked: S.salesBlocked(G) }; var bp = G.tray[i], v = S.price(G, bp);
    var bl = Out.buyersFor(G, bp), pick = buyerId ? bl.filter(function (x) { return x.b.id === buyerId; })[0] : bl[0], xc = { v: v, note: '' }; if (pick) { v = pick.v; if (!bp.trojan) { xc = Out.applyCross(G, pick.b, bp, v); v = xc.v; } }
    if (bp.trojan) { G.tray.splice(i, 1); log(G, 'You tried to sell ' + bp.name + '. The buyer laughs: it is a fake. The Neoterics fooled you. ₵0.', 'bad'); return { v: 0, trojan: true, bp: bp }; }
    G.tray.splice(i, 1); G.cash += v; G.earned += v; Lin.act(G, 'Sold the ' + bp.name + ' for ' + U.money(v) + (pick ? ' to ' + pick.b.name : '')); G.stats.sold = (G.stats.sold || 0) + 1; G.sat[bp.cat] = (G.sat[bp.cat] || 0) + 1;
    var af = Out.afterSale(G, bp, pick ? pick.b : null, v, 1);
    G.stats.soldCat[bp.cat] = (G.stats.soldCat[bp.cat] || 0) + 1; if (bp.tier >= 4) G.stats.soldMaster = true;
    if (G.flags.contract && G.flags.contract.cat === bp.cat) { log(G, 'Contract filled! Double price paid.', 'good'); G.flags.contract = null; }
    log(G, 'Sold ' + bp.name + ' (Tier ' + bp.tier + ' ' + D.CATS[bp.cat].name + ') to ' + af.buyer.name + ' for ' + U.money(v) + '.', 'cash');
    return { v: v, bp: bp, buyer: af.buyer, crossed: xc.note };
  };
  S.keep = function (G, id) {
    var i = findBp(G, id); if (i < 0) return null; var bp = G.tray[i];
    if ((G.perks[bp.cat] || 0) >= 2) return { full: true };
    G.tray.splice(i, 1); G.perks[bp.cat] = (G.perks[bp.cat] || 0) + 1; Lin.act(G, 'Kept the ' + bp.name); G.stats.kept = (G.stats.kept || 0) + 1; G.stats.keptCats[bp.cat] = true;
    if (bp.trojan) { log(G, 'You installed ' + bp.name + ' in your lab. It does nothing. A fake from the Neoterics.', 'bad'); G.perks[bp.cat]--; return { trojan: true, bp: bp }; }
    if (bp.cat === 'materials') { G.shield = Math.max(0, G.shield - 12); }
    if (bp.cat === 'medicine' && Lin.cure(G)) log(G, 'The ' + bp.name + ' cured the Wasting Sickness. Their work returns to normal.', 'good');
    if (bp.cat === 'mech') drawHand(G);
    log(G, 'You kept ' + bp.name + ' for your lab. ' + D.CATS[bp.cat].name + ' perk level ' + G.perks[bp.cat] + ': ' + D.CATS[bp.cat].perk + '.', 'good');
    return { bp: bp };
  };
  S.giveBack = function (G, id) {
    var i = findBp(G, id); if (i < 0) return null; var bp = G.tray[i]; G.tray.splice(i, 1);
    var tr = 4 + bp.tier * 2, kn = 0.25 + bp.tier * 0.25;
    G.trust = U.clamp(G.trust + tr, 0, 100); G.know += kn; G.stats.returned++;
    Tape.reply(G, 'gift'); Lin.onGive(G, bp); if (bp.cat === 'medicine' && Lin.cure(G)) log(G, 'With the ' + bp.name + ', they cured the Wasting Sickness.', 'good'); Lin.act(G, 'Returned the ' + bp.name);
    log(G, 'You gave ' + bp.name + ' back to the colony. Trust +' + tr + ', Know-how +' + kn.toFixed(2) + '. They grow cleverer.', 'good');
    return { bp: bp, tr: tr, kn: kn };
  };
  function makeBp(G, cat, tier, from) {
    tier = U.clamp(tier, 1, 4);
    var bp = { id: G.nid++, cat: cat, tier: tier, name: D.CATS[cat].items[tier - 1], from: from, gen: G.cycle };
    G.stats.inventions++; if (tier > G.stats.maxTier) G.stats.maxTier = tier;
    return bp;
  }

  /* ---------- events ---------- */
  S.answer = function (G, idx) {
    var ev = G.event; if (!ev) return null; var ch = (ev.choices || [])[idx]; if (!ch) { G.event = null; return null; }
    if (ch.cost && G.cash < ch.cost) return { why: 'Not enough cash.' };
    if (ch.cost) G.cash -= ch.cost;
    var fx = ch.fx, msg = ev.title + ': ' + ch.label + (ch.cost ? ' (' + U.money(ch.cost) + ')' : '') + '.';
    if (Array.isArray(fx)) { var nt = Ev.apply(G, fx, false, ev); if (nt.length) msg += ' ' + nt.join(' '); fx = 'v2'; }
    if (fx === 'bribe') { if (R(G) < 0.75) msg += ' They looked the other way.'; else { G.cash -= 90; msg += ' They reported you: fined ₵90.'; } }
    if (fx === 'contract') G.flags.contract = { cat: ev.cat, left: 4 };
    else if (fx === 'promise_rest') { G.trust = U.clamp(G.trust + 6, 0, 100); G.flags.promiseRest = G.cycle + 1; }
    else if (fx === 'ignore') G.trust = U.clamp(G.trust - 4, 0, 100);
    else if (fx === 'supply') { G.trust = U.clamp(G.trust + 8, 0, 100); G.know += 0.5; var d = Math.floor(R(G) * 6); G.pop[d] = Math.min(S.cap(G), G.pop[d] + 4); G.born += 4; }
    else if (fx === 'hide') { G.trust = U.clamp(G.trust - 6, 0, 100); G.flags.hide = G.cycle; }
    else if (fx === 'crack') { G.queue.push({ id: G.nid++, type: 'flood', dist: 0, sev: 0, eta: 1, warn: 'silent', cost: 0, plan: 0, prepCycles: 0, natural: true }); }
    else if (fx === 'gift') { var bp = makeBp(G, U.pick(G, D.CAT_KEYS), S.baseTier(G), 'gift'); if (G.shield >= 30 && R(G) < 0.6) bp.trojan = true; G.tray.push(bp); msg += ' You got ' + bp.name + '.'; }
    else if (fx === 'giftback') { G.trust = U.clamp(G.trust + 5, 0, 100); G.know += 0.5; }
    else if (fx === 'collector') { G.cash += ev.n; G.trust = U.clamp(G.trust - 8, 0, 100); }
    else if (fx === 'tip_protect') { G.shield = Math.max(0, G.shield - 8); G.flags.tipped = 2; chron(G, 'The Maker protected the loyalist ' + ev.who + '. The radicals went quiet.', ev.who); }
    else if (fx === 'tip_crack') { G.shield = Math.max(0, G.shield - 5); G.trust = U.clamp(G.trust - 6, 0, 100); chron(G, 'After ' + ev.who + '’s warning, the Maker cracked down on the radicals.'); }
    Lin.act(G, msg); log(G, msg, 'event'); G.event = null; return { ok: true, msg: msg };
  };
  function drawEvent(G) {
    if (G.cycle < 3) return null;
    if (G.shield >= 20 && R(G) < S.loyal(G) / 160) {
      var ln = heroName(G, 'keepers');
      return { id: 'tip', kind: 'choice', title: 'A loyalist tip', who: ln, text: 'A loyalist, ' + ln + ', slips a note through the hatch: the radicals (' + S.radical(G) + '% of the colony) are planning to strike at you soon.',
        choices: [{ label: 'Protect the loyalists', cost: 30, fx: 'tip_protect', tip: 'Costs ₵30. Shield −8, and the radicals cannot act for 2 cycles.' }, { label: 'Crack down on the radicals', fx: 'tip_crack', tip: 'Free. Shield −5, but Trust −6.' }, { label: 'Ignore the note', fx: 'none', tip: 'Nothing happens.' }] };
    }
    var chainDue = G.chain && G.chain.at <= G.cycle;
    if (!chainDue && R(G) > 0.38) return null;
    var e2 = null;
    /* agencies that are watching send visitors (some of them undercover) */
    if (!chainDue && G.watch) { var hot = D.AG_KEYS.filter(function (k) { return G.watch[k] >= 25; }); if (hot.length && R(G) < 0.35) { var vis = Ev.MAKER.filter(function (x) { return x.visit && hot.indexOf(x.visit) >= 0 && (!x.minCycle || G.cycle >= x.minCycle) && x.id !== G.lastEvent; }); if (vis.length) e2 = Ev.make(G, vis[Math.floor(R(G) * vis.length)]); } }
    if (!e2) e2 = Ev.draw(G, false); if (!e2) return null; Out.decorate(G, e2);
    if (!chainDue && e2.nosy && S.has(G, 'soundproof') && R(G) < 0.7) return null;
    return e2;
  }
  function applyAutoEvent(G, e) {
    var t = e.title + ': ' + e.text;
    if (e.fx) { var nt = Ev.apply(G, e.fx, false, e); if (nt.length) t += ' ' + nt.join(' '); log(G, t, 'event'); Lin.act(G, e.title); return t; }
    if (e.id === 'boom') { G.boom[e.cat] = 3; G.market[e.cat] = Math.min(2, G.market[e.cat] * 1.5); }
    else if (e.id === 'bust') { if (G.patents && G.patents[e.cat]) t += ' Your patent protects you: no effect.'; else G.market[e.cat] = Math.max(0.45, G.market[e.cat] * 0.6); }
    else if (e.id === 'prophet') { var up = G.trust >= 50; G.trust = U.clamp(G.trust + (up ? 8 : -8), 0, 100); t += up ? ' They preach that you are kind. Trust +8.' : ' They preach that you are cruel. Trust −8.'; }
    else if (e.id === 'mutation') G.flags.mutation = 3;
    else if (e.id === 'surge') G.cash -= e.n;
    else if (e.id === 'festival') { G.pop[Math.floor(R(G) * 6)] += 6; G.born += 6; G.trust = U.clamp(G.trust + 4, 0, 100); }
    else if (e.id === 'schism') { var sw = R(G) < 0.5 ? 10 : -10; G.trust = U.clamp(G.trust + sw, 0, 100); t += ' Trust ' + (sw > 0 ? '+' : '−') + '10.'; }
    else if (e.id === 'heatwave') G.queue.push({ id: G.nid++, type: 'drought', dist: 4, sev: 0, eta: 1, warn: 'honest', cost: 0, plan: 0, prepCycles: 0, natural: true });
    else if (e.id === 'archive') G.know += 1;
    log(G, t, 'event'); return t;
  }

  /* ---------- the cycle ---------- */
  S.endCycle = function (G) {
    if (G.over) return null;
    if (G.event) return { blocked: 'Answer the event first.' };
    G.seed = mixSeed(G.seed0 != null ? G.seed0 : 1, G.cycle); /* each cycle's dice depend only on the game and the cycle, never on rerolls before it */
    if (!G.scheduledThisCycle) { G.warnStreak = 0; G.stats.quiet = (G.stats.quiet || 0) + 1; }
    var rep = { cycle: G.cycle, prep: [], impacts: [], defy: null, grown: 0, bills: 0, newBp: [], shieldFrom: G.shield, trustFrom: G.trust, knowFrom: G.know, cashFrom: G.cash, popFrom: S.totalPop(G), auto: null, events: [] };
    var eff = S.belief(G), pop = S.totalPop(G), wf = U.clamp(pop / 50, 0.3, 1) * Lin.workMul(G), m = mods(G);
    var hidden = G.flags.hide === G.cycle;
    rep.popBefore = G.pop.slice(); rep.queueBefore = JSON.parse(JSON.stringify(G.queue));

    /* 1. THEIR MOVE: prepare for what they were told (or what they spied) */
    G.queue.forEach(function (q) {
      var tgt = null, e = eff;
      if (q.warn === 'honest') tgt = { d: q.dist, h: q.type };
      else if (q.warn === 'lie') tgt = { d: q.toldDist, h: q.toldType };
      else if (G.flags.spy > 0) { tgt = { d: q.dist, h: q.type }; e = eff * 0.4; }
      else if (G.know >= 6) { tgt = { d: q.dist, h: q.type }; e = eff * 0.2; }
      if (!tgt || hidden) return;
      var p = G.prep[tgt.d][tgt.h], gain = 0.3 * e * wf * (1 - p * 0.7) * Lin.prepMul(G, tgt.d, tgt.h) * (q.wordMul || 1);
      G.prep[tgt.d][tgt.h] = Math.min(1, p + gain);
      if (q.warn === 'lie') q.toldPlan += gain * 1.4; else q.plan += gain * 1.4;
      q.prepCycles++; G.know += 0.08 * e;
      rep.prep.push({ d: tgt.d, h: tgt.h, gain: gain, spied: q.warn === 'silent', id: q.id });
    });
    rep.prepSnap = JSON.parse(JSON.stringify(G.prep));
    /* panic: a truthful warning of something deadly can set them off */
    G.queue.forEach(function (q) { if (!q.panic || q.panicked) return; q.panicked = true; var d = q.dist; if (R(G) < 0.5) { var mv = Math.floor(G.pop[d] * 0.4), to = D.NEAR[d][0]; G.pop[d] -= mv; G.pop[to] = Math.min(S.capD(G, to), G.pop[to] + mv); rep.panic = 'Panic! Told of a deadly ' + S.qName(q).toLowerCase() + ', ' + mv + ' fled ' + D.DISTRICTS[d].name + '.'; if (R(G) < 0.3) Lin.init(G).legends.push({ kind: 'abandoned', d: d, c: G.cycle, name: 'The Flight from ' + D.DISTRICTS[d].name }); } else { G.cult = Math.min(30, (G.cult || 0) + 8); var lost = Math.min(G.pop[d], 2); G.pop[d] -= lost; G.lost += lost; rep.panic = 'Riots! The warning of a deadly ' + S.qName(q).toLowerCase() + ' set ' + D.DISTRICTS[d].name + ' rioting: radicals grow.'; } log(G, rep.panic, 'bad'); chron(G, rep.panic); });
    /* shield work */
    var distract = Math.max(0.6, 1 - 0.2 * rep.prep.filter(function (x) { return !x.spied; }).length); rep.distract = distract;
    var sr = S.shieldRate(G) * (G.final ? 1.6 : 1); if (sr > 0) sr *= distract; G.shield = U.clamp(G.shield + sr, 0, 100);
    /* old defenses slowly wear down */
    G.prep.forEach(function (o) { for (var k in o) o[k] = Math.max(0, o[k] - 0.04); });

    /* 2. CRISES COUNT DOWN AND STRIKE */
    var hitDist = {};
    G.queue.forEach(function (q) { q.eta--; });
    var striking = G.queue.filter(function (q) { return q.eta <= 0; });
    G.queue = G.queue.filter(function (q) { return q.eta > 0; });
    if (G.flags.promiseRest === G.cycle && striking.some(function (q) { return !q.natural; })) { G.trust = U.clamp(G.trust - 15, 0, 100); log(G, 'You broke your promise of a quiet cycle. Trust −15.', 'bad'); rep.brokePromise = true; }
    striking.forEach(function (q) {
      var O = D.OPTS[q.opt] || D.OPTS[q.type] || { loss: 1, prepW: 1, spread: 0, know: 1, teach: D.CRISES[q.type].cat, name: D.CRISES[q.type].name };
      var C = { name: O.name, prep: D.CRISES[q.type].prep, cat: O.teach }, s = q.sev + 1, imp = { opt: q.opt, id: q.id, type: q.type, d: q.dist, sev: q.sev, warn: q.warn, dead: 0, spill: [], bps: [], caught: null, natural: !!q.natural, told: q.warn === 'lie' ? { type: q.toldType, d: q.toldDist } : null };
      var p = G.prep[q.dist][q.type];
      var lossMult = (q.intensity != null ? 0.45 + 0.55 * q.intensity : 1) /* how hard you worked the machine: partway is mercy */ * (G.final ? 1.25 : 1) * (1 - 0.12 * (G.perks.medicine || 0)) * (G.flags.mutation > 0 ? 0.75 : 1) * Lin.lossMul(G), dPop0 = G.pop[q.dist];
      var hits = [{ d: q.dist, f: 1 }], SK = q.type === 'germ' ? D.SICK[q.sick || 'flu'] : null;
      if (SK) { imp.sick = q.sick || 'flu'; D.NEAR[q.dist].slice(0, SK.roads).forEach(function (n) { var pn = G.prep[n].germ; if (R(G) < SK.spread * (1 - 0.8 * pn) * Lin.sickMul(G, imp.sick) * (s === 3 ? 1.3 : 1)) { hits.push({ d: n, f: 0.6 }); imp.spill.push(n); } }); }
      else { if (s === 3 && !q.precise) D.NEAR[q.dist].slice(0, 2).forEach(function (n) { hits.push({ d: n, f: 0.4 }); imp.spill.push(n); });
        if (O.spread) D.NEAR[q.dist].forEach(function (n) { if (imp.spill.indexOf(n) < 0 && R(G) < O.spread / 2) { hits.push({ d: n, f: 0.5 }); imp.spill.push(n); } }); }
      var popBefore = S.totalPop(G);
      hits.forEach(function (hh) {
        var pp = G.prep[hh.d][q.type] * O.prepW, rate = 0.17 * s * hh.f * (1 - 0.8 * pp) * lossMult * O.loss * (S.tech(G, 'cli3') && (q.type === 'freeze' || q.type === 'drought') ? 1.1 : 1);
        if (SK) { if (SK.crops) pp = Math.max(pp, G.prep[hh.d].blight * 0.7); if (SK.water) pp = Math.max(pp, G.prep[hh.d].drought * 0.7); if (SK.fog) pp = Math.max(pp, G.prep[hh.d].fog * 0.7); rate = SK.lethal * [1, 1.6, 2.4][s - 1] * hh.f * (1 - 0.8 * pp) * lossMult * Lin.sickMul(G, imp.sick) * (q.prepCycles >= SK.incub ? 0.8 : 1); if (imp.sick === 'plague' && pp < 0.2 && s === 3) rate = Math.min(0.85, rate * 1.6); rate = Math.min(0.85, rate * (SK.water && (hh.d === 0 || hh.d === 3) ? 1.3 : 1)); }
        var dead = Math.round(G.pop[hh.d] * rate);
        G.pop[hh.d] -= dead; imp.dead += dead; hitDist[hh.d] = true;
        G.prep[hh.d][q.type] = Math.max(0, pp - 0.08 * s * hh.f);
        /* survivors flee a battered district */
        if (hh.f === 1 && G.pop[hh.d] > 2 && pp < 0.4) { var mv = Math.floor(G.pop[hh.d] * 0.2), to = U.pick(G, D.NEAR[hh.d]); G.pop[hh.d] -= mv; G.pop[to] = Math.min(S.cap(G), G.pop[to] + mv); imp.fled = { n: mv, to: to }; }
      });
      G.lost += imp.dead; G.scars = (G.scars || []).concat([{ d: q.dist, t: q.type, c: G.cycle }]).slice(-14); if (SK) { G.sickRecent = G.sickRecent || {}; G.sickRecent[q.dist] = G.cycle; imp.spill.forEach(function (n) { G.sickRecent[n] = G.cycle; }); }
      var deadFrac = popBefore ? imp.dead / popBefore : 0, alive = S.totalPop(G) > 0, base = S.baseTier(G);
      /* inventions */
      if (alive) {
        if (q.warn === 'honest') {
          var inten = q.intensity != null ? q.intensity : 1, ok = (q.plan >= 0.5 && !q.natural && (inten >= 0.85 || R(G) < inten)) || R(G) < inten *  (q.plan >= 0.5 ? 1 : 0.5) * [0.55, 1, 1][q.sev] * Lin.inventMul(G);
          if (ok && !(q.natural && R(G) < 0.5)) { var bp = makeBp(G, C.cat, base + ((q.prepCycles >= 3 && s >= 3) || (q.prepCycles >= 3 && s === 2 && R(G) < 0.35) ? 1 : 0), 'planned'); /* a well-prepared Harsh crisis can teach a tier more */ imp.bps.push(bp); }
          weighWords(G, q.words, 0.04); var tg = (q.natural ? 1 : 4.5) * Lin.trustGainMul(G); G.trust = U.clamp(G.trust + tg - deadFrac * 20, 0, 100);
        } else {
          var ch = (0.36 + 0.2 * s - 0.35 * p) * (q.intensity != null ? 0.5 + 0.5 * q.intensity : 1);
          if (R(G) < Math.max(0.05, ch * Lin.inventMul(G))) { var leap = R(G) < (s === 3 ? 0.25 : 0.12); var bp2 = makeBp(G, C.cat, base + (s === 3 ? 1 : 0) + (leap ? 1 : 0), 'desperate'); bp2.leap = leap; imp.bps.push(bp2); }
          if (!q.natural && q.warn !== 'lie') { G.trust = U.clamp(G.trust - (3 + deadFrac * 45), 0, 100); var setback = Math.min(G.know, 0.15 * s); G.know -= setback; imp.setback = setback; }
          else if (!q.natural) G.trust = U.clamp(G.trust - deadFrac * 30, 0, 100); /* a lie: they were busy preparing, so no surprise setback */
          /* silence as a strategy: a people that survives a surprise learns fast, and sometimes breaks through */
          if (q.warn === 'silent' && !q.natural && deadFrac < 0.12) { var burst = 0.06 + 0.04 * s; G.know += burst; imp.burst = burst; if (R(G) < 0.08 + 0.04 * s) { var bt = makeBp(G, C.cat, Math.min(3, base + 1), 'breakthrough'); bt.leap = true; imp.bps.push(bt); imp.breakthrough = true; } }
          if (q.warn === 'lie') {
            var CT = D.OPTS[q.toldOpt] ? { name: D.OPTS[q.toldOpt].name, cat: D.OPTS[q.toldOpt].teach } : D.CRISES[q.toldType];
            if (q.toldPlan >= 0.5 || R(G) < 0.75) imp.bps.push(makeBp(G, CT.cat, base, 'planned')); /* lying steers what they invent */
            var disc = U.clamp(S.caughtChance(G) - (q.careful ? 0.08 : 0) - 0.04 * ((S.tech(G, 'soc1') ? 1 : 0) + (S.tech(G, 'soc2') ? 1 : 0) + (S.tech(G, 'soc3') ? 1 : 0)), 0.05, 0.95);
            if ((q.caughtRoll != null ? q.caughtRoll : R(G)) < disc) { imp.caught = true; weighWords(G, q.words, -0.25); var unm = heroName(G, 'keepers'); chron(G, unm + ' saw through the Maker’s lie about a ' + CT.name.toLowerCase() + '.', unm); G.trust = U.clamp(G.trust - 16, 0, 100); G.shield = U.clamp(G.shield + 8, 0, 100); G.lies++; G.stats.caughtLying = true; log(G, 'They worked it out: your warning was a lie. Trust −16, Shield +8. They will believe you less from now on.', 'bad'); }
            else { imp.caught = false; G.trust = U.clamp(G.trust - 1, 0, 100); }
            var obey = [], defy = []; D.DISTRICTS.forEach(function (dd, i) { if (G.prep[i][q.toldType] >= 0.2) obey.push(dd.name); }); var radD = S.radical(G) >= 25 ? D.DISTRICTS.filter(function (dd, i) { return G.prep[i][q.toldType] < 0.05 && G.pop[i] > 3; }).map(function (dd) { return dd.name; }) : [];
            imp.loyalty = { obey: obey, defy: radD.slice(0, 2) }; G.notes = (G.notes || 0) + 1;
          }
        }
        G.know += 0.12 * s * O.know * (S.tech(G, 'cli3') && (q.type === 'freeze' || q.type === 'drought') ? 1.2 : 1) * (SK && S.tech(G, 'bio3') ? 1.25 : 1);
        if (SK && SK.dulls) G.know = Math.max(0, G.know - 0.3 * s);
        /* heavy losses cost them their experts */
        if (deadFrac > 0.03) { var kl = Math.min(G.know, deadFrac * 5); G.know -= kl; imp.knowLost = kl; }
      }
      if (SK && imp.sick === 'plague') G.stats.plagues = (G.stats.plagues || 0) + 1;
      if (SK) { G.stats.sickDead = (G.stats.sickDead || 0) + imp.dead; G.stats.outbreaks = (G.stats.outbreaks || 0) + 1; if (!q.natural) G.stats.germUses = (G.stats.germUses || 0) + 1; G.know += 0.1 * s; var mn = Lin.onSick(G, { sick: imp.sick, s: s, dead: imp.dead, d: q.dist, warn: q.warn, natural: !!q.natural }); if (mn) { imp.legend = mn; chron(G, 'A great sickness: the ' + D.SICK[imp.sick].name + ' took ' + imp.dead + '. They call it ' + mn + '.'); } }
      var lg = Lin.onImpact(G, { warn: q.warn, type: q.type, told: q.toldType, d: q.dist, dead: imp.dead, popBefore: popBefore, pop: dPop0, prep: p, caught: imp.caught, natural: !!q.natural, districtFrac: dPop0 ? (dPop0 - G.pop[q.dist]) / dPop0 : 0 });
      if (lg) { imp.legend = lg.legend; chron(G, 'A legend is born: ' + lg.legend + '.'); log(G, 'A legend is born among them: “' + lg.legend + '”. Their children will remember it.', 'event'); }
      if (alive && q.warn === 'honest' && p > 0.5 && !q.natural) { var hn = heroName(G); chron(G, hn + ' led the ' + C.prep.toLowerCase() + ' crews in ' + D.DISTRICTS[q.dist].name + '. The ' + C.name.toLowerCase() + ' broke on them.', hn); }
      else if (imp.dead >= 6) chron(G, 'The ' + D.SEV[q.sev].name.toLowerCase() + ' ' + C.name.toLowerCase() + ' of generation ' + G.cycle + ' took ' + imp.dead + ' of them in ' + D.DISTRICTS[q.dist].name + '. They remember it.');
      imp.bps.forEach(function (b) { if (b.tier >= 2 || b.leap) { var inv = heroName(G, 'inventors'); b.by = inv; if (b.tier >= 4) Lin.onTier4(G, b); chron(G, inv + ' devised the ' + b.name + (b.leap ? ', a leap no one expected' : '') + '.', inv); } });
      if (S.has(G, 'hatch') && imp.bps.length && R(G) < 0.25) { var b0 = imp.bps[0]; if (b0.tier > 1) imp.bps.push(makeBp(G, b0.cat, b0.tier - 1, 'planned')); }
      /* special effects of some crisis options */
      if (O.fx === 'crops' || (SK && imp.sick === 'sweats')) G.flags.crops = G.cycle;
      if (O.fx === 'sickchance' && R(G) < 0.3) G.queue.push({ id: G.nid++, type: 'germ', sick: 'fever', dist: q.dist, sev: 0, eta: 1, warn: 'silent', cost: 0, plan: 0, prepCycles: 0, natural: true });
      if (O.fx === 'unrest') G.trust = U.clamp(G.trust - 3, 0, 100);
      if (O.fx === 'prophet') { Lin.init(G).faith = Math.max(0, Lin.init(G).faith - 0.08); G.trust = U.clamp(G.trust - 2, 0, 100); }
      if (O.fx === 'cult') G.cult = Math.min(30, (G.cult || 0) + 8);
      if (O.fx === 'riot') G.shield = Math.max(0, G.shield - 6);
      if (O.after) Ev.apply(G, O.after, false);
      if (O.fx === 'crowd') { G.trust = U.clamp(G.trust - 4, 0, 100); G.pop[q.dist] = Math.max(0, G.pop[q.dist] - 2); }
      /* lab notes: the Maker learns from watching */
      if (!q.natural) { G.notes = (G.notes || 0) + 1 + (G.used[q.opt] ? 0 : 1); G.used[q.opt] = (G.used[q.opt] || 0) + 1; }
      G.stats.crises++;
      var txt = (q.natural ? 'Nature: ' : '') + D.SEV[q.sev].name + ' ' + C.name + (SK ? ' (' + D.SICK[imp.sick].name + ')' : '') + ' hit ' + D.DISTRICTS[q.dist].name + (imp.spill.length ? ' and spilled into ' + imp.spill.map(function (n) { return D.DISTRICTS[n].name; }).join(' and ') : '') + '. ' + (imp.dead ? imp.dead + ' Neoterics lost.' : 'No one was lost.') + (p > 0.5 ? ' Their ' + C.prep.toLowerCase() + ' held.' : '');
      log(G, txt, imp.dead > 4 ? 'bad' : 'info');
      if (q.type === 'flood' || q.opt === 'spill' || q.opt === 'chemspill') G.lastWet = G.cycle;
      Out.onImpact(G, imp);
      rep.impacts.push(imp);
    });

    /* the colony answers on the tape */
    rep.tape = []; var rp = function (k, a) { var e = Tape.reply(G, k, a); if (e) rep.tape.push(e); };
    var caughtNow = rep.impacts.some(function (im) { return im.caught; });
    if (caughtNow) rp('caught');
    else if (rep.impacts.length) { var im0 = rep.impacts.filter(function (x) { return !x.natural; })[0] || rep.impacts[0]; if (G.prep[im0.d][im0.type] > 0.3 && im0.dead <= 3) rp('held', { h: im0.type, d: im0.d }); else if (im0.dead > 0) rp('hurt', { n: im0.dead, d: im0.d }); }
    else if (rep.prep.length) { var pp = rep.prep.filter(function (x) { return !x.spied; })[0]; if (pp) rp('prep', { h: pp.h, d: pp.d }); }
    else if (!G.scheduledThisCycle) rp('quiet');
    /* 3. DEFIANCE: the Neoterics act against you */
    if (G.flags.spy > 0) G.flags.spy--;
    if (G.flags.tipped > 0) { G.flags.tipped--; }
    else if (G.shield >= 25 && R(G) < (0.12 + G.shield / 250 + S.radical(G) / 400) * (S.tech(G, 'sur2') ? 0.7 : 1)) {
      var acts = ['sabotage', 'strike', 'spy']; if (D.OPT_KEYS.some(function (k) { return S.owns(G, k) && !G.equip[k].broken; })) { acts.push('break'); if (G.know >= 9) acts.push('break'); }
      if (S.tech(G, 'con2') && R(G) < 0.5) acts = acts.filter(function (a) { return a !== 'break' && a !== 'sabotage'; }); if (!acts.length) acts = ['spy'];
      if (G.queue.some(function (q) { return !q.natural; })) acts.push('disarm');
      if (G.tray.length) acts.push('trojan');
      var a = U.pick(G, acts), DA = D.DEFY.filter(function (x) { return x.id === a; })[0], dt = DA.text;
      if (a === 'sabotage') { var n = Math.round((15 + G.shield / 2) * (G.perks.materials ? 0.6 : 1)); G.cash -= n; dt = dt.replace('{n}', n); }
      else if (a === 'disarm') { var qs = G.queue.filter(function (q) { return !q.natural; }), qq = U.pick(G, qs); G.queue = G.queue.filter(function (q) { return q !== qq; }); dt = dt.replace('{crisis}', D.CRISES[qq.type].name); rep.disarmed = qq.id; }
      else if (a === 'strike') { G.flags.strike = true; }
      else if (a === 'trojan') { var tb = U.pick(G, G.tray); tb.trojan = true; }
      else if (a === 'spy') { G.flags.spy = 4; }
      else if (a === 'break') { var ok2 = D.OPT_KEYS.filter(function (k) { return S.owns(G, k) && !G.equip[k].broken; }), bk = U.pick(G, ok2); G.equip[bk].broken = true; dt = dt.replace('{eq}', D.EQUIP[bk].name); }
      rep.defy = { id: a, title: DA.title, text: dt }; G.stats.defies = (G.stats.defies || 0) + 1;
      log(G, 'They turned on you. ' + DA.title + ': ' + dt, 'bad');
      var rl = heroName(G, 'rebels'); chron(G, 'The radical ' + rl + ' led a ' + DA.title.toLowerCase() + ' against the Maker.', rl);
    }
    /* blueprints come out of the hatch (unless on strike) */
    rep.impacts.forEach(function (imp) { imp.bps.forEach(function (bp) { rep.newBp.push(bp); }); });
    if (G.flags.strike && rep.newBp.length) { log(G, 'Strike: ' + rep.newBp.length + ' blueprint(s) stayed inside the tank.', 'bad'); rep.withheld = rep.newBp.length; rep.newBp = []; }
    G.flags.strike = false;
    rep.newBp.forEach(function (bp) { G.tray.push(bp); log(G, 'Blueprint: ' + bp.name + ' (Tier ' + bp.tier + ' ' + D.CATS[bp.cat].name + (bp.leap ? ', a LEAP' : '') + ').', 'invent'); });

    /* 4. GROWTH (not in districts just hit; none if the tank was hidden) */
    var gm = (m.growth || 1) * (1 + 0.15 * (G.perks.thermal || 0)) * (G.flags.crops === G.cycle ? 0.5 : 1) * Lin.workMul(G), cap = S.cap(G);
    G.cult = Math.max(0, (G.cult || 0) - 1);
    if (!hidden && S.totalPop(G) > 0) {
      for (var d = 0; d < 6; d++) {
        if (hitDist[d]) continue;
        var add = Math.floor(G.pop[d] * 0.13 * gm + (R(G) < 0.5 ? 1 : 0));
        if (G.pop[d] === 0 && R(G) < 0.3) add = 1;
        add = Math.max(0, Math.min(add, S.capD(G, d) - G.pop[d])); G.pop[d] += add; rep.grown += add;
      }
      G.born += rep.grown;
    }
    if (S.totalPop(G) > 80) G.know += 0.05;
    /* each new generation must be won over again: trust drifts back toward 50; crowding breeds resentment */
    G.trust = G.trust + (50 - G.trust) * 0.12;
    rep.crowded = S.totalPop(G) >= S.cap(G) * 6 * 0.85;
    if (rep.crowded) { G.trust = Math.max(0, G.trust - 3); log(G, 'The tank is crowded. Cramped Neoterics grumble: Trust −3.', 'bad'); }

    /* 5. MARKET */
    var prevMk = JSON.parse(JSON.stringify(G.market));
    D.CAT_KEYS.forEach(function (c) {
      if (G.boom[c] > 0) { G.boom[c]--; } else { G.market[c] = G.marketNext[c]; }
      var nx = G.marketNext[c] + (R(G) - 0.5) * 0.28 + (1 - G.marketNext[c]) * 0.2; G.marketNext[c] = U.clamp(nx, 0.55, 1.6);
      G.sat[c] = Math.max(0, (G.sat[c] || 0) - 0.34);
    });
    Out.market(G, prevMk);
    if (G.flags.contract) { G.flags.contract.left--; if (G.flags.contract.left <= 0) { log(G, 'The buyer’s contract expired.', 'info'); G.flags.contract = null; } }
    if (G.flags.mutation > 0) G.flags.mutation--;

    /* 6. BILLS */
    var up = S.upkeep(G); G.cash -= up; rep.bills = up;
    log(G, 'Lab upkeep paid: ' + U.money(up) + '.', 'bill');
    if (G.cash < 0) { G.overdue++; G.stats.missedBill = true; log(G, 'You are overdrawn (' + U.money(G.cash) + '). Get back above ₵0 by the end of next cycle or the lab is repossessed.', 'bad'); }
    else G.overdue = 0;

    /* 7. NEXT GENERATION */
    G.stats.maxShield = Math.max(G.stats.maxShield, G.shield);
    G.cycle++; G.scheduledThisCycle = false; G.suppliedThisCycle = false;
    if (G.cycle % 6 === 0) { Lin.stone(G, 'Speaker ' + G.speaker, 'spoke for six generations');
      var old = G.speaker; G.speaker = speakerName(G); log(G, old + ' has passed on. The new Speaker is ' + G.speaker + '.', 'info'); chron(G, old + ' passed on after six generations. ' + G.speaker + ' now speaks for the colony.'); }
    var hb = hab(G);
    if (hb && !G.twistDone && G.cycle === Math.ceil(hb.cycles / 2) + 1 && D.TWISTS[hb.id]) { G.twistDone = true; rep.twist = applyTwist(G, hb); }
    drawHand(G);
    if (m.nightly && G.cycle % 3 === 0) { var nd = Math.floor(R(G) * 6); G.queue.push({ id: G.nid++, type: m.nightly, dist: nd, sev: 0, eta: 1, warn: 'honest', cost: 0, plan: 0, prepCycles: 0, natural: true }); log(G, 'The cellar dark creeps toward ' + D.DISTRICTS[nd].name + '. They can see it coming.', 'warn'); }
    say(G);

    G.hoard = G.cash >= 4000 ? (G.hoard || 0) + 1 : 0;
    /* lineage: culture drift, delayed echoes, inherited beliefs */
    rep.echoes = Lin.tick(G, rep, false);
    rep.echoes.forEach(function (e) { log(G, 'Echo from the past: ' + e.text, e.good ? 'good' : 'bad'); Tape.push(G, 'neo', e.tape, { echo: true }); chron(G, e.text); });
    /* the final era (endless only) */
    if (!G.hab && !G.final && G.cycle >= S.finalAt(G)) { G.final = { start: G.cycle, left: 4 }; log(G, 'THE FINAL ERA: the Neoterics have outgrown the tank. Whatever you do in the next 4 cycles decides how this ends.', 'event'); rep.tape.push(Tape.push(G, 'neo', 'WE HAVE OUTGROWN THE TANK. SOMETHING MUST CHANGE')); chron(G, 'The Final Era began: the colony had outgrown the tank.'); rep.finalStart = true; }
    else if (G.final && G.final.left > 0) { G.final.left--; if (G.final.left === 0 && !G.over) G.over = { win: true, reason: 'final' }; }
    if (G.flags.demand) { var dm = G.flags.demand, ok = G.tray.some(function (b) { return b.cat === dm.cat && b.tier >= dm.tier; }) || (G.stats.soldCat[dm.cat] || 0) > dm.soldAt; if (ok) { log(G, 'You met the ministry’s demand for ' + D.CATS[dm.cat].name + '. They pay ₵' + dm.reward + '.', 'good'); G.cash += dm.reward; G.flags.demand = null; } else if (G.cycle >= dm.by) { log(G, 'You missed the ministry’s deadline for ' + D.CATS[dm.cat].name + ': fined ₵' + dm.fine + '.', 'bad'); G.cash -= dm.fine; G.flags.demand = null; } }
    /* 7b. THE WORLD OUTSIDE: agencies, spies, leaks, what became of sold inventions */
    Out.endCycle(G, rep);
    /* 8. END CHECKS */
    if (G.over) { /* an agency acted, or an invention caused a crisis outside */ }
    else if (G.shield >= 100) G.over = { win: false, reason: 'sealed', title: 'Sealed out', text: 'The Neoterics finished their Shield. The tank is sealed from within, and nothing you do can reach them. They no longer need you.' };
    else if (S.totalPop(G) <= 0) G.over = { win: false, reason: 'extinct', title: 'The tank is silent', text: 'The last Neoteric is gone. Pushed too hard, the colony did not survive.' };
    else if (G.overdue >= 2) G.over = { win: false, reason: 'broke', title: 'Repossessed', text: 'Two missed bills in a row. The bank takes the lab, and the tank with it.' };
    else {
      var hb2 = hab(G), only = hb2 ? (hb2.goal.type === 'ending' ? hb2.goal.ending : '__none') : null;
      var nat = Endings.natural(G, only);
      if (!nat && !hb2 && G.hoard >= 5) nat = Endings.byId('hoard');
      if (nat) G.over = { win: !!nat.good || !!hb2, reason: hb2 ? 'goal' : 'natural', ending: nat.id, stars: hb2 ? 1 + S.STARS[hb2.id].filter(function (f) { return f(G); }).length : 0, title: nat.title, text: nat.scene };
      else S.checkGoal(G);
    }
    if (!G.over) {
      var ev = drawEvent(G);
      if (ev) { if (ev.kind === 'choice') { G.event = ev; rep.events.push(ev); } else { applyAutoEvent(G, ev); rep.auto = ev; } }
      var hn2 = Endings.hint(G); if (hn2) { rep.tape.push(Tape.push(G, 'neo', hn2.text, { hint: hn2.id })); rep.hint = hn2.id; }
    }
    if (G.over) { var en = Endings.resolve(G); G.over.title = en.title; G.over.text = en.scene; G.over.good = en.good; }
    rep.shieldTo = G.shield; rep.trustTo = G.trust; rep.knowTo = G.know; rep.cashTo = G.cash; rep.popTo = S.totalPop(G);
    var hl = [];
    rep.impacts.forEach(function (im) { var on = im.opt && D.OPTS[im.opt] ? D.OPTS[im.opt] : D.CRISES[im.type]; hl.push(on.icon + ' ' + (im.natural ? 'Nature: ' : '') + D.SEV[im.sev].name + ' ' + (im.sick ? D.SICK[im.sick].name : on.name) + ' in ' + D.DISTRICTS[im.d].name + ' (' + (im.natural ? 'natural' : im.warn === 'honest' ? 'warned' : im.warn === 'silent' ? 'silent' : 'misled') + '): ' + im.dead + ' lost' + (im.caught ? ', the lie was caught' : '') + (im.legend ? '. Legend: ' + im.legend : '')); });
    rep.newBp.forEach(function (bp) { hl.push('📜 Invented the ' + bp.name + ' (Tier ' + bp.tier + ')' + (bp.by ? ' by ' + bp.by : '')); });
    if (rep.defy) hl.push('⚠️ ' + rep.defy.title + ': ' + rep.defy.text);
    if (rep.twist) hl.push('🔀 ' + rep.twist.title);
    rep.echoes.forEach(function (e) { hl.push('🔁 ' + e.text); });
    if (rep.cycle % 6 === 5) hl.push('👑 A Speaker passed on; ' + G.speaker + ' speaks now.');
    (rep.after || []).forEach(function (a) { hl.push(a.icon + ' ' + a.text); });
    (rep.letters || []).forEach(function (t) { hl.push(t); });
    if (G.over) hl.push('🏁 Ending: ' + G.over.title);
    Lin.row(G, rep, hl, { shield: [Math.round(rep.shieldFrom), Math.round(G.shield)], trust: [Math.round(rep.trustFrom), Math.round(G.trust)], loyal: S.loyal(G), radical: S.radical(G), speaker: G.speaker, pop: S.totalPop(G), cash: Math.round(G.cash) });
    G.last = { cycle: rep.cycle, dead: rep.impacts.reduce(function (a, b) { return a + b.dead; }, 0), grown: rep.grown, bills: rep.bills };
    G.at = Date.now();
    return rep;
  };

  /* ---------- campaign goals and stars ---------- */
  S.goalProgress = function (G) {
    var h = hab(G); if (!h) return null; var g = h.goal, done = false, txt = '';
    if (g.type === 'earn') { done = G.earned >= g.amount; txt = U.money(G.earned) + ' / ' + U.money(g.amount); }
    else if (g.type === 'sellcat') { var n = G.stats.soldCat[g.cat] || 0; done = n >= g.amount; txt = n + ' / ' + g.amount + ' sold'; }
    else if (g.type === 'tier') { done = G.stats.maxTier >= g.amount; txt = 'Best tier ' + G.stats.maxTier + ' / ' + g.amount; }
    else if (g.type === 'trustearn') { done = G.earned >= g.amount && G.trust >= g.trust; txt = U.money(G.earned) + ' / ' + U.money(g.amount) + ', Trust ' + Math.round(G.trust) + ' / ' + g.trust; }
    else if (g.type === 'hold') { var ok3 = [G.trust >= g.trust, G.know >= g.know, G.shield < g.shield]; done = (G.holdN || 0) >= g.need; txt = (ok3[0] ? '✅' : '⬜') + ' Trust ' + Math.round(G.trust) + '/' + g.trust + ' · ' + (ok3[1] ? '✅' : '⬜') + ' Know-how ' + G.know.toFixed(1) + '/' + g.know + ' · ' + (ok3[2] ? '✅' : '⬜') + ' Shield ' + Math.round(G.shield) + '% (under ' + g.shield + ') · held ' + (G.holdN || 0) + '/' + g.need; var short = ok3.filter(Boolean).length + '/3 ✅ · held ' + (G.holdN || 0) + '/' + g.need; }
    else if (g.type === 'ending') { done = !!(G.over && G.over.ending === g.ending); var need = Endings.NEED[g.ending] || 1, cur = (G.nat && G.nat[g.ending]) || 0; txt = cur + ' / ' + need + ' cycles in a row'; }
    else if (g.type === 'master') { done = G.stats.soldMaster && G.earned >= g.amount; txt = (G.stats.soldMaster ? 'Masterwork sold' : 'No Masterwork yet') + ', ' + U.money(G.earned) + ' / ' + U.money(g.amount); }
    return { short: typeof short !== 'undefined' ? short : null, done: done, txt: txt, left: h.cycles + (G.extraCycles || 0) - G.cycle + 1, frac: fracOf(G, g) };
  };
  function fracOf(G, g) {
    if (g.type === 'earn' || g.type === 'trustearn') return G.earned / g.amount;
    if (g.type === 'sellcat') return (G.stats.soldCat[g.cat] || 0) / g.amount;
    if (g.type === 'tier') return G.stats.maxTier / g.amount;
    if (g.type === 'master') return (G.stats.soldMaster ? 0.5 : 0) + Math.min(0.5, G.earned / g.amount / 2);
    if (g.type === 'hold') return Math.min(1, ((G.holdN || 0) / g.need) * 0.5 + (Math.min(1, G.trust / g.trust) + Math.min(1, G.know / g.know) + (G.shield < g.shield ? 1 : 0)) / 6);
    if (g.type === 'ending') { var P = Endings.path(G); return Math.min(1, (P.trust / 75 + Math.min(1, P.know / 5) + (P.shield < 10 ? 1 : 0)) / 3); }
    return 0;
  }
  function applyTwist(G, h) {
    var gp = S.goalProgress(G), behind = gp.frac < 0.5, tw = D.TWISTS[h.id][behind ? 'behind' : 'ahead'];
    tw.slice(2).forEach(function (fx) {
      var k = fx[0];
      if (k === 'cash') G.cash += fx[1];
      else if (k === 'cycles') G.extraCycles = (G.extraCycles || 0) + fx[1];
      else if (k === 'taxpct') G.cash -= Math.max(0, Math.round(G.cash * fx[1] / 100));
      else if (k === 'boom') { G.boom[fx[1]] = 4; G.market[fx[1]] = Math.min(2, G.market[fx[1]] * 1.6); }
      else if (k === 'natural' || k === 'naturalw') G.queue.push({ id: G.nid++, type: fx[1], dist: fx[2], sev: 1, eta: fx[3], warn: k === 'naturalw' ? 'honest' : 'silent', cost: 0, plan: 0, prepCycles: 0, natural: true });
      else if (k === 'upkeep') G.upkeepMod = fx[1];
      else if (k === 'know') G.know += fx[1];
      else if (k === 'shield') G.shield = Math.min(99, G.shield + fx[1]);
      else if (k === 'trust') G.trust = U.clamp(G.trust + fx[1], 0, 100);
      else if (k === 'blueprint') G.tray.push(makeBp(G, U.pick(G, D.CAT_KEYS), fx[1], 'gift'));
    });
    log(G, 'Twist: ' + tw[0] + '. ' + tw[1], behind ? 'good' : 'bad'); chron(G, 'Half way through, ' + tw[0].toLowerCase() + ': ' + tw[1]);
    return { title: tw[0], text: tw[1], behind: behind };
  }
  S.STARS = {
    h1: [function (G) { return G.trust >= 60; }, function (G) { return G.lost < 40; }],
    h2a: [function (G) { return G.earned >= 700; }, function (G) { return G.stats.maxShield <= 30; }],
    h2b: [function (G) { return !!G.stats.keptCats.thermal; }, function (G) { return G.trust >= 55; }],
    h3: [function (G) { return G.shield < 50; }, function (G) { return !G.stats.caughtLying; }],
    h4a: [function (G) { return !G.stats.missedBill; }, function (G) { return S.totalPop(G) >= 100; }],
    h4b: [function (G) { return !!G.stats.keptCats.energy; }, function (G) { return !G.stats.caughtLying; }],
    h5: [function (G) { return G.shield < 40; }, function (G) { return G.stats.returned >= 3; }]
  };
  S.checkGoal = function (G) {
    var h = hab(G); if (!h) return;
    if (h.goal.type === 'hold') { var g = h.goal; G.holdN = (G.trust >= g.trust && G.know >= g.know && G.shield < g.shield) ? (G.holdN || 0) + 1 : 0; }
    var gp = S.goalProgress(G);
    if (gp.done) {
      var st = 1 + S.STARS[h.id].filter(function (f) { return f(G); }).length;
      G.over = { win: true, reason: 'goal', stars: st, ending: h.id === 'h5' ? 'great_invention' : h.goal.type === 'hold' ? h.goal.ending : null, title: 'Habitat complete', text: '“' + h.name + '” done in ' + (G.cycle - 1) + ' cycles. ' + st + ' star' + (st > 1 ? 's' : '') + '.' };
    } else if (G.cycle > h.cycles + (G.extraCycles || 0)) {
      G.over = { win: false, reason: 'time', title: 'Out of time', text: 'The ' + h.cycles + ' cycles are up and the goal was not met. Try a different approach.' };
    }
  };
  /* ---------- headless sim mode (Otto, for Monte): seeded, no DOM. Moves are plain objects. ---------- */
  S.mode = {
    newGame: function (seed, opts) { opts = opts || {}; return S.newGame(opts.mode || (opts.hab ? 'campaign' : 'endless'), opts.diff || 'standard', opts.hab || null, seed); },
    legalMoves: function (G) {
      var mv = []; if (G.over) return mv;
      if (G.event) { (G.event.choices || []).forEach(function (c, i) { if (!c.cost || G.cash >= c.cost) mv.push({ kind: 'answer', idx: i }); }); return mv; }
      if (!S.canSchedule(G)) G.hand.forEach(function (t) { for (var d = 0; d < 6; d++) for (var sv = 0; sv < 3; sv++) { if (G.cash < S.crisisCost(G, t, sv)) continue; for (var e = 1; e <= 3; e++) { mv.push({ kind: 'schedule', type: t, dist: d, sev: sv, eta: e, warn: 'honest' }); mv.push({ kind: 'schedule', type: t, dist: d, sev: sv, eta: e, warn: 'silent' }); mv.push({ kind: 'schedule', type: t, dist: d, sev: sv, eta: e, warn: 'lie', toldType: D.CRISIS_KEYS[(D.CRISIS_KEYS.indexOf(t) + 1) % 8], toldDist: (d + 3) % 6 }); } } });
      (G.leaks || []).forEach(function (l) { mv.push({ kind: 'cleanup', id: l.id, ok: true }); });
      if (G.raid) mv.push({ kind: 'raid', hidden: { tank: 1, germ: 1, bp: 1, cash: 1 } });
      if (G.watch) D.AG_KEYS.forEach(function (a) { if (a !== 'secret' && G.watch[a] >= 20 && G.cash >= Out.PAPER && Out.paperLeft(G)) mv.push({ kind: 'paper', ag: a }); if (a !== 'secret' && G.watch[a] >= 40 && G.cash >= Out.bribeCost(G, a)) mv.push({ kind: 'bribe', ag: a }); });
      if ((G.bugs || []).length && Out.sweepsLeft(G)) mv.push({ kind: 'sweep', spot: 0 });
      G.tray.forEach(function (bp) { mv.push({ kind: 'sell', id: bp.id }); (G.here || []).forEach(function (bid) { mv.push({ kind: 'sell', id: bp.id, buyer: bid }); }); if ((G.perks[bp.cat] || 0) < 2) mv.push({ kind: 'keep', id: bp.id }); mv.push({ kind: 'give', id: bp.id }); });
      if (!G.suppliedThisCycle && G.cash >= S.supplyCost) for (var d2 = 0; d2 < 6; d2++) mv.push({ kind: 'supply', dist: d2 });
      if (G.cash >= S.rerollCost && !G.scheduledThisCycle) mv.push({ kind: 'reroll' });
      mv.push({ kind: 'end' }); return mv;
    },
    apply: function (G, m) {
      switch (m.kind) {
        case 'schedule': return S.schedule(G, m);
        case 'sell': return S.sell(G, m.id, m.buyer);
        case 'cleanup': return Out.cleanup(G, m.id, m.ok);
        case 'raid': return Out.raidResult(G, m.hidden);
        case 'paper': return Out.paperwork(G, m.ag);
        case 'bribe': return Out.bribe(G, m.ag);
        case 'sweep': return Out.sweep(G, m.spot);
        case 'keep': return S.keep(G, m.id);
        case 'give': return S.giveBack(G, m.id);
        case 'supply': return S.supply(G, m.dist);
        case 'reroll': return S.reroll(G);
        case 'answer': return S.answer(G, m.idx);
        case 'end': return S.endCycle(G);
      }
      return null;
    },
    isOver: function (G) { return !!G.over; },
    score: function (G) { return S.score(G); }
  };
  S.score = function (G) { return Math.round(G.earned + (G.cycle - 1) * 10 + G.stats.inventions * 5); };
  return S;
})();
if (typeof module !== 'undefined') module.exports = Sim;
