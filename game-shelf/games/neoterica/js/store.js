/* Neoterica saves: player profiles (create/switch/delete), autosave + named slots (load/delete), per-profile settings and progress.
   Everything is localStorage via U.store (wrapped in try/catch, memory fallback). Saves write immediately on every change. */
var Store = (function () {
  var S = {}, KEY = 'neo_profiles';
  S.AV = ['🧑‍🔬', '🦉', '🐙', '🦎', '🧪', '🔭', '🕯️', '🗝️'];
  S.data = function () {
    var d = U.store.get(KEY);
    if (!d || !d.list || !d.list.length) { d = { list: [{ id: 'p1', name: S.shelfName() || 'The Maker', av: '🧑‍🔬', made: Date.now() }], cur: 'p1', n: 2 }; U.store.set(KEY, d); }
    return d;
  };
  /* the Game Shelf player name (arcade:profile = {name, pet}): names the first profile; renaming writes it back */
  S.shelfName = function () { try { var p = JSON.parse(localStorage.getItem('arcade:profile') || 'null'); return p && p.name ? String(p.name).slice(0, 20) : ''; } catch (e) { return ''; } };
  S.rename = function (id, name) {
    var d = S.data(); name = String(name || '').trim().slice(0, 20); if (!name) return false;
    d.list.forEach(function (p) { if (p.id === id) p.name = name; }); U.store.set(KEY, d);
    if (id === d.cur) { try { var p = JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}; p.name = name; localStorage.setItem('arcade:profile', JSON.stringify(p)); } catch (e) { /* storage blocked */ } }
    return true;
  };
  S.cur = function () { var d = S.data(); return d.list.filter(function (p) { return p.id === d.cur; })[0] || d.list[0]; };
  function k(name) { return 'neo_' + name + '_' + S.cur().id; }
  S.create = function (name, av) {
    var d = S.data(), id = 'p' + (d.n++); name = (name || '').trim().slice(0, 20) || ('Maker ' + (d.n - 1));
    d.list.push({ id: id, name: name, av: av || S.AV[0], made: Date.now() }); d.cur = id; U.store.set(KEY, d); return id;
  };
  S.switchTo = function (id) { var d = S.data(); if (d.list.some(function (p) { return p.id === id; })) { d.cur = id; U.store.set(KEY, d); } };
  S.remove = function (id) {
    var d = S.data(); if (d.list.length <= 1) return false;
    var slots = U.store.get('neo_slots_' + id) || []; slots.forEach(function (s) { U.store.del(s.key); });
    ['auto', 'slots', 'set', 'prog', 'seen'].forEach(function (n) { U.store.del('neo_' + n + '_' + id); });
    d.list = d.list.filter(function (p) { return p.id !== id; }); if (d.cur === id) d.cur = d.list[0].id; U.store.set(KEY, d); return true;
  };

  /* settings */
  S.DEF = { sound: true, fast: false, big: false, tutorial: true, diff: 'standard', low: false, compass: true, perform: true, quick: false };
  S.settings = function () { var s = U.store.get(k('set')) || {}; for (var x in S.DEF) if (s[x] == null) s[x] = S.DEF[x]; return s; };
  S.saveSettings = function (s) { U.store.set(k('set'), s); };
  /* progress: campaign stars, endless best, seen intro cards */
  S.prog = function () { return U.store.get(k('prog')) || { stars: {}, best: 0, bestCycle: 0, games: 0 }; };
  S.saveProg = function (p) { U.store.set(k('prog'), p); };
  S.seen = function (id) { var s = U.store.get(k('seen')) || {}; return !!s[id]; };
  S.markSeen = function (id) { var s = U.store.get(k('seen')) || {}; s[id] = 1; U.store.set(k('seen'), s); };
  S.resetSeen = function () { U.store.del(k('seen')); };
  S.habUnlocked = function (id) {
    if (id === 'h1') return true; var st = S.prog().stars;
    return DATA.HABITATS.some(function (h) { return h.next.indexOf(id) >= 0 && st[h.id] > 0; });
  };

  /* game saves */
  S.meta = function (G) {
    if (G.kind === 'tank') return { mode: G.mode, hab: '🐜 ' + (G.mode === 'endless' ? 'Tank ' + ((G.level || 0) + 1) : Tank.tank(G).name), cycle: G.cycle, cash: Math.round(G.food), pop: Tank.total(G), shield: Math.round(G.shield / Tank.shieldCost(G) * 100), diff: G.diff, over: !!G.over, at: Date.now(), tank: true };
    var h = Sim.hab(G);
    return { mode: G.mode, hab: h ? h.name : 'Open Tank', cycle: G.cycle, cash: Math.round(G.cash), pop: Sim.totalPop(G), shield: Math.round(G.shield), diff: G.diff, over: !!G.over, at: Date.now() };
  };
  S.autosave = function (G) { if (!G) return false; G.at = Date.now(); var ok = U.store.set(k('auto'), G); if (!ok && !S._warned) { S._warned = true; if (window.U) U.toast('Saving is not available here. Your game lasts until you close the page.', 'bad', 4000); } return ok; };
  S.loadAuto = function () { var g = U.store.get(k('auto')); return valid(g) ? migrate(g) : null; };
  S.clearAuto = function () { U.store.del(k('auto')); };
  S.slots = function () { return U.store.get(k('slots')) || []; };
  S.saveSlot = function (G, name, idx) {
    var list = S.slots(), key = (idx != null && list[idx]) ? list[idx].key : k('slot') + '_' + Date.now();
    if (!U.store.set(key, G)) return false;
    var e = S.meta(G); e.key = key; e.name = (name || '').trim().slice(0, 28) || ((Sim.hab(G) ? Sim.hab(G).name : 'Open Tank') + ', gen ' + G.cycle);
    if (idx != null && list[idx]) list[idx] = e; else list.unshift(e);
    U.store.set(k('slots'), list.slice(0, 12)); return true;
  };
  S.loadSlot = function (idx) { var list = S.slots(); if (!list[idx]) return null; var g = U.store.get(list[idx].key); return valid(g) ? migrate(g) : null; };
  S.delSlot = function (idx) { var list = S.slots(); if (!list[idx]) return; U.store.del(list[idx].key); list.splice(idx, 1); U.store.set(k('slots'), list); };
  function valid(g) { return g && g.v === 1 && g.pop && g.pop.length === DATA.DISTRICTS.length && g.prep; }
  /* a tank save: no Maker-only fields needed */
  function migrate(g) {
    g.flags = g.flags || {}; g.stats = g.stats || {}; g.sat = g.sat || {}; g.boom = g.boom || {}; g.perks = g.perks || {}; g.log = g.log || [];
    if (g.kind !== 'tank') DATA.CAT_KEYS.forEach(function (c) { if (g.market[c] == null) g.market[c] = 1; if (g.marketNext[c] == null) g.marketNext[c] = 1; });
    if (g.seed0 == null) g.seed0 = g.seed; if (g.warnStreak == null) g.warnStreak = 0; g.upg = g.upg || {}; g.chron = g.chron || []; g.heroes = g.heroes || [];
    if (!g.lin && window.Lin) Lin.init(g); g.tape = g.tape || []; if (window.Out && g.kind !== 'tank') Out.init(g);
    g.tech = g.tech || {}; if (g.notes == null) g.notes = 0; g.used = g.used || {}; if (g.cult == null) g.cult = 0; g.equip = g.equip || (g.kind === 'tank' ? g.equip : { flood: { lv: 2 }, drought: { lv: 2 }, dark: { lv: 2 } }); g.patents = g.patents || {}; g.terrace = g.terrace || [0, 0, 0, 0, 0, 0]; if (g.debt == null) g.debt = 0;
    if (g.equip) Object.keys(g.equip).forEach(function (k) { var e = g.equip[k]; if (e.wear == null) e.wear = 0; if (e.plugged == null) e.plugged = true; });
    if (g.parleyAt == null) g.parleyAt = -99; if (g.extraCycles == null) g.extraCycles = 0; if (g.upkeepMod == null) g.upkeepMod = 1;
    g.prep.forEach(function (o) { DATA.CRISIS_KEYS.forEach(function (h) { if (o[h] == null) o[h] = 0; }); });
    return g;
  }
  return S;
})();
