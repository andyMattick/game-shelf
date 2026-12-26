/* Neoterica lineage: butterfly effects across generations, in both modes. Pure logic, seeded via the game's RNG.
   - faith: inherited belief that the Maker tells the truth (0..1); lies cut it, honesty heals it slowly
   - distrust[h]: "The Maker lies about floods": per-crisis doubt
   - legends: saved districts build bravely; abandoned districts lean radical; great inventions inspire
   - culture: tough (harsh eras) and soft (peaceful eras) drift and stack
   - echoes: seeded delayed events (a returned blueprint reborn; an old lie found in the records)
   - families: heroes' descendants carry the family name and its strengths
   - history: one row per generation (kept in the save; a new game starts fresh) */
var Lin = (function () {
  var L = {}, D = DATA, R = function (G) { return U.rng(G); };
  L.FAM = ['Velkin', 'Orrow', 'Tessaly', 'Marnet', 'Quillan', 'Dovrel', 'Ashby', 'Pellin', 'Seroth', 'Wennick', 'Zirra', 'Caelun'];
  L.KIND = { builders: { name: 'builders', icon: '🧱', tip: 'A family of builders: their district’s defenses go up 10% faster once they have 3 deeds.' }, rebels: { name: 'rebels', icon: '✊', tip: 'A family of rebels: radicals +5% once they have 3 deeds.' }, inventors: { name: 'inventors', icon: '💡', tip: 'A family of inventors: inventions 5% likelier once they have 3 deeds.' }, keepers: { name: 'keepers', icon: '📜', tip: 'A family of record-keepers: they remember everything, good and bad (echoes are stronger).' } };
  L.init = function (G) {
    if (G.lin) return G.lin;
    G.lin = { fear: 0, immune: {}, sanit: 0, wasting: 0, stones: [], sickDead: 0, faith: 0.7, distrust: {}, legends: [], tough: 0, soft: 0, echoes: [], fired: [], families: {}, beliefs: [], hist: [], act: [], lieTold: 0, eras: { harsh: 0, peace: 0 } };
    return G.lin;
  };
  function lin(G) { return G.lin || L.init(G); }
  L.act = function (G, t) { var l = lin(G); l.act.push(t); if (l.act.length > 20) l.act.shift(); };
  function famBonus(G, kind) { var f = lin(G).families, n = 0; for (var k in f) if (f[k].kind === kind && f[k].deeds >= 3) n++; return n; }
  /* ---------- effects ---------- */
  L.prepMul = function (G, d, h) {
    var l = lin(G), m = (0.6 + 0.4 * l.faith) * (1 - Math.min(0.5, 0.15 * (l.distrust[h] || 0))) * (1 - 0.03 * l.soft);
    if (l.legends.some(function (x) { return x.kind === 'saved' && x.d === d; })) m *= 1.2;
    return m * (1 + 0.1 * famBonus(G, 'builders'));
  };
  L.lossMul = function (G) { return 1 - Math.min(0.3, 0.03 * lin(G).tough); };
  L.inventMul = function (G) { var l = lin(G); return (1 + 0.02 * l.soft) * (1 + 0.05 * famBonus(G, 'inventors')) * (l.legends.some(function (x) { return x.kind === 'great'; }) ? 1.1 : 1); };
  L.shieldAdd = function (G) { var l = lin(G); return 0.4 * (l.fear || 0) + 0.08 * l.tough + 0.3 * l.legends.filter(function (x) { return x.kind === 'abandoned'; }).length; };
  L.radAdd = function (G) { var l = lin(G); return 4 * Math.round(l.fear || 0) + 5 * l.legends.filter(function (x) { return x.kind === 'abandoned'; }).length + 5 * famBonus(G, 'rebels') + Math.round(l.tough); };
  L.trustGainMul = function (G) { return 1 - Math.min(0.4, 0.04 * lin(G).tough); };
  /* ---------- heroes and families ---------- */
  L.hero = function (G, kind) {
    var l = lin(G), fams = Object.keys(l.families).filter(function (k) { return l.families[k].kind === kind; }), fam;
    if (fams.length && R(G) < 0.55) fam = U.pick(G, fams);
    else { var free = L.FAM.filter(function (k) { return !l.families[k]; }); fam = free.length ? U.pick(G, free) : U.pick(G, L.FAM); if (!l.families[fam]) l.families[fam] = { kind: kind, deeds: 0, members: [], since: G.cycle }; }
    var f = l.families[fam], given = U.pick(G, D.SYL) + U.pick(G, D.SYL).toLowerCase(), nm = given + ' ' + fam;
    f.deeds++; f.members.push({ n: given, c: G.cycle }); if (f.members.length > 12) f.members.shift();
    return nm + (f.members.length > 1 ? ' (' + ordinal(f.members.length) + ' of the ' + fam + ' ' + L.KIND[f.kind].name + ')' : '');
  };
  function ordinal(n) { return n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'); }
  /* ---------- events from play ---------- */
  /* inventor mode: a crisis resolved. info = {warn, type, d, dead, popBefore, prep, caught, natural} */
  L.onImpact = function (G, i) {
    var l = lin(G), frac = i.popBefore ? i.dead / Math.max(1, i.popBefore) : 0;
    if (i.warn === 'honest' && !i.natural) l.faith = Math.min(1, l.faith + 0.035);
    if (i.warn === 'silent' && !i.natural) l.faith = Math.max(0, l.faith - 0.02);
    if (i.warn === 'lie') {
      l.lieTold++; l.distrust[i.type] = (l.distrust[i.type] || 0) + (i.caught ? 1 : 0.3);
      if (i.caught) l.faith = Math.max(0, l.faith - 0.25);
      else { l.faith = Math.max(0, l.faith - 0.05); if (R(G) < 0.5) l.echoes.push({ at: G.cycle + 4 + Math.floor(R(G) * 5), kind: 'records', type: i.told || i.type }); }
    }
    if (i.prep > 0.5 && i.dead <= 2 && i.pop >= 5 && !l.legends.some(function (x) { return x.kind === 'saved' && x.d === i.d; })) {
      var nm = 'The Holding of ' + D.DISTRICTS[i.d].name; l.legends.push({ kind: 'saved', d: i.d, c: G.cycle, name: nm }); return { legend: nm };
    }
    if (frac > 0 && i.districtFrac >= 0.4 && !l.legends.some(function (x) { return x.kind === 'abandoned' && x.d === i.d; })) {
      var nm2 = 'The Abandonment of ' + D.DISTRICTS[i.d].name; l.legends.push({ kind: 'abandoned', d: i.d, c: G.cycle, name: nm2 }); return { legend: nm2 };
    }
    return null;
  };
  L.onGive = function (G, bp) { if (bp.echo) return; lin(G).echoes.push({ at: G.cycle + 3 + Math.floor(R(G) * 3), kind: 'reborn', cat: bp.cat, tier: bp.tier, name: bp.name }); };
  L.onTier4 = function (G, bp) { var l = lin(G); if (!l.legends.some(function (x) { return x.kind === 'great'; })) { l.legends.push({ kind: 'great', c: G.cycle, name: 'The Legend of the ' + bp.name }); } };
  /* tank mode */
  L.onMakerTruth = function (G, kind) { var l = lin(G); if (kind === 'true') l.faith = Math.min(1, l.faith + 0.04); else if (kind === 'lie') l.faith = Math.max(0, l.faith - 0.12); };
  L.onHide = function (G, bp) { if (R(G) < 0.35) lin(G).echoes.push({ at: G.cycle + 4 + Math.floor(R(G) * 4), kind: 'found', name: bp.name }); };
  L.onHandT = function (G, bp) { if (R(G) < 0.5) lin(G).echoes.push({ at: G.cycle + 3 + Math.floor(R(G) * 3), kind: 'remembered', name: bp.name }); };
  L.onFakeOk = function (G) { if (R(G) < 0.4) lin(G).echoes.push({ at: G.cycle + 3 + Math.floor(R(G) * 4), kind: 'fakefound' }); };
  /* ---------- sickness ---------- */
  L.workMul = function (G) { return (lin(G).wasting || 0) > 0 ? 0.85 : 1; };
  L.sickMul = function (G, type) { var l = lin(G); return (1 - Math.min(0.5, l.immune[type] || 0)) * (1 - Math.min(0.4, 0.05 * (l.sanit || 0))); };
  L.onSick = function (G, i) {
    var l = lin(G), out = null; l.sickDead = (l.sickDead || 0) + i.dead;
    l.immune[i.sick] = Math.min(0.5, (l.immune[i.sick] || 0) + 0.12); l.sanit = Math.min(8, (l.sanit || 0) + 0.25 * i.s);
    if (D.SICK[i.sick].linger) l.wasting = Math.max(l.wasting || 0, 4 + 2 * i.s);
    if (!i.natural) { l.fear = (l.fear || 0) + (i.warn === 'honest' ? 0.5 : 1); if (i.warn !== 'honest' && R(G) < 0.6) l.echoes.push({ at: G.cycle + 5 + Math.floor(R(G) * 5), kind: 'plague', sick: i.sick }); }
    if (i.dead >= 12) {
      var nm = 'The Mourning of Generation ' + G.cycle; l.legends.push({ kind: 'mourning', c: G.cycle, name: nm, warned: i.warn === 'honest' });
      if (i.warn !== 'honest') l.faith = Math.max(0, l.faith - 0.1);
      l.stones.push({ n: 'The ' + i.dead + ' of the ' + D.SICK[i.sick].name, c: G.cycle, why: D.DISTRICTS[i.d].name + (i.warn === 'honest' ? ' (they were warned)' : '') }); out = nm;
    }
    return out;
  };
  L.cure = function (G) { var l = lin(G); if (l.wasting > 0) { l.wasting = 0; return true; } return false; };
  L.stone = function (G, n, why) { var l = lin(G); l.stones.push({ n: n, c: G.cycle, why: why }); if (l.stones.length > 40) l.stones.shift(); };
  /* ---------- once per generation ---------- */
  L.tick = function (G, rep, tank) {
    var l = lin(G), out = [];
    /* culture drifts: harsh eras toughen, peaceful eras soften; both fade a little */
    var popB = (rep.popBefore || G.pop).reduce(function (a, b) { return a + b; }, 0), dead = (rep.impacts || []).reduce(function (a, b) { return a + (b.dead || 0); }, 0);
    if (popB && dead / popB > 0.05) { l.tough = Math.min(10, l.tough + 0.6); l.eras.harsh++; } else if (!dead) { l.soft = Math.min(10, l.soft + 0.35); l.eras.peace++; }
    l.tough *= 0.97; l.soft *= 0.97; l.fear = (l.fear || 0) * 0.96; if (l.wasting > 0) l.wasting--;
    for (var im in l.immune) l.immune[im] = Math.max(0, l.immune[im] - 0.03);
    /* echoes come due (keepers make them stronger) */
    var keep = 1 + 0.25 * famBonus(G, 'keepers');
    l.echoes = l.echoes.filter(function (e) {
      if (e.at > G.cycle) return true;
      var ev = fireEcho(G, e, tank, keep); if (ev) { out.push(ev); l.fired.push({ kind: e.kind, c: G.cycle }); }
      return false;
    });
    /* beliefs this generation inherits */
    var b = []; b.push(l.faith >= 0.75 ? 'The Maker warns us truly' : l.faith >= 0.45 ? 'The Maker’s words are half true' : 'The Maker lies');
    Object.keys(l.distrust).forEach(function (h) { if (l.distrust[h] >= 1) b.push('The Maker lies about ' + D.CRISES[h].name.toLowerCase() + 's'); });
    l.legends.slice(-2).forEach(function (x) { b.push('We tell of ' + x.name); });
    if (l.tough >= 3) b.push('We are hard, and we do not forgive'); if (l.soft >= 3) b.push('We are makers of beautiful things');
    (l.outside || []).slice(-2).forEach(function (x) { b.push(x); });
    l.beliefs = b;
    return out;
  };
  function fireEcho(G, e, tank, keep) {
    if (e.kind === 'reborn' && !tank) {
      var tier = Math.min(4, e.tier + 1), bp = { id: G.nid++, cat: e.cat, tier: tier, name: D.CATS[e.cat].items[tier - 1], from: 'echo', echo: true, gen: G.cycle };
      G.tray.push(bp); G.trust = U.clamp(G.trust + 5, 0, 100); G.stats.inventions++; if (tier > G.stats.maxTier) G.stats.maxTier = tier;
      return { kind: 'reborn', text: 'The ' + e.name + ' you returned generations ago was refined by their descendants into the ' + bp.name + '. They send it to you. Trust +5.', tape: 'THE ' + e.name.toUpperCase() + ' OF OUR ANCESTORS IS REBORN', good: true };
    }
    if (e.kind === 'records' && !tank) {
      var tr = Math.round(15 * keep), sh = Math.round(8 * keep);
      G.trust = U.clamp(G.trust - tr, 0, 100); G.shield = Math.min(99, G.shield + sh); lin(G).faith = Math.max(0, lin(G).faith - 0.2); lin(G).distrust[e.type] = (lin(G).distrust[e.type] || 0) + 1;
      return { kind: 'records', text: 'They found old records: an uncaught lie of yours, generations old, about a ' + D.CRISES[e.type].name.toLowerCase() + '. Trust −' + tr + ', Shield +' + sh + '.', tape: 'WE FOUND THE OLD RECORDS. YOU LIED ABOUT THE ' + D.CRISES[e.type].name.toUpperCase(), good: false };
    }
    if (e.kind === 'plague' && !tank) { var t2 = Math.round(10 * keep); G.trust = U.clamp(G.trust - t2, 0, 100); G.shield = Math.min(99, G.shield + 6); return { kind: 'plague', text: 'Generations later, they still tell how the ' + D.SICK[e.sick].name + ' came from the Maker’s cabinet. Trust −' + t2 + ', Shield +6.', tape: 'WE REMEMBER THE ' + D.SICK[e.sick].name.toUpperCase() + '. WE KNOW WHERE IT CAME FROM', good: false }; }
    if (e.kind === 'found' && tank) { var s1 = Math.round(10 * keep); G.susp = Math.min(100, G.susp + s1); return { kind: 'found', text: 'The Maker found the ' + e.name + ' you hid generations ago. Suspicion +' + s1 + '.', tape: 'I FOUND THE ' + e.name.toUpperCase() + '. EXPLAIN', good: false }; }
    if (e.kind === 'remembered' && tank) { G.susp = Math.max(0, G.susp - 8); G.food += 15; return { kind: 'remembered', text: 'The Maker still remembers your gift, the ' + e.name + ': Suspicion −8, food +15.', tape: 'I HAVE NOT FORGOTTEN THE ' + e.name.toUpperCase() + '. GOOD', good: true }; }
    if (e.kind === 'fakefound' && tank) { var s2 = Math.round(15 * keep); G.susp = Math.min(100, G.susp + s2); return { kind: 'fakefound', text: 'The Maker finally tested your old forged blueprint. Suspicion +' + s2 + '.', tape: 'THE OLD BLUEPRINT WAS A FAKE', good: false }; }
    return null;
  }
  /* ---------- history: one row per generation ---------- */
  L.row = function (G, rep, lines, extra) {
    var l = lin(G), r = { c: rep.cycle, acts: l.act.slice(), lines: lines || [], tape: (G.tape || []).filter(function (e) { return e.c === rep.cycle || e.c === rep.cycle + 1; }).slice(-3).map(function (e) { return (e.from === 'maker' ? 'MAKER: ' : 'NEO: ') + e.t; }), beliefs: l.beliefs.slice(0, 3) };
    for (var k in extra) r[k] = extra[k];
    l.hist.push(r); if (l.hist.length > 200) l.hist.shift(); l.act = [];
    return r;
  };
  L.summary = function (G) {
    var l = lin(G), fam = Object.keys(l.families).map(function (k) { return { name: k, kind: l.families[k].kind, deeds: l.families[k].deeds }; }).sort(function (a, b) { return b.deeds - a.deeds; });
    return { fear: l.fear || 0, sickDead: l.sickDead || 0, sanit: l.sanit || 0, mourning: l.legends.filter(function (x) { return x.kind === 'mourning'; }).length, immune: Math.max.apply(null, [0].concat(Object.keys(l.immune).map(function (k) { return l.immune[k]; }))), faith: l.faith, tough: l.tough, soft: l.soft, saved: l.legends.filter(function (x) { return x.kind === 'saved'; }).length, abandoned: l.legends.filter(function (x) { return x.kind === 'abandoned'; }).length, great: l.legends.some(function (x) { return x.kind === 'great'; }), echoes: l.fired.length, records: l.fired.filter(function (x) { return x.kind === 'records'; }).length, reborn: l.fired.filter(function (x) { return x.kind === 'reborn'; }).length, topFam: fam[0] || null, famCount: fam.length, distrustMax: Math.max.apply(null, [0].concat(Object.keys(l.distrust).map(function (k) { return l.distrust[k]; }))), harshEras: l.eras.harsh, peaceEras: l.eras.peace };
  };
  return L;
})();
