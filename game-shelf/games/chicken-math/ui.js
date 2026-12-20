/* Chicken Math: the screen. Reads the engine's state (CM), sends the player's taps as actions, runs the rival farms
 * (CMBot) one visible step at a time, and plays the season's news (predators, dice, the fair) as a sequence. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const onShelf = /\/games\//.test(location.pathname);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } }
  };
  const SICON = ['🌱', '☀️', '🍂', '❄️'];
  const ME = 0;
  let S = null;                         // { st, seen }: the game and the last event shown
  const U = { tab: 'farm', queue: [], timer: null, skip: false, paused: false, q: {}, sheet: null, posted: '', setup: { years: 3, rivals: 3, name: '' }, working: null, tourAt: -1 };
  const fastBots = () => LS.get('cm.fast', false);
  const beat = big => U.skip ? 0 : (fastBots() ? (big ? 800 : 320) : (big ? 2400 : 900));
  const myTurn = () => S && !S.st.over && CM.actor(S.st) === ME && !U.queue.length && !U.skip;
  const st = () => S.st;
  const me = () => S.st.farms[ME];
  if (window.GameSave) GameSave.whoMoves = () => []; // one person on one device: nobody to alert

  // ---------- saving ----------
  function info() { const t = st().t; return { label: `Farm vs ${st().farms.length - 1} rivals`, detail: `${CM.seasonName(Math.min(t, st().end - 1))}, year ${Math.min(CM.yearOf(t), st().years)} of ${st().years}` }; }
  function saveNow() { if (!S || !window.GameSave) return; if (S.st.over) { GameSave.clearLocal(); return; } GameSave.saveLocal({ v: 1, st: S.st, seen: S.seen }, info()); }

  // ---------- the flow: news, rival turns, the player's turn ----------
  function take(newSt, fromMe) {
    const old = S.st.evN; S.st = newSt;
    const fresh = newSt.ev.filter(e => e.n > old);
    for (const e of fresh) {
      if (fromMe && e.t === S.st.t && e.f === ME && !e.big && e.k !== 'end' && !(e.k === 'season')) { toast(e); continue; }
      if ((e.quiet && e.k !== 'lay') || e.k === 'end') continue;
      if (e.k === 'lay' && e.f !== ME) continue;
      U.queue.push(e);
    }
    S.seen = newSt.evN;
    saveNow();
  }
  function act(a, keepSheet) {
    if (!myTurn()) return;
    const why = CM.check(st(), ME, a);
    if (why) { toast({ txt: why, warn: true }); return; }
    let ns;
    try { ns = CM.apply(st(), ME, a); } catch (e) { console.warn(e); toast({ txt: 'That did not work.', warn: true }); return; }
    if (a.t !== 'end' && !keepSheet) closeSheet();
    take(ns, true);
    if (a.t === 'end') { closeSheet(); U.working = null; }
    render(); pump();
  }
  function pump() {
    clearTimeout(U.timer); U.timer = null;
    if (!S || U.paused) return;
    if (U.queue.length) {
      if (U.skip) { U.queue.length = 0; return pump(); }
      let e = U.queue.shift();
      // a run of small purchases or sales by one farm reads as one line (what it bought, in a short summary)
      const grp = k => ({ imp: 'shop', build: 'shop', feed: 'shop', train: 'shop', sell: 'sale', contract: 'sale', list: 'sale' })[k];
      if (!e.big && grp(e.k) && U.queue[0] && grp(U.queue[0].k) === grp(e.k) && U.queue[0].f === e.f) {
        const parts = [e.txt];
        while (U.queue[0] && grp(U.queue[0].k) === grp(e.k) && U.queue[0].f === e.f && !U.queue[0].big) parts.push(U.queue.shift().txt);
        e = Object.assign({}, e, { txt: summarize(e.f, parts) });
      }
      showNews(e);
      U.timer = setTimeout(pump, beat(e.big));
      return;
    }
    hideNews();
    if (st().over) { U.skip = false; return showEnd(); }
    const who = CM.actor(st());
    if (who !== ME) {
      const F = st().farms[who];
      if (U.working !== who) { U.working = who; showWorking(F); render(); }
      // the rival plays its whole turn, then the news plays it back one step at a time
      const go = () => {
        if (U.paused || !S) return;
        for (let i = 0; i < 80 && !st().over && CM.actor(st()) === who; i++) {
          const a = CMBot.act(st(), who);
          let ns; try { ns = CM.apply(st(), who, a); } catch (e) { console.warn(e); ns = CM.apply(st(), who, { t: 'end' }); }
          take(ns, false);
        }
        U.working = null;
        pump();
      };
      if (U.skip) { go(); return; }
      U.timer = setTimeout(go, beat(false) * 0.3);
      return;
    }
    if (U.skip) { U.skip = false; }
    U.working = null; hideNews(); render();
    if (window.GameSave) GameSave.flush(); // the player's turn: what they see is on disk, even if the page is killed now
    if (U.tourAt < 0 && !LS.get('cm.toured', false)) startTour();
  }
  function summarize(f, parts) {
    const F = st().farms[f], name = F ? F.name : '';
    const bits = parts.map(t => t.replace(name + ': ', '').replace(name + ' ', '').replace(/\.$/, ''));
    return `${name}: ${bits.join('; ')}.`;
  }
  function skipAll() { U.skip = true; clearTimeout(U.timer); hideNews(); pump(); if (!U.skip) render(); }

  // ---------- the news strip and the big moments ----------
  function showWorking(F) {
    const n = $('news'); n.hidden = false; n.className = 'news working';
    n.innerHTML = `<div class="nb"><span class="who">${esc(F.name)}</span> is working on their farm…</div><button class="btn small" data-a="skip" type="button">Skip ⏭</button>`;
  }
  function showNews(e) {
    if (e.big) return showBig(e);
    const n = $('news'); n.hidden = false; n.className = 'news' + (e.warn ? ' warn' : '');
    const F = e.f != null ? st().farms[e.f] : null;
    n.innerHTML = `<div class="nb">${e.dice ? `<span class="dice">${e.dice.map(d => Draw.die(d, 26)).join('')}</span>` : ''}${F && e.f !== ME ? '' : ''}${esc(e.txt)}</div><button class="btn small" data-a="skip" type="button">Skip ⏭</button>`;
    $('big').hidden = true;
  }
  function showBig(e) {
    const b = $('big'); b.hidden = false; $('news').hidden = true;
    let art = '', title = '';
    if (e.k === 'pred') { art = Draw.predator(e.pred, 120); title = (e.kills || e.eggs) ? (e.f === ME ? 'Predator on your farm!' : 'Predator at a rival farm') : 'A predator prowls'; }
    else if (e.k === 'season') { art = `<div class="bigicon">${SICON[e.t % 4]}</div>`; title = e.txt; }
    else if (e.k === 'year') { art = `<div class="bigicon">📅</div>`; title = 'A new year'; }
    else if (e.k === 'fair' || e.k === 'fairsoon') { art = `<div class="ribrow">${Draw.ribbon(0, 40)}${Draw.ribbon(1, 40)}${Draw.ribbon(2, 40)}</div>`; title = e.k === 'fair' ? 'The county fair' : 'County fair this season'; }
    else if (e.k === 'over') { art = Draw.logo(220); title = 'The last season is over'; }
    const farmRoll = e.farmRolls ? `<div class="hint">Which farm? Rolled ${e.farmRolls.join(', then ')}${e.farmRolls.length > 1 ? ' (rerolled: that farm had no danger token)' : ''}.</div>` : '';
    b.innerHTML = `<div class="bigcard ${e.warn ? 'warn' : ''}" role="dialog" aria-live="polite">${art}<h2>${esc(title)}</h2>
      ${e.k === 'season' ? seasonBrief() : `<p>${esc(e.txt)}</p>`}
      ${e.dice && e.k === 'pred' ? `<div class="dice">${e.dice.slice(e.farmRolls ? e.farmRolls.length : 0).map(d => Draw.die(d, 34)).join('')}</div>` : ''}${farmRoll}
      ${e.k === 'fair' ? fairResultHtml(e.fair) : ''}
      <div class="row"><button class="btn go" data-a="next" type="button">Next</button><button class="btn" data-a="skip" type="button">Skip ⏭</button></div></div>`;
  }
  function seasonBrief() {
    const t = st().t, s = t % 4;
    const lines = [['Spring: the most chicks for sale. Improvements wore down a level.'], ['Summer: hawks and snakes are about.'], ['Fall: fewer chicks; owls and possums come out.'], ['Winter: hens lay half (unless you have lights), no chicks for sale.']][s];
    const F = me();
    return `<p>${esc(lines[0])}</p><p class="hint">Look after things at Home, go to Market for what you need, Sell to pay for it. Feed this season cost you; you have $${F.cash}.</p>`;
  }
  function hideNews() { $('news').hidden = true; $('big').hidden = true; }
  function toast(e) {
    const t = document.createElement('div'); t.className = 'toast' + (e.warn ? ' warn' : '');
    const name = S && me().name, txt = name ? String(e.txt).replace(name + ': ', '').replace(new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' '), '') : e.txt;
    t.innerHTML = (e.dice ? `<span class="dice">${e.dice.map(d => Draw.die(d, 24)).join('')}</span>` : '') + `<span>${esc(cap(txt))}</span>`;
    const box = $('toasts');
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    box.appendChild(t);
    setTimeout(() => t.classList.add('gone'), e.dice ? 3600 : 2600);
    setTimeout(() => t.remove(), e.dice ? 4200 : 3200);
  }

  // ---------- the advice line and the end-of-season checklist ----------
  function todo() {
    const s = st(), F = me(), out = [];
    const feed = CM.feedCost(F);
    if (F.cash < feed + 10) out.push({ warn: true, txt: `Money is tight: feed next season costs $${feed} and you have $${F.cash}. Sell eggs, birds or processed chickens, or birds will starve.`, tab: 'sell' });
    for (const k of ['rooster', 'mother', 'broody']) if (F.spare[k]) out.push({ warn: true, txt: `${F.spare[k]} spare ${CM.SPECIAL[k]}${F.spare[k] > 1 ? 's' : ''} need a flock, a buyer or processing, or they go for nothing at the end of the season.`, tab: 'farm' });
    for (const f of F.flocks) if (f.n > CM.flockCap(f)) out.push({ warn: true, txt: `${f.name} has ${f.n} birds but its limit is ${CM.flockCap(f)}: it will roll to survive. Merge, sell, or add a ${f.rooster ? 'mother hen' : 'rooster or mother hen'}.`, tab: 'farm' });
    for (const f of F.flocks) { const p = F.pens.find(x => x.id === f.pen); if (CM.young(f) && p && !p.imp.heater) out.push({ warn: true, txt: `${f.name} is in its first year with no heater in the ${CM.penLabel(F, p)}: it rolls to survive the cold.`, tab: 'farm' }); }
    if (F.brood && F.brood.age >= 1) out.push({ txt: `The chicks in training are ready to leave the brooder${F.brood.age >= 1 ? ' (they must go by next season)' : ''}.`, tab: 'farm' });
    const eggs = CM.eggTotal(F);
    if (eggs >= 12) out.push({ warn: true, txt: `${eggs} eggs (${Math.floor(eggs / 12)} dozen) will spoil at the end of this season. Fill orders or sell them.`, tab: 'sell' });
    if (F.meat) out.push({ txt: `${F.meat} processed birds to sell.`, tab: 'sell' });
    const dirty = F.pens.filter(p => CM.flocksIn(F, p.id).length && !p.imp.clean);
    if (dirty.length) out.push({ txt: `${dirty.length} pen${dirty.length > 1 ? 's are' : ' is'} not cleaned: disease (unvaccinated birds) and rats next season.`, tab: 'farm' });
    if (s.t % 4 < 2 && !F.brood && F.trainer && s.end - s.t > 3) out.push({ txt: 'Your brooder is empty: chicks are for sale this season.', tab: 'market' });
    return out;
  }
  function advice() {
    const s = st(), F = me(), td = todo();
    const fill = s.market.contracts.find(c => !c.done && CM.check(s, ME, { t: 'contract', id: c.id }) === null);
    if (fill) return { txt: `You can fill the ${fill.who.toLowerCase()}'s order for $${fill.q * fill.p}. Open Sell.`, tab: 'sell' };
    if (td.length) return td[0];
    if (s.predators.length) {
      const p = s.predators[0].type;
      return { txt: `A ${CM.PRED[p].n.toLowerCase()} is about. ${CM.PRED[p].d}`, tab: 'farm' };
    }
    const full = F.pens.filter(p => p.kind !== 'meat').every(p => CM.penRoom(F, p) <= 0);
    if (full && s.end - s.t > 2) return { txt: 'Every coop is full. Build a coop, an extension or a pasture to grow (Farm, bottom).', tab: 'farm' };
    return { txt: 'All set. Tap End season when you are done.', tab: null };
  }

  // ---------- drawing the screen ----------
  function render() {
    if (!S) return;
    const s = st(), F = me(), mine = myTurn();
    document.body.classList.toggle('notmine', !mine);
    const t = Math.min(s.t, s.end - 1);
    const fair = CM.nextFair(s);
    $('top').innerHTML = `<div class="season"><span class="si">${SICON[t % 4]}</span><b>${CM.seasonName(t)}</b><small>Year ${CM.yearOf(t)} of ${s.years}</small></div>
      <div class="stat ${F.cash < CM.feedCost(F) + 10 ? 'low' : ''}" title="Cash"><b>$${F.cash}</b><small>cash</small></div>
      <div class="stat"><b>${CM.totalBirds(F)}</b><small>birds</small></div>
      <div class="stat"><b>${CM.eggTotal(F)}</b><small>eggs</small></div>
      <button class="iconbtn" data-a="pause" type="button" aria-label="Pause">⏸</button>
      <button class="iconbtn" data-a="menu" type="button" aria-label="Menu">☰</button>`;
    const pc = {}; for (const p of s.predators) pc[p.type] = (pc[p.type] || 0) + 1;
    const preds = Object.keys(pc).map(k => `<button class="pchip" data-a="pred" data-k="${k}" type="button">${Draw.predator(k, 26)}<span>${CM.PRED[k].n}${pc[k] > 1 ? ' ×' + pc[k] : ''}</span></button>`).join('');
    const adv = advice();
    $('sub').innerHTML = `<div class="chips">${preds || '<span class="calm">No predators about</span>'}${fair ? `<button class="fchip" data-a="tab" data-tab="fair" type="button">${Draw.ribbon(0, 16)} Fair: ${CM.seasonName(fair.t)} Y${CM.yearOf(fair.t)}</button>` : ''}</div>
      <div class="advice" ${adv.tab ? `data-a="tab" data-tab="${adv.tab}" role="button" tabindex="0"` : ''}>💡 <span>${esc(adv.txt)}</span></div>`;
    const tabs = [['farm', 'Home'], ['market', 'Market'], ['sell', 'Sell'], ['fair', 'Fair'], ['rivals', 'Rivals']];
    $('nav').innerHTML = tabs.map(([k, n]) => `<button type="button" data-a="tab" data-tab="${k}" aria-pressed="${U.tab === k}">${n}${k === 'sell' && sellBadge() ? `<i class="badge">${sellBadge()}</i>` : ''}</button>`).join('');
    $('endbar').innerHTML = mine ? `<button class="btn go endbtn" data-a="end" type="button">End ${CM.seasonName(t)} ▶</button>` : `<div class="waiting">${U.working != null ? esc(s.farms[U.working].name) + ' is working…' : 'The season goes on…'}</div>`;
    const body = { farm: farmTab, market: marketTab, sell: sellTab, fair: fairTab, rivals: rivalsTab }[U.tab]();
    $('main').innerHTML = body;
    if (U.sheet) U.sheet();
  }
  function sellBadge() { const s = st(); return s.market.contracts.filter(c => !c.done && CM.check(s, ME, { t: 'contract', id: c.id }) === null).length; }
  const dis = (a) => { if (!myTurn()) return 'disabled'; const w = CM.check(st(), ME, a); return w ? `disabled title="${esc(w)}"` : ''; };
  const whyOff = a => { if (!myTurn()) return ''; const w = CM.check(st(), ME, a); return w ? `<small class="why">${esc(w)}</small>` : ''; };
  function stepper(key, min, max, def) {
    let v = U.q[key]; if (v == null) v = def; v = Math.max(min, Math.min(max, v)); U.q[key] = v;
    return `<span class="stepper"><button type="button" data-a="q" data-key="${key}" data-d="-1" data-min="${min}" data-max="${max}" ${v <= min ? 'disabled' : ''} aria-label="less">−</button><b>${v}</b><button type="button" data-a="q" data-key="${key}" data-d="1" data-min="${min}" data-max="${max}" ${v >= max ? 'disabled' : ''} aria-label="more">+</button>${max > 5 ? `<button type="button" class="mx" data-a="qset" data-key="${key}" data-v="${max}">max</button>` : ''}</span>`;
  }
  function ageText(f) {
    if (f.meat) return f.age < 4 ? `meat birds, ${f.age} of 4 seasons` : 'ready for processing';
    const a = `${f.age} season${f.age === 1 ? '' : 's'} old`;
    if (f.age < 2) return `chicks · ${a} · lay from 2`;
    if (f.age < 9) return `laying · ${a}`;
    if (f.age < 13) return `older (half eggs) · ${a}`;
    return `pets (no eggs) · ${a}`;
  }
  function specialsText(f) { return ['rooster', 'mother', 'broody'].filter(k => f[k]).map(k => CM.SPECIAL[k]).join(', '); }
  function tokens(n) { return n ? `<span class="tok" title="Danger tokens: each halves this flock's eggs">${'⚠'.repeat(n)}</span>` : ''; }
  function impBadges(p) {
    return CM.IMP_KEYS.filter(k => p.imp[k]).map(k => { const I = CM.IMP[k]; const lv = p.imp[k]; return `<span class="ib lv${Math.min(lv, 2)}">${esc(k === 'trap' ? `${lv} trap${lv > 1 ? 's' : ''}` : I.n[Math.min(lv, I.n.length) - 1])}</span>`; }).join('') || '<span class="ib none">No improvements</span>';
  }

  function farmTab() {
    const s = st(), F = me();
    let h = '';
    const td = todo();
    if (td.length) h += `<section class="card todo" id="checklist"><h3>To do this season</h3>${td.slice(0, 5).map(x => `<div class="tdi ${x.warn ? 'warn' : ''}" ${x.tab ? `data-a="tab" data-tab="${x.tab}" role="button"` : ''}>${esc(x.txt)}</div>`).join('')}</section>`;
    // storage: eggs, meat, spare birds
    const sp = ['rooster', 'mother', 'broody'].filter(k => F.spare[k]);
    h += `<section class="card store"><h3>Storage</h3><div class="srow"><span>${Draw.egg(20)} <b>${CM.eggTotal(F)}</b> eggs${F.eggs.length ? ` <small>(${F.eggs.map(l => `${l.n} ${eggKind(l)}`).join(', ')})</small>` : ''}</span><span><b>${F.meat}</b> processed birds</span></div>
      ${sp.length ? `<div class="spares"><h4>Spare pen</h4>${sp.map(k => `<div class="sprow"><span class="mini">${k === 'rooster' ? svgMini(Draw.rooster(20, 34, 0.8)) : k === 'mother' ? svgMini(Draw.mother(20, 34, 0.7)) : svgMini(Draw.broody(22, 34, 0.75))}</span><span><b>${F.spare[k]}</b> ${CM.SPECIAL[k]}${F.spare[k] > 1 ? 's' : ''}</span>
        <button class="btn small" data-a="spareHome" data-k="${k}" type="button" ${myTurn() ? '' : 'disabled'}>Give a flock</button>
        <button class="btn small" data-a="spare" data-k="${k}" data-how="live" type="button" ${dis({ t: 'spare', kind: k, how: 'live' })}>Sell live ~$${Math.round(s.market.price[k] * 0.8)}</button>
        <button class="btn small ghost" data-a="spare" data-k="${k}" data-how="process" type="button" ${dis({ t: 'spare', kind: k, how: 'process' })}>Process</button></div>`).join('')}
        <p class="hint">A live sale needs a buyer at the end of the season (a die roll). Unsold birds come home only if a flock has a place.</p></div>` : ''}</section>`;
    // brooder and incubator
    if (F.trainer) {
      const b = F.brood;
      h += `<section class="card"><h3>Chick training ${b ? `<small>${b.n} chicks · ${b.age} season${b.age === 1 ? '' : 's'} in · ${b.sexed ? 'sexed (pullets)' : 'straight run'}${b.vacc ? ' · vaccinated' : ''}</small>` : ''}</h3>${Draw.brooder(b, 360, 110)}
        ${b ? `<div class="btns">
          <button class="btn small" data-a="train" data-k="sex" type="button" ${dis({ t: 'train', k: 'sex' })}>Sex them $${b.n}</button>
          <button class="btn small" data-a="train" data-k="vacc" type="button" ${dis({ t: 'train', k: 'vacc' })}>Vaccinate $${b.n}</button>
          <button class="btn small" data-a="devSheet" type="button" ${dis({ t: 'train', k: 'dev' })}>Train specials $5+</button>
          <button class="btn small go" data-a="grad" type="button" ${b.age >= 1 && myTurn() ? '' : 'disabled'}>Move out</button></div>
          <p class="hint">${b.age < 1 ? 'Chicks stay at least one season. ' : ''}They must leave after 2 seasons. No heater needed in here.</p>` : `<p class="hint">Buy chicks in the Market, or hatch eggs in the incubator. Up to ${CM.BROOD_MAX} chicks.</p>`}</section>`;
    }
    if (F.incubator) {
      const fert = CM.eggsFor(F, 'fert');
      h += `<section class="card"><h3>Incubator <small>${F.inc ? F.inc.n + ' eggs, hatching next season' : 'empty'}</small></h3>${Draw.incubator(F.inc ? F.inc.n : 0, 360, 70)}
        <div class="btns"><button class="btn small" data-a="hatchSheet" data-src="own" type="button" ${fert && myTurn() ? '' : 'disabled'}>Hatch your fertilized eggs (${fert})</button></div>
        <p class="hint">About 2 in 3 eggs hatch (a die each: 3 or more). The chicks go to the brooder or start a flock.</p></section>`;
    }
    // pens
    for (const p of F.pens) {
      const fl = CM.flocksIn(F, p.id), label = CM.penLabel(F, p);
      const scene = p.kind === 'pasture' ? Draw.pasture(p, fl, 360, 150) : Draw.coop(p, fl, 360, 150, label);
      h += `<section class="card pen"><h3>${esc(cap(label))} <small>${fl.length} of ${CM.penCap(p)} flock${CM.penCap(p) > 1 ? 's' : ''}</small><button class="btn small" data-a="improve" data-pen="${p.id}" type="button">Improve</button></h3>
        ${scene}<div class="imps">${impBadges(p)}</div>
        ${fl.map(f => `<button class="flock" data-a="flock" data-id="${f.id}" type="button"><span class="fn">${esc(f.name)}${tokens(f.danger.length)}</span>
          <span class="fc ${f.n > CM.flockCap(f) ? 'over' : ''}">${f.n}/${CM.flockCap(f)} ${f.meat ? 'meat birds' : f.age < 2 ? 'chicks' : 'hens'}${specialsText(f) ? ' + ' + specialsText(f) : ''}</span>
          <small>${ageText(f)}${f.sitting ? ` · sitting on ${f.sitting} eggs` : ''}${f.vacc ? ' · vaccinated' : ''}</small></button>`).join('') || '<p class="hint">Empty. Buy chicks or hens in the Market, or move a flock here.</p>'}
        ${p.kind === 'coop' && !p.ext ? `<button class="btn small ghost" data-a="ext" data-pen="${p.id}" type="button" ${dis({ t: 'ext', pen: p.id })}>Add extension (+2 flocks) $${CM.EXT_COST}</button>` : ''}</section>`;
    }
    // build
    h += `<section class="card"><h3>Build</h3><div class="build">${Object.keys(CM.BUILD).map(k => { const b = CM.BUILD[k]; const a = { t: 'build', what: k }; return `<div class="bi"><b>${b.n} · $${b.p}</b><small>${esc(b.d)}</small><button class="btn small" data-a="build" data-k="${k}" type="button" ${dis(a)}>Build</button>${whyOff(a)}</div>`; }).join('')}</div></section>`;
    return h;
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function svgMini(inner) { return `<svg viewBox="0 0 44 40" width="40" height="36" aria-hidden="true">${inner}</svg>`; }
  function eggKind(l) { return (l.fert ? 'fertilized' : 'table') + (l.prem ? ' ' + (l.prem === 'free' ? 'free-range' : 'organic') : ''); }

  function marketTab() {
    const s = st(), M = s.market, F = me(), P = M.price;
    const arrow = k => M.prev && M.prev[k] !== P[k] ? (P[k] > M.prev[k] ? '<i class="up">▲</i>' : '<i class="dn">▼</i>') : '';
    let h = `<section class="card"><h3>Prices this season</h3><div class="prices">
      ${[['egg', 'Eggs /dozen'], ['fert', 'Fertilized /dozen'], ['chick', 'Straight-run chick'], ['pullet', 'Pullet chick'], ['hen', 'Laying hen'], ['rooster', 'Rooster'], ['mother', 'Mother hen'], ['broody', 'Broody hen'], ['meat', 'Processed bird']].map(([k, n]) => `<div><small>${n}</small><b>$${P[k]}${arrow(k)}</b></div>`).join('')}</div>
      <p class="hint">Prices move with supply and demand: unfilled orders push egg prices down, sold-out chicks push chick prices up.</p></section>`;
    // feed plan
    h += `<section class="card"><h3>Feed plan <small>paid at the start of each season: $${CM.feedCost(F)} next</small></h3><div class="seg">${Object.keys(CM.FEED).map(k => `<button type="button" data-a="feed" data-k="${k}" aria-pressed="${F.feed === k}" ${myTurn() ? '' : 'disabled'}><b>${CM.FEED[k].n}</b><small>${esc(CM.FEED[k].d)}</small></button>`).join('')}</div>
      <p class="hint">Run out of money for feed and birds starve. Pens with no feeder and no cleaning feed rats: $2 extra each.</p></section>`;
    // chicks
    const srcs = [['sr', 'Hatchery, straight run', M.hatch.sr, P.chick, 'About half will grow into roosters.'], ['pullet', 'Hatchery, pullets', M.hatch.pullet, P.pullet, 'Sexed: all hens.'], ['store', 'Feed store, straight run', M.store, P.chick, 'About half will grow into roosters.']];
    h += `<section class="card"><h3>Chicks <small>shared by every farm this season</small></h3>${srcs.map(([k, n, left, pr, d]) => `<div class="buyrow"><div><b>${n}</b><small>${left} left · $${pr} each · ${d}</small></div>
      ${left ? `${stepper('ch' + k, 1, Math.min(left, 20), Math.min(left, 10))}<button class="btn small go" data-a="buyChicks" data-src="${k}" type="button" ${myTurn() ? '' : 'disabled'}>Buy</button>` : '<small class="why">Sold out</small>'}</div>`).join('')}
      <p class="hint">Spring has the most chicks, Summer some, Fall few, Winter none. Chicks need a heater in their first year unless they are in chick training.</p></section>`;
    // fertilized eggs
    h += `<section class="card"><h3>Farmers market: fertilized eggs</h3><div class="buyrow"><div><b>${M.fm} eggs</b><small>$${CM.fertCost(s)} each · hatch in an incubator or under a broody hen</small></div>
      ${M.fm ? `${stepper('fert', 1, Math.min(M.fm, 24), Math.min(M.fm, 12))}<button class="btn small go" data-a="hatchSheet" data-src="buy" type="button" ${myTurn() && (F.incubator || F.flocks.some(f => f.broody)) ? '' : 'disabled'}>Buy</button>` : '<small class="why">None this season</small>'}</div>
      ${!F.incubator && !F.flocks.some(f => f.broody) ? '<small class="why">You need an incubator or a broody hen.</small>' : ''}</section>`;
    // private sellers and rivals
    const offer = (o, t) => {
      const what = o.kind === 'hens' ? `${o.n} laying hens (${o.age} seasons old)` : `A ${CM.SPECIAL[o.kind]}`;
      const seller = t === 'listing' ? s.farms[o.f].name : 'Private seller';
      return `<div class="buyrow"><div><b>${esc(what)}</b><small>${esc(seller)} · $${o.p * o.n}${o.kind !== 'hens' ? ' · waits in your spare pen until you give it a flock' : ''}</small></div>
        <button class="btn small go" data-a="offer" data-t="${t}" data-id="${o.id}" type="button" ${myTurn() && F.cash >= o.p * o.n && o.f !== ME ? '' : 'disabled'}>Buy</button></div>`;
    };
    h += `<section class="card"><h3>Private sellers</h3>${M.offers.map(o => offer(o, 'offer')).join('') || '<p class="hint">Nothing this season.</p>'}
      <h4>Other farms selling live birds</h4>${M.listings.filter(L => L.f !== ME).map(o => offer(o, 'listing')).join('') || '<p class="hint">Nothing yet. Farms that went before you this season list birds here.</p>'}
      ${M.listings.some(L => L.f === ME) ? `<h4>Your birds for sale</h4>${M.listings.filter(L => L.f === ME).map(L => `<div class="buyrow"><div><b>${L.kind === 'hens' ? L.n + ' hens' : 'A ' + CM.SPECIAL[L.kind]}</b><small>$${L.p * L.n} if a buyer comes at the end of the season</small></div></div>`).join('')}` : ''}</section>`;
    return h;
  }

  function sellTab() {
    const s = st(), F = me(), M = s.market;
    let h = `<section class="card"><h3>Orders <small>first farm to fill one gets it</small></h3>${M.contracts.filter(c => !c.done).map(c => {
      const a = { t: 'contract', id: c.id }, w = CM.check(s, ME, a);
      return `<div class="order"><div><b>${esc(c.who)}</b><span>${c.q} ${esc(CM.unitName(c))} at $${c.p} = <b>$${c.q * c.p}</b></span><small>${c.until > s.t ? 'Open until next season' : 'Last season to fill'}</small></div>
        <button class="btn small go" data-a="contract" data-id="${c.id}" type="button" ${myTurn() && !w ? '' : 'disabled'}>Fill</button>${w && myTurn() ? `<small class="why">${esc(w)}</small>` : ''}</div>`;
    }).join('') || '<p class="hint">No open orders.</p>'}
      ${M.contracts.some(c => c.done) ? `<h4>Filled this season</h4>${M.contracts.filter(c => c.done).map(c => `<div class="done">${esc(c.who)}: ${c.q} ${esc(CM.unitName(c))} · ${esc(s.farms[c.by].name)}</div>`).join('')}` : ''}</section>`;
    h += `<section class="card"><h3>Sell eggs at the market <small>whole dozens; loose eggs spoil</small></h3>${F.eggs.map(l => {
      const dz = Math.floor(l.n / 12), key = 'egg' + (l.fert ? 'f' : '') + l.prem, pr = CM.spotEggPrice(s, l);
      return `<div class="buyrow"><div><b>${l.n} ${eggKind(l)} eggs</b><small>$${pr} a dozen · ${dz} dozen</small></div>${dz ? `${stepper(key, 1, dz, dz)}<button class="btn small go" data-a="sellEggs" data-key="${key}" data-fert="${l.fert ? 1 : 0}" data-prem="${l.prem}" type="button" ${myTurn() ? '' : 'disabled'}>Sell</button>` : '<small class="why">Less than a dozen</small>'}</div>`;
    }).join('') || '<p class="hint">No eggs. Hens gather eggs at the end of each season; eggs keep for one season.</p>'}</section>`;
    h += `<section class="card"><h3>Processed birds <small>$${M.price.meat} each</small></h3>${F.meat ? `<div class="buyrow"><div><b>${F.meat} birds</b><small>They keep in the freezer.</small></div>${stepper('meat', 1, F.meat, F.meat)}<button class="btn small go" data-a="sellMeat" type="button" ${myTurn() ? '' : 'disabled'}>Sell</button></div>` : '<p class="hint">None. Process extra roosters or hens from the Farm tab; meat flocks are processed at 4 seasons.</p>'}</section>`;
    return h;
  }

  function fairTab() {
    const s = st(), F = me(), fair = CM.nextFair(s);
    let h = '';
    if (fair) {
      h += `<section class="card"><h3>Next county fair: end of ${CM.seasonName(fair.t)}, year ${CM.yearOf(fair.t)}</h3><p class="hint">Six categories: three are known now, three are secret until the show. Blue ribbons pay $${CM.PRIZE[0]}, red $${CM.PRIZE[1]}.</p>
        ${fair.pub.map(c => catRow(c)).join('')}${[0, 1, 2].map(() => `<div class="cat secret"><b>Secret category</b><small>Revealed at the show</small></div>`).join('')}</section>`;
    } else h += '<section class="card"><h3>No more fairs this game</h3></section>';
    const all = s.fairs.filter(f => f.done);
    for (const fr of all) h += `<section class="card"><h3>Fair of ${CM.seasonName(fr.t)}, year ${CM.yearOf(fr.t)}</h3>${fairResultHtml(s.fairs.indexOf(fr))}</section>`;
    h += `<section class="card"><h3>Your ribbons</h3><div class="ribrow">${F.ribbons.map(r => `<span title="${esc(CM.CATS[r.c].n)}">${Draw.ribbon(r.place, 30)}</span>`).join('') || '<p class="hint">None yet.</p>'}</div></section>`;
    h += `<section class="card"><h3>Every category</h3>${Object.keys(CM.CATS).map(c => `<div class="cat"><b>${CM.CATS[c].n}</b><small>${CM.CATS[c].d}</small></div>`).join('')}</section>`;
    return h;
  }
  function catRow(c) {
    const s = st();
    const rows = s.farms.map(F => ({ F, v: CM.catScore(s, F, c) })).sort((a, b) => b.v - a.v || a.F.id - b.F.id);
    const vals = [...new Set(rows.map(r => r.v))];
    const fmt = v => c === 'safest' ? `${-v} lost` : v;
    const none = c !== 'safest' && rows.every(r => r.v <= 0);
    return `<div class="cat"><b>${CM.CATS[c].n}</b><small>${CM.CATS[c].d}</small><div class="stand">${none ? '<span>Nobody has any yet: a ribbon is there for the taking.</span>' : rows.map(r => `<span class="${r.F.id === ME ? 'me' : ''}">${vals.indexOf(r.v) + 1}. ${esc(r.F.name)}: ${fmt(r.v)}</span>`).join('')}</div></div>`;
  }
  function fairResultHtml(i) {
    const s = st(), fr = s.fairs[i]; if (!fr || !fr.results) return '';
    return `<div class="fres">${fr.results.map(r => `<div class="cat"><b>${CM.CATS[r.c].n}${r.secret ? ' <small>(secret)</small>' : ''}</b><div class="stand">${r.pl.length ? r.pl.sort((a, b) => a.place - b.place).map(p => `<span class="${p.f === ME ? 'me' : ''}">${Draw.ribbon(p.place, 18)} ${esc(s.farms[p.f].name)}</span>`).join('') : '<small>Nobody had any</small>'}</div></div>`).join('')}</div>`;
  }

  function rivalsTab() {
    const s = st();
    return s.farms.map(F => {
      const recent = s.ev.filter(e => e.f === F.id && !e.quiet && e.t >= s.t - 1 && e.k !== 'end').slice(-5).reverse();
      return `<section class="card rival ${U.working === F.id ? 'busy' : ''}"><h3>${esc(F.name)}${F.id === ME ? ' <small>(you)</small>' : ''}</h3>
        <div class="rstats"><span><b>$${F.cash}</b> cash</span><span><b>${CM.totalBirds(F)}</b> birds</span><span><b>${F.flocks.length}</b> flocks</span><span><b>${F.pens.length}</b> pens</span><span><b>${F.ribbons.length}</b> ribbons</span><span><b>$${CM.worth(s, F)}</b> worth</span></div>
        ${recent.length ? `<ul class="recent">${recent.map(e => `<li>${esc(e.txt.replace(F.name + ': ', '').replace(F.name + ' ', ''))}</li>`).join('')}</ul>` : ''}</section>`;
    }).join('') + '<p class="hint pad">Worth is cash plus what the birds, eggs and meat would fetch today: the final score.</p>';
  }

  // ---------- sheets ----------
  function openSheet(fn) { U.sheet = () => { const el = $('sheet'); el.hidden = false; el.innerHTML = `<div class="sheetin" role="dialog">${fn()}</div>`; }; U.sheet(); }
  function closeSheet() { U.sheet = null; $('sheet').hidden = true; $('sheet').innerHTML = ''; }
  const closeBtn = '<button class="btn small ghost close" data-a="close" type="button">Close</button>';

  function flockSheet(id) {
    openSheet(() => {
      const s = st(), F = me(), f = F.flocks.find(x => x.id === id);
      if (!f) return `${closeBtn}<p>That flock is gone.</p>`;
      const p = F.pens.find(x => x.id === f.pen);
      const others = F.flocks.filter(g => g !== f);
      const pens = F.pens.filter(x => x.id !== f.pen);
      let h = `${closeBtn}<h2>${esc(f.name)} ${tokens(f.danger.length)}</h2><svg viewBox="0 0 300 70" class="scene small">${'<rect width="300" height="70" fill="#a9cf78"/>'}${Draw.flockGroup(f, 6, 40, 288, f.id)}</svg>
        <div class="facts"><span><b>${f.n}</b> ${f.meat ? 'meat birds' : 'hens'} (limit ${CM.flockCap(f)})</span><span>${ageText(f)}</span>${specialsText(f) ? `<span>with ${specialsText(f)}</span>` : ''}<span>in the ${esc(CM.penLabel(F, p))}</span>${f.vacc ? '<span>vaccinated</span>' : ''}${f.sexed ? '' : '<span>straight run: roosters show at 2 seasons</span>'}</div>
        <p class="hint">Limit: 10 hens, 15 with a rooster, 20 with a mother hen. Each danger token (⚠) halves the eggs; one comes off after a season with no losses and no survival rolls. Tokens so far: ${f.danger.length ? f.danger.join(', ') : 'none'}.</p>`;
      // specials
      if (!f.meat) {
        h += '<h3>Special birds</h3><div class="btns">';
        for (const k of ['rooster', 'mother', 'broody']) {
          if (f[k]) h += `<button class="btn small" data-a="unplace" data-k="${k}" data-flock="${f.id}" type="button" ${dis({ t: 'unplace', kind: k, flock: f.id })}>Take out the ${CM.SPECIAL[k]}</button>`;
          else if (F.spare[k]) h += `<button class="btn small go" data-a="place" data-k="${k}" data-flock="${f.id}" type="button" ${dis({ t: 'place', kind: k, flock: f.id })}>Add a spare ${CM.SPECIAL[k]}${k === 'mother' ? ' (no roll)' : ' (roll: lose 0-3 hens)'}</button>`;
        }
        h += '</div>';
        if (f.broody) {
          const fert = CM.eggsFor(F, 'fert');
          h += `<p class="hint">Her broody hen can hatch up to ${CM.BROODY_MAX} eggs (${f.sitting ? 'sitting on ' + f.sitting : 'none yet'}). The chicks join this flock with no roll.</p><div class="btns"><button class="btn small" data-a="hatchSheet" data-src="own" type="button" ${fert && myTurn() ? '' : 'disabled'}>Give her your fertilized eggs (${fert})</button></div>`;
        }
      }
      // merge and move
      if (others.length) h += `<h3>Merge into another flock</h3><p class="hint">${f.mother ? 'This flock has a mother hen: no roll.' : 'Rolls a die: lose that many minus one, and take a danger token. No roll if either flock has a mother hen.'} The new flock is as old as the oldest birds.</p><div class="btns">${others.map(g => `<button class="btn small" data-a="merge" data-from="${f.id}" data-to="${g.id}" type="button" ${dis({ t: 'merge', from: f.id, to: g.id })}>Into ${esc(g.name)} (${g.n}/${CM.flockCap(g)}${g.mother || f.mother ? ', no roll' : ''})</button>`).join('')}</div>`;
      if (pens.length) h += `<h3>Move to</h3><div class="btns">${pens.map(x => `<button class="btn small" data-a="move" data-flock="${f.id}" data-pen="${x.id}" type="button" ${dis({ t: 'move', flock: f.id, pen: x.id })}>${esc(cap(CM.penLabel(F, x)))} (${CM.flocksIn(F, x.id).length}/${CM.penCap(x)})</button>`).join('')}</div>`;
      // sell
      if (f.n) {
        const key = 'hens' + f.id;
        h += `<h3>Sell or process hens</h3><div class="buyrow"><div><small>${f.meat ? '' : `Live: $${f.age >= 13 ? 2 : s.market.price.hen} each if a buyer comes (die roll at the end of the season). `}Process: ${''}they become processed birds ($${s.market.price.meat} each at the market).</small></div>${stepper(key, 1, f.n, Math.max(1, f.n - CM.flockCap(f)))}</div>
          <div class="btns">${f.meat ? '' : `<button class="btn small" data-a="hens" data-flock="${f.id}" data-how="live" type="button" ${myTurn() ? '' : 'disabled'}>Sell live</button>`}<button class="btn small ghost" data-a="hens" data-flock="${f.id}" data-how="process" type="button" ${myTurn() ? '' : 'disabled'}>Process</button></div>`;
      }
      return h;
    });
  }
  function improveSheet(penId) {
    openSheet(() => {
      const F = me(), p = F.pens.find(x => x.id === penId); if (!p) return closeBtn;
      return `${closeBtn}<h2>Improve the ${esc(CM.penLabel(F, p))}</h2><p class="hint">Every Spring improvements drop a level: advanced becomes basic, basic wears out. Heaters, lights and grazing are gone. Traps stay until a predator springs them. Cleaning counts for next season.</p>
        ${CM.IMP_KEYS.filter(k => CM.IMP[k].on.indexOf(p.kind) >= 0).map(k => {
          const I = CM.IMP[k], lv = p.imp[k];
          const now = k === 'trap' ? (lv ? `${lv} set` : 'none') : lv ? I.n[Math.min(lv, I.n.length) - 1] : 'none';
          return `<div class="improw"><div><b>${esc(I.n[I.n.length - 1] === I.n[0] ? I.n[0] : I.n[0] + ' / ' + I.n[1])}</b> <span class="now">now: ${esc(now)}</span><small>${esc(I.d)}</small></div><div class="btns">${I.p.map((pr, i) => `<button class="btn small" data-a="imp" data-pen="${p.id}" data-k="${k}" data-lv="${i + 1}" type="button" ${dis({ t: 'imp', pen: p.id, k, lv: i + 1 })}>${I.p.length > 1 ? (i ? 'Advanced' : 'Basic') : k === 'clean' ? 'Clean' : 'Add'} $${pr}</button>`).join('')}</div></div>`;
        }).join('')}`;
    });
  }
  function chickDest(src) {
    const n = U.q['ch' + src] || 1;
    openSheet(() => {
      const F = me(), opts = [];
      if (F.trainer) opts.push({ lab: `Chick training brooder (${F.brood ? F.brood.n : 0}/${CM.BROOD_MAX})`, dest: 'brood', note: 'No heater needed. Sex, vaccinate and train them there.' });
      for (const p of F.pens) opts.push({ lab: `New ${p.kind === 'meat' ? 'meat ' : ''}flock in the ${CM.penLabel(F, p)} (${CM.flocksIn(F, p.id).length}/${CM.penCap(p)})`, dest: { pen: p.id }, note: p.kind === 'meat' ? 'Meat chickens: they lay once at 4 seasons, then are processed.' : p.imp.heater ? 'Has a heater.' : 'No heater here yet: first-year chicks will roll against the cold.' });
      return `${closeBtn}<h2>Where do ${n} chicks go?</h2>${opts.map(o => { const a = { t: 'chicks', src, n, dest: o.dest }; const w = CM.check(st(), ME, a); return `<button class="opt" data-a="chicksTo" data-src="${src}" data-dest='${esc(JSON.stringify(o.dest))}' type="button" ${w ? 'disabled' : ''}><b>${esc(o.lab)}</b><small>${esc(w || o.note)}</small></button>`; }).join('')}`;
    });
  }
  function hatchSheet(srcKind) {
    openSheet(() => {
      const s = st(), F = me(), own = srcKind === 'own';
      const max = own ? CM.eggsFor(F, 'fert') : s.market.fm;
      const key = own ? 'own' : 'fert';
      const n = Math.min(U.q[key] || Math.min(12, max), 24);
      const opts = [];
      if (F.incubator) opts.push({ lab: `Incubator (${F.inc ? F.inc.n : 0}/${CM.INC_MAX})`, dest: 'inc' });
      for (const f of F.flocks.filter(f => f.broody)) opts.push({ lab: `${f.name}'s broody hen (sitting on ${f.sitting}/${CM.BROODY_MAX})`, dest: { flock: f.id } });
      return `${closeBtn}<h2>${own ? 'Hatch your fertilized eggs' : 'Buy fertilized eggs'}</h2><div class="buyrow"><div><small>${own ? `You have ${max}` : `$${CM.fertCost(s)} each, ${max} for sale`}</small></div>${stepper(key, 1, Math.max(1, Math.min(max, 24)), n)}</div>
        ${opts.map(o => { const a = { t: own ? 'hatch' : 'fert', n: U.q[key], dest: o.dest }; const w = CM.check(s, ME, a); return `<button class="opt" data-a="hatchTo" data-own="${own ? 1 : 0}" data-dest='${esc(JSON.stringify(o.dest))}' type="button" ${w ? 'disabled' : ''}><b>${esc(o.lab)}</b><small>${esc(w || 'They hatch at the start of next season: a die each, 3 or more hatches.')}</small></button>`; }).join('') || '<p class="hint">You need an incubator or a broody hen.</p>'}`;
    });
  }
  function penPicker(title, onPick) {
    openSheet(() => {
      const F = me();
      return `${closeBtn}<h2>${esc(title)}</h2>${F.pens.filter(p => p.kind !== 'meat').map(p => `<button class="opt" data-a="pick" data-pen="${p.id}" type="button" ${CM.penRoom(F, p) > 0 ? '' : 'disabled'}><b>${esc(cap(CM.penLabel(F, p)))}</b><small>${CM.flocksIn(F, p.id).length} of ${CM.penCap(p)} flocks${CM.penRoom(F, p) > 0 ? '' : ': full'}</small></button>`).join('')}`;
    });
    U.pick = onPick;
  }
  function gradSheet() {
    openSheet(() => {
      const F = me(), b = F.brood; if (!b) return closeBtn;
      const opts = [];
      for (const p of F.pens) { const a = { t: 'grad', pen: p.id, meat: p.kind === 'meat' }; const w = CM.check(st(), ME, a); opts.push(`<button class="opt" data-a="gradTo" data-pen="${p.id}" data-meat="${p.kind === 'meat' ? 1 : 0}" type="button" ${w ? 'disabled' : ''}><b>New ${p.kind === 'meat' ? 'meat ' : ''}flock in the ${esc(CM.penLabel(F, p))}</b><small>${esc(w || (p.imp.heater || p.kind === 'pasture' ? '' : 'No heater yet: buy one in Improve or they roll against the cold. ') + 'No roll to move in.')}</small></button>`); }
      for (const f of F.flocks) { const a = { t: 'grad', to: f.id }; const w = CM.check(st(), ME, a); opts.push(`<button class="opt" data-a="gradTo" data-to="${f.id}" type="button" ${w ? 'disabled' : ''}><b>Join ${esc(f.name)} (${f.n}/${CM.flockCap(f)})</b><small>${esc(w || (f.mother ? 'Her mother hen takes them in: no roll.' : 'Rolls a die: lose that many minus one.'))}</small></button>`); }
      return `${closeBtn}<h2>Move ${b.n} chicks out of training</h2>${b.mother || b.broody ? `<p class="hint">They bring ${[b.mother ? b.mother + ' mother hen' : '', b.broody ? b.broody + ' broody hen' : ''].filter(Boolean).join(' and ')}.</p>` : ''}${opts.join('')}`;
    });
  }
  function devSheet() {
    openSheet(() => `${closeBtn}<h2>Train special birds</h2><p class="hint">Once per brood. One chick may grow into a mother hen (a flock limit of 20, merges with no roll) or a broody hen (hatches eggs).</p>
      <button class="opt" data-a="train" data-k="dev" type="button" ${dis({ t: 'train', k: 'dev' })}><b>Plain feed · $5</b><small>Roll a 5: a broody hen. Roll a 6: a mother hen.</small></button>
      <button class="opt" data-a="train" data-k="dev" data-want="mother" type="button" ${dis({ t: 'train', k: 'dev', want: 'mother' })}><b>Special feed for a mother hen · $10</b><small>Roll 4 or more.</small></button>
      <button class="opt" data-a="train" data-k="dev" data-want="broody" type="button" ${dis({ t: 'train', k: 'dev', want: 'broody' })}><b>Special feed for a broody hen · $10</b><small>Roll 4 or more.</small></button>`);
  }
  function spareHomeSheet(k) {
    openSheet(() => {
      const F = me();
      return `${closeBtn}<h2>Give the ${CM.SPECIAL[k]} a flock</h2><p class="hint">${k === 'mother' ? 'Mother hens settle in with no roll.' : 'Roll a die: lose half the roll in hens (pecking order), and take a danger token if any are lost.'} One of each per flock.</p>
        ${F.flocks.map(f => { const a = { t: 'place', kind: k, flock: f.id }; const w = CM.check(st(), ME, a); return `<button class="opt" data-a="place" data-k="${k}" data-flock="${f.id}" type="button" ${w ? 'disabled' : ''}><b>${esc(f.name)} (${f.n}/${CM.flockCap(f)})</b><small>${esc(w || ageText(f))}</small></button>`; }).join('')}`;
    });
  }
  function predCard(type) {
    const P = CM.PRED[type];
    openSheet(() => `${closeBtn}<div class="center">${Draw.predator(type, 110)}</div><h2>${P.n}</h2><p>${esc(P.d)}</p><p class="hint">Defences, in order: a trap (ground predators) catches 4; a rooster fights off 5, a mother hen 3, a broody hen 2 (not against owls); then each improvement that works on it halves what is left, and an advanced one keeps it out. A predator that eats stays next season; one that finds nothing moves on.</p>`);
  }
  const showCard = predCard;

  // ---------- menu, help, log, pause ----------
  function menuSheet() {
    openSheet(() => `${closeBtn}<h2>Menu</h2><div class="col">
      <button class="btn" data-a="help" type="button">How to play</button>
      <button class="btn" data-a="log" type="button">Farm diary</button>
      <button class="btn" data-a="fast" type="button">Fast bots: ${fastBots() ? 'on' : 'off'}</button>
      <button class="btn" data-a="tour" type="button">Show the tour again</button>
      <button class="btn" data-a="savequit" type="button">Save and quit</button>
      <button class="btn ghost" data-a="endgame" type="button">End this game</button>
      ${onShelf ? '<a class="btn" href="../../index.html">Back to the Game Shelf</a>' : ''}</div>`);
  }
  const HELP = `<h2>How to play</h2>
    <p><b>The loop:</b> at <b>Home</b> you look after the farm and keep your chickens alive; at the <b>Market</b> you buy what you need and <b>Sell</b> what you can; at the <b>county fair</b> your animals win ribbons. Money is always tight: feed comes due every season and improvements wear out every Spring, so keep selling.</p>
    <p><b>Goal:</b> end the game worth the most money. Your score is your cash plus what your birds, eggs and meat would fetch. County fair ribbons pay prize money too.</p>
    <h3>A season</h3><ol>
    <li><b>Morning (automatic):</b> flocks age, you pay for feed, chicks without a heater roll against the cold, dirty pens risk disease, crowded flocks roll to survive, then predators strike.</li>
    <li><b>Your turn:</b> buy chicks, hens and special birds, build and improve, move and merge flocks, fill orders and sell. The farms take turns; the order rotates every season.</li>
    <li><b>Evening (automatic):</b> live sales find buyers (or not), eggs are gathered (last season's spoil), prices move, and sometimes it's the county fair.</li></ol>
    <h3>Flocks</h3><p>A flock holds 10 hens, 15 with a rooster, 20 with a mother hen. Over the limit, it rolls to survive every season. A coop holds 1 flock (3 with an extension), the pasture 10, the meat coop 1 meat flock of 20.</p>
    <p>Hens lay from their 3rd season: two eggs per pip on a die each. Winter halves it (lights make it 3/4), old hens (9+ seasons) lay half, and at 13 seasons they retire as pets. Every danger token on a flock halves its eggs again.</p>
    <h3>Special birds</h3><p>Roosters (fertilized eggs, guard 5), mother hens (limit 20, merges with no roll, guard 3) and broody hens (hatch up to 10 eggs, guard 2). One of each per flock. Adding a rooster or broody hen costs a die roll of hens. Extras wait in the spare pen; place, sell or process them before the season ends or they go for nothing.</p>
    <h3>Chicks</h3><p>Straight-run chicks are about half roosters (you find out at 2 seasons, or pay to sex them in training). First-year flocks need a heater. Chick training holds 20 chicks with no heater, and can vaccinate them and train mother or broody hens.</p>
    <h3>Predators</h3><p>One new predator comes each season. It rolls for a farm (a farm with danger tokens is more likely), then a flock, then how many it takes. Traps, then guard birds, then improvements cut that down. A predator that eats stays.</p>
    <h3>Improvements</h3><p>Doors and locks, dig guards, fences, roofs, feeders, water stations, heaters, lights, traps, grazing and cleaning. They wear down every Spring, so budget for them each year.</p>
    <h3>Money</h3><p>Orders (supermarkets take a lot for less, restaurants pay more, the farmers market pays most for a little; organic, free-range and fertilized orders pay extra) and spot sales at the market. Unfilled orders push the egg price down.</p>
    <h3>The county fair</h3><p>Once a year in Summer or Fall. Three categories are known ahead, three are secret. 1st and 2nd place ribbons pay $${CM.PRIZE.join(' and $')} (with 2 farms, only 1st). Ties share.</p>`;
  function helpSheet() { openSheet(() => `${closeBtn}${HELP}`); }
  function logSheet() { openSheet(() => `${closeBtn}<h2>Farm diary</h2>${st().ev.filter(e => !e.quiet || e.f === ME).slice(-60).reverse().map(e => `<div class="logl ${e.f === ME ? 'mine' : ''}"><small>${CM.seasonName(e.t)} Y${CM.yearOf(e.t)}</small> ${esc(e.txt)}</div>`).join('')}`); }
  function pause() {
    U.paused = true; clearTimeout(U.timer); saveNow(); if (window.GameSave) GameSave.flush();
    const sheet = GameSave.pauseSheet({ title: 'Paused', text: 'Your farm is saved after every move.', resume: () => { U.paused = false; pump(); }, quit: () => { U.paused = false; saveNow(); GameSave.flush(); S = null; showTitle(); }, quitLabel: 'Save and quit' });
    try { const b = document.createElement('button'); b.className = 'btn ghost'; b.type = 'button'; b.textContent = 'End this game'; b.onclick = () => { if (confirm('End this game for good?')) { GameSave.closePause(); U.paused = false; GameSave.clearLocal(); S = null; showTitle(); } }; sheet.el.querySelector('.gs-btns').appendChild(b); } catch (e) { /* no extra button */ }
  }
  function endSeason() {
    const warn = todo().filter(x => x.warn);
    if (!warn.length) return act({ t: 'end' });
    openSheet(() => `${closeBtn}<h2>Before ${CM.seasonName(st().t)} ends</h2><div class="todo">${warn.map(x => `<div class="tdi warn">${esc(x.txt)}</div>`).join('')}</div>
      <div class="row"><button class="btn" data-a="close" type="button">Go back</button><button class="btn go" data-a="endNow" type="button">End the season anyway</button></div>`);
  }

  // ---------- the guided tour (first game) ----------
  const TOUR = [
    ['#top', 'Your season, year, cash, birds and eggs are up here. ⏸ pauses; ☰ has How to play and Fast bots.'],
    ['#sub', 'Predators about show here (tap one to see what stops it). The 💡 line is your advice: tap it to go where it points.'],
    ['#main', 'Your farm: tap a flock to merge, move, add a rooster or mother hen, or sell. Tap Improve to protect a coop.'],
    ['#nav', 'Market buys chicks, hens and fertilized eggs. Sell fills orders. Fair shows the next county fair. Rivals shows the other farms.'],
    ['#endbar', 'When you are done, end the season. The rival farms take their turns, the evening comes, then predators at dawn.']
  ];
  function startTour() { U.tourAt = 0; tourStep(); }
  function tourStep() {
    const c = $('coach');
    if (U.tourAt < 0 || U.tourAt >= TOUR.length) { c.hidden = true; LS.set('cm.toured', true); U.tourAt = 99; document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon')); return; }
    const [sel, txt] = TOUR[U.tourAt], el = document.querySelector(sel);
    c.hidden = false;
    c.innerHTML = `<div class="coachbox"><p>${esc(txt)}</p><div class="row"><button class="btn small ghost" data-a="tourEnd" type="button">Skip tour</button><button class="btn small go" data-a="tourNext" type="button">${U.tourAt === TOUR.length - 1 ? 'Got it' : 'Next'}</button></div></div>`;
    document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon'));
    if (el) el.classList.add('coachon');
  }

  // ---------- the end ----------
  function showEnd() {
    const s = st(); closeSheet();
    postResult();
    if (window.GameSave) GameSave.clearLocal();
    const F = me(), rows = s.final;
    const place = rows.findIndex(r => r.f === ME);
    const books = Object.keys(F.books).map(k => [k, F.books[k]]).sort((a, b) => b[1] - a[1]);
    const BOOK = { eggs: 'Eggs sold', birds: 'Birds and meat sold', prizes: 'Fair prizes', feed: 'Feed', imp: 'Improvements', build: 'Buildings', stock: 'Chicks, hens and eggs bought', train: 'Chick training' };
    $('app').hidden = true; const t = $('title'); t.hidden = false;
    t.innerHTML = `<div class="wrap end">${Draw.logo(260)}<h1>${place === 0 ? 'You win the county!' : ['', 'Second place', 'Third place', 'Fourth place'][place]}</h1>
      <div class="card"><h3>Final worth</h3>${rows.map((r, i) => `<div class="fin ${r.f === ME ? 'me' : ''}"><span>${i + 1}. ${esc(s.farms[r.f].name)}</span><span>${r.ribbons} ribbons</span><b>$${r.score}</b></div>`).join('')}</div>
      <div class="card"><h3>Your books</h3>${books.map(([k, v]) => `<div class="fin"><span>${esc(BOOK[k] || k)}</span><b class="${v < 0 ? 'neg' : ''}">${v < 0 ? '−' : '+'}$${Math.abs(v)}</b></div>`).join('')}<div class="fin"><span>Started with</span><b>$120</b></div>
        <p class="hint">${F.stats.eggs} eggs gathered, ${F.stats.hatched} chicks hatched, ${F.stats.lost} birds lost.</p></div>
      <div class="card"><h3>Your ribbons</h3><div class="ribrow">${F.ribbons.map(r => Draw.ribbon(r.place, 34)).join('') || '<p class="hint">None this time.</p>'}</div></div>
      <div class="row"><button class="btn go" data-a="setup" type="button">New game</button><button class="btn" data-a="title" type="button">Title</button>${onShelf ? '<a class="btn" href="../../index.html">Back to the shelf</a>' : ''}</div></div>`;
  }
  function postResult() {
    const s = st(); const key = s.seed + ':' + s.t; if (U.posted === key) return; U.posted = key;
    let prof = {}; try { prof = JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}; } catch (e) { /* none */ }
    let cid = ''; try { cid = localStorage.getItem('arcade:cid') || ''; } catch (e) { /* none */ }
    const detail = { type: 'arcade:result', v: 1, game: 'chicken-math', matchId: 'local-' + s.seed, mode: 'bots', rounds: s.end,
      players: s.final.map((r, i) => { const F = s.farms[r.f]; return { name: r.f === ME ? (prof.name || F.name) : F.name, cid: r.f === ME ? cid : '', bot: r.f !== ME, local: r.f === ME, place: i + 1, won: i === 0, score: r.score }; }) };
    try { if (window.parent && window.parent !== window) window.parent.postMessage(detail, '*'); } catch (e) { /* not framed */ }
    try { window.dispatchEvent(new CustomEvent('arcade:result', { detail })); } catch (e) { /* old browser */ }
  }

  // ---------- title and setup ----------
  function profileName() { try { return (JSON.parse(localStorage.getItem('arcade:profile') || 'null') || {}).name || ''; } catch (e) { return ''; } }
  function showTitle() {
    clearTimeout(U.timer); U.queue = []; closeSheet(); hideNews(); $('coach').hidden = true;
    $('app').hidden = true; const t = $('title'); t.hidden = false;
    t.innerHTML = `<div class="wrap">${onShelf ? '<a class="back" href="../../index.html">← Game Shelf</a>' : ''}${Draw.logo(300)}
      <p class="sub">Raise chickens, sell eggs, outwit foxes and hawks, and take home ribbons from the county fair. You against 2 or 3 rival farms, season by season.</p>
      <div id="contHere"></div>
      <button class="btn go big" data-a="setup" type="button">New game</button>
      <button class="btn" data-a="help" type="button">How to play</button>
      <p class="hint">One player against bots. The game saves after every move.</p></div>`;
    if (window.GameSave) GameSave.mountContinue($('contHere'), { local: sv => resume(sv), room() {} });
  }
  function showSetup() {
    const t = $('title'), o = U.setup;
    $('app').hidden = true; t.hidden = false;
    t.innerHTML = `<div class="wrap"><button class="btn ghost" data-a="title" type="button" style="align-self:flex-start">← Back</button><h1>A new farm</h1>
      <label class="hint" for="nm">Your farm's name</label><input id="nm" maxlength="24" value="${esc(o.name || (profileName() ? profileName() + "'s farm" : 'Sunny Side Farm'))}">
      <div class="hint">Rival farms</div><div class="seg">${[2, 3].map(n => `<button type="button" data-a="opt" data-k="rivals" data-v="${n}" aria-pressed="${o.rivals === n}"><b>${n} rivals</b></button>`).join('')}</div>
      <div class="hint">How long?</div><div class="seg">${[[2, 'Short · 2 years', 'about 20 min'], [3, 'Standard · 3 years', 'about 30 min'], [4, 'Long · 4 years', 'about 40 min']].map(([y, n, d]) => `<button type="button" data-a="opt" data-k="years" data-v="${y}" aria-pressed="${o.years === y}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <p class="hint">You start with $120, a coop with a door and a roof, and 10 laying hens with a rooster (4 seasons old).</p>
      <button class="btn go big" data-a="begin" type="button">Start farming</button></div>`;
  }
  function begin() {
    const nm = (($('nm') && $('nm').value) || '').trim() || 'Sunny Side Farm';
    U.setup.name = nm;
    const go = () => {
      const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) & 0x7fffffff;
      const ns = CM.newGame(seed, { years: U.setup.years, farms: U.setup.rivals + 1, name: nm });
      S = { st: ns, seen: 0 }; U.posted = ''; U.tab = 'farm'; U.q = {}; U.queue = []; U.skip = false; U.working = null;
      showApp();
      U.queue = ns.ev.filter(e => !e.quiet).slice();
      S.seen = ns.evN; saveNow(); render(); pump();
    };
    const old = window.GameSave && GameSave.loadLocal && GameSave.loadLocal();
    if (old && old.payload && old.payload.st && !old.payload.st.over && !confirm('You have a saved game on this device. A new one replaces it.')) return;
    go();
  }
  function resume(sv) {
    try {
      const p = sv.payload; if (!p || !p.st) throw new Error('empty save');
      S = { st: p.st, seen: p.st.evN }; U.queue = []; U.skip = false; U.working = null; U.tab = 'farm'; U.paused = false;
      showApp(); render(); pump();
    } catch (e) { console.warn(e); alert('That save could not be read.'); }
  }
  function showApp() { $('title').hidden = true; $('app').hidden = false; }

  // ---------- one listener for every tap ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
    const d = t.dataset, a = d.a, num = x => x == null || x === '' ? null : +x;
    switch (a) {
      case 'tab': U.tab = d.tab; closeSheet(); render(); $('main').scrollTop = 0; break;
      case 'next': clearTimeout(U.timer); pump(); break;
      case 'skip': skipAll(); break;
      case 'end': endSeason(); break;
      case 'endNow': closeSheet(); act({ t: 'end' }); break;
      case 'flock': flockSheet(num(d.id)); break;
      case 'improve': improveSheet(num(d.pen)); break;
      case 'imp': act({ t: 'imp', pen: num(d.pen), k: d.k, lv: num(d.lv) }, true); break;
      case 'build': act({ t: 'build', what: d.k }); break;
      case 'ext': act({ t: 'ext', pen: num(d.pen) }); break;
      case 'feed': act({ t: 'feed', plan: d.k }); break;
      case 'q': { const v = (U.q[d.key] || 0) + num(d.d); U.q[d.key] = Math.max(num(d.min), Math.min(num(d.max), v)); render(); break; }
      case 'qset': U.q[d.key] = num(d.v); render(); break;
      case 'buyChicks': chickDest(d.src); break;
      case 'chicksTo': act({ t: 'chicks', src: d.src, n: U.q['ch' + d.src], dest: JSON.parse(d.dest) }); break;
      case 'hatchSheet': hatchSheet(d.src); break;
      case 'hatchTo': { const own = d.own === '1'; act({ t: own ? 'hatch' : 'fert', n: U.q[own ? 'own' : 'fert'], dest: JSON.parse(d.dest) }); break; }
      case 'offer': {
        const list = d.t === 'offer' ? st().market.offers : st().market.listings, o = list.find(x => x.id === num(d.id)); if (!o) break;
        if (o.kind === 'hens') penPicker(`Where do the ${o.n} hens go?`, pen => act({ t: d.t, id: o.id, dest: pen }));
        else act({ t: d.t, id: o.id });
        break;
      }
      case 'pick': if (U.pick) { const f = U.pick; U.pick = null; f(num(d.pen)); } break;
      case 'place': act({ t: 'place', kind: d.k, flock: num(d.flock) }); break;
      case 'unplace': act({ t: 'unplace', kind: d.k, flock: num(d.flock) }); break;
      case 'spareHome': spareHomeSheet(d.k); break;
      case 'spare': act({ t: 'spare', kind: d.k, how: d.how }); break;
      case 'merge': act({ t: 'merge', from: num(d.from), to: num(d.to) }); break;
      case 'move': act({ t: 'move', flock: num(d.flock), pen: num(d.pen) }); break;
      case 'hens': act({ t: 'hens', flock: num(d.flock), n: U.q['hens' + d.flock], how: d.how }); break;
      case 'devSheet': devSheet(); break;
      case 'train': act(d.want ? { t: 'train', k: d.k, want: d.want } : { t: 'train', k: d.k }); break;
      case 'grad': gradSheet(); break;
      case 'gradTo': act(d.to != null ? { t: 'grad', to: num(d.to) } : { t: 'grad', pen: num(d.pen), meat: d.meat === '1' }); break;
      case 'contract': act({ t: 'contract', id: num(d.id) }); break;
      case 'sellEggs': act({ t: 'sellEggs', dz: U.q[d.key], fert: d.fert === '1', prem: d.prem || '' }); break;
      case 'sellMeat': act({ t: 'sellMeat', n: U.q.meat }); break;
      case 'pred': showCard(d.k); break;
      case 'menu': menuSheet(); break;
      case 'help': helpSheet(); break;
      case 'log': logSheet(); break;
      case 'fast': LS.set('cm.fast', !fastBots()); menuSheet(); break;
      case 'tour': closeSheet(); startTour(); break;
      case 'tourNext': U.tourAt++; tourStep(); break;
      case 'tourEnd': U.tourAt = TOUR.length; tourStep(); document.querySelectorAll('.coachon').forEach(x => x.classList.remove('coachon')); break;
      case 'pause': closeSheet(); pause(); break;
      case 'savequit': closeSheet(); saveNow(); if (window.GameSave) GameSave.flush(); S = null; clearTimeout(U.timer); showTitle(); break;
      case 'endgame': if (confirm('End this game for good?')) { closeSheet(); if (window.GameSave) GameSave.clearLocal(); S = null; clearTimeout(U.timer); showTitle(); } break;
      case 'close': closeSheet(); break;
      case 'setup': showSetup(); break;
      case 'opt': U.setup.name = ($('nm') && $('nm').value) || U.setup.name; U.setup[d.k] = num(d.v); showSetup(); break;
      case 'begin': begin(); break;
      case 'title': S = null; showTitle(); break;
    }
  });
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-a]')) { e.preventDefault(); e.target.click(); } });

  showTitle();
  if (window.GameSave && GameSave.wantsResume && GameSave.wantsResume()) { const sv = GameSave.loadLocal(); if (sv && sv.payload && sv.payload.st) resume(sv); }
  window.CM_UI = { get S() { return S; }, act, render, skipAll, U };
})();
