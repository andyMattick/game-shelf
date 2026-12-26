/* Neoterica: the Lab tab (Bench, Research, Money, Colony), the tech tree screen, the Beliefs & Legends view, History, and the Endings Book. */
var LabUI = (function () {
  var L = {}, D = DATA, $ = U.$, T = U.tipAttr;
  L.view = 'bench'; L.shopFam = null;
  function chips(cur, list, attr) { return '<div class="row subtabs">' + list.map(function (x) { return '<button class="chip' + (cur === x[0] ? ' on' : '') + '" data-' + attr + '="' + x[0] + '"' + T(x[2]) + '>' + x[1] + '</button>'; }).join('') + '</div>'; }
  L.html = function (G) {
    var h = chips(L.view, [['bench', '🛠️ Bench', 'Your crisis machines: buy, upgrade, repair'], ['research', '🔬 Research', 'The lab tech tree and lab notes'], ['money', '💰 Money', 'Debt, patents, reputation, gifts and upgrades'], ['colony', '👥 Colony', 'Meters, factions, parley and perks']], 'lv');
    if (L.view === 'bench') h += bench(G); else if (L.view === 'research') h += research(G); else if (L.view === 'money') h += money(G); else h += colony(G);
    return h;
  };
  function bench(G) {
    var h = '<h3 class="sec">🛠️ Your machines ' + Help.q('machines') + '</h3>', own = D.OPT_KEYS.filter(function (k) { return Sim.owns(G, k); });
    own.forEach(function (k) {
      var O = D.OPTS[k], e = G.equip[k], up = Sim.upCost(G, k), rc = Sim.repairCost(k, G);
      h += '<div class="perk"' + T('<b>' + O.machine + '</b> makes the <b>' + O.name + '</b>. ' + O.tip + '<br>Level ' + e.lv + ': ' + D.EQUIP_LV[e.lv] + '. Fee per Mild use ' + U.money(Sim.crisisCost(G, k, 0)) + '.') + '><span class="ic">' + O.micon + '</span><div style="flex:1"><b>' + O.machine + '</b> <span class="lv">L' + e.lv + '</span>' + (e.broken ? ' <b style="color:#ff9a8a">broken</b>' : '') + '<br><span class="muted">' + O.icon + ' ' + O.name + ' · ' + D.EQUIP_LV[e.lv] + '</span>' + Hands.careHtml(G, k) + '</div>' +
        (e.broken ? '<button class="btn small warnc" data-repair="' + k + '"' + (G.cash < rc ? ' disabled' : '') + T('Repair for ' + U.money(rc)) + '>🔧 ' + U.money(rc) + '</button>' : up ? '<button class="btn small blue" data-up="' + k + '"' + (G.cash < up ? ' disabled' : '') + T('Upgrade to level ' + (e.lv + 1) + ': ' + D.EQUIP_LV[e.lv + 1] + '. Costs ' + U.money(up) + '.') + '>⬆️ ' + U.money(up) + '</button>' : '<span class="lv">max</span>') + '</div>';
    });
    h += '<h3 class="sec">🛒 Buy machines</h3><div class="row">' + D.CRISIS_KEYS.map(function (f) { var C = D.CRISES[f]; return '<button class="chip' + (L.shopFam === f ? ' on' : '') + '" data-fam="' + f + '"' + T(C.name + ' family: defense ' + C.prep) + '>' + C.icon + '</button>'; }).join('') + '</div>';
    var fam = L.shopFam || D.CRISIS_KEYS[0];
    D.OPT_KEYS.filter(function (k) { return D.OPTS[k].fam === fam && !Sim.owns(G, k); }).forEach(function (k) {
      var O = D.OPTS[k], ok = Sim.canBuy(G, k);
      h += '<div class="perk"' + T('<b>' + O.machine + '</b> → <b>' + O.name + '</b>. ' + O.tip + (O.loss !== 1 ? ' Losses ×' + O.loss + '.' : '') + (O.spread ? ' Can spread.' : '') + (O.know !== 1 ? ' Learning ×' + O.know + '.' : '') + (ok ? '' : '<br>🔒 Needs ' + D.TECH_BY[O.tech].name + ' (Research).')) + '><span class="ic">' + (ok ? O.micon : '🔒') + '</span><div style="flex:1"><b>' + O.machine + '</b><br><span class="muted">' + O.icon + ' ' + O.name + (ok ? '' : ' · needs ' + D.TECH_BY[O.tech].name) + '</span></div><button class="btn small good" data-buy-eq="' + k + '"' + (!ok || G.cash < O.price ? ' disabled' : '') + '>' + U.money(O.price) + '</button></div>';
    });
    h += OutUI.sweepHtml(G) + '<div class="row"><button class="btn small blue" id="btn-watch2">👀 Watching panel</button></div>';
    return h;
  }
  function research(G) {
    var h = '<div class="meter">📓 Lab notes: <b>' + (G.notes || 0) + '</b>. You earn notes by watching crises (more for a type you have never used).</div><button class="btn primary" id="openTree"' + T('Open the full tech tree') + '>🌳 Open the tech tree</button>';
    var next = D.TECH.filter(function (t) { return !Sim.tech(G, t.id) && t.req.every(function (r) { return Sim.tech(G, r); }); });
    h += '<h3 class="sec">Ready to research</h3>' + (next.map(function (t) { var why = Sim.techWhy(G, t.id); return techRow(G, t, why); }).join('') || '<div class="muted">Everything researched.</div>');
    h += '<h3 class="sec">🐜 Their own tree (Know-how ' + G.know.toFixed(1) + ') ' + Help.q('neotree') + '</h3>' + D.NEO_TREE.map(function (n) { var got = G.know >= n[0]; return '<div class="perk"' + T(n[2]) + '><span class="ic">' + (got ? '✅' : '⬜') + '</span><div><b>' + n[1] + '</b> <span class="muted">(Know-how ' + n[0] + ')</span><br><span class="muted">' + n[2] + '</span></div></div>'; }).join('');
    return h;
  }
  function techRow(G, t, why) {
    var br = D.BRANCHES.filter(function (b) { return b[0] === t.br; })[0];
    return '<div class="perk"' + T('<b>' + t.name + '</b> (' + br[1] + ', tier ' + t.tier + '). ' + t.full + '<br>Costs <b>' + U.money(t.cost) + '</b> and <b>' + t.notes + '</b> lab notes.' + (t.req.length ? '<br>Needs: ' + t.req.map(function (r) { return D.TECH_BY[r].name; }).join(', ') : '')) + '><span class="ic">' + t.icon + '</span><div style="flex:1"><b>' + t.name + '</b> <span class="muted">' + br[2] + ' T' + t.tier + '</span><br><span class="muted">' + U.esc(t.full).slice(0, 110) + (t.full.length > 110 ? '…' : '') + '</span></div>' + (Sim.tech(G, t.id) ? '<span class="lv">✓</span>' : '<button class="btn small blue" data-tech="' + t.id + '"' + (why ? ' disabled' : '') + T(why || 'Research it') + '>' + U.money(t.cost) + ' · 📓' + t.notes + '</button>') + '</div>';
  }
  L.tree = function (G) {
    var h = '<h2>🌳 Lab tech tree ' + Help.q('tech') + '</h2><p class="small">📓 Lab notes: <b>' + (G.notes || 0) + '</b> · Cash: <b>' + U.money(G.cash) + '</b>. Each branch has three tiers; a tier needs the one before it.</p><div class="treegrid">';
    D.BRANCHES.forEach(function (b) {
      h += '<div class="treebr"><div class="treehd">' + b[2] + ' ' + b[1] + '</div>' + D.TECH.filter(function (t) { return t.br === b[0]; }).map(function (t) { var got = Sim.tech(G, t.id), why = Sim.techWhy(G, t.id); return '<button class="treenode' + (got ? ' got' : why ? ' locked' : ' ready') + '" data-tech="' + t.id + '"' + (got || why ? ' disabled' : '') + T('<b>' + t.name + '</b>. ' + t.full + '<br>Costs <b>' + U.money(t.cost) + '</b> and <b>' + t.notes + '</b> notes.' + (why && !got ? '<br>' + why : '')) + '>' + t.icon + ' ' + t.name + '<small>' + (got ? '✓ done' : U.money(t.cost) + ' · 📓' + t.notes) + '</small></button>'; }).join('') + '</div>';
    });
    h += '</div><div class="btns"><button class="btn primary" id="tr-x">Close</button></div>';
    var box = UI.modal(h, 'wide'); box.querySelector('#tr-x').onclick = function () { SFX.click(); box._close(); };
    box.querySelectorAll('[data-tech]').forEach(function (b) { b.onclick = function () { if (Sim.research(G, b.getAttribute('data-tech'))) { SFX.good(); U.toast('🔬 Researched ' + D.TECH_BY[b.getAttribute('data-tech')].name, 'good'); box._close(); Game.changed(); L.tree(G); } }; });
  };
  function money(G) {
    var h = '<h3 class="sec">🏦 The lab’s debt</h3><div class="meter">Debt <b>' + U.money(G.debt || 0) + '</b>: interest of <b>' + U.money(Math.round((G.debt || 0) * 0.015)) + '</b> is added to every bill.</div><button class="btn small" id="payDebt"' + (!(G.debt > 0) || G.cash < Math.min(100, G.debt) ? ' disabled' : '') + T('Pay ' + U.money(Math.min(100, G.debt || 0)) + ' off the debt') + '>Pay ' + U.money(Math.min(100, G.debt || 0)) + '</button>';
    h += '<h3 class="sec">🔏 Patents (' + U.money(Sim.PATENT) + ' each)</h3><div class="row">' + D.CAT_KEYS.map(function (c) { var has = G.patents && G.patents[c]; return '<button class="chip' + (has ? ' on' : '') + '" data-patent="' + c + '"' + (has || G.cash < Sim.PATENT ? ' disabled' : '') + T(has ? 'Patented: rivals cannot crash ' + D.CATS[c].name + ' prices.' : 'Patent ' + D.CATS[c].name + ' for ' + U.money(Sim.PATENT) + ': rival slumps stop, repeat sales lose less.') + '>' + D.CATS[c].icon + (has ? ' ✓' : '') + '</button>'; }).join('') + '</div>';
    h += '<h3 class="sec">🌟 Reputation ' + (G.rep || 0) + ' / 3</h3><div class="meter">Better buyers: every sale +8% per level.</div><button class="btn small blue" id="exhibit"' + ((G.rep || 0) >= 3 || G.cash < Sim.exhibitCost(G) ? ' disabled' : '') + T('Hold an exhibition: ' + U.money(Sim.exhibitCost(G))) + '>🖼️ Exhibition (' + U.money(Sim.exhibitCost(G)) + ')</button>';
    h += '<h3 class="sec">🎁 Gifts to the colony</h3>' + D.GIFTS.map(function (g) { return '<div class="perk"' + T(g.tip + ' Costs ' + U.money(g.cost) + '.') + '><span class="ic">' + g.icon + '</span><div style="flex:1"><b>' + g.name + '</b><br><span class="muted">' + g.tip + '</span></div><button class="btn small good" data-gift="' + g.id + '"' + (G.cash < g.cost ? ' disabled' : '') + '>' + U.money(g.cost) + '</button></div>'; }).join('');
    h += '<h3 class="sec">🏗️ Lab upgrades</h3>' + D.UPGRADES.map(function (u) { var own = Sim.has(G, u.id); return '<div class="perk"' + T(u.tip + ' Costs <b>' + U.money(u.cost) + '</b>.') + '><span class="ic">' + u.icon + '</span><div style="flex:1"><b>' + u.name + '</b><br><span class="muted">' + u.tip + '</span></div>' + (own ? '<span class="lv">Owned</span>' : '<button class="btn small blue" data-buy="' + u.id + '"' + (G.cash < u.cost ? ' disabled' : '') + '>' + U.money(u.cost) + '</button>') + '</div>'; }).join('');
    h += '<h3 class="sec">🗝️ Buy the building</h3><div class="meter">Buy the building and the land, and set the tank free. Costs <b>' + U.money(Sim.FREE) + '</b>. This ends the game.</div><button class="btn small" id="freeTank"' + (G.cash < Sim.FREE ? ' disabled' : '') + T('Ends the game: tap twice.') + '>🗝️ Free the tank (' + U.money(Sim.FREE) + ')</button>';
    return h;
  }
  function colony(G) { return UI.colonyHtml(G); }
  L.wire = function (G) {
    var body = $('tabbody'), on = function (sel, fn) { body.querySelectorAll(sel).forEach(function (b) { b.addEventListener('click', function () { if (b.disabled) return; SFX.click(); fn(b); }); }); };
    on('[data-lv]', function (b) { L.view = b.getAttribute('data-lv'); UI.panel(); });
    OutUI.wireSweep(G); var w2 = $('btn-watch2'); if (w2) w2.onclick = function () { OutUI.watchPanel(); };
    on('[data-fam]', function (b) { L.shopFam = b.getAttribute('data-fam'); UI.panel(); });
    on('[data-buy-eq]', function (b) { var k = b.getAttribute('data-buy-eq'); if (Sim.buyEquip(G, k)) { SFX.cash(); U.toast(D.OPTS[k].micon + ' Bought the ' + D.OPTS[k].machine, 'good'); Game.changed(); } });
    on('[data-up]', function (b) { var k = b.getAttribute('data-up'); if (Sim.upEquip(G, k)) { SFX.good(); U.toast('⬆️ ' + D.OPTS[k].machine + ' upgraded', 'good'); Game.changed(); } });
    on('[data-repair]', function (b) { var k = b.getAttribute('data-repair'); Hands.repairGame(G, k, function () { if (Sim.repair(G, k)) { SFX.good(); U.toast('🔧 ' + D.OPTS[k].machine + ' repaired', 'good'); Game.changed(); } }); });
    Hands.wireCare(G);
    on('[data-tech]', function (b) { var id = b.getAttribute('data-tech'); if (Sim.research(G, id)) { SFX.good(); U.toast('🔬 Researched ' + D.TECH_BY[id].name, 'good'); Game.changed(); } });
    on('[data-patent]', function (b) { if (Sim.patent(G, b.getAttribute('data-patent'))) { SFX.cash(); Game.changed(); } });
    on('[data-gift]', function (b) { var id = b.getAttribute('data-gift'); if (Sim.gift(G, id, UI.sel.dist != null ? UI.sel.dist : 0)) { SFX.good(); for (var d = 0; d < 6; d++) World.sparkle(d, [1, 0.8, 0.9]); U.toast('🎁 A gift for the colony', 'good'); Game.changed(); Game.typeLastTape(); } });
    on('[data-buy]', function (b) { Game.buy(b.getAttribute('data-buy')); });
    var t = $('openTree'); if (t) t.onclick = function () { SFX.click(); L.tree(G); };
    var pd = $('payDebt'); if (pd) pd.onclick = function () { if (Sim.payDebt(G)) { SFX.cash(); Game.changed(); } };
    var ex = $('exhibit'); if (ex) ex.onclick = function () { if (Sim.exhibit(G)) { SFX.good(); Game.changed(); } };
    var ft = $('freeTank'); if (ft && !ft.disabled) U.armed(ft, '🗝️ Tap again: free them', function () { if (Sim.freeTank(G)) { Endings.resolve(G); var en = Endings.byId(G.over.ending); G.over.title = en.title; G.over.text = en.scene; Game.changed(); Game.finish(); } });
  };

  /* ---------- Beliefs, legends, families, graveyard (a view in the Log tab) ---------- */
  L.lineage = function (G) {
    var l = Lin.init(G), sees = G.kind === 'tank' || Sim.tech(G, 'sur1') || Sim.has(G, 'instruments'), h = '';
    h += '<h3 class="sec">💭 What this generation believes</h3>' + (l.beliefs.length ? l.beliefs.map(function (b) { return '<div class="logrow good"' + T('Beliefs are inherited: each generation starts from what the last one believed, and changes slowly.') + '>“' + U.esc(b) + '”</div>'; }).join('') : '<div class="muted small">They have not formed beliefs yet.</div>');
    h += '<div class="meter"' + T('Faith: how much they believe the Maker tells the truth. Lies cut it; honest warnings heal it slowly.') + '>🙏 Faith in the Maker: <b>' + (sees ? Math.round(l.faith * 100) + '%' : (l.faith >= 0.7 ? 'high' : l.faith >= 0.4 ? 'wavering' : 'low')) + '</b></div>';
    h += '<div class="meter"' + T('Culture drifts: hard eras make them tough (fewer losses, colder), peaceful eras make them soft (more inventions, weaker defenses).') + '>🪨 Tough <b>' + l.tough.toFixed(1) + '</b> · 🌸 Soft <b>' + l.soft.toFixed(1) + '</b>' + (l.fear > 0.5 ? ' · 😨 Fear <b>' + l.fear.toFixed(1) + '</b>' : '') + (l.sanit > 0.5 ? ' · 🧼 Sanitation <b>' + l.sanit.toFixed(1) + '</b>' : '') + (l.wasting > 0 ? ' · 🥀 Wasting for <b>' + l.wasting + '</b> more cycles' : '') + '</div>';
    h += '<h3 class="sec">📖 Legends</h3>' + (l.legends.length ? l.legends.map(function (x) { var tip = { saved: 'A saved district: its people build bravely for generations (defenses +20%).', abandoned: 'An abandoned district: its descendants lean radical.', great: 'A great invention: they dream bigger (inventions +10%).', mourning: 'A time of mourning, remembered.', gift: 'A gift from the Maker, remembered fondly.' }[x.kind] || ''; return '<div class="logrow invent"' + T(tip) + '><span class="c">Gen ' + x.c + '</span>' + U.esc(x.name) + '</div>'; }).join('') : '<div class="muted small">No legends yet. Great moments become stories.</div>');
    var fams = Object.keys(l.families).map(function (k) { return [k, l.families[k]]; }).sort(function (a, b) { return b[1].deeds - a[1].deeds; });
    h += '<h3 class="sec">🌳 Family lines</h3>' + (fams.length ? fams.slice(0, 8).map(function (f) { var K = Lin.KIND[f[1].kind]; return '<div class="perk"' + T(K.tip) + '><span class="ic">' + K.icon + '</span><div><b>The ' + f[0] + ' ' + K.name + '</b> <span class="muted">' + f[1].deeds + ' deeds since gen ' + f[1].since + '</span><br><span class="muted">' + f[1].members.slice(-4).map(function (m) { return U.esc(m.n) + ' (gen ' + m.c + ')'; }).join(', ') + '</span></div></div>'; }).join('') : '<div class="muted small">Heroes will found family lines.</div>');
    var lost = G.kind === 'tank' ? G.stats.lost : G.lost;
    h += '<h3 class="sec">🪦 The graveyard</h3><div class="meter">' + lost + ' Neoterics rest in the graveyard behind the districts' + (l.sickDead ? ', ' + l.sickDead + ' of them taken by sickness' : '') + '.</div>' + l.stones.slice().reverse().slice(0, 10).map(function (x) { return '<div class="logrow"><span class="c">Gen ' + x.c + '</span>🪦 <b>' + U.esc(x.n) + '</b> · ' + U.esc(x.why) + '</div>'; }).join('');
    return h;
  };

  /* ---------- History: one row per generation ---------- */
  L.history = function (G) {
    var rows = (G.lin && G.lin.hist || []).slice().reverse(), tank = G.kind === 'tank';
    var h = '<h2>🗂️ History</h2><p class="small">Every generation of this game, newest first. A new game starts a fresh history; only the Endings Book carries over.</p><div class="histlist">' +
      (rows.map(function (r) {
        var meters = tank ? '🛡️ ' + r.shield[0] + '→' + r.shield[1] + '% · 👁️ ' + r.susp[0] + '→' + r.susp[1] + '% · 👥 ' + r.pop + (r.elder ? ' · 👑 ' + U.esc(r.elder) : '') : '🛡️ ' + r.shield[0] + '→' + r.shield[1] + '% · 🤝 ' + r.trust[0] + '→' + r.trust[1] + ' · ⚖️ ' + r.loyal + '/' + r.radical + '% · 👥 ' + r.pop + ' · 💰 ' + U.money(r.cash);
        return '<div class="histrow"><div class="histhd">Generation ' + r.c + '</div><div class="small muted">' + meters + '</div>' +
          (r.acts.length ? '<div class="small"><b>You:</b> ' + r.acts.map(U.esc).join('; ') + '</div>' : '') +
          r.lines.map(function (x) { return '<div class="small">' + U.esc(x) + '</div>'; }).join('') +
          (r.tape.length ? '<div class="small tapeline">' + r.tape.map(U.esc).join(' · ') + '</div>' : '') +
          (r.beliefs && r.beliefs.length ? '<div class="small muted">Believed: “' + r.beliefs.map(U.esc).join('”, “') + '”</div>' : '') + '</div>';
      }).join('') || '<p class="muted">Nothing yet. Play a cycle.</p>') + '</div><div class="btns"><button class="btn primary" id="hs-x">Close</button></div>';
    var box = UI.modal(h, 'wide'); box.querySelector('#hs-x').onclick = function () { SFX.click(); box._close(); };
  };

  /* ---------- Endings Book (per profile) ---------- */
  L.book = function (back) {
    var got = Store.prog().endings || {}, all = Endings.ALL, n = all.filter(function (e) { return got[e.id]; }).length;
    var sect = function (title, list) { return '<h3 class="sec">' + title + '</h3><div class="bookgrid">' + list.map(function (e) { var g = got[e.id]; var rk = Endings.RANKS[e.rank]; return g ? '<div class="bookcard"' + T(U.esc(e.scene)) + '><div class="bkic">' + e.icon + '</div><div class="small" style="font-weight:800">' + rk[0] + ' ' + rk[1] + (g.best ? ' · best Legacy ' + g.best + (g.grade ? ' (' + g.grade + ')' : '') : '') + '</div><b>' + U.esc(e.title) + '</b><div class="small">' + U.esc(e.chron) + '</div>' + (e.tape ? '<div class="small tapeline">“' + U.esc(e.tape) + '”</div>' : '') + '<div class="small muted">Found ' + new Date(g.at).toLocaleDateString() + (g.gen ? ', gen ' + g.gen : '') + '</div></div>' : '<div class="bookcard locked"' + T('A riddle: ' + U.esc(e.riddle)) + '><div class="bkic">❔</div><div class="small">' + rk[0] + ' ' + rk[1] + '</div><b>???</b><div class="small muted">' + U.esc(e.riddle) + '</div></div>'; }).join('') + '</div>'; };
    var h = '<h2>📕 Endings Book ' + Help.q('endings') + '</h2><p class="small">' + Store.cur().av + ' <b>' + U.esc(Store.cur().name) + '</b> has found <b>' + n + ' / ' + all.length + '</b> endings. Endings are never chosen: they follow from how you play.</p>' + sect('🧪 As the Maker', Endings.MAKER) + sect('🐜 As the Neoterics', Endings.TANK) + '<div class="btns"><button class="btn" id="bk-x">Back</button></div>';
    var m = $('menu'); m.innerHTML = '<div class="mbox wide">' + h + '</div>'; m.classList.remove('hidden');
    m.querySelector('#bk-x').onclick = function () { SFX.click(); (back || Menu.main)(); };
  };
  return L;
})();
