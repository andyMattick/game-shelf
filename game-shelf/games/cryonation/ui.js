/* CryoNation's screen: the stack (cn-art.js), the layer cards, the panel (Layer, Worms, ANGEL, Feed), time controls,
 * modals (one at a time, queued), the encounters, the first-time intro and tour, saving and the shelf hooks.
 * The UI only reads the state and sends actions through CN.apply; lifecycle readings come from CN.view only. */
(function (G) {
  'use strict';
  const CN = G.CN, D = G.CN_DATA, Art = G.CNArt, Snd = G.CNSound, GS = G.GameSave;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = new URLSearchParams(location.search);
  const SPEEDS = [{ k: 'slow', label: 'Slow' }, { k: 'normal', label: 'Normal' }, { k: 'fast', label: 'Fast' }];
  const TEST = qs.get('test') === '1';
  const U = G.__cn = { st: null, speed: 1, running: false, acc: 0, sel: 'warrens', tab: 'layer', mq: [], modal: null, lastFeed: 0, flash: {}, strike: 0, deploy: null, authTarget: 'warrens', sheet: false, ended: false, tickerUntil: 0, wasRunning: false, test: TEST, secs: null };
  const STAGE_NAMES = CN.STAGES, SHORT = ['', 'Seeding', 'Consolidation', 'Strain', 'Fracture', 'Collapse/Reform'];
  const onShelf = /\/games\//.test(location.pathname);

  // ---------- small helpers ----------
  const me = () => U.st.civs[U.st.player];
  const civName = id => U.st.civs[id].name;
  const docOf = id => CN.doc(U.st, id);
  const rk = v => v >= 50 ? 'Allied' : v >= 20 ? 'Friendly' : v > -20 ? 'Wary' : v > -45 ? 'Hostile' : 'At breaking point';
  const costTxt = c => Object.keys(c || {}).filter(k => c[k]).map(k => `${c[k]} ${D.resources.kinds[k].short.toLowerCase()}`).join(', ') || 'free';
  const secsPerCycle = () => U.secs || D.tuning.campaign.secondsPerCycle[SPEEDS[U.speed].k];
  const TINY = ['', 'Seeding', 'Consol.', 'Strain', 'Fracture', 'End'];
  function stageRange(r, tiny) { const S = tiny ? TINY : SHORT, a = S[r.stageLo], b = S[Math.min(5, r.stageHi)]; return a === b ? a : a + (tiny ? '–' : ' to ') + b; }

  // ---------- layout and drawing ----------
  const cv = $('cv'), g = cv.getContext('2d');
  let L = null, dpr = 1;
  function resize() {
    const r = $('stage').getBoundingClientRect(); dpr = Math.min(2, G.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    L = Art.layout(Math.round(r.width), Math.round(r.height), Math.max(0.12, 56 / Math.max(1, r.height)));
    placeCards();
  }
  function worldKey() {
    const st = U.st, ob = st.overbuild, nodes = {};
    for (const id of CN.ORDER) for (const n of st.civs[id].nodes) nodes[n.id] = n.alive;
    return { nodes, glassed: !!ob.struck, glassX: 0.38, terrLost: !!ob.struck, shaft: Object.keys(st.shafts).length > 0 };
  }
  function frameState(time) {
    const st = U.st, civs = {};
    for (const id of CN.ORDER) {
      const c = st.civs[id], s = c.schism;
      civs[id] = { dosed: !!(c.dose && c.dose.until > st.t), schism: c.stage === 4, rung: st.angel.rung[id], flash: U.flash[id] || 0,
        colors: s ? [docOf(s.parent).color, s.reform.leaning ? docOf(s.reform.leaning).color : '#e8e2d0'] : null };
    }
    const sparks = st.conflicts.filter(k => !k.end && !CN.angel.activeTsp(st, 'conflict-delay', k.a)).map(k => ({ a: k.a, b: k.b }));
    const refugees = [];
    for (const id of CN.ORDER) { const c = st.civs[id]; if (c.refugees > 0.3 && L) { const b = L.bands[id]; for (let i = 0; i < Math.min(4, Math.ceil(c.refugees)); i++) refugees.push({ y0: b.y - 30, y1: b.y + b.h * 0.6, o: i * 0.27 + id.length * 0.1 }); } }
    const ob = st.overbuild, terra = ob.struck ? 0.4 : ob.announced ? Math.min(1, (st.t - ob.announceAt) / (ob.strikeAt - ob.announceAt)) : 0;
    return { time, world: worldKey(), civs, selected: U.sel, sparks, refugees, terra, strike: U.strike };
  }
  let lastT = 0;
  function loop(ts) {
    const dt = Math.min(250, ts - (lastT || ts)); lastT = ts;
    if (U.st && !U.ended) {
      if (U.running && !U.modal && !coachOn()) {
        U.acc += dt;
        const need = secsPerCycle() * 1000;
        if (U.acc >= need) { U.acc = 0; tick(); }
        $('cycBar').firstChild.style.width = Math.round(100 * U.acc / need) + '%';
      }
      for (const k of Object.keys(U.flash)) U.flash[k] = Math.max(0, U.flash[k] - dt / 900);
      U.strike = Math.max(0, U.strike - dt / 1600);
      if (L && L.W > 0) { Art.dpr = dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); Art.frame(g, L, frameState(ts / 1000)); }
      if (U.tickerUntil && ts > U.tickerUntil) { $('ticker').style.display = 'none'; U.tickerUntil = 0; }
    } else if (!U.st || $('title').style.display !== 'none') drawTitle(ts / 1000);
    requestAnimationFrame(loop);
  }

  // ---------- the title screen (the same stack, seen from further back) ----------
  const tcv = $('titleCv'), tg = tcv.getContext('2d');
  let TL = null;
  const titleWorld = { nodes: {}, glassed: false, glassX: 0.38, terrLost: false, shaft: false };
  function drawTitle(time) {
    if ($('title').style.display === 'none') return;
    const r = tcv.getBoundingClientRect(), d = Math.min(2, G.devicePixelRatio || 1);
    if (!TL || TL.W !== Math.round(r.width) || TL.H !== Math.round(r.height)) { tcv.width = r.width * d; tcv.height = r.height * d; TL = Art.layout(Math.round(r.width), Math.round(r.height), 0.3); }
    tg.setTransform(d, 0, 0, d, 0, 0); Art.dpr = d;
    Art.frame(tg, TL, { time, world: titleWorld, civs: { warrens: { schism: Math.floor(time / 9) % 3 === 2 }, abyss: {}, crown: {}, midsole: { dosed: true } }, selected: null, sparks: [], refugees: [{ y0: TL.bands.midsole.y, y1: TL.bands.warrens.y + 30, o: 0 }, { y0: TL.bands.warrens.y, y1: TL.bands.abyss.y + 20, o: 0.5 }], terra: 0.2 + 0.1 * Math.sin(time * 0.1), strike: 0 });
  }

  // ---------- the cycle ----------
  function tick() {
    U.st = CN.apply(U.st, U.st.player, { type: 'tick' });
    Snd.play('tick');
    afterChange();
    if (U.st.over) endSession();
  }
  function act(a) {
    const s2 = CN.apply(U.st, U.st.player, a);
    if (s2.lastRefused) { toast('Not yet: ' + s2.lastRefused.why.join('; ')); return false; }
    U.st = s2; Snd.play(a.type === 'synthesize' || a.type === 'deploy' ? 'worm' : 'tap');
    afterChange(); saveNow();
    return true;
  }
  U.act = act; U.tick = tick;
  function afterChange() {
    const st = U.st;
    for (const f of st.fxq) {
      if (f.civ) U.flash[f.civ] = f.fx === 'revival' || f.fx === 'core' ? 1 : f.fx === 'stage' ? 0.6 : 0.4;
      if (f.fx === 'overbuild') { U.strike = 1; Snd.play('over'); }
    }
    const fresh = st.feed.filter(f => f.n > U.lastFeed);
    if (fresh.length) U.lastFeed = fresh[fresh.length - 1].n;
    for (const f of fresh) route(f);
    renderAll();
  }
  // every new line goes to the ticker; the ones that need a decision or a pause open a card (one at a time)
  function route(f) {
    const st = U.st;
    if (f.kind === 'tsp') { queue({ kind: 'declassify', record: f.record }); Snd.play('reveal'); return; }
    if (f.kind === 'encounter' && f.encounter && CN.narrative.pending(st, f.encounter)) { queue({ kind: 'encounter', enc: f.encounter }); return; }
    if (f.kind === 'overbuild') { queue({ kind: 'text', cls: 'over', title: f.text.indexOf('published') >= 0 ? 'The terraformers have published a schedule' : f.text.indexOf('Sectors confirmed') === 0 ? 'Sectors confirmed' : 'The Overbuild', text: f.text }); Snd.play('over'); return; }
    if (f.kind === 'schism' && f.big) { queue({ kind: 'text', cls: '', title: f.derived ? 'A Derived Construct' : 'Schism', text: f.text, civ: f.civ }); Snd.play('schism'); return; }
    if (f.kind === 'angel' && f.big && f.civ === st.player) { queue({ kind: 'text', cls: 'angel', title: 'ANGEL', text: f.text }); Snd.play('angel'); return; }
    if (f.kind === 'angel') Snd.play('angel');
    if (f.big || f.kind === 'angel' || f.kind === 'world' || f.kind === 'worm' || f.offer) ticker(f);
  }
  function ticker(f) {
    const t = $('ticker'); t.className = f.kind === 'angel' ? 'angel' : f.kind === 'overbuild' ? 'over' : '';
    t.innerHTML = (f.kind === 'angel' ? '<b>ANGEL:</b> ' : '') + esc(f.text); t.style.display = '-webkit-box'; if (L) t.style.maxHeight = Math.max(30, L.sky + 18) + 'px';
    U.tickerUntil = performance.now() + 7000;
  }
  $('ticker').onclick = () => { setTab('feed'); openSheet(true); };

  // ---------- rendering ----------
  function renderAll() { renderTop(); renderCards(); renderPanel(); renderAdvice(); }
  function renderTop() {
    const st = U.st, m = me();
    $('cycT').textContent = 'Cycle ' + st.t; const ob0 = st.overbuild; $('cycS').textContent = ob0.announced && !ob0.struck ? 'Overbuild in ' + (ob0.strikeAt - st.t) : 'of ' + st.cycles; $('cycS').style.color = ob0.announced && !ob0.struck ? '#9adbe2' : '';
    const inc = m.income, need = { heat: CN.need(m, 'heat'), raw: CN.need(m, 'raw'), credit: 0 };
    $('stocks').innerHTML = ['raw', 'heat', 'credit'].map(k => {
      const d = Math.round(inc[k] - need[k]), dt = st.t === 0 ? '' : ` ${d >= 0 ? '+' : ''}${d}`;
      return `<div class="stock" title="${esc(D.resources.kinds[k].name)}"><b>${Math.floor(m.stock[k])}</b><small class="${st.t && d < 0 ? 'neg' : st.t && d > 0 ? 'pos' : ''}">${esc(D.resources.kinds[k].short)}${dt}</small></div>`;
    }).join('');
    for (const b of $('speed').querySelectorAll('[data-sp]')) b.classList.toggle('on', U.running && +b.dataset.sp === U.speed);
    $('spPause').classList.toggle('on', !U.running);
    const ob = st.overbuild, chip = $('obChip');
    chip.style.display = 'none'; void ob;
  }
  function cardHTML(id) {
    const st = U.st, c = st.civs[id], r = CN.reading(st, id), d = docOf(c.doctrine), rung = st.angel.rung[id];
    const masked = false; // the player never learns from the card that a reading is masked: that is the point
    const bad = [];
    if (st.conflicts.some(k => !k.end && (k.a === id || k.b === id) && !CN.angel.activeTsp(st, 'conflict-delay', k.a))) bad.push('<span class="bdg red">Conflict</span>');
    if (c.stage >= 4 && r.stageLo >= 4) bad.push('<span class="bdg">Schism</span>');
    if (rung > 0) bad.push(`<span class="bdg white" title="ANGEL's Escalation Ladder">A${rung}</span>`);
    if (id === st.player) bad.unshift('<span class="bdg teal">You</span>');
    const pct = x => (Math.max(0, Math.min(5, x - 1)) / 5 * 100).toFixed(1);
    return `<div class="r1"><span class="nm">${esc(c.name)}</span><span class="ly">Layer ${c.layer}</span><span class="bd">${bad.join('')}</span></div>
      <div class="dc"><i class="dot" style="background:${d.color}"></i><span class="dn">${esc(d.name)}</span><span class="pp">· ${Math.round(c.pop)}k</span></div>
      <div class="rd"><div class="rbar${masked ? ' masked' : ''}"><span></span><span></span><span></span><span></span><span></span><i class="band" style="left:${pct(r.lo)}%;width:${Math.max(2, pct(r.hi) - pct(r.lo))}%"></i><i class="est" style="left:${pct(r.est)}%"></i></div><span class="rtxt">${esc(stageRange(r, L && L.W < 500))}</span></div>`;
  }
  function placeCards() {
    if (!L || !U.st) return;
    const box = $('cards');
    for (const id of CN.ORDER) {
      let el = document.getElementById('card-' + id);
      if (!el) { el = document.createElement('div'); el.id = 'card-' + id; el.className = 'card'; el.onclick = () => showCard(id); box.appendChild(el); }
      const b = L.bands[id], w = Math.min(Math.round(L.W * (L.W < 500 ? 0.6 : 0.42)), 330);
      el.style.top = (b.y + 4) + 'px'; el.style.maxHeight = (b.h - 9) + 'px'; el.style.height = ''; el.style.width = w + 'px';
      el.classList.toggle('compact', b.h < (L.W < 500 ? 92 : 76));
    }
  }
  function renderCards() {
    placeCards();
    for (const id of CN.ORDER) { const el = $('card-' + id); if (!el) continue; el.innerHTML = cardHTML(id); el.classList.toggle('sel', U.sel === id); }
  }
  // a tap on a layer's card opens its info card in the panel (and the sheet on a phone)
  function showCard(id) { select(id, true); if (innerWidth <= 700 && innerHeight > innerWidth) openSheet(true); }
  function select(id, fromTap) { U.sel = id; setTab('layer'); renderCards(); if (fromTap) Snd.play('tap'); }

  // ---------- the panel ----------
  function setTab(t) { U.tab = t; for (const b of $('tabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === t); renderPanel(true); }
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (!b || b.id === 'sheetBtn') return; setTab(b.dataset.tab); openSheet(true); Snd.play('tap'); };
  function openSheet(open) { U.sheet = open; $('panel').classList.toggle('open', open); $('sheetBtn').textContent = open ? '▾' : '▴'; }
  $('sheetBtn').onclick = () => openSheet(!U.sheet);
  function renderPanel(reset) {
    if (!U.st) return;
    const body = $('pbody'), y = body.scrollTop;
    body.innerHTML = U.tab === 'layer' ? layerTab() : U.tab === 'bay' ? bayTab() : U.tab === 'angel' ? angelTab() : feedTab();
    if (!reset) body.scrollTop = y; else body.scrollTop = 0;
    wire(body);
    const unread = U.st.angel.tsp.some(r => r.revealed && !r.read);
    $('tabs').querySelector('[data-tab="angel"]').innerHTML = 'ANGEL' + (unread ? '<span class="pip"></span>' : '');
  }
  // an action button: what it does, what it costs, and, when it can't be done yet, the checklist of why not
  function actBtn(a, label, desc, cls) {
    const chk = CN.can(U.st, a), cost = CN.costOf(U.st, a);
    return `<button class="btn act ${cls || ''}" data-a='${esc(JSON.stringify(a))}' ${chk.ok ? '' : 'disabled'}><span class="t">${esc(label)}</span><span class="c">${esc(desc)}${Object.keys(cost).length ? ' · ' + esc(costTxt(cost)) : ''}</span>${chk.ok ? '' : `<span class="why">Needs: ${esc(chk.why.join('; '))}</span>`}</button>`;
  }
  function wire(root) {
    for (const b of root.querySelectorAll('[data-a]')) b.onclick = () => act(JSON.parse(b.dataset.a));
    for (const b of root.querySelectorAll('[data-sel]')) b.onclick = () => { U[b.dataset.k] = b.dataset.sel; renderPanel(); };
    for (const b of root.querySelectorAll('[data-deploy]')) b.onclick = () => { U.deploy = U.deploy === +b.dataset.deploy ? null : +b.dataset.deploy; U.depTarget = U.depTarget || 'warrens'; U.depMode = U.depMode || 'implant'; renderPanel(); };
    for (const b of root.querySelectorAll('[data-rec]')) b.onclick = () => queue({ kind: 'declassify', record: +b.dataset.rec, again: true });
    for (const b of root.querySelectorAll('[data-go]')) b.onclick = () => { const k = b.dataset.go; if (k === 'export') exportLog(); if (k === 'bay') U.goBay(U.sel); };
  }
  function intentsOf(id) {
    // what each layer is likely to do next, from what the Midsole can see (the bible's NPC motives, in words)
    const st = U.st, c = st.civs[id], r = CN.reading(st, id), out = [];
    if (id === 'crown') { out.push('Collect the Depth Tax; nothing else moves without it.'); if (CN.reading(st, 'warrens').est > 2.8) out.push('Rewrite agitators in the deep layers, one at a time.'); if (st.overbuild.announced && !st.overbuild.struck) out.push('Sell surface holdings while it can.'); }
    if (id === 'warrens') { if (c.scarcity > 0.15) out.push('Slow the shifts when they are hungry.'); out.push('Meet the quota while the creed holds.'); if (r.est > 3.4) out.push('Split, if the strain keeps rising.'); }
    if (id === 'abyss') { if (c.scarcity > 0.3) out.push('Take heat from whoever is closest.'); out.push('Drift toward whatever creed reaches it.'); }
    for (const k of st.conflicts) if (!k.end && k.aggressor === id && !CN.angel.activeTsp(st, 'conflict-delay', k.a)) out.push('Keep fighting ' + civName(k.a === id ? k.b : k.a) + '.');
    return out;
  }
  function readingBlock(id) {
    const st = U.st, r = CN.reading(st, id), c = st.civs[id];
    const pct = x => (Math.max(0, Math.min(5, x - 1)) / 5 * 100).toFixed(1);
    return `<div class="sec"><h3>Where their belief is</h3>
      <div class="rd"><div class="rbar"><span></span><span></span><span></span><span></span><span></span><i class="band" style="left:${pct(r.lo)}%;width:${Math.max(2, pct(r.hi) - pct(r.lo))}%"></i><i class="est" style="left:${pct(r.est)}%"></i></div></div>
      <p class="small muted" style="display:flex;justify-content:space-between"><span>Seeding</span><span>Consolidation</span><span>Strain</span><span>Fracture</span><span>End</span></p>
      <p><b>${esc(stageRange(r))}</b>, ${r.conf}% sure. ${id === st.player ? 'Your own clerks report this.' : `ANGEL's knowledge here: ${esc(r.tierLabel.toLowerCase())}${r.lagCycles ? `, ${r.lagCycles} cycle${r.lagCycles > 1 ? 's' : ''} old` : ''}.`}${r.surveyed ? ' Your agents are reading them too.' : ''}${r.dosed ? ' A Threadworm dose is flattening the signs.' : ''}</p>
      <p class="small muted">Dissent heard: ${r.dissent} of 100. ${c.schism && r.stageLo >= 4 ? '' : 'Schism signs stay quiet until Strain.'}</p></div>`;
  }
  function layerTab() {
    const st = U.st, id = U.sel, c = st.civs[id], d = docOf(c.doctrine), isMe = id === st.player;
    const cd = D.layers.civs.find(x => x.id === id);
    let h = `<div class="sec"><h3>${esc(c.name)} <span class="muted small">Layer ${c.layer}${isMe ? ', you' : ''}</span></h3><p class="small muted">${esc(cd.conditions)}. ${esc(cd.role)}.</p>
      <p><i class="dot" style="display:inline-block;background:${d.color}"></i> <b>${esc(d.name)}</b>: ${esc(d.vector.toLowerCase())}. Immutability ${d.immutability} of 10.${d.derived ? ` Lineage ${esc(d.lineageTag)}. ${esc(d.novel[0].name)}: ${esc(d.novel[0].text)}` : ''}</p>
      <p class="creed">"${esc(d.creed)}"</p></div>`;
    h += readingBlock(id);
    // people and goods
    h += `<div class="sec"><div class="kv"><span>Awake</span><span>${Math.round(c.pop)} thousand (room for ${Math.round(c.cap)})</span><span>Next revival</span><span>${c.revivalIn} cycle${c.revivalIn === 1 ? '' : 's'}${c.frozenUntil > st.t || st.angel.rung[id] >= 4 ? ' (frozen by ANGEL)' : ''}</span>
      <span>Heat</span><span>${c.scarcity > 0.25 ? 'Short: people are going hungry' : c.scarcity > 0.05 ? 'Tight' : 'Enough'}</span><span>ANGEL on them</span><span>${esc(D.angel.ladder.rungs[st.angel.rung[id]].name)}</span>
      <span>Works</span><span>${c.nodes.map(n => esc(n.name) + (n.alive ? '' : ' (under glass)')).join(', ')}</span></div></div>`;
    if (c.schism && CN.reading(st, id).stageLo >= 4) {
      const s = c.schism, tot = s.orthodoxy.strength + s.reform.strength;
      h += `<div class="sec"><h3>The schism</h3><p class="small">${esc(s.orthodoxy.name)} hold the old creed. ${esc(s.reform.name)} want ${s.reform.leaning ? 'something closer to ' + esc(docOf(s.reform.leaning).name) : 'a new one'}. Fighting for ${st.t - s.start} cycles. Nobody can stop it now.</p>
        <div class="relrow"><span>Old creed</span><div class="meter"><i style="left:0;width:${(100 * s.orthodoxy.strength / tot).toFixed(0)}%;background:${docOf(s.parent).color}"></i></div><span>${Math.round(100 * s.orthodoxy.strength / tot)}%</span></div>
        <div class="relrow"><span>Reformers</span><div class="meter"><i style="left:0;width:${(100 * s.reform.strength / tot).toFixed(0)}%;background:#e8e2d0"></i></div><span>${Math.round(100 * s.reform.strength / tot)}%</span></div></div>`;
    }
    // relations
    const rows = CN.ORDER.filter(x => x !== id).map(x => { const v = CN.rel(st, id, x); return `<div class="relrow"><span>${esc(civName(x))}${x === st.player ? ' (you)' : ''}</span><div class="relbar"><i style="${v >= 0 ? `left:50%;width:${v / 2}%;background:var(--teal)` : `left:${50 + v / 2}%;width:${-v / 2}%;background:var(--bad)`}"></i></div><span class="small">${esc(rk(v))}</span></div>`; }).join('');
    h += `<div class="sec"><h3>Relations</h3>${rows}</div>`;
    if (!isMe) { const intents = intentsOf(id); if (intents.length) h += `<div class="sec"><h3>What they seem to want next</h3>${intents.map(x => `<p class="small">· ${esc(x)}</p>`).join('')}</div>`; }
    // actions
    const A = D.actions.list, pk = CN.pairKey(st.player, id);
    let acts = '';
    if (!isMe) {
      acts += actBtn({ type: 'envoy', target: id }, A.envoy.name, A.envoy.text);
      acts += st.pacts.indexOf(pk) >= 0 ? actBtn({ type: 'endPact', target: id }, A.endPact.name, A.endPact.text) : actBtn({ type: 'pact', target: id }, A.pact.name, A.pact.text);
      acts += actBtn({ type: 'aid', target: id }, A.aid.name, A.aid.text);
      acts += actBtn({ type: 'survey', target: id }, A.survey.name, A.survey.text);
      acts += actBtn({ type: 'embargo', target: id }, c.embargoed ? 'Lift the embargo' : A.embargo.name, c.embargoed ? 'Let goods move again.' : A.embargo.text, 'warn');
      if (st.pacts.indexOf(pk) >= 0) acts += actBtn({ type: 'squeeze', target: id }, A.squeeze.name, A.squeeze.text, 'warn');
      if (c.schism && CN.reading(st, id).stageLo >= 4) { acts += actBtn({ type: 'backFaction', target: id, side: 'orthodoxy' }, 'Back the old creed', A.backFaction.text); acts += actBtn({ type: 'backFaction', target: id, side: 'reform' }, 'Back the reformers', A.backFaction.text); }
      for (const k of st.conflicts) if (!k.end && (k.a === id || k.b === id) && k.a !== st.player && k.b !== st.player && !CN.angel.activeTsp(st, 'conflict-delay', k.a)) acts += actBtn({ type: 'mediate', conflict: k.id }, `${A.mediate.name}: ${civName(k.a)} and ${civName(k.b)}`, A.mediate.text);
      if (id === 'crown') { const off = CN.liveOffer(st); for (const n of c.nodes) if (n.surface && n.alive) acts += actBtn({ type: 'invest', node: n.id }, `Buy a share in the ${n.name}`, (off ? 'The Crown is selling cheap. ' : '') + A.invest.text); }
    } else {
      const m = c;
      h += `<div class="sec"><h3>What is straining your people</h3>${Object.keys(m.stressParts || {}).filter(k => m.stressParts[k] > 0.05).map(k => `<p class="small">· ${esc({ scarcity: 'Heat is short', contact: 'Contact with creeds that clash with yours', policy: 'An ANGEL policy that contradicts itself', relic: 'Something from the Relic Hive', conflict: 'Fighting', refugees: 'People crossing in from other layers', sovereign: 'Someone nobody wrote', residual: 'A quiet old sect', shock: 'People in Doctrine Shock' }[k] || k)}</p>`).join('') || '<p class="small muted">Nothing much. Enjoy it.</p>'}</div>`;
      if (st.me.holdings.length) h += `<div class="sec"><h3>Your surface holdings</h3>${st.me.holdings.map(x => `<p class="small">· A share in the ${esc(st.civs[x.civ].nodes.find(n => n.id === x.node).name)} (bought at cycle ${x.t})</p>`).join('')}</div>`;
      acts += actBtn({ type: 'reclassify', on: !st.me.reclassify }, st.me.reclassify ? 'Stop reclassifying' : A.reclassify.name, st.me.reclassify ? 'Book honestly again.' : A.reclassify.text, st.me.reclassify ? '' : 'warn');
    }
    for (const r of D.overbuild.relics) if (r.where === id && st.relics[r.id] !== st.player) acts += actBtn({ type: 'salvage', relic: r.id }, `${A.salvage.name}: ${r.name}`, A.salvage.text);
    const live = st.me.worms.filter(w => !w.spent && w.expires >= st.t);
    if (live.length && !isMe) acts += `<button class="btn act" data-go="bay"><span class="t">Use a worm on ${esc(c.name)}</span><span class="c">${live.length} live batch${live.length > 1 ? 'es' : ''} in the Synthesis Bay</span></button>`;
    h += `<div class="sec"><h3>${isMe ? 'Your books' : 'What you can do'}</h3><div class="acts">${acts}</div></div>`;
    return h;
  }
  U.goBay = id => { U.depTarget = id; setTab('bay'); };
  function bayTab() {
    const st = U.st, W = D.worms.list, h = [];
    h.push(`<div class="sec"><h3>The Synthesis Bay</h3><p class="small">Worms change belief from the inside. Threadworm is authorized. Barrowworm and Coreworm need ANGEL's leave, for one target, for ${D.angel.authorization.lasts} cycles. Making them without it is the most-prosecuted act in the stack.</p></div>`);
    // live batches first: they spoil
    const live = st.me.worms.filter(w => !w.spent && w.expires >= st.t);
    if (live.length) {
      h.push('<div class="sec"><h3>Live batches</h3>');
      for (const w of live) {
        const def = W[w.type], left = w.expires - st.t;
        h.push(`<div class="worm"><h4>${esc(def.name)}${w.authorized ? '' : ' <span class="bdg red">unauthorized</span>'}</h4><p class="small">${left === 0 ? 'Spoils at the end of this cycle.' : `Spoils in ${left} cycle${left > 1 ? 's' : ''}.`} ${w.type === 'core' ? 'Goes into a layer\'s cryo-fluid; rewrites the next revival cohort if one thaws in time.' : ''}</p>
          <button class="btn small" data-deploy="${w.id}">${U.deploy === w.id ? 'Cancel' : 'Deploy…'}</button>`);
        if (U.deploy === w.id) {
          const tg = U.depTarget || 'warrens';
          h.push(`<div class="seg">${CN.ORDER.filter(x => x !== st.player || w.type === 'thread').map(x => `<button class="btn small${tg === x ? ' on' : ''}" data-k="depTarget" data-sel="${x}">${esc(civName(x))}</button>`).join('')}</div>`);
          if (w.type === 'core') h.push(`<p class="small">${esc(civName(tg))}: next revival in ${st.civs[tg].revivalIn} cycle${st.civs[tg].revivalIn === 1 ? '' : 's'}; this batch lasts ${w.expires - st.t} more.</p>`);
          if (w.type === 'barrow') {
            const modes = [['implant', 'Implant your creed in one person'], ['erase', 'Erase a grievance against you']];
            if (st.civs[tg].schism && CN.reading(st, tg).stageLo >= 4) modes.push(['back-reform', 'Implant a leader for the reformers'], ['back-orthodoxy', 'Implant a leader for the old creed']);
            h.push(`<div class="seg">${modes.map(([k, l]) => `<button class="btn small${U.depMode === k ? ' on' : ''}" data-k="depMode" data-sel="${k}">${esc(l)}</button>`).join('')}</div>`);
          }
          h.push(actBtn({ type: 'deploy', item: w.id, target: tg, mode: w.type === 'barrow' ? U.depMode : undefined, doctrine: me().doctrine }, `Release on ${civName(tg)}`, W[w.type].delivery, 'go'));
        }
        h.push('</div>');
      }
      h.push('</div>');
    }
    h.push(`<div class="sec"><h3>Ask ANGEL</h3><p class="small">Target:</p><div class="seg">${CN.ORDER.filter(x => x !== st.player).map(x => `<button class="btn small${U.authTarget === x ? ' on' : ''}" data-k="authTarget" data-sel="${x}">${esc(civName(x))}</button>`).join('')}</div>`);
    for (const k of ['barrow', 'core']) {
      const a = st.me.auth[k];
      h.push(a && a.until >= st.t ? `<p class="small">✓ ${esc(W[k].name)} authorized on ${esc(civName(a.target))} until cycle ${a.until}.</p>` : actBtn({ type: 'requestAuth', worm: k, target: U.authTarget }, `Ask to make ${W[k].name}`, `for ${civName(U.authTarget)}`));
    }
    if (st.lastAuth && st.t - st.lastAuth.t < 6) h.push(`<p class="small">Last answer: <b>${st.lastAuth.granted ? 'granted' : 'denied'}</b>${st.lastAuth.granted ? '' : ': ' + esc(st.lastAuth.why)}.</p>`);
    h.push('</div><div class="sec"><h3>Make a batch</h3>');
    for (const k of D.worms.order) {
      const w = W[k];
      if (w.stub) { h.push(`<div class="worm"><h4 class="stub">${esc(w.name)}</h4><p class="small muted">${esc(w.effect)} Not in this slice.</p></div>`); continue; }
      const auth = CN.worms.authorized(st, k);
      h.push(`<div class="worm"><h4>${esc(w.name)}</h4><p class="small">${esc(w.delivery)}. ${esc(w.effect)} Risk: ${esc(w.risk.toLowerCase())}. Viability: ${w.window === 'revival' ? `a revival within ${w.maxWait} cycles` : w.window + ' cycle' + (w.window > 1 ? 's' : '')}.</p>
        ${actBtn({ type: 'synthesize', worm: k }, auth ? `Synthesize ${w.name}` : `Synthesize ${w.name} without leave`, auth ? 'authorized' : 'ANGEL will escalate against you', auth ? '' : 'warn')}</div>`);
    }
    h.push('</div>');
    h.push(`<div class="sec"><h3>Terraformer Relics</h3>${D.overbuild.relics.map(r => `<p class="small">· ${esc(r.name)}, in ${esc(civName(r.where))}: ${st.relics[r.id] ? 'held by ' + esc(civName(st.relics[r.id])) : 'nobody holds it'}.</p>`).join('')}<p class="small muted">A relic raises output, and draws the Overbuild toward its holder. All of them in one place brings the surface down.</p></div>`);
    return h.join('');
  }
  function angelTab() {
    const st = U.st, R = D.angel.ladder.rungs;
    let h = `<div class="sec"><h3>ANGEL</h3><p class="small">It decides who wakes, who eats and what they believe. It follows six rules it cannot fully see. It may hold things back from you, and tell you later.</p></div>`;
    h += `<div class="sec"><h3>The Escalation Ladder</h3>${CN.ORDER.map(id => `<div class="lrow"><span>${esc(civName(id))}</span><span class="ladder">${[1, 2, 3, 4, 5].map(n => `<i class="${st.angel.rung[id] >= n ? 'on' + (n >= 4 ? ' hot' : '') : ''}"></i>`).join('')}</span><span class="small muted">${esc(R[st.angel.rung[id]].name)}</span></div>`).join('')}<p class="small muted">Warning, embargo, Threadworm dose, revival freeze, interdiction. One rung at a time, never skipped.</p></div>`;
    const recs = st.angel.tsp.filter(r => r.revealed).slice().reverse();
    h += `<div class="sec"><h3>Declassified</h3>${recs.length ? recs.map(r => `<div class="rec" data-rec="${r.id}"><b>Cycle ${r.t}:</b> "${esc(r.shown)}"<br><span class="small muted">Tap to read what was true${r.decisions.length ? ', and what you did meanwhile' : ''}.</span></div>`).join('') : '<p class="small muted">Nothing yet.</p>'}</div>`;
    const lines = st.feed.filter(f => f.kind === 'angel').slice(-8).reverse();
    h += `<div class="sec"><h3>On the channel</h3><div class="feed">${lines.map(f => `<div class="fl angel"><small>${f.t}</small>${esc(f.text)}</div>`).join('') || '<p class="small muted">Quiet.</p>'}</div></div>`;
    h += `<div class="sec"><h3>The six rules</h3>${D.angel.rules.map((r, i) => `<p class="small"><b>${i + 1}. ${esc(r.name)}.</b> ${esc(r.text)}</p>`).join('')}</div>`;
    h += `<div class="sec"><button class="btn small" data-go="export">Export ANGEL's decision log (JSON)</button><p class="small muted">For playtest debriefs: every decision ANGEL took this session, and why.</p></div>`;
    return h;
  }
  function feedTab() {
    const fs = U.st.feed.slice(-80).reverse();
    return `<div class="feed">${fs.map(f => `<div class="fl ${f.kind}"><small>${f.t}</small>${f.kind === 'tsp' ? 'ANGEL declassified a record. (See the ANGEL tab.)' : esc(f.text)}</div>`).join('')}</div>`;
  }
  // 💡 what to do next
  function advice() {
    const st = U.st, m = me(), ob = st.overbuild;
    for (const k of ['doublewrit', 'sovereign']) if (CN.narrative.pending(st, k)) return 'Someone is waiting to see you.';
    const live = st.me.worms.filter(w => !w.spent && w.expires >= st.t);
    if (live.length) { const w = live[0]; return `Your ${D.worms.list[w.type].name} batch spoils ${w.expires === st.t ? 'at the end of this cycle' : 'in ' + (w.expires - st.t) + ' cycles'}. Deploy it from the Worms tab.`; }
    if (ob.announced && !ob.struck) return `The Overbuild lands in ${ob.strikeAt - st.t} cycles${ob.revealed ? '' : ', and ANGEL has not said where'}. Where are your holdings?`;
    if (m.scarcity > 0.08 && st.pacts.length < 2) return 'Your heat is short. A trade pact with the Crown or the Warrens would help.';
    const w = CN.reading(st, 'warrens');
    if (st.civs.warrens.schism && w.stageLo >= 4) return 'The Warrens have split. You can back a side. You cannot stop it.';
    if (w.hi >= 3 && !(st.me.survey.warrens > st.t)) return 'The Warrens may be straining. Survey them to narrow the reading.';
    if (st.conflicts.some(k => !k.end)) return 'Two layers are fighting. Mediation is cheaper than it looks; so is waiting.';
    if (st.t < 6) return 'Tap a layer to read it. Time runs on its own: pause whenever you like.';
    return 'Read the layers. Timing is everything: the best moment to act is rarely the obvious one.';
  }
  function renderAdvice() { $('adviceT').textContent = advice(); }

  // ---------- modals, one at a time ----------
  function queue(m) { U.mq.push(m); if (!U.modal) nextModal(); }
  function nextModal() {
    const m = U.mq.shift(); if (!m) { U.modal = null; $('modal').classList.remove('on'); return; }
    U.modal = m; $('modal').classList.add('on');
    const box = $('mbox'); box.className = 'mbox ' + (m.cls || '');
    if (m.kind === 'text') { box.innerHTML = `<h2>${esc(m.title)}</h2><p>${esc(m.text)}</p><div class="mbtns">${m.civ ? '<button class="btn" id="mLook">Look</button>' : ''}<button class="btn go" id="mOk">Continue</button></div>`; $('mOk').onclick = closeModal; if ($('mLook')) $('mLook').onclick = () => { select(m.civ); closeModal(); }; return; }
    if (m.kind === 'declassify') return declassModal(m);
    if (m.kind === 'encounter') return encounterModal(m);
    if (m.kind === 'html') { box.innerHTML = m.html; for (const [id, fn] of Object.entries(m.on || {})) { const el = $(id); if (el) el.onclick = fn; } return; }
  }
  function closeModal() { nextModal(); renderAll(); }
  U.closeModal = closeModal;
  function declassModal(m) {
    const st = U.st, r = st.angel.tsp.find(x => x.id === m.record), N = D.narrative.declassify; if (!r) return closeModal();
    r.read = true;
    const did = r.decisions.length ? N.did.replace('{decisions}', r.decisions.map(d => `${{ invest: 'bought surface holdings', pact: 'opened a pact', envoy: 'sent envoys', aid: 'sent aid', embargo: 'embargoed', squeeze: 'raised prices', survey: 'surveyed', backFaction: 'backed a faction', synthesize: 'synthesized ' + (d.worm ? D.worms.list[d.worm].name : 'a worm'), deploy: 'deployed a worm', requestAuth: 'asked ANGEL for authorization', salvage: 'salvaged a relic', mediate: 'mediated', endPact: 'ended a pact' }[d.type] || d.type}${d.target ? ' (' + civName(d.target) + ')' : ''} at cycle ${d.t}`).join('; ')) : N.didNothing;
    $('mbox').className = 'mbox angel';
    $('mbox').innerHTML = `<h2>${esc(N.title)}</h2><p>${esc(N.head.replace('{when}', r.t).replace('{shown}', r.shown))}</p><p><b>${esc(N.truth.replace('{withheld}', r.withheld))}</b></p><p>${esc(did)}</p>${r.outcome ? `<p class="muted">${esc(r.outcome)}</p>` : ''}<p class="muted small">${esc(N.why.replace('{why}', r.why))}</p><div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
    $('mOk').onclick = closeModal;
    Snd.hook('sfx_declassify');
  }
  function encounterModal(m) {
    const st = U.st, sc = CN.narrative.script(st, m.enc); if (!sc) return closeModal();
    const box = $('mbox'); box.className = 'mbox enc';
    box.innerHTML = `<h2>${esc(sc.title)}</h2><p class="muted">${esc(sc.intro)}</p><div id="encLines">${sc.lines.map((l, i) => `<p class="ln ${l.style === 'angel' ? 'angel' : l.who}" data-i="${i}">${esc(l.text)}</p>`).join('')}</div><div id="encCh" style="display:none">${sc.choices.map(c => `<button class="btn choice" data-c="${c.id}" ${c.ok ? '' : 'disabled'}>${esc(c.text)}${Object.keys(c.cost || {}).length ? ` <span class="muted small">(${esc(costTxt(c.cost))})</span>` : ''}</button>`).join('')}</div><div class="mbtns"><button class="btn" id="encMore">Go on</button></div>`;
    let i = 0; const lines = box.querySelectorAll('.ln');
    const show = () => { if (i < lines.length) { lines[i].classList.add('on'); Snd.hook(sc.lines[i].audio); i++; } if (i >= lines.length) { $('encCh').style.display = 'block'; $('encMore').style.display = 'none'; } };
    show(); show();
    $('encMore').onclick = () => { show(); box.scrollTop = box.scrollHeight; };
    for (const b of box.querySelectorAll('[data-c]')) b.onclick = () => {
      act({ type: 'encounter', kind: m.enc, choice: b.dataset.c });
      const after = U.st.feed[U.st.feed.length - 1];
      box.innerHTML = `<h2>${esc(sc.title)}</h2><p>${esc(after.text)}</p><div class="mbtns"><button class="btn go" id="mOk">Continue</button></div>`;
      $('mOk').onclick = closeModal;
    };
  }
  function toast(text) { ticker({ kind: 'note', text }); }

  // ---------- time controls ----------
  function setRunning(on) { U.running = on; renderTop(); if (!on) saveNow(); }
  $('spPause').onclick = () => setRunning(false);
  for (const b of $('speed').querySelectorAll('[data-sp]')) b.onclick = () => { U.speed = +b.dataset.sp; setRunning(true); };
  $('spStep').onclick = () => { if (!U.modal && U.st && !U.st.over) { U.acc = 0; tick(); } };

  // ---------- intro, tour, how to play ----------
  function introThen(done) {
    const cards = D.narrative.intro; let i = 0;
    const show = () => {
      const c = cards[i];
      queue({ kind: 'html', html: `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p><div class="mbtns"><button class="btn ghost" id="iSkip">Skip</button><button class="btn go" id="iNext">${i < cards.length - 1 ? 'Next' : 'Begin'}</button></div>`,
        on: { iNext: () => { i++; U.modal = null; if (i < cards.length) { show(); } else { closeModal(); done(); } }, iSkip: () => { U.mq = []; closeModal(); done(); } } });
    };
    show();
  }
  const TOUR = [
    { el: () => $('card-warrens'), text: 'Four layers, one per card. Each shows where its belief is in its life, from Seeding to Fracture (tap a card for its creed). The gold band is how unsure the reading is: wider the deeper you look.' },
    { el: () => $('pbody'), text: 'Tap a layer to read it here and act on it: envoys, trade, aid, pressure, surveys. A blocked action says what it needs.' },
    { el: () => $('tabs').querySelector('[data-tab="bay"]'), text: 'Worms rewrite belief. Some need ANGEL\'s leave. Making them without it is the most-prosecuted act in the stack.' },
    { el: () => $('tabs').querySelector('[data-tab="angel"]'), text: 'ANGEL\'s log. It may hold things back from you, and tell you later what you did while you didn\'t know.' },
    { el: () => $('speed'), text: 'Time runs by itself. Pause, change speed, or ⏭ skip to the next cycle.' }
  ];
  let tourI = -1;
  const coachOn = () => tourI >= 0;
  function startTour() { tourI = 0; showCoach(); }
  function showCoach() {
    const s = TOUR[tourI], el = s && s.el();
    if (!s || !el) { tourI = -1; $('coach').style.display = 'none'; $('coachRing').style.display = 'none'; try { localStorage.setItem('cn:tour', '1'); } catch (e) { /* blocked */ } return; }
    if (tourI === 1 && innerWidth <= 700 && innerHeight > innerWidth) openSheet(false);
    const r = el.getBoundingClientRect(), ring = $('coachRing'), co = $('coach');
    ring.style.display = 'block'; Object.assign(ring.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: Math.min(r.height, innerHeight * 0.5) + 8 + 'px' });
    co.innerHTML = `<div>${esc(s.text)}</div><div class="cb"><button class="btn small" id="cSkip">Skip</button><button class="btn small" id="cNext">${tourI < TOUR.length - 1 ? 'Next' : 'Got it'}</button></div>`;
    co.style.display = 'block';
    const cw = Math.min(300, innerWidth - 20), below = r.top + Math.min(r.height, innerHeight * 0.5) + 14;
    co.style.width = cw + 'px'; co.style.left = Math.max(10, Math.min(innerWidth - cw - 10, r.left)) + 'px';
    const ch = co.getBoundingClientRect().height;
    co.style.top = (below + ch < innerHeight - 10 ? below : Math.max(10, r.top - ch - 14)) + 'px';
    $('cNext').onclick = () => { tourI++; showCoach(); };
    $('cSkip').onclick = () => { tourI = TOUR.length; showCoach(); };
  }
  function howTo() {
    queue({ kind: 'html', html: `<h2>How to play</h2>
      <p>You lead the <b>Midsole</b>, Layer 2 of the cryo-stack: merchants who believe in Mercantile Prime. A session lasts ${D.tuning.campaign.cycles} cycles. There is no winning. There is what you did, and what happened anyway.</p>
      <p><b>Read.</b> Every layer's belief ages: Seeding, Consolidation, Strain, Fracture, then Collapse or Reformation. You only ever see a reading with a band of doubt. The Warrens read worse than the Crown; the Abyss is mostly guesswork. Surveys sharpen a reading for a while.</p>
      <p><b>Act.</b> Envoys and trade pacts make friends and move heat; aid eases hunger; embargoes and price rises press a layer toward Strain. Once a layer splits, you can back a side, but nothing stops a schism.</p>
      <p><b>Worms.</b> Threadworm calms a layer for a while (and it comes back). Barrowworm works on one person: erase a grievance or implant your creed. Coreworm rewrites a whole revival cohort as it thaws. Rewrites can go cleanly, halfway (someone who holds two creeds), badly, or very rarely produce a person nobody controls again.</p>
      <p><b>ANGEL.</b> It keeps six rules. It escalates one rung at a time. It may withhold what you'd want to know, and tell you later.</p>
      <p><b>The Overbuild.</b> The terraformers will reshape the surface. You'll be told when, about ${D.overbuild.strikeAt - D.overbuild.announceAt} cycles ahead. Nothing prevents it.</p>
      <p class="muted small">Time: ⏸ pause, ▶ slow (about 90 minutes a session), ▶▶ normal (45), ⏩ fast (20), ⏭ next cycle.</p>
      <div class="mbtns"><button class="btn go" id="hOk">Close</button></div>`, on: { hOk: closeModal } });
  }
  $('tHow').onclick = howTo;

  // ---------- menu, pause and save ----------
  function saveInfo() { const st = U.st, w = CN.reading(st, 'warrens'); return { label: 'CryoNation · cycle ' + st.t, detail: `The Midsole, ${Math.round(me().pop)}k awake · Warrens: ${stageRange(w).toLowerCase()}` }; }
  function payload() { return U.st && !U.st.over && !U.ended ? { st: U.st, speed: U.speed, sel: U.sel, lastFeed: U.lastFeed } : null; }
  function saveNow() { const p = payload(); if (p && GS) GS.saveLocal(p, saveInfo()); }
  U.saveNow = saveNow;
  if (GS) {
    GS.whoMoves = () => [];
    GS.autosave(payload, () => saveInfo(), 10000);
  }
  function menu() {
    const was = U.running; setRunning(false);
    queue({ kind: 'html', html: `<h2>Menu</h2><div class="acts">
      <button class="btn act" id="mRes"><span class="t">Resume</span></button>
      <button class="btn act" id="mHow"><span class="t">How to play</span></button>
      <button class="btn act" id="mTour"><span class="t">Show me around again</span></button>
      <button class="btn act" id="mSnd"><span class="t">Sound: ${Snd.on ? 'on' : 'off'}</span></button>
      <button class="btn act" id="mExp"><span class="t">Export ANGEL's decision log</span><span class="c">A JSON file of every ANGEL decision this session</span></button>
      <button class="btn act" id="mPause"><span class="t">Pause and save</span></button>
      <button class="btn act" id="mQuit"><span class="t">Save and quit</span><span class="c">Continue later from the title screen</span></button>
      <button class="btn act warn" id="mEnd"><span class="t">End this session</span><span class="c">See the ledger now</span></button></div>`,
      on: { mRes: () => { closeModal(); setRunning(was); }, mHow: () => { closeModal(); howTo(); }, mTour: () => { closeModal(); startTour(); }, mSnd: () => { Snd.set(!Snd.on); closeModal(); menu(); }, mExp: () => { exportLog(); }, mPause: () => { closeModal(); pauseSheet(); }, mQuit: () => { closeModal(); saveNow(); toTitle(); }, mEnd: () => { closeModal(); if (confirm('End this session and see the ledger?')) endSession(true); } } });
  }
  $('menuBtn').onclick = menu;
  function pauseSheet() {
    setRunning(false); saveNow();
    GS.pauseSheet({ title: 'Paused', text: `Cycle ${U.st.t} of ${U.st.cycles}. Your session is saved.`, resume: () => setRunning(true), quit: () => { saveNow(); toTitle(); }, quitLabel: 'Save and quit' });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && U.st && !U.ended) { const was = U.running; setRunning(false); saveNow(); U.resumeAfterHide = was; }
    else if (!document.hidden && U.st && !U.ended && $('title').style.display === 'none' && U.resumeAfterHide != null && !TEST) { U.resumeAfterHide = null; pauseSheet(); }
  });
  function exportLog() {
    const data = JSON.stringify(CN.angel.exportLog(U.st), null, 1);
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = `cryonation-angel-log-seed${U.st.gameSeed}-cycle${U.st.t}.json`; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { console.warn(e); }
    U.lastExport = data;
  }
  U.exportLog = exportLog;

  // ---------- start, continue, end ----------
  function toTitle() { U.running = false; U.st = null; U.ended = false; $('title').style.display = 'flex'; if (U.card) U.card.render(); }
  function start(st, opts) {
    opts = opts || {};
    U.st = st; U.ended = false; U.lastFeed = opts.lastFeed || 0; U.sel = opts.sel || 'warrens'; U.mq = []; U.modal = null; $('modal').classList.remove('on');
    if (opts.speed != null) U.speed = opts.speed;
    $('title').style.display = 'none';
    requestAnimationFrame(() => { resize(); renderAll(); });
    let seen = false; try { seen = localStorage.getItem('cn:tour') === '1'; } catch (e) { /* blocked */ }
    if (opts.fresh && !seen && !TEST) introThen(() => { renderAll(); setTimeout(startTour, 250); U.running = true; renderTop(); });
    else { U.running = !opts.paused && !TEST; renderTop(); }
    saveNow();
  }
  U.start = start;
  $('tNew').onclick = () => {
    Snd.unlock();
    const go = () => { const seed = +(qs.get('seed') || 0) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0); start(CN.newGame(seed), { fresh: true, speed: U.titleSpeed != null ? U.titleSpeed : 1 }); };
    const sv = GS && GS.loadLocal();
    if (sv && sv.payload && !confirm('Start a new session? Your saved one will be replaced.')) return;
    go();
  };
  for (const b of $('tLen').querySelectorAll('button')) b.onclick = () => { U.titleSpeed = +b.dataset.sp; for (const x of $('tLen').querySelectorAll('button')) x.classList.toggle('on', x === b); };
  U.titleSpeed = 1;
  $('tSound').onclick = () => { Snd.set(!Snd.on); $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off'); };
  $('tSound').textContent = 'Sound: ' + (Snd.on ? 'on' : 'off');
  function resume(sv) {
    const p = sv && sv.payload; if (!p || !p.st) return;
    start(p.st, { speed: p.speed, sel: p.sel, lastFeed: p.lastFeed, paused: true });
    toast('Welcome back. Time is paused: press ▶ when you are ready.');
  }
  if (GS) U.card = GS.mountContinue($('tMenu'), { local: resume });
  if (onShelf) $('back').hidden = false;

  function endSession(early) {
    if (U.ended) return;
    U.ended = true; U.running = false;
    const st = U.st, m = me();
    const w = st.schisms.filter(s => s.civ === 'warrens'), sov = st.notables.filter(n => n.kind === 'sovereign');
    const tsp = st.angel.tsp, aff = tsp.filter(r => r.decisions.length);
    const score = Math.round(m.pop * 2 + m.stock.credit / 5 + CN.ORDER.filter(x => x !== st.player).reduce((a, x) => a + CN.rel(st, st.player, x), 0) / 5);
    const won = !st.schisms.some(s => s.civ === st.player && s.collapse) && m.pop >= m.popStart * 0.9;
    const lines = [
      `${st.t} cycles. ${st.stats.schismsFired} schism${st.stats.schismsFired === 1 ? '' : 's'}, ${st.stats.derived} new creed${st.stats.derived === 1 ? '' : 's'}, ${st.stats.conflicts} conflict${st.stats.conflicts === 1 ? '' : 's'}.`,
      w.length ? `The Warrens split at cycle ${w[0].start}. ${w[0].collapse ? 'The Compact collapsed' : 'It reformed'}, and ${esc(st.doctrines[w[0].derived].name)} crystallized at cycle ${w[0].end}.` : 'The Warrens held together, this time.',
      sov.length ? `${sov.length} person${sov.length > 1 ? 's' : ''} wrote their own creed. Nobody controls them now.` : 'No one wrote their own creed this time. That you know of.',
      `ANGEL withheld ${tsp.length} thing${tsp.length === 1 ? '' : 's'} from you; ${aff.length} of them while you were deciding something that touched them.`,
      st.overbuild.struck ? `The Overbuild took the ${esc(st.civs[st.overbuild.nodeCiv].nodes.find(n => n.id === st.overbuild.node).name)}${st.overbuild.holdingsLost ? `, and ${st.overbuild.holdingsLost} of your shares with it` : ''}.` : 'The Overbuild had not landed yet.',
      `The Midsole ends ${Math.round(m.pop)} thousand awake, believing ${esc(docOf(m.doctrine).name)}.`
    ];
    queue({ kind: 'html', html: `<h2>The ledger</h2>${lines.map(l => `<p>${l}</p>`).join('')}<p class="creed">Was ANGEL protecting you, or using you?</p>
      <div class="mbtns"><button class="btn" id="eExp">Export ANGEL's log</button><button class="btn go" id="eDone">Back to the title</button></div>`,
      on: { eExp: exportLog, eDone: () => { closeModal(); toTitle(); } } });
    if (GS) GS.clearLocal();
    const detail = { type: 'arcade:result', v: 1, game: 'cryonation', matchId: 'local-' + st.gameSeed, mode: 'bots', rounds: st.t,
      players: [{ name: (JSON.parse(localStorage.getItem('arcade:profile') || '{}').name) || 'You', cid: localStorage.getItem('arcade:cid') || 'local', bot: false, local: true, place: 1, won, score }] };
    try { if (G.parent && G.parent !== G) G.parent.postMessage(detail, '*'); } catch (e) { /* no parent */ }
    G.dispatchEvent(new CustomEvent('arcade:result', { detail }));
    void early;
  }

  // ---------- stage taps ----------
  $('stage').addEventListener('click', e => {
    if (!L || e.target.closest('.card') || e.target.closest('#ticker')) return;
    const r = $('stage').getBoundingClientRect(), y = e.clientY - r.top;
    for (const id of CN.ORDER) { const b = L.bands[id]; if (y >= b.y && y < b.y + b.h) { select(id, true); return; } }
  });
  addEventListener('resize', () => { resize(); renderCards(); if (coachOn()) showCoach(); });
  if (G.ResizeObserver) new ResizeObserver(() => { if (U.st) { resize(); renderCards(); } }).observe($('stage'));
  addEventListener('keydown', e => { if (!U.st || U.modal) return; if (e.key === ' ') { e.preventDefault(); setRunning(!U.running); } });

  // ---------- go ----------
  requestAnimationFrame(loop);
  if (qs.get('resume') === '1' && GS) { const sv = GS.loadLocal(); if (sv) resume(sv); }
})(window);
